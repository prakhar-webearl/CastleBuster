import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GameText, HudStrokeText } from './GameText';
import { CoinIcon, TrophyIcon, WoodIcon } from './MenuIcons';
import { NATIVE_DRIVER } from '../utils/animation';
import { buzz } from '../utils/haptics';

/** What the last battle gave (or took): shown on the home screen when the player returns. */
export interface HomeRewardDelta {
  id: number;
  win: boolean;
  coins: number;
  wood: number;
  trophies: number;
}

export type RewardKey = 'coins' | 'wood' | 'trophies';
/** Counter positions, plus `source`: the Battle button the rewards burst out of. */
export type RewardTargets = Partial<Record<RewardKey | 'source', { x: number; y: number }>>;

const ICONS: Record<RewardKey, React.FC<{ size: number }>> = { coins: CoinIcon, wood: WoodIcon, trophies: TrophyIcon };
const ORDER: RewardKey[] = ['trophies', 'coins', 'wood'];
const FLY_COUNT = 7;

interface Props {
  delta: HomeRewardDelta;
  /** Where each counter sits (window coords, relative to this overlay's parent). */
  targets: RewardTargets;
  /** Fly-in started for this key: the counter should count `from -> to` over `ms`. */
  onLand: (key: RewardKey, ms: number) => void;
  onDone: () => void;
  s: (n: number) => number;
  width: number;
  height: number;
}

/**
 * Post-battle reward overlay: a card pops in the middle with the amounts, then coins /
 * wood / trophies fly up to their counters (which count up). Lost trophies drop away from
 * the trophy counter in red instead.
 */
