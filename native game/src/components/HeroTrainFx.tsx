import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';
import { NATIVE_DRIVER } from '../utils/animation';

/**
 * "This hero is being upgraded" look, shown for as long as the training timer runs:
 * - HeroTrainFx wraps the big hero: turning light rays, energy rings that climb his body
 *   (half behind him, half in front), green arrows and sparks rising, and he pumps with power.
 * - TrainCardFx is the small version that lies over a hero card or portrait.
 * - TrainBar is a golden bar with a light running through it.
 */

/** 0..1 over and over while `active`. */
function useLoop(active: boolean, duration: number) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return;
    t.setValue(0);
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }));
    loop.start();
    return () => loop.stop();
  }, [active, duration, t]);
  return t;
}

/** The same 0..1 loop, started `p` (0..1) further along. */
const shifted = (t: Animated.Value, p: number): Animated.AnimatedInterpolation<number> =>
  p <= 0
    ? t.interpolate({ inputRange: [0, 1], outputRange: [0, 1] })
    : t.interpolate({ inputRange: [0, 1 - p, 1 - p + 0.0001, 1], outputRange: [p, 1, 0, p] });

/** Comes in, stays, goes out. */
const FADE = { inputRange: [0, 0.18, 0.7, 1], outputRange: [0, 1, 1, 0] };

const UpArrow = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 2 22 13h-5.5v9h-9v-9H2z" fill="#7BE52A" stroke="#1F5E12" strokeWidth={2} strokeLinejoin="round" />
  </Svg>
);
export const Spark = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 0 15 9 24 12 15 15 12 24 9 15 0 12 9 9Z" fill="#FFE98A" />
  </Svg>
);

export const RAYS = Array.from({ length: 10 }, (_, i) => {
  const a = (i / 10) * Math.PI * 2;
  const at = (da: number) => `${(50 + Math.cos(a + da) * 50).toFixed(1)},${(50 + Math.sin(a + da) * 50).toFixed(1)}`;
  return `50,50 ${at(-0.12)} ${at(0.12)}`;
});
const RING_PHASES = [0, 0.5];
/** x (in hero heights from the middle), size, phase */
const ARROWS: [number, number, number][] = [[-0.62, 0.15, 0], [0.6, 0.17, 0.35], [-0.46, 0.11, 0.6], [0.47, 0.11, 0.82]];
const SPARKS: [number, number, number][] = [[-0.3, 0.09, 0.15], [0.32, 0.08, 0.5], [-0.72, 0.07, 0.75], [0.74, 0.08, 0.1], [0.06, 0.07, 0.9]];

