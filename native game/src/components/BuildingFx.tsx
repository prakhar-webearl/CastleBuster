import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { NATIVE_DRIVER } from '../utils/animation';
import { HammerIcon } from './MenuIcons';
import { CREW_PORTRAITS } from './VsMatchupBanner';

interface Props {
  width: number;
  height: number;
  /** 0..1 how far the build is */
  progress: number;
  remSec: number;
  /** Hide the countdown text (very small slots). */
  compact?: boolean;
}

const fmt = (sec: number) => (sec >= 60 ? `${Math.floor(sec / 60)}m ${sec % 60}s` : `${sec}s`);

/**
 * "Under construction" look for a castle floor or a war-rig box: wooden scaffolding, a
 * builder (the Forge Hammer hero) swinging his hammer, sparks and dust on every blow,
 * a progress bar and the time left.
 */
export default function BuildingFx({ width, height, progress, remSec, compact }: Props) {
  const swing = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // one blow every ~0.7s: wind up slowly, strike fast
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(swing, { toValue: 1, duration: 430, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(swing, { toValue: 0, duration: 140, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
        Animated.delay(130),
      ])
    );
    const hopLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(hop, { toValue: 1, duration: 350, useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(hop, { toValue: 0, duration: 350, useNativeDriver: NATIVE_DRIVER }),
      ])
    );
    loop.start();
    hopLoop.start();
    return () => {
      loop.stop();
      hopLoop.stop();
    };
  }, [swing, hop]);

  const unit = Math.min(width, height * 1.6);
  const builderH = Math.min(height * 0.78, unit * 0.62);
  const hammer = Math.max(12, builderH * 0.42);
  // sparks/dust flash right at the strike (swing back near 0)
  const strike = swing.interpolate({ inputRange: [0, 0.12, 1], outputRange: [1, 0, 0] });
  const p = Math.max(0, Math.min(1, progress));
  const plank = Math.max(3, height * 0.07);

  return (
    <View pointerEvents="none" style={[styles.root, { width, height }]}>
      {/* half-built shell behind the scaffolding */}
      <View style={[StyleSheet.absoluteFill, styles.shell]} />
      {/* rising "built" part, grows with progress */}
      <View style={[styles.built, { height: height * (0.12 + 0.88 * p) }]} />
      {/* scaffolding: two poles, three boards and a cross brace */}
      <View style={[styles.pole, { left: width * 0.06, width: plank, height }]} />
      <View style={[styles.pole, { right: width * 0.06, width: plank, height }]} />
      {[0.22, 0.55, 0.86].map((t) => (
        <View key={t} style={[styles.board, { top: height * t - plank / 2, height: plank }]} />
      ))}
      <View
        style={[
          styles.brace,
          { width: Math.hypot(width * 0.88, height * 0.64), height: Math.max(2, plank * 0.6), left: width * 0.06, top: height * 0.22, transform: [{ rotate: `${Math.atan2(height * 0.64, width * 0.88)}rad` }], transformOrigin: 'left center' as any },
        ]}
      />

      {/* builder at work */}
      <Animated.View
        style={{
          position: 'absolute',
          left: width * 0.5 - builderH * 0.62,
          bottom: height * 0.1,
          width: builderH,
          height: builderH,
          transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -builderH * 0.04] }) }],
        }}
      >
        <Image source={CREW_PORTRAITS.forge_hammer} style={{ width: '100%', height: '100%' }} resizeMode="contain" />
      </Animated.View>
      {/* swinging hammer, pivoting at the builder's hand */}
      <Animated.View
        style={{
          position: 'absolute',
          left: width * 0.5 + builderH * 0.05,
          bottom: height * 0.1 + builderH * 0.4,
          width: hammer,
          height: hammer,
          transform: [
            { translateX: -hammer / 2 },
            { translateY: hammer / 2 },
            { rotate: swing.interpolate({ inputRange: [0, 1], outputRange: ['35deg', '-70deg'] }) },
            { translateX: hammer / 2 },
            { translateY: -hammer / 2 },
          ],
        }}
      >
        <HammerIcon size={hammer} />
      </Animated.View>
      {/* sparks + dust on each blow */}
      <Animated.View
        style={{
          position: 'absolute',
          left: width * 0.5 + builderH * 0.32,
          bottom: height * 0.1 + builderH * 0.12,
          opacity: strike,
          transform: [{ scale: strike.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.25] }) }],
        }}
      >
        <Text style={{ fontSize: Math.max(10, builderH * 0.3), color: '#FFE27A' }}>✦</Text>
      </Animated.View>
      <Animated.View
        style={{
          position: 'absolute',
          left: width * 0.5 + builderH * 0.12,
          bottom: height * 0.06,
          width: builderH * 0.5,
          height: builderH * 0.18,
          borderRadius: 999,
          backgroundColor: 'rgba(214, 196, 160, 0.55)',
          opacity: strike,
          transform: [{ scaleX: strike.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.3] }) }],
        }}
      />

      {/* progress + time */}
      <View style={[styles.barTrack, { height: Math.max(4, height * 0.08) }]}>
        <View style={[styles.barFill, { width: `${Math.round(p * 100)}%` }]} />
      </View>
      {!compact && (
        <View style={styles.timePill}>
          <Text style={[styles.timeText, { fontSize: Math.max(9, Math.min(14, height * 0.16)) }]}>⏱ {fmt(remSec)}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden', borderRadius: 6 },
  shell: { backgroundColor: 'rgba(40, 26, 12, 0.72)', borderWidth: 2, borderColor: '#FFC93C', borderStyle: 'dashed', borderRadius: 6 },
  built: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(120, 82, 40, 0.55)' },
  pole: { position: 'absolute', top: 0, backgroundColor: '#8A5A2B', borderWidth: 1, borderColor: '#2A1608' },
  board: { position: 'absolute', left: 0, right: 0, backgroundColor: '#B07A3E', borderWidth: 1, borderColor: '#2A1608' },
  brace: { position: 'absolute', backgroundColor: '#9A6631', borderWidth: 1, borderColor: '#2A1608' },
  barTrack: { position: 'absolute', left: '8%', right: '8%', bottom: 3, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 999, overflow: 'hidden', borderWidth: 1, borderColor: '#0A0704' },
  barFill: { height: '100%', backgroundColor: '#4ADE80' },
  timePill: { position: 'absolute', top: 3, alignSelf: 'center', backgroundColor: 'rgba(10, 7, 4, 0.78)', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  timeText: { color: '#FFE8B0', fontWeight: '900' },
});
