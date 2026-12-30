/**
 * Daily Quests: six jobs a day (two easy, one battle, three hard), each paying a reward,
 * plus a bonus once all are claimed. They change at local midnight.
 * Weekly Quests: six bigger jobs a week (new on Monday, local time).
 *
 * Four stars by trophies: a new player gets small quests and small rewards, a pro gets
 * bigger quests and bigger rewards. The star is fixed when the day's list is made.
 *
 * Within the star every list is made for the player (`newTask`): how many battles a day they play,
 * how many they win, and what is left to build on their castle and tank and to upgrade on their
 * heroes. A bigger job pays more, a smaller one less. Nothing in a list can be impossible to do.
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
  play: { band: 'battle', target: [2, 3, 4, 5], title: (n) => (n > 1 ? `Play ${n} battles` : 'Play a battle'), base: { coins: 80 } },
  // hard: needs good battles
  win: { band: 'hard', target: [1, 2, 3, 3], title: (n) => (n > 1 ? `Win ${n} battles` : 'Win a battle'), base: { coins: 70, wood: 30 }, gems: [0, 1, 1, 2] },
  heroes_down: { band: 'hard', target: [2, 4, 6, 9], title: (n) => (n > 1 ? `Knock out ${n} enemy heroes` : 'Knock out an enemy hero'), base: { coins: 90 }, gems: [0, 0, 1, 2] },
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

/** A quest of the player's list, with the target and reward it was handed out with. */
export function getTaskDef(t: TaskProgress): TaskDef | undefined {
  const def = ALL_DEFS[t.id];
  if (!def || !t.target || !t.reward) return def; // (a list from before quests were made for the player)
  return { ...def, target: t.target, title: KINDS[def.kind].title(t.target), reward: t.reward };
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
export interface TaskProgress {
  id: string;
  have: number;
  claimed: boolean;
  /** Made for the player with the list (missing on old saves: the star's own numbers). */
  target?: number;
  reward?: TaskReward;
}
export interface DailyTasksState {
  day: string;
  tasks: TaskProgress[];
  bonusClaimed: boolean;
  /** Star of the day's list (missing on old saves = 1). */
  tier?: QuestTier;
  /** Battles the player had played when the day's list was made. */
  battles?: number;
  /** Battles a day they play, the last days counting most. */
  pace?: number;
}
/** What a list is made from. What is missing counts as "normal" or "plenty". */
export interface QuestContext {
  trophies: number;
  hasPowers: boolean;
  /** Mad Max is open: one or two quests of the list are Mad Max ones. */
  madMaxOpen?: boolean;
  /** Hero levels still to gain (missing = plenty): no upgrade quest that cannot be finished. */
  upgradesLeft?: number;
  /** Hero cards can still be won (missing = yes). */
  cardsLeft?: boolean;
  /** Blocks that can still be built or upgraded in the player's arena: castle, and War Rig. */
  castleJobs?: number;
  rigJobs?: number;
  /** How many normal builders' work the castle builder gets done. */
  builders?: number;
  /** Finished battles so far. */
  battles?: number;
  /** Battles a day (kept with the daily list). */
  pace?: number;
  /** Part of the last battles that was won, 0..1 (missing = too few battles to tell). */
  winRate?: number;
}

// ---- Made for the player ---------------------------------------------------------
const between = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** Jobs of this kind the player can still do at all. */
function jobsLeft(kind: TaskKind, ctx: QuestContext): number {
  if (kind === 'build') return ctx.castleJobs ?? Infinity;
  if (kind === 'mm_build') return ctx.rigJobs ?? Infinity;
  if (kind === 'upgrade_hero') return ctx.upgradesLeft ?? Infinity;
  return Infinity;
}

/** The star's target, made bigger or smaller for this player. */
function targetFor(kind: TaskKind, base: number, tier: QuestTier, ctx: QuestContext): number {
  const often = between((ctx.pace ?? KINDS.play.target[tier - 1]) / KINDS.play.target[tier - 1], 0.5, 2);
  const well = between((ctx.winRate ?? 0.5) / 0.5, 0.6, 1.4);
  const both = between(often * well, 0.5, 2);
  let n = base;
  if (kind === 'play') n = base * often;
  else if (kind === 'win' || kind === 'heroes_down' || kind === 'blocks') n = base * both;
  else if (kind === 'mm_win') n = base * well; // (how often they play Mad Max is not known)
  else if (kind === 'build') n = base + (ctx.builders ?? 1) - 1;
  if (kind === 'blocks') n = Math.round(n / 5) * 5;
  return between(Math.round(n), 1, jobsLeft(kind, ctx));
}

/** A quest for a new list. Its reward grows and shrinks with its target. */
function newTask(id: string, ctx: QuestContext, tier: QuestTier): TaskProgress {
  const { kind, target: base, reward } = ALL_DEFS[id];
  const target = targetFor(kind, base, tier, ctx);
  const k = target / base;
  const mine: TaskReward = {};
  if (reward.coins) mine.coins = Math.max(5, Math.round((reward.coins * k) / 5) * 5);
  if (reward.wood) mine.wood = Math.max(5, Math.round((reward.wood * k) / 5) * 5);
  if (reward.gems) mine.gems = Math.max(1, Math.round(reward.gems * k));
  return { id, have: 0, claimed: false, target, reward: mine };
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
    && jobsLeft(k, ctx) > 0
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
  // (a castle, tank or heroes with nothing left to do: other quests take their places)
  const doable = chosen.filter((k) => jobsLeft(k, ctx) > 0);
  doable.push(...take([...easy, ...hard].filter((k) => !doable.includes(k)), DAILY_COUNT - doable.length));
  return { tier, tasks: doable.map((k) => newTask(`${k}_t${tier}`, ctx, tier)) };
}

/** Battles a day, from what was played since the last list (half of it from the days before). */
function newPace(last: DailyTasksState | null | undefined, battles: number | undefined, now: number): number | undefined {
  if (!last || last.battles === undefined || battles === undefined) return last?.pace;
  const [y, m, d] = last.day.split('-').map(Number);
  const days = Math.max(1, Math.floor((now - new Date(y, m - 1, d).getTime()) / 86400000));
  const played = Math.max(0, battles - last.battles) / days;
  const pace = last.pace === undefined ? played : (last.pace + played) / 2;
  return Number.isFinite(pace) ? Math.round(pace * 100) / 100 : undefined;
}

/** A new day's list; `last` is the list before it. */
export function freshDailyTasks(ctx: QuestContext, now = Date.now(), last?: DailyTasksState | null): DailyTasksState {
  const day = todayKey(now);
  const pace = newPace(last, ctx.battles, now);
  const { tier, tasks } = pickTasksForDay(day, { ...ctx, pace });
  return { day, tasks, bonusClaimed: false, tier, battles: ctx.battles, pace };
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
    state.tasks.some((t) => !getTaskDef(t))
  ) {
    return freshDailyTasks(ctx, now, state);
  }
  // powers are off: an unfinished "use a power" quest can't be done, so another one takes its place
  if (!BATTLE_POWERS_ON && state.tasks.some((t) => getTaskDef(t)?.kind === 'powers' && !isTaskDone(t))) {
    state = { ...state, tasks: state.tasks.filter((t) => getTaskDef(t)?.kind !== 'powers' || isTaskDone(t)) };
  }
  // an older, shorter list of today: keep its quests and progress, fill up with new ones
  if (state.tasks.length < DAILY_COUNT) {
    const fresh = freshDailyTasks(ctx, now);
    const haveKinds = new Set(state.tasks.map((t) => getTaskDef(t)?.kind));
    const extra = fresh.tasks.filter((t) => !haveKinds.has(getTaskDef(t)?.kind)).slice(0, DAILY_COUNT - state.tasks.length);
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
    const def = getTaskDef(t);
    if (!def || def.kind !== kind || t.have >= def.target) return t;
    changed = true;
    return { ...t, have: Math.min(def.target, t.have + amount) };
  });
  return changed ? { ...cur, tasks } : cur;
}

