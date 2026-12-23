# Castle aur uske heroes

Ye file batati hai ki castle 3 block se poore 24 block tak kaise banta hai (level, shart, upgrade, kharcha, time), aur usme heroes kaise baithte hain.
Poore game ka flow [GAME.md](GAME.md) mein hai.

![Castle banane ki shart aur Level 1 se 8](docs/castle/castle_build_rules.jpg)

---

## 1. Short mein

1. Game **3 Wood block** ke castle se shuru hota hai.
2. Arena badhne par castle ka **level** badhta hai, aur har level par **3 naye block** lagane ko milte hain.
3. Naya block hamesha **Wood** ka hota hai. Baad mein use coins se upgrade karte hain.
4. **Floor 3 se upar** jaane ke liye neeche ke saare block **Level 2 (Iron) ya usse upar** hone chahiye.
5. **24 block** par castle poora ho jaata hai. Sab block Stone karne par wo Stone wali picture jaisa dikhta hai.
6. **Har block mein 1 hero** baithta hai: 24 block, 24 jagah. Castle ke kul **20 hero** hain, aur player unki jagah kabhi bhi badal sakta hai.

---

## 2. Poora castle: 24 block, 6 floor

| Floor | Block | Kya hai |
|---|---|---|
| 6 | 1 | Star wala sabse ooncha tower |
| 5 | 3 | 2 bade tower aur beech ka tower |
| 4 | 5 | 2 chhote tower, 2 kamre, balcony |
| 3 | 5 | 2 gumbad, 2 khidki, bada darwaza |
| 2 | 5 | Deewar, upar kangure |
| 1 (base) | 5 | Khidki wali deewar |

Columns left se right: **Far Left, Left, Middle, Right, Far Right**.
Shuruaat ke 3 block Left, Middle aur Right mein hote hain.

---

## 3. Castle ke 8 level

| Castle level | Arena | Max block |
|---|---|---|
| 1 | 1 | 3 |
| 2 | 3 | 6 |
| 3 | 6 | 9 |
| 4 | 9 | 12 |
| 5 | 13 | 15 |
| 6 | 17 | 18 |
| 7 | 21 | 21 |
| 8 | 25 | 24 |

- Player saare block lagaye, ye zaroori nahi. Bacha hua block baad mein bhi lag jaata hai.
- Block kahan lagana hai, ye player chunta hai.

---

## 4. Naya block lagane ki shart

| Kahan lagana hai | Kya chahiye |
|---|---|
| Floor 1 (base) | Sirf level mein jagah |
| Floor 2 | Neeche wala block aur uske bagal ka ek block bana ho. **Wood base bhi chalega** |
| Floor 3 se 5 | Upar wali baat, aur neeche ke **sab floors ke saare block Level 2 (Iron) ya usse upar** |
| Floor 6 (star tower) | Upar wali sab shart, aur **poora Floor 5** bana ho |

Aur ye bhi:

- **Neeche wala block taiyaar ho.** Us par kaam chal raha hai (naya ya upgrade) to upar block nahi lagega.
- **Upgrade poora hona chahiye.** Wood se Iron ka upgrade chal raha hai to wo block abhi Level 1 hi gina jaata hai.
- **Kinare wale column (Far Left, Far Right):** Floor 3 aur 4 par pehle unke bagal wala block banega.
- **Baad mein base chauda kiya:** naya Wood block lagne par Floor 3 aur upar ka naya kaam tab tak rukta hai, jab tak wo block bhi Iron na ho jaye. Jo ban chuka hai wo nahi hatta.

### Example: Floor 3

| Floor 1 | Floor 2 | Floor 3 banega? |
|---|---|---|
| Sab Wood | Sab Wood | ❌ |
| Sab Iron | Ek Wood | ❌ |
| Ek Wood | Sab Iron | ❌ |
| Sab Iron | Sab Iron | ✅ |
| Sab Stone | Sab Steel | ✅ |

Shart poori na ho to builder batata hai ki pehle kya karna hai, jaise:
`Upgrade all of floor 1 to Level 2 (Iron) first`

---

## 5. Block ke 5 level

Har block alag se upgrade hota hai, isliye beech mein castle mila-jula dikh sakta hai.

| Block level | Material | HP | Is level tak upgrade | Kab khulta hai |
|---|---|---|---|---|
| 1 | Wood | 40 | naya block: 6 wood | Arena 1 |
| 2 | Iron | 70 | 15 coins | Arena 2 |
| 3 | Steel | 116 | 30 coins | Arena 4 |
| 4 | Brick | 143 | 55 coins | Arena 8 |
| 5 | Stone | 170 | 90 coins | Arena 14 |

- Ek block Wood se Stone tak: **190 coins**.
- Poora castle Wood se Stone tak: **4,560 coins** (24 × 190).
- Baaki 21 naye block: **126 wood** (21 × 6).
- Poore castle ki HP: sab Wood **960**, sab Stone **4,080**.

