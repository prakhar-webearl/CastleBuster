import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, View } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
import { LinearGradient } from 'expo-linear-gradient';
import { ChampionBackdrop } from './ChampionBackdrop';
import { GameText, HudStrokeText as OutlineText } from './GameText';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { IconLabel, ResIcon } from './MenuIcons';
import { useRanking } from '../store/rankingStore';
import { AmmoType } from '../types/game';
import { CREW_PORTRAITS } from './VsMatchupBanner';

const CROWN = require('../../assets/profile_icons/wins.png');
/** The three podium steps, in units of the podium's scale: height, hero height, and the colours of top, front and foot. */
const STEPS = {
  1: { h: 98, hero: 88, top: '#FFF0A8', front: ['#FFC830', '#B8690A'] },
  2: { h: 72, hero: 74, top: '#F4F8FD', front: ['#B9C7DA', '#5E6E8C'] },
  3: { h: 62, hero: 74, top: '#FFD0A3', front: ['#E88B45', '#8E4214'] },
} as const;
/** Players without a picture, or with a hero this version does not know, get the first hero. */
const portraitOf = (avatar: string | null) => CREW_PORTRAITS[avatar as AmmoType] ?? CREW_PORTRAITS.iron_ball;

interface LeaderboardScreenProps {
  playerName: string;
  playerAvatar: AmmoType;
  trophies: number;
  onBack: () => void;
}

