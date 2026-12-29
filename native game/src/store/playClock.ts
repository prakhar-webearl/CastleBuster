import { AppState } from 'react-native';
import { usePlayer } from './playerStore';

/** When the time not counted yet began (null = the game is not open). */
let since: number | null = null;

/** Seconds played that are not in the record yet. */
export const uncountedSec = () => (since === null ? 0 : Math.max(0, Math.floor((performance.now() - since) / 1000)));

/** Puts the time played so far into the record (and so into the save). */
export function countPlayTime(): void {
  const sec = uncountedSec();
  if (since === null || !sec) return;
  since += sec * 1000;
  usePlayer.getState().setRecord((r) => ({ ...r, playSec: r.playSec + sec }));
}

/** Counts the time the game is open. Written down after each battle and on leaving the game, not every second. */
export function startPlayClock(): () => void {
  since = performance.now();
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'background') {
      countPlayTime();
      since = null;
    } else if (state === 'active' && since === null) since = performance.now();
  });
  return () => {
    sub.remove();
    countPlayTime();
    since = null;
  };
}
