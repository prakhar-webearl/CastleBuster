import { GameMode, getArenaForTrophies } from '../features/arenas/arenaRules';
import { CASTLE_COLS, CASTLE_COL_MAX, CASTLE_MATERIALS, CASTLE_ROWS, getCastleMaxBlocks, weakFloorUnder } from '../features/castle/castleRules';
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

const MATERIALS: BlockMaterial[] = CASTLE_MATERIALS;

/**
 * A random castle around `floors` high (often a floor or two lower), widest at the bottom like one
 * the player can build. It has a block for each of `seats` heroes.
 */
function randomCastle(seats: number, floors: number): CastleCell[] {
  const pick = (max: number) => Math.floor(Math.random() * max);
  let heights: number[];
  do {
    const top = Math.max(1, Math.min(CASTLE_ROWS, Math.max(floors, Math.ceil(seats / 4)) - 3 + pick(5)));
    const side = () => Math.max(1, Math.min(CASTLE_COL_MAX[1], top - pick(2)));
    const left = side(), right = side();
    // the ends are never higher than the wall beside them; a low castle may have none
    const end = (wall: number) => Math.max(0, Math.min(CASTLE_COL_MAX[0], wall - pick(3)));
    // the middle goes up one floor more than a side; the top tower needs both
    const mid = top === CASTLE_ROWS ? (left === 5 && right === 5 ? 6 : 5) : top;
    heights = [end(left), left, Math.min(mid, Math.max(left, right) + 1), right, end(right)];
  } while (heights.reduce((sum, h) => sum + h, 0) < seats);
  // Stronger walls at the bottom; now and then one block is a step weaker than its floor.
  const castle: CastleCell[] = [];
  let tier = pick(MATERIALS.length);
  for (let row = 0; row < CASTLE_ROWS; row++) {
    for (let col = 0; col < CASTLE_COLS; col++) {
      if (row >= heights[col]) continue;
      const material = MATERIALS[Math.max(0, tier - (Math.random() < 0.12 ? 1 : 0))];
      castle.push({ col, row, material, hasWindow: material !== 'wood' });
    }
    if (Math.random() < 0.35) tier = Math.max(0, tier - 1);
  }
  return castle;
}

/**
 * Generates an opponent castle block by block (any of the five levels, its own shape)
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

  // At least as many heroes as you bring. Castle: a small crew may meet the arena's usual few, but
  // never more than there are blocks beside your middle ones (two for a ground-floor castle).
  const sideBlocks = playerCastle.filter((c) => c.row < 3 && (c.col === 1 || c.col === 3)).length;
  const crewSize = isMadMax
    ? Math.max(2, Math.min(25, playerCrew.length))
    : Math.min(CASTLE_HERO_SLOTS, Math.max(playerCrew.length, Math.min(baseEnemyCrew.length, Math.max(2, sideBlocks))));
  const world = isMadMax ? 'madmax' : 'castle';
  const team = pickEnemyTeam(getEnemyHeroPool(world, arenaId - 1, crewSize), crewSize, playerCrew.map((u) => u.ammo), recentTeams, style);
  const leveledCrew = levelEnemyTeam(team, playerCrew.map((u) => u.level ?? 1), bucket.id, world).map((u, idx) => ({
    ...u,
    damage: Math.round(u.damage * styleInfo.damage),
    id: `e${idx + 1}`,
  }));

  // There is a block for every hero of the crew; only then is the castle matched to the target power.
  const seatsNeeded = isMadMax ? 2 : leveledCrew.length;
  const playerFloors = 1 + Math.max(0, ...playerCastle.map((c) => c.row));
  let castles = Array.from({ length: 240 }, () => {
    const castle = randomCastle(seatsNeeded, playerFloors);
    return { castle, diff: Math.abs(computePower(castle, leveledCrew as CrewMemberSpec[]) - scaledTargetPower) };
  }).sort((a, b) => a.diff - b.diff);
  // Built by the player's rules where one is about as close: no more blocks than this arena allows,
  // and high floors only on a strong base.
  const maxBlocks = Math.max(playerCastle.length, getCastleMaxBlocks(isMadMax ? 28 : arenaId));
  const fair = castles.filter(({ castle: c }) => c.length <= maxBlocks && c.every((b) => weakFloorUnder(c, b.row) < 0));
  if (fair.length && fair[0].diff <= castles[0].diff + scaledTargetPower * 0.08) castles = fair;
  // Any castle about as close as the best one will do, so shapes differ from battle to battle.
  const close = castles.filter((c) => c.diff <= castles[0].diff + scaledTargetPower * 0.02);
  const bestCastle = close[Math.floor(Math.random() * close.length)].castle;

  // Castle heroes sit one per block, in the order of the player's own seats; the engine seats rig crews in their boxes.
  const rooms = SLOT_COORDS.filter((c) => bestCastle.some((b) => b.col === c.col && b.row === c.row));
  const scaledEnemyCrew: CrewMemberSpec[] = leveledCrew.map((u, idx) => ({
    ...u,
    ...(isMadMax ? { col: idx % 5, row: Math.floor(idx / 5) } : rooms[idx % rooms.length]),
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
