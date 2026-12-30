import { GameMode, mergeSavedTrophies } from '../features/arenas/arenaRules';
import { toBuilderLevel } from '../features/castle/arenaBuilders';
import { toBlockCastle } from '../features/castle/castleRules';
import { RigBuildJob } from '../features/castle/inProgress';
import {
  decodeRigBoxes,
  encodeRigBoxes,
  isLegacyRigCode,
  normalizeWarRigId,
  RIG_LEVELS,
  rigBoxesFromLegacyLevel,
} from '../features/castle/warRigsConfig';
import { readRecord } from '../features/battleRecord';
import { readProfile } from '../features/profile';
import { readPendingCards } from '../features/units/heroCards';
import { legacyCastleSlots } from '../features/units/unitsRules';
import { AmmoType } from '../types/game';
import { loadGameProgress, PersistedGameProgress, saveGameProgress } from '../utils/storage';
import { releasePlayer } from '../api/playerApi';
import { useAccount } from './accountStore';
import { BattleResult, readOpenBattle, settleClosedBattle } from './battleResult';
import { useCastle } from './castleStore';
import { readDailyClaim } from './dailyReward';
import { useHeroes } from './heroStore';
import { useMail } from './mailStore';
import { usePlayer } from './playerStore';
import { readHistory } from '../features/economy/questHistory';
import { useQuests } from './questStore';
import { useWallet } from './walletStore';

/** Puts a save (also one from an older version of the game) into the stores. */
export function applySave(saved: Partial<PersistedGameProgress>): void {
  const { load: loadWallet, setPowerInv } = useWallet.getState();
  const { setProfile, setTrophies, setBestTrophies, setGameMode, setRecentResults, setRecentEnemyTeams, setBattlesPlayed, setWinStreak, setRecord, setOpenBattle } = usePlayer.getState();
  const { setPlayerCastle, setBuilderLevel, setBuilderUpgrade, setSelectedRig, setWarRigBoxes, setRigBuild, setRigCrewBoxes } = useCastle.getState();
  const { setOwnedUnits, setEquippedIds, setEquipByMode, setHeroTraining, setPendingCards } = useHeroes.getState();
  const { setDailyTasks, setWeeklyQuests, setQuestHistory, setClaimedRewardIds, setLastDailyClaimAt, setDailyClaim, setMadMaxBonusClaimed } = useQuests.getState();

  if (saved.sharedTrophies) {
    setTrophies(typeof saved.trophies === 'number' ? saved.trophies : 0);
    setGameMode(saved.gameMode === 'madmax' ? 'madmax' : 'castle');
  } else if (typeof saved.madTrophies === 'number') {
    // Older save with two separate counts: join them into one.
    setTrophies(mergeSavedTrophies(typeof saved.trophies === 'number' ? saved.trophies : 0, saved.madTrophies));
    setGameMode(saved.gameMode === 'madmax' ? 'madmax' : 'castle');
  } else if (typeof saved.trophies === 'number') {
    // Oldest single ladder (castle arenas, then Mad Max).
    const t = mergeSavedTrophies(0, 0, saved.trophies);
    setTrophies(t);
    setGameMode(saved.trophies > t ? 'madmax' : 'castle');
  }
  const { bestTrophies: best } = saved;
  if (typeof best === 'number' && Number.isFinite(best)) setBestTrophies((now) => Math.max(now, Math.floor(best)));
  if (saved.equipByMode && typeof saved.equipByMode === 'object') setEquipByMode(saved.equipByMode as Partial<Record<GameMode, (AmmoType | null)[]>>);
  loadWallet(saved);
  if (saved.powerInv && typeof saved.powerInv.shield === 'number') setPowerInv({ shield: Math.max(0, saved.powerInv.shield), bomb: Math.max(0, saved.powerInv.bomb || 0) });
  if (Array.isArray(saved.playerCastle) && saved.playerCastle.length > 0) {
    // Older castles become the same castle in the 24-block shape, and no hero loses a place.
    const old = saved.playerCastle;
    const oldLevel = old.length + old.filter((c) => c.material !== 'wood' && c.material !== 'roof').length;
    setPlayerCastle(toBlockCastle(old, legacyCastleSlots(oldLevel)));
  }
  if (typeof saved.selectedRig === 'string') {
    setSelectedRig(normalizeWarRigId(saved.selectedRig));
  }
  const savedBoxes = decodeRigBoxes(saved.warRigBoxes);
  if (savedBoxes) {
    setWarRigBoxes(savedBoxes);
  } else if (typeof saved.warRigLevel === 'number' && saved.warRigLevel >= 1) {
    setWarRigBoxes(rigBoxesFromLegacyLevel(saved.warRigLevel));
  }
  // A rig saved before the castle rig was rebuilt into new cells: its seats and builds start fresh.
  const legacyRig = isLegacyRigCode(saved.warRigBoxes);
  if (Array.isArray(saved.rigCrewBoxes) && !legacyRig) setRigCrewBoxes(saved.rigCrewBoxes);
  if (saved.rigBuild && typeof saved.rigBuild === 'object' && !legacyRig) {
    const now0 = Date.now();
    const live: Record<number, RigBuildJob> = {};
    for (const [k0, v] of Object.entries(saved.rigBuild)) {
      if (v && typeof v.end === 'number' && v.end > now0) live[Number(k0)] = { start: Number(v.start) || now0, end: v.end, from: RIG_LEVELS.find((m) => m === v.from) };
    }
    setRigBuild(live);
  }
  if (Array.isArray(saved.ownedUnits) && saved.ownedUnits.length > 0) {
    setOwnedUnits(saved.ownedUnits);
  }
  // (a save from when there were three builders has none of this: the one builder starts at level 1)
  if (typeof saved.builder?.level === 'number') setBuilderLevel(toBuilderLevel(saved.builder.level));
  const up = saved.builder?.upgrade;
  if (up && typeof up.end === 'number') setBuilderUpgrade({ start: Number(up.start) || up.end, end: up.end });
  const tr = saved.heroTraining;
  if (tr && typeof tr.id === 'string' && typeof tr.end === 'number' && tr.levels >= 1) {
    setHeroTraining({ id: tr.id as AmmoType, levels: Math.floor(tr.levels), start: Number(tr.start) || tr.end, end: tr.end });
  }
  if (Array.isArray(saved.equippedIds) && saved.equippedIds.length > 0) {
    setEquippedIds(saved.equippedIds);
  }
  if (Array.isArray(saved.claimedRewardIds)) {
    setClaimedRewardIds(saved.claimedRewardIds);
  }
  setPendingCards(readPendingCards(saved.pendingCards));
  if (Array.isArray(saved.recentResults)) {
    setRecentResults(saved.recentResults);
  }
  if (Array.isArray(saved.recentEnemyTeams)) {
    setRecentEnemyTeams(saved.recentEnemyTeams.filter((t) => typeof t === 'string'));
  }
  if (typeof saved.battlesPlayed === 'number') setBattlesPlayed(Math.max(0, Math.floor(saved.battlesPlayed) || 0));
  if (typeof saved.winStreak === 'number') setWinStreak(Math.max(0, Math.floor(saved.winStreak) || 0));
  setRecord(readRecord(saved.record, saved.recentResults, saved.winStreak));
  setOpenBattle(readOpenBattle(saved.openBattle));
  if (saved.madMaxBonusClaimed === true) setMadMaxBonusClaimed(true);
  if (typeof saved.lastDailyClaimAt === 'number') setLastDailyClaimAt(saved.lastDailyClaimAt);
  setDailyClaim(readDailyClaim(saved.dailyClaim));
  useMail.getState().loadMarks(saved.mail);
  setQuestHistory(readHistory(saved.questHistory));
  if (saved.dailyTasks && typeof saved.dailyTasks === 'object') setDailyTasks(saved.dailyTasks);
  if (saved.weeklyQuests && typeof saved.weeklyQuests === 'object') setWeeklyQuests(saved.weeklyQuests);
  setProfile(readProfile(saved.profile));
}

