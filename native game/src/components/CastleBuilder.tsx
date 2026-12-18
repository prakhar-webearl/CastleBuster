import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Image, Modal, PanResponder, ScrollView, View, useWindowDimensions } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
import { GamePopup, PopupButton } from './GamePopup';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { FlatFill } from './FlatFill';
import { AppText as Text, GameText } from './GameText';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import castleConfig from '../features/castle/castleConfig.json';
import {
  BLOCK_UPGRADES,
  canBuildSlot,
  CASTLE_COL_NAMES,
  CASTLE_ROWS,
  CHEAPEST_BLOCK_WOOD,
  computeCastleStats,
  CASTLE_MAX_LEVEL,
  getCastleLevelArena,
  getCastleCell,
  getColumnHeights,
} from '../features/castle/castleRules';
import {
  DEFAULT_RIG_BOXES,
  getAddBoxCost,
  getRigBuildOptions,
  getRigSlot,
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
import CastleView, { CASTLE_ART } from './CastleView';
import { ArenaPreset, BlockMaterial, CastleCell } from '../types/game';
import { NATIVE_DRIVER } from '../utils/animation';
import { HammerIcon as ForgeHammerIcon, IconLabel, ResIcon } from './MenuIcons';

/** Steel-blue fill of every panel, tile and idle tab on this page (no black surfaces). */
const STEEL = ['#3A7F99', '#265F76'] as const;

const BUILDER_PORTRAIT = require('../../assets/heroes/castle/crew_goblin_bomber.webp');
const BUILDER_PORTRAIT_MADMAX = require('../../assets/heroes/madmax/crew_forge_hammer.webp');

const HULL_SPRITES: Record<BlockMaterial, any> = {
  wood: require('../../assets/castle/layers/hull_front.webp'),
  stone: require('../../assets/castle/layers/hull_front_stone.webp'),
  reinforced: require('../../assets/castle/layers/hull_front_iron.webp'),
  roof: require('../../assets/castle/layers/hull_front.webp'),
};
/** Same road strips as the home screen, so the war rig stands on a road here too. */
const BUILDER_ROADS: Record<string, any> = {
  jungle: require('../../assets/backgrounds/road_home_jungle.webp'),
  desert: require('../../assets/backgrounds/road_home_desert.webp'),
  snow: require('../../assets/backgrounds/road_home_snow.webp'),
  crystal: require('../../assets/backgrounds/road_home_crystal.webp'),
  lava: require('../../assets/backgrounds/road_home_lava.webp'),
  madmax_jungle: require('../../assets/backgrounds/road_home_madmax_jungle.webp'),
  madmax_snow: require('../../assets/backgrounds/road_home_madmax_snow.webp'),
  madmax_crystal: require('../../assets/backgrounds/road_home_madmax_crystal.webp'),
  madmax_lava: require('../../assets/backgrounds/road_home_madmax_lava.webp'),
};

/** Home road strip is 150 tall; the tracks sit ~63 below its top, i.e. 87 above the bottom. */
const ROAD_TRACK_FROM_BOTTOM = 87;

const ARENA_BACKGROUNDS: Record<ArenaPreset['theme'], any> = {
  jungle: require('../../assets/backgrounds/home_bg_jungle_dock.webp'),
  desert: require('../../assets/backgrounds/home_bg_desert_dock.webp'),
  snow: require('../../assets/backgrounds/home_bg_snow_dock.webp'),
  crystal: require('../../assets/backgrounds/bg_crystal.webp'),
  lava: require('../../assets/backgrounds/home_bg_lava_dock.webp'),
  madmax_jungle: require('../../assets/backgrounds/bg_madmax_jungle.webp'),
  madmax_snow: require('../../assets/backgrounds/bg_madmax_snow.webp'),
  madmax_crystal: require('../../assets/backgrounds/bg_madmax_crystal.webp'),
  madmax_lava: require('../../assets/backgrounds/bg_madmax_lava.webp'),
};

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
  rigBuild?: Record<number, { start: number; end: number }>;
  /** Finish a box's build right away for gems. */
  onFinishRigWithGems?: (index: number, gemCost: number) => void;
  onBuildBlock: (col: number, row: number, defId: string) => void;
  onFinishWithGems: (col: number, row: number, gemCost: number) => void;
  onUpgradeCell: (col: number, row: number) => void;
  onDebugAction: (action: 'add_res' | 'finish_all' | 'max_castle' | 'reset_castle') => void;
  onBack: () => void;
}

type BuilderTab = 'building' | 'upgrading' | 'foundations' | 'rigs';

const MAT_LABEL: Record<BlockMaterial, string> = {
  wood: 'WOOD',
  stone: 'STONE',
  reinforced: 'IRON',
  roof: 'TURRET',
};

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

