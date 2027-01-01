import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  ScrollView,
  View,
} from 'react-native';
import { SoundPressable as Pressable, TouchableOpacity } from './SoundTouchable';
import { LinearGradient } from 'expo-linear-gradient';
import { FlatFill } from './FlatFill';
import Svg, { Defs, Ellipse, LinearGradient as SvgGrad, Path, Polygon, Stop } from 'react-native-svg';
import { arenasForMode, GameMode, getArenaForTrophies, getNextMilestone } from '../features/arenas/arenaRules';
import { ALL_HERO_IDS, getHeroUnlockRequirement, getHeroWorld, getUnitStatsForLevel, getUpgradeCost, isCastleOnlyHero, OwnedUnit } from '../features/units/unitsRules';
import { CASTLE_MATERIALS, CASTLE_MAX_LEVEL, computeCastleStats, getBlockLevel, getCastleLevelArena } from '../features/castle/castleRules';
import { CASTLE_ART, getCastleTop, getShip } from './CastleView';
import { DEFAULT_RIG_BOXES, getRigBoxLevel, getRigLevel, getRigLevelArena, getRigMaxPieces, RIG_LEVELS, RIG_MAX_LEVEL, rigPieceCount, RigBoxes, WarRigId } from '../features/castle/warRigsConfig';
import WarRigView, { getWarRigFitWidth } from './WarRigView';
import { HomeCastle, HomeRig } from './HomeBuildView';
import { currentCastle, currentRig, RigBuildJob } from '../features/castle/inProgress';
import { AMMO_CONFIGS, ARENA_PRESETS, DEFAULT_PLAYER_CASTLE } from '../game/castleLayouts';
import { AmmoType, ArenaPreset, CastleCell } from '../types/game';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { AppText as Text, GameText, HudStrokeText as OutlineText } from './GameText';
import { CastleIcon, CogIcon, CoinIcon, GemIcon, GiftIcon, ICON_IMAGES, IconLabel, KnightIcon, LockIcon, MailIcon, SwordsIcon, TrophyIcon, TrophyPodiumIcon, WoodIcon } from './MenuIcons';
import { NATIVE_DRIVER } from '../utils/animation';
import HomeRewardFx, { HomeRewardDelta, RewardKey, RewardTargets } from './HomeRewardFx';
import { BATTLE_POWERS_ON, GemPack, PowerPack } from '../features/economy/gemShop';
import { GrantedCard } from '../features/units/heroCards';
import { HeroCard, HeroCardBack } from './HeroCard';
import { HeroSky, HeroTouch } from './HeroTouch';
import { getBanner } from '../features/banners';
import { getPlayerRank } from '../features/ranks';
import { BannerFill } from './BannerFill';
import { RankBadge } from './RankBadge';
import { HeroCardsModal } from './HeroCardsModal';
import { ShopScreen } from './ShopScreen';
import { closePopup, openPopup, useHome, useWhileSeen } from './homeState';
import { steady } from './steady';
import { MailboxModal } from './MailboxModal';
import { isUnread, shownMails, useMail } from '../store/mailStore';
import { TasksIcon } from './QuestsScreen';
import SettingsPanel from './SettingsPanel';
import { useAccount } from '../store/accountStore';
import { PAINTED_DOCK_BGS, PAINTED_ROAD_BGS } from '../features/arenas/paintedBackgrounds';
import { formatAmount } from '../utils/formatAmount';

// the full castle / tank, every block at its last level (Stone)
const CASTLE_MAX_ICON = require('../../assets/common/icons/castle_max.webp');
const TANK_MAX_ICON = require('../../assets/common/icons/tank_max.webp');
/**
 * Jungle home on the water: one painted picture with the lake and the dock already in it.
 * Rows of that picture (art px): the castle's waterline sits in the lake just behind the dock,
 * and the crew's feet on the dock's planks.
 */
const HOME_PAINTED_DOCKS = PAINTED_DOCK_BGS;
// walk: the crew's feet in the middle of the planks (490-518); they walk in one row there.
const PAINTED = { h: 672, water: 486, walk: 509 }; // same rows in every painted dock picture
/**
 * Mad Max: painted pictures with the road already in them (no separate road strip).
 * Rows of each picture: rig = the tank's wheels on the road's back half (just above the
 * yellow dashes), walk = the crew's feet on its front half.
 */
const HOME_PAINTED_ROADS = PAINTED_ROAD_BGS;

const CREW_SPRITES: Record<AmmoType, any> = {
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

const CREW_ORDER: AmmoType[] = ['iron_ball', 'goblin_bomber', 'archer', 'wizard', 'frost_golem', 'pyro_drake'];
// Every castle hero who can walk the home page; all of them are out on the home screen.
// Sea heroes (venomfin_reaver, kraken_corsair, lurefin_siren) stay in the water via SWIMMERS / SirenVisitor.
// serpent_harpy uses its own continuous swim-and-fly SerpentHero loop (never vanishes mid-air/mid-water).
const CASTLE_HOME_CREW: AmmoType[] = [
  ...CREW_ORDER,
  'cactus_gunslinger', 'harpy_warrior', 'lava_golem', 'mantis_blade', 'mummy_pharaoh', 'pumpkin_scarecrow',
  'scorpion_queen', 'sea_queen', 'sea_witch', 'snail_warrior',
];
const CASTLE_HOME_WALKERS = CASTLE_HOME_CREW.length;
// Every Mad Max hero who can walk the home page when in Mad Max mode.
const MADMAX_HOME_CREW: AmmoType[] = [
  'scrap_raider', 'frost_wastelander', 'crystal_breaker', 'lava_forged', 'wasteland_chief',
  'ice_pickaxer', 'arctic_harpooner', 'frost_brawler', 'steam_juggernaut', 'drill_miner',
  'crystal_miner', 'sonic_striker', 'iron_bastion', 'plasma_gunner', 'amethyst_mage',
  'scrap_cleaver', 'chain_hooker', 'magma_blaster', 'forge_hammer', 'molten_caster',
  'crome_prophet', 'dune_stalker', 'water_keeper', 'magnet_scavenger', 'wardrum_bruiser',
];
/** With the Performance setting on: fewer moving heroes, so a slow phone keeps up. */
const CASTLE_HOME_WALKERS_LIGHT = 6;
/** Always out on the home page (the rest of the walkers are picked at random). */
const CASTLE_HOME_ALWAYS: AmmoType[] = ['sea_queen', 'snail_warrior', 'harpy_warrior', 'serpent_harpy', 'sea_witch', 'mummy_pharaoh', 'scorpion_queen', 'mantis_blade'];
/**
 * How a hero gets about on the home page: walk = legs swing (the default); hop = no legs (a tail
 * or tentacles), so it bounces along in hops, squashing as it lands; crawl = the snail: it creeps
 * very slowly across the whole road and back, leaving a wet trail; fly = wings: it flies
 * along above the ground, rising and dipping with each wing beat; glide = a tail: it moves along
 * at the walkers' pace in one piece (no legs to swing), swaying gently as it goes; float = drifts
 * through the air a little above the ground like a jellyfish, rising softly with each slow pulse;
 * scuttle = the scorpion: many quick little steps (its legs skitter), its body low and steady,
 * its raised tail swaying and twitching over its back.
 */
type HomeGait = 'walk' | 'hop' | 'crawl' | 'fly' | 'glide' | 'float' | 'scuttle';
const HOME_GAIT: Partial<Record<AmmoType, HomeGait>> = {
  sea_queen: 'crawl',
  sea_witch: 'float',
  scorpion_queen: 'scuttle',
  serpent_harpy: 'fly',
  harpy_warrior: 'fly',
  snail_warrior: 'crawl',
  drill_miner: 'glide',
  iron_bastion: 'glide',
};
/** One crossing of the whole road by a crawler: very slow. Then it stays out of sight while its trail dries. */
const CRAWL_MS = 410000;
/** The part of that time it creeps; the rest is for the drying. */
const CRAWL_MOVE = 0.975;
const CRAWL_PHASES = Array.from({ length: 961 }, (_, i) => i / 960);
/** What chance decides about a crossing: the size, width and start of the bends in its line. */
const CRAWL_DICE = 6;
const rollCrawl = () => Array.from({ length: CRAWL_DICE * 2 }, () => Math.random());

// ---- Hero cutout rig -------------------------------------------------------
// The crew sprites are flat, front-facing images. To get any believable motion
// we slice each source sprite into four pieces (all generated from the existing
// art by scripts/build_crew_rig_parts.py):
//
//   body_top      head + torso + arms (above the leg seam)
//   body_bottom   static bits below the seam (staff, tail, robe) with the leg
//                 windows punched out
//   leg_l / leg_r the two legs, each cropped tightly around the hip
//
// Coordinates below are in source-sprite pixels and MUST match the values in
// scripts/build_crew_rig_parts.py. Replacing these placeholder slices with
// artist-made part PNGs is then only a file swap (keep the same names/sizes).
type HeroPartBox = { clipL: number; clipR: number; pivotX: number };
type HeroRigConfig = {
  srcW: number;
  srcH: number;
  hipY: number;
  bodyBottom: number;
  legTop: number;
  legL: HeroPartBox;
  legR: HeroPartBox;
};

const HERO_RIGS: Record<string, HeroRigConfig> = {
  iron_ball: {
    srcW: 110, srcH: 144, hipY: 121, bodyBottom: 126, legTop: 115,
    legL: { clipL: 8, clipR: 56, pivotX: 26 },
    legR: { clipL: 58, clipR: 110, pivotX: 90 },
  },
  goblin_bomber: {
    srcW: 121, srcH: 144, hipY: 121, bodyBottom: 126, legTop: 115,
    legL: { clipL: 0, clipR: 48, pivotX: 19 },
    legR: { clipL: 50, clipR: 121, pivotX: 80 },
  },
  archer: {
    srcW: 128, srcH: 144, hipY: 121, bodyBottom: 126, legTop: 115,
    legL: { clipL: 20, clipR: 60, pivotX: 43 },
    legR: { clipL: 61, clipR: 100, pivotX: 81 },
  },
  wizard: {
    srcW: 126, srcH: 144, hipY: 121, bodyBottom: 126, legTop: 115,
    legL: { clipL: 28, clipR: 58, pivotX: 38 },
    legR: { clipL: 60, clipR: 85, pivotX: 76 },
  },
  frost_golem: {
    srcW: 110, srcH: 144, hipY: 121, bodyBottom: 126, legTop: 115,
    legL: { clipL: 8, clipR: 55, pivotX: 24 },
    legR: { clipL: 56, clipR: 110, pivotX: 91 },
  },
  pyro_drake: {
    srcW: 110, srcH: 144, hipY: 121, bodyBottom: 126, legTop: 115,
    legL: { clipL: 19, clipR: 45, pivotX: 31 },
    legR: { clipL: 56, clipR: 110, pivotX: 79 },
  },
};

type HeroRigParts = { bodyTop: any; bodyBottom: any; legL: any; legR: any };
const HERO_RIG_PARTS: Record<string, HeroRigParts> = {
  iron_ball: {
    bodyTop: require('../../assets/heroes/castle/rig/iron_ball_body_top.png'),
    bodyBottom: require('../../assets/heroes/castle/rig/iron_ball_body_bottom.png'),
    legL: require('../../assets/heroes/castle/rig/iron_ball_leg_l.png'),
    legR: require('../../assets/heroes/castle/rig/iron_ball_leg_r.png'),
  },
  goblin_bomber: {
    bodyTop: require('../../assets/heroes/castle/rig/goblin_bomber_body_top.png'),
    bodyBottom: require('../../assets/heroes/castle/rig/goblin_bomber_body_bottom.png'),
    legL: require('../../assets/heroes/castle/rig/goblin_bomber_leg_l.png'),
    legR: require('../../assets/heroes/castle/rig/goblin_bomber_leg_r.png'),
  },
  archer: {
    bodyTop: require('../../assets/heroes/castle/rig/archer_body_top.png'),
    bodyBottom: require('../../assets/heroes/castle/rig/archer_body_bottom.png'),
    legL: require('../../assets/heroes/castle/rig/archer_leg_l.png'),
    legR: require('../../assets/heroes/castle/rig/archer_leg_r.png'),
  },
  wizard: {
    bodyTop: require('../../assets/heroes/castle/rig/wizard_body_top.png'),
    bodyBottom: require('../../assets/heroes/castle/rig/wizard_body_bottom.png'),
    legL: require('../../assets/heroes/castle/rig/wizard_leg_l.png'),
    legR: require('../../assets/heroes/castle/rig/wizard_leg_r.png'),
  },
  frost_golem: {
    bodyTop: require('../../assets/heroes/castle/rig/frost_golem_body_top.png'),
    bodyBottom: require('../../assets/heroes/castle/rig/frost_golem_body_bottom.png'),
    legL: require('../../assets/heroes/castle/rig/frost_golem_leg_l.png'),
    legR: require('../../assets/heroes/castle/rig/frost_golem_leg_r.png'),
  },
  pyro_drake: {
    bodyTop: require('../../assets/heroes/castle/rig/pyro_drake_body_top.png'),
    bodyBottom: require('../../assets/heroes/castle/rig/pyro_drake_body_bottom.png'),
    legL: require('../../assets/heroes/castle/rig/pyro_drake_leg_l.png'),
    legR: require('../../assets/heroes/castle/rig/pyro_drake_leg_r.png'),
  },
};

// ---- Walk rig for single-image heroes --------------------------------------
// Mad Max heroes walk the home road in side view: their right-profile art
// (assets/heroes/madmax/home_side, trimmed copies of right_profile_heros) is
// sliced at runtime into a static upper body plus a back and a front leg
// window that swing from the hip. `ar` is the image's width/height and
// `split` the x share between the two legs. The art faces right; the crew
// mirrors it when walking left.
const SLICE_RIGS: Record<string, { src: any; ar: number; split: number; hip?: number }> = {
  // Castle crew: 3/4 art already facing right; short chibi legs, so a lower hip.
  iron_ball: { src: require('../../assets/heroes/castle/crew_iron_ball.webp'), ar: 0.7654, split: 0.566, hip: 0.758 },
  goblin_bomber: { src: require('../../assets/heroes/castle/crew_goblin_bomber.webp'), ar: 0.8023, split: 0.455, hip: 0.746 },
  archer: { src: require('../../assets/heroes/castle/crew_archer.webp'), ar: 0.8543, split: 0.485, hip: 0.758 },
  wizard: { src: require('../../assets/heroes/castle/crew_wizard.webp'), ar: 0.809, split: 0.440, hip: 0.778 },
  frost_golem: { src: require('../../assets/heroes/castle/crew_frost_golem.webp'), ar: 0.7534, split: 0.570, hip: 0.752 },
  pyro_drake: { src: require('../../assets/heroes/castle/crew_pyro_drake.webp'), ar: 0.9041, split: 0.536, hip: 0.789 },
  amethyst_mage: { src: require('../../assets/heroes/madmax/home_side/crew_amethyst_mage.webp'), ar: 0.4922, split: 0.45 },
  arctic_harpooner: { src: require('../../assets/heroes/madmax/home_side/crew_arctic_harpooner.webp'), ar: 0.6289, split: 0.326 },
  chain_hooker: { src: require('../../assets/heroes/madmax/home_side/crew_chain_hooker.webp'), ar: 0.4648, split: 0.416 },
  crome_prophet: { src: require('../../assets/heroes/madmax/home_side/crew_crome_prophet.webp'), ar: 0.5898, split: 0.414 },
  crystal_breaker: { src: require('../../assets/heroes/madmax/home_side/crew_crystal_breaker.webp'), ar: 0.4492, split: 0.391 },
  crystal_miner: { src: require('../../assets/heroes/madmax/home_side/crew_crystal_miner.webp'), ar: 0.5469, split: 0.396 },
  drill_miner: { src: require('../../assets/heroes/madmax/home_side/crew_drill_miner.webp'), ar: 0.7305, split: 0.5 },
  dune_stalker: { src: require('../../assets/heroes/madmax/home_side/crew_dune_stalker.webp'), ar: 0.707, split: 0.42 },
  forge_hammer: { src: require('../../assets/heroes/madmax/home_side/crew_forge_hammer.webp'), ar: 0.5547, split: 0.398 },
  frost_brawler: { src: require('../../assets/heroes/madmax/home_side/crew_frost_brawler.webp'), ar: 0.6445, split: 0.442 },
  frost_wastelander: { src: require('../../assets/heroes/madmax/home_side/crew_frost_wastelander.webp'), ar: 0.6172, split: 0.405 },
  ice_pickaxer: { src: require('../../assets/heroes/madmax/home_side/crew_ice_pickaxer.webp'), ar: 0.5859, split: 0.347 },
  iron_bastion: { src: require('../../assets/heroes/madmax/home_side/crew_iron_bastion.webp'), ar: 0.5234, split: 0.38 },
  lava_forged: { src: require('../../assets/heroes/madmax/home_side/crew_lava_forged.webp'), ar: 0.5469, split: 0.307 },
  magma_blaster: { src: require('../../assets/heroes/madmax/home_side/crew_magma_blaster.webp'), ar: 0.5195, split: 0.398 },
  magnet_scavenger: { src: require('../../assets/heroes/madmax/home_side/crew_magnet_scavenger.webp'), ar: 0.6328, split: 0.417 },
  molten_caster: { src: require('../../assets/heroes/madmax/home_side/crew_molten_caster.webp'), ar: 0.5742, split: 0.418 },
  plasma_gunner: { src: require('../../assets/heroes/madmax/home_side/crew_plasma_gunner.webp'), ar: 0.5, split: 0.316 },
  scrap_cleaver: { src: require('../../assets/heroes/madmax/home_side/crew_scrap_cleaver.webp'), ar: 0.4961, split: 0.346 },
  scrap_raider: { src: require('../../assets/heroes/madmax/home_side/crew_scrap_raider.webp'), ar: 0.5273, split: 0.426 },
  sonic_striker: { src: require('../../assets/heroes/madmax/home_side/crew_sonic_striker.webp'), ar: 0.5742, split: 0.333 },
  steam_juggernaut: { src: require('../../assets/heroes/madmax/home_side/crew_steam_juggernaut.webp'), ar: 0.5234, split: 0.396 },
  wardrum_bruiser: { src: require('../../assets/heroes/madmax/home_side/crew_wardrum_bruiser.webp'), ar: 0.5625, split: 0.462 },
  wasteland_chief: { src: require('../../assets/heroes/madmax/home_side/crew_wasteland_chief.webp'), ar: 0.5195, split: 0.312 },
  water_keeper: { src: require('../../assets/heroes/madmax/home_side/crew_water_keeper.webp'), ar: 0.7188, split: 0.356 },
  cactus_gunslinger: { src: require('../../assets/heroes/castle/crew_cactus_gunslinger.webp'), ar: 0.9538, split: 0.473, hip: 0.76 },
  harpy_warrior: { src: require('../../assets/heroes/castle/crew_harpy_warrior.webp'), ar: 0.7827, split: 0.368, hip: 0.76 },
  lava_golem: { src: require('../../assets/heroes/castle/crew_lava_golem.webp'), ar: 0.8635, split: 0.472, hip: 0.76 },
  mantis_blade: { src: require('../../assets/heroes/castle/rig/mantis_blade_body.webp'), ar: 0.7769, split: 0.479, hip: 0.76 },
  mummy_pharaoh: { src: require('../../assets/heroes/castle/crew_mummy_pharaoh.webp'), ar: 0.7519, split: 0.46, hip: 0.68 },
  pumpkin_scarecrow: { src: require('../../assets/heroes/castle/crew_pumpkin_scarecrow.webp'), ar: 0.8212, split: 0.427, hip: 0.76 },
  scorpion_queen: { src: require('../../assets/heroes/castle/rig/scorpion_queen_body.webp'), ar: 0.7827, split: 0.5, hip: 0.72 },
  sea_queen: { src: require('../../assets/heroes/castle/crew_sea_queen.webp'), ar: 0.7827, split: 0.440, hip: 0.76 },
  sea_witch: { src: require('../../assets/heroes/castle/crew_sea_witch.webp'), ar: 0.7923, split: 0.498, hip: 0.76 },
  serpent_harpy: { src: require('../../assets/heroes/castle/crew_serpent_harpy.webp'), ar: 0.6981, split: 0.486, hip: 0.76 },
  snail_warrior: { src: require('../../assets/heroes/castle/crew_snail_warrior.webp'), ar: 0.8481, split: 0.446, hip: 0.76 },
};
/**
 * Winged heroes on the home page: the art split into its wings (drawn behind) and the rest, so the
 * wings can beat while it flies. pivot = the shoulder a wing turns at (share of width / height);
 * side = which way is up for it (-1: a right-hand wing, which turns the other way).
 */
type WingPart = { src: any; pivot: [number, number]; side: 1 | -1 };
const WING_RIGS: Partial<Record<AmmoType, { body: any; wings: WingPart[] }>> = {
  harpy_warrior: {
    body: require('../../assets/heroes/castle/rig/harpy_warrior_body.webp'),
    wings: [{ src: require('../../assets/heroes/castle/rig/harpy_warrior_wing.webp'), pivot: [0.389, 0.324], side: 1 }],
  },
  serpent_harpy: {
    body: require('../../assets/heroes/castle/rig/serpent_harpy_body.webp'),
    wings: [
      { src: require('../../assets/heroes/castle/rig/serpent_harpy_wl.webp'), pivot: [0.347, 0.371], side: 1 },
      { src: require('../../assets/heroes/castle/rig/serpent_harpy_wr.webp'), pivot: [0.65, 0.371], side: -1 },
    ],
  },
};
/**
 * Parts of a walking hero drawn on their own, behind the body, so they can move while it walks:
 * the scorpion's tail (sways), the mantis's wings (flutter). pivot = where the part is fixed
 * (share of width / height); side -1 turns the other way (the mantis's two wings beat apart).
 */
const BACK_PARTS: Partial<Record<AmmoType, { src: any; pivot: [number, number]; side: 1 | -1 }[]>> = {
  scorpion_queen: [{ src: require('../../assets/heroes/castle/rig/scorpion_queen_tail.webp'), pivot: [0.206, 0.626], side: 1 }],
  mantis_blade: [
    { src: require('../../assets/heroes/castle/rig/mantis_blade_wu.webp'), pivot: [0.277, 0.33], side: 1 },
    { src: require('../../assets/heroes/castle/rig/mantis_blade_wd.webp'), pivot: [0.322, 0.45], side: -1 },
  ],
};
/** One beat of an insect's wings (ms): very fast, a blur of wings. */
const FLUTTER_MS = 90;
/** Heroes whose back parts beat on the fast insect clock (the others move with their walk). */
const FLUTTER_HEROES: Partial<Record<AmmoType, true>> = { mantis_blade: true };
/** Wing beats in one walk loop (HERO_MARCH_MS): about two a second. */
const WING_BEATS = 54;
/** Hip line the legs swing from, as a share of the sprite height. */
const SLICE_HIP = 0.63;
/** The upper body window ends a bit below the hip and covers the leg tops. */
const SLICE_BODY_END = 0.7;

// ---- Hero walk timeline ----------------------------------------------------
// A full loop is: in at one edge -> across the whole screen -> out at the other. Every hero has its own place in the line, so they never cover each other.
// Everything is sampled into keyframes so the loop seam is invisible.
const TAU = Math.PI * 2;

/** The arena bar's checker pattern: 32 x 2 squares, every other one filled. */
const CHECKER = Array.from({ length: 32 }, (_, i) => `M${i} ${i % 2}h1v1h-1z`).join('');

/**
 * Keeps a part of the home page as it is while nothing in `on` changed, so opening a popup or a new
 * coin count does not go through the castle, the crew and the sea heroes again.
 */
const Still = React.memo(
  ({ children }: { on: unknown[]; children: React.ReactNode }) => <>{children}</>,
  (a, b) => a.on.length === b.on.length && a.on.every((v, i) => Object.is(v, b.on[i])),
);

const HULL_FOAM = require('../../assets/backgrounds/hull_foam.webp'); // white, tinted per theme
const FOAM_TINT: Record<string, string> = { jungle: '#E2FFF8', desert: '#F0FFFA', snow: '#FFFFFF', lava: '#FFC48C', crystal: '#E0D6FF' };
/** Design units from the screen's bottom edge, and how much of the castle picture is under water. */
const HOME_WATER = { surface: 132, stageBottom: 80, hullDraft: (220 / CASTLE_ART.hullW) * (CASTLE_ART.bottom - CASTLE_ART.water) };
/** On the home screen the ship lies this much deeper (picture px of the full ship), up to its guns, so the castle can be bigger. */
const HOME_SINK = 22;
/** The ship's rail over the waterline (design units at scale 1, full ship). */
const HOME_RAIL = (220 / CASTLE_ART.hullW) * (CASTLE_ART.water - HOME_SINK - 900);

/** Widest a home castle's ship is drawn (design units): a low castle stops growing here. */
const HOME_SHIP_MAX = 250;
/** From the top bar's top edge down to the lower edge of the arena bar (design units). */
const ARENA_BAR_BOTTOM = 73;
/**
 * The sea heroes swim back and forth in the lake behind the castle (arena themes): chest and up over
 * the surface, the rest dim under it, leaning into each stroke, with foam round them and a wake.
 * `ms` is one crossing; `start` is where on its loop each begins, so they are rarely together;
 * `show` is how much of the hero is over the water. The farthest one (highest `line`) is drawn first.
 */
const SWIMMERS: { id: AmmoType; h: number; ms: number; start: number; line: number; ar: number; show: number; stroke: number }[] = [
  { id: 'kraken_corsair', h: 60, ms: 29000, start: 0.62, line: 67, ar: 567 / 640, show: 0.58, stroke: 2700 },
  { id: 'venomfin_reaver', h: 64, ms: 23000, start: 0.15, line: 61, ar: 488 / 640, show: 0.6, stroke: 2100 },
];
function SerpentHero({ s, width, shift = 0, sky, heroH, foam }: { s: (n: number) => number; width: number; shift?: number } & SeaTouch) {
  const [clock] = useState(() => new Animated.Value(0));
  const [bob] = useState(() => new Animated.Value(0));
  useWhileSeen(() => {
    const loop = Animated.loop(
      Animated.timing(clock, { toValue: 1, duration: 26000, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER })
    );
    const wave = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(bob, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
      ])
    );
    loop.start();
    wave.start();
    return () => { loop.stop(); wave.stop(); };
  }, [clock, bob]);

  const H = s(64);
  const W = H * (520 / 640);
  const waterY = s(SERPENT_SWIMMER.line) + shift; // bottom offset of the lake surface
  // Continuous path: swim in from right -> rise out of water -> soar across sky -> dive back into water -> swim off left
  const x = clock.interpolate({
    inputRange: [0, 0.25, 0.38, 0.68, 0.82, 1],
    outputRange: [width + W, width * 0.68, width * 0.56, width * 0.22, width * 0.08, -W * 1.4],
  });
  // y: 0 = on water surface (swimming), negative = flying up in sky (never vanishes!)
  const y = clock.interpolate({
    inputRange: [0, 0.25, 0.38, 0.52, 0.68, 0.82, 1],
    outputRange: [0, 0, -s(110), -s(145), -s(125), 0, 0],
  });
  const tilt = clock.interpolate({
    inputRange: [0, 0.24, 0.32, 0.42, 0.64, 0.76, 0.84, 1],
    outputRange: ['-3deg', '-3deg', '-14deg', '2deg', '-2deg', '14deg', '-3deg', '-3deg'],
  });
  const gentle = bob.interpolate({ inputRange: [0, 1], outputRange: [-s(4), s(4)] });
  // Only show water foam when she is down near/in the water
  const foamOp = clock.interpolate({
    inputRange: [0, 0.24, 0.32, 0.74, 0.83, 1],
    outputRange: [0.9, 0.9, 0, 0, 0.9, 0.9],
  });

  return (
    <Animated.View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        bottom: waterY - s(8),
        left: 0,
        width: W,
        height: H,
        transform: [{ translateX: x }, { translateY: Animated.add(y, gentle) }, { scaleX: -1 }],
      }}
    >
      <HeroTouch id="serpent_harpy" h={H} burstH={heroH} s={s} sky={sky} pace={width / 26} dir={-1}>
        <Animated.View style={{ width: W, height: H, transform: [{ rotate: tilt }] }}>
          <Image source={CREW_SPRITES.serpent_harpy} style={{ width: W, height: H }} resizeMode="contain" />
        </Animated.View>
      </HeroTouch>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute', bottom: s(2), left: W * 0.12, right: W * 0.12, height: s(4),
          borderRadius: s(2), backgroundColor: foam, opacity: foamOp,
        }}
      />
    </Animated.View>
  );
}

