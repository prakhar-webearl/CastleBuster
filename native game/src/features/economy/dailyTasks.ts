/**
 * Daily Quests: six jobs a day (two easy, one battle, three hard), each paying a reward,
 * plus a bonus once all are claimed. They change at local midnight.
 * Weekly Quests: six bigger jobs a week (new on Monday, local time).
 *
 * Four stars by trophies: a new player gets small quests and small rewards, a pro gets
 * bigger quests and bigger rewards. The star is fixed when the day's list is made.
 */

import { BATTLE_POWERS_ON } from './gemShop';

export type TaskKind =
  | 'play'          // finish battles (win or lose)
  | 'win'           // win battles
  | 'heroes_down'   // knock out enemy heroes
  | 'blocks'        // destroy enemy castle / rig blocks
  | 'powers'        // use shield / bomb in battle
  | 'upgrade_hero'  // upgrade a hero
  | 'build'         // build or upgrade a castle / rig block
  | 'claim_cards'   // claim hero cards
  | 'mm_win'        // win Mad Max battles (only once Mad Max is open)
  | 'mm_build';     // build or upgrade War Rig (tank) blocks (only once Mad Max is open)

export interface TaskReward { coins?: number; wood?: number; gems?: number }

export interface TaskDef {
  id: string;
  kind: TaskKind;
  target: number;
  title: string;
  reward: TaskReward;
  /** Old (pre-star) quest: its coins/wood grow with trophies like before. */
  legacy?: boolean;
}

// ---- Stars -----------------------------------------------------------------
export type QuestTier = 1 | 2 | 3 | 4;
export const TIER_NAMES: Record<QuestTier, string> = { 1: 'ROOKIE', 2: 'FIGHTER', 3: 'VETERAN', 4: 'PRO' };
/** Trophies where each star starts. */
const TIER_FROM: Record<QuestTier, number> = { 1: 0, 2: 800, 3: 4000, 4: 10000 };

export function questTierFor(trophies: number): QuestTier {
  if (trophies >= TIER_FROM[4]) return 4;
  if (trophies >= TIER_FROM[3]) return 3;
  if (trophies >= TIER_FROM[2]) return 2;
  return 1;
}

type Band = 'easy' | 'battle' | 'hard' | 'madmax';
interface KindSpec {
  band: Band;
  /** target per star 1..4 */
  target: [number, number, number, number];
  title: (n: number) => string;
  /** reward at star 1; later stars multiply coins/wood */
  base: TaskReward;
  /** extra gems per star 1..4 */
  gems?: [number, number, number, number];
}

const KINDS: Record<TaskKind, KindSpec> = {
  // easy: things done outside battle (one of these every day)
  upgrade_hero: { band: 'easy', target: [1, 1, 1, 2], title: (n) => (n > 1 ? `Upgrade heroes ${n} times` : 'Upgrade a hero'), base: { coins: 60 }, gems: [1, 1, 1, 2] },
  build: { band: 'easy', target: [1, 2, 2, 3], title: (n) => (n > 1 ? `Build or upgrade ${n} blocks` : 'Build or upgrade a block'), base: { wood: 50 } },
  claim_cards: { band: 'easy', target: [1, 1, 1, 1], title: () => 'Claim hero cards', base: { coins: 40, wood: 20 } },
  powers: { band: 'easy', target: [1, 1, 2, 2], title: (n) => (n > 1 ? `Use ${n} powers in battle` : 'Use a power in battle'), base: {}, gems: [1, 1, 2, 2] },
  // battle: just play
  play: { band: 'battle', target: [2, 3, 4, 5], title: (n) => `Play ${n} battles`, base: { coins: 80 } },
  // hard: needs good battles
  win: { band: 'hard', target: [1, 2, 3, 3], title: (n) => (n > 1 ? `Win ${n} battles` : 'Win a battle'), base: { coins: 70, wood: 30 }, gems: [0, 1, 1, 2] },
  heroes_down: { band: 'hard', target: [2, 4, 6, 9], title: (n) => `Knock out ${n} enemy heroes`, base: { coins: 90 }, gems: [0, 0, 1, 2] },
  blocks: { band: 'hard', target: [10, 25, 40, 60], title: (n) => `Destroy ${n} enemy blocks`, base: { wood: 70 }, gems: [0, 0, 1, 2] },
  // Mad Max: only in the list once Mad Max is open, and only Mad Max play counts
  mm_win: { band: 'madmax', target: [1, 2, 2, 3], title: (n) => (n > 1 ? `Win ${n} Mad Max battles` : 'Win a Mad Max battle'), base: { coins: 90, wood: 40 }, gems: [1, 1, 1, 2] },
  mm_build: { band: 'madmax', target: [1, 2, 3, 3], title: (n) => (n > 1 ? `Build or upgrade ${n} tank blocks` : 'Build or upgrade a tank block'), base: { wood: 60, coins: 30 } },
};
/** coins / wood multiplier per star */
const TIER_MULT: Record<QuestTier, number> = { 1: 1, 2: 1.6, 3: 2.5, 4: 3.5 };

