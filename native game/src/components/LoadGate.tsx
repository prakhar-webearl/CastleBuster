import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, View } from 'react-native';
import { NATIVE_DRIVER } from '../utils/animation';

/**
 * Shows a page only when its pictures are there. While they load, a page would come up in bits:
 * no background, a castle with pieces missing. Pictures inside report here with usePicture.
 */
interface Gate {
  add: (key: object) => void;
  done: (key: object) => void;
}
const GateContext = createContext<Gate | null>(null);

/** Call the returned function when the picture has loaded. Outside a LoadGate it does nothing. */
export function usePicture(): () => void {
  const gate = useContext(GateContext);
  const key = useRef({}).current;
  // (a layout effect: it is counted before it can have loaded)
  useLayoutEffect(() => {
    gate?.add(key);
    return () => gate?.done(key);
  }, [gate, key]);
  return useCallback(() => gate?.done(key), [gate, key]);
}

/** Never keep the player waiting longer than this for a picture (ms). */
const LONGEST_WAIT = 4000;

/** `ready`: anything else the page needs first (e.g. its size is known). */
export default function LoadGate({ ready = true, children }: { ready?: boolean; children: React.ReactNode }) {
  const waiting = useRef(new Set<object>()).current;
  const [loaded, setLoaded] = useState(false);
  const [late, setLate] = useState(false);
  const [covered, setCovered] = useState(true);
  const fade = useRef(new Animated.Value(0)).current;
  const gate = useMemo<Gate>(() => ({
    add: (key) => { waiting.add(key); setLoaded(false); },
    done: (key) => { if (waiting.delete(key) && waiting.size === 0) setLoaded(true); },
  }), [waiting]);
  useEffect(() => {
    if (waiting.size === 0) setLoaded(true);
    const t = setTimeout(() => setLate(true), LONGEST_WAIT);
    return () => clearTimeout(t);
  }, [waiting]);
  // once open it stays open: a piece that changes its look later keeps its old picture meanwhile
  const open = late || (loaded && ready);
  const opened = useRef(false);
  useEffect(() => {
    if (!open || opened.current || (waiting.size > 0 && !late)) return;
    opened.current = true;
    setCovered(false);
    Animated.timing(fade, { toValue: 1, duration: 140, useNativeDriver: NATIVE_DRIVER }).start();
  }, [open, late, waiting, fade]);
  return (
    <GateContext.Provider value={gate}>
      <Animated.View style={{ flex: 1, opacity: fade }}>{children}</Animated.View>
      {covered && (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <ActivityIndicator size="large" color="#FFD03B" />
        </View>
      )}
    </GateContext.Provider>
  );
}

/** A plain picture the gate waits for. */
export function GatedImage(props: React.ComponentProps<typeof Animated.Image>) {
  const done = usePicture();
  return <Animated.Image {...props} fadeDuration={0} onLoad={done} onError={done} />;
}
