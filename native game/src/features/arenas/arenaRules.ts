import { AmmoType } from '../../types/game';
import arenasConfig from './arenasConfig.json';
import unitsConfig from '../units/unitsConfig.json';
import { RIG_STARTER_HEROES } from '../castle/warRigsConfig';

export interface ArenaReward {
  id: string;
  trophies: number;
  type: 'wood' | 'coins' | 'gems' | 'unit_card' | 'chest' | 'hero';
  amount: number;
  label: string;
  /** For `hero`: the hero whose card this is (claiming it unlocks the hero). */
  heroId?: AmmoType;
}

export interface ArenaNode {
  id: number;
  name: string;
  trophyStart: number;
  trophyEnd: number;
  sky: string;
  hill: string;
  ground: string;
  road: string;
  icon: string;
  unlockHint: string;
  heroUnlocks?: AmmoType[];
  rewards: ArenaReward[];
}

type RawArena = Omit<ArenaNode, 'rewards'> & { rewards: (Omit<ArenaReward, 'type'> & { type: string })[] };

/**
 * Each new hero's card waits on the road at the start of its arena (the arena where
 * the hero opens, unitsConfig unlockArena + 1), before that arena's other rewards.
 * Its id is the hero's card id, so a claim on the road or on the home page is the same claim.
 */
function withHeroCards(raw: RawArena): ArenaNode {
  // "power" rewards have always paid coins (5 per point): shown as the coins they are.
  const arena: ArenaNode = {
    ...raw,
    rewards: raw.rewards.map((r) => (r.type === 'power' ? { ...r, type: 'coins', amount: r.amount * 5, label: `+${r.amount * 5}` } : r)) as ArenaReward[],
  };
  const heroes = Object.entries(unitsConfig.units as Record<string, { unlockArena?: number; name?: string }>)
    .filter(([, u]) => (u.unlockArena ?? 0) > 0 && (u.unlockArena ?? 0) + 1 === arena.id)
    .map(([id, u]) => ({ id: id as AmmoType, name: u.name ?? id, price: (u as { unlockCoins?: number }).unlockCoins ?? 0 }));
  if (!heroes.length) return { ...arena, heroUnlocks: undefined };
  // The War Rig's two starter heroes come free with the rig: their place pays the hero's price in coins.
  const isStarter = (id: AmmoType) => (RIG_STARTER_HEROES as readonly AmmoType[]).includes(id);
  const cards: ArenaReward[] = heroes.map((h) =>
    isStarter(h.id)
      ? { id: `starter_${h.id}`, trophies: 0, type: 'coins', amount: h.price, label: `+${h.price}` }
      : { id: `hero_${h.id}`, trophies: 0, type: 'hero', amount: 1, label: h.name, heroId: h.id }
  );
  const fresh = heroes.filter((h) => !isStarter(h.id)).map((h) => h.id);
  // Hero cards first, then the arena's own rewards, spread evenly over the arena so none
  // bunch up (the last one stays on the arena's end). Only trophy numbers move; ids stay,
  // so claimed rewards stay claimed.
  const all = [...cards, ...arena.rewards];
  const span = arena.trophyEnd - arena.trophyStart;
  const rewards = all.map((r, k) => ({ ...r, trophies: arena.trophyStart + Math.round((span * (k + 1)) / all.length) }));
  return { ...arena, heroUnlocks: fresh.length ? fresh : undefined, rewards };
}

export const ALL_ARENAS: ArenaNode[] = (arenasConfig.arenas as RawArena[]).map(withHeroCards);
export const BUSTER_HARBOR = arenasConfig.harbor;

// ---- Two main levels -------------------------------------------------------
// Castle (arenas 1-28) and Mad Max (arenas 29+) share ONE trophy count: a win in
// either level adds to it, a loss takes from it. Mad Max opens at
// MADMAX_UNLOCK_TROPHIES and its road starts right there, so both roads move on
// together from then on. Mad Max arenas keep their ids (themes, hero unlocks and
// rig rules key off them); only their trophy numbers are moved.
export type GameMode = 'castle' | 'madmax';
export const MADMAX_FIRST_ARENA_ID = 29;
/** Castle trophies needed before the Mad Max level opens. */
export const MADMAX_UNLOCK_TROPHIES = 800;
const MADMAX_BASE = ALL_ARENAS.find((a) => a.id === MADMAX_FIRST_ARENA_ID)?.trophyStart ?? 0;

