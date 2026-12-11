import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
import { LinearGradient } from 'expo-linear-gradient';
import { AMMO_CONFIGS } from '../game/castleLayouts';
import { AmmoType, TurnOwner } from '../types/game';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { NATIVE_DRIVER } from '../utils/animation';
import { ResIcon } from './MenuIcons';
import { GameText } from './GameText';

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
  crome_prophet: require('../../assets/heroes/madmax/crew_crome_prophet.png'),
  dune_stalker: require('../../assets/heroes/madmax/crew_dune_stalker.png'),
  water_keeper: require('../../assets/heroes/madmax/crew_water_keeper.png'),
  magnet_scavenger: require('../../assets/heroes/madmax/crew_magnet_scavenger.png'),
  wardrum_bruiser: require('../../assets/heroes/madmax/crew_wardrum_bruiser.png'),
};

interface MatchResultModalProps {
  winner: TurnOwner;
  mvpAmmo?: AmmoType;
  trophyReward: number;
  coinReward: number;
  woodReward: number;
  blocksDestroyed: number;
  turns: number;
  onDoubleRewards: () => void;
  onRematch: () => void;
  onMenu: () => void;
  /** Defeat only: pay gems to keep the trophies you would lose. */
  keepTrophiesGems?: number;
  canAffordKeep?: boolean;
  onKeepTrophies?: () => void;
}

const CHECKER_ROWS = 7;
const CHECKER_COLS = 6;

