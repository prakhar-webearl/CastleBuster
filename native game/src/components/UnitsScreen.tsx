import React, { useMemo, useState } from 'react';
import { Image, Modal, ScrollView, Text, View } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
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
import { DEFAULT_RIG_BOXES, MAX_RIG_BOXES, normalizeRigCrewBoxes, RigBoxes } from '../features/castle/warRigsConfig';
import WarRigView, { getWarRigFitWidth } from './WarRigView';
import { GameText } from './GameText';
import { AMMO_CONFIGS } from '../game/castleLayouts';
import { IconLabel, ResIcon } from './MenuIcons';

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
  iron_ball: require('../../assets/heroes/castle/crew_iron_ball.webp'),
  goblin_bomber: require('../../assets/heroes/castle/crew_goblin_bomber.webp'),
  archer: require('../../assets/heroes/castle/crew_archer.webp'),
  wizard: require('../../assets/heroes/castle/crew_wizard.webp'),
  frost_golem: require('../../assets/heroes/castle/crew_frost_golem.webp'),
  pyro_drake: require('../../assets/heroes/castle/crew_pyro_drake.webp'),
  scrap_raider: require('../../assets/heroes/madmax/crew_scrap_raider.png'),
  frost_wastelander: require('../../assets/heroes/madmax/crew_frost_wastelander.png'),
  crystal_breaker: require('../../assets/heroes/madmax/crew_crystal_breaker.png'),
  lava_forged: require('../../assets/heroes/madmax/crew_lava_forged.png'),
  wasteland_chief: require('../../assets/heroes/madmax/crew_wasteland_chief.png'),
  ice_pickaxer: require('../../assets/heroes/madmax/crew_ice_pickaxer.png'),
  arctic_harpooner: require('../../assets/heroes/madmax/crew_arctic_harpooner.png'),
  frost_brawler: require('../../assets/heroes/madmax/crew_frost_brawler.png'),
  steam_juggernaut: require('../../assets/heroes/madmax/crew_steam_juggernaut.png'),
  drill_miner: require('../../assets/heroes/madmax/crew_drill_miner.png'),
  crystal_miner: require('../../assets/heroes/madmax/crew_crystal_miner.png'),
  sonic_striker: require('../../assets/heroes/madmax/crew_sonic_striker.png'),
  iron_bastion: require('../../assets/heroes/madmax/crew_iron_bastion.png'),
  plasma_gunner: require('../../assets/heroes/madmax/crew_plasma_gunner.png'),
  amethyst_mage: require('../../assets/heroes/madmax/crew_amethyst_mage.png'),
  scrap_cleaver: require('../../assets/heroes/madmax/crew_scrap_cleaver.png'),
  chain_hooker: require('../../assets/heroes/madmax/crew_chain_hooker.png'),
  magma_blaster: require('../../assets/heroes/madmax/crew_magma_blaster.png'),
  forge_hammer: require('../../assets/heroes/madmax/crew_forge_hammer.png'),
  molten_caster: require('../../assets/heroes/madmax/crew_molten_caster.png'),
};

const BG_JUNGLE = require('../../assets/backgrounds/bg_jungle.webp');
const HULL_SPRITES: Record<BlockMaterial, any> = {
  wood: require('../../assets/sprites/hull_and_tracks.webp'),
  stone: require('../../assets/sprites/hull_and_tracks_stone.webp'),
  reinforced: require('../../assets/sprites/hull_and_tracks_iron.webp'),
  roof: require('../../assets/sprites/hull_and_tracks.webp'),
};
const TOP_ROOF_SPRITES: Record<BlockMaterial, any> = {
  wood: require('../../assets/castle/layers/top_roof_wood.webp'),
  stone: require('../../assets/castle/layers/top_roof.webp'),
  reinforced: require('../../assets/castle/layers/top_roof_iron.webp'),
  roof: require('../../assets/castle/layers/top_roof_wood.webp'),
};

const RARITY_STYLE: Record<string, { label: string; color: string }> = {
  common: { label: 'COMMON', color: '#7AF53C' },
  rare: { label: 'RARE', color: '#4FC3FF' },
  epic: { label: 'EPIC', color: '#C77DFF' },
  legendary: { label: 'LEGENDARY', color: '#FFD24A' },
};

/** Card fills per rarity: common green, rare blue, epic purple, legendary gold. */
const RARITY_GRAD: Record<string, readonly [string, string]> = {
  common: ['#74D94E', '#2E8F2A'],
  rare: ['#53B6FF', '#1E5BC8'],
  epic: ['#B880FF', '#6630C4'],
  legendary: ['#FFD64D', '#E0820F'],
};
const LOCKED_GRAD = ['#26306A', '#171E45'] as const;
const SOFT_EDGE = 'rgba(8,12,40,0.55)';

const ROLE_LABEL: Record<string, string> = {
  tank: 'TANK',
  melee: 'MELEE',
  ranged: 'RANGED',
  mage: 'MAGE',
};

const ROLE_BLURB: Record<string, string> = {
  tank: 'An armoured bruiser that soaks enemy fire on the front line so the rest of the crew keeps firing.',
  melee: 'Charges straight into the enemy hull and hacks it apart at point-blank range.',
  ranged: 'Hangs back and picks off incoming crew with accurate long-range volleys.',
  mage: 'Hurls blast damage into the enemy lines and melts grouped defenders.',
};

