import React, { useEffect, useMemo, useState } from 'react';
import { Animated, Image, Modal, PanResponder, ScrollView, Text, View } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { GameText } from './GameText';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import castleConfig from '../features/castle/castleConfig.json';
import { canRemoveBlock, computeCastleStats } from '../features/castle/castleRules';
import {
  getWarRigLevelDef,
  MAX_WAR_RIG_LEVEL,
  WAR_RIG_PLAYER_FLIP,
  WAR_RIG_SPRITE,
  WarRigId,
} from '../features/castle/warRigsConfig';
import { ArenaPreset, BlockMaterial, CastleCell } from '../types/game';
import { NATIVE_DRIVER } from '../utils/animation';
import { HammerIcon as ForgeHammerIcon, IconLabel, ResIcon } from './MenuIcons';

const BUILDER_PORTRAIT = require('../../assets/heroes/castle/crew_goblin_bomber.webp');
const BUILDER_PORTRAIT_MADMAX = require('../../assets/heroes/madmax/crew_forge_hammer.png');

const HULL_SPRITES: Record<BlockMaterial, any> = {
  wood: require('../../assets/sprites/hull_and_tracks.webp'),
  stone: require('../../assets/sprites/hull_and_tracks_stone.webp'),
  reinforced: require('../../assets/sprites/hull_and_tracks_iron.webp'),
  roof: require('../../assets/sprites/hull_and_tracks.webp'),
};
const TOP_ROOF_SPRITES: Record<BlockMaterial, any> = {
  wood: require('../../assets/sprites/castle_layers/top_roof_wood.webp'),
  stone: require('../../assets/sprites/castle_layers/top_roof.webp'),
  reinforced: require('../../assets/sprites/castle_layers/top_roof_iron.webp'),
  roof: require('../../assets/sprites/castle_layers/top_roof_wood.webp'),
};

const ARENA_BACKGROUNDS: Record<ArenaPreset['theme'], any> = {
  jungle: require('../../assets/backgrounds/bg_jungle.webp'),
  desert: require('../../assets/backgrounds/bg_desert.webp'),
  snow: require('../../assets/backgrounds/bg_snow.webp'),
  crystal: require('../../assets/backgrounds/bg_crystal.webp'),
  lava: require('../../assets/backgrounds/bg_lava.webp'),
  madmax_jungle: require('../../assets/backgrounds/bg_madmax_jungle.webp'),
  madmax_snow: require('../../assets/backgrounds/bg_madmax_snow.webp'),
  madmax_crystal: require('../../assets/backgrounds/bg_madmax_crystal.webp'),
  madmax_lava: require('../../assets/backgrounds/bg_madmax_lava.webp'),
};

const FLOOR_SPRITES: Record<BlockMaterial, any> = {
  wood: require('../../assets/sprites/castle_layers/floor_wood.webp'),
  stone: require('../../assets/sprites/castle_layers/floor_stone.webp'),
  reinforced: require('../../assets/sprites/castle_layers/floor_iron.webp'),
  roof: require('../../assets/sprites/castle_layers/floor_stone.webp'),
};

interface CastleBuilderProps {
  coins: number;
  wood: number;
  gems: number;
  arenaTheme?: ArenaPreset['theme'];
  arenaIndex?: number;
  castle: CastleCell[];
  selectedRig?: WarRigId;
  warRigLevel?: number;
  onSelectRig?: (rig: WarRigId) => void;
  onUpgradeWarRig?: () => void;
  onBuildBlock: (col: number, row: number, defId: string) => void;
  onFinishWithGems: (col: number, row: number, gemCost: number) => void;
  onRemoveCell: (col: number, row: number) => void;
  onUpgradeCell: (col: number, row: number) => void;
  onDebugAction: (action: 'add_res' | 'finish_all' | 'max_castle' | 'reset_castle') => void;
  onBack: () => void;
}

type BuilderTab = 'building' | 'upgrading' | 'foundations' | 'rigs';

const NEXT_MATERIAL: Record<BlockMaterial, { next: string; cost: number } | null> = {
  wood: { next: 'Stone', cost: 100 },
  stone: { next: 'Iron', cost: 250 },
  reinforced: null,
  roof: null,
};

const MAT_LABEL: Record<BlockMaterial, string> = {
  wood: 'WOOD',
  stone: 'STONE',
  reinforced: 'IRON',
  roof: 'TURRET',
};

const CHEAPEST_BUILD_COST = 50;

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
      stroke="#0A0704"
      strokeWidth={1.8}
    />
    <Circle cx={12} cy={16} r={1.8} fill="#0A0704" />
  </Svg>
);

const CastleIcon = ({ size = 15, color = '#FFC93C' }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 21V9h3V5h2v2h2V4h2v3h2V5h2v4h3v12H4z"
      fill={color}
      stroke="#0A0704"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
    <Rect x={10} y={14} width={4} height={7} rx={2} fill="#6B3A0A" stroke="#0A0704" strokeWidth={1.4} />
    <Path d="M4 9l3-4 3 4H4zM14 9l3-4 3 4h-6z" fill="#2F80D8" stroke="#0A0704" strokeWidth={1.4} strokeLinejoin="round" />
  </Svg>
);

