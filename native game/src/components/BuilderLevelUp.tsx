import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Image, Pressable, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Polygon } from 'react-native-svg';
import { playSfx } from '../audio/sfx';
import { BUILDER_LEVELS } from '../features/castle/arenaBuilders';
import { NATIVE_DRIVER } from '../utils/animation';
import { buzz } from '../utils/haptics';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { GameText, HudStrokeText as OutlineText } from './GameText';
import { RAYS, Spark } from './HeroTrainFx';

/** The old builder charges up, then the flash brings in the new one. */
const CHARGE_MS = 950;
const SHOW_MS = 900;
/** Sparks thrown out of the flash: angle, distance (in builder heights), size. */
const BURST = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * Math.PI * 2 + (i % 2) * 0.2, d: 0.62 + ((i * 37) % 5) * 0.09, k: 0.08 + ((i * 29) % 4) * 0.02 }));

/** "Your builder is level N now": plays over the castle page; a tap closes it. */
export const BuilderLevelUp: React.FC<{ images: any[]; from: number; onDone: () => void }> = ({ images, from, onDone }) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [charge] = useState(() => new Animated.Value(0));
  const [show, showIt] = [useRef(new Animated.Value(0)).current, useRef(false)];
  const [spin] = useState(() => new Animated.Value(0));
  const [shake] = useState(() => new Animated.Value(0));
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const rays = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 14000, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }));
    const tremble = Animated.loop(
      Animated.sequence([1, -1].map((toValue) => Animated.timing(shake, { toValue, duration: 38, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER })))
    );
    rays.start();
    tremble.start();
    const first = Animated.timing(charge, { toValue: 1, duration: CHARGE_MS, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE_DRIVER });
    const second = Animated.timing(show, { toValue: 1, duration: SHOW_MS, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER });
    first.start(({ finished }) => {
      if (!finished) return;
      tremble.stop();
      showIt.current = true;
      playSfx('unlock');
      buzz('reward');
      second.start();
    });
    // the phone's back button closes this, not the page
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      done.current();
      return true;
    });
    return () => {
      [rays, tremble, first, second].forEach((a) => a.stop());
      back.remove();
    };
  }, [charge, show, showIt, spin, shake]);

  const size = s(168); // the builders' height
  const raySize = s(330);
  const next = BUILDER_LEVELS[from];
  const at = (inputRange: number[], outputRange: number[]) => show.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  return (
    // (a tap counts once the new builder is there)
    <Pressable style={styles.root} onPress={() => showIt.current && onDone()} accessibilityRole="button" accessibilityLabel="Close builder level up">
      <View style={styles.stage} pointerEvents="none">
        <Animated.View
          style={{
            position: 'absolute', width: raySize, height: raySize,
            opacity: Animated.add(charge.interpolate({ inputRange: [0, 1], outputRange: [0.04, 0.14] }), at([0, 0.2], [0, 0.12])),
            transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
          }}
        >
          <Svg width={raySize} height={raySize} viewBox="0 0 100 100">
            {RAYS.map((pts) => <Polygon key={pts} points={pts} fill="#FFE27A" />)}
          </Svg>
        </Animated.View>
        <View style={{ width: size * 1.3, height: size, alignItems: 'center' }}>
          {/* the old one: trembles and glows whiter until the flash */}
          <Animated.View
            style={{
              position: 'absolute', opacity: at([0, 0.02], [1, 0]),
              transform: [
                { translateX: Animated.multiply(charge, shake.interpolate({ inputRange: [-1, 1], outputRange: [-size * 0.03, size * 0.03] })) },
                { scale: charge.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) },
              ],
            }}
          >
            <Image source={images[from - 1]} style={{ width: size * 1.2, height: size }} resizeMode="contain" />
            <Animated.Image source={images[from - 1]} style={{ position: 'absolute', width: size * 1.2, height: size, tintColor: '#FFF7D6', opacity: charge }} resizeMode="contain" />
          </Animated.View>
          {/* the new one: jumps out of the flash, feet on the same spot */}
          <Animated.View style={{ position: 'absolute', opacity: at([0, 0.02], [0, 1]), transform: [{ translateY: at([0, 0.2, 0.42, 0.55], [size * 0.1, -size * 0.16, 0, 0]) }, { scale: at([0, 0.2, 0.42, 0.52, 0.65], [0.6, 1.14, 0.95, 1.04, 1]) }] }}>
            <Image source={images[from]} style={{ width: size * 1.2, height: size }} resizeMode="contain" />
            <Animated.Image source={images[from]} style={{ position: 'absolute', width: size * 1.2, height: size, tintColor: '#FFF7D6', opacity: at([0, 0.1, 0.5], [1, 0.9, 0]) }} resizeMode="contain" />
          </Animated.View>
        </View>
        {/* two rings and the sparks burst out of the flash */}
        {[0, 0.14].map((d) => (
          <Animated.View
            key={d}
            style={{
              position: 'absolute', width: size, height: size, borderRadius: size, borderWidth: s(d ? 3 : 6), borderColor: d ? '#FFFFFF' : '#FACC15',
              opacity: at([d, d + 0.02, d + 0.55], [0, 1, 0]), transform: [{ scale: at([d, d + 0.55], [0.3, 2]) }],
            }}
          />
        ))}
        {BURST.map(({ a, d, k }, i) => (
          <Animated.View
            key={i}
            style={{
              position: 'absolute', opacity: at([0, 0.05, 0.6, 0.95], [0, 1, 1, 0]),
              transform: [{ translateX: at([0, 0.8], [0, Math.cos(a) * size * d * 1.3]) }, { translateY: at([0, 0.8], [0, Math.sin(a) * size * d]) }, { scale: at([0, 0.3, 1], [0.4, 1.2, 0.5]) }],
            }}
          >
            <Spark size={size * k} />
          </Animated.View>
        ))}
        <Animated.View style={{ position: 'absolute', width: size * 1.5, height: size * 1.5, borderRadius: size, backgroundColor: '#FFF7D6', opacity: at([0, 0.03, 0.28], [0, 0.85, 0]), transform: [{ scale: at([0, 0.28], [0.5, 1.5]) }] }} />
      </View>

      <Animated.View pointerEvents="none" style={[styles.plate, { opacity: at([0.3, 0.42], [0, 1]), transform: [{ scale: at([0.3, 0.45, 0.58], [0.4, 1.15, 1]) }] }]}>
        <LinearGradient colors={['#FFE06A', '#F7BE27']} style={styles.title}>
          <OutlineText style={styles.titleText} strokeWidth={s(1.8)}>BUILDER LEVEL UP!</OutlineText>
        </LinearGradient>
        <OutlineText style={styles.name} strokeWidth={s(1.5)}>{`${next.name}  •  LV ${from + 1}${from + 1 === BUILDER_LEVELS.length ? ' MAX' : ''}`}</OutlineText>
        <View style={styles.gain}>
          <GameText style={styles.gainText}>{`Builds in ${Math.round(next.cut * 100)}% less time`}</GameText>
        </View>
      </Animated.View>
      <Animated.View pointerEvents="none" style={{ opacity: at([0.85, 1], [0, 1]) }}>
        <GameText style={styles.tap}>Tap to continue</GameText>
      </Animated.View>
    </Pressable>
  );
};

const RAW_STYLES = {
  root: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 60, elevation: 60, backgroundColor: 'rgba(8,10,16,0.82)', alignItems: 'center', justifyContent: 'center', gap: 6 },
  stage: { height: 184, alignItems: 'center', justifyContent: 'center' },
  plate: { alignItems: 'center', gap: 6 },
  title: {
    paddingHorizontal: 26, paddingVertical: 5, borderRadius: 9, transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderBottomWidth: 4, borderColor: '#FFF0A8', borderBottomColor: '#A87808',
  },
  titleText: { color: '#FFFFFF', fontSize: 25, transform: [{ skewX: '6deg' }] },
  name: { color: '#FFFFFF', fontSize: 18 },
  gain: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: 8, backgroundColor: '#4CB645', borderWidth: 2, borderColor: '#C9FFC0' },
  gainText: { color: '#FFFFFF', fontSize: 14 },
  tap: { color: '#C3CAD6', fontSize: 12, marginTop: 4 },
} as const;
