# Castle Busters (IRONFORT) — Technical & Architecture Overview

- **Generated:** 2026-12-03
- **Git Commit:** `310b6b9` (plus uncommitted local feature work)
- **Inventory:** 26 files in `src/` | 6 main screens/phases (`menu`, `builder`, `units`, `road`, `playing`, `gameover`) | 0 external stores (React `useState` in `App.tsx`) | 4 JSON configs | 1 automated verification script (`scripts/verifyIntegration.mjs`)

---

## 1. GAME SUMMARY
**Castle Busters (IRONFORT)** is a 1v1 2D/2.5D turn-based castle-tank artillery game built with **React Native (Expo `~58.1.0`)**, **React `19.3.0`**, **React Native `0.88.1`**, **TypeScript `~6.0.3`**, and **`react-native-webview` `14.0.1`** (HTML5 `<canvas>` for Battle and Trophy Road).  
*(Note: `@shopify/react-native-skia`, `react-native-reanimated`, `zustand`, and `react-native-mmkv` are **NOT** installed.)*

**Core Loop:** Lobby (`MainMenu`) → Dynamic Bot Matchmaking (`generateOpponentMatch`) → VS Banner (`VsMatchupBanner`) → Turn-Based Artillery Battle (`engineHtml.ts` + `BattleHUD`) → Split-Screen Result (`MatchResultModal`) → Trophy/Resource/Card Rewards → Upgrade Castle (`CastleBuilder`), Units (`UnitsScreen`), or Claim Trophy Road (`TrophyRoadScreen`).  
**Target Devices:** Landscape mobile (Android APK built locally via Expo Prebuild + Gradle; Web supported via `iframe`).

---

## 2. FEATURE STATUS TABLE

| Feature | Status | Main Files | Notes |
|---|---|---|---|
| Castle Builder | Done | `src/components/CastleBuilder.tsx`, `src/features/castle/castleRules.ts` | Modular 1–3 floors, `Wood`/`Stone`/`Iron` upgrades, build timers, Gems instant-finish, remove with refund |
| Floors / Tiers / Foundations | Partial | `src/features/castle/castleConfig.json`, `castleAnchors.json` | 3 repeatable floors + Wood/Stone/Iron tiers work; `Foundations` tab is locked/info-only |
| Units Menu & Upgrades | Done | `src/components/UnitsScreen.tsx`, `src/features/units/unitsRules.ts` | 8-slot Equipped grid, live castle interior preview, card/coin upgrades, Castle & Arena lock rules |
| Hero / Commander | Partial | `src/components/UnitsScreen.tsx` | Visual Hero card (`LVL 1`) + locked Arena 4/10/21 slots; no active battle hero ability yet |
| Battle Engine | Done | `src/game/engineHtml.ts`, `src/components/BattleHUD.tsx` | Drag-to-aim, 12 rounds, 28s turn timer, fuel gauge, cutaway interior, +1 portal |
| Projectiles & Gadgets | Done | `src/game/engineHtml.ts`, `src/game/castleLayouts.ts` | 4 ammo types (`iron_ball`, `goblin_bomber`, `archer` 3x volley, `wizard`), Shield & Hull Cannon gadgets |
| Destruction / Debris / FX | Done | `src/game/engineHtml.ts:triggerImpact`, `spawnCastleDebris` | Transparent `destination-out` holes, sliced castle PNG debris, hit-stop, white flash, sparks, smoke, decals |
| Tank Tracks & Gears | Done | `src/game/engineHtml.ts:drawCastleSprite` | Smooth velocity (~250ms), 28 tread dots on closed trapezoid, opposite-direction meshing gears, dust, ±1.5° tilt |
| Matchmaking & Bots | Done | `src/matchmaking/botCastleGenerator.ts`, `computePower.ts` | 4 buckets (25/45/25/5%), adaptive win/loss streak tuning, valid 1–3 floor bot generation |
| Trophy Road / Arenas | Done | `src/components/TrophyRoadScreen.tsx`, `src/features/arenas/trophyRoadHtml.ts` | 28 arenas + Buster Harbor on Canvas with 3D soil strata, curved road, speech-bubble rewards, Claim All |
| Rewards / Chests | Partial | `App.tsx:grantRoadRewards`, `MatchResultModal.tsx` | Resources, unit cards, Double Rewards button; Chests grant cards+coins directly (no chest-opening animation) |
| Resources | Done | `App.tsx` | `coins`, `wood`, `gems`, `trophies` in `App.tsx` state |
| Shop | Missing | — | NOT IMPLEMENTED |
| Tutorial | Missing | — | Only a Round 1 text hint pill in `BattleHUD.tsx` |
| Audio / SFX | Missing | — | NOT IMPLEMENTED (no `expo-av` or sound effects) |
| Haptics | Done | `App.tsx:handleEngineMessage` | `expo-haptics` on shot fire and heavy impacts (native only) |
| Save / Load Persistence | Missing | — | NOT IMPLEMENTED (all state resets on app kill/restart) |
| Server / Backend / PvP | Missing | — | NOT IMPLEMENTED (100% local/offline bots) |
| Settings / Analytics / IAP | Missing | — | Settings gear in `MainMenu.tsx` opens a static How-To-Play info modal |

