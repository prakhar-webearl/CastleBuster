import React, { useEffect, useMemo, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Polygon } from 'react-native-svg';
import { getArenaForTrophies, getNextMilestone } from '../features/arenas/arenaRules';
import { ALL_HERO_IDS, getHeroUnlockRequirement } from '../features/units/unitsRules';
import { computeCastleStats } from '../features/castle/castleRules';
import { WAR_RIG_PLAYER_FLIP, WAR_RIG_SPRITE, WarRigId } from '../features/castle/warRigsConfig';
import { AMMO_CONFIGS, ARENA_PRESETS } from '../game/castleLayouts';
import { AmmoType, ArenaPreset, BlockMaterial, CastleCell } from '../types/game';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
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

const PLAYER_CASTLE_SPRITE = require('../../assets/sprites/player_castle.webp');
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
const FLOOR_SPRITES: Record<BlockMaterial, any> = {
  wood: require('../../assets/sprites/castle_layers/floor_wood.webp'),
  stone: require('../../assets/sprites/castle_layers/floor_stone.webp'),
  reinforced: require('../../assets/sprites/castle_layers/floor_iron.webp'),
  roof: require('../../assets/sprites/castle_layers/floor_stone.webp'),
};

const CREW_SPRITES: Record<AmmoType, any> = {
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

const CREW_ORDER: AmmoType[] = ['iron_ball', 'goblin_bomber', 'archer', 'wizard', 'frost_golem', 'pyro_drake'];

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
    bodyTop: require('../../assets/sprites/rig/iron_ball_body_top.png'),
    bodyBottom: require('../../assets/sprites/rig/iron_ball_body_bottom.png'),
    legL: require('../../assets/sprites/rig/iron_ball_leg_l.png'),
    legR: require('../../assets/sprites/rig/iron_ball_leg_r.png'),
  },
  goblin_bomber: {
    bodyTop: require('../../assets/sprites/rig/goblin_bomber_body_top.png'),
    bodyBottom: require('../../assets/sprites/rig/goblin_bomber_body_bottom.png'),
    legL: require('../../assets/sprites/rig/goblin_bomber_leg_l.png'),
    legR: require('../../assets/sprites/rig/goblin_bomber_leg_r.png'),
  },
  archer: {
    bodyTop: require('../../assets/sprites/rig/archer_body_top.png'),
    bodyBottom: require('../../assets/sprites/rig/archer_body_bottom.png'),
    legL: require('../../assets/sprites/rig/archer_leg_l.png'),
    legR: require('../../assets/sprites/rig/archer_leg_r.png'),
  },
  wizard: {
    bodyTop: require('../../assets/sprites/rig/wizard_body_top.png'),
    bodyBottom: require('../../assets/sprites/rig/wizard_body_bottom.png'),
    legL: require('../../assets/sprites/rig/wizard_leg_l.png'),
    legR: require('../../assets/sprites/rig/wizard_leg_r.png'),
  },
  frost_golem: {
    bodyTop: require('../../assets/sprites/rig/frost_golem_body_top.png'),
    bodyBottom: require('../../assets/sprites/rig/frost_golem_body_bottom.png'),
    legL: require('../../assets/sprites/rig/frost_golem_leg_l.png'),
    legR: require('../../assets/sprites/rig/frost_golem_leg_r.png'),
  },
  pyro_drake: {
    bodyTop: require('../../assets/sprites/rig/pyro_drake_body_top.png'),
    bodyBottom: require('../../assets/sprites/rig/pyro_drake_body_bottom.png'),
    legL: require('../../assets/sprites/rig/pyro_drake_leg_l.png'),
    legR: require('../../assets/sprites/rig/pyro_drake_leg_r.png'),
  },
};

// ---- Hero walk timeline ----------------------------------------------------
// A full loop is: pause at the left end -> walk across the whole screen to the
// right end -> pause -> walk all the way back. Every hero has its own speed
// and phase offset, so the crew spreads out instead of marching in lockstep.
// Everything is sampled into keyframes so the loop seam is invisible.
const TAU = Math.PI * 2;
const CASTLE_STACK_SCALES = { one: 0.82, two: 0.66, three: 0.52 };
const PHASE_STEPS = 481;
const PHASE_RANGE = Array.from({ length: PHASE_STEPS }, (_, i) => i / (PHASE_STEPS - 1));

const HERO_BODY_SCALE = [0.96, 1, 0.93, 0.99, 1.02, 0.95];
// Every hero walks the same path at the same speed, so the crew keeps its
// spacing and two heroes never walk through each other. Only the stride cadence
// differs, which is what keeps the march from looking mechanical.
const HERO_STEP_COUNT = [18, 20, 17, 19, 21, 18];
const HERO_MARCH_MS = 12500;

// Fade window at either rim of the platform, as a share of the loop.
const MARCH_FADE = 0.08;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth01 = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));


