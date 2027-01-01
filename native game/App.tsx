import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Linking, Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import unitsConfigJson from './src/features/units/unitsConfig.json';
import { buildSeconds, BUILD_WEIGHT } from './src/features/castle/buildTimes';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { BATTLE_POWERS_ON, GADGET_REFILL_GEMS, GemPack, PowerPack } from './src/features/economy/gemShop';
import { AppText as Text } from './src/components/GameText';
import { BattleHUD } from './src/components/BattleHUD';
import { BUILDER_LEVELS, builderSeconds, castleJobs, toBuilderLevel } from './src/features/castle/arenaBuilders';
import { CastleBuilder } from './src/components/CastleBuilder';
import { LeaderboardScreen } from './src/components/LeaderboardScreen';
import { ProfileScreen } from './src/components/ProfileScreen';
import { DEFAULT_PROFILE } from './src/features/profile';
import { MainMenu } from './src/components/MainMenu';
import { closePopup, useHome } from './src/components/homeState';
import { Later } from './src/components/Later';
import { HomeRewardDelta } from './src/components/HomeRewardFx';
import { MatchResultModal } from './src/components/MatchResultModal';
import MatchmakingScreen from './src/components/MatchmakingScreen';
import { ServerNotice } from './src/api/types';
import { DAILY_COOLDOWN_MS } from './src/store/dailyReward';
import { AccountPopup } from './src/components/AccountPopup';
import { useAccount } from './src/store/accountStore';
import { useGameTurn } from './src/store/login';
import { useCastle } from './src/store/castleStore';
import { nextNotice, useConfig } from './src/store/configStore';
import { STARTING_LINE_UP, STARTING_UNITS, useHeroes } from './src/store/heroStore';
import { usePlayer } from './src/store/playerStore';
import { questCtx, useQuests } from './src/store/questStore';
import { EMPTY_RECORD } from './src/features/battleRecord';
import { EMPTY_HISTORY, withCurrent } from './src/features/economy/questHistory';
import { BattleResult, leftBattle, settleBattle } from './src/store/battleResult';
import { loadSavedGame, startAutoSave } from './src/store/saveGame';
import { startPlayClock } from './src/store/playClock';
import { startServerSync } from './src/store/serverSync';
import { useSettingsCopy } from './src/store/settingsStore';
import { useWallet } from './src/store/walletStore';
import { WorldSwitch } from './src/components/WorldSwitch';
import { SplashScreen } from './src/components/SplashScreen';
import { ConfirmPopup, NoticePopup } from './src/components/GamePopup';
import { useFonts } from 'expo-font';
import { GAME_FONT, GAME_FONT_FILE } from './src/components/GameText';
import { TrophyRoadScreen } from './src/components/TrophyRoadScreen';
import { UnitsScreen } from './src/components/UnitsScreen';
import { VsMatchupBanner } from './src/components/VsMatchupBanner';
import { getCastleArenaTheme, getMadmaxArenaTheme,
  ArenaReward,
  GameMode,
  MADMAX_UNLOCK_TROPHIES,
  getArenaForTrophies,
  getClaimableRewards,
  getMatchRewards,
} from './src/features/arenas/arenaRules';
import castleConfig from './src/features/castle/castleConfig.json';
import { currentCastle, currentRig } from './src/features/castle/inProgress';
import {
  BLOCK_UPGRADES,
  canBuildSlot,
  getNextSlots,
  computeCastleStats,
} from './src/features/castle/castleRules';
import {
  getEnemyEngineRigKey,
  getEngineRigKey,
  DEFAULT_RIG_BOXES,
  getRigBuildCost,
  isRigWingCell,
  isRigTowerCell,
  isRigTowerTopCell,
  rigSeatCount,
  addRigBoxAt,
  getRigBuildOptions,
  getRigHpMult,
  RIG_NEXT_MATERIAL,
  RIG_MATERIAL_UNLOCK_ARENA,
  DEFAULT_RIG_CREW_BOXES,
  RIG_STARTER_HEROES,
  getRigCrewCoords,
  normalizeRigCrewBoxes,
  getCrewSlotCount,
  CASTLE_CREW_SLOTS,
  RigBoxes,
  WarRigId,
} from './src/features/castle/warRigsConfig';
import { battlePlans } from './src/features/castle/castlePlan';
import { ALL_HERO_IDS, UPGRADE_RULES, buildCrewFromEquipped, canBuyHero, canUpgradeUnit, countUpgradableUnits, getHeroUnlockRequirement, getSlotUnlockState, fixCrewForWorld, getHeroWorld, OwnedUnit, getUpgradeCostForSteps, maxUpgradeSteps, getTrainSecondsForSteps, HeroTraining } from './src/features/units/unitsRules';
import {
  addCardsToUnits,
  dealCards,
  SPARE_CARD_COINS,
  getReadyHeroCards,
  GrantedCard, RoadGrant,
  heroCardId,
  isHeroCardClaimed,
  mergeCards,
  PendingCards,
  pendingCardsOf,
} from './src/features/units/heroCards';
import { GeneratedOpponent, generateOpponentMatch } from './src/matchmaking/botCastleGenerator';
import { ENEMY_TEAM_MEMORY, enemyTeamKey } from './src/matchmaking/enemyCrew';
import { ENEMY_STYLES } from './src/matchmaking/enemyStyles';
import {
  asBoss,
  BattleGoal,
  battlesToBoss,
  BOSS_REWARD_MULT,
  bossBucket,
  computeWinBonus,
  goalMet,
  rollBattleGoal,
  streakPct,
  WinBonus,
} from './src/matchmaking/battleExtras';
import {
  AMMO_CONFIGS,
  ARENA_PRESETS,
  DEFAULT_PLAYER_CASTLE,
} from './src/game/castleLayouts';
import { ENGINE_HTML } from './src/game/engineHtml';
import { ARENA_BACKGROUND_URIS } from './src/game/arenaBackgrounds';
import { PAINTED_BG_URIS } from './src/features/arenas/roadJungleBg';
import { chestLoot } from './src/features/arenas/chestTiers';
import { setAim } from './src/utils/aimStore';
import {
  dailyTasksReadyCount,
  weeklyReadyCount,
  getDailyBonus,
  getTaskDef,
  getTaskReward,
  freshDailyTasks,
  freshWeeklyQuests,
  rollDailyTasks,
  rollWeeklyQuests,
} from './src/features/economy/dailyTasks';
import { QuestsScreen } from './src/components/QuestsScreen';
import { buzz, buzzForBattle, hapticsEnabled, initHaptics, setHapticsEnabled } from './src/utils/haptics';
import { getGameSettings, initGameSettings, setGameSetting } from './src/utils/gameSettings';
import { askReminderPermission, cancelReminders, scheduleReminders } from './src/utils/reminders';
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

// The game's state lives in src/store. These functions never change, so no hook has to list them.
const { earn, spend, reset: resetWallet, setPowerInv } = useWallet.getState();
const { setProfile, setTrophies, setBestTrophies, setGameMode, setRecentResults, setRecentEnemyTeams, setBattlesPlayed, setWinStreak, setRecord, setOpenBattle } = usePlayer.getState();
const { setPlayerCastle, setBuilderLevel, setBuilderUpgrade, setSelectedRig, setWarRigBoxes, setRigBuild, setRigCrewBoxes } = useCastle.getState();
const { setOwnedUnits, setEquippedIds, setEquipByMode, setHeroTraining, setPendingCards } = useHeroes.getState();
const { setDailyTasks, setWeeklyQuests, setQuestHistory, setClaimedRewardIds, setLastDailyClaimAt, setDailyClaim, setMadMaxBonusClaimed, bumpTask } = useQuests.getState();

