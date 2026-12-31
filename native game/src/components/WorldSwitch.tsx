import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { playSfx, prepareSfx } from '../audio/sfx';
import { GameMode } from '../features/arenas/arenaRules';
import { NATIVE_DRIVER } from '../utils/animation';
import { buzz } from '../utils/haptics';

/** The two halves of the gate: oak with iron bands to Castle, a steel blast door to Mad Max. */
const GATE = {
  castle: { l: require('../../assets/backgrounds/gate_wood_l.webp'), r: require('../../assets/backgrounds/gate_wood_r.webp') },
  madmax: { l: require('../../assets/backgrounds/gate_steel_l.webp'), r: require('../../assets/backgrounds/gate_steel_r.webp') },
};
/** The pictures, in their own pixels: a half's size, and how far its outer side is from the middle of the shut gate. */
const ART = { w: 1069, h: 720, half: 920 };

const SHUT_MS = 420;
const SHAKE_MS = 240;
/** Nothing moves for this long once the new home is drawn: its pictures load behind the gate. */
const REST_MS = 90;
const OPEN_MS = 600;

/**
 * The home page with the change between Castle and Mad Max: the two halves of a gate slam shut
 * over it, the mode is swapped behind them, and they open on the new home.
 *
 * Kept light on purpose, so it is smooth on every phone: two pictures move, and the slow part
 * (drawing the new home) happens while the gate is shut and still.
 */
export const WorldSwitch: React.FC<{
  /** The mode to go to, or null when nothing is changing. */
  to: GameMode | null;
  /** The screen is fully covered: swap the mode now. */
  onCovered: (mode: GameMode) => void;
  onDone: () => void;
  children: React.ReactNode;
}> = ({ to, onCovered, onDone, children }) => {
  const { width: W, height: H } = useWindowDimensions();
  // 0 = open (off the screen), 1 = shut
  const [shut] = useState(() => new Animated.Value(0));
  // 0..1 once the halves meet
  const [hit] = useState(() => new Animated.Value(0));
  const calls = useRef({ onCovered, onDone });
  useEffect(() => { calls.current = { onCovered, onDone }; });
  const begin = useRef<(() => void) | null>(null);
  const halves = useRef(0);
  const loaded = useCallback(() => { if (++halves.current === 2) begin.current?.(); }, []);

  useEffect(() => {
    if (!to) return;
    prepareSfx(['wall_metal', 'hit_hammer', 'gate_open_madmax', 'boat_go']);
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;
    halves.current = 0;
    shut.setValue(0);
    hit.setValue(0);
    begin.current = () => {
      begin.current = null;
      if (!live) return;
      clearTimeout(timer);
      Animated.timing(shut, { toValue: 1, duration: SHUT_MS, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE_DRIVER }).start(({ finished }) => {
        if (!live || !finished) return;
        playSfx(to === 'madmax' ? 'wall_metal' : 'hit_hammer');
        buzz('bighit');
        Animated.timing(hit, { toValue: 1, duration: SHAKE_MS, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }).start((end) => {
          if (!live || !end.finished) return;
          calls.current.onCovered(to);
          // two frames later the new home is on the screen, however long this phone took to draw it
          frame = requestAnimationFrame(() => {
            frame = requestAnimationFrame(() => {
              timer = setTimeout(() => {
                playSfx(to === 'madmax' ? 'gate_open_madmax' : 'boat_go');
                Animated.timing(shut, { toValue: 0, duration: OPEN_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: NATIVE_DRIVER })
                  .start((done) => { if (live && done.finished) calls.current.onDone(); });
              }, REST_MS);
            });
          });
        });
      });
    };
    // (normally started by the pictures' onLoad, so it never comes in empty)
    timer = setTimeout(() => begin.current?.(), 250);
    return () => {
      live = false;
      begin.current = null;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      shut.stopAnimation();
      hit.stopAnimation();
    };
  }, [to, shut, hit]);

  const gate = useMemo(() => {
    // a little larger than the screen, so the shake never bares an edge (wider screens than the art: larger still)
    const k = Math.max((H * 1.05) / ART.h, (W * 1.03) / (ART.half * 2));
    const box = { width: ART.w * k, height: ART.h * k, top: (H - ART.h * k) / 2 };
    const away = W / 2 + (ART.w - ART.half) * k;
    const jolt = (a: number) => hit.interpolate({ inputRange: [0, 0.2, 0.42, 0.64, 0.84, 1], outputRange: [0, a, -a * 0.7, a * 0.4, -a * 0.18, 0] });
    return {
      l: { ...box, left: W / 2 - ART.half * k, transform: [{ translateX: shut.interpolate({ inputRange: [0, 1], outputRange: [-away, 0] }) }] },
      r: { ...box, left: W / 2 + (ART.half - ART.w) * k, transform: [{ translateX: shut.interpolate({ inputRange: [0, 1], outputRange: [away, 0] }) }] },
      shake: [{ translateX: jolt(H * 0.008) }, { translateY: jolt(H * 0.016) }],
    };
  }, [W, H, shut, hit]);

  return (
    <View style={styles.root}>
      {children}
      {to && (
        // (takes every touch until the gate is open again)
        <View style={styles.cover} accessibilityViewIsModal>
          <Animated.View style={[StyleSheet.absoluteFill, { transform: gate.shake }]}>
            <Animated.View renderToHardwareTextureAndroid style={[styles.layer, gate.l]}>
              <Image source={GATE[to].l} style={styles.picture} resizeMode="stretch" fadeDuration={0} onLoad={loaded} />
            </Animated.View>
            <Animated.View renderToHardwareTextureAndroid style={[styles.layer, gate.r]}>
              <Image source={GATE[to].r} style={styles.picture} resizeMode="stretch" fadeDuration={0} onLoad={loaded} />
            </Animated.View>
          </Animated.View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  // Android draws raised views (elevation) over zIndex: this keeps the home HUD under the gate
  cover: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9000, elevation: 9000, overflow: 'hidden' },
  layer: { position: 'absolute' },
  picture: { width: '100%', height: '100%' },
});
