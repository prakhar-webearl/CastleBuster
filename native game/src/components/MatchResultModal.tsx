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
            <GameText style={[styles.battleWord, { color: isVictory ? '#72BED9' : '#FF5446' }]}>BATTLE</GameText>
            <GameText style={styles.statusWord}>{isVictory ? 'SUCCESSFUL' : 'FAILED'}</GameText>
          </Animated.View>

          <Text style={styles.subText}>
            {isVictory
              ? `Victory in ${turns} rounds • ${blocksDestroyed} blocks smashed`
              : `Defeated in ${turns} rounds • ${blocksDestroyed} blocks smashed`}
          </Text>

          {/* REWARDS Box */}
          <Animated.View style={[styles.rewardsCard, { transform: [{ scale: rewardsPop }] }]}>
            <View style={styles.rewardsHeader}>
              <GameText style={styles.rewardsHeaderText}>REWARDS:</GameText>
            </View>
            <View style={styles.rewardsRow}>
              <View style={[styles.rewardSlot, isVictory ? styles.rewardSlotWin : styles.rewardSlotLose]}>
                <ResIcon name="trophy" size={s(44)} />
                <GameText style={!isVictory ? [styles.rewardVal, styles.lossTrophyText] : styles.rewardVal}>
                  {shownTrophies}
                </GameText>
              </View>
              <View style={[styles.rewardSlot, isVictory ? styles.rewardSlotWin : styles.rewardSlotLose]}>
                <ResIcon name="coin" size={s(44)} />
                <GameText style={styles.rewardVal}>{shownCoins}</GameText>
              </View>
              <View style={[styles.rewardSlot, isVictory ? styles.rewardSlotWin : styles.rewardSlotLose]}>
                <ResIcon name="wood" size={s(44)} />
                <GameText style={styles.rewardVal}>{shownWood}</GameText>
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
                  colors={doubled ? ['#4ADE80', '#22A34A', '#167A36'] : ['#8AC9E0', '#58B2D2', '#3195BA']}
                  style={StyleSheet.absoluteFill}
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

            <TouchableOpacity sound="back" style={styles.continueBtn} onPress={onMenu} activeOpacity={0.82}>
              <GameText style={styles.continueText}>Continue</GameText>
            </TouchableOpacity>

            <TouchableOpacity style={styles.rematchLink} onPress={onRematch} activeOpacity={0.8}>
              <Text style={styles.rematchText}>⚔️ Rematch</Text>
            </TouchableOpacity>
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
  mvpPanel: {
    backgroundColor: '#297C9A',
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
    backgroundColor: '#297C9A',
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
    color: '#62B6D5',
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
    backgroundColor: '#14343F',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  mvpStatLabel: {
    color: '#ffffff',
    fontSize: 14,
    lineHeight: 16,
  },
  mvpStatValue: {
    color: '#ffffff',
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
    backgroundColor: '#09090b',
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
    backgroundColor: '#36A2C9',
  },
  winGlow: {
    position: 'absolute', top: -140, alignSelf: 'center', width: 360, height: 360, borderRadius: 999,
    backgroundColor: 'rgba(117,191,218, 0.22)',
  },
  winGlowCore: {
    position: 'absolute', top: -60, alignSelf: 'center', width: 170, height: 200, borderRadius: 999,
    backgroundColor: 'rgba(120, 240, 255, 0.28)',
  },
  loseBg: {
    backgroundColor: '#E52A2A',
  },
  checkerOverlay: {
    position: 'absolute',
    top: -60,
    left: -60,
    right: -60,
    bottom: -60,
    transform: [{ rotate: '-10deg' }],
    opacity: 0.16,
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
    backgroundColor: '#236b85',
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
    backgroundColor: '#0B0F10',
    transform: [{ rotate: '-3deg' }, { skewX: '-8deg' }],
  },
  battleWord: {
    fontSize: 46,
    lineHeight: 50,
    letterSpacing: 1.5,
    transform: [{ rotate: '-3deg' }],
    textShadowColor: '#5A0A0A',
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
  subText: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 16,
    zIndex: 3,
  },
  rewardsCard: {
    width: '88%',
    backgroundColor: 'rgba(60, 0, 0, 0.28)',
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
    backgroundColor: '#0B0F10',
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
    width: 78,
    height: 78,
    borderRadius: 12,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: 'rgba(30,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardSlotLose: { backgroundColor: '#8E1F1F' },
  rewardSlotWin: { backgroundColor: '#2D87A8' },
  rewardIcon: {
    fontSize: 24,
  },
  rewardVal: {
    position: 'absolute',
    bottom: 2,
    color: '#ffffff',
    fontSize: 22,
    textShadowColor: '#0B0F10',
    textShadowOffset: { width: 0, height: 2.5 },
    textShadowRadius: 1,
  },
  lossTrophyText: {
    color: '#FF3B3B',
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
    borderColor: 'rgba(14,42,52,0.7)',
    borderBottomWidth: 5,
    alignItems: 'center',
    overflow: 'hidden',
    shadowColor: '#98D0E4',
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
  continueBtn: {
    paddingVertical: 6,
    paddingHorizontal: 22,
  },
  continueText: {
    color: '#ffffff',
    fontSize: 26,
    letterSpacing: 0.6,
    textShadowColor: '#0B0F10',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 1,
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
