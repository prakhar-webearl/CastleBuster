import { BlockMaterial, CastleCell } from '../../types/game';
import castleConfig from './castleConfig.json';
import { BLOCK_UPGRADES, getCastleMaxBlocks, getWeakBlocks } from './castleRules';
import { getRigBuildOptions, RIG_MATERIAL_UNLOCK_ARENA, RIG_NEXT_MATERIAL, RigBoxes, RigBoxMaterial } from './warRigsConfig';

const TIER_ARENAS = castleConfig.tierUnlockArenas as Record<string, number>;

/** Blocks that can still be built or upgraded on the castle in this Castle arena (each step counts). */
export function castleJobsLeft(castle: CastleCell[], arenaId: number): number {
  let jobs = 0;
  for (const cell of castle) {
    let up = BLOCK_UPGRADES[cell.material];
    while (up && arenaId >= (TIER_ARENAS[up.next] ?? 1)) {
      jobs++;
      up = BLOCK_UPGRADES[up.next as BlockMaterial];
    }
  }
  // (new blocks only once the old ones are strong enough)
  return getWeakBlocks(castle).length ? jobs : jobs + Math.max(0, getCastleMaxBlocks(arenaId) - castle.length);
}

/** The same for the War Rig, in this Mad Max arena. */
export function rigJobsLeft(boxes: RigBoxes, arenaId: number): number {
  let jobs = getRigBuildOptions(boxes, arenaId).open.length;
  for (const box of boxes) {
    let up = box && RIG_NEXT_MATERIAL[box as RigBoxMaterial];
    while (up && arenaId >= RIG_MATERIAL_UNLOCK_ARENA[up.next]) {
      jobs++;
      up = RIG_NEXT_MATERIAL[up.next];
    }
  }
  return jobs;
}

/** Can a castle block be upgraded right now: its next level is open, the coins are there and it is not being built? */
export const canUpgradeCastle = (castle: CastleCell[], arenaId: number, coins: number, now = Date.now()): boolean =>
  castle.some((c) => {
    const up = BLOCK_UPGRADES[c.material];
    return !!up && !((c.buildEndsAt ?? 0) > now) && arenaId >= (TIER_ARENAS[up.next] ?? 1) && coins >= up.cost;
  });

/** The same for a piece of the War Rig (its one builder must be free: ask that first). */
export const canUpgradeRig = (boxes: RigBoxes, arenaId: number, coins: number, wood: number): boolean =>
  boxes.some((box) => {
    const up = box && RIG_NEXT_MATERIAL[box as RigBoxMaterial];
    return !!up && arenaId >= RIG_MATERIAL_UNLOCK_ARENA[up.next] && coins >= up.coins && wood >= up.wood;
  });
