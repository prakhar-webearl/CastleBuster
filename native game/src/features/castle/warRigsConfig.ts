import { RIG_GEOM, RIG_SLOT_KINDS, RIG_TOP_KINDS } from './warRigParts';
import { assignRigCapKinds, RIG_CAP_GEOM, RIG_CAP_UNLOCK_ROW, RigCapKind } from './rigCaps';

export type WarRigId = 'castle' | 'war_rig';

/**
 * The war rig is a tank whose deck holds a 5 x 5 grid of boxes, and the player chooses
 * where each new box goes:
 *   1. the base floor's middle 3 columns (mandatory, any order),
 *   2. the 2nd floor on top of those 3 (mandatory, any order),
 *   3. then free building: any empty cell resting on a box (floors 3-5), or a new base
 *      column on the left / right (the tank grows longer: 4 or 5 columns).
 * Every box can be upgraded on its own: wood -> steel -> green (modern armour).
 */
export type RigBoxMaterial = 'wood' | 'steel' | 'green';
export type RigCell = RigBoxMaterial | null;
/** Box material per deck cell (cell i = column i % 5, row floor(i / 5)); null = empty. */
export type RigBoxes = RigCell[];

export const RIG_COLS = RIG_GEOM.cols;
export const RIG_ROWS = RIG_GEOM.rows;
export const MAX_RIG_BOXES = RIG_COLS * RIG_ROWS;
/** A new War Rig starts with two wood boxes (two crew seats). */
export const MIN_RIG_BOXES = 2;
export const DEFAULT_RIG_BOXES: RigBoxes = [null, 'wood', 'wood'];
/** Base cells the first boxes must fill (middle 3 columns), then the 2nd floor above them. */
const RIG_START_BASE = [1, 2, 3];
const RIG_START_FLOOR2 = [6, 7, 8];

/** Number of boxes on the deck. */
export function rigBoxCount(boxes: RigBoxes): number {
  let n = 0;
  for (const m of boxes) if (m) n++;
  return n;
}

/** Deck cells that hold a box, in cell order. */
export function rigFilledCells(boxes: RigBoxes): number[] {
  const out: number[] = [];
  boxes.forEach((m, i) => {
    if (m) out.push(i);
  });
  return out;
}

/** Boxes in cell order (materials only). */
export function rigMaterials(boxes: RigBoxes): RigBoxMaterial[] {
  return boxes.filter((m): m is RigBoxMaterial => !!m);
}

/** Cells where the next box may go (placement rules above), ignoring arena locks. */
export function getRigBuildCells(boxes: RigBoxes): number[] {
  if (rigBoxCount(boxes) >= MAX_RIG_BOXES) return [];
  const has = (i: number) => !!boxes[i];
  const base = RIG_START_BASE.filter((i) => !has(i));
  if (base.length) return base;
  const floor2 = RIG_START_FLOOR2.filter((i) => !has(i));
  if (floor2.length) return floor2;
  const out: number[] = [];
  for (let i = 0; i < MAX_RIG_BOXES; i++) {
    if (has(i)) continue;
    const { col, row } = getRigSlot(i);
    if (row === 0) {
      // a new base column must touch the base
      if ((col > 0 && has(i - 1)) || (col < RIG_COLS - 1 && has(i + 1))) out.push(i);
    } else if (has(i - RIG_COLS)) {
      out.push(i);
    }
  }
  return out;
}

/** Arena (1-based id) a cell's floor opens at. */
export function getRigCellUnlockArena(cell: number): number {
  return RIG_ROW_UNLOCK_ARENA[getRigSlot(cell).row] ?? RIG_ROW_UNLOCK_ARENA[RIG_ROW_UNLOCK_ARENA.length - 1];
}

/** The rig with a new wood box at `cell`. */
export function addRigBoxAt(boxes: RigBoxes, cell: number): RigBoxes {
  const out = boxes.slice();
  while (out.length <= cell) out.push(null);
  out[cell] = 'wood';
  return out;
}

/** Floors stacked on each column (counted up from the base). */
export function getRigColHeights(boxes: RigBoxes): number[] {
  return Array.from({ length: RIG_COLS }, (_, c) => {
    let h = 0;
    while (h < RIG_ROWS && boxes[h * RIG_COLS + c]) h++;
    return h;
  });
}
/** Mad Max heroes every War Rig crew starts with (given free, seated in the first two boxes). */
export const RIG_STARTER_HEROES = ['scrap_raider', 'ice_pickaxer'] as const;

