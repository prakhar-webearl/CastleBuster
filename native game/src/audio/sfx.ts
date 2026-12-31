import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { AppState, Platform } from 'react-native';

/**
 * Central sound-effect manager for Ironfort.
 *
 * Every effect is a preloaded WAV in `assets/audio/`, synthesised by
 * `scripts/generate_sfx.py` (no third-party samples): mono, loudness-matched per
 * group and balanced for phone speakers. Every hero has its own launch sound and
 * the aim / impact sound of its weapon, walls follow their material, and UI /
 * stingers share one consistent style. Playback goes through expo-audio with a tiny voice pool per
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
  | 'victory'
  | 'defeat'
  // Gadgets / pickups
  | 'shield'
  | 'gadget'
  | 'portal'
  // Hero launches: one per hero, named after the hero's id
  | 'shot_amethyst_mage'
  | 'shot_archer'
  | 'shot_arctic_harpooner'
  | 'shot_chain_hooker'
  | 'shot_crome_prophet'
  | 'shot_crystal_breaker'
  | 'shot_crystal_miner'
  | 'shot_drill_miner'
  | 'shot_dune_stalker'
  | 'shot_forge_hammer'
  | 'shot_frost_brawler'
  | 'shot_frost_golem'
  | 'shot_frost_wastelander'
  | 'shot_goblin_bomber'
  | 'shot_ice_pickaxer'
  | 'shot_iron_ball'
  | 'shot_iron_bastion'
  | 'shot_lava_forged'
  | 'shot_magma_blaster'
  | 'shot_magnet_scavenger'
  | 'shot_molten_caster'
  | 'shot_plasma_gunner'
  | 'shot_pyro_drake'
  | 'shot_venomfin_reaver'
  | 'shot_kraken_corsair'
  | 'shot_lurefin_siren'
  | 'shot_scrap_cleaver'
  | 'shot_scrap_raider'
  | 'shot_sonic_striker'
  | 'shot_steam_juggernaut'
  | 'shot_wardrum_bruiser'
  | 'shot_cactus_gunslinger'
  | 'shot_harpy_warrior'
  | 'shot_lava_golem'
  | 'shot_mantis_blade'
  | 'shot_mummy_pharaoh'
  | 'shot_pumpkin_scarecrow'
  | 'shot_scorpion_queen'
  | 'shot_sea_queen'
  | 'shot_sea_witch'
  | 'shot_serpent_harpy'
  | 'shot_snail_warrior'
  | 'shot_wasteland_chief'
  | 'shot_water_keeper'
  | 'shot_wizard'
  // Aiming: the weapon gets ready
  | 'aim_blade'
  | 'aim_bow'
  | 'aim_chain'
  | 'aim_drill'
  | 'aim_drum'
  | 'aim_fire'
  | 'aim_frost'
  | 'aim_full'
  | 'aim_fuse'
  | 'aim_gun'
  | 'aim_heavy'
  | 'aim_magic'
  | 'aim_magnet'
  | 'aim_mirror'
  | 'aim_sand'
  | 'aim_sonic'
  | 'aim_steam'
  | 'aim_water'
  // Impacts, by weapon
  | 'hit_arrow'
  | 'hit_blade'
  | 'hit_bullet'
  | 'hit_chain'
  | 'hit_crystal'
  | 'hit_drill'
  | 'hit_drum'
  | 'hit_energy'
  | 'hit_explosion'
  | 'hit_fire'
  | 'hit_frost'
  | 'hit_ground'
  | 'hit_hammer'
  | 'hit_harpoon'
  | 'hit_iron'
  | 'hit_magic'
  | 'hit_magnet'
  | 'hit_molten'
  | 'hit_sand'
  | 'hit_sonic'
  | 'hit_tool'
  | 'hit_water'
  // The shot touches the wall, part of it falls out, the whole wall breaks, floors come down
  | 'wall_metal'
  | 'wall_stone'
  | 'wall_wood'
  | 'crumble_metal'
  | 'crumble_stone'
  | 'crumble_wood'
  | 'crack_metal'
  | 'crack_metal_2'
  | 'crack_stone'
  | 'crack_stone_2'
  | 'crack_wood'
  | 'crack_wood_2'
  | 'collapse'
  // A thrown object drops to the road after its hit
  | 'drop'
  | 'crew_hurt'
  | 'crew_down'
  // Water battles
  | 'splash'
  | 'plop'
  | 'boat_go'
  | 'boat_wave'
  // Vehicle
  | 'engine_rev'
  | 'gate_open_madmax';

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
  victory: require('../../assets/audio/victory.wav'),
  defeat: require('../../assets/audio/defeat.wav'),
  shield: require('../../assets/audio/shield.wav'),
  gadget: require('../../assets/audio/gadget.wav'),
  portal: require('../../assets/audio/portal.wav'),
  shot_amethyst_mage: require('../../assets/audio/shot_amethyst_mage.wav'),
  shot_archer: require('../../assets/audio/shot_archer.wav'),
  shot_arctic_harpooner: require('../../assets/audio/shot_arctic_harpooner.wav'),
  shot_chain_hooker: require('../../assets/audio/shot_chain_hooker.wav'),
  shot_crome_prophet: require('../../assets/audio/shot_crome_prophet.wav'),
  shot_crystal_breaker: require('../../assets/audio/shot_crystal_breaker.wav'),
  shot_crystal_miner: require('../../assets/audio/shot_crystal_miner.wav'),
  shot_drill_miner: require('../../assets/audio/shot_drill_miner.wav'),
  shot_dune_stalker: require('../../assets/audio/shot_dune_stalker.wav'),
  shot_forge_hammer: require('../../assets/audio/shot_forge_hammer.wav'),
  shot_frost_brawler: require('../../assets/audio/shot_frost_brawler.wav'),
  shot_frost_golem: require('../../assets/audio/shot_frost_golem.wav'),
  shot_frost_wastelander: require('../../assets/audio/shot_frost_wastelander.wav'),
  shot_goblin_bomber: require('../../assets/audio/shot_goblin_bomber.wav'),
  shot_ice_pickaxer: require('../../assets/audio/shot_ice_pickaxer.wav'),
  shot_iron_ball: require('../../assets/audio/shot_iron_ball.wav'),
  shot_iron_bastion: require('../../assets/audio/shot_iron_bastion.wav'),
  shot_lava_forged: require('../../assets/audio/shot_lava_forged.wav'),
  shot_magma_blaster: require('../../assets/audio/shot_magma_blaster.wav'),
  shot_magnet_scavenger: require('../../assets/audio/shot_magnet_scavenger.wav'),
  shot_molten_caster: require('../../assets/audio/shot_molten_caster.wav'),
  shot_plasma_gunner: require('../../assets/audio/shot_plasma_gunner.wav'),
  shot_pyro_drake: require('../../assets/audio/shot_pyro_drake.wav'),
  shot_venomfin_reaver: require('../../assets/audio/shot_water_keeper.wav'),
  shot_kraken_corsair: require('../../assets/audio/shot_goblin_bomber.wav'),
  shot_lurefin_siren: require('../../assets/audio/shot_water_keeper.wav'),
  shot_scrap_cleaver: require('../../assets/audio/shot_scrap_cleaver.wav'),
  shot_scrap_raider: require('../../assets/audio/shot_scrap_raider.wav'),
  shot_sonic_striker: require('../../assets/audio/shot_sonic_striker.wav'),
  shot_steam_juggernaut: require('../../assets/audio/shot_steam_juggernaut.wav'),
  shot_wardrum_bruiser: require('../../assets/audio/shot_wardrum_bruiser.wav'),
  shot_cactus_gunslinger: require('../../assets/audio/shot_goblin_bomber.wav'),
  shot_harpy_warrior: require('../../assets/audio/shot_arctic_harpooner.wav'),
  shot_lava_golem: require('../../assets/audio/shot_magma_blaster.wav'),
  shot_mantis_blade: require('../../assets/audio/shot_scrap_cleaver.wav'),
  shot_mummy_pharaoh: require('../../assets/audio/shot_ice_pickaxer.wav'),
  shot_pumpkin_scarecrow: require('../../assets/audio/shot_goblin_bomber.wav'),
  shot_scorpion_queen: require('../../assets/audio/shot_crystal_miner.wav'),
  shot_sea_queen: require('../../assets/audio/shot_water_keeper.wav'),
  shot_sea_witch: require('../../assets/audio/shot_amethyst_mage.wav'),
  shot_serpent_harpy: require('../../assets/audio/shot_wizard.wav'),
  shot_snail_warrior: require('../../assets/audio/shot_molten_caster.wav'),
  shot_wasteland_chief: require('../../assets/audio/shot_wasteland_chief.wav'),
  shot_water_keeper: require('../../assets/audio/shot_water_keeper.wav'),
  shot_wizard: require('../../assets/audio/shot_wizard.wav'),
  aim_blade: require('../../assets/audio/aim_blade.wav'),
  aim_bow: require('../../assets/audio/aim_bow.wav'),
  aim_chain: require('../../assets/audio/aim_chain.wav'),
  aim_drill: require('../../assets/audio/aim_drill.wav'),
  aim_drum: require('../../assets/audio/aim_drum.wav'),
  aim_fire: require('../../assets/audio/aim_fire.wav'),
  aim_frost: require('../../assets/audio/aim_frost.wav'),
  aim_full: require('../../assets/audio/aim_full.wav'),
  aim_fuse: require('../../assets/audio/aim_fuse.wav'),
  aim_gun: require('../../assets/audio/aim_gun.wav'),
  aim_heavy: require('../../assets/audio/aim_heavy.wav'),
  aim_magic: require('../../assets/audio/aim_magic.wav'),
  aim_magnet: require('../../assets/audio/aim_magnet.wav'),
  aim_mirror: require('../../assets/audio/aim_mirror.wav'),
  aim_sand: require('../../assets/audio/aim_sand.wav'),
  aim_sonic: require('../../assets/audio/aim_sonic.wav'),
  aim_steam: require('../../assets/audio/aim_steam.wav'),
  aim_water: require('../../assets/audio/aim_water.wav'),
  hit_arrow: require('../../assets/audio/hit_arrow.wav'),
  hit_blade: require('../../assets/audio/hit_blade.wav'),
  hit_bullet: require('../../assets/audio/hit_bullet.wav'),
  hit_chain: require('../../assets/audio/hit_chain.wav'),
  hit_crystal: require('../../assets/audio/hit_crystal.wav'),
  hit_drill: require('../../assets/audio/hit_drill.wav'),
  hit_drum: require('../../assets/audio/hit_drum.wav'),
  hit_energy: require('../../assets/audio/hit_energy.wav'),
  hit_explosion: require('../../assets/audio/hit_explosion.wav'),
  hit_fire: require('../../assets/audio/hit_fire.wav'),
  hit_frost: require('../../assets/audio/hit_frost.wav'),
  hit_ground: require('../../assets/audio/hit_ground.wav'),
  hit_hammer: require('../../assets/audio/hit_hammer.wav'),
  hit_harpoon: require('../../assets/audio/hit_harpoon.wav'),
  hit_iron: require('../../assets/audio/hit_iron.wav'),
  hit_magic: require('../../assets/audio/hit_magic.wav'),
  hit_magnet: require('../../assets/audio/hit_magnet.wav'),
  hit_molten: require('../../assets/audio/hit_molten.wav'),
  hit_sand: require('../../assets/audio/hit_sand.wav'),
  hit_sonic: require('../../assets/audio/hit_sonic.wav'),
  hit_tool: require('../../assets/audio/hit_tool.wav'),
  hit_water: require('../../assets/audio/hit_water.wav'),
  wall_metal: require('../../assets/audio/wall_metal.wav'),
  wall_stone: require('../../assets/audio/wall_stone.wav'),
  wall_wood: require('../../assets/audio/wall_wood.wav'),
  crumble_metal: require('../../assets/audio/crumble_metal.wav'),
  crumble_stone: require('../../assets/audio/crumble_stone.wav'),
  crumble_wood: require('../../assets/audio/crumble_wood.wav'),
  crack_metal: require('../../assets/audio/crack_metal.wav'),
  crack_metal_2: require('../../assets/audio/crack_metal_2.wav'),
  crack_stone: require('../../assets/audio/crack_stone.wav'),
  crack_stone_2: require('../../assets/audio/crack_stone_2.wav'),
  crack_wood: require('../../assets/audio/crack_wood.wav'),
  crack_wood_2: require('../../assets/audio/crack_wood_2.wav'),
  collapse: require('../../assets/audio/collapse.wav'),
  drop: require('../../assets/audio/drop.wav'),
  crew_hurt: require('../../assets/audio/crew_hurt.wav'),
  crew_down: require('../../assets/audio/crew_down.wav'),
  splash: require('../../assets/audio/splash.wav'),
  plop: require('../../assets/audio/plop.wav'),
  boat_go: require('../../assets/audio/boat_go.wav'),
  boat_wave: require('../../assets/audio/boat_wave.wav'),
  engine_rev: require('../../assets/audio/engine_rev.wav'),
  gate_open_madmax: require('../../assets/audio/gate_open_madmax.wav'),
};

/**
 * Per-sound mix level. Files are already loudness-matched by group, so these
 * only nudge the balance: UI sits under battle, impacts lead.
 */