const SERPENT_SWIMMER: (typeof SWIMMERS)[number] = {
  id: 'serpent_harpy', h: 62, ms: 24000, start: 0.4, line: 64, ar: 520 / 640, show: 0.58, stroke: 2400,
};
const SIREN_SHOW = 0.6; // the same for the siren: down to her waist

/** One swim stroke, sampled so its loop has no seam. */
const STROKE_KEYS = Array.from({ length: 17 }, (_, i) => i / 16);
const FOAM_PATCHES = [[41, 8.4, 5, 1.1], [50, 9.3, 5, 1.2], [60, 9.9, 6, 1.2], [72, 9.8, 7, 1.4], [83, 8.8, 6, 1.5], [89, 7.7, 3, 1]];
const WAKE_STREAKS = [[22, 8.6, 11, 0.6], [9, 10, 7, 0.5], [14, 6.8, 7, 0.45]];

/**
 * A hero swimming to the right (flip the parent for the left). Its box is W wide with the water line
 * s(8) over its bottom. The body is drawn twice, cut at the water line: clear above it, dim below.
 * Both windows are wider than the body, so nothing it holds is cut off as it leans.
 */
function SwimBody({ id, W, H, show, stroke, s, foam, dip }: { id: AmmoType; W: number; H: number; show: number; stroke: number; s: (n: number) => number; foam: string; dip?: Animated.AnimatedInterpolation<number> }) {
  const [phase] = useState(() => new Animated.Value(0));
  useWhileSeen(() => {
    const swim = Animated.loop(Animated.timing(phase, { toValue: 1, duration: stroke, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }));
    swim.start();
    return () => swim.stop();
  }, [phase, stroke]);
  const wave = (mid: number, amp: number, lag: number) => STROKE_KEYS.map((t) => mid + amp * Math.sin(TAU * (t - lag)));
  const along = (out: number[]) => phase.interpolate({ inputRange: STROKE_KEYS, outputRange: out });

  // It pulls itself up and forward, then glides and sinks a little; the lean leads the rise.
  const surge = along(wave(0, s(4), 0.2));
  const rise = along(wave(0, -s(2), 0));
  const lean = phase.interpolate({ inputRange: STROKE_KEYS, outputRange: wave(6, 4, -0.12).map((d) => `${d}deg`) });

  const showH = H * show;
  const pad = s(16);
  const deep = s(24); // how far down the dim part is drawn (the dock covers the rest)
  const body = (top: number) => (
    <Animated.Image
      source={CREW_SPRITES[id]}
      fadeDuration={0}
      resizeMode="contain"
      style={{
        position: 'absolute', left: pad, top, width: W, height: H,
        transformOrigin: `50% ${show * 100}%`, // it leans round the water line
        transform: [{ translateY: rise }, ...(dip ? [{ translateY: dip }] : []), { rotate: lean }],
      }}
    />
  );
  const wakeW = W * 1.85;
  const wakeH = wakeW * 0.16;
  return (
    <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, transform: [{ translateX: surge }] }}>
      <View style={{ position: 'absolute', left: -pad, bottom: s(8) - deep, width: W + pad * 2, height: deep, overflow: 'hidden', opacity: 0.42 }}>
        {body(-showH)}
      </View>
      <View style={{ position: 'absolute', left: -pad, bottom: s(8), width: W + pad * 2, height: showH + pad, overflow: 'hidden' }}>
        {body(pad)}
      </View>
      {/* foam where the body meets the water: it spreads with each stroke */}
      <Animated.View style={{ position: 'absolute', left: -W * 0.7, bottom: s(8) - wakeH / 2, width: wakeW, height: wakeH, transformOrigin: '64% 50%', transform: [{ scaleX: along(wave(1.02, 0.05, 0.3)) }] }}>
        <Svg width={wakeW} height={wakeH} viewBox="0 0 100 16">
          <Ellipse cx={64} cy={8.6} rx={27} ry={2.6} fill={foam} opacity={0.3} />
          <Path d="M37 8.2 A27 3 0 0 0 91 8.2" stroke={foam} strokeWidth={0.9} fill="none" opacity={0.9} />
          <Path d="M29.5 10.3 A34 5 0 0 0 94.5 10.3" stroke={foam} strokeWidth={0.7} fill="none" opacity={0.5} />
          {FOAM_PATCHES.map(([cx, cy, rx, ry]) => <Ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} fill={foam} opacity={0.95} />)}
        </Svg>
      </Animated.View>
      {/* the wake it leaves behind, drifting back and fading */}
      <Animated.View style={{ position: 'absolute', left: -W * 0.7, bottom: s(8) - wakeH / 2, width: wakeW, height: wakeH, opacity: along(wave(0.4, 0.2, 0.45)), transform: [{ translateX: along(wave(-s(3), -s(4), 0.45)) }] }}>
        <Svg width={wakeW} height={wakeH} viewBox="0 0 100 16">
          {WAKE_STREAKS.map(([cx, cy, rx, ry]) => <Ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} fill={foam} />)}
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

/** Out of the screen: where a hero is kept while it must not be seen or tapped. */
const AWAY = -9999;
type SeaTouch = { sky: HeroSky; heroH: number; foam: string };

function SwimmingHeroes(rest: { s: (n: number) => number; width: number; shift?: number } & SeaTouch) {
  return (
    <View pointerEvents="box-none" style={StyleSheetAbs}>
      {SWIMMERS.map((w) => <Swimmer key={w.id} w={w} {...rest} />)}
    </View>
  );
}

function Swimmer({ w, s, width, shift = 0, sky, heroH, foam }: { w: (typeof SWIMMERS)[number]; s: (n: number) => number; width: number; shift?: number } & SeaTouch) {
  // one crossing: 0 -> 1. The first starts part of the way through, so they are rarely together.
  const [clock] = useState(() => new Animated.Value((w.start * 2) % 1));
  const [dir, setDir] = useState<1 | -1>(w.start < 0.5 ? 1 : -1);
  const from = useRef((w.start * 2) % 1);
  useWhileSeen(() => {
    clock.setValue(from.current);
    const cross = Animated.timing(clock, { toValue: 1, duration: w.ms * (1 - from.current), easing: Easing.linear, useNativeDriver: NATIVE_DRIVER });
    from.current = 0;
    // (it turns round out of sight, and the next crossing starts with the new way)
    cross.start(({ finished }) => { if (finished) setDir((d) => (d === 1 ? -1 : 1)); });
    return () => cross.stop();
  }, [clock, dir, w.ms]);

  const H = s(w.h);
  const W = H * w.ar;
  const showH = H * w.show;
  const boxH = showH + s(16);
  // it turns round once its wake is off the screen too
  const outL = -W * 1.8;
  const outR = width + W * 0.8;
  return (
    <Animated.View
      key={dir}
      pointerEvents="box-none"
      style={{
        position: 'absolute', left: 0, bottom: s(w.line) - s(8) + shift, width: W, height: boxH,
        transform: [{ translateX: clock.interpolate({ inputRange: [0, 1], outputRange: dir === 1 ? [outL, outR] : [outR, outL] }) }],
      }}
    >
      <HeroTouch id={w.id} h={showH * 1.4} burstH={heroH} s={s} sky={sky} pace={((outR - outL) * 1000) / w.ms} dir={dir} inWater>
        {/* (the art faces right) */}
        <View style={{ width: W, height: boxH, transform: [{ scaleX: dir }] }}>
          <SwimBody id={w.id} W={W} H={H} show={w.show} stroke={w.stroke} s={s} foam={foam} />
        </View>
      </HeroTouch>
    </Animated.View>
  );
}
// (zIndex 0 and drawn before the castle: the swimmers are in the water behind the boat)
const StyleSheetAbs = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0, zIndex: 0 };

/**
 * Lurefin Siren: swims in through the water, then leaps out with a flip and lands on a perch:
 * the castle boat's rail (not the dock: the crew walks there and would cover her). She sits there
 * a while, then dives back in head first and swims off. The clock runs 0 -> 2 (two visits).
 */
const SIREN_VISIT_MS = 34000;
const SIREN_AR = 347 / 430;
const SIREN_LINE = 58; // her water line while swimming (behind the boat)
// one visit's timeline (share of the visit)
const SP = { inEnd: 0.36, dip: 0.014, upEnd: 0.405, land: 0.425, sitEnd: 0.72, crouch: 0.012, downEnd: 0.765 };
type SirenSpot = { x: number; y: number; face: 1 | -1 };
type Pt = [number, number | string];
/** Joins one visit's keyframes for both visits into one interpolation on the 0..2 clock. */
const visits = (spots: SirenSpot[], frames: (spot: SirenSpot) => Pt[]) => {
  const inputRange: number[] = [];
  const outputRange: (number | string)[] = [];
  spots.forEach((spot, i) => {
    for (const [t, v] of frames(spot)) {
      const at = i + Math.max(0.0005, Math.min(0.9995, t));
      if (inputRange.length && at <= inputRange[inputRange.length - 1]) continue;
      inputRange.push(at);
      outputRange.push(v);
    }
  });
  return { inputRange, outputRange, extrapolate: 'clamp' as const } as any;
};

