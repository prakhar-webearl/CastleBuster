import { AppState } from 'react-native';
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

export function profileBody(): ProfileBody {
  const { profile, trophies } = usePlayer.getState();
  const { name, avatar, banner, heroes, badges } = profile;
  return { name, avatar, banner, heroes: heroes.slice(0, 5), badges, trophies };
}

/** Mailbox and daily reward (opening the mailbox always asks, too). */
function mailSync(): () => Promise<void> {
  let lastOk = 0;
  return async () => {
    if (Date.now() - lastOk < MAIL_AGAIN_MS) return;
    if (await useMail.getState().refresh()) lastOk = Date.now();
  };
}

/** The server's content: poster, notices. */
function contentSync(): () => void {
  let busy = false;
  let lastOk = 0;
  return () => {
    if (busy || Date.now() - lastOk < ASK_AGAIN_MS) return;
    busy = true;
    useConfig.getState().refresh().then((ok) => {
      if (ok) lastOk = Date.now();
      busy = false;
    });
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
  // the whole game (castle, War Rig, heroes, coins, settings...) in one piece, so its parts always fit together
  const backup = keepSent({
    read: () => ({ save: { ...currentSave(), settings: useSettingsCopy.getState() }, progress: playerProgress() }),
    send: (body) => sendSave(APP_VERSION, body),
    watch: (changed) => {
      const stops = [onSaveChange(changed), useSettingsCopy.subscribe(changed)];
      return () => stops.forEach((stop) => stop());
    },
    waitMs: 8000,
  });
  const sendAll = () => {
    // one after the other: the first call ever also makes the player on the server
    profile.sendNow().then(() => {
      backup.sendNow();
      askMail();
    });
  };
  askContent();
  sendAll();
  // back in the game: try again. Leaving it: a change just made goes out before the phone pauses the game.
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') askContent();
    if (state === 'active' || state === 'background') sendAll();
  });
  return () => {
    sub.remove();
    profile.stop();
    backup.stop();
  };
}
