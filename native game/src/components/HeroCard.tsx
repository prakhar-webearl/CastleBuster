import React, { useEffect, useState } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AmmoType } from '../types/game';
import unitsConfig from '../features/units/unitsConfig.json';
import { NATIVE_DRIVER } from '../utils/animation';
import { GameText } from './GameText';
import { CREW_PORTRAITS } from './VsMatchupBanner';

/** Per rarity: frame colour, art background (light -> dark), name strip. */
const LOOK: Record<string, { frame: string; art: readonly [string, string]; strip: string; label: string }> = {
  common: { frame: '#F0B26A', art: ['#E8A867', '#9A5424'], strip: '#8A4318', label: 'COMMON' },
  rare: { frame: '#8FD3FF', art: ['#6CC3FF', '#2260C9'], strip: '#1B4FA8', label: 'RARE' },
  epic: { frame: '#DDB5FF', art: ['#C08BFF', '#6A34C8'], strip: '#5427A6', label: 'EPIC' },
  legendary: { frame: '#FFE79A', art: ['#FFDC62', '#E2861A'], strip: '#B9650C', label: 'LEGENDARY' },
};
const LOCKED = { frame: '#6E8792', art: ['#3C5864', '#22363F'] as const, strip: '#2A3F49', label: 'LOCKED' };

/** Width : height of every hero card. */
export const HERO_CARD_RATIO = 1.42;

interface HeroCardProps {
  heroId: AmmoType;
  width: number;
  level?: number;
  /** Upgrade progress bar: cards owned / needed. */
  have?: number;
  need?: number;
  /** Text in the foot instead of the progress bar. */
  foot?: string;
  footColor?: string;
  /** Number of cards in this stack ("x3"). */
  count?: number;
  ribbon?: string;
  locked?: boolean;
}

