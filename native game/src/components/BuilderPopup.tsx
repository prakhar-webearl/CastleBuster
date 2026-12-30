import React, { useMemo } from 'react';
import { Image, Modal, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BUILDER_LEVELS, BUILDER_MAX_LEVEL, builderSeconds } from '../features/castle/arenaBuilders';
import { formatBuildTime } from '../features/castle/buildTimes';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { PopupFrame } from './GamePopup';
import { GameText, HudStrokeText as OutlineText } from './GameText';
import { HeroTrainFx, TrainBar } from './HeroTrainFx';
import { ResIcon } from './MenuIcons';
import { TouchableOpacity } from './SoundTouchable';

/** The arena builder: what he does now, his levels and how quick each one is, and the next upgrade. */
export const BuilderPopup: React.FC<{
  /** His picture at each level. */
  images: any[];
  level: number;
  /** What keeps him busy (a block, or going up a level): time left and the price to finish it now. */
  job: { upgrade: boolean; time: string; gems: number; progress: number } | null;
  /** Seconds a new block takes at this arena without any builder level (for the example). */
  blockSeconds: number;
  gems: number;
  onUpgrade: () => void;
  onFinish: () => void;
  onClose: () => void;
}> = ({ images, level, job, blockSeconds, gems, onUpgrade, onFinish, onClose }) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const next = level < BUILDER_MAX_LEVEL ? BUILDER_LEVELS[level] : null;
  // the button: finish what he is doing, or the next level
  const price = job ? job.gems : next?.gems ?? 0;
  const canPay = gems >= price;
  const note = !canPay
    ? `You need ${price} gems, you have ${gems}. Get gems from the daily reward and the Trophy Road.`
    : job?.upgrade ? "Your builder can't build until the upgrade is done."
    : !next ? 'Your builder is at his best!'
    : job ? 'You can upgrade your builder when this job is done.'
    : `The upgrade takes ${formatBuildTime(next.sec)}. Your builder can't build until it is done.`;
  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <PopupFrame
          title="Builder"
          width={470}
          onClose={onClose}
          footer={next || job ? (
            <TouchableOpacity
              style={styles.btn}
              onPress={job ? onFinish : onUpgrade}
              disabled={!canPay}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel={job ? 'Finish now' : `Upgrade builder to level ${level + 1}`}
            >
              <LinearGradient colors={canPay ? ['#BDF56C', '#76D944'] : ['#8A93A8', '#5E667A']} style={styles.btnFill}>
                <ResIcon name="gem" size={s(22)} style={styles.straight} />
                <OutlineText style={styles.btnText} strokeWidth={s(1)}>{`${price}  ${job ? 'Finish Now' : 'Upgrade'}`}</OutlineText>
              </LinearGradient>
            </TouchableOpacity>
          ) : undefined}
        >
          <View style={[styles.body, !next && !job && { paddingBottom: s(18) }]}>
            <View style={styles.head}>
              <Image source={images[level - 1]} style={styles.face} resizeMode="contain" />
              <View style={{ flex: 1 }}>
                <OutlineText style={styles.name} strokeWidth={s(1.4)}>{BUILDER_LEVELS[level - 1].name}</OutlineText>
                <GameText style={styles.status}>{job ? `${job.upgrade ? 'Upgrading' : 'Building'}: ${job.time} left` : 'Free. Ready to build!'}</GameText>
              </View>
              <LinearGradient colors={['#35B5FF', '#0D6BE8']} style={styles.levelBox}>
                <OutlineText style={styles.levelText} strokeWidth={s(1.4)}>{next ? `LV ${level} → ${level + 1}` : `LV ${level} MAX`}</OutlineText>
              </LinearGradient>
            </View>

            {job?.upgrade && next ? (
              // going up a level: he charges with power, the next look waits in the dark
              <>
                <View style={styles.train}>
                  <HeroTrainFx active width={s(120)} height={s(92)}>
                    <Image source={images[level - 1]} style={styles.trainFace} resizeMode="contain" />
                  </HeroTrainFx>
                  <GameText style={styles.trainArrow}>▶</GameText>
                  <View style={styles.trainNext}>
                    <Image source={images[level]} style={[styles.trainFace, { tintColor: '#3D4975' }]} resizeMode="contain" />
                    <View style={styles.trainGain}><GameText style={styles.trainGainText}>{`${Math.round(next.cut * 100)}% less time`}</GameText></View>
                  </View>
                </View>
                <View style={styles.trainBar}>
                  <TrainBar progress={job.progress} />
                  <OutlineText style={styles.trainTime} strokeWidth={s(1.3)}>{job.time}</OutlineText>
                </View>
              </>
            ) : (
            <>
            <GameText style={styles.stepsTitle}>TIME FOR A NEW BLOCK</GameText>
            <View style={styles.steps}>
              {BUILDER_LEVELS.map(({ cut }, i) => {
                const at = i + 1;
                const isNext = at === level + 1;
                return (
                  <View key={at} style={[styles.step, at === level && styles.stepNow, isNext && styles.stepNext, at > level + 1 && { opacity: 0.7 }]}>
                    <Image source={images[i]} style={styles.stepFace} resizeMode="contain" />
                    <View style={styles.stepCopy}>
                      <GameText style={[styles.stepLevel, at === level && { color: '#2A2208' }]}>{at === level ? `LV ${at} • NOW` : at === BUILDER_MAX_LEVEL ? `LV ${at} • MAX` : `LV ${at}`}</GameText>
                      <OutlineText style={styles.stepTime} strokeWidth={s(1.3)}>{formatBuildTime(builderSeconds(blockSeconds, at))}</OutlineText>
                      <GameText style={[styles.stepCut, at === level && { color: '#2A2208' }]}>{cut ? `${Math.round(cut * 100)}% less time` : 'Normal time'}</GameText>
                    </View>
                  </View>
                );
              })}
            </View>
            </>
            )}
            <GameText style={styles.note}>{note}</GameText>
          </View>
        </PopupFrame>
      </View>
    </Modal>
  );
};

