import React, { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
import { AMMO_CONFIGS } from '../game/castleLayouts';
import { AmmoType, BattleState, GadgetType } from '../types/game';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';
import { IconLabel, ResIcon } from './MenuIcons';
import { GameText } from './GameText';
import Svg, { Circle, Defs, LinearGradient as SvgGrad, Path, Rect, Stop } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { GADGET_REFILL_GEMS } from '../features/economy/gemShop';

/**
 * Hold-to-drive pedal: a chunky rounded-square key with a raised steel face, a dark
 * base edge that the face sinks into while held, and a chevron arrow.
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
          <View style={driveStyles.shine} />
          <Svg width={22} height={22} viewBox="0 0 24 24">
            <Path
              d={dir < 0 ? 'M15.5 4 L7 12 L15.5 20' : 'M8.5 4 L17 12 L8.5 20'}
              stroke="#1c1206"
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
  base: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: '#1f2937',
    borderWidth: 2,
    borderColor: '#0b0f17',
    paddingBottom: 5,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
  basePressed: { paddingBottom: 1, marginTop: 4, height: 50 },
  face: {
    flex: 1,
    borderRadius: 11,
    backgroundColor: '#f59e0b',
    borderWidth: 2,
    borderColor: '#fcd34d',
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    overflow: 'hidden' as const,
  },
  facePressed: { backgroundColor: '#d97706', borderColor: '#f59e0b' },
  shine: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    height: '42%' as const,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
};

/** Small castle tower used next to each side's HP %. */
const CastleGlyph: React.FC<{ size: number; roof: string }> = ({ size, roof }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12 1.5 18 9H6z" fill={roof} stroke="#0B0B10" strokeWidth={1.2} strokeLinejoin="round" />
    <Rect x={6.5} y={9} width={11} height={13} rx={1} fill="#E7E2D8" stroke="#0B0B10" strokeWidth={1.2} />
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
  scrap_raider: require('../../assets/heroes/madmax/crew_scrap_raider.png'),
  frost_wastelander: require('../../assets/heroes/madmax/crew_frost_wastelander.png'),
  crystal_breaker: require('../../assets/heroes/madmax/crew_crystal_breaker.png'),
  lava_forged: require('../../assets/heroes/madmax/crew_lava_forged.png'),
  wasteland_chief: require('../../assets/heroes/madmax/crew_wasteland_chief.png'),
  ice_pickaxer: require('../../assets/heroes/madmax/crew_ice_pickaxer.png'),
  arctic_harpooner: require('../../assets/heroes/madmax/crew_arctic_harpooner.png'),
  frost_brawler: require('../../assets/heroes/madmax/crew_frost_brawler.png'),
  steam_juggernaut: require('../../assets/heroes/madmax/crew_steam_juggernaut.png'),
  drill_miner: require('../../assets/heroes/madmax/crew_drill_miner.png'),
  crystal_miner: require('../../assets/heroes/madmax/crew_crystal_miner.png'),
  sonic_striker: require('../../assets/heroes/madmax/crew_sonic_striker.png'),
  iron_bastion: require('../../assets/heroes/madmax/crew_iron_bastion.png'),
  plasma_gunner: require('../../assets/heroes/madmax/crew_plasma_gunner.png'),
  amethyst_mage: require('../../assets/heroes/madmax/crew_amethyst_mage.png'),
  scrap_cleaver: require('../../assets/heroes/madmax/crew_scrap_cleaver.png'),
  chain_hooker: require('../../assets/heroes/madmax/crew_chain_hooker.png'),
  magma_blaster: require('../../assets/heroes/madmax/crew_magma_blaster.png'),
  forge_hammer: require('../../assets/heroes/madmax/crew_forge_hammer.png'),
  molten_caster: require('../../assets/heroes/madmax/crew_molten_caster.png'),
  crome_prophet: require('../../assets/heroes/madmax/crew_crome_prophet.png'),
  dune_stalker: require('../../assets/heroes/madmax/crew_dune_stalker.png'),
  water_keeper: require('../../assets/heroes/madmax/crew_water_keeper.png'),
  magnet_scavenger: require('../../assets/heroes/madmax/crew_magnet_scavenger.png'),
  wardrum_bruiser: require('../../assets/heroes/madmax/crew_wardrum_bruiser.png'),
};

interface BattleHUDProps {
  state: BattleState;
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

const AMMO_ORDER: AmmoType[] = ['iron_ball', 'goblin_bomber', 'archer', 'wizard', 'frost_golem', 'pyro_drake'];

export const BattleHUD: React.FC<BattleHUDProps> = ({
  state,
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
  const { s, fs, isSmallPhone } = useResponsive();
  const styles = useMemo(() => scaleStyleSheet(RAW_STYLES, s, fs), [s, fs]);
  const smallPhoneCrewDockStyle = useMemo(() => ({ left: s(210), right: s(8) }), [s]);
  const smallPhoneCrewStackStyle = useMemo(() => ({ gap: s(6) }), [s]);
  const smallPhoneCrewCardStyle = useMemo(() => ({ width: s(42), height: s(42) }), [s]);
  const isPlayerTurn = state.turn === 'player' && !state.isResolvingShot && !state.winner;
  const fuelPct = Math.max(0, Math.min(100, state.moveFuelPct ?? 100));
  const timerPct = Math.max(0, Math.min(100, (state.turnSecondsLeft / 28) * 100));

  // Enemy roster down the right edge: every enemy hero, dead ones crossed out.
  const { height: screenH } = useWindowDimensions();
  const enemyCrew = state.enemyCrew ?? [];
  const rosterTop = s(80);
  const rosterAvail = Math.max(s(120), screenH - rosterTop - s(16));
  const rosterGap = s(5);
  // shrink tiles to fit; past the minimum they wrap into a second column (to the left)
  const rosterTile = Math.max(s(26), Math.min(s(38), Math.floor(rosterAvail / Math.max(1, enemyCrew.length)) - rosterGap));
  const rosterCols = Math.max(1, Math.ceil((enemyCrew.length * (rosterTile + rosterGap)) / rosterAvail));
  const enemyAlive = enemyCrew.filter((c) => c.alive).length;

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
            <Image source={CREW_PORTRAITS.iron_ball} style={styles.hudAvatarImg} resizeMode="contain" />
          </View>
          <View>
            <GameText style={[styles.hudName, styles.hudNameBlue]} numberOfLines={1}>Commander</GameText>
            <IconLabel icon="trophy" size={s(16)} textStyle={styles.hudTrophy} TextComponent={GameText} style={{ justifyContent: 'flex-start' }} before={playerTrophies} />
          </View>
        </View>
        <View style={[styles.hudPlate, styles.hudPlateRight]} pointerEvents="none">
          <View style={{ alignItems: 'flex-end' }}>
            <GameText style={[styles.hudName, styles.hudNameRed]} numberOfLines={1}>{enemyName}</GameText>
            <IconLabel icon="trophy" size={s(16)} textStyle={styles.hudTrophy} TextComponent={GameText} style={{ justifyContent: 'flex-end' }} before={enemyTrophies} />
          </View>
          <View style={[styles.hudAvatar, styles.hudAvatarRed]}>
            <Image source={CREW_PORTRAITS.goblin_bomber} style={styles.hudAvatarImg} resizeMode="contain" />
          </View>
        </View>

        {/* Center: VS, round, turn timer */}
        <View style={styles.hudCenter} pointerEvents="none">
          <GameText style={styles.hudVs}>Vs</GameText>
          <GameText style={styles.hudRoundLabel}>ROUND</GameText>
          <GameText style={styles.hudRound}>{state.round}/{state.maxRounds}</GameText>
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

      {enemyCrew.length > 0 && (
        <View
          pointerEvents="none"
          style={[styles.rosterWrap, { top: rosterTop, maxHeight: rosterAvail + s(22), gap: rosterGap }]}
        >
          <View style={styles.rosterCount}>
            <Text style={styles.rosterCountText}>{`${enemyAlive}/${enemyCrew.length}`}</Text>
          </View>
          <View style={[styles.rosterGrid, { maxHeight: rosterAvail, gap: rosterGap, width: rosterCols * (rosterTile + rosterGap) }]}>
            {enemyCrew.map((c, i) => (
              <View
                key={`${c.ammo}_${i}`}
                style={[
                  styles.rosterTile,
                  { width: rosterTile, height: rosterTile },
                  c.alive ? styles.rosterTileAlive : styles.rosterTileDead,
                ]}
              >
                <Image
                  source={CREW_PORTRAITS[c.ammo]}
                  style={[styles.rosterImg, !c.alive && styles.rosterImgDead]}
                  resizeMode="contain"
                />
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
      )}

      {/* Battle actions, aiming feedback, and gadgets */}
      <View style={styles.midRow} pointerEvents="box-none">
        {/* Home and sound buttons removed from battle (not needed here). */}
        <View />

        {state.isAiming ? (
          <View style={styles.aimBadge} pointerEvents="none">
            <Text style={styles.aimText}>
              ⚡ {state.aimPowerPct}%   ↗ {state.aimAngleDeg}°
            </Text>
          </View>
        ) : isPlayerTurn && state.round === 1 ? (
          <View style={styles.hintPill} pointerEvents="none">
            <Text style={styles.hintText}>Tap hero to select; drag to aim & fire!</Text>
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
            <TouchableOpacity style={styles.circleZoomBtn} onPress={onToggleZoom} activeOpacity={0.78}>
              <Text style={styles.circleBtnText}>🔍</Text>
            </TouchableOpacity>
            <View style={styles.circleMoveRow} pointerEvents="box-none">
              <DriveButton dir={-1} disabled={fuelPct <= 1} onDrive={onMoveBoat} />
              <DriveButton dir={1} disabled={fuelPct <= 1} onDrive={onMoveBoat} />
            </View>
          </View>
        </View>
      )}

      {/* Bottom Character Selector Box (green-checkered cards; hides immediately when aiming starts!) */}
      {isPlayerTurn && !state.isAiming && (
        <View
          style={[styles.bottomCrewBar, isSmallPhone && smallPhoneCrewDockStyle]}
          pointerEvents="box-none"
        >
          <View style={[styles.crewStack, isSmallPhone && smallPhoneCrewStackStyle]} pointerEvents="box-none">
            {AMMO_ORDER.map((id) => {
              if (state.aliveCrewAmmos && !state.aliveCrewAmmos.includes(id)) return null;
              const cfg = AMMO_CONFIGS[id];
              const count = state.ammoCounts[id];
              const selected = state.selectedAmmo === id;
              const disabled = false;

              return (
                <TouchableOpacity
                  key={id}
                  style={[
                    styles.crewCard,
                    isSmallPhone && smallPhoneCrewCardStyle,
                    selected && styles.crewCardSelected,
                    disabled && styles.disabledBtn,
                  ]}
                  onPress={() => !disabled && onSelectAmmo(id)}
                  activeOpacity={0.85}
                >
                  {/* Green Checkered Background */}
                  <View style={styles.checkerGrid} pointerEvents="none">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => (
                      <View
                        key={cell}
                        style={[
                          styles.checkerCell,
                          { backgroundColor: cell % 2 === 0 ? '#22c55e' : '#4ade80' },
                        ]}
                      />
                    ))}
                  </View>

                  <Image source={CREW_PORTRAITS[id]} style={styles.crewPortrait} resizeMode="contain" />

                  <Text style={styles.crewLvl}>Lvl {unitLevels?.[id] ?? 1}</Text>
                  <View style={styles.ammoPill}>
                    <Text style={styles.crewCount}>∞</Text>
                  </View>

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
            })}
          </View>
        </View>
      )}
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
    textShadowColor: '#000000', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1,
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
    borderWidth: 2, borderColor: '#0B0B10', justifyContent: 'center', alignItems: 'center',
  },
  hudAvatarBlue: { backgroundColor: '#2A62D6' },
  hudAvatarRed: { backgroundColor: '#C92F2F' },
  hudAvatarImg: { width: 36, height: 38, marginTop: 4 },
  hudName: {
    fontSize: 15, maxWidth: 150,
    textShadowColor: '#0B0B10', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1,
  },
  hudNameBlue: { color: '#3DB8FF' },
  hudNameRed: { color: '#FF4B4B' },
  hudTrophy: {
    color: '#FFFFFF', fontSize: 15,
    textShadowColor: '#0B0B10', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1,
  },
  hudCenter: { position: 'absolute', top: -3, left: 0, right: 0, alignItems: 'center' },
  hudVs: {
    color: '#FFFFFF', fontSize: 30, lineHeight: 34, fontStyle: 'italic',
    textShadowColor: '#0B0B10', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1,
  },
  hudRoundLabel: {
    color: '#FFFFFF', fontSize: 11, lineHeight: 13, marginTop: 2,
    textShadowColor: '#0B0B10', textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 1,
  },
  hudRound: {
    color: '#FFFFFF', fontSize: 20, lineHeight: 22,
    textShadowColor: '#0B0B10', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1,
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
    borderBottomWidth: 4,
    borderColor: 'rgba(8,12,40,0.6)',
  },
  enemySide: {
    flexDirection: 'row-reverse',
    backgroundColor: 'rgba(184,50,58,0.92)',
    borderColor: 'rgba(48,8,12,0.6)',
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
    textShadowColor: '#09090b',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 2,
  },
  trophySmall: {
    color: '#fde047',
    fontSize: 12,
    fontWeight: '900',
    textShadowColor: '#09090b',
    textShadowOffset: { width: 0, height: 1.5 },
    textShadowRadius: 2,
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
    borderBottomWidth: 4,
    borderColor: 'rgba(8,12,40,0.6)',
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
    textShadowColor: '#09090b',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  roundBig: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
    textShadowColor: '#09090b',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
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
    borderBottomWidth: 3.5,
    borderColor: 'rgba(8,12,40,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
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
    borderBottomWidth: 3.5,
    borderColor: 'rgba(8,12,40,0.6)',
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
    borderColor: '#0f172a',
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
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    marginTop: 6,
  },
  hintText: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '700',
  },
  powerDock: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 14,
  },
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
  rosterTileDead: { backgroundColor: '#3A3A44', borderColor: '#1B1B22' },
  rosterImg: { width: '100%', height: '100%' },
  rosterImgDead: { opacity: 0.35 },
  rosterX: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  rosterXBar: {
    position: 'absolute', width: '115%', height: 4, borderRadius: 2,
    backgroundColor: '#F2F2F5', borderWidth: 1, borderColor: '#111',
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
    borderBottomWidth: 3.5,
    borderColor: 'rgba(8,12,40,0.6)',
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
    borderColor: '#09090b',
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
  circleZoomBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderWidth: 2,
    borderColor: 'rgba(148, 163, 184, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  circleMoveRow: {
    flexDirection: 'row',
    gap: 10,
  },
  circleMoveBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  circleBtnText: {
    fontSize: 16,
  },
  circleMoveText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.65)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  bottomCrewBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crewStack: {
    flexDirection: 'row',
    gap: 12,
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
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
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
    textShadowColor: '#000000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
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

/** Shield / bomb power button: glossy tile, drawn icon, charge badge. */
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
  const edge = active ? '#11692A' : used ? '#2E323C' : kind === 'shield' ? '#123A8C' : '#8A2412';
  return (
    <TouchableOpacity
      onPress={buyable ? () => canAfford && onBuy && onBuy() : onPress}
      activeOpacity={0.82}
      disabled={used && (!buyable || !canAfford)}
      accessibilityRole="button"
      accessibilityLabel={kind === 'shield' ? 'Shield power' : 'Bomb power'}
      style={[gadgetStyles.btn, { borderColor: edge }]}
    >
      <LinearGradient colors={colors} style={gadgetStyles.fill}>
        <View style={gadgetStyles.shine} pointerEvents="none" />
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
              <Rect x={21} y={9} width={9} height={7} rx={1.5} transform="rotate(35 25.5 12.5)" fill="#3A3F4A" stroke="#0B0D12" strokeWidth={1.4} />
              <Circle cx={18} cy={24} r={13} fill="#0B0D12" />
              <Circle cx={18} cy={24} r={11} fill="#2C313C" />
              <Circle cx={13.5} cy={19.5} r={3.6} fill="#FFFFFF" opacity={0.35} />
            </>
          )}
        </Svg>
      </LinearGradient>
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
    borderBottomWidth: 5,
    overflow: 'visible',
  },
  fill: {
    flex: 1,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  shine: {
    position: 'absolute',
    top: 2,
    left: 4,
    right: 4,
    height: 14,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.28)',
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
  badgeUsed: { backgroundColor: '#9AA0AC', borderColor: '#2E323C' },
  badgeText: { color: '#2A1A00', fontSize: 11, fontWeight: '900' },
});
