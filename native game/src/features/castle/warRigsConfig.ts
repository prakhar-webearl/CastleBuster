import { RIG_GEOM, RIG_WING_GEOM } from './warRigParts';
import { RIG_HULL_EXTRA } from './rigGear';
import { RIG_BIG_TOWERS, RIG_CAP_ART_H, RIG_CAP_GEOM, RIG_CAP_ROOF_H, RigCapKind } from './rigCaps';

export type WarRigId = 'castle' | 'war_rig';

/**
 * The war rig is a tank carrying a small castle: up to 3 floors of 5 blocks each.
 *   - A new rig starts as a 3 + 2 + 1 pyramid (3 blocks on the 1st floor, 2 on the 2nd, 1 on
 *     the 3rd, a belfry tower on top).
 *   - A new block goes at the left or right end of any floor, as long as that floor keeps no
 *     more blocks than the floor under it (3 below: the 2nd floor can grow to 3; the 1st floor
 *     grows to 5 and the tank gets longer).
 *   - Every floor is centred on the tank, so a 2-block floor sits between the 3 below it and
 *     a full 5 / 5 / 5 rig is the reference castle (5 towers, wings on both sides).
 *   - Every block is upgraded on its own through 6 levels:
 *     wood -> wood + iron -> steel cover -> brick + wood -> brick -> stone.
 *   - A tower can be built on every 3rd-floor block (its kind, big tower or small turret,
 *     follows its place in that floor, as in the reference castle); once the 3rd floor is full
 *     a side wing can be built on its left and on its right end. Towers and wings are upgraded
 *     through the same 6 levels, and heroes ride in them too: a small turret and a wing seat 1,
 *     a big tower 2 (lower and upper window). Full castle: 15 + 7 + 2 = 24 heroes.
 * Cells keep a grid index (col = i % 5, row = i / 5); only the drawing centres each floor.
 * Cells 15 / 16 = left / right wing, 17 + col = the tower on that column's 3rd-floor block
 * (all stored). Seat cells 22 + col = a big tower's upper window (not stored: it comes with the tower).
 */
export type RigBoxMaterial = 'wood' | 'iron' | 'steel' | 'brickwood' | 'brick' | 'stone';
export type RigCell = RigBoxMaterial | null;
/** Box material per deck cell (cell i = column i % 5, row floor(i / 5)); null = empty. */
export type RigBoxes = RigCell[];

/** Block levels in upgrade order (level n = RIG_LEVELS[n - 1]). */
export const RIG_LEVELS: RigBoxMaterial[] = ['wood', 'iron', 'steel', 'brickwood', 'brick', 'stone'];
export function getRigBoxLevel(mat: RigBoxMaterial): number {
  return RIG_LEVELS.indexOf(mat) + 1;
}

export const RIG_COLS = RIG_GEOM.cols;
export const RIG_ROWS = RIG_GEOM.rows;
export const MAX_RIG_BOXES = RIG_COLS * RIG_ROWS;
/** A new War Rig starts as the 3 + 2 + 1 castle. */
const RIG_START_CELLS = [1, 2, 3, 6, 7, 12];
export const MIN_RIG_BOXES = RIG_START_CELLS.length;
export const DEFAULT_RIG_BOXES: RigBoxes = (() => {
  const out: RigBoxes = [];
  // 3 + 2 blocks and the belfry on the 3rd floor (cell 12; it has no top step)
  for (const c of RIG_START_CELLS) {
    while (out.length <= c) out.push(null);
    out[c] = 'wood';
  }
  return out;
})();
/** Order rigs grow in (start, then each floor to 5, ends taken in turn): every prefix is a valid rig. */
const RIG_BUILD_ORDER = [...RIG_START_CELLS, 0, 8, 4, 5, 11, 9, 13, 10, 14];
/** Cells of the side wings (after the 15 block cells). */
export const RIG_WING_CELLS = { l: MAX_RIG_BOXES, r: MAX_RIG_BOXES + 1 } as const;
export function isRigWingCell(cell: number): boolean {
  return cell === RIG_WING_CELLS.l || cell === RIG_WING_CELLS.r;
}
/**
 * Towers stand on the 3rd floor's blocks. Column c's tower = cell RIG_TOWER_CELL0 + c (its base,
 * one floor; a small turret is whole with it), a big tower's top = RIG_TOWER_TOP_CELL0 + c (the
 * floors above, its roof lifted up). Each holds its own level. The middle column is the belfry:
 * it is the 3rd-floor piece itself (cell 12, standing on the 2nd floor, no block under it).
 */
export const RIG_TOWER_CELL0 = MAX_RIG_BOXES + 2;
export const RIG_TOWER_TOP_CELL0 = RIG_TOWER_CELL0 + RIG_COLS;
export const RIG_BELFRY_COL = 2;
/** Stored cells: 15 blocks, 2 wings, 5 tower bases, 5 tower tops. */
export const RIG_STORED_CELLS = RIG_TOWER_TOP_CELL0 + RIG_COLS;
export function isRigTowerCell(cell: number): boolean {
  return cell >= RIG_TOWER_CELL0 && cell < RIG_TOWER_CELL0 + RIG_COLS;
}
export function isRigTowerTopCell(cell: number): boolean {
  return cell >= RIG_TOWER_TOP_CELL0 && cell < RIG_TOWER_TOP_CELL0 + RIG_COLS;
}
/** Price and build time of a wing / a tower (blocks: getAddBoxCost). */
export const RIG_WING_COST = { coins: 2500, wood: 1200, sec: 60 };
export const RIG_TOWER_COST = { coins: 1500, wood: 700, sec: 45 };
/** Big towers seat 2 heroes; the rest 1. */
const BIG_TOWERS = RIG_BIG_TOWERS;

/** Number of boxes on the deck. */
export function rigBoxCount(boxes: RigBoxes): number {
  let n = 0;
  for (let i = 0; i < MAX_RIG_BOXES; i++) if (boxes[i]) n++;
  return n;
}

/** Deck cells that hold a box, in cell order. */
export function rigFilledCells(boxes: RigBoxes): number[] {
  const out: number[] = [];
  boxes.forEach((m, i) => {
    if (m && i < MAX_RIG_BOXES) out.push(i);
  });
  return out;
}