function tieredDef(kind: TaskKind, tier: QuestTier): TaskDef {
  const k = KINDS[kind];
  const m = TIER_MULT[tier];
  const target = k.target[tier - 1];
  const reward: TaskReward = {};
  if (k.base.coins) reward.coins = Math.round((k.base.coins * m) / 5) * 5;
  if (k.base.wood) reward.wood = Math.round((k.base.wood * m) / 5) * 5;
  const gems = k.gems ? k.gems[tier - 1] : 0;
  if (gems) reward.gems = gems;
  return { id: `${kind}_t${tier}`, kind, target, title: k.title(target), reward };
}

/** Quests from before the stars, so a list saved today still shows (and pays) as it was. */
const LEGACY_TASKS: TaskDef[] = [
  { id: 'play3', kind: 'play', target: 3, title: 'Play 3 battles', reward: { coins: 120 } },
  { id: 'win1', kind: 'win', target: 1, title: 'Win a battle', reward: { coins: 80, wood: 40 } },
  { id: 'win2', kind: 'win', target: 2, title: 'Win 2 battles', reward: { coins: 100, gems: 1 } },
  { id: 'play5', kind: 'play', target: 5, title: 'Play 5 battles', reward: { coins: 180, wood: 60 } },
  { id: 'ko6', kind: 'heroes_down', target: 6, title: 'Knock out 6 enemy heroes', reward: { coins: 150 } },
  { id: 'ko3', kind: 'heroes_down', target: 3, title: 'Knock out 3 enemy heroes', reward: { wood: 60 } },
  { id: 'blocks40', kind: 'blocks', target: 40, title: 'Destroy 40 enemy blocks', reward: { wood: 90 } },
  { id: 'blocks20', kind: 'blocks', target: 20, title: 'Destroy 20 enemy blocks', reward: { coins: 90 } },
  { id: 'powers2', kind: 'powers', target: 2, title: 'Use 2 powers in battle', reward: { gems: 2 } },
  { id: 'upgrade1', kind: 'upgrade_hero', target: 1, title: 'Upgrade a hero', reward: { coins: 100, gems: 1 } },
  { id: 'build2', kind: 'build', target: 2, title: 'Build or upgrade 2 blocks', reward: { wood: 80 } },
  { id: 'cards1', kind: 'claim_cards', target: 1, title: 'Claim hero cards', reward: { coins: 60, wood: 30 } },
].map((t) => ({ ...t, kind: t.kind as TaskKind, legacy: true }));

const ALL_DEFS: Record<string, TaskDef> = {};
for (const kind of Object.keys(KINDS) as TaskKind[]) {
  for (const tier of [1, 2, 3, 4] as QuestTier[]) {
    const d = tieredDef(kind, tier);
    ALL_DEFS[d.id] = d;
  }
}
for (const d of LEGACY_TASKS) ALL_DEFS[d.id] = d;

export function getTaskDef(id: string): TaskDef | undefined {
  return ALL_DEFS[id];
}

