import ammoConfig from '../game/ammoConfig.json';
import { HERO_THROW } from '../features/units/throwTypes';
import unitsConfig from '../features/units/unitsConfig.json';
import { AmmoType } from '../types/game';

/** How an enemy fights: what it aims at, which heroes it likes and how its castle is built. */
export type EnemyStyle = 'sniper' | 'breaker' | 'bomber' | 'tank';

export interface EnemyStyleInfo {
  label: string;
  /** One line shown before the battle, so the player can plan. */
  hint: string;
  color: string;
  /** Added to the bot's accuracy (0..1). */
  accuracy: number;
  /** Multipliers on the enemy's walls and on its heroes' damage. */
  wallHp: number;
  damage: number;
}

export const ENEMY_STYLES: Record<EnemyStyle, EnemyStyleInfo> = {
  sniper: { label: 'Sniper', hint: 'Aims at your heroes', color: '#FF8A7A', accuracy: 0.05, wallHp: 0.85, damage: 0.9 },
  breaker: { label: 'Breaker', hint: 'Breaks your lowest floor', color: '#FFB27A', accuracy: 0, wallHp: 1, damage: 1 },
  bomber: { label: 'Bomber', hint: 'Big blasts, weak aim', color: '#FFD68A', accuracy: -0.08, wallHp: 0.9, damage: 1.1 },
  tank: { label: 'Tank', hint: 'Strong walls, weak hits', color: '#8FD3FF', accuracy: 0, wallHp: 1.3, damage: 0.8 },
};

/** A new player's first battles have no enemy that goes straight for the heroes. */
const CALM_MATCHES = 4;

/** Random style, never the same one twice in a row. */
export function pickEnemyStyle(lastStyle: EnemyStyle | undefined, matchesPlayed: number): EnemyStyle {
  const open = (Object.keys(ENEMY_STYLES) as EnemyStyle[]).filter(
    (st) => st !== lastStyle && !(st === 'sniper' && matchesPlayed < CALM_MATCHES)
  );
  return open[Math.floor(Math.random() * open.length)];
}

/** Is this a hero the style likes to bring? */
export function styleLikesHero(style: EnemyStyle, id: AmmoType): boolean {
  const kind = HERO_THROW[id];
  switch (style) {
    case 'sniper':
      return kind === 'pierce' || kind === 'multi' || kind === 'lob';
    case 'breaker':
      return kind === 'pierce' || kind === 'smash' || kind === 'bounce';
    case 'bomber':
      return ((ammoConfig as Record<string, { blastRadius?: number }>)[id]?.blastRadius ?? 0) >= 2.3;
    case 'tank':
      return (unitsConfig.units as Record<string, { role?: string }>)[id]?.role === 'tank';
  }
}

/** Where the enemy starts, in world px from its usual spot: closer (-) or further away (+). */
export function rollEnemyShift(lastShift = 0): number {
  let shift = 0;
  // At least 30 px from the last battle's spot, or the old aim would still work.
  do shift = Math.round(-80 + Math.random() * 130);
  while (Math.abs(shift - lastShift) < 30);
  return shift;
}
