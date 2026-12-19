import { AmmoConfig, AmmoType, ArenaPreset, CastleCell } from '../types/game';
import ammoConfigJson from './ammoConfig.json';
import arenaPresetsJson from './arenaPresets.json';

export const AMMO_CONFIGS: Record<AmmoType, AmmoConfig> = ammoConfigJson as Record<AmmoType, AmmoConfig>;

export const DEFAULT_PLAYER_CASTLE: CastleCell[] = [
  { col: 0, row: 0, material: 'wood' },
  { col: 1, row: 0, material: 'wood' },
  { col: 2, row: 0, material: 'wood' },
];

export const ARENA_PRESETS: ArenaPreset[] = arenaPresetsJson as ArenaPreset[];
