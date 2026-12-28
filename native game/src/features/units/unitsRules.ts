import { HERO_PERK_KIND } from './heroPerks';
import { AmmoType, CastleCell, CrewMemberSpec } from '../../types/game';
import unitsConfig from './unitsConfig.json';

export interface OwnedUnit {
  defId: AmmoType;
  level: number;
  cards: number;
}

export type SlotUnlockState =
  | { status: 'open' }
  | { status: 'lockedByCastle'; reason: string };

/**
 * What upgrades cost, the same for every hero; lists go by step (level 1 to 2, 2 to 3, ...). The
 * server can change these at the game's start (heroTuning.ts), so read them when they are needed.
 */
export const UPGRADE_RULES = {
  cards: [2, 4, 8, 16],
  coins: [80, 160, 240, 320],
  trainSeconds: [10, 30, 120, 300],
  /** Gems for one missing hero card. */
  gemsPerCard: 2,
  /** To finish a training right now: 1 gem for this many seconds left. */
  secondsPerGem: 10,
};

export function getUpgradeCost(level: number): { cards: number; coins: number } {
  // (past the last step, at the highest level, the numbers are only shown)
  const cards = UPGRADE_RULES.cards[level - 1] ?? Math.min(20, Math.pow(2, level));
  const coins = UPGRADE_RULES.coins[level - 1] ?? level * 80;
  return { cards, coins };
}

export function canUpgradeUnit(unit: OwnedUnit, coins: number): boolean {
  const maxLvl = unitsConfig.maxLevel ?? 5;
  if (unit.level >= maxLvl) return false;
  const cost = getUpgradeCost(unit.level);
  return unit.cards >= cost.cards && coins >= cost.coins;
}

/** Cards and coins to go from `level` up `steps` levels (each level costs getUpgradeCost of the level before it). */
export function getUpgradeCostForSteps(level: number, steps: number): { cards: number; coins: number } {
  let cards = 0;
  let coins = 0;
  for (let i = 0; i < steps; i++) {
    const c = getUpgradeCost(level + i);
    cards += c.cards;
    coins += c.coins;
  }
  return { cards, coins };
}

/** How many levels this hero can go up right now with its cards and these coins (0 = none). */
export function maxUpgradeSteps(unit: OwnedUnit, coins: number): number {
  const maxLvl = unitsConfig.maxLevel ?? 5;
  let steps = 0;
  while (unit.level + steps < maxLvl) {
    const c = getUpgradeCostForSteps(unit.level, steps + 1);
    if (c.cards > unit.cards || c.coins > coins) break;
    steps++;
  }
  return steps;
}

/** A hero in training: it goes up `levels` levels when `end` (ms) is reached. One hero trains at a time. */
export interface HeroTraining {
  id: AmmoType;
  levels: number;
  start: number;
  end: number;
}

/** Seconds of training to go from `level` to the next one. */
export function getTrainSeconds(level: number): number {
  const { trainSeconds } = UPGRADE_RULES;
  return trainSeconds[Math.max(0, level - 1)] ?? 600;
}
export function getTrainSecondsForSteps(level: number, steps: number): number {
  let t = 0;
  for (let i = 0; i < steps; i++) t += getTrainSeconds(level + i);
  return t;
}
/** Gems to finish a training right now (at least 1). */
export function trainFinishGems(secondsLeft: number): number {
  return Math.max(1, Math.ceil(secondsLeft / UPGRADE_RULES.secondsPerGem));
}
/** "45s", "2m 05s", "1h 02m" */
export function formatTrainTime(sec: number): string {
  const t = Math.max(0, Math.ceil(sec));
  if (t < 60) return `${t}s`;
  if (t < 3600) return `${Math.floor(t / 60)}m ${String(t % 60).padStart(2, '0')}s`;
  return `${Math.floor(t / 3600)}h ${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}m`;
}

/** Blast radius grows 6% per level above 1, and 'blast' heroes get 8% more per level (units page + battle). */
export function getBlastRadiusForLevel(baseRadius: number, level: number, heroId?: string): number {
  const up = Math.max(0, level - 1);
  const extra = heroId && HERO_PERK_KIND[heroId] === 'blast' ? 1 + 0.08 * up : 1;
  return Math.round(baseRadius * (1 + 0.06 * up) * extra * 100) / 100;
}

export function getUnitStatsForLevel(defId: AmmoType, level: number): { hp: number; damage: number } {
  const def = (unitsConfig.units as Record<string, any>)[defId];
  if (!def) return { hp: 100, damage: 50 };
  const lvlBonus = Math.max(0, level - 1);
  return {
    hp: def.baseHp + lvlBonus * def.hpPerLevel,
    damage: def.baseDamage + lvlBonus * def.dmgPerLevel,
  };
}

/** Crew places a castle had at each level before it was built from blocks (old saves only). */
export function legacyCastleSlots(castleLevel: number): number {
  if (castleLevel <= 1) return 2;
  return castleLevel <= 3 ? 4 : 6;
}

