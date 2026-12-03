import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ARENA_PRESETS } from '../game/castleLayouts';
import { ArenaPreset } from '../types/game';

const ARENA_THUMBNAILS: Record<ArenaPreset['theme'], any> = {
  jungle: require('../../assets/backgrounds/bg_jungle.jpg'),
  snow: require('../../assets/backgrounds/bg_snow.jpg'),
  crystal: require('../../assets/backgrounds/bg_crystal.jpg'),
  lava: require('../../assets/backgrounds/bg_lava.jpg'),
};

interface MainMenuProps {
  trophies: number;
  coins: number;
  wood: number;
  selectedArenaId: string;
  onSelectArena: (arena: ArenaPreset) => void;
  onOpenBuilder: () => void;
  onStartBattle: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  trophies,
  coins,
  wood,
  selectedArenaId,
  onSelectArena,
  onOpenBuilder,
  onStartBattle,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>CASTLE BUSTERS</Text>
          <Text style={styles.subtitle}>Wage War on Wheels • 1v1 Destructible Siege</Text>
        </View>
        <View style={styles.resRow}>
          <View style={styles.resPill}>
            <Text style={styles.resText}>🪙 {coins}</Text>
          </View>
          <View style={styles.resPill}>
            <Text style={styles.resText}>🪵 {wood}</Text>
          </View>
          <View style={[styles.resPill, styles.trophyPill]}>
            <Text style={styles.trophyText}>🏆 {trophies}</Text>
          </View>
        </View>
      </View>

      <Text style={styles.sectionTitle}>CHOOSE BATTLE ARENA</Text>
      <View style={styles.scrollWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.arenaRow}
        >
          {ARENA_PRESETS.map((arena) => {
            const active = arena.id === selectedArenaId;
            return (
              <TouchableOpacity
                key={arena.id}
                style={[styles.arenaCard, active && styles.arenaCardActive]}
                onPress={() => onSelectArena(arena)}
                activeOpacity={0.85}
              >
                <View style={[styles.arenaBanner, { backgroundColor: arena.skyTop, overflow: 'hidden' }]}>
                  <Image
                    source={ARENA_THUMBNAILS[arena.theme]}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                  />
                  <Text style={styles.rewardTag}>+{arena.trophyReward} 🏆  +{arena.woodReward} 🪵</Text>
                </View>
                <Text style={styles.arenaName}>{arena.name}</Text>
                <Text style={styles.arenaSub}>{arena.subtitle}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.footer}>
        <Pressable
          style={({ pressed }) => [styles.buildBtn, pressed && { opacity: 0.75, transform: [{ scale: 0.97 }] }]}
          onPress={() => {
            console.log('[MainMenu] BUILD CASTLE pressed');
            onOpenBuilder();
          }}
        >
          <Text style={styles.buildBtnText}>🏗️ BUILD CASTLE</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.playBtn, pressed && { opacity: 0.75, transform: [{ scale: 0.97 }] }]}
          onPress={() => {
            console.log('[MainMenu] BATTLE NOW pressed');
            onStartBattle();
          }}
        >
          <Text style={styles.playBtnText}>⚔️ BATTLE NOW</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
    paddingHorizontal: 44,
    paddingTop: 16,
    paddingBottom: 22,
    justifyContent: 'space-between',
  },
  scrollWrap: {
    height: 146,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    color: '#f8fafc',
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  resRow: {
    flexDirection: 'row',
    gap: 8,
  },
  resPill: {
    backgroundColor: '#1e293b',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(148,163,184,0.25)',
  },
  resText: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '800',
  },
  trophyPill: {
    backgroundColor: 'rgba(234, 179, 8, 0.16)',
    borderColor: '#eab308',
  },
  trophyText: {
    color: '#fde047',
    fontSize: 13,
    fontWeight: '800',
  },
  sectionTitle: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 8,
    marginBottom: 6,
  },
  arenaRow: {
    gap: 12,
    paddingRight: 20,
  },
  arenaCard: {
    width: 210,
    backgroundColor: '#1e293b',
    borderRadius: 14,
    padding: 10,
    borderWidth: 2,
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
  arenaCardActive: {
    borderColor: '#38bdf8',
    backgroundColor: '#1e3a5f',
  },
  arenaBanner: {
    height: 58,
    borderRadius: 10,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    padding: 6,
    marginBottom: 8,
  },
  rewardTag: {
    color: '#fef08a',
    fontSize: 10,
    fontWeight: '800',
    backgroundColor: 'rgba(0,0,0,0.48)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  arenaName: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '800',
  },
  arenaSub: {
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 3,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 16,
    marginTop: 6,
    zIndex: 10,
    elevation: 10,
  },
  buildBtn: {
    backgroundColor: '#eab308',
    paddingHorizontal: 26,
    paddingVertical: 13,
    borderRadius: 14,
    borderBottomWidth: 4,
    borderBottomColor: '#ca8a04',
  },
  buildBtnText: {
    color: '#0f172a',
    fontSize: 15,
    fontWeight: '900',
  },
  playBtn: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 34,
    paddingVertical: 13,
    borderRadius: 14,
    borderBottomWidth: 4,
    borderBottomColor: '#b91c1c',
  },
  playBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
});
