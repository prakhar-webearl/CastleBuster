import React, { useMemo } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { HudStrokeText as OutlineText } from './GameText';
import { TouchableOpacity } from './SoundTouchable';

const GREEN = { colors: ['#FFD447', '#E89610'], lip: '#A86200' } as const;
const RED = { colors: ['#FF7A5C', '#D9352B'], lip: '#8E1A14' } as const;
interface PopupButton { text: string; onPress: () => void; look: typeof GREEN | typeof RED }

/**
 * The game's popup frame, the same look as the Upgrade popup: dark title tab, slanted navy card
 * and the ✕ on its right edge. `footer` sits on the card's bottom edge.
 */
export const PopupFrame: React.FC<{
  title: string;
  /** Design units (844 x 390 screen). */
  width?: number;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, width = 400, onClose, footer, children }) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  return (
    <View style={[styles.wrap, { width: s(width) }, !!footer && styles.wrapFooter]}>
      <View style={styles.tab}>
        <OutlineText style={styles.tabText} strokeWidth={s(1.8)} numberOfLines={1}>{title}</OutlineText>
      </View>
      <LinearGradient colors={['rgba(36, 46, 86, 0.96)', 'rgba(22, 28, 58, 0.97)']} style={styles.card}>
        <View style={styles.cardInner}>{children}</View>
      </LinearGradient>
      {footer}
      <TouchableOpacity style={styles.close} sound="back" onPress={onClose} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Close">
        <Svg width={s(18)} height={s(18)} viewBox="0 0 24 24" style={{ transform: [{ skewX: '6deg' }] }}>
          <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#060810" strokeWidth={6.5} strokeLinecap="round" />
          <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
        </Svg>
      </TouchableOpacity>
    </View>
  );
};

/** A short message with buttons under it. */
const MessageCard: React.FC<{ title: string; message: string; buttons: PopupButton[]; onClose: () => void }> = ({ title, message, buttons, onClose }) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  return (
    <PopupFrame
      title={title}
      onClose={onClose}
      footer={
        <View style={styles.buttons}>
          {buttons.map(({ text, onPress, look }) => (
            <TouchableOpacity key={text} style={styles.btn} onPress={onPress} activeOpacity={0.88} accessibilityRole="button" accessibilityLabel={text}>
              <LinearGradient colors={look.colors} style={[styles.btnFill, { borderBottomColor: look.lip }]}>
                <OutlineText style={styles.btnText} strokeWidth={s(1)} numberOfLines={1}>{text}</OutlineText>
              </LinearGradient>
            </TouchableOpacity>
          ))}
        </View>
      }
    >
      <View style={styles.messageBox}>
        <OutlineText style={styles.message} strokeWidth={s(1.1)}>{message}</OutlineText>
      </View>
    </PopupFrame>
  );
};

/** A question with two buttons (leave the battle? close the game?). */
export const ConfirmPopup: React.FC<{
  visible: boolean;
  title: string;
  message: string;
  /** Green button: stay where you are (the ✕ and the back button do the same). */
  stayText: string;
  onStay: () => void;
  /** Red button. */
  goText: string;
  onGo: () => void;
}> = ({ visible, title, message, stayText, onStay, goText, onGo }) => (
  <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onStay}>
    <View style={RAW_STYLES.backdrop}>
      <MessageCard
        title={title}
        message={message}
        onClose={onStay}
        buttons={[{ text: stayText, onPress: onStay, look: GREEN }, { text: goText, onPress: onGo, look: RED }]}
      />
    </View>
  </Modal>
);

/**
 * A message with one OK button (daily reward, quests done, equip rules). Drawn over the screen
 * and not as a Modal: it can come up while another popup is open, and iOS shows only one Modal.
 */
export const NoticePopup: React.FC<{
  title: string;
  message: string;
  onClose: () => void;
  /** A second, green button before OK (open a link). */
  action?: { text: string; onPress: () => void };
}> = ({ title, message, onClose, action }) => (
  <View style={[RAW_STYLES.backdrop, RAW_STYLES.overScreen]}>
    <MessageCard title={title} message={message} onClose={onClose} buttons={[...(action ? [{ ...action, look: GREEN }] : []), { text: 'OK', onPress: onClose, look: GREEN }]} />
  </View>
);

// frame, tab, buttons and close: as in HeroUpgradePopup
const RAW_STYLES = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(6,10,24,0.6)', alignItems: 'center', justifyContent: 'center' },
  // Android draws raised views (elevation) over zIndex: this keeps the home HUD under the dark layer
  overScreen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999, elevation: 9999 },
  wrap: { paddingTop: 34, alignItems: 'center' },
  wrapFooter: { paddingBottom: 26 },
  tab: {
    position: 'absolute', top: 0, zIndex: 2, minWidth: 160, height: 36, paddingHorizontal: 22,
    backgroundColor: '#060810', borderTopLeftRadius: 10, borderTopRightRadius: 10,
    borderWidth: 1.5, borderBottomWidth: 0, borderColor: '#04060B',
    alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-6deg' }],
  },
  tabText: { fontSize: 18, color: '#FFFFFF', transform: [{ skewX: '6deg' }] },
  card: {
    width: '100%', borderRadius: 14, borderWidth: 1.5, borderColor: 'rgba(130,152,210,0.32)',
    transform: [{ skewX: '-5deg' }],
    shadowColor: '#000000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.45, shadowRadius: 14,
    elevation: 10,
  },
  cardInner: { width: '100%', transform: [{ skewX: '5deg' }] },
  messageBox: { minHeight: 121, paddingTop: 22, paddingHorizontal: 28, paddingBottom: 42, alignItems: 'center', justifyContent: 'center' },
  message: { fontSize: 15, lineHeight: 22, color: '#EEF2FF', textAlign: 'center' },
  buttons: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'center', gap: 14 },
  btn: {
    width: 156, height: 44, borderRadius: 10,
    transform: [{ skewX: '-5deg' }],
  },
  btnFill: {
    flex: 1, borderRadius: 10, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
  },
  btnText: { fontSize: 16.5, color: '#FFFFFF', letterSpacing: 0.3, transform: [{ skewX: '5deg' }] },
  close: {
    position: 'absolute', top: 10, right: -16, width: 38, height: 38, borderRadius: 9, zIndex: 3,
    backgroundColor: '#252B3D', borderWidth: 1.5, borderColor: 'rgba(130,152,210,0.35)',
    transform: [{ skewX: '-6deg' }], alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 6,
    elevation: 8,
  },
});