/** Every castle block seats one hero as soon as it is there (SLOT_COORDS); on a rig every deck box does. */
export function getSlotUnlockState(
  slotIdx: number,
  castle: CastleCell[],
  rigBoxCount?: number
): SlotUnlockState {
  if (rigBoxCount !== undefined) {
    if (slotIdx >= rigBoxCount) return { status: 'lockedByCastle', reason: 'Add Rig Box' };
    return { status: 'open' };
  }
  const seat = slotIdx < CASTLE_HERO_SLOTS ? SLOT_COORDS[slotIdx] : undefined;
  if (!seat || !castle.some((c) => c.col === seat.col && c.row === seat.row)) {
    return { status: 'lockedByCastle', reason: seat ? `Build floor ${seat.row + 1}` : 'Build more' };
  }
  return { status: 'open' };
}

export const ALL_HERO_IDS: AmmoType[] = [
  'iron_ball',
  'goblin_bomber',
  'archer',
  'wizard',
  'frost_golem',
  'pyro_drake',
  'venomfin_reaver',
  'kraken_corsair',
  'lurefin_siren',
  'scrap_raider',
  'frost_wastelander',
  'crystal_breaker',
  'lava_forged',
  'wasteland_chief',
  'ice_pickaxer',
  'arctic_harpooner',
  'frost_brawler',
  'steam_juggernaut',
  'drill_miner',
  'crystal_miner',
  'sonic_striker',
  'iron_bastion',
  'plasma_gunner',
  'amethyst_mage',
  'scrap_cleaver',
  'chain_hooker',
  'magma_blaster',
  'forge_hammer',
  'molten_caster',
  'crome_prophet',
  'dune_stalker',
  'water_keeper',
  'magnet_scavenger',
  'wardrum_bruiser',
  'cactus_gunslinger',
  'harpy_warrior',
  'lava_golem',
  'mantis_blade',
  'mummy_pharaoh',
  'pumpkin_scarecrow',
  'scorpion_queen',
  'sea_queen',
  'sea_witch',
  'serpent_harpy',
  'snail_warrior',
];

export function getHeroUnlockRequirement(defId: AmmoType): { unlockArena: number; unlockCoins: number } {
  const def = (unitsConfig.units as Record<string, any>)[defId];
  return {
    unlockArena: def?.unlockArena ?? 0,
    unlockCoins: def?.unlockCoins ?? 0,
  };
}

export function isCastleOnlyHero(defId: AmmoType): boolean {
  return getHeroUnlockRequirement(defId).unlockArena < 28;
}

/** Castle arenas and Mad Max each have their own heroes; one world's heroes never fight in the other. */
export type HeroWorld = 'castle' | 'madmax';
export function getHeroWorld(defId: AmmoType): HeroWorld {
  return isCastleOnlyHero(defId) ? 'castle' : 'madmax';
}

/**
 * The crew line-up made valid for a world: heroes of the other world, doubles and heroes past
 * the last seat leave it. A seat that held a wrong hero goes to the best free hero of this
 * world. In a castle (`isOpen`) a hero in a seat that is not built moves to a free one that is.
 * Returns the same array when nothing had to change.
 */
export function fixCrewForWorld(
  equippedIds: (AmmoType | null)[],
  owned: OwnedUnit[],
  world: HeroWorld,
  seats: number,
  isOpen: (seat: number) => boolean = () => true
): (AmmoType | null)[] {
  const used = new Set<AmmoType>();
  const next = equippedIds.map((id, i) => {
    if (!id || i >= seats || getHeroWorld(id) !== world || used.has(id)) return null;
    used.add(id);
    return id;
  });
  const bench = owned
    .filter((u) => getHeroWorld(u.defId) === world && !used.has(u.defId))
    .sort((a, b) => getUnitStatsForLevel(b.defId, b.level).damage - getUnitStatsForLevel(a.defId, a.level).damage);
  equippedIds.forEach((id, i) => {
    if (id && i < seats && isOpen(i) && getHeroWorld(id) !== world) next[i] = bench.shift()?.defId ?? null;
  });
  next.forEach((id, i) => {
    if (!id || isOpen(i)) return;
    const free = next.findIndex((o, n) => !o && n < seats && isOpen(n));
    if (free >= 0) next[free] = id;
    next[i] = null;
  });
  // Never an empty crew while there is a hero to send.
  if (next.length > 0 && !next.some(Boolean)) next[0] = bench.shift()?.defId ?? null;
  return next.some((id, i) => id !== equippedIds[i]) ? next : equippedIds;
}

export function canBuyHero(
  defId: AmmoType,
  ownedUnits: OwnedUnit[],
  coins: number,
  /** The hero's card (given when its arena is reached) has been claimed. */
  cardClaimed: boolean
): boolean {
  if (ownedUnits.some((u) => u.defId === defId)) return false;
  return cardClaimed && coins >= getHeroUnlockRequirement(defId).unlockCoins;
}

