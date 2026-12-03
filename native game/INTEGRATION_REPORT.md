# Integration Audit Report

## Dependency Map
- **Arena / Trophy Road (`arenasConfig.json`, `arenaRules.ts`)** → drives `MainMenu` Arena Bar, `TrophyRoadScreen`, `UnitsScreen` arena unlocks, and trophy reward claims.
- **Castle Builder (`castleConfig.json`, `castleRules.ts`, `buildLayout.ts`)** → drives `CastleBuilder`, `UnitsScreen` slot limits & floor count, `computePower`, and `engineHtml` battle castle blocks + weight speed.
- **Units (`unitsConfig.json`, `unitsRules.ts`)** → drives `UnitsScreen`, `computePower`, `buildCrewFromEquipped` in `App.tsx`, and battle crew units.
- **Matchmaking (`matchmakingConfig.ts`, `computePower.ts`, `botCastleGenerator.ts`)** → consumes `playerCastle` + `playerCrew` + `recentResults` to generate balanced opponents (`Weaker` / `Equal` / `Stronger` / `Boss`) and scales win/loss rewards.
- **Battle (`engineHtml.ts`)** → receives deep-copied snapshots (`playerCastle`, `enemyCastle`, `playerCrew`, `speedMultiplier`) and reports `STATE_SYNC` + `winner` back to `App.tsx`.

## Bugs Found & Fixed
1. **Castle → Units Auto-Unequip (`App.tsx`):** Removing a floor (`handleRemoveCell`) or resetting castle now automatically unequips excess slots beyond `slotsFromCastleLevel(level)` without deleting owned units.
2. **Units Arena Unlock Source of Truth (`App.tsx`):** `UnitsScreen` previously received the lobby previewed arena index (`selectedArena`) instead of the player's actual unlocked arena from `getArenaForTrophies(trophies)`. Fixed to use `getArenaForTrophies(trophies).id - 1`.
3. **MainMenu Arena Bar Single Source of Truth (`MainMenu.tsx`):** Top bar Arena number, name, and next milestone progress now read directly from `getArenaForTrophies(trophies)` and `getNextMilestone(trophies)` (`arenasConfig.json`) instead of a hardcoded `% 500` calculation.

## Verification
- `node scripts/verifyIntegration.mjs` passed:
  - Verified 28 contiguous arenas + Buster Harbor, zero duplicate reward IDs, valid block/unit stats.
  - 1000-match simulation: `weaker: 255`, `equal: 473`, `stronger: 227`, `boss: 45`.
- `npx tsc --noEmit` passed with 0 errors.
