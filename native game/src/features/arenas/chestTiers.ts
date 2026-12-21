import arenasConfig from './arenasConfig.json';

/**
 * Road chests get better along each road: wood, iron, gold, pink crystal, then blue crystal.
 * Each road (castle arenas, then Mad Max) splits its chests, in trophy order, into five nearly
 * equal runs (the earlier runs take the spares): 15 chests go 3 each, 10 go 2 each.
 */
export const CHEST_TIER_COUNT = 5;

function buildTiers(): Record<string, number> {
  const out: Record<string, number> = {};
  const arenas = arenasConfig.arenas as { id: number; rewards: { id: string; type: string; trophies: number }[] }[];
  for (const road of [arenas.filter((a) => a.id < 29), arenas.filter((a) => a.id >= 29)]) {
    const chests = road.flatMap((a) => a.rewards.filter((rw) => rw.type === 'chest')).sort((p, q) => p.trophies - q.trophies);
    const base = Math.floor(chests.length / CHEST_TIER_COUNT);
    const extra = chests.length % CHEST_TIER_COUNT;
    let i = 0;
    for (let t = 0; t < CHEST_TIER_COUNT; t++) {
      const n = base + (t < extra ? 1 : 0);
      for (let k = 0; k < n; k++) out[chests[i++].id] = t;
    }
  }
  return out;
}

/** reward id -> 0 wood, 1 iron, 2 gold, 3 pink crystal, 4 blue crystal */
export const CHEST_TIER: Record<string, number> = buildTiers();

/** What each chest level gives: coins, hero cards (all for one hero) and gems. Better chest, more. */
export const CHEST_LOOT: { coins: number; cards: number; gems: number }[] = [
  { coins: 150, cards: 3, gems: 0 }, // wood
  { coins: 250, cards: 4, gems: 0 }, // iron
  { coins: 400, cards: 5, gems: 5 }, // gold
  { coins: 600, cards: 6, gems: 10 }, // pink crystal
  { coins: 900, cards: 8, gems: 15 }, // blue crystal
];

/** The loot of a road chest reward (an unknown chest counts as the best one). */
export function chestLoot(rewardId: string) {
  return CHEST_LOOT[CHEST_TIER[rewardId] ?? CHEST_LOOT.length - 1];
}
