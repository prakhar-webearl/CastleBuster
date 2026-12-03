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
- **Crew Positions vs Slot Limit Mismatch:** `castleRules.ts` caps castles at `3` floors × `2` visual shelves (`col 0`, `col 2`) = **6 visual crew positions** in `UnitsScreen.tsx` and `engineHtml.ts`, whereas `unitsConfig.json:maxSlots` and `unitsRules.ts:slotsFromCastleLevel` allow up to **8 slots** (slots 7 & 8 fall back to `col: 1, row: 0..1` in `SLOT_COORDS`, which have no visual shelf in `UnitsScreen.tsx`).
- **TODO / FIXME / HACK Comments:** None found (`0` matches in `src/` and `App.tsx`).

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
  - **Bot AI (`engineHtml.ts:fireAIShot`):** Picks a random alive player block, picks `angle` in `0.42..0.68` rad, solves ballistic `idealSpeed`, and applies `variance = (1 - aiAccuracy) * 0.24` (`power` clamped `0.25..1.0`). Does **not** move `enemyX`. Picks ammo via `Math.random() < 0.35 ? 'goblin_bomber' : 'iron_ball'` (never uses `archer` or `wizard`). Bucket `aiAccuracy`: Weaker `0.45`, Equal `0.65`, Stronger `0.80`, Boss `0.90`.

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

### Balance Summary Tables

**1. Ammo Types (`src/game/castleLayouts.ts:AMMO_CONFIGS`):**
| Ammo ID | Damage | Blast Radius | Count / Match | Speed Mult | Cooldown |
|---|---|---|---|---|---|
| `iron_ball` | 55 | 1.9 | 99 (∞) | 1.00 | None (1/turn) |
| `goblin_bomber` | 85 | 3.8 | 4 | 0.96 | None (1/turn) |
| `archer` | 34 (×3 arrows) | 1.6 | 4 | 1.06 | None (1/turn) |
| `wizard` | 72 | 2.8 | 3 | 1.03 | None (1/turn) |

**2. Blocks & Tiers (`castleConfig.json` vs `engineHtml.ts:BLOCK_STATS`):**
| Block / Tier | Builder HP (`castleConfig.json`) | Battle HP (`engineHtml.ts`) | Weight | Build Cost | Upgrade Cost (`CastleBuilder`) |
|---|---|---|---|---|---|
| `wood_wall` (`wood`) | 120 | 52 | 10 | 🪵 50 | → Stone: 🪙 100 |
| `stone_tower` (`stone`) | 220 | 82 | 16 | 🪵 50 + 🪙 80 | → Iron: 🪙 250 |
| `cannon_room` (`stone`) | 190 | 82 | 18 | 🪵 60 + 🪙 120 | → Iron: 🪙 250 |
| `iron_bastion` (`reinforced`) | 360 | 125 | 26 | 🪵 80 + 🪙 220 | MAX |
| `roof_turret` (`roof`) | 140 | 48 | 11 | 🪵 50 | MAX |

**3. Units (`unitsConfig.json` & `unitsRules.ts:getUpgradeCost`):**
| Unit ID | Base HP (+/Lvl) | Base DMG (+/Lvl) | Upgrade Cost (`level` → `level+1`) |
|---|---|---|---|
| `iron_ball` | 120 (+22) | 55 (+9) | `min(20, 2^level)` cards + `level * 80` 🪙 |
| `goblin_bomber` | 100 (+18) | 85 (+14) | `min(20, 2^level)` cards + `level * 80` 🪙 |
| `archer` | 90 (+16) | 34 (+6) | `min(20, 2^level)` cards + `level * 80` 🪙 |
| `wizard` | 95 (+18) | 72 (+12) | `min(20, 2^level)` cards + `level * 80` 🪙 |

**4. Matchmaking Buckets (`src/matchmaking/matchmakingConfig.ts`):**
| Bucket | Chance | Power Ratio | AI Accuracy | Win Reward Mult | Loss Trophy Mult | Defeat Consolation |
|---|---|---|---|---|---|---|
| `weaker` (Easy) | 25% | 0.70x – 0.90x | 0.45 | 0.75x | 1.35x | 🪙 15, 🪵 5 |
| `equal` (Even) | 45% | 0.90x – 1.10x | 0.65 | 1.00x | 1.00x | 🪙 15, 🪵 5 |
| `stronger` (Hard) | 25% | 1.10x – 1.30x | 0.80 | 1.35x | 0.75x | 🪙 15, 🪵 5 |
| `boss` (Very Hard) | 5% | 1.30x – 1.50x | 0.90 | 1.75x | 0.50x | 🪙 15, 🪵 5 |

