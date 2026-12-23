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

/**
 * A castle is 24 blocks on six floors, 5 + 5 + 5 + 5 + 3 + 1: together they are the whole castle
 * picture. Columns go left to right; the fifth floor has the three in the middle, the sixth one.
 */
export const CASTLE_COLS = castleConfig.maxGridCols;
export const CASTLE_ROWS = castleConfig.maxGridRows;
/** Is there a place for a block at (col, row)? */
export const isCastleSlot = (col: number, row: number): boolean =>
  col >= 0 && col < CASTLE_COLS && row >= 0 && (row <= 3 || (row === 4 && col >= 1 && col <= 3) || (row === 5 && col === 2));
/** How many blocks fit in each column. */
export const CASTLE_COL_MAX = Array.from({ length: CASTLE_COLS }, (_, col) =>
  Array.from({ length: CASTLE_ROWS }, (_r, row) => row).filter((row) => isCastleSlot(col, row)).length
);
export const MAX_CASTLE_BLOCKS = CASTLE_COL_MAX.reduce((n, h) => n + h, 0);

/**
 * Castle level, 1 to 8: the start castle has 3 blocks and every level allows three more, up to 24
 * (the whole castle). Each level starts at its own Castle arena.
 */
export const CASTLE_LEVEL_BLOCKS = [3, 6, 9, 12, 15, 18, 21, 24];
const CASTLE_LEVEL_ARENAS = [1, 3, 6, 9, 13, 17, 21, 25];
export const CASTLE_MAX_LEVEL = CASTLE_LEVEL_BLOCKS.length;
export function getCastleLevel(arenaId: number): number {
  return Math.max(1, CASTLE_LEVEL_ARENAS.filter((at) => arenaId >= at).length);
}
/** First Castle arena of a castle level. */
export function getCastleLevelArena(level: number): number {
  return CASTLE_LEVEL_ARENAS[Math.max(1, Math.min(CASTLE_MAX_LEVEL, level)) - 1];
}
export function getCastleMaxBlocks(arenaId: number): number {
  return CASTLE_LEVEL_BLOCKS[getCastleLevel(arenaId) - 1];
}
export const CASTLE_COL_NAMES = ['Far Left', 'Left', 'Middle', 'Right', 'Far Right'];

/** Coins to take one block to its next material. */
export const BLOCK_UPGRADES: Partial<Record<BlockMaterial, { next: BlockMaterial; label: string; cost: number }>> = {
  wood: { next: 'ironwood', label: 'Iron', cost: 15 },
  ironwood: { next: 'steel', label: 'Steel', cost: 30 },
  steel: { next: 'brick', label: 'Brick', cost: 55 },
  brick: { next: 'marble', label: 'Stone', cost: 90 },
};
/** The five block levels, weakest first. */
export const CASTLE_MATERIALS: BlockMaterial[] = ['wood', 'ironwood', 'steel', 'brick', 'marble'];
export const CASTLE_MATERIAL_LABEL: Record<BlockMaterial, string> = {
  wood: 'Wood', ironwood: 'Iron', steel: 'Steel', brick: 'Brick', marble: 'Stone', roof: 'Turret',
};
/** Level 1..5 of a block. */
export const getBlockLevel = (m: BlockMaterial): number => Math.max(1, CASTLE_MATERIALS.indexOf(m) + 1);
/** Saves from when a castle had three levels: the same level in the new set. */
const OLD_MATERIALS: Record<string, BlockMaterial> = { stone: 'ironwood', reinforced: 'steel' };
const readMaterial = (m: string): BlockMaterial => OLD_MATERIALS[m] ?? (CASTLE_MATERIALS.includes(m as BlockMaterial) ? (m as BlockMaterial) : 'wood');
export const CHEAPEST_BLOCK_WOOD = Math.min(...Object.values(castleConfig.blocks).map((b) => b.cost.wood));

export const getCastleCell = (castle: CastleCell[], col: number, row: number) =>
  castle.find((c) => c.col === col && c.row === row);

