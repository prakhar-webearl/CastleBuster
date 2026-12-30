import React, { useMemo, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Later } from './Later';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { accountId, useAccount } from '../store/accountStore';
import { buyBanner } from '../store/buyBanner';
import { uncountedSec } from '../store/playClock';
import { usePlayer } from '../store/playerStore';
import { useWallet } from '../store/walletStore';
import { playSfx } from '../audio/sfx';
import { copyText } from '../utils/copyText';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { PlayerProfile, PROFILE_BADGE_IDS, PROFILE_BADGE_MAX, PROFILE_NAME_MAX, ProfileBadgeId, toggleBadge } from '../features/profile';
import { bestUnits } from '../features/battleRecord';
import { Banner, FREE_BANNERS, getBanner, hasBanner, PREMIUM_BANNERS } from '../features/banners';
import { getPlayerRank } from '../features/ranks';
import unitsConfigJson from '../features/units/unitsConfig.json';
import { cardColors } from '../features/units/rarityColors';
import { ALL_HERO_IDS, getHeroWorld, OwnedUnit } from '../features/units/unitsRules';
import { AmmoType } from '../types/game';
import { AppText as Text, GAME_FONT, GameText, HudStrokeText as OutlineText } from './GameText';
import { BannerFill } from './BannerFill';
import { GemIcon, ICON_IMAGES, ResIcon, TrophyIcon } from './MenuIcons';
import { RankBadge } from './RankBadge';
import { TouchableOpacity } from './SoundTouchable';
import { CREW_PORTRAITS } from './VsMatchupBanner';

const PROFILE_ICONS = {
  battles: require('../../assets/profile_icons/battles.png'),
  wins: require('../../assets/profile_icons/wins.png'),
  losses: require('../../assets/profile_icons/losses.png'),
  winrate: require('../../assets/profile_icons/winrate.png'),
  streak: require('../../assets/profile_icons/streak.png'),
  beststreak: require('../../assets/profile_icons/beststreak.png'),
  playtime: require('../../assets/profile_icons/playtime.png'),
  history: require('../../assets/profile_icons/history.png'),
  treasureHunt: require('../../assets/profile_icons/treasure_hunt.png'),
} as const;

const PencilSvg = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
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
const CopySvg = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x={8} y={8} width={12} height={12} rx={2} fill="#FFFFFF" stroke="#080B14" strokeWidth={1.5} />
    <Path d="M4 16V4h12" stroke="#CBD5E1" strokeWidth={2} strokeLinecap="round" />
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

const HERO_NAMES = unitsConfigJson.units as Record<string, { name: string }>;
/** Every hero of both levels, castle ones first. */
const AVATAR_CHOICES: { id: AmmoType; name: string; src: any }[] = (['castle', 'madmax'] as const)
  .flatMap((world) => ALL_HERO_IDS.filter((id) => getHeroWorld(id) === world))
  .map((id) => ({ id, name: HERO_NAMES[id]?.name ?? id, src: CREW_PORTRAITS[id] }));

const BADGE_ART: Record<ProfileBadgeId, any> = {
  1: ICON_IMAGES.trophy,
  10: PROFILE_ICONS.battles,
  100: null, // (the castle icon)
  1000: PROFILE_ICONS.wins,
};
const BadgeIcon = ({ id, size }: { id: ProfileBadgeId; size: number }) =>
  BADGE_ART[id] ? <Image source={BADGE_ART[id]} style={{ width: size, height: size }} resizeMode="contain" /> : <ResIcon name="castle" size={size} />;

/** Face of the hero tiles: the game's dark button, a little lighter so dark heroes stay visible. */
const HERO_BTN = ['#56648F', '#262E4C'] as const;
const EMOTE_POOL = ['😈', '😂', '💀', '😭', '😡', '🔥', '😎', '👑', '💥', '🛡️', '⚔️', '🎉'];

