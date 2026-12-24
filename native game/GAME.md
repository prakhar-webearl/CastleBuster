# IRONFORT — Game kaise kaam karta hai

Ye file poore game ka flow samjhati hai: kaunsa screen kya karta hai, level kaise khulte hain, battle kaise chalti hai, aur paisa / heroes / upgrade kaise milte hain.

---

## 1. Game ka idea (ek line mein)

Do khiladi aamne-saamne. Har ek ke paas **apna castle ya tank (war rig)** hai, jisme **heroes** baithe hain. Baari-baari heroes ko aim karke cheezein phenkte ho. Jiska castle/tank aur heroes pehle khatam, wo haara.

---

## 2. Do main level (sabse zaroori)

Game mein **2 alag main level** hain. Dono ki **trophies alag** hain aur dono **0 se shuru** hote hain.

| | **CASTLE** | **MAD MAX** |
|---|---|---|
| Kya chalate ho | Castle (5 level: Wood, Iron, Steel, Brick, Stone) | War rig tank (boxes) |
| Arena | 28 arena: Jungle Falls → … → Volcano Canyon | 40 arena: Rust Jungle 1–10, Frost Dam 1–10, Crystal Mine 1–10, Molten Foundry 1–10 |
| Heroes | Castle heroes (Iron Ball, Goblin Bomber, Archer, Wizard, Frost Golem, Pyro Drake) | Mad Max heroes (Scrap Raider, Chrome Prophet, Dune Stalker … 25 heroes) |
| Khulta kab hai | Shuru se | **Castle mein 800 🏆 hone par** |

- Dono levels mein **coins, wood, gems aur heroes ka level** ek hi hai (share hote hain).
- Har level apni **hero line-up yaad rakhta hai**. Mad Max khel ke castle par lautoge toh castle ki team waisi hi milegi.
- Purane save (jo pehle seedhe castle ke baad Mad Max mein chale gaye the) apne aap do hisson mein bant jaate hain.

### Mad Max kaise kholein
1. Castle level mein **BATTLE** dabao aur battles jeeto.
2. Shuru mein har jeet par lagbhag **+30 🏆**, haar par lagbhag **−10 🏆**.
3. **800 🏆** hote hi home par BATTLE ke bagal mein **⇄ MAD MAX** button aa jaata hai. Usse Choose Level khulta hai; card chuno toh home us level par chala jaata hai (battle shuru nahi hoti). Wapas aane ke liye wahi button **⇄ CASTLE** dikhata hai.

**Test ke liye shortcut:** Home → ⚙️ Settings → **"Mad Max 🛻"** button. Ye castle trophies ko 800 kar deta hai aur Choose Level screen khol deta hai.

Unlock ka number code mein ek jagah hai: `MADMAX_UNLOCK_TROPHIES` in `src/features/arenas/arenaRules.ts`.

---

## 3. Screens ka flow

```
App khulta hai
   └─ Splash screen
        └─ HOME
             ├─ ⇄ LEVEL button (BATTLE ke bagal, sirf jab Mad Max khula ho) ──► CHOOSE LEVEL
             ├─ BATTLE (abhi wale level mein)
             │                 └─ Searching for opponent (matchmaking)
             │                       └─ Battle intro (tank andar aata hai) ──► VS banner
             │                             └─ BATTLE (baari-baari shots)
             │                                   └─ Result popup (Victory / Defeat)
             │                                         ├─ CONTINUE ──► HOME (reward animation)
             │                                         ├─ REMATCH ──► naya opponent
             │                                         └─ DOUBLE REWARDS
             ├─ UNITS (heroes kharido, upgrade karo, team set karo)
             ├─ CASTLE / BUILDER (castle floors ya tank boxes banao)
             ├─ TROPHY ROAD (arena aur rewards, claim karo)
             ├─ DAILY reward (har 24 ghante)
             ├─ Leaderboard / Profile
             └─ ⚙️ Settings (sound, music, dev buttons)
```

---

## 4. Home screen

- **Upar:** naam, trophies, coins, wood, gems.
- **Beech mein:** aapka castle ya war rig, aur road par **chalte hue heroes** (side view, dono taraf chalte hain aur kinare par mudte hain).
- **Arena bar:** abhi ka arena aur agle reward tak kitni trophies.
- **Neeche:** Daily, Trophy Road, Units, Castle aur bada **BATTLE** button.
- Battle se lautne par jeeti hui cheezein (coins, wood, trophy) card se udkar counter tak jaati hain. Haar par trophy kam hone ka animation.

---

## 5. Battle

### Shuru
1. Home par **BATTLE** dabao (jo level abhi chuna hai, usi mein battle).
2. **Searching for opponent:** dono taraf ke saare heroes dikhte hain (25 tak), phir "Opponent Found!".
3. Battle peeche load hoti hai, tank/castle andar aata hai, phir **VS banner**.
4. VS banner khatam hone tak koi button ya aim kaam nahi karta.

