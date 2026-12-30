import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { API_URL } from '../api/serverUrl';

export const CODE_KEY = `ironfort_account_code_v1:${API_URL}`;

export const LOGIN_KEY = `ironfort_login_v1:${API_URL}`;

interface AccountStore {
  /** The email (of their own or of Google) this player logs in with; null = a guest. */
  email: string | null;
  /** Google is connected. */
  google: boolean;
  /** Came to this phone with a login: the phone's own guest is another player. */
  byLogin: boolean;
  /** The server does not take their login any more: they have to type it again. */
  needLogin: boolean;
  setLogin: (login: { email: string; byLogin: boolean; google: boolean }) => void;
  /** Given by the server once, no other player has it; null = the server was never reached. */
  code: string | null;
  setCode: (code: string) => void;
  load: () => Promise<void>;
}

/** Who the player is on the server. */
export const useAccount = create<AccountStore>()((set, get) => ({
  email: null,
  google: false,
  byLogin: false,
  needLogin: false,
  setLogin: ({ email, byLogin, google }) => {
    set({ email, byLogin, google, needLogin: false });
    AsyncStorage.setItem(LOGIN_KEY, JSON.stringify({ email, byLogin, google })).catch(() => {});
  },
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
      const login = JSON.parse((await AsyncStorage.getItem(LOGIN_KEY)) || 'null');
      if (typeof login?.email === 'string') set({ email: login.email, byLogin: login.byLogin === true, google: login.google === true });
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
