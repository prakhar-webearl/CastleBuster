import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, GestureResponderEvent, ImageSourcePropType, View } from 'react-native';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';
import { playSfx, type SfxName } from '../audio/sfx';
import { buzz } from '../utils/haptics';
import { NATIVE_DRIVER } from '../utils/animation';
import { CASTLE_SHOOT_URIS } from '../game/castleShootSprites';
import { MADMAX_SHOOT_URIS } from '../game/madmaxWeaponSprites';
import type { AmmoType } from '../types/game';

/**
 * Home page: tap a walking or swimming hero and its power comes out of it. Its body lights up, energy runs
 * into its hand, its battle weapon grows there, and it lets go the way it does in battle (arc,
 * bouncing bomb, three arrows...): up into the open sky beside the castle or tank, where it bursts
 * with its own effect. It never bursts over the castle or tank itself.
 * The fire, smoke, sparks, ice, water... are film strips made from the battle's own hit effect
 * (scripts/build_hero_fx.py). Nothing is written on screen. The hero keeps walking underneath.
 */
type Throw = 'lob' | 'bounce' | 'multi' | 'sky' | 'fire' | 'smash';
type Element = 'fire' | 'ice' | 'magic' | 'gold' | 'water' | 'sand' | 'shine' | 'volt';
interface Power {
  how: Throw;
  color: string;
  fx: Element;
  hit: SfxName;
  /** Weapon width (design units) and its width / height. */
  size: number;
  ar: number;
  /** Tumbles in the air instead of pointing along its path. */
  spin?: boolean;
  /** Healing: green crosses rise from the hero. */
  heal?: boolean;
}

const POWERS: Partial<Record<AmmoType, Power>> = {
  // Arena crew
  iron_ball: { how: 'lob', color: '#8FB4D9', fx: 'fire', hit: 'hit_iron', size: 34, ar: 128 / 87 },
  goblin_bomber: { how: 'bounce', color: '#FF8A3D', fx: 'fire', hit: 'hit_explosion', size: 26, ar: 118 / 128, spin: true },
  archer: { how: 'multi', color: '#FFE063', fx: 'gold', hit: 'hit_arrow', size: 38, ar: 128 / 30 },
  wizard: { how: 'sky', color: '#B98BFF', fx: 'magic', hit: 'hit_magic', size: 44, ar: 128 / 62 },
  frost_golem: { how: 'lob', color: '#8BE3FF', fx: 'ice', hit: 'hit_frost', size: 34, ar: 128 / 102 },
  pyro_drake: { how: 'fire', color: '#FF9A3D', fx: 'fire', hit: 'hit_fire', size: 42, ar: 128 / 79 },
  // Sea heroes (they swim behind the castle; the siren also sits on its rail)
  venomfin_reaver: { how: 'lob', color: '#8CF06A', fx: 'water', hit: 'hit_water', size: 30, ar: 128 / 106, spin: true },
  kraken_corsair: { how: 'bounce', color: '#2DD4BF', fx: 'water', hit: 'hit_water', size: 40, ar: 128 / 74 },
  lurefin_siren: { how: 'lob', color: '#67E8F9', fx: 'water', hit: 'hit_water', size: 30, ar: 128 / 114 },
  // Mad Max crew
  scrap_raider: { how: 'lob', color: '#FFB347', fx: 'fire', hit: 'hit_tool', size: 32, ar: 64 / 35, spin: true },
  crome_prophet: { how: 'lob', color: '#FFFFFF', fx: 'shine', hit: 'hit_blade', size: 28, ar: 1, spin: true },
  dune_stalker: { how: 'lob', color: '#E8C27A', fx: 'sand', hit: 'hit_sand', size: 26, ar: 64 / 75, spin: true },
  water_keeper: { how: 'lob', color: '#5CC8FF', fx: 'water', hit: 'hit_water', size: 27, ar: 64 / 68, spin: true, heal: true },
  magnet_scavenger: { how: 'lob', color: '#7FB8FF', fx: 'volt', hit: 'hit_magnet', size: 27, ar: 64 / 75, spin: true },
  wardrum_bruiser: { how: 'smash', color: '#FF9466', fx: 'fire', hit: 'hit_drum', size: 31, ar: 64 / 69, spin: true },
  // New arena crew
  cactus_gunslinger: { how: 'bounce', color: '#bef264', fx: 'gold', hit: 'hit_explosion', size: 52, ar: 1.489 },
  harpy_warrior: { how: 'multi', color: '#93c5fd', fx: 'volt', hit: 'hit_arrow', size: 52, ar: 2.026 },
  lava_golem: { how: 'lob', color: '#fb923c', fx: 'fire', hit: 'hit_fire', size: 52, ar: 1.603 },
  mantis_blade: { how: 'multi', color: '#86efac', fx: 'shine', hit: 'hit_blade', size: 52, ar: 1.519 },
  mummy_pharaoh: { how: 'multi', color: '#4ade80', fx: 'magic', hit: 'hit_blade', size: 52, ar: 2.083 },
  pumpkin_scarecrow: { how: 'bounce', color: '#a855f7', fx: 'fire', hit: 'hit_explosion', size: 52, ar: 1.475 },
  scorpion_queen: { how: 'multi', color: '#c084fc', fx: 'magic', hit: 'hit_blade', size: 52, ar: 2.193 },
  sea_queen: { how: 'lob', color: '#67e8f9', fx: 'water', hit: 'hit_water', size: 52, ar: 1.241 },
  sea_witch: { how: 'sky', color: '#e879f9', fx: 'magic', hit: 'hit_magic', size: 52, ar: 0.990 },
  serpent_harpy: { how: 'sky', color: '#a78bfa', fx: 'magic', hit: 'hit_crystal', size: 52, ar: 1.542 },
  snail_warrior: { how: 'fire', color: '#f0abfc', fx: 'fire', hit: 'hit_fire', size: 34, ar: 0.828, spin: true },
};

