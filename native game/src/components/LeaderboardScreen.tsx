import React, { useMemo } from 'react';
import { Image, ImageBackground, ScrollView, View } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
import type { ImageSourcePropType } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FlatFill } from './FlatFill';
import { GameText, HudStrokeText as OutlineText } from './GameText';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { IconLabel, ResIcon } from './MenuIcons';
import { AmmoType } from '../types/game';
import { CREW_PORTRAITS } from './VsMatchupBanner';

interface LeaderboardEntry {
  id: string;
  name: string;
  trophies: number;
  avatar: ImageSourcePropType;
  accent: string;
  isPlayer?: boolean;
}

const DEMO_PLAYERS: LeaderboardEntry[] = [
  { id: 'storm-forge', name: 'StormForge', trophies: 14820, avatar: require('../../assets/heroes/castle/crew_iron_ball.webp'), accent: '#5CB4D4' },
  { id: 'ember-queen', name: 'EmberQueen', trophies: 13240, avatar: require('../../assets/heroes/castle/crew_pyro_drake.webp'), accent: '#FB7185' },
  { id: 'frost-hawk', name: 'FrostHawk', trophies: 11910, avatar: require('../../assets/heroes/castle/crew_frost_golem.webp'), accent: '#96CEE3' },
  { id: 'siege-master', name: 'SiegeMaster', trophies: 10880, avatar: require('../../assets/heroes/castle/crew_goblin_bomber.webp'), accent: '#F59E0B' },
  { id: 'night-arrow', name: 'NightArrow', trophies: 9560, avatar: require('../../assets/heroes/castle/crew_archer.webp'), accent: '#4ADE80' },
  { id: 'arcane-ace', name: 'ArcaneAce', trophies: 8210, avatar: require('../../assets/heroes/castle/crew_wizard.webp'), accent: '#A4CDDC' },
  { id: 'golden-ram', name: 'GoldenRam', trophies: 7040, avatar: require('../../assets/heroes/castle/crew_iron_ball.webp'), accent: '#FACC15' },
  { id: 'crimson-fang', name: 'CrimsonFang', trophies: 6120, avatar: require('../../assets/heroes/castle/crew_pyro_drake.webp'), accent: '#F87171' },
  { id: 'stone-wall', name: 'StoneWall', trophies: 4980, avatar: require('../../assets/heroes/castle/crew_frost_golem.webp'), accent: '#94AEB8' },
];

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
  const rankings = useMemo(
    () =>
      [
        ...DEMO_PLAYERS,
        {
          id: 'commander',
          name: playerName,
          trophies,
          avatar: CREW_PORTRAITS[playerAvatar],
          accent: '#5CB4D4',
          isPlayer: true,
        },
      ]
        .sort((a, b) => b.trophies - a.trophies)
        .slice(0, 10),
    [trophies, playerName, playerAvatar]
  );
  const podium = rankings.slice(0, 3);
  const currentRank = rankings.findIndex((entry) => entry.isPlayer) + 1;
  const listEntries = rankings.slice(3).filter((entry) => !entry.isPlayer);
  const podiumOrder = [podium[1], podium[0], podium[2]];

  return (
    <ImageBackground
      source={require('../../assets/backgrounds/home_bg_lava_dock.webp')}
      style={styles.background}
      resizeMode="cover"
      blurRadius={3}
    >
      <LinearGradient
        colors={['rgba(16, 22, 46, 0.88)', 'rgba(10, 14, 30, 0.96)']}
        style={styles.root}
      >
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <OutlineText style={styles.title} strokeWidth={s(1.6)}>HALL OF CHAMPIONS</OutlineText>
            <GameText style={styles.subtitle}>TOP COMMANDERS • BY TROPHIES</GameText>
          </View>
          <LinearGradient colors={['#F59E0B', '#C2571A']} style={styles.demoBadge}>
            <OutlineText style={styles.demoBadgeText} strokeWidth={s(1)}>DEMO DATA</OutlineText>
          </LinearGradient>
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
          <LinearGradient
            colors={['rgba(28, 36, 74, 0.92)', 'rgba(16, 22, 48, 0.95)']}
            style={[styles.panel, styles.podiumPanel, !isLandscape && styles.podiumPanelTall]}
          >
            <View style={styles.panelHeader}>
              <View>
                <GameText style={styles.panelTitle}>SEASON 01 · CHAMPIONS</GameText>
                <GameText style={styles.panelSubtitle}>THE STRONGEST COMMANDERS</GameText>
              </View>
              <View style={styles.trophyMark}>
                <ResIcon name="trophy" size={s(22)} />
              </View>
            </View>

            <View style={styles.podiumRow}>
              {podiumOrder.map((entry) => {
                const rank = rankings.findIndex((item) => item.id === entry.id) + 1;
                return (
                  <View key={entry.id} style={styles.podiumSlot}>
                    <View style={[styles.avatarFrame, { borderColor: entry.accent }, rank === 1 && styles.winnerAvatarFrame]}>
                      <Image
                        source={entry.avatar}
                        style={[styles.avatar, rank === 1 && styles.winnerAvatar]}
                        resizeMode="contain"
                      />
                      {rank === 1 && <GameText style={styles.championCrown}>👑</GameText>}
                      <View style={[styles.rankBadge, rank === 1 && styles.rankBadgeFirst]}>
                        <GameText style={styles.rankBadgeText}>{rank}</GameText>
                      </View>
                    </View>
                    <GameText style={styles.podiumName} numberOfLines={1}>{entry.name}</GameText>
                    <IconLabel icon="trophy" size={s(11)} textStyle={styles.podiumScore} TextComponent={GameText} numberOfLines={1}>{entry.trophies.toLocaleString()}</IconLabel>
                    <LinearGradient
                      colors={rank === 1 ? ['#FACC15', '#92400E'] : rank === 2 ? ['#CBDBE1', '#476069'] : ['#FB923C', '#7C2D12']}
                      style={[
                        styles.podiumStand,
                        rank === 1 ? styles.podiumStandFirst : rank === 2 ? styles.podiumStandSecond : styles.podiumStandThird,
                      ]}
                    >
                      <GameText style={styles.podiumStandText}>#{rank}</GameText>
                    </LinearGradient>
                  </View>
                );
              })}
            </View>
          </LinearGradient>

          <LinearGradient
            colors={['rgba(28, 36, 74, 0.94)', 'rgba(16, 22, 48, 0.96)']}
            style={[styles.panel, styles.rankingPanel]}
          >
            <View style={styles.listHeader}>
              <GameText style={styles.panelTitle}>RANKINGS</GameText>
              <GameText style={styles.columnTitle}>TROPHIES</GameText>
            </View>
            <ScrollView style={styles.listScroll} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
              {listEntries.map((entry) => {
                const rank = rankings.findIndex((item) => item.id === entry.id) + 1;
                return (
                  <LinearGradient
                    key={entry.id}
                    colors={['rgba(18, 26, 56, 0.95)', 'rgba(11, 16, 36, 0.96)']}
                    style={styles.listRow}
                  >
                    <GameText style={styles.listRank}>#{rank}</GameText>
                    <View style={[styles.listAvatarFrame, { borderColor: entry.accent }]}>
                      <Image source={entry.avatar} style={styles.listAvatar} resizeMode="contain" />
                    </View>
                    <GameText style={styles.listName} numberOfLines={1}>{entry.name}</GameText>
                    <GameText style={styles.listScore} numberOfLines={1}>{entry.trophies.toLocaleString()}</GameText>
                  </LinearGradient>
                );
              })}
            </ScrollView>
          </LinearGradient>
        </View>

        {currentRank > 3 && (
          <LinearGradient colors={['#175073', '#0D314B']} style={styles.playerRank}>
            <View style={styles.playerRankBadge}>
              <GameText style={styles.playerRankNumber}>#{currentRank}</GameText>
            </View>
            <View style={styles.playerAvatarFrame}>
              <Image source={CREW_PORTRAITS[playerAvatar]} style={styles.playerAvatar} resizeMode="contain" />
            </View>
            <View style={styles.playerRankCopy}>
              <GameText style={styles.playerRankLabel}>YOUR POSITION · SAMPLE BOARD</GameText>
              <GameText style={styles.playerName} numberOfLines={1}>{playerName}</GameText>
            </View>
            <IconLabel icon="trophy" size={s(12)} textStyle={styles.playerScore} TextComponent={GameText}>{trophies.toLocaleString()}</IconLabel>
          </LinearGradient>
        )}

        <GameText style={styles.disclaimer}>SAMPLE RANKINGS · ONLINE LEADERBOARD NOT CONNECTED</GameText>
      </LinearGradient>
    </ImageBackground>
  );
};