export default function HomeRewardFx({ delta, targets, onLand, onDone, s, width, height }: Props) {
  const card = useRef(new Animated.Value(0)).current;
  const [flyers] = useState(() =>
    ORDER.flatMap((key) =>
      Array.from({ length: FLY_COUNT }, (_, i) => {
        // burst direction: mostly upward fan out of the button
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
        const r = 45 + Math.random() * 45;
        return { key, i, t: new Animated.Value(0), jx: Math.cos(ang) * r, jy: Math.sin(ang) * r };
      })
    )
  );
  const loss = useRef(new Animated.Value(0)).current;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const landRef = useRef(onLand);
  landRef.current = onLand;

  const gains = ORDER.filter((k) => delta[k] > 0);
  const lostTrophies = delta.trophies < 0 ? -delta.trophies : 0;
  const src = targets.source;
  const cx = src ? src.x : width / 2;
  const cy = src ? src.y : height * 0.42;
  // Amounts card in the middle of the screen, over the water in front of the castle: the
  // right side holds the Castle / Units buttons, which it used to cover.
  const changed = ORDER.filter((k) => delta[k] !== 0);
  const cardW = s(changed.length > 2 ? 370 : 270);
  const cardLeft = (width - cardW) / 2;
  const cardTop = Math.min(height - s(200), height * 0.5);

  useEffect(() => {
    const anims: Animated.CompositeAnimation[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];
    // 1) card pops in
    anims.push(Animated.spring(card, { toValue: 1, friction: 6, tension: 90, useNativeDriver: NATIVE_DRIVER }));
    anims[0].start();
    const FLY_AT = 750;
    const FLY_MS = 950;
    const STAGGER = 55;
    // 2) icons fly to their counters
    gains.forEach((key, gi) => {
      const start = FLY_AT + gi * 180;
      timers.push(setTimeout(() => {
        landRef.current(key, FLY_MS * 0.5 + STAGGER * FLY_COUNT + 500);
        buzz('coins'); // they drop into the counter
      }, start + FLY_MS * 0.95));
      flyers
        .filter((f) => f.key === key)
        .forEach((f) => {
          const a = Animated.sequence([
            Animated.delay(start + f.i * STAGGER),
            Animated.timing(f.t, { toValue: 1, duration: FLY_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
          ]);
          anims.push(a);
          a.start();
        });
    });
    // 3) lost trophies fall off the trophy counter
    if (lostTrophies > 0) {
      timers.push(setTimeout(() => landRef.current('trophies', 900), FLY_AT));
      const a = Animated.sequence([
        Animated.delay(FLY_AT),
        Animated.timing(loss, { toValue: 1, duration: 1300, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
      ]);
      anims.push(a);
      a.start();
    }
    // 4) card fades, overlay ends
    const total = FLY_AT + gains.length * 180 + FLY_MS + STAGGER * FLY_COUNT + 900;
    timers.push(
      setTimeout(() => {
        Animated.timing(card, { toValue: 0, duration: 260, useNativeDriver: NATIVE_DRIVER }).start();
      }, Math.max(FLY_AT + 500, total - 700))
    );
    timers.push(setTimeout(() => doneRef.current(), total));
    return () => {
      anims.forEach((a) => a.stop());
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [delta.id]);

  const trophyT = targets.trophies;
  const iconSize = s(30);

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 50 }]} pointerEvents="none">
      {/* amounts card: the popups' look (dark title tab, slanted navy card) */}
      <Animated.View
        style={{
          position: 'absolute', alignItems: 'center', left: cardLeft, top: cardTop, width: cardW, paddingTop: s(32),
          opacity: card,
          transform: [
            { translateY: card.interpolate({ inputRange: [0, 1], outputRange: [s(40), 0] }) },
            { scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) },
          ],
        }}
      >
        <View style={[styles.tab, { minWidth: s(150), height: s(34), paddingHorizontal: s(22), borderTopLeftRadius: s(10), borderTopRightRadius: s(10) }]}>
          <HudStrokeText
            style={{ fontSize: s(20), color: delta.win ? '#FFC93C' : '#FF6B5A', letterSpacing: s(0.8), transform: [{ skewX: '6deg' }] }}
            strokeWidth={s(1.6)}
            numberOfLines={1}
          >
            {delta.win ? 'Victory!' : 'Defeat'}
          </HudStrokeText>
        </View>
        <LinearGradient
          colors={['rgba(36, 46, 86, 0.96)', 'rgba(22, 28, 58, 0.97)']}
          style={[styles.card, { borderRadius: s(12), minHeight: s(66), paddingVertical: s(11), paddingHorizontal: s(14) }]}
        >
          {changed.length > 0 ? (
            <View style={[styles.row, { gap: s(9) }]}>
              {changed.map((k) => {
                const Icon = ICONS[k];
                const v = delta[k];
                return (
                  <View key={k} style={[styles.row, styles.amount, { gap: s(5), height: s(40), paddingHorizontal: s(10), borderRadius: s(8), borderColor: v > 0 ? '#4A5FA8' : '#C2473C' }]}>
                    <View style={[styles.row, { gap: s(5), transform: [{ skewX: '5deg' }] }]}>
                      <Icon size={s(26)} />
                      <HudStrokeText style={{ fontSize: s(18), color: v > 0 ? '#7CFF6B' : '#FF6B5A' }} strokeWidth={s(1.4)}>
                        {v > 0 ? `+${v}` : `${v}`}
                      </HudStrokeText>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : (
            // (left a battle with 0 trophies: nothing was won or lost)
            <View style={[styles.row, { gap: s(7), transform: [{ skewX: '5deg' }] }]}>
              <TrophyIcon size={s(26)} />
              <HudStrokeText style={{ fontSize: s(16), color: '#FFFFFF' }} strokeWidth={s(1.3)}>No trophies lost</HudStrokeText>
            </View>
          )}
        </LinearGradient>
      </Animated.View>

      {/* flying icons */}
      {flyers.map((f) => {
        const target = targets[f.key];
        if (!target || delta[f.key] <= 0) return null;
        const Icon = ICONS[f.key];
        // start inside the button, pop out to a burst point, then fly to the counter
        const x0 = cx - iconSize / 2;
        const y0 = cy - iconSize / 2;
        const xb = x0 + s(f.jx);
        const yb = y0 + s(f.jy);
        const x1 = target.x - iconSize / 2;
        const y1 = target.y - iconSize / 2;
        return (
          <Animated.View
            key={`${f.key}_${f.i}`}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              opacity: f.t.interpolate({ inputRange: [0, 0.04, 0.92, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: f.t.interpolate({ inputRange: [0, 0.3, 0.42, 1], outputRange: [x0, xb, xb, x1] }) },
                { translateY: f.t.interpolate({ inputRange: [0, 0.3, 0.42, 1], outputRange: [y0, yb, yb - s(6), y1] }) },
                { scale: f.t.interpolate({ inputRange: [0, 0.3, 0.42, 1], outputRange: [0.3, 1.2, 1.1, 0.7] }) },
              ],
            }}
          >
            <Icon size={iconSize} />
          </Animated.View>
        );
      })}

      {/* lost trophies drop away in red */}
      {lostTrophies > 0 && trophyT && (
        <Animated.View
          style={{
            position: 'absolute',
            left: trophyT.x - s(30),
            top: trophyT.y,
            width: s(60),
            alignItems: 'center',
            opacity: loss.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateY: loss.interpolate({ inputRange: [0, 1], outputRange: [0, s(70)] }) },
              { scale: loss.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0.6, 1.3, 1] }) },
            ],
          }}
        >
          <View style={[styles.row, { gap: s(3) }]}>
            <TrophyIcon size={s(18)} />
            <GameText style={{ fontSize: s(18), color: '#FF5A4A' }}>{`-${lostTrophies}`}</GameText>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tab: {
    position: 'absolute', top: 0, zIndex: 2, backgroundColor: '#060810', borderWidth: 1.5, borderBottomWidth: 0, borderColor: '#04060B',
    alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-6deg' }],
  },
  card: { width: '100%', borderWidth: 2.5, borderColor: '#080B14', alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-5deg' }] },
  amount: { backgroundColor: 'rgba(18, 24, 48, 0.72)', borderWidth: 2 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