interface MainMenuProps {
  trophies: number;
  coins: number;
  wood: number;
  gems?: number;
  playerCastle?: CastleCell[];
  selectedRig?: WarRigId;
  selectedArenaId: string;
  arenaTheme?: ArenaPreset['theme'];
  sfxMuted: boolean;
  musicEnabled: boolean;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onSelectArena: (arena: ArenaPreset) => void;
  onOpenBuilder: () => void;
  onOpenUnits: () => void;
  onOpenRoad: () => void;
  onOpenLeaderboard: () => void;
  unitsBadgeCount?: number;
  castleBadgeCount?: number;
  roadBadgeCount?: number;
  onDevAction?: (action: 'coins' | 'wood' | 'gems' | 'cards' | 'unlock_all' | 'madmax' | 'trophies_500' | 'reset') => void;
  onStartBattle: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  trophies,
  coins,
  wood,
  gems = 0,
  playerCastle = [{ col: 1, row: 0, material: 'wood' }],
  selectedRig = 'castle',
  selectedArenaId,
  arenaTheme,
  sfxMuted,
  musicEnabled,
  onToggleSfx,
  onToggleMusic,
  onOpenBuilder,
  onOpenUnits,
  onOpenRoad,
  onOpenLeaderboard,
  unitsBadgeCount = 0,
  castleBadgeCount = 0,
  roadBadgeCount = 0,
  onDevAction,
  onStartBattle,
}) => {
  const { s, fs, width } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [crewModalOpen, setCrewModalOpen] = useState(false);
  const [infoModalOpen, setInfoModalOpen] = useState(false);

  // One walk clock per hero so cadence/duration never sync up. Kept in state
  // (not a ref) because the values are read while rendering the interpolations.
  const [heroClocks] = useState(() => CREW_ORDER.map(() => new Animated.Value(0)));
  const [badgePulse] = useState(() => new Animated.Value(1));
  const [battlePulse] = useState(() => new Animated.Value(1));
  const [hudEntrance] = useState(() => new Animated.Value(0));
  const [glowPulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(hudEntrance, {
      toValue: 1,
      friction: 7,
      tension: 75,
      useNativeDriver: true,
    }).start();

    const walkAnims = heroClocks.map((clock, i) =>
      Animated.loop(
        Animated.timing(clock, {
          toValue: 1,
          duration: HERO_MARCH_MS,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      )
    );
    const pulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(badgePulse, { toValue: 1.08, duration: 900, useNativeDriver: true }),
        Animated.timing(badgePulse, { toValue: 1, duration: 900, useNativeDriver: true }),
      ])
    );
    const battlePulseAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(battlePulse, { toValue: 1.035, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(battlePulse, { toValue: 1, duration: 850, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    const glowAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(glowPulse, { toValue: 1, duration: 2300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(glowPulse, { toValue: 0, duration: 2300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    walkAnims.forEach((a) => a.start());
    pulseAnim.start();
    battlePulseAnim.start();
    glowAnim.start();
    return () => {
      walkAnims.forEach((a) => a.stop());
      pulseAnim.stop();
      battlePulseAnim.stop();
      glowAnim.stop();
    };
  }, [badgePulse, battlePulse, glowPulse, heroClocks, hudEntrance, selectedRig]);

  const heroH = s(64);
  const heroSlotW = s(56);
  const crewGap = s(6);
  // The crew patrols the fortress platform and never walks past its rim, which
  // keeps every hero clear of the screen edge and of the bottom buttons.
  const crewReach = Math.max(s(120), Math.min(s(172), width / 2 - s(160)));

  // Walk cycle for the cutout rig: the whole crew marches along the fortress
  // platform in one direction, evenly spaced, then wraps back to the left rim.
  // Feet lift and plant with the distance travelled, so the long walk reads as
  // walking instead of gliding.
  const activePatrolOrder: AmmoType[] = useMemo(
    () =>
      selectedRig !== 'castle'
        ? ['scrap_raider', 'frost_wastelander', 'crystal_breaker', 'lava_forged', 'wasteland_chief', 'drill_miner']
        : CREW_ORDER,
    [selectedRig]
  );

  const heroMotions = useMemo(() => {
    return activePatrolOrder.map((id, i) => {
      const clock = heroClocks[i];
      // Even spacing along the queue, so no hero can ever catch up with another.
      const offset = i / CREW_ORDER.length;
      const baseX = (i - (CREW_ORDER.length - 1) / 2) * (heroSlotW + crewGap);
      const leftLimit = -crewReach - baseX;
      const rightLimit = crewReach - baseX;
      const stepCount = HERO_STEP_COUNT[i];
      // Two lanes on the platform: the back lane sits higher and a touch smaller,
      // so the march reads as a group walking in depth instead of a tight queue.
      const backLane = i % 2 === 1;
      const laneOffset = backLane ? -s(11) : 0;
      const bobAmt = s(1.6);
      const liftAmt = s(2.6);
      const swingDeg = 15;
      const swayDeg = 1.8;
      const sideLeanDeg = 2;
      const arcAmt = s(9);

      const pose = (t: number) => {
        const pp = (t + offset) % 1;
        const pos = lerp(leftLimit, rightLimit, pp);
        // Position on the platform, -1 (left rim) .. 1 (right rim).
        const nx = Math.max(-1, Math.min(1, (pos + baseX) / Math.max(1, crewReach)));
        // Soft fade at both rims so a hero leaving one end never pops back in
        // fully drawn at the other.
        const fade = Math.min(
          smooth01(seg(pp, 0, MARCH_FADE)),
          1 - smooth01(seg(pp, 1 - MARCH_FADE, 1))
        );

        // Gait is driven by distance travelled, so the steps keep pace with the
        // body instead of drifting when the loop restarts.
        const stepPhase = pp * stepCount * TAU;
        const sinStep = Math.sin(stepPhase);
        const cosStep = Math.cos(stepPhase);
        const rise = bobAmt * Math.abs(sinStep);
        const liftL = Math.max(0, sinStep);
        const liftR = Math.max(0, -sinStep);

        return {
          pos,
          // The platform is a disc seen in perspective: its rim sits a little
          // higher than the front edge, so the crew rises as it walks outwards.
          arc: laneOffset - arcAmt * Math.pow(Math.abs(nx), 1.7),
          // Body is lowest at foot contact and rises as the stance leg straightens.
          bodyBob: -rise,
          bodyLean: sideLeanDeg * Math.sin(Math.PI * pp),
          bodySway: swayDeg * sinStep,
          // Positive rotation swings a downward leg to the left.
          legLAngle: swingDeg * cosStep,
          // The planted leg gets pushed down by the body rise so its sole stays
          // on the ground, while the swinging leg lifts clear.
          legLLift: -liftAmt * liftL + rise * (1 - liftL),
          legRAngle: -swingDeg * cosStep,
          legRLift: -liftAmt * liftR + rise * (1 - liftR),
          dust: Math.pow(Math.abs(cosStep), 12),
          shadow: 1 - 0.07 * Math.abs(sinStep),
          fade,
        };
      };

      const frames = PHASE_RANGE.map((t) => pose(t));
      const num = (fn: (f: ReturnType<typeof pose>) => number) => frames.map(fn);
      const deg = (fn: (f: ReturnType<typeof pose>) => number) =>
        frames.map((f) => `${fn(f).toFixed(2)}deg`);
      const interp = (outputRange: any[]) =>
        clock.interpolate({ inputRange: PHASE_RANGE, outputRange });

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
        shadowScale: interp(num((f) => f.shadow)),
        bodyScale: HERO_BODY_SCALE[i] * (backLane ? 0.9 : 1),
      };
    });
  }, [activePatrolOrder, crewGap, crewReach, heroClocks, heroSlotW, s]);


  const topSlideY = hudEntrance.interpolate({ inputRange: [0, 1], outputRange: [-28, 0] });
  const bottomSlideY = hudEntrance.interpolate({ inputRange: [0, 1], outputRange: [28, 0] });
  const glowScale = glowPulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const glowOpacity = glowPulse.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.72] });

  const arenaIndex = useMemo(() => {
    const idx = ARENA_PRESETS.findIndex((a) => a.id === selectedArenaId);
    return idx >= 0 ? idx : 0;
  }, [selectedArenaId]);

  const currentArena = ARENA_PRESETS[arenaIndex];
  const roadArena = getArenaForTrophies(trophies);
  const nextRoadMilestone = getNextMilestone(trophies);
  const nextMilestone = nextRoadMilestone ? nextRoadMilestone.trophies : roadArena.trophyEnd;
  const span = Math.max(1, roadArena.trophyEnd - roadArena.trophyStart);
  const progressPct = Math.max(6, Math.min(100, Math.round(((trophies - roadArena.trophyStart) / span) * 100)));
  const castleStats = computeCastleStats(playerCastle);
  const castleStackScale =
    playerCastle.length >= 3
      ? CASTLE_STACK_SCALES.three
      : playerCastle.length === 2
      ? CASTLE_STACK_SCALES.two
      : CASTLE_STACK_SCALES.one;
  const arenaNumber = roadArena.id >= 29 ? ((roadArena.id - 29) % 10) + 1 : roadArena.id;
  const arenaLabel = roadArena.id >= 29 ? 'MAD MAX' : 'ARENA';
  const arenaDisplayName = roadArena.name.replace(/^Mad Max:\s*/i, '');

  const nextType = nextRoadMilestone?.type ?? 'chest';
  const nextRewardEmoji =
    nextType === 'coins' ? '🪙'
    : nextType === 'wood' ? '🪵'
    : nextType === 'gems' ? '💎'
    : nextType === 'chest' ? '🎁'
    : '⚡';
  const currentArenaIndex = roadArena.id - 1;
  const nextHeroId =
    ALL_HERO_IDS.find((id) => getHeroUnlockRequirement(id).unlockArena > currentArenaIndex) ??
    ALL_HERO_IDS[ALL_HERO_IDS.length - 1];

  return (
    <View style={styles.outerRoot}>
      <Image
        source={ARENA_BACKGROUNDS[arenaTheme ?? currentArena.theme]}
        style={styles.bgImage}
        resizeMode="cover"
      />

      {/* Cinematic lighting: darker edges, clear center, warm/cool atmospheric tint */}
      <LinearGradient
        colors={['rgba(3,10,22,0.78)', 'rgba(3,10,22,0.10)', 'rgba(3,10,22,0.12)', 'rgba(3,10,22,0.86)']}
        locations={[0, 0.22, 0.68, 1]}
        style={styles.bgScrim}
        pointerEvents="none"
      />
      <LinearGradient
        colors={['rgba(3,10,22,0.55)', 'rgba(3,10,22,0)']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 0.34, y: 0.5 }}
        style={styles.sideScrimLeft}
        pointerEvents="none"
      />
      <LinearGradient
        colors={['rgba(3,10,22,0)', 'rgba(3,10,22,0.55)']}
        start={{ x: 0.66, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.sideScrimRight}
        pointerEvents="none"
      />
      <View pointerEvents="none" style={[styles.lightBeam, styles.beamLeft]} />
      <View pointerEvents="none" style={[styles.lightBeam, styles.beamRight]} />

      <View style={styles.container}>
                {/* ==================== TOP HUD ==================== */}
        <Animated.View style={[styles.topBar, { opacity: hudEntrance, transform: [{ translateY: topSlideY }] }]}>
          <TouchableOpacity
            style={styles.playerCard}
            onPress={onOpenLeaderboard}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityLabel="Open leaderboard"
          >
            <View style={styles.playerAvatarFrame}>
              <Image source={CREW_SPRITES.iron_ball} style={styles.playerAvatarImg} resizeMode="contain" />
              <View style={styles.playerLevelBadge}>
                <Text style={styles.playerLevelText}>{castleStats.level}</Text>
              </View>
            </View>
            <View style={styles.playerInfo}>
              <GameText style={styles.playerName} numberOfLines={1}>COMMANDER</GameText>
              <Text style={styles.playerRankText} numberOfLines={1}>★ VANGUARD</Text>
              <View style={styles.playerTrophyPill}>
                <Text style={styles.playerTrophyIcon}>🏆</Text>
                <GameText style={styles.playerTrophyVal}>{trophies}</GameText>
              </View>
            </View>
          </TouchableOpacity>

          <View style={styles.topCenter} pointerEvents="box-none">
            <View style={styles.resRow}>
              <View style={[styles.resPill, styles.resPillCoins]}>
                <View style={[styles.resIconDisc, styles.resDiscCoins]}>
                  <Text style={styles.resIcon}>🪙</Text>
                </View>
                <GameText style={styles.resVal}>{coins}</GameText>
              </View>
              <View style={[styles.resPill, styles.resPillWood]}>
                <View style={[styles.resIconDisc, styles.resDiscWood]}>
                  <Text style={styles.resIcon}>🪵</Text>
                </View>
                <GameText style={styles.resVal}>{wood}</GameText>
              </View>
              <View style={[styles.resPill, styles.resPillGems]}>
                <View style={[styles.resIconDisc, styles.resDiscGems]}>
                  <Text style={styles.resIcon}>💎</Text>
                </View>
                <GameText style={styles.resVal}>{gems}</GameText>
              </View>
            </View>

            <TouchableOpacity style={styles.arenaBar} onPress={onOpenRoad} activeOpacity={0.92}>
              <View style={styles.arenaHexBox}>
                <Svg width={s(50)} height={s(54)} viewBox="0 0 54 58" style={styles.arenaHexSvg}>
                  <Polygon points="27,2 51,15 51,43 27,56 3,43 3,15" fill="#0B1220" />
                  <Polygon
                    points="27,7 46,18 46,40 27,51 8,40 8,18"
                    fill={roadArena.id >= 29 ? '#7C2D12' : '#1D4ED8'}
                    stroke="#0B1220"
                    strokeWidth={2}
                  />
                </Svg>
                <Text style={styles.arenaHexLabel} numberOfLines={1}>{arenaLabel}</Text>
                <GameText style={styles.arenaHexNum}>{arenaNumber}</GameText>
              </View>

              <View style={styles.arenaBarBody}>
                <View style={styles.arenaBarHead}>
                  <Text style={styles.arenaBarName} numberOfLines={1}>{arenaDisplayName}</Text>
                  <View style={styles.arenaTrophyTag}>
                    <Text style={styles.arenaTrophyTagIcon}>🏆</Text>
                    <Text style={styles.arenaTrophyTagText}>{trophies}/{nextMilestone}</Text>
                  </View>
                </View>
                <View style={styles.arenaTrack}>
                  <LinearGradient
                    colors={['#FFE066', '#FFB020']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.arenaFill, { width: `${progressPct}%` }]}
                  />
                </View>
              </View>

              {roadBadgeCount > 0 ? (
                <View style={[styles.arenaRewardChip, styles.arenaClaimChip]}>
                  <Text style={styles.arenaRewardClaim} numberOfLines={1}>CLAIM</Text>
                </View>
              ) : (
                <View style={styles.arenaRewardChip}>
                  {nextType === 'unit_card' || nextType === 'power' ? (
                    <Image source={CREW_SPRITES[nextHeroId]} style={styles.arenaRewardImg} resizeMode="contain" />
                  ) : (
                    <Text style={styles.arenaRewardEmoji}>{nextRewardEmoji}</Text>
                  )}
                </View>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.topRight}>
            <TouchableOpacity style={styles.rankBtn} onPress={onOpenLeaderboard} activeOpacity={0.9}>
              <Text style={styles.rankBtnIcon}>🏆</Text>
              <Text style={styles.rankBtnLabel}>RANKING</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.utilBtnIcon} onPress={() => setCrewModalOpen(true)} activeOpacity={0.88}>
              <Text style={styles.utilIcon}>👥</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.utilBtnIcon} onPress={() => setInfoModalOpen(true)} activeOpacity={0.88}>
              <Text style={styles.utilIcon}>⚙️</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

{/* ==================== CENTER FORTRESS STAGE ==================== */}
        <Animated.View pointerEvents="none" style={[styles.castleStage, { opacity: hudEntrance }]}>
          <Animated.View
            style={[
              styles.castleGlow,
              { opacity: glowOpacity, transform: [{ scale: glowScale }] },
            ]}
          />

          <View style={[styles.castleStack, { transform: [{ scale: castleStackScale }] }]}>
            {selectedRig !== 'castle' ? (
              <Image
                source={WAR_RIG_SPRITE}
                style={{
                  width: 440,
                  height: 295,
                  transform: [{ scaleX: WAR_RIG_PLAYER_FLIP ? -1 : 1 }],
                }}
                resizeMode="contain"
              />
            ) : (
              <>
                {(() => {
                  const topFloor = [2, 1, 0].map((r) => playerCastle.find((c) => c.row === r)).find(Boolean);
                  const topMat: BlockMaterial = topFloor?.material ?? 'wood';
                  return <Image source={TOP_ROOF_SPRITES[topMat]} style={styles.heroRoofImg} resizeMode="contain" />;
                })()}
                {[2, 1, 0].map((r) => {
                  const cell = playerCastle.find((c) => c.row === r);
                  if (!cell) return null;
                  return (
                    <View key={r} style={styles.heroFloorWrap}>
                      <Image source={FLOOR_SPRITES[cell.material]} style={styles.heroFloorImg} resizeMode="stretch" />
                    </View>
                  );
                })}
                {(() => {
                  const baseFloor = playerCastle.find((c) => c.row === 0);
                  const baseMat: BlockMaterial = baseFloor?.material ?? 'wood';
                  return <Image source={HULL_SPRITES[baseMat]} style={styles.heroHullImg} resizeMode="contain" />;
                })()}
              </>
            )}
          </View>

          {/* Heroes in the fortress courtyard */}
          <View key={selectedRig} style={styles.crewLineup}>
            {heroMotions.map((motion) => {
              const rig = HERO_RIGS[motion.id];
              const parts = HERO_RIG_PARTS[motion.id];
              if (!rig || !parts) {
                // Future crew members without a rig still show their sprite.
                return (
                  <Animated.View
                    key={motion.id}
                    style={{
                      width: heroSlotW,
                      height: heroH + s(7),
                      alignItems: 'center',
                      justifyContent: 'flex-end',
                      opacity: motion.opacity,
                      transform: [{ translateX: motion.patrolX }, { translateY: motion.patrolY }],
                    }}
                  >
                    <Animated.View
                      style={{
                        width: heroSlotW,
                        height: heroH,
                        transformOrigin: '50% 100%',
                        transform: [{ translateY: motion.bodyBob }, { scale: motion.bodyScale }],
                      }}
                    >
                      <Image source={CREW_SPRITES[motion.id]} style={{ width: heroSlotW, height: heroH }} resizeMode="contain" />
                    </Animated.View>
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
                  style={{
                    width: heroSlotW,
                    height: heroH + s(7),
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    opacity: motion.opacity,
                    transform: [{ translateX: motion.patrolX }, { translateY: motion.patrolY }],
                  }}
                >
                  <Animated.View
                    style={{
                      width: drawW,
                      height: drawH,
                      transformOrigin: '50% 100%',
                      transform: [{ translateY: motion.bodyBob }, { scale: motion.bodyScale }],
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

                </Animated.View>
              );
            })}
          </View>
        </Animated.View>

                {/* ==================== RIGHT ACTION RAIL ==================== */}
        <Animated.View style={[styles.rightDock, { opacity: hudEntrance }]}>
          <TouchableOpacity style={styles.sideBtn} onPress={onOpenBuilder} activeOpacity={0.9}>
            {castleBadgeCount > 0 && (
              <Animated.View style={[styles.redBadge, { transform: [{ scale: badgePulse }] }]}>
                <Text style={styles.redBadgeText}>{castleBadgeCount}</Text>
              </Animated.View>
            )}
            <View style={styles.sideIconWrap}>
              <Image source={PLAYER_CASTLE_SPRITE} style={styles.sideCastleIcon} resizeMode="contain" />
            </View>
            <GameText style={styles.sideLabel}>CASTLE</GameText>
            <Text style={styles.sideSub}>LVL {castleStats.level}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.sideBtn} onPress={onOpenUnits} activeOpacity={0.9}>
            {unitsBadgeCount > 0 && (
              <Animated.View style={[styles.redBadge, { transform: [{ scale: badgePulse }] }]}>
                <Text style={styles.redBadgeText}>{unitsBadgeCount}</Text>
              </Animated.View>
            )}
            <View style={styles.sideIconWrap}>
              <Image source={CREW_SPRITES.iron_ball} style={styles.sideUnitIcon} resizeMode="contain" />
            </View>
            <GameText style={styles.sideLabel}>UNITS</GameText>
            <Text style={styles.sideSub}>CREW</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* ==================== BOTTOM DOCK ==================== */}
        <Animated.View style={[styles.bottomBar, { opacity: hudEntrance, transform: [{ translateY: bottomSlideY }] }]}>
          <View style={styles.bottomLeft}>
            <Pressable
              style={({ pressed }) => [styles.forgeCard, pressed && styles.pressed]}
              onPress={onOpenBuilder}
            >
              <View style={styles.forgeIconWrap}>
                <Text style={styles.forgeIcon}>⚒️</Text>
              </View>
              <View style={styles.forgeBody}>
                <View style={styles.forgeHeadRow}>
                  <GameText style={styles.forgeTitle}>FORGE</GameText>
                  <View style={styles.forgeLvlChip}>
                    <Text style={styles.forgeLvl}>LVL {castleStats.level}</Text>
                  </View>
                </View>
                <View style={styles.forgeTrack}>
                  <View
                    style={[styles.forgeFill, { width: `${Math.min(100, (castleStats.builtCount / 3) * 100)}%` }]}
                  />
                </View>
                <View style={styles.forgeFootRow}>
                  <Text style={styles.forgeCta}>UPGRADE</Text>
                  <Text style={styles.forgeWood}>🪵 {wood}</Text>
                </View>
              </View>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.squareBtn, styles.squareBtnBlue, pressed && styles.pressed]}
              onPress={onOpenRoad}
            >
              {roadBadgeCount > 0 && (
                <View style={styles.miniBadge}>
                  <Text style={styles.miniBadgeText}>{roadBadgeCount}</Text>
                </View>
              )}
              <Text style={styles.squareIcon}>🗺️</Text>
              <Text style={styles.squareLabel}>ROAD</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.squareBtn, styles.squareBtnGold, pressed && styles.pressed]}
              onPress={onOpenLeaderboard}
            >
              <Text style={styles.squareIcon}>🏆</Text>
              <Text style={styles.squareLabelDark}>RANKS</Text>
            </Pressable>
          </View>

          <View style={styles.battleDock}>
            <View style={styles.winPill}>
              <Text style={styles.winText}>
                WIN +{currentArena.trophyReward} 🏆 · +{currentArena.coinReward} 🪙 · +{currentArena.woodReward} 🪵
              </Text>
            </View>
            <Animated.View style={{ transform: [{ scale: battlePulse }] }}>
              <Pressable
                style={({ pressed }) => [styles.battleBtn, pressed && styles.battleBtnPressed]}
                onPress={onStartBattle}
              >
                <LinearGradient
                  colors={['#FFE066', '#FFC10A', '#FFA800']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.battleBtnGrad}
                >
                  <View style={styles.battleShine} />
                  <Text style={styles.battleBtnText}>BATTLE</Text>
                  <Text style={styles.battleBtnSub}>TAP TO FIGHT</Text>
                </LinearGradient>
              </Pressable>
            </Animated.View>
          </View>
        </Animated.View>

