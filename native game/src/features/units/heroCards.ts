import { AmmoType } from '../../types/game';
import { ALL_HERO_IDS, getUpgradeCostForSteps, getHeroUnlockRequirement, getHeroWorld, HeroWorld, OwnedUnit } from './unitsRules';
import unitsConfig from './unitsConfig.json';

/**
 * Hero cards wait until the player claims them:
 *  - upgrade cards won in battle (PendingCards), added to the hero on claim
 *  - the card of a new hero, ready once its arena is reached; the hero can be bought after the claim
 */
export type PendingCards = Partial<Record<AmmoType, number>>;

/** A claimed card. `isNew`: a new hero's card (no upgrade cards in it). */
export interface GrantedCard {
  heroId: AmmoType;
  count: number;
  isNew: boolean;
}

/** What claiming on the Trophy Road gave: cards, plus coins for cards no hero could use. */
export interface RoadGrant {
  cards: GrantedCard[];
  spareCoins: number;
}

/** Key of a hero's own card in the save's list of claimed rewards. */
export const heroCardId = (id: AmmoType) => `hero_${id}`;

export function isHeroCardClaimed(id: AmmoType, claimedIds: string[]): boolean {
  return claimedIds.includes(heroCardId(id));
}

/** New hero cards the player can claim now, in unlock order. `arenaIndex` is the arena id - 1. */
export function getReadyHeroCards(owned: OwnedUnit[], claimedIds: string[], arenaIndex: number, world: HeroWorld): AmmoType[] {
  return ALL_HERO_IDS.filter(
    (id) =>
      getHeroWorld(id) === world &&
      getHeroUnlockRequirement(id).unlockArena <= arenaIndex &&
      !owned.some((u) => u.defId === id) &&
      !isHeroCardClaimed(id, claimedIds)
  );
}

/** Coins paid for a card no hero can use any more. */
export const SPARE_CARD_COINS = 25;

/** Cards this hero can still use on its way to the top level. */
export function cardsStillNeeded(u: OwnedUnit): number {
  const maxLvl = (unitsConfig as { maxLevel?: number }).maxLevel ?? 5;
  return Math.max(0, getUpgradeCostForSteps(u.level, Math.max(0, maxLvl - u.level)).cards - u.cards);
}

/**
 * Deals up to `count` random cards among the owned heroes of one world, never more than a
 * hero can still use. Fewer come back once the heroes have enough: pay SPARE_CARD_COINS for the rest.
 */
export function dealCards(owned: OwnedUnit[], world: HeroWorld, count: number): PendingCards {
  const inWorld = owned.filter((u) => getHeroWorld(u.defId) === world);
  const out: PendingCards = {};
  for (let i = 0; i < count; i++) {
    const pool = inWorld.filter((u) => cardsStillNeeded(u) > (out[u.defId] ?? 0));
    if (!pool.length) break;
    const id = pool[Math.floor(Math.random() * pool.length)].defId;
    out[id] = (out[id] ?? 0) + 1;
  }
  return out;
}

export function mergeCards(a: PendingCards, b: PendingCards): PendingCards {
  const out: PendingCards = { ...a };
  for (const id of Object.keys(b) as AmmoType[]) out[id] = (out[id] ?? 0) + (b[id] ?? 0);
  return out;
}

/** Puts claimed cards on their heroes. */
export function addCardsToUnits(owned: OwnedUnit[], cards: PendingCards): OwnedUnit[] {
  return owned.map((u) => (cards[u.defId] ? { ...u, cards: u.cards + (cards[u.defId] ?? 0) } : u));
}

export function pendingCardsOf(pending: PendingCards, world: HeroWorld): { heroId: AmmoType; count: number }[] {
  return ALL_HERO_IDS.filter((id) => getHeroWorld(id) === world && (pending[id] ?? 0) > 0).map((heroId) => ({
    heroId,
    count: pending[heroId] ?? 0,
  }));
}

/** Only real heroes with a positive whole count survive loading a save. */
export function readPendingCards(saved: unknown): PendingCards {
  const out: PendingCards = {};
  if (!saved || typeof saved !== 'object') return out;
  for (const id of ALL_HERO_IDS) {
    const n = Math.floor(Number((saved as Record<string, unknown>)[id]));
    if (n > 0) out[id] = n;
  }
  return out;
}
