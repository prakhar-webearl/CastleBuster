import { Platform, Vibration } from 'react-native';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WebToRNMessage } from '../types/game';

// Vibration on/off (Settings → Haptic). Saved on the device, like SFX and Music.
const KEY = 'ironfort_haptics_off';
let enabled = true;

export async function initHaptics(): Promise<boolean> {
  try {
    enabled = (await AsyncStorage.getItem(KEY)) !== '1';
  } catch {
    // keep the default
  }
  return enabled;
}

export function hapticsEnabled(): boolean {
  return enabled;
}

export function setHapticsEnabled(value: boolean): void {
  enabled = !!value;
  AsyncStorage.setItem(KEY, enabled ? '0' : '1').catch(() => {});
}

export type Buzz = 'tick' | 'shot' | 'hit' | 'bighit' | 'fight' | 'kill' | 'ko' | 'win' | 'loss' | 'reward' | 'coins';

// Android: expo-haptics plays at about a fifth of the motor's strength, too weak to feel in a
// noisy battle, so these go to the motor at the phone's normal strength instead.
// Pattern: wait, buzz, wait, buzz... (ms). A weaker buzz never cuts off a stronger one (level).
const BUZZES: Record<Buzz, { level: number; pattern: number[] }> = {
  tick: { level: 0, pattern: [0, 25] },
  coins: { level: 1, pattern: [0, 25, 35, 25, 35, 25, 35, 40] },
  shot: { level: 2, pattern: [0, 45] },
  hit: { level: 2, pattern: [0, 55] },
  bighit: { level: 3, pattern: [0, 100] },
  fight: { level: 3, pattern: [0, 50, 60, 90] },
  reward: { level: 3, pattern: [0, 40, 50, 40, 50, 90] },
  kill: { level: 4, pattern: [0, 70, 50, 70] },
  ko: { level: 5, pattern: [0, 100, 60, 150] },
  loss: { level: 6, pattern: [0, 250] },
  win: { level: 6, pattern: [0, 90, 70, 90, 70, 250] },
};
let busyLevel = 0;
let busyUntil = 0;

function buzzIos(kind: Buzz) {
  const { Light, Medium, Rigid, Heavy } = Haptics.ImpactFeedbackStyle;
  const hit = (style: Haptics.ImpactFeedbackStyle, ...at: number[]) =>
    at.forEach((ms) => setTimeout(() => Haptics.impactAsync(style).catch(() => {}), ms));
  const note = (type: Haptics.NotificationFeedbackType) => Haptics.notificationAsync(type).catch(() => {});
  if (kind === 'tick') hit(Light, 0);
  else if (kind === 'coins') hit(Light, 0, 60, 120, 180);
  else if (kind === 'shot' || kind === 'hit') hit(Medium, 0);
  else if (kind === 'bighit') hit(Heavy, 0);
  else if (kind === 'kill') hit(Rigid, 0, 110);
  else if (kind === 'ko') hit(Heavy, 0, 140);
  else if (kind === 'loss') note(Haptics.NotificationFeedbackType.Error);
  else if (kind === 'win') {
    note(Haptics.NotificationFeedbackType.Success);
    hit(Heavy, 320, 460);
  } else note(Haptics.NotificationFeedbackType.Success); // fight, reward
}

/** Shake the phone (does nothing when Haptic is off in Settings). */
export function buzz(kind: Buzz): void {
  if (!enabled) return;
  const { level, pattern } = BUZZES[kind];
  const now = Date.now();
  if (now < busyUntil && level < busyLevel) return;
  busyLevel = level;
  busyUntil = now + pattern.reduce((a, b) => a + b, 0);
  if (Platform.OS === 'ios') buzzIos(kind);
  else Vibration.vibrate(Platform.OS === 'web' ? pattern.slice(1) : pattern); // browsers start with the buzz, not the wait
}

/** Vibration for what just happened in the battle (real and practice). */
export function buzzForBattle(msg: WebToRNMessage): void {
  if (msg.type === 'HAPTIC') buzz(msg.kind);
  else if (msg.type === 'SHOT_FIRED') buzz('shot');
  else if (msg.type === 'IMPACT') buzz(msg.destroyedCount > 0 || msg.intensity > 0.6 ? 'bighit' : 'hit');
}