const WhiteLockIcon: React.FC<{ size?: number }> = ({ size = 26 }) => (
  <Svg width={size} height={size * 1.15} viewBox="0 0 24 28">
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

interface UnitsScreenProps {
  selectedRig?: 'castle' | 'war_rig';
  warRigBoxes?: RigBoxes;
  coins: number;
  castleLevel: number;
  floorsCount?: number;
  topMaterial?: BlockMaterial;
  bottomMaterial?: BlockMaterial;
  arenaIndex: number;
  arenaTheme?: ArenaPreset['theme'];
  ownedUnits: OwnedUnit[];
  equippedIds: (AmmoType | null)[];
  /** War Rig: deck box each crew slot rides in. */
  rigCrewBoxes?: number[];
  onSeatRigCrew?: (slotIdx: number, boxIdx: number) => void;
  onEquipSlot: (slotIdx: number, unitId: AmmoType | null) => void;
  onBuyUnit: (unitId: AmmoType) => void;
  onUpgradeUnit: (unitId: AmmoType) => void;
  onOpenCastle: () => void;
  onBack: () => void;
}

export const UnitsScreen: React.FC<UnitsScreenProps> = ({
  selectedRig = 'castle',
  warRigBoxes = DEFAULT_RIG_BOXES,
  coins,
  castleLevel,
  floorsCount = 1,
  topMaterial = 'wood',
  bottomMaterial = 'wood',
  arenaIndex,
  arenaTheme = 'jungle',
  ownedUnits,
  equippedIds,
  rigCrewBoxes,
  onSeatRigCrew,
  onEquipSlot,
  onBuyUnit,
  onUpgradeUnit,
  onOpenCastle,
  onBack,
}) => {
  const { s, fs, height } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const cardsModalMaxHeight = Math.max(s(220), height - s(40));
  const cardsListMaxHeight = Math.max(s(100), cardsModalMaxHeight - s(72));
  const upgradeModalMaxHeight = Math.max(s(200), height - s(32));

  const [selectedUnitId, setSelectedUnitId] = useState<AmmoType | null>(null);
  const [pickingSlotIdx, setPickingSlotIdx] = useState<number | null>(null);
  const [showCardsModal, setShowCardsModal] = useState<boolean>(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const noticeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const maxLevel = unitsConfig.maxLevel ?? 5;
  const totalCards = ownedUnits.reduce((sum, u) => sum + u.cards, 0);
  const unitDef = (id: AmmoType | string | null) =>
    id ? ((unitsConfig.units as Record<string, any>)[id] as any) : null;
  const rarityKey = (id: AmmoType | string | null) => {
    const r = String(unitDef(id)?.rarity ?? 'common');
    return RARITY_GRAD[r] ? r : 'common';
  };

  const showNotice = (msg: string) => {
    setNoticeMsg(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNoticeMsg(null), 4000);
  };

  const closeDetail = () => {
    setShowUpgradeModal(false);
    setPickingSlotIdx(null);
    setSelectedUnitId(null);
    setNoticeMsg(null);
  };

  const selectUnit = (unitId: AmmoType) => {
    setShowUpgradeModal(false);
    setNoticeMsg(null);
    setSelectedUnitId(unitId);
  };

  const equippedList = equippedIds.filter((id): id is AmmoType => id !== null);
  const isRig = selectedRig === 'war_rig';
  // On the War Rig crew seats come from deck boxes (one hero per box).
  const rigBoxCount = isRig ? warRigBoxes.length : undefined;
  const rigSeats = normalizeRigCrewBoxes(rigCrewBoxes, warRigBoxes.length);
  const rigOccupants: Record<number, any> = {};
  if (isRig) {
    equippedIds.forEach((id, i) => {
      if (id && i < warRigBoxes.length && rigSeats[i] >= 0) rigOccupants[rigSeats[i]] = CREW_PORTRAITS[id];
    });
  }
  const heroSlotAtBox = (boxIdx: number) =>
    equippedIds.findIndex((id, i) => !!id && i < warRigBoxes.length && rigSeats[i] === boxIdx);

  // Box picked to move its hero (first tap); a second tap on another box moves it there.
  const [rigMoveSlot, setRigMoveSlot] = useState<number | null>(null);
  const handleRigBoxPress = (boxIdx: number) => {
    const heroName = (id: AmmoType | null) => unitDef(id)?.name ?? 'Hero';
    const atBox = heroSlotAtBox(boxIdx);
    if (rigMoveSlot !== null && equippedIds[rigMoveSlot]) {
      const moving = equippedIds[rigMoveSlot];
      setRigMoveSlot(null);
      if (rigSeats[rigMoveSlot] === boxIdx) {
        // Same box tapped twice: open that hero's details.
        selectUnit(moving as AmmoType);
        return;
      }
      onSeatRigCrew?.(rigMoveSlot, boxIdx);
      showNotice(
        atBox !== -1
          ? `${heroName(moving)} ⇄ ${heroName(equippedIds[atBox])} swapped`
          : `${heroName(moving)} moved to Box ${boxIdx + 1}`
      );
      return;
    }
    if (atBox !== -1) {
      setRigMoveSlot(atBox);
      showNotice(`Tap a box to move ${heroName(equippedIds[atBox])} • tap again for details`);
      return;
    }
    // Empty box: equip a hero straight into it.
    const freeSlot = equippedIds.findIndex((id, i) => !id && i < warRigBoxes.length);
    if (freeSlot === -1) {
      showNotice(equippedList.length >= equippedIds.length ? 'All crew slots are full' : 'Add more boxes for more crew');
      return;
    }
    onSeatRigCrew?.(freeSlot, boxIdx);
    setPickingSlotIdx(freeSlot);
  };

  const selectedOwned = selectedUnitId ? ownedUnits.find((u) => u.defId === selectedUnitId) : null;
  const selectedDef = unitDef(selectedUnitId);
  const selectedStats = selectedUnitId ? getUnitStatsForLevel(selectedUnitId, selectedOwned?.level ?? 1) : null;
  const selectedNextStats = selectedOwned ? getUnitStatsForLevel(selectedOwned.defId, selectedOwned.level + 1) : null;
  const selectedCost = selectedOwned ? getUpgradeCost(selectedOwned.level) : null;
  const selectedUpgradeAvailable = selectedOwned ? canUpgradeUnit(selectedOwned, coins) : false;
  const selectedEquipIndex = selectedOwned ? equippedIds.indexOf(selectedOwned.defId) : -1;
  const selectedOpenSlot = selectedOwned
    ? equippedIds.findIndex((id, i) => id === null && getSlotUnlockState(i, castleLevel, arenaIndex, rigBoxCount).status === 'open')
    : -1;
  const selectedUnlock = selectedUnitId ? getHeroUnlockRequirement(selectedUnitId) : null;
  const selectedCanBuy = selectedUnitId ? canBuyHero(selectedUnitId, ownedUnits, coins, arenaIndex) : false;
  const selectedRarity = RARITY_STYLE[String(selectedDef?.rarity ?? 'common')] ?? RARITY_STYLE.common;

  const handlePrimaryAction = () => {
    if (!selectedUnitId || !selectedDef) return;
    if (!selectedOwned) {
      if (selectedCanBuy) {
        setNoticeMsg(null);
        onBuyUnit(selectedUnitId);
      } else if (selectedUnlock && arenaIndex < selectedUnlock.unlockArena) {
        const stageTxt = selectedUnlock.unlockArena >= 28 ? `Mad Max ${selectedUnlock.unlockArena - 27}` : `Arena ${selectedUnlock.unlockArena + 1}`;
        showNotice(`🔒 Reach ${stageTxt} to unlock ${selectedDef.name}.`);
      } else if (selectedUnlock) {
        showNotice(`Need ${Math.max(0, selectedUnlock.unlockCoins - coins)} more Coins to unlock ${selectedDef.name}.`);
      }
      return;
    }
    if (selectedOwned.level >= maxLevel) {
      showNotice('✨ Already at Max Level!');
      return;
    }
    if (selectedUpgradeAvailable) {
      setNoticeMsg(null);
      setShowUpgradeModal(true);
      return;
    }
    if (!selectedCost) return;
    const needCards = Math.max(0, selectedCost.cards - selectedOwned.cards);
    const needCoins = Math.max(0, selectedCost.coins - coins);
    if (needCards > 0 && needCoins > 0) {
      showNotice(`Need ${needCards} more Card${needCards > 1 ? 's' : ''} & ${needCoins} more Coins!`);
    } else if (needCards > 0) {
      showNotice(`Need ${needCards} more Card${needCards > 1 ? 's' : ''} — win battles or Trophy Road!`);
    } else {
      showNotice(`Need ${needCoins} more Coins to upgrade!`);
    }
  };

  // Two hero teasers keep the second card row visually filled, exactly like the
  // arena-locked placeholders in the reference layout.
  const teaserHeroes = ALL_HERO_IDS.filter((id) => !ownedUnits.some((u) => u.defId === id)).slice(0, 2);

  const isUnitSelected = Boolean(selectedUnitId && selectedDef && selectedStats);

  return (
    <View style={styles.root}>
      {isUnitSelected && selectedUnitId && selectedDef && selectedStats ? (
        <>
          {/* ================= HERO DETAIL (banner + hero + stats + blurb) ================= */}
          <View style={styles.heroPane}>
            <LinearGradient
              colors={['#2E3896', '#1F2668', '#161C4E']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.fillAbs}
              pointerEvents="none"
            />
            <View style={styles.checker} pointerEvents="none">
              {Array.from({ length: 60 }).map((_, i) => (
                <View
                  key={i}
                  style={[styles.checkerCell, (Math.floor(i / 10) + i) % 2 === 0 && styles.checkerCellOn]}
                />
              ))}
            </View>

            {/* Top bar: back + resources */}
            <View style={styles.heroTopBar}>
              <TouchableOpacity
                style={styles.heroBackBtn}
                sound="back"
                onPress={closeDetail}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="Back to crew"
              >
                <Svg width={s(26)} height={s(24)} viewBox="0 0 26 24">
                  <Path
                    d="M9 3 L3 9 L9 15 M3 9 H16 A6 6 0 0 1 16 21 H11"
                    stroke="#FFFFFF"
                    strokeWidth={3.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </Svg>
              </TouchableOpacity>
              <View style={styles.heroPill}>
                <ResIcon name="coin" size={s(22)} />
                <GameText style={styles.heroPillText}>{coins}</GameText>
              </View>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillEmoji}>🃏</Text>
                <GameText style={styles.heroPillText}>{totalCards}</GameText>
              </View>
            </View>

            <View style={styles.heroMain}>
              {/* LEFT: name banner, hero, cards, upgrade */}
              <View style={styles.heroLeftCol}>
                <View style={styles.nameBanner}>
                  <View style={styles.nameBannerBg} />
                  <GameText style={[styles.nameRarity, { color: selectedRarity.color }]}>{selectedRarity.label}</GameText>
                  <GameText style={styles.nameText} numberOfLines={1}>
                    {String(selectedDef.name).toUpperCase()}
                  </GameText>
                  <GameText style={styles.nameLevel}>
                    {selectedOwned ? `Lvl. ${selectedOwned.level}` : 'Locked'}
                  </GameText>
                </View>

                <View style={styles.heroSpriteBox}>
                  <View style={[styles.heroGlow, { backgroundColor: `${selectedRarity.color}22` }]} />
                  <View style={styles.heroShadow} />
                  <Image source={CREW_PORTRAITS[selectedUnitId]} style={styles.heroSpriteImg} resizeMode="contain" />
                </View>

                <View style={styles.heroCardBar}>
                  <View
                    style={[
                      styles.heroCardFill,
                      {
                        width: `${selectedOwned && selectedCost ? Math.min(100, (selectedOwned.cards / Math.max(1, selectedCost.cards)) * 100) : 0}%`,
                      },
                    ]}
                  />
                  <GameText style={styles.heroCardText}>
                    {selectedOwned && selectedCost ? `${selectedOwned.cards}/${selectedCost.cards}` : 'LOCKED'}
                  </GameText>
                  <View style={styles.heroCardArrow}>
                    <GameText style={styles.heroCardArrowText}>▲</GameText>
                  </View>
                </View>

                <View style={styles.heroActionRow}>
                  <TouchableOpacity
                    style={[
                      styles.heroUpgradeBtn,
                      (selectedOwned ? selectedUpgradeAvailable : selectedCanBuy) ? null : styles.upgradeBtnDim,
                    ]}
                    activeOpacity={0.86}
                    onPress={handlePrimaryAction}
                  >
                    <LinearGradient colors={['#8CE44F', '#3FAE19']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.heroUpgradeFill}>
                      {!selectedOwned && selectedCanBuy ? (
                        <IconLabel icon="coin" size={s(20)} before="Unlock" textStyle={styles.heroUpgradeText} TextComponent={GameText}>
                          {selectedUnlock?.unlockCoins ?? 0}
                        </IconLabel>
                      ) : (
                        <GameText style={styles.heroUpgradeText}>
                          {selectedOwned
                            ? selectedOwned.level >= maxLevel
                              ? 'Max Level'
                              : 'Upgrade'
                            : (selectedUnlock?.unlockArena ?? 0) >= 28
                              ? `Mad Max ${(selectedUnlock?.unlockArena ?? 0) - 27}`
                              : `Arena ${(selectedUnlock?.unlockArena ?? 0) + 1}`}
                        </GameText>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.heroInfoBtn}
                    activeOpacity={0.86}
                    onPress={() => (selectedOwned ? setShowUpgradeModal(true) : setShowCardsModal(true))}
                    accessibilityRole="button"
                    accessibilityLabel="Unit details"
                  >
                    <GameText style={styles.heroInfoText}>▶</GameText>
                  </TouchableOpacity>
                </View>
              </View>

              {/* RIGHT: stat tiles + equip controls */}
              <View style={styles.heroStatsCol}>
                {[
                  {
                    icon: '❤️',
                    label: 'HEALTH',
                    value: String(selectedStats.hp),
                    gain: selectedOwned && selectedNextStats && selectedOwned.level < maxLevel ? selectedNextStats.hp - selectedStats.hp : 0,
                  },
                  {
                    icon: '⚔️',
                    label: 'UNIT DAMAGE',
                    value: String(selectedStats.damage),
                    gain: selectedOwned && selectedNextStats && selectedOwned.level < maxLevel ? selectedNextStats.damage - selectedStats.damage : 0,
                  },
                  {
                    icon: '💥',
                    label: 'EXPLOSION',
                    value: `${AMMO_CONFIGS[selectedUnitId]?.blastRadius ?? 0}m`,
                    gain: 0,
                  },
                  {
                    icon: '🎯',
                    label: 'TYPE',
                    value: ROLE_LABEL[String(selectedDef.role ?? 'melee')] ?? 'CREW',
                    gain: 0,
                  },
                ].map((st) => (
                  <View key={st.label} style={styles.statTile}>
                    <View style={styles.statTileBg} />
                    <Text style={styles.statTileIcon}>{st.icon}</Text>
                    <View style={styles.statTileBody}>
                      <GameText style={styles.statTileLabel}>{st.label}</GameText>
                      <GameText style={styles.statTileValue} numberOfLines={1}>
                        {st.value}
                        {st.gain > 0 ? <Text style={styles.statTileGain}> +{st.gain}</Text> : null}
                      </GameText>
                    </View>
                  </View>
                ))}

                {/* Equip / position controls */}
                {selectedOwned ? (
                  selectedEquipIndex >= 0 ? (
                    <View style={styles.equipPanel}>
                      <View style={styles.equipPanelHead}>
                        <GameText style={styles.equipPanelTitle}>POSITION</GameText>
                        <TouchableOpacity
                          style={[styles.unequipBtn, equippedList.length <= 1 && { opacity: 0.5 }]}
                          disabled={equippedList.length <= 1}
                          onPress={() => onEquipSlot(selectedEquipIndex, null)}
                          activeOpacity={0.85}
                        >
                          <GameText style={styles.unequipText}>UNEQUIP</GameText>
                        </TouchableOpacity>
                      </View>
                      <View style={styles.slotChips}>
                        {equippedIds.map((targetId, targetIdx) => {
                          const targetSlot = getSlotUnlockState(targetIdx, castleLevel, arenaIndex, rigBoxCount);
                          if (targetSlot.status !== 'open') return null;
                          const isSelf = targetIdx === selectedEquipIndex;
                          const targetHero = unitDef(targetId);
                          return (
                            <TouchableOpacity
                              key={targetIdx}
                              style={[styles.slotChip, isSelf && styles.slotChipActive, targetId && !isSelf && styles.slotChipSwap]}
                              activeOpacity={isSelf ? 1 : 0.85}
                              disabled={isSelf}
                              accessibilityRole="button"
                              accessibilityLabel={
                                targetId && !isSelf
                                  ? `Swap with ${targetHero?.name ?? 'hero'} in slot ${targetIdx + 1}`
                                  : `Move to slot ${targetIdx + 1}`
                              }
                              onPress={() => {
                                onEquipSlot(targetIdx, selectedOwned.defId);
                                onEquipSlot(selectedEquipIndex, targetId);
                                showNotice(
                                  targetId ? `Swapped with ${targetHero?.name ?? 'hero'}` : `Moved to Slot ${targetIdx + 1}`
                                );
                              }}
                            >
                              <GameText style={styles.slotChipText}>
                                {isSelf ? 'HERE' : `SLOT ${targetIdx + 1}`}
                              </GameText>
                              <GameText style={styles.slotChipSub} numberOfLines={1}>
                                {targetId ? 'SWAP' : 'MOVE'}
                              </GameText>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ) : selectedOpenSlot >= 0 ? (
                    <TouchableOpacity
                      style={styles.equipCta}
                      onPress={() => onEquipSlot(selectedOpenSlot, selectedOwned.defId)}
                      activeOpacity={0.86}
                    >
                      <GameText style={styles.equipCtaText}>EQUIP TO SLOT {selectedOpenSlot + 1}</GameText>
                    </TouchableOpacity>
                  ) : null
                ) : null}
              </View>
            </View>

            {/* Description bubble */}
            <View style={styles.descBubble}>
              <View style={styles.descNotch} />
              <View style={styles.descIconWrap}>
                <Image source={CREW_PORTRAITS[selectedUnitId]} style={styles.descIcon} resizeMode="contain" />
              </View>
              <View style={styles.descDivider} />
              <GameText style={styles.descText}>
                {ROLE_BLURB[String(selectedDef.role ?? 'melee')] ?? ROLE_BLURB.melee}
              </GameText>
            </View>

          {noticeMsg && (
            <View pointerEvents="none" style={styles.noticeOverlay}>
              <View style={styles.noticePill}>
                <GameText style={styles.noticeText}>{noticeMsg}</GameText>
              </View>
            </View>
          )}
          </View>
        </>
      ) : (
        <View style={styles.leftPane}>
          <Image
            source={ARENA_BACKGROUNDS[arenaTheme] || BG_JUNGLE}
            style={styles.leftBg}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(26,34,86,0.86)', 'rgba(30,20,62,0.9)', 'rgba(18,14,42,0.94)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.leftTint}
            pointerEvents="none"
          />
          <View style={styles.leftTopBar}>
            <View style={styles.leftTitlePill}>
              <GameText style={styles.leftTitleText}>CREW</GameText>
            </View>
            <View style={styles.pillRow}>
              <View style={styles.pill}>
                <ResIcon name="coin" size={s(15)} />
                <GameText style={styles.pillText}>{coins}</GameText>
              </View>
              <View style={styles.pill}>
                <Text style={styles.pillIcon}>🃏</Text>
                <GameText style={styles.pillText}>{totalCards}</GameText>
              </View>
            </View>
          </View>
          {selectedRig === 'war_rig' ? (
            <View style={styles.realBoatWrap}>
              <WarRigView
                boxes={warRigBoxes}
                width={getWarRigFitWidth(warRigBoxes, s(420), s(410))}
                occupants={rigOccupants}
                showSeats
                onPressBox={handleRigBoxPress}
                selectedIndex={rigMoveSlot !== null ? rigSeats[rigMoveSlot] : null}
              />
            </View>
          ) : (
            <View style={styles.realBoatWrap}>
              <Image source={TOP_ROOF_SPRITES[topMaterial]} style={styles.realTopRoof} resizeMode="contain" />
            <LinearGradient
              colors={['#2A2118', '#0F1824', '#211913']}
              style={[styles.brickInterior, { height: Math.max(1, Math.min(3, floorsCount)) * 52 + 16 }]}
            >
              {Array.from({ length: Math.max(1, Math.min(3, floorsCount)) }).map((_, shelfRow) => (
                <View key={shelfRow} style={styles.shelfRow}>
                  {[0, 1].map((shelfCol) => {
                    const unitId = equippedList[shelfRow * 2 + shelfCol];
                    return (
                      <View key={shelfCol} style={styles.shelfSpot}>
                        {unitId && (
                          <Image source={CREW_PORTRAITS[unitId]} style={styles.cutawayUnitImg} resizeMode="contain" />
                        )}
                        <View style={styles.woodShelf} />
                        <View style={styles.shelfGear} />
                      </View>
                    );
                  })}
                </View>
              ))}
            </LinearGradient>
            <Image source={HULL_SPRITES[bottomMaterial]} style={styles.realHullTracks} resizeMode="contain" />
          </View>
          )}
          {noticeMsg && (
            <View pointerEvents="none" style={styles.noticeOverlay}>
              <View style={styles.noticePill}>
                <GameText style={styles.noticeText}>{noticeMsg}</GameText>
              </View>
            </View>
          )}
        </View>
      )}

      {/* ================= RIGHT: EQUIPPED + COLLECTION ================= */}
      <LinearGradient
        colors={['#16224A', '#0E1733', '#090F22']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.rightPanel, isUnitSelected && styles.rightPanelCompact]}
      >
        <View style={styles.rightHeader}>
          <GameText style={[styles.rightTitle, { color: '#FACC15', letterSpacing: 0.8 }]}>⚔️ EQUIPPED CREW</GameText>
          <TouchableOpacity
            style={styles.homeBtn}
            sound="back"
            onPress={onBack}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Return to home"
          >
            <ResIcon name="home" size={s(24)} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.rightScroll}>
          <View style={styles.cardGrid}>
            {Array.from({
              // Rig: one tile per box plus one locked "Add Rig Box" tile (castle: 6 rooms)
              length: isRig ? Math.min(MAX_RIG_BOXES, Math.max(6, warRigBoxes.length + 1)) : 6,
            }).map((_, idx) => {
              const unlock = getSlotUnlockState(idx, castleLevel, arenaIndex, rigBoxCount);
              const unitId = equippedIds[idx];
              const owned = unitId ? ownedUnits.find((u) => u.defId === unitId) : null;

              if (unlock.status !== 'open') {
                return (
                  <TouchableOpacity
                    key={`slot-${idx}`}
                    style={styles.lockTile}
                    activeOpacity={unlock.status === 'lockedByCastle' ? 0.82 : 1}
                    onPress={() => {
                      if (unlock.status === 'lockedByCastle') onOpenCastle();
                    }}
                  >
                    <LinearGradient colors={LOCKED_GRAD} style={styles.tileFill} pointerEvents="none" />
                    <View style={styles.lockChip}>
                      <WhiteLockIcon size={s(18)} />
                    </View>
                    <GameText style={styles.lockReason}>{unlock.reason}</GameText>
                    {unlock.status === 'lockedByCastle' && (
                      <GameText style={styles.lockHint}>TAP TO BUILD</GameText>
                    )}
                  </TouchableOpacity>
                );
              }

              if (!owned) {
                return (
                  <TouchableOpacity
                    key={`slot-${idx}`}
                    style={styles.emptyTile}
                    onPress={() => setPickingSlotIdx(idx)}
                    activeOpacity={0.82}
                  >
                    <View style={styles.emptyPlusDisc}>
                      <GameText style={styles.emptyPlus}>+</GameText>
                    </View>
                    <GameText style={styles.emptyLabel}>Equip</GameText>
                  </TouchableOpacity>
                );
              }

              const cost = getUpgradeCost(owned.level);
              const upgradable = canUpgradeUnit(owned, coins);
              const pct = Math.min(100, (owned.cards / Math.max(1, cost.cards)) * 100);
              return (
                <TouchableOpacity
                  key={`slot-${idx}`}
                  style={[styles.unitCard, selectedUnitId === owned.defId && styles.unitCardSelected]}
                  onPress={() => selectUnit(owned.defId)}
                  activeOpacity={0.88}
                >
                  <View style={styles.cardFace}>
                    <LinearGradient colors={RARITY_GRAD[rarityKey(owned.defId)]} style={styles.tileFill} pointerEvents="none" />
                    <View style={styles.cardHalo} pointerEvents="none" />
                    <Image source={CREW_PORTRAITS[owned.defId]} style={styles.cardPortrait} resizeMode="contain" />
                    <View style={styles.lvlBadge}>
                      <GameText style={styles.lvlBadgeLabel}>LVL</GameText>
                      <GameText style={styles.lvlBadgeNum}>{owned.level}</GameText>
                    </View>
                    <View style={styles.cardBarTrack}>
                      <View style={[styles.cardBarFillGreen, { width: `${pct}%` }]} />
                      <GameText style={styles.cardBarCount}>
                        {owned.cards}/{cost.cards}
                      </GameText>
                    </View>
                    {upgradable && (
                      <View style={styles.cardUpArrow}>
                        <GameText style={styles.cardUpText}>▲</GameText>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}

            {teaserHeroes.map((heroId) => {
              const { unlockArena } = getHeroUnlockRequirement(heroId);
              return (
                <TouchableOpacity
                  key={`teaser-${heroId}`}
                  style={[styles.lockTile, { borderColor: `${RARITY_STYLE[rarityKey(heroId)].color}66` }]}
                  onPress={() => selectUnit(heroId)}
                  activeOpacity={0.82}
                >
                  <LinearGradient colors={LOCKED_GRAD} style={styles.tileFill} pointerEvents="none" />
                  <Image source={CREW_PORTRAITS[heroId]} style={styles.teaserImg} resizeMode="contain" />
                  <View style={styles.lockChip}>
                    <WhiteLockIcon size={s(18)} />
                  </View>
                  <GameText style={styles.lockReason}>
                    Reach{'\n'}
                    {unlockArena >= 28 ? `Mad Max ${unlockArena - 27}` : `Arena ${unlockArena + 1}`}
                  </GameText>
                </TouchableOpacity>
              );
            })}
          </View>

          <LinearGradient
            colors={['#0C1128', '#151B3D']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.band}
          >
            <GameText style={styles.bandTitle}>Collection</GameText>
            <View style={styles.bandTrack}>
              <View style={[styles.bandFill, { width: `${(ownedUnits.length / Math.max(1, ALL_HERO_IDS.length)) * 100}%` }]} />
            </View>
            <GameText style={styles.bandCount}>
              {ownedUnits.length}/{ALL_HERO_IDS.length}
            </GameText>
          </LinearGradient>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.collRow, { flexDirection: 'row', flexWrap: 'wrap', paddingBottom: 14 }]}>
            {ALL_HERO_IDS.map((heroId) => {
              const u = ownedUnits.find((o) => o.defId === heroId);
              const isEq = equippedIds.includes(heroId);
              const isSelected = selectedUnitId === heroId;
              if (!u) {
                const { unlockArena, unlockCoins } = getHeroUnlockRequirement(heroId);
                const arenaMet = arenaIndex >= unlockArena;
                return (
                  <TouchableOpacity
                    key={heroId}
                    style={[
                      styles.collTile,
                      styles.collTileLocked,
                      { borderColor: `${RARITY_STYLE[rarityKey(heroId)].color}66` },
                      arenaMet && styles.collTileBuyable,
                      isSelected && styles.collTileSelected,
                    ]}
                    onPress={() => selectUnit(heroId)}
                    activeOpacity={0.85}
                  >
                    <Image source={CREW_PORTRAITS[heroId]} style={[styles.collImg, { opacity: arenaMet ? 0.6 : 0.32 }]} resizeMode="contain" />
                    <View style={styles.collFoot}>
                      {arenaMet ? (
                        <IconLabel icon="coin" size={s(11)} textStyle={styles.collFootText} TextComponent={GameText} numberOfLines={1}>
                          {unlockCoins}
                        </IconLabel>
                      ) : (
                        <GameText style={styles.collFootText} numberOfLines={1}>
                          {unlockArena >= 28 ? `Mad Max ${unlockArena - 27}` : `Arena ${unlockArena + 1}`}
                        </GameText>
                      )}
                    </View>
                    <View style={styles.collLockBadge}>
                      <WhiteLockIcon size={s(11)} />
                    </View>
                  </TouchableOpacity>
                );
              }
              const cost = getUpgradeCost(u.level);
              return (
                <TouchableOpacity
                  key={heroId}
                  style={[
                    styles.collTile,
                    isEq && styles.collTileEquipped,
                    isSelected && styles.collTileSelected,
                  ]}
                  onPress={() => selectUnit(heroId)}
                  activeOpacity={0.85}
                >
                  <LinearGradient colors={RARITY_GRAD[rarityKey(heroId)]} style={styles.tileFill} pointerEvents="none" />
                  <Image source={CREW_PORTRAITS[heroId]} style={styles.collImg} resizeMode="contain" />
                  <View style={styles.collLvl}>
                    <GameText style={styles.collLvlText}>{u.level}</GameText>
                  </View>
                  <View style={styles.collFoot}>
                    <GameText style={styles.collFootText} numberOfLines={1}>
                      {u.cards}/{cost.cards}
                    </GameText>
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </ScrollView>
      </LinearGradient>

      {/* ================= TRAIN / UPGRADE MODAL ================= */}
      <Modal
        visible={showUpgradeModal && !!selectedOwned && !!selectedNextStats && !!selectedCost}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setShowUpgradeModal(false)}
      >
        <View style={styles.modalBackdrop}>
          {selectedOwned && selectedDef && selectedStats && selectedNextStats && selectedCost && (
            <View style={[styles.modalCard, styles.trainCard, { maxHeight: upgradeModalMaxHeight }]}>
              <View style={styles.modalHeader}>
                <GameText style={styles.modalTitle}>Train</GameText>
                <TouchableOpacity
                  style={styles.modalClose}
                  onPress={() => setShowUpgradeModal(false)}
                  activeOpacity={0.85}
                  accessibilityLabel="Close upgrade"
                >
                  <GameText style={styles.modalCloseText}>✕</GameText>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalScroll} contentContainerStyle={styles.modalScrollContent} showsVerticalScrollIndicator={false}>
                <View style={styles.trainSummary}>
                  <View style={styles.trainPortraitFrame}>
                    <Image source={CREW_PORTRAITS[selectedOwned.defId]} style={styles.trainPortrait} resizeMode="contain" />
                    <View style={styles.trainLvlBadge}>
                      <GameText style={styles.trainLvlText}>LVL {selectedOwned.level}</GameText>
                    </View>
                  </View>
                  <View style={styles.trainInfo}>
                    <GameText style={styles.trainName}>{selectedDef.name}</GameText>
                    <View style={styles.trainSpeedRow}>
                      <GameText style={styles.trainSpeedLabel}>HEALTH</GameText>
                      <GameText style={styles.trainSpeedValue}>
                        {selectedStats.hp} → {selectedNextStats.hp}
                      </GameText>
                    </View>
                    <View style={styles.trainSpeedRow}>
                      <GameText style={styles.trainSpeedLabel}>DAMAGE</GameText>
                      <GameText style={styles.trainSpeedValue}>
                        {selectedStats.damage} → {selectedNextStats.damage}
                      </GameText>
                    </View>
                  </View>
                </View>

                <View style={styles.trainRow}>
                  <View style={styles.trainLvlBox}>
                    <GameText style={styles.trainLvlBoxText}>
                      Lvl.{selectedOwned.level}  →  Lvl.{selectedOwned.level + 1}
                    </GameText>
                    <View style={styles.trainCardsTrack}>
                      <View
                        style={[
                          styles.trainCardsFill,
                          { width: `${Math.min(100, (selectedOwned.cards / Math.max(1, selectedCost.cards)) * 100)}%` },
                        ]}
                      />
                      <GameText style={styles.trainCardsText}>
                        {selectedOwned.cards}/{selectedCost.cards}
                      </GameText>
                    </View>
                  </View>
                  <View style={styles.trainCostBox}>
                    <GameText style={styles.trainCostLabel}>UPGRADE COST</GameText>
                    <IconLabel icon="coin" size={s(18)} textStyle={styles.trainCostValue} TextComponent={GameText}>
                      {selectedCost.coins}
                    </IconLabel>
                    <GameText style={styles.trainCostSub}>
                      {coins} available
                    </GameText>
                  </View>
                </View>

                <View style={styles.trainMeters}>
                  <View style={styles.trainMeterLabelRow}>
                    <GameText style={styles.trainMeterSide}>Lvl.{selectedOwned.level}</GameText>
                    <GameText style={styles.trainMeterSide}>Lvl.{maxLevel}</GameText>
                  </View>
                  <View style={styles.trainMeterTrack}>
                    <View
                      style={[
                        styles.trainMeterFill,
                        { width: `${Math.min(100, ((selectedOwned.level - 1) / Math.max(1, maxLevel - 1)) * 100)}%` },
                      ]}
                    />
                    <View
                      style={[
                        styles.trainMeterKnob,
                        { left: `${Math.min(100, ((selectedOwned.level - 1) / Math.max(1, maxLevel - 1)) * 100)}%` },
                      ]}
                    />
                  </View>
                </View>
              </ScrollView>

              <TouchableOpacity
                style={[styles.trainConfirm, !selectedUpgradeAvailable && { opacity: 0.55 }]}
                activeOpacity={0.88}
                onPress={() => {
                  if (!selectedUpgradeAvailable) return;
                  onUpgradeUnit(selectedOwned.defId);
                  setShowUpgradeModal(false);
                  setNoticeMsg(null);
                }}
              >
                <LinearGradient colors={['#8CE44F', '#4CB61E']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.trainConfirmFill}>
                  <IconLabel icon="coin" size={s(18)} before="Upgrade" textStyle={styles.trainConfirmText} TextComponent={GameText}>
                    {selectedCost.coins}
                  </IconLabel>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>

      {/* ================= PICK UNIT FOR EMPTY SLOT ================= */}
      <Modal
        visible={pickingSlotIdx !== null}
        transparent
        statusBarTranslucent
        navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setPickingSlotIdx(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <GameText style={styles.modalTitle}>Equip Unit</GameText>
              <TouchableOpacity style={styles.modalClose} onPress={() => setPickingSlotIdx(null)} activeOpacity={0.85}>
                <GameText style={styles.modalCloseText}>✕</GameText>
              </TouchableOpacity>
            </View>
            <GameText style={styles.modalSubtitle}>
              Slot {pickingSlotIdx !== null ? pickingSlotIdx + 1 : ''} • choose from your crew
            </GameText>
            <ScrollView style={styles.modalScroll} contentContainerStyle={styles.pickGrid} showsVerticalScrollIndicator={false}>
              {ownedUnits.map((u) => {
                const already = equippedIds.includes(u.defId);
                return (
                  <TouchableOpacity
                    key={u.defId}
                    style={[styles.pickTile, already && { opacity: 0.35 }]}
                    disabled={already}
                    onPress={() => {
                      if (pickingSlotIdx !== null) {
                        onEquipSlot(pickingSlotIdx, u.defId);
                        setPickingSlotIdx(null);
                      }
                    }}
                    activeOpacity={0.85}
                  >
                    <Image source={CREW_PORTRAITS[u.defId]} style={styles.pickImg} resizeMode="contain" />
                    <View style={styles.pickLvl}>
                      <GameText style={styles.pickLvlText}>{u.level}</GameText>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= CARD INVENTORY ================= */}
      <Modal visible={showCardsModal} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={() => setShowCardsModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: cardsModalMaxHeight }]}>
            <View style={styles.modalHeader}>
              <GameText style={styles.modalTitle}>🃏 Hero Cards</GameText>
              <TouchableOpacity style={styles.modalClose} onPress={() => setShowCardsModal(false)} activeOpacity={0.85}>
                <GameText style={styles.modalCloseText}>✕</GameText>
              </TouchableOpacity>
            </View>
            <GameText style={styles.modalSubtitle}>{totalCards} cards collected</GameText>
            <ScrollView
              style={[styles.modalScroll, { maxHeight: cardsListMaxHeight }]}
              contentContainerStyle={styles.cardsList}
              showsVerticalScrollIndicator={false}
            >
              {ALL_HERO_IDS.map((heroId) => {
                const owned = ownedUnits.find((o) => o.defId === heroId);
                const cost = owned ? getUpgradeCost(owned.level) : null;
                const ready = owned ? canUpgradeUnit(owned, coins) : false;
                return (
                  <TouchableOpacity
                    key={heroId}
                    style={[styles.cardListRow, !owned && { opacity: 0.55 }]}
                    activeOpacity={0.85}
                    onPress={() => {
                      setShowCardsModal(false);
                      selectUnit(heroId);
                    }}
                  >
                    <Image source={CREW_PORTRAITS[heroId]} style={styles.cardListImg} resizeMode="contain" />
                    <View style={{ flex: 1 }}>
                      <GameText style={styles.cardListName}>{unitDef(heroId)?.name}</GameText>
                      <Text style={styles.cardListSub}>{owned ? `Lvl. ${owned.level}` : 'Locked'}</Text>
                    </View>
                    <View style={[styles.cardCountBadge, ready && styles.cardCountReady]}>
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
  root: { flex: 1, flexDirection: 'row', backgroundColor: '#101A44' },
  fillAbs: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  tileFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },

  // ================= LEFT PANE =================
  leftPane: { flex: 0.46, overflow: 'hidden', paddingHorizontal: 10, paddingTop: 8, paddingBottom: 6 },
  showcasePane: {
    flex: 0.30, overflow: 'hidden', paddingHorizontal: 10, paddingTop: 8, paddingBottom: 8,
    backgroundColor: '#0B1024', borderRightWidth: 1.5, borderRightColor: 'rgba(120,150,255,0.18)',
  },
  showcaseStage: {
    flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 8,
  },
  showcaseGlow: {
    position: 'absolute', width: '82%', aspectRatio: 1, borderRadius: 999,
    borderWidth: 2,
  },
  showcaseSprite: { width: '92%', height: '92%' },
  detailPane: {
    flex: 0.30, overflow: 'hidden', paddingHorizontal: 10, paddingTop: 8, paddingBottom: 6,
    backgroundColor: '#121836', borderRightWidth: 1.5, borderRightColor: 'rgba(120,150,255,0.18)',
  },
  leftBg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  leftTint: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },

  leftTopBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, zIndex: 5 },
  backBtn: {
    width: 34, height: 30, borderRadius: 8, backgroundColor: '#2B3350',
    borderWidth: 2, borderBottomWidth: 4, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  backIcon: { color: '#FFFFFF', fontSize: 16, lineHeight: 18 },
  leftTitlePill: {
    paddingHorizontal: 9, paddingVertical: 3, borderRadius: 7,
    backgroundColor: 'rgba(12,16,34,0.85)', borderWidth: 2, borderColor: SOFT_EDGE,
  },
  leftTitleText: { color: '#BFD4FF', fontSize: 9, letterSpacing: 1.2 },
  pillRow: { flexDirection: 'row', gap: 5, marginLeft: 'auto' },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 9,
    backgroundColor: 'rgba(10,14,30,0.82)', borderWidth: 2, borderColor: SOFT_EDGE,
  },
  pillIcon: { fontSize: 11 },
  pillText: { color: '#FFFFFF', fontSize: 10.5 },

  detailScroll: { flex: 1, zIndex: 3 },
  detailContent: { gap: 5, paddingTop: 5, paddingBottom: 3 },

  banner: {
    flexDirection: 'row', overflow: 'hidden', backgroundColor: '#1A2250',
    borderRadius: 8, borderWidth: 1.5, borderColor: 'rgba(120,150,255,0.25)',
  },
  bannerSlash: { width: 6, alignSelf: 'stretch' },
  bannerBody: { flex: 1, paddingVertical: 4, paddingLeft: 9, paddingRight: 8, gap: 1 },
  bannerRarity: { fontSize: 8.5, letterSpacing: 1.1 },
  bannerName: { color: '#FFFFFF', fontSize: 17, letterSpacing: 0.2, lineHeight: 20 },
  bannerLevel: { color: '#C7D2FE', fontSize: 9 },

  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroSpriteWrap: { width: 88, height: 96, justifyContent: 'center', alignItems: 'center' },
  heroSprite: { width: 88, height: 96 },
  statCol: { flex: 1, gap: 4 },
  statRow: {
    backgroundColor: '#1A2250', borderRadius: 8,
    paddingHorizontal: 8, paddingTop: 3, paddingBottom: 5,
    borderWidth: 1.5, borderColor: 'rgba(120,150,255,0.18)',
  },
  statTrack: {
    height: 5, borderRadius: 3, marginTop: 3,
    backgroundColor: 'rgba(5,8,24,0.7)', overflow: 'hidden',
  },
  statFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 },
  statLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statIcon: { fontSize: 9 },
  statLabel: { color: '#C9D6F5', fontSize: 7.5, letterSpacing: 0.6 },
  statValue: { color: '#FFFFFF', fontSize: 13.5, lineHeight: 16 },
  statValueSmall: { color: '#FFFFFF', fontSize: 11, lineHeight: 14 },
  statGain: { color: '#7AF53C', fontSize: 11 },

  cardBar: {
    height: 20, borderRadius: 6, backgroundColor: '#1D2A16',
    borderWidth: 2, borderColor: SOFT_EDGE, overflow: 'hidden',
    justifyContent: 'center', alignItems: 'center',
  },
  cardBarFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#5BC72A' },
  cardBarArrow: {
    position: 'absolute', left: 2, top: 0, bottom: 0, width: 20,
    justifyContent: 'center', alignItems: 'center',
  },
  cardBarArrowText: { color: '#0B0F18', fontSize: 10 },
  cardBarText: { color: '#FFFFFF', fontSize: 11.5 },

  actionRow: { flexDirection: 'row', alignItems: 'stretch', gap: 6 },
  upgradeBtn: {
    flex: 1, overflow: 'hidden', borderRadius: 8,
    borderWidth: 2, borderBottomWidth: 4, borderColor: SOFT_EDGE,
  },
  upgradeBtnDim: { opacity: 0.72 },
  upgradeBtnFill: { paddingVertical: 7, justifyContent: 'center', alignItems: 'center' },
  upgradeBtnText: { color: '#FFFFFF', fontSize: 14, letterSpacing: 0.2 },
  infoBtn: {
    width: 40, borderRadius: 8, backgroundColor: '#2E8FE0',
    borderWidth: 2, borderBottomWidth: 4, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  infoBtnText: { color: '#FFFFFF', fontSize: 14 },

  blurbBox: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    backgroundColor: '#2F7AD6', borderRadius: 8,
    borderWidth: 2, borderBottomWidth: 4, borderColor: SOFT_EDGE,
    paddingHorizontal: 7, paddingVertical: 6,
  },
  blurbIconWrap: {
    width: 30, height: 32, borderRadius: 6, backgroundColor: '#0E1B3A',
    borderWidth: 2, borderColor: SOFT_EDGE, justifyContent: 'center', alignItems: 'center',
  },
  blurbIcon: { width: 24, height: 26 },
  blurbText: { flex: 1, color: '#FFFFFF', fontSize: 9.5, lineHeight: 12.5, fontWeight: '800' },

  equipPanel: {
    gap: 3, padding: 5, borderRadius: 8,
    backgroundColor: 'rgba(10,14,30,0.8)', borderWidth: 1.5, borderColor: 'rgba(120,150,255,0.4)',
  },
  equipPanelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  equipPanelTitle: { color: '#BFD4FF', fontSize: 8, letterSpacing: 0.7 },
  unequipBtn: {
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6,
    backgroundColor: '#B4232D', borderWidth: 1.5, borderBottomWidth: 3, borderColor: SOFT_EDGE,
  },
  unequipText: { color: '#FFFFFF', fontSize: 7.5 },
  slotChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  slotChip: {
    minWidth: 58, flexGrow: 1, flexBasis: '18%', paddingVertical: 2, borderRadius: 6,
    backgroundColor: '#2E62C9', borderWidth: 1.5, borderBottomWidth: 3, borderColor: SOFT_EDGE,
    alignItems: 'center',
  },
  slotChipSwap: { backgroundColor: '#8A6A16' },
  slotChipActive: { backgroundColor: '#3C4A70' },
  slotChipText: { color: '#FFFFFF', fontSize: 7.5 },
  slotChipSub: { color: '#D7E3FF', fontSize: 6.5, letterSpacing: 0.4 },
  equipCta: {
    paddingVertical: 6, borderRadius: 8, backgroundColor: '#2E8FE0',
    borderWidth: 2, borderBottomWidth: 4, borderColor: SOFT_EDGE, alignItems: 'center',
  },
  equipCtaText: { color: '#FFFFFF', fontSize: 11 },

  realBoatWrap: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  realTopRoof: { width: 210, height: 68, marginBottom: -4, zIndex: 3 },
  brickInterior: {
    width: 176, borderWidth: 7, borderColor: '#A9792A', borderRadius: 7,
    paddingHorizontal: 8, paddingVertical: 5, justifyContent: 'space-around',
    overflow: 'hidden', zIndex: 2,
  },
  realHullTracks: { width: 224, height: 122, marginTop: -6, zIndex: 4 },
  shelfRow: { flexDirection: 'row', justifyContent: 'space-around' },
  shelfSpot: { width: 68, height: 48, alignItems: 'center', justifyContent: 'flex-end' },
  cutawayUnitImg: { width: 42, height: 42, marginBottom: -3 },
  woodShelf: {
    width: 58, height: 7, backgroundColor: '#b45309', borderRadius: 2,
    borderWidth: 1.5, borderColor: '#6E3A0E',
  },
  shelfGear: { width: 12, height: 6, backgroundColor: '#52525b', borderBottomLeftRadius: 6, borderBottomRightRadius: 6 },

  noticeOverlay: { position: 'absolute', top: 44, left: 10, right: 10, zIndex: 20 },
  noticePill: {
    backgroundColor: 'rgba(127, 29, 29, 0.96)', borderWidth: 2, borderColor: '#f87171',
    borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6,
  },
  noticeText: { color: '#FECACA', fontSize: 10.5, textAlign: 'center' },

  // ================= HERO DETAIL =================
  heroPane: { flex: 0.6, overflow: 'hidden', paddingHorizontal: 12, paddingTop: 8, paddingBottom: 10 },
  checker: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row', flexWrap: 'wrap' },
  checkerCell: { width: '10%', aspectRatio: 1 },
  checkerCellOn: { backgroundColor: 'rgba(255,255,255,0.035)' },
  heroTopBar: { flexDirection: 'row', alignItems: 'center', gap: 10, zIndex: 5 },
  heroBackBtn: {
    width: 62, height: 38, borderRadius: 10, backgroundColor: '#3A4580',
    borderWidth: 1.5, borderBottomWidth: 4, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center', marginRight: 6,
  },
  heroPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingLeft: 4, paddingRight: 12, height: 32, borderRadius: 10,
    backgroundColor: 'rgba(8,12,40,0.75)', borderWidth: 1.5, borderColor: 'rgba(120,150,255,0.25)',
  },
  heroPillEmoji: { fontSize: 18 },
  heroPillText: { color: '#FFFFFF', fontSize: 17 },

  heroMain: { flex: 1, flexDirection: 'row', gap: 12, marginTop: 8 },
  heroLeftCol: { flex: 1.05, alignItems: 'center' },
  nameBanner: { alignSelf: 'stretch', marginLeft: -12, paddingLeft: 16, paddingVertical: 4, marginBottom: 2 },
  nameBannerBg: {
    position: 'absolute', top: 0, bottom: 0, left: -20, right: '8%',
    backgroundColor: '#0B0E24', transform: [{ skewX: '-16deg' }],
  },
  nameRarity: { fontSize: 13, letterSpacing: 1, transform: [{ rotate: '-4deg' }], alignSelf: 'flex-start' },
  nameText: { color: '#FFFFFF', fontSize: 25, lineHeight: 28, letterSpacing: 0.5 },
  nameLevel: { color: '#FFFFFF', fontSize: 14 },

  heroSpriteBox: { flex: 1, alignSelf: 'stretch', justifyContent: 'flex-end', alignItems: 'center', minHeight: 90 },
  heroGlow: { position: 'absolute', top: '6%', bottom: '6%', aspectRatio: 1, borderRadius: 999 },
  heroShadow: {
    position: 'absolute', bottom: 6, width: '46%', height: 14, borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  heroSpriteImg: { width: '100%', height: '100%' },

  heroCardBar: {
    alignSelf: 'stretch', marginLeft: 18, marginTop: 8, height: 24, borderRadius: 7,
    backgroundColor: 'rgba(8,12,40,0.7)', borderWidth: 1.5, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  heroCardFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 6, backgroundColor: '#4CD137' },
  heroCardText: { color: '#FFFFFF', fontSize: 14 },
  heroCardArrow: {
    position: 'absolute', left: -18, top: -6, width: 32, height: 34, borderRadius: 8,
    backgroundColor: '#3FAE19', borderWidth: 1.5, borderBottomWidth: 3, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  heroCardArrowText: { color: '#FFFFFF', fontSize: 15 },
  heroActionRow: { flexDirection: 'row', alignSelf: 'stretch', gap: 8, marginTop: 10 },
  heroUpgradeBtn: {
    flex: 1, borderRadius: 10, overflow: 'hidden',
    borderWidth: 1.5, borderBottomWidth: 4, borderColor: SOFT_EDGE,
  },
  heroUpgradeFill: { paddingVertical: 9, alignItems: 'center', justifyContent: 'center' },
  heroUpgradeText: { color: '#FFFFFF', fontSize: 20, letterSpacing: 0.3 },
  heroInfoBtn: {
    width: 52, borderRadius: 10, backgroundColor: '#2E8FE0',
    borderWidth: 1.5, borderBottomWidth: 4, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  heroInfoText: { color: '#FFFFFF', fontSize: 18 },

  heroStatsCol: { flex: 1, gap: 7, justifyContent: 'flex-start', paddingTop: 4 },
  statTile: { flexDirection: 'row', alignItems: 'center', minHeight: 46, paddingLeft: 2 },
  statTileBg: {
    position: 'absolute', top: 0, bottom: 0, left: 20, right: 0, borderRadius: 6,
    backgroundColor: 'rgba(8,11,36,0.82)', transform: [{ skewX: '-8deg' }],
  },
  statTileIcon: { fontSize: 26, width: 40, textAlign: 'center' },
  statTileBody: { flex: 1, paddingLeft: 8, paddingVertical: 3 },
  statTileLabel: { color: '#C9D3F2', fontSize: 10, letterSpacing: 0.6 },
  statTileValue: { color: '#FFFFFF', fontSize: 19, lineHeight: 22 },
  statTileGain: { color: '#6CF03A', fontSize: 17 },

  descBubble: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12,
    backgroundColor: '#1F7BEA', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8,
    borderWidth: 1.5, borderBottomWidth: 4, borderColor: SOFT_EDGE,
  },
  descNotch: {
    position: 'absolute', top: -9, left: 60, width: 18, height: 18,
    backgroundColor: '#1F7BEA', transform: [{ rotate: '45deg' }],
  },
  descIconWrap: {
    width: 40, height: 40, borderRadius: 9, backgroundColor: '#0E3E86',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)', justifyContent: 'center', alignItems: 'center',
  },
  descIcon: { width: 34, height: 36 },
  descDivider: { width: 2, alignSelf: 'stretch', backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 1 },
  descText: { flex: 1, color: '#FFFFFF', fontSize: 12.5, lineHeight: 16 },

  // ================= RIGHT PANE =================
  rightPanel: { flex: 0.54, paddingHorizontal: 12, paddingVertical: 8 },
  rightPanelCompact: { flex: 0.40, paddingHorizontal: 10, paddingVertical: 8 },
  rightHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  rightTitle: { color: '#FFFFFF', fontSize: 20, letterSpacing: 0.3 },
  homeBtn: {
    width: 44, height: 34, borderRadius: 8, backgroundColor: '#EAF1FF',
    borderWidth: 2, borderBottomWidth: 4, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  rightScroll: { paddingBottom: 8 },

  cardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  unitCard: {
    width: 96, height: 96, borderRadius: 10, backgroundColor: '#1E2A5E',
    borderWidth: 1.5, borderBottomWidth: 3.5, borderColor: SOFT_EDGE, overflow: 'hidden',
  },
  unitCardSelected: { borderColor: '#4FD5FF' },
  cardFace: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    borderRadius: 8, overflow: 'hidden',
  },
  cardHalo: {
    position: 'absolute', top: 8, width: 70, height: 70, borderRadius: 35,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  cardPortrait: { width: 66, height: 66, marginBottom: 12 },
  lvlBadge: {
    position: 'absolute', top: 2, right: 2, flexDirection: 'row', alignItems: 'center', gap: 2,
    backgroundColor: '#F4F7FF', borderRadius: 5, paddingHorizontal: 3, paddingVertical: 0,
    borderWidth: 1.5, borderColor: SOFT_EDGE,
  },
  lvlBadgeLabel: { color: '#243049', fontSize: 6.5 },
  lvlBadgeNum: { color: '#0B0F18', fontSize: 9.5 },
  cardBarTrack: {
    position: 'absolute', bottom: 3, left: 3, right: 3, height: 16, borderRadius: 4,
    backgroundColor: 'rgba(5,10,30,0.6)', borderWidth: 1, borderColor: SOFT_EDGE,
    overflow: 'hidden', justifyContent: 'center', alignItems: 'center',
  },
  cardBarFillGreen: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#4CD137' },
  cardBarCount: { color: '#FFFFFF', fontSize: 9.5 },
  cardUpArrow: {
    position: 'absolute', bottom: 1, left: 1, width: 18, height: 18, borderRadius: 4,
    backgroundColor: '#57C43B', borderWidth: 1.5, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  cardUpText: { color: '#FFFFFF', fontSize: 9 },

  lockTile: {
    width: 96, height: 96, borderRadius: 10, backgroundColor: '#1B2450', overflow: 'hidden',
    borderWidth: 1.5, borderBottomWidth: 3.5, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center', gap: 3, paddingHorizontal: 4,
  },
  lockReason: { color: '#DCE6FF', fontSize: 8.5, textAlign: 'center', lineHeight: 10.5 },
  lockHint: { color: '#FFD24A', fontSize: 6.5, letterSpacing: 0.5, marginTop: 1 },
  lockChip: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center', alignItems: 'center',
  },
  teaserImg: { position: 'absolute', width: 80, height: 80, opacity: 0.22 },
  emptyTile: {
    width: 96, height: 96, borderRadius: 10, backgroundColor: 'rgba(60,90,200,0.22)',
    borderWidth: 2, borderBottomWidth: 4, borderColor: '#7FA8FF', borderStyle: 'dashed',
    justifyContent: 'center', alignItems: 'center',
  },
  emptyPlusDisc: {
    width: 36, height: 36, borderRadius: 18, marginBottom: 3,
    backgroundColor: '#FFC21A', borderWidth: 1.5, borderBottomWidth: 3, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  emptyPlus: { color: '#FFFFFF', fontSize: 22, lineHeight: 24 },
  emptyLabel: { color: '#D7E3FF', fontSize: 9 },

  band: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3, marginTop: 8,
    borderWidth: 2, borderColor: SOFT_EDGE,
  },
  bandTitle: { color: '#FFD24A', fontSize: 13 },
  bandTrack: {
    flex: 1, height: 6, marginHorizontal: 10, borderRadius: 3,
    backgroundColor: 'rgba(5,8,24,0.7)', overflow: 'hidden',
  },
  bandFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3, backgroundColor: '#FFC21A' },
  bandCount: { color: '#C7D2FE', fontSize: 9 },

  collRow: { gap: 6, paddingVertical: 6, paddingRight: 6 },
  collTile: {
    width: 58, height: 62, borderRadius: 8, backgroundColor: '#1E2A5E',
    borderWidth: 2, borderBottomWidth: 4, borderColor: SOFT_EDGE,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  collTileEquipped: { borderColor: '#FFD24A' },
  collTileLocked: { backgroundColor: '#182050' },
  collTileBuyable: { backgroundColor: '#24306E' },
  collTileSelected: { borderColor: '#4FD5FF' },
  collImg: { width: 42, height: 42, marginBottom: 8 },
  collLvl: {
    position: 'absolute', top: 1, right: 1, minWidth: 13, height: 13, borderRadius: 4,
    backgroundColor: '#F4F7FF', borderWidth: 1.5, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 1,
  },
  collLvlText: { color: '#0B0F18', fontSize: 7.5 },
  collFoot: {
    position: 'absolute', bottom: 1, left: 1, right: 1, height: 13,
    borderRadius: 3, backgroundColor: 'rgba(11,15,24,0.72)',
    justifyContent: 'center', alignItems: 'center',
  },
  collFootText: { color: '#FFFFFF', fontSize: 7.5 },
  collLockBadge: {
    position: 'absolute', top: 2, left: 2, width: 15, height: 15, borderRadius: 4,
    backgroundColor: 'rgba(11,15,24,0.72)', justifyContent: 'center', alignItems: 'center',
  },

  // ================= MODALS =================
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(6,10,24,0.84)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: {
    width: '92%', maxWidth: 470, backgroundColor: '#26316B', borderRadius: 14,
    borderWidth: 2.5, borderBottomWidth: 6, borderColor: '#0B0F18',
    padding: 12, gap: 8,
  },
  trainCard: { flexShrink: 1 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { color: '#FFFFFF', fontSize: 19, letterSpacing: 0.3 },
  modalClose: {
    width: 30, height: 28, borderRadius: 7, backgroundColor: '#3A4A8C',
    borderWidth: 2, borderBottomWidth: 4, borderColor: '#0B0F18',
    justifyContent: 'center', alignItems: 'center',
  },
  modalCloseText: { color: '#FFFFFF', fontSize: 12 },
  modalSubtitle: { color: '#C7D2FE', fontSize: 9.5 },
  modalScroll: { flexShrink: 1 },
  modalScrollContent: { gap: 8 },

  trainSummary: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8,
    backgroundColor: '#1B2450', borderRadius: 10, borderWidth: 2, borderColor: '#0B0F18',
  },
  trainPortraitFrame: {
    width: 62, height: 62, borderRadius: 8, backgroundColor: '#57C43B',
    borderWidth: 2.5, borderColor: '#0B0F18', justifyContent: 'center', alignItems: 'center',
  },
  trainPortrait: { width: 52, height: 52 },
  trainLvlBadge: {
    position: 'absolute', top: -6, left: -4, backgroundColor: '#2E8FE0',
    borderRadius: 4, borderWidth: 1.5, borderColor: '#0B0F18', paddingHorizontal: 3,
  },
  trainLvlText: { color: '#FFFFFF', fontSize: 7.5 },
  trainInfo: { flex: 1, gap: 2 },
  trainName: { color: '#FFFFFF', fontSize: 16 },
  trainSpeedRow: { flexDirection: 'row', justifyContent: 'space-between' },
  trainSpeedLabel: { color: '#C9D6F5', fontSize: 8 },
  trainSpeedValue: { color: '#FFFFFF', fontSize: 9.5 },

  trainRow: { flexDirection: 'row', gap: 8 },
  trainLvlBox: {
    flex: 1, padding: 8, borderRadius: 10, backgroundColor: '#1B2450',
    borderWidth: 2, borderColor: '#0B0F18', gap: 6, justifyContent: 'center',
  },
  trainLvlBoxText: { color: '#FFFFFF', fontSize: 11.5, textAlign: 'center' },
  trainCardsTrack: {
    height: 18, borderRadius: 5, backgroundColor: '#123A12',
    borderWidth: 2, borderColor: '#0B0F18', overflow: 'hidden',
    justifyContent: 'center', alignItems: 'center',
  },
  trainCardsFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#5BC72A' },
  trainCardsText: { color: '#FFFFFF', fontSize: 10 },
  trainCostBox: {
    width: '42%', padding: 8, borderRadius: 10, backgroundColor: '#1B2450',
    borderWidth: 2, borderColor: '#0B0F18', alignItems: 'center', gap: 2, justifyContent: 'center',
  },
  trainCostLabel: { color: '#C9D6F5', fontSize: 7.5, letterSpacing: 0.5 },
  trainCostValue: { color: '#FFD24A', fontSize: 15 },
  trainCostSub: { color: '#C7D2FE', fontSize: 7.5 },

  trainMeters: {
    padding: 8, borderRadius: 10, backgroundColor: '#1B2450',
    borderWidth: 2, borderColor: '#0B0F18', gap: 4,
  },
  trainMeterLabelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  trainMeterSide: { color: '#FFFFFF', fontSize: 9.5 },
  trainMeterTrack: {
    height: 16, borderRadius: 8, backgroundColor: '#0E1430',
    borderWidth: 2, borderColor: '#0B0F18', justifyContent: 'center',
  },
  trainMeterFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 6, backgroundColor: '#5BC72A' },
  trainMeterKnob: {
    position: 'absolute', width: 16, height: 16, borderRadius: 8, marginLeft: -8,
    backgroundColor: '#C8E86A', borderWidth: 2.5, borderColor: '#0B0F18',
  },
  trainConfirm: {
    borderRadius: 10, overflow: 'hidden',
    borderWidth: 2.5, borderBottomWidth: 5, borderColor: '#0B0F18',
  },
  trainConfirmFill: { paddingVertical: 9, alignItems: 'center' },
  trainConfirmText: { color: '#FFFFFF', fontSize: 15 },

  pickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, paddingVertical: 2 },
  pickTile: {
    width: 58, height: 58, borderRadius: 8, backgroundColor: '#57C43B',
    borderWidth: 2, borderBottomWidth: 4, borderColor: '#0B0F18',
    justifyContent: 'center', alignItems: 'center',
  },
  pickImg: { width: 44, height: 44 },
  pickLvl: {
    position: 'absolute', top: 1, right: 1, minWidth: 14, height: 14, borderRadius: 4,
    backgroundColor: '#F4F7FF', borderWidth: 1.5, borderColor: '#0B0F18',
    justifyContent: 'center', alignItems: 'center',
  },
  pickLvlText: { color: '#0B0F18', fontSize: 7.5 },

  cardsList: { gap: 5 },
  cardListRow: {
    flexDirection: 'row', alignItems: 'center', gap: 9,
    backgroundColor: '#1B2450', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 4,
    borderWidth: 1.5, borderColor: '#0B0F18',
  },
  cardListImg: { width: 30, height: 30 },
  cardListName: { color: '#FFFFFF', fontSize: 11.5 },
  cardListSub: { color: '#A9B6E0', fontSize: 9, fontWeight: '700' },
  cardCountBadge: {
    backgroundColor: '#0E1430', paddingHorizontal: 9, paddingVertical: 3,
    borderRadius: 7, borderWidth: 1.5, borderColor: '#3A4A8C',
  },
  cardCountReady: { backgroundColor: '#1F6B2A', borderColor: '#7AF53C' },
  cardCountText: { color: '#FFD24A', fontSize: 10 },
} as const;
