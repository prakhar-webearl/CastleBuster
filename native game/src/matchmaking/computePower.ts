import { computeCastleStats } from '../features/castle/castleRules';
import { BlockMaterial, CastleCell, CrewMemberSpec } from '../types/game';
import { POWER_WEIGHTS } from './matchmakingConfig';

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
    (stats.totalHp + crewHp) * POWER_WEIGHTS.hp +
    tierSum * POWER_WEIGHTS.tier +
    stats.builtCount * POWER_WEIGHTS.blockCount +
    stats.speedMultiplier * POWER_WEIGHTS.speedBonus;

  return Math.round(raw);
}
