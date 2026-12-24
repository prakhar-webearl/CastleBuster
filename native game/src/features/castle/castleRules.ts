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
 * A castle has up to 24 blocks on six floors. Every floor is centred on the ship (castlePlan.ts); a
 * block's column only says which place of its floor it has, in the order FLOOR_ORDER.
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
 * Castle level, 1 to 7: blocks per floor, from the ground up. The start castle is level 1, and every
 * level has three blocks more, up to 24. Each level starts at its own Castle arena.
 */
export const CASTLE_LEVEL_FLOORS = [
  [3, 2, 1],
  [3, 3, 3],
  [4, 4, 3, 1],
  [4, 4, 4, 3],
  [5, 5, 5, 3],
  [5, 5, 5, 3, 2, 1],
  [5, 5, 5, 5, 3, 1],
];
export const CASTLE_LEVEL_BLOCKS = CASTLE_LEVEL_FLOORS.map((floors) => floors.reduce((n, f) => n + f, 0));
const CASTLE_LEVEL_ARENAS = [1, 3, 6, 10, 14, 19, 25];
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
/** Names of a floor's places, by how many blocks it has. */
const PLACE_NAMES = [
  ['Middle'],
  ['Left', 'Right'],
  ['Left', 'Middle', 'Right'],
  ['Far Left', 'Left', 'Right', 'Far Right'],
  ['Far Left', 'Left', 'Middle', 'Right', 'Far Right'],
];
/** Where a block stands on its floor, in words (a block that is not built yet: where it will stand). */
export function getPlaceName(castle: Pick<CastleCell, 'col' | 'row'>[], cell: { col: number; row: number }): string {
  const cols = [...new Set([cell.col, ...castle.filter((c) => c.row === cell.row).map((c) => c.col)])].sort((a, b) => a - b);
  return PLACE_NAMES[cols.length - 1]?.[cols.indexOf(cell.col)] ?? 'Middle';
}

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

/** The columns a floor fills, in this order: the middle first, then its sides, then its ends. */
const FLOOR_ORDER = [2, 1, 3, 0, 4];
/** Blocks on each floor, from the ground up. */
export const getFloorCounts = (castle: Pick<CastleCell, 'col' | 'row'>[]): number[] =>
  Array.from({ length: CASTLE_ROWS }, (_, row) => castle.filter((c) => c.row === row).length);
/** The level whose blocks are being built now (0 = first): the lowest one that is not complete. */
function openLevel(counts: number[]): number {
  const at = CASTLE_LEVEL_FLOORS.findIndex((floors) => floors.some((n, row) => counts[row] < n));
  return at < 0 ? CASTLE_LEVEL_FLOORS.length : at;
}
/** The next free place on each floor that still misses blocks of the level being built. */
export function getNextSlots(castle: Pick<CastleCell, 'col' | 'row'>[]): { col: number; row: number }[] {
  const counts = getFloorCounts(castle);
  const floors = CASTLE_LEVEL_FLOORS[openLevel(counts)] ?? [];
  return floors
    .map((n, row) => ({ n, row, col: FLOOR_ORDER[counts[row]] }))
    // no floor gets wider than the one under it
    .filter(({ n, row }) => counts[row] < n && (row === 0 || counts[row] < counts[row - 1]))
    .map(({ col, row }) => ({ col, row }));
}
/** Is it a castle these levels can lead to? */
function isPlanned(castle: CastleCell[]): boolean {
  const counts = getFloorCounts(castle);
  const at = openLevel(counts);
  if (at === 0) return false;
  const most = CASTLE_LEVEL_FLOORS[at] ?? CASTLE_LEVEL_FLOORS[at - 1];
  return counts.every((n, row) => n <= (most[row] ?? 0) && (row === 0 || n <= counts[row - 1])
    && FLOOR_ORDER.slice(0, n).every((col) => !!getCastleCell(castle, col, row)));
}
/** The start castle: level 1, all wood. */
export const startCastle = (): CastleCell[] => levelCastle(1);
/** The complete castle of a level, all wood. */
export const levelCastle = (level: number): CastleCell[] =>
  CASTLE_LEVEL_FLOORS[level - 1].flatMap((n, row) => FLOOR_ORDER.slice(0, n).map((col) => ({ col, row, material: 'wood' as BlockMaterial })));
/**
 * Moves the blocks of an older castle to the places the levels have now. No block and no upgrade is
 * lost: a block whose place is still there stays, the others go to the free places, the strongest
 * lowest. Wood blocks are added for free up to the start castle.
 */
export function toPlannedCastle(castle: CastleCell[]): CastleCell[] {
  if (isPlanned(castle)) return castle;
  const places: { col: number; row: number }[] = startCastle().map(({ col, row }) => ({ col, row }));
  while (places.length < Math.min(castle.length, MAX_CASTLE_BLOCKS)) places.push(getNextSlots(places)[0]);
  const stay = castle.filter((c) => places.some((p) => p.col === c.col && p.row === c.row));
  const move = castle.filter((c) => !stay.includes(c)).sort((a, b) => getBlockLevel(b.material) - getBlockLevel(a.material));
  const free = places.filter((p) => !getCastleCell(stay, p.col, p.row)).sort((a, b) => a.row - b.row);
  return [...stay, ...free.map((p, i) => ({ ...(move[i] ?? { material: 'wood' as BlockMaterial }), ...p }))];
}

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
const CASTLE_BASE_COLS = [1, 2, 3];

/** Makes any saved castle one of the castles of today's levels. */
export const toBlockCastle = (castle: CastleCell[], heroSpots = 0): CastleCell[] => toPlannedCastle(readCastle(castle, heroSpots));

