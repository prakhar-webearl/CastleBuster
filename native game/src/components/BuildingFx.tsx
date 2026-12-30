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
/**
 * The three arena (castle) builders: each cut into a body and the arm holding its tool, on one
 * canvas. pivot = the shoulder the arm turns about; up / down = the arm's turn (deg) with the tool
 * raised and on the blow; tip = where the tool lands on the blow (share of width from the left,
 * share of height from the feet); h = height in slot units (the wide crab is drawn smaller);
 * mid = the middle of him and his work (share of width), put in the middle of the slot.
 * work: `hammer` = strikes a brick wall, `lay` = lays a brick and spreads the mortar with his
 * trowel, `drill` = drills into a stone wall. The Forge Hammer above is the Mad Max builder.
 */
const ARENA_BUILDERS: {
  work: 'hammer' | 'lay' | 'drill'; body: any; arm: any; aspect: number; pivot: { x: number; y: number };
  up: number; down: number; tip: { x: number; y: number }; h: number; mid?: number;
}[] = [
  {
    work: 'lay',
    body: require('../../assets/heroes/builder/arena/builder1_body.webp'),
    arm: require('../../assets/heroes/builder/arena/builder1_arm.webp'),
    aspect: 1.161, pivot: { x: 0.2129, y: 0.5767 }, up: 12, down: -64, tip: { x: -0.22, y: 0.44 }, h: 0.84, mid: 0.335,
  },
  {
    work: 'hammer',
    body: require('../../assets/heroes/builder/arena/builder2_body.webp'),
    arm: require('../../assets/heroes/builder/arena/builder2_arm.webp'),
    aspect: 0.7868, pivot: { x: 0.2809, y: 0.334 }, up: 20, down: -60, tip: { x: -0.083, y: 0.593 }, h: 1.16, mid: 0.42,
  },
  {
    // his big hammer rests up in one claw, the other one holds the drill
    work: 'drill',
    body: require('../../assets/heroes/builder/arena/builder3_body.webp'),
    arm: require('../../assets/heroes/builder/arena/builder3_arm.webp'),
    aspect: 390 / 507, pivot: { x: 0.765, y: 0.4414 }, up: 22, down: 33, tip: { x: 0.225, y: 0.34 }, h: 1.55, mid: 0.4,
  },
];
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
  /** Castle (arena) builds: which of the three arena builders does it (0, 1, 2). Unset = Mad Max's Forge Hammer. */
  crew?: number;
}

/** Cracks in the driller's stone wall (60 x 100), out from the hole on its right side. */
const CRACKS = ['M58 28 L46 36 L42 48', 'M58 26 L44 20 L36 8', 'M46 36 L30 40 L20 34', 'M42 48 L48 64 L40 78', 'M30 40 L22 56 L8 60'];

/** How far each spark flies, in builder heights. */
const SPARKS: [number, number][] = [[-0.2, -0.2], [-0.05, -0.32], [0.14, -0.28], [0.28, -0.12]];

/** The builder is sized by the slot (a tower's top is a tall slot). */
const slotUnit = (width: number, height: number) => Math.min(height, width * 1.1);
const BEAM = 0.16, FORGE_H = 1.6, PILL_UP = 1.1, PILL = 0.46;
/**
 * How far the top of the countdown is above the bottom of a slot being built, in the slot's own
 * units. Screens that size a castle or tank to fit leave this much room.
 */
