import geometry from '../../game/castleGeometry.json';
import seats from '../../game/castleSeats.json';

/**
 * Where every block of a castle is drawn. Each floor is centred on the ship, and what a block looks
 * like (wall, dome, tower) follows from how many blocks its floor has and what stands on it.
 * The app's screens draw from this, and the battle engine gets the same plan with INIT_MATCH, so
 * both always show the same castle. All sizes are picture px (castleGeometry.json).
 */

/** A picture (CASTLE_BLOCK_ART / CASTLE_TOWER_ART key) and its box. */
export interface CastlePart { art: string; x: number; y: number; w: number; h: number }
export interface CastlePlace extends CastlePart {
  row: number;
  col: number;
  /** The wall the block stands for: x0, top, x1, foot. */
  wall: [number, number, number, number];
  /** Where its hero stands. */
  seat: { x: number; y: number };
  /** A pointed roof takes the upper half of its wall: no holes there. */
  tower?: boolean;
  /** Drawn right before the block (a small tower on it) and right after it (a battlement). */
  back?: CastlePart;
  front?: CastlePart;
}
export interface CastleShip {
  /** Size against the full ship. */
  k: number;
  x: number; y: number; w: number; h: number;
  /** Waterline, and the foot of what is drawn (always equally far under it). */
  water: number;
  bottom: number;
}
export interface CastlePlan { ship: CastleShip; places: CastlePlace[] }
type Cell = { col: number; row: number };

const MID = 441.5;
const DECK = 930;
/** Foot of the third floor (top of the second), and of the fourth over the picture's own third floor. */
const FLOOR3 = 684;
const FLOOR4 = 545;
const WALL_W = 141;
const WALL_H = 158;
/** Upper floors made of walls are a little smaller, so they fit between the domes. */
const UPPER_K = 0.85;
/**
 * How far what stands on a battlement goes down behind it (for a wall at size 1). Between its spikes
 * a battlement is open down to 9 px under the wall's top: anything higher and the sky shows through.
 */
const SINK = 14;

type Geo = (typeof geometry.blocks)[number];
const GEO = new Map<string, Geo>(geometry.blocks.map((b) => [`${b.row}${b.col}`, b]));
const SEAT = new Map(seats.map((q) => [`${q.row}${q.col}`, q]));
const CROWN = new Map((geometry.crowns as (Cell & { cap: CastlePart; trim?: CastlePart })[]).map((q) => [`${q.row}${q.col}`, q]));

/** One of the picture's own blocks, with its wall's middle at `cx` and its foot at `foot`. */
function block(cell: Cell, art: string, cx?: number, foot?: number, k = 1): CastlePlace {
  const g = GEO.get(art)!, st = SEAT.get(art)!;
  const [x0, top, x1, y1] = g.wall;
  const ox = (x0 + x1) / 2, nx = cx ?? ox, ny = foot ?? y1;
  const X = (v: number) => nx + (v - ox) * k, Y = (v: number) => ny + (v - y1) * k;
  return {
    row: cell.row, col: cell.col, art, x: X(g.x), y: Y(g.y), w: g.w * k, h: g.h * k,
    wall: [X(x0), Y(top), X(x1), ny], seat: { x: X(st.x), y: Y(st.y) },
  };
}

/** The towers that are not a block of the picture: box size, their foot in it, and their wall (half width, height). */
const TOWERS = {
  dome0: { w: 138, h: 218, foot: 204, cx: 68.5, half: 62, wall: 167, tower: false },
  dome4: { w: 138, h: 218, foot: 204, cx: 68.5, half: 62, wall: 167, tower: false },
  spire: { w: 156, h: 266, foot: 263, cx: 77.5, half: 64, wall: 250, tower: true },
  flat: { w: 150, h: 158, foot: 157, cx: 75, half: 64, wall: 132, tower: false },
};
function tower(cell: Cell, art: keyof typeof TOWERS, cx: number, foot: number, k = 1): CastlePlace {
  const t = TOWERS[art];
  return {
    row: cell.row, col: cell.col, art, x: cx - t.cx * k, y: foot - t.foot * k, w: t.w * k, h: t.h * k,
    wall: [cx - t.half * k, foot - t.wall * k, cx + t.half * k, foot], seat: { x: cx, y: foot - 10 },
    ...(t.tower ? { tower: true } : null),
  };
}

