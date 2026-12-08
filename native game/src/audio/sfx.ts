import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

/**
 * Central sound-effect manager for Ironfort.
 *
 * Every effect is a preloaded WAV in `assets/audio/`, synthesised by
 * `scripts/generate_sfx.py` (no third-party samples): mono 44.1 kHz,
 * loudness-matched per group. Each hero family has its own launch and impact
 * sound, block breaks follow the block material, and UI / stingers share one
 * consistent style. Playback goes through expo-audio with a tiny voice pool per
 * sound so rapid repeats overlap instead of cutting each other off.
 */
export type SfxName =
  // UI
  | 'startup'
  | 'tap'
  | 'back'
  | 'select'
  | 'coin'
  | 'gem'
  | 'unlock'
  | 'claim'
  // Match flow
  | 'turn'
  | 'round_start'
  | 'match_start'
  | 'aim'
  | 'victory'
  | 'defeat'
  // Gadgets / pickups
  | 'shield'
  | 'gadget'
  | 'portal'
  // Hero launches
  | 'shot_cannon'
  | 'shot_bomb'
  | 'shot_arrow'
  | 'shot_magic'
  | 'shot_frost'
  | 'shot_fire'
  | 'shot_energy'
  | 'shot_throw'
  // Impacts
  | 'hit_explosion'
  | 'hit_ground'
  | 'hit_magic'
  | 'hit_frost'
  | 'hit_fire'
  | 'hit_energy'
  | 'hit_arrow'
  // Destruction
  | 'crack_wood'
  | 'crack_stone'
  | 'crack_metal'
  | 'crew_down'
  // Vehicle
  | 'engine_rev';

const SOURCES: Record<SfxName, number> = {
  startup: require('../../assets/audio/startup.wav'),
  tap: require('../../assets/audio/tap.wav'),
  back: require('../../assets/audio/back.wav'),
  select: require('../../assets/audio/select.wav'),
  coin: require('../../assets/audio/coin.wav'),
  gem: require('../../assets/audio/gem.wav'),
  unlock: require('../../assets/audio/unlock.wav'),
  claim: require('../../assets/audio/claim.wav'),
  turn: require('../../assets/audio/turn.wav'),
  round_start: require('../../assets/audio/round_start.wav'),
  match_start: require('../../assets/audio/match_start.wav'),
  aim: require('../../assets/audio/aim.wav'),
  victory: require('../../assets/audio/victory.wav'),
  defeat: require('../../assets/audio/defeat.wav'),
  shield: require('../../assets/audio/shield.wav'),
  gadget: require('../../assets/audio/gadget.wav'),
  portal: require('../../assets/audio/portal.wav'),
  shot_cannon: require('../../assets/audio/shot_cannon.wav'),
  shot_bomb: require('../../assets/audio/shot_bomb.wav'),
  shot_arrow: require('../../assets/audio/shot_arrow.wav'),
  shot_magic: require('../../assets/audio/shot_magic.wav'),
  shot_frost: require('../../assets/audio/shot_frost.wav'),
  shot_fire: require('../../assets/audio/shot_fire.wav'),
  shot_energy: require('../../assets/audio/shot_energy.wav'),
  shot_throw: require('../../assets/audio/shot_throw.wav'),
  hit_explosion: require('../../assets/audio/hit_explosion.wav'),
  hit_ground: require('../../assets/audio/hit_ground.wav'),
  hit_magic: require('../../assets/audio/hit_magic.wav'),
  hit_frost: require('../../assets/audio/hit_frost.wav'),
  hit_fire: require('../../assets/audio/hit_fire.wav'),
  hit_energy: require('../../assets/audio/hit_energy.wav'),
  hit_arrow: require('../../assets/audio/hit_arrow.wav'),
  crack_wood: require('../../assets/audio/crack_wood.wav'),
  crack_stone: require('../../assets/audio/crack_stone.wav'),
  crack_metal: require('../../assets/audio/crack_metal.wav'),
  crew_down: require('../../assets/audio/crew_down.wav'),
  engine_rev: require('../../assets/audio/engine_rev.wav'),
};

