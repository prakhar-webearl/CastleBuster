import { getArenaForTrophies } from '../features/arenas/arenaRules';
import { getUnitStatsForLevel } from '../features/units/unitsRules';
import unitsConfig from '../features/units/unitsConfig.json';
import { BlockMaterial, CastleCell, CrewMemberSpec } from '../types/game';
import { computePower } from './computePower';
import {
  ADAPTIVE_TUNING,
  BOT_NAMES,
  BucketConfig,
  DifficultyBucket,
  MATCHMAKING_BUCKETS,
} from './matchmakingConfig';

export interface GeneratedOpponent {
  name: string;
  trophies: number;
  castle: CastleCell[];
  crew: CrewMemberSpec[];
  power: number;
  playerPower: number;
  bucket: BucketConfig;
  aiAccuracy: number;
}

function getConsecutiveStreak(recentResults: ('win' | 'loss')[]): {
  wins: number;
  losses: number;
} {
  let wins = 0;
  let losses = 0;
  for (let i = recentResults.length - 1; i >= 0; i--) {
    if (recentResults[i] === 'win') {
      if (losses > 0) break;
      wins++;
    } else {
      if (wins > 0) break;
      losses++;
    }
  }
  return { wins, losses };
}

export function rollDifficultyBucket(
  recentResults: ('win' | 'loss')[],
  forceBucket?: DifficultyBucket
): BucketConfig {
  if (forceBucket) return MATCHMAKING_BUCKETS[forceBucket];

  const weights: Record<DifficultyBucket, number> = {
    weaker: MATCHMAKING_BUCKETS.weaker.weight,
    equal: MATCHMAKING_BUCKETS.equal.weight,
    stronger: MATCHMAKING_BUCKETS.stronger.weight,
    boss: MATCHMAKING_BUCKETS.boss.weight,
  };

  // Gentle curve for first few matches
  if (recentResults.length < ADAPTIVE_TUNING.newbieMatchesCount) {
    weights.weaker += 15;
    weights.equal += 10;
    weights.stronger = Math.max(5, weights.stronger - 20);
    weights.boss = 0;
  } else {
    const { wins, losses } = getConsecutiveStreak(recentResults);
    if (wins >= ADAPTIVE_TUNING.winStreakThreshold) {
      weights.weaker = Math.max(10, weights.weaker - ADAPTIVE_TUNING.winStreakShift);
      weights.stronger += Math.round(ADAPTIVE_TUNING.winStreakShift * 0.7);
      weights.boss += Math.round(ADAPTIVE_TUNING.winStreakShift * 0.3);
    } else if (losses >= ADAPTIVE_TUNING.loseStreakThreshold) {
      weights.weaker += Math.round(ADAPTIVE_TUNING.loseStreakShift * 0.65);
      weights.equal += Math.round(ADAPTIVE_TUNING.loseStreakShift * 0.35);
      weights.stronger = Math.max(5, weights.stronger - ADAPTIVE_TUNING.loseStreakShift);
      weights.boss = 0;
    }
  }

  const total = weights.weaker + weights.equal + weights.stronger + weights.boss;
  let r = Math.random() * total;
  for (const key of ['weaker', 'equal', 'stronger', 'boss'] as DifficultyBucket[]) {
    r -= weights[key];
    if (r <= 0) return MATCHMAKING_BUCKETS[key];
  }
  return MATCHMAKING_BUCKETS.equal;
}

/**
 * Generates a valid modular opponent castle (1..3 floors, Wood/Stone/Iron)
 * whose power matches the target ratio of the player's castle.
 */
export function generateOpponentMatch(params: {
  playerCastle: CastleCell[];
  playerCrew: CrewMemberSpec[];
  playerTrophies: number;
  baseEnemyCrew: CrewMemberSpec[];
  recentResults: ('win' | 'loss')[];
  forceBucket?: DifficultyBucket;
}): GeneratedOpponent {
  const { playerCastle, playerCrew, playerTrophies, baseEnemyCrew, recentResults, forceBucket } = params;
  const playerPower = computePower(playerCastle, playerCrew);
  const bucket = rollDifficultyBucket(recentResults, forceBucket);
  const targetRatio = bucket.minRatio + Math.random() * (bucket.maxRatio - bucket.minRatio);
  const targetPower = playerPower * targetRatio;

  // Scale enemy crew level/HP/damage from arena & difficulty bucket (capped at maxLevel)
  const arenaId = getArenaForTrophies(playerTrophies).id;
  const arenaBaseLvl = Math.ceil(arenaId / 2);
  const bucketOffset =
    bucket.id === 'weaker' ? -1 : bucket.id === 'stronger' ? 1 : bucket.id === 'boss' ? 2 : 0;
  const maxLvl = unitsConfig.maxLevel ?? 5;
  const enemyLevel = Math.max(1, Math.min(maxLvl, arenaBaseLvl + bucketOffset));
  const scaledEnemyCrew: CrewMemberSpec[] = baseEnemyCrew.map((u) => {
    const st = getUnitStatsForLevel(u.ammo, enemyLevel);
    return { ...u, level: enemyLevel, hp: st.hp, damage: st.damage };
  });

  // Candidate modular castles (1 to 3 floors, combinations of wood/stone/reinforced)
  const mats: BlockMaterial[] = ['wood', 'stone', 'reinforced'];
  let bestCastle: CastleCell[] = [{ col: 1, row: 0, material: 'wood' }];
  let bestDiff = Infinity;

  for (let floors = 1; floors <= 3; floors++) {
    // Test 24 random & structured tier mixes per floor count
    for (let attempt = 0; attempt < 24; attempt++) {
      const candidate: CastleCell[] = [];
      for (let r = 0; r < floors; r++) {
        const mIdx =
          attempt < 3
            ? attempt // uniform wood / stone / iron
            : Math.floor(Math.random() * mats.length);
        candidate.push({ col: 1, row: r, material: mats[mIdx], hasWindow: mats[mIdx] === 'stone' });
      }
      const p = computePower(candidate, scaledEnemyCrew);
      const diff = Math.abs(p - targetPower);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestCastle = candidate;
      }
    }
  }

  const finalPower = computePower(bestCastle, scaledEnemyCrew);
  const ratio = finalPower / Math.max(1, playerPower);
  const trophyOffset = Math.round((ratio - 1) * 140 + (Math.random() - 0.5) * 40);
  const name = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];

  return {
    name,
    trophies: Math.max(100, playerTrophies + trophyOffset),
    castle: bestCastle,
    crew: scaledEnemyCrew,
    power: finalPower,
    playerPower,
    bucket,
    aiAccuracy: bucket.aiAccuracy,
  };
}