### Apni turn
- Ek hero chuno (tank/castle ke andar ledge par khade hote hain).
- **Kheencho aur chhodo** = aim aur power. Hero haath peeche le jaata hai aur phenkta hai.
- **Aage / peeche chalna:** tank/castle thoda aage ja sakta hai (dushman se doori ki limit) aur thoda peeche (tank ~220 px, castle ~130 px). Aage jaane se damage bonus milta hai.
- Turn ka time 28 second. Time khatam = turn dushman ki.
- **+1 ring:** beech mein upar-neeche hota hara ring. Isme maaro toh extra shot.

### Damage
- Hit par aage ki armour layer mein chhed banta hai. Andar ki **eenton wali deewar kabhi nahi tut-ti**.
- Box/floor poora tute toh andar ka hero dikh jaata hai aur use seedha maar sakte ho.
- Steel aur green box zyada mazboot hain.
- Right side par dushman ke heroes ki list: zinda vs mare hue (X).

### Road
- Mad Max mein har battle ka road alag hota hai (flat, pahad, ghaati, ek taraf ooncha…), opponent ki mushkil ke hisaab se.

### Jeet / haar
| | Jeet | Haar |
|---|---|---|
| Trophies | +30 se +46 (aage ke arena mein thoda zyada) | −10 (approx) |
| Coins / wood | Neeche wali table | +15 coins, +5 wood |
| Hero cards | +2 se +5 random cards | — |

Jeet ka reward arena ki progress ke saath dheere-dheere badhta hai (`getMatchRewards` in `arenaRules.ts`):

| Level / arena | Coins | Wood |
|---|---|---|
| Castle arena 1 | 60 | 35 |
| Castle arena 10 | 170 | 100 |
| Castle arena 28 | 385 | 225 |
| Mad Max arena 1 | 120 | 70 |
| Mad Max arena 20 | 310 | 165 |
| Mad Max arena 40 | 510 | 265 |

Idea: agla hero ya upgrade hamesha kuch hi jeet door ho (shuru mein 2–4, baad mein 5–8), taaki player agla game khelna chahe.

Opponent ki mushkil reward badalti hai:

| Opponent | Kitni baar | Reward | Haar par trophy loss |
|---|---|---|---|
| Easy | 25% | ×0.75 | ×1.35 |
| Even | 45% | ×1.0 | ×1.0 |
| Hard | 25% | ×1.35 | ×0.75 |
| Very Hard (boss) | 5% | ×1.75 | ×0.5 |

Lagataar haarne par Easy opponent zyada aate hain, lagataar jeetne par Hard.

---

## 6. Heroes (Units screen)

- Naya hero **coins se kharido**. Har hero ek arena par khulta hai (trophy road par dikhta hai).
- **Upgrade:** cards + coins. Max level 5.
- Har upgrade par:
  - **HP, damage aur explosion** badhte hain.
  - **Har hero ki apni khaasiyat** badhti hai:
    - Extra blast (Iron Ball, Scrap Raider…)
    - Wood par zyada damage (Goblin Bomber, Pyro Drake…)
    - Steel/stone par zyada damage (Frost Golem, Drill Miner…)
    - Heroes par zyada damage (Wizard, Plasma Gunner…)
    - Archer: Lvl 3 par 4 teer, Lvl 5 par 5
    - Sonic Striker: tez shot
  - Battle mein hero ke upar **sone ke star** (Lvl 2 = 1 star … Lvl 5 = 4 star).
- **Special powers** (5 heroes), level ke saath strong hoti hain:
  - Chrome Prophet — Mirror Flash (dushman blind, agla shot bhatakta hai)
  - Dune Stalker — Sandstorm Cloak (dushman ka agla shot miss ho sakta hai)
  - Water Keeper — Healing Spray (apni crew ko HP)
  - Magnet Scavenger — Magnet Pull (steel/stone par bahut damage)
  - War-Drum Bruiser — Thunder Beat (sab dushman heroes ko halka damage + apna agla shot strong)
- **Team set karna:** Units page par hero ko slot / tank ke box mein rakho. Tank mein jitne box, utne hero.

---

## 7. Castle / War rig banana (Builder)

### Castle (Castle level)
Poori detail (castle aur uske heroes): [CASTLE_BUILD.md](CASTLE_BUILD.md)

