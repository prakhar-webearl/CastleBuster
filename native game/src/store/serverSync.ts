import { AppState } from 'react-native';
import { LiveNews, openLive } from '../api/live';
import { sendProfile, sendSave } from '../api/playerApi';
import { ProfileBody } from '../api/types';
import { useAccount } from './accountStore';
import { APP_VERSION, useConfig } from './configStore';
import { keepSent } from './keepSent';
import { useMail } from './mailStore';
import { usePlayer } from './playerStore';
import { playerProgress } from './progress';
import { currentSave, onSaveChange } from './saveGame';
import { useSettingsCopy } from './settingsStore';

/** Coming back to the game asks for new content again, but not more often than this. */
const ASK_AGAIN_MS = 10 * 60 * 1000;
const MAIL_AGAIN_MS = 60 * 1000;
const LIVE_RETRY_MS = 3000;
const LIVE_TRIES = 4;

export function profileBody(): ProfileBody {
  const { profile, trophies } = usePlayer.getState();
  const { name, avatar, banner, heroes, badges } = profile;
  return { name, avatar, banner, heroes: heroes.slice(0, 5), badges, trophies };
}

/** The whole game (castle, War Rig, heroes, coins, settings...) in one piece, so its parts always fit together. */
export const backupBody = () => ({ save: { ...currentSave(), settings: useSettingsCopy.getState() }, progress: playerProgress() });

/** Mailbox and daily reward (opening the mailbox always asks, too). `now`: however short ago the last time was. */
function mailSync(): (now?: boolean) => Promise<boolean> {
  let lastOk = 0;
  return async (now) => {
    if (!now && Date.now() - lastOk < MAIL_AGAIN_MS) return true;
    const ok = await useMail.getState().refresh();
    if (ok) lastOk = Date.now();
    return ok;
  };
}

/** The server's content: poster, notices. */
function contentSync(): (now?: boolean) => Promise<boolean> {
  let busy = false;
  let lastOk = 0;
  return async (now) => {
    if (busy) return false;
    if (!now && Date.now() - lastOk < ASK_AGAIN_MS) return true;
    busy = true;
    const ok = await useConfig.getState().refresh();
    if (ok) lastOk = Date.now();
    busy = false;
    return ok;
  };
}

/**
 * Live news from the server: asks for what is new at once. In a battle it waits for the end, and
 * when the same thing is being asked for already (or that fails) it asks once more after it.
 */
function liveSync(ask: Record<LiveNews, (now: boolean) => Promise<boolean>>) {
  const waiting = new Set<LiveNews>();
  let retry: ReturnType<typeof setTimeout> | undefined;
  const run = (triesLeft = LIVE_TRIES) => {
    clearTimeout(retry);
    if (usePlayer.getState().openBattle) return;
    const asked = [...waiting];
    waiting.clear();
    asked.forEach(async (what) => {
      if (await ask[what](true)) return;
      waiting.add(what);
      clearTimeout(retry);
      if (triesLeft > 1) retry = setTimeout(() => run(triesLeft - 1), LIVE_RETRY_MS);
    });
  };
  const news = (...what: LiveNews[]) => {
    what.forEach((w) => waiting.add(w));
    run();
  };
  // (a connection that was away may have missed something)
  const line = openLive(news, () => news('mail', 'content'));
  const unwatch = usePlayer.subscribe((now, before) => {
    if (before.openBattle && !now.openBattle && waiting.size) run();
  });
  return {
    start: line.start,
    pause: () => {
      clearTimeout(retry);
      line.stop();
    },
    stop: () => {
      clearTimeout(retry);
      line.stop();
      unwatch();
    },
  };
}

/**
 * Talks to the server in the background, from the game's start until the returned function is
 * called. The game never waits for it, and without a server everything goes on as before.
 */
export function startServerSync(): () => void {
  const askContent = contentSync();
  const askMail = mailSync();
  const profile = keepSent({
    read: profileBody,
    send: async (body) => useAccount.getState().setCode((await sendProfile(APP_VERSION, body)).code),
    watch: (changed) =>
      usePlayer.subscribe((now, before) => {
        if (now.profile !== before.profile || now.trophies !== before.trophies) changed();
      }),
    waitMs: 2500,
  });
  const backup = keepSent({
    read: backupBody,
    send: (body) => sendSave(APP_VERSION, body),
    watch: (changed) => {
      const stops = [onSaveChange(changed), useSettingsCopy.subscribe(changed)];
      return () => stops.forEach((stop) => stop());
    },
    waitMs: 8000,
  });
  const live = liveSync({ mail: askMail, content: askContent });
  let open = true;
  const sendAll = () => {
    // one after the other: the first call ever also makes the player on the server
    profile.sendNow().then(() => {
      backup.sendNow();
      askMail();
      if (open) live.start(); // (now there is a player to connect as)
    });
  };
  askContent();
  sendAll();
  // back in the game: try again. Leaving it: a change just made goes out before the phone pauses the game.
  const sub = AppState.addEventListener('change', (state) => {
    // (nobody looks at a closed game: the line is cut, and opened again on the way back)
    if (state === 'background') {
      open = false;
      live.pause();
    }
    if (state === 'active') {
      open = true;
      askContent();
    }
    if (state === 'active' || state === 'background') sendAll();
  });
  return () => {
    sub.remove();
    open = false;
    live.stop();
    profile.stop();
    backup.stop();
  };
}