/** Which of the picture's five walls a floor of n uses, left to right (the outer ones are its ends). */
const WALLS: number[][] = [[], [2], [1, 3], [1, 2, 3], [0, 1, 3, 4], [0, 1, 2, 3, 4]];
const slotX = (i: number, n: number, step: number) => MID + (i - (n - 1) / 2) * step;

/** A floor of walls with their battlements (the second floor's, smaller higher up). */
const wallFloor = (cells: Cell[], foot: number, k: number): CastlePlace[] =>
  cells.map((c, i) => block(c, `1${WALLS[cells.length][i]}`, slotX(i, cells.length, WALL_W * k), foot, k));

/** The highest floor: a tower alone, else domes with a flat tower in the middle. */
function roofFloor(cells: Cell[], foot: number, step: number, k: number, alone: 'flat' | 'spire'): CastlePlace[] {
  const n = cells.length;
  if (n === 1) return [tower(cells[0], alone, MID, foot, alone === 'flat' ? 1.1 : 1)];
  return cells.map((c, i) => {
    const art = i === 0 ? 'dome0' : n === 3 && i === 1 ? 'flat' : n === 2 ? 'flat' : 'dome4';
    return tower(c, art, slotX(i, n, step), foot, art === 'flat' ? k * 1.12 : k);
  });
}

/** Blocks that stand `by` px down behind a battlement: their wall and hero begin at the top of the wall under them. */
const sunk = (places: CastlePlace[], by: number): CastlePlace[] =>
  places.map((p) => ({ ...p, wall: [p.wall[0], p.wall[1], p.wall[2], p.wall[3] - by], seat: { x: p.seat.x, y: p.seat.y - by } }));

/** The whole picture's own castle: from the moment its wide fourth floor is begun. */
function pictureCastle(cells: Cell[]): CastlePlace[] {
  const has = (col: number, row: number) => cells.some((c) => c.col === col && c.row === row);
  return geometry.blocks.filter((g) => has(g.col, g.row)).map((g) => {
    const p = block(g, `${g.row}${g.col}`);
    if (g.row > 3 || (g.row === 3 && (g.col === 0 || g.col === 4))) p.tower = true;
    // a column that is not finished yet ends in a small tower
    const crown = has(g.col, g.row + 1) ? undefined : CROWN.get(`${g.row}${g.col}`);
    if (crown) {
      p.back = crown.cap;
      p.front = crown.trim;
    }
    return p;
  });
}