interface ProfileScreenProps {
  profile: PlayerProfile;
  /** Picture shown now (the picked one, or the level's default hero). */
  avatar: AmmoType;
  /** Every pick goes straight to the game, which saves it. */
  onChangeProfile: (change: Partial<PlayerProfile>) => void;
  trophies: number;
  ownedUnits: OwnedUnit[];
  equippedIds: (AmmoType | null)[];
  onBack: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  avatar: selectedAvatar,
  onChangeProfile,
  trophies,
  ownedUnits,
  equippedIds,
  onBack,
}) => {
  const { s, fs, scale } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [subView, setSubView] = useState<'main' | 'customize' | 'emotes'>('main');
  const [customTab, setCustomTab] = useState<'avatars' | 'banners' | 'badges'>('avatars');
  const { name, banner: selectedBanner, badges } = profile;
  const gems = useWallet((w) => w.gems);
  // a premium banner looked at on the card, not bought yet
  const [tried, setTried] = useState<string | null>(null);
  const triedBanner = tried ? getBanner(tried) : null;
  const missingGems = Math.max(0, (triedBanner?.gems ?? 0) - gems);
  const pickBanner = (id: string) => {
    if (!hasBanner(id, profile.banners)) return setTried(id);
    setTried(null);
    onChangeProfile({ banner: id });
  };
  const buyTried = () => {
    if (!tried || !buyBanner(tried)) return;
    playSfx('unlock');
    setTried(null);
  };
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(name);
  const [nameBefore, setNameBefore] = useState(name);
  const startNameEdit = () => {
    setNameDraft(name);
    setNameBefore(name);
    setEditingName(true);
  };
  // Kept while typing, so leaving without SAVE loses nothing; an empty name keeps the old one.
  const typeName = (text: string) => {
    setNameDraft(text);
    onChangeProfile({ name: text.trim() || nameBefore });
  };
  const unlockedHeroIds = ownedUnits.map((u) => u.defId);
  const defaultHeroSlots = unlockedHeroIds.length > 0 ? unlockedHeroIds.slice(0, 5) : (['iron_ball'] as AmmoType[]);
  const equippedEmotes = profile.heroes.length > 0 ? profile.heroes : defaultHeroSlots;
  const [copied, setCopied] = useState(false);
  // null until the server was reached once
  const accountCode = useAccount((a) => a.code);
  const myId = accountCode && accountId(name, accountCode);

  const record = usePlayer((p) => p.record);
  const winStreak = usePlayer((p) => p.winStreak);
  const bestTrophies = usePlayer((p) => p.bestTrophies);
  const { wins, losses, bestStreak } = record;
  const totalBattles = wins + losses;
  const topUnits = bestUnits(record, 2);
  const playMin = Math.floor((record.playSec + uncountedSec()) / 60);
  const winRate = totalBattles > 0 ? Math.round((wins / totalBattles) * 100) : 0;

  const bannerDef = triedBanner ?? getBanner(selectedBanner);
  const rank = getPlayerRank(trophies);
  const avatarDef = AVATAR_CHOICES.find((a) => a.id === selectedAvatar) ?? AVATAR_CHOICES[0];

  const renderBannerCard = (showEdit: boolean) => (
    <View style={styles.bannerCard}>
      <BannerFill banner={bannerDef} radius={s(9)} />
      <View style={[styles.bannerInnerBevel, { borderColor: bannerDef.border }]} pointerEvents="none" />
      {!bannerDef.image && (<View style={styles.bannerWatermark} pointerEvents="none">
        <Svg width={s(18)} height={s(18)} viewBox="0 0 24 24" style={{ opacity: 0.55 }}>
          <Polygon points="12,2 15.5,9 15.5,16 18,19 14,18 12,21 10,18 6,19 8.5,16 8.5,9" fill="#092136" transform="rotate(38 12 12)" />
        </Svg>
        <Svg width={s(18)} height={s(18)} viewBox="0 0 24 24" style={{ opacity: 0.55 }}>
          <Polygon points="12,2 15.5,9 15.5,16 18,19 14,18 12,21 10,18 6,19 8.5,16 8.5,9" fill="#092136" transform="rotate(38 12 12)" />
        </Svg>
      </View>)}
      {showEdit && (
        <TouchableOpacity style={styles.editCornerBtn} hitSlop={12} accessibilityLabel="Edit profile" onPress={() => setSubView('customize')}>
          <PencilSvg size={s(13)} />
        </TouchableOpacity>
      )}
      <View style={styles.bannerAvatarBox}>
        <Image source={avatarDef.src} style={styles.bannerAvatarImg} resizeMode="contain" />
      </View>
      <View style={{ flex: 1, transform: [{ skewX: '6deg' }] }}>
        <OutlineText style={styles.bannerName} strokeWidth={1.5 * scale} numberOfLines={1}>{name}</OutlineText>
        <View style={styles.bannerMetaRow}>
          <View style={styles.bannerGemRow}>
            <RankBadge rank={rank} size={s(18)} />
            <OutlineText style={styles.bannerRank} strokeWidth={1 * scale}>{rank.name}</OutlineText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(4) }}>
            <TrophyIcon size={s(14)} />
            <OutlineText style={styles.bannerTrophy} strokeWidth={1.1 * scale}>{trophies}</OutlineText>
          </View>
        </View>
      </View>
    </View>
  );

  const renderBannerPick = (b: Banner) => {
    const owned = hasBanner(b.id, profile.banners);
    const worn = selectedBanner === b.id;
    return (
      <TouchableOpacity
        key={b.id}
        style={[styles.bannerPick, worn && styles.avItemActive, tried === b.id && styles.bannerPickTried]}
        onPress={() => pickBanner(b.id)}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={owned ? `Banner ${b.name}` : `Banner ${b.name}, ${b.gems} gems`}
      >
        <BannerFill banner={b} radius={s(7.5)} />
        {b.gems ? <OutlineText style={styles.bannerPickName} strokeWidth={1.2 * scale}>{b.name}</OutlineText> : null}
        {!owned && (
          <View style={styles.bannerPrice}>
            <ResIcon name="lock" size={s(11)} />
            <GemIcon size={s(14)} />
            <OutlineText style={styles.bannerPriceTxt} strokeWidth={1.1 * scale}>{b.gems}</OutlineText>
          </View>
        )}
        {worn && (
          <View style={styles.avCheckBadge}>
            <Text style={styles.heroCheckTxt}>✓</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  if (subView === 'customize') {
    const unlockedAvatars = AVATAR_CHOICES.filter((av) => unlockedHeroIds.includes(av.id));
    const lockedAvatars = AVATAR_CHOICES.filter((av) => !unlockedHeroIds.includes(av.id));
    return (
      <LinearGradient colors={['#212A56', '#13193A']} style={styles.root}>
        <View style={styles.bgChecker} pointerEvents="none">
          {Array.from({ length: 48 }).map((_, i) => (
            <View key={i} style={[styles.bgCheckCell, (Math.floor(i / 8) + i) % 2 === 0 && styles.bgCheckOn]} />
          ))}
        </View>
        <View style={styles.heroTopSlantBar} pointerEvents="none" />

        <TouchableOpacity style={styles.heroPickerBackBtn} sound="back" onPress={() => { setTried(null); setSubView('main'); }} activeOpacity={0.85}>
          <LinearGradient colors={['#384152', '#1C212C']} style={styles.homeBtnGrad}>
            <ResIcon name="back" size={s(22)} style={{ transform: [{ skewX: '10deg' }] }} />
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.custHeaderCenter} pointerEvents="none">
          <OutlineText style={styles.heroMainTitle} strokeWidth={2 * scale}>CUSTOMIZE PROFILE</OutlineText>
        </View>
        <View style={styles.gemCount} pointerEvents="none">
          <GemIcon size={s(20)} />
          <OutlineText style={styles.gemCountTxt} strokeWidth={1.4 * scale}>{gems}</OutlineText>
        </View>

        <View style={styles.subBody}>
          <View style={styles.subLeft}>
            <OutlineText style={styles.secLabel} strokeWidth={1.6 * scale}>PREVIEW</OutlineText>
            <View>
              {renderBannerCard(false)}
              {/* a worn badge: tap takes it off; an empty place opens the badges */}
              <View style={styles.previewShieldRow} pointerEvents="box-none">
                {Array.from({ length: PROFILE_BADGE_MAX }).map((_, i) => {
                  const id = badges[i];
                  return (
                    <TouchableOpacity
                      key={i}
                      style={[styles.previewShieldSlot, !!id && styles.badgeSlotOn]}
                      activeOpacity={0.85}
                      hitSlop={5}
                      accessibilityLabel={id ? `Remove badge ${id}` : 'Add a badge'}
                      onPress={() => {
                        setTried(null);
                        setCustomTab('badges');
                        if (id) onChangeProfile({ badges: toggleBadge(badges, id) });
                      }}
                    >
                      {id ? <BadgeIcon id={id} size={s(22)} /> : <OutlineText style={styles.previewShieldPlus} strokeWidth={1.2 * scale}>+</OutlineText>}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {editingName ? (
              <View style={styles.nameEditRow}>
                <TextInput
                  value={nameDraft}
                  onChangeText={typeName}
                  onSubmitEditing={() => setEditingName(false)}
                  returnKeyType="done"
                  autoCorrect={false}
                  selectTextOnFocus
                  style={[styles.nameInput, { fontFamily: GAME_FONT, fontWeight: undefined }]}
                  maxLength={PROFILE_NAME_MAX}
                  autoFocus
                />
                <TouchableOpacity style={styles.nameSaveBtn} onPress={() => setEditingName(false)}>
                  <GameText style={styles.nameSaveTxt}>SAVE</GameText>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.changeNameBtn} onPress={startNameEdit} activeOpacity={0.85}>
                <LinearGradient colors={['#384152', '#1C212C']} style={styles.changeNameGrad}>
                  <OutlineText style={styles.changeNameTxt} strokeWidth={1.2 * scale}>Change Name</OutlineText>
                </LinearGradient>
              </TouchableOpacity>
            )}

            {triedBanner ? (
              <View style={styles.unlockWrap}>
                <OutlineText style={styles.secLabel} strokeWidth={1.5 * scale}>{triedBanner.name.toUpperCase()}</OutlineText>
                <View style={[styles.unlockBox, styles.buyBox]}>
                  <TouchableOpacity
                    style={styles.buyBtn}
                    onPress={buyTried}
                    disabled={missingGems > 0}
                    activeOpacity={0.88}
                    accessibilityRole="button"
                    accessibilityLabel={`Buy ${triedBanner.name} for ${triedBanner.gems} gems`}
                  >
                    <LinearGradient colors={missingGems ? ['#5B6579', '#3A4254'] : ['#BDF56C', '#76D944']} style={styles.buyBtnFill}>
                      <OutlineText style={styles.buyTxt} strokeWidth={1.4 * scale}>BUY</OutlineText>
                      <GemIcon size={s(18)} />
                      <OutlineText style={styles.buyTxt} strokeWidth={1.4 * scale}>{triedBanner.gems}</OutlineText>
                    </LinearGradient>
                  </TouchableOpacity>
                  <OutlineText style={[styles.buyHint, missingGems > 0 && styles.buyHintRed]} strokeWidth={1 * scale}>
                    {missingGems ? `You need ${missingGems} more gems` : 'Yours forever'}
                  </OutlineText>
                </View>
              </View>
            ) : (
              <View style={styles.unlockWrap}>
                <OutlineText style={styles.secLabel} strokeWidth={1.5 * scale}>UNLOCK CONDITION:</OutlineText>
                <View style={styles.unlockBox}>
                  <Text style={styles.unlockHint}>Play IronFort</Text>
                </View>
              </View>
            )}
          </View>

          <View style={styles.subRight}>
            <View style={styles.tabRow}>
              {(['avatars', 'banners', 'badges'] as const).map((t) => {
                const active = customTab === t;
                return (
                  <TouchableOpacity
                    key={t}
                    style={[styles.tabBtn, active && styles.tabBtnActive]}
                    onPress={() => { setTried(null); setCustomTab(t); }}
                    activeOpacity={0.85}
                  >
                    <LinearGradient
                      colors={active ? ['#2CB4FF', '#0265D2'] : ['#0C4B9E', '#072E6E']}
                      style={styles.tabGrad}
                    >
                      <OutlineText style={styles.tabTxt} strokeWidth={1.3 * scale}>{t.toUpperCase()}</OutlineText>
                    </LinearGradient>
                  </TouchableOpacity>
                );
              })}
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.gridWrap}>
              {customTab === 'avatars' && (
                <>
                  {(unlockedAvatars.length > 0 ? unlockedAvatars : AVATAR_CHOICES).map((av) => {
                    const active = selectedAvatar === av.id;
                    return (
                      <TouchableOpacity
                        key={av.id}
                        style={[styles.avItem, active && styles.avItemActive]}
                        onPress={() => onChangeProfile({ avatar: av.id })}
                        activeOpacity={0.85}
                      >
                        <Image source={av.src} style={styles.avImg} resizeMode="contain" />
                        {active && (
                          <View style={styles.avCheckBadge}>
                            <Text style={styles.heroCheckTxt}>✓</Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                  {lockedAvatars.length > 0 && (
                    <View style={styles.premDivider}>
                      <View style={styles.premLine} />
                      <OutlineText style={styles.premTitle} strokeWidth={1.2 * scale}>Premium</OutlineText>
                      <View style={styles.premLine} />
                    </View>
                  )}
                  {lockedAvatars.map((av) => (
                    <View key={av.id} style={[styles.avItem, styles.avItemLocked]}>
                      <Image source={av.src} style={styles.avImg} resizeMode="contain" />
                      <View style={styles.heroLockOverlay}>
                        <ResIcon name="lock" size={s(14)} />
                      </View>
                    </View>
                  ))}
                </>
              )}

              {customTab === 'banners' && (
                <>
                  {FREE_BANNERS.map(renderBannerPick)}
                  <View style={styles.premDivider}>
                    <View style={styles.premLine} />
                    <OutlineText style={styles.premTitle} strokeWidth={1.2 * scale}>Premium</OutlineText>
                    <View style={styles.premLine} />
                  </View>
                  {PREMIUM_BANNERS.map(renderBannerPick)}
                </>
              )}

              {customTab === 'badges' &&
                PROFILE_BADGE_IDS.map((id) => {
                  const worn = badges.includes(id);
                  return (
                    <TouchableOpacity
                      key={id}
                      style={[styles.badgeItem, worn && styles.avItemActive]}
                      onPress={() => onChangeProfile({ badges: toggleBadge(badges, id) })}
                      activeOpacity={0.85}
                      accessibilityLabel={`Badge ${id}`}
                    >
                      <BadgeIcon id={id} size={s(34)} />
                      <OutlineText style={styles.badgeTxt} strokeWidth={1.2 * scale}>{id}</OutlineText>
                      {worn && (
                        <View style={styles.avCheckBadge}>
                          <Text style={styles.heroCheckTxt}>✓</Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
          </View>
        </View>
      </LinearGradient>
    );
  }

  if (subView === 'emotes') {
    const visibleEquipped = equippedEmotes.filter((id) => unlockedHeroIds.includes(id));
    const activeSlots = visibleEquipped.length > 0 ? visibleEquipped : defaultHeroSlots;
    return (
      <LinearGradient colors={['#212A56', '#13193A']} style={[styles.root, styles.heroPickerRoot]}>
        <View style={styles.bgChecker} pointerEvents="none">
          {Array.from({ length: 48 }).map((_, i) => (
            <View key={i} style={[styles.bgCheckCell, (Math.floor(i / 8) + i) % 2 === 0 && styles.bgCheckOn]} />
          ))}
        </View>
        <View style={styles.heroTopSlantBar} pointerEvents="none" />

        <TouchableOpacity style={styles.heroPickerBackBtn} sound="back" onPress={() => setSubView('main')} activeOpacity={0.85}>
          <LinearGradient colors={['#384152', '#1C212C']} style={styles.homeBtnGrad}>
            <ResIcon name="back" size={s(22)} style={{ transform: [{ skewX: '10deg' }] }} />
          </LinearGradient>
        </TouchableOpacity>

        <View style={styles.heroHeaderCenter}>
          <OutlineText style={styles.heroMainTitle} strokeWidth={2 * scale}>SELECT HEROES</OutlineText>
          <OutlineText style={styles.emoteSub} strokeWidth={1.2 * scale}>Select Unlocked Heroes to display on Profile</OutlineText>
        </View>

        <View style={styles.emoteEquippedRow}>
          {Array.from({ length: 5 }).map((_, idx) => {
            const id = activeSlots[idx];
            const av = id ? AVATAR_CHOICES.find((a) => a.id === id) : undefined;
            return (
              <View key={idx} style={[styles.emoteSlot, !av && styles.emoteSlotEmpty]}>
                {av ? (
                  <>
                    <LinearGradient colors={HERO_BTN} style={styles.heroBtnFace} pointerEvents="none" />
                    <Image source={av.src} style={styles.heroBadgeImg} resizeMode="contain" />
                  </>
                ) : (
                  <Text style={styles.emoteEmptyPlus}>—</Text>
                )}
              </View>
            );
          })}
        </View>

        <View style={styles.emotePoolBox}>
          <OutlineText style={styles.heroPoolTitle} strokeWidth={1.4 * scale}>Unlocked Heroes</OutlineText>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.emotePoolGrid}>
            {AVATAR_CHOICES.map((av) => {
              const isUnlocked = unlockedHeroIds.includes(av.id);
              const isSelected = activeSlots.includes(av.id);
              return (
                <TouchableOpacity
                  key={av.id}
                  disabled={!isUnlocked}
                  activeOpacity={0.85}
                  style={[
                    styles.heroPickTile,
                    !isUnlocked && styles.heroPickTileLocked,
                    isSelected && styles.heroPickTileActive,
                  ]}
                  onPress={() => {
                    const next = activeSlots.includes(av.id)
                      ? activeSlots.filter((x) => x !== av.id)
                      : [av.id, ...activeSlots].slice(0, 5);
                    // (at least one hero stays)
                    if (next.length > 0) onChangeProfile({ heroes: next });
                  }}
                >
                  <LinearGradient colors={HERO_BTN} style={styles.heroBtnFace} pointerEvents="none" />
                  <Image source={av.src} style={styles.heroPickImg} resizeMode="contain" />
                  {isSelected && (
                    <View style={styles.heroCheckBadge}>
                      <Text style={styles.heroCheckTxt}>✓</Text>
                    </View>
                  )}
                  {!isUnlocked && (
                    <View style={styles.heroLockOverlay}>
                      <ResIcon name="lock" size={s(14)} />
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </LinearGradient>
    );
  }

  return (
    <View style={styles.root}>
      {/* Diagonal split background: the game's dark navy left, its lighter navy (as on the units page) right */}
      <LinearGradient colors={['#242D59', '#161C3B']} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 1000 1000" preserveAspectRatio="none" pointerEvents="none">
        <Defs>
          <SvgGrad id="profR" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#3A4A8C" />
            <Stop offset="1" stopColor="#27316A" />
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
        <OutlineText style={styles.secLabel} strokeWidth={1.6 * scale}>PROFILE</OutlineText>
        <View>
          {renderBannerCard(true)}
          {badges.length > 0 && (
            <View style={styles.previewShieldRow} pointerEvents="none">
              {badges.map((id) => (
                <View key={id} style={[styles.previewShieldSlot, styles.badgeSlotOn]}><BadgeIcon id={id} size={s(22)} /></View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.emotesCard}>
          <TouchableOpacity style={styles.editCornerBtn} hitSlop={12} accessibilityLabel="Choose heroes to show" onPress={() => setSubView('emotes')}>
            <PencilSvg size={s(13)} />
          </TouchableOpacity>
          <View style={styles.emotesRow}>
            {(equippedEmotes.filter((id) => unlockedHeroIds.includes(id)).length > 0
              ? equippedEmotes.filter((id) => unlockedHeroIds.includes(id))
              : defaultHeroSlots
            ).map((id, i) => {
              const av = AVATAR_CHOICES.find((a) => a.id === id);
              return (
                <View key={`${id}_${i}`} style={styles.emoteMini}>
                  <LinearGradient colors={HERO_BTN} style={styles.heroBtnFace} pointerEvents="none" />
                  {av ? <Image source={av.src} style={styles.heroMiniImg} resizeMode="contain" /> : null}
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.accountWrap}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: s(8) }}>
            <OutlineText style={styles.secLabel} strokeWidth={1.5 * scale}>ACCOUNT</OutlineText>
            {myId ? <OutlineText style={styles.linkedTxt} strokeWidth={1.2 * scale}>LINKED!</OutlineText> : null}
          </View>
          <TouchableOpacity
            style={styles.idBox}
            disabled={!myId}
            onPress={() => {
              if (!myId || !copyText(myId)) return;
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            <View style={{ marginLeft: -s(18), transform: [{ skewX: '4deg' }] }}>
              <IdCardSvg size={s(26)} />
            </View>
            <View style={{ flex: 1, transform: [{ skewX: '4deg' }] }}>
              <OutlineText style={styles.idLabel} strokeWidth={1 * scale}>ID</OutlineText>
              <Text style={styles.idVal} numberOfLines={1}>
                {copied ? 'Copied!' : myId || 'Go online to get your ID'}
              </Text>
            </View>
            {myId ? <View style={{ transform: [{ skewX: '4deg' }] }}><CopySvg size={s(15)} /></View> : null}
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.rightCol}>
        <TouchableOpacity style={styles.homeBtn} sound="back" onPress={onBack} activeOpacity={0.85}>
          <LinearGradient colors={['#384152', '#1C212C']} style={styles.homeBtnGrad}>
            <ResIcon name="home" size={s(24)} style={{ transform: [{ skewX: '10deg' }] }} />
          </LinearGradient>
        </TouchableOpacity>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.rightScroll}>
          <View style={styles.sectionBox}>
            <OutlineText style={styles.recordTitle} strokeWidth={1.6 * scale}>EQUIPPED UNITS</OutlineText>
            <View style={styles.eqUnitsRow}>
              {equippedIds
                .filter((id): id is AmmoType => !!id)
                .map((id, idx) => {
                  const u = ownedUnits.find((o) => o.defId === id);
                  const av = AVATAR_CHOICES.find((a) => a.id === id);
                  return (
                    <View key={`${id}_${idx}`} style={styles.eqUnitCard}>
                      <LinearGradient colors={cardColors(id)} style={styles.eqUnitFace}>
                        <View style={styles.eqUnitHalo} pointerEvents="none" />
                        {av ? (
                          <Image source={av.src} style={styles.eqUnitImg} resizeMode="contain" />
                        ) : (
                          <Text style={{ fontSize: fs(24) }}>🛡️</Text>
                        )}
                        <View style={styles.eqUnitLvlWrap}>
                          <OutlineText style={styles.eqUnitLvlTag} strokeWidth={1.1 * scale}>LVL</OutlineText>
                          <OutlineText style={styles.eqUnitLvl} strokeWidth={1.4 * scale}>{u?.level ?? 1}</OutlineText>
                        </View>
                      </LinearGradient>
                    </View>
                  );
                })}
            </View>
          </View>

          <Later>
          <View style={styles.recordSection}>
            <OutlineText style={styles.recordTitle} strokeWidth={1.6 * scale}>BATTLE RECORD</OutlineText>
            <View style={styles.recordRow}>
              <View style={styles.recIconWrap}><Image source={PROFILE_ICONS.battles} style={styles.statIcon} resizeMode="contain" /></View>
              <View style={styles.recBody}>
                <OutlineText style={styles.recLabel} strokeWidth={1.2 * scale}>TOTAL BATTLES</OutlineText>
                <OutlineText style={styles.recVal} strokeWidth={1.4 * scale}>{totalBattles}</OutlineText>
              </View>
            </View>
            <View style={styles.recordSplit}>
              <View style={[styles.recordRow, { flex: 1 }]}>
                <View style={styles.recIconWrap}><Image source={PROFILE_ICONS.wins} style={styles.statIcon} resizeMode="contain" /></View>
                <View style={styles.recBody}>
                  <OutlineText style={styles.recLabel} strokeWidth={1.2 * scale}>WINS</OutlineText>
                  <OutlineText style={styles.recVal} strokeWidth={1.4 * scale}>{wins}</OutlineText>
                </View>
              </View>
              <View style={[styles.recordRow, { flex: 1 }]}>
                <View style={styles.recIconWrap}><Image source={PROFILE_ICONS.losses} style={styles.statIcon} resizeMode="contain" /></View>
                <View style={styles.recBody}>
                  <OutlineText style={styles.recLabel} strokeWidth={1.2 * scale}>LOSSES</OutlineText>
                  <OutlineText style={styles.recVal} strokeWidth={1.4 * scale}>{losses}</OutlineText>
                </View>
              </View>
            </View>
            <View style={styles.recordRow}>
              <View style={styles.recIconWrap}><Image source={PROFILE_ICONS.winrate} style={styles.statIcon} resizeMode="contain" /></View>
              <View style={styles.recBody}>
                <OutlineText style={styles.recLabel} strokeWidth={1.2 * scale}>WIN RATE</OutlineText>
                <OutlineText style={styles.recVal} strokeWidth={1.4 * scale}>{winRate}%</OutlineText>
              </View>
            </View>
            <View style={styles.recordSplit}>
              <View style={[styles.recordRow, { flex: 1 }]}>
                <View style={styles.recIconWrap}><Image source={PROFILE_ICONS.streak} style={styles.statIcon} resizeMode="contain" /></View>
                <View style={styles.recBody}>
                  <OutlineText style={styles.recLabel} strokeWidth={1.2 * scale}>WIN STREAK</OutlineText>
                  <OutlineText style={styles.recVal} strokeWidth={1.4 * scale}>{winStreak}</OutlineText>
                </View>
              </View>
              <View style={[styles.recordRow, { flex: 1 }]}>
                <View style={styles.recIconWrap}><Image source={PROFILE_ICONS.beststreak} style={styles.statIcon} resizeMode="contain" /></View>
                <View style={styles.recBody}>
                  <OutlineText style={styles.recLabel} strokeWidth={1.2 * scale}>BEST STREAK</OutlineText>
                  <OutlineText style={styles.recVal} strokeWidth={1.4 * scale}>{bestStreak}</OutlineText>
                </View>
              </View>
            </View>
            <View style={styles.recordRow}>
              <View style={styles.recIconWrap}><Image source={ICON_IMAGES.trophy} style={styles.statIcon} resizeMode="contain" /></View>
              <View style={styles.recBody}>
                <OutlineText style={styles.recLabel} strokeWidth={1.2 * scale}>HIGHEST TROPHIES</OutlineText>
                <OutlineText style={styles.recVal} strokeWidth={1.4 * scale}>{Math.max(bestTrophies, trophies)}</OutlineText>
              </View>
            </View>
            <View style={styles.recordRow}>
              <View style={styles.recIconWrap}><Image source={PROFILE_ICONS.playtime} style={styles.statIcon} resizeMode="contain" /></View>
              <View style={styles.recBody}>
                <OutlineText style={styles.recLabel} strokeWidth={1.2 * scale}>PLAYTIME</OutlineText>
                <OutlineText style={styles.recVal} strokeWidth={1.4 * scale}>{`${Math.floor(playMin / 60)}h ${String(playMin % 60).padStart(2, '0')}m`}</OutlineText>
              </View>
            </View>
          </View>

          <View style={styles.recordSection}>
            <OutlineText style={styles.recordTitle} strokeWidth={1.6 * scale}>BEST UNITS</OutlineText>
            {topUnits.length === 0 ? (
              <OutlineText style={styles.recEmpty} strokeWidth={1.2 * scale}>Play a battle to find your best units!</OutlineText>
            ) : topUnits.map(({ id, mvp }) => {
              const av = AVATAR_CHOICES.find((a) => a.id === id);
              return (
                <View key={id} style={styles.recordRow}>
                  <View style={styles.recIconWrap}>
                    {av ? <Image source={av.src} style={styles.bestUnitImg} resizeMode="contain" /> : null}
                  </View>
                  <OutlineText style={styles.bestUnitName} strokeWidth={1.3 * scale}>{av?.name ?? id}</OutlineText>
                  <OutlineText style={styles.bestUnitMvp} strokeWidth={1.1 * scale}>{`(MVP ${mvp} ${mvp === 1 ? 'time' : 'times'})`}</OutlineText>
                </View>
              );
            })}
          </View>

          <View style={styles.recordSection}>
            <OutlineText style={styles.recordTitle} strokeWidth={1.6 * scale}>TOURNAMENT</OutlineText>
            <View style={styles.tourneyRow}>
              <View style={styles.tourneyClip}>
                <View style={styles.tourneyRankPill}>
                  <OutlineText style={[styles.recVal, { transform: [{ skewX: '10deg' }] }]} strokeWidth={1.3 * scale}>-</OutlineText>
                </View>
              </View>
              <View style={styles.recBody}>
                <OutlineText style={[styles.recLabel, { color: '#FFD03B' }]} strokeWidth={1.2 * scale}>TREASURE HUNT</OutlineText>
                <OutlineText style={styles.tourneyDate} strokeWidth={1.2 * scale}>25.12.2026</OutlineText>
              </View>
              <Image source={PROFILE_ICONS.treasureHunt} style={styles.tourneyEmblem} resizeMode="contain" />
            </View>
            <View style={styles.recordRow}>
              <View style={styles.recIconWrap}><Image source={PROFILE_ICONS.history} style={styles.statIcon} resizeMode="contain" /></View>
              <View style={styles.recBody}>
                <OutlineText style={styles.recLabel} strokeWidth={1.2 * scale}>HISTORY</OutlineText>
                <OutlineText style={styles.recVal} strokeWidth={1.4 * scale}>Last 10</OutlineText>
              </View>
              <Text style={styles.dropArrow}>▼</Text>
            </View>
          </View>
          </Later>
        </ScrollView>
      </View>
    </View>
  );
};

const RAW_STYLES = {
  root: { flex: 1, flexDirection: 'row' },
  bgChecker: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row', flexWrap: 'wrap' },
  bgCheckCell: { width: '12.5%', height: '16.67%' },
  bgCheckOn: { backgroundColor: 'rgba(255,255,255,0.028)' },
  leftCol: { flex: 0.45, padding: 16, justifyContent: 'space-between' },
  rightCol: { flex: 0.55, paddingHorizontal: 18, paddingVertical: 10 },
  secLabel: { color: '#FFFFFF', fontSize: 16, letterSpacing: 0.6, marginBottom: 4 },
  bannerCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, paddingRight: 14,
    borderRadius: 11, borderWidth: 1.5, borderBottomWidth: 2.5, borderColor: '#0A1522',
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
  bannerRank: { color: '#E2E8F0', fontSize: 11.5 },
  bannerTrophy: { color: '#FFD23F', fontSize: 13 },
  emotesCard: {
    alignSelf: 'flex-start', width: '82%',
    backgroundColor: 'rgba(10, 14, 30, 0.72)', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 6,
    borderWidth: 1.5, borderColor: '#080B14', transform: [{ skewX: '-3deg' }],
  },
  emotesRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: 5, rowGap: 16, paddingTop: 8, transform: [{ skewX: '3deg' }] },
  emoteMini: {
    width: 44, height: 40, borderRadius: 8, borderWidth: 1.5, borderColor: '#0A0C10', borderBottomWidth: 2.5, borderBottomColor: '#050608',
    alignItems: 'center', justifyContent: 'flex-end', transform: [{ skewX: '-6deg' }],
  },
  heroBtnFace: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 6 },
  // the hero stands on the tile and rises out of its top edge, like the icons on the home buttons
  heroMiniImg: { width: 42, height: 46, transform: [{ skewX: '6deg' }] },
  heroBadgeImg: { width: 56, height: 58, transform: [{ skewX: '6deg' }] },
  heroLockOverlay: {
    position: 'absolute', right: 2, top: 2,
    backgroundColor: 'rgba(15,23,42,0.75)', borderRadius: 6, padding: 2,
  },
  accountWrap: { gap: 4 },
  linkedTxt: { color: '#4ADE80', fontSize: 12 },
  idBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginLeft: 8, marginRight: 20,
    backgroundColor: '#0A0E1B', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8,
    borderWidth: 1.5, borderColor: '#060810', transform: [{ skewX: '-4deg' }],
  },
  idLabel: { color: '#94A3B8', fontSize: 11 },
  idVal: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700' },
  copyIcon: { fontSize: 14 },
  homeBtn: {
    position: 'absolute', top: 6, right: -12, zIndex: 20,
    width: 86, height: 40, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    borderTopWidth: 1.5, borderLeftWidth: 1.5, borderBottomWidth: 2,
    borderTopColor: '#6E7B91', borderLeftColor: '#4A5468', borderBottomColor: '#090C12',
    overflow: 'hidden', transform: [{ skewX: '-10deg' }],
  },
  homeBtnGrad: { flex: 1, paddingRight: 14, alignItems: 'center', justifyContent: 'center' },
  homeIcon: { fontSize: 18 },
  rightScroll: { paddingTop: 22, gap: 18, paddingBottom: 20, paddingLeft: 14 },
  sectionBox: {
    backgroundColor: 'rgba(10, 14, 40, 0.42)', borderRadius: 10, paddingHorizontal: 12, paddingTop: 4, paddingBottom: 12, gap: 10,
  },
  recordSection: {
    backgroundColor: 'rgba(10, 14, 40, 0.42)', borderRadius: 10,
    paddingHorizontal: 18, paddingTop: 4, paddingBottom: 14, gap: 14, marginTop: 4,
  },
  recordTitle: { color: '#FFFFFF', fontSize: 18, textAlign: 'center', letterSpacing: 0.6, marginTop: -13, marginBottom: 2 },
  rightSecTitle: { color: '#FFFFFF', fontSize: 18, textAlign: 'center', letterSpacing: 0.6 },
  eqUnitsRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 10 },
  eqUnitCard: {
    width: 66, height: 86, borderRadius: 8, backgroundColor: '#FFFFFF',
    padding: 2.5, borderWidth: 1.5, borderBottomWidth: 2.5, borderColor: '#080B14',
  },
  eqUnitFace: {
    flex: 1, borderRadius: 5, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
  },
  eqUnitHalo: {
    position: 'absolute', top: 16, width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  eqUnitLvlWrap: {
    position: 'absolute', top: 2, right: 4, flexDirection: 'row', alignItems: 'baseline', gap: 2,
  },
  eqUnitLvlTag: { color: '#FFFFFF', fontSize: 7.5 },
  eqUnitLvl: { color: '#FFFFFF', fontSize: 12 },
  eqUnitImg: { width: 54, height: 60, marginTop: 10 },
  recordRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 38,
    backgroundColor: 'rgba(10, 14, 36, 0.78)', borderRadius: 6, paddingHorizontal: 10,
  },
  recIconWrap: { marginLeft: -18 },
  statIcon: { width: 32, height: 32 },
  recBody: { flex: 1, justifyContent: 'center' },
  recordSplit: { flexDirection: 'row', gap: 18 },
  recLabel: { color: '#CBD5E1', fontSize: 12, letterSpacing: 0.4, marginTop: -14, marginBottom: 2 },
  recVal: { color: '#FFFFFF', fontSize: 19, lineHeight: 21 },
  recEmpty: { color: '#CBD5E1', fontSize: 13, textAlign: 'center' },
  bestUnitImg: { width: 32, height: 32 },
  bestUnitName: { flex: 1, color: '#FFFFFF', fontSize: 16 },
  bestUnitMvp: { color: '#FFD03B', fontSize: 13 },
  tourneyRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, height: 42,
    backgroundColor: 'rgba(10, 14, 36, 0.78)', borderRadius: 6, paddingRight: 10, overflow: 'visible',
  },
  tourneyClip: {
    width: 72, height: '100%', borderTopLeftRadius: 6, borderBottomLeftRadius: 6, overflow: 'hidden',
  },
  tourneyRankPill: {
    width: 68, height: '100%', backgroundColor: '#3A4A8C',
    alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '-10deg' }], marginLeft: -6, paddingLeft: 6,
  },
  tourneyEmblem: { width: 34, height: 34 },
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
  custHeaderCenter: {
    position: 'absolute', top: 7, left: 0, right: 0, alignItems: 'center', zIndex: 10,
  },
  subBody: { flex: 1, flexDirection: 'row', paddingTop: 58, paddingHorizontal: 22, gap: 22 },
  subLeft: { flex: 0.4, gap: 12 },
  subRight: { flex: 0.6, gap: 12 },
  previewShieldRow: {
    flexDirection: 'row', justifyContent: 'flex-end', gap: 10, paddingRight: 18, marginTop: -8,
  },
  previewShieldSlot: {
    width: 28, height: 28, borderRadius: 6, backgroundColor: '#0A1E5E',
    borderWidth: 1.5, borderColor: '#05070E', alignItems: 'center', justifyContent: 'center',
  },
  badgeSlotOn: { backgroundColor: '#1D3F9E', borderColor: '#FACC15' },
  previewShieldPlus: { color: '#FFFFFF', fontSize: 13 },
  changeNameBtn: {
    alignSelf: 'flex-start', borderRadius: 7, borderWidth: 1.5, borderBottomWidth: 2,
    borderTopColor: '#6E7B91', borderLeftColor: '#4A5468', borderRightColor: '#090C12', borderBottomColor: '#090C12',
    overflow: 'hidden', transform: [{ skewX: '-8deg' }],
  },
  changeNameGrad: { paddingHorizontal: 16, paddingVertical: 8 },
  changeNameTxt: { color: '#FFFFFF', fontSize: 13, transform: [{ skewX: '8deg' }] },
  nameEditRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  nameInput: {
    flex: 1, backgroundColor: '#0F172A', color: '#FFFFFF', fontSize: 14, borderRadius: 8,
    paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: '#38BDF8',
  },
  nameSaveBtn: { backgroundColor: '#4DD681', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  nameSaveTxt: { color: '#FFFFFF', fontSize: 11 },
  unlockWrap: { gap: 4, marginTop: 4 },
  unlockBox: {
    backgroundColor: 'rgba(4, 10, 32, 0.45)', borderRadius: 10, padding: 14, minHeight: 74,
  },
  unlockHint: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },
  tabRow: { flexDirection: 'row', gap: 10 },
  tabBtn: {
    flex: 1, borderRadius: 7, borderWidth: 1.5, borderBottomWidth: 2.5,
    borderColor: '#2563EB', borderBottomColor: '#090C12',
    overflow: 'hidden', transform: [{ skewX: '-8deg' }],
  },
  tabBtnActive: { borderColor: '#7DD3FC', borderBottomColor: '#090C12' },
  tabGrad: { paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  tabTxt: { color: '#FFFFFF', fontSize: 13, letterSpacing: 0.4, transform: [{ skewX: '8deg' }] },
  gridWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingTop: 6, paddingBottom: 20 },
  avItem: {
    width: 72, height: 72, borderRadius: 10, backgroundColor: '#1E293B',
    borderWidth: 2, borderColor: '#090C12', justifyContent: 'center', alignItems: 'center',
  },
  avItemActive: { borderColor: '#4DD681', borderWidth: 2.5 },
  avItemLocked: { opacity: 0.48, backgroundColor: '#0F172A' },
  avCheckBadge: {
    position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#4DD681', borderWidth: 2, borderColor: '#0A0D14',
    alignItems: 'center', justifyContent: 'center',
  },
  premDivider: {
    width: '100%', flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 4,
  },
  premLine: { flex: 1, height: 1.5, backgroundColor: 'rgba(148, 163, 184, 0.3)' },
  premTitle: { color: '#FFFFFF', fontSize: 12 },
  avImg: { width: 54, height: 54 },
  bannerPick: { width: '47%', height: 54, borderRadius: 10, borderWidth: 2, borderColor: '#334155', justifyContent: 'flex-end' },
  bannerPickTried: { borderColor: '#FFD23F', borderWidth: 2.5 },
  bannerPickName: { color: '#FFFFFF', fontSize: 12, marginLeft: 7, marginBottom: 4 },
  bannerPrice: {
    position: 'absolute', top: 4, right: 4, flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: 'rgba(8, 14, 38, 0.78)', borderRadius: 7, paddingHorizontal: 6, paddingVertical: 2,
  },
  bannerPriceTxt: { color: '#FFFFFF', fontSize: 11.5 },
  gemCount: { position: 'absolute', top: 14, left: 24, zIndex: 10, flexDirection: 'row', alignItems: 'center', gap: 5 },
  gemCountTxt: { color: '#FFFFFF', fontSize: 16 },
  buyBox: { alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 10 },
  buyBtn: { alignSelf: 'stretch', borderRadius: 8, overflow: 'hidden' },
  buyBtnFill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 7 },
  buyTxt: { color: '#FFFFFF', fontSize: 16 },
  buyHint: { color: '#CBD5E1', fontSize: 11.5 },
  buyHintRed: { color: '#FF9A8A' },
  badgeItem: {
    width: 72, height: 72, borderRadius: 10, backgroundColor: '#1E293B',
    borderWidth: 2, borderColor: '#090C12',
    justifyContent: 'center', alignItems: 'center', gap: 3,
  },
  badgeTxt: { color: '#FFFFFF', fontSize: 13 },
  heroPickerRoot: { flexDirection: 'column', paddingTop: 12, paddingHorizontal: 40, paddingBottom: 16, gap: 12, alignItems: 'center' },
  heroTopSlantBar: {
    position: 'absolute', top: -18, left: -20, right: -20, height: 32,
    backgroundColor: '#05070E', transform: [{ rotate: '-0.8deg' }],
  },
  heroPickerBackBtn: {
    position: 'absolute', top: 6, right: -12, zIndex: 20,
    width: 86, height: 38, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    borderTopWidth: 1.5, borderLeftWidth: 1.5, borderBottomWidth: 2,
    borderTopColor: '#6E7B91', borderLeftColor: '#4A5468', borderBottomColor: '#090C12',
    overflow: 'hidden', transform: [{ skewX: '-10deg' }],
  },
  heroHeaderCenter: { alignItems: 'center', gap: 4, marginTop: 2 },
  heroMainTitle: { color: '#FFFFFF', fontSize: 27, letterSpacing: 1.2 },
  emoteSub: { color: '#E2E8F0', fontSize: 13 },
  emoteEquippedRow: { flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: 10 },
  emoteSlot: {
    width: 64, height: 50, borderRadius: 10, borderWidth: 1.5, borderColor: '#0A0C10', borderBottomWidth: 2.5, borderBottomColor: '#050608',
    justifyContent: 'flex-end', alignItems: 'center', transform: [{ skewX: '-6deg' }],
  },
  emoteSlotEmpty: {
    backgroundColor: 'rgba(15, 23, 42, 0.55)', borderColor: 'rgba(148, 163, 184, 0.4)', borderStyle: 'dashed',
    borderBottomWidth: 2, borderBottomColor: 'rgba(148, 163, 184, 0.4)', justifyContent: 'center',
  },
  emoteEmptyPlus: { color: 'rgba(148, 163, 184, 0.55)', fontSize: 16, fontWeight: '900' },
  emotePoolBox: {
    flex: 1, alignSelf: 'stretch', backgroundColor: 'rgba(4, 10, 32, 0.42)', borderRadius: 14,
    paddingVertical: 14, paddingHorizontal: 20, alignItems: 'center', gap: 12,
  },
  heroPoolTitle: { color: '#FFFFFF', fontSize: 15, letterSpacing: 0.4 },
  emotePoolGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 12, rowGap: 22, paddingTop: 16, paddingBottom: 10, paddingHorizontal: 6 },
  heroPickTile: {
    width: 68, height: 54, borderRadius: 10, borderWidth: 1.5, borderColor: '#0A0C10', borderBottomWidth: 2.5, borderBottomColor: '#050608',
    alignItems: 'center', justifyContent: 'flex-end', transform: [{ skewX: '-6deg' }],
  },
  heroPickTileLocked: { opacity: 0.45 },
  heroPickTileActive: { borderColor: '#4DD681', borderBottomColor: '#15803D' },
  heroPickImg: { width: 56, height: 60, transform: [{ skewX: '6deg' }] },
  heroCheckBadge: {
    position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#4DD681', borderWidth: 2, borderColor: '#0A0D14',
    alignItems: 'center', justifyContent: 'center', transform: [{ skewX: '6deg' }],
  },
  heroCheckTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
} as const;
