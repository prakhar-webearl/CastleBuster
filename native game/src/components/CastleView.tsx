import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, StyleProp, View, ViewStyle } from 'react-native';
import { CastlePart, getCastlePlan, getFreeBox, getInnerWalls, getRoomBox } from '../features/castle/castlePlan';
import { getCastleCell, getPlaceName } from '../features/castle/castleRules';
import { currentCastle, isUpgrading } from '../features/castle/inProgress';
import geometry from '../game/castleGeometry.json';
import { BlockMaterial, CastleCell } from '../types/game';
import BuildingFx, { getBuildRise } from './BuildingFx';
import { CASTLE_BLOCK_ART, CASTLE_HULL_ART, CASTLE_TOWER_ART } from './castleArt';
import { DARK, InnerWall } from './InnerWall';
import PartImage from './PartImage';
import { TouchableOpacity } from './SoundTouchable';

/** A piece of the castle in one material: a block, a tower or a battlement (a castlePlan.ts `art`). */
export const getPartArt = (m: BlockMaterial, art: string): ImageSourcePropType =>
  (CASTLE_BLOCK_ART[m] ?? CASTLE_BLOCK_ART.wood)[art] ?? (CASTLE_TOWER_ART[m] ?? CASTLE_TOWER_ART.wood)[art];
/** The picture of a castle's block (one that is not built yet: as it will look). */
export function getBlockArt(castle: CastleCell[], m: BlockMaterial, col: number, row: number): ImageSourcePropType {
  const cells = getCastleCell(castle, col, row) ? castle : [...castle, { col, row }];
  return getPartArt(m, getCastlePlan(cells).places.find((p) => p.col === col && p.row === row)!.art);
}
/** The castle's ship, one per level (the level of the middle ground block). */
export const getHullArt = (m?: BlockMaterial): ImageSourcePropType => CASTLE_HULL_ART[m ?? 'wood'] ?? CASTLE_HULL_ART.wood;

/** The castle picture (art px): blocks sit in it at the places of castlePlan.ts. */
export const CASTLE_ART = {
  hullX: geometry.hull.x,
  hullY: geometry.hull.y,
  hullW: geometry.hull.w,
  hullH: geometry.hull.h,
  bottom: geometry.hull.y + geometry.hull.h,
  /** Waterline. */
  water: geometry.water,
};
/** The ship under a castle (art px), as wide as its base. */
export const getShip = (castle: CastleCell[]) => getCastlePlan(castle).ship;
/** Picture row of the highest thing on a castle. */
const planTop = (places: { y: number; back?: CastlePart; front?: CastlePart }[]) =>
  Math.min(CASTLE_ART.water, ...places.map((p) => Math.min(p.y, p.back?.y ?? p.y, p.front?.y ?? p.y)));
export const getCastleTop = (castle: CastleCell[]) => planTop(getCastlePlan(castle).places);

/**
 * What a castle takes up over the water with the "+" places of its next blocks and the countdowns
 * over the ones being built (art px): its height,
 * and its width round the middle of the picture. The builder sizes the castle by it.
 */
export function getCastleSpace(castle: CastleCell[], next: { col: number; row: number }[], nowMs = Date.now()) {
  const plan = getCastlePlan(castle);
  const clocks = plan.places.flatMap((p) => {
    const c = getCastleCell(castle, p.col, p.row);
    const [x0, y0, x1, y1] = p.wall;
    return c?.buildEndsAt && c.buildEndsAt > nowMs ? [y1 - getBuildRise(x1 - x0, y1 - y0, c.builderSlot ?? 0)] : [];
  });
  const boxes = next.map((g) => getFreeBox(plan, g));
  const mid = CASTLE_ART.hullX + CASTLE_ART.hullW / 2;
  const { ship } = plan;
  return {
    h: ship.water - Math.min(planTop(plan.places), ...boxes.map((b) => b[1]), ...clocks) + HEAD_ROOM,
    w: 2 * Math.max(mid - ship.x, ship.x + ship.w - mid, ...boxes.flatMap((b) => [mid - b[0], b[2] - mid])),
    shipW: ship.w,
  };
}

/** A lit window of some of the pieces: its box in the piece's own picture, which is `of` px wide. */
const WINDOWS: Record<string, { of: number; x: number; y: number; w: number; h: number }> = {
  ...Object.fromEntries([
    ['00', 142, 862, 36, 40], ['02', 423, 862, 36, 40], ['04', 705, 862, 36, 40], ['11', 281, 750, 36, 42], ['13', 565, 750, 36, 42],
    ['20', 190, 616, 22, 48], ['24', 671, 616, 22, 48], ['41', 296, 358, 26, 52], ['43', 565, 358, 26, 52], ['52', 426, 218, 30, 50],
  ].map(([art, x, y, w, h]) => {
    const g = geometry.blocks.find((b) => `${b.row}${b.col}` === art)!;
    return [art, { of: g.w, x: (x as number) - g.x, y: (y as number) - g.y, w: w as number, h: h as number }];
  })),
  dome0: { of: 138, x: 54, y: 136, w: 22, h: 48 },
  dome4: { of: 138, x: 61, y: 136, w: 22, h: 48 },
  spire: { of: 156, x: 62, y: 182, w: 30, h: 50 },
  flat: { of: 150, x: 60, y: 76, w: 30, h: 50 },
};