const VOLUME: Partial<Record<SfxName, number>> = {
  tap: 0.75,
  back: 0.75,
  select: 0.8,
  aim_full: 0.7,
  coin: 0.9,
  gem: 0.9,
  turn: 0.85,
  hit_ground: 0.8,
  wall_wood: 0.8,
  wall_stone: 0.8,
  wall_metal: 0.8,
  crew_hurt: 0.8,
  plop: 0.45,
  drop: 0.7,
  engine_rev: 0.8,
};

/** Minimum gap between two plays of the same sound, in ms. */
const MIN_GAP: Partial<Record<SfxName, number>> = {
  tap: 30,
  select: 45,
  hit_arrow: 35,
  aim_full: 250,
  collapse: 500,
  crumble_metal: 260,
  crumble_stone: 260,
  crumble_wood: 260,
  drop: 150,
  splash: 90,
  plop: 140,
  crew_hurt: 120,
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
const SHARED_VOICES = 14;

const dedicatedPools: Partial<Record<SfxName, AudioPlayer[]>> = {};
const dedicatedCursor: Partial<Record<SfxName, number>> = {};

interface Voice {
  player: AudioPlayer;
  loaded: SfxName | null;
  startedAt: number;
  /** When it last really played (`startedAt` also moves when a sound is only made ready). */
  playedAt: number;
  volume: number;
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
    shared.push({ player: p, loaded: null, startedAt: 0, playedAt: 0, volume: 1 });
  }
}

