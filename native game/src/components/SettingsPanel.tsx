import React, { startTransition, useEffect, useMemo, useRef, useState } from 'react';
import { useHome } from './homeState';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, LinearGradient as SvgGrad, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { SoundPressable, TouchableOpacity } from './SoundTouchable';
import { HudStrokeText as OutlineText } from './GameText';
import { ResIcon } from './MenuIcons';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';

/**
 * Settings: a dark panel that slides in from the right edge (the home screen stays visible,
 * dimmed, on the left). Its left edge is slanted and the rows follow that slant, each one a
 * little further left than the one above. Tap the dim area or the back arrow to close.
 */

const NATIVE = Platform.OS !== 'web';

interface Props {
  onClose: () => void;
  sfxMuted: boolean;
  onToggleSfx: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  hapticsOn?: boolean;
  onToggleHaptics?: () => void;
  performanceMode?: boolean;
  notificationsOn?: boolean;
  onToggleSetting?: (key: 'performance' | 'notifications') => void;
  /** Login button, over the switches. */
  account?: { text: string; onPress: () => void };
  /** Shown under the yellow How to Play button when it is tapped. */
  howToPlay?: React.ReactNode;
  /** Extra content at the bottom (testing cheats). */
  children?: React.ReactNode;
}

const W = '#FFFFFF';
function SpeakerIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M3 9h4l5-4v14l-5-4H3z" fill={W} />
      <Path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" stroke={W} strokeWidth={2} fill="none" strokeLinecap="round" />
    </Svg>
  );
}
function NoteIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M9 18V5l10-2v13" stroke={W} strokeWidth={2.2} fill="none" strokeLinejoin="round" />
      <Rect x={3.5} y={15.5} width={6.5} height={5.5} rx={2.75} fill={W} />
    </Svg>
  );
}
function PhoneShakeIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={7} y={3} width={10} height={18} rx={2} stroke={W} strokeWidth={2} fill="none" />
      <Path d="M4 8v8M20 8v8M1.5 10v4M22.5 10v4" stroke={W} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}
function BellIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 3a6 6 0 0 0-6 6v4.5L4 17h16l-2-3.5V9a6 6 0 0 0-6-6z" fill={W} />
      <Path d="M9.5 19a2.5 2.5 0 0 0 5 0z" fill={W} />
    </Svg>
  );
}
function PersonIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM3.5 21c0-4.4 3.8-7 8.5-7s8.5 2.6 8.5 7z" fill={W} />
    </Svg>
  );
}
function BatteryBoltIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={2} y={7} width={17} height={10} rx={2} stroke={W} strokeWidth={1.8} fill="none" />
      <Rect x={19.5} y={10} width={2.5} height={4} rx={1} fill={W} />
      <Path d="M11.5 8.5 7.5 12.5h3l-1 3 4-4h-3z" fill={W} />
    </Svg>
  );
}

/** Modern sliding switch: circular white thumb over a smooth bright-blue (ON) / dark-navy (OFF) track. */
function Toggle({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  const { s } = useResponsive();
  const [k] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    Animated.timing(k, { toValue: on ? 1 : 0, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [k, on]);
  const TW = s(48);
  const TH = s(24);
  const pad = s(3);
  const KH = TH - pad * 2;
  const travel = TW - KH - pad * 2;
  return (
    <SoundPressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      hitSlop={8}
      style={{
        width: TW, height: TH, borderRadius: TH / 2,
        backgroundColor: '#12182C', borderWidth: s(1), borderColor: 'rgba(130, 152, 210, 0.28)',
        padding: pad, justifyContent: 'center', overflow: 'hidden',
        transform: [{ skewX: '6deg' }],
      }}
    >
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: k }]}>
        <LinearGradient colors={['#4FC3FF', '#1D75E8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View
        style={{
          width: KH, height: KH, borderRadius: KH / 2, backgroundColor: '#FFFFFF',
          shadowColor: '#000000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.3, shadowRadius: 2,
          elevation: 3,
          transform: [{ translateX: k.interpolate({ inputRange: [0, 1], outputRange: [0, travel] }) }],
        }}
      />
    </SoundPressable>
  );
}

/**
 * Slides the panel in and out. Only this part knows whether the settings are open, and the panel in
 * it is made ahead of time, out of sight: so a tap on the cog has nothing to draw, it just slides.
 */
function Slide({ width, away, dim, panel, onClose, onHidden, children }: {
  width: number; away: number; dim: object; panel: object; onClose: () => void; onHidden: () => void; children: React.ReactNode;
}) {
  const open = useHome((h) => h.popup === 'settings');
  const [made, setMade] = useState(open);
  const [anim] = useState(() => new Animated.Value(0));
  const hidden = useRef(onHidden);
  useEffect(() => { hidden.current = onHidden; });
  useEffect(() => {
    const t = setTimeout(() => startTransition(() => setMade(true)), 1500);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const slide = Animated.timing(anim, open
      ? { toValue: 1, duration: 280, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: NATIVE }
      : { toValue: 0, duration: 220, easing: Easing.bezier(0.4, 0, 0.6, 1), useNativeDriver: NATIVE });
    slide.start(({ finished }) => { if (finished && !open) hidden.current(); });
    return () => slide.stop();
  }, [anim, open]);
  if (!made && !open) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
      <Animated.View style={[StyleSheet.absoluteFill, dim, { opacity: anim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close settings" />
      </Animated.View>
      <Animated.View style={[panel, { width, transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [width + away, 0] }) }] }]}>
        {children}
      </Animated.View>
    </View>
  );
}

