import React, { useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { BATTLE_POWERS_ON, GEM_PACKS, GemPack, MONEY_PACKS, MoneyPack, POWER_PACKS, PowerPack } from '../features/economy/gemShop';
import { Later } from './Later';
import { useWallet } from '../store/walletStore';
import { NATIVE_DRIVER } from '../utils/animation';
import { formatAmount } from '../utils/formatAmount';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { NoticePopup } from './GamePopup';
import { HudStrokeText as OutlineText } from './GameText';
import { CoinIcon, GemIcon, ICON_IMAGES, WoodIcon } from './MenuIcons';
import { PowerIcon } from './PowerIcons';
import { RewardFlyLayer, useRewardFly, ViewNode } from './RewardFly';
import { TouchableOpacity } from './SoundTouchable';

export type ShopTab = 'gems' | 'coins' | 'wood' | 'powers';
type Pack = MoneyPack | GemPack | PowerPack;
type Styles = typeof RAW_STYLES;

const TABS: { id: ShopTab; label: string }[] = [
  { id: 'gems', label: 'Gems' },
  { id: 'coins', label: 'Coins' },
  { id: 'wood', label: 'Wood' },
  ...(BATTLE_POWERS_ON ? [{ id: 'powers' as const, label: 'Powers' }] : []),
];
const COUNTERS = ['coins', 'wood', 'gems'] as const;

// tabs as on the castle page, counters as on the home page
const TAB_ON = ['#FFE06A', '#F7BE27'] as const;
const TAB_OFF = ['#252934', '#12151C'] as const;
const COUNTER_BG = ['#154763', '#0D2D42'] as const;

/** Card colours, small pack to big pack; the hero cards' rarity colours with two steps added. */
const LOOKS = {
  orange: { frame: '#F0B26A', lip: '#6E3512', art: ['#E8A867', '#9A5424'] },
  green: { frame: '#B9F08A', lip: '#1F5E12', art: ['#9CE47A', '#4DAA40'] },
  blue: { frame: '#8FD3FF', lip: '#143B80', art: ['#6CC3FF', '#2260C9'] },
  purple: { frame: '#DDB5FF', lip: '#43208A', art: ['#C08BFF', '#6A34C8'] },
  red: { frame: '#FFB0A0', lip: '#7A1A16', art: ['#FF7A5C', '#B92A26'] },
  gold: { frame: '#FFE79A', lip: '#8A4A08', art: ['#FFDC62', '#E2861A'] },
} as const;
type Look = (typeof LOOKS)[keyof typeof LOOKS];
const looksFor = (count: number): Look[] =>
  count > 3
    ? [LOOKS.orange, LOOKS.green, LOOKS.blue, LOOKS.purple, LOOKS.red, LOOKS.gold]
    : [LOOKS.blue, LOOKS.purple, LOOKS.gold];

/** Where the icons of a pile lie (from the middle, design units), back to front: a bigger pack is a bigger pile. */
const PILES: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0]],
  [[-13, -4], [13, 4]],
  [[0, -14], [-17, 8], [17, 8]],
  [[0, -19], [-21, -2], [21, -2], [0, 13]],
  [[-14, -14], [14, -14], [-25, 8], [25, 8], [0, 12]],
  [[0, -21], [-17, -10], [17, -10], [-27, 10], [27, 10], [0, 14]],
];

const GEM_PRICE = ['#B873FF', '#7430DC'] as const;
const MONEY_PRICE = ['#A6EC70', '#62C042'] as const;
const OFF_PRICE = ['#8A93A8', '#5E667A'] as const;

const withCommas = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');

function GoodsIcon({ kind, size }: { kind: Pack['kind']; size: number }) {
  if (kind === 'gems') return <GemIcon size={size} />;
  if (kind === 'coins') return <CoinIcon size={size} />;
  if (kind === 'wood') return <WoodIcon size={size} />;
  return <PowerIcon kind={kind} size={size} />;
}