export function HeroTrainFx({ active, width, height, children }: { active: boolean; width: number; height: number; children: React.ReactNode }) {
  const t = useLoop(active, 2400);
  const spin = useLoop(active, 12000);
  const ringW = height * 1.02;
  const ringH = ringW * 0.3;
  const rays = height * 1.16;

  // one half of a ring; the back half is drawn before the hero, the front half after him
  const ring = (front: boolean) =>
    RING_PHASES.map((p) => {
      const q = shifted(t, p);
      return (
        <Animated.View
          key={`${front}-${p}`}
          pointerEvents="none"
          style={{
            position: 'absolute', left: (width - ringW) / 2, bottom: -ringH * 0.3, width: ringW, height: ringH,
            opacity: q.interpolate(FADE),
            transform: [
              { translateY: q.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.86] }) },
              { scale: q.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.75, 1, 0.62] }) },
            ],
          }}
        >
          <Svg width={ringW} height={ringH} viewBox="0 0 100 30">
            {[['rgba(123,229,42,0.35)', 6], ['#B6FF5C', 2.2]].map(([c, w]) => (
              <Path key={String(c)} d={front ? 'M4 15 A46 11 0 0 0 96 15' : 'M4 15 A46 11 0 0 1 96 15'} fill="none" stroke={String(c)} strokeWidth={Number(w)} strokeLinecap="round" />
            ))}
          </Svg>
        </Animated.View>
      );
    });
  const riser = (kind: 'arrow' | 'spark', [x, k, p]: [number, number, number], i: number) => {
    const q = shifted(t, p);
    const size = height * k;
    return (
      <Animated.View
        key={`${kind}${i}`}
        pointerEvents="none"
        style={{
          position: 'absolute', left: width / 2 + x * height - size / 2, bottom: height * 0.06,
          opacity: q.interpolate(FADE),
          transform: [{ translateY: q.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.78] }) }],
        }}
      >
        {kind === 'arrow' ? <UpArrow size={size} /> : <Spark size={size} />}
      </Animated.View>
    );
  };

  return (
    <View style={{ width, height }}>
      {active && (
        <>
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute', left: (width - rays) / 2, top: (height - rays) / 2, width: rays, height: rays, opacity: 0.26,
              transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
            }}
          >
            <Svg width={rays} height={rays} viewBox="0 0 100 100">
              {RAYS.map((pts) => <Polygon key={pts} points={pts} fill="#FFE27A" />)}
            </Svg>
          </Animated.View>
          {[1.05, 0.78, 0.5].map((k) => (
            <Animated.View
              key={k}
              pointerEvents="none"
              style={{
                position: 'absolute', left: (width - height * k) / 2, top: (height - height * k) / 2, width: height * k, height: height * k,
                borderRadius: height, backgroundColor: 'rgba(255,214,90,0.16)',
                transform: [{ scale: t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0.94, 1.08, 0.94, 1.08, 0.94] }) }],
              }}
            />
          ))}
          {ring(false)}
        </>
      )}
      {/* he pumps with power, feet staying on the ground */}
      <Animated.View
        style={
          active
            ? {
                transform: [
                  { translateY: t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -height * 0.02, 0, -height * 0.02, 0] }) },
                  { scale: t.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [1, 1.04, 1, 1.04, 1] }) },
                ],
              }
            : null
        }
      >
        {children}
      </Animated.View>
      {active && (
        <>
          {ring(true)}
          {ARROWS.map((a, i) => riser('arrow', a, i))}
          {SPARKS.map((a, i) => riser('spark', a, i))}
        </>
      )}
    </View>
  );
}

/** Lies over a hero card (the parent clips it): arrows rising and a golden frame that breathes. */
export function TrainCardFx({ width, height, radius = 5, arrowsW = width, part }: { /** Only the frame (to lie behind a picture that rises out of the card) or only the arrows. */ part?: 'frame' | 'arrows'; width: number; height: number; radius?: number; /** The arrows rise over this much of its left side (clear of a text). */ arrowsW?: number }) {
  const t = useLoop(true, 1900);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {part !== 'frame' && ([[0.17, 0.2, 0], [0.83, 0.2, 0.45], [0.7, 0.14, 0.75], [0.3, 0.14, 0.3]] as const).map(([x, k, p]) => {
        const q = shifted(t, p);
        const size = arrowsW * k;
        return (
          <Animated.View
            key={x}
            style={{
              position: 'absolute', left: arrowsW * x - size / 2, bottom: height * 0.16,
              opacity: q.interpolate(FADE),
              transform: [{ translateY: q.interpolate({ inputRange: [0, 1], outputRange: [0, -height * 0.6] }) }],
            }}
          >
            <UpArrow size={size} />
          </Animated.View>
        );
      })}
      {part !== 'arrows' && <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            borderWidth: Math.max(2, width * 0.035), borderRadius: radius, borderColor: '#FFD23A',
            opacity: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.35, 1, 0.35] }),
          },
        ]}
      />}
    </View>
  );
}

/** Golden fill for a progress bar (the parent clips it), with a light running through it. */
export function TrainBar({ progress }: { progress: number }) {
  const t = useLoop(true, 1500);
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.max(4, Math.min(100, progress * 100))}%`,
        backgroundColor: '#FFC321', borderBottomWidth: 3, borderBottomColor: '#D98E00', borderRadius: 2, overflow: 'hidden',
      }}
    >
      <Animated.View
        style={{
          position: 'absolute', top: -4, bottom: -4, left: 0, width: 18, backgroundColor: 'rgba(255,255,255,0.55)',
          transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-30, 320] }) }, { skewX: '-20deg' }],
        }}
      />
    </View>
  );
}
