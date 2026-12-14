import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AmmoType } from '../types/game';
import unitsConfig from '../features/units/unitsConfig.json';
import { ALL_HERO_IDS } from '../features/units/unitsRules';
import { useResponsive } from '../utils/responsive';
import { NATIVE_DRIVER } from '../utils/animation';
import { GameText, OutlineText } from './GameText';
import { TrophyIcon } from './MenuIcons';
import { CREW_PORTRAITS } from './VsMatchupBanner';

const RARITY_GRAD: Record<string, readonly [string, string]> = {
  common: ['#D98B45', '#8A4318'],
  rare: ['#53B6FF', '#1E5BC8'],
  epic: ['#B880FF', '#6630C4'],
  legendary: ['#FFD64D', '#E0820F'],
};
const rarityOf = (id: AmmoType) => String((unitsConfig.units as Record<string, any>)[id]?.rarity ?? 'common');

const SEARCH_MS = 1700; // shuffling "searching" phase
const FOUND_MS = 1000; // minimum "Opponent Found!" hold (it also waits for the battle to load)

interface Props {
  playerName: string;
  playerTrophies: number;
  playerRank: string;
  playerAvatar: AmmoType;
  playerCrew: AmmoType[];
  enemyName: string;
  enemyTrophies: number;
  enemyRank: string;
  enemyCrew: AmmoType[];
  /** Opponent revealed: start loading the battle underneath (this screen covers the load). */
  onFound: () => void;
  /** The battle underneath has loaded: this screen may fade away. */
  ready: boolean;
  /** Date.now() when matchmaking began: the screen is re-mounted when the app switches to
   *  the battle tree, so it picks up from here instead of starting over. */
  startedAt: number;
  onDone: () => void;
}

/**
 * Pre-battle matchmaking screen: blue (you) / red (opponent) split, "Searching for
 * opponent..." while the opponent card shuffles, then "Opponent Found!" and it hands over
 * to the battle.
 */
