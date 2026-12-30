import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { NATIVE_DRIVER } from '../utils/animation';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, G, LinearGradient as SvgGrad, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { TouchableOpacity } from './SoundTouchable';
import { AppText as Text, HudStrokeText as OutlineText } from './GameText';
import { CastleIcon, ChestIcon, CoinIcon, GemIcon, ICON_IMAGES, KnightIcon, SwordsIcon, TrophyIcon, WoodIcon } from './MenuIcons';
import { PowerIcon } from './PowerIcons';
import { BATTLE_POWERS_ON, GemPack, PowerPack } from '../features/economy/gemShop';
import { ShopScreen, ShopTab } from './ShopScreen';
import { Later } from './Later';
import { ClaimStamp, FlyKey, RewardFlyLayer, useRewardFly, ViewNode } from './RewardFly';
import { QuestReportPopup, ReportIcon } from './QuestReportPopup';
import { RewardPopup } from './RewardPopup';
import { lookOf } from './TrophyRoadScreen';
import { arenasForMode } from '../features/arenas/arenaRules';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import {
  DailyTasksState,
  getDailyBonus,
  getTaskDef,
  getTaskReward,
  nextWeekAt,
  TaskKind,
  TaskProgress,
  TIER_NAMES,
} from '../features/economy/dailyTasks';
import { QuestHistory } from '../features/economy/questHistory';
import { formatAmount } from '../utils/formatAmount';

/** Clipboard with tick: the QUESTS button icon on the home page. */
export function TasksIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Defs>
        <SvgGrad id="qb" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFD43B" />
          <Stop offset="1" stopColor="#F59B0A" />
        </SvgGrad>
        <SvgGrad id="qc" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#9EE0FF" />
          <Stop offset="1" stopColor="#5BB3F5" />
        </SvgGrad>
      </Defs>
      <G transform="rotate(-12 16 17)">
        {/* 3D bottom thickness + dark cartoon outline */}
        <Rect x={5} y={6.2} width={22} height={24} rx={3.5} fill="#9A4800" stroke="#111318" strokeWidth={2.2} />
        {/* Golden-orange clipboard face */}
        <Rect x={5} y={4.6} width={22} height={23.6} rx={3.5} fill="url(#qb)" stroke="#111318" strokeWidth={1.8} />
        {/* White paper sheet with curled bottom-right corner */}
        <Path d="M 8,8 L 24,8 L 24,22 L 20.4,25.6 L 8,25.6 Z" fill="#FFFDF7" stroke="#D98A16" strokeWidth={0.8} strokeLinejoin="round" />
        <Polygon points="20.4,25.6 20.4,22 24,22" fill="#8CCBFF" stroke="#4D9BE6" strokeWidth={0.6} strokeLinejoin="round" />
        {/* Sky-blue metal clip with hanging hole */}
        <Path
          d="M 13,2.5 A 3,3 0 0 1 19,2.5 L 19,4.5 L 21.4,4.5 L 21.4,8.8 L 10.6,8.8 L 10.6,4.5 L 13,4.5 Z"
          fill="url(#qc)"
          stroke="#111318"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <Circle cx={16} cy={3.6} r={1.2} fill="#111318" />
        {/* Bold red-orange checkmark */}
        <Path d="M 11.4,16.4 L 14.8,19.8 L 21,12.8" fill="none" stroke="#EE4222" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    </Svg>
  );
}