/** Film strips, one row of square frames each. */
const FX: Record<Element, { boom: ImageSourcePropType; charge: ImageSourcePropType; orb: ImageSourcePropType }> = {
  fire: { boom: require('../../assets/heroes/power_fx/boom_fire.webp'), charge: require('../../assets/heroes/power_fx/charge_fire.webp'), orb: require('../../assets/heroes/power_fx/orb_fire.webp') },
  ice: { boom: require('../../assets/heroes/power_fx/boom_ice.webp'), charge: require('../../assets/heroes/power_fx/charge_ice.webp'), orb: require('../../assets/heroes/power_fx/orb_ice.webp') },
  magic: { boom: require('../../assets/heroes/power_fx/boom_magic.webp'), charge: require('../../assets/heroes/power_fx/charge_magic.webp'), orb: require('../../assets/heroes/power_fx/orb_magic.webp') },
  gold: { boom: require('../../assets/heroes/power_fx/boom_gold.webp'), charge: require('../../assets/heroes/power_fx/charge_gold.webp'), orb: require('../../assets/heroes/power_fx/orb_gold.webp') },
  water: { boom: require('../../assets/heroes/power_fx/boom_water.webp'), charge: require('../../assets/heroes/power_fx/charge_water.webp'), orb: require('../../assets/heroes/power_fx/orb_water.webp') },
  sand: { boom: require('../../assets/heroes/power_fx/boom_sand.webp'), charge: require('../../assets/heroes/power_fx/charge_sand.webp'), orb: require('../../assets/heroes/power_fx/orb_sand.webp') },
  shine: { boom: require('../../assets/heroes/power_fx/boom_shine.webp'), charge: require('../../assets/heroes/power_fx/charge_shine.webp'), orb: require('../../assets/heroes/power_fx/orb_shine.webp') },
  volt: { boom: require('../../assets/heroes/power_fx/boom_volt.webp'), charge: require('../../assets/heroes/power_fx/charge_volt.webp'), orb: require('../../assets/heroes/power_fx/orb_volt.webp') },
};
const HEAL = require('../../assets/heroes/power_fx/heal.webp');

// One clock (0..1) runs the whole show: the power gathers, the weapon flies, it lands, it fades.
const SHOW_MS = 2300;
const THROW_AT = 0.26;
const LAND_AT = 0.5;
/** A new tap counts once the last burst has been seen. */
const AGAIN_MS = 1700;