/** Blocks standing in each column, counted from the ground up. */
export function getColumnHeights(castle: CastleCell[]): number[] {
  return Array.from({ length: CASTLE_COLS }, (_, col) => {
    let h = 0;
    while (h < CASTLE_COL_MAX[col] && getCastleCell(castle, col, h)) h++;
    return h;
  });
}

/** Columns of the 24-block castle that took over each column of the older 3-column one. */
const OLD_COLS = [[0, 1], [2], [3, 4]];
const OLD_SIZE = 3;
/** The three blocks every castle stands on. */
export const CASTLE_BASE_COLS = [1, 2, 3];

/**
 * Makes any saved castle a valid block castle.
 * - Castles with 3 columns: a tower block becomes two blocks side by side, a middle block one, so
 *   nothing gets weaker and every hero keeps the place. Builds still running are done. The start
 *   castle (three wood blocks) is the new start castle.
 * - Older still, one cell per floor: each floor becomes five blocks of its material. `heroSpots` =
 *   crew places that castle had; wood blocks are added for free where it had more places than its
 *   floors can seat now.
 */
export function toBlockCastle(castle: CastleCell[], heroSpots = 0): CastleCell[] {
  const cells = castle
    .filter((c) => c && isCastleSlot(c.col, c.row))
    .map((c) => ({ ...c, material: readMaterial(c.material), ...(c.fromMaterial ? { fromMaterial: readMaterial(c.fromMaterial) } : null) }));
  const hasGround = (cols: number[]) => cols.every((col) => !!getCastleCell(cells, col, 0));
  const out: CastleCell[] = [];
  if (hasGround(CASTLE_BASE_COLS)) {
    getColumnHeights(cells).forEach((h, col) => {
      for (let row = 0; row < h; row++) out.push(getCastleCell(cells, col, row)!);
    });
    return out;
  }
  const put = (from: CastleCell, col: number, row: number) =>
    out.push({ col, row, material: from.material, hasWindow: from.material !== 'wood' });
  if (hasGround([0, 1, 2])) {
    if (cells.length === OLD_SIZE && cells.every((c) => c.material === 'wood')) {
      CASTLE_BASE_COLS.forEach((col) => put(cells[0], col, 0));
      return out;
    }
    OLD_COLS.forEach((cols, old) => {
      for (let row = 0; row < OLD_SIZE; row++) {
        const c = getCastleCell(cells, old, row);
        if (!c) break;
        cols.forEach((col) => put(c, col, row));
      }
    });
    return out;
  }
  const floors: CastleCell[] = [];
  for (let row = 0; row < OLD_SIZE; row++) {
    const floor = cells.find((c) => c.row === row);
    if (!floor) break;
    floors.push(floor);
  }
  if (!floors.length) floors.push({ col: 0, row: 0, material: 'wood' });
  floors.forEach((floor, row) => {
    for (let col = 0; col < CASTLE_COLS; col++) put(floor, col, row);
  });
  const towerRows = Math.min(OLD_SIZE, Math.ceil(heroSpots / 2));
  for (let row = floors.length; row < towerRows; row++) {
    CASTLE_BASE_COLS.forEach((col) => out.push({ col, row, material: 'wood' }));
  }
  return out;
}

const TIER_STATS = castleConfig.tierStats as Record<BlockMaterial, { hp: number; weight: number; color: string }>;

const isEndCol = (col: number) => col === 0 || col === CASTLE_COLS - 1;
/** Is the floor under (col, row) wide enough to go up there? */
function hasSupport(castle: CastleCell[], col: number, row: number): boolean {
  const near = (c: number) => !!getCastleCell(castle, c, row - 1);
  return row === CASTLE_ROWS - 1 ? near(col - 1) && near(col + 1) : near(col - 1) || near(col + 1);
}

/**
 * A strong base before you build high: from the third floor up, every block on the floors underneath
 * must be at least Level 2 (Iron). The second floor can go on any base.
 */
