import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Ellipse, Path, Polygon, Rect } from 'react-native-svg';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import {
  ArenaNode,
  ArenaReward,
  getArenaForTrophies,
  getClaimableRewards,
  getNextMilestone,
} from '../features/arenas/arenaRules';
import { getHeroUnlockRequirement } from '../features/units/unitsRules';
import unitsConfig from '../features/units/unitsConfig.json';
import { TROPHY_ROAD_HTML } from '../features/arenas/trophyRoadHtml';
import { ARENA_BACKGROUND_URIS } from '../game/arenaBackgrounds';
import { THEME } from '../theme/theme';
import { GameText } from './GameText';

const NativeWebView = WebView as unknown as React.ComponentType<any>;

interface TrophyRoadScreenProps {
  trophies: number;
  coins: number;
  wood: number;
  gems: number;
  claimedIds: string[];
  onClaimReward: (reward: ArenaReward) => void;
  onClaimAll: (rewards: ArenaReward[]) => void;
  onDebugTrophies: (delta: number) => void;
  onBack: () => void;
}

const REWARD_LABEL: Record<ArenaReward['type'], string> = {
  wood: '🪵',
  coins: '🪙',
  gems: '💎',
  unit_card: '🃏',
  chest: '📦',
  power: '⚔️',
};

type ArenaResourceType = 'coins' | 'wood' | 'gems';

const ArenaResourceIcon: React.FC<{ type: ArenaResourceType }> = ({ type }) => {
  if (type === 'coins') {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Ellipse cx={9} cy={16} rx={6.5} ry={4.5} fill="#B45309" stroke="#422006" strokeWidth={1.5} />
        <Ellipse cx={9} cy={14.5} rx={6.5} ry={4.5} fill="#FACC15" stroke="#713F12" strokeWidth={1.5} />
        <Circle cx={15} cy={9} r={7} fill="#EAB308" stroke="#713F12" strokeWidth={1.5} />
        <Circle cx={15} cy={9} r={4.8} fill="#FDE68A" stroke="#FEF3C7" strokeWidth={1} />
        <Path d="M15 5.7v6.6M17 7h-3a1.3 1.3 0 0 0 0 2.6h2a1.3 1.3 0 0 1 0 2.6h-3" fill="none" stroke="#A16207" strokeWidth={1.1} strokeLinecap="round" />
      </Svg>
    );
  }

  if (type === 'wood') {
    return (
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Rect x={7} y={4} width={14} height={8} rx={4} fill="#9A4F1C" stroke="#422006" strokeWidth={1.5} />
        <Ellipse cx={8} cy={8} rx={3.5} ry={4} fill="#F4C27A" stroke="#713F12" strokeWidth={1.2} />
        <Ellipse cx={8} cy={8} rx={1.7} ry={2.2} fill="#C47A38" stroke="#8A451A" strokeWidth={0.8} />
        <Rect x={3} y={12} width={15} height={8} rx={4} fill="#B76526" stroke="#422006" strokeWidth={1.5} />
        <Ellipse cx={4.5} cy={16} rx={3.4} ry={4} fill="#F4C27A" stroke="#713F12" strokeWidth={1.2} />
        <Ellipse cx={4.5} cy={16} rx={1.6} ry={2.1} fill="#C47A38" stroke="#8A451A" strokeWidth={0.8} />
        <Path d="M9 14h6" stroke="#E9A45B" strokeWidth={1} strokeLinecap="round" />
      </Svg>
    );
  }

  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Polygon points="12,2 20,8 17,21 7,21 4,8" fill="#0284C7" stroke="#082F49" strokeWidth={1.5} strokeLinejoin="round" />
      <Polygon points="12,2 12,20 7,21 4,8" fill="#38BDF8" />
      <Polygon points="12,2 20,8 14,10" fill="#BAE6FD" />
      <Polygon points="12,2 14,10 12,20" fill="#0EA5E9" />
      <Path d="M4 8h16" stroke="#E0F2FE" strokeWidth={1} />
    </Svg>
  );
};

