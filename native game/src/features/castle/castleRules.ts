import { BlockMaterial, CastleCell } from '../../types/game';
import castleConfig from './castleConfig.json';

export interface CastleStats {
  level: number;
  maxBlocks: number;
  builtCount: number;
  totalHp: number;
  totalWeight: number;
  speedMultiplier: number; // 0.45 .. 1.0
  maxTierLabel: string;
}

/** A castle is 3 columns (left tower, middle, right tower) of up to 3 blocks. */
export const CASTLE_COLS = castleConfig.maxGridCols;
export const CASTLE_ROWS = castleConfig.maxGridRows;
export const MAX_CASTLE_BLOCKS = CASTLE_COLS * CASTLE_ROWS;

/**
 * Castle level: one level per 4 Castle arenas (1-4 = 1 ... 25-28 = 7). Each level allows one
 * more block: 3 (the start castle) up to 9 (the whole castle).
 */
export const CASTLE_LEVEL_BLOCKS = [3, 4, 5, 6, 7, 8, 9];
export const CASTLE_MAX_LEVEL = CASTLE_LEVEL_BLOCKS.length;
const CASTLE_ARENAS_PER_LEVEL = 4;
export function getCastleLevel(arenaId: number): number {
  return Math.max(1, Math.min(CASTLE_MAX_LEVEL, 1 + Math.floor((arenaId - 1) / CASTLE_ARENAS_PER_LEVEL)));
}
/** First Castle arena of a castle level. */
export function getCastleLevelArena(level: number): number {
  return 1 + (Math.max(1, level) - 1) * CASTLE_ARENAS_PER_LEVEL;
}
export function getCastleMaxBlocks(arenaId: number): number {
  return CASTLE_LEVEL_BLOCKS[getCastleLevel(arenaId) - 1];
}
export const CASTLE_COL_NAMES = ['Left Tower', 'Middle', 'Right Tower'];

/** Coins to take one block to its next material. */
export const BLOCK_UPGRADES: Partial<Record<BlockMaterial, { next: BlockMaterial; label: string; cost: number }>> = {
  wood: { next: 'stone', label: 'Stone', cost: 35 },
  stone: { next: 'reinforced', label: 'Iron', cost: 85 },
};
export const CHEAPEST_BLOCK_WOOD = Math.min(...Object.values(castleConfig.blocks).map((b) => b.cost.wood));

export const getCastleCell = (castle: CastleCell[], col: number, row: number) =>
  castle.find((c) => c.col === col && c.row === row);

/** Blocks standing in each column, counted from the ground up. */
export function getColumnHeights(castle: CastleCell[]): number[] {
  return Array.from({ length: CASTLE_COLS }, (_, col) => {
    let h = 0;
    while (h < CASTLE_ROWS && getCastleCell(castle, col, h)) h++;
    return h;
  });
}

/**
 * Makes any saved castle a valid block castle. Castles from before blocks had one cell per floor:
 * each floor becomes three blocks of its material. `heroSpots` = crew places that castle had; wood
 * towers are added for free where it had more places than its floors can seat now.
 */
export function toBlockCastle(castle: CastleCell[], heroSpots = 0): CastleCell[] {
  const cells = castle.filter((c) => c && c.col >= 0 && c.col < CASTLE_COLS && c.row >= 0 && c.row < CASTLE_ROWS);
  const isBlocks = Array.from({ length: CASTLE_COLS }, (_, col) => getCastleCell(cells, col, 0)).every(Boolean);
  const out: CastleCell[] = [];
  if (isBlocks) {
    getColumnHeights(cells).forEach((h, col) => {
      for (let row = 0; row < h; row++) out.push(getCastleCell(cells, col, row)!);
    });
    return out;
  }
  const floors: CastleCell[] = [];
  for (let row = 0; row < CASTLE_ROWS; row++) {
    const floor = cells.find((c) => c.row === row);
    if (!floor) break;
    floors.push(floor);
  }
  if (!floors.length) floors.push({ col: 0, row: 0, material: 'wood' });
  for (const floor of floors) {
    for (let col = 0; col < CASTLE_COLS; col++) {
      out.push({ ...floor, col, material: floor.material === 'roof' ? 'wood' : floor.material });
    }
  }
  const towerRows = Math.min(CASTLE_ROWS, Math.ceil(heroSpots / 2));
  for (let row = floors.length; row < towerRows; row++) {
    out.push({ col: 0, row, material: 'wood' }, { col: 2, row, material: 'wood' });
  }
  return out;
}

const TIER_STATS = castleConfig.tierStats as Record<BlockMaterial, { hp: number; weight: number; color: string }>;

/**
 * Pure function: checks whether an empty (col, row) slot can be built.
 * Dependency rule: row 0 is always supported by the boat hull;
 * row > 0 requires a built block directly underneath at (col, row - 1).
 */
export function canBuildSlot(
  castle: CastleCell[],
  col: number,
  row: number,
  maxBlocks: number
): { ok: boolean; reason?: string } {
  if (castle.some((c) => c.col === col && c.row === row)) {
    return { ok: false, reason: 'Slot already built' };
  }
  if (castle.length >= maxBlocks) {
    return { ok: false, reason: `Max ${maxBlocks} blocks reached` };
  }
  if (row > 0) {
    const below = castle.find((c) => c.col === col && c.row === row - 1);
    if (!below) {
      return { ok: false, reason: 'Build the block below first' };
    }
    if (below.buildEndsAt && below.buildEndsAt > Date.now()) {
      return { ok: false, reason: 'Wait for the block below' };
    }
  }
  return { ok: true };
}

/**
 * Pure function: computes Castle Level, Max Blocks, Total HP, Weight, and Battle Speed Factor.
 */
/** arenaId (a Castle arena): the castle's level and block limit follow it. */
export function computeCastleStats(castle: CastleCell[], arenaId?: number): CastleStats {
  const readyOrBuilding = castle;
  const totalHp = readyOrBuilding.reduce((s, c) => s + (TIER_STATS[c.material]?.hp ?? 52), 0);
  const totalWeight = readyOrBuilding.reduce((s, c) => s + (TIER_STATS[c.material]?.weight ?? 10), 0);

  const upgradedCount = readyOrBuilding.filter(
    (c) => c.material === 'stone' || c.material === 'reinforced'
  ).length;
  // One level per three blocks above the ground floor, and one per three upgraded blocks.
  const blockLevel =
    1 + Math.floor(Math.max(0, readyOrBuilding.length - CASTLE_COLS) / CASTLE_COLS) + Math.floor(upgradedCount / CASTLE_COLS);
  const level = arenaId !== undefined ? getCastleLevel(arenaId) : blockLevel;
  const maxBlocks = arenaId !== undefined ? getCastleMaxBlocks(arenaId) : MAX_CASTLE_BLOCKS;

  const cap = castleConfig.foundationCapacity;
  const speedMultiplier = Math.max(0.45, Math.min(1.0, cap / Math.max(40, totalWeight)));

  const hasIron = readyOrBuilding.some((c) => c.material === 'reinforced');
  const hasStone = readyOrBuilding.some((c) => c.material === 'stone');
  const maxTierLabel = hasIron ? 'Stone-Iron' : hasStone ? 'Wood-Stone' : 'Wood';

  return {
    level,
    maxBlocks,
    builtCount: readyOrBuilding.length,
    totalHp,
    totalWeight,
    speedMultiplier: Number(speedMultiplier.toFixed(2)),
    maxTierLabel,
  };
}
