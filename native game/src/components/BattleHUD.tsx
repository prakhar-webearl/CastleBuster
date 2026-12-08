import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { TouchableOpacity } from './SoundTouchable';
import Svg, { Polygon, Rect } from 'react-native-svg';
import { AMMO_CONFIGS } from '../game/castleLayouts';
import { AmmoType, BattleState, GadgetType } from '../types/game';
import { scaleStyleSheet, useResponsive } from '../utils/responsive';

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
};

interface BattleHUDProps {
  state: BattleState;
  playerTrophies: number;
  enemyName: string;
  enemyTrophies: number;
  unitLevels?: Partial<Record<AmmoType, number>>;
  onSelectAmmo: (ammo: AmmoType) => void;
  onActivateGadget: (gadget: GadgetType) => void;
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

  return (
    <View style={styles.container} pointerEvents="box-none">
      {/* Top Edge Reference Header: Black Castle Corners + Blue/Red Bar + VS/ROUND/Timer */}
      <View style={styles.topWrapper} pointerEvents="box-none">
        {/* Top Tug-of-War Bar flanked by Black Castle Percentage Corners */}
        <View style={styles.topEdgeRow} pointerEvents="none">
          {/* Left Black Corner with Blue-Roof Castle + 100% */}
          <View style={styles.cornerShield}>
            <Svg width="100%" height="100%" viewBox="0 0 84 48" style={StyleSheet.absoluteFill}>
              <Polygon points="0,0 84,0 74,48 0,48" fill="#09090B" />
              {/* Blue-roofed mini castle icon */}
              <Rect x="24" y="16" width="24" height="16" fill="#CBD5E1" />
              <Polygon points="22,16 36,4 50,16" fill="#0EA5E9" />
              <Rect x="33" y="23" width="6" height="9" fill="#334155" />
            </Svg>
            <Text style={styles.cornerPctText}>{state.playerHpPercent}%</Text>
          </View>

          {/* Center Blue vs Red Bar + VS Center Badge */}
          <View style={styles.tugCenterWrap}>
            <View style={styles.tugBarTrack}>
              <View style={styles.tugHalfLeft}>
                <View style={[styles.tugFillBlue, { width: `${state.playerHpPercent}%` }]} />
              </View>
              <View style={styles.tugVsSpacer} />
              <View style={styles.tugHalfRight}>
                <View style={[styles.tugFillRed, { width: `${state.enemyHpPercent}%` }]} />
              </View>
            </View>
            <View style={styles.vsBlackBox}>
              <Text style={styles.vsText}>VS</Text>
            </View>
          </View>

          {/* Right Black Corner with Red-Roof Castle + 100% */}
          <View style={styles.cornerShield}>
            <Svg width="100%" height="100%" viewBox="0 0 84 48" style={StyleSheet.absoluteFill}>
              <Polygon points="0,0 84,0 84,48 10,48" fill="#09090B" />
              {/* Red-roofed mini castle icon */}
              <Rect x="36" y="16" width="24" height="16" fill="#CBD5E1" />
              <Polygon points="34,16 48,4 62,16" fill="#EF4444" />
              <Rect x="45" y="23" width="6" height="9" fill="#334155" />
            </Svg>
            <Text style={styles.cornerPctText}>{state.enemyHpPercent}%</Text>
          </View>
        </View>

        {/* Player Info | ROUND 1/12 + Timer | Enemy Info */}
        <View style={styles.topInfoRow} pointerEvents="box-none">
          <View style={styles.playerSide}>
            <View style={styles.avatarFrame}>
              <Image source={CREW_PORTRAITS.iron_ball} style={styles.avatarImg} resizeMode="contain" />
            </View>
            <View style={styles.infoCol}>
              <Text style={styles.playerName} numberOfLines={1}>Commander</Text>
              <Text style={styles.trophySmall}>{playerTrophies} 🏆</Text>
            </View>
          </View>

          <View style={styles.vsCenter}>
            <Text style={styles.roundLabel}>ROUND</Text>
            <Text style={styles.roundBig}>{state.round}/{state.maxRounds}</Text>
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

          <View style={[styles.playerSide, { flexDirection: 'row-reverse' }]}>
            <View style={[styles.avatarFrame, { backgroundColor: '#450a0a', borderColor: '#ef4444' }]}>
              <Image source={CREW_PORTRAITS.goblin_bomber} style={styles.avatarImg} resizeMode="contain" />
            </View>
            <View style={[styles.infoCol, { alignItems: 'flex-end' }]}>
              <Text style={[styles.playerName, { color: '#f87171' }]} numberOfLines={1}>{enemyName}</Text>
              <Text style={styles.trophySmall}>{enemyTrophies} 🏆</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Middle Area: Top-left Exit/FPS + Aiming Readout / Hint + Right Gadgets */}
      <View style={styles.midRow} pointerEvents="box-none">
        <View style={styles.leftUtility} pointerEvents="box-none">
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <TouchableOpacity style={styles.exitBtn} onPress={onQuit} activeOpacity={0.8}>
              <Text style={styles.exitText}>✕</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.exitBtn} onPress={onToggleSfx} activeOpacity={0.8}>
              <Text style={styles.sfxText}>{sfxMuted ? '🔇' : '🔊'}</Text>
            </TouchableOpacity>
            <Text style={styles.fpsText}>{state.fps} FPS</Text>
          </View>
        </View>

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

        {/* Right-Side Gadget Buttons (hidden while aiming or when not your turn) */}
        {isPlayerTurn && !state.isAiming ? (
          <View style={styles.rightDock} pointerEvents="box-none">
            <View style={styles.gadgetRow}>
              <TouchableOpacity
                style={[
                  styles.gadgetBtn,
                  (!isPlayerTurn || state.shieldCharges <= 0) && styles.disabledBtn,
                  state.playerShieldActive && styles.activeGadget,
                ]}
                onPress={() => isPlayerTurn && state.shieldCharges > 0 && onActivateGadget('shield')}
                activeOpacity={0.8}
              >
                <Text style={styles.gadgetIcon}>🛡️</Text>
                <Text style={styles.gadgetCount}>{state.shieldCharges}/1</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.gadgetBtn,
                  (!isPlayerTurn || state.hullCannonCharges <= 0) && styles.disabledBtn,
                ]}
                onPress={() => isPlayerTurn && state.hullCannonCharges > 0 && onActivateGadget('hull_cannon')}
                activeOpacity={0.8}
              >
                <Text style={styles.gadgetIcon}>🧨</Text>
                <Text style={styles.gadgetCount}>{state.hullCannonCharges}/1</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View />
        )}
      </View>

      {/* Bottom-Left Fuel Gauge + Circular Move/Zoom Controls (hidden while aiming) */}
      {isPlayerTurn && !state.isAiming && (
        <View style={styles.bottomLeftControls} pointerEvents="box-none">
          <View style={styles.fuelCol}>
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

          <View style={styles.thumbCluster}>
            <TouchableOpacity style={styles.circleZoomBtn} onPress={onToggleZoom} activeOpacity={0.78}>
              <Text style={styles.circleBtnText}>🔍</Text>
            </TouchableOpacity>
            <View style={styles.circleMoveRow}>
              <TouchableOpacity
                style={[styles.circleMoveBtn, fuelPct <= 1 && styles.disabledBtn]}
                onPressIn={() => fuelPct > 1 && onMoveBoat(-1)}
                onPressOut={() => onMoveBoat(0)}
                activeOpacity={0.75}
              >
                <Text style={styles.circleMoveText}>◀</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.circleMoveBtn, fuelPct <= 1 && styles.disabledBtn]}
                onPressIn={() => fuelPct > 1 && onMoveBoat(1)}
                onPressOut={() => onMoveBoat(0)}
                activeOpacity={0.75}
              >
                <Text style={styles.circleMoveText}>▶</Text>
              </TouchableOpacity>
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
          <View style={[styles.crewStack, isSmallPhone && smallPhoneCrewStackStyle]}>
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
  topWrapper: {
    width: '100%',
  },
  topEdgeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    width: '100%',
    height: 24,
  },
  cornerShield: {
    width: 78,
    height: 46,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 3,
    zIndex: 4,
  },
  cornerPctText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
    textShadowColor: '#09090b',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 3,
  },
  tugCenterWrap: {
    flex: 1,
    height: 22,
    justifyContent: 'flex-start',
    alignItems: 'center',
    marginHorizontal: -6,
  },
  tugBarTrack: {
    flexDirection: 'row',
    width: '100%',
    height: 15,
    backgroundColor: '#09090b',
    borderBottomWidth: 3,
    borderColor: '#09090B',
  },
  tugHalfLeft: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    alignItems: 'flex-start',
  },
  tugHalfRight: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    alignItems: 'flex-end',
  },
  tugFillBlue: {
    height: '100%',
    backgroundColor: '#0EA5E9',
  },
  tugFillRed: {
    height: '100%',
    backgroundColor: '#EF4444',
  },
  tugVsSpacer: {
    width: 34,
    backgroundColor: '#09090B',
  },
  vsBlackBox: {
    position: 'absolute',
    top: 0,
    backgroundColor: '#09090B',
    paddingHorizontal: 8,
    paddingVertical: 1,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  topInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 82,
    marginTop: -6,
  },
  playerSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  avatarFrame: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#0f294a',
    borderWidth: 2,
    borderColor: '#09090b',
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
  },
  playerName: {
    color: '#38bdf8',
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
  vsCenter: {
    alignItems: 'center',
    minWidth: 96,
    marginTop: 2,
  },
  vsText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '900',
    textShadowColor: '#09090b',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  roundLabel: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
    marginTop: -2,
    textShadowColor: '#09090b',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  roundBig: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
    marginTop: -2,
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
  exitBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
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
  exitText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '900',
  },
  sfxText: {
    fontSize: 15,
    textAlign: 'center',
  },
  fpsText: {
    color: '#cbd5e1',
    fontSize: 10,
    fontWeight: '700',
    backgroundColor: 'rgba(15,23,42,0.65)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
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
  rightDock: {
    alignItems: 'flex-end',
    gap: 8,
  },
  gadgetRow: {
    flexDirection: 'row',
    gap: 6,
  },
  gadgetBtn: {
    width: 48,
    height: 46,
    backgroundColor: 'rgba(15, 23, 42, 0.84)',
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#38bdf8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeGadget: {
    backgroundColor: '#0284c7',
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
    width: 98,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#09090b',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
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
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.8)',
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
