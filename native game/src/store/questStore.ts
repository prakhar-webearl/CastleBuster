import { BUILDER_LEVELS } from '../features/castle/arenaBuilders';
import { create } from 'zustand';
import { getArenaForTrophies, MADMAX_UNLOCK_TROPHIES } from '../features/arenas/arenaRules';
import { castleJobsLeft, rigJobsLeft } from '../features/castle/jobsLeft';
import {
  bumpDailyTasks,
  bumpWeeklyQuests,
  DailyTasksState,
  EMPTY_DAILY_TASKS,
  QuestContext,
  TaskKind,
} from '../features/economy/dailyTasks';
import { EMPTY_HISTORY, QuestHistory, recordDay, recordWeek } from '../features/economy/questHistory';
import { BATTLE_POWERS_ON } from '../features/economy/gemShop';
import { cardsStillNeeded } from '../features/units/heroCards';
import unitsConfig from '../features/units/unitsConfig.json';
import { ALL_HERO_IDS, getHeroWorld } from '../features/units/unitsRules';
import type { DailyClaim } from './dailyReward';
import { useCastle } from './castleStore';
import { useHeroes } from './heroStore';
import { usePlayer } from './playerStore';
import { Setter, setter } from './setter';
import { useWallet } from './walletStore';

interface QuestStore {
  /** Empty until the save is loaded, then the day's list (its star from trophies). */
  dailyTasks: DailyTasksState;
  weeklyQuests: DailyTasksState;
  /** The lists before them (a list goes in by itself when the next one comes). */
  questHistory: QuestHistory;
  /** Trophy Road rewards and hero cards already taken. */
  claimedRewardIds: string[];
  /** When the daily reward was last taken (0 = never). */
  lastDailyClaimAt: number;
  /** A daily reward the server may not know about yet. */
  dailyClaim: DailyClaim | null;
  /** The Mad Max welcome bonus is paid once. */
  madMaxBonusClaimed: boolean;
  setDailyTasks: Setter<DailyTasksState>;
  setWeeklyQuests: Setter<DailyTasksState>;
  setQuestHistory: Setter<QuestHistory>;
  setClaimedRewardIds: Setter<string[]>;
  setLastDailyClaimAt: Setter<number>;
  setDailyClaim: Setter<DailyClaim | null>;
  setMadMaxBonusClaimed: Setter<boolean>;
  /** Adds quest progress (a new day's list comes in by itself). */
  bumpTask: (kind: TaskKind, amount?: number) => void;
}

/** Fewer battles than this do not say how well someone plays. */
const WIN_RATE_FROM = 4;

/** What the player can do and how they play: their quests are made from it. */
export function questCtx(): QuestContext {
  const { trophies, recentResults, battlesPlayed } = usePlayer.getState();
  const { playerCastle, warRigBoxes, builderLevel } = useCastle.getState();
  const { powerInv } = useWallet.getState();
  const { ownedUnits, pendingCards } = useHeroes.getState();
  const maxLevel = unitsConfig.maxLevel ?? 5;
  const madMaxOpen = trophies >= MADMAX_UNLOCK_TROPHIES;
  return {
    trophies,
    hasPowers: BATTLE_POWERS_ON && powerInv.shield + powerInv.bomb > 0,
    madMaxOpen,
    castleJobs: castleJobsLeft(playerCastle, getArenaForTrophies(trophies, 'castle').id),
    rigJobs: rigJobsLeft(warRigBoxes, getArenaForTrophies(trophies, 'madmax').id),
    // a builder who needs half the time gets as much done as two
    builders: Math.round(1 / (1 - BUILDER_LEVELS[builderLevel - 1].cut)),
    battles: battlesPlayed,
    pace: useQuests.getState().dailyTasks.pace,
    winRate: recentResults.length < WIN_RATE_FROM ? undefined : recentResults.filter((r) => r === 'win').length / recentResults.length,
    // (owned heroes only)
    upgradesLeft: ALL_HERO_IDS
      .filter((id) => madMaxOpen || getHeroWorld(id) === 'castle')
      .reduce((n, id) => n + maxLevel - (ownedUnits.find((u) => u.defId === id)?.level ?? maxLevel), 0),
    cardsLeft: ownedUnits.some((u) => cardsStillNeeded(u) > 0) || Object.keys(pendingCards).length > 0,
  };
}

type Lists = Pick<QuestStore, 'dailyTasks' | 'weeklyQuests'>;
/** New lists for the store: one that is over goes into the history. */
function nextLists(q: QuestStore, next: Partial<Lists>): Partial<QuestStore> {
  const { trophies } = usePlayer.getState();
  let questHistory = q.questHistory;
  if (next.dailyTasks && next.dailyTasks.day !== q.dailyTasks.day) questHistory = recordDay(questHistory, q.dailyTasks, trophies);
  if (next.weeklyQuests && next.weeklyQuests.day !== q.weeklyQuests.day) questHistory = recordWeek(questHistory, q.weeklyQuests, trophies);
  return { ...next, questHistory };
}
const listSetter = (set: (change: (q: QuestStore) => QuestStore | Partial<QuestStore>) => void, key: keyof Lists): Setter<DailyTasksState> =>
  (next) => set((q) => {
    const list = typeof next === 'function' ? next(q[key]) : next;
    return list === q[key] ? q : nextLists(q, { [key]: list });
  });

/** Quests and the rewards already taken. */
export const useQuests = create<QuestStore>()((set) => ({
  dailyTasks: EMPTY_DAILY_TASKS,
  weeklyQuests: EMPTY_DAILY_TASKS,
  questHistory: EMPTY_HISTORY,
  claimedRewardIds: [],
  lastDailyClaimAt: 0,
  dailyClaim: null,
  madMaxBonusClaimed: false,
  setDailyTasks: listSetter(set, 'dailyTasks'),
  setWeeklyQuests: listSetter(set, 'weeklyQuests'),
  setQuestHistory: setter(set, 'questHistory'),
  setClaimedRewardIds: setter(set, 'claimedRewardIds'),
  setLastDailyClaimAt: setter(set, 'lastDailyClaimAt'),
  setDailyClaim: setter(set, 'dailyClaim'),
  setMadMaxBonusClaimed: setter(set, 'madMaxBonusClaimed'),
  bumpTask: (kind, amount = 1) => {
    if (amount <= 0) return;
    const ctx = questCtx();
    set((q) => nextLists(q, {
      dailyTasks: bumpDailyTasks(q.dailyTasks, kind, amount, ctx),
      weeklyQuests: bumpWeeklyQuests(q.weeklyQuests, kind, amount, ctx),
    }));
  },
}));
