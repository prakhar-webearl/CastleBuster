import { computeCastleStats } from '../features/castle/castleRules';
import { BlockMaterial, CastleCell, CrewMemberSpec } from '../types/game';
import { POWER_WEIGHTS } from './matchmakingConfig';

// Three blocks make one full floor; the power scale is per floor.
const BLOCKS_PER_FLOOR = 3;

const TIER_SCORE: Record<BlockMaterial, number> = {
  wood: 1,
  stone: 2,
  reinforced: 3.5,
  roof: 1.2,
};

/**
 * Pure function: computes a castle's overall combat power rating.
 */
export function computePower(
  castle: CastleCell[],
  crew: CrewMemberSpec[] = []
): number {
  const stats = computeCastleStats(castle);
  const tierSum = castle.reduce((s, c) => s + (TIER_SCORE[c.material] ?? 1), 0);
  const crewHp = crew.reduce((s, u) => s + u.hp, 0);

  const raw =
    (stats.totalHp / BLOCKS_PER_FLOOR + crewHp) * POWER_WEIGHTS.hp +
    (tierSum / BLOCKS_PER_FLOOR) * POWER_WEIGHTS.tier +
    (stats.builtCount / BLOCKS_PER_FLOOR) * POWER_WEIGHTS.blockCount +
    stats.speedMultiplier * POWER_WEIGHTS.speedBonus;

  return Math.round(raw);
}
