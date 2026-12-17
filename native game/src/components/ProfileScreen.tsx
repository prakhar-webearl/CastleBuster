import React, { useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { OwnedUnit } from '../features/units/unitsRules';
import { AmmoType } from '../types/game';
import { AppText as Text, GAME_FONT, GameText } from './GameText';

const PencilSvg = () => (
  <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
    <Path d="M4 20h4l10-10-4-4L4 16v4z" fill="#FACC15" stroke="#2A677E" strokeWidth={1.6} />
  </Svg>
);
const HomeSvg = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Path d="M3 10.5L12 3l9 7.5V20h-6v-5H9v5H3v-9.5z" fill="#F8FAFC" stroke="#2A677E" strokeWidth={1.4} />
  </Svg>
);
const CopySvg = () => (
  <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
    <Rect x={8} y={8} width={12} height={12} rx={2} fill="#38BDF8" stroke="#2A677E" strokeWidth={1.5} />
    <Path d="M4 16V4h12" stroke="#94A3B8" strokeWidth={2} strokeLinecap="round" />
  </Svg>
);
const TrophySvg = ({ size = 14 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M7 4h10v6a5 5 0 0 1-10 0V4z" fill="#FACC15" stroke="#78350F" strokeWidth={1.5} />
    <Path d="M12 15v4M8 19h8" stroke="#FACC15" strokeWidth={2} strokeLinecap="round" />
  </Svg>
);
const SwordSvg = () => (
  <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
    <Path d="M4 20l5-5m0 0L19 5l-2-2-10 10m2 2l2 2" stroke="#38BDF8" strokeWidth={2} strokeLinecap="round" />
  </Svg>
);
const CrownSvg = () => (
  <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
    <Path d="M3 18h18l-2-10-4.5 4L12 6l-2.5 6L5 8l-2 10z" fill="#FACC15" stroke="#78350F" strokeWidth={1.4} />
  </Svg>
);
const ShieldSvg = () => (
  <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
    <Path d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-3z" fill="#A855F7" stroke="#2A677E" strokeWidth={1.5} />
  </Svg>
);

const AVATAR_CHOICES: { id: AmmoType; name: string; src: any }[] = [
  { id: 'iron_ball', name: 'Iron Cannoneer', src: require('../../assets/heroes/castle/crew_iron_ball.webp') },
  { id: 'goblin_bomber', name: 'Goblin Bomber', src: require('../../assets/heroes/castle/crew_goblin_bomber.webp') },
  { id: 'archer', name: 'Archer', src: require('../../assets/heroes/castle/crew_archer.webp') },
  { id: 'wizard', name: 'Wizard', src: require('../../assets/heroes/castle/crew_wizard.webp') },
  { id: 'frost_golem', name: 'Frost Golem', src: require('../../assets/heroes/castle/crew_frost_golem.webp') },
  { id: 'pyro_drake', name: 'Pyro Drake', src: require('../../assets/heroes/castle/crew_pyro_drake.webp') },
  { id: 'venomfin_reaver', name: 'Venomfin Reaver', src: require('../../assets/heroes/castle/crew_venomfin_reaver.webp') },
  { id: 'kraken_corsair', name: 'Kraken Corsair', src: require('../../assets/heroes/castle/crew_kraken_corsair.webp') },
  { id: 'lurefin_siren', name: 'Lurefin Siren', src: require('../../assets/heroes/castle/crew_lurefin_siren.webp') },
];

const BANNER_COLORS = [
  { id: 'blue', colors: ['#155E75', '#0E7490'] as const, border: '#38BDF8' },
  { id: 'green', colors: ['#15803D', '#166534'] as const, border: '#4ADE80' },
  { id: 'purple', colors: ['#7E22CE', '#581C87'] as const, border: '#C084FC' },
  { id: 'gold', colors: ['#CA8A04', '#A16207'] as const, border: '#FACC15' },
];

const EMOTE_POOL = ['😈', '😂', '💀', '😭', '😡', '🔥', '😎', '👑', '💥', '🛡️', '⚔️', '🎉'];

interface ProfileScreenProps {
  playerName?: string;
  trophies: number;
  ownedUnits: OwnedUnit[];
  equippedIds: (AmmoType | null)[];
  recentResults: ('win' | 'loss')[];
  onBack: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  playerName: initialName = 'Commander',
  trophies,
  ownedUnits,
  equippedIds,
  recentResults,
  onBack,
}) => {
  const [subView, setSubView] = useState<'main' | 'customize' | 'emotes'>('main');
  const [customTab, setCustomTab] = useState<'avatars' | 'banners' | 'badges'>('avatars');
  const [name, setName] = useState(initialName);
  const [editingName, setEditingName] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState<AmmoType>('iron_ball');
  const [selectedBanner, setSelectedBanner] = useState('blue');
  const [equippedEmotes, setEquippedEmotes] = useState<string[]>(['😈', '😂', '💀', '😭', '😡']);
  const [copied, setCopied] = useState(false);

  const wins = recentResults.filter((r) => r === 'win').length;
  const losses = recentResults.filter((r) => r === 'loss').length;
  const totalBattles = recentResults.length;
  const winRate = totalBattles > 0 ? Math.round((wins / totalBattles) * 100) : 100;

  const bannerDef = BANNER_COLORS.find((b) => b.id === selectedBanner) ?? BANNER_COLORS[0];
  const avatarDef = AVATAR_CHOICES.find((a) => a.id === selectedAvatar) ?? AVATAR_CHOICES[0];

  const renderBannerCard = (showEdit: boolean) => (
    <LinearGradient
      colors={bannerDef.colors}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.bannerCard, { borderColor: bannerDef.border }]}
    >
      {showEdit && (
        <TouchableOpacity style={styles.editCornerBtn} onPress={() => setSubView('customize')}>
          <PencilSvg />
        </TouchableOpacity>
      )}
      <View style={styles.bannerAvatarBox}>
        <Image source={avatarDef.src} style={styles.bannerAvatarImg} resizeMode="contain" />
      </View>
      <View style={{ flex: 1 }}>
        <GameText style={styles.bannerName}>{name}</GameText>
        <View style={styles.bannerMetaRow}>
          <Text style={styles.bannerRank}>Vanguard</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <TrophySvg size={13} />
            <Text style={styles.bannerTrophy}>{trophies}</Text>
          </View>
        </View>
      </View>
    </LinearGradient>
  );

  if (subView === 'customize') {
    return (
      <LinearGradient colors={['#11183D', '#0B112B']} style={styles.root}>
        <View style={styles.subHeader}>
          <GameText style={styles.subHeaderTitle}>CUSTOMIZE PROFILE</GameText>
          <TouchableOpacity style={styles.backIconBtn} onPress={() => setSubView('main')}>
            <Text style={styles.backIconTxt}>↩</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.subBody}>
          <View style={styles.subLeft}>
            <GameText style={styles.secLabel}>PREVIEW</GameText>
            {renderBannerCard(false)}

            {editingName ? (
              <View style={styles.nameEditRow}>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  style={[styles.nameInput, { fontFamily: GAME_FONT, fontWeight: undefined }]}
                  maxLength={16}
                  autoFocus
                />
                <TouchableOpacity style={styles.nameSaveBtn} onPress={() => setEditingName(false)}>
                  <GameText style={styles.nameSaveTxt}>SAVE</GameText>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.changeNameBtn} onPress={() => setEditingName(true)}>
                <GameText style={styles.changeNameTxt}>Change Name</GameText>
              </TouchableOpacity>
            )}

            <View style={styles.unlockBox}>
              <GameText style={styles.secLabel}>UNLOCK CONDITION:</GameText>
              <Text style={styles.unlockHint}>Play IronFort</Text>
            </View>
          </View>

          <View style={styles.subRight}>
            <View style={styles.tabRow}>
              {(['avatars', 'banners', 'badges'] as const).map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.tabBtn, customTab === t && styles.tabBtnActive]}
                  onPress={() => setCustomTab(t)}
                >
                  <GameText style={styles.tabTxt}>{t.toUpperCase()}</GameText>
                </TouchableOpacity>
              ))}
            </View>

            <ScrollView contentContainerStyle={styles.gridWrap}>
              {customTab === 'avatars' &&
                AVATAR_CHOICES.map((av) => (
                  <TouchableOpacity
                    key={av.id}
                    style={[styles.avItem, selectedAvatar === av.id && styles.avItemActive]}
                    onPress={() => setSelectedAvatar(av.id)}
                  >
                    <Image source={av.src} style={styles.avImg} resizeMode="contain" />
                  </TouchableOpacity>
                ))}

              {customTab === 'banners' &&
                BANNER_COLORS.map((b) => (
                  <TouchableOpacity
                    key={b.id}
                    style={[styles.bannerPick, selectedBanner === b.id && styles.avItemActive]}
                    onPress={() => setSelectedBanner(b.id)}
                  >
                    <LinearGradient colors={b.colors} style={styles.bannerPickFill} />
                  </TouchableOpacity>
                ))}

              {customTab === 'badges' &&
                ['🏆 1', '⚔️ 10', '🏰 100', '👑 1000'].map((bd) => (
                  <View key={bd} style={styles.badgeItem}>
                    <GameText style={styles.badgeTxt}>{bd}</GameText>
                  </View>
                ))}
            </ScrollView>
          </View>
        </View>
      </LinearGradient>
    );
  }

  if (subView === 'emotes') {
    return (
      <LinearGradient colors={['#11183D', '#0B112B']} style={styles.root}>
        <View style={styles.subHeader}>
          <GameText style={styles.subHeaderTitle}>SELECT EMOTES</GameText>
          <TouchableOpacity style={styles.backIconBtn} onPress={() => setSubView('main')}>
            <Text style={styles.backIconTxt}>↩</Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.emoteSub}>Select Emotes to use in Battle</Text>
        <View style={styles.emoteEquippedRow}>
          {equippedEmotes.map((em, idx) => (
            <View key={idx} style={styles.emoteSlot}>
              <Text style={styles.emoteEmoji}>{em}</Text>
            </View>
          ))}
        </View>
        <View style={styles.emotePoolBox}>
          <GameText style={styles.emotePoolTitle}>Available Emotes</GameText>
          <View style={styles.emotePoolGrid}>
            {EMOTE_POOL.map((em) => (
              <TouchableOpacity
                key={em}
                style={styles.emoteSlot}
                onPress={() =>
                  setEquippedEmotes((prev) => [em, ...prev.slice(0, 4)])
                }
              >
                <Text style={styles.emoteEmoji}>{em}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </LinearGradient>
    );
  }

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#131A42', '#0D1333']} style={styles.leftCol}>
        <GameText style={styles.secLabel}>PROFILE</GameText>
        {renderBannerCard(true)}

        <View style={styles.emotesCard}>
          <TouchableOpacity style={styles.editCornerBtn} onPress={() => setSubView('emotes')}>
            <PencilSvg />
          </TouchableOpacity>
          <View style={styles.emotesRow}>
            {equippedEmotes.map((em, i) => (
              <View key={i} style={styles.emoteMini}>
                <Text style={{ fontSize: 20 }}>{em}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.accountWrap}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <GameText style={styles.secLabel}>ACCOUNT</GameText>
            <GameText style={styles.linkedTxt}>LINKED!</GameText>
          </View>
          <TouchableOpacity
            style={styles.idBox}
            onPress={() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            <Text style={styles.idLabel}>ID</Text>
            <Text style={styles.idVal} numberOfLines={1}>
              {copied ? 'Copied!' : '01a2359d-5993-73a6-b3b4-f1c35c30d7d9'}
            </Text>
            <CopySvg />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <LinearGradient colors={['#094BD3', '#0637A4']} style={styles.rightCol}>
        <TouchableOpacity style={styles.homeBtn} onPress={onBack}>
          <HomeSvg />
        </TouchableOpacity>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.rightScroll}>
          <View style={styles.sectionBox}>
            <GameText style={styles.rightSecTitle}>EQUIPPED UNITS</GameText>
            <View style={styles.eqUnitsRow}>
              {equippedIds
                .filter((id): id is AmmoType => !!id)
                .map((id, idx) => {
                  const u = ownedUnits.find((o) => o.defId === id);
                  const av = AVATAR_CHOICES.find((a) => a.id === id);
                  return (
                    <View key={`${id}_${idx}`} style={styles.eqUnitCard}>
                      <GameText style={styles.eqUnitLvl}>LVL {u?.level ?? 1}</GameText>
                      {av ? (
                        <Image source={av.src} style={styles.eqUnitImg} resizeMode="contain" />
                      ) : (
                        <Text style={{ fontSize: 24 }}>🛡️</Text>
                      )}
                    </View>
                  );
                })}
            </View>
          </View>

          <View style={styles.sectionBox}>
            <GameText style={styles.rightSecTitle}>BATTLE RECORD</GameText>
            <View style={styles.recordRow}>
              <View style={styles.recIconLabel}><SwordSvg /><Text style={styles.recLabel}>TOTAL BATTLES</Text></View>
              <GameText style={styles.recVal}>{totalBattles}</GameText>
            </View>
            <View style={styles.recordSplit}>
              <View style={[styles.recordRow, { flex: 1 }]}>
                <View style={styles.recIconLabel}><CrownSvg /><Text style={styles.recLabel}>WINS</Text></View>
                <GameText style={styles.recVal}>{wins}</GameText>
              </View>
              <View style={[styles.recordRow, { flex: 1 }]}>
                <View style={styles.recIconLabel}><ShieldSvg /><Text style={styles.recLabel}>LOSSES</Text></View>
                <GameText style={styles.recVal}>{losses}</GameText>
              </View>
            </View>
            <View style={styles.recordRow}>
              <View style={styles.recIconLabel}><ShieldSvg /><Text style={styles.recLabel}>WIN RATE</Text></View>
              <GameText style={styles.recVal}>{winRate}%</GameText>
            </View>
            <View style={styles.recordRow}>
              <View style={styles.recIconLabel}><TrophySvg /><Text style={styles.recLabel}>HIGHEST TROPHIES</Text></View>
              <GameText style={styles.recVal}>{trophies}</GameText>
            </View>
          </View>

          <View style={styles.sectionBox}>
            <GameText style={styles.rightSecTitle}>TOURNAMENT</GameText>
            <View style={styles.recordRow}>
              <Text style={styles.recLabel}>#65 • INVENTOR&apos;S CHALLENGE</Text>
              <GameText style={styles.recVal}>Last 10</GameText>
            </View>
          </View>
        </ScrollView>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  leftCol: { flex: 0.44, padding: 16, justifyContent: 'space-between' },
  rightCol: { flex: 0.56, padding: 16 },
  secLabel: { color: '#FFFFFF', fontSize: 13, letterSpacing: 0.6, marginBottom: 6 },
  bannerCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10,
    borderRadius: 12, borderWidth: 2, transform: [{ skewX: '-4deg' }],
  },
  editCornerBtn: {
    position: 'absolute', top: -8, left: -8, zIndex: 10,
    backgroundColor: '#1E293B', borderRadius: 8, padding: 4, borderWidth: 1, borderColor: '#475569',
  },
  editCornerTxt: { fontSize: 12 },
  bannerAvatarBox: {
    width: 52, height: 52, borderRadius: 10, backgroundColor: '#0F172A',
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
  },
  bannerAvatarImg: { width: 46, height: 46 },
  bannerName: { color: '#FFFFFF', fontSize: 16 },
  bannerMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  bannerRank: { color: '#E2E8F0', fontSize: 11, fontWeight: '700' },
  bannerTrophy: { color: '#FACC15', fontSize: 12, fontWeight: '800' },
  emotesCard: {
    backgroundColor: 'rgba(15, 23, 42, 0.7)', borderRadius: 12, padding: 12,
    borderWidth: 1.5, borderColor: 'rgba(148, 163, 184, 0.25)',
  },
  emotesRow: { flexDirection: 'row', justifyContent: 'space-around', flexWrap: 'wrap', gap: 8 },
  emoteMini: {
    width: 42, height: 38, borderRadius: 8, backgroundColor: '#F8FAFC',
    justifyContent: 'center', alignItems: 'center',
  },
  accountWrap: { gap: 4 },
  linkedTxt: { color: '#4ADE80', fontSize: 11 },
  idBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#0B1120', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8,
  },
  idLabel: { color: '#94A3B8', fontSize: 11, fontWeight: '800' },
  idVal: { flex: 1, color: '#E2E8F0', fontSize: 11, fontWeight: '700' },
  copyIcon: { fontSize: 14 },
  homeBtn: {
    position: 'absolute', top: 12, right: 14, zIndex: 20,
    width: 44, height: 36, borderRadius: 8, backgroundColor: '#1E293B',
    borderWidth: 1.5, borderColor: '#475569', justifyContent: 'center', alignItems: 'center',
    transform: [{ skewX: '-6deg' }],
  },
  homeIcon: { fontSize: 18 },
  rightScroll: { paddingTop: 28, gap: 14, paddingBottom: 20 },
  sectionBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.35)', borderRadius: 12, padding: 12, gap: 8,
  },
  rightSecTitle: { color: '#FFFFFF', fontSize: 14, textAlign: 'center', letterSpacing: 0.6 },
  eqUnitsRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 10 },
  eqUnitCard: {
    width: 58, height: 70, borderRadius: 8, backgroundColor: '#1E293B',
    borderWidth: 2, borderColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center',
    transform: [{ skewX: '-6deg' }],
  },
  eqUnitLvl: { color: '#4ADE80', fontSize: 9, position: 'absolute', top: 2, right: 4 },
  eqUnitImg: { width: 42, height: 46, marginTop: 8 },
  recordRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.65)', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
    transform: [{ skewX: '-6deg' }],
  },
  recIconLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  recordSplit: { flexDirection: 'row', gap: 8 },
  recLabel: { color: '#CBD5E1', fontSize: 11, fontWeight: '800' },
  recVal: { color: '#FFFFFF', fontSize: 14 },
  subHeader: {
    position: 'absolute', top: 12, left: 16, right: 16, zIndex: 10,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  subHeaderTitle: { color: '#FFFFFF', fontSize: 20, letterSpacing: 0.8 },
  backIconBtn: {
    width: 46, height: 36, borderRadius: 8, backgroundColor: '#334155',
    justifyContent: 'center', alignItems: 'center', transform: [{ skewX: '-6deg' }],
  },
  backIconTxt: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  subBody: { flex: 1, flexDirection: 'row', paddingTop: 58, paddingHorizontal: 18, gap: 18 },
  subLeft: { flex: 0.38, gap: 12 },
  subRight: { flex: 0.62, gap: 10 },
  changeNameBtn: {
    alignSelf: 'flex-start', backgroundColor: '#334155', borderRadius: 8,
    paddingHorizontal: 14, paddingVertical: 8, transform: [{ skewX: '-6deg' }],
  },
  changeNameTxt: { color: '#FFFFFF', fontSize: 12 },
  nameEditRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  nameInput: {
    flex: 1, backgroundColor: '#0F172A', color: '#FFFFFF', borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: '#38BDF8',
  },
  nameSaveBtn: { backgroundColor: '#22C55E', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  nameSaveTxt: { color: '#FFFFFF', fontSize: 11 },
  unlockBox: {
    backgroundColor: 'rgba(15, 23, 42, 0.55)', borderRadius: 10, padding: 12, gap: 4,
  },
  unlockHint: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },
  tabRow: { flexDirection: 'row', gap: 10 },
  tabBtn: {
    flex: 1, backgroundColor: '#1E293B', borderRadius: 8, paddingVertical: 8,
    alignItems: 'center', transform: [{ skewX: '-6deg' }],
  },
  tabBtnActive: { backgroundColor: '#0284C7' },
  tabTxt: { color: '#FFFFFF', fontSize: 12 },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingBottom: 20 },
  avItem: {
    width: 68, height: 68, borderRadius: 10, backgroundColor: '#1E293B',
    borderWidth: 2, borderColor: '#334155', justifyContent: 'center', alignItems: 'center',
  },
  avItemActive: { borderColor: '#22C55E' },
  avImg: { width: 54, height: 54 },
  bannerPick: { width: '47%', height: 54, borderRadius: 10, borderWidth: 2, borderColor: '#334155', overflow: 'hidden' },
  bannerPickFill: { flex: 1 },
  badgeItem: {
    width: 72, height: 72, borderRadius: 10, backgroundColor: '#1E293B',
    justifyContent: 'center', alignItems: 'center',
  },
  badgeTxt: { color: '#CBD5E1', fontSize: 13 },
  emoteSub: { position: 'absolute', top: 52, alignSelf: 'center', color: '#CBD5E1', fontSize: 13, fontWeight: '700' },
  emoteEquippedRow: {
    position: 'absolute', top: 84, alignSelf: 'center', flexDirection: 'row', gap: 12,
  },
  emoteSlot: {
    width: 54, height: 48, borderRadius: 10, backgroundColor: '#F8FAFC',
    justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#334155',
  },
  emoteEmoji: { fontSize: 24 },
  emotePoolBox: {
    position: 'absolute', top: 150, left: 40, right: 40, bottom: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.65)', borderRadius: 14, padding: 14, alignItems: 'center', gap: 10,
  },
  emotePoolTitle: { color: '#FFFFFF', fontSize: 13 },
  emotePoolGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
});