const BrickIcon = ({ size = 15 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={3} y={13} width={8.5} height={6} rx={1.2} fill="#E0E7EF" stroke="#0A0704" strokeWidth={1.6} />
    <Rect x={12.5} y={13} width={8.5} height={6} rx={1.2} fill="#B8C4D2" stroke="#0A0704" strokeWidth={1.6} />
    <Rect x={7.5} y={6} width={9} height={6} rx={1.2} fill="#F8FAFC" stroke="#0A0704" strokeWidth={1.6} />
  </Svg>
);

const ShieldIcon = ({ size = 14 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2L4 5.5v6c0 5.2 3.4 9.7 8 11 4.6-1.3 8-5.8 8-11v-6L12 2z"
      fill="#7DD3FC"
      stroke="#0A0704"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
    <Path d="M12 4.5v15.4c3.3-1.2 5.6-4.7 5.6-8.4V7L12 4.5z" fill="#0284C7" />
  </Svg>
);

const BoltIcon = ({ size = 14 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Polygon
      points="13,2 4,14 11,14 10,22 20,10 13,10"
      fill="#FFC93C"
      stroke="#0A0704"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
  </Svg>
);

const HammerIcon = ({ size = 14 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M13 11L5 19" stroke="#FFE8B0" strokeWidth={3.2} strokeLinecap="round" />
    <Path
      d="M10 6l5-3 6 6-3 5-8-8z"
      fill="#E2E8F0"
      stroke="#0A0704"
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
  castle,
  selectedRig = 'castle',
  warRigLevel = 1,
  onSelectRig,
  onUpgradeWarRig,
  onBuildBlock,
  onFinishWithGems,
  onRemoveCell,
  onUpgradeCell,
  onDebugAction,
  onBack,
}) => {
  const { s, fs, height } = useResponsive();
  const compact = height < 420;
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [tab, setTab] = useState<BuilderTab>('building');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [buildTarget, setBuildTarget] = useState<{ col: number; row: number } | null>(null);
  const [inspectTarget, setInspectTarget] = useState<CastleCell | null>(null);
  const [showDebug, setShowDebug] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);
  const [popScale] = useState(() => new Animated.Value(1));

  // Pop-in squash-and-stretch animation whenever castle blocks change
  useEffect(() => {
    popScale.setValue(0.92);
    Animated.spring(popScale, {
      toValue: 1,
      friction: 5,
      tension: 140,
      useNativeDriver: NATIVE_DRIVER,
    }).start();
  }, [castle, popScale]);

  // Tick every 250ms while any block is under construction
  const hasBuilding = castle.some((c) => c.buildEndsAt && c.buildEndsAt > nowMs);
  useEffect(() => {
    if (!hasBuilding) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [hasBuilding]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2000);
  };

  const stats = computeCastleStats(castle);
  const getCell = (col: number, row: number) => castle.find((c) => c.col === col && c.row === row);
  const hasUpgradable = castle.some((c) => NEXT_MATERIAL[c.material] !== null);
  const allDefs = Object.values(castleConfig.blocks) as any[];

  const topRow = castle.reduce((mx, c) => Math.max(mx, c.row), 0);
  const maxRow = (castleConfig.maxGridRows ?? 3) - 1;
  const ghostRows: { row: number; buildable: boolean }[] = [];
  if (castle.length < stats.maxBlocks) {
    for (let r = topRow + 1; r <= Math.min(maxRow, topRow + 2); r++) {
      if (castle.some((c) => c.row === r)) continue;
      ghostRows.push({ row: r, buildable: castle.some((c) => c.row === r - 1) });
    }
  }

  const openBuildAt = (row: number) => {
    setTab('building');
    setBuildTarget({ col: 1, row });
  };

  return (
    <View style={styles.outerRoot}>
      {/* Arena background, crisp like the reference art */}
      <Image source={ARENA_BACKGROUNDS[arenaTheme]} style={styles.bgImage} resizeMode="cover" />
      <LinearGradient
        colors={['rgba(10, 6, 2, 0.30)', 'rgba(10, 6, 2, 0.04)', 'rgba(10, 6, 2, 0.24)']}
        locations={[0, 0.55, 1]}
        style={styles.bgScrim}
        pointerEvents="none"
      />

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
              <Text style={styles.debugToggleText}>🛠️</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.homeBtn}
              sound="back"
              onPress={onBack}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Return to home"
            >
              <LinearGradient colors={['#3A3F52', '#1A1D29']} style={styles.iconButtonFill}>
                <Svg width={s(26)} height={s(26)} viewBox="0 0 24 24">
                  <Path
                    d="M3 10.5 12 3l9 7.5-1.6 1.8-1.4-1.1V20H6V11.2l-1.4 1.1L3 10.5Z"
                    fill="#F8FAFC"
                    stroke="#0A0704"
                    strokeWidth={1.2}
                    strokeLinejoin="round"
                  />
                  <Path d="M10 20v-4a2 2 0 0 1 4 0v4" fill="#33333A" stroke="#0A0704" strokeWidth={0.8} />
                </Svg>
              </LinearGradient>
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
              <GameText style={styles.castleTitle}>CASTLE</GameText>
              <GameText style={styles.levelText}>Level {stats.level}</GameText>
            </View>

            <LinearGradient
              colors={['#8C5B2A', '#6A4019']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.statBoard}
            >
              <View style={styles.statBoardNotch} />
              {[
                { label: 'MAX BLOCKS', icon: <CastleIcon size={s(24)} />, value: `${stats.builtCount}/${stats.maxBlocks}` },
                { label: 'MAX TIER', icon: <BrickIcon size={s(24)} />, value: stats.maxTierLabel },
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
                    <GameText style={styles.statValue}>{stats.totalHp}</GameText>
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
                  Upgrade <GameText style={styles.hintHighlight}>blocks</GameText> to increase your Castle Level!
                </GameText>
              </View>
              )}
            </LinearGradient>
          </View>

          {/* Center: castle stack, ghost build bays, or Royal Castle vs War Rig */}
          <View style={[styles.centerStage, tab === 'rigs' && { justifyContent: 'center', zIndex: 20 }]}>
            {tab === 'rigs' ? (
              (() => {
                const rigDef = getWarRigLevelDef(warRigLevel);
                const nextDef = warRigLevel < MAX_WAR_RIG_LEVEL ? getWarRigLevelDef(warRigLevel + 1) : null;
                const rigUnlocked = arenaIndex >= 29;
                const nextArenaOk = nextDef ? arenaIndex >= nextDef.unlockArena + 1 : false;
                const canAffordNext = nextDef ? coins >= nextDef.coinCost && wood >= nextDef.woodCost : false;
                const mmWorld = nextDef ? Math.floor((nextDef.unlockArena - 28) / 10) + 1 : 0;
                const mmStage = nextDef ? ((nextDef.unlockArena - 28) % 10) + 1 : 0;
                const nextUnlockTxt = nextDef ? `Mad Max ${mmWorld}.${mmStage}` : 'MAX';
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
                        <Image
                          source={WAR_RIG_SPRITE}
                          style={[
                            { width: 92, height: 60 },
                            WAR_RIG_PLAYER_FLIP && { transform: [{ scaleX: -1 }] },
                            !rigUnlocked && { opacity: 0.5 },
                          ]}
                          resizeMode="contain"
                        />
                        <View style={{ flex: 1 }}>
                          <GameText style={styles.rigName} numberOfLines={1}>
                            {rigDef.name}
                          </GameText>
                          <Text style={styles.rigSub} numberOfLines={1}>
                            {rigDef.themeLabel} • +{rigDef.hpBonusPct}% Armor
                          </Text>
                          <Text style={styles.rigSub}>Level {warRigLevel} of {MAX_WAR_RIG_LEVEL}</Text>
                        </View>
                        <TouchableOpacity
                          activeOpacity={0.82}
                          onPress={() => {
                            if (!rigUnlocked) {
                              showToast('Unlock War Tanker at Mad Max 1.1 (Arena 29).');
                              return;
                            }
                            onSelectRig?.('war_rig');
                            showToast(`${rigDef.name} equipped.`);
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

                      {nextDef ? (
                        <TouchableOpacity
                          activeOpacity={0.85}
                          onPress={() => {
                            if (!nextArenaOk) {
                              showToast(`Unlocks at ${nextUnlockTxt} (Arena ${nextDef.unlockArena + 1}).`);
                              return;
                            }
                            if (!canAffordNext) {
                              showToast(`Need ${nextDef.coinCost} coins and ${nextDef.woodCost} wood.`);
                              return;
                            }
                            onUpgradeWarRig?.();
                            showToast(`${nextDef.name} upgrade complete.`);
                          }}
                          style={[
                            styles.rigUpgradeButton,
                            nextArenaOk && canAffordNext && styles.rigUpgradeButtonReady,
                          ]}
                        >
                          <GameText style={styles.rigUpgradeTitle}>
                            {nextArenaOk && canAffordNext ? `UPGRADE TO LEVEL ${nextDef.level}` : `LEVEL ${nextDef.level} LOCKED`}
                          </GameText>
                          {nextArenaOk ? (
                            <View style={styles.rigCostRow}>
                              <IconLabel icon="coin" size={s(13)} textStyle={styles.rigUpgradeSub}>{nextDef.coinCost}</IconLabel>
                              <Text style={styles.rigUpgradeSub}>•</Text>
                              <IconLabel icon="wood" size={s(13)} textStyle={styles.rigUpgradeSub}>{nextDef.woodCost}</IconLabel>
                              <Text style={styles.rigUpgradeSub}>{`•  +${nextDef.hpBonusPct}% ARMOR`}</Text>
                            </View>
                          ) : (
                            <Text style={styles.rigUpgradeSub}>{`Unlocks at ${nextUnlockTxt}`}</Text>
                          )}
                        </TouchableOpacity>
                      ) : (
                        <View style={styles.rigMaxBadge}>
                          <GameText style={styles.rigMaxText}>MAX LEVEL  •  +60% ARMOR</GameText>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })()
            ) : selectedRig !== 'castle' ? (
              (() => {
                const rigDef = getWarRigLevelDef(warRigLevel);
                const nextDef = warRigLevel < MAX_WAR_RIG_LEVEL ? getWarRigLevelDef(warRigLevel + 1) : null;
                const nextArenaOk = nextDef ? arenaIndex >= nextDef.unlockArena + 1 : false;
                const canAffordNext = nextDef ? coins >= nextDef.coinCost && wood >= nextDef.woodCost : false;
                const mmWorld = nextDef ? Math.floor((nextDef.unlockArena - 28) / 10) + 1 : 0;
                const mmStage = nextDef ? ((nextDef.unlockArena - 28) % 10) + 1 : 0;
                const nextUnlockTxt = nextDef ? `Mad Max ${mmWorld}.${mmStage}` : 'MAX';
                return (
                  <Animated.View style={[styles.verticalStack, { transform: [{ scale: popScale }] }]}>
                    <Image
                      source={WAR_RIG_SPRITE}
                      style={[styles.rigPreviewImg, WAR_RIG_PLAYER_FLIP && { transform: [{ scaleX: -1 }] }]}
                      resizeMode="contain"
                    />
                    <View style={styles.rigPreviewLabel}>
                      <GameText style={styles.rigPreviewTitle}>{rigDef.name}</GameText>
                      <Text style={styles.rigPreviewSub}>
                        LEVEL {warRigLevel} / {MAX_WAR_RIG_LEVEL}  •  +{rigDef.hpBonusPct}% ARMOR
                      </Text>
                    </View>
                    {nextDef ? (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => {
                          if (!nextArenaOk) {
                            showToast(`Unlocks at ${nextUnlockTxt} (Arena ${nextDef.unlockArena + 1}).`);
                            return;
                          }
                          if (!canAffordNext) {
                            showToast(`Need ${nextDef.coinCost} coins and ${nextDef.woodCost} wood.`);
                            return;
                          }
                          onUpgradeWarRig?.();
                          showToast(`Upgraded to ${nextDef.name}.`);
                        }}
                        style={[
                          styles.rigUpgradeButton,
                          nextArenaOk && canAffordNext && styles.rigUpgradeButtonReady,
                        ]}
                      >
                        <GameText style={styles.rigUpgradeTitle}>
                          {nextArenaOk && canAffordNext ? `UPGRADE TO LEVEL ${nextDef.level}` : `LEVEL ${nextDef.level} LOCKED`}
                        </GameText>
                        {nextArenaOk ? (
                          <View style={styles.rigCostRow}>
                            <IconLabel icon="coin" size={s(13)} textStyle={styles.rigUpgradeSub}>{nextDef.coinCost}</IconLabel>
                            <Text style={styles.rigUpgradeSub}>•</Text>
                            <IconLabel icon="wood" size={s(13)} textStyle={styles.rigUpgradeSub}>{nextDef.woodCost}</IconLabel>
                            <Text style={styles.rigUpgradeSub}>{`•  +${nextDef.hpBonusPct}% ARMOR`}</Text>
                          </View>
                        ) : (
                          <Text style={styles.rigUpgradeSub}>{`Unlocks at ${nextUnlockTxt}`}</Text>
                        )}
                      </TouchableOpacity>
                    ) : (
                      <View style={styles.rigMaxBadge}>
                        <GameText style={styles.rigMaxText}>MAX LEVEL  •  +60% ARMOR</GameText>
                      </View>
                    )}
                  </Animated.View>
                );
              })()
            ) : (
              <Animated.View style={[styles.verticalStack, { transform: [{ scale: popScale }] }]}>
                {/* Empty build bays above the tower, reference style */}
                {ghostRows.map(({ row: r, buildable }) => {
                  const affordable = wood >= CHEAPEST_BUILD_COST;
                  return (
                    <TouchableOpacity
                      key={`ghost_${r}`}
                      style={[styles.ghostSlot, !buildable && styles.ghostSlotLocked]}
                      onPress={() => {
                        if (!buildable) {
                          showToast('🔨 Build the floor below first');
                          return;
                        }
                        const below = castle.find((c) => c.row === r - 1);
                        if (below?.buildEndsAt && below.buildEndsAt > Date.now()) {
                          showToast('⏳ Wait for the floor below');
                          return;
                        }
                        openBuildAt(r);
                      }}
                      activeOpacity={0.82}
                    >
                      <View style={[styles.corner, styles.cTL]} />
                      <View style={[styles.corner, styles.cTR]} />
                      <View style={[styles.corner, styles.cBL]} />
                      <View style={[styles.corner, styles.cBR]} />
                      {!buildable && (
                        <View style={[styles.ghostPlus, styles.ghostPlusLocked]}>
                          <WhiteLockIcon size={11} />
                        </View>
                      )}
                      <GameText style={styles.ghostLabel}>FLOOR {r + 1}</GameText>
                      <ResIcon name="wood" size={s(18)} />
                      <GameText
                        style={!affordable || !buildable ? [styles.ghostCostTxt, styles.ghostCostBad] : styles.ghostCostTxt}
                      >
                        {CHEAPEST_BUILD_COST}
                      </GameText>
                    </TouchableOpacity>
                  );
                })}

                {/* TOP ROOF */}
                {(() => {
                  const topFloorCell = [2, 1, 0]
                    .map((r) => getCell(1, r) || castle.find((c) => c.row === r))
                    .find(Boolean);
                  const topMat: BlockMaterial = topFloorCell?.material ?? 'wood';
                  return (
                    <TouchableOpacity
                      onPress={() => topFloorCell && setInspectTarget(topFloorCell)}
                      activeOpacity={0.9}
                      style={styles.roofBtn}
                    >
                      <Image source={TOP_ROOF_SPRITES[topMat]} style={styles.topRoofImg} resizeMode="contain" />
                    </TouchableOpacity>
                  );
                })()}

                {/* Stacked floors */}
                {[2, 1, 0].map((r) => {
                  const cell = getCell(1, r) || castle.find((c) => c.row === r);
                  if (!cell) return null;
                  const isBuilding = !!(cell.buildEndsAt && cell.buildEndsAt > nowMs);
                  const upgrade = NEXT_MATERIAL[cell.material];

                  if (isBuilding && cell.buildEndsAt) {
                    const remSec = Math.max(1, Math.ceil((cell.buildEndsAt - nowMs) / 1000));
                    const gemCost = Math.max(1, Math.ceil(remSec / 2));
                    return (
                      <TouchableOpacity
                        key={`fl_${r}`}
                        style={styles.floorScaffolding}
                        onPress={() => onFinishWithGems(cell.col, cell.row, gemCost)}
                        activeOpacity={0.85}
                      >
                        <HammerIcon size={12} />
                        <Text style={styles.hammerIcon}>Floor {r + 1} • {remSec}s</Text>
                        <View style={styles.gemFinishPill}>
                          <IconLabel icon="gem" size={s(11)} textStyle={styles.gemFinishText}>{gemCost}</IconLabel>
                        </View>
                      </TouchableOpacity>
                    );
                  }

                  return (
                    <TouchableOpacity
                      key={`fl_${r}`}
                      style={[styles.floorLayerBtn, tab === 'upgrading' && upgrade && styles.floorUpgradeGlow]}
                      onPress={() => setInspectTarget(cell)}
                      activeOpacity={0.85}
                    >
                      <Image source={FLOOR_SPRITES[cell.material]} style={styles.floorImg} resizeMode="stretch" />
                      {tab === 'upgrading' && (() => {
                        const nextTier = cell.material === 'wood' ? 'stone' : cell.material === 'stone' ? 'reinforced' : null;
                        const reqArena = nextTier ? ((castleConfig.tierUnlockArenas as Record<string, number>)[nextTier] ?? 1) : 1;
                        const tierLocked = upgrade && arenaIndex < reqArena;
                        return (
                          <View style={styles.floorUpgradeBadge}>
                            {upgrade && !tierLocked ? (
                              <IconLabel
                                icon="coin"
                                size={s(10)}
                                before={`↑ ${upgrade.next.toUpperCase()}`}
                                textStyle={styles.tierBadgeText}
                              >
                                {upgrade.cost}
                              </IconLabel>
                            ) : (
                              <Text style={styles.tierBadgeText}>
                                {!upgrade ? '✨ MAX IRON' : `🔒 ARENA ${reqArena}`}
                              </Text>
                            )}
                          </View>
                        );
                      })()}
                    </TouchableOpacity>
                  );
                })}

                {/* HULL + TRACKS */}
                {(() => {
                  const baseFloor = getCell(1, 0) || castle.find((c) => c.row === 0);
                  const baseMat: BlockMaterial = baseFloor?.material ?? 'wood';
                  return (
                    <Image
                      source={HULL_SPRITES[baseMat]}
                      style={styles.hullTracksImg}
                      resizeMode="contain"
                      pointerEvents="none"
                    />
                  );
                })()}
              </Animated.View>
            )}
            <View style={styles.groundShadow} pointerEvents="none" />
          </View>

          {/* Right: builder card + arena milestones (reference style) */}
          <View style={styles.rightCol}>
            <View style={styles.workerCard}>
              <LinearGradient colors={['#6BD34A', '#2E9A2A']} style={styles.workerAvatar}>
                <Image
                  source={arenaIndex >= 29 ? BUILDER_PORTRAIT_MADMAX : BUILDER_PORTRAIT}
                  style={styles.workerAvatarImg}
                  resizeMode="contain"
                />
              </LinearGradient>
              <LinearGradient colors={['#FF9A3D', '#E25A12']} style={styles.workerHammer}>
                <ForgeHammerIcon size={s(22)} />
                <GameText style={styles.workerLvl}>LVL 1</GameText>
              </LinearGradient>
              <View style={styles.workerInfoDot}>
                <GameText style={styles.workerInfoDotText}>i</GameText>
              </View>
            </View>

            {[
              { label: 'Arena 3', unlocked: arenaIndex >= 3 },
              { label: 'Arena 8', unlocked: arenaIndex >= 8 },
              { label: 'Arena 16', unlocked: arenaIndex >= 16 },
            ].map((ar) => (
              <LinearGradient
                key={ar.label}
                colors={ar.unlocked ? ['#3E9B3A', '#24692A'] : ['#8A5A2A', '#64401A']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={styles.arenaCard}
              >
                {ar.unlocked ? <CheckBadgeIcon size={s(24)} /> : <WhiteLockIcon size={s(22)} />}
                <GameText style={styles.arenaLockText}>{ar.label}</GameText>
              </LinearGradient>
            ))}
          </View>
        </View>

        {/* Bottom chunky tabs */}
        <View style={styles.tabsRow}>
          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => setTab('building')}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={tab === 'building' ? ['#FFE55C', '#F6B514'] : ['#3D8EF0', '#1A56C4']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.tabFill}
            >
              <GameText style={styles.tabText}>Building</GameText>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => setTab('upgrading')}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={tab === 'upgrading' ? ['#FFE55C', '#F6B514'] : ['#3D8EF0', '#1A56C4']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.tabFill}
            >
              {hasUpgradable && tab !== 'upgrading' && <View style={styles.redDot} />}
              <GameText style={styles.tabText}>Upgrading</GameText>
            </LinearGradient>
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
                    Floor {buildTarget ? buildTarget.row + 1 : ''} • pick your block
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
                  const canClick = ok && allowed && !tierLocked;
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

        {/* Inspect / upgrade / remove */}
        <Modal visible={!!inspectTarget} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={() => setInspectTarget(null)}>
          <View style={styles.modalBackdrop}>
            {inspectTarget && (
              <View style={styles.inspectCard}>
                <TouchableOpacity
                  style={styles.inspectCloseBtn}
                  onPress={() => setInspectTarget(null)}
                  activeOpacity={0.85}
                >
                  <Svg width={14} height={14} viewBox="0 0 14 14">
                    <Path d="M2 2L12 12M12 2L2 12" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />
                  </Svg>
                </TouchableOpacity>

                <View style={styles.inspectBadge}>
                  <Text style={styles.inspectBadgeTxt}>🏰</Text>
                </View>
                <GameText style={styles.sheetTitle}>{MAT_LABEL[inspectTarget.material]} BLOCK</GameText>
                <Text style={styles.inspectSub}>
                  Floor {inspectTarget.row + 1} • Slot ({inspectTarget.col + 1}, {inspectTarget.row + 1})
                </Text>

                {(() => {
                  const upg = NEXT_MATERIAL[inspectTarget.material];
                  const nextTier = inspectTarget.material === 'wood' ? 'stone' : inspectTarget.material === 'stone' ? 'reinforced' : null;
                  const reqArena = nextTier ? ((castleConfig.tierUnlockArenas as Record<string, number>)[nextTier] ?? 1) : 1;
                  const tierLocked = !!upg && arenaIndex < reqArena;
                  const remCheck = canRemoveBlock(castle, inspectTarget.col, inspectTarget.row);
                  return (
                    <View style={styles.inspectActions}>
                      {upg ? (
                        <TouchableOpacity
                          style={[styles.upgBtn, (coins < upg.cost || tierLocked) && styles.btnDisabled]}
                          disabled={coins < upg.cost || tierLocked}
                          onPress={() => {
                            onUpgradeCell(inspectTarget.col, inspectTarget.row);
                            setInspectTarget(null);
                          }}
                        >
                          {tierLocked ? (
                            <Text style={styles.upgBtnText}>{`🔒 Reach Arena ${reqArena} for ${upg.next}`}</Text>
                          ) : (
                            <IconLabel icon="coin" size={s(15)} before={`⬆️ Upgrade to ${upg.next} `} textStyle={styles.upgBtnText}>
                              {upg.cost}
                            </IconLabel>
                          )}
                        </TouchableOpacity>
                      ) : (
                        <Text style={styles.maxInfoText}>✨ Maximum Tier Reached</Text>
                      )}

                      <TouchableOpacity
                        style={[styles.sellBtn, !remCheck.ok && styles.btnDisabled]}
                        onPress={() => {
                          if (!remCheck.ok) {
                            showToast(remCheck.reason || 'Cannot remove');
                            setInspectTarget(null);
                            return;
                          }
                          onRemoveCell(inspectTarget.col, inspectTarget.row);
                          setInspectTarget(null);
                        }}
                      >
                        {remCheck.ok ? (
                          <IconLabel icon="wood" size={s(13)} before="🗑️ Remove (+25" textStyle={styles.sellBtnText}>
                            Refund)
                          </IconLabel>
                        ) : (
                          <Text style={styles.sellBtnText}>{`🔒 ${remCheck.reason}`}</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  );
                })()}
              </View>
            )}
          </View>
        </Modal>
      </View>
    </View>
  );
};

const RAW_STYLES = {
  outerRoot: {
    flex: 1,
    backgroundColor: '#1A1206',
  },
  bgImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  bgScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  container: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 7,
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
    backgroundColor: 'rgba(14,16,26,0.88)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.08)',
  },
  resIconWrap: { position: 'absolute', left: -12, top: -4 },
  resPlus: {
    position: 'absolute', left: -2, bottom: -3, width: 15, height: 15, borderRadius: 8,
    backgroundColor: '#3CC13B', borderWidth: 1.5, borderColor: 'rgba(8,20,8,0.6)',
    justifyContent: 'center', alignItems: 'center',
  },
  resPlusText: { color: '#FFFFFF', fontSize: 12, lineHeight: 13, fontWeight: '900' },
  resValue: { color: '#FFFFFF', fontSize: 18, letterSpacing: 0.3 },
  resDivider: { width: 1.5, height: 14, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 1 },
  topRightRow: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  debugToggleBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(12, 11, 10, 0.82)',
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: '#3B3B42',
    justifyContent: 'center',
    alignItems: 'center',
  },
  debugToggleText: { fontSize: 13 },
  homeBtn: {
    width: 60, height: 42, borderRadius: 10, overflow: 'hidden',
    borderWidth: 1.5, borderBottomWidth: 4, borderColor: 'rgba(0,0,0,0.6)',
    shadowColor: '#000000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.35, shadowRadius: 5,
  },
  iconButtonFill: {
    flex: 1,
    width: '100%',
    borderRadius: 6,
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
    backgroundColor: 'rgba(12, 11, 10, 0.9)',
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
  castleBanner: { paddingLeft: 10, paddingTop: 4, paddingBottom: 5, marginBottom: -6, zIndex: 2 },
  castleBannerBg: {
    position: 'absolute', top: 0, bottom: 0, left: -14, right: 4,
    backgroundColor: '#0D0B0A', transform: [{ skewX: '-10deg' }, { rotate: '-3deg' }],
  },
  castleTitle: { color: '#FFFFFF', fontSize: 26, lineHeight: 29, letterSpacing: 0.8, transform: [{ rotate: '-3deg' }] },
  levelText: { color: '#FFC93C', fontSize: 15, lineHeight: 17, marginLeft: 22, transform: [{ rotate: '-3deg' }] },
  statBoard: {
    borderRadius: 10, paddingHorizontal: 9, paddingTop: 12, paddingBottom: 9, gap: 4,
    borderWidth: 1.5, borderBottomWidth: 4, borderColor: 'rgba(20,10,4,0.55)',
  },
  statBoardNotch: {
    position: 'absolute', right: -9, top: 46, width: 18, height: 18,
    backgroundColor: '#7D4F22', transform: [{ rotate: '45deg' }],
  },
  statBlock: { alignItems: 'center' },
  statRibbon: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', gap: 8,
    backgroundColor: '#14100C', borderRadius: 8, paddingHorizontal: 8, height: 32,
    transform: [{ skewX: '-4deg' }],
  },
  statIconWrap: { width: 28, alignItems: 'center' },
  statTextCol: { flex: 1 },
  statLabel: { color: '#F3DDB8', fontSize: 10.5, letterSpacing: 0.4, marginBottom: 1 },
  statValue: { color: '#FFFFFF', fontSize: 16, flexShrink: 1 },
  statInlineRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hintRibbon: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 4 },
  hintInfo: {
    width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF',
    borderWidth: 2, borderColor: '#2E7BEA', justifyContent: 'center', alignItems: 'center',
  },
  hintInfoText: { color: '#1C4FA8', fontSize: 14, lineHeight: 16 },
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
  ghostSlot: {
    width: 150,
    height: 30,
    transform: [{ translateX: 14 }],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderRadius: 4,
    marginBottom: 4,
    paddingHorizontal: 6,
  },
  corner: { position: 'absolute', width: 13, height: 10, borderColor: '#FFFFFF' },
  cTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 },
  cTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 },
  cBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 },
  cBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 },
  ghostPlus: {
    width: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: '#FFC93C',
    borderWidth: 1.6,
    borderColor: '#0A0704',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostPlusTxt: { color: '#2A1608', fontSize: 13, fontWeight: '900', lineHeight: 15 },
  ghostLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 10, letterSpacing: 0.6, marginRight: 4 },
  ghostCostPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(10, 8, 6, 0.8)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  ghostCostIcon: { fontSize: 9 },
  ghostCostTxt: {
    color: '#FFFFFF', fontSize: 16,
    textShadowColor: 'rgba(0,0,0,0.75)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1,
  },
  ghostCostBad: { color: '#F87171' },
  ghostSlotLocked: { borderColor: 'rgba(255, 255, 255, 0.5)', backgroundColor: 'rgba(12, 10, 8, 0.2)' },
  ghostPlusLocked: { backgroundColor: '#8A7A62' },
  roofBtn: { zIndex: 6, marginBottom: -2, transform: [{ translateX: 2 }] },
  topRoofImg: { width: 177, height: 73 },
  floorLayerBtn: {
    width: 198,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: -3.5,
    transform: [{ translateX: 14.5 }],
    zIndex: 4,
  },
  floorImg: { width: 198, height: 36 },
  floorUpgradeGlow: { borderWidth: 2, borderColor: '#FFC93C', borderRadius: 6 },
  floorUpgradeBadge: {
    position: 'absolute',
    backgroundColor: 'rgba(10, 8, 6, 0.92)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1.2,
    borderColor: '#FFC93C',
  },
  tierBadgeText: { color: '#FFE8B0', fontSize: 8, fontWeight: '900' },
  floorScaffolding: {
    width: 162,
    height: 35,
    transform: [{ translateX: 14 }],
    backgroundColor: '#3F2A11',
    borderWidth: 2,
    borderColor: '#FFC93C',
    borderRadius: 6,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
    zIndex: 7,
  },
  hammerIcon: { color: '#FFE8B0', fontSize: 10, fontWeight: '900' },
  gemFinishPill: {
    backgroundColor: '#2F80D8',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    borderWidth: 1.2,
    borderColor: '#0A0704',
  },
  gemFinishText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },
  hullTracksImg: { width: 189, height: 104, marginTop: -3, zIndex: 2 },
  groundShadow: {
    width: 150,
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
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
  rigDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(148,163,184,0.45)' },
  rigDotActive: { width: 16, backgroundColor: '#38BDF8' },
  rigDotEquipped: { backgroundColor: '#FACC15' },
  rigStageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 6 },
  rigArrowBtn: {
    width: 38,
    height: 54,
    borderRadius: 12,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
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
    backgroundColor: 'rgba(14, 11, 8, 0.92)',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#D6A62E',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  rigBigCta: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#0A0704',
  },
  rigsList: { gap: 6, paddingVertical: 4, paddingHorizontal: 4 },
  rigCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(14, 11, 8, 0.92)',
    borderRadius: 10,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#0A0704',
    paddingHorizontal: 8,
    paddingVertical: 5,
    gap: 8,
  },
  rigCardEquipped: { borderColor: '#FFC93C', backgroundColor: 'rgba(60, 40, 10, 0.92)' },
  rigCardLocked: { opacity: 0.72 },
  rigThumb: { width: 58, height: 38, alignItems: 'center', justifyContent: 'center' },
  rigThumbImg: { width: 58, height: 38 },
  rigInfo: { flex: 1 },
  rigName: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  rigSub: { color: '#E8D8BB', fontSize: 10.5, fontWeight: '800' },
  rigCta: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7, borderWidth: 1.5, borderColor: '#0A0704' },
  rigCtaEquipped: { backgroundColor: '#FFC93C' },
  rigCtaOpen: { backgroundColor: '#2F80D8' },
  rigCtaLocked: { backgroundColor: '#2A1B0A' },
  rigCtaTxt: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  rigCtaTxtDark: { color: '#2A1608' },
  rigPreviewImg: { width: 230, height: 150 },
  rigPreviewLabel: {
    alignItems: 'center',
    backgroundColor: 'rgba(10, 14, 21, 0.92)',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(255, 201, 60, 0.55)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 4,
  },
  rigPreviewTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  rigPreviewSub: { color: '#F3DFAF', fontSize: 10, fontWeight: '800', marginTop: 1 },
  rigUpgradeButton: {
    minWidth: 210,
    maxWidth: '100%',
    alignItems: 'center',
    backgroundColor: '#283548',
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#52627A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 4,
  },
  rigUpgradeButtonReady: { backgroundColor: '#16833A', borderColor: '#77D991' },
  rigUpgradeTitle: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', textAlign: 'center' },
  rigCostRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: 2 },
  rigUpgradeSub: { color: '#F3DFAF', fontSize: 10, fontWeight: '800', textAlign: 'center', marginTop: 2 },
  rigMaxBadge: {
    backgroundColor: 'rgba(10, 14, 21, 0.92)',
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
    backgroundColor: '#FFE7E0', borderWidth: 1.5, borderBottomWidth: 3, borderColor: '#F05A4B',
    shadowColor: '#000000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 4,
  },
  workerAvatar: {
    width: 42, height: 46, overflow: 'hidden', borderRadius: 7, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: 'rgba(10,40,10,0.45)',
  },
  workerAvatarImg: { width: 44, height: 50, marginTop: 6 },
  workerHammer: {
    width: 42, height: 46, borderRadius: 7, alignItems: 'center', justifyContent: 'center', gap: 2,
    borderWidth: 1.5, borderColor: 'rgba(60,20,0,0.45)',
  },
  workerInfoDot: {
    position: 'absolute', left: -6, top: -6, width: 15, height: 15, borderRadius: 8,
    backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#2E7BEA',
    justifyContent: 'center', alignItems: 'center',
  },
  workerInfoDotText: { color: '#1C4FA8', fontSize: 9, lineHeight: 11 },
  workerLvl: { color: '#FFFFFF', fontSize: 9.5 },
  arenaCard: {
    width: 104, height: 56, borderRadius: 9, alignItems: 'center', justifyContent: 'center', gap: 3,
    borderWidth: 1.5, borderBottomWidth: 4, borderColor: 'rgba(20,10,4,0.55)',
  },
  arenaLockText: { color: '#FFFFFF', fontSize: 14, letterSpacing: 0.3 },

  /* Bottom tabs */
  tabsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingHorizontal: 2 },
  tabBtn: {
    flex: 1, maxWidth: 200, height: 50, borderRadius: 10, overflow: 'visible',
    borderWidth: 1.5, borderBottomWidth: 4, borderColor: 'rgba(8,12,40,0.6)', backgroundColor: 'rgba(8,12,40,0.6)',
  },
  tabFill: {
    flex: 1,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabInnerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tabText: {
    color: '#FFFFFF', fontSize: 20, letterSpacing: 0.3,
    textShadowColor: 'rgba(0, 0, 0, 0.55)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1,
  },
  redDot: {
    position: 'absolute',
    top: -3,
    left: -2,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#EF4444',
    borderWidth: 1.8,
    borderColor: '#0A0704',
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
    borderColor: '#0A0704',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Toast */
  toastPill: {
    position: 'absolute',
    top: 44,
    alignSelf: 'center',
    backgroundColor: 'rgba(12, 11, 10, 0.94)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#FFC93C',
  },
  toastText: { color: '#FFE8B0', fontSize: 11, fontWeight: '800' },

  /* Modals */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 4, 2, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  sheetCard: {
    width: '92%',
    maxWidth: 600,
    backgroundColor: '#15100A',
    borderRadius: 16,
    padding: 12,
    borderWidth: 3,
    borderBottomWidth: 6,
    borderColor: '#0A0704',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  sheetTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', letterSpacing: 0.8 },
  sheetSub: { color: '#D9C7A6', fontSize: 9.5, fontWeight: '800', marginTop: 1 },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#2A1B0A',
    borderWidth: 2,
    borderColor: '#FFC93C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeX: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  sheetList: { gap: 8, paddingVertical: 2 },
  defCard: {
    width: 116,
    backgroundColor: '#241A10',
    borderRadius: 10,
    padding: 8,
    alignItems: 'center',
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#0A0704',
    gap: 2,
  },
  defCardDisabled: { opacity: 0.5 },
  defIcon: { fontSize: 22 },
  defName: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', textAlign: 'center' },
  defStats: { color: '#D9C7A6', fontSize: 8, fontWeight: '800' },
  defTime: { color: '#93C5FD', fontSize: 8, fontWeight: '800' },
  defCostBox: { flexDirection: 'row', gap: 4, marginTop: 2 },
  costChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#0A0704',
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  costChipBad: { borderColor: '#F87171' },
  costChipIcon: { fontSize: 9 },
  defCost: { color: '#FFE8B0', fontSize: 10, fontWeight: '900' },
  defCostBad: { color: '#F87171' },
  reasonText: { color: '#F87171', fontSize: 8.5, fontWeight: '900', marginTop: 1 },
  inspectCard: {
    width: 330,
    backgroundColor: '#15100A',
    borderRadius: 18,
    padding: 16,
    paddingTop: 22,
    alignItems: 'center',
    borderWidth: 3,
    borderBottomWidth: 6,
    borderColor: '#0A0704',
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
    borderBottomWidth: 4,
    borderColor: '#0A0704',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  inspectBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#241A10',
    borderWidth: 2,
    borderColor: '#FFC93C',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  inspectBadgeTxt: { fontSize: 20 },
  inspectSub: { color: '#D9C7A6', fontSize: 10, fontWeight: '800', marginBottom: 12 },
  inspectActions: { width: '100%', gap: 8, alignItems: 'center' },
  upgBtn: {
    width: '100%',
    backgroundColor: '#3FA34D',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#0A0704',
    alignItems: 'center',
  },
  upgBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  btnDisabled: { opacity: 0.45 },
  maxInfoText: { color: '#FFC93C', fontSize: 12, fontWeight: '900' },
  sellBtn: {
    width: '100%',
    backgroundColor: '#B91C1C',
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#0A0704',
    alignItems: 'center',
  },
  sellBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
} as const;
