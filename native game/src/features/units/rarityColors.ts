import unitsConfig from './unitsConfig.json';

/** Card background by rarity, top to bottom: units page, profile and matchmaking. */
const RARITY_GRAD: Record<string, readonly [string, string]> = {
  common: ['#D98B45', '#8A4318'],
  rare: ['#53B6FF', '#1E5BC8'],
  epic: ['#B880FF', '#6630C4'],
  legendary: ['#FFD64D', '#E0820F'],
};

export const cardColors = (heroId: string | null) =>
  RARITY_GRAD[(unitsConfig.units as Record<string, { rarity?: string }>)[heroId ?? '']?.rarity ?? 'common'] ?? RARITY_GRAD.common;