---

## 3. PROJECT STRUCTURE

```
native game/
├── App.tsx                       # Root component, all game state, phase routing, RN<->WebView bridge
├── index.ts                      # Expo entry point
├── package.json                  # Dependencies & scripts
├── scripts/
│   └── verifyIntegration.mjs     # Automated config & 1000-match distribution verification
├── assets/
│   ├── backgrounds/              # 4 painted arena backgrounds (jungle, snow, crystal, lava)
│   └── sprites/                  # Castle PNGs, sliced hull/layers/parts, 4 crew portraits
└── src/
    ├── components/               # React Native UI screens & HUD overlays
    ├── features/
    │   ├── arenas/               # 28-arena JSON config, pure rules, Canvas Trophy Road HTML
    │   ├── castle/               # Block/anchor JSON configs, pure castle rules, buildLayout
    │   └── units/                # Unit JSON config, pure slot/upgrade/power rules
    ├── game/                     # Battle HTML5 Canvas engine + base64 sprite/bg bundles
    ├── matchmaking/              # Power rating, bucket config, adaptive bot generator
    ├── theme/                    # Shared color/spacing tokens (`THEME`)
    └── types/                    # TypeScript interfaces & RN<->WebView message unions
```

**Navigation Map (`App.tsx:phase`):**
- `SplashScreen` (overlays `menu` on boot for ~2.2s)
- `menu` (`MainMenu`) → `builder` (`CastleBuilder`) | `units` (`UnitsScreen`) | `road` (`TrophyRoadScreen`) | `playing` (`VsMatchupBanner` → `ENGINE_HTML` WebView + `BattleHUD`) → `gameover` (`MatchResultModal` → Rematch or `menu`).

---

## 4. ARCHITECTURE

### State & Persistence
- **State Owner:** `App.tsx` holds all mutable state via `useState` (`phase`, `trophies`, `coins`, `wood`, `gems`, `playerCastle`, `ownedUnits`, `equippedIds`, `claimedRewardIds`, `recentResults`, `battleState`).
- **Persistence:** **NOT IMPLEMENTED.** Closing or killing the app resets resources, castle, units, and trophies to defaults.

### Game Loop & Rendering
- **Battle (`src/game/engineHtml.ts`):** `requestAnimationFrame(animate)` with clamped `dt = Math.min(0.033, ...)` and `hitStopTimer` dilation (`simDt`). Renders to a single `<canvas>` inside `WebView` (`WORLD_W = 1280, WORLD_H = 720`), using two offscreen composite canvases (`playerComp`, `enemyComp`) for `source-atop` decals/cutaway and `destination-out` blast holes.
- **Trophy Road (`src/features/arenas/trophyRoadHtml.ts`):** Separate `requestAnimationFrame(render)` `<canvas>` inside `WebView` with horizontal inertia scrolling and viewport culling (`firstIdx..lastIdx`).

