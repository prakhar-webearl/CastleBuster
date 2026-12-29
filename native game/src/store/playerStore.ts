import { create } from 'zustand';
import { GameMode } from '../features/arenas/arenaRules';
import { BattleRecord, EMPTY_RECORD } from '../features/battleRecord';
import { DEFAULT_PROFILE, PlayerProfile } from '../features/profile';
import type { OpenBattle } from './battleResult';
import { Setter, setter } from './setter';

interface PlayerStore {
  /** Name, picture, banner, shown heroes and badges. */
  profile: PlayerProfile;
  /** One count for both modes. */
  trophies: number;
  /** The most trophies they ever had (goes up by itself). */
  bestTrophies: number;
  gameMode: GameMode;
  /** The last 10 battles. */
  recentResults: ('win' | 'loss')[];
  /** Last enemy teams, so the same one does not come back right away. */
  recentEnemyTeams: string[];
  /** Every 5th battle is a boss. */
  battlesPlayed: number;
  winStreak: number;
  /** All battles so far, for the Profile page. */
  record: BattleRecord;
  /** The battle being played (null = none). */
  openBattle: OpenBattle | null;
  setProfile: Setter<PlayerProfile>;
  setTrophies: Setter<number>;
  setBestTrophies: Setter<number>;
  setGameMode: Setter<GameMode>;
  setRecentResults: Setter<('win' | 'loss')[]>;
  setRecentEnemyTeams: Setter<string[]>;
  setBattlesPlayed: Setter<number>;
  setWinStreak: Setter<number>;
  setRecord: Setter<BattleRecord>;
  setOpenBattle: Setter<OpenBattle | null>;
}

/** Who the player is and how far they are. */
export const usePlayer = create<PlayerStore>()((set) => ({
  profile: DEFAULT_PROFILE,
  trophies: 0,
  bestTrophies: 0,
  gameMode: 'castle',
  recentResults: [],
  recentEnemyTeams: [],
  battlesPlayed: 0,
  winStreak: 0,
  record: EMPTY_RECORD,
  openBattle: null,
  setProfile: setter(set, 'profile'),
  setTrophies: (next) =>
    set((p) => {
      const trophies = typeof next === 'function' ? next(p.trophies) : next;
      return trophies === p.trophies ? p : { trophies, bestTrophies: Math.max(p.bestTrophies, trophies) };
    }),
  setBestTrophies: setter(set, 'bestTrophies'),
  setGameMode: setter(set, 'gameMode'),
  setRecentResults: setter(set, 'recentResults'),
  setRecentEnemyTeams: setter(set, 'recentEnemyTeams'),
  setBattlesPlayed: setter(set, 'battlesPlayed'),
  setWinStreak: setter(set, 'winStreak'),
  setRecord: setter(set, 'record'),
  setOpenBattle: setter(set, 'openBattle'),
}));