/** One hero as a playing card: rarity frame, art, name strip and a foot with progress or an action. */
export const HeroCard: React.FC<HeroCardProps> = ({ heroId, width, level, have, need, foot, footColor = '#1E9E3A', count, ribbon, locked }) => {
  const def = (unitsConfig.units as Record<string, { name: string; rarity?: string }>)[heroId];
  const look = locked ? LOCKED : LOOK[def?.rarity ?? 'common'] ?? LOOK.common;
  const k = width / 84;
  const h = width * HERO_CARD_RATIO;
  const full = have !== undefined && need !== undefined && have >= need;
  const name = def?.name ?? heroId;
  return (
    <View style={{ width, height: h }}>
      <View style={{ flex: 1, borderRadius: 9 * k, borderWidth: 3 * k, borderColor: look.frame, backgroundColor: look.strip, overflow: 'hidden' }}>
        <View style={{ flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' }}>
          <LinearGradient colors={look.art} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
          {/* light diamond behind the hero */}
          <View
            style={{
              position: 'absolute', top: 9 * k, width: 50 * k, height: 50 * k, borderRadius: 6 * k,
              backgroundColor: 'rgba(255,255,255,0.2)', transform: [{ rotate: '45deg' }],
            }}
          />
          <Image source={CREW_PORTRAITS[heroId]} style={{ width: 66 * k, height: 64 * k, opacity: locked ? 0.45 : 1 }} resizeMode="contain" />
        </View>
        <View style={{ backgroundColor: look.strip, paddingVertical: 2 * k, paddingHorizontal: 3 * k, alignItems: 'center' }}>
          <GameText style={{ fontSize: (name.length > 14 ? 7.2 : 8.4) * k, color: '#FFFFFF' }} numberOfLines={1}>{name.toUpperCase()}</GameText>
          <GameText style={{ fontSize: 5.6 * k, color: look.frame, letterSpacing: 0.5 * k }}>{look.label}</GameText>
        </View>
        <View style={{ height: 15 * k, backgroundColor: foot ? footColor : '#173945', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {!foot && need !== undefined ? (
            <View
              style={{
                position: 'absolute', left: 0, top: 0, bottom: 0,
                width: `${Math.min(100, ((have ?? 0) / Math.max(1, need)) * 100)}%`,
                backgroundColor: full ? '#2FAE3F' : '#2C8FC4',
              }}
            />
          ) : null}
          <GameText style={{ fontSize: 8.6 * k, color: '#FFFFFF' }} numberOfLines={1}>
            {foot ?? (need !== undefined ? `${have ?? 0}/${need}${full ? '  ▲' : ''}` : '')}
          </GameText>
        </View>
      </View>
      {level !== undefined ? (
        <View
          style={{
            position: 'absolute', top: -3 * k, left: -3 * k, minWidth: 22 * k, height: 18 * k, borderRadius: 5 * k, paddingHorizontal: 3 * k,
            backgroundColor: '#FFFFFF', borderWidth: 2 * k, borderColor: look.frame, alignItems: 'center', justifyContent: 'center',
          }}
        >
          <GameText style={{ fontSize: 9.5 * k, color: look.strip }}>{level}</GameText>
        </View>
      ) : null}
      {count ? (
        <View
          style={{
            position: 'absolute', top: -5 * k, right: -5 * k, minWidth: 25 * k, height: 20 * k, borderRadius: 10 * k, paddingHorizontal: 4 * k,
            backgroundColor: '#E5352B', borderWidth: 2 * k, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <GameText style={{ fontSize: 10.5 * k, color: '#FFFFFF' }}>{`x${count}`}</GameText>
        </View>
      ) : ribbon ? (
        <View
          style={{
            position: 'absolute', top: 6 * k, right: -6 * k, paddingHorizontal: 5 * k, paddingVertical: 1.5 * k, borderRadius: 4 * k,
            backgroundColor: '#E5352B', borderWidth: 1.5 * k, borderColor: '#FFFFFF', transform: [{ rotate: '10deg' }],
          }}
        >
          <GameText style={{ fontSize: 8.4 * k, color: '#FFFFFF' }}>{ribbon}</GameText>
        </View>
      ) : null}
    </View>
  );
};

/** Back side of a card, also used for the cards lying under the top one. */
export const HeroCardBack: React.FC<{ width: number }> = ({ width }) => {
  const k = width / 84;
  return (
    <View
      style={{
        width, height: width * HERO_CARD_RATIO, borderRadius: 9 * k, borderWidth: 3 * k, borderColor: '#FFD68A',
        backgroundColor: '#C2621F', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
      }}
    >
      <View style={{ width: 46 * k, height: 46 * k, borderRadius: 7 * k, backgroundColor: '#E88A3E', transform: [{ rotate: '45deg' }], alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 24 * k, height: 24 * k, borderRadius: 4 * k, backgroundColor: '#FFD68A' }} />
      </View>
    </View>
  );
};

/** A card that lands face down and turns over to show the hero. */
export const CardFlip: React.FC<{ width: number; delay?: number; children: React.ReactNode }> = ({ width, delay = 0, children }) => {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.timing(t, { toValue: 1, duration: 620, delay, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE_DRIVER });
    a.start();
    return () => a.stop();
  }, [t, delay]);
  const side = (front: boolean) => ({
    opacity: t.interpolate({ inputRange: [0, 0.499, 0.5, 1], outputRange: front ? [0, 0, 1, 1] : [1, 1, 0, 0] }),
    transform: [
      { scale: t.interpolate({ inputRange: [0, 0.5, 0.8, 1], outputRange: [0.6, 1.08, 1.08, 1] }) },
      { scaleX: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.02, 1] }) },
    ],
  });
  return (
    <View style={{ width, height: width * HERO_CARD_RATIO }}>
      <Animated.View style={[{ position: 'absolute', top: 0, left: 0 }, side(false)]}>
        <HeroCardBack width={width} />
      </Animated.View>
      <Animated.View style={side(true)}>{children}</Animated.View>
    </View>
  );
};
