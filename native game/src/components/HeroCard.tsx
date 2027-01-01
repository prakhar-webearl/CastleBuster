import React, { useEffect, useState } from 'react';
import { Animated, Easing, Image, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';
import { AmmoType } from '../types/game';
import unitsConfig from '../features/units/unitsConfig.json';
import { NATIVE_DRIVER } from '../utils/animation';
import { GameText } from './GameText';
import { ResIcon } from './MenuIcons';
import { CREW_PORTRAITS } from './VsMatchupBanner';

/** Per rarity: frame colour, art background (light -> dark), name strip. */
const LOOK: Record<string, { frame: string; art: readonly [string, string]; strip: string; label: string }> = {
  common: { frame: '#F0B26A', art: ['#E8A867', '#9A5424'], strip: '#8A4318', label: 'COMMON' },
  rare: { frame: '#8FD3FF', art: ['#6CC3FF', '#2260C9'], strip: '#1B4FA8', label: 'RARE' },
  epic: { frame: '#DDB5FF', art: ['#C08BFF', '#6A34C8'], strip: '#5427A6', label: 'EPIC' },
  legendary: { frame: '#FFE79A', art: ['#FFDC62', '#E2861A'], strip: '#B9650C', label: 'LEGENDARY' },
};
const LOCKED = { frame: '#59607F', art: ['#444B6B', '#1E2238'] as const, strip: '#252A42', label: 'LOCKED' };

/**
 * Where the hero really is in his picture: [picture w, h, left, top, right, bottom] px. Some
 * pictures have empty space over the head, so the cards size and place by this instead: every
 * hero is as tall as the others, heads and feet on one line. (Mad Max pictures have no empty space.)
 * These must match the picture files: when a portrait is replaced, measure it again.
 */
const HERO_BOX: Partial<Record<AmmoType, readonly [number, number, number, number, number, number]>> = {
  iron_ball: [274, 358, 0, 0, 273, 357],
  goblin_bomber: [138, 172, 0, 0, 136, 172],
  archer: [305, 357, 0, 0, 305, 357],
  wizard: [144, 178, 0, 0, 144, 178],
  frost_golem: [281, 373, 0, 0, 281, 373],
  pyro_drake: [311, 344, 0, 0, 311, 344],
  venomfin_reaver: [264, 346, 4, 101, 260, 341], // top = his fin: the axe he shoulders rises over the others' heads
  kraken_corsair: [464, 524, 1, 1, 463, 523],
  lurefin_siren: [347, 430, 0, 0, 347, 429],
};

/** Width : height of the hero's drawn body (without the empty space around it). */
export const heroBodyRatio = (heroId: AmmoType): number => {
  const box = HERO_BOX[heroId];
  return box ? (box[4] - box[2]) / (box[5] - box[3]) : 1;
};

/** Hero standing at the bottom centre of a `width` wide box, exactly `height` tall. */
export const StandingHero: React.FC<{ heroId: AmmoType; width: number; height: number }> = ({ heroId, width, height }) => {
  const box = HERO_BOX[heroId];
  if (!box) return <Image source={CREW_PORTRAITS[heroId]} style={{ width, height }} resizeMode="contain" />;
  const [w, h, left, top, right, bottom] = box;
  const z = height / (bottom - top);
  return (
    <View style={{ width, height }}>
      <Image
        source={CREW_PORTRAITS[heroId]}
        style={{ position: 'absolute', width: w * z, height: h * z, top: -top * z, left: width / 2 - ((left + right) / 2) * z }}
        resizeMode="stretch"
      />
    </View>
  );
};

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
  /** The foot is a price: show a coin before it. */
  footCoin?: boolean;
  /** Word before that price, saying what it is for ("UNLOCK"). */
  footLabel?: string;
  /** Number of cards in this stack ("x3"). */
  count?: number;
  ribbon?: string;
  locked?: boolean;
}

/** A tall hat or crystals over the head make a body look small at the same height: these stand a little bigger on cards. */
const CARD_ZOOM: Partial<Record<AmmoType, number>> = { wizard: 1.14, frost_golem: 1.13, kraken_corsair: 1.15 };

/** Outline of a card on an 84 x 119 canvas: the top edge slants and the hero's head rises over it. */
const CARD_SHAPE = '3,24 81,15 81,116 3,116';