/**
 * Per-sound mix level. Files are already loudness-matched by group, so these
 * only nudge the balance: UI sits under battle, impacts lead.
 */
const VOLUME: Partial<Record<SfxName, number>> = {
  tap: 0.75,
  back: 0.75,
  select: 0.8,
  aim: 0.6,
  coin: 0.9,
  gem: 0.9,
  turn: 0.85,
  hit_ground: 0.8,
  crack_wood: 0.85,
  crack_stone: 0.85,
  crack_metal: 0.8,
  engine_rev: 0.8,
};

/** Minimum gap between two plays of the same sound, in ms. */
const MIN_GAP: Partial<Record<SfxName, number>> = {
  tap: 30,
  select: 45,
  hit_arrow: 35,
  hit_explosion: 60,
  hit_ground: 60,
  hit_magic: 60,
  hit_frost: 60,
  hit_fire: 60,
  hit_energy: 60,
  crack_wood: 70,
  crack_stone: 70,
  crack_metal: 70,
  crew_down: 120,
  coin: 60,
  gem: 60,
};

const MUTE_STORAGE_KEY = 'ironfort_sfx_muted_v1';

let muted = false;
let initialized = false;
let lastAnyAt = 0;
const lastPlayedAt: Partial<Record<SfxName, number>> = {};

/**
 * Android can only keep a limited number of audio tracks alive per app (about
 * 32, shared with the music and engine players). One player per sound blew
 * past that and every new sound, button taps included, went silent. So only
 * the UI clicks keep dedicated players (they must fire instantly); every other
 * sound borrows a voice from a small shared pool and swaps its source in.
 */
const DEDICATED: Partial<Record<SfxName, number>> = { tap: 2, select: 1, back: 1 };
const SHARED_VOICES = 8;

const dedicatedPools: Partial<Record<SfxName, AudioPlayer[]>> = {};
const dedicatedCursor: Partial<Record<SfxName, number>> = {};

interface Voice {
  player: AudioPlayer;
  loaded: SfxName | null;
  startedAt: number;
}
const shared: Voice[] = [];

function makePlayer(source: number | null): AudioPlayer | null {
  try {
    return createAudioPlayer(source);
  } catch {
    // Sound is a nice-to-have: never let audio setup break the game.
    return null;
  }
}

function getDedicatedPool(name: SfxName): AudioPlayer[] {
  const existing = dedicatedPools[name];
  if (existing) return existing;
  const players: AudioPlayer[] = [];
  for (let i = 0; i < (DEDICATED[name] ?? 1); i++) {
    const p = makePlayer(SOURCES[name]);
    if (!p) continue;
    try {
      p.volume = VOLUME[name] ?? 1;
    } catch {
      // Ignore.
    }
    players.push(p);
  }
  dedicatedPools[name] = players;
  return players;
}

function ensureShared(): void {
  while (shared.length < SHARED_VOICES) {
    const p = makePlayer(null);
    if (!p) return;
    shared.push({ player: p, loaded: null, startedAt: 0 });
  }
}

/** Plays from the start, rewinding first if the voice was used before. */
function playFromStart(player: AudioPlayer): void {
  let needsRewind = false;
  try {
    needsRewind = player.playing || (player.currentTime ?? 0) > 0.01;
  } catch {
    needsRewind = true;
  }
  const start = () => {
    try {
      player.play();
    } catch {
      // Player may still be loading on the very first call; skip it.
    }
  };
  if (!needsRewind) {
    start();
    return;
  }
  try {
    const seek = player.seekTo(0);
    if (seek && typeof seek.then === 'function') {
      seek.then(start, start);
      return;
    }
  } catch {
    // Ignore: seeking is best-effort.
  }
  start();
}