{/* ==================== CREW ROSTER MODAL ==================== */}
        <Modal visible={crewModalOpen} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <GameText style={styles.modalTitle}>IRONFORT CREW ROSTER</GameText>
                <TouchableOpacity style={styles.modalClose} onPress={() => setCrewModalOpen(false)}>
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.crewGrid}>
                {CREW_ORDER.map((id) => {
                  const cfg = AMMO_CONFIGS[id];
                  return (
                    <View key={id} style={styles.crewRosterItem}>
                      <Image source={CREW_SPRITES[id]} style={styles.rosterImg} resizeMode="contain" />
                      <Text style={styles.rosterName}>{cfg.name}</Text>
                      <Text style={styles.rosterStat}>⚔️ DMG {cfg.damage}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        </Modal>

        {/* ==================== GAME INFO / SETTINGS MODAL ==================== */}
        {infoModalOpen && (
          <View style={[styles.modalBackdrop, { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 999 }]}>
            <View style={[styles.modalCard, { maxWidth: 460, maxHeight: '90%' }]}>
              <View style={styles.modalHeader}>
                <GameText style={styles.modalTitle}>IRONFORT • SETTINGS</GameText>
                <TouchableOpacity style={styles.modalClose} onPress={() => setInfoModalOpen(false)}>
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={styles.audioSettings}>
                <View style={styles.audioSettingRow}>
                  <View style={styles.audioSettingCopy}>
                    <Text style={styles.audioSettingIcon}>🔊</Text>
                    <View>
                      <GameText style={styles.audioSettingTitle}>SOUND EFFECTS</GameText>
                      <Text style={styles.audioSettingHint}>Battle and menu sounds</Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    accessibilityRole="switch"
                    accessibilityState={{ checked: !sfxMuted }}
                    style={[styles.audioToggle, !sfxMuted ? styles.audioToggleOn : styles.audioToggleOff]}
                    onPress={onToggleSfx}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.audioToggleText}>{sfxMuted ? 'OFF' : 'ON'}</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.audioSettingDivider} />
                <View style={styles.audioSettingRow}>
                  <View style={styles.audioSettingCopy}>
                    <Text style={styles.audioSettingIcon}>🎵</Text>
                    <View>
                      <GameText style={styles.audioSettingTitle}>MUSIC</GameText>
                      <Text style={styles.audioSettingHint}>Home screen background music</Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    accessibilityRole="switch"
                    accessibilityState={{ checked: musicEnabled }}
                    style={[styles.audioToggle, musicEnabled ? styles.audioToggleOn : styles.audioToggleOff]}
                    onPress={onToggleMusic}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.audioToggleText}>{musicEnabled ? 'ON' : 'OFF'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <GameText style={styles.settingsSectionTitle}>HOW TO PLAY</GameText>
              <Text style={styles.infoBody}>
                • Drag anywhere on the battlefield to aim your cannon and release to fire.{"\n"}
                • Tap any crew member inside your castle or on the HUD dock to switch ammo.{"\n"}
                • Use Shield 🛡️ and Hull Cannon 🧨 gadgets at the right moment to win!{"\n"}
                • Upgrade your fortress walls in the Forge using Wood 🪵 earned from battles.
              </Text>
              {onDevAction && (
                <View style={styles.devBox}>
                  <GameText style={styles.devTitle}>🛠️ TESTING CHEATS</GameText>
                  <View style={styles.devGrid}>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('coins')}>
                      <Text style={styles.devBtnText}>+5000 🪙</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('wood')}>
                      <Text style={styles.devBtnText}>+5000 🪵</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('gems')}>
                      <Text style={styles.devBtnText}>+100 💎</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('cards')}>
                      <Text style={styles.devBtnText}>+10 🃏 Cards</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('unlock_all')}>
                      <Text style={styles.devBtnText}>Unlock 6 Heroes</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.devBtn, { borderColor: '#f97316' }]} onPress={() => onDevAction('madmax')}>
                      <Text style={[styles.devBtnText, { color: '#fdba74' }]}>Mad Max 🛻</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.devBtn} onPress={() => onDevAction('trophies_500')}>
                      <Text style={styles.devBtnText}>+500 🏆</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.devBtn, { borderColor: '#ef4444' }]} onPress={() => onDevAction('reset')}>
                      <Text style={[styles.devBtnText, { color: '#fca5a5' }]}>Reset Lv.1</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              </ScrollView>
            </View>
          </View>
        )}
      </View>
    </View>
  );
};

