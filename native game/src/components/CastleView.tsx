import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, StyleProp, View, ViewStyle } from 'react-native';
import { CASTLE_COL_NAMES, getCastleCell, getColumnHeights } from '../features/castle/castleRules';
import { currentCastle, isUpgrading } from '../features/castle/inProgress';
import geometry from '../game/castleGeometry.json';
import { BlockMaterial, CastleCell } from '../types/game';
import BuildingFx from './BuildingFx';
import { CASTLE_BLOCK_ART, CASTLE_HULL_ART, CASTLE_TOWER_ART } from './castleArt';
import { TouchableOpacity } from './SoundTouchable';

/** One of the 24 blocks: its picture's box and the wall it stands for (x0, top, x1, foot), in art px. */
interface BlockPlace { row: number; col: number; x: number; y: number; w: number; h: number; wall: number[] }
/** All blocks in drawing order: upper floors first, each floor covers the foot of the one above. */
export const CASTLE_BLOCKS: BlockPlace[] = geometry.blocks;
export const getBlockPlace = (col: number, row: number) => CASTLE_BLOCKS.find((b) => b.col === col && b.row === row);

/** A small tower, or the battlement before it, on a column that is not finished yet (art px). */
interface CrownPart { art: string; x: number; y: number; w: number; h: number }
interface Crown { row: number; col: number; cap: CrownPart; trim?: CrownPart }
/** What stands on a column whose top block is at (col, row); finished columns and domes have their own roof. */
export const getCrown = (col: number, row: number) => (geometry.crowns as Crown[]).find((c) => c.col === col && c.row === row);
export const getCrownArt = (m: BlockMaterial, part: CrownPart): ImageSourcePropType =>
  (CASTLE_TOWER_ART[m] ?? CASTLE_TOWER_ART.wood)[part.art];

/** The picture of a block at a place in the castle. */
export const getBlockArt = (m: BlockMaterial, col: number, row: number): ImageSourcePropType =>
  (CASTLE_BLOCK_ART[m] ?? CASTLE_BLOCK_ART.wood)[`${row}${col}`];
/** The castle's ship, one per level (the level of the middle ground block). */
export const getHullArt = (m?: BlockMaterial): ImageSourcePropType => CASTLE_HULL_ART[m ?? 'wood'] ?? CASTLE_HULL_ART.wood;

/** The castle picture (art px): blocks sit in it at the places of CASTLE_BLOCKS. */
export const CASTLE_ART = {
  hullX: geometry.hull.x,
  hullY: geometry.hull.y,
  hullW: geometry.hull.w,
  hullH: geometry.hull.h,
  bottom: geometry.hull.y + geometry.hull.h,
  /** Waterline. */
  water: geometry.water,
};
/**
 * The ship under a castle: as wide as its base. Three blocks have a small one, four the middle one
 * (moved under them, `shift` art px from the picture's middle), five the full ship. Boxes in art px;
 * `water` is where the lake meets it, and `bottom` (the foot of what CastleView draws) is always
 * equally far under that.
 */
export function getShip(castle: CastleCell[]) {
  const left = !!getCastleCell(castle, 0, 0), right = !!getCastleCell(castle, 4, 0);
  const size: 'small' | 'mid' | 'full' = left && right ? 'full' : left || right ? 'mid' : 'small';
  const q = size === 'full' ? { k: 1, x: 0, y: 0, side: 0 } : geometry[size];
  const shift = left ? -q.side : q.side;
  const x = (v: number) => q.x + (v - q.x) * q.k + shift;
  const y = (v: number) => q.y + (v - q.y) * q.k;
  const { hullX, hullY, hullW, hullH, water, bottom } = CASTLE_ART;
  // the wall's foot over the middle ship's lower rail: under the end block and its neighbour
  const foot = size === 'mid' ? geometry.foot.filter((f) => (left ? f.col < 2 : f.col > 2)) : [];
  return { size, k: q.k, shift, foot, x: x(hullX), y: y(hullY), w: hullW * q.k, h: hullH * q.k, water: y(water), bottom: y(water) + bottom - water };
}
/** Picture row of the highest thing on some of a castle's columns: the top block, or the small tower on it. */
export function getColumnsTop(castle: CastleCell[], cols: number[]) {
  const heights = getColumnHeights(castle);
  return Math.min(CASTLE_ART.water, ...castle.filter((c) => cols.includes(c.col)).map((c) => {
    const crown = heights[c.col] === c.row + 1 ? getCrown(c.col, c.row) : undefined;
    return Math.min(getBlockPlace(c.col, c.row)?.y ?? Infinity, crown?.cap.y ?? Infinity);
  }));
}
/** Some of the lit windows of the picture (art px), by block. */
const WINDOWS: { col: number; row: number; x: number; y: number; w: number; h: number }[] = [
  { col: 0, row: 0, x: 142, y: 862, w: 36, h: 40 },
  { col: 2, row: 0, x: 423, y: 862, w: 36, h: 40 },
  { col: 4, row: 0, x: 705, y: 862, w: 36, h: 40 },
  { col: 1, row: 1, x: 281, y: 750, w: 36, h: 42 },
  { col: 3, row: 1, x: 565, y: 750, w: 36, h: 42 },
  { col: 0, row: 2, x: 190, y: 616, w: 22, h: 48 },
  { col: 4, row: 2, x: 671, y: 616, w: 22, h: 48 },
  { col: 1, row: 4, x: 296, y: 358, w: 26, h: 52 },
  { col: 3, row: 4, x: 565, y: 358, w: 26, h: 52 },
  { col: 2, row: 5, x: 426, y: 218, w: 30, h: 50 },
];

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
  /** Light some windows (lamps inside), as on the home screen. */
  litWindows?: boolean;
}

