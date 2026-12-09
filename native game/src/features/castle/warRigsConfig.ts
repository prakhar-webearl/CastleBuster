import { RIG_GEOM, RIG_SLOT_KINDS, RIG_TOP_KINDS } from './warRigParts';

export type WarRigId = 'castle' | 'war_rig';

/**
 * The war rig is a tank whose deck holds a 5 x 5 grid of boxes. Every upgrade adds one
 * box (bottom row left -> right first, then the next row up), and every box can be
 * upgraded on its own: wood -> steel -> green (modern armour).
 */
export type RigBoxMaterial = 'wood' | 'steel' | 'green';
/** Box materials in slot order (slot i = column i % 5, row floor(i / 5)). */
export type RigBoxes = RigBoxMaterial[];

export const RIG_COLS = RIG_GEOM.cols;
export const RIG_ROWS = RIG_GEOM.rows;
export const MAX_RIG_BOXES = RIG_COLS * RIG_ROWS;
/** A new War Rig starts with two wood boxes (two crew seats). */
export const MIN_RIG_BOXES = 2;
export const DEFAULT_RIG_BOXES: RigBoxes = ['wood', 'wood'];
/** Mad Max heroes every War Rig crew starts with (given free, seated in the first two boxes). */
export const RIG_STARTER_HEROES = ['scrap_raider', 'ice_pickaxer'] as const;