/**
 * Reads older castles as 5-column ones.
 * - Castles with 3 columns: a tower block becomes two blocks side by side, a middle block one, so
 *   nothing gets weaker and every hero keeps the place. Builds still running are done. The start
 *   castle (three wood blocks) is the new start castle.
 * - Older still, one cell per floor: each floor becomes five blocks of its material. `heroSpots` =
 *   crew places that castle had; wood blocks are added for free where it had more places than its
 *   floors can seat now.
 */
function readCastle(castle: CastleCell[], heroSpots = 0): CastleCell[] {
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

/**
 * A strong castle before a bigger one: to build the blocks of a castle level, the blocks of the levels
 * before it must be at these block levels (1 Wood .. 5 Stone). One row per castle level, one number
 * per level before it.
 */
export const CASTLE_LEVEL_NEEDS: number[][] = [
  [],
  [2],
  [2, 2],
  [3, 3, 3],
  [4, 4, 4, 2],
  [5, 5, 5, 3, 2],
  [5, 5, 5, 4, 3, 2],
];
/** The castle level a block's place belongs to. */
export const getPlaceLevel = ({ col, row }: { col: number; row: number }): number =>
  CASTLE_LEVEL_FLOORS.findIndex((floors) => FLOOR_ORDER.indexOf(col) < (floors[row] ?? 0)) + 1;
const materialOf = (blockLevel: number) => CASTLE_MATERIAL_LABEL[CASTLE_MATERIALS[blockLevel - 1]];
const levelRange = (from: number, to: number) => (from === to ? `${from}` : `${from}-${to}`);
/** What a castle level needs, levels with the same need together ("1-3" -> Brick). */
export function getLevelNeeds(level: number): { levels: string; material: string }[] {
  const needs = CASTLE_LEVEL_NEEDS[level - 1] ?? [];
  const out: { from: number; to: number; need: number }[] = [];
  needs.forEach((need, i) => {
    const last = out[out.length - 1];
    if (last && last.need === need) last.to = i + 1;
    else out.push({ from: i + 1, to: i + 1, need });
  });
  return out.map((q) => ({ levels: levelRange(q.from, q.to), material: materialOf(q.need) }));
}
/**
 * The blocks to upgrade before the castle's next blocks can be built (none = it can grow). A block
 * being upgraded counts once that is done.
 */
export function getWeakBlocks(castle: CastleCell[], now = Date.now()): CastleCell[] {
  const needs = CASTLE_LEVEL_NEEDS[openLevel(getFloorCounts(castle))] ?? [];
  return castle.filter((c) => {
    const has = getBlockLevel((c.buildEndsAt ?? 0) > now ? c.fromMaterial ?? 'wood' : c.material);
    return has < (needs[getPlaceLevel(c) - 1] ?? 0);
  });
}
/** What to do about them, the oldest blocks first. */
export function weakBlocksText(castle: CastleCell[], weak: CastleCell[]): string {
  const needs = CASTLE_LEVEL_NEEDS[openLevel(getFloorCounts(castle))] ?? [];
  const need = needs[Math.min(...weak.map(getPlaceLevel)) - 1];
  const levels = needs.map((n, i) => (n === need ? i + 1 : 0)).filter(Boolean);
  const left = weak.filter((c) => levels.includes(getPlaceLevel(c))).length;
  return `Upgrade Castle Level ${levelRange(levels[0], levels[levels.length - 1])} blocks to ${materialOf(need)} first (${left} left)`;
}
/** The least block level each block of a castle must have for the castle to have got this far. */
export function getLeastBlockLevel(castle: CastleCell[], cell: CastleCell): number {
  const reached = Math.max(...castle.map(getPlaceLevel));
  return CASTLE_LEVEL_NEEDS[reached - 1]?.[getPlaceLevel(cell) - 1] ?? 1;
}

/**
 * Pure function: checks whether an empty (col, row) slot can be built.
 * Only the places of the level being built are open (getNextSlots), on a finished block, and only
 * once the blocks of the levels before it are strong enough (CASTLE_LEVEL_NEEDS).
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
  if (!getNextSlots(castle).some((q) => q.col === col && q.row === row)) {
    return { ok: false, reason: row > 0 ? `Build more of floor ${row} first` : 'Finish this level first' };
  }
  if (row > 0) {
    const below = getCastleCell(castle, col, row - 1);
    if (below?.buildEndsAt && below.buildEndsAt > Date.now()) {
      return { ok: false, reason: 'Wait for the block below' };
    }
  }
  const weak = getWeakBlocks(castle);
  if (weak.length > 0) return { ok: false, reason: weakBlocksText(castle, weak) };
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
    1 + Math.floor(Math.max(0, readyOrBuilding.length - CASTLE_LEVEL_BLOCKS[0]) / CASTLE_COLS) + Math.floor(upgradedCount / CASTLE_COLS);
  const level = arenaId !== undefined ? getCastleLevel(arenaId) : blockLevel;
  const maxBlocks = arenaId !== undefined ? getCastleMaxBlocks(arenaId) : MAX_CASTLE_BLOCKS;

  // Every block above the start castle slows it, heavier materials a little more
  // (the battle engine's castleDriveSpeed is the same rule).
  const woodW = TIER_STATS.wood?.weight ?? 1.1;
  const extraWeight = readyOrBuilding.reduce((s, c) => s + Math.max(0, (TIER_STATS[c.material]?.weight ?? woodW) - woodW), 0);
  const speedMultiplier = Math.max(0.45, Math.min(1.0, 1 - 0.018 * Math.max(0, readyOrBuilding.length - CASTLE_LEVEL_BLOCKS[0]) - 0.004 * extraWeight));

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
