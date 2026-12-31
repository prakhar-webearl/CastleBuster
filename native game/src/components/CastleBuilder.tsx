import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, Image, View, useWindowDimensions } from 'react-native';
import { paintedBgFor, PAINTED_DOCK_BGS, PAINTED_ROAD_BGS } from '../features/arenas/paintedBackgrounds';

/** Rows of every painted lake + dock picture (picture pixels): its height and the waterline. */
const DOCK_PIC = { h: 672, water: 468 };
/** Biggest size of the castle here (design units per picture px): a low castle stops growing at it. */
const CASTLE_MAX_K = 0.46;
/** Height of the top bar, free in the middle: the castle may use it (design units). */
const TOP_BAR_FREE = 30;
const HULL_FOAM = require('../../assets/backgrounds/hull_foam.webp');
import { TouchableOpacity } from './SoundTouchable';
import LoadGate, { GatedImage } from './LoadGate';
import BlockPopup from './BlockPopup';
import { NoticePopup } from './GamePopup';
import CastleLevelsPopup from './CastleLevelsPopup';
import RigLevelsPopup from './RigLevelsPopup';
import { canUpgradeCastle, canUpgradeRig } from '../features/castle/jobsLeft';
import { buildFinishGems, buildSeconds, BUILD_WEIGHT, formatBuildTime } from '../features/castle/buildTimes';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { AppText as Text, GameText, HudStrokeText as OutlineText } from './GameText';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import castleConfig from '../features/castle/castleConfig.json';
import { CASTLE_MATERIALS, CASTLE_MATERIAL_LABEL, getBlockLevel,
  BLOCK_UPGRADES,
  canBuildSlot,
  getNextSlots,
  getPlaceName,
  CHEAPEST_BLOCK_WOOD,
  computeCastleStats,
  CASTLE_MAX_LEVEL,
  CASTLE_LEVEL_BLOCKS,
  getWeakBlocks,
  weakBlocksText,
  getCastleLevelArena,
  getCastleCell,
} from '../features/castle/castleRules';
import {
  DEFAULT_RIG_BOXES,
  getRigBuildOptions,
  rigBoxCount,
  getRigArmorPct,
  getRigLevel,
  getRigMaxPieces,
  rigPieceCount,
  rigMaterials,
  type RigBoxMaterial,
  MAX_RIG_BOXES,
  RIG_BOX_ARMOR_PCT,
  RIG_MATERIAL_LABEL,
  RIG_NEXT_MATERIAL,
  RIG_MATERIAL_UNLOCK_ARENA,
  isRigWingCell,
  isRigTowerCell,
  isRigTowerTopCell,
  getRigBuildCells,
  getRigBuildCost,
  getRigCellLabel,
  getRigSeatOwnerCell,
  getRigBoxLevel,
  RigBoxes,
  WarRigId,
} from '../features/castle/warRigsConfig';
import WarRigView, { getWarRigFitWidth } from './WarRigView';
import { currentRig, RigBuildJob, rigBuildViews } from '../features/castle/inProgress';
import { ShopScreen, ShopTab } from './ShopScreen';
import { GemPack, PowerPack } from '../features/economy/gemShop';
import CastleView, { CASTLE_ART, getBlockArt, getCastleSpace, getHullArt } from './CastleView';
import { ArenaPreset, BlockMaterial, CastleCell } from '../types/game';
import { NATIVE_DRIVER } from '../utils/animation';
import { BUILDER_LEVELS, BUILDER_MAX_LEVEL, BuilderUpgrade, builderSeconds, castleJobs } from '../features/castle/arenaBuilders';
import { BuilderLevelUp } from './BuilderLevelUp';
import { BuilderPopup } from './BuilderPopup';
import { TrainBar, TrainCardFx } from './HeroTrainFx';
import { ICON_IMAGES, IconLabel, ResIcon } from './MenuIcons';
import { formatAmount } from '../utils/formatAmount';

const CASTLE_UI_ICONS = {
  castleUp: require('../../assets/castle_icons/castle_up.png'),
  tierWood: require('../../assets/castle_icons/tier_wood.png'),
  armorUp: require('../../assets/castle_icons/armor_up.png'),
  speed: require('../../assets/profile_icons/playtime.png'),
} as const;

/** Dark charcoal-slate fill matching the Home Page HUD panels. */
const STEEL = ['#252934', '#12151C'] as const;

/** The next levels that are still far away: the same charcoal, one step deeper than STEEL. */
const STEEL_DEEP = ['#1A1D26', '#0D0F15'] as const;
/** The yellow gold of the BATTLE button and the Trophy Road bar (no orange): what is on now or comes next. */
const GOLD = ['#FFE06A', '#F7BE27'] as const;
const RIG_ICON = require('../../assets/common/icons/quest_tank.webp');

/** The arena (castle) builder at each level; Mad Max has the Forge Hammer. */
const ARENA_BUILDER_PORTRAITS = [
  require('../../assets/heroes/builder/arena/builder1_portrait.webp'),
  require('../../assets/heroes/builder/arena/builder2_portrait.webp'),
  require('../../assets/heroes/builder/arena/builder3_portrait.webp'),
];
const BUILDER_PORTRAIT_MADMAX = require('../../assets/heroes/madmax/crew_forge_hammer.webp');

/** Without a painted road (should not happen): the tank's tracks this far above the bottom. */
const ROAD_TRACK_FROM_BOTTOM = 87;


interface CastleBuilderProps {
  coins: number;
  wood: number;
  gems: number;
  arenaTheme?: ArenaPreset['theme'];
  arenaIndex?: number;
  /** The Castle arena reached: sets the castle's level and block limit. */
  castleArenaId?: number;
  castle: CastleCell[];
  selectedRig?: WarRigId;
  warRigBoxes?: RigBoxes;
  onSelectRig?: (rig: WarRigId) => void;
  /** Buy the next deck box (placed in the next free slot, wood). */
  /** Add a wood box at a deck cell (the player picks a "+" slot). */
  onAddRigBox?: (cell: number) => void;
  /** Upgrade one deck box to its next material. */
  onUpgradeRigBox?: (index: number) => void;
  /** Boxes being built / upgraded (cell index -> start/end ms). */
  rigBuild?: Record<number, RigBuildJob>;
  /** Finish a box's build right away for gems. */
  onFinishRigWithGems?: (index: number, gemCost: number) => void;
  onBuildBlock: (col: number, row: number, defId: string) => void;
  onFinishWithGems: (col: number, row: number, gemCost: number) => void;
  /** Level of the arena builder (1..3) and his next upgrade with gems. */
  builderLevel?: number;
  /** He is going up a level now: he can't build until it is done. */
  builderUpgrade?: BuilderUpgrade | null;
  /** He just went up from this level: the level-up plays once, the next time this page shows. */
  builderLevelUpFrom?: number | null;
  onBuilderLevelUpSeen?: () => void;
  onUpgradeBuilder?: () => void;
  onFinishBuilderWithGems?: (gemCost: number) => void;
  /** Gem shop, opened by the "+" on the coin / wood / gem counters. */
  powerInv?: { shield: number; bomb: number };
  onBuyGemPack?: (pack: GemPack) => void;
  onBuyPowerPack?: (pack: PowerPack) => void;
  onUpgradeCell: (col: number, row: number) => void;
  onBack: () => void;
}

type BuilderTab = 'building' | 'upgrading' | 'foundations' | 'rigs';