const rosterKey = (crew?: { ammo: string; alive: boolean }[]) => (crew ?? []).map((c) => c.ammo + (c.alive ? 1 : 0)).join();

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
    venomfin_reaver: AMMO_CONFIGS.venomfin_reaver.count,
    kraken_corsair: AMMO_CONFIGS.kraken_corsair.count,
    lurefin_siren: AMMO_CONFIGS.lurefin_siren.count,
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
    cactus_gunslinger: AMMO_CONFIGS.cactus_gunslinger.count,
    harpy_warrior: AMMO_CONFIGS.harpy_warrior.count,
    lava_golem: AMMO_CONFIGS.lava_golem.count,
    mantis_blade: AMMO_CONFIGS.mantis_blade.count,
    mummy_pharaoh: AMMO_CONFIGS.mummy_pharaoh.count,
    pumpkin_scarecrow: AMMO_CONFIGS.pumpkin_scarecrow.count,
    scorpion_queen: AMMO_CONFIGS.scorpion_queen.count,
    sea_queen: AMMO_CONFIGS.sea_queen.count,
    sea_witch: AMMO_CONFIGS.sea_witch.count,
    serpent_harpy: AMMO_CONFIGS.serpent_harpy.count,
    snail_warrior: AMMO_CONFIGS.snail_warrior.count,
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
  // The game's own font, so every phone shows the same letters (not its own system font).
  // A failed load just falls back to the system font.
  const [fontReady, fontError] = useFonts({ [GAME_FONT]: GAME_FONT_FILE });
  // The server's last answer, read from the phone (not the network), so the splash starts with its poster.
  const [configRead, setConfigRead] = useState(false);
  useEffect(() => {
    useConfig.getState().load().finally(() => setConfigRead(true));
  }, []);
  const turn = useGameTurn((g) => g.turn);
  if ((!fontReady && !fontError) || !configRead) return <View style={{ flex: 1, backgroundColor: '#0f172a' }} />;
  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: '#0f172a' }}>
      {Platform.OS === 'android' && <NavigationBar hidden style="light" />}
      <SafeGameFrame>
        {/* (a login or logout puts another player's game on the phone: everything starts anew) */}
        <GameApp key={turn} />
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
  // hero whose details the Units screen opens with (null = none)
  const [unitsHero, setUnitsHero] = useState<AmmoType | null>(null);
  // (read inside engine messages, which arrive in a callback made earlier)
  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [showVsBanner, setShowVsBanner] = useState<boolean>(false);
  // From battle start until the VS banner is gone, taps on buttons and aiming do nothing.
  const [introLock, setIntroLock] = useState<boolean>(false);
  // Pre-battle "Searching for opponent" screen (holds the match it found).
  const [matchmaking, setMatchmaking] = useState<{ arena: ArenaPreset; crew: CrewMemberSpec[]; startedAt: number; launched?: boolean } | null>(null);
  const vsPendingRef = useRef(false);
  // Castle and Mad Max are two main levels with ONE shared trophy count.
  const trophies = usePlayer((p) => p.trophies);
  const gameMode = usePlayer((p) => p.gameMode);
  const gameModeRef = useRef<GameMode>('castle');
  gameModeRef.current = gameMode;
  const madMaxUnlocked = trophies >= MADMAX_UNLOCK_TROPHIES;
  // Each level remembers its own crew line-up.
  const equipByMode = useHeroes((h) => h.equipByMode);
  // the mode the clouds are taking the player to (null = no change running)
  const [switchingTo, setSwitchingTo] = useState<GameMode | null>(null);
  const trophiesRef = useRef(0);
  trophiesRef.current = trophies;
  const coins = useWallet((w) => w.coins);
  const wood = useWallet((w) => w.wood);
  const gems = useWallet((w) => w.gems);
  // Owned shields / bombs, kept across battles. Starts at 1 each, once.
  const powerInv = useWallet((w) => w.powerInv);
  const playerCastle = useCastle((c) => c.playerCastle);
  const selectedRig = useCastle((c) => c.selectedRig);
  const warRigBoxes = useCastle((c) => c.warRigBoxes);
  // War rig boxes under construction (cell index -> start/end ms); like castle floors,
  // building takes time and gems finish it at once.
  const rigBuild = useCastle((c) => c.rigBuild);
  // Hero upgrade = training: cards and coins are paid at the start, the level goes up when the timer ends.
  const heroTraining = useHeroes((h) => h.heroTraining);
  // the castle has one builder; each level (bought with gems) makes him quicker
  const builderLevel = useCastle((c) => c.builderLevel);
  const builderUpgrade = useCastle((c) => c.builderUpgrade);
  // Which deck box each equipped crew slot rides in (War Rig only).
  const rigCrewBoxes = useCastle((c) => c.rigCrewBoxes);
  const ownedUnits = useHeroes((h) => h.ownedUnits);
  const equippedIds = useHeroes((h) => h.equippedIds);
  const currentRoadArena = getArenaForTrophies(trophies, gameMode);
  const [customNotice, setCustomNotice] = useState<{ title: string; message: string } | null>(null);

  // Notice from the server: comes up when the player gets to the home page, never in the middle of something.
  const [serverNotice, setServerNotice] = useState<ServerNotice | null>(null);
  const closeServerNotice = () => {
    if (serverNotice) useConfig.getState().markNoticeSeen(serverNotice);
    setServerNotice(nextNotice());
  };

  const [accountOpen, setAccountOpen] = useState(false);
  // The server does not take the login any more: asked for once, on the home page.
  const needLogin = useAccount((a) => a.needLogin);
  const askedLogin = useRef(false);
  useEffect(() => {
    if (!needLogin) askedLogin.current = false;
    else if (!askedLogin.current && !showSplash && phase === 'menu') {
      askedLogin.current = true;
      setAccountOpen(true);
    }
  }, [needLogin, showSplash, phase]);

  const showCustomNotice = useCallback((title: string, message: string) => {
    setCustomNotice({ title, message });
  }, []);

  // The game was closed in a battle: its result is in the numbers already, the home page tells it.
  const [closedBattle, setClosedBattle] = useState<BattleResult | null>(null);
  useEffect(() => {
    if (!closedBattle || showSplash || phase !== 'menu' || customNotice) return;
    setClosedBattle(null);
    const { win, trophies: got, coins: c, wood: w } = closedBattle;
    const parts = [
      got ? `${got > 0 ? '+' : ''}${got} trophies` : '',
      c ? `+${c} coins` : '',
      w ? `+${w} wood` : '',
    ].filter(Boolean).join(', ');
    showCustomNotice(
      win ? 'Battle Won!' : 'Battle Lost',
      win || c
        ? `Your last battle was over when the game closed: ${parts}.`
        : `The game was closed during a battle. That counts as a loss${parts ? `: ${parts}` : ''}, and your win streak ended.`
    );
  }, [closedBattle, showSplash, phase, customNotice, showCustomNotice]);

  // The rig the arena requires, used for rendering right away so a save that is still
  // syncing selectedRig never shows the castle at Mad Max levels.
  const shownRig: WarRigId = gameMode === 'madmax' ? 'war_rig' : 'castle';
  useEffect(() => {
    const requiredRig = gameMode === 'madmax' ? 'war_rig' : 'castle';
    if (selectedRig !== requiredRig) {
      setSelectedRig(requiredRig);
    }
  }, [gameMode, selectedRig]);
  const currentTheme: ArenaPreset['theme'] =
    currentRoadArena.id >= 29
      ? getMadmaxArenaTheme(currentRoadArena.id)
      : getCastleArenaTheme(currentRoadArena.id);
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
  const recentResults = usePlayer((p) => p.recentResults);
  const recentEnemyTeams = usePlayer((p) => p.recentEnemyTeams);
  const lastEnemyRef = useRef<GeneratedOpponent | null>(null);
  // Boss every 5th battle, bonus goal of this battle, and the win streak.
  const battlesPlayed = usePlayer((p) => p.battlesPlayed);
  const winStreak = usePlayer((p) => p.winStreak);
  const [battleGoal, setBattleGoal] = useState<BattleGoal | null>(null);
  const [isBossMatch, setIsBossMatch] = useState(false);
  const [winBonus, setWinBonus] = useState<WinBonus | null>(null);
  // for the result screen: the hero that did the most damage, his part of it, and the enemy blocks broken
  const [resultFacts, setResultFacts] = useState<{ mvp: AmmoType | null; damagePct: number; blocks: number }>({ mvp: null, damagePct: 0, blocks: 0 });
  const [powersUsed, setPowersUsed] = useState(0);
  const powersUsedRef = useRef(0);
  const lastGoalKindRef = useRef<BattleGoal['kind'] | undefined>(undefined);
  // Last battle's rewards, animated on the home screen when the player gets back there.
  const [homeRewardFx, setHomeRewardFx] = useState<HomeRewardDelta | null>(null);
  const claimedRewardIds = useQuests((q) => q.claimedRewardIds);
  // Cards won in battle wait here until the player claims them on the home page.
  const pendingCards = useHeroes((h) => h.pendingCards);
  // Always the latest values, so a fast double tap can never claim the same card twice.
  const pendingCardsRef = useRef<PendingCards>(pendingCards);
  pendingCardsRef.current = pendingCards;
  const claimedIdsRef = useRef<string[]>(claimedRewardIds);
  claimedIdsRef.current = claimedRewardIds;
  const ownedUnitsRef = useRef<OwnedUnit[]>(ownedUnits);
  ownedUnitsRef.current = ownedUnits;
  const [storageReady, setStorageReady] = useState<boolean>(false);
  const serverConfig = useConfig((c) => c.config); // (a notice can come in while the home page is open)
  useEffect(() => {
    if (phase === 'menu' && !showSplash && !homeRewardFx) setServerNotice((shown) => shown ?? nextNotice());
  }, [phase, showSplash, homeRewardFx, serverConfig]);
  // Castle heroes only fight in the castle arenas, Mad Max heroes only on the War Rig.
  // Whatever put a wrong hero in the line-up (an old save, a purchase), it is taken out here.
  const crewSeats = gameMode === 'madmax' ? rigSeatCount(warRigBoxes) : CASTLE_CREW_SLOTS;
  const isSeatOpen = useCallback(
    (seat: number) => gameMode === 'madmax' || getSlotUnlockState(seat, playerCastle).status === 'open',
    [gameMode, playerCastle]
  );
  useEffect(() => {
    if (!storageReady) return;
    setEquippedIds((prev) => fixCrewForWorld(prev, ownedUnits, gameMode, crewSeats, isSeatOpen));
  }, [storageReady, gameMode, equippedIds, ownedUnits, crewSeats, isSeatOpen]);
  const madMaxBonusClaimed = useQuests((q) => q.madMaxBonusClaimed);
  const lastDailyClaimAt = useQuests((q) => q.lastDailyClaimAt);
  // Daily Quests: empty until the save is loaded, then the day's list (its star from trophies).
  const dailyTasks = useQuests((q) => q.dailyTasks);
  const weeklyQuests = useQuests((q) => q.weeklyQuests);
  const questHistory = useQuests((q) => q.questHistory);
  const profile = usePlayer((p) => p.profile);
  const profileAvatar: AmmoType = profile.avatar ?? (gameMode === 'madmax' ? 'scrap_raider' : 'iron_ball');
  const [sfxMuted, setSfxMutedState] = useState<boolean>(false);
  const [musicEnabled, setMusicEnabledState] = useState<boolean>(true);
  const [hapticsOn, setHapticsOnState] = useState<boolean>(true);
  const [gameSettings, setGameSettingsState] = useState(getGameSettings());
  useEffect(() => {
    useSettingsCopy.setState({
      sfx: !sfxMuted,
      music: musicEnabled,
      haptics: hapticsOn,
      performance: gameSettings.performance,
      notifications: gameSettings.notifications,
    });
  }, [sfxMuted, musicEnabled, hapticsOn, gameSettings]);

  useEffect(() => {
    let active = true;
    let stopSaving: (() => void) | undefined;
    let stopClock: (() => void) | undefined;
    let stopSync: (() => void) | undefined;
    loadSavedGame().then((closed) => {
      if (!active) return;
      setClosedBattle(closed);
      setStorageReady(true);
      stopSaving = startAutoSave();
      stopClock = startPlayClock(); // (before the sync: leaving the game counts the time first, then sends it)
      stopSync = startServerSync();
    });
    return () => {
      active = false;
      stopClock?.();
      stopSaving?.();
      stopSync?.();
    };
  }, []);

  useEffect(() => {
    initAudio().then(() => {
      setSfxMutedState(isSfxMuted());
      // Boot sting for the loading screen; the splash is on screen by now.
      playSfx('startup');
    });
    initMusic().then(() => setMusicEnabledState(isMusicEnabled()));
    initHaptics().then(setHapticsOnState);
    initGameSettings().then((v) => {
      setGameSettingsState(v);
      // reminders are only set while the game is closed; ask for permission once on first start
      cancelReminders();
      if (v.notifications) askReminderPermission();
    });
  }, []);

  useEffect(() => {
    // Home-screen music: plays on the menu screen, stops on every other screen.
    setMenuMusicActive(phase === 'menu');
    // (leaving the home page closes what was open on it, and it rests until it is seen again)
    useHome.setState(phase === 'menu' ? { covered: false } : { covered: true, popup: null, shop: null });
    // Never leave the rig engine rumbling outside an active battle.
    if (phase !== 'playing') stopEngineLoop();
  }, [phase]);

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
    const want = getCrewSlotCount(selectedRig === 'war_rig', rigSeatCount(warRigBoxes));
    if (equippedIds.length < want) {
      setEquippedIds((prev) => (prev.length >= want ? prev : [...prev, ...Array(want - prev.length).fill(null)]));
    }
  }, [storageReady, selectedRig, warRigBoxes, equippedIds.length]);

  // Mad Max welcome bonus: paid once per save. Waits for the save to load so a
  // returning Arena 29+ player is not paid again on every app launch.
  useEffect(() => {
    if (!storageReady || madMaxBonusClaimed || currentRoadArena.id < 29) return;
    setMadMaxBonusClaimed(true);
    buzz('reward');
    earn({ coins: 500, wood: 250 });
    showCustomNotice(
      'Mad Max Unlocked!',
      'Your War Rig Mk.I is ready! Welcome Bonus: +500 Coins & +250 Wood to upgrade your rig and Mad Max heroes.'
    );
  }, [storageReady, madMaxBonusClaimed, currentRoadArena.id, showCustomNotice]);

  // Daily Quests: the day's list once the save (trophies, powers) is in, and a new one
  // at local midnight, even while the game stays open.
  useEffect(() => {
    if (!storageReady) return;
    const roll = () => {
      setDailyTasks((prev) => rollDailyTasks(prev, questCtx()));
      setWeeklyQuests((prev) => rollWeeklyQuests(prev, questCtx()));
    };
    roll();
    const id = setInterval(roll, 30000);
    return () => clearInterval(id);
  }, [storageReady]);

  const handleClaimTask = useCallback((taskId: string) => {
    const cur = rollDailyTasks(dailyTasks, questCtx());
    const t = cur.tasks.find((x) => x.id === taskId);
    const def = t && getTaskDef(t);
    if (!t || !def || t.claimed || t.have < def.target) {
      if (cur !== dailyTasks) setDailyTasks(cur);
      return false;
    }
    const r = getTaskReward(def, trophiesRef.current);
    earn({ coins: r.coins, wood: r.wood, gems: r.gems });
    playSfx('claim');
    buzz('reward');
    setDailyTasks({ ...cur, tasks: cur.tasks.map((x) => (x.id === taskId ? { ...x, claimed: true } : x)) });
    return true;
  }, [dailyTasks]);

  const handleClaimWeekly = useCallback((taskId: string) => {
    const cur = rollWeeklyQuests(weeklyQuests, questCtx());
    const t = cur.tasks.find((x) => x.id === taskId);
    const def = t && getTaskDef(t);
    if (!t || !def || t.claimed || t.have < def.target) {
      if (cur !== weeklyQuests) setWeeklyQuests(cur);
      return false;
    }
    const r = getTaskReward(def, trophiesRef.current);
    earn({ coins: r.coins, wood: r.wood, gems: r.gems });
    playSfx('claim');
    buzz('reward');
    setWeeklyQuests({ ...cur, tasks: cur.tasks.map((x) => (x.id === taskId ? { ...x, claimed: true } : x)) });
    return true;
  }, [weeklyQuests]);

  const handleClaimTaskBonus = useCallback(() => {
    const cur = rollDailyTasks(dailyTasks, questCtx());
    if (cur.bonusClaimed || !cur.tasks.every((x) => x.claimed)) {
      if (cur !== dailyTasks) setDailyTasks(cur);
      return false;
    }
    const bonus = getDailyBonus(cur);
    const coinsWon = bonus.coins;
    earn({ coins: coinsWon, gems: bonus.gems });
    const { power } = bonus;
    if (power) setPowerInv((inv) => ({ ...inv, [power]: inv[power] + 1 }));
    playSfx('claim');
    buzz('reward');
    setDailyTasks({ ...cur, bonusClaimed: true });
    return true;
  }, [dailyTasks]);
  // (after the rewards have flown to the counters: the notice would hide them)
  const handleBonusCollected = useCallback(() => {
    const { coins: c, gems: g, power } = getDailyBonus(dailyTasks);
    setTimeout(() => showCustomNotice(
      'All Quests Done!',
      `+${c} Coins${power ? `, +${g} Gems & +1 Shield` : ` & +${g} Gems`}! New quests tomorrow.`
    ), 1500);
  }, [dailyTasks, showCustomNotice]);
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
  /** The result of this battle, once it is decided (the screen for it comes a little later). */
  const decidedRef = useRef<{ result: BattleResult; bonus: WinBonus | null } | null>(null);
  /** Trophies a lost (or left) battle costs. */
  const battleLoss = Math.round(10 * (matchedOpponent?.bucket.trophyLossMultiplier ?? 1));
  /** Castle, rig and crew of the current battle, fixed when it is matched. */
  const matchLoadoutRef = useRef<{ castle: CastleCell[]; boxes: RigBoxes; crew: CrewMemberSpec[] } | null>(null);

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
    const ids = fixCrewForWorld(equippedIds, ownedUnits, gameMode, crewSeats, isSeatOpen);
    if (gameMode !== 'madmax') return buildCrewFromEquipped(ownedUnits, ids.slice(0, CASTLE_CREW_SLOTS));
    return buildCrewFromEquipped(
      ownedUnits,
      ids,
      getRigCrewCoords(rigCrewBoxes, warRigBoxes)
    );
  }, [equippedIds, ownedUnits, rigCrewBoxes, gameMode, crewSeats, warRigBoxes, isSeatOpen]);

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
      decidedRef.current = null;
      setHomeRewardFx(null);

      const activeCrew = playerCrewSpec;
      const castle = currentCastle(playerCastle);
      const boxes = currentRig(warRigBoxes, rigBuild);
      matchLoadoutRef.current = { castle, boxes, crew: activeCrew };
      const boss = battlesToBoss(battlesPlayed) === 0;
      const opp = generateOpponentMatch({
        playerCastle: castle,
        playerCrew: activeCrew,
        playerTrophies: trophies,
        mode: gameMode,
        baseEnemyCrew: arena.enemyCrew,
        recentResults,
        recentTeams: recentEnemyTeams,
        lastStyle: lastEnemyRef.current?.style,
        lastShift: lastEnemyRef.current?.shift,
        forceBucket: boss ? bossBucket(battlesPlayed, recentResults) : undefined,
      });
      if (boss) opp.bucket = asBoss(opp.bucket);
      lastEnemyRef.current = opp;
      // A boss is a goal of its own; other battles sometimes get a bonus goal.
      const goal = boss
        ? null
        : rollBattleGoal({
            crewSize: activeCrew.length,
            mode: gameMode,
            coinReward: arena.coinReward,
            powers: BATTLE_POWERS_ON ? useWallet.getState().powerInv.shield + useWallet.getState().powerInv.bomb : 0,
            played: battlesPlayed,
            lastKind: lastGoalKindRef.current,
          });
      if (goal) lastGoalKindRef.current = goal.kind;
      setBattleGoal(goal);
      setIsBossMatch(boss);
      setWinBonus(null);
      powersUsedRef.current = 0;
      setPowersUsed(0);
      const teamKey = enemyTeamKey(opp.crew.map((c) => c.ammo));
      setRecentEnemyTeams((prev) => [...prev, teamKey].slice(-ENEMY_TEAM_MEMORY));
      const matchArena: ArenaPreset = {
        ...arena,
        enemyName: opp.name,
        enemyTrophies: opp.trophies,
        enemyCastle: opp.castle,
        enemyCrew: opp.crew,
        aiAccuracy: opp.aiAccuracy,
        difficultyBucket: opp.bucket.id,
        enemyHpMult: opp.enemyHpMult,
        enemyStyle: opp.style,
        enemyShift: opp.shift,
        // Enemy rig matched to yours: same box count and materials or better (more on hard rolls).
        enemyRigKey: getEnemyEngineRigKey(
          getArenaForTrophies(trophies, gameMode).id,
          selectedRig === 'war_rig' ? boxes : undefined,
          opp.bucket.id === 'boss' || opp.bucket.id === 'stronger' ? 1 : 0
        ),
        ...getRigTerrain(getArenaForTrophies(trophies, gameMode).id, opp.bucket.id),
      };

      setMatchedOpponent(opp);
      setActiveMatchArena(matchArena);
      setBattleState({
        ...INITIAL_BATTLE_STATE,
        // Battle powers come from the saved stock (no free one per battle).
        shieldCharges: useWallet.getState().powerInv.shield,
        hullCannonCharges: useWallet.getState().powerInv.bomb,
        selectedAmmo: activeCrew[0]?.ammo ?? 'iron_ball',
        aliveCrewAmmos: activeCrew.map((c) => c.ammo),
        frozenAmmos: [],
        enemyCrew: (matchArena.enemyCrew ?? []).map((c) => ({ ammo: c.ammo, alive: true })),
        zoomedOut: false,
        ammoCounts: {
          iron_ball: AMMO_CONFIGS.iron_ball.count,
          goblin_bomber: AMMO_CONFIGS.goblin_bomber.count,
          archer: AMMO_CONFIGS.archer.count,
          wizard: AMMO_CONFIGS.wizard.count,
          frost_golem: AMMO_CONFIGS.frost_golem.count,
          pyro_drake: AMMO_CONFIGS.pyro_drake.count,
          venomfin_reaver: AMMO_CONFIGS.venomfin_reaver.count,
          kraken_corsair: AMMO_CONFIGS.kraken_corsair.count,
          lurefin_siren: AMMO_CONFIGS.lurefin_siren.count,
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
          cactus_gunslinger: AMMO_CONFIGS.cactus_gunslinger.count,
          harpy_warrior: AMMO_CONFIGS.harpy_warrior.count,
          lava_golem: AMMO_CONFIGS.lava_golem.count,
          mantis_blade: AMMO_CONFIGS.mantis_blade.count,
          mummy_pharaoh: AMMO_CONFIGS.mummy_pharaoh.count,
          pumpkin_scarecrow: AMMO_CONFIGS.pumpkin_scarecrow.count,
          scorpion_queen: AMMO_CONFIGS.scorpion_queen.count,
          sea_queen: AMMO_CONFIGS.sea_queen.count,
          sea_witch: AMMO_CONFIGS.sea_witch.count,
          serpent_harpy: AMMO_CONFIGS.serpent_harpy.count,
          snail_warrior: AMMO_CONFIGS.snail_warrior.count,
        },
      });
      // Matchmaking screen first; the battle loads once it says "Opponent Found!".
      setMatchmaking({ arena: matchArena, crew: activeCrew, startedAt: Date.now() });
    },
    [equippedIds, ownedUnits, playerCastle, playerCrewSpec, recentResults, recentEnemyTeams, battlesPlayed, selectedRig, trophies, warRigBoxes, rigBuild, gameMode]
  );

  // Everything the engine needs for this battle. The castle, rig and crew are the ones the
  // battle was matched with, so nothing that finishes at home changes a running battle.
  const initMatchMsg = (matchArena: ArenaPreset, crew: CrewMemberSpec[]): RNToWebMessage => {
    const castle = matchLoadoutRef.current?.castle ?? currentCastle(playerCastle);
    const boxes = matchLoadoutRef.current?.boxes ?? currentRig(warRigBoxes, rigBuild);
    return {
      type: 'INIT_MATCH',
      performanceMode: getGameSettings().performance,
      arena: matchArena,
      arenaBgUri: PAINTED_BG_URIS[matchArena.theme] ?? ARENA_BACKGROUND_URIS[matchArena.theme],
      playerCastle: castle,
      castlePlans: battlePlans(castle, matchArena.enemyCastle),
      playerCrew: crew,
      playerRig: getEngineRigKey(selectedRig, boxes),
      enemyRig: matchArena.enemyRigKey ?? getEnemyEngineRigKey(getArenaForTrophies(trophies, gameMode).id),
      playerRigHpMult: selectedRig === 'war_rig' ? getRigHpMult(boxes) : 1,
      ammoConfigs: AMMO_CONFIGS,
      blockStats: castleConfig.tierStats as Record<BlockMaterial, { hp: number; weight: number; color: string }>,
      collapseDamagePct: castleConfig.collapseDamagePct,
      speedMultiplier: computeCastleStats(castle).speedMultiplier,
    };
  };

  // After matchmaking: open the battle (the engine rolls the tanks in, then the VS banner).
  const launchMatch = useCallback(
    (matchArena: ArenaPreset, activeCrew: CrewMemberSpec[]) => {
      setPhase('playing');
      setIntroLock(true);
      // The VS screen opens when the engine says both tanks have rolled in (INTRO_VS).
      vsPendingRef.current = true;
      if (engineReady) {
        sendToEngine(initMatchMsg(matchArena, activeCrew));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [engineReady, playerCastle, selectedRig, sendToEngine, trophies, warRigBoxes, rigBuild, gameMode]
  );

  useEffect(() => {
    if (engineReady && phase === 'playing') {
      sendToEngine(initMatchMsg(activeMatchArena, matchLoadoutRef.current?.crew ?? playerCrewSpec));
    }
    // Only a new battle (or a reloaded engine) sends this: a hero finishing its training
    // in the middle of a battle must not start it over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMatchArena, engineReady, phase]);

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

      buzzForBattle(msg);
      if (msg.type === 'ENGINE_READY') {
        setEngineReady(true);
      } else if (msg.type === 'INTRO_VS') {
        if (vsPendingRef.current) {
          vsPendingRef.current = false;
          // from here on the battle counts, also when the game is closed in it
          setOpenBattle({ loss: battleLoss });
          setShowVsBanner(true);
          playSfx('match_start');
        }
      } else if (msg.type === 'FPS_UPDATE') {
        // FPS is not shown anywhere; skipping the state update saves a full re-render every second.
      } else if (msg.type === 'AIM_UPDATE') {
        // The numbers go to the aim badge only; the screen itself changes just when aiming starts or ends.
        setAim(msg.angleDeg, msg.powerPct);
        setBattleState((prev) => (prev.isAiming === msg.isAiming
          ? prev
          : { ...prev, aimAngleDeg: msg.angleDeg, aimPowerPct: msg.powerPct, isAiming: msg.isAiming }));
      } else if (msg.type === 'SFX') {
        playSfx(msg.name);
      } else if (msg.type === 'SFX_PREPARE') {
        prepareSfx(msg.names);
      } else if (msg.type === 'MOVE_SOUND') {
        if (msg.moving) startEngineLoop(msg.intensity ?? 1, msg.water);
        else stopEngineLoop();
      } else if (msg.type === 'CREW_SELECTED') {
        setBattleState((prev) => (prev.selectedAmmo === msg.ammo ? prev : { ...prev, selectedAmmo: msg.ammo }));
      } else if (msg.type === 'SHOT_FIRED') {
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
              venomfin_reaver: 99,
              kraken_corsair: 99,
              lurefin_siren: 99,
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
              cactus_gunslinger: 99,
              harpy_warrior: 99,
              lava_golem: 99,
              mantis_blade: 99,
              mummy_pharaoh: 99,
              pumpkin_scarecrow: 99,
              scorpion_queen: 99,
              sea_queen: 99,
              sea_witch: 99,
              serpent_harpy: 99,
              snail_warrior: 99,
            },
          }));
        }
      } else if (msg.type === 'GADGET_USED') {
        if (msg.owner === 'player') {
          powersUsedRef.current += 1;
          setPowersUsed(powersUsedRef.current);
          bumpTask('powers');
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
          maxRounds: msg.maxRounds ?? prev.maxRounds,
          turnSecondsLeft: msg.turnSecondsLeft,
          isResolvingShot: msg.isResolvingShot,
          selectedAmmo: msg.selectedAmmo ?? prev.selectedAmmo,
          // Same list as before = same object, so the hero bars do not redraw every second.
          aliveCrewAmmos: msg.aliveCrewAmmos && msg.aliveCrewAmmos.join() !== prev.aliveCrewAmmos?.join() ? msg.aliveCrewAmmos : prev.aliveCrewAmmos,
          frozenAmmos: (msg.frozenAmmos ?? []).join() !== (prev.frozenAmmos ?? []).join() ? msg.frozenAmmos ?? [] : prev.frozenAmmos,
          enemyCrew: msg.enemyCrew && rosterKey(msg.enemyCrew) !== rosterKey(prev.enemyCrew) ? msg.enemyCrew : prev.enemyCrew,
          zoomedOut: !!msg.zoomedOut,
          moveFuelPct: msg.moveFuelPct ?? prev.moveFuelPct,
          winner: msg.winner,
        }));

        // The result is worked out the moment the battle is decided and kept in the save, so closing
        // the game before the result screen loses nothing. It is paid when that screen opens.
        if (msg.decided && !rewardAppliedRef.current && !decidedRef.current && phaseRef.current === 'playing') {
          const win = msg.decided === 'player';
          const mvp = msg.mvp ?? null;
          setResultFacts({ mvp, damagePct: msg.mvpDamagePct ?? 0, blocks: msg.enemyBlocksDown ?? 0 });
          const tasks: BattleResult['tasks'] = {
            play: 1,
            heroes_down: (msg.enemyCrew ?? []).filter((u) => !u.alive).length,
            blocks: msg.enemyBlocksDown ?? 0,
          };
          if (win) tasks.win = 1;
          if (win && gameModeRef.current === 'madmax') tasks.mm_win = 1;
          if (win) {
            const mult = matchedOpponent?.bucket.rewardMultiplier ?? 1.0;
            const baseCoins = Math.round(activeMatchArena.coinReward * mult);
            const bonus = computeWinBonus({
              boss: isBossMatch,
              goal: battleGoal,
              facts: {
                heroesAlive: msg.aliveCrewAmmos?.length ?? 0,
                round: msg.round,
                castleHpPct: msg.playerHpPercent,
                powersUsed: powersUsedRef.current,
              },
              streakBefore: winStreak,
              baseCoins,
            });
            // Cards won: they wait on the home page until the player claims them.
            const cardsWon = Math.max(1, Math.round((activeMatchArena.cardReward ?? 2) * mult));
            // (cards already waiting at home count, so no hero gets more than it can use)
            const cards = dealCards(addCardsToUnits(ownedUnitsRef.current, pendingCardsRef.current), gameModeRef.current, cardsWon);
            const dealt = Object.values(cards).reduce((n, c) => n + (c ?? 0), 0);
            decidedRef.current = {
              bonus,
              result: {
                win, mvp, tasks, cards,
                trophies: Math.round(activeMatchArena.trophyReward * mult),
                coins: baseCoins + bonus.coins + (cardsWon - dealt) * SPARE_CARD_COINS,
                wood: Math.round(activeMatchArena.woodReward * mult),
                gems: Math.max(0, bonus.gems),
                streak: bonus.streak,
              },
            };
          } else {
            decidedRef.current = { bonus: null, result: { ...leftBattle(battleLoss), coins: 15, wood: 5, mvp, tasks } };
          }
          const { result } = decidedRef.current;
          setOpenBattle({ loss: battleLoss, result });
        }

        if (msg.winner && decidedRef.current && !rewardAppliedRef.current && phaseRef.current === 'playing') {
          rewardAppliedRef.current = true;
          buzz(msg.winner === 'player' ? 'win' : 'loss');
          const { trophies: got, coins: gotCoins, wood: gotWood, win } = settleBattle(decidedRef.current.result);
          setWinBonus(decidedRef.current.bonus);
          setHomeRewardFx({ id: Date.now(), win, trophies: got, coins: gotCoins, wood: gotWood });
          setPhase('gameover');
        }
      }
    },
    [activeMatchArena, matchedOpponent, sendToEngine, battleGoal, isBossMatch, winStreak, battleLoss, bumpTask]
  );

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMsg = (e: MessageEvent) => {
      // only the battle's own frame: with no battle open (the Units page's TRY window, the
      // trophy road) a message is not the battle's, and must not end a battle or cost trophies
      if (!iframeRef.current || e.source !== iframeRef.current.contentWindow) return;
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

  const handleToggleHaptics = useCallback(() => {
    const next = !hapticsEnabled();
    setHapticsEnabled(next);
    setHapticsOnState(next);
    if (next) buzz('bighit');
  }, []);

  const handleToggleSetting = useCallback((key: 'performance' | 'notifications') => {
    const next = !getGameSettings()[key];
    setGameSettingsState(setGameSetting(key, next));
    if (key === 'notifications') {
      if (!next) {
        cancelReminders();
      } else if (Platform.OS !== 'web') {
        askReminderPermission().then((ok) => {
          if (!ok) {
            showCustomNotice('Notifications Blocked', 'Allow notifications for this game in your phone settings to get reminders.');
          }
        });
      }
    }
  }, [showCustomNotice]);

  // Reminders (Settings → Notifications): set when the player leaves the game, removed when
  // they come back. They read the latest builder and daily-gift times from here.
  const reminderRef = useRef({ builderEndsAt: 0, builderUpgradeEndsAt: 0, dailyRewardAt: 0, trainEndsAt: 0 });
  reminderRef.current = {
    builderEndsAt: Math.max(
      0,
      ...playerCastle.map((c) => c.buildEndsAt ?? 0),
      ...Object.values(rigBuild).map((b) => b.end)
    ),
    builderUpgradeEndsAt: builderUpgrade?.end ?? 0,
    dailyRewardAt: lastDailyClaimAt ? lastDailyClaimAt + DAILY_COOLDOWN_MS : 0,
    trainEndsAt: heroTraining?.end ?? 0,
  };
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') {
        if (getGameSettings().notifications) scheduleReminders(reminderRef.current);
      } else if (st === 'active') {
        cancelReminders();
      }
    });
    return () => sub.remove();
  }, []);

  const handleToggleMusic = useCallback(() => {
    const next = !isMusicEnabled();
    setMusicEnabled(next);
    setMusicEnabledState(next);
  }, []);

  // Builders: the arena (castle) and Mad Max's war rig have one each, on one job at a time.
  const castleBuildersBusy = useCallback(
    (now = Date.now()) => castleJobs(playerCastle, now).length > 0 || (builderUpgrade?.end ?? 0) > now,
    [playerCastle, builderUpgrade]
  );
  const rigBuilderBusy = useCallback((now = Date.now()) => Object.values(rigBuild).some((b) => b.end > now), [rigBuild]);
  // The builder goes up a level: gems now, the level when its time is over. He can't build until then.
  const handleUpgradeBuilder = useCallback(() => {
    const next = BUILDER_LEVELS[builderLevel];
    if (!next || useCastle.getState().builderUpgrade || castleBuildersBusy() || !spend({ gems: next.gems })) return;
    playSfx('gem');
    const now = Date.now();
    setBuilderUpgrade({ start: now, end: now + next.sec * 1000 });
  }, [builderLevel, castleBuildersBusy]);
  // the level he just went up from, until the castle page has shown it
  const [builderLevelUpFrom, setBuilderLevelUpFrom] = useState<number | null>(null);
  const finishBuilderUpgrade = useCallback(() => {
    // (read from the store: the same upgrade never counts twice)
    const castle = useCastle.getState();
    if (!castle.builderUpgrade) return;
    setBuilderUpgrade(null);
    setBuilderLevel(toBuilderLevel(castle.builderLevel + 1));
    setBuilderLevelUpFrom(castle.builderLevel);
  }, []);
  // (also right after loading a save whose time ran out)
  useEffect(() => {
    if (!builderUpgrade) return;
    const left = builderUpgrade.end - Date.now();
    if (left <= 0) {
      finishBuilderUpgrade();
      return;
    }
    const t = setTimeout(finishBuilderUpgrade, left + 50);
    return () => clearTimeout(t);
  }, [builderUpgrade, finishBuilderUpgrade]);
  const handleFinishBuilderWithGems = useCallback((gemCost: number) => {
    if (!useCastle.getState().builderUpgrade || !spend({ gems: gemCost })) return;
    playSfx('gem');
    finishBuilderUpgrade();
  }, [finishBuilderUpgrade]);

  // Gem shop (home and build page)
  const handleBuyPowerPack = useCallback((pack: PowerPack) => {
    if (!spend({ gems: pack.gems })) return;
    playSfx('claim');
    buzz('reward');
    setPowerInv((inv) => (pack.kind === 'shield' ? { ...inv, shield: inv.shield + pack.amount } : { ...inv, bomb: inv.bomb + pack.amount }));
  }, []);
  const handleBuyGemPack = useCallback((pack: GemPack) => {
    if (!spend({ gems: pack.gems })) return;
    playSfx('claim');
    buzz('reward');
    earn({ [pack.kind]: pack.amount });
  }, []);

  // Home "NEW" bubble / red badge on CASTLE: only when something can really be built or
  // upgraded right now (free builder, a free spot or upgrade, opened by the arena, affordable).
  // (only when the builder starts or stops being busy: a plain tick drew the whole home page again every time)
  const [builderBusy, setBuilderBusy] = useState(false);
  useEffect(() => {
    if (phase !== 'menu') return;
    const look = () => setBuilderBusy(gameMode === 'madmax' ? rigBuilderBusy() : castleBuildersBusy());
    look();
    const id = setInterval(look, 3000);
    return () => clearInterval(id);
  }, [phase, gameMode, rigBuilderBusy, castleBuildersBusy]);
  const canBuildNow = useMemo(() => {
    void builderBusy;
    const now = Date.now();
    if (gameMode === 'madmax') {
      if (rigBuilderBusy(now)) return false;
      const arenaId = getArenaForTrophies(trophies, 'madmax').id;
      const canAdd = getRigBuildOptions(warRigBoxes, arenaId).open.some((cell) => {
        const cost = getRigBuildCost(warRigBoxes, cell);
        return coins >= cost.coins && wood >= cost.wood;
      });
      if (canAdd) return true;
      return warRigBoxes.some((m) => {
        const up = m ? RIG_NEXT_MATERIAL[m] : null;
        return !!up && coins >= up.coins && wood >= up.wood && arenaId >= RIG_MATERIAL_UNLOCK_ARENA[up.next];
      });
    }
    if (castleBuildersBusy(now)) return false;
    const arenaId = getArenaForTrophies(trophies, 'castle').id;
    const tierOpen = (tier: string) => arenaId >= ((castleConfig.tierUnlockArenas as Record<string, number>)[tier] ?? 1);
    const maxBlocks = computeCastleStats(playerCastle, arenaId).maxBlocks;
    const affordableBlock = Object.values(castleConfig.blocks as Record<string, any>).some(
      (d) => d.tier === 'wood' && tierOpen(d.tier) && wood >= (d.cost?.wood ?? 0) && coins >= (d.cost?.coins ?? 0)
    );
    if (affordableBlock && playerCastle.length < maxBlocks) {
      if (getNextSlots(playerCastle).some((q) => canBuildSlot(playerCastle, q.col, q.row, maxBlocks).ok)) return true;
    }
    return playerCastle.some((c) => {
      const up = BLOCK_UPGRADES[c.material];
      return !!up && coins >= up.cost && tierOpen(up.next);
    });
  }, [builderBusy, castleBuildersBusy, rigBuilderBusy, gameMode, trophies, warRigBoxes, coins, wood, playerCastle]);

  const handleBuildBlock = useCallback(
    (col: number, row: number, defId: string) => {
      const def = (castleConfig.blocks as Record<string, any>)[defId];
      // every new block is wood; stone and iron only come from upgrading it
      if (!def || def.tier !== 'wood') return;
      const arenaId = getArenaForTrophies(trophies, gameMode).id;
      const reqArena = (castleConfig.tierUnlockArenas as Record<string, number>)[def.tier] ?? 1;
      if (arenaId < reqArena) return;
      const stats = computeCastleStats(playerCastle, getArenaForTrophies(trophies, 'castle').id);
      const check = canBuildSlot(playerCastle, col, row, stats.maxBlocks);
      if (!check.ok) return;
      const costWood = def.cost?.wood ?? 0;
      const costCoins = def.cost?.coins ?? 0;
      if (castleBuildersBusy() || !spend({ coins: costCoins, wood: costWood })) return;
      playSfx('coin');
      bumpTask('build');

      const now = Date.now();
      setPlayerCastle((prev) => [
        ...prev,
        {
          col,
          row,
          material: def.tier,
          defId,
          hasWindow: false,
          buildStartedAt: now,
          buildEndsAt: now + builderSeconds(buildSeconds(getArenaForTrophies(trophies, gameMode).id, BUILD_WEIGHT.castleBlock), builderLevel) * 1000,
          builderSlot: builderLevel - 1,
        },
      ]);
    },
    [playerCastle, castleBuildersBusy, trophies, gameMode, builderLevel, bumpTask]
  );

  const handleFinishBuildWithGems = useCallback(
    (col: number, row: number, gemCost: number) => {
      if (!spend({ gems: gemCost })) return;
      playSfx('gem');
      setPlayerCastle((prev) =>
        prev.map((c) =>
          c.col === col && c.row === row ? { ...c, buildEndsAt: Date.now() - 1 } : c
        )
      );
    },
    []
  );

  const grantRoadRewards = useCallback((rewards: ArenaReward[]): RoadGrant => {
    const fresh = rewards.filter((r) => !claimedIdsRef.current.includes(r.id));
    if (fresh.length === 0) return { cards: [], spareCoins: 0 };
    playSfx('claim');
    buzz('reward');
    claimedIdsRef.current = [...claimedIdsRef.current, ...fresh.map((r) => r.id)];
    setClaimedRewardIds(claimedIdsRef.current);
    let cards: PendingCards = {};
    let spareCoins = 0;
    const newHeroes: GrantedCard[] = [];
    for (const rw of fresh) {
      // a new hero's card: the claim itself unlocks the hero (it can be bought in Units now)
      if (rw.type === 'hero') {
        if (rw.heroId && !ownedUnitsRef.current.some((u) => u.defId === rw.heroId)) {
          newHeroes.push({ heroId: rw.heroId, count: 0, isNew: true });
        }
        continue;
      }
      if (rw.type === 'coins' || rw.type === 'wood' || rw.type === 'gems') earn({ [rw.type]: rw.amount });
      else if (rw.type === 'unit_card' || rw.type === 'chest') {
        // One hero gets the whole stack.
        const hero = Object.keys(dealCards(addCardsToUnits(ownedUnitsRef.current, mergeCards(pendingCardsRef.current, cards)), gameModeRef.current, 1))[0] as AmmoType | undefined;
        // a chest gives more the better it is (wood .. blue crystal)
        const loot = rw.type === 'chest' ? chestLoot(rw.id) : null;
        const count = loot ? loot.cards : 2;
        if (hero) cards = mergeCards(cards, { [hero]: count });
        else spareCoins += count * SPARE_CARD_COINS; // every hero has all the cards it needs
        if (loot) earn({ coins: loot.coins, gems: loot.gems });
      }
    }
    if (spareCoins) earn({ coins: spareCoins });
    setOwnedUnits((prev) => addCardsToUnits(prev, cards));
    if (newHeroes.length || Object.keys(cards).length) bumpTask('claim_cards');
    return { cards: [...newHeroes, ...pendingCardsOf(cards, gameModeRef.current).map((c) => ({ ...c, isNew: false }))], spareCoins };
  }, [bumpTask]);

  const unlockedArenaIndex = Math.max(0, currentRoadArena.id - 1);
  // Hero cards: nothing is added to the crew or can be bought before this claim.
  const handleClaimCards = useCallback((heroIds: AmmoType[]): GrantedCard[] => {
    const ready = getReadyHeroCards(ownedUnitsRef.current, claimedIdsRef.current, unlockedArenaIndex, gameMode);
    const got: GrantedCard[] = [];
    const cards: PendingCards = {};
    for (const id of new Set(heroIds)) {
      if (ready.includes(id)) got.push({ heroId: id, count: 0, isNew: true });
      const count = pendingCardsRef.current[id] ?? 0;
      if (count > 0) {
        cards[id] = count;
        got.push({ heroId: id, count, isNew: false });
      }
    }
    if (got.length === 0) return got;
    playSfx('claim');
    buzz('reward');
    bumpTask('claim_cards');
    const fresh = got.filter((g) => g.isNew).map((g) => heroCardId(g.heroId));
    if (fresh.length > 0) {
      claimedIdsRef.current = [...claimedIdsRef.current, ...fresh];
      setClaimedRewardIds(claimedIdsRef.current);
    }
    const left = { ...pendingCardsRef.current };
    for (const id of Object.keys(cards) as AmmoType[]) delete left[id];
    pendingCardsRef.current = left;
    setPendingCards(left);
    setOwnedUnits((prev) => addCardsToUnits(prev, cards));
    return got;
  }, [gameMode, unlockedArenaIndex, bumpTask]);

  const handleEquipSlot = useCallback((slotIdx: number, unitId: AmmoType | null) => {
    if (unitId && getHeroWorld(unitId) !== gameMode) {
      if (gameMode === 'madmax') showCustomNotice('Mad Max Mode', 'Castle heroes cannot be equipped on the War Rig. Use Mad Max heroes!');
      else showCustomNotice('Castle Mode', 'Mad Max heroes can only be equipped on the War Rig, in Mad Max.');
      return;
    }
    // (a hero already in the crew moves here from its old seat)
    setEquippedIds((prev) => prev.map((id, i) => (i === slotIdx ? unitId : unitId && id === unitId ? null : id)));
  }, [gameMode, showCustomNotice]);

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
      // Heroes are bought in their own world (Mad Max arenas would open every castle hero).
      // (owned is read fresh: a second fast tap must not pay again)
      if (getHeroWorld(unitId) !== gameMode || !canBuyHero(unitId, useHeroes.getState().ownedUnits, coins, isHeroCardClaimed(unitId, claimedRewardIds))) return;
      const { unlockCoins } = getHeroUnlockRequirement(unitId);
      if (!spend({ coins: unlockCoins })) return;
      playSfx('unlock');
      buzz('reward');
      setOwnedUnits((prev) => [...prev, { defId: unitId, level: 1, cards: 0 }]);
      const openSlot = equippedIds.findIndex(
        (id, i) =>
          id === null &&
          getSlotUnlockState(i, playerCastle, selectedRig === 'war_rig' ? rigSeatCount(warRigBoxes) : undefined).status === 'open'
      );
      if (openSlot !== -1) {
        setEquippedIds((prev) => prev.map((id, i) => (i === openSlot ? unitId : id)));
      }
    },
    [coins, trophies, ownedUnits, playerCastle, equippedIds, selectedRig, warRigBoxes, gameMode, claimedRewardIds]
  );

  const handleUpgradeUnit = useCallback(
    (unitId: AmmoType, levels = 1) => {
      if (heroTraining) return; // one hero trains at a time
      const target = ownedUnits.find((u) => u.defId === unitId);
      if (!target || !canUpgradeUnit(target, coins)) return;
      // several levels at once (the upgrade popup's slider), never more than cards and coins allow
      const steps = Math.max(1, Math.min(Math.floor(levels), maxUpgradeSteps(target, coins)));
      const cost = getUpgradeCostForSteps(target.level, steps);
      if (!spend({ coins: cost.coins })) return;
      playSfx('coin');
      setOwnedUnits((prev) => prev.map((u) => (u.defId === unitId ? { ...u, cards: u.cards - cost.cards } : u)));
      const now = Date.now();
      setHeroTraining({ id: unitId, levels: steps, start: now, end: now + getTrainSecondsForSteps(target.level, steps) * 1000 });
    },
    [coins, ownedUnits, heroTraining]
  );

  // Training done: the hero goes up its levels (also right after loading a save whose timer ran out).
  const trainingRef = useRef<HeroTraining | null>(null);
  trainingRef.current = heroTraining;
  const finishTraining = useCallback(() => {
    const tr = trainingRef.current;
    if (!tr) return;
    trainingRef.current = null; // never apply the same training twice
    const maxLvl = unitsConfigJson.maxLevel ?? 5;
    setHeroTraining(null);
    setOwnedUnits((prev) =>
      prev.map((u) => (u.defId === tr.id ? { ...u, level: Math.min(maxLvl, u.level + tr.levels) } : u))
    );
    bumpTask('upgrade_hero', tr.levels);
    playSfx('coin');
    buzz('reward');
  }, [bumpTask]);
  useEffect(() => {
    if (!heroTraining) return;
    const left = heroTraining.end - Date.now();
    if (left <= 0) {
      finishTraining();
      return;
    }
    const t = setTimeout(finishTraining, left + 50);
    return () => clearTimeout(t);
  }, [heroTraining, finishTraining]);
  const handleFinishTrainingWithGems = useCallback(
    (gemCost: number) => {
      if (!heroTraining || !spend({ gems: gemCost })) return;
      playSfx('gem');
      finishTraining();
    },
    [heroTraining, finishTraining]
  );

  const handleUpgradeCell = useCallback(
    (col: number, row: number) => {
      const existing = playerCastle.find((c) => c.col === col && c.row === row);
      const up = existing && BLOCK_UPGRADES[existing.material];
      if (!up) return;
      const reqArena = (castleConfig.tierUnlockArenas as Record<string, number>)[up.next] ?? 1;
      if (getArenaForTrophies(trophies, gameMode).id < reqArena) return;
      if (castleBuildersBusy() || !spend({ coins: up.cost })) return;
      bumpTask('build');
      // the builder works on it for a while (20s at the first arena, up to 2h at the top)
      const now = Date.now();
      const sec = builderSeconds(buildSeconds(getArenaForTrophies(trophies, gameMode).id, BUILD_WEIGHT.castleUpgrade[up.next] ?? 1), builderLevel);
      setPlayerCastle((prev) =>
        prev.map((c) =>
          c.col === col && c.row === row
            ? { ...c, fromMaterial: c.material, material: up.next, hasWindow: true, buildStartedAt: now, buildEndsAt: now + sec * 1000, builderSlot: builderLevel - 1 }
            : c
        )
      );
    },
    [playerCastle, castleBuildersBusy, trophies, gameMode, builderLevel, bumpTask]
  );

  // Leaving a running battle is a loss, without the loser's coins (one already decided pays its result).
  const handleLeaveBattle = () => {
    if (!rewardAppliedRef.current) {
      rewardAppliedRef.current = true;
      const got = settleBattle(decidedRef.current?.result ?? leftBattle(battleLoss));
      setHomeRewardFx({ id: Date.now(), win: got.win, trophies: got.trophies, coins: got.coins, wood: got.wood });
    }
    handleQuitToMenu();
  };
  const handleQuitToMenu = useCallback(() => {
    stopEngineLoop();
    sendToEngine({ type: 'DISPOSE_MATCH' });
    setEngineReady(false);
    setPhase('menu');
  }, [sendToEngine]);

  // The mode button beside BATTLE goes straight to the other mode. This runs once the gate
  // (WorldSwitch) covers the home page: each mode has its own crew line-up.
  const chooseLevel = useCallback(
    (m: GameMode) => {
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
  const matchmakingOverlay = matchmaking ? (
    <MatchmakingScreen
      playerName={profile.name}
      playerTrophies={trophies}
      playerRank={getArenaForTrophies(trophies, gameMode).name}
      playerAvatar={profileAvatar}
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

  // ---- Phone back button: never closes the game straight away ----
  // Open popups (RN Modals) close themselves first. Then: a sub screen goes back home, a
  // battle asks before leaving, and the home screen asks before closing the game.
  const [backAsk, setBackAsk] = useState<null | 'exit' | 'leave'>(null);
  const backRef = useRef<() => boolean>(() => false);
  backRef.current = () => {
    if (backAsk) {
      setBackAsk(null);
      return true;
    }
    if (customNotice) {
      setCustomNotice(null);
      return true;
    }
    if (serverNotice) {
      closeServerNotice();
      return true;
    }
    if (accountOpen) {
      setAccountOpen(false);
      return true;
    }
    if (showSplash || matchmaking || introLock || switchingTo) return true;
    if (phase === 'menu' && useHome.getState().popup) closePopup();
    else if (phase === 'menu') setBackAsk('exit');
    else if (phase === 'playing') {
      // (already decided: the result screen is about to open)
      if (!decidedRef.current) setBackAsk('leave');
    }
    else if (phase === 'gameover') handleQuitToMenu();
    else setPhase('menu');
    return true;
  };
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => backRef.current());
    return () => sub.remove();
  }, []);
  const trophiesAtStake = Math.min(trophies, battleLoss);
  const backAskPopup = (
    <ConfirmPopup
      visible={!!backAsk}
      title={backAsk === 'leave' ? 'Leave Battle?' : 'Exit Game?'}
      message={
        backAsk !== 'leave'
          ? 'Your progress is saved. Do you want to close the game?'
          : trophiesAtStake > 0
            ? `Leaving counts as a loss: -${trophiesAtStake} trophies, and your win streak ends.`
            : 'Leaving counts as a loss, and your win streak ends.'
      }
      stayText={backAsk === 'leave' ? 'Keep Playing' : 'Stay'}
      onStay={() => setBackAsk(null)}
      goText={backAsk === 'leave' ? 'Leave' : 'Exit'}
      onGo={() => {
        const what = backAsk;
        setBackAsk(null);
        if (what === 'leave') handleLeaveBattle();
        else BackHandler.exitApp();
      }}
    />
  );

  // Game-style popup used by every screen (bonuses, daily reward, equip rules).
  const noticeCard = customNotice ? (
    <NoticePopup title={customNotice.title} message={customNotice.message} onClose={() => setCustomNotice(null)} />
  ) : serverNotice && phase === 'menu' ? (
    <NoticePopup
      key={serverNotice.id}
      title={serverNotice.title}
      message={serverNotice.message}
      onClose={closeServerNotice}
      action={serverNotice.link ? {
        text: serverNotice.type === 'update' ? 'Update' : 'Open',
        onPress: () => { Linking.openURL(serverNotice.link).catch(() => {}); },
      } : undefined}
    />
  ) : null;
  const noticeOverlay = (
    <>
      {noticeCard}
      {backAskPopup}
    </>
  );

  // Pages opened from the home page. They lie over it: it stays made underneath, so going back is instant.
  const openPage = () => {
    if (phase === 'profile') {
      return (
        <View style={styles.root}>
          <StatusBar style="light" hidden />
          <ProfileScreen
            profile={profile}
            avatar={profileAvatar}
            onChangeProfile={(change) => setProfile((p) => ({ ...p, ...change }))}
            trophies={trophies}
            ownedUnits={ownedUnits}
            equippedIds={equippedIds}
            onBack={() => setPhase('menu')}
          />
          {noticeOverlay}
        </View>
      );
    }

    if (phase === 'quests') {
      return (
        <View style={styles.root}>
          <StatusBar style="light" hidden />
          <QuestsScreen
            coins={coins}
            wood={wood}
            gems={gems}
            trophies={trophies}
            daily={dailyTasks}
            weekly={weeklyQuests}
            history={questHistory}
            onClaimDaily={handleClaimTask}
            onClaimWeekly={handleClaimWeekly}
            onClaimBonus={handleClaimTaskBonus}
            onBonusCollected={handleBonusCollected}
            powerInv={powerInv}
            onBuyGemPack={handleBuyGemPack}
            onBuyPowerPack={handleBuyPowerPack}
            onBack={() => setPhase('menu')}
          />
          {noticeOverlay}
        </View>
      );
    }

    if (phase === 'leaderboard') {
      return (
        <View style={styles.root}>
          <StatusBar style="light" hidden />
          <LeaderboardScreen
            playerName={profile.name}
            playerAvatar={profileAvatar}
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
            ownedHeroIds={ownedUnits.map((u) => u.defId)}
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
            warRigBoxes={currentRig(warRigBoxes, rigBuild)}
            coins={coins}
            castle={currentCastle(playerCastle)}
            arenaIndex={unlockedArenaIdx}
            arenaTheme={selectedArena.theme}
            ownedUnits={ownedUnits}
            equippedIds={equippedIds}
            rigCrewBoxes={rigCrewBoxes}
            onSeatRigCrew={handleSeatRigCrew}
            onEquipSlot={handleEquipSlot}
            claimedIds={claimedRewardIds}
            onClaimHeroCard={(id) => handleClaimCards([id])}
            onSwapSlots={handleSwapSlots}
            onBuyUnit={handleBuyUnit}
            onUpgradeUnit={handleUpgradeUnit}
            heroTraining={heroTraining}
            onFinishTraining={handleFinishTrainingWithGems}
            gems={gems}
            onBuyCards={(unitId, cards, gemCost) => {
              if (gemCost !== cards * UPGRADE_RULES.gemsPerCard || !spend({ gems: gemCost })) return;
              playSfx('claim');
              buzz('reward');
              setOwnedUnits((prev) => prev.map((u) => (u.defId === unitId ? { ...u, cards: u.cards + cards } : u)));
            }}
            initialHero={unitsHero}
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
            builderLevel={builderLevel}
            builderUpgrade={builderUpgrade}
            builderLevelUpFrom={builderLevelUpFrom}
            onBuilderLevelUpSeen={() => setBuilderLevelUpFrom(null)}
            onUpgradeBuilder={handleUpgradeBuilder}
            onFinishBuilderWithGems={handleFinishBuilderWithGems}
            powerInv={powerInv}
            onBuyGemPack={handleBuyGemPack}
            onBuyPowerPack={handleBuyPowerPack}
            arenaTheme={selectedArena.theme}
            arenaIndex={getArenaForTrophies(trophies, gameMode).id}
            castleArenaId={getArenaForTrophies(trophies, 'castle').id}
            castle={playerCastle}
            selectedRig={shownRig}
            warRigBoxes={warRigBoxes}
            onSelectRig={setSelectedRig}
            onAddRigBox={(cell: number) => {
              // only where the placement rules allow and the floor is unlocked (blocks, then the 2 wings)
              if (!getRigBuildOptions(warRigBoxes, getArenaForTrophies(trophies, gameMode).id).open.includes(cell)) return;
              const cost = getRigBuildCost(warRigBoxes, cell);
              // nothing goes on top of a box that is still being built
              if (rigBuilderBusy() || !spend(cost)) return;
              setWarRigBoxes((b) => (b[cell] ? b : addRigBoxAt(b, cell)));
              bumpTask('build');
              bumpTask('mm_build');
              // builder time grows with the arena: 20s at the first, up to 2h at the top
              const now = Date.now();
              const sec = buildSeconds(
                getArenaForTrophies(trophies, gameMode).id,
                isRigWingCell(cell) || isRigTowerCell(cell) || isRigTowerTopCell(cell) ? BUILD_WEIGHT.rigWingOrTower : BUILD_WEIGHT.rigBox
              );
              setRigBuild((m) => ({ ...m, [cell]: { start: now, end: now + sec * 1000 } }));
            }}
            onUpgradeRigBox={(index: number) => {
              const mat = warRigBoxes[index];
              const up = mat ? RIG_NEXT_MATERIAL[mat] : null;
              if (!up) return;
              // each block level opens at its own Mad Max arena (shown on the Trophy Road)
              if (getArenaForTrophies(trophies, gameMode).id < RIG_MATERIAL_UNLOCK_ARENA[up.next]) return;
              if (rigBuilderBusy() || !spend({ coins: up.coins, wood: up.wood })) return;
              setWarRigBoxes((b) => b.map((m, i) => (i === index ? up.next : m)));
              bumpTask('build');
              bumpTask('mm_build');
              const now = Date.now();
              const sec = buildSeconds(getArenaForTrophies(trophies, gameMode).id, BUILD_WEIGHT.rigUpgrade[up.next] ?? 1);
              setRigBuild((m) => ({ ...m, [index]: { start: now, end: now + sec * 1000, from: mat ?? undefined } }));
            }}
            rigBuild={rigBuild}
            onFinishRigWithGems={(index: number, gemCost: number) => {
              if (!spend({ gems: gemCost })) return;
              playSfx('gem');
              setRigBuild((m) => {
                const next = { ...m };
                delete next[index];
                return next;
              });
            }}
            onBuildBlock={handleBuildBlock}
            onFinishWithGems={handleFinishBuildWithGems}
            onUpgradeCell={handleUpgradeCell}
            onBack={() => setPhase('menu')}
          />
          {noticeOverlay}
          {matchmakingOverlay}
        </View>
      );
    }
    return null;
  };
  const page = openPage();

  if (phase === 'menu' || page) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" hidden />
        <View style={[styles.home, !!page && styles.homeAway]} pointerEvents={page ? 'none' : 'auto'} importantForAccessibility={page ? 'no-hide-descendants' : 'auto'}>
        <WorldSwitch to={switchingTo} onCovered={chooseLevel} onDone={() => setSwitchingTo(null)}>
        <MainMenu
          hold={!!page}
          rewardFx={homeRewardFx}
          onRewardFxDone={() => setHomeRewardFx(null)}
          trophies={trophies}
          gameMode={gameMode}
          winReward={
            battlesToBoss(battlesPlayed) === 0
              ? {
                  trophies: matchRewards.trophies * BOSS_REWARD_MULT,
                  coins: matchRewards.coins * BOSS_REWARD_MULT,
                  wood: matchRewards.wood * BOSS_REWARD_MULT,
                }
              : matchRewards
          }
          powerInv={powerInv}
          onBuyPowerPack={handleBuyPowerPack}
          onBuyGemPack={handleBuyGemPack}
          ownedUnits={ownedUnits}
          coins={coins}
          wood={wood}
          gems={gems}
          playerCastle={playerCastle}
          selectedRig={shownRig}
          warRigBoxes={warRigBoxes}
          rigBuild={rigBuild}
          selectedArenaId={selectedArena.id}
          arenaTheme={selectedArena.theme}
          sfxMuted={sfxMuted}
          musicEnabled={musicEnabled}
          onToggleSfx={handleToggleSfx}
          onToggleMusic={handleToggleMusic}
          hapticsOn={hapticsOn}
          onToggleHaptics={handleToggleHaptics}
          performanceMode={gameSettings.performance}
          notificationsOn={gameSettings.notifications}
          onToggleSetting={handleToggleSetting}
          onOpenAccount={() => setAccountOpen(true)}
          onSelectArena={setSelectedArena}
          onOpenBuilder={() => setPhase('builder')}
          onOpenUnits={(heroId) => {
            setUnitsHero(heroId ?? null);
            setPhase('units');
          }}
          onOpenRoad={() => setPhase('road')}
          onOpenLeaderboard={() => setPhase('leaderboard')}
          playerName={profile.name}
          playerBanner={profile.banner}
          playerAvatar={profileAvatar}
          onOpenProfile={() => setPhase('profile')}
          battlesToBoss={battlesToBoss(battlesPlayed)}
          winStreak={winStreak}
          nextStreakPct={streakPct(winStreak + 1)}
          pendingCards={pendingCardsOf(pendingCards, gameMode)}
          readyHeroCards={getReadyHeroCards(ownedUnits, claimedRewardIds, unlockedArenaIndex, gameMode)}
          claimedIds={claimedRewardIds}
          onClaimCards={handleClaimCards}
          unitsBadgeCount={heroTraining ? 0 : countUpgradableUnits(ownedUnits, coins, gameMode)}
          castleBadgeCount={canBuildNow ? 1 : 0}
          roadBadgeCount={getClaimableRewards(trophies, claimedRewardIds, gameMode)
            .filter((r) => r.type !== 'hero' || !ownedUnits.some((u) => u.defId === r.heroId)).length}
          // (testing cheats: only while developing, never in the game players get)
          onDevAction={!__DEV__ ? undefined : (act) => {
            if (act === 'coins') earn({ coins: 5000 });
            else if (act === 'wood') earn({ wood: 5000 });
            else if (act === 'gems') earn({ gems: 100 });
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
              setTrophies((t) => Math.max(t, MADMAX_UNLOCK_TROPHIES));
              if (gameMode !== 'madmax') setSwitchingTo('madmax');
            }
            else if (act === 'trophies_100') setTrophies((t) => t + 100);
            else if (act === 'quests') {
              setQuestHistory((h) => withCurrent(h, dailyTasks, weeklyQuests, trophies));
              setDailyTasks((prev) => freshDailyTasks(questCtx(), Date.now(), prev));
              setWeeklyQuests(freshWeeklyQuests(questCtx()));
            }
            else if (act === 'reset') {
              setTrophies(0);
              setBestTrophies(0);
              setGameMode('castle');
              setEquipByMode({});
              resetWallet();
              setPlayerCastle(DEFAULT_PLAYER_CASTLE);
              setBuilderUpgrade(null);
              setBuilderLevel(1);
              setBuilderLevelUpFrom(null);
              setSelectedRig('castle');
              setWarRigBoxes(DEFAULT_RIG_BOXES);
              setRigBuild({});
              setRigCrewBoxes(DEFAULT_RIG_CREW_BOXES);
              setHeroTraining(null);
              setOwnedUnits(STARTING_UNITS);
              setEquippedIds(STARTING_LINE_UP);
              setClaimedRewardIds([]);
              setPendingCards({});
              setRecentResults([]);
              setRecentEnemyTeams([]);
              setBattlesPlayed(0);
              setWinStreak(0);
              setRecord(EMPTY_RECORD);
              setMadMaxBonusClaimed(false);
              setLastDailyClaimAt(0);
              setDailyClaim(null);
              setProfile(DEFAULT_PROFILE);
              // (last: the quests are made from everything above)
              setQuestHistory(EMPTY_HISTORY);
              setDailyTasks(freshDailyTasks(questCtx()));
              setWeeklyQuests(freshWeeklyQuests(questCtx()));
            }
          }}
          onStartBattle={() => startMatch(selectedArena)}
          // (also while in Mad Max below the unlock line after a loss, so the player can go back to Castle)
          canSwitchLevel={madMaxUnlocked || gameMode === 'madmax'}
          onSwitchLevel={() => { if (!matchmaking) setSwitchingTo(gameMode === 'madmax' ? 'castle' : 'madmax'); }}
          dailyReadyAt={lastDailyClaimAt + DAILY_COOLDOWN_MS}
          questsReady={dailyTasksReadyCount(dailyTasks) + weeklyReadyCount(weeklyQuests)}
          onOpenQuests={() => setPhase('quests')}
          onLockedTap={showCustomNotice}
        />
        </WorldSwitch>
        </View>
        {accountOpen && <AccountPopup onClose={() => setAccountOpen(false)} onNotice={showCustomNotice} />}
        {showSplash && <SplashScreen posterUri={useConfig.getState().posterUri} onFinish={() => setShowSplash(false)} />}
        {page ? <View style={[StyleSheet.absoluteFill, styles.page]}><Later key={phase}>{page}</Later></View> : (
          <>
            {noticeOverlay}
            {matchmakingOverlay}
          </>
        )}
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
            sendToEngine(initMatchMsg(activeMatchArena, matchLoadoutRef.current?.crew ?? playerCrewSpec));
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
        playerName={profile.name}
        playerAvatar={profileAvatar}
        state={battleState}
        goal={
          battleGoal
            ? {
                text: battleGoal.text,
                coins: battleGoal.coins,
                ok: goalMet(battleGoal, {
                  heroesAlive: battleState.aliveCrewAmmos?.length ?? 0,
                  round: battleState.round,
                  castleHpPct: battleState.playerHpPercent,
                  powersUsed,
                }),
              }
            : undefined
        }
        playerTrophies={trophies}
        battlesPlayed={battlesPlayed}
        enemyName={activeMatchArena.enemyName}
        enemyTrophies={activeMatchArena.enemyTrophies}
        unitLevels={Object.fromEntries(ownedUnits.map((u) => [u.defId, u.level]))}
        onSelectAmmo={handleSelectAmmo}
        onActivateGadget={handleActivateGadget}
        gems={gems}
        onBuyGadget={(g) => {
          // Out of this power: buy one more with gems (added to the saved stock).
          if (!spend({ gems: GADGET_REFILL_GEMS })) return;
          playSfx('claim');
          buzz('reward');
          setPowerInv((inv) => (g === 'shield' ? { ...inv, shield: inv.shield + 1 } : { ...inv, bomb: inv.bomb + 1 }));
          setBattleState((prev) => (g === 'shield'
            ? { ...prev, shieldCharges: prev.shieldCharges + 1 }
            : { ...prev, hullCannonCharges: prev.hullCannonCharges + 1 }));
        }}
        onMoveBoat={(dir) => sendToEngine({ type: 'MOVE_BOAT', dir })}
        onToggleZoom={() => sendToEngine({ type: 'TOGGLE_ZOOM' })}
      />
      )}

      {introLock && phase === 'playing' && (
        // swallows every touch (buttons and aiming) until the VS banner has finished
        <View style={[StyleSheet.absoluteFill, { zIndex: 100, elevation: 100 }]} pointerEvents="auto" onStartShouldSetResponder={() => true} />
      )}

      {showVsBanner && phase === 'playing' && (
        <VsMatchupBanner
          playerName={profile.name}
          playerAvatar={profileAvatar}
          playerTrophies={trophies}
          enemyName={activeMatchArena.enemyName}
          enemyTrophies={activeMatchArena.enemyTrophies}
          arenaName={activeMatchArena.name}
          strengthLabel={matchedOpponent?.bucket.label}
          strengthColor={matchedOpponent?.bucket.color}
          goalText={battleGoal ? `${battleGoal.text}  +${battleGoal.coins} coins` : undefined}
          styleLabel={matchedOpponent ? ENEMY_STYLES[matchedOpponent.style].label : undefined}
          styleHint={matchedOpponent ? ENEMY_STYLES[matchedOpponent.style].hint : undefined}
          playerCrew={playerCrewSpec}
          enemyCrew={activeMatchArena.enemyCrew}
          onDone={handleVsDone}
        />
      )}

      {phase === 'gameover' && battleState.winner && (
        <MatchResultModal
          winner={battleState.winner}
          mvpAmmo={resultFacts.mvp ?? battleState.selectedAmmo}
          damagePct={resultFacts.damagePct}
          trophyReward={
            // what was really won or lost (a player with 0 trophies loses none)
            homeRewardFx ? homeRewardFx.trophies
              : battleState.winner === 'player'
              ? Math.round(activeMatchArena.trophyReward * (matchedOpponent?.bucket.rewardMultiplier ?? 1))
              : -Math.round(10 * (matchedOpponent?.bucket.trophyLossMultiplier ?? 1))
          }
          coinReward={Math.round(activeMatchArena.coinReward * (matchedOpponent?.bucket.rewardMultiplier ?? 1))}
          woodReward={Math.round(activeMatchArena.woodReward * (matchedOpponent?.bucket.rewardMultiplier ?? 1))}
          bonus={winBonus}
          blocksDestroyed={resultFacts.blocks}
          turns={battleState.round}
          onDoubleRewards={() => {
            // Doubles the full shown coins (base + bonus) and wood rewards.
            const won = battleState.winner === 'player';
            const mult = matchedOpponent?.bucket.rewardMultiplier ?? 1;
            const extraCoins = won && winBonus ? winBonus.coins : 0;
            const moreCoins = (won ? Math.round(activeMatchArena.coinReward * mult) : 15) + extraCoins;
            const moreWood = won ? Math.round(activeMatchArena.woodReward * mult) : 5;
            buzz('reward');
            earn({ coins: moreCoins, wood: moreWood });
            // the home screen's count-up should show them too
            setHomeRewardFx((fx) => (fx ? { ...fx, coins: fx.coins + moreCoins, wood: fx.wood + moreWood } : fx));
          }}
          onRematch={() => startMatch(selectedArena)}
          onMenu={handleQuitToMenu}
          onMvpTop={(f) => sendToEngine({ type: 'RESULT_VIEW', openBottom: f })}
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
  root: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  home: { flex: 1 },
  page: { backgroundColor: '#1A1F3A' },
  // (still there, but the phone does not draw it)
  homeAway: { opacity: 0 },
  webview: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
});
