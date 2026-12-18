import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Modal, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
import { LinearGradient } from 'expo-linear-gradient';
import { FlatFill } from './FlatFill';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import {
  ArenaNode,
  ArenaReward,
  BUSTER_HARBOR,
  GameMode,
  arenasForMode,
  getArenaForTrophies,
  getClaimableRewards,
  getNextMilestone,
} from '../features/arenas/arenaRules';
import { getRigLevel, getRigLevelArena, getRigMaxPieces, rigMaterialUnlockAt } from '../features/castle/warRigsConfig';
import { getCastleLevel, getCastleLevelArena, getCastleMaxBlocks } from '../features/castle/castleRules';
import { getHeroUnlockRequirement } from '../features/units/unitsRules';
import unitsConfig from '../features/units/unitsConfig.json';
import { TROPHY_ROAD_HTML } from '../features/arenas/trophyRoadHtml';
import { ROAD_HERO_ICON_URIS } from '../features/arenas/roadHeroIcons';
import { ARENA_BACKGROUND_URIS } from '../game/arenaBackgrounds';
import { PAINTED_BG_URIS } from '../features/arenas/roadJungleBg';
import { MADMAX_PAINTED_BG_URIS } from '../features/arenas/roadMadmaxBg';
import { MADMAX_MAP } from '../features/arenas/roadMadmaxMap';
import { ARENA_MAP } from '../features/arenas/roadArenaMap';

// Mad Max map pictures, keyed for the road page ('mm_' + theme)
// Arena (castle) map pictures, keyed for the road page ('cp_' + theme)
const ARENA_MAP_URIS = Object.fromEntries(Object.entries(ARENA_MAP.uris).map(([k, v]) => [`cp_${k}`, v]));
const MADMAX_MAP_URIS = {
  ...Object.fromEntries(Object.entries(MADMAX_MAP.uris).map(([k, v]) => [`mm_${k}`, v])),
  ...Object.fromEntries(Object.entries(MADMAX_MAP.skyUris).map(([k, v]) => [`mmsky_${k}`, v])),
};
import { THEME } from '../theme/theme';
import { AppText as Text, GameText } from './GameText';
import { NATIVE_DRIVER } from '../utils/animation';
import { IconLabel, ResIcon } from './MenuIcons';
import { CREW_PORTRAITS } from './VsMatchupBanner';
import { GrantedCard } from '../features/units/heroCards';
import { CardFlip, HeroCard } from './HeroCard';

const NativeWebView = WebView as unknown as React.ComponentType<any>;

interface TrophyRoadScreenProps {
  trophies: number;
  /** Which main level's road to show (each has its own trophies). */
  mode?: GameMode;
  coins: number;
  wood: number;
  gems: number;
  claimedIds: string[];
  /** Heroes the player already has: their road card shows as claimed. */
  ownedHeroIds?: string[];
  /** Both return the hero cards that were in the rewards. */
  onClaimReward: (reward: ArenaReward) => GrantedCard[];
  onClaimAll: (rewards: ArenaReward[]) => GrantedCard[];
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
  hero: '🦸',
};

type ArenaResourceType = 'coins' | 'wood' | 'gems';

const ArenaResourceIcon: React.FC<{ type: ArenaResourceType }> = ({ type }) => {
  if (type === 'coins') return <ResIcon name="coin" size={22} />;
  if (type === 'gems') return <ResIcon name="gem" size={21} />;

  if (type === 'wood') return <ResIcon name="wood" size={22} />;

  return null;
};

/** The War Rig / Castle level that starts at this arena (a bigger castle), if any. */
function rigLevelUpAt(arenaId: number): { level: number; pieces: number; kind: 'rig' | 'castle' } | null {
  if (arenaId < 29) {
    const level = getCastleLevel(arenaId);
    return getCastleLevelArena(level) === arenaId ? { level, pieces: getCastleMaxBlocks(arenaId), kind: 'castle' } : null;
  }
  const level = getRigLevel(arenaId);
  return getRigLevelArena(level) === arenaId ? { level, pieces: getRigMaxPieces(arenaId), kind: 'rig' } : null;
}

