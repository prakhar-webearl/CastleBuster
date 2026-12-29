import React, { useMemo } from 'react';
import { Image, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path } from 'react-native-svg';
import { TouchableOpacity } from './SoundTouchable';
import { HudStrokeText as OutlineText } from './GameText';
import { ResIcon } from './MenuIcons';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';

/**
 * Build / Upgrade a castle block (one look for both): a tab title on top, the builder and the
 * block's stats, the block now → the block after, the time and resources, and a green button.
 */

export interface BlockPopupProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  builderImg: any;
  /** under the builder's face: FREE or the time left on his current job */
  builderTag: string;
  /** e.g. "Timber Wall" / "Stone Block" */
  name: string;
  statLabel: string;
  statValue: string | number;
  /** green "+38" next to the stat (left out when nothing changes) */
  statGain?: string;
  /** right box: e.g. LV 1 → LV 2 */
  levelText: string;
  /** null = an empty spot (build) */
  fromImg: any | null;
  /** null = no next step (max) */
  toImg: any | null;
  timeText: string;
  coins?: number;
  wood?: number;
  /** gems needed (finish a build now) */
  gems?: number;
  haveCoins: number;
  haveWood: number;
  haveGems?: number;
  /** a gem price on the button (finish now): shown with a gem in front of the label */
  buttonGems?: number;
  /** null = no button (max level) */
  buttonLabel: string | null;
  buttonEnabled: boolean;
  onPress: () => void;
  /** a line under everything (hint or lock reason) */
  note?: string;
  /** show the tile pictures whole (e.g. a builder) instead of filling the tile */
  tileContain?: boolean;
  /** no time chip (e.g. hiring a builder), only the price */
  hideTime?: boolean;
  /** over the stat box, e.g. "Block level" (default) / "Builders" */
  levelTitle?: string;
}

