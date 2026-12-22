import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, ImageSourcePropType, StyleProp, View, ViewStyle } from 'react-native';
import { CASTLE_COL_NAMES, getCastleCell, getColumnHeights } from '../features/castle/castleRules';
import { currentCastle, isUpgrading } from '../features/castle/inProgress';
import { BlockMaterial, CastleCell } from '../types/game';
import BuildingFx from './BuildingFx';
import { TouchableOpacity } from './SoundTouchable';

type Piece = [ImageSourcePropType, ImageSourcePropType, ImageSourcePropType]; // left tower, middle, right tower

const WOOD_BLOCKS: Piece = [
  require('../../assets/castle/blocks/block_wood_left.webp'),
  require('../../assets/castle/blocks/block_wood_mid.webp'),
  require('../../assets/castle/blocks/block_wood_right.webp'),
];
const WOOD_ROOFS: Piece = [
  require('../../assets/castle/blocks/roof_wood_left.webp'),
  require('../../assets/castle/blocks/roof_wood_mid.webp'),
  require('../../assets/castle/blocks/roof_wood_right.webp'),
];
export const BLOCK_SPRITES: Record<BlockMaterial, Piece> = {
  wood: WOOD_BLOCKS,
  stone: [
    require('../../assets/castle/blocks/block_stone_left.webp'),
    require('../../assets/castle/blocks/block_stone_mid.webp'),
    require('../../assets/castle/blocks/block_stone_right.webp'),
  ],
  reinforced: [
    require('../../assets/castle/blocks/block_iron_left.webp'),
    require('../../assets/castle/blocks/block_iron_mid.webp'),
    require('../../assets/castle/blocks/block_iron_right.webp'),
  ],
  roof: WOOD_BLOCKS,
};
export const ROOF_SPRITES: Record<BlockMaterial, Piece> = {
  wood: WOOD_ROOFS,
  stone: [
    require('../../assets/castle/blocks/roof_stone_left.webp'),
    require('../../assets/castle/blocks/roof_stone_mid.webp'),
    require('../../assets/castle/blocks/roof_stone_right.webp'),
  ],
  reinforced: [
    require('../../assets/castle/blocks/roof_iron_left.webp'),
    require('../../assets/castle/blocks/roof_iron_mid.webp'),
    require('../../assets/castle/blocks/roof_iron_right.webp'),
  ],
  roof: WOOD_ROOFS,
};
const HULL_SPRITES: Record<BlockMaterial, ImageSourcePropType> = {
  wood: require('../../assets/castle/layers/hull_front.webp'),
  stone: require('../../assets/castle/layers/hull_front_stone.webp'),
  reinforced: require('../../assets/castle/layers/hull_front_iron.webp'),
  roof: require('../../assets/castle/layers/hull_front.webp'),
};

/** Where each piece sits, in art px (crop boxes of scripts/build_castle_blocks.py). */
export const CASTLE_ART = {
  blockX: [0, 77, 212],
  blockW: [90, 149, 90],
  blockH: 63,
  /** A block stands a little inside the ledge of the one below. */
  step: 58.5,
  roofX: [0, 92, 209],
  roofW: [94, 121, 95],
  roofH: 126,
  roofDrop: 4,
  hullW: 324.4,
  hullH: 178.4,
  hullX: -13.8,
  /** The hull's rail covers the foot of the ground floor. */
  hullRail: 13,
};
/** Solid wall of each column (no ledge overhang): buttons and badges are centred on it. */
const WALL_X = [13, 80, 224];
const WALL_W = [66, 143, 65];
/** The arched window of a tower block (left / right column), in art px inside the block. */
const TOWER_WINDOW: Record<number, { x: number; y: number; w: number; h: number }> = {
  0: { x: 41, y: 30, w: 12, h: 21 },
  2: { x: 39, y: 30, w: 11, h: 21 },
};

/** A warm lamp-lit window: soft orange halo, golden glass, bright core, gentle flicker. */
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
          backgroundColor: 'rgba(255,170,60,0.30)', opacity: flicker,
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute', left, top, width: w, height: h,
          borderTopLeftRadius: w / 2, borderTopRightRadius: w / 2, borderRadius: 1,
          backgroundColor: '#F7A531', overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end',
        }}
      >
        <Animated.View
          style={{
            width: w * 0.62, height: h * 0.78, marginBottom: h * 0.06,
            borderTopLeftRadius: w * 0.31, borderTopRightRadius: w * 0.31,
            backgroundColor: '#FFE38A', opacity: flicker,
          }}
        />
      </View>
    </>
  );
}

/** Towers stand in front of the middle part. */
const DRAW_ORDER = [1, 0, 2];

const A = CASTLE_ART;
/** "+" build button size and its gap above the roof (art units). */
const GHOST_BTN = 46;
const GHOST_GAP = 4;
const artHeight = (rows: number) => A.hullH - A.hullRail + A.blockH + (rows - 1) * A.step - A.roofDrop + A.roofH;

