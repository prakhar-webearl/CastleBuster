import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, ScrollView, StyleSheet, View } from 'react-native';
import { NATIVE_DRIVER } from '../utils/animation';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, G, LinearGradient as SvgGrad, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { TouchableOpacity } from './SoundTouchable';
import { AppText as Text, HudStrokeText as OutlineText } from './GameText';
import { CastleIcon, ChestIcon, CoinIcon, GemIcon, GiftIcon, ICON_IMAGES, KnightIcon, SwordsIcon, TrophyIcon, WoodIcon } from './MenuIcons';
import { PowerIcon } from './PowerIcons';
import { HeroCardBack } from './HeroCard';
import WarRigView, { getWarRigFitWidth } from './WarRigView';
import { DEFAULT_RIG_BOXES } from '../features/castle/warRigsConfig';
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

/** Quest picture by kind (all from the game's own icons). */
function QuestArt({ kind, size }: { kind: TaskKind; size: number }) {
  const up = (child: React.ReactNode) => (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {child}
      <View style={[artUp.badge, { width: size * 0.42, height: size * 0.42, borderRadius: size * 0.21 }]}>
        <Text style={[artUp.arrow, { fontSize: size * 0.26, lineHeight: size * 0.3 }]}>▲</Text>
      </View>
    </View>
  );
  switch (kind) {
    case 'play': return <SwordsIcon size={size} />;
    case 'win': return <TrophyIcon size={size} />;
    case 'heroes_down':
      // a hero with a red cross: knock out enemy heroes
      return (
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <KnightIcon size={size * 0.92} />
          <View style={[artUp.badge, artUp.badgeRed, { width: size * 0.42, height: size * 0.42, borderRadius: size * 0.21 }]}>
            <Text style={[artUp.arrow, { fontSize: size * 0.26, lineHeight: size * 0.3 }]}>✕</Text>
          </View>
        </View>
      );
    case 'blocks': return <PowerIcon kind="bomb" size={size * 0.9} />;
    case 'powers': return <PowerIcon kind="shield" size={size * 0.9} />;
    case 'upgrade_hero': return up(<KnightIcon size={size * 0.9} />);
    case 'build': return up(<CastleIcon size={size * 0.9} />);
    case 'claim_cards': return <HeroCardBack width={size * 0.66} />;
    // Mad Max quests: the War Rig (tank), with a trophy or a green ▲
    case 'mm_win':
      return (
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'flex-end' }}>
          <WarRigView boxes={DEFAULT_RIG_BOXES} width={getWarRigFitWidth(DEFAULT_RIG_BOXES, size * 1.05, size * 0.72)} />
          <View style={{ position: 'absolute', right: -4, top: -4 }}><TrophyIcon size={size * 0.46} /></View>
        </View>
      );
    case 'mm_build':
      return up(<WarRigView boxes={DEFAULT_RIG_BOXES} width={getWarRigFitWidth(DEFAULT_RIG_BOXES, size * 1.05, size * 0.78)} />);
    default: return <ChestIcon size={size} />;
  }
}
const artUp = StyleSheet.create({
  badge: {
    position: 'absolute', right: -2, top: -2, backgroundColor: '#3FBF3A',
    borderWidth: 2, borderColor: '#C8F7B8', alignItems: 'center', justifyContent: 'center',
  },
  arrow: { color: '#FFFFFF', fontWeight: '900' },
  badgeRed: { backgroundColor: '#E0392F', borderColor: '#FFC2BC' },
});

interface Props {
  coins: number;
  wood: number;
  gems: number;
  trophies: number;
  daily: DailyTasksState;
  weekly: DailyTasksState;
  onClaimDaily: (id: string) => void;
  onClaimWeekly: (id: string) => void;
  onClaimBonus: () => void;
  onBack: () => void;
}

const DAILY_PANEL = ['#0095FF', '#005AE0'] as const;
const WEEKLY_PANEL = ['#9B4DFF', '#621EC8'] as const;
const READY_PANEL = ['#FFD54A', '#F08C12'] as const;