function playShared(name: SfxName, now: number): void {
  ensureShared();
  if (shared.length === 0) return;
  const isBusy = (v: Voice) => {
    try {
      return v.player.playing;
    } catch {
      return false;
    }
  };
  // 1) An idle voice that already holds this sound: no reload needed.
  let voice = shared.find((v) => v.loaded === name && !isBusy(v));
  let reuse = !!voice;
  // 2) Otherwise any idle voice, else the one that started longest ago.
  if (!voice) voice = shared.find((v) => !isBusy(v));
  if (!voice) voice = shared.reduce((a, b) => (a.startedAt <= b.startedAt ? a : b));
  voice.startedAt = now;
  try {
    voice.player.volume = VOLUME[name] ?? 1;
  } catch {
    // Ignore.
  }
  if (reuse) {
    playFromStart(voice.player);
    return;
  }
  try {
    voice.player.replace(SOURCES[name]);
    voice.loaded = name;
    voice.player.play();
  } catch {
    voice.loaded = null;
  }
}

/** Configures the audio session and warms the players. Safe to call twice. */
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

  for (const name of Object.keys(DEDICATED) as SfxName[]) getDedicatedPool(name);
  ensureShared();
  getEnginePlayer();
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

  if (DEDICATED[name]) {
    const pool = getDedicatedPool(name);
    if (pool.length === 0) return;
    const cursor = dedicatedCursor[name] ?? 0;
    dedicatedCursor[name] = cursor + 1;
    playFromStart(pool[cursor % pool.length]);
    return;
  }
  playShared(name, now);
}

// ---------------------------------------------------------------------------
// Vehicle engine loop: plays while a war rig / castle drives, fades out on stop.
// ---------------------------------------------------------------------------
const ENGINE_SOURCE = require('../../assets/audio/engine_loop.wav');
const ENGINE_VOLUME = 0.7;
let enginePlayer: AudioPlayer | null = null;
let engineRunning = false;
let engineFade: ReturnType<typeof setInterval> | null = null;

function getEnginePlayer(): AudioPlayer | null {
  if (enginePlayer) return enginePlayer;
  try {
    const p = createAudioPlayer(ENGINE_SOURCE);
    p.loop = true;
    p.volume = 0;
    enginePlayer = p;
  } catch {
    enginePlayer = null;
  }
  return enginePlayer;
}

function fadeEngineTo(target: number, ms: number, onDone?: () => void): void {
  const p = enginePlayer;
  if (!p) return;
  if (engineFade) clearInterval(engineFade);
  const steps = Math.max(1, Math.round(ms / 30));
  let start = 0;
  try {
    start = p.volume;
  } catch {
    start = 0;
  }
  let i = 0;
  engineFade = setInterval(() => {
    i++;
    const v = start + (target - start) * (i / steps);
    try {
      p.volume = Math.max(0, Math.min(1, v));
    } catch {
      // Ignore.
    }
    if (i >= steps) {
      if (engineFade) clearInterval(engineFade);
      engineFade = null;
      onDone?.();
    }
  }, 30);
}

/** Start (or keep) the engine rumble. `intensity` 0..1 scales its volume. */
export function startEngineLoop(intensity = 1): void {
  if (muted) return;
  const p = getEnginePlayer();
  if (!p) return;
  const level = Math.max(0.3, Math.min(1, intensity));
  const target = ENGINE_VOLUME * (0.65 + 0.35 * level);
  if (!engineRunning) {
    engineRunning = true;
    playSfx('engine_rev');
    try {
      p.volume = 0;
      p.loop = true;
      p.play();
    } catch {
      // Ignore: player may still be loading.
    }
  }
  // Higher revs while driving flat out; pitch follows the rate on purpose.
  try {
    p.shouldCorrectPitch = false;
    p.setPlaybackRate(0.9 + 0.25 * level);
  } catch {
    // Ignore: rate control is optional.
  }
  fadeEngineTo(target, 140);
}

/** Fade the engine rumble out and pause it. */
export function stopEngineLoop(): void {
  if (!engineRunning || !enginePlayer) return;
  engineRunning = false;
  const p = enginePlayer;
  fadeEngineTo(0, 220, () => {
    if (engineRunning) return;
    try {
      p.pause();
    } catch {
      // Ignore.
    }
  });
}

export function setSfxMuted(value: boolean): void {
  muted = !!value;
  if (muted) stopEngineLoop();
  AsyncStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0').catch(() => {});
}

export function isSfxMuted(): boolean {
  return muted;
}