/** One hero as a card: he stands in front of a slanted rarity plate, name on a black strip, progress or an action below. */
export const HeroCard: React.FC<HeroCardProps> = ({ heroId, width, level, have, need, foot, footColor = '#1D75E8', footCoin, footLabel, count, ribbon, locked }) => {
  const def = (unitsConfig.units as Record<string, { name: string; rarity?: string }>)[heroId];
  const look = locked ? LOCKED : LOOK[def?.rarity ?? 'common'] ?? LOOK.common;
  const k = width / 84;
  // (on a small card the rarity word is too small to read: its colour says it, the name gets the room)
  const small = k < 1;
  const h = width * HERO_CARD_RATIO;
  const full = have !== undefined && need !== undefined && have >= need;
  const name = def?.name ?? heroId;
  const heroH = 77 * k * (CARD_ZOOM[heroId] ?? 1);
  const paint = `heroCard${look.label}`;
  return (
    <View style={{ width, height: h }}>
      <Svg width={width} height={h} viewBox="0 0 84 119.28" style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id={paint} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={look.art[0]} />
            <Stop offset="1" stopColor={look.art[1]} />
          </LinearGradient>
        </Defs>
        <Polygon points={CARD_SHAPE} fill={look.frame} stroke={look.frame} strokeWidth={6} strokeLinejoin="round" />
        <Polygon points={CARD_SHAPE} fill={`url(#${paint})`} stroke={`url(#${paint})`} strokeWidth={1.5} strokeLinejoin="round" />
        {/* light falling across the plate */}
        <Polygon points="30,21 54,18 24,90 3,90 3,86" fill="#FFFFFF" opacity={locked ? 0.05 : 0.2} />
        <Polygon points="64,17 72,16 43,90 34,90" fill="#FFFFFF" opacity={locked ? 0.04 : 0.14} />
      </Svg>
      <View style={{ position: 'absolute', left: 0, top: 84.5 * k - heroH, opacity: locked ? 0.5 : 1 }}>
        <StandingHero heroId={heroId} width={width} height={heroH} />
      </View>
      {/* name on a black strip, a touch wider than the card */}
      <Svg width={88 * k} height={23 * k} viewBox="0 0 88 23" style={{ position: 'absolute', left: -2 * k, top: 81 * k }}>
        <Path d="M1.5 4.5 L86.5 1 V19.5 L1.5 22 Z" fill="#090B16" stroke={look.frame} strokeWidth={1.4} strokeLinejoin="round" />
      </Svg>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 81.5 * k, height: 23 * k, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-2deg' }] }}>
        <GameText style={{ fontSize: (small ? (name.length > 14 ? 8.8 : name.length > 11 ? 10 : 11.5) : name.length > 14 ? 7.4 : 8.6) * k, lineHeight: (small ? 14 : 10.5) * k, color: locked ? '#B9C0DC' : '#FFFFFF' }} numberOfLines={1}>{name.toUpperCase()}</GameText>
        {!small && <GameText style={{ fontSize: 5.8 * k, lineHeight: 7.5 * k, color: locked ? '#8A92B5' : look.frame, letterSpacing: 0.5 * k }}>{look.label}</GameText>}
      </View>
      <View
        style={{
          position: 'absolute', left: 6 * k, right: 6 * k, top: 104 * k, height: 11.5 * k, borderRadius: 2.5 * k, overflow: 'hidden',
          backgroundColor: foot ? footColor : '#0F1424', flexDirection: 'row', gap: 2 * k, alignItems: 'center', justifyContent: 'center',
        }}
      >
        {!foot && need !== undefined ? (
          <View
            style={{
              position: 'absolute', left: 0, top: 0, bottom: 0,
              width: `${Math.min(100, ((have ?? 0) / Math.max(1, need)) * 100)}%`,
              backgroundColor: full ? '#3BAEFF' : '#2C8FC4',
            }}
          />
        ) : null}
        {footLabel ? <GameText style={{ fontSize: 7.6 * k, lineHeight: 11 * k, color: '#FFFFFF' }}>{footLabel}</GameText> : null}
        {footCoin ? <ResIcon name="coin" size={9 * k} /> : null}
        <GameText style={{ fontSize: 8.2 * k, lineHeight: 11 * k, color: '#FFFFFF' }} numberOfLines={1}>
          {foot ?? (need !== undefined ? `${have ?? 0}/${need}` : '')}
        </GameText>
        {!foot && full ? (
          <Svg width={7 * k} height={8 * k} viewBox="0 0 20 22">
            <Path d="M10 1 19 10h-5v10H6V10H1z" fill="#FFFFFF" />
          </Svg>
        ) : null}
      </View>
      {locked && (
        <View style={{ position: 'absolute', top: 20 * k, right: 5 * k }}>
          <ResIcon name="lock" size={16 * k} />
        </View>
      )}
      {level !== undefined ? (
        <View
          style={{
            position: 'absolute', top: 17 * k, left: -3 * k, height: 14 * k, borderRadius: 2.5 * k, paddingHorizontal: 5 * k,
            backgroundColor: '#090B16', borderWidth: 1.4 * k, borderColor: look.frame, alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-8deg' }],
          }}
        >
          <GameText style={{ fontSize: 8 * k, lineHeight: 10.5 * k, color: '#FFFFFF' }}>{`LVL ${level}`}</GameText>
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
  const h = width * HERO_CARD_RATIO;
  return (
    <Svg width={width} height={h} viewBox="0 0 84 119.28">
      <Polygon points={CARD_SHAPE} fill="#FFD68A" stroke="#FFD68A" strokeWidth={6} strokeLinejoin="round" />
      <Polygon points={CARD_SHAPE} fill="#C2621F" stroke="#C2621F" strokeWidth={1.5} strokeLinejoin="round" />
      <Polygon points="42,35 74,67 42,99 10,67" fill="#E88A3E" />
      <Polygon points="42,50 59,67 42,84 25,67" fill="#FFD68A" />
    </Svg>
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
