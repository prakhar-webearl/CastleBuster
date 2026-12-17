import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
import { AmmoType, BattleState, GadgetType } from '../types/game';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { IconLabel, ResIcon } from './MenuIcons';
import { AppText as Text, GameText } from './GameText';
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Path, Rect, Stop } from 'react-native-svg';
import { FlatFill } from './FlatFill';
import { GADGET_REFILL_GEMS } from '../features/economy/gemShop';
import { HERO_ICONS } from '../features/units/heroIcons';
import { useAim } from '../utils/aimStore';

/**
 * Hold-to-drive pedal: a flat rounded-square key with a chevron arrow; it shrinks a little
 * while held.
 */
const DriveButton: React.FC<{ dir: -1 | 1; disabled: boolean; onDrive: (dir: -1 | 0 | 1) => void }> = ({
  dir,
  disabled,
  onDrive,
}) => (
  <Pressable
    onPressIn={() => !disabled && onDrive(dir)}
    onPressOut={() => onDrive(0)}
    accessibilityRole="button"
    accessibilityLabel={dir < 0 ? 'Drive back' : 'Drive forward'}
    hitSlop={6}
    style={{ opacity: disabled ? 0.42 : 1 }}
  >
    {({ pressed }) => (
      <View style={[driveStyles.base, pressed && !disabled && driveStyles.basePressed]}>
        <View style={[driveStyles.face, pressed && !disabled && driveStyles.facePressed]}>
          <Svg width={22} height={22} viewBox="0 0 24 24">
            <Path
              d={dir < 0 ? 'M15.5 4 L7 12 L15.5 20' : 'M8.5 4 L17 12 L8.5 20'}
              stroke="#92400E"
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <Path
              d={dir < 0 ? 'M15.5 4 L7 12 L15.5 20' : 'M8.5 4 L17 12 L8.5 20'}
              stroke={pressed && !disabled ? '#fde68a' : '#ffffff'}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </View>
      </View>
    )}
  </Pressable>
);

const driveStyles = {
  base: { width: 54, height: 54 },
  basePressed: { transform: [{ scale: 0.94 }] },
  face: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: '#f59e0b',
    borderWidth: 2,
    borderColor: '#fcd34d',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    overflow: 'hidden' as const,
  },
  facePressed: { backgroundColor: '#d97706', borderColor: '#f59e0b' },
};

/** Magnifier button: "-" shows both forts, "+" goes back to your own. */
const ZoomButton: React.FC<{ zoomedOut: boolean; onPress: () => void }> = ({ zoomedOut, onPress }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={zoomedOut ? 'Zoom in' : 'Zoom out'}
    hitSlop={6}
  >
    {({ pressed }) => (
      <View style={[driveStyles.base, zoomStyles.base, pressed && driveStyles.basePressed]}>
        <View style={[driveStyles.face, zoomedOut ? zoomStyles.faceOn : zoomStyles.face]}>
          <Svg width={27} height={27} viewBox="0 0 28 28">
            <Path d="M17.5 17.5 L24 24" stroke="#075985" strokeWidth={7.5} strokeLinecap="round" />
            <Path d="M18.5 18.5 L24 24" stroke="#fbbf24" strokeWidth={4} strokeLinecap="round" />
            <Circle cx={11.5} cy={11.5} r={9.6} fill="#075985" />
            <Circle cx={11.5} cy={11.5} r={7.9} fill="#ffffff" />
            <Circle cx={11.5} cy={11.5} r={5.9} fill="#bae6fd" />
            <Path
              d={zoomedOut ? 'M8 11.5 H15 M11.5 8 V15' : 'M8 11.5 H15'}
              stroke="#075985"
              strokeWidth={2.6}
              strokeLinecap="round"
            />
          </Svg>
        </View>
      </View>
    )}
  </Pressable>
);

const zoomStyles = {
  base: { width: 48, height: 48 },
  face: { backgroundColor: '#0284c7', borderColor: '#7dd3fc' },
  faceOn: { backgroundColor: '#16a34a', borderColor: '#86efac' },
};

/** Small castle tower used next to each side's HP %. */
const CastleGlyph: React.FC<{ size: number; roof: string }> = ({ size, roof }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 1.5 18 9H6z" fill={roof} stroke="#64748B" strokeWidth={1.2} strokeLinejoin="round" />
    <Rect x={6.5} y={9} width={11} height={13} rx={1} fill="#E7E2D8" stroke="#64748B" strokeWidth={1.2} />
    <Rect x={10} y={15} width={4} height={7} rx={2} fill="#3B2A1A" />
    <Rect x={8.2} y={11} width={2.2} height={2.2} fill="#9A938A" />
    <Rect x={13.6} y={11} width={2.2} height={2.2} fill="#9A938A" />
  </Svg>
);

const CREW_PORTRAITS: Record<AmmoType, any> = {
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
};

interface BattleHUDProps {
  state: BattleState;
  /** Bonus goal of this battle; `ok` = still met. */
  goal?: { text: string; coins: number; ok: boolean };
  playerTrophies: number;
  enemyName: string;
  enemyTrophies: number;
  unitLevels?: Partial<Record<AmmoType, number>>;
  onSelectAmmo: (ammo: AmmoType) => void;
  onActivateGadget: (gadget: GadgetType) => void;
  /** Player's gems, and buying one extra shield / bomb charge with them. */
  gems?: number;
  onBuyGadget?: (gadget: GadgetType) => void;
  onMoveBoat: (dir: -1 | 0 | 1) => void;
  onToggleZoom: () => void;
  onQuit: () => void;
  sfxMuted?: boolean;
  onToggleSfx?: () => void;
}

