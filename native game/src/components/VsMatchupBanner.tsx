import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AmmoType, CrewMemberSpec } from '../types/game';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { NATIVE_DRIVER } from '../utils/animation';
import { IconLabel } from './MenuIcons';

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

const CHECKER_ROWS = 6;
const CHECKER_COLS = 5;

interface VsMatchupBannerProps {
  playerTrophies: number;
  enemyName: string;
  enemyTrophies: number;
  arenaName: string;
  strengthLabel?: string;
  strengthColor?: string;
  playerCrew: CrewMemberSpec[];
  enemyCrew: CrewMemberSpec[];
  onDone: () => void;
}

export const VsMatchupBanner: React.FC<VsMatchupBannerProps> = ({
  playerTrophies,
  enemyName,
  enemyTrophies,
  arenaName,
  strengthLabel,
  strengthColor = '#38bdf8',
  playerCrew,
  enemyCrew,
  onDone,
}) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);

  const opacity = useRef(new Animated.Value(1)).current;
  const vsScale = useRef(new Animated.Value(2.0)).current;
  const leftSlide = useRef(new Animated.Value(-220)).current;
  const rightSlide = useRef(new Animated.Value(220)).current;
  const tiltProg = useRef(new Animated.Value(1)).current;
  const foundPop = useRef(new Animated.Value(0.6)).current;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(leftSlide, {
        toValue: 0,
        friction: 7,
        tension: 85,
        useNativeDriver: NATIVE_DRIVER,
      }),
      Animated.spring(rightSlide, {
        toValue: 0,
        friction: 7,
        tension: 85,
        useNativeDriver: NATIVE_DRIVER,
      }),
      Animated.timing(tiltProg, {
        toValue: 0,
        duration: 380,
        useNativeDriver: NATIVE_DRIVER,
      }),
      Animated.sequence([
        Animated.delay(90),
        Animated.spring(vsScale, {
          toValue: 1,
          friction: 4.5,
          tension: 140,
          useNativeDriver: NATIVE_DRIVER,
        }),
      ]),
      Animated.sequence([
        Animated.delay(160),
        Animated.spring(foundPop, {
          toValue: 1,
          friction: 5.5,
          tension: 110,
          useNativeDriver: NATIVE_DRIVER,
        }),
      ]),
    ]).start();

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      onDoneRef.current();
    };

    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 280,
        useNativeDriver: NATIVE_DRIVER,
      }).start(finish);
    }, 1550);

    const fallback = setTimeout(finish, 2000);

    return () => {
      clearTimeout(timer);
      clearTimeout(fallback);
    };
  }, [foundPop, leftSlide, opacity, rightSlide, tiltProg, vsScale]);

  const leftRotY = tiltProg.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '18deg'] });
  const rightRotY = tiltProg.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-18deg'] });

  return (
    <Animated.View style={[styles.overlay, { opacity }]} pointerEvents="none">
      {/* Split Blue vs Red Checkered Background */}
      <View style={styles.splitRow}>
        <View style={styles.blueHalf}>
          <LinearGradient
            colors={['#2563eb', '#1d4ed8', '#1e3a8a']}
            style={StyleSheet.absoluteFill}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
          <View style={styles.checkerOverlay}>
            {Array.from({ length: CHECKER_ROWS }).map((_, r) => (
              <View key={r} style={styles.checkerRow}>
                {Array.from({ length: CHECKER_COLS }).map((__, c) => (
                  <View
                    key={c}
                    style={[styles.checkerTile, (r + c) % 2 === 0 && styles.checkerBlueAlt]}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
        <View style={styles.redHalf}>
          <LinearGradient
            colors={['#ef4444', '#dc2626', '#991b1b']}
            style={StyleSheet.absoluteFill}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          />
          <View style={styles.checkerOverlay}>
            {Array.from({ length: CHECKER_ROWS }).map((_, r) => (
              <View key={r} style={styles.checkerRow}>
                {Array.from({ length: CHECKER_COLS }).map((__, c) => (
                  <View
                    key={c}
                    style={[styles.checkerTile, (r + c) % 2 === 0 && styles.checkerRedAlt]}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Slanted Black Center Divider */}
      <View style={styles.centerLine} />

      {/* Matchup Cards */}
      <View style={styles.cardsRow}>
        {/* Player Side */}
        <Animated.View
          style={[
            styles.sideCol,
            {
              transform: [
                { perspective: 900 },
                { translateX: leftSlide },
                { rotateY: leftRotY },
              ],
            },
          ]}
        >
          <View style={[styles.playerCard, styles.blueCard]}>
            <View style={styles.avatarBox}>
              <Image source={CREW_PORTRAITS.iron_ball} style={styles.avatarImg} resizeMode="contain" />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.nameText} numberOfLines={1}>Commander</Text>
              <View style={styles.metaRow}>
                <Text style={styles.arenaTag} numberOfLines={1}>🛡️ {arenaName}</Text>
                <IconLabel icon="trophy" size={s(15)} textStyle={styles.trophyText}>{playerTrophies}</IconLabel>
              </View>
            </View>
          </View>
          <View style={styles.miniCrewRow}>
            {playerCrew.map((c) => (
              <View key={c.id} style={styles.miniCard}>
                <Image source={CREW_PORTRAITS[c.ammo]} style={styles.miniImg} resizeMode="contain" />
                <Text style={styles.miniLvl}>LVL {c.level ?? 1}</Text>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* Center 3D Tilted Black VS Badge */}
        <Animated.View style={[styles.vsWrap, { transform: [{ scale: vsScale }, { rotate: '-5deg' }] }]}>
          <Text style={styles.vsText}>VS</Text>
        </Animated.View>

        {/* Enemy Side */}
        <Animated.View
          style={[
            styles.sideCol,
            {
              alignItems: 'flex-end',
              transform: [
                { perspective: 900 },
                { translateX: rightSlide },
                { rotateY: rightRotY },
              ],
            },
          ]}
        >
          <View style={[styles.playerCard, styles.goldCard]}>
            <View style={styles.enemyAvatarBox}>
              <Image source={CREW_PORTRAITS.goblin_bomber} style={styles.avatarImg} resizeMode="contain" />
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.nameText} numberOfLines={1}>{enemyName}</Text>
              <View style={styles.metaRow}>
                <Text style={styles.arenaTag}>⚔️ Challenger</Text>
                <IconLabel icon="trophy" size={s(15)} textStyle={styles.trophyText}>{enemyTrophies}</IconLabel>
              </View>
            </View>
          </View>
          <View style={styles.miniCrewRow}>
            {enemyCrew.map((c) => (
              <View key={c.id} style={styles.miniCard}>
                <Image source={CREW_PORTRAITS[c.ammo]} style={styles.miniImg} resizeMode="contain" />
                <Text style={styles.miniLvl}>LVL {c.level ?? 1}</Text>
              </View>
            ))}
          </View>
        </Animated.View>
      </View>

      {/* Bottom Status */}
      <Animated.View style={[styles.bottomBadge, { transform: [{ scale: foundPop }] }]}>
        <Text style={styles.foundText}>Opponent Found!</Text>
        {strengthLabel && (
          <View style={[styles.strengthPill, { borderColor: strengthColor }]}>
            <Text style={[styles.strengthText, { color: strengthColor }]}>
              {strengthLabel.toUpperCase()} MATCH
            </Text>
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
};

const RAW_STYLES = {
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 40,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  splitRow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
  },
  blueHalf: {
    flex: 1,
    backgroundColor: '#1d4ed8',
    overflow: 'hidden',
  },
  redHalf: {
    flex: 1,
    backgroundColor: '#dc2626',
    overflow: 'hidden',
  },
  checkerOverlay: {
    position: 'absolute',
    top: -60,
    left: -60,
    right: -60,
    bottom: -60,
    transform: [{ rotate: '-10deg' }],
    opacity: 0.24,
  },
  checkerRow: {
    flex: 1,
    flexDirection: 'row',
  },
  checkerTile: {
    flex: 1,
  },
  checkerBlueAlt: {
    backgroundColor: '#1e3a8a',
  },
  checkerRedAlt: {
    backgroundColor: '#991b1b',
  },
  centerLine: {
    position: 'absolute',
    top: -50,
    bottom: -50,
    width: 12,
    backgroundColor: '#09090b',
    transform: [{ rotate: '7deg' }],
  },
  cardsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '92%',
    maxWidth: 780,
    gap: 10,
  },
  sideCol: {
    flex: 1,
    gap: 10,
  },
  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: '#09090b',
    borderBottomWidth: 6,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  blueCard: {
    backgroundColor: '#0c4a6e',
  },
  goldCard: {
    backgroundColor: '#ca8a04',
  },
  avatarBox: {
    width: 52,
    height: 52,
    borderRadius: 11,
    backgroundColor: '#1e293b',
    borderWidth: 2.5,
    borderColor: '#38bdf8',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  enemyAvatarBox: {
    width: 52,
    height: 52,
    borderRadius: 11,
    backgroundColor: '#450a0a',
    borderWidth: 2.5,
    borderColor: '#facc15',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 48,
    height: 48,
  },
  cardInfo: {
    flex: 1,
    gap: 3,
  },
  nameText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    textShadowColor: '#09090b',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  arenaTag: {
    color: '#e0f2fe',
    fontSize: 12,
    fontWeight: '800',
    flexShrink: 1,
  },
  trophyText: {
    color: '#fef08a',
    fontSize: 13,
    fontWeight: '900',
    textShadowColor: '#09090b',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  miniCrewRow: {
    flexDirection: 'row',
    gap: 7,
  },
  miniCard: {
    width: 48,
    height: 52,
    borderRadius: 9,
    backgroundColor: 'rgba(248, 250, 252, 0.94)',
    borderWidth: 2.5,
    borderColor: '#09090b',
    borderBottomWidth: 4,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  miniImg: {
    width: 42,
    height: 42,
  },
  miniLvl: {
    position: 'absolute',
    top: 1,
    right: 3,
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
    textShadowColor: '#09090b',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  vsWrap: {
    backgroundColor: '#09090b',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: '#facc15',
    shadowColor: '#000',
    shadowOpacity: 0.65,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  vsText: {
    color: '#ffffff',
    fontSize: 38,
    fontWeight: '900',
    letterSpacing: 2,
    textShadowColor: '#ef4444',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
  },
  bottomBadge: {
    position: 'absolute',
    bottom: 22,
    alignItems: 'center',
    gap: 5,
  },
  foundText: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 0.8,
    textShadowColor: '#09090b',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 3,
  },
  strengthPill: {
    backgroundColor: 'rgba(9, 9, 11, 0.9)',
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  strengthText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
} as const;