// The hero's own move. up = share of its height; lean is forward, drawn at half strength.
interface Pose { keys: number[]; up: number[]; wide: number[]; tall: number[]; lean: number[] }
// It leans back and trembles while the power gathers, then lets go at THROW_AT.
const FLING: Pose = {
  keys: [0, 0.07, 0.12, 0.17, 0.22, 0.26, 0.3, 0.36, 0.44, 1],
  up: [0, 0, 0, 0, 0, 0, 0.05, 0, 0, 0],
  wide: [1, 1.05, 1.02, 1.07, 1.03, 1.1, 0.93, 1.05, 1, 1],
  tall: [1, 0.96, 0.99, 0.94, 0.98, 0.91, 1.08, 0.96, 1, 1],
  lean: [0, -9, -7, -12, -10, -16, 14, 13, 0, 0],
};
const LEAP: Pose = {
  keys: [0, 0.07, 0.12, 0.17, 0.21, 0.28, 0.36, 0.42, 0.48, 1],
  up: [0, 0, 0, 0, 0, 0.36, 0.22, 0, 0, 0],
  wide: [1, 1.07, 1.04, 1.1, 1.16, 0.9, 0.96, 1.17, 1, 1],
  tall: [1, 0.94, 0.97, 0.91, 0.83, 1.12, 1.05, 0.84, 1, 1],
  lean: [0, -4, 3, -5, -8, -10, 12, 8, 0, 0],
};
const CAST: Pose = {
  keys: [0, 0.07, 0.14, 0.21, 0.26, 0.3, 0.46, 0.52, 0.6, 1],
  up: [0, 0.05, 0.12, 0.15, 0.12, 0.2, 0.18, 0, 0, 0],
  wide: [1, 1.04, 0.97, 1.02, 1.05, 0.92, 0.95, 1.12, 1, 1],
  tall: [1, 0.96, 1.04, 1, 0.96, 1.1, 1.06, 0.88, 1, 1],
  lean: [0, -3, 3, -3, -5, 6, -2, 5, 0, 0],
};
const POSE_OF: Record<Throw, Pose> = { lob: FLING, bounce: FLING, multi: FLING, fire: FLING, sky: CAST, smash: LEAP };

const STEPS = 18;
const FLY_KEYS = Array.from({ length: STEPS + 1 }, (_, i) => THROW_AT + ((LAND_AT - THROW_AT) * i) / STEPS);

/** Where the weapon is at share p of its flight to its burst at (tx, ty): x forward, y up, from the hero's feet. */
function flight(how: Throw, p: number, tx: number, ty: number, h: number, fan: number): { x: number; y: number } {
  const x0 = h * 0.22;
  const y0 = h * 0.5;
  const rise = (q: number, from: number, to: number) => from + (to - from) * (1 - (1 - q) * (1 - q)); // slows as it climbs
  const x = x0 + (tx - x0) * p;
  switch (how) {
    case 'bounce': {
      // down on the ground first, then up off the bounce
      const b = 0.3;
      const floor = h * 0.12;
      if (p < b) { const q = p / b; return { x, y: y0 + (floor - y0) * q * q }; }
      return { x, y: rise((p - b) / (1 - b), floor, ty) };
    }
    case 'multi': {
      // three arrows spread out to three points
      const ex = tx + fan * h * 0.5;
      const ey = ty + (fan ? -h * 0.14 : h * 0.22);
      return { x: x0 + (ex - x0) * p, y: rise(p, y0, ey) };
    }
    case 'sky': {
      // high over the mark, then down on it
      const peak = ty + h * 0.75;
      const up = 0.62;
      return p < up
        ? { x: x0 + (tx - x0) * (1 - (1 - p / up) ** 2), y: rise(p / up, y0, peak) }
        : { x: tx, y: peak + (ty - peak) * ((p - up) / (1 - up)) ** 2 };
    }
    case 'fire':
      return { x, y: y0 + (ty - y0) * p };
    default:
      return { x, y: rise(p, y0, ty) };
  }
}

// When each frame of a hit is drawn, in seconds after it lands (T in build_hero_fx.py).
const BOOM_T = [0.015, 0.045, 0.08, 0.12, 0.16, 0.21, 0.27, 0.33, 0.4, 0.48, 0.56, 0.65, 0.75, 0.85, 0.95];
/** Clock times where each frame starts, and the end of the last one. */
const BOOM_AT = BOOM_T.map((t, i) => LAND_AT + (i ? ((BOOM_T[i - 1] + t) / 2) * (1000 / SHOW_MS) : 0));
// The gathering: 11 frames until the throw, then 3 as it lets go.
const CHARGE_AT = Array.from({ length: 15 }, (_, i) => (i <= 11 ? 0.015 + ((THROW_AT - 0.015) * i) / 11 : THROW_AT + (i - 11) * 0.032));
/** Smaller bursts that follow the big one (bombs and fire): where (share of the hero's height), size, how much later. */
const POPS = [{ x: -0.55, y: 0.2, z: 1.05, d: 0.035 }, { x: 0.5, y: 0.38, z: 0.95, d: 0.06 }, { x: 0.22, y: -0.42, z: 0.85, d: 0.085 }];
const CROSSES = [{ x: -0.34, z: 17, d: 0 }, { x: 0.3, z: 20, d: 0.05 }, { x: 0, z: 15, d: 0.1 }];
/** Lights that follow the weapon: how far behind (clock), size, brightness. The first sits on it. */
const TRAIL = [{ d: 0, z: 1.5, o: 0.9 }, { d: 0.014, z: 1.2, o: 0.7 }, { d: 0.028, z: 1, o: 0.55 }, { d: 0.042, z: 0.8, o: 0.4 }, { d: 0.056, z: 0.6, o: 0.28 }];