/** Heroes of this world that can be upgraded right now. */
export function countUpgradableUnits(owned: OwnedUnit[], coins: number, world: HeroWorld): number {
  return owned.filter((u) => getHeroWorld(u.defId) === world && canUpgradeUnit(u, coins)).length;
}

/**
 * Where heroes sit in a castle: one in each of its 24 blocks. The first nine are in the order old
 * saves have them (a crew keeps its seats); the ends and the upper floors follow, ground up.
 */
export const SLOT_COORDS: { col: number; row: number }[] = [
  { col: 1, row: 0 },
  { col: 3, row: 0 },
  { col: 1, row: 1 },
  { col: 3, row: 1 },
  { col: 1, row: 2 },
  { col: 3, row: 2 },
  { col: 2, row: 0 },
  { col: 2, row: 1 },
  { col: 2, row: 2 },
  { col: 0, row: 0 },
  { col: 4, row: 0 },
  { col: 0, row: 1 },
  { col: 4, row: 1 },
  { col: 0, row: 2 },
  { col: 4, row: 2 },
  { col: 1, row: 3 },
  { col: 3, row: 3 },
  { col: 2, row: 3 },
  { col: 0, row: 3 },
  { col: 4, row: 3 },
  { col: 1, row: 4 },
  { col: 3, row: 4 },
  { col: 2, row: 4 },
  { col: 2, row: 5 },
];

/** One hero per block of a full castle. */
export const CASTLE_HERO_SLOTS = SLOT_COORDS.length;

export function buildCrewFromEquipped(
  owned: OwnedUnit[],
  equippedIds: (AmmoType | null)[],
  /** Optional cell per slot (War Rig deck boxes); defaults to the castle rooms. */
  slotCoords?: { col: number; row: number }[]
): CrewMemberSpec[] {
  const result: CrewMemberSpec[] = [];
  equippedIds.forEach((id, idx) => {
    if (!id) return;
    const u = owned.find((o) => o.defId === id);
    const lvl = Math.min(unitsConfig.maxLevel ?? 5, u ? u.level : 1);
    const st = getUnitStatsForLevel(id, lvl);
    const pos = (slotCoords && slotCoords[idx]) || SLOT_COORDS[idx % SLOT_COORDS.length];
    result.push({
      id: `p_${id}_${idx}`,
      ammo: id,
      col: pos.col,
      row: pos.row,
      hp: st.hp,
      level: lvl,
      damage: st.damage,
    });
  });
  if (result.length === 0 && slotCoords) {
    // Mad Max: the rig never carries a castle hero, not even as a stand-in.
    const st = getUnitStatsForLevel('scrap_raider', 1);
    return [{ id: 'p_scrap_raider_0', ammo: 'scrap_raider', ...(slotCoords[0] ?? SLOT_COORDS[0]), hp: st.hp, level: 1, damage: st.damage }];
  }
  return result.length > 0
    ? result
    : [{ id: 'p_iron_ball_0', ammo: 'iron_ball', col: 0, row: 0, hp: 120, level: 1, damage: 55 }];
}

/** Special powers (battle engine: heroFx / onHeroImpact). Shown in the hero details. */
export const HERO_POWERS: Partial<Record<AmmoType, { name: string; text: string }>> = {
  venomfin_reaver: { name: 'Acid Spit', text: 'Spits a ball of acid: it splashes over the hit area and eats into every box and hero in it for a few seconds.' },
  kraken_corsair: { name: 'Tidal Surge', text: 'Its barnacle mine bursts in a wave: the whole enemy castle rocks like a boat and is pushed back a little, and the wave crashes into the next box on each side (45% damage).' },
  lurefin_siren: { name: 'Feeding Frenzy', text: 'Throws a lure that bursts into 4 anglerfish: they leap all over the enemy castle, latch onto boxes and heroes out in the open, and bite again and again for a few seconds.' },
  frost_golem: { name: 'Deep Freeze', text: 'Freezes enemy heroes in its blast whose wall is broken: they cannot throw on their next turn. One hero always stays free.' },
  crome_prophet: { name: 'Mirror Flash', text: 'Blinds every enemy hero inside the blast: their next shot wobbles off target.' },
  dune_stalker: { name: 'Sandstorm Cloak', text: 'Each shot wraps your crew in sand: the next enemy shot may miss.' },
  water_keeper: { name: 'Healing Spray', text: 'Each splash heals every hero in your crew by 22% HP.' },
  magnet_scavenger: { name: 'Shock Current', text: 'Rips armour off (+60% vs steel, green and stone) and shocks every hero in the castle.' },
  wardrum_bruiser: { name: 'Thunder Beat', text: 'Shockwave hurts every enemy hero, and your next shot hits 30% harder.' },
};