/** Everything that is saved, as it is right now. */
export function currentSave(): PersistedGameProgress {
  const { coins, wood, gems, powerInv } = useWallet.getState();
  const { trophies, bestTrophies, gameMode, recentResults, recentEnemyTeams, battlesPlayed, winStreak, record, openBattle, profile } = usePlayer.getState();
  const { playerCastle, selectedRig, warRigBoxes, rigCrewBoxes, rigBuild, builderLevel, builderUpgrade } = useCastle.getState();
  const { ownedUnits, heroTraining, equippedIds, equipByMode, pendingCards } = useHeroes.getState();
  const { claimedRewardIds, madMaxBonusClaimed, lastDailyClaimAt, dailyClaim, dailyTasks, weeklyQuests, questHistory } = useQuests.getState();
  const { read, claimed } = useMail.getState();
  return {
    trophies,
    bestTrophies,
    sharedTrophies: true,
    gameMode,
    equipByMode,
    coins,
    wood,
    gems,
    powerInv,
    playerCastle,
    selectedRig,
    warRigBoxes: encodeRigBoxes(warRigBoxes),
    rigCrewBoxes,
    rigBuild,
    ownedUnits,
    heroTraining,
    builder: { level: builderLevel, upgrade: builderUpgrade },
    equippedIds,
    claimedRewardIds,
    pendingCards,
    recentResults,
    recentEnemyTeams,
    battlesPlayed,
    winStreak,
    record,
    openBattle,
    madMaxBonusClaimed,
    lastDailyClaimAt,
    dailyClaim,
    mail: { read, claimed },
    dailyTasks,
    weeklyQuests,
    questHistory,
    profile,
  };
}

/** True while another player's game takes this one's place on the phone: the old one is not written over it. */
let held = false;
export function holdSaving(on: boolean): void {
  held = on;
}

/** Game start (and after a login or logout): the save on the phone goes into the stores. Gives back the result of a battle the game was closed in. */
export async function loadSavedGame(): Promise<BattleResult | null> {
  const [saved] = await Promise.all([loadGameProgress(), useMail.getState().load(), useAccount.getState().load()]);
  if (saved) applySave(saved);
  holdSaving(false);
  releasePlayer();
  return settleClosedBattle();
}

/** Calls back after every change of something that is in the save; returns how to stop that. */
export function onSaveChange(changed: () => void): () => void {
  const stops = [useWallet, usePlayer, useCastle, useHeroes, useQuests].map((store) => store.subscribe(changed));
  // (not for a new list from the server: that is not in the save)
  stops.push(useMail.subscribe((now, before) => {
    if (now.read !== before.read || now.claimed !== before.claimed) changed();
  }));
  return () => stops.forEach((stop) => stop());
}

/**
 * Saves after every change, until the returned function is called. Changes made together (pay,
 * then place the block) are saved as one, so a save never holds only half of them.
 */
export function startAutoSave(): () => void {
  let waiting = false;
  let on = true;
  const save = () => {
    if (waiting) return;
    waiting = true;
    Promise.resolve().then(() => {
      waiting = false;
      if (on && !held) saveGameProgress(currentSave());
    });
  };
  const stop = onSaveChange(save);
  save();
  return () => {
    on = false;
    stop();
  };
}