// one shared clock, so the swimming and the perch layers stay exactly in step
const sirenClock = new Animated.Value(0);
const sirenBob = new Animated.Value(0);
// Two distinct castle perch spots picked per app session so sea splash & perch always match.
const SIREN_PAIR: [number, number] = (() => {
  const a = Math.floor(Math.random() * 5);
  let b = Math.floor(Math.random() * 4);
  if (b >= a) b += 1;
  return [a, b];
})();
function SirenVisitor({ s, width, layer, deck, shift = 0, sky, heroH, foam }: { s: (n: number) => number; width: number; layer: 'sea' | 'dock'; deck: { x: number; y: number }; shift?: number } & SeaTouch) {
  const clock = sirenClock;
  const bob = sirenBob;
  useWhileSeen(() => {
    if (layer !== 'sea') return; // the sea layer drives the shared clock
    clock.setValue(0);
    const lap = Animated.loop(Animated.timing(clock, { toValue: 2, duration: SIREN_VISIT_MS * 2, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }));
    const paddle = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 640, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(bob, { toValue: 0, duration: 640, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
      ])
    );
    lap.start();
    paddle.start();
    return () => { lap.stop(); paddle.stop(); };
  }, [bob, clock, layer]);

  const H = s(66);
  const W = H * SIREN_AR;
  const seaY = s(SIREN_LINE) + shift; // water line (bottom offset)
  // Five solid boat-rail spots across left, center, and right of the castle boat
  // (never floating in mid-air). Shared SIREN_PAIR keeps sea splash & perch synced.
  const railHalf = deck.x - width / 2;
  const allSpots: SirenSpot[] = [
    { x: width / 2 + railHalf - W / 2, y: deck.y, face: -1 },
    { x: width / 2 - railHalf - W / 2, y: deck.y, face: 1 },
    { x: width / 2 + railHalf * 0.48 - W / 2, y: deck.y, face: -1 },
    { x: width / 2 - railHalf * 0.48 - W / 2, y: deck.y, face: 1 },
    { x: width / 2 - W / 2, y: deck.y, face: -1 },
  ];
  const spots: SirenSpot[] = [allSpots[SIREN_PAIR[0]], allSpots[SIREN_PAIR[1]]];

  if (layer === 'sea') {
    // swimming: in from the right to the jump spot, then from there off to the left
    const x = clock.interpolate(visits(spots, (p) => [
      [0, width + W * 0.2], [SP.inEnd, p.x],
      // (away while she is out of the water: nobody can tap her there)
      [SP.inEnd + 0.002, p.x], [SP.inEnd + 0.003, AWAY], [SP.downEnd - 0.002, AWAY], [SP.downEnd - 0.001, p.x],
      [SP.downEnd, p.x], [1, -W * 1.8],
    ]));
    // her speed swimming in and off again, on average
    const pace = ((width + W * 2) * 1000) / (SIREN_VISIT_MS * (SP.inEnd + 1 - SP.downEnd));
    const show = clock.interpolate(visits(spots, () => [[0, 1], [SP.inEnd, 1], [SP.inEnd + 0.001, 0], [SP.downEnd, 0], [SP.downEnd + 0.001, 1], [1, 1]]));
    // she sinks a little, gathering herself, just before she bursts out
    const dip = clock.interpolate(visits(spots, () => [[0, 0], [SP.inEnd - SP.dip, 0], [SP.inEnd, s(12)], [SP.inEnd + 0.001, 0], [1, 0]]));
    // the splash where she bursts out and where she dives back in
    const at = clock.interpolate(visits(spots, (p) => [[0, p.x], [1, p.x]]));
    const burst = (t0: number) => ({
      ring: clock.interpolate(visits(spots, () => [[t0 - 0.001, 0], [t0, 1], [t0 + 0.04, 0]])),
      grow: clock.interpolate(visits(spots, () => [[t0, 0.3], [t0 + 0.04, 1.9]])),
    });
    const out = burst(SP.inEnd), back = burst(SP.downEnd);
    // a spout of water thrown up as she leaves, and as she goes back in
    const spout = (t0: number) => ({
      op: clock.interpolate(visits(spots, () => [[t0 - 0.001, 0], [t0, 1], [t0 + 0.012, 0.9], [t0 + 0.03, 0]])),
      h: clock.interpolate(visits(spots, () => [[t0, 0.1], [t0 + 0.012, 1], [t0 + 0.03, 0.2]])),
    });
    const sp1 = spout(SP.inEnd), sp2 = spout(SP.downEnd);
    // droplets flung up and falling back
    const DROPS = [-0.5, -0.3, -0.1, 0.12, 0.32, 0.52];
    const drop = (t0: number, k: number, d: number) => ({
      op: clock.interpolate(visits(spots, () => [[t0 - 0.001, 0], [t0, 1], [t0 + 0.035, 0.8], [t0 + 0.04, 0]])),
      y: clock.interpolate(visits(spots, () => [[t0, 0], [t0 + 0.016, -s(46 + (k % 3) * 16)], [t0 + 0.04, s(6)]])),
      x: clock.interpolate(visits(spots, () => [[t0, 0], [t0 + 0.04, d * W * 1.6]])),
    });
    const showH = H * SIREN_SHOW;
    const splashAt = (b: { ring: any; grow: any }, sp: { op: any; h: any }, t0: number) => (
      <>
        <Animated.View style={{ position: 'absolute', left: -W * 0.3, bottom: seaY - s(6), width: W * 1.6, height: s(16), borderRadius: s(8), borderWidth: s(3), borderColor: 'rgba(255,255,255,0.9)', backgroundColor: 'rgba(255,255,255,0.3)', opacity: b.ring, transform: [{ translateX: at }, { scaleX: b.grow }] }} />
        <Animated.View style={{ position: 'absolute', left: W * 0.2, bottom: seaY - s(2), width: W * 0.6, height: s(60), borderTopLeftRadius: s(30), borderTopRightRadius: s(30), backgroundColor: 'rgba(236,254,255,0.85)', opacity: sp.op, transformOrigin: 'bottom', transform: [{ translateX: at }, { scaleY: sp.h }] }} />
        {DROPS.map((d, k) => {
          const q = drop(t0, k, d);
          return <Animated.View key={`${t0}_${k}`} style={{ position: 'absolute', left: W * 0.5 - s(4), bottom: seaY + s(4), width: s(7 + (k % 2) * 3), height: s(9 + (k % 2) * 3), borderRadius: s(6), backgroundColor: k % 2 ? 'rgba(204,251,241,0.95)' : 'rgba(255,255,255,0.95)', opacity: q.op, transform: [{ translateX: at }, { translateX: q.x }, { translateY: q.y }] }} />;
        })}
      </>
    );
    return (
      <View pointerEvents="box-none" style={StyleSheetAbs}>
        <View pointerEvents="none" style={StyleSheetAbs}>
          {splashAt(out, sp1, SP.inEnd)}
          {splashAt(back, sp2, SP.downEnd)}
        </View>
        <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: 0, bottom: seaY - s(8), width: W, height: showH + s(16), opacity: show, transform: [{ translateX: x }] }}>
          <HeroTouch id="lurefin_siren" h={showH * 1.4} burstH={heroH} s={s} sky={sky} pace={pace} dir={-1} inWater>
          <View style={{ width: W, height: showH + s(16), transform: [{ scaleX: -1 }] }}>
            <SwimBody id="lurefin_siren" W={W} H={H} show={SIREN_SHOW} stroke={2400} s={s} foam={foam} dip={dip} />
          </View>
          </HeroTouch>
        </Animated.View>
      </View>
    );
  }

  // ---- the leap up, sitting on the perch, the dive back in ----
  const show = clock.interpolate(visits(spots, () => [[0, 0], [SP.inEnd, 0], [SP.inEnd + 0.001, 1], [SP.downEnd, 1], [SP.downEnd + 0.001, 0], [1, 0]]));
  const x = clock.interpolate(visits(spots, (p) => [[0, p.x], [1, p.x]]));
  // (away while she is in the water: nobody can tap her on the empty rail)
  const herX = clock.interpolate(visits(spots, (p) => [
    [0, AWAY], [SP.inEnd - 0.002, AWAY], [SP.inEnd - 0.001, p.x], [SP.downEnd + 0.002, p.x], [SP.downEnd + 0.003, AWAY], [1, AWAY],
  ]));
  // height of her feet above the stage's bottom, along two arcs (sampled so they read as curves)
  const arc = (t0: number, t1: number, y0: number, y1: number, top: number): Pt[] =>
    [0, 0.2, 0.4, 0.55, 0.7, 0.85, 1].map((u) => [t0 + (t1 - t0) * u, -(y0 + (y1 - y0) * u + 4 * (top - Math.max(y0, y1)) * u * (1 - u))]);
  const lift = clock.interpolate(visits(spots, (p) => {
    const top = Math.max(p.y, seaY) + s(80);
    return [
      ...arc(SP.inEnd, SP.upEnd, seaY - s(18), p.y, top),
      [SP.land, -p.y],
      [SP.sitEnd, -p.y],
      ...arc(SP.sitEnd + SP.crouch, SP.downEnd, p.y, seaY - s(24), top - s(10)),
    ];
  }));
  // a front flip on the way up; head first on the way down
  const spin = clock.interpolate(visits(spots, () => [
    [SP.inEnd, '20deg'], [(SP.inEnd + SP.upEnd) / 2, '-160deg'], [SP.upEnd - 0.006, '-345deg'], [SP.upEnd, '-360deg'],
    [SP.sitEnd + SP.crouch, '-360deg'], [(SP.sitEnd + SP.downEnd) / 2, '-320deg'], [SP.downEnd, '-200deg'],
  ]));
  // stretch as she flies, squash as she lands (and a little bounce), crouch before the dive
  const sy = clock.interpolate(visits(spots, () => [
    [SP.inEnd, 1.15], [SP.upEnd - 0.004, 1.12], [SP.upEnd, 0.78], [SP.upEnd + 0.007, 1.08], [SP.land, 1],
    [SP.sitEnd, 1], [SP.sitEnd + SP.crouch, 0.82], [SP.sitEnd + SP.crouch + 0.004, 1.15], [SP.downEnd, 1.1],
  ]));
  const sx = clock.interpolate(visits(spots, () => [
    [SP.inEnd, 0.9], [SP.upEnd - 0.004, 0.92], [SP.upEnd, 1.16], [SP.upEnd + 0.007, 0.96], [SP.land, 1],
    [SP.sitEnd, 1], [SP.sitEnd + SP.crouch, 1.12], [SP.sitEnd + SP.crouch + 0.004, 0.9], [SP.downEnd, 0.9],
  ]));
  const face = clock.interpolate(visits(spots, (p) => [[0, p.face], [1, p.face]]));
  // while sitting: a slow sway and a little bounce on the beat of her tail
  const sway = bob.interpolate({ inputRange: [0, 1], outputRange: ['-3deg', '3deg'] });
  const breathe = bob.interpolate({ inputRange: [0, 1], outputRange: [1, 0.97] });
  // the landing: a wet splat on the boards, drops thrown sideways, and her dripping a while
  const splat = clock.interpolate(visits(spots, () => [[SP.upEnd - 0.001, 0], [SP.upEnd, 0.9], [SP.upEnd + 0.05, 0]]));
  const splatW = clock.interpolate(visits(spots, () => [[SP.upEnd, 0.4], [SP.upEnd + 0.05, 1.7]]));
  const sitShadow = clock.interpolate(visits(spots, () => [[SP.upEnd - 0.001, 0], [SP.upEnd, 1], [SP.sitEnd + SP.crouch, 1], [SP.sitEnd + SP.crouch + 0.006, 0]]));
  const SIDE = [-1, -0.55, 0.55, 1];
  return (
    <View pointerEvents="box-none" style={[StyleSheetAbs, { zIndex: 11 }]}>
      {/* wet splat and sideways drops where she lands */}
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, width: W, height: H, opacity: show, transform: [{ translateX: x }, { translateY: clock.interpolate(visits(spots, (p) => [[0, -p.y], [1, -p.y]])) }] }}>
        <Animated.View style={{ position: 'absolute', left: W * 0.1, bottom: -s(5), width: W * 0.8, height: s(10), borderRadius: s(6), backgroundColor: 'rgba(204,251,241,0.75)', opacity: splat, transform: [{ scaleX: splatW }] }} />
        <Animated.View style={{ position: 'absolute', left: W * 0.12, bottom: -s(4), width: W * 0.76, height: s(9), borderRadius: s(9), backgroundColor: 'rgba(30,18,6,0.36)', opacity: sitShadow }} />
        {SIDE.map((d, k) => (
          <Animated.View
            key={`side_${k}`}
            style={{
              position: 'absolute', left: W * 0.5 - s(3), bottom: 0, width: s(6), height: s(7), borderRadius: s(4),
              backgroundColor: 'rgba(236,254,255,0.95)',
              opacity: clock.interpolate(visits(spots, () => [[SP.upEnd - 0.001, 0], [SP.upEnd, 1], [SP.upEnd + 0.03, 0]])),
              transform: [
                { translateX: clock.interpolate(visits(spots, () => [[SP.upEnd, 0], [SP.upEnd + 0.03, d * W * 0.9]])) },
                { translateY: clock.interpolate(visits(spots, () => [[SP.upEnd, 0], [SP.upEnd + 0.012, -s(16 + k * 4)], [SP.upEnd + 0.03, s(2)]])) },
              ],
            }}
          />
        ))}
      </Animated.View>
      {/* her */}
      <Animated.View pointerEvents="box-none" style={{ position: 'absolute', left: 0, bottom: 0, width: W, height: H, opacity: show, transform: [{ translateX: herX }, { translateY: lift }] }}>
        <HeroTouch id="lurefin_siren" h={H} burstH={heroH} s={s} sky={sky} pace={0} dir={spots[0].face}>
        <View style={{ width: W, height: H }}>
        <Animated.Image
          source={CREW_SPRITES.lurefin_siren}
          style={{ width: W, height: H, transformOrigin: '50% 60%', transform: [{ scaleX: face }, { rotate: spin }, { rotate: sway }, { scaleY: sy }, { scaleX: sx }, { scaleY: breathe }] }}
          resizeMode="contain"
        />
        {/* water dripping off her after she lands */}
        {[0.3, 0.55, 0.72].map((fx, k) => (
          <Animated.View
            key={`drip_${k}`}
            style={{
              position: 'absolute', left: W * fx, top: H * (0.35 + k * 0.12), width: s(5), height: s(7), borderRadius: s(3),
              backgroundColor: 'rgba(204,251,241,0.95)',
              opacity: clock.interpolate(visits(spots, () => [[SP.upEnd + 0.004 + k * 0.02, 0], [SP.upEnd + 0.006 + k * 0.02, 1], [SP.upEnd + 0.02 + k * 0.02, 0]])),
              transform: [{ translateY: clock.interpolate(visits(spots, () => [[SP.upEnd + 0.006 + k * 0.02, 0], [SP.upEnd + 0.02 + k * 0.02, H * 0.4]])) }],
            }}
          />
        ))}
        </View>
        </HeroTouch>
      </Animated.View>
    </View>
  );
}

const PHASE_STEPS = 481;
const PHASE_RANGE = Array.from({ length: PHASE_STEPS }, (_, i) => i / (PHASE_STEPS - 1));