/** "15H 33M" / "3D 15H" until a time. */
function timeLeft(until: number, now: number): string {
  const mins = Math.max(0, Math.ceil((until - now) / 60000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  if (d > 0) return `${d}D ${h}H`;
  return `${h}H ${mins % 60}M`;
}
function nextMidnight(now: number): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
}

const QUEST_ART = {
  bomb: require('../../assets/common/icons/quest_bomb.webp'),
  cards: require('../../assets/common/icons/quest_cards.webp'),
  tank: require('../../assets/common/icons/quest_tank.webp'),
};

/** Round badge on a quest picture: green arrow = upgrade, red cross = knock out. */
function ArtBadge({ kind, size }: { kind: 'up' | 'down'; size: number }) {
  const up = kind === 'up';
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Circle cx={16} cy={16} r={15} fill="#FFFFFF" />
      <Circle cx={16} cy={16} r={12.6} fill={up ? '#3AA848' : '#A81D16'} />
      <Circle cx={16} cy={15} r={11.6} fill={up ? '#74DF67' : '#FF5145'} />
      {up ? (
        <Path d="M16 6.6 L23.6 14.8 H19.4 V22.6 H12.6 V14.8 H8.4 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth={1.2} strokeLinejoin="round" />
      ) : (
        <Path d="M11.2 10.2 L20.8 19.8 M20.8 10.2 L11.2 19.8" fill="none" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
      )}
    </Svg>
  );
}

/** Quest picture by kind (all from the game's own icons). */
function QuestArt({ kind, size }: { kind: TaskKind; size: number }) {
  const framed = (art: React.ReactNode, badge: React.ReactNode) => (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {art}
      <View style={{ position: 'absolute', right: -size * 0.1, top: -size * 0.06 }}>{badge}</View>
    </View>
  );
  const up = <ArtBadge kind="up" size={size * 0.44} />;
  // the tank is wide: a little wider than the others, low enough to leave the badge its corner
  const tank = <Image source={QUEST_ART.tank} style={{ width: size * 1.2, height: size * 0.9, marginTop: size * 0.16 }} resizeMode="contain" />;
  switch (kind) {
    case 'play': return <SwordsIcon size={size} />;
    case 'win': return <TrophyIcon size={size} />;
    case 'heroes_down': return framed(<KnightIcon size={size * 0.92} />, <ArtBadge kind="down" size={size * 0.44} />);
    case 'blocks': return <Image source={QUEST_ART.bomb} style={{ width: size * 1.05, height: size * 1.05 }} resizeMode="contain" />;
    case 'powers': return <PowerIcon kind="shield" size={size * 0.9} />;
    case 'upgrade_hero': return framed(<KnightIcon size={size * 0.9} />, up);
    case 'build': return framed(<CastleIcon size={size * 0.9} />, up);
    case 'claim_cards': return <Image source={QUEST_ART.cards} style={{ width: size * 1.22, height: size * 1.1 }} resizeMode="contain" />;
    // Mad Max quests: the War Rig (tank)
    case 'mm_win': return framed(tank, <TrophyIcon size={size * 0.46} />);
    case 'mm_build': return framed(tank, up);
    default: return <ChestIcon size={size} />;
  }
}

interface Props {
  coins: number;
  wood: number;
  gems: number;
  trophies: number;
  daily: DailyTasksState;
  weekly: DailyTasksState;
  /** The lists before them, for the weekly report. */
  history: QuestHistory;
  /** These return true when the reward was really paid (then it flies to the counters). */
  onClaimDaily: (id: string) => boolean;
  onClaimWeekly: (id: string) => boolean;
  onClaimBonus: () => boolean;
  /** The bonus chest was collected: its reward is flying to the counters. */
  onBonusCollected: () => void;
  /** Gem shop, opened by the "+" on the counters. */
  powerInv: { shield: number; bomb: number };
  onBuyGemPack: (pack: GemPack) => void;
  onBuyPowerPack: (pack: PowerPack) => void;
  onBack: () => void;
}

const DAILY_PANEL = ['#0095FF', '#005AE0'] as const;
const WEEKLY_PANEL = ['#9B4DFF', '#621EC8'] as const;
const READY_PANEL = ['#FFD54A', '#F08C12'] as const;

/** Blue & silver treasure chest for the Bonus card. */
function BonusChestIcon({ size }: { size: number }) {
  return <Image source={ICON_IMAGES.bonusChest} style={{ width: size, height: size }} resizeMode="contain" />;
}