const RAW_STYLES = {
  background: { flex: 1 },
  root: { flex: 1, backgroundColor: 'rgba(10,14,30, 0.18)', paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8, gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 42 },
  homeBtn: {
    width: 86, height: 38, marginTop: -6, marginRight: -20, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    borderTopWidth: 1.5, borderLeftWidth: 1.5, borderBottomWidth: 3,
    borderTopColor: '#6E7B91', borderLeftColor: '#4A5468', borderBottomColor: '#090C12',
    overflow: 'hidden', transform: [{ skewX: '-10deg' }],
  },
  homeBtnGrad: { flex: 1, paddingRight: 14, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, gap: 1 },
  title: { fontSize: 20, letterSpacing: 1.35, color: '#FFFFFF' },
  subtitle: { color: '#94A3B8', fontSize: 9, letterSpacing: 0.8 },
  demoBadge: {
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7,
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2, borderColor: '#080B14',
  },
  demoBadgeText: { color: '#FFFFFF', fontSize: 9.5 },
  content: { flex: 1, gap: 10, minHeight: 0 },
  panel: {
    backgroundColor: '#161C38', borderRadius: 12, borderWidth: 2, borderBottomWidth: 4,
    borderColor: '#080B14', padding: 10, minHeight: 0, overflow: 'hidden',
  },
  podiumPanel: { flex: 1.05 },
  podiumPanelTall: { flex: 0.9, minHeight: 165 },
  panelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 5 },
  panelTitle: { color: '#FDE68A', fontSize: 11.5, letterSpacing: 0.85 },
  panelSubtitle: { color: '#B2D5E2', fontSize: 8.5, marginTop: 2, letterSpacing: 0.4 },
  trophyMark: {
    width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(24,14,8,0.45)',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center',
  },
  trophyMarkText: { fontSize: 17 },
  podiumRow: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', gap: 6, paddingTop: 8 },
  podiumSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4, minWidth: 0 },
  avatarFrame: {
    width: 48, height: 48, borderRadius: 14, backgroundColor: '#2C7A96',
    transform: [{ skewX: '-6deg' }],
    borderWidth: 2.5, justifyContent: 'center', alignItems: 'center', position: 'relative',
    shadowColor: '#5CB4D4', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.4, shadowRadius: 8,
  },
  winnerAvatarFrame: { width: 58, height: 58, borderRadius: 17, backgroundColor: '#3A2D12', borderColor: '#FACC15', shadowColor: '#FACC15', shadowOpacity: 0.75, shadowRadius: 12 },
  avatar: { width: 43, height: 43 },
  winnerAvatar: { width: 52, height: 52 },
  championCrown: { position: 'absolute', top: -15, right: -12, fontSize: 17 },
  rankBadge: {
    position: 'absolute', top: -7, left: -7, width: 21, height: 21, borderRadius: 11,
    backgroundColor: '#476069', borderWidth: 2, borderColor: '#E2ECF0',
    alignItems: 'center', justifyContent: 'center',
  },
  rankBadgeFirst: { backgroundColor: '#EAB308', borderColor: '#FEF08A' },
  rankBadgeText: { fontSize: 10, color: '#FFFFFF' },
  podiumName: { width: '100%', color: '#F8FAFC', fontSize: 10, textAlign: 'center' },
  podiumScore: { color: '#FDE68A', fontSize: 9.5, textAlign: 'center' },
  podiumStand: {
    width: '100%', borderTopLeftRadius: 9, borderTopRightRadius: 9,
    transform: [{ skewX: '-6deg' }],
    borderWidth: 1.5, borderBottomWidth: 0, alignItems: 'center', justifyContent: 'center',
  },
  podiumStandFirst: { height: 42, backgroundColor: '#A16207', borderColor: '#FDE68A' },
  podiumStandSecond: { height: 32, backgroundColor: '#7AA7B8', borderColor: '#E6F2F6' },
  podiumStandThird: { height: 27, backgroundColor: '#7C2D12', borderColor: '#FDBA74' },
  podiumStandText: { color: '#FFFFFF', fontSize: 13 },
  rankingPanel: { flex: 1 },
  listHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingBottom: 7, borderBottomWidth: 1.5, borderBottomColor: 'rgba(186,217,229,0.25)',
  },
  columnTitle: { color: '#B2D5E2', fontSize: 8.5, letterSpacing: 0.7 },
  listScroll: { flex: 1, minHeight: 0 },
  listContent: { paddingTop: 7, paddingBottom: 2, gap: 5 },
  listRow: {
    minHeight: 37, flexDirection: 'row', alignItems: 'center', gap: 8,
    transform: [{ skewX: '-4deg' }],
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8,
    backgroundColor: '#0F1630', borderWidth: 1.5, borderColor: '#060812',
  },
  listRank: { width: 25, color: '#FFFFFF', fontSize: 10.5 },
  listAvatarFrame: {
    width: 30, height: 30, borderRadius: 8, backgroundColor: '#0A1022',
    borderWidth: 1.5, justifyContent: 'center', alignItems: 'center',
  },
  listAvatar: { width: 26, height: 26 },
  listName: { flex: 1, color: '#F8FAFC', fontSize: 10.5 },
  listScore: { color: '#FDE68A', fontSize: 10, marginLeft: 4 },
  playerRank: {
    minHeight: 45, flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10,
    backgroundColor: '#175073', borderWidth: 2, borderColor: '#0A1522',
  },
  playerRankBadge: {
    minWidth: 30, height: 27, paddingHorizontal: 4, borderRadius: 8,
    backgroundColor: 'rgba(24,14,8,0.45)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center',
  },
  playerRankNumber: { color: '#FFFFFF', fontSize: 11 },
  playerAvatarFrame: {
    width: 32, height: 32, borderRadius: 9, backgroundColor: 'rgba(24,14,8,0.35)',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center',
  },
  playerAvatar: { width: 28, height: 28 },
  playerRankCopy: { flex: 1 },
  playerRankLabel: { color: '#E1EFF4', fontSize: 8 },
  playerName: { color: '#FFFFFF', fontSize: 11 },
  playerScore: { color: '#FDE68A', fontSize: 10 },
  disclaimer: {
    color: '#CBDBE1', fontSize: 8, textAlign: 'center',
    backgroundColor: 'rgba(5,16,20, 0.72)', paddingVertical: 3, borderRadius: 7,
  },
} as const;
