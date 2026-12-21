import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GameText, HudStrokeText as OutlineText } from './GameText';
import { CardFlip, HeroCard } from './HeroCard';
import { ResIcon } from './MenuIcons';
import { TouchableOpacity } from './SoundTouchable';
import type { GrantedCard } from '../features/units/heroCards';
import { NATIVE_DRIVER } from '../utils/animation';
import { buzz } from '../utils/haptics';
import { useResponsive } from '../utils/responsive';
import { playSfx } from '../audio/sfx';

// by chest level: wood, iron, gold, pink crystal, blue crystal (all in one frame)
const BODIES = [
  require('../../assets/common/chest/wood_body.webp'),
  require('../../assets/common/chest/steel_body.webp'),
  require('../../assets/common/chest/gold_body.webp'),
  require('../../assets/common/chest/pink_body.webp'),
  require('../../assets/common/chest/chest_body.webp'),
];
const LIDS = [
  require('../../assets/common/chest/wood_lid.webp'),
  require('../../assets/common/chest/steel_lid.webp'),
  require('../../assets/common/chest/gold_lid.webp'),
  require('../../assets/common/chest/pink_lid.webp'),
  require('../../assets/common/chest/chest_lid.webp'),
];
const INSIDE = require('../../assets/common/chest/chest_inside.webp');
const COINS = require('../../assets/common/icons/road_coins.webp');
const RATIO = 364 / 412; // all three pictures share one frame

const SHAKE_MS = 620;
const RAYS = Array.from({ length: 12 }, (_, i) => i);
// coins and gems thrown out of the chest: direction, height and turn
const SPARKS = Array.from({ length: 16 }, (_, i) => ({
  x: (i - 7.5) * 27 + ((i * 37) % 17) - 8,
  up: 95 + ((i * 53) % 80),
  turn: (i % 2 ? 1 : -1) * (160 + ((i * 41) % 200)),
  gem: i % 4 === 1,
  size: 15 + ((i * 29) % 9),
}));

/** The arena the reward comes from: its colours, and its painted picture behind everything. */
export interface RewardLook {
  bg: string;
  /** Shade over the picture. */
  shade: string;
  /** Light rays, plate line and tile frames. */
  accent: string;
  picture?: string;
}

interface RewardPopupProps {
  /** Rewards come out of a chest the player opens; without it they show at once. */
  chest: boolean;
  /** Which chest: 0 wood, 1 iron, 2 gold, 3 pink crystal, 4 blue crystal (the default). */
  tier?: number;
  look: RewardLook;
  coins: number;
  wood: number;
  gems: number;
  cards: GrantedCard[];
  onDone: () => void;
}

