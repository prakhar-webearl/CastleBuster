import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import {
  ArenaNode,
  ArenaReward,
  getArenaForTrophies,
  getClaimableRewards,
  getNextMilestone,
} from '../features/arenas/arenaRules';
import { TROPHY_ROAD_HTML } from '../features/arenas/trophyRoadHtml';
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
  const webViewRef = useRef<any>(null);
  const iframeRef = useRef<any>(null);
  const [roadReady, setRoadReady] = useState(false);
  const [infoArena, setInfoArena] = useState<ArenaNode | null>(null);
  const [showDebug, setShowDebug] = useState(false);

  const currentArena = getArenaForTrophies(trophies);
  const nextMilestone = getNextMilestone(trophies);
  const claimable = getClaimableRewards(trophies, claimedIds);

  const sendSync = useCallback(
    (glide = false) => {
      const payload = JSON.stringify({ type: 'SYNC_ROAD', trophies, claimedIds, glide });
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

      {/* Top-Left Floating HUD: Resources + Current Arena Hex + Progress + Next Big Reward */}
      <View style={styles.topHud} pointerEvents="box-none">
        <View style={styles.topLeftGroup} pointerEvents="box-none">
          <View style={styles.resRow}>
            <View style={styles.resPill}><GameText style={styles.resText}>🪙 {coins}</GameText></View>
            <View style={styles.resPill}><GameText style={styles.resText}>🪵 {wood}</GameText></View>
            <View style={styles.resPill}><GameText style={[styles.resText, { color: THEME.colors.gem }]}>💎 {gems}</GameText></View>
          </View>

          <View style={styles.arenaHudRow}>
            <TouchableOpacity style={styles.hudHex} onPress={() => setInfoArena(currentArena)} activeOpacity={0.85}>
              <GameText style={styles.hudHexTop}>ARENA</GameText>
              <GameText style={styles.hudHexNum}>{currentArena.id}</GameText>
            </TouchableOpacity>

            <View style={styles.hudProgressCol}>
              <GameText style={styles.hudTrophyLabel}>
                🏆 {trophies} / {nextMilestone ? nextMilestone.trophies : 'MAX'}
              </GameText>
              <View style={styles.hudTrack}>
                <View style={[styles.hudFill, { width: `${topBarPct}%` }]} />
              </View>
            </View>

            {nextMilestone && (
              <View style={styles.nextRewardCard}>
                <Text style={styles.nextIcon}>{REWARD_LABEL[nextMilestone.type]}</Text>
                <GameText style={styles.nextText}>{nextMilestone.label}</GameText>
              </View>
            )}
          </View>
        </View>

        <View style={styles.topRightGroup} pointerEvents="box-none">
          {claimable.length > 0 && (
            <TouchableOpacity
              style={styles.claimAllBtn}
              onPress={() => onClaimAll(claimable)}
              activeOpacity={0.85}
            >
              <GameText style={styles.claimAllText}>🎁 Claim All ({claimable.length})</GameText>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.dbgIconBtn} onPress={() => setShowDebug((v) => !v)}>
            <Text style={{ fontSize: 15 }}>🛠️</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.homeBtn} onPress={onBack} activeOpacity={0.85}>
            <Text style={{ fontSize: 17 }}>🏠</Text>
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
              <GameText style={styles.infoTitle}>ARENA {infoArena.id}: {infoArena.name}</GameText>
              <GameText style={styles.infoRange}>🏆 {infoArena.trophyStart} – {infoArena.trophyEnd} Trophies</GameText>
              <Text style={styles.infoHint}>{infoArena.unlockHint}</Text>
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.colors.navy },
  webview: { flex: 1, backgroundColor: THEME.colors.navy },
  topHud: {
    position: 'absolute',
    top: 10,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  topLeftGroup: { gap: 6 },
  resRow: { flexDirection: 'row', gap: 6 },
  resPill: {
    backgroundColor: THEME.colors.panelBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#334155',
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
    backgroundColor: THEME.colors.cream,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
    borderWidth: 2.5,
    borderColor: THEME.colors.panelBorder,
    alignItems: 'center',
  },
  nextIcon: { fontSize: 14 },
  nextText: { color: THEME.colors.panelBorder, fontSize: 8.5, textShadowRadius: 0 },
  topRightGroup: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  claimAllBtn: {
    backgroundColor: THEME.colors.successDark,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: THEME.colors.cream,
  },
  claimAllText: { fontSize: 11 },
  dbgIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: 'rgba(18, 22, 31, 0.88)',
    borderWidth: 1.5,
    borderColor: '#64748B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  homeBtn: {
    width: 40,
    height: 34,
    borderRadius: 9,
    backgroundColor: THEME.colors.panelDark,
    borderWidth: 2,
    borderColor: THEME.colors.cream,
    justifyContent: 'center',
    alignItems: 'center',
  },
  debugRow: {
    position: 'absolute',
    top: 52,
    right: 14,
    flexDirection: 'row',
    gap: 6,
  },
  dbgBtn: {
    backgroundColor: THEME.colors.panelBorder,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: THEME.colors.gold,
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
    borderColor: THEME.colors.primary,
    gap: 6,
  },
  infoIcon: { fontSize: 38 },
  infoTitle: { fontSize: 16, textAlign: 'center' },
  infoRange: { color: THEME.colors.gold, fontSize: 12 },
  infoHint: { color: '#CBD5E1', fontSize: 12, textAlign: 'center', marginVertical: 4 },
  closeBtn: {
    backgroundColor: THEME.colors.primaryDark,
    paddingHorizontal: 22,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: THEME.colors.panelBorder,
    marginTop: 6,
  },
  closeBtnText: { fontSize: 13 },
});