/** Golden & cyan-glowing treasure chest for the Bonus card (matches reference). */
function BonusChestIcon({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        <SvgGrad id="chGold" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFE97D" />
          <Stop offset="0.55" stopColor="#F5A623" />
          <Stop offset="1" stopColor="#B8620A" />
        </SvgGrad>
        <SvgGrad id="chCyan" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7DF9FF" />
          <Stop offset="1" stopColor="#1496E6" />
        </SvgGrad>
      </Defs>
      {/* Chest body (cyan glowing core + gold frame) */}
      <Rect x={11} y={28} width={42} height={24} rx={4} fill="url(#chCyan)" stroke="#111318" strokeWidth={2.4} />
      {/* Gold bottom & side corner straps */}
      <Path d="M 11,42 L 53,42 L 53,48 Q 53,52 49,52 L 15,52 Q 11,52 11,48 Z" fill="url(#chGold)" stroke="#111318" strokeWidth={2} />
      <Rect x={11} y={28} width={7} height={24} rx={2} fill="url(#chGold)" stroke="#111318" strokeWidth={1.8} />
      <Rect x={46} y={28} width={7} height={24} rx={2} fill="url(#chGold)" stroke="#111318" strokeWidth={1.8} />
      {/* Chest lid (gold + cyan glowing top) */}
      <Path d="M 9,28 L 13,15 Q 32,10 51,15 L 55,28 Z" fill="url(#chGold)" stroke="#111318" strokeWidth={2.4} strokeLinejoin="round" />
      <Path d="M 18,16 Q 32,12 46,16 L 47,26 L 17,26 Z" fill="url(#chCyan)" stroke="#111318" strokeWidth={1.6} strokeLinejoin="round" />
      {/* Silver rim bands */}
      <Rect x={14} y={13} width={6} height={15} rx={1.5} fill="#DCE5F2" stroke="#111318" strokeWidth={1.6} />
      <Rect x={44} y={13} width={6} height={15} rx={1.5} fill="#DCE5F2" stroke="#111318" strokeWidth={1.6} />
      {/* Center gold clasp + glowing cyan gem */}
      <Polygon points="26,23 38,23 36,34 32,37 28,34" fill="url(#chGold)" stroke="#111318" strokeWidth={2} strokeLinejoin="round" />
      <Polygon points="32,25 35,29 32,33 29,29" fill="#9AF8FF" stroke="#0B4F8A" strokeWidth={1} />
      {/* Sparkles */}
      <Polygon points="14,48 15,51 18,52 15,53 14,56 13,53 10,52 13,51" fill="#FFFFFF" />
      <Polygon points="50,10 51,12.5 53.5,13.5 51,14.5 50,17 49,14.5 46.5,13.5 49,12.5" fill="#FFFFFF" />
    </Svg>
  );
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

export const QuestsScreen: React.FC<Props> = ({ coins, wood, gems, trophies, daily, weekly, onClaimDaily, onClaimWeekly, onClaimBonus, onBack }) => {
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
  const pulseScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] });
  const glowOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] });
  const btnScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });

  const tier = daily.tier ?? 1;
  const bonus = getDailyBonus(daily);
  const dailyClaimed = daily.tasks.filter((t) => t.claimed).length;
  const bonusReady = !daily.bonusClaimed && daily.tasks.length > 0 && dailyClaimed === daily.tasks.length;

  const renderTile = (t: TaskProgress, weeklyTile: boolean) => {
    const def = getTaskDef(t.id);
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
        disabled={!ready}
        onPress={() => (weeklyTile ? onClaimWeekly(t.id) : onClaimDaily(t.id))}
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
            <View style={[styles.bar, styles.barClaimed]}>
              <OutlineText style={styles.barText} strokeWidth={s(1)}>✓ CLAIMED</OutlineText>
            </View>
          ) : ready ? (
            <Animated.View style={[styles.bar, styles.barClaim, { transform: [{ scale: btnScale }] }]}>
              <LinearGradient colors={['#8CF05A', '#33A52C']} style={StyleSheet.absoluteFill} />
              <OutlineText style={styles.barClaimText} strokeWidth={s(1.2)}>TAP TO CLAIM!</OutlineText>
            </Animated.View>
          ) : (
            <View style={styles.bar}>
              <View style={[styles.barFill, weeklyTile && styles.barFillWeekly, { width: `${pct * 100}%` }]} />
              <OutlineText style={styles.barText} strokeWidth={s(1)}>{`${Math.min(t.have, def.target)}/${def.target}`}</OutlineText>
            </View>
          )}
        </View>
        <View style={styles.reward} pointerEvents="none">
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

  const res = (icon: React.ReactNode, n: number) => (
    <View style={styles.res}>
      <View>
        {icon}
        <View style={styles.resPlus}><Text style={styles.resPlusText}>+</Text></View>
      </View>
      <OutlineText style={styles.resText} strokeWidth={s(1.4)}>{n.toLocaleString()}</OutlineText>
    </View>
  );

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#2B3358', '#1A1F3A']} style={StyleSheet.absoluteFill} />

      {/* top bar: resources, today's star, home */}
      <View style={styles.topBar}>
        {res(<CoinIcon size={s(28)} />, coins)}
        {res(<WoodIcon size={s(28)} />, wood)}
        {res(<GemIcon size={s(28)} />, gems)}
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
              <View style={styles.bonusArt}><BonusChestIcon size={s(112)} /></View>
              <View style={styles.bonusRewards}>
                <View style={styles.bonusRw}><CoinIcon size={s(16)} /><OutlineText style={styles.bonusRwText} strokeWidth={s(1.1)}>{bonus.coins}</OutlineText></View>
                <View style={styles.bonusRw}><GemIcon size={s(16)} /><OutlineText style={styles.bonusRwText} strokeWidth={s(1.1)}>{bonus.gems}</OutlineText></View>
                <View style={styles.bonusRw}><PowerIcon kind="shield" size={s(16)} /><OutlineText style={styles.bonusRwText} strokeWidth={s(1.1)}>1</OutlineText></View>
              </View>
              <OutlineText style={styles.bonusSub} strokeWidth={s(1.3)}>{daily.bonusClaimed ? 'CLAIMED!' : 'Complete all'}</OutlineText>
              {!daily.bonusClaimed && <OutlineText style={styles.bonusSub2} strokeWidth={s(1.4)}>DAILY QUESTS</OutlineText>}
              {bonusReady ? (
                <Animated.View style={{ width: '82%', transform: [{ scale: btnScale }] }}>
                  <TouchableOpacity style={styles.bonusClaim} onPress={onClaimBonus} activeOpacity={0.85}>
                    <LinearGradient colors={['#8CF05A', '#33A52C']} style={StyleSheet.absoluteFill} />
                    <OutlineText style={styles.bonusClaimText} strokeWidth={s(1.3)}>CLAIM!</OutlineText>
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
          {grid(daily.tasks, false)}
        </View>

        {/* weekly */}
        <View style={styles.section}>
          <OutlineText style={styles.refresh} strokeWidth={s(1)}>{`Refreshes in: ${timeLeft(nextWeekAt(now), now)}`}</OutlineText>
          <View style={styles.sectionHead}><OutlineText style={styles.sectionTitle} strokeWidth={s(1.2)}>WEEKLY QUESTS</OutlineText></View>
          {grid(weekly.tasks, true)}
        </View>
      </ScrollView>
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
    backgroundColor: '#2ED14B', borderWidth: 1.5, borderColor: '#B8F5C2', alignItems: 'center', justifyContent: 'center',
  },
  resPlusText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900', lineHeight: 12 },
  resText: { color: '#FFFFFF', fontSize: 17 },
  tierPill: {
    marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, height: 26,
    borderRadius: 8, backgroundColor: 'rgba(8,12,40,0.55)', borderWidth: 1.5, borderColor: '#E8A21A',
  },
  tierStars: { color: '#FFC21A', fontSize: 12, fontWeight: '900' },
  tierStarsOff: { color: 'rgba(255,255,255,0.25)' },
  tierName: { color: '#F5E2B8', fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
  homeBtn: {
    width: 94, height: 42, marginTop: 6, marginRight: -12, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    borderTopWidth: 1.5, borderLeftWidth: 1.5, borderBottomWidth: 3,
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
    marginTop: 8, width: '100%', height: 30, borderRadius: 7, backgroundColor: '#4CB848', borderWidth: 2, borderColor: '#E4FFD0',
    alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
  },
  bonusPulse: {
    position: 'absolute', top: -4, left: -4, right: -4, bottom: -4, borderRadius: 16,
    borderWidth: 3, borderColor: '#FFE14D', backgroundColor: 'rgba(255,214,74,0.25)',
  },
  bonusClaimText: { color: '#FFFFFF', fontSize: 15 },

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
  tileBody: { position: 'absolute', left: ART_W + 6, right: 54, top: 6, bottom: 8, alignItems: 'center', transform: [{ skewX: '3deg' }] },
  tileTitle: { color: '#FFFFFF', fontSize: 13, lineHeight: 16, textAlign: 'center' },
  bar: {
    marginTop: 'auto', width: '92%', height: 18, borderRadius: 1, backgroundColor: '#121620',
    borderWidth: 1.5, borderColor: '#000000', overflow: 'hidden', justifyContent: 'center',
  },
  barClaim: { backgroundColor: '#3FA33A', borderColor: '#E4FFD0', height: 22 },
  barClaimText: { color: '#FFFFFF', fontSize: 11.5, textAlign: 'center' },
  barClaimed: { backgroundColor: '#1F5A3A', borderColor: '#7FD8A0' },
  barFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#3FB4F0' },
  barFillWeekly: { backgroundColor: '#C77DFF' },
  barText: { color: '#FFFFFF', fontSize: 10.5, textAlign: 'center' },
  reward: { position: 'absolute', right: 8, bottom: 4, alignItems: 'center', transform: [{ skewX: '3deg' }] },
  rewardText: { color: '#FFFFFF', fontSize: 17, marginTop: -6 },
  rewardExtra: { position: 'absolute', top: -12, left: -14, flexDirection: 'row', alignItems: 'center' },
  rewardExtraText: { color: '#FFFFFF', fontSize: 10 },
});
