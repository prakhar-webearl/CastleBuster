import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { TouchableOpacity } from './SoundTouchable';
import { AppText as Text, OutlineText } from './GameText';
import { NATIVE_DRIVER } from '../utils/animation';
import { GameMode, MADMAX_UNLOCK_TROPHIES, getArenaForTrophies } from '../features/arenas/arenaRules';

const BG_CASTLE = require('../../assets/backgrounds/bg_jungle.webp');
const BG_MADMAX = require('../../assets/backgrounds/bg_madmax_jungle.webp');
const HEROES_CASTLE = [
  require('../../assets/heroes/castle/crew_iron_ball.webp'),
  require('../../assets/heroes/castle/crew_archer.webp'),
];
const HEROES_MADMAX = [
  require('../../assets/heroes/madmax/home_side/crew_scrap_raider.webp'),
  require('../../assets/heroes/madmax/home_side/crew_dune_stalker.webp'),
];

interface Props {
  castleTrophies: number;
  madTrophies: number;
  currentMode: GameMode;
  onSelect: (mode: GameMode) => void;
  onClose: () => void;
}

/**
 * Choice between the two main levels: Castle and Mad Max. Each has
 * its own trophies and arenas; Mad Max opens once the castle has enough trophies.
 */
export default function LevelSelectScreen({ castleTrophies, madTrophies, currentMode, onSelect, onClose }: Props) {
  const { width, height } = useWindowDimensions();
  const k = Math.min(width / 900, height / 420);
  const s = (v: number) => Math.round(v * k);
  const madLocked = castleTrophies < MADMAX_UNLOCK_TROPHIES && madTrophies <= 0;

  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(enter, { toValue: 1, friction: 7, tension: 70, useNativeDriver: NATIVE_DRIVER }).start();
  }, [enter]);

  const cardW = Math.min(s(340), (width - s(80)) / 2);
  const cardH = Math.min(s(300), height - s(130));

  const card = (mode: GameMode) => {
    const isMad = mode === 'madmax';
    const t = isMad ? madTrophies : castleTrophies;
    const arena = getArenaForTrophies(t, mode);
    const locked = isMad && madLocked;
    const active = currentMode === mode;
    const heroes = isMad ? HEROES_MADMAX : HEROES_CASTLE;
    const accent = isMad ? '#F59E0B' : '#38BDF8';
    const pct = Math.max(0, Math.min(1, castleTrophies / MADMAX_UNLOCK_TROPHIES));
    return (
      <TouchableOpacity
        key={mode}
        activeOpacity={0.85}
        disabled={locked}
        onPress={() => onSelect(mode)}
        style={[
          styles.card,
          { width: cardW, height: cardH, borderRadius: s(18), borderWidth: s(4), borderColor: active ? '#FDE047' : '#FFFFFF' },
        ]}
      >
        <Image source={isMad ? BG_MADMAX : BG_CASTLE} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <LinearGradient
          colors={['rgba(0,0,0,0.05)', 'rgba(0,0,0,0.25)', 'rgba(5,8,18,0.92)']}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.heroRow, { bottom: s(92), height: cardH * 0.5 }]}>
          {heroes.map((src, i) => (
            <Image
              key={i}
              source={src}
              style={{ width: cardW * 0.36, height: cardH * 0.5, marginHorizontal: -s(4) }}
              resizeMode="contain"
            />
          ))}
        </View>

        <View style={[styles.titlePlate, { top: s(12), paddingHorizontal: s(14), paddingVertical: s(4), borderRadius: s(10), borderColor: accent, borderWidth: s(2) }]}>
          <OutlineText style={{ fontSize: s(26), color: isMad ? '#FCD34D' : '#E0F2FE', letterSpacing: 1 }} strokeWidth={s(2)}>
            {isMad ? 'MAD MAX' : 'CASTLE'}
          </OutlineText>
        </View>

        <View style={[styles.info, { left: s(14), right: s(14), bottom: s(14) }]}>
          <Text style={{ color: '#CBD5E1', fontSize: s(12), fontWeight: '800' }} numberOfLines={1}>
            {arena.name}
          </Text>
          <View style={[styles.trophyPill, { marginTop: s(4), paddingHorizontal: s(10), paddingVertical: s(3), borderRadius: s(12) }]}>
            <Text style={{ fontSize: s(15) }}>🏆</Text>
            <OutlineText style={{ fontSize: s(17), marginLeft: s(5) }} strokeWidth={s(1.5)}>
              {t}
            </OutlineText>
          </View>
          {!locked && (
            <View style={[styles.playBtn, { marginTop: s(8), height: s(36), borderRadius: s(10), backgroundColor: active ? '#15803D' : isMad ? '#D97706' : '#0284C7' }]}>
              <OutlineText style={{ fontSize: s(18) }} strokeWidth={s(1.5)}>
                {active ? 'CURRENT' : 'SELECT'}
              </OutlineText>
            </View>
          )}
        </View>

        {locked && (
          <View style={[StyleSheet.absoluteFill, styles.lockShade]}>
            <Text style={{ fontSize: s(44) }}>🔒</Text>
            <OutlineText style={{ fontSize: s(16), marginTop: s(6), textAlign: 'center' }} strokeWidth={s(1.5)}>
              {`Castle mein ${MADMAX_UNLOCK_TROPHIES} 🏆 chahiye`}
            </OutlineText>
            <View style={[styles.lockBar, { width: cardW * 0.7, height: s(12), borderRadius: s(6), marginTop: s(10) }]}>
              <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: '#FBBF24', borderRadius: s(6) }} />
            </View>
            <Text style={{ color: '#FDE68A', fontSize: s(12), fontWeight: '800', marginTop: s(4) }}>
              {castleTrophies} / {MADMAX_UNLOCK_TROPHIES}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const scale = enter.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] });
  return (
    <View style={[StyleSheet.absoluteFill, styles.backdrop]}>
      <Animated.View style={{ alignItems: 'center', opacity: enter, transform: [{ scale }] }}>
        <OutlineText style={{ fontSize: s(30), color: '#FDE047', letterSpacing: 1.5, marginBottom: s(14) }} strokeWidth={s(2.5)}>
          CHOOSE LEVEL
        </OutlineText>
        <View style={{ flexDirection: 'row', gap: s(24) }}>
          {card('castle')}
          {card('madmax')}
        </View>
      </Animated.View>
      <TouchableOpacity
        onPress={onClose}
        style={[styles.closeBtn, { top: s(14), right: s(18), width: s(42), height: s(42), borderRadius: s(21) }]}
      >
        <Text style={{ color: '#fff', fontSize: s(20), fontWeight: '900' }}>✕</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: 'rgba(3,6,15,0.86)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 60,
    elevation: 60,
  },
  card: {
    overflow: 'hidden',
    backgroundColor: '#0F172A',
  },
  heroRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  titlePlate: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: 'rgba(8,12,24,0.78)',
  },
  info: {
    position: 'absolute',
    alignItems: 'center',
  },
  trophyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  playBtn: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'rgba(255,255,255,0.45)',
  },
  lockShade: {
    backgroundColor: 'rgba(5,8,18,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  lockBar: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    overflow: 'hidden',
  },
  closeBtn: {
    position: 'absolute',
    backgroundColor: 'rgba(30,41,59,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
});