/** Boxes in cell order (materials only; wings are not boxes). */
export function rigMaterials(boxes: RigBoxes): RigBoxMaterial[] {
  return boxes.slice(0, MAX_RIG_BOXES).filter((m): m is RigBoxMaterial => !!m);
}

/** Filled columns of one floor, left to right. */
function rowCols(boxes: RigBoxes, row: number): number[] {
  const out: number[] = [];
  for (let c = 0; c < RIG_COLS; c++) if (boxes[row * RIG_COLS + c]) out.push(c);
  return out;
}

/**
 * Cells where something can be built next: a block at either end of any floor that has fewer
 * blocks than the floor under it (the 1st floor up to 5; the middle 3rd-floor piece is the belfry),
 * a tower on a 3rd-floor block (base, then a big tower's top), and once the 3rd floor is full the
 * two side wings.
 */
export function getRigBuildCells(boxes: RigBoxes): number[] {
  const out: number[] = [];
  // on each 3rd-floor block: its tower's base, then (big towers) the tower's top
  const top = rowCols(boxes, RIG_ROWS - 1);
  for (const c of top) {
    if (c === RIG_BELFRY_COL) {
      // once the 3rd floor is full the belfry can be rebuilt as a block with a small turret on it
      if (!boxes[RIG_TOWER_CELL0 + c] && top.length >= RIG_COLS) out.push(RIG_TOWER_CELL0 + c);
      continue;
    }
    if (!boxes[RIG_TOWER_CELL0 + c]) out.push(RIG_TOWER_CELL0 + c);
    else if (BIG_TOWERS.includes(RIG_TOWER_BY_COL[c]) && !boxes[RIG_TOWER_TOP_CELL0 + c]) out.push(RIG_TOWER_TOP_CELL0 + c);
  }
  if (rowCols(boxes, RIG_ROWS - 1).length >= RIG_COLS) {
    for (const c of [RIG_WING_CELLS.l, RIG_WING_CELLS.r]) if (!boxes[c]) out.push(c);
  }
  let below = RIG_COLS;
  for (let row = 0; row < RIG_ROWS; row++) {
    const cols = rowCols(boxes, row);
    if (cols.length < Math.min(RIG_COLS, below)) {
      if (!cols.length) out.push(row * RIG_COLS + 2);
      else {
        if (cols[0] > 0) out.push(row * RIG_COLS + cols[0] - 1);
        if (cols[cols.length - 1] < RIG_COLS - 1) out.push(row * RIG_COLS + cols[cols.length - 1] + 1);
      }
    }
    below = cols.length;
  }
  return out.sort((a, b) => a - b);
}

/**
 * Tower of each column, fixed so the castle grows one piece at a time (a new block never
 * changes a tower that stands): the middle one is the starting belfry, then big towers next to
 * it and small turrets at the ends, as in the full reference castle.
 */
export const RIG_TOWER_BY_COL: RigCapKind[] = ['horn_l', 'lamp', 'belfry', 'exhaust', 'horn_r'];
/**
 * Kind of the tower on column c, null if it isn't built. The middle column is the belfry (its
 * 3rd-floor piece) until its turret is built: then that piece is a block with a small turret on it.
 */
export function getRigTowerKind(boxes: RigBoxes, col: number): RigCapKind | null {
  if (!boxes[(RIG_ROWS - 1) * RIG_COLS + col]) return null;
  if (col === RIG_BELFRY_COL) return boxes[RIG_TOWER_CELL0 + col] ? 'tower' : 'belfry';
  if (!boxes[RIG_TOWER_CELL0 + col]) return null;
  return RIG_TOWER_BY_COL[col] ?? null;
}

/** Is the tower on column c whole: a big tower with its top built, any other built tower? */
export function isRigTowerFull(boxes: RigBoxes, col: number): boolean {
  const kind = getRigTowerKind(boxes, col);
  return !!kind && (!BIG_TOWERS.includes(kind) || !!boxes[RIG_TOWER_TOP_CELL0 + col]);
}

/**
 * Every place a hero can ride (one each): every block (the belfry's hero looks out of its
 * window), built wings, every tower base, every big tower's top. Starting castle: 3 + 2 + 1 = 6;
 * full castle: 15 blocks + 2 wings + 5 turrets / tower bases + 2 big tower tops = 24.
 */
export function getRigSeatCells(boxes: RigBoxes): number[] {
  const out = rigFilledCells(boxes);
  for (const c of [RIG_WING_CELLS.l, RIG_WING_CELLS.r]) if (boxes[c] && getRigWingRow(boxes) > 0) out.push(c);
  for (let c = 0; c < RIG_COLS; c++) {
    if (!boxes[RIG_TOWER_CELL0 + c] || !getRigTowerKind(boxes, c)) continue;
    out.push(RIG_TOWER_CELL0 + c);
    if (boxes[RIG_TOWER_TOP_CELL0 + c] && BIG_TOWERS.includes(RIG_TOWER_BY_COL[c])) out.push(RIG_TOWER_TOP_CELL0 + c);
  }
  return out;
}
export function rigSeatCount(boxes: RigBoxes): number {
  return getRigSeatCells(boxes).length;
}
/** The stored piece a seat belongs to (every seat is its own piece). */
export function getRigSeatOwnerCell(cell: number): number {
  return cell;
}
/** Engine (col, row) of a seat: blocks as they are, wings at col -1 / 5 on row 2, a tower's base
 * on row 3 above its block, a big tower's top on row 4. */
