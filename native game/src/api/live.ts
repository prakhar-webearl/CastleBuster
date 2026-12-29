import AsyncStorage from '@react-native-async-storage/async-storage';
import { io } from 'socket.io-client';
import { apiLog } from './apiLog';
import { TOKEN_KEY } from './playerApi';
import { API_URL } from './serverUrl';

/** 'mail' = mailbox, 'content' = poster, notices, hero numbers, daily reward. */
export type LiveNews = 'mail' | 'content';

const LIVE_URL = API_URL.replace(/\/api\/ironfort$/, '/ironfort');
/** A sleeping server on the free plan needs about a minute to wake up. */
const WAKE_UP_MS = 70_000;
/** The server did not know the player: the usual calls get a new token meanwhile. */
const REFUSED_AGAIN_MS = 60_000;
/** News for everyone: the phones ask at slightly different moments, not all at once. */
const SPREAD_MS = 3000;

/**
 * The open line to the server. It only tells WHAT is new; the data itself comes from the usual API.
 * Without it (no internet, server down) nothing breaks: the game asks at its usual moments.
 */
export function openLive(onNews: (what: LiveNews) => void, onConnect: () => void) {
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const later = (ms: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  };
  let on = false;
  const socket = io(LIVE_URL, {
    autoConnect: false,
    transports: ['websocket'],
    timeout: WAKE_UP_MS,
    reconnectionDelay: 3000,
    reconnectionDelayMax: 60_000,
    auth: (give) => {
      AsyncStorage.getItem(TOKEN_KEY).catch(() => null).then((token) => give({ token }));
    },
  });
  socket.on('connect', () => {
    apiLog('LIVE on');
    onConnect();
  });
  socket.on('disconnect', (why) => apiLog(`LIVE off: ${why}`));
  socket.on('connect_error', (err) => {
    apiLog(`LIVE not connected: ${err.message}`);
    // (no internet: it tries again by itself. Refused by the server: it does not)
    if (!socket.active) later(REFUSED_AGAIN_MS, () => on && socket.connect());
  });
  socket.on('changed', ({ what, all }: { what: LiveNews; all: boolean }) => {
    apiLog(`LIVE ${what} changed`);
    later(all ? Math.random() * SPREAD_MS : 0, () => onNews(what));
  });
  return {
    start: () => {
      on = true;
      socket.connect();
    },
    stop: () => {
      on = false;
      timers.forEach(clearTimeout);
      timers.clear();
      socket.disconnect();
    },
  };
}
