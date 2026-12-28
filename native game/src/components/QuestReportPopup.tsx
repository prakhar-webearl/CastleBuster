import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Rect } from 'react-native-svg';
import { DailyTasksState, getTaskDef, todayKey, weekKey } from '../features/economy/dailyTasks';
import { Collected, isRowDone, keyDate, QuestHistory, QuestRow, withCurrent } from '../features/economy/questHistory';
import { formatAmount } from '../utils/formatAmount';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { PopupFrame } from './GamePopup';
import { HudStrokeText as OutlineText } from './GameText';
import { ResIcon } from './MenuIcons';
import { TouchableOpacity } from './SoundTouchable';

const RES = [['coins', 'coin'], ['wood', 'wood'], ['gems', 'gem']] as const;
const DAY_NAMES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKLY = 7; // the tile after the seven days

const dayAt = (monday: Date, i: number) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
const shortDate = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;

/** Three bars: the report button's icon. */
export function ReportIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={2.5} y={12} width={5} height={9} rx={1.2} fill="#4FD13F" />
      <Rect x={9.5} y={7} width={5} height={14} rx={1.2} fill="#FFC21A" />
      <Rect x={16.5} y={2.5} width={5} height={18.5} rx={1.2} fill="#35B5FF" />
    </Svg>
  );
}

function Arrow({ size, back }: { size: number; back?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={back ? 'M15.5 4.5 L8 12 L15.5 19.5' : 'M8.5 4.5 L16 12 L8.5 19.5'} fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

interface Props {
  daily: DailyTasksState;
  weekly: DailyTasksState;
  history: QuestHistory;
  trophies: number;
  onClose: () => void;
}

/** One week of quests: what was done each day and every reward collected; the arrows go to other weeks. */
export function QuestReportPopup({ daily, weekly, history, trophies, onClose }: Props) {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const all = useMemo(() => withCurrent(history, daily, weekly, trophies), [history, daily, weekly, trophies]);
  const today = todayKey();
  const thisWeek = weekKey();

  const [at, setAt] = useState(0); // 0 = the newest week
  const week = all.weeks[at];
  const monday = keyDate(week?.week ?? thisWeek);
  const days = useMemo(() => new Map(all.days.map((d) => [d.day, d])), [all]);
  const dayKeys = DAY_NAMES.map((_, i) => todayKey(dayAt(monday, i).getTime()));
  // opens at today; another week at its last day with quests
  const firstPick = () => {
    const now = dayKeys.indexOf(today);
    if (now >= 0) return now;
    const last = dayKeys.map((k) => days.has(k)).lastIndexOf(true);
    return last < 0 ? WEEKLY : last;
  };
  const [picked, setPicked] = useState<number | null>(null);
  const pick = picked ?? firstPick();
  const go = (step: number) => { setAt(at + step); setPicked(null); };

  const day = pick === WEEKLY ? undefined : days.get(dayKeys[pick]);
  const rows: QuestRow[] = pick === WEEKLY ? week?.quests ?? [] : day?.quests ?? [];
  const got: Collected = (pick === WEEKLY ? week?.weeklyGot : day?.got) ?? { coins: 0, wood: 0, gems: 0 };
  const open = pick === WEEKLY ? week?.week === thisWeek : dayKeys[pick] === today;
  const name = week?.week === thisWeek ? 'This Week' : `${shortDate(monday)} - ${shortDate(dayAt(monday, 6))}`;

  const amounts = (c: Collected, big?: boolean) => RES.map(([key, icon]) => (
    <View key={key} style={styles.amount}>
      <ResIcon name={icon} size={s(big ? 24 : 16)} />
      <OutlineText style={big ? styles.amountBig : styles.amountText} strokeWidth={s(big ? 1.4 : 1)}>{formatAmount(c[key])}</OutlineText>
    </View>
  ));

  const tile = (i: number) => {
    const list = i === WEEKLY ? week?.quests ?? [] : days.get(dayKeys[i])?.quests ?? [];
    const done = list.filter(isRowDone).length;
    const full = list.length > 0 && done === list.length;
    const on = i === pick;
    return (
      <TouchableOpacity
        key={i}
        activeOpacity={0.85}
        onPress={() => setPicked(i)}
        style={[styles.day, i === WEEKLY && styles.dayWeekly, !list.length && styles.dayEmpty, on && styles.dayOn]}
        accessibilityRole="button"
        accessibilityLabel={`${i === WEEKLY ? 'Weekly quests' : DAY_NAMES[i]}, ${done} of ${list.length} done`}
      >
        <LinearGradient
          colors={!list.length ? ['#414B70', '#343D5E'] : full ? ['#5BD645', '#2E9E27'] : i === WEEKLY ? ['#9B4DFF', '#621EC8'] : ['#0095FF', '#005AE0']}
          style={styles.dayFill}
        >
          <OutlineText style={styles.dayName} strokeWidth={s(1)}>{i === WEEKLY ? 'WEEKLY' : DAY_NAMES[i]}</OutlineText>
          <OutlineText style={styles.dayDone} strokeWidth={s(1.3)}>{list.length ? `${done}/${list.length}` : '-'}</OutlineText>
          <OutlineText style={styles.dayDate} strokeWidth={s(0.9)}>{i === WEEKLY ? 'Quests' : shortDate(dayAt(monday, i))}</OutlineText>
        </LinearGradient>
      </TouchableOpacity>
    );
  };

  const row = (r: QuestRow, i: number) => {
    const [id, have, target, claimed] = r;
    const def = getTaskDef({ id, have, claimed: !!claimed, target, reward: {} });
    const done = isRowDone(r);
    const state = claimed ? 'Collected' : done ? (open ? 'Ready' : 'Not collected') : `${have}/${target}`;
    return (
      <View key={`${id}${i}`} style={[styles.quest, claimed ? styles.questGot : done && styles.questReady]}>
        <OutlineText style={styles.questTitle} strokeWidth={s(1)} numberOfLines={1}>{def?.title ?? 'Quest'}</OutlineText>
        <OutlineText style={[styles.questState, claimed ? styles.stateGot : done ? styles.stateReady : null]} strokeWidth={s(1)}>{state}</OutlineText>
      </View>
    );
  };

  const empty = pick !== WEEKLY && dayKeys[pick] > today
    ? 'This day is still to come.'
    : at > 0 && !week?.quests.length && !dayKeys.some((k) => days.has(k))
      ? 'Only the totals are kept for older weeks.'
      : 'No quests on this day.';

  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <PopupFrame title="Quest Report" width={640} onClose={onClose}>
          <View style={styles.body}>
            <View style={styles.top}>
              <TouchableOpacity style={[styles.arrow, at >= all.weeks.length - 1 && styles.arrowOff]} disabled={at >= all.weeks.length - 1} onPress={() => go(1)} accessibilityRole="button" accessibilityLabel="Week before">
                <Arrow size={s(18)} back />
              </TouchableOpacity>
              <OutlineText style={styles.weekName} strokeWidth={s(1.5)} numberOfLines={1}>{name}</OutlineText>
              <TouchableOpacity style={[styles.arrow, at === 0 && styles.arrowOff]} disabled={at === 0} onPress={() => go(-1)} accessibilityRole="button" accessibilityLabel="Next week">
                <Arrow size={s(18)} />
              </TouchableOpacity>
              <View style={styles.totals}>
                <OutlineText style={styles.totalLabel} strokeWidth={s(1)}>{`${week?.done ?? 0}/${week?.total ?? 0} done`}</OutlineText>
                {amounts(week?.got ?? { coins: 0, wood: 0, gems: 0 }, true)}
              </View>
            </View>

            <View style={styles.days}>{[0, 1, 2, 3, 4, 5, 6, WEEKLY].map(tile)}</View>

            <View style={styles.list}>
              <View style={styles.listHead}>
                <OutlineText style={styles.listTitle} strokeWidth={s(1.2)}>
                  {pick === WEEKLY ? 'Weekly Quests' : dayKeys[pick] === today ? 'Today' : `${DAY_NAMES[pick]}, ${shortDate(dayAt(monday, pick))}`}
                </OutlineText>
                {day?.bonus && <OutlineText style={styles.bonus} strokeWidth={s(1)}>+ Bonus collected</OutlineText>}
                <View style={styles.listGot}>{amounts(got)}</View>
              </View>
              {rows.length ? (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.quests}>{rows.map(row)}</ScrollView>
              ) : (
                <OutlineText style={styles.empty} strokeWidth={s(1)}>{empty}</OutlineText>
              )}
            </View>
          </View>
        </PopupFrame>
      </View>
    </Modal>
  );
}