export const MatchResultModal: React.FC<MatchResultModalProps> = ({
  winner,
  mvpAmmo = 'iron_ball',
  trophyReward,
  coinReward,
  woodReward,
  blocksDestroyed,
  turns,
  onDoubleRewards,
  onRematch,
  onMenu,
  keepTrophiesGems,
  canAffordKeep = false,
  onKeepTrophies,
}) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);

  const isVictory = winner === 'player';
  const [doubled, setDoubled] = useState(false);
  const [kept, setKept] = useState(false);
  // Short phone screens: shrink the whole result column so title, rewards and every
  // button fit inside the panel instead of being cut off at the top/bottom.
  const [panelH, setPanelH] = useState(0);
  const [contentH, setContentH] = useState(0);
  const fitScale = panelH > 0 && contentH > 0 ? Math.min(1, (panelH - 8) / contentH) : 1;
  const mvpCfg = AMMO_CONFIGS[mvpAmmo] || AMMO_CONFIGS.iron_ball;

  // 3D & Spring Entrance Animations
  const panelSlide = useRef(new Animated.Value(240)).current;
  const panelTilt = useRef(new Animated.Value(1)).current;
  const mvpSlide = useRef(new Animated.Value(120)).current;
  const titlePop = useRef(new Animated.Value(0.4)).current;
  const rewardsPop = useRef(new Animated.Value(0.6)).current;
  const btnPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(panelSlide, {
        toValue: 0,
        friction: 7,
        tension: 75,
        useNativeDriver: NATIVE_DRIVER,
      }),
      Animated.timing(panelTilt, {
        toValue: 0,
        duration: 420,
        useNativeDriver: NATIVE_DRIVER,
      }),
      Animated.spring(mvpSlide, {
        toValue: 0,
        friction: 6.5,
        tension: 85,
        useNativeDriver: NATIVE_DRIVER,
      }),
      Animated.sequence([
        Animated.delay(110),
        Animated.spring(titlePop, {
          toValue: 1,
          friction: 4.5,
          tension: 130,
          useNativeDriver: NATIVE_DRIVER,
        }),
      ]),
      Animated.sequence([
        Animated.delay(220),
        Animated.spring(rewardsPop, {
          toValue: 1,
          friction: 5.5,
          tension: 110,
          useNativeDriver: NATIVE_DRIVER,
        }),
      ]),
    ]).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(btnPulse, { toValue: 1.04, duration: 750, useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(btnPulse, { toValue: 1, duration: 750, useNativeDriver: NATIVE_DRIVER }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [btnPulse, mvpSlide, panelSlide, panelTilt, rewardsPop, titlePop]);

  const rotateYDeg = panelTilt.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '-18deg'],
  });

  const shownTrophies = isVictory ? `+${trophyReward}` : kept ? '0' : `${trophyReward}`;
  const baseCoins = isVictory ? coinReward : 15;
  const baseWood = isVictory ? woodReward : 5;
  const shownCoins = doubled ? baseCoins * 2 : baseCoins;
  const shownWood = doubled ? baseWood * 2 : baseWood;

  const handleDouble = () => {
    if (doubled) return;
    setDoubled(true);
    onDoubleRewards();
  };

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {/* Left 48% stays transparent at top so live celebrating/smoking castle is visible */}
      <View style={styles.leftPreview} pointerEvents="none">
        {isVictory && (
          <Animated.View
            style={[
              styles.mvpPanel,
              {
                transform: [
                  { perspective: 800 },
                  { translateY: mvpSlide },
                ],
              },
            ]}
          >
            <LinearGradient colors={['#2F6A80', '#173848']} style={styles.fillAbs} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} />
            <View style={styles.mvpBannerEdge} />
            <View style={styles.mvpHeaderRow}>
              <GameText style={styles.mvpWord}>MVP</GameText>
              <GameText style={styles.mvpUnitName}>{mvpCfg.name}</GameText>
            </View>
            <View style={styles.mvpBodyRow}>
              <View style={styles.mvpAvatarWrap}>
                <View style={styles.mvpAvatarShadow} />
                <Image source={CREW_PORTRAITS[mvpAmmo]} style={styles.mvpAvatar} resizeMode="contain" />
              </View>
              <View style={styles.mvpStatsCol}>
                <View style={styles.mvpStatPill}>
                  <GameText style={styles.mvpStatLabel}>Castle{'\n'}damage:</GameText>
                  <GameText style={styles.mvpStatValue}>{Math.min(100, Math.max(35, blocksDestroyed * 14))}%</GameText>
                </View>
                <View style={styles.mvpStatPill}>
                  <GameText style={styles.mvpStatLabel}>Blocks{'\n'}smashed:</GameText>
                  <GameText style={styles.mvpStatValue}>{blocksDestroyed}</GameText>
                </View>
              </View>
            </View>
          </Animated.View>
        )}
      </View>

      {/* Right Slanted 3D Result Panel */}
      <Animated.View
        style={[
          styles.rightPanelWrap,
          {
            transform: [
              { perspective: 900 },
              { translateX: panelSlide },
              { rotateY: rotateYDeg },
            ],
          },
        ]}
      >
        {/* Slanted Black Divider Edge */}
        <View style={styles.slantedEdge} pointerEvents="none" />

        <View
          style={[styles.rightPanel, isVictory ? styles.winBg : styles.loseBg]}
          onLayout={(e) => setPanelH(e.nativeEvent.layout.height)}
        >
          <LinearGradient
            colors={isVictory ? ['#2F6A80', '#1D4A5C', '#173848'] : ['#9A3324', '#5E1C14', '#2E0E0A']}
            style={styles.fillAbs}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.3, y: 1 }}
          />
          <View style={[styles.topStripe, { backgroundColor: isVictory ? '#FFC21A' : '#E07A2E' }]} pointerEvents="none" />
          {/* Subtle Checkered Background Pattern */}
          <View style={styles.checkerOverlay} pointerEvents="none">
            {Array.from({ length: CHECKER_ROWS }).map((_, r) => (
              <View key={r} style={styles.checkerRow}>
                {Array.from({ length: CHECKER_COLS }).map((__, c) => (
                  <View
                    key={c}
                    style={[
                      styles.checkerTile,
                      (r + c) % 2 === 0 &&
                        (isVictory ? styles.checkerWinAlt : styles.checkerLoseAlt),
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>

          {isVictory && <View style={styles.winGlow} pointerEvents="none" />}
          {isVictory && <View style={styles.winGlowCore} pointerEvents="none" />}

          <View
            style={[styles.fitCol, { transform: [{ scale: fitScale }] }]}
            onLayout={(e) => setContentH(e.nativeEvent.layout.height)}
          >
          {/* Header Banner: Tilted Black BATTLE Ribbon + FAILED / SUCCESSFUL */}
          <Animated.View style={[styles.titleWrap, { transform: [{ scale: titlePop }] }]}>
            <View style={styles.battleBanner} />
            <GameText style={[styles.battleWord, { color: isVictory ? '#FFC21A' : '#FF6B4A' }]}>BATTLE</GameText>
            <GameText style={styles.statusWord}>{isVictory ? 'SUCCESSFUL' : 'FAILED'}</GameText>
          </Animated.View>

          <View style={styles.statsRow}>
            <View style={styles.statChip}>
              <Text style={styles.statChipLabel}>ROUNDS</Text>
              <GameText style={styles.statChipVal}>{turns}</GameText>
            </View>
            <View style={styles.statChip}>
              <Text style={styles.statChipLabel}>BLOCKS</Text>
              <GameText style={styles.statChipVal}>{blocksDestroyed}</GameText>
            </View>
          </View>

          {/* REWARDS Box */}
          <Animated.View style={[styles.rewardsCard, { transform: [{ scale: rewardsPop }] }]}>
            <View style={styles.rewardsHeader}>
              <GameText style={styles.rewardsHeaderText}>REWARDS:</GameText>
            </View>
            <View style={styles.rewardsRow}>
              {([
                ['trophy', shownTrophies, !isVictory],
                ['coin', `+${shownCoins}`, false],
                ['wood', `+${shownWood}`, false],
              ] as const).map(([icon, val, bad]) => (
                <View key={icon} style={styles.rewardSlot}>
                  <LinearGradient colors={['#2B5F73', '#143644']} style={styles.fillAbs} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} />
                  <View style={styles.rewardShine} pointerEvents="none" />
                  <View style={styles.rewardIconBox}>
                    <ResIcon name={icon} size={s(40)} />
                  </View>
                  <View style={[styles.rewardValStrip, bad ? styles.rewardValStripBad : null]}>
                    <GameText style={bad ? [styles.rewardVal, styles.lossTrophyText] : styles.rewardVal}>{val}</GameText>
                  </View>
                </View>
              ))}
            </View>
          </Animated.View>

          {/* Action Buttons */}
          <View style={styles.actionsCol}>
            <Animated.View style={{ transform: [{ scale: doubled ? 1 : btnPulse }] }}>
              <TouchableOpacity
                style={[styles.doubleBtn, doubled && styles.doubleDoneBtn]}
                onPress={handleDouble}
                disabled={doubled}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={doubled ? ['#4ADE80', '#22A34A', '#167A36'] : ['#4E9BB5', '#2F6A80', '#1E4B5D']}
                  style={styles.fillAbs}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                />
                <View style={styles.doubleHighlight} pointerEvents="none" />
                <View style={styles.doubleRow}>
                  <View style={styles.clapBox}>
                    <Text style={styles.clapIcon}>{doubled ? '✨' : '🎬'}</Text>
                  </View>
                  <GameText style={styles.doubleBtnText}>{doubled ? 'Rewards\nDoubled!' : 'Double\nrewards'}</GameText>
                </View>
              </TouchableOpacity>
            </Animated.View>

            {!isVictory && trophyReward < 0 && keepTrophiesGems !== undefined && onKeepTrophies && (
              <TouchableOpacity
                style={[styles.keepBtn, (kept || !canAffordKeep) && { opacity: kept ? 1 : 0.55 }]}
                disabled={kept || !canAffordKeep}
                activeOpacity={0.85}
                onPress={() => { setKept(true); onKeepTrophies(); }}
              >
                <LinearGradient colors={kept ? ['#4ADE80', '#16A34A'] : ['#A855F7', '#6D28D9']} style={styles.fillAbs} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} />
                <View style={styles.btnShine} pointerEvents="none" />
                <GameText style={styles.keepText}>
                  {kept ? '🏆 TROPHIES KEPT!' : `🏆 KEEP TROPHIES  💎${keepTrophiesGems}`}
                </GameText>
              </TouchableOpacity>
            )}

            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.rematchBtn} onPress={onRematch} activeOpacity={0.85}>
                <LinearGradient colors={['#E07A2E', '#9A3D12']} style={styles.fillAbs} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} />
                <View style={styles.btnShine} pointerEvents="none" />
                <GameText style={styles.rematchText}>REMATCH</GameText>
              </TouchableOpacity>
              <TouchableOpacity sound="back" style={styles.continueBtn} onPress={onMenu} activeOpacity={0.85}>
                <LinearGradient colors={['#FFD84A', '#FFC21A', '#E09A00']} style={styles.fillAbs} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} />
                <View style={styles.btnShine} pointerEvents="none" />
                <GameText style={styles.continueText}>CONTINUE</GameText>
              </TouchableOpacity>
            </View>
          </View>
          </View>
        </View>
      </Animated.View>
    </View>
  );
};

const RAW_STYLES = {
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    zIndex: 50,
    overflow: 'hidden',
  },
  leftPreview: {
    flex: 0.92,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  fillAbs: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  topStripe: { position: 'absolute', top: 0, left: 0, right: 0, height: 5, zIndex: 2 },
  mvpPanel: {
    backgroundColor: '#173848',
    borderTopWidth: 4,
    borderTopColor: '#E07A2E',
    paddingTop: 6,
    paddingBottom: 12,
    paddingLeft: 10,
    paddingRight: 40,
  },
  mvpBannerEdge: {
    position: 'absolute',
    top: -22,
    left: -10,
    right: -10,
    height: 40,
    backgroundColor: '#2F6A80',
    borderTopWidth: 4,
    borderColor: '#E07A2E',
    transform: [{ rotate: '-3deg' }],
  },
  mvpHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    marginTop: -26,
    marginBottom: 4,
    marginLeft: 92,
  },
  mvpWord: {
    color: '#ffffff',
    fontSize: 40,
    lineHeight: 44,
    fontStyle: 'italic',
    textShadowColor: '#0B0F10',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 1,
  },
  mvpUnitName: {
    color: '#FFC21A',
    fontSize: 24,
    lineHeight: 30,
    textShadowColor: '#0B0F10',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 1,
  },
  mvpBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mvpAvatar: {
    width: 96,
    height: 104,
  },
  mvpAvatarWrap: { alignItems: 'center', justifyContent: 'flex-end', marginTop: -40 },
  mvpAvatarShadow: {
    position: 'absolute', bottom: 0, width: 70, height: 14, borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  mvpStatsCol: {
    flex: 1,
    gap: 6,
  },
  mvpStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#143644',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(24,14,8,0.7)',
    borderLeftWidth: 4,
    borderLeftColor: '#E07A2E',
  },
  mvpStatLabel: {
    color: '#ffffff',
    fontSize: 14,
    lineHeight: 16,
  },
  mvpStatValue: {
    color: '#FFC21A',
    fontSize: 22,
  },
  rightPanelWrap: {
    flex: 1.08,
    position: 'relative',
  },
  slantedEdge: {
    position: 'absolute',
    top: -40,
    bottom: -40,
    left: -24,
    width: 48,
    backgroundColor: '#140C07',
    borderRightWidth: 5,
    borderRightColor: '#E07A2E',
    transform: [{ rotate: '6deg' }],
    zIndex: 2,
  },
  rightPanel: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 10,
    overflow: 'hidden',
  },
  fitCol: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 6,
    paddingBottom: 4,
  },
  winBg: {
    backgroundColor: '#173848',
  },
  winGlow: {
    position: 'absolute', top: -140, alignSelf: 'center', width: 360, height: 360, borderRadius: 999,
    backgroundColor: 'rgba(255,194,26,0.10)',
  },
  winGlowCore: {
    position: 'absolute', top: -60, alignSelf: 'center', width: 170, height: 200, borderRadius: 999,
    backgroundColor: 'rgba(255,214,90,0.14)',
  },
  loseBg: {
    backgroundColor: '#3A1210',
  },
  checkerOverlay: {
    position: 'absolute',
    top: -60,
    left: -60,
    right: -60,
    bottom: -60,
    transform: [{ rotate: '-10deg' }],
    opacity: 0.1,
  },
  checkerRow: {
    flex: 1,
    flexDirection: 'row',
  },
  checkerTile: {
    flex: 1,
  },
  checkerLoseAlt: {
    backgroundColor: '#000000',
  },
  checkerWinAlt: {
    backgroundColor: '#000000',
  },
  titleWrap: {
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 30,
    zIndex: 3,
  },
  battleBanner: {
    position: 'absolute',
    top: '24%',
    bottom: '14%',
    left: -26,
    right: -26,
    backgroundColor: '#140C07',
    borderTopWidth: 3,
    borderBottomWidth: 3,
    borderColor: '#E07A2E',
    transform: [{ rotate: '-3deg' }, { skewX: '-8deg' }],
  },
  battleWord: {
    fontSize: 46,
    lineHeight: 50,
    letterSpacing: 1.5,
    transform: [{ rotate: '-3deg' }],
    textShadowColor: '#140C07',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 1,
  },
  statusWord: {
    color: '#ffffff',
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: 1,
    marginTop: -2,
    transform: [{ rotate: '-3deg' }],
    textShadowColor: '#0B0F10',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 1,
  },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 18, zIndex: 3 },
  statChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 3, borderRadius: 999,
    backgroundColor: 'rgba(10,6,4,0.45)', borderWidth: 1.5, borderColor: 'rgba(255,194,26,0.35)',
  },
  statChipLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  statChipVal: { color: '#FFC21A', fontSize: 15 },
  rewardsCard: {
    width: '88%',
    backgroundColor: 'rgba(10,6,4,0.35)',
    borderWidth: 2,
    borderColor: 'rgba(24,14,8,0.7)',
    borderRadius: 12,
    paddingTop: 22,
    paddingBottom: 14,
    paddingHorizontal: 14,
    alignItems: 'center',
    marginBottom: 14,
    zIndex: 3,
  },
  rewardsHeader: {
    position: 'absolute',
    top: -14,
    backgroundColor: '#E07A2E',
    borderWidth: 2,
    borderColor: 'rgba(24,14,8,0.8)',
    paddingHorizontal: 18,
    paddingVertical: 3,
    transform: [{ rotate: '-1.5deg' }, { skewX: '-6deg' }],
  },
  rewardsHeaderText: {
    color: '#ffffff',
    fontSize: 17,
    letterSpacing: 1,
  },
  rewardsRow: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
  },
  rewardSlot: {
    width: 80,
    height: 86,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: 'rgba(24,14,8,0.75)',
    alignItems: 'center',
    overflow: 'hidden',
  },
  rewardShine: { position: 'absolute', top: 0, left: 0, right: 0, height: '40%', backgroundColor: 'rgba(255,255,255,0.1)' },
  rewardIconBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  rewardValStrip: {
    alignSelf: 'stretch', alignItems: 'center', paddingVertical: 2,
    backgroundColor: 'rgba(10,6,4,0.55)', borderTopWidth: 1.5, borderTopColor: 'rgba(255,194,26,0.4)',
  },
  rewardValStripBad: { borderTopColor: 'rgba(255,90,74,0.6)' },
  rewardIcon: {
    fontSize: 24,
  },
  rewardVal: {
    color: '#7CFF6B',
    fontSize: 19,
    textShadowColor: '#0B0F10',
    textShadowOffset: { width: 0, height: 2.5 },
    textShadowRadius: 1,
  },
  lossTrophyText: {
    color: '#FF5A4A',
  },
  actionsCol: {
    alignItems: 'center',
    gap: 10,
    width: '76%',
    zIndex: 3,
  },
  doubleBtn: {
    width: 230,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'rgba(24,14,8,0.75)',
    borderBottomWidth: 5,
    alignItems: 'center',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
  doubleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  clapBox: {
    width: 42, height: 38, borderRadius: 8, backgroundColor: 'rgba(14,42,52,0.45)',
    justifyContent: 'center', alignItems: 'center',
  },
  clapIcon: { fontSize: 22 },
  doubleHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '44%',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  doubleDoneBtn: {
    backgroundColor: '#16a34a',
    borderBottomColor: '#14532d',
  },
  doubleBtnText: {
    color: '#ffffff',
    fontSize: 18,
    lineHeight: 21,
    textAlign: 'center',
    textShadowColor: '#123745',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 1,
  },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  keepBtn: {
    width: 270,
    height: 36,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: '#2E1065',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  keepText: { color: '#fff', fontSize: 14, letterSpacing: 0.4 },
  btnShine: { position: 'absolute', top: 0, left: 0, right: 0, height: '45%', backgroundColor: 'rgba(255,255,255,0.22)' },
  continueBtn: {
    width: 130,
    height: 46,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: 'rgba(24,14,8,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  continueText: {
    color: '#3A2206',
    fontSize: 19,
    letterSpacing: 0.6,
  },
  rematchBtn: {
    width: 100,
    height: 46,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: 'rgba(24,14,8,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  rematchText: {
    color: '#ffffff',
    fontSize: 15,
    letterSpacing: 0.4,
    textShadowColor: '#3A1505',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 1,
  },
} as const;