export const CASTLE_ARENAS: ArenaNode[] = ALL_ARENAS.filter((a) => a.id < MADMAX_FIRST_ARENA_ID);
export const MADMAX_ARENAS: ArenaNode[] = ALL_ARENAS.filter((a) => a.id >= MADMAX_FIRST_ARENA_ID).map((a) => ({
  ...a,
  trophyStart: a.trophyStart - MADMAX_BASE + MADMAX_UNLOCK_TROPHIES,
  trophyEnd: a.trophyEnd - MADMAX_BASE + MADMAX_UNLOCK_TROPHIES,
  rewards: a.rewards.map((r) => ({ ...r, trophies: r.trophies - MADMAX_BASE + MADMAX_UNLOCK_TROPHIES })),
}));

export function arenasForMode(mode: GameMode = 'castle'): ArenaNode[] {
  return mode === 'madmax' ? MADMAX_ARENAS : CASTLE_ARENAS;
}

/** The painted lake of a castle arena (1 and up). */
const CASTLE_THEME_CYCLE = ['jungle', 'desert', 'snow', 'lava', 'jungle', 'crystal', 'desert', 'lava'] as const;
export const getCastleArenaTheme = (id: number) => CASTLE_THEME_CYCLE[(id - 1) % CASTLE_THEME_CYCLE.length];

/** The painted road of a Mad Max arena (29 and up): a new one every 10 arenas. */
const MADMAX_THEME_LIST = ['madmax_jungle', 'madmax_snow', 'madmax_crystal', 'madmax_lava'] as const;
export const getMadmaxArenaTheme = (id: number) =>
  MADMAX_THEME_LIST[Math.max(0, Math.min(MADMAX_THEME_LIST.length - 1, Math.floor((id - MADMAX_FIRST_ARENA_ID) / 10)))];
/** Mad Max arena number as the game shows it: "1.1" .. "4.10". */
export const getMadmaxArenaNumber = (id: number) =>
  `${Math.floor((id - MADMAX_FIRST_ARENA_ID) / 10) + 1}.${((id - MADMAX_FIRST_ARENA_ID) % 10) + 1}`;

export function modeForArenaId(id: number): GameMode {
  return id >= MADMAX_FIRST_ARENA_ID ? 'madmax' : 'castle';
}

/**
 * One trophy count from an old save. `madmax` is the old separate Mad Max count (its
 * road started at 0); `legacyLadder` an even older single count where Mad Max began
 * after the last castle arena. Takes the higher, so neither road moves back.
 */
export function mergeSavedTrophies(castle: number, madmax: number, legacyLadder?: number): number {
  let c = Math.max(0, castle);
  let m = Math.max(0, madmax);
  if (typeof legacyLadder === 'number') {
    c = Math.min(legacyLadder, MADMAX_BASE);
    m = Math.max(0, legacyLadder - MADMAX_BASE);
  }
  return Math.max(c, m > 0 ? m + MADMAX_UNLOCK_TROPHIES : 0);
}

export function getArenaForTrophies(trophies: number, mode: GameMode = 'castle'): ArenaNode {
  const list = arenasForMode(mode);
  for (let i = list.length - 1; i >= 0; i--) {
    if (trophies >= list[i].trophyStart) return list[i];
  }
  return list[0];
}

export function getAllRewards(mode: GameMode = 'castle'): ArenaReward[] {
  return arenasForMode(mode).flatMap((a) => a.rewards);
}

export function getClaimableRewards(trophies: number, claimedIds: string[], mode: GameMode = 'castle'): ArenaReward[] {
  return getAllRewards(mode).filter((r) => trophies >= r.trophies && !claimedIds.includes(r.id));
}

export function getNextMilestone(trophies: number, mode: GameMode = 'castle'): ArenaReward | null {
  const all = getAllRewards(mode);
  return all.find((r) => r.trophies > trophies) ?? null;
}

// ---- Battle rewards ----------------------------------------------------------
// One smooth curve per main level, driven by how far the player is on that
// level's road (not by the arena's art theme). Early wins buy a hero or an
// upgrade in 2-4 games, later ones in 5-8, so there is always a next goal a few
// games away without coins piling up.
export interface MatchRewards {
  trophies: number;
  coins: number;
  wood: number;
  cards: number;
}

const round5 = (v: number) => Math.round(v / 5) * 5;

export function getMatchRewards(arenaId: number): MatchRewards {
  if (arenaId >= MADMAX_FIRST_ARENA_ID) {
    const k = arenaId - MADMAX_FIRST_ARENA_ID; // 0..39
    return {
      trophies: 32 + Math.floor(k / 5) * 2,
      coins: round5(120 + 10 * k),
      wood: round5(70 + 5 * k),
      cards: 1 + Math.min(1, Math.floor(k / 10)),
    };
  }
  const n = Math.max(0, arenaId - 1); // 0..27
  return {
    trophies: 30 + Math.floor(n / 4) * 2,
    coins: round5(60 + 12 * n),
    wood: round5(35 + 7 * n),
    cards: 1,
  };
}
