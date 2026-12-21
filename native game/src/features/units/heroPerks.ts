/**
 * What each hero gets better at as it levels up (on top of HP, damage and blast radius).
 * Shared by the units page (text) and the battle engine (numbers), so both always agree.
 */
export type HeroPerkKind = 'blast' | 'wood' | 'armor' | 'crew' | 'arrows' | 'speed' | 'power';

export const HERO_PERK_KIND: Record<string, HeroPerkKind> = {
  iron_ball: 'blast',
  goblin_bomber: 'wood',
  archer: 'arrows',
  wizard: 'crew',
  frost_golem: 'armor',
  pyro_drake: 'wood',
  venomfin_reaver: 'crew',
  kraken_corsair: 'blast',
  lurefin_siren: 'crew',
  scrap_raider: 'blast',
  frost_wastelander: 'armor',
  crystal_breaker: 'armor',
  lava_forged: 'wood',
  wasteland_chief: 'blast',
  ice_pickaxer: 'armor',
  arctic_harpooner: 'crew',
  frost_brawler: 'blast',
  steam_juggernaut: 'blast',
  drill_miner: 'armor',
  crystal_miner: 'armor',
  sonic_striker: 'speed',
  iron_bastion: 'blast',
  plasma_gunner: 'crew',
  amethyst_mage: 'crew',
  scrap_cleaver: 'wood',
  chain_hooker: 'crew',
  magma_blaster: 'wood',
  forge_hammer: 'armor',
  molten_caster: 'crew',
  crome_prophet: 'power',
  dune_stalker: 'power',
  water_keeper: 'power',
  magnet_scavenger: 'power',
  wardrum_bruiser: 'power',
  cactus_gunslinger: 'blast',
  harpy_warrior: 'speed',
  lava_golem: 'wood',
  mantis_blade: 'armor',
  mummy_pharaoh: 'crew',
  pumpkin_scarecrow: 'blast',
  scorpion_queen: 'crew',
  sea_queen: 'power',
  sea_witch: 'crew',
  serpent_harpy: 'speed',
  snail_warrior: 'blast',
};

const up = (level: number) => Math.max(0, level - 1);

/** Numbers the engine uses (kept identical in engineHtml). */
export const perkValue = {
  blast: (l: number) => 1 + 0.08 * up(l), // extra blast size (on top of the 6%/level everyone gets)
  wood: (l: number) => 1 + 0.1 * up(l), // vs wood boxes / walls
  armor: (l: number) => 1 + 0.1 * up(l), // vs steel / green / stone
  crew: (l: number) => 1 + 0.1 * up(l), // vs enemy heroes
  arrows: (l: number) => 3 + (l >= 3 ? 1 : 0) + (l >= 5 ? 1 : 0),
  speed: (l: number) => 1 + 0.04 * up(l), // shot speed
  // special powers
  blind: (l: number) => 1 + 0.15 * up(l), // wobble strength
  cloak: (l: number) => Math.min(0.85, 0.55 + 0.06 * up(l)), // miss chance
  heal: (l: number) => 0.22 + 0.04 * up(l), // fraction of max HP
  magnet: (l: number) => 1.6 + 0.1 * up(l), // vs steel / stone
  quake: (l: number) => 0.12 + 0.03 * up(l), // shockwave share of damage
  boost: (l: number) => 1.3 + 0.05 * up(l), // next shot damage
};

const pct = (x: number) => `${Math.round((x - 1) * 100)}%`;

/** One-line text: what this level gives and what the next upgrade adds. */
export function heroPerkText(id: string, level: number): { label: string; now: string; next: string | null } {
  const kind = HERO_PERK_KIND[id] ?? 'blast';
  const nl = Math.min(5, level + 1);
  const hasNext = level < 5;
  switch (kind) {
    case 'blast':
      return { label: 'Extra blast', now: `+${pct(perkValue.blast(level))}`, next: hasNext ? `+${pct(perkValue.blast(nl))}` : null };
    case 'wood':
      return { label: 'Vs wood', now: `+${pct(perkValue.wood(level))} dmg`, next: hasNext ? `+${pct(perkValue.wood(nl))} dmg` : null };
    case 'armor':
      return { label: 'Vs steel/stone', now: `+${pct(perkValue.armor(level))} dmg`, next: hasNext ? `+${pct(perkValue.armor(nl))} dmg` : null };
    case 'crew':
      return { label: 'Vs heroes', now: `+${pct(perkValue.crew(level))} dmg`, next: hasNext ? `+${pct(perkValue.crew(nl))} dmg` : null };
    case 'arrows':
      return { label: 'Arrows', now: `${perkValue.arrows(level)}`, next: hasNext && perkValue.arrows(nl) > perkValue.arrows(level) ? `${perkValue.arrows(nl)}` : hasNext ? `${perkValue.arrows(level)} (more at Lvl.${level < 3 ? 3 : 5})` : null };
    case 'speed':
      return { label: 'Shot speed', now: `+${pct(perkValue.speed(level))}`, next: hasNext ? `+${pct(perkValue.speed(nl))}` : null };
    default: {
      const p: Record<string, [string, (l: number) => string]> = {
        crome_prophet: ['Blind strength', (l) => `+${pct(perkValue.blind(l))}`],
        dune_stalker: ['Miss chance', (l) => `${Math.round(perkValue.cloak(l) * 100)}%`],
        water_keeper: ['Heal', (l) => `${Math.round(perkValue.heal(l) * 100)}% HP`],
        magnet_scavenger: ['Vs armour', (l) => `x${perkValue.magnet(l).toFixed(1)}`],
        wardrum_bruiser: ['Boost', (l) => `+${pct(perkValue.boost(l))} · quake ${Math.round(perkValue.quake(l) * 100)}%`],
      };
      const [label, f] = p[id] ?? ['Power', () => ''];
      return { label, now: f(level), next: hasNext ? f(nl) : null };
    }
  }
}