---

## 6. Kitna time lagta hai

Time player ke abhi wale arena par depend karta hai.

| Arena | Naya block | Iron | Steel | Brick | Stone |
|---|---|---|---|---|---|
| 1 | 20s | - | - | - | - |
| 3 | 20s | 30s | - | - | - |
| 6 | 25s | 50s | 1m | - | - |
| 9 | 45s | 1m 30s | 1m 40s | 1m 50s | - |
| 13 | 1m 35s | 3m | 3m | 4m | - |
| 17 | 3m | 6m | 7m | 8m | 9m |
| 21 | 7m | 13m | 14m | 16m | 19m |
| 25 | 14m | 26m | 30m | 35m | 40m |
| 28 | 24m | 45m | 50m | 55m | 1h 05m |

**-** = wo material us arena par abhi khula nahi hai.

**Gems se turant:** bache hue har minute ka 1 gem, kam se kam 1 gem.

**Builders:** ek builder ek waqt mein ek hi block par kaam karta hai.

| Builder | Kharcha (ek baar) |
|---|---|
| 1 | Free |
| 2 | 100 gems |
| 3 | 250 gems |

---

## 7. Castle kaisa dikhta hai

- **Chhote tower:** jo column poora nahi bana, uske upar ek chhota tower dikhta hai. Isliye 3 block par bhi castle lagta hai. Ye sirf look hai, iski alag HP ya cost nahi.
- **Boat ka size** base ke hisaab se badalta hai:

| Base | Boat |
|---|---|
| 3 block | Chhoti |
| 4 block | Beech ki, castle ke theek neeche |
| 5 block | Badi |

- **Boat ka material** beech wale base block (Middle, Floor 1) ke saath badalta hai.
- **Heroes** ki poori jaankari section 8 mein hai.

---

## 8. Heroes castle mein

![Units screen aur battle mein heroes](docs/castle/castle_24_heroes.jpg)

### Jagah ka rule

- **1 block = 1 hero.** Poore castle mein 24 block, yaani **24 jagah**.
- Block lagte hi uski jagah khul jaati hai. Arena ki alag shart nahi hai.
- Castle ke **kul 20 hero** hain. Ek hero ek waqt mein ek hi jagah baithta hai, isliye poore castle mein kam se kam 4 jagah khali rahengi.
- Castle ki battle mein sirf Castle ke hero aate hain. Mad Max ke 25 hero alag hain.

| Floor | Jagah |
|---|---|
| 6 | 1 |
| 5 | 3 |
| 4 | 5 |
| 3 | 5 |
| 2 | 5 |
| 1 | 5 |

### Kis level par kitne hero

| Castle level | Arena | Max block (jagah) | Itne hero khul chuke |
|---|---|---|---|
| 1 | 1 | 3 | 2 |
| 2 | 3 | 6 | 4 |
| 3 | 6 | 9 | 7 |
| 4 | 9 | 12 | 9 |
| 5 | 13 | 15 | 12 |
| 6 | 17 | 18 | 15 |
| 7 | 21 | 21 | 17 |
| 8 | 25 | 24 | 19 |

Saare 20 hero **Arena 27** par khul jaate hain. Hero tabhi milta hai jab uska card claim karke use coins se khareeda jaye.

### Jagah kaise badlein (Units screen)

Units screen par poora castle andar se khula dikhta hai. Har block ek khula kamra hai, peeche kaali eent ki deewar. Har column ke upar chhota tower rehta hai.

1. Hero ko dabakar pakdo aur kisi bane hue block par chhod do. Ya hero par tap karo, phir nayi jagah par tap karo.
2. Khali block par hero wahan chala jaata hai. Wahan pehle se hero hai to dono ki jagah aapas mein badal jaati hai.
3. Jo block abhi nahi bana, wahan hero nahi baithta. List mein us par "Build floor ..." likha aata hai.

### Castle ke 20 hero

