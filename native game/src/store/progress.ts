import { arenasForMode, GameMode, getAllRewards, getArenaForTrophies, getMadmaxArenaNumber, MADMAX_UNLOCK_TROPHIES } from '../features/arenas/arenaRules';
import { bestUnits } from '../features/battleRecord';
import { castleJobs } from '../features/castle/arenaBuilders';
import { getCastleLevel } from '../features/castle/castleRules';
import { getRigLevel, rigPieceCount } from '../features/castle/warRigsConfig';
import { heroCardId } from '../features/units/heroCards';
import { ALL_HERO_IDS, getHeroWorld } from '../features/units/unitsRules';
import { useCastle } from './castleStore';
import { useHeroes } from './heroStore';
import { usePlayer } from './playerStore';
import { useQuests } from './questStore';
import { useWallet } from './walletStore';

/** How far the player is in one mode. */
export interface ModeProgress {
  /** Mad Max opens at 800 trophies. */
  open: boolean;
  /** The arena they are in on the map. `number` as the game shows it: "5", or "1.3" in Mad Max. */
  arena: { id: number; number: string; name: string };
  /** Trophies the next arena starts at (null = the last arena). */
  nextArenaAt: number | null;
  /** The arena with their most trophies ever. */
  bestArena: string;
  /** Castle / War Rig level of this arena, and the blocks that stand. */
  level: number;
  blocks: number;
  /** Rewards on the map: collected + ready + locked = total. */
  map: { total: number; collected: number; ready: number; locked: number };
  heroes: { owned: number; total: number };
  /** Upgrade cards on the heroes, and those still waiting to be claimed. */
  cards: { onHeroes: number; waiting: number };
}
export interface PlayerProgress {
  mode: GameMode;
  trophies: number;
  bestTrophies: number;
  battles: number;
  winStreak: number;
  /** The Profile page's battle record. */
  record: { wins: number; losses: number; bestStreak: number; playSec: number; bestUnits: { id: string; mvp: number }[] };
  coins: number;
  wood: number;
  gems: number;
  /** The castle's builder. Times in ms: `upgradeEndsAt` = going up a level, `busyUntil` = that or a block (null = free). */
  builder: { level: number; upgradeEndsAt: number | null; busyUntil: number | null };
  castle: ModeProgress;
  madmax: ModeProgress;
}

/** The player at a glance, worked out from the stores. It goes to the server with every backup. */
export function playerProgress(): PlayerProgress {
  const { trophies, bestTrophies, gameMode, battlesPlayed, winStreak, record } = usePlayer.getState();
  const { coins, wood, gems } = useWallet.getState();
  const { ownedUnits, pendingCards } = useHeroes.getState();
  const { playerCastle, warRigBoxes, builderLevel, builderUpgrade } = useCastle.getState();
  // (as on the map: the road card of a hero the player has counts as collected)
  const claimed = new Set([...useQuests.getState().claimedRewardIds, ...ownedUnits.map((u) => heroCardId(u.defId))]);

  const modeProgress = (mode: GameMode): ModeProgress => {
    const madmax = mode === 'madmax';
    const open = !madmax || trophies >= MADMAX_UNLOCK_TROPHIES;
    const arena = getArenaForTrophies(trophies, mode);
    const number = (id: number) => (madmax ? getMadmaxArenaNumber(id) : String(id));
    const rewards = getAllRewards(mode);
    const left = rewards.filter((r) => !claimed.has(r.id));
    const ready = left.filter((r) => trophies >= r.trophies).length;
    const owned = ownedUnits.filter((u) => getHeroWorld(u.defId) === mode);
    const inMode = ALL_HERO_IDS.filter((id) => getHeroWorld(id) === mode);
    return {
      open,
      arena: { id: arena.id, number: number(arena.id), name: arena.name },
      nextArenaAt: open ? arenasForMode(mode).find((a) => a.trophyStart > trophies)?.trophyStart ?? null : MADMAX_UNLOCK_TROPHIES,
      bestArena: number(getArenaForTrophies(bestTrophies, mode).id),
      level: madmax ? getRigLevel(arena.id) : getCastleLevel(arena.id),
      blocks: madmax ? rigPieceCount(warRigBoxes) : playerCastle.length,
      map: { total: rewards.length, collected: rewards.length - left.length, ready, locked: left.length - ready },
      heroes: { owned: owned.length, total: inMode.length },
      cards: {
        onHeroes: owned.reduce((n, u) => n + u.cards, 0),
        waiting: inMode.reduce((n, id) => n + (pendingCards[id] ?? 0), 0),
      },
    };
  };

  const now = Date.now();
  const upgradeEndsAt = builderUpgrade && builderUpgrade.end > now ? builderUpgrade.end : null;
  const busyUntil = Math.max(upgradeEndsAt ?? 0, ...castleJobs(playerCastle, now).map((c) => c.buildEndsAt!)) || null;
  const { wins, losses, bestStreak, playSec } = record;
  return {
    record: { wins, losses, bestStreak, playSec, bestUnits: bestUnits(record, 5) },
    mode: gameMode, trophies, bestTrophies, battles: battlesPlayed, winStreak, coins, wood, gems,
    builder: { level: builderLevel, upgradeEndsAt, busyUntil },
    castle: modeProgress('castle'),
    madmax: modeProgress('madmax'),
  };
}