/** The open sky left and right of the castle / tank: from, to (px across), and the heights in use. */
export interface HeroSky { left: [number, number]; right: [number, number]; top: number; bottom: number }

interface Props {
  id: AmmoType;
  h: number;
  s: (n: number) => number;
  /** Open sky where weapons may burst (screen px). */
  sky: HeroSky;
  /** How fast the hero walks (px a second). */
  pace: number;
  /** Which way it walks and faces: 1 = right, -1 = left. */
  dir: 1 | -1;
  /** Only the part over the water shows: it does not lean or jump, that would lift its cut edge out of the water. */
  inWater?: boolean;
  /** Height that sets the size of the burst, when `h` is only a part of the hero. */
  burstH?: number;
  children: React.ReactNode;
}

export function HeroTouch({ id, h, s, sky, pace, dir, inWater, burstH = h, children }: Props) {
  const power = POWERS[id] ?? POWERS.iron_ball!;
  const [clock] = useState(() => new Animated.Value(0));
  const [act, setAct] = useState<{ n: number; tx: number; ty: number; size: number } | null>(null);
  const box = useRef({ w: 0, h: 0 });
  const last = useRef({ n: 0, at: 0 });

  const onTap = useCallback((e: GestureResponderEvent) => {
    const now = Date.now();
    if (now - last.current.at < AGAIN_MS) return;
    last.current = { n: last.current.n + 1, at: now };
    // where the hero stands as it lets go (it keeps walking while the power gathers)
    const { pageX, pageY, locationX, locationY } = e.nativeEvent;
    // (measured along its walk, so a hero going left works the same as one going right)
    const x = (pageX - locationX + box.current.w / 2) * dir + (pace * SHOW_MS * THROW_AT) / 1000;
    const feet = pageY - locationY + box.current.h;
    // A new spot each time, ahead of the hero or above it, so it never has to turn round: in the
    // sky on its own side of the castle, or past the castle once that side is behind it.
    const ahead = x - h * 0.3;
    const near = dir === 1 ? sky.left : [-sky.right[1], -sky.right[0]];
    const far = dir === 1 ? sky.right : [-sky.left[1], -sky.left[0]];
    const [from, to] = ahead < near[1] - h * 0.8 ? near : far;
    const gap = Math.max(0, to - from);
    const size = Math.min(burstH * (power.how === 'smash' ? 2.9 : 2.4), gap * 1.5);
    const edge = Math.min(gap / 2, size * 0.34); // the burst's own half width stays inside
    const end = to - edge;
    const first = Math.min(end, Math.max(from + edge, ahead));
    const spotX = first + Math.random() * (end - first);
    const spotY = sky.top + Math.random() * Math.max(0, sky.bottom - sky.top);
    buzz('tick');
    setAct({ n: last.current.n, tx: spotX - x, ty: feet - spotY, size });
  }, [burstH, dir, h, pace, power.how, sky]);

  const hitSound = power.hit;
  useEffect(() => {
    if (!act) return undefined;
    clock.setValue(0);
    const run = Animated.timing(clock, { toValue: 1, duration: SHOW_MS, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER });
    run.start(({ finished }) => { if (finished) setAct(null); });
    const thrown = setTimeout(() => playSfx(`shot_${id}` as SfxName), SHOW_MS * THROW_AT);
    const landed = setTimeout(() => { playSfx(hitSound); buzz('hit'); }, SHOW_MS * LAND_AT);
    return () => { clearTimeout(thrown); clearTimeout(landed); run.stop(); };
  }, [act, clock, hitSound, id]);

  // (clamped: the weapon waits in the hand until its flight starts)
  const on = (keys: number[], out: number[] | string[]) => clock.interpolate({ inputRange: keys, outputRange: out as number[], extrapolate: 'clamp' });
  const pose = POSE_OF[power.how];

  /** Plays a film strip: frame i shows from at[i] to at[i + 1]. (x, y) is its middle, y up from the feet. */
  const film = (key: string, src: ImageSourcePropType, count: number, at: number[], w: number, tall: number, x: number, y: number, o: { from?: number; opacity?: number; transform?: object[] } = {}) => {
    const plays = at.length - 1;
    const keys: number[] = [];
    const out: number[] = [];
    for (let i = 0; i < plays; i++) {
      keys.push(at[i], at[i + 1] - 0.00001);
      const frame = (i + (o.from ?? 0)) % count;
      out.push(-frame * w, -frame * w);
    }
    const full = o.opacity ?? 1;
    const end = Math.min(0.9999, at[plays]);
    return (
      <Animated.View
        key={key}
        style={{
          position: 'absolute', left: x - w / 2, top: -y - tall / 2, width: w, height: tall, overflow: 'hidden',
          opacity: on([0, at[0] - 0.00001, at[0], end - 0.00001, end, 1], [0, 0, full, full, 0, 0]),
          transform: (o.transform ?? []) as never,
          transformOrigin: '50% 100%',
        }}
      >
        <Animated.Image source={src} fadeDuration={0} resizeMode="stretch" style={{ width: w * count, height: tall, transform: [{ translateX: on(keys, out) }] }} />
      </Animated.View>
    );
  };

  const show = () => {
    if (!act) return null;
    const { tx, ty, size } = act;
    const { how } = power;
    const fx = FX[power.fx];
    const w = s(power.size);
    const tall = w / power.ar;
    const uri = CASTLE_SHOOT_URIS[id] ?? MADMAX_SHOOT_URIS[id];
    const fans = how === 'multi' ? [1, 0, -1] : [0];
    const hand = { x: h * 0.22, y: h * 0.5 };

    const shots = fans.map((fan) => {
      const pts = FLY_KEYS.map((_, i) => flight(how, i / STEPS, tx, ty, h, fan));
      const turn = pts.map((_, i) => {
        if (power.spin) return `${(i / STEPS) * 540}deg`;
        const a = pts[Math.max(0, i - 1)];
        const b = pts[Math.min(STEPS, i + 1)];
        return `${(Math.atan2(-(b.y - a.y), b.x - a.x) * 180) / Math.PI}deg`;
      });
      const lit = h * (how === 'multi' ? 0.36 : 0.56);
      return (
        <React.Fragment key={`w${fan}`}>
          {TRAIL.map((t, k) => {
            const keys = FLY_KEYS.map((q) => q + t.d);
            return (
              <Animated.Image
                key={k}
                source={fx.orb}
                fadeDuration={0}
                style={{
                  position: 'absolute', left: -lit / 2, top: -lit / 2, width: lit, height: lit,
                  opacity: on([0, THROW_AT + t.d, THROW_AT + t.d + 0.01, LAND_AT, LAND_AT + 0.05, 1], [0, 0, t.o, t.o, 0, 0]),
                  transform: [
                    { translateX: on(keys, pts.map((p) => p.x)) },
                    { translateY: on(keys, pts.map((p) => -p.y)) },
                    { scale: t.z },
                  ],
                }}
              />
            );
          })}
          <Animated.Image
            source={{ uri }}
            fadeDuration={0}
            resizeMode="contain"
            style={{
              position: 'absolute', left: -w / 2, top: -tall / 2, width: w, height: tall,
              // it grows in the hand (the two side arrows only show once they fly)
              opacity: on([0, fan ? THROW_AT - 0.01 : 0.1, fan ? THROW_AT : 0.16, LAND_AT, LAND_AT + 0.01, 1], [0, 0, 1, 1, 0, 0]),
              transform: [
                { translateX: on(FLY_KEYS, pts.map((p) => p.x)) },
                { translateY: on(FLY_KEYS, pts.map((p) => -p.y)) },
                { rotate: on(FLY_KEYS, turn) },
                { scale: on([0, 0.1, THROW_AT - 0.04, THROW_AT, 1], [0.1, 0.1, 1.2, 1, 1]) },
              ],
            }}
          />
        </React.Fragment>
      );
    });

    const booms = fans.map((fan) => {
      const at = flight(how, 1, tx, ty, h, fan);
      const z = how === 'multi' ? size * 0.6 : size;
      return film(`b${fan}`, fx.boom, 14, BOOM_AT, z, z, at.x, at.y);
    });
    const origin = { position: 'absolute' as const, left: '50%' as const, bottom: 0, width: 0, height: 0 };

    return (
      <>
        {/* the shot leaves the hero: once thrown it stays in its place in the sky while the hero walks on */}
        <Animated.View
          key={`shot-${act.n}`}
          pointerEvents="none"
          style={{ ...origin, transform: [{ translateX: on([0, THROW_AT, 1], [0, 0, (-pace * dir * SHOW_MS * (1 - THROW_AT)) / 1000]) }, { scaleX: dir }] }}
        >
          {shots}
          {how === 'smash' && film('flash', FX.shine.boom, 14, BOOM_AT, size * 1.1, size * 1.1, tx, ty, { opacity: 0.8 })}
          {booms}
          {(how === 'fire' || how === 'bounce') && POPS.map((p, i) => film(`p${i}`, fx.boom, 14, BOOM_AT.map((t) => t + p.d), size * 0.42 * p.z, size * 0.42 * p.z, tx + p.x * size * 0.42, ty + p.y * size * 0.42))}
        </Animated.View>

        {/* stays with the hero */}
        <View key={`self-${act.n}`} pointerEvents="none" style={{ ...origin, transform: [{ scaleX: dir }] }}>
        {film('charge', fx.charge, 14, CHARGE_AT, h * 2, h * 2, hand.x, hand.y)}
        {power.heal && CROSSES.map((c, i) => {
          const z = s(c.z);
          return (
            <Animated.Image
              key={`h${i}`}
              source={HEAL}
              fadeDuration={0}
              style={{
                position: 'absolute', left: c.x * h - z / 2, top: -z / 2, width: z, height: z,
                opacity: on([0, LAND_AT + c.d, LAND_AT + c.d + 0.05, 0.76 + c.d, 0.88 + c.d, 1], [0, 0, 1, 1, 0, 0]),
                transform: [
                  { translateY: on([0, LAND_AT + c.d, 0.88 + c.d, 1], [-h * 0.25, -h * 0.25, -h * 1.05, -h * 1.05]) },
                  { scale: on([0, LAND_AT + c.d, LAND_AT + c.d + 0.08, 1], [0.3, 0.3, 1, 1]) },
                ],
              }}
            />
          );
        })}
        </View>
      </>
    );
  };

  const glow = h * 1.9;
  return (
    <>
      {/* the hero's own light, behind its body: fills up, flares as it lets go, dies away */}
      {act && (
        <Animated.View
          key={`glow-${act.n}`}
          pointerEvents="none"
          style={{
            position: 'absolute', left: '50%', marginLeft: -glow / 2, bottom: h * 0.5 - glow / 2, width: glow, height: glow,
            opacity: on([0, 0.1, 0.15, 0.2, THROW_AT, 0.42, 0.6, 1], [0, 0.75, 0.6, 0.95, 1, 0.5, 0, 0]),
            transform: [{ scale: on([0, 0.1, 0.15, 0.2, THROW_AT, 0.42, 0.6, 1], [0.35, 0.8, 0.72, 0.92, 1.15, 0.95, 0.7, 0.7]) }],
          }}
        >
          <Svg width={glow} height={glow} viewBox="0 0 100 100">
            <Defs>
              <RadialGradient id={`hero-glow-${id}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.95" />
                <Stop offset="0.35" stopColor={power.color} stopOpacity="0.85" />
                <Stop offset="1" stopColor={power.color} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx="50" cy="50" r="50" fill={`url(#hero-glow-${id})`} />
          </Svg>
        </Animated.View>
      )}
      <Animated.View
        pointerEvents="none"
        style={{
          transformOrigin: '50% 100%',
          transform: act
            ? [
                { translateY: on(pose.keys, pose.up.map((v) => (inWater ? 0 : -v * h))) },
                { rotate: on(pose.keys, pose.lean.map((v) => `${inWater ? 0 : v * 0.5 * dir}deg`)) },
                { scaleX: on(pose.keys, pose.wide) },
                { scaleY: on(pose.keys, pose.tall) },
              ]
            : [],
        }}
      >
        {children}
      </Animated.View>

      {show()}

      {/* Reacts as the finger lands: a press that waits for the release misses a moving hero. */}
      <View
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
        onLayout={(e) => { box.current = { w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height }; }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={onTap}
        accessibilityRole="button"
        accessibilityLabel="Show power"
      />
    </>
  );
}