const HERO_BODY_SCALE = [0.96, 1, 0.93, 0.99, 1.02, 0.95];
// Half the crew walks to the right in the front lane, the other half to the left in the back lane;
// each goes out at one edge and comes in again at the other. All share one clock and each half
// keeps equal gaps, so heroes only pass one another and never walk hidden behind somebody.
// A little drift (slower, then faster) keeps it from looking like a drill.
const HERO_MARCH_MS = 30000;
// Keep all crew members on the visible road (no off-screen virtual loop hiding most characters).
const HOME_VISIBLE_ON_ROAD = 99;
/** Design px a hero drifts ahead of / behind its place in the line. */
const HERO_DRIFT_PX = 12;
/** Design px past the screen's edge where the walk wraps round, out of sight. */
const HERO_WRAP_PX = 56;
/** Stride length in design px, so the feet keep pace over the full road. */
const HERO_STRIDE_PX = 30;
/** Runs the home page's clocks. A part of its own, so that starting and stopping them draws nothing. */
function HomeLoops({ selectedRig, marchMs, badgePulse, battlePulse, crawlClock, flutterClock, glowPulse, heroClock, hudEntrance, swell, onCrawlTrip }: { selectedRig: string; marchMs: number; onCrawlTrip: () => void } & Record<'badgePulse' | 'battlePulse' | 'crawlClock' | 'flutterClock' | 'glowPulse' | 'heroClock' | 'hudEntrance' | 'swell', Animated.Value>) {
  // (the home page goes, for a battle or another player: nothing stays open for the next one)
  useEffect(() => () => useHome.setState({ popup: null, shop: null, shopUp: false }), []);
  // how far the crawlers are on their crossing (the first one is already on its way, somewhere on the road)
  const [crawlAt] = useState(() => ({ current: 0.15 + Math.random() * 0.5 }));
  useWhileSeen(() => {
    Animated.spring(hudEntrance, {
      toValue: 1,
      friction: 7,
      tension: 75,
      useNativeDriver: NATIVE_DRIVER,
    }).start();

    const walkAnim = Animated.loop(
      Animated.timing(heroClock, { toValue: 1, duration: marchMs, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER })
    );
    const pulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(badgePulse, { toValue: 1.08, duration: 900, useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(badgePulse, { toValue: 1, duration: 900, useNativeDriver: NATIVE_DRIVER }),
      ])
    );
    const battlePulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(battlePulse, { toValue: 1.035, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(battlePulse, { toValue: 1, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
      ])
    );
    const glowAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, { toValue: 1, duration: 2300, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(glowPulse, { toValue: 0, duration: 2300, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
      ])
    );
    const swellAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(swell, { toValue: 1, duration: 3100, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(swell, { toValue: 0, duration: 3100, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
      ])
    );
    // Restart the clock from 0: a loop restarted mid-way (e.g. after a level switch)
    // would otherwise stretch the rest of its range over a full duration and walk slowly.
    heroClock.stopAnimation();
    heroClock.setValue(0);
    walkAnim.start();
    // One crossing at a time, there and then back, each on a new line. The line changes while the crawlers
    // are past the end of the road and the old trail has dried, so the change is never seen. Coming back from a page, they go on from where they were.
    let crawlSince = 0;
    const crawl = () => {
      crawlSince = Date.now();
      crawlClock.stopAnimation();
      crawlClock.setValue(crawlAt.current);
      Animated.timing(crawlClock, {
        toValue: 1, duration: CRAWL_MS * (1 - crawlAt.current), easing: Easing.linear, useNativeDriver: NATIVE_DRIVER, isInteraction: false,
      }).start(({ finished }) => {
        if (!finished) return;
        crawlAt.current = 0;
        crawl();
        onCrawlTrip();
      });
    };
    crawl();
    const flutterAnim = Animated.loop(
      Animated.timing(flutterClock, { toValue: 1, duration: FLUTTER_MS, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER })
    );
    flutterClock.setValue(0);
    flutterAnim.start();
    pulseAnim.start();
    battlePulseAnim.start();
    glowAnim.start();
    swellAnim.start();
    return () => {
      walkAnim.stop();
      crawlAt.current = Math.min(0.999, crawlAt.current + (Date.now() - crawlSince) / CRAWL_MS);
      crawlClock.stopAnimation();
      flutterAnim.stop();
      pulseAnim.stop();
      battlePulseAnim.stop();
      glowAnim.stop();
      swellAnim.stop();
    };
  }, [badgePulse, battlePulse, crawlClock, flutterClock, glowPulse, heroClock, hudEntrance, crawlAt, onCrawlTrip, selectedRig, swell]);
  return null;
}

interface MainMenuProps {
  trophies: number;
  /** Main level shown on the home screen (Castle or Mad Max). */
  gameMode?: GameMode;
  /** Heroes the player has unlocked (CREW popup lists only these, for the current level). */
  ownedUnits?: OwnedUnit[];
  /** Cards won in battle for heroes of this level, not claimed yet. */
  pendingCards?: { heroId: AmmoType; count: number }[];
  /** New heroes of this level whose card can be claimed. */
  readyHeroCards?: AmmoType[];
  claimedIds?: string[];
  onClaimCards?: (heroIds: AmmoType[]) => GrantedCard[];
  /** What the next win pays on this level (shown above BATTLE). */
  winReward?: { trophies: number; coins: number; wood: number };
  /** Battles left before the boss; 0 = the next battle is the boss. */
  battlesToBoss?: number;
  winStreak?: number;
  /** Extra coins (%) if the next battle is won too. */
  nextStreakPct?: number;
  coins: number;
  wood: number;
  gems?: number;
  /** Buy a coin / wood pack with gems (gem shop). */
  onBuyGemPack?: (pack: GemPack) => void;
  /** Owned shields / bombs, and buying more with gems. */
  powerInv?: { shield: number; bomb: number };
  onBuyPowerPack?: (pack: PowerPack) => void;
  playerCastle?: CastleCell[];
  selectedRig?: WarRigId;
  warRigBoxes?: RigBoxes;
  /** War Rig pieces being built or upgraded. */
  rigBuild?: Record<number, RigBuildJob>;
  selectedArenaId: string;
  arenaTheme?: ArenaPreset['theme'];
  sfxMuted: boolean;
  musicEnabled: boolean;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  hapticsOn?: boolean;
  onToggleHaptics?: () => void;
  performanceMode?: boolean;
  notificationsOn?: boolean;
  onToggleSetting?: (key: 'performance' | 'notifications') => void;
  onOpenAccount: () => void;
  onSelectArena: (arena: ArenaPreset) => void;
  onOpenBuilder: () => void;
  onOpenUnits: (heroId?: AmmoType) => void;
  onOpenRoad: () => void;
  onOpenLeaderboard: () => void;
  onOpenProfile?: () => void;
  /** Name and picture picked on the Profile page. */
  playerName?: string;
  /** The card's banner, picked there too. */
  playerBanner?: string;
  playerAvatar?: AmmoType;
  unitsBadgeCount?: number;
  castleBadgeCount?: number;
  roadBadgeCount?: number;
  onDevAction?: (action: 'coins' | 'wood' | 'gems' | 'cards' | 'unlock_all' | 'madmax' | 'trophies_100' | 'quests' | 'reset') => void;
  onStartBattle: () => void;
  /** Shown only once a second main level is open: switches Castle <-> Mad Max. */
  canSwitchLevel?: boolean;
  onSwitchLevel?: () => void;
  /** Epoch ms when the next Daily Reward can be claimed. */
  dailyReadyAt?: number;
  /** Daily + weekly quests ready to claim (red badge on QUESTS). */
  questsReady?: number;
  onOpenQuests?: () => void;
  /** A button that is not open yet was tapped: say so. */
  onLockedTap?: (title: string, message: string) => void;
  /** Last battle's rewards / losses, animated into the counters once on return. */
  rewardFx?: HomeRewardDelta | null;
  onRewardFxDone?: () => void;
}

const HomePage: React.FC<MainMenuProps> = ({
  trophies,
  gameMode = 'castle',
  ownedUnits = [],
  pendingCards = [],
  readyHeroCards = [],
  claimedIds = [],
  onClaimCards,
  winReward,
  battlesToBoss = 4,
  winStreak = 0,
  nextStreakPct = 0,
  coins,
  wood,
  gems = 0,
  onBuyGemPack,
  powerInv = { shield: 0, bomb: 0 },
  onBuyPowerPack,
  playerCastle = DEFAULT_PLAYER_CASTLE,
  selectedRig = 'castle',
  warRigBoxes = DEFAULT_RIG_BOXES,
  rigBuild = {},
  selectedArenaId,
  arenaTheme,
  sfxMuted,
  musicEnabled,
  onToggleSfx,
  onToggleMusic,
  hapticsOn = true,
  onToggleHaptics,
  performanceMode = false,
  notificationsOn = true,
  onToggleSetting,
  onOpenAccount,
  onOpenBuilder,
  onOpenUnits,
  onOpenRoad,
  onOpenLeaderboard,
  onOpenProfile,
  playerName = 'Commander',
  playerBanner = 'blue',
  playerAvatar = 'iron_ball',
  unitsBadgeCount = 0,
  castleBadgeCount = 0,
  roadBadgeCount = 0,
  onDevAction,
  onStartBattle,
  canSwitchLevel = false,
  onSwitchLevel,
  dailyReadyAt = 0,
  questsReady = 0,
  onOpenQuests,
  onLockedTap,
  rewardFx = null,
  onRewardFxDone,
}) => {
  const { s, fs, width, height: winH, scale: uiScale } = useResponsive();
  const [topBarY, setTopBarY] = useState(16 * uiScale);
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);

  // ---- Post-battle reward animation: counters start at the old values and count to the new ----
  type FxRef = React.ElementRef<typeof View>;
  const rootRef = useRef<FxRef>(null);
  const fxRefs = { coins: useRef<FxRef>(null), wood: useRef<FxRef>(null), trophies: useRef<FxRef>(null) };
  // rewards burst out of the Battle button
  const battleBtnRef = useRef<FxRef>(null);
  const [rootSize, setRootSize] = useState({ w: width, h: 0 });
  const [fxTargets, setFxTargets] = useState<RewardTargets | null>(null);
  // amount of each delta not yet shown in its counter
  // (starts at the full delta so the first frame already shows the old values)
  const [fxPending, setFxPending] = useState<Record<RewardKey, number>>(() =>
    rewardFx ? { coins: rewardFx.coins, wood: rewardFx.wood, trophies: rewardFx.trophies } : { coins: 0, wood: 0, trophies: 0 }
  );
  const [fxBump] = useState<Record<RewardKey, Animated.Value>>(() => ({
    coins: new Animated.Value(1),
    wood: new Animated.Value(1),
    trophies: new Animated.Value(1),
  }));
  const fxActiveId = useRef<number | null>(null);
  useEffect(() => {
    if (!rewardFx || fxActiveId.current === rewardFx.id) return;
    fxActiveId.current = rewardFx.id;
    setFxPending({ coins: rewardFx.coins, wood: rewardFx.wood, trophies: rewardFx.trophies });
    setFxTargets(null);
    // measure the counters once the HUD has laid out
    const t = setTimeout(() => {
      const root = rootRef.current;
      if (!root) return;
      root.measureInWindow((rx, ry) => {
        const out: RewardTargets = {};
        let left = 4;
        const btn = battleBtnRef.current;
        if (btn) {
          btn.measureInWindow((x, y, w, h) => {
            out.source = { x: x - rx + w / 2, y: y - ry + h / 2 };
            if (--left === 0) setFxTargets({ ...out });
          });
        } else left--;
        (Object.keys(fxRefs) as RewardKey[]).forEach((k) => {
          const node = fxRefs[k].current;
          if (!node) {
            if (--left === 0) setFxTargets(out);
            return;
          }
          node.measureInWindow((x, y, w, h) => {
            out[k] = { x: x - rx + (k === 'trophies' ? w / 2 : s(20)), y: y - ry + h / 2 };
            if (--left === 0) setFxTargets({ ...out });
          });
        });
      });
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rewardFx?.id]);
  const fxCountTo = (key: RewardKey, ms: number) => {
    const startAmt = rewardFx ? rewardFx[key] : 0;
    if (!startAmt) return;
    const t0 = Date.now();
    const bump = fxBump[key];
    Animated.sequence([
      Animated.timing(bump, { toValue: 1.25, duration: 120, useNativeDriver: NATIVE_DRIVER }),
      Animated.spring(bump, { toValue: 1, friction: 4, useNativeDriver: NATIVE_DRIVER }),
    ]).start();
    const step = () => {
      const p = Math.min(1, (Date.now() - t0) / ms);
      setFxPending((cur) => ({ ...cur, [key]: Math.round(startAmt * (1 - p)) }));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const finishRewardFx = () => {
    setFxPending({ coins: 0, wood: 0, trophies: 0 });
    setFxTargets(null);
    onRewardFxDone?.();
  };
  const shownCoins = coins - fxPending.coins;
  const shownWood = wood - fxPending.wood;
  const shownTrophies = Math.max(0, trophies - fxPending.trophies);
  const rank = getPlayerRank(shownTrophies);
  const banner = getBanner(playerBanner);
  const [crewModalOpen, setCrewModalOpen] = useState(false);
  const tasksReady = questsReady;

  // Clock for the Daily Reward countdown; a coarse tick is enough for "5H 12M".
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 20000);
    return () => clearInterval(id);
  }, [dailyReadyAt]);
  const dailyLeftMs = Math.max(0, dailyReadyAt - nowMs);
  const dailyReady = dailyLeftMs === 0;
  const dailyLabel = dailyReady
    ? 'FREE!'
    : dailyLeftMs >= 3600000
    ? `${Math.floor(dailyLeftMs / 3600000)}H ${Math.floor((dailyLeftMs % 3600000) / 60000)}M`
    : `${Math.max(1, Math.ceil(dailyLeftMs / 60000))}M`;
  // the daily reward, the server's messages not read and its gifts not taken
  const accountEmail = useAccount((a) => a.email);
  const newMail = useMail((m) => shownMails(m.mails, m.claimed).filter((x) => isUnread(x, m)).length) + (dailyReady ? 1 : 0);

  // One walk clock for the whole crew, so the gaps between them hold. Kept in state
  // (not a ref) because the values are read while rendering the interpolations.
  const [heroClock] = useState(() => new Animated.Value(0));
  // the crawlers' own, much slower clock
  const [crawlClock] = useState(() => new Animated.Value(0));
  // a very fast clock for insect wings (one beat every FLUTTER_MS): too fast for the walk clock
  const [flutterClock] = useState(() => new Animated.Value(0));
  const flutterUp = useMemo(() => flutterClock.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['-11deg', '13deg', '-11deg'] }), [flutterClock]);
  const flutterDown = useMemo(() => flutterClock.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['12deg', '-10deg', '12deg'] }), [flutterClock]);
  const [badgePulse] = useState(() => new Animated.Value(1));
  const [battlePulse] = useState(() => new Animated.Value(1));
  const [hudEntrance] = useState(() => new Animated.Value(0));
  const [glowPulse] = useState(() => new Animated.Value(0));
  const [swell] = useState(() => new Animated.Value(0));


  const heroH = s(64);
  const heroSlotW = s(56);

  // Walk cycle for the cutout rig: the whole crew marches along the fortress
  // platform in one direction, evenly spaced, then wraps back to the left rim.
  // Feet lift and plant with the distance travelled, so the long walk reads as
  // walking instead of gliding.
  // Shuffled each time the home page opens: the place in this list decides who walks which way and where.
  const [crewShuffle] = useState(() => Array.from({ length: Math.max(CASTLE_HOME_CREW.length, MADMAX_HOME_CREW.length) }, () => Math.random()));
  const activePatrolOrder: AmmoType[] = useMemo(() => {
    const crew: AmmoType[] = selectedRig !== 'castle'
      ? MADMAX_HOME_CREW
      : CASTLE_HOME_CREW;
    const picked = crew.map((id, i) => ({ id, at: crewShuffle[i] ?? 0 })).sort((a, b) => a.at - b.at).map((c) => c.id);
    return picked;
  }, [crewShuffle, selectedRig]);

  // Jungle home (painted dock): the crew walk in one row on the planks, like the reference,
  // instead of three depth lanes (the back lanes would stand in the water behind the dock).
  const flatDock = selectedRig === 'castle' && !!HOME_PAINTED_DOCKS[arenaTheme ?? (ARENA_PRESETS.find((a) => a.id === selectedArenaId) ?? ARENA_PRESETS[0])?.theme ?? ''];
  // the crawlers' crossing: its line is picked anew each time, and every second one goes back the other way
  const [crawlTrip, setCrawlTrip] = useState(() => ({ dice: rollCrawl(), back: Math.random() < 0.5 }));
  const newCrawlTrip = useCallback(() => setCrawlTrip((c) => ({ dice: rollCrawl(), back: !c.back })), []);
  const laneCount = Math.max(1, Math.ceil(activePatrolOrder.length / 2));
  const loopScale = Math.max(1, laneCount / (HOME_VISIBLE_ON_ROAD / 2));
  const marchMs = Math.round(HERO_MARCH_MS * loopScale);
  const motionOf = useCallback((id: AmmoType, i: number, trip: { dice: number[]; back: boolean } | null) => {
    // Every other hero walks to the left. Own place in its half: an equal share of the road each.
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const offset = Math.floor(i / 2) / laneCount;
    // Front lane to the right, back lane (a bit higher and smaller) to the left, so both show
    // when they pass. The painted dock's planks are narrow, so its lanes are closer together.
    const laneOffset = dir === 1 ? (flatDock ? s(3) : 0) : -s(flatDock ? 7 : 13);
    const scuttle = HOME_GAIT[id] === 'scuttle';
    const gliding = HOME_GAIT[id] === 'glide';
    const bobAmt = gliding ? s(3.2) : scuttle ? s(0.7) : s(1.6);
    const liftAmt = gliding ? 0 : scuttle ? s(1.4) : s(2.6);
    // Short chibi legs (castle crew) swing less, or the feet slide out of the sprite.
    const swingDeg = gliding ? 0 : scuttle ? 7 : SLICE_RIGS[id]?.hip ? 11 : 15;
    // Gliders stay one solid piece (no leg cut), with a gentle step bounce and lean for walking feel.
    const swayDeg = gliding ? 2.2 : scuttle ? 0.6 : 1.8;
    const sideLeanDeg = gliding ? 2.5 : scuttle ? 0.5 : 2;

    const span = width + s(HERO_WRAP_PX) * 2;
    const loopSpan = span * loopScale;
    const strides = Math.max(6, Math.round(loopSpan / s(HERO_STRIDE_PX)));
    const gait: HomeGait = HOME_GAIT[id] ?? 'walk';
    const hops = Math.max(6, Math.round(loopSpan / s(46)));
    const hopH = s(10);
    // the snails creep over the whole road in the front lane, one from each end; `crawlSide` = the end
    // this crossing starts from (1 = right)
    const crawlers = activePatrolOrder.filter((h) => HOME_GAIT[h] === 'crawl');
    const crawlNo = Math.max(0, crawlers.indexOf(id));
    const crawlSide: 1 | -1 = (crawlNo % 2 === 0) !== !!trip?.back ? 1 : -1;
    const crawlLane = flatDock ? s(3) : 0;
    const crept = (t: number) => Math.min(1, t / CRAWL_MOVE) * span;

    // it does not creep in a straight line: it wanders up and down the planks, in uneven bends.
    // The hero and its wet trail follow this same line (`d` = how far it has come)
    const roll = (n: number, from: number, to: number) => from + (to - from) * (trip?.dice[crawlNo * CRAWL_DICE + n] ?? 0.5);
    const bigH = s(roll(0, 2, 3.2));
    const bigW = roll(1, 7, 12);
    const bigAt = roll(2, 0, TAU);
    const smallH = s(roll(3, 0.8, 1.6));
    const smallW = roll(4, 3.8, 5.8);
    const smallAt = roll(5, 0, TAU);
    const crawlWave = (d: number) => bigH * Math.sin(d / s(bigW) + bigAt) + smallH * Math.sin(d / s(smallW) + smallAt);

    const pose = (t: number) => {
      if (gait === 'crawl') {
        // creeps along at one slow, even pace, its shell pulsing as it slides
        // (t runs on the crawlers' own slow clock)
        const pulse = Math.sin(t * 100 * TAU);
        return {
          pos: crawlSide * (span / 2 - crept(t)),
          arc: crawlLane + crawlWave(crept(t)),
          bodyBob: 0,
          bodyLean: 0,
          bodySway: 0,
          legLAngle: 0,
          legLLift: 0,
          legRAngle: 0,
          legRLift: 0,
          dust: 0,
          shadow: 1,
          facing: -crawlSide,
          fade: 1,
          squash: 1 - 0.035 * pulse,
          wing: 0,
        };
      }
      if (gait === 'fly') {
        const drift0 = (s(HERO_DRIFT_PX) / loopSpan) * Math.sin((t * 2 + i * 0.37) * TAU);
        const d0 = (((t + offset + drift0) % 1) + 1) % 1;
        const pos = (d0 - 0.5) * loopSpan * dir;
        const beat = (t * WING_BEATS + i * 0.3) * TAU;
        const flap = Math.sin(beat);

        if (id === 'serpent_harpy') {
          // One single hero: swoops smoothly between clear mid-air above the dock/castle and the top sky edge
          const cycle = (Math.sin((t * 2 + i * 0.33) * TAU) + 1) / 2;
          const smooth = cycle * cycle * (3 - 2 * cycle);
          const flutter = Math.sin((t * 11 + i * 0.6) * TAU);
          const altitude = s(42) + smooth * s(96) + s(6) * flutter + s(3) * Math.sin(beat - Math.PI / 2);
          return {
            pos,
            arc: laneOffset,
            bodyBob: -altitude,
            wing: 4 + 18 * flap,
            bodyLean: 7 * Math.cos((t * 2 + i * 0.33) * TAU),
            bodySway: 3 * flutter,
            legLAngle: 0,
            legLLift: 0,
            legRAngle: 0,
            legRLift: 0,
            dust: 0,
            shadow: Math.max(0.18, 0.62 - Math.max(0, altitude) / s(185)),
            facing: dir,
            fade: Math.abs(pos) > width / 2 + s(HERO_WRAP_PX - 8) ? 0 : 1,
            squash: 1 + 0.025 * Math.cos(beat),
          };
        }

        // Harpy warrior: wavy/zigzag path across the screen, soaring high over the castle
        const screenX = Math.max(-1.4, Math.min(1.4, pos / Math.max(1, width * 0.5)));
        const castleArc = Math.pow(Math.max(0, Math.cos(Math.min(Math.PI / 2, Math.abs(screenX) * 1.1))), 1.5);
        const weave = Math.sin((t * 7 + i * 0.41) * TAU);
        const flutter = Math.sin((t * 13 + i * 0.77) * TAU);
        const altitude = s(30) + castleArc * s(78) + s(18) * weave + s(9) * flutter + s(3) * Math.sin(beat - Math.PI / 2);
        return {
          pos,
          arc: laneOffset,
          bodyBob: -altitude,
          wing: 4 + 18 * flap,
          bodyLean: 6 * weave,
          bodySway: 3.5 * flutter,
          legLAngle: 0,
          legLLift: 0,
          legRAngle: 0,
          legRLift: 0,
          dust: 0,
          shadow: Math.max(0.2, 0.58 - altitude / s(180)),
          facing: dir,
          fade: Math.abs(pos) > width / 2 + s(HERO_WRAP_PX - 8) ? 0 : 1,
          squash: 1 + 0.025 * Math.cos(beat),
        };
      }
      if (gait === 'float') {
        // hovers along like a jellyfish: no hops, a smooth drift with a slow pulse (it
        // squeezes, rises a little, then eases down) and a gentle sway
        const drift0 = (s(HERO_DRIFT_PX) / loopSpan) * Math.sin((t * 2 + i * 0.37) * TAU);
        const d0 = (((t + offset + drift0) % 1) + 1) % 1;
        const pos = (d0 - 0.5) * loopSpan * dir;
        const pulseA = (t * 20 + i * 0.4) * TAU;
        const pulse = Math.sin(pulseA);
        return {
          pos,
          arc: laneOffset,
          bodyBob: -s(18) - s(4) * pulse - s(2) * Math.sin((t * 3 + i * 0.2) * TAU),
          bodyLean: 0,
          bodySway: 0,
          legLAngle: 0,
          legLLift: 0,
          legRAngle: 0,
          legRLift: 0,
          dust: 0,
          shadow: 0.6,
          facing: dir,
          fade: Math.abs(pos) > width / 2 + s(HERO_WRAP_PX - 8) ? 0 : 1,
          squash: 1 + 0.035 * Math.cos(pulseA),
          wing: 0,
        };
      }
      if (gait === 'hop') {
        // bounces along: crouch, spring up and forward, land; no legs to swing
        const drift0 = (s(HERO_DRIFT_PX) / loopSpan) * Math.sin((t * 2 + i * 0.37) * TAU);
        const d0 = (((t + offset + drift0) % 1) + 1) % 1;
        const hp = d0 * hops;
        const k = Math.floor(hp);
        const f = hp - k;
        const CROUCH = 0.28;
        const airK = f < CROUCH ? 0 : (f - CROUCH) / (1 - CROUCH);
        const ease = airK * airK * (3 - 2 * airK);
        const pos = ((k + ease) / hops - 0.5) * loopSpan * dir;
        const air = Math.sin(Math.PI * airK);
        return {
          pos,
          arc: laneOffset,
          bodyBob: -hopH * air,
          bodyLean: 0,
          bodySway: 0,
          legLAngle: 0,
          legLLift: 0,
          legRAngle: 0,
          legRLift: 0,
          dust: f < CROUCH ? Math.sin((Math.PI * f) / CROUCH) : 0,
          shadow: 1 - 0.3 * air,
          facing: dir,
          fade: Math.abs(pos) > width / 2 + s(HERO_WRAP_PX - 8) ? 0 : 1,
          squash: f < CROUCH ? 1 - 0.13 * Math.sin((Math.PI * f) / CROUCH) : 1 + 0.06 * air,
          wing: 0,
        };
      }
      const drift = (s(HERO_DRIFT_PX) / loopSpan) * Math.sin((t * 2 + i * 0.37) * TAU);
      const dist = (((t + offset + drift) % 1) + 1) % 1;
      const amp = 1;
      // Heroes are absolutely placed at the lineup centre, so x is the absolute offset.
      const pos = (dist - 0.5) * loopSpan * dir;

      // Gait is driven by distance walked, so the feet keep pace with the body.
      // (a scorpion takes twice the steps: short quick skitters)
      const stepPhase = dist * strides * (scuttle ? 2 : 1) * TAU;
      const sinStep = Math.sin(stepPhase) * amp;
      const cosStep = Math.cos(stepPhase) * amp;
      const rise = bobAmt * Math.abs(sinStep);
      const liftL = Math.max(0, sinStep);
      const liftR = Math.max(0, -sinStep);

      return {
        pos,
        // Flat on the road: the old upward arc at the ends lifted heroes off the ground.
        arc: laneOffset,
        bodyBob: -rise,
        // Lean into the walk; the mirror flips it for the walk back.
        bodyLean: sideLeanDeg * amp,
        bodySway: swayDeg * sinStep,
        legLAngle: swingDeg * cosStep,
        legLLift: -liftAmt * liftL + rise * (1 - liftL),
        legRAngle: -swingDeg * cosStep,
        legRLift: -liftAmt * liftR + rise * (1 - liftR),
        dust: Math.pow(Math.abs(cosStep), 12),
        shadow: 1 - 0.07 * Math.abs(sinStep),
        facing: dir,
        // (hidden while it jumps from one end back to the other, off screen)
        fade: Math.abs(pos) > width / 2 + s(HERO_WRAP_PX - 8) ? 0 : 1,
        squash: 1,
        // the scorpion's tail: a slow sway with a quick twitch now and then
        wing: scuttle
          ? 5 * Math.sin((t * 7 + i * 0.3) * TAU) + 3 * Math.pow(Math.sin((t * 4 + i * 0.5) * TAU), 9)
          : 0,
      };
    };

    const phases = gait === 'crawl' ? CRAWL_PHASES : PHASE_RANGE;
    const frames = phases.map((t) => pose(t));
    const num = (fn: (f: ReturnType<typeof pose>) => number) => frames.map(fn);
    const deg = (fn: (f: ReturnType<typeof pose>) => number) =>
      frames.map((f) => `${fn(f).toFixed(2)}deg`);
    // (what never changes is a plain value: every animated one costs the phone work on every frame)
    const interp = (outputRange: any[]) =>
      outputRange.every((v) => v === outputRange[0])
        ? outputRange[0]
        : (gait === 'crawl' ? crawlClock : heroClock).interpolate({ inputRange: phases, outputRange });

    return {
      id,
      patrolX: interp(num((f) => f.pos)),
      patrolY: interp(num((f) => f.arc)),
      opacity: interp(num((f) => f.fade)),
      bodyBob: interp(num((f) => f.bodyBob)),
      bodyLean: interp(deg((f) => f.bodyLean)),
      bodySway: interp(deg((f) => f.bodySway)),
      legLRotate: interp(deg((f) => f.legLAngle)),
      legLLift: interp(num((f) => f.legLLift)),
      legRRotate: interp(deg((f) => f.legRAngle)),
      legRLift: interp(num((f) => f.legRLift)),
      facing: interp(num((f) => f.facing)),
      squash: interp(num((f) => f.squash)),
      wing: interp(deg((f) => f.wing)),
      wingR: interp(deg((f) => -f.wing)),
      depth: gait === 'crawl' ? (flatDock ? s(3) : 0) : laneOffset,
      dir: gait === 'crawl' ? (crawlSide === 1 ? -1 as const : 1 as const) : dir,
      // the snail creeps: its power follows it at its own slow pace
      paceK: gait === 'crawl' ? 0 : 1,
      // the wet trail behind it, over the whole road; it dries once the snail is out of sight
      trail: gait === 'crawl'
        ? {
            len: span,
            // the bends of the line, as points from the left end to the right one
            line: Array.from({ length: Math.ceil(span / s(1.5)) + 1 }, (_, k, n = Math.ceil(span / s(1.5))) => {
              const x = (k / n) * span;
              return { x, y: crawlWave(crawlSide === 1 ? span - x : x) };
            }),
            // how far the part not crept over yet is pushed out of sight, and the line held in place
            cover: crawlClock.interpolate({ inputRange: [0, CRAWL_MOVE, 1], outputRange: [crawlSide * span, 0, 0] }),
            hold: crawlClock.interpolate({ inputRange: [0, CRAWL_MOVE, 1], outputRange: [-crawlSide * span, 0, 0] }),
            wet: crawlClock.interpolate({ inputRange: [0, CRAWL_MOVE, 0.998, 1], outputRange: [0.85, 0.85, 0, 0] }),
          }
        : null,
      bodyScale: HERO_BODY_SCALE[i % HERO_BODY_SCALE.length] * (dir === 1 ? 1 : 0.94),
    };
  }, [activePatrolOrder, crawlClock, flatDock, heroClock, laneCount, loopScale, s, width]);
  const walkerMotions = useMemo(
    () => activePatrolOrder.map((id, i) => (HOME_GAIT[id] === 'crawl' ? null : motionOf(id, i, null))),
    [activePatrolOrder, motionOf],
  );
  // (a new crossing works out the crawlers only)
  const heroMotions = useMemo(
    () => walkerMotions.map((m, i) => m ?? motionOf(activePatrolOrder[i], i, crawlTrip)),
    [activePatrolOrder, crawlTrip, motionOf, walkerMotions],
  );


  const topSlideY = hudEntrance.interpolate({ inputRange: [0, 1], outputRange: [-28, 0] });
  const bottomSlideY = hudEntrance.interpolate({ inputRange: [0, 1], outputRange: [28, 0] });
  const glowScale = glowPulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const glowOpacity = glowPulse.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.72] });

  const arenaIndex = useMemo(() => {
    const idx = ARENA_PRESETS.findIndex((a) => a.id === selectedArenaId);
    return idx >= 0 ? idx : 0;
  }, [selectedArenaId]);

  const currentArena = ARENA_PRESETS[arenaIndex];
  const roadArena = getArenaForTrophies(trophies, gameMode);
  const nextRoadMilestone = getNextMilestone(trophies, gameMode);
  const nextMilestone = nextRoadMilestone ? nextRoadMilestone.trophies : roadArena.trophyEnd;
  // Same numbers as the "0/66" label, so the bar and the text always agree.
  const progressPct = Math.max(0, Math.min(100, (trophies / Math.max(1, nextMilestone)) * 100));
  // upgrades still running do not count (or show) yet
  const shownRig = currentRig(warRigBoxes, rigBuild);
  const castleStats = computeCastleStats(playerCastle, getArenaForTrophies(trophies, 'castle').id);
  // Forge box: the castle (or, in Mad Max, the tank) being built now.
  //  - level box + "Lvl" bar: this level and the trophies still needed for the next one
  //  - big bar: blocks built / allowed; once full, how far the blocks are upgraded
  const forge = (() => {
    const mad = gameMode === 'madmax';
    const mode: GameMode = mad ? 'madmax' : 'castle';
    const arenaId = getArenaForTrophies(trophies, mode).id;
    const level = mad ? getRigLevel(arenaId) : castleStats.level;
    const maxLevel = mad ? RIG_MAX_LEVEL : CASTLE_MAX_LEVEL;
    const built = mad ? rigPieceCount(warRigBoxes) : castleStats.builtCount;
    const max = mad ? getRigMaxPieces(arenaId) : castleStats.maxBlocks;
    const arenas = arenasForMode(mode);
    const startOf = (id: number) => arenas.find((a) => a.id === id)?.trophyStart ?? 0;
    const lvlFrom = startOf(mad ? getRigLevelArena(level) : getCastleLevelArena(level));
    const lvlTo = level < maxLevel ? startOf(mad ? getRigLevelArena(level + 1) : getCastleLevelArena(level + 1)) : 0;
    const levelPct = lvlTo > lvlFrom ? Math.min(1, Math.max(0, (trophies - lvlFrom) / (lvlTo - lvlFrom))) : 1;
    // upgrade steps done / possible over the blocks that are built
    const steps = mad
      ? shownRig.reduce((n, m) => n + (m ? getRigBoxLevel(m) - 1 : 0), 0)
      : currentCastle(playerCastle).reduce((n, c) => n + getBlockLevel(c.material) - 1, 0);
    const stepsMax = built * ((mad ? RIG_LEVELS.length : CASTLE_MATERIALS.length) - 1);
    const full = built >= max;
    const barPct = !full ? built / Math.max(1, max) : stepsMax ? steps / stepsMax : 1;
    const barText = !full ? `${built}/${max} BLOCKS` : steps < stepsMax ? `UPGRADES ${steps}/${stepsMax}` : 'ALL MAXED';
    const levelText = lvlTo ? `LVL ${level + 1} AT ${lvlTo}` : 'MAX LEVEL';
    return { level, levelPct, barPct, barText, levelText, full };
  })();
  const homeShip = getShip(playerCastle);
  const arenaNumber = roadArena.id >= 29 ? ((roadArena.id - 29) % 10) + 1 : roadArena.id;
  const arenaLabel = roadArena.id >= 29 ? 'MAD MAX' : 'ARENA';
  const arenaDisplayName = roadArena.name.replace(/^Mad Max:\s*/i, '');

  const nextType = nextRoadMilestone?.type ?? 'chest';
  const nextRewardIcon =
    nextType === 'coins' ? <CoinIcon size={s(28)} />
    : nextType === 'wood' ? <WoodIcon size={s(28)} />
    : nextType === 'gems' ? <GemIcon size={s(28)} />
    : <GiftIcon size={s(28)} />;
  const currentArenaIndex = roadArena.id - 1;
  const isRigMode = selectedRig !== 'castle';
  const homeTheme = arenaTheme ?? currentArena.theme;
  // Right rail (Utilities / Castle / Units): sits just above the Battle dock and its buttons
  // shrink to fit the room left under the top-right icons, so nothing overlaps on short phones.
  const designH = rootSize.h > 0 ? rootSize.h / uiScale : winH / uiScale;
  const designW = rootSize.w > 0 ? rootSize.w / uiScale : width / uiScale;
  const hasStreak = winStreak > 0 && nextStreakPct > 0;
  const RAIL_BOTTOM = 144;
  const RAIL_TOP_MIN = 82; // under Ranking / Mail / Settings (16 padding + 48 tile + 18 clearance)
  const railRoom = Math.max(110, designH - RAIL_BOTTOM - RAIL_TOP_MIN);
  const RAIL_POP = 15;
  const railPop = railRoom >= 3 * 46 + 2 * 14 + RAIL_POP;
  const railGap = railPop ? 14 : Math.max(6, Math.min(12, Math.floor((railRoom - 3 * 36) / 2)));
  const railBtnH = railPop ? 46 : Math.max(34, Math.min(44, Math.floor((railRoom - 2 * railGap - 8) / 3)));
  const onWater = !isRigMode;
  // Jungle: the painted lake + dock picture. Work out where its rows land on this screen
  // (the picture covers the screen, so it is scaled and cropped to fit).
  const paintedRoad = isRigMode ? HOME_PAINTED_ROADS[homeTheme] ?? HOME_PAINTED_ROADS.madmax_jungle : undefined;
  const painted = onWater ? HOME_PAINTED_DOCKS[homeTheme] ?? HOME_PAINTED_DOCKS.jungle : paintedRoad!;
  const paintedDock = onWater && !!painted;
  const paintedW = painted?.w ?? 1460;
  const scrW = rootSize.h > 0 ? rootSize.w : width;
  const scrH = rootSize.h > 0 ? rootSize.h : winH;
  const paintedH = paintedRoad?.h ?? PAINTED.h;
  const bgK = Math.max(scrW / paintedW, scrH / paintedH);
  const bgOffX = (scrW - paintedW * bgK) / 2;
  const bgOffY = (scrH - paintedH * bgK) / 2;
  /** A row of the painted picture, in design units up from the screen's bottom edge. */
  const paintedUp = (row: number) => (scrH - (bgOffY + row * bgK)) / uiScale;
  // The castle's waterline (design units from the bottom).
  const waterSurface = paintedDock ? paintedUp(PAINTED.water) : HOME_WATER.surface;
  // The castle is as big as fits between the water and the arena bar.
  const artUnit = 220 / CASTLE_ART.hullW;
  const castleStackScale = (() => {
    const room = designH - waterSurface - topBarY / uiScale - ARENA_BAR_BOTTOM - 1;
    const tall = (homeShip.water - HOME_SINK * homeShip.k - getCastleTop(playerCastle)) * artUnit;
    return Math.max(0.4, Math.min(room / Math.max(1, tall), HOME_SHIP_MAX / (220 * homeShip.k)));
  })();
  // The sea heroes and the siren keep their place behind the castle, moved with the waterline.
  const swimShift = paintedDock ? s(paintedUp(PAINTED.water) - HOME_WATER.surface) : 0;
  // The crew walk on the painted dock's planks.
  const crewBottom = paintedDock
    ? s(paintedUp(PAINTED.walk) - HOME_WATER.stageBottom)
    : paintedRoad ? s(paintedUp(paintedRoad.walk) - HOME_WATER.stageBottom) : null;
  // Mad Max painted road: the tank's wheels on the road's back half.
  const rigStandBottom = paintedRoad ? s(paintedUp(paintedRoad.rig) - HOME_WATER.stageBottom) : null;
  // The lake and dock in front of the hull: the same picture again, cut at the waterline.
  const frontCutH = scrH - (bgOffY + PAINTED.water * bgK);
  // Where the siren perches on the castle boat: the rail at its right end (stage coordinates).
  // (the waterline is waterSurface - stageBottom up the stage; the rail is
  // HOME_RAIL design units over it for the full ship at scale 1)
  const sirenDeck = {
    x: width / 2 + s(110 * homeShip.k * castleStackScale) - s(26),
    y: s(waterSurface - HOME_WATER.stageBottom + HOME_RAIL * homeShip.k * castleStackScale) - s(6),
  };
  // The castle rides the swell while the water in front of it moves a little the other way.
  const castleFloat = [
    { translateY: glowPulse.interpolate({ inputRange: [0, 1], outputRange: [-s(2), s(2)] }) },
    { rotate: swell.interpolate({ inputRange: [0, 1], outputRange: ['-0.7deg', '0.7deg'] }) },
  ];
  // Home car: wide enough to read on a phone, but capped in height so the towers of
  // later levels stay below the top bar. (The castle floor scale doesn't apply to it.)
  // (the castle rig is tall: its towers may rise up to just under the arena banner)
  const rigHeroBox = { maxW: s(390), maxH: s(182) };
  // Card stack on the left: the waiting cards first, else the hero closest to an upgrade.
  // Adapt top offset and width on shorter screens so it never touches the Forge NEW bubble.
  const waitingCards = readyHeroCards.length + pendingCards.reduce((n, p) => n + p.count, 0);
  const bestOwned = ownedUnits
    .filter((u) => getHeroWorld(u.defId) === gameMode)
    .sort((a, b) => b.cards / getUpgradeCost(b.level).cards - a.cards / getUpgradeCost(a.level).cards)[0] as OwnedUnit | undefined;
  const cardTopFloor = 84; // below playerCard
  const cardBottomCeil = designH - (castleBadgeCount > 0 ? 152 : 90); // above Forge + NEW bubble
  const cardAvailH = Math.max(74, cardBottomCeil - cardTopFloor);
  const topCardWNum = Math.min(66, Math.max(46, Math.floor((cardAvailH - 10) / 1.42)));
  const topCardW = s(topCardWNum);
  const cardDockTop = s(Math.max(cardTopFloor, Math.min(112, cardTopFloor + Math.max(0, cardAvailH - topCardWNum * 1.42) * 0.4)));
  const nextHeroId =
    ALL_HERO_IDS.find((id) => getHeroUnlockRequirement(id).unlockArena > currentArenaIndex) ??
    ALL_HERO_IDS[ALL_HERO_IDS.length - 1];

  // Where the crew's shots may burst: the open sky between the cards / buttons and the castle or tank.
  const standHalf = isRigMode
    ? getWarRigFitWidth(shownRig, rigHeroBox.maxW, rigHeroBox.maxH) / 2 + s(8)
    : s(110 * castleStackScale + 16);
  const heroSky: HeroSky = {
    left: [s(36) + topCardW, width / 2 - standHalf],
    right: [width / 2 + standHalf, width - s(106)],
    top: s(118),
    bottom: s(172),
  };
  // (new objects every time: their contents tell whether something moved)
  const skyKey = JSON.stringify([heroSky, sirenDeck]);
  const heroPace = ((width + s(HERO_WRAP_PX) * 2) * 1000) / HERO_MARCH_MS;

  return (
    <View
      ref={rootRef}
      style={styles.outerRoot}
      onLayout={(e) => setRootSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      <HomeLoops selectedRig={selectedRig} marchMs={marchMs} onCrawlTrip={newCrawlTrip} {...{ badgePulse, battlePulse, crawlClock, flutterClock, glowPulse, heroClock, hudEntrance, swell }} />
      <Image
        source={painted.src}
        style={styles.bgImage}
        resizeMode="cover"
      />

      {/* Light vignette only: the art stays bright and colourful, the HUD sits on
          a soft shade at the top and bottom edges so it stays readable. */}
      <LinearGradient
        colors={['rgba(10,8,6,0.5)', 'rgba(10,8,6,0.08)', 'rgba(10,8,6,0.08)', 'rgba(10,8,6,0.55)']}
        locations={[0, 0.2, 0.72, 1]}
        style={styles.bgScrim}
        pointerEvents="none"
      />

      <View style={styles.container}>
        {/* ==================== TOP HUD ==================== */}
        <Animated.View onLayout={(e) => setTopBarY(e.nativeEvent.layout.y)} style={[styles.topBar, { opacity: hudEntrance, transform: [{ translateY: topSlideY }] }]}>
          <TouchableOpacity
            style={styles.playerCard}
            onPress={onOpenProfile ?? onOpenLeaderboard}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
          >
            <View style={styles.playerCardGrad}>
              <BannerFill banner={banner} radius={0} />
              <View style={[styles.playerInnerBevel, { borderColor: banner.border }]} pointerEvents="none" />
              <View style={styles.playerAvatarFrame}>
                <Image source={CREW_SPRITES[playerAvatar]} style={styles.playerAvatarImg} resizeMode="contain" />
              </View>
              <View style={styles.playerInfo}>
                {!banner.image && (<View style={styles.playerWatermarkWrap} pointerEvents="none">
                  <Svg width={s(19)} height={s(19)} viewBox="0 0 24 24" style={{ opacity: 0.65 }}>
                    <Polygon points="12,2 15.5,9 15.5,16 18,19 14,18 12,21 10,18 6,19 8.5,16 8.5,9" fill="#092136" transform="rotate(38 12 12)" />
                  </Svg>
                  <Svg width={s(19)} height={s(19)} viewBox="0 0 24 24" style={{ opacity: 0.65 }}>
                    <Polygon points="12,2 15.5,9 15.5,16 18,19 14,18 12,21 10,18 6,19 8.5,16 8.5,9" fill="#092136" transform="rotate(38 12 12)" />
                  </Svg>
                </View>)}
                <OutlineText style={styles.playerName} strokeWidth={s(1.6)} numberOfLines={1}>{playerName.toUpperCase()}</OutlineText>
                <View style={styles.playerMetaRow}>
                  <View style={styles.playerRankWrap}>
                    <RankBadge rank={rank} size={s(17)} />
                    <OutlineText style={styles.playerRankText} strokeWidth={s(1.1)} numberOfLines={1}>{rank.name.toUpperCase()}</OutlineText>
                  </View>
                  <Animated.View
                    ref={fxRefs.trophies}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: s(4), transform: [{ scale: fxBump.trophies }] }}
                  >
                    <TrophyIcon size={s(14)} />
                    <OutlineText
                      style={fxPending.trophies !== 0 ? [styles.playerTrophyVal, { color: fxPending.trophies > 0 ? '#7CFF6B' : '#FF6B5A' }] : styles.playerTrophyVal}
                      strokeWidth={s(1.2)}
                    >
                      {shownTrophies}
                    </OutlineText>
                  </Animated.View>
                </View>
              </View>
            </View>
          </TouchableOpacity>

          <View style={styles.topCenter} pointerEvents="box-none">
            <View style={[styles.resRow, designW < 820 && { gap: s(10) }]}>
              {[
                { key: 'coins', Icon: CoinIcon, value: shownCoins },
                { key: 'wood', Icon: WoodIcon, value: shownWood },
                { key: 'gems', Icon: GemIcon, value: gems },
              ].map(({ key, Icon, value }) => {
                const fxKey = key === 'coins' || key === 'wood' ? key : null;
                const counting = fxKey !== null && fxPending[fxKey] !== 0;
                return (
                  <TouchableOpacity key={key} activeOpacity={0.85} hitSlop={{ top: 10, bottom: 8 }} accessibilityLabel={key === 'gems' ? 'Open the gem shop' : `Get more ${key}`} onPress={() => useHome.setState({ shop: key as 'coins' | 'wood' | 'gems' })}>
                  <Animated.View
                    ref={fxKey ? fxRefs[fxKey] : undefined}
                    style={fxKey ? [styles.resPill, { transform: [{ scale: fxBump[fxKey] }] }] : styles.resPill}
                  >
                    <LinearGradient colors={RES_BG} style={styles.fillR13} pointerEvents="none" />
                    <View style={[styles.resIconDisc, key === 'wood' && { transform: [{ rotate: '-35deg' }] }]}>
                      {/* the gem art fills its square more than the coin does: drawn smaller to match */}
                      <Icon size={key === 'gems' ? s(31) : s(36)} />
                    </View>
                    <OutlineText style={counting ? [styles.resVal, { color: '#7CFF6B' }] : styles.resVal} strokeWidth={s(1.4)} numberOfLines={1} ellipsizeMode="clip">
                      {formatAmount(value)}
                    </OutlineText>
                    <View style={styles.resPlus} pointerEvents="none">
                      <Text style={styles.resPlusText}>+</Text>
                    </View>
                  </Animated.View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity style={styles.arenaBar} onPress={onOpenRoad} activeOpacity={0.92}>
              <View style={styles.arenaHexBox}>
                <Svg width={s(52)} height={s(56)} viewBox="0 0 56 60" style={styles.arenaHexSvg}>
                  <Defs>
                    <SvgGrad id="hxRim" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor="#A8FAFF" />
                      <Stop offset="0.35" stopColor="#35C8FF" />
                      <Stop offset="1" stopColor="#0064C8" />
                    </SvgGrad>
                    <SvgGrad id="hxFace" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor={roadArena.id >= 29 ? '#6E2B0C' : '#0B3559'} />
                      <Stop offset="1" stopColor={roadArena.id >= 29 ? '#361204' : '#051A2E'} />
                    </SvgGrad>
                  </Defs>
                  <Polygon points="28,0 55,14.5 55,45.5 28,60 1,45.5 1,14.5" fill="#061529" />
                  <Polygon points="28,2 53,15.5 53,44.5 28,58 3,44.5 3,15.5" fill="url(#hxRim)" />
                  <Polygon points="28,5.5 49.5,17.3 49.5,42.7 28,54.5 6.5,42.7 6.5,17.3" fill="#06182C" />
                  <Polygon
                    points="28,6.8 48.3,18 48.3,42 28,53.2 7.7,42 7.7,18"
                    fill="url(#hxFace)"
                  />
                  <Polygon
                    points="28,6.8 48.3,18 48.3,23 28,11.8 7.7,23 7.7,18"
                    fill="rgba(255,255,255,0.08)"
                  />
                </Svg>
                <OutlineText style={styles.arenaHexLabel} strokeWidth={s(0.7)} strokeColor="rgba(0,0,0,0.55)" numberOfLines={1}>{arenaLabel}</OutlineText>
                <OutlineText style={styles.arenaHexNum} strokeWidth={s(0.8)} strokeColor="rgba(0,0,0,0.55)">{arenaNumber}</OutlineText>
              </View>

              <View style={styles.arenaBarBody}>
                <View style={styles.arenaTrophyTag}>
                  <View style={styles.arenaTrophyInner}>
                    <TrophyIcon size={s(14)} />
                    <OutlineText style={styles.arenaTrophyTagText} strokeWidth={s(1.1)}>
                      {trophies}/{nextMilestone}
                    </OutlineText>
                  </View>
                </View>
                <View style={styles.arenaTrack}>
                  <View style={styles.arenaFillWrap}>
                    <View style={[styles.arenaFill, { width: `${Math.max(12, progressPct)}%` }]}>
                      <FlatFill
                        colors={['#FFE066', '#F2A81C']}
                        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
                      />
                      {/* checker pattern, like the reference bar */}
                      <View style={styles.arenaChecker} pointerEvents="none">
                        <Svg width="100%" height="100%" viewBox="0 0 32 2" preserveAspectRatio="none">
                          <Path d={CHECKER} fill="rgba(255,255,255,0.16)" />
                        </Svg>
                      </View>
                    </View>
                    {/* segment cuts */}
                    {[25, 50, 75].map((p) => (
                      <View key={p} style={[styles.arenaCut, { left: `${p}%` }]} pointerEvents="none" />
                    ))}
                  </View>
                  <View style={{ zIndex: 5, elevation: 5, transform: [{ skewX: '14deg' }] }}>
                    <OutlineText
                      style={styles.arenaBarName}
                      strokeWidth={s(0.6)}
                      strokeColor="rgba(0,0,0,0.5)"
                      numberOfLines={1}
                    >
                      {arenaDisplayName}
                    </OutlineText>
                  </View>
                </View>
              </View>

              {/* Reward card at the end of the bar; when rewards are waiting it turns gold,
                  pulses and carries a count badge instead of a CLAIM text button. */}
              <Animated.View
                style={[
                  styles.arenaRewardChip,
                  roadBadgeCount > 0 && styles.arenaRewardChipReady,
                  roadBadgeCount > 0 && { transform: [{ rotate: '6deg' }, { scale: badgePulse }] },
                ]}
              >
                {roadBadgeCount > 0 ? (
                  <FlatFill colors={['#FFE066', '#F0A43A']} style={styles.arenaRewardReadyFill} />
                ) : (
                  <LinearGradient colors={['#8A38F5', '#42107A']} style={styles.arenaRewardReadyFill} />
                )}
                {nextType === 'hero' && nextRoadMilestone?.heroId && CREW_SPRITES[nextRoadMilestone.heroId] ? (
                  <Image source={CREW_SPRITES[nextRoadMilestone.heroId]} style={styles.arenaRewardImg} resizeMode="contain" />
                ) : nextType === 'unit_card' ? (
                  <Image source={CREW_SPRITES[nextHeroId]} style={styles.arenaRewardImg} resizeMode="contain" />
                ) : (
                  nextRewardIcon
                )}
                {roadBadgeCount > 0 ? (
                  <View style={styles.arenaRewardBadge}>
                    <OutlineText style={styles.arenaRewardBadgeText} strokeWidth={s(1)}>
                      {roadBadgeCount > 9 ? '9+' : String(roadBadgeCount)}
                    </OutlineText>
                  </View>
                ) : null}
              </Animated.View>
            </TouchableOpacity>
          </View>

          <View style={styles.topRight}>
            <TouchableOpacity style={styles.rankBtn} onPress={onOpenLeaderboard} activeOpacity={0.9}>
              <TileFill colors={TILE.ranking} style={styles.fillR7} />
              <View style={styles.rankIcon}><TrophyPodiumIcon size={s(34)} /></View>
              <OutlineText style={styles.rankBtnLabel} strokeWidth={s(1.3)}>RANKING</OutlineText>
            </TouchableOpacity>
            {/* Mail: opens Mailbox modal (red badge: how many messages are new) */}
            <TouchableOpacity
              style={styles.utilBtnIcon}
              onPress={() => openPopup('mail')}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel={newMail ? `Open mailbox (${newMail} new)` : `Open mailbox (${dailyLabel})`}
            >
              <TileFill colors={TILE.settings} style={styles.fillR7} />
              {newMail > 0 && (
                <Animated.View style={[styles.mailBadge, { transform: [{ skewX: '6deg' }, { scale: badgePulse }] }]}>
                  <OutlineText style={styles.miniBadgeText} strokeWidth={s(1.2)}>{newMail > 9 ? '9+' : newMail}</OutlineText>
                </Animated.View>
              )}
              <View style={[styles.utilInner, !newMail && { opacity: 0.85 }]}><MailIcon size={s(35)} /></View>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.utilBtnIcon}
              onPress={() => openPopup('settings')}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel="Settings"
            >
              <TileFill colors={TILE.settings} style={styles.fillR7} />
              <View style={styles.utilInner}><CogIcon size={s(30)} /></View>
            </TouchableOpacity>
          </View>
        </Animated.View>

{/* ==================== CENTER FORTRESS STAGE ==================== */}
        <Animated.View pointerEvents="box-none" style={[styles.castleStage, { opacity: hudEntrance }]}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.castleGlow,
              { opacity: glowOpacity, transform: [{ scale: glowScale }] },
            ]}
          />

          {/* the sea heroes swim behind the boat, so they never cover it or the crew */}
          {onWater && (
            <Still on={[s, width, swimShift, skyKey, heroH, homeTheme]}>
              <SwimmingHeroes s={s} width={width} shift={swimShift} sky={heroSky} heroH={heroH} foam={FOAM_TINT[homeTheme] ?? FOAM_TINT.jungle} />
              <SerpentHero s={s} width={width} shift={swimShift} sky={heroSky} heroH={heroH} foam={FOAM_TINT[homeTheme] ?? FOAM_TINT.jungle} />
              <SirenVisitor s={s} width={width} layer="sea" deck={sirenDeck} shift={swimShift} sky={heroSky} heroH={heroH} foam={FOAM_TINT[homeTheme] ?? FOAM_TINT.jungle} />
            </Still>
          )}

          <Animated.View
            pointerEvents="none"
            style={[
              styles.castleStack,
              // Scale from the bottom so the castle stays planted on the ground; its ship is in the middle.
              { transformOrigin: 'bottom', transform: [...(onWater ? castleFloat : []), { scale: isRigMode ? 1 : castleStackScale }] },
              // Every castle height sits equally deep: its hull's waterline meets the surface.
              onWater && { marginBottom: s(waterSurface - HOME_WATER.stageBottom - (HOME_WATER.hullDraft + HOME_SINK * homeShip.k * artUnit) * castleStackScale) },
              rigStandBottom !== null && { marginBottom: rigStandBottom },
            ]}
          >
            <Still on={[selectedRig, warRigBoxes, rigBuild, rigHeroBox.maxW, rigHeroBox.maxH, playerCastle, s]}>
            {selectedRig !== 'castle' ? (
              // Tracks sit on the road (the art has a little room under the tracks).
              <HomeRig boxes={warRigBoxes} jobs={rigBuild} maxW={rigHeroBox.maxW} maxH={rigHeroBox.maxH} style={{ marginBottom: -s(14) }} />
            ) : (
              <HomeCastle castle={playerCastle} k={s(220) / CASTLE_ART.hullW} />
            )}
            </Still>
          </Animated.View>

          {/* Water over the castle's tracks, then the dock the crew walk on */}
          {onWater && (
            <>
              {/* the painted lake and dock again, from the waterline down, so the hull sits in the water behind the dock */}
                <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: -s(HOME_WATER.stageBottom), height: frontCutH, overflow: 'hidden', zIndex: 6 }}>
                  <Image
                    source={painted!.src}
                    style={{ position: 'absolute', left: bgOffX, top: -PAINTED.water * bgK, width: paintedW * bgK, height: PAINTED.h * bgK }}
                    resizeMode="stretch"
                  />
                </View>
              <Image
                source={HULL_FOAM}
                style={[styles.homeHullFoam, { pointerEvents: 'none', bottom: s(paintedUp(PAINTED.water) - 9 - HOME_WATER.stageBottom), width: s(220 * homeShip.k * castleStackScale + 34), tintColor: FOAM_TINT[homeTheme] }]}
                resizeMode="stretch"
              />
              <Still on={[s, width, skyKey, heroH, homeTheme]}>
              <SirenVisitor s={s} width={width} layer="dock" deck={sirenDeck} sky={heroSky} heroH={heroH} foam={FOAM_TINT[homeTheme] ?? FOAM_TINT.jungle} />
              </Still>
            </>
          )}

          {/* Heroes in the fortress courtyard */}
          {/* (has a height of its own: Android only looks for touches inside it) */}
          <View key={selectedRig} pointerEvents="box-none" style={[styles.crewLineup, { height: heroH * 1.35 }, crewBottom !== null && { bottom: crewBottom }]}>
            <Still on={[heroMotions, s, width, heroH, heroSlotW, flatDock, skyKey, heroPace]}>
            {/* the crawlers' wet, glistening slime trails on the ground (under every hero) */}
            {heroMotions.map((motion) => {
              const tr = motion.trail;
              if (!tr) return null;
              const left = (width - tr.len) / 2;
              const h = s(18);
              const path = (from: number, to: number, dy = 0) => {
                const part = tr.line.slice(Math.floor(from * (tr.line.length - 1)), Math.ceil(to * (tr.line.length - 1)) + 1);
                return 'M' + part.map((p) => `${p.x.toFixed(1)},${(h / 2 + p.y + dy).toFixed(1)}`).join(' L');
              };
              const whole = path(0, 1);
              return (
                // a window that opens along the line as the crawler goes: the bends keep their shape
                <Animated.View
                  key={'trail_' + motion.id}
                  pointerEvents="none"
                  style={{
                    position: 'absolute', bottom: s(3.5) + (flatDock ? s(3) : 0) - h / 2, left, width: tr.len, height: h,
                    opacity: tr.wet, overflow: 'hidden',
                    transform: [{ translateX: tr.cover }],
                  }}
                >
                  <Animated.View style={{ width: tr.len, height: h, transform: [{ translateX: tr.hold }] }}>
                    <Svg width={tr.len} height={h}>
                      <Path d={whole} stroke="rgba(240,249,255,0.3)" strokeWidth={s(5)} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                      <Path d={whole} stroke="rgba(186,230,253,0.45)" strokeWidth={s(3.4)} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                      {/* glints of light on the wet line */}
                      {Array.from({ length: 22 }, (_, k) => (k + 0.25 + 0.4 * Math.abs(Math.sin(k * 7))) / 22).map((a, k) => (
                        <Path key={k} d={path(a, a + (k % 3 === 0 ? 0.012 : 0.006), -s(0.7))} stroke="rgba(255,255,255,0.85)" strokeWidth={s(1.1)} strokeLinecap="round" fill="none" />
                      ))}
                    </Svg>
                  </Animated.View>
                </Animated.View>
              );
            })}
            {[...heroMotions].sort((a, b) => a.depth - b.depth).map((motion) => {
              const rig = HERO_RIGS[motion.id];
              const parts = HERO_RIG_PARTS[motion.id];
              const slice = SLICE_RIGS[motion.id];
              if (slice) {
                // Single-image hero: slice it into upper body + two swinging legs.
                const dW = heroH * slice.ar;
                const dH = heroH;
                const hipFrac = slice.hip ?? SLICE_HIP;
                const hipY = dH * hipFrac;
                const splitX = dW * slice.split;
                const sprite = slice.src;
                const fullImg = (top: number, left: number) => (
                  <Image
                    source={sprite}
                    style={{ position: 'absolute', left: -left, top: -top, width: dW, height: dH }}
                    resizeMode="stretch"
                  />
                );
                const legWin = (left: number, w: number, pivotX: number, rot: any, lift: any) => (
                  <Animated.View
                    style={{
                      position: 'absolute',
                      left,
                      top: hipY,
                      width: w,
                      height: dH - hipY,
                      overflow: 'hidden',
                      transformOrigin: `${pivotX}px 0px`,
                      transform: [{ translateY: lift }, { rotate: rot }],
                    }}
                  >
                    {fullImg(hipY, left)}
                  </Animated.View>
                );
                return (
                  <Animated.View
                    key={motion.id}
                    pointerEvents="box-none"
                    style={{
                      position: 'absolute', bottom: 0, left: '50%', marginLeft: -(Math.max(heroSlotW, dW)) / 2,
                      width: Math.max(heroSlotW, dW),
                      height: heroH + s(7),
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      opacity: motion.opacity,
                      transform: [{ translateX: motion.patrolX }, { translateY: motion.patrolY }],
                    }}
                  >
                    {flatDock && (
                      // soft shadow on the planks under the feet
                      <View pointerEvents="none" style={{ position: 'absolute', bottom: -s(2), width: dW * 0.62, height: s(7), borderRadius: s(7), backgroundColor: 'rgba(60,30,8,0.28)' }} />
                    )}
                    <HeroTouch id={motion.id} h={heroH} s={s} sky={heroSky} pace={heroPace * motion.paceK} dir={motion.dir}>
                    <Animated.View
                      style={{
                        width: dW,
                        height: dH,
                        transformOrigin: '50% 100%',
                        transform: [{ translateY: motion.bodyBob }, { scale: motion.bodyScale }, { scaleX: motion.facing }, { scaleY: motion.squash }],
                      }}
                    >
                      {WING_RIGS[motion.id] ? (
                        <>
                          {/* the wing beats behind the body, turning at the shoulder */}
                          {WING_RIGS[motion.id]!.wings.map((w, k) => (
                            <Animated.Image
                              key={k}
                              source={w.src}
                              resizeMode="stretch"
                              style={{
                                position: 'absolute', left: 0, top: 0, width: dW, height: dH,
                                transformOrigin: `${dW * w.pivot[0]}px ${dH * w.pivot[1]}px`,
                                transform: [{ rotate: w.side === 1 ? motion.wing : motion.wingR }],
                              }}
                            />
                          ))}
                          <Image source={WING_RIGS[motion.id]!.body} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width: dW, height: dH }} />
                        </>
                      ) : (
                      <>
                      {(BACK_PARTS[motion.id] ?? []).map((part, k) => (
                        // tail / wings, behind everything, moving from where they are fixed
                        <Animated.Image
                          key={'part' + k}
                          source={part.src}
                          resizeMode="stretch"
                          style={{
                            position: 'absolute', left: 0, top: 0, width: dW, height: dH,
                            transformOrigin: `${dW * part.pivot[0]}px ${dH * part.pivot[1]}px`,
                            transform: [{ rotate: FLUTTER_HEROES[motion.id] ? (part.side === 1 ? flutterUp : flutterDown) : part.side === 1 ? motion.wing : motion.wingR }],
                          }}
                        />
                      ))}
                      {/* legs first, the upper body covers their tops */}
                      {legWin(0, splitX, splitX * 0.6, motion.legLRotate, motion.legLLift)}
                      {legWin(splitX, dW - splitX, (dW - splitX) * 0.4, motion.legRRotate, motion.legRLift)}
                      <Animated.View
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: 0,
                          width: dW,
                          height: dH * (hipFrac + SLICE_BODY_END - SLICE_HIP),
                          overflow: 'hidden',
                          transformOrigin: `${splitX}px ${hipY}px`,
                          transform: [{ rotate: motion.bodyLean }, { rotateZ: motion.bodySway }],
                        }}
                      >
                        {fullImg(0, 0)}
                      </Animated.View>
                      </>
                      )}
                    </Animated.View>
                    </HeroTouch>
                  </Animated.View>
                );
              }
              if (!rig || !parts) {
                // Future crew members without a rig still show their sprite.
                return (
                  <Animated.View
                    key={motion.id}
                    pointerEvents="box-none"
                    style={{
                      position: 'absolute', bottom: 0, left: '50%', marginLeft: -(heroSlotW) / 2,
                      width: heroSlotW,
                      height: heroH + s(7),
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      opacity: motion.opacity,
                      transform: [{ translateX: motion.patrolX }, { translateY: motion.patrolY }],
                    }}
                  >
                    <HeroTouch id={motion.id} h={heroH} s={s} sky={heroSky} pace={heroPace} dir={motion.dir}>
                    <Animated.View
                      style={{
                        width: heroSlotW,
                        height: heroH,
                        transformOrigin: '50% 100%',
                        transform: [{ translateY: motion.bodyBob }, { scale: motion.bodyScale }, { scaleX: motion.facing }],
                      }}
                    >
                      <Image source={CREW_SPRITES[motion.id]} style={{ width: heroSlotW, height: heroH }} resizeMode="contain" />
                    </Animated.View>
                    </HeroTouch>
                  </Animated.View>
                );
              }
              const scale = heroH / rig.srcH;
              const drawW = rig.srcW * scale;
              const drawH = heroH;
              const legHeight = (rig.srcH - rig.legTop) * scale;
              const legStyle = (box: HeroPartBox) => ({
                position: 'absolute' as const,
                left: box.clipL * scale,
                top: rig.legTop * scale,
                width: (box.clipR - box.clipL) * scale,
                height: legHeight,
                transformOrigin: `${(box.pivotX - box.clipL) * scale}px ${(rig.hipY - rig.legTop) * scale}px`,
              });

              return (
                <Animated.View
                  key={motion.id}
                  pointerEvents="box-none"
                  style={{
                    position: 'absolute', bottom: 0, left: '50%', marginLeft: -(heroSlotW) / 2,
                    width: heroSlotW,
                    height: heroH + s(7),
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    opacity: motion.opacity,
                    transform: [{ translateX: motion.patrolX }, { translateY: motion.patrolY }],
                  }}
                >
                  <HeroTouch id={motion.id} h={heroH} s={s} sky={heroSky} pace={heroPace} dir={motion.dir}>
                  <Animated.View
                    style={{
                      width: drawW,
                      height: drawH,
                      transformOrigin: '50% 100%',
                      transform: [{ translateY: motion.bodyBob }, { scale: motion.bodyScale }, { scaleX: motion.facing }],
                    }}
                  >
                    {/* legs first, hidden behind the body seam */}
                    <Animated.Image
                      source={parts.legL}
                      resizeMode="stretch"
                      style={[
                        legStyle(rig.legL),
                        { transform: [{ translateY: motion.legLLift }, { rotate: motion.legLRotate }] },
                      ]}
                    />
                    <Animated.Image
                      source={parts.legR}
                      resizeMode="stretch"
                      style={[
                        legStyle(rig.legR),
                        { transform: [{ translateY: motion.legRLift }, { rotate: motion.legRRotate }] },
                      ]}
                    />

                    {/* head + torso, pivoting at the hips */}
                    <Animated.View
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: 0,
                        width: drawW,
                        height: drawH,
                        transformOrigin: `${drawW / 2}px ${rig.bodyBottom * scale}px`,
                        transform: [{ rotate: motion.bodyLean }, { rotateZ: motion.bodySway }],
                      }}
                    >
                      <Image
                        source={parts.bodyBottom}
                        resizeMode="stretch"
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: rig.bodyBottom * scale,
                          width: drawW,
                          height: (rig.srcH - rig.bodyBottom) * scale,
                        }}
                      />
                      <Image
                        source={parts.bodyTop}
                        resizeMode="stretch"
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: 0,
                          width: drawW,
                          height: rig.bodyBottom * scale,
                        }}
                      />
                    </Animated.View>
                  </Animated.View>
                  </HeroTouch>

                </Animated.View>
              );
            })}
            </Still>
          </View>
        </Animated.View>

        {/* ==================== HERO CARDS (left) ==================== */}
        <Animated.View style={[styles.cardDock, { top: cardDockTop, opacity: hudEntrance }]}>
          <TouchableOpacity
            style={styles.cardDockBtn}
            onPress={() => openPopup('cards')}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityLabel={waitingCards > 0 ? `${waitingCards} hero cards to claim` : 'Hero cards'}
          >
            <Animated.View style={waitingCards > 0 ? { transform: [{ scale: badgePulse }] } : undefined}>
              {readyHeroCards.length > 0 ? (
                <HeroCard heroId={readyHeroCards[0]} width={topCardW} ribbon="NEW" foot="CLAIM" />
              ) : pendingCards.length > 0 ? (
                <HeroCard heroId={pendingCards[0].heroId} width={topCardW} foot="CLAIM" />
              ) : bestOwned ? (
                <HeroCard heroId={bestOwned.defId} width={topCardW} level={bestOwned.level} have={bestOwned.cards} need={getUpgradeCost(bestOwned.level).cards} />
              ) : (
                <HeroCardBack width={topCardW} />
              )}
              {waitingCards > 0 && (
                <View style={styles.cardDockBadge}>
                  <OutlineText style={styles.redBadgeText}>{waitingCards > 99 ? '99+' : waitingCards}</OutlineText>
                </View>
              )}
            </Animated.View>
          </TouchableOpacity>
        </Animated.View>

        {/* ==================== RIGHT ACTION RAIL ==================== */}
        <Animated.View style={[styles.rightDock, { opacity: hudEntrance, bottom: s(RAIL_BOTTOM), gap: s(railGap) }]}>
          <TouchableOpacity
            style={[styles.sideBtn, styles.sideBtnLocked, { height: s(railBtnH) }]}
            activeOpacity={0.9}
            accessibilityLabel="Utilities (locked)"
            onPress={() => onLockedTap?.('Utilities', 'Coming soon, Commander!')}
          >
            <TileFill colors={TILE.locked} style={styles.fillR9} />
            <View style={styles.sideIconWrap}>
              <View style={railPop ? styles.sidePopIcon : styles.sideFlatIcon}><LockIcon size={s(railPop ? 32 : Math.max(21, Math.min(26, railBtnH - 18)))} /></View>
            </View>
            <OutlineText style={[styles.sideLabel, railBtnH < 40 && styles.sideLabelSmall, styles.sideLabelLocked]} strokeWidth={s(1.5)}>UTILITIES</OutlineText>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.sideBtn, { height: s(railBtnH) }]} onPress={onOpenBuilder} activeOpacity={0.9}>
            <TileFill colors={TILE.warRig} style={styles.fillR9} />
            {castleBadgeCount > 0 && (
              <Animated.View style={[styles.redBadge, { transform: [{ skewX: '6deg' }, { scale: badgePulse }] }]}>
                <OutlineText style={styles.redBadgeText} strokeWidth={s(1.4)}>{castleBadgeCount}</OutlineText>
              </Animated.View>
            )}
            <View style={styles.sideIconWrap}>
              {isRigMode ? (
                <View style={[styles.sideRigIcon, { alignItems: 'center', justifyContent: 'flex-end' }]}>
                  <WarRigView
                    boxes={shownRig}
                    width={getWarRigFitWidth(shownRig, 78, 46)}
                  />
                </View>
              ) : (
                <View style={railPop ? styles.sidePopIcon : styles.sideFlatIcon}><CastleIcon size={s(railPop ? 38 : Math.max(23, Math.min(28, railBtnH - 16)))} /></View>
              )}
            </View>
            <OutlineText style={[styles.sideLabel, railBtnH < 40 && styles.sideLabelSmall]} strokeWidth={s(1.5)}>{isRigMode ? 'WAR RIG' : 'CASTLE'}</OutlineText>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.sideBtn, { height: s(railBtnH) }]} onPress={() => onOpenUnits()} activeOpacity={0.9}>
            <TileFill colors={TILE.units} style={styles.fillR9} />
            {unitsBadgeCount > 0 && (
              <Animated.View style={[styles.redBadge, { transform: [{ skewX: '6deg' }, { scale: badgePulse }] }]}>
                <OutlineText style={styles.redBadgeText} strokeWidth={s(1.4)}>{unitsBadgeCount}</OutlineText>
              </Animated.View>
            )}
            <View style={styles.sideIconWrap}>
              <View style={railPop ? styles.sidePopIcon : styles.sideFlatIcon}><KnightIcon size={s(railPop ? 38 : Math.max(23, Math.min(28, railBtnH - 16)))} /></View>
            </View>
            <OutlineText style={[styles.sideLabel, railBtnH < 40 && styles.sideLabelSmall]} strokeWidth={s(1.5)}>UNITS</OutlineText>
          </TouchableOpacity>
        </Animated.View>

        {/* ==================== BOTTOM DOCK ==================== */}
        <Animated.View pointerEvents="box-none" style={[styles.bottomBar, { opacity: hudEntrance, transform: [{ translateY: bottomSlideY }] }]}>
          <View pointerEvents="box-none" style={styles.bottomLeft}>
            <View pointerEvents="box-none">
              {castleBadgeCount > 0 && (
                <Pressable style={styles.newBubble} onPress={onOpenBuilder} accessibilityLabel="Something new to build">
                  <View style={styles.newBubbleCard}>
                    <LinearGradient colors={['#FFC44D', '#D96814']} style={styles.newBubbleInner}>
                      <View style={styles.newBubbleGlow} pointerEvents="none" />
                      <Image source={ICON_IMAGES.forgeGears} style={styles.newBubbleGears} resizeMode="contain" />
                    </LinearGradient>
                  </View>
                  <Svg width={s(22)} height={s(14)} viewBox="0 0 24 14" style={styles.newBubbleTail} pointerEvents="none">
                    <Path d="M 1,0 Q 7,9 21,13 Q 11,6 13,0 Z" fill="#FFFFFF" />
                    <Path d="M 1,0 Q 7,9 21,13 Q 11,6 13,0" fill="none" stroke="#181A20" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
                  </Svg>
                  <View style={styles.newTag}><OutlineText style={styles.newTagText} strokeWidth={s(1.5)} strokeColor="#3B1A00">NEW</OutlineText></View>
                  <View style={styles.newDot} />
                </Pressable>
              )}
              <Pressable
                style={({ pressed }) => [styles.forgeCard, pressed && styles.pressedSkew]}
                onPress={onOpenBuilder}
              >
                <TileFill colors={TILE.forge} style={styles.fillR9} />
                <View style={styles.forgeAnvil} pointerEvents="none">
                  <Image source={ICON_IMAGES.forgeAnvil} style={styles.forgeAnvilImg} resizeMode="contain" />
                </View>
                <View style={styles.forgeHeadRow}>
                  <OutlineText style={styles.forgeTitle} strokeWidth={s(1.5)}>FORGE</OutlineText>
                  <View style={styles.forgeMiniTrack}>
                    <View
                      style={[styles.forgeMiniFill, { width: `${Math.max(4, forge.levelPct * 100)}%` }]}
                    />
                  </View>
                  <OutlineText style={styles.forgeLvl} strokeWidth={s(1.1)}>{forge.levelText}</OutlineText>
                </View>
                <View style={styles.forgeTrackRow}>
                  <View style={styles.forgeLevelBox}>
                    <OutlineText style={styles.forgeLevelNum} strokeWidth={s(1.4)}>{forge.level}</OutlineText>
                  </View>
                  <View style={styles.forgeTrack}>
                    <View
                      style={[styles.forgeFill, forge.full && styles.forgeFillUpgrade, { width: `${Math.min(100, forge.barPct * 100)}%` }]}
                    />
                    <OutlineText style={styles.forgeTrackText} strokeWidth={s(1.2)}>
                      {forge.barText}
                    </OutlineText>
                  </View>
                  <Image source={ICON_IMAGES.forgeSack} style={styles.forgeSackImg} resizeMode="contain" />
                </View>
              </Pressable>
            </View>

            {/* Shop: gems, coins and wood (the + on the resource pills opens it too) */}
            <TouchableOpacity
              style={styles.shopBtn}
              activeOpacity={0.9}
              accessibilityRole="button"
              accessibilityLabel="Shop"
              onPress={() => useHome.setState({ shop: 'gems' })}
            >
              <TileFill colors={TILE.units} style={styles.fillR9} />
              <View style={styles.shopIcon}>
                <Image source={ICON_IMAGES.bonusChest} style={styles.shopIconImg} resizeMode="contain" />
              </View>
              <OutlineText style={[styles.shopLabel, styles.questLabel]} strokeWidth={s(1.5)}>SHOP</OutlineText>
            </TouchableOpacity>

            {/* Quests: the Daily Tasks (red badge = rewards ready to claim) */}
            <TouchableOpacity
              style={styles.shopBtn}
              onPress={() => onOpenQuests?.()}
              activeOpacity={0.9}
              accessibilityRole="button"
              accessibilityLabel={tasksReady > 0 ? `Quests, ${tasksReady} to claim` : 'Quests'}
            >
              <TileFill colors={TILE.units} style={styles.fillR9} />
              <View style={styles.shopIcon}>
                <TasksIcon size={s(46)} />
              </View>
              {tasksReady > 0 && (
                <Animated.View style={[styles.redBadge, { transform: [{ skewX: '6deg' }, { scale: badgePulse }] }]}>
                  <OutlineText style={styles.redBadgeText} strokeWidth={s(1.4)}>{tasksReady}</OutlineText>
                </Animated.View>
              )}
              <OutlineText style={[styles.shopLabel, styles.questLabel]} strokeWidth={s(1.5)}>QUESTS</OutlineText>
            </TouchableOpacity>
          </View>

          <View pointerEvents="box-none" style={styles.battleDock}>
            <View pointerEvents="none" style={styles.winGroup}>
              {/* Two tabs on the same strip: a win streak takes no height of its own, so the buttons above keep their size. */}
              <View style={styles.winTabs}>
                {hasStreak && (
                  <View style={[styles.bossTab, styles.winTabPair, styles.streakTab]}>
                    <OutlineText style={styles.winTabPairText} strokeWidth={s(1.1)}>{`🔥 ${winStreak} WIN${winStreak > 1 ? 'S' : ''}  NEXT +${nextStreakPct}%`}</OutlineText>
                  </View>
                )}
                <View style={[styles.bossTab, hasStreak && styles.winTabPair, battlesToBoss === 0 && styles.extraBossNow]}>
                  <OutlineText style={hasStreak ? styles.winTabPairText : styles.bossTabText} strokeWidth={s(1.2)}>{battlesToBoss === 0 ? 'BOSS BATTLE!' : `BOSS IN ${battlesToBoss}`}</OutlineText>
                </View>
              </View>
              <View style={styles.winPill}>
                <OutlineText style={styles.winLabel} strokeWidth={s(1.1)}>WIN</OutlineText>
                <View style={styles.winItem}>
                  <TrophyIcon size={s(14)} />
                  <OutlineText style={styles.winText} strokeWidth={s(1.1)}>+{winReward?.trophies ?? currentArena.trophyReward}</OutlineText>
                </View>
                <View style={styles.winItem}>
                  <CoinIcon size={s(14)} />
                  <OutlineText style={styles.winText} strokeWidth={s(1.1)}>+{winReward?.coins ?? currentArena.coinReward}</OutlineText>
                </View>
                <View style={styles.winItem}>
                  <WoodIcon size={s(14)} />
                  <OutlineText style={styles.winText} strokeWidth={s(1.1)}>+{winReward?.wood ?? currentArena.woodReward}</OutlineText>
                </View>
              </View>
            </View>
            <View style={styles.battleRow}>
            {canSwitchLevel && (
              <TouchableOpacity
                sound="select"
                style={[styles.shopBtn, styles.levelBtn]}
                onPress={onSwitchLevel}
                activeOpacity={0.9}
                accessibilityRole="button"
                accessibilityLabel={gameMode === 'madmax' ? 'Go to Castle' : 'Go to Mad Max'}
              >
                <TileFill colors={TILE.units} style={styles.fillR9} />
                {/* What you switch TO, at its highest level: the tank for Mad Max, the castle for Castle. */}
                <View style={[styles.shopIcon, styles.levelBtnIcon]} pointerEvents="none">
                  <Image source={gameMode === 'madmax' ? CASTLE_MAX_ICON : TANK_MAX_ICON} style={styles.levelBtnIconImg} resizeMode="contain" />
                </View>
                <View style={styles.levelBtnSwap} pointerEvents="none">
                  <Text style={styles.levelBtnSwapText}>⇄</Text>
                </View>
                <OutlineText style={[styles.shopLabel, styles.questLabel, styles.levelBtnText]} strokeWidth={s(1)}>
                  {gameMode === 'madmax' ? 'CASTLE' : 'MAD MAX'}
                </OutlineText>
              </TouchableOpacity>
            )}
            <Animated.View ref={battleBtnRef} style={{ transform: [{ scale: battlePulse }] }}>
              <Pressable
                sound="select"
                style={({ pressed }) => [styles.battleBtn, pressed && styles.battleBtnPressed]}
                onPress={onStartBattle}
                accessibilityRole="button"
                accessibilityLabel="Battle"
              >
                <Svg width={s(184)} height={s(64)} viewBox="0 0 184 64" style={styles.battleSvgBg} pointerEvents="none">
                  <Defs>
                    <SvgGrad id="btBevel" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor="#FFFAD4" />
                      <Stop offset="1" stopColor="#E69B1A" />
                    </SvgGrad>
                    <SvgGrad id="btFace" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor="#FFE84D" />
                      <Stop offset="0.6" stopColor="#F8AD1B" />
                      <Stop offset="1" stopColor="#E8860C" />
                    </SvgGrad>
                  </Defs>
                  {/* 3D bottom shadow lip */}
                  <Polygon points="8,3 176,3 183,10 183,55 176,62 8,62 1,55 1,10" fill="#3E1900" />
                  {/* Dark brown outer outline */}
                  <Polygon points="8,1 176,1 183,8 183,52 176,59 8,59 1,52 1,8" fill="#5C2800" />
                  {/* Bright gold chamfered bevel */}
                  <Polygon points="8.5,2.5 175.5,2.5 181.5,8.5 181.5,51.5 175.5,57.5 8.5,57.5 2.5,51.5 2.5,8.5" fill="url(#btBevel)" />
                  {/* Inner golden-orange face */}
                  <Polygon points="10,5 174,5 179,10 179,50 174,55 10,55 5,50 5,10" fill="url(#btFace)" stroke="#C26A06" strokeWidth={1} />
                  {/* Soft curved diagonal gloss */}
                  <Path d="M 10,5.5 L 174,5.5 L 178.5,10 L 178.5,31 Q 130,35 90,21 Q 50,9 5.5,16 L 5.5,10 Z" fill="rgba(255,255,255,0.22)" />
                </Svg>
                <View style={styles.battleContent}>
                  <View style={styles.battleSwords}><SwordsIcon size={s(32)} /></View>
                  <OutlineText style={styles.battleBtnText} strokeWidth={s(1.6)} strokeColor="#5C2800">BATTLE</OutlineText>
                </View>
              </Pressable>
            </Animated.View>
            </View>
          </View>
        </Animated.View>

        {/* ==================== SHOP ==================== */}
        <HomeShop gems={gems} powerInv={powerInv} onBuyGemPack={onBuyGemPack} onBuyPowerPack={onBuyPowerPack} />

        <WhenOpen popup="cards">
          {(open) => (
            <HeroCardsModal
              visible={open}
              gameMode={gameMode}
              ownedUnits={ownedUnits}
              pending={pendingCards}
              readyHeroes={readyHeroCards}
              claimedIds={claimedIds}
              onClaim={(ids) => onClaimCards?.(ids) ?? []}
              onOpenUnits={onOpenUnits}
              onClose={closePopup}
            />
          )}
        </WhenOpen>

        <WhenOpen popup="mail">
          {(open) => <MailboxModal visible={open} dailyReady={dailyReady} dailyLabel={dailyLabel} have={{ coins, wood, gems }} onClose={closePopup} />}
        </WhenOpen>

