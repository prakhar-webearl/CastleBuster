import { GEMS_PER_CARD } from '../features/economy/gemShop';
import HeroUpgradePopup, { Stopwatch } from './HeroUpgradePopup';
import { HeroTrainFx, TrainBar, TrainCardFx } from './HeroTrainFx';
import { paintedBgFor } from '../features/arenas/paintedBackgrounds';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, PanResponder, ScrollView, View } from 'react-native';
import { NATIVE_DRIVER } from '../utils/animation';
import { heroPerkText } from '../features/units/heroPerks';
import { getThrowInfo } from '../features/units/throwTypes';
import { isHeroCardClaimed } from '../features/units/heroCards';
import { TouchableOpacity } from './SoundTouchable';
import { StandingHero } from './HeroCard';
import { HeroCardsModal } from './HeroCardsModal';
import HeroTryModal from './HeroTryModal';
import RimImage from './RimImage';
import { LinearGradient } from 'expo-linear-gradient';
import { FlatFill } from './FlatFill';
import Svg, { Circle, Ellipse, Path, Polygon, Rect } from 'react-native-svg';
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
  HeroTraining,
  formatTrainTime,
} from '../features/units/unitsRules';
import { AmmoType, ArenaPreset, CastleCell } from '../types/game';
import { CASTLE_COL_NAMES, getCastleCell, getColumnHeights } from '../features/castle/castleRules';
import { CASTLE_ART, getCrown, getCrownArt, getHullArt, getShip } from './CastleView';
import { DEFAULT_RIG_BOXES, RIG_CREW_SLOTS, normalizeRigCrewBoxes, RigBoxes, rigSeatCount, getRigCellLabel } from '../features/castle/warRigsConfig';
import WarRigView, { getWarRigContainWidth, getWarRigFitWidth } from './WarRigView';
import { GameText, HudStrokeText as OutlineText } from './GameText';
import { AMMO_CONFIGS } from '../game/castleLayouts';
import { HERO_ICONS } from '../features/units/heroIcons';
import { IconLabel, ResIcon, ResourceIconName } from './MenuIcons';
import { formatAmount } from '../utils/formatAmount';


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
  cactus_gunslinger: require('../../assets/heroes/castle/crew_cactus_gunslinger.webp'),
  harpy_warrior: require('../../assets/heroes/castle/crew_harpy_warrior.webp'),
  lava_golem: require('../../assets/heroes/castle/crew_lava_golem.webp'),
  mantis_blade: require('../../assets/heroes/castle/crew_mantis_blade.webp'),
  mummy_pharaoh: require('../../assets/heroes/castle/crew_mummy_pharaoh.webp'),
  pumpkin_scarecrow: require('../../assets/heroes/castle/crew_pumpkin_scarecrow.webp'),
  scorpion_queen: require('../../assets/heroes/castle/crew_scorpion_queen.webp'),
  sea_queen: require('../../assets/heroes/castle/crew_sea_queen.webp'),
  sea_witch: require('../../assets/heroes/castle/crew_sea_witch.webp'),
  serpent_harpy: require('../../assets/heroes/castle/crew_serpent_harpy.webp'),
  snail_warrior: require('../../assets/heroes/castle/crew_snail_warrior.webp'),
};

/**
 * Cutaway of the castle (design units at size 1; it is drawn as big as the panel allows, see cutK):
 * every block is opened up, a room with its hero, and each column keeps a small tower on top.
 */
const BRICK_TILE = require('../../assets/cars/rig_brick_tile.png');
const ROOM_W = 58;
const ROOM_H = 54;
const HULL_W = 224;
/** Design units per picture px. */
const PIC_K = HULL_W / CASTLE_ART.hullW;
const HULL_H = (CASTLE_ART.water - CASTLE_ART.hullY) * PIC_K; // down to the waterline
/** The rail stands this far in front of the ground floor; amidships the wall goes down further. */
const HULL_LAP = 11;
const FOOT_H = 12;
/** Ship sizes here, each as wide as its castle's rooms need. */
const SHIP_K = { small: 0.98, mid: 1.25, full: 1.5 };
/** Size of the small towers by the castle's floors: lower on a tall castle, so its rooms can be bigger. */
const CAP_K = [1, 1, 0.9, 0.7, 0.6, 0.5];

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
const LOCKED_GRAD = ['#14192E', '#0B0F1E'] as const;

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
  onUpgradeUnit: (unitId: AmmoType, levels?: number) => void;
  /** Hero in training (one at a time); its level goes up when the timer ends. */
  heroTraining?: HeroTraining | null;
  onFinishTraining?: (gemCost: number) => void;
  /** Gems, and buying the hero cards still missing for the next upgrade. */
  gems?: number;
  onBuyCards?: (unitId: AmmoType, cards: number, gemCost: number) => void;
  onOpenCastle: () => void;
  onBack: () => void;
}