const WhiteLockIcon = ({ size = 15 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M7 10V7a5 5 0 0 1 10 0v3"
      stroke="#ffffff"
      strokeWidth={2.8}
      strokeLinecap="round"
    />
    <Rect
      x={4}
      y={10}
      width={16}
      height={12}
      rx={3}
      fill="#ffffff"
      stroke="#1F5468"
      strokeWidth={1.8}
    />
    <Circle cx={12} cy={16} r={1.8} fill="#1F5468" />
  </Svg>
);

const CastleIcon = ({ size = 15, color = '#FFC93C' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 21V9h3V5h2v2h2V4h2v3h2V5h2v4h3v12H4z"
      fill={color}
      stroke="#1F5468"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
    <Rect x={10} y={14} width={4} height={7} rx={2} fill="#6B3A0A" stroke="#1F5468" strokeWidth={1.4} />
    <Path d="M4 9l3-4 3 4H4zM14 9l3-4 3 4h-6z" fill="#3CA5CB" stroke="#1F5468" strokeWidth={1.4} strokeLinejoin="round" />
  </Svg>
);

const BrickIcon = ({ size = 15 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={3} y={13} width={8.5} height={6} rx={1.2} fill="#E0EBEF" stroke="#1F5468" strokeWidth={1.6} />
    <Rect x={12.5} y={13} width={8.5} height={6} rx={1.2} fill="#B8CBD2" stroke="#1F5468" strokeWidth={1.6} />
    <Rect x={7.5} y={6} width={9} height={6} rx={1.2} fill="#F8FAFC" stroke="#1F5468" strokeWidth={1.6} />
  </Svg>
);

const ShieldIcon = ({ size = 14 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2L4 5.5v6c0 5.2 3.4 9.7 8 11 4.6-1.3 8-5.8 8-11v-6L12 2z"
      fill="#96CEE3"
      stroke="#1F5468"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
    <Path d="M12 4.5v15.4c3.3-1.2 5.6-4.7 5.6-8.4V7L12 4.5z" fill="#2A809F" />
  </Svg>
);

const CheckBadgeIcon = ({ size = 16 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={10} fill="#DCFCE7" stroke="#166534" strokeWidth={1.8} />
    <Path
      d="M7.5 12.5l3 3 6-6.5"
      stroke="#166534"
      strokeWidth={2.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export const CastleBuilder: React.FC<CastleBuilderProps> = ({
  coins,
  wood,
  gems,
  arenaTheme = 'jungle',
  arenaIndex = 1,
  castleArenaId = 1,
  castle,
  selectedRig = 'castle',
  warRigBoxes = DEFAULT_RIG_BOXES,
  onSelectRig,
  onAddRigBox,
  onUpgradeRigBox,
  onBuildBlock,
  onFinishWithGems,
  onUpgradeCell,
  onBack,
  rigBuild = {},
  onFinishRigWithGems,
  builderLevel = 1,
  builderUpgrade = null,
  builderLevelUpFrom = null,
  onBuilderLevelUpSeen,
  onUpgradeBuilder,
  onFinishBuilderWithGems,
  powerInv = { shield: 0, bomb: 0 },
  onBuyGemPack,
  onBuyPowerPack,
}) => {
  const { s, fs, height, scale } = useResponsive();
  const compact = height < 420;
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [tab, setTab] = useState<BuilderTab>('building');
  const { width: screenW, height: screenH } = useWindowDimensions();
  // Mad Max: the road is painted into the background; the tank stands on its back half.
  const paintedRoad = PAINTED_ROAD_BGS[arenaTheme];
  const roadTrackFromBottom = (() => {
    if (!paintedRoad) return ROAD_TRACK_FROM_BOTTOM;
    const k = Math.max(screenW / paintedRoad.w, screenH / paintedRoad.h);
    const offY = (screenH - paintedRoad.h * k) / 2;
    return Math.round(screenH - (offY + paintedRoad.rig * k));
  })();
  // Castle on the painted lake: its hull sits in the water like on the home screen, and the
  // lake + dock (the same picture again, cut at the waterline) are drawn in front of it.
  const rootRef = useRef<any>(null);
  const stageRef = useRef<any>(null);
  const [rootBox, setRootBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [stageBox, setStageBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const measure = (ref: { current: any }, set: (b: { x: number; y: number; w: number; h: number }) => void) => {
    ref.current?.measureInWindow((x: number, y: number, w: number, h: number) => {
      if (w > 0 && h > 0) set({ x, y, w, h });
    });
  };
  // The time is read at every draw, not kept from the last tick: a build finished with gems is over
  // at once (a kept time still saw a second left, and showed "1 gem" for a moment).
  const [, tick] = useState(0);
  const nowMs = Date.now();
  const [buildTarget, setBuildTarget] = useState<{ col: number; row: number } | null>(null);
  const [inspectTarget, setInspectTarget] = useState<CastleCell | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [popScale] = useState(() => new Animated.Value(1));
  const [rigBoxSel, setRigBoxSel] = useState<number | null>(null);
  const [rigBuildTarget, setRigBuildTarget] = useState<number | null>(null);

  // Pop-in squash-and-stretch animation whenever castle blocks change
  useEffect(() => {
    popScale.setValue(0.92);
    Animated.spring(popScale, {
      toValue: 1,
      friction: 5,
      tension: 140,
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [castle, warRigBoxes, popScale]);

  // Tick every 250ms while any block is under construction
  const hasBuilding = castle.some((c) => c.buildEndsAt && c.buildEndsAt > nowMs) || Object.values(rigBuild).some((b) => b.end > nowMs) || (builderUpgrade?.end ?? 0) > nowMs;
  useEffect(() => {
    if (!hasBuilding) return;
    const id = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [hasBuilding]);

  // War rig (Mad Max): one builder, busy while any rig box is being built.
  const rigLeftSec = Math.max(0, ...Object.values(rigBuild).map((b) => (b.end > nowMs ? Math.ceil((b.end - nowMs) / 1000) : 0)));
  const rigBuilderBusy = rigLeftSec > 0;
  const rigBusyTime = formatBuildTime(rigLeftSec);
  // Castle (arena): one builder. He is busy with one block, or with going up a level.
  const jobs = castleJobs(castle, nowMs);
  const upgradeLeftSec = builderUpgrade ? Math.max(0, Math.ceil((builderUpgrade.end - nowMs) / 1000)) : 0;
  const builderUpgrading = upgradeLeftSec > 0;
  const upgradeProgress = builderUpgrade ? Math.max(0, Math.min(1, (nowMs - builderUpgrade.start) / Math.max(1, builderUpgrade.end - builderUpgrade.start))) : 0;
  const builderBusy = builderUpgrading || jobs.length > 0;
  const builderLeftSec = builderUpgrading ? upgradeLeftSec : jobs.length ? Math.min(...jobs.map((c) => Math.ceil((c.buildEndsAt! - nowMs) / 1000))) : 0;
  const busyTime = formatBuildTime(builderLeftSec);
  const builderImg = ARENA_BUILDER_PORTRAITS[builderLevel - 1];
  const castleTime = (weight: number) => builderSeconds(buildSeconds(arenaIndex, weight), builderLevel);
  // builder busy: his job (an old save can have more: the one that ends first) and its finish-now price
  const soonestJob = jobs.length ? jobs.reduce((a, c) => (c.buildEndsAt! < a.buildEndsAt! ? c : a), jobs[0]) : undefined;
  const soonestGems = builderBusy ? buildFinishGems(builderLeftSec) : 0;
  const busyNote = builderUpgrading
    ? `Builder is upgrading (${busyTime}) • finish it now to free him`
    : `Builder is busy (${busyTime}) • finish his job now to free him`;
  const finishSoonest = () => {
    if (!builderBusy || gems < soonestGems) return;
    if (builderUpgrading) {
      onFinishBuilderWithGems?.(soonestGems);
      return;
    }
    if (!soonestJob) return;
    onFinishWithGems(soonestJob.col, soonestJob.row, soonestGems);
    showToast(jobs.length > 1 ? 'Build finished!' : 'Builder is free!');
  };
  const [levelsOpen, setLevelsOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState<ShopTab | null>(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  // "Finish now" popup for a job in progress: a castle block or a war-rig box
  const [finishJob, setFinishJob] = useState<{ kind: 'castle'; col: number; row: number } | { kind: 'rig'; index: number } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2000);
  };

  const showLevelUp = builderLevelUpFrom !== null && selectedRig === 'castle';
  // (nothing may lie over the builder's level-up)
  useEffect(() => {
    if (showLevelUp) setBuilderOpen(false);
  }, [showLevelUp]);

  // Why something can't be built or upgraded right now, in a popup; `action` is the way out of it.
  const [why, setWhy] = useState<{ title: string; message: string; action?: { text: string; run: () => void } } | null>(null);
  const whyOpen = !!why;
  useEffect(() => {
    if (!whyOpen) return;
    // the phone's back button closes the popup, not the page
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setWhy(null);
      return true;
    });
    return () => sub.remove();
  }, [whyOpen]);
  const whyShort = (cost: { coins: number; wood: number }) => {
    const lines = [
      coins < cost.coins && `You need ${cost.coins} coins, you have ${coins}.`,
      wood < cost.wood && `You need ${cost.wood} wood, you have ${wood}.`,
    ].filter(Boolean);
    const noCoins = coins < cost.coins;
    setWhy({
      title: lines.length > 1 ? 'Not Enough Resources' : noCoins ? 'Not Enough Coins' : 'Not Enough Wood',
      message: `${lines.join('\n')}\nWin battles to earn more, or buy it with gems.`,
      action: { text: noCoins ? 'Get Coins' : 'Get Wood', run: () => setShopOpen(noCoins ? 'coins' : 'wood') },
    });
  };
  const whyRigBusy = () => {
    const job = Object.keys(rigBuild).map(Number).find((i) => rigBuild[i].end > nowMs);
    setWhy({
      title: 'Builder Is Busy',
      message: `The builder is working on another piece.\nFree in ${rigBusyTime}. Wait, or finish it now with gems.`,
      action: job === undefined ? undefined : { text: 'Finish Now', run: () => setFinishJob({ kind: 'rig', index: job }) },
    });
  };
  const whyCastleBusy = () => {
    if (builderUpgrading) {
      setWhy({
        title: 'Builder Is Upgrading',
        message: `Your builder is going up to level ${builderLevel + 1}.\nFree in ${busyTime}. Wait, or finish it now with gems.`,
        action: { text: 'Finish Now', run: () => setBuilderOpen(true) },
      });
      return;
    }
    setWhy({
      title: 'Builder Is Busy',
      message: `The builder is working on another block.\nFree in ${busyTime}. Wait, or finish it now with gems.`,
      action: soonestJob && { text: 'Finish Now', run: () => setFinishJob({ kind: 'castle', col: soonestJob.col, row: soonestJob.row }) },
    });
  };
  const whyRigWeak = (reason: string) => setWhy({ title: 'Base Too Weak', message: `${reason}\nTap a block of the War Rig to upgrade it.` });

  const stats = computeCastleStats(castle, castleArenaId);
  // Castle full for its level: the next level (a few arenas on) allows more blocks.
  const castleCapped = castle.length >= stats.maxBlocks && stats.level < CASTLE_MAX_LEVEL;
  const castleNextArena = getCastleLevelArena(stats.level + 1);
  const castleNextBlocks = (CASTLE_LEVEL_BLOCKS[stats.level] ?? stats.maxBlocks) - stats.maxBlocks;
  // Blocks that must be upgraded before the castle can grow (marked in the Upgrading tab, also while
  // the next level's arena is not reached yet).
  const castleWeak = getWeakBlocks(castle, nowMs);

  // ---- War rig castle: add blocks floor by floor, upgrade each block through 6 levels ----
  const rigArmor = getRigArmorPct(warRigBoxes);
  const boxCount = rigBoxCount(warRigBoxes);
  const blocksDone = boxCount >= MAX_RIG_BOXES; // only towers / side wings are left to build
  // Cells the player may build on now (either end of the lowest floor that isn't full), shown as "+" slots.
  // (arenaIndex is the arena's id, 1 and up, as the War Rig rules take it)
  const rigArenaId = arenaIndex;
  const buildOpts = getRigBuildOptions(warRigBoxes, rigArenaId);
  // Boxes still being built: no box can go on top of one until it is done.
  const rigBusy = (i: number) => !!rigBuild[i] && rigBuild[i].end > nowMs;
  const ghostCells = buildOpts.open.filter((c) => c < 5 || !rigBusy(c - 5));
  // Slots the base is still too weak for: shown locked, a tap says what to do first.
  const weakCells = buildOpts.blocked.map((b) => b.cell);
  const lockedArenaCells = getRigBuildCells(warRigBoxes).filter((c) => !ghostCells.includes(c) && !weakCells.includes(c));
  const lockedGhosts = [...weakCells, ...lockedArenaCells];
  const weakReason = (cell: number) => buildOpts.blocked.find((b) => b.cell === cell)?.reason ?? '';
  const rigBuilding = rigBuildViews(rigBuild, nowMs);
  // the art keeps a piece's old level until its upgrade is done
  const shownRig = currentRig(warRigBoxes, rigBuild, nowMs);
  const castleDone = getRigBuildCells(warRigBoxes).length === 0;
  const addArena: number | null = castleDone ? null : ghostCells.length ? rigArenaId : buildOpts.lockedArena;
  const baseTooWeak = !castleDone && !ghostCells.length && !buildOpts.levelCap && weakCells.length > 0;
  const addArenaOk = ghostCells.length > 0;
  // War Rig level (from the Mad Max arena) caps how many castle pieces may be built.
  const rigLevel = getRigLevel(rigArenaId);
  const rigPieces = rigPieceCount(warRigBoxes);
  const rigMaxPieces = getRigMaxPieces(rigArenaId);
  const levelCapped = !!buildOpts.levelCap;
  const rigTopMat = rigMaterials(warRigBoxes).reduce<RigBoxMaterial | null>((best, m) => (!best || getRigBoxLevel(m) > getRigBoxLevel(best) ? m : best), null);
  const floorCount = (row: number) => warRigBoxes.slice(row * 5, row * 5 + 5).filter(Boolean).length;
  const rigBuildHint =
    castleDone ? 'CASTLE COMPLETE'
    : levelCapped ? `WAR RIG LVL ${rigLevel} FULL: ${rigPieces} / ${rigMaxPieces} PIECES`
    : baseTooWeak ? 'BASE TOO WEAK: UPGRADE IT FIRST'
    : blocksDone ? 'BUILD THE TOWERS AND SIDE WINGS'
    : floorCount(0) < 5 ? `1ST FLOOR: ${floorCount(0)} / 5 BLOCKS`
    : floorCount(1) < 5 ? `2ND FLOOR: ${floorCount(1)} / 5 BLOCKS`
    : `3RD FLOOR: ${floorCount(2)} / 5 BLOCKS`;
  const boxLabel = (cell: number) => getRigCellLabel(cell);
  // The ADD button builds the first open slot: blocks first, then wings, then towers.
  const addTarget: number | undefined = ghostCells[0];
  const addCost = getRigBuildCost(warRigBoxes, addTarget ?? 0);
  const isTowerCell = (c: number) => isRigTowerCell(c);
  const addWhat = addTarget === undefined ? 'block' : isRigWingCell(addTarget) ? 'wing' : isRigTowerTopCell(addTarget) ? 'towerTop' : isTowerCell(addTarget) ? 'tower' : 'block';
  const canAffordAdd = coins >= addCost.coins && wood >= addCost.wood;
  const mmLabel = (arenaId: number) => `Mad Max ${Math.floor((arenaId - 29) / 10) + 1}.${((arenaId - 29) % 10) + 1}`;
  const addRigBox = (cell?: number) => {
    if (cell !== undefined && weakCells.includes(cell)) {
      whyRigWeak(weakReason(cell));
      return;
    }
    if (baseTooWeak) {
      whyRigWeak(weakReason(weakCells[0]));
      return;
    }
    if (addArena === null) return;
    if (!addArenaOk) {
      setWhy(
        levelCapped
          ? {
              title: `War Rig Level ${rigLevel} Is Full`,
              message: `All ${rigMaxPieces} pieces of this level are built.\nReach ${mmLabel(addArena)} to open Level ${rigLevel + 1} with ${getRigMaxPieces(addArena)} pieces.`,
              action: { text: 'See Levels', run: () => setLevelsOpen(true) },
            }
          : { title: 'Next Floor Locked', message: `The next floor opens at ${mmLabel(addArena)}.\nWin battles to get there.` }
      );
      return;
    }
    const target = cell ?? ghostCells[0];
    const cost = getRigBuildCost(warRigBoxes, target);
    if (rigBuilderBusy) {
      whyRigBusy();
      return;
    }
    if (coins < cost.coins || wood < cost.wood) {
      whyShort(cost);
      return;
    }
    onAddRigBox?.(target);
    setRigBoxSel(getRigSeatOwnerCell(target));
    showToast(isRigWingCell(target) ? 'Wing added!' : isRigTowerTopCell(target) ? 'Tower top added!' : isTowerCell(target) ? 'Tower added!' : `Block ${boxCount + 1} added!`);
  };
  const selMat = rigBoxSel !== null ? warRigBoxes[rigBoxSel] : undefined;
  const selUp = selMat ? RIG_NEXT_MATERIAL[selMat] : null;
  /** Arena where the selected block's next level opens (null = open now). */
  const selUpLockArena = selUp && rigArenaId < RIG_MATERIAL_UNLOCK_ARENA[selUp.next] ? RIG_MATERIAL_UNLOCK_ARENA[selUp.next] : null;
  const selBuild = rigBoxSel !== null ? rigBuilding[rigBoxSel] : undefined;
  const selGemCost = selBuild ? buildFinishGems(selBuild.remSec) : 0;
  const finishSelBox = () => {
    if (rigBoxSel === null || !selBuild) return;
    setFinishJob({ kind: 'rig', index: rigBoxSel });
  };
  const upgradeSelBox = () => {
    if (rigBoxSel === null || !selMat || !selUp) return;
    if (selUpLockArena !== null) {
      setWhy({
        title: 'Upgrade Locked',
        message: `Level ${getRigBoxLevel(selUp.next)} (${RIG_MATERIAL_LABEL[selUp.next]}) opens at ${mmLabel(selUpLockArena)}.\nWin battles to get there.`,
      });
      return;
    }
    if (rigBuilderBusy) {
      whyRigBusy();
      return;
    }
    if (coins < selUp.coins || wood < selUp.wood) {
      whyShort(selUp);
      return;
    }
    onUpgradeRigBox?.(rigBoxSel);
    showToast(`${boxLabel(rigBoxSel)} upgraded to LV ${getRigBoxLevel(selUp.next)} ${RIG_MATERIAL_LABEL[selUp.next]}!`);
  };
  const renderRigActions = (row = false) => (
    <View style={row ? { flexDirection: 'row', alignSelf: 'stretch', gap: 6 } : { alignSelf: 'stretch', gap: 6 }}>
      {selMat && selBuild ? (
        // Box still being built: finish it now for gems
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={finishSelBox}
          style={[styles.rigUpgradeButton, row && styles.rigBtnCompact, gems >= selGemCost && styles.rigUpgradeButtonReady]}
        >
          <GameText style={gems >= selGemCost ? [styles.rigUpgradeTitle, styles.rigUpgradeTitleReady] : styles.rigUpgradeTitle} numberOfLines={1}>
            {`${boxLabel(rigBoxSel!)}: BUILDING ${formatBuildTime(selBuild.remSec)}`}
          </GameText>
          <View style={styles.rigCostRow}>
            <Text style={styles.rigUpgradeSub}>FINISH NOW</Text>
            <IconLabel icon="gem" size={s(13)} textStyle={styles.rigUpgradeSub}>{selGemCost}</IconLabel>
          </View>
        </TouchableOpacity>
      ) : selMat ? (
        selUp && selUpLockArena !== null ? (
          // next level not open yet: tells which Mad Max arena opens it
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={upgradeSelBox}
            style={[styles.rigUpgradeButton, row && styles.rigBtnCompact]}
          >
            <GameText style={styles.rigUpgradeTitle} numberOfLines={1}>
              {`🔒 LV ${getRigBoxLevel(selUp.next)} ${RIG_MATERIAL_LABEL[selUp.next].toUpperCase()}`}
            </GameText>
            <Text style={styles.rigUpgradeSub}>{`UNLOCKS AT ${mmLabel(selUpLockArena).toUpperCase()}`}</Text>
          </TouchableOpacity>
        ) : selUp ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={upgradeSelBox}
            style={[styles.rigUpgradeButton, row && styles.rigBtnCompact, !rigBuilderBusy && coins >= selUp.coins && wood >= selUp.wood && styles.rigUpgradeButtonReady]}
          >
            <GameText style={!rigBuilderBusy && coins >= selUp.coins && wood >= selUp.wood ? [styles.rigUpgradeTitle, styles.rigUpgradeTitleReady] : styles.rigUpgradeTitle} numberOfLines={1}>
              {`${boxLabel(rigBoxSel!)}: LV ${getRigBoxLevel(selMat)} → LV ${getRigBoxLevel(selUp.next)} ${RIG_MATERIAL_LABEL[selUp.next].toUpperCase()}`}
            </GameText>
            {rigBuilderBusy ? (
              <Text style={styles.rigUpgradeSub}>{`BUILDER BUSY  •  ${rigBusyTime}`}</Text>
            ) : (
            <View style={styles.rigCostRow}>
              <IconLabel icon="coin" size={s(13)} textStyle={styles.rigUpgradeSub}>{selUp.coins}</IconLabel>
              <Text style={styles.rigUpgradeSub}>•</Text>
              <IconLabel icon="wood" size={s(13)} textStyle={styles.rigUpgradeSub}>{selUp.wood}</IconLabel>
              <Text style={styles.rigUpgradeSub}>{`•  ⏱ ${formatBuildTime(buildSeconds(arenaIndex, BUILD_WEIGHT.rigUpgrade[selUp.next] ?? 1))}`}</Text>
              <Text style={styles.rigUpgradeSub}>{`•  +${RIG_BOX_ARMOR_PCT[selUp.next] - RIG_BOX_ARMOR_PCT[selMat]}% ARMOR`}</Text>
            </View>
            )}
          </TouchableOpacity>
        ) : (
          <View style={[styles.rigMaxBadge, row && styles.rigBtnCompact, row && { justifyContent: 'center' }]}>
            <GameText style={styles.rigMaxText}>{`${boxLabel(rigBoxSel!)}: LV 6 STONE  •  MAX`}</GameText>
          </View>
        )
      ) : null}
      {/* The compact dock shows one action: the selected box's upgrade, else add box. */}
      {row && selMat ? null : addArena !== null || baseTooWeak ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => addRigBox()}
          style={[styles.rigUpgradeButton, { transform: [{ skewX: '-6deg' }] }, row && styles.rigBtnCompact, addArenaOk && canAffordAdd && !rigBuilderBusy && styles.rigUpgradeButtonReady]}
        >
          <GameText style={addArenaOk && canAffordAdd && !rigBuilderBusy ? [styles.rigUpgradeTitle, styles.rigUpgradeTitleReady] : styles.rigUpgradeTitle} numberOfLines={1}>
            {baseTooWeak ? `BASE TOO WEAK` : !addArenaOk ? (levelCapped ? `LEVEL ${rigLevel} FULL  ${rigPieces}/${rigMaxPieces}` : `NEXT FLOOR LOCKED`) : addWhat === 'wing' ? `ADD SIDE WING` : addWhat === 'tower' ? `ADD TOWER` : addWhat === 'towerTop' ? `ADD TOWER TOP` : `ADD BLOCK ${boxCount + 1} / ${MAX_RIG_BOXES}`}
          </GameText>
          {addArenaOk && rigBuilderBusy ? (
            <Text style={styles.rigUpgradeSub}>{`BUILDER BUSY  •  ${rigBusyTime}`}</Text>
          ) : addArenaOk ? (
            <View style={styles.rigCostRow}>
              <IconLabel icon="coin" size={s(13)} textStyle={styles.rigUpgradeSub}>{addCost.coins}</IconLabel>
              <Text style={styles.rigUpgradeSub}>•</Text>
              <IconLabel icon="wood" size={s(13)} textStyle={styles.rigUpgradeSub}>{addCost.wood}</IconLabel>
              <Text style={styles.rigUpgradeSub}>{`•  ⏱ ${formatBuildTime(buildSeconds(arenaIndex, addWhat === 'block' ? BUILD_WEIGHT.rigBox : BUILD_WEIGHT.rigWingOrTower))}`}</Text>
              {addWhat === 'block' && <Text style={styles.rigUpgradeSub}>{`•  +${RIG_BOX_ARMOR_PCT.wood}% ARMOR`}</Text>}
            </View>
          ) : (
            <Text style={styles.rigUpgradeSub} numberOfLines={1}>
              {baseTooWeak
                ? `UPGRADE THE BASE TO ${(weakReason(weakCells[0]).match(/Level \d+/) ?? ['A HIGHER LEVEL'])[0].toUpperCase()}`
                : levelCapped ? `More pieces at ${mmLabel(addArena ?? 0)}` : `Unlocks at ${mmLabel(addArena ?? 0)}`}
            </Text>
          )}
        </TouchableOpacity>
      ) : (
        <View style={[styles.rigMaxBadge, row && styles.rigBtnCompact, row && { justifyContent: 'center' }]}>
          <GameText style={styles.rigMaxText}>{`CASTLE COMPLETE  •  ${MAX_RIG_BOXES} BLOCKS`}</GameText>
        </View>
      )}
    </View>
  );
  // Red dot on the Upgrading tab: only when an upgrade can be started this moment (a free builder,
  // the next level open in this arena, and enough to pay for it).
  const hasUpgradable = selectedRig === 'war_rig'
    ? !rigBuilderBusy && canUpgradeRig(warRigBoxes, rigArenaId, coins, wood)
    : !builderBusy && canUpgradeCastle(castle, arenaIndex, coins, nowMs);
  // A new block is always a Timber Wall; the higher levels come one step at a time by upgrading it.
  const allDefs = (Object.values(castleConfig.blocks) as any[]).filter((d) => d.tier === 'wood');

  // The next free place of each floor, in the Building tab (with a lock or grey until it can be built).
  const castleGhosts =
    tab !== 'building'
      ? []
      : getNextSlots(castle)
          .map(({ col, row }) => ({
            col,
            row,
            look: !canBuildSlot(castle, col, row, stats.maxBlocks).ok ? 'locked' as const : builderBusy || wood < CHEAPEST_BLOCK_WOOD ? 'wait' as const : 'ready' as const,
          }))
          // not over a block still being built: its finish button is there
          .filter((g) => !((getCastleCell(castle, g.col, g.row - 1)?.buildEndsAt ?? 0) > nowMs));
  const pressCastleGhost = (col: number, row: number) => {
    // the rules first: waiting for a builder or getting wood would not help against them
    const check = canBuildSlot(castle, col, row, stats.maxBlocks);
    if (!check.ok) {
      setWhy(
        castleCapped
          ? {
              title: `Castle Level ${stats.level} Is Full`,
              message: `All ${stats.maxBlocks} blocks of this level are built.\nReach Arena ${castleNextArena} to open Level ${stats.level + 1} with ${CASTLE_LEVEL_BLOCKS[stats.level]} blocks.`,
              action: { text: 'See Levels', run: () => setLevelsOpen(true) },
            }
          : castleWeak.length > 0
            ? {
                title: 'Castle Too Weak',
                message: `The blocks below can't carry more yet.\n${weakBlocksText(castle, castleWeak)}.`,
                action: { text: 'Go Upgrade', run: () => setTab('upgrading') },
              }
            : { title: "Can't Build Here Yet", message: `${check.reason}.` }
      );
      return;
    }
    if (builderBusy) {
      whyCastleBusy();
      return;
    }
    if (wood < CHEAPEST_BLOCK_WOOD) {
      whyShort({ coins: 0, wood: CHEAPEST_BLOCK_WOOD });
      return;
    }
    setBuildTarget({ col, row });
  };

  // War rig build view: the tank stands on the home-style road at the bottom, big,
  // and its info + add/upgrade buttons sit above it.
  const showRigOnRoad = tab !== 'rigs' && selectedRig !== 'castle';
  const rigFitW = getWarRigFitWidth(
    warRigBoxes,
    Math.min(screenW * 0.78, s(700)),
    Math.max(s(180), screenH - roadTrackFromBottom - s(16)),
    [...ghostCells, ...lockedGhosts],
    Object.keys(rigBuilding).map(Number)
  );

  const lakeDock = selectedRig === 'castle' && tab !== 'rigs' ? PAINTED_DOCK_BGS[arenaTheme] : undefined;
  const onLake = (() => {
    if (!lakeDock || !rootBox || !stageBox) return null;
    const k = Math.max(rootBox.w / lakeDock.w, rootBox.h / DOCK_PIC.h);
    const offX = (rootBox.w - lakeDock.w * k) / 2;
    const offY = (rootBox.h - DOCK_PIC.h * k) / 2;
    const stageTop = stageBox.y - rootBox.y;
    const stageLeft = stageBox.x - rootBox.x;
    const waterTop = offY + DOCK_PIC.water * k - stageTop; // waterline, from the stage's top
    // the hull's waterline meets the lake (centerStage has 2px bottom padding)
    return { dock: lakeDock, k, waterTop, picLeft: offX - stageLeft };
  })();
  // The castle is as big as fits over the water, with room for the "+" of its next blocks and the
  // countdown over a block being built (the same size in both tabs).
  const castleSpace = getCastleSpace(castle, getNextSlots(castle), nowMs);
  const castleDraft = CASTLE_ART.bottom - CASTLE_ART.water;
  const castleK = !stageBox
    ? s(189) / CASTLE_ART.hullW
    : Math.min(
        CASTLE_MAX_K * scale,
        (stageBox.w - s(8)) / castleSpace.w,
        onLake ? (onLake.waterTop - s(jobs.length ? 12 : 6)) / castleSpace.h : (stageBox.h - s(16)) / (castleSpace.h + castleDraft)
      );
  const castleMargin = onLake && stageBox ? stageBox.h - s(2) - (onLake.waterTop + castleDraft * castleK) : 0;
  /** Prices on the blocks grow with them. */
  const badgeScale = { transform: [{ scale: Math.max(1, Math.min(1.5, castleK / (0.26 * scale))) }] };

  return (
    <View style={styles.outerRoot} ref={rootRef} onLayout={() => measure(rootRef, setRootBox)}>
      <LoadGate ready={!!rootBox && !!stageBox}>
      {/* Arena background, crisp like the reference art */}
      <GatedImage source={paintedBgFor(arenaTheme)} style={styles.bgImage} resizeMode="cover" />
      <View style={styles.container}>
        {/* Top chunky resource bar + home */}
        <View style={styles.topBar} pointerEvents="box-none">
          <View style={styles.resGroup} pointerEvents="box-none">
            {([['coin', coins], ['wood', wood], ['gem', gems]] as const).map(([icon, amount]) => (
              <TouchableOpacity
                key={icon}
                style={styles.resPill}
                activeOpacity={0.85}
                hitSlop={{ top: 8, bottom: 10, left: 12, right: 0 }}
                onPress={() => setShopOpen(icon === 'gem' ? 'gems' : icon === 'wood' ? 'wood' : 'coins')}
                accessibilityRole="button"
                accessibilityLabel={icon === 'gem' ? 'Open the gem shop' : `Get more ${icon === 'coin' ? 'coins' : 'wood'}`}
              >
                <View style={styles.resIconWrap}>
                  <ResIcon name={icon} size={s(30)} />
                </View>
                <GameText style={styles.resValue}>{formatAmount(amount)}</GameText>
                <View style={styles.resPlus}>
                  <Text style={styles.resPlusText}>+</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.topRightRow}>
            <TouchableOpacity
              style={styles.homeBtn}
              sound="back"
              onPress={onBack}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Return to home"
            >
              <LinearGradient colors={['#384152', '#1C212C']} style={styles.homeBtnGrad}>
                <ResIcon name="home" size={s(24)} style={{ transform: [{ skewX: '10deg' }] }} />
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.bodyRow}>
          {/* Castle status: a charcoal card like FORGE on the home page, one line per fact */}
          <View style={styles.leftCol}>
            <LinearGradient colors={STEEL} style={styles.statBoard}>
              <View style={styles.boardHead}>
                <Image source={selectedRig === 'war_rig' ? RIG_ICON : ICON_IMAGES.castle} style={styles.boardIcon} resizeMode="contain" />
                <View style={{ flex: 1 }}>
                  <OutlineText style={styles.castleTitle} strokeWidth={s(1.6)} numberOfLines={1}>{selectedRig === 'war_rig' ? 'WAR RIG' : 'CASTLE'}</OutlineText>
                  <GameText style={styles.levelText}>LEVEL {selectedRig === 'war_rig' ? rigLevel : stats.level}</GameText>
                </View>
              </View>
              {[
                {
                  label: selectedRig === 'war_rig' ? 'PIECES' : 'BLOCKS',
                  icon: CASTLE_UI_ICONS.castleUp,
                  value: selectedRig === 'war_rig' ? `${rigPieces}/${rigMaxPieces}` : `${stats.builtCount}/${stats.maxBlocks}`,
                  part: selectedRig === 'war_rig' ? rigPieces / rigMaxPieces : stats.builtCount / stats.maxBlocks,
                },
                { label: 'TIER', icon: CASTLE_UI_ICONS.tierWood, value: selectedRig === 'war_rig' ? (rigTopMat ? RIG_MATERIAL_LABEL[rigTopMat] : '-') : stats.maxTierLabel },
                { label: 'ARMOR', icon: CASTLE_UI_ICONS.armorUp, value: selectedRig === 'war_rig' ? `+${rigArmor}%` : `${stats.totalHp}` },
                { label: 'SPEED', icon: CASTLE_UI_ICONS.speed, value: `${Math.round(stats.speedMultiplier * 100)}%` },
              ].map((row) => (
                <View key={row.label} style={styles.statRibbon}>
                  {row.part !== undefined && <View style={[styles.statPart, { width: `${Math.min(1, row.part) * 100}%` }]} />}
                  <View style={styles.statIconWrap}>
                    <Image source={row.icon} style={{ width: s(27), height: s(27) }} resizeMode="contain" />
                  </View>
                  <GameText style={styles.statLabel}>{row.label}</GameText>
                  <GameText style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{row.value}</GameText>
                </View>
              ))}

              {!compact && (
              <View style={styles.hintRibbon}>
                <View style={styles.hintInfo}>
                  <GameText style={styles.hintInfoText}>i</GameText>
                </View>
                <GameText style={styles.hintText}>
                  {selectedRig === 'war_rig' ? (
                    <>Win <GameText style={styles.hintHighlight}>arenas</GameText> to raise your War Rig level!</>
                  ) : (
                    castleCapped ? (
                      <>Level full! <GameText style={styles.hintHighlight}>Arena {castleNextArena}</GameText> gives {castleNextBlocks} more blocks.</>
                    ) : castleWeak.length > 0 ? (
                      <GameText style={styles.hintHighlight}>{weakBlocksText(castle, castleWeak)}.</GameText>
                    ) : (
                      <>Win <GameText style={styles.hintHighlight}>arenas</GameText> to raise your Castle level!</>
                    )
                  )}
                </GameText>
              </View>
              )}
            </LinearGradient>
          </View>

          {/* Center: castle stack, ghost build bays, or Royal Castle vs War Rig */}
          <View
            ref={stageRef}
            onLayout={() => measure(stageRef, setStageBox)}
            style={[
              styles.centerStage,
              tab === 'rigs' ? { justifyContent: 'center', zIndex: 20 } : showRigOnRoad ? { justifyContent: 'flex-start' }
                // the castle's towers go up between the coins and the home button
                : { marginTop: -s(TOP_BAR_FREE) },
            ]}
          >
            {tab === 'rigs' ? (
              (() => {
                const rigUnlocked = arenaIndex >= 29;
                return (
                  <View style={styles.rigCarouselWrap}>
                    {/* 1. Royal Castle Card */}
                    <View style={[styles.rigFooterCard, selectedRig === 'castle' && styles.rigCardEquipped]}>
                      <Image source={getHullArt()} style={{ width: 64, height: 44 }} resizeMode="contain" />
                      <View style={{ flex: 1 }}>
                        <GameText style={styles.rigName} numberOfLines={1}>Royal Castle</GameText>
                        <Text style={styles.rigSub} numberOfLines={1}>Classic • Custom Modular Floors</Text>
                      </View>
                      <TouchableOpacity
                        activeOpacity={0.82}
                        onPress={() => {
                          onSelectRig?.('castle');
                          showToast('✅ Equipped Royal Castle!');
                        }}
                        style={[styles.rigBigCta, selectedRig === 'castle' ? styles.rigCtaEquipped : styles.rigCtaOpen]}
                      >
                        <GameText style={selectedRig === 'castle' ? [styles.rigCtaTxt, styles.rigCtaTxtDark] : styles.rigCtaTxt}>
                          {selectedRig === 'castle' ? '✓ EQUIPPED' : 'EQUIP'}
                        </GameText>
                      </TouchableOpacity>
                    </View>

                    {/* 2. Single Upgradeable Mad Max War Rig (8 Levels across 4 Themes) */}
                    <View style={[styles.rigFooterCard, { flexDirection: 'column', alignItems: 'stretch', gap: 8 }, selectedRig === 'war_rig' && styles.rigCardEquipped]}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={[{ width: 92, height: 60, alignItems: 'center', justifyContent: 'flex-end' }, !rigUnlocked && { opacity: 0.5 }]}>
                          <WarRigView boxes={shownRig} width={getWarRigFitWidth(shownRig, 92, 60)} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <GameText style={styles.rigName} numberOfLines={1}>
                            War Tanker
                          </GameText>
                          <Text style={styles.rigSub} numberOfLines={1}>
                            Modular deck • +{rigArmor}% Armor
                          </Text>
                          <Text style={styles.rigSub}>{boxCount} of {MAX_RIG_BOXES} boxes</Text>
                        </View>
                        <TouchableOpacity
                          activeOpacity={0.82}
                          onPress={() => {
                            if (!rigUnlocked) {
                              showToast('Unlock War Tanker at Mad Max 1.1 (Arena 29).');
                              return;
                            }
                            onSelectRig?.('war_rig');
                            showToast('War Tanker equipped.');
                          }}
                          style={[
                            styles.rigBigCta,
                            selectedRig === 'war_rig' ? styles.rigCtaEquipped : rigUnlocked ? styles.rigCtaOpen : styles.rigCtaLocked,
                          ]}
                        >
                          <GameText style={selectedRig === 'war_rig' ? [styles.rigCtaTxt, styles.rigCtaTxtDark] : styles.rigCtaTxt}>
                            {selectedRig === 'war_rig' ? '✓ EQUIPPED' : rigUnlocked ? 'EQUIP' : '🔒 Mad Max 1.1'}
                          </GameText>
                        </TouchableOpacity>
                      </View>

                      {rigUnlocked && renderRigActions()}
                    </View>
                  </View>
                );
              })()
            ) : selectedRig !== 'castle' ? (
              null
            ) : (
              <Animated.View style={[styles.verticalStack, { transform: [{ scale: popScale }], transformOrigin: 'bottom' }, onLake && { marginBottom: castleMargin }]}>
                <CastleView
                  castle={castle}
                  k={castleK}
                  nowMs={nowMs}
                  onPressBlock={setInspectTarget}
                  ghosts={castleGhosts}
                  onPressGhost={pressCastleGhost}
                  onPressBuilding={(cell) => setFinishJob({ kind: 'castle', col: cell.col, row: cell.row })}
                  renderBuilding={(_, remSec) => (
                    <View style={styles.gemFinishPill} pointerEvents="none">
                      <IconLabel icon="gem" size={s(10)} textStyle={styles.gemFinishText}>{buildFinishGems(remSec)}</IconLabel>
                    </View>
                  )}
                  renderBlock={(cell) => {
                    if (tab !== 'upgrading') return null;
                    const up = BLOCK_UPGRADES[cell.material];
                    const reqArena = up ? ((castleConfig.tierUnlockArenas as Record<string, number>)[up.next] ?? 1) : 1;
                    if (!up) {
                      return <View style={[styles.blockBadge, styles.blockBadgeMax, badgeScale]}><Text style={styles.blockBadgeText} numberOfLines={1}>MAX</Text></View>;
                    }
                    if (arenaIndex < reqArena) {
                      return (
                        <View style={[styles.blockBadge, badgeScale]}>
                          <WhiteLockIcon size={s(9)} />
                          <Text style={styles.blockBadgeText} numberOfLines={1}>A{reqArena}</Text>
                        </View>
                      );
                    }
                    return (
                      <View style={[styles.blockBadge, coins >= up.cost && styles.blockBadgeOpen, castleWeak.some((q) => q.col === cell.col && q.row === cell.row) && styles.blockBadgeNeed, badgeScale]}>
                        <IconLabel icon="coin" size={s(10)} textStyle={styles.blockBadgeText}>{up.cost}</IconLabel>
                      </View>
                    );
                  }}
                />
              </Animated.View>
            )}
            {onLake ? (
              <>
                {/* lake + dock in front of the hull, lined up with the background picture */}
                <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: onLake.waterTop, bottom: 0, overflow: 'hidden', zIndex: 5 }}>
                  <GatedImage
                    source={onLake.dock.src}
                    style={{ position: 'absolute', left: onLake.picLeft, top: -DOCK_PIC.water * onLake.k, width: onLake.dock.w * onLake.k, height: DOCK_PIC.h * onLake.k }}
                    resizeMode="stretch"
                  />
                </View>
                <GatedImage
                  source={HULL_FOAM}
                  pointerEvents="none"
                  style={{ position: 'absolute', alignSelf: 'center', top: onLake.waterTop - s(9), width: castleSpace.shipW * castleK * 1.18, height: s(16), zIndex: 6, opacity: 0.9 }}
                  resizeMode="stretch"
                />
              </>
            ) : (
              <View style={styles.groundShadow} pointerEvents="none" />
            )}
          </View>

          {/* Right: builder card + arena milestones (reference style) */}
          <View style={styles.rightCol}>
            {(() => {
              // the builder, on a button like the home page's: his level (castle only) and FREE or the time left
              const rig = selectedRig === 'war_rig';
              const busy = rig ? rigBuilderBusy : builderBusy;
              const next = rig ? undefined : BUILDER_LEVELS[builderLevel];
              const face = (
                <LinearGradient colors={STEEL} style={styles.builderFace}>
                  {!rig && builderUpgrading && <View style={styles.builderBar}><TrainBar progress={upgradeProgress} /></View>}
                  {/* (the golden frame lies behind him: he rises out of the button) */}
                  {!rig && builderUpgrading && <TrainCardFx part="frame" width={s(112)} height={s(40)} radius={s(7)} />}
                  <Image source={rig ? BUILDER_PORTRAIT_MADMAX : builderImg} style={rig ? [styles.builderImg, styles.builderImgTall] : builderLevel === 1 ? [styles.builderImg, styles.builderImgSmall] : styles.builderImg} resizeMode="contain" />
                  <View style={styles.builderCopy}>
                    <OutlineText style={styles.builderTitle} strokeWidth={s(1)} numberOfLines={1}>{rig ? 'BUILDER' : builderUpgrading ? `LV ${builderLevel} → ${builderLevel + 1}` : builderLevel >= BUILDER_MAX_LEVEL ? 'LV MAX' : `LEVEL ${builderLevel}`}</OutlineText>
                    <GameText style={busy ? [styles.builderState, { color: '#FFD868' }] : styles.builderState} numberOfLines={1}>{busy ? (rig ? rigBusyTime : busyTime) : 'FREE'}</GameText>
                  </View>
                  {!!next && !busy && gems >= next.gems && <View style={styles.builderUp}><GameText style={styles.builderUpText}>▲</GameText></View>}
                  {!rig && builderUpgrading && <TrainCardFx part="arrows" width={s(112)} height={s(40)} arrowsW={s(46)} />}
                </LinearGradient>
              );
              return rig ? <View style={styles.builderBtn}>{face}</View> : (
                <TouchableOpacity style={styles.builderBtn} activeOpacity={0.85} onPress={() => setBuilderOpen(true)} accessibilityRole="button" accessibilityLabel={`Builder, level ${builderLevel}`}>
                  {face}
                </TouchableOpacity>
              );
            })()}

            {(() => {
              // What the next arenas give: castle = more blocks / new block levels; war rig = new block levels.
              const raw: { at: number; what: string }[] =
                selectedRig === 'war_rig'
                  ? (Object.entries(RIG_MATERIAL_UNLOCK_ARENA) as [RigBoxMaterial, number][])
                      .filter(([m]) => m !== 'wood')
                      .map(([m, at]) => ({ at, what: `LV ${getRigBoxLevel(m)} ${RIG_MATERIAL_LABEL[m]}` }))
                  : [
                      ...Array.from({ length: CASTLE_MAX_LEVEL - 1 }, (_, i) => ({
                        at: getCastleLevelArena(i + 2),
                        what: `LV ${i + 2}: ${CASTLE_LEVEL_BLOCKS[i + 1]} blocks`,
                      })),
                      ...CASTLE_MATERIALS.slice(1).map((m) => ({
                        at: (castleConfig.tierUnlockArenas as Record<string, number>)[m] ?? 1,
                        what: CASTLE_MATERIAL_LABEL[m],
                      })),
                    ];
              // same arena twice: one card ("Arena 4 • 5 blocks + Iron")
              const merged: { at: number; what: string }[] = [];
              raw.sort((x, y) => x.at - y.at).forEach((m) => {
                const same = merged.find((x) => x.at === m.at);
                if (same) same.what += ` + ${m.what}`;
                else merged.push({ ...m });
              });
              // the last one reached + the next two (or the last three when all are reached)
              const next = merged.findIndex((m) => arenaIndex < m.at);
              const from = next < 0 ? Math.max(0, merged.length - 3) : Math.max(0, Math.min(next - 1, merged.length - 3));
              const shown = merged.slice(from, from + 3);
              const cards = shown.map((ar) => {
                // Done: the home buttons' charcoal with a small tick. Next to unlock: gold. Later ones: darker.
                const unlocked = arenaIndex >= ar.at;
                const isNext = merged[next]?.at === ar.at;
                const label = ar.at >= 29 ? mmLabel(ar.at) : `Arena ${ar.at}`;
                return (
                  <LinearGradient
                    key={ar.at}
                    colors={unlocked ? STEEL : isNext ? GOLD : STEEL_DEEP}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                    style={[styles.arenaCard, isNext && styles.arenaCardNext]}
                  >
                    {unlocked && <View style={styles.arenaTick}><CheckBadgeIcon size={s(16)} /></View>}
                    <View style={styles.arenaTop}>
                      {!unlocked && <WhiteLockIcon size={s(12)} />}
                      <OutlineText style={styles.arenaLockText} strokeWidth={s(1.2)} numberOfLines={1}>{label}</OutlineText>
                    </View>
                    <GameText style={isNext ? [styles.arenaGives, { color: '#2A2208' }] : styles.arenaGives} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{ar.what}</GameText>
                  </LinearGradient>
                );
              });
              // a tap opens the list of all levels (castle or War Rig)
              return (
                <TouchableOpacity activeOpacity={0.85} onPress={() => setLevelsOpen(true)} style={styles.levelCards} accessibilityRole="button" accessibilityLabel="All levels">
                  {cards}
                  <View style={styles.allLevels}>
                    <GameText style={styles.allLevelsText}>ALL LEVELS</GameText>
                  </View>
                </TouchableOpacity>
              );
            })()}
          </View>
        </View>

        {/* Bottom chunky tabs */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'building' && styles.tabBtnOn]}
            onPress={() => setTab('building')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={tab === 'building' ? GOLD : STEEL} style={styles.tabFill}>
              <Image source={ICON_IMAGES.forgeAnvil} style={styles.tabIcon} resizeMode="contain" />
              <OutlineText style={tab === 'building' ? styles.tabText : [styles.tabText, styles.tabTextOff]} strokeWidth={s(1.4)}>BUILDING</OutlineText>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, tab === 'upgrading' && styles.tabBtnOn]}
            onPress={() => setTab('upgrading')}
            activeOpacity={0.85}
          >
            <LinearGradient colors={tab === 'upgrading' ? GOLD : STEEL} style={styles.tabFill}>
              <Image source={CASTLE_UI_ICONS.castleUp} style={styles.tabIcon} resizeMode="contain" />
              {hasUpgradable && tab !== 'upgrading' && <View style={styles.redDot} />}
              <OutlineText style={tab === 'upgrading' ? styles.tabText : [styles.tabText, styles.tabTextOff]} strokeWidth={s(1.4)}>UPGRADING</OutlineText>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {showLevelUp && <BuilderLevelUp key={builderLevelUpFrom} images={ARENA_BUILDER_PORTRAITS} from={builderLevelUpFrom!} onDone={() => onBuilderLevelUpSeen?.()} />}

        {toast && (
          <View style={styles.toastPill} pointerEvents="none">
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        )}

        {/* Finish a build now with gems (same popup as build / upgrade): 1 gem per minute left */}
        {(() => {
          if (!finishJob) return null;
          const tiers = castleConfig.tierStats as Record<string, { hp: number }>;
          const lv = getBlockLevel;
          let endsAt = 0;
          let name = '';
          let portrait = BUILDER_PORTRAIT_MADMAX;
          let statValue: string | number = '';
          let statGain: string | undefined;
          let levelText = '';
          let fromImg: any = null;
          let toImg: any = null;
          let note = '';
          if (finishJob.kind === 'castle') {
            const c = castle.find((x) => x.col === finishJob.col && x.row === finishJob.row);
            endsAt = c?.buildEndsAt ?? 0;
            if (c) {
              name = `${CASTLE_MATERIAL_LABEL[c.material].toUpperCase()} Block`;
              portrait = builderImg;
              const hpTo = tiers[c.material]?.hp ?? 0;
              const hpFrom = c.fromMaterial ? tiers[c.fromMaterial]?.hp ?? 0 : 0;
              statValue = c.fromMaterial ? hpFrom : 0;
              statGain = `+${hpTo - hpFrom}`;
              levelText = c.fromMaterial ? `LV ${lv(c.fromMaterial)} → ${lv(c.material)}` : `LV ${lv(c.material)}`;
              fromImg = c.fromMaterial ? getBlockArt(castle, c.fromMaterial, c.col, c.row) : null;
              toImg = getBlockArt(castle, c.material, c.col, c.row);
              note = `${getPlaceName(castle, c)} • Floor ${c.row + 1}  •  1 gem per minute left`;
            }
          } else {
            endsAt = rigBuild[finishJob.index]?.end ?? 0;
            name = boxLabel(finishJob.index);
            statValue = '-';
            levelText = 'Building';
            note = '1 gem per minute left';
          }
          const left = Math.ceil((endsAt - nowMs) / 1000);
          if (left <= 0) {
            // done (or finished) while the popup was open
            setTimeout(() => setFinishJob(null), 0);
            return null;
          }
          const cost = buildFinishGems(left);
          return (
            <BlockPopup
              visible
              title="Finish"
              tileContain={finishJob.kind === 'castle'}
              onClose={() => setFinishJob(null)}
              builderImg={portrait}
              builderTag={formatBuildTime(left)}
              name={name}
              statLabel="HP"
              statValue={statValue}
              statGain={statGain}
              levelText={levelText}
              fromImg={fromImg}
              toImg={toImg}
              timeText={formatBuildTime(left)}
              gems={cost}
              haveGems={gems}
              haveCoins={coins}
              haveWood={wood}
              buttonLabel="Finish Now"
              buttonGems={cost}
              buttonEnabled={gems >= cost}
              onPress={() => {
                if (finishJob.kind === 'castle') onFinishWithGems(finishJob.col, finishJob.row, cost);
                else onFinishRigWithGems?.(finishJob.index, cost);
                showToast('Build finished!');
                setFinishJob(null);
              }}
              note={gems >= cost ? note : `Need ${cost} gems (you have ${gems})`}
            />
          );
        })()}

        {levelsOpen && (selectedRig === 'war_rig'
          ? <RigLevelsPopup level={rigLevel} onClose={() => setLevelsOpen(false)} />
          : <CastleLevelsPopup level={stats.level} onClose={() => setLevelsOpen(false)} />)}

        {builderOpen && (
          <BuilderPopup
            images={ARENA_BUILDER_PORTRAITS}
            level={builderLevel}
            job={builderBusy ? { upgrade: builderUpgrading, time: busyTime, gems: soonestGems, progress: upgradeProgress } : null}
            onFinish={finishSoonest}
            blockSeconds={buildSeconds(arenaIndex, BUILD_WEIGHT.castleBlock)}
            gems={gems}
            onUpgrade={() => onUpgradeBuilder?.()}
            onClose={() => setBuilderOpen(false)}
          />
        )}

        {/* Build: every new block is a Timber Wall (the higher levels come from upgrading it) */}
        {(() => {
          const def = allDefs[0];
          const wCost = def?.cost?.wood ?? 0;
          const cCost = def?.cost?.coins ?? 0;
          const ok = builderBusy ? gems >= soonestGems : !!def && wood >= wCost && coins >= cCost;
          return (
            <BlockPopup
              visible={!!buildTarget}
              title="Build"
              tileContain
              onClose={() => setBuildTarget(null)}
              builderImg={builderImg}
              builderTag={builderBusy ? busyTime : 'FREE'}
              name={def?.name ?? 'Timber Wall'}
              statLabel="HP"
              statValue={0}
              statGain={`+${def?.hp ?? 0}`}
              levelText="LV 1"
              fromImg={null}
              toImg={buildTarget ? getBlockArt(castle, 'wood', buildTarget.col, buildTarget.row) : null}
              timeText={formatBuildTime(castleTime(BUILD_WEIGHT.castleBlock))}
              coins={cCost}
              wood={wCost}
              haveCoins={coins}
              haveWood={wood}
              buttonLabel={builderBusy ? 'Finish Now' : 'Build'}
              buttonGems={builderBusy ? soonestGems : undefined}
              buttonEnabled={ok}
              onPress={() => {
                if (builderBusy) {
                  finishSoonest();
                  return;
                }
                if (buildTarget && def) {
                  onBuildBlock(buildTarget.col, buildTarget.row, def.id);
                  setBuildTarget(null);
                }
              }}
              note={
                builderBusy
                  ? busyNote
                  : buildTarget ? `${getPlaceName(castle, buildTarget)} • Floor ${buildTarget.row + 1}  •  Upgrade later: ${CASTLE_MATERIALS.map((m) => CASTLE_MATERIAL_LABEL[m]).join(' → ')}` : undefined
              }
            />
          );
        })()}

        {/* Upgrade a built block, one step at a time: Wood → Iron → Steel → Brick → Stone */}
        {(() => {
          const cell = inspectTarget;
          const upg = cell ? BLOCK_UPGRADES[cell.material] : undefined;
          const reqArena = upg ? ((castleConfig.tierUnlockArenas as Record<string, number>)[upg.next] ?? 1) : 1;
          const tierLocked = !!upg && arenaIndex < reqArena;
          const tiers = castleConfig.tierStats as Record<string, { hp: number }>;
          const lvOf = getBlockLevel;
          const hpNow = cell ? tiers[cell.material]?.hp ?? 0 : 0;
          const hpNext = upg ? tiers[upg.next]?.hp ?? 0 : 0;
          const canUp = !!upg && !tierLocked && (builderBusy ? gems >= soonestGems : coins >= upg.cost);
          return (
            <BlockPopup
              visible={!!cell}
              title="Upgrade"
              tileContain
              onClose={() => setInspectTarget(null)}
              builderImg={builderImg}
              builderTag={builderBusy ? busyTime : 'FREE'}
              name={cell ? `${CASTLE_MATERIAL_LABEL[cell.material].toUpperCase()} Block` : ''}
              statLabel="HP"
              statValue={hpNow}
              statGain={upg ? `+${hpNext - hpNow}` : undefined}
              levelText={cell ? (upg ? `LV ${lvOf(cell.material)} → ${lvOf(upg.next)}` : `LV ${lvOf(cell.material)} MAX`) : ''}
              fromImg={cell ? getBlockArt(castle, cell.material, cell.col, cell.row) : null}
              toImg={cell && upg ? getBlockArt(castle, upg.next, cell.col, cell.row) : null}
              timeText={upg ? formatBuildTime(castleTime(BUILD_WEIGHT.castleUpgrade[upg.next] ?? 1)) : ''}
              coins={upg?.cost}
              haveCoins={coins}
              haveWood={wood}
              buttonLabel={!upg ? null : tierLocked ? `🔒 Arena ${reqArena}` : builderBusy ? 'Finish Now' : 'Upgrade'}
              buttonGems={upg && !tierLocked && builderBusy ? soonestGems : undefined}
              buttonEnabled={canUp}
              onPress={() => {
                if (builderBusy) {
                  finishSoonest();
                  return;
                }
                if (cell) {
                  onUpgradeCell(cell.col, cell.row);
                  setInspectTarget(null);
                }
              }}
              note={
                !cell ? undefined
                  : !upg ? 'This block is at its strongest level.'
                  : tierLocked ? `${upg.label} blocks open at Arena ${reqArena}.`
                  : builderBusy ? busyNote
                  : `${getPlaceName(castle, cell)} • Floor ${cell.row + 1}`
              }
            />
          );
        })()}
      </View>

      {showRigOnRoad && (
        <View
          style={[styles.rigOnRoad, { bottom: roadTrackFromBottom - Math.round(rigFitW * 0.04) }]}
          pointerEvents="box-none"
        >
          <Animated.View style={{ transform: [{ scale: popScale }] }}>
            <WarRigView
              boxes={shownRig}
              width={rigFitW}
              selectedIndex={rigBoxSel}
              onPressBox={(i) => setRigBoxSel((cur) => (cur === getRigSeatOwnerCell(i) ? null : getRigSeatOwnerCell(i)))}
              building={rigBuilding}
              ghostCells={[...ghostCells, ...lockedGhosts]}
              lockedGhosts={lockedGhosts}
              waitingGhosts={ghostCells.filter((cell) => {
                const cost = getRigBuildCost(warRigBoxes, cell);
                return rigBuilderBusy || coins < cost.coins || wood < cost.wood;
              })}
              onPressGhost={(cell) => setRigBuildTarget(cell)}
            />
          </Animated.View>
        </View>
      )}
      {showRigOnRoad && (
        <View style={styles.rigInfoChip} pointerEvents="none">
          <GameText style={styles.rigPreviewTitle}>War Tanker</GameText>
          <Text style={styles.rigPreviewSub}>
            {boxCount}/{MAX_RIG_BOXES} BOXES  •  +{rigArmor}% ARMOR
          </Text>
          <Text style={[styles.rigPreviewSub, styles.rigPreviewHint]}>
            {rigBuildHint}
          </Text>
        </View>
      )}
      {/* Mad Max War Rig: Build popup (matches Castle Builder) */}
      {(() => {
        const cell = rigBuildTarget;
        const cost = cell !== null ? getRigBuildCost(warRigBoxes, cell) : null;
        const baseLock = cell !== null && weakCells.includes(cell);
        const arenaLock = cell !== null && lockedArenaCells.includes(cell);
        const isLocked = baseLock || arenaLock;
        const needGems = rigBuilderBusy ? Math.max(1, Math.ceil(rigLeftSec / 60)) : 0;
        const canBuild = cell !== null && !isLocked && !!cost && (rigBuilderBusy ? gems >= needGems : coins >= cost.coins && wood >= cost.wood);
        return (
          <BlockPopup
            visible={showRigOnRoad && cell !== null}
            title="Build"
            tileContain
            onClose={() => setRigBuildTarget(null)}
            builderImg={BUILDER_PORTRAIT_MADMAX}
            builderTag={rigBuilderBusy ? rigBusyTime : 'FREE'}
            name={cell !== null ? boxLabel(cell) : ''}
            statLabel="ARMOR"
            statValue={`+${rigArmor}%`}
            statGain={`+${RIG_BOX_ARMOR_PCT.wood ?? 5}%`}
            levelText="NEW → LV 1"
            fromImg={null}
            toImg={null}
            timeText={formatBuildTime(buildSeconds(arenaIndex, cell !== null && (isRigWingCell(cell) || isRigTowerCell(cell) || isRigTowerTopCell(cell)) ? BUILD_WEIGHT.rigWingOrTower : BUILD_WEIGHT.rigBox))}
            coins={cost?.coins}
            wood={cost?.wood}
            haveCoins={coins}
            haveWood={wood}
            haveGems={gems}
            buttonLabel={isLocked ? (arenaLock && addArena !== null ? `🔒 ${mmLabel(addArena)}` : 'Locked') : rigBuilderBusy ? 'Finish Now' : 'Build'}
            buttonGems={rigBuilderBusy && !isLocked ? needGems : undefined}
            buttonEnabled={canBuild}
            onPress={() => {
              if (rigBuilderBusy) {
                const job = Object.keys(rigBuild).map(Number).find((i) => rigBuild[i].end > nowMs);
                if (job !== undefined) setFinishJob({ kind: 'rig', index: job });
                return;
              }
              if (cell !== null) {
                addRigBox(cell);
                setRigBuildTarget(null);
              }
            }}
            note={
              baseLock ? 'Upgrade the block below first.'
              : arenaLock ? (addArena !== null ? `Unlocks at ${mmLabel(addArena)}.` : 'Upgrade your War Rig level to unlock.')
              : rigBuilderBusy ? `Builder free in ${rigBusyTime}.`
              : undefined
            }
          />
        );
      })()}
      {/* Mad Max War Rig: Upgrade popup (matches Castle Builder) */}
      {(() => {
        const idx = rigBoxSel;
        const mat = idx !== null ? warRigBoxes[idx] : undefined;
        const upg = idx !== null ? selUp : undefined;
        const lockArena = idx !== null ? selUpLockArena : null;
        const bld = idx !== null ? selBuild : undefined;
        const isBuilding = !!bld;
        const curArmor = mat ? (RIG_BOX_ARMOR_PCT[mat] ?? 0) : 0;
        const nextArmor = upg ? (RIG_BOX_ARMOR_PCT[upg.next] ?? curArmor) : curArmor;
        const canUp = !isBuilding && !!upg && lockArena === null && (rigBuilderBusy ? gems >= Math.max(1, Math.ceil(rigLeftSec / 60)) : coins >= upg.coins && wood >= upg.wood);
        const btnLabel = isBuilding
          ? 'Finish Now'
          : !upg
            ? null
            : lockArena !== null
              ? `🔒 ${mmLabel(lockArena)}`
              : rigBuilderBusy
                ? 'Finish Now'
                : 'Upgrade';
        const btnGems = isBuilding ? selGemCost : (upg && lockArena === null && rigBuilderBusy ? Math.max(1, Math.ceil(rigLeftSec / 60)) : undefined);
        return (
          <BlockPopup
            visible={showRigOnRoad && idx !== null && !!mat}
            title="Upgrade"
            tileContain
            onClose={() => setRigBoxSel(null)}
            builderImg={BUILDER_PORTRAIT_MADMAX}
            builderTag={rigBuilderBusy ? rigBusyTime : 'FREE'}
            name={idx !== null && mat ? `${boxLabel(idx)} (${RIG_MATERIAL_LABEL[mat]})` : ''}
            statLabel="ARMOR"
            statValue={`+${curArmor}%`}
            statGain={upg ? `+${nextArmor - curArmor}%` : undefined}
            levelText={mat ? (upg ? `LV ${getRigBoxLevel(mat)} → ${getRigBoxLevel(upg.next)}` : `LV ${getRigBoxLevel(mat)} MAX`) : ''}
            fromImg={null}
            toImg={null}
            timeText={isBuilding && bld ? formatBuildTime(bld.remSec) : upg ? formatBuildTime(buildSeconds(arenaIndex, BUILD_WEIGHT.rigUpgrade[upg.next] ?? 1)) : ''}
            coins={!isBuilding ? upg?.coins : undefined}
            wood={!isBuilding ? upg?.wood : undefined}
            haveCoins={coins}
            haveWood={wood}
            haveGems={gems}
            buttonLabel={btnLabel}
            buttonGems={btnGems}
            buttonEnabled={isBuilding ? gems >= selGemCost : canUp}
            onPress={() => {
              if (isBuilding) {
                finishSelBox();
                return;
              }
              if (rigBuilderBusy) {
                const job = Object.keys(rigBuild).map(Number).find((i) => rigBuild[i].end > nowMs);
                if (job !== undefined) setFinishJob({ kind: 'rig', index: job });
                return;
              }
              upgradeSelBox();
              setRigBoxSel(null);
            }}
            note={
              isBuilding && bld ? `Building... ${formatBuildTime(bld.remSec)} left.`
                : !upg ? 'This piece is at its strongest level.'
                : lockArena !== null ? `Unlocks at ${mmLabel(lockArena)}.`
                : rigBuilderBusy ? `Builder free in ${rigBusyTime}.`
                : undefined
            }
          />
        );
      })()}
      </LoadGate>
      <ShopScreen
        open={shopOpen}
        gems={gems}
        powerInv={powerInv}
        onBuyGemPack={onBuyGemPack}
        onBuyPowerPack={onBuyPowerPack}
        onClose={() => setShopOpen(null)}
      />
      {why && (
        <NoticePopup
          title={why.title}
          message={why.message}
          onClose={() => setWhy(null)}
          action={why.action && {
            text: why.action.text,
            onPress: () => {
              setWhy(null);
              why.action?.run();
            },
          }}
        />
      )}
    </View>
  );
};

const RAW_STYLES = {
  // ---- upgrade block popup ----
  outerRoot: {
    flex: 1,
    backgroundColor: '#0A0E1A',
  },
  rigOnRoad: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  // Bottom corners beside the Building/Upgrading tabs, so the tank has the whole stage.
  rigInfoChip: {
    position: 'absolute', left: 12, bottom: 14, alignItems: 'flex-start',
    backgroundColor: '#1B1F28', borderRadius: 9, borderWidth: 2,
    borderColor: '#0A0C10', paddingHorizontal: 10, paddingVertical: 4,
  },
  rigActionDock: { position: 'absolute', right: 14, bottom: 12, width: 240, alignItems: 'stretch' },
  rigBtnCompact: { flex: 1, minWidth: 0, minHeight: 46, justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 4, marginTop: 0 },
  bgImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  container: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 14,
    justifyContent: 'space-between',
  },

  /* Top bar */
  // (over the castle's stage, which reaches up beside it and would take its taps)
  topBar: {
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resGroup: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 6, paddingTop: 4 },
  resPill: {
    flexDirection: 'row', alignItems: 'center', height: 26, minWidth: 104,
    paddingRight: 28, paddingLeft: 26, marginLeft: 10, borderRadius: 13,
    backgroundColor: '#113A52', borderWidth: 1.5, borderColor: '#3A7FA3',
  },
  resIconWrap: { position: 'absolute', left: -12, top: -4 },
  resPlus: {
    position: 'absolute', right: 2, top: 1.5, width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#58DE70', borderWidth: 1.5, borderColor: '#125E22',
    justifyContent: 'center', alignItems: 'center',
  },
  resPlusText: { color: '#FFFFFF', fontSize: 15, lineHeight: 16, fontWeight: '900' },
  resValue: { color: '#FFFFFF', fontSize: 16, letterSpacing: 0.3 },
  topRightRow: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  homeBtn: {
    width: 92, height: 42, marginTop: -2, marginRight: -20, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    borderTopWidth: 1.5, borderLeftWidth: 1.5, borderBottomWidth: 2,
    borderTopColor: '#6E7B91', borderLeftColor: '#4A5468', borderBottomColor: '#090C12',
    overflow: 'hidden', transform: [{ skewX: '-10deg' }],
  },
  homeBtnGrad: {
    flex: 1, paddingRight: 16, alignItems: 'center', justifyContent: 'center',
  },

  /* Body */
  bodyRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  leftCol: { width: 176, flexShrink: 0, alignItems: 'stretch', marginLeft: 4 },
  castleTitle: { color: '#FFFFFF', fontSize: 21, lineHeight: 24, letterSpacing: 0.4 },
  levelText: { color: '#FFE27A', fontSize: 14, lineHeight: 16, letterSpacing: 0.5 },
  statBoard: {
    borderRadius: 12, borderWidth: 2, borderBottomWidth: 4, borderColor: '#0A0C10', borderBottomColor: '#050608',
    paddingHorizontal: 10, paddingTop: 7, paddingBottom: 9, gap: 6,
  },
  boardHead: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 1 },
  // rises out of the panel's top, like the icons on the home buttons
  boardIcon: { width: 50, height: 50, marginTop: -16, marginLeft: -4 },
  statRibbon: {
    flexDirection: 'row', alignItems: 'center', gap: 4, height: 29, paddingRight: 9, borderRadius: 7,
    backgroundColor: '#0B0D13', borderWidth: 1.5, borderColor: '#353B49', transform: [{ skewX: '-6deg' }],
  },
  statPart: { position: 'absolute', left: 0, bottom: 0, height: 4, borderRadius: 2, backgroundColor: '#FFC63A' },
  statIconWrap: { width: 30, alignItems: 'center', marginLeft: -5, transform: [{ skewX: '6deg' }] },
  statLabel: { color: '#C3CAD6', fontSize: 11.5, letterSpacing: 0.4, transform: [{ skewX: '6deg' }] },
  statValue: { flex: 1, color: '#FFFFFF', fontSize: 16, textAlign: 'right', transform: [{ skewX: '6deg' }] },
  hintRibbon: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4 },
  hintInfo: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF',
    borderWidth: 2, borderColor: '#49ABCF', justifyContent: 'center', alignItems: 'center',
  },
  hintInfoText: { color: '#297D9B', fontSize: 14, lineHeight: 16 },
  hintHighlight: { color: '#FFE27A', fontSize: 12 },
  hintText: { flex: 1, color: '#FFFFFF', fontSize: 12, lineHeight: 15 },

  /* Center stage */
  centerStage: {
    flex: 1,
    minWidth: 0,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 2,
    overflow: 'hidden',
  },
  verticalStack: { alignItems: 'center', justifyContent: 'flex-end' },
  blockBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 2,
    backgroundColor: 'rgba(87,114,126,0.95)', borderRadius: 6, borderWidth: 1.2, borderColor: '#DCE8ED',
    paddingHorizontal: 2, paddingVertical: 1,
  },
  blockBadgeOpen: { backgroundColor: '#4CB645', borderColor: '#C9FFC0' },
  // needed before the castle can grow
  blockBadgeNeed: { backgroundColor: '#1B1F28', borderColor: '#FFD868' },
  blockBadgeMax: { backgroundColor: '#D9A514', borderColor: '#FFF0A8' },
  blockBadgeText: { color: '#FFFFFF', fontSize: 8.5, fontWeight: '900' },
  gemFinishPill: {
    position: 'absolute',
    bottom: -19, // under the floor beam and its progress; the countdown is at the top
    alignSelf: 'center',
    backgroundColor: '#3CA5CB',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1.2,
    borderColor: '#FFFFFF',
  },
  gemFinishText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  groundShadow: {
    width: 150,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(74,58,36,0.25)',
    marginTop: 1,
  },

  /* War rigs */
  rigCarouselWrap: {
    width: '100%',
    maxWidth: 370,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  rigFooterCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#1B1F28',
    borderRadius: 12,
    borderWidth: 1.5,
    borderBottomWidth: 2.5,
    borderColor: '#0A0C10',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  rigBigCta: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#0A0C10',
  },
  rigCardEquipped: { borderColor: '#F2B632', backgroundColor: '#2A2F3C' },
  rigName: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  rigSub: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  rigCtaEquipped: { backgroundColor: '#FFC93C' },
  rigCtaOpen: { backgroundColor: '#3CA5CB' },
  rigCtaLocked: { backgroundColor: '#57727E' },
  rigCtaTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  rigCtaTxtDark: { color: '#2A1608' },
  rigPreviewTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  rigPreviewHint: { color: '#FFE08A' },
  rigPreviewSub: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', marginTop: 1 },
  // Main action (add / upgrade a box): green when affordable, charcoal when not.
  rigUpgradeButton: {
    minWidth: 210,
    maxWidth: '100%',
    alignItems: 'center',
    backgroundColor: '#232733',
    borderRadius: 10,
    borderWidth: 1.5,
    borderBottomWidth: 2.5,
    borderColor: '#0A0C10',
    borderBottomColor: '#050608',
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 4,
    overflow: 'hidden',
  },
  rigUpgradeButtonReady: {
    backgroundColor: '#4CB645',
    borderColor: '#A5E89A',
    borderBottomColor: '#3A8F36',
  },
  rigUpgradeTitle: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', textAlign: 'center' },
  rigUpgradeTitleReady: {
    color: '#FFFFFF', fontSize: 13,
  },
  rigCostRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 2 },
  rigUpgradeSub: {
    color: '#FFF3D6', fontSize: 10, fontWeight: '800', textAlign: 'center', marginTop: 2,
  },
  rigMaxBadge: {
    backgroundColor: '#1F232D',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#FACC15',
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 4,
  },
  rigMaxText: { color: '#FDE68A', fontSize: 11, fontWeight: '900' },

  /* Right column */
  rightCol: { width: 124, flexShrink: 0, alignItems: 'center', gap: 9, justifyContent: 'flex-start' },
  builderBtn: {
    width: 116, height: 46, marginTop: 10, borderRadius: 10, transform: [{ skewX: '-6deg' }],
    borderWidth: 1.5, borderBottomWidth: 2.5, borderColor: '#0A0C10', borderBottomColor: '#050608', backgroundColor: '#050608',
  },
  builderFace: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', borderRadius: 7 },
  // rises out of the button's top, like the icons on the home buttons
  builderImg: { width: 52, height: 50, marginLeft: -5, marginBottom: 1, transform: [{ skewX: '6deg' }] },
  // (the first builder is wide: drawn smaller, in the same room)
  builderImgSmall: { width: 44, height: 39, marginLeft: -1, marginRight: 4, marginBottom: 2 },
  builderImgTall: { width: 40, height: 54, marginLeft: 1, marginRight: 6 },
  builderCopy: { flex: 1, alignSelf: 'center', alignItems: 'center', paddingRight: 5, transform: [{ skewX: '6deg' }] },
  builderTitle: { color: '#FFFFFF', fontSize: 13.5, lineHeight: 17 },
  builderState: { color: '#7CF07A', fontSize: 12, lineHeight: 15 },
  builderBar: { position: 'absolute', left: 2, right: 2, bottom: 2, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: '#0B0E14' },
  builderUp: {
    position: 'absolute', top: -9, right: -8, width: 21, height: 21, borderRadius: 6, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#4CB645', borderWidth: 2, borderColor: '#FFFFFF',
  },
  builderUpText: { color: '#FFFFFF', fontSize: 9, lineHeight: 12 },
  arenaCard: {
    width: 98, height: 38, borderRadius: 8, alignItems: 'center', justifyContent: 'center', gap: 0,
    transform: [{ skewX: '-6deg' }], borderWidth: 1.5, borderColor: '#0A0C10', overflow: 'hidden',
  },
  arenaCardNext: { borderColor: '#FFD95A' },
  arenaTick: { position: 'absolute', top: 3, right: 3 },
  arenaLockText: { color: '#FFFFFF', fontSize: 11.5, letterSpacing: 0.2 },
  arenaTop: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  arenaGives: { color: '#C3CAD6', fontSize: 9.5, maxWidth: 88 },
  arenaDoneText: { color: '#FFFFFF' },
  levelCards: { alignItems: 'center', gap: 6 },
  allLevels: {
    borderRadius: 7, borderWidth: 1.5, borderColor: '#0A0C10', overflow: 'hidden',
    backgroundColor: '#1F232D', paddingHorizontal: 13, paddingVertical: 3, transform: [{ skewX: '-6deg' }],
  },
  allLevelsText: { color: '#FFE27A', fontSize: 12, letterSpacing: 0.4 },

  /* Bottom tabs */
  tabsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingHorizontal: 2 },
  tabBtn: {
    flex: 1, maxWidth: 168, height: 44, borderRadius: 10, overflow: 'visible',
    transform: [{ skewX: '-6deg' }], backgroundColor: '#050608',
    borderWidth: 1.5, borderBottomWidth: 2.5, borderColor: '#0A0C10', borderBottomColor: '#050608',
  },
  tabBtnOn: { borderColor: '#FFF0A8', borderBottomColor: '#A87808', backgroundColor: '#F7BE27' },
  tabFill: {
    flex: 1, flexDirection: 'row', borderRadius: 7, alignItems: 'center', justifyContent: 'center', paddingLeft: 38, paddingRight: 6,
  },
  tabIcon: { position: 'absolute', left: 3, bottom: 3, width: 44, height: 44, transform: [{ skewX: '6deg' }] },
  tabText: {
    color: '#FFFFFF', fontSize: 16, lineHeight: 20, letterSpacing: 1.2,
  },
  tabTextOff: { color: '#FFFFFF' },
  redDot: {
    position: 'absolute', top: -8, right: -7, width: 18, height: 18, borderRadius: 6, zIndex: 3,
    backgroundColor: '#E52822', borderWidth: 2, borderColor: '#FFFFFF',
  },

  /* Toast */
  toastPill: {
    position: 'absolute',
    top: 44,
    alignSelf: 'center',
    backgroundColor: '#1B1F28',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#FFC93C',
  },
  toastText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  /* Modals */
} as const;