function padRigBoxes(boxes: RigBoxes): RigBoxes {
  const out = boxes.slice(0, MAX_RIG_BOXES);
  while (out.length && !out[out.length - 1]) out.pop();
  return rigBoxCount(out) >= MIN_RIG_BOXES ? out : DEFAULT_RIG_BOXES.slice();
}

/** Mad Max arena (1-based id) where each deck row opens up for new boxes. */
export const RIG_ROW_UNLOCK_ARENA = [29, 37, 45, 53, 61];

export const RIG_MATERIAL_LABEL: Record<RigBoxMaterial, string> = { wood: 'Wood', steel: 'Steel', green: 'Green Armor' };
/** Armor bonus each box adds to the rig, by material (percent of base HP). */
export const RIG_BOX_ARMOR_PCT: Record<RigBoxMaterial, number> = { wood: 2, steel: 4, green: 6 };
const RIG_BASE_ARMOR_PCT = 8;

export const RIG_NEXT_MATERIAL: Record<RigBoxMaterial, { next: RigBoxMaterial; coins: number; wood: number } | null> = {
  wood: { next: 'steel', coins: 400, wood: 200 },
  steel: { next: 'green', coins: 900, wood: 450 },
  green: null,
};

const MAT_CODE: Record<RigBoxMaterial, string> = { wood: 'w', steel: 's', green: 'g' };
const CODE_MAT: Record<string, RigBoxMaterial> = { w: 'wood', s: 'steel', g: 'green' };

/** One letter per cell: w / s / g, '-' = empty (old saves have no '-': cells filled in order). */
export function encodeRigBoxes(boxes: RigBoxes): string {
  return boxes.map((m) => (m ? MAT_CODE[m] : '-')).join('');
}

export function decodeRigBoxes(code: unknown): RigBoxes | null {
  if (typeof code !== 'string' || code.length === 0) return null;
  const boxes: RigBoxes = code.split('').map((c) => CODE_MAT[c] ?? null);
  return rigBoxCount(boxes) ? padRigBoxes(boxes) : null;
}

