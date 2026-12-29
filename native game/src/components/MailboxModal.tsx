import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { TouchableOpacity } from './SoundTouchable';
import { HudStrokeText as OutlineText } from './GameText';
import { NoticePopup } from './GamePopup';
import { ResIcon } from './MenuIcons';
import { FlyKey, RewardFlyLayer, useRewardFly, ViewNode } from './RewardFly';
import { playSfx } from '../audio/sfx';
import { claimDaily, useDailyAmounts } from '../store/dailyReward';
import { hasGift, isUnread, shownMails, useMail, WELCOME_ID } from '../store/mailStore';
import { formatAmount } from '../utils/formatAmount';
import { buzz } from '../utils/haptics';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';

const MAILBOX_GIFT_ICON = require('../../assets/common/icons/mailbox_gift.png');

type Amounts = Record<FlyKey, number>;
interface Message {
  id: string;
  title: string;
  body: string;
  category: 'important' | 'event' | 'vote';
  unread: boolean;
  /** The reward waits, or is being asked for. */
  gift: 'none' | 'ready' | 'taken';
  reward: Amounts | null;
  /** The whole text can be opened. */
  opens?: boolean;
}
const DAILY_ID = 'daily';
const RES = [['coins', 'coin'], ['wood', 'wood'], ['gems', 'gem']] as const;

type FilterKey = 'all' | 'unread' | 'important' | 'event' | 'vote';

interface MailboxModalProps {
  visible: boolean;
  dailyReady: boolean;
  dailyLabel: string;
  /** What the player has now: a claimed reward flies to these counters. */
  have: Amounts;
  onClose: () => void;
}