- Poora castle **24 block** ka hai. Floor 1 se 6: **5, 5, 5, 5, 3, 1**. 24 block lagne par castle bilkul apni picture jaisa dikhta hai.
- Castle ke **7 level** hain. Level 1 mein 6 block, phir har level par 3 aur: **6 → 9 → 12 → 15 → 18 → 21 → 24**. Ye Arena **1, 3, 6, 10, 14, 19, 25** par khulte hain. Har level ka shape tay hai (Level 1: 3+2+1, Level 2: 3+3+3 ...) aur har floor boat ke beech mein rehta hai.
- Agle castle level ke block lagane se pehle **purane levels ke block upgrade** karne hote hain: Level 2-3 ke liye Iron, Level 4 ke liye Steel, Level 5 ke liye Brick, Level 6-7 ke liye Stone (naye wale thode kam). Poori table: [CASTLE_BUILD.md](CASTLE_BUILD.md)
- Boat castle ke base jitni hoti hai: 3 ya 4 block ke base par chhoti, 5 par badi.
- Naya block 6 wood ka, hamesha Wood level ka. "+" sirf un jagah par aata hai jo abhi ke level ke shape mein hain.
- Har block alag upgrade hota hai: **Wood → Iron → Steel → Brick → Stone** (15 / 30 / 55 / 90 coins).
- Har block mein 1 hero baithta hai (24 block = 24 jagah). Block lagte hi jagah khul jaati hai.
- Banne mein time lagta hai (builder hathoda chalata dikhta hai). **Gems se turant** poora kar sakte ho.

### War rig (Mad Max level)
- Boxes lagao: pehle neeche ki line, phir upar.
- Naya box: coins + wood (har box ke saath mehenga).
- Upgrade: **wood → steel → green**.
- Build time: naya box 4s se 60s tak, steel 20s, green 45s. Gems se turant (bache seconds ÷ 2).
- Jo box ban raha hai, uske upar naya box nahi lag sakta.

---

## 8. Trophy Road

- Jis level mein ho, usi ke arena aur rewards dikhte hain.
- Har arena mein 3 reward: coins, wood, gems, cards, chest, power.
- Trophies poori hote hi reward **claim** karo (home par badge number dikhta hai).
- Kuch arena par naye hero khulte hain.

---

## 9. Daily reward

Har 24 ghante: **+150 coins, +75 wood, +2 gems**.

### Shield aur bomb (battle powers)

- Naye player ko **shuru mein ek baar** 1 shield aur 1 bomb free milta hai. Har battle mein free nahi milta.
- Ye stock save rehta hai. Battle mein jitne bache hain utne use kar sakte ho (button ke kone par number).
- Khatam ho jaayein toh GEM SHOP se ya battle mein button dabakar gems se kharido.

### Gems (💎) kahan lagte hain

Saare daam ek jagah: `src/features/economy/gemShop.ts`.

| Kahan | Kya milta hai | Daam |
|---|---|---|
| Builder (castle floor / tank box) | Build turant poora | bache seconds ÷ 2 |
| Home: coins / wood / gem counter tap → **GEM SHOP** | 200 / 550 / 1200 coins | 10 / 25 / 50 💎 |
| GEM SHOP | 120 / 330 / 720 wood | 10 / 25 / 50 💎 |
| GEM SHOP: shield / bomb | 1 ya 3 power | 6 / 15 💎 |
| Battle: shield ya bomb khatam hone par (button par 💎6) | 1 power | 6 💎 |
| Units → Upgrade popup | Upgrade ke kam pade hero cards | 2 💎 per card |

---

## 10. Settings → dev buttons (sirf test ke liye)

| Button | Kya karta hai |
|---|---|
| +coins / +wood / +gems | Paisa jodta hai |
| +10 Cards | Har hero ko 10 card |
| Unlock 6 Heroes | Saare heroes de deta hai |
| **Mad Max 🛻** | Castle trophies 800, Mad Max khul jaata hai, Choose Level khulta hai |
| +500 🏆 | Abhi wale level mein +500 trophies |
| Reset Lv.1 | Sab kuch shuru se (dono levels 0) |

Trophy Road ke debug mein bhi +150 / +500 / +1000 / −200 hai (abhi wale level par).

---

## 11. Code kahan hai (developer ke liye)

| Cheez | File |
|---|---|
| Poora app flow, state, save | `App.tsx` |
| Do level, arena, rewards | `src/features/arenas/arenaRules.ts`, `arenasConfig.json` |
| Choose Level screen | `src/components/LevelSelectScreen.tsx` |
| Home | `src/components/MainMenu.tsx` |
| Battle engine (canvas) | `src/game/engineHtml.ts` |
| Battle buttons / HUD | `src/components/BattleHUD.tsx` |
| Opponent banana | `src/matchmaking/botCastleGenerator.ts`, `matchmakingConfig.ts` |
| Heroes, upgrade | `src/features/units/unitsRules.ts`, `heroPerks.ts`, `UnitsScreen.tsx` |
| Castle / tank builder | `src/components/CastleBuilder.tsx`, `src/features/castle/*` |
| Trophy road | `src/components/TrophyRoadScreen.tsx`, `src/features/arenas/trophyRoadHtml.ts` |
| Save | `src/utils/storage.ts` |
