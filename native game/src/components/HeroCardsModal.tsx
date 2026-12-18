import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { AmmoType } from '../types/game';
import { GameMode } from '../features/arenas/arenaRules';
import { GrantedCard, isHeroCardClaimed } from '../features/units/heroCards';
import { ALL_HERO_IDS, getHeroUnlockRequirement, getHeroWorld, getUpgradeCost, OwnedUnit } from '../features/units/unitsRules';
import unitsConfig from '../features/units/unitsConfig.json';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { FlatFill } from './FlatFill';
import { AppText as Text, GameText } from './GameText';
import { CardFlip, HeroCard } from './HeroCard';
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
  onOpenUnits: () => void;
  onClose: () => void;
  /** Units screen: tapping a card opens that hero there instead of going to Units. */
  onPickHero?: (heroId: AmmoType) => void;
}

/** Home screen's card album: claim the waiting cards, see every hero of this level as a card. */
export const HeroCardsModal: React.FC<Props> = ({ visible, gameMode, ownedUnits, pending, readyHeroes, claimedIds, onClaim, onOpenUnits, onClose, onPickHero }) => {
  const { s, fs, height } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [opened, setOpened] = useState<GrantedCard[] | null>(null);
  const maxLevel = unitsConfig.maxLevel ?? 5;
  const heroes = ALL_HERO_IDS.filter((id) => getHeroWorld(id) === gameMode);
  const owned = heroes.filter((id) => ownedUnits.some((u) => u.defId === id));
  const others = heroes.filter((id) => !owned.includes(id) && !readyHeroes.includes(id));
  const waiting = [...readyHeroes, ...pending.map((p) => p.heroId)];
  const cardW = s(84);

  const claim = (ids: AmmoType[]) => {
    const got = onClaim(ids);
    if (got.length > 0) setOpened(got);
  };
  const close = () => {
    setOpened(null);
    onClose();
  };
  const openHero = (id: AmmoType) => {
    close();
    if (onPickHero) onPickHero(id);
    else onOpenUnits();
  };

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={() => (opened ? setOpened(null) : close())}>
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
                        foot={c.isNew ? `🪙 ${getHeroUnlockRequirement(c.heroId).unlockCoins}` : undefined}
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
                <TouchableOpacity style={styles.btn} onPress={() => { close(); onOpenUnits(); }} activeOpacity={0.85}>
                  <LinearGradient colors={['#35B5FF', '#0D6BE8']} style={styles.btnFill}>
                    <GameText style={[styles.btnText, { transform: [{ skewX: '6deg' }] }]}>GO TO UNITS</GameText>
                  </LinearGradient>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.btn} onPress={() => setOpened(null)} activeOpacity={0.85}>
                <LinearGradient colors={['#A6F038', '#52C41A']} style={[styles.btnFill, { borderBottomColor: '#2B7D0C' }]}>
                  <GameText style={[styles.btnText, { transform: [{ skewX: '6deg' }] }]}>OK</GameText>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={[styles.panel, { maxHeight: height - s(28) }]}>
            <LinearGradient colors={['rgba(36, 46, 86, 0.92)', 'rgba(22, 28, 58, 0.94)']} style={StyleSheet.absoluteFill} pointerEvents="none" />
            <View style={styles.header}>
              <GameText style={styles.title}>{gameMode === 'madmax' ? 'MAD MAX CARDS' : 'CASTLE CARDS'}</GameText>
              <GameText style={styles.headCount}>{`${owned.length}/${heroes.length}`}</GameText>
              <TouchableOpacity style={styles.close} onPress={close} activeOpacity={0.85} accessibilityLabel="Close cards">
                <Svg width={s(16)} height={s(16)} viewBox="0 0 24 24" style={{ transform: [{ skewX: '6deg' }] }}>
                  <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#060810" strokeWidth={6.5} strokeLinecap="round" />
                  <Path d="M 5,5 L 19,19 M 19,5 L 5,19" stroke="#FFFFFF" strokeWidth={4} strokeLinecap="round" />
                </Svg>
              </TouchableOpacity>
            </View>
            <ScrollView
              showsVerticalScrollIndicator={false}
              bounces
              decelerationRate="normal"
              nestedScrollEnabled
              overScrollMode="always"
              style={{ flexShrink: 1 }}
              contentContainerStyle={styles.body}
            >
              {waiting.length > 0 ? (
                <View style={styles.newBox}>
                  <View style={styles.sectionRow}>
                    <GameText style={styles.sectionNew}>{`NEW CARDS (${waiting.length})`}</GameText>
                    {waiting.length > 1 && (
                      <TouchableOpacity style={styles.claimAll} onPress={() => claim(waiting)} activeOpacity={0.85}>
                        <LinearGradient colors={['#A6F038', '#52C41A']} style={styles.claimAllFill}>
                          <GameText style={[styles.claimAllText, { transform: [{ skewX: '6deg' }] }]}>CLAIM ALL</GameText>
                        </LinearGradient>
                      </TouchableOpacity>
                    )}
                  </View>
                  <View style={styles.grid}>
                    {readyHeroes.map((id) => (
                      <TouchableOpacity key={`new_${id}`} onPress={() => claim([id])} activeOpacity={0.85}>
                        <HeroCard heroId={id} width={cardW} ribbon="NEW" foot="CLAIM" />
                      </TouchableOpacity>
                    ))}
                    {pending.map((p) => (
                      <TouchableOpacity key={`cards_${p.heroId}`} onPress={() => claim([p.heroId])} activeOpacity={0.85}>
                        <HeroCard heroId={p.heroId} width={cardW} count={p.count} foot="CLAIM" />
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ) : onPickHero ? null : (
                <Text style={styles.empty}>No new cards. Win battles and gain trophies to get more!</Text>
              )}

              <GameText style={styles.section}>MY CARDS</GameText>
              <View style={styles.grid}>
                {owned.map((id) => {
                  const u = ownedUnits.find((o) => o.defId === id) as OwnedUnit;
                  const max = u.level >= maxLevel;
                  return (
                    <TouchableOpacity key={id} onPress={() => openHero(id)} activeOpacity={0.85}>
                      <HeroCard heroId={id} width={cardW} level={u.level} have={u.cards} need={max ? undefined : getUpgradeCost(u.level).cards} foot={max ? 'MAX' : undefined} footColor="#E0820F" />
                    </TouchableOpacity>
                  );
                })}
              </View>

              {others.length > 0 && (
                <>
                  <GameText style={styles.section}>NOT OWNED YET</GameText>
                  <View style={styles.grid}>
                    {others.map((id) => {
                      const { unlockArena, unlockCoins } = getHeroUnlockRequirement(id);
                      const claimed = isHeroCardClaimed(id, claimedIds);
                      return (
                        <TouchableOpacity key={id} onPress={() => openHero(id)} activeOpacity={0.85}>
                          <HeroCard
                            heroId={id}
                            width={cardW}
                            locked={!claimed}
                            foot={claimed ? `🪙 ${unlockCoins}` : unlockArena >= 28 ? `MAD MAX ${unlockArena - 27}` : `ARENA ${unlockArena + 1}`}
                            footColor={claimed ? '#2C8FC4' : '#3B525D'}
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        )}
      </View>
    </Modal>
  );
};

const RAW_STYLES = {
  backdrop: { flex: 1, backgroundColor: 'rgba(6,10,24,0.55)', alignItems: 'center', justifyContent: 'center', padding: 14 },
  panel: {
    width: '96%', maxWidth: 680, borderRadius: 12, borderWidth: 2.5, borderBottomWidth: 4,
    borderColor: '#080B14', overflow: 'hidden',
  },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8,
    backgroundColor: 'rgba(10, 14, 30, 0.85)', borderBottomWidth: 2, borderBottomColor: '#080B14',
  },
  title: { color: '#FFC21A', fontSize: 17, letterSpacing: 0.6 },
  headCount: { color: '#D6E8EF', fontSize: 13, flex: 1 },
  close: {
    width: 34, height: 34, borderRadius: 8, backgroundColor: '#252B3D',
    borderWidth: 2, borderBottomWidth: 3.5, borderColor: '#060810', borderTopColor: '#4A5678',
    transform: [{ skewX: '-6deg' }], alignItems: 'center', justifyContent: 'center',
  },
  closeText: { color: '#FFFFFF', fontSize: 14 },
  body: { padding: 14, gap: 10 },
  newBox: { backgroundColor: 'rgba(18, 48, 46, 0.78)', borderRadius: 10, borderWidth: 2, borderColor: '#080B14', padding: 10, gap: 10 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 28 },
  sectionNew: { color: '#FFFFFF', fontSize: 14 },
  section: { color: '#FFC21A', fontSize: 13, marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 4 },
  claimAll: {
    borderRadius: 8, borderWidth: 2, borderBottomWidth: 3.5, borderColor: '#080B14',
    overflow: 'hidden', transform: [{ skewX: '-6deg' }],
  },
  claimAllFill: { paddingHorizontal: 14, paddingVertical: 5, borderBottomWidth: 2.5, borderBottomColor: '#2B7D0C' },
  claimAllText: { color: '#FFFFFF', fontSize: 12 },
  empty: { color: '#D6E8EF', fontSize: 11.5 },
  reveal: { alignItems: 'center', gap: 12, maxWidth: '100%' },
  revealTitle: { color: '#FFC21A', fontSize: 24, letterSpacing: 0.8 },
  revealScroll: { flexGrow: 0, maxWidth: '100%' },
  revealRow: { gap: 18, paddingHorizontal: 16, paddingVertical: 10, alignItems: 'flex-start' },
  revealItem: { alignItems: 'center', gap: 8 },
  revealSub: { color: '#FFFFFF', fontSize: 13 },
  btnRow: { flexDirection: 'row', gap: 12 },
  btn: {
    borderRadius: 8, borderWidth: 2, borderBottomWidth: 4, borderColor: '#080B14',
    overflow: 'hidden', transform: [{ skewX: '-6deg' }],
  },
  btnFill: { paddingHorizontal: 26, paddingVertical: 8, alignItems: 'center', borderBottomWidth: 3, borderBottomColor: '#0E3F96' },
  btnText: { color: '#FFFFFF', fontSize: 14 },
} as const;
