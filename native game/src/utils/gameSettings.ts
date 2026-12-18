import AsyncStorage from '@react-native-async-storage/async-storage';

// Settings saved on the device (SFX, Music and Haptic keep their own keys).
//  - performance: battles draw a lighter picture so slow phones stay smooth
//  - notifications: whether the player wants reminders (kept for when the game sends any)
const KEY = 'ironfort_settings_v1';

export interface GameSettings {
  performance: boolean;
  notifications: boolean;
}
const DEFAULTS: GameSettings = { performance: false, notifications: true };
let current: GameSettings = { ...DEFAULTS };

export async function initGameSettings(): Promise<GameSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw);
      current = {
        performance: typeof v.performance === 'boolean' ? v.performance : DEFAULTS.performance,
        notifications: typeof v.notifications === 'boolean' ? v.notifications : DEFAULTS.notifications,
      };
    }
  } catch {
    // keep the defaults
  }
  return current;
}

export function getGameSettings(): GameSettings {
  return current;
}

export function setGameSetting<K extends keyof GameSettings>(key: K, value: GameSettings[K]): GameSettings {
  current = { ...current, [key]: value };
  AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(() => {});
  return current;
}
