export type WarRigId = 'castle' | 'war_rig';

export const MAX_WAR_RIG_LEVEL = 8;

export interface WarRigLevelDef {
  level: number;
  name: string;
  themeLabel: string;
  unlockArena: number; // 0-based arena index (28 = Arena 29 / Mad Max 1.1)
  hpBonusPct: number;
  coinCost: number;
  woodCost: number;
}

export const WAR_RIG_SPRITE = require('../../../assets/sprites/rigs/rig_jungle_2.png');
export const WAR_RIG_PLAYER_FLIP = true;

export const WAR_RIG_LEVELS: WarRigLevelDef[] = [
  { level: 1, name: 'War Tanker Mk.I', themeLabel: 'Rust Jungle', unlockArena: 28, hpBonusPct: 10, coinCost: 500, woodCost: 250 },
  { level: 2, name: 'War Tanker Mk.II', themeLabel: 'Rust Jungle', unlockArena: 33, hpBonusPct: 16, coinCost: 1200, woodCost: 600 },
  { level: 3, name: 'War Tanker Mk.III', themeLabel: 'Frost Dam', unlockArena: 38, hpBonusPct: 22, coinCost: 1800, woodCost: 900 },
  { level: 4, name: 'War Tanker Mk.IV', themeLabel: 'Frost Dam', unlockArena: 43, hpBonusPct: 28, coinCost: 2400, woodCost: 1200 },
  { level: 5, name: 'War Tanker Mk.V', themeLabel: 'Crystal Mine', unlockArena: 48, hpBonusPct: 35, coinCost: 3200, woodCost: 1600 },
  { level: 6, name: 'War Tanker Mk.VI', themeLabel: 'Crystal Mine', unlockArena: 53, hpBonusPct: 42, coinCost: 4000, woodCost: 2000 },
  { level: 7, name: 'War Tanker Mk.VII', themeLabel: 'Molten Foundry', unlockArena: 58, hpBonusPct: 50, coinCost: 5000, woodCost: 2500 },
  { level: 8, name: 'War Tanker MAX', themeLabel: 'Molten Foundry', unlockArena: 63, hpBonusPct: 60, coinCost: 6500, woodCost: 3200 },
];

export function normalizeWarRigId(id?: string | null): WarRigId {
  if (!id || id === 'castle') return 'castle';
  return 'war_rig';
}

export function getWarRigLevelDef(level: number): WarRigLevelDef {
  const idx = Math.max(0, Math.min(WAR_RIG_LEVELS.length - 1, Math.floor(level) - 1));
  return WAR_RIG_LEVELS[idx];
}

export function getEnemyRigForArena(arenaId: number): WarRigId {
  return arenaId >= 29 ? 'war_rig' : 'castle';
}