interface Props {
  castle: CastleCell[];
  /** Screen size of one art px; the hull is 324 art px wide. */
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
  /** Light the tower windows (lamps inside), as on the home screen. */
  litWindows?: boolean;
}

/** The castle drawn from its blocks: each column has its own height and its own roof. */
export default function CastleView({
  castle, k, style, onPressBlock, ghosts = [], onPressGhost, renderBlock, nowMs, renderBuilding, onPressBuilding, litWindows = false,
}: Props) {
  const heights = getColumnHeights(castle);
  // room above the roofs for the "+" build buttons, so they sit on top of each column
  const ghostPad = ghosts.length ? A.step + GHOST_GAP + 6 : 0;
  const height = artHeight(Math.max(1, ...heights)) + ghostPad;
  const baseY = height - A.hullH + A.hullRail; // foot of the ground floor
  const blockY = (row: number) => baseY - A.blockH - row * A.step;
  const at = (x: number, y: number, w: number, h: number): ViewStyle => ({
    position: 'absolute', left: (x - A.hullX) * k, top: y * k, width: w * k, height: h * k,
  });
  const isBuilding = (c: CastleCell) => nowMs !== undefined && !!c.buildEndsAt && c.buildEndsAt > nowMs;
  // what is drawn: a block being upgraded keeps its old look (and roof, hull) until it is done
  const art = nowMs === undefined ? castle : currentCastle(castle, nowMs);
  const cells = DRAW_ORDER.flatMap((col) =>
    Array.from({ length: heights[col] }, (_, row) => getCastleCell(castle, col, row)!)
  );

  return (
    <View style={[{ width: A.hullW * k, height: height * k }, style]} pointerEvents={onPressBlock || onPressGhost ? 'box-none' : 'none'}>
      {DRAW_ORDER.map((col) => {
        const top = getCastleCell(art, col, heights[col] - 1);
        if (!top) return null;
        return (
          <React.Fragment key={`col_${col}`}>
            {cells.filter((c) => c.col === col).map((c) => (
              <Image
                key={c.row}
                source={BLOCK_SPRITES[getCastleCell(art, c.col, c.row)!.material][col]}
                style={[at(A.blockX[col], blockY(c.row), A.blockW[col], A.blockH) as any, isBuilding(c) && !isUpgrading(c, nowMs) && { opacity: 0.4 }]}
                resizeMode="stretch"
              />
            ))}
            <Image
              source={ROOF_SPRITES[top.material][col]}
              style={at(A.roofX[col], blockY(heights[col] - 1) - A.roofH + A.roofDrop, A.roofW[col], A.roofH) as any}
              resizeMode="stretch"
            />
          </React.Fragment>
        );
      })}
      {litWindows && cells.filter((c) => TOWER_WINDOW[c.col] && !isBuilding(c)).map((c) => {
        const win = TOWER_WINDOW[c.col];
        return (
          <LitWindow
            key={`lit_${c.col}_${c.row}`}
            left={(A.blockX[c.col] + win.x - A.hullX) * k}
            top={(blockY(c.row) + win.y) * k}
            w={win.w * k}
            h={win.h * k}
            phase={(c.col + c.row * 2) % 3}
          />
        );
      })}
      <Image
        source={HULL_SPRITES[getCastleCell(art, 1, 0)?.material ?? 'wood']}
        style={at(A.hullX, height - A.hullH, A.hullW, A.hullH) as any}
        resizeMode="stretch"
      />

      {cells.map((c) => {
        const box = at(WALL_X[c.col], blockY(c.row) + 3, WALL_W[c.col], A.step);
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
        // A see-through block on top of the column's roof (or on the empty floor), with the "+" on it.
        const boxH = A.step - 5;
        const top =
          heights[col] > 0
            ? blockY(heights[col] - 1) - A.roofH + A.roofDrop - boxH - GHOST_GAP
            : blockY(row) + 3;
        return (
          <TouchableOpacity
            key={`ghost_${col}_${row}`}
            activeOpacity={0.8}
            onPress={() => onPressGhost?.(col, row)}
            accessibilityRole="button"
            accessibilityLabel={`Build ${CASTLE_COL_NAMES[col]}, floor ${row + 1}`}
            style={[at(WALL_X[col], top, WALL_W[col], boxH), { zIndex: 6, alignItems: 'center', justifyContent: 'center' }]}
          >
            <Image
              source={BLOCK_SPRITES.wood[col]}
              style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', opacity: dimmed ? 0.3 : 0.55 }}
              resizeMode="stretch"
            />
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
                backgroundColor: dimmed ? '#7C8E98' : '#3FB24A', borderWidth: 2, borderColor: '#FFFFFF',
                borderBottomWidth: 3.5, borderBottomColor: dimmed ? '#4E5D66' : '#1F7A27',
              }}
            >
              <View style={{ position: 'absolute', width: 24 * k, height: 7 * k, backgroundColor: '#FFFFFF', borderRadius: 2 }} />
              <View style={{ position: 'absolute', width: 7 * k, height: 24 * k, backgroundColor: '#FFFFFF', borderRadius: 2 }} />
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
