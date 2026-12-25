import React, { useMemo, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BATTLE_POWERS_ON, GEM_PACKS, GemPack, POWER_PACKS, PowerPack } from '../features/economy/gemShop';
import { formatAmount } from '../utils/formatAmount';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { PopupFrame } from './GamePopup';
import { HudStrokeText as OutlineText } from './GameText';
import { CoinIcon, GemIcon, WoodIcon } from './MenuIcons';
import { PowerIcon } from './PowerIcons';
import { TouchableOpacity } from './SoundTouchable';

export type GemShopTab = 'coins' | 'wood' | 'powers';
const TABS: { id: GemShopTab; label: string }[] = [
  { id: 'coins', label: 'Coins' },
  { id: 'wood', label: 'Wood' },
  ...(BATTLE_POWERS_ON ? [{ id: 'powers' as const, label: 'Powers' }] : []),
];

function GoodsIcon({ kind, size }: { kind: GemPack['kind'] | PowerPack['kind']; size: number }) {
  if (kind === 'coins') return <CoinIcon size={size} />;
  if (kind === 'wood') return <WoodIcon size={size} />;
  return <PowerIcon kind={kind} size={size} />;
}

/** Gems for coins, wood (and battle powers, when they are on). */
export const GemShopPopup: React.FC<{
  /** The tab it opens on (null = closed). */
  open: GemShopTab | null;
  gems: number;
  powerInv: { shield: number; bomb: number };
  onBuyGemPack?: (pack: GemPack) => void;
  onBuyPowerPack?: (pack: PowerPack) => void;
  onClose: () => void;
}> = ({ open, gems, powerInv, onBuyGemPack, onBuyPowerPack, onClose }) => {
  const { s, fs } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const [tab, setTab] = useState<GemShopTab>(open ?? 'coins');
  const [openWas, setOpenWas] = useState(open);
  if (open !== openWas) {
    setOpenWas(open);
    if (open) setTab(open);
  }

  const tile = (p: GemPack | PowerPack, name: string, owned: number | null, buy: () => void) => {
    const afford = gems >= p.gems;
    return (
      <View key={p.id} style={styles.tileWrap}>
        <TouchableOpacity
          style={[styles.tile, !!p.tag && styles.tileBest]}
          activeOpacity={0.85}
          disabled={!afford}
          onPress={buy}
          accessibilityRole="button"
          accessibilityLabel={`${p.amount} ${p.kind} for ${p.gems} gems`}
        >
          <LinearGradient colors={['#3D55A8', '#25336B']} style={styles.tileFill}>
            <View style={styles.unskew}>
              <GoodsIcon kind={p.kind} size={s(46)} />
              <OutlineText style={styles.amount} strokeWidth={s(1.5)}>{name}</OutlineText>
              {owned !== null && <OutlineText style={styles.owned} strokeWidth={s(1)}>{`Have ${owned}`}</OutlineText>}
            </View>
          </LinearGradient>
          <LinearGradient colors={afford ? ['#B873FF', '#7430DC'] : ['#8A93A8', '#5E667A']} style={styles.price}>
            <View style={styles.priceRow}>
              <GemIcon size={s(20)} />
              <OutlineText style={styles.priceText} strokeWidth={s(1.4)}>{String(p.gems)}</OutlineText>
            </View>
          </LinearGradient>
        </TouchableOpacity>
        {p.tag ? (
          <View style={styles.tag} pointerEvents="none">
            <OutlineText style={styles.tagText} strokeWidth={s(1)}>{p.tag}</OutlineText>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <Modal visible={!!open} transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <PopupFrame title="Gem Shop" width={480} onClose={onClose}>
          <View style={styles.body}>
            <View style={styles.topRow}>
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
                    <LinearGradient colors={on ? ['#2CB4FF', '#0265D2'] : ['#2B3A70', '#1E2950']} style={styles.tabFill}>
                      <GoodsIcon kind={t.id === 'powers' ? 'shield' : t.id} size={s(20)} />
                      <OutlineText style={[styles.tabText, !on && styles.tabTextOff]} strokeWidth={s(1.3)}>{t.label}</OutlineText>
                    </LinearGradient>
                  </TouchableOpacity>
                );
              })}
              <View style={styles.gemPill}>
                <GemIcon size={s(22)} />
                <OutlineText style={styles.gemText} strokeWidth={s(1.3)}>{formatAmount(gems)}</OutlineText>
              </View>
            </View>

            <View style={styles.grid}>
              {tab === 'powers'
                ? POWER_PACKS.map((p) => tile(p, `x${p.amount}`, powerInv[p.kind], () => onBuyPowerPack?.(p)))
                : GEM_PACKS.filter((p) => p.kind === tab).map((p) => tile(p, String(p.amount), null, () => onBuyGemPack?.(p)))}
            </View>

            <OutlineText style={styles.note} strokeWidth={s(1)}>
              {tab === 'powers' ? 'Shield & bomb stay in your stock until used in battle.' : 'Get gems from the daily reward and the Trophy Road.'}
            </OutlineText>
          </View>
        </PopupFrame>
      </View>
    </Modal>
  );
};

const RAW_STYLES = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(6,10,24,0.6)', alignItems: 'center', justifyContent: 'center' },
  body: { width: '100%', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tabBtn: {
    flex: 1, height: 36, borderRadius: 7, borderWidth: 2, borderColor: '#4A5FA8', overflow: 'hidden',
    transform: [{ skewX: '-6deg' }],
  },
  tabBtnOn: { borderColor: '#8FDBFF' },
  tabFill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  tabText: { color: '#FFFFFF', fontSize: 15 },
  tabTextOff: { color: '#B9C6EC' },
  gemPill: {
    minWidth: 84, height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 12,
    borderRadius: 7, borderWidth: 2, borderColor: '#9A63E8', backgroundColor: '#2A1C52', transform: [{ skewX: '-6deg' }],
  },
  gemText: { color: '#FFFFFF', fontSize: 16 },
  grid: { flexDirection: 'row', gap: 12, marginTop: 18 },
  tileWrap: { flex: 1, alignItems: 'center' },
  tile: {
    width: '100%', borderRadius: 9, borderWidth: 2, borderColor: '#6F88DC', overflow: 'hidden',
    transform: [{ skewX: '-4deg' }],
  },
  tileBest: { borderColor: '#FFC93C' },
  tileFill: { alignItems: 'center', justifyContent: 'center', minHeight: 100, paddingTop: 12, paddingBottom: 6 },
  unskew: { alignItems: 'center', transform: [{ skewX: '4deg' }] },
  amount: { color: '#FFE14D', fontSize: 22, marginTop: 2 },
  owned: { color: '#D5E6EE', fontSize: 10.5 },
  price: { height: 34, alignItems: 'center', justifyContent: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 5, transform: [{ skewX: '4deg' }] },
  priceText: { color: '#FFFFFF', fontSize: 18 },
  tag: {
    position: 'absolute', top: -10, zIndex: 2, height: 20, paddingHorizontal: 9, borderRadius: 5, justifyContent: 'center',
    backgroundColor: '#35B52C', borderWidth: 1.5, borderColor: '#C9FFB0', transform: [{ skewX: '-6deg' }],
  },
  tagText: { color: '#FFFFFF', fontSize: 10.5 },
  note: { color: '#D5E6EE', fontSize: 11.5, textAlign: 'center', marginTop: 10 },
});
