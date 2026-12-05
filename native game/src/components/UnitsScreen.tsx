import React, { useMemo, useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import unitsConfig from '../features/units/unitsConfig.json';
import {
  ALL_HERO_IDS,
  canBuyHero,
  canUpgradeUnit,
  getHeroUnlockRequirement,
  getSlotUnlockState,
  getUnitStatsForLevel,
  getUpgradeCost,
  OwnedUnit,
} from '../features/units/unitsRules';
import { AmmoType, ArenaPreset, BlockMaterial } from '../types/game';
import { GameText } from './GameText';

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

const CREW_PORTRAITS: Record<AmmoType, any> = {
  iron_ball: require('../../assets/sprites/crew_iron_ball.webp'),
  goblin_bomber: require('../../assets/sprites/crew_goblin_bomber.webp'),
  archer: require('../../assets/sprites/crew_archer.webp'),
  wizard: require('../../assets/sprites/crew_wizard.webp'),
  frost_golem: require('../../assets/sprites/crew_frost_golem.webp'),
  pyro_drake: require('../../assets/sprites/crew_pyro_drake.webp'),
};

const BG_JUNGLE = require('../../assets/backgrounds/bg_jungle.webp');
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
);

interface UnitsScreenProps {
  coins: number;
  castleLevel: number;
  floorsCount?: number;
  topMaterial?: BlockMaterial;
  bottomMaterial?: BlockMaterial;
  arenaIndex: number;
  arenaTheme?: ArenaPreset['theme'];
  ownedUnits: OwnedUnit[];
  equippedIds: (AmmoType | null)[];
  onEquipSlot: (slotIdx: number, unitId: AmmoType | null) => void;
  onBuyUnit: (unitId: AmmoType) => void;
  onUpgradeUnit: (unitId: AmmoType) => void;
  onOpenCastle: () => void;
  onBack: () => void;
}