export const TrophyRoadScreen: React.FC<TrophyRoadScreenProps> = ({
  trophies,
  coins,
  wood,
  gems,
  claimedIds,
  onClaimReward,
  onClaimAll,
  onDebugTrophies,
  onBack,
}) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const webViewRef = useRef<any>(null);
  const iframeRef = useRef<any>(null);
  const [roadReady, setRoadReady] = useState(false);
  const [infoArena, setInfoArena] = useState<ArenaNode | null>(null);
  const [showDebug, setShowDebug] = useState(false);

  const currentArena = getArenaForTrophies(trophies);
  const nextMilestone = getNextMilestone(trophies);
  const claimable = getClaimableRewards(trophies, claimedIds);
  const infoHeroes = (infoArena?.heroUnlocks ?? []).map((id) => ({
    id,
    name: (unitsConfig.units as Record<string, { name: string }>)[id]?.name ?? id,
    cost: getHeroUnlockRequirement(id).unlockCoins,
  }));

  const sendSync = useCallback(
    (glide = false) => {
      const payload = JSON.stringify({
        type: 'SYNC_ROAD',
        trophies,
        claimedIds,
        glide,
        bgUris: ARENA_BACKGROUND_URIS,
      });
      if (Platform.OS === 'web') {
        iframeRef.current?.contentWindow?.postMessage(payload, '*');
      } else {
        webViewRef.current?.postMessage(payload);
      }
    },
    [claimedIds, trophies]
  );

  useEffect(() => {
    if (roadReady) sendSync(false);
  }, [roadReady, sendSync]);

  const handleMessage = useCallback(
    (raw: string) => {
      try {
        const msg = JSON.parse(raw);
        if (msg.type === 'ROAD_READY') {
          setRoadReady(true);
          sendSync(true);
        } else if (msg.type === 'CLAIM_REWARD' && msg.reward) {
          onClaimReward(msg.reward);
        } else if (msg.type === 'ARENA_INFO' && msg.arena) {
          setInfoArena(msg.arena);
        }
      } catch {}
    },
    [onClaimReward, sendSync]
  );

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onMsg = (e: MessageEvent) => {
      if (typeof e.data === 'string') handleMessage(e.data);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [handleMessage]);

  const topBarPct = nextMilestone
    ? Math.max(5, Math.min(100, (trophies / nextMilestone.trophies) * 100))
    : 100;

  return (
    <View style={styles.root}>
      {Platform.OS === 'web' ? (
        <iframe
          ref={iframeRef}
          srcDoc={TROPHY_ROAD_HTML}
          style={{ width: '100%', height: '100%', border: 'none' }}
          title="Trophy Road"
        />
      ) : (
        <NativeWebView
          ref={webViewRef}
          source={{ html: TROPHY_ROAD_HTML, baseUrl: '' }}
          style={styles.webview}
          originWhitelist={['*']}
          javaScriptEnabled
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          onLoadEnd={() => sendSync(true)}
          onMessage={(e: WebViewMessageEvent) => handleMessage(e.nativeEvent.data)}
        />
      )}

      <LinearGradient
        colors={['rgba(5, 12, 27, 0.78)', 'rgba(5, 12, 27, 0.34)', 'rgba(5, 12, 27, 0)']}
        locations={[0, 0.58, 1]}
        style={styles.topHudScrim}
        pointerEvents="none"
      />

      {/* Top Floating HUD matching reference: Resources Top-Left, Claim All + 3D Home Top-Right */}
      <View style={styles.topHud} pointerEvents="box-none">
        <View style={styles.topLeftGroup} pointerEvents="box-none">
          <View style={styles.resRow}>
            <View style={styles.resPill}>
              <ArenaResourceIcon type="coins" />
              <GameText style={styles.resText}>{coins}</GameText>
            </View>
            <View style={styles.resPill}>
              <ArenaResourceIcon type="wood" />
              <GameText style={styles.resText}>{wood}</GameText>
            </View>
            <View style={styles.resPill}>
              <ArenaResourceIcon type="gems" />
              <GameText style={[styles.resText, { color: '#BAE6FD' }]}>{gems}</GameText>
            </View>
          </View>
        </View>

        <View style={styles.topRightGroup} pointerEvents="box-none">
          {claimable.length > 0 && (
            <TouchableOpacity
              style={styles.claimAllBtn}
              onPress={() => onClaimAll(claimable)}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={['#DDBB52', '#A86C1E']}
                style={styles.claimAllGradient}
              >
                <GameText style={styles.claimAllText}>🎁 Claim All ({claimable.length})</GameText>
              </LinearGradient>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.dbgIconBtn} onPress={() => setShowDebug((v) => !v)}>
            <Text style={{ fontSize: 15 }}>🛠️</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.homeBtn}
            onPress={onBack}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Return to home"
          >
            <Svg width={23} height={23} viewBox="0 0 24 24">
              <Path
                d="M3.2 10.6 12 3.4l8.8 7.2v8.2a1.2 1.2 0 0 1-1.2 1.2h-5v-6.2H9.4V20h-5a1.2 1.2 0 0 1-1.2-1.2z"
                fill="#173454"
                stroke="#FACC15"
                strokeWidth={1.7}
                strokeLinejoin="round"
              />
              <Path d="M10 20v-4h4v4" fill="#D6A62E" stroke="#FFF0AE" strokeWidth={1} />
              <Path d="M6.5 11h2M15.5 11h2" stroke="#7DD3FC" strokeWidth={1.1} strokeLinecap="round" />
            </Svg>
          </TouchableOpacity>
        </View>
      </View>

      {/* Debug Trophy Controls */}
      {showDebug && (
        <View style={styles.debugRow}>
          <TouchableOpacity style={styles.dbgBtn} onPress={() => onDebugTrophies(150)}>
            <GameText style={styles.dbgText}>+150 🏆</GameText>
          </TouchableOpacity>
          <TouchableOpacity style={styles.dbgBtn} onPress={() => onDebugTrophies(500)}>
            <GameText style={styles.dbgText}>+500 🏆</GameText>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.dbgBtn, { borderColor: '#f97316' }]}
            onPress={() => onDebugTrophies(Math.max(450, 10850 - trophies))}
          >
            <GameText style={[styles.dbgText, { color: '#fdba74' }]}>Mad Max 🛻</GameText>
          </TouchableOpacity>
          <TouchableOpacity style={styles.dbgBtn} onPress={() => onDebugTrophies(-200)}>
            <GameText style={styles.dbgText}>-200 🏆</GameText>
          </TouchableOpacity>
        </View>
      )}

      {/* Arena Info Modal */}
      <Modal visible={!!infoArena} transparent animationType="fade" onRequestClose={() => setInfoArena(null)}>
        <View style={styles.modalBackdrop}>
          {infoArena && (
            <View style={styles.infoCard}>
              <Text style={styles.infoIcon}>{infoArena.icon}</Text>
              <GameText style={styles.infoTitle}>
                {infoArena.id >= 29
                  ? `MAD MAX ${((infoArena.id - 29) % 10) + 1}: ${infoArena.name.replace(/^Mad Max:\s*/i, '')}`
                  : `ARENA ${infoArena.id}: ${infoArena.name}`}
              </GameText>
              <GameText style={styles.infoRange}>🏆 {infoArena.trophyStart} – {infoArena.trophyEnd} Trophies</GameText>
              <Text style={styles.infoHint}>{infoArena.unlockHint}</Text>
              {infoHeroes.map((hero, index) => (
                <View key={hero.id} style={styles.heroUnlockInfo}>
                  <Text style={styles.heroUnlockIcon}>⚔️</Text>
                  <View style={styles.heroUnlockCopy}>
                    <GameText style={styles.heroUnlockLabel}>
                      {infoHeroes.length > 1 ? `NEW HERO ${index + 1} OF ${infoHeroes.length}` : 'NEW HERO AVAILABLE'}
                    </GameText>
                    <GameText style={styles.heroUnlockName}>{hero.name}</GameText>
                    <GameText style={styles.heroUnlockCost}>Recruit in Units • 🪙 {hero.cost}</GameText>
                  </View>
                </View>
              ))}
              <TouchableOpacity style={styles.closeBtn} onPress={() => setInfoArena(null)}>
                <GameText style={styles.closeBtnText}>Got it</GameText>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
};

const RAW_STYLES = {
  root: { flex: 1, backgroundColor: THEME.colors.navy },
  webview: { flex: 1, backgroundColor: THEME.colors.navy },
  topHudScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 94,
    zIndex: 2,
  },
  topHud: {
    position: 'absolute',
    top: 10,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    zIndex: 3,
  },
  topLeftGroup: { gap: 6 },
  resRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  resPill: {
    backgroundColor: 'rgba(8, 20, 36, 0.96)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: '#B9872E',
    shadowColor: '#FACC15',
    shadowOpacity: 0.2,
    shadowRadius: 5,
  },
  resText: { fontSize: 11 },
  arenaHudRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hudHex: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: THEME.colors.panelDark,
    borderWidth: 2.5,
    borderColor: THEME.colors.panelBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hudHexTop: { color: '#CBD5E1', fontSize: 7.5 },
  hudHexNum: { fontSize: 17 },
  hudProgressCol: { gap: 3 },
  hudTrophyLabel: { fontSize: 11 },
  hudTrack: {
    width: 138,
    height: 15,
    borderRadius: 8,
    backgroundColor: THEME.colors.navy,
    borderWidth: 2,
    borderColor: THEME.colors.panelBorder,
    overflow: 'hidden',
  },
  hudFill: { height: '100%', backgroundColor: THEME.colors.gold },
  nextRewardCard: {
    backgroundColor: '#13243A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#D6A62E',
    alignItems: 'center',
  },
  nextIcon: { fontSize: 14 },
  nextText: { color: '#FDE68A', fontSize: 8.5, textShadowRadius: 0 },
  topRightGroup: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  claimAllBtn: {
    borderRadius: 10,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: '#FDE68A',
    overflow: 'hidden',
    shadowColor: '#FACC15',
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  claimAllGradient: { paddingHorizontal: 10, paddingVertical: 6 },
  claimAllText: { fontSize: 10.5, color: '#172033' },
  dbgIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: 'rgba(10, 28, 49, 0.96)',
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: '#55A9D1',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#38BDF8',
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  homeBtn: {
    width: 38,
    height: 36,
    borderRadius: 9,
    backgroundColor: '#10233D',
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: '#D6A62E',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FACC15',
    shadowOpacity: 0.22,
    shadowRadius: 5,
  },
  debugRow: {
    position: 'absolute',
    top: 52,
    right: 14,
    flexDirection: 'row',
    gap: 6,
  },
  dbgBtn: {
    backgroundColor: '#10233D',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    borderColor: '#D6A62E',
  },
  dbgText: { color: '#FEF08A', fontSize: 10 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoCard: {
    width: 290,
    backgroundColor: THEME.colors.panelDark,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 3,
    borderColor: THEME.colors.gold,
    gap: 6,
  },
  infoIcon: { fontSize: 38 },
  infoTitle: { fontSize: 16, textAlign: 'center' },
  infoRange: { color: THEME.colors.gold, fontSize: 12 },
  infoHint: { color: '#CBD5E1', fontSize: 12, textAlign: 'center', marginVertical: 4 },
  heroUnlockInfo: {
    width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#0B1728', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8,
    borderWidth: 1.5, borderColor: '#D6A62E',
  },
  heroUnlockIcon: { fontSize: 25 },
  heroUnlockCopy: { flex: 1, gap: 2 },
  heroUnlockLabel: { color: '#7DD3FC', fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  heroUnlockName: { color: '#FFF3C4', fontSize: 12, fontWeight: '900' },
  heroUnlockCost: { color: '#FDE68A', fontSize: 9, fontWeight: '800' },
  closeBtn: {
    backgroundColor: '#10233D',
    paddingHorizontal: 22,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: THEME.colors.gold,
    marginTop: 6,
  },
  closeBtnText: { fontSize: 13 },
} as const;
