import { DailyTasksState, getDailyBonus, getTaskDef, getTaskReward, TaskProgress, weekKey } from './dailyTasks';

/**
 * What the player did with their quests: every day's list and every week, with the rewards collected.
 * It is part of the save (so it is backed up with it) and must stay small: the lists themselves are
 * kept for some weeks, after that only each week's totals.
 */

export interface Collected { coins: number; wood: number; gems: number }
/** One quest: id, how far it got, its target, and 1 when its reward was collected. */
export type QuestRow = [id: string, have: number, target: number, claimed: 0 | 1];
export interface DayRecord {
  /** Local date, 2026-12-28. */
  day: string;
  quests: QuestRow[];
  /** The bonus for the whole list was collected. */
  bonus: boolean;
  got: Collected;
}
export interface WeekRecord {
  /** W + the date of its Monday. */
  week: string;
  /** Quests done and handed out, daily and weekly ones together. */
  done: number;
  total: number;
  /** All rewards of the week. */
  got: Collected;
  /** The weekly quests, and what they paid. */
  quests: QuestRow[];
  weeklyGot: Collected;
}
/** Newest first. */
export interface QuestHistory { days: DayRecord[]; weeks: WeekRecord[] }

export const EMPTY_HISTORY: QuestHistory = { days: [], weeks: [] };
/** Weeks whose lists can be looked at, and weeks whose totals are kept. */
export const DETAIL_WEEKS = 5;
const WEEKS_KEPT = 52;

const NOTHING: Collected = { coins: 0, wood: 0, gems: 0 };
const add = (a: Collected, b: Collected): Collected => ({ coins: a.coins + b.coins, wood: a.wood + b.wood, gems: a.gems + b.gems });
export const isRowDone = ([, have, target]: QuestRow) => have >= target;

/** The local date a day or week key stands for. */
export function keyDate(key: string): Date {
  const [y, m, d] = key.replace('W', '').split('-').map(Number);
  return new Date(y, m - 1, d);
}

function rowsOf(tasks: TaskProgress[], trophies: number): { rows: QuestRow[]; got: Collected } {
  let got = NOTHING;
  const rows: QuestRow[] = [];
  for (const t of tasks) {
    const def = getTaskDef(t);
    if (!def) continue;
    rows.push([t.id, t.have, def.target, t.claimed ? 1 : 0]);
    if (t.claimed) got = add(got, getTaskReward(def, trophies));
  }
  return { rows, got };
}

function putWeek(h: QuestHistory, week: string, rows: QuestRow[], got: Collected, weekly: boolean): QuestHistory {
  const was = h.weeks.find((w) => w.week === week) ?? { week, done: 0, total: 0, got: NOTHING, quests: [], weeklyGot: NOTHING };
  const now: WeekRecord = {
    ...was,
    done: was.done + rows.filter(isRowDone).length,
    total: was.total + rows.length,
    got: add(was.got, got),
    ...(weekly ? { quests: [...was.quests, ...rows], weeklyGot: add(was.weeklyGot, got) } : null),
  };
  const weeks = [now, ...h.weeks.filter((w) => w.week !== week)]
    .sort((a, b) => (a.week < b.week ? 1 : -1))
    .slice(0, WEEKS_KEPT)
    .map((w, i) => (i < DETAIL_WEEKS || !w.quests.length ? w : { ...w, quests: [] }));
  const oldest = weeks[Math.min(DETAIL_WEEKS, weeks.length) - 1].week;
  return { weeks, days: h.days.filter((d) => weekKey(keyDate(d.day).getTime()) >= oldest) };
}

/** Puts a daily list that is over into the history. */
export function recordDay(h: QuestHistory, list: DailyTasksState, trophies: number): QuestHistory {
  if (!list.day || !list.tasks.length) return h;
  const { rows, got: paid } = rowsOf(list.tasks, trophies);
  const { coins, gems } = getDailyBonus(list);
  const got = list.bonusClaimed ? add(paid, { coins, wood: 0, gems }) : paid;
  // (the same day twice, when the phone's date was changed: both count)
  const was = h.days.find((d) => d.day === list.day);
  const day: DayRecord = {
    day: list.day,
    quests: [...(was?.quests ?? []), ...rows],
    bonus: list.bonusClaimed || !!was?.bonus,
    got: add(was?.got ?? NOTHING, got),
  };
  const days = [day, ...h.days.filter((d) => d !== was)].sort((a, b) => (a.day < b.day ? 1 : -1));
  return putWeek({ ...h, days }, weekKey(keyDate(list.day).getTime()), rows, got, false);
}

/** Puts a weekly list that is over into the history. */
export function recordWeek(h: QuestHistory, list: DailyTasksState, trophies: number): QuestHistory {
  if (!list.day || !list.tasks.length) return h;
  const { rows, got } = rowsOf(list.tasks, trophies);
  return putWeek(h, list.day, rows, got, true);
}

/** The history with the lists being played now in it: what the report shows. */
export const withCurrent = (h: QuestHistory, daily: DailyTasksState, weekly: DailyTasksState, trophies: number): QuestHistory =>
  recordWeek(recordDay(h, daily, trophies), weekly, trophies);

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
const readGot = (v: Partial<Collected> | undefined): Collected => ({ coins: num(v?.coins), wood: num(v?.wood), gems: num(v?.gems) });
const readRows = (v: unknown): QuestRow[] =>
  Array.isArray(v)
    ? v.filter((r) => Array.isArray(r) && typeof r[0] === 'string').map((r) => [r[0], num(r[1]), num(r[2]), r[3] ? 1 : 0])
    : [];

/** The history of a save; what is broken in it is left out. */
export function readHistory(saved: unknown): QuestHistory {
  const { days, weeks } = (saved && typeof saved === 'object' ? saved : {}) as { days?: unknown; weeks?: unknown };
  const list = <T>(v: unknown, key: keyof T, form: RegExp): T[] =>
    Array.isArray(v) ? v.filter((x) => x && typeof x === 'object' && form.test(String(x[key]))) : [];
  return {
    days: list<DayRecord>(days, 'day', /^\d{4}-\d\d-\d\d$/).map((d) => ({ day: d.day, quests: readRows(d.quests), bonus: !!d.bonus, got: readGot(d.got) })),
    weeks: list<WeekRecord>(weeks, 'week', /^W\d{4}-\d\d-\d\d$/).map((w) => ({
      week: w.week, done: num(w.done), total: num(w.total), got: readGot(w.got), quests: readRows(w.quests), weeklyGot: readGot(w.weeklyGot),
    })),
  };
}
