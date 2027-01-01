import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { TouchableOpacity } from './SoundTouchable';
import { HudStrokeText as OutlineText } from './GameText';
import { ResIcon } from './MenuIcons';
import { TrainBar, TrainCardFx } from './HeroTrainFx';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { AmmoType } from '../types/game';
import { HERO_ICONS } from '../features/units/heroIcons';
import {
  formatTrainTime,
  getTrainSecondsForSteps,
  getUnitStatsForLevel,
  getUpgradeCostForSteps,
  HeroTraining,
  maxUpgradeSteps,
  OwnedUnit,
  trainFinishGems,
} from '../features/units/unitsRules';

/**
 * Upgrade a hero (Units page): the hero and what changes, the level bar with cards, and a
 * slider to go up several levels at once when there are cards and coins for it.
 */

interface Props {
  visible: boolean;
  unit: OwnedUnit | null;
  name: string;
  maxLevel: number;
  coins: number;
  gems: number;
  gemsPerCard: number;
  onClose: () => void;
  onUpgrade: (levels: number) => void;
  onBuyCards?: (count: number, gemCost: number) => void;
  /** The hero in training right now (any hero), or null. */
  training?: HeroTraining | null;
  /** Name of the hero in training, for the busy button. */
  trainingName?: string;
  onFinishTraining?: (gemCost: number) => void;
}