const RAW_STYLES = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(6,10,24,0.6)', alignItems: 'center', justifyContent: 'center' },
  body: { paddingTop: 14, paddingBottom: 14, paddingLeft: 18, paddingRight: 24, gap: 9 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  arrow: {
    width: 32, height: 30, borderRadius: 7, alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#0B7BEA', borderWidth: 1.5, borderColor: '#7CC4FF',
  },
  arrowOff: { backgroundColor: '#414B70', borderColor: '#5A6590', opacity: 0.6 },
  weekName: { color: '#FFD03B', fontSize: 17, width: 142, textAlign: 'center' },
  totals: {
    marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 12, height: 34, paddingHorizontal: 12,
    borderRadius: 8, backgroundColor: 'rgba(5, 18, 56, 0.8)', borderWidth: 1.5, borderColor: '#4E86E0',
  },
  totalLabel: { color: '#8BE77A', fontSize: 12 },
  amount: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  amountBig: { color: '#FFFFFF', fontSize: 16 },
  amountText: { color: '#FFFFFF', fontSize: 12 },
  days: { flexDirection: 'row', gap: 6 },
  day: { flex: 1, height: 62, borderRadius: 8, borderWidth: 2, borderColor: '#7CC4FF', overflow: 'hidden' },
  dayWeekly: { borderColor: '#C79BFF' },
  dayEmpty: { borderColor: '#5A6590' },
  dayOn: { borderColor: '#FFE14D' },
  dayFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dayName: { color: '#FFFFFF', fontSize: 10.5 },
  dayDone: { color: '#FFFFFF', fontSize: 17 },
  dayDate: { color: '#DCE8FF', fontSize: 9 },
  list: {
    height: 146, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 7, gap: 6,
    backgroundColor: 'rgba(5, 18, 56, 0.6)', borderWidth: 1.5, borderColor: '#3D5C9E',
  },
  listHead: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 20 },
  listTitle: { color: '#FFFFFF', fontSize: 14 },
  bonus: { color: '#FFD03B', fontSize: 11 },
  listGot: { marginLeft: 'auto', flexDirection: 'row', gap: 10 },
  quests: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 5 },
  quest: {
    width: '49.3%', height: 32, borderRadius: 6, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#25305A', borderWidth: 1.5, borderColor: '#4B5A8F',
  },
  questGot: { backgroundColor: '#17532A', borderColor: '#4FD13F' },
  questReady: { backgroundColor: '#5A4212', borderColor: '#FFC21A' },
  questTitle: { flex: 1, color: '#FFFFFF', fontSize: 11.5 },
  questState: { color: '#C8D4F5', fontSize: 11 },
  stateGot: { color: '#8BE77A' },
  stateReady: { color: '#FFD03B' },
  empty: { color: '#C8D4F5', fontSize: 13, textAlign: 'center', marginTop: 34 },
});
