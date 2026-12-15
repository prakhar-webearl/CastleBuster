import { GameMode, getArenaForTrophies } from '../features/arenas/arenaRules';
import { CASTLE_COLS, CASTLE_ROWS } from '../features/castle/castleRules';
import { CASTLE_HERO_SLOTS, SLOT_COORDS } from '../features/units/unitsRules';
import { BlockMaterial, CastleCell, CrewMemberSpec } from '../types/game';
import { computePower } from './computePower';
import { ENEMY_STYLES, EnemyStyle, pickEnemyStyle, rollEnemyShift } from './enemyStyles';
import { getEnemyHeroPool, levelEnemyTeam, pickEnemyTeam } from './enemyCrew';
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
  style: EnemyStyle;
  /** Starting spot, world px from the usual one. */
  shift: number;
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

const MATERIALS: BlockMaterial[] = ['wood', 'stone', 'reinforced'];

/** A random castle: every column has its own height, and the towers hold at least `seats` blocks. */
function randomCastle(seats: number): CastleCell[] {
  const pick = (max: number) => Math.floor(Math.random() * max);
  let heights: number[];
  do {
    heights = Array.from({ length: CASTLE_COLS }, () => 1 + pick(CASTLE_ROWS));
  } while (heights[0] + heights[2] < seats || heights[1] > Math.max(heights[0], heights[2]));
  // Stronger walls at the bottom; now and then one block is a step weaker than its floor.
  const castle: CastleCell[] = [];
  let tier = pick(MATERIALS.length);
  for (let row = 0; row < CASTLE_ROWS; row++) {
    for (let col = 0; col < CASTLE_COLS; col++) {
      if (row >= heights[col]) continue;
      const material = MATERIALS[Math.max(0, tier - (Math.random() < 0.2 ? 1 : 0))];
      castle.push({ col, row, material, hasWindow: material === 'stone' });
    }
    if (Math.random() < 0.5) tier = Math.max(0, tier - 1);
  }
  return castle;
}

/**
 * Generates an opponent castle block by block (Wood/Stone/Iron, its own shape)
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
  /** Keys (enemyTeamKey) of the last enemy teams; they do not come back right away. */
  recentTeams?: string[];
  /** Style and spot of the last enemy; the next one differs. */
  lastStyle?: EnemyStyle;
  lastShift?: number;
  forceBucket?: DifficultyBucket;
}): GeneratedOpponent {
  const { playerCastle, playerCrew, playerTrophies, baseEnemyCrew, recentResults, recentTeams = [], lastStyle, lastShift, forceBucket, mode } = params;
  const playerPower = computePower(playerCastle, playerCrew);
  const bucket = rollDifficultyBucket(recentResults, forceBucket);
  const targetRatio = bucket.minRatio + Math.random() * (bucket.maxRatio - bucket.minRatio);
  const targetPower = playerPower * targetRatio;
  const style = pickEnemyStyle(lastStyle, recentResults.length);
  const styleInfo = ENEMY_STYLES[style];

  const arenaId = getArenaForTrophies(playerTrophies, mode).id;
  const isMadMax = arenaId >= 29;
  const mmWorld = isMadMax ? Math.min(4, Math.floor((arenaId - 29) / 10) + 1) : 0;
  const mmStage = isMadMax ? ((arenaId - 29) % 10) + 1 : 0;
  const enemyHpMult = isMadMax ? Number((1 + mmWorld * 0.05).toFixed(2)) : 1;
  const scaledTargetPower = isMadMax ? targetPower * (1 + mmWorld * 0.12 + mmStage * 0.025) : targetPower;

  // Mad Max: at least as many heroes as you bring. Castle: never more than your own towers could
  // seat, so a ground-floor castle meets two, not four.
  const playerSeats = playerCastle.filter((c) => c.col !== 1).length;
  const crewSize = isMadMax
    ? Math.max(2, Math.min(25, playerCrew.length))
    : Math.min(baseEnemyCrew.length, CASTLE_HERO_SLOTS, Math.max(2, playerSeats));
  const world = isMadMax ? 'madmax' : 'castle';
  const team = pickEnemyTeam(getEnemyHeroPool(world, arenaId - 1, crewSize), crewSize, playerCrew.map((u) => u.ammo), recentTeams, style);
  const leveledCrew = levelEnemyTeam(team, playerCrew.map((u) => u.level ?? 1), bucket.id, world).map((u, idx) => ({
    ...u,
    damage: Math.round(u.damage * styleInfo.damage),
    id: `e${idx + 1}`,
  }));

  // The towers always hold the whole crew; only then is the castle matched to the target power.
  const seatsNeeded = isMadMax ? 2 : leveledCrew.length;
  const castles = Array.from({ length: 160 }, () => {
    const castle = randomCastle(seatsNeeded);
    return { castle, diff: Math.abs(computePower(castle, leveledCrew as CrewMemberSpec[]) - scaledTargetPower) };
  }).sort((a, b) => a.diff - b.diff);
  // Any castle about as close as the best one will do, so shapes differ from battle to battle.
  const close = castles.filter((c) => c.diff <= castles[0].diff + scaledTargetPower * 0.02);
  const bestCastle = close[Math.floor(Math.random() * close.length)].castle;

  // Castle heroes sit in tower blocks from the ground up; the engine seats rig crews in their boxes.
  const towers = SLOT_COORDS.filter((c) => c.col !== 1 && bestCastle.some((b) => b.col === c.col && b.row === c.row));
  const scaledEnemyCrew: CrewMemberSpec[] = leveledCrew.map((u, idx) => ({
    ...u,
    ...(isMadMax ? { col: idx % 5, row: Math.floor(idx / 5) } : towers[idx % towers.length]),
  }));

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
    aiAccuracy: Math.max(0.3, Math.min(0.92, bucket.aiAccuracy + styleInfo.accuracy)),
    enemyHpMult: Number((enemyHpMult * styleInfo.wallHp).toFixed(2)),
    style,
    shift: rollEnemyShift(lastShift),
  };
}