/** Re-renders only itself once a second: left = seconds to go, progress 0..1. */
function TrainTick({ training, children }: { training: HeroTraining | null | undefined; children: (left: number, progress: number) => React.ReactNode }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!training) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [training]);
  if (!training) return null;
  const left = Math.max(0, (training.end - now) / 1000);
  const progress = 1 - left / Math.max(1, (training.end - training.start) / 1000);
  return <>{children(left, progress)}</>;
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
  heroTraining = null,
  onFinishTraining,
  gems = 0,
  onBuyCards,
  onOpenCastle,
  onBack,
}) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);

  const [selectedUnitId, setSelectedUnitId] = useState<AmmoType | null>(null);
  // TRY: practice match with the hero shown in the detail panel
  const [tryHero, setTryHero] = useState<AmmoType | null>(null);
  const [pickingSlotIdx, setPickingSlotIdx] = useState<number | null>(null);
  const [showCardsModal, setShowCardsModal] = useState<boolean>(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [heroBox, setHeroBox] = useState({ w: 0, h: 0 }); // room for the hero in the detail panel
  // Level-up celebration on the hero after an upgrade.
  const [levelUpFx, setLevelUpFx] = useState<{ id: AmmoType; from: number; level: number; key: number } | null>(null);
  const lvlAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!levelUpFx) return;
    lvlAnim.setValue(0);
    Animated.timing(lvlAnim, { toValue: 1, duration: 1700, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }).start(({ finished }) => {
      if (finished) setLevelUpFx((cur) => (cur && cur.key === levelUpFx.key ? null : cur));
    });
  }, [levelUpFx, lvlAnim]);
  // training finished (timer or gems): play the level-up celebration on that hero
  const lastTraining = useRef<HeroTraining | null>(heroTraining);
  useEffect(() => {
    const prev = lastTraining.current;
    lastTraining.current = heroTraining;
    if (prev && !heroTraining) {
      const level = ownedUnits.find((u) => u.defId === prev.id)?.level ?? 1;
      setLevelUpFx({ id: prev.id, from: Math.max(1, level - prev.levels), level, key: Date.now() });
    }
  }, [heroTraining, ownedUnits]);
  // (the training countdown ticks inside TrainTick: only those few bits redraw each second,
  // not the whole page)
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
  // (the castle has CASTLE_HERO_SLOTS crew rooms: every one of them counts, not just the first 6)
  const battleCrew = equippedIds.slice(0, isRig ? rigBoxTotal : CASTLE_HERO_SLOTS);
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
    const unlock = getSlotUnlockState(target, castle);
    if (!here && unlock.status !== 'open') {
      showNotice(`${unlock.reason} to use this spot`);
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

  // Castle: a crew slot IS a block (SLOT_COORDS), shown at the same place as in battle.
  const castleHeights = getColumnHeights(castle);
  /** Crew tiles: the rooms there are first, floor by floor from the left, then the ones to build. */
  const seatOrder = SLOT_COORDS.map((_, i) => i).sort((a, b) => {
    const [p, q] = [SLOT_COORDS[a], SLOT_COORDS[b]];
    const missing = (c: typeof p) => (getCastleCell(castle, c.col, c.row) ? 0 : 1);
    return missing(p) - missing(q) || p.row - q.row || p.col - q.col;
  });
  /** A column's small tower. */
  const capK = CAP_K[Math.max(...castleHeights) - 1] ?? 1;
  const capOf = (col: number) => getCrown(col, 0)!.cap;
  const capH = (col: number) => (castleHeights[col] > 0 ? capOf(col).h * PIC_K * capK : 0);
  const ship = getShip(castle);
  const shipK = SHIP_K[ship.size];
  /** The ship and the wall's foot sit under the rooms there are (design units off the middle). */
  const shipShift = (Math.sign(ship.shift) * ROOM_W) / 2;
  // The castle on the left fills its panel: almost as big as fits, so heroes read clearly.
  const cutK = (() => {
    if (!castleArea.w || !castleArea.h) return 1;
    const needH = s(Math.max(...castleHeights.map((h, col) => h * ROOM_H + 4 + capH(col))) + (HULL_H - HULL_LAP) * shipK);
    return Math.max(0.4, Math.min(1.35, (castleArea.w * 0.98) / s(HULL_W * shipK), (castleArea.h * 0.99) / needH));
  })();
  const handleCastleSpotPress = (slotIdx: number) => {
    const heroName = (id: AmmoType | null) => unitDef(id)?.name ?? 'Hero';
    const here = equippedIds[slotIdx] ?? null;
    const unlock = getSlotUnlockState(slotIdx, castle);
    const moving = moveSlot !== null ? equippedIds[moveSlot] : null;
    if (moveSlot !== null && moving) {
      if (moveSlot === slotIdx) {
        // Same spot tapped twice: open that hero's details.
        setMoveSlot(null);
        selectUnit(moving);
        return;
      }
      if (!here && unlock.status !== 'open') {
        showNotice(`${unlock.reason} to use this spot`);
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
      showNotice(`${unlock.reason} to use this spot`);
      return;
    }
    setPickingSlotIdx(slotIdx);
  };

  const heroH = heroBox.h * (selectedUnitId === 'venomfin_reaver' ? 0.8 : 0.97);
  const selectedOwned = selectedUnitId ? ownedUnits.find((u) => u.defId === selectedUnitId) : null;
  const selectedDef = unitDef(selectedUnitId);
  const selectedStats = selectedUnitId ? getUnitStatsForLevel(selectedUnitId, selectedOwned?.level ?? 1) : null;
  const selectedNextStats = selectedOwned ? getUnitStatsForLevel(selectedOwned.defId, selectedOwned.level + 1) : null;
  const selectedCost = selectedOwned ? getUpgradeCost(selectedOwned.level) : null;
  const selectedUpgradeAvailable = selectedOwned ? canUpgradeUnit(selectedOwned, coins) : false;
  const selectedEquipIndex = selectedOwned ? equippedIds.indexOf(selectedOwned.defId) : -1;
  const selectedOpenSlot = selectedOwned
    ? equippedIds.findIndex((id, i) => id === null && getSlotUnlockState(i, castle, rigBoxCount).status === 'open')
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
        showNotice(`${selectedDef.name} is a ${isRig ? 'Castle' : 'Mad Max'} hero. Switch to ${isRig ? 'Castle' : 'Mad Max'} to unlock.`);
      } else if (selectedCardReady) {
        onClaimHeroCard?.(selectedUnitId);
        showNotice(`${selectedDef.name} card claimed! Unlock it for ${selectedUnlock?.unlockCoins ?? 0} Coins.`);
      } else if (selectedCanBuy) {
        setNoticeMsg(null);
        onBuyUnit(selectedUnitId);
      } else if (selectedUnlock && !selectedClaimed) {
        const stageTxt = selectedUnlock.unlockArena >= 28 ? `Mad Max ${selectedUnlock.unlockArena - 27}` : `Arena ${selectedUnlock.unlockArena + 1}`;
        showNotice(`Reach ${stageTxt} to unlock ${selectedDef.name}.`);
      } else if (selectedUnlock) {
        showNotice(`Need ${Math.max(0, selectedUnlock.unlockCoins - coins)} more Coins to unlock ${selectedDef.name}.`);
      }
      return;
    }
    if (heroTraining && heroTraining.id === selectedOwned.defId) {
      setNoticeMsg(null);
      setShowUpgradeModal(true);
      return;
    }
    if (selectedOwned.level >= maxLevel) {
      showNotice('✨ Already at Max Level!');
      return;
    }
    // always open the popup: it shows what is still needed (cards, coins) and the gem shortcut
    setNoticeMsg(null);
    setShowUpgradeModal(true);
  };

  // Two hero teasers keep the second card row visually filled, exactly like the
  // arena-locked placeholders in the reference layout.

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
            arenaMet && styles.collTileBuyable,
            isSelected && styles.collTileSelected,
          ]}
          onPress={() => selectUnit(heroId)}
          activeOpacity={0.85}
        >
          <View style={styles.collFace}>
            <LinearGradient colors={['#6C7587', '#3E4554']} style={styles.tileFill} pointerEvents="none" />
            <View style={styles.collChecker} pointerEvents="none">
              <View style={[styles.collStripe, { left: 0 }]} />
              <View style={[styles.collStripe, { right: 0 }]} />
            </View>
            <Image source={HERO_ICONS[heroId]} style={[styles.collImg, { opacity: wrongWorld ? 0.85 : arenaMet ? 0.82 : 0.55 }]} resizeMode="contain" />
            <View style={styles.collTopTag}>
              <OutlineText style={styles.collTopTagText} strokeWidth={s(1.2)}>
                {wrongWorld ? (isRig ? 'CASTLE' : 'MAD MAX') : 'LOCKED'}
              </OutlineText>
            </View>
            <View style={[styles.collFoot, ready && styles.collFootEquipped]}>
              {ready ? (
                <OutlineText style={styles.collFootText} strokeWidth={s(1.1)} numberOfLines={1}>CLAIM</OutlineText>
              ) : arenaMet ? (
                <IconLabel icon="coin" size={s(11)} textStyle={styles.collFootText} TextComponent={GameText} numberOfLines={1}>
                  {unlockCoins}
                </IconLabel>
              ) : (
                <OutlineText style={styles.collFootText} strokeWidth={s(1.1)} numberOfLines={1}>
                  {unlockArena >= 28 ? `Mad Max ${unlockArena - 27}` : `Arena ${unlockArena + 1}`}
                </OutlineText>
              )}
            </View>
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
        <View style={styles.collFace}>
          <LinearGradient colors={wrongWorld ? ['#6C7587', '#3E4554'] : RARITY_GRAD[rarityKey(heroId)]} style={styles.tileFill} pointerEvents="none" />
          <View style={styles.collChecker} pointerEvents="none">
            <View style={[styles.collStripe, { left: 0 }]} />
            <View style={[styles.collStripe, { right: 0 }]} />
          </View>
          <Image source={HERO_ICONS[heroId]} style={styles.collImg} resizeMode="contain" />
          <View style={styles.collTopTag}>
            <OutlineText style={styles.collTopTagText} strokeWidth={s(1.2)}>
              {wrongWorld ? (isRig ? 'CASTLE' : 'MAD MAX') : `LVL ${u.level}`}
            </OutlineText>
          </View>
          {heroTraining && heroTraining.id === heroId ? (
            <>
              <TrainCardFx width={s(74)} height={s(98)} />
              <View style={styles.collTrain} pointerEvents="none">
                <Stopwatch size={s(10)} />
                <TrainTick training={heroTraining}>{(left) => <GameText style={styles.collTrainText} numberOfLines={1}>{formatTrainTime(left)}</GameText>}</TrainTick>
              </View>
            </>
          ) : null}
          <View style={[styles.collFoot, isEq && styles.collFootEquipped]}>
            <OutlineText style={styles.collFootText} strokeWidth={s(1.1)} numberOfLines={1}>
              {isEq ? '✓ EQUIPPED' : `${u.cards}/${cost.cards}`}
            </OutlineText>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const isTraining = !!heroTraining && heroTraining.id === selectedUnitId; // the hero shown is being upgraded
  const isUnitSelected = Boolean(selectedUnitId && selectedDef && selectedStats);

  return (
    <View style={styles.root}>
      {isUnitSelected && selectedUnitId && selectedDef && selectedStats ? (
        <>
          {/* ================= HERO DETAIL (banner + hero + stats + blurb) ================= */}
          <View style={styles.heroPane}>
            <LinearGradient
              colors={['#3A4A8C', '#27316A', '#161C42']}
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
                <LinearGradient colors={['#434C62', '#20252F']} style={styles.fillAbs} pointerEvents="none" />
                <ResIcon name="back" size={s(25)} style={{ transform: [{ skewX: '8deg' }] }} />
              </TouchableOpacity>
              <View style={styles.heroPill}>
                <View style={styles.heroPillBg} />
                <ResIcon name="coin" size={s(30)} />
                <OutlineText style={styles.heroPillText} strokeWidth={s(1.3)}>{formatAmount(coins)}</OutlineText>
              </View>
              <TouchableOpacity activeOpacity={0.85} onPress={() => setShowCardsModal(true)} style={styles.heroPill} accessibilityRole="button" accessibilityLabel="Hero cards">
                <View style={styles.heroPillBg} />
                <ResIcon name="cards" size={s(34)} />
                <OutlineText style={styles.heroPillText} strokeWidth={s(1.3)}>{totalCards}</OutlineText>
              </TouchableOpacity>
            </View>

            <View style={styles.heroMain}>
              {/* LEFT: name banner, hero, cards, upgrade */}
              <View style={styles.heroLeftCol}>
                {/* Name plate: its own space above the hero, never under or over it */}
                <View style={styles.nameBanner}>
                  <Svg style={styles.fillAbs} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <Polygon points="0,17 100,0 85,88 0,100" fill="#05060C" />
                  </Svg>
                  <View style={styles.nameBody}>
                    <OutlineText style={[styles.nameRarity, { color: selectedRarity.color }]} strokeWidth={s(1.2)}>{selectedRarity.label}</OutlineText>
                    <GameText
                      style={String(selectedDef.name).length > 14 ? [styles.nameText, styles.nameTextLong] : styles.nameText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.7}
                    >
                      {String(selectedDef.name).toUpperCase()}
                    </GameText>
                    <View style={styles.nameTags}>
                      <GameText style={styles.nameLvl}>{selectedOwned ? `Lvl. ${selectedOwned.level}` : 'Locked'}</GameText>
                      {!selectedFits ? (
                        <View style={[styles.nameTag, styles.nameTagWarn]}>
                          <GameText style={styles.nameTagText}>{isRig ? 'CASTLE ONLY' : 'MAD MAX ONLY'}</GameText>
                        </View>
                      ) : selectedOwned ? (
                        <View style={[styles.nameTag, inBattle(selectedOwned.defId) ? styles.nameTagOn : styles.nameTagOff]}>
                          <GameText style={styles.nameTagText}>{inBattle(selectedOwned.defId) ? 'EQUIPPED' : 'NOT EQUIPPED'}</GameText>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>

                <View style={styles.heroSpriteBox} onLayout={(e) => setHeroBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
                  <Svg style={styles.heroShadow} viewBox="0 0 100 12" preserveAspectRatio="none">
                    <Ellipse cx={50} cy={6} rx={50} ry={6} fill="#000000" />
                  </Svg>
                  <Animated.View
                    style={[
                      levelUpFx && levelUpFx.id === selectedUnitId
                        ? {
                            transform: [
                              { translateY: lvlAnim.interpolate({ inputRange: [0, 0.15, 0.3, 1], outputRange: [0, -18, 0, 0] }) },
                              { scale: lvlAnim.interpolate({ inputRange: [0, 0.15, 0.3, 0.45, 1], outputRange: [1, 1.12, 0.96, 1.03, 1] }) },
                            ],
                          }
                        : null,
                    ]}
                  >
                    {/* every hero equally tall, head to feet, whatever empty space his picture has */}
                    {heroBox.h > 0 && (
                      <HeroTrainFx active={isTraining} width={heroBox.w} height={heroH}>
                        <StandingHero heroId={selectedUnitId} width={heroBox.w} height={heroH} />
                      </HeroTrainFx>
                    )}
                  </Animated.View>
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
                        <GameText style={styles.lvlBannerSub}>{`Lvl. ${levelUpFx.from}  →  Lvl. ${levelUpFx.level}`}</GameText>
                      </Animated.View>
                    </View>
                  )}
                </View>

                {/* cards towards the next level, then upgrade / try */}
                <View style={styles.heroCardBar}>
                  {isTraining ? (
                    <View style={styles.heroTrainFill}><TrainTick training={heroTraining}>{(_, p) => <TrainBar progress={p} />}</TrainTick></View>
                  ) : (
                    <View
                      style={[
                        styles.heroCardFill,
                        {
                          width: `${selectedOwned && selectedCost ? Math.min(100, (selectedOwned.cards / Math.max(1, selectedCost.cards)) * 100) : 0}%`,
                        },
                      ]}
                    />
                  )}
                  <OutlineText style={styles.heroCardText} strokeWidth={s(1.3)} numberOfLines={1}>
                    {isTraining
                      ? <TrainTick training={heroTraining}>{(left) => `Upgrading  ${formatTrainTime(left)}`}</TrainTick>
                      : selectedOwned && selectedCost ? `${selectedOwned.cards}/${selectedCost.cards}` : 'LOCKED'}
                  </OutlineText>
                  <Svg style={styles.heroCardArrow} width={s(32)} height={s(36)} viewBox="0 0 32 36">
                    <Path d="M16 2 L30 17 H23 V33 H9 V17 H2 Z" fill="#2F8F12" stroke="#070A18" strokeWidth={3} strokeLinejoin="round" />
                    <Path d="M16 3.6 L27.2 15.6 H21.5 V28.5 H10.5 V15.6 H4.8 Z" fill="#7BE52A" />
                  </Svg>
                </View>

                <View style={styles.heroActionRow}>
                  <TouchableOpacity
                    style={[
                      styles.heroUpgradeBtn,
                      (isTraining || (selectedOwned ? selectedUpgradeAvailable : selectedCanBuy || selectedCardReady)) ? null : styles.upgradeBtnDim,
                    ]}
                    activeOpacity={0.86}
                    onPress={handlePrimaryAction}
                  >
                    <FlatFill colors={['#7BE01E', '#5CC40C']} style={styles.heroUpgradeFill}>
                      {selectedCardReady ? (
                        <OutlineText strokeWidth={s(1.6)} style={styles.heroUpgradeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>Claim Card</OutlineText>
                      ) : !selectedOwned && selectedFits && selectedClaimed ? (
                        <IconLabel icon="coin" size={s(16)} before="Unlock" textStyle={styles.heroUpgradeText} TextComponent={GameText} numberOfLines={1}>
                          {selectedUnlock?.unlockCoins ?? 0}
                        </IconLabel>
                      ) : (
                        <OutlineText strokeWidth={s(1.6)} style={styles.heroUpgradeText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                          {isTraining
                            ? 'Speed Up'
                            : selectedOwned
                            ? selectedOwned.level >= maxLevel
                              ? 'Max Level'
                              : 'Upgrade'
                            : (selectedUnlock?.unlockArena ?? 0) >= 28
                              ? `Mad Max ${(selectedUnlock?.unlockArena ?? 0) - 27}`
                              : `Arena ${(selectedUnlock?.unlockArena ?? 0) + 1}`}
                        </OutlineText>
                      )}
                    </FlatFill>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.tryBtn}
                    activeOpacity={0.86}
                    onPress={() => setTryHero(selectedUnitId as AmmoType)}
                    accessibilityRole="button"
                    accessibilityLabel="Try this hero"
                  >
                    <LinearGradient colors={['#35B5FF', '#0D6BE8']} style={styles.tryFill}>
                      <Svg width={s(17)} height={s(17)} viewBox="0 0 24 24">
                        <Path d="M6 3.5 L20.5 12 L6 20.5 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={2.4} strokeLinejoin="round" />
                      </Svg>
                      <GameText style={styles.tryText}>TRY</GameText>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </View>

              {/* RIGHT: stat tiles + equip controls */}
              <View style={styles.heroStatsCol}>
                <View style={styles.statPanel}>
                {[
                  {
                    icon: 'statHealth' as ResourceIconName,
                    label: 'HEALTH',
                    value: String(selectedStats.hp),
                    gain: selectedOwned && selectedNextStats && selectedOwned.level < maxLevel ? selectedNextStats.hp - selectedStats.hp : 0,
                  },
                  {
                    icon: 'statDamage' as ResourceIconName,
                    label: 'UNIT DAMAGE',
                    value: String(selectedStats.damage),
                    gain: selectedOwned && selectedNextStats && selectedOwned.level < maxLevel ? selectedNextStats.damage - selectedStats.damage : 0,
                  },
                  {
                    icon: 'statBlast' as ResourceIconName,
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
                    icon: 'statType' as ResourceIconName,
                    label: 'TYPE',
                    value: ROLE_LABEL[String(selectedDef.role ?? 'melee')] ?? 'CREW',
                    gain: 0,
                  },
                ].map((st) => (
                  <View key={st.label} style={styles.statTile}>
                    <View style={styles.statTileBg} />
                    <ResIcon name={st.icon} size={s(37)} />
                    <View style={styles.statTileBody}>
                      <GameText style={styles.statTileLabel}>{st.label}</GameText>
                      <View style={styles.statTileRow}>
                        <OutlineText style={styles.statTileValue} strokeWidth={s(1.3)} numberOfLines={1}>{st.value}</OutlineText>
                        {st.gain > 0 ? (
                          <OutlineText style={styles.statTileGain} strokeWidth={s(1.2)} numberOfLines={1}>{`+${Math.round(st.gain * 100) / 100}${(st as { unit?: string }).unit ?? ''}`}</OutlineText>
                        ) : null}
                      </View>
                    </View>
                  </View>
                ))}
                </View>

                {/* Equip / position controls */}
                {selectedOwned && !selectedFits ? (
                  <View style={styles.equipOff}>
                    <IconLabel icon="lock" size={s(13)} textStyle={styles.equipCtaText} TextComponent={GameText}>
                      {isRig ? 'CASTLE ARENAS ONLY' : 'MAD MAX ONLY'}
                    </IconLabel>
                  </View>
                ) : selectedOwned ? (
                  selectedEquipIndex >= 0 ? (
                    <TouchableOpacity
                      style={[styles.equipCta, styles.equipCtaRed, equippedList.length <= 1 && { opacity: 0.5 }]}
                      disabled={equippedList.length <= 1}
                      onPress={() => onEquipSlot(selectedEquipIndex, null)}
                      activeOpacity={0.85}
                    >
                      <GameText style={styles.equipCtaText}>UNEQUIP</GameText>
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

              </View>
            </View>

            {/* Description bubble */}
            <View style={styles.descBubble}>
              {/* green splinters sticking out behind the corners */}
              <Svg style={styles.descSpikesL} width={s(70)} height={s(26)} viewBox="0 0 70 26"><Polygon points="0,8 40,0 26,9 70,14 10,26 0,20" fill="#14E01A" /></Svg>
              <Svg style={styles.descSpikesR} width={s(96)} height={s(26)} viewBox="0 0 96 26"><Polygon points="0,18 46,6 40,12 74,0 96,9 88,26 20,26" fill="#14E01A" /></Svg>
              <View style={styles.descBg} />
              <View style={styles.descIconWrap}>
                <Image source={HERO_ICONS[selectedUnitId]} style={styles.descIcon} resizeMode="contain" />
              </View>
              <View style={styles.descDivider} />
              <View style={{ flex: 1 }}>
                {HERO_POWERS[selectedUnitId] ? (
                  <GameText style={[styles.descText, styles.descTextLong]}>
                    <GameText style={{ color: '#FFE45C' }}>{`${HERO_POWERS[selectedUnitId]!.name}: `}</GameText>
                    {HERO_POWERS[selectedUnitId]!.text}
                  </GameText>
                ) : null}
                {!HERO_POWERS[selectedUnitId] && (
                  <GameText style={styles.descText} numberOfLines={2}>
                    <GameText style={{ color: '#FFE45C' }}>{`${getThrowInfo(selectedUnitId).name}: `}</GameText>
                    {getThrowInfo(selectedUnitId).text}
                  </GameText>
                )}
                {(() => {
                  // What this hero gets better at with each upgrade.
                  const perk = heroPerkText(selectedUnitId, selectedOwned?.level ?? 1);
                  return (
                    <GameText style={[styles.descText, { marginTop: 2 }]} numberOfLines={1}>
                      {HERO_POWERS[selectedUnitId] ? <GameText style={{ color: '#FFE45C' }}>{`${getThrowInfo(selectedUnitId).name}  •  `}</GameText> : null}
                      <GameText style={{ color: '#A8FF7A' }}>{`${perk.label}: `}</GameText>
                      {perk.now}
                      {perk.next ? <GameText style={{ color: '#A8FF7A' }}>{`  →  ${perk.next} next level`}</GameText> : '  (MAX)'}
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
          {/* the home screen's picture, a little blurred; title plate and pills as on the hero detail */}
          <View style={[styles.fillAbs, { overflow: 'hidden' }]} pointerEvents="none">
            <Image source={paintedBgFor(arenaTheme)} style={styles.leftBg} resizeMode="cover" blurRadius={2} />
            <LinearGradient
              colors={['rgba(8,10,28,0.45)', 'rgba(8,10,28,0.1)', 'rgba(8,10,28,0.1)', 'rgba(8,10,28,0.4)']}
              locations={[0, 0.25, 0.75, 1]}
              style={styles.fillAbs}
            />
          </View>
          <View style={styles.leftTopBar}>
            <View style={styles.crewPlate}>
              <Svg style={styles.fillAbs} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                <Polygon points="0,4 100,0 86,88 0,100" fill="#05060C" />
              </Svg>
              <OutlineText style={styles.crewPlateText} strokeWidth={s(1.4)}>CREW</OutlineText>
            </View>
            <View style={styles.pillRow}>
              <View style={styles.heroPill}>
                <View style={styles.heroPillBg} />
                <ResIcon name="coin" size={s(30)} />
                <OutlineText style={styles.heroPillText} strokeWidth={s(1.3)}>{formatAmount(coins)}</OutlineText>
              </View>
              <TouchableOpacity activeOpacity={0.85} onPress={() => setShowCardsModal(true)} style={styles.heroPill} accessibilityRole="button" accessibilityLabel="Hero cards">
                <View style={styles.heroPillBg} />
                <ResIcon name="cards" size={s(34)} />
                <OutlineText style={styles.heroPillText} strokeWidth={s(1.3)}>{totalCards}</OutlineText>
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
              {/* The opened floors: one column of rooms per castle column, its small tower on top. */}
              <View style={styles.cutawayRow}>
                {castleHeights.map((built, col) => {
                  const roomW = Math.round(s(ROOM_W) * cutK);
                  const roomH = Math.round(s(ROOM_H) * cutK);
                  return (
                    <View key={col} style={[styles.cutawayCol, { width: roomW }]}>
                      {built > 0 && (() => {
                        const cap = capOf(col);
                        const m = getCastleCell(castle, col, built - 1)!.material;
                        return (
                          <View pointerEvents="none" style={{ alignItems: 'center' }}>
                            <Image source={getCrownArt(m, cap)} style={{ width: s(cap.w * PIC_K * capK) * cutK, height: s(cap.h * PIC_K * capK) * cutK, marginBottom: -s(5) * cutK }} resizeMode="stretch" />
                            <Image source={getCrownArt(m, getCrown(col, 0)!.trim!)} style={{ width: roomW, height: s(9) * cutK }} resizeMode="stretch" />
                          </View>
                        );
                      })()}
                      {Array.from({ length: built }, (_, i) => built - 1 - i).map((row) => {
                        const room = [styles.room, { width: roomW, height: roomH }];
                        // the hero fills the room above its ledge, with a little headroom (never cut off)
                        const heroSz = Math.min(roomW - s(4), roomH - s(8));
                        // the castle opened up: one dark brick wall behind every room, no frames
                        const bricks = (
                          <>
                            <Image source={BRICK_TILE} style={styles.roomBricks} resizeMode="repeat" />
                            <View pointerEvents="none" style={styles.roomShade} />
                          </>
                        );
                        const slotIdx = SLOT_COORDS.findIndex((c) => c.col === col && c.row === row);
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
                            accessibilityLabel={`Floor ${row + 1} ${CASTLE_COL_NAMES[col]}: ${unitId ? unitDef(unitId)?.name ?? 'Hero' : 'empty'}`}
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
              {/* the ship down to its waterline, and the foot of the wall seen amidships */}
              <View style={{ width: Math.round(s(ROOM_W) * cutK) * castleHeights.filter(Boolean).length, height: s(FOOT_H * shipK) * cutK, transform: [{ translateX: s(shipShift) * cutK }], backgroundColor: '#1A1410', marginBottom: -s(FOOT_H * shipK) * cutK }} />
              <View pointerEvents="none" style={{ width: s(HULL_W * shipK) * cutK, height: s(HULL_H * shipK) * cutK, marginTop: -s(HULL_LAP * shipK) * cutK, transform: [{ translateX: s(shipShift) * cutK }], overflow: 'hidden', zIndex: 4 }}>
                <Image
                  source={getHullArt(getCastleCell(castle, 2, 0)?.material)}
                  style={{ width: s(HULL_W * shipK) * cutK, height: s(CASTLE_ART.hullH * PIC_K * shipK) * cutK }}
                  resizeMode="stretch"
                />
              </View>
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
        colors={['#232B54', '#161B38']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.rightPanel, isUnitSelected && styles.rightPanelCompact]}
      >
        <View style={styles.rightHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(6) }}>
            <ResIcon name="statDamage" size={s(26)} />
            <GameText style={[styles.rightTitle, { color: '#FFFFFF', letterSpacing: 0.6 }]}>{`EQUIPPED CREW  ${battleCrew.filter(Boolean).length}/${isRig ? rigBoxTotal : CASTLE_HERO_SLOTS}`}</GameText>
          </View>
          <TouchableOpacity
            style={styles.homeBtn}
            sound="back"
            onPress={onBack}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Return to home"
          >
            <LinearGradient colors={['#384152', '#1C212C']} style={styles.homeBtnGrad}>
              <ResIcon name="home" size={s(24)} style={{ transform: [{ skewX: '10deg' }] }} />
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.rightScroll}>
          <View style={styles.cardGrid}>
            {Array.from({
              // Rig: one tile per box plus one locked "Add Rig Box" tile. Castle: one per block
              length: isRig ? Math.min(RIG_CREW_SLOTS, Math.max(6, rigBoxTotal + 1)) : CASTLE_HERO_SLOTS,
            }).map((_, n) => {
              const idx = isRig ? n : seatOrder[n];
              const unlock = getSlotUnlockState(idx, castle, rigBoxCount);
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
                    <WhiteLockIcon size={s(26)} />
                    <OutlineText style={styles.lockReason} strokeWidth={s(1.2)}>{unlock.reason}</OutlineText>
                    {unlock.status === 'lockedByCastle' && (
                      <OutlineText style={styles.lockHint} strokeWidth={s(1)}>TAP TO BUILD</OutlineText>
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
              const training = heroTraining?.id === owned.defId;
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
                      <OutlineText style={styles.lvlBadgeLabel} strokeWidth={s(1.2)}>LVL</OutlineText>
                      <OutlineText style={styles.lvlBadgeNum} strokeWidth={s(1.5)}>{owned.level}</OutlineText>
                    </View>
                    {training && <TrainCardFx width={s(74)} height={s(100)} />}
                    <View style={styles.cardBarTrack}>
                      {training ? <TrainTick training={heroTraining}>{(_, p) => <TrainBar progress={p} />}</TrainTick> : <View style={[styles.cardBarFillGreen, { width: `${pct}%` }]} />}
                      <OutlineText style={styles.cardBarCount} strokeWidth={s(1.3)} numberOfLines={1}>
                        {training ? <TrainTick training={heroTraining}>{(left) => formatTrainTime(left)}</TrainTick> : `${owned.cards}/${cost.cards}`}
                      </OutlineText>
                    </View>
                  </View>
                  {upgradable && !training && (
                    <Svg width={s(20)} height={s(22)} viewBox="0 0 20 22" style={styles.cardUpArrow} pointerEvents="none">
                      <Path
                        d="M 10,1 L 19,10 L 14,10 L 14,20 L 6,20 L 6,10 L 1,10 Z"
                        fill="#76EE22"
                        stroke="#080B14"
                        strokeWidth={2}
                        strokeLinejoin="round"
                      />
                    </Svg>
                  )}
                </TouchableOpacity>
              );
            })}

          </View>

          <LinearGradient
            colors={['#05060C', '#10152C']}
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
            {/* (heroes already in the crew show up top in EQUIPPED CREW, not here again) */}
            {ALL_HERO_IDS.filter((id) => fitsWorld(id) && !inBattle(id)).map(renderHeroTile)}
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
      {/* ================= UPGRADE HERO (one or several levels) ================= */}
      <HeroUpgradePopup
        visible={showUpgradeModal && !!selectedOwned}
        unit={selectedOwned ?? null}
        name={selectedDef?.name ?? ''}
        maxLevel={maxLevel}
        coins={coins}
        gems={gems}
        gemsPerCard={GEMS_PER_CARD}
        onClose={() => setShowUpgradeModal(false)}
        onBuyCards={
          onBuyCards && selectedOwned
            ? (count, gemCost) => onBuyCards(selectedOwned.defId, count, gemCost)
            : undefined
        }
        onUpgrade={(levels) => {
          if (!selectedOwned) return;
          // training starts now; the level-up plays when the timer ends
          onUpgradeUnit(selectedOwned.defId, levels);
          setShowUpgradeModal(false);
          setNoticeMsg(null);
        }}
        training={heroTraining}
        trainingName={heroTraining ? String((unitsConfig.units as Record<string, { name?: string }>)[heroTraining.id]?.name ?? '') : ''}
        onFinishTraining={(gemCost) => {
          onFinishTraining?.(gemCost);
          setShowUpgradeModal(false);
        }}
      />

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
  root: { flex: 1, flexDirection: 'row', backgroundColor: '#161C42' },
  fillAbs: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  tileFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },

  // ================= LEFT PANE =================
  leftPane: { flex: 0.46, overflow: 'hidden', paddingHorizontal: 12, paddingTop: 12, paddingBottom: 6 },

  // a bit larger than the pane, so the blur's soft edge stays outside
  leftBg: { position: 'absolute', top: '-3%', left: '-3%', width: '106%', height: '106%' },
  leftTopBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, zIndex: 5 },
  // black plate off the left edge, like the hero's name plate
  crewPlate: { width: 132, height: 42, marginLeft: -12, paddingLeft: 18, justifyContent: 'center' },
  crewPlateText: { color: '#FFFFFF', fontSize: 22, letterSpacing: 0.6, transform: [{ rotate: '-1.5deg' }] },
  pillRow: { flexDirection: 'row', gap: 14, marginLeft: 'auto' },

  banner: {
    flexDirection: 'row', overflow: 'hidden', backgroundColor: '#1A4250',
    borderRadius: 8, borderWidth: 1.5, borderColor: 'rgba(148,206,227,0.25)',
  },

  upgradeBtnDim: { opacity: 0.72 },

  equipCta: {
    paddingVertical: 6, borderRadius: 7, backgroundColor: '#1C86F2', borderWidth: 2, borderColor: '#070A18', borderBottomWidth: 4,
    alignItems: 'center', transform: [{ skewX: '-5deg' }],
  },
  equipCtaRed: { backgroundColor: '#E2332B' },
  equipCtaText: { color: '#FFFFFF', fontSize: 12, letterSpacing: 0.4 },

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
  heroPane: { flex: 0.6, overflow: 'hidden', paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8 },
  checker: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row', flexWrap: 'wrap' },
  checkerCell: { width: '10%', aspectRatio: 1 },
  checkerCellOn: { backgroundColor: 'rgba(8,12,44,0.16)' },
  heroTopBar: { flexDirection: 'row', alignItems: 'center', gap: 18, zIndex: 5 },
  // runs off the left edge, like the home button off the right one
  heroBackBtn: {
    width: 88, height: 40, marginLeft: -22, paddingLeft: 12, borderRadius: 6, overflow: 'hidden',
    transform: [{ skewX: '-8deg' }], borderWidth: 2, borderBottomWidth: 3.5, borderColor: '#070A18',
    justifyContent: 'center', alignItems: 'center',
  },
  heroPill: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 32, paddingRight: 12 },
  heroPillBg: {
    position: 'absolute', left: 14, right: 0, top: 3, bottom: 3, borderRadius: 6,
    backgroundColor: '#05060C', transform: [{ skewX: '-8deg' }],
  },
  heroPillText: { color: '#FFFFFF', fontSize: 18 },

  heroMain: { flex: 1, flexDirection: 'row', gap: 12, marginTop: 1 },
  heroLeftCol: { flex: 1.15, alignItems: 'center' },
  // Above the hero sprite (zIndex) so a tall hero never covers the name.
  nameBanner: { alignSelf: 'stretch', marginLeft: -12, height: 74, justifyContent: 'center', zIndex: 3, elevation: 3 },
  nameBody: { paddingLeft: 14, paddingRight: 34, paddingTop: 5, transform: [{ rotate: '-2.5deg' }] },
  nameRarity: { fontSize: 14, lineHeight: 17, letterSpacing: 0.4 },
  nameText: { color: '#FFFFFF', fontSize: 24, lineHeight: 28 },
  nameTextLong: { fontSize: 19, lineHeight: 24 },
  nameLvl: { color: '#FFFFFF', fontSize: 13.5, lineHeight: 17 },
  nameTags: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nameTag: { paddingHorizontal: 6, borderRadius: 4, transform: [{ skewX: '-8deg' }] },
  nameTagOn: { backgroundColor: '#2E8B3A' },
  nameTagOff: { backgroundColor: '#9A6A10' },
  nameTagWarn: { backgroundColor: '#B8322A' },
  nameTagText: { color: '#FFFFFF', fontSize: 9.5, lineHeight: 14, letterSpacing: 0.5 },

  // The hero is the star of this panel: it gets all the height the rest leaves.
  heroSpriteBox: { flex: 1, alignSelf: 'stretch', marginTop: -14, marginLeft: 46, justifyContent: 'flex-end', alignItems: 'center', minHeight: 90, zIndex: 4, elevation: 4 },
  tryBtn: {
    flexShrink: 0, width: 56, borderRadius: 7, overflow: 'hidden', transform: [{ skewX: '-5deg' }],
    borderWidth: 2, borderColor: '#070A18',
  },
  tryFill: { flex: 1, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 4, borderBottomColor: '#0E3F96' },
  tryText: { color: '#FFFFFF', fontSize: 9, lineHeight: 11, letterSpacing: 0.6 },
  heroShadow: {
    position: 'absolute', bottom: 0, width: '56%', height: 16, opacity: 0.35,
  },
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
    alignSelf: 'stretch', marginLeft: 30, marginRight: 14, marginTop: 4, height: 21, borderRadius: 4,
    backgroundColor: '#12183A', borderWidth: 2, borderColor: '#070A18', justifyContent: 'center', alignItems: 'center',
  },
  heroTrainFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 2, overflow: 'hidden' },
  heroCardFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 2, backgroundColor: '#69D016', borderBottomWidth: 3, borderBottomColor: '#4AA50A' },
  heroCardText: { color: '#FFFFFF', fontSize: 14 },
  heroCardArrow: { position: 'absolute', left: -20, top: -9 },
  // fills the column: the green button takes what TRY leaves, so nothing is cut at the edge
  heroActionRow: { flexDirection: 'row', alignSelf: 'stretch', gap: 7, marginTop: 6, marginLeft: 14, marginRight: 14 },
  heroUpgradeBtn: {
    flex: 1, minWidth: 0, borderRadius: 7, overflow: 'hidden', transform: [{ skewX: '-5deg' }],
    borderWidth: 2, borderColor: '#070A18',
  },
  heroUpgradeFill: { paddingVertical: 5, paddingHorizontal: 8, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 4, borderBottomColor: '#3A8D06' },
  heroUpgradeText: { color: '#FFFFFF', fontSize: 18, letterSpacing: 0.3 },

  heroStatsCol: { flex: 0.95, gap: 8, justifyContent: 'center' },
  statPanel: { gap: 6, paddingVertical: 9, paddingLeft: 5, paddingRight: 9, borderRadius: 10, backgroundColor: 'rgba(9,13,42,0.38)' },
  statTile: { flexDirection: 'row', alignItems: 'center', height: 42 },
  statTileBg: {
    position: 'absolute', top: 2, bottom: 0, left: 6, right: 0, borderRadius: 5,
    backgroundColor: 'rgba(4,6,16,0.82)', transform: [{ skewX: '-7deg' }],
  },
  statTileBody: { flex: 1, paddingLeft: 9, paddingRight: 4 },
  statTileRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  statTileLabel: { color: '#D3DAEC', fontSize: 10, lineHeight: 12, letterSpacing: 0.3 },
  statTileValue: { color: '#FFFFFF', fontSize: 19, lineHeight: 23 },
  statTileGain: { color: '#35F02B', fontSize: 14 },

  descBubble: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, paddingHorizontal: 10, paddingVertical: 5 },
  descBg: { position: 'absolute', top: 0, left: -2, right: -2, bottom: 0, borderRadius: 4, backgroundColor: '#0A78F5', transform: [{ rotate: '-0.5deg' }] },
  descSpikesL: { position: 'absolute', left: -12, top: -9 },
  descSpikesR: { position: 'absolute', right: -10, top: -12 },
  descIconWrap: { width: 38, height: 38, justifyContent: 'center', alignItems: 'center' },
  descIcon: { width: 40, height: 42 },
  descDivider: { width: 2, alignSelf: 'stretch', backgroundColor: '#0659BD', borderRadius: 1 },
  descText: { flex: 1, color: '#FFFFFF', fontSize: 10.5, lineHeight: 13.5 },
  descTextLong: { fontSize: 9.5, lineHeight: 12 },

  // ================= RIGHT PANE =================
  rightPanel: { flex: 0.54, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 8, borderLeftWidth: 2, borderLeftColor: '#060812' },
  rightPanelCompact: { flex: 0.40, paddingHorizontal: 10, paddingTop: 12, paddingBottom: 8, borderLeftWidth: 2, borderLeftColor: '#060812' },
  rightHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  rightTitle: { color: '#FFFFFF', fontSize: 20, letterSpacing: 0.3 },
  homeBtn: {
    width: 86, height: 40, marginTop: -2, marginRight: -18, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    borderTopWidth: 1.5, borderLeftWidth: 1.5, borderBottomWidth: 3,
    borderTopColor: '#6E7B91', borderLeftColor: '#4A5468', borderBottomColor: '#090C12',
    overflow: 'hidden', transform: [{ skewX: '-10deg' }],
  },
  homeBtnGrad: {
    flex: 1, paddingRight: 14, alignItems: 'center', justifyContent: 'center',
  },
  rightScroll: { paddingTop: 4, paddingBottom: 8 },

  cardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 4 },
  unitCard: {
    width: 84, height: 112, borderRadius: 9, backgroundColor: '#FFFFFF',
    padding: 3, borderWidth: 2, borderBottomWidth: 4, borderColor: '#080B14',
  },
  unitCardSelected: { borderColor: '#35C8FF' },
  cardFace: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    borderRadius: 5.5, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(8,11,20,0.25)',
  },
  cardHalo: {
    position: 'absolute', top: 14, width: 66, height: 66, borderRadius: 33,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  cardPortrait: { width: 70, height: 74, marginBottom: 12 },
  lvlBadge: {
    position: 'absolute', top: 2, right: 4, flexDirection: 'row', alignItems: 'baseline', gap: 2,
  },
  lvlBadgeLabel: { color: '#FFFFFF', fontSize: 8 },
  lvlBadgeNum: { color: '#FFFFFF', fontSize: 13 },
  cardBarTrack: {
    position: 'absolute', bottom: 3, left: 3, right: 3, height: 18, borderRadius: 4,
    backgroundColor: '#1A1E2E', borderWidth: 1.5, borderColor: '#080B14',
    overflow: 'hidden', justifyContent: 'center', alignItems: 'center',
  },
  cardBarFillGreen: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#6CD91A' },
  cardBarCount: { color: '#FFFFFF', fontSize: 10.5 },
  cardUpArrow: {
    position: 'absolute', bottom: 2, left: -3, zIndex: 5,
  },

  lockTile: {
    width: 84, height: 112, borderRadius: 8, backgroundColor: '#0F1426', overflow: 'hidden',
    borderWidth: 2, borderColor: '#060812',
    justifyContent: 'center', alignItems: 'center', gap: 5, paddingHorizontal: 4,
  },
  lockReason: { color: '#FFFFFF', fontSize: 10, textAlign: 'center', lineHeight: 12 },
  lockHint: { color: '#FFD24A', fontSize: 7.5, letterSpacing: 0.4 },
  emptyTile: {
    width: 84, height: 112, borderRadius: 8, backgroundColor: 'rgba(15, 20, 38, 0.72)',
    borderWidth: 2, borderColor: '#4A6294', borderStyle: 'dashed',
    justifyContent: 'center', alignItems: 'center',
  },
  emptyPlusDisc: {
    width: 36, height: 36, borderRadius: 18, marginBottom: 3,
    backgroundColor: '#FFC21A', borderWidth: 1.5, borderColor: '#060812',
    justifyContent: 'center', alignItems: 'center',
  },
  emptyPlus: { color: '#FFFFFF', fontSize: 22, lineHeight: 24 },
  emptyLabel: { color: '#E2EFF4', fontSize: 9 },

  band: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, marginTop: 8,
    backgroundColor: '#0B0F1E', borderWidth: 1.5, borderColor: '#1E2642',
  },
  bandTitle: { color: '#FFD24A', fontSize: 13 },
  bandTrack: {
    flex: 1, height: 6, marginHorizontal: 10, borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden',
  },
  bandFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3, backgroundColor: '#FFC21A' },
  bandCount: { color: '#D6E8EF', fontSize: 9 },

  collRow: { gap: 8, paddingVertical: 8, paddingRight: 6, paddingLeft: 4 },
  collTile: {
    width: 84, height: 108, borderRadius: 9, backgroundColor: '#FFFFFF',
    padding: 3, borderWidth: 2, borderBottomWidth: 4, borderColor: '#080B14',
  },
  collFace: {
    width: '100%', height: '100%', borderRadius: 5, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(8,11,20,0.25)',
  },
  collChecker: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    flexDirection: 'row', flexWrap: 'wrap',
  },
  collCheckCell: { width: '33.33%', height: '25%' },
  collCheckOn: { backgroundColor: 'rgba(255,255,255,0.10)' },
  // (the 3x4 checker above comes out as two light columns: two views instead of twelve)
  collStripe: { position: 'absolute', top: 0, bottom: 0, width: '33.33%', backgroundColor: 'rgba(255,255,255,0.10)' },
  collTopTag: { position: 'absolute', top: 2, left: 0, right: 0, alignItems: 'center' },
  collTopTagText: { color: '#FFFFFF', fontSize: 10.5, letterSpacing: 0.3 },
  collTileEquipped: { borderColor: '#4ADE80' },
  collFootEquipped: { backgroundColor: '#26A83A' },
  otherBand: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6,
    borderRadius: 4, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#060810',
  },
  otherBandText: { color: '#FFD03B', fontSize: 13, letterSpacing: 0.4 },
  equipOff: { paddingVertical: 6, borderRadius: 7, backgroundColor: '#4A5478', borderWidth: 2, borderColor: '#070A18', alignItems: 'center', transform: [{ skewX: '-5deg' }] },
  collTileBuyable: { borderColor: '#FFD03B' },
  collTileSelected: { borderColor: '#35C8FF' },
  collImg: { width: 68, height: 74, marginTop: 10, marginBottom: 12 },
  collTrain: {
    position: 'absolute', top: 18, left: 2, right: 2, height: 13, borderRadius: 4,
    backgroundColor: 'rgba(242,169,0,0.92)', borderWidth: 1, borderColor: '#FFE38A',
    flexDirection: 'row', gap: 2, alignItems: 'center', justifyContent: 'center',
  },
  collTrainText: { color: '#FFFFFF', fontSize: 7.5 },
  collFoot: {
    position: 'absolute', bottom: 2, left: 2, right: 2, height: 17,
    borderRadius: 4, backgroundColor: '#1A1E2E', borderWidth: 1.5, borderColor: '#080B14',
    justifyContent: 'center', alignItems: 'center',
  },
  collFootText: { color: '#FFFFFF', fontSize: 9.5 },

  // ================= MODALS =================
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(6,8,22,0.84)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalCard: {
    width: '90%', maxWidth: 470, backgroundColor: '#1D2447', borderRadius: 14,
    transform: [{ skewX: '-4deg' }],
    borderWidth: 2.5, borderColor: '#4A5BA8',
    borderTopWidth: 4, borderTopColor: '#FFB800',
    paddingHorizontal: 16, paddingVertical: 12, gap: 8,
  },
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