/** Light sun-ray stripes across a panel (the reference's diagonal shine). */
function Rays({ count = 7, gap = 34 }: { count?: number; gap?: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
      {Array.from({ length: count }, (_, i) => (
        <View
          key={i}
          style={{
            position: 'absolute', top: -40, bottom: -40, left: -20 + i * gap, width: gap * 0.45,
            backgroundColor: 'rgba(255,255,255,0.10)', transform: [{ rotate: '24deg' }],
          }}
        />
      ))}
    </View>
  );
}

/** Chunky green claim button: dark lip under it, glossy top, and a shine that sweeps across. */
function ClaimButton({ height, shine }: { height: number; shine: Animated.Value }) {
  const lip = Math.max(3, height * 0.14);
  const radius = height * 0.3;
  const [width, setWidth] = useState(0);
  return (
    <View
      style={{ height, width: '100%', borderRadius: radius, backgroundColor: '#17691F', borderWidth: 1.5, borderColor: '#F4FFD9', overflow: 'hidden' }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <View style={{ flex: 1, marginBottom: lip, borderRadius: radius * 0.75, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
        <LinearGradient colors={['#BFFA88', '#62CF5B']} style={StyleSheet.absoluteFill} />
        <View style={{ position: 'absolute', left: 3, right: 3, top: 2, height: '36%', borderRadius: radius * 0.6, backgroundColor: 'rgba(255,255,255,0.32)' }} />
        <Animated.View
          style={{
            position: 'absolute', top: -height, bottom: -height, left: 0, width: height * 0.45, backgroundColor: 'rgba(255,255,255,0.5)',
            transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-height * 2, width + height * 2] }) }, { rotate: '22deg' }],
          }}
        />
        <OutlineText style={{ color: '#FFFFFF', fontSize: height * 0.54, letterSpacing: 1 }} strokeWidth={height * 0.055} strokeColor="#14591B">CLAIM</OutlineText>
      </View>
    </View>
  );
}