/** The lamp glow round a lit window (the golden glass is in the art): a soft halo with a gentle flicker. */
function LitWindow({ left, top, w, h, phase }: { left: number; top: number; w: number; h: number; phase: number }) {
  const flicker = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const step = (to: number, ms: number) => Animated.timing(flicker, { toValue: to, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(phase * 700),
      step(0.78, 420), step(1, 380), step(0.9, 260), step(1, 520), step(0.82, 300), step(1, 640),
    ]));
    loop.start();
    return () => loop.stop();
  }, [flicker, phase]);
  const halo = Math.max(w, h) * 1.9;
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute', left: left + w / 2 - halo / 2, top: top + h * 0.45 - halo / 2,
          width: halo, height: halo, borderRadius: halo / 2,
          backgroundColor: 'rgba(255,170,60,0.22)', opacity: flicker,
        }}
      />
    </>
  );
}

const A = CASTLE_ART;
/** "+" build button size and the room kept over the castle's top (art units). */
const GHOST_BTN = 96;
const HEAD_ROOM = 6;

interface Props {
  castle: CastleCell[];
  /** Screen size of one art px; the hull is CASTLE_ART.hullW art px wide. */
  k: number;
  style?: StyleProp<ViewStyle>;
  onPressBlock?: (cell: CastleCell) => void;
  /** Free places to show a "+" on. */
  ghosts?: { col: number; row: number; dimmed?: boolean }[];
  onPressGhost?: (col: number, row: number) => void;
  /** Extra content over a finished block (upgrade price). */
  renderBlock?: (cell: CastleCell) => React.ReactNode;
  /** Clock for blocks under construction; leave out to draw every block as finished. */
  nowMs?: number;
  /** Extra content over a block under construction. */
  renderBuilding?: (cell: CastleCell, remSec: number) => React.ReactNode;
  onPressBuilding?: (cell: CastleCell, remSec: number) => void;
  /** Opens the whole castle up (Units screen), one dark brick wall inside: what is in each block's room. `w` and `h` are screen px. */
  renderRoom?: (cell: CastleCell, w: number, h: number) => React.ReactNode;
  /** A touch area of your own over a block's wall, in place of onPressBlock. */
  renderTouch?: (cell: CastleCell) => React.ReactNode;
  /** Light some windows (lamps inside), as on the home screen. */
  litWindows?: boolean;
}

