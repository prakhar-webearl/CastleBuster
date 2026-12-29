import { Amounts, useWallet } from './walletStore';
import { TaskKind } from '../features/economy/dailyTasks';
import { addBattle } from '../features/battleRecord';
import { mergeCards, PendingCards, readPendingCards } from '../features/units/heroCards';
import { ALL_HERO_IDS } from '../features/units/unitsRules';
import { AmmoType } from '../types/game';
import { useHeroes } from './heroStore';
import { countPlayTime } from './playClock';
import { usePlayer } from './playerStore';
import { useQuests } from './questStore';

/** What a battle changes for the player. */
export interface BattleResult extends Required<Amounts> {
  win: boolean;
  /** Won, or lost (below 0). */
  trophies: number;
  streak: number;
  /** The hero who did the most damage. */
  mvp: AmmoType | null;
  cards: PendingCards;
  tasks: Partial<Record<TaskKind, number>>;
}

/**
 * The battle being played. It is in the save, so a battle the game was closed in is still settled
 * at the next start: by its result if it was decided already, otherwise as a loss.
 */
export interface OpenBattle {
  /** Trophies that leaving costs. */
  loss: number;
  result?: BattleResult;
}

/** Leaving a running battle: a loss, without the loser's coins. */
export const leftBattle = (loss: number): BattleResult => ({
  win: false, trophies: -loss, coins: 0, wood: 0, gems: 0, streak: 0, mvp: null, cards: {}, tasks: {},
});

/** Pays out (or takes) a battle's result, once: the open battle is gone with it, in the same save. */
export function settleBattle(result: BattleResult): BattleResult {
  const { trophies, setTrophies, setRecentResults, setBattlesPlayed, setWinStreak, setRecord, setOpenBattle } = usePlayer.getState();
  const after = Math.max(0, trophies + result.trophies);
  setOpenBattle(null);
  setTrophies(after);
  setRecentResults((prev) => [...prev.slice(-9), result.win ? 'win' : 'loss']);
  setBattlesPlayed((n) => n + 1);
  setWinStreak(result.streak);
  setRecord((r) => addBattle(r, result));
  countPlayTime();
  useWallet.getState().earn({ coins: result.coins, wood: result.wood, gems: result.gems });
  useHeroes.getState().setPendingCards((prev) => mergeCards(prev, result.cards));
  const { bumpTask } = useQuests.getState();
  for (const [kind, n] of Object.entries(result.tasks)) bumpTask(kind as TaskKind, n);
  return { ...result, trophies: after - trophies };
}

const count = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);

/** The open battle of a save, or null. */
export function readOpenBattle(saved: unknown): OpenBattle | null {
  if (!saved || typeof saved !== 'object') return null;
  const { loss, result: r } = saved as Partial<OpenBattle>;
  const open: OpenBattle = { loss: count(loss, 100) };
  if (r && typeof r === 'object' && typeof r.win === 'boolean') {
    open.result = {
      win: r.win,
      trophies: r.win ? count(r.trophies, 1000) : -count(-(r.trophies ?? 0), 100),
      coins: count(r.coins, 100000), wood: count(r.wood, 100000), gems: count(r.gems, 1000), streak: count(r.streak, 100000),
      mvp: ALL_HERO_IDS.find((id) => id === r.mvp) ?? null,
      cards: readPendingCards(r.cards),
      tasks: r.tasks && typeof r.tasks === 'object' ? r.tasks : {},
    };
  }
  return open;
}

/** At the game's start: settles the battle the game was closed in. Null when there was none. */
export function settleClosedBattle(): BattleResult | null {
  const open = usePlayer.getState().openBattle;
  return open && settleBattle(open.result ?? leftBattle(open.loss));
}