### Data Flow
```mermaid
flowchart LR
  AR["Arena / Trophy Road (arenasConfig.json)"] -->|rewards & unlocks| RES["Resources & Unlocks (App.tsx)"]
  RES --> CB["Castle Builder (castleRules.ts)"]
  CB -->|floors & level| UN["Units (unitsRules.ts)"]
  CB -->|castle snapshot| MM["Matchmaking (botCastleGenerator.ts)"]
  UN -->|equipped crew & power| MM
  CB -->|playerCastle + speedMultiplier| BT["Battle (engineHtml.ts)"]
  UN -->|playerCrew| BT
  MM -->|opponent castle + aiAccuracy| BT
  BT -->|win/loss + trophy delta| AR
  BT -->|coins/wood/cards| RES
```

### Single-Source-of-Truth Table
| Value | Owner | Consumers |
|---|---|---|
| `coins`, `wood`, `gems`, `trophies` | `App.tsx` | `MainMenu`, `CastleBuilder`, `UnitsScreen`, `TrophyRoadScreen`, `MatchResultModal` |
| `playerCastle` | `App.tsx` | `CastleBuilder`, `computeCastleStats`, `computePower`, `engineHtml` (`INIT_MATCH`) |
| `castleLevel`, `maxBlocks`, `speedMultiplier` | `src/features/castle/castleRules.ts:computeCastleStats` | `CastleBuilder`, `UnitsScreen`, `App.tsx`, `engineHtml` |
| `unitSlots` | `src/features/units/unitsRules.ts:slotsFromCastleLevel` | `UnitsScreen`, `App.tsx:handleRemoveCell` |
| `currentArena`, `nextMilestone` | `src/features/arenas/arenaRules.ts` | `MainMenu`, `TrophyRoadScreen`, `UnitsScreen` |
| `power` | `src/matchmaking/computePower.ts:computePower` | `botCastleGenerator.ts` |

---

## 5. FEATURE DETAILS

### A. Castle Builder (`src/features/castle/`, `src/components/CastleBuilder.tsx`)
- **Purpose:** Build 1–3 vertical castle floors on top of `hull_and_tracks.png`, upgrade tiers (`wood` → `stone` → `reinforced`), or remove top floors.
- **Key Functions:**
  - `castleRules.ts:canBuildSlot(castle, col, row, maxBlocks)` — enforces `maxBlocks` (3) and lower-floor dependency (`row > 0` requires `row - 1` ready).
  - `castleRules.ts:canRemoveBlock(castle, col, row)` — blocks removal if `castle.length <= 1` or `row + 1` exists.
  - `castleRules.ts:computeCastleStats(castle)` — `totalHp = sum(MAT_HP)`, `speedMultiplier = clamp(100 / max(40, totalWeight), 0.45, 1.0)`.
  - `buildLayout.ts:buildLayout(blocks, nowMs)` — positions blocks above `castleAnchors.json:hull.floorAnchor_0`.
- **Edge Cases:** `maxBlocks` is fixed at `3` in `castleRules.ts:88` (3 vertical floors). Rapid-tap debouncing is NOT implemented; `App.tsx` uses functional state updates.

### B. Units (`src/features/units/`, `src/components/UnitsScreen.tsx`)
- **Purpose:** Manage 4 unit types (`iron_ball`, `goblin_bomber`, `archer`, `wizard`), upgrade with cards + coins, and equip into castle-limited slots.
- **Key Functions:**
  - `unitsRules.ts:slotsFromCastleLevel(level)` — Lvl 1: 2 slots, Lvl 2–3: 3, Lvl 4–5: 4, up to 8.
  - `unitsRules.ts:getSlotUnlockState(idx, castleLevel, arenaIndex)` — returns `'open' | 'lockedByCastle' | 'lockedByArena'`.
  - `unitsRules.ts:getUpgradeCost(level)` — `cards = min(20, 2^level)`, `coins = level * 80`.
  - `unitsRules.ts:buildCrewFromEquipped(owned, equippedIds)` — maps equipped units to 2 shelves per floor (`col: 0, 2`).