/** The castle drawn from its blocks, each at its place in the castle's plan. */
export default function CastleView({
  castle, k, style, onPressBlock, ghosts = [], onPressGhost, renderBlock, nowMs, renderBuilding, onPressBuilding, litWindows = false, renderRoom, renderTouch,
}: Props) {
  const plan = getCastlePlan(castle);
  const { ship } = plan;
  const free = ghosts.map((g) => ({ ...g, box: getFreeBox(plan, g) }));
  // the top of what is shown, "+" places too
  const top = Math.min(
    ship.y,
    planTop(plan.places),
    ...free.map((g) => g.box[1])
  ) - HEAD_ROOM;
  const at = (x: number, y: number, w: number, h: number): ViewStyle => ({
    position: 'absolute', left: (x - A.hullX) * k, top: (y - top) * k, width: w * k, height: h * k,
  });
  const wallBox = (w: number[]) => at(w[0], w[1], w[2] - w[0], w[3] - w[1]);
  const isBuilding = (c: CastleCell) => nowMs !== undefined && !!c.buildEndsAt && c.buildEndsAt > nowMs;
  const solidity = (c: CastleCell) => (isBuilding(c) && !isUpgrading(c, nowMs) ? 0.4 : 1);
  // what is drawn: a block being upgraded keeps its old look (and hull) until it is done
  const art = nowMs === undefined ? castle : currentCastle(castle, nowMs);
  const cells = plan.places.map((place) => ({ place, c: getCastleCell(castle, place.col, place.row)! }));

  return (
    <View style={[{ width: A.hullW * k, height: (ship.bottom - top) * k }, style]} pointerEvents={onPressBlock || onPressGhost || renderTouch ? 'box-none' : 'none'}>
      {/* Always listed in the same order and stacked by zIndex: when a floor changes its order the
          pictures are not taken out and put back (that could leave them blank). */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 0 }}>
      {plan.places.map((b, i) => ({ b, i })).sort((p, q) => p.b.row - q.b.row || p.b.col - q.b.col).map(({ b, i }) => {
        const { material } = getCastleCell(art, b.col, b.row)!;
        // a new block fills in when it is done
        const opacity = solidity(getCastleCell(art, b.col, b.row)!);
        const part = (p: CastlePart) => (
          <>
            <PartImage source={getPartArt(material, p.art)} style={[at(p.x, p.y, p.w, p.h), { opacity }]} />
            {renderRoom && <Image source={getPartArt(material, p.art)} style={[at(p.x, p.y, p.w, p.h) as object, DARK]} resizeMode="stretch" fadeDuration={0} />}
          </>
        );
        return (
          <View key={`${b.row}${b.col}`} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: i + 1 }}>
            {b.back && part(b.back)}
            {part(b)}
            {b.front && part(b.front)}
          </View>
        );
      })}
      </View>
      {renderRoom && getInnerWalls(plan.places).map((r, i) => (
        <InnerWall key={`wall_${plan.places[i].col}_${plan.places[i].row}`} x={(r.x - A.hullX) * k} y={(r.y - top) * k} w={r.w * k} h={r.h * k} />
      ))}
      {renderRoom && cells.map(({ place, c }) => {
        const r = getRoomBox(place);
        return <View key={`room_${c.col}_${c.row}`} pointerEvents="none" style={at(r.x, r.y, r.w, r.h)}>{renderRoom(c, r.w * k, r.h * k)}</View>;
      })}
      {litWindows && cells.map(({ place: p, c }, i) => {
        const w = WINDOWS[p.art];
        if (!w || isBuilding(c)) return null;
        const q = p.w / w.of;
        return <LitWindow key={`lit_${p.col}_${p.row}`} left={(p.x + w.x * q - A.hullX) * k} top={(p.y + w.y * q - top) * k} w={w.w * q * k} h={w.h * q * k} phase={i % 3} />;
      })}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
        <PartImage source={getHullArt(getCastleCell(art, 2, 0)?.material)} style={at(ship.x, ship.y, ship.w, ship.h)} />
      </View>

      {cells.map(({ place, c }) => {
        const box = wallBox(place.wall);
        const key = `touch_${c.col}_${c.row}`;
        const name = `${getPlaceName(castle, c)}, floor ${c.row + 1}`;
        if (isBuilding(c)) {
          const left = c.buildEndsAt! - nowMs!;
          const remSec = Math.max(1, Math.ceil(left / 1000));
          const total = c.buildStartedAt ? c.buildEndsAt! - c.buildStartedAt : left;
          return (
            <TouchableOpacity key={key} style={[box, { zIndex: 4 }]} activeOpacity={0.85} onPress={() => onPressBuilding?.(c, remSec)} accessibilityLabel={`${name}, building`}>
              <BuildingFx width={box.width as number} height={box.height as number} progress={total > 0 ? 1 - left / total : 0} remSec={remSec} upgrade={isUpgrading(c, nowMs)} crew={c.builderSlot ?? 0} />
              {renderBuilding?.(c, remSec)}
            </TouchableOpacity>
          );
        }
        if (renderTouch) return <View key={key} style={box}>{renderTouch(c)}</View>;
        if (!onPressBlock) return null;
        return (
          <TouchableOpacity
            key={key}
            style={[box, { alignItems: 'center', justifyContent: 'center' }]}
            activeOpacity={0.8}
            onPress={() => onPressBlock(c)}
            accessibilityRole="button"
            accessibilityLabel={name}
          >
            {/* wider than a thin tower: its label stays on one line */}
            {renderBlock && <View pointerEvents="none" style={{ position: 'absolute', left: -60, right: -60, alignItems: 'center' }}>{renderBlock(c)}</View>}
          </TouchableOpacity>
        );
      })}

      {free.map(({ col, row, dimmed, box }) => {
        return (
          <TouchableOpacity
            key={`ghost_${col}_${row}`}
            activeOpacity={0.8}
            onPress={() => onPressGhost?.(col, row)}
            accessibilityRole="button"
            accessibilityLabel={`Build ${getPlaceName(castle, { col, row })}, floor ${row + 1}`}
            style={[wallBox(box), { zIndex: 6, alignItems: 'center', justifyContent: 'center' }]}
          >
            <View
              pointerEvents="none"
              style={{
                position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, borderRadius: 4,
                borderWidth: 2, borderStyle: 'dashed', borderColor: dimmed ? 'rgba(220,232,237,0.85)' : '#D6FFC8',
                backgroundColor: dimmed ? 'rgba(110,135,146,0.25)' : 'rgba(62,178,80,0.22)',
              }}
            />
            <View
              style={{
                width: GHOST_BTN * k, height: GHOST_BTN * k, borderRadius: (GHOST_BTN / 2) * k, alignItems: 'center', justifyContent: 'center',
                backgroundColor: dimmed ? '#7C8E98' : '#3FB24A', borderWidth: 1.5, borderColor: '#FFFFFF',
                borderBottomWidth: 3, borderBottomColor: dimmed ? '#4E5D66' : '#1F7A27',
              }}
            >
              <View style={{ position: 'absolute', width: 50 * k, height: 15 * k, backgroundColor: '#FFFFFF', borderRadius: 2 }} />
              <View style={{ position: 'absolute', width: 15 * k, height: 50 * k, backgroundColor: '#FFFFFF', borderRadius: 2 }} />
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
