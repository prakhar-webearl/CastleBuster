import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
import { LinearGradient } from 'expo-linear-gradient';
import { AMMO_CONFIGS } from '../game/castleLayouts';
import { AmmoType, TurnOwner } from '../types/game';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { NATIVE_DRIVER } from '../utils/animation';
import { ResIcon } from './MenuIcons';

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
}) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);

  const isVictory = winner === 'player';
  const [doubled, setDoubled] = useState(false);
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

  const shownTrophies = isVictory ? `+${trophyReward}` : `${trophyReward}`;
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
            <View style={styles.mvpBannerEdge} />
            <View style={styles.mvpHeaderRow}>
              <Text style={styles.mvpWord}>MVP</Text>
              <Text style={styles.mvpUnitName}>{mvpCfg.name}</Text>
            </View>
            <View style={styles.mvpBodyRow}>
              <Image source={CREW_PORTRAITS[mvpAmmo]} style={styles.mvpAvatar} resizeMode="contain" />
              <View style={styles.mvpStatsCol}>
                <View style={styles.mvpStatPill}>
                  <Text style={styles.mvpStatLabel}>Castle{'\n'}damage:</Text>
                  <Text style={styles.mvpStatValue}>{Math.min(100, Math.max(35, blocksDestroyed * 14))}%</Text>
                </View>
                <View style={styles.mvpStatPill}>
                  <Text style={styles.mvpStatLabel}>Blocks{'\n'}smashed:</Text>
                  <Text style={styles.mvpStatValue}>{blocksDestroyed}</Text>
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

        <View style={[styles.rightPanel, isVictory ? styles.winBg : styles.loseBg]}>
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

          {/* Header Banner: Tilted Black BATTLE Ribbon + FAILED / SUCCESSFUL */}
          <Animated.View style={[styles.titleWrap, { transform: [{ scale: titlePop }] }]}>
            <View style={styles.battleBanner}>
              <Text style={[styles.battleWord, { color: isVictory ? '#38bdf8' : '#f87171' }]}>
                BATTLE
              </Text>
            </View>
            <Text style={styles.statusWord}>{isVictory ? 'SUCCESSFUL' : 'FAILED'}</Text>
          </Animated.View>

          <Text style={styles.subText}>
            {isVictory
              ? `Victory in ${turns} rounds • ${blocksDestroyed} blocks smashed`
              : `Defeated in ${turns} rounds • ${blocksDestroyed} blocks smashed`}
          </Text>

          {/* REWARDS Box */}
          <Animated.View style={[styles.rewardsCard, { transform: [{ scale: rewardsPop }] }]}>
            <View style={styles.rewardsHeader}>
              <Text style={styles.rewardsHeaderText}>REWARDS:</Text>
            </View>
            <View style={styles.rewardsRow}>
              <View style={styles.rewardSlot}>
                <ResIcon name="trophy" size={s(28)} />
                <Text style={[styles.rewardVal, !isVictory && styles.lossTrophyText]}>
                  {shownTrophies}
                </Text>
              </View>
              <View style={styles.rewardSlot}>
                <ResIcon name="coin" size={s(28)} />
                <Text style={styles.rewardVal}>{shownCoins}</Text>
              </View>
              <View style={styles.rewardSlot}>
                <ResIcon name="wood" size={s(28)} />
                <Text style={styles.rewardVal}>{shownWood}</Text>
              </View>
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
                  colors={doubled ? ['#22c55e', '#16a34a', '#15803d'] : ['#c084fc', '#9333ea', '#6b21a8']}
                  style={StyleSheet.absoluteFill}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                />
                <View style={styles.doubleHighlight} pointerEvents="none" />
                <Text style={styles.doubleBtnText}>
                  {doubled ? '✨ Rewards Doubled!' : '🎬 Double rewards'}
                </Text>
              </TouchableOpacity>
            </Animated.View>

            <TouchableOpacity sound="back" style={styles.continueBtn} onPress={onMenu} activeOpacity={0.82}>
              <Text style={styles.continueText}>Continue</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.rematchLink} onPress={onRematch} activeOpacity={0.8}>
              <Text style={styles.rematchText}>⚔️ Rematch</Text>
            </TouchableOpacity>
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
  mvpPanel: {
    backgroundColor: 'rgba(15, 36, 94, 0.96)',
    paddingTop: 10,
    paddingBottom: 12,
    paddingLeft: 14,
    paddingRight: 44,
    borderTopWidth: 4,
    borderTopColor: '#09090b',
  },
  mvpBannerEdge: {
    position: 'absolute',
    top: -10,
    left: 0,
    right: 0,
    height: 10,
    backgroundColor: 'rgba(15, 36, 94, 0.96)',
    transform: [{ rotate: '-1.5deg' }],
  },
  mvpHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 6,
    marginLeft: 56,
  },
  mvpWord: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1,
    textShadowColor: '#09090b',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 2,
  },
  mvpUnitName: {
    color: '#38bdf8',
    fontSize: 16,
    fontWeight: '900',
    textShadowColor: '#09090b',
    textShadowOffset: { width: 1.5, height: 1.5 },
    textShadowRadius: 2,
  },
  mvpBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mvpAvatar: {
    width: 70,
    height: 70,
  },
  mvpStatsCol: {
    flex: 1,
    gap: 6,
  },
  mvpStatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(9, 15, 36, 0.72)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.25)',
  },
  mvpStatLabel: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 13,
  },
  mvpStatValue: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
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
    backgroundColor: '#09090b',
    transform: [{ rotate: '6deg' }],
    zIndex: 2,
  },
  rightPanel: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 14,
    overflow: 'hidden',
  },
  winBg: {
    backgroundColor: '#2563eb',
  },
  loseBg: {
    backgroundColor: '#dc2626',
  },
  checkerOverlay: {
    position: 'absolute',
    top: -60,
    left: -60,
    right: -60,
    bottom: -60,
    transform: [{ rotate: '-10deg' }],
    opacity: 0.22,
  },
  checkerRow: {
    flex: 1,
    flexDirection: 'row',
  },
  checkerTile: {
    flex: 1,
  },
  checkerLoseAlt: {
    backgroundColor: '#7f1d1d',
  },
  checkerWinAlt: {
    backgroundColor: '#1e3a8a',
  },
  titleWrap: {
    alignItems: 'center',
    marginBottom: 4,
    zIndex: 3,
  },
  battleBanner: {
    backgroundColor: '#09090b',
    paddingHorizontal: 24,
    paddingVertical: 4,
    borderRadius: 6,
    transform: [{ rotate: '-2deg' }],
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  battleWord: {
    fontSize: 32,
    fontWeight: '900',
    letterSpacing: 2,
    textShadowColor: '#09090b',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 2,
  },
  statusWord: {
    color: '#ffffff',
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: 1.4,
    marginTop: 2,
    textShadowColor: '#09090b',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 2,
  },
  subText: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 14,
    zIndex: 3,
  },
  rewardsCard: {
    width: '86%',
    backgroundColor: 'rgba(9, 9, 11, 0.36)',
    borderRadius: 12,
    paddingTop: 15,
    paddingBottom: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.4)',
    zIndex: 3,
  },
  rewardsHeader: {
    position: 'absolute',
    top: -11,
    backgroundColor: '#09090b',
    paddingHorizontal: 14,
    paddingVertical: 2,
    borderRadius: 5,
    transform: [{ rotate: '-1deg' }],
  },
  rewardsHeaderText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  rewardsRow: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
  },
  rewardSlot: {
    width: 66,
    height: 60,
    backgroundColor: 'rgba(9, 9, 11, 0.42)',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#09090b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardIcon: {
    fontSize: 24,
  },
  rewardVal: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
    marginTop: 1,
    textShadowColor: '#09090b',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  lossTrophyText: {
    color: '#f87171',
  },
  actionsCol: {
    alignItems: 'center',
    gap: 10,
    width: '76%',
    zIndex: 3,
  },
  doubleBtn: {
    width: 215,
    backgroundColor: '#9333ea',
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: '#09090b',
    borderBottomWidth: 5,
    borderBottomColor: '#581c87',
    alignItems: 'center',
    overflow: 'hidden',
  },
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
    fontSize: 15,
    fontWeight: '900',
    textShadowColor: '#09090b',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  continueBtn: {
    paddingVertical: 6,
    paddingHorizontal: 22,
  },
  continueText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.8,
    textShadowColor: '#09090b',
    textShadowOffset: { width: 0, height: 2.5 },
    textShadowRadius: 2,
  },
  rematchLink: {
    paddingVertical: 2,
  },
  rematchText: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 12,
    fontWeight: '800',
  },
} as const;