function placeBlocks(cells: Cell[]): CastlePlace[] {
  const floors = [0, 1, 2, 3, 4, 5].map((row) => cells.filter((c) => c.row === row).sort((a, b) => a.col - b.col));
  const n = floors.map((f) => f.length);
  if (n[3] > 3) return pictureCastle(cells);
  const out: CastlePlace[][] = [];

  // the two floors of walls
  for (const row of [0, 1]) {
    const foot = row ? 842 : DECK;
    out[row] = floors[row].map((c, i) => {
      const art = `${row}${WALLS[n[row]][i]}`;
      return n[row] === 5 ? block(c, art) : block(c, art, slotX(i, n[row], WALL_W), foot);
    });
  }
  // a ground floor wider than the floor on it gets a battlement of its own
  if (n[1] < n[0]) for (const p of out[0]) p.front = { art: `top${p.art[1]}`, x: p.wall[0], y: 842 - 46, w: p.wall[2] - p.wall[0], h: 54 };

  // third floor
  const wide = n[2] > 3;
  if (n[2] === 5) out[2] = floors[2].map((c, i) => block(c, `2${i}`));
  else if (n[2] === 4) {
    // the picture's dome, room, room, dome, moved together
    out[2] = floors[2].map((c, i) => {
      const art = `2${WALLS[4][i]}`, [x0, , x1] = GEO.get(art)!.wall;
      return block(c, art, (x0 + x1) / 2 + (i < 2 ? 68 : -68), FLOOR3);
    });
  } else {
    const foot = FLOOR3 + SINK;
    const [l, m, r] = floors[2];
    out[2] = sunk(
      n[3] === 0 ? roofFloor(floors[2], foot, WALL_W, 0.9, 'flat')
        : n[3] === 1 ? [tower(l, 'dome0', MID - WALL_W, foot, 0.9), block(m, '11', MID, foot), tower(r, 'dome4', MID + WALL_W, foot, 0.9)]
          : wallFloor(floors[2], foot, 1),
      SINK
    );
  }

  // what stands higher (a wide third floor's battlement is drawn higher up, see below)
  const s3 = wide ? 0 : SINK, s4 = SINK * UPPER_K;
  const f3 = wide ? FLOOR4 : FLOOR3 + SINK - WALL_H + s3;
  const f4 = f3 - WALL_H * UPPER_K + s4, f5 = f4 - WALL_H * UPPER_K + s4;
  out[3] = sunk(n[4] ? wallFloor(floors[3], f3, UPPER_K) : roofFloor(floors[3], f3, 130, UPPER_K, 'spire'), s3);
  out[4] = sunk(n[5] ? wallFloor(floors[4], f4, UPPER_K) : roofFloor(floors[4], f4, 118, 0.78, 'flat'), s4);
  out[5] = sunk(floors[5].map((c) => tower(c, 'spire', MID, f5, 0.92)), s4);

  // where a dome of the third floor stands in front of a block's foot, that block's wall ends above it
  // (so it can break without taking the dome's top along)
  const domes = wide ? [out[2][0], out[2][out[2].length - 1]] : [];
  out[3] = out[3].map((p) => {
    const hidden = domes.some((d) => Math.min(d.wall[2], p.wall[2]) - Math.max(d.wall[0], p.wall[0]) > 8);
    return hidden ? sunk([p], 40)[0] : p;
  });

  // a battlement along the rooms of a wide third floor, as long as the floor on it
  if (wide) {
    const rooms = out[2].slice(1, -1);
    const half = n[3] > 1 ? 196 : rooms.length === 2 ? 108 : 176;
    rooms.forEach((p, i) => {
      const w = (2 * half) / rooms.length;
      p.front = { art: `top${rooms.length === 2 ? 1 + 2 * i : 1 + i}`, x: MID - half + i * w, y: FLOOR4 - 38, w, h: 48 };
    });
    // the domes stand in front of it
    out[2] = [...rooms, out[2][0], out[2][out[2].length - 1]];
  }
  // upper floors first: each floor covers the foot of the one above
  return out.reverse().flat();
}

/** The ship is as wide as the castle's base: a smaller one under three or four blocks, the full one under five. */
function placeShip(base: number): CastleShip {
  const { hull, small, water } = geometry;
  const q = base > 4 ? { k: 1, x: 0, y: 0 } : small;
  const X = (v: number) => q.x + (v - q.x) * q.k, Y = (v: number) => q.y + (v - q.y) * q.k;
  return { k: q.k, x: X(hull.x), y: Y(hull.y), w: hull.w * q.k, h: hull.h * q.k, water: Y(water), bottom: Y(water) + hull.y + hull.h - water };
}

/** The drawing plan of a castle, its places in drawing order. */
export function getCastlePlan(cells: Cell[]): CastlePlan {
  const round = (v: number) => Math.round(v * 100) / 100;
  const part = <T extends CastlePart>(p: T): T => ({ ...p, x: round(p.x), y: round(p.y), w: round(p.w), h: round(p.h) });
  return {
    ship: placeShip(cells.filter((c) => c.row === 0).length),
    places: placeBlocks(cells).map((p) => ({ ...part(p), ...(p.back ? { back: part(p.back) } : null), ...(p.front ? { front: part(p.front) } : null) })),
  };
}

