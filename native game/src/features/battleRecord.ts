import { AmmoType } from '../types/game';
import { ALL_HERO_IDS } from './units/unitsRules';

/** Everything the player did in battle so far (Profile page). It only ever grows. */
export interface BattleRecord {
  wins: number;
  losses: number;
  bestStreak: number;
  /** Seconds with the game open. */
  playSec: number;
  /** How many battles each hero did the most damage in. */
  mvp: Partial<Record<AmmoType, number>>;
}

export const EMPTY_RECORD: BattleRecord = { wins: 0, losses: 0, bestStreak: 0, playSec: 0, mvp: {} };

export const addBattle = (r: BattleRecord, b: { win: boolean; streak: number; mvp: AmmoType | null }): BattleRecord => ({
  ...r,
  wins: r.wins + (b.win ? 1 : 0),
  losses: r.losses + (b.win ? 0 : 1),
  bestStreak: Math.max(r.bestStreak, b.streak),
  mvp: b.mvp ? { ...r.mvp, [b.mvp]: (r.mvp[b.mvp] ?? 0) + 1 } : r.mvp,
});

/** The heroes who were MVP most often. */
export const bestUnits = (r: BattleRecord, max: number): { id: AmmoType; mvp: number }[] =>
  ALL_HERO_IDS.map((id) => ({ id, mvp: r.mvp[id] ?? 0 }))
    .filter((u) => u.mvp > 0)
    .sort((a, b) => b.mvp - a.mvp)
    .slice(0, max);

const count = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);

/** The record of a save. A save from before there was one starts with what it still knows: the last 10 battles. */
export function readRecord(saved: unknown, recentResults: unknown, winStreak: unknown): BattleRecord {
  if (saved && typeof saved === 'object') {
    const r = saved as Partial<BattleRecord>;
    const mvp: BattleRecord['mvp'] = {};
    for (const id of ALL_HERO_IDS) {
      const n = count(r.mvp?.[id]);
      if (n) mvp[id] = n;
    }
    return { wins: count(r.wins), losses: count(r.losses), bestStreak: count(r.bestStreak), playSec: count(r.playSec), mvp };
  }
  let record = EMPTY_RECORD;
  let streak = 0;
  for (const result of Array.isArray(recentResults) ? recentResults : []) {
    const win = result === 'win';
    streak = win ? streak + 1 : 0;
    record = addBattle(record, { win, streak, mvp: null });
  }
  return { ...record, bestStreak: Math.max(record.bestStreak, count(winStreak)) };
}
