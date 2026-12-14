import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { TouchableOpacity } from './src/components/SoundTouchable';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { GADGET_REFILL_GEMS, GEMS_PER_CARD, STARTING_POWERS } from './src/features/economy/gemShop';
import { AppText as Text, OutlineText } from './src/components/GameText';
import { BattleHUD } from './src/components/BattleHUD';
import { CastleBuilder } from './src/components/CastleBuilder';
import { LeaderboardScreen } from './src/components/LeaderboardScreen';
import { ProfileScreen } from './src/components/ProfileScreen';
import { MainMenu } from './src/components/MainMenu';
import { HomeRewardDelta } from './src/components/HomeRewardFx';
import { MatchResultModal } from './src/components/MatchResultModal';
import MatchmakingScreen from './src/components/MatchmakingScreen';
import LevelSelectScreen from './src/components/LevelSelectScreen';
import { SplashScreen } from './src/components/SplashScreen';
import { TrophyRoadScreen } from './src/components/TrophyRoadScreen';
import { UnitsScreen } from './src/components/UnitsScreen';
import { VsMatchupBanner } from './src/components/VsMatchupBanner';
import {
  ArenaReward,
  GameMode,
  MADMAX_UNLOCK_TROPHIES,
  getArenaForTrophies,
  getClaimableRewards,
  getMatchRewards,
  splitLegacyTrophies,
} from './src/features/arenas/arenaRules';
import castleConfig from './src/features/castle/castleConfig.json';
import { canBuildSlot, canRemoveBlock, computeCastleStats } from './src/features/castle/castleRules';
import {
  getEnemyEngineRigKey,
  getEngineRigKey,
  DEFAULT_RIG_BOXES,
  decodeRigBoxes,
  encodeRigBoxes,
  getAddBoxCost,
  addRigBoxAt,
  getRigBuildOptions,
  rigBoxCount,
  getRigHpMult,
  MAX_RIG_BOXES,
  normalizeWarRigId,
  RIG_NEXT_MATERIAL,
  rigBoxesFromLegacyLevel,
  DEFAULT_RIG_CREW_BOXES,
  RIG_STARTER_HEROES,
  getRigCrewCoords,
  normalizeRigCrewBoxes,
  getCrewSlotCount,
  CASTLE_CREW_SLOTS,
  RigBoxes,
  WarRigId,
} from './src/features/castle/warRigsConfig';
import {
  ALL_HERO_IDS,
  buildCrewFromEquipped,
  canBuyHero,
  canUpgradeUnit,
  countUpgradableUnits,
  getHeroUnlockRequirement,
  getSlotUnlockState,
  getUpgradeCost,
  isCastleOnlyHero,
  OwnedUnit,
  slotsFromCastleLevel,
} from './src/features/units/unitsRules';
import { GeneratedOpponent, generateOpponentMatch } from './src/matchmaking/botCastleGenerator';
import {
  AMMO_CONFIGS,
  ARENA_PRESETS,
  DEFAULT_PLAYER_CASTLE,
  DEFAULT_PLAYER_CREW,
} from './src/game/castleLayouts';
import { ENGINE_HTML } from './src/game/engineHtml';
import { ARENA_BACKGROUND_URIS } from './src/game/arenaBackgrounds';
import { loadGameProgress, saveGameProgress } from './src/utils/storage';
import { initAudio, isSfxMuted, playSfx, prepareSfx, setSfxMuted, startEngineLoop, stopEngineLoop } from './src/audio/sfx';
import { initMusic, isMusicEnabled, playVictoryMusic, setMenuMusicActive, setMusicEnabled, stopVictoryMusic } from './src/audio/music';
import {
  AmmoType,
  ArenaPreset,
  BattleState,
  BlockMaterial,
  CastleCell,
  CrewMemberSpec,
  GamePhase,
  GadgetType,
  RNToWebMessage,
  WebToRNMessage,
} from './src/types/game';

const NativeWebView = WebView as unknown as React.ComponentType<any>;

// Daily Reward: one claim every 24 hours.
const DAILY_REWARD_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const DAILY_REWARD = { coins: 150, wood: 75, gems: 2 };

const INITIAL_BATTLE_STATE: BattleState = {
  turn: 'player',
  round: 1,
  maxRounds: 12,
  turnSecondsLeft: 28,
  moveFuelPct: 100,
  isResolvingShot: false,
  playerHpPercent: 100,
  enemyHpPercent: 100,
  playerShieldActive: false,
  enemyShieldActive: false,
  shieldCharges: 1,
  hullCannonCharges: 1,
  blocksDestroyed: 0,
  selectedAmmo: 'iron_ball',
  ammoCounts: {
    iron_ball: AMMO_CONFIGS.iron_ball.count,
    goblin_bomber: AMMO_CONFIGS.goblin_bomber.count,
    archer: AMMO_CONFIGS.archer.count,
    wizard: AMMO_CONFIGS.wizard.count,
    frost_golem: AMMO_CONFIGS.frost_golem.count,
    pyro_drake: AMMO_CONFIGS.pyro_drake.count,
    scrap_raider: AMMO_CONFIGS.scrap_raider.count,
    frost_wastelander: AMMO_CONFIGS.frost_wastelander.count,
    crystal_breaker: AMMO_CONFIGS.crystal_breaker.count,
    lava_forged: AMMO_CONFIGS.lava_forged.count,
    wasteland_chief: AMMO_CONFIGS.wasteland_chief.count,
    ice_pickaxer: AMMO_CONFIGS.ice_pickaxer.count,
    arctic_harpooner: AMMO_CONFIGS.arctic_harpooner.count,
    frost_brawler: AMMO_CONFIGS.frost_brawler.count,
    steam_juggernaut: AMMO_CONFIGS.steam_juggernaut.count,
    drill_miner: AMMO_CONFIGS.drill_miner.count,
    crystal_miner: AMMO_CONFIGS.crystal_miner.count,
    sonic_striker: AMMO_CONFIGS.sonic_striker.count,
    iron_bastion: AMMO_CONFIGS.iron_bastion.count,
    plasma_gunner: AMMO_CONFIGS.plasma_gunner.count,
    amethyst_mage: AMMO_CONFIGS.amethyst_mage.count,
    scrap_cleaver: AMMO_CONFIGS.scrap_cleaver.count,
    chain_hooker: AMMO_CONFIGS.chain_hooker.count,
    magma_blaster: AMMO_CONFIGS.magma_blaster.count,
    forge_hammer: AMMO_CONFIGS.forge_hammer.count,
    molten_caster: AMMO_CONFIGS.molten_caster.count,
    crome_prophet: AMMO_CONFIGS.crome_prophet.count,
    dune_stalker: AMMO_CONFIGS.dune_stalker.count,
    water_keeper: AMMO_CONFIGS.water_keeper.count,
    magnet_scavenger: AMMO_CONFIGS.magnet_scavenger.count,
    wardrum_bruiser: AMMO_CONFIGS.wardrum_bruiser.count,
  },
  aimAngleDeg: 26,
  aimPowerPct: 72,
  isAiming: false,
  fps: 60,
  winner: null,
};

// Road for War Rig battles: rougher the deeper into Mad Max and against a stronger
// opponent, and a different shape every match. Easy matches lean to flat / gentle roads
// (or you get the high ground); hard ones to big hills and the enemy up on a plateau.
type TerrainType = NonNullable<ArenaPreset['terrainType']>;
const TERRAIN_WEIGHTS: Record<string, [TerrainType, number][]> = {
  weaker: [['flat', 30], ['rolling', 28], ['classic', 18], ['player_high', 16], ['valley', 8]],
  equal: [['flat', 10], ['rolling', 18], ['classic', 22], ['twin_hills', 14], ['valley', 14], ['big_hill', 8], ['player_high', 7], ['enemy_high', 7]],
  stronger: [['rolling', 8], ['classic', 14], ['big_hill', 20], ['twin_hills', 15], ['enemy_high', 24], ['valley', 11], ['ridge', 8]],
  boss: [['big_hill', 22], ['enemy_high', 32], ['twin_hills', 16], ['valley', 14], ['ridge', 16]],
};
function pickTerrainType(bucket?: string): TerrainType {
  const list = TERRAIN_WEIGHTS[bucket || 'equal'] || TERRAIN_WEIGHTS.equal;
  let roll = Math.random() * list.reduce((n, [, w]) => n + w, 0);
  for (const [t, w] of list) {
    roll -= w;
    if (roll <= 0) return t;
  }
  return 'classic';
}
function getRigTerrain(arenaId: number, bucket?: string) {
  if (arenaId < 29) return { terrainRough: 0, terrainSeed: 0 };
  const depth = Math.min(1, (arenaId - 29) / 39);
  const bump = bucket === 'boss' ? 0.2 : bucket === 'stronger' ? 0.1 : bucket === 'weaker' ? -0.08 : 0;
  return {
    terrainRough: Math.max(0.4, Math.min(1, 0.5 + 0.5 * depth + bump)),
    terrainSeed: Math.random() * Math.PI * 2,
    terrainType: pickTerrainType(bucket),
  };
}