/** Shown only until the engine reports the crew that is really in the battle. */
const AMMO_ORDER: AmmoType[] = ['iron_ball', 'goblin_bomber', 'archer', 'wizard', 'frost_golem', 'pyro_drake'];

/** Colours of the "rounds left" banner: yellow, orange, then red for the last round. */
const ROUNDS_LEFT_LOOK: Record<number, { bg: string; edge: string; text: string }> = {
  3: { bg: '#F2B705', edge: '#FFE27A', text: '#FFFFFF' },
  2: { bg: '#F27405', edge: '#FFB36B', text: '#FFFFFF' },
  1: { bg: '#E0262B', edge: '#FF8A8A', text: '#FFFFFF' },
};

/**
 * Big "3 ROUNDS LEFT" / "2 ROUNDS LEFT" / "1 ROUND LEFT" call-out when one of the last three
 * rounds starts: it pops in, holds a moment and fades away. Touches go through it.
 */
const RoundsLeftBanner: React.FC<{ round: number; maxRounds: number; over: boolean }> = ({ round, maxRounds, over }) => {
  const { s, fs } = useResponsive();
  const anim = useRef(new Animated.Value(0)).current;
  const [left, setLeft] = React.useState(0);
  useEffect(() => {
    const n = maxRounds - round + 1;
    if (over || n < 1 || n > 3) return;
    setLeft(n);
    anim.setValue(0);
    const run = Animated.sequence([
      Animated.timing(anim, { toValue: 1, duration: 320, easing: Easing.out(Easing.back(2.2)), useNativeDriver: true }),
      Animated.delay(1400),
      Animated.timing(anim, { toValue: 2, duration: 380, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]);
    run.start(({ finished }) => finished && setLeft(0));
    return () => run.stop();
  }, [round, maxRounds, over]);
  useEffect(() => {
    if (over) setLeft(0);
  }, [over]);
  if (!left) return null;
  const look = ROUNDS_LEFT_LOOK[left];
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', zIndex: 30 }]}>
      <Animated.View
        style={{
          opacity: anim.interpolate({ inputRange: [0, 0.4, 1, 2], outputRange: [0, 1, 1, 0] }),
          transform: [
            { scale: anim.interpolate({ inputRange: [0, 1, 2], outputRange: [0.4, 1, 1.12] }) },
            { translateY: anim.interpolate({ inputRange: [0, 1, 2], outputRange: [s(10), 0, -s(18)] }) },
          ],
          marginTop: -s(40),
          paddingHorizontal: s(28),
          paddingVertical: s(8),
          borderRadius: s(16),
          borderWidth: s(4),
          backgroundColor: look.bg,
          borderColor: look.edge,
          alignItems: 'center',
        }}
      >
        <GameText style={{ color: look.text, fontSize: fs(left === 1 ? 46 : 40), lineHeight: fs(left === 1 ? 52 : 46), letterSpacing: 1 }}>
          {left === 1 ? '1 ROUND LEFT' : `${left} ROUNDS LEFT`}
        </GameText>
        {left === 1 && <GameText style={{ color: '#FFE3E3', fontSize: fs(15), lineHeight: fs(18) }}>FINAL ROUND!</GameText>}
      </Animated.View>
    </View>
  );
};

const NO_CREW: NonNullable<BattleState['enemyCrew']> = [];

/** Angle and power while aiming; redraws on its own, many times a second. */
const AimNumbers: React.FC<{ style: any }> = ({ style }) => {
  const aim = useAim();
  return <Text style={style}>{`⚡ ${aim.powerPct}%   ↗ ${aim.angleDeg}°`}</Text>;
};

const useHudStyles = () => {
  const { s, fs, isSmallPhone } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  return { s, isSmallPhone, styles };
};

/** One hero card of the bottom bar. */
const CrewCard = memo<{ id: AmmoType; level: number; selected: boolean; frozen?: boolean; onSelect: (id: AmmoType) => void }>(
  ({ id, level, selected, frozen, onSelect }) => {
    const { s, isSmallPhone, styles } = useHudStyles();
    return (
      <TouchableOpacity
        style={[styles.crewCard, isSmallPhone && { width: s(42), height: s(42) }, selected && !frozen && styles.crewCardSelected]}
        onPress={() => onSelect(id)}
        disabled={frozen}
        activeOpacity={0.85}
      >
        {/* Green Checkered Background */}
        <View style={styles.checkerGrid} pointerEvents="none">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => (
            <View key={cell} style={[styles.checkerCell, { backgroundColor: cell % 2 === 0 ? '#22c55e' : '#4ade80' }]} />
          ))}
        </View>
        <Image source={HERO_ICONS[id]} style={styles.crewPortrait} resizeMode="contain" resizeMethod="resize" fadeDuration={0} />
        <Text style={styles.crewLvl}>Lvl {level}</Text>
        <View style={styles.ammoPill}>
          <Text style={styles.crewCount}>∞</Text>
        </View>
        {/* Frozen by a Frost Golem: iced over, cannot throw this turn */}
        {frozen && (
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: 'rgba(125,211,252,0.55)', borderWidth: 2, borderColor: '#e0f2fe', borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: s(18), color: '#f0f9ff' }}>❄</Text>
          </View>
        )}
        {/* 4 White Corner Selection Brackets (reference style) */}
        {selected && (
          <>
            <View style={[styles.cornerBracket, styles.cornerTL]} />
            <View style={[styles.cornerBracket, styles.cornerTR]} />
            <View style={[styles.cornerBracket, styles.cornerBL]} />
            <View style={[styles.cornerBracket, styles.cornerBR]} />
          </>
        )}
      </TouchableOpacity>
    );
  }
);

