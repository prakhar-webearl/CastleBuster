import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { apiLog } from '../api/apiLog';
import { ApiError } from '../api/client';
import { fetchRanking, sendProfile } from '../api/playerApi';
import { API_URL } from '../api/serverUrl';
import { RankingAnswer } from '../api/types';
import { APP_VERSION } from './configStore';
import { profileBody } from './serverSync';

const RANKING_KEY = `ironfort_ranking_v1:${API_URL}`;

interface RankingStore {
  /** The last list from the server, also from an earlier day; null = never got one. */
  ranking: RankingAnswer | null;
  /** 'old' = the server did not answer: `ranking` is what the phone still has. */
  state: 'loading' | 'fresh' | 'old';
  /** Asks the server for the list as it is now. */
  refresh: () => Promise<void>;
}

async function savedRanking(): Promise<RankingAnswer | null> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(RANKING_KEY)) ?? 'null');
    return Array.isArray(saved?.top) && saved.me ? saved : null;
  } catch {
    return null;
  }
}

let busy = false;

/** Real players by trophies (the ranking page). */
export const useRanking = create<RankingStore>()((set, get) => ({
  ranking: null,
  state: 'loading',
  refresh: async () => {
    if (busy) return;
    busy = true;
    set({ state: 'loading' });
    try {
      if (!get().ranking) {
        const saved = await savedRanking();
        if (saved) set({ ranking: saved });
      }
      // the trophies just won count already
      await sendProfile(APP_VERSION, profileBody()).catch((err) => {
        if (!(err instanceof ApiError && err.code === 'BAD_REQUEST')) throw err;
      });
      const ranking = await fetchRanking(APP_VERSION);
      set({ ranking, state: 'fresh' });
      AsyncStorage.setItem(RANKING_KEY, JSON.stringify(ranking)).catch(() => {});
    } catch (err) {
      apiLog('ranking: showing the saved list', err);
      set({ state: 'old' });
    }
    busy = false;
  },
}));
