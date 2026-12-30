import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { OwnedUnit } from '../features/units/unitsRules';
import { WarRigId } from '../features/castle/warRigsConfig';
import { AmmoType, CastleCell } from '../types/game';
import { DailyTasksState } from '../features/economy/dailyTasks';
import { QuestHistory } from '../features/economy/questHistory';
import { PlayerProfile } from '../features/profile';
import type { BattleRecord } from '../features/battleRecord';
import type { OpenBattle } from '../store/battleResult';
import type { DailyClaim } from '../store/dailyReward';
import type { MailMarks } from '../store/mailStore';

export const STORAGE_KEY = 'ironfort_save_v1';

export interface PersistedGameProgress {
  trophies: number;
  /** The most trophies the player ever had. */
  bestTrophies?: number;
  coins: number;
  wood: number;
  gems: number;
  /** Owned battle powers (shield / bomb). One of each is free once; more are bought with gems. */
  powerInv?: { shield: number; bomb: number };
  playerCastle: CastleCell[];
  selectedRig?: WarRigId;
  /** Legacy (pre box-grid) rig level; read once to migrate old saves. */
  warRigLevel?: number;
  /** War rig deck boxes, one letter per box in slot order: w(ood) / s(teel) / g(reen). */
  warRigBoxes?: string;
  rigCrewBoxes?: number[];
  /** War rig boxes still being built / upgraded: cell index -> start/end time (ms). */
  rigBuild?: Record<string, { start: number; end: number; from?: string }>;
  ownedUnits: OwnedUnit[];
  /** Hero being trained (upgrade waits for its timer). */
  heroTraining?: { id: string; levels: number; start: number; end: number } | null;
  /** The arena builder: his level (1..3), and the time he is going up a level (it counts when that is over). */
  builder?: { level: number; upgrade: { start: number; end: number } | null };
  equippedIds: (AmmoType | null)[];
  claimedRewardIds: string[];
  /** Hero cards won in battle and not claimed yet: hero id -> number of cards. */
  pendingCards?: Partial<Record<AmmoType, number>>;
  recentResults: ('win' | 'loss')[];
  /** Last enemy teams, so the same team does not come back right away. */
  recentEnemyTeams?: string[];
  /** Finished battles (every 5th is a boss) and wins in a row. */
  battlesPlayed?: number;
  winStreak?: number;
  /** All battles so far: wins, losses, best streak, playtime, best heroes. */
  record?: BattleRecord;
  /** The battle being played, so closing the game in it still counts. */
  openBattle?: OpenBattle | null;
  /** One-time Mad Max welcome bonus already paid out. */
  madMaxBonusClaimed?: boolean;
  /** Mad Max level trophies (the castle level keeps using `trophies`). */
  madTrophies?: number;
  /** True once castle and Mad Max share the one `trophies` count. */
  sharedTrophies?: boolean;
  gameMode?: 'castle' | 'madmax';
  /** Crew line-up remembered per main level. */
  equipByMode?: Partial<Record<'castle' | 'madmax', (string | null)[]>>;
  /** Epoch ms of the last Daily Reward claim (0 = never). */
  lastDailyClaimAt?: number;
  /** A daily reward the server may not know about yet. */
  dailyClaim?: DailyClaim | null;
  /** Mailbox: ids of the messages read and the gifts taken. */
  mail?: MailMarks;
  /** Today's Daily Tasks and their progress (a new list each local day). */
  dailyTasks?: DailyTasksState;
  /** This week's Weekly Quests and their progress (a new list each Monday). */
  weeklyQuests?: DailyTasksState;
  /** The quests before them and the rewards collected (weekly report). */
  questHistory?: QuestHistory;
  /** Name, picture, banner and shown heroes picked on the Profile page. */
  profile?: PlayerProfile;
}

function isWebLocalStorageAvailable(): boolean {
  return Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export async function loadGameProgress(): Promise<Partial<PersistedGameProgress> | null> {
  try {
    let raw: string | null = null;
    if (isWebLocalStorageAvailable()) {
      raw = window.localStorage.getItem(STORAGE_KEY);
    } else {
      raw = await AsyncStorage.getItem(STORAGE_KEY);
    }
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Partial<PersistedGameProgress>;
  } catch {
    return null;
  }
}

export async function saveGameProgress(data: PersistedGameProgress): Promise<void> {
  try {
    const serialized = JSON.stringify(data);
    if (isWebLocalStorageAvailable()) {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    } else {
      await AsyncStorage.setItem(STORAGE_KEY, serialized);
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