/** Where the "+" of a free place goes: beside its floor as it stands now, or on top of the castle (the wall it would be). */
export function getFreeBox(plan: CastlePlan, cell: Cell): CastlePlace['wall'] {
  const floor = plan.places.filter((p) => p.row === cell.row).sort((a, b) => a.col - b.col);
  const size = (w: number, h: number): [number, number] => [Math.min(w, WALL_W), Math.min(h, WALL_H * 0.8)];
  if (!floor.length) {
    const under = plan.places.filter((p) => p.row === cell.row - 1);
    const mid = under.reduce((a, b) => (Math.abs(b.seat.x - MID) < Math.abs(a.seat.x - MID) ? b : a), under[0]);
    const foot = mid ? mid.wall[1] : DECK;
    return [MID - 58, foot - 116, MID + 58, foot];
  }
  const left = cell.col < floor[0].col;
  const { wall } = left ? floor[0] : floor[floor.length - 1];
  const [w, h] = size(wall[2] - wall[0], wall[3] - wall[1]);
  return left ? [wall[0] - w, wall[3] - h, wall[0], wall[3]] : [wall[2], wall[3] - h, wall[2] + w, wall[3]];
}

/** The plans the battle engine draws both castles from (the enemy's picture is mirrored, so its cells are too). */
export const battlePlans = (player: Cell[], enemy: Cell[]) => ({
  playerPlan: getCastlePlan(player),
  enemyPlan: getCastlePlan(enemy.map((c) => ({ col: 4 - c.col, row: c.row }))),
});

/**
 * The part of a block that opens up to show its hero (Units screen): how far in from the left, the
 * top, the right and the foot of its wall, in px of a wall at size 1. The battlement, dome or roof stays.
 */
const ROOM_IN: Record<string, [left: number, top: number, right: number, foot: number]> = {
  0: [11, 9, 11, 5], 1: [13, 46, 13, 15], 2: [10, 24, 10, 16], 3: [9, 8, 9, 6],
  20: [65, 70, 11, 10], 24: [12, 70, 64, 10], 30: [8, 112, 8, 26], 32: [10, 72, 10, 8], 34: [8, 112, 8, 26],
  41: [12, 158, 12, 14], 42: [14, 6, 14, 8], 43: [12, 158, 12, 14], 52: [12, 142, 12, 10],
  dome0: [13, 66, 13, 16], dome4: [13, 66, 13, 16], flat: [12, 38, 12, 16], spire: [13, 144, 13, 16],
};
/** That opening in the castle picture: x, y, w, h. */
export function getRoomBox({ art, w, h, y, wall: [x0, y0, x1, y1] }: CastlePlace) {
  const t = TOWERS[art as keyof typeof TOWERS];
  const [left, top, right, foot] = ROOM_IN[art] ?? ROOM_IN[art[0]];
  const k = w / (t?.w ?? GEO.get(art)!.w);
  // a dome whose foot is hidden by the dome in front of it: its room goes down a little behind that one
  const hidden = !!t && y + h - y1 > 30;
  const end = hidden ? y1 + 14 : y1 - foot * k;
  return { x: x0 + left * k, y: y0 + top * k, w: x1 - x0 - (left + right) * k, h: end - y0 - top * k };
}

/**
 * The inner wall behind every hero (Units screen): each room's box, reaching over to the room beside
 * it and down to the ones under it, so together they are one wall with no gaps.
 */
export function getInnerWalls(places: CastlePlace[]) {
  const rooms = places.map((p) => ({ p, ...getRoomBox(p) }));
  return rooms.map(({ p, x, y, w, h }) => {
    let [x0, x1, y1] = [x, x + w, y + h];
    for (const q of rooms) {
      const [qx0, , qx1] = q.p.wall;
      if (q.p.row === p.row) {
        if (Math.abs(qx1 - p.wall[0]) < 5) x0 = Math.min(x0, qx1 - 3);
        if (Math.abs(qx0 - p.wall[2]) < 5) x1 = Math.max(x1, qx0 + 3);
      } else if (q.p.row === p.row - 1 && q.x < x + w && q.x + q.w > x) y1 = Math.max(y1, q.y + 2);
    }
    return { x: x0, y, w: x1 - x0, h: y1 - y };
  });
}
