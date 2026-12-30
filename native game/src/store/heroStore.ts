import { create } from 'zustand';
import { GameMode } from '../features/arenas/arenaRules';
import { PendingCards } from '../features/units/heroCards';
import { HeroTraining, OwnedUnit } from '../features/units/unitsRules';
import { AmmoType } from '../types/game';
import { Setter, setter } from './setter';

type LineUp = (AmmoType | null)[];

export const STARTING_UNITS: OwnedUnit[] = [
  { defId: 'iron_ball', level: 1, cards: 2 },
  { defId: 'goblin_bomber', level: 1, cards: 2 },
];
export const STARTING_LINE_UP: LineUp = ['iron_ball', 'goblin_bomber', null, null, null, null];

/** Every hero is owned once: a double (a purchase counted twice, an old save) is merged, best level and cards kept. */
function ownedOnce(units: OwnedUnit[]): OwnedUnit[] {
  const best = new Map<AmmoType, OwnedUnit>();
  for (const u of units) {
    const had = best.get(u.defId);
    best.set(u.defId, had ? { ...had, level: Math.max(had.level, u.level), cards: Math.max(had.cards, u.cards) } : u);
  }
  return best.size === units.length ? units : [...best.values()];
}

/** Every hero stands in one seat only: a second one is taken out. */
function seatedOnce(crew: LineUp): LineUp {
  const twice = (id: AmmoType | null, i: number) => !!id && crew.indexOf(id) !== i;
  return crew.some(twice) ? crew.map((id, i) => (twice(id, i) ? null : id)) : crew;
}

/** Setter that puts the new value through a check first. (the same value back = nothing changes) */
const checked = <T,>(write: Setter<T>, check: (value: T) => T): Setter<T> => (next) =>
  write((prev) => check(typeof next === 'function' ? (next as (prev: T) => T)(prev) : next));

interface HeroStore {
  ownedUnits: OwnedUnit[];
  /** The crew, seat by seat (null = empty seat). */
  equippedIds: LineUp;
  /** Each mode remembers its own crew. */
  equipByMode: Partial<Record<GameMode, LineUp>>;
  /** Cards and coins are paid at the start; the level goes up when the timer ends. */
  heroTraining: HeroTraining | null;
  /** Cards won in battle, waiting on the home page to be claimed. */
  pendingCards: PendingCards;
  setOwnedUnits: Setter<OwnedUnit[]>;
  setEquippedIds: Setter<LineUp>;
  setEquipByMode: Setter<Partial<Record<GameMode, LineUp>>>;
  setHeroTraining: Setter<HeroTraining | null>;
  setPendingCards: Setter<PendingCards>;
}

/** Heroes: owned, in the crew, in training, and their cards. */
export const useHeroes = create<HeroStore>()((set) => ({
  ownedUnits: STARTING_UNITS,
  equippedIds: STARTING_LINE_UP,
  equipByMode: {},
  heroTraining: null,
  pendingCards: {},
  setOwnedUnits: checked(setter(set, 'ownedUnits'), ownedOnce),
  setEquippedIds: checked(setter(set, 'equippedIds'), seatedOnce),
  setEquipByMode: setter(set, 'equipByMode'),
  setHeroTraining: setter(set, 'heroTraining'),
  setPendingCards: setter(set, 'pendingCards'),
}));