{/* ==================== CREW ROSTER MODAL ==================== */}
        <Modal visible={crewModalOpen} transparent statusBarTranslucent navigationBarTranslucent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <GameText style={styles.modalTitle}>{gameMode === 'madmax' ? 'MAD MAX CREW' : 'CASTLE CREW'}</GameText>
                <TouchableOpacity style={styles.modalClose} onPress={() => setCrewModalOpen(false)}>
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>
              {(() => {
                // Only heroes the player owns, and only those that fight in this level
                // (castle heroes in Castle, Mad Max heroes in Mad Max).
                const mine = ownedUnits.filter((u) => (gameMode === 'madmax' ? !isCastleOnlyHero(u.defId) : isCastleOnlyHero(u.defId)) && AMMO_CONFIGS[u.defId]);
                if (mine.length === 0) {
                  return (
                    <Text style={styles.rosterEmpty}>
                      {gameMode === 'madmax' ? 'No Mad Max heroes yet. Unlock them in UNITS.' : 'No castle heroes yet. Unlock them in UNITS.'}
                    </Text>
                  );
                }
                return (
                  <ScrollView style={{ maxHeight: s(250) }} showsVerticalScrollIndicator={false}>
                    <View style={styles.crewGrid}>
                      {mine.map((u) => {
                        const cfg = AMMO_CONFIGS[u.defId];
                        const st = getUnitStatsForLevel(u.defId, u.level);
                        return (
                          <View key={u.defId} style={styles.crewRosterItem}>
                            <Image source={CREW_SPRITES[u.defId]} style={styles.rosterImg} resizeMode="contain" />
                            <Text style={styles.rosterName} numberOfLines={1}>{cfg.name}</Text>
                            <Text style={styles.rosterStat}>Lvl {u.level} • ⚔️ {st.damage}</Text>
                          </View>
                        );
                      })}
                    </View>
                  </ScrollView>
                );
              })()}
            </View>
          </View>
        </Modal>

      </View>
      {/* ==================== SETTINGS: slides in from the right ==================== */}
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999 }} pointerEvents="box-none">
        <SettingsPanel
          onClose={closePopup}
          sfxMuted={sfxMuted}
          onToggleSfx={onToggleSfx}
          musicEnabled={musicEnabled}
          onToggleMusic={onToggleMusic}
          hapticsOn={hapticsOn}
          onToggleHaptics={onToggleHaptics}
          performanceMode={performanceMode}
          notificationsOn={notificationsOn}
          onToggleSetting={onToggleSetting}
          account={{ text: accountEmail ?? 'Login / Save Game', onPress: onOpenAccount }}
          howToPlay={
            <Text style={styles.settingsInfoBody}>
              • Tap a hero in your castle, or his card below, to pick who throws.{"\n"}
              • Drag back to aim, let go to throw. Bring your finger back to the X to cancel.{"\n"}
              • Use the arrows to drive before you throw. It costs fuel.{"\n"}
              • Knock out all enemy heroes to win. Break the walls to reach them.{"\n"}
              {BATTLE_POWERS_ON ? '• Use Shield 🛡️ and Hull Cannon 🧨 gadgets at the right moment to win!\n' : ''}
              • Build and upgrade blocks in CASTLE, and train heroes in UNITS.
            </Text>
          }
        >
          {onDevAction && (
          <View style={styles.settingsInfo}>
              {onDevAction && (
                <View style={styles.devBox}>
                  <GameText style={styles.devTitle}>🛠️ TESTING CHEATS</GameText>
                  <View style={styles.devGrid}>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('coins')}>
                      <IconLabel icon="coin" size={s(14)} before="+5000" textStyle={styles.devBtnText} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('wood')}>
                      <IconLabel icon="wood" size={s(14)} before="+5000" textStyle={styles.devBtnText} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('gems')}>
                      <IconLabel icon="gem" size={s(14)} before="+100" textStyle={styles.devBtnText} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('cards')}>
                      <Text style={styles.devBtnText}>+10 🃏 Cards</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('unlock_all')}>
                      <Text style={styles.devBtnText}>Unlock 6 Heroes</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.devBtn, { backgroundColor: '#C2571A' }]} onPress={() => { closePopup(); onDevAction('madmax'); }}>
                      <Text style={styles.devBtnText}>Mad Max 🛻</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('trophies_100')}>
                      <IconLabel icon="trophy" size={s(14)} before="+100" textStyle={styles.devBtnText} />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('quests')}>
                      <Text style={styles.devBtnText}>New Quests</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.devBtn, { backgroundColor: '#B3261E' }]} onPress={() => onDevAction('reset')}>
                      <Text style={styles.devBtnText}>Reset Lv.1</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
          </View>
          )}
        </SettingsPanel>
      </View>
      {rewardFx && fxTargets && rootSize.h > 0 && (
        <HomeRewardFx
          delta={rewardFx}
          targets={fxTargets}
          onLand={fxCountTo}
          onDone={finishRewardFx}
          s={s}
          width={rootSize.w}
          height={rootSize.h}
        />
      )}
    </View>
  );
};