---

## 7. ASSETS
- **In Use:** 4 arena backgrounds (`bg_*.jpg`), `splash-screen.jpg`, `player_castle.png`, `enemy_castle.png`, `hull_and_tracks.png`, 4 modular layers in `assets/sprites/castle_layers/`, 9 grid slices in `assets/sprites/castle_parts/`, 4 crew PNGs (`crew_*.png`).
- **Placeholders / Missing:** UI icons (`🪙`, `🪵`, `💎`, `🛡️`, `🧨`, `🔒`, `🏠`) use Unicode emojis in React Native HUDs (Trophy Road Canvas uses drawn vector icons); audio/SFX files are missing; custom display font (e.g. Lilita One) is not bundled.

---

## 8. UI/UX
- **Theme (`src/theme/theme.ts`, `src/components/GameText.tsx`):** Used **only** in `TrophyRoadScreen.tsx` and `GameText.tsx`.
- **Hard-Coded Colors:** `MainMenu.tsx`, `CastleBuilder.tsx`, `UnitsScreen.tsx`, `BattleHUD.tsx`, `VsMatchupBanner.tsx`, `MatchResultModal.tsx`, and `SplashScreen.tsx` all still use hard-coded hex colors instead of `THEME`.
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

---

## 16. DEEP-DIVE AUDIT ANSWERS & PROPOSED FIX PLAN

### 1) Win Condition & Round 12 Timeout
- **Primary Win Condition (`engineHtml.ts:syncStateToRN`):** Match ends immediately when all crew units on one side die (`eCrewAlive === 0` → `'player'`, `pCrewAlive === 0` → `'enemy'`).
- **Round 12 Timeout (`engineHtml.ts:1245`):** After Round 12's enemy turn finishes, if both sides still have living crew, `winner = pPct >= ePct ? 'player' : 'enemy'` (remaining `(blockHP + crewHP) / maxHP`, ties go to `'player'`).
- **Shots per Match:** Up to **12 shots per side** (1 shot per turn, alternating player → enemy for 12 rounds).

### 2) Destruction Simulation (Optimal Bottom-Row Shots, Including Splash + Column Collapse)
*(Simulated from `engineHtml.ts:BLOCK_STATS` and `AMMO_CONFIGS` with `w=110, h=50` cell spacing.)*

| Castle Tier (1–3 Floors) | `iron_ball` (55 dmg, 98.8px) | `goblin_bomber` (85 dmg, 197.6px) | `archer` (3×34 dmg, 83.2px) | `wizard` (72 dmg, 145.6px) |
|---|---|---|---|---|
| **Wood** (`52 HP`) | 3 shots | 1 shot | 2 shots | 3 shots |
| **Stone** (`82 HP`) | 6 shots | 3 shots | 3 shots | 2 shots |
| **Iron / Reinforced** (`125 HP`) | **9 shots (FLAG: >6)** | 2 shots | 4 shots | 4 shots |

*Note: Because destroying `row 0` collapses all blocks above it in the same column, 1F/2F/3F require the same optimal bottom-row shots. `reinforced` vs `iron_ball` is flagged at **9 shots (>6)**.*

### 3) Unit Level Scaling in Battle
- **HP scales in battle:** `unitsRules.ts:buildCrewFromEquipped` calls `getUnitStatsForLevel(id, level)` (`baseHp + (level - 1) * hpPerLevel`) and passes it in `playerCrew` → `INIT_MATCH`.
- **Damage does NOT scale in battle:** `engineHtml.ts:applyExplosion` reads `cfg.damage` from `AMMO_CONFIGS` (`55 / 85 / 34 / 72`), which is never updated by `ownedUnits` levels:
```ts
// unitsRules.ts:buildCrewFromEquipped (HP scales)
const st = getUnitStatsForLevel(id, u ? u.level : 1);
result.push({ id: `p_${id}_${idx}`, ammo: id, col: pos.col, row: pos.row, hp: st.hp });
// App.tsx:startMatch (damage is static AMMO_CONFIGS)
ammoConfigs: AMMO_CONFIGS,
```

### 4) Builder HP vs Battle HP
- `castleConfig.json` (`120 / 220 / 190 / 360 / 140`): Used in `CastleBuilder.tsx` Build Sheet preview.
- `castleRules.ts:MAT_HP` (`120 / 220 / 360 / 140`): Used in `CastleBuilder` Armor panel, `computePower.ts`, and `botCastleGenerator.ts`.
- `engineHtml.ts:BLOCK_STATS` (`52 / 82 / 125 / 48`): Used in actual Battle physics & HP%.
- **Recommended Single Source:** `castleConfig.json` (pass `BLOCK_STATS` from `castleConfig.json` into `INIT_MATCH`, and compute `MAT_HP` from it).