export function Stopwatch({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M9.5 1.5h5v2.2h-5z" fill="#F2A900" />
      <Path d="M12 4.9a8.6 8.6 0 1 1 0 17.2 8.6 8.6 0 0 1 0-17.2z" fill="#FFD23A" stroke="#7A4B00" strokeWidth={1.6} />
      <Path d="M12 7.1a6.4 6.4 0 1 1 0 12.8 6.4 6.4 0 0 1 0-12.8z" fill="#FFF6D6" />
      <Path d="M12 13.5V9.2M12 13.5l3 2" stroke="#7A4B00" strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function UpArrow({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 2 22 13h-6v9H8v-9H2z" fill="#3BAEFF" stroke="#124FA3" strokeWidth={1.4} strokeLinejoin="round" />
    </Svg>
  );
}
function RightArrow({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M3 9h10V4l8 8-8 8v-5H3z" fill="#FFFFFF" stroke="#1A1F33" strokeWidth={1.4} strokeLinejoin="round" />
    </Svg>
  );
}
function GemGlyph({ size }: { size: number }) {
  return <ResIcon name="gem" size={size} />;
}

/** Steps slider: drag the white knob between 1 and `max` levels. */
function LevelSlider({ value, max, onChange, width, from }: { value: number; max: number; onChange: (v: number) => void; width: number; from: number }) {
  const { s } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(SLIDER, s, s), [s]);
  const knob = s(26);
  const track = Math.max(10, width - knob);
  const stepX = (v: number) => (max <= 1 ? track : ((v - 1) / (max - 1)) * track);
  const startX = useRef(0);
  const live = useRef({ value, max, track });
  live.current = { value, max, track };
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          // tap anywhere on the track jumps there
          const x = e.nativeEvent.locationX - knob / 2;
          startX.current = x;
          const { max: m, track: t } = live.current;
          onChange(Math.max(1, Math.min(m, Math.round((x / t) * (m - 1)) + 1)));
        },
        onPanResponderMove: (_e, g) => {
          const { max: m, track: t } = live.current;
          const x = startX.current + g.dx;
          onChange(Math.max(1, Math.min(m, Math.round((x / t) * (m - 1)) + 1)));
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [knob]
  );
  const x = stepX(value);
  return (
    <View style={{ width, height: s(44) }} {...pan.panHandlers}>
      <View pointerEvents="none" style={[styles.bubble, { left: x + knob / 2 - s(26) }]}>
        <OutlineText style={styles.bubbleText} strokeWidth={s(1.1)}>{`Lvl. ${from + value}`}</OutlineText>
        <View style={styles.bubbleTip} />
      </View>
      <View pointerEvents="none" style={[styles.track, { left: knob / 2, right: knob / 2 }]}>
        <LinearGradient colors={['#4FC3FF', '#1D75E8']} style={[styles.fill, { width: x }]} />
      </View>
      <View pointerEvents="none" style={[styles.knob, { width: knob, height: knob, borderRadius: knob / 2, left: x }]}>
        <View style={styles.knobDot} />
      </View>
    </View>
  );
}
const SLIDER = StyleSheet.create({
  track: { position: 'absolute', top: 22, height: 14, borderRadius: 7, backgroundColor: '#12172A', borderWidth: 1.5, borderColor: '#3E4A72', overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  knob: { position: 'absolute', top: 16, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: '#B9C2D6', alignItems: 'center', justifyContent: 'center' },
  knobDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#3BAEFF' },
  bubble: { position: 'absolute', top: -6, width: 52, alignItems: 'center' },
  bubbleText: { fontSize: 11, color: '#FFFFFF' },
  bubbleTip: { width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 6, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#FFFFFF' },
});

export default function HeroUpgradePopup({ visible, unit, name, maxLevel, coins, gems, gemsPerCard, onClose, onUpgrade, onBuyCards, training, trainingName, onFinishTraining }: Props) {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const { width: winW, height: winH } = useWindowDimensions();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const fit = box.h > 0 ? Math.min(1, (winH * 0.94) / box.h, (winW * 0.94) / box.w) : 1;

  const canSteps = unit ? maxUpgradeSteps(unit, coins) : 0;
  const [steps, setSteps] = useState(1);
  // a new hero or new cards/coins: start at the most it can go up (at least one)
  useEffect(() => {
    setSteps(Math.max(1, canSteps));
  }, [unit?.defId, unit?.level, canSteps, visible]);

  // tick once a second while something trains, for the countdown
  const [nowMs, setNow] = useState(Date.now());
  useEffect(() => {
    if (!visible || !training) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [visible, training]);

  if (!unit) return null;
  const mine = !!training && training.id === unit.defId;
  const otherBusy = !!training && !mine;
  const leftSec = training ? Math.max(0, (training.end - nowMs) / 1000) : 0;
  const totalSec = training ? Math.max(1, (training.end - training.start) / 1000) : 1;
  const finishGems = trainFinishGems(leftSec);
  const atMax = unit.level >= maxLevel;
  const n = atMax ? 0 : Math.max(1, Math.min(steps, Math.max(1, canSteps)));
  const target = mine && training ? unit.level + training.levels : unit.level + n;
  const cost = getUpgradeCostForSteps(unit.level, Math.max(1, n));
  const now = getUnitStatsForLevel(unit.defId as AmmoType, unit.level);
  const next = getUnitStatsForLevel(unit.defId as AmmoType, target);
  const trainSec = getTrainSecondsForSteps(unit.level, Math.max(1, n));
  const missingCards = Math.max(0, cost.cards - unit.cards);
  const coinShort = Math.max(0, cost.coins - coins);
  const ready = !atMax && canSteps >= 1 && !training;
  const gemCost = missingCards * gemsPerCard;
  const cardPct = cost.cards > 0 ? Math.min(1, unit.cards / cost.cards) : 1;

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[styles.wrap, { transform: [{ scale: fit }] }]}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            if (Math.abs(width - box.w) > 1 || Math.abs(height - box.h) > 1) setBox({ w: width, h: height });
          }}
        >
          <View style={styles.tab}>
            <OutlineText style={styles.tabText} strokeWidth={s(1.8)}>Upgrade</OutlineText>
          </View>

          <LinearGradient colors={['#2B3347', '#1B2030']} style={styles.card}>
            <View style={styles.cardInner}>
            {/* hero + stats + cards */}
            <View style={styles.top}>
              <View style={styles.portrait}>
                <LinearGradient colors={['#4FC3FF', '#1D75E8']} style={StyleSheet.absoluteFill} />
                <Image source={HERO_ICONS[unit.defId as AmmoType]} style={styles.portraitImg} resizeMode="cover" />
                {mine ? <TrainCardFx width={s(53)} height={s(53)} /> : null}
                <View style={styles.lvlTag}>
                  <OutlineText style={styles.lvlTagText} strokeWidth={s(1.2)}>{`LVL ${unit.level}`}</OutlineText>
                </View>
              </View>
              <View style={styles.topMid}>
                <OutlineText style={styles.name} strokeWidth={s(1.4)} numberOfLines={1}>{name}</OutlineText>
                <View style={styles.statRow}>
                  {[
                    { label: 'HEALTH', v: now.hp, gain: next.hp - now.hp },
                    { label: 'DAMAGE', v: now.damage, gain: next.damage - now.damage },
                  ].map((r) => (
                    <View key={r.label} style={styles.statBox}>
                      <OutlineText style={styles.statLabel} strokeWidth={s(0.9)}>{r.label}</OutlineText>
                      <View style={styles.statLine}>
                        <OutlineText style={styles.statValue} strokeWidth={s(1.2)}>{String(r.v)}</OutlineText>
                        {!atMax ? <OutlineText style={styles.statGain} strokeWidth={s(1.2)}>{`+${r.gain}`}</OutlineText> : null}
                      </View>
                    </View>
                  ))}
                </View>
              </View>
              {/* blue box: buy the missing cards with gems, or the cards this hero has */}
              {missingCards > 0 && !atMax && !mine && onBuyCards ? (
                <TouchableOpacity
                  activeOpacity={0.88}
                  disabled={gems < gemCost}
                  onPress={() => onBuyCards(missingCards, gemCost)}
                  style={[styles.blueBox, gems < gemCost && { opacity: 0.55 }]}
                >
                  <LinearGradient colors={['#35B5FF', '#0D6BE8']} style={styles.blueFill}>
                    <View style={{ alignItems: 'center', transform: [{ skewX: '4deg' }] }}>
                      <OutlineText style={styles.blueTitle} strokeWidth={s(1.1)}>{`Buy ${missingCards} card${missingCards > 1 ? 's' : ''}`}</OutlineText>
                      <View style={styles.blueLine}>
                        <GemGlyph size={s(18)} />
                        <OutlineText style={[styles.blueValue, gems < gemCost && styles.bad]} strokeWidth={s(1.3)}>{String(gemCost)}</OutlineText>
                      </View>
                    </View>
                  </LinearGradient>
                </TouchableOpacity>
              ) : (
                <View style={styles.blueBox}>
                  <LinearGradient colors={['#35B5FF', '#0D6BE8']} style={styles.blueFill}>
                    <View style={{ alignItems: 'center', transform: [{ skewX: '4deg' }] }}>
                      <OutlineText style={styles.blueTitle} strokeWidth={s(1.1)}>Cards</OutlineText>
                      <OutlineText style={styles.blueValue} strokeWidth={s(1.3)}>{String(unit.cards)}</OutlineText>
                    </View>
                  </LinearGradient>
                </View>
              )}
            </View>

            {mine && training ? (
              <View style={styles.mid}>
                <View style={styles.midLeft}>
                  <View style={styles.lvRow}>
                    <OutlineText style={styles.lvText} strokeWidth={s(1.2)}>{`Lvl. ${unit.level}`}</OutlineText>
                    <RightArrow size={s(20)} />
                    <OutlineText style={styles.lvText} strokeWidth={s(1.2)}>{`Lvl. ${target}`}</OutlineText>
                  </View>
                  <View style={styles.barRow}>
                    <UpArrow size={s(28)} />
                    <View style={styles.bar}>
                      <TrainBar progress={1 - leftSec / totalSec} />
                      <OutlineText style={styles.barText} strokeWidth={s(1.1)}>Training…</OutlineText>
                    </View>
                  </View>
                </View>
                <View style={styles.midRight}>
                  <OutlineText style={styles.costTitle} strokeWidth={s(1.1)}>Time left</OutlineText>
                  <View style={styles.chip}>
                    <Stopwatch size={s(20)} />
                    <OutlineText style={styles.chipText} strokeWidth={s(1.2)}>{formatTrainTime(leftSec)}</OutlineText>
                  </View>
                </View>
              </View>
            ) : atMax ? (
              <View style={styles.mid}>
                <OutlineText style={styles.maxText} strokeWidth={s(1.4)}>{`MAX LEVEL ${unit.level}`}</OutlineText>
              </View>
            ) : (
              <>
                {/* level change + cards bar, coins needed */}
                <View style={styles.mid}>
                  <View style={styles.midLeft}>
                    <View style={styles.lvRow}>
                      <OutlineText style={styles.lvText} strokeWidth={s(1.2)}>{`Lvl. ${unit.level}`}</OutlineText>
                      <RightArrow size={s(20)} />
                      <OutlineText style={styles.lvText} strokeWidth={s(1.2)}>{`Lvl. ${target}`}</OutlineText>
                    </View>
                    <View style={styles.barRow}>
                      <UpArrow size={s(28)} />
                      <View style={styles.bar}>
                        <LinearGradient colors={missingCards > 0 ? ['#4FA7FF', '#2370D8'] : ['#4FC3FF', '#1D75E8']} style={[styles.barFill, { width: `${Math.max(6, cardPct * 100)}%` }]} />
                        <OutlineText style={styles.barText} strokeWidth={s(1.1)}>{`${unit.cards}/${cost.cards}`}</OutlineText>
                      </View>
                    </View>
                  </View>
                  <View style={styles.midRight}>
                    <OutlineText style={styles.costTitle} strokeWidth={s(1.1)}>Time to train</OutlineText>
                    <View style={styles.chip}>
                      <Stopwatch size={s(20)} />
                      <OutlineText style={styles.chipText} strokeWidth={s(1.2)}>{formatTrainTime(trainSec)}</OutlineText>
                    </View>
                  </View>
                </View>

                {/* what this upgrade needs: cards and coins (red = not enough yet) */}
                <View style={styles.needRow}>
                  <OutlineText style={styles.needTitle} strokeWidth={s(1.1)}>Needed:</OutlineText>
                  <View style={[styles.needChip, missingCards > 0 && styles.needChipShort]}>
                    {/* this hero's own card */}
                    <View style={styles.needCard}>
                      <LinearGradient colors={['#4FC3FF', '#1D75E8']} style={StyleSheet.absoluteFill} />
                      <Image source={HERO_ICONS[unit.defId as AmmoType]} style={styles.needCardImg} resizeMode="cover" />
                    </View>
                    <View>
                      <OutlineText style={styles.needCardName} strokeWidth={s(0.9)} numberOfLines={1}>{`${name} cards`}</OutlineText>
                      <OutlineText style={[styles.chipText, missingCards > 0 && styles.bad]} strokeWidth={s(1.2)}>{String(cost.cards)}</OutlineText>
                    </View>
                  </View>
                  <View style={[styles.needChip, coinShort > 0 && styles.needChipShort]}>
                    <ResIcon name="coin" size={s(18)} />
                    <OutlineText style={[styles.chipText, coinShort > 0 && styles.bad]} strokeWidth={s(1.2)}>{String(cost.coins)}</OutlineText>
                  </View>
                </View>

                {/* several levels at once */}
                {canSteps > 1 && !training && (
                  <View style={styles.sliderRow}>
                    <OutlineText style={styles.sliderEnd} strokeWidth={s(1.1)}>{`Lvl. ${unit.level + 1}`}</OutlineText>
                    <LevelSlider value={n} max={canSteps} onChange={setSteps} width={s(220)} from={unit.level} />
                    <OutlineText style={styles.sliderEnd} strokeWidth={s(1.1)}>{`Lvl. ${unit.level + canSteps}`}</OutlineText>
                  </View>
                )}
              </>
            )}
            </View>
          </LinearGradient>

          <TouchableOpacity style={styles.close} onPress={onClose} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Close">
            <Svg width={s(18)} height={s(18)} viewBox="0 0 24 24" style={{ transform: [{ skewX: '6deg' }] }}>
              <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#060810" strokeWidth={6.5} strokeLinecap="round" />
              <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
            </Svg>
          </TouchableOpacity>

          {mine && training && onFinishTraining ? (
            <TouchableOpacity
              style={[styles.btn, gems < finishGems && styles.btnOff]}
              disabled={gems < finishGems}
              onPress={() => onFinishTraining(finishGems)}
              activeOpacity={0.88}
              accessibilityRole="button"
            >
              <LinearGradient colors={gems >= finishGems ? ['#35B5FF', '#0D6BE8'] : ['#8A93A8', '#5E667A']} style={[styles.btnFill, { borderBottomColor: '#0E3F96' }]}>
                <View style={{ alignItems: 'center', transform: [{ skewX: '6deg' }] }}>
                  <OutlineText style={styles.btnTitle} strokeWidth={s(1.3)}>Finish now</OutlineText>
                  <View style={styles.btnLine}>
                    <GemGlyph size={s(20)} />
                    <OutlineText style={styles.btnValue} strokeWidth={s(1.5)}>{String(finishGems)}</OutlineText>
                  </View>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          ) : !atMax && (
            <TouchableOpacity
              style={[styles.btn, !ready && styles.btnOff]}
              disabled={!ready}
              onPress={() => onUpgrade(n)}
              activeOpacity={0.88}
              accessibilityRole="button"
            >
              <LinearGradient colors={ready ? ['#4FC3FF', '#1D75E8'] : ['#8A93A8', '#5E667A']} style={styles.btnFill}>
                <View style={{ alignItems: 'center', transform: [{ skewX: '6deg' }] }}>
                  {ready ? (
                    <>
                      <OutlineText style={styles.btnTitle} strokeWidth={s(1.3)}>Upgrade</OutlineText>
                      <View style={styles.btnLine}>
                        <ResIcon name="coin" size={s(20)} />
                        <OutlineText style={styles.btnValue} strokeWidth={s(1.5)}>{String(cost.coins)}</OutlineText>
                      </View>
                    </>
                  ) : (
                    otherBusy ? (
                      <>
                        <OutlineText style={styles.btnTitle} strokeWidth={s(1.3)}>{`${trainingName || 'A hero'} is training`}</OutlineText>
                        <View style={styles.btnLine}>
                          <Stopwatch size={s(18)} />
                          <OutlineText style={styles.btnValue} strokeWidth={s(1.5)}>{formatTrainTime(leftSec)}</OutlineText>
                        </View>
                      </>
                    ) : (
                      <OutlineText style={styles.btnNeed} strokeWidth={s(1.3)}>
                        {missingCards > 0 && coinShort > 0
                          ? `Need ${missingCards} card${missingCards > 1 ? 's' : ''} + ${coinShort} coins`
                          : missingCards > 0
                            ? `Need ${missingCards} more card${missingCards > 1 ? 's' : ''}`
                            : `Need ${coinShort} more coins`}
                      </OutlineText>
                    )
                  )}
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
  wrap: { width: 400, paddingTop: 34, paddingBottom: 26, alignItems: 'center' },
  tab: {
    position: 'absolute', top: 0, zIndex: 2, minWidth: 160, height: 36, paddingHorizontal: 22,
    backgroundColor: '#060810', borderTopLeftRadius: 10, borderTopRightRadius: 10,
    borderWidth: 1.5, borderBottomWidth: 0, borderColor: '#04060B',
    alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-6deg' }],
  },
  tabText: { fontSize: 18, color: '#FFFFFF', transform: [{ skewX: '6deg' }] },
  card: {
    width: '100%', borderRadius: 14, borderWidth: 1.5, borderColor: 'rgba(130,152,210,0.32)',
    paddingTop: 18, paddingHorizontal: 14, paddingBottom: 34,
    transform: [{ skewX: '-5deg' }],
    shadowColor: '#000000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.45, shadowRadius: 14,
    elevation: 10,
  },
  cardInner: { gap: 10, transform: [{ skewX: '5deg' }] },
  top: {
    flexDirection: 'row', alignItems: 'center', gap: 8, padding: 7, borderRadius: 9,
    backgroundColor: 'rgba(18, 24, 48, 0.72)', borderWidth: 2, borderColor: '#080B14',
    transform: [{ skewX: '-4deg' }],
  },
  portrait: { width: 58, height: 58, borderRadius: 8, overflow: 'hidden', borderWidth: 2.5, borderColor: '#FFFFFF', transform: [{ skewX: '4deg' }] },
  portraitImg: { width: '100%', height: '100%' },
  lvlTag: { position: 'absolute', top: 1, left: 0, right: 0, alignItems: 'center' },
  lvlTagText: { fontSize: 11, color: '#7FE3FF' },
  topMid: { flex: 1, gap: 3, transform: [{ skewX: '4deg' }] },
  name: { fontSize: 14, color: '#FFFFFF' },
  statRow: { flexDirection: 'row', gap: 5 },
  statBox: { flex: 1, borderRadius: 6, backgroundColor: '#161B33', paddingVertical: 3, alignItems: 'center' },
  statLabel: { fontSize: 8.5, color: '#C9D3EC' },
  statLine: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  statValue: { fontSize: 13, color: '#FFFFFF' },
  statGain: { fontSize: 13, color: '#4FC3FF' },
  blueBox: { width: 86, height: 54, borderRadius: 7, overflow: 'hidden', borderWidth: 1.5, borderBottomWidth: 2.5, borderColor: '#080B14' },
  blueFill: { flex: 1, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: '#0E3F96' },
  blueTitle: { fontSize: 10, color: '#FFFFFF' },
  blueLine: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  blueValue: { fontSize: 15, color: '#FFFFFF' },
  mid: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 10, borderRadius: 9,
    backgroundColor: 'rgba(18, 24, 48, 0.72)', borderWidth: 2, borderColor: '#080B14', justifyContent: 'center',
    transform: [{ skewX: '-4deg' }],
  },
  midLeft: { flex: 1, gap: 4, transform: [{ skewX: '4deg' }] },
  lvRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  lvText: { fontSize: 13, color: '#FFFFFF' },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  bar: { flex: 1, height: 20, borderRadius: 4, backgroundColor: '#12172A', borderWidth: 1.5, borderColor: '#080B14', justifyContent: 'center', overflow: 'hidden' },
  barFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  barText: { fontSize: 11, color: '#FFFFFF', textAlign: 'center' },
  midRight: { alignItems: 'center', gap: 4, transform: [{ skewX: '4deg' }] },
  costTitle: { fontSize: 11, color: '#FFFFFF' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 76, height: 32, paddingHorizontal: 8, borderRadius: 7, backgroundColor: 'rgba(12, 16, 34, 0.85)', borderWidth: 1.5, borderColor: '#080B14', justifyContent: 'center' },
  chipText: { fontSize: 14, color: '#FFFFFF' },
  bad: { color: '#FF6B5E' },
  maxText: { fontSize: 16, color: '#FFD84A', transform: [{ skewX: '4deg' }] },
  sliderRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 8, paddingTop: 6, borderRadius: 9,
    backgroundColor: 'rgba(18, 24, 48, 0.72)', borderWidth: 2, borderColor: '#080B14',
    transform: [{ skewX: '-4deg' }],
  },
  needRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 9,
    backgroundColor: 'rgba(18, 24, 48, 0.72)', borderWidth: 2, borderColor: '#080B14',
  },
  needTitle: { fontSize: 12, color: '#FFFFFF' },
  needChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 84, height: 36, paddingHorizontal: 8, borderRadius: 7,
    backgroundColor: 'rgba(12, 16, 34, 0.85)', borderWidth: 1.5, borderColor: '#1D75E8', justifyContent: 'center',
  },
  needChipShort: { borderColor: '#B8433A' },
  needCard: { width: 20, height: 26, borderRadius: 3, overflow: 'hidden', borderWidth: 1.5, borderColor: '#FFFFFF' },
  needCardImg: { width: '100%', height: '100%' },
  needCardName: { fontSize: 8.5, color: '#C9D3EC', maxWidth: 120 },
  sliderEnd: { fontSize: 11, color: '#FFFFFF' },
  close: {
    position: 'absolute', top: 10, right: -16, width: 38, height: 38, borderRadius: 9, zIndex: 3,
    backgroundColor: '#252B3D', borderWidth: 1.5, borderColor: 'rgba(130,152,210,0.35)',
    transform: [{ skewX: '-5deg' }], alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 6,
    elevation: 8,
  },
  btn: {
    position: 'absolute', bottom: 0, minWidth: 154, height: 50, borderRadius: 10, overflow: 'hidden',
    transform: [{ skewX: '-5deg' }],
  },
  btnOff: { opacity: 0.8 },
  btnFill: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  btnTitle: { fontSize: 13, color: '#FFFFFF' },
  btnLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  btnValue: { fontSize: 18, color: '#FFFFFF' },
  btnNeed: { fontSize: 13, color: '#FFFFFF' },
});
