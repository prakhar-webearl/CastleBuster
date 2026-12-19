import React, { useEffect, useRef } from 'react';
import { formatBuildTime } from '../features/castle/buildTimes';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { AppText as Text } from './GameText';
import { NATIVE_DRIVER } from '../utils/animation';

/**
 * The Forge Hammer hero cut into moving parts. All four images share one canvas, so they
 * line up when stacked; only the rotations below pull them apart.
 */
const BUILDER = {
  legs: require('../../assets/heroes/builder/forge_legs.webp'),
  torso: require('../../assets/heroes/builder/forge_torso.webp'),
  arms: require('../../assets/heroes/builder/forge_arms.webp'),
  shoulder: require('../../assets/heroes/builder/forge_shoulder.webp'),
};
/** Canvas shape and joints, as fractions of the canvas. */
const ASPECT = 693 / 1247;
const SHOULDER = { x: 150 / 693, y: 290 / 1247 };
const HIP = { x: 295 / 693, y: 640 / 1247 };
const FEET_Y = 1235 / 1247;

/** Rotate a w x h box around a joint instead of its centre. */
const rotateAt = (joint: { x: number; y: number }, w: number, h: number, rotate: Animated.AnimatedInterpolation<string>) => {
  const dx = (joint.x - 0.5) * w;
  const dy = (joint.y - 0.5) * h;
  return [{ translateX: dx }, { translateY: dy }, { rotate }, { translateX: -dx }, { translateY: -dy }];
};

interface Props {
  /** An upgrade: the old piece stays visible behind the scaffolding. */
  upgrade?: boolean;
  width: number;
  height: number;
  /** 0..1 how far the build is */
  progress: number;
  remSec: number;
  /** Hide the countdown text (very small slots). */
  compact?: boolean;
  /** Builder size; may be taller than the slot, he then stands out above it. */
  builderHeight?: number;
  /** Where he stands, 0 (left) .. 1 (right). */
  builderAt?: number;
}

/** How far each spark flies, in builder heights. */
const SPARKS: [number, number][] = [[-0.2, -0.2], [-0.05, -0.32], [0.14, -0.28], [0.28, -0.12]];

const fmt = (sec: number) => formatBuildTime(sec);

/**
 * "Under construction" look for a castle floor or a war-rig box: wooden scaffolding, a
 * builder (the Forge Hammer hero) heaving his own hammer with his whole body onto a stack
 * of planks, sparks and dust on every blow, a progress bar and the time left.
 */