| Hero | Arena | Coins | Rarity | HP (Lvl 1) | Damage (Lvl 1) |
|---|---|---|---|---|---|
| Goblin Bomber | 1 | Free | Rare | 100 | 62 |
| Iron Cannonier | 1 | Free | Common | 120 | 48 |
| Elven Volley | 2 | 120 | Common | 90 | 34 |
| Arcane Owl | 3 | 240 | Epic | 95 | 72 |
| Frost Golem | 4 | 420 | Rare | 145 | 68 |
| Pyro Drake | 5 | 650 | Epic | 110 | 78 |
| Cactus Gunslinger | 6 | 700 | Common | 105 | 52 |
| Venomfin Reaver | 7 | 900 | Epic | 130 | 58 |
| Storm Harpy | 8 | 900 | Rare | 100 | 58 |
| Kraken Corsair | 10 | 1,200 | Epic | 115 | 66 |
| Lava Golem | 11 | 1,100 | Rare | 150 | 56 |
| Lurefin Siren | 13 | 1,600 | Epic | 110 | 64 |
| Mantis Blade | 14 | 1,400 | Rare | 110 | 60 |
| Mummy Pharaoh | 16 | 1,700 | Epic | 125 | 62 |
| Pumpkin Scarecrow | 17 | 1,800 | Rare | 140 | 58 |
| Scorpion Queen | 19 | 2,000 | Epic | 115 | 66 |
| Pearl Sea Queen | 21 | 2,300 | Epic | 115 | 64 |
| Jelly Sea Witch | 23 | 2,600 | Epic | 110 | 66 |
| Serpent Harpy | 25 | 3,000 | Legendary | 120 | 70 |
| Snail Warlock | 27 | 3,400 | Legendary | 160 | 68 |

Saare hero khareedne ka kharcha: **26,030 coins**.

### Hero upgrade

| Level | Cards | Coins | Training |
|---|---|---|---|
| 1 → 2 | 2 | 80 | 10s |
| 2 → 3 | 4 | 160 | 30s |
| 3 → 4 | 8 | 240 | 2m |
| 4 → 5 | 16 | 320 | 5m |

- Hero ka max level 5 hai. Ek hero Level 5 tak: **30 cards aur 800 coins**.
- Ek waqt mein ek hi hero ki training chalti hai.

### Battle mein

- Aapki baari par castle andar se khulta hai, aur har hero apne block mein patre par khada dikhta hai.
- Block toot jaye tab bhi uska lakdi ka patra peeche ki deewar par laga rehta hai, chahe usme hero ho ya na ho.
- Hero marne par apne hi patre par girta hai, phir RIP ka patthar usi patre par girkar wahin rehta hai.
- Enemy ke hero deewar ke peeche chhupe rehte hain. Block tootne par dikhte hain.
- Enemy kam se kam utne hero laata hai jitne aap laate ho.

---

## 9. Purane save aur enemy

- **Purani team:** heroes apni jagah par hi rehte hain.
- **Purane players:** 3 column wala purana castle apne aap naye castle mein badal jaata hai. Limit se zyada block hon to bhi kuch hatta nahi, bas naya block limit badhne par lagta hai.
- **Enemy castle:** isi block limit aur Iron wali shart ko dhyan mein rakhkar bante hain. Barabar ki takkar ka castle na mile to kabhi-kabhi thoda alag bhi ho sakta hai.

---

## 10. Numbers kahan badalne hain (developer ke liye)

| Kya badalna hai | File | Naam |
|---|---|---|
| Har level ke block | `src/features/castle/castleRules.ts` | `CASTLE_LEVEL_BLOCKS` |
| Level kis arena par khulta hai | `src/features/castle/castleRules.ts` | `CASTLE_LEVEL_ARENAS` |
| Neeche ke block ka zaroori level | `src/features/castle/castleRules.ts` | `FLOOR_BASE_LEVEL` |
| Shart kis floor se shuru ho | `src/features/castle/castleRules.ts` | `FIRST_STRONG_ROW` (0 se ginti, 2 = Floor 3) |
| Block lagane ki poori jaanch | `src/features/castle/castleRules.ts` | `canBuildSlot` |
| Upgrade ke coins | `src/features/castle/castleRules.ts` | `BLOCK_UPGRADES` |
| HP, naye block ka wood, material ka arena | `src/features/castle/castleConfig.json` | `tierStats`, `blocks`, `tierUnlockArenas` |
| Build time, gems se finish | `src/features/castle/buildTimes.ts` | `BUILD_WEIGHT`, `buildFinishGems` |
| Builders | `src/features/castle/arenaBuilders.ts` | `ARENA_BUILDER_GEMS` |
| Shuruaat ka castle | `src/game/castleLayouts.ts` | `DEFAULT_PLAYER_CASTLE` |
| Heroes ki jagah aur order | `src/features/units/unitsRules.ts` | `SLOT_COORDS` |
| Hero ka arena, coins, HP, damage | `src/features/units/unitsConfig.json` | `units` (`unlockArena` 0 se ginti, 0 = Arena 1) |
| Hero upgrade ka kharcha, training time | `src/features/units/unitsRules.ts` | `getUpgradeCost`, `TRAIN_SECONDS` |
| Hero block mein kahan khada ho | `src/game/castleSeats.json` | har block ki `x`, `y` (sirf battle) |
| Enemy ke kitne hero | `src/matchmaking/botCastleGenerator.ts` | `crewSize` |
| Enemy castle | `src/matchmaking/botCastleGenerator.ts` | `randomCastle` |
| Castle ki images | `scripts/build_castle_levels.py` | original pictures `scripts/castle_level_art` mein |

Numbers badlo to is file ko bhi update karna.