export function getRigSeatCoord(cell: number): { col: number; row: number } {
  if (cell === RIG_WING_CELLS.l) return { col: -1, row: RIG_ROWS - 1 };
  if (cell === RIG_WING_CELLS.r) return { col: RIG_COLS, row: RIG_ROWS - 1 };
  if (isRigTowerCell(cell)) return { col: cell - RIG_TOWER_CELL0, row: RIG_ROWS };
  if (isRigTowerTopCell(cell)) return { col: cell - RIG_TOWER_TOP_CELL0, row: RIG_ROWS + 1 };
  return getRigSlot(cell);
}
/** Short name of a seat / buildable cell for the UI. */
export function getRigCellLabel(cell: number): string {
  if (isRigWingCell(cell)) return cell === RIG_WING_CELLS.l ? 'LEFT WING' : 'RIGHT WING';
  if (isRigTowerTopCell(cell)) return 'TOWER TOP';
  if (isRigTowerCell(cell)) return 'TOWER';
  return `FLOOR ${getRigSlot(cell).row + 1}`;
}
/** Price of building `cell` next. */
export function getRigBuildCost(boxes: RigBoxes, cell: number): { coins: number; wood: number; sec: number } {
  if (isRigWingCell(cell)) return RIG_WING_COST;
  if (isRigTowerCell(cell) || isRigTowerTopCell(cell)) return RIG_TOWER_COST;
  const n = rigBoxCount(boxes);
  return { ...getAddBoxCost(n), sec: Math.min(60, 4 + n * 2) };
}

/** Arena (1-based id) a cell's floor opens at. */
export function getRigCellUnlockArena(cell: number): number {
  if (isRigWingCell(cell) || isRigTowerCell(cell) || isRigTowerTopCell(cell)) return RIG_ROW_UNLOCK_ARENA[RIG_ROW_UNLOCK_ARENA.length - 1];
  return RIG_ROW_UNLOCK_ARENA[getRigSlot(cell).row] ?? RIG_ROW_UNLOCK_ARENA[RIG_ROW_UNLOCK_ARENA.length - 1];
}

/** The rig with a new wood box at `cell`. */
export function addRigBoxAt(boxes: RigBoxes, cell: number): RigBoxes {
  const out = boxes.slice();
  while (out.length <= cell) out.push(null);
  out[cell] = 'wood';
  return out;
}

/** Mad Max heroes every War Rig crew starts with (given free, seated in the first two boxes). */
export const RIG_STARTER_HEROES = ['scrap_raider', 'ice_pickaxer'] as const;

/** Is this a rig the build rules can reach (each floor one unbroken run, sizes as rigs grow)? */
function isValidRigShape(boxes: RigBoxes): boolean {
  const n = [0, 1, 2].map((r) => rowCols(boxes, r));
  for (const cols of n) if (cols.length && cols[cols.length - 1] - cols[0] !== cols.length - 1) return false;
  if (boxes.slice(RIG_STORED_CELLS).some(Boolean)) return false;
  if ((boxes[RIG_WING_CELLS.l] || boxes[RIG_WING_CELLS.r]) && rigBoxCount(boxes) < MAX_RIG_BOXES) return false;
  for (let c = 0; c < RIG_COLS; c++) {
    if (boxes[RIG_TOWER_CELL0 + c] && !boxes[(RIG_ROWS - 1) * RIG_COLS + c]) return false;
    if (boxes[RIG_TOWER_TOP_CELL0 + c] && (!boxes[RIG_TOWER_CELL0 + c] || !BIG_TOWERS.includes(RIG_TOWER_BY_COL[c]))) return false;
  }
  const [a, b, c] = n.map((x) => x.length);
  // never smaller than the starting 3 + 2 + 1, never more blocks than the floor below
  return a >= 3 && b >= 2 && b <= a && c >= 1 && c <= b;
}

/** `levels` (best first) laid out along the build order: at least the starting castle. */
/**
 * `levels` (best first) laid out along the build order (at least the starting castle).
 * extras.towers: 'start' = the belfry on the middle top block, 'all' = a tower on every 3rd-floor
 * block; extras.wings: how many wings (full castles only); extras.mat: their level.
 */
function rigFromLevels(
  levels: RigBoxMaterial[],
  extras: { towers?: 'start' | 'all'; wings?: number; mat?: RigBoxMaterial } = { towers: 'start' }
): RigBoxes {
  const sorted = levels.slice().sort((x, y) => getRigBoxLevel(y) - getRigBoxLevel(x));
  const n = Math.max(MIN_RIG_BOXES, Math.min(MAX_RIG_BOXES, sorted.length));
  const out: RigBoxes = [];
  RIG_BUILD_ORDER.slice(0, n).forEach((cell, i) => {
    while (out.length <= cell) out.push(null);
    out[cell] = sorted[i] ?? 'wood';
  });
  const mat = extras.mat ?? 'wood';
  const put = (cell: number) => {
    while (out.length <= cell) out.push(null);
    out[cell] = mat;
  };
  const wings = extras.wings ?? 0;
  if (n >= MAX_RIG_BOXES && wings > 0) {
    put(RIG_WING_CELLS.l);
    if (wings > 1) put(RIG_WING_CELLS.r);
  }
  // 'all': a whole tower on every 3rd-floor block
  for (const c of rowCols(out, RIG_ROWS - 1)) {
    if (extras.towers !== 'all' || (c === RIG_BELFRY_COL && rowCols(out, RIG_ROWS - 1).length < RIG_COLS)) continue;
    put(RIG_TOWER_CELL0 + c);
    if (BIG_TOWERS.includes(RIG_TOWER_BY_COL[c])) put(RIG_TOWER_TOP_CELL0 + c);
  }
  return out;
}

function padRigBoxes(boxes: RigBoxes): RigBoxes {
  const out = boxes.slice(0, RIG_STORED_CELLS);
  while (out.length && !out[out.length - 1]) out.pop();
  if (isValidRigShape(out)) return out;
  const wings = (out[RIG_WING_CELLS.l] ? 1 : 0) + (out[RIG_WING_CELLS.r] ? 1 : 0);
  return rigFromLevels(rigMaterials(boxes), { towers: 'start', wings });
}

/** Mad Max arena (1-based id) where each floor opens up for new blocks (the castle starts with
 * all 3 floors, so every floor can grow from the start). */
export const RIG_ROW_UNLOCK_ARENA = [29, 29, 29];
/** Towers that replace their block: the lone belfry stands straight on the 2nd floor. */
export const RIG_SUNK_TOWERS: RigCapKind[] = ['belfry'];

