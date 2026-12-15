import { AmmoConfig, AmmoType, ArenaPreset, CastleCell, CrewMemberSpec } from '../types/game';
import ammoConfigJson from './ammoConfig.json';
import arenaPresetsJson from './arenaPresets.json';

export const AMMO_CONFIGS: Record<AmmoType, AmmoConfig> = ammoConfigJson as Record<AmmoType, AmmoConfig>;

export const DEFAULT_PLAYER_CASTLE: CastleCell[] = [
  { col: 0, row: 0, material: 'wood' },
  { col: 1, row: 0, material: 'wood' },
  { col: 2, row: 0, material: 'wood' },
];

export const DEFAULT_PLAYER_CREW: CrewMemberSpec[] = [
  { id: 'p_knight', ammo: 'iron_ball', col: 0, row: 0, hp: 120 },
  { id: 'p_bomber', ammo: 'goblin_bomber', col: 1, row: 0, hp: 100 },
  { id: 'p_archer', ammo: 'archer', col: 0, row: 1, hp: 90 },
  { id: 'p_wizard', ammo: 'wizard', col: 2, row: 1, hp: 95 },
];

export const ARENA_PRESETS: ArenaPreset[] = arenaPresetsJson as ArenaPreset[];
