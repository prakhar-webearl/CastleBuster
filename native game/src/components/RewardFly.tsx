import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { HudStrokeText as OutlineText } from './GameText';
import { CoinIcon, GemIcon, WoodIcon } from './MenuIcons';
import { NATIVE_DRIVER } from '../utils/animation';
import { playSfx } from '../audio/sfx';
import { buzz } from '../utils/haptics';

export type FlyKey = 'coins' | 'wood' | 'gems';
export type FlyReward = Partial<Record<FlyKey, number>>;
/** A mounted View (what its ref holds). */
export type ViewNode = React.ComponentRef<typeof View>;
type Point = { x: number; y: number };
interface Flight { id: number; key: FlyKey; amount: number; from: Point; to: Point; delay: number }

const ICONS: Record<FlyKey, React.FC<{ size: number }>> = { coins: CoinIcon, wood: WoodIcon, gems: GemIcon };
const KEYS: FlyKey[] = ['coins', 'wood', 'gems'];
const FLY_MS = 800;
const STAGGER = 50;
const COUNT_STEPS = 12;
const COUNT_STEP_MS = 40;

const centre = (node: ViewNode | null): Promise<Point | null> =>
  new Promise((done) => {
    if (!node) done(null);
    else node.measureInWindow((x, y, w, h) => done({ x: x + w / 2, y: y + h / 2 }));
  });

const corner = (node: ViewNode | null): Promise<Point | null> =>
  new Promise((done) => {
    if (!node) done(null);
    else node.measureInWindow((x, y) => done({ x, y }));
  });

/**
 * Claimed rewards fly from where they were claimed up to their counter, which then counts up.
 * Several claims can be in the air at once. The money is already saved when this starts:
 * `pending` is only the part the counter should not show yet.
 */
export function useRewardFly() {
  const root = useRef<ViewNode>(null);
  const [counters] = useState(() => ({
    coins: React.createRef<ViewNode>(), wood: React.createRef<ViewNode>(), gems: React.createRef<ViewNode>(),
  }));
  const [bump] = useState(() => ({ coins: new Animated.Value(1), wood: new Animated.Value(1), gems: new Animated.Value(1) }));
  const [flights, setFlights] = useState<Flight[]>([]);
  const [pending, setPending] = useState<Record<FlyKey, number>>({ coins: 0, wood: 0, gems: 0 });
  const nextId = useRef(1);
  const alive = useRef(true);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    alive.current = true;
    const running = timers.current;
    return () => {
      alive.current = false;
      running.forEach(clearTimeout);
      running.clear();
    };
  }, []);
  const later = (fn: () => void, ms: number) => {
    const t = setTimeout(() => { timers.current.delete(t); fn(); }, ms);
    timers.current.add(t);
  };
  const release = (key: FlyKey, n: number) => setPending((p) => ({ ...p, [key]: Math.max(0, p[key] - n) }));

  /** Call right after a claim went through; `source` is the reward icon on the claimed card. */
  const fly = async (reward: FlyReward, source: ViewNode | null) => {
    const keys = KEYS.filter((k) => (reward[k] ?? 0) > 0);
    setPending((p) => keys.reduce((next, k) => ({ ...next, [k]: next[k] + reward[k]! }), p));
    const [origin, from, ...to] = await Promise.all([corner(root.current), centre(source), ...keys.map((k) => centre(counters[k].current))]);
    if (!alive.current) return;
    keys.forEach((key, i) => {
      const amount = reward[key]!;
      const target = to[i];
      if (!origin || !from || !target) return release(key, amount);
      const delay = i * 160;
      setFlights((f) => [...f, {
        id: nextId.current++, key, amount, delay,
        from: { x: from.x - origin.x, y: from.y - origin.y },
        to: { x: target.x - origin.x, y: target.y - origin.y },
      }]);
      // the first one drops in: the counter jumps and counts up
      later(() => {
        buzz('coins');
        playSfx(key === 'gems' ? 'gem' : 'coin');
        Animated.sequence([
          Animated.timing(bump[key], { toValue: 1.3, duration: 110, useNativeDriver: NATIVE_DRIVER }),
          Animated.spring(bump[key], { toValue: 1, friction: 4, useNativeDriver: NATIVE_DRIVER }),
        ]).start();
        const upTo = (step: number) => Math.round((amount * step) / COUNT_STEPS);
        for (let step = 1; step <= COUNT_STEPS; step++) {
          later(() => release(key, upTo(step) - upTo(step - 1)), step * COUNT_STEP_MS);
        }
      }, delay + FLY_MS * 0.95);
    });
  };

  const endFlight = (id: number) => setFlights((f) => f.filter((x) => x.id !== id));
  return { root, counters, bump, pending, fly, flights, endFlight };
}

