import { GameMode, getArenaForTrophies } from '../features/arenas/arenaRules';
import { floorsForCrew, getUnitStatsForLevel, SLOT_COORDS } from '../features/units/unitsRules';
import unitsConfig from '../features/units/unitsConfig.json';
import { AmmoType, BlockMaterial, CastleCell, CrewMemberSpec } from '../types/game';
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
  enemyHpMult: number;
}

const MADMAX_THEME_CREWS: Record<number, AmmoType[]> = {
  1: ['scrap_raider', 'crome_prophet', 'dune_stalker', 'water_keeper', 'magnet_scavenger', 'wardrum_bruiser', 'frost_wastelander'],
  2: ['ice_pickaxer', 'arctic_harpooner', 'frost_brawler', 'steam_juggernaut', 'drill_miner'],
  3: ['crystal_miner', 'sonic_striker', 'iron_bastion', 'plasma_gunner', 'amethyst_mage'],
  4: ['scrap_cleaver', 'chain_hooker', 'magma_blaster', 'forge_hammer', 'molten_caster'],
};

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
  /** Main level being played; picks which arena ladder the trophies belong to. */
  mode?: GameMode;
  baseEnemyCrew: CrewMemberSpec[];
  recentResults: ('win' | 'loss')[];
  forceBucket?: DifficultyBucket;
}): GeneratedOpponent {
  const { playerCastle, playerCrew, playerTrophies, baseEnemyCrew, recentResults, forceBucket, mode } = params;
  const playerPower = computePower(playerCastle, playerCrew);
  const bucket = rollDifficultyBucket(recentResults, forceBucket);
  const targetRatio = bucket.minRatio + Math.random() * (bucket.maxRatio - bucket.minRatio);
  const targetPower = playerPower * targetRatio;

  // Scale enemy crew level/HP/damage from arena & difficulty bucket (capped at maxLevel for base stats)
  const arenaId = getArenaForTrophies(playerTrophies, mode).id;
  const isMadMax = arenaId >= 29;
  const mmWorld = isMadMax ? Math.min(4, Math.floor((arenaId - 29) / 10) + 1) : 0;
  const mmStage = isMadMax ? ((arenaId - 29) % 10) + 1 : 0;
  // Mad Max: the enemy matches your crew's level (one level up on hard rolls) instead of
  // stacking arena multipliers on top — so no one-shot wipes.
  const madMaxHeroMult = 1;
  const enemyHpMult = isMadMax ? Number((1 + mmWorld * 0.05).toFixed(2)) : 1;
  const scaledTargetPower = isMadMax ? targetPower * (1 + mmWorld * 0.12 + mmStage * 0.025) : targetPower;

  const arenaBaseLvl = Math.ceil(arenaId / 2);
  const bucketOffset =
    bucket.id === 'weaker' ? -1 : bucket.id === 'stronger' ? 1 : bucket.id === 'boss' ? 2 : 0;
  const maxLvl = unitsConfig.maxLevel ?? 5;
  // Mad Max: the enemy crew is never below your best hero's level.
  const playerTopLvl = playerCrew.reduce((m, u) => Math.max(m, u.level ?? 1), 1);
  const enemyLevel = isMadMax
    ? Math.max(1, Math.min(maxLvl, playerTopLvl + (bucket.id === 'stronger' || bucket.id === 'boss' ? 1 : 0)))
    : Math.max(1, Math.min(maxLvl, arenaBaseLvl + bucketOffset));

  const themePool = isMadMax ? MADMAX_THEME_CREWS[mmWorld] : null;
  const baseSlots = isMadMax ? (mmStage >= 6 ? Math.min(5, themePool?.length ?? 4) : Math.min(4, themePool?.length ?? 4)) : baseEnemyCrew.length;
  // Mad Max: at least as many heroes as you bring.
  const crewSlots = isMadMax ? Math.max(2, Math.min(25, playerCrew.length)) : baseSlots;
  const slotCoords: Array<{ col: number; row: number }> = [
    { col: 0, row: 0 },
    { col: 2, row: 0 },
    { col: 0, row: 1 },
    { col: 2, row: 1 },
    { col: 0, row: 2 },
  ];

  const sourceCrew: CrewMemberSpec[] = isMadMax && themePool
    ? Array.from({ length: crewSlots }, (_, idx) => ({
        id: `mm_e${idx + 1}`,
        ammo: themePool[idx % themePool.length],
        col: (slotCoords[idx] ?? { col: idx % 5 }).col,
        row: (slotCoords[idx] ?? { row: Math.floor(idx / 5) }).row,
        hp: 150,
      }))
    : // Arena castles: seated like the player's crew, two per floor from the ground up. Never more
      // heroes than the player's own castle could seat, so a one-floor castle meets two, not four.
      baseEnemyCrew.slice(0, Math.max(1, playerCastle.length) * 2).map((u, idx) => ({ ...u, ...SLOT_COORDS[idx % SLOT_COORDS.length] }));

  const scaledEnemyCrew: CrewMemberSpec[] = sourceCrew.map((u) => {
    const st = getUnitStatsForLevel(u.ammo, enemyLevel);
    return {
      ...u,
      level: enemyLevel,
      hp: Math.round(st.hp * madMaxHeroMult),
      damage: Math.round(st.damage * madMaxHeroMult),
    };
  });

  // Candidate modular castles (1 to 3 floors, combinations of wood/stone/reinforced)
  const mats: BlockMaterial[] = ['wood', 'stone', 'reinforced'];
  // The castle is always tall enough for its crew; only then is it matched to the target power.
  const minFloors = isMadMax ? 1 : floorsForCrew(sourceCrew.length);
  let bestCastle: CastleCell[] = Array.from({ length: minFloors }, (_, r) => ({ col: 1, row: r, material: 'wood' as const }));
  let bestDiff = Infinity;

  for (let floors = minFloors; floors <= 3; floors++) {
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
      const diff = Math.abs(p - scaledTargetPower);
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
    enemyHpMult,
  };
}
