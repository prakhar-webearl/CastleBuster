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
 * share of height from the feet); h = height in slot units (the wide crab is drawn smaller).
 * The Forge Hammer above is the Mad Max builder.
 */
const ARENA_BUILDERS = [
  {
    body: require('../../assets/heroes/builder/arena/builder1_body.webp'),
    arm: require('../../assets/heroes/builder/arena/builder1_arm.webp'),
    aspect: 1.161, pivot: { x: 0.2129, y: 0.5767 }, up: 15, down: -60, tip: { x: -0.268, y: 0.533 }, h: 1.25,
  },
  {
    body: require('../../assets/heroes/builder/arena/builder2_body.webp'),
    arm: require('../../assets/heroes/builder/arena/builder2_arm.webp'),
    aspect: 0.7868, pivot: { x: 0.2809, y: 0.334 }, up: 20, down: -60, tip: { x: -0.083, y: 0.593 }, h: 1.5,
  },
  {
    // the third one drills: his drill bit buzzes into a stone block (his hammer stays at his side)
    body: require('../../assets/heroes/builder/arena/builder3_full.webp'),
    arm: null,
    drill: require('../../assets/heroes/builder/arena/builder3_drill.webp'),
    // which way the bit points (from the chuck to the tip)
    drillDir: { x: -0.78, y: 0.62 },
    aspect: 0.7498, pivot: { x: 0.5, y: 0.5 }, up: 0, down: 0, tip: { x: 0.469, y: 0.164 }, h: 1.5,
  },
] as {
  body: any; arm: any; drill?: any; drillDir?: { x: number; y: number };
  aspect: number; pivot: { x: number; y: number }; up: number; down: number; tip: { x: number; y: number }; h: number;
}[];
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
  // the driller leans in on the drill (1) and eases off (0), again and again
  const push = useRef(new Animated.Value(0)).current;
  const drilling = crew != null && !!ARENA_BUILDERS[((crew % 3) + 3) % 3].drill;

  useEffect(() => {
    if (!drilling) return;
    const to = (v: Animated.Value, toValue: number, duration: number) =>
      Animated.timing(v, { toValue, duration, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER });
    // the bit shakes non-stop; a burst of sparks and grit every moment
    const shake = Animated.loop(Animated.sequence([to(buzz, 1, 35), to(buzz, 0, 35)]));
    const bits = Animated.loop(Animated.sequence([to(hit, 1, 16), to(hit, 0, 210), Animated.delay(40)]));
    const lean = Animated.loop(
      Animated.sequence([
        Animated.timing(push, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
        Animated.delay(380),
        Animated.timing(push, { toValue: 0, duration: 360, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
        Animated.delay(120),
      ])
    );
    shake.start();
    bits.start();
    lean.start();
    return () => {
      shake.stop();
      bits.stop();
      lean.stop();
    };
  }, [drilling, buzz, hit, push]);

  useEffect(() => {
    if (drilling) return;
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
  }, [swing, hit, drilling]);

  const unit = slotUnit(width, height);
  const beam = Math.max(5, unit * BEAM);
  const rig = crew == null ? null : ARENA_BUILDERS[((crew % 3) + 3) % 3];
  // taller than the slot: he stands out above it
  const builderH = unit * (rig ? rig.h : FORGE_H);
  const builderW = builderH * (rig ? rig.aspect : ASPECT);
  // arena builders: the tool lands a little left of the middle (on the wall going up)
  const builderLeft = rig ? width * 0.4 - rig.tip.x * builderW - builderW * 0.12 : width * 0.5 - builderH * 0.34;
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
  const rigArm = rig && rig.arm
    ? swing.interpolate({ inputRange: [0, 0.35, 1], outputRange: [`${rig.down}deg`, `${rig.down + (rig.up - rig.down) * 0.4}deg`, `${rig.up}deg`] })
    : null;
  const rigRock = swing.interpolate({ inputRange: [0, 0.35, 1], outputRange: ['-4deg', '-1deg', '3deg'] });
  // what the arena builder is working on, right where his tool lands: a brick wall going up
  // (hammer / trowel), or a stone block being drilled
  const wallW = builderH * (drilling ? 0.24 : 0.26);
  const wallLeft = drilling ? hitX - wallW + builderH * 0.035 : hitX - wallW / 2;
  const wallH = Math.max(builderH * 0.12, hitY - builderBottom + (drilling ? builderH * 0.07 : builderH * 0.01));
  const brickH = builderH * 0.07;
  const brickRows = Math.max(1, Math.round(wallH / brickH));
  const drillAmp = builderH * 0.018;
  // the stone being drilled: in front of his feet, its top right under the bit's tip
  const stoneW = builderH * 0.3;
  const stoneH = Math.max(builderH * 0.08, hitY - builderBottom - builderH * 0.01);
  // the driller's lean into the drill (and its shake), shared by his body and the drill drawn over the stone
  const drillerTf = rig && rig.drillDir
    ? [
        { translateX: Animated.add(push.interpolate({ inputRange: [0, 1], outputRange: [0, builderH * 0.03 * rig.drillDir.x] }), buzz.interpolate({ inputRange: [0, 1], outputRange: [-builderH * 0.004, builderH * 0.004] })) },
        { translateY: push.interpolate({ inputRange: [0, 1], outputRange: [0, builderH * 0.025 * rig.drillDir.y] }) },
      ]
    : null;
  // the hole the drill bores, growing as the work goes on
  const holeR = builderH * (0.025 + 0.04 * Math.max(0, Math.min(1, progress)));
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

      {rig && !drilling && (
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
      {rig && rig.drill && drillerTf ? (
        // the driller: leans in on the drill and eases off, shaking with it. The stone he drills
        // stands in front of his feet, and the buzzing bit goes into its top (drawn over it).
        <>
          <Animated.View style={[layer, { left: builderLeft, top: height - builderBottom - builderH, transform: drillerTf }]}>
            <Image source={rig.body} style={layer} resizeMode="stretch" />
          </Animated.View>
          <Animated.View
            style={{
              position: 'absolute', left: hitX - stoneW / 2, bottom: builderBottom, width: stoneW, height: stoneH,
              transform: [{ translateY: hit.interpolate({ inputRange: [0, 1], outputRange: [0, builderH * 0.006] }) }],
            }}
          >
            <View style={[styles.stone, { flex: 1 }]}>
              <View style={[styles.stoneLine, { top: '45%' }]} />
            </View>
            {/* the hole being bored into its top, wider as the work goes on */}
            <View
              style={{
                position: 'absolute', left: stoneW / 2 - holeR, top: -holeR * 0.35, width: holeR * 2, height: holeR * 0.9,
                borderRadius: holeR, backgroundColor: '#2C3038', borderWidth: 1.5, borderColor: '#6B727D',
              }}
            />
          </Animated.View>
          <Animated.View style={[layer, { left: builderLeft, top: height - builderBottom - builderH, transform: drillerTf }]}>
            <Animated.Image
              source={rig.drill}
              style={[
                layer,
                {
                  transform: [
                    { translateX: buzz.interpolate({ inputRange: [0, 1], outputRange: [-drillAmp * rig.drillDir!.x, drillAmp * rig.drillDir!.x] }) },
                    { translateY: buzz.interpolate({ inputRange: [0, 1], outputRange: [-drillAmp * rig.drillDir!.y, drillAmp * rig.drillDir!.y] }) },
                  ],
                },
              ]}
              resizeMode="stretch"
            />
          </Animated.View>
        </>
      ) : rig && rigArm ? (
        // arena builder at work: rocks on his feet, the tool arm heaves up and slams down
        <Animated.View
          style={[
            layer,
            {
              left: builderLeft, top: height - builderBottom - builderH,
              transform: [{ translateY: feetDy }, { scaleY: stretch }, { translateY: -feetDy }, ...rotateAt({ x: 0.5, y: 1 }, builderW, builderH, rigRock)],
            },
          ]}
        >
          <Image source={rig.body} style={layer} resizeMode="stretch" />
          <Animated.Image source={rig.arm} style={[layer, { transform: rotateAt(rig.pivot, builderW, builderH, rigArm) }]} resizeMode="stretch" />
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

      {/* stone chips flying out of the hole (driller) */}
      {drilling &&
        [[-0.16, -0.18], [0.04, -0.24], [-0.26, -0.06]].map(([dx, dy], i) => (
          <Animated.View
            key={'chip' + i}
            style={{
              position: 'absolute', left: hitX, bottom: hitY,
              width: builderH * 0.035, height: builderH * 0.028, borderRadius: 1,
              backgroundColor: i === 1 ? '#C9CED6' : '#7D848F',
              opacity: hit,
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
          // (the driller's grit puff is small: it must not hide the bit going into the stone)
          left: hitX - builderH * (drilling ? 0.1 : 0.2),
          bottom: rig ? hitY - builderH * (drilling ? 0.03 : 0.08) : builderBottom - builderH * 0.06,
          width: builderH * (drilling ? 0.2 : 0.5),
          height: builderH * (drilling ? 0.07 : 0.16),
          borderRadius: 999,
          backgroundColor: drilling ? 'rgba(190, 196, 204, 0.45)' : 'rgba(214, 196, 160, 0.55)',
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
  stoneLine: { position: 'absolute', left: 0, right: 0, height: 1.2, backgroundColor: '#5E6570' },
  plank: { flex: 1, backgroundColor: '#C98F4C', borderWidth: 1, borderColor: '#6B3F17', borderRadius: 1 },
  barTrack: { flex: 1, margin: 1, backgroundColor: '#3B2213', borderRadius: 2, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: '#5BE04A' },
  pillRow: { position: 'absolute', left: -70, right: -70, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#3A2A20', borderWidth: 1.5, borderColor: '#FFD98A', overflow: 'hidden' },
  pillTime: { alignSelf: 'stretch', justifyContent: 'center', backgroundColor: '#F59A23' },
});