function GoodsPile({ kind, count }: { kind: Pack['kind']; count: number }) {
  const { s } = useResponsive();
  const spots = PILES[Math.min(count, PILES.length) - 1];
  const size = s(count === 1 ? 58 : 40);
  return (
    <View style={{ width: s(94), height: s(72) }}>
      {spots.map(([x, y], i) => (
        <View key={i} style={{ position: 'absolute', left: s(47) + s(100) * (x / 100) - size / 2, top: s(36) + s(100) * (y / 100) - size / 2 }}>
          <GoodsIcon kind={kind} size={size} />
        </View>
      ))}
    </View>
  );
}

/** The game font has no ₹, so it is drawn. */
function RupeeIcon({ size }: { size: number }) {
  const d = 'M 5,4 H 19 M 5,9.5 H 19 M 5,4 H 9 C 16.5,4 16.5,15 9,15 H 5.5 L 14.5,22';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 26">
      <Path d={d} fill="none" stroke="#1B1410" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={d} fill="none" stroke="#FFFFFF" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** One pack. Bought: the card pops and flashes, and `onBought` gets its icon (the goods fly from there). */
function PackTile({ pack: p, look, pile, owned, afford, styles, onPress, onBought }: {
  pack: Pack;
  look: Look;
  /** Icons in its pile. */
  pile: number;
  owned: number | null;
  /** False: grey price (a tap still calls onPress). */
  afford: boolean;
  styles: Styles;
  onPress: () => void;
  onBought?: (icon: ViewNode | null) => void;
}) {
  const { s } = useResponsive();
  const icon = useRef<ViewNode>(null);
  const pop = useRef(new Animated.Value(0)).current;
  const money = 'rupees' in p;
  const power = p.kind === 'shield' || p.kind === 'bomb';

  const press = () => {
    // only celebrate when gems were really paid
    const before = useWallet.getState().gems;
    onPress();
    if (useWallet.getState().gems >= before) return;
    pop.setValue(0);
    Animated.timing(pop, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }).start();
    onBought?.(icon.current);
  };

  return (
    <Animated.View
      style={[styles.tileWrap, { transform: [{ scale: pop.interpolate({ inputRange: [0, 0.2, 0.5, 0.75, 1], outputRange: [1, 0.93, 1.08, 0.98, 1] }) }] }]}
    >
      <TouchableOpacity
        style={[styles.tile, { borderColor: look.frame, borderBottomColor: look.lip, backgroundColor: look.art[1] }]}
        activeOpacity={0.85}
        onPress={press}
        accessibilityRole="button"
        accessibilityLabel={`${p.amount} ${p.kind} for ${money ? `${p.rupees} rupees` : `${p.gems} gems`}`}
      >
        <LinearGradient colors={look.art} style={StyleSheet.absoluteFill} />
        {/* light falling across the card */}
        <View style={[styles.beam, styles.beamWide]} />
        <View style={[styles.beam, styles.beamThin]} />
        <View style={styles.tileBody}>
          <View ref={icon} collapsable={false} style={styles.unskew}>
            <GoodsPile kind={p.kind} count={pile} />
          </View>
          <View style={[styles.unskew, styles.amountBox]}>
            <OutlineText style={styles.amount} strokeWidth={s(1.7)} numberOfLines={1}>{power ? `x${p.amount}` : withCommas(p.amount)}</OutlineText>
            <OutlineText style={styles.kind} strokeWidth={s(1.1)}>{owned !== null ? `HAVE ${owned}` : p.kind.toUpperCase()}</OutlineText>
          </View>
        </View>
        <LinearGradient colors={money ? MONEY_PRICE : afford ? GEM_PRICE : OFF_PRICE} style={[styles.price, { borderColor: money ? '#D3FFA6' : afford ? '#E3C4FF' : '#B4BCCD' }]}>
          <View style={styles.priceRow}>
            {money ? <RupeeIcon size={s(17)} /> : <GemIcon size={s(20)} />}
            <OutlineText style={styles.priceText} strokeWidth={s(1.4)}>{withCommas(money ? p.rupees : p.gems)}</OutlineText>
          </View>
        </LinearGradient>
        <Animated.View
          pointerEvents="none"
          style={[styles.flash, { opacity: pop.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.55, 0] }) }]}
        />
      </TouchableOpacity>
      {p.tag ? (
        <View style={styles.tag} pointerEvents="none">
          <OutlineText style={styles.tagText} strokeWidth={s(1)}>{p.tag}</OutlineText>
        </View>
      ) : null}
    </Animated.View>
  );
}

