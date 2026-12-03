import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AMMO_CONFIGS } from '../game/castleLayouts';
import { AmmoType, BattleState, GadgetType } from '../types/game';

const CREW_PORTRAITS: Record<AmmoType, any> = {
  iron_ball: require('../../assets/sprites/crew_iron_ball.png'),
  goblin_bomber: require('../../assets/sprites/crew_goblin_bomber.png'),
  archer: require('../../assets/sprites/crew_archer.png'),
  wizard: require('../../assets/sprites/crew_wizard.png'),
};

interface BattleHUDProps {
  state: BattleState;
  playerTrophies: number;
  enemyName: string;
  enemyTrophies: number;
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
  onSelectAmmo,
  onActivateGadget,
  onMoveBoat,
  onToggleZoom,
  onQuit,
}) => {
  const isPlayerTurn = state.turn === 'player' && !state.isResolvingShot && !state.winner;

  return (
    <View style={styles.container} pointerEvents="box-none">
      {/* Top Match Bar (Player vs Enemy + Round) */}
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

        {/* Center VS + Round */}
        <View style={styles.vsCenter}>
          <View style={styles.vsBadge}>
            <Text style={styles.vsText}>VS</Text>
          </View>
          <Text style={styles.roundText}>
            ROUND {state.round}/{state.maxRounds}
          </Text>
          <View style={[styles.turnChip, state.turn === 'player' ? styles.turnBlue : styles.turnRed]}>
            <Text style={styles.turnChipText}>
              {state.isResolvingShot
                ? 'FIRING'
                : state.turn === 'player'
                ? `YOUR TURN • ${state.turnSecondsLeft}s`
                : 'ENEMY TURN'}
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
              <Text style={[styles.playerName, { color: '#fca5a5' }]}>{enemyName}</Text>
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

      {/* Middle Area: Aiming Readout or Turn 1 Hint */}
      <View style={styles.midRow} pointerEvents="box-none">
        <View style={styles.leftUtility} pointerEvents="box-none">
          {isPlayerTurn && (
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <TouchableOpacity
                style={styles.moveBtn}
                onPressIn={() => onMoveBoat(-1)}
                onPressOut={() => onMoveBoat(0)}
                activeOpacity={0.75}
              >
                <Text style={styles.moveText}>◀</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.moveBtn}
                onPressIn={() => onMoveBoat(1)}
                onPressOut={() => onMoveBoat(0)}
                activeOpacity={0.75}
              >
                <Text style={styles.moveText}>▶</Text>
              </TouchableOpacity>
            </View>
          )}
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            <TouchableOpacity style={styles.exitBtn} onPress={onQuit} activeOpacity={0.8}>
              <Text style={styles.exitText}>✕</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.exitBtn} onPress={onToggleZoom} activeOpacity={0.8}>
              <Text style={styles.exitText}>🔍</Text>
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

        {/* Right-Side Gadget + Crew Card Stack (hidden when not your turn!) */}
        {isPlayerTurn ? (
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

          <View style={styles.crewStack}>
            {AMMO_ORDER.map((id) => {
              const cfg = AMMO_CONFIGS[id];
              const count = state.ammoCounts[id];
              const selected = state.selectedAmmo === id;
              const disabled = !isPlayerTurn || count <= 0;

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
                  <View style={styles.crewPortraitWrap}>
                    <Image source={CREW_PORTRAITS[id]} style={styles.crewPortrait} resizeMode="contain" />
                  </View>
                  <View style={styles.crewMeta}>
                    <Text style={styles.crewLvl}>Lv.{cfg.level}</Text>
                    <Text style={styles.crewCount}>{id === 'iron_ball' ? '∞' : `x${count}`}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
        ) : (
          <View />
        )}
      </View>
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
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    marginBottom: 6,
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
  crewStack: {
    gap: 6,
  },
  crewCard: {
    width: 78,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'rgba(148, 163, 184, 0.35)',
  },
  crewPortraitWrap: {
    width: 30,
    height: 30,
    borderRadius: 7,
    backgroundColor: 'rgba(226, 232, 240, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  crewPortrait: {
    width: 28,
    height: 28,
  },
  crewCardSelected: {
    borderColor: '#facc15',
    backgroundColor: '#1e293b',
  },
  crewIcon: {
    fontSize: 18,
  },
  crewMeta: {
    alignItems: 'flex-end',
  },
  crewLvl: {
    color: '#93c5fd',
    fontSize: 9,
    fontWeight: '800',
  },
  crewCount: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '900',
  },
  disabledBtn: {
    opacity: 0.45,
  },
});
