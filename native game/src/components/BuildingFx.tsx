import React, { useEffect, useRef } from 'react';
import { formatBuildTime } from '../features/castle/buildTimes';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { GameText } from './GameText';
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
}

/** How far each spark flies, in builder heights. */
const SPARKS: [number, number][] = [[-0.2, -0.2], [-0.05, -0.32], [0.14, -0.28], [0.28, -0.12]];

/** 9 -> "00:09"; from an hour up "1h 05m". */
const clock = (sec: number) =>
  sec >= 3600 ? formatBuildTime(sec) : `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.ceil(sec) % 60).padStart(2, '0')}`;

/** Thick wooden beam with a light top edge. */
const Beam = ({ style }: { style: object }) => (
  <View style={[styles.beam, style]}>
    <View style={styles.beamLight} />
  </View>
);

/**
 * "Under construction" look for a castle floor or a war-rig box: a thick timber frame with the
 * wall still showing through it, a big builder (the Forge Hammer hero) heaving his hammer onto
 * a stack of planks, sparks and dust on every blow, and a clear countdown over his head. The
 * frame's floor beam fills up green as the work goes on.
 */
export default function BuildingFx({ width, height, progress, remSec, upgrade }: Props) {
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

  const unit = Math.min(height, width * 1.1); // (a tower's top is a tall slot)
  const beam = Math.max(5, unit * 0.16);
  // taller than the slot: he stands out above it
  const builderH = unit * 1.6;
  const builderW = builderH * ASPECT;
  const builderLeft = width * 0.5 - builderH * 0.34;
  const builderBottom = beam - 1; // feet on the floor beam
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
  const pillH = Math.max(15, Math.min(28, unit * 0.46));
  const braceW = width - beam * 2;
  const braceH = height - beam * 2;
  const spark = Math.max(2, builderH * 0.06);

  return (
    <View pointerEvents="none" style={{ width, height }}>
      {/* the wall stays visible: a light shade, with warm work light around the builder */}
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: upgrade ? 'rgba(30, 20, 14, 0.4)' : 'rgba(30, 20, 14, 0.6)' }]}>
        {[2, 1.5, 1].map((t) => (
          <View
            key={t}
            style={{
              position: 'absolute', left: width * 0.5 - (unit * t) / 2, bottom: -(unit * t) * 0.35,
              width: unit * t, height: unit * t, borderRadius: unit * t, backgroundColor: 'rgba(255, 214, 120, 0.2)',
            }}
          />
        ))}
      </View>
      {/* diagonal brace, then posts and the top beam; the ends stick out a little */}
      <View
        style={[
          styles.beam,
          {
            left: beam, top: beam - beam * 0.35, height: beam * 0.7, width: Math.hypot(braceW, braceH),
            transformOrigin: 'left center' as any, transform: [{ rotate: `${Math.atan2(braceH, braceW)}rad` }],
          },
        ]}
      />
      <Beam style={{ left: 0, top: -beam * 0.4, bottom: 0, width: beam }} />
      <Beam style={{ right: 0, top: -beam * 0.4, bottom: 0, width: beam }} />
      <Beam style={{ left: -beam * 0.4, right: -beam * 0.4, top: 0, height: beam }} />

      {/* builder at work: legs planted, torso + arms + hammer swing from the hips */}
      <Animated.View
        style={[
          layer,
          { left: builderLeft, top: height - builderBottom - builderH, transform: [{ translateY: feetDy }, { scaleY: stretch }, { translateY: -feetDy }] },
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

      {/* floor beam in front of his boots, with the progress in it */}
      <View style={[styles.beam, { left: -beam * 0.4, right: -beam * 0.4, bottom: 0, height: beam + 2 }]}>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { width: `${Math.round(p * 100)}%` }]} />
        </View>
      </View>

      {/* countdown clear of his head and of the raised hammer (wider than the slot, so it never wraps) */}
      <View style={[styles.pillRow, { bottom: builderBottom + builderH * 1.1 }]}>
        <View style={[styles.pill, { height: pillH, borderRadius: pillH * 0.3, paddingLeft: pillH * 0.22 }]}>
          <Svg width={pillH * 0.68} height={pillH * 0.68} viewBox="0 0 24 24">
            <Path d="M9 1.8h6M12 2v4M19 5.2l1.8 1.8" stroke="#FFFFFF" strokeWidth={2.8} strokeLinecap="round" />
            <Circle cx={12} cy={14} r={8} fill="none" stroke="#FFFFFF" strokeWidth={3} />
            <Path d="M12 14V9.6" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />
          </Svg>
          <View style={[styles.pillTime, { marginLeft: pillH * 0.2, paddingHorizontal: pillH * 0.22 }]}>
            <GameText style={{ color: '#FFFFFF', fontSize: pillH * 0.62, lineHeight: pillH * 0.8 }} numberOfLines={1}>{clock(remSec)}</GameText>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  beam: { position: 'absolute', backgroundColor: '#8A5730', borderWidth: 1.2, borderColor: '#55301A', borderRadius: 2, overflow: 'hidden' },
  beamLight: { position: 'absolute', left: 0, right: 0, top: 0, height: 1.5, backgroundColor: 'rgba(255, 214, 150, 0.45)' },
  plank: { flex: 1, backgroundColor: '#C98F4C', borderWidth: 1, borderColor: '#6B3F17', borderRadius: 1 },
  barTrack: { flex: 1, margin: 1, backgroundColor: '#3B2213', borderRadius: 2, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#5BE04A' },
  pillRow: { position: 'absolute', left: -70, right: -70, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#3A2A20', borderWidth: 1.5, borderColor: '#FFD98A', overflow: 'hidden' },
  pillTime: { alignSelf: 'stretch', justifyContent: 'center', backgroundColor: '#F59A23' },
});