export const LeaderboardScreen: React.FC<LeaderboardScreenProps> = ({ playerName, playerAvatar, trophies, onBack }) => {
  const { s, fs, width, height } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const isLandscape = width > height;
  const { ranking, state, refresh } = useRanking();
  useEffect(() => {
    refresh();
  }, [refresh]);
  const top = ranking?.top ?? [];
  const myRank = ranking?.me.rank ?? null;
  const podiumOrder = [2, 1, 3].map((rank) => ({ rank, entry: top[rank - 1] }));
  const loading = state === 'loading';
  // the podium grows with the card, so a tablet is not left with an empty half
  const [podiumSize, setPodiumSize] = useState({ w: 0, h: 0 });
  const k = Math.max(0.5, Math.min(podiumSize.h / 194, podiumSize.w / 300));
  const stepH = (rank: 1 | 2 | 3) => STEPS[rank].h * k + Math.max(0, podiumSize.h - 194 * k) * 0.5; // taller steps in a tall card

  return (
    <View style={styles.background}>
      <Image
        source={require('../../assets/backgrounds/home_bg_lava_dock.webp')}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        blurRadius={3}
      />
      <LinearGradient
        colors={['rgba(33, 42, 86, 0.93)', 'rgba(19, 25, 58, 0.97)']}
        style={styles.root}
      >
        <View style={styles.header}>
          <ResIcon name="trophy" size={s(34)} />
          <View style={styles.headerCopy}>
            <OutlineText style={styles.title} strokeWidth={s(1.6)}>HALL OF CHAMPIONS</OutlineText>
            <GameText style={styles.subtitle}>TOP COMMANDERS • BY TROPHIES</GameText>
          </View>
          {ranking && ranking.total > 0 && (
            <LinearGradient colors={['#F59E0B', '#C2571A']} style={styles.countBadge}>
              <OutlineText style={styles.countBadgeText} strokeWidth={s(1)}>{`${ranking.total.toLocaleString()} ${ranking.total === 1 ? 'PLAYER' : 'PLAYERS'}`}</OutlineText>
            </LinearGradient>
          )}
          <TouchableOpacity
            style={styles.homeBtn}
            sound="back"
            onPress={onBack}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Back to home"
          >
            <LinearGradient colors={['#384152', '#1C212C']} style={styles.homeBtnGrad}>
              <ResIcon name="home" size={s(24)} style={{ transform: [{ skewX: '10deg' }] }} />
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <View style={[styles.content, { flexDirection: isLandscape ? 'row' : 'column' }]}>
          <View style={[styles.panel, styles.podiumPanel, !isLandscape && styles.podiumPanelTall]}>
            <ChampionBackdrop look="podium" lightUp={stepH(1) + STEPS[1].hero * 0.55 * k} />
            <OutlineText style={styles.podiumTitle} strokeWidth={s(1.4)}>TOP 3 CHAMPIONS</OutlineText>
            <View
              style={styles.podiumRow}
              onLayout={(e) => {
                const { width: w, height: h } = e.nativeEvent.layout;
                setPodiumSize((old) => (old.w === w && old.h === h ? old : { w, h }));
              }}
            >
              {podiumSize.h > 0 && podiumOrder.map(({ rank, entry }) => {
                const step = STEPS[rank as 1 | 2 | 3];
                return (
                  <View key={rank} style={styles.podiumSlot}>
                    {entry && (
                      <>
                        <View style={[styles.heroShadow, { width: 58 * k, height: 5 * k, borderRadius: 3 * k, bottom: stepH(rank as 1 | 2 | 3) - 6 * k }]} />
                        <Image
                          source={portraitOf(entry.avatar)}
                          style={{ width: step.hero * k, height: step.hero * k, marginBottom: -4 * k, zIndex: 1 }}
                          resizeMode="contain"
                        />
                      </>
                    )}
                    <View style={[styles.step, { height: stepH(rank as 1 | 2 | 3) }]}>
                      <View style={{ height: 7 * k, backgroundColor: step.top }} />
                      <LinearGradient colors={step.front} style={styles.stepFront}>
                        {/* on the step, not on the head: every hero's head is somewhere else in its picture */}
                        {rank === 1 && <Image source={CROWN} style={{ width: 34 * k, height: 25 * k, marginBottom: -4 * k }} resizeMode="contain" />}
                        <OutlineText style={{ color: '#FFFFFF', fontSize: (rank === 1 ? 27 : 24) * k, lineHeight: (rank === 1 ? 29 : 28) * k }} strokeWidth={1.6 * k}>{rank}</OutlineText>
                        <View style={styles.stepPlate}>
                          <GameText style={{ color: '#FFFFFF', fontSize: (entry && entry.name.length > 13 ? 8.5 : 10.5) * k }} numberOfLines={1}>{entry ? entry.name : ranking ? 'EMPTY' : '...'}</GameText>
                          {entry && (
                            <IconLabel icon="trophy" style={{ gap: 3 * k }} size={11 * k} textStyle={{ color: '#FFE27A', fontSize: 10.5 * k }} TextComponent={GameText} numberOfLines={1}>{entry.trophies.toLocaleString()}</IconLabel>
                          )}
                        </View>
                      </LinearGradient>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          <View style={[styles.panel, styles.rankingPanel]}>
            <ChampionBackdrop look="list" />
            <View style={styles.listHeader}>
              <OutlineText style={styles.panelTitle} strokeWidth={s(1.4)}>RANKINGS</OutlineText>
              <GameText style={styles.columnTitle}>TROPHIES</GameText>
            </View>
            {top.length <= 3 ? (
              <View style={styles.empty}>
                {loading && top.length === 0 ? (
                  <>
                    <ActivityIndicator color="#FDE68A" />
                    <GameText style={styles.emptyText}>Loading players... this can take a minute.</GameText>
                  </>
                ) : (
                  <GameText style={styles.emptyText}>
                    {top.length > 0 ? 'No more players yet. Win battles and climb to the top!' : ranking ? 'Nobody has trophies yet. Win a battle and be the first!' : 'Ranking could not load. Check your internet and try again.'}
                  </GameText>
                )}
              </View>
            ) : (
              <ScrollView style={styles.listScroll} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
                {top.slice(3).map((entry) => (
                  <LinearGradient
                    key={entry.rank}
                    colors={entry.rank === myRank ? ['#C97A16', '#7A3F0A'] : ['rgba(28, 37, 80, 0.94)', 'rgba(17, 23, 52, 0.95)']}
                    style={[styles.listRow, entry.rank === myRank && styles.listRowMine]}
                  >
                    <View style={[styles.listRankPlate, entry.rank === myRank && styles.listRankPlateMine]}>
                      <GameText style={styles.listRank}>{entry.rank}</GameText>
                    </View>
                    <View style={styles.listAvatarFrame}>
                      <Image source={portraitOf(entry.avatar)} style={styles.listAvatar} resizeMode="contain" />
                    </View>
                    <GameText style={styles.listName} numberOfLines={1}>{entry.name}</GameText>
                    <IconLabel icon="trophy" style={{ gap: s(4) }} size={s(14)} textStyle={styles.listScore} TextComponent={GameText} numberOfLines={1}>{entry.trophies.toLocaleString()}</IconLabel>
                  </LinearGradient>
                ))}
              </ScrollView>
            )}
          </View>
        </View>

        {ranking && (
          <LinearGradient colors={['#3F54A6', '#212C62']} style={styles.playerRank}>
            <View style={styles.playerRankBadge}>
              <GameText style={styles.playerRankNumber}>{myRank ? `#${myRank.toLocaleString()}` : '-'}</GameText>
            </View>
            <View style={styles.playerAvatarFrame}>
              <Image source={CREW_PORTRAITS[playerAvatar]} style={styles.playerAvatar} resizeMode="contain" />
            </View>
            <View style={styles.playerRankCopy}>
              <GameText style={styles.playerRankLabel}>{myRank ? 'YOUR POSITION' : 'WIN TROPHIES TO GET A RANK'}</GameText>
              <GameText style={styles.playerName} numberOfLines={1}>{playerName}</GameText>
            </View>
            <IconLabel icon="trophy" size={s(20)} textStyle={styles.playerScore} TextComponent={GameText}>{trophies.toLocaleString()}</IconLabel>
          </LinearGradient>
        )}

        {state === 'old' && (
          <TouchableOpacity style={styles.retry} onPress={refresh} activeOpacity={0.85} accessibilityRole="button">
            <GameText style={styles.retryText}>{ranking ? 'OFFLINE · THIS IS THE LAST SAVED LIST · TAP TO TRY AGAIN' : 'TAP TO TRY AGAIN'}</GameText>
          </TouchableOpacity>
        )}
        {loading && top.length > 0 && <GameText style={styles.updating}>UPDATING...</GameText>}
      </LinearGradient>
    </View>
  );
};

const RAW_STYLES = {
  background: { flex: 1 },
  root: { flex: 1, backgroundColor: 'rgba(10,14,30, 0.18)', paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 42 },
  homeBtn: {
    width: 86, height: 38, marginTop: -6, marginRight: -20, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    borderTopWidth: 1.5, borderLeftWidth: 1.5, borderBottomWidth: 2,
    borderTopColor: '#6E7B91', borderLeftColor: '#4A5468', borderBottomColor: '#090C12',
    overflow: 'hidden', transform: [{ skewX: '-10deg' }],
  },
  homeBtnGrad: { flex: 1, paddingRight: 14, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, gap: 1 },
  title: { fontSize: 20, letterSpacing: 1.35, color: '#FFFFFF' },
  subtitle: { color: '#AFBFEA', fontSize: 9, letterSpacing: 0.8 },
  countBadge: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7,
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderColor: '#080B14',
  },
  countBadgeText: { color: '#FFFFFF', fontSize: 9.5 },
  content: { flex: 1, gap: 10, minHeight: 0 },
  panel: {
    backgroundColor: '#2A3878', borderRadius: 12, borderWidth: 2, borderBottomWidth: 4,
    borderColor: '#F2B632', borderBottomColor: '#A8660F', padding: 10, minHeight: 0, overflow: 'hidden',
  },
  podiumPanel: { flex: 1.05 },
  podiumPanelTall: { flex: 0.9, minHeight: 165 },
  panelTitle: { color: '#FFE27A', fontSize: 15, letterSpacing: 0.8 },
  podiumTitle: { color: '#FFE27A', fontSize: 15, letterSpacing: 0.8, textAlign: 'center' },
  podiumRow: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', marginBottom: -10 },
  podiumSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', minWidth: 0 },
  heroShadow: { position: 'absolute', backgroundColor: 'rgba(40, 14, 4, 0.4)', zIndex: 1 },
  step: { width: '100%', borderTopLeftRadius: 7, borderTopRightRadius: 7, overflow: 'hidden' },
  stepFront: { flex: 1, alignItems: 'center', justifyContent: 'space-evenly' },
  stepPlate: {
    alignSelf: 'stretch', alignItems: 'center', marginHorizontal: 5, paddingHorizontal: 2, paddingVertical: 2,
    borderRadius: 6, backgroundColor: 'rgba(14, 19, 44, 0.6)',
  },
  rankingPanel: { flex: 1 },
  listHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingBottom: 7, borderBottomWidth: 1.5, borderBottomColor: 'rgba(255, 214, 90, 0.5)',
  },
  columnTitle: { color: '#C9D6FF', fontSize: 9.5, letterSpacing: 0.7 },
  listScroll: { flex: 1, minHeight: 0 },
  listContent: { paddingTop: 11, paddingBottom: 4, gap: 9 },
  listRow: {
    height: 38, flexDirection: 'row', alignItems: 'center', gap: 8,
    transform: [{ skewX: '-4deg' }], paddingRight: 12, borderRadius: 8,
    borderWidth: 1.5, borderBottomWidth: 3, borderColor: '#4A60AE', borderBottomColor: '#0E1430',
  },
  listRowMine: { borderColor: '#FFD65A', borderBottomColor: '#A8660F' },
  listRankPlate: {
    width: 40, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center',
    borderTopLeftRadius: 6, borderBottomLeftRadius: 6, backgroundColor: '#3A4C93',
  },
  listRankPlateMine: { backgroundColor: '#8A4A08' },
  listRank: { color: '#FFFFFF', fontSize: 14 },
  listAvatarFrame: { width: 38, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end' },
  listAvatar: { width: 42, height: 42, transform: [{ skewX: '4deg' }] },
  listName: { flex: 1, color: '#FFFFFF', fontSize: 13 },
  listScore: { color: '#FFE27A', fontSize: 13 },
  playerRank: {
    height: 46, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 14, borderRadius: 10, marginTop: 5,
    borderWidth: 2, borderBottomWidth: 4, borderColor: '#F2B632', borderBottomColor: '#A8660F',
  },
  playerRankBadge: {
    minWidth: 58, alignSelf: 'stretch', paddingHorizontal: 8, borderTopLeftRadius: 7, borderBottomLeftRadius: 7,
    backgroundColor: '#D98A14', alignItems: 'center', justifyContent: 'center',
  },
  playerRankNumber: { color: '#FFFFFF', fontSize: 18 },
  playerAvatarFrame: { width: 46, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end' },
  playerAvatar: { width: 50, height: 50 },
  playerRankCopy: { flex: 1 },
  playerRankLabel: { color: '#FFE27A', fontSize: 9.5, letterSpacing: 0.5 },
  playerName: { color: '#FFFFFF', fontSize: 15 },
  playerScore: { color: '#FFE27A', fontSize: 17 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 },
  emptyText: { color: '#CBDBE1', fontSize: 13, textAlign: 'center' },
  retry: { backgroundColor: '#C2571A', borderRadius: 7, paddingVertical: 7 },
  retryText: { color: '#FFFFFF', fontSize: 9.5, textAlign: 'center' },
  updating: { color: '#CBDBE1', fontSize: 8, textAlign: 'center' },
} as const;
