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
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { OwnedUnit } from '../features/units/unitsRules';
import { AmmoType } from '../types/game';
import { AppText as Text, GAME_FONT, GameText, HudStrokeText as OutlineText } from './GameText';
import { ResIcon } from './MenuIcons';

const PencilSvg = () => (
  <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
    <Path d="M4 20h4l10-10-4-4L4 16v4z" fill="#1E293B" stroke="#080B14" strokeWidth={1.6} />
  </Svg>
);
const IdCardSvg = ({ size = 24 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={3} y={4} width={18} height={16} rx={3} fill="#DC2626" stroke="#080B14" strokeWidth={1.6} />
    <Circle cx={9} cy={11} r={2.2} fill="#FCA5A5" />
    <Path d="M6.5 16c0-1.4 1.1-2.2 2.5-2.2s2.5.8 2.5 2.2" stroke="#FCA5A5" strokeWidth={1.6} strokeLinecap="round" />
    <Path d="M14 10h4M14 13.5h4" stroke="#FECACA" strokeWidth={1.6} strokeLinecap="round" />
  </Svg>
);
const CalendarSvg = ({ size = 26 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={3} y={5} width={18} height={16} rx={3} fill="#F8FAFC" stroke="#080B14" strokeWidth={1.6} />
    <Path d="M3 9h18V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2z" fill="#EF4444" stroke="#080B14" strokeWidth={1.4} />
    <Path d="M8 3v3M16 3v3" stroke="#CBD5E1" strokeWidth={2} strokeLinecap="round" />
    <Rect x={7} y={12} width={3} height={3} rx={0.5} fill="#93C5FD" />
    <Rect x={12} y={12} width={3} height={3} rx={0.5} fill="#CBD5E1" />
    <Rect x={7} y={16} width={3} height={2.5} rx={0.5} fill="#CBD5E1" />
  </Svg>
);
const SkullEmblemSvg = ({ size = 28 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={9} fill="#4ADE80" stroke="#14532D" strokeWidth={1.5} />
    <Circle cx={12} cy={11} r={5} fill="#FEF3C7" stroke="#080B14" strokeWidth={1.2} />
    <Circle cx={10.3} cy={10.5} r={1.1} fill="#080B14" />
    <Circle cx={13.7} cy={10.5} r={1.1} fill="#080B14" />
    <Path d="M10 15h4" stroke="#080B14" strokeWidth={1.4} strokeLinecap="round" />
  </Svg>
);
const CopySvg = () => (
  <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
    <Rect x={8} y={8} width={12} height={12} rx={2} fill="#FFFFFF" stroke="#080B14" strokeWidth={1.5} />
    <Path d="M4 16V4h12" stroke="#CBD5E1" strokeWidth={2} strokeLinecap="round" />
  </Svg>
);
const TrophySvg = ({ size = 14 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M7 4h10v6a5 5 0 0 1-10 0V4z" fill="#FACC15" stroke="#78350F" strokeWidth={1.5} />
    <Path d="M12 15v4M8 19h8" stroke="#FACC15" strokeWidth={2} strokeLinecap="round" />
  </Svg>
);
const CrownSvg = ({ size = 24 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3 18h18l-2-10-4.5 4L12 6l-2.5 6L5 8l-2 10z" fill="#FACC15" stroke="#78350F" strokeWidth={1.6} />
  </Svg>
);
const LossSvg = ({ size = 26 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={4} y={6} width={16} height={14} rx={2} fill="#6B7280" stroke="#080B14" strokeWidth={1.6} />
    <Path d="M4 8h3V5h3v3h4V5h3v3h3" fill="#9CA3AF" stroke="#080B14" strokeWidth={1.2} />
    <Circle cx={12} cy={13} r={4} fill="#F1F5F9" stroke="#080B14" strokeWidth={1.2} />
    <Circle cx={10.5} cy={12.5} r={1} fill="#080B14" />
    <Circle cx={13.5} cy={12.5} r={1} fill="#080B14" />
  </Svg>
);
const ShieldSvg = ({ size = 24 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M12 3l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-3z" fill="#A855F7" stroke="#080B14" strokeWidth={1.6} />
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
  { id: 'blue', colors: ['#175073', '#0D314B'] as const, border: '#3B82AA' },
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
      end={{ x: 0, y: 1 }}
      style={styles.bannerCard}
    >
      <View style={[styles.bannerInnerBevel, { borderColor: bannerDef.border }]} pointerEvents="none" />
      <View style={styles.bannerWatermark} pointerEvents="none">
        <Svg width={18} height={18} viewBox="0 0 24 24" style={{ opacity: 0.55 }}>
          <Polygon points="12,2 15.5,9 15.5,16 18,19 14,18 12,21 10,18 6,19 8.5,16 8.5,9" fill="#092136" transform="rotate(38 12 12)" />
        </Svg>
        <Svg width={18} height={18} viewBox="0 0 24 24" style={{ opacity: 0.55 }}>
          <Polygon points="12,2 15.5,9 15.5,16 18,19 14,18 12,21 10,18 6,19 8.5,16 8.5,9" fill="#092136" transform="rotate(38 12 12)" />
        </Svg>
      </View>
      {showEdit && (
        <TouchableOpacity style={styles.editCornerBtn} onPress={() => setSubView('customize')}>
          <PencilSvg />
        </TouchableOpacity>
      )}
      <View style={styles.bannerAvatarBox}>
        <Image source={avatarDef.src} style={styles.bannerAvatarImg} resizeMode="contain" />
      </View>
      <View style={{ flex: 1, transform: [{ skewX: '6deg' }] }}>
        <OutlineText style={styles.bannerName} strokeWidth={1.5}>{name}</OutlineText>
        <View style={styles.bannerMetaRow}>
          <View style={styles.bannerGemRow}>
            <View style={styles.bannerGem} />
            <OutlineText style={styles.bannerRank} strokeWidth={1}>{`Vanguard`}</OutlineText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <TrophySvg size={13} />
            <OutlineText style={styles.bannerTrophy} strokeWidth={1.1}>{trophies}</OutlineText>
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
      {/* Diagonal split background: deep royal-navy left, vibrant royal-blue right */}
      <LinearGradient colors={['#242D59', '#161C3B']} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 1000 1000" preserveAspectRatio="none" pointerEvents="none">
        <Defs>
          <SvgGrad id="profR" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0066EA" />
            <Stop offset="1" stopColor="#0044B8" />
          </SvgGrad>
        </Defs>
        <Polygon points="480,0 1000,0 1000,1000 430,1000" fill="url(#profR)" />
        <Polygon points="477,0 482,0 432,1000 427,1000" fill="#060812" />
      </Svg>
      <View style={styles.bgChecker} pointerEvents="none">
        {Array.from({ length: 48 }).map((_, i) => (
          <View key={i} style={[styles.bgCheckCell, (Math.floor(i / 8) + i) % 2 === 0 && styles.bgCheckOn]} />
        ))}
      </View>

      <View style={styles.leftCol}>
        <OutlineText style={styles.secLabel} strokeWidth={1.6}>PROFILE</OutlineText>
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
            <OutlineText style={styles.secLabel} strokeWidth={1.5}>ACCOUNT</OutlineText>
            <OutlineText style={styles.linkedTxt} strokeWidth={1.2}>LINKED!</OutlineText>
          </View>
          <TouchableOpacity
            style={styles.idBox}
            onPress={() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            <View style={{ marginLeft: -18, transform: [{ skewX: '4deg' }] }}>
              <IdCardSvg size={26} />
            </View>
            <View style={{ flex: 1, transform: [{ skewX: '4deg' }] }}>
              <OutlineText style={styles.idLabel} strokeWidth={1}>ID</OutlineText>
              <Text style={styles.idVal} numberOfLines={1}>
                {copied ? 'Copied!' : '01a2359d-5993-73a6-b3b4-f1c35c30d7d9'}
              </Text>
            </View>
            <View style={{ transform: [{ skewX: '4deg' }] }}><CopySvg /></View>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.rightCol}>
        <TouchableOpacity style={styles.homeBtn} onPress={onBack} activeOpacity={0.85}>
          <LinearGradient colors={['#384152', '#1C212C']} style={styles.homeBtnGrad}>
            <ResIcon name="home" size={24} style={{ transform: [{ skewX: '10deg' }] }} />
          </LinearGradient>
        </TouchableOpacity>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.rightScroll}>
          <View style={styles.sectionBox}>
            <OutlineText style={styles.recordTitle} strokeWidth={1.6}>EQUIPPED UNITS</OutlineText>
            <View style={styles.eqUnitsRow}>
              {equippedIds
                .filter((id): id is AmmoType => !!id)
                .map((id, idx) => {
                  const u = ownedUnits.find((o) => o.defId === id);
                  const av = AVATAR_CHOICES.find((a) => a.id === id);
                  return (
                    <View key={`${id}_${idx}`} style={styles.eqUnitCard}>
                      <LinearGradient colors={['#78E23C', '#349C22']} style={styles.eqUnitFace}>
                        {av ? (
                          <Image source={av.src} style={styles.eqUnitImg} resizeMode="contain" />
                        ) : (
                          <Text style={{ fontSize: 24 }}>🛡️</Text>
                        )}
                        <View style={styles.eqUnitLvlWrap}>
                          <OutlineText style={styles.eqUnitLvlTag} strokeWidth={1.1}>LVL</OutlineText>
                          <OutlineText style={styles.eqUnitLvl} strokeWidth={1.4}>{u?.level ?? 1}</OutlineText>
                        </View>
                      </LinearGradient>
                    </View>
                  );
                })}
            </View>
          </View>

          <View style={styles.recordSection}>
            <OutlineText style={styles.recordTitle} strokeWidth={1.6}>BATTLE RECORD</OutlineText>
            <View style={styles.recordRow}>
              <View style={styles.recIconWrap}><ResIcon name="swords" size={28} /></View>
              <View style={styles.recBody}>
                <OutlineText style={styles.recLabel} strokeWidth={1.2}>TOTAL BATTLES</OutlineText>
                <OutlineText style={styles.recVal} strokeWidth={1.4}>{totalBattles}</OutlineText>
              </View>
            </View>
            <View style={styles.recordSplit}>
              <View style={[styles.recordRow, { flex: 1 }]}>
                <View style={styles.recIconWrap}><CrownSvg size={28} /></View>
                <View style={styles.recBody}>
                  <OutlineText style={styles.recLabel} strokeWidth={1.2}>WINS</OutlineText>
                  <OutlineText style={styles.recVal} strokeWidth={1.4}>{wins}</OutlineText>
                </View>
              </View>
              <View style={[styles.recordRow, { flex: 1 }]}>
                <View style={styles.recIconWrap}><LossSvg size={28} /></View>
                <View style={styles.recBody}>
                  <OutlineText style={styles.recLabel} strokeWidth={1.2}>LOSSES</OutlineText>
                  <OutlineText style={styles.recVal} strokeWidth={1.4}>{losses}</OutlineText>
                </View>
              </View>
            </View>
            <View style={styles.recordRow}>
              <View style={styles.recIconWrap}><ShieldSvg size={28} /></View>
              <View style={styles.recBody}>
                <OutlineText style={styles.recLabel} strokeWidth={1.2}>WIN RATE</OutlineText>
                <OutlineText style={styles.recVal} strokeWidth={1.4}>{winRate}%</OutlineText>
              </View>
            </View>
            <View style={styles.recordRow}>
              <View style={styles.recIconWrap}><TrophySvg size={28} /></View>
              <View style={styles.recBody}>
                <OutlineText style={styles.recLabel} strokeWidth={1.2}>HIGHEST TROPHIES</OutlineText>
                <OutlineText style={styles.recVal} strokeWidth={1.4}>{trophies}</OutlineText>
              </View>
            </View>
          </View>

          <View style={styles.recordSection}>
            <OutlineText style={styles.recordTitle} strokeWidth={1.6}>BEST UNITS</OutlineText>
            {(() => {
              const topUnits = [...ownedUnits]
                .sort((a, b) => b.level - a.level || b.cards - a.cards)
                .slice(0, 2);
              const list = topUnits.length > 0
                ? topUnits.map((u, idx) => {
                    const av = AVATAR_CHOICES.find((a) => a.id === u.defId) ?? AVATAR_CHOICES[idx];
                    return { id: u.defId, name: av?.name ?? u.defId, src: av?.src, mvp: Math.max(1, wins > 0 ? Math.max(1, wins - idx * 2) : u.level * 2) };
                  })
                : AVATAR_CHOICES.slice(0, 2).map((av, idx) => ({ id: av.id, name: av.name, src: av.src, mvp: idx === 0 ? 6 : 2 }));
              return list.map((item) => (
                <View key={item.id} style={styles.recordRow}>
                  <View style={styles.recIconWrap}>
                    {item.src ? <Image source={item.src} style={styles.bestUnitImg} resizeMode="contain" /> : null}
                  </View>
                  <OutlineText style={styles.bestUnitName} strokeWidth={1.3}>{item.name}</OutlineText>
                  <OutlineText style={styles.bestUnitMvp} strokeWidth={1.1}>{`(MVP ${item.mvp} times)`}</OutlineText>
                </View>
              ));
            })()}
          </View>

          <View style={styles.recordSection}>
            <OutlineText style={styles.recordTitle} strokeWidth={1.6}>TOURNAMENT</OutlineText>
            <View style={styles.tourneyRow}>
              <View style={styles.tourneyRankPill}>
                <OutlineText style={styles.recVal} strokeWidth={1.3}>-</OutlineText>
              </View>
              <View style={styles.recBody}>
                <OutlineText style={[styles.recLabel, { color: '#FFD03B' }]} strokeWidth={1.2}>TREASURE HUNT</OutlineText>
                <OutlineText style={styles.tourneyDate} strokeWidth={1.2}>25.12.2026</OutlineText>
              </View>
              <SkullEmblemSvg size={30} />
            </View>
            <View style={styles.recordRow}>
              <View style={styles.recIconWrap}><CalendarSvg size={28} /></View>
              <View style={styles.recBody}>
                <OutlineText style={styles.recLabel} strokeWidth={1.2}>HISTORY</OutlineText>
                <OutlineText style={styles.recVal} strokeWidth={1.4}>Last 10</OutlineText>
              </View>
              <Text style={styles.dropArrow}>▼</Text>
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  bgChecker: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row', flexWrap: 'wrap' },
  bgCheckCell: { width: '12.5%', height: '16.67%' },
  bgCheckOn: { backgroundColor: 'rgba(255,255,255,0.028)' },
  leftCol: { flex: 0.45, padding: 16, justifyContent: 'space-between' },
  rightCol: { flex: 0.55, paddingHorizontal: 18, paddingVertical: 10 },
  secLabel: { color: '#FFFFFF', fontSize: 16, letterSpacing: 0.6, marginBottom: 4 },
  bannerCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, paddingRight: 14,
    borderRadius: 11, borderWidth: 2, borderBottomWidth: 3.5, borderColor: '#0A1522',
    transform: [{ skewX: '-6deg' }],
  },
  bannerInnerBevel: {
    position: 'absolute', top: 2, left: 2, right: 2, bottom: 2,
    borderRadius: 8, borderWidth: 1.5,
  },
  bannerWatermark: { position: 'absolute', right: 8, top: 6, flexDirection: 'row', gap: 6 },
  editCornerBtn: {
    position: 'absolute', top: -8, left: -8, zIndex: 10,
    backgroundColor: '#FFFFFF', borderRadius: 6, padding: 4,
    borderWidth: 2, borderColor: '#080B14',
  },
  editCornerTxt: { fontSize: 12 },
  bannerAvatarBox: {
    width: 50, height: 50, borderRadius: 8, backgroundColor: '#0A1A2B',
    borderWidth: 2, borderColor: '#060E18',
    justifyContent: 'center', alignItems: 'center', overflow: 'hidden',
    transform: [{ skewX: '6deg' }],
  },
  bannerAvatarImg: { width: 52, height: 52, marginTop: 4 },
  bannerName: { color: '#FFFFFF', fontSize: 17 },
  bannerMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  bannerGemRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  bannerGem: {
    width: 10, height: 10, borderRadius: 2.5, transform: [{ rotate: '45deg' }],
    backgroundColor: '#54C8FF', borderWidth: 1.5, borderColor: '#1B6CA8',
  },
  bannerRank: { color: '#E2E8F0', fontSize: 11.5 },
  bannerTrophy: { color: '#FFD23F', fontSize: 13 },
  emotesCard: {
    alignSelf: 'flex-start', width: '82%',
    backgroundColor: 'rgba(10, 14, 30, 0.72)', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14,
    borderWidth: 1.5, borderColor: '#080B14', transform: [{ skewX: '-3deg' }],
  },
  emotesRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 10, transform: [{ skewX: '3deg' }] },
  emoteMini: {
    width: 46, height: 42, borderRadius: 8, backgroundColor: '#F8FAFC',
    borderWidth: 1.5, borderColor: '#080B14',
    justifyContent: 'center', alignItems: 'center',
  },
  accountWrap: { gap: 4 },
  linkedTxt: { color: '#4ADE80', fontSize: 12 },
  idBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginLeft: 8,
    backgroundColor: '#0A0E1B', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
    borderWidth: 1.5, borderColor: '#060810', transform: [{ skewX: '-4deg' }],
  },
  idLabel: { color: '#94A3B8', fontSize: 11 },
  idVal: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  copyIcon: { fontSize: 14 },
  homeBtn: {
    position: 'absolute', top: 6, right: -12, zIndex: 20,
    width: 86, height: 40, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    borderTopWidth: 1.5, borderLeftWidth: 1.5, borderBottomWidth: 3,
    borderTopColor: '#6E7B91', borderLeftColor: '#4A5468', borderBottomColor: '#090C12',
    overflow: 'hidden', transform: [{ skewX: '-10deg' }],
  },
  homeBtnGrad: { flex: 1, paddingRight: 14, alignItems: 'center', justifyContent: 'center' },
  homeIcon: { fontSize: 18 },
  rightScroll: { paddingTop: 22, gap: 18, paddingBottom: 20, paddingLeft: 14 },
  sectionBox: {
    backgroundColor: 'rgba(6, 22, 62, 0.42)', borderRadius: 10, paddingHorizontal: 12, paddingTop: 4, paddingBottom: 12, gap: 10,
  },
  recordSection: {
    backgroundColor: 'rgba(6, 22, 62, 0.42)', borderRadius: 10,
    paddingHorizontal: 18, paddingTop: 4, paddingBottom: 14, gap: 14, marginTop: 4,
  },
  recordTitle: { color: '#FFFFFF', fontSize: 18, textAlign: 'center', letterSpacing: 0.6, marginTop: -13, marginBottom: 2 },
  rightSecTitle: { color: '#FFFFFF', fontSize: 18, textAlign: 'center', letterSpacing: 0.6 },
  eqUnitsRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 10 },
  eqUnitCard: {
    width: 66, height: 86, borderRadius: 8, backgroundColor: '#FFFFFF',
    padding: 2.5, borderWidth: 2, borderBottomWidth: 3.5, borderColor: '#080B14',
  },
  eqUnitFace: {
    flex: 1, borderRadius: 5, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
  },
  eqUnitLvlWrap: {
    position: 'absolute', top: 2, right: 4, flexDirection: 'row', alignItems: 'baseline', gap: 2,
  },
  eqUnitLvlTag: { color: '#FFFFFF', fontSize: 7.5 },
  eqUnitLvl: { color: '#FFFFFF', fontSize: 12 },
  eqUnitImg: { width: 54, height: 60, marginTop: 10 },
  recordRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 38,
    backgroundColor: 'rgba(4, 16, 48, 0.78)', borderRadius: 6, paddingHorizontal: 10,
  },
  recIconWrap: { marginLeft: -18 },
  recBody: { flex: 1, justifyContent: 'center' },
  recordSplit: { flexDirection: 'row', gap: 18 },
  recLabel: { color: '#CBD5E1', fontSize: 12, letterSpacing: 0.4, marginTop: -14, marginBottom: 2 },
  recVal: { color: '#FFFFFF', fontSize: 19, lineHeight: 21 },
  bestUnitImg: { width: 32, height: 32 },
  bestUnitName: { flex: 1, color: '#FFFFFF', fontSize: 16 },
  bestUnitMvp: { color: '#FFD03B', fontSize: 13 },
  tourneyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 40,
    backgroundColor: 'rgba(4, 16, 48, 0.78)', borderRadius: 6, paddingRight: 10, overflow: 'hidden',
  },
  tourneyRankPill: {
    width: 68, height: '100%', backgroundColor: '#1E88E5',
    alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-12deg' }], marginLeft: -6, paddingLeft: 6,
  },
  tourneyDate: { color: '#CBD5E1', fontSize: 17, lineHeight: 20 },
  dropArrow: { color: '#FFFFFF', fontSize: 12 },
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