const RAW_STYLES = {
  backdrop: { flex: 1, backgroundColor: 'rgba(6,10,24,0.6)', alignItems: 'center', justifyContent: 'center' },
  body: { paddingTop: 20, paddingHorizontal: 18, paddingBottom: 38, gap: 12 },
  head: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 58, paddingHorizontal: 10, borderRadius: 9,
    backgroundColor: 'rgba(18, 24, 48, 0.72)', borderWidth: 2, borderColor: '#080B14',
  },
  // stands on the bar and rises out of its top
  face: { width: 78, height: 74, marginTop: -18 },
  name: { color: '#FFFFFF', fontSize: 18 },
  status: { color: '#C3CAD6', fontSize: 12 },
  levelBox: {
    height: 38, paddingHorizontal: 12, borderRadius: 7, justifyContent: 'center',
    borderWidth: 1.5, borderBottomWidth: 2.5, borderColor: '#080B14',
  },
  levelText: { color: '#FFFFFF', fontSize: 16 },
  stepsTitle: { color: '#FFFFFF', fontSize: 11, textAlign: 'center', marginBottom: -6 },
  steps: { flexDirection: 'row', gap: 7 },
  step: {
    flex: 1, flexDirection: 'row', alignItems: 'center', height: 78, borderRadius: 8, paddingRight: 4,
    backgroundColor: '#161B33', borderWidth: 1.5, borderBottomWidth: 2.5, borderColor: '#080B14',
  },
  stepFace: { width: 52, height: 62 },
  stepCopy: { flex: 1, alignItems: 'center', gap: 2 },
  stepNow: { backgroundColor: '#F7BE27', borderColor: '#FFF0A8', borderBottomColor: '#A87808' },
  stepNext: { borderColor: '#7CF07A', borderBottomColor: '#4FAE2A' },
  stepLevel: { color: '#C3CAD6', fontSize: 11 },
  stepTime: { color: '#FFFFFF', fontSize: 18 },
  stepCut: { color: '#7CF07A', fontSize: 9.5 },
  train: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 26, height: 112, borderRadius: 9, overflow: 'hidden',
    backgroundColor: '#161B33', borderWidth: 2, borderColor: '#080B14',
  },
  trainFace: { width: 120, height: 92 },
  trainArrow: { color: '#FFE06A', fontSize: 22 },
  trainNext: { width: 120, height: 92, alignItems: 'center' },
  trainGain: { position: 'absolute', bottom: 0, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#4CB645' },
  trainGainText: { color: '#FFFFFF', fontSize: 11 },
  trainBar: { height: 24, borderRadius: 6, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0D1122', borderWidth: 2, borderColor: '#080B14' },
  trainTime: { color: '#FFFFFF', fontSize: 14 },
  note: { color: '#C3CAD6', fontSize: 11, textAlign: 'center' },
  btn: {
    position: 'absolute', bottom: 0, minWidth: 170, height: 46, borderRadius: 8, overflow: 'hidden',
    borderWidth: 1.5, borderBottomWidth: 2.5, borderColor: '#080B14', transform: [{ skewX: '-6deg' }],
  },
  btnFill: { flex: 1, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  straight: { transform: [{ skewX: '6deg' }] },
  btnText: { color: '#FFFFFF', fontSize: 18, transform: [{ skewX: '6deg' }] },
} as const;
