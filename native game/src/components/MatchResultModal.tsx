import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TurnOwner } from '../types/game';

interface MatchResultModalProps {
  winner: TurnOwner;
  trophyReward: number;
  blocksDestroyed: number;
  turns: number;
  onRematch: () => void;
  onMenu: () => void;
}

export const MatchResultModal: React.FC<MatchResultModalProps> = ({
  winner,
  trophyReward,
  blocksDestroyed,
  turns,
  onRematch,
  onMenu,
}) => {
  const isVictory = winner === 'player';

  return (
    <View style={styles.backdrop}>
      <View style={[styles.card, isVictory ? styles.winBorder : styles.loseBorder]}>
        <Text style={[styles.heading, { color: isVictory ? '#4ade80' : '#f87171' }]}>
          {isVictory ? '🏰 CASTLE BUSTED!' : '💥 DEFEAT'}
        </Text>
        <Text style={styles.sub}>
          {isVictory
            ? `You crushed the enemy stronghold in ${turns} turns!`
            : 'Your castle cores were destroyed.'}
        </Text>

        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{isVictory ? `+${trophyReward}` : '-10'}</Text>
            <Text style={styles.statLabel}>TROPHIES</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{blocksDestroyed}</Text>
            <Text style={styles.statLabel}>BLOCKS SMASHED</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{turns}</Text>
            <Text style={styles.statLabel}>TURNS</Text>
          </View>
        </View>

        <View style={styles.btnRow}>
          <TouchableOpacity style={styles.menuBtn} onPress={onMenu} activeOpacity={0.85}>
            <Text style={styles.btnText}>Main Menu</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.rematchBtn} onPress={onRematch} activeOpacity={0.85}>
            <Text style={styles.btnText}>⚔️ Rematch</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: 380,
    backgroundColor: '#1e293b',
    borderRadius: 18,
    padding: 22,
    alignItems: 'center',
    borderWidth: 2,
  },
  winBorder: { borderColor: '#4ade80' },
  loseBorder: { borderColor: '#f87171' },
  heading: {
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 1,
  },
  sub: {
    color: '#cbd5e1',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginVertical: 18,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#0f172a',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statVal: {
    color: '#fde047',
    fontSize: 18,
    fontWeight: '900',
  },
  statLabel: {
    color: '#94a3b8',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  menuBtn: {
    flex: 1,
    backgroundColor: '#334155',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  rematchBtn: {
    flex: 1,
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
});