/** Coins / wood / gems a quest pays (old quests still grow with trophies, as before). */
export function getTaskReward(def: TaskDef, trophies: number): Required<TaskReward> {
  const k = def.legacy ? Math.min(3, 1 + Math.floor(Math.max(0, trophies) / 1000) * 0.25) : 1;
  return {
    coins: Math.round((def.reward.coins ?? 0) * k),
    wood: Math.round((def.reward.wood ?? 0) * k),
    gems: def.reward.gems ?? 0,
  };
}

// ---- Bonus for finishing all three -------------------------------------------
const BONUS_BY_TIER: Record<QuestTier, { coins: number; gems: number }> = {
  1: { coins: 100, gems: 3 },
  2: { coins: 180, gems: 4 },
  3: { coins: 300, gems: 5 },
  4: { coins: 450, gems: 7 },
};
export function getDailyBonus(state: DailyTasksState): { coins: number; gems: number; power: 'shield' | null } {
  return { ...BONUS_BY_TIER[state.tier ?? 1], power: BATTLE_POWERS_ON ? 'shield' : null };
}

// ---- Day list ----------------------------------------------------------------
export interface TaskProgress { id: string; have: number; claimed: boolean }
export interface DailyTasksState {
  day: string;
  tasks: TaskProgress[];
  bonusClaimed: boolean;
  /** Star of the day's list (missing on old saves = 1). */
  tier?: QuestTier;
}
/** What the day's list is made from: the player's trophies, and whether they have a power to use. */
export interface QuestContext {
  trophies: number;
  hasPowers: boolean;
  /** Mad Max is open: one or two quests of the list are Mad Max ones. */
  madMaxOpen?: boolean;
  /** Hero levels still to gain (missing = plenty): no upgrade quest that cannot be finished. */
  upgradesLeft?: number;
  /** Hero cards can still be won (missing = yes). */
  cardsLeft?: boolean;
}