/** Draws a home popup, and draws it again when it opens or closes, without the page around it. */
function WhenOpen({ popup, children }: { popup: 'mail' | 'cards'; children: (open: boolean) => React.ReactNode }) {
  return <>{children(useHome((h) => h.popup === popup))}</>;
}

const closeShop = () => useHome.setState({ shop: null });
function HomeShop(props: Omit<React.ComponentProps<typeof ShopScreen>, 'open' | 'onClose'>) {
  const open = useHome((h) => h.shop);
  // the shop covers the whole screen: once it has faded in, nothing behind it needs to move
  useEffect(() => {
    if (!open) {
      useHome.setState({ shopUp: false });
      return undefined;
    }
    const t = setTimeout(() => useHome.setState({ shopUp: true }), 450);
    return () => clearTimeout(t);
  }, [open]);
  return <ShopScreen {...props} open={open} onClose={closeShop} />;
}

export const MainMenu = steady(HomePage);

/** Glossy colour fills for the home-screen tiles (replaces the flat grey). */
// "Rust & Steel": teal-steel panels, rust-orange main nav, amber forge, green only for
// rewards, red only for badges, and BATTLE the one bright gold button.
// Home HUD: dark navy tiles with a light slate-blue edge (never a black border).
const NAVY = ['#252934', '#12151C'] as const;
const RES_BG = ['#154763', '#0D2D42'] as const;
const TILE = {
  resource: RES_BG,
  ranking: NAVY,
  crew: NAVY,
  settings: NAVY,
  warRig: NAVY,
  units: NAVY,
  forge: NAVY,
  locked: ['#14161C', '#07080B'],
  dailyReady: ['#85D87D', '#4BAE58'],
  dailyWaiting: ['#2F6A80', '#173848'],
} as const;

