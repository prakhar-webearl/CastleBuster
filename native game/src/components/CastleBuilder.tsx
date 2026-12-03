import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BlockMaterial, CastleCell } from '../types/game';

interface CastleBuilderProps {
  coins: number;
  wood: number;
  castle: CastleCell[];
  onUpgradeCell: (col: number, row: number) => void;
  onBack: () => void;
}

const NEXT_MATERIAL: Record<BlockMaterial, { next: BlockMaterial; cost: number } | null> = {
  wood: { next: 'stone', cost: 100 },
  stone: { next: 'reinforced', cost: 250 },
  reinforced: null,
  roof: null,
};

const MAT_COLOR: Record<BlockMaterial, string> = {
  wood: '#b45309',
  stone: '#94a3b8',
  reinforced: '#334155',
  roof: '#2563eb',
};

export const CastleBuilder: React.FC<CastleBuilderProps> = ({
  coins,
  wood,
  castle,
  onUpgradeCell,
  onBack,
}) => {
  const getCell = (col: number, row: number) => castle.find((c) => c.col === col && c.row === row);

  return (
    <View style={styles.container}>
      {/* Top Resource Bar */}
      <View style={styles.topBar}>
        <View style={styles.resRow}>
          <View style={styles.resPill}>
            <Text style={styles.resText}>🪙 {coins}</Text>
          </View>
          <View style={styles.resPill}>
            <Text style={styles.resText}>🪵 {wood}</Text>
          </View>
        </View>
        <Text style={styles.title}>BUILD & UPGRADE CASTLE</Text>
        <TouchableOpacity style={styles.homeBtn} onPress={onBack} activeOpacity={0.85}>
          <Text style={styles.homeText}>✓ Done</Text>
        </TouchableOpacity>
      </View>

      {/* Interactive 3x3 Castle Grid */}
      <View style={styles.gridWrap}>
        {[2, 1, 0].map((row) => (
          <View key={row} style={styles.gridRow}>
            {[0, 1, 2].map((col) => {
              const cell = getCell(col, row);
              if (!cell) {
                const canBuildRoof = row === 2;
                const cost = 100;
                return (
                  <TouchableOpacity
                    key={col}
                    style={[styles.slotBox, styles.emptySlot]}
                    onPress={() => wood >= cost && onUpgradeCell(col, row)}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.slotLabel}>{canBuildRoof ? '+ Turret' : '+ Block'}</Text>
                    <Text style={styles.costText}>🪵 {cost}</Text>
                  </TouchableOpacity>
                );
              }
              const upgrade = NEXT_MATERIAL[cell.material];
              return (
                <TouchableOpacity
                  key={col}
                  style={[styles.slotBox, { backgroundColor: MAT_COLOR[cell.material] }]}
                  onPress={() => upgrade && wood >= upgrade.cost && onUpgradeCell(col, row)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.matName}>{cell.material.toUpperCase()}</Text>
                  {upgrade ? (
                    <Text style={styles.upgradeTag}>↑ {upgrade.next} (🪵{upgrade.cost})</Text>
                  ) : (
                    <Text style={styles.maxTag}>MAX</Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
        {/* Tank Tread Base Visual */}
        <View style={styles.hullBase}>
          <Text style={styles.hullText}>⚙️ WAR CHASSIS ON WHEELS ⚙️</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#7c2d12',
    paddingHorizontal: 22,
    paddingVertical: 14,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  resRow: {
    flexDirection: 'row',
    gap: 10,
  },
  resPill: {
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  resText: {
    color: '#fef08a',
    fontSize: 13,
    fontWeight: '800',
  },
  title: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
  },
  homeBtn: {
    backgroundColor: '#16a34a',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  homeText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '900',
  },
  gridWrap: {
    alignSelf: 'center',
    alignItems: 'center',
    gap: 6,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 8,
  },
  slotBox: {
    width: 112,
    height: 64,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#0f172a',
  },
  emptySlot: {
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    borderStyle: 'dashed',
    borderColor: '#f8fafc',
  },
  slotLabel: {
    color: '#f8fafc',
    fontSize: 12,
    fontWeight: '800',
  },
  costText: {
    color: '#fde047',
    fontSize: 11,
    fontWeight: '800',
  },
  matName: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '900',
  },
  upgradeTag: {
    color: '#fef08a',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  maxTag: {
    color: '#86efac',
    fontSize: 10,
    fontWeight: '900',
    marginTop: 2,
  },
  hullBase: {
    width: 356,
    height: 30,
    backgroundColor: '#78350f',
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  hullText: {
    color: '#fde68a',
    fontSize: 11,
    fontWeight: '900',
  },
});