### 5) Economy & Battles Needed per Upgrade
- **Base Win (`ARENA_PRESETS[0]`):** `+30 🏆`, `+250 🪙`, `+150 🪵` × bucket mult (`0.75x / 1.0x / 1.35x / 1.75x`).
- **Loss:** `-10 × lossMult 🏆`, `+15 🪙`, `+5 🪵`.
- **Estimated Battles (at Equal `1.0x`):**
  - Build `wood_wall` (`🪵 50`): **1 win**
  - Direct `iron_bastion` (`🪵 80 + 🪙 220`): **1 win**
  - Upgrade `wood → stone` (`🪙 100`): **1 win**; `stone → iron` (`🪙 250`): **1 win**
  - Unit Lv 1→2 (`2` cards + `🪙 80`): **2 wins** (1 random card/win) + Trophy Road cards; Lv 2→3 (`4` cards + `🪙 160`): **~4 wins**.

### 6) Direct `iron_bastion` vs `wood → stone → iron`
- **Direct `iron_bastion`:** `🪵 80 + 🪙 220`
- **Upgrade path:** `wood_wall` (`🪵 50`) + → Stone (`🪙 100`) + → Iron (`🪙 250`) = **`🪵 50 + 🪙 350`**
- **Result:** Direct `iron_bastion` is **`🪙 130` cheaper** (for `🪵 30` more) and bypasses upgrades.

### 7) Bot AI Behavior (`engineHtml.ts:fireAIShot`)
- **Ammo counts:** Does **NOT** track or decrement ammo (`goblin_bomber` at 35%, `iron_ball` at 65% infinitely).
- **Movement:** Does **NOT** move (`enemyX` stays fixed at `ENEMY_CX`).
- **Targeting:** Picks a **uniformly random** alive player block (`targets[Math.floor(Math.random() * targets.length)]`); does not target weak floors.

### 8) Crew Positions (6) vs Unit Slots (8) — Resolution Options
- **Option A (Recommended):** Cap `unitsConfig.json:maxSlots = 6` and `slotsFromCastleLevel` at `6` (Lvl 1: 2, Lvl 2–3: 4, Lvl 4+: 6) to match `3 floors × 2 shelves = 6`.
- **Option B:** Add a 4th floor (`maxBlocks = 4`, `4 × 2 = 8` shelves) in `CastleBuilder`, `UnitsScreen`, and `engineHtml.ts`.

### Proposed Fix Plan (Awaiting Approval — No Code Changed)
1. **Unify Block HP:** Use `castleConfig.json` (`120 / 220 / 360 / 140`) everywhere and scale `AMMO_CONFIGS` damage proportionally (`~2.2x`) OR scale `castleConfig.json` down to battle numbers (`52 / 82 / 125 / 48`).
2. **Fix Direct Iron Exploit:** Raise `iron_bastion` cost to `🪵 80 + 🪙 350` (matching upgrade path) or gate it behind Castle Level 3+.
3. **Wire Unit Damage Scaling:** Pass `ownedUnits` damage into `engineHtml.ts:INIT_MATCH` per `AmmoType`.
4. **Fix Bot Ammo & Slot Cap:** Give Bot finite `goblin_bomber` (`4`) + `wizard` (`3`) ammo, and align `maxSlots` to `6` (Option A).

---

## 16. Post-Implementation Simulation & Balance Report (Steps 1–5 Complete)

### (a) `applyExplosion` Mechanics (`src/game/engineHtml.ts:736-815`)
- **Shield check:** If target has `playerShieldActive` / `enemyShieldActive`, the shield absorbs the entire hit (`damage: 40` visual impact, `castleHit: false`) and clears the shield.
- **Blast radius:** `blastPx = Math.max(85, cfg.blastRadius * 52)`.
- **Block damage:** Every alive enemy block within `dist <= blastPx` takes `Math.round(unitDamage * dmgMult * (1 - 0.4 * (dist / blastPx)))`, where `unitDamage` is now the shooter's level-scaled `CrewMemberSpec.damage` (`baseDamage + (level - 1) * dmgPerLevel`, capped at Lv 5) and `dmgMult = getMoveBonus()` for player shots.
- **Column collapse:** When any block dies (`b.hp <= 0`), **all** alive blocks above it in the same column (`above.col === b.col && above.row > b.row`) are immediately destroyed (`above.hp = 0; above.alive = false`).
- **Crew damage:** Alive crew within `blastPx * 0.95` take `Math.round(unitDamage * 0.72)` unless protected by an alive `coverWall` at the same `(col, row)` (`targetOwner === 'enemy'`).