const BoltIcon = ({ size = 14 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Polygon
      points="13,2 4,14 11,14 10,22 20,10 13,10"
      fill="#FFC93C"
      stroke="#1F5468"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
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
  onDebugAction,
  onBack,
  rigBuild = {},
  onFinishRigWithGems,
}) => {
  const { s, fs, height } = useResponsive();
  const compact = height < 420;
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [tab, setTab] = useState<BuilderTab>('building');
  const { height: screenH } = useWindowDimensions();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [buildTarget, setBuildTarget] = useState<{ col: number; row: number } | null>(null);
  const [inspectTarget, setInspectTarget] = useState<CastleCell | null>(null);
  const [showDebug, setShowDebug] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [popScale] = useState(() => new Animated.Value(1));
  const [rigBoxSel, setRigBoxSel] = useState<number | null>(null);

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
  const hasBuilding = castle.some((c) => c.buildEndsAt && c.buildEndsAt > nowMs) || Object.values(rigBuild).some((b) => b.end > nowMs);
  useEffect(() => {
    if (!hasBuilding) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [hasBuilding]);

  // One builder: busy while any castle block or rig box is being built.
  const builderLeftSec = Math.max(
    0,
    ...castle.map((c) => (c.buildEndsAt && c.buildEndsAt > nowMs ? Math.ceil((c.buildEndsAt - nowMs) / 1000) : 0)),
    ...Object.values(rigBuild).map((b) => (b.end > nowMs ? Math.ceil((b.end - nowMs) / 1000) : 0))
  );
  const builderBusy = builderLeftSec > 0;
  const busyTime = `${Math.floor(builderLeftSec / 60)}:${String(builderLeftSec % 60).padStart(2, '0')}`;
  const busyMsg = `🔨 Builder is busy (${busyTime}). Wait, or finish the build with gems.`;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2000);
  };

  const stats = computeCastleStats(castle, castleArenaId);
  // Castle full for its level: the next level (a few arenas on) allows one more block.
  const castleCapped = castle.length >= stats.maxBlocks && stats.level < CASTLE_MAX_LEVEL;
  const castleNextArena = getCastleLevelArena(stats.level + 1);

  // ---- War rig castle: add blocks floor by floor, upgrade each block through 6 levels ----
  const rigArmor = getRigArmorPct(warRigBoxes);
  const boxCount = rigBoxCount(warRigBoxes);
  const blocksDone = boxCount >= MAX_RIG_BOXES; // only towers / side wings are left to build
  // Cells the player may build on now (either end of the lowest floor that isn't full), shown as "+" slots.
  // (arenaIndex is 0-based; the War Rig rules take the arena id, like the app does)
  const rigArenaId = arenaIndex + 1;
  const buildOpts = getRigBuildOptions(warRigBoxes, rigArenaId);
  // Boxes still being built: no box can go on top of one until it is done.
  const rigBusy = (i: number) => !!rigBuild[i] && rigBuild[i].end > nowMs;
  const ghostCells = buildOpts.open.filter((c) => c < 5 || !rigBusy(c - 5));
  // Slots the base is still too weak for: shown locked, a tap says what to do first.
  const weakCells = buildOpts.blocked.map((b) => b.cell);
  const weakReason = (cell: number) => buildOpts.blocked.find((b) => b.cell === cell)?.reason ?? '';
  const rigBuilding: Record<number, { progress: number; remSec: number }> = {};
  for (const key of Object.keys(rigBuild)) {
    const i = Number(key);
    const b = rigBuild[i];
    if (!b || b.end <= nowMs) continue;
    rigBuilding[i] = { progress: Math.max(0, Math.min(1, (nowMs - b.start) / Math.max(1, b.end - b.start))), remSec: Math.max(1, Math.ceil((b.end - nowMs) / 1000)) };
  }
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
      showToast(weakReason(cell));
      return;
    }
    if (baseTooWeak) {
      showToast(weakReason(weakCells[0]));
      return;
    }
    if (addArena === null) return;
    if (!addArenaOk) {
      showToast(
        levelCapped
          ? `War Rig Level ${rigLevel} allows ${rigMaxPieces} pieces. Level ${rigLevel + 1} (${getRigMaxPieces(addArena)} pieces) unlocks at ${mmLabel(addArena)}.`
          : `Next floor unlocks at ${mmLabel(addArena)} (Arena ${addArena}).`
      );
      return;
    }
    const target = cell ?? ghostCells[0];
    const cost = getRigBuildCost(warRigBoxes, target);
    if (builderBusy) {
      showToast(busyMsg);
      return;
    }
    if (coins < cost.coins || wood < cost.wood) {
      showToast(`Need ${cost.coins} coins and ${cost.wood} wood.`);
      return;
    }
    onAddRigBox?.(target);
    setRigBoxSel(getRigSeatOwnerCell(target));
    showToast(isRigWingCell(target) ? 'Wing added!' : isRigTowerTopCell(target) ? 'Tower top added!' : isTowerCell(target) ? 'Tower added!' : `Block ${boxCount + 1} added!`);
  };
  const selMat = rigBoxSel !== null ? warRigBoxes[rigBoxSel] : undefined;
  const selUp = selMat ? RIG_NEXT_MATERIAL[selMat] : null;
  const selBuild = rigBoxSel !== null ? rigBuilding[rigBoxSel] : undefined;
  const selGemCost = selBuild ? Math.max(1, Math.ceil(selBuild.remSec / 2)) : 0;
  const finishSelBox = () => {
    if (rigBoxSel === null || !selBuild) return;
    if (gems < selGemCost) {
      showToast(`Need ${selGemCost} gems.`);
      return;
    }
    onFinishRigWithGems?.(rigBoxSel, selGemCost);
    showToast(`${boxLabel(rigBoxSel)} finished!`);
  };
  const upgradeSelBox = () => {
    if (rigBoxSel === null || !selMat || !selUp) return;
    if (builderBusy) {
      showToast(busyMsg);
      return;
    }
    if (coins < selUp.coins || wood < selUp.wood) {
      showToast(`Need ${selUp.coins} coins and ${selUp.wood} wood.`);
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
            {`${boxLabel(rigBoxSel!)}: BUILDING ${selBuild.remSec}s`}
          </GameText>
          <View style={styles.rigCostRow}>
            <Text style={styles.rigUpgradeSub}>FINISH NOW</Text>
            <IconLabel icon="gem" size={s(13)} textStyle={styles.rigUpgradeSub}>{selGemCost}</IconLabel>
          </View>
        </TouchableOpacity>
      ) : selMat ? (
        selUp ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={upgradeSelBox}
            style={[styles.rigUpgradeButton, row && styles.rigBtnCompact, !builderBusy && coins >= selUp.coins && wood >= selUp.wood && styles.rigUpgradeButtonReady]}
          >
            <GameText style={!builderBusy && coins >= selUp.coins && wood >= selUp.wood ? [styles.rigUpgradeTitle, styles.rigUpgradeTitleReady] : styles.rigUpgradeTitle} numberOfLines={1}>
              {`${boxLabel(rigBoxSel!)}: LV ${getRigBoxLevel(selMat)} → LV ${getRigBoxLevel(selUp.next)} ${RIG_MATERIAL_LABEL[selUp.next].toUpperCase()}`}
            </GameText>
            {builderBusy ? (
              <Text style={styles.rigUpgradeSub}>{`BUILDER BUSY  •  ${busyTime}`}</Text>
            ) : (
            <View style={styles.rigCostRow}>
              <IconLabel icon="coin" size={s(13)} textStyle={styles.rigUpgradeSub}>{selUp.coins}</IconLabel>
              <Text style={styles.rigUpgradeSub}>•</Text>
              <IconLabel icon="wood" size={s(13)} textStyle={styles.rigUpgradeSub}>{selUp.wood}</IconLabel>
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
          style={[styles.rigUpgradeButton, { transform: [{ skewX: '-6deg' }] }, row && styles.rigBtnCompact, addArenaOk && canAffordAdd && !builderBusy && styles.rigUpgradeButtonReady]}
        >
          <GameText style={addArenaOk && canAffordAdd && !builderBusy ? [styles.rigUpgradeTitle, styles.rigUpgradeTitleReady] : styles.rigUpgradeTitle} numberOfLines={1}>
            {baseTooWeak ? `BASE TOO WEAK` : !addArenaOk ? (levelCapped ? `LEVEL ${rigLevel} FULL  ${rigPieces}/${rigMaxPieces}` : `NEXT FLOOR LOCKED`) : addWhat === 'wing' ? `ADD SIDE WING` : addWhat === 'tower' ? `ADD TOWER` : addWhat === 'towerTop' ? `ADD TOWER TOP` : `ADD BLOCK ${boxCount + 1} / ${MAX_RIG_BOXES}`}
          </GameText>
          {addArenaOk && builderBusy ? (
            <Text style={styles.rigUpgradeSub}>{`BUILDER BUSY  •  ${busyTime}`}</Text>
          ) : addArenaOk ? (
            <View style={styles.rigCostRow}>
              <IconLabel icon="coin" size={s(13)} textStyle={styles.rigUpgradeSub}>{addCost.coins}</IconLabel>
              <Text style={styles.rigUpgradeSub}>•</Text>
              <IconLabel icon="wood" size={s(13)} textStyle={styles.rigUpgradeSub}>{addCost.wood}</IconLabel>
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
  const hasUpgradable = castle.some((c) => !!BLOCK_UPGRADES[c.material]);
  const allDefs = Object.values(castleConfig.blocks) as any[];

  // The next free place on top of each column, in the Building tab.
  const castleGhosts =
    tab !== 'building'
      ? []
      : getColumnHeights(castle)
          .map((row, col) => ({ col, row, dimmed: builderBusy || wood < CHEAPEST_BLOCK_WOOD || !canBuildSlot(castle, col, row, stats.maxBlocks).ok }))
          // not over a block still being built: its finish button is there
          .filter((g) => g.row < CASTLE_ROWS && !((getCastleCell(castle, g.col, g.row - 1)?.buildEndsAt ?? 0) > nowMs));
  const pressCastleGhost = (col: number, row: number) => {
    if (builderBusy) {
      showToast(busyMsg);
      return;
    }
    const check = canBuildSlot(castle, col, row, stats.maxBlocks);
    if (!check.ok) {
      showToast(
        castleCapped
          ? `Castle Level ${stats.level} allows ${stats.maxBlocks} blocks. Level ${stats.level + 1} (${stats.maxBlocks + 1} blocks) unlocks at Arena ${castleNextArena}.`
          : `⏳ ${check.reason}`
      );
      return;
    }
    setBuildTarget({ col, row });
  };

  // War rig build view: the tank stands on the home-style road at the bottom, big,
  // and its info + add/upgrade buttons sit above it.
  const showRigOnRoad = tab !== 'rigs' && selectedRig !== 'castle';
  const rigFitW = getWarRigFitWidth(
    warRigBoxes,
    s(560),
    Math.max(s(160), screenH - ROAD_TRACK_FROM_BOTTOM - s(14)),
    [...ghostCells, ...weakCells]
  );

  return (
    <View style={styles.outerRoot}>
      {/* Arena background, crisp like the reference art */}
      <Image source={ARENA_BACKGROUNDS[arenaTheme]} style={styles.bgImage} resizeMode="cover" />
      {showRigOnRoad && (
        // Same road strip as the home screen, anchored to the bottom edge.
        <Image
          source={BUILDER_ROADS[arenaTheme] ?? BUILDER_ROADS.jungle}
          style={styles.builderRoad}
          resizeMode="stretch"
        />
      )}
      <View style={styles.container}>
        {/* Top chunky resource bar + home */}
        <View style={styles.topBar}>
          <View style={styles.resGroup}>
            <View style={styles.resPill}>
              <View style={styles.resIconWrap}>
                <ResIcon name="coin" size={s(30)} />
                <View style={styles.resPlus}>
                  <Text style={styles.resPlusText}>+</Text>
                </View>
              </View>
              <GameText style={styles.resValue}>{coins}</GameText>
            </View>
            <View style={styles.resPill}>
              <View style={styles.resIconWrap}>
                <ResIcon name="wood" size={s(30)} />
                <View style={styles.resPlus}>
                  <Text style={styles.resPlusText}>+</Text>
                </View>
              </View>
              <GameText style={styles.resValue}>{wood}</GameText>
            </View>
            <View style={styles.resPill}>
              <View style={styles.resIconWrap}>
                <ResIcon name="gem" size={s(30)} />
                <View style={styles.resPlus}>
                  <Text style={styles.resPlusText}>+</Text>
                </View>
              </View>
              <GameText style={styles.resValue}>{gems}</GameText>
            </View>
          </View>

          <View style={styles.topRightRow}>
            <TouchableOpacity
              style={styles.debugToggleBtn}
              onPress={() => setShowDebug((v) => !v)}
              activeOpacity={0.85}
            >
              <FlatFill colors={[...STEEL]} style={styles.iconButtonFill}>
                <Text style={styles.debugToggleText}>🛠️</Text>
              </FlatFill>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.homeBtn}
              sound="back"
              onPress={onBack}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Return to home"
            >
              <FlatFill colors={['#E07A2E', '#9A3D12']} style={styles.iconButtonFill}>
                <ResIcon name="home" size={s(26)} />
              </FlatFill>
            </TouchableOpacity>
          </View>
        </View>

        {/* Optional Debug Bar */}
        {showDebug && (
          <View style={styles.debugBar}>
            <TouchableOpacity style={styles.dbgBtn} onPress={() => onDebugAction('add_res')}>
              <Text style={styles.dbgText}>+500 Coins +300 Wood +20 Gems</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.dbgBtn} onPress={() => onDebugAction('finish_all')}>
              <Text style={styles.dbgText}>⚡ Finish Timers</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.dbgBtn} onPress={() => onDebugAction('max_castle')}>
              <Text style={styles.dbgText}>🏰 Max Castle</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.dbgBtn} onPress={() => onDebugAction('reset_castle')}>
              <Text style={styles.dbgText}>🔄 Reset Starter</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.bodyRow}>
          {/* Castle status: slanted title banner + brown stat board (reference style) */}
          <View style={styles.leftCol}>
            <View style={styles.castleBanner}>
              <View style={styles.castleBannerBg} />
              <GameText style={styles.castleTitle}>{selectedRig === 'war_rig' ? 'WAR RIG' : 'CASTLE'}</GameText>
              <GameText style={styles.levelText}>LVL {selectedRig === 'war_rig' ? rigLevel : stats.level}</GameText>
            </View>

            <LinearGradient
              colors={[...STEEL]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.statBoard}
            >
              <View style={styles.statBoardNotch} />
              {[
                selectedRig === 'war_rig'
                  ? { label: 'MAX PIECES', icon: <CastleIcon size={s(24)} />, value: `${rigPieces}/${rigMaxPieces}` }
                  : { label: 'MAX BLOCKS', icon: <CastleIcon size={s(24)} />, value: `${stats.builtCount}/${stats.maxBlocks}` },
                { label: 'MAX TIER', icon: <BrickIcon size={s(24)} />, value: selectedRig === 'war_rig' ? (rigTopMat ? RIG_MATERIAL_LABEL[rigTopMat] : '-') : stats.maxTierLabel },
              ].map((row) => (
                <View key={row.label} style={styles.statBlock}>
                  <GameText style={styles.statLabel}>{row.label}</GameText>
                  <View style={styles.statRibbon}>
                    <View style={styles.statIconWrap}>{row.icon}</View>
                    <GameText style={styles.statValue} numberOfLines={1}>{row.value}</GameText>
                  </View>
                </View>
              ))}
              <View style={styles.statBlock}>
                <GameText style={styles.statLabel}>ARMOR / SPEED</GameText>
                <View style={styles.statRibbon}>
                  <View style={styles.statIconWrap}><ShieldIcon size={s(22)} /></View>
                  <View style={styles.statInlineRow}>
                    <GameText style={styles.statValue}>{selectedRig === 'war_rig' ? `+${rigArmor}%` : stats.totalHp}</GameText>
                    <BoltIcon size={s(14)} />
                    <GameText style={styles.statValue}>{Math.round(stats.speedMultiplier * 100)}%</GameText>
                  </View>
                </View>
              </View>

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
                      <>Level full! <GameText style={styles.hintHighlight}>Arena {castleNextArena}</GameText> gives 1 more block.</>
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
            style={[
              styles.centerStage,
              tab === 'rigs' ? { justifyContent: 'center', zIndex: 20 } : showRigOnRoad ? { justifyContent: 'flex-start' } : null,
            ]}
          >
            {tab === 'rigs' ? (
              (() => {
                const rigUnlocked = arenaIndex >= 29;
                return (
                  <View style={styles.rigCarouselWrap}>
                    {/* 1. Royal Castle Card */}
                    <View style={[styles.rigFooterCard, selectedRig === 'castle' && styles.rigCardEquipped]}>
                      <Image source={HULL_SPRITES.wood} style={{ width: 64, height: 44 }} resizeMode="contain" />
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
                          <WarRigView boxes={warRigBoxes} width={getWarRigFitWidth(warRigBoxes, 92, 60)} />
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
              <Animated.View style={[styles.verticalStack, { transform: [{ scale: popScale }] }]}>
                <CastleView
                  castle={castle}
                  k={s(189) / CASTLE_ART.hullW}
                  nowMs={nowMs}
                  onPressBlock={setInspectTarget}
                  ghosts={castleGhosts}
                  onPressGhost={pressCastleGhost}
                  onPressBuilding={(cell, remSec) => onFinishWithGems(cell.col, cell.row, Math.max(1, Math.ceil(remSec / 2)))}
                  renderBuilding={(_, remSec) => (
                    <View style={styles.gemFinishPill} pointerEvents="none">
                      <IconLabel icon="gem" size={s(10)} textStyle={styles.gemFinishText}>{Math.max(1, Math.ceil(remSec / 2))}</IconLabel>
                    </View>
                  )}
                  renderBlock={(cell) => {
                    if (tab !== 'upgrading') return null;
                    const up = BLOCK_UPGRADES[cell.material];
                    const reqArena = up ? ((castleConfig.tierUnlockArenas as Record<string, number>)[up.next] ?? 1) : 1;
                    if (!up) {
                      return <View style={[styles.blockBadge, styles.blockBadgeMax]}><Text style={styles.blockBadgeText}>MAX</Text></View>;
                    }
                    if (arenaIndex < reqArena) {
                      return (
                        <View style={styles.blockBadge}>
                          <WhiteLockIcon size={s(9)} />
                          <Text style={styles.blockBadgeText}>A{reqArena}</Text>
                        </View>
                      );
                    }
                    return (
                      <View style={[styles.blockBadge, coins >= up.cost && styles.blockBadgeOpen]}>
                        <IconLabel icon="coin" size={s(10)} textStyle={styles.blockBadgeText}>{up.cost}</IconLabel>
                      </View>
                    );
                  }}
                />
              </Animated.View>
            )}
            <View style={styles.groundShadow} pointerEvents="none" />
          </View>

          {/* Right: builder card + arena milestones (reference style) */}
          <View style={styles.rightCol}>
            <View style={styles.workerCard}>
              <FlatFill colors={['#6BD34A', '#2E9A2A']} style={styles.workerAvatar}>
                <Image
                  source={arenaIndex >= 29 ? BUILDER_PORTRAIT_MADMAX : BUILDER_PORTRAIT}
                  style={styles.workerAvatarImg}
                  resizeMode="contain"
                />
              </FlatFill>
              <FlatFill colors={['#FF9A3D', '#E25A12']} style={styles.workerHammer}>
                <ForgeHammerIcon size={s(22)} />
                <GameText style={styles.workerLvl}>{builderBusy ? busyTime : 'FREE'}</GameText>
              </FlatFill>
              <View style={styles.workerInfoDot}>
                <GameText style={styles.workerInfoDotText}>i</GameText>
              </View>
            </View>

            {[
              { label: 'Arena 3', at: 3 },
              { label: 'Arena 8', at: 8 },
              { label: 'Arena 16', at: 16 },
            ].map((ar, i, all) => {
              // Done: calm steel with a small tick. Next to unlock: rust. Later ones: dark.
              const unlocked = arenaIndex >= ar.at;
              const isNext = !unlocked && all.findIndex((a) => arenaIndex < a.at) === i;
              return (
                <LinearGradient
                  key={ar.label}
                  colors={unlocked ? [...STEEL] : isNext ? ['#E07A2E', '#9A3D12'] : ['#7C98A4', '#57727E']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={[styles.arenaCard, !unlocked && !isNext && { opacity: 0.85 }]}
                >
                  {unlocked ? (
                    <View style={styles.arenaTick}><CheckBadgeIcon size={s(16)} /></View>
                  ) : (
                    <WhiteLockIcon size={s(18)} />
                  )}
                  <GameText style={unlocked ? [styles.arenaLockText, styles.arenaDoneText] : styles.arenaLockText}>{ar.label}</GameText>
                </LinearGradient>
              );
            })}
          </View>
        </View>

        {/* Bottom chunky tabs */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'building' && styles.tabBtnOn]}
            onPress={() => setTab('building')}
            activeOpacity={0.85}
          >
            <FlatFill
              colors={tab === 'building' ? ['#E07A2E', '#9A3D12'] : [...STEEL]}
              style={styles.tabFill}
            >
              <GameText style={tab === 'building' ? styles.tabText : [styles.tabText, styles.tabTextOff]}>BUILDING</GameText>
            </FlatFill>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, tab === 'upgrading' && styles.tabBtnOn]}
            onPress={() => setTab('upgrading')}
            activeOpacity={0.85}
          >
            <FlatFill
              colors={tab === 'upgrading' ? ['#E07A2E', '#9A3D12'] : [...STEEL]}
              style={styles.tabFill}
            >
              {hasUpgradable && tab !== 'upgrading' && <View style={styles.redDot} />}
              <GameText style={tab === 'upgrading' ? styles.tabText : [styles.tabText, styles.tabTextOff]}>UPGRADING</GameText>
            </FlatFill>
          </TouchableOpacity>
        </View>

        {toast && (
          <View style={styles.toastPill} pointerEvents="none">
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        )}

        {/* Build sheet */}
        <Modal visible={!!buildTarget} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={() => setBuildTarget(null)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.sheetCard}>
              <View style={styles.sheetHeader}>
                <View>
                  <GameText style={styles.sheetTitle}>BUILD BLOCK</GameText>
                  <Text style={styles.sheetSub}>
                    {buildTarget ? `${CASTLE_COL_NAMES[buildTarget.col]} • Floor ${buildTarget.row + 1}` : ''} • pick your block
                  </Text>
                </View>
                <TouchableOpacity style={styles.closeBtn} onPress={() => setBuildTarget(null)}>
                  <Text style={styles.closeX}>✕</Text>
                </TouchableOpacity>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sheetList}>
                {allDefs.map((def: any) => {
                  const wCost = def.cost?.wood ?? 0;
                  const cCost = def.cost?.coins ?? 0;
                  const ok = wood >= wCost && coins >= cCost;
                  const allowed = def.type !== 'roof';
                  const reqArena = (castleConfig.tierUnlockArenas as Record<string, number>)[def.tier] ?? 1;
                  const tierLocked = arenaIndex < reqArena;
                  const canClick = ok && allowed && !tierLocked && !builderBusy;
                  const locked = tierLocked || !allowed;

                  return (
                    <TouchableOpacity
                      key={def.id}
                      style={[styles.defCard, !canClick && styles.defCardDisabled]}
                      disabled={!canClick}
                      onPress={() => {
                        if (buildTarget) {
                          onBuildBlock(buildTarget.col, buildTarget.row, def.id);
                          setBuildTarget(null);
                        }
                      }}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.defIcon}>{def.icon}</Text>
                      <GameText style={styles.defName}>{def.name}</GameText>
                      <Text style={styles.defStats}>+{def.hp} HP • ⚖️ {def.weight}</Text>
                      <Text style={styles.defTime}>⏱ {def.buildTimeSec}s</Text>
                      <View style={styles.defCostBox}>
                        {wCost > 0 && (
                          <View style={[styles.costChip, wood < wCost && styles.costChipBad]}>
                            <ResIcon name="wood" size={s(11)} />
                            <Text style={[styles.defCost, wood < wCost && styles.defCostBad]}>{wCost}</Text>
                          </View>
                        )}
                        {cCost > 0 && (
                          <View style={[styles.costChip, coins < cCost && styles.costChipBad]}>
                            <ResIcon name="coin" size={s(11)} />
                            <Text style={[styles.defCost, coins < cCost && styles.defCostBad]}>{cCost}</Text>
                          </View>
                        )}
                      </View>
                      {locked && (
                        <Text style={styles.reasonText}>
                          {tierLocked ? `🔒 Arena ${reqArena}` : 'Wrong row'}
                        </Text>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Inspect / upgrade */}
        {/* ================= UPGRADE BLOCK (same frame as the home card album) ================= */}
        <GamePopup
          visible={!!inspectTarget}
          title={inspectTarget ? `${MAT_LABEL[inspectTarget.material]} BLOCK` : ''}
          sub={inspectTarget ? `${CASTLE_COL_NAMES[inspectTarget.col]} • FLOOR ${inspectTarget.row + 1}` : undefined}
          onClose={() => setInspectTarget(null)}
          width={380}
        >
          {inspectTarget && (() => {
            const upg = BLOCK_UPGRADES[inspectTarget.material];
            const reqArena = upg ? ((castleConfig.tierUnlockArenas as Record<string, number>)[upg.next] ?? 1) : 1;
            const tierLocked = !!upg && arenaIndex < reqArena;
            const tiers = castleConfig.tierStats as Record<string, { hp: number; color: string }>;
            const tierChip = (m: BlockMaterial, big?: boolean) => (
              <View style={[styles.blkTier, big && styles.blkTierNext]}>
                <View style={[styles.blkSwatch, { backgroundColor: tiers[m]?.color ?? '#b45309' }]} />
                <GameText style={styles.blkTierName}>{MAT_LABEL[m]}</GameText>
                <GameText style={styles.blkTierHp}>{`${tiers[m]?.hp ?? 0} HP`}</GameText>
              </View>
            );
            const canUp = !!upg && coins >= upg.cost && !tierLocked && !builderBusy;
            return (
              <View style={styles.blkBody}>
                {upg ? (
                  <>
                    <View style={styles.blkRow}>
                      {tierChip(inspectTarget.material)}
                      <GameText style={styles.blkArrow}>→</GameText>
                      {tierChip(upg.next, true)}
                    </View>
                    <PopupButton
                      enabled={canUp}
                      onPress={() => {
                        onUpgradeCell(inspectTarget.col, inspectTarget.row);
                        setInspectTarget(null);
                      }}
                    >
                      {builderBusy ? (
                        <GameText style={styles.blkBtnText}>{`BUILDER BUSY  •  ${busyTime}`}</GameText>
                      ) : tierLocked ? (
                        <GameText style={styles.blkBtnText}>{`🔒 ${upg.label.toUpperCase()} AT ARENA ${reqArena}`}</GameText>
                      ) : (
                        <IconLabel icon="coin" size={s(18)} before={`UPGRADE TO ${upg.label.toUpperCase()}  `} textStyle={styles.blkBtnText} TextComponent={GameText}>
                          {upg.cost}
                        </IconLabel>
                      )}
                    </PopupButton>
                  </>
                ) : (
                  <>
                    <View style={styles.blkRow}>{tierChip(inspectTarget.material, true)}</View>
                    <View style={styles.blkMax}>
                      <GameText style={styles.blkMaxText}>MAX TIER REACHED</GameText>
                    </View>
                  </>
                )}
              </View>
            );
          })()}
        </GamePopup>
      </View>

      {showRigOnRoad && (
        <View
          style={[styles.rigOnRoad, { bottom: ROAD_TRACK_FROM_BOTTOM - Math.round(rigFitW * 0.04) }]}
          pointerEvents="box-none"
        >
          <Animated.View style={{ transform: [{ scale: popScale }] }}>
            <WarRigView
              boxes={warRigBoxes}
              width={rigFitW}
              selectedIndex={rigBoxSel}
              onPressBox={(i) => setRigBoxSel((cur) => (cur === getRigSeatOwnerCell(i) ? null : getRigSeatOwnerCell(i)))}
              building={rigBuilding}
              ghostCells={[...ghostCells, ...weakCells]}
              lockedGhosts={weakCells}
              onPressGhost={(cell) => addRigBox(cell)}
            />
          </Animated.View>
        </View>
      )}
      {showRigOnRoad && (
        <>
          <View style={styles.rigInfoChip} pointerEvents="none">
            <GameText style={styles.rigPreviewTitle}>War Tanker</GameText>
            <Text style={styles.rigPreviewSub}>
              {boxCount}/{MAX_RIG_BOXES} BOXES  •  +{rigArmor}% ARMOR
            </Text>
            <Text style={[styles.rigPreviewSub, styles.rigPreviewHint]}>
              {rigBuildHint}
            </Text>
          </View>
          <View style={styles.rigActionDock} pointerEvents="box-none">
            {renderRigActions(true)}
          </View>
        </>
      )}
    </View>
  );
};

const RAW_STYLES = {
  // ---- upgrade block popup ----
  blkBody: { padding: 14, gap: 14 },
  blkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  blkTier: {
    alignItems: 'center', gap: 3, minWidth: 104, paddingHorizontal: 10, paddingVertical: 8,
    backgroundColor: '#143644', borderRadius: 10, borderWidth: 2, borderColor: '#3C7F96',
  },
  blkTierNext: { borderColor: '#7BEE6A', backgroundColor: '#1F5B3A' },
  blkSwatch: { width: 34, height: 26, borderRadius: 5, borderWidth: 2, borderColor: 'rgba(255,255,255,0.55)' },
  blkTierName: { color: '#FFFFFF', fontSize: 15, letterSpacing: 0.8 },
  blkTierHp: { color: '#FFC21A', fontSize: 13 },
  blkArrow: { color: '#6FBAD2', fontSize: 24 },
  blkBtnText: { color: '#FFFFFF', fontSize: 15, letterSpacing: 0.6 },
  blkMax: { alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 8, borderWidth: 2, borderColor: '#FFD87A', backgroundColor: '#8A5A0E' },
  blkMaxText: { color: '#FFFFFF', fontSize: 14, letterSpacing: 1 },
  outerRoot: {
    flex: 1,
    backgroundColor: '#2A677E',
  },
  builderRoad: { position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: 150 },
  rigOnRoad: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  // Bottom corners beside the Building/Upgrading tabs, so the tank has the whole stage.
  rigInfoChip: {
    position: 'absolute', left: 12, bottom: 14, alignItems: 'flex-start',
    backgroundColor: 'rgba(42,103,126,0.95)', borderRadius: 9, borderWidth: 1.5,
    borderColor: '#6FBAD2', paddingHorizontal: 10, paddingVertical: 4,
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
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resGroup: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 6, paddingTop: 4 },
  resPill: {
    flexDirection: 'row', alignItems: 'center', height: 30, minWidth: 84,
    paddingRight: 10, paddingLeft: 26, marginLeft: 10, borderRadius: 9,
    transform: [{ skewX: '-6deg' }],
    backgroundColor: 'rgba(42,103,126,0.95)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)',
  },
  resIconWrap: { position: 'absolute', left: -12, top: -4 },
  resPlus: {
    position: 'absolute', left: -2, bottom: -3, width: 15, height: 15, borderRadius: 8,
    backgroundColor: '#3CC13B', borderWidth: 1.5, borderColor: '#FFFFFF',
    justifyContent: 'center', alignItems: 'center',
  },
  resPlusText: { color: '#FFFFFF', fontSize: 12, lineHeight: 13, fontWeight: '900' },
  resValue: { color: '#FFFFFF', fontSize: 18, letterSpacing: 0.3 },
  resDivider: { width: 1.5, height: 14, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 1 },
  topRightRow: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  // Header buttons share the home screen's tile look: one flat colour, warm dark edge.
  debugToggleBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#2A677E',
    borderWidth: 1.5,
    borderColor: '#1F5468',
    justifyContent: 'center',
    alignItems: 'center',
  },
  debugToggleText: { fontSize: 18 },
  homeBtn: {
    width: 60, height: 42, borderRadius: 10, overflow: 'hidden',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 1.5, borderColor: '#8A3A10',
  },
  iconButtonFill: {
    flex: 1,
    width: '100%',
    borderRadius: 8.5,
    justifyContent: 'center',
    alignItems: 'center',
  },

  /* Debug */
  debugBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 3,
  },
  dbgBtn: {
    backgroundColor: 'rgba(42,103,126,0.95)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: 1.2,
    borderColor: '#FFC93C',
  },
  dbgText: { color: '#FFE8B0', fontSize: 9, fontWeight: '800' },

  /* Body */
  bodyRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  leftCol: { width: 178, flexShrink: 0, alignItems: 'stretch' },
  // Clean slanted plate, fully on screen (it used to hang off the left edge, tilted).
  castleBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 5, marginBottom: -6, marginLeft: 6, zIndex: 2,
  },
  castleBannerBg: {
    position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 9,
    backgroundColor: '#D9621F', borderWidth: 2, borderColor: '#FFB27A', transform: [{ skewX: '-8deg' }],
  },
  castleTitle: { color: '#FFFFFF', fontSize: 24, lineHeight: 30, letterSpacing: 1.2 },
  levelText: {
    color: '#7A2E08', fontSize: 13, lineHeight: 17, letterSpacing: 0.5,
    backgroundColor: '#FFE3B8', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 1, overflow: 'hidden',
  },
  statBoard: {
    borderRadius: 10, paddingHorizontal: 9, paddingTop: 12, paddingBottom: 9, gap: 4,
    borderWidth: 1.5, borderColor: '#1F5468',
  },
  statBoardNotch: {
    position: 'absolute', right: -9, top: 46, width: 18, height: 18,
    backgroundColor: '#33738C', transform: [{ rotate: '45deg' }],
  },
  statBlock: { alignItems: 'center' },
  statRibbon: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: 8,
    backgroundColor: '#1F5468', borderRadius: 8, paddingHorizontal: 8, height: 32,
    transform: [{ skewX: '-4deg' }],
  },
  statIconWrap: { width: 28, alignItems: 'center' },
  statTextCol: { flex: 1 },
  statLabel: { color: '#FFFFFF', fontSize: 11, letterSpacing: 0.4, marginBottom: 1 },
  statValue: { color: '#FFFFFF', fontSize: 16, flexShrink: 1 },
  statInlineRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hintRibbon: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4 },
  hintInfo: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF',
    borderWidth: 2, borderColor: '#49ABCF', justifyContent: 'center', alignItems: 'center',
  },
  hintInfoText: { color: '#297D9B', fontSize: 14, lineHeight: 16 },
  hintHighlight: { color: '#FFC93C', fontSize: 11 },
  hintText: { flex: 1, color: '#FFFFFF', fontSize: 11, lineHeight: 14 },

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
    paddingHorizontal: 4, paddingVertical: 1,
  },
  blockBadgeOpen: { backgroundColor: '#2E9A2A', borderColor: '#C9FFC0' },
  blockBadgeMax: { backgroundColor: '#C08A17', borderColor: '#FFE9A8' },
  blockBadgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' },
  gemFinishPill: {
    position: 'absolute',
    top: -17,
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
  rigsScroll: { width: '100%', flex: 1, maxHeight: 250, zIndex: 20 },
  rigCarouselWrap: {
    width: '100%',
    maxWidth: 370,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  rigDotsRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rigDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(148,174,184,0.45)' },
  rigDotActive: { width: 16, backgroundColor: '#5CB4D4' },
  rigDotEquipped: { backgroundColor: '#FACC15' },
  rigStageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 6 },
  rigArrowBtn: {
    width: 38,
    height: 54,
    borderRadius: 12,
    backgroundColor: 'rgba(42,103,126,0.95)',
    borderWidth: 2,
    borderColor: '#D6A62E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rigArrowTxt: { color: '#FDE047', fontSize: 16, fontWeight: '900' },
  rigPreviewBox: { flex: 1, height: 132, alignItems: 'center', justifyContent: 'center' },
  rigCarouselImg: { width: 205, height: 128 },
  rigFooterCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(42,103,126,0.95)',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#6FBAD2',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  rigBigCta: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#1F5468',
  },
  rigsList: { gap: 6, paddingVertical: 4, paddingHorizontal: 4 },
  rigCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(42,103,126,0.95)',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#6FBAD2',
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 8,
  },
  rigCardEquipped: { borderColor: '#FFC93C', backgroundColor: 'rgba(58,127,153,0.97)' },
  rigCardLocked: { opacity: 0.72 },
  rigThumb: { width: 58, height: 38, alignItems: 'center', justifyContent: 'center' },
  rigThumbImg: { width: 58, height: 38 },
  rigInfo: { flex: 1 },
  rigName: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  rigSub: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  rigCta: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7, borderWidth: 1.5, borderColor: '#1F5468' },
  rigCtaEquipped: { backgroundColor: '#FFC93C' },
  rigCtaOpen: { backgroundColor: '#3CA5CB' },
  rigCtaLocked: { backgroundColor: '#57727E' },
  rigCtaTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  rigCtaTxtDark: { color: '#2A1608' },
  rigPreviewLabel: {
    alignItems: 'center',
    backgroundColor: 'rgba(42,103,126,0.95)',
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#6FBAD2',
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 4,
  },
  rigPreviewTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  rigPreviewHint: { color: '#FFE08A' },
  rigPreviewSub: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', marginTop: 1 },
  // Main action (add / upgrade a box): gold like BATTLE when affordable, dim steel when not.
  rigUpgradeButton: {
    minWidth: 210,
    maxWidth: '100%',
    alignItems: 'center',
    backgroundColor: '#3A7F99',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#1F5468',
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 4,
    overflow: 'hidden',
  },
  rigUpgradeButtonReady: {
    backgroundColor: '#F08A1E',
    borderColor: '#9A4A08',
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
    backgroundColor: 'rgba(42,103,126,0.95)',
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
  workerCard: {
    flexDirection: 'row', gap: 3, padding: 3, borderRadius: 9,
    transform: [{ skewX: '-6deg' }],
    backgroundColor: '#FFE7E0', borderWidth: 1.5, borderColor: '#F05A4B',
  },
  workerAvatar: {
    width: 42, height: 46, overflow: 'hidden', borderRadius: 7, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: '#1F7A2C',
  },
  workerAvatarImg: { width: 44, height: 50, marginTop: 6 },
  workerHammer: {
    width: 42, height: 46, borderRadius: 7, alignItems: 'center', justifyContent: 'center', gap: 2,
    borderWidth: 1.5, borderColor: '#A8400C',
  },
  workerInfoDot: {
    position: 'absolute', left: -6, top: -6, width: 15, height: 15, borderRadius: 8,
    backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#49ABCF',
    justifyContent: 'center', alignItems: 'center',
  },
  workerInfoDotText: { color: '#297D9B', fontSize: 9, lineHeight: 11 },
  workerLvl: { color: '#FFFFFF', fontSize: 9.5 },
  arenaCard: {
    width: 104, height: 44, borderRadius: 9, alignItems: 'center', justifyContent: 'center', gap: 1,
    transform: [{ skewX: '-6deg' }],
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)',
  },
  arenaTick: { position: 'absolute', top: -6, right: -6 },
  arenaLockText: { color: '#FFFFFF', fontSize: 13, letterSpacing: 0.3 },
  arenaDoneText: { color: '#FFFFFF' },

  /* Bottom tabs */
  tabsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingHorizontal: 2 },
  tabBtn: {
    flex: 1, maxWidth: 160, height: 38, borderRadius: 10, overflow: 'visible',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 1.5, borderColor: '#1F5468',
  },
  tabBtnOn: { borderColor: '#FFB27A', borderWidth: 2 },
  tabFill: {
    flex: 1,
    borderRadius: 8.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabInnerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tabText: {
    color: '#FFFFFF', fontSize: 16, lineHeight: 20, letterSpacing: 1.2,
  },
  tabTextOff: { color: '#BFD9E6' },
  redDot: {
    position: 'absolute',
    top: -3,
    left: -2,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#EF4444',
    borderWidth: 1.8,
    borderColor: '#FFFFFF',
  },
  tabLockBadge: {
    position: 'absolute',
    top: -7,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFC93C',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Toast */
  toastPill: {
    position: 'absolute',
    top: 44,
    alignSelf: 'center',
    backgroundColor: 'rgba(42,103,126,0.95)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#FFC93C',
  },
  toastText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  /* Modals */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24,74,94,0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  sheetCard: {
    width: '92%',
    maxWidth: 600,
    backgroundColor: '#2A677E',
    borderRadius: 16,
    padding: 12,
    borderWidth: 3,
    borderColor: '#6FBAD2',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  sheetTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', letterSpacing: 0.8 },
  sheetSub: { color: '#FFFFFF', fontSize: 11, fontWeight: '800', marginTop: 1 },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#DC2626',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeX: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  sheetList: { gap: 8, paddingVertical: 2 },
  defCard: {
    width: 134,
    backgroundColor: '#3A7F99',
    borderRadius: 10,
    padding: 8,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#1F5468',
    gap: 2,
  },
  defCardDisabled: { opacity: 0.5 },
  defIcon: { fontSize: 22 },
  defName: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', textAlign: 'center' },
  defStats: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  defTime: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  defCostBox: { flexDirection: 'row', gap: 4, marginTop: 2 },
  costChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#1F5468',
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  costChipBad: { borderColor: '#FFB3AB' },
  costChipIcon: { fontSize: 9 },
  defCost: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' },
  defCostBad: { color: '#FFB3AB' },
  reasonText: { color: '#FFE08A', fontSize: 10, fontWeight: '900', marginTop: 1 },
  inspectCard: {
    width: 330,
    backgroundColor: '#2A677E',
    borderRadius: 18,
    padding: 16,
    paddingTop: 22,
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#6FBAD2',
  },
  inspectCloseBtn: {
    position: 'absolute',
    top: -10,
    right: -10,
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#DC2626',
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  inspectBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#1F5468',
    borderWidth: 2,
    borderColor: '#FFC93C',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  inspectBadgeTxt: { fontSize: 20 },
  inspectSub: { color: '#FFFFFF', fontSize: 11, fontWeight: '800', marginBottom: 12 },
  inspectActions: { width: '100%', gap: 8, alignItems: 'center' },
  upgBtn: {
    width: '100%',
    backgroundColor: '#3FA34D',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#24702F',
    alignItems: 'center',
  },
  upgBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  btnDisabled: { opacity: 0.45 },
  maxInfoText: { color: '#FFC93C', fontSize: 12, fontWeight: '900' },
} as const;
