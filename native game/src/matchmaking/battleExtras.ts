import { GameMode } from '../features/arenas/arenaRules';
import { BucketConfig, DifficultyBucket } from './matchmakingConfig';

/**
 * Reasons to play one more battle: every 5th battle is a boss, some battles have a bonus goal,
 * and wins in a row pay more coins.
 */

// ---- Boss ------------------------------------------------------------------
export const BOSS_EVERY = 5;
/** A boss pays this many times the normal win reward, plus gems. */
export const BOSS_REWARD_MULT = 2;
export const BOSS_GEMS = 5;

/** Battles left before the boss; 0 = the next battle is the boss. `played` counts finished battles. */
export const battlesToBoss = (played: number) => BOSS_EVERY - 1 - (Math.max(0, played) % BOSS_EVERY);

/** The very first boss, and one after three losses in a row, is a step easier. */
export function bossBucket(played: number, recentResults: ('win' | 'loss')[]): DifficultyBucket {
  const losing = recentResults.length >= 3 && recentResults.slice(-3).every((r) => r === 'loss');
  return played < BOSS_EVERY || losing ? 'stronger' : 'boss';
}

export const asBoss = (bucket: BucketConfig): BucketConfig => ({ ...bucket, label: 'Boss', color: '#FF8A7A', rewardMultiplier: BOSS_REWARD_MULT });

// ---- Bonus goal ------------------------------------------------------------
export type GoalKind = 'heroes' | 'rounds' | 'castle' | 'no_power';

export interface BattleGoal {
  kind: GoalKind;
  /** Heroes alive / last round allowed / castle HP %. */
  target: number;
  coins: number;
  text: string;
}

/** What the battle looks like now (or looked like at the win). */
export interface GoalFacts {
  heroesAlive: number;
  round: number;
  castleHpPct: number;
  powersUsed: number;
}

const GOAL_CHANCE = 0.5;

export function rollBattleGoal(p: {
  crewSize: number;
  mode: GameMode;
  coinReward: number;
  /** Shields and bombs in stock: without any, "use no power" would be free. */
  powers: number;
  played: number;
  lastKind?: GoalKind;
}): BattleGoal | null {
  // The first battle stays simple.
  if (p.played < 1 || Math.random() >= GOAL_CHANCE) return null;
  const coins = Math.max(50, Math.round((p.coinReward * 0.5) / 5) * 5);
  const all: BattleGoal[] = [];
  if (p.crewSize >= 2) {
    const target = Math.ceil(p.crewSize * 0.6);
    all.push({ kind: 'heroes', target, coins, text: `Win with ${target} heroes alive` });
  }
  // Tank battles usually need most of their rounds, so there is no speed goal for them.
  if (p.mode === 'castle') {
    const target = p.crewSize <= 2 ? 7 : 9;
    all.push({ kind: 'rounds', target, coins, text: `Win by round ${target}` });
  }
  all.push({ kind: 'castle', target: 50, coins, text: `Win with ${p.mode === 'madmax' ? 'tank' : 'castle'} at 50% HP` });
  if (p.powers > 0) all.push({ kind: 'no_power', target: 0, coins, text: 'Win without shield or bomb' });
  const open = all.filter((g) => g.kind !== p.lastKind);
  return open[Math.floor(Math.random() * open.length)] ?? null;
}

/** Is the goal (still) met? */
export function goalMet(goal: BattleGoal, f: GoalFacts): boolean {
  switch (goal.kind) {
    case 'heroes':
      return f.heroesAlive >= goal.target;
    case 'rounds':
      return f.round <= goal.target;
    case 'castle':
      return f.castleHpPct >= goal.target;
    case 'no_power':
      return f.powersUsed === 0;
  }
}

// ---- Win streak ------------------------------------------------------------
const STREAK_STEP_PCT = 10;
const STREAK_MAX_PCT = 50;

/** Extra coins (%) of the win that makes the streak `wins` long: 2nd +10% ... 6th and later +50%. */
export const streakPct = (wins: number) => Math.max(0, Math.min(STREAK_MAX_PCT, (wins - 1) * STREAK_STEP_PCT));

// ---- Payout ----------------------------------------------------------------
export interface WinBonus {
  boss: boolean;
  gems: number;
  goal: { text: string; done: boolean; coins: number } | null;
  /** Wins in a row, this one included. */
  streak: number;
  streakCoins: number;
  /** Goal + streak coins. */
  coins: number;
}

export function computeWinBonus(p: { boss: boolean; goal: BattleGoal | null; facts: GoalFacts; streakBefore: number; baseCoins: number }): WinBonus {
  const streak = p.streakBefore + 1;
  const streakCoins = Math.round((p.baseCoins * streakPct(streak)) / 100);
  const done = !!p.goal && goalMet(p.goal, p.facts);
  return {
    boss: p.boss,
    gems: p.boss ? BOSS_GEMS : 0,
    goal: p.goal ? { text: p.goal.text, done, coins: p.goal.coins } : null,
    streak,
    streakCoins,
    coins: streakCoins + (done && p.goal ? p.goal.coins : 0),
  };
}
