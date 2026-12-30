import type { CastleCell } from '../../types/game';

/**
 * The arena (castle) has one builder, who works on one block at a time. He has three levels, bought
 * with gems: each one looks different and makes his next builds and upgrades quicker. Going up a
 * level takes time too, and he can't build until it is done. Mad Max keeps its own builder, who has
 * no levels.
 */
/** Index = level - 1. `gems` / `sec` = price and time to reach this level; `cut` = part of the building time saved. */
export const BUILDER_LEVELS = [
  { name: 'Crab Mason', gems: 0, sec: 0, cut: 0 },
  { name: 'Hammer Crab', gems: 250, sec: 10 * 60, cut: 0.25 },
  { name: 'Forge Brute', gems: 500, sec: 30 * 60, cut: 0.5 },
] as const;
export const BUILDER_MAX_LEVEL = BUILDER_LEVELS.length;

/** The builder going up one level: start / end time (ms). */
export type BuilderUpgrade = { start: number; end: number };

export const toBuilderLevel = (n: number): number => Math.max(1, Math.min(BUILDER_MAX_LEVEL, Math.floor(n) || 1));

/** Seconds a job takes a builder of this level. Whole minutes from 10 minutes on, so it reads well. */
export function builderSeconds(sec: number, level: number): number {
  const quick = sec * (1 - BUILDER_LEVELS[toBuilderLevel(level) - 1].cut);
  return quick < 600 ? Math.round(quick) : Math.round(quick / 60) * 60;
}

/** Castle blocks being built right now: one, or more in a save from when there were three builders. */
export function castleJobs(castle: CastleCell[], now = Date.now()): CastleCell[] {
  return castle.filter((c) => !!c.buildEndsAt && c.buildEndsAt > now);
}
