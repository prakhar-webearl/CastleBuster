import { GEMS_PER_CARD } from '../features/economy/gemShop';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, PanResponder, ScrollView, View } from 'react-native';
import { NATIVE_DRIVER } from '../utils/animation';
import { heroPerkText } from '../features/units/heroPerks';
import { getThrowInfo } from '../features/units/throwTypes';
import { isHeroCardClaimed } from '../features/units/heroCards';
import { TouchableOpacity } from './SoundTouchable';
import { HeroCardsModal } from './HeroCardsModal';
import { HeroCard } from './HeroCard';
import HeroTryModal from './HeroTryModal';
import RimImage from './RimImage';
import { GamePopup, PopupButton } from './GamePopup';
import { LinearGradient } from 'expo-linear-gradient';
import { FlatFill } from './FlatFill';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import unitsConfig from '../features/units/unitsConfig.json';
import {
  getHeroWorld,
  getBlastRadiusForLevel,
  ALL_HERO_IDS,
  canBuyHero,
  canUpgradeUnit,
  CASTLE_HERO_SLOTS,
  getHeroUnlockRequirement,
  getSlotUnlockState,
  HERO_POWERS,
  getUnitStatsForLevel,
  getUpgradeCost,
  SLOT_COORDS,
  OwnedUnit,
} from '../features/units/unitsRules';
import { AmmoType, ArenaPreset, BlockMaterial, CastleCell } from '../types/game';
import { getCastleCell, getColumnHeights } from '../features/castle/castleRules';
import { CASTLE_ART, ROOF_SPRITES } from './CastleView';
import { DEFAULT_RIG_BOXES, RIG_CREW_SLOTS, normalizeRigCrewBoxes, RigBoxes, rigSeatCount, getRigCellLabel } from '../features/castle/warRigsConfig';
import WarRigView, { getWarRigContainWidth, getWarRigFitWidth } from './WarRigView';
import { AppText as Text, GameText } from './GameText';
import { AMMO_CONFIGS } from '../game/castleLayouts';
import { HERO_ICONS } from '../features/units/heroIcons';
import { IconLabel, ResIcon } from './MenuIcons';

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

const CREW_PORTRAITS: Record<AmmoType, any> = {
  iron_ball: require('../../assets/heroes/castle/crew_iron_ball.webp'),
  goblin_bomber: require('../../assets/heroes/castle/crew_goblin_bomber.webp'),
  archer: require('../../assets/heroes/castle/crew_archer.webp'),
  wizard: require('../../assets/heroes/castle/crew_wizard.webp'),
  frost_golem: require('../../assets/heroes/castle/crew_frost_golem.webp'),
  pyro_drake: require('../../assets/heroes/castle/crew_pyro_drake.webp'),
  venomfin_reaver: require('../../assets/heroes/castle/crew_venomfin_reaver.webp'),
  kraken_corsair: require('../../assets/heroes/castle/crew_kraken_corsair.webp'),
  lurefin_siren: require('../../assets/heroes/castle/crew_lurefin_siren.webp'),
  scrap_raider: require('../../assets/heroes/madmax/crew_scrap_raider.webp'),
  frost_wastelander: require('../../assets/heroes/madmax/crew_frost_wastelander.webp'),
  crystal_breaker: require('../../assets/heroes/madmax/crew_crystal_breaker.webp'),
  lava_forged: require('../../assets/heroes/madmax/crew_lava_forged.webp'),
  wasteland_chief: require('../../assets/heroes/madmax/crew_wasteland_chief.webp'),
  ice_pickaxer: require('../../assets/heroes/madmax/crew_ice_pickaxer.webp'),
  arctic_harpooner: require('../../assets/heroes/madmax/crew_arctic_harpooner.webp'),
  frost_brawler: require('../../assets/heroes/madmax/crew_frost_brawler.webp'),
  steam_juggernaut: require('../../assets/heroes/madmax/crew_steam_juggernaut.webp'),
  drill_miner: require('../../assets/heroes/madmax/crew_drill_miner.webp'),
  crystal_miner: require('../../assets/heroes/madmax/crew_crystal_miner.webp'),
  sonic_striker: require('../../assets/heroes/madmax/crew_sonic_striker.webp'),
  iron_bastion: require('../../assets/heroes/madmax/crew_iron_bastion.webp'),
  plasma_gunner: require('../../assets/heroes/madmax/crew_plasma_gunner.webp'),
  amethyst_mage: require('../../assets/heroes/madmax/crew_amethyst_mage.webp'),
  scrap_cleaver: require('../../assets/heroes/madmax/crew_scrap_cleaver.webp'),
  chain_hooker: require('../../assets/heroes/madmax/crew_chain_hooker.webp'),
  magma_blaster: require('../../assets/heroes/madmax/crew_magma_blaster.webp'),
  forge_hammer: require('../../assets/heroes/madmax/crew_forge_hammer.webp'),
  molten_caster: require('../../assets/heroes/madmax/crew_molten_caster.webp'),
  crome_prophet: require('../../assets/heroes/madmax/crew_crome_prophet.webp'),
  dune_stalker: require('../../assets/heroes/madmax/crew_dune_stalker.webp'),
  water_keeper: require('../../assets/heroes/madmax/crew_water_keeper.webp'),
  magnet_scavenger: require('../../assets/heroes/madmax/crew_magnet_scavenger.webp'),
  wardrum_bruiser: require('../../assets/heroes/madmax/crew_wardrum_bruiser.webp'),
};

const BG_JUNGLE = require('../../assets/backgrounds/home_bg_jungle_dock.webp');
const HULL_SPRITES: Record<BlockMaterial, any> = {
  wood: require('../../assets/sprites/hull_and_tracks.webp'),
  stone: require('../../assets/sprites/hull_and_tracks_stone.webp'),
  reinforced: require('../../assets/sprites/hull_and_tracks_iron.webp'),
  roof: require('../../assets/sprites/hull_and_tracks.webp'),
};

/** Cutaway of the castle: room widths (design units) and the wall width under each roof piece (art px). */
const BRICK_TILE = require('../../assets/cars/rig_brick_tile.png');
const TOWER_ROOM_W = 62;
const MID_ROOM_W = 76;
// Units-page castle at size 1 (it is drawn as big as the panel allows, see cutK)
const ROOM_H = 64;
const HULL_W = 224;
const HULL_H = 122;
const ROOF_WALL_W = [88, 121, 88];

const RARITY_STYLE: Record<string, { label: string; color: string }> = {
  common: { label: 'COMMON', color: '#F0A43A' },
  rare: { label: 'RARE', color: '#4FC3FF' },
  epic: { label: 'EPIC', color: '#C77DFF' },
  legendary: { label: 'LEGENDARY', color: '#FFD24A' },
};

/** Card fills per rarity: common rust-bronze (Rust & Steel theme), rare blue, epic purple, legendary gold. */
const RARITY_GRAD: Record<string, readonly [string, string]> = {
  common: ['#D98B45', '#8A4318'],
  rare: ['#53B6FF', '#1E5BC8'],
  epic: ['#B880FF', '#6630C4'],
  legendary: ['#FFD64D', '#E0820F'],
};
const LOCKED_GRAD = ['#26586A', '#173945'] as const;
const SOFT_EDGE = 'rgba(255,255,255,0.45)';

