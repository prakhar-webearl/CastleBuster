import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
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
  onRematch: () => void;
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
  onRematch,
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
            <LinearGradient colors={['#2F6A80', '#173848']} style={styles.fillAbs} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} />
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
            {/* small tag "BATTLE", then the result big in its own colour on a coloured band */}
            <View style={[styles.battleTag, { backgroundColor: isVictory ? '#E08A0B' : '#B8322A', borderColor: isVictory ? '#FFD87A' : '#FF9A8F' }]}>
              <GameText style={styles.battleWord}>BATTLE</GameText>
            </View>
            <View style={[styles.battleBanner, { backgroundColor: isVictory ? '#1F5B2E' : '#5A1A17', borderColor: isVictory ? '#7BEE6A' : '#FF6B4A' }]}>
              <GameText style={[styles.statusWord, { color: isVictory ? '#FFD03B' : '#FFFFFF' }]}>{isVictory ? 'SUCCESSFUL' : 'FAILED'}</GameText>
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
                ['coin', `+${shownCoins}`, false],
                ['wood', `+${shownWood}`, false],
              ] as const).map(([icon, val, bad]) => (
                <View key={icon} style={styles.rewardSlot}>
                  <LinearGradient colors={['#2B5F73', '#143644']} style={styles.fillAbs} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} />
                  <View style={styles.rewardIconBox}>
                    <ResIcon name={icon} size={s(40)} />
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
                  colors={doubled ? ['#4ADE80', '#22A34A', '#167A36'] : ['#4E9BB5', '#2F6A80', '#1E4B5D']}
                  style={styles.fillAbs}
                />
                <View style={styles.doubleRow}>
                  <View style={styles.clapBox}>
                    <Text style={styles.clapIcon}>{doubled ? '✨' : '🎬'}</Text>
                  </View>
                  <GameText style={styles.doubleBtnText}>{doubled ? 'Rewards\nDoubled!' : 'Double\nrewards'}</GameText>
                </View>
              </TouchableOpacity>
            </Animated.View>

            <View style={styles.btnRow}>
              <TouchableOpacity style={styles.rematchBtn} onPress={onRematch} activeOpacity={0.85}>
                <FlatFill colors={['#E07A2E', '#9A3D12']} style={styles.fillAbs} />
                <GameText style={styles.rematchText}>REMATCH</GameText>
              </TouchableOpacity>
              <TouchableOpacity sound="back" style={styles.continueBtn} onPress={onMenu} activeOpacity={0.85}>
                <FlatFill colors={['#FFD84A', '#FFC21A', '#E09A00']} style={styles.fillAbs} />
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
    // the result panel's slanted edge covers the right end: keep the boxes clear of it
    paddingRight: 78,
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
    alignItems: 'flex-start',
    gap: 2,
    // clear of the orange top edge of the panel
    marginTop: -4,
    marginBottom: 6,
    marginLeft: 142,
  },
  // "MVP" on its own gold tag (upright letters: slanted ones lost the edge of the P)
  mvpTag: {
    paddingHorizontal: 12, paddingTop: 1, paddingBottom: 2, borderRadius: 9, borderWidth: 2,
    backgroundColor: '#E08A0B', borderColor: '#FFD87A', transform: [{ skewX: '-8deg' }],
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
    backgroundColor: '#143644',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#6FBAD2',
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
  battleTag: {
    paddingHorizontal: 16, paddingVertical: 2, borderRadius: 8, borderWidth: 2,
    marginBottom: -6, zIndex: 2,
    transform: [{ rotate: '-3deg' }, { skewX: '-8deg' }],
  },
  battleBanner: {
    paddingHorizontal: 34, paddingTop: 8, paddingBottom: 6,
    borderTopWidth: 3, borderBottomWidth: 3,
    transform: [{ rotate: '-3deg' }, { skewX: '-8deg' }],
  },
  battleWord: {
    color: '#FFFFFF',
    fontSize: 20,
    lineHeight: 24,
    letterSpacing: 3,
  },
  statusWord: {
    fontSize: 46,
    lineHeight: 52,
    letterSpacing: 2,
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
    borderColor: 'rgba(255,255,255,0.35)',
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
    borderColor: '#FFB27A',
    paddingHorizontal: 18,
    paddingVertical: 3,
    transform: [{ rotate: '-1.5deg' }, { skewX: '-6deg' }],
  },
  rewardsHeaderText: {
    color: '#ffffff',
    fontSize: 17,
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
    width: 80,
    height: 86,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#6FBAD2',
    alignItems: 'center',
    overflow: 'hidden',
  },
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
    borderColor: '#6FBAD2',
    alignItems: 'center',
    overflow: 'hidden',
  },
  doubleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  clapBox: {
    width: 42, height: 38, borderRadius: 8, backgroundColor: 'rgba(14,42,52,0.45)',
    justifyContent: 'center', alignItems: 'center',
  },
  clapIcon: { fontSize: 22 },
  doubleDoneBtn: {
    backgroundColor: '#16a34a',
    borderColor: '#86EFAC',
  },
  doubleBtnText: {
    color: '#ffffff',
    fontSize: 18,
    lineHeight: 21,
    textAlign: 'center',
  },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  continueBtn: {
    width: 130,
    height: 46,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#B87A00',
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
    borderColor: '#FFB27A',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  rematchText: {
    color: '#ffffff',
    fontSize: 15,
    letterSpacing: 0.4,
  },
} as const;