- **Edge Cases:** Removing a floor in `App.tsx:handleRemoveCell` auto-unequips excess slots. Premium slots and Commander Hero (`LVL 1`) are UI-only placeholders.

### C. Battle Engine (`src/game/engineHtml.ts`, `src/components/BattleHUD.tsx`)
- **Purpose:** 1v1 turn-based artillery combat (max 12 rounds, 28s per turn) with modular castle rendering, moving tank treads, cutaway hero selection, and realistic destruction.
- **Key Mechanics:**
  - **Movement:** Smooth spring `smoothVelocity`, `speed = 155 * castleSpeedMult * dt`, `moveFuel` (`1.0` per turn, drains at `0.45/s` moving), `±1.5°` body tilt, rear dust puffs, 28 tread dots, opposite-spinning gears.
  - **Combat:** Tap living hero inside cutaway (or bottom `50x50` green-checkered cards) to select ammo; drag anywhere to aim (`aimAngleRad`, `aimPower`), camera zooms from `1.32x` to `1.0x` on aim.
  - **Destruction (`triggerImpact`):** Exact `(p.x, p.y)` collision, 80ms additive flash, 250ms shockwave, 12–18 velocity-stretched sparks, 900ms smoke, sliced PNG castle debris, `destination-out` transparent holes clipped above `hullY + 4`, column collapse (`above.row > b.row`), 35–75ms hit-stop, 60ms white flash.

### D. Matchmaking (`src/matchmaking/`)
- **Purpose:** Generate balanced bot opponents around the player's power rating.
- **Power Formula (`computePower.ts`):**
  `(totalHp + crewHp) * 0.5 + tierSum * 45 + builtCount * 40 + speedMultiplier * 80`.
- **Buckets (`matchmakingConfig.ts`):** Weaker (`0.70–0.90x`, 25%), Equal (`0.90–1.10x`, 45%), Stronger (`1.10–1.30x`, 25%), Boss (`1.30–1.50x`, 5%).
- **Adaptive Tuning (`botCastleGenerator.ts:rollDifficultyBucket`):** First 4 matches skew easier; 3+ win streak shifts `+15%` toward Stronger/Boss; 3+ lose streak shifts `+20%` toward Weaker/Equal. Rewards scale `0.75x / 1.0x / 1.35x / 1.75x`.

### E. Trophy Road (`src/features/arenas/`, `src/components/TrophyRoadScreen.tsx`)
- **Purpose:** 28-arena horizontal progression map ending at Buster Harbor (`10800+` trophies) with claimable milestone rewards.
- **Key Functions:** `arenaRules.ts:getArenaForTrophies`, `getClaimableRewards`, `getNextMilestone`. `App.tsx:grantRoadRewards` claims idempotently via `claimedRewardIds`.

---

## 6. CONFIG AND CONTENT
- `src/features/castle/castleConfig.json`: 5 block definitions (`wood_wall`, `stone_tower`, `cannon_room`, `iron_bastion`, `roof_turret`).
- `src/features/castle/castleAnchors.json`: Canvas `250x252`, `hull.floorAnchor_0`, `slot` dimensions.
- `src/features/units/unitsConfig.json`: 4 units, `maxSlots: 8`, `slotUnlockArenas: [0,0,1,2,3,4,6,8]`.
- `src/features/arenas/arenasConfig.json`: 28 arenas (3 rewards each = 84 milestones) + `harbor`.
- **Hard-coded numbers to move to config:** `AMMO_CONFIGS` & `ARENA_PRESETS` in `castleLayouts.ts`; `MAT_HP` / `MAT_WEIGHT` duplicated between `castleConfig.json`, `castleRules.ts`, and `engineHtml.ts:BLOCK_STATS`.

