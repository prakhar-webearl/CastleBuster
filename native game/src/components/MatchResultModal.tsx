import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
import { LinearGradient } from 'expo-linear-gradient';
import { FlatFill } from './FlatFill';
import { WinBonus } from '../matchmaking/battleExtras';
import { AMMO_CONFIGS } from '../game/castleLayouts';
import { AmmoType, TurnOwner } from '../types/game';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { NATIVE_DRIVER } from '../utils/animation';
import { ResIcon } from './MenuIcons';
import { HERO_ICONS } from '../features/units/heroIcons';
import { AppText as Text, GameText } from './GameText';

interface MatchResultModalProps {
  winner: TurnOwner;
  mvpAmmo?: AmmoType;
  trophyReward: number;
  coinReward: number;
  woodReward: number;
  /** Hero cards won; they are claimed on the home page. */
  cardsWon?: number;
  /** Boss, bonus goal and win streak of this win. */
  bonus?: WinBonus | null;
  blocksDestroyed: number;
  turns: number;
  onDoubleRewards: () => void;
  onRematch?: () => void;
  onMenu: () => void;
  /** Victory: top edge of the MVP panel (hero included) as a share of the screen height,
   *  so the battle camera frames your castle in the space still open above it. */
  onMvpTop?: (fraction: number) => void;
  /** Defeat only: pay gems to keep the trophies you would lose. */
}

const CHECKER_ROWS = 7;
const CHECKER_COLS = 6;