export const getBuildRise = (width: number, height: number, crew?: number) =>
  slotUnit(width, height) * (BEAM + PILL_UP * (crew == null ? FORGE_H : ARENA_BUILDERS[((crew % 3) + 3) % 3].h) + PILL);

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
export default function BuildingFx({ width, height, progress, remSec, upgrade, crew }: Props) {
  // 0 = hammer down on the planks, 1 = raised over the shoulder
  const swing = useRef(new Animated.Value(0)).current;
  // jumps to 1 on every blow and fades: sparks, dust, planks shaking
  const hit = useRef(new Animated.Value(0)).current;
  // the drill's buzz: 0..1 very fast
  const buzz = useRef(new Animated.Value(0)).current;
  // the driller has his bit in the wall (1) or draws it back (0); the mason's trowel sliding over the mortar
  const push = useRef(new Animated.Value(0)).current;
  // the mason's next brick: 0 = over the wall, 1 = on it
  const brick = useRef(new Animated.Value(0)).current;
  const rig = crew == null ? null : ARENA_BUILDERS[((crew % 3) + 3) % 3];
  const work = rig?.work ?? 'hammer';

  useEffect(() => {
    const to = (v: Animated.Value, toValue: number, duration: number, easing = Easing.linear) =>
      Animated.timing(v, { toValue, duration, easing, useNativeDriver: NATIVE_DRIVER });
    const blow = (ms: number) => Animated.sequence([to(hit, 1, 16), to(hit, 0, ms, Easing.out(Easing.quad))]);
    const loops: Animated.CompositeAnimation[] = [];
    if (work === 'drill') {
      // draws back, throws himself at the wall, and drills with everything shaking
      loops.push(
        Animated.loop(Animated.sequence([to(buzz, 1, 32), to(buzz, 0, 32)])),
        Animated.loop(Animated.sequence([to(hit, 1, 16), to(hit, 0, 190), Animated.delay(20)])),
        Animated.loop(
          Animated.sequence([
            to(push, 0.82, 150, Easing.in(Easing.cubic)),
            to(push, 1, 1150, Easing.out(Easing.quad)),
            to(push, 0, 380, Easing.inOut(Easing.quad)),
            Animated.delay(90),
          ])
        )
      );
    } else if (work === 'lay') {
      // the next brick drops on, the trowel slaps mortar over it, spreads it to and fro, then two taps
      const slide = (v: number) => to(push, v, 170, Easing.inOut(Easing.quad));
      const tap = () => [to(swing, 0.22, 110, Easing.out(Easing.quad)), Animated.parallel([to(swing, 0, 80, Easing.in(Easing.quad)), Animated.sequence([Animated.delay(65), blow(150)])])];
      loops.push(
        Animated.loop(
          Animated.sequence([
            to(brick, 0, 1),
            Animated.parallel([
              to(swing, 1, 380, Easing.out(Easing.back(1.6))),
              Animated.sequence([Animated.delay(90), to(brick, 1, 330, Easing.bounce)]),
            ]),
            Animated.delay(60),
            to(swing, 0, 170, Easing.in(Easing.cubic)),
            Animated.parallel([blow(240), Animated.sequence([slide(1), slide(-1), slide(1), slide(-1), slide(0)])]),
            ...tap(),
            ...tap(),
            Animated.delay(120),
          ])
        )
      );
    } else {
      // heave up slowly, hang for a moment, strike fast, small bounce, breathe
      loops.push(
        Animated.loop(
          Animated.sequence([
            to(swing, 1, 480, Easing.inOut(Easing.quad)),
            Animated.delay(70),
            to(swing, 0, 150, Easing.in(Easing.cubic)),
            Animated.parallel([
              Animated.sequence([to(swing, 0.12, 80, Easing.out(Easing.quad)), to(swing, 0, 100, Easing.in(Easing.quad))]),
              blow(280),
            ]),
            Animated.delay(60),
          ])
        )
      );
    }
    loops.forEach((l) => l.start());
    return () => {
      loops.forEach((l) => l.stop());
      [swing, hit, buzz, push, brick].forEach((v) => v.setValue(0)); // (the next level's work starts clean)
    };
  }, [work, swing, hit, buzz, push, brick]);

  const unit = slotUnit(width, height);
  const beam = Math.max(5, unit * BEAM);
  // taller than the slot: he stands out above it
  const builderH = unit * (rig ? rig.h : FORGE_H);
  const builderW = builderH * (rig ? rig.aspect : ASPECT);
  // arena builders: the tool lands a little left of the middle (on the wall going up)
  const builderLeft = rig?.mid !== undefined ? width * 0.5 - rig.mid * builderW : rig ? width * 0.4 - rig.tip.x * builderW - builderW * 0.12 : width * 0.5 - builderH * 0.34;
  const builderBottom = beam - 1; // feet on the floor beam
  const layer = { position: 'absolute' as const, left: 0, top: 0, width: builderW, height: builderH };
  // the arms lead, the back follows: leans away while lifting, throws its weight in on the blow
  const lean = swing.interpolate({ inputRange: [0, 0.35, 1], outputRange: ['17deg', '5deg', '-9deg'] });
  const armSwing = swing.interpolate({ inputRange: [0, 0.35, 1], outputRange: ['20deg', '-14deg', '-58deg'] });
  // knees: sink on the blow, stretch at the top
  const stretch = swing.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.95, 1, 1.03] });
  const feetDy = (FEET_Y - 0.5) * builderH;
  // where the hammer lands, measured from the builder's box
  const hitX = rig ? builderLeft + rig.tip.x * builderW : builderLeft + builderH * 0.46;
  const hitY = rig ? builderBottom + rig.tip.y * builderH : builderBottom + builderH * 0.34;
  // arena builders: the tool arm swings from the shoulder, the whole body rocks into the blow
  const deg = (from: number, to: number) => [`${from}deg`, `${to}deg`];
  const rigArm = !rig
    ? null
    : work === 'drill'
      ? push.interpolate({ inputRange: [0, 1], outputRange: deg(rig.up, rig.down) })
      : swing.interpolate({ inputRange: [0, 0.35, 1], outputRange: [`${rig.down}deg`, `${rig.down + (rig.up - rig.down) * 0.4}deg`, `${rig.up}deg`] });
  const rigRock = work === 'drill'
    ? push.interpolate({ inputRange: [0, 1], outputRange: deg(5, -3) })
    : work === 'lay'
      ? Animated.add(swing.interpolate({ inputRange: [0, 1], outputRange: [-3, 5] }), push.interpolate({ inputRange: [-1, 1], outputRange: [-3, 3] }))
          .interpolate({ inputRange: [-10, 10], outputRange: deg(-10, 10) })
      : swing.interpolate({ inputRange: [0, 0.35, 1], outputRange: ['-4deg', '-1deg', '3deg'] });
  // the driller shakes with his drill; the mason hops as he lifts his trowel
  const rigMove = work === 'drill'
    ? [
        { translateX: Animated.add(push.interpolate({ inputRange: [0, 1], outputRange: [builderH * 0.05, 0] }), Animated.multiply(push, buzz.interpolate({ inputRange: [0, 1], outputRange: [-builderH * 0.007, builderH * 0.007] }))) },
        { translateY: Animated.multiply(push, buzz.interpolate({ inputRange: [0, 1], outputRange: [0, -builderH * 0.008] })) },
      ]
    : work === 'lay'
      ? [{ translateY: swing.interpolate({ inputRange: [0, 0.25, 0.7, 1.2], outputRange: [0, 0, -builderH * 0.07, 0] }) }]
      : [];
  // the tool itself: the bit hammers in and out, the trowel slides over the wall
  const toolMove = work === 'drill'
    ? [{ translateX: buzz.interpolate({ inputRange: [0, 1], outputRange: [builderH * 0.012, -builderH * 0.012] }) }]
    : work === 'lay'
      ? [{ translateX: push.interpolate({ inputRange: [-1, 1], outputRange: [-builderH * 0.07, builderH * 0.07] }) }]
      : [];
  const drilling = work === 'drill';
  // what the arena builder is working on, right where his tool lands: a brick wall going up
  // (hammer / trowel), or a stone wall being drilled
  const wallW = builderH * (work === 'lay' ? 0.34 : 0.26);
  const wallLeft = hitX - wallW / 2;
  const wallH = Math.max(builderH * 0.12, hitY - builderBottom + builderH * 0.01);
  const brickH = builderH * (work === 'lay' ? 0.1 : 0.07);
  const brickRows = Math.max(1, Math.round(wallH / brickH) - (work === 'lay' ? 1 : 0));
  // the stone wall: the bit goes into its right side
  const stoneW = builderH * 0.29;
  const stoneH = hitY - builderBottom + builderH * 0.12;
  // the hole in it, growing as the work goes on
  const holeR = builderH * (0.03 + 0.035 * Math.max(0, Math.min(1, progress)));
  // (nothing flies while the bit is out of the wall)
  const burst = drilling ? Animated.multiply(hit, push) : hit;
  const p = Math.max(0, Math.min(1, progress));
  const pillH = Math.max(15, Math.min(28, unit * PILL));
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

      {rig && work === 'hammer' && (
        // the brick wall being built, behind the builder's tool; jolts on every blow
        <Animated.View
          style={{
            position: 'absolute', left: wallLeft, bottom: builderBottom, width: wallW, height: wallH,
            transform: [{ translateY: hit.interpolate({ inputRange: [0, 1], outputRange: [0, builderH * 0.012] }) }],
          }}
        >
          {Array.from({ length: brickRows }, (_, r) => (
            <View key={r} style={{ flex: 1, flexDirection: 'row', marginLeft: r % 2 ? wallW * 0.18 : 0, marginRight: r % 2 ? 0 : wallW * 0.18 }}>
              <View style={[styles.brick, { flex: 1 }]} />
              <View style={[styles.brick, { flex: 1 }]} />
            </View>
          ))}
        </Animated.View>
      )}
      {work === 'lay' && (
        // the mason's wall: its top brick drops on, then the mortar goes over it
        <Animated.View
          style={{
            position: 'absolute', left: wallLeft, bottom: builderBottom, width: wallW, height: wallH,
            transform: [{ translateY: hit.interpolate({ inputRange: [0, 1], outputRange: [0, builderH * 0.014] }) }],
          }}
        >
          <Animated.View
            style={{
              flexDirection: 'row', height: wallH / (brickRows + 1), marginHorizontal: wallW * 0.09,
              opacity: brick.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
              transform: [{ translateY: brick.interpolate({ inputRange: [0, 1], outputRange: [-builderH * 0.4, 0] }) }],
            }}
          >
            <View style={[styles.brick, styles.brickNew, { flex: 1 }]} />
          </Animated.View>
          {Array.from({ length: brickRows }, (_, r) => (
            <View key={r} style={{ flex: 1, flexDirection: 'row' }}>
              <View style={[styles.brick, { flex: r % 2 ? 2 : 1 }]} />
              <View style={[styles.brick, { flex: r % 2 ? 1 : 2 }]} />
            </View>
          ))}
          <Animated.View
            style={[
              styles.mortar,
              {
                left: wallW * 0.05, right: wallW * 0.05, top: -builderH * 0.02, height: builderH * 0.04, borderRadius: builderH * 0.02,
                opacity: swing.interpolate({ inputRange: [0, 0.3, 0.45], outputRange: [1, 1, 0], extrapolate: 'clamp' }),
                transform: [{ scaleX: push.interpolate({ inputRange: [-1, 0, 1], outputRange: [1, 0.86, 1] }) }],
              },
            ]}
          />
        </Animated.View>
      )}
      {rig && rigArm ? (
        // arena builder at work: rocks on his feet, the arm with the tool moves from its joint
        <Animated.View
          style={[
            layer,
            {
              left: builderLeft, top: height - builderBottom - builderH,
              transform: [...rigMove, { translateY: feetDy }, { scaleY: stretch }, { translateY: -feetDy }, ...rotateAt({ x: 0.5, y: 1 }, builderW, builderH, rigRock)],
            },
          ]}
        >
          <Image source={rig.body} style={layer} resizeMode="stretch" />
          <Animated.View style={[layer, { transform: toolMove }]}>
            <Animated.Image source={rig.arm} style={[layer, { transform: rotateAt(rig.pivot, builderW, builderH, rigArm) }]} resizeMode="stretch" />
          </Animated.View>
        </Animated.View>
      ) : (
      /* builder at work: legs planted, torso + arms + hammer swing from the hips */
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
      )}

      {/* stack of planks he is hammering down, jolts on every blow (Forge Hammer only) */}
      {!rig && <Animated.View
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
      </Animated.View>}

      {drilling && (
        // the stone wall stands in front of the bit, so the tip goes into it; it trembles while he drills
        <Animated.View
          style={{
            position: 'absolute', left: hitX - stoneW + builderH * 0.045, bottom: builderBottom, width: stoneW, height: stoneH,
            transform: [{ translateX: Animated.multiply(push, buzz.interpolate({ inputRange: [0, 1], outputRange: [-builderH * 0.006, builderH * 0.004] })) }],
          }}
        >
          {[0, 1, 2].map((r) => (
            <View key={r} style={{ flex: 1, flexDirection: 'row' }}>
              <View style={[styles.stone, { flex: r % 2 ? 1 : 2 }]} />
              <View style={[styles.stone, { flex: r % 2 ? 2 : 1 }]} />
            </View>
          ))}
          {/* cracks run from the hole as the work goes on */}
          <Svg style={{ position: 'absolute', right: 0, top: 0 }} width={stoneW} height={stoneH} viewBox="0 0 60 100" preserveAspectRatio="none">
            <Path d={CRACKS.slice(0, 1 + Math.round(p * (CRACKS.length - 1))).join('')} stroke="#3A404A" strokeWidth={2.6} fill="none" strokeLinejoin="round" />
          </Svg>
          <View
            style={{
              position: 'absolute', right: -holeR * 0.5, bottom: hitY - builderBottom - holeR - builderH * 0.02, width: holeR * 1.5, height: holeR * 2,
              borderRadius: holeR, backgroundColor: '#23272F',
            }}
          />
        </Animated.View>
      )}

      {/* stone chips flying out of the hole (driller) */}
      {drilling &&
        [[0.06, -0.3], [0.2, -0.2], [0.26, 0.02], [0.12, 0.14], [-0.1, -0.26]].map(([dx, dy], i) => (
          <Animated.View
            key={'chip' + i}
            style={{
              position: 'absolute', left: hitX, bottom: hitY,
              width: builderH * (i % 2 ? 0.06 : 0.045), height: builderH * (i % 2 ? 0.05 : 0.036), borderRadius: 1.5,
              backgroundColor: i % 2 ? '#C9CED6' : '#7D848F',
              opacity: burst,
              transform: [
                { translateX: hit.interpolate({ inputRange: [0, 1], outputRange: [dx * builderH, 0] }) },
                { translateY: hit.interpolate({ inputRange: [0, 1], outputRange: [dy * builderH, 0] }) },
                { rotate: hit.interpolate({ inputRange: [0, 1], outputRange: [`${200 + i * 70}deg`, '0deg'] }) },
              ],
            }}
          />
        ))}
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
            opacity: work === 'lay' ? 0 : burst,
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
          left: hitX - builderH * (work === 'hammer' ? 0.2 : 0.12),
          bottom: rig ? hitY - builderH * (work === 'hammer' ? 0.08 : 0.06) : builderBottom - builderH * 0.06,
          width: builderH * (work === 'hammer' ? 0.5 : 0.3),
          height: builderH * (work === 'hammer' ? 0.16 : 0.12),
          borderRadius: 999,
          backgroundColor: drilling ? 'rgba(190, 196, 204, 0.45)' : 'rgba(214, 196, 160, 0.55)',
          opacity: burst,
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
      <View style={[styles.pillRow, { bottom: builderBottom + builderH * PILL_UP }]}>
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
  brick: { backgroundColor: '#C2683C', borderWidth: 1, borderColor: '#6E3419', borderRadius: 1.5 },
  stone: { backgroundColor: '#9AA1AB', borderWidth: 1.5, borderColor: '#4E5560', borderRadius: 3, overflow: 'hidden' },
  brickNew: { backgroundColor: '#DB7A48' },
  mortar: { position: 'absolute', backgroundColor: '#DAD5C8', borderWidth: 0.8, borderColor: '#8F897C' },
  plank: { flex: 1, backgroundColor: '#C98F4C', borderWidth: 1, borderColor: '#6B3F17', borderRadius: 1 },
  barTrack: { flex: 1, margin: 1, backgroundColor: '#3B2213', borderRadius: 2, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#7EEA72' },
  pillRow: { position: 'absolute', left: -70, right: -70, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#3A2A20', borderWidth: 1.5, borderColor: '#FFD98A', overflow: 'hidden' },
  pillTime: { alignSelf: 'stretch', justifyContent: 'center', backgroundColor: '#C2920C' },
});
