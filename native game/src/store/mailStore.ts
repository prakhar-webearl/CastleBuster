import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { apiLog } from '../api/apiLog';
import { ApiError } from '../api/client';
import { claimGift, fetchState, sendRead } from '../api/mailApi';
import { API_URL } from '../api/serverUrl';
import { ServerMail } from '../api/types';
import { APP_VERSION } from './configStore';
import { followDaily, readAmounts, reportDaily } from './dailyReward';
import { useQuests } from './questStore';
import { useWallet, Wallet } from './walletStore';

/** (older versions kept the welcome message here; now it is in the save) */
const OLD_WELCOME_KEY = 'ironfort_mail_welcome_read_v1';
const MAILS_KEY = `ironfort_mails_v1:${API_URL}`;
/** The app's own first message. */
export const WELCOME_ID = 'welcome';
/** Ids kept in the save: far more than the server sends at once. */
const KEEP_IDS = 200;

export interface MailMarks {
  read: string[];
  /** Gifts that are in the wallet. */
  claimed: string[];
}

interface MailStore extends MailMarks {
  /** The server's messages, newest first; also the last list from an earlier start. */
  mails: ServerMail[];
  /** Gifts being asked for right now. */
  claiming: string[];
  /** Puts back what the save knows. */
  loadMarks: (saved: Partial<MailMarks> | undefined) => void;
  load: () => Promise<void>;
  /** Asks the server for the list. False when it did not answer: the old one stays. */
  refresh: () => Promise<boolean>;
  markRead: (id: string) => void;
  /** What the gift gave; 'ended' = too late, 'offline' = no answer (it is not lost), null = nothing to do. */
  claim: (id: string) => Promise<Wallet | 'ended' | 'offline' | null>;
}

const add = (list: string[], ids: string[]) => {
  const fresh = ids.filter((id) => !list.includes(id));
  return fresh.length ? [...list, ...fresh].slice(-KEEP_IDS) : list;
};
const readIds = (ids: unknown): string[] => (Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : []);

/** A gift the player can still take. (One the server gave but the phone never got counts too.) */
export const hasGift = (m: ServerMail, claimed: string[]) => !!m.reward && !claimed.includes(m.id) && (!m.ended || m.claimed);
/** Messages to show: not the ended ones, unless their gift is still owed. */
export const shownMails = (mails: ServerMail[], claimed: string[]) => mails.filter((m) => !m.ended || hasGift(m, claimed));
export const isUnread = (m: ServerMail, { read, claimed }: MailMarks) => (m.reward ? hasGift(m, claimed) : !m.read && !read.includes(m.id));

let busy = false;

/** Mailbox: the server's messages and gifts (the daily reward is in dailyReward.ts). */
export const useMail = create<MailStore>()((set, get) => {
  const keep = (mails: ServerMail[]) => {
    set({ mails });
    AsyncStorage.setItem(MAILS_KEY, JSON.stringify(mails)).catch(() => {});
  };
  return {
    mails: [],
    read: [],
    claimed: [],
    claiming: [],
    loadMarks: (saved) => set((m) => ({ read: add(m.read, readIds(saved?.read)), claimed: add(m.claimed, readIds(saved?.claimed)) })),
    load: async () => {
      try {
        if (await AsyncStorage.getItem(OLD_WELCOME_KEY)) get().markRead(WELCOME_ID);
        const mails = JSON.parse((await AsyncStorage.getItem(MAILS_KEY)) ?? '[]');
        if (Array.isArray(mails)) set({ mails });
      } catch {
        // the server sends the list again
      }
    },
    refresh: async () => {
      if (busy) return false;
      busy = true;
      let ok = false;
      try {
        await reportDaily();
        const { lastDailyClaimAt } = useQuests.getState();
        const state = await fetchState(APP_VERSION);
        followDaily(state.daily, lastDailyClaimAt);
        keep(state.mails);
        ok = true;
        // read without internet: told now
        const { read } = get();
        const untold = state.mails.filter((m) => !m.read && read.includes(m.id)).map((m) => m.id);
        if (untold.length) await sendRead(APP_VERSION, untold);
      } catch (err) {
        apiLog('mailbox: tried again later', err);
      }
      busy = false;
      return ok;
    },
    markRead: (id) => {
      if (get().read.includes(id)) return;
      set((m) => ({ read: add(m.read, [id]) }));
      // (no answer: refresh tells it later)
      if (get().mails.some((m) => m.id === id)) sendRead(APP_VERSION, [id]).catch(() => {});
    },
    claim: async (id) => {
      if (get().claiming.includes(id) || get().claimed.includes(id)) return null;
      set((m) => ({ claiming: [...m.claiming, id] }));
      try {
        const reward = readAmounts((await claimGift(APP_VERSION, id)).reward);
        // together, so one save holds both: never paid twice, never lost
        useWallet.getState().earn(reward);
        set((m) => ({ claimed: add(m.claimed, [id]), read: add(m.read, [id]) }));
        apiLog(`gift ${id} is in the wallet`, reward);
        return reward;
      } catch (err) {
        apiLog(`gift ${id} not taken`, err);
        const gone = err instanceof ApiError && ['ENDED', 'NOT_FOUND', 'BAD_REQUEST'].includes(err.code);
        if (gone) keep(get().mails.filter((m) => m.id !== id));
        return gone ? 'ended' : 'offline';
      } finally {
        set((m) => ({ claiming: m.claiming.filter((x) => x !== id) }));
      }
    },
  };
});
