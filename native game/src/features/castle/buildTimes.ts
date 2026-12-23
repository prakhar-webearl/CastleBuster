import { arenasForMode, modeForArenaId } from '../arenas/arenaRules';

/**
 * How long the builder takes, for the castle and the war rig alike.
 * New rig boxes: 20s at the first two arenas, 40s at the third, then longer each arena (1h at the
 * top); upgrades take 2-3x that, up to 2 hours. A castle has many small blocks, so each one takes
 * well under half of that time (never less than 20s).
 */

export const MIN_BUILD_SEC = 20;
export const MAX_BUILD_SEC = 2 * 60 * 60;

/** Where this arena sits in its own level (castle or Mad Max): 0 = first arena, then 1, 2, ... */
function arenaStep(arenaId: number): { i: number; last: number } {
  const list = arenasForMode(modeForArenaId(arenaId));
  let i = list.findIndex((a) => a.id === arenaId);
  if (i < 0) i = arenaId < (list[0]?.id ?? 0) ? 0 : list.length - 1;
  return { i, last: Math.max(1, list.length - 1) };
}

/** Round to a time that reads well: 5s steps under 2 min, whole minutes under 30 min, 5 min after. */
function niceSeconds(sec: number): number {
  if (sec < 120) return Math.round(sec / 5) * 5;
  if (sec < 1800) return Math.round(sec / 60) * 60;
  return Math.round(sec / 300) * 300;
}

/** The top arena's new block takes 1 hour; upgrades take longer (up to 2 hours). */
const TOP_BUILD_SEC = 60 * 60;

/**
 * Time to build a NEW block at this arena: level 1 = 20s, level 2 = 20s, level 3 = 40s,
 * then a bit longer each level, up to 1 hour at the top arena.
 */
function baseBuildSeconds(arenaId: number): number {
  const { i, last } = arenaStep(arenaId);
  if (i <= 1) return MIN_BUILD_SEC;
  if (last <= 2) return 2 * MIN_BUILD_SEC;
  const r = Math.pow(TOP_BUILD_SEC / (2 * MIN_BUILD_SEC), 1 / (last - 2));
  return 2 * MIN_BUILD_SEC * Math.pow(r, i - 2);
}

/**
 * Seconds for one job at this arena. `mult` = how much longer than a new block it takes:
 * 1 for a new rig box, 2-3x for its upgrades, less for castle blocks. Always between 20s and 2h.
 */
export function buildSeconds(arenaId: number, mult = 1): number {
  const sec = baseBuildSeconds(arenaId) * mult;
  return Math.max(MIN_BUILD_SEC, Math.min(MAX_BUILD_SEC, niceSeconds(sec)));
}

/** How many times longer than a new rig box each job takes (upgrades take longer). */
export const BUILD_WEIGHT = {
  castleBlock: 0.4,
  castleUpgrade: { ironwood: 0.75, steel: 0.85, brick: 0.95, marble: 1.1 } as Record<string, number>,
  rigBox: 1,
  rigWingOrTower: 1.5,
  rigUpgrade: { iron: 2, steel: 2.25, brickwood: 2.5, brick: 2.75, stone: 3 } as Record<string, number>,
};

/** Gems to finish a build right now: 1 gem per minute left (part of a minute = 1 more, at least 1). */
export function buildFinishGems(secondsLeft: number): number {
  return Math.max(1, Math.ceil(secondsLeft / 60));
}

/** "45s", "12m", "1h 05m" */
export function formatBuildTime(sec: number): string {
  const t = Math.max(0, Math.ceil(sec));
  if (t < 60) return `${t}s`;
  if (t < 3600) {
    const m = Math.floor(t / 60);
    const s = t % 60;
    return s ? `${m}m ${String(s).padStart(2, '0')}s` : `${m}m`;
  }
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h`;
}
