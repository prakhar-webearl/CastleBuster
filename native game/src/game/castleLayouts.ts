import { AmmoConfig, AmmoType, ArenaPreset, CastleCell } from '../types/game';
import { startCastle } from '../features/castle/castleRules';
import ammoConfigJson from './ammoConfig.json';
import arenaPresetsJson from './arenaPresets.json';

export const AMMO_CONFIGS: Record<AmmoType, AmmoConfig> = ammoConfigJson as Record<AmmoType, AmmoConfig>;

export const DEFAULT_PLAYER_CASTLE: CastleCell[] = startCastle();

export const ARENA_PRESETS: ArenaPreset[] = arenaPresetsJson as ArenaPreset[];