export const MatchResultModal: React.FC<MatchResultModalProps> = ({
  winner,
  mvpAmmo = 'iron_ball',
  trophyReward,
  coinReward,
  woodReward,
  cardsWon = 0,
  bonus,
  blocksDestroyed,
  turns,
  onDoubleRewards,
  onRematch: _onRematch,
  onMenu,
  onMvpTop,
}) => {
  const { s, fs, height } = useResponsive();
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
    // Smooth entrance: eased timings (no springy overshoot) that start one frame after
    // the panel mounts, so the heavy first render can't swallow the first frames of
    // the slide and make it jump.
    const ease = Easing.out(Easing.cubic);
    const entrance = Animated.parallel([
      Animated.timing(panelSlide, { toValue: 0, duration: 460, easing: ease, useNativeDriver: NATIVE_DRIVER }),
      Animated.timing(panelTilt, { toValue: 0, duration: 520, easing: ease, useNativeDriver: NATIVE_DRIVER }),
      Animated.timing(mvpSlide, { toValue: 0, duration: 480, delay: 60, easing: ease, useNativeDriver: NATIVE_DRIVER }),
      Animated.timing(titlePop, { toValue: 1, duration: 380, delay: 160, easing: Easing.out(Easing.back(1.6)), useNativeDriver: NATIVE_DRIVER }),
      Animated.timing(rewardsPop, { toValue: 1, duration: 360, delay: 260, easing: Easing.out(Easing.back(1.3)), useNativeDriver: NATIVE_DRIVER }),
    ]);
    const raf = requestAnimationFrame(() => entrance.start());

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(btnPulse, { toValue: 1.04, duration: 750, useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(btnPulse, { toValue: 1, duration: 750, useNativeDriver: NATIVE_DRIVER }),
      ])
    );
    loop.start();
    return () => {
      cancelAnimationFrame(raf);
      entrance.stop();
      loop.stop();
    };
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
            onLayout={(e) => {
              // the big MVP hero stands this far above the panel's top edge
              const top = e.nativeEvent.layout.y - s(20);
              // (the left side spans the full screen height, from its top)
              if (height > 0) onMvpTop?.(Math.max(0.3, Math.min(0.8, top / height)));
            }}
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
            <LinearGradient colors={['#0C44A8', '#062463']} style={styles.fillAbs} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} />
            <View style={styles.mvpBannerEdge} />
            <View style={styles.mvpHeaderRow}>
              <View style={styles.mvpTag}>
                <GameText style={styles.mvpWord}>MVP</GameText>
              </View>
              <GameText style={styles.mvpUnitName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                {mvpCfg.name}
              </GameText>
            </View>
            <View style={styles.mvpBodyRow}>
              <View style={styles.mvpAvatarWrap}>
                <View style={styles.mvpAvatarShadow} />
                <Image source={HERO_ICONS[mvpAmmo]} style={styles.mvpAvatar} resizeMode="contain" />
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
            opacity: panelTilt.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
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
            colors={isVictory ? ['#005CE6', '#0041A8', '#002C7A'] : ['#9E1B1B', '#6E1010', '#420808']}
            style={styles.fillAbs}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.3, y: 1 }}
          />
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
            <View style={styles.battleTag}>
              <GameText style={[styles.battleWord, { color: isVictory ? '#38B6FF' : '#FF6B5B' }]}>BATTLE</GameText>
            </View>
            <View style={styles.battleBanner}>
              <GameText style={styles.statusWord}>{isVictory ? 'SUCCESSFUL' : 'FAILED'}</GameText>
            </View>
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
                ['coin', `${shownCoins}`, false],
                ['wood', `${shownWood}`, false],
              ] as const).map(([icon, val, bad]) => (
                <View key={icon} style={styles.rewardSlot}>
                  <LinearGradient colors={['#0E347A', '#061A45']} style={styles.fillAbs} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} />
                  <View style={styles.rewardIconBox}>
                    <ResIcon name={icon} size={s(42)} />
                  </View>
                  <View style={[styles.rewardValStrip, bad ? styles.rewardValStripBad : null]}>
                    <GameText style={bad ? [styles.rewardVal, styles.lossTrophyText] : styles.rewardVal}>{val}</GameText>
                  </View>
                </View>
              ))}
            </View>
            {isVictory && bonus && (bonus.gems > 0 || bonus.goal || bonus.streakCoins > 0) && (
              <View style={styles.bonusCol}>
                {bonus.gems > 0 && (
                  <View style={[styles.bonusRow, styles.bonusBoss]}>
                    <GameText style={styles.bonusText}>BOSS BEATEN</GameText>
                    <GameText style={styles.bonusVal}>{`+${bonus.gems} 💎`}</GameText>
                  </View>
                )}
                {bonus.goal && (
                  <View style={[styles.bonusRow, bonus.goal.done ? styles.bonusDone : styles.bonusMissed]}>
                    <GameText style={styles.bonusText} numberOfLines={1}>{`${bonus.goal.done ? '✓' : '✕'} ${bonus.goal.text}`}</GameText>
                    <GameText style={styles.bonusVal}>{bonus.goal.done ? `+${bonus.goal.coins} 🪙` : 'MISSED'}</GameText>
                  </View>
                )}
                {bonus.streakCoins > 0 && (
                  <View style={[styles.bonusRow, styles.bonusStreak]}>
                    <GameText style={styles.bonusText}>{`🔥 ${bonus.streak} WINS IN A ROW`}</GameText>
                    <GameText style={styles.bonusVal}>{`+${bonus.streakCoins} 🪙`}</GameText>
                  </View>
                )}
              </View>
            )}
            {isVictory && cardsWon > 0 && (
              <View style={styles.cardsWon}>
                <GameText style={styles.cardsWonText}>{`🃏 +${cardsWon} HERO CARD${cardsWon > 1 ? 'S' : ''}  •  CLAIM ON HOME`}</GameText>
              </View>
            )}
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
                <FlatFill
                  colors={doubled ? ['#4ADE80', '#22A34A', '#167A36'] : ['#B84DFF', '#8B2BE2', '#6814B8']}
                  style={styles.fillAbs}
                />
                {!doubled && (
                  <>
                    <View style={styles.doubleGlossWide} pointerEvents="none" />
                    <View style={styles.doubleGlossThin} pointerEvents="none" />
                  </>
                )}
                <View style={styles.doubleRow}>
                  <View style={styles.clapBox}>
                    <Text style={styles.clapIcon}>{doubled ? '✨' : '🎬'}</Text>
                  </View>
                  <GameText style={styles.doubleBtnText}>{doubled ? 'Rewards\nDoubled!' : 'Double\nrewards'}</GameText>
                </View>
              </TouchableOpacity>
            </Animated.View>

            <TouchableOpacity sound="back" style={styles.continueBtn} onPress={onMenu} activeOpacity={0.75}>
              <GameText style={styles.continueText}>Continue</GameText>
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
  fillAbs: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  topStripe: { position: 'absolute', top: 0, left: 0, right: 0, height: 5, zIndex: 2 },
  mvpPanel: {
    backgroundColor: '#062463',
    borderTopWidth: 4,
    borderTopColor: '#0A0D14',
    paddingTop: 6,
    paddingBottom: 12,
    paddingLeft: 10,
    // the result panel's slanted edge covers the right end: keep the boxes clear of it
    paddingRight: 78,
  },
  mvpBannerEdge: {
    position: 'absolute',
    top: -22,
    left: -10,
    right: -10,
    height: 40,
    backgroundColor: '#0C44A8',
    borderTopWidth: 4,
    borderColor: '#0A0D14',
    transform: [{ rotate: '-3deg' }],
  },
  mvpHeaderRow: {
    alignItems: 'flex-start',
    gap: 2,
    // clear of the orange top edge of the panel
    marginTop: -4,
    marginBottom: 6,
    marginLeft: 142,
  },
  // "MVP" on its own gold tag (upright letters: slanted ones lost the edge of the P)
  mvpTag: {
    paddingHorizontal: 12, paddingTop: 1, paddingBottom: 2, borderRadius: 6, borderWidth: 2,
    backgroundColor: '#0A0D14', borderColor: '#38B6FF', transform: [{ skewX: '-8deg' }],
  },
  mvpWord: {
    color: '#ffffff',
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: 2,
  },
  mvpUnitName: {
    color: '#FFC21A',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: 0.5,
    alignSelf: 'stretch',
  },
  mvpBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mvpAvatar: {
    width: 136,
    height: 164,
  },
  mvpAvatarWrap: { width: 132, alignItems: 'center', justifyContent: 'flex-end', marginTop: -96, marginBottom: -6 },
  mvpAvatarShadow: {
    position: 'absolute', bottom: 2, width: 96, height: 16, borderRadius: 999,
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
    backgroundColor: '#051A47',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#2D6CDF',
    borderLeftWidth: 4,
    borderLeftColor: '#38B6FF',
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
    width: 44,
    backgroundColor: '#090C12',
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
    backgroundColor: '#003894',
  },
  winGlow: {
    position: 'absolute', top: -140, alignSelf: 'center', width: 380, height: 380, borderRadius: 999,
    backgroundColor: 'rgba(0,212,255,0.22)',
  },
  winGlowCore: {
    position: 'absolute', top: -60, alignSelf: 'center', width: 190, height: 220, borderRadius: 999,
    backgroundColor: 'rgba(80,230,255,0.28)',
  },
  loseBg: {
    backgroundColor: '#420808',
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
    marginBottom: 12,
    paddingHorizontal: 24,
    zIndex: 3,
  },
  battleTag: {
    backgroundColor: '#0A0D14',
    paddingHorizontal: 22,
    paddingVertical: 3,
    marginBottom: -4,
    zIndex: 2,
    transform: [{ rotate: '-2.5deg' }, { skewX: '-8deg' }],
  },
  battleBanner: {
    backgroundColor: '#0A0D14',
    paddingHorizontal: 30,
    paddingTop: 5,
    paddingBottom: 6,
    transform: [{ rotate: '-2.5deg' }, { skewX: '-8deg' }],
  },
  battleWord: {
    color: '#38B6FF',
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: 2,
  },
  statusWord: {
    color: '#FFFFFF',
    fontSize: 38,
    lineHeight: 44,
    letterSpacing: 1.5,
  },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 18, zIndex: 3 },
  statChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 3, borderRadius: 999,
    backgroundColor: 'rgba(0,18,56,0.55)', borderWidth: 1.5, borderColor: 'rgba(120,190,255,0.35)',
  },
  statChipLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  statChipVal: { color: '#38B6FF', fontSize: 15 },
  rewardsCard: {
    width: '88%',
    backgroundColor: 'rgba(0,22,72,0.52)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 14,
    paddingTop: 24,
    paddingBottom: 16,
    paddingHorizontal: 14,
    alignItems: 'center',
    marginBottom: 16,
    zIndex: 3,
  },
  rewardsHeader: {
    position: 'absolute',
    top: -15,
    backgroundColor: '#0A0D14',
    paddingHorizontal: 18,
    paddingVertical: 3,
    transform: [{ rotate: '-2deg' }, { skewX: '-6deg' }],
  },
  rewardsHeaderText: {
    color: '#FFFFFF',
    fontSize: 18,
    letterSpacing: 1,
  },
  bonusCol: { alignSelf: 'stretch', gap: 5, marginTop: 8 },
  bonusRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8, borderWidth: 2,
  },
  bonusBoss: { backgroundColor: '#A3271F', borderColor: '#FFB9B0' },
  bonusDone: { backgroundColor: '#2E8B3A', borderColor: '#B5F5A8' },
  bonusMissed: { backgroundColor: '#3B525D', borderColor: '#8FA3B5' },
  bonusStreak: { backgroundColor: '#C2621F', borderColor: '#FFD68A' },
  bonusText: { color: '#FFFFFF', fontSize: 11.5, flexShrink: 1 },
  bonusVal: { color: '#FFE27A', fontSize: 12 },
  cardsWon: { marginTop: 8, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8, backgroundColor: '#6630C4', borderWidth: 2, borderColor: '#DDB5FF' },
  cardsWonText: { color: '#FFFFFF', fontSize: 12 },
  rewardsRow: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
  },
  rewardSlot: {
    width: 82,
    height: 88,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: '#0A0D14',
    alignItems: 'center',
    overflow: 'hidden',
  },
  rewardIconBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  rewardValStrip: {
    alignSelf: 'stretch', alignItems: 'center', paddingBottom: 3, paddingTop: 1,
    backgroundColor: 'rgba(4,12,34,0.5)',
  },
  rewardValStripBad: { borderTopColor: 'rgba(255,90,74,0.6)' },
  rewardIcon: {
    fontSize: 24,
  },
  rewardVal: {
    color: '#FFFFFF',
    fontSize: 20,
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
    width: 220,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 2.5,
    borderColor: '#0A0D14',
    alignItems: 'center',
    overflow: 'hidden',
  },
  doubleGlossWide: {
    position: 'absolute',
    top: -12,
    right: 18,
    width: 26,
    height: 90,
    backgroundColor: 'rgba(255,255,255,0.28)',
    transform: [{ skewX: '-28deg' }],
  },
  doubleGlossThin: {
    position: 'absolute',
    top: -12,
    right: 52,
    width: 10,
    height: 90,
    backgroundColor: 'rgba(255,255,255,0.22)',
    transform: [{ skewX: '-28deg' }],
  },
  doubleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  clapBox: {
    width: 40, height: 38, borderRadius: 8, backgroundColor: 'rgba(15,6,30,0.45)',
    justifyContent: 'center', alignItems: 'center',
  },
  clapIcon: { fontSize: 22 },
  doubleDoneBtn: {
    backgroundColor: '#16a34a',
    borderColor: '#0A0D14',
  },
  doubleBtnText: {
    color: '#ffffff',
    fontSize: 18,
    lineHeight: 20,
    textAlign: 'center',
  },
  continueBtn: {
    marginTop: 6,
    paddingHorizontal: 28,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueText: {
    color: '#FFFFFF',
    fontSize: 23,
    letterSpacing: 0.6,
  },
} as const;
