import { HERO_PERK_KIND } from './heroPerks';
import { AmmoType, CrewMemberSpec } from '../../types/game';
import unitsConfig from './unitsConfig.json';

export interface OwnedUnit {
  defId: AmmoType;
  level: number;
  cards: number;
}

export type SlotUnlockState =
  | { status: 'open' }
  | { status: 'lockedByCastle'; reason: string }
  | { status: 'lockedByArena'; reason: string };

export function getUpgradeCost(level: number): { cards: number; coins: number } {
  const cards = Math.min(20, Math.pow(2, level));
  const coins = level * 80;
  return { cards, coins };
}

export function canUpgradeUnit(unit: OwnedUnit, coins: number): boolean {
  const maxLvl = unitsConfig.maxLevel ?? 5;
  if (unit.level >= maxLvl) return false;
  const cost = getUpgradeCost(unit.level);
  return unit.cards >= cost.cards && coins >= cost.coins;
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

/**
 * Castle level -> max unit slots (capped at 6 to match 6 castle crew positions):
 * Level 1: 2, Level 2-3: 4, Level 4+: 6
 */
export function slotsFromCastleLevel(castleLevel: number): number {
  if (castleLevel <= 1) return 2;
  if (castleLevel <= 3) return 4;
  return Math.min(unitsConfig.maxSlots ?? 6, 6);
}

export function getSlotUnlockState(
  slotIdx: number,
  castleLevel: number,
  arenaIndex: number,
  rigBoxCount?: number
): SlotUnlockState {
  // On the War Rig every hero rides in a deck box, so seats come from boxes, not castle level.
  if (rigBoxCount !== undefined) {
    if (slotIdx >= rigBoxCount) return { status: 'lockedByCastle', reason: 'Add Rig Box' };
    return { status: 'open' };
  }
  const castleSlots = slotsFromCastleLevel(castleLevel);
  const reqArena = unitsConfig.slotUnlockArenas[slotIdx] ?? 0;

  if (slotIdx >= castleSlots) {
    return { status: 'lockedByCastle', reason: 'Upgrade Castle' };
  }
  if (arenaIndex < reqArena) {
    return { status: 'lockedByArena', reason: `Reach Arena ${reqArena + 1}` };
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

export function canBuyHero(
  defId: AmmoType,
  ownedUnits: OwnedUnit[],
  coins: number,
  arenaIndex: number
): boolean {
  if (ownedUnits.some((u) => u.defId === defId)) return false;
  const { unlockArena, unlockCoins } = getHeroUnlockRequirement(defId);
  return arenaIndex >= unlockArena && coins >= unlockCoins;
}

export function countUpgradableUnits(owned: OwnedUnit[], coins: number): number {
  return owned.filter((u) => canUpgradeUnit(u, coins)).length;
}

export function computeUnitPower(owned: OwnedUnit[], equippedIds: (AmmoType | null)[]): number {
  let power = 0;
  for (const id of equippedIds) {
    if (!id) continue;
    const u = owned.find((o) => o.defId === id);
    const lvl = u ? u.level : 1;
    const st = getUnitStatsForLevel(id, lvl);
    power += st.hp * 0.6 + st.damage * 1.4;
  }
  return Math.round(power);
}

/** Where heroes sit in a castle, in order: two per floor, left and right, from the ground up. */
export const SLOT_COORDS: { col: number; row: number }[] = [
  { col: 0, row: 0 },
  { col: 2, row: 0 },
  { col: 0, row: 1 },
  { col: 2, row: 1 },
  { col: 0, row: 2 },
  { col: 2, row: 2 },
  { col: 1, row: 0 },
  { col: 1, row: 1 },
];

/** Floors a castle needs so that no floor holds more than two heroes (a castle has at most 3). */
export function floorsForCrew(heroCount: number): number {
  return Math.max(1, Math.min(3, Math.ceil(heroCount / 2)));
}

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
  return result.length > 0
    ? result
    : [{ id: 'p_iron_ball_0', ammo: 'iron_ball', col: 0, row: 0, hp: 120, level: 1, damage: 55 }];
}

/** Special powers (battle engine: heroFx / onHeroImpact). Shown in the hero details. */
export const HERO_POWERS: Partial<Record<AmmoType, { name: string; text: string }>> = {
  crome_prophet: { name: 'Mirror Flash', text: 'A hit blinds the enemy crew: their next shot wobbles off target.' },
  dune_stalker: { name: 'Sandstorm Cloak', text: 'Each shot wraps your crew in sand: the next enemy shot may miss.' },
  water_keeper: { name: 'Healing Spray', text: 'Each splash heals every hero in your crew by 22% HP.' },
  magnet_scavenger: { name: 'Magnet Pull', text: 'Rips armour off: +60% damage to steel and green boxes and stone walls.' },
  wardrum_bruiser: { name: 'Thunder Beat', text: 'Shockwave hurts every enemy hero, and your next shot hits 30% harder.' },
};
