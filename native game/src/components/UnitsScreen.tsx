import React, { useMemo, useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import unitsConfig from '../features/units/unitsConfig.json';
import {
  canUpgradeUnit,
  getSlotUnlockState,
  getUnitStatsForLevel,
  getUpgradeCost,
  OwnedUnit,
} from '../features/units/unitsRules';
import { AmmoType, ArenaPreset } from '../types/game';
import { GameText } from './GameText';

const ARENA_BACKGROUNDS: Record<ArenaPreset['theme'], any> = {
  jungle: require('../../assets/backgrounds/bg_jungle.webp'),
  desert: require('../../assets/backgrounds/bg_desert.webp'),
  snow: require('../../assets/backgrounds/bg_snow.webp'),
  crystal: require('../../assets/backgrounds/bg_crystal.webp'),
  lava: require('../../assets/backgrounds/bg_lava.webp'),
};

const CREW_PORTRAITS: Record<AmmoType, any> = {
  iron_ball: require('../../assets/sprites/crew_iron_ball.webp'),
  goblin_bomber: require('../../assets/sprites/crew_goblin_bomber.webp'),
  archer: require('../../assets/sprites/crew_archer.webp'),
  wizard: require('../../assets/sprites/crew_wizard.webp'),
};

const BG_JUNGLE = require('../../assets/backgrounds/bg_jungle.webp');
const HULL_AND_TRACKS_SPRITE = require('../../assets/sprites/hull_and_tracks.webp');
const TOP_ROOF_SPRITE = require('../../assets/sprites/castle_layers/top_roof.webp');

const WhiteLockIcon: React.FC = () => (
  <Svg width={24} height={28} viewBox="0 0 24 28" style={{ marginBottom: 4 }}>
    <Path
      d="M7 12V8.5C7 5.46 9.24 3 12 3C14.76 3 17 5.46 17 8.5V12"
      stroke="#FFFFFF"
      strokeWidth={3.2}
      strokeLinecap="round"
      fill="none"
    />
    <Rect x={3} y={11} width={18} height={14} rx={4} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth={1.2} />
    <Circle cx={12} cy={17} r={2.2} fill="#101A30" />
    <Path d="M12 18V21.5" stroke="#101A30" strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const HomeSvgIcon: React.FC = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24">
    <Path d="M3 10.5L12 3L21 10.5V20C21 20.55 20.55 21 20 21H15V15H9V21H4C3.45 21 3 20.55 3 20V10.5Z" fill="#F8FAFC" />
  </Svg>
);

interface UnitsScreenProps {
  coins: number;
  castleLevel: number;
  floorsCount?: number;
  arenaIndex: number;
  arenaTheme?: ArenaPreset['theme'];
  ownedUnits: OwnedUnit[];
  equippedIds: (AmmoType | null)[];
  onEquipSlot: (slotIdx: number, unitId: AmmoType | null) => void;
  onUpgradeUnit: (unitId: AmmoType) => void;
  onOpenCastle: () => void;
  onBack: () => void;
}

export const UnitsScreen: React.FC<UnitsScreenProps> = ({
  coins,
  castleLevel,
  floorsCount = 1,
  arenaIndex,
  arenaTheme = 'jungle',
  ownedUnits,
  equippedIds,
  onEquipSlot,
  onUpgradeUnit,
  onOpenCastle,
  onBack,
}) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [selectedUnitId, setSelectedUnitId] = useState<AmmoType | null>(null);
  const [pickingSlotIdx, setPickingSlotIdx] = useState<number | null>(null);

  const equippedList = equippedIds.filter((id): id is AmmoType => id !== null);
  const selectedOwned = selectedUnitId ? ownedUnits.find((u) => u.defId === selectedUnitId) : null;

  return (
    <View style={styles.root}>
      {/* Left 38%: Real Boat + Castle Cutaway Interior Preview */}
      <View style={styles.leftPreview}>
        <Image source={ARENA_BACKGROUNDS[arenaTheme] || BG_JUNGLE} style={styles.leftBg} resizeMode="cover" blurRadius={4} />
        <View style={styles.realBoatWrap}>
          {/* Real Blue Spires & Battlements at Top */}
          <Image source={TOP_ROOF_SPRITE} style={styles.realTopRoof} resizeMode="contain" />

          {/* Dark Cutaway Brick Interior: exact 2 shelves per built floor */}
          <View style={[styles.brickInterior, { height: Math.max(1, Math.min(3, floorsCount)) * 52 + 16 }]}>
            {Array.from({ length: Math.max(1, Math.min(3, floorsCount)) }).map((_, shelfRow) => (
              <View key={shelfRow} style={styles.shelfRow}>
                {[0, 1].map((shelfCol) => {
                  const unitIdx = shelfRow * 2 + shelfCol;
                  const unitId = equippedList[unitIdx];
                  return (
                    <View key={shelfCol} style={styles.shelfSpot}>
                      {unitId && (
                        <Image
                          source={CREW_PORTRAITS[unitId]}
                          style={styles.cutawayUnitImg}
                          resizeMode="contain"
                        />
                      )}
                      <View style={styles.woodShelf} />
                      <View style={styles.shelfGear} />
                    </View>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Real Wooden Boat Hull + Cannons + Tank Treads */}
          <Image source={HULL_AND_TRACKS_SPRITE} style={styles.realHullTracks} resizeMode="contain" />
        </View>
      </View>

      {/* Right 62%: Equipped Grid, Premium, Hero & Collection */}
      <LinearGradient colors={['#1E3158', '#152342', '#0E172E']} style={styles.rightPanel}>
        <View style={styles.headerRow}>
          <GameText style={styles.sectionTitle}>Equipped</GameText>
          <View style={styles.headerRight}>
            <View style={styles.coinPill}>
              <GameText style={styles.coinText}>🪙 {coins}</GameText>
            </View>
            <TouchableOpacity style={styles.homeBtn} onPress={onBack} activeOpacity={0.85}>
              <HomeSvgIcon />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
          {/* 6 Equipped Slots (3 per row) */}
          <View style={styles.grid8}>
            {Array.from({ length: 6 }).map((_, idx) => {
              const unlock = getSlotUnlockState(idx, castleLevel, arenaIndex);
              const unitId = equippedIds[idx];
              const owned = unitId ? ownedUnits.find((u) => u.defId === unitId) : null;

              if (unlock.status !== 'open') {
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.lockedSlot, styles.slot3]}
                    onPress={() => {
                      if (unlock.status === 'lockedByCastle') onOpenCastle();
                    }}
                    activeOpacity={unlock.status === 'lockedByCastle' ? 0.8 : 1}
                  >
                    <WhiteLockIcon />
                    <GameText style={styles.lockReason}>{unlock.reason}</GameText>
                  </TouchableOpacity>
                );
              }

              if (!owned) {
                return (
                  <TouchableOpacity
                    key={idx}
                    style={[styles.emptySlot, styles.slot3]}
                    onPress={() => setPickingSlotIdx(idx)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.plusText}>+</Text>
                    <Text style={styles.emptySub}>Equip</Text>
                  </TouchableOpacity>
                );
              }

              const cost = getUpgradeCost(owned.level);
              const upgradable = canUpgradeUnit(owned, coins);
              const pct = Math.min(100, (owned.cards / cost.cards) * 100);

              return (
                <TouchableOpacity
                  key={idx}
                  style={[styles.unitCard, styles.slot3]}
                  onPress={() => setSelectedUnitId(owned.defId)}
                  activeOpacity={0.85}
                >
                  <View style={styles.checkerBg} pointerEvents="none">
                    {[0, 1, 2, 3].map((c) => (
                      <View
                        key={c}
                        style={{
                          width: '50%',
                          height: '50%',
                          backgroundColor: c === 0 || c === 3 ? '#22c55e' : '#4ade80',
                        }}
                      />
                    ))}
                  </View>
                  <Image
                    source={CREW_PORTRAITS[owned.defId]}
                    style={styles.cardPortrait}
                    resizeMode="contain"
                  />
                  <GameText style={styles.lvlBadge}>LVL {owned.level}</GameText>

                  <View style={styles.cardBarTrack}>
                    <View
                      style={[
                        styles.cardBarFill,
                        { width: `${pct}%`, backgroundColor: upgradable ? '#22c55e' : '#facc15' },
                      ]}
                    />
                    <GameText style={styles.cardBarText}>
                      {owned.cards}/{cost.cards}
                    </GameText>
                  </View>

                  {upgradable && (
                    <View style={styles.upArrow}>
                      <Text style={styles.upArrowText}>⬆</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Premium Slots */}
          <GameText style={[styles.sectionTitle, { color: '#facc15', marginTop: 12 }]}>Premium</GameText>
          <View style={styles.premiumRow}>
            {[0, 1, 2, 3].map((p) => (
              <LinearGradient
                key={p}
                colors={['#CBD5E1', '#94A3B8', '#64748B']}
                style={styles.premiumSlot}
              >
                <GameText style={styles.premiumText}>PREMIUM</GameText>
              </LinearGradient>
            ))}
          </View>

          <View style={styles.sectionDivider} />

          {/* Commander Hero + Locked Heroes (matching reference bottom strip) */}
          <View style={styles.heroRow}>
            <LinearGradient colors={['#DCFCE7', '#86EFAC', '#4ADE80']} style={styles.heroCard}>
              <View style={styles.heroInfoDot}>
                <Text style={styles.heroInfoText}>i</Text>
              </View>
              <Image source={CREW_PORTRAITS.goblin_bomber} style={styles.heroImg} resizeMode="contain" />
              <View style={styles.heroRightCol}>
                <LinearGradient colors={['#A855F7', '#7C3AED']} style={styles.heroSwordBadge}>
                  <Text style={{ fontSize: 10 }}>⚔️</Text>
                </LinearGradient>
                <GameText style={styles.heroLvl}>LVL 1</GameText>
              </View>
            </LinearGradient>
            {[4, 10, 21].map((ar) => (
              <View key={ar} style={styles.heroLock}>
                <WhiteLockIcon />
                <GameText style={styles.heroLockText}>Arena {ar}</GameText>
              </View>
            ))}
          </View>

          {/* Collection */}
          <GameText style={[styles.sectionTitle, { marginTop: 12 }]}>Collection</GameText>
          <View style={styles.collectionRow}>
            {ownedUnits.map((u) => {
              const cost = getUpgradeCost(u.level);
              const upgradable = canUpgradeUnit(u, coins);
              const isEq = equippedIds.includes(u.defId);
              return (
                <TouchableOpacity
                  key={u.defId}
                  style={[styles.collCard, isEq && styles.collEquipped]}
                  onPress={() => setSelectedUnitId(u.defId)}
                  activeOpacity={0.85}
                >
                  <Image source={CREW_PORTRAITS[u.defId]} style={styles.collImg} resizeMode="contain" />
                  <GameText style={styles.lvlBadge}>LVL {u.level}</GameText>
                  <GameText style={styles.collCards}>{u.cards}/{cost.cards}</GameText>
                  {upgradable && (
                    <View style={styles.upArrow}>
                      <Text style={styles.upArrowText}>⬆</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </LinearGradient>

      {/* Unit Detail & Upgrade Modal */}
      <Modal
        visible={!!selectedOwned}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedUnitId(null)}
      >
        <View style={styles.modalBackdrop}>
          {selectedOwned && (() => {
            const def = (unitsConfig.units as Record<string, any>)[selectedOwned.defId];
            const st = getUnitStatsForLevel(selectedOwned.defId, selectedOwned.level);
            const nextSt = getUnitStatsForLevel(selectedOwned.defId, selectedOwned.level + 1);
            const cost = getUpgradeCost(selectedOwned.level);
            const upgradable = canUpgradeUnit(selectedOwned, coins);
            const eqIdx = equippedIds.indexOf(selectedOwned.defId);
            const openIdx = equippedIds.findIndex(
              (id, i) => id === null && getSlotUnlockState(i, castleLevel, arenaIndex).status === 'open'
            );

            return (
              <View style={styles.detailCard}>
                <Image source={CREW_PORTRAITS[selectedOwned.defId]} style={styles.detailImg} resizeMode="contain" />
                <Text style={styles.detailName}>{def?.name} (LVL {selectedOwned.level})</Text>
                <Text style={styles.detailStats}>
                  ❤️ HP: {st.hp} → <Text style={{ color: '#4ade80' }}>{nextSt.hp}</Text>   •   ⚔️ DMG: {st.damage} → <Text style={{ color: '#4ade80' }}>{nextSt.damage}</Text>
                </Text>

                <TouchableOpacity
                  style={[styles.upgradeBtn, !upgradable && { opacity: 0.45 }]}
                  disabled={!upgradable}
                  onPress={() => onUpgradeUnit(selectedOwned.defId)}
                >
                  <Text style={styles.upgradeBtnText}>
                    ⬆ Upgrade ({selectedOwned.cards}/{cost.cards} Cards • 🪙 {cost.coins})
                  </Text>
                </TouchableOpacity>

                {eqIdx >= 0 ? (
                  <TouchableOpacity
                    style={[styles.equipBtn, { backgroundColor: '#991b1b' }]}
                    disabled={equippedList.length <= 1}
                    onPress={() => {
                      onEquipSlot(eqIdx, null);
                      setSelectedUnitId(null);
                    }}
                  >
                    <Text style={styles.equipBtnText}>
                      {equippedList.length <= 1 ? 'Keep at least 1 unit' : 'Unequip'}
                    </Text>
                  </TouchableOpacity>
                ) : openIdx >= 0 ? (
                  <TouchableOpacity
                    style={styles.equipBtn}
                    onPress={() => {
                      onEquipSlot(openIdx, selectedOwned.defId);
                      setSelectedUnitId(null);
                    }}
                  >
                    <Text style={styles.equipBtnText}>Equip to Slot {openIdx + 1}</Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity onPress={() => setSelectedUnitId(null)} style={{ marginTop: 6 }}>
                  <Text style={styles.closeText}>Close</Text>
                </TouchableOpacity>
              </View>
            );
          })()}
        </View>
      </Modal>

      {/* Pick Unit for Empty Slot Modal */}
      <Modal
        visible={pickingSlotIdx !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPickingSlotIdx(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.detailCard}>
            <Text style={styles.detailName}>Select Unit to Equip</Text>
            <View style={styles.collectionRow}>
              {ownedUnits.map((u) => {
                const already = equippedIds.includes(u.defId);
                return (
                  <TouchableOpacity
                    key={u.defId}
                    style={[styles.collCard, already && { opacity: 0.4 }]}
                    disabled={already}
                    onPress={() => {
                      if (pickingSlotIdx !== null) {
                        onEquipSlot(pickingSlotIdx, u.defId);
                        setPickingSlotIdx(null);
                      }
                    }}
                  >
                    <Image source={CREW_PORTRAITS[u.defId]} style={styles.collImg} resizeMode="contain" />
                    <Text style={styles.lvlBadge}>LVL {u.level}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TouchableOpacity onPress={() => setPickingSlotIdx(null)} style={{ marginTop: 10 }}>
              <Text style={styles.closeText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const RAW_STYLES = {
  root: { flex: 1, flexDirection: 'row', backgroundColor: '#0f172a' },
  leftPreview: { flex: 0.38, justifyContent: 'flex-end', alignItems: 'center', overflow: 'hidden', paddingBottom: 38 },
  leftBg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  realBoatWrap: { width: 220, alignItems: 'center', justifyContent: 'flex-end', transform: [{ scale: 1.38 }] },
  realTopRoof: { width: 210, height: 68, marginBottom: -4, zIndex: 3 },
  brickInterior: {
    width: 176, backgroundColor: '#141418',
    borderWidth: 9, borderColor: '#050507', paddingHorizontal: 8, paddingVertical: 5,
    justifyContent: 'space-around', zIndex: 2,
  },
  realHullTracks: { width: 224, height: 122, marginTop: -6, zIndex: 4 },
  shelfRow: { flexDirection: 'row', justifyContent: 'space-around' },
  shelfSpot: { width: 68, height: 48, alignItems: 'center', justifyContent: 'flex-end' },
  cutawayUnitImg: { width: 42, height: 42, marginBottom: -3 },
  woodShelf: {
    width: 58, height: 7, backgroundColor: '#b45309',
    borderRadius: 2, borderWidth: 1.5, borderColor: '#09090b',
  },
  shelfGear: {
    width: 12, height: 6, backgroundColor: '#52525b',
    borderBottomLeftRadius: 6, borderBottomRightRadius: 6,
  },
  rightPanel: {
    flex: 0.62, backgroundColor: '#182848', borderLeftWidth: 4, borderLeftColor: '#09090b',
    paddingHorizontal: 14, paddingVertical: 10,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { color: '#ffffff', fontSize: 16 },
  headerRight: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  coinPill: {
    backgroundColor: '#09090b', paddingHorizontal: 12, paddingVertical: 4,
    borderRadius: 12, borderWidth: 2, borderBottomWidth: 4, borderColor: '#334155',
  },
  coinText: { color: '#fde047', fontSize: 12 },
  homeBtn: {
    width: 44, height: 34, backgroundColor: '#1e293b', borderRadius: 10,
    borderWidth: 2.5, borderBottomWidth: 5, borderColor: '#09090b', justifyContent: 'center', alignItems: 'center',
  },
  homeIcon: { fontSize: 16 },
  scrollBody: { paddingBottom: 14, maxWidth: 460 },
  grid8: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slot3: { width: 112 },
  unitCard: {
    width: 112, height: 116, backgroundColor: '#22c55e', borderRadius: 12,
    borderWidth: 3, borderBottomWidth: 6, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center',
    overflow: 'visible',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.5, shadowRadius: 5,
  },
  checkerBg: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: 9, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap',
  },
  cardPortrait: { width: 64, height: 64, marginBottom: 14 },
  lvlBadge: {
    position: 'absolute', top: 4, right: 6, color: '#ffffff', fontSize: 11,
  },
  cardBarTrack: {
    position: 'absolute', bottom: 4, left: 5, right: 5, height: 17, borderRadius: 6,
    backgroundColor: '#0f172a', borderWidth: 1.5, borderColor: '#09090b',
    overflow: 'hidden', justifyContent: 'center', alignItems: 'center',
  },
  cardBarFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  cardBarText: { color: '#ffffff', fontSize: 10 },
  upArrow: {
    position: 'absolute', bottom: -4, left: -6, width: 24, height: 24, borderRadius: 12,
    backgroundColor: '#16a34a', borderWidth: 2, borderColor: '#ffffff',
    justifyContent: 'center', alignItems: 'center',
  },
  upArrowText: { color: '#ffffff', fontSize: 12, fontWeight: '900' },
  emptySlot: {
    width: 112, height: 116, backgroundColor: 'rgba(16,26,48,0.85)', borderRadius: 12,
    borderWidth: 2.5, borderColor: '#4ade80', borderStyle: 'dashed',
    justifyContent: 'center', alignItems: 'center',
  },
  plusText: { color: '#4ade80', fontSize: 28, fontWeight: '900' },
  emptySub: { color: '#86efac', fontSize: 11, fontWeight: '800' },
  lockedSlot: {
    width: 112, height: 116, backgroundColor: '#101A30', borderRadius: 12,
    borderWidth: 2.5, borderBottomWidth: 5, borderColor: '#09090B',
    justifyContent: 'center', alignItems: 'center', padding: 6,
  },
  lockIcon: { fontSize: 20 },
  lockReason: { color: '#E2E8F0', fontSize: 10.5, textAlign: 'center', marginTop: 4 },
  premiumRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  premiumSlot: {
    flex: 1, height: 30, backgroundColor: '#94A3B8', borderRadius: 8,
    borderWidth: 2, borderBottomWidth: 4, borderColor: '#09090B', justifyContent: 'center', alignItems: 'center',
  },
  premiumText: { color: '#FFFFFF', fontSize: 9.5 },
  sectionDivider: { height: 2, backgroundColor: '#09090B', marginVertical: 8, borderRadius: 1 },
  heroRow: { flexDirection: 'row', gap: 6 },
  heroCard: {
    flex: 1.15, height: 50, backgroundColor: '#86EFAC', borderRadius: 10, borderWidth: 2.5, borderBottomWidth: 5,
    borderColor: '#09090B', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
    paddingHorizontal: 4, overflow: 'visible',
  },
  heroInfoDot: {
    position: 'absolute', top: -6, left: -6, width: 16, height: 16, borderRadius: 8,
    backgroundColor: '#E0F2FE', borderWidth: 1.5, borderColor: '#09090B',
    justifyContent: 'center', alignItems: 'center', zIndex: 5,
  },
  heroInfoText: { color: '#09090B', fontSize: 9, fontWeight: '900' },
  heroImg: { width: 34, height: 38 },
  heroRightCol: { alignItems: 'center', gap: 1 },
  heroSwordBadge: {
    width: 22, height: 22, borderRadius: 6, backgroundColor: '#7C3AED',
    borderWidth: 1.5, borderColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center',
  },
  heroLvl: { color: '#FFFFFF', fontSize: 8.5 },
  heroLock: {
    flex: 1, height: 50, backgroundColor: '#101A30', borderRadius: 10,
    borderWidth: 2, borderBottomWidth: 4, borderColor: '#09090B',
    justifyContent: 'center', alignItems: 'center', gap: 2,
  },
  heroLockText: { color: '#E2E8F0', fontSize: 8.5 },
  collectionRow: { flexDirection: 'row', gap: 6, marginTop: 4, flexWrap: 'wrap' },
  collCard: {
    width: 54, height: 54, backgroundColor: '#22c55e', borderRadius: 8,
    borderWidth: 2, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center',
  },
  collEquipped: { borderColor: '#facc15', borderWidth: 2.5 },
  collImg: { width: 38, height: 38 },
  collCards: {
    position: 'absolute', bottom: 2, backgroundColor: 'rgba(15,23,42,0.85)',
    color: '#ffffff', fontSize: 8, fontWeight: '900', paddingHorizontal: 4, borderRadius: 4,
  },
  modalBackdrop: {
    flex: 1, backgroundColor: 'rgba(2,6,23,0.75)', justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  detailCard: {
    width: 320, backgroundColor: '#0f172a', borderRadius: 16, padding: 18,
    alignItems: 'center', borderWidth: 2.5, borderColor: '#4ade80', gap: 8,
  },
  detailImg: { width: 72, height: 72 },
  detailName: { color: '#ffffff', fontSize: 16, fontWeight: '900' },
  detailStats: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
  upgradeBtn: {
    width: '100%', backgroundColor: '#16a34a', paddingVertical: 10, borderRadius: 10, alignItems: 'center',
  },
  upgradeBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '900' },
  equipBtn: {
    width: '100%', backgroundColor: '#0284c7', paddingVertical: 10, borderRadius: 10, alignItems: 'center',
  },
  equipBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '900' },
  closeText: { color: '#94a3b8', fontSize: 12, fontWeight: '800' },
} as const;
