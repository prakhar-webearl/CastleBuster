import { AmmoType } from '../types/game';
import { ALL_HERO_IDS } from './units/unitsRules';

/** What the player picked on the Profile page; shown on every screen and kept in the save. */
export interface PlayerProfile {
  name: string;
  /** Hero used as the player's picture (null = not picked yet: the level's own default hero). */
  avatar: AmmoType | null;
  banner: string;
  /** Heroes shown on the Profile page (empty = the first owned ones). */
  heroes: AmmoType[];
  /** Badges worn on the profile card, at most PROFILE_BADGE_MAX. */
  badges: ProfileBadgeId[];
}

export const PROFILE_BADGE_IDS = ['1', '10', '100', '1000'] as const;
export type ProfileBadgeId = (typeof PROFILE_BADGE_IDS)[number];
export const PROFILE_BADGE_MAX = 3;
/** Puts a badge on, or takes it off. With every place taken the one worn longest makes room. */
export const toggleBadge = (worn: ProfileBadgeId[], id: ProfileBadgeId): ProfileBadgeId[] =>
  worn.includes(id) ? worn.filter((b) => b !== id) : [...worn, id].slice(-PROFILE_BADGE_MAX);

export const PROFILE_NAME_MAX = 16;
export const DEFAULT_PROFILE: PlayerProfile = { name: 'Commander', avatar: null, banner: 'blue', heroes: [], badges: [] };

/** A saved profile, with anything missing or unknown replaced by the default. */
export function readProfile(saved: unknown): PlayerProfile {
  if (!saved || typeof saved !== 'object') return DEFAULT_PROFILE;
  const p = saved as Partial<PlayerProfile>;
  const isHero = (id: unknown): id is AmmoType => ALL_HERO_IDS.includes(id as AmmoType);
  return {
    name: (typeof p.name === 'string' && p.name.trim().slice(0, PROFILE_NAME_MAX)) || DEFAULT_PROFILE.name,
    avatar: isHero(p.avatar) ? p.avatar : null,
    banner: typeof p.banner === 'string' ? p.banner : DEFAULT_PROFILE.banner,
    heroes: Array.isArray(p.heroes) ? p.heroes.filter(isHero).slice(0, 5) : [],
    badges: Array.isArray(p.badges) ? [...new Set(p.badges)].filter((id) => PROFILE_BADGE_IDS.includes(id)).slice(0, PROFILE_BADGE_MAX) : [],
  };
}