/** Home HUD tile face: a soft top-to-bottom shade with a light top edge (the home reference look). */
function TileFill({ colors, style }: { colors: readonly [string, string]; style: any }) {
  return (
    <LinearGradient colors={[colors[0], colors[1]]} style={[style, { overflow: 'hidden' }]} pointerEvents="none">
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 1.5, backgroundColor: 'rgba(255,255,255,0.16)' }} />
    </LinearGradient>
  );
}

const RAW_STYLES = {
  // Absolute gradient fills; radius = tile radius minus its border.
  fillR6: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 6 },
  fillR7: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 7 },
  fillR9: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 8 },
  fillR13: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 12 },
  outerRoot: { flex: 1, backgroundColor: '#020617' },
  bgImage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  bgScrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },

  container: { flex: 1, justifyContent: 'space-between', padding: 16 },

  // ================= TOP HUD =================
  // Shared look: flat tiles: one colour and an even outline, no shine or shadow.
  topBar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, zIndex: 40 },

  playerCard: {
    borderRadius: 11, borderWidth: 2,
    borderColor: '#0A1522', borderBottomWidth: 3.5, borderBottomColor: '#050B12',
    overflow: 'hidden', transform: [{ skewX: '-6deg' }],
  },
  playerCardGrad: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingLeft: 6, paddingRight: 14, paddingVertical: 5,
  },
  playerInnerBevel: {
    position: 'absolute', top: 2, left: 2, right: 2, bottom: 2,
    borderRadius: 7, borderWidth: 1.5,
  },
  playerAvatarFrame: {
    width: 48, height: 48, borderRadius: 8,
    backgroundColor: '#0A1A2B',
    borderWidth: 2, borderColor: '#060E18',
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
    transform: [{ skewX: '6deg' }],
  },
  playerAvatarImg: { width: 52, height: 52, marginTop: 4 },
  playerLevelBadge: {
    position: 'absolute', bottom: -7, left: -7,
    minWidth: 22, height: 22, borderRadius: 6,
    backgroundColor: '#FFC800', borderWidth: 1.5, borderColor: '#FFFFFF',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3,
  },
  playerLevelText: { color: '#FFFFFF', fontSize: 11 },
  playerInfo: { minWidth: 152, gap: 3, transform: [{ skewX: '6deg' }] },
  playerWatermarkWrap: { position: 'absolute', right: -6, top: -2, flexDirection: 'row', gap: 6 },
  playerName: { fontSize: 16, color: '#FFFFFF', letterSpacing: 0.4 },
  playerMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  playerRankWrap: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  playerRankText: { color: '#FFFFFF', fontSize: 10.5 },
  playerTrophyVal: { fontSize: 12, color: '#FFD23F' },

  topCenter: { flex: 1, alignItems: 'center', alignSelf: 'stretch', gap: 7, marginTop: -4, paddingHorizontal: 6, minWidth: 0 },
  resRow: { flexDirection: 'row', gap: 16, paddingLeft: 14 },
  resPill: {
    flexDirection: 'row', alignItems: 'center',
    minWidth: 96, height: 26, paddingRight: 28,
    borderRadius: 13, borderWidth: 1.5, borderColor: '#3A7FA3',
  },
  resIconDisc: {
    width: 36, height: 36, marginLeft: -15, marginRight: 4,
    justifyContent: 'center', alignItems: 'center',
  },
  resVal: { fontSize: 15, color: '#FFFFFF', letterSpacing: 0.3, flexGrow: 1, flexShrink: 0, textAlign: 'center' },

  // Hexagon, bar and reward/claim button share one centre line. The trophy
  // tab floats above the bar so it does not push the bar off that line.
  arenaBar: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4,
    width: '100%', maxWidth: 560, minWidth: 0,
  },
  arenaHexBox: { width: 50, height: 54, justifyContent: 'center', alignItems: 'center', zIndex: 2 },
  arenaHexSvg: { position: 'absolute' },
  arenaHexLabel: {
    position: 'absolute', top: 11, left: 0, right: 0,
    fontSize: 7, lineHeight: 9, textAlign: 'center', includeFontPadding: false,
    color: '#FFFFFF', letterSpacing: 0.3,
  },
  arenaHexNum: { position: 'absolute', top: 19, left: 0, right: 0, textAlign: 'center', fontSize: 20, color: '#FFFFFF' },
  arenaBarBody: { flex: 1, minWidth: 0, marginLeft: -20, justifyContent: 'center' },
  arenaTrophyTag: {
    position: 'absolute', bottom: 25, alignSelf: 'center',
    backgroundColor: '#0E3047', borderWidth: 1.5, borderBottomWidth: 0, borderColor: '#E0C056',
    borderTopLeftRadius: 6, borderTopRightRadius: 6,
    paddingHorizontal: 12, paddingTop: 1, paddingBottom: 2,
    transform: [{ skewX: '-14deg' }],
  },
  arenaTrophyInner: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    transform: [{ skewX: '14deg' }],
  },
  arenaTrophyTagText: { color: '#FFFFFF', fontSize: 12.5 },
  // Slanted dark bar with a checkered gold fill cut into 4 segments.
  arenaTrack: {
    height: 26, borderRadius: 4, backgroundColor: '#0B2C42',
    borderWidth: 1.5, borderColor: '#E0C056', overflow: 'hidden',
    justifyContent: 'center', paddingLeft: 28, paddingRight: 10,
    transform: [{ skewX: '-14deg' }],
  },
  arenaChecker: { position: 'absolute', top: 0, left: 0, width: 32 * 11, height: 22, flexDirection: 'row', flexWrap: 'wrap' },
  arenaCut: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: 'rgba(255,255,255,0.18)' },
  // Fill starts under the hexagon so the slanted bar has no dark wedge at its start;
  // a minimum width keeps low progress visible past the hexagon.
  arenaFillWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 1 },
  arenaFill: { height: '100%', overflow: 'hidden' },
  arenaBarName: { color: '#FFFFFF', fontSize: 12, letterSpacing: 0.3, zIndex: 2, flexShrink: 1, includeFontPadding: false },
  arenaRewardChip: {
    width: 40, height: 46, borderRadius: 8,
    backgroundColor: '#4A148C', borderWidth: 2, borderColor: '#FFE27A',
    justifyContent: 'center', alignItems: 'center', transform: [{ rotate: '6deg' }],
  },
  // Sits on the end of the track (overlapping it slightly) so it reads as part
  // of the bar instead of a separate big button.
  arenaClaimChip: {
    height: 28, paddingHorizontal: 10, borderRadius: 7, flexShrink: 0,
    marginLeft: -16, zIndex: 3,
    backgroundColor: '#62D361', borderWidth: 2, borderColor: '#FFFFFF',
    transform: [{ skewX: '-6deg' }],
    justifyContent: 'center', alignItems: 'center',
  },
  arenaRewardChipReady: { borderColor: '#FFFFFF', overflow: 'visible' },
  arenaRewardReadyFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 6 },
  arenaRewardBadge: {
    position: 'absolute', top: -8, right: -9, minWidth: 20, height: 20, paddingHorizontal: 4,
    borderRadius: 10, backgroundColor: '#E5322D', borderWidth: 1.5, borderColor: '#FFFFFF',
    justifyContent: 'center', alignItems: 'center',
  },
  arenaRewardBadgeText: { color: '#FFFFFF', fontSize: 11 },
  arenaRewardImg: { width: 32, height: 36 },
  arenaRewardClaim: { color: '#FFFFFF', fontSize: 11, fontStyle: 'italic', letterSpacing: 0.4 },

  topRight: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  rankBtn: {
    alignItems: 'center', justifyContent: 'flex-end',
    minWidth: 88, height: 48, paddingHorizontal: 8, paddingBottom: 4,
    borderRadius: 10, borderWidth: 1.5, borderColor: '#0A0C10',
    borderBottomWidth: 2.5, borderBottomColor: '#050608',
    transform: [{ skewX: '-6deg' }],
  },
  rankIcon: { position: 'absolute', top: -13, alignSelf: 'center', transform: [{ skewX: '6deg' }] },
  rankBtnLabel: { color: '#FFFFFF', fontSize: 13, letterSpacing: 0.4, transform: [{ skewX: '6deg' }] },
  utilBtnIcon: {
    width: 54, height: 48, borderRadius: 9,
    borderWidth: 1.5, borderColor: '#0A0C10',
    borderBottomWidth: 2.5, borderBottomColor: '#050608',
    transform: [{ skewX: '-6deg' }],
    justifyContent: 'center', alignItems: 'center',
  },
  utilInner: { transform: [{ skewX: '6deg' }] },
  mailBadge: {
    position: 'absolute', top: -7, left: -7, zIndex: 10,
    minWidth: 22, height: 22, borderRadius: 6,
    backgroundColor: '#E52822', borderWidth: 2, borderColor: '#111318',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4,
  },

  // ================= CENTER STAGE =================
  castleStage: {
    // Sits above the bottom dock so the crew's feet are not hidden behind it.
    position: 'absolute', left: 0, right: 0, bottom: 80,
    alignItems: 'center', justifyContent: 'flex-end', zIndex: 5,
  },
  castleGlow: {
    position: 'absolute', alignSelf: 'center', bottom: 18,
    width: 250, height: 250, borderRadius: 125,
    backgroundColor: 'rgba(56,189,248,0.12)',
  },
  castleStack: {
    alignItems: 'center',
    // Back half of the road; the crew walk the front half.
    marginBottom: 26,
  },
  homeHullFoam: { position: 'absolute', alignSelf: 'center', height: 18, zIndex: 6 },

  crewLineup: {
    position: 'absolute', left: 0, right: 0, bottom: -4,
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center',
    gap: 6, zIndex: 12,
  },
  heroFootShadow: {
    width: 28, height: 6, borderRadius: 14,
    backgroundColor: 'rgba(2,6,23,0.5)', marginTop: -3,
  },

  // ================= RIGHT RAIL =================
  cardDock: { position: 'absolute', left: 30, top: 116, zIndex: 25 },
  cardDockBtn: { alignItems: 'center', gap: 9, transform: [{ rotate: '-3deg' }] },
  cardDockBadge: {
    position: 'absolute', top: 4, left: -10, minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 4,
    backgroundColor: '#E5352B', borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
  },
  cardDockLabel: {
    paddingHorizontal: 9, paddingVertical: 3, borderRadius: 7, borderWidth: 2,
    backgroundColor: '#1F4A5B', borderColor: '#6FBAD2',
  },
  cardDockLabelReady: { backgroundColor: '#4BAE58', borderColor: '#B5F5A8' },
  cardDockText: { color: '#FFFFFF', fontSize: 10.5 },
  rightDock: {
    position: 'absolute', right: 16,
    zIndex: 25,
  },
  sideBtn: {
    width: 84, height: 46,
    borderRadius: 10, borderWidth: 1.5, borderColor: '#0A0C10',
    borderBottomWidth: 2.5, borderBottomColor: '#050608',
    transform: [{ skewX: '-6deg' }],
    justifyContent: 'flex-end', alignItems: 'center', paddingTop: 2, paddingBottom: 4, gap: 3,
  },
  sideBtnLocked: { borderColor: '#050608', borderBottomColor: '#020304' },
  sideLabelLocked: { color: '#9CA3AF' },
  // icon that pokes out over the tile's top edge, like the reference
  sidePopIcon: { marginTop: -20, transform: [{ skewX: '6deg' }] },
  sideFlatIcon: { transform: [{ skewX: '6deg' }] },
  sideIconWrap: {
    flex: 1, alignSelf: 'stretch', minHeight: 0,
    justifyContent: 'flex-end', alignItems: 'center',
  },
  sideCastleIcon: { width: 40, height: '100%', maxHeight: 32 },
  sideUnitIcon: { width: 32, height: '100%', maxHeight: 32 },
  sideRigIcon: { width: 78, height: '100%', maxHeight: 32 },
  sideLabel: { fontSize: 14, lineHeight: 16, color: '#FFFFFF', letterSpacing: 0.4, transform: [{ skewX: '6deg' }] },
  sideLabelSmall: { fontSize: 12, lineHeight: 14 },
  redBadge: {
    position: 'absolute', top: -8, right: -8, zIndex: 10,
    minWidth: 24, height: 24, borderRadius: 7,
    backgroundColor: '#E52822', borderWidth: 2, borderColor: '#111318',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4,
  },
  redBadgeText: { color: '#FFFFFF', fontSize: 13 },

  // ================= BOTTOM DOCK =================
  bottomBar: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', zIndex: 30, gap: 10 },
  bottomLeft: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, flexShrink: 1 },
  pressed: { transform: [{ translateY: 3 }] },
  pressedSkew: { transform: [{ skewX: '-6deg' }, { translateY: 3 }] },

  forgeCard: {
    width: 192, paddingLeft: 10, paddingRight: 10, paddingTop: 7, paddingBottom: 8, gap: 5,
    borderRadius: 10, borderWidth: 2, borderColor: '#0A0C10',
    borderBottomWidth: 4, borderBottomColor: '#050608',
    transform: [{ skewX: '-6deg' }],
  },
  forgeAnvil: { position: 'absolute', left: 6, top: -28, transform: [{ skewX: '6deg' }] },
  forgeAnvilImg: { width: 46, height: 42 },
  newBubble: { position: 'absolute', left: 94, top: -64, zIndex: 5 },
  newBubbleCard: {
    width: 68, height: 48, borderRadius: 9, backgroundColor: '#FFFFFF',
    borderWidth: 1.5, borderColor: '#181A20', padding: 3.5,
  },
  newBubbleInner: {
    flex: 1, borderRadius: 5, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
  },
  newBubbleGlow: {
    position: 'absolute', width: 42, height: 42, borderRadius: 21,
    backgroundColor: 'rgba(255,244,180,0.45)',
  },
  newBubbleGears: { width: 48, height: 32 },
  newBubbleTail: {
    position: 'absolute', bottom: -12, left: 34, zIndex: 2,
  },
  newTag: {
    position: 'absolute', top: -9, left: -12, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6,
    backgroundColor: '#F7A81B', borderWidth: 1.5, borderColor: '#5C2800', transform: [{ rotate: '-12deg' }],
  },
  newTagText: { color: '#FFFFFF', fontSize: 10.5 },
  newDot: {
    position: 'absolute', top: -6, right: -6, width: 15, height: 15, borderRadius: 7.5,
    backgroundColor: '#E52822', borderWidth: 1.5, borderColor: '#181A20',
  },
  shopBtn: {
    width: 102, height: 60, borderRadius: 10, borderWidth: 1.5, borderColor: '#0A0C10',
    borderBottomWidth: 2.5, borderBottomColor: '#050608',
    transform: [{ skewX: '-6deg' }],
    alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 5,
  },
  shopIcon: { position: 'absolute', top: -18, alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '6deg' }] },
  shopIconImg: { width: 48, height: 44 },
  shopLock: { position: 'absolute', top: 8 },
  shopLabel: { color: '#A3ABB8', fontSize: 16, letterSpacing: 0.5, transform: [{ skewX: '6deg' }] },
  questLabel: { color: '#FFFFFF' },
  forgeIconWrap: { width: 32, height: 34, justifyContent: 'center', alignItems: 'center' },
  forgeBody: { gap: 2, minWidth: 88 },
  forgeHeadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5, paddingLeft: 2, transform: [{ skewX: '6deg' }] },
  forgeTitle: { fontSize: 16, color: '#FFFFFF', letterSpacing: 0.3 },
  forgeMiniTrack: {
    flex: 1, height: 7, borderRadius: 4, backgroundColor: '#0B1018',
    borderWidth: 1, borderColor: '#050608', overflow: 'hidden',
  },
  forgeMiniFill: { height: '100%', backgroundColor: '#FFC800', borderRadius: 3 },
  forgeLvl: { fontSize: 9.5, color: '#FFFFFF' },
  forgeTrackRow: { flexDirection: 'row', alignItems: 'center', transform: [{ skewX: '6deg' }] },
  forgeLevelBox: {
    width: 28, height: 26, borderRadius: 6, marginRight: -4, zIndex: 2,
    backgroundColor: '#FFC800', borderWidth: 1.5, borderColor: '#0A0C10',
    justifyContent: 'center', alignItems: 'center',
  },
  forgeLevelNum: { fontSize: 13, color: '#FFFFFF' },
  forgeTrack: {
    flex: 1, height: 22, borderRadius: 6, backgroundColor: '#0F1622',
    borderWidth: 1.5, borderColor: '#0A0C10', overflow: 'hidden',
    justifyContent: 'center', alignItems: 'center',
  },
  forgeFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#2F8CF0' },
  forgeFillUpgrade: { backgroundColor: '#64D15F' },
  forgeTrackText: { fontSize: 11, color: '#FFFFFF' },
  forgeSackImg: { width: 32, height: 32, marginLeft: -5, marginTop: -4, zIndex: 3 },

  squareBtn: {
    width: 64, height: 57,
    borderRadius: 10, borderWidth: 2, borderColor: '#A5E89A',
    transform: [{ skewX: '-6deg' }],
    justifyContent: 'center', alignItems: 'center', gap: 0,
  },
  squareLabel: { color: '#FFFFFF', fontSize: 13, lineHeight: 14, letterSpacing: 0.4 },
  squareSub: { color: '#FFFFFF', fontSize: 9, lineHeight: 11, letterSpacing: 0.3 },
  squareBtnWaiting: { borderColor: '#6FBAD2' },

  roadBtn: {
    borderRadius: 10, borderWidth: 2, borderColor: '#6FBAD2',
    transform: [{ skewX: '-6deg' }],
  },
  roadBtnGrad: {
    height: 52, flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingLeft: 8, paddingRight: 12, borderRadius: 8, overflow: 'hidden',
  },
  roadTitle: { fontSize: 14, color: '#FFFFFF', letterSpacing: 0.3 },
  roadSub: { fontSize: 10, color: '#FFD23F', letterSpacing: 0.2 },
  miniBadge: {
    position: 'absolute', top: -12, right: -10, zIndex: 10,
    minWidth: 26, height: 26, borderRadius: 7,
    backgroundColor: '#E53935', borderWidth: 1.5, borderColor: '#FFFFFF',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4,
  },
  miniBadgeText: { color: '#FFFFFF', fontSize: 12 },

  battleDock: { alignItems: 'flex-end', gap: 6 },
  battleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  // a little lower than SHOP / QUESTS: its icon rises out of the top like theirs, but stays under the WIN strip
  levelBtn: { width: 90, height: 56, paddingBottom: 2 },
  levelBtnIcon: { top: -14 },
  levelBtnIconImg: { width: 56, height: 44 },
  levelBtnSwap: {
    position: 'absolute', top: 3, right: 3, width: 18, height: 18, borderRadius: 6,
    backgroundColor: '#1E2532', borderWidth: 1, borderColor: '#0A0C10',
    alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '6deg' }],
  },
  levelBtnSwapText: { color: '#FFE588', fontSize: 11, fontWeight: '900', lineHeight: 13 },
  levelBtnText: { fontSize: 14.5 },
  extraBoss: { backgroundColor: '#1F4A5B', borderColor: '#6FBAD2' },
  extraBossNow: { backgroundColor: '#C92F2F', borderColor: '#FFB9B0' },
  winGroup: { alignItems: 'center' },
  winTabs: { flexDirection: 'row', paddingHorizontal: 10, alignItems: 'flex-end', gap: 4, marginBottom: -2, zIndex: 2 },
  streakTab: { backgroundColor: '#C2621F', borderColor: '#FFD68A' },
  winTabPair: { paddingHorizontal: 7 },
  winTabPairText: { color: '#FFFFFF', fontSize: 10.5, letterSpacing: 0.2 },
  bossTab: {
    paddingHorizontal: 16, paddingTop: 2, paddingBottom: 3,
    borderTopLeftRadius: 8, borderTopRightRadius: 8,
    backgroundColor: '#512EA8', borderWidth: 2, borderBottomWidth: 0, borderColor: '#8F72FF',
  },
  bossTabText: { color: '#FFFFFF', fontSize: 12, letterSpacing: 0.4 },
  winPill: {
    alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12,
    backgroundColor: '#361D7A',
    borderWidth: 2, borderColor: '#8F72FF', borderRadius: 10,
    paddingHorizontal: 14, paddingVertical: 4,
  },
  winLabel: { color: '#C7B8FF', fontSize: 13, letterSpacing: 0.4 },
  winItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  winText: { color: '#FFFFFF', fontSize: 13, letterSpacing: 0.25 },
  battleBtn: {
    width: 184, height: 64,
    justifyContent: 'center', alignItems: 'center',
    transform: [{ skewX: '-6deg' }],
  },
  battleBtnPressed: { transform: [{ skewX: '-6deg' }, { translateY: 3 }] },
  battleSvgBg: { position: 'absolute', top: 0, left: 0 },
  battleContent: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, marginTop: -2,
  },
  battleSwords: { marginLeft: -4, transform: [{ skewX: '6deg' }] },
  battleBtnText: { color: '#FFE98A', fontSize: 24, letterSpacing: 1.2 },

  // ================= MODALS =================
  modalBackdrop: {
    flex: 1, backgroundColor: 'rgba(2,6,23,0.82)',
    justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  // Navy card + blue title band, same family as the Units / Home panels.
  modalCard: {
    width: '92%', maxWidth: 500, backgroundColor: '#1F4A5B', overflow: 'hidden',
    transform: [{ skewX: '-4deg' }],
    borderRadius: 14, paddingHorizontal: 18, paddingBottom: 14, paddingTop: 0,
    borderWidth: 2.5, borderColor: '#6FBAD2',
    borderTopWidth: 4, borderTopColor: '#E07A2E',
  },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginHorizontal: -18, marginBottom: 10, paddingHorizontal: 18, paddingVertical: 8,
    backgroundColor: '#143644', borderBottomWidth: 2, borderBottomColor: '#6FBAD2',
  },
  modalTitle: {
    color: '#FFC21A', fontSize: 17, letterSpacing: 0.6,
  },
  modalClose: {
    width: 32, height: 30, borderRadius: 8, backgroundColor: '#C2621F',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderColor: '#803A0A',
    justifyContent: 'center', alignItems: 'center',
  },
  modalCloseText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  settingsInfo: { paddingHorizontal: 8, paddingVertical: 8, borderRadius: 7, backgroundColor: '#1C2133', borderWidth: 2, borderColor: '#3E4A72' },
  settingsInfoBody: { color: '#D6DEF0', fontSize: 10.5, lineHeight: 15, fontWeight: '600' },
  settingsSectionTitle: { color: '#FFC21A', fontSize: 11, marginBottom: 4, letterSpacing: 0.5 },
  crewGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'flex-start' },
  crewRosterItem: {
    width: '23%', backgroundColor: '#143644', borderRadius: 10,
    transform: [{ skewX: '-6deg' }],
    padding: 8, alignItems: 'center', borderWidth: 2, borderColor: '#6FBAD2',
  },
  rosterImg: { width: 46, height: 50 },
  rosterName: { color: '#F8FAFC', fontSize: 10.5, fontWeight: '800', marginTop: 4, textAlign: 'center' },
  rosterStat: { color: '#94CEEA', fontSize: 9.5, fontWeight: '700', marginTop: 2 },
  resPlus: {
    position: 'absolute', right: 2, top: 1.5, width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#3BAEFF', borderWidth: 1.5, borderColor: '#124FA3',
    alignItems: 'center', justifyContent: 'center',
  },
  resPlusText: { color: '#fff', fontSize: 14, fontWeight: '900', lineHeight: 16 },
  rosterEmpty: { color: '#CBD5E1', fontSize: 12, fontWeight: '700', textAlign: 'center', paddingVertical: 18 },
  devBox: {},
  devTitle: { color: '#FACC15', fontSize: 11, marginBottom: 6 },
  devGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  devBtn: {
    backgroundColor: '#2E3896', borderWidth: 1.5, borderColor: '#9AA6FF',
    borderRadius: 7, paddingHorizontal: 8, paddingVertical: 5,
  },
  devBtnText: { color: '#f8fafc', fontSize: 10, fontWeight: '800' },
} as const;