const RAW_STYLES = {
  outerRoot: { flex: 1, backgroundColor: '#020617' },
  bgImage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  bgScrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sideScrimLeft: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '30%' },
  sideScrimRight: { position: 'absolute', top: 0, bottom: 0, right: 0, width: '30%' },
  lightBeam: { position: 'absolute', top: '-12%', height: '92%', borderRadius: 40, opacity: 0.9 },
  beamLeft: { left: '37%', width: 90, backgroundColor: 'rgba(56,189,248,0.05)', transform: [{ rotate: '11deg' }] },
  beamRight: { left: '55%', width: 64, backgroundColor: 'rgba(250,204,21,0.035)', transform: [{ rotate: '-9deg' }] },

  container: { flex: 1, justifyContent: 'space-between', padding: 16 },

  // ================= TOP HUD =================
  topBar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, zIndex: 40 },

  playerCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(7, 19, 36, 0.94)',
    paddingLeft: 7, paddingRight: 12, paddingVertical: 7,
    borderRadius: 16, borderWidth: 2, borderBottomWidth: 4,
    borderColor: '#2A9DCC', borderBottomColor: '#104565',
    shadowColor: '#020617', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.55, shadowRadius: 9,
  },
  playerAvatarFrame: {
    width: 46, height: 46, borderRadius: 11,
    backgroundColor: '#132B47',
    borderWidth: 2, borderColor: '#51C8F2',
    justifyContent: 'center', alignItems: 'center', overflow: 'visible',
  },
  playerAvatarImg: { width: 38, height: 38 },
  playerLevelBadge: {
    position: 'absolute', bottom: -8, left: -8,
    minWidth: 22, height: 22, borderRadius: 11,
    backgroundColor: '#3BD16F', borderWidth: 2.5, borderColor: '#0B1220',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3,
  },
  playerLevelText: { color: '#062D13', fontSize: 10, fontWeight: '900' },
  playerInfo: { minWidth: 92, gap: 2 },
  playerName: { fontSize: 14, letterSpacing: 0.8, color: '#72E3FF' },
  playerRankText: { color: '#BFE3FF', fontSize: 9, fontWeight: '800', letterSpacing: 0.3 },
  playerTrophyPill: {
    flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-start',
    backgroundColor: 'rgba(4,12,26,0.42)',
    borderWidth: 1.5, borderColor: 'rgba(4,12,26,0.55)', borderRadius: 8,
    paddingHorizontal: 6, paddingVertical: 1,
  },
  playerTrophyIcon: { fontSize: 10 },
  playerTrophyVal: { fontSize: 10.5, color: '#FFE79A' },

  topCenter: { flex: 1, alignItems: 'center', alignSelf: 'stretch', gap: 6, paddingHorizontal: 6, minWidth: 0 },
  resRow: { flexDirection: 'row', gap: 6 },
  resPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingLeft: 3, paddingRight: 11, paddingVertical: 3,
    borderRadius: 999, borderWidth: 2.5, borderBottomWidth: 3.5,
    backgroundColor: 'rgba(9, 18, 32, 0.94)', borderColor: '#0B1220', borderBottomColor: '#050A14',
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.4, shadowRadius: 5,
  },
  resPillCoins: { borderColor: '#8A5C00', borderBottomColor: '#4A3100' },
  resPillWood: { borderColor: '#6E3E12', borderBottomColor: '#3D2108' },
  resPillGems: { borderColor: '#116A99', borderBottomColor: '#082F49' },
  resIconDisc: {
    width: 21, height: 21, borderRadius: 11,
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1.5, borderColor: 'rgba(5, 10, 20, 0.85)',
  },
  resDiscCoins: { backgroundColor: '#FFC531' },
  resDiscWood: { backgroundColor: '#C97F3A' },
  resDiscGems: { backgroundColor: '#3FBBF5' },
  resIcon: { fontSize: 11, lineHeight: 14 },
  resVal: { fontSize: 12.5, color: '#FFFFFF', letterSpacing: 0.2 },

  arenaBar: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(7, 19, 36, 0.95)',
    paddingLeft: 7, paddingRight: 9, paddingVertical: 4,
    borderRadius: 17, borderWidth: 2, borderBottomWidth: 4,
    borderColor: '#2879A5', borderBottomColor: '#123C5A',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.48, shadowRadius: 8,
    width: '70%', minWidth: 0,
  },
  roadBadge: {
    position: 'absolute', top: -9, right: -9, zIndex: 15,
    minWidth: 21, height: 21, borderRadius: 11,
    backgroundColor: '#EF3B3B', borderWidth: 2.5, borderColor: '#0B1220',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3,
  },
  roadBadgeText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' },
  arenaHexBox: { width: 50, height: 54, justifyContent: 'center', alignItems: 'center' },
  arenaHexSvg: { position: 'absolute' },
  arenaHexLabel: {
    position: 'absolute', top: 14, left: 0, right: 0,
    fontSize: 6, lineHeight: 7, textAlign: 'center', includeFontPadding: false,
    color: '#FDE047', fontWeight: '900', letterSpacing: 0.1,
  },
  arenaHexNum: { position: 'absolute', top: 23, fontSize: 17 },
  arenaBarBody: { flex: 1, minWidth: 0, gap: 4 },
  arenaBarHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  arenaBarName: {
    color: '#F8FAFC', fontSize: 10, fontWeight: '900', flex: 1, minWidth: 0, letterSpacing: 0.2,
    textShadowColor: '#0B1220', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 2,
  },
  arenaTrophyTag: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 2, flexShrink: 0 },
  arenaTrophyTagIcon: { fontSize: 9 },
  arenaTrophyTagText: { color: '#FFE79A', fontSize: 9.5, fontWeight: '900' },
  arenaTrack: {
    height: 11, borderRadius: 6, backgroundColor: '#050B16',
    borderWidth: 2, borderColor: '#0B1220', overflow: 'hidden',
  },
  arenaFill: { height: '100%', borderRadius: 5 },
  arenaRewardChip: {
    width: 28, height: 28, borderRadius: 9,
    backgroundColor: '#0B1A2E', borderWidth: 2.5, borderColor: '#0B1220',
    justifyContent: 'center', alignItems: 'center',
  },
  arenaClaimChip: {
    width: 58, height: 34, borderRadius: 10, flexShrink: 0,
    backgroundColor: '#073A32', borderColor: '#20C997',
  },
  arenaRewardEmoji: { fontSize: 12 },
  arenaRewardImg: { width: 19, height: 19 },
  arenaRewardClaim: { color: '#7CFFB2', fontSize: 8.5, fontWeight: '900', letterSpacing: 0.3 },

  topRight: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  rankBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(7, 19, 36, 0.94)',
    paddingHorizontal: 9, paddingVertical: 7,
    borderRadius: 12, borderWidth: 2, borderBottomWidth: 4,
    borderColor: '#2879A5', borderBottomColor: '#123C5A',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 6,
  },
  rankBtnIcon: { fontSize: 12 },
  rankBtnLabel: { color: '#DFF1FF', fontSize: 8.5, fontWeight: '900', letterSpacing: 0.4 },
  utilBtnIcon: {
    width: 36, height: 34, borderRadius: 11,
    backgroundColor: 'rgba(7, 19, 36, 0.94)',
    borderWidth: 2, borderBottomWidth: 4, borderColor: '#2879A5', borderBottomColor: '#123C5A',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 6,
  },
  utilIcon: { fontSize: 14 },

  // ================= CENTER STAGE =================
  castleStage: {
    position: 'absolute', left: 0, right: 0, bottom: 58,
    alignItems: 'center', justifyContent: 'flex-end', zIndex: 5,
  },
  castleGlow: {
    position: 'absolute', alignSelf: 'center', bottom: 18,
    width: 250, height: 250, borderRadius: 125,
    backgroundColor: 'rgba(56,189,248,0.12)',
  },
  castleStack: {
    alignItems: 'center',
    marginBottom: 10,
  },
  heroRoofImg: {
    width: 206, height: 85, marginBottom: 0,
    transform: [{ translateX: 2 }], zIndex: 6,
  },
  heroFloorWrap: {
    width: 230, height: 42, marginBottom: -4,
    transform: [{ translateX: 17 }], zIndex: 4,
  },
  heroFloorImg: { width: 230, height: 42 },
  heroHullImg: { width: 220, height: 121, marginTop: -3, zIndex: 2 },

  crewLineup: {
    position: 'absolute', left: 0, right: 0, bottom: 10,
    flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center',
    gap: 6, zIndex: 12,
  },
  heroFootShadow: {
    width: 28, height: 6, borderRadius: 14,
    backgroundColor: 'rgba(2,6,23,0.5)', marginTop: -3,
  },

  // ================= RIGHT RAIL =================
  rightDock: {
    position: 'absolute', right: 12, bottom: 152,
    gap: 10, zIndex: 25,
  },
  sideBtn: {
    width: 74, height: 76,
    backgroundColor: 'rgba(7, 19, 36, 0.94)',
    borderRadius: 16, borderWidth: 2, borderBottomWidth: 4,
    borderColor: '#2A9DCC', borderBottomColor: '#104565',
    justifyContent: 'center', alignItems: 'center', gap: 1,
    shadowColor: '#000', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.45, shadowRadius: 8,
  },
  sideIconWrap: { width: 44, height: 32, justifyContent: 'center', alignItems: 'center' },
  sideCastleIcon: { width: 44, height: 34 },
  sideUnitIcon: { width: 34, height: 32 },
  sideLabel: { fontSize: 9, letterSpacing: 0.4 },
  sideSub: { fontSize: 7, color: '#FFD54A', fontWeight: '900', letterSpacing: 0.3 },
  redBadge: {
    position: 'absolute', top: -8, left: -8, zIndex: 10,
    minWidth: 23, height: 23, borderRadius: 12,
    backgroundColor: '#EF3B3B', borderWidth: 2.5, borderColor: '#0B1220',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4,
  },
  redBadgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' },

  // ================= BOTTOM DOCK =================
  bottomBar: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', zIndex: 30, gap: 10 },
  bottomLeft: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  pressed: { opacity: 0.95, transform: [{ translateY: 3 }] },
  forgeCard: {
    flexDirection: 'row', alignItems: 'center', gap: 9,
    backgroundColor: 'rgba(7, 19, 36, 0.96)',
    paddingHorizontal: 8, paddingVertical: 7,
    borderRadius: 16, borderWidth: 2, borderBottomWidth: 4,
    borderColor: '#2879A5', borderBottomColor: '#123C5A',
    shadowColor: '#000', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.45, shadowRadius: 7,
  },
  forgeIconWrap: {
    width: 38, height: 38, borderRadius: 11,
    backgroundColor: '#122A43',
    borderWidth: 2, borderColor: '#1B5677',
    justifyContent: 'center', alignItems: 'center',
  },
  forgeIcon: { fontSize: 19 },
  forgeBody: { gap: 4, minWidth: 100 },
  forgeHeadRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  forgeTitle: { fontSize: 11.5, letterSpacing: 0.6 },
  forgeLvlChip: {
    backgroundColor: '#FFC531', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 6,
    borderWidth: 1.5, borderColor: '#0B1220',
  },
  forgeLvl: { fontSize: 7.5, color: '#2A1B00', fontWeight: '900' },
  forgeTrack: {
    height: 10, borderRadius: 6, backgroundColor: '#050B16',
    borderWidth: 1.5, borderColor: '#0B1220', overflow: 'hidden',
  },
  forgeFill: { height: '100%', borderRadius: 5, backgroundColor: '#3BD16F' },
  forgeFootRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  forgeCta: { color: '#BFE3FF', fontSize: 8, fontWeight: '900', letterSpacing: 0.4 },
  forgeWood: { color: '#FFD54A', fontSize: 9.5, fontWeight: '900' },

  squareBtn: {
    width: 60, height: 62,
    borderRadius: 15, borderWidth: 3, borderBottomWidth: 5,
    borderColor: '#0B1220',
    justifyContent: 'center', alignItems: 'center', gap: 2,
    shadowColor: '#000', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.45, shadowRadius: 7,
  },
  squareBtnBlue: { backgroundColor: '#2D7FD1', borderBottomColor: '#123F6E' },
  squareBtnGold: { backgroundColor: '#FFC531', borderBottomColor: '#B27A00' },
  squareIcon: { fontSize: 18 },
  squareLabel: { color: '#FFFFFF', fontSize: 8.5, fontWeight: '900', letterSpacing: 0.4, textShadowColor: '#0B1220', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 2 },
  squareLabelDark: { color: '#2A1B00', fontSize: 8.5, fontWeight: '900', letterSpacing: 0.4 },
  miniBadge: {
    position: 'absolute', top: -7, right: -7, zIndex: 10,
    minWidth: 19, height: 19, borderRadius: 10,
    backgroundColor: '#EF3B3B', borderWidth: 2, borderColor: '#0B1220',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3,
  },
  miniBadgeText: { color: '#FFFFFF', fontSize: 8.5, fontWeight: '900' },

  battleDock: { alignItems: 'flex-end', gap: 7 },
  winPill: {
    backgroundColor: 'rgba(7, 19, 36, 0.96)',
    borderWidth: 1.5, borderColor: '#E6AD27', borderRadius: 999,
    paddingHorizontal: 14, paddingVertical: 5,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.35, shadowRadius: 4,
  },
  winText: { color: '#FFE79A', fontSize: 9.5, fontWeight: '900', letterSpacing: 0.25 },
  battleBtn: {
    borderRadius: 20, borderWidth: 3, borderBottomWidth: 6,
    borderColor: '#FFF0A8', overflow: 'hidden',
    shadowColor: '#FFC531', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.75, shadowRadius: 18,
  },
  battleBtnPressed: { opacity: 0.96, transform: [{ translateY: 4 }] },
  battleBtnGrad: {
    paddingHorizontal: 54, paddingVertical: 11,
    justifyContent: 'center', alignItems: 'center',
  },
  battleShine: {
    position: 'absolute', top: 0, left: 0, right: 0, height: '44%',
    backgroundColor: 'rgba(255,255,255,0.38)',
    borderTopLeftRadius: 14, borderTopRightRadius: 14,
  },
  battleBtnText: {
    color: '#2A1B00', fontSize: 27, fontWeight: '900', letterSpacing: 2.5,
    textShadowColor: 'rgba(255,255,255,0.45)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1,
  },
  battleBtnSub: { color: '#5A3B00', fontSize: 7.5, fontWeight: '900', letterSpacing: 1.2, marginTop: -2 },

  // ================= MODALS =================
  modalBackdrop: {
    flex: 1, backgroundColor: 'rgba(2,6,23,0.82)',
    justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  modalCard: {
    width: '100%', maxWidth: 540, backgroundColor: '#0B1A33',
    borderRadius: 18, padding: 18, borderWidth: 2, borderBottomWidth: 5,
    borderColor: '#D6A62E', borderBottomColor: '#6B4E12',
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.5, shadowRadius: 14,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  modalTitle: { color: '#FDE68A', fontSize: 15, letterSpacing: 0.5 },
  modalClose: {
    width: 32, height: 32, borderRadius: 9, backgroundColor: '#1E293B',
    borderWidth: 1, borderColor: '#334155', justifyContent: 'center', alignItems: 'center',
  },
  modalCloseText: { color: '#F8FAFC', fontSize: 14, fontWeight: '900' },
  audioSettings: {
    backgroundColor: 'rgba(5,13,27,0.72)', borderRadius: 12, borderWidth: 1.5,
    borderColor: 'rgba(56,189,248,0.35)', paddingHorizontal: 12, marginBottom: 12,
  },
  audioSettingRow: { minHeight: 55, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  audioSettingCopy: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  audioSettingIcon: { fontSize: 21, width: 28, textAlign: 'center' },
  audioSettingTitle: { color: '#F8FAFC', fontSize: 11, letterSpacing: 0.5 },
  audioSettingHint: { color: '#94A3B8', fontSize: 9.5, fontWeight: '700', marginTop: 2 },
  audioSettingDivider: { height: 1, backgroundColor: 'rgba(148,163,184,0.2)' },
  audioToggle: {
    minWidth: 58, height: 30, justifyContent: 'center', alignItems: 'center',
    borderRadius: 9, borderWidth: 1.5,
  },
  audioToggleOn: { backgroundColor: '#14532D', borderColor: '#4ADE80' },
  audioToggleOff: { backgroundColor: '#334155', borderColor: '#64748B' },
  audioToggleText: { color: '#F8FAFC', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  settingsSectionTitle: { color: '#FACC15', fontSize: 11, marginBottom: 4, letterSpacing: 0.5 },
  crewGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  crewRosterItem: {
    width: '23%', backgroundColor: '#10233D', borderRadius: 12,
    padding: 8, alignItems: 'center', borderWidth: 1.5, borderColor: '#334155',
  },
  rosterImg: { width: 46, height: 50 },
  rosterName: { color: '#F8FAFC', fontSize: 10.5, fontWeight: '800', marginTop: 4, textAlign: 'center' },
  rosterStat: { color: '#94A3B8', fontSize: 9.5, fontWeight: '700', marginTop: 2 },
  infoBody: { color: '#CBD5E1', fontSize: 12.5, lineHeight: 20, fontWeight: '600' },
  devBox: {
    marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(148,163,184,0.25)',
  },
  devTitle: { color: '#FACC15', fontSize: 12, marginBottom: 6 },
  devGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  devBtn: {
    backgroundColor: '#0f172a', borderWidth: 1.5, borderColor: '#38bdf8',
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6,
  },
  devBtnText: { color: '#f8fafc', fontSize: 11, fontWeight: '800' },
} as const;