export default function BuildingFx({ width, height, progress, remSec, compact, upgrade, builderHeight, builderAt = 0.5 }: Props) {
  // 0 = hammer down on the planks, 1 = raised over the shoulder
  const swing = useRef(new Animated.Value(0)).current;
  // jumps to 1 on every blow and fades: sparks, dust, planks shaking
  const hit = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const to = (v: Animated.Value, toValue: number, duration: number, easing = Easing.linear) =>
      Animated.timing(v, { toValue, duration, easing, useNativeDriver: NATIVE_DRIVER });
    // heave up slowly, hang for a moment, strike fast, small bounce, breathe
    const loop = Animated.loop(
      Animated.sequence([
        to(swing, 1, 480, Easing.inOut(Easing.quad)),
        Animated.delay(70),
        to(swing, 0, 150, Easing.in(Easing.cubic)),
        Animated.parallel([
          Animated.sequence([to(swing, 0.12, 80, Easing.out(Easing.quad)), to(swing, 0, 100, Easing.in(Easing.quad))]),
          Animated.sequence([to(hit, 1, 16), to(hit, 0, 280, Easing.out(Easing.quad))]),
        ]),
        Animated.delay(60),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [swing, hit]);

  const unit = Math.min(width, height * 1.6);
  const builderH = builderHeight ?? Math.min(height * 0.82, unit * 0.62);
  const barH = Math.max(4, height * 0.08);
  const builderW = builderH * ASPECT;
  const builderLeft = width * builderAt - builderH * 0.34;
  const builderBottom = barH + 3; // feet just above the progress bar, never behind it
  const layer = { position: 'absolute' as const, left: 0, top: 0, width: builderW, height: builderH };
  // the arms lead, the back follows: leans away while lifting, throws its weight in on the blow
  const lean = swing.interpolate({ inputRange: [0, 0.35, 1], outputRange: ['17deg', '5deg', '-9deg'] });
  const armSwing = swing.interpolate({ inputRange: [0, 0.35, 1], outputRange: ['20deg', '-14deg', '-58deg'] });
  // knees: sink on the blow, stretch at the top
  const stretch = swing.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.95, 1, 1.03] });
  const feetDy = (FEET_Y - 0.5) * builderH;
  // where the hammer lands, measured from the builder's box
  const hitX = builderLeft + builderH * 0.46;
  const hitY = builderBottom + builderH * 0.34;
  const p = Math.max(0, Math.min(1, progress));
  const plank = Math.max(3, height * 0.07);
  const spark = Math.max(2, builderH * 0.06);

  return (
    <View pointerEvents="none" style={{ width, height }}>
      {/* only the scaffolding is clipped to the slot; the builder may rise above it */}
      <View style={[StyleSheet.absoluteFill, styles.frame]}>
      {/* half-built shell behind the scaffolding */}
      <View style={[StyleSheet.absoluteFill, styles.shell, upgrade && styles.shellUpgrade]} />
      {/* rising "built" part, grows with progress */}
      <View style={[styles.built, { height: height * (0.12 + 0.88 * p) }, upgrade && styles.builtUpgrade]} />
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

      </View>

      {/* builder at work: legs planted, torso + arms + hammer swing from the hips */}
      <Animated.View
        style={[
          layer,
          { left: builderLeft, top: undefined, bottom: builderBottom, transform: [{ translateY: feetDy }, { scaleY: stretch }, { translateY: -feetDy }] },
        ]}
      >
        <Image source={BUILDER.legs} style={layer} resizeMode="stretch" />
        <Animated.View style={[layer, { transform: rotateAt(HIP, builderW, builderH, lean) }]}>
          <Image source={BUILDER.torso} style={layer} resizeMode="stretch" />
          <Animated.Image source={BUILDER.arms} style={[layer, { transform: rotateAt(SHOULDER, builderW, builderH, armSwing) }]} resizeMode="stretch" />
          <Image source={BUILDER.shoulder} style={layer} resizeMode="stretch" />
        </Animated.View>
      </Animated.View>

      {/* stack of planks he is hammering down, jolts on every blow */}
      <Animated.View
        style={{
          position: 'absolute',
          left: builderLeft + builderH * 0.39,
          bottom: builderBottom,
          width: builderH * 0.27,
          height: builderH * 0.33,
          transform: [{ translateY: hit.interpolate({ inputRange: [0, 1], outputRange: [0, builderH * 0.035] }) }],
        }}
      >
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.plank, { marginLeft: i === 1 ? builderH * 0.03 : 0, marginRight: i === 1 ? 0 : builderH * 0.02 }]} />
        ))}
      </Animated.View>

      {/* sparks + dust on each blow */}
      {SPARKS.map(([dx, dy], i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: hitX,
            bottom: hitY,
            width: spark,
            height: spark,
            borderRadius: spark,
            backgroundColor: i % 2 ? '#FFFFFF' : '#FFD03B',
            opacity: hit,
            transform: [
              { translateX: hit.interpolate({ inputRange: [0, 1], outputRange: [dx * builderH, 0] }) },
              { translateY: hit.interpolate({ inputRange: [0, 1], outputRange: [dy * builderH, 0] }) },
            ],
          }}
        />
      ))}
      <Animated.View
        style={{
          position: 'absolute',
          left: hitX - builderH * 0.2,
          bottom: builderBottom - builderH * 0.06,
          width: builderH * 0.5,
          height: builderH * 0.16,
          borderRadius: 999,
          backgroundColor: 'rgba(214, 196, 160, 0.55)',
          opacity: hit,
          transform: [{ scaleX: hit.interpolate({ inputRange: [0, 1], outputRange: [1.4, 0.6] }) }],
        }}
      />

      {/* progress + time */}
      <View style={[styles.barTrack, { height: barH }]}>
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
  frame: { overflow: 'hidden', borderRadius: 6 },
  shell: { backgroundColor: 'rgba(150, 200, 216, 0.88)', borderWidth: 2, borderColor: '#FFC93C', borderStyle: 'dashed', borderRadius: 6 },
  shellUpgrade: { backgroundColor: 'rgba(150, 200, 216, 0.18)' },
  builtUpgrade: { backgroundColor: 'rgba(255, 201, 60, 0.22)' },
  built: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(120, 82, 40, 0.55)' },
  pole: { position: 'absolute', top: 0, backgroundColor: '#8A5A2B', borderWidth: 1, borderColor: '#6B3F17' },
  board: { position: 'absolute', left: 0, right: 0, backgroundColor: '#B07A3E', borderWidth: 1, borderColor: '#6B3F17' },
  brace: { position: 'absolute', backgroundColor: '#9A6631', borderWidth: 1, borderColor: '#6B3F17' },
  plank: { flex: 1, backgroundColor: '#C98F4C', borderWidth: 1, borderColor: '#6B3F17', borderRadius: 1 },
  barTrack: { position: 'absolute', left: '8%', right: '8%', bottom: 3, backgroundColor: '#1F5468', borderRadius: 999, overflow: 'hidden', borderWidth: 1, borderColor: '#FFFFFF' },
  barFill: { height: '100%', backgroundColor: '#4ADE80' },
  timePill: { position: 'absolute', top: 3, alignSelf: 'center', backgroundColor: 'rgba(42, 103, 126, 0.95)', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  timeText: { color: '#FFFFFF', fontWeight: '900' },
});
