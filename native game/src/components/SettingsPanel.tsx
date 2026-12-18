import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGrad, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { TouchableOpacity } from './SoundTouchable';
import { HudStrokeText as OutlineText } from './GameText';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';

/**
 * Settings: a panel that slides in from the right edge (the home screen stays visible,
 * dimmed, on the left). Tap the dim area or the back arrow to slide it out again.
 */

const NATIVE = Platform.OS !== 'web';
const OPEN_MS = 260;
const CLOSE_MS = 200;

interface Props {
  open: boolean;
  onClose: () => void;
  sfxMuted: boolean;
  onToggleSfx: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  /** Extra content under the switches (how to play, testing cheats). */
  children?: React.ReactNode;
}

function SpeakerIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M3 9h4l5-4v14l-5-4H3z" fill="#FFFFFF" />
      <Path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" stroke="#FFFFFF" strokeWidth={2} fill="none" strokeLinecap="round" />
    </Svg>
  );
}
function NoteIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M9 17.5V5l11-2v12.5" stroke="#FFFFFF" strokeWidth={2.2} fill="none" strokeLinejoin="round" />
      <Rect x={3.5} y={15} width={6.5} height={5.5} rx={2.75} fill="#FFFFFF" />
      <Rect x={14.5} y={13} width={6.5} height={5.5} rx={2.75} fill="#FFFFFF" />
    </Svg>
  );
}
function BackArrow({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M10 5 3 11.5 10 18v-4c5 0 8 1.5 11 5-1-6-4-10-11-10.5z" fill="#FFFFFF" stroke="#1B2236" strokeWidth={1.2} strokeLinejoin="round" />
    </Svg>
  );
}

/** Yellow-orange pill switch with a white knob that slides. */
function Toggle({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  const { s } = useResponsive();
  const [k] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    Animated.timing(k, { toValue: on ? 1 : 0, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }).start();
  }, [k, on]);
  const W = s(50);
  const H = s(24);
  const knob = H - s(6);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      hitSlop={8}
      style={{ width: W, height: H, borderRadius: H / 2, backgroundColor: on ? '#FFB300' : '#151B2C', borderWidth: s(2), borderColor: on ? '#FFE07A' : '#5C6A8C', overflow: 'hidden' }}
    >
      <Animated.View
        style={{
          position: 'absolute', top: s(1), left: s(1), width: knob + s(4), height: knob, borderRadius: knob / 2,
          backgroundColor: '#F4F6FB', borderWidth: s(1), borderColor: '#C9D1E3',
          transform: [{ translateX: k.interpolate({ inputRange: [0, 1], outputRange: [0, W - knob - s(10)] }) }],
        }}
      />
    </Pressable>
  );
}

export default function SettingsPanel({ open, onClose, sfxMuted, onToggleSfx, musicEnabled, onToggleMusic, children }: Props) {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const { width: winW } = useWindowDimensions();
  const panelW = Math.min(winW * 0.62, s(330));
  const slant = s(34); // the panel's slanted left edge: this much wider at the bottom than at the top
  const totalW = panelW + slant;
  const edge = s(3); // light rim along the slanted edge

  // stays mounted while it slides out
  const [shown, setShown] = useState(open);
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (open) {
      setShown(true);
      anim.stopAnimation();
      Animated.timing(anim, { toValue: 1, duration: OPEN_MS, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE }).start();
    } else if (shown) {
      anim.stopAnimation();
      Animated.timing(anim, { toValue: 0, duration: CLOSE_MS, easing: Easing.in(Easing.cubic), useNativeDriver: NATIVE }).start(({ finished }) => {
        if (finished) setShown(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  if (!shown) return null;

  const slideX = anim.interpolate({ inputRange: [0, 1], outputRange: [panelW + slant + s(10), 0] });
  const rows: { key: string; icon: React.ReactNode; label: string; on: boolean; toggle: () => void }[] = [
    { key: 'sfx', icon: <SpeakerIcon size={s(22)} />, label: 'SFX', on: !sfxMuted, toggle: onToggleSfx },
    { key: 'music', icon: <NoteIcon size={s(20)} />, label: 'Music', on: musicEnabled, toggle: onToggleMusic },
  ];

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, { opacity: anim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close settings" />
      </Animated.View>

      <Animated.View style={[styles.panel, { width: totalW, transform: [{ translateX: slideX }] }]}>
        {/* one panel shape: its left edge runs from (slant, top) down to (0, bottom), with a light rim */}
        <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${totalW} 1000`} preserveAspectRatio="none" pointerEvents="none">
          <Defs>
            <SvgGrad id="pbg" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#3D4C8C" />
              <Stop offset="1" stopColor="#252F5A" />
            </SvgGrad>
          </Defs>
          <Polygon points={`${slant},0 ${totalW},0 ${totalW},1000 0,1000`} fill="url(#pbg)" />
          <Polygon points={`${slant},0 ${slant + edge},0 ${edge},1000 0,1000`} fill="#9CC0FF" />
        </Svg>
        <View style={[styles.body, { paddingLeft: slant + s(8) }]}>
          <View style={styles.header}>
            <OutlineText style={styles.title} strokeWidth={s(1.8)}>Settings</OutlineText>
            <TouchableOpacity style={styles.backBtn} onPress={onClose} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Close settings">
              <BackArrow size={s(26)} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollIn} showsVerticalScrollIndicator={false}>
            {rows.map((r) => (
              <View key={r.key} style={styles.row}>
                <View style={styles.rowIcon}>{r.icon}</View>
                <OutlineText style={styles.rowLabel} strokeWidth={s(1.3)}>{r.label}</OutlineText>
                <View style={styles.unskew}><Toggle on={r.on} onPress={r.toggle} label={r.label} /></View>
              </View>
            ))}
            {children}
          </ScrollView>
        </View>
      </Animated.View>
    </View>
  );
}

const RAW_STYLES = StyleSheet.create({
  dim: { backgroundColor: 'rgba(6,10,24,0.5)' },
  panel: { position: 'absolute', top: 0, bottom: 0, right: 0, flexDirection: 'row', zIndex: 2 },
  body: { flex: 1, paddingTop: 10, paddingRight: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, paddingLeft: 6 },
  title: { fontSize: 21, color: '#FFFFFF' },
  backBtn: {
    width: 56, height: 32, borderRadius: 7, backgroundColor: '#161C30',
    borderWidth: 2, borderColor: '#8FB0D8', alignItems: 'center', justifyContent: 'center',
  },
  scroll: { flex: 1 },
  // the rows are slanted like the panel's edge, so keep room on both sides for the slant
  scrollIn: { paddingBottom: 16, paddingHorizontal: 6, gap: 7 },
  row: {
    flexDirection: 'row', alignItems: 'center', height: 38, borderRadius: 7,
    backgroundColor: '#1A2038', borderWidth: 2, borderColor: '#5E74AE',
    borderTopColor: '#7C93CC', paddingHorizontal: 10, transform: [{ skewX: '-8deg' }],
  },
  rowIcon: { width: 26, alignItems: 'center', transform: [{ skewX: '8deg' }] },
  unskew: { transform: [{ skewX: '8deg' }] },
  rowLabel: { flex: 1, fontSize: 14, color: '#FFFFFF', marginLeft: 6, transform: [{ skewX: '8deg' }] },
});