function Stopwatch({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M9.5 1.5h5v2.2h-5z" fill="#F2A900" />
      <Circle cx={12} cy={13.5} r={8.6} fill="#FFD23A" stroke="#7A4B00" strokeWidth={1.6} />
      <Circle cx={12} cy={13.5} r={6.4} fill="#FFF6D6" />
      <Path d="M12 13.5V9.2M12 13.5l3 2" stroke="#7A4B00" strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}
function Arrow({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M3 9h10V4l8 8-8 8v-5H3z" fill="#FFFFFF" stroke="#1A1F33" strokeWidth={1.4} strokeLinejoin="round" />
    </Svg>
  );
}
function Plus({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z" fill="rgba(255,255,255,0.35)" />
    </Svg>
  );
}

export default function BlockPopup(props: BlockPopupProps) {
  // While it fades out it keeps what it last showed: starting a build makes the builder busy, and
  // the closing popup must not turn into "Finish Now" for a moment.
  const shown = React.useRef(props);
  if (props.visible) shown.current = props;
  const p = props.visible ? props : { ...shown.current, visible: false };
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const short = (need: number | undefined, have: number) => !!need && have < need;
  // never taller or wider than the screen: shrink the whole popup to fit
  const { width: winW, height: winH } = useWindowDimensions();
  const [box, setBox] = React.useState({ w: 0, h: 0 });
  const fit = box.h > 0 ? Math.min(1, (winH * 0.94) / box.h, (winW * 0.94) / box.w) : 1;

  return (
    <Modal visible={p.visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={p.onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={p.onClose} />
        <View
          style={[styles.wrap, { transform: [{ scale: fit }] }]}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            if (Math.abs(width - box.w) > 1 || Math.abs(height - box.h) > 1) setBox({ w: width, h: height });
          }}
        >
          {/* title tab */}
          <View style={styles.tab}>
            <OutlineText style={styles.tabText} strokeWidth={s(1.8)}>{p.title}</OutlineText>
          </View>

          <LinearGradient colors={['rgba(36, 46, 86, 0.90)', 'rgba(22, 28, 58, 0.92)']} style={styles.card}>
            <View style={styles.cardInner}>
            {/* builder + stat + level */}
            <View style={styles.top}>
              <View style={styles.portrait}>
                <LinearGradient colors={['#7BE04F', '#2E9A2A']} style={StyleSheet.absoluteFill} />
                <Image source={p.builderImg} style={styles.portraitImg} resizeMode="contain" />
                <View style={styles.portraitTag}>
                  <OutlineText style={styles.portraitTagText} strokeWidth={s(1)}>{p.builderTag}</OutlineText>
                </View>
              </View>
              <View style={styles.topMid}>
                <OutlineText style={styles.name} strokeWidth={s(1.4)} numberOfLines={1}>{p.name}</OutlineText>
                <View style={styles.statBox}>
                  <OutlineText style={styles.statLabel} strokeWidth={s(0.9)}>{p.statLabel}</OutlineText>
                  <View style={styles.statRow}>
                    <OutlineText style={styles.statValue} strokeWidth={s(1.2)}>{String(p.statValue)}</OutlineText>
                    {p.statGain ? <OutlineText style={styles.statGain} strokeWidth={s(1.2)}>{p.statGain}</OutlineText> : null}
                  </View>
                </View>
              </View>
              <LinearGradient colors={['#35B5FF', '#0D6BE8']} style={styles.levelBox}>
                <View style={{ alignItems: 'center', transform: [{ skewX: '4deg' }] }}>
                  <OutlineText style={styles.levelTitle} strokeWidth={s(1.1)}>{p.levelTitle ?? 'Block level'}</OutlineText>
                  <OutlineText style={styles.levelText} strokeWidth={s(1.4)}>{p.levelText}</OutlineText>
                </View>
              </LinearGradient>
            </View>

            {/* block now → block after */}
            <View style={styles.blocks}>
              <View style={styles.tile}>
                {p.fromImg ? <Image source={p.fromImg} style={p.tileContain ? styles.tileImgWhole : styles.tileImg} resizeMode={p.tileContain ? 'contain' : 'cover'} /> : <Plus size={s(30)} />}
              </View>
              {p.toImg ? (
                <>
                  <Arrow size={s(24)} />
                  <View style={[styles.tile, styles.tileNext]}>
                    <Image source={p.toImg} style={p.tileContain ? styles.tileImgWhole : styles.tileImg} resizeMode={p.tileContain ? 'contain' : 'cover'} />
                  </View>
                </>
              ) : null}
            </View>

            {/* time + resources */}
            {p.buttonLabel !== null && (
              <View style={styles.costs}>
                {!p.hideTime && (
                <View style={styles.costCol}>
                  <OutlineText style={styles.costTitle} strokeWidth={s(1.1)}>{`Time to ${p.title.toLowerCase()}:`}</OutlineText>
                  <View style={styles.chip}>
                    <Stopwatch size={s(19)} />
                    <OutlineText style={styles.chipText} strokeWidth={s(1.2)}>{p.timeText}</OutlineText>
                  </View>
                </View>
                )}
                <View style={styles.costCol}>
                  <OutlineText style={styles.costTitle} strokeWidth={s(1.1)}>Resources needed:</OutlineText>
                  <View style={styles.chipRow}>
                    {p.coins ? (
                      <View style={styles.chip}>
                        <ResIcon name="coin" size={s(19)} />
                        <OutlineText style={[styles.chipText, short(p.coins, p.haveCoins) && styles.bad]} strokeWidth={s(1.2)}>{String(p.coins)}</OutlineText>
                      </View>
                    ) : null}
                    {p.gems ? (
                      <View style={styles.chip}>
                        <ResIcon name="gem" size={s(19)} />
                        <OutlineText style={[styles.chipText, short(p.gems, p.haveGems ?? 0) && styles.bad]} strokeWidth={s(1.2)}>{String(p.gems)}</OutlineText>
                      </View>
                    ) : null}
                    {p.wood ? (
                      <View style={styles.chip}>
                        <ResIcon name="wood" size={s(19)} />
                        <OutlineText style={[styles.chipText, short(p.wood, p.haveWood) && styles.bad]} strokeWidth={s(1.2)}>{String(p.wood)}</OutlineText>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>
            )}

            {p.note ? <OutlineText style={styles.note} strokeWidth={s(1)}>{p.note}</OutlineText> : null}
            </View>
          </LinearGradient>

          {/* close */}
          <TouchableOpacity style={styles.close} onPress={p.onClose} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Close">
            <Svg width={s(18)} height={s(18)} viewBox="0 0 24 24" style={{ transform: [{ skewX: '6deg' }] }}>
              <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#060810" strokeWidth={6.5} strokeLinecap="round" />
              <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
            </Svg>
          </TouchableOpacity>

          {/* green button over the card's bottom edge */}
          {p.buttonLabel !== null && (
            <TouchableOpacity
              style={[styles.btn, !p.buttonEnabled && styles.btnOff]}
              disabled={!p.buttonEnabled}
              onPress={p.onPress}
              activeOpacity={0.88}
              accessibilityRole="button"
            >
              <LinearGradient colors={p.buttonEnabled ? ['#A6F038', '#52C41A'] : ['#8A93A8', '#5E667A']} style={styles.btnFill}>
                <View style={{ transform: [{ skewX: '6deg' }], flexDirection: 'row', alignItems: 'center', gap: s(6) }}>
                  {p.buttonGems ? <ResIcon name="gem" size={s(22)} /> : null}
                  <OutlineText style={styles.btnText} strokeWidth={s(1.6)}>{p.buttonGems ? `${p.buttonGems}  ${p.buttonLabel}` : p.buttonLabel}</OutlineText>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const RAW_STYLES = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(6,10,24,0.45)', alignItems: 'center', justifyContent: 'center' },
  wrap: { width: 380, paddingTop: 34, paddingBottom: 20, alignItems: 'center' },
  tab: {
    position: 'absolute', top: 0, zIndex: 2, minWidth: 160, height: 36, paddingHorizontal: 22,
    backgroundColor: '#060810', borderTopLeftRadius: 10, borderTopRightRadius: 10,
    borderWidth: 2, borderBottomWidth: 0, borderColor: '#04060B',
    alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-6deg' }],
  },
  tabText: { fontSize: 18, color: '#FFFFFF', transform: [{ skewX: '6deg' }] },
  card: {
    width: '100%', borderRadius: 12, borderWidth: 2.5, borderColor: '#080B14',
    paddingTop: 18, paddingHorizontal: 14, paddingBottom: 28,
    transform: [{ skewX: '-5deg' }],
  },
  cardInner: { gap: 10, transform: [{ skewX: '5deg' }] },
  top: {
    flexDirection: 'row', alignItems: 'center', gap: 8, padding: 7, borderRadius: 9,
    backgroundColor: 'rgba(18, 24, 48, 0.72)', borderWidth: 2, borderColor: '#080B14',
    transform: [{ skewX: '-4deg' }],
  },
  portrait: {
    width: 56, height: 56, borderRadius: 8, overflow: 'hidden', borderWidth: 2.5, borderColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'flex-end', transform: [{ skewX: '4deg' }],
  },
  portraitImg: { width: 52, height: 52 },
  portraitTag: { position: 'absolute', top: 2, left: 0, right: 0, alignItems: 'center' },
  portraitTagText: { fontSize: 9, color: '#7FE3FF' },
  topMid: { flex: 1, gap: 3, transform: [{ skewX: '4deg' }] },
  name: { fontSize: 13, color: '#FFFFFF' },
  statBox: { borderRadius: 6, backgroundColor: '#161B33', paddingVertical: 3, paddingHorizontal: 8, alignItems: 'center' },
  statLabel: { fontSize: 9, color: '#C9D3EC' },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statValue: { fontSize: 13, color: '#FFFFFF' },
  statGain: { fontSize: 13, color: '#7CF07A' },
  levelBox: {
    minWidth: 92, borderRadius: 7, paddingVertical: 4, paddingHorizontal: 8, alignItems: 'center',
    borderWidth: 2, borderBottomWidth: 3.5, borderColor: '#080B14',
  },
  levelTitle: { fontSize: 10, color: '#FFFFFF' },
  levelText: { fontSize: 15, color: '#FFFFFF' },
  blocks: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 },
  tile: {
    width: 66, height: 66, borderRadius: 4, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(14, 18, 36, 0.78)', borderWidth: 2, borderColor: '#080B14',
  },
  tileNext: { borderColor: '#080B14' },
  tileImg: { width: '100%', height: '100%' },
  tileImgWhole: { width: '94%', height: '94%' },
  costs: { flexDirection: 'row', justifyContent: 'space-around', gap: 10 },
  costCol: { alignItems: 'center', gap: 4 },
  costTitle: { fontSize: 11, color: '#FFFFFF' },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 68, height: 32, paddingHorizontal: 8,
    borderRadius: 7, backgroundColor: 'rgba(12, 16, 34, 0.85)', borderWidth: 1.5, borderColor: '#080B14',
    justifyContent: 'center', transform: [{ skewX: '-4deg' }],
  },
  chipText: { fontSize: 13, color: '#FFFFFF' },
  bad: { color: '#FF6B5E' },
  note: { fontSize: 9.5, color: '#AFC0E8', textAlign: 'center', marginTop: -3 },
  close: {
    position: 'absolute', top: 12, right: -20, width: 38, height: 38, borderRadius: 8, zIndex: 3,
    backgroundColor: '#252B3D', borderWidth: 2, borderBottomWidth: 3.5,
    borderColor: '#060810', borderTopColor: '#4A5678',
    transform: [{ skewX: '-6deg' }], alignItems: 'center', justifyContent: 'center',
  },
  btn: {
    position: 'absolute', bottom: 0, minWidth: 144, height: 42, borderRadius: 8, overflow: 'hidden',
    borderWidth: 2, borderBottomWidth: 4, borderColor: '#080B14', transform: [{ skewX: '-6deg' }],
  },
  btnOff: { borderColor: '#080B14' },
  btnFill: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, borderBottomWidth: 3, borderBottomColor: '#2B7D0C' },
  btnText: { fontSize: 18, color: '#FFFFFF' },
});