function padRigBoxes(boxes: RigBoxes): RigBoxes {
  const out = boxes.slice(0, MAX_RIG_BOXES);
  while (out.length < MIN_RIG_BOXES) out.push('wood');
  return out;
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

export function encodeRigBoxes(boxes: RigBoxes): string {
  return boxes.map((m) => MAT_CODE[m]).join('');
}

export function decodeRigBoxes(code: unknown): RigBoxes | null {
  if (typeof code !== 'string' || code.length === 0) return null;
  const boxes = code.split('').map((c) => CODE_MAT[c]).filter(Boolean) as RigBoxes;
  return boxes.length ? padRigBoxes(boxes) : null;
}

/** Old saves stored a 1..8 rig level; give them that many wood boxes. */
export function rigBoxesFromLegacyLevel(level: number): RigBoxes {
  const n = Math.max(MIN_RIG_BOXES, Math.min(MAX_RIG_BOXES, Math.floor(level) || 1));
  return Array.from({ length: n }, () => 'wood' as RigBoxMaterial);
}

export function getRigSlot(index: number) {
  return { col: index % RIG_COLS, row: Math.floor(index / RIG_COLS) };
}

/** Cost of the next box (the box count after buying is boxes.length + 1). */
export function getAddBoxCost(boxCount: number): { coins: number; wood: number } {
  const n = boxCount + 1;
  return { coins: 150 + n * 90, wood: 80 + n * 45 };
}

/** Arena (1-based id) needed to place the next box, or null when the grid is full. */
export function getNextBoxUnlockArena(boxCount: number): number | null {
  if (boxCount >= MAX_RIG_BOXES) return null;
  return RIG_ROW_UNLOCK_ARENA[getRigSlot(boxCount).row];
}

export function getRigArmorPct(boxes: RigBoxes): number {
  return RIG_BASE_ARMOR_PCT + boxes.reduce((sum, m) => sum + RIG_BOX_ARMOR_PCT[m], 0);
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
  const pBoxes = playerBoxes ?? [];
  const pGreens = pBoxes.filter((m) => m === 'green').length;
  const pSteelUp = pGreens + pBoxes.filter((m) => m === 'steel').length;
  const count = Math.max(
    MIN_RIG_BOXES,
    Math.min(MAX_RIG_BOXES, Math.max(2 + Math.floor(depth * 0.6), pBoxes.length + extra))
  );
  const greens = Math.max(0, Math.floor((depth - 16) * 0.9), pGreens);
  const steels = Math.max(0, Math.floor((depth - 4) * 0.9), pSteelUp);
  return Array.from({ length: count }, (_, i) =>
    (i < greens ? 'green' : i < steels ? 'steel' : 'wood') as RigBoxMaterial
  );
}

export function getEnemyEngineRigKey(arenaId: number, playerBoxes?: RigBoxes, extra = 0): string {
  return getEngineRigKey(getEnemyRigForArena(arenaId), getEnemyRigBoxes(arenaId, playerBoxes, extra));
}

/** Layout of the assembled rig in the hull's pixel space (hull is RIG_GEOM.hullW wide). */
export interface RigPartPlacement {
  key: string; // part sprite key, e.g. 'box_wood_slit' / 'top_green_cmd'
  index: number; // slot index
  x: number;
  y: number; // top edge, relative to the top of the assembled image
  w: number;
  h: number;
}

/** Deck columns the hull is built for: the tank grows longer as boxes fill new columns. */
export function getRigHullCols(boxCount: number): number {
  return Math.min(RIG_COLS, Math.max(2, boxCount));
}

export function getRigHull(boxCount: number) {
  const cols = getRigHullCols(boxCount);
  const h = (RIG_GEOM as any).hulls[String(cols)] as { hullW: number };
  return { cols, key: `hull_${cols}`, width: h.hullW };
}

/** withGhost: room for the builder's next-box slot (the hull is already that long). */
export function getRigLayout(boxes: RigBoxes, withGhost = false) {
  const n = boxes.length;
  const hull = getRigHull(Math.min(MAX_RIG_BOXES, n + (withGhost ? 1 : 0)));
  const heights = Array.from({ length: RIG_COLS }, (_, c) => boxes.filter((_, i) => i % RIG_COLS === c).length);
  const rows = Math.ceil(n / RIG_COLS);
  // Space above the hull: full rows + the roof gear of a top box.
  const head = rows > 0 ? (rows - 1) * RIG_GEOM.rowStep + RIG_GEOM.topH - RIG_GEOM.deckY : 0;
  const top = Math.max(0, Math.ceil(head));
  const parts: RigPartPlacement[] = boxes.map((mat, i) => {
    const { col, row } = getRigSlot(i);
    const isTop = row === heights[col] - 1;
    const h = isTop ? RIG_GEOM.topH : RIG_GEOM.boxH;
    return {
      key: isTop ? `top_${mat}_${RIG_TOP_KINDS[col]}` : `box_${mat}_${RIG_SLOT_KINDS[row][col]}`,
      index: i,
      x: RIG_GEOM.col0X + col * RIG_GEOM.colStep,
      y: top + RIG_GEOM.deckY - row * RIG_GEOM.rowStep - h,
      w: RIG_GEOM.boxW,
      h,
    };
  });
  return { width: hull.width, hullKey: hull.key, height: top + RIG_GEOM.hullH, hullY: top, parts };
}

/** Where the next box would go (for the builder's ghost slot), in the same space as getRigLayout. */
export function getNextSlotRect(boxes: RigBoxes) {
  if (boxes.length >= MAX_RIG_BOXES) return null;
  const layout = getRigLayout(boxes, true);
  const { col, row } = getRigSlot(boxes.length);
  return {
    x: RIG_GEOM.col0X + col * RIG_GEOM.colStep,
    y: layout.hullY + RIG_GEOM.deckY - (row + 1) * RIG_GEOM.rowStep,
    w: RIG_GEOM.boxW,
    h: RIG_GEOM.boxH,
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

/** Seat map (box index per crew slot) made valid for `boxCount` boxes: unique, in range, -1 = no box. */
export function normalizeRigCrewBoxes(map: unknown, boxCount: number): number[] {
  const src = Array.isArray(map) ? map : DEFAULT_RIG_CREW_BOXES;
  const used = new Set<number>();
  const out: number[] = [];
  for (let i = 0; i < RIG_CREW_SLOTS; i++) {
    const v = Number(src[i]);
    if (Number.isInteger(v) && v >= 0 && v < boxCount && !used.has(v)) {
      out.push(v);
      used.add(v);
    } else out.push(-1);
  }
  // Slots without a valid seat take the lowest free box.
  for (let i = 0; i < RIG_CREW_SLOTS; i++) {
    if (out[i] !== -1) continue;
    for (let b = 0; b < boxCount; b++) {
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
export function getRigCrewCoords(crewBoxes: number[], boxCount: number): { col: number; row: number }[] {
  return normalizeRigCrewBoxes(crewBoxes, boxCount).map((b) => getRigSlot(Math.max(0, b)));
}
