export type DifficultyBucket = 'weaker' | 'equal' | 'stronger' | 'boss';

export interface BucketConfig {
  id: DifficultyBucket;
  label: 'Easy' | 'Even' | 'Hard' | 'Very Hard' | 'Boss';
  color: string;
  weight: number;          // Base probability weight (sums to 100)
  minRatio: number;        // Min opponent power / player power
  maxRatio: number;        // Max opponent power / player power
  aiAccuracy: number;      // 0..1 (higher = tighter aim)
  rewardMultiplier: number;
  trophyLossMultiplier: number;
}

export const MATCHMAKING_BUCKETS: Record<DifficultyBucket, BucketConfig> = {
  weaker: {
    id: 'weaker',
    label: 'Easy',
    color: '#4ade80',
    weight: 25,
    minRatio: 0.7,
    maxRatio: 0.9,
    aiAccuracy: 0.45,
    rewardMultiplier: 0.75,
    trophyLossMultiplier: 1.35,
  },
  equal: {
    id: 'equal',
    label: 'Even',
    color: '#38bdf8',
    weight: 45,
    minRatio: 0.9,
    maxRatio: 1.1,
    aiAccuracy: 0.65,
    rewardMultiplier: 1.0,
    trophyLossMultiplier: 1.0,
  },
  stronger: {
    id: 'stronger',
    label: 'Hard',
    color: '#facc15',
    weight: 25,
    minRatio: 1.1,
    maxRatio: 1.3,
    aiAccuracy: 0.8,
    rewardMultiplier: 1.35,
    trophyLossMultiplier: 0.75,
  },
  boss: {
    id: 'boss',
    label: 'Very Hard',
    color: '#f87171',
    weight: 5,
    minRatio: 1.3,
    maxRatio: 1.5,
    aiAccuracy: 0.9,
    rewardMultiplier: 1.75,
    trophyLossMultiplier: 0.5,
  },
};

export const POWER_WEIGHTS = {
  hp: 0.9,
  tier: 45,
  blockCount: 40,
  speedBonus: 80,
};

export const ADAPTIVE_TUNING = {
  winStreakThreshold: 3,
  winStreakShift: 15,   // +15% toward stronger/boss
  loseStreakThreshold: 3,
  loseStreakShift: 20,  // +20% toward weaker/equal (pity system)
  newbieMatchesCount: 4,
};

export const BOT_NAMES = [
  'IronBaron',
  'TimberKing',
  'GearCrusher',
  'SiegeMaster',
  'CannonDuke',
  'StoneVanguard',
  'CobaltKnight',
  'RedAdmiral',
  'FrostCaptain',
  'MagmaLord',
];
