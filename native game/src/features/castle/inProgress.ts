import { CastleCell } from '../../types/game';
import type { RigBoxes, RigBoxMaterial } from './warRigsConfig';

/** A rig piece being built; `from` = the level an upgraded piece still has until it is done. */
export type RigBuildJob = { start: number; end: number; from?: RigBoxMaterial };

/** A castle block being upgraded (not a new one). */
export const isUpgrading = (c: CastleCell, now = Date.now()): boolean =>
  !!c.fromMaterial && !!c.buildEndsAt && c.buildEndsAt > now;

/** The castle as it is now (looks and battles): a block being upgraded keeps its old material until it is done. */
export const currentCastle = (castle: CastleCell[], now = Date.now()): CastleCell[] =>
  castle.map((c) => (isUpgrading(c, now) ? { ...c, material: c.fromMaterial!, hasWindow: c.fromMaterial === 'stone' } : c));

/** The same for the War Rig. */
export const currentRig = (boxes: RigBoxes, jobs: Record<number, RigBuildJob>, now = Date.now()): RigBoxes =>
  boxes.map((m, i) => (m && jobs[i]?.from && jobs[i].end > now ? jobs[i].from ?? m : m));

/** How far each rig piece under construction is. */
export type RigBuildView = { progress: number; remSec: number; upgrade: boolean };
export function rigBuildViews(jobs: Record<number, RigBuildJob>, now = Date.now()): Record<number, RigBuildView> {
  const out: Record<number, RigBuildView> = {};
  for (const key of Object.keys(jobs)) {
    const b = jobs[Number(key)];
    if (!b || b.end <= now) continue;
    out[Number(key)] = {
      progress: Math.max(0, Math.min(1, (now - b.start) / Math.max(1, b.end - b.start))),
      remSec: Math.max(1, Math.ceil((b.end - now) / 1000)),
      upgrade: !!b.from,
    };
  }
  return out;
}
