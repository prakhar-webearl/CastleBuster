import React, { useMemo } from 'react';
import { Modal, View, ViewStyle } from 'react-native';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { FlatFill } from './FlatFill';
import { GameText } from './GameText';
import { TouchableOpacity } from './SoundTouchable';

/**
 * The game's popup frame, the same look as the home screen's card album: teal panel with a
 * light-blue edge, dark header with a gold title and the orange close button.
 */
export const GamePopup: React.FC<{
  visible: boolean;
  title: string;
  /** Small text after the title (e.g. "LVL 2 → 3"). */
  sub?: string;
  onClose: () => void;
  width?: number;
  children: React.ReactNode;
}> = ({ visible, title, sub, onClose, width = 460, children }) => {
  const { s, fs, height } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.panel, { width: s(width), maxHeight: height - s(24) }]}>
          <View style={styles.header}>
            <GameText style={styles.title} numberOfLines={1}>{title}</GameText>
            {sub ? <GameText style={styles.sub} numberOfLines={1}>{sub}</GameText> : <View style={{ flex: 1 }} />}
            <TouchableOpacity style={styles.close} onPress={onClose} activeOpacity={0.85} accessibilityLabel="Close">
              <GameText style={styles.closeText}>✕</GameText>
            </TouchableOpacity>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
};

/** Big popup button: green when it can be pressed, grey with the reason when not. */
export const PopupButton: React.FC<{
  enabled: boolean;
  onPress: () => void;
  children: React.ReactNode;
  colors?: readonly [string, string];
  style?: ViewStyle;
}> = ({ enabled, onPress, children, colors = ['#62C45A', '#2E8B3A'], style }) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  return (
    <TouchableOpacity
      style={[styles.btn, { borderColor: enabled ? '#B5F5A8' : '#8FA7B2' }, style]}
      disabled={!enabled}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <FlatFill colors={enabled ? [...colors] : ['#5E7782', '#465D68']} style={styles.btnFill}>
        {children}
      </FlatFill>
    </TouchableOpacity>
  );
};

const RAW_STYLES = {
  backdrop: { flex: 1, backgroundColor: 'rgba(6,19,24,0.86)', alignItems: 'center', justifyContent: 'center', padding: 12 },
  panel: { maxWidth: '96%', borderRadius: 14, borderWidth: 2.5, borderColor: '#6FBAD2', backgroundColor: '#1F4A5B', overflow: 'hidden' },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 7,
    backgroundColor: '#143644', borderBottomWidth: 2, borderBottomColor: '#6FBAD2',
  },
  title: { color: '#FFC21A', fontSize: 17, letterSpacing: 0.6, flexShrink: 1 },
  sub: { color: '#D6E8EF', fontSize: 13, flex: 1 },
  close: { width: 32, height: 30, borderRadius: 8, backgroundColor: '#C2621F', borderWidth: 2, borderColor: '#FFB27A', alignItems: 'center', justifyContent: 'center' },
  closeText: { color: '#FFFFFF', fontSize: 14 },
  btn: { borderRadius: 10, borderWidth: 2, overflow: 'hidden' },
  btnFill: { paddingHorizontal: 18, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
} as const;