export const RIG_MATERIAL_LABEL: Record<RigBoxMaterial, string> = {
  wood: 'Wood',
  iron: 'Wood + Iron',
  steel: 'Steel Cover',
  brickwood: 'Brick + Wood',
  brick: 'Brick',
  stone: 'Stone',
};
/** Armor bonus each box adds to the rig, by level (percent of base HP). */
export const RIG_BOX_ARMOR_PCT: Record<RigBoxMaterial, number> = { wood: 2, iron: 3, steel: 4, brickwood: 5, brick: 6, stone: 7 };
const RIG_BASE_ARMOR_PCT = 8;

/** Next level of a block, its price and how long the builder takes (seconds). */
export const RIG_NEXT_MATERIAL: Record<RigBoxMaterial, { next: RigBoxMaterial; coins: number; wood: number; sec: number } | null> = {
  wood: { next: 'iron', coins: 300, wood: 150, sec: 20 },
  iron: { next: 'steel', coins: 500, wood: 250, sec: 30 },
  steel: { next: 'brickwood', coins: 800, wood: 400, sec: 40 },
  brickwood: { next: 'brick', coins: 1200, wood: 600, sec: 50 },
  brick: { next: 'stone', coins: 1800, wood: 900, sec: 60 },
  stone: null,
};

/** Mad Max arena (1-based id) where each block level can first be upgraded to (shown on the road). */
export const RIG_MATERIAL_UNLOCK_ARENA: Record<RigBoxMaterial, number> = {
  wood: 29,
  iron: 31,
  steel: 36,
  brickwood: 42,
  brick: 50,
  stone: 58,
};
/** Block level that opens at this arena, if any (for the Trophy Road). */
export function rigMaterialUnlockAt(arenaId: number): { level: number; name: string } | null {
  const mat = RIG_LEVELS.find((m) => m !== 'wood' && RIG_MATERIAL_UNLOCK_ARENA[m] === arenaId);
  return mat ? { level: getRigBoxLevel(mat), name: RIG_MATERIAL_LABEL[mat] } : null;
}

/** One digit per cell: the block's level 1..6, '-' = empty. */
export function encodeRigBoxes(boxes: RigBoxes): string {
  return boxes.map((m) => (m ? String(getRigBoxLevel(m)) : '-')).join('');
}

/** Saves from before the castle rig used letters (w / s / g) on a 5 x 5 deck. */
const LEGACY_MAT: Record<string, RigBoxMaterial> = { w: 'wood', s: 'steel', g: 'stone' };
export function isLegacyRigCode(code: unknown): boolean {
  return typeof code === 'string' && /[wsg]/.test(code);
}

export function decodeRigBoxes(code: unknown): RigBoxes | null {
  if (typeof code !== 'string' || code.length === 0) return null;
  if (isLegacyRigCode(code)) {
    // Old rigs become the castle: as many blocks (at least the starting 6), the same upgrades.
    const mats = code.split('').map((c) => LEGACY_MAT[c]).filter((m): m is RigBoxMaterial => !!m);
    return mats.length ? rigFromLevels(mats, { towers: 'start' }) : null;
  }
  const boxes: RigBoxes = code.split('').map((c) => RIG_LEVELS[Number(c) - 1] ?? null);
  return rigBoxCount(boxes) ? padRigBoxes(boxes) : null;
}

/** Old saves stored a 1..8 rig level: the starting castle. */
export function rigBoxesFromLegacyLevel(_level: number): RigBoxes {
  return DEFAULT_RIG_BOXES.slice();
}

export function getRigSlot(index: number) {
  return { col: index % RIG_COLS, row: Math.floor(index / RIG_COLS) };
}

/** Cost of the next box (the box count after buying is boxes.length + 1). */
export function getAddBoxCost(boxCount: number): { coins: number; wood: number } {
  const n = boxCount + 1;
  return { coins: 150 + n * 90, wood: 80 + n * 45 };
}

/**
 * Where the next box can go right now: `open` = buildable cells whose floor is unlocked at
 * this arena; `lockedArena` = earliest arena that opens a buildable cell when none is open
 * (null when the deck is full).
 */
/**
 * War Rig level: one level per 5 Mad Max arenas (29-33 = 1 ... 64-68 = 8). Each level allows
 * this many castle pieces in all (blocks, tower bases, tower tops and wings); level 8 = the
 * whole castle. A new rig (3 + 2 + 1) is level 1's 6.
 */
export const RIG_LEVEL_PIECES = [6, 7, 9, 12, 15, 18, 21, 24];
export const RIG_MAX_LEVEL = RIG_LEVEL_PIECES.length;
const RIG_LEVEL_ARENA0 = 29;
const RIG_ARENAS_PER_LEVEL = 5;
export function getRigLevel(arenaId: number): number {
  return Math.max(1, Math.min(RIG_MAX_LEVEL, 1 + Math.floor((arenaId - RIG_LEVEL_ARENA0) / RIG_ARENAS_PER_LEVEL)));
}
/** First arena of a War Rig level. */
export function getRigLevelArena(level: number): number {
  return RIG_LEVEL_ARENA0 + (Math.max(1, level) - 1) * RIG_ARENAS_PER_LEVEL;
}
export function getRigMaxPieces(arenaId: number): number {
  return RIG_LEVEL_PIECES[getRigLevel(arenaId) - 1];
}
/** Castle pieces built (blocks, tower bases, tower tops, wings). */
export function rigPieceCount(boxes: RigBoxes): number {
  let n = 0;
  for (let i = 0; i < boxes.length; i++) if (boxes[i]) n++;
  return n;
}

/**
 * A strong base before you build higher (the castle grows like a real one):
 * - width: a floor may be as wide as the floor under it, never wider (getRigBuildCells).
 * - level: every block on the floors under the new piece must be upgraded to at least this level.
 */
export const RIG_BASE_LEVEL_NEED = {
  floor2: 1, // 2nd floor
  floor3: 2, // 3rd floor: base at Wood + Iron
  tower: 4, // towers (4th floor): base at Brick + Wood
  towerTop: 5, // tall tower tops (5th floor): base and the tower at Brick
  wing: 3, // side wings: base at Steel Cover
} as const;