interface ShopProps {
  /** The section it opens on (null = closed). */
  open: ShopTab | null;
  gems: number;
  powerInv: { shield: number; bomb: number };
  onBuyGemPack?: (pack: GemPack) => void;
  onBuyPowerPack?: (pack: PowerPack) => void;
  onClose: () => void;
}

interface PageProps extends Omit<ShopProps, 'open'> {
  tab: ShopTab;
  setTab: (tab: ShopTab) => void;
  soon: MoneyPack | null;
  setSoon: (pack: MoneyPack | null) => void;
}

/** Mounted only while the shop is open, so closing it also drops goods still in the air. */
const ShopPage: React.FC<PageProps> = ({ tab, setTab, soon, setSoon, gems, powerInv, onBuyGemPack, onBuyPowerPack, onClose }) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const coins = useWallet((w) => w.coins);
  const wood = useWallet((w) => w.wood);
  const { root, counters, bump, pending, fly, flights, endFlight } = useRewardFly();
  const have = { coins, wood, gems };

  const tile = (p: Pack, look: Look, pile: number) => {
    const card = { look, pile, styles };
    // TODO(payments): start the store purchase here. Give nothing until it is confirmed.
    if ('rupees' in p) return <PackTile key={p.id} pack={p} {...card} owned={null} afford onPress={() => setSoon(p)} />;
    const afford = gems >= p.gems;
    const needGems = () => setTab('gems');
    if (p.kind === 'shield' || p.kind === 'bomb') {
      const pack = p as PowerPack;
      return <PackTile key={p.id} pack={p} {...card} owned={powerInv[pack.kind]} afford={afford} onPress={afford ? () => onBuyPowerPack?.(pack) : needGems} />;
    }
    const pack = p as GemPack;
    return (
      <PackTile
        key={p.id} pack={p} {...card} owned={null} afford={afford}
        onPress={afford ? () => onBuyGemPack?.(pack) : needGems}
        onBought={(icon) => { void fly({ [pack.kind]: pack.amount }, icon); }}
      />
    );
  };

  const section = (title: string, icon: React.ReactNode, packs: Pack[], perRow = 3) => {
    const looks = looksFor(packs.length);
    const rows: Pack[][] = [];
    for (let i = 0; i < packs.length; i += perRow) rows.push(packs.slice(i, i + perRow));
    return (
      <View>
        <View style={styles.sectionHead}>
          <View style={styles.sectionPlate}>
            <View style={styles.sectionInner}>
              {icon}
              <OutlineText style={styles.sectionTitle} strokeWidth={s(1.4)}>{title}</OutlineText>
            </View>
          </View>
          <LinearGradient colors={['#F2B632', 'rgba(242,182,50,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.sectionLine} />
        </View>
        <View style={styles.rows}>
          {rows.map((row, r) => (
            <View key={row[0].id} style={styles.row}>
              {row.map((p, c) => tile(p, looks[Math.min(r * perRow + c, looks.length - 1)], r * perRow + c + 1))}
            </View>
          ))}
        </View>
      </View>
    );
  };
  const forGems = <GemIcon size={s(20)} />;
  const forMoney = <RupeeIcon size={s(16)} />;

  return (
    <View ref={root} collapsable={false} style={styles.root}>
      <View style={StyleSheet.absoluteFill}>
        <Image source={require('../../assets/backgrounds/home_bg_lava_dock.webp')} style={StyleSheet.absoluteFill} resizeMode="cover" blurRadius={3} />
        <LinearGradient colors={['rgba(33, 42, 86, 0.72)', 'rgba(19, 25, 58, 0.9)']} style={StyleSheet.absoluteFill} />
      </View>

      <View style={styles.topBar}>
        <Image source={ICON_IMAGES.bonusChest} style={styles.titleIcon} resizeMode="contain" />
        <OutlineText style={styles.title} strokeWidth={s(1.8)}>SHOP</OutlineText>
        <View style={styles.counters}>
          {COUNTERS.map((key) => (
            <TouchableOpacity key={key} style={styles.res} activeOpacity={0.85} onPress={() => setTab(key)} accessibilityRole="button" accessibilityLabel={`Get more ${key}`}>
              <LinearGradient colors={COUNTER_BG} style={styles.resBg} />
              <Animated.View style={[styles.resIcon, { transform: [{ scale: bump[key] }] }]}>
                <View ref={counters[key]} collapsable={false}>
                  <GoodsIcon kind={key} size={s(32)} />
                </View>
              </Animated.View>
              <OutlineText style={styles.resText} strokeWidth={s(1.4)} numberOfLines={1}>{formatAmount(have[key] - pending[key])}</OutlineText>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={styles.homeBtn} sound="back" onPress={onClose} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Close the shop">
          <LinearGradient colors={['#384152', '#1C212C']} style={styles.homeBtnGrad}>
            <Image source={ICON_IMAGES.back} style={styles.homeIcon} resizeMode="contain" />
          </LinearGradient>
        </TouchableOpacity>
      </View>

      <View style={styles.main}>
        <View style={styles.rail}>
          {TABS.map((t) => {
            const on = tab === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                style={[styles.tabBtn, on && styles.tabBtnOn]}
                activeOpacity={0.85}
                onPress={() => setTab(t.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <LinearGradient colors={on ? TAB_ON : TAB_OFF} style={styles.tabFill}>
                  <View style={styles.tabIcon}><GoodsIcon kind={t.id === 'powers' ? 'shield' : t.id} size={s(42)} /></View>
                  <OutlineText style={styles.tabText} strokeWidth={s(1.4)}>{t.label.toUpperCase()}</OutlineText>
                </LinearGradient>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* key: every section starts at its top. Coins and wood: for gems first, for money below. */}
        <ScrollView key={tab} style={styles.scroll} contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          <Later>
          {tab === 'powers' && section('BUY WITH GEMS', forGems, POWER_PACKS, 2)}
          {(tab === 'coins' || tab === 'wood') && section('BUY WITH GEMS', forGems, GEM_PACKS.filter((p) => p.kind === tab))}
          {tab !== 'powers' && section(tab === 'gems' ? 'BUY GEMS' : 'BUY WITH MONEY', forMoney, MONEY_PACKS.filter((p) => p.kind === tab))}
          {tab === 'gems' && (
            <OutlineText style={styles.note} strokeWidth={s(1)}>Free gems: daily reward and the Trophy Road.</OutlineText>
          )}
          </Later>
        </ScrollView>
      </View>

      <RewardFlyLayer flights={flights} size={s(28)} onEnd={endFlight} />
      {soon && (
        <NoticePopup
          title="Coming Soon"
          message={`${withCommas(soon.amount)} ${soon.kind} will be on sale soon. Payments are not open yet, so you have not been charged.`}
          onClose={() => setSoon(null)}
        />
      )}
    </View>
  );
};

/**
 * The shop page: gems, coins and wood for rupees; coins and wood (and battle powers, when they
 * are on) for gems. Built from the game's own looks: arena art, castle tabs, hero card colours. A full-screen Modal, so it opens over any screen and closes back to it.
 */
export const ShopScreen: React.FC<ShopProps> = ({ open, ...rest }) => {
  const [tab, setTab] = useState<ShopTab>(open ?? 'gems');
  const [soon, setSoon] = useState<MoneyPack | null>(null);
  const [openWas, setOpenWas] = useState(open);
  if (open !== openWas) {
    setOpenWas(open);
    setSoon(null);
    if (open) setTab(open);
  }
  return (
    <Modal
      visible={!!open}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={() => (soon ? setSoon(null) : rest.onClose())}
    >
      <ShopPage {...rest} tab={tab} setTab={setTab} soon={soon} setSoon={setSoon} />
    </Modal>
  );
};

// (back button as on the quests page)
const RAW_STYLES = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#1A1F3A' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingLeft: 22, height: 50, zIndex: 2 },
  titleIcon: { width: 44, height: 40 },
  title: { color: '#FFE27A', fontSize: 26, letterSpacing: 1.2, marginLeft: 8 },
  counters: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 24, marginRight: 24 },
  res: { flexDirection: 'row', alignItems: 'center', height: 30, minWidth: 98, paddingRight: 12 },
  resBg: {
    position: 'absolute', top: 1, bottom: 1, left: 0, right: 0, borderRadius: 7,
    borderWidth: 1.5, borderColor: '#6FBAD2', transform: [{ skewX: '-8deg' }],
  },
  resIcon: { marginLeft: -12 },
  resText: { flex: 1, color: '#FFFFFF', fontSize: 17, textAlign: 'center' },
  homeBtn: {
    width: 94, height: 42, marginRight: -12, borderTopLeftRadius: 6, borderBottomLeftRadius: 6,
    borderTopWidth: 1.5, borderLeftWidth: 1.5, borderBottomWidth: 3,
    borderTopColor: '#6E7B91', borderLeftColor: '#4A5468', borderBottomColor: '#4A5468',
    overflow: 'hidden', transform: [{ skewX: '-10deg' }],
  },
  homeBtnGrad: { flex: 1, paddingRight: 14, alignItems: 'center', justifyContent: 'center' },
  homeIcon: { width: 28, height: 26, transform: [{ skewX: '10deg' }] },

  main: { flex: 1, flexDirection: 'row' },
  rail: { width: 164, paddingLeft: 22, paddingTop: 14, gap: 14 },
  tabBtn: {
    height: 52, borderRadius: 10, transform: [{ skewX: '-6deg' }], backgroundColor: '#12151C',
    borderWidth: 2, borderBottomWidth: 4, borderColor: '#566178', borderBottomColor: '#333B4C',
  },
  tabBtnOn: { borderColor: '#FFF0A8', borderBottomColor: '#A87808', backgroundColor: '#F7BE27' },
  tabFill: { flex: 1, borderRadius: 7, alignItems: 'center', justifyContent: 'center', paddingLeft: 44, paddingRight: 6 },
  tabIcon: { position: 'absolute', left: 4, bottom: 5, transform: [{ skewX: '6deg' }] },
  tabText: { color: '#FFFFFF', fontSize: 17, letterSpacing: 1 },

  scroll: { flex: 1 },
  scrollBody: { paddingLeft: 24, paddingRight: 30, paddingTop: 8, paddingBottom: 14, gap: 12 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  sectionPlate: {
    height: 25, paddingHorizontal: 12, borderRadius: 5, justifyContent: 'center', backgroundColor: '#090B16',
    borderWidth: 1.5, borderColor: '#F2B632', transform: [{ skewX: '-8deg' }],
  },
  sectionInner: { flexDirection: 'row', alignItems: 'center', gap: 6, transform: [{ skewX: '8deg' }] },
  sectionTitle: { color: '#FFE27A', fontSize: 14, letterSpacing: 0.8 },
  sectionLine: { flex: 1, height: 2 },
  rows: { gap: 18 },
  row: { flexDirection: 'row', gap: 14 },
  tileWrap: { flex: 1, alignItems: 'center' },
  tile: {
    width: '100%', height: 112, borderRadius: 10, borderWidth: 2.5, borderBottomWidth: 5, overflow: 'hidden',
    transform: [{ skewX: '-4deg' }],
  },
  beam: { position: 'absolute', top: -20, bottom: -20, backgroundColor: '#FFFFFF', transform: [{ skewX: '-24deg' }] },
  beamWide: { left: '16%', width: '20%', opacity: 0.18 },
  beamThin: { left: '46%', width: '7%', opacity: 0.12 },
  tileBody: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  flash: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#FFFFFF' },
  unskew: { alignItems: 'center', transform: [{ skewX: '4deg' }] },
  amountBox: { flex: 1 },
  amount: { color: '#FFFFFF', fontSize: 25 },
  kind: { color: '#FFF0A8', fontSize: 11, letterSpacing: 0.8 },
  price: { height: 30, marginHorizontal: 8, marginBottom: 6, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 5, transform: [{ skewX: '4deg' }] },
  priceText: { color: '#FFFFFF', fontSize: 18 },
  // the hero cards' red ribbon
  tag: {
    position: 'absolute', top: -9, right: 6, zIndex: 2, height: 20, paddingHorizontal: 9, borderRadius: 5, justifyContent: 'center',
    backgroundColor: '#E5352B', borderWidth: 1.5, borderColor: '#FFFFFF', transform: [{ skewX: '-6deg' }],
  },
  tagText: { color: '#FFFFFF', fontSize: 10.5 },
  note: { color: '#D5E6EE', fontSize: 11.5, textAlign: 'center' },
});
