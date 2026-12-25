import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, View, useWindowDimensions } from 'react-native';
import { AppText as Text } from './GameText';
import Svg, { Defs, LinearGradient as SvgGradient, Polygon, Stop } from 'react-native-svg';
import { AmmoType, CrewMemberSpec } from '../types/game';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { NATIVE_DRIVER } from '../utils/animation';
import { HERO_ICONS } from '../features/units/heroIcons';
import { IconLabel } from './MenuIcons';

export const CREW_PORTRAITS: Record<AmmoType, any> = {
  iron_ball: require('../../assets/heroes/castle/crew_iron_ball.webp'),
  goblin_bomber: require('../../assets/heroes/castle/crew_goblin_bomber.webp'),
  archer: require('../../assets/heroes/castle/crew_archer.webp'),
  wizard: require('../../assets/heroes/castle/crew_wizard.webp'),
  frost_golem: require('../../assets/heroes/castle/crew_frost_golem.webp'),
  pyro_drake: require('../../assets/heroes/castle/crew_pyro_drake.webp'),
  venomfin_reaver: require('../../assets/heroes/castle/crew_venomfin_reaver.webp'),
  kraken_corsair: require('../../assets/heroes/castle/crew_kraken_corsair.webp'),
  lurefin_siren: require('../../assets/heroes/castle/crew_lurefin_siren.webp'),
  scrap_raider: require('../../assets/heroes/madmax/crew_scrap_raider.webp'),
  frost_wastelander: require('../../assets/heroes/madmax/crew_frost_wastelander.webp'),
  crystal_breaker: require('../../assets/heroes/madmax/crew_crystal_breaker.webp'),
  lava_forged: require('../../assets/heroes/madmax/crew_lava_forged.webp'),
  wasteland_chief: require('../../assets/heroes/madmax/crew_wasteland_chief.webp'),
  ice_pickaxer: require('../../assets/heroes/madmax/crew_ice_pickaxer.webp'),
  arctic_harpooner: require('../../assets/heroes/madmax/crew_arctic_harpooner.webp'),
  frost_brawler: require('../../assets/heroes/madmax/crew_frost_brawler.webp'),
  steam_juggernaut: require('../../assets/heroes/madmax/crew_steam_juggernaut.webp'),
  drill_miner: require('../../assets/heroes/madmax/crew_drill_miner.webp'),
  crystal_miner: require('../../assets/heroes/madmax/crew_crystal_miner.webp'),
  sonic_striker: require('../../assets/heroes/madmax/crew_sonic_striker.webp'),
  iron_bastion: require('../../assets/heroes/madmax/crew_iron_bastion.webp'),
  plasma_gunner: require('../../assets/heroes/madmax/crew_plasma_gunner.webp'),
  amethyst_mage: require('../../assets/heroes/madmax/crew_amethyst_mage.webp'),
  scrap_cleaver: require('../../assets/heroes/madmax/crew_scrap_cleaver.webp'),
  chain_hooker: require('../../assets/heroes/madmax/crew_chain_hooker.webp'),
  magma_blaster: require('../../assets/heroes/madmax/crew_magma_blaster.webp'),
  forge_hammer: require('../../assets/heroes/madmax/crew_forge_hammer.webp'),
  molten_caster: require('../../assets/heroes/madmax/crew_molten_caster.webp'),
  crome_prophet: require('../../assets/heroes/madmax/crew_crome_prophet.webp'),
  dune_stalker: require('../../assets/heroes/madmax/crew_dune_stalker.webp'),
  water_keeper: require('../../assets/heroes/madmax/crew_water_keeper.webp'),
  magnet_scavenger: require('../../assets/heroes/madmax/crew_magnet_scavenger.webp'),
  wardrum_bruiser: require('../../assets/heroes/madmax/crew_wardrum_bruiser.webp'),
  cactus_gunslinger: require('../../assets/heroes/castle/crew_cactus_gunslinger.webp'),
  harpy_warrior: require('../../assets/heroes/castle/crew_harpy_warrior.webp'),
  lava_golem: require('../../assets/heroes/castle/crew_lava_golem.webp'),
  mantis_blade: require('../../assets/heroes/castle/crew_mantis_blade.webp'),
  mummy_pharaoh: require('../../assets/heroes/castle/crew_mummy_pharaoh.webp'),
  pumpkin_scarecrow: require('../../assets/heroes/castle/crew_pumpkin_scarecrow.webp'),
  scorpion_queen: require('../../assets/heroes/castle/crew_scorpion_queen.webp'),
  sea_queen: require('../../assets/heroes/castle/crew_sea_queen.webp'),
  sea_witch: require('../../assets/heroes/castle/crew_sea_witch.webp'),
  serpent_harpy: require('../../assets/heroes/castle/crew_serpent_harpy.webp'),
  snail_warrior: require('../../assets/heroes/castle/crew_snail_warrior.webp'),
};


