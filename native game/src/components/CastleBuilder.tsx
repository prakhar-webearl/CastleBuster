import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { GameText } from './GameText';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import castleAnchors from '../features/castle/castleAnchors.json';
import { buildLayout, getSlotPosition } from '../features/castle/buildLayout';
import castleConfig from '../features/castle/castleConfig.json';
import { canBuildSlot, canRemoveBlock, computeCastleStats } from '../features/castle/castleRules';
import { getWarRigDef, WAR_RIGS, WarRigId } from '../features/castle/warRigsConfig';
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
  onSelectRig?: (rig: WarRigId) => void;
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
      stroke="#09090b"
      strokeWidth={1.8}
    />
    <Circle cx={12} cy={16} r={1.8} fill="#09090b" />
  </Svg>
);

const CastleIcon = ({ size = 15 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 21V9h3V5h2v2h2V4h2v3h2V5h2v4h3v12H4z"
      fill="#F59E0B"
      stroke="#09090b"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
    <Rect x={10} y={14} width={4} height={7} rx={2} fill="#78350F" stroke="#09090b" strokeWidth={1.4} />
    <Path d="M4 9l3-4 3 4H4zM14 9l3-4 3 4h-6z" fill="#3B82F6" stroke="#09090b" strokeWidth={1.4} strokeLinejoin="round" />
  </Svg>
);

const BrickIcon = ({ size = 15 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={3} y={13} width={8.5} height={6} rx={1.2} fill="#EA580C" stroke="#09090b" strokeWidth={1.6} />
    <Rect x={12.5} y={13} width={8.5} height={6} rx={1.2} fill="#C2410C" stroke="#09090b" strokeWidth={1.6} />
    <Rect x={7.5} y={6} width={9} height={6} rx={1.2} fill="#F97316" stroke="#09090b" strokeWidth={1.6} />
  </Svg>
);

const ShieldIcon = ({ size = 14 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 2L4 5.5v6c0 5.2 3.4 9.7 8 11 4.6-1.3 8-5.8 8-11v-6L12 2z"
      fill="#38BDF8"
      stroke="#09090b"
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
      fill="#FACC15"
      stroke="#09090b"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
  </Svg>
);

const InfoIcon = ({ size = 13 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={10} fill="#38BDF8" stroke="#09090b" strokeWidth={1.8} />
    <Circle cx={12} cy={7.5} r={1.4} fill="#ffffff" />
    <Path d="M12 11v6" stroke="#ffffff" strokeWidth={2.6} strokeLinecap="round" />
  </Svg>
);

const BuilderIcon = ({ size = 26 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    <Path d="M6 25c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="#2563EB" stroke="#09090b" strokeWidth={1.8} />
    <Circle cx={14} cy={14} r={5.5} fill="#FDBA74" stroke="#09090b" strokeWidth={1.8} />
    <Path d="M7 12c0-4.2 3.1-7.5 7-7.5s7 3.3 7 7.5H7z" fill="#FACC15" stroke="#09090b" strokeWidth={1.8} />
    <Rect x={5.5} y={11} width={17} height={2.5} rx={1.2} fill="#EAB308" stroke="#09090b" strokeWidth={1.5} />
    <Circle cx={12} cy={14.8} r={0.9} fill="#09090b" />
    <Circle cx={16} cy={14.8} r={0.9} fill="#09090b" />
  </Svg>
);

const HammerIcon = ({ size = 14 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M13 11L5 19" stroke="#FDE68A" strokeWidth={3.2} strokeLinecap="round" />
    <Path d="M13 11L5 19" stroke="#09090b" strokeWidth={1.2} strokeLinecap="round" />
    <Path
      d="M10 6l5-3 6 6-3 5-8-8z"
      fill="#E2E8F0"
      stroke="#09090b"
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
  </Svg>
);

const CheckBadgeIcon = ({ size = 16 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={10} fill="#4ADE80" stroke="#09090b" strokeWidth={1.8} />
    <Path
      d="M7.5 12.5l3 3 6-6.5"
      stroke="#ffffff"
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
  onSelectRig,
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
  const popScale = useRef(new Animated.Value(1)).current;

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
  const layoutItems = buildLayout(castle, nowMs);
  const getCell = (col: number, row: number) => castle.find((c) => c.col === col && c.row === row);
  const hasUpgradable = castle.some((c) => NEXT_MATERIAL[c.material] !== null);
  const allDefs = Object.values(castleConfig.blocks);

  return (
    <View style={styles.outerRoot}>
      {/* Home Screen Theme Background (matching MainMenu) */}
      <Image
        source={ARENA_BACKGROUNDS[arenaTheme]}
        style={styles.bgImage}
        resizeMode="cover"
        blurRadius={2}
      />
      <LinearGradient
        colors={['rgba(5, 12, 27, 0.34)', 'rgba(5, 12, 27, 0.08)', 'rgba(5, 12, 27, 0.2)']}
        locations={[0, 0.56, 1]}
        style={styles.bgScrim}
        pointerEvents="none"
      />

      <View style={styles.container}>

        {/* Top Resource Bar (Coins, Wood, Gems) + Debug + Home */}
        <View style={styles.topBar}>
          <View style={styles.resRow}>
            <LinearGradient colors={['#34445E', '#0C172A']} style={[styles.resPill, styles.resPillGold]}>
              <Text style={styles.resText}>🪙 {coins}</Text>
            </LinearGradient>
            <LinearGradient colors={['#34445E', '#0C172A']} style={[styles.resPill, styles.resPillWood]}>
              <Text style={styles.resText}>🪵 {wood}</Text>
            </LinearGradient>
            <LinearGradient colors={['#34445E', '#0C172A']} style={[styles.resPill, styles.resPillGems]}>
              <Text style={[styles.resText, { color: '#38bdf8' }]}>💎 {gems}</Text>
            </LinearGradient>
          </View>

          <View style={styles.topRightRow}>
            <TouchableOpacity
              style={styles.debugToggleBtn}
              onPress={() => setShowDebug((v) => !v)}
              activeOpacity={0.85}
            >
              <LinearGradient colors={['#34445E', '#111C2E']} style={styles.iconButtonFill}>
                <Text style={styles.debugToggleText}>🛠️</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.homeBtn}
              onPress={onBack}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Return to home"
            >
              <LinearGradient colors={['#34445E', '#111C2E']} style={styles.iconButtonFill}>
                <Svg width={22} height={22} viewBox="0 0 24 24">
                  <Path
                    d="M3 10.5 12 3l9 7.5-1.6 1.8-1.4-1.1V20H6V11.2l-1.4 1.1L3 10.5Z"
                    fill="#F8FAFC"
                    stroke="#FACC15"
                    strokeWidth={1.2}
                    strokeLinejoin="round"
                  />
                  <Rect x={7} y={12} width={2.2} height={2.2} rx={0.4} fill="#38BDF8" />
                  <Rect x={14.8} y={12} width={2.2} height={2.2} rx={0.4} fill="#38BDF8" />
                  <Path d="M10 20v-4a2 2 0 0 1 4 0v4" fill="#17253D" stroke="#D9A441" strokeWidth={0.8} />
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

        {/* Main Content: Left Info | Center Real Boat Sprite + Live Slots | Right Worker & Arenas */}
        <View style={styles.bodyRow}>
          {/* Left Info Panel (Royal Blue Gaming Theme) */}
          <LinearGradient
            colors={['rgba(27, 48, 78, 0.98)', 'rgba(10, 22, 40, 0.98)', 'rgba(6, 14, 29, 0.98)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.leftPanel}
          >
            <LinearGradient
              colors={['#2B527C', '#183450', '#10233A']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.levelBanner}
            >
              <GameText style={styles.castleTitle}>CASTLE</GameText>
              <GameText style={styles.levelText}>Level {stats.level}</GameText>
            </LinearGradient>

            <View style={styles.statCard}>
              <Text style={styles.statTitle}>MAX BLOCKS</Text>
              <View style={styles.statValRow}>
                <CastleIcon size={15} />
                <GameText style={styles.statValue}>{stats.builtCount} / {stats.maxBlocks}</GameText>
              </View>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statTitle}>MAX TIER</Text>
              <View style={styles.statValRow}>
                <BrickIcon size={15} />
                <GameText style={styles.statValue}>{stats.maxTierLabel}</GameText>
              </View>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statTitle}>ARMOR • SPEED</Text>
              <View style={styles.statValRow}>
                <ShieldIcon size={14} />
                <GameText style={styles.statValue}>{stats.totalHp}</GameText>
                <Text style={styles.statDot}>•</Text>
                <BoltIcon size={14} />
                <GameText style={styles.statValue}>{Math.round(stats.speedMultiplier * 100)}%</GameText>
              </View>
            </View>

            <View style={styles.hintRow}>
              <InfoIcon size={13} />
              <Text style={styles.hintFooter}>Upgrade blocks to raise Castle Level & Capacity!</Text>
            </View>
          </LinearGradient>

          {/* Center Vertical Modular Stack OR War Rigs Garage */}
          <View style={styles.centerStage}>
            {tab === 'rigs' ? (
              <ScrollView
                style={{ width: '100%', maxHeight: 245 }}
                contentContainerStyle={{ gap: 8, paddingVertical: 4, paddingHorizontal: 4 }}
                showsVerticalScrollIndicator={false}
              >
                {WAR_RIGS.map((rig) => {
                  const unlocked = arenaIndex >= rig.unlockArena + 1;
                  const equipped = selectedRig === rig.id;
                  const mmWorld = rig.unlockArena >= 28 ? Math.floor((rig.unlockArena - 28) / 10) + 1 : 0;
                  const mmStage = rig.unlockArena >= 28 ? ((rig.unlockArena - 28) % 10) + 1 : 0;
                  const unlockTxt = rig.unlockArena === 0 ? 'Starter' : `Mad Max ${mmWorld}.${mmStage}`;
                  return (
                    <TouchableOpacity
                      key={rig.id}
                      activeOpacity={0.85}
                      onPress={() => {
                        if (!unlocked) {
                          showToast(`🔒 Reach ${unlockTxt} (Arena ${rig.unlockArena + 1}) to unlock ${rig.name}!`);
                          return;
                        }
                        onSelectRig?.(rig.id);
                        showToast(`✅ Equipped ${rig.name}!`);
                      }}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        backgroundColor: equipped ? 'rgba(217,119,6,0.28)' : 'rgba(15,23,42,0.88)',
                        borderRadius: 12,
                        borderWidth: 2,
                        borderColor: equipped ? '#FACC15' : unlocked ? '#38BDF8' : '#334155',
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                        gap: 10,
                        opacity: unlocked ? 1 : 0.72,
                      }}
                    >
                      <View style={{ width: 64, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                        {rig.sprite ? (
                          <Image
                            source={rig.sprite}
                            style={{ width: 64, height: 44, transform: [{ scaleX: rig.playerFlip ? -1 : 1 }] }}
                            resizeMode="contain"
                          />
                        ) : (
                          <Image source={HULL_SPRITES.wood} style={{ width: 56, height: 38 }} resizeMode="contain" />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <GameText style={{ color: '#F8FAFC', fontSize: 12, fontWeight: '900' }}>{rig.name}</GameText>
                        <Text style={{ color: '#94A3B8', fontSize: 10, fontWeight: '700' }}>
                          {rig.themeLabel} {rig.hpBonusPct > 0 ? `• +${rig.hpBonusPct}% Armor` : '• Custom Floors'}
                        </Text>
                      </View>
                      <View
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 8,
                          backgroundColor: equipped ? '#EAB308' : unlocked ? '#0284C7' : '#1E293B',
                        }}
                      >
                        <GameText style={{ color: equipped ? '#09090B' : '#F8FAFC', fontSize: 10, fontWeight: '900' }}>
                          {equipped ? 'EQUIPPED' : unlocked ? 'EQUIP' : `🔒 ${unlockTxt}`}
                        </GameText>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : selectedRig !== 'castle' ? (
              (() => {
                const rigDef = getWarRigDef(selectedRig);
                return (
                  <Animated.View style={[styles.verticalStack, { transform: [{ scale: popScale }], alignItems: 'center' }]}>
                    {rigDef.sprite && (
                      <Image
                        source={rigDef.sprite}
                        style={{ width: 250, height: 172, transform: [{ scaleX: rigDef.playerFlip ? -1 : 1 }] }}
                        resizeMode="contain"
                      />
                    )}
                    <TouchableOpacity
                      onPress={() => setTab('rigs')}
                      style={{
                        marginTop: 4,
                        backgroundColor: 'rgba(15,23,42,0.86)',
                        paddingHorizontal: 12,
                        paddingVertical: 4,
                        borderRadius: 10,
                        borderWidth: 1.5,
                        borderColor: '#FACC15',
                      }}
                    >
                      <GameText style={{ color: '#FDE047', fontSize: 10, fontWeight: '900' }}>
                        🚜 {rigDef.name} (+{rigDef.hpBonusPct}% Armor) • Tap to Switch
                      </GameText>
                    </TouchableOpacity>
                  </Animated.View>
                );
              })()
            ) : (
            <Animated.View
              style={[
                styles.verticalStack,
                { transform: [{ scale: popScale }] },
              ]}
            >
              {/* Empty "+ Add Floor" white-bracket slot at the top when < 3 floors */}
              {castle.length < stats.maxBlocks && (
                <TouchableOpacity
                  style={styles.addFloorSlot}
                  onPress={() => {
                    if (tab !== 'building') setTab('building');
                    setBuildTarget({ col: 1, row: castle.length });
                  }}
                  activeOpacity={0.82}
                >
                  <View style={[styles.corner, styles.cTL]} />
                  <View style={[styles.corner, styles.cTR]} />
                  <View style={[styles.corner, styles.cBL]} />
                  <View style={[styles.corner, styles.cBR]} />
                  <Text style={[styles.costText, wood < 50 && { color: '#fca5a5' }]}>
                    + Floor  🪵 50
                  </Text>
                </TouchableOpacity>
              )}

              {/* TOP Roof (matches highest floor's material & opens upgrade on tap!) */}
              {(() => {
                const topFloorCell = [2, 1, 0].map((r) => getCell(1, r) || castle.find((c) => c.row === r)).find(Boolean);
                const topMat: BlockMaterial = topFloorCell?.material ?? 'wood';
                return (
                  <TouchableOpacity
                    onPress={() => topFloorCell && setInspectTarget(topFloorCell)}
                    activeOpacity={0.9}
                    style={{ zIndex: 6 }}
                  >
                    <Image
                      source={TOP_ROOF_SPRITES[topMat]}
                      style={styles.topRoofImg}
                      resizeMode="contain"
                    />
                  </TouchableOpacity>
                );
              })()}

              {/* Stacked Repeatable Floors (highest row at top, row 0 at bottom above hull) */}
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
                      <Text style={styles.hammerIcon}>🔨 Building Floor {r + 1}... {remSec}s</Text>
                      <View style={styles.gemFinishPill}>
                        <Text style={styles.gemFinishText}>💎 {gemCost}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                }

                return (
                  <TouchableOpacity
                    key={`fl_${r}`}
                    style={[
                      styles.floorLayerBtn,
                      tab === 'upgrading' && upgrade && styles.floorUpgradeGlow,
                    ]}
                    onPress={() => setInspectTarget(cell)}
                    activeOpacity={0.85}
                  >
                    <Image
                      source={FLOOR_SPRITES[cell.material]}
                      style={styles.floorImg}
                      resizeMode="stretch"
                    />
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
                                ? `🔒 Reach Arena ${reqArena}`
                                : `↑ ${upgrade.next} 🪙${upgrade.cost}`}
                          </Text>
                        </View>
                      );
                    })()}
                  </TouchableOpacity>
                );
              })}

              {/* HULL + TRACKS at the bottom (matches base floor material: Wood / Stone / Iron!) */}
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

          {/* Right Side: Worker Card + Locked Arena Milestones */}
          <View style={styles.rightCol}>
            <LinearGradient
              colors={['#2A4565', '#10223A']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.workerCard}
            >
              <BuilderIcon size={28} />
              <LinearGradient
                colors={['#F5B72F', '#A85B12']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={styles.workerHammer}
              >
                <HammerIcon size={13} />
                <GameText style={styles.workerLvl}>LVL 1</GameText>
              </LinearGradient>
            </LinearGradient>

            {[
              { label: 'Arena 3', unlocked: stats.level >= 3 },
              { label: 'Arena 8', unlocked: stats.level >= 5 },
              { label: 'Arena 16', unlocked: stats.level >= 7 },
            ].map((ar) => (
              <LinearGradient
                key={ar.label}
                colors={ar.unlocked ? ['#22C55E', '#14532D'] : ['#244F7C', '#10233F']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={[styles.arenaLockCard, ar.unlocked && styles.arenaUnlocked]}
              >
                {ar.unlocked ? (
                  <CheckBadgeIcon size={16} />
                ) : (
                  <WhiteLockIcon size={15} />
                )}
                <GameText style={styles.arenaLockText}>{ar.label}</GameText>
              </LinearGradient>
            ))}
          </View>
        </View>

        {/* Bottom Tabs: Building | Upgrading | Foundations */}
        <View style={styles.bottomTabs}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'building' && styles.tabBtnActive]}
            onPress={() => setTab('building')}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={tab === 'building' ? ['#FFE58A', '#D18B12', '#8A4B0B'] : ['#2C5E83', '#173A5B', '#0D2137']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.tabGradient}
            >
              <GameText style={styles.tabText}>Building</GameText>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, tab === 'upgrading' && styles.tabBtnActive]}
            onPress={() => setTab('upgrading')}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={tab === 'upgrading' ? ['#FFE58A', '#D18B12', '#8A4B0B'] : ['#2C5E83', '#173A5B', '#0D2137']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.tabGradient}
            >
              {hasUpgradable && tab !== 'upgrading' && <View style={styles.redDot} />}
              <GameText style={styles.tabText}>Upgrading</GameText>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, tab === 'foundations' && styles.tabBtnActive]}
            onPress={() => {
              setTab('foundations');
              showToast(`Hull Capacity: ${castleConfig.foundationCapacity} • Weight: ${stats.totalWeight}`);
            }}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={tab === 'foundations' ? ['#FFE58A', '#D18B12', '#8A4B0B'] : ['#2C5E83', '#173A5B', '#0D2137']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.tabGradient}
            >
              <View style={styles.tabInnerRow}>
                <WhiteLockIcon size={13} />
                <GameText style={styles.tabText}>Foundations</GameText>
              </View>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, tab === 'rigs' && styles.tabBtnActive]}
            onPress={() => setTab('rigs')}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={tab === 'rigs' ? ['#FFE58A', '#D18B12', '#8A4B0B'] : ['#2C5E83', '#173A5B', '#0D2137']}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.tabGradient}
            >
              <GameText style={styles.tabText}>🚜 War Rigs</GameText>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Error / Info Toast */}
        {toast && (
          <View style={styles.toastPill} pointerEvents="none">
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        )}

        {/* Build Sheet Modal when tapping an empty slot */}
        <Modal visible={!!buildTarget} transparent animationType="fade" onRequestClose={() => setBuildTarget(null)}>
          <View style={styles.modalBackdrop}>
            <View style={styles.sheetCard}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>
                  Build Block (Slot {buildTarget ? `${buildTarget.col + 1},${buildTarget.row + 1}` : ''})
                </Text>
                <TouchableOpacity onPress={() => setBuildTarget(null)}>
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

                  return (
                    <TouchableOpacity
                      key={def.id}
                      style={[styles.defCard, !canClick && { opacity: 0.48 }]}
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
                      <Text style={styles.defName}>{def.name}</Text>
                      <Text style={styles.defStats}>
                        <Text style={{ color: '#4ade80' }}>+{def.hp} HP</Text> • ⚖️ {def.weight}
                      </Text>
                      <Text style={styles.defTime}>⏱ {def.buildTimeSec}s</Text>
                      <View style={styles.defCostBox}>
                        {wCost > 0 && (
                          <Text style={[styles.defCost, wood < wCost && { color: '#f87171' }]}>🪵{wCost}</Text>
                        )}
                        {cCost > 0 && (
                          <Text style={[styles.defCost, coins < cCost && { color: '#f87171' }]}>🪙{cCost}</Text>
                        )}
                      </View>
                      {tierLocked ? (
                        <Text style={styles.reasonText}>Reach Arena {reqArena}</Text>
                      ) : !allowed ? (
                        <Text style={styles.reasonText}>Wrong row</Text>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Inspect / Upgrade / Remove Modal for a Built Block */}
        <Modal visible={!!inspectTarget} transparent animationType="fade" onRequestClose={() => setInspectTarget(null)}>
          <View style={styles.modalBackdrop}>
            {inspectTarget && (
              <View style={styles.inspectCard}>
                <TouchableOpacity
                  style={styles.inspectCloseBtn}
                  onPress={() => setInspectTarget(null)}
                  activeOpacity={0.85}
                >
                  <Svg width={14} height={14} viewBox="0 0 14 14">
                    <Path
                      d="M2 2L12 12M12 2L2 12"
                      stroke="#FFFFFF"
                      strokeWidth={2.6}
                      strokeLinecap="round"
                    />
                  </Svg>
                </TouchableOpacity>
                <Text style={styles.sheetTitle}>
                  {MAT_LABEL[inspectTarget.material]} BLOCK
                </Text>
                <Text style={styles.inspectSub}>
                  Slot ({inspectTarget.col + 1}, {inspectTarget.row + 1})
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
                          style={[styles.upgBtn, (coins < upg.cost || tierLocked) && { opacity: 0.45 }]}
                          disabled={coins < upg.cost || tierLocked}
                          onPress={() => {
                            onUpgradeCell(inspectTarget.col, inspectTarget.row);
                            setInspectTarget(null);
                          }}
                        >
                          <Text style={styles.upgBtnText}>
                            {tierLocked
                              ? `🔒 Reach Arena ${reqArena} for ${upg.next}`
                              : `⬆️ Upgrade to ${upg.next} (🪙 ${upg.cost})`}
                          </Text>
                        </TouchableOpacity>
                      ) : (
                        <Text style={styles.maxInfoText}>✨ Maximum Tier Reached</Text>
                      )}

                      <TouchableOpacity
                        style={[styles.sellBtn, !remCheck.ok && { opacity: 0.45 }]}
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
    backgroundColor: '#0f172a',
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
    backgroundColor: 'rgba(15, 23, 42, 0.22)',
  },
  container: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resRow: { flexDirection: 'row', gap: 7 },
  resPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
  },
  resPillGold: { borderColor: '#B9872E' },
  resPillWood: { borderColor: '#A56B35' },
  resPillGems: { borderColor: '#4FB4D2' },
  resText: { color: '#ffffff', fontSize: 12, fontWeight: '900' },
  topRightRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  debugToggleBtn: {
    width: 38, height: 38, borderRadius: 11,
    backgroundColor: '#0B1728',
    borderWidth: 1.5, borderBottomWidth: 3.5, borderColor: '#5D7690',
    overflow: 'hidden',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#38BDF8', shadowOpacity: 0.2, shadowRadius: 5,
  },
  debugToggleText: { fontSize: 16 },
  iconButtonFill: {
    flex: 1,
    width: '100%',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  homeBtn: {
    width: 46, height: 38, backgroundColor: '#0B1728',
    borderRadius: 11, borderWidth: 2, borderBottomWidth: 4, borderColor: '#D6A62E',
    overflow: 'hidden',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#FACC15', shadowOpacity: 0.3, shadowRadius: 6,
  },
  homeText: { fontSize: 18 },
  debugBar: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  dbgBtn: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#facc15',
  },
  dbgText: { color: '#fef08a', fontSize: 10, fontWeight: '800' },
  bodyRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  leftPanel: {
    width: 160,
    borderRadius: 16,
    padding: 9,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: '#B9872E',
    gap: 6,
    elevation: 8,
    shadowColor: '#FACC15',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 9,
  },
  levelBanner: {
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 2,
    borderBottomWidth: 3,
    borderColor: '#65BDE8',
  },
  castleTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '900', letterSpacing: 1.1 },
  levelText: { color: '#FCD34D', fontSize: 11, fontWeight: '900' },
  statCard: {
    backgroundColor: 'rgba(7, 18, 35, 0.9)',
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#41627D',
  },
  statTitle: { color: '#F4CB67', fontSize: 8, fontWeight: '900', letterSpacing: 0.7 },
  statValRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  statValue: { color: '#ffffff', fontSize: 12, fontWeight: '900' },
  statDot: { color: '#7DD3FC', fontSize: 11, fontWeight: '900' },
  hintRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 5, marginTop: 1 },
  hintFooter: { flex: 1, color: '#D6E4F0', fontSize: 8.5, fontWeight: '800', lineHeight: 11 },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 14,
  },
  groundShadow: {
    width: 180,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(56, 189, 248, 0.2)',
    marginTop: -10,
    zIndex: -1,
    shadowColor: '#38BDF8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 12,
  },
  verticalStack: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  addFloorSlot: {
    width: 140,
    height: 28,
    backgroundColor: 'rgba(9, 21, 38, 0.86)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.45)',
    zIndex: 10,
  },
  topRoofImg: {
    width: 202,
    height: 84,
    marginBottom: 0,
    transform: [{ translateX: 2 }],
    zIndex: 6,
  },
  floorLayerBtn: {
    width: 230,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: -4,
    transform: [{ translateX: 17 }],
    zIndex: 4,
  },
  floorImg: {
    width: 230,
    height: 42,
  },
  floorScaffolding: {
    width: 210,
    height: 36,
    backgroundColor: 'rgba(120, 53, 15, 0.88)',
    borderWidth: 2,
    borderColor: '#facc15',
    borderRadius: 6,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  floorUpgradeGlow: {
    borderWidth: 1.5,
    borderColor: '#facc15',
    borderRadius: 6,
  },
  floorUpgradeBadge: {
    position: 'absolute',
    backgroundColor: 'rgba(9, 9, 11, 0.88)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  hullTracksImg: {
    width: 220,
    height: 121,
    marginTop: -3,
    zIndex: 2,
  },
  unbuiltSlot: {
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
  },
  woodTintOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(180, 83, 9, 0.22)',
  },
  ironTintOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.28)',
    borderWidth: 1.5,
    borderColor: '#38bdf8',
  },
  woodBlock: {
    backgroundColor: '#b45309',
    borderWidth: 2,
    borderColor: '#451a03',
  },
  woodBeam: {
    position: 'absolute',
    width: '130%',
    height: 6,
    backgroundColor: '#78350f',
    transform: [{ rotate: '-28deg' }],
  },
  woodPlankLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: 'rgba(69,26,3,0.55)',
  },
  stoneBlock: {
    backgroundColor: '#94a3b8',
    borderWidth: 2,
    borderColor: '#1e293b',
  },
  stoneWindow: {
    width: 14,
    height: 18,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    backgroundColor: '#1e293b',
    borderWidth: 2,
    borderColor: '#cbd5e1',
  },
  ironBlock: {
    backgroundColor: '#334155',
    borderWidth: 2.5,
    borderColor: '#09090b',
  },
  ironBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 6,
    backgroundColor: '#64748b',
  },
  ironCore: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#38bdf8',
    borderWidth: 2,
    borderColor: '#09090b',
  },
  roofBlock: {
    backgroundColor: '#2563eb',
    borderWidth: 2,
    borderColor: '#0f172a',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  roofBattlement: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 10,
    backgroundColor: '#94a3b8',
    borderTopWidth: 2,
    borderTopColor: '#0f172a',
  },
  blockLabelMini: {
    position: 'absolute',
    bottom: 2,
    color: '#ffffff',
    fontSize: 7.5,
    fontWeight: '900',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  builtUpgradeRing: {
    borderWidth: 2.5,
    borderColor: '#facc15',
  },
  scaffoldingCell: {
    backgroundColor: 'rgba(120, 53, 15, 0.84)',
    borderWidth: 2,
    borderColor: '#facc15',
  },
  hammerIcon: { color: '#fef08a', fontSize: 11, fontWeight: '900' },
  gemFinishPill: {
    marginTop: 2,
    backgroundColor: '#0284c7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  gemFinishText: { color: '#ffffff', fontSize: 9, fontWeight: '900' },
  tierBadge: {
    backgroundColor: 'rgba(9, 9, 11, 0.85)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
  },
  tierBadgeText: { color: '#fef08a', fontSize: 8.5, fontWeight: '900' },
  corner: { position: 'absolute', width: 10, height: 10, borderColor: '#ffffff' },
  cTL: { top: 0, left: 0, borderTopWidth: 2, borderLeftWidth: 2 },
  cTR: { top: 0, right: 0, borderTopWidth: 2, borderRightWidth: 2 },
  cBL: { bottom: 0, left: 0, borderBottomWidth: 2, borderLeftWidth: 2 },
  cBR: { bottom: 0, right: 0, borderBottomWidth: 2, borderRightWidth: 2 },
  costText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '900',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  lockSmall: { fontSize: 12, opacity: 0.7 },
  rightCol: {
    width: 96,
    alignItems: 'flex-end',
    gap: 8,
  },
  workerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    padding: 5,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#D6A62E',
    elevation: 8,
    shadowColor: '#38BDF8',
    shadowOpacity: 0.3,
    shadowRadius: 7,
  },
  workerEmoji: { fontSize: 22 },
  workerHammer: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#6E3A0E',
    alignItems: 'center',
  },
  workerLvl: { color: '#FFF7D6', fontSize: 8.5, fontWeight: '900' },
  arenaLockCard: {
    width: 86,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#76BCE1',
    alignItems: 'center',
    gap: 2,
    elevation: 5,
    shadowColor: '#38BDF8',
    shadowOpacity: 0.28,
    shadowRadius: 6,
  },
  arenaUnlocked: {
    borderColor: '#86EFAC',
  },
  arenaLockIcon: { fontSize: 13 },
  arenaLockText: { color: '#ffffff', fontSize: 10, fontWeight: '900', marginTop: 1 },
  bottomTabs: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 17,
    backgroundColor: 'rgba(7, 17, 31, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(125, 211, 252, 0.45)',
    shadowColor: '#38BDF8',
    shadowOpacity: 0.18,
    shadowRadius: 8,
  },
  tabBtn: {
    minWidth: 122,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: '#45647C',
    overflow: 'visible',
    elevation: 6,
  },
  tabBtnActive: {
    borderColor: '#FCD34D',
    shadowColor: '#FACC15',
    shadowOpacity: 0.38,
    shadowRadius: 7,
  },
  tabGradient: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabInnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabText: {
    color: '#ffffff',
    fontSize: 13.5,
    fontWeight: '900',
    letterSpacing: 0.5,
    textShadowColor: 'rgba(0, 0, 0, 0.65)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  redDot: {
    position: 'absolute',
    top: -5, right: -5,
    width: 12, height: 12, borderRadius: 6,
    backgroundColor: '#ef4444',
    borderWidth: 1.5, borderColor: '#09090b',
  },
  toastPill: {
    position: 'absolute',
    top: 52,
    alignSelf: 'center',
    backgroundColor: 'rgba(9, 9, 11, 0.9)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#facc15',
  },
  toastText: { color: '#fef08a', fontSize: 12, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheetCard: {
    width: '90%',
    maxWidth: 520,
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 16,
    borderWidth: 2.5,
    borderColor: '#38bdf8',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sheetTitle: { color: '#ffffff', fontSize: 16, fontWeight: '900' },
  closeX: { color: '#cbd5e1', fontSize: 18, fontWeight: '900' },
  sheetList: { gap: 10 },
  defCard: {
    width: 112,
    backgroundColor: '#1e293b',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#475569',
    gap: 3,
  },
  defIcon: { fontSize: 24 },
  defName: { color: '#ffffff', fontSize: 11, fontWeight: '900', textAlign: 'center' },
  defStats: { color: '#cbd5e1', fontSize: 9.5, fontWeight: '700' },
  defTime: { color: '#93c5fd', fontSize: 9.5, fontWeight: '700' },
  defCostBox: { flexDirection: 'row', gap: 6, marginTop: 3 },
  defCost: { color: '#fde047', fontSize: 11, fontWeight: '900' },
  reasonText: { color: '#f87171', fontSize: 9, fontWeight: '800' },
  inspectCard: {
    width: 310,
    backgroundColor: '#1E2532',
    borderRadius: 18,
    padding: 18,
    paddingTop: 22,
    alignItems: 'center',
    borderWidth: 2.5,
    borderBottomWidth: 6,
    borderColor: '#09090B',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.55,
    shadowRadius: 10,
  },
  inspectCloseBtn: {
    position: 'absolute',
    top: -10,
    right: -10,
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#EF4444',
    borderWidth: 2.5,
    borderBottomWidth: 4,
    borderColor: '#09090B',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  inspectSub: { color: '#94a3b8', fontSize: 12, fontWeight: '700', marginBottom: 14 },
  inspectActions: { width: '100%', gap: 10, alignItems: 'center' },
  upgBtn: {
    width: '100%',
    backgroundColor: '#16a34a',
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#09090B',
    alignItems: 'center',
  },
  upgBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
  maxInfoText: { color: '#4ade80', fontSize: 13, fontWeight: '900' },
  sellBtn: {
    width: '100%',
    backgroundColor: '#991b1b',
    paddingVertical: 10,
    borderRadius: 11,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#09090B',
    alignItems: 'center',
  },
  sellBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
} as const;