/** Old saves stored a 1..8 rig level; give them that many wood boxes. */
export function rigBoxesFromLegacyLevel(level: number): RigBoxes {
  const n = Math.max(MIN_RIG_BOXES, Math.min(MAX_RIG_BOXES, Math.floor(level) || 1));
  return Array.from({ length: n }, () => 'wood' as RigCell);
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
export function getRigBuildOptions(boxes: RigBoxes, arenaId: number): { open: number[]; lockedArena: number | null } {
  const cells = getRigBuildCells(boxes);
  const open = cells.filter((c) => arenaId >= getRigCellUnlockArena(c));
  if (open.length || !cells.length) return { open, lockedArena: null };
  return { open, lockedArena: Math.min(...cells.map(getRigCellUnlockArena)) };
}

export function getRigArmorPct(boxes: RigBoxes): number {
  return RIG_BASE_ARMOR_PCT + rigMaterials(boxes).reduce((sum, m) => sum + RIG_BOX_ARMOR_PCT[m], 0);
}

export function getRigHpMult(boxes: RigBoxes): number {
  return 1 + getRigArmorPct(boxes) / 100;
}

/** Engine sprite key: 'war_rig:<materials>' (the engine builds the rig from it); 'castle' stays 'castle'. */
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

/** Enemy rigs get more boxes and better materials deeper into the Mad Max arenas (arenaId is 1-based). */
export function getEnemyRigBoxes(arenaId: number, playerBoxes?: RigBoxes, extra = 0): RigBoxes {
  const depth = Math.max(0, arenaId - 29); // 0..39
  // Never weaker than the player's rig: at least as many boxes and as many steel/green ones
  // (extra: a few more boxes for harder matchups).
  const pBoxes = rigMaterials(playerBoxes ?? []);
  const pGreens = pBoxes.filter((m) => m === 'green').length;
  const pSteelUp = pGreens + pBoxes.filter((m) => m === 'steel').length;
  const count = Math.max(
    MIN_RIG_BOXES,
    Math.min(MAX_RIG_BOXES, Math.max(2 + Math.floor(depth * 0.6), pBoxes.length + extra))
  );
  const greens = Math.max(0, Math.floor((depth - 16) * 0.9), pGreens);
  const steels = Math.max(0, Math.floor((depth - 4) * 0.9), pSteelUp);
  const out: RigBoxes = [];
  RIG_ENEMY_BUILD_ORDER.slice(0, count).forEach((cell, i) => {
    while (out.length <= cell) out.push(null);
    out[cell] = i < greens ? 'green' : i < steels ? 'steel' : 'wood';
  });
  return out;
}
/** Order enemy rigs are built in; every prefix follows the player's placement rules. */
const RIG_ENEMY_BUILD_ORDER = [1, 2, 3, 6, 7, 8, 0, 4, 5, 9, 11, 12, 13, 10, 14, 16, 17, 18, 15, 19, 21, 22, 23, 20, 24];

export function getEnemyEngineRigKey(arenaId: number, playerBoxes?: RigBoxes, extra = 0): string {
  return getEngineRigKey(getEnemyRigForArena(arenaId), getEnemyRigBoxes(arenaId, playerBoxes, extra));
}

/** Layout of the assembled rig in the hull's pixel space (hull is RIG_GEOM.hullW wide). */
export interface RigCapPlacement {
  kind: RigCapKind;
  col: number;
  x: number;
  y: number; // top edge of the cap sprite, same space as the parts
  w: number;
  h: number;
}

export interface RigPartPlacement {
  key: string; // part sprite key, e.g. 'box_wood_slit' / 'top_green_cmd'
  index: number; // slot index
  x: number;
  y: number; // top edge, relative to the top of the assembled image
  w: number;
  h: number;
}

function hullWidth(cols: number): number {
  const n = Math.min(RIG_COLS, Math.max(2, cols));
  return ((RIG_GEOM as any).hulls[String(n)] as { hullW: number }).hullW;
}

/** Base columns in use: the hull spans them (at least 2 columns long). */
export function getRigBaseSpan(boxes: RigBoxes): { minCol: number; maxCol: number; cols: number } {
  let minCol = RIG_COLS;
  let maxCol = -1;
  for (let c = 0; c < RIG_COLS; c++) {
    if (boxes[c]) {
      minCol = Math.min(minCol, c);
      maxCol = Math.max(maxCol, c);
    }
  }
  if (maxCol < 0) return { minCol: 1, maxCol: 2, cols: 2 };
  if (maxCol === minCol) maxCol = Math.min(RIG_COLS - 1, minCol + 1);
  return { minCol, maxCol, cols: maxCol - minCol + 1 };
}

/**
 * Layout of the assembled rig in the hull's pixel space. `ghostCells` (builder) are empty
 * cells shown as "+" slots: the image makes room for them (a new base column sticks out
 * past the hull's end, a new floor above the top).
 */
export function getRigLayout(boxes: RigBoxes, ghostCells: number[] = []) {
  const span = getRigBaseSpan(boxes);
  const cells = rigFilledCells(boxes);
  const allCols = [...cells, ...ghostCells].map((i) => getRigSlot(i).col);
  const originCol = Math.min(span.minCol, ...allCols);
  const lastCol = Math.max(span.maxCol, ...allCols);
  const hullX = (span.minCol - originCol) * RIG_GEOM.colStep;
  const hullW = hullWidth(span.cols);
  const width = Math.max(hullX + hullW, hullWidth(lastCol - originCol + 1));
  const colX = (col: number) => RIG_GEOM.col0X + (col - originCol) * RIG_GEOM.colStep;
  const heights = getRigColHeights(boxes);
  // Roof caps: columns 3+ floors tall whose 3rd-floor box is steel or better (see rigCaps.ts).
  const capped = heights.map((h, c) => h > RIG_CAP_UNLOCK_ROW && (boxes[RIG_CAP_UNLOCK_ROW * RIG_COLS + c] ?? 'wood') !== 'wood');
  const capKinds = assignRigCapKinds(heights, capped);
  // Space above the hull: the highest box's roof gear (or its taller cap), or a ghost slot.
  let head = 0;
  for (const i of cells) {
    const { col, row } = getRigSlot(i);
    const isTop = row === heights[col] - 1;
    const above = isTop ? (capped[col] ? RIG_GEOM.boxH + RIG_CAP_GEOM.up : RIG_GEOM.topH) : RIG_GEOM.boxH;
    head = Math.max(head, row * RIG_GEOM.rowStep + above - RIG_GEOM.deckY);
  }
  for (const i of ghostCells) head = Math.max(head, getRigSlot(i).row * RIG_GEOM.rowStep + RIG_GEOM.boxH - RIG_GEOM.deckY);
  const top = Math.max(0, Math.ceil(head));
  const caps: RigCapPlacement[] = [];
  const parts: RigPartPlacement[] = cells.map((i) => {
    const mat = boxes[i] as RigBoxMaterial;
    const { col, row } = getRigSlot(i);
    const isTop = row === heights[col] - 1;
    // A capped column's top box is a plain box: the cap replaces its roof gear.
    const roofGear = isTop && !capped[col];
    const h = roofGear ? RIG_GEOM.topH : RIG_GEOM.boxH;
    const x = colX(col);
    const y = top + RIG_GEOM.deckY - row * RIG_GEOM.rowStep - h;
    if (isTop && capped[col]) {
      caps.push({ kind: capKinds[col], col, x: x - RIG_CAP_GEOM.padX, y: y - RIG_CAP_GEOM.up, w: RIG_CAP_GEOM.w, h: RIG_CAP_GEOM.h });
    }
    return {
      key: roofGear ? `top_${mat}_${RIG_TOP_KINDS[col]}` : `box_${mat}_${RIG_SLOT_KINDS[row][col]}`,
      index: i,
      x,
      y,
      w: RIG_GEOM.boxW,
      h,
    };
  });
  const ghosts = ghostCells.map((i) => {
    const { col, row } = getRigSlot(i);
    return { cell: i, x: colX(col), y: top + RIG_GEOM.deckY - (row + 1) * RIG_GEOM.rowStep, w: RIG_GEOM.boxW, h: RIG_GEOM.boxH };
  });
  return {
    width,
    hullKey: `hull_${Math.min(RIG_COLS, Math.max(2, span.cols))}`,
    hullX,
    hullW,
    height: top + RIG_GEOM.hullH,
    hullY: top,
    parts,
    caps,
    ghosts,
  };
}

/** The tank art faces right (glacis at the front), so the player's copy is not mirrored. */
export const WAR_RIG_PLAYER_FLIP = false;

// ---- Crew seats: every equipped hero rides inside one deck box ----
// One hero per deck box, so a full rig carries up to MAX_RIG_BOXES heroes.
export const RIG_CREW_SLOTS = MAX_RIG_BOXES;
export const DEFAULT_RIG_CREW_BOXES: number[] = Array.from({ length: RIG_CREW_SLOTS }, (_, i) => i);
/** Crew slots the castle has (and the minimum the units screen shows). */
export const CASTLE_CREW_SLOTS = 6;
/** Crew slots shown/usable for a rig with boxCount boxes (castle: 6). */
export function getCrewSlotCount(isRig: boolean, boxCount: number): number {
  return isRig ? Math.min(RIG_CREW_SLOTS, Math.max(CASTLE_CREW_SLOTS, boxCount)) : CASTLE_CREW_SLOTS;
}

/** Seat map (deck cell per crew slot) made valid for the rig: unique, on a box, -1 = no box. */
export function normalizeRigCrewBoxes(map: unknown, boxes: RigBoxes): number[] {
  const src = Array.isArray(map) ? map : DEFAULT_RIG_CREW_BOXES;
  const cells = rigFilledCells(boxes);
  const used = new Set<number>();
  const out: number[] = [];
  // Only the first `cells.length` crew slots ride (one hero per box); the rest get no seat.
  for (let i = 0; i < RIG_CREW_SLOTS; i++) {
    const v = Number(src[i]);
    if (i < cells.length && Number.isInteger(v) && v >= 0 && !!boxes[v] && !used.has(v)) {
      out.push(v);
      used.add(v);
    } else out.push(-1);
  }
  // Slots without a valid seat take the lowest free box.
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

/** Engine cell (col,row) for each crew slot on the rig. */
export function getRigCrewCoords(crewBoxes: number[], boxes: RigBoxes): { col: number; row: number }[] {
  return normalizeRigCrewBoxes(crewBoxes, boxes).map((b) => getRigSlot(Math.max(0, b)));
}