export default function SettingsPanel({
  onClose, sfxMuted, onToggleSfx, musicEnabled, onToggleMusic, hapticsOn, onToggleHaptics,
  performanceMode, notificationsOn, onToggleSetting, account, howToPlay, children,
}: Props) {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const { width: winW } = useWindowDimensions();
  const panelW = Math.min(winW * 0.42, s(284));
  const slant = s(34); // the panel is this much wider at the bottom than at the top
  const totalW = panelW + slant;
  const edge = s(3);
  const [infoOpen, setInfoOpen] = useState(false);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const helpY = useRef(0);

  const rows: { key: string; icon: React.ReactNode; label: string; on: boolean; toggle: () => void }[] = [
    { key: 'sfx', icon: <SpeakerIcon size={s(22)} />, label: 'SFX', on: !sfxMuted, toggle: onToggleSfx },
    { key: 'music', icon: <NoteIcon size={s(20)} />, label: 'Music', on: musicEnabled, toggle: onToggleMusic },
  ];
  if (onToggleHaptics) {
    rows.push({ key: 'haptic', icon: <PhoneShakeIcon size={s(21)} />, label: 'Haptic', on: hapticsOn !== false, toggle: onToggleHaptics });
  }
  if (onToggleSetting) {
    rows.push({ key: 'notifications', icon: <BellIcon size={s(20)} />, label: 'Notifications', on: notificationsOn !== false, toggle: () => onToggleSetting('notifications') });
    rows.push({ key: 'performance', icon: <BatteryBoltIcon size={s(22)} />, label: 'Performance', on: !!performanceMode, toggle: () => onToggleSetting('performance') });
  }

  // Constant safe left inset (clears the slanted edge even when scrolled to the top)
  const follow = (_i: number) => ({ marginLeft: slant + s(10) });

  return (
    <Slide width={totalW} away={s(10)} dim={styles.dim} panel={styles.panel} onClose={onClose} onHidden={() => setInfoOpen(false)}>
        <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${totalW} 1000`} preserveAspectRatio="none" pointerEvents="none">
          <Defs>
            <SvgGrad id="pbg" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#2C3466" />
              <Stop offset="1" stopColor="#1E2449" />
            </SvgGrad>
          </Defs>
          <Polygon points={`${slant},0 ${totalW},0 ${totalW},1000 0,1000`} fill="url(#pbg)" />
          <Polygon points={`${slant},0 ${slant + edge},0 ${edge},1000 0,1000`} fill="#060812" />
        </Svg>

        <View style={[styles.header, { paddingLeft: slant + s(10) }]}>
          <OutlineText style={styles.title} strokeWidth={s(1.8)}>Settings</OutlineText>
          <TouchableOpacity style={styles.backBtn} onPress={onClose} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Close settings">
            <View style={{ transform: [{ skewX: '6deg' }] }}><ResIcon name="back" size={s(24)} /></View>
          </TouchableOpacity>
        </View>

        <ScrollView ref={scroller} style={styles.scroll} contentContainerStyle={styles.scrollIn} showsVerticalScrollIndicator={false} bounces decelerationRate="normal">
          {account && (
            <TouchableOpacity style={[styles.row, follow(0), styles.accountRow]} onPress={account.onPress} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={account.text}>
              <View style={styles.rowIcon}><PersonIcon size={s(21)} /></View>
              <OutlineText style={styles.rowLabel} strokeWidth={s(1.3)} numberOfLines={1}>{account.text}</OutlineText>
            </TouchableOpacity>
          )}
          {rows.map((r, i) => (
            <View key={r.key} style={[styles.row, follow(i)]}>
              <View style={styles.rowIcon}>{r.icon}</View>
              <OutlineText style={styles.rowLabel} strokeWidth={s(1.3)}>{r.label}</OutlineText>
              <Toggle on={r.on} onPress={r.toggle} label={r.label} />
            </View>
          ))}

          {howToPlay ? (
            <View style={follow(rows.length)} onLayout={(e) => { helpY.current = e.nativeEvent.layout.y; }}>
              <TouchableOpacity activeOpacity={0.88} onPress={() => setInfoOpen((v) => !v)} style={styles.yellowBtn} accessibilityRole="button">
                <LinearGradient colors={['#4FC3FF', '#1D75E8']} style={styles.yellowFill}>
                  <View style={{ transform: [{ skewX: '6deg' }] }}>
                    <OutlineText style={styles.yellowText} strokeWidth={s(1)}>{infoOpen ? 'Help & Support ▲' : 'Help & Support'}</OutlineText>
                  </View>
                </LinearGradient>
              </TouchableOpacity>
              {infoOpen && (
                // (it opens below the edge of the panel: bring it into view)
                <View style={styles.infoBox} onLayout={() => scroller.current?.scrollTo({ y: helpY.current, animated: true })}>{howToPlay}</View>
              )}
            </View>
          ) : null}

          {children ? <View style={[follow(rows.length + 1), { marginTop: s(4) }]}>{children}</View> : null}
        </ScrollView>
    </Slide>
  );
}

const RAW_STYLES = StyleSheet.create({
  dim: { backgroundColor: 'rgba(6,10,24,0.45)' },
  panel: { position: 'absolute', top: 0, bottom: 0, right: 0, zIndex: 2 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 0, paddingTop: 8, marginBottom: 8 },
  title: { fontSize: 22, color: '#FFFFFF', flex: 1, textAlign: 'center' },
  backBtn: {
    width: 72, height: 36, marginRight: -6, borderTopLeftRadius: 7, borderBottomLeftRadius: 7,
    backgroundColor: '#252B3B', borderWidth: 1.5, borderBottomWidth: 2.5,
    borderColor: '#060812', borderTopColor: '#4E5B80',
    transform: [{ skewX: '-6deg' }], alignItems: 'center', justifyContent: 'center', paddingRight: 6,
  },
  scroll: { flex: 1 },
  scrollIn: { paddingBottom: 24, paddingRight: 16, gap: 12 },
  row: {
    flexDirection: 'row', alignItems: 'center', height: 42, borderRadius: 7,
    backgroundColor: '#1B2133', borderWidth: 1.5, borderBottomWidth: 2.5,
    borderColor: '#060812', borderTopColor: '#3B4668',
    transform: [{ skewX: '-6deg' }], paddingLeft: 12, paddingRight: 6,
  },
  accountRow: { backgroundColor: '#3D569F', borderColor: '#7C9BEB', borderTopColor: '#7C9BEB' },
  rowIcon: { width: 24, alignItems: 'center', transform: [{ skewX: '6deg' }] },
  rowLabel: { flex: 1, fontSize: 14.5, color: '#FFFFFF', marginLeft: 8, transform: [{ skewX: '6deg' }] },
  yellowBtn: {
    height: 42, borderRadius: 7, overflow: 'hidden',
    borderWidth: 1.5, borderBottomWidth: 2.5, borderColor: '#060812',
    transform: [{ skewX: '-6deg' }],
  },
  yellowFill: { flex: 1, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: '#124FA3' },
  yellowText: { fontSize: 14, color: '#FFFFFF' },
  infoBox: {
    marginTop: 8, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 7,
    backgroundColor: '#1C2133', borderWidth: 2, borderColor: '#3E4A72',
  },
});
