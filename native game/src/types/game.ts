import type { CastlePlan } from '../features/castle/castlePlan';
export type AmmoType = 'iron_ball' | 'goblin_bomber' | 'archer' | 'wizard' | 'frost_golem' | 'pyro_drake' | 'venomfin_reaver' | 'kraken_corsair' | 'lurefin_siren' | 'scrap_raider' | 'frost_wastelander' | 'crystal_breaker' | 'lava_forged' | 'wasteland_chief' | 'ice_pickaxer' | 'arctic_harpooner' | 'frost_brawler' | 'steam_juggernaut' | 'drill_miner' | 'crystal_miner' | 'sonic_striker' | 'iron_bastion' | 'plasma_gunner' | 'amethyst_mage' | 'scrap_cleaver' | 'chain_hooker' | 'magma_blaster' | 'forge_hammer' | 'molten_caster' | 'crome_prophet' | 'dune_stalker' | 'water_keeper' | 'magnet_scavenger' | 'wardrum_bruiser' | 'cactus_gunslinger' | 'harpy_warrior' | 'lava_golem' | 'mantis_blade' | 'mummy_pharaoh' | 'pumpkin_scarecrow' | 'scorpion_queen' | 'sea_queen' | 'sea_witch' | 'serpent_harpy' | 'snail_warrior';

export type GadgetType = 'shield' | 'hull_cannon';

/** Castle block levels 1..5 (wood, iron-bound wood, steel, brick, marble), and the engine's roof piece. */
export type BlockMaterial = 'wood' | 'ironwood' | 'steel' | 'brick' | 'marble' | 'roof';

export type TurnOwner = 'player' | 'enemy';

export type GamePhase = 'menu' | 'builder' | 'units' | 'road' | 'quests' | 'leaderboard' | 'profile' | 'playing' | 'gameover';

export interface AmmoConfig {
  id: AmmoType;
  name: string;
  badge: string;
  color: string;
  trailColor: string;
  radius: number;
  mass: number;
  damage: number;
  blastRadius: number;
  blastForce: number;
  count: number;
  speedMultiplier: number;
  level: number;
}

export interface CastleCell {
  col: number; // 0, 1, 2
  row: number; // 0 (bottom), 1 (mid), 2 (top/roof)
  material: BlockMaterial;
  hasWindow?: boolean;
  defId?: string;
  buildStartedAt?: number;
  buildEndsAt?: number;
  /** While an upgrade is being built: the material the block still fights with. */
  fromMaterial?: BlockMaterial;
  /** Which arena builder (0, 1, 2) is working on it while it is being built. */
  builderSlot?: number;
}

export interface CrewMemberSpec {
  id: string;
  ammo: AmmoType;
  col: number;
  row: number;
  hp: number;
  level?: number;
  damage?: number;
}

export interface ArenaPreset {
  id: string;
  name: string;
  subtitle: string;
  trophyReward: number;
  coinReward: number;
  woodReward: number;
  cardReward?: number;
  theme: 'jungle' | 'desert' | 'snow' | 'lava' | 'crystal' | 'madmax_jungle' | 'madmax_snow' | 'madmax_crystal' | 'madmax_lava';
  skyTop: string;
  skyBottom: string;
  groundColor: string;
  groundTrim: string;
  aiAccuracy: number;
  difficultyBucket?: 'weaker' | 'equal' | 'stronger' | 'boss';
  enemyHpMult?: number;
  /** How the enemy fights (what it aims at). */
  enemyStyle?: 'sniper' | 'breaker' | 'bomber' | 'tank';
  /** Enemy's starting spot, world px from the usual one (- = closer to the player). */
  enemyShift?: number;
  /** Engine rig key for this match's enemy (War Rig matches; set at matchmaking). */
  enemyRigKey?: string;
  /** War Rig battles: how hilly the road is (0 flat .. 1 very rough). */
  terrainRough?: number;
  /** Per-match shift of the hills so every road looks different. */
  terrainSeed?: number;
  /** War Rig battles: road shape for this match (picked from the difficulty). */
  terrainType?: 'flat' | 'rolling' | 'classic' | 'big_hill' | 'twin_hills' | 'enemy_high' | 'player_high' | 'valley' | 'ridge';
  enemyName: string;
  enemyTrophies: number;
  enemyCastle: CastleCell[];
  enemyCrew: CrewMemberSpec[];
}

