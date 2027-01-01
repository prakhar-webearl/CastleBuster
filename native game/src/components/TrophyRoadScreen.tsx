import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Modal, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
import { LinearGradient } from 'expo-linear-gradient';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import Svg, { Path, Polygon } from 'react-native-svg';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import {
  ArenaNode,
  ArenaReward,
  BUSTER_HARBOR,
  GameMode,
  arenasForMode,
  getClaimableRewards,
} from '../features/arenas/arenaRules';
import { getRigLevel, getRigLevelArena, getRigMaxPieces, rigMaterialUnlockAt } from '../features/castle/warRigsConfig';
import { getCastleLevel, getCastleLevelArena, getCastleMaxBlocks } from '../features/castle/castleRules';
import { getHeroUnlockRequirement } from '../features/units/unitsRules';
import unitsConfig from '../features/units/unitsConfig.json';
import { TROPHY_ROAD_HTML } from '../features/arenas/trophyRoadHtml';
import { ROAD_HERO_ICON_URIS } from '../features/arenas/roadHeroIcons';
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
import { GameText, HudStrokeText as OutlineText } from './GameText';
import { ResIcon } from './MenuIcons';
import { HeroCard } from './HeroCard';
import type { AmmoType } from '../types/game';
import { GrantedCard, RoadGrant } from '../features/units/heroCards';
import { RewardLook, RewardPopup } from './RewardPopup';
import { CHEST_TIER, chestLoot } from '../features/arenas/chestTiers';
import { RewardFlyLayer, useRewardFly, ViewNode } from './RewardFly';
import { formatAmount } from '../utils/formatAmount';

const HERO_RARITY = Object.fromEntries(Object.entries(unitsConfig.units as Record<string, { rarity?: string }>).map(([id, u]) => [id, u.rarity ?? 'common']));

// each theme's colours for the header and the reward screen
const THEME_LOOK: Record<string, { bg: string; shade: string; accent: string }> = {
  jungle: { bg: '#0B3324', shade: 'rgba(5, 34, 24, 0.72)', accent: '#7BE36A' },
  desert: { bg: '#43230C', shade: 'rgba(54, 26, 8, 0.7)', accent: '#FFC24A' },
  snow: { bg: '#0E2F55', shade: 'rgba(8, 32, 66, 0.72)', accent: '#8FDCFF' },
  lava: { bg: '#3D100A', shade: 'rgba(48, 10, 8, 0.72)', accent: '#FF8A3C' },
  crystal: { bg: '#2A1557', shade: 'rgba(30, 14, 68, 0.72)', accent: '#C99BFF' },
};
// the arena popup wears the hero Upgrade popup's colours (HeroUpgradePopup.tsx)
const INFO_CARD = ['#2B3347', '#1B2030'] as const;
const INFO_LINE = '#080B14';
const INFO_PANEL = 'rgba(18, 24, 48, 0.72)';
const CASTLE_ICON = require('../../assets/common/icons/castle_blue.webp');
const TANK_ICON = require('../../assets/common/icons/quest_tank.webp');
const BLOCK_ICON = require('../../assets/castle_icons/hammer_badge.png');
// same order as the map page (trophyRoadHtml.ts)
const CASTLE_THEMES = ['jungle', 'desert', 'snow', 'lava', 'jungle', 'crystal', 'desert', 'lava'];
const MADMAX_THEMES = ['madmax_jungle', 'madmax_snow', 'madmax_crystal', 'madmax_lava'];
const roadThemeKey = (id: number) => (id >= 29 ? MADMAX_THEMES[Math.min(3, Math.floor((id - 29) / 10))] : CASTLE_THEMES[(id - 1) % 8]);

