import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Polygon } from 'react-native-svg';
import { AmmoType } from '../types/game';
import { GameMode } from '../features/arenas/arenaRules';
import { GrantedCard, isHeroCardClaimed } from '../features/units/heroCards';
import { ALL_HERO_IDS, getHeroUnlockRequirement, getHeroWorld, getUpgradeCost, OwnedUnit } from '../features/units/unitsRules';
import unitsConfig from '../features/units/unitsConfig.json';
import { NATIVE_DRIVER } from '../utils/animation';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { GameText, HudStrokeText as OutlineText } from './GameText';
import { ResIcon } from './MenuIcons';
import { CardFlip, HERO_CARD_RATIO, HeroCard } from './HeroCard';
import { TouchableOpacity } from './SoundTouchable';

interface Props {
  visible: boolean;
  gameMode: GameMode;
  ownedUnits: OwnedUnit[];
  /** Upgrade cards won in battle, waiting for a claim. */
  pending: { heroId: AmmoType; count: number }[];
  /** New heroes whose card can be claimed now. */
  readyHeroes: AmmoType[];
  claimedIds: string[];
  /** Claims the given cards and returns what was really given. */
  onClaim: (heroIds: AmmoType[]) => GrantedCard[];
  /** Goes to the Units screen, with this hero's details open. */
  onOpenUnits: (heroId?: AmmoType) => void;
  onClose: () => void;
  /** Units screen: tapping a card opens that hero there instead of going to Units. */
  onPickHero?: (heroId: AmmoType) => void;
}

const HEADER_H = 56;

/**
 * Home screen's card album: claim the waiting cards, see every hero of this level as a card.
 * Drawn over the page and not as a Modal: a Modal is a window of its own that goes away before the
 * next page is drawn, so the home screen flashed between the album and the hero's details.
 */