export const QuestsScreen: React.FC<Props> = ({ coins, wood, gems, trophies, daily, weekly, history, onClaimDaily, onClaimWeekly, onClaimBonus, onBonusCollected, powerInv, onBuyGemPack, onBuyPowerPack, onBack }) => {
  const [shopOpen, setShopOpen] = useState<ShopTab | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  // one shared heartbeat for everything that can be claimed: glow, bounce and a shine sweep
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(pulse, { toValue: 0, duration: 650, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const shine = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shine, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE_DRIVER }),
        Animated.delay(1200),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [shine]);
  const pulseScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] });
  const glowOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
  const btnScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  const reward = useRewardFly();
  const rewardRefs = useRef<Record<string, ViewNode | null>>({}); // reward icons on the cards
  // A quest's reward is written on its card, so it flies straight to the counters. Only the bonus
  // comes out of a chest the player taps open first (as on the trophy road).
  const [chest, setChest] = useState<{ coins: number; wood: number; gems: number; from: ViewNode | null } | null>(null);
  // One claim at a time: the next one waits until this reward is counted.
  // (the ref also stops two fingers, or a second tap before the screen changes)
  const claiming = !!chest || reward.pending.coins + reward.pending.wood + reward.pending.gems > 0;
  const claimLock = useRef(false);
  useEffect(() => { claimLock.current = claiming; }, [claiming]);
  const claimOne = (claim: () => boolean, r: { coins?: number; wood?: number; gems?: number }, key: string) => {
    if (claimLock.current || claiming || !claim()) return;
    claimLock.current = true;
    justClaimed.current.add(key);
    const got = { coins: r.coins ?? 0, wood: r.wood ?? 0, gems: r.gems ?? 0 };
    const from = rewardRefs.current[key] ?? null;
    if (key === 'bonus') setChest({ ...got, from });
    else reward.fly(got, from);
  };
  const collectChest = () => {
    if (!chest) return;
    const { coins: c, wood: w, gems: g, from } = chest;
    setChest(null);
    reward.fly({ coins: c, wood: w, gems: g }, from);
    onBonusCollected();
  };
  const chestLook = useMemo(() => {
    const list = arenasForMode('castle');
    return lookOf((list.find((a) => trophies < a.trophyEnd) ?? list[list.length - 1]).id);
  }, [trophies]);
  const justClaimed = useRef(new Set<string>());

  const tier = daily.tier ?? 1;
  const bonus = getDailyBonus(daily);
  const dailyClaimed = daily.tasks.filter((t) => t.claimed).length;
  const bonusReady = !daily.bonusClaimed && daily.tasks.length > 0 && dailyClaimed === daily.tasks.length;

  const renderTile = (t: TaskProgress, weeklyTile: boolean) => {
    const def = getTaskDef(t);
    if (!def) return null;
    const r = getTaskReward(def, trophies);
    const done = t.have >= def.target;
    const ready = done && !t.claimed;
    const pct = Math.min(1, t.have / def.target);
    const rewardKind: 'gems' | 'coins' | 'wood' = r.coins ? 'coins' : r.wood ? 'wood' : 'gems';
    const rewardAmount = rewardKind === 'coins' ? r.coins : rewardKind === 'wood' ? r.wood : r.gems;
    const extraGems = rewardKind !== 'gems' && r.gems > 0 ? r.gems : 0;
    const panel = ready ? READY_PANEL : weeklyTile ? WEEKLY_PANEL : DAILY_PANEL;
    return (
      <Animated.View key={t.id} style={ready ? { transform: [{ scale: pulseScale }], zIndex: 2 } : undefined}>
      {ready && (
        <Animated.View pointerEvents="none" style={[styles.readyGlow, { opacity: glowOpacity }]} />
      )}
      <TouchableOpacity
        activeOpacity={ready ? 0.85 : 1}
        disabled={!ready || claiming}
        onPress={() => claimOne(() => (weeklyTile ? onClaimWeekly(t.id) : onClaimDaily(t.id)), r, t.id)}
        style={[styles.tile, weeklyTile && styles.tileWeekly, ready && styles.tileReady, t.claimed && styles.tileClaimed]}
        accessibilityRole="button"
        accessibilityLabel={`${def.title}, ${Math.min(t.have, def.target)} of ${def.target}${ready ? ', claim' : ''}`}
      >
        {/* slanted coloured panel with sun rays (starts after the picture) */}
        <View style={styles.panelWrap}>
          <LinearGradient colors={panel} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.panel}>
            <Rays />
          </LinearGradient>
        </View>
        <View style={styles.tileArt}>
          <QuestArt kind={def.kind} size={s(46)} />
        </View>
        <View style={styles.tileBody}>
          <OutlineText style={styles.tileTitle} strokeWidth={s(1.4)} numberOfLines={2}>{def.title.toUpperCase()}</OutlineText>
          {t.claimed ? (
            <ClaimStamp fresh={justClaimed.current.has(t.id)}>
              <View style={[styles.bar, styles.barClaimed]}>
                <OutlineText style={styles.barText} strokeWidth={s(1)}>✓ CLAIMED</OutlineText>
              </View>
            </ClaimStamp>
          ) : ready ? (
            <Animated.View style={[styles.claimBtn, { transform: [{ scale: btnScale }] }]}>
              <ClaimButton height={s(29)} shine={shine} />
            </Animated.View>
          ) : (
            <View style={styles.bar}>
              <View style={[styles.barFill, weeklyTile && styles.barFillWeekly, { width: `${pct * 100}%` }]} />
              <OutlineText style={styles.barText} strokeWidth={s(1)}>{`${Math.min(t.have, def.target)}/${def.target}`}</OutlineText>
            </View>
          )}
        </View>
        <View ref={(v) => { rewardRefs.current[t.id] = v; }} collapsable={false} style={styles.reward} pointerEvents="none">
          {rewardKind === 'coins' ? <CoinIcon size={s(32)} /> : rewardKind === 'wood' ? <WoodIcon size={s(32)} /> : <GemIcon size={s(32)} />}
          <OutlineText style={styles.rewardText} strokeWidth={s(1.6)}>{rewardAmount}</OutlineText>
          {extraGems > 0 && (
            <View style={styles.rewardExtra}>
              <GemIcon size={s(14)} />
              <OutlineText style={styles.rewardExtraText} strokeWidth={s(1)}>{extraGems}</OutlineText>
            </View>
          )}
        </View>
      </TouchableOpacity>
      {ready && (
        <Animated.View pointerEvents="none" style={[styles.readyBadge, { transform: [{ scale: btnScale }] }]}>
          <OutlineText style={styles.readyBadgeText} strokeWidth={s(1.2)}>!</OutlineText>
        </Animated.View>
      )}
      </Animated.View>
    );
  };

  const grid = (tasks: TaskProgress[], weeklyTile: boolean) => {
    const rows: TaskProgress[][] = [];
    for (let i = 0; i < tasks.length; i += 2) rows.push(tasks.slice(i, i + 2));
    return (
      <View style={styles.grid}>
        {rows.map((row, i) => (
          <View key={i} style={styles.gridRow}>
            {row.map((t) => renderTile(t, weeklyTile))}
          </View>
        ))}
      </View>
    );
  };

  const res = (key: FlyKey, icon: React.ReactNode, n: number) => (
    <TouchableOpacity
      activeOpacity={0.85}
      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
      onPress={() => setShopOpen(key)}
      accessibilityRole="button"
      accessibilityLabel={key === 'gems' ? 'Open the gem shop' : `Get more ${key}`}
    >
    <Animated.View style={[styles.res, { transform: [{ scale: reward.bump[key] }] }]}>
      <View ref={reward.counters[key]} collapsable={false}>
        {icon}
        <View style={styles.resPlus}><Text style={styles.resPlusText}>+</Text></View>
      </View>
      <OutlineText style={styles.resText} strokeWidth={s(1.4)}>{formatAmount(n - reward.pending[key] - (chest?.[key] ?? 0))}</OutlineText>
    </Animated.View>
    </TouchableOpacity>
  );

  return (
    <View ref={reward.root} collapsable={false} style={styles.root}>
      <LinearGradient colors={['#2B3358', '#1A1F3A']} style={StyleSheet.absoluteFill} />

      {/* top bar: resources, today's star, home */}
      <View style={styles.topBar}>
        {res('coins', <CoinIcon size={s(28)} />, coins)}
        {res('wood', <WoodIcon size={s(28)} />, wood)}
        {res('gems', <GemIcon size={s(28)} />, gems)}
        <TouchableOpacity style={styles.reportBtn} disabled={!!chest} onPress={() => setReportOpen(true)} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Quest report">
          <ReportIcon size={s(16)} />
          <OutlineText style={styles.reportText} strokeWidth={s(1.1)}>REPORT</OutlineText>
        </TouchableOpacity>
        <View style={styles.tierPill}>
          <Text style={styles.tierStars}>{'★'.repeat(tier)}<Text style={styles.tierStarsOff}>{'★'.repeat(4 - tier)}</Text></Text>
          <Text style={styles.tierName}>{TIER_NAMES[tier]}</Text>
        </View>
        <TouchableOpacity style={styles.homeBtn} onPress={onBack} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Back to home">
          <LinearGradient colors={['#384152', '#1C212C']} style={styles.homeBtnGrad}>
            <Image source={ICON_IMAGES.home} style={styles.homeIcon} resizeMode="contain" />
          </LinearGradient>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* bonus for finishing every daily quest (glows when it can be claimed) */}
        <View style={[styles.bonusGlow, bonusReady && styles.bonusGlowReady]}>
          {bonusReady && <Animated.View pointerEvents="none" style={[styles.bonusPulse, { opacity: glowOpacity }]} />}
          <Svg width={s(16)} height={s(16)} viewBox="0 0 24 24" style={{ position: 'absolute', top: -6, left: 6, zIndex: 10 }} pointerEvents="none">
            <Polygon points="12,0 14.5,9.5 24,12 14.5,14.5 12,24 9.5,14.5 0,12 9.5,9.5" fill="#FFFFFF" />
          </Svg>
          <View style={[styles.bonusCard, bonusReady && styles.bonusCardReady]}>
            <OutlineText style={styles.bonusTitle} strokeWidth={s(1.6)}>Bonus</OutlineText>
            <LinearGradient colors={bonusReady ? READY_PANEL : DAILY_PANEL} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.bonusPanel}>
              <Rays count={8} gap={30} />
              <View style={styles.bonusArt}><BonusChestIcon size={s(164)} /></View>
              <View ref={(v) => { rewardRefs.current.bonus = v; }} collapsable={false} style={styles.bonusRewards}>
                <View style={styles.bonusRw}><CoinIcon size={s(16)} /><OutlineText style={styles.bonusRwText} strokeWidth={s(1.1)}>{bonus.coins}</OutlineText></View>
                <View style={styles.bonusRw}><GemIcon size={s(16)} /><OutlineText style={styles.bonusRwText} strokeWidth={s(1.1)}>{bonus.gems}</OutlineText></View>
                {BATTLE_POWERS_ON && <View style={styles.bonusRw}><PowerIcon kind="shield" size={s(16)} /><OutlineText style={styles.bonusRwText} strokeWidth={s(1.1)}>1</OutlineText></View>}
              </View>
              <OutlineText style={styles.bonusSub} strokeWidth={s(1.3)}>{daily.bonusClaimed ? 'CLAIMED!' : 'Complete all'}</OutlineText>
              {!daily.bonusClaimed && <OutlineText style={styles.bonusSub2} strokeWidth={s(1.4)}>DAILY QUESTS</OutlineText>}
              {bonusReady ? (
                <Animated.View style={{ width: '82%', transform: [{ scale: btnScale }] }}>
                  <TouchableOpacity style={styles.bonusClaim} disabled={claiming} onPress={() => claimOne(onClaimBonus, { coins: bonus.coins, gems: bonus.gems }, 'bonus')} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Claim bonus">
                    <ClaimButton height={s(36)} shine={shine} />
                  </TouchableOpacity>
                </Animated.View>
              ) : (
                <View style={styles.bonusBar}>
                  <View style={[styles.barFill, { width: `${daily.tasks.length ? (dailyClaimed / daily.tasks.length) * 100 : 0}%` }]} />
                  <OutlineText style={styles.barText} strokeWidth={s(1)}>{`${dailyClaimed}/${daily.tasks.length}`}</OutlineText>
                </View>
              )}
            </LinearGradient>
          </View>
        </View>

        {/* daily */}
        <View style={styles.section}>
          <OutlineText style={styles.refresh} strokeWidth={s(1)}>{`Refreshes in: ${timeLeft(nextMidnight(now), now)}`}</OutlineText>
          <View style={styles.sectionHead}><OutlineText style={styles.sectionTitle} strokeWidth={s(1.2)}>DAILY QUESTS</OutlineText></View>
          <Later>{grid(daily.tasks, false)}</Later>
        </View>

        {/* weekly */}
        <View style={styles.section}>
          <OutlineText style={styles.refresh} strokeWidth={s(1)}>{`Refreshes in: ${timeLeft(nextWeekAt(now), now)}`}</OutlineText>
          <View style={styles.sectionHead}><OutlineText style={styles.sectionTitle} strokeWidth={s(1.2)}>WEEKLY QUESTS</OutlineText></View>
          <Later step={2}>{grid(weekly.tasks, true)}</Later>
        </View>
      </ScrollView>

      <Modal visible={!!chest} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={collectChest}>
        {chest && <RewardPopup chest look={chestLook} coins={chest.coins} wood={chest.wood} gems={chest.gems} cards={[]} onDone={collectChest} />}
      </Modal>
      {/* (never together with the chest: iOS shows only one Modal) */}
      <ShopScreen
        open={chest ? null : shopOpen}
        gems={gems}
        powerInv={powerInv}
        onBuyGemPack={onBuyGemPack}
        onBuyPowerPack={onBuyPowerPack}
        onClose={() => setShopOpen(null)}
      />
      {reportOpen && <QuestReportPopup daily={daily} weekly={weekly} history={history} trophies={trophies} onClose={() => setReportOpen(false)} />}
      <RewardFlyLayer flights={reward.flights} size={s(26)} onEnd={reward.endFlight} />
    </View>
  );
};

