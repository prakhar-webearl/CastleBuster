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

const InfoIcon = ({ size = 13 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={10} fill="#38BDF8" stroke="#0A0704" strokeWidth={1.8} />
    <Circle cx={12} cy={7.5} r={1.4} fill="#ffffff" />
    <Path d="M12 11v6" stroke="#ffffff" strokeWidth={2.6} strokeLinecap="round" />
  </Svg>
);

const BuilderIcon = ({ size = 26 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <Path d="M6 25c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="#2F80D8" stroke="#0A0704" strokeWidth={1.8} />
    <Circle cx={14} cy={14} r={5.5} fill="#FDBA74" stroke="#0A0704" strokeWidth={1.8} />
    <Path d="M7 12c0-4.2 3.1-7.5 7-7.5s7 3.3 7 7.5H7z" fill="#FFC93C" stroke="#0A0704" strokeWidth={1.8} />
    <Rect x={5.5} y={11} width={17} height={2.5} rx={1.2} fill="#EAB308" stroke="#0A0704" strokeWidth={1.5} />
    <Circle cx={12} cy={14.8} r={0.9} fill="#0A0704" />
    <Circle cx={16} cy={14.8} r={0.9} fill="#0A0704" />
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
    <Circle cx={12} cy={12} r={10} fill="#FFC93C" stroke="#0A0704" strokeWidth={1.8} />
    <Path
      d="M7.5 12.5l3 3 6-6.5"
      stroke="#2A1608"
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
  const { s, fs } = useResponsive();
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
      useNativeDriver: true,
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
              <Text style={styles.resIcon}>🪙</Text>
              <GameText style={styles.resValue}>{coins}</GameText>
            </View>
            <View style={styles.resDivider} />
            <View style={styles.resPill}>
              <Text style={styles.resIcon}>🪵</Text>
              <GameText style={styles.resValue}>{wood}</GameText>
            </View>
            <View style={styles.resDivider} />
            <View style={styles.resPill}>
              <Text style={styles.resIcon}>💎</Text>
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
              onPress={onBack}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Return to home"
            >
              <LinearGradient colors={['#33333A', '#121215']} style={styles.iconButtonFill}>
                <Svg width={20} height={20} viewBox="0 0 24 24">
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
              <Text style={styles.dbgText}>+500🪙 +300🪵 +20💎</Text>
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
          {/* Left: black skewed ribbons */}
          <View style={styles.leftCol}>
            <View style={styles.castleBanner}>
              <GameText style={styles.castleTitle}>CASTLE</GameText>
              <View style={styles.levelStrip}>
                <GameText style={styles.levelText}>Level {stats.level}</GameText>
              </View>
              <View style={styles.bannerPoint} />
            </View>

            <View style={styles.statRibbon}>
              <CastleIcon size={14} />
              <View style={styles.statTextCol}>
                <Text style={styles.statLabel}>MAX BLOCKS</Text>
                <GameText style={styles.statValue}>
                  {stats.builtCount}/{stats.maxBlocks}
                </GameText>
              </View>
              <View style={styles.ribbonPoint} />
            </View>

            <View style={styles.statRibbon}>
              <BrickIcon size={14} />
              <View style={styles.statTextCol}>
                <Text style={styles.statLabel}>MAX TIER</Text>
                <GameText style={styles.statValue}>{stats.maxTierLabel}</GameText>
              </View>
              <View style={styles.ribbonPoint} />
            </View>

            <View style={styles.statRibbon}>
              <ShieldIcon size={13} />
              <View style={styles.statTextCol}>
                <Text style={styles.statLabel}>ARMOR • SPEED</Text>
                <View style={styles.statInlineRow}>
                  <GameText style={styles.statValue}>{stats.totalHp}</GameText>
                  <BoltIcon size={11} />
                  <GameText style={styles.statValue}>{Math.round(stats.speedMultiplier * 100)}%</GameText>
                </View>
              </View>
              <View style={styles.ribbonPoint} />
            </View>

            <LinearGradient
              colors={['#7A5524', '#3F2A11']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.hintRibbon}
            >
              <InfoIcon size={13} />
              <Text style={styles.hintText}>Upgrade blocks to raise Castle Level &amp; Capacity!</Text>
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
                            {rigDef.name} (Lvl {warRigLevel}/{MAX_WAR_RIG_LEVEL})
                          </GameText>
                          <Text style={styles.rigSub} numberOfLines={1}>
                            {rigDef.themeLabel} • +{rigDef.hpBonusPct}% Armor
                          </Text>
                        </View>
                        <TouchableOpacity
                          activeOpacity={0.82}
                          onPress={() => {
                            if (!rigUnlocked) {
                              showToast('🔒 Reach Mad Max 1.1 (Arena 29) to unlock War Tanker!');
                              return;
                            }
                            onSelectRig?.('war_rig');
                            showToast(`✅ Equipped ${rigDef.name}!`);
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
                              showToast(`🔒 Reach ${nextUnlockTxt} (Arena ${nextDef.unlockArena + 1}) for Lvl ${nextDef.level}!`);
                              return;
                            }
                            if (!canAffordNext) {
                              showToast(`Need 🪙${nextDef.coinCost} & 🪵${nextDef.woodCost} to upgrade!`);
                              return;
                            }
                            onUpgradeWarRig?.();
                            showToast(`⬆️ Upgraded to ${nextDef.name} (+${nextDef.hpBonusPct}% Armor)!`);
                          }}
                          style={{
                            backgroundColor: nextArenaOk && canAffordNext ? '#16A34A' : '#1E293B',
                            borderRadius: 9,
                            paddingVertical: 7,
                            paddingHorizontal: 10,
                            borderWidth: 1.5,
                            borderColor: '#0A0704',
                            alignItems: 'center',
                          }}
                        >
                          <GameText style={{ color: '#F8FAFC', fontSize: 10, fontWeight: '900' }}>
                            {nextArenaOk
                              ? `⬆ UPGRADE LVL ${nextDef.level} (+${nextDef.hpBonusPct}% Armor) • 🪙${nextDef.coinCost} 🪵${nextDef.woodCost}`
                              : `🔒 LVL ${nextDef.level} unlocks at ${nextUnlockTxt} (Arena ${nextDef.unlockArena + 1})`}
                          </GameText>
                        </TouchableOpacity>
                      ) : (
                        <View style={{ alignItems: 'center', paddingVertical: 4 }}>
                          <GameText style={{ color: '#FACC15', fontSize: 10, fontWeight: '900' }}>
                            ⭐ MAX LEVEL REACHED (+60% Armor)
                          </GameText>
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
                    {nextDef ? (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => {
                          if (!nextArenaOk) {
                            showToast(`🔒 Reach ${nextUnlockTxt} (Arena ${nextDef.unlockArena + 1}) for Lvl ${nextDef.level}!`);
                            return;
                          }
                          if (!canAffordNext) {
                            showToast(`Need 🪙${nextDef.coinCost} & 🪵${nextDef.woodCost} to upgrade!`);
                            return;
                          }
                          onUpgradeWarRig?.();
                          showToast(`⬆️ Upgraded to ${nextDef.name} (+${nextDef.hpBonusPct}% Armor)!`);
                        }}
                        style={{
                          marginBottom: 4,
                          backgroundColor: nextArenaOk && canAffordNext ? '#16A34A' : '#1E293B',
                          paddingHorizontal: 14,
                          paddingVertical: 7,
                          borderRadius: 10,
                          borderWidth: 2,
                          borderColor: '#0A0704',
                        }}
                      >
                        <GameText style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '900' }}>
                          {nextArenaOk
                            ? `⬆ UPGRADE LVL ${nextDef.level} (+${nextDef.hpBonusPct}% Armor) • 🪙${nextDef.coinCost} 🪵${nextDef.woodCost}`
                            : `🔒 LVL ${nextDef.level} unlocks at ${nextUnlockTxt}`}
                        </GameText>
                      </TouchableOpacity>
                    ) : (
                      <GameText style={{ color: '#FACC15', fontSize: 10, fontWeight: '900', marginBottom: 4 }}>
                        ⭐ MAX LEVEL (+60% Armor)
                      </GameText>
                    )}
                    <TouchableOpacity onPress={() => setTab('rigs')} style={styles.rigSwitchPill}>
                      <GameText style={styles.rigSwitchTxt}>
                        🚜 {rigDef.name} (+{rigDef.hpBonusPct}% Armor) • Tap to Switch
                      </GameText>
                    </TouchableOpacity>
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
                      <View style={[styles.ghostPlus, !buildable && styles.ghostPlusLocked]}>
                        {buildable ? (
                          <Text style={styles.ghostPlusTxt}>+</Text>
                        ) : (
                          <WhiteLockIcon size={11} />
                        )}
                      </View>
                      <Text style={styles.ghostLabel}>FLOOR {r + 1}</Text>
                      <View style={styles.ghostCostPill}>
                        <Text style={styles.ghostCostIcon}>🪵</Text>
                        <Text
                          style={[
                            styles.ghostCostTxt,
                            (!affordable || !buildable) && styles.ghostCostBad,
                          ]}
                        >
                          {CHEAPEST_BUILD_COST}
                        </Text>
                      </View>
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
                          <Text style={styles.gemFinishText}>💎 {gemCost}</Text>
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
                            <Text style={styles.tierBadgeText}>
                              {!upgrade
                                ? '✨ MAX IRON'
                                : tierLocked
                                  ? `🔒 ARENA ${reqArena}`
                                  : `↑ ${upgrade.next.toUpperCase()} 🪙${upgrade.cost}`}
                            </Text>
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

          {/* Right: builder card + arena milestones */}
          <View style={styles.rightCol}>
            <LinearGradient
              colors={['#3FA34D', '#1B6B2C']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.workerCard}
            >
              <View style={styles.workerAvatar}>
                <BuilderIcon size={26} />
              </View>
              <LinearGradient
                colors={['#FFD37A', '#F08A1D']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={styles.workerRank}
              >
                <Text style={styles.workerArrow}>↑</Text>
                <GameText style={styles.workerLvl}>LVL 1</GameText>
              </LinearGradient>
            </LinearGradient>

            {[
              { label: 'Arena 3', unlocked: arenaIndex >= 3 },
              { label: 'Arena 8', unlocked: arenaIndex >= 8 },
              { label: 'Arena 16', unlocked: arenaIndex >= 16 },
            ].map((ar) => (
              <LinearGradient
                key={ar.label}
                colors={ar.unlocked ? ['#3FA34D', '#1B6B2C'] : ['#5B4020', '#2A1B0A']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={styles.arenaCard}
              >
                {ar.unlocked ? <CheckBadgeIcon size={13} /> : <WhiteLockIcon size={12} />}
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
              colors={tab === 'building' ? ['#FFE48A', '#F5AE2B'] : ['#3F92E0', '#1D5FA8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.tabFill}
            >
              <Text style={tab === 'building' ? [styles.tabText, styles.tabTextActive] : styles.tabText}>
                Building
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => setTab('upgrading')}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={tab === 'upgrading' ? ['#FFE48A', '#F5AE2B'] : ['#3F92E0', '#1D5FA8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.tabFill}
            >
              {hasUpgradable && tab !== 'upgrading' && <View style={styles.redDot} />}
              <Text style={tab === 'upgrading' ? [styles.tabText, styles.tabTextActive] : styles.tabText}>
                Upgrading
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => {
              setTab('foundations');
              showToast(`Hull Capacity: ${castleConfig.foundationCapacity} • Weight: ${stats.totalWeight}`);
            }}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={tab === 'foundations' ? ['#FFE48A', '#F5AE2B'] : ['#3F92E0', '#1D5FA8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.tabFill}
            >
              <View style={styles.tabInnerRow}>
                <WhiteLockIcon size={11} />
                <Text style={tab === 'foundations' ? [styles.tabText, styles.tabTextActive] : styles.tabText}>
                  Foundations
                </Text>
              </View>
            </LinearGradient>
            <View style={styles.tabLockBadge}>
              <WhiteLockIcon size={9} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.tabBtn}
            onPress={() => setTab('rigs')}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={tab === 'rigs' ? ['#FFE48A', '#F5AE2B'] : ['#3F92E0', '#1D5FA8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.tabFill}
            >
              <Text style={tab === 'rigs' ? [styles.tabText, styles.tabTextActive] : styles.tabText}>
                🚜 War Rigs
              </Text>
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
                            <Text style={styles.costChipIcon}>🪵</Text>
                            <Text style={[styles.defCost, wood < wCost && styles.defCostBad]}>{wCost}</Text>
                          </View>
                        )}
                        {cCost > 0 && (
                          <View style={[styles.costChip, coins < cCost && styles.costChipBad]}>
                            <Text style={styles.costChipIcon}>🪙</Text>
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
                          <Text style={styles.upgBtnText}>
                            {tierLocked
                              ? `🔒 Reach Arena ${reqArena} for ${upg.next}`
                              : `⬆️ Upgrade to ${upg.next}  🪙 ${upg.cost}`}
                          </Text>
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
                        <Text style={styles.sellBtnText}>
                          {remCheck.ok ? '🗑️ Remove (+25 🪵 Refund)' : `🔒 ${remCheck.reason}`}
                        </Text>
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
  resGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(12, 11, 10, 0.94)',
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#0A0704',
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 7,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 5,
  },
  resPill: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  resIcon: { fontSize: 13 },
  resValue: { color: '#FFFFFF', fontSize: 13, fontWeight: '900', letterSpacing: 0.3 },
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
    width: 44,
    height: 32,
    backgroundColor: '#0A0704',
    borderRadius: 9,
    borderWidth: 2.5,
    borderBottomWidth: 4,
    borderColor: '#0A0704',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 5,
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
  leftCol: {
    width: 150,
    flexShrink: 0,
    gap: 6,
    alignItems: 'flex-start',
  },
  castleBanner: {
    backgroundColor: '#0B0B0D',
    borderRadius: 5,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#000000',
    paddingHorizontal: 10,
    paddingVertical: 4,
    transform: [{ skewX: '-7deg' }],
    minWidth: 132,
    marginLeft: 4,
  },
  castleTitle: { color: '#FFFFFF', fontSize: 21, fontWeight: '900', letterSpacing: 1.4, lineHeight: 23 },
  levelStrip: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFC93C',
    borderRadius: 3,
    paddingHorizontal: 6,
    paddingVertical: 1,
    marginTop: 1,
  },
  levelText: { color: '#2A1608', fontSize: 11, fontWeight: '900' },
  ribbonPoint: {
    position: 'absolute',
    right: -11,
    top: 7,
    width: 0,
    height: 0,
    borderTopWidth: 9,
    borderBottomWidth: 9,
    borderLeftWidth: 11,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: '#0B0B0D',
  },
  bannerPoint: {
    position: 'absolute',
    right: -12,
    top: 15,
    width: 0,
    height: 0,
    borderTopWidth: 11,
    borderBottomWidth: 11,
    borderLeftWidth: 13,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: '#0B0B0D',
  },
  statRibbon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0B0B0D',
    borderRadius: 5,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#000000',
    paddingLeft: 8,
    paddingRight: 16,
    paddingVertical: 3,
    minWidth: 132,
    height: 36,
    transform: [{ skewX: '-7deg' }],
    marginLeft: 4,
  },
  statTextCol: { flex: 1 },
  statLabel: { color: '#E7D9B8', fontSize: 7, fontWeight: '900', letterSpacing: 0.6 },
  statValue: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  statInlineRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hintRibbon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 6,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#1C1206',
    paddingHorizontal: 8,
    paddingVertical: 5,
    width: 142,
    transform: [{ skewX: '-7deg' }],
    marginLeft: 4,
  },
  hintText: { flex: 1, color: '#FFF3D6', fontSize: 8, fontWeight: '900', lineHeight: 10 },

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
    width: 162,
    height: 33,
    transform: [{ translateX: 14 }],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(12, 10, 8, 0.34)',
    borderRadius: 6,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 4,
    paddingHorizontal: 6,
  },
  corner: { position: 'absolute', width: 9, height: 9, borderColor: '#FFFFFF' },
  cTL: { top: -2, left: -2, borderTopWidth: 2.5, borderLeftWidth: 2.5 },
  cTR: { top: -2, right: -2, borderTopWidth: 2.5, borderRightWidth: 2.5 },
  cBL: { bottom: -2, left: -2, borderBottomWidth: 2.5, borderLeftWidth: 2.5 },
  cBR: { bottom: -2, right: -2, borderBottomWidth: 2.5, borderRightWidth: 2.5 },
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
  ghostLabel: { color: '#FFFFFF', fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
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
  ghostCostTxt: { color: '#FFE8B0', fontSize: 10, fontWeight: '900' },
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
  rigName: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '900' },
  rigSub: { color: '#D9C7A6', fontSize: 9, fontWeight: '800' },
  rigCta: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7, borderWidth: 1.5, borderColor: '#0A0704' },
  rigCtaEquipped: { backgroundColor: '#FFC93C' },
  rigCtaOpen: { backgroundColor: '#2F80D8' },
  rigCtaLocked: { backgroundColor: '#2A1B0A' },
  rigCtaTxt: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },
  rigCtaTxtDark: { color: '#2A1608' },
  rigPreviewImg: { width: 230, height: 150 },
  rigSwitchPill: {
    marginTop: 4,
    backgroundColor: 'rgba(12, 11, 10, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#FFC93C',
  },
  rigSwitchTxt: { color: '#FFE8B0', fontSize: 9, fontWeight: '900' },

  /* Right column */
  rightCol: { width: 100, flexShrink: 0, alignItems: 'center', gap: 7, justifyContent: 'flex-start' },
  workerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    width: 100,
    height: 42,
    padding: 3,
    borderRadius: 10,
    borderWidth: 2.5,
    borderBottomWidth: 4,
    borderColor: '#0A0704',
  },
  workerAvatar: {
    width: 36,
    height: 34,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  workerRank: {
    flex: 1,
    height: 32,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#8A4409',
    alignItems: 'center',
    justifyContent: 'center',
  },
  workerArrow: { color: '#7C2D12', fontSize: 11, fontWeight: '900', marginBottom: -3 },
  workerLvl: { color: '#2A1608', fontSize: 8, fontWeight: '900' },
  arenaCard: {
    width: 100,
    paddingVertical: 3,
    borderRadius: 9,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#0A0704',
    alignItems: 'center',
    gap: 1,
  },
  arenaLockText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' },

  /* Bottom tabs */
  tabsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, paddingHorizontal: 2 },
  tabBtn: {
    flex: 1,
    maxWidth: 152,
    height: 41,
    borderRadius: 9,
    borderWidth: 2.5,
    borderBottomWidth: 5,
    borderColor: '#0A0704',
    overflow: 'visible',
    backgroundColor: '#0A0704',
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
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.2,
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 1.5,
  },
  tabTextActive: { color: '#2A1608', textShadowColor: 'transparent', textShadowRadius: 0 },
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
