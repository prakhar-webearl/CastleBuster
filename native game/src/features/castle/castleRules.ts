import { BlockMaterial, CastleCell } from '../../types/game';
import castleConfig from './castleConfig.json';

export interface CastleStats {
  level: number;
  maxBlocks: number;
  builtCount: number;
  totalHp: number;
  totalWeight: number;
  speedMultiplier: number; // 0.45 .. 1.0
  maxTierLabel: string;
}

const MAT_HP: Record<BlockMaterial, number> = {
  wood: 120,
  stone: 220,
  reinforced: 360,
  roof: 140,
};

const MAT_WEIGHT: Record<BlockMaterial, number> = {
  wood: 10,
  stone: 16,
  reinforced: 26,
  roof: 11,
};

/**
 * Pure function: checks whether an empty (col, row) slot can be built.
 * Dependency rule: row 0 is always supported by the boat hull;
 * row > 0 requires a built block directly underneath at (col, row - 1).
 */
export function canBuildSlot(
  castle: CastleCell[],
  col: number,
  row: number,
  maxBlocks: number
): { ok: boolean; reason?: string } {
  if (castle.some((c) => c.col === col && c.row === row)) {
    return { ok: false, reason: 'Slot already built' };
  }
  if (castle.length >= maxBlocks) {
    return { ok: false, reason: `Max ${maxBlocks} blocks reached` };
  }
  if (row > 0) {
    const below = castle.find((c) => c.col === col && c.row === row - 1);
    if (!below) {
      return { ok: false, reason: 'Build floor below first' };
    }
    if (below.buildEndsAt && below.buildEndsAt > Date.now()) {
      return { ok: false, reason: 'Wait for floor below' };
    }
  }
  return { ok: true };
}

/**
 * Pure function: checks whether a built block can be removed/sold.
 * Cannot remove if another block sits directly on top of it at (col, row + 1).
 */
export function canRemoveBlock(
  castle: CastleCell[],
  col: number,
  row: number
): { ok: boolean; reason?: string } {
  if (castle.length <= 1) {
    return { ok: false, reason: 'Keep at least 1 block' };
  }
  const above = castle.find((c) => c.col === col && c.row === row + 1);
  if (above) {
    return { ok: false, reason: 'Remove block above first' };
  }
  return { ok: true };
}

/**
 * Pure function: computes Castle Level, Max Blocks, Total HP, Weight, and Battle Speed Factor.
 */
export function computeCastleStats(castle: CastleCell[]): CastleStats {
  const readyOrBuilding = castle;
  const totalHp = readyOrBuilding.reduce((s, c) => s + (MAT_HP[c.material] ?? 120), 0);
  const totalWeight = readyOrBuilding.reduce((s, c) => s + (MAT_WEIGHT[c.material] ?? 10), 0);

  const upgradedCount = readyOrBuilding.filter(
    (c) => c.material === 'stone' || c.material === 'reinforced'
  ).length;
  const level = Math.max(1, 1 + (readyOrBuilding.length - 1) + upgradedCount);
  const maxBlocks = 3;

  const cap = castleConfig.foundationCapacity;
  const speedMultiplier = Math.max(0.45, Math.min(1.0, cap / Math.max(40, totalWeight)));

  const hasIron = readyOrBuilding.some((c) => c.material === 'reinforced');
  const hasStone = readyOrBuilding.some((c) => c.material === 'stone');
  const maxTierLabel = hasIron ? 'Stone-Iron' : hasStone ? 'Wood-Stone' : 'Wood';

  return {
    level,
    maxBlocks,
    builtCount: readyOrBuilding.length,
    totalHp,
    totalWeight,
    speedMultiplier: Number(speedMultiplier.toFixed(2)),
    maxTierLabel,
  };
}
