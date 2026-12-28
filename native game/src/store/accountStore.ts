import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { API_URL } from '../api/serverUrl';

const CODE_KEY = `ironfort_account_code_v1:${API_URL}`;

interface AccountStore {
  /** Given by the server once, no other player has it; null = the server was never reached. */
  code: string | null;
  setCode: (code: string) => void;
  load: () => Promise<void>;
}

/** Who the player is on the server. */
export const useAccount = create<AccountStore>()((set, get) => ({
  code: null,
  setCode: (code) => {
    if (code === get().code) return;
    set({ code });
    AsyncStorage.setItem(CODE_KEY, code).catch(() => {});
  },
  load: async () => {
    try {
      const code = await AsyncStorage.getItem(CODE_KEY);
      if (code) set({ code });
    } catch {
      // the server tells it again
    }
  },
}));

/**
 * The ID players see: "Raj Kumar" -> "#rajkumar-7K2MQ9". The name part follows the name, the code
 * never changes. (The server builds it the same way: ironfortPlayerModel.js)
 */
export const accountId = (name: string, code: string) =>
  `#${name.replace(/[\s#]/g, '').toLowerCase() || 'player'}-${code}`;
