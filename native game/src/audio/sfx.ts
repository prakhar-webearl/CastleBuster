import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

/**
 * Central sound-effect manager for Ironfort.
 *
 * Every effect is a preloaded WAV in `assets/audio/`: mastered CC0 recordings
 * from Kenney's interface / impact / sci-fi / RPG / casino / jingle packs
 * (kenney.nl, CC0 1.0), trimmed, mono 44.1 kHz, RMS-matched so no sound jumps
 * out of the mix. Playback goes through expo-audio with a tiny voice pool per
 * sound so rapid repeats overlap instead of cutting each other off. UI taps and
 * battle events share this one path.
 */
export type SfxName =
  | 'startup'
  | 'tap'
  | 'back'
  | 'select'
  | 'coin'
  | 'gem'
  | 'unlock'
  | 'claim'
  | 'shot'
  | 'enemy_shot'
  | 'explosion'
  | 'crack'
  | 'shield'
  | 'gadget'
  | 'portal'
  | 'turn'
  | 'round_start'
  | 'match_start'
  | 'aim'
  | 'victory'
  | 'defeat';

const SOURCES: Record<SfxName, number> = {
  startup: require('../../assets/audio/startup.wav'),
  tap: require('../../assets/audio/tap.wav'),
  back: require('../../assets/audio/back.wav'),
  select: require('../../assets/audio/select.wav'),
  coin: require('../../assets/audio/coin.wav'),
  gem: require('../../assets/audio/gem.wav'),
  unlock: require('../../assets/audio/unlock.wav'),
  claim: require('../../assets/audio/claim.wav'),
  shot: require('../../assets/audio/shot.wav'),
  enemy_shot: require('../../assets/audio/enemy_shot.wav'),
  explosion: require('../../assets/audio/explosion.wav'),
  crack: require('../../assets/audio/crack.wav'),
  shield: require('../../assets/audio/shield.wav'),
  gadget: require('../../assets/audio/gadget.wav'),
  portal: require('../../assets/audio/portal.wav'),
  turn: require('../../assets/audio/turn.wav'),
  round_start: require('../../assets/audio/round_start.wav'),
  match_start: require('../../assets/audio/match_start.wav'),
  aim: require('../../assets/audio/aim.wav'),
  victory: require('../../assets/audio/victory.wav'),
  defeat: require('../../assets/audio/defeat.wav'),
};

/** How many simultaneous voices each sound may use. */
const VOICES: Record<SfxName, number> = {
  startup: 1,
  tap: 2,
  select: 2,
  shot: 2,
  enemy_shot: 2,
  crack: 2,
  explosion: 2,
  back: 1,
  coin: 1,
  gem: 1,
  unlock: 1,
  claim: 1,
  shield: 1,
  gadget: 1,
  portal: 1,
  turn: 1,
  round_start: 1,
  match_start: 1,
  aim: 2,
  victory: 1,
  defeat: 1,
};

const VOLUME: Partial<Record<SfxName, number>> = {
  startup: 0.85,
  tap: 0.9,
  back: 0.85,
  select: 0.9,
  coin: 0.85,
  gem: 0.85,
  unlock: 0.85,
  claim: 0.9,
  shield: 0.85,
  gadget: 0.85,
  portal: 0.85,
  turn: 0.8,
  round_start: 0.9,
  match_start: 0.9,
  explosion: 0.95,
  aim: 0.85,
  victory: 0.95,
  defeat: 0.95,
};

/** Minimum gap between two plays of the same sound, in ms. */
const MIN_GAP: Partial<Record<SfxName, number>> = {
  tap: 30,
  select: 45,
  shot: 40,
  enemy_shot: 40,
  crack: 45,
  explosion: 70,
  coin: 60,
  gem: 60,
};

const MUTE_STORAGE_KEY = 'ironfort_sfx_muted_v1';

let muted = false;
let initialized = false;
let lastAnyAt = 0;
const pools: Partial<Record<SfxName, AudioPlayer[]>> = {};
const poolCursor: Partial<Record<SfxName, number>> = {};
const lastPlayedAt: Partial<Record<SfxName, number>> = {};

function getPool(name: SfxName): AudioPlayer[] {
  const existing = pools[name];
  if (existing) return existing;
  const count = VOICES[name] ?? 1;
  const players: AudioPlayer[] = [];
  for (let i = 0; i < count; i++) {
    try {
      const player = createAudioPlayer(SOURCES[name]);
      player.volume = VOLUME[name] ?? 0.75;
      players.push(player);
    } catch {
      // Sound is a nice-to-have: never let audio setup break the game.
    }
  }
  pools[name] = players;
  return players;
}

/** Configures the audio session and warms the voice pools. Safe to call twice. */
export async function initAudio(): Promise<void> {
  if (initialized) return;
  initialized = true;

  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    });
  } catch {
    // Ignore: some platforms reject parts of the audio mode.
  }

  try {
    muted = (await AsyncStorage.getItem(MUTE_STORAGE_KEY)) === '1';
  } catch {
    muted = false;
  }

  for (const name of Object.keys(SOURCES) as SfxName[]) getPool(name);
}

export function playSfx(name: SfxName): void {
  if (muted) return;
  const now = Date.now();
  // A tap right after a louder, more specific sound is just noise.
  if (name === 'tap' && now - lastAnyAt < 40) return;
  const gap = MIN_GAP[name] ?? 30;
  const previous = lastPlayedAt[name];
  if (previous !== undefined && now - previous < gap) return;
  lastPlayedAt[name] = now;
  lastAnyAt = now;

  const pool = getPool(name);
  if (pool.length === 0) return;
  const cursor = poolCursor[name] ?? 0;
  poolCursor[name] = cursor + 1;
  const player = pool[cursor % pool.length];

  // Rewind before playing so a finished voice plays again instead of sitting at
  // the end of its buffer (which sounds like "no sound at all"). `currentTime`
  // is read-only on the web player, so use the documented seekTo() call.
  try {
    const seek = player.seekTo(0);
    if (seek && typeof seek.catch === 'function') seek.catch(() => {});
  } catch {
    // Ignore: seeking is best-effort.
  }
  try {
    player.play();
  } catch {
    // Player may still be loading on the very first call; skip it.
  }
}

export function setSfxMuted(value: boolean): void {
  muted = !!value;
  AsyncStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0').catch(() => {});
}

export function isSfxMuted(): boolean {
  return muted;
}