/** Claimed rewards, full screen. A chest drops in and opens on a tap. Everything is already saved when this shows. */
export const RewardPopup: React.FC<RewardPopupProps> = ({ chest, tier = BODIES.length - 1, look, coins, wood, gems, cards, onDone }) => {
  const LID = LIDS[Math.max(0, Math.min(LIDS.length - 1, tier))];
  const BODY = BODIES[Math.max(0, Math.min(BODIES.length - 1, tier))];
  const { s, fs } = useResponsive();
  const win = useWindowDimensions();
  const [step, setStep] = useState<'closed' | 'shaking' | 'open'>(chest ? 'closed' : 'open');
  const [drop] = useState(() => new Animated.Value(0));
  const [idle] = useState(() => new Animated.Value(0));
  const [shake] = useState(() => new Animated.Value(0));
  const [burst] = useState(() => new Animated.Value(0)); // lid, light and sparks
  const [settle] = useState(() => new Animated.Value(0)); // the chest steps back for its rewards
  const [spin] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const fall = Animated.spring(drop, { toValue: 1, friction: 5, tension: 70, useNativeDriver: NATIVE_DRIVER });
    const wiggle = Animated.loop(
      Animated.sequence([
        Animated.delay(700),
        Animated.timing(idle, { toValue: 1, duration: 420, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(idle, { toValue: 0, duration: 0, useNativeDriver: NATIVE_DRIVER }),
      ])
    );
    const turn = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 16000, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }));
    const pop = Animated.timing(burst, { toValue: 1, duration: 1000, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER });
    turn.start();
    if (chest) {
      fall.start();
      wiggle.start();
    } else pop.start();
    return () => {
      fall.stop();
      wiggle.stop();
      turn.stop();
      pop.stop();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [chest, burst, drop, idle, spin]);

  const open = () => {
    if (step !== 'closed') return;
    setStep('shaking');
    buzz('tick');
    Animated.timing(shake, { toValue: 1, duration: SHAKE_MS, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }).start();
    timer.current = setTimeout(() => {
      setStep('open');
      playSfx('unlock');
      buzz('reward');
      Animated.parallel([
        Animated.timing(burst, { toValue: 1, duration: 1000, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(settle, { toValue: 1, duration: 520, delay: 120, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE_DRIVER }),
      ]).start();
    }, SHAKE_MS);
  };

  const size = Math.min(s(190), win.height * 0.5);
  const chestH = size * RATIO;
  // closed: middle of the screen; open: smaller, under the rewards
  const closedY = win.height * 0.52 - chestH / 2;
  const openDrop = win.height * 0.19;
  const tiles = ([['coin', coins, '#FFD23F'], ['wood', wood, '#F0A35A'], ['gem', gems, '#5FD4FF']] as const).filter(([, n]) => n > 0);
  const count = tiles.length + cards.length;
  const gap = s(12);
  // without a chest there is room for bigger ones
  const itemW = Math.min(chest ? s(88) : s(count > 4 ? 100 : 122), (win.width * 0.9 - gap * (count - 1)) / Math.max(1, count));
  const rayL = win.width * 0.62;
  const rayW = rayL * 0.11;
  const isOpen = step === 'open';
  const title = !isOpen ? 'REWARD CHEST' : chest ? 'YOU GOT!' : cards.some((c) => c.isNew) ? 'NEW HERO CARD!' : 'REWARD CLAIMED!';

  const rock = (v: Animated.Value, deg: number, waves: number) =>
    v.interpolate({
      inputRange: Array.from({ length: waves * 2 + 1 }, (_, i) => i / (waves * 2)),
      outputRange: Array.from({ length: waves * 2 + 1 }, (_, i) => (i === 0 || i === waves * 2 ? '0deg' : `${i % 2 ? -deg : deg}deg`)),
    });
  const layer = { position: 'absolute' as const, left: 0, top: 0, width: size, height: chestH };

  return (
    <View style={[styles.root, { backgroundColor: look.bg }]}>
      {look.picture ? <Image source={{ uri: look.picture }} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={6} /> : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: look.shade }]} />
      {/* light behind everything, stronger once open */}
      <View pointerEvents="none" style={styles.clip}>
      <Animated.View
        pointerEvents="none"
        style={[styles.rays, {
          left: win.width / 2,
          top: win.height * 0.46,
          opacity: burst.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.1, 0.3, 0.2] }),
          transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
        }]}
      >
        {RAYS.map((i) => (
          <View
            key={i}
            style={[styles.ray, {
              left: -rayW,
              top: -rayL,
              borderLeftWidth: rayW,
              borderRightWidth: rayW,
              borderTopWidth: rayL,
              borderTopColor: look.accent,
              transformOrigin: 'bottom',
              transform: [{ rotate: `${i * 30}deg` }],
            }]}
          />
        ))}
      </Animated.View>
      </View>

      {/* black slanted plate with the arena's colour under it */}
      <View pointerEvents="none" style={[styles.title, { top: s(12) }]}>
        <View style={[styles.plate, { paddingHorizontal: s(34), paddingVertical: s(5), borderRadius: s(5), borderBottomWidth: s(4), borderColor: look.accent }]}>
          <OutlineText style={{ fontSize: fs(24), color: '#FFC21A', transform: [{ skewX: '10deg' }] }} strokeWidth={s(1.4)}>{title}</OutlineText>
        </View>
      </View>

      {/* the chest */}
      {chest && <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: (win.width - size) / 2,
          top: closedY,
          width: size,
          height: chestH,
          transform: [
            { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-win.height * 0.8, 0] }) },
            { translateY: settle.interpolate({ inputRange: [0, 1], outputRange: [0, openDrop] }) },
            { scale: settle.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }) },
            { rotate: rock(idle, 3, 3) },
            { rotate: rock(shake, 6, 7) },
            { scale: shake.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1.1, 1] }) },
          ],
        }}
      >
        <Animated.Image
          source={LID}
          style={[layer, {
            transform: [
              // flies up, then rests behind the opening, tipped back
              { translateY: burst.interpolate({ inputRange: [0, 0.14, 0.32, 1], outputRange: [0, -chestH * 0.42, -chestH * 0.11, -chestH * 0.11] }) },
              { translateX: burst.interpolate({ inputRange: [0, 0.14, 0.32, 1], outputRange: [0, size * 0.05, size * 0.02, size * 0.02] }) },
              { rotate: burst.interpolate({ inputRange: [0, 0.14, 0.32, 1], outputRange: ['0deg', '-14deg', '-2deg', '-2deg'] }) },
              { scaleY: burst.interpolate({ inputRange: [0, 0.14, 0.32, 1], outputRange: [1, 1, 0.8, 0.8] }) },
            ],
          }]}
        />
        <Animated.Image source={INSIDE} style={[layer, { opacity: burst.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 1, 1] }) }]} />
        <Image source={BODY} style={layer} />
      </Animated.View>}

      {/* white flash and thrown coins */}
      {isOpen && (
        <View pointerEvents="none" style={styles.clip}>
          <Animated.View
            style={[StyleSheet.absoluteFill, {
              backgroundColor: '#FFF6D0',
              opacity: burst.interpolate({ inputRange: [0, 0.04, 0.22, 1], outputRange: [0, 0.8, 0, 0] }),
            }]}
          />
          {SPARKS.map((p, i) => (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                left: win.width / 2 - s(p.size) / 2,
                top: win.height * 0.5,
                opacity: burst.interpolate({ inputRange: [0, 0.03, 0.75, 1], outputRange: [0, 1, 1, 0] }),
                transform: [
                  { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, s(p.x * 1.5)] }) },
                  { translateY: burst.interpolate({ inputRange: [0, 0.2, 0.42, 0.65, 1], outputRange: [0, -s(p.up * 0.8), -s(p.up), -s(p.up * 0.6), s(150)] }) },
                  { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.turn}deg`] }) },
                ],
              }}
            >
              <ResIcon name={p.gem ? 'gem' : 'coin'} size={s(p.size)} />
            </Animated.View>
          ))}
        </View>
      )}

      {/* what was inside */}
      {isOpen && (
        <View pointerEvents="none" style={[styles.row, { top: win.height * (chest ? 0.14 : 0.2), height: win.height * (chest ? 0.36 : 0.52), gap }]}>
          {tiles.map(([name, n, color], i) => (
            <Rise key={name} delay={150 + i * 130} from={win.height * 0.3}>
              <View style={[styles.tile, { width: itemW, height: itemW * 1.15, borderRadius: s(12), borderColor: color }]}>
                <View style={[styles.tileShine, { borderTopLeftRadius: s(10), borderTopRightRadius: s(10) }]} />
                {name === 'coin' ? <Image source={COINS} style={{ width: itemW * 0.62, height: itemW * 0.56 }} resizeMode="contain" /> : <ResIcon name={name} size={itemW * 0.5} />}
                <GameText style={{ fontSize: itemW * 0.22, color: '#FFFFFF' }}>{`+${n.toLocaleString()}`}</GameText>
              </View>
            </Rise>
          ))}
          {cards.map((c, i) => (
            <Rise key={c.heroId} delay={150 + (tiles.length + i) * 130} from={win.height * 0.3}>
              <CardFlip width={itemW} delay={480 + (tiles.length + i) * 160}>
                <HeroCard heroId={c.heroId} width={itemW} count={c.count} foot={c.isNew ? 'NEW HERO' : `+${c.count} CARDS`} />
              </CardFlip>
            </Rise>
          ))}
        </View>
      )}

      {isOpen ? (
        <View style={[styles.bottom, { bottom: s(12) }]}>
          <Rise delay={700 + count * 160} from={s(8)}>
            <TouchableOpacity onPress={onDone} activeOpacity={0.85} style={[styles.collect, { borderRadius: s(8) }]}>
              <LinearGradient colors={['#A6F038', '#52C41A']} style={[styles.collectFill, { paddingHorizontal: s(44), paddingVertical: s(7) }]}>
                <OutlineText style={{ fontSize: fs(18), color: '#FFFFFF', transform: [{ skewX: '6deg' }] }} strokeColor="#256B0B" strokeWidth={s(1.2)}>COLLECT</OutlineText>
              </LinearGradient>
            </TouchableOpacity>
          </Rise>
        </View>
      ) : (
        <Animated.View
          pointerEvents="none"
          style={[styles.bottom, { bottom: s(30), opacity: step === 'closed' ? drop.interpolate({ inputRange: [0, 0.9, 1, 1.5], outputRange: [0, 0, 1, 1] }) : 0 }]}
        >
          <OutlineText style={{ fontSize: fs(20), color: '#FFFFFF' }} strokeColor="#17306E" strokeWidth={s(1.4)}>TAP TO OPEN</OutlineText>
        </Animated.View>
      )}

      {/* a tap anywhere opens it */}
      {step === 'closed' && (
        <TouchableOpacity activeOpacity={1} onPress={open} style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Open the chest" />
      )}
    </View>
  );
};

/** Comes up out of the chest and grows to full size. */
const Rise: React.FC<{ delay: number; from: number; children: React.ReactNode }> = ({ delay, from, children }) => {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.spring(t, { toValue: 1, delay, friction: 7, tension: 60, useNativeDriver: NATIVE_DRIVER });
    a.start();
    return () => a.stop();
  }, [t, delay]);
  return (
    <Animated.View
      style={{
        opacity: t.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
        transform: [
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) },
          { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' },
  clip: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' },
  rays: { position: 'absolute', width: 0, height: 0 },
  ray: { position: 'absolute', width: 0, height: 0, borderLeftColor: 'transparent', borderRightColor: 'transparent' },
  title: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  plate: { backgroundColor: '#05060C', transform: [{ skewX: '-10deg' }] },
  row: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  tile: { borderWidth: 2.5, backgroundColor: '#0B1330', alignItems: 'center', justifyContent: 'center' },
  tileShine: { position: 'absolute', left: 0, right: 0, top: 0, height: '45%', backgroundColor: 'rgba(255,255,255,0.08)' },
  bottom: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  collect: { borderWidth: 2, borderColor: '#E4FFD0', overflow: 'hidden', transform: [{ skewX: '-6deg' }] },
  collectFill: { borderBottomWidth: 3, borderBottomColor: '#2B7D0C' },
});
