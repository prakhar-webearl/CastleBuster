import { AmmoType } from '../../types/game';
import arenasConfig from './arenasConfig.json';

export interface ArenaReward {
  id: string;
  trophies: number;
  type: 'wood' | 'coins' | 'gems' | 'unit_card' | 'chest' | 'power';
  amount: number;
  label: string;
}

export interface ArenaNode {
  id: number;
  name: string;
  trophyStart: number;
  trophyEnd: number;
  sky: string;
  hill: string;
  ground: string;
  road: string;
  icon: string;
  unlockHint: string;
  heroUnlocks?: AmmoType[];
  rewards: ArenaReward[];
}

export const ALL_ARENAS: ArenaNode[] = arenasConfig.arenas as ArenaNode[];
export const BUSTER_HARBOR = arenasConfig.harbor;

export function getArenaForTrophies(trophies: number): ArenaNode {
  for (let i = ALL_ARENAS.length - 1; i >= 0; i--) {
    if (trophies >= ALL_ARENAS[i].trophyStart) return ALL_ARENAS[i];
  }
  return ALL_ARENAS[0];
}

export function getAllRewards(): ArenaReward[] {
  return ALL_ARENAS.flatMap((a) => a.rewards);
}

export function getClaimableRewards(trophies: number, claimedIds: string[]): ArenaReward[] {
  return getAllRewards().filter((r) => trophies >= r.trophies && !claimedIds.includes(r.id));
}

export function getNextMilestone(trophies: number): ArenaReward | null {
  const all = getAllRewards();
  return all.find((r) => r.trophies > trophies) ?? null;
}
