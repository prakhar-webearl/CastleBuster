import React from 'react';
import { Image, ImageSourcePropType, StyleProp, View, ViewStyle } from 'react-native';
import { CASTLE_COL_NAMES, getCastleCell, getColumnHeights } from '../features/castle/castleRules';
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
/** Towers stand in front of the middle part. */
const DRAW_ORDER = [1, 0, 2];

const A = CASTLE_ART;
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
}

/** The castle drawn from its blocks: each column has its own height and its own roof. */
export default function CastleView({
  castle, k, style, onPressBlock, ghosts = [], onPressGhost, renderBlock, nowMs, renderBuilding, onPressBuilding,
}: Props) {
  const heights = getColumnHeights(castle);
  const height = artHeight(Math.max(1, ...heights));
  const baseY = height - A.hullH + A.hullRail; // foot of the ground floor
  const blockY = (row: number) => baseY - A.blockH - row * A.step;
  const at = (x: number, y: number, w: number, h: number): ViewStyle => ({
    position: 'absolute', left: (x - A.hullX) * k, top: y * k, width: w * k, height: h * k,
  });
  const isBuilding = (c: CastleCell) => nowMs !== undefined && !!c.buildEndsAt && c.buildEndsAt > nowMs;
  const cells = DRAW_ORDER.flatMap((col) =>
    Array.from({ length: heights[col] }, (_, row) => getCastleCell(castle, col, row)!)
  );

  return (
    <View style={[{ width: A.hullW * k, height: height * k }, style]} pointerEvents={onPressBlock || onPressGhost ? 'box-none' : 'none'}>
      {DRAW_ORDER.map((col) => {
        const top = getCastleCell(castle, col, heights[col] - 1);
        if (!top) return null;
        return (
          <React.Fragment key={`col_${col}`}>
            {cells.filter((c) => c.col === col).map((c) => (
              <Image
                key={c.row}
                source={BLOCK_SPRITES[c.material][col]}
                style={[at(A.blockX[col], blockY(c.row), A.blockW[col], A.blockH) as any, isBuilding(c) && { opacity: 0.4 }]}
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
      <Image
        source={HULL_SPRITES[getCastleCell(castle, 1, 0)?.material ?? 'wood']}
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
              <BuildingFx width={box.width as number} height={box.height as number} progress={total > 0 ? 1 - left / total : 0} remSec={remSec} compact />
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

      {ghosts.map(({ col, row, dimmed }) => (
        <TouchableOpacity
          key={`ghost_${col}_${row}`}
          activeOpacity={0.8}
          onPress={() => onPressGhost?.(col, row)}
          accessibilityRole="button"
          accessibilityLabel={`Build ${CASTLE_COL_NAMES[col]}, floor ${row + 1}`}
          style={[
            at(WALL_X[col], blockY(row) + 3, WALL_W[col], A.step - 5),
            {
              zIndex: 3, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
              borderColor: dimmed ? '#DCE8ED' : '#C9FFC0',
              backgroundColor: dimmed ? 'rgba(110,135,146,0.88)' : 'rgba(62,178,80,0.88)',
            },
          ]}
        >
          <View style={{ width: 26 * k, height: 26 * k, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ position: 'absolute', width: 26 * k, height: 7 * k, backgroundColor: '#FFFFFF', borderRadius: 2 }} />
            <View style={{ position: 'absolute', width: 7 * k, height: 26 * k, backgroundColor: '#FFFFFF', borderRadius: 2 }} />
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
}
