import React, { useEffect, useRef } from 'react';
import { Animated, Image, StyleSheet, Text, View } from 'react-native';
import { AMMO_CONFIGS } from '../game/castleLayouts';
import { AmmoType, CrewMemberSpec } from '../types/game';

const CREW_PORTRAITS: Record<AmmoType, any> = {
  iron_ball: require('../../assets/sprites/crew_iron_ball.png'),
  goblin_bomber: require('../../assets/sprites/crew_goblin_bomber.png'),
  archer: require('../../assets/sprites/crew_archer.png'),
  wizard: require('../../assets/sprites/crew_wizard.png'),
};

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
  const opacity = useRef(new Animated.Value(1)).current;
  const vsScale = useRef(new Animated.Value(0.6)).current;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    Animated.spring(vsScale, {
      toValue: 1,
      friction: 6,
      tension: 120,
      useNativeDriver: true,
    }).start();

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
        useNativeDriver: true,
      }).start(finish);
    }, 1500);

    // Fallback in case animation callback is skipped
    const fallback = setTimeout(finish, 1950);

    return () => {
      clearTimeout(timer);
      clearTimeout(fallback);
    };
  }, []);

  return (
    <Animated.View style={[styles.overlay, { opacity }]} pointerEvents="none">
      {/* Split Blue vs Red Background */}
      <View style={styles.splitRow}>
        <View style={styles.blueHalf} />
        <View style={styles.redHalf} />
      </View>

      {/* Center Divider Line */}
      <View style={styles.centerLine} />

      {/* Matchup Cards */}
      <View style={styles.cardsRow}>
        {/* Player Side */}
        <View style={styles.sideCol}>
          <View style={[styles.playerCard, styles.blueCard]}>
            <View style={styles.avatarBox}>
              <Text style={styles.avatarEmoji}>👑</Text>
            </View>
            <View style={styles.cardInfo}>
              <Text style={styles.nameText}>You</Text>
              <Text style={styles.subText}>🏆 {playerTrophies}  •  {arenaName}</Text>
            </View>
          </View>
          <View style={styles.miniCrewRow}>
            {playerCrew.map((c) => (
              <View key={c.id} style={styles.miniCard}>
                <Image source={CREW_PORTRAITS[c.ammo]} style={styles.miniImg} resizeMode="contain" />
                <Text style={styles.miniLvl}>Lv.{AMMO_CONFIGS[c.ammo].level}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Center VS Badge */}
        <Animated.View style={[styles.vsWrap, { transform: [{ scale: vsScale }] }]}>
          <Text style={styles.vsText}>VS</Text>
        </Animated.View>

        {/* Enemy Side */}
        <View style={[styles.sideCol, { alignItems: 'flex-end' }]}>
          <View style={[styles.playerCard, styles.redCard]}>
            <View style={[styles.cardInfo, { alignItems: 'flex-end' }]}>
              <Text style={styles.nameText} numberOfLines={1}>{enemyName}</Text>
              <Text style={styles.subText}>🏆 {enemyTrophies}</Text>
            </View>
            <View style={[styles.avatarBox, { backgroundColor: '#7f1d1d' }]}>
              <Text style={styles.avatarEmoji}>⚔️</Text>
            </View>
          </View>
          <View style={styles.miniCrewRow}>
            {enemyCrew.map((c) => (
              <View key={c.id} style={styles.miniCard}>
                <Image source={CREW_PORTRAITS[c.ammo]} style={styles.miniImg} resizeMode="contain" />
                <Text style={styles.miniLvl}>Lv.{AMMO_CONFIGS[c.ammo].level}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Bottom Status */}
      <View style={styles.bottomBadge}>
        <Text style={styles.foundText}>Opponent Found!</Text>
        {strengthLabel && (
          <View style={[styles.strengthPill, { borderColor: strengthColor }]}>
            <Text style={[styles.strengthText, { color: strengthColor }]}>
              {strengthLabel.toUpperCase()} MATCH
            </Text>
          </View>
        )}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 40,
    justifyContent: 'center',
    alignItems: 'center',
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
    backgroundColor: '#0369a1',
  },
  redHalf: {
    flex: 1,
    backgroundColor: '#dc2626',
  },
  centerLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 5,
    backgroundColor: '#09090b',
  },
  cardsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '90%',
    gap: 12,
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
    borderRadius: 12,
    borderWidth: 3,
    borderColor: '#09090b',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  blueCard: {
    backgroundColor: '#0f172a',
  },
  redCard: {
    backgroundColor: '#1e1b24',
  },
  avatarBox: {
    width: 44,
    height: 44,
    borderRadius: 9,
    backgroundColor: '#1e3a8a',
    borderWidth: 2,
    borderColor: '#facc15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarEmoji: {
    fontSize: 22,
  },
  cardInfo: {
    flex: 1,
  },
  nameText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
  },
  subText: {
    color: '#fde047',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 2,
  },
  miniCrewRow: {
    flexDirection: 'row',
    gap: 6,
  },
  miniCard: {
    width: 40,
    height: 40,
    borderRadius: 7,
    backgroundColor: '#22c55e',
    borderWidth: 2,
    borderColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  miniImg: {
    width: 32,
    height: 32,
  },
  miniLvl: {
    position: 'absolute',
    top: 1,
    right: 2,
    color: '#ffffff',
    fontSize: 7.5,
    fontWeight: '900',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  vsWrap: {
    width: 68,
    height: 68,
    borderRadius: 16,
    backgroundColor: '#09090b',
    borderWidth: 3,
    borderColor: '#facc15',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
  vsText: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  bottomBadge: {
    position: 'absolute',
    bottom: 20,
    alignItems: 'center',
    gap: 6,
  },
  foundText: {
    backgroundColor: 'rgba(9, 9, 11, 0.85)',
    paddingHorizontal: 18,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#ffffff',
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
    overflow: 'hidden',
  },
  strengthPill: {
    backgroundColor: 'rgba(9, 9, 11, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  strengthText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
});
