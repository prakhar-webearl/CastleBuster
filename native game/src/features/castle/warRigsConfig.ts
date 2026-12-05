export type WarRigId =
  | 'castle'
  | 'rig_jungle_1'
  | 'rig_jungle_2'
  | 'rig_snow_1'
  | 'rig_snow_2'
  | 'rig_crystal_1'
  | 'rig_crystal_2'
  | 'rig_lava_1'
  | 'rig_lava_2';

export interface WarRigDef {
  id: WarRigId;
  name: string;
  themeLabel: string;
  unlockArena: number; // 0-based arena index (28 = Arena 29 / Mad Max 1.1)
  hpBonusPct: number;
  playerFlip: boolean; // true when raw PNG faces left so player needs horizontal flip
  sprite?: any;
}

export const WAR_RIGS: WarRigDef[] = [
  {
    id: 'castle',
    name: 'Royal Castle',
    themeLabel: 'Classic',
    unlockArena: 0,
    hpBonusPct: 0,
    playerFlip: false,
  },
  {
    id: 'rig_jungle_1',
    name: 'Rust Crawler',
    themeLabel: 'Rust Jungle',
    unlockArena: 28,
    hpBonusPct: 10,
    playerFlip: false,
    sprite: require('../../../assets/sprites/rigs/rig_jungle_1.png'),
  },
  {
    id: 'rig_jungle_2',
    name: 'War Tanker',
    themeLabel: 'Rust Jungle',
    unlockArena: 33,
    hpBonusPct: 16,
    playerFlip: false,
    sprite: require('../../../assets/sprites/rigs/rig_jungle_2.png'),
  },
  {
    id: 'rig_snow_1',
    name: 'Frost Ski-Rig',
    themeLabel: 'Frost Dam',
    unlockArena: 38,
    hpBonusPct: 22,
    playerFlip: false,
    sprite: require('../../../assets/sprites/rigs/rig_snow_1.png'),
  },
  {
    id: 'rig_snow_2',
    name: 'Drill Dreadnought',
    themeLabel: 'Frost Dam',
    unlockArena: 43,
    hpBonusPct: 28,
    playerFlip: true,
    sprite: require('../../../assets/sprites/rigs/rig_snow_2.png'),
  },
  {
    id: 'rig_crystal_1',
    name: 'Crystal Hauler',
    themeLabel: 'Crystal Mine',
    unlockArena: 48,
    hpBonusPct: 34,
    playerFlip: false,
    sprite: require('../../../assets/sprites/rigs/rig_crystal_1.png'),
  },
  {
    id: 'rig_crystal_2',
    name: 'Amethyst Siege Rig',
    themeLabel: 'Crystal Mine',
    unlockArena: 53,
    hpBonusPct: 40,
    playerFlip: true,
    sprite: require('../../../assets/sprites/rigs/rig_crystal_2.png'),
  },
  {
    id: 'rig_lava_1',
    name: 'Furnace Tank',
    themeLabel: 'Molten Foundry',
    unlockArena: 58,
    hpBonusPct: 48,
    playerFlip: false,
    sprite: require('../../../assets/sprites/rigs/rig_lava_1.png'),
  },
  {
    id: 'rig_lava_2',
    name: 'Molten Colossus',
    themeLabel: 'Molten Foundry',
    unlockArena: 63,
    hpBonusPct: 58,
    playerFlip: true,
    sprite: require('../../../assets/sprites/rigs/rig_lava_2.png'),
  },
];

export function getWarRigDef(id?: WarRigId | null): WarRigDef {
  return WAR_RIGS.find((r) => r.id === id) ?? WAR_RIGS[0];
}

export function getEnemyRigForArena(arenaId: number): WarRigId {
  if (arenaId < 29) return 'castle';
  if (arenaId <= 33) return 'rig_jungle_1';
  if (arenaId <= 38) return 'rig_jungle_2';
  if (arenaId <= 43) return 'rig_snow_1';
  if (arenaId <= 48) return 'rig_snow_2';
  if (arenaId <= 53) return 'rig_crystal_1';
  if (arenaId <= 58) return 'rig_crystal_2';
  if (arenaId <= 63) return 'rig_lava_1';
  return 'rig_lava_2';
}
