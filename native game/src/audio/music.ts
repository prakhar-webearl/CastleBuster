import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { isSfxMuted } from './sfx';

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

let player: AudioPlayer | null = null;
let wanted = false;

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
  if (!wanted || isSfxMuted()) return;
  const p = getPlayer();
  if (!p) return;
  try {
    p.volume = MUSIC_VOLUME;
    p.play();
  } catch {
    // Ignore: the player may still be loading on the first call.
  }
}

/** True while the menu is on screen (and the splash has finished). */
export function setMenuMusicActive(active: boolean): void {
  if (active === wanted) {
    // Still re-check mute: this is also how an unmute resumes the music.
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

/** Re-apply after the SFX mute toggle flips. */
export function refreshMenuMusic(): void {
  if (!wanted || isSfxMuted()) {
    if (player) {
      try {
        player.pause();
      } catch {
        // Ignore.
      }
    }
    return;
  }
  playIfAllowed();
}