const TILE_W = 248;
const TILE_H = 84;
const ART_W = 62;

const RAW_STYLES = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, height: 46, gap: 14, backgroundColor: '#000000' },
  res: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  resPlus: {
    position: 'absolute', left: -3, bottom: -3, width: 14, height: 14, borderRadius: 7,
    backgroundColor: '#58DE70', borderWidth: 1.5, borderColor: '#B8F5C2', alignItems: 'center', justifyContent: 'center',
  },
  resPlusText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900', lineHeight: 12 },
  resText: { color: '#FFFFFF', fontSize: 17 },
  reportBtn: {
    marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, height: 30,
    borderRadius: 8, backgroundColor: '#0B5FC4', borderWidth: 1.5, borderColor: '#7CC4FF',
  },
  reportText: { color: '#FFFFFF', fontSize: 12.5 },
  tierPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, height: 26,
    borderRadius: 8, backgroundColor: 'rgba(8,12,40,0.55)', borderWidth: 1.5, borderColor: '#E8A21A',
  },
  tierStars: { color: '#FFC21A', fontSize: 12, fontWeight: '900' },
  tierStarsOff: { color: 'rgba(255,255,255,0.25)' },
  tierName: { color: '#F5E2B8', fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  homeBtn: {
    width: 94, height: 42, marginTop: 6, marginRight: -12, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    borderTopWidth: 1.5, borderLeftWidth: 1.5, borderBottomWidth: 2,
    borderTopColor: '#6E7B91', borderLeftColor: '#4A5468', borderBottomColor: '#090C12',
    overflow: 'hidden', transform: [{ skewX: '-10deg' }],
  },
  homeBtnGrad: {
    flex: 1, paddingRight: 14, alignItems: 'center', justifyContent: 'center',
  },
  homeIcon: { width: 28, height: 26, transform: [{ skewX: '10deg' }] },

  scroll: { paddingLeft: 26, paddingRight: 20, paddingBottom: 12, gap: 22, alignItems: 'flex-start' },

  // Bonus card
  bonusGlow: { padding: 5, borderRadius: 14, backgroundColor: 'rgba(41,199,255,0.28)', marginRight: 6, marginTop: 12 },
  bonusGlowReady: { backgroundColor: 'rgba(255,214,74,0.35)' },
  bonusCard: {
    width: 202, height: 312, borderRadius: 8, overflow: 'hidden', backgroundColor: '#04070E',
    borderWidth: 1.5, borderColor: '#9EEBFF', paddingHorizontal: 10, paddingBottom: 10,
  },
  bonusCardReady: { borderColor: '#FFE08A' },
  bonusTitle: { color: '#FFFFFF', fontSize: 21, marginTop: 5, marginBottom: 5, marginLeft: 4 },
  bonusPanel: { flex: 1, borderRadius: 6, overflow: 'hidden', alignItems: 'center', paddingBottom: 9 },
  bonusArt: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bonusRewards: { flexDirection: 'row', gap: 9, marginBottom: 6 },
  bonusRw: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  bonusRwText: { color: '#FFFFFF', fontSize: 13 },
  bonusSub: { color: '#FFFFFF', fontSize: 15, textAlign: 'center' },
  bonusSub2: { color: '#FFFFFF', fontSize: 17, textAlign: 'center', marginTop: 2 },
  bonusBar: {
    marginTop: 8, width: '82%', height: 22, borderRadius: 5, backgroundColor: '#1A2236', borderWidth: 2, borderColor: '#7FA8C8',
    overflow: 'hidden', justifyContent: 'center',
  },
  bonusClaim: {
    marginTop: 6, width: '100%',
  },
  bonusPulse: {
    position: 'absolute', top: -4, left: -4, right: -4, bottom: -4, borderRadius: 16,
    borderWidth: 3, borderColor: '#FFE14D', backgroundColor: 'rgba(255,214,74,0.25)',
  },

  // Sections
  section: { gap: 4 },
  refresh: { alignSelf: 'flex-end', color: '#FFFFFF', fontSize: 10 },
  sectionHead: { height: 26, backgroundColor: '#3E4A6A', justifyContent: 'center', paddingHorizontal: 12, marginBottom: 6 },
  sectionTitle: { color: '#FFFFFF', fontSize: 14, letterSpacing: 0.4 },
  grid: { gap: 8 },
  gridRow: { flexDirection: 'row', gap: 12 },

  // Quest card
  tile: {
    width: TILE_W, height: TILE_H, borderRadius: 2, backgroundColor: '#000000',
    borderWidth: 2, borderColor: '#000000', transform: [{ skewX: '-3deg' }],
  },
  tileWeekly: { borderColor: '#2A184A', backgroundColor: '#0E071B' },
  tileReady: { borderColor: '#FFF1B0' },
  readyGlow: {
    position: 'absolute', top: -5, left: -5, right: -5, bottom: -5, borderRadius: 6,
    borderWidth: 3, borderColor: '#FFE14D', backgroundColor: 'rgba(255,214,74,0.22)', transform: [{ skewX: '-3deg' }],
  },
  readyBadge: {
    position: 'absolute', top: -8, right: -6, width: 22, height: 22, borderRadius: 11, zIndex: 5,
    backgroundColor: '#FF3B30', borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
  },
  readyBadgeText: { color: '#FFFFFF', fontSize: 14 },
  tileClaimed: { opacity: 0.55 },
  panelWrap: { position: 'absolute', top: 3, bottom: 3, left: ART_W - 6, right: 3, overflow: 'hidden', borderRadius: 1 },
  panel: { position: 'absolute', top: 0, bottom: 0, left: 10, right: -16, transform: [{ skewX: '-8deg' }] },
  tileArt: { position: 'absolute', left: 0, top: 0, bottom: 0, width: ART_W, alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '3deg' }] },
  tileBody: { position: 'absolute', left: ART_W + 15, right: 53, top: 6, bottom: 8, alignItems: 'center', transform: [{ skewX: '3deg' }] },
  // (clear of the panel's slanted edge on the left and of the reward on the right)
  tileTitle: { color: '#FFFFFF', fontSize: 11.5, lineHeight: 15, textAlign: 'center' },
  bar: {
    marginTop: 'auto', width: '92%', height: 18, borderRadius: 1, backgroundColor: '#121620',
    borderWidth: 1.5, borderColor: '#000000', overflow: 'hidden', justifyContent: 'center',
  },
  claimBtn: { marginTop: 'auto', width: '96%' },
  barClaimed: { backgroundColor: '#1F5A3A', borderColor: '#7FD8A0' },
  barFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#3FB4F0' },
  barFillWeekly: { backgroundColor: '#C77DFF' },
  barText: { color: '#FFFFFF', fontSize: 10.5, textAlign: 'center' },
  reward: { position: 'absolute', right: 8, bottom: 4, alignItems: 'center', transform: [{ skewX: '3deg' }] },
  rewardText: { color: '#FFFFFF', fontSize: 17, marginTop: -6 },
  rewardExtra: { position: 'absolute', top: -12, left: -14, flexDirection: 'row', alignItems: 'center' },
  rewardExtraText: { color: '#FFFFFF', fontSize: 10 },
});