/**
 * Root: hides the Android system navigation bar (immersive; a swipe from the
 * edge shows it briefly) and keeps the whole game inside the safe area, so a
 * navigation bar, gesture bar or camera cutout never covers buttons.
 */
export default function App() {
  // Android shows the bar again after the app comes back from the background.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    NavigationBar.setHidden(true);
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') NavigationBar.setHidden(true);
    });
    return () => sub.remove();
  }, []);
  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: '#0f172a' }}>
      {Platform.OS === 'android' && <NavigationBar hidden style="light" />}
      <SafeGameFrame>
        <GameApp />
      </SafeGameFrame>
    </SafeAreaProvider>
  );
}

function SafeGameFrame({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#0f172a',
        // Full screen left/right/top (the game is drawn under the camera cutout too, like
        // the battle HUD already was). Only the bottom keeps a gap, and only if the
        // navigation bar is actually showing.
        paddingBottom: insets.bottom,
      }}
    >
      {children}
    </View>
  );
}

function GameApp() {
  const [phase, setPhase] = useState<GamePhase>('menu');
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [showVsBanner, setShowVsBanner] = useState<boolean>(false);
  // From battle start until the VS banner is gone, taps on buttons and aiming do nothing.
  const [introLock, setIntroLock] = useState<boolean>(false);
  // Pre-battle "Searching for opponent" screen (holds the match it found).
  const [matchmaking, setMatchmaking] = useState<{ arena: ArenaPreset; crew: CrewMemberSpec[]; startedAt: number; launched?: boolean } | null>(null);
  const vsPendingRef = useRef(false);
  // Castle and Mad Max are two separate main levels, each with its own trophies.
  const [castleTrophies, setCastleTrophies] = useState<number>(0);
  const [madTrophies, setMadTrophies] = useState<number>(0);
  const [gameMode, setGameMode] = useState<GameMode>('castle');
  const gameModeRef = useRef<GameMode>('castle');
  gameModeRef.current = gameMode;
  const madMaxUnlocked = castleTrophies >= MADMAX_UNLOCK_TROPHIES || madTrophies > 0;
  // Trophies of the level being played; everything arena-related reads this.
  const trophies = gameMode === 'madmax' ? madTrophies : castleTrophies;
  const setTrophies = useCallback((v: number | ((t: number) => number)) => {
    (gameModeRef.current === 'madmax' ? setMadTrophies : setCastleTrophies)(v);
  }, []);
  // Each level remembers its own crew line-up.
  const [equipByMode, setEquipByMode] = useState<Partial<Record<GameMode, (AmmoType | null)[]>>>({});
  const [levelSelectOpen, setLevelSelectOpen] = useState(false);
  const trophiesRef = useRef(0);
  trophiesRef.current = trophies;
  const [coins, setCoins] = useState<number>(150);
  const [wood, setWood] = useState<number>(100);
  const [gems, setGems] = useState<number>(10);
  // Owned shields / bombs, kept across battles. Starts at 1 each, once.
  const [powerInv, setPowerInv] = useState<{ shield: number; bomb: number }>({ ...STARTING_POWERS });
  const powerInvRef = useRef(powerInv);
  powerInvRef.current = powerInv;
  const [playerCastle, setPlayerCastle] = useState<CastleCell[]>(DEFAULT_PLAYER_CASTLE);
  const [selectedRig, setSelectedRig] = useState<WarRigId>('castle');
  const [warRigBoxes, setWarRigBoxes] = useState<RigBoxes>(DEFAULT_RIG_BOXES);
  // War rig boxes under construction (cell index -> start/end ms); like castle floors,
  // building takes time and gems finish it at once.
  const [rigBuild, setRigBuild] = useState<Record<number, { start: number; end: number }>>({});
  // Which deck box each equipped crew slot rides in (War Rig only).
  const [rigCrewBoxes, setRigCrewBoxes] = useState<number[]>(DEFAULT_RIG_CREW_BOXES);
  const [ownedUnits, setOwnedUnits] = useState<OwnedUnit[]>([
    { defId: 'iron_ball', level: 1, cards: 2 },
    { defId: 'goblin_bomber', level: 1, cards: 2 },
  ]);
  const [equippedIds, setEquippedIds] = useState<(AmmoType | null)[]>([
    'iron_ball',
    'goblin_bomber',
    null,
    null,
    null,
    null,
  ]);
  const currentRoadArena = getArenaForTrophies(trophies, gameMode);
  const [customNotice, setCustomNotice] = useState<{ title: string; message: string } | null>(null);

  const showCustomNotice = useCallback((title: string, message: string) => {
    setCustomNotice({ title, message });
  }, []);

  // The rig the arena requires, used for rendering right away so a save that is still
  // syncing selectedRig never shows the castle at Mad Max levels.
  const shownRig: WarRigId = gameMode === 'madmax' ? 'war_rig' : 'castle';
  useEffect(() => {
    const requiredRig = gameMode === 'madmax' ? 'war_rig' : 'castle';
    if (selectedRig !== requiredRig) {
      setSelectedRig(requiredRig);
    }
    if (requiredRig === 'war_rig') {
      setEquippedIds((prev) =>
        prev.some((id) => id && isCastleOnlyHero(id))
          ? prev.map((id) => (id && isCastleOnlyHero(id) ? null : id))
          : prev
      );
    }
  }, [gameMode, selectedRig]);
  const THEME_CYCLE: ArenaPreset['theme'][] = [
    'jungle',
    'desert',
    'snow',
    'lava',
    'jungle',
    'crystal',
    'desert',
    'lava',
  ];
  const MADMAX_THEMES: ArenaPreset['theme'][] = [
    'madmax_jungle',
    'madmax_snow',
    'madmax_crystal',
    'madmax_lava',
  ];
  const currentTheme: ArenaPreset['theme'] =
    currentRoadArena.id >= 29
      ? MADMAX_THEMES[Math.min(MADMAX_THEMES.length - 1, Math.floor((currentRoadArena.id - 29) / 10))]
      : THEME_CYCLE[(currentRoadArena.id - 1) % 8];
  const baseLookupTheme = currentTheme.replace('madmax_', '');
  const basePreset =
    ARENA_PRESETS.find((a) => a.theme === (baseLookupTheme === 'desert' ? 'jungle' : baseLookupTheme)) ??
    ARENA_PRESETS[0];
  const matchRewards = getMatchRewards(currentRoadArena.id);
  const selectedArena: ArenaPreset = {
    ...basePreset,
    id: `${basePreset.id}_a${currentRoadArena.id}`,
    name: currentRoadArena.name,
    subtitle: currentRoadArena.unlockHint,
    theme: currentTheme,
    // Rewards follow progress on this level's road, not the arena's art theme.
    trophyReward: matchRewards.trophies,
    coinReward: matchRewards.coins,
    woodReward: matchRewards.wood,
    cardReward: matchRewards.cards,
  };
  const setSelectedArena = (_a: ArenaPreset) => {};
  const [activeMatchArena, setActiveMatchArena] = useState<ArenaPreset>(ARENA_PRESETS[0]);
  const [matchedOpponent, setMatchedOpponent] = useState<GeneratedOpponent | null>(null);
  const [recentResults, setRecentResults] = useState<('win' | 'loss')[]>([]);
  // Last battle's rewards, animated on the home screen when the player gets back there.
  const [homeRewardFx, setHomeRewardFx] = useState<HomeRewardDelta | null>(null);
  const [claimedRewardIds, setClaimedRewardIds] = useState<string[]>([]);
  const [storageReady, setStorageReady] = useState<boolean>(false);
  const [madMaxBonusClaimed, setMadMaxBonusClaimed] = useState<boolean>(false);
  const [lastDailyClaimAt, setLastDailyClaimAt] = useState<number>(0);
  const [sfxMuted, setSfxMutedState] = useState<boolean>(false);
  const [musicEnabled, setMusicEnabledState] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    loadGameProgress().then((saved) => {
      if (!active) return;
      if (saved) {
        if (typeof saved.madTrophies === 'number') {
          setCastleTrophies(typeof saved.trophies === 'number' ? saved.trophies : 0);
          setMadTrophies(saved.madTrophies);
          setGameMode(saved.gameMode === 'madmax' ? 'madmax' : 'castle');
        } else if (typeof saved.trophies === 'number') {
          // Old single ladder (castle arenas, then Mad Max): split it in two.
          const split = splitLegacyTrophies(saved.trophies);
          setCastleTrophies(split.castle);
          setMadTrophies(split.madmax);
          setGameMode(saved.trophies >= split.castle && split.madmax > 0 ? 'madmax' : 'castle');
        }
        if (saved.equipByMode && typeof saved.equipByMode === 'object') setEquipByMode(saved.equipByMode as Partial<Record<GameMode, (AmmoType | null)[]>>);
        if (typeof saved.coins === 'number') setCoins(saved.coins);
        if (typeof saved.wood === 'number') setWood(saved.wood);
        if (typeof saved.gems === 'number') setGems(saved.gems);
        if (saved.powerInv && typeof saved.powerInv.shield === 'number') setPowerInv({ shield: Math.max(0, saved.powerInv.shield), bomb: Math.max(0, saved.powerInv.bomb || 0) });
        if (Array.isArray(saved.playerCastle) && saved.playerCastle.length > 0) {
          setPlayerCastle(saved.playerCastle);
        }
        if (typeof saved.selectedRig === 'string') {
          setSelectedRig(normalizeWarRigId(saved.selectedRig));
        }
        const savedBoxes = decodeRigBoxes(saved.warRigBoxes);
        if (savedBoxes) {
          setWarRigBoxes(savedBoxes);
        } else if (typeof saved.warRigLevel === 'number' && saved.warRigLevel >= 1) {
          setWarRigBoxes(rigBoxesFromLegacyLevel(saved.warRigLevel));
        }
        if (Array.isArray(saved.rigCrewBoxes)) setRigCrewBoxes(saved.rigCrewBoxes);
        if (saved.rigBuild && typeof saved.rigBuild === 'object') {
          const now0 = Date.now();
          const live: Record<number, { start: number; end: number }> = {};
          for (const [k0, v] of Object.entries(saved.rigBuild)) {
            if (v && typeof v.end === 'number' && v.end > now0) live[Number(k0)] = { start: Number(v.start) || now0, end: v.end };
          }
          setRigBuild(live);
        }
        if (Array.isArray(saved.ownedUnits) && saved.ownedUnits.length > 0) {
          setOwnedUnits(saved.ownedUnits);
        }
        if (Array.isArray(saved.equippedIds) && saved.equippedIds.length > 0) {
          setEquippedIds(saved.equippedIds);
        }
        if (Array.isArray(saved.claimedRewardIds)) {
          setClaimedRewardIds(saved.claimedRewardIds);
        }
        if (Array.isArray(saved.recentResults)) {
          setRecentResults(saved.recentResults);
        }
        if (saved.madMaxBonusClaimed === true) setMadMaxBonusClaimed(true);
        if (typeof saved.lastDailyClaimAt === 'number') setLastDailyClaimAt(saved.lastDailyClaimAt);
      }
      setStorageReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    initAudio().then(() => {
      setSfxMutedState(isSfxMuted());
      // Boot sting for the loading screen; the splash is on screen by now.
      playSfx('startup');
    });
    initMusic().then(() => setMusicEnabledState(isMusicEnabled()));
  }, []);

  useEffect(() => {
    // Home-screen music: plays on the menu screen, stops on every other screen.
    setMenuMusicActive(phase === 'menu');
    // Never leave the rig engine rumbling outside an active battle.
    if (phase !== 'playing') stopEngineLoop();
  }, [phase]);


  useEffect(() => {
    if (!storageReady) return;
    saveGameProgress({
      trophies: castleTrophies,
      madTrophies,
      gameMode,
      equipByMode,
      coins,
      wood,
      gems,
      powerInv,
      playerCastle,
      selectedRig,
      warRigBoxes: encodeRigBoxes(warRigBoxes),
      rigCrewBoxes,
      rigBuild,
      ownedUnits,
      equippedIds,
      claimedRewardIds,
      recentResults,
      madMaxBonusClaimed,
      lastDailyClaimAt,
    });
  }, [
    storageReady,
    castleTrophies,
    madTrophies,
    gameMode,
    equipByMode,
    coins,
    wood,
    gems,
    powerInv,
    playerCastle,
    selectedRig,
    warRigBoxes,
    rigCrewBoxes,
    rigBuild,
    ownedUnits,
    equippedIds,
    claimedRewardIds,
    recentResults,
    madMaxBonusClaimed,
    lastDailyClaimAt,
  ]);

  // War Rig starter crew: the rig starts with two seats, so make sure two Mad Max heroes
  // come with it (castle heroes can't ride the rig). Only missing ones are given.
  useEffect(() => {
    if (!storageReady || selectedRig !== 'war_rig') return;
    const starters = RIG_STARTER_HEROES as readonly AmmoType[];
    const missing = starters.filter((id) => !ownedUnits.some((u) => u.defId === id));
    if (missing.length) {
      setOwnedUnits((prev) => [
        ...prev,
        ...missing.filter((id) => !prev.some((u) => u.defId === id)).map((id) => ({ defId: id, level: 1, cards: 0 })),
      ]);
    }
    const equippedCount = equippedIds.filter(Boolean).length;
    if (equippedCount < starters.length) {
      setEquippedIds((prev) => {
        const next = [...prev];
        for (const id of starters) {
          if (next.filter(Boolean).length >= starters.length) break;
          if (next.includes(id)) continue;
          const free = next.indexOf(null);
          if (free === -1) break;
          next[free] = id;
        }
        return next;
      });
    }
  }, [storageReady, selectedRig, ownedUnits, equippedIds]);

  // A War Rig seats one hero per deck box: grow the crew list to match the boxes (never
  // shrinks, so heroes stay equipped if the player switches back to the castle).
  useEffect(() => {
    if (!storageReady) return;
    const want = getCrewSlotCount(selectedRig === 'war_rig', rigBoxCount(warRigBoxes));
    if (equippedIds.length < want) {
      setEquippedIds((prev) => (prev.length >= want ? prev : [...prev, ...Array(want - prev.length).fill(null)]));
    }
  }, [storageReady, selectedRig, warRigBoxes, equippedIds.length]);

  // Mad Max welcome bonus: paid once per save. Waits for the save to load so a
  // returning Arena 29+ player is not paid again on every app launch.
  useEffect(() => {
    if (!storageReady || madMaxBonusClaimed || currentRoadArena.id < 29) return;
    setMadMaxBonusClaimed(true);
    setCoins((c) => c + 500);
    setWood((w) => w + 250);
    showCustomNotice(
      '🔥 MAD MAX UNLOCKED!',
      'Your War Rig Mk.I is ready! Welcome Bonus: +500 Coins & +250 Wood to upgrade your rig and Mad Max heroes.'
    );
  }, [storageReady, madMaxBonusClaimed, currentRoadArena.id, showCustomNotice]);

  const handleClaimDaily = useCallback(() => {
    const now = Date.now();
    if (now - lastDailyClaimAt < DAILY_REWARD_COOLDOWN_MS) return;
    setLastDailyClaimAt(now);
    setCoins((c) => c + DAILY_REWARD.coins);
    setWood((w) => w + DAILY_REWARD.wood);
    setGems((g) => g + DAILY_REWARD.gems);
    playSfx('claim');
    showCustomNotice(
      '🎁 DAILY REWARD',
      `+${DAILY_REWARD.coins} Coins, +${DAILY_REWARD.wood} Wood & +${DAILY_REWARD.gems} Gems! Come back tomorrow for more.`
    );
  }, [lastDailyClaimAt, showCustomNotice]);
  const [battleState, setBattleState] = useState<BattleState>(INITIAL_BATTLE_STATE);

  useEffect(() => {
    // Match result: victory march (or the short sting when music is off), defeat sting.
    if (phase === 'gameover' && battleState.winner) {
      if (battleState.winner === 'player') {
        if (!playVictoryMusic()) playSfx('victory');
      } else {
        playSfx('defeat');
      }
      return () => stopVictoryMusic();
    }
    return undefined;
  }, [phase, battleState.winner]);
  const [engineReady, setEngineReady] = useState<boolean>(false);
  const [debugError, setDebugError] = useState<string | null>(null);

  const webViewRef = useRef<any>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const rewardAppliedRef = useRef<boolean>(false);

  const sendToEngine = useCallback((msg: RNToWebMessage) => {
    const serialized = JSON.stringify(msg);
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage(serialized, '*');
    } else {
      webViewRef.current?.postMessage(serialized);
    }
  }, []);

  // Crew sent to battle. On the War Rig each hero sits in its chosen deck box, and only as
  // many heroes as there are boxes ride along.
  const playerCrewSpec = useMemo(() => {
    if (selectedRig !== 'war_rig') return buildCrewFromEquipped(ownedUnits, equippedIds.slice(0, CASTLE_CREW_SLOTS));
    const n = rigBoxCount(warRigBoxes);
    return buildCrewFromEquipped(
      ownedUnits,
      equippedIds.map((id, i) => (i < n ? id : null)),
      getRigCrewCoords(rigCrewBoxes, warRigBoxes)
    );
  }, [equippedIds, ownedUnits, rigCrewBoxes, selectedRig, warRigBoxes]);

  const handleSeatRigCrew = useCallback(
    (slotIdx: number, boxIdx: number) => {
      setRigCrewBoxes((prev) => {
        const cur = normalizeRigCrewBoxes(prev, warRigBoxes);
        const other = cur.indexOf(boxIdx);
        if (other !== -1) cur[other] = cur[slotIdx];
        cur[slotIdx] = boxIdx;
        return cur;
      });
    },
    [warRigBoxes]
  );

  const startMatch = useCallback(
    (arena: ArenaPreset) => {
      console.log('[App] startMatch:', arena.id, 'engineReady:', engineReady);
      setDebugError(null);
      rewardAppliedRef.current = false;
      setHomeRewardFx(null);

      const activeCrew = playerCrewSpec;
      const opp = generateOpponentMatch({
        playerCastle,
        playerCrew: activeCrew,
        playerTrophies: trophies,
        mode: gameMode,
        baseEnemyCrew: arena.enemyCrew,
        recentResults,
      });
      const matchArena: ArenaPreset = {
        ...arena,
        enemyName: opp.name,
        enemyTrophies: opp.trophies,
        enemyCastle: opp.castle,
        enemyCrew: opp.crew,
        aiAccuracy: opp.aiAccuracy,
        difficultyBucket: opp.bucket.id,
        enemyHpMult: opp.enemyHpMult,
        // Enemy rig matched to yours: same box count and materials or better (more on hard rolls).
        enemyRigKey: getEnemyEngineRigKey(
          getArenaForTrophies(trophies, gameMode).id,
          selectedRig === 'war_rig' ? warRigBoxes : undefined,
          opp.bucket.id === 'boss' || opp.bucket.id === 'stronger' ? 1 : 0
        ),
        ...getRigTerrain(getArenaForTrophies(trophies, gameMode).id, opp.bucket.id),
      };

      setMatchedOpponent(opp);
      setActiveMatchArena(matchArena);
      setBattleState({
        ...INITIAL_BATTLE_STATE,
        // Battle powers come from the saved stock (no free one per battle).
        shieldCharges: powerInvRef.current.shield,
        hullCannonCharges: powerInvRef.current.bomb,
        selectedAmmo: activeCrew[0]?.ammo ?? 'iron_ball',
        aliveCrewAmmos: activeCrew.map((c) => c.ammo),
        enemyCrew: (matchArena.enemyCrew ?? []).map((c) => ({ ammo: c.ammo, alive: true })),
        zoomedOut: false,
        ammoCounts: {
          iron_ball: AMMO_CONFIGS.iron_ball.count,
          goblin_bomber: AMMO_CONFIGS.goblin_bomber.count,
          archer: AMMO_CONFIGS.archer.count,
          wizard: AMMO_CONFIGS.wizard.count,
          frost_golem: AMMO_CONFIGS.frost_golem.count,
          pyro_drake: AMMO_CONFIGS.pyro_drake.count,
          scrap_raider: AMMO_CONFIGS.scrap_raider.count,
          frost_wastelander: AMMO_CONFIGS.frost_wastelander.count,
          crystal_breaker: AMMO_CONFIGS.crystal_breaker.count,
          lava_forged: AMMO_CONFIGS.lava_forged.count,
          wasteland_chief: AMMO_CONFIGS.wasteland_chief.count,
          ice_pickaxer: AMMO_CONFIGS.ice_pickaxer.count,
          arctic_harpooner: AMMO_CONFIGS.arctic_harpooner.count,
          frost_brawler: AMMO_CONFIGS.frost_brawler.count,
          steam_juggernaut: AMMO_CONFIGS.steam_juggernaut.count,
          drill_miner: AMMO_CONFIGS.drill_miner.count,
          crystal_miner: AMMO_CONFIGS.crystal_miner.count,
          sonic_striker: AMMO_CONFIGS.sonic_striker.count,
          iron_bastion: AMMO_CONFIGS.iron_bastion.count,
          plasma_gunner: AMMO_CONFIGS.plasma_gunner.count,
          amethyst_mage: AMMO_CONFIGS.amethyst_mage.count,
          scrap_cleaver: AMMO_CONFIGS.scrap_cleaver.count,
          chain_hooker: AMMO_CONFIGS.chain_hooker.count,
          magma_blaster: AMMO_CONFIGS.magma_blaster.count,
          forge_hammer: AMMO_CONFIGS.forge_hammer.count,
          molten_caster: AMMO_CONFIGS.molten_caster.count,
          crome_prophet: AMMO_CONFIGS.crome_prophet.count,
          dune_stalker: AMMO_CONFIGS.dune_stalker.count,
          water_keeper: AMMO_CONFIGS.water_keeper.count,
          magnet_scavenger: AMMO_CONFIGS.magnet_scavenger.count,
          wardrum_bruiser: AMMO_CONFIGS.wardrum_bruiser.count,
        },
      });
      // Matchmaking screen first; the battle loads once it says "Opponent Found!".
      setMatchmaking({ arena: matchArena, crew: activeCrew, startedAt: Date.now() });
    },
    [equippedIds, ownedUnits, playerCastle, playerCrewSpec, recentResults, selectedRig, trophies, warRigBoxes, gameMode]
  );

  // After matchmaking: open the battle (the engine rolls the tanks in, then the VS banner).
  const launchMatch = useCallback(
    (matchArena: ArenaPreset, activeCrew: CrewMemberSpec[]) => {
      setPhase('playing');
      setIntroLock(true);
      // The VS screen opens when the engine says both tanks have rolled in (INTRO_VS).
      vsPendingRef.current = true;
      if (engineReady) {
        sendToEngine({
          type: 'INIT_MATCH',
          arena: matchArena,
          arenaBgUri: ARENA_BACKGROUND_URIS[matchArena.theme],
          playerCastle,
          playerCrew: activeCrew,
          playerRig: getEngineRigKey(selectedRig, warRigBoxes),
          enemyRig: matchArena.enemyRigKey ?? getEnemyEngineRigKey(getArenaForTrophies(trophies, gameMode).id),
          playerRigHpMult: selectedRig === 'war_rig' ? getRigHpMult(warRigBoxes) : 1,
          ammoConfigs: AMMO_CONFIGS,
          blockStats: castleConfig.tierStats as Record<BlockMaterial, { hp: number; weight: number; color: string }>,
          collapseDamagePct: castleConfig.collapseDamagePct,
          speedMultiplier: computeCastleStats(playerCastle).speedMultiplier,
        });
      }
    },
    [engineReady, playerCastle, selectedRig, sendToEngine, trophies, warRigBoxes, gameMode]
  );

  useEffect(() => {
    if (engineReady && phase === 'playing') {
      sendToEngine({
        type: 'INIT_MATCH',
        arena: activeMatchArena,
        arenaBgUri: ARENA_BACKGROUND_URIS[activeMatchArena.theme],
        playerCastle,
        playerCrew: playerCrewSpec,
        playerRig: getEngineRigKey(selectedRig, warRigBoxes),
        enemyRig: activeMatchArena.enemyRigKey ?? getEnemyEngineRigKey(currentRoadArena.id),
        playerRigHpMult: selectedRig === 'war_rig' ? getRigHpMult(warRigBoxes) : 1,
        ammoConfigs: AMMO_CONFIGS,
        blockStats: castleConfig.tierStats as Record<BlockMaterial, { hp: number; weight: number; color: string }>,
        collapseDamagePct: castleConfig.collapseDamagePct,
        speedMultiplier: computeCastleStats(playerCastle).speedMultiplier,
      });
    }
  }, [activeMatchArena, currentRoadArena.id, engineReady, equippedIds, ownedUnits, phase, playerCastle, playerCrewSpec, selectedRig, sendToEngine, warRigBoxes]);

  const handleVsDone = useCallback(() => {
    setShowVsBanner(false);
    setIntroLock(false);
  }, []);
  // Safety: never leave the battle locked if the banner doesn't show (e.g. engine hiccup).
  useEffect(() => {
    if (!introLock) return;
    const t = setTimeout(() => setIntroLock(false), 9000);
    return () => clearTimeout(t);
  }, [introLock]);
  useEffect(() => {
    if (phase !== 'playing') setIntroLock(false);
  }, [phase]);

  const handleEngineMessage = useCallback(
    (rawData: string) => {
      let msg: WebToRNMessage;
      try {
        msg = JSON.parse(rawData) as WebToRNMessage;
      } catch {
        return;
      }

      if (msg.type === 'ENGINE_READY') {
        setEngineReady(true);
      } else if (msg.type === 'INTRO_VS') {
        if (vsPendingRef.current) {
          vsPendingRef.current = false;
          setShowVsBanner(true);
          playSfx('match_start');
        }
      } else if (msg.type === 'FPS_UPDATE') {
        // FPS is not shown anywhere; skipping the state update saves a full re-render every second.
      } else if (msg.type === 'AIM_UPDATE') {
        setBattleState((prev) => ({
          ...prev,
          aimAngleDeg: msg.angleDeg,
          aimPowerPct: msg.powerPct,
          isAiming: msg.isAiming,
        }));
      } else if (msg.type === 'SFX') {
        playSfx(msg.name);
      } else if (msg.type === 'SFX_PREPARE') {
        prepareSfx(msg.names);
      } else if (msg.type === 'MOVE_SOUND') {
        if (msg.moving) startEngineLoop(msg.intensity ?? 1, msg.water);
        else stopEngineLoop();
      } else if (msg.type === 'CREW_SELECTED') {
        setBattleState((prev) => ({
          ...prev,
          selectedAmmo: msg.ammo,
        }));
      } else if (msg.type === 'SHOT_FIRED') {
        if (Platform.OS !== 'web') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        }
        if (msg.owner === 'player') {
          setBattleState((prev) => ({
            ...prev,
            ammoCounts: {
              iron_ball: 99,
              goblin_bomber: 99,
              archer: 99,
              wizard: 99,
              frost_golem: 99,
              pyro_drake: 99,
              scrap_raider: 99,
              frost_wastelander: 99,
              crystal_breaker: 99,
              lava_forged: 99,
              wasteland_chief: 99,
              ice_pickaxer: 99,
              arctic_harpooner: 99,
              frost_brawler: 99,
              steam_juggernaut: 99,
              drill_miner: 99,
              crystal_miner: 99,
              sonic_striker: 99,
              iron_bastion: 99,
              plasma_gunner: 99,
              amethyst_mage: 99,
              scrap_cleaver: 99,
              chain_hooker: 99,
              magma_blaster: 99,
              forge_hammer: 99,
              molten_caster: 99,
              crome_prophet: 99,
              dune_stalker: 99,
              water_keeper: 99,
              magnet_scavenger: 99,
              wardrum_bruiser: 99,
            },
          }));
        }
      } else if (msg.type === 'GADGET_USED') {
        if (msg.owner === 'player') {
          // Each use spends one from the saved stock.
          setBattleState((prev) => ({
            ...prev,
            shieldCharges: msg.gadget === 'shield' ? Math.max(0, prev.shieldCharges - 1) : prev.shieldCharges,
            hullCannonCharges: msg.gadget === 'hull_cannon' ? Math.max(0, prev.hullCannonCharges - 1) : prev.hullCannonCharges,
          }));
          setPowerInv((inv) => (msg.gadget === 'shield'
            ? { ...inv, shield: Math.max(0, inv.shield - 1) }
            : { ...inv, bomb: Math.max(0, inv.bomb - 1) }));
        }
      } else if (msg.type === 'IMPACT') {
        if (Platform.OS !== 'web' && (msg.intensity > 0.35 || msg.destroyedCount > 0)) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        }
      } else if (msg.type === 'STATE_SYNC') {
        setBattleState((prev) => ({
          ...prev,
          playerHpPercent: msg.playerHpPercent,
          enemyHpPercent: msg.enemyHpPercent,
          playerShieldActive: msg.playerShieldActive,
          enemyShieldActive: msg.enemyShieldActive,
          blocksDestroyed: msg.blocksDestroyed,
          turn: msg.turn,
          round: msg.round,
          turnSecondsLeft: msg.turnSecondsLeft,
          isResolvingShot: msg.isResolvingShot,
          selectedAmmo: msg.selectedAmmo ?? prev.selectedAmmo,
          aliveCrewAmmos: msg.aliveCrewAmmos ?? prev.aliveCrewAmmos,
          enemyCrew: msg.enemyCrew ?? prev.enemyCrew,
          zoomedOut: !!msg.zoomedOut,
          moveFuelPct: msg.moveFuelPct ?? prev.moveFuelPct,
          winner: msg.winner,
        }));

        if (msg.winner && !rewardAppliedRef.current) {
          rewardAppliedRef.current = true;
          const mult = matchedOpponent?.bucket.rewardMultiplier ?? 1.0;
          const lossMult = matchedOpponent?.bucket.trophyLossMultiplier ?? 1.0;
          setRecentResults((prev) => [...prev.slice(-9), msg.winner === 'player' ? 'win' : 'loss']);
          if (msg.winner === 'player') {
            const fx = {
              trophies: Math.round(activeMatchArena.trophyReward * mult),
              coins: Math.round(activeMatchArena.coinReward * mult),
              wood: Math.round(activeMatchArena.woodReward * mult),
            };
            setHomeRewardFx({ id: Date.now(), win: true, ...fx });
            setTrophies((t) => t + fx.trophies);
            setCoins((c) => c + fx.coins);
            setWood((w) => w + fx.wood);
            // Award config-driven unit cards on victory (scaled by bucket multiplier)
            const cardsWon = Math.max(1, Math.round((activeMatchArena.cardReward ?? 2) * mult));
            setOwnedUnits((prev) => {
              if (prev.length === 0) return prev;
              const cardAdds: Partial<Record<AmmoType, number>> = {};
              for (let i = 0; i < cardsWon; i++) {
                const pick = prev[Math.floor(Math.random() * prev.length)].defId;
                cardAdds[pick] = (cardAdds[pick] ?? 0) + 1;
              }
              return prev.map((u) => (cardAdds[u.defId] ? { ...u, cards: u.cards + (cardAdds[u.defId] ?? 0) } : u));
            });
          } else {
            const lost = Math.min(trophiesRef.current, Math.round(10 * lossMult));
            setHomeRewardFx({ id: Date.now(), win: false, trophies: -lost, coins: 15, wood: 5 });
            setTrophies((t) => Math.max(0, t - Math.round(10 * lossMult)));
            setCoins((c) => c + 15);
            setWood((w) => w + 5);
          }
          setPhase('gameover');
        }
      }
    },
    [activeMatchArena, matchedOpponent, sendToEngine]
  );

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMsg = (e: MessageEvent) => {
      if (typeof e.data === 'string') handleEngineMessage(e.data);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [handleEngineMessage]);

  const handleSelectAmmo = useCallback(
    (ammo: AmmoType) => {
      setBattleState((prev) => ({ ...prev, selectedAmmo: ammo }));
      sendToEngine({ type: 'SELECT_AMMO', ammo });
    },
    [sendToEngine]
  );

  const handleActivateGadget = useCallback(
    (gadget: GadgetType) => {
      sendToEngine({ type: 'ACTIVATE_GADGET', gadget });
    },
    [sendToEngine]
  );

  const handleToggleSfx = useCallback(() => {
    const next = !isSfxMuted();
    setSfxMuted(next);
    setSfxMutedState(next);
    if (!next) playSfx('select');
  }, []);

  const handleToggleMusic = useCallback(() => {
    const next = !isMusicEnabled();
    setMusicEnabled(next);
    setMusicEnabledState(next);
  }, []);

  const handleBuildBlock = useCallback(
    (col: number, row: number, defId: string) => {
      const def = (castleConfig.blocks as Record<string, any>)[defId];
      if (!def) return;
      const arenaId = getArenaForTrophies(trophies, gameMode).id;
      const reqArena = (castleConfig.tierUnlockArenas as Record<string, number>)[def.tier] ?? 1;
      if (arenaId < reqArena) return;
      const stats = computeCastleStats(playerCastle);
      const check = canBuildSlot(playerCastle, col, row, stats.maxBlocks);
      if (!check.ok) return;
      const costWood = def.cost?.wood ?? 0;
      const costCoins = def.cost?.coins ?? 0;
      if (wood < costWood || coins < costCoins) return;
      playSfx('coin');

      const now = Date.now();
      if (costWood > 0) setWood((w) => w - costWood);
      if (costCoins > 0) setCoins((c) => c - costCoins);
      setPlayerCastle((prev) => [
        ...prev,
        {
          col,
          row,
          material: def.tier,
          defId,
          hasWindow: def.tier === 'stone',
          buildStartedAt: now,
          buildEndsAt: now + def.buildTimeSec * 1000,
        },
      ]);
    },
    [coins, playerCastle, trophies, wood, gameMode]
  );

  const handleFinishBuildWithGems = useCallback(
    (col: number, row: number, gemCost: number) => {
      if (gems < gemCost) return;
      playSfx('gem');
      setGems((g) => g - gemCost);
      setPlayerCastle((prev) =>
        prev.map((c) =>
          c.col === col && c.row === row ? { ...c, buildEndsAt: Date.now() - 1 } : c
        )
      );
    },
    [gems]
  );

  const handleRemoveCell = useCallback(
    (col: number, row: number) => {
      const check = canRemoveBlock(playerCastle, col, row);
      if (!check.ok) return;
      const nextCastle = playerCastle.filter((c) => !(c.col === col && c.row === row));
      setPlayerCastle(nextCastle);
      setWood((w) => w + 25);

      // Castle -> Units sync: auto-unequip excess units if max slots dropped
      const newStats = computeCastleStats(nextCastle);
      const maxSlots = slotsFromCastleLevel(newStats.level);
      setEquippedIds((prev) =>
        prev.map((id, idx) => (idx >= maxSlots ? null : id))
      );
    },
    [playerCastle]
  );

  const handleDebugCastle = useCallback((action: 'add_res' | 'finish_all' | 'max_castle' | 'reset_castle') => {
    if (action === 'add_res') {
      setCoins((c) => c + 500);
      setWood((w) => w + 300);
      setGems((g) => g + 20);
    } else if (action === 'finish_all') {
      setPlayerCastle((prev) => prev.map((c) => ({ ...c, buildEndsAt: Date.now() - 1 })));
      setRigBuild({});
    } else if (action === 'reset_castle') {
      setPlayerCastle(DEFAULT_PLAYER_CASTLE);
      const maxSlots = slotsFromCastleLevel(computeCastleStats(DEFAULT_PLAYER_CASTLE).level);
      setEquippedIds((prev) => prev.map((id, idx) => (idx >= maxSlots ? null : id)));
    } else if (action === 'max_castle') {
      setPlayerCastle([
        { col: 1, row: 0, material: 'reinforced', hasWindow: true },
        { col: 1, row: 1, material: 'reinforced', hasWindow: true },
        { col: 1, row: 2, material: 'reinforced', hasWindow: true },
      ]);
    }
  }, []);

  const grantRoadRewards = useCallback((rewards: ArenaReward[]) => {
    const fresh = rewards.filter((r) => !claimedRewardIds.includes(r.id));
    if (fresh.length === 0) return;
    playSfx('claim');
    setClaimedRewardIds((prev) => [...prev, ...fresh.map((r) => r.id)]);
    for (const rw of fresh) {
      if (rw.type === 'coins') setCoins((c) => c + rw.amount);
      else if (rw.type === 'wood') setWood((w) => w + rw.amount);
      else if (rw.type === 'gems') setGems((g) => g + rw.amount);
      else if (rw.type === 'unit_card' || rw.type === 'chest') {
        setOwnedUnits((prev) => {
          if (prev.length === 0) return prev;
          const pick = prev[Math.floor(Math.random() * prev.length)].defId;
          return prev.map((u) => (u.defId === pick ? { ...u, cards: u.cards + (rw.type === 'chest' ? 3 : 2) } : u));
        });
        if (rw.type === 'chest') setCoins((c) => c + 150);
      } else if (rw.type === 'power') {
        setCoins((c) => c + rw.amount * 5);
      }
    }
  }, [claimedRewardIds]);

  const handleEquipSlot = useCallback((slotIdx: number, unitId: AmmoType | null) => {
    if (unitId) {
      if (selectedRig === 'war_rig' && isCastleOnlyHero(unitId)) {
        showCustomNotice('Mad Max Mode', 'Castle heroes cannot be equipped on the War Rig. Use Mad Max heroes!');
        return;
      }
      if (selectedRig === 'castle' && !isCastleOnlyHero(unitId)) {
        showCustomNotice('Castle Mode', 'Mad Max heroes can only be equipped on the War Rig (Arena 29+).');
        return;
      }
    }
    setEquippedIds((prev) => prev.map((id, i) => (i === slotIdx ? unitId : id)));
  }, [selectedRig]);

  // Castle crew: trade the heroes of two slots (one of them may be empty).
  const handleSwapSlots = useCallback((from: number, to: number) => {
    setEquippedIds((prev) => {
      if (from === to || from >= prev.length || to >= prev.length) return prev;
      const next = [...prev];
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    });
  }, []);

  const handleBuyUnit = useCallback(
    (unitId: AmmoType) => {
      const arenaIdx = Math.max(0, getArenaForTrophies(trophies, gameMode).id - 1);
      if (!canBuyHero(unitId, ownedUnits, coins, arenaIdx)) return;
      const { unlockCoins } = getHeroUnlockRequirement(unitId);
      setCoins((c) => c - unlockCoins);
      playSfx('unlock');
      setOwnedUnits((prev) => [...prev, { defId: unitId, level: 1, cards: 0 }]);
      const cLvl = computeCastleStats(playerCastle).level;
      const openSlot = equippedIds.findIndex(
        (id, i) =>
          id === null &&
          getSlotUnlockState(i, cLvl, arenaIdx, selectedRig === 'war_rig' ? rigBoxCount(warRigBoxes) : undefined).status === 'open'
      );
      if (openSlot !== -1) {
        setEquippedIds((prev) => prev.map((id, i) => (i === openSlot ? unitId : id)));
      }
    },
    [coins, trophies, ownedUnits, playerCastle, equippedIds, selectedRig, warRigBoxes, gameMode]
  );

  const handleUpgradeUnit = useCallback(
    (unitId: AmmoType) => {
      const target = ownedUnits.find((u) => u.defId === unitId);
      if (!target || !canUpgradeUnit(target, coins)) return;
      const cost = getUpgradeCost(target.level);
      setCoins((c) => c - cost.coins);
      playSfx('coin');
      setOwnedUnits((prev) =>
        prev.map((u) =>
          u.defId === unitId ? { ...u, level: u.level + 1, cards: u.cards - cost.cards } : u
        )
      );
    },
    [coins, ownedUnits]
  );

  const handleUpgradeCell = useCallback(
    (col: number, row: number) => {
      const existing = playerCastle.find((c) => c.col === col && c.row === row);
      if (!existing) {
        if (wood < 50) return;
        setWood((w) => w - 50);
        setPlayerCastle((prev) => [...prev, { col, row, material: row === 2 ? 'roof' : 'wood' }]);
        return;
      }
      if (existing.material === 'wood' && coins >= 100) {
        const reqArena = (castleConfig.tierUnlockArenas as Record<string, number>).stone ?? 2;
        if (getArenaForTrophies(trophies, gameMode).id < reqArena) return;
        setCoins((c) => c - 100);
        setPlayerCastle((prev) =>
          prev.map((c) =>
            c.col === col && c.row === row ? { ...c, material: 'stone', hasWindow: true } : c
          )
        );
        return;
      }
      if (existing.material === 'stone' && coins >= 250) {
        const reqArena = (castleConfig.tierUnlockArenas as Record<string, number>).reinforced ?? 4;
        if (getArenaForTrophies(trophies, gameMode).id < reqArena) return;
        setCoins((c) => c - 250);
        setPlayerCastle((prev) =>
          prev.map((c) =>
            c.col === col && c.row === row ? { ...c, material: 'reinforced', hasWindow: false } : c
          )
        );
      }
    },
    [coins, playerCastle, trophies, wood, gameMode]
  );

  const handleQuitToMenu = useCallback(() => {
    stopEngineLoop();
    sendToEngine({ type: 'DISPOSE_MATCH' });
    setEngineReady(false);
    setPhase('menu');
  }, [sendToEngine]);

  // Level select (the button beside BATTLE): switch to the chosen main level,
  // with its own crew line-up. The home screen then shows that level.
  const chooseLevel = useCallback(
    (m: GameMode) => {
      setLevelSelectOpen(false);
      if (m === 'madmax' && !madMaxUnlocked) return;
      if (m !== gameModeRef.current) {
        const from = gameModeRef.current;
        setEquipByMode((prev) => ({ ...prev, [from]: equippedIds }));
        const saved = equipByMode[m];
        if (saved) setEquippedIds(saved);
        setGameMode(m);
      }
    },
    [equipByMode, equippedIds, madMaxUnlocked]
  );
  const levelSelectOverlay = levelSelectOpen ? (
    <LevelSelectScreen
      castleTrophies={castleTrophies}
      madTrophies={madTrophies}
      currentMode={gameMode}
      onSelect={chooseLevel}
      onClose={() => setLevelSelectOpen(false)}
    />
  ) : null;

  const matchmakingOverlay = matchmaking ? (
    <MatchmakingScreen
      playerName="Commander"
      playerTrophies={trophies}
      playerRank={getArenaForTrophies(trophies, gameMode).name}
      playerAvatar={matchmaking.crew[0]?.ammo ?? 'iron_ball'}
      playerCrew={matchmaking.crew.map((c) => c.ammo)}
      enemyName={matchmaking.arena.enemyName}
      enemyTrophies={matchmaking.arena.enemyTrophies}
      enemyRank={getArenaForTrophies(matchmaking.arena.enemyTrophies, gameMode).name}
      enemyCrew={matchmaking.arena.enemyCrew.map((c) => c.ammo)}
      startedAt={matchmaking.startedAt}
      onFound={() => {
        // launch once, even if the screen re-mounts
        if (matchmaking.launched) return;
        setMatchmaking((m) => (m ? { ...m, launched: true } : m));
        launchMatch(matchmaking.arena, matchmaking.crew);
      }}
      ready={phase === 'playing' && engineReady}
      onDone={() => setMatchmaking(null)}
    />
  ) : null;

  // Game-style popup used by every screen (bonuses, daily reward, equip rules).
  const noticeOverlay = customNotice ? (
    <View style={styles.noticeBackdrop}>
      <View style={styles.noticeCard}>
        <View style={styles.noticeHeader}>
          <OutlineText style={styles.noticeTitle} strokeWidth={2}>
            {customNotice.title}
          </OutlineText>
        </View>
        <Text style={styles.noticeMessage}>{customNotice.message}</Text>
        <TouchableOpacity
          onPress={() => setCustomNotice(null)}
          activeOpacity={0.85}
          style={styles.noticeButton}
          accessibilityRole="button"
        >
          <OutlineText style={styles.noticeButtonText} strokeWidth={1.6}>OK</OutlineText>
        </TouchableOpacity>
      </View>
    </View>
  ) : null;

  if (phase === 'menu') {
    return (
      <View style={styles.root}>
        <StatusBar style="light" hidden />
        <MainMenu
          rewardFx={homeRewardFx}
          onRewardFxDone={() => setHomeRewardFx(null)}
          trophies={trophies}
          gameMode={gameMode}
          winReward={matchRewards}
          powerInv={powerInv}
          onBuyPowerPack={(pack) => {
            if (gems < pack.gems) return;
            playSfx('claim');
            setGems((g) => g - pack.gems);
            setPowerInv((inv) => (pack.kind === 'shield' ? { ...inv, shield: inv.shield + pack.amount } : { ...inv, bomb: inv.bomb + pack.amount }));
          }}
          onBuyGemPack={(pack) => {
            if (gems < pack.gems) return;
            playSfx('claim');
            setGems((g) => g - pack.gems);
            if (pack.kind === 'coins') setCoins((c) => c + pack.amount);
            else setWood((w) => w + pack.amount);
          }}
          ownedUnits={ownedUnits}
          coins={coins}
          wood={wood}
          gems={gems}
          playerCastle={playerCastle}
          selectedRig={shownRig}
          warRigBoxes={warRigBoxes}
          selectedArenaId={selectedArena.id}
          arenaTheme={selectedArena.theme}
          sfxMuted={sfxMuted}
          musicEnabled={musicEnabled}
          onToggleSfx={handleToggleSfx}
          onToggleMusic={handleToggleMusic}
          onSelectArena={setSelectedArena}
          onOpenBuilder={() => setPhase('builder')}
          onOpenUnits={() => setPhase('units')}
          onOpenRoad={() => setPhase('road')}
          onOpenLeaderboard={() => setPhase('leaderboard')}
          onOpenProfile={() => setPhase('profile')}
          unitsBadgeCount={countUpgradableUnits(ownedUnits, coins)}
          castleBadgeCount={wood >= 50 && computeCastleStats(playerCastle).builtCount < computeCastleStats(playerCastle).maxBlocks ? 1 : 0}
          roadBadgeCount={getClaimableRewards(trophies, claimedRewardIds, gameMode).length}
          onDevAction={(act) => {
            if (act === 'coins') setCoins((c) => c + 5000);
            else if (act === 'wood') setWood((w) => w + 5000);
            else if (act === 'gems') setGems((g) => g + 100);
            else if (act === 'cards') setOwnedUnits((prev) => prev.map((u) => ({ ...u, cards: u.cards + 10 })));
            else if (act === 'unlock_all') {
              setOwnedUnits((prev) => {
                const next = [...prev];
                for (const id of ALL_HERO_IDS) {
                  if (!next.some((u) => u.defId === id)) next.push({ defId: id, level: 1, cards: 5 });
                }
                return next;
              });
            } else if (act === 'madmax') {
              setCastleTrophies((t) => Math.max(t, MADMAX_UNLOCK_TROPHIES));
              setLevelSelectOpen(true);
            }
            else if (act === 'trophies_500') setTrophies((t) => t + 500);
            else if (act === 'reset') {
              setCastleTrophies(0);
              setMadTrophies(0);
              setGameMode('castle');
              setEquipByMode({});
              setCoins(150);
              setWood(100);
              setPowerInv({ ...STARTING_POWERS });
              setGems(10);
              setPlayerCastle(DEFAULT_PLAYER_CASTLE);
              setSelectedRig('castle');
              setWarRigBoxes(DEFAULT_RIG_BOXES);
              setRigCrewBoxes(DEFAULT_RIG_CREW_BOXES);
              setOwnedUnits([
                { defId: 'iron_ball', level: 1, cards: 2 },
                { defId: 'goblin_bomber', level: 1, cards: 2 },
              ]);
              setEquippedIds(['iron_ball', 'goblin_bomber', null, null, null, null]);
              setClaimedRewardIds([]);
              setRecentResults([]);
              setMadMaxBonusClaimed(false);
              setLastDailyClaimAt(0);
            }
          }}
          onStartBattle={() => startMatch(selectedArena)}
          canSwitchLevel={madMaxUnlocked}
          onSwitchLevel={() => setLevelSelectOpen(true)}
          dailyReadyAt={lastDailyClaimAt + DAILY_REWARD_COOLDOWN_MS}
          onClaimDaily={handleClaimDaily}
        />
        {levelSelectOverlay}
        {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}
        {noticeOverlay}
        {matchmakingOverlay}
      </View>
    );
  }

  if (phase === 'profile') {
    return (
      <View style={styles.root}>
        <StatusBar style="light" hidden />
        <ProfileScreen
          trophies={trophies}
          ownedUnits={ownedUnits}
          equippedIds={equippedIds}
          recentResults={recentResults}
          onBack={() => setPhase('menu')}
        />
      </View>
    );
  }

  if (phase === 'leaderboard') {
    return (
      <View style={styles.root}>
        <StatusBar style="light" hidden />
        <LeaderboardScreen
          trophies={trophies}
          onBack={() => setPhase('menu')}
        />
        {noticeOverlay}
        {matchmakingOverlay}
      </View>
    );
  }

  if (phase === 'road') {
    return (
      <View style={styles.root}>
        <StatusBar style="light" hidden />
        <TrophyRoadScreen
          trophies={trophies}
          mode={gameMode}
          coins={coins}
          wood={wood}
          gems={gems}
          claimedIds={claimedRewardIds}
          onClaimReward={(rw) => grantRoadRewards([rw])}
          onClaimAll={(rws) => grantRoadRewards(rws)}
          onDebugTrophies={(delta) => setTrophies((t) => Math.max(0, t + delta))}
          onBack={() => setPhase('menu')}
        />
        {noticeOverlay}
        {matchmakingOverlay}
      </View>
    );
  }

  if (phase === 'units') {
    const unlockedArenaIdx = Math.max(0, getArenaForTrophies(trophies, gameMode).id - 1);
    return (
      <View style={styles.root}>
        <StatusBar style="light" hidden />
        <UnitsScreen
          selectedRig={shownRig}
          warRigBoxes={warRigBoxes}
          coins={coins}
          castleLevel={computeCastleStats(playerCastle).level}
          floorsCount={Math.max(1, Math.min(3, playerCastle.length))}
          topMaterial={[2, 1, 0].map((r) => playerCastle.find((c) => c.row === r)).find(Boolean)?.material ?? 'wood'}
          bottomMaterial={playerCastle.find((c) => c.row === 0)?.material ?? 'wood'}
          arenaIndex={unlockedArenaIdx}
          arenaTheme={selectedArena.theme}
          ownedUnits={ownedUnits}
          equippedIds={equippedIds}
          rigCrewBoxes={rigCrewBoxes}
          onSeatRigCrew={handleSeatRigCrew}
          onEquipSlot={handleEquipSlot}
          onSwapSlots={handleSwapSlots}
          onBuyUnit={handleBuyUnit}
          onUpgradeUnit={handleUpgradeUnit}
          gems={gems}
          onBuyCards={(unitId, cards, gemCost) => {
            if (gems < gemCost || gemCost !== cards * GEMS_PER_CARD) return;
            playSfx('claim');
            setGems((g) => g - gemCost);
            setOwnedUnits((prev) => prev.map((u) => (u.defId === unitId ? { ...u, cards: u.cards + cards } : u)));
          }}
          onOpenCastle={() => setPhase('builder')}
          onBack={() => setPhase('menu')}
        />
        {noticeOverlay}
        {matchmakingOverlay}
      </View>
    );
  }

  if (phase === 'builder') {
    return (
      <View style={styles.root}>
        <StatusBar style="light" hidden />
        <CastleBuilder
          coins={coins}
          wood={wood}
          gems={gems}
          arenaTheme={selectedArena.theme}
          arenaIndex={getArenaForTrophies(trophies, gameMode).id}
          castle={playerCastle}
          selectedRig={shownRig}
          warRigBoxes={warRigBoxes}
          onSelectRig={setSelectedRig}
          onAddRigBox={(cell: number) => {
            if (rigBoxCount(warRigBoxes) >= MAX_RIG_BOXES) return;
            // only where the placement rules allow and the floor is unlocked
            if (!getRigBuildOptions(warRigBoxes, getArenaForTrophies(trophies, gameMode).id).open.includes(cell)) return;
            const cost = getAddBoxCost(rigBoxCount(warRigBoxes));
            if (coins < cost.coins || wood < cost.wood) return;
            // nothing goes on top of a box that is still being built
            if (cell >= 5 && rigBuild[cell - 5] && rigBuild[cell - 5].end > Date.now()) return;
            setCoins((c) => c - cost.coins);
            setWood((w) => w - cost.wood);
            setWarRigBoxes((b) => (b[cell] ? b : addRigBoxAt(b, cell)));
            // a new box takes longer the bigger the rig gets
            const now = Date.now();
            const sec = Math.min(60, 4 + rigBoxCount(warRigBoxes) * 2);
            setRigBuild((m) => ({ ...m, [cell]: { start: now, end: now + sec * 1000 } }));
          }}
          onUpgradeRigBox={(index: number) => {
            const mat = warRigBoxes[index];
            const up = mat ? RIG_NEXT_MATERIAL[mat] : null;
            if (!up) return;
            if (coins < up.coins || wood < up.wood) return;
            if (rigBuild[index] && rigBuild[index].end > Date.now()) return;
            setCoins((c) => c - up.coins);
            setWood((w) => w - up.wood);
            setWarRigBoxes((b) => b.map((m, i) => (i === index ? up.next : m)));
            const now = Date.now();
            const sec = up.next === 'green' ? 45 : 20;
            setRigBuild((m) => ({ ...m, [index]: { start: now, end: now + sec * 1000 } }));
          }}
          rigBuild={rigBuild}
          onFinishRigWithGems={(index: number, gemCost: number) => {
            if (gems < gemCost) return;
            playSfx('gem');
            setGems((g) => g - gemCost);
            setRigBuild((m) => {
              const next = { ...m };
              delete next[index];
              return next;
            });
          }}
          onBuildBlock={handleBuildBlock}
          onFinishWithGems={handleFinishBuildWithGems}
          onRemoveCell={handleRemoveCell}
          onUpgradeCell={handleUpgradeCell}
          onDebugAction={handleDebugCastle}
          onBack={() => setPhase('menu')}
        />
        {noticeOverlay}
        {matchmakingOverlay}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" hidden />
      {Platform.OS === 'web' ? (
        <iframe
          ref={iframeRef}
          srcDoc={ENGINE_HTML}
          style={{ width: '100%', height: '100%', border: 'none' }}
          title="Castle Busters"
          allow="autoplay"
        />
      ) : (
        <NativeWebView
          ref={webViewRef}
          source={{ html: ENGINE_HTML, baseUrl: '' }}
          style={styles.webview}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          androidLayerType="hardware"
          onLoadStart={() => console.log('[WebView] onLoadStart')}
          onLoadEnd={() => {
            console.log('[WebView] onLoadEnd -> sending INIT_MATCH');
            setEngineReady(true);
            sendToEngine({
              type: 'INIT_MATCH',
              arena: activeMatchArena,
              arenaBgUri: ARENA_BACKGROUND_URIS[activeMatchArena.theme],
              playerCastle,
              playerCrew: playerCrewSpec,
              playerRig: getEngineRigKey(selectedRig, warRigBoxes),
              enemyRig: activeMatchArena.enemyRigKey ?? getEnemyEngineRigKey(currentRoadArena.id),
              playerRigHpMult: selectedRig === 'war_rig' ? getRigHpMult(warRigBoxes) : 1,
              ammoConfigs: AMMO_CONFIGS,
              blockStats: castleConfig.tierStats as Record<BlockMaterial, { hp: number; weight: number; color: string }>,
              collapseDamagePct: castleConfig.collapseDamagePct,
              speedMultiplier: computeCastleStats(playerCastle).speedMultiplier,
            });
          }}
          onError={(syntheticEvent: any) => {
            const msg = syntheticEvent?.nativeEvent?.description || 'WebView load error';
            console.error('[WebView] onError:', msg);
            setDebugError(msg);
          }}
          onMessage={(event: WebViewMessageEvent) => handleEngineMessage(event.nativeEvent.data)}
        />
      )}

      {!(phase === 'gameover' && battleState.winner) && (
      <BattleHUD
        state={battleState}
        playerTrophies={trophies}
        enemyName={activeMatchArena.enemyName}
        enemyTrophies={activeMatchArena.enemyTrophies}
        unitLevels={Object.fromEntries(ownedUnits.map((u) => [u.defId, u.level]))}
        onSelectAmmo={handleSelectAmmo}
        onActivateGadget={handleActivateGadget}
        gems={gems}
        onBuyGadget={(g) => {
          // Out of this power: buy one more with gems (added to the saved stock).
          if (gems < GADGET_REFILL_GEMS) return;
          playSfx('claim');
          setGems((v) => v - GADGET_REFILL_GEMS);
          setPowerInv((inv) => (g === 'shield' ? { ...inv, shield: inv.shield + 1 } : { ...inv, bomb: inv.bomb + 1 }));
          setBattleState((prev) => (g === 'shield'
            ? { ...prev, shieldCharges: prev.shieldCharges + 1 }
            : { ...prev, hullCannonCharges: prev.hullCannonCharges + 1 }));
        }}
        onMoveBoat={(dir) => sendToEngine({ type: 'MOVE_BOAT', dir })}
        onToggleZoom={() => sendToEngine({ type: 'TOGGLE_ZOOM' })}
        onQuit={handleQuitToMenu}
        sfxMuted={sfxMuted}
        onToggleSfx={handleToggleSfx}
      />
      )}

      {introLock && phase === 'playing' && (
        // swallows every touch (buttons and aiming) until the VS banner has finished
        <View style={[StyleSheet.absoluteFill, { zIndex: 100, elevation: 100 }]} pointerEvents="auto" onStartShouldSetResponder={() => true} />
      )}

      {showVsBanner && phase === 'playing' && (
        <VsMatchupBanner
          playerTrophies={trophies}
          enemyName={activeMatchArena.enemyName}
          enemyTrophies={activeMatchArena.enemyTrophies}
          arenaName={activeMatchArena.name}
          strengthLabel={matchedOpponent?.bucket.label}
          strengthColor={matchedOpponent?.bucket.color}
          playerCrew={playerCrewSpec}
          enemyCrew={activeMatchArena.enemyCrew}
          onDone={handleVsDone}
        />
      )}

      {phase === 'gameover' && battleState.winner && (
        <MatchResultModal
          winner={battleState.winner}
          mvpAmmo={battleState.selectedAmmo}
          trophyReward={
            battleState.winner === 'player'
              ? Math.round(activeMatchArena.trophyReward * (matchedOpponent?.bucket.rewardMultiplier ?? 1))
              : -Math.round(10 * (matchedOpponent?.bucket.trophyLossMultiplier ?? 1))
          }
          coinReward={Math.round(activeMatchArena.coinReward * (matchedOpponent?.bucket.rewardMultiplier ?? 1))}
          woodReward={Math.round(activeMatchArena.woodReward * (matchedOpponent?.bucket.rewardMultiplier ?? 1))}
          blocksDestroyed={battleState.blocksDestroyed}
          turns={battleState.round}
          onDoubleRewards={() => {
            // the home screen's count-up should show the doubled coins / wood too
            setHomeRewardFx((fx) => (fx ? { ...fx, coins: fx.coins * 2, wood: fx.wood * 2 } : fx));
            if (battleState.winner === 'player') {
              const mult = matchedOpponent?.bucket.rewardMultiplier ?? 1;
              setCoins((c) => c + Math.round(activeMatchArena.coinReward * mult));
              setWood((w) => w + Math.round(activeMatchArena.woodReward * mult));
            } else {
              setCoins((c) => c + 15);
              setWood((w) => w + 5);
            }
          }}
          onRematch={() => startMatch(selectedArena)}
          onMenu={handleQuitToMenu}
        />
      )}
      {noticeOverlay}
      {matchmakingOverlay}
      {debugError && (
        <View style={{ position: 'absolute', bottom: 20, left: 20, right: 20, backgroundColor: '#991b1b', padding: 12, borderRadius: 10 }}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>Error: {debugError}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  noticeBackdrop: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    justifyContent: 'center', alignItems: 'center', padding: 24, zIndex: 9999,
  },
  noticeCard: {
    width: '100%', maxWidth: 380, backgroundColor: '#2B2F3D',
    borderRadius: 16, borderWidth: 3, borderBottomWidth: 7, borderColor: '#8A91A8',
    alignItems: 'center', overflow: 'hidden', paddingBottom: 18,
  },
  noticeHeader: {
    alignSelf: 'stretch', alignItems: 'center', backgroundColor: '#FFC800',
    borderBottomWidth: 3, borderColor: '#A88400', paddingVertical: 10, marginBottom: 14,
  },
  noticeTitle: { color: '#FFFFFF', fontSize: 18, letterSpacing: 0.5, textAlign: 'center' },
  noticeMessage: {
    color: '#F1F5F9', fontSize: 13.5, fontWeight: '700', textAlign: 'center',
    lineHeight: 20, marginBottom: 16, paddingHorizontal: 20,
  },
  noticeButton: {
    backgroundColor: '#3CC13B', borderRadius: 10, borderWidth: 3, borderBottomWidth: 6,
    borderColor: '#1F7F1E', paddingHorizontal: 34, paddingVertical: 6,
  },
  noticeButtonText: { color: '#FFFFFF', fontSize: 16, letterSpacing: 0.5 },
  root: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  webview: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
});