---

## 7. ASSETS
- **In Use:** 4 arena backgrounds (`bg_*.jpg`), `splash-screen.jpg`, `player_castle.png`, `enemy_castle.png`, `hull_and_tracks.png`, 4 modular layers in `assets/sprites/castle_layers/`, 9 grid slices in `assets/sprites/castle_parts/`, 4 crew PNGs (`crew_*.png`).
- **Placeholders / Missing:** UI icons (`🪙`, `🪵`, `💎`, `🛡️`, `🧨`, `🔒`, `🏠`) use Unicode emojis in React Native HUDs (Trophy Road Canvas uses drawn vector icons); audio/SFX files are missing; custom display font (e.g. Lilita One) is not bundled.

---

## 8. UI/UX
- **Theme (`src/theme/theme.ts`, `src/components/GameText.tsx`):** Used in `TrophyRoadScreen`; other screens (`MainMenu`, `CastleBuilder`, `UnitsScreen`, `BattleHUD`) still use inline hex colors.
- **Note:** `ImageBackground` was replaced with `<View>` + `<Image>` in `MainMenu.tsx` and `SplashScreen.tsx` to eliminate RN deprecation warnings.

---

## 9. BACKEND / ONLINE
- **NOT IMPLEMENTED.** Matchmaking, trophy updates, and reward claims run 100% locally in client memory. No auth, server validation, or real-time PvP sockets exist.

---

## 10. TESTING
- **Automated:** `scripts/verifyIntegration.mjs` (`node scripts/verifyIntegration.mjs`) validates `arenasConfig.json`, `castleConfig.json`, `unitsConfig.json`, and runs a 1000-match bucket simulation. `npx tsc --noEmit` checks TypeScript.
- **Jest Unit/Integration Tests:** NOT IMPLEMENTED.
- **Debug Tools:** `🛠️` debug bar in `CastleBuilder.tsx` (`+resources`, `Finish Timers`, `Max Castle`, `Reset Starter`) and `TrophyRoadScreen.tsx` (`+150`, `+500`, `-200` trophies).

---

## 11. PERFORMANCE
- Battle particles capped (`debris <= 60`, `sparks <= 150`, `decals <= 24` per castle); Trophy Road culls off-screen arena sections (`firstIdx..lastIdx`).
- **Hot Spots:** `castleSprites.ts`, `arenaBackgrounds.ts`, and `crewSprites.ts` embed large base64 strings directly into JS/HTML, increasing bundle size and initial WebView parse time. `playerComp`/`enemyComp` redraw every frame rather than caching static castle pixels between hits.

---

## 12. HOW TO RUN AND BUILD
```bash
cd "native game"
npm install
npx expo start          # Metro dev server
npx tsc --noEmit        # TypeScript check
node scripts/verifyIntegration.mjs  # Config & matchmaking check

# Local Android APK (requires Java 17 + Android SDK)
npx expo prebuild --platform android --no-install
cd android && ./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk
```

---

## 13. HEALTH CHECK (Top Risks & Issues)

