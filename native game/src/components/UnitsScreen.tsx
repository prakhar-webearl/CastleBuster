import React, { useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import unitsConfig from '../features/units/unitsConfig.json';
import {
  canUpgradeUnit,
  getSlotUnlockState,
  getUnitStatsForLevel,
  getUpgradeCost,
  OwnedUnit,
} from '../features/units/unitsRules';
import { AmmoType } from '../types/game';

const CREW_PORTRAITS: Record<AmmoType, any> = {
  iron_ball: require('../../assets/sprites/crew_iron_ball.webp'),
  goblin_bomber: require('../../assets/sprites/crew_goblin_bomber.webp'),
  archer: require('../../assets/sprites/crew_archer.webp'),
  wizard: require('../../assets/sprites/crew_wizard.webp'),
};

const BG_JUNGLE = require('../../assets/backgrounds/bg_jungle.webp');
const HULL_AND_TRACKS_SPRITE = require('../../assets/sprites/hull_and_tracks.webp');
const TOP_ROOF_SPRITE = require('../../assets/sprites/castle_layers/top_roof.webp');

interface UnitsScreenProps {
  coins: number;
  castleLevel: number;
  floorsCount?: number;
  arenaIndex: number;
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
  ownedUnits,
  equippedIds,
  onEquipSlot,
  onUpgradeUnit,
  onOpenCastle,
  onBack,
}) => {
  const [selectedUnitId, setSelectedUnitId] = useState<AmmoType | null>(null);
  const [pickingSlotIdx, setPickingSlotIdx] = useState<number | null>(null);

  const equippedList = equippedIds.filter((id): id is AmmoType => id !== null);
  const selectedOwned = selectedUnitId ? ownedUnits.find((u) => u.defId === selectedUnitId) : null;

  return (
    <View style={styles.root}>
      {/* Left 38%: Real Boat + Castle Cutaway Interior Preview */}
      <View style={styles.leftPreview}>
        <Image source={BG_JUNGLE} style={styles.leftBg} resizeMode="cover" blurRadius={2} />
        <View style={styles.realBoatWrap}>
          {/* Real Blue Spires & Battlements at Top */}
          <Image source={TOP_ROOF_SPRITE} style={styles.realTopRoof} resizeMode="contain" />

          {/* Dark Cutaway Brick Interior: exact 2 shelves per built floor */}
          <View style={[styles.brickInterior, { height: Math.max(1, Math.min(3, floorsCount)) * 48 + 14 }]}>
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
      <View style={styles.rightPanel}>
        <View style={styles.headerRow}>
          <Text style={styles.sectionTitle}>Equipped</Text>
          <View style={styles.headerRight}>
            <View style={styles.coinPill}>
              <Text style={styles.coinText}>🪙 {coins}</Text>
            </View>
            <TouchableOpacity style={styles.homeBtn} onPress={onBack} activeOpacity={0.85}>
              <Text style={styles.homeIcon}>🏠</Text>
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
                    <Text style={styles.lockIcon}>🔒</Text>
                    <Text style={styles.lockReason}>{unlock.reason}</Text>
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
                  <Text style={styles.lvlBadge}>LVL {owned.level}</Text>

                  <View style={styles.cardBarTrack}>
                    <View
                      style={[
                        styles.cardBarFill,
                        { width: `${pct}%`, backgroundColor: upgradable ? '#22c55e' : '#facc15' },
                      ]}
                    />
                    <Text style={styles.cardBarText}>
                      {owned.cards}/{cost.cards}
                    </Text>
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
          <Text style={[styles.sectionTitle, { color: '#facc15', marginTop: 10 }]}>Premium</Text>
          <View style={styles.premiumRow}>
            {[0, 1, 2, 3].map((p) => (
              <View key={p} style={styles.premiumSlot}>
                <Text style={styles.premiumText}>PREMIUM</Text>
              </View>
            ))}
          </View>

          {/* Commander Hero + Locked Heroes */}
          <View style={styles.heroRow}>
            <View style={styles.heroCard}>
              <Image source={CREW_PORTRAITS.goblin_bomber} style={styles.heroImg} resizeMode="contain" />
              <View style={styles.heroBadge}>
                <Text style={styles.heroLvl}>LVL 1</Text>
              </View>
            </View>
            {[4, 10, 21].map((ar) => (
              <View key={ar} style={styles.heroLock}>
                <Text style={styles.lockIcon}>🔒</Text>
                <Text style={styles.heroLockText}>Arena {ar}</Text>
              </View>
            ))}
          </View>

          {/* Collection */}
          <Text style={[styles.sectionTitle, { marginTop: 10 }]}>Collection</Text>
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
                  <Text style={styles.lvlBadge}>LVL {u.level}</Text>
                  <Text style={styles.collCards}>{u.cards}/{cost.cards}</Text>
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
      </View>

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

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row', backgroundColor: '#0f172a' },
  leftPreview: { flex: 0.38, justifyContent: 'flex-end', alignItems: 'center', overflow: 'hidden', paddingBottom: 10 },
  leftBg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  realBoatWrap: { width: 220, alignItems: 'center', justifyContent: 'flex-end' },
  realTopRoof: { width: 220, height: 66, marginBottom: -4, zIndex: 3 },
  brickInterior: {
    width: 170, backgroundColor: '#1f1f24',
    borderWidth: 8, borderColor: '#09090b', paddingHorizontal: 6, paddingVertical: 4,
    justifyContent: 'space-around', zIndex: 2,
  },
  realHullTracks: { width: 220, height: 120, marginTop: -8, zIndex: 4 },
  shelfRow: { flexDirection: 'row', justifyContent: 'space-around' },
  shelfSpot: { width: 64, height: 46, alignItems: 'center', justifyContent: 'flex-end' },
  cutawayUnitImg: { width: 38, height: 38, marginBottom: -3 },
  woodShelf: {
    width: 56, height: 7, backgroundColor: '#b45309',
    borderRadius: 2, borderWidth: 1.5, borderColor: '#09090b',
  },
  shelfGear: {
    width: 12, height: 6, backgroundColor: '#52525b',
    borderBottomLeftRadius: 6, borderBottomRightRadius: 6,
  },
  rightPanel: {
    flex: 0.62, backgroundColor: '#1e293b', borderLeftWidth: 3, borderLeftColor: '#09090b',
    paddingHorizontal: 12, paddingVertical: 8,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  sectionTitle: { color: '#ffffff', fontSize: 14, fontWeight: '900' },
  headerRight: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  coinPill: {
    backgroundColor: '#09090b', paddingHorizontal: 10, paddingVertical: 3,
    borderRadius: 10, borderWidth: 1.5, borderColor: '#334155',
  },
  coinText: { color: '#fde047', fontSize: 11, fontWeight: '900' },
  homeBtn: {
    width: 36, height: 28, backgroundColor: '#0f172a', borderRadius: 8,
    borderWidth: 1.5, borderColor: '#e2e8f0', justifyContent: 'center', alignItems: 'center',
  },
  homeIcon: { fontSize: 14 },
  scrollBody: { paddingBottom: 8 },
  grid8: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  slot3: { width: '31.5%' },
  unitCard: {
    width: '23%', height: 66, backgroundColor: '#22c55e', borderRadius: 9,
    borderWidth: 2, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center',
    overflow: 'visible',
  },
  checkerBg: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: 7, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap',
  },
  cardPortrait: { width: 44, height: 44, marginBottom: 8 },
  lvlBadge: {
    position: 'absolute', top: 1, right: 4, color: '#ffffff', fontSize: 8.5, fontWeight: '900',
    textShadowColor: '#000', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 2,
  },
  cardBarTrack: {
    position: 'absolute', bottom: 2, left: 3, right: 3, height: 12, borderRadius: 5,
    backgroundColor: '#0f172a', overflow: 'hidden', justifyContent: 'center', alignItems: 'center',
  },
  cardBarFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  cardBarText: { color: '#ffffff', fontSize: 8, fontWeight: '900' },
  upArrow: {
    position: 'absolute', bottom: 0, left: -4, width: 16, height: 16, borderRadius: 8,
    backgroundColor: '#16a34a', borderWidth: 1.5, borderColor: '#ffffff',
    justifyContent: 'center', alignItems: 'center',
  },
  upArrowText: { color: '#ffffff', fontSize: 9, fontWeight: '900' },
  emptySlot: {
    width: '23%', height: 66, backgroundColor: 'rgba(15,23,42,0.7)', borderRadius: 9,
    borderWidth: 2, borderColor: '#4ade80', borderStyle: 'dashed',
    justifyContent: 'center', alignItems: 'center',
  },
  plusText: { color: '#4ade80', fontSize: 20, fontWeight: '900' },
  emptySub: { color: '#86efac', fontSize: 8.5, fontWeight: '800' },
  lockedSlot: {
    width: '23%', height: 66, backgroundColor: '#0f172a', borderRadius: 9,
    justifyContent: 'center', alignItems: 'center', padding: 4,
  },
  lockIcon: { fontSize: 15 },
  lockReason: { color: '#cbd5e1', fontSize: 8, fontWeight: '800', textAlign: 'center', marginTop: 2 },
  premiumRow: { flexDirection: 'row', gap: 6, marginTop: 4 },
  premiumSlot: {
    flex: 1, height: 28, backgroundColor: '#0f172a', borderRadius: 7,
    borderWidth: 1.5, borderColor: '#64748b', justifyContent: 'center', alignItems: 'center',
  },
  premiumText: { color: '#cbd5e1', fontSize: 8.5, fontWeight: '900' },
  heroRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  heroCard: {
    flex: 1, height: 42, backgroundColor: '#22c55e', borderRadius: 8, borderWidth: 2,
    borderColor: '#ffffff', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around',
  },
  heroImg: { width: 34, height: 34 },
  heroBadge: { backgroundColor: '#7e22ce', paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 5 },
  heroLvl: { color: '#ffffff', fontSize: 8, fontWeight: '900' },
  heroLock: {
    flex: 1, height: 42, backgroundColor: '#0f172a', borderRadius: 8,
    justifyContent: 'center', alignItems: 'center',
  },
  heroLockText: { color: '#94a3b8', fontSize: 8, fontWeight: '800' },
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
});
