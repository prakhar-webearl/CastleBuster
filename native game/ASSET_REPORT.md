# IRONFORT Asset Optimization Report

## Summary
- **Format Conversion**: Backgrounds and splash art converted to lossy **WebP (quality 84)**; all transparent outlined sprites converted to **lossless WebP** with transparent borders trimmed. Expo build-time app icons (`icon.png`, `android-icon-*.png`, `favicon.png`, `splash-icon.png`) retained as optimized PNGs per Expo `app.json` requirements.
- **Sprite Atlas**: All 20 sprites (`crew_*`, `player_castle`, `enemy_castle`, `hull_and_tracks`, `castle_layers/*`, `castle_parts/*`) packed into a single **`assets/atlases/game_atlas.webp`** (`950x837`, `662.6 KB`, `3.03 MB` GPU) with coordinate map `assets/atlases/game_atlas.json`.
- **Lazy-Loading & Unloading**: `engineHtml.ts` no longer preloads all 4 arena backgrounds (`14.08 MB` GPU) simultaneously. Only the active arena background is lazy-loaded on `INIT_MATCH` and explicitly unloaded on `DISPOSE_MATCH`.
- **Static Composition Caching**: `drawCastleSprite` caches the assembled castle (`playerComp` / `enemyComp`) and only re-composits when block HP, destroyed state, decals, hit flash, or cutaway mode changes.
- **Total Asset Disk Size**: **4489.5 KB** -> **3783.2 KB** (including atlas)
- **Total Unpacked GPU Memory (all assets combined)**: **30.76 MB** -> **29.97 MB**

## Before / After Comparison
| Asset | Old Size | New Size | Old KB | New KB | Est. GPU (w*h*4) |
|---|---:|---:|---:|---:|---:|
| `android-icon-background.png` | 512x512 | 512x512 | 17.1 | 17.1 | 1.000 MB |
| `android-icon-foreground.png` | 512x512 | 512x512 | 76.9 | 74.6 | 1.000 MB |
| `android-icon-monochrome.png` | 432x432 | 432x432 | 4.0 | 3.5 | 0.712 MB |
| `backgrounds/bg_crystal.webp` | 1280x720 | 1280x720 | 250.9 | 99.8 | 3.516 MB |
| `backgrounds/bg_jungle.webp` | 1280x720 | 1280x720 | 269.7 | 113.6 | 3.516 MB |
| `backgrounds/bg_lava.webp` | 1280x720 | 1280x720 | 204.3 | 75.0 | 3.516 MB |
| `backgrounds/bg_snow.webp` | 1280x720 | 1280x720 | 204.3 | 73.7 | 3.516 MB |
| `favicon.png` | 48x48 | 48x48 | 1.1 | 1.0 | 0.009 MB |
| `icon.png` | 1024x1024 | 1024x1024 | 384.3 | 381.3 | 4.000 MB |
| `splash-icon.png` | 1280x720 | 1280x720 | 1505.2 | 1478.9 | 3.516 MB |
| `splash-screen.webp` | 1280x720 | 1280x720 | 387.9 | 163.2 | 3.516 MB |
| `sprites/castle_layers/floor_iron.webp` | 417x63 | 339x63 | 27.0 | 16.4 | 0.081 MB |
| `sprites/castle_layers/floor_stone.webp` | 417x63 | 339x63 | 38.8 | 23.4 | 0.081 MB |
| `sprites/castle_layers/floor_wood.webp` | 417x63 | 339x63 | 27.4 | 18.0 | 0.081 MB |
| `sprites/castle_layers/top_roof.webp` | 417x126 | 304x126 | 50.4 | 31.5 | 0.146 MB |
| `sprites/castle_parts/cell_0_0.webp` | 139x78 | 115x78 | 15.2 | 9.5 | 0.034 MB |
| `sprites/castle_parts/cell_0_1.webp` | 139x79 | 83x79 | 14.3 | 9.0 | 0.025 MB |
| `sprites/castle_parts/cell_0_2.webp` | 139x78 | 72x78 | 8.6 | 5.5 | 0.021 MB |
| `sprites/castle_parts/cell_1_0.webp` | 139x78 | 139x78 | 22.2 | 13.7 | 0.041 MB |
| `sprites/castle_parts/cell_1_1.webp` | 139x79 | 139x79 | 20.8 | 13.2 | 0.042 MB |
| `sprites/castle_parts/cell_1_2.webp` | 139x78 | 139x19 | 4.2 | 2.8 | 0.010 MB |
| `sprites/castle_parts/cell_2_0.webp` | 139x78 | 123x78 | 16.9 | 10.7 | 0.037 MB |
| `sprites/castle_parts/cell_2_1.webp` | 139x79 | 82x79 | 14.4 | 9.0 | 0.025 MB |
| `sprites/castle_parts/cell_2_2.webp` | 139x78 | 72x78 | 8.6 | 5.5 | 0.021 MB |
| `sprites/crew_archer.webp` | 160x160 | 128x144 | 42.8 | 26.6 | 0.070 MB |
| `sprites/crew_goblin_bomber.webp` | 160x160 | 121x144 | 43.1 | 26.6 | 0.066 MB |
| `sprites/crew_iron_ball.webp` | 160x160 | 110x144 | 40.1 | 24.1 | 0.060 MB |
| `sprites/crew_wizard.webp` | 160x160 | 126x144 | 41.2 | 26.4 | 0.069 MB |
| `sprites/enemy_castle.webp` | 405x420 | 347x360 | 286.7 | 143.2 | 0.477 MB |
| `sprites/hull_and_tracks.webp` | 417x229 | 360x198 | 185.7 | 90.3 | 0.272 MB |
| `sprites/player_castle.webp` | 417x420 | 357x360 | 275.4 | 133.5 | 0.490 MB |
| `atlases/game_atlas.webp` (20 packed sprites) | - | 950x837 | - | 662.6 | 3.033 MB |

## Top 10 Heaviest Images (by Estimated GPU Memory)
| Rank | Asset | Dimensions | File KB | Est. GPU (MB) |
|---:|---|---|---:|---:|
| 1 | `icon.png` | 1024x1024 | 381.3 | 4.000 MB |
| 2 | `splash-icon.png` | 1280x720 | 1478.9 | 3.516 MB |
| 3 | `splash-screen.webp` | 1280x720 | 163.2 | 3.516 MB |
| 4 | `backgrounds/bg_jungle.webp` | 1280x720 | 113.6 | 3.516 MB |
| 5 | `backgrounds/bg_crystal.webp` | 1280x720 | 99.8 | 3.516 MB |
| 6 | `backgrounds/bg_lava.webp` | 1280x720 | 75.0 | 3.516 MB |
| 7 | `backgrounds/bg_snow.webp` | 1280x720 | 73.7 | 3.516 MB |
| 8 | `atlases/game_atlas.webp` | 950x837 | 662.6 | 3.033 MB |
| 9 | `android-icon-foreground.png` | 512x512 | 74.6 | 1.000 MB |
| 10 | `android-icon-background.png` | 512x512 | 17.1 | 1.000 MB |
