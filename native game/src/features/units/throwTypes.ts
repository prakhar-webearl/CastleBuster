/**
 * How each hero throws: the aim guide, the flight and what happens on impact.
 * Shared by the units page (text) and the battle engine (numbers), so both always agree.
 */
export type ThrowType = 'lob' | 'bounce' | 'multi' | 'pierce' | 'sky' | 'split' | 'smash' | 'fire';

export const HERO_THROW: Record<string, ThrowType> = {
  iron_ball: 'lob',
  scrap_raider: 'lob',
  crome_prophet: 'lob',
  dune_stalker: 'lob',
  water_keeper: 'lob',
  magnet_scavenger: 'lob',
  frost_golem: 'lob',

  goblin_bomber: 'bounce',
  steam_juggernaut: 'bounce',
  iron_bastion: 'bounce',

  archer: 'multi',
  plasma_gunner: 'multi',
  crystal_breaker: 'multi', // fires several rockets at once (not one that splits later)

  arctic_harpooner: 'pierce',
  sonic_striker: 'pierce',
  drill_miner: 'pierce',
  ice_pickaxer: 'pierce',
  scrap_cleaver: 'pierce',
  chain_hooker: 'pierce',

  wizard: 'sky',
  amethyst_mage: 'sky',

  crystal_miner: 'split',
  frost_wastelander: 'split',

  wasteland_chief: 'smash',
  forge_hammer: 'smash',
  frost_brawler: 'smash',
  wardrum_bruiser: 'smash',

  pyro_drake: 'fire',
  venomfin_reaver: 'lob',
  kraken_corsair: 'bounce',
  lurefin_siren: 'lob',
  lava_forged: 'fire',
  magma_blaster: 'fire',
  molten_caster: 'fire',

  // arena heroes (new)
  cactus_gunslinger: 'multi', // a spray of cactus spikes
  harpy_warrior: 'pierce',
  lava_golem: 'lob',
  mantis_blade: 'pierce',
  mummy_pharaoh: 'multi',
  pumpkin_scarecrow: 'split', // the pumpkin bursts open into little pumpkins
  scorpion_queen: 'multi',
  sea_queen: 'multi', // pearls one after another (a burst, see HERO_BURST)
  sea_witch: 'sky', // sticky jellies drop from above, cling, then pop (see HERO_SKY_N)
  serpent_harpy: 'split',
  snail_warrior: 'fire',
};

export interface ThrowRule {
  /** Share of the hero's damage in the main hit. */
  dmg: number;
  /** Share of the hero's blast size. */
  blast: number;
  /** Pull of gravity: below 1 flies flatter. */
  gravity: number;
  speed: number;
}

/** Numbers the engine uses. */
export const THROW_RULES: Record<ThrowType, ThrowRule> = {
  lob: { dmg: 1, blast: 1, gravity: 1, speed: 1 },
  bounce: { dmg: 1, blast: 1, gravity: 1.35, speed: 1 },
  multi: { dmg: 0.55, blast: 0.65, gravity: 1, speed: 1 },
  pierce: { dmg: 0.85, blast: 0.6, gravity: 0.6, speed: 1 },
  sky: { dmg: 1, blast: 0.9, gravity: 1, speed: 1 },
  split: { dmg: 1, blast: 1, gravity: 1, speed: 1 },
  smash: { dmg: 0.9, blast: 0.85, gravity: 1, speed: 0.9 },
  fire: { dmg: 0.75, blast: 0.75, gravity: 1, speed: 1 },
};

export const THROW_EXTRA = {
  bounceBonus: 1.2, // damage after a bounce
  through: 0.75, // pierce: share of the first hit that reaches what is behind
  shard: 0.58, // split: share of the damage in each of the 3 pieces
  quake: [0.35, 0.22], // smash: share that travels one / two floors down
  quakeSide: 0.22, // smash on the lowest floor: share to the boxes beside it
  quakeCrew: 0.07, // smash: share to heroes in the shaken rooms
  burnTurns: 2, // fire: total burn = this many x the per-turn share, all dealt in the same turn
  burn: 0.25, // fire: share of the hero's damage per turn, walls
  burnCrew: 0.15, // fire: the same for a hero
} as const;

export const THROW_INFO: Record<ThrowType, { icon: string; name: string; text: string }> = {
  lob: { icon: '⚫', name: 'Classic Arc', text: 'Flies in an arc and blasts where it lands.' },
  bounce: { icon: '💣', name: 'Bounce Bomb', text: 'Bounces off the ground, then hits 20% harder. In water it sinks, so aim straight at the castle.' },
  multi: { icon: '🏹', name: 'Multi Shot', text: 'Several shots in a fan, each hits its own spot.' },
  pierce: { icon: '🎯', name: 'Piercing Shot', text: 'Flies flat, breaks through the wall and hits what is behind it.' },
  sky: { icon: '☄️', name: 'Sky Drop', text: 'Move the mark: the shot drops on it from above.' },
  split: { icon: '💎', name: 'Split Shot', text: 'Breaks into 3 pieces in the air and covers a wide area.' },
  smash: { icon: '🔨', name: 'Heavy Smash', text: 'Slow and heavy: the shock also hits the floors below.' },
  fire: { icon: '🔥', name: 'Fire Shot', text: 'Small blast, then the spot burns down right away, in the same turn.' },
};

/**
 * Heroes that throw their shots one after another along the same aim (not in a fan):
 * how many, and the seconds between them.
 */
export const HERO_BURST: Record<string, { n: number; gap: number; dmg: number }> = {
  // a stream of little pearls: each does a small share of the damage
  sea_queen: { n: 8, gap: 0.09, dmg: 0.22 },
};
/** Sky-drop heroes that drop several shots: how many, px between their marks, damage share of each. */
export const HERO_SKY_N: Record<string, { n: number; spread: number; dmg: number }> = {
  sea_witch: { n: 3, spread: 46, dmg: 0.42 },
};
/** Shots in one throw of a fan (multi) hero, when not the usual 3. */
export const HERO_MULTI_N: Record<string, number> = {
  cactus_gunslinger: 4,
};
/** Heroes whose shots stick where they hit and go off a moment later. */
export const HERO_STICKY: Record<string, true> = {
  plasma_gunner: true,
  sea_witch: true,
};

/** A hero's own way of throwing, where it differs from its throw type's usual words. */
const HERO_THROW_INFO: Record<string, { icon: string; name: string; text: string }> = {
  sea_queen: { icon: '🫧', name: 'Pearl Stream', text: 'A stream of 8 little pearls, one after another along the same aim.' },
  sea_witch: { icon: '🪼', name: 'Jelly Rain', text: 'Move the mark: 3 jellies drop from above, stick to walls and heroes, then pop one by one.' },
  cactus_gunslinger: { icon: '🌵', name: 'Spike Spray', text: '4 cactus spikes in a fan, each hits its own spot.' },
  pumpkin_scarecrow: { icon: '🎃', name: 'Pumpkin Burst', text: 'The pumpkin cracks open in the air: 3 little pumpkins rain down on a wide area.' },
};

export const getThrowInfo = (id: string) => HERO_THROW_INFO[id] ?? THROW_INFO[HERO_THROW[id] ?? 'lob'];