/**
 * Hero bar: every living hero of your crew, in crew order. It sits between the drive buttons
 * and the powers; a crew too big for that space (a full War Rig has 25) scrolls sideways.
 */
const CrewBar = memo<{
  ids: AmmoType[];
  /** Level of each hero of `ids`, comma separated. */
  levels: string;
  selected: AmmoType;
  /** Heroes frozen this turn, comma separated. */
  frozen: string;
  hidden: boolean;
  screenW: number;
  onSelect: (id: AmmoType) => void;
}>(({ ids, levels, selected, frozen, hidden, screenW, onSelect }) => {
  const { s, isSmallPhone, styles } = useHudStyles();
  const cardW = s(isSmallPhone ? 42 : 50);
  // a big crew sits closer together, so more of it is in view
  const gap = s(ids.length > 8 || isSmallPhone ? 6 : 12);
  const pad = s(5);
  const avail = Math.max(s(120), screenW - s(166) - s(146));
  const contentW = ids.length * (cardW + gap) - gap + pad * 2;
  const barW = Math.min(avail, contentW);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const index = ids.indexOf(selected);
  const showSelected = (animated: boolean) => {
    if (index < 0 || contentW <= barW) return;
    const x = pad + index * (cardW + gap) + cardW / 2 - barW / 2;
    scrollRef.current?.scrollTo({ x: Math.max(0, Math.min(contentW - barW, x)), animated });
  };
  // Picking a hero by tapping it on the rig brings its card into view.
  useEffect(() => showSelected(true), [selected]);
  const lvl = levels.split(',');
  const iced = frozen ? frozen.split(',') : [];
  return (
    <View style={[styles.bottomCrewBar, hidden && { opacity: 0 }]} pointerEvents={hidden ? 'none' : 'box-none'}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={contentW > barW}
        style={{ width: barW, flexGrow: 0 }}
        contentContainerStyle={[styles.crewStack, { gap, padding: pad }]}
        onContentSizeChange={() => showSelected(false)}
      >
        {ids.map((id, i) => (
          <CrewCard key={id} id={id} level={Number(lvl[i]) || 1} selected={selected === id} frozen={iced.includes(id)} onSelect={onSelect} />
        ))}
      </ScrollView>
    </View>
  );
});

/** Enemy roster down the right edge: every enemy hero, dead ones crossed out. */
const EnemyRoster = memo<{ crew: NonNullable<BattleState['enemyCrew']>; screenH: number }>(({ crew, screenH }) => {
  const { s, styles } = useHudStyles();
  const big = crew.length > 10;
  const top = s(80);
  // (a big crew stops above the shield and bomb buttons instead of lying over them)
  const avail = Math.max(s(120), screenH - top - s(big ? 124 : 16));
  const gap = s(big ? 3 : 5);
  // shrink tiles to fit; past the minimum they wrap into more columns (to the left)
  const tile = Math.max(s(big ? 22 : 26), Math.min(s(38), Math.floor(avail / Math.max(1, crew.length)) - gap));
  const cols = Math.max(1, Math.ceil(crew.length / Math.max(1, Math.floor((avail + gap) / (tile + gap)))));
  const alive = crew.filter((c) => c.alive).length;
  return (
    <View pointerEvents="none" style={[styles.rosterWrap, { top, maxHeight: avail + s(22), gap }]}>
      <View style={styles.rosterCount}>
        <Text style={styles.rosterCountText}>{`${alive}/${crew.length}`}</Text>
      </View>
      <View style={[styles.rosterGrid, { maxHeight: avail, gap, width: cols * (tile + gap) }]}>
        {crew.map((c, i) => (
          <View
            key={`${c.ammo}_${i}`}
            style={[styles.rosterTile, { width: tile, height: tile }, c.alive ? styles.rosterTileAlive : styles.rosterTileDead]}
          >
            <Image source={HERO_ICONS[c.ammo]} style={[styles.rosterImg, !c.alive && styles.rosterImgDead]} resizeMode="contain" resizeMethod="resize" fadeDuration={0} />
            {!c.alive && (
              <View style={styles.rosterX}>
                <View style={[styles.rosterXBar, { transform: [{ rotate: '45deg' }] }]} />
                <View style={[styles.rosterXBar, { transform: [{ rotate: '-45deg' }] }]} />
              </View>
            )}
          </View>
        ))}
      </View>
    </View>
  );
});

