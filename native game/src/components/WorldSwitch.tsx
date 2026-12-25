import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, G, LinearGradient as SvgGrad, Stop } from 'react-native-svg';
import { playSfx } from '../audio/sfx';
import { GameMode } from '../features/arenas/arenaRules';
import { NATIVE_DRIVER } from '../utils/animation';
import { buzz } from '../utils/haptics';
import { useResponsive } from '../utils/responsive';
import { OutlineText } from './GameText';

/** Castle: white clouds on a blue sky. Mad Max: a sand storm. */
const LOOK = {
  castle: { sky: ['#8FD3FF', '#DDF3FF'], top: '#FFFFFF', low: '#D6ECFB', shade: '#A5CBE6', title: 'CASTLE', text: '#FFFFFF' },
  madmax: { sky: ['#D98A3A', '#F3C27A'], top: '#FFE9BF', low: '#EDB469', shade: '#C27F38', title: 'MAD MAX', text: '#FFE14D' },
} as const;

const CLOSE_MS = 620;
const HOLD_MS = 520;
const OPEN_MS = 800;
/** How far the home page zooms in while the clouds are shut. */
const ZOOM = 1.16;

// one puffy cloud, in a 300 x 200 box
const PUFFS = [
  [58, 122, 46], [104, 82, 54], [164, 68, 58], [220, 92, 50], [248, 128, 42], [150, 128, 56], [96, 138, 44], [204, 140, 44],
] as const;

// where the clouds meet, as parts of the screen, back to front. `side`: the edge it comes from.
const CLOUDS = [
  { x: 0.27, y: 0.02, side: -1, late: 0.1, size: 1 },
  { x: 0.73, y: 0.02, side: 1, late: 0.06, size: 1 },
  { x: 0.5, y: 0.0, side: 1, late: 0.2, size: 1.05 },
  { x: 0.02, y: 0.1, side: -1, late: 0, size: 1.05 },
  { x: 0.98, y: 0.12, side: 1, late: 0.03, size: 1.05 },
  { x: 0.38, y: 0.42, side: -1, late: 0.22, size: 1.1 },
  { x: 0.63, y: 0.46, side: 1, late: 0.24, size: 1.1 },
  { x: 0.12, y: 0.52, side: -1, late: 0.08, size: 1.1 },
  { x: 0.89, y: 0.55, side: 1, late: 0.1, size: 1.1 },
  { x: 0.5, y: 0.86, side: -1, late: 0.26, size: 1.15 },
  { x: 0.27, y: 0.94, side: -1, late: 0.16, size: 1.1 },
  { x: 0.75, y: 0.95, side: 1, late: 0.18, size: 1.1 },
  { x: 0.03, y: 0.98, side: -1, late: 0.04, size: 1.1 },
  { x: 0.98, y: 0.99, side: 1, late: 0.06, size: 1.1 },
] as const;
/** Part of the whole move one cloud needs (the rest is its head start or delay). */
const CLOUD_RUN = 0.72;

const Cloud = React.memo(function Cloud({ mode, width }: { mode: GameMode; width: number }) {
  const look = LOOK[mode];
  return (
    <Svg width={width} height={(width * 2) / 3} viewBox="0 0 300 200">
      <Defs>
        <SvgGrad id="puff" gradientUnits="userSpaceOnUse" x1="0" y1="10" x2="0" y2="180">
          <Stop offset="0.35" stopColor={look.top} />
          <Stop offset="1" stopColor={look.low} />
        </SvgGrad>
      </Defs>
      <G fill={look.shade}>
        {PUFFS.map(([x, y, r], i) => <Circle key={i} cx={x} cy={y + 12} r={r} />)}
      </G>
      <G fill="url(#puff)">
        {PUFFS.map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r} />)}
      </G>
    </Svg>
  );
});

/**
 * The home page with the change between Castle and Mad Max: clouds rush in from both sides and
 * cover the screen, the mode is swapped behind them, and they part on the new home.
 */