/** Local calendar day, e.g. 2026-12-18 (quests change at local midnight). */
export function todayKey(now = Date.now()): string {
  const d = new Date(now);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Small seeded random so a day always gets the same quests (no reroll by restarting). */
function seeded(seedText: string) {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) h = Math.imul(h ^ seedText.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** Daily quests per day. */
export const DAILY_COUNT = 6;

export function pickTasksForDay(day: string, ctx: QuestContext): { tier: QuestTier; tasks: TaskProgress[] } {
  const tier = questTierFor(ctx.trophies);
  const rnd = seeded('ironfort-' + day);
  const kinds = Object.keys(KINDS) as TaskKind[];
  // no "use a power" quest for someone with no power to use
  const easy = kinds.filter((k) => KINDS[k].band === 'easy' && (k !== 'powers' || ctx.hasPowers)
    && (k !== 'upgrade_hero' || KINDS[k].target[tier - 1] <= (ctx.upgradesLeft ?? Infinity))
    && (k !== 'claim_cards' || ctx.cardsLeft !== false));
  const hard = kinds.filter((k) => KINDS[k].band === 'hard');
  const take = (list: TaskKind[], n: number) => {
    const pool = [...list];
    const out: TaskKind[] = [];
    while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
    return out;
  };
  // two easy, the battle one, then the hard ones (three of them, so every kind shows up).
  // With Mad Max open: one easy, the battle one, two hard, and the two Mad Max quests.
  const chosen: TaskKind[] = ctx.madMaxOpen
    ? [...take(easy, 1), 'play', ...take(hard, 2), 'mm_win', 'mm_build']
    : [...take(easy, 2), 'play', ...take(hard, 3)];
  return { tier, tasks: chosen.map((k) => ({ id: tieredDef(k, tier).id, have: 0, claimed: false })) };
}

export function freshDailyTasks(ctx: QuestContext, now = Date.now()): DailyTasksState {
  const day = todayKey(now);
  const { tier, tasks } = pickTasksForDay(day, ctx);
  return { day, tasks, bonusClaimed: false, tier };
}

/** Empty list used until the save is loaded (any roll replaces it). */
export const EMPTY_DAILY_TASKS: DailyTasksState = { day: '', tasks: [], bonusClaimed: false };

/** Same state if it is still today, a new day's list otherwise (also repairs a bad save). */
export function rollDailyTasks(state: DailyTasksState | null | undefined, ctx: QuestContext, now = Date.now()): DailyTasksState {
  if (
    !state ||
    state.day !== todayKey(now) ||
    !Array.isArray(state.tasks) ||
    state.tasks.length === 0 ||
    state.tasks.some((t) => !getTaskDef(t.id))
  ) {
    return freshDailyTasks(ctx, now);
  }
  // powers are off: an unfinished "use a power" quest can't be done, so another one takes its place
  if (!BATTLE_POWERS_ON && state.tasks.some((t) => getTaskDef(t.id)?.kind === 'powers' && !isTaskDone(t))) {
    state = { ...state, tasks: state.tasks.filter((t) => getTaskDef(t.id)?.kind !== 'powers' || isTaskDone(t)) };
  }
  // an older, shorter list of today: keep its quests and progress, fill up with new ones
  if (state.tasks.length < DAILY_COUNT) {
    const fresh = freshDailyTasks(ctx, now);
    const haveKinds = new Set(state.tasks.map((t) => getTaskDef(t.id)?.kind));
    const extra = fresh.tasks.filter((t) => !haveKinds.has(getTaskDef(t.id)?.kind)).slice(0, DAILY_COUNT - state.tasks.length);
    if (!extra.length) return state; // (a short day: no more quests this player can do)
    return { ...state, tier: state.tier ?? fresh.tier, tasks: [...state.tasks, ...extra] };
  }
  return state;
}

/** Adds progress to every unfinished quest of that kind. */
export function bumpDailyTasks(state: DailyTasksState, kind: TaskKind, amount: number, ctx: QuestContext, now = Date.now()): DailyTasksState {
  const cur = rollDailyTasks(state, ctx, now);
  if (amount <= 0) return cur;
  let changed = cur !== state;
  const tasks = cur.tasks.map((t) => {
    const def = getTaskDef(t.id);
    if (!def || def.kind !== kind || t.have >= def.target) return t;
    changed = true;
    return { ...t, have: Math.min(def.target, t.have + amount) };
  });
  return changed ? { ...cur, tasks } : cur;
}

export function isTaskDone(t: TaskProgress): boolean {
  const def = getTaskDef(t.id);
  return !!def && t.have >= def.target;
}

/** Quests done and not yet claimed, plus the bonus when it is ready: for the red badge. */
export function dailyTasksReadyCount(state: DailyTasksState): number {
  if (!state.tasks.length) return 0;
  const ready = state.tasks.filter((t) => !t.claimed && isTaskDone(t)).length;
  const bonus = !state.bonusClaimed && state.tasks.every((t) => t.claimed) ? 1 : 0;
  return ready + bonus;
}

// ---- Weekly Quests -------------------------------------------------------------
interface WeeklySpec { kind: TaskKind; target: [number, number, number, number]; title: (n: number) => string; reward: (tier: QuestTier) => TaskReward }
const WEEKLY: WeeklySpec[] = [
  { kind: 'win', target: [6, 10, 15, 20], title: (n) => `Win ${n} battles`, reward: (t) => ({ gems: [8, 10, 14, 18][t - 1] }) },
  { kind: 'upgrade_hero', target: [3, 5, 8, 12], title: (n) => `Upgrade heroes ${n} times`, reward: (t) => ({ coins: [250, 400, 650, 900][t - 1] }) },
  { kind: 'build', target: [5, 8, 12, 15], title: (n) => `Build or upgrade ${n} blocks`, reward: (t) => ({ wood: [150, 250, 400, 550][t - 1] }) },
  { kind: 'play', target: [15, 25, 40, 60], title: (n) => `Play ${n} battles`, reward: (t) => ({ coins: [400, 650, 1000, 1400][t - 1] }) },
  { kind: 'heroes_down', target: [15, 30, 45, 60], title: (n) => `Knock out ${n} enemy heroes`, reward: (t) => ({ wood: [200, 320, 500, 700][t - 1] }) },
  { kind: 'blocks', target: [80, 150, 250, 350], title: (n) => `Destroy ${n} enemy blocks`, reward: (t) => ({ gems: [5, 7, 9, 12][t - 1] }) },
  // Mad Max (only once it is open): they take the places of the hero and block quests
  { kind: 'mm_win', target: [4, 6, 10, 14], title: (n) => `Win ${n} Mad Max battles`, reward: (t) => ({ gems: [6, 8, 11, 15][t - 1] }) },
  { kind: 'mm_build', target: [4, 6, 10, 12], title: (n) => `Build or upgrade ${n} tank blocks`, reward: (t) => ({ wood: [180, 300, 450, 600][t - 1] }) },
];
const WEEKLY_PLAIN: TaskKind[] = ['win', 'upgrade_hero', 'build', 'play', 'heroes_down', 'blocks'];
const WEEKLY_MADMAX: TaskKind[] = ['win', 'upgrade_hero', 'build', 'play', 'mm_win', 'mm_build'];
for (const w of WEEKLY) {
  for (const tier of [1, 2, 3, 4] as QuestTier[]) {
    const target = w.target[tier - 1];
    const id = `wk_${w.kind}_t${tier}`;
    ALL_DEFS[id] = { id, kind: w.kind, target, title: w.title(target), reward: w.reward(tier) };
  }
}

/** Week key: the local date of that week's Monday, e.g. W2026-12-14. */
export function weekKey(now = Date.now()): string {
  const d = new Date(now);
  const back = (d.getDay() + 6) % 7; // days since Monday
  return 'W' + todayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).getTime());
}
/** Local time when the next week's quests come (next Monday, 00:00). */
export function nextWeekAt(now = Date.now()): number {
  const d = new Date(now);
  const back = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back + 7).getTime();
}