export const BattleHUD: React.FC<BattleHUDProps> = ({
  state,
  goal,
  playerTrophies,
  enemyName,
  enemyTrophies,
  unitLevels,
  onSelectAmmo,
  onActivateGadget,
  gems = 0,
  onBuyGadget,
  onMoveBoat,
  onToggleZoom,
  onQuit,
  sfxMuted = false,
  onToggleSfx,
}) => {
  const { s, styles } = useHudStyles();
  const isPlayerTurn = state.turn === 'player' && !state.isResolvingShot && !state.winner;
  const fuelPct = Math.max(0, Math.min(100, state.moveFuelPct ?? 100));
  const timerPct = Math.max(0, Math.min(100, (state.turnSecondsLeft / 28) * 100));

  const { width: screenW, height: screenH } = useWindowDimensions();
  const crewIds = useMemo(
    () => (state.aliveCrewAmmos?.length ? state.aliveCrewAmmos.filter((id, i, all) => all.indexOf(id) === i) : AMMO_ORDER),
    [state.aliveCrewAmmos]
  );
  // One string instead of the map (a new object on every redraw), so the hero cards can rest.
  const crewLevels = crewIds.map((id) => unitLevels?.[id] ?? 1).join();

  // Enemy roster down the right edge: every enemy hero, dead ones crossed out.
  const enemyCrew = state.enemyCrew ?? NO_CREW;

  return (
    <View style={styles.container} pointerEvents="box-none">
      {/* Battle status strip: black band, HP bars meeting at VS, corner castle HP */}
      <View style={styles.hudTop} pointerEvents="box-none">
        <View style={styles.hudBand} pointerEvents="none" />

        {/* Corner blocks with castle HP % */}
        <View style={[styles.hudCorner, styles.hudCornerLeft]} pointerEvents="none">
          <View style={[styles.hudCornerBg, styles.hudCornerBgLeft]} />
          <View><CastleGlyph size={s(32)} roof="#2F8CFF" /></View>
          <GameText style={styles.hudPct}>{state.playerHpPercent}%</GameText>
        </View>
        <View style={[styles.hudCorner, styles.hudCornerRight]} pointerEvents="none">
          <View style={[styles.hudCornerBg, styles.hudCornerBgRight]} />
          <View><CastleGlyph size={s(32)} roof="#FF3B3B" /></View>
          <GameText style={styles.hudPct}>{state.enemyHpPercent}%</GameText>
        </View>

        {/* HP bars */}
        <View style={styles.hudBars} pointerEvents="none">
          <View style={styles.hudTrack}>
            <View style={[styles.hudFillBlue, { width: `${state.playerHpPercent}%` }]} />
          </View>
          <View style={styles.hudSlash} />
          <View style={styles.hudVsGap} />
          <View style={styles.hudTrack}>
            <View style={[styles.hudFillRed, { width: `${state.enemyHpPercent}%` }]} />
          </View>
        </View>

        {/* Player / enemy name plates */}
        <View style={[styles.hudPlate, styles.hudPlateLeft]} pointerEvents="none">
          <View style={[styles.hudAvatar, styles.hudAvatarBlue]}>
            <Image source={HERO_ICONS.iron_ball} style={styles.hudAvatarImg} resizeMode="contain" />
          </View>
          <View style={[styles.hudNameBox, styles.hudNameBoxBlue]}>
            <GameText style={styles.hudName} numberOfLines={1}>Commander</GameText>
            <IconLabel icon="trophy" size={s(16)} textStyle={styles.hudTrophy} TextComponent={GameText} style={{ justifyContent: 'flex-start' }} before={playerTrophies} />
          </View>
        </View>
        <View style={[styles.hudPlate, styles.hudPlateRight]} pointerEvents="none">
          <View style={[styles.hudNameBox, styles.hudNameBoxRed]}>
            <GameText style={styles.hudName} numberOfLines={1}>{enemyName}</GameText>
            <IconLabel icon="trophy" size={s(16)} textStyle={styles.hudTrophy} TextComponent={GameText} style={{ justifyContent: 'flex-end' }} before={enemyTrophies} />
          </View>
          <View style={[styles.hudAvatar, styles.hudAvatarRed]}>
            <Image source={HERO_ICONS.goblin_bomber} style={styles.hudAvatarImg} resizeMode="contain" />
          </View>
        </View>

        {/* Center: VS, round, turn timer */}
        <View style={styles.hudCenter} pointerEvents="none">
          <GameText style={styles.hudVs}>Vs</GameText>
          <View style={styles.roundPill}>
            <GameText style={styles.hudRoundLabel}>ROUND</GameText>
            <GameText style={styles.hudRound}>
              {state.round}
              <GameText style={styles.hudRoundMax}>{` / ${state.maxRounds}`}</GameText>
            </GameText>
          </View>
          <View style={styles.timerPill}>
            <View
              style={[
                styles.timerFill,
                {
                  width: `${state.turn === 'player' && !state.isResolvingShot ? timerPct : 100}%`,
                  backgroundColor:
                    state.isResolvingShot
                      ? '#f59e0b'
                      : state.turn === 'enemy'
                      ? '#ef4444'
                      : state.turnSecondsLeft <= 8
                      ? '#ef4444'
                      : '#0ea5e9',
                },
              ]}
            />
            <Text style={styles.turnChipText}>
              {state.isResolvingShot
                ? '⚡ FIRING'
                : state.turn === 'player'
                ? `⏱ ${state.turnSecondsLeft}s`
                : '🤖 ENEMY'}
            </Text>
          </View>
        </View>
      </View>

      <RoundsLeftBanner round={state.round} maxRounds={state.maxRounds} over={!!state.winner} />

      {goal && !state.winner && (
        <View style={[styles.goalChip, goal.ok ? styles.goalChipOn : styles.goalChipOff]} pointerEvents="none">
          <Text style={styles.goalChipText} numberOfLines={1}>{`${goal.ok ? '🎯' : '✕'} ${goal.text}  ${goal.ok ? `+${goal.coins} 🪙` : ''}`.trim()}</Text>
        </View>
      )}

      {enemyCrew.length > 0 && <EnemyRoster crew={enemyCrew} screenH={screenH} />}

      {/* Battle actions, aiming feedback, and gadgets */}
      <View style={styles.midRow} pointerEvents="box-none">
        {/* Home and sound buttons removed from battle (not needed here). */}
        <View />

        {state.isAiming ? (
          <View style={styles.aimBadge} pointerEvents="none">
            <AimNumbers style={styles.aimText} />
          </View>
        ) : isPlayerTurn && state.round === 1 ? (
          <View style={styles.hintPill} pointerEvents="none">
            <View style={styles.hintStep}>
              <GameText style={styles.hintKey}>TAP</GameText>
              <GameText style={styles.hintText}>a hero</GameText>
            </View>
            <View style={styles.hintDot} />
            <View style={styles.hintStep}>
              <GameText style={styles.hintKey}>DRAG</GameText>
              <GameText style={styles.hintText}>to aim & fire!</GameText>
            </View>
          </View>
        ) : (
          <View />
        )}

        <View />
      </View>

      {/* Bottom-right powers, mirroring the move controls on the left (hidden while aiming). */}
      {isPlayerTurn && !state.isAiming && (
        <View style={styles.powerDock} pointerEvents="box-none">
          <GadgetButton
            kind="shield"
            charges={state.shieldCharges}
            active={state.playerShieldActive}
            buyPrice={!state.playerShieldActive ? GADGET_REFILL_GEMS : undefined}
            canAfford={gems >= GADGET_REFILL_GEMS}
            onBuy={() => onBuyGadget && onBuyGadget('shield')}
            onPress={() => isPlayerTurn && state.shieldCharges > 0 && !state.playerShieldActive && onActivateGadget('shield')}
          />
          <GadgetButton
            kind="bomb"
            charges={state.hullCannonCharges}
            buyPrice={GADGET_REFILL_GEMS}
            canAfford={gems >= GADGET_REFILL_GEMS}
            onBuy={() => onBuyGadget && onBuyGadget('hull_cannon')}
            onPress={() => isPlayerTurn && state.hullCannonCharges > 0 && onActivateGadget('hull_cannon')}
          />
        </View>
      )}

      {/* Bottom-Left Fuel Gauge + Circular Move/Zoom Controls (hidden while aiming) */}
      {isPlayerTurn && !state.isAiming && (
        <View style={styles.bottomLeftControls} pointerEvents="box-none">
          <View style={styles.fuelCol} pointerEvents="none">
            <View style={styles.fuelTrack}>
              <View
                style={[
                  styles.fuelFill,
                  {
                    height: `${fuelPct}%`,
                    backgroundColor: fuelPct > 25 ? '#22c55e' : '#ef4444',
                  },
                ]}
              />
            </View>
            <Text style={styles.fuelIcon}>⛽</Text>
          </View>

          <View style={styles.thumbCluster} pointerEvents="box-none">
            <ZoomButton zoomedOut={!!state.zoomedOut} onPress={onToggleZoom} />
            <View style={styles.circleMoveRow} pointerEvents="box-none">
              <DriveButton dir={-1} disabled={fuelPct <= 1} onDrive={onMoveBoat} />
              <DriveButton dir={1} disabled={fuelPct <= 1} onDrive={onMoveBoat} />
            </View>
          </View>
        </View>
      )}

      {/* Hero bar. It stays mounted while hidden: building up to 25 cards again at every turn
          and after every aim made the game stutter. */}
      <CrewBar ids={crewIds} levels={crewLevels} selected={state.selectedAmmo} frozen={(state.frozenAmmos ?? []).join()} hidden={!isPlayerTurn || state.isAiming} screenW={screenW} onSelect={onSelectAmmo} />
    </View>
  );
};

