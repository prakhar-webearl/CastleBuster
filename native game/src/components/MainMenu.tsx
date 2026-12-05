import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { getArenaForTrophies, getNextMilestone } from '../features/arenas/arenaRules';
import { ALL_HERO_IDS, getHeroUnlockRequirement } from '../features/units/unitsRules';
import { computeCastleStats } from '../features/castle/castleRules';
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
  iron_ball: require('../../assets/sprites/crew_iron_ball.webp'),
  goblin_bomber: require('../../assets/sprites/crew_goblin_bomber.webp'),
  archer: require('../../assets/sprites/crew_archer.webp'),
  wizard: require('../../assets/sprites/crew_wizard.webp'),
  frost_golem: require('../../assets/sprites/crew_frost_golem.webp'),
  pyro_drake: require('../../assets/sprites/crew_pyro_drake.webp'),
};

const BOOT_COLORS: Record<AmmoType, string> = {
  iron_ball: '#64748B',
  goblin_bomber: '#78350F',
  archer: '#166534',
  wizard: '#4C1D95',
  frost_golem: '#0284C7',
  pyro_drake: '#DC2626',
};

const CREW_ORDER: AmmoType[] = ['iron_ball', 'goblin_bomber', 'archer', 'wizard', 'frost_golem', 'pyro_drake'];

interface MainMenuProps {
  trophies: number;
  coins: number;
  wood: number;
  gems?: number;
  playerCastle?: CastleCell[];
  selectedArenaId: string;
  arenaTheme?: ArenaPreset['theme'];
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
  selectedArenaId,
  arenaTheme,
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
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [crewModalOpen, setCrewModalOpen] = useState(false);
  const [infoModalOpen, setInfoModalOpen] = useState(false);

  // Live wider patrol + alternating leg-step cycle for heroes in front of the boat
  const walkPhase = useRef(new Animated.Value(0)).current;
  const stepPhase = useRef(new Animated.Value(0)).current;
  const badgePulse = useRef(new Animated.Value(1)).current;
  const battlePulse = useRef(new Animated.Value(1)).current;
  const hudEntrance = useRef(new Animated.Value(0)).current;
  const prevWalkRef = useRef(0);
  const [facingRight, setFacingRight] = useState(true);