| # | Severity | Issue | Where | Suggested Fix | Effort |
|---|---|---|---|---|---|
| 1 | Critical | No save/load persistence; all progress lost on app kill | `App.tsx` | Add `AsyncStorage` or `react-native-mmkv` versioned persistence | M |
| 2 | High | `MAT_HP` / `BLOCK_STATS` duplicated in 3 places | `castleConfig.json`, `castleRules.ts`, `engineHtml.ts` | Pass `BLOCK_STATS` from `castleConfig.json` in `INIT_MATCH` | S |
| 3 | High | `BattleHUD` shows hardcoded unit levels (`Lv.20`) instead of `ownedUnits` levels | `BattleHUD.tsx`, `castleLayouts.ts` | Pass `ownedUnits` levels into `BattleHUD` | S |
| 4 | High | Unit cards & enemy crew in `Battle` don't scale enemy HP/damage by opponent bucket | `botCastleGenerator.ts` | Scale `enemyCrew` HP/damage from generated castle tier | S |
| 5 | Medium | Base64 sprites/backgrounds bloat JS bundle & WebView HTML string | `castleSprites.ts`, `arenaBackgrounds.ts` | Compress PNG/JPGs or serve via local file URI | M |
| 6 | Medium | `App.tsx` holds all state & handlers (650+ lines) | `App.tsx` | Extract domain stores/hooks (`useCastle`, `useUnits`, `useRoad`) | M |
| 7 | Medium | No audio/SFX (`expo-av`) | Project-wide | Add lightweight sound manager for fire/hit/claim | M |
| 8 | Medium | Offscreen `playerComp`/`enemyComp` recomposite every frame | `engineHtml.ts:drawCastleSprite` | Dirty-flag cache when `blocks` or `decals` change | S |
| 9 | Medium | `Foundations`, `Premium` slots, and `Hero` ability are non-functional placeholders | `CastleBuilder.tsx`, `UnitsScreen.tsx` | Implement or hide until ready | M |
| 10 | Low | Unicode emojis used instead of vector/PNG icons in RN HUDs | `MainMenu.tsx`, `BattleHUD.tsx` | Bundle consistent PNG icon set | M |
| 11 | Low | `THEME` tokens only applied to `TrophyRoadScreen` | `src/theme/theme.ts` | Adopt `THEME` & `GameText` across all screens | S |
| 12 | Low | No Jest unit tests for `castleRules`, `unitsRules`, `computePower` | `src/features/` | Add Jest test suite | M |

---

## 14. IMPROVEMENT ROADMAP
1. **Add Local Persistence** (`AsyncStorage` / `MMKV`) with schema versioning in `App.tsx`.
2. **Eliminate Duplicated Block Stats** by passing `castleConfig.json` stats into `engineHtml.ts`.
3. **Sync Real Unit Levels** into `BattleHUD.tsx` and `VsMatchupBanner.tsx`.
4. **Add Sound Effects** (cannon fire, impact explosion, coin/reward claim, UI click).
5. **Dirty-Flag Cache** `playerComp`/`enemyComp` in `engineHtml.ts` for steady 60fps on low-end Android.
6. **Implement Hero Active Ability** button in `BattleHUD.tsx` (e.g., repair hull or power shot).
7. **Unify `THEME` & `GameText`** across `MainMenu`, `CastleBuilder`, `UnitsScreen`, and `BattleHUD`.
8. **Add Jest Unit Tests** for `castleRules`, `unitsRules`, `arenaRules`, and `botCastleGenerator`.
9. **Add Tutorial Flow** (interactive first-turn aim & first-build pointer).
10. **Add Backend / Cloud Save + Async PvP Snapshots** (Firebase / Supabase) when ready for multiplayer.

---

## 15. GLOSSARY
- **Block / Floor (`CastleCell`):** A modular castle layer (`row: 0..2`) built on top of `hull_and_tracks.png`.
- **Tier (`BlockMaterial`):** Material strength (`wood` → `stone` → `reinforced`/Iron, plus `roof`).
- **Slot:** A unit equip position in `UnitsScreen` (up to 8), gated by `slotsFromCastleLevel` and `slotUnlockArenas`.
- **Bucket (`DifficultyBucket`):** Matchmaking tier (`weaker`, `equal`, `stronger`, `boss`) controlling opponent power ratio and AI accuracy.
- **Power (`computePower`):** Weighted sum of castle HP, crew HP, tier score, block count, and speed factor.
- **Snapshot:** Deep copy of `playerCastle` and `enemyCastle` passed into `engineHtml.ts` at `INIT_MATCH`.