export default function MatchmakingScreen(props: Props) {
  const { playerName, playerTrophies, playerRank, playerAvatar, playerCrew, enemyName, enemyTrophies, enemyRank, enemyCrew, onFound, ready, startedAt, onDone } = props;
  const elapsed0 = Math.max(0, Date.now() - startedAt);
  const resumed = elapsed0 > 250;
  const { s } = useResponsive();
  const { width: W, height: H } = useWindowDimensions();
  const [found, setFound] = useState(elapsed0 >= SEARCH_MS);
  const [shuffle, setShuffle] = useState(0);
  const fade = useRef(new Animated.Value(resumed ? 1 : 0)).current;
  const sideIn = useRef(new Animated.Value(resumed ? 1 : 0)).current;
  const vsPop = useRef(new Animated.Value(resumed ? 1 : 0)).current;
  const foundPop = useRef(new Animated.Value(elapsed0 >= SEARCH_MS ? 1 : 0)).current;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const foundRef = useRef(onFound);
  foundRef.current = onFound;
  const [holdDone, setHoldDone] = useState(elapsed0 >= SEARCH_MS + FOUND_MS);
  const closingRef = useRef(false);

  // pool of heroes to flick through while "searching"
  const pool = useMemo(() => ALL_HERO_IDS.filter((id) => !!CREW_PORTRAITS[id]), []);

  useEffect(() => {
    if (!resumed) Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: NATIVE_DRIVER }),
      Animated.spring(sideIn, { toValue: 1, friction: 7, tension: 70, useNativeDriver: NATIVE_DRIVER }),
      Animated.sequence([
        Animated.delay(220),
        Animated.spring(vsPop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: NATIVE_DRIVER }),
      ]),
    ]).start();
    const searchLeft = SEARCH_MS - elapsed0;
    const tick = searchLeft > 0 ? setInterval(() => setShuffle((n) => n + 1), 110) : undefined;
    const t1 =
      searchLeft > 0
        ? setTimeout(() => {
            if (tick) clearInterval(tick);
            setFound(true);
            Animated.spring(foundPop, { toValue: 1, friction: 5, tension: 140, useNativeDriver: NATIVE_DRIVER }).start();
            foundRef.current();
          }, searchLeft)
        : undefined;
    const t2 = setTimeout(() => setHoldDone(true), Math.max(0, SEARCH_MS + FOUND_MS - elapsed0));
    return () => {
      if (tick) clearInterval(tick);
      if (t1) clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fade out once the hold is over and the battle has loaded underneath (or after a
  // safety timeout, so a slow / failed engine load never traps the player here).
  useEffect(() => {
    if (!holdDone) return;
    const close = () => {
      if (closingRef.current) return;
      closingRef.current = true;
      Animated.timing(fade, { toValue: 0, duration: 280, useNativeDriver: NATIVE_DRIVER }).start(() => doneRef.current());
    };
    if (ready) {
      // let the first battle frames paint before revealing them
      const t = setTimeout(close, 350);
      return () => clearTimeout(t);
    }
    const safety = setTimeout(close, 9000);
    return () => clearTimeout(safety);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holdDone, ready]);

  const cardW = Math.min(s(330), W * 0.4);
  const rowTop = H * 0.24;
  const cardH = s(66) + s(16) + 6;
  // Every hero is shown (a rig can carry 25): tiles shrink until both crews fit the space
  // between the cards and the "Opponent Found!" line.
  const crewH = Math.max(s(40), H - rowTop - cardH - s(14) - s(52));
  const most = Math.max(1, playerCrew.length, enemyCrew.length);
  let tile = Math.min(s(58), (cardW - s(36)) / 4);
  let gap = s(8);
  for (; tile > 16; tile -= 1) {
    gap = Math.max(3, Math.round(tile * 0.13));
    const cols = Math.max(1, Math.floor((cardW + gap) / (tile + gap)));
    const rows = Math.ceil(most / cols);
    if (rows * tile + (rows - 1) * gap <= crewH) break;
  }
  const pick = (i: number) => pool[(shuffle * 7 + i * 13) % Math.max(1, pool.length)];
  // While searching the opponent's tiles flick through heroes, but already as many as it brings.
  const enemyShown: AmmoType[] = found ? enemyCrew : Array.from({ length: Math.max(1, enemyCrew.length) }, (_, i) => pick(i));

  const renderCard = (side: 'player' | 'enemy') => {
    const isP = side === 'player';
    const searching = !isP && !found;
    const avatar = isP ? playerAvatar : searching ? pick(99) : enemyCrew[0] ?? playerAvatar;
    return (
      <View style={[styles.card, { width: cardW, borderRadius: s(14), padding: s(8), gap: s(8) }, isP ? styles.cardBlue : styles.cardRed]}>
        <LinearGradient
          colors={isP ? ['#3B4B6B', '#1C2333'] : ['#1E5A78', '#123346']}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
        <View style={[styles.avatarBox, { width: s(66), height: s(66), borderRadius: s(10) }]}>
          <Image source={CREW_PORTRAITS[avatar]} style={[styles.avatarImg, searching && { opacity: 0.55 }]} resizeMode="contain" />
          {searching && <OutlineText style={{ position: 'absolute', fontSize: s(30), color: '#fff' }} strokeWidth={s(1.6)}>?</OutlineText>}
        </View>
        <View style={{ flex: 1, gap: s(4) }}>
          <OutlineText style={{ fontSize: s(17), color: '#fff' }} strokeWidth={s(1.4)} numberOfLines={1}>
            {searching ? 'Searching...' : isP ? playerName : enemyName}
          </OutlineText>
          <View style={[styles.metaRow, { borderRadius: s(6), paddingHorizontal: s(6), paddingVertical: s(3), gap: s(6) }]}>
            <View style={[styles.rankGem, { width: s(12), height: s(12) }]} />
            <GameText style={{ fontSize: s(11), color: '#fff', flex: 1 }} numberOfLines={1}>
              {searching ? '- - -' : isP ? playerRank : enemyRank}
            </GameText>
            <TrophyIcon size={s(15)} />
            <GameText style={{ fontSize: s(13), color: '#FFC21A' }}>
              {searching ? '????' : String(isP ? playerTrophies : enemyTrophies)}
            </GameText>
          </View>
        </View>
      </View>
    );
  };

  const renderCrew = (list: AmmoType[], dim: boolean) => (
    <View style={[styles.crewGrid, { width: cardW, gap }]}>
      {list.map((id, i) => (
        <View key={`${id}_${i}`} style={[styles.tile, { width: tile, height: tile, borderRadius: Math.max(4, tile * 0.14), borderWidth: tile < 34 ? 1.5 : 2.5 }]}>
          <LinearGradient colors={RARITY_GRAD[rarityOf(id)] ?? RARITY_GRAD.common} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} />
          <View style={styles.tileShine} pointerEvents="none" />
          <Image source={CREW_PORTRAITS[id]} style={[styles.tileImg, dim && { opacity: 0.5 }]} resizeMode="contain" />
        </View>
      ))}
    </View>
  );

  const slide = (dir: number) => ({
    opacity: sideIn,
    transform: [{ translateX: sideIn.interpolate({ inputRange: [0, 1], outputRange: [dir * s(120), 0] }) }],
  });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: fade }]}>
      {/* red base, blue half slanted over it */}
      <LinearGradient colors={['#F0473F', '#C9271F']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      <View style={[styles.blueHalf, { left: -W * 0.2, width: W * 0.72, height: H * 1.4, top: -H * 0.2 }]}>
        <LinearGradient colors={['#2D6BF0', '#1640B8']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      </View>
      {/* faint checker pattern */}
      <View style={[StyleSheet.absoluteFill, styles.checker]} pointerEvents="none">
        {Array.from({ length: 6 }).map((_, r) => (
          <View key={r} style={{ flex: 1, flexDirection: 'row' }}>
            {Array.from({ length: 10 }).map((__, c) => (
              <View key={c} style={{ flex: 1, backgroundColor: (r + c) % 2 ? 'rgba(0,0,0,0.06)' : 'transparent' }} />
            ))}
          </View>
        ))}
      </View>

      {/* title */}
      <View style={[styles.titleWrap, { top: s(14) }]}>
        <View style={[styles.titleBand, { paddingHorizontal: s(22), paddingVertical: s(4) }]}>
          <OutlineText style={{ fontSize: s(24), color: '#fff', textAlign: 'center', lineHeight: s(27) }} strokeWidth={s(1.4)}>
            {'SEARCHING\nFOR OPPONENT...'}
          </OutlineText>
        </View>
      </View>

      <View style={[styles.row, { top: rowTop, paddingHorizontal: s(24) }]}>
        <Animated.View style={[{ alignItems: 'center', gap: s(14) }, slide(-1)]}>
          {renderCard('player')}
          {renderCrew(playerCrew, false)}
        </Animated.View>

        <Animated.View
          style={[
            styles.vsWrap,
            { transform: [{ scale: vsPop.interpolate({ inputRange: [0, 1], outputRange: [2.6, 1] }) }, { rotate: '-6deg' }], opacity: vsPop },
          ]}
        >
          <View style={[styles.vsBand, { paddingHorizontal: s(16), paddingVertical: s(2) }]}>
            <OutlineText style={{ fontSize: s(40), color: '#fff' }} strokeWidth={s(2)}>VS</OutlineText>
          </View>
        </Animated.View>

        <Animated.View style={[{ alignItems: 'center', gap: s(14) }, slide(1)]}>
          {renderCard('enemy')}
          {renderCrew(enemyShown, !found)}
        </Animated.View>
      </View>

      {found && (
        <Animated.View
          style={[
            styles.foundWrap,
            { bottom: s(18), opacity: foundPop, transform: [{ scale: foundPop.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] },
          ]}
        >
          <OutlineText style={{ fontSize: s(22), color: '#fff' }} strokeWidth={s(1.6)}>Opponent Found!</OutlineText>
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 200, overflow: 'hidden' },
  blueHalf: { position: 'absolute', transform: [{ skewX: '-10deg' }], overflow: 'hidden', borderRightWidth: 6, borderRightColor: '#FFFFFF' },
  checker: { opacity: 1 },
  titleWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  titleBand: { backgroundColor: '#0B0B10', transform: [{ rotate: '-3deg' }, { skewX: '-8deg' }] },
  row: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.7)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 8,
  },
  cardBlue: {},
  cardRed: {},
  avatarBox: {
    backgroundColor: '#2A2F3D',
    borderWidth: 2,
    borderColor: '#6FBAD2',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: { width: '100%', height: '100%' },
  metaRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
  rankGem: { borderRadius: 3, backgroundColor: '#E07A2E', borderWidth: 1.5, borderColor: '#944A13', transform: [{ rotate: '45deg' }] },
  crewGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  tile: {
    overflow: 'hidden',
    borderWidth: 2.5,
    borderColor: '#F4F4F6',
    alignItems: 'center',
    justifyContent: 'flex-end',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 3,
    elevation: 4,
  },
  tileShine: { position: 'absolute', top: 0, left: 0, right: 0, height: '42%', backgroundColor: 'rgba(255,255,255,0.18)' },
  tileImg: { width: '92%', height: '92%' },
  vsWrap: { alignSelf: 'center', marginTop: 10 },
  vsBand: { backgroundColor: '#0B0B10', transform: [{ skewX: '-8deg' }] },
  foundWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
