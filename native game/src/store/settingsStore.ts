import { create } from 'zustand';

/**
 * What is set on the Settings panel, for the backup on the server. A copy only: the sound,
 * music, vibration and settings modules keep (and save) their own switch.
 */
export interface SettingsCopy {
  sfx: boolean;
  music: boolean;
  haptics: boolean;
  performance: boolean;
  notifications: boolean;
}

export const useSettingsCopy = create<SettingsCopy>()(() => ({
  sfx: true,
  music: true,
  haptics: true,
  performance: false,
  notifications: true,
}));
