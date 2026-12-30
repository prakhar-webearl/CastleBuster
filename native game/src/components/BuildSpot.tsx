import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { NATIVE_DRIVER } from '../utils/animation';
import { ResIcon } from './MenuIcons';

/** `ready` = can be built now, `wait` = not yet (builder busy, no wood...), `locked` = the blocks below are too weak. */
export type BuildSpotLook = 'ready' | 'wait' | 'locked';

const CHARCOAL = { face: ['#3A4152', '#1D212B'], rim: '#5B6478', lip: '#0A0C10', line: '#D5DCE8', fill: 'rgba(18,21,28,0.34)' } as const;
const LOOKS = {
  ready: { face: ['#A7F173', '#4CB645'], rim: '#E6FFD2', lip: '#3A8F36', line: '#A9F56B', fill: 'rgba(70,190,60,0.24)' },
  wait: CHARCOAL,
  locked: CHARCOAL,
} as const;

/** A free place on the castle or the War Rig: corner marks round it and a slanted "+" button. Fills its parent (`w` x `h` px). */
export const BuildSpot: React.FC<{ w: number; h: number; btn: number; look: BuildSpotLook }> = ({ w, h, btn, look }) => {
  const c = LOOKS[look];
  const ready = look === 'ready';
  // a place that can be built breathes a little
  const beat = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!ready) return;
    const step = (toValue: number) => Animated.timing(beat, { toValue, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE_DRIVER });
    const loop = Animated.loop(Animated.sequence([step(1), step(0)]));
    loop.start();
    return () => {
      loop.stop();
      beat.setValue(0);
    };
  }, [ready, beat]);

  const arm = Math.min(w, h) * 0.26;
  const thick = Math.max(2, btn * 0.075);
  const bar = { position: 'absolute', backgroundColor: '#FFFFFF', borderRadius: btn * 0.05 } as const;
  const long = btn * 0.52;
  const wide = btn * 0.17;
  const edge = btn * 0.045;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: c.fill, borderRadius: thick * 2 }]} />
      {CORNERS.map(({ key, at, sides, round }) => (
        <View key={key} style={[{ position: 'absolute', width: arm, height: arm, borderColor: c.line, [round]: thick * 2 }, at, ...sides.map((side) => ({ [side]: thick }))]} />
      ))}
      <Animated.View style={{ transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [1, 1.09] }) }] }}>
        <View style={{ width: btn, height: btn, borderRadius: btn * 0.22, backgroundColor: c.lip, padding: thick * 0.6, paddingBottom: thick * 1.9, transform: [{ skewX: '-6deg' }] }}>
          <LinearGradient colors={c.face} style={[styles.center, { flex: 1, borderRadius: btn * 0.17, borderWidth: Math.max(1, thick * 0.55), borderColor: c.rim }]}>
            {look === 'locked' ? (
              <ResIcon name="lock" size={btn * 0.58} style={styles.straight} />
            ) : (
              <View style={[styles.center, styles.straight]}>
                {/* dark edge under both bars, then the white plus */}
                <View style={[bar, { width: long + edge * 2, height: wide + edge * 2, backgroundColor: c.lip }]} />
                <View style={[bar, { width: wide + edge * 2, height: long + edge * 2, backgroundColor: c.lip }]} />
                <View style={[bar, { width: long, height: wide }]} />
                <View style={[bar, { width: wide, height: long }]} />
              </View>
            )}
          </LinearGradient>
        </View>
      </Animated.View>
    </View>
  );
};

const CORNERS = [
  { key: 'tl', at: { left: 0, top: 0 }, sides: ['borderLeftWidth', 'borderTopWidth'], round: 'borderTopLeftRadius' },
  { key: 'tr', at: { right: 0, top: 0 }, sides: ['borderRightWidth', 'borderTopWidth'], round: 'borderTopRightRadius' },
  { key: 'bl', at: { left: 0, bottom: 0 }, sides: ['borderLeftWidth', 'borderBottomWidth'], round: 'borderBottomLeftRadius' },
  { key: 'br', at: { right: 0, bottom: 0 }, sides: ['borderRightWidth', 'borderBottomWidth'], round: 'borderBottomRightRadius' },
] as const;

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  straight: { transform: [{ skewX: '6deg' }] },
});
