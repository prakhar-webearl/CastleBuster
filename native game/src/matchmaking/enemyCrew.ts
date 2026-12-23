import { ALL_HERO_IDS, getHeroUnlockRequirement, getHeroWorld, getUnitStatsForLevel, HeroWorld } from '../features/units/unitsRules';
import unitsConfig from '../features/units/unitsConfig.json';
import { AmmoType } from '../types/game';
import { EnemyStyle, styleLikesHero } from './enemyStyles';
import { DifficultyBucket } from './matchmakingConfig';

/** How many of the last enemy teams may not come back. */
export const ENEMY_TEAM_MEMORY = 3;
/** Heroes from this many arenas ahead may already fight for the enemy. */
const ARENAS_AHEAD = 2;
/** Only the newest heroes of the window fight, so late arenas are not full of starter heroes (a bigger castle crew needs more kinds). */
const MAX_POOL = 10;
/** Enemy levels above the player's hero. Never below it, also not on easy battles. */
const LEVELS_ABOVE: Record<DifficultyBucket, number> = { weaker: 0, equal: 0, stronger: 1, boss: 2 };
/** Extra HP for each level the enemy would be above the max level. */
const HP_PER_LEVEL_OVER_MAX = 0.15;
/** How much more often a hero that suits the enemy's style is picked. */
const STYLE_WEIGHT = 3;

/** Same heroes = same team, whatever seat they sit in. */
export const enemyTeamKey = (team: readonly string[]) => [...team].sort().join('+');

/** Random order, with the heroes the style likes nearer the front. */
function shuffled(list: readonly AmmoType[], style?: EnemyStyle): AmmoType[] {
  return list
    .map((id) => ({ id, key: Math.pow(Math.random(), 1 / (style && styleLikesHero(style, id) ? STYLE_WEIGHT : 1)) }))
    .sort((a, b) => b.key - a.key)
    .map((e) => e.id);
}

/** Heroes of this world the enemy can bring at this arena (`arenaIndex` is the arena id - 1). */
export function getEnemyHeroPool(world: HeroWorld, arenaIndex: number, teamSize: number): AmmoType[] {
  const byUnlock = ALL_HERO_IDS.filter((id) => getHeroWorld(id) === world).sort(
    (a, b) => getHeroUnlockRequirement(a).unlockArena - getHeroUnlockRequirement(b).unlockArena
  );
  const open = byUnlock.filter((id) => getHeroUnlockRequirement(id).unlockArena <= arenaIndex + ARENAS_AHEAD).length;
  const most = world === 'castle' ? Math.max(MAX_POOL, teamSize + 2) : MAX_POOL;
  // Two more than the team needs, or there would be nothing to vary in the first arenas.
  const end = Math.min(byUnlock.length, Math.max(open, Math.min(teamSize, most) + 2));
  return byUnlock.slice(Math.max(0, end - most), end);
}

/**
 * A random enemy team: not one of the recent teams, and with at least one hero the player did not
 * bring. When both are impossible (the player brings every hero), not repeating comes first.
 */
export function pickEnemyTeam(
  pool: AmmoType[],
  size: number,
  playerTeam: readonly string[],
  recentTeams: readonly string[],
  style?: EnemyStyle
): AmmoType[] {
  // Big rigs hold more heroes than there are kinds: leave two kinds out so the mix still changes.
  const kinds = size <= pool.length ? size : Math.max(1, pool.length - 2);
  let best: AmmoType[] = [];
  let bestScore = -1;
  for (let i = 0; i < 80 && bestScore < 3; i++) {
    const heroes = shuffled(pool, style).slice(0, kinds);
    const team = Array.from({ length: size }, (_, n) => heroes[n % heroes.length]);
    const fresh = !recentTeams.slice(-ENEMY_TEAM_MEMORY).includes(enemyTeamKey(team));
    const newFace = team.some((id) => !playerTeam.includes(id));
    const score = (fresh ? 2 : 0) + (newFace ? 1 : 0);
    if (score > bestScore) {
      best = team;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Level and stats of each enemy hero. Castle: the enemy's 1st hero is matched with the player's best
 * hero, the 2nd with the second best... Mad Max: every enemy hero is matched with the player's best.
 */
export function levelEnemyTeam(team: AmmoType[], playerLevels: number[], bucket: DifficultyBucket, world: HeroWorld) {
  const maxLevel = unitsConfig.maxLevel ?? 5;
  const levels = (playerLevels.length > 0 ? [...playerLevels] : [1]).sort((a, b) => b - a);
  return team.map((ammo, i) => {
    const match = world === 'madmax' ? levels[0] : levels[Math.min(i, levels.length - 1)];
    const wanted = match + LEVELS_ABOVE[bucket];
    const level = Math.max(1, Math.min(maxLevel, wanted));
    const st = getUnitStatsForLevel(ammo, level);
    return { ammo, level, hp: Math.round(st.hp * (1 + HP_PER_LEVEL_OVER_MAX * Math.max(0, wanted - level))), damage: Math.round(st.damage) };
  });
}