export function lookOf(arenaId: number): RewardLook {
  const mad = arenaId >= 29;
  const key = roadThemeKey(arenaId);
  const theme = key.replace('madmax_', '').replace('_start', '');
  const uris = (mad ? MADMAX_MAP.uris : ARENA_MAP.uris) as Record<string, string>;
  return { ...(THEME_LOOK[theme] ?? THEME_LOOK.jungle), picture: uris[key] };
}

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
  onClaimReward: (reward: ArenaReward) => RoadGrant;
  onClaimAll: (rewards: ArenaReward[]) => RoadGrant;
  onDebugTrophies?: (delta: number) => void;
  onBack: () => void;
}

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
  onDebugTrophies: _onDebugTrophies,
  onBack,
}) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const win = useWindowDimensions();
  // the arena popup is measured, then shrunk as a whole if this screen is too small for it
  // (sides: room for the slanted corners and the close button)
  const [infoBox, setInfoBox] = useState({ w: 0, h: 0 });
  const infoFit = infoBox.h > 0 ? Math.min(1, (win.height - s(14)) / infoBox.h, (win.width - s(76)) / infoBox.w) : 1;
  const webViewRef = useRef<any>(null);
  const iframeRef = useRef<any>(null);
  const [roadReady, setRoadReady] = useState(false);
  const [infoArena, setInfoArena] = useState<ArenaNode | null>(null);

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
        bgUris: mode === 'madmax' ? MADMAX_MAP_URIS : ARENA_MAP_URIS,
        // painted pictures per theme; the road follows their painted line
        arenaMap: mode === 'madmax' ? null : { aspect: ARENA_MAP.aspect, edgeY: ARENA_MAP.edgeY, paths: ARENA_MAP.paths },
        madmaxMap: mode === 'madmax' ? { aspect: MADMAX_MAP.aspect, path: MADMAX_MAP.path, skyPeriod: MADMAX_MAP.skyPeriod, skyPeriods: MADMAX_MAP.skyPeriods, skyHeight: MADMAX_MAP.skyHeight } : null,
        // faces for the new-hero cards on the road
        heroIcons: ROAD_HERO_ICON_URIS,
        heroRarity: HERO_RARITY,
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
    /** A chest was claimed: everything comes out of it. */
    chest: boolean;
    /** the best chest claimed: 0 wood .. 4 blue crystal */
    tier?: number;
    look: RewardLook;
  } | null>(null);
  // claimed money flies to its counter after COLLECT; until then the counter keeps the old number
  const reward = useRewardFly();
  const flyFrom = useRef<ViewNode>(null);
  const [plate, setPlate] = useState({ w: 0, h: 0 });
  const collect = () => {
    if (!claimPopup) return;
    const { coins: c, wood: w, gems: g } = claimPopup;
    setClaimPopup(null);
    reward.fly({ coins: c, wood: w, gems: g }, flyFrom.current);
  };
  // One claim at a time: a second tap waits until this one is collected and counted
  // (the ref also stops a tap that comes before the chest is on screen).
  const claiming = !!claimPopup || reward.pending.coins + reward.pending.wood + reward.pending.gems > 0;
  const claimLock = useRef(false);
  useEffect(() => { claimLock.current = claiming; }, [claiming]);
  const header = lookOf((arenasForMode(mode).find((a) => trophies < a.trophyEnd) ?? arenasForMode(mode)[arenasForMode(mode).length - 1]).id);

  const showClaimSummary = useCallback(
    (rewards: ArenaReward[], { cards, spareCoins }: RoadGrant) => {
      if (rewards.length === 0) return;
      let c = spareCoins;
      let w = 0;
      let g = 0;
      for (const rw of rewards) {
        if (rw.type === 'coins') c += rw.amount;
        else if (rw.type === 'wood') w += rw.amount;
        else if (rw.type === 'gems') g += rw.amount;
        else if (rw.type === 'chest') {
          const loot = chestLoot(rw.id);
          c += loot.coins;
          g += loot.gems;
        }
      }
      if (c === 0 && w === 0 && g === 0 && cards.length === 0) return;
      claimLock.current = true;
      const tiers = rewards.filter((rw) => rw.type === 'chest').map((rw) => CHEST_TIER[rw.id] ?? 4);
      setClaimPopup({ coins: c, wood: w, gems: g, cards, chest: tiers.length > 0, tier: tiers.length ? Math.max(...tiers) : undefined,
        look: lookOf((arenasForMode(mode).find((a) => a.rewards.some((rw) => rw.id === rewards[rewards.length - 1].id)) ?? arenasForMode(mode)[0]).id) });
    },
    [mode]
  );

  const handleMessage = useCallback(
    (raw: string) => {
      try {
        const msg = JSON.parse(raw);
        if (msg.type === 'ROAD_READY') {
          setRoadReady(true);
          sendSync(true);
        } else if (msg.type === 'CLAIM_REWARD' && msg.reward) {
          if (claimLock.current) return;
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

  return (
    <View ref={reward.root} collapsable={false} style={styles.root}>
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
        colors={['rgba(7,12,26, 0.55)', 'rgba(7,12,26, 0.16)', 'rgba(7,12,26, 0)']}
        locations={[0, 0.6, 1]}
        style={styles.topHudScrim}
        pointerEvents="none"
      />

      {/* Top Floating HUD matching reference: Resources Top-Left, Claim All + 3D Home Top-Right */}
      <View style={styles.topHud} pointerEvents="box-none">
        {/* title plate off the left edge, with the colour of the arena the player is in */}
        <View
          style={styles.titlePlate}
          pointerEvents="none"
          onLayout={(e) => {
            const { width: w, height: h } = e.nativeEvent.layout;
            if (Math.abs(w - plate.w) > 0.5 || Math.abs(h - plate.h) > 0.5) setPlate({ w, h });
          }}
        >
          {/* drawn at the plate's measured size: at 100% it kept an older, shorter width and the title stuck out */}
          {plate.w > 0 && (
            <Svg key={`${plate.w}x${plate.h}`} style={StyleSheet.absoluteFill} width={plate.w} height={plate.h} viewBox="0 0 100 100" preserveAspectRatio="none">
              <Polygon points="0,0 100,0 91,88 0,100" fill={header.accent} />
              <Polygon points="0,0 98.4,0 90,80 0,92" fill="#05060C" />
            </Svg>
          )}
          <ResIcon name="trophy" size={s(24)} />
          <OutlineText style={styles.titleText} strokeWidth={s(1.4)} numberOfLines={1}>{mode === 'madmax' ? 'MAD MAX ROAD' : 'CASTLE ROAD'}</OutlineText>
        </View>

        <View style={styles.resRow} pointerEvents="none">
          {([
            ['coins', 'coin', coins],
            ['wood', 'wood', wood],
            ['gems', 'gem', gems],
          ] as const).map(([key, icon, val]) => {
            const flying = reward.pending[key];
            const shown = Math.max(0, val - flying - (claimPopup?.[key] ?? 0));
            return (
              <Animated.View key={key} style={[styles.resPill, { transform: [{ scale: reward.bump[key] }] }]}>
                <View ref={reward.counters[key]} collapsable={false} style={styles.resIconWrap}>
                  <ResIcon name={icon} size={s(34)} />
                </View>
                <OutlineText style={[styles.resText, flying > 0 && { color: '#4FC3FF' }]} strokeWidth={s(1.2)} numberOfLines={1} ellipsizeMode="clip">{formatAmount(shown)}</OutlineText>
              </Animated.View>
            );
          })}
        </View>

        <Modal
          visible={!!claimPopup}
          transparent
          statusBarTranslucent
          navigationBarTranslucent
          animationType="fade"
          onRequestClose={collect}
        >
          {claimPopup && <RewardPopup {...claimPopup} onDone={collect} />}
        </Modal>

        <View style={styles.topRightGroup} pointerEvents="box-none">
          {claimable.length > 0 && (
            <TouchableOpacity
              style={styles.claimAllBtn}
              onPress={() => {
                if (claimLock.current) return;
                showClaimSummary(claimable, onClaimAll(claimable));
              }}
              activeOpacity={0.85}
            >
              <View style={styles.claimAllFrame}>
                <LinearGradient colors={['#4FC3FF', '#1D75E8']} style={styles.claimAllGradient}>
                  <OutlineText style={styles.claimAllText} strokeColor="#0E3F96" strokeWidth={s(1.1)}>CLAIM ALL</OutlineText>
                </LinearGradient>
              </View>
              <View style={styles.claimAllBadge} pointerEvents="none">
                <GameText style={styles.claimAllCount}>{claimable.length}</GameText>
              </View>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.homeBtn}
            sound="back"
            onPress={onBack}
            activeOpacity={0.85}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Return to home"
          >
            <LinearGradient colors={['#384152', '#1C212C']} style={styles.homeBtnGrad}>
              <ResIcon name="home" size={s(24)} style={{ transform: [{ skewX: '10deg' }] }} />
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>

      <View ref={flyFrom} collapsable={false} pointerEvents="none" style={styles.flyFrom} />

      {/* Arena Info Modal */}
      <Modal visible={!!infoArena} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={() => setInfoArena(null)}>
        <View style={styles.modalBackdrop}>
          <TouchableOpacity activeOpacity={1} sound="back" style={StyleSheet.absoluteFill} onPress={() => setInfoArena(null)} accessibilityLabel="Close" />
          {infoArena && (() => {
            const isMad = infoArena.id >= 29;
            const num = isMad ? ((infoArena.id - 29) % 10) + 1 : infoArena.id;
            const reached = trophies >= infoArena.trophyStart;
            const look = lookOf(infoArena.id);
            const span = Math.max(1, infoArena.trophyEnd - infoArena.trophyStart);
            const pct = Math.max(0, Math.min(1, (trophies - infoArena.trophyStart) / span)) * 100;
            const up = rigLevelUpAt(infoArena.id);
            const bu = rigMaterialUnlockAt(infoArena.id);
            const heroW = s(66);
            return (
              <View
                style={[styles.infoWrap, { transform: [{ scale: infoFit }] }]}
                onLayout={(e) => {
                  const { width: w, height: h } = e.nativeEvent.layout;
                  if (Math.abs(w - infoBox.w) > 1 || Math.abs(h - infoBox.h) > 1) setInfoBox({ w, h });
                }}
              >
                <View style={styles.infoTab}>
                  <OutlineText style={styles.infoTabText} strokeWidth={s(1.6)}>{`${isMad ? 'MAD MAX' : 'ARENA'} ${num}`}</OutlineText>
                </View>
                <LinearGradient colors={INFO_CARD} style={styles.infoCard}>
                  <View style={styles.infoInner}>
                    {/* the arena's own picture with its name on it */}
                    <View style={[styles.infoBanner, { backgroundColor: look.bg }]}>
                      {look.picture ? <Image source={{ uri: look.picture }} style={[StyleSheet.absoluteFill, !reached && { opacity: 0.45 }]} resizeMode="cover" /> : null}
                      <View style={styles.infoNamePlate}>
                        <OutlineText style={styles.infoTitle} strokeWidth={s(1.5)} numberOfLines={1}>{infoArena.name.replace(/^Mad Max:\s*/i, '')}</OutlineText>
                      </View>
                      {!reached && <ResIcon name="lock" size={s(34)} style={styles.infoLock} />}
                      <View style={[styles.infoStatus, { backgroundColor: reached ? '#1D75E8' : '#C6372F', borderColor: reached ? '#7DD3FF' : '#FFC4BC' }]}>
                        <OutlineText style={styles.infoStatusText} strokeColor={reached ? '#0E3F96' : '#6E1712'} strokeWidth={s(1)}>{reached ? 'UNLOCKED' : 'LOCKED'}</OutlineText>
                      </View>
                    </View>

                    {/* how far the player is through this arena */}
                    <View style={styles.infoBarRow}>
                      <ResIcon name="trophy" size={s(26)} />
                      <View style={styles.infoBar}>
                        <View style={[styles.infoBarFill, { width: `${pct}%` }]} />
                        <OutlineText style={styles.infoBarText} strokeWidth={s(1.1)}>
                          {reached ? `${Math.min(trophies, infoArena.trophyEnd)} / ${infoArena.trophyEnd}` : `${infoArena.trophyStart - trophies} more to unlock`}
                        </OutlineText>
                      </View>
                    </View>

                    {(up || bu || infoHeroes.length > 0) && (
                      <View style={styles.infoUnlocks}>
                        {up && (
                          <View style={styles.infoTile}>
                            <Image source={up.kind === 'rig' ? TANK_ICON : CASTLE_ICON} style={styles.infoTileIcon} resizeMode="contain" />
                            <View style={styles.infoTileText}>
                              <GameText style={styles.infoTileTitle}>{`${up.kind === 'rig' ? 'WAR RIG' : 'CASTLE'} LEVEL ${up.level}`}</GameText>
                              <GameText style={styles.infoTileSub}>{up.level === 1 ? `Starts with ${up.pieces} blocks` : `Build up to ${up.pieces} blocks`}</GameText>
                            </View>
                          </View>
                        )}
                        {bu && (
                          <View style={styles.infoTile}>
                            <Image source={BLOCK_ICON} style={styles.infoTileIcon} resizeMode="contain" />
                            <View style={styles.infoTileText}>
                              <GameText style={styles.infoTileTitle}>{`BLOCK LEVEL ${bu.level}`}</GameText>
                              <GameText style={styles.infoTileSub}>{`Upgrade to ${bu.name}`}</GameText>
                            </View>
                          </View>
                        )}
                        {infoHeroes.map((hero) => (
                          <View key={hero.id} style={styles.infoTile}>
                            <HeroCard heroId={hero.id as AmmoType} width={heroW} foot={String(hero.cost)} footCoin />
                            <View style={styles.infoTileText}>
                              <GameText style={styles.infoTileTitle}>NEW HERO</GameText>
                              <GameText style={styles.infoTileSub}>{hero.name}</GameText>
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                </LinearGradient>

                <TouchableOpacity style={styles.infoX} sound="back" onPress={() => setInfoArena(null)} activeOpacity={0.85} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close">
                  <Svg width={s(18)} height={s(18)} viewBox="0 0 24 24" style={{ transform: [{ skewX: '6deg' }] }}>
                    <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#060810" strokeWidth={6.5} strokeLinecap="round" />
                    <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
                  </Svg>
                </TouchableOpacity>

                <TouchableOpacity style={styles.infoBtn} onPress={() => setInfoArena(null)} activeOpacity={0.88} accessibilityRole="button">
                  <LinearGradient colors={['#4FC3FF', '#1D75E8']} style={styles.infoBtnFill}>
                    <OutlineText style={styles.infoBtnText} strokeColor="#0E3F96" strokeWidth={s(1)}>GOT IT</OutlineText>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            );
          })()}
        </View>
      </Modal>
      <RewardFlyLayer flights={reward.flights} size={s(28)} onEnd={reward.endFlight} />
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
  topHud: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'flex-start', zIndex: 3 },
  resRow: { flex: 1, flexDirection: 'row', gap: 22, marginTop: 11, paddingLeft: 40 },
  resPill: {
    flexDirection: 'row', alignItems: 'center', minWidth: 72, height: 26, paddingRight: 12,
    backgroundColor: 'rgba(5, 14, 32, 0.88)', borderRadius: 13, borderWidth: 1.5, borderColor: '#3A7FA3',
  },
  resIconWrap: { width: 34, height: 34, marginLeft: -15, marginRight: 4, justifyContent: 'center', alignItems: 'center' },
  // (grows to fill the pill but never gets narrower than its number: the pill widens instead)
  resText: { flexGrow: 1, flexShrink: 0, textAlign: 'center', fontSize: 15, color: '#FFFFFF', letterSpacing: 0.3 },
  topRightGroup: { flexDirection: 'row', gap: 14, alignItems: 'center', marginTop: 7, marginRight: -18 },
  claimAllBtn: {},
  claimAllFrame: { borderRadius: 7, overflow: 'hidden', transform: [{ skewX: '-8deg' }] },
  claimAllBadge: {
    position: 'absolute', top: -5, right: -8, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10,
    backgroundColor: '#E5322D', borderWidth: 1.5, borderColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center',
  },
  claimAllCount: { color: '#FFFFFF', fontSize: 11 },
  flyFrom: { position: 'absolute', left: '50%', top: '40%', width: 2, height: 2 },
  claimAllGradient: { paddingHorizontal: 18, paddingVertical: 8, borderBottomWidth: 2, borderBottomColor: '#124FA3' },
  claimAllText: { fontSize: 14, color: '#FFFFFF', letterSpacing: 0.3, transform: [{ skewX: '8deg' }] },
  // runs off the right edge
  homeBtn: {
    width: 86, height: 40, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    borderTopWidth: 1.5, borderLeftWidth: 1.5, borderBottomWidth: 2,
    borderTopColor: '#6E7B91', borderLeftColor: '#4A5468', borderBottomColor: '#090C12',
    overflow: 'hidden', transform: [{ skewX: '-10deg' }],
  },
  homeBtnGrad: { flex: 1, paddingRight: 14, alignItems: 'center', justifyContent: 'center' },
  dbgText: { color: '#FEF08A', fontSize: 12 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(3,8,22, 0.76)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  // same build as the hero upgrade popup: black tab, slanted card, green button over its bottom edge
  infoWrap: { width: 410, paddingTop: 34, paddingBottom: 24, alignItems: 'center' },
  infoTab: {
    position: 'absolute', top: 0, zIndex: 2, minWidth: 150, height: 38, paddingHorizontal: 24,
    backgroundColor: '#060810', borderTopLeftRadius: 10, borderTopRightRadius: 10,
    borderWidth: 1.5, borderBottomWidth: 0, borderColor: '#04060B',
    alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-6deg' }],
  },
  infoTabText: { fontSize: 19, color: '#FFFFFF', letterSpacing: 0.6, transform: [{ skewX: '6deg' }] },
  infoCard: {
    width: '100%', borderRadius: 14, borderWidth: 1.5, borderColor: 'rgba(130, 152, 210, 0.32)', paddingTop: 18, paddingHorizontal: 14, paddingBottom: 36,
    transform: [{ skewX: '-5deg' }],
    shadowColor: '#000000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.45, shadowRadius: 14,
    elevation: 10,
  },
  infoInner: { gap: 9 },
  infoBanner: { height: 96, borderRadius: 9, borderWidth: 2, borderColor: INFO_LINE, overflow: 'hidden' },
  infoNamePlate: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14, paddingVertical: 4, backgroundColor: 'rgba(5, 6, 12, 0.66)' },
  infoTitle: { fontSize: 21, color: '#FFFFFF', letterSpacing: 0.4 },
  infoLock: { position: 'absolute', top: 18, alignSelf: 'center' },
  infoStatus: { position: 'absolute', top: 7, right: 8, borderRadius: 5, borderWidth: 1.5, paddingHorizontal: 10, paddingVertical: 2 },
  infoStatusText: { fontSize: 12, color: '#FFFFFF', letterSpacing: 0.4 },
  infoBarRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  infoBar: { flex: 1, height: 22, borderRadius: 5, backgroundColor: '#12172A', borderWidth: 1.5, borderColor: INFO_LINE, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  infoBarFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#3BAEFF' },
  infoBarText: { fontSize: 13, color: '#FFFFFF' },
  infoUnlocks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  infoTile: {
    flexGrow: 1, flexBasis: '45%', // two in a row; one alone takes the whole row
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 7, paddingHorizontal: 8, borderRadius: 9, backgroundColor: INFO_PANEL, borderWidth: 2, borderColor: INFO_LINE,
  },
  infoTileText: { flexShrink: 1 },
  infoTileIcon: { width: 42, height: 42 },
  infoTileTitle: { color: '#FFD03B', fontSize: 15, letterSpacing: 0.4 },
  infoTileSub: { color: '#FFFFFF', fontSize: 12 },
  // sits on the card's top right corner (the slant pushes that corner ~12 past the wrap), clear of the picture
  infoX: {
    position: 'absolute', top: 15, right: -26, width: 36, height: 36, borderRadius: 8, zIndex: 3,
    backgroundColor: '#252B3D', borderWidth: 1.5, borderBottomWidth: 2.5,
    borderColor: '#060810', borderTopColor: '#4A5678',
    transform: [{ skewX: '-6deg' }], alignItems: 'center', justifyContent: 'center',
  },
  infoBtn: {
    position: 'absolute', bottom: 0, minWidth: 150, height: 46, borderRadius: 8, overflow: 'hidden',
    borderWidth: 1.5, borderBottomWidth: 2.5, borderColor: INFO_LINE, transform: [{ skewX: '-6deg' }],
  },
  infoBtnFill: { flex: 1, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: '#124FA3' },
  infoBtnText: { fontSize: 18, color: '#FFFFFF', transform: [{ skewX: '6deg' }] },
  titlePlate: { height: 46, flexDirection: 'row', alignItems: 'center', gap: 7, paddingLeft: 26, paddingRight: 34, paddingBottom: 5 },
  titleText: { fontSize: 19, color: '#FFC21A', letterSpacing: 0.6 },
} as const;
