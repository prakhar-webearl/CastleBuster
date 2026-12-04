import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import castleAnchors from '../features/castle/castleAnchors.json';
import { buildLayout, getSlotPosition } from '../features/castle/buildLayout';
import castleConfig from '../features/castle/castleConfig.json';
import { canBuildSlot, canRemoveBlock, computeCastleStats } from '../features/castle/castleRules';
import { ArenaPreset, BlockMaterial, CastleCell } from '../types/game';

const HULL_AND_TRACKS_SPRITE = require('../../assets/sprites/hull_and_tracks.webp');
const TOP_ROOF_SPRITE = require('../../assets/sprites/castle_layers/top_roof.webp');

const ARENA_BACKGROUNDS: Record<ArenaPreset['theme'], any> = {
  jungle: require('../../assets/backgrounds/bg_jungle.webp'),
  desert: require('../../assets/backgrounds/bg_desert.webp'),
  snow: require('../../assets/backgrounds/bg_snow.webp'),
  crystal: require('../../assets/backgrounds/bg_crystal.webp'),
  lava: require('../../assets/backgrounds/bg_lava.webp'),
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
  onBuildBlock: (col: number, row: number, defId: string) => void;
  onFinishWithGems: (col: number, row: number, gemCost: number) => void;
  onRemoveCell: (col: number, row: number) => void;
  onUpgradeCell: (col: number, row: number) => void;
  onDebugAction: (action: 'add_res' | 'finish_all' | 'max_castle' | 'reset_castle') => void;
  onBack: () => void;
}

type BuilderTab = 'building' | 'upgrading' | 'foundations';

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