function FlightView({ flight, size, onEnd }: { flight: Flight; size: number; onEnd: () => void }) {
  const { key, amount, from, to, delay } = flight;
  const [parts] = useState(() =>
    Array.from({ length: Math.min(8, Math.max(3, amount)) }, () => {
      const angle = Math.random() * Math.PI * 2;
      const r = size * (0.9 + Math.random() * 0.9);
      return { t: new Animated.Value(0), dx: Math.cos(angle) * r, dy: Math.sin(angle) * r };
    })
  );
  const label = useRef(new Animated.Value(0)).current;
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  useEffect(() => {
    const all = Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        ...parts.map((p, i) =>
          Animated.timing(p.t, { toValue: 1, duration: FLY_MS, delay: i * STAGGER, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE_DRIVER })
        ),
        Animated.timing(label, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
      ]),
    ]);
    all.start(({ finished }) => finished && endRef.current());
    return () => all.stop();
  }, [parts, label, delay]);

  const Icon = ICONS[key];
  const x0 = from.x - size / 2;
  const y0 = from.y - size / 2;
  return (
    <>
      {parts.map(({ t, dx, dy }, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute', left: 0, top: 0,
            opacity: t.interpolate({ inputRange: [0, 0.04, 0.94, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: t.interpolate({ inputRange: [0, 0.3, 0.4, 1], outputRange: [x0, x0 + dx, x0 + dx, to.x - size / 2] }) },
              { translateY: t.interpolate({ inputRange: [0, 0.3, 0.4, 1], outputRange: [y0, y0 + dy, y0 + dy, to.y - size / 2] }) },
              { scale: t.interpolate({ inputRange: [0, 0.3, 0.4, 1], outputRange: [0.3, 1.2, 1.1, 0.8] }) },
            ],
          }}
        >
          <Icon size={size} />
        </Animated.View>
      ))}
      {/* "+40" rising off the card (a second reward's sits under the first) */}
      <Animated.View
        style={{
          position: 'absolute', left: from.x - size * 3, width: size * 6, top: y0 + (delay ? size * 0.9 : 0), alignItems: 'center',
          opacity: label.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { translateY: label.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 1.3] }) },
            { scale: label.interpolate({ inputRange: [0, 0.18, 0.35, 1], outputRange: [0.4, 1.35, 1, 1] }) },
          ],
        }}
      >
        <OutlineText style={{ color: '#FFE14D', fontSize: size * 0.85 }} strokeWidth={size * 0.06}>{`+${amount}`}</OutlineText>
      </Animated.View>
    </>
  );
}

/** Draw last inside the `root` view of useRewardFly, so the icons fly over everything. */
export function RewardFlyLayer({ flights, size, onEnd }: { flights: Flight[]; size: number; onEnd: (id: number) => void }) {
  if (!flights.length) return null;
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 50, elevation: 50 }]} pointerEvents="none">
      {flights.map((f) => <FlightView key={f.id} flight={f} size={size} onEnd={() => onEnd(f.id)} />)}
    </View>
  );
}

/** Wraps a "CLAIMED" label: stamps down when `fresh` (claimed just now). */
export function ClaimStamp({ fresh, children }: { fresh: boolean; children: React.ReactNode }) {
  const t = useRef(new Animated.Value(fresh ? 0 : 1)).current;
  useEffect(() => {
    if (!fresh) return;
    const a = Animated.spring(t, { toValue: 1, friction: 5, tension: 110, useNativeDriver: NATIVE_DRIVER });
    a.start();
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View
      style={{
        marginTop: 'auto', width: '100%', alignItems: 'center',
        opacity: t.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [1.9, 1] }) }],
      }}
    >
      {children}
    </Animated.View>
  );
}