export const HeroCardsModal: React.FC<Props> = ({ visible, gameMode, ownedUnits, pending, readyHeroes, claimedIds, onClaim, onOpenUnits, onClose, onPickHero }) => {
  const { s, fs, width, height } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [opened, setOpened] = useState<GrantedCard[] | null>(null);
  const maxLevel = unitsConfig.maxLevel ?? 5;
  const heroes = ALL_HERO_IDS.filter((id) => getHeroWorld(id) === gameMode);
  const owned = heroes.filter((id) => ownedUnits.some((u) => u.defId === id));
  const others = heroes.filter((id) => !owned.includes(id) && !readyHeroes.includes(id));
  const waiting = [...readyHeroes, ...pending.map((p) => p.heroId)];
  // two full rows on the screen, as big as they fit; more cards scroll
  const total = waiting.length + owned.length + others.length;
  const perRow = Math.max(5, Math.min(6, Math.ceil(total / 2)));
  const side = s(30);
  const cardW = Math.floor(Math.min((height - s(HEADER_H + 34)) / 2 / HERO_CARD_RATIO, (width - side * 2 - s(12) * (perRow - 1)) / perRow));
  // 1 px less than fits, so rounding never drops the last card to the next row
  const gap = Math.floor(Math.min(s(38), (width - side * 2 - cardW * perRow) / (perRow - 1))) - 1;

  const claim = (ids: AmmoType[]) => {
    const got = onClaim(ids);
    if (got.length > 0) setOpened(got);
  };
  const close = () => {
    setOpened(null);
    onClose();
  };
  const openHero = (id: AmmoType) => {
    if (!onPickHero) {
      // not closed first: the album stays up until the Units page takes the whole home page's place
      onOpenUnits(id);
      return;
    }
    close();
    onPickHero(id);
  };

  const back = useRef(() => {});
  back.current = () => (opened ? setOpened(null) : close());
  const [fade] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!visible) return;
    fade.setValue(0);
    const a = Animated.timing(fade, { toValue: 1, duration: 160, useNativeDriver: NATIVE_DRIVER });
    a.start();
    const sub = Platform.OS === 'android' ? BackHandler.addEventListener('hardwareBackPress', () => { back.current(); return true; }) : null;
    return () => {
      a.stop();
      sub?.remove();
    };
  }, [visible, fade]);

  if (!visible) return null;

  return (
    <Animated.View style={[styles.overScreen, { opacity: fade }]} accessibilityViewIsModal>
      <View style={styles.backdrop}>
        {opened ? (
          <View style={styles.reveal}>
            <GameText style={styles.revealTitle}>{opened.some((c) => c.isNew) ? 'NEW HERO CARD!' : 'CARDS ADDED!'}</GameText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.revealScroll} contentContainerStyle={styles.revealRow}>
              {opened.map((c, i) => {
                const u = ownedUnits.find((o) => o.defId === c.heroId);
                return (
                  <View key={`${c.heroId}_${c.isNew}`} style={styles.revealItem}>
                    <CardFlip width={s(118)} delay={i * 160}>
                      <HeroCard
                        heroId={c.heroId}
                        width={s(118)}
                        level={u?.level}
                        count={c.isNew ? undefined : c.count}
                        ribbon={c.isNew ? 'NEW' : undefined}
                        have={u?.cards}
                        need={u ? getUpgradeCost(u.level).cards : undefined}
                        foot={c.isNew ? String(getHeroUnlockRequirement(c.heroId).unlockCoins) : undefined}
                        footCoin={c.isNew}
                        footLabel={c.isNew ? 'UNLOCK' : undefined}
                        footColor="#2C8FC4"
                      />
                    </CardFlip>
                    <GameText style={styles.revealSub}>{c.isNew ? 'Buy it in UNITS' : `+${c.count} card${c.count > 1 ? 's' : ''}`}</GameText>
                  </View>
                );
              })}
            </ScrollView>
            <View style={styles.btnRow}>
              {opened.some((c) => c.isNew) && (
                <TouchableOpacity style={styles.btn} onPress={() => onOpenUnits(opened.find((c) => c.isNew)?.heroId)} activeOpacity={0.85}>
                  <LinearGradient colors={['#35B5FF', '#0D6BE8']} style={styles.btnFill}>
                    <GameText style={[styles.btnText, { transform: [{ skewX: '6deg' }] }]}>GO TO UNITS</GameText>
                  </LinearGradient>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.btn} onPress={() => setOpened(null)} activeOpacity={0.85}>
                <LinearGradient colors={['#BDF56C', '#76D944']} style={[styles.btnFill, { borderBottomColor: '#4FAE2A' }]}>
                  <GameText style={[styles.btnText, { transform: [{ skewX: '6deg' }] }]}>OK</GameText>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.page}>
            <LinearGradient colors={['#2B325C', '#171B36', '#090B18']} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <View style={[styles.slash, { left: '12%' }]} pointerEvents="none" />
            <View style={[styles.slash, { left: '58%', width: s(190) }]} pointerEvents="none" />

            {/* every card in one album: waiting ones first, then the crew, then the locked ones */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              bounces
              decelerationRate="normal"
              nestedScrollEnabled
              overScrollMode="always"
              style={[styles.scroll, { width: perRow * cardW + perRow * gap }]}
              contentContainerStyle={[styles.grid, { columnGap: gap, width: perRow * cardW + perRow * gap }]}
            >
              {readyHeroes.map((id) => (
                <TouchableOpacity key={`new_${id}`} onPress={() => claim([id])} activeOpacity={0.85}>
                  <HeroCard heroId={id} width={cardW} ribbon="NEW" foot="CLAIM" footColor="#70CF3E" />
                </TouchableOpacity>
              ))}
              {pending.map((p) => (
                <TouchableOpacity key={`cards_${p.heroId}`} onPress={() => claim([p.heroId])} activeOpacity={0.85}>
                  <HeroCard heroId={p.heroId} width={cardW} count={p.count} foot="CLAIM" footColor="#70CF3E" />
                </TouchableOpacity>
              ))}
              {owned.map((id) => {
                const u = ownedUnits.find((o) => o.defId === id) as OwnedUnit;
                const max = u.level >= maxLevel;
                return (
                  <TouchableOpacity key={id} onPress={() => openHero(id)} activeOpacity={0.85}>
                    <HeroCard heroId={id} width={cardW} level={u.level} have={u.cards} need={max ? undefined : getUpgradeCost(u.level).cards} foot={max ? 'MAX' : undefined} footColor="#E0820F" />
                  </TouchableOpacity>
                );
              })}
              {others.map((id) => {
                const { unlockArena, unlockCoins } = getHeroUnlockRequirement(id);
                const claimed = isHeroCardClaimed(id, claimedIds);
                return (
                  <TouchableOpacity key={id} onPress={() => openHero(id)} activeOpacity={0.85}>
                    <HeroCard
                      heroId={id}
                      width={cardW}
                      locked={!claimed}
                      foot={claimed ? String(unlockCoins) : unlockArena >= 28 ? `MAD MAX ${unlockArena - 27}` : `ARENA ${unlockArena + 1}`}
                      footCoin={claimed}
                      footLabel={claimed ? 'UNLOCK' : undefined}
                      footColor={claimed ? '#2C8FC4' : '#3A4163'}
                    />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* header: black title plate off the left edge, home button off the right one (from Units: back to Units) */}
            <View style={styles.header} pointerEvents="box-none">
              <View style={styles.titlePlate}>
                <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
                  <Polygon points="0,0 100,0 91,86 0,100" fill="#FFB800" />
                  <Polygon points="0,0 98.6,0 90,79 0,93" fill="#05060C" />
                </Svg>
                <OutlineText style={styles.title} strokeWidth={s(1.6)} numberOfLines={1}>{gameMode === 'madmax' ? 'MAD MAX CARDS' : 'CASTLE CARDS'}</OutlineText>
              </View>
              <View style={styles.progress}>
                <View style={[styles.progressFill, { width: `${(owned.length / Math.max(1, heroes.length)) * 100}%` }]} />
                <OutlineText style={styles.progressText} strokeWidth={s(1)}>{`${owned.length}/${heroes.length}`}</OutlineText>
              </View>
              <View style={styles.headerMid}>
                {waiting.length > 1 ? (
                  <TouchableOpacity style={styles.claimAll} onPress={() => claim(waiting)} activeOpacity={0.85}>
                    <LinearGradient colors={['#BDF56C', '#76D944']} style={styles.claimAllFill}>
                      <OutlineText style={styles.claimAllText} strokeWidth={s(1)}>{`CLAIM ALL (${waiting.length})`}</OutlineText>
                    </LinearGradient>
                  </TouchableOpacity>
                ) : waiting.length === 0 && !onPickHero ? (
                  <GameText style={styles.hint} numberOfLines={2}>Win battles and gain trophies to get new cards!</GameText>
                ) : null}
              </View>
              <TouchableOpacity style={styles.close} sound="back" onPress={close} activeOpacity={0.85} hitSlop={10} accessibilityRole="button" accessibilityLabel={onPickHero ? 'Back to units' : 'Return to home'}>
                <LinearGradient colors={['#384152', '#1C212C']} style={styles.closeFill}>
                  <ResIcon name={onPickHero ? 'back' : 'home'} size={s(24)} style={{ transform: [{ skewX: '10deg' }] }} />
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </Animated.View>
  );
};

const RAW_STYLES = {
  // Android draws raised views (elevation) over zIndex: this keeps the page's HUD under the album
  overScreen: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 8000, elevation: 8000 },
  backdrop: { flex: 1, backgroundColor: 'rgba(3,8,22,0.8)', alignItems: 'center', justifyContent: 'center' },
  page: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  slash: { position: 'absolute', top: -80, bottom: -80, width: 110, backgroundColor: 'rgba(255,255,255,0.035)', transform: [{ rotate: '20deg' }] },
  header: { position: 'absolute', top: 0, left: 0, right: 0, height: HEADER_H, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  titlePlate: { height: 52, paddingLeft: 30, paddingRight: 44, justifyContent: 'center' },
  title: { color: '#FFC21A', fontSize: 23, letterSpacing: 0.8, marginTop: -4, transform: [{ rotate: '-1.5deg' }] },
  progress: {
    width: 110, height: 22, marginTop: 12, borderRadius: 4, backgroundColor: '#090B16', borderWidth: 2, borderColor: '#3E4670',
    overflow: 'hidden', alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-8deg' }],
  },
  progressFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#8ADF45', borderBottomWidth: 3, borderBottomColor: '#69BE33' },
  progressText: { color: '#FFFFFF', fontSize: 12 },
  headerMid: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  hint: { color: '#AEB7DA', fontSize: 11, textAlign: 'center' },
  // runs off the right edge
  close: {
    width: 86, height: 40, marginTop: 8, marginRight: -18, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    borderTopWidth: 1.5, borderLeftWidth: 1.5, borderBottomWidth: 2,
    borderTopColor: '#6E7B91', borderLeftColor: '#4A5468', borderBottomColor: '#090C12',
    overflow: 'hidden', transform: [{ skewX: '-10deg' }],
  },
  closeFill: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingRight: 14 },
  // starts a little higher than the cards: an axe or a hat rises over its card and must not be cut
  scroll: { flex: 1, alignSelf: 'center', marginTop: HEADER_H - 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: 12, paddingTop: 12, paddingBottom: 14 },
  claimAll: {
    borderRadius: 7, borderWidth: 2, borderColor: '#256B0B', overflow: 'hidden', transform: [{ skewX: '-6deg' }],
  },
  claimAllFill: { paddingHorizontal: 18, paddingVertical: 6, borderBottomWidth: 2, borderBottomColor: '#4FAE2A' },
  claimAllText: { color: '#FFFFFF', fontSize: 14, transform: [{ skewX: '6deg' }] },
  reveal: { alignItems: 'center', gap: 12, maxWidth: '100%' },
  revealTitle: { color: '#FFC21A', fontSize: 24, letterSpacing: 0.8 },
  revealScroll: { flexGrow: 0, maxWidth: '100%' },
  revealRow: { gap: 18, paddingHorizontal: 16, paddingVertical: 10, alignItems: 'flex-start' },
  revealItem: { alignItems: 'center', gap: 8 },
  revealSub: { color: '#FFFFFF', fontSize: 13 },
  btnRow: { flexDirection: 'row', gap: 12 },
  btn: {
    borderRadius: 8, borderWidth: 2, borderBottomWidth: 4, borderColor: '#E4FFD0',
    overflow: 'hidden', transform: [{ skewX: '-6deg' }],
  },
  btnFill: { paddingHorizontal: 26, paddingVertical: 8, alignItems: 'center', borderBottomWidth: 3, borderBottomColor: '#0E3F96' },
  btnText: { color: '#FFFFFF', fontSize: 14 },
} as const;
