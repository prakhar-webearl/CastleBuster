/**
 * Everything gems (💎) can buy, in one place so prices are easy to tune.
 * Gems come from the daily reward and the Trophy Road.
 */

export interface GemPack {
  id: string;
  kind: 'coins' | 'wood';
  amount: number;
  gems: number;
  /** Small ribbon on the card, e.g. "BEST VALUE". */
  tag?: string;
}

/** Home gem shop (tap the coin / wood / gem counters). Bigger packs give a little more per gem. */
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


/** Units: each hero card still missing for the next upgrade. */
export const GEMS_PER_CARD = 2;
