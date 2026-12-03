import React, { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { getArenaForTrophies, getNextMilestone } from '../features/arenas/arenaRules';
import { AMMO_CONFIGS, ARENA_PRESETS } from '../game/castleLayouts';
import { AmmoType, ArenaPreset } from '../types/game';

const ARENA_BACKGROUNDS: Record<ArenaPreset['theme'], any> = {
  jungle: require('../../assets/backgrounds/bg_jungle.webp'),
  snow: require('../../assets/backgrounds/bg_snow.webp'),
  crystal: require('../../assets/backgrounds/bg_crystal.webp'),
  lava: require('../../assets/backgrounds/bg_lava.webp'),
};

const PLAYER_CASTLE_SPRITE = require('../../assets/sprites/player_castle.webp');

const CREW_SPRITES: Record<AmmoType, any> = {
  iron_ball: require('../../assets/sprites/crew_iron_ball.webp'),
  goblin_bomber: require('../../assets/sprites/crew_goblin_bomber.webp'),
  archer: require('../../assets/sprites/crew_archer.webp'),
  wizard: require('../../assets/sprites/crew_wizard.webp'),
};

const CREW_ORDER: AmmoType[] = ['iron_ball', 'goblin_bomber', 'archer', 'wizard'];

interface MainMenuProps {
  trophies: number;
  coins: number;
  wood: number;
  selectedArenaId: string;
  onSelectArena: (arena: ArenaPreset) => void;
  onOpenBuilder: () => void;
  onOpenUnits: () => void;
  onOpenRoad: () => void;
  unitsBadgeCount?: number;
  castleBadgeCount?: number;
  roadBadgeCount?: number;
  onStartBattle: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  trophies,
  coins,
  wood,
  selectedArenaId,
  onSelectArena,
  onOpenBuilder,
  onOpenUnits,
  onOpenRoad,
  unitsBadgeCount = 0,
  castleBadgeCount = 0,
  roadBadgeCount = 0,
  onStartBattle,
}) => {
  const [crewModalOpen, setCrewModalOpen] = useState(false);
  const [infoModalOpen, setInfoModalOpen] = useState(false);

  const arenaIndex = useMemo(() => {
    const idx = ARENA_PRESETS.findIndex((a) => a.id === selectedArenaId);
    return idx >= 0 ? idx : 0;
  }, [selectedArenaId]);

  const currentArena = ARENA_PRESETS[arenaIndex];
  const roadArena = getArenaForTrophies(trophies);
  const nextRoadMilestone = getNextMilestone(trophies);
  const nextMilestone = nextRoadMilestone ? nextRoadMilestone.trophies : roadArena.trophyEnd;
  const span = Math.max(1, roadArena.trophyEnd - roadArena.trophyStart);
  const progressPct = Math.max(4, Math.min(100, Math.round(((trophies - roadArena.trophyStart) / span) * 100)));

  const cycleArena = (delta: number) => {
    const nextIdx = (arenaIndex + delta + ARENA_PRESETS.length) % ARENA_PRESETS.length;
    onSelectArena(ARENA_PRESETS[nextIdx]);
  };

  return (
    <View style={styles.outerRoot}>
      <Image
        source={ARENA_BACKGROUNDS[currentArena.theme]}
        style={styles.bgImage}
        resizeMode="cover"
      />
      <View style={styles.container}>
        {/* Subtle top/bottom vignette for crisp HUD readability */}
      <View style={styles.topScrim} pointerEvents="none" />

      {/* TOP HUD BAR */}
      <View style={styles.topBar}>
        {/* Top-Left Player Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarBox}>
            <Image source={CREW_SPRITES.iron_ball} style={styles.avatarImg} resizeMode="contain" />
          </View>
          <View>
            <Text style={styles.playerName}>Commander</Text>
            <View style={styles.rankRow}>
              <Text style={styles.rankText}>IRONFORT • Vanguard</Text>
              <Text style={styles.trophyInline}>🏆 {trophies}</Text>
            </View>
          </View>
        </View>

        {/* Top-Center Resource Pills */}
        <View style={styles.resRow}>
          <View style={styles.resPill}>
            <Text style={styles.resIcon}>🪙</Text>
            <Text style={styles.resVal}>{coins}</Text>
          </View>
          <View style={styles.resPill}>
            <Text style={styles.resIcon}>🪵</Text>
            <Text style={styles.resVal}>{wood}</Text>
          </View>
          <View style={styles.resPill}>
            <Text style={styles.resIcon}>⚔️</Text>
            <Text style={styles.resVal}>Lv.20</Text>
          </View>
        </View>

        {/* Top-Right Utility Buttons */}
        <View style={styles.topActions}>
          <TouchableOpacity
            style={styles.utilBtn}
            onPress={() => setCrewModalOpen(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.utilIcon}>👥</Text>
            <Text style={styles.utilLabel}>CREW</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.utilBtn}
            onPress={() => setInfoModalOpen(true)}
            activeOpacity={0.85}
          >
            <Text style={styles.utilIcon}>⚙️</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* CENTER GROUND SHOWCASE: Live Wheeled Fortress & Crew sitting on the grass */}
      <View style={styles.castleStage} pointerEvents="none">
        <Image
          source={PLAYER_CASTLE_SPRITE}
          style={styles.castleHeroImg}
          resizeMode="contain"
        />
        <View style={styles.crewLineup}>
          {CREW_ORDER.map((id) => (
            <Image
              key={id}
              source={CREW_SPRITES[id]}
              style={styles.lobbyCrewImg}
              resizeMode="contain"
            />
          ))}
        </View>
      </View>

      {/* MIDDLE STAGE: SIDE DOCKS + TOP-CENTER ARENA SELECTOR */}
      <View style={styles.middleStage} pointerEvents="box-none">
        {/* Left Quick Arena Switcher */}
        <View style={styles.leftDock}>
          <Text style={styles.dockHeader}>ARENAS</Text>
          {ARENA_PRESETS.map((arena, idx) => {
            const active = arena.id === currentArena.id;
            return (
              <TouchableOpacity
                key={arena.id}
                style={[styles.arenaChip, active && styles.arenaChipActive]}
                onPress={() => onSelectArena(arena)}
                activeOpacity={0.85}
              >
                <Text style={[styles.arenaChipText, active && styles.arenaChipTextActive]}>
                  {idx + 1}. {arena.name.split(' ')[0]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Top-Center Arena Banner & Progress */}
        <View style={styles.centerTop} pointerEvents="box-none">
          <View style={styles.arenaSelectorRow}>
            <TouchableOpacity
              style={styles.arrowBtn}
              onPress={() => cycleArena(-1)}
              activeOpacity={0.8}
            >
              <Text style={styles.arrowText}>◀</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.arenaProgressCard} onPress={onOpenRoad} activeOpacity={0.85}>
              {roadBadgeCount > 0 && (
                <View style={styles.redBadge}>
                  <Text style={styles.redBadgeText}>{roadBadgeCount}</Text>
                </View>
              )}
              <View style={styles.arenaBadge}>
                <Text style={styles.arenaBadgeSmall}>ARENA {roadArena.id}</Text>
                <Text style={styles.arenaBadgeName}>{roadArena.name.toUpperCase()}</Text>
              </View>
              <View style={styles.progressCol}>
                <View style={styles.progressLabels}>
                  <Text style={styles.progressTrophy}>🏆 {trophies}/{nextMilestone}</Text>
                  <Text style={styles.progressReward}>+{currentArena.trophyReward} 🏆  +{currentArena.coinReward} 🪙</Text>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
                </View>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.arrowBtn}
              onPress={() => cycleArena(1)}
              activeOpacity={0.8}
            >
              <Text style={styles.arrowText}>▶</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Right Side Dock: Castle Builder & Units */}
        <View style={styles.rightDock}>
          <TouchableOpacity
            style={styles.dockBtn}
            onPress={onOpenBuilder}
            activeOpacity={0.85}
          >
            {castleBadgeCount > 0 && (
              <View style={styles.redBadge}>
                <Text style={styles.redBadgeText}>{castleBadgeCount}</Text>
              </View>
            )}
            <Text style={styles.dockBtnIcon}>🏰</Text>
            <Text style={styles.dockBtnLabel}>CASTLE</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.dockBtn}
            onPress={onOpenUnits}
            activeOpacity={0.85}
          >
            {unitsBadgeCount > 0 && (
              <View style={styles.redBadge}>
                <Text style={styles.redBadgeText}>{unitsBadgeCount}</Text>
              </View>
            )}
            <Text style={styles.dockBtnIcon}>🛡️</Text>
            <Text style={styles.dockBtnLabel}>UNITS</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* BOTTOM BAR: FORGE CARD + BATTLE BUTTON */}
      <View style={styles.bottomBar}>
        {/* Bottom-Left: Forge / Upgrade Fortress Card */}
        <Pressable
          style={({ pressed }) => [
            styles.forgeCard,
            pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
          ]}
          onPress={onOpenBuilder}
        >
          <View style={styles.forgeBadge}>
            <Text style={styles.forgeIcon}>⚒️</Text>
          </View>
          <View>
            <Text style={styles.forgeTitle}>FORGE & UPGRADE</Text>
            <Text style={styles.forgeSub}>Reinforce Walls • 🪵 {wood} Wood</Text>
          </View>
        </Pressable>

        {/* Bottom-Right: Arena Rewards Strip + Big Golden BATTLE Button */}
        <View style={styles.battleDock}>
          <View style={styles.rewardStrip}>
            <Text style={styles.rewardStripTitle}>WIN REWARDS</Text>
            <Text style={styles.rewardStripVal}>
              +{currentArena.trophyReward} 🏆   +{currentArena.coinReward} 🪙   +{currentArena.woodReward} 🪵
            </Text>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.battleBtn,
              pressed && { opacity: 0.88, transform: [{ scale: 0.97 }] },
            ]}
            onPress={onStartBattle}
          >
            <Text style={styles.battleBtnText}>BATTLE</Text>
          </Pressable>
        </View>
      </View>

      {/* CREW ROSTER MODAL */}
      <Modal visible={crewModalOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>IRONFORT CREW ROSTER</Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setCrewModalOpen(false)}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.crewGrid}>
              {CREW_ORDER.map((id) => {
                const cfg = AMMO_CONFIGS[id];
                return (
                  <View key={id} style={styles.crewRosterItem}>
                    <Image source={CREW_SPRITES[id]} style={styles.rosterImg} resizeMode="contain" />
                    <Text style={styles.rosterName}>{cfg.name}</Text>
                    <Text style={styles.rosterLvl}>Lv.{cfg.level}</Text>
                    <Text style={styles.rosterStat}>⚔️ DMG {cfg.damage}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>

      {/* GAME INFO / SETTINGS MODAL */}
      <Modal visible={infoModalOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxWidth: 420 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>IRONFORT • HOW TO PLAY</Text>
              <TouchableOpacity
                style={styles.modalClose}
                onPress={() => setInfoModalOpen(false)}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.infoBody}>
              • Drag anywhere on the battlefield to aim your cannon and release to fire.{"\n"}
              • Tap any crew member inside your castle or on the right dock to switch ammo.{"\n"}
              • Use Shield 🛡️ and Hull Cannon 🧨 gadgets at the right moment to win!{"\n"}
              • Upgrade your fortress walls in the Forge using Wood 🪵 earned from battles.
            </Text>
          </View>
        </View>
      </Modal>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerRoot: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  bgImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  topScrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 90,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.86)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#38bdf8',
  },
  avatarBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#1e293b',
    borderWidth: 1.5,
    borderColor: '#facc15',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 34,
    height: 34,
  },
  playerName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 1,
  },
  rankText: {
    color: '#93c5fd',
    fontSize: 10,
    fontWeight: '700',
  },
  trophyInline: {
    color: '#fde047',
    fontSize: 11,
    fontWeight: '900',
  },
  resRow: {
    flexDirection: 'row',
    gap: 8,
  },
  resPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.86)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(248, 250, 252, 0.28)',
  },
  resIcon: {
    fontSize: 13,
  },
  resVal: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  topActions: {
    flexDirection: 'row',
    gap: 8,
  },
  utilBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.45)',
  },
  utilIcon: {
    fontSize: 14,
  },
  utilLabel: {
    color: '#f8fafc',
    fontSize: 11,
    fontWeight: '900',
  },
  middleStage: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  leftDock: {
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    padding: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.3)',
  },
  dockHeader: {
    color: '#94a3b8',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    textAlign: 'center',
  },
  arenaChip: {
    backgroundColor: 'rgba(30, 41, 59, 0.9)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  arenaChipActive: {
    backgroundColor: '#0284c7',
    borderColor: '#facc15',
  },
  arenaChipText: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '800',
  },
  arenaChipTextActive: {
    color: '#ffffff',
  },
  centerTop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingHorizontal: 10,
    height: '100%',
    paddingTop: 2,
  },
  arenaSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  arrowBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1.5,
    borderColor: '#facc15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  arrowText: {
    color: '#fef08a',
    fontSize: 12,
    fontWeight: '900',
  },
  arenaProgressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#475569',
  },
  arenaBadge: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: '#38bdf8',
    alignItems: 'center',
  },
  arenaBadgeSmall: {
    color: '#38bdf8',
    fontSize: 9,
    fontWeight: '900',
  },
  arenaBadgeName: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
  },
  progressCol: {
    width: 170,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  progressTrophy: {
    color: '#fde047',
    fontSize: 10,
    fontWeight: '900',
  },
  progressReward: {
    color: '#cbd5e1',
    fontSize: 9,
    fontWeight: '800',
  },
  progressTrack: {
    height: 10,
    backgroundColor: '#0f172a',
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#334155',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#facc15',
  },
  castleStage: {
    position: 'absolute',
    bottom: 14,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  castleHeroImg: {
    width: 158,
    height: 158,
  },
  crewLineup: {
    flexDirection: 'row',
    gap: 8,
    marginTop: -20,
  },
  lobbyCrewImg: {
    width: 36,
    height: 36,
  },
  rightDock: {
    gap: 10,
  },
  dockBtn: {
    width: 66,
    height: 60,
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#64748b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dockBtnIcon: {
    fontSize: 22,
  },
  dockBtnLabel: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
    marginTop: 2,
  },
  redBadge: {
    position: 'absolute',
    top: -6,
    left: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: '#ef4444',
    borderWidth: 2,
    borderColor: '#09090b',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    zIndex: 5,
  },
  redBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '900',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  forgeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#eab308',
  },
  forgeBadge: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#78350f',
    borderWidth: 1.5,
    borderColor: '#facc15',
    justifyContent: 'center',
    alignItems: 'center',
  },
  forgeIcon: {
    fontSize: 20,
  },
  forgeTitle: {
    color: '#fef08a',
    fontSize: 13,
    fontWeight: '900',
  },
  forgeSub: {
    color: '#cbd5e1',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 1,
  },
  battleDock: {
    alignItems: 'flex-end',
    gap: 6,
  },
  rewardStrip: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#38bdf8',
    alignItems: 'center',
  },
  rewardStripTitle: {
    color: '#93c5fd',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  rewardStripVal: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
  battleBtn: {
    backgroundColor: '#facc15',
    paddingHorizontal: 46,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 2.5,
    borderColor: '#0f172a',
    borderBottomWidth: 6,
    borderBottomColor: '#ca8a04',
  },
  battleBtnText: {
    color: '#0f172a',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 560,
    backgroundColor: '#1e293b',
    borderRadius: 18,
    padding: 16,
    borderWidth: 2,
    borderColor: '#38bdf8',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    color: '#fef08a',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  modalClose: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseText: {
    color: '#ffffff',
    fontWeight: '900',
    fontSize: 14,
  },
  crewGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  crewRosterItem: {
    flex: 1,
    backgroundColor: '#0f172a',
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#334155',
  },
  rosterImg: {
    width: 64,
    height: 64,
    marginBottom: 6,
  },
  rosterName: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
  },
  rosterLvl: {
    color: '#38bdf8',
    fontSize: 10,
    fontWeight: '800',
    marginTop: 2,
  },
  rosterStat: {
    color: '#facc15',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 4,
  },
  infoBody: {
    color: '#e2e8f0',
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '600',
  },
});
