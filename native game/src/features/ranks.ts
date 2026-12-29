export type RankName = 'Recruit' | 'Soldier' | 'Knight' | 'Captain' | 'Vanguard' | 'Champion' | 'Warlord' | 'Legend';

/** The player's title under the name, on the home card and the profile card. It goes by trophies alone. */
export interface PlayerRank {
  name: RankName;
  /** Trophies it starts at: each is the start of an arena on the Trophy Road. */
  from: number;
  /** Colours of its badge (components/RankBadge.tsx): the shield from top to bottom, its edge, and the wings if it has any. */
  light: string;
  main: string;
  edge: string;
  wings?: string;
}

/** Lowest first. */
export const PLAYER_RANKS: PlayerRank[] = [
  { name: 'Recruit', from: 0, light: '#E3E9F1', main: '#A9B5C6', edge: '#4E5A6C' }, // Arena 1
  { name: 'Soldier', from: 400, light: '#F2B277', main: '#CB7A38', edge: '#6E3A14' }, // Arena 3
  { name: 'Knight', from: 1200, light: '#A6F08F', main: '#4DB83B', edge: '#1F6315' }, // Arena 6
  { name: 'Captain', from: 2400, light: '#8FF5EA', main: '#22B5A8', edge: '#0E5E59' }, // Arena 10
  { name: 'Vanguard', from: 4050, light: '#A5E2FF', main: '#2F9FE8', edge: '#14558C' }, // Arena 14
  { name: 'Champion', from: 6300, light: '#DDB0FF', main: '#9A4FE0', edge: '#531F88', wings: '#EEF2FA' }, // Arena 19
  { name: 'Warlord', from: 9000, light: '#FF9D8F', main: '#DE3A30', edge: '#7E1610', wings: '#EEF2FA' }, // Arena 25
  { name: 'Legend', from: 12500, light: '#FFEB94', main: '#F5AE14', edge: '#8A5200', wings: '#FFF3C4' }, // Mad Max 27
];

export function getPlayerRank(trophies: number): PlayerRank {
  let rank = PLAYER_RANKS[0];
  for (const r of PLAYER_RANKS) if (trophies >= r.from) rank = r;
  return rank;
}