export const FLOOR_BASE_LEVEL = 2;
const FIRST_STRONG_ROW = 2;
/** Are all blocks of this floor at that level? A block being upgraded counts once that is done. */
function isFloorStrong(castle: CastleCell[], row: number, now = Date.now()): boolean {
  return castle
    .filter((c) => c.row === row)
    .every((c) => getBlockLevel((c.buildEndsAt ?? 0) > now ? c.fromMaterial ?? 'wood' : c.material) >= FLOOR_BASE_LEVEL);
}
/** The lowest floor to upgrade before a block can go on `row` (-1 = none). */
export function weakFloorUnder(castle: CastleCell[], row: number, now = Date.now()): number {
  for (let r = 0; row >= FIRST_STRONG_ROW && r < row; r++) if (!isFloorStrong(castle, r, now)) return r;
  return -1;
}
/** What to do about a floor that is too weak (0 = the ground floor). */
export const floorTooWeakText = (row: number) =>
  `Upgrade all of floor ${row + 1} to Level ${FLOOR_BASE_LEVEL} (${CASTLE_MATERIAL_LABEL[CASTLE_MATERIALS[FLOOR_BASE_LEVEL - 1]]}) first`;

/**
 * Pure function: checks whether an empty (col, row) slot can be built.
 * Dependency rule: row 0 is always supported by the boat hull;
 * row > 0 requires a built block directly underneath at (col, row - 1) and one more beside that
 * (so 3 blocks carry 2, and 2 carry 1); the top tower stands on the whole fifth floor. From the third
 * floor up, every block on the floors underneath must be Level 2 or higher.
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
  if (!isCastleSlot(col, row)) {
    return { ok: false, reason: 'No block fits here' };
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
    // Never a lone, thin tower
    if (!hasSupport(castle, col, row)) {
      return { ok: false, reason: row === CASTLE_ROWS - 1 ? `Finish floor ${row} first` : `Build more of floor ${row} first` };
    }
    const weak = weakFloorUnder(castle, row);
    if (weak >= 0) {
      return { ok: false, reason: floorTooWeakText(weak) };
    }
    // The end towers of the upper floors lean on the wall beside them
    if (isEndCol(col) && row >= 2 && !getCastleCell(castle, col === 0 ? 1 : 3, row)) {
      return { ok: false, reason: 'Build the block beside it first' };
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
  const totalHp = readyOrBuilding.reduce((s, c) => s + (TIER_STATS[c.material]?.hp ?? 40), 0);
  const totalWeight = readyOrBuilding.reduce((s, c) => s + (TIER_STATS[c.material]?.weight ?? 4), 0);

  const upgradedCount = readyOrBuilding.filter(
    (c) => getBlockLevel(c.material) > 1
  ).length;
  // One level per five blocks above the start castle, and one per five upgraded blocks.
  const blockLevel =
    1 + Math.floor(Math.max(0, readyOrBuilding.length - CASTLE_BASE_COLS.length) / CASTLE_COLS) + Math.floor(upgradedCount / CASTLE_COLS);
  const level = arenaId !== undefined ? getCastleLevel(arenaId) : blockLevel;
  const maxBlocks = arenaId !== undefined ? getCastleMaxBlocks(arenaId) : MAX_CASTLE_BLOCKS;

  // Every block above the start castle slows it, heavier materials a little more
  // (the battle engine's castleDriveSpeed is the same rule).
  const woodW = TIER_STATS.wood?.weight ?? 1.1;
  const extraWeight = readyOrBuilding.reduce((s, c) => s + Math.max(0, (TIER_STATS[c.material]?.weight ?? woodW) - woodW), 0);
  const speedMultiplier = Math.max(0.45, Math.min(1.0, 1 - 0.018 * Math.max(0, readyOrBuilding.length - 3) - 0.004 * extraWeight));

  const topLevel = Math.max(1, ...readyOrBuilding.map((c) => getBlockLevel(c.material)));
  const maxTierLabel = CASTLE_MATERIAL_LABEL[CASTLE_MATERIALS[topLevel - 1]];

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