// Asking a player anything (`playing`, `currentTime`) makes JS stand still until Android's main thread
// has time to answer. A button did that up to 15 times before its own work began, so what the players
// are doing is kept here instead.
const played = new WeakSet<AudioPlayer>();
/**
 * On Android a player that was started and never paused goes on by itself after a rewind, or with a new
 * sound put in it. Then `play()` is not needed: that call too makes JS wait, for up to a second when a
 * page is just being put on the screen.
 */
let running = new WeakSet<AudioPlayer>();
const play = (player: AudioPlayer) => {
  if (Platform.OS === 'android' && running.has(player)) return;
  player.play();
  running.add(player);
};

/** Plays from the start, rewinding first if the voice was used before. */
function playFromStart(player: AudioPlayer): void {
  const start = () => {
    try {
      play(player);
    } catch {
      // Player may still be loading on the very first call; skip it.
    }
  };
  if (!played.has(player)) {
    played.add(player);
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

/** How long a voice counts as busy after its sound started; the longer sounds have their own time. */
const BUSY_MS = 1300;
const LONG_MS: Partial<Record<string, number>> = { startup: 2323, round_start: 1620, match_start: 2588, victory: 2626, defeat: 2680, shield: 1340, shot_amethyst_mage: 1563, shot_sea_witch: 1563, aim_magic: 1370, hit_drum: 1470, hit_explosion: 2005, hit_fire: 1665, crack_metal: 1400, crack_metal_2: 1314, crack_stone: 1322, crack_stone_2: 1339, crack_wood: 1305, collapse: 2399, crew_down: 1370, boat_wave: 2600 };

function isBusy(v: Voice): boolean {
  return !!v.loaded && v.startedAt > 0 && Date.now() - v.playedAt < (LONG_MS[v.loaded] ?? BUSY_MS);
}

/** The idle voice unused for longest, so sounds still in rotation stay loaded. */
function oldestIdle(skip?: Set<SfxName>): Voice | undefined {
  let best: Voice | undefined;
  for (const v of shared) {
    if (isBusy(v) || (v.loaded && skip?.has(v.loaded))) continue;
    if (!best || v.startedAt < best.startedAt) best = v;
  }
  return best;
}

/**
 * Loads sounds that are about to be needed (the selected hero's throw, the hit of a
 * shot in flight) into idle voices, so they start with the action, not after a load.
 */
export function prepareSfx(names: SfxName[]): void {
  if (muted || !Array.isArray(names)) return;
  ensureShared();
  const wanted = new Set(names.filter((n) => SOURCES[n] !== undefined && !DEDICATED[n]));
  const now = Date.now();
  for (const name of wanted) {
    const held = shared.find((v) => v.loaded === name);
    if (held) {
      held.startedAt = now;
      continue;
    }
    const voice = oldestIdle(wanted);
    if (!voice) return;
    try {
      // A voice that played to its end still counts as "playing" on Android: without
      // this pause the new sound would start by itself as soon as it is loaded.
      voice.player.pause();
      running.delete(voice.player);
      voice.player.replace(SOURCES[name]);
      voice.loaded = name;
      voice.startedAt = now;
    } catch {
      voice.loaded = null;
    }
  }
}

function playShared(name: SfxName, now: number): void {
  ensureShared();
  if (shared.length === 0) return;
  // 1) An idle voice that already holds this sound: no reload needed.
  let voice = shared.find((v) => v.loaded === name && !isBusy(v));
  let reuse = !!voice;
  // 2) Otherwise the idle voice unused for longest, else the one that started longest ago.
  if (!voice) voice = oldestIdle();
  if (!voice) voice = shared.reduce((a, b) => (a.startedAt <= b.startedAt ? a : b));
  voice.startedAt = now;
  voice.playedAt = now;
  try {
    const volume = VOLUME[name] ?? 1;
    if (voice.volume !== volume) voice.player.volume = volume;
    voice.volume = volume;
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
    played.add(voice.player);
    play(voice.player);
  } catch {
    voice.loaded = null;
  }
}

/** Configures the audio session and warms the players. Safe to call twice. */
export async function initAudio(): Promise<void> {
  if (initialized) return;
  initialized = true;
  // (the phone pauses every player while the game is in the background)
  AppState.addEventListener('change', () => { running = new WeakSet(); });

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

/** The button's own work goes first: starting a sound also waits for Android's main thread. */
const afterPress = (work: () => void) => { setTimeout(work, 0); };

export function playSfx(name: SfxName): void {
  if (muted || SOURCES[name] === undefined) return;
  const now = Date.now();
  // A tap right after a louder, more specific sound is just noise.
  if (name === 'tap' && now - lastAnyAt < 40) return;
  const gap = MIN_GAP[name] ?? (/^(hit|crack|wall)_/.test(name) ? 60 : 30);
  const previous = lastPlayedAt[name];
  if (previous !== undefined && now - previous < gap) return;
  lastPlayedAt[name] = now;
  lastAnyAt = now;

  if (DEDICATED[name]) {
    const pool = getDedicatedPool(name);
    if (pool.length === 0) return;
    const cursor = dedicatedCursor[name] ?? 0;
    dedicatedCursor[name] = cursor + 1;
    afterPress(() => playFromStart(pool[cursor % pool.length]));
    return;
  }
  afterPress(() => playShared(name, now));
}

// ---------------------------------------------------------------------------
// Vehicle engine loop: plays while a war rig / castle drives, fades out on stop.
// ---------------------------------------------------------------------------
const ENGINE_SOURCE = require('../../assets/audio/engine_loop.wav');
const BOAT_SOURCE = require('../../assets/audio/boat_loop.wav');
const ENGINE_VOLUME = 0.7;
/** Which loop the engine player holds: arena castles float, war rigs drive. */
let engineIsBoat = false;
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

/** Start (or keep) the engine rumble, or the wash along the hull on water. `intensity` 0..1 scales its volume. */
export function startEngineLoop(intensity = 1, onWater = false): void {
  if (muted) return;
  const p = getEnginePlayer();
  if (!p) return;
  if (onWater !== engineIsBoat) {
    try {
      p.pause();
      p.replace(onWater ? BOAT_SOURCE : ENGINE_SOURCE);
      engineIsBoat = onWater;
      engineRunning = false;
    } catch {
      // Ignore: keep the loop that is loaded.
    }
  }
  const level = Math.max(0.3, Math.min(1, intensity));
  const target = ENGINE_VOLUME * (0.65 + 0.35 * level);
  if (!engineRunning) {
    engineRunning = true;
    playSfx(onWater ? 'boat_go' : 'engine_rev');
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
