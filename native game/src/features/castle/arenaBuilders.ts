import type { CastleCell } from '../../types/game';

/**
 * The arena (castle) has three builders. The first works from the start; the second and third
 * are hired once with gems. Each builder works on one block at a time, so with all three the
 * player builds or upgrades three blocks at once. Mad Max keeps its own single builder.
 */
export const ARENA_BUILDER_COUNT = 3;
/** Gems to hire each builder (index = builder): the first is free. */
export const ARENA_BUILDER_GEMS = [0, 100, 250];
export const ARENA_BUILDER_NAMES = ['Crab Mason', 'Hammer Crab', 'Forge Brute'];

/** Castle blocks being built right now. */
export function castleJobs(castle: CastleCell[], now = Date.now()): CastleCell[] {
  return castle.filter((c) => !!c.buildEndsAt && c.buildEndsAt > now);
}

/** A hired builder with no job, or -1 if all hired builders are busy. */
export function freeArenaBuilder(castle: CastleCell[], hired: number, now = Date.now()): number {
  const busy = new Set(castleJobs(castle, now).map((c) => c.builderSlot ?? 0));
  for (let i = 0; i < Math.min(hired, ARENA_BUILDER_COUNT); i++) if (!busy.has(i)) return i;
  return -1;
}