/** Lowest block level on rows 0..lastRow (0 if one is missing a level). */
function baseLevel(boxes: RigBoxes, lastRow: number, extra: number[] = []): number {
  let lo = 6;
  for (let i = 0; i < (lastRow + 1) * RIG_COLS; i++) if (boxes[i]) lo = Math.min(lo, getRigBoxLevel(boxes[i] as RigBoxMaterial));
  for (const c of extra) if (boxes[c]) lo = Math.min(lo, getRigBoxLevel(boxes[c] as RigBoxMaterial));
  return lo;
}

/** Why a build cell can't be built yet (null = it can). */
export function getRigCellBlock(boxes: RigBoxes, cell: number): string | null {
  const lvlName = (n: number) => `Level ${n} (${RIG_MATERIAL_LABEL[RIG_LEVELS[n - 1]]})`;
  const needLevel = (n: number, lastRow: number, what: string, extra: number[] = []) =>
    baseLevel(boxes, lastRow, extra) < n ? `Upgrade every block under it to ${lvlName(n)} first to build ${what}.` : null;
  if (isRigWingCell(cell)) return needLevel(RIG_BASE_LEVEL_NEED.wing, RIG_ROWS - 1, 'a side wing');
  if (isRigTowerTopCell(cell)) return needLevel(RIG_BASE_LEVEL_NEED.towerTop, RIG_ROWS - 1, 'the tower top', [RIG_TOWER_CELL0 + (cell - RIG_TOWER_TOP_CELL0)]);
  if (isRigTowerCell(cell)) return needLevel(RIG_BASE_LEVEL_NEED.tower, RIG_ROWS - 1, 'a tower');
  const row = Math.floor(cell / RIG_COLS);
  if (row === 0) return null;
  return needLevel(row === 1 ? RIG_BASE_LEVEL_NEED.floor2 : RIG_BASE_LEVEL_NEED.floor3, row - 1, `on the ${row === 1 ? '2nd' : '3rd'} floor`);
}

type RigNeed = keyof typeof RIG_BASE_LEVEL_NEED;
/** Which rule of RIG_BASE_LEVEL_NEED a cell falls under (null = 1st floor, nothing under it). */
function rigNeedOf(cell: number): RigNeed | null {
  if (isRigWingCell(cell)) return 'wing';
  if (isRigTowerTopCell(cell)) return 'towerTop';
  if (isRigTowerCell(cell)) return 'tower';
  return ([null, 'floor2', 'floor3'] as const)[getRigSlot(cell).row];
}
/** One way to build the whole rig, piece by piece, for the pictures of its levels: blocks, then towers, then wings. */
const RIG_LEVEL_ORDER = [
  ...RIG_BUILD_ORDER,
  RIG_TOWER_CELL0 + 2, RIG_TOWER_CELL0 + 1, RIG_TOWER_CELL0 + 3,
  RIG_TOWER_TOP_CELL0 + 1, RIG_TOWER_TOP_CELL0 + 3, RIG_TOWER_CELL0,
  RIG_TOWER_CELL0 + 4, RIG_WING_CELLS.l, RIG_WING_CELLS.r,
];
/** The full rig of a War Rig level: older pieces upgraded as far as the rules ask for, new ones Wood. */
export function levelRig(level: number): RigBoxes {
  let out: RigBoxes = [];
  for (const cell of RIG_LEVEL_ORDER.slice(0, RIG_LEVEL_PIECES[level - 1])) {
    const what = out.length >= MIN_RIG_BOXES && rigPieceCount(out) >= MIN_RIG_BOXES ? rigNeedOf(cell) : null;
    if (what) {
      const need = RIG_BASE_LEVEL_NEED[what];
      const rows = what === 'floor2' ? 1 : what === 'floor3' ? 2 : RIG_ROWS;
      const under = what === 'towerTop' ? cell - RIG_COLS : -1;
      out = out.map((m, i) => (m && (i < rows * RIG_COLS || i === under) && getRigBoxLevel(m) < need ? RIG_LEVELS[need - 1] : m));
    }
    out = addRigBoxAt(out, cell);
  }
  return out;
}
/** The strictest upgrade a War Rig level asks for before its new pieces can be built (null = none). */
export function getRigLevelNeed(level: number): { material: RigBoxMaterial; what: RigNeed } | null {
  if (level < 2) return null;
  const kinds = RIG_LEVEL_ORDER.slice(RIG_LEVEL_PIECES[level - 2], RIG_LEVEL_PIECES[level - 1])
    .map(rigNeedOf)
    .filter((k): k is RigNeed => !!k && RIG_BASE_LEVEL_NEED[k] > 1)
    .sort((a, b) => RIG_BASE_LEVEL_NEED[b] - RIG_BASE_LEVEL_NEED[a]);
  return kinds.length ? { material: RIG_LEVELS[RIG_BASE_LEVEL_NEED[kinds[0]] - 1], what: kinds[0] } : null;
}

export function getRigBuildOptions(
  boxes: RigBoxes,
  arenaId: number
): { open: number[]; lockedArena: number | null; levelCap?: boolean; blocked: { cell: number; reason: string }[] } {
  const all = getRigBuildCells(boxes);
  const blocked: { cell: number; reason: string }[] = [];
  const cells = all.filter((c) => {
    const why = getRigCellBlock(boxes, c);
    if (why) blocked.push({ cell: c, reason: why });
    return !why;
  });
  // the War Rig's level caps the pieces: the next level (a few arenas on) allows more
  if (cells.length && rigPieceCount(boxes) >= getRigMaxPieces(arenaId)) {
    const lvl = getRigLevel(arenaId);
    return { open: [], lockedArena: lvl < RIG_MAX_LEVEL ? getRigLevelArena(lvl + 1) : null, levelCap: true, blocked: [] };
  }
  const open = cells.filter((c) => arenaId >= getRigCellUnlockArena(c));
  if (open.length || !cells.length) return { open, lockedArena: null, blocked };
  return { open, lockedArena: Math.min(...cells.map(getRigCellUnlockArena)), blocked };
}