export const CastleBuilder: React.FC<CastleBuilderProps> = ({
  coins,
  wood,
  gems,
  arenaTheme = 'jungle',
  arenaIndex = 1,
  castle,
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
      <View style={styles.bgScrim} pointerEvents="none" />

      <View style={styles.container}>

        {/* Top Resource Bar (Coins, Wood, Gems) + Debug + Home */}
        <View style={styles.topBar}>
          <View style={styles.resRow}>
            <View style={styles.resPill}>
              <Text style={styles.resText}>🪙 {coins}</Text>
            </View>
            <View style={styles.resPill}>
              <Text style={styles.resText}>🪵 {wood}</Text>
            </View>
            <View style={styles.resPill}>
              <Text style={[styles.resText, { color: '#38bdf8' }]}>💎 {gems}</Text>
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
            <TouchableOpacity style={styles.homeBtn} onPress={onBack} activeOpacity={0.85}>
              <Svg width={20} height={20} viewBox="0 0 24 24">
                <Path
                  d="M3 10.5L12 3L21 10.5V20C21 20.55 20.55 21 20 21H15V15H9V21H4C3.45 21 3 20.55 3 20V10.5Z"
                  fill="#FFFFFF"
                />
              </Svg>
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
          {/* Left Info Panel */}
          <View style={styles.leftPanel}>
            <View style={styles.levelBanner}>
              <Text style={styles.castleTitle}>CASTLE</Text>
              <Text style={styles.levelText}>Level {stats.level}</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statTitle}>MAX BLOCKS</Text>
              <Text style={styles.statValue}>🏰 {stats.builtCount} / {stats.maxBlocks}</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statTitle}>MAX TIER</Text>
              <Text style={styles.statValue}>🧱 {stats.maxTierLabel}</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statTitle}>ARMOR • SPEED</Text>
              <Text style={styles.statValue}>
                🛡️ {stats.totalHp} • ⚡{Math.round(stats.speedMultiplier * 100)}%
              </Text>
            </View>

            <Text style={styles.hintFooter}>ℹ️ Upgrade blocks to raise Castle Level & Capacity!</Text>
          </View>

          {/* Center Vertical Modular Stack: [TOP] -> [FLOOR N] -> ... -> [FLOOR 1] -> [HULL + TRACKS] */}
          <View style={styles.centerStage}>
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

              {/* TOP Roof (always sits on top of the highest floor!) */}
              <Image
                source={TOP_ROOF_SPRITE}
                style={styles.topRoofImg}
                resizeMode="contain"
                pointerEvents="none"
              />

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

              {/* HULL + TRACKS at the bottom */}
              <Image
                source={HULL_AND_TRACKS_SPRITE}
                style={styles.hullTracksImg}
                resizeMode="contain"
                pointerEvents="none"
              />
            </Animated.View>
          </View>

          {/* Right Side: Worker Card + Locked Arena Milestones */}
          <View style={styles.rightCol}>
            <View style={styles.workerCard}>
              <Text style={styles.workerEmoji}>👷</Text>
              <View style={styles.workerHammer}>
                <Text style={{ fontSize: 12 }}>🔨</Text>
                <Text style={styles.workerLvl}>LVL 1</Text>
              </View>
            </View>

            {[
              { label: 'Arena 3', unlocked: stats.level >= 3 },
              { label: 'Arena 8', unlocked: stats.level >= 5 },
              { label: 'Arena 16', unlocked: stats.level >= 7 },
            ].map((ar) => (
              <View key={ar.label} style={[styles.arenaLockCard, ar.unlocked && styles.arenaUnlocked]}>
                <Text style={styles.arenaLockIcon}>{ar.unlocked ? '✅' : '🔒'}</Text>
                <Text style={styles.arenaLockText}>{ar.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Bottom Tabs: Building | Upgrading | Foundations */}
        <View style={styles.bottomTabs}>
          <TouchableOpacity
            style={[styles.tabBtn, tab === 'building' ? styles.tabActiveYellow : styles.tabBlue]}
            onPress={() => setTab('building')}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, tab === 'building' && { color: '#09090b' }]}>
              Building
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, tab === 'upgrading' ? styles.tabActiveYellow : styles.tabBlue]}
            onPress={() => setTab('upgrading')}
            activeOpacity={0.85}
          >
            {hasUpgradable && tab !== 'upgrading' && <View style={styles.redDot} />}
            <Text style={[styles.tabText, tab === 'upgrading' && { color: '#09090b' }]}>
              Upgrading
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, tab === 'foundations' ? styles.tabActiveYellow : styles.tabDark]}
            onPress={() => {
              setTab('foundations');
              showToast(`Hull Capacity: ${castleConfig.foundationCapacity} • Weight: ${stats.totalWeight}`);
            }}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, tab === 'foundations' && { color: '#09090b' }]}>
              🔒 Foundations
            </Text>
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

                      <TouchableOpacity style={styles.cancelLink} onPress={() => setInspectTarget(null)}>
                        <Text style={styles.cancelLinkText}>Close</Text>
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
  resRow: { flexDirection: 'row', gap: 8 },
  resPill: {
    backgroundColor: '#09090b',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#334155',
  },
  resText: { color: '#ffffff', fontSize: 12, fontWeight: '900' },
  topRightRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  debugToggleBtn: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(15,23,42,0.8)',
    borderWidth: 1.5, borderColor: '#64748b',
    justifyContent: 'center', alignItems: 'center',
  },
  debugToggleText: { fontSize: 16 },
  homeBtn: {
    width: 48, height: 38, backgroundColor: '#1E2532',
    borderRadius: 11, borderWidth: 2.5, borderBottomWidth: 5, borderColor: '#09090B',
    justifyContent: 'center', alignItems: 'center',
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
    width: 152,
    backgroundColor: 'rgba(15, 23, 42, 0.86)',
    borderRadius: 14,
    padding: 9,
    borderWidth: 2,
    borderColor: '#09090b',
    gap: 6,
  },
  levelBanner: {
    backgroundColor: '#09090b',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  castleTitle: { color: '#ffffff', fontSize: 16, fontWeight: '900' },
  levelText: { color: '#facc15', fontSize: 11, fontWeight: '900' },
  statCard: {
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statTitle: { color: '#94a3b8', fontSize: 8, fontWeight: '800' },
  statValue: { color: '#ffffff', fontSize: 11, fontWeight: '900', marginTop: 1 },
  hintFooter: { color: '#cbd5e1', fontSize: 8.5, fontWeight: '700', lineHeight: 11 },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verticalStack: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  addFloorSlot: {
    width: 140,
    height: 28,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    borderRadius: 6,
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
  cTL: { top: 0, left: 0, borderTopWidth: 2.5, borderLeftWidth: 2.5 },
  cTR: { top: 0, right: 0, borderTopWidth: 2.5, borderRightWidth: 2.5 },
  cBL: { bottom: 0, left: 0, borderBottomWidth: 2.5, borderLeftWidth: 2.5 },
  cBR: { bottom: 0, right: 0, borderBottomWidth: 2.5, borderRightWidth: 2.5 },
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
    width: 90,
    alignItems: 'flex-end',
    gap: 8,
  },
  workerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f8fafc',
    padding: 5,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#09090b',
  },
  workerEmoji: { fontSize: 22 },
  workerHammer: {
    backgroundColor: '#ea580c',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    alignItems: 'center',
  },
  workerLvl: { color: '#ffffff', fontSize: 8, fontWeight: '900' },
  arenaLockCard: {
    width: 82,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
  },
  arenaUnlocked: {
    backgroundColor: 'rgba(21, 128, 61, 0.85)',
    borderColor: '#4ade80',
  },
  arenaLockIcon: { fontSize: 13 },
  arenaLockText: { color: '#ffffff', fontSize: 9.5, fontWeight: '800', marginTop: 1 },
  bottomTabs: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  tabBtn: {
    minWidth: 116,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 2.5,
    borderColor: '#09090b',
    alignItems: 'center',
  },
  tabActiveYellow: { backgroundColor: '#facc15' },
  tabBlue: { backgroundColor: '#0369a1' },
  tabDark: { backgroundColor: '#1e293b' },
  tabText: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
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
    width: 300,
    backgroundColor: '#0f172a',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    borderWidth: 2.5,
    borderColor: '#facc15',
  },
  inspectSub: { color: '#94a3b8', fontSize: 12, fontWeight: '700', marginBottom: 14 },
  inspectActions: { width: '100%', gap: 10, alignItems: 'center' },
  upgBtn: {
    width: '100%',
    backgroundColor: '#16a34a',
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  upgBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
  maxInfoText: { color: '#4ade80', fontSize: 13, fontWeight: '900' },
  sellBtn: {
    width: '100%',
    backgroundColor: '#991b1b',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  sellBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },
  cancelLink: { paddingVertical: 4 },
  cancelLinkText: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
} as const;