  useEffect(() => {
    Animated.spring(hudEntrance, {
      toValue: 1,
      friction: 7,
      tension: 75,
      useNativeDriver: true,
    }).start();

    const id = walkPhase.addListener(({ value }) => {
      const delta = value - prevWalkRef.current;
      prevWalkRef.current = value;
      if (delta > 0.001) setFacingRight(true);
      else if (delta < -0.001) setFacingRight(false);
    });
    const walkAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(walkPhase, {
          toValue: 1,
          duration: 5200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(walkPhase, {
          toValue: 0,
          duration: 5200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    const stepAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(stepPhase, {
          toValue: 1,
          duration: 185,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(stepPhase, {
          toValue: -1,
          duration: 370,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(stepPhase, {
          toValue: 0,
          duration: 185,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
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
    walkAnim.start();
    stepAnim.start();
    pulseAnim.start();
    battlePulseAnim.start();
    return () => {
      walkPhase.removeListener(id);
      walkAnim.stop();
      stepAnim.stop();
      pulseAnim.stop();
      battlePulseAnim.stop();
    };
  }, [badgePulse, battlePulse, hudEntrance, stepPhase, walkPhase]);

  const topSlideY = hudEntrance.interpolate({ inputRange: [0, 1], outputRange: [-28, 0] });
  const bottomSlideY = hudEntrance.interpolate({ inputRange: [0, 1], outputRange: [28, 0] });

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

  return (
    <View style={styles.outerRoot}>
      <Image
        source={ARENA_BACKGROUNDS[arenaTheme ?? currentArena.theme]}
        style={styles.bgImage}
        resizeMode="cover"
        blurRadius={4}
      />
      <LinearGradient
        colors={['rgba(5, 12, 27, 0.26)', 'rgba(5, 12, 27, 0.02)', 'rgba(5, 12, 27, 0.2)']}
        locations={[0, 0.55, 1]}
        style={styles.bgScrim}
        pointerEvents="none"
      />
      {/* Bottom dirt ground strip matching reference Images 3-5 */}
      <View style={styles.dirtStrip} pointerEvents="none" />

      <View style={styles.container}>
        {/* TOP HUD BAR */}
        <Animated.View style={[styles.topBar, { opacity: hudEntrance, transform: [{ translateY: topSlideY }] }]}>
          {/* Top-Left Player Profile Card */}
          <TouchableOpacity
            style={styles.profileCard}
            onPress={onOpenLeaderboard}
            activeOpacity={0.86}
            accessibilityRole="button"
            accessibilityLabel="Open leaderboard"
          >
            <View style={styles.avatarBox}>
              <Image source={CREW_SPRITES.iron_ball} style={styles.avatarImg} resizeMode="contain" />
            </View>
            <View>
              <GameText style={styles.playerName}>Commander</GameText>
              <View style={styles.rankRow}>
                <Text style={styles.rankText}>IRONFORT • Vanguard</Text>
                <GameText style={styles.trophyInline}>🏆 {trophies}</GameText>
              </View>
            </View>
          </TouchableOpacity>

          {/* Top-Center: Resource Pills + Image-5 Style Floating Arena Progress */}
          <View style={styles.centerTopCol} pointerEvents="box-none">
            <View style={styles.resRow}>
              <View style={styles.resPill}>
                <Text style={styles.resIcon}>🪙</Text>
                <GameText style={styles.resVal}>{coins}</GameText>
              </View>
              <View style={styles.resPill}>
                <Text style={styles.resIcon}>🪵</Text>
                <GameText style={styles.resVal}>{wood}</GameText>
              </View>
              <View style={styles.resPill}>
                <Text style={styles.resIcon}>💎</Text>
                <GameText style={styles.resVal}>{gems}</GameText>
              </View>
            </View>

            {/* Image 5: Floating Arena Hexagon + Striped Yellow Bar + Unlock Speech Card */}
            <TouchableOpacity style={styles.arenaHudWrap} onPress={onOpenRoad} activeOpacity={0.88}>
              {roadBadgeCount > 0 && (
                <Animated.View style={[styles.roadBadge, { transform: [{ scale: badgePulse }] }]}>
                  <Text style={styles.redBadgeText}>{roadBadgeCount}</Text>
                </Animated.View>
              )}

              {/* Left Hexagon/Shield Arena Badge + Info dot (real SVG Hexagon) */}
              <View style={styles.arenaHexWrap}>
                <View style={styles.arenaHexSvgBox}>
                  <Svg width={54} height={58} viewBox="0 0 54 58" style={{ position: 'absolute' }}>
                    <Polygon
                      points="27,2 51,15 51,43 27,56 3,43 3,15"
                      fill="#13243A"
                      stroke="#D6A62E"
                      strokeWidth={3}
                    />
                    <Polygon
                      points="27,5 48,17 48,41 27,53 6,41 6,17"
                      fill="none"
                      stroke="#7DD3FC"
                      strokeWidth={1.2}
                    />
                  </Svg>
                  <GameText
                    style={[
                      styles.arenaHexTop,
                      roadArena.id >= 29 ? { fontSize: 7.5, color: '#FB923C' } : {},
                    ]}
                    numberOfLines={1}
                  >
                    {roadArena.id >= 29 ? 'MAD MAX' : 'ARENA'}
                  </GameText>
                  <GameText style={styles.arenaHexNum}>
                    {roadArena.id >= 29 ? roadArena.id - 28 : roadArena.id}
                  </GameText>
                </View>
                <View style={styles.arenaInfoDot}>
                  <Text style={styles.arenaInfoText}>i</Text>
                </View>
              </View>

              {/* Center Bar with Trophy Tab on Top & Diagonal-Striped Yellow Fill */}
              <View style={styles.barSection}>
                <View style={styles.trophyTab}>
                  <GameText style={styles.progressTrophy}>🏆 {trophies}/{nextMilestone}</GameText>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${progressPct}%` }]}>
                    <Svg width="100%" height="100%" style={{ position: 'absolute' }}>
                      {[0, 22, 44, 66, 88, 110, 132, 154].map((sx) => (
                        <Polygon
                          key={sx}
                          points={`${sx},0 ${sx + 11},0 ${sx + 3},24 ${sx - 8},24`}
                          fill="rgba(255,255,255,0.24)"
                        />
                      ))}
                    </Svg>
                  </View>
                </View>
              </View>

              {/* Right Tilted Dynamic Next-Reward / Unlock Card Bubble */}
              {(() => {
                const nextType = nextRoadMilestone?.type ?? 'chest';
                const nextArenaIdx = Math.max(1, roadArena.id);
                const nextHeroId =
                  ALL_HERO_IDS.find((id) => getHeroUnlockRequirement(id).unlockArena === nextArenaIdx) ??
                  ALL_HERO_IDS[Math.min(ALL_HERO_IDS.length - 1, nextArenaIdx)];
                const isHeroReward = nextType === 'unit_card' || nextType === 'power';
                const rewardEmoji =
                  nextType === 'coins' ? '🪙'
                  : nextType === 'wood' ? '🪵'
                  : nextType === 'gems' ? '💎'
                  : nextType === 'chest' ? '🧰'
                  : '⚡';
                const badgeIcon =
                  nextType === 'coins' ? '🪙'
                  : nextType === 'wood' ? '🪵'
                  : nextType === 'gems' ? '💎'
                  : nextType === 'chest' ? '🎁'
                  : '⚡';
                const footerLabel =
                  roadBadgeCount > 0
                    ? `Claim (${roadBadgeCount})`
                    : nextRoadMilestone?.label || 'Reward';

                return (
                  <View style={styles.unlockBubble}>
                    <View style={styles.unlockBubblePointer} />
                    <View style={[styles.unlockCard, roadBadgeCount > 0 && { borderColor: '#facc15' }]}>
                      <View style={styles.unlockPentagon}>
                        <Text style={styles.unlockPentagonIcon}>{badgeIcon}</Text>
                      </View>
                      <View
                        style={[
                          styles.unlockGreenBg,
                          !isHeroReward && {
                            backgroundColor:
                              nextType === 'coins' ? '#b45309'
                              : nextType === 'wood' ? '#78350f'
                              : nextType === 'gems' ? '#0284c7'
                              : '#7c3aed',
                          },
                        ]}
                      >
                        {isHeroReward ? (
                          <Image source={CREW_SPRITES[nextHeroId]} style={styles.unlockImg} resizeMode="contain" />
                        ) : (
                          <Text style={{ fontSize: 22 }}>{rewardEmoji}</Text>
                        )}
                      </View>
                      <View style={[styles.unlockFooter, roadBadgeCount > 0 && { backgroundColor: '#16a34a' }]}>
                        <Text style={styles.unlockText} numberOfLines={1}>
                          {footerLabel}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })()}
            </TouchableOpacity>
          </View>

          {/* Top-Right 3D Utility Buttons */}
          <View style={styles.topActions}>
            <TouchableOpacity
              style={styles.utilBtn}
              onPress={() => setCrewModalOpen(true)}
              activeOpacity={0.85}
            >
              <Text style={styles.utilIcon}>👥</Text>
              <GameText style={styles.utilLabel}>CREW</GameText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.utilBtn, { paddingHorizontal: 10 }]}
              onPress={() => setInfoModalOpen(true)}
              activeOpacity={0.85}
            >
              <Text style={styles.utilIcon}>⚙️</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* CENTER HERO CASTLE + WALKING HEROES (no black blob) */}
        <View style={styles.castleStage} pointerEvents="none">
          <View style={styles.castleStack}>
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
          </View>

          {/* Heroes patrolling across the lawn between ROAD and BATTLE */}
          <View style={styles.crewLineup}>
            {CREW_ORDER.map((id, idx) => {
              const dir = idx % 2 === 0 ? 1 : -1;
              const tx = walkPhase.interpolate({
                inputRange: [0, 1],
                outputRange: [-85 * dir, 85 * dir],
              });
              const bodyBob = stepPhase.interpolate({
                inputRange: [-1, 0, 1],
                outputRange: [-2.2, 0, -2.2],
              });
              const walkTilt = stepPhase.interpolate({
                inputRange: [-1, 0, 1],
                outputRange: ['-2.5deg', '0deg', '2.5deg'],
              });
              const leftStepY = stepPhase.interpolate({
                inputRange: [-1, 0, 1],
                outputRange: [0, -1, -3.2],
              });
              const rightStepY = stepPhase.interpolate({
                inputRange: [-1, 0, 1],
                outputRange: [-3.2, -1, 0],
              });
              const leftStepRot = stepPhase.interpolate({
                inputRange: [-1, 1],
                outputRange: ['-8deg', '9deg'],
              });
              const rightStepRot = stepPhase.interpolate({
                inputRange: [-1, 1],
                outputRange: ['9deg', '-8deg'],
              });
              const shadowScale = stepPhase.interpolate({
                inputRange: [-1, 0, 1],
                outputRange: [0.88, 1, 0.88],
              });
              const flipX = (dir === 1 ? facingRight : !facingRight) ? 1 : -1;
              return (
                <Animated.View
                  key={id}
                  style={{
                    alignItems: 'center',
                    transform: [{ translateX: tx }, { scaleX: flipX }],
                  }}
                >
                  <View style={styles.heroSpriteRig}>
                    {/* Upper body & head */}
                    <Animated.View
                      style={[
                        styles.heroUpperClip,
                        { transform: [{ translateY: bodyBob }, { rotate: walkTilt }] },
                      ]}
                    >
                      <Image source={CREW_SPRITES[id]} style={styles.lobbyCrewImg} resizeMode="contain" />
                    </Animated.View>
                    {/* Real left & right boots sliced from the actual sprite */}
                    <View style={styles.heroLowerRow}>
                      <Animated.View
                        style={[
                          styles.heroBootHalf,
                          { transform: [{ translateY: leftStepY }, { rotate: leftStepRot }] },
                        ]}
                      >
                        <Image
                          source={CREW_SPRITES[id]}
                          style={[styles.lobbyCrewImg, styles.heroBootImgLeft]}
                          resizeMode="contain"
                        />
                      </Animated.View>
                      <Animated.View
                        style={[
                          styles.heroBootHalf,
                          { transform: [{ translateY: rightStepY }, { rotate: rightStepRot }] },
                        ]}
                      >
                        <Image
                          source={CREW_SPRITES[id]}
                          style={[styles.lobbyCrewImg, styles.heroBootImgRight]}
                          resizeMode="contain"
                        />
                      </Animated.View>
                    </View>
                  </View>
                  <Animated.View
                    style={[
                      styles.heroFootShadow,
                      { transform: [{ scaleX: shadowScale }] },
                    ]}
                  />
                </Animated.View>
              );
            })}
          </View>
        </View>

        {/* RIGHT SIDE 3D DOCK: CARTOON ILLUSTRATED CASTLE & UNITS */}
        <View style={styles.rightDock} pointerEvents="box-none">
          <TouchableOpacity
            style={styles.dockBtn}
            onPress={onOpenBuilder}
            activeOpacity={0.85}
          >
            {castleBadgeCount > 0 && (
              <Animated.View style={[styles.redBadge, { transform: [{ scale: badgePulse }] }]}>
                <Text style={styles.redBadgeText}>{castleBadgeCount}</Text>
              </Animated.View>
            )}
            <Image source={PLAYER_CASTLE_SPRITE} style={styles.dockCastleIcon} resizeMode="contain" />
            <GameText style={styles.dockBtnLabel}>CASTLE</GameText>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.dockBtn}
            onPress={onOpenUnits}
            activeOpacity={0.85}
          >
            {unitsBadgeCount > 0 && (
              <Animated.View style={[styles.redBadge, { transform: [{ scale: badgePulse }] }]}>
                <Text style={styles.redBadgeText}>{unitsBadgeCount}</Text>
              </Animated.View>
            )}
            <Image source={CREW_SPRITES.iron_ball} style={styles.dockUnitIcon} resizeMode="contain" />
            <GameText style={styles.dockBtnLabel}>UNITS</GameText>
          </TouchableOpacity>
        </View>

        {/* BOTTOM BAR: FORGE + SHOP + QUESTS + DAILY CHESTS + BATTLE (Images 3-5) */}
        <View style={styles.bottomBar}>
          <View style={styles.bottomLeftGroup}>
            <Pressable
              style={({ pressed }) => [
                styles.forgeWrap,
                pressed && { opacity: 0.92, transform: [{ translateY: 2 }] },
              ]}
              onPress={onOpenBuilder}
            >
              <View style={styles.forgePreviewBubble}>
                <View style={styles.newStarBadge}>
                  <Text style={styles.newStarText}>NEW</Text>
                </View>
                <Image
                  source={HULL_SPRITES[playerCastle.find((c) => c.row === 0)?.material ?? 'wood']}
                  style={styles.forgePreviewImg}
                  resizeMode="contain"
                />
              </View>

              <LinearGradient
                colors={['#26364B', '#172235', '#111827']}
                style={styles.forgeCard}
              >
                <View style={styles.forgeHeaderRow}>
                  <View style={styles.forgeAnvilBox}>
                    <Text style={styles.forgeIcon}>⚒️</Text>
                  </View>
                  <GameText style={styles.forgeTitle}>FORGE</GameText>
                  <View style={styles.forgeLevelBadge}>
                    <GameText style={styles.forgeLvl}>LVL {castleStats.level}</GameText>
                  </View>
                </View>

                <View style={styles.forgeBarRow}>
                  <View style={styles.forgeCountBadge}>
                    <GameText style={styles.forgeCountText}>{castleStats.builtCount}</GameText>
                  </View>
                  <View style={styles.forgeTrack}>
                    <LinearGradient
                      colors={['#38BDF8', '#0EA5E9', '#0369A1']}
                      style={[styles.forgeFill, { width: `${Math.round((castleStats.builtCount / 3) * 100)}%` }]}
                    />
                    <GameText style={styles.forgeBarText}>{castleStats.builtCount}/3</GameText>
                  </View>
                  <View style={styles.forgeWoodBag}>
                    <Text style={{ fontSize: 12 }}>🪵</Text>
                    <GameText style={styles.forgeWoodText}>{wood}</GameText>
                  </View>
                </View>
              </LinearGradient>
            </Pressable>

            {/* Locked SHOP & ROAD buttons matching Image 2 */}
            <View style={[styles.miniNavBtn, styles.miniShopBtn]}>
              <Svg width={22} height={26} viewBox="0 0 24 28">
                <Path
                  d="M7 12V8.5C7 5.46 9.24 3 12 3C14.76 3 17 5.46 17 8.5V12"
                  stroke="#FFFFFF"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                  fill="none"
                />
                <Rect x={3} y={11} width={18} height={14} rx={4} fill="#F8FAFC" stroke="#09090B" strokeWidth={1.5} />
                <Circle cx={12} cy={17} r={2.2} fill="#101A30" />
              </Svg>
              <GameText style={styles.miniNavText}>SHOP</GameText>
            </View>

            <TouchableOpacity style={styles.miniNavBtn} onPress={onOpenRoad} activeOpacity={0.85}>
              {roadBadgeCount > 0 && (
                <View style={styles.questAlertDot}>
                  <Text style={styles.questAlertText}>!</Text>
                </View>
              )}
              <Text style={styles.miniQuestIcon}>📋</Text>
              <GameText style={styles.miniNavText}>ROAD</GameText>
            </TouchableOpacity>
          </View>

          <View style={styles.battleDock}>
            {/* Purple DAILY CHESTS / WIN REWARDS strip with pointer */}
            <View style={styles.rewardStrip}>
              <GameText style={styles.rewardStripTitle}>WIN REWARDS</GameText>
              <GameText style={styles.rewardStripVal}>
                +{currentArena.trophyReward} 🏆   +{currentArena.coinReward} 🪙   +{currentArena.woodReward} 🪵
              </GameText>
              <View style={styles.rewardPointer} />
            </View>

            <Animated.View style={{ transform: [{ scale: battlePulse }] }}>
              <Pressable
                style={({ pressed }) => [
                  styles.battleBtn,
                  pressed && { opacity: 0.92, transform: [{ translateY: 3 }] },
                ]}
                onPress={onStartBattle}
              >
                <LinearGradient
                  colors={['#FEF08A', '#FACC15', '#CA8A04']}
                  style={styles.battleBtnGrad}
                >
                  <GameText style={styles.battleBtnText}>BATTLE</GameText>
                </LinearGradient>
              </Pressable>
            </Animated.View>
          </View>
        </View>

        {/* CREW ROSTER MODAL */}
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

        {/* GAME INFO / SETTINGS MODAL */}
        <Modal visible={infoModalOpen} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <View style={[styles.modalCard, { maxWidth: 420 }]}>
              <View style={styles.modalHeader}>
                <GameText style={styles.modalTitle}>IRONFORT • HOW TO PLAY</GameText>
                <TouchableOpacity style={styles.modalClose} onPress={() => setInfoModalOpen(false)}>
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>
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
            </View>
          </View>
        </Modal>
      </View>
    </View>
  );
};

const RAW_STYLES = {
  outerRoot: { flex: 1, backgroundColor: '#020617' },
  bgImage: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: '100%', height: '100%' },
  bgScrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  dirtStrip: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: 18,
    backgroundColor: '#3F2B1D',
    borderTopWidth: 2.5,
    borderTopColor: '#D6A62E',
  },
  devBox: {
    marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(148,163,184,0.25)',
  },
  devTitle: { color: '#facc15', fontSize: 12, marginBottom: 6 },
  devGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  devBtn: {
    backgroundColor: '#0f172a', borderWidth: 1.5, borderColor: '#38bdf8',
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6,
  },
  devBtnText: { color: '#f8fafc', fontSize: 11, fontWeight: '800' },
  container: { flex: 1, justifyContent: 'space-between', padding: 14 },

  // TOP HUD
  topBar: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', zIndex: 20 },
  profileCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(9, 23, 42, 0.96)',
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 12, borderWidth: 1.5, borderBottomWidth: 3.5, borderColor: '#D6A62E',
    shadowColor: '#38BDF8', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.26, shadowRadius: 7,
  },
  avatarBox: {
    width: 42, height: 42, borderRadius: 10, backgroundColor: '#1D4ED8',
    borderWidth: 2, borderColor: '#38BDF8', justifyContent: 'center', alignItems: 'center',
  },
  avatarImg: { width: 36, height: 36 },
  playerName: { fontSize: 16 },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 1 },
  rankText: { color: '#93C5FD', fontSize: 12, fontWeight: '800' },
  trophyInline: { color: '#FACC15', fontSize: 13 },

  centerTopCol: { alignItems: 'center', gap: 6 },
  resRow: { flexDirection: 'row', gap: 8 },
  resPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(8, 20, 36, 0.96)',
    paddingHorizontal: 14, paddingVertical: 5,
    borderRadius: 12, borderWidth: 1.5, borderBottomWidth: 3.5, borderColor: '#B9872E',
    shadowColor: '#FACC15', shadowOpacity: 0.2, shadowRadius: 5,
  },
  resIcon: { fontSize: 15 },
  resVal: { fontSize: 15 },

  // Image 5 Floating Arena Bar
  arenaHudWrap: {
    flexDirection: 'row', alignItems: 'center', marginTop: 2,
  },
  roadBadge: {
    position: 'absolute', top: -7, left: -7, zIndex: 15,
    minWidth: 20, height: 20, borderRadius: 10,
    backgroundColor: '#EF4444', borderWidth: 2, borderColor: '#FFFFFF',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4,
  },
  arenaHexWrap: { zIndex: 5, marginRight: -6 },
  arenaHexSvgBox: {
    width: 54, height: 58,
    justifyContent: 'center', alignItems: 'center',
  },
  arenaHexTop: { color: '#F8FAFC', fontSize: 9.5, letterSpacing: 0.5 },
  arenaHexNum: { fontSize: 23, color: '#FFFFFF', marginTop: -2 },
  arenaInfoDot: {
    position: 'absolute', bottom: -3, left: -3,
    width: 17, height: 17, borderRadius: 9,
    backgroundColor: '#10233D', borderWidth: 1.5, borderColor: '#FACC15',
    justifyContent: 'center', alignItems: 'center',
  },
  arenaInfoText: { color: '#FDE68A', fontSize: 9.5, fontWeight: '900' },

  barSection: { alignItems: 'center', zIndex: 2 },
  trophyTab: {
    backgroundColor: '#10233D', paddingHorizontal: 12, paddingVertical: 2,
    borderTopLeftRadius: 8, borderTopRightRadius: 8,
    borderWidth: 1.5, borderBottomWidth: 0, borderColor: '#D6A62E',
    marginBottom: -2,
  },
  progressTrophy: { color: '#FFFFFF', fontSize: 13 },
  progressTrack: {
    width: 156, height: 22, borderTopRightRadius: 8, borderBottomRightRadius: 8,
    backgroundColor: '#091727', borderWidth: 2, borderBottomWidth: 4, borderColor: '#D6A62E',
    overflow: 'hidden',
    shadowColor: '#FACC15', shadowOpacity: 0.22, shadowRadius: 5,
  },
  progressFill: { height: '100%', backgroundColor: '#FACC15' },
  progressHighlight: { height: 6, backgroundColor: '#FEF08A', opacity: 0.7 },

  unlockBubble: { marginLeft: 8, alignItems: 'center', justifyContent: 'center' },
  unlockBubblePointer: {
    position: 'absolute', left: -6, width: 10, height: 10,
    backgroundColor: '#14283E', borderLeftWidth: 1.5, borderBottomWidth: 1.5, borderColor: '#D6A62E',
    transform: [{ rotate: '45deg' }],
  },
  unlockCard: {
    width: 44, height: 54, borderRadius: 8, backgroundColor: '#12243A',
    borderWidth: 2, borderColor: '#D6A62E', overflow: 'visible', alignItems: 'center',
    transform: [{ rotate: '4deg' }],
    shadowColor: '#FACC15', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.3, shadowRadius: 6,
  },
  unlockPentagon: {
    position: 'absolute', top: -6, right: -6, zIndex: 10,
    width: 18, height: 18, borderRadius: 5,
    backgroundColor: '#D6A62E', borderWidth: 1.5, borderColor: '#FFF0AE',
    justifyContent: 'center', alignItems: 'center',
  },
  unlockPentagonIcon: { fontSize: 9, color: '#10233D' },
  unlockGreenBg: {
    width: '100%', height: 36, backgroundColor: '#145A3D',
    borderTopLeftRadius: 5, borderTopRightRadius: 5,
    justifyContent: 'center', alignItems: 'center',
  },
  unlockImg: { width: 30, height: 30 },
  unlockFooter: {
    width: '100%', height: 14, backgroundColor: '#091727',
    borderBottomLeftRadius: 5, borderBottomRightRadius: 5,
    justifyContent: 'center', alignItems: 'center',
  },
  unlockText: { color: '#FFFFFF', fontSize: 7.5, fontWeight: '900' },

  topActions: { flexDirection: 'row', gap: 8 },
  utilBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    backgroundColor: 'rgba(10, 28, 49, 0.96)',
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 11, borderWidth: 1.5, borderBottomWidth: 3.5, borderColor: '#55A9D1',
    shadowColor: '#38BDF8', shadowOpacity: 0.2, shadowRadius: 5,
  },
  utilIcon: { fontSize: 15 },
  utilLabel: { fontSize: 12.5 },

  // CENTER HERO CASTLE + LARGER WALKING HEROES
  castleStage: {
    position: 'absolute', left: 0, right: 0, bottom: 26,
    alignItems: 'center', justifyContent: 'flex-end',
  },
  castleShadow: {
    position: 'absolute', bottom: 4,
    width: 260, height: 24, borderRadius: 130,
    backgroundColor: 'rgba(2, 6, 23, 0.42)',
  },
  castleStack: {
    alignItems: 'center',
    transform: [{ scale: 1.04 }],
    marginBottom: 12,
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

  crewLineup: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: -30, zIndex: 12 },
  heroSpriteRig: { width: 46, height: 50, alignItems: 'center', zIndex: 2 },
  heroUpperClip: { width: 46, height: 39, overflow: 'hidden', zIndex: 2 },
  heroLowerRow: { flexDirection: 'row', width: 46, height: 11, marginTop: -1, zIndex: 1 },
  heroBootHalf: { width: 23, height: 11, overflow: 'hidden' },
  lobbyCrewImg: { width: 46, height: 50 },
  heroBootImgLeft: { marginTop: -39, marginLeft: 0 },
  heroBootImgRight: { marginTop: -39, marginLeft: -23 },
  heroFootShadow: {
    width: 28, height: 6, borderRadius: 14,
    backgroundColor: 'rgba(2, 6, 23, 0.45)', marginTop: -3,
  },

  // RIGHT 3D DOCK (Image 4 cartoon icons)
  rightDock: {
    position: 'absolute', right: 14, top: '30%',
    gap: 12, zIndex: 20,
  },
  dockBtn: {
    width: 78, height: 68,
    backgroundColor: '#10233D',
    borderRadius: 14, borderWidth: 2, borderBottomWidth: 5, borderColor: '#D6A62E',
    justifyContent: 'center', alignItems: 'center',
    shadowColor: '#38BDF8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.28, shadowRadius: 7,
  },
  dockCastleIcon: { width: 42, height: 40, marginTop: -2 },
  dockUnitIcon: { width: 38, height: 36, marginTop: -2 },
  dockBtnLabel: { fontSize: 11.5, marginTop: 1 },
  redBadge: {
    position: 'absolute', top: -7, left: -7, zIndex: 10,
    minWidth: 22, height: 22, borderRadius: 11,
    backgroundColor: '#EF4444', borderWidth: 2, borderColor: '#FFFFFF',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4,
  },
  redBadgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' },

  // BOTTOM BAR: Image 3 FORGE + BATTLE
  bottomBar: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', zIndex: 20 },
  bottomLeftGroup: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  miniNavBtn: {
    width: 72, height: 58,
    backgroundColor: '#10233D',
    borderRadius: 12, borderWidth: 2, borderBottomWidth: 5, borderColor: '#5A8EAC',
    justifyContent: 'center', alignItems: 'center', gap: 2,
  },
  miniShopBtn: { backgroundColor: '#3A3427', borderColor: '#8E7842', opacity: 0.88 },
  miniLockIcon: { fontSize: 18 },
  miniQuestIcon: { fontSize: 18 },
  miniNavText: { fontSize: 11.5 },
  questAlertDot: {
    position: 'absolute', top: -6, right: -6,
    width: 18, height: 18, borderRadius: 5,
    backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#09090B',
    justifyContent: 'center', alignItems: 'center',
  },
  questAlertText: { color: '#EF4444', fontSize: 11, fontWeight: '900' },
  rewardPointer: {
    position: 'absolute', bottom: -7,
    width: 12, height: 12, backgroundColor: '#172840',
    borderRightWidth: 2, borderBottomWidth: 2, borderColor: '#D6A62E',
    transform: [{ rotate: '45deg' }],
  },
  forgeWrap: { alignItems: 'flex-start' },
  forgePreviewBubble: {
    marginLeft: 42, marginBottom: -6, zIndex: 12,
    backgroundColor: '#10233D', borderRadius: 9, padding: 4,
    borderWidth: 2, borderColor: '#FACC15',
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.45, shadowRadius: 5,
  },
  newStarBadge: {
    position: 'absolute', top: -8, left: -12, zIndex: 14,
    backgroundColor: '#FACC15', paddingHorizontal: 5, paddingVertical: 1,
    borderRadius: 6, borderWidth: 1.5, borderColor: '#09090B',
  },
  newStarText: { color: '#09090B', fontSize: 7.5, fontWeight: '900' },
  forgePreviewImg: { width: 56, height: 28 },
  forgeCard: {
    width: 215,
    backgroundColor: 'transparent',
    paddingHorizontal: 10, paddingVertical: 8,
    borderRadius: 14, borderWidth: 1.5, borderBottomWidth: 4, borderColor: '#64748B', borderBottomColor: '#09090B',
    gap: 6,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.45, shadowRadius: 6,
  },
  forgeHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  forgeAnvilBox: {
    width: 32, height: 28, borderRadius: 8, backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderWidth: 1.5, borderColor: '#64748B', justifyContent: 'center', alignItems: 'center',
  },
  forgeIcon: { fontSize: 16 },
  forgeTitle: { fontSize: 14, flex: 1 },
  forgeLevelBadge: {
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingHorizontal: 7, paddingVertical: 3,
    borderRadius: 7, borderWidth: 1, borderColor: '#475569',
  },
  forgeLvl: { fontSize: 10.5, color: '#E2E8F0' },
  forgeBarRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  forgeCountBadge: {
    width: 24, height: 22, borderRadius: 6, backgroundColor: '#FACC15',
    borderWidth: 1.5, borderColor: '#FEF08A', justifyContent: 'center', alignItems: 'center',
  },
  forgeCountText: { fontSize: 11, color: '#0F172A' },
  forgeTrack: {
    flex: 1, height: 20, borderRadius: 7, backgroundColor: '#09090B',
    borderWidth: 2, borderColor: '#09090B', overflow: 'hidden',
    justifyContent: 'center', alignItems: 'center',
  },
  forgeFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  forgeBarText: { fontSize: 10.5 },
  forgeWoodBag: {
    flexDirection: 'row', alignItems: 'center', gap: 2,
    backgroundColor: '#53320F', paddingHorizontal: 6, paddingVertical: 2,
    borderRadius: 7, borderWidth: 1.5, borderColor: '#A16207',
  },
  forgeWoodText: { fontSize: 10.5, color: '#FFFFFF' },

  battleDock: { alignItems: 'flex-end', gap: 6 },
  rewardStrip: {
    backgroundColor: '#172840',
    paddingHorizontal: 14, paddingVertical: 5,
    borderRadius: 11, borderWidth: 1.5, borderBottomWidth: 3.5, borderColor: '#D6A62E',
    alignItems: 'center',
    shadowColor: '#FACC15', shadowOpacity: 0.2, shadowRadius: 6,
  },
  rewardStripTitle: { color: '#FACC15', fontSize: 8.5 },
  rewardStripVal: { fontSize: 11.5, marginTop: 1 },
  battleBtn: {
    borderRadius: 15, borderWidth: 2.5, borderBottomWidth: 6, borderColor: '#D6A62E',
    overflow: 'hidden',
    shadowColor: '#FACC15', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.42, shadowRadius: 10,
  },
  battleBtnGrad: {
    paddingHorizontal: 56, paddingVertical: 14,
    justifyContent: 'center', alignItems: 'center',
  },
  battleBtnText: { color: '#FFFFFF', fontSize: 26, letterSpacing: 1.8 },

  // MODALS
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(2, 6, 23, 0.78)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCard: {
    width: '100%', maxWidth: 520, backgroundColor: '#0F172A',
    borderRadius: 18, padding: 18, borderWidth: 3, borderColor: '#38BDF8',
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  modalTitle: { color: '#38BDF8', fontSize: 15 },
  modalClose: { width: 32, height: 32, borderRadius: 9, backgroundColor: '#1E293B', justifyContent: 'center', alignItems: 'center' },
  modalCloseText: { color: '#F8FAFC', fontSize: 14, fontWeight: '900' },
  crewGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  crewRosterItem: {
    width: '23%', backgroundColor: '#1E293B', borderRadius: 12,
    padding: 8, alignItems: 'center', borderWidth: 1.5, borderColor: '#334155',
  },
  rosterImg: { width: 46, height: 50 },
  rosterName: { color: '#F8FAFC', fontSize: 10.5, fontWeight: '800', marginTop: 4, textAlign: 'center' },
  rosterStat: { color: '#94A3B8', fontSize: 9.5, fontWeight: '700', marginTop: 2 },
  infoBody: { color: '#CBD5E1', fontSize: 12.5, lineHeight: 20, fontWeight: '600' },
} as const;
