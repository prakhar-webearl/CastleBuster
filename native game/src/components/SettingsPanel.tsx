import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, LinearGradient as SvgGrad, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { TouchableOpacity } from './SoundTouchable';
import { HudStrokeText as OutlineText } from './GameText';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';

/**
 * Settings: a dark panel that slides in from the right edge (the home screen stays visible,
 * dimmed, on the left). Its left edge is slanted and the rows follow that slant, each one a
 * little further left than the one above. Tap the dim area or the back arrow to close.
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
  hapticsOn?: boolean;
  onToggleHaptics?: () => void;
  performanceMode?: boolean;
  notificationsOn?: boolean;
  onToggleSetting?: (key: 'performance' | 'notifications') => void;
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
function BatteryBoltIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={2} y={7} width={17} height={10} rx={2} stroke={W} strokeWidth={1.8} fill="none" />
      <Rect x={19.5} y={10} width={2.5} height={4} rx={1} fill={W} />
      <Path d="M11.5 8.5 7.5 12.5h3l-1 3 4-4h-3z" fill={W} />
    </Svg>
  );
}
function BackArrow({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M10 5 3 11.5 10 18v-4c5 0 8 1.5 11 5-1-6-4-10-11-10.5z" fill={W} />
    </Svg>
  );
}

/** Rounded-square switch: a yellow fill grows behind the white knob when it is on. */
function Toggle({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  const { s } = useResponsive();
  const [k] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    Animated.timing(k, { toValue: on ? 1 : 0, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [k, on]);
  const TW = s(58);
  const TH = s(25);
  const pad = s(2);
  const KW = s(28);
  const travel = TW - KW - pad * 2 - s(3);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      hitSlop={8}
      style={{ width: TW, height: TH, borderRadius: s(5), backgroundColor: '#12172A', borderWidth: s(1.8), borderColor: '#060812', padding: pad, overflow: 'hidden' }}
    >
      <Animated.View
        style={{
          position: 'absolute', left: pad, top: pad, bottom: pad, borderRadius: s(3), overflow: 'hidden',
          width: k.interpolate({ inputRange: [0, 1], outputRange: [0, travel + KW / 2] }),
        }}
      >
        <LinearGradient colors={['#FFD23A', '#F5A800']} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View
        style={{
          width: KW, flex: 1, borderRadius: s(4), backgroundColor: '#F2F4F8',
          borderBottomWidth: s(2.5), borderBottomColor: '#B9C2D6',
          transform: [{ translateX: k.interpolate({ inputRange: [0, 1], outputRange: [0, travel] }) }],
        }}
      />
    </Pressable>
  );
}

export default function SettingsPanel({
  open, onClose, sfxMuted, onToggleSfx, musicEnabled, onToggleMusic, hapticsOn, onToggleHaptics,
  performanceMode, notificationsOn, onToggleSetting, howToPlay, children,
}: Props) {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const { width: winW, height: winH } = useWindowDimensions();
  const panelW = Math.min(winW * 0.42, s(284));
  const slant = s(34); // the panel is this much wider at the bottom than at the top
  const totalW = panelW + slant;
  const edge = s(3);
  const [panelH, setPanelH] = useState(winH);
  const [infoOpen, setInfoOpen] = useState(false);

  // stays mounted while it slides out
  const [shown, setShown] = useState(open);
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let raf = 0;
    if (open) {
      setShown(true);
      anim.stopAnimation();
      anim.setValue(0);
      raf = requestAnimationFrame(() => {
        Animated.timing(anim, {
          toValue: 1,
          duration: 280,
          easing: Easing.bezier(0.22, 1, 0.36, 1),
          useNativeDriver: NATIVE,
        }).start();
      });
    } else if (shown) {
      anim.stopAnimation();
      Animated.timing(anim, {
        toValue: 0,
        duration: 220,
        easing: Easing.bezier(0.4, 0, 0.6, 1),
        useNativeDriver: NATIVE,
      }).start(({ finished }) => {
        if (finished) {
          setShown(false);
          setInfoOpen(false);
        }
      });
    }
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  if (!shown) return null;

  const slideX = anim.interpolate({ inputRange: [0, 1], outputRange: [totalW + s(10), 0] });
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
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, { opacity: anim }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close settings" />
      </Animated.View>

      <Animated.View
        style={[styles.panel, { width: totalW, transform: [{ translateX: slideX }] }]}
        onLayout={(e) => setPanelH(e.nativeEvent.layout.height)}
      >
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
            <View style={{ transform: [{ skewX: '6deg' }] }}><BackArrow size={s(24)} /></View>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollIn} showsVerticalScrollIndicator={false} bounces decelerationRate="normal">
          {rows.map((r, i) => (
            <View key={r.key} style={[styles.row, follow(i)]}>
              <View style={styles.rowIcon}>{r.icon}</View>
              <OutlineText style={styles.rowLabel} strokeWidth={s(1.3)}>{r.label}</OutlineText>
              <Toggle on={r.on} onPress={r.toggle} label={r.label} />
            </View>
          ))}

          {howToPlay ? (
            <View style={follow(rows.length)}>
              <TouchableOpacity activeOpacity={0.88} onPress={() => setInfoOpen((v) => !v)} style={styles.yellowBtn} accessibilityRole="button">
                <LinearGradient colors={['#FFE04A', '#FFC300']} style={styles.yellowFill}>
                  <View style={{ transform: [{ skewX: '6deg' }] }}>
                    <OutlineText style={styles.yellowText} strokeWidth={s(1.3)}>{infoOpen ? 'Help & Support ▲' : 'Help & Support'}</OutlineText>
                  </View>
                </LinearGradient>
              </TouchableOpacity>
              {infoOpen && <View style={styles.infoBox}>{howToPlay}</View>}
            </View>
          ) : null}

          {children ? <View style={[follow(rows.length + 1), { marginTop: s(4) }]}>{children}</View> : null}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const RAW_STYLES = StyleSheet.create({
  dim: { backgroundColor: 'rgba(6,10,24,0.45)' },
  panel: { position: 'absolute', top: 0, bottom: 0, right: 0, zIndex: 2 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 0, paddingTop: 8, marginBottom: 8 },
  title: { fontSize: 22, color: '#FFFFFF', flex: 1, textAlign: 'center' },
  backBtn: {
    width: 72, height: 36, marginRight: -6, borderTopLeftRadius: 7, borderBottomLeftRadius: 7,
    backgroundColor: '#252B3B', borderWidth: 2, borderBottomWidth: 3.5,
    borderColor: '#060812', borderTopColor: '#4E5B80',
    transform: [{ skewX: '-6deg' }], alignItems: 'center', justifyContent: 'center', paddingRight: 6,
  },
  scroll: { flex: 1 },
  scrollIn: { paddingBottom: 24, paddingRight: 16, gap: 12 },
  row: {
    flexDirection: 'row', alignItems: 'center', height: 42, borderRadius: 7,
    backgroundColor: '#1B2133', borderWidth: 2, borderBottomWidth: 3.5,
    borderColor: '#060812', borderTopColor: '#3B4668',
    transform: [{ skewX: '-6deg' }], paddingLeft: 12, paddingRight: 6,
  },
  rowIcon: { width: 24, alignItems: 'center', transform: [{ skewX: '6deg' }] },
  rowLabel: { flex: 1, fontSize: 14.5, color: '#FFFFFF', marginLeft: 8, transform: [{ skewX: '6deg' }] },
  yellowBtn: {
    height: 42, borderRadius: 7, overflow: 'hidden',
    borderWidth: 2, borderBottomWidth: 3.5, borderColor: '#060812',
    transform: [{ skewX: '-6deg' }],
  },
  yellowFill: { flex: 1, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: '#D98E00' },
  yellowText: { fontSize: 14, color: '#FFFFFF' },
  infoBox: {
    marginTop: 8, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 7,
    backgroundColor: '#1C2133', borderWidth: 2, borderColor: '#3E4A72',
  },
});