const ROLE_LABEL: Record<string, string> = {
  tank: 'TANK',
  melee: 'MELEE',
  ranged: 'RANGED',
  mage: 'MAGE',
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
    <Rect x={3} y={11} width={18} height={14} rx={4} fill="#F8FAFC" stroke="#CBDBE1" strokeWidth={1.2} />
    <Circle cx={12} cy={17} r={2.2} fill="#102730" />
    <Path d="M12 18V21.5" stroke="#2A677E" strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

interface UnitsScreenProps {
  selectedRig?: 'castle' | 'war_rig';
  warRigBoxes?: RigBoxes;
  coins: number;
  castle: CastleCell[];
  arenaIndex: number;
  arenaTheme?: ArenaPreset['theme'];
  ownedUnits: OwnedUnit[];
  equippedIds: (AmmoType | null)[];
  /** War Rig: deck box each crew slot rides in. */
  rigCrewBoxes?: number[];
  onSeatRigCrew?: (slotIdx: number, boxIdx: number) => void;
  onEquipSlot: (slotIdx: number, unitId: AmmoType | null) => void;
  /** Claimed rewards; a hero can be bought only after its card is claimed. */
  claimedIds?: string[];
  onClaimHeroCard?: (unitId: AmmoType) => void;
  /** Castle: trade the heroes (or the empty seat) of two crew slots. */
  onSwapSlots?: (fromSlot: number, toSlot: number) => void;
  onBuyUnit: (unitId: AmmoType) => void;
  onUpgradeUnit: (unitId: AmmoType) => void;
  /** Gems, and buying the hero cards still missing for the next upgrade. */
  gems?: number;
  onBuyCards?: (unitId: AmmoType, cards: number, gemCost: number) => void;
  onOpenCastle: () => void;
  onBack: () => void;
}

export const UnitsScreen: React.FC<UnitsScreenProps> = ({
  selectedRig = 'castle',
  warRigBoxes = DEFAULT_RIG_BOXES,
  coins,
  castle,
  arenaIndex,
  arenaTheme = 'jungle',
  ownedUnits,
  equippedIds,
  rigCrewBoxes,
  onSeatRigCrew,
  onEquipSlot,
  claimedIds = [],
  onClaimHeroCard,
  onSwapSlots,
  onBuyUnit,
  onUpgradeUnit,
  gems = 0,
  onBuyCards,
  onOpenCastle,
  onBack,
}) => {
  const { s, fs, height } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const upgradeModalMaxHeight = Math.max(s(200), height - s(32));

  const [selectedUnitId, setSelectedUnitId] = useState<AmmoType | null>(null);
  // TRY: practice match with the hero shown in the detail panel
  const [tryHero, setTryHero] = useState<AmmoType | null>(null);
  const [pickingSlotIdx, setPickingSlotIdx] = useState<number | null>(null);
  const [showCardsModal, setShowCardsModal] = useState<boolean>(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  // Level-up celebration on the hero after an upgrade.
  const [levelUpFx, setLevelUpFx] = useState<{ id: AmmoType; level: number; key: number } | null>(null);
  const lvlAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!levelUpFx) return;
    lvlAnim.setValue(0);
    Animated.timing(lvlAnim, { toValue: 1, duration: 1700, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }).start(({ finished }) => {
      if (finished) setLevelUpFx((cur) => (cur && cur.key === levelUpFx.key ? null : cur));
    });
  }, [levelUpFx, lvlAnim]);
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
  // Castle heroes are only for the castle arenas, Mad Max heroes only for the War Rig.
  const fitsWorld = (id: AmmoType) => getHeroWorld(id) === (isRig ? 'madmax' : 'castle');
  const worldHeroes = ALL_HERO_IDS.filter(fitsWorld);
  const worldOwned = ownedUnits.filter((u) => fitsWorld(u.defId));
  // On the War Rig crew seats are the castle's blocks, tower windows and wings (one hero each).
  const rigBoxTotal = rigSeatCount(warRigBoxes);
  const rigBoxCount = isRig ? rigBoxTotal : undefined;
  const battleCrew = equippedIds.slice(0, isRig ? rigBoxTotal : 6);
  const inBattle = (id: AmmoType) => battleCrew.includes(id);
  const rigSeats = normalizeRigCrewBoxes(rigCrewBoxes, warRigBoxes);
  const rigOccupants: Record<number, any> = {};
  if (isRig) {
    equippedIds.forEach((id, i) => {
      if (id && i < rigBoxTotal && rigSeats[i] >= 0) rigOccupants[rigSeats[i]] = CREW_PORTRAITS[id];
    });
  }
  const heroSlotAtBox = (boxIdx: number) =>
    equippedIds.findIndex((id, i) => !!id && i < rigBoxTotal && rigSeats[i] === boxIdx);

  // Crew slot picked to move (first tap); a second tap on another box or castle spot moves it there.
  const [moveSlot, setMoveSlot] = useState<number | null>(null);

  // ---- Hold and drag a hero to another seat (castle rooms and War Rig boxes alike) ----
  // Hold a seat (~0.26 s): its hero lifts off and follows the finger; let go over another seat to
  // move it there (or swap with the hero in it). Let go without moving: it stays picked, as a tap.
  type SeatView = React.ComponentRef<typeof View>;
  type Drag = { from: number; id: AmmoType; rig: boolean; moved: boolean; captured: boolean };
  const dragRef = useRef<Drag | null>(null);
  const seatViews = useRef(new Map<string, SeatView>());
  const seatRects = useRef(new Map<number, { x: number; y: number; w: number; h: number }>());
  const dragArea = useRef<SeatView | null>(null);
  const dragOrigin = useRef({ x: 0, y: 0 });
  // The hero under the finger moves by an Animated value (no re-render per move); the screen only
  // re-renders when the seat under it changes.
  const [dragGhost, setDragGhost] = useState<{ id: AmmoType; over: number | null } | null>(null);
  const ghostPos = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const overRef = useRef<number | null>(null);
  const placeGhost = (pageX: number, pageY: number) =>
    ghostPos.setValue({ x: pageX - dragOrigin.current.x - s(34), y: pageY - dragOrigin.current.y - s(58) });
  const seatKey = (rig: boolean, i: number) => (rig ? 'r' : 'c') + i;
  const registerSeat = (rig: boolean, i: number, v: SeatView | null) => {
    if (v) seatViews.current.set(seatKey(rig, i), v);
    else seatViews.current.delete(seatKey(rig, i));
  };
  const seatAt = (x: number, y: number) => {
    let best: number | null = null;
    let bestD = Infinity;
    seatRects.current.forEach((r, i) => {
      if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) return;
      const d = Math.hypot(x - (r.x + r.w / 2), y - (r.y + r.h / 2));
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  };
  const startDrag = (rig: boolean, seat: number) => {
    const from = rig ? heroSlotAtBox(seat) : seat;
    const id = from >= 0 ? equippedIds[from] : null;
    if (!id) return false;
    dragRef.current = { from, id, rig, moved: false, captured: false };
    setMoveSlot(from);
    seatRects.current = new Map();
    dragArea.current?.measureInWindow((x, y) => { dragOrigin.current = { x, y }; });
    seatViews.current.forEach((v, key) => {
      if (key[0] !== (rig ? 'r' : 'c')) return;
      const i = Number(key.slice(1));
      v.measureInWindow((x, y, w, h) => { seatRects.current.set(i, { x, y, w, h }); });
    });
    return true;
  };
  const endDrag = (x: number | null, y: number | null) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragGhost(null);
    if (!d) return;
    const target = x === null || y === null ? null : seatAt(x, y);
    if (target === null) {
      setMoveSlot(null);
      return;
    }
    const heroName = (id: AmmoType | null) => unitDef(id)?.name ?? 'Hero';
    setMoveSlot(null);
    if (d.rig) {
      if (rigSeats[d.from] === target) return;
      const atBox = heroSlotAtBox(target);
      onSeatRigCrew?.(d.from, target);
      showNotice(atBox !== -1 ? `${heroName(d.id)} ⇄ ${heroName(equippedIds[atBox])} swapped` : `${heroName(d.id)} moved`);
      return;
    }
    if (target === d.from) return;
    const here = equippedIds[target] ?? null;
    const unlock = getSlotUnlockState(target, castle, arenaIndex);
    if (!here && unlock.status !== 'open') {
      showNotice(`🔒 ${unlock.reason} to use this spot`);
      return;
    }
    onSwapSlots?.(d.from, target);
    showNotice(here ? `${heroName(d.id)} ⇄ ${heroName(here)} swapped` : `${heroName(d.id)} moved to Floor ${SLOT_COORDS[target].row + 1}`);
  };
  // the seat let go of without dragging: keep the hero picked, as if tapped
  const releaseHold = () => {
    const d = dragRef.current;
    if (!d || d.captured) return;
    dragRef.current = null;
    setDragGhost(null);
    const name = unitDef(d.id)?.name ?? 'Hero';
    showNotice(`Drag ${name} to a spot, or tap a spot to move it`);
  };
  // (the responder is made once: it calls the latest drop code through this)
  const dragFns = useRef({ endDrag, seatAt, placeGhost });
  dragFns.current = { endDrag, seatAt, placeGhost };
  const dragPan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: () => !!dragRef.current,
      onPanResponderGrant: (e) => {
        const d = dragRef.current;
        if (!d) return;
        d.captured = true;
        dragFns.current.placeGhost(e.nativeEvent.pageX, e.nativeEvent.pageY);
        overRef.current = null;
        setDragGhost({ id: d.id, over: null });
      },
      onPanResponderMove: (e) => {
        const d = dragRef.current;
        if (!d) return;
        d.moved = true;
        const { pageX, pageY } = e.nativeEvent;
        dragFns.current.placeGhost(pageX, pageY);
        const over = dragFns.current.seatAt(pageX, pageY);
        if (over !== overRef.current) {
          overRef.current = over;
          setDragGhost({ id: d.id, over });
        }
      },
      onPanResponderRelease: (e) => dragFns.current.endDrag(e.nativeEvent.pageX, e.nativeEvent.pageY),
      onPanResponderTerminate: () => dragFns.current.endDrag(null, null),
      onPanResponderTerminationRequest: () => false,
    })
  ).current;
  // Room the castle has on the left (measured): it is scaled to fit whole, towers and wings too.
  const [rigArea, setRigArea] = useState({ w: 0, h: 0 });
  const [castleArea, setCastleArea] = useState({ w: 0, h: 0 });
  const handleRigBoxPress = (boxIdx: number) => {
    const heroName = (id: AmmoType | null) => unitDef(id)?.name ?? 'Hero';
    const atBox = heroSlotAtBox(boxIdx);
    if (moveSlot !== null && equippedIds[moveSlot]) {
      const moving = equippedIds[moveSlot];
      setMoveSlot(null);
      if (rigSeats[moveSlot] === boxIdx) {
        // Same box tapped twice: open that hero's details.
        selectUnit(moving as AmmoType);
        return;
      }
      onSeatRigCrew?.(moveSlot, boxIdx);
      showNotice(
        atBox !== -1
          ? `${heroName(moving)} ⇄ ${heroName(equippedIds[atBox])} swapped`
          : `${heroName(moving)} moved to ${getRigCellLabel(boxIdx).toLowerCase().replace(/^./, (c) => c.toUpperCase())}`
      );
      return;
    }
    if (atBox !== -1) {
      setMoveSlot(atBox);
      showNotice(`Tap a box to move ${heroName(equippedIds[atBox])} • tap again for details`);
      return;
    }
    // Empty box: equip a hero straight into it.
    const freeSlot = equippedIds.findIndex((id, i) => !id && i < rigBoxTotal);
    if (freeSlot === -1) {
      showNotice(equippedList.length >= equippedIds.length ? 'All crew slots are full' : 'Add more boxes for more crew');
      return;
    }
    onSeatRigCrew?.(freeSlot, boxIdx);
    setPickingSlotIdx(freeSlot);
  };

  // Castle: a crew slot IS a tower block (SLOT_COORDS), shown at the same place as in battle.
  const castleHeights = getColumnHeights(castle);
  // The castle on the left fills its panel: as big as fits (up to 1.35x), so heroes read clearly.
  const cutK = (() => {
    if (!castleArea.w || !castleArea.h) return 1;
    const floors = Math.max(1, ...castleHeights);
    const needH = floors * s(ROOM_H - 4) + s(46) + s(HULL_H - 6);
    return Math.max(0.8, Math.min(1.35, (castleArea.w * 0.94) / s(HULL_W), (castleArea.h * 0.96) / needH));
  })();
  const handleCastleSpotPress = (slotIdx: number) => {
    const heroName = (id: AmmoType | null) => unitDef(id)?.name ?? 'Hero';
    const here = equippedIds[slotIdx] ?? null;
    const unlock = getSlotUnlockState(slotIdx, castle, arenaIndex);
    const moving = moveSlot !== null ? equippedIds[moveSlot] : null;
    if (moveSlot !== null && moving) {
      if (moveSlot === slotIdx) {
        // Same spot tapped twice: open that hero's details.
        setMoveSlot(null);
        selectUnit(moving);
        return;
      }
      if (!here && unlock.status !== 'open') {
        showNotice(`🔒 ${unlock.reason} to use this spot`);
        return;
      }
      setMoveSlot(null);
      onSwapSlots?.(moveSlot, slotIdx);
      showNotice(
        here
          ? `${heroName(moving)} ⇄ ${heroName(here)} swapped`
          : `${heroName(moving)} moved to Floor ${SLOT_COORDS[slotIdx].row + 1}`
      );
      return;
    }
    if (here) {
      setMoveSlot(slotIdx);
      showNotice(`Tap a spot to move ${heroName(here)} • tap again for details`);
      return;
    }
    if (unlock.status !== 'open') {
      showNotice(`🔒 ${unlock.reason} to use this spot`);
      return;
    }
    setPickingSlotIdx(slotIdx);
  };

  const selectedOwned = selectedUnitId ? ownedUnits.find((u) => u.defId === selectedUnitId) : null;
  const selectedDef = unitDef(selectedUnitId);
  const selectedStats = selectedUnitId ? getUnitStatsForLevel(selectedUnitId, selectedOwned?.level ?? 1) : null;
  const selectedNextStats = selectedOwned ? getUnitStatsForLevel(selectedOwned.defId, selectedOwned.level + 1) : null;
  const selectedCost = selectedOwned ? getUpgradeCost(selectedOwned.level) : null;
  const selectedUpgradeAvailable = selectedOwned ? canUpgradeUnit(selectedOwned, coins) : false;
  const selectedEquipIndex = selectedOwned ? equippedIds.indexOf(selectedOwned.defId) : -1;
  const selectedOpenSlot = selectedOwned
    ? equippedIds.findIndex((id, i) => id === null && getSlotUnlockState(i, castle, arenaIndex, rigBoxCount).status === 'open')
    : -1;
  const selectedUnlock = selectedUnitId ? getHeroUnlockRequirement(selectedUnitId) : null;
  const selectedFits = selectedUnitId ? fitsWorld(selectedUnitId) : true;
  const selectedCanBuy = selectedUnitId && selectedFits ? canBuyHero(selectedUnitId, ownedUnits, coins, isHeroCardClaimed(selectedUnitId, claimedIds)) : false;
  // Arena reached, but the hero's card is still waiting for a claim.
  const cardReady = (id: AmmoType) =>
    fitsWorld(id) && !ownedUnits.some((u) => u.defId === id) && !isHeroCardClaimed(id, claimedIds) && arenaIndex >= getHeroUnlockRequirement(id).unlockArena;
  const selectedCardReady = selectedUnitId ? cardReady(selectedUnitId) : false;
  const selectedClaimed = selectedUnitId ? isHeroCardClaimed(selectedUnitId, claimedIds) : false;
  const selectedRarity = RARITY_STYLE[String(selectedDef?.rarity ?? 'common')] ?? RARITY_STYLE.common;

  const handlePrimaryAction = () => {
    if (!selectedUnitId || !selectedDef) return;
    if (!selectedOwned) {
      if (!selectedFits) {
        showNotice(`🔒 ${selectedDef.name} is a ${isRig ? 'Castle' : 'Mad Max'} hero. Switch to ${isRig ? 'Castle' : 'Mad Max'} to unlock.`);
      } else if (selectedCardReady) {
        onClaimHeroCard?.(selectedUnitId);
        showNotice(`🃏 ${selectedDef.name} card claimed! Unlock it for ${selectedUnlock?.unlockCoins ?? 0} Coins.`);
      } else if (selectedCanBuy) {
        setNoticeMsg(null);
        onBuyUnit(selectedUnitId);
      } else if (selectedUnlock && !selectedClaimed) {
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
  const teaserHeroes = worldHeroes.filter((id) => !ownedUnits.some((u) => u.defId === id)).slice(0, 2);

  // One hero in the collection: equipped (green foot), owned, locked, or greyed out (other world).
  const renderHeroTile = (heroId: AmmoType) => {
    const u = ownedUnits.find((o) => o.defId === heroId);
    const isEq = inBattle(heroId);
    const wrongWorld = !fitsWorld(heroId);
    const isSelected = selectedUnitId === heroId;
    if (!u) {
      const { unlockArena, unlockCoins } = getHeroUnlockRequirement(heroId);
      const ready = cardReady(heroId);
      const arenaMet = !wrongWorld && (ready || isHeroCardClaimed(heroId, claimedIds));
      return (
        <TouchableOpacity
          key={heroId}
          style={[
            styles.collTile,
            styles.collTileLocked,
            { borderColor: `${RARITY_STYLE[rarityKey(heroId)].color}66` },
            arenaMet && styles.collTileBuyable,
            isSelected && styles.collTileSelected,
            wrongWorld && styles.collTileOff,
          ]}
          onPress={() => selectUnit(heroId)}
          activeOpacity={0.85}
        >
          <Image source={HERO_ICONS[heroId]} style={[styles.collImg, { opacity: wrongWorld ? 0.8 : arenaMet ? 0.6 : 0.32 }]} resizeMode="contain" />
          <View style={[styles.collFoot, ready && styles.collFootEquipped]}>
            {ready ? (
              <GameText style={styles.collFootText} numberOfLines={1}>CLAIM</GameText>
            ) : arenaMet ? (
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
          wrongWorld && styles.collTileOff,
        ]}
        onPress={() => selectUnit(heroId)}
        activeOpacity={0.85}
      >
        <LinearGradient colors={wrongWorld ? LOCKED_GRAD : RARITY_GRAD[rarityKey(heroId)]} style={styles.tileFill} pointerEvents="none" />
        <Image source={HERO_ICONS[heroId]} style={styles.collImg} resizeMode="contain" />
        <View style={styles.collLvl}>
          <GameText style={styles.collLvlText}>{u.level}</GameText>
        </View>
        <View style={[styles.collFoot, isEq && styles.collFootEquipped]}>
          <GameText style={styles.collFootText} numberOfLines={1}>
            {isEq ? '✓ EQUIPPED' : `${u.cards}/${cost.cards}`}
          </GameText>
        </View>
      </TouchableOpacity>
    );
  };

  const isUnitSelected = Boolean(selectedUnitId && selectedDef && selectedStats);

  return (
    <View style={styles.root}>
      {isUnitSelected && selectedUnitId && selectedDef && selectedStats ? (
        <>
          {/* ================= HERO DETAIL (banner + hero + stats + blurb) ================= */}
          <View style={styles.heroPane}>
            <LinearGradient
              colors={['#2E7A96', '#1F5568', '#163F4E']}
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
              <View style={[styles.heroPill, { transform: [{ skewX: '-6deg' }] }]}>
                <ResIcon name="coin" size={s(22)} />
                <GameText style={styles.heroPillText}>{coins}</GameText>
              </View>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setShowCardsModal(true)}
                style={[styles.heroPill, { transform: [{ skewX: '-6deg' }] }]}
              >
                <Text style={styles.heroPillEmoji}>🃏</Text>
                <GameText style={styles.heroPillText}>{totalCards}</GameText>
              </TouchableOpacity>
            </View>

            <View style={styles.heroMain}>
              {/* LEFT: name banner, hero, cards, upgrade */}
              <View style={styles.heroLeftCol}>
                {/* Name plate: its own space above the hero, never under or over it */}
                <View style={[styles.nameBanner, { borderColor: selectedRarity.color }]}>
                  <GameText
                    style={String(selectedDef.name).length > 14 ? [styles.nameText, styles.nameTextLong] : styles.nameText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.7}
                  >
                    {String(selectedDef.name).toUpperCase()}
                  </GameText>
                  <View style={styles.nameTags}>
                    <View style={[styles.nameTag, { backgroundColor: selectedRarity.color }]}>
                      <GameText style={styles.nameTagDark}>{selectedRarity.label}</GameText>
                    </View>
                    <View style={[styles.nameTag, styles.nameTagLvl]}>
                      <GameText style={styles.nameTagText}>{selectedOwned ? `LVL ${selectedOwned.level}` : 'LOCKED'}</GameText>
                    </View>
                    {!selectedFits ? (
                      <View style={[styles.nameTag, styles.nameTagWarn]}>
                        <GameText style={styles.nameTagText}>{isRig ? 'CASTLE ONLY' : 'MAD MAX ONLY'}</GameText>
                      </View>
                    ) : selectedOwned ? (
                      <View style={[styles.nameTag, inBattle(selectedOwned.defId) ? styles.nameTagOn : styles.nameTagOff]}>
                        <GameText style={styles.nameTagText}>{inBattle(selectedOwned.defId) ? '✓ EQUIPPED' : 'NOT EQUIPPED'}</GameText>
                      </View>
                    ) : null}
                  </View>
                </View>

                <View style={styles.heroSpriteBox}>
                  <View style={[styles.heroGlow, { backgroundColor: `${selectedRarity.color}22` }]} />
                  <View style={styles.heroShadow} />
                  <Animated.Image
                    source={CREW_PORTRAITS[selectedUnitId]}
                    style={[
                      styles.heroSpriteImg,
                      levelUpFx && levelUpFx.id === selectedUnitId
                        ? {
                            transform: [
                              { translateY: lvlAnim.interpolate({ inputRange: [0, 0.15, 0.3, 1], outputRange: [0, -18, 0, 0] }) },
                              { scale: lvlAnim.interpolate({ inputRange: [0, 0.15, 0.3, 0.45, 1], outputRange: [1, 1.12, 0.96, 1.03, 1] }) },
                            ],
                          }
                        : null,
                    ]}
                    resizeMode="contain"
                  />
                  {levelUpFx && levelUpFx.id === selectedUnitId && (
                    <View pointerEvents="none" style={styles.lvlFxWrap}>
                      {/* golden burst ring */}
                      <Animated.View
                        style={[
                          styles.lvlRing,
                          {
                            opacity: lvlAnim.interpolate({ inputRange: [0, 0.05, 0.5], outputRange: [0, 1, 0], extrapolate: 'clamp' }),
                            transform: [{ scale: lvlAnim.interpolate({ inputRange: [0, 0.5], outputRange: [0.3, 2.2], extrapolate: 'clamp' }) }],
                          },
                        ]}
                      />
                      {/* white flash over the hero */}
                      <Animated.View
                        style={[styles.lvlFlash, { opacity: lvlAnim.interpolate({ inputRange: [0, 0.06, 0.25], outputRange: [0, 0.75, 0], extrapolate: 'clamp' }) }]}
                      />
                      {/* rising sparkles */}
                      {[-0.38, -0.2, 0, 0.18, 0.36, -0.28, 0.27].map((dx, i) => (
                        <Animated.Text
                          key={i}
                          style={[
                            styles.lvlSpark,
                            {
                              left: `${50 + dx * 100}%`,
                              opacity: lvlAnim.interpolate({ inputRange: [0, 0.1 + i * 0.03, 0.85, 1], outputRange: [0, 1, 0.8, 0], extrapolate: 'clamp' }),
                              transform: [{ translateY: lvlAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -(90 + (i % 3) * 40)] }) }],
                            },
                          ]}
                        >
                          {i % 2 ? '✦' : '★'}
                        </Animated.Text>
                      ))}
                      {/* LEVEL UP! banner */}
                      <Animated.View
                        style={[
                          styles.lvlBanner,
                          {
                            opacity: lvlAnim.interpolate({ inputRange: [0, 0.12, 0.8, 1], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }),
                            transform: [
                              { translateY: lvlAnim.interpolate({ inputRange: [0, 0.2, 1], outputRange: [20, 0, -26] }) },
                              { scale: lvlAnim.interpolate({ inputRange: [0, 0.12, 0.22, 1], outputRange: [0.4, 1.25, 1, 1] }) },
                            ],
                          },
                        ]}
                      >
                        <GameText style={styles.lvlBannerText}>LEVEL UP!</GameText>
                        <GameText style={styles.lvlBannerSub}>{`Lvl. ${levelUpFx.level - 1}  →  Lvl. ${levelUpFx.level}`}</GameText>
                      </Animated.View>
                    </View>
                  )}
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
                    value: `${getBlastRadiusForLevel(AMMO_CONFIGS[selectedUnitId]?.blastRadius ?? 0, selectedOwned?.level ?? 1, selectedUnitId)}m`,
                    gain:
                      selectedOwned && selectedOwned.level < maxLevel
                        ? getBlastRadiusForLevel(AMMO_CONFIGS[selectedUnitId]?.blastRadius ?? 0, selectedOwned.level + 1, selectedUnitId) -
                          getBlastRadiusForLevel(AMMO_CONFIGS[selectedUnitId]?.blastRadius ?? 0, selectedOwned.level, selectedUnitId)
                        : 0,
                    unit: 'm',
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
                        {st.gain > 0 ? <Text style={styles.statTileGain}> +{Math.round(st.gain * 100) / 100}{(st as { unit?: string }).unit ?? ''}</Text> : null}
                      </GameText>
                    </View>
                  </View>
                ))}

                {/* Equip / position controls */}
                {selectedOwned && !selectedFits ? (
                  <View style={styles.equipOff}>
                    <GameText style={styles.equipCtaText}>{isRig ? '🔒 CASTLE ARENAS ONLY' : '🔒 MAD MAX ONLY'}</GameText>
                  </View>
                ) : selectedOwned ? (
                  selectedEquipIndex >= 0 ? (
                    <TouchableOpacity
                      style={[styles.unequipBtn, { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 6, transform: [{ skewX: '-6deg' }] }, equippedList.length <= 1 && { opacity: 0.5 }]}
                      disabled={equippedList.length <= 1}
                      onPress={() => onEquipSlot(selectedEquipIndex, null)}
                      activeOpacity={0.85}
                    >
                      <GameText style={styles.unequipText}>UNEQUIP</GameText>
                    </TouchableOpacity>
                  ) : selectedOpenSlot >= 0 ? (
                    <TouchableOpacity
                      style={styles.equipCta}
                      onPress={() => onEquipSlot(selectedOpenSlot, selectedOwned.defId)}
                      activeOpacity={0.86}
                    >
                      <GameText style={styles.equipCtaText}>EQUIP TO SLOT {selectedOpenSlot + 1}</GameText>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.equipOff}>
                      <GameText style={styles.equipCtaText}>CREW FULL • UNEQUIP ONE</GameText>
                    </View>
                  )
                ) : null}

                {/* Card progress + Upgrade live here so the hero gets the whole left column. */}
                <View style={styles.heroStatsActions}>
                  <View style={[styles.heroCardBar, { transform: [{ skewX: '-6deg' }] }]}>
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
                        { transform: [{ skewX: '-6deg' }] },
                        (selectedOwned ? selectedUpgradeAvailable : selectedCanBuy || selectedCardReady) ? null : styles.upgradeBtnDim,
                      ]}
                      activeOpacity={0.86}
                      onPress={handlePrimaryAction}
                    >
                      <FlatFill colors={['#8CE44F', '#3FAE19']} style={styles.heroUpgradeFill}>
                        {selectedCardReady ? (
                          <GameText style={styles.heroUpgradeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>Claim Card</GameText>
                        ) : !selectedOwned && selectedFits && selectedClaimed ? (
                          <IconLabel icon="coin" size={s(16)} before="Unlock" textStyle={styles.heroUpgradeText} TextComponent={GameText} numberOfLines={1}>
                            {selectedUnlock?.unlockCoins ?? 0}
                          </IconLabel>
                        ) : (
                          <GameText style={styles.heroUpgradeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                            {selectedOwned
                              ? selectedOwned.level >= maxLevel
                                ? 'Max Level'
                                : 'Upgrade'
                              : (selectedUnlock?.unlockArena ?? 0) >= 28
                                ? `Mad Max ${(selectedUnlock?.unlockArena ?? 0) - 27}`
                                : `Arena ${(selectedUnlock?.unlockArena ?? 0) + 1}`}
                          </GameText>
                        )}
                      </FlatFill>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.tryBtn, { transform: [{ skewX: '-6deg' }] }]}
                      activeOpacity={0.86}
                      onPress={() => setTryHero(selectedUnitId as AmmoType)}
                      accessibilityRole="button"
                      accessibilityLabel="Try this hero"
                    >
                      <GameText style={styles.tryText}>▶ TRY</GameText>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>

            {/* Description bubble */}
            <View style={styles.descBubble}>
              <View style={styles.descNotch} />
              <View style={styles.descIconWrap}>
                <Image source={HERO_ICONS[selectedUnitId]} style={styles.descIcon} resizeMode="contain" />
              </View>
              <View style={styles.descDivider} />
              <View style={{ flex: 1 }}>
                {HERO_POWERS[selectedUnitId] ? (
                  <GameText style={styles.descText}>
                    <GameText style={{ color: '#FFC21A' }}>{`⚡ ${HERO_POWERS[selectedUnitId]!.name}: `}</GameText>
                    {HERO_POWERS[selectedUnitId]!.text}
                  </GameText>
                ) : null}
                {(() => {
                  // How this hero throws; heroes with a special power have less room, so only the name.
                  const info = getThrowInfo(selectedUnitId);
                  return (
                    <GameText style={styles.descText} numberOfLines={HERO_POWERS[selectedUnitId] ? 1 : 2}>
                      <GameText style={{ color: '#7DD3FC' }}>{`${info.icon} ${info.name}${HERO_POWERS[selectedUnitId] ? '' : ': '}`}</GameText>
                      {HERO_POWERS[selectedUnitId] ? '' : info.text}
                    </GameText>
                  );
                })()}
                {(() => {
                  // What this hero gets better at with each upgrade.
                  const perk = heroPerkText(selectedUnitId, selectedOwned?.level ?? 1);
                  return (
                    <GameText style={[styles.descText, { marginTop: 2 }]} numberOfLines={1}>
                      <GameText style={{ color: '#86EFAC' }}>{`⬆ ${perk.label}: `}</GameText>
                      {perk.now}
                      {perk.next ? <GameText style={{ color: '#4ADE80' }}>{`  →  ${perk.next} next level`}</GameText> : '  (MAX)'}
                    </GameText>
                  );
                })()}
              </View>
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
            colors={['rgba(26,70,86,0.86)', 'rgba(20,51,62,0.9)', 'rgba(14,35,42,0.94)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.leftTint}
            pointerEvents="none"
          />
          <View style={styles.leftTopBar}>
            <View style={[styles.leftTitlePill, { transform: [{ skewX: '-6deg' }] }]}>
              <GameText style={styles.leftTitleText}>CREW</GameText>
            </View>
            <View style={styles.pillRow}>
              <View style={[styles.pill, { transform: [{ skewX: '-6deg' }] }]}>
                <ResIcon name="coin" size={s(15)} />
                <GameText style={styles.pillText}>{coins}</GameText>
              </View>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setShowCardsModal(true)}
                style={[styles.pill, { transform: [{ skewX: '-6deg' }] }]}
              >
                <Text style={styles.pillIcon}>🃏</Text>
                <GameText style={styles.pillText}>{totalCards}</GameText>
              </TouchableOpacity>
            </View>
          </View>
          {selectedRig === 'war_rig' ? (
            <View
              ref={dragArea}
              collapsable={false}
              {...dragPan.panHandlers}
              style={styles.realBoatWrap}
              onLayout={(e) => {
                const { width: w, height: h } = e.nativeEvent.layout;
                if (Math.abs(w - rigArea.w) > 1 || Math.abs(h - rigArea.h) > 1) setRigArea({ w, h });
              }}
            >
              <WarRigView
                boxes={warRigBoxes}
                width={rigArea.w > 0 ? getWarRigContainWidth(warRigBoxes, rigArea.w * 0.96, rigArea.h * 0.97) : getWarRigFitWidth(warRigBoxes, s(420), s(410))}
                occupants={rigOccupants}
                ledgeSeats
                onPressBox={handleRigBoxPress}
                selectedIndex={dragGhost?.over ?? (moveSlot !== null ? rigSeats[moveSlot] : null)}
                onLongPressBox={(cell) => { startDrag(true, cell); }}
                onPressOutBox={releaseHold}
                registerSeat={(cell, v) => registerSeat(true, cell, v)}
              />
              {dragGhost && (
                <Animated.Image
                  pointerEvents="none"
                  source={CREW_PORTRAITS[dragGhost.id]}
                  style={{
                    position: 'absolute', zIndex: 50, left: 0, top: 0,
                    width: s(68), height: s(68), opacity: 0.95,
                    transform: [{ translateX: ghostPos.x }, { translateY: ghostPos.y }, { scale: 1.08 }],
                  }}
                  resizeMode="contain"
                />
              )}
            </View>
          ) : (
            <View
              ref={dragArea}
              collapsable={false}
              {...dragPan.panHandlers}
              style={styles.realBoatWrap}
              onLayout={(e) => {
                const { width: w, height: h } = e.nativeEvent.layout;
                if (Math.abs(w - castleArea.w) > 1 || Math.abs(h - castleArea.h) > 1) setCastleArea({ w, h });
              }}
            >
              {/* One column per tower plus the middle: the same shape as the castle in battle. */}
              <View style={styles.cutawayRow}>
                {castleHeights.map((h, col) => {
                  const roomW = s(col === 1 ? MID_ROOM_W : TOWER_ROOM_W) * cutK;
                  const roofK = roomW / ROOF_WALL_W[col];
                  return (
                    <View key={col} style={[styles.cutawayCol, col !== 1 && { zIndex: 1 }]}>
                      <Image
                        source={ROOF_SPRITES[getCastleCell(castle, col, h - 1)?.material ?? 'wood'][col]}
                        style={{ width: CASTLE_ART.roofW[col] * roofK, height: CASTLE_ART.roofH * roofK * (col === 1 ? 1 : 0.8), marginBottom: -s(2) }}
                        resizeMode="stretch"
                      />
                      {Array.from({ length: h }, (_, i) => h - 1 - i).map((row) => {
                        // (the hull's deck rises in the middle: the middle ground-floor ledge sits above it)
                        const lift = col === 1 && row === 0 ? s(12) * cutK : 0;
                        const room = [styles.room, { width: roomW, height: s(ROOM_H) * cutK, paddingBottom: lift }];
                        // the hero fills the room above its ledge, with a little headroom (never cut off)
                        const heroSz = Math.min(roomW - s(4), s(ROOM_H) * cutK - lift - s(8) - s(4) * cutK);
                        // the castle opened up: one dark brick wall behind every room, no frames
                        const bricks = (
                          <>
                            <Image source={BRICK_TILE} style={styles.roomBricks} resizeMode="repeat" />
                            <View pointerEvents="none" style={styles.roomShade} />
                          </>
                        );
                        const slotIdx = SLOT_COORDS.slice(0, CASTLE_HERO_SLOTS).findIndex((c) => c.col === col && c.row === row);
                        if (slotIdx === -1) {
                          return <View key={row} style={room}>{bricks}</View>;
                        }
                        const unitId = equippedIds[slotIdx];
                        const picked = (moveSlot === slotIdx && !!unitId) || dragGhost?.over === slotIdx;
                        return (
                          <View key={row} ref={(v) => registerSeat(false, slotIdx, v)} collapsable={false}>
                          <TouchableOpacity
                            activeOpacity={0.8}
                            onPress={() => handleCastleSpotPress(slotIdx)}
                            onLongPress={() => { startDrag(false, slotIdx); }}
                            delayLongPress={260}
                            onPressOut={releaseHold}
                            accessibilityRole="button"
                            accessibilityLabel={`Floor ${row + 1} ${col === 0 ? 'left' : col === 1 ? 'middle' : 'right'}: ${unitId ? unitDef(unitId)?.name ?? 'Hero' : 'empty'}`}
                          >
                            <View style={room}>
                              {bricks}
                              {unitId && (
                                <RimImage source={CREW_PORTRAITS[unitId]} size={heroSz} style={[styles.cutawayUnitImg, { width: heroSz, height: heroSz }]} />
                              )}
                              {/* Same small wall ledge as in battle */}
                              <View style={[styles.wallLedge, { width: roomW - s(10) }, picked && styles.wallLedgePicked]}>
                                <View style={styles.wallLedgeShine} />
                              </View>
                              <View style={styles.ledgeBrackets}>
                                <View style={styles.ledgeBracket} />
                                <View style={styles.ledgeBracket} />
                              </View>
                              {picked && <View pointerEvents="none" style={styles.spotPicked} />}
                            </View>
                          </TouchableOpacity>
                          </View>
                        );
                      })}
                    </View>
                  );
                })}
              </View>
            <Image source={HULL_SPRITES[getCastleCell(castle, 1, 0)?.material ?? 'wood']} style={[styles.realHullTracks, { width: s(HULL_W) * cutK, height: s(HULL_H) * cutK, marginTop: -s(6) * cutK }]} resizeMode="contain" />
              {dragGhost && (
                <Animated.Image
                  pointerEvents="none"
                  source={CREW_PORTRAITS[dragGhost.id]}
                  style={{
                    position: 'absolute', zIndex: 50, left: 0, top: 0,
                    width: s(68), height: s(68), opacity: 0.95,
                    transform: [{ translateX: ghostPos.x }, { translateY: ghostPos.y }, { scale: 1.08 }],
                  }}
                  resizeMode="contain"
                />
              )}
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
        colors={['#163C4A', '#0E2933', '#091B22']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.rightPanel, isUnitSelected && styles.rightPanelCompact]}
      >
        <View style={styles.rightHeader}>
          <GameText style={[styles.rightTitle, { color: '#FACC15', letterSpacing: 0.8 }]}>{`⚔️ EQUIPPED CREW  ${battleCrew.filter(Boolean).length}/${isRig ? rigBoxTotal : CASTLE_HERO_SLOTS}`}</GameText>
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
              length: isRig ? Math.min(RIG_CREW_SLOTS, Math.max(6, rigBoxTotal + 1)) : CASTLE_HERO_SLOTS,
            }).map((_, idx) => {
              const unlock = getSlotUnlockState(idx, castle, arenaIndex, rigBoxCount);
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
                    <Image source={HERO_ICONS[owned.defId]} style={styles.cardPortrait} resizeMode="contain" />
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
                  <Image source={HERO_ICONS[heroId]} style={styles.teaserImg} resizeMode="contain" />
                  <View style={styles.lockChip}>
                    <WhiteLockIcon size={s(18)} />
                  </View>
                  <GameText style={styles.lockReason}>
                    {cardReady(heroId) ? 'Claim card' : isHeroCardClaimed(heroId, claimedIds) ? 'Buy' : 'Reach'}{'\n'}
                    {cardReady(heroId) || isHeroCardClaimed(heroId, claimedIds)
                      ? unitDef(heroId)?.name
                      : unlockArena >= 28 ? `Mad Max ${unlockArena - 27}` : `Arena ${unlockArena + 1}`}
                  </GameText>
                </TouchableOpacity>
              );
            })}
          </View>

          <LinearGradient
            colors={['#0C2128', '#15323D']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.band}
          >
            <GameText style={styles.bandTitle}>{isRig ? 'Mad Max Heroes' : 'Castle Heroes'}</GameText>
            <View style={styles.bandTrack}>
              <View style={[styles.bandFill, { width: `${(worldOwned.length / Math.max(1, worldHeroes.length)) * 100}%` }]} />
            </View>
            <GameText style={styles.bandCount}>
              {worldOwned.length}/{worldHeroes.length}
            </GameText>
          </LinearGradient>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.collRow, { flexDirection: 'row', flexWrap: 'wrap', paddingBottom: 14 }]}>
            {ALL_HERO_IDS.filter(fitsWorld).map(renderHeroTile)}
          </ScrollView>

          {/* Heroes of the other world: shown, but they cannot be used here. */}
          <View style={styles.otherBand}>
            <WhiteLockIcon size={s(12)} />
            <GameText style={styles.otherBandText}>{isRig ? 'CASTLE HEROES  •  NOT FOR MAD MAX' : 'MAD MAX HEROES  •  NOT FOR CASTLE'}</GameText>
          </View>
          <View style={[styles.collRow, { flexDirection: 'row', flexWrap: 'wrap', paddingBottom: 14 }]}>
            {ALL_HERO_IDS.filter((id) => !fitsWorld(id)).map(renderHeroTile)}
          </View>
        </ScrollView>
      </LinearGradient>

      <HeroTryModal
        visible={!!tryHero}
        heroId={tryHero}
        heroName={tryHero ? String((unitsConfig.units as Record<string, { name?: string }>)[tryHero]?.name ?? tryHero) : ''}
        ownedUnits={ownedUnits}
        arenaTheme={arenaTheme}
        onClose={() => setTryHero(null)}
      />
      {/* ================= TRAIN / UPGRADE MODAL ================= */}
      {/* ================= UPGRADE HERO (same frame as the home card album) ================= */}
      <GamePopup
        visible={showUpgradeModal && !!selectedOwned && !!selectedNextStats && !!selectedCost}
        title="UPGRADE HERO"
        sub={selectedOwned ? `LVL ${selectedOwned.level} → ${selectedOwned.level + 1}` : undefined}
        onClose={() => setShowUpgradeModal(false)}
      >
        {selectedOwned && selectedDef && selectedStats && selectedNextStats && selectedCost && (() => {
          const missing = Math.max(0, selectedCost.cards - selectedOwned.cards);
          const gemCost = missing * GEMS_PER_CARD;
          const coinShort = coins < selectedCost.coins;
          const rows = [
            { label: 'HEALTH', from: selectedStats.hp, to: selectedNextStats.hp },
            { label: 'DAMAGE', from: selectedStats.damage, to: selectedNextStats.damage },
          ];
          return (
            <ScrollView contentContainerStyle={styles.upBody} showsVerticalScrollIndicator={false}>
              <View style={styles.upRow}>
                <HeroCard
                  heroId={selectedOwned.defId}
                  width={s(112)}
                  level={selectedOwned.level}
                  have={selectedOwned.cards}
                  need={selectedCost.cards}
                />
                <View style={styles.upInfo}>
                  <GameText style={styles.upName} numberOfLines={1}>{selectedDef.name}</GameText>
                  {rows.map((r) => (
                    <View key={r.label} style={styles.upStat}>
                      <GameText style={styles.upStatLabel}>{r.label}</GameText>
                      <GameText style={styles.upStatFrom}>{r.from}</GameText>
                      <GameText style={styles.upStatArrow}>→</GameText>
                      <GameText style={styles.upStatTo}>{r.to}</GameText>
                      <GameText style={styles.upStatGain}>{`+${r.to - r.from}`}</GameText>
                    </View>
                  ))}
                  <View style={styles.upNeedRow}>
                    <View style={[styles.upNeedChip, missing > 0 && styles.upNeedChipShort]}>
                      <GameText style={styles.upNeedText}>{`🃏 ${selectedOwned.cards}/${selectedCost.cards}`}</GameText>
                    </View>
                    <View style={[styles.upNeedChip, coinShort && styles.upNeedChipShort]}>
                      <IconLabel icon="coin" size={s(15)} textStyle={styles.upNeedText} TextComponent={GameText}>
                        {`${coins}/${selectedCost.coins}`}
                      </IconLabel>
                    </View>
                  </View>
                  {missing > 0 && selectedOwned.level < maxLevel && onBuyCards ? (
                    <TouchableOpacity
                      style={[styles.upBuyCards, gems < gemCost && { opacity: 0.5 }]}
                      disabled={gems < gemCost}
                      activeOpacity={0.85}
                      onPress={() => onBuyCards(selectedOwned.defId, missing, gemCost)}
                    >
                      <GameText style={styles.upBuyText}>{`BUY ${missing} CARD${missing > 1 ? 'S' : ''}`}</GameText>
                      <IconLabel icon="gem" size={s(15)} textStyle={styles.upBuyText} TextComponent={GameText}>{gemCost}</IconLabel>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
              <PopupButton
                enabled={selectedUpgradeAvailable}
                onPress={() => {
                  onUpgradeUnit(selectedOwned.defId);
                  setLevelUpFx({ id: selectedOwned.defId, level: selectedOwned.level + 1, key: Date.now() });
                  setShowUpgradeModal(false);
                  setNoticeMsg(null);
                }}
              >
                {selectedUpgradeAvailable ? (
                  <IconLabel icon="coin" size={s(18)} before="UPGRADE  " textStyle={styles.upBtnText} TextComponent={GameText}>
                    {selectedCost.coins}
                  </IconLabel>
                ) : (
                  <GameText style={styles.upBtnText}>
                    {missing > 0 ? `NEED ${missing} MORE CARD${missing > 1 ? 'S' : ''}` : `NEED ${selectedCost.coins - coins} MORE COINS`}
                  </GameText>
                )}
              </PopupButton>
            </ScrollView>
          );
        })()}
      </GamePopup>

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
              {worldOwned.map((u) => {
                const already = equippedIds.includes(u.defId);
                return (
                  <TouchableOpacity
                    key={u.defId}
                    style={[styles.pickTile, already && styles.pickTileUsed]}
                    disabled={already}
                    onPress={() => {
                      if (pickingSlotIdx !== null) {
                        onEquipSlot(pickingSlotIdx, u.defId);
                        setPickingSlotIdx(null);
                      }
                    }}
                    activeOpacity={0.85}
                  >
                    <LinearGradient colors={RARITY_GRAD[rarityKey(u.defId)]} style={styles.tileFill} pointerEvents="none" />
                    <Image source={HERO_ICONS[u.defId]} style={styles.pickImg} resizeMode="contain" />
                    <View style={styles.pickLvl}>
                      <GameText style={styles.pickLvlText}>{u.level}</GameText>
                    </View>
                    {already ? (
                      <View style={styles.pickUsedTag}>
                        <GameText style={styles.pickUsedText}>IN CREW</GameText>
                      </View>
                    ) : null}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ================= CARD INVENTORY ================= */}
      {/* Same card album as the home screen; a card opens that hero here. */}
      <HeroCardsModal
        visible={showCardsModal}
        gameMode={isRig ? 'madmax' : 'castle'}
        ownedUnits={ownedUnits}
        pending={[]}
        readyHeroes={[]}
        claimedIds={claimedIds}
        onClaim={() => []}
        onOpenUnits={() => {}}
        onClose={() => setShowCardsModal(false)}
        onPickHero={selectUnit}
      />
    </View>
  );
};

const RAW_STYLES = {
  // ---- upgrade hero popup ----
  upBody: { padding: 14, gap: 12 },
  upRow: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  upInfo: { flex: 1, gap: 7, minWidth: 0 },
  upName: { color: '#FFFFFF', fontSize: 20, lineHeight: 24 },
  upStat: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5,
    backgroundColor: '#143644', borderRadius: 8, borderWidth: 1.5, borderColor: '#3C7F96',
  },
  upStatLabel: { color: '#D6E8EF', fontSize: 11, letterSpacing: 0.8, flex: 1 },
  upStatFrom: { color: '#D6E8EF', fontSize: 15 },
  upStatArrow: { color: '#6FBAD2', fontSize: 14 },
  upStatTo: { color: '#FFFFFF', fontSize: 16 },
  upStatGain: { color: '#7BEE6A', fontSize: 13, minWidth: 34, textAlign: 'right' },
  upNeedRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  upNeedChip: {
    paddingHorizontal: 9, paddingVertical: 3, borderRadius: 7, borderWidth: 1.5,
    backgroundColor: '#24586B', borderColor: '#7BEE6A',
  },
  upNeedChipShort: { borderColor: '#FF8A7A' },
  upNeedText: { color: '#FFFFFF', fontSize: 13 },
  upBuyCards: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, borderWidth: 2,
    backgroundColor: '#5B3AA6', borderColor: '#C9B2FF',
  },
  upBuyText: { color: '#FFFFFF', fontSize: 12 },
  upBtnText: { color: '#FFFFFF', fontSize: 17, letterSpacing: 0.8 },
  root: { flex: 1, flexDirection: 'row', backgroundColor: '#123542' },
  fillAbs: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  tileFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },

  // ================= LEFT PANE =================
  leftPane: { flex: 0.46, overflow: 'hidden', paddingHorizontal: 10, paddingTop: 8, paddingBottom: 6 },
  showcasePane: {
    flex: 0.30, overflow: 'hidden', paddingHorizontal: 10, paddingTop: 8, paddingBottom: 8,
    backgroundColor: '#0B1D24', borderRightWidth: 1.5, borderRightColor: 'rgba(148,206,227,0.18)',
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
    backgroundColor: '#122C36', borderRightWidth: 1.5, borderRightColor: 'rgba(148,206,227,0.18)',
  },
  leftBg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  leftTint: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },

  leftTopBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, zIndex: 5 },
  backBtn: {
    width: 34, height: 30, borderRadius: 8, backgroundColor: '#2B4650',
    borderWidth: 2, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  backIcon: { color: '#FFFFFF', fontSize: 16, lineHeight: 18 },
  leftTitlePill: {
    paddingHorizontal: 9, paddingVertical: 3, borderRadius: 7,
    backgroundColor: 'rgba(12,28,34,0.85)', borderWidth: 2, borderColor: SOFT_EDGE,
  },
  leftTitleText: { color: '#D1E6ED', fontSize: 9, letterSpacing: 1.2 },
  pillRow: { flexDirection: 'row', gap: 5, marginLeft: 'auto' },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 9,
    backgroundColor: 'rgba(10,25,30,0.82)', borderWidth: 2, borderColor: SOFT_EDGE,
  },
  pillIcon: { fontSize: 11 },
  pillText: { color: '#FFFFFF', fontSize: 10.5 },

  detailScroll: { flex: 1, zIndex: 3 },
  detailContent: { gap: 5, paddingTop: 5, paddingBottom: 3 },

  banner: {
    flexDirection: 'row', overflow: 'hidden', backgroundColor: '#1A4250',
    borderRadius: 8, borderWidth: 1.5, borderColor: 'rgba(148,206,227,0.25)',
  },
  bannerSlash: { width: 6, alignSelf: 'stretch' },
  bannerBody: { flex: 1, paddingVertical: 4, paddingLeft: 9, paddingRight: 8, gap: 1 },
  bannerRarity: { fontSize: 8.5, letterSpacing: 1.1 },
  bannerName: { color: '#FFFFFF', fontSize: 17, letterSpacing: 0.2, lineHeight: 20 },
  bannerLevel: { color: '#D6E8EF', fontSize: 9 },

  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroSpriteWrap: { width: 88, height: 96, justifyContent: 'center', alignItems: 'center' },
  heroSprite: { width: 88, height: 96 },
  statCol: { flex: 1, gap: 4 },
  statRow: {
    backgroundColor: '#1A4250', borderRadius: 8,
    transform: [{ skewX: '-6deg' }],
    paddingHorizontal: 8, paddingTop: 3, paddingBottom: 5,
    borderWidth: 1.5, borderColor: 'rgba(148,206,227,0.18)',
  },
  statTrack: {
    height: 5, borderRadius: 3, marginTop: 3,
    backgroundColor: 'rgba(6,18,23,0.7)', overflow: 'hidden',
  },
  statFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 },
  statLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statIcon: { fontSize: 9 },
  statLabel: { color: '#D1E6ED', fontSize: 7.5, letterSpacing: 0.6 },
  statValue: { color: '#FFFFFF', fontSize: 13.5, lineHeight: 16 },
  statValueSmall: { color: '#FFFFFF', fontSize: 11, lineHeight: 14 },
  statGain: { color: '#7AF53C', fontSize: 11 },

  cardBar: {
    height: 20, borderRadius: 6, backgroundColor: '#1D2A16',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderColor: SOFT_EDGE, overflow: 'hidden',
    justifyContent: 'center', alignItems: 'center',
  },
  cardBarFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#5BC72A' },
  cardBarArrow: {
    position: 'absolute', left: 2, top: 0, bottom: 0, width: 20,
    justifyContent: 'center', alignItems: 'center',
  },
  cardBarArrowText: { color: '#0B1518', fontSize: 10 },
  cardBarText: { color: '#FFFFFF', fontSize: 11.5 },

  actionRow: { flexDirection: 'row', alignItems: 'stretch', gap: 6 },
  upgradeBtn: {
    flex: 1, overflow: 'hidden', borderRadius: 8,
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderColor: SOFT_EDGE,
  },
  upgradeBtnDim: { opacity: 0.72 },
  upgradeBtnFill: { paddingVertical: 7, justifyContent: 'center', alignItems: 'center' },
  upgradeBtnText: { color: '#FFFFFF', fontSize: 14, letterSpacing: 0.2 },
  infoBtn: {
    width: 40, borderRadius: 8, backgroundColor: '#41A7CD',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  infoBtnText: { color: '#FFFFFF', fontSize: 14 },

  blurbBox: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    backgroundColor: '#3AA4CB', borderRadius: 8,
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderColor: SOFT_EDGE,
    paddingHorizontal: 7, paddingVertical: 6,
  },
  blurbIconWrap: {
    width: 30, height: 32, borderRadius: 6, backgroundColor: '#0F2E39',
    borderWidth: 2, borderColor: SOFT_EDGE, justifyContent: 'center', alignItems: 'center',
  },
  blurbIcon: { width: 24, height: 26 },
  blurbText: { flex: 1, color: '#FFFFFF', fontSize: 9.5, lineHeight: 12.5, fontWeight: '800' },

  equipPanel: {
    gap: 3, padding: 5, borderRadius: 8,
    backgroundColor: 'rgba(10,25,30,0.8)', borderWidth: 1.5, borderColor: 'rgba(148,206,227,0.4)',
  },
  equipPanelHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  equipPanelTitle: { color: '#D1E6ED', fontSize: 8, letterSpacing: 0.7 },
  unequipBtn: {
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6,
    backgroundColor: '#B4232D', borderWidth: 1.5, borderColor: SOFT_EDGE,
  },
  unequipText: { color: '#FFFFFF', fontSize: 7.5 },
  slotChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  slotChip: {
    minWidth: 58, flexGrow: 1, flexBasis: '18%', paddingVertical: 2, borderRadius: 6,
    backgroundColor: '#349DC3', borderWidth: 1.5, borderColor: SOFT_EDGE,
    alignItems: 'center',
  },
  slotChipSwap: { backgroundColor: '#8A6A16' },
  slotChipActive: { backgroundColor: '#3C6270' },
  slotChipText: { color: '#FFFFFF', fontSize: 7.5 },
  slotChipSub: { color: '#E2EFF4', fontSize: 6.5, letterSpacing: 0.4 },
  equipCta: {
    paddingVertical: 6, borderRadius: 8, backgroundColor: '#41A7CD',
    borderWidth: 2, borderColor: SOFT_EDGE, alignItems: 'center',
  },
  equipCtaText: { color: '#FFFFFF', fontSize: 11 },

  realBoatWrap: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  cutawayRow: { flexDirection: 'row', alignItems: 'flex-end', zIndex: 2 },
  // neighbours share one wall line
  cutawayCol: { alignItems: 'center' },
  room: {
    height: 52, backgroundColor: '#1A1410',
    alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden',
  },
  roomBricks: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  roomShade: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(12,8,6,0.35)' },
  realHullTracks: { width: 224, height: 122, marginTop: -6, zIndex: 4 },
  cutawayUnitImg: { width: 42, height: 42, marginBottom: -3 },
  wallLedge: { width: 50, height: 4, backgroundColor: '#8A5229', borderRadius: 1 },
  wallLedgePicked: { backgroundColor: '#F59E0B' },
  spotPicked: {
    position: 'absolute', top: 0, bottom: 0, left: 2, right: 2,
    borderWidth: 2, borderColor: '#FFD23F', borderRadius: 6,
  },
  wallLedgeShine: { height: 1, marginHorizontal: 1, backgroundColor: 'rgba(255,214,150,0.45)' },
  ledgeBrackets: { width: 36, height: 4, flexDirection: 'row', justifyContent: 'space-between' },
  ledgeBracket: {
    width: 0, height: 0, borderLeftWidth: 3, borderRightWidth: 3, borderTopWidth: 4,
    borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#5C3719',
  },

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
    width: 62, height: 38, borderRadius: 10, backgroundColor: '#3A6D80',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 1.5, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center', marginRight: 6,
  },
  heroPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingLeft: 4, paddingRight: 12, height: 32, borderRadius: 10,
    backgroundColor: 'rgba(24,14,8,0.75)', borderWidth: 1.5, borderColor: 'rgba(148,206,227,0.25)',
  },
  heroPillEmoji: { fontSize: 18 },
  heroPillText: { color: '#FFFFFF', fontSize: 17 },

  heroMain: { flex: 1, flexDirection: 'row', gap: 10, marginTop: 4 },
  heroLeftCol: { flex: 1.35, alignItems: 'center' },
  // Above the hero sprite (zIndex) so a tall hero never covers the name.
  nameBanner: {
    alignSelf: 'stretch', paddingHorizontal: 10, paddingTop: 4, paddingBottom: 6, marginBottom: 8, gap: 4,
    backgroundColor: '#163A48', borderRadius: 10, borderWidth: 2, zIndex: 3, elevation: 3,
  },
  nameText: { color: '#FFFFFF', fontSize: 21, lineHeight: 26, letterSpacing: 0.5 },
  nameTextLong: { fontSize: 18, lineHeight: 23 },
  nameTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  nameTag: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: 6 },
  nameTagLvl: { backgroundColor: '#2F6A80' },
  nameTagOn: { backgroundColor: '#2E8B3A' },
  nameTagOff: { backgroundColor: '#9A6A10' },
  nameTagWarn: { backgroundColor: '#B8322A' },
  nameTagText: { color: '#FFFFFF', fontSize: 11, lineHeight: 15, letterSpacing: 0.6 },
  nameTagDark: { color: '#1C2B33', fontSize: 11, lineHeight: 15, letterSpacing: 0.6 },

  // The hero is the star of this panel: it gets all the height the rest leaves.
  heroSpriteBox: { flex: 1, alignSelf: 'stretch', justifyContent: 'flex-end', alignItems: 'center', minHeight: 130 },
  tryBtn: {
    flexShrink: 0, paddingHorizontal: 10, borderRadius: 10,
    backgroundColor: '#2563EB', borderWidth: 1.5, borderColor: '#93C5FD',
    justifyContent: 'center', alignItems: 'center',
  },
  tryText: { color: '#FFFFFF', fontSize: 12, letterSpacing: 0.6 },
  heroGlow: { position: 'absolute', top: '2%', bottom: '2%', aspectRatio: 1, borderRadius: 999 },
  heroShadow: {
    position: 'absolute', bottom: 0, width: '48%', height: 18, borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  heroSpriteImg: { width: '100%', height: '100%' },
  lvlFxWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  lvlRing: { position: 'absolute', width: 120, height: 120, borderRadius: 999, borderWidth: 6, borderColor: '#FACC15' },
  lvlFlash: { position: 'absolute', width: '70%', height: '90%', borderRadius: 999, backgroundColor: '#FFF7D6' },
  lvlSpark: { position: 'absolute', bottom: '20%', fontSize: 22, color: '#FDE047' },
  lvlBanner: {
    position: 'absolute', top: '8%', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 5,
    backgroundColor: 'rgba(20, 12, 2, 0.82)', borderRadius: 10, borderWidth: 2, borderColor: '#FACC15',
  },
  lvlBannerText: { color: '#FDE047', fontSize: 22, letterSpacing: 1 },
  lvlBannerSub: { color: '#86EFAC', fontSize: 12 },

  heroCardBar: {
    alignSelf: 'stretch', marginLeft: 16, marginRight: 4, marginTop: 4, height: 20, borderRadius: 7,
    backgroundColor: 'rgba(24,14,8,0.7)', borderWidth: 1.5, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  heroCardFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 6, backgroundColor: '#4CD137' },
  heroCardText: { color: '#FFFFFF', fontSize: 12 },
  heroCardArrow: {
    position: 'absolute', left: -16, top: -5, width: 26, height: 28, borderRadius: 7,
    backgroundColor: '#3FAE19', borderWidth: 1.5, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  heroCardArrowText: { color: '#FFFFFF', fontSize: 12 },
  // fills the column: the green button takes what TRY leaves, so nothing is cut at the edge
  heroActionRow: { flexDirection: 'row', alignSelf: 'stretch', gap: 6, marginTop: 7, paddingHorizontal: 4 },
  heroUpgradeBtn: {
    flex: 1, minWidth: 0, borderRadius: 10, overflow: 'hidden',
    borderWidth: 1.5, borderColor: SOFT_EDGE,
  },
  heroUpgradeFill: { paddingVertical: 6, paddingHorizontal: 8, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  heroUpgradeText: { color: '#FFFFFF', fontSize: 15, letterSpacing: 0.3 },
  heroInfoBtn: {
    width: 40, borderRadius: 10, backgroundColor: '#2F6A80',
    borderWidth: 1.5, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  heroInfoText: { color: '#FFFFFF', fontSize: 15 },

  heroStatsActions: { marginTop: 'auto', paddingTop: 6 },
  heroStatsCol: { flex: 0.9, gap: 4, justifyContent: 'flex-start', paddingTop: 2 },
  statTile: { flexDirection: 'row', alignItems: 'center', minHeight: 31, paddingLeft: 2 },
  statTileBg: {
    position: 'absolute', top: 0, bottom: 0, left: 14, right: 0, borderRadius: 6,
    backgroundColor: 'rgba(9,28,35,0.82)', transform: [{ skewX: '-8deg' }],
  },
  statTileIcon: { fontSize: 18, width: 30, textAlign: 'center' },
  statTileBody: { flex: 1, paddingLeft: 6, paddingVertical: 2 },
  statTileLabel: { color: '#CEE5ED', fontSize: 9, lineHeight: 11, letterSpacing: 0.5 },
  statTileValue: { color: '#FFFFFF', fontSize: 15, lineHeight: 18 },
  statTileGain: { color: '#6CF03A', fontSize: 13 },

  descBubble: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8,
    backgroundColor: '#2F6A80', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5,
    borderWidth: 1.5, borderColor: SOFT_EDGE,
  },
  descNotch: {
    position: 'absolute', top: -9, left: 60, width: 18, height: 18,
    backgroundColor: '#2F6A80', transform: [{ rotate: '45deg' }],
  },
  descIconWrap: {
    width: 32, height: 32, borderRadius: 8, backgroundColor: '#173848',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.35)', justifyContent: 'center', alignItems: 'center',
  },
  descIcon: { width: 28, height: 30 },
  descDivider: { width: 2, alignSelf: 'stretch', backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 1 },
  descText: { flex: 1, color: '#FFFFFF', fontSize: 10.5, lineHeight: 13.5 },

  // ================= RIGHT PANE =================
  rightPanel: { flex: 0.54, paddingHorizontal: 12, paddingVertical: 8 },
  rightPanelCompact: { flex: 0.40, paddingHorizontal: 10, paddingVertical: 8 },
  rightHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  rightTitle: { color: '#FFFFFF', fontSize: 20, letterSpacing: 0.3 },
  homeBtn: {
    width: 44, height: 34, borderRadius: 8, backgroundColor: '#C2621F',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  rightScroll: { paddingBottom: 8 },

  cardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 8 },
  unitCard: {
    width: 96, height: 96, borderRadius: 10, backgroundColor: '#1E4D5E',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 1.5, borderColor: SOFT_EDGE, overflow: 'hidden',
  },
  unitCardSelected: { borderColor: '#74BFDA' },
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
  lvlBadgeLabel: { color: '#243F49', fontSize: 6.5 },
  lvlBadgeNum: { color: '#0B1518', fontSize: 9.5 },
  cardBarTrack: {
    position: 'absolute', bottom: 3, left: 3, right: 3, height: 16, borderRadius: 4,
    backgroundColor: 'rgba(7,22,28,0.6)', borderWidth: 1, borderColor: SOFT_EDGE,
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
    width: 96, height: 96, borderRadius: 10, backgroundColor: '#1B4250', overflow: 'hidden',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 1.5, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center', gap: 3, paddingHorizontal: 4,
  },
  lockReason: { color: '#E6F1F5', fontSize: 8.5, textAlign: 'center', lineHeight: 10.5 },
  lockHint: { color: '#FFD24A', fontSize: 6.5, letterSpacing: 0.5, marginTop: 1 },
  lockChip: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center', alignItems: 'center',
  },
  teaserImg: { position: 'absolute', width: 80, height: 80, opacity: 0.22 },
  emptyTile: {
    width: 96, height: 96, borderRadius: 10, backgroundColor: 'rgba(60,163,200,0.22)',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderColor: '#9AD0E4', borderStyle: 'dashed',
    justifyContent: 'center', alignItems: 'center',
  },
  emptyPlusDisc: {
    width: 36, height: 36, borderRadius: 18, marginBottom: 3,
    backgroundColor: '#FFC21A', borderWidth: 1.5, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center',
  },
  emptyPlus: { color: '#FFFFFF', fontSize: 22, lineHeight: 24 },
  emptyLabel: { color: '#E2EFF4', fontSize: 9 },

  band: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3, marginTop: 8,
    borderWidth: 2, borderColor: SOFT_EDGE,
  },
  bandTitle: { color: '#FFD24A', fontSize: 13 },
  bandTrack: {
    flex: 1, height: 6, marginHorizontal: 10, borderRadius: 3,
    backgroundColor: 'rgba(6,18,23,0.7)', overflow: 'hidden',
  },
  bandFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3, backgroundColor: '#FFC21A' },
  bandCount: { color: '#D6E8EF', fontSize: 9 },

  collRow: { gap: 6, paddingVertical: 6, paddingRight: 6, paddingLeft: 8 },
  collTile: {
    width: 58, height: 62, borderRadius: 8, backgroundColor: '#1E4D5E',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderColor: SOFT_EDGE,
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  collTileEquipped: { borderColor: '#4ADE80' },
  collTileOff: { opacity: 0.42, borderColor: '#5B7079', backgroundColor: '#2A3A41' },
  collFootEquipped: { backgroundColor: '#1E9E3A' },
  otherBand: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4,
    borderRadius: 4, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#2A3A41',
  },
  otherBandText: { color: '#B8C7CE', fontSize: 10 },
  equipOff: {
    paddingVertical: 6, borderRadius: 8, backgroundColor: '#4A5A62',
    borderWidth: 2, borderColor: '#6B7C85', alignItems: 'center',
  },
  collTileLocked: { backgroundColor: '#184150' },
  collTileBuyable: { backgroundColor: '#245A6E' },
  collTileSelected: { borderColor: '#74BFDA' },
  collImg: { width: 42, height: 42, marginBottom: 8 },
  collLvl: {
    position: 'absolute', top: 1, right: 1, minWidth: 13, height: 13, borderRadius: 4,
    backgroundColor: '#F4F7FF', borderWidth: 1.5, borderColor: SOFT_EDGE,
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 1,
  },
  collLvlText: { color: '#0B1518', fontSize: 7.5 },
  collFoot: {
    position: 'absolute', bottom: 1, left: 1, right: 1, height: 13,
    borderRadius: 3, backgroundColor: 'rgba(11,21,24,0.72)',
    justifyContent: 'center', alignItems: 'center',
  },
  collFootText: { color: '#FFFFFF', fontSize: 7.5 },
  collLockBadge: {
    position: 'absolute', top: 2, left: 2, width: 15, height: 15, borderRadius: 4,
    backgroundColor: 'rgba(11,21,24,0.72)', justifyContent: 'center', alignItems: 'center',
  },

  // ================= MODALS =================
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(6,19,24,0.84)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: {
    width: '90%', maxWidth: 470, backgroundColor: '#1F4A5B', borderRadius: 14,
    transform: [{ skewX: '-4deg' }],
    borderWidth: 2.5, borderColor: '#6FBAD2',
    borderTopWidth: 4, borderTopColor: '#E07A2E',
    paddingHorizontal: 16, paddingVertical: 12, gap: 8,
  },
  trainCard: { flexShrink: 1 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { color: '#FFC21A', fontSize: 19, letterSpacing: 0.3 },
  modalClose: {
    width: 30, height: 28, borderRadius: 7, backgroundColor: '#C2621F',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderColor: '#803A0A',
    justifyContent: 'center', alignItems: 'center',
  },
  modalCloseText: { color: '#FFFFFF', fontSize: 12 },
  modalSubtitle: { color: '#F3DFAF', fontSize: 9.5 },
  modalScroll: { flexShrink: 1 },
  modalScrollContent: { gap: 8, paddingHorizontal: 6 },

  trainSummary: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8,
    transform: [{ skewX: '-6deg' }],
    backgroundColor: '#143644', borderRadius: 10, borderWidth: 2, borderColor: '#6FBAD2',
  },
  trainPortraitFrame: {
    width: 62, height: 62, borderRadius: 8, overflow: 'hidden',
    borderWidth: 2.5, borderColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center',
  },
  trainPortrait: { width: 52, height: 52 },
  trainLvlBadge: {
    position: 'absolute', top: 2, left: 2, backgroundColor: '#E07A2E',
    borderRadius: 4, borderWidth: 1.5, borderColor: '#944A13', paddingHorizontal: 3,
  },
  trainLvlText: { color: '#FFFFFF', fontSize: 7.5 },
  trainInfo: { flex: 1, gap: 2 },
  trainName: { color: '#FFFFFF', fontSize: 16 },
  trainSpeedRow: { flexDirection: 'row', justifyContent: 'space-between' },
  trainSpeedLabel: { color: '#D1E6ED', fontSize: 8 },
  trainSpeedValue: { color: '#8CF06A', fontSize: 9.5 },

  trainRow: { flexDirection: 'row', gap: 8 },
  trainLvlBox: {
    flex: 1, padding: 8, borderRadius: 10, backgroundColor: '#143644',
    borderWidth: 2, borderColor: '#6FBAD2', gap: 6, justifyContent: 'center',
  },
  trainLvlBoxText: { color: '#FFFFFF', fontSize: 11.5, textAlign: 'center' },
  trainCardsTrack: {
    height: 18, borderRadius: 5, backgroundColor: '#0B1F27',
    borderWidth: 2, borderColor: '#6FBAD2', overflow: 'hidden',
    justifyContent: 'center', alignItems: 'center',
  },
  trainCardsFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#F59E0B' },
  trainCardsText: { color: '#FFFFFF', fontSize: 10 },
  buyCardsBtn: {
    marginTop: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9,
    backgroundColor: '#7C3AED', borderWidth: 1.5, borderColor: '#3B0764',
  },
  buyCardsText: { color: '#FFFFFF', fontSize: 11 },
  trainCostBox: {
    width: '42%', padding: 8, borderRadius: 10, backgroundColor: '#143644',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderColor: '#6FBAD2', alignItems: 'center', gap: 2, justifyContent: 'center',
  },
  trainCostLabel: { color: '#F3DFAF', fontSize: 7.5, letterSpacing: 0.5 },
  trainCostValue: { color: '#FFD24A', fontSize: 15 },
  trainCostSub: { color: '#D6E8EF', fontSize: 7.5 },

  trainMeters: {
    padding: 8, borderRadius: 10, backgroundColor: '#143644',
    borderWidth: 2, borderColor: '#6FBAD2', gap: 4,
  },
  trainMeterLabelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  trainMeterSide: { color: '#FFFFFF', fontSize: 9.5 },
  trainMeterTrack: {
    height: 16, borderRadius: 8, backgroundColor: '#0B1F27',
    borderWidth: 2, borderColor: '#6FBAD2', justifyContent: 'center',
  },
  trainMeterFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 6, backgroundColor: '#F0A43A' },
  trainMeterKnob: {
    position: 'absolute', width: 16, height: 16, borderRadius: 8, marginLeft: -8,
    backgroundColor: '#FFC21A', borderWidth: 2.5, borderColor: '#FFFFFF',
  },
  trainConfirm: {
    borderRadius: 10, overflow: 'hidden',
    borderWidth: 2.5, borderColor: '#7A4A06',
  },
  trainConfirmFill: { paddingVertical: 9, alignItems: 'center' },
  trainConfirmText: {
    color: '#FFFFFF', fontSize: 15,
  },

  pickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, paddingVertical: 2 },
  pickTile: {
    width: 62, height: 62, borderRadius: 9, overflow: 'hidden',
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)',
    justifyContent: 'center', alignItems: 'center',
  },
  pickTileUsed: { opacity: 0.45 },
  pickUsedTag: {
    position: 'absolute', left: 0, right: 0, bottom: 0, paddingVertical: 1,
    backgroundColor: 'rgba(11,21,24,0.8)', alignItems: 'center',
  },
  pickUsedText: { color: '#FFFFFF', fontSize: 7.5 },
  pickImg: { width: 44, height: 44 },
  pickLvl: {
    position: 'absolute', top: 1, right: 1, minWidth: 14, height: 14, borderRadius: 4,
    backgroundColor: '#F4F7FF', borderWidth: 1.5, borderColor: '#53B6FF',
    justifyContent: 'center', alignItems: 'center',
  },
  pickLvlText: { color: '#0B1518', fontSize: 7.5 },

} as const;
