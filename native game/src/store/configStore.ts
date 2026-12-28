import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import appJson from '../../app.json';
import { apiLog } from '../api/apiLog';
import { fetchConfig } from '../api/configApi';
import { ServerConfig, ServerNotice } from '../api/types';
import { applyHeroTuning } from '../features/units/heroTuning';
import { downloadPoster, savedPoster } from './posterFile';

export const APP_VERSION: string = appJson.expo.version;

const CONFIG_KEY = 'ironfort_server_config_v1';
const SEEN_KEY = 'ironfort_notices_seen_v1';
const SEEN_MAX = 100;

interface ConfigStore {
  /** The server's last answer, also from an earlier start (null = never had one). */
  config: ServerConfig | null;
  /** Splash picture for this start; null = the one inside the app. */
  posterUri: string | null;
  /** Notices already shown. Only 'info' ones are remembered after the game closes. */
  seenNotices: string[];
  load: () => Promise<void>;
  /** Asks the server. False when it did not answer: the last answer stays. */
  refresh: () => Promise<boolean>;
  markNoticeSeen: (notice: ServerNotice) => void;
}

/** Dates are checked on the phone too: the saved answer can be days old. */
const isLive = ({ startDate, endDate }: { startDate: string; endDate: string }, now = Date.now()) =>
  Date.parse(startDate) <= now && now <= Date.parse(endDate);

async function readJson<T>(key: string): Promise<T | null> {
  try {
    return JSON.parse((await AsyncStorage.getItem(key)) ?? 'null');
  } catch {
    return null;
  }
}

/** Content from the server: what the game shows, without a new version of the app. */
export const useConfig = create<ConfigStore>()((set, get) => ({
  config: null,
  posterUri: null,
  seenNotices: [],
  load: async () => {
    const [saved, seen] = await Promise.all([
      readJson<{ appVersion: string; config: ServerConfig }>(CONFIG_KEY),
      readJson<string[]>(SEEN_KEY),
    ]);
    if (Array.isArray(seen)) set({ seenNotices: seen });
    // after an app update the answer is asked for anew ("please update" may be in the old one)
    if (saved?.appVersion !== APP_VERSION || !Array.isArray(saved.config?.notices)) return;
    const { config } = saved;
    // (hero numbers that come in later count from the next start on)
    applyHeroTuning(config.heroes, config.heroUpgrade);
    set({ config, posterUri: config.poster && isLive(config.poster) ? savedPoster(config.poster.image) : null });
  },
  refresh: async () => {
    try {
      const answer = await fetchConfig(APP_VERSION, get().config?.version);
      if (!('unchanged' in answer)) {
        set({ config: answer });
        await AsyncStorage.setItem(CONFIG_KEY, JSON.stringify({ appVersion: APP_VERSION, config: answer }));
      }
    } catch (err) {
      apiLog('config: the saved one stays', err);
      return false;
    }
    // shown from the next start on; a failed download is tried again then
    const poster = get().config?.poster;
    if (poster) await downloadPoster(poster.image).catch((err) => apiLog('poster not downloaded', err));
    return true;
  },
  markNoticeSeen: (notice) => {
    const seenNotices = [...get().seenNotices, notice.id];
    set({ seenNotices });
    if (notice.type !== 'info') return;
    readJson<string[]>(SEEN_KEY).then((saved) =>
      AsyncStorage.setItem(SEEN_KEY, JSON.stringify([...(Array.isArray(saved) ? saved : []), notice.id].slice(-SEEN_MAX))).catch(() => {})
    );
  },
}));

/** The next notice to show, or null. */
export function nextNotice(): ServerNotice | null {
  const { config, seenNotices } = useConfig.getState();
  return config?.notices.find((n) => isLive(n) && !seenNotices.includes(n.id)) ?? null;
}