const RAW_STYLES = {
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 0,
    paddingBottom: 10,
    justifyContent: 'space-between',
  },
  // ===== Reference-style top HUD =====
  hudTop: { width: '100%', height: 74 },
  hudBand: { position: 'absolute', top: 0, left: 0, right: 0, height: 30, backgroundColor: '#0B0B10' },
  hudCorner: {
    position: 'absolute', top: 0, width: 88, height: 66,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingTop: 2,
  },
  hudCornerLeft: { left: 0 },
  hudCornerRight: { right: 0 },
  hudCornerBg: { position: 'absolute', top: 0, bottom: 0, backgroundColor: '#0B0B10', borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
  hudCornerBgLeft: { left: -20, right: 0, transform: [{ skewX: '-12deg' }] },
  hudCornerBgRight: { left: 0, right: -20, transform: [{ skewX: '12deg' }] },
  hudPct: {
    color: '#FFFFFF', fontSize: 21, letterSpacing: 0.3,
  },
  hudBars: {
    position: 'absolute', top: 5, left: 92, right: 92, height: 20,
    flexDirection: 'row', alignItems: 'center',
  },
  hudTrack: {
    flex: 1, height: 16, backgroundColor: '#2B2C38', overflow: 'hidden',
    transform: [{ skewX: '-14deg' }],
  },
  hudFillBlue: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#1EA7F2' },
  hudFillRed: { position: 'absolute', right: 0, top: 0, bottom: 0, backgroundColor: '#F02B2B' },
  hudSlash: { width: 14, height: 16, marginLeft: 4, marginRight: 2, backgroundColor: '#FFFFFF', transform: [{ skewX: '-14deg' }] },
  hudVsGap: { width: 62 },
  hudPlate: { position: 'absolute', top: 30, flexDirection: 'row', alignItems: 'center', gap: 7 },
  hudPlateLeft: { left: 92 },
  hudPlateRight: { right: 92 },
  hudAvatar: {
    width: 38, height: 38, borderRadius: 7, overflow: 'hidden',
    borderWidth: 2, borderColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center',
  },
  hudAvatarBlue: { backgroundColor: '#2A62D6' },
  hudAvatarRed: { backgroundColor: '#C92F2F' },
  hudAvatarImg: { width: 36, height: 38, marginTop: 4 },
  // Name + trophies on a coloured plate, so they read on any background.
  hudNameBox: {
    paddingHorizontal: 9, paddingTop: 2, paddingBottom: 3, borderRadius: 8, borderWidth: 2,
    transform: [{ skewX: '-6deg' }],
  },
  hudNameBoxBlue: { backgroundColor: '#1D5FC4', borderColor: '#7CC8FF', alignItems: 'flex-start' },
  hudNameBoxRed: { backgroundColor: '#B8262B', borderColor: '#FF9A8F', alignItems: 'flex-end' },
  hudName: {
    color: '#FFFFFF', fontSize: 15, lineHeight: 18, maxWidth: 150, letterSpacing: 0.4,
  },
  hudTrophy: {
    color: '#FFD03B', fontSize: 14, lineHeight: 17,
  },
  hudCenter: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  hudVs: {
    color: '#FFFFFF', fontSize: 28, lineHeight: 34, fontStyle: 'italic',
  },
  roundPill: {
    flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 1, marginBottom: 2,
    paddingHorizontal: 12, paddingVertical: 2, borderRadius: 9, borderWidth: 2,
    backgroundColor: 'rgba(16,38,56,0.88)', borderColor: '#FFC21A',
  },
  hudRoundLabel: {
    color: '#FFC21A', fontSize: 12, lineHeight: 15, letterSpacing: 1.2,
  },
  hudRound: {
    color: '#FFFFFF', fontSize: 21, lineHeight: 25,
  },
  hudRoundMax: {
    color: '#BFD9E6', fontSize: 15,
  },
  topWrapper: {
    width: '100%',
  },
  topInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    marginTop: 6,
    gap: 8,
  },
  playerSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minWidth: 0,
    minHeight: 48,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 11,
    backgroundColor: 'rgba(39,71,184,0.92)',
    borderWidth: 1.5,
    borderColor: '#9DB5FF',
  },
  enemySide: {
    flexDirection: 'row-reverse',
    backgroundColor: 'rgba(184,50,58,0.92)',
    borderColor: '#FFA9AE',
  },
  avatarFrame: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: 'rgba(8,12,40,0.45)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 30,
    height: 30,
  },
  infoCol: {
    flex: 1,
    gap: 1,
    minWidth: 0,
  },
  playerName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  trophySmall: {
    color: '#fde047',
    fontSize: 12,
    fontWeight: '900',
  },
  healthMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    width: '100%',
  },
  healthTrack: {
    flex: 1,
    height: 7,
    minWidth: 12,
    borderRadius: 4,
    backgroundColor: 'rgba(8,12,40,0.55)',
    overflow: 'hidden',
  },
  healthFillPlayer: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#6CF03A',
  },
  healthFillEnemy: {
    height: '100%',
    alignSelf: 'flex-end',
    borderRadius: 4,
    backgroundColor: '#6CF03A',
  },
  healthPercent: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '900',
  },
  vsCenter: {
    alignItems: 'center',
    minWidth: 102,
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 11,
    backgroundColor: 'rgba(31,38,104,0.95)',
    borderWidth: 1.5,
    borderColor: '#9AA6FF',
  },
  roundInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  roundLabel: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  roundBig: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },
  turnChip: {
    marginTop: 3,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 10,
  },
  turnBlue: { backgroundColor: '#2563eb' },
  turnRed: { backgroundColor: '#dc2626' },
  turnChipText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  midRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingHorizontal: 14,
  },
  leftUtility: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
    gap: 4,
  },
  utilityRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  homeButton: {
    minWidth: 62,
    height: 36,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 7,
    borderRadius: 10,
    backgroundColor: '#EAF1FF',
    borderWidth: 1.5,
    borderColor: '#9DB4C0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  homeButtonLabel: {
    color: '#1C4FA8',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  soundButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#3446B8',
    borderWidth: 1.5,
    borderColor: '#1A2779',
    justifyContent: 'center',
    alignItems: 'center',
  },
  soundButtonMuted: {
    backgroundColor: '#5A6280',
  },
  moveBtn: {
    width: 36,
    height: 32,
    borderRadius: 9,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1.5,
    borderColor: '#7FB2E0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  moveText: {
    color: '#0f172a',
    fontSize: 13,
    fontWeight: '900',
  },
  sfxText: {
    fontSize: 15,
    textAlign: 'center',
  },
  aimBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#facc15',
  },
  aimText: {
    color: '#fef08a',
    fontSize: 13,
    fontWeight: '900',
  },
  hintPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(18,58,82,0.92)',
    borderWidth: 2,
    borderColor: '#6FBAD2',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    marginTop: 20,
  },
  hintStep: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // the action word sits on its own small gold tag
  hintKey: {
    color: '#3A2200', fontSize: 12, lineHeight: 15, letterSpacing: 0.8,
    backgroundColor: '#FFC21A', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 1, overflow: 'hidden',
  },
  hintText: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 16,
  },
  hintDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#6FBAD2' },
  powerDock: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 14,
  },
  goalChip: { position: 'absolute', left: 12, top: 80, zIndex: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, borderWidth: 2 },
  goalChipOn: { backgroundColor: '#2E8B3A', borderColor: '#B5F5A8' },
  goalChipOff: { backgroundColor: '#3B525D', borderColor: '#8FA3B5' },
  goalChipText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  rosterWrap: { position: 'absolute', right: 6, alignItems: 'flex-end', zIndex: 5 },
  rosterCount: {
    paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8,
    backgroundColor: 'rgba(11,11,16,0.75)', borderWidth: 1.5, borderColor: '#FF3B3B',
  },
  rosterCountText: { color: '#fff', fontSize: 11, fontWeight: '900' },
  rosterGrid: { flexDirection: 'column', flexWrap: 'wrap-reverse', alignContent: 'flex-start' },
  rosterTile: {
    borderRadius: 6, borderWidth: 2, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
  },
  rosterTileAlive: { backgroundColor: '#5B2A2A', borderColor: '#FF6B5A' },
  rosterTileDead: { backgroundColor: '#3A3A44', borderColor: '#7A7A88' },
  rosterImg: { width: '100%', height: '100%' },
  rosterImgDead: { opacity: 0.35 },
  rosterX: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  rosterXBar: {
    position: 'absolute', width: '115%', height: 4, borderRadius: 2,
    backgroundColor: '#F2F2F5', borderWidth: 1, borderColor: '#FF6B5E',
  },
  gadgetRow: {
    flexDirection: 'row',
    gap: 6,
  },
  gadgetBtn: {
    width: 48,
    height: 46,
    backgroundColor: 'rgba(31,38,104,0.92)',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#9AA6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeGadget: {
    backgroundColor: '#3CC13B',
  },
  gadgetIcon: {
    fontSize: 16,
  },
  gadgetCount: {
    color: '#e0f2fe',
    fontSize: 9,
    fontWeight: '900',
  },
  timerPill: {
    width: 88,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#09090b',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 3,
  },
  timerFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  bottomLeftControls: {
    position: 'absolute',
    left: 14,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
  },
  fuelCol: {
    alignItems: 'center',
    gap: 4,
  },
  fuelTrack: {
    width: 10,
    height: 92,
    borderRadius: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    borderWidth: 1.5,
    borderColor: '#9DB5FF',
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  fuelFill: {
    width: '100%',
    borderRadius: 4,
  },
  fuelIcon: {
    fontSize: 12,
  },
  thumbCluster: {
    alignItems: 'center',
    gap: 8,
  },
  circleMoveRow: {
    flexDirection: 'row',
    gap: 10,
  },
  bottomCrewBar: {
    position: 'absolute',
    left: 166,
    right: 146,
    bottom: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crewStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  crewCard: {
    width: 50,
    height: 50,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#ffffff',
    backgroundColor: '#22c55e',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'visible',
  },
  checkerGrid: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 6,
    overflow: 'hidden',
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  checkerCell: {
    width: '33.333%',
    height: '33.333%',
  },
  crewPortrait: {
    width: 40,
    height: 40,
    marginTop: 3,
  },
  crewCardSelected: {
    borderColor: '#ffffff',
    transform: [{ scale: 1.07 }],
  },
  cornerBracket: {
    position: 'absolute',
    width: 11,
    height: 11,
    borderColor: '#ffffff',
  },
  cornerTL: {
    top: -3,
    left: -3,
    borderTopWidth: 3.5,
    borderLeftWidth: 3.5,
    borderTopLeftRadius: 4,
  },
  cornerTR: {
    top: -3,
    right: -3,
    borderTopWidth: 3.5,
    borderRightWidth: 3.5,
    borderTopRightRadius: 4,
  },
  cornerBL: {
    bottom: -3,
    left: -3,
    borderBottomWidth: 3.5,
    borderLeftWidth: 3.5,
    borderBottomLeftRadius: 4,
  },
  cornerBR: {
    bottom: -3,
    right: -3,
    borderBottomWidth: 3.5,
    borderRightWidth: 3.5,
    borderBottomRightRadius: 4,
  },
  crewLvl: {
    position: 'absolute',
    top: 1,
    right: 3,
    color: '#ffffff',
    fontSize: 8.5,
    fontWeight: '900',
  },
  ammoPill: {
    position: 'absolute',
    bottom: 1,
    right: 2,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingHorizontal: 3.5,
    paddingVertical: 0.5,
    borderRadius: 4,
  },
  crewCount: {
    color: '#ffffff',
    fontSize: 8,
    fontWeight: '900',
  },
  disabledBtn: {
    opacity: 0.4,
  },
} as const;

/** Shield / bomb power button: flat tile, drawn icon, charge badge. */
function GadgetButton({ kind, charges, active, onPress, buyPrice, canAfford, onBuy }: { kind: 'shield' | 'bomb'; charges: number; active?: boolean; onPress: () => void; buyPrice?: number; canAfford?: boolean; onBuy?: () => void }) {
  const { s, fs } = useResponsive();
  const gadgetStyles = useMemo(() => scaleStyleSheet(GADGET_RAW, s, fs), [s, fs]);
  const used = charges <= 0 && !active;
  // None left in stock: one more can be bought with gems.
  const buyable = used && buyPrice !== undefined;
  const colors: [string, string] = active
    ? ['#5BE36A', '#1E9E3A']
    : used
    ? ['#7A8090', '#4A4F5C']
    : kind === 'shield'
    ? ['#4FA8FF', '#1D5FD6']
    : ['#FF9A3D', '#D6401E'];
  const edge = active ? '#C6FFC9' : used ? '#C3CAD6' : kind === 'shield' ? '#BFE0FF' : '#FFD0A8';
  return (
    <TouchableOpacity
      onPress={buyable ? () => canAfford && onBuy && onBuy() : onPress}
      activeOpacity={0.82}
      disabled={used && (!buyable || !canAfford)}
      accessibilityRole="button"
      accessibilityLabel={kind === 'shield' ? 'Shield power' : 'Bomb power'}
      style={[gadgetStyles.btn, { borderColor: edge }]}
    >
      <FlatFill colors={colors} style={gadgetStyles.fill}>
        <Svg width={s(34)} height={s(34)} viewBox="0 0 40 40" style={used ? { opacity: 0.6 } : undefined}>
          {kind === 'shield' ? (
            <>
              <Defs>
                <SvgGrad id="sh" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#F4F8FF" />
                  <Stop offset="1" stopColor="#B9CCE8" />
                </SvgGrad>
              </Defs>
              <Path d="M20 3 L34 8 V19 C34 28 28 34 20 37 C12 34 6 28 6 19 V8 Z" fill="#0B1B3A" />
              <Path d="M20 6 L31 10 V19 C31 26.5 26 31.5 20 34 C14 31.5 9 26.5 9 19 V10 Z" fill="url(#sh)" />
              <Path d="M20 6 V34 C14 31.5 9 26.5 9 19 V10 Z" fill="#8FB0DE" opacity={0.55} />
              <Path d="M20 12 L22.2 17 L27.5 17.4 L23.4 20.8 L24.8 26 L20 23.1 L15.2 26 L16.6 20.8 L12.5 17.4 L17.8 17 Z" fill="#F5B82E" stroke="#8A5A00" strokeWidth={1} />
            </>
          ) : (
            <>
              <Path d="M26 12 C29 7 33 6 35 4" stroke="#6B4A2A" strokeWidth={2.6} fill="none" strokeLinecap="round" />
              <Circle cx={35.5} cy={4} r={3.2} fill="#FFE066" />
              <Circle cx={35.5} cy={4} r={1.6} fill="#FFFFFF" />
              <Rect x={21} y={9} width={9} height={7} rx={1.5} transform="rotate(35 25.5 12.5)" fill="#3A3F4A" stroke="#1E4E7A" strokeWidth={1.4} />
              <Circle cx={18} cy={24} r={13} fill="#1E4E7A" />
              <Circle cx={18} cy={24} r={11} fill="#2C313C" />
              <Circle cx={13.5} cy={19.5} r={3.6} fill="#FFFFFF" opacity={0.35} />
            </>
          )}
        </Svg>
      </FlatFill>
      {buyable ? (
        <View style={[gadgetStyles.buyTag, !canAfford && gadgetStyles.badgeUsed]} pointerEvents="none">
          <Text style={gadgetStyles.buyText}>💎{buyPrice}</Text>
        </View>
      ) : (
        <View style={[gadgetStyles.badge, used && gadgetStyles.badgeUsed]} pointerEvents="none">
          <Text style={gadgetStyles.badgeText}>{active ? 'ON' : charges}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const GADGET_RAW = StyleSheet.create({
  btn: {
    width: 54,
    height: 54,
    borderRadius: 14,
    borderWidth: 2,
    overflow: 'visible',
  },
  fill: {
    flex: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  badge: {
    position: 'absolute',
    top: -8,
    right: -8,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 4,
    borderRadius: 11,
    backgroundColor: '#FFC21A',
    borderWidth: 2,
    borderColor: '#5A3A00',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyTag: {
    position: 'absolute',
    bottom: -10,
    alignSelf: 'center',
    paddingHorizontal: 6,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#7C3AED',
    borderWidth: 2,
    borderColor: '#3B0764',
    alignItems: 'center',
    justifyContent: 'center',
  },
  buyText: { color: '#fff', fontSize: 11, fontWeight: '900' },
  badgeUsed: { backgroundColor: '#9AA0AC', borderColor: '#6E7685' },
  badgeText: { color: '#2A1A00', fontSize: 11, fontWeight: '900' },
});