export function isTaskDone(t: TaskProgress): boolean {
  const def = getTaskDef(t);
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
interface WeeklySpec { kind: TaskKind; target: [number, number, number, number]; reward: (tier: QuestTier) => TaskReward }
const WEEKLY: WeeklySpec[] = [
  { kind: 'win', target: [6, 10, 15, 20], reward: (t) => ({ gems: [8, 10, 14, 18][t - 1] }) },
  { kind: 'upgrade_hero', target: [3, 5, 8, 12], reward: (t) => ({ coins: [250, 400, 650, 900][t - 1] }) },
  { kind: 'build', target: [5, 8, 12, 15], reward: (t) => ({ wood: [150, 250, 400, 550][t - 1] }) },
  { kind: 'play', target: [15, 25, 40, 60], reward: (t) => ({ coins: [400, 650, 1000, 1400][t - 1] }) },
  { kind: 'heroes_down', target: [15, 30, 45, 60], reward: (t) => ({ wood: [200, 320, 500, 700][t - 1] }) },
  { kind: 'blocks', target: [80, 150, 250, 350], reward: (t) => ({ gems: [5, 7, 9, 12][t - 1] }) },
  // Mad Max (only once it is open): they take the places of the hero and block quests
  { kind: 'mm_win', target: [4, 6, 10, 14], reward: (t) => ({ gems: [6, 8, 11, 15][t - 1] }) },
  { kind: 'mm_build', target: [4, 6, 10, 12], reward: (t) => ({ wood: [180, 300, 450, 600][t - 1] }) },
];
const WEEKLY_PLAIN: TaskKind[] = ['win', 'upgrade_hero', 'build', 'play', 'heroes_down', 'blocks'];
const WEEKLY_MADMAX: TaskKind[] = ['win', 'upgrade_hero', 'build', 'play', 'mm_win', 'mm_build'];
for (const w of WEEKLY) {
  for (const tier of [1, 2, 3, 4] as QuestTier[]) {
    const target = w.target[tier - 1];
    const id = `wk_${w.kind}_t${tier}`;
    ALL_DEFS[id] = { id, kind: w.kind, target, title: KINDS[w.kind].title(target), reward: w.reward(tier) };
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
  const list = ctx.madMaxOpen ? WEEKLY_MADMAX : WEEKLY_PLAIN;
  const kinds = list.filter((k) => jobsLeft(k, ctx) > 0);
  // (nothing left to build or upgrade: with Mad Max open, battle quests take those places)
  kinds.push(...WEEKLY_PLAIN.filter((k) => !list.includes(k)).slice(0, list.length - kinds.length));
  return { day: weekKey(now), tier, bonusClaimed: false, tasks: kinds.map((k) => newTask(`wk_${k}_t${tier}`, ctx, tier)) };
}

/** Same state if it is still this week, a new week's list otherwise. */
export function rollWeeklyQuests(state: DailyTasksState | null | undefined, ctx: QuestContext, now = Date.now()): DailyTasksState {
  if (!state || state.day !== weekKey(now) || !Array.isArray(state.tasks) || state.tasks.length === 0 || state.tasks.some((t) => !getTaskDef(t))) {
    return freshWeeklyQuests(ctx, now);
  }
  return state;
}

export function bumpWeeklyQuests(state: DailyTasksState, kind: TaskKind, amount: number, ctx: QuestContext, now = Date.now()): DailyTasksState {
  const cur = rollWeeklyQuests(state, ctx, now);
  if (amount <= 0) return cur;
  let changed = cur !== state;
  const tasks = cur.tasks.map((t) => {
    const def = getTaskDef(t);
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