/** The castle drawn from its blocks, a small tower on every unfinished column. All 24 of one level are that level's whole picture. */
export default function CastleView({
  castle, k, style, onPressBlock, ghosts = [], onPressGhost, renderBlock, nowMs, renderBuilding, onPressBuilding, litWindows = false,
}: Props) {
  const has = (col: number, row: number) => !!getCastleCell(castle, col, row);
  const heights = getColumnHeights(castle);
  const ship = getShip(castle);
  const crownOf = (col: number, row: number) => (heights[col] === row + 1 ? getCrown(col, row) : undefined);
  // the top of what is shown, "+" places too
  const top = Math.min(
    ship.y,
    ...CASTLE_BLOCKS.filter((b) => has(b.col, b.row) || ghosts.some((g) => g.col === b.col && g.row === b.row)).map((b) => Math.min(b.y, crownOf(b.col, b.row)?.cap.y ?? b.y))
  ) - HEAD_ROOM;
  const at = (x: number, y: number, w: number, h: number): ViewStyle => ({
    position: 'absolute', left: (x - A.hullX) * k, top: (y - top) * k, width: w * k, height: h * k,
  });
  const wallBox = (b: BlockPlace) => at(b.wall[0], b.wall[1], b.wall[2] - b.wall[0], b.wall[3] - b.wall[1]);
  const isBuilding = (c: CastleCell) => nowMs !== undefined && !!c.buildEndsAt && c.buildEndsAt > nowMs;
  const solidity = (c: CastleCell) => (isBuilding(c) && !isUpgrading(c, nowMs) ? 0.4 : 1);
  // what is drawn: a block being upgraded keeps its old look (and hull) until it is done
  const art = nowMs === undefined ? castle : currentCastle(castle, nowMs);
  const cells = CASTLE_BLOCKS.filter((b) => has(b.col, b.row)).map((place) => ({ place, c: getCastleCell(castle, place.col, place.row)! }));

  return (
    <View style={[{ width: A.hullW * k, height: (ship.bottom - top) * k }, style]} pointerEvents={onPressBlock || onPressGhost ? 'box-none' : 'none'}>
      {CASTLE_BLOCKS.map((b) => {
        const cell = getCastleCell(art, b.col, b.row);
        // an empty place on the deck shows its block, see-through (higher up the small tower stands
        // there, and beside a smaller ship there is only water)
        const ghost = cell || b.row > 0 || (ship.size !== 'full' && (b.col === 0 || b.col === 4)) ? undefined : ghosts.find((g) => g.col === b.col && g.row === 0);
        if (!cell && !ghost) return null;
        // a new block fills in when it is done
        const opacity = ghost ? (ghost.dimmed ? 0.3 : 0.5) : solidity(cell!);
        const material = cell?.material ?? 'wood';
        const crown = cell ? crownOf(b.col, b.row) : undefined;
        const part = (p: CrownPart) => (
          <Image source={getCrownArt(material, p)} style={[at(p.x, p.y, p.w, p.h) as any, { opacity }]} resizeMode="stretch" />
        );
        return (
          <React.Fragment key={`${b.row}${b.col}`}>
            {crown && part(crown.cap)}
            <Image source={getBlockArt(material, b.col, b.row)} style={[at(b.x, b.y, b.w, b.h) as any, { opacity }]} resizeMode="stretch" />
            {crown?.trim && part(crown.trim)}
          </React.Fragment>
        );
      })}
      {ship.foot.map((f) => {
        const cell = getCastleCell(art, f.col, 0);
        return cell && (
          <Image key={`foot_${f.col}`} source={(CASTLE_TOWER_ART[cell.material] ?? CASTLE_TOWER_ART.wood).foot} style={[at(f.x, f.y, f.w, f.h) as any, { opacity: solidity(cell) }]} resizeMode="stretch" />
        );
      })}
      {litWindows && WINDOWS.map((w, i) => {
        const c = getCastleCell(castle, w.col, w.row);
        if (!c || isBuilding(c)) return null;
        return <LitWindow key={`lit_${w.col}_${w.row}`} left={(w.x - A.hullX) * k} top={(w.y - top) * k} w={w.w * k} h={w.h * k} phase={i % 3} />;
      })}
      <Image source={getHullArt(getCastleCell(art, 2, 0)?.material)} style={at(ship.x, ship.y, ship.w, ship.h) as any} resizeMode="stretch" />

      {cells.map(({ place, c }) => {
        const box = wallBox(place);
        const key = `touch_${c.col}_${c.row}`;
        const name = `${CASTLE_COL_NAMES[c.col]}, floor ${c.row + 1}`;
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
            {renderBlock?.(c)}
          </TouchableOpacity>
        );
      })}

      {ghosts.map(({ col, row, dimmed }) => {
        const place = getBlockPlace(col, row);
        if (!place) return null;
        return (
          <TouchableOpacity
            key={`ghost_${col}_${row}`}
            activeOpacity={0.8}
            onPress={() => onPressGhost?.(col, row)}
            accessibilityRole="button"
            accessibilityLabel={`Build ${CASTLE_COL_NAMES[col]}, floor ${row + 1}`}
            style={[wallBox(place), { zIndex: 6, alignItems: 'center', justifyContent: 'center' }]}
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