export const TrophyRoadScreen: React.FC<TrophyRoadScreenProps> = ({
  trophies,
  mode = 'castle',
  coins,
  wood,
  gems,
  claimedIds: savedClaimedIds,
  ownedHeroIds,
  onClaimReward,
  onClaimAll,
  onDebugTrophies,
  onBack,
}) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  // popups always fit the screen: tall ones scroll, everything shrinks if still too big
  const win = useWindowDimensions();
  const [claimSize, setClaimSize] = useState({ w: 0, h: 0 });
  const claimFit = claimSize.h ? Math.min(1, (win.height * 0.9) / claimSize.h, (win.width * 0.94) / claimSize.w) : 1;
  const infoMaxH = win.height - s(30) - 24;
  const webViewRef = useRef<any>(null);
  const iframeRef = useRef<any>(null);
  const [roadReady, setRoadReady] = useState(false);
  const [infoArena, setInfoArena] = useState<ArenaNode | null>(null);
  const [showDebug, setShowDebug] = useState(false);

  const currentArena = getArenaForTrophies(trophies, mode);
  const nextMilestone = getNextMilestone(trophies, mode);
  // an owned hero's road card counts as claimed (starter heroes, old saves)
  const claimedIds = useMemo(
    () => (ownedHeroIds?.length ? [...savedClaimedIds, ...ownedHeroIds.map((id) => `hero_${id}`)] : savedClaimedIds),
    [savedClaimedIds, ownedHeroIds]
  );
  const claimable = getClaimableRewards(trophies, claimedIds, mode);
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
        arenas: arenasForMode(mode).map((a) => ({ ...a, rigLevelUp: rigLevelUpAt(a.id), blockUnlock: rigMaterialUnlockAt(a.id) })),
        harbor: { ...BUSTER_HARBOR, trophyStart: arenasForMode(mode)[arenasForMode(mode).length - 1].trophyEnd },
        glide,
        // jungle, desert, snow, lava and crystal arenas show the same lake + dock pictures as the home page
        bgUris: { ...ARENA_BACKGROUND_URIS, ...PAINTED_BG_URIS, ...MADMAX_PAINTED_BG_URIS, ...(mode === 'madmax' ? MADMAX_MAP_URIS : ARENA_MAP_URIS) },
        // Mad Max map: painted pictures per theme, the road follows their painted line
        arenaMap: mode === 'madmax' ? null : { aspect: ARENA_MAP.aspect, edgeY: ARENA_MAP.edgeY, paths: ARENA_MAP.paths },
        madmaxMap: mode === 'madmax' ? { aspect: MADMAX_MAP.aspect, path: MADMAX_MAP.path, skyPeriod: MADMAX_MAP.skyPeriod, skyHeight: MADMAX_MAP.skyHeight } : null,
        // faces for the new-hero cards on the road
        heroIcons: ROAD_HERO_ICON_URIS,
      });
      if (Platform.OS === 'web') {
        iframeRef.current?.contentWindow?.postMessage(payload, '*');
      } else {
        webViewRef.current?.postMessage(payload);
      }
    },
    [claimedIds, trophies, mode]
  );

  useEffect(() => {
    if (roadReady) sendSync(false);
  }, [roadReady, sendSync]);

  const [claimPopup, setClaimPopup] = useState<{
    coins: number;
    wood: number;
    gems: number;
    cards: GrantedCard[];
  } | null>(null);
  const popAnim = useRef(new Animated.Value(0)).current;

  const showClaimSummary = useCallback(
    (rewards: ArenaReward[], cards: GrantedCard[]) => {
      if (rewards.length === 0) return;
      let c = 0;
      let w = 0;
      let g = 0;
      for (const rw of rewards) {
        if (rw.type === 'coins') c += rw.amount;
        else if (rw.type === 'wood') w += rw.amount;
        else if (rw.type === 'gems') g += rw.amount;
        else if (rw.type === 'chest') {
          c += 150;
        } else if (rw.type === 'power') {
          c += rw.amount * 5;
        }
      }
      if (c === 0 && w === 0 && g === 0 && cards.length === 0) return;
      setClaimPopup({ coins: c, wood: w, gems: g, cards });
      popAnim.setValue(0.6);
      Animated.spring(popAnim, {
        toValue: 1,
        friction: 6,
        tension: 120,
        useNativeDriver: NATIVE_DRIVER,
      }).start();
    },
    [popAnim]
  );

  const handleMessage = useCallback(
    (raw: string) => {
      try {
        const msg = JSON.parse(raw);
        if (msg.type === 'ROAD_READY') {
          setRoadReady(true);
          sendSync(true);
        } else if (msg.type === 'CLAIM_REWARD' && msg.reward) {
          showClaimSummary([msg.reward], onClaimReward(msg.reward));
        } else if (msg.type === 'ARENA_INFO' && msg.arena) {
          setInfoArena(msg.arena);
        }
      } catch {}
    },
    [onClaimReward, sendSync, showClaimSummary]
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
        colors={['rgba(7,20,25, 0.42)', 'rgba(7,20,25, 0.12)', 'rgba(7,20,25, 0)']}
        locations={[0, 0.6, 1]}
        style={styles.topHudScrim}
        pointerEvents="none"
      />

      {/* Top Floating HUD matching reference: Resources Top-Left, Claim All + 3D Home Top-Right */}
      <View style={styles.topHud} pointerEvents="box-none">
        <View style={styles.topLeftGroup} pointerEvents="box-none">
          <View style={styles.resRow}>
            <View style={styles.resPill}>
              <ArenaResourceIcon type="coins" />
              <GameText style={[styles.resText, { color: '#FDE047' }]}>{coins}</GameText>
            </View>
            <View style={styles.resPill}>
              <ArenaResourceIcon type="wood" />
              <GameText style={[styles.resText, { color: '#FDBA74' }]}>{wood}</GameText>
            </View>
            <View style={styles.resPill}>
              <ArenaResourceIcon type="gems" />
              <GameText style={[styles.resText, { color: '#96CEE3' }]}>{gems}</GameText>
            </View>
          </View>
        </View>

        <Modal
          visible={!!claimPopup}
          transparent
          statusBarTranslucent
          navigationBarTranslucent
          animationType="fade"
          onRequestClose={() => setClaimPopup(null)}
        >
          <View style={styles.modalBackdrop}>
            <Animated.View
              onLayout={(e) => {
                const { width, height } = e.nativeEvent.layout;
                if (Math.abs(width - claimSize.w) > 1 || Math.abs(height - claimSize.h) > 1) setClaimSize({ w: width, h: height });
              }}
              style={[styles.claimCard, { transform: [{ scale: Animated.multiply(popAnim, claimFit) }] }]}
            >
              <LinearGradient colors={['#2B3E63', '#121C30']} style={StyleSheet.absoluteFill} />
              <View style={styles.claimRibbon}>
                <LinearGradient colors={['#FFE27A', '#E39A12']} style={StyleSheet.absoluteFill} />
                <GameText style={styles.claimRibbonText}>REWARD CLAIMED!</GameText>
              </View>
              <View style={styles.claimTiles}>
                {claimPopup && claimPopup.coins > 0 && (
                  <View style={[styles.claimTile, { borderColor: '#F5BE2B' }]}>
                    <ResIcon name="coin" size={34} />
                    <GameText style={[styles.claimAmt, { color: '#FDE047' }]}>+{claimPopup.coins}</GameText>
                  </View>
                )}
                {claimPopup && claimPopup.wood > 0 && (
                  <View style={[styles.claimTile, { borderColor: '#E08A3C' }]}>
                    <ResIcon name="wood" size={34} />
                    <GameText style={[styles.claimAmt, { color: '#FDBA74' }]}>+{claimPopup.wood}</GameText>
                  </View>
                )}
                {claimPopup && claimPopup.gems > 0 && (
                  <View style={[styles.claimTile, { borderColor: '#38BDF8' }]}>
                    <ResIcon name="gem" size={34} />
                    <GameText style={[styles.claimAmt, { color: '#7DD3FC' }]}>+{claimPopup.gems}</GameText>
                  </View>
                )}
              </View>
              {claimPopup && claimPopup.cards.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.claimCards} contentContainerStyle={styles.claimCardsRow}>
                  {claimPopup.cards.map((c, i) => (
                    <CardFlip key={c.heroId} width={s(78)} delay={150 + i * 150}>
                      <HeroCard heroId={c.heroId} width={s(78)} count={c.count} foot={c.isNew ? 'NEW HERO' : `+${c.count} CARDS`} />
                    </CardFlip>
                  ))}
                </ScrollView>
              )}
              <TouchableOpacity onPress={() => setClaimPopup(null)} activeOpacity={0.85} style={styles.collectBtn}>
                <FlatFill colors={['#7CF06B', '#1E9E3A']} style={styles.collectGrad}>
                  <GameText style={styles.collectText}>COLLECT</GameText>
                </FlatFill>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Modal>

        <View style={styles.titleChip} pointerEvents="none">
          <ResIcon name="trophy" size={20} />
          <GameText style={styles.titleText}>{mode === 'madmax' ? 'MAD MAX ROAD' : 'CASTLE ROAD'}</GameText>
        </View>

        <View style={styles.topRightGroup} pointerEvents="box-none">
          {claimable.length > 0 && (
            <TouchableOpacity
              style={styles.claimAllBtn}
              onPress={() => {
                showClaimSummary(claimable, onClaimAll(claimable));
              }}
              activeOpacity={0.85}
            >
              <FlatFill
                colors={['#FFDE6B', '#E9A81C']}
                style={styles.claimAllGradient}
              >
                <GameText style={styles.claimAllText}>🎁 Claim All ({claimable.length})</GameText>
              </FlatFill>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.dbgIconBtn}
            onPress={() => setShowDebug((v) => !v)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Toggle developer controls"
          >
            <GameText style={styles.dbgIconText}>DEV</GameText>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.homeBtn}
            sound="back"
            onPress={onBack}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Return to home"
          >
            <ResIcon name="home" size={26} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Debug Trophy Controls */}
      {showDebug && (
        <View style={styles.debugRow}>
          <TouchableOpacity style={styles.dbgBtn} onPress={() => onDebugTrophies(150)}>
            <IconLabel icon="trophy" size={s(13)} before="+150" textStyle={styles.dbgText} TextComponent={GameText} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.dbgBtn} onPress={() => onDebugTrophies(500)}>
            <IconLabel icon="trophy" size={s(13)} before="+500" textStyle={styles.dbgText} TextComponent={GameText} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.dbgBtn, { borderColor: '#f97316' }]}
            onPress={() => onDebugTrophies(1000)}
          >
            <GameText style={[styles.dbgText, { color: '#fdba74' }]}>+1000</GameText>
          </TouchableOpacity>
          <TouchableOpacity style={styles.dbgBtn} onPress={() => onDebugTrophies(-200)}>
            <IconLabel icon="trophy" size={s(13)} before="-200" textStyle={styles.dbgText} TextComponent={GameText} />
          </TouchableOpacity>
        </View>
      )}

      {/* Arena Info Modal */}
      <Modal visible={!!infoArena} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={() => setInfoArena(null)}>
        <View style={styles.modalBackdrop}>
          {infoArena && (() => {
            const isMad = infoArena.id >= 29;
            const num = isMad ? ((infoArena.id - 29) % 10) + 1 : infoArena.id;
            const reached = trophies >= infoArena.trophyStart;
            return (
              <View style={[styles.infoCard, { borderColor: isMad ? '#F59E0B' : '#38BDF8', maxHeight: infoMaxH, marginTop: s(30) }]}>
                <LinearGradient colors={['#22324F', '#0E1626']} style={[StyleSheet.absoluteFill, { borderRadius: s(15) }]} />
                <TouchableOpacity style={styles.infoX} onPress={() => setInfoArena(null)} activeOpacity={0.8} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <GameText style={styles.infoXText}>✕</GameText>
                </TouchableOpacity>
                <View style={styles.infoHex}>
                  <GameText style={[styles.infoHexTop, { color: isMad ? '#FCD34D' : '#E2E8F0' }]}>{isMad ? 'MAD MAX' : 'ARENA'}</GameText>
                  <GameText style={styles.infoHexNum}>{num}</GameText>
                </View>
                <ScrollView style={styles.infoScroll} contentContainerStyle={styles.infoScrollBody} showsVerticalScrollIndicator={false} bounces={false}>
                <GameText style={styles.infoTitle}>{infoArena.name.replace(/^Mad Max:\s*/i, '')}</GameText>
                <View style={styles.infoRangePill}>
                  <IconLabel icon="trophy" size={s(15)} textStyle={styles.infoRange} TextComponent={GameText}>{`${infoArena.trophyStart} – ${infoArena.trophyEnd}`}</IconLabel>
                </View>
                <View style={[styles.infoStatus, { backgroundColor: reached ? '#14532D' : '#3B1D1D', borderColor: reached ? '#22C55E' : '#F87171' }]}>
                  <GameText style={{ color: reached ? '#86EFAC' : '#FCA5A5', fontSize: 11 }}>
                    {reached ? '✔ UNLOCKED' : `🔒 ${Math.max(0, infoArena.trophyStart - trophies)} trophies to go`}
                  </GameText>
                </View>
                {!!infoArena.unlockHint && <Text style={styles.infoHint}>{infoArena.unlockHint}</Text>}
                {(() => {
                  const up = rigLevelUpAt(infoArena.id);
                  if (!up) return null;
                  return (
                    <View style={styles.rigLevelTile}>
                      <GameText style={styles.rigLevelTitle}>{`🏰 ${up.kind === 'rig' ? 'WAR RIG' : 'CASTLE'} LEVEL ${up.level}`}</GameText>
                      <GameText style={styles.rigLevelSub}>
                        {up.kind === 'rig'
                          ? up.level === 1 ? `Start War Rig: ${up.pieces} blocks` : `Build up to ${up.pieces} blocks`
                          : up.level === 1 ? `Start castle: ${up.pieces} blocks` : `Build up to ${up.pieces} blocks`}
                      </GameText>
                    </View>
                  );
                })()}
                {(() => {
                  const bu = rigMaterialUnlockAt(infoArena.id);
                  if (!bu) return null;
                  return (
                    <View style={styles.rigLevelTile}>
                      <GameText style={styles.rigLevelTitle}>{`🧱 NEW BLOCK LEVEL ${bu.level}`}</GameText>
                      <GameText style={styles.rigLevelSub}>{`Upgrade War Rig blocks to ${bu.name}`}</GameText>
                    </View>
                  );
                })()}
                {infoHeroes.length > 0 && (
                  <View style={styles.heroRow}>
                    {infoHeroes.map((hero) => (
                      <View key={hero.id} style={styles.heroTile}>
                        <GameText style={styles.heroUnlockLabel}>NEW HERO</GameText>
                        {CREW_PORTRAITS[hero.id as keyof typeof CREW_PORTRAITS] ? (
                          <Image source={CREW_PORTRAITS[hero.id as keyof typeof CREW_PORTRAITS]} style={styles.heroImg} resizeMode="contain" />
                        ) : (
                          <Text style={{ fontSize: 30 }}>⚔️</Text>
                        )}
                        <GameText style={styles.heroUnlockName} numberOfLines={1}>{hero.name}</GameText>
                        <IconLabel icon="coin" size={s(11)} textStyle={styles.heroUnlockCost} TextComponent={GameText}>{hero.cost}</IconLabel>
                      </View>
                    ))}
                  </View>
                )}
                </ScrollView>
                <TouchableOpacity style={styles.closeBtn} onPress={() => setInfoArena(null)} activeOpacity={0.85}>
                  <FlatFill colors={['#FFE27A', '#E39A12']} style={styles.closeGrad}>
                    <GameText style={styles.closeBtnText}>GOT IT</GameText>
                  </FlatFill>
                </TouchableOpacity>
              </View>
            );
          })()}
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
    height: 92,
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
    backgroundColor: 'rgba(9,28,35, 0.96)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: '#B9872E',
  },
  resText: { fontSize: 15 },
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
  hudHexTop: { color: '#CBDBE1', fontSize: 7.5 },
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
    backgroundColor: '#13303A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#D6A62E',
    alignItems: 'center',
  },
  nextIcon: { fontSize: 14 },
  nextText: { color: '#FDE68A', fontSize: 8.5 },
  topRightGroup: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  claimAllBtn: {
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#FFF0B8',
    overflow: 'hidden',
  },
  claimAllGradient: { paddingHorizontal: 14, paddingVertical: 8 },
  claimAllText: {
    fontSize: 13.5,
    color: '#1C1302',
    letterSpacing: 0.2,
  },
  dbgIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 11,
    backgroundColor: 'rgba(12,37,47, 0.96)',
    borderWidth: 1.5,
    borderColor: '#55B0D1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  homeBtn: {
    width: 44,
    height: 42,
    borderRadius: 11,
    backgroundColor: '#C2621F',
    borderWidth: 1.5,
    borderColor: '#803A0A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  debugRow: {
    position: 'absolute',
    top: 64,
    right: 14,
    flexDirection: 'row',
    gap: 6,
  },
  dbgBtn: {
    backgroundColor: '#10313D',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#D6A62E',
  },
  dbgText: { color: '#FEF08A', fontSize: 12 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(5,16,20, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoCard: {
    width: 340,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingTop: 34,
    paddingBottom: 16,
    alignItems: 'center',
    borderWidth: 3,
    gap: 7,
    overflow: 'visible',
  },
  infoHex: {
    position: 'absolute',
    top: -30,
    width: 64,
    height: 58,
    borderRadius: 14,
    backgroundColor: '#141A26',
    borderWidth: 3,
    borderColor: '#6FBAD2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoHexTop: { fontSize: 9 },
  infoScroll: { flexGrow: 0, flexShrink: 1, alignSelf: 'stretch' },
  infoScrollBody: { alignItems: 'center', gap: 7, paddingBottom: 2 },
  infoX: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#B91C1C',
    borderWidth: 2,
    borderColor: '#FCA5A5',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  infoXText: { color: '#FFFFFF', fontSize: 14, lineHeight: 16 },
  infoHexNum: { fontSize: 24, lineHeight: 26 },
  infoTitle: { fontSize: 19, textAlign: 'center', color: '#FFFFFF', marginTop: 2 },
  infoRangePill: {
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  infoRange: { color: '#FDE68A', fontSize: 13 },
  infoStatus: { borderRadius: 10, borderWidth: 1.5, paddingHorizontal: 10, paddingVertical: 3 },
  infoHint: { color: '#CBD5E1', fontSize: 12, textAlign: 'center', marginVertical: 2 },
  heroRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, width: '100%' },
  heroTile: {
    width: 96,
    alignItems: 'center',
    backgroundColor: 'rgba(91,35,143,0.55)',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#A35BE8',
    paddingVertical: 6,
    gap: 2,
  },
  heroImg: { width: 56, height: 56 },
  rigLevelTile: {
    marginTop: 8,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#F97316',
    backgroundColor: '#2A1608',
    alignItems: 'center' as const,
  },
  rigLevelTitle: { color: '#FB923C', fontSize: 12, letterSpacing: 0.6 },
  rigLevelSub: { color: '#FFFFFF', fontSize: 10, marginTop: 2 },
  heroUnlockLabel: { color: '#FDE047', fontSize: 9, letterSpacing: 0.8 },
  heroUnlockName: { color: '#FFFFFF', fontSize: 11 },
  heroUnlockCost: { color: '#FDE68A', fontSize: 10 },
  closeBtn: {
    marginTop: 6,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#B87A00',
    overflow: 'hidden',
  },
  closeGrad: { paddingHorizontal: 34, paddingVertical: 9 },
  closeBtnText: { fontSize: 15, color: '#3A2300' },
  claimCard: {
    width: 330,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: '#F5BE2B',
    paddingTop: 34,
    paddingBottom: 18,
    paddingHorizontal: 16,
    alignItems: 'center',
    overflow: 'visible',
  },
  claimRibbon: {
    position: 'absolute',
    top: -20,
    paddingHorizontal: 22,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 3,
    borderColor: '#B87A00',
    overflow: 'hidden',
  },
  claimRibbonText: { fontSize: 17, color: '#FFFFFF' },
  claimTiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginBottom: 16 },
  claimCards: { flexGrow: 0, alignSelf: 'stretch', marginBottom: 14 },
  claimCardsRow: { flexGrow: 1, justifyContent: 'center', gap: 14, paddingHorizontal: 10, paddingTop: 8 },
  claimTile: {
    width: 78,
    height: 84,
    borderRadius: 14,
    borderWidth: 2.5,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  claimAmt: { fontSize: 17 },
  collectBtn: { borderRadius: 12, borderWidth: 2.5, borderColor: '#14702A', overflow: 'hidden' },
  collectGrad: { paddingHorizontal: 40, paddingVertical: 10 },
  collectText: { fontSize: 16, color: '#FFFFFF' },
  titleChip: {
    position: 'absolute',
    left: '50%',
    marginLeft: -105,
    top: 2,
    width: 210,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(10,17,32,0.9)',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#E9B949',
    paddingVertical: 6,
  },
  titleText: { fontSize: 15, color: '#FDE68A', letterSpacing: 0.6 },
  dbgIconText: { fontSize: 11, color: '#96CEE3' },
} as const;