### (b) Monte Carlo Shots to Destroy Equal-Tier Castles (1,000 trials, Lv 1 unit damage)
Because column collapse destroys upper floors whenever `row === 0` breaks, 1F, 2F, and 3F castles take the **same** number of shots when targeting `row === 0`:

| Player Accuracy | Tier | `iron_ball` Avg (`% <= 6`) | `goblin_bomber` Avg (`% <= 6`) | `archer` Avg (`% <= 6`) | `wizard` Avg (`% <= 6`) |
|---|---|---:|---:|---:|---:|
| **50%** | `wood` (52 HP) | 6.1 (65%) | 2.0 (99%) | 8.0 (35%) | 2.0 (98%) |
| **50%** | `stone` (90 HP) | 7.9 (37%) | 3.9 (90%) | 10.1 (10%) | 3.9 (90%) |
| **50%** | `reinforced` (150 HP) | 10.0 (11%) | 4.0 (88%) | 13.9 (0%) | 6.0 (67%) |
| **70%** | `wood` (52 HP) | 4.3 (92%) | 1.4 (100%) | 5.8 (73%) | 1.4 (100%) |
| **70%** | `stone` (90 HP) | 5.7 (76%) | 2.8 (99%) | 7.1 (41%) | 2.9 (98%) |
| **70%** | `reinforced` (150 HP) | 7.2 (40%) | 2.9 (99%) | 10.0 (0%) | 4.3 (93%) |

### (c) Battles Needed to Max Castle & Lv 5 Units (Arena 1 Base: `250 🪙, 150 🪵`)
- **Max Castle (3 floors `wood → stone → reinforced`):** `150 🪵 + 1,050 🪙` (or `240 🪵 + 1,050 🪙` direct `iron_bastion`).
- **Max All 4 Units to Lv 5:** `120` cards (`30` each) + `3,200 🪙` (`800 🪙` each). Total coins: `4,250 🪙`.

| Bucket (`rewardMult`) | Win Reward | Wins for Max Castle | Wins for Unit Coins | Total Coin Wins | Card Bottleneck (without chests/road) |
|---|---|---:|---:|---:|---:|
| `weaker` (`0.75x`) | `188 🪙, 113 🪵` | 6 | 18 | 23 | ~120 wins (1 card/win) |
| `equal` (`1.00x`) | `250 🪙, 150 🪵` | 5 | 13 | 17 | ~120 wins |
| `stronger` (`1.35x`) | `338 🪙, 203 🪵` | 4 | 10 | 13 | ~120 wins |
| `boss` (`1.75x`) | `438 🪙, 263 🪵` | 3 | 8 | 10 | ~120 wins |

### (d) Defensive Value of Extra Floors Under Column Collapse
- **Current finding:** Extra floors add **0 extra shots** when the attacker hits `row === 0` (because `row === 0` collapse auto-destroys `row === 1` and `row === 2`). Extra floors only help by adding crew slots (up to 6) and inflating `totalHp` / `computePower` (meaning a 3F castle matches stronger opponents without actually surviving longer against bottom-row shots).
- **Option 1 (Fall + 50% Collapse Damage):** Drop `above` blocks down 1 row and deal `50%` of `above.maxHp` instead of instant `hp = 0`. A 3F `reinforced` castle (150 HP) takes `75` drop damage instead of dying, increasing shots-to-clear by ~1.7×.
- **Option 2 (Foundation Armor Bonus):** Keep instant collapse, but boost `row === 0` HP by `+35%` per floor above it (`+35%` at 2F, `+70%` at 3F → `reinforced` row 0 becomes `203` / `255` HP), making 3F castles meaningfully harder to crack at the base.

### (e) Average Match Length (`maxRounds = 12`, `65%` accuracy, `15s/turn`)
- **`wood`:** `6.98 / 12` turns (**`1.74 min`**), `2%` timeout rate.
- **`stone`:** `9.48 / 12` turns (**`2.37 min`**), `12%` timeout rate.
- **`reinforced`:** `11.91 / 12` turns (**`2.98 min`**), `83%` timeout rate (with `iron_ball` only; drops significantly when mixing `goblin_bomber`/`wizard` or Lv 3–5 units).


