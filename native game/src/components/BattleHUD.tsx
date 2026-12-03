import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AMMO_CONFIGS } from '../game/castleLayouts';
import { AmmoType, BattleState, GadgetType } from '../types/game';

const CREW_PORTRAITS: Record<AmmoType, any> = {
  iron_ball: require('../../assets/sprites/crew_iron_ball.webp'),
  goblin_bomber: require('../../assets/sprites/crew_goblin_bomber.webp'),
  archer: require('../../assets/sprites/crew_archer.webp'),
  wizard: require('../../assets/sprites/crew_wizard.webp'),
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
}

const AMMO_ORDER: AmmoType[] = ['iron_ball', 'goblin_bomber', 'archer', 'wizard'];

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
}) => {
  const isPlayerTurn = state.turn === 'player' && !state.isResolvingShot && !state.winner;
  const fuelPct = Math.max(0, Math.min(100, state.moveFuelPct ?? 100));
  const timerPct = Math.max(0, Math.min(100, (state.turnSecondsLeft / 28) * 100));

  return (
    <View style={styles.container} pointerEvents="box-none">
      {/* Top Edge Tug-of-War HP Bar + Player/Enemy Info + VS + Round + Timer */}
      <View style={styles.topWrapper} pointerEvents="box-none">
        <View style={styles.topBar} pointerEvents="box-none">
          {/* Player Side */}
          <View style={styles.playerSide}>
            <View style={styles.pctBadge}>
              <Text style={styles.pctText}>🏰 {state.playerHpPercent}%</Text>
            </View>
            <View style={styles.infoCol}>
              <View style={styles.nameRow}>
                <Text style={styles.playerName}>You</Text>
                <Text style={styles.trophySmall}>{playerTrophies} 🏆</Text>
              </View>
              <View style={styles.hpTrack}>
                <View style={[styles.hpFill, { width: `${state.playerHpPercent}%`, backgroundColor: '#3b82f6' }]} />
              </View>
            </View>
          </View>

          {/* Center VS + Round 1/12 + Progress Timer */}
          <View style={styles.vsCenter}>
            <View style={styles.vsBadge}>
              <Text style={styles.vsText}>VS</Text>
            </View>
            <Text style={styles.roundText}>
              ROUND {state.round}/{state.maxRounds}
            </Text>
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

          {/* Enemy Side */}
          <View style={[styles.playerSide, { flexDirection: 'row-reverse' }]}>
            <View style={[styles.pctBadge, { borderColor: '#ef4444' }]}>
              <Text style={styles.pctText}>{state.enemyHpPercent}% 🏰</Text>
            </View>
            <View style={[styles.infoCol, { alignItems: 'flex-end' }]}>
              <View style={styles.nameRow}>
                <Text style={styles.trophySmall}>🏆 {enemyTrophies}</Text>
                <Text style={[styles.playerName, { color: '#fca5a5' }]} numberOfLines={1}>{enemyName}</Text>
              </View>
              <View style={styles.hpTrack}>
                <View
                  style={[
                    styles.hpFill,
                    { width: `${state.enemyHpPercent}%`, backgroundColor: '#ef4444', alignSelf: 'flex-end' },
                  ]}
                />
              </View>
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
            <Text style={styles.hintText}>Drag anywhere to aim & release to fire!</Text>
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
        <View style={styles.bottomCrewBar} pointerEvents="box-none">
          <View style={styles.crewStack}>
            {AMMO_ORDER.map((id) => {
              if (state.aliveCrewAmmos && !state.aliveCrewAmmos.includes(id)) return null;
              const cfg = AMMO_CONFIGS[id];
              const count = state.ammoCounts[id];
              const selected = state.selectedAmmo === id;
              const disabled = count <= 0;

              return (
                <TouchableOpacity
                  key={id}
                  style={[
                    styles.crewCard,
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
                    <Text style={styles.crewCount}>{id === 'iron_ball' ? '∞' : `x${count}`}</Text>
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

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'space-between',
  },
  topWrapper: {
    width: '100%',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  playerSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    padding: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.25)',
  },
  pctBadge: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#3b82f6',
  },
  pctText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
  },
  infoCol: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  playerName: {
    color: '#93c5fd',
    fontSize: 12,
    fontWeight: '800',
  },
  trophySmall: {
    color: '#fde047',
    fontSize: 11,
    fontWeight: '800',
  },
  hpTrack: {
    height: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 4,
    overflow: 'hidden',
    width: '100%',
  },
  hpFill: {
    height: '100%',
    borderRadius: 4,
  },
  vsCenter: {
    alignItems: 'center',
    minWidth: 105,
  },
  vsBadge: {
    backgroundColor: '#0f172a',
    paddingHorizontal: 12,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
  },
  vsText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  roundText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
    marginTop: 2,
    textShadowColor: 'rgba(0,0,0,0.8)',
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
  },
  leftUtility: {
    alignSelf: 'flex-end',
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
    gap: 8,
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
});