export function getRigArmorPct(boxes: RigBoxes): number {
  return RIG_BASE_ARMOR_PCT + rigMaterials(boxes).reduce((sum, m) => sum + RIG_BOX_ARMOR_PCT[m], 0);
}

export function getRigHpMult(boxes: RigBoxes): number {
  return 1 + getRigArmorPct(boxes) / 100;
}

/** Engine sprite key: 'war_rig:<levels>' (the engine builds the rig from it); 'castle' stays 'castle'. */
export function getEngineRigKey(rig: WarRigId, boxes: RigBoxes): string {
  return rig === 'war_rig' ? 'war_rig:' + encodeRigBoxes(boxes) : 'castle';
}

export function normalizeWarRigId(id?: string | null): WarRigId {
  if (!id || id === 'castle') return 'castle';
  return 'war_rig';
}

export function getEnemyRigForArena(arenaId: number): WarRigId {
  return arenaId >= 29 ? 'war_rig' : 'castle';
}

/** Enemy rigs get more blocks and higher levels deeper into the Mad Max arenas (arenaId is 1-based). */
export function getEnemyRigBoxes(arenaId: number, playerBoxes?: RigBoxes, extra = 0): RigBoxes {
  const depth = Math.max(0, arenaId - 29); // 0..39
  // Never weaker than the player's rig: at least as many blocks, each at least as upgraded
  // (extra: a few more blocks for harder matchups).
  const pLevels = rigMaterials(playerBoxes ?? []).map(getRigBoxLevel).sort((a, b) => b - a);
  const count = Math.max(MIN_RIG_BOXES, Math.min(MAX_RIG_BOXES, Math.max(6 + Math.floor(depth / 4), pLevels.length + extra)));
  const base = 1 + Math.floor(depth / 8); // 1..5
  const bumped = Math.floor((depth % 8) * (count / 8)); // part of the rig already one level up
  const levels = Array.from({ length: count }, (_, i) => Math.min(6, Math.max(base + (i < bumped ? 1 : 0), pLevels[i] ?? 0)));
  // towers on the whole top floor, wings on full castles, both at the rig's base level
  return rigFromLevels(levels.map((l) => RIG_LEVELS[l - 1]), { towers: 'all', wings: count >= MAX_RIG_BOXES ? 2 : 0, mat: RIG_LEVELS[Math.min(6, base) - 1] });
}

export function getEnemyEngineRigKey(arenaId: number, playerBoxes?: RigBoxes, extra = 0): string {
  return getEngineRigKey(getEnemyRigForArena(arenaId), getEnemyRigBoxes(arenaId, playerBoxes, extra));
}

/** Layout of the assembled rig in the hull's pixel space (hull is RIG_GEOM.hullW wide). */
export interface RigCapPlacement {
  kind: RigCapKind;
  key: string; // sprite key, e.g. 'cap_stone_tower'
  index: number; // the tower's base: its 3rd-floor cell
  /** Cell of a big tower's top (2nd build step; -1 = none) and whether the tower is whole. */
  topCell: number;
  topBuilt: boolean;
  /** Sprite of the tower above its base floor (a big tower's top has its own level). */
  topKey: string;
  x: number;
  y: number; // top edge of the cap sprite, same space as the parts
  w: number;
  h: number;
  /** Base alone (big tower without its top): the art's top roofH (roof) sits straight on its
   *  bottom floor (boxH). 0 = the whole art. */
  roofH: number;
}

export interface RigPartPlacement {
  key: string; // part sprite key, e.g. 'box_wood_A'
  index: number; // slot index
  x: number;
  y: number; // top edge, relative to the top of the assembled image
  w: number;
  h: number;
}

