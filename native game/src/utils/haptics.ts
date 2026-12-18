import AsyncStorage from '@react-native-async-storage/async-storage';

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