export const MailboxModal: React.FC<MailboxModalProps> = ({
  visible,
  dailyReady,
  dailyLabel,
  have,
  onClose,
}) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [filter, setFilter] = useState<FilterKey>('all');
  const { mails, read, claimed, claiming, markRead, claim, refresh } = useMail();
  const dailyReward = useDailyAmounts();
  const [dailyBusy, setDailyBusy] = useState(false);
  const [opened, setOpened] = useState<{ title: string; message: string } | null>(null);
  // opened: anything new?
  useEffect(() => {
    if (visible) refresh();
    else setOpened(null);
  }, [visible, refresh]);

  const reward = useRewardFly();
  const boxes = useRef<Record<string, ViewNode | null>>({}); // the reward on each card
  const listBox = useRef<ViewNode>(null); // (Claim All while the filter hides the message)
  const shown = useRef(visible); // (an answer can come after the mailbox was closed)
  shown.current = visible;
  const got = (id: string, amounts: Amounts) => {
    playSfx('claim');
    buzz('reward');
    if (shown.current) reward.fly(amounts, boxes.current[id] ?? listBox.current);
  };
  const dailyAsked = useRef(false); // (stops a second tap before the button changes)
  const takeDaily = async () => {
    if (!dailyReady || dailyAsked.current) return;
    dailyAsked.current = true;
    setDailyBusy(true);
    const amounts = await claimDaily();
    dailyAsked.current = false;
    setDailyBusy(false);
    if (amounts) got(DAILY_ID, amounts);
  };
  /** False when the server can not be reached. */
  const takeGift = async (id: string) => {
    const result = await claim(id);
    if (result === 'ended') setOpened({ title: 'Gift', message: 'Sorry, this gift has ended.' });
    else if (result === 'offline') setOpened({ title: 'No Connection', message: 'Could not reach the server. Your gift is safe here, please try again in a little while.' });
    else if (result) got(id, result);
    return result !== 'offline';
  };
  // closed while the icons were still flying: they are not shown again next time
  const { flights, endFlight } = reward;
  useEffect(() => {
    if (!visible) flights.forEach((x) => endFlight(x.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, flights]);

  const messages: Message[] = [
    {
      id: DAILY_ID,
      title: 'Daily Reward!',
      body: dailyReady ? 'Your daily supply drop is ready!' : `Next reward in ${dailyLabel}`,
      category: 'important',
      unread: dailyReady,
      gift: dailyReady ? 'ready' : 'taken',
      reward: dailyReward,
    },
    ...shownMails(mails, claimed).map((m): Message => ({
      id: m.id,
      title: m.title,
      body: m.body,
      category: m.category,
      unread: isUnread(m, { read, claimed }),
      gift: !m.reward ? 'none' : hasGift(m, claimed) ? 'ready' : 'taken',
      reward: m.reward,
      opens: true,
    })),
    {
      id: WELCOME_ID,
      title: 'Welcome to your Mailbox!',
      body: 'Hey Busters!\n...',
      category: 'event',
      unread: !read.includes(WELCOME_ID),
      gift: 'none',
      reward: null,
    },
  ];
  const isBusy = (id: string) => (id === DAILY_ID ? dailyBusy : claiming.includes(id));
  const open = (msg: Message) => {
    markRead(msg.id);
    if (msg.opens) setOpened({ title: msg.title, message: msg.body });
  };
  const press = (msg: Message) => {
    if (msg.gift === 'none') open(msg);
    else if (msg.id === DAILY_ID) takeDaily();
    else takeGift(msg.id);
  };

  // the number on a filter is always how many messages it lists
  const listed = (key: FilterKey) =>
    messages.filter((m) => key === 'all' || (key === 'unread' ? m.unread : m.category === key));
  const visibleMessages = listed(filter);

  const filters: { key: Exclude<FilterKey, 'all'>; label: string }[] = [
    { key: 'unread', label: 'Unread' },
    { key: 'important', label: 'Important' },
    { key: 'event', label: 'Event' },
    { key: 'vote', label: 'Vote' },
  ];

  // only when a reward is really waiting
  const waiting = messages.filter((m) => m.gift === 'ready');
  const canClaimAll = waiting.length > 0 && !waiting.some((m) => isBusy(m.id));
  const claimAll = async () => {
    await takeDaily();
    for (const m of waiting) {
      // (no server: one message is enough)
      if (m.id !== DAILY_ID && !(await takeGift(m.id))) return;
    }
  };

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View ref={reward.root} collapsable={false} style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.wrap}>
          {/* Slanted black title banner on top-left */}
          <View style={styles.titleBanner}>
            <View style={styles.titleBannerBg} />
            <OutlineText style={styles.titleText} strokeWidth={s(2)} strokeColor="#060810">Mailbox</OutlineText>
          </View>

          {/* What you have: a claimed reward flies here and is counted in */}
          <View style={styles.haveRow} pointerEvents="none">
            {RES.map(([key, icon]) => (
              <Animated.View key={key} style={[styles.havePill, { transform: [{ scale: reward.bump[key] }] }]}>
                <View ref={reward.counters[key]} collapsable={false}><ResIcon name={icon} size={s(24)} /></View>
                <OutlineText style={[styles.haveText, reward.pending[key] > 0 && styles.haveTextUp]} strokeWidth={s(1.2)}>
                  {formatAmount(Math.max(0, have[key] - reward.pending[key]))}
                </OutlineText>
              </Animated.View>
            ))}
          </View>

          {/* Red close button on top-right */}
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Close mailbox">
            <Svg width={s(18)} height={s(18)} viewBox="0 0 24 24" style={{ transform: [{ skewX: '6deg' }] }}>
              <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#060810" strokeWidth={6.5} strokeLinecap="round" />
              <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
            </Svg>
          </TouchableOpacity>

          <LinearGradient colors={['#242E56', '#161C3A']} style={styles.card}>
            {/* Left Filter Sidebar */}
            <View style={styles.leftCol}>
              <View style={styles.filterBox}>
                <OutlineText style={styles.filterTitle} strokeWidth={s(1.2)}>Filter</OutlineText>
                {filters.map((f) => {
                  const active = filter === f.key;
                  return (
                    <TouchableOpacity
                      key={f.key}
                      activeOpacity={0.85}
                      onPress={() => setFilter((cur) => (cur === f.key ? 'all' : f.key))}
                      style={[styles.filterPill, active && styles.filterPillActive]}
                    >
                      <LinearGradient
                        colors={active ? ['#5468B8', '#3A4A8C'] : ['#323E74', '#232C58']}
                        style={styles.filterFill}
                      >
                        <OutlineText style={styles.filterLabel} strokeWidth={s(1.1)}>{f.label}</OutlineText>
                        <View style={styles.filterCountBox}>
                          <OutlineText style={styles.filterCount} strokeWidth={s(1)}>{listed(f.key).length}</OutlineText>
                        </View>
                      </LinearGradient>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                activeOpacity={0.85}
                disabled={!canClaimAll}
                onPress={claimAll}
                style={[styles.claimAllBtn, !canClaimAll && styles.claimAllOff]}
              >
                <LinearGradient
                  colors={canClaimAll ? ['#A6F038', '#52C41A'] : ['#646D80', '#414857']}
                  style={styles.claimAllFill}
                >
                  <OutlineText style={styles.claimAllText} strokeWidth={s(1.3)}>Claim All</OutlineText>
                </LinearGradient>
              </TouchableOpacity>
            </View>

            {/* Right Message List */}
            <View ref={listBox} collapsable={false} style={styles.rightCol}>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.msgList}>
                {visibleMessages.length === 0 ? (
                  <OutlineText style={styles.emptyText} strokeWidth={s(1.1)}>No messages in this filter.</OutlineText>
                ) : (
                  visibleMessages.map((msg) => (
                    <LinearGradient
                      key={msg.id}
                      colors={['#3A4A8C', '#27316A']}
                      style={styles.msgCard}
                    >
                      <View style={styles.msgIconWrap}>
                        <Image source={MAILBOX_GIFT_ICON} style={{ width: s(42), height: s(42) }} resizeMode="contain" />
                      </View>
                      <Pressable style={styles.msgBody} disabled={!msg.opens} onPress={() => open(msg)}>
                        <OutlineText style={styles.msgTitle} strokeWidth={s(1.3)} numberOfLines={1}>{msg.title}</OutlineText>
                        <OutlineText style={styles.msgSub} strokeWidth={s(1)} numberOfLines={2}>{msg.body}</OutlineText>
                      </Pressable>
                      {msg.reward && (
                        <View style={styles.msgRewardsCol}>
                          <OutlineText style={styles.rewardsLabel} strokeWidth={s(1)}>Rewards</OutlineText>
                          <View ref={(node) => { boxes.current[msg.id] = node; }} collapsable={false} style={styles.rewardBox}>
                            {RES.map(([key, icon]) => (
                              <View key={key} style={styles.rewardItem}>
                                <ResIcon name={icon} size={s(20)} />
                                <OutlineText style={styles.rewardVal} strokeWidth={s(1.1)}>{String(msg.reward?.[key] ?? 0)}</OutlineText>
                              </View>
                            ))}
                            {msg.gift === 'taken' && (
                              <Svg width={s(22)} height={s(22)} viewBox="0 0 24 24" style={styles.checkOverlay}>
                                <Path d="M 4,13 L 9,18 L 20,6" fill="none" stroke="#060810" strokeWidth={5.5} strokeLinecap="round" strokeLinejoin="round" />
                                <Path d="M 4,13 L 9,18 L 20,6" fill="none" stroke="#4ADE80" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
                              </Svg>
                            )}
                          </View>
                        </View>
                      )}
                      <TouchableOpacity
                        activeOpacity={0.85}
                        disabled={!msg.unread || isBusy(msg.id)}
                        onPress={() => press(msg)}
                        style={styles.readBtn}
                      >
                        <LinearGradient
                          colors={!msg.unread || isBusy(msg.id) ? ['#646D80', '#414857'] : msg.gift === 'ready' ? ['#A6F038', '#52C41A'] : ['#FFE259', '#F59E0B']}
                          style={styles.readBtnFill}
                        >
                          <OutlineText style={styles.readBtnText} strokeWidth={s(1.3)}>{isBusy(msg.id) ? '...' : msg.gift === 'none' ? 'Read' : msg.gift === 'ready' ? 'Claim' : 'Claimed'}</OutlineText>
                        </LinearGradient>
                      </TouchableOpacity>
                    </LinearGradient>
                  ))
                )}
              </ScrollView>
            </View>
          </LinearGradient>
        </View>
        <RewardFlyLayer flights={flights} size={s(26)} onEnd={endFlight} />
        {opened && <NoticePopup {...opened} onClose={() => setOpened(null)} />}
      </View>
    </Modal>
  );
};

const RAW_STYLES = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(6,10,24,0.62)', alignItems: 'center', justifyContent: 'center', padding: 14 },
  wrap: { width: '96%', maxWidth: 660, height: 320, paddingTop: 18 },
  titleBanner: {
    position: 'absolute', top: 0, left: 10, zIndex: 5,
    paddingHorizontal: 20, paddingVertical: 4, transform: [{ rotate: '-2deg' }],
  },
  titleBannerBg: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: '#060810', borderRadius: 4, transform: [{ skewX: '-8deg' }],
  },
  titleText: { color: '#FF981A', fontSize: 24, letterSpacing: 0.5 },
  haveRow: { position: 'absolute', top: 24, right: 40, zIndex: 5, flexDirection: 'row', gap: 8 },
  havePill: {
    height: 26, minWidth: 74, flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 4, paddingRight: 10,
    borderRadius: 7, backgroundColor: 'rgba(10, 14, 36, 0.9)', borderWidth: 1.5, borderColor: '#4A5678',
  },
  haveText: { color: '#FFFFFF', fontSize: 14 },
  haveTextUp: { color: '#7CFF6B' },
  closeBtn: {
    position: 'absolute', top: 6, right: -8, zIndex: 6,
    width: 38, height: 38, borderRadius: 8,
    backgroundColor: '#E52822', borderWidth: 2, borderBottomWidth: 3.5, borderColor: '#060810',
    transform: [{ skewX: '-6deg' }], alignItems: 'center', justifyContent: 'center',
  },
  card: {
    flex: 1, flexDirection: 'row', gap: 12, paddingTop: 38, paddingHorizontal: 14, paddingBottom: 14,
    borderRadius: 12, borderWidth: 2.5, borderBottomWidth: 4, borderColor: '#060810',
  },
  leftCol: { width: 150, justifyContent: 'space-between', gap: 10 },
  filterBox: {
    backgroundColor: 'rgba(10, 14, 36, 0.6)', borderRadius: 8, padding: 8, gap: 6,
    borderWidth: 1.5, borderColor: '#060810',
  },
  filterTitle: { color: '#FFFFFF', fontSize: 12, textAlign: 'center', marginBottom: 2 },
  filterPill: {
    height: 30, borderRadius: 6, overflow: 'hidden',
    borderWidth: 1.5, borderBottomWidth: 2.5, borderColor: '#060810', transform: [{ skewX: '-6deg' }],
  },
  filterPillActive: { borderColor: '#FFE259' },
  filterFill: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  filterLabel: { color: '#FFFFFF', fontSize: 12, transform: [{ skewX: '6deg' }] },
  filterCountBox: {
    minWidth: 20, height: 18, borderRadius: 4, backgroundColor: '#060810',
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, transform: [{ skewX: '6deg' }],
  },
  filterCount: { color: '#FFFFFF', fontSize: 10 },
  claimAllBtn: {
    height: 38, borderRadius: 8, overflow: 'hidden',
    borderWidth: 2, borderBottomWidth: 3.5, borderColor: '#060810', transform: [{ skewX: '-6deg' }],
  },
  claimAllOff: { opacity: 0.9 },
  claimAllFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  claimAllText: { color: '#FFFFFF', fontSize: 14, transform: [{ skewX: '6deg' }] },
  rightCol: {
    flex: 1, backgroundColor: 'rgba(10, 14, 36, 0.6)', borderRadius: 8,
    borderWidth: 1.5, borderColor: '#060810', padding: 10,
  },
  msgList: { gap: 10 },
  emptyText: { color: '#CBD5E1', fontSize: 13, textAlign: 'center', marginTop: 40 },
  msgCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 72,
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8,
    borderWidth: 2, borderBottomWidth: 3.5, borderColor: '#060810',
    transform: [{ skewX: '-4deg' }],
  },
  msgIconWrap: { transform: [{ skewX: '4deg' }] },
  msgBody: { flex: 1, gap: 2, transform: [{ skewX: '4deg' }] },
  msgTitle: { color: '#FFFFFF', fontSize: 14.5 },
  msgSub: { color: '#E2E8F0', fontSize: 10.5, lineHeight: 13 },
  msgRewardsCol: { alignItems: 'center', gap: 2, transform: [{ skewX: '4deg' }] },
  rewardsLabel: { color: '#FFD03B', fontSize: 10 },
  rewardBox: {
    height: 40, paddingHorizontal: 6, borderRadius: 6, backgroundColor: 'rgba(10, 14, 36, 0.6)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
  },
  rewardItem: { alignItems: 'center', minWidth: 22 },
  rewardVal: { color: '#FFFFFF', fontSize: 11 },
  checkOverlay: { position: 'absolute', top: -4, right: -4 },
  readBtn: {
    minWidth: 68, height: 34, borderRadius: 7, overflow: 'hidden',
    borderWidth: 2, borderBottomWidth: 3, borderColor: '#060810',
    transform: [{ skewX: '4deg' }],
  },
  readBtnFill: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  readBtnText: { color: '#FFFFFF', fontSize: 13 },
});