export interface RigWingPlacement {
  side: 'l' | 'r';
  key: string;
  index: number; // the wing's cell (RIG_WING_CELLS)
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Block art per floor, by how many blocks the floor has (left to right): A battlements,
 *  B framed crate, C balcony with bars, D plank crate, E braced wall, T tower stone. */
export const RIG_KIND_LAYOUT: Record<number, Record<number, string>> = {
  0: { 1: 'A', 2: 'BA', 3: 'BAB', 4: 'ABAB', 5: 'ABABA' },
  1: { 1: 'D', 2: 'ED', 3: 'CEC', 4: 'CDEC', 5: 'CDCEC' },
  2: { 1: 'T', 2: 'CC', 3: 'CTC', 4: 'CTCB', 5: 'CTCBB' },
};

/** Hull length in columns: the 1st floor's blocks (2..5). */
export function getRigBaseSpan(boxes: RigBoxes): { cols: number } {
  return { cols: Math.min(RIG_COLS, Math.max(2, rowCols(boxes, 0).length)) };
}

/** The weakest block's level: the tank base is built of it. */
export function getRigBaseMaterial(boxes: RigBoxes): RigBoxMaterial {
  const mats = rigMaterials(boxes);
  if (!mats.length) return 'wood';
  return RIG_LEVELS[Math.min(...mats.map(getRigBoxLevel)) - 1];
}

/**
 * Column position (in columns from the hull's first box column, may be fractional) of every
 * filled cell: each floor is centred on the hull. Also the art kind of each block.
 */
export function getRigCellPlaces(boxes: RigBoxes): Record<number, { vc: number; kind: string }> {
  const m = getRigBaseSpan(boxes).cols;
  const out: Record<number, { vc: number; kind: string }> = {};
  for (let row = 0; row < RIG_ROWS; row++) {
    const cols = rowCols(boxes, row);
    const kinds = RIG_KIND_LAYOUT[row][cols.length] ?? '';
    cols.forEach((c, i) => {
      out[row * RIG_COLS + c] = { vc: (m - 1) / 2 + i - (cols.length - 1) / 2, kind: kinds[i] ?? 'A' };
    });
  }
  return out;
}

/** Wings hang off the ends of the full 3rd floor (-1: that floor isn't full yet). */
export function getRigWingRow(boxes: RigBoxes): number {
  return rowCols(boxes, RIG_ROWS - 1).length >= RIG_COLS ? RIG_ROWS - 1 : -1;
}

/** Battlement top art size (hull px) and how far it sits down over its block's top edge. */
export const RIG_PARAPET = { w: 118, h: 52, sink: 7 } as const;

/**
 * Layout of the assembled rig in the hull's pixel space. `ghostCells` (builder) are empty
 * cells shown as "+" slots at the ends of their floor; the image makes room for them.
 */
export function getRigLayout(boxes: RigBoxes, ghostCells: number[] = []) {
  const G = RIG_GEOM;
  const span = getRigBaseSpan(boxes);
  const places = getRigCellPlaces(boxes);
  const cells = rigFilledCells(boxes);
  // Raw space: the hull's top-left corner is (0, 0); everything is shifted at the end.
  const colX = (vc: number) => G.col0X + vc * G.colStep;
  const boxTop = (row: number) => G.deckY - (row + 1) * G.rowStep;
  const parts: RigPartPlacement[] = cells.map((i) => {
    const mat = boxes[i] as RigBoxMaterial;
    const { row } = getRigSlot(i);
    return { key: `box_${mat}_${places[i].kind}`, index: i, x: colX(places[i].vc), y: G.deckY - row * G.rowStep - G.boxH, w: G.boxW, h: G.boxH };
  });
  const byIndex: Record<number, RigPartPlacement> = {};
  for (const p of parts) byIndex[p.index] = p;
  // Towers stand on the 3rd floor's blocks (art bottom on the block's top). The belfry is the
  // middle 3rd-floor piece itself: it stands on the 2nd floor and its block isn't drawn. A big
  // tower with only its base shows the art's bottom floor with its roof set straight on it.
  // index = the base's cell (the belfry: cell 12), topCell = a big tower's top (-1: none).
  const caps: RigCapPlacement[] = [];
  const towerGhosts: { cell: number; x: number; y: number; w: number; h: number }[] = [];
  const seats: { cell: number; x: number; y: number; w: number; h: number }[] = parts.map((p) => ({ cell: p.index, x: p.x, y: p.y, w: p.w, h: p.h }));
  for (let c = 0; c < RIG_COLS; c++) {
    const p = byIndex[(RIG_ROWS - 1) * RIG_COLS + c];
    if (!p) continue;
    const kind = getRigTowerKind(boxes, c);
    const big = BIG_TOWERS.includes(RIG_TOWER_BY_COL[c]);
    const baseCell = RIG_TOWER_CELL0 + c;
    const topCell = RIG_TOWER_TOP_CELL0 + c;
    if (c === RIG_BELFRY_COL && kind === 'belfry') {
      if (ghostCells.includes(baseCell)) {
        // "+" to rebuild it as a block with a turret: just above the belfry
        const gh = G.boxH * 0.7;
        towerGhosts.push({ cell: baseCell, x: p.x, y: p.y + G.boxH - (RIG_CAP_ART_H.belfry ?? 0) - gh - 4, w: G.boxW, h: gh });
      }
      caps.push({
        kind, key: `cap_${boxes[p.index]}_${kind}`, topKey: `cap_${boxes[p.index]}_${kind}`, index: p.index, topCell: -1, topBuilt: true,
        x: p.x - RIG_CAP_GEOM.padX, y: p.y - RIG_CAP_GEOM.up + G.rowStep, w: RIG_CAP_GEOM.w, h: RIG_CAP_GEOM.h, roofH: 0,
      });
      p.key = '';
      continue;
    }
    if (kind) {
      const full = isRigTowerFull(boxes, c);
      caps.push({
        kind, key: `cap_${boxes[baseCell]}_${kind}`, topKey: `cap_${(big && boxes[topCell]) || boxes[baseCell]}_${kind}`,
        index: baseCell, topCell: big ? topCell : -1, topBuilt: full,
        x: p.x - RIG_CAP_GEOM.padX, y: p.y - RIG_CAP_GEOM.up, w: RIG_CAP_GEOM.w, h: RIG_CAP_GEOM.h,
        roofH: full ? 0 : RIG_CAP_ROOF_H[kind] ?? 0,
      });
      seats.push({ cell: baseCell, x: p.x, y: p.y - G.rowStep, w: G.boxW, h: G.boxH });
      if (big && boxes[topCell]) seats.push({ cell: topCell, x: p.x, y: p.y - 2 * G.rowStep, w: G.boxW, h: G.boxH });
      if (!full && ghostCells.includes(topCell)) {
        // the "+" for the top: just above the tower's roof (the roof moves up when the top is built)
        const roofH = RIG_CAP_ROOF_H[kind] ?? 0;
        const gh = G.boxH * 0.7;
        towerGhosts.push({ cell: topCell, x: p.x, y: p.y - G.boxH - roofH - gh - 4, w: G.boxW, h: gh });
      }
    } else if (ghostCells.includes(baseCell)) {
      towerGhosts.push({ cell: baseCell, x: p.x, y: p.y - G.rowStep, w: G.boxW, h: G.boxH });
    }
  }
  // Side wings: built ones, and the builder's "+" wing slots (drawn as ghosts).
  const wings: RigWingPlacement[] = [];
  const wingGhosts: { cell: number; x: number; y: number; w: number; h: number }[] = [];
  const wingRow = getRigWingRow(boxes);
  if (wingRow > 0) {
    const cols = rowCols(boxes, wingRow);
    for (const side of ['l', 'r'] as const) {
      const anchor = wingRow * RIG_COLS + (side === 'l' ? cols[0] : cols[cols.length - 1]);
      const p = byIndex[anchor];
      const W = RIG_WING_GEOM[side];
      const place = {
        x: side === 'l' ? p.x - W.w + W.tuck : p.x + G.boxW - W.tuck,
        y: boxTop(wingRow) - W.drop, w: W.w, h: W.h,
      };
      const cell = RIG_WING_CELLS[side];
      if (boxes[cell]) {
        wings.push({ side, key: `wing_${boxes[cell]}_${side}`, index: cell, ...place });
        seats.push({ cell, x: place.x + (place.w - G.boxW) / 2, y: p.y, w: G.boxW, h: G.boxH });
      } else if (ghostCells.includes(cell)) wingGhosts.push({ cell, ...place });
    }
  }
  const ghosts = ghostCells.filter((i) => i < MAX_RIG_BOXES).map((i) => {
    const { col, row } = getRigSlot(i);
    const rowVcs = cells.filter((c) => getRigSlot(c).row === row).map((c) => ({ col: getRigSlot(c).col, vc: places[c].vc }));
    let vc = (span.cols - 1) / 2;
    if (rowVcs.length) {
      const left = rowVcs.reduce((a, b) => (b.col < a.col ? b : a));
      const right = rowVcs.reduce((a, b) => (b.col > a.col ? b : a));
      vc = col < left.col ? left.vc - 1 : right.vc + 1;
    }
    return { cell: i, x: colX(vc), y: boxTop(row), w: G.boxW, h: G.boxH };
  });
  ghosts.push(...towerGhosts, ...wingGhosts);
  // Battlement tops (kangoore): the highest block of each column wears one (not under a tower
  // or the belfry); a block built on it takes it up. "+" slots on such a block sit above it.
  const parapets: RigPartPlacement[] = [];
  for (const p of parts) {
    if (!p.key) continue;
    const { col, row } = getRigSlot(p.index);
    const vc = places[p.index].vc;
    // (a block half under the floor above, as in a pyramid, still shows its top beside it)
    const covered = cells.filter((c) => getRigSlot(c).row === row + 1).reduce((t, c) => t + Math.max(0, 1 - Math.abs(places[c].vc - vc)), 0);
    if (covered >= 0.9 || caps.some((cp) => cp.index === RIG_TOWER_CELL0 + col && row === RIG_ROWS - 1)) continue;
    parapets.push({ key: `parapet_${boxes[p.index]}`, index: p.index, x: p.x + p.w / 2 - RIG_PARAPET.w / 2, y: p.y - RIG_PARAPET.h + RIG_PARAPET.sink, w: RIG_PARAPET.w, h: RIG_PARAPET.h });
  }
  for (const g of ghosts) {
    const on = parapets.some((q) => Math.min(g.x + g.w, q.x + q.w) - Math.max(g.x, q.x) > 0.75 * g.w && Math.abs(g.y + g.h - (q.y + q.h - RIG_PARAPET.sink)) < 25);
    if (on) g.y -= RIG_PARAPET.h - RIG_PARAPET.sink;
  }
  const hullW = (G.hulls as Record<string, { hullW: number }>)[String(span.cols)].hullW;
  // heavier levels stand on a taller running gear (added under the hull)
  const hullH = G.hullH + (RIG_HULL_EXTRA[getRigBaseMaterial(boxes)] ?? 0);
  const all = [...parts, ...caps, ...wings, ...ghosts, ...parapets, { x: 0, y: 0, w: hullW, h: hullH }];
  const minX = Math.min(...all.map((q) => q.x));
  const minY = Math.min(...all.map((q) => q.y));
  const maxX = Math.max(...all.map((q) => q.x + q.w));
  const dx = -minX;
  const dy = -minY;
  const move = <T extends { x: number; y: number }>(q: T): T => ({ ...q, x: q.x + dx, y: q.y + dy });
  return {
    width: maxX - minX,
    hullKey: `hull_${span.cols}_${getRigBaseMaterial(boxes)}`,
    hullX: dx,
    hullW,
    height: dy + hullH,
    hullY: dy,
    parts: parts.filter((q) => q.key).map(move),
    caps: caps.map(move),
    wings: wings.map(move),
    ghosts: ghosts.map(move),
    /** Battlement tops on the highest blocks (drawn over their block). */
    parapets: parapets.map(move),
    /** Where each hero rides (blocks, towers, wings), box-sized. */
    seats: seats.map(move),
  };
}

/** The tank art faces right (glacis at the front), so the player's copy is not mirrored. */
export const WAR_RIG_PLAYER_FLIP = false;

// ---- Crew seats: every hero rides in a block, a tower window or a wing ----
// Full castle: 15 blocks + 7 tower windows + 2 wings = 24 heroes.
export const RIG_CREW_SLOTS = 24;
export const DEFAULT_RIG_CREW_BOXES: number[] = Array.from({ length: RIG_CREW_SLOTS }, (_, i) => i);
/** Crew slots the castle has (and the minimum the units screen shows). */
export const CASTLE_CREW_SLOTS = 24;
/** Crew slots shown/usable for a rig with `seatCount` seats (castle: one per block). */
export function getCrewSlotCount(isRig: boolean, seatCount: number): number {
  return isRig ? Math.min(RIG_CREW_SLOTS, Math.max(CASTLE_CREW_SLOTS, seatCount)) : CASTLE_CREW_SLOTS;
}

/** Seat map (seat cell per crew slot) made valid for the rig: unique, on a seat, -1 = none. */
export function normalizeRigCrewBoxes(map: unknown, boxes: RigBoxes): number[] {
  const src = Array.isArray(map) ? map : DEFAULT_RIG_CREW_BOXES;
  const cells = getRigSeatCells(boxes);
  const seatSet = new Set(cells);
  const used = new Set<number>();
  const out: number[] = [];
  // Only the first `cells.length` crew slots ride (one hero per seat); the rest get no seat.
  for (let i = 0; i < RIG_CREW_SLOTS; i++) {
    const v = Number(src[i]);
    if (i < cells.length && Number.isInteger(v) && seatSet.has(v) && !used.has(v)) {
      out.push(v);
      used.add(v);
    } else out.push(-1);
  }
  // Slots without a valid seat take the first free one.
  for (let i = 0; i < cells.length; i++) {
    if (out[i] !== -1) continue;
    for (const b of cells) {
      if (!used.has(b)) {
        out[i] = b;
        used.add(b);
        break;
      }
    }
  }
  return out;
}

/** Engine cell (col,row) for each crew slot on the rig (see getRigSeatCoord). */
export function getRigCrewCoords(crewBoxes: number[], boxes: RigBoxes): { col: number; row: number }[] {
  return normalizeRigCrewBoxes(crewBoxes, boxes).map((b) => {
    const at = getRigSeatCoord(Math.max(0, b));
    return at;
  });
}
