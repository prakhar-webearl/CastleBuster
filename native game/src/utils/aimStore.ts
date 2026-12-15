import { useSyncExternalStore } from 'react';

/**
 * Live aim numbers (angle, power). They change many times a second while the player drags, so
 * they live outside the app state: only the little aim badge redraws, not the whole battle screen.
 */
let aim = { angleDeg: 0, powerPct: 0 };
const listeners = new Set<() => void>();

export function setAim(angleDeg: number, powerPct: number): void {
  if (aim.angleDeg === angleDeg && aim.powerPct === powerPct) return;
  aim = { angleDeg, powerPct };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const useAim = () => useSyncExternalStore(subscribe, () => aim, () => aim);