interface VsMatchupBannerProps {
  playerName: string;
  playerAvatar: AmmoType;
  playerTrophies: number;
  enemyName: string;
  enemyTrophies: number;
  arenaName: string;
  strengthLabel?: string;
  strengthColor?: string;
  /** How this enemy fights, e.g. "Sniper" + "Aims at your heroes". */
  styleLabel?: string;
  styleHint?: string;
  /** Bonus goal of this battle with its reward. */
  goalText?: string;
  playerCrew: CrewMemberSpec[];
  enemyCrew: CrewMemberSpec[];
  onDone: () => void;
}

// Split VS screen shown once both tanks have rolled in: the battle stays visible under a
// blue (you) / red (enemy) tint split by a slanted black line, with a VS badge slammed in
// the middle and each side's name plate and heroes on top.
export const VsMatchupBanner: React.FC<VsMatchupBannerProps> = ({
  playerName,
  playerAvatar,
  playerTrophies,
  enemyName,
  enemyTrophies,
  arenaName,
  strengthLabel,
  strengthColor = '#38bdf8',
  styleLabel,
  styleHint,
  goalText,
  playerCrew,
  enemyCrew,
  onDone,
}) => {
  const { s, fs } = useResponsive();
  const win = useWindowDimensions();
  // Size of the battle area this overlay actually covers (can differ from the window,
  // e.g. web frames / notches): measured, so the tint always reaches every edge.
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const W = Math.ceil(box?.w ?? win.width) + 2;
  const H = Math.ceil(box?.h ?? win.height) + 2;
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);

  const opacity = useRef(new Animated.Value(1)).current;
  const leftSlide = useRef(new Animated.Value(-1)).current;
  const rightSlide = useRef(new Animated.Value(1)).current;
  const lineGrow = useRef(new Animated.Value(0)).current;
  const vsScale = useRef(new Animated.Value(3)).current;
  const vsOpacity = useRef(new Animated.Value(0)).current;
  const plateDrop = useRef(new Animated.Value(0)).current;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(leftSlide, { toValue: 0, duration: 260, useNativeDriver: NATIVE_DRIVER }),
      Animated.timing(rightSlide, { toValue: 0, duration: 260, useNativeDriver: NATIVE_DRIVER }),
      Animated.sequence([
        Animated.delay(180),
        Animated.timing(lineGrow, { toValue: 1, duration: 180, useNativeDriver: NATIVE_DRIVER }),
      ]),
      Animated.sequence([
        Animated.delay(260),
        Animated.parallel([
          Animated.timing(vsOpacity, { toValue: 1, duration: 90, useNativeDriver: NATIVE_DRIVER }),
          Animated.spring(vsScale, { toValue: 1, friction: 4.2, tension: 170, useNativeDriver: NATIVE_DRIVER }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(320),
        Animated.spring(plateDrop, { toValue: 1, friction: 6, tension: 120, useNativeDriver: NATIVE_DRIVER }),
      ]),
    ]).start();

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      onDoneRef.current();
    };
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 300, useNativeDriver: NATIVE_DRIVER }).start(finish);
    }, 1650);
    const fallback = setTimeout(finish, 2400);
    return () => {
      clearTimeout(timer);
      clearTimeout(fallback);
    };
  }, [leftSlide, lineGrow, opacity, plateDrop, rightSlide, vsOpacity, vsScale]);

  // Slanted split: top edge a little right of centre, bottom edge a little left.
  const topX = W * 0.535;
  const botX = W * 0.465;
  const line = Math.max(8, W * 0.012);
  const plateY = plateDrop.interpolate({ inputRange: [0, 1], outputRange: [-s(90), 0] });

  // Every hero is shown (a rig can carry 25): cards shrink and wrap into up to 3 rows.
  const crewMaxW = W * 0.4;
  const most = Math.max(1, playerCrew.length, enemyCrew.length);
  let cardW = 38;
  let cardGap = 5;
  for (; cardW > 20; cardW -= 1) {
    cardGap = cardW < 28 ? 3 : 5;
    const perRow = Math.max(1, Math.floor((crewMaxW + cardGap) / (cardW + cardGap)));
    if (Math.ceil(most / perRow) <= 3) break;
  }
  const cardH = Math.round(cardW * 1.1);
  const crewRow = (crew: CrewMemberSpec[], alignRight: boolean) => (
    <View style={[styles.crewRow, alignRight && styles.rowReverse, { maxWidth: crewMaxW, gap: cardGap }]}>
      {crew.map((c, i) => (
        <View
          key={`${c.id}_${i}`}
          style={[
            styles.crewCard,
            alignRight ? styles.crewCardRed : styles.crewCardBlue,
            { width: cardW, height: cardH, borderRadius: Math.max(5, cardW * 0.2), borderWidth: cardW < 28 ? 1.5 : 2.5 },
          ]}
        >
          <Image source={HERO_ICONS[c.ammo]} style={{ width: cardW - 4, height: cardW - 4 }} resizeMode="contain" />
          {cardW >= 28 && <Text style={styles.crewLvl}>LVL {c.level ?? 1}</Text>}
        </View>
      ))}
    </View>
  );

  return (
    <Animated.View
      style={[styles.overlay, { opacity }]}
      pointerEvents="none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (!box || Math.abs(box.w - width) > 1 || Math.abs(box.h - height) > 1) setBox({ w: width, h: height });
      }}
    >
      {/* Blue half (you) */}
      <Animated.View
        style={[styles.fill, { transform: [{ translateX: Animated.multiply(leftSlide, W * 0.6) }] }]}
      >
        <Svg width={W} height={H} style={styles.svgAt}>
          <Defs>
            <SvgGradient id="vsBlue" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#3b82f6" stopOpacity="0.62" />
              <Stop offset="1" stopColor="#1e3a8a" stopOpacity="0.38" />
            </SvgGradient>
          </Defs>
          <Polygon points={`0,0 ${topX},0 ${botX},${H} 0,${H}`} fill="url(#vsBlue)" />
        </Svg>
      </Animated.View>
      {/* Red half (enemy) */}
      <Animated.View
        style={[styles.fill, { transform: [{ translateX: Animated.multiply(rightSlide, W * 0.6) }] }]}
      >
        <Svg width={W} height={H} style={styles.svgAt}>
          <Defs>
            <SvgGradient id="vsRed" x1="1" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#ef4444" stopOpacity="0.6" />
              <Stop offset="1" stopColor="#7f1d1d" stopOpacity="0.38" />
            </SvgGradient>
          </Defs>
          <Polygon points={`${topX},0 ${W},0 ${W},${H} ${botX},${H}`} fill="url(#vsRed)" />
        </Svg>
      </Animated.View>
      {/* Slanted black divider */}
      <Animated.View style={[styles.fill, { opacity: lineGrow, transform: [{ scaleY: lineGrow }] }]}>
        <Svg width={W} height={H} style={styles.svgAt}>
          <Polygon
            points={`${topX - line / 2},0 ${topX + line / 2},0 ${botX + line / 2},${H} ${botX - line / 2},${H}`}
            fill="#09090b"
          />
        </Svg>
      </Animated.View>

      {/* Name plates + heroes */}
      <Animated.View style={[styles.plateLeft, { transform: [{ translateY: plateY }] }]}>
        <View style={[styles.plate, styles.plateBlue]}>
          <View style={[styles.avatar, styles.avatarBlue]}>
            <Image source={HERO_ICONS[playerAvatar]} style={styles.avatarImg} resizeMode="contain" />
          </View>
          <View style={styles.plateText}>
            <Text style={styles.nameText} numberOfLines={1}>{playerName}</Text>
            <IconLabel icon="trophy" size={s(14)} textStyle={styles.trophyText}>{playerTrophies}</IconLabel>
          </View>
        </View>
        {crewRow(playerCrew, false)}
      </Animated.View>
      <Animated.View style={[styles.plateRight, { transform: [{ translateY: plateY }] }]}>
        <View style={[styles.plate, styles.plateRed, styles.rowReverse]}>
          <View style={[styles.avatar, styles.avatarRed]}>
            <Image source={HERO_ICONS[enemyCrew[0]?.ammo ?? 'goblin_bomber']} style={styles.avatarImg} resizeMode="contain" />
          </View>
          <View style={[styles.plateText, styles.alignEnd]}>
            <Text style={styles.nameText} numberOfLines={1}>{enemyName}</Text>
            <IconLabel icon="trophy" size={s(14)} textStyle={styles.trophyText}>{enemyTrophies}</IconLabel>
          </View>
        </View>
        {crewRow(enemyCrew, true)}
        {styleLabel ? (
          <View style={styles.stylePill}>
            <Text style={styles.styleName}>{styleLabel.toUpperCase()}</Text>
            {styleHint ? <Text style={styles.styleHint}>{styleHint}</Text> : null}
          </View>
        ) : null}
      </Animated.View>

      {/* VS badge */}
      <Animated.View
        style={[
          styles.vsWrap,
          { opacity: vsOpacity, transform: [{ scale: vsScale }, { rotate: '-7deg' }] },
        ]}
      >
        <View style={styles.vsBar} />
        <Text style={styles.vsText}>VS</Text>
      </Animated.View>

      {/* Arena + match strength */}
      <Animated.View style={[styles.bottomInfo, { opacity: vsOpacity }]}>
        <Text style={styles.arenaText} numberOfLines={1}>{arenaName}</Text>
        {strengthLabel ? (
          <View style={[styles.strengthPill, { borderColor: strengthColor }]}>
            <Text style={[styles.strengthText, { color: strengthColor }]}>
              {strengthLabel.toUpperCase()} MATCH
            </Text>
          </View>
        ) : null}
        {goalText ? (
          <View style={styles.goalPill}>
            <Text style={styles.goalText} numberOfLines={1}>{`BONUS: ${goalText}`}</Text>
          </View>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
};

const RAW_STYLES = {
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 40,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  // 1px overdraw on every side so no hairline of the battle shows at the edges
  svgAt: { position: 'absolute', top: -1, left: -1 },
  rowReverse: {
    flexDirection: 'row-reverse',
  },
  alignEnd: {
    alignItems: 'flex-end',
  },
  plateLeft: {
    position: 'absolute',
    top: 10,
    left: 14,
    gap: 6,
    alignItems: 'flex-start',
  },
  plateRight: {
    position: 'absolute',
    top: 10,
    right: 14,
    gap: 6,
    alignItems: 'flex-end',
  },
  plate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    minWidth: 170,
    maxWidth: 230,
  },
  plateBlue: {
    backgroundColor: '#1d4ed8',
  },
  plateRed: {
    backgroundColor: '#b91c1c',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 9,
    borderWidth: 2.5,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarBlue: {
    backgroundColor: '#0f172a',
    borderColor: '#7dd3fc',
  },
  avatarRed: {
    backgroundColor: '#450a0a',
    borderColor: '#fca5a5',
  },
  avatarImg: {
    width: 40,
    height: 40,
  },
  plateText: {
    flexShrink: 1,
    gap: 1,
  },
  nameText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '900',
  },
  trophyText: {
    color: '#fde047',
    fontSize: 14,
    fontWeight: '900',
  },
  crewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  crewCard: {
    width: 38,
    height: 42,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  crewCardBlue: {
    backgroundColor: '#bfdbfe',
  },
  crewCardRed: {
    backgroundColor: '#fecaca',
  },
  crewLvl: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    textAlign: 'center',
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '900',
    backgroundColor: 'rgba(9,9,11,0.7)',
  },
  vsWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  vsBar: {
    position: 'absolute',
    width: 170,
    height: 66,
    backgroundColor: '#09090b',
    transform: [{ skewX: '-14deg' }],
    shadowColor: '#000',
    shadowOpacity: 0.6,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  vsText: {
    color: '#ffffff',
    fontSize: 58,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1,
  },
  bottomInfo: {
    position: 'absolute',
    bottom: 12,
    alignItems: 'center',
    gap: 4,
  },
  arenaText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 1,
  },
  goalPill: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8, borderWidth: 2, borderColor: '#B5F5A8', backgroundColor: '#2E8B3A' },
  goalText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  stylePill: {
    alignSelf: 'flex-end', alignItems: 'flex-end', marginTop: 4, paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 8, borderWidth: 2, borderColor: '#FFB9B0', backgroundColor: '#A3271F',
  },
  styleName: { color: '#FFC21A', fontSize: 13, fontWeight: '900', letterSpacing: 0.6 },
  styleHint: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  strengthPill: {
    backgroundColor: 'rgba(9, 9, 11, 0.85)',
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  strengthText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
} as const;