export interface BattleState {
  turn: TurnOwner;
  round: number;
  maxRounds: number;
  turnSecondsLeft: number;
  isResolvingShot: boolean;
  playerHpPercent: number;
  enemyHpPercent: number;
  playerShieldActive: boolean;
  enemyShieldActive: boolean;
  shieldCharges: number;
  hullCannonCharges: number;
  blocksDestroyed: number;
  selectedAmmo: AmmoType;
  ammoCounts: Record<AmmoType, number>;
  aliveCrewAmmos?: AmmoType[];
  /** Your heroes frozen by a Frost Golem: they cannot throw this turn. */
  frozenAmmos?: AmmoType[];
  /** Enemy heroes in battle and whether each is still standing (HUD roster). */
  enemyCrew?: { ammo: AmmoType; alive: boolean }[];
  /** Battle camera is showing both forts (zoom button). */
  zoomedOut?: boolean;
  moveFuelPct?: number;
  aimAngleDeg: number;
  aimPowerPct: number;
  isAiming: boolean;
  fps: number;
  winner: TurnOwner | null;
}

export type RNToWebMessage =
  | {
      type: 'INIT_MATCH';
      /** Settings → Performance: lighter battle picture. */
      performanceMode?: boolean;
      arena: ArenaPreset;
      arenaBgUri?: string;
      playerCastle: CastleCell[];
      /** Where the blocks of both castles are drawn (battlePlans in castlePlan.ts). */
      castlePlans: { playerPlan: CastlePlan; enemyPlan: CastlePlan };
      playerCrew: CrewMemberSpec[];
      playerRig?: string;
      enemyRig?: string;
      playerRigHpMult?: number;
      ammoConfigs: Record<AmmoType, AmmoConfig>;
      blockStats?: Record<BlockMaterial, { hp: number; weight: number; color: string }>;
      collapseDamagePct?: number;
      speedMultiplier?: number;
    }
  | { type: 'SELECT_AMMO'; ammo: AmmoType }
  /** Result screen: share of the screen height still open above the MVP panel. */
  | { type: 'RESULT_VIEW'; openBottom: number }
  | { type: 'ACTIVATE_GADGET'; gadget: GadgetType }
  | { type: 'MOVE_BOAT'; dir: -1 | 0 | 1 }
  | { type: 'TOGGLE_ZOOM' }
  | { type: 'DISPOSE_MATCH' };

export type WebToRNMessage =
  | { type: 'ENGINE_READY' }
  | { type: 'INTRO_VS' }
  | { type: 'SFX'; name: import('../audio/sfx').SfxName }
  | { type: 'SFX_PREPARE'; names: import('../audio/sfx').SfxName[] }
  | { type: 'AIM_UPDATE'; angleDeg: number; powerPct: number; isAiming: boolean }
  | { type: 'CREW_SELECTED'; ammo: AmmoType }
  | { type: 'SHOT_FIRED'; owner: TurnOwner; ammo: AmmoType }
  | { type: 'GADGET_USED'; owner: TurnOwner; gadget: GadgetType }
  | { type: 'IMPACT'; intensity: number; destroyedCount: number }
  | { type: 'HAPTIC'; kind: 'tick' | 'fight' | 'kill' | 'ko' }
  | {
      type: 'STATE_SYNC';
      playerHpPercent: number;
      enemyHpPercent: number;
      playerShieldActive: boolean;
      enemyShieldActive: boolean;
      blocksDestroyed: number;
      turn: TurnOwner;
      round: number;
      /** Round limit of this battle (more for bigger crews). */
      maxRounds?: number;
      turnSecondsLeft: number;
      isResolvingShot: boolean;
      selectedAmmo?: AmmoType;
      aliveCrewAmmos?: AmmoType[];
      frozenAmmos?: AmmoType[];
      enemyCrew?: { ammo: AmmoType; alive: boolean }[];
      /** Battle camera is showing both forts (zoom button). */
      zoomedOut?: boolean;
      moveFuelPct?: number;
      winner: TurnOwner | null;
      /** Who won, sent the moment it is clear: `winner` follows when the result is to be shown. */
      decided?: TurnOwner | null;
      /** Enemy blocks destroyed this battle (sent once the battle is over, for Daily Tasks). */
      enemyBlocksDown?: number;
      /** The player's hero who did the most damage (sent once the battle is over). */
      mvp?: AmmoType | null;
      mvpDamagePct?: number;
    }
  | { type: 'MOVE_SOUND'; moving: boolean; intensity?: number; water?: boolean }
  | { type: 'FPS_UPDATE'; fps: number };
