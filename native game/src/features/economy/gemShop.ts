/**
 * Everything the shop sells, for gems (💎) or for rupees, in one place so prices are easy to tune.
 * Gems also come from the daily reward and the Trophy Road.
 */

/**
 * Sold for real money. No payment is connected yet: the shop shows these, but a tap only says
 * "coming soon" and gives nothing. Once store billing is in, `id` is the store product id, the
 * price shown must come from the store, and goods are given only after the payment is confirmed.
 */
export interface MoneyPack {
  id: string;
  kind: 'gems' | 'coins' | 'wood';
  amount: number;
  rupees: number;
  tag?: string;
}

export const MONEY_PACKS: MoneyPack[] = [
  { id: 'inr_gems_1', kind: 'gems', amount: 100, rupees: 89 },
  { id: 'inr_gems_2', kind: 'gems', amount: 260, rupees: 199 },
  { id: 'inr_gems_3', kind: 'gems', amount: 550, rupees: 399, tag: 'POPULAR' },
  { id: 'inr_gems_4', kind: 'gems', amount: 1150, rupees: 799 },
  { id: 'inr_gems_5', kind: 'gems', amount: 2400, rupees: 1599 },
  { id: 'inr_gems_6', kind: 'gems', amount: 6500, rupees: 3999, tag: 'BEST VALUE' },
  // a little more than the same rupees would give through gems
  { id: 'inr_coins_1', kind: 'coins', amount: 2500, rupees: 89 },
  { id: 'inr_coins_2', kind: 'coins', amount: 6500, rupees: 199 },
  { id: 'inr_coins_3', kind: 'coins', amount: 14000, rupees: 399, tag: 'BEST VALUE' },
  { id: 'inr_wood_1', kind: 'wood', amount: 1500, rupees: 89 },
  { id: 'inr_wood_2', kind: 'wood', amount: 3900, rupees: 199 },
  { id: 'inr_wood_3', kind: 'wood', amount: 8400, rupees: 399, tag: 'BEST VALUE' },
];

export interface GemPack {
  id: string;
  kind: 'coins' | 'wood';
  amount: number;
  gems: number;
  /** Small ribbon on the card, e.g. "BEST VALUE". */
  tag?: string;
}

/** Coins and wood for gems. Bigger packs give a little more per gem. */
export const GEM_PACKS: GemPack[] = [
  { id: 'coins_s', kind: 'coins', amount: 200, gems: 10 },
  { id: 'coins_m', kind: 'coins', amount: 550, gems: 25 },
  { id: 'coins_l', kind: 'coins', amount: 1200, gems: 50, tag: 'BEST VALUE' },
  { id: 'wood_s', kind: 'wood', amount: 120, gems: 10 },
  { id: 'wood_m', kind: 'wood', amount: 330, gems: 25 },
  { id: 'wood_l', kind: 'wood', amount: 720, gems: 50, tag: 'BEST VALUE' },
];

/**
 * Shield and bomb powers. Off for now: no buttons in battle, no shop tab, no "use a power" quest or
 * goal, no shield in the quest bonus. Saved stocks are kept; set to true to bring it all back.
 */
export const BATTLE_POWERS_ON: boolean = false;

/** Battle powers: price of ONE shield or bomb (in battle, when you have none left). */
export const GADGET_REFILL_GEMS = 6;

/** New players start with this many of each power, once (not every battle). */
export const STARTING_POWERS = { shield: 1, bomb: 1 };

export interface PowerPack {
  id: string;
  kind: 'shield' | 'bomb';
  amount: number;
  gems: number;
  tag?: string;
}

/** Gem shop power packs. */
export const POWER_PACKS: PowerPack[] = [
  { id: 'shield_1', kind: 'shield', amount: 1, gems: 6 },
  { id: 'shield_3', kind: 'shield', amount: 3, gems: 15, tag: 'SAVE 3' },
  { id: 'bomb_1', kind: 'bomb', amount: 1, gems: 6 },
  { id: 'bomb_3', kind: 'bomb', amount: 3, gems: 15, tag: 'SAVE 3' },
];
