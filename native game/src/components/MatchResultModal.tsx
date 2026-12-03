import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TurnOwner } from '../types/game';

interface MatchResultModalProps {
  winner: TurnOwner;
  trophyReward: number;
  coinReward: number;
  woodReward: number;
  blocksDestroyed: number;
  turns: number;
  onDoubleRewards: () => void;
  onRematch: () => void;
  onMenu: () => void;
}

export const MatchResultModal: React.FC<MatchResultModalProps> = ({
  winner,
  trophyReward,
  coinReward,
  woodReward,
  blocksDestroyed,
  turns,
  onDoubleRewards,
  onRematch,
  onMenu,
}) => {
  const isVictory = winner === 'player';
  const [doubled, setDoubled] = useState(false);

  const shownTrophies = isVictory ? `+${trophyReward}` : '-10';
  const shownCoins = isVictory ? (doubled ? coinReward * 2 : coinReward) : 15;
  const shownWood = isVictory ? (doubled ? woodReward * 2 : woodReward) : 5;

  const handleDouble = () => {
    if (doubled) return;
    setDoubled(true);
    onDoubleRewards();
  };

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {/* Left 50% stays transparent so live smoking/celebrating castle is visible */}
      <View style={styles.leftPreview} pointerEvents="none" />

      {/* Bold Black Divider */}
      <View style={styles.divider} />

      {/* Right 50% Result Panel */}
      <View style={[styles.rightPanel, isVictory ? styles.winBg : styles.loseBg]}>
        {/* Header Banner: BATTLE + SUCCESSFUL / FAILED */}
        <View style={styles.titleWrap}>
          <View style={styles.battleBanner}>
            <Text style={[styles.battleWord, { color: isVictory ? '#38bdf8' : '#f87171' }]}>
              BATTLE
            </Text>
          </View>
          <Text style={styles.statusWord}>{isVictory ? 'SUCCESSFUL' : 'FAILED'}</Text>
        </View>

        <Text style={styles.subText}>
          {isVictory
            ? `Victory in ${turns} rounds • ${blocksDestroyed} blocks smashed`
            : `Defeated in ${turns} rounds • ${blocksDestroyed} blocks smashed`}
        </Text>

        {/* REWARDS Box */}
        <View style={styles.rewardsCard}>
          <View style={styles.rewardsHeader}>
            <Text style={styles.rewardsHeaderText}>REWARDS:</Text>
          </View>
          <View style={styles.rewardsRow}>
            <View style={styles.rewardSlot}>
              <Text style={styles.rewardIcon}>🏆</Text>
              <Text style={[styles.rewardVal, !isVictory && { color: '#fca5a5' }]}>
                {shownTrophies}
              </Text>
            </View>
            <View style={styles.rewardSlot}>
              <Text style={styles.rewardIcon}>🪙</Text>
              <Text style={styles.rewardVal}>{shownCoins}</Text>
            </View>
            <View style={styles.rewardSlot}>
              <Text style={styles.rewardIcon}>🪵</Text>
              <Text style={styles.rewardVal}>{shownWood}</Text>
            </View>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionsCol}>
          {isVictory && (
            <TouchableOpacity
              style={[styles.doubleBtn, doubled && styles.doubleDoneBtn]}
              onPress={handleDouble}
              disabled={doubled}
              activeOpacity={0.85}
            >
              <Text style={styles.doubleBtnText}>
                {doubled ? '✨ Rewards Doubled!' : '🎬 Double Rewards'}
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={isVictory ? styles.continueTextBtn : styles.yellowContinueBtn}
            onPress={onMenu}
            activeOpacity={0.85}
          >
            <Text style={isVictory ? styles.continueTextWhite : styles.continueTextDark}>
              Continue
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.rematchLink} onPress={onRematch} activeOpacity={0.8}>
            <Text style={styles.rematchText}>⚔️ Rematch</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    zIndex: 50,
  },
  leftPreview: {
    flex: 1,
  },
  divider: {
    width: 6,
    backgroundColor: '#09090b',
  },
  rightPanel: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 16,
  },
  winBg: {
    backgroundColor: '#1d4ed8',
  },
  loseBg: {
    backgroundColor: '#dc2626',
  },
  titleWrap: {
    alignItems: 'center',
    marginBottom: 4,
  },
  battleBanner: {
    backgroundColor: '#09090b',
    paddingHorizontal: 20,
    paddingVertical: 3,
    borderRadius: 6,
    transform: [{ rotate: '-1.5deg' }],
  },
  battleWord: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  statusWord: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 2,
    textShadowColor: '#09090b',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 2,
  },
  subText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 14,
  },
  rewardsCard: {
    width: '88%',
    backgroundColor: 'rgba(9, 9, 11, 0.34)',
    borderRadius: 12,
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
    marginBottom: 18,
  },
  rewardsHeader: {
    position: 'absolute',
    top: -10,
    backgroundColor: '#09090b',
    paddingHorizontal: 12,
    paddingVertical: 2,
    borderRadius: 5,
  },
  rewardsHeaderText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  rewardsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginTop: 4,
  },
  rewardSlot: {
    width: 62,
    height: 60,
    borderRadius: 10,
    backgroundColor: 'rgba(9, 9, 11, 0.55)',
    borderWidth: 2,
    borderColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  rewardIcon: {
    fontSize: 22,
  },
  rewardVal: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
    marginTop: 1,
  },
  actionsCol: {
    width: '72%',
    alignItems: 'center',
    gap: 10,
  },
  doubleBtn: {
    width: '100%',
    backgroundColor: '#9333ea',
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 2.5,
    borderColor: '#09090b',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  doubleDoneBtn: {
    backgroundColor: '#6b21a8',
    opacity: 0.8,
  },
  doubleBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
  },
  yellowContinueBtn: {
    width: '100%',
    backgroundColor: '#facc15',
    paddingVertical: 11,
    borderRadius: 11,
    borderWidth: 2.5,
    borderColor: '#09090b',
    alignItems: 'center',
  },
  continueTextDark: {
    color: '#09090b',
    fontSize: 16,
    fontWeight: '900',
  },
  continueTextBtn: {
    paddingVertical: 6,
    paddingHorizontal: 18,
  },
  continueTextWhite: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
    textShadowColor: '#09090b',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  rematchLink: {
    paddingVertical: 4,
  },
  rematchText: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 12,
    fontWeight: '800',
  },
});
