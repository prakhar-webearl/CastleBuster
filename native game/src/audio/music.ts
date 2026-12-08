import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

/**
 * Home-screen background music.
 *
 * One looping track (`assets/audio/menu_theme.mp3`, CC0 "Epic March Loop" by
 * Eldritch Grim, converted to 128 kbps) owned by a single long-lived player, so
 * switching between the menu and other screens never restarts the track from
 * scratch unless it was actually stopped.
 */
const TRACK = require('../../assets/audio/menu_theme.mp3');

/** Menu music sits well under the UI taps, so it stays quiet on phone speakers. */
const MUSIC_VOLUME = 0.28;
const MUSIC_STORAGE_KEY = 'ironfort_music_enabled_v1';

let player: AudioPlayer | null = null;
let wanted = false;
let enabled = true;
let initialized = false;
let preferenceChanged = false;

function getPlayer(): AudioPlayer | null {
  if (player) return player;
  try {
    const created = createAudioPlayer(TRACK);
    created.loop = true;
    created.volume = MUSIC_VOLUME;
    player = created;
    return created;
  } catch {
    // Music is a nice-to-have: never let it break navigation.
    return null;
  }
}

function playIfAllowed(): void {
  if (!wanted || !enabled || !initialized) return;
  const p = getPlayer();
  if (!p) return;
  try {
    p.volume = MUSIC_VOLUME;
    p.play();
  } catch {
    // Ignore: the player may still be loading on the first call.
  }
}

export async function initMusic(): Promise<void> {
  if (initialized) return;
  try {
    const storedPreference = (await AsyncStorage.getItem(MUSIC_STORAGE_KEY)) !== '0';
    if (!preferenceChanged) enabled = storedPreference;
  } catch {
    if (!preferenceChanged) enabled = true;
  }
  initialized = true;
  if (enabled) playIfAllowed();
}

export function isMusicEnabled(): boolean {
  return enabled;
}

export function setMusicEnabled(value: boolean): void {
  preferenceChanged = true;
  enabled = !!value;
  AsyncStorage.setItem(MUSIC_STORAGE_KEY, enabled ? '1' : '0').catch(() => {});
  if (enabled) {
    playIfAllowed();
    return;
  }
  if (!player) return;
  try {
    player.pause();
  } catch {
    // Ignore.
  }
}

/** True while the menu is on screen (and the splash has finished). */
export function setMenuMusicActive(active: boolean): void {
  if (active === wanted) {
    // Re-check the saved music preference when returning to the menu.
    if (active) playIfAllowed();
    return;
  }
  wanted = active;
  if (active) {
    playIfAllowed();
    return;
  }
  if (!player) return;
  try {
    player.pause();
  } catch {
    // Ignore.
  }
}
