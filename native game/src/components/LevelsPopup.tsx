import React, { useMemo, useRef, useState } from 'react';
import { Image, ImageSourcePropType, Modal, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { HudStrokeText as OutlineText } from './GameText';
import { ResIcon } from './MenuIcons';
import { TouchableOpacity } from './SoundTouchable';

/** One card, and the picture on it (design units). */
const TILE_W = 132;
const TILE_GAP = 8;
export const LEVEL_PIC_W = TILE_W - 4;
export const LEVEL_PIC_H = 150;

/** A row under a level: what has to be upgraded for it, or what it opens. */
export interface LevelNeed { key: string; img: ImageSourcePropType; name: string; tag: string; color?: string }
export interface LevelCard {
  /** Drawn in a box of LEVEL_PIC_W x LEVEL_PIC_H design units. */
  picture: React.ReactNode;
  count: string;
  arena: string;
  needTitle: string;
  needs: LevelNeed[];
}

/**
 * All levels side by side (castle or War Rig): how each one looks, its pieces, the arena it opens at
 * and what must be upgraded first. The same popup look as Build / Upgrade (BlockPopup).
 */
export default function LevelsPopup({ title, cards, level, stacked, onClose }: {
  title: string;
  cards: LevelCard[];
  /** The player's level now. */
  level: number;
  /** Rows with the tag under the name (long names). */
  stacked?: boolean;
  onClose: () => void;
}) {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  // never taller or wider than the screen: shrink the whole popup to fit
  const { width: winW, height: winH } = useWindowDimensions();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const fit = box.h > 0 ? Math.min(1, (winH * 0.95) / box.h, (winW * 0.9) / box.w) : 1;
  const scroller = useRef<ScrollViewInstance>(null);

  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[styles.wrap, { transform: [{ scale: fit }] }]}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            if (Math.abs(width - box.w) > 1 || Math.abs(height - box.h) > 1) setBox({ w: width, h: height });
          }}
        >
          {/* title tab */}
          <View style={styles.tab}>
            <OutlineText style={styles.tabText} strokeWidth={s(1.8)}>{title}</OutlineText>
          </View>

          <LinearGradient colors={['rgba(36, 46, 86, 0.96)', 'rgba(22, 28, 58, 0.97)']} style={styles.card}>
            <View style={styles.cardInner}>
              <ScrollView
                ref={scroller}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.row}
                // opens at the player's own level, with the one before it in view
                onContentSizeChange={() => scroller.current?.scrollTo({ x: Math.max(0, level - 3) * s(TILE_W + TILE_GAP), animated: false })}
              >
                {cards.map(({ picture, count, arena, needTitle, needs }, i) => {
                  const n = i + 1;
                  const open = n <= level;
                  const now = n === level;
                  const wide = needs.length < 3;
                  return (
                    <View key={n} style={[styles.tile, now && styles.tileNow]}>
                      <LinearGradient colors={now ? ['#FFC93C', '#F08A12'] : open ? ['#35B5FF', '#0D6BE8'] : ['#7C87A3', '#566080']} style={styles.head}>
                        <OutlineText style={styles.level} strokeWidth={s(1.3)}>{`Level ${n}`}</OutlineText>
                      </LinearGradient>

                      <View style={styles.picture}>
                        {picture}
                        {!open && <View style={styles.shade}><ResIcon name="lock" size={s(34)} /></View>}
                      </View>

                      <View style={styles.facts}>
                        <OutlineText style={styles.blocks} strokeWidth={s(1.1)}>{count}</OutlineText>
                        <View style={[styles.arena, open && styles.arenaOpen]}>
                          {open ? <Tick size={s(10)} /> : null}
                          <OutlineText style={styles.arenaText} strokeWidth={s(1)}>{arena}</OutlineText>
                        </View>
                      </View>

                      <View style={styles.needs}>
                        <OutlineText style={styles.needTitle} strokeWidth={s(0.9)}>{needTitle}</OutlineText>
                        <View style={styles.needGrid}>
                          {needs.map((q) => (
                            <View key={q.key} style={[styles.need, wide && styles.needWide]}>
                              <Image source={q.img} style={styles.needImg} resizeMode="contain" />
                              <View style={wide && !stacked && styles.needTextWide}>
                                <OutlineText style={[styles.needName, wide && (stacked ? styles.needNameStacked : styles.needNameWide), q.color ? { color: q.color } : null]} strokeWidth={s(0.9)}>{q.name}</OutlineText>
                                <OutlineText style={[styles.needLv, wide && !stacked && styles.needLvWide]} strokeWidth={s(0.8)}>{q.tag}</OutlineText>
                              </View>
                            </View>
                          ))}
                        </View>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          </LinearGradient>

          {/* close */}
          <TouchableOpacity style={styles.close} sound="back" onPress={onClose} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Close">
            <Svg width={s(18)} height={s(18)} viewBox="0 0 24 24" style={{ transform: [{ skewX: '6deg' }] }}>
              <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#060810" strokeWidth={6.5} strokeLinecap="round" />
              <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
            </Svg>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function Tick({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4 13l5 5L20 6" stroke="#0B3A08" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d="M4 13l5 5L20 6" stroke="#FFFFFF" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

// frame, tab and close button: as in BlockPopup
const RAW_STYLES = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(6,10,24,0.45)', alignItems: 'center', justifyContent: 'center' },
  wrap: { width: 696, paddingTop: 34, alignItems: 'center' },
  tab: {
    position: 'absolute', top: 0, zIndex: 2, minWidth: 160, height: 36, paddingHorizontal: 22,
    backgroundColor: '#060810', borderTopLeftRadius: 10, borderTopRightRadius: 10,
    borderWidth: 1.5, borderBottomWidth: 0, borderColor: '#04060B',
    alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-6deg' }],
  },
  tabText: { fontSize: 18, color: '#FFFFFF', transform: [{ skewX: '6deg' }] },
  card: {
    width: '100%', borderRadius: 12, borderWidth: 2.5, borderColor: '#080B14',
    paddingTop: 14, paddingHorizontal: 20, paddingBottom: 10,
    transform: [{ skewX: '-5deg' }],
  },
  cardInner: { transform: [{ skewX: '5deg' }] },
  row: { gap: TILE_GAP, alignItems: 'stretch' },
  tile: {
    width: TILE_W, borderRadius: 10, overflow: 'hidden',
    backgroundColor: '#2B3A70', borderWidth: 2, borderColor: '#4A5FA8',
  },
  tileNow: { borderColor: '#FFC93C', backgroundColor: '#3A4C8F' },
  head: { height: 25, alignItems: 'center', justifyContent: 'center' },
  level: { fontSize: 15, color: '#FFFFFF' },
  picture: { height: LEVEL_PIC_H, overflow: 'hidden', backgroundColor: '#7EC8EB' },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(22,28,58,0.55)', alignItems: 'center', justifyContent: 'center' },
  facts: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, paddingTop: 6 },
  blocks: { fontSize: 11, color: '#FFFFFF' },
  arena: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, height: 20, paddingHorizontal: 5,
    borderRadius: 6, backgroundColor: '#566080', borderWidth: 1.5, borderColor: '#8A96B8',
  },
  arenaOpen: { backgroundColor: '#1D75E8', borderColor: '#7DD3FF' },
  arenaText: { fontSize: 10, color: '#FFFFFF' },
  needs: { paddingHorizontal: 4, paddingTop: 5, paddingBottom: 6, minHeight: 88 },
  needTitle: { fontSize: 9.5, color: '#AFC0E8', textAlign: 'center' },
  needGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4, justifyContent: 'center' },
  need: {
    width: 56, height: 30, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 3,
    borderRadius: 6, backgroundColor: '#1D2850', borderWidth: 1, borderColor: '#4A5FA8',
  },
  // one or two of them: a full row each
  needWide: { width: 116, gap: 6, paddingHorizontal: 7 },
  needTextWide: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  needNameWide: { fontSize: 12.5 },
  needNameStacked: { fontSize: 11 },
  needLvWide: { fontSize: 10.5 },
  needImg: { width: 18, height: 22 },
  needName: { fontSize: 10, color: '#FFFFFF' },
  needLv: { fontSize: 8, color: '#D5E6EE' },
  close: {
    position: 'absolute', top: 12, right: -20, width: 38, height: 38, borderRadius: 8, zIndex: 3,
    backgroundColor: '#252B3D', borderWidth: 1.5, borderBottomWidth: 2.5,
    borderColor: '#060810', borderTopColor: '#4A5678',
    transform: [{ skewX: '-6deg' }], alignItems: 'center', justifyContent: 'center',
  },
});