export function freshWeeklyQuests(ctx: QuestContext, now = Date.now()): DailyTasksState {
  const tier = questTierFor(ctx.trophies);
  return {
    day: weekKey(now),
    tier,
    bonusClaimed: false,
    // (heroes nearly all at the top level: a battle quest takes the upgrade quest's place)
    tasks: (ctx.madMaxOpen ? WEEKLY_MADMAX : WEEKLY_PLAIN).map((kind) =>
      kind === 'upgrade_hero' && (WEEKLY.find((w) => w.kind === kind)?.target[tier - 1] ?? 0) > (ctx.upgradesLeft ?? Infinity)
        ? (ctx.madMaxOpen ? 'heroes_down' : null)
        : kind
    ).filter((kind): kind is TaskKind => kind !== null).map((kind) => ({ id: `wk_${kind}_t${tier}`, have: 0, claimed: false })),
  };
}

/** Same state if it is still this week, a new week's list otherwise. */
export function rollWeeklyQuests(state: DailyTasksState | null | undefined, ctx: QuestContext, now = Date.now()): DailyTasksState {
  if (!state || state.day !== weekKey(now) || !Array.isArray(state.tasks) || state.tasks.length === 0 || state.tasks.some((t) => !getTaskDef(t.id))) {
    return freshWeeklyQuests(ctx, now);
  }
  return state;
}

export function bumpWeeklyQuests(state: DailyTasksState, kind: TaskKind, amount: number, ctx: QuestContext, now = Date.now()): DailyTasksState {
  const cur = rollWeeklyQuests(state, ctx, now);
  if (amount <= 0) return cur;
  let changed = cur !== state;
  const tasks = cur.tasks.map((t) => {
    const def = getTaskDef(t.id);
    if (!def || def.kind !== kind || t.have >= def.target) return t;
    changed = true;
    return { ...t, have: Math.min(def.target, t.have + amount) };
  });
  return changed ? { ...cur, tasks } : cur;
}

/** Weekly quests done and not yet claimed (no bonus on the weekly list). */
export function weeklyReadyCount(state: DailyTasksState): number {
  return state.tasks.filter((t) => !t.claimed && isTaskDone(t)).length;
}