export const UnitsScreen: React.FC<UnitsScreenProps> = ({
  coins,
  castleLevel,
  floorsCount = 1,
  topMaterial = 'wood',
  bottomMaterial = 'wood',
  arenaIndex,
  arenaTheme = 'jungle',
  ownedUnits,
  equippedIds,
  onEquipSlot,
  onBuyUnit,
  onUpgradeUnit,
  onOpenCastle,
  onBack,
}) => {
  const { s, fs, height } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const compactDetailPane = height <= 360;
  const cardsModalMaxHeight = Math.max(s(220), height - s(40));
  const cardsListMaxHeight = Math.max(s(100), cardsModalMaxHeight - s(72));
  const upgradeModalMaxHeight = Math.max(s(200), height - s(32));
  const [selectedUnitId, setSelectedUnitId] = useState<AmmoType | null>(null);
  const [pickingSlotIdx, setPickingSlotIdx] = useState<number | null>(null);
  const [showCardsModal, setShowCardsModal] = useState<boolean>(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const noticeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = (msg: string) => {
    setNoticeMsg(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNoticeMsg(null), 4000);
  };

  const closeDetailModal = () => {
    setShowUpgradeModal(false);
    setSelectedUnitId(null);
    setNoticeMsg(null);
  };

  const selectUnit = (unitId: AmmoType) => {
    setShowUpgradeModal(false);
    setNoticeMsg(null);
    setSelectedUnitId(unitId);
  };

  const equippedList = equippedIds.filter((id): id is AmmoType => id !== null);
  const selectedOwned = selectedUnitId ? ownedUnits.find((u) => u.defId === selectedUnitId) : null;
  const selectedDef = selectedUnitId
    ? (unitsConfig.units as Record<string, any>)[selectedUnitId]
    : null;
  const selectedStats = selectedUnitId ? getUnitStatsForLevel(selectedUnitId, selectedOwned?.level ?? 1) : null;
  const selectedNextStats = selectedOwned
    ? getUnitStatsForLevel(selectedOwned.defId, selectedOwned.level + 1)
    : null;
  const selectedCost = selectedOwned ? getUpgradeCost(selectedOwned.level) : null;
  const selectedUpgradeAvailable = selectedOwned ? canUpgradeUnit(selectedOwned, coins) : false;
  const selectedMaxLevel = unitsConfig.maxLevel ?? 5;
  const selectedEquipIndex = selectedOwned ? equippedIds.indexOf(selectedOwned.defId) : -1;
  const selectedOpenSlot = selectedOwned
    ? equippedIds.findIndex(
        (id, i) => id === null && getSlotUnlockState(i, castleLevel, arenaIndex).status === 'open'
      )
    : -1;
  const selectedUnlock = selectedUnitId ? getHeroUnlockRequirement(selectedUnitId) : null;
  const selectedCanBuy = selectedUnitId
    ? canBuyHero(selectedUnitId, ownedUnits, coins, arenaIndex)
    : false;

  return (
    <View style={styles.root}>
      {/* Left 38%: Real Boat + Castle Cutaway Interior Preview */}
      <View style={[styles.leftPreview, selectedUnitId && styles.leftDetailMode]}>
        <Image source={ARENA_BACKGROUNDS[arenaTheme] || BG_JUNGLE} style={styles.leftBg} resizeMode="cover" blurRadius={4} />
        <LinearGradient
          colors={['rgba(5, 12, 27, 0.08)', 'rgba(5, 12, 27, 0.34)', 'rgba(5, 12, 27, 0.14)']}
          locations={[0, 0.58, 1]}
          style={styles.leftScrim}
          pointerEvents="none"
        />
        {selectedUnitId && selectedDef && selectedStats ? (
          <>
          <ScrollView
            style={styles.detailPane}
            contentContainerStyle={[
              styles.detailPaneContent,
              compactDetailPane && styles.detailPaneCompact,
              noticeMsg && styles.detailPaneNoticeContent,
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.detailHeader}>
              <View style={styles.detailEyebrow}>
                <GameText style={styles.detailEyebrowText}>HERO INTEL</GameText>
              </View>
              <TouchableOpacity
                style={styles.detailPaneCloseBtn}
                onPress={closeDetailModal}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Close hero details"
              >
                <GameText style={styles.detailCloseIcon}>✕</GameText>
              </TouchableOpacity>
            </View>

            <View style={[styles.detailHeroBlock, compactDetailPane && styles.detailHeroBlockCompact]}>
              <View style={[styles.detailPortraitFrame, compactDetailPane && styles.detailPortraitCompact]}>
                <Image
                  source={CREW_PORTRAITS[selectedUnitId]}
                  style={[styles.detailImg, compactDetailPane && styles.detailImgCompact]}
                  resizeMode="contain"
                />
              </View>
              <GameText style={styles.detailName} numberOfLines={2}>
                {selectedDef.name}
              </GameText>
              <GameText style={styles.detailSubtitle}>
                {selectedOwned
                  ? `${String(selectedDef.rarity ?? 'HERO').toUpperCase()} • LEVEL ${selectedOwned.level}`
                  : `${String(selectedDef.rarity ?? 'HERO').toUpperCase()} • LOCKED`}
              </GameText>
            </View>

            {selectedOwned && selectedNextStats && selectedCost ? (
              <>
                <View style={[styles.detailStatsGrid, compactDetailPane && styles.detailStatsGridCompact]}>
                  <View style={styles.statTile}>
                    <GameText style={styles.statLabel}>❤️ HEALTH</GameText>
                    <GameText style={styles.statValue}>
                      {selectedStats.hp}
                      {selectedOwned.level < selectedMaxLevel && (
                        <Text style={styles.statIncrease}> +{selectedNextStats.hp - selectedStats.hp}</Text>
                      )}
                    </GameText>
                  </View>
                  <View style={[styles.statTile, compactDetailPane && styles.statTileCompact]}>
                    <GameText style={styles.statLabel}>⚔️ DAMAGE</GameText>
                    <GameText style={styles.statValue}>
                      {selectedStats.damage}
                      {selectedOwned.level < selectedMaxLevel && (
                        <Text style={styles.statIncrease}> +{selectedNextStats.damage - selectedStats.damage}</Text>
                      )}
                    </GameText>
                  </View>
                </View>
                <View style={[styles.detailCardProgress, compactDetailPane && styles.detailCardProgressCompact]}>
                  <GameText style={styles.detailProgressText}>🃏 CARDS</GameText>
                  <GameText style={styles.detailProgressValue}>
                    {selectedOwned.cards} / {selectedCost.cards}
                  </GameText>
                </View>
                <GameText style={styles.detailCoins}>🪙 COINS: {coins}</GameText>

                <TouchableOpacity
                  style={[
                    styles.upgradeBtn,
                    styles.detailAction,
                    compactDetailPane && styles.detailActionCompact,
                    !selectedUpgradeAvailable && { opacity: 0.68 },
                  ]}
                  activeOpacity={0.85}
                  onPress={() => {
                    if (selectedUpgradeAvailable) {
                      setNoticeMsg(null);
                      setShowUpgradeModal(true);
                    } else if (selectedOwned.level >= selectedMaxLevel) {
                      showNotice('✨ Already at Max Level!');
                    } else {
                      const needCards = Math.max(0, selectedCost.cards - selectedOwned.cards);
                      const needCoins = Math.max(0, selectedCost.coins - coins);
                      if (needCards > 0 && needCoins > 0) {
                        showNotice(`Need ${needCards} more Card${needCards > 1 ? 's' : ''} & 🪙 ${needCoins} more Coins!`);
                      } else if (needCards > 0) {
                        showNotice(`Need ${needCards} more Card${needCards > 1 ? 's' : ''} — win battles or Trophy Road!`);
                      } else {
                        showNotice(`🪙 Need ${needCoins} more Coins to upgrade!`);
                      }
                    }
                  }}
                >
                  <GameText style={styles.upgradeBtnText}>
                    {selectedOwned.level >= selectedMaxLevel
                      ? '✨ MAX LEVEL'
                      : `⬆ UPGRADE • ${selectedCost.cards} CARDS • 🪙 ${selectedCost.coins}`}
                  </GameText>
                </TouchableOpacity>

                {selectedEquipIndex >= 0 ? (
                  <>
                    <View style={styles.positionPicker}>
                      <GameText style={styles.positionPickerTitle}>MOVE / SWAP POSITION</GameText>
                      <View style={styles.positionPickerGrid}>
                        {equippedIds.map((targetId, targetIdx) => {
                          const targetSlot = getSlotUnlockState(targetIdx, castleLevel, arenaIndex);
                          if (targetSlot.status !== 'open' || targetIdx === selectedEquipIndex) return null;
                          const targetHero = targetId
                            ? (unitsConfig.units as Record<string, any>)[targetId]
                            : null;
                          const isSwap = targetId !== null;
                          return (
                            <TouchableOpacity
                              key={targetIdx}
                              style={[styles.positionSlotBtn, isSwap && styles.positionSwapBtn]}
                              activeOpacity={0.82}
                              accessibilityRole="button"
                              accessibilityLabel={
                                isSwap
                                  ? `Swap ${selectedDef.name} with ${targetHero?.name ?? 'hero'} in slot ${targetIdx + 1}`
                                  : `Move ${selectedDef.name} to empty slot ${targetIdx + 1}`
                              }
                              onPress={() => {
                                onEquipSlot(targetIdx, selectedOwned.defId);
                                onEquipSlot(selectedEquipIndex, targetId);
                                showNotice(
                                  isSwap
                                    ? `Swapped positions with ${targetHero?.name ?? 'hero'}`
                                    : `Moved to Slot ${targetIdx + 1}`
                                );
                              }}
                            >
                              <GameText style={styles.positionSlotNumber}>SLOT {targetIdx + 1}</GameText>
                              <GameText style={styles.positionSlotName} numberOfLines={1}>
                                {targetHero?.name ?? 'EMPTY'}
                              </GameText>
                              <GameText style={styles.positionSlotAction}>
                                {isSwap ? 'SWAP' : 'MOVE'}
                              </GameText>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.equipBtn,
                        styles.detailAction,
                        compactDetailPane && styles.detailActionCompact,
                        styles.unequipAction,
                        equippedList.length <= 1 && { opacity: 0.58 },
                      ]}
                      disabled={equippedList.length <= 1}
                      onPress={() => onEquipSlot(selectedEquipIndex, null)}
                    >
                      <GameText style={styles.equipBtnText}>
                        {equippedList.length <= 1 ? 'KEEP AT LEAST 1 UNIT' : 'UNEQUIP HERO'}
                      </GameText>
                    </TouchableOpacity>
                  </>
                ) : selectedOpenSlot >= 0 ? (
                  <TouchableOpacity
                    style={[
                      styles.equipBtn,
                      styles.detailAction,
                      compactDetailPane && styles.detailActionCompact,
                    ]}
                    onPress={() => onEquipSlot(selectedOpenSlot, selectedOwned.defId)}
                  >
                    <GameText style={styles.equipBtnText}>EQUIP TO SLOT {selectedOpenSlot + 1}</GameText>
                  </TouchableOpacity>
                ) : null}
              </>
            ) : selectedUnlock ? (
              <>
                <View style={[styles.detailStatsGrid, compactDetailPane && styles.detailStatsGridCompact]}>
                  <View style={[styles.statTile, compactDetailPane && styles.statTileCompact]}>
                    <GameText style={styles.statLabel}>❤️ HEALTH</GameText>
                    <GameText style={styles.statValue}>{selectedStats.hp}</GameText>
                  </View>
                  <View style={[styles.statTile, compactDetailPane && styles.statTileCompact]}>
                    <GameText style={styles.statLabel}>⚔️ DAMAGE</GameText>
                    <GameText style={styles.statValue}>{selectedStats.damage}</GameText>
                  </View>
                </View>
                <View style={[styles.detailCardProgress, compactDetailPane && styles.detailCardProgressCompact]}>
                  <GameText style={styles.detailProgressText}>🔒 UNLOCK</GameText>
                  <GameText style={styles.detailProgressValue}>
                    {arenaIndex < selectedUnlock.unlockArena
                      ? `ARENA ${selectedUnlock.unlockArena + 1}`
                      : `🪙 ${selectedUnlock.unlockCoins}`}
                  </GameText>
                </View>
                <TouchableOpacity
                  style={[
                    styles.upgradeBtn,
                    styles.detailAction,
                    compactDetailPane && styles.detailActionCompact,
                    !selectedCanBuy && { opacity: 0.56 },
                  ]}
                  activeOpacity={0.85}
                  onPress={() => {
                    if (selectedCanBuy) {
                      setNoticeMsg(null);
                      onBuyUnit(selectedUnitId);
                    } else if (arenaIndex < selectedUnlock.unlockArena) {
                      showNotice(`🔒 Reach Arena ${selectedUnlock.unlockArena + 1} on Trophy Road to unlock this hero!`);
                    } else {
                      showNotice(`🪙 Need ${selectedUnlock.unlockCoins - coins} more Coins to buy ${selectedDef.name}!`);
                    }
                  }}
                >
                  <GameText style={styles.upgradeBtnText}>
                    {arenaIndex < selectedUnlock.unlockArena
                      ? `🔒 REACH ARENA ${selectedUnlock.unlockArena + 1}`
                      : `🛒 BUY HERO • 🪙 ${selectedUnlock.unlockCoins}`}
                  </GameText>
                </TouchableOpacity>
              </>
            ) : null}

          </ScrollView>
          {noticeMsg && (
            <View pointerEvents="none" style={styles.detailNoticeOverlay}>
              <View style={styles.noticePill}>
                <GameText style={styles.noticeText}>{noticeMsg}</GameText>
              </View>
            </View>
          )}
          </>
        ) : (
        <View style={styles.realBoatWrap}>
          {/* Real Blue Spires & Battlements at Top */}
          <Image source={TOP_ROOF_SPRITES[topMaterial]} style={styles.realTopRoof} resizeMode="contain" />

          {/* Dark Cutaway Brick Interior: exact 2 shelves per built floor */}
          <LinearGradient
            colors={['#30271F', '#101A28', '#241B15']}
            style={[styles.brickInterior, { height: Math.max(1, Math.min(3, floorsCount)) * 52 + 16 }]}
          >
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
          </LinearGradient>

          {/* Real Wooden/Stone/Iron Boat Hull + Cannons + Tank Treads */}
          <Image source={HULL_SPRITES[bottomMaterial]} style={styles.realHullTracks} resizeMode="contain" />
        </View>
        )}
      </View>

      {/* Right 62%: Equipped Grid, Premium, Hero & Collection */}
      <LinearGradient
        colors={['#1B2F4D', '#101D33', '#080F1D']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.rightPanel, selectedUnitId && styles.selectedRightPanel]}
      >
        <View style={styles.headerRow}>
          <GameText style={styles.sectionTitle}>EQUIPPED</GameText>
          <View style={styles.headerRight}>
            <TouchableOpacity onPress={() => setShowCardsModal(true)} activeOpacity={0.8}>
              <LinearGradient colors={['#34445E', '#0C172A']} style={[styles.coinPill, styles.coinPillCards]}>
                <GameText style={styles.coinText}>🃏 {ownedUnits.reduce((sum, u) => sum + u.cards, 0)}</GameText>
              </LinearGradient>
            </TouchableOpacity>
            <LinearGradient colors={['#34445E', '#0C172A']} style={[styles.coinPill, styles.coinPillGold]}>
              <GameText style={styles.coinText}>🪙 {coins}</GameText>
            </LinearGradient>
            <TouchableOpacity
              style={styles.homeBtn}
              onPress={onBack}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Return to home"
            >
              <LinearGradient colors={['#34445E', '#111C2E']} style={styles.homeButtonFill}>
                <HomeSvgIcon />
              </LinearGradient>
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
                  style={[
                    styles.unitCard,
                    styles.slot3,
                    selectedUnitId === owned.defId && styles.selectedUnitCard,
                  ]}
                  onPress={() => selectUnit(owned.defId)}
                  activeOpacity={0.85}
                >
                  <View style={styles.checkerBg} pointerEvents="none">
                    {[0, 1, 2, 3].map((c) => (
                      <View
                        key={c}
                        style={{
                          width: '50%',
                          height: '50%',
                          backgroundColor: c === 0 || c === 3 ? '#145A3D' : '#217C55',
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
                    <View style={styles.collUpArrow}>
                      <Text style={styles.upArrowText}>⬆</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          <LinearGradient
            colors={['rgba(56, 189, 248, 0)', 'rgba(56, 189, 248, 0.72)', 'rgba(250, 204, 21, 0.62)', 'rgba(56, 189, 248, 0)']}
            style={styles.sectionDivider}
          />

          {/* Collection (All 6 Heroes: Owned = Upgrade/Equip, Locked = Unlock/Buy when Arena reached) */}
          <GameText style={[styles.sectionTitle, styles.collectionTitle]}>COLLECTION ({ownedUnits.length}/{ALL_HERO_IDS.length})</GameText>
          <View style={styles.collectionRow}>
            {ALL_HERO_IDS.map((heroId) => {
              const u = ownedUnits.find((o) => o.defId === heroId);
              if (!u) {
                const { unlockArena, unlockCoins } = getHeroUnlockRequirement(heroId);
                const arenaMet = arenaIndex >= unlockArena;
                const affordable = coins >= unlockCoins;
                return (
                  <TouchableOpacity
                    key={heroId}
                    style={[
                      styles.collCard,
                      styles.collLocked,
                      selectedUnitId === heroId && styles.selectedCollCard,
                    ]}
                    onPress={() => selectUnit(heroId)}
                    activeOpacity={0.85}
                  >
                    <Image source={CREW_PORTRAITS[heroId]} style={[styles.collImg, { opacity: 0.4 }]} resizeMode="contain" />
                    <GameText style={[styles.lvlBadge, { backgroundColor: 'rgba(15,23,42,0.85)', color: '#f8fafc' }]}>
                      🔒 {arenaMet ? `🪙${unlockCoins}` : `Arena ${unlockArena + 1}`}
                    </GameText>
                    <GameText style={[styles.collCards, { color: arenaMet && affordable ? '#4ade80' : '#94a3b8' }]}>
                      {arenaMet ? (affordable ? 'Buy' : `🪙 ${unlockCoins}`) : 'Locked'}
                    </GameText>
                  </TouchableOpacity>
                );
              }
              const cost = getUpgradeCost(u.level);
              const upgradable = canUpgradeUnit(u, coins);
              const isEq = equippedIds.includes(u.defId);
              return (
                <TouchableOpacity
                  key={u.defId}
                  style={[
                    styles.collCard,
                    isEq && styles.collEquipped,
                    selectedUnitId === u.defId && styles.selectedCollCard,
                  ]}
                  onPress={() => selectUnit(u.defId)}
                  activeOpacity={0.85}
                >
                  <Image source={CREW_PORTRAITS[u.defId]} style={styles.collImg} resizeMode="contain" />
                  <GameText style={styles.lvlBadge}>LVL {u.level}</GameText>
                  <GameText style={styles.collCards}>{u.cards}/{cost.cards}</GameText>
                  {upgradable && (
                    <View style={styles.collUpArrow}>
                      <Text style={styles.upArrowText}>⬆</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </LinearGradient>

      <Modal
        visible={showUpgradeModal && !!selectedOwned && !!selectedNextStats && !!selectedCost}
        transparent
        animationType="fade"
        onRequestClose={() => setShowUpgradeModal(false)}
      >
        <View style={styles.modalBackdrop}>
          {selectedOwned && selectedDef && selectedStats && selectedNextStats && selectedCost && (
            <View style={[styles.upgradeConfirmCard, { maxHeight: upgradeModalMaxHeight }]}>
              <View style={styles.upgradeModalHeader}>
                <View>
                  <GameText style={styles.upgradeModalEyebrow}>UNIT TRAINING</GameText>
                  <GameText style={styles.upgradeModalTitle}>CONFIRM UPGRADE</GameText>
                </View>
                <TouchableOpacity
                  style={styles.detailCloseBtn}
                  onPress={() => setShowUpgradeModal(false)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Close upgrade confirmation"
                >
                  <GameText style={styles.detailCloseIcon}>✕</GameText>
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.upgradeModalScroll}
                contentContainerStyle={styles.upgradeModalContent}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.upgradeHeroSummary}>
                  <View style={styles.upgradePortraitFrame}>
                    <Image
                      source={CREW_PORTRAITS[selectedOwned.defId]}
                      style={styles.upgradePortrait}
                      resizeMode="contain"
                    />
                  </View>
                  <View style={styles.upgradeHeroInfo}>
                    <GameText style={styles.upgradeHeroName}>{selectedDef.name}</GameText>
                    <GameText style={styles.upgradeHeroLevel}>
                      LEVEL {selectedOwned.level}  →  {selectedOwned.level + 1}
                    </GameText>
                    <GameText style={styles.upgradeHeroRarity}>
                      {String(selectedDef.rarity ?? 'HERO').toUpperCase()} UNIT
                    </GameText>
                  </View>
                </View>

                <View style={styles.upgradeBenefits}>
                  <GameText style={styles.upgradeSectionLabel}>UPGRADE BENEFITS</GameText>
                  <View style={styles.upgradeStatRow}>
                    <GameText style={styles.upgradeStatName}>❤️ HEALTH</GameText>
                    <GameText style={styles.upgradeStatValues}>
                      {selectedStats.hp}  →  <Text style={styles.upgradeStatNext}>{selectedNextStats.hp}</Text>
                      <Text style={styles.upgradeStatGain}>  (+{selectedNextStats.hp - selectedStats.hp})</Text>
                    </GameText>
                  </View>
                  <View style={styles.upgradeStatRow}>
                    <GameText style={styles.upgradeStatName}>⚔️ DAMAGE</GameText>
                    <GameText style={styles.upgradeStatValues}>
                      {selectedStats.damage}  →  <Text style={styles.upgradeStatNext}>{selectedNextStats.damage}</Text>
                      <Text style={styles.upgradeStatGain}>  (+{selectedNextStats.damage - selectedStats.damage})</Text>
                    </GameText>
                  </View>
                </View>

                <View style={styles.upgradeCosts}>
                  <GameText style={styles.upgradeSectionLabel}>REQUIRED TO UPGRADE</GameText>
                  <View style={styles.upgradeCostRow}>
                    <GameText style={styles.upgradeCostLabel}>🃏 Cards</GameText>
                    <GameText style={styles.upgradeCostValue}>
                      {selectedOwned.cards} / {selectedCost.cards}
                    </GameText>
                  </View>
                  <View style={styles.upgradeCostTrack}>
                    <View
                      style={[
                        styles.upgradeCostFill,
                        { width: `${Math.min(100, (selectedOwned.cards / selectedCost.cards) * 100)}%` },
                      ]}
                    />
                  </View>
                  <View style={styles.upgradeCostRow}>
                    <GameText style={styles.upgradeCostLabel}>🪙 Coins</GameText>
                    <GameText style={styles.upgradeCostValue}>
                      {coins} available • {selectedCost.coins} required
                    </GameText>
                  </View>
                </View>
              </ScrollView>

              <View style={styles.upgradeModalActions}>
                <TouchableOpacity
                  style={styles.upgradeCancelBtn}
                  onPress={() => setShowUpgradeModal(false)}
                  activeOpacity={0.85}
                >
                  <GameText style={styles.upgradeCancelText}>CANCEL</GameText>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.upgradeConfirmBtn}
                  onPress={() => {
                    onUpgradeUnit(selectedOwned.defId);
                    setShowUpgradeModal(false);
                    setNoticeMsg(null);
                  }}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={['#63D84F', '#219A35']}
                    style={styles.upgradeConfirmFill}
                  >
                    <GameText style={styles.upgradeConfirmText}>UPGRADE • 🪙 {selectedCost.coins}</GameText>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          )}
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
            <TouchableOpacity
              style={styles.detailCloseBtn}
              onPress={() => setPickingSlotIdx(null)}
              activeOpacity={0.8}
            >
              <GameText style={styles.detailCloseIcon}>✕</GameText>
            </TouchableOpacity>
            <GameText style={styles.detailName}>Select Unit to Equip</GameText>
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
                    <GameText style={styles.lvlBadge}>LVL {u.level}</GameText>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {/* Card Inventory Breakdown Modal */}
      <Modal
        visible={showCardsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCardsModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.detailCard, { maxHeight: cardsModalMaxHeight }]}>
            <TouchableOpacity
              style={styles.detailCloseBtn}
              onPress={() => setShowCardsModal(false)}
              activeOpacity={0.8}
            >
              <GameText style={styles.detailCloseIcon}>✕</GameText>
            </TouchableOpacity>
            <GameText style={styles.detailName}>
              🃏 Hero Cards ({ownedUnits.reduce((sum, u) => sum + u.cards, 0)} Total)
            </GameText>
            <ScrollView
              style={[styles.cardsListScroll, { maxHeight: cardsListMaxHeight }]}
              contentContainerStyle={styles.cardsList}
              showsVerticalScrollIndicator={false}
            >
              {ALL_HERO_IDS.map((heroId) => {
                const def = (unitsConfig.units as Record<string, any>)[heroId];
                const owned = ownedUnits.find((o) => o.defId === heroId);
                const cost = owned ? getUpgradeCost(owned.level) : null;
                const ready = owned ? canUpgradeUnit(owned, coins) : false;
                return (
                  <TouchableOpacity
                    key={heroId}
                    style={[styles.cardListRow, !owned && { opacity: 0.55 }]}
                    activeOpacity={0.8}
                    onPress={() => {
                      setShowCardsModal(false);
                      selectUnit(heroId);
                    }}
                  >
                    <Image source={CREW_PORTRAITS[heroId]} style={styles.cardListImg} resizeMode="contain" />
                    <View style={{ flex: 1 }}>
                      <GameText style={styles.cardListName}>{def?.name}</GameText>
                      <Text style={styles.cardListSub}>
                        {owned ? `LVL ${owned.level}` : 'Locked'}
                      </Text>
                    </View>
                    <View style={[styles.cardCountBadge, ready && { backgroundColor: '#16a34a', borderColor: '#4ade80' }]}>
                      <GameText style={styles.cardCountText}>
                        {owned && cost ? `${owned.cards}/${cost.cards}` : '🔒'}
                      </GameText>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const RAW_STYLES = {
  root: { flex: 1, flexDirection: 'row', backgroundColor: '#07111F' },
  leftPreview: { flex: 0.38, justifyContent: 'flex-end', alignItems: 'center', overflow: 'hidden', paddingBottom: 8 },
  leftDetailMode: { flex: 0.48, justifyContent: 'center', alignItems: 'stretch', paddingBottom: 0 },
  leftBg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  leftScrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  detailPane: { flex: 1, zIndex: 1 },
  detailPaneContent: { flexGrow: 1, justifyContent: 'flex-start', paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  detailPaneCompact: { paddingVertical: 6, gap: 4 },
  detailPaneNoticeContent: { paddingTop: 68 },
  detailNoticeOverlay: { position: 'absolute', top: 54, left: 12, right: 12, zIndex: 20 },
  detailHeader: { minHeight: 34, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailEyebrow: {
    backgroundColor: 'rgba(11, 23, 40, 0.9)', paddingHorizontal: 8, paddingVertical: 4,
    borderRadius: 7, borderWidth: 1, borderColor: '#55A9D1',
  },
  detailEyebrowText: { color: '#7DD3FC', fontSize: 9, letterSpacing: 1, fontWeight: '900' },
  detailPaneCloseBtn: {
    width: 30, height: 30, borderRadius: 9, backgroundColor: '#B4232D',
    borderWidth: 1.5, borderBottomWidth: 3, borderColor: '#FCA5A5',
    justifyContent: 'center', alignItems: 'center',
  },
  detailHeroBlock: { alignItems: 'center', gap: 2 },
  detailHeroBlockCompact: { gap: 0 },
  detailPortraitFrame: {
    width: 82, height: 82, borderRadius: 18, backgroundColor: 'rgba(16, 35, 61, 0.9)',
    borderWidth: 1.5, borderColor: '#D6A62E', justifyContent: 'center', alignItems: 'center',
    shadowColor: '#38BDF8', shadowOpacity: 0.35, shadowRadius: 9,
  },
  detailPortraitCompact: { width: 64, height: 64 },
  detailImgCompact: { width: 54, height: 54 },
  detailSubtitle: { color: '#7DD3FC', fontSize: 9, fontWeight: '900', letterSpacing: 0.7 },
  detailStatsGrid: { flexDirection: 'row', gap: 7 },
  detailStatsGridCompact: { gap: 5 },
  statTile: {
    flex: 1, minHeight: 48, justifyContent: 'center', alignItems: 'center', gap: 3,
    backgroundColor: 'rgba(7, 17, 31, 0.9)', borderRadius: 9,
    borderWidth: 1, borderColor: '#35516C', paddingHorizontal: 4, paddingVertical: 5,
  },
  statTileCompact: { minHeight: 40, paddingVertical: 3 },
  statLabel: { color: '#A9DDF4', fontSize: 8, fontWeight: '900', letterSpacing: 0.4 },
  statValue: { color: '#F8FAFC', fontSize: 15, fontWeight: '900' },
  statIncrease: { color: '#4ADE80', fontSize: 11, fontWeight: '900' },
  detailCardProgress: {
    minHeight: 30, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: 'rgba(7, 17, 31, 0.9)', borderRadius: 8, paddingHorizontal: 9,
    borderWidth: 1, borderColor: '#B9872E',
  },
  detailCardProgressCompact: { minHeight: 26 },
  detailProgressText: { color: '#FDE68A', fontSize: 9, fontWeight: '900' },
  detailProgressValue: { color: '#FFFFFF', fontSize: 10, fontWeight: '900' },
  detailCoins: { color: '#FDE68A', fontSize: 10, fontWeight: '900', textAlign: 'center' },
  detailAction: { paddingVertical: 8 },
  detailActionCompact: { paddingVertical: 5 },
  positionPicker: {
    gap: 5, padding: 7, backgroundColor: 'rgba(7, 17, 31, 0.78)',
    borderRadius: 9, borderWidth: 1, borderColor: 'rgba(85, 169, 209, 0.45)',
  },
  positionPickerTitle: { color: '#A9DDF4', fontSize: 8, fontWeight: '900', letterSpacing: 0.7 },
  positionPickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  positionSlotBtn: {
    minWidth: '47%', flexGrow: 1, flexBasis: '47%', minHeight: 40, paddingHorizontal: 6, paddingVertical: 4,
    justifyContent: 'center', alignItems: 'center', gap: 1, backgroundColor: '#0E6288',
    borderRadius: 7, borderWidth: 1, borderBottomWidth: 3, borderColor: '#5CC2E8',
  },
  positionSwapBtn: { backgroundColor: '#614313', borderColor: '#D6A62E' },
  positionSlotNumber: { color: '#E2E8F0', fontSize: 7.5, fontWeight: '900' },
  positionSlotName: { width: '100%', color: '#FFFFFF', fontSize: 8, fontWeight: '900', textAlign: 'center' },
  positionSlotAction: { color: '#BAE6FD', fontSize: 7, fontWeight: '900', letterSpacing: 0.5 },
  unequipAction: { backgroundColor: '#991B1B', borderColor: '#F87171', borderBottomColor: '#5F1212' },
  realBoatWrap: { width: 220, alignItems: 'center', justifyContent: 'flex-end', transform: [{ scale: 1.02 }] },
  realTopRoof: { width: 210, height: 68, marginBottom: -4, zIndex: 3 },
  brickInterior: {
    width: 176,
    borderWidth: 7,
    borderColor: '#A9792A',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 5,
    justifyContent: 'space-around',
    overflow: 'hidden',
    zIndex: 2,
    shadowColor: '#FACC15',
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  realHullTracks: { width: 224, height: 122, marginTop: -6, zIndex: 4 },
  shelfRow: { flexDirection: 'row', justifyContent: 'space-around' },
  shelfSpot: { width: 68, height: 48, alignItems: 'center', justifyContent: 'flex-end' },
  cutawayUnitImg: { width: 42, height: 42, marginBottom: -3 },
  woodShelf: {
    width: 58, height: 7, backgroundColor: '#b45309',
    borderRadius: 2, borderWidth: 1.5, borderColor: '#6E3A0E',
    shadowColor: '#F59E0B', shadowOpacity: 0.35, shadowRadius: 3,
  },
  shelfGear: {
    width: 12, height: 6, backgroundColor: '#52525b',
    borderBottomLeftRadius: 6, borderBottomRightRadius: 6,
  },
  rightPanel: {
    flex: 0.62,
    backgroundColor: '#101D33',
    borderLeftWidth: 3,
    borderLeftColor: '#B9872E',
    paddingHorizontal: 14, paddingVertical: 10,
    shadowColor: '#38BDF8',
    shadowOffset: { width: -3, height: 0 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
  },
  selectedRightPanel: { flex: 0.52 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { color: '#F8FAFC', fontSize: 16, letterSpacing: 0.8, textShadowColor: 'rgba(0,0,0,0.65)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  collectionTitle: { marginTop: 12, color: '#F6D277', fontSize: 15 },
  headerRight: { flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap', flexShrink: 1, justifyContent: 'flex-end' },
  coinPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 4,
  },
  coinPillCards: { borderColor: '#4FB4D2' },
  coinPillGold: { borderColor: '#B9872E' },
  coinText: { color: '#FDE68A', fontSize: 12, fontWeight: '900' },
  homeBtn: {
    width: 44,
    height: 36,
    backgroundColor: '#0B1728',
    borderRadius: 10,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#D6A62E',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FACC15',
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  homeButtonFill: { flex: 1, width: '100%', borderRadius: 7, justifyContent: 'center', alignItems: 'center' },
  homeIcon: { fontSize: 16 },
  scrollBody: { paddingBottom: 14, maxWidth: 460 },
  grid8: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slot3: { width: 112 },
  unitCard: {
    width: 112, height: 116, backgroundColor: '#145A3D', borderRadius: 12,
    borderWidth: 2.5, borderBottomWidth: 5, borderColor: '#F6D277', alignItems: 'center', justifyContent: 'center',
    overflow: 'visible',
    shadowColor: '#2DD47A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.32, shadowRadius: 7,
  },
  selectedUnitCard: { borderColor: '#38BDF8', shadowColor: '#38BDF8', shadowOpacity: 0.52, shadowRadius: 10 },
  checkerBg: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: 9, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap',
  },
  cardPortrait: { width: 64, height: 64, marginBottom: 14 },
  lvlBadge: {
    position: 'absolute', top: 4, right: 6, color: '#FFF3C4', fontSize: 11,
    backgroundColor: 'rgba(7, 17, 31, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(250, 204, 21, 0.72)',
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  cardBarTrack: {
    position: 'absolute', bottom: 4, left: 5, right: 5, height: 17, borderRadius: 6,
    backgroundColor: '#0B1728', borderWidth: 1.2, borderColor: '#D6A62E',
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
    width: 112, height: 116, backgroundColor: 'rgba(9, 21, 38, 0.88)', borderRadius: 12,
    borderWidth: 2, borderColor: '#63BDE8', borderStyle: 'dashed',
    justifyContent: 'center', alignItems: 'center',
  },
  plusText: { color: '#F6D277', fontSize: 28, fontWeight: '900' },
  emptySub: { color: '#A9DDF4', fontSize: 11, fontWeight: '800' },
  lockedSlot: {
    width: 112, height: 116, backgroundColor: '#0B1728', borderRadius: 12,
    borderWidth: 2, borderBottomWidth: 5, borderColor: '#49637D',
    justifyContent: 'center', alignItems: 'center', padding: 6,
    shadowColor: '#38BDF8', shadowOpacity: 0.18, shadowRadius: 5,
  },
  lockIcon: { fontSize: 20 },
  lockReason: { color: '#D8E5F0', fontSize: 10.5, textAlign: 'center', marginTop: 4 },
  premiumRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  premiumSlot: {
    flex: 1, height: 30, backgroundColor: '#94A3B8', borderRadius: 8,
    borderWidth: 2, borderBottomWidth: 4, borderColor: '#09090B', justifyContent: 'center', alignItems: 'center',
  },
  premiumText: { color: '#FFFFFF', fontSize: 9.5 },
  sectionDivider: { width: '100%', height: 2, marginVertical: 8, borderRadius: 1 },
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
    width: 54, height: 54, backgroundColor: '#145A3D', borderRadius: 8,
    borderWidth: 1.5, borderColor: '#6BAF8A', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#2DD47A', shadowOpacity: 0.2, shadowRadius: 4,
  },
  collEquipped: { borderColor: '#F6D277', borderWidth: 2.5, shadowColor: '#FACC15', shadowOpacity: 0.32, shadowRadius: 5 },
  selectedCollCard: { borderColor: '#38BDF8', borderWidth: 2.5, shadowColor: '#38BDF8', shadowOpacity: 0.5, shadowRadius: 8 },
  collLocked: { backgroundColor: '#0B1728', borderColor: '#435B74' },
  collImg: { width: 38, height: 38 },
  collCards: {
    position: 'absolute', bottom: 2, backgroundColor: 'rgba(7, 17, 31, 0.9)',
    color: '#FFF3C4', fontSize: 8, fontWeight: '900', paddingHorizontal: 4, borderRadius: 4,
  },
  collUpArrow: {
    position: 'absolute', top: -6, left: -6, width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#16a34a', borderWidth: 2, borderColor: '#ffffff',
    justifyContent: 'center', alignItems: 'center',
  },
  modalBackdrop: {
    flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.82)', justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  detailCard: {
    width: 320, backgroundColor: '#101D33', borderRadius: 18, padding: 18,
    alignItems: 'center', borderWidth: 2.5, borderBottomWidth: 6, borderColor: '#D6A62E', gap: 9,
    shadowColor: '#FACC15', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.24, shadowRadius: 12,
  },
  detailCloseBtn: {
    position: 'absolute', top: 10, right: 10, width: 30, height: 30, borderRadius: 9,
    backgroundColor: '#B4232D', borderWidth: 2, borderBottomWidth: 4, borderColor: '#FCA5A5',
    justifyContent: 'center', alignItems: 'center', zIndex: 10,
  },
  detailCloseIcon: { color: '#ffffff', fontSize: 15, lineHeight: 17 },
  detailImg: { width: 72, height: 72 },
  detailName: { color: '#FFF3C4', fontSize: 16, fontWeight: '900', letterSpacing: 0.4 },
  detailStats: { color: '#D3DFEA', fontSize: 12, fontWeight: '700' },
  upgradeConfirmCard: {
    width: '94%', maxWidth: 460, flexShrink: 1, backgroundColor: '#14264A',
    borderRadius: 18, borderWidth: 2, borderBottomWidth: 5, borderColor: '#57A7E8',
    padding: 14, gap: 10, shadowColor: '#1D4ED8', shadowOpacity: 0.48, shadowRadius: 14,
  },
  upgradeModalHeader: {
    minHeight: 42, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: 'rgba(125, 211, 252, 0.3)', paddingBottom: 8,
  },
  upgradeModalEyebrow: { color: '#7DD3FC', fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  upgradeModalTitle: { color: '#FFF3C4', fontSize: 16, fontWeight: '900', letterSpacing: 0.5 },
  upgradeModalScroll: { flexShrink: 1 },
  upgradeModalContent: { gap: 9, paddingBottom: 4 },
  upgradeHeroSummary: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10,
    backgroundColor: 'rgba(7, 17, 43, 0.72)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(125, 211, 252, 0.35)',
  },
  upgradePortraitFrame: {
    width: 64, height: 64, borderRadius: 12, backgroundColor: '#0B1730',
    borderWidth: 1.5, borderColor: '#D6A62E', justifyContent: 'center', alignItems: 'center',
  },
  upgradePortrait: { width: 54, height: 54 },
  upgradeHeroInfo: { flex: 1, gap: 3 },
  upgradeHeroName: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  upgradeHeroLevel: { color: '#FDE68A', fontSize: 12, fontWeight: '900' },
  upgradeHeroRarity: { color: '#7DD3FC', fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  upgradeBenefits: {
    gap: 5, padding: 10, backgroundColor: 'rgba(7, 17, 43, 0.72)',
    borderRadius: 12, borderWidth: 1, borderColor: 'rgba(125, 211, 252, 0.25)',
  },
  upgradeSectionLabel: { color: '#A9DDF4', fontSize: 9, fontWeight: '900', letterSpacing: 0.9, marginBottom: 2 },
  upgradeStatRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  upgradeStatName: { color: '#CBD5E1', fontSize: 11, fontWeight: '800' },
  upgradeStatValues: { color: '#F8FAFC', fontSize: 12, fontWeight: '900' },
  upgradeStatNext: { color: '#FFFFFF', fontWeight: '900' },
  upgradeStatGain: { color: '#4ADE80', fontWeight: '900' },
  upgradeCosts: {
    gap: 6, padding: 10, backgroundColor: 'rgba(7, 17, 43, 0.72)',
    borderRadius: 12, borderWidth: 1, borderColor: 'rgba(214, 166, 46, 0.52)',
  },
  upgradeCostRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  upgradeCostLabel: { color: '#FDE68A', fontSize: 10, fontWeight: '900' },
  upgradeCostValue: { color: '#F8FAFC', fontSize: 10, fontWeight: '800', textAlign: 'right' },
  upgradeCostTrack: { height: 8, backgroundColor: '#091727', borderRadius: 5, overflow: 'hidden' },
  upgradeCostFill: { height: '100%', backgroundColor: '#4ADE80', borderRadius: 5 },
  upgradeModalActions: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  upgradeCancelBtn: {
    width: '32%', minHeight: 40, justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#334155', borderRadius: 10, borderWidth: 1.5, borderBottomWidth: 3,
    borderColor: '#94A3B8',
  },
  upgradeCancelText: { color: '#F8FAFC', fontSize: 10, fontWeight: '900' },
  upgradeConfirmBtn: {
    flex: 1, minHeight: 40, overflow: 'hidden', borderRadius: 10,
    borderWidth: 1.5, borderBottomWidth: 4, borderColor: '#B7F7AA',
  },
  upgradeConfirmFill: { flex: 1, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  upgradeConfirmText: { color: '#F8FFF5', fontSize: 11, fontWeight: '900', textAlign: 'center' },
  upgradeBtn: {
    width: '100%', backgroundColor: '#A66B12', paddingVertical: 10, borderRadius: 12,
    borderWidth: 2, borderBottomWidth: 5, borderColor: '#F6D277', alignItems: 'center',
    shadowColor: '#FACC15', shadowOpacity: 0.28, shadowRadius: 6,
  },
  upgradeBtnText: { color: '#FFF9E6', fontSize: 12.5, fontWeight: '900' },
  equipBtn: {
    width: '100%', backgroundColor: '#0E6288', paddingVertical: 10, borderRadius: 12,
    borderWidth: 2, borderBottomWidth: 5, borderColor: '#5CC2E8', alignItems: 'center',
    shadowColor: '#38BDF8', shadowOpacity: 0.22, shadowRadius: 6,
  },
  equipBtnText: { color: '#F0FAFF', fontSize: 12.5, fontWeight: '900' },
  noticePill: {
    width: '100%',
    minHeight: 34,
    backgroundColor: 'rgba(127, 29, 29, 0.96)',
    borderWidth: 2,
    borderColor: '#f87171',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#EF4444',
    shadowOpacity: 0.38,
    shadowRadius: 6,
  },
  noticeText: { color: '#fecaca', fontSize: 11, textAlign: 'center' },
  cardsListScroll: { width: '100%', flexGrow: 0, flexShrink: 1 },
  cardsList: { width: '100%', gap: 4 },
  cardListRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#14253B', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1.5, borderColor: '#49637D',
  },
  cardListImg: { width: 32, height: 32 },
  cardListName: { color: '#ffffff', fontSize: 12 },
  cardListSub: { color: '#94a3b8', fontSize: 10, fontWeight: '700' },
  cardCountBadge: {
    backgroundColor: '#0B1728', paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 8, borderWidth: 1.5, borderColor: '#B9872E',
  },
  cardCountText: { color: '#fde047', fontSize: 11 },
} as const;
