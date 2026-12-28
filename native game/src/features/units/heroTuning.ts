import { AMMO_CONFIGS } from '../../game/castleLayouts';
import { AmmoType } from '../../types/game';
import unitsConfig from './unitsConfig.json';
import { UPGRADE_RULES } from './unitsRules';

/** One hero's numbers, changed on the server. Only what is changed is sent. */
export interface HeroChange {
  baseHp?: number;
  hpPerLevel?: number;
  baseDamage?: number;
  dmgPerLevel?: number;
  blastRadius?: number;
  unlockCoins?: number;
}
export type HeroChanges = Record<string, HeroChange>;
export type UpgradeChange = Partial<typeof UPGRADE_RULES>;

/** Between which numbers a change is taken (the server checks the same): a wrong one is left out. */
const HERO_LIMITS: Record<keyof HeroChange, readonly [min: number, max: number]> = {
  baseHp: [10, 1000],
  hpPerLevel: [0, 200],
  baseDamage: [5, 500],
  dmgPerLevel: [0, 100],
  blastRadius: [0.5, 6],
  unlockCoins: [0, 50000],
};
const UPGRADE_LIMITS: Record<keyof UpgradeChange, readonly [min: number, max: number]> = {
  cards: [1, 100],
  coins: [0, 50000],
  trainSeconds: [1, 86400],
  gemsPerCard: [1, 100],
  secondsPerGem: [1, 3600],
};

const fits = (v: unknown, [min, max]: readonly [number, number]): v is number => typeof v === 'number' && v >= min && v <= max;

/**
 * Puts the server's numbers over the app's own. Called once, at the game's start before anything
 * is drawn (from the answer saved on the phone), so no number changes while someone plays.
 */
export function applyHeroTuning(heroes?: HeroChanges | null, upgrade?: UpgradeChange | null): void {
  const units = unitsConfig.units as Record<string, Record<string, unknown>>;
  for (const [id, change] of Object.entries(heroes ?? {})) {
    const unit = units[id];
    const ammo = AMMO_CONFIGS[id as AmmoType];
    if (!unit || !ammo || !change) continue; // a hero this version of the app does not have
    for (const field of Object.keys(HERO_LIMITS) as (keyof HeroChange)[]) {
      const value = change[field];
      if (!fits(value, HERO_LIMITS[field])) continue;
      if (field === 'blastRadius') ammo.blastRadius = value;
      else unit[field] = value;
      if (field === 'baseDamage') ammo.damage = value;
    }
  }
  const { cards, coins, trainSeconds, gemsPerCard, secondsPerGem } = upgrade ?? {};
  for (const [field, list] of Object.entries({ cards, coins, trainSeconds }) as ['cards' | 'coins' | 'trainSeconds', unknown][]) {
    if (Array.isArray(list) && list.length === UPGRADE_RULES[field].length && list.every((v) => fits(v, UPGRADE_LIMITS[field]))) {
      UPGRADE_RULES[field] = list;
    }
  }
  if (fits(gemsPerCard, UPGRADE_LIMITS.gemsPerCard)) UPGRADE_RULES.gemsPerCard = gemsPerCard;
  if (fits(secondsPerGem, UPGRADE_LIMITS.secondsPerGem)) UPGRADE_RULES.secondsPerGem = secondsPerGem;
}