export const WorldSwitch: React.FC<{
  /** The mode to go to, or null when nothing is changing. */
  to: GameMode | null;
  /** The screen is fully covered: swap the mode now. */
  onCovered: (mode: GameMode) => void;
  onDone: () => void;
  children: React.ReactNode;
}> = ({ to, onCovered, onDone, children }) => {
  const { width: W, height: H } = useWindowDimensions();
  const { s } = useResponsive();
  // 0 = open, 1 = covered
  const [shut] = useState(() => new Animated.Value(0));
  const [title] = useState(() => new Animated.Value(0));
  const calls = useRef({ onCovered, onDone });
  useEffect(() => { calls.current = { onCovered, onDone }; });

  useEffect(() => {
    if (!to) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    shut.setValue(0);
    title.setValue(0);
    Animated.timing(shut, { toValue: 1, duration: CLOSE_MS, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }).start(() => {
      if (!live) return;
      calls.current.onCovered(to);
      buzz('tick');
      Animated.spring(title, { toValue: 1, friction: 6, tension: 120, useNativeDriver: NATIVE_DRIVER }).start();
      // the new home draws and loads its pictures behind the clouds
      timer = setTimeout(() => {
        playSfx(to === 'madmax' ? 'engine_rev' : 'boat_go');
        Animated.parallel([
          Animated.timing(title, { toValue: 0, duration: 220, useNativeDriver: NATIVE_DRIVER }),
          Animated.timing(shut, { toValue: 0, duration: OPEN_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
        ]).start(() => { if (live) calls.current.onDone(); });
      }, HOLD_MS);
    });
    return () => {
      live = false;
      if (timer) clearTimeout(timer);
      shut.stopAnimation();
      title.stopAnimation();
      shut.setValue(0);
    };
  }, [to, shut, title]);

  const clouds = useMemo(() => CLOUDS.map((c) => {
    const w = Math.max(W * 0.42, H * 0.86) * c.size;
    const h = (w * 2) / 3;
    const away = c.side < 0 ? -(W * c.x + w * 0.65) : W * (1 - c.x) + w * 0.65;
    const range = { inputRange: [c.late, c.late + CLOUD_RUN], extrapolate: 'clamp' as const };
    return {
      w,
      left: W * c.x - w / 2,
      top: H * c.y - h / 2,
      transform: [
        { translateX: shut.interpolate({ ...range, outputRange: [away, 0] }) },
        { scale: shut.interpolate({ ...range, outputRange: [1.3, 1] }) },
      ],
    };
  }), [W, H, shut]);

  const look = to ? LOOK[to] : null;
  return (
    <View style={styles.root}>
      <Animated.View style={[styles.root, { transform: [{ scale: shut.interpolate({ inputRange: [0, 1], outputRange: [1, ZOOM] }) }] }]}>
        {children}
      </Animated.View>
      {to && look && (
        // (takes every touch until the clouds are gone)
        <View style={styles.cover} accessibilityViewIsModal>
          {/* closes the last small gaps between the clouds */}
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: shut.interpolate({ inputRange: [0.66, 0.95], outputRange: [0, 1], extrapolate: 'clamp' }) }]}>
            <LinearGradient colors={look.sky} style={StyleSheet.absoluteFill} />
          </Animated.View>
          {clouds.map((c, i) => (
            <Animated.View key={i} renderToHardwareTextureAndroid style={[styles.cloud, { left: c.left, top: c.top, transform: c.transform }]}>
              <Cloud mode={to} width={c.w} />
            </Animated.View>
          ))}
          <Animated.View
            style={[styles.titleBox, {
              opacity: title.interpolate({ inputRange: [0, 0.6], outputRange: [0, 1], extrapolate: 'clamp' }),
              transform: [{ scale: title.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
            }]}
          >
            <OutlineText style={{ fontSize: s(52), color: look.text, letterSpacing: 2 }} strokeWidth={s(3)}>{look.title}</OutlineText>
          </Animated.View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Android draws raised views (elevation) over zIndex: this keeps the home HUD under the clouds
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9000, elevation: 9000, overflow: 'hidden' },
  cloud: { position: 'absolute' },
  titleBox: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
});
