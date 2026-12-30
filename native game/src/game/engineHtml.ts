import { EXTRA_CREW_URIS } from './extraCrewSprites';
import { HERO_PART_RIGS } from './heroPartSprites';
import castleGeometry from './castleGeometry.json';
import { battlePlans } from '../features/castle/castlePlan';
import { CASTLE_LEVEL_BLOCKS, startCastle } from '../features/castle/castleRules';
import { CASTLE_LEVEL_URIS } from './castleLevelSprites';
import { EXTRA_RIG_URIS, RIG_GEOM } from './extraRigSprites';
import { RIG_GEAR_URIS } from './rigGearSprites';
import { RIG_PARAPET_URIS } from './rigParapetSprites';
import { RIG_GEAR, RIG_HULL_EXTRA } from '../features/castle/rigGear';
import { RIG_CAP_GEOM, RIG_CAP_URIS, RIG_WING_GEOM } from './rigCapSprites';
import { RIG_BIG_TOWERS, RIG_CAP_ROOF_H } from '../features/castle/rigCaps';
import { RIG_KIND_LAYOUT, RIG_LEVELS, RIG_TOWER_BY_COL } from '../features/castle/warRigsConfig';
import { MADMAX_HELD_URIS, MADMAX_SHOOT_URIS } from './madmaxWeaponSprites';
import { CASTLE_SHOOT_URIS } from './castleShootSprites';
import { METEOR_CRATE_URI } from './powerCrateSprite';
import { BATTLE_FONT_URI } from './battleFont';
import { BATTLE_FX } from './battleFx';
import { HERO_PERK_KIND } from '../features/units/heroPerks';
import { HERO_BURST, HERO_MULTI_N, HERO_SKY_N, HERO_STICKY, HERO_THROW, THROW_EXTRA, THROW_RULES } from '../features/units/throwTypes';

export const ENGINE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>IRONFORT</title>
  <style>
    @font-face { font-family: 'BattleFont'; src: url(${BATTLE_FONT_URI}) format('truetype'); }
    * { margin: 0; padding: 0; box-sizing: border-box; user-select: none; -webkit-user-select: none; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #0f172a; touch-action: none; }
    canvas { display: block; width: 100%; height: 100%; }
  </style>
</head>
<body>
  <canvas id="game"></canvas>
  <script>
    (function () {
      function postToRN(payload) {
        const msg = JSON.stringify(payload);
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(msg);
        } else if (window.parent && window.parent !== window) {
          window.parent.postMessage(msg, '*');
        }
      }

      const canvas = document.getElementById('game');
      // 'let' so a whole castle can be drawn into an offscreen layer and then
      // filtered once (see drawFilteredLayer), instead of filtering every shape.
      let ctx = canvas.getContext('2d');
      // the game's own letters, like the rest of the app (loaded now: a canvas does not wait for a font)
      const FONT = 'BattleFont, system-ui, sans-serif';
      if (document.fonts && document.fonts.load) document.fonts.load('20px BattleFont').catch(() => {});

      // Sound playback lives in the native layer (bundled WAV assets), so UI
      // clicks and battle events share one mixed sound set. The engine only
      // reports events; 'silent: true' means this hit makes no sound.

      function sfx(name) {
        postToRN({ type: 'SFX', name: name });
      }

      // A sound that belongs a moment after the hit (a floor coming down), played by the game clock.
      let laterSfx = [];
      function sfxLater(name, delay) {
        laterSfx.push({ name, at: nowSec + delay });
      }
      function runLaterSfx() {
        for (let i = laterSfx.length - 1; i >= 0; i--) {
          if (nowSec < laterSfx[i].at) continue;
          sfx(laterSfx[i].name);
          laterSfx.splice(i, 1);
        }
      }
      // Asks the native layer to load sounds that are about to be needed, so they start on time.
      let lastPrep = '';
      function sfxPrepare(names) {
        const key = names.join();
        if (key === lastPrep) return;
        lastPrep = key;
        postToRN({ type: 'SFX_PREPARE', names });
      }

      // Every hero sounds like the weapon in their hands: [while aiming, when it hits].
      // The throw itself is 'shot_' + the hero's id.
      const HERO_SOUND = {
        iron_ball: ['heavy', 'iron'], goblin_bomber: ['fuse', 'explosion'], archer: ['bow', 'arrow'],
        wizard: ['magic', 'magic'], frost_golem: ['frost', 'frost'], pyro_drake: ['fire', 'fire'],
        scrap_raider: ['heavy', 'tool'], frost_wastelander: ['fire', 'harpoon'], crystal_breaker: ['gun', 'crystal'],
        lava_forged: ['gun', 'bullet'], wasteland_chief: ['chain', 'harpoon'], ice_pickaxer: ['frost', 'blade'],
        arctic_harpooner: ['gun', 'harpoon'], frost_brawler: ['chain', 'chain'], steam_juggernaut: ['steam', 'hammer'],
        drill_miner: ['drill', 'drill'], crystal_miner: ['blade', 'crystal'], sonic_striker: ['sonic', 'sonic'],
        iron_bastion: ['blade', 'blade'], plasma_gunner: ['drill', 'energy'], amethyst_mage: ['magic', 'magic'],
        scrap_cleaver: ['blade', 'blade'], chain_hooker: ['chain', 'chain'], magma_blaster: ['fire', 'molten'],
        forge_hammer: ['heavy', 'hammer'], molten_caster: ['fire', 'molten'], crome_prophet: ['mirror', 'crystal'],
        dune_stalker: ['sand', 'sand'], water_keeper: ['water', 'water'], magnet_scavenger: ['magnet', 'magnet'],
        wardrum_bruiser: ['drum', 'drum'],
        venomfin_reaver: ['water', 'molten'], kraken_corsair: ['fuse', 'water'], lurefin_siren: ['water', 'water'],
        cactus_gunslinger: ['gun', 'explosion'], harpy_warrior: ['bow', 'arrow'], lava_golem: ['heavy', 'fire'], mantis_blade: ['blade', 'blade'], mummy_pharaoh: ['blade', 'blade'], pumpkin_scarecrow: ['fuse', 'explosion'], scorpion_queen: ['blade', 'blade'], sea_queen: ['water', 'water'], sea_witch: ['magic', 'magic'], serpent_harpy: ['magic', 'crystal'], snail_warrior: ['magic', 'fire'],
      };
      const heroSound = (id) => (HERO_SOUND[id] ? id : 'iron_ball');
      const aimSound = (id) => 'aim_' + HERO_SOUND[heroSound(id)][0];
      const shotSound = (id) => 'shot_' + heroSound(id);
      const hitSound = (id) => 'hit_' + HERO_SOUND[heroSound(id)][1];
      const prepareHero = (id) => sfxPrepare([aimSound(id), shotSound(id), hitSound(id)]);
      const SPRITE_HOLDS_WEAPON = { crome_prophet: true, dune_stalker: true, water_keeper: true, magnet_scavenger: true, wardrum_bruiser: true };
      // What a wall is made of, for its sounds: 'wall_' the shot touches it, 'crumble_' part of it falls
      // out, 'crack_' it breaks. (A tank's box goes by its own level: its material is only a rough tier.)
      const WALL_KIND = { wood: 'wood', ironwood: 'wood', iron: 'wood', roof: 'wood', steel: 'metal', brickwood: 'stone', brick: 'stone', marble: 'stone', stone: 'stone', reinforced: 'metal' };
      const wallKind = (b) => WALL_KIND[b.rigMat || b.material] || 'stone';
      const wallSound = (b) => 'wall_' + wallKind(b);
      let crackAt = -9, crumbleAt = -9; // when the last ones were heard (s)
      let crackAlt = false; // the two cracks of a kind take turns
      function sfxCrack(b) {
        sfx('crack_' + wallKind(b) + (crackAlt ? '_2' : ''));
        crackAlt = !crackAlt;
        crackAt = nowSec;
      }
      // The wall sounds a shot at this side is about to need (its two commonest kinds of wall).
      function wallSoundsOf(team) {
        const n = {};
        for (const b of blocks) if (b.alive && b.owner === team) n[wallKind(b)] = (n[wallKind(b)] || 0) + 1;
        return Object.keys(n).sort((p, q) => n[q] - n[p]).slice(0, 2)
          .flatMap((k) => ['wall_' + k, 'crumble_' + k, 'crack_' + k + (crackAlt ? '_2' : '')]);
      }
      const QUIET_ON_GROUND = ['arrow', 'blade', 'tool', 'harpoon', 'chain', 'bullet'];
      function impactSound(ammoId, castleHit) {
        // Light weapons landing in the dirt just thud.
        if (!castleHit && QUIET_ON_GROUND.includes(HERO_SOUND[heroSound(ammoId)][1])) return 'hit_ground';
        return hitSound(ammoId);
      }

      // Global clock (seconds). Shared so impact / collapse code can timestamp events safely.
      let nowSec = 0;

      // Offscreen composite canvases for clean source-atop jagged destruction
      // The pictures a castle / tank is put together on are drawn about twice as big on a phone as
      // they are in the world, so they are made with hiK real pixels per world pixel (made 1:1 they
      // looked blurred). Everything still measures and draws in world pixels: width / height give the
      // world size, the context is scaled, and drawImage (below) knows these pictures.
      let hiK = 2;
      const hiCanvases = [];
      const rawCanvasW = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
      const rawCanvasH = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'height');
      function sizeHiCanvas(c) {
        c.hiK = hiK;
        rawCanvasW.set.call(c, c.hiW * hiK);
        rawCanvasH.set.call(c, c.hiH * hiK);
        c.getContext('2d').setTransform(1, 0, 0, 1, 0, 0);
      }
      function hiCanvas(w, h) {
        const c = document.createElement('canvas');
        c.hiW = w;
        c.hiH = h;
        Object.defineProperty(c, 'width', { get: () => c.hiW });
        Object.defineProperty(c, 'height', { get: () => c.hiH });
        const g = c.getContext('2d');
        const rawSet = g.setTransform;
        g.setTransform = (a, b, cc, d, e, f) => rawSet.call(g, a * c.hiK, b * c.hiK, cc * c.hiK, d * c.hiK, e * c.hiK, f * c.hiK);
        sizeHiCanvas(c);
        hiCanvases.push(c);
        return c;
      }
      // (wipes them: call it before a match is set up)
      function setHiK(k) {
        if (hiK === k) return;
        hiK = k;
        for (const c of hiCanvases) sizeHiCanvas(c);
      }
      const rawDrawImage = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function (im, a, b, c, d, e, f, g, h) {
        const k = im.hiK;
        if (e === undefined) {
          if (c !== undefined) rawDrawImage.call(this, im, a, b, c, d);
          else if (k) rawDrawImage.call(this, im, a, b, im.hiW, im.hiH);
          else rawDrawImage.call(this, im, a, b);
        } else if (k) rawDrawImage.call(this, im, a * k, b * k, c * k, d * k, e, f, g, h);
        else rawDrawImage.call(this, im, a, b, c, d, e, f, g, h);
      };
      const playerComp = hiCanvas(640, 660);
      const playerCompCtx = playerComp.getContext('2d');
      const playerHoleMask = hiCanvas(640, 660);
      const playerHoleCtx = playerHoleMask.getContext('2d');
      const playerDecalLayer = document.createElement('canvas');
      playerDecalLayer.width = 640; playerDecalLayer.height = 660;
      const playerDecalCtx = playerDecalLayer.getContext('2d');

      const enemyComp = hiCanvas(640, 660);
      const enemyCompCtx = enemyComp.getContext('2d');
      const enemyHoleMask = hiCanvas(640, 660);
      const enemyHoleCtx = enemyHoleMask.getContext('2d');
      const enemyDecalLayer = document.createElement('canvas');
      enemyDecalLayer.width = 640; enemyDecalLayer.height = 660;
      const enemyDecalCtx = enemyDecalLayer.getContext('2d');

      const FLOOD_W = 160;
      const FLOOD_H = 165;
      const floodCanvas = document.createElement('canvas');
      floodCanvas.width = FLOOD_W; floodCanvas.height = FLOOD_H;
      const floodCtx = floodCanvas.getContext('2d', { willReadFrequently: true });
      const floodVisited = new Uint8Array(FLOOD_W * FLOOD_H);
      const floodQueue = new Int32Array(FLOOD_W * FLOOD_H);
      // CPU copy of each hole mask at 1/4 scale. Hit checks read this instead of reading
      // the canvas back from the GPU, which stalled the frame on every hit.
      const holeGrid = { player: new Uint8Array(FLOOD_W * FLOOD_H), enemy: new Uint8Array(FLOOD_W * FLOOD_H) };
      const castleOutline = { player: new Uint8Array(FLOOD_W * FLOOD_H), enemy: new Uint8Array(FLOOD_W * FLOOD_H) };
      function markHoleGrid(team, pts) {
        const g = holeGrid[team];
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        const q = pts.map((p) => { const x = p.x * 0.25, y = p.y * 0.25; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; return [x, y]; });
        const ax = Math.max(0, Math.floor(x0)), bx = Math.min(FLOOD_W - 1, Math.ceil(x1));
        const ay = Math.max(0, Math.floor(y0)), by = Math.min(FLOOD_H - 1, Math.ceil(y1));
        for (let y = ay; y <= by; y++) {
          const py = y + 0.5;
          for (let x = ax; x <= bx; x++) {
            const px = x + 0.5;
            let inside = false;
            for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
              const yi = q[i][1], yj = q[j][1];
              if ((yi > py) !== (yj > py) && px < ((q[j][0] - q[i][0]) * (py - yi)) / (yj - yi) + q[i][0]) inside = !inside;
            }
            if (inside) g[y * FLOOD_W + x] = 1;
          }
        }
      }

      let playerDamageVersion = 0;
      let enemyDamageVersion = 0;

      // Heroes whose wings / tail move on their own: the body without them, and each part
      // (drawn behind, turned about its pivot). See heroPartSprites.ts.
      const HERO_PART_DATA = ${JSON.stringify(HERO_PART_RIGS)};
      const heroPartImgs = {};
      for (const k in HERO_PART_DATA) {
        const mk = (src) => { const im = new Image(); im.src = src; return im; };
        heroPartImgs[k] = { body: mk(HERO_PART_DATA[k].body), parts: HERO_PART_DATA[k].parts.map((p) => ({ ...p, img: mk(p.src) })) };
      }
      // How far a part is turned now (rad): insect wings beat in a blur, bird wings flap,
      // a scorpion's tail sways and now and then twitches.
      function heroPartAngle(kind, side, phase) {
        const t = nowSec + phase;
        if (kind === 'flutter') return side * (0.03 + 0.2 * Math.sin(t * Math.PI * 2 * 11));
        if (kind === 'flap') return side * (0.06 + 0.22 * Math.sin(t * Math.PI * 2 * 1.7));
        return 0.08 * Math.sin(t * 2.4) + 0.05 * Math.pow(Math.sin(t * 1.3), 15);
      }
      const EXTRA_CREW_DATA = ${JSON.stringify(EXTRA_CREW_URIS)};
      const extraCrewImgs = {};
      for (const k in EXTRA_CREW_DATA) {
        const im = new Image();
        im.src = EXTRA_CREW_DATA[k];
        extraCrewImgs[k] = im;
      }
      const MADMAX_HELD_DATA = ${JSON.stringify(MADMAX_HELD_URIS)};
      const MADMAX_SHOOT_DATA = ${JSON.stringify({ ...MADMAX_SHOOT_URIS, ...CASTLE_SHOOT_URIS })};
      // Castle heroes' thrown objects: fly = width in flight, ax = part of the width left of
      // the hit point (trails sit behind it), hand = width in the hand / hero height,
      // spin = tumbles instead of pointing along its path.
      const SHOOT_FIT = {
        iron_ball: { fly: 48, ax: 0.66, hand: 0.5 },
        goblin_bomber: { fly: 40, ax: 0.5, hand: 0.42, spin: true },
        archer: { fly: 54, ax: 0.6, hand: 0.75 },
        wizard: { fly: 56, ax: 0.68, hand: 0.55 },
        frost_golem: { fly: 48, ax: 0.6, hand: 0.5 },
        pyro_drake: { fly: 58, ax: 0.7, hand: 0.55 },
        // a ball of acid spat out of the shark's jaws; the kraken's barnacle mine flies fuse first
        venomfin_reaver: { fly: 48, ax: 0.5, hand: 0.42, spin: true },
        kraken_corsair: { fly: 66, ax: 0.67, hand: 0.46 },
        // the siren's water bubble (a fish caught inside): floats upright, wobbling, and bursts on the castle
        lurefin_siren: { fly: 58, ax: 0.5, hand: 0.5, float: true },
        // new arena heroes: the art is turned to fly nose first (its trail behind it)
        cactus_gunslinger: { fly: 50, ax: 0.72, hand: 0.5 }, // (4 spikes a throw: each smaller)
        harpy_warrior: { fly: 84, ax: 0.8, hand: 0.8 },
        lava_golem: { fly: 74, ax: 0.7, hand: 0.6 },
        mantis_blade: { fly: 76, ax: 0.7, hand: 0.65 },
        mummy_pharaoh: { fly: 70, ax: 0.75, hand: 0.6 },
        pumpkin_scarecrow: { fly: 66, ax: 0.7, hand: 0.55 },
        scorpion_queen: { fly: 70, ax: 0.8, hand: 0.6 },
        sea_queen: { fly: 30, ax: 0.68, hand: 0.5 }, // (little pearls, 8 a throw)
        sea_witch: { fly: 46, ax: 0.5, hand: 0.5, float: true },
        serpent_harpy: { fly: 74, ax: 0.78, hand: 0.6 },
        snail_warrior: { fly: 48, ax: 0.5, hand: 0.42, spin: true },
        // Mad Max heroes. spin: tumbles end over end (tools, bombs, rocks); otherwise it flies
        // nose first (arrows, harpoons, rockets, comets). rot: the art's own tilt, undone.
        scrap_raider: { fly: 52, ax: 0.5, hand: 0.46, spin: true },
        forge_hammer: { fly: 54, ax: 0.5, hand: 0.5, spin: true },
        // an anchor hook: flies flukes first (the art leans up-right, undone by rot), chain behind
        frost_brawler: { fly: 64, ax: 0.42, hand: 0.56, rot: 0.42 },
        // a chain hook: flies hook first (the art leans up-right, undone by rot), chain behind
        chain_hooker: { fly: 62, ax: 0.75, hand: 0.52, rot: 0.3 },
        crome_prophet: { fly: 50, ax: 0.5, hand: 0.44, spin: true },
        ice_pickaxer: { fly: 54, ax: 0.5, hand: 0.5, spin: true },
        iron_bastion: { fly: 54, ax: 0.5, hand: 0.5, spin: true },
        scrap_cleaver: { fly: 52, ax: 0.5, hand: 0.46, spin: true },
        magnet_scavenger: { fly: 50, ax: 0.5, hand: 0.44, spin: true },
        molten_caster: { fly: 50, ax: 0.5, hand: 0.44, spin: true },
        wardrum_bruiser: { fly: 50, ax: 0.5, hand: 0.46, spin: true },
        water_keeper: { fly: 50, ax: 0.5, hand: 0.44, spin: true },
        dune_stalker: { fly: 52, ax: 0.5, hand: 0.46, spin: true },
        plasma_gunner: { fly: 46, ax: 0.5, hand: 0.4, spin: true },
        crystal_miner: { fly: 54, ax: 0.5, hand: 0.46, spin: true },
        arctic_harpooner: { fly: 70, ax: 0.6, hand: 0.62 },
        sonic_striker: { fly: 72, ax: 0.6, hand: 0.64 },
        wasteland_chief: { fly: 72, ax: 0.6, hand: 0.64 },
        crystal_breaker: { fly: 56, ax: 0.6, hand: 0.48 },
        drill_miner: { fly: 54, ax: 0.6, hand: 0.46 },
        frost_wastelander: { fly: 60, ax: 0.6, hand: 0.5, rot: 0.6 },
        steam_juggernaut: { fly: 56, ax: 0.6, hand: 0.46 },
        lava_forged: { fly: 50, ax: 0.6, hand: 0.42 },
        magma_blaster: { fly: 60, ax: 0.7, hand: 0.5 },
        amethyst_mage: { fly: 64, ax: 0.7, hand: 0.6 },
      };
      // Heroes whose object is heavy and can't be thrown far: a shorter aim guide (share of the
      // normal one). Their shot is slower too (speedMultiplier in ammoConfig.json).
      const AIM_REACH = { scrap_raider: 0.55 };
      const madmaxHeldImgs = {};
      for (const k in MADMAX_HELD_DATA) {
        const im = new Image();
        im.src = MADMAX_HELD_DATA[k];
        madmaxHeldImgs[k] = im;
      }
      const madmaxShootImgs = {};
      for (const k in MADMAX_SHOOT_DATA) {
        const im = new Image();
        im.src = MADMAX_SHOOT_DATA[k];
        madmaxShootImgs[k] = im;
      }
      // The five castle levels: one sheet with the 24 blocks, and the ship under them, each.
      // Made by scripts/build_castle_levels.py. An enemy's flags and domes are red, yours purple.
      const CASTLE_LEVEL_DATA = ${JSON.stringify(CASTLE_LEVEL_URIS)};
      const castleLevelImgs = {};
      let castleArtReady = false; // all pictures in (or given up on)
      let castleArtPending = Object.keys(CASTLE_LEVEL_DATA).length * 2;
      const enemyCastleSheets = {};
      for (const k in CASTLE_LEVEL_DATA) {
        const mk = (src) => {
          const im = new Image();
          im.onload = im.onerror = () => {
            castleArtReady = --castleArtPending <= 0;
            playerCacheKey = '';
            enemyCacheKey = '';
          };
          im.src = src;
          return im;
        };
        castleLevelImgs[k] = { walls: mk(CASTLE_LEVEL_DATA[k].walls), hull: mk(CASTLE_LEVEL_DATA[k].hull) };
      }
      const picReady = (im) => !!im && im.complete && im.naturalWidth > 0;
      function getCastleSheet(team, material) {
        const key = castleLevelImgs[material] ? material : 'wood';
        const im = castleLevelImgs[key].walls;
        if (!picReady(im)) return null;
        if (team !== 'enemy') return im;
        if (enemyCastleSheets[key]) return enemyCastleSheets[key];
        const c = document.createElement('canvas');
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        const g = c.getContext('2d');
        g.drawImage(im, 0, 0);
        const pic = g.getImageData(0, 0, c.width, c.height);
        const d = pic.data;
        for (let i = 0; i < d.length; i += 4) {
          const R = d[i], G = d[i + 1], B = d[i + 2];
          if (d[i + 3] === 0 || B < G + 22 || R < G + 14) continue; // purple only
          d[i] = Math.min(255, Math.round(Math.max(R, B) * 1.15));
          d[i + 1] = Math.round(G * 0.75);
          d[i + 2] = Math.round(G * 0.9);
        }
        g.putImageData(pic, 0, 0);
        enemyCastleSheets[key] = c;
        return c;
      }
      function getCastleHull(material) {
        const im = (castleLevelImgs[material] || castleLevelImgs.wood).hull;
        return picReady(im) ? im : null;
      }
      // War rig = tank hull carrying a small castle. Rig keys look like 'war_rig:-111-11----1'
      // (one digit per deck cell: the block's level 1..6, '-' = empty); the rig image is
      // assembled here from the part sprites, once per key. Every floor is centred on the hull.
      const EXTRA_RIG_DATA = ${JSON.stringify({ ...EXTRA_RIG_URIS, ...RIG_CAP_URIS, ...RIG_GEAR_URIS, ...RIG_PARAPET_URIS })};
      const RIG_GEAR = ${JSON.stringify(RIG_GEAR)};
      const RIG_HULL_EXTRA = ${JSON.stringify(RIG_HULL_EXTRA)};
      const RIG_CAP_GEOM = ${JSON.stringify(RIG_CAP_GEOM)};
      const RIG_GEOM = ${JSON.stringify(RIG_GEOM)};
      const RIG_WING_GEOM = ${JSON.stringify(RIG_WING_GEOM)};
      const RIG_KIND_LAYOUT = ${JSON.stringify(RIG_KIND_LAYOUT)};
      const RIG_BIG_TOWERS = ${JSON.stringify(RIG_BIG_TOWERS)};
      const RIG_TOWER_BY_COL = ${JSON.stringify(RIG_TOWER_BY_COL)};
      const RIG_CAP_ROOF_H = ${JSON.stringify(RIG_CAP_ROOF_H)};
      const RIG_LEVELS = ${JSON.stringify(RIG_LEVELS)};
      const rigPartImgs = {};
      let rigPartsPending = 0;
      const extraRigImgs = {};
      for (const k in EXTRA_RIG_DATA) {
        const im = new Image();
        rigPartsPending++;
        im.onload = im.onerror = () => {
          rigPartsPending--;
          if (rigPartsPending > 0) return;
          for (const key in extraRigImgs) delete extraRigImgs[key];
          playerCacheKey = '';
          enemyCacheKey = '';
          syncCastlePositions();
        };
        im.src = EXTRA_RIG_DATA[k];
        rigPartImgs[k] = im;
      }
      // Battle scale of the rig art (hull px -> world px). A full 5-column rig is 560 px long;
      // fewer box columns use a shorter hull, so the tank grows as boxes are added.
      const RIG_K = 560 / RIG_GEOM.hullW;
      // Tall rigs (many box rows) shrink as a whole so the full stack fits on screen
      // between the road and the top HUD.
      const RIG_MAX_H = 500; // towers included
      // Rig block level -> block tier (hit effects) and HP.
      const RIG_MAT_TIER = { wood: 'wood', iron: 'wood', steel: 'stone', brickwood: 'stone', brick: 'stone', stone: 'reinforced' };
      const RIG_MAT_HP = { wood: 52, iron: 66, steel: 82, brickwood: 100, brick: 122, stone: 150 };
      function isRigKey(key) {
        return !!key && key.indexOf('war_rig') === 0;
      }
      // Castle towers (built ones, see src/features/castle/warRigsConfig.ts): drawn while any of
      // their seat blocks stands. Returns { col: '<level>_<kind>' }; the sprite is 'cap_' + value.
      function getRigCapKinds(team) {
        const out = {};
        // (the 3rd-floor piece under it counts too: it is the tower's foot)
        const towers = getRigDims(team).towers;
        for (const b of blocks) {
          if (!b.alive || b.owner !== team) continue;
          const t = towers.find((q) => q.col === b.col);
          // a tower stands while one of its pieces does (the belfry: its own 3rd-floor piece)
          if (!t || !(b.rigPart === 'tower' || (t.sunk && b.rigPart === 'box' && b.row === RIG_GEOM.rows - 1))) continue;
          // '<level>_<kind>' + '|base' (only a big tower's base built) or '|top|<top level>'
          out[b.col] = t.mat + '_' + t.kind + (!t.full ? '|base' : t.big ? '|top|' + t.topMat : '');
        }
        return out;
      }
      function parseRigMats(key) {
        const G = RIG_GEOM;
        // One digit per deck cell (col = i % 5, row = i / 5): level 1..6; '-' = empty cell.
        const code = (String(key).split(':')[1] || '111').slice(0, G.cols * G.rows);
        return code.split('').map((c) => RIG_LEVELS[Number(c) - 1] || null);
      }
      function rigRowCols(mats, row) {
        const out = [];
        for (let c = 0; c < RIG_GEOM.cols; c++) if (mats[row * RIG_GEOM.cols + c]) out.push(c);
        return out;
      }
      // Rig key 'war_rig:<digits>': 15 block cells, then left / right wing, then a tower per column
      // (on that column's 3rd-floor block). Seats (one hero each): every block; a wing at col -1 / 5
      // on row 2; a tower at (col, 3), a big tower's upper window at (col, 4).
      const rigDimsCache = {};
      function getRigDims(team) {
        const key = team === 'player' ? playerRig : enemyRig;
        // (asked for hundreds of times a frame with a big crew, and only depends on the key)
        if (rigDimsCache[key]) return rigDimsCache[key];
        const G = RIG_GEOM;
        const mats = parseRigMats(key);
        const code = String(key).split(':')[1] || '';
        const extra = (i) => RIG_LEVELS[Number(code[G.cols * G.rows + i]) - 1] || null;
        const count = mats.filter(Boolean).length;
        // Hull length = the 1st floor's blocks; every floor is centred on it.
        const cols = Math.min(G.cols, Math.max(2, rigRowCols(mats, 0).length));
        const vc = {}, kind = {};
        const seats = [];
        let topRow = 0;
        for (let row = 0; row < G.rows; row++) {
          const rc = rigRowCols(mats, row);
          if (rc.length) topRow = row;
          const kinds = (RIG_KIND_LAYOUT[row] || {})[rc.length] || '';
          rc.forEach((c, i) => {
            vc[c + ',' + row] = (cols - 1) / 2 + i - (rc.length - 1) / 2;
            kind[c + ',' + row] = kinds[i] || 'A';
            seats.push({ col: c, row, mat: mats[row * G.cols + c], part: 'box' });
          });
        }
        // Towers (kind fixed per column) stand on the 3rd floor's blocks: key digit 17 + col =
        // the tower's base (its seat on row 3), 22 + col = a big tower's top (seat on row 4); each
        // has its own level. The middle column is the belfry: the 3rd-floor piece itself (sunk:
        // it stands on the 2nd floor, its block isn't drawn and holds the belfry's hero).
        const top3 = rigRowCols(mats, G.rows - 1);
        const towers = [];
        top3.forEach((c) => {
          // the middle belfry, once its turret is built, is a block with a small turret on it
          const tk = c === 2 && extra(2 + c) ? 'tower' : RIG_TOWER_BY_COL[c];
          if (!tk) return;
          if (c === 2 && tk === 'belfry') {
            const bm = mats[(G.rows - 1) * G.cols + c];
            towers.push({ col: c, kind: tk, mat: bm, topMat: bm, big: false, full: true, sunk: true });
            return;
          }
          const bm = extra(2 + c);
          if (!bm) return;
          const big = RIG_BIG_TOWERS.indexOf(tk) >= 0;
          const tm = big ? extra(7 + c) : null;
          const full = !big || !!tm;
          towers.push({ col: c, kind: tk, mat: bm, topMat: tm || bm, big, full, sunk: false });
          const v = vc[c + ',' + (G.rows - 1)];
          vc[c + ',' + G.rows] = v;
          seats.push({ col: c, row: G.rows, mat: bm, part: 'tower', towerKind: tk, seatPart: 0 });
          if (tm) {
            vc[c + ',' + (G.rows + 1)] = v;
            seats.push({ col: c, row: G.rows + 1, mat: tm, part: 'tower', towerKind: tk, seatPart: 1 });
          }
        });
        // Built side wings hang off the ends of the full 3rd floor; their seat is centred in the wing.
        const wings = [];
        if (top3.length >= G.cols) {
          for (const side of ['l', 'r']) {
            const wm = extra(side === 'l' ? 0 : 1);
            if (!wm) continue;
            const W = RIG_WING_GEOM[side];
            const av = vc[top3[side === 'l' ? 0 : top3.length - 1] + ',' + (G.rows - 1)];
            const bx = G.col0X + av * G.colStep;
            const wx = side === 'l' ? bx - W.w + W.tuck : bx + G.boxW - W.tuck;
            const col = side === 'l' ? -1 : G.cols;
            vc[col + ',' + (G.rows - 1)] = (wx + (W.w - G.boxW) / 2 - G.col0X) / G.colStep;
            wings.push({ side, col, mat: wm, wx });
            seats.push({ col, row: G.rows - 1, mat: wm, part: 'wing', side });
          }
        }
        // Battlement tops: the highest block of each column wears one (not under a tower or the
        // belfry). Fixed for the match: a broken block takes its top with it.
        const parapets = {};
        for (let row = 0; row < G.rows; row++) {
          for (const c of rigRowCols(mats, row)) {
            const v = vc[c + ',' + row];
            // (a block half under the floor above, as in a pyramid, still shows its top beside it)
            const covered = row + 1 < G.rows ? rigRowCols(mats, row + 1).reduce((t, c2) => t + Math.max(0, 1 - Math.abs(vc[c2 + ',' + (row + 1)] - v)), 0) : 0;
            const towered = row === G.rows - 1 && towers.some((q) => q.col === c);
            if (covered < 0.9 && !towered) parapets[c + ',' + row] = 1;
          }
        }
        let lowest = 6;
        for (const m of mats) if (m) lowest = Math.min(lowest, RIG_LEVELS.indexOf(m) + 1);
        const baseMat = RIG_LEVELS[Math.max(0, lowest - 1)];
        // Room above the hull: the top floor's boxes and the towers on them.
        const top = count ? Math.max(0, Math.ceil((topRow + 1) * G.rowStep - G.deckY + RIG_CAP_GEOM.up)) : 0;
        // Heavier levels stand on bigger wheels: the base is taller (added under the hull).
        const hullH = G.hullH + (RIG_HULL_EXTRA[baseMat] || 0);
        const k = RIG_K * Math.min(1, RIG_MAX_H / ((top + hullH) * RIG_K));
        const H = G.hulls[String(cols)];
        const rigW = H.hullW * k;
        const rigH = (top + hullH) * k;
        // Deck line, measured up from the tracks' bottom (world px).
        const deckUp = (hullH - G.deckY) * k;
        const gear = (RIG_GEAR[String(cols)] && RIG_GEAR[String(cols)][baseMat]) || H.gear;
        rigDimsCache[key] = { G, mats, count, minCol: 0, vc, kind, seats, towers, wings, parapets, baseMat, top, k, rigH, deckUp, rigW, cols, hullW: H.hullW, hullH, gear };
        return rigDimsCache[key];
      }
      // Column position of a seat from the hull's first box column (floors are centred).
      function rigVC(team, col, row) {
        const v = getRigDims(team).vc[col + ',' + row];
        return v === undefined ? col : v;
      }
      const isRigBox = (b) => !!b.rigMat && (!b.rigPart || b.rigPart === 'box');
      // Top-left of the tower art on column col / of a wing (rig px, unscaled, hull at y = top).
      // The lone belfry (RIG_SUNK_TOWERS) takes its block's place: it drops one floor and the block under it isn't drawn.
      function rigTowerSunk(team, col) {
        return getRigDims(team).towers.some((q) => q.col === col && q.sunk);
      }
      function rigCapOrigin(team, col) {
        const G = RIG_GEOM;
        const sink = rigTowerSunk(team, col) ? G.rowStep : 0;
        return { x: G.col0X + rigVC(team, col, G.rows - 1) * G.colStep - RIG_CAP_GEOM.padX, y: G.deckY - G.rows * G.rowStep - RIG_CAP_GEOM.up + sink };
      }
      // A block hidden under a sunk tower (it still holds a hero and takes hits).
      const isHiddenRigBox = (b) => b.rigPart === 'box' && b.row === RIG_GEOM.rows - 1 && rigTowerSunk(b.owner, b.col);
      function rigBoxKey(team, mat, col, row) {
        return 'box_' + mat + '_' + (getRigDims(team).kind[col + ',' + row] || (row >= RIG_GEOM.rows ? 'T' : 'A'));
      }
      // A tower / wing seat's look: its slice of the tower or wing art (box-sized, hull px x 2),
      // so a hero there shows through a window cut in it like in a box.
      function getRigSeatArt(team, b) {
        const key = 'seat_' + b.rigPart + '_' + b.rigMat + '_' + (b.towerKind || b.side || '') + '_' + b.col + '_' + b.row + '_' + (team === 'player' ? playerRig : enemyRig);
        if (rigPartImgs[key]) return key;
        const G = RIG_GEOM, S = 2;
        const img = b.rigPart === 'tower' ? rigPartImgs['cap_' + b.rigMat + '_' + b.towerKind] : rigPartImgs['wing_' + b.rigMat + '_' + b.side];
        if (!img || !img.complete || !img.naturalWidth) return null;
        const c = document.createElement('canvas');
        c.width = G.boxW * S;
        c.height = G.boxH * S;
        const g = c.getContext('2d');
        const sx = G.col0X + rigVC(team, b.col, b.row) * G.colStep;
        const sy = G.deckY - b.row * G.rowStep - G.boxH;
        let px, py, pw, ph;
        if (b.rigPart === 'tower') {
          const C = RIG_CAP_GEOM;
          const o = rigCapOrigin(team, b.col);
          px = o.x; py = o.y; pw = C.w; ph = C.h;
        } else {
          const W = RIG_WING_GEOM[b.side];
          const wg = getRigDims(team).wings.find((w) => w.side === b.side);
          px = wg ? wg.wx : sx; py = G.deckY - G.rows * G.rowStep - W.drop; pw = W.w; ph = W.h;
        }
        g.drawImage(img, (px - sx) * S, (py - sy) * S, pw * S, ph * S);
        rigPartImgs[key] = c;
        return key;
      }
      // The block of one cell, looked up instead of searched (a big tank battle has 50 boxes).
      let blockGrid = {};
      let blockGridOf = null;
      let blockGridN = -1;
      function blockAt(team, col, row) {
        if (blockGridOf !== blocks || blockGridN !== blocks.length) {
          blockGridOf = blocks;
          blockGridN = blocks.length;
          blockGrid = {};
          for (const b of blocks) blockGrid[b.owner + b.col + ',' + b.row] = b;
        }
        return blockGrid[team + col + ',' + row];
      }
      // One box of a rig in its own space (x from the middle, y up from the road): top-left corner.
      function rigBoxLocal(team, col, row) {
        const { G, top, k, rigH, rigW } = getRigDims(team);
        const w = G.boxW * k, h = G.boxH * k;
        const x = (G.col0X + rigVC(team, col, row) * G.colStep) * k - rigW / 2;
        return { x: team === 'enemy' ? -x - w : x, y: 6 - rigH + (top + G.deckY - row * G.rowStep - G.boxH) * k, w, h };
      }

      // ---- Small ready-made pictures ----
      // Anything drawn for every hero, every frame, is painted once into a small canvas and then
      // just copied. (Hero art is 735 x 1391: shrinking 25 of them twice a frame choked phones.)
      let sprites = {};
      const SPRITE_RES = 3;
      function sprite(key, w, h, ox, oy, paint, res = SPRITE_RES) {
        if (sprites[key]) return sprites[key];
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.ceil(w * res));
        c.height = Math.max(1, Math.ceil(h * res));
        const g = c.getContext('2d');
        g.scale(res, res);
        g.translate(ox, oy);
        paint(g);
        sprites[key] = { c, w, h, ox, oy };
        return sprites[key];
      }
      const putSprite = (g, sp, x, y, k = 1) => g.drawImage(sp.c, x - sp.ox * k, y - sp.oy * k, sp.w * k, sp.h * k);
      // A hero picture shrunk to about its battle size, in halving steps so it stays clean.
      const heroCache = {};
      const HERO_RIM = 0.03; // rim of light round every hero, as a share of its height
      function heroSprite(crewKey, flip) {
        // Made at least as big as the hero can ever be on this screen (closest zoom, full
        // sharpness), so it is only ever shrunk when drawn, never stretched (stretching blurred it).
        const H = Math.max(200, Math.min(720, Math.ceil((80 * viewScale * 2.6 * Math.min(window.devicePixelRatio || 1, renderRes)) / 20) * 20));
        const key = crewKey + (flip ? '|m' : '') + '@' + H;
        if (heroCache[key]) return heroCache[key];
        const img = extraCrewImgs[crewKey];
        if (!img || !(img.complete && img.naturalWidth > 0)) return null;
        let sw = img.naturalWidth, sh = img.naturalHeight;
        let src = img, sx = 0, sy = 0;
        const aspect = sw / sh;
        while (sh > H * 2) {
          const c = document.createElement('canvas');
          c.width = Math.round(sw / 2);
          c.height = Math.round(sh / 2);
          const g = c.getContext('2d');
          g.imageSmoothingQuality = 'high';
          g.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
          src = c; sx = sy = 0; sw = c.width; sh = c.height;
        }
        const out = document.createElement('canvas');
        out.width = Math.max(1, Math.round(H * aspect));
        out.height = H;
        // The hero, set in a little so a rim of light fits round it: a thin warm-white edge that
        // lifts it off the dark rooms and bricks, so it reads at a glance.
        const pad = Math.max(2, Math.round(H * HERO_RIM));
        const body = document.createElement('canvas');
        body.width = out.width;
        body.height = H;
        const bg = body.getContext('2d');
        bg.imageSmoothingQuality = 'high';
        if (flip) { bg.translate(out.width, 0); bg.scale(-1, 1); }
        bg.drawImage(src, sx, sy, sw, sh, pad, pad, out.width - pad * 2, H - pad * 2);
        const g = out.getContext('2d');
        const rim = Math.max(1.5, pad * 0.62);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          g.drawImage(body, Math.cos(a) * rim, Math.sin(a) * rim);
        }
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = 'rgba(255,246,222,0.9)';
        g.fillRect(0, 0, out.width, H);
        g.globalCompositeOperation = 'source-over';
        g.drawImage(body, 0, 0);
        heroCache[key] = { c: out, aspect };
        return heroCache[key];
      }
      // Pictures a battle will need are made one per frame while the tanks roll in, so none of
      // them has to be made in the middle of a hit.
      let warmList = [];
      function queueWarmup() {
        warmList = [];
        for (const u of crewUnits) {
          warmList.push(() => heroSprite('crew_' + u.ammo, false));
          if (u.owner === 'enemy' && isTeamWarRig('enemy')) warmList.push(() => heroSprite('crew_' + u.ammo, true));
        }
        for (const b of blocks) {
          if (!b.rigMat) continue;
          warmList.push(() => boxShards(b, 6));
          warmList.push(() => boxShards(b, 4));
        }
      }
      function warmOne() {
        const job = warmList.pop();
        if (job) job();
      }
      const GLOW = { plain: 'rgba(214, 236, 248, ', picked: 'rgba(255, 226, 138, ' };
      const heroGlow = (picked) => sprite(picked ? 'glowP' : 'glow', 64, 64, 32, 32, (g) => {
        const gr = g.createRadialGradient(0, 0, 1, 0, 0, 32);
        const c = picked ? GLOW.picked : GLOW.plain;
        gr.addColorStop(0, c + (picked ? '0.75)' : '0.5)'));
        gr.addColorStop(1, c + '0)');
        g.fillStyle = gr;
        g.fillRect(-32, -32, 64, 64);
      }, 2);
      const powerLabel = (text, color) => sprite('pw' + color + text, 52, 14, 26, 10, (g) => {
        g.font = '900 8.5px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillStyle = color;
        g.fillText(text, 0, 0);
      }, 4);
      const starRow = (n) => sprite('st' + n, n * 9 + 6, 14, (n * 9 + 6) / 2, 7, (g) => {
        for (let i = 0; i < n; i++) {
          const cx = (i - (n - 1) / 2) * 9;
          g.beginPath();
          for (let k = 0; k < 10; k++) {
            const q = k % 2 ? 2.2 : 5;
            const a = -Math.PI / 2 + (k * Math.PI) / 5;
            if (k) g.lineTo(cx + Math.cos(a) * q, Math.sin(a) * q); else g.moveTo(cx + Math.cos(a) * q, Math.sin(a) * q);
          }
          g.closePath();
          g.fillStyle = '#facc15';
          g.fill();
          g.lineWidth = 1.2;
          g.strokeStyle = '#78350f';
          g.stroke();
        }
      }, 4);
      // World y of the deck: hits below it land on the tank's armoured base and do no damage.
      function getRigDeckWorldY(team, atX) {
        const cx = team === 'player' ? playerX : enemyX;
        // The rig tilts with the ground, so the deck line does too.
        const pose = getRestPose(cx, team);
        const tilt = atX === undefined ? 0 : (atX - cx) * Math.tan(pose.slope);
        return pose.y + 6 - getRigDims(team).deckUp + tilt;
      }
      // Tank running gear, drawn every frame under the hull body: the track shoes travel
      // round the belt and the wheels spin as the rig drives. 'roll' is the team's wheelSpin.
      function drawRigRunningGear(team, moveBob, roll) {
        const { k, rigW, cols, hullW, hullH, baseMat, gear: gr } = getRigDims(team);
        const gearImg = rigPartImgs['bay_' + cols + '_' + baseMat];
        if (!gr || !gearImg) return false;
        // wheelSpin advances 8/s at full speed while the rig moves ~155 px/s: distance driven.
        const travel = ((team === 'enemy' ? -roll : roll) * (155 / 8)) / k;
        ctx.save();
        if (team === 'enemy') ctx.scale(-1, 1);
        ctx.translate(-rigW / 2, 6 - moveBob - hullH * k);
        ctx.scale(k, k);
        ctx.drawImage(gearImg, 0, 0, hullW, hullH);

        // Track shoes round the loop. The belt looks the same again after one shoe's travel, so
        // that step is kept as a few ready pictures (it was ~140 outlined shapes every frame).
        const L = gr.rcx - gr.lcx;
        const C = Math.PI * gr.rr;
        const total = 2 * L + 2 * C;
        const n = Math.round(total / gr.link);
        const step = total / n;
        const PH = 10;
        const ph = Math.floor((((travel % step) + step) % step) / step * PH) % PH;
        const pad = gr.shoeH + 3;
        const shoe = gr.shoe || ['#3e3e42', '#0e0e10'];
        const belt = sprite('belt' + cols + '_' + baseMat + '|' + ph, L + 2 * (gr.rr + pad), 2 * (gr.rr + pad), pad + gr.rr - gr.lcx, pad + gr.rr - gr.cy, (g) => {
          const off = (ph / PH) * step;
          g.lineWidth = 1.1;
          for (let i = 0; i < n; i++) {
            const sPos = (i * step + off) % total;
            let x;
            let y;
            let a;
            if (sPos < L) { x = gr.lcx + sPos; y = gr.cy - gr.rr; a = 0; }
            else if (sPos < L + C) { const t = -Math.PI / 2 + (sPos - L) / gr.rr; x = gr.rcx + gr.rr * Math.cos(t); y = gr.cy + gr.rr * Math.sin(t); a = t + Math.PI / 2; }
            else if (sPos < 2 * L + C) { x = gr.rcx - (sPos - L - C); y = gr.cy + gr.rr; a = Math.PI; }
            else { const t = Math.PI / 2 + (sPos - 2 * L - C) / gr.rr; x = gr.lcx + gr.rr * Math.cos(t); y = gr.cy + gr.rr * Math.sin(t); a = t + Math.PI / 2; }
            g.save();
            g.translate(x, y);
            if (a) g.rotate(a);
            g.fillStyle = shoe[0];
            g.strokeStyle = shoe[1];
            roundRectPath(g, -gr.shoeW / 2, -gr.shoeH / 2, gr.shoeW, gr.shoeH, 1.4);
            g.fill();
            g.stroke();
            if (gr.shoe) {
              // raised tread bar on the outside and a lit inner edge: a heavy metal link
              const hw = gr.shoeW / 2, hh = gr.shoeH / 2;
              g.fillStyle = shoe[1];
              g.beginPath();
              g.moveTo(-hw * 0.32, -hh * 1.35); g.lineTo(hw * 0.32, -hh * 1.35); g.lineTo(hw * 0.4, -hh * 0.2); g.lineTo(-hw * 0.4, -hh * 0.2);
              g.closePath();
              g.fill();
              g.strokeStyle = 'rgba(255,255,255,0.18)';
              g.beginPath(); g.moveTo(-hw * 0.8, hh * 0.55); g.lineTo(hw * 0.8, hh * 0.55); g.stroke();
            }
            g.restore();
          }
        }, 1.6);
        putSprite(ctx, belt, 0, 0);

        // Wheels roll without slipping on the belt
        const spin = (img, cx, cy, ang) => {
          if (!img) return;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(ang);
          ctx.drawImage(img, -img.width / 2, -img.height / 2);
          ctx.restore();
        };
        const wAng = travel / gr.wheelR;
        const lvImg = (name) => rigPartImgs[name + '_' + baseMat];
        for (const [wx, wy] of gr.wheels) spin(lvImg('wheel'), wx, wy, wAng);
        spin(lvImg('sprocket'), gr.sprocket[0], gr.sprocket[1], travel / gr.rr);
        spin(lvImg('idler'), gr.idler[0], gr.idler[1], travel / gr.rr);
        ctx.restore();
        return true;
      }

      // Hero seen through a small window in its box: the box art is drawn again over the hero
      // with only that window cut out, so the box still reads as a whole box.
      const rigFrameCache = {};
      const RIG_FRAME_BASE = 0.11; // ledge left where a box broke, as a share of box height
      let rigBoxLayer = null;
      // Empty frame left where a box was blown off: dim back wall, two side rails and a base
      // plank to stand on (drawn in rig-art space on the team's comp).
      // Dark inner wall of a war rig box (seen on your own turn, through torn holes, and where a box broke)
      let rigBrickTile = null;
      let rigBrickPat = null;
      function getRigBrickPattern(g) {
        if (rigBrickPat) return rigBrickPat;
        if (!rigBrickTile) {
          const c = document.createElement('canvas');
          c.width = 132; c.height = 66; // (3 px per world px, see setTransform below)
          const p = c.getContext('2d');
          p.scale(3, 3);
          p.fillStyle = '#0d0d10';
          p.fillRect(0, 0, 44, 22);
          const shades = ['#26252b', '#211f25', '#1c1b20', '#2a282e'];
          for (let r = 0; r < 2; r++) {
            const off = r ? 11 : 0;
            for (let cc = -1; cc < 3; cc++) {
              const x = cc * 22 + off;
              const y = r * 11;
              p.fillStyle = shades[(r * 3 + cc + 4) % 4];
              p.fillRect(x + 1, y + 1, 20, 9);
              p.fillStyle = 'rgba(255,255,255,0.07)';
              p.fillRect(x + 1, y + 1, 20, 1.5);
              p.fillStyle = 'rgba(0,0,0,0.25)';
              p.fillRect(x + 1, y + 8.5, 20, 1.5);
            }
          }
          rigBrickTile = c;
        }
        rigBrickPat = g.createPattern(rigBrickTile, 'repeat');
        rigBrickPat.setTransform(new DOMMatrix([1 / 3, 0, 0, 1 / 3, 0, 0]));
        return rigBrickPat;
      }
      // Path of one box's inner wall. A broken box's wall is torn: ragged top when nothing stands
      // above it, ragged sides where no box stands next to it (so it reads as rubble, not a slab).
      function rigInteriorPath(g, x, yBottom, w, h, rag, seed) {
        let rs = seed * 9301 + 49297;
        const rnd = () => { rs = (rs * 9301 + 49297) % 233280; return rs / 233280; };
        const topY = (t) => (rag.top ? yBottom - h * (0.24 + rnd() * 0.3) : yBottom - h);
        const sideX = (base, dir) => base + dir * w * (0.08 + rnd() * 0.2);
        g.moveTo(rag.left ? x + w * 0.1 : x, yBottom);
        g.lineTo(rag.right ? x + w * 0.9 : x + w, yBottom);
        // right side, bottom to top
        if (rag.right) {
          for (let i = 1; i <= 3; i++) g.lineTo(sideX(x + w, -1), yBottom - (h * i) / 4);
        }
        // top, right to left
        const n = rag.top ? 7 : 1;
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const xr = rag.right ? x + w * 0.88 : x + w;
          const xl = rag.left ? x + w * 0.12 : x;
          g.lineTo(xr + (xl - xr) * t, topY(t));
        }
        // left side, top to bottom
        if (rag.left) {
          for (let i = 3; i >= 1; i--) g.lineTo(sideX(x, 1), yBottom - (h * i) / 4);
        }
        g.closePath();
      }
      // Small wooden ledge a hero stands on (yTop = its top surface).
      function drawRigLedge(g, cx, yTop, w, selected, edge = 2.2) {
        const t = Math.max(4, w * 0.09);
        g.save();
        g.lineWidth = 1.6;
        g.strokeStyle = '#0b0603';
        g.fillStyle = '#3c2616';
        for (const sx of [-1, 1]) {
          const bx = cx + sx * w * 0.32;
          g.beginPath();
          g.moveTo(bx - 3, yTop + t);
          g.lineTo(bx + 3, yTop + t);
          g.lineTo(bx + sx * 2, yTop + t * 2.6);
          g.closePath();
          g.fill();
          g.stroke();
        }
        g.fillStyle = selected ? '#d97706' : '#7c4a26';
        g.strokeStyle = selected ? '#fde047' : '#0b0603';
        g.lineWidth = selected ? edge : 1.8;
        roundRectPath(g, cx - w / 2, yTop, w, t, 1.5);
        g.fill();
        g.stroke();
        g.fillStyle = 'rgba(255, 214, 150, 0.35)';
        g.fillRect(cx - w / 2 + 2, yTop + 1, w - 4, Math.max(1, t * 0.25));
        g.restore();
      }
      const G_BOXH_K = (team) => RIG_GEOM.boxH * getRigDims(team).k;
      const RIG_WIN = { x0: 0.2, x1: 0.8, y0: 0.1, y1: 0.8 }; // of the box body (bottom boxH of a part)
      function getRigBoxPlace(team, col, row, moveBob) {
        const { G, top, k, rigH, rigW } = getRigDims(team);
        let topRow = -1;
        for (const b of blocks) if (b.alive && b.owner === team && b.col === col) topRow = Math.max(topRow, b.row);
        const box = blocks.find((b) => b.alive && b.owner === team && b.col === col && b.row === row);
        if (!box) return null;
        const h = G.boxH;
        let key;
        if (isHiddenRigBox(box)) {
          // a block under the belfry: the hero looks out of the belfry's lower window
          const t = getRigDims(team).towers.find((q) => q.col === col);
          key = getRigSeatArt(team, { ...box, rigPart: 'tower', rigMat: t.mat, towerKind: t.kind });
        } else key = box.rigPart && box.rigPart !== 'box' ? getRigSeatArt(team, box) : rigBoxKey(team, box.rigMat, col, row);
        if (!key) return null;
        const x = -rigW / 2 + (G.col0X + rigVC(team, col, row) * G.colStep) * k;
        const y = 6 - rigH + (top + G.deckY - row * G.rowStep - h) * k - moveBob;
        const bodyY = y + (h - G.boxH) * k;
        const bh = G.boxH * k;
        const bw = G.boxW * k;
        return {
          key, x, y, w: bw, h: h * k,
          win: { x: x + bw * RIG_WIN.x0, y: bodyY + bh * RIG_WIN.y0, w: bw * (RIG_WIN.x1 - RIG_WIN.x0), h: bh * (RIG_WIN.y1 - RIG_WIN.y0) },
        };
      }
      function getRigFrame(key) {
        if (rigFrameCache[key]) return rigFrameCache[key];
        const img = rigPartImgs[key];
        if (!img) return null;
        const G = RIG_GEOM;
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        const sx = c.width / G.boxW;
        const by = c.height - G.boxH * sx;
        const wx = c.width * RIG_WIN.x0;
        const wy = by + G.boxH * sx * RIG_WIN.y0;
        const ww = c.width * (RIG_WIN.x1 - RIG_WIN.x0);
        const wh = G.boxH * sx * (RIG_WIN.y1 - RIG_WIN.y0);
        g.globalCompositeOperation = 'destination-out';
        roundRectPath(g, wx, wy, ww, wh, 5);
        g.fill();
        g.globalCompositeOperation = 'source-over';
        g.lineWidth = 4;
        g.strokeStyle = '#1a100a';
        roundRectPath(g, wx, wy, ww, wh, 5);
        g.stroke();
        rigFrameCache[key] = c;
        return c;
      }
      function drawRigBoxFrame(team, col, row, moveBob) {
        const p = getRigBoxPlace(team, col, row, moveBob);
        const fr = p && getRigFrame(p.key);
        if (!fr) return;
        ctx.save();
        if (team === 'enemy') ctx.scale(-1, 1);
        ctx.drawImage(fr, p.x, p.y, p.w, p.h);
        ctx.restore();
      }

      // The rig art faces right (glacis in front), so only the enemy copy is mirrored.
      // (No key is listed, so player rigs are drawn as-is and enemy rigs mirrored.)
      const RIG_PLAYER_FLIP = {};
      let playerRig = 'castle';
      let enemyRig = 'castle';
      // Mad Max battles use the home page's picture, road included. Picture rows: top = the road's far
      // edge, rig = where the tanks' tracks stand, soil = first row under the kerb stones, end = last good row.
      const ROAD_PICS = {
        madmax_jungle: { top: 441, rig: 492, soil: 586, end: 634 },
        madmax_snow: { top: 441, rig: 492, soil: 586, end: 660 },
        madmax_crystal: { top: 457, rig: 511, soil: 604, end: 660 },
        madmax_lava: { top: 465, rig: 513, soil: 614, end: 637 },
      };
      const ROAD_PIC_W = 1164; // the middle of the picture is shown, so the scenery is not squeezed
      const ROAD_PIC_K = 0.9; // world px per picture row on the road
      const roadPicReady = (arena) => !!ROAD_PICS[arena.theme] && !!activeBgImg && activeBgTheme === arena.theme && activeBgImg.complete && activeBgImg.naturalWidth > 0;
      // The castle's sheet, ship and rail (picture px). Made by scripts/build_castle_levels.py.
      const CASTLE_GEO = ${JSON.stringify(castleGeometry)};
      const CASTLE_K = 330 / CASTLE_GEO.hull.w; // world px per picture px
      const CASTLE_COL_COUNT = 5;
      // Where the blocks of both castles stand (castlePlan.ts, sent with INIT_MATCH): the same plan the
      // home and castle screens draw. An enemy's picture is mirrored, its places too.
      const castlePlans = {};
      function setCastlePlans(playerPlan, enemyPlan) {
        const read = (plan, mirror) => {
          const at = {};
          for (const q of plan.places) at[(mirror ? CASTLE_COL_COUNT - 1 - q.col : q.col) + ',' + q.row] = q;
          const { hull } = CASTLE_GEO;
          const ship = { ...plan.ship, x: (v) => plan.ship.x + (v - hull.x) * plan.ship.k, y: (v) => plan.ship.y + (v - hull.y) * plan.ship.k };
          return { places: plan.places, at, ship };
        };
        castlePlans.player = read(playerPlan, false);
        castlePlans.enemy = read(enemyPlan, true);
      }
      ${(({ playerPlan, enemyPlan }) => `setCastlePlans(${JSON.stringify(playerPlan)}, ${JSON.stringify(enemyPlan)});`)(battlePlans(startCastle(), startCastle()))}
      const castlePlace = (team, col, row) => castlePlans[team].at[col + ',' + row] || castlePlans[team].places[0];
      // Top edge of the ship: the walls show above it, their foot is behind it.
      const hullRail = (material) => (material === 'marble' ? CASTLE_GEO.railMarble : CASTLE_GEO.rail);

      // The ship under a castle, as wide as its base (picture px, so the enemy's is mirrored with its
      // castle). A castle's picture ends at the ship's bottom row, equally far under water for all.
      const castleShip = (team) => castlePlans[team].ship;

      let playerCastleSpec = [];
      let enemyCastleSpec = [];
      let playerCacheKey = '';
      let enemyCacheKey = '';

      // Lazy-loaded single active arena background (unloaded on match exit)
      let activeBgImg = null;
      let activeBgTheme = null;

      // Virtual 2D world coordinate space (1280 x 720 scaled cleanly to any screen)
      const WORLD_W = 1280;
      const WORLD_H = 720;
      const GROUND_Y = 610;
      const CAMERA_FOCUS_Y = GROUND_Y - 255;
      const HULL_H = 56;
      const TREAD_H = 44;
      const CELL_SIZE = 92;
      const PLAYER_CX = 255;
      const ENEMY_CX = 955;
      // A ledge is no wider than its room.
      const crewLedgeW = (team, col, row) => Math.min(46, getCastleCol(team, col, row).w - 5);
      // Every hero on a war rig is drawn at one size, whether sitting in a box or on an open frame.
      const RIG_HERO_SCALE = 0.84; // (the picture has a rim of light round it, see HERO_RIM)
      // Backdrop is stretched this far past each world edge, so a reversed tank never shows a void.
      const BG_EDGE = 360;
      // How far the player may reverse from where the match started (world px).
      // How far behind its starting spot the player may reverse (also needs fuel). Kept short so the
      // camera can still frame both sides while aiming.
      const PLAYER_BACK_LIMIT = 220; // war rig
      const CASTLE_BACK_LIMIT = 130; // castle
      let playerHomeX = 255;
      let enemyHomeX = 955;
      const MAX_PLAYER_X = 435;
      const GRAVITY = 980; // px/s^2 in virtual world

      // Arena (castle) battles are fought on water, Mad Max (war rig) battles on the road.
      // The castle's hull floats: its keel rests at WATER_KEEL_Y and the surface is WATER_DRAFT
      // above it, so the tracks are under water. Shots, walls and heroes use the keel line exactly
      // as they use the road; only what is seen (splashes, foam, falling bits) uses the surface.
      const WATER_KEEL_Y = 626;
      const WATER_DRAFT = 79;
      // The water's far edge lies this much above the line where the castles float, so there is open
      // water behind them: they float out in front, not against the far shore.
      const WATER_BEHIND = 46;
      const isWater = () => !!currentArena && !String(currentArena.theme || '').startsWith('madmax_');
      function getSurfaceY(x) {
        return isWater() ? WATER_KEEL_Y - WATER_DRAFT : getGroundY(x);
      }
      const WATER_COLORS = {
        jungle: { light: [86, 214, 205], body: [22, 142, 156], deep: [8, 66, 88], foam: [226, 255, 248] },
        desert: { light: [104, 222, 226], body: [24, 150, 178], deep: [10, 78, 112], foam: [240, 255, 250] },
        snow: { light: [150, 222, 246], body: [52, 142, 196], deep: [18, 66, 118], foam: [255, 255, 255] },
        lava: { light: [106, 136, 150], body: [38, 66, 88], deep: [14, 24, 40], foam: [255, 196, 140] },
        crystal: { light: [128, 150, 255], body: [60, 66, 190], deep: [24, 20, 92], foam: [224, 214, 255] },
      };
      const waterColors = () => WATER_COLORS[currentArena && currentArena.theme] || WATER_COLORS.jungle;
      const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
      const mixRgb = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

      function getBaseGroundY(x) {
        if (isWater()) return WATER_KEEL_Y;
        const theme = currentArena ? currentArena.theme : 'jungle';
        const baseTheme = (theme || 'jungle').replace('madmax_', '');
        if (baseTheme === 'jungle') {
          return 606 + 26 * Math.sin(x * 0.0052) - 12 * Math.cos(x * 0.011);
        } else if (baseTheme === 'snow') {
          return 608 + 24 * Math.sin(x * 0.0048 - 0.3) + 10 * Math.sin(x * 0.012);
        } else if (baseTheme === 'crystal') {
          return 608 + 22 * Math.sin(x * 0.0055 - 0.5) - 10 * Math.cos(x * 0.0105);
        } else {
          return 606 + 26 * Math.sin(x * 0.005 - 0.2) + 11 * Math.cos(x * 0.0115);
        }
      }

      // Rough road (War Rig battles): hills only ever rise from the base road, so nothing
      // sinks off the bottom of the screen. 'terrainRough' 0..1 grows with difficulty: a
      // bigger mound in the middle blocks flat shots, and rolling bumps tilt both tanks.
      // Hills are long and low, so a tank can drive over any of them: the road never gets
      // steeper than ROAD_MAX_SLOPE (rise per px, about 17 degrees), whatever the shape.
      const ROAD_MAX_SLOPE = 0.3;
      // Open road between the two tanks at match start (world x): hills have their top there.
      const terrainGap = { l: 560, r: 720 };
      function getRawGroundY(x) {
        const base = getBaseGroundY(x);
        const r = Number(currentArena.terrainRough) || 0;
        const seed = Number(currentArena.terrainSeed) || 0;
        // a hill h high, at least 3.4 times as wide to each side
        const hill = (cx, h) => h * Math.exp(-Math.pow((x - cx) / Math.max(90, h * 3.4), 2));
        // a rise of h round cx, 6.5 times as long
        const rise = (cx, h) => { const w = h * 6.5, t = Math.max(0, Math.min(1, (x - cx) / w + 0.5)); return h * t * t * (3 - 2 * t); };
        const roll = (amp) => amp * r * (0.5 + 0.5 * Math.sin(x * 0.0092 + seed)) * (0.55 + 0.45 * Math.sin(x * 0.0033 + seed * 1.7));
        // Road shape for this match (picked at matchmaking from the difficulty). Every shape
        // only ever rises from the base road, so nothing sinks off the bottom of the screen.
        const gl = terrainGap.l;
        const gr = Math.max(terrainGap.l + 80, terrainGap.r);
        const gc = (gl + gr) / 2;
        let lift;
        switch (currentArena.terrainType) {
          case 'flat': // calm, almost level road
            lift = roll(8);
            break;
          case 'rolling': // gentle waves, no mound in the middle
            lift = roll(36);
            break;
          case 'big_hill': // the highest hill, between the tanks
            lift = hill(gc, 95 * r) + roll(10);
            break;
          case 'twin_hills': // bumpy road: a low mound between the tanks + rolling humps
            lift = hill(gc, 50 * r) + roll(42);
            break;
          case 'enemy_high': // the enemy sits up on a raised plateau
            lift = rise(gc, 85 * r) + roll(10);
            break;
          case 'player_high': // you sit up on the raised side
            lift = 85 * r - rise(gc, 85 * r) + roll(10);
            break;
          case 'valley': // both tanks up on the rims, a dip between them
            lift = 65 * r - hill(gc, 65 * r) + roll(10);
            break;
          case 'ridge': // a hill with its top closer to the enemy
            lift = hill(gl + (gr - gl) * 0.72, 80 * r) + roll(12);
            break;
          default: // classic: mound in the middle + rolling bumps
            lift = hill(gc, 60 * r) + roll(28);
        }
        return base - lift;
      }

      // The road's heights, worked out once per match every ROAD_STEP px: the shape above, cut down
      // wherever it is steeper than ROAD_MAX_SLOPE, then rounded off.
      const ROAD_STEP = 4;
      let road = null;
      function getRoad() {
        const a = currentArena;
        if (road && road.arena === a && road.theme === a.theme && road.type === a.terrainType && road.seed === a.terrainSeed
          && road.rough === a.terrainRough && road.l === terrainGap.l && road.r === terrainGap.r) return road.y;
        const n = Math.ceil(WORLD_W / ROAD_STEP) + 1;
        const y = Array.from({ length: n }, (_, i) => getRawGroundY(Math.min(WORLD_W, i * ROAD_STEP)));
        const most = ROAD_MAX_SLOPE * ROAD_STEP;
        // (y grows downwards: the lower ground wins, so tops come down and nothing is lifted)
        for (let i = 1; i < n; i++) y[i] = Math.max(y[i], y[i - 1] - most);
        for (let i = n - 2; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - most);
        const R = 10;
        const soft = y.map((_, i) => {
          let sum = 0;
          for (let d = -R; d <= R; d++) sum += y[Math.max(0, Math.min(n - 1, i + d))];
          return sum / (2 * R + 1);
        });
        road = { arena: a, theme: a.theme, type: a.terrainType, seed: a.terrainSeed, rough: a.terrainRough, l: terrainGap.l, r: terrainGap.r, y: soft };
        return soft;
      }
      function getGroundY(x) {
        // Past the world edges the backdrop is drawn mirrored, so the road mirrors too.
        if (x < 0) x = -x;
        if (x > WORLD_W) x = 2 * WORLD_W - x;
        x = Math.max(0, Math.min(WORLD_W, x));
        if (!currentArena || !(Number(currentArena.terrainRough) > 0)) return getBaseGroundY(x);
        const y = getRoad();
        const i = Math.min(y.length - 2, Math.floor(x / ROAD_STEP));
        return y[i] + (y[i + 1] - y[i]) * (x / ROAD_STEP - i);
      }

      function getGroundSlope(x) {
        return Math.atan2(getGroundY(x + 10) - getGroundY(x - 10), 20);
      }

      // Where a body resting on the road at x sits: a castle uses the ground right under it,
      // a War Rig rests its whole track on the road, so it takes the line through the front
      // and rear contacts and lifts it until no bump pokes through (never sinks into a hill).
      // Tanks may not drive right up to each other: this much road always stays between them.
      const MIN_TANK_GAP = 100;
      function getHalfW(team) {
        if (isTeamWarRig(team)) return getRigDims(team).rigW / 2;
        return 165 * castleShip(team).k;
      }
      // Furthest forward the player may go / closest the enemy may come (centre x).
      const isTankBattle = () => isTeamWarRig('player') || isTeamWarRig('enemy');
      function getPlayerMaxX(gap = MIN_TANK_GAP) {
        if (!isTankBattle()) return Infinity;
        return enemyX - getHalfW('enemy') - getHalfW('player') - gap;
      }
      function getEnemyMinX(gap = MIN_TANK_GAP) {
        if (!isTankBattle()) return -Infinity;
        return playerX + getHalfW('player') + getHalfW('enemy') + gap;
      }

      // The furthest forward / back you may drive right now, and why it ends there.
      // (a zone may lie further ahead than usual; a side that is already there can stay)
      function driveLimits() {
        const mine = zone && zone.team === 'player';
        const map = Math.max(MAX_PLAYER_X, playerHomeX, mine ? zone.toX : 0);
        const foe = getPlayerMaxX(mine ? ZONE_GAP : MIN_TANK_GAP);
        return {
          front: Math.max(playerX, Math.min(map, foe)),
          tooClose: foe <= map,
          back: Math.min(playerX, playerHomeX - (isTankBattle() ? PLAYER_BACK_LIMIT : CASTLE_BACK_LIMIT)),
        };
      }
      // The barrier at the end of the way: red and white, with a lamp that blinks.
      function drawStop(x, show) {
        const wet = isWater();
        const knock = Math.max(0, 1 - (nowSec - stopHitAt) / 0.6);
        const y = wet ? getSurfaceY(x) + waterWave(x) : getGroundY(x);
        const lit = knock > 0 || Math.sin(nowSec * 9) > 0;
        const red = '#ef4136', dark = '#8f1a1f', white = '#fff6ea';
        const pop = 0.6 + 0.4 * show;
        ctx.save();
        ctx.globalAlpha = Math.min(1, show * 1.3);
        ctx.translate(x, y + (wet ? 8 + Math.sin(nowSec * 2.6) * 2.5 : 2));
        ctx.rotate((wet ? Math.sin(nowSec * 1.9) * 0.07 : 0) + Math.sin(nowSec * 34) * 0.16 * knock);
        ctx.scale(pop * 1.15, pop * 1.15);
        ctx.lineJoin = 'round';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = dark;
        const lampY = wet ? -62 : -50;
        if (wet) {
          // a cone buoy: red, white, red
          const side = (h) => 20 - 12 * (h / 52);
          for (const [a, b, col] of [[0, 18, red], [18, 34, white], [34, 52, red]]) {
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(-side(a), -a); ctx.lineTo(side(a), -a); ctx.lineTo(side(b), -b); ctx.lineTo(-side(b), -b);
            ctx.closePath();
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(255,255,255,0.3)';
          ctx.beginPath(); ctx.moveTo(-14, -2); ctx.lineTo(-8, -2); ctx.lineTo(-3, -50); ctx.lineTo(-6, -50); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(-8, -52); ctx.lineTo(8, -52); ctx.lineTo(20, 0); ctx.closePath(); ctx.stroke();
          ctx.fillStyle = red;
          roundRectPath(ctx, -27, -5, 54, 13, 6.5); ctx.fill(); ctx.stroke();
        } else {
          // a road barrier: two legs and a striped board
          ctx.fillStyle = '#c9ccd6';
          for (const lx of [-24, 18]) { roundRectPath(ctx, lx, -40, 6, 42, 2); ctx.fill(); ctx.stroke(); }
          ctx.save();
          roundRectPath(ctx, -34, -42, 68, 20, 4);
          ctx.clip();
          ctx.fillStyle = white;
          ctx.fillRect(-34, -42, 68, 20);
          ctx.fillStyle = red;
          for (let i = -3; i < 4; i++) { const q = i * 22; ctx.beginPath(); ctx.moveTo(q, -22); ctx.lineTo(q + 11, -22); ctx.lineTo(q + 23, -42); ctx.lineTo(q + 12, -42); ctx.closePath(); ctx.fill(); }
          ctx.restore();
          roundRectPath(ctx, -34, -42, 68, 20, 4); ctx.stroke();
        }
        // the lamp
        if (lit) {
          const g = ctx.createRadialGradient(0, lampY, 1, 0, lampY, 26);
          g.addColorStop(0, 'rgba(255,196,60,0.85)');
          g.addColorStop(1, 'rgba(255,160,40,0)');
          ctx.fillStyle = g;
          ctx.fillRect(-26, lampY - 26, 52, 52);
        }
        ctx.fillStyle = lit ? '#ffe27a' : '#e08a1e';
        ctx.beginPath(); ctx.arc(0, lampY, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      // Tells why the castle / tank does not drive on. Once per press of a drive button.
      let stopTold = false;
      let stopHitAt = -9;
      let stopSide = 1; // 1 = the way ahead ends there, -1 = the way back
      let stopX = 0;
      let stopShow = 0; // 0..1, how much of the barrier is there
      function tellStop(why) {
        if (stopTold) return;
        stopTold = true;
        if (why !== 'fuel') { stopHitAt = nowSec; stopSide = why === 'back' ? -1 : 1; }
        const text = why === 'fuel' ? 'NO FUEL THIS TURN' : why === 'foe' ? 'TOO CLOSE TO THE ENEMY' : "CAN'T GO FURTHER";
        call(text, false, { slot: 'wave', size: 0.6, life: 1.7, color: '#ffd23f', edge: '#7a1420' });
        sfx('back');
        buzz('tick');
      }

      const restCache = { player: null, enemy: null };
      function getRestPose(x, team) {
        if (!team || !isTeamWarRig(team)) return { y: getGroundY(x), slope: getGroundSlope(x) };
        const rigKey = team === 'player' ? playerRig : enemyRig;
        const hit = restCache[team];
        if (hit && hit.x === x && hit.arena === currentArena && hit.rig === rigKey) return hit.pose;
        // Rest the straight track on the road. For each lean: the track goes as low as the
        // road under most of it (median), but the highest bump may press at most SINK px into
        // it (the road is drawn behind the track, so that's hidden). Keep the lean that leaves
        // the least visible gap under the track: on a slope or beside the hill the tank leans
        // down onto the road instead of sitting level on its highest point.
        const hw = Math.max(60, getRigDims(team).rigW / 2 - 24);
        const N = 16;
        const pts = [];
        for (let i = 0; i <= N; i++) {
          const dx = -hw + (2 * hw * i) / N;
          pts.push([dx, getGroundY(x + dx)]);
        }
        // The track band is ~44 world px tall (rollers + belt) and drawn over the road, so a
        // bump (e.g. the middle hill's flank under the tank's front end) may tuck up to 18px
        // behind it unseen. Only bigger bumps lift the tank.
        const SINK = Math.min(18, 44 * getRigDims(team).k / RIG_K * 0.4);
        let best = null;
        for (let a = -0.3; a <= 0.3001; a += 0.01) {
          const t = Math.tan(a);
          const rel = pts.map(([dx, gy]) => gy - t * dx).sort((p, q) => p - q);
          const c = Math.min(rel[0] + SINK, rel[Math.floor(rel.length / 2)]);
          let gap = 0;
          for (const r of rel) gap += Math.max(0, r - c);
          const score = gap / rel.length + Math.abs(a) * 3; // small cost for leaning
          if (!best || score < best.score) best = { score, c, a };
        }
        const pose = { y: best.c, slope: best.a };
        restCache[team] = { x, arena: currentArena, rig: rigKey, pose };
        return pose;
      }

      // Theme-aware dust colour for wheel / impact puffs
      function dustColor() {
        if (isWater()) return rgba(waterColors().foam, 0.85);
        const t = ((currentArena && currentArena.theme) || 'jungle').replace('madmax_', '');
        if (t === 'snow') return 'rgba(241,245,249,0.7)';
        if (t === 'crystal') return 'rgba(199,210,254,0.6)';
        if (t === 'lava') return 'rgba(168,162,158,0.6)';
        return 'rgba(190,180,150,0.62)';
      }

      let BLOCK_STATS = {
        wood:       { hp: 52,  color: '#b45309' },
        stone:      { hp: 90,  color: '#cbd5e1' },
        reinforced: { hp: 150, color: '#475569' },
        ironwood:   { hp: 90,  color: '#8a6a4a' },
        steel:      { hp: 150, color: '#6b7280' },
        brick:      { hp: 185, color: '#b4573a' },
        marble:     { hp: 220, color: '#e2cda4' },
        roof:       { hp: 48,  color: '#dc2626' },
      };

      let viewScale = 1;
      let viewOffsetX = 0;
      let viewOffsetY = 0;

      // Sharpness of the battle picture. A phone that cannot keep up gets a slightly softer one
      // instead of a jerky one (see animate).
      // Starts at the phone's own sharpness (up to 2.75x); a phone that cannot keep up steps down
      // 2.75 -> 2.25 -> 1.75 -> 1.5, one step per 4 slow seconds.
      let renderRes = 2.75;
      const RES_STEPS = [2.75, 2.25, 1.75, 1.5];
      let slowSecs = 0;
      function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, renderRes);
        const w = window.innerWidth;
        const h = window.innerHeight;
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        viewScale = Math.min(w / WORLD_W, h / WORLD_H);
        // Cover-fill horizontally if wide, keep ground visible
        const scaleX = w / WORLD_W;
        const scaleY = h / WORLD_H;
        viewScale = Math.max(scaleX, scaleY * 0.92);
        viewOffsetX = (w - WORLD_W * viewScale) * 0.5;
        const verticalCrop = Math.max(0, WORLD_H * viewScale - h);
        viewOffsetY = h - WORLD_H * viewScale + Math.min(verticalCrop * 0.45, 60);
      }
      window.addEventListener('resize', resize);
      resize();

      function screenToWorld(sx, sy) {
        const vx = (sx - viewOffsetX) / viewScale;
        const vy = (sy - viewOffsetY) / viewScale;
        return {
          x: (vx - WORLD_W * 0.5) / camZoom + camX,
          y: (vy - CAMERA_FOCUS_Y) / camZoom + camY,
        };
      }

      // --- Cached Scenic Background Image ---
      const bgCanvas = document.createElement('canvas');
      bgCanvas.width = WORLD_W;
      bgCanvas.height = WORLD_H;
      const bgCtx = bgCanvas.getContext('2d');

      // Bend the picture's own road over the hills: thin columns, each at its ground height.
      // (Past the world's edges the ground is mirrored, so the road's picture is too.)
      function paintRoadCols(c, arena, from, to) {
        const R = ROAD_PICS[arena.theme], k = ROAD_PIC_K, slice = 2;
        const sx0 = (activeBgImg.naturalWidth - ROAD_PIC_W) / 2, sk = ROAD_PIC_W / WORLD_W;
        const soilH = (R.end - R.soil) * k;
        for (let x = from; x < to; x += slice) {
          const y = getGroundY(x + slice / 2) - (R.rig - R.top) * k;
          const mx = x < 0 ? -x - slice : x >= WORLD_W ? 2 * WORLD_W - x - slice : x;
          const sx = sx0 + mx * sk, ssw = slice * sk;
          c.drawImage(activeBgImg, sx, R.top, ssw, R.end - R.top, x, y, slice + 0.5, (R.end - R.top) * k);
          // Raised road: more soil below, each piece flipped against the last so they join up.
          let y2 = y + (R.end - R.top) * k - 1;
          for (let i = 0; y2 < WORLD_H; i++, y2 += soilH - 1) {
            c.save();
            c.translate(x, i % 2 ? y2 : y2 + soilH);
            if (i % 2 === 0) c.scale(1, -1);
            c.drawImage(activeBgImg, sx, R.soil, ssw, R.end - R.soil, 0, 0, slice + 0.5, soilH);
            c.restore();
          }
        }
      }

      // Mad Max: what shows past the two world edges. The picture's own sides (the big trees...)
      // come first; only beyond the picture's end is it mirrored.
      const SIDE_LAP = 2;
      const bgSides = [0, 1].map(() => {
        const c = document.createElement('canvas');
        c.width = 2; c.height = 2;
        return c;
      });
      let bgSidesTheme = null;
      function paintRoadSides(arena, sceneH) {
        const R = ROAD_PICS[arena.theme];
        const nw = activeBgImg.naturalWidth;
        const K = WORLD_W / ROAD_PIC_W;
        const L = -(nw - ROAD_PIC_W) / 2 * K; // world x of the picture's left end
        const end = WORLD_W - L;
        bgSides.forEach((cv, i) => {
          cv.width = BG_EDGE + SIDE_LAP; cv.height = WORLD_H;
          const c = cv.getContext('2d');
          const from = i ? WORLD_W - SIDE_LAP : -BG_EDGE;
          c.translate(-from, 0);
          c.save();
          // (2px under the real picture, so no thin line shows where they meet)
          c.translate(i ? 2 * end - 2 : 2 * L + 2, 0);
          c.scale(-1, 1);
          c.drawImage(activeBgImg, 0, 0, nw, R.top, L, 0, nw * K, sceneH);
          c.restore();
          c.drawImage(activeBgImg, 0, 0, nw, R.top, L, 0, nw * K, sceneH);
          paintRoadCols(c, arena, from, from + cv.width);
        });
        bgSidesTheme = arena.theme;
      }

      function paintUnevenTerrain(arena) {
        const w = WORLD_W, h = WORLD_H;
        const step = 16;
        if (isWater()) {
          // Far water, behind the castles. The moving water in front is drawn live (drawWaterFront).
          const C = waterColors();
          const far = (x) => getSurfaceY(x) - WATER_BEHIND + Math.sin(x * 0.017 + 0.6) * 2.8 + Math.sin(x * 0.039 + 1) * 1.2;
          const trace = (dy) => {
            bgCtx.beginPath();
            for (let x = 0; x <= w; x += step) { if (x === 0) bgCtx.moveTo(x, far(x) + dy); else bgCtx.lineTo(x, far(x) + dy); }
          };
          bgCtx.save();
          trace(0);
          bgCtx.lineTo(w, h);
          bgCtx.lineTo(0, h);
          bgCtx.closePath();
          const fg = bgCtx.createLinearGradient(0, getSurfaceY(0) - WATER_BEHIND - 4, 0, getSurfaceY(0) + 30);
          fg.addColorStop(0, rgba(mixRgb(C.body, C.light, 0.55), 1));
          fg.addColorStop(0.75, rgba(mixRgb(C.body, C.light, 0.9), 1));
          fg.addColorStop(1, rgba(C.body, 1));
          bgCtx.fillStyle = fg;
          bgCtx.fill();
          bgCtx.lineJoin = 'round';
          trace(0);
          bgCtx.strokeStyle = rgba(C.foam, 0.8);
          bgCtx.lineWidth = 2.5;
          bgCtx.stroke();
          // Small ripples, longer the nearer they are.
          bgCtx.fillStyle = rgba(C.foam, 0.4);
          const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
          for (let i = 0; i < 34; i++) {
            const t = rnd(i, 21);
            bgCtx.fillRect(rnd(i, 4) * w, getSurfaceY(0) - WATER_BEHIND + 9 + t * (WATER_BEHIND - 16), 16 + t * 34, 1.4 + t);
          }
          bgCtx.restore();
          return;
        }

        // 1. Main terrain body fill under the uneven curve
        bgCtx.save();
        bgCtx.beginPath();
        bgCtx.moveTo(0, h);
        for (let x = 0; x <= w; x += step) {
          bgCtx.lineTo(x, getGroundY(x));
        }
        bgCtx.lineTo(w, h);
        bgCtx.closePath();

        const baseTheme = (arena.theme || 'jungle').replace('madmax_', '');
        const bodyGrad = bgCtx.createLinearGradient(0, 575, 0, h);
        if (roadPicReady(arena)) {
          bgCtx.restore();
          paintRoadCols(bgCtx, arena, 0, w);
          return;
        }
        if (baseTheme === 'jungle') {
          bodyGrad.addColorStop(0, '#3f6212');
          bodyGrad.addColorStop(0.28, '#362312');
          bodyGrad.addColorStop(1, '#1c1209');
        } else if (baseTheme === 'snow') {
          bodyGrad.addColorStop(0, '#e2e8f0');
          bodyGrad.addColorStop(0.32, '#475569');
          bodyGrad.addColorStop(1, '#1e293b');
        } else if (baseTheme === 'crystal') {
          bodyGrad.addColorStop(0, '#1e3a8a');
          bodyGrad.addColorStop(0.3, '#0f172a');
          bodyGrad.addColorStop(1, '#020617');
        } else {
          bodyGrad.addColorStop(0, '#44403c');
          bodyGrad.addColorStop(0.3, '#1c1917');
          bodyGrad.addColorStop(1, '#0c0a09');
        }
        bgCtx.fillStyle = bodyGrad;
        bgCtx.fill();

        // 2. Top contoured terrain rim along the wavy road
        bgCtx.beginPath();
        for (let x = 0; x <= w; x += step) {
          if (x === 0) bgCtx.moveTo(x, getGroundY(x));
          else bgCtx.lineTo(x, getGroundY(x));
        }
        for (let x = w; x >= 0; x -= step) {
          bgCtx.lineTo(x, getGroundY(x) + 18);
        }
        bgCtx.closePath();
        bgCtx.fillStyle = arena.groundTrim;
        bgCtx.fill();

        // 3. Crisp cartoon top outline
        bgCtx.beginPath();
        for (let x = 0; x <= w; x += step) {
          if (x === 0) bgCtx.moveTo(x, getGroundY(x));
          else bgCtx.lineTo(x, getGroundY(x));
        }
        bgCtx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
        bgCtx.lineWidth = 4;
        bgCtx.stroke();

        // 4. Theme-specific surface details along the uneven ground
        for (let x = 24; x < w - 24; x += 68) {
          const gy = getGroundY(x);
          const slope = getGroundSlope(x);
          bgCtx.save();
          bgCtx.translate(x, gy);
          bgCtx.rotate(slope);
          if (baseTheme === 'jungle') {
            bgCtx.fillStyle = '#84cc16';
            bgCtx.beginPath();
            bgCtx.moveTo(-10, 2); bgCtx.lineTo(-4, -10); bgCtx.lineTo(2, 2);
            bgCtx.lineTo(7, -8); bgCtx.lineTo(12, 2);
            bgCtx.fill();
          } else if (baseTheme === 'snow') {
            bgCtx.fillStyle = '#94a3b8';
            bgCtx.beginPath();
            bgCtx.ellipse(0, 22, 18, 9, 0, 0, Math.PI * 2);
            bgCtx.fill();
            bgCtx.fillStyle = '#ffffff';
            bgCtx.beginPath();
            bgCtx.ellipse(0, 17, 15, 5, 0, Math.PI, Math.PI * 2);
            bgCtx.fill();
          } else if (baseTheme === 'crystal') {
            bgCtx.fillStyle = '#38bdf8';
            bgCtx.beginPath();
            bgCtx.moveTo(-8, 12); bgCtx.lineTo(0, -6); bgCtx.lineTo(8, 12);
            bgCtx.fill();
          } else {
            bgCtx.strokeStyle = '#f97316';
            bgCtx.lineWidth = 3;
            bgCtx.beginPath();
            bgCtx.moveTo(-6, 12); bgCtx.lineTo(2, 28); bgCtx.lineTo(-4, 46);
            bgCtx.stroke();
          }
          bgCtx.restore();
        }
        bgCtx.restore();
      }

      function paintBackground(arena) {
        const w = WORLD_W, h = WORLD_H;
        bgSidesTheme = null;
        if (activeBgImg && activeBgTheme === arena.theme && activeBgImg.complete && activeBgImg.naturalWidth > 0) {
          bgCtx.clearRect(0, 0, w, h);
          if (isWater() && ['jungle', 'desert', 'snow', 'lava', 'crystal'].includes(arena.theme)) {
            // Painted lake + dock picture: stretch it taller so its dock (from row 488 of 672)
            // drops under the battle's own water and only the open lake shows above it.
            const pH = h * (WATER_KEEL_Y - WATER_DRAFT + 14) / h * 672 / 488;
            bgCtx.drawImage(activeBgImg, 0, 0, w, pH);
          } else if (roadPicReady(arena)) {
            // Scenery down to the road's far edge, ending just behind the lowest point of the road.
            const R = ROAD_PICS[arena.theme];
            let low = 0;
            for (let x = 0; x <= w; x += 8) low = Math.max(low, getGroundY(x));
            const sh = low - (R.rig - R.top) * ROAD_PIC_K + 2;
            bgCtx.drawImage(activeBgImg, (activeBgImg.naturalWidth - ROAD_PIC_W) / 2, 0, ROAD_PIC_W, R.top, 0, 0, w, sh);
            paintRoadSides(arena, sh);
          } else {
            bgCtx.drawImage(activeBgImg, 0, 0, w, h);
          }
          paintUnevenTerrain(arena);
          return;
        }

        // Fallback gradient while image decodes
        const grad = bgCtx.createLinearGradient(0, 0, 0, GROUND_Y);
        grad.addColorStop(0, arena.skyTop);
        grad.addColorStop(1, arena.skyBottom);
        bgCtx.fillStyle = grad;
        bgCtx.fillRect(0, 0, w, h);
        paintUnevenTerrain(arena);
      }

      // --- Match State ---
      let blocks = [];
      let crewUnits = [];
      let projectiles = [];
      let debris = [];
      let sparks = [];
      let trails = [];
      let explosions = [];
      // Lava Forged: the molten shot sets the spot ablaze first, then blows it apart
      let lavaFuses = [];
      // Sonic Striker: a harpoon that hits a hero head-on pins it (kills it), and stays stuck a moment
      let pinnedShots = [];
      // A hero that falls is thrown off its castle / tank: it flies up, tumbles, and drops into the
      // water (arena) or onto the road (war rig). Its RIP stone stays where it stood.
      let flungHeroes = [];
      // the hero opened up in a pin hero's try: a shot that comes near it homes in on it
      let tryTarget = null;
      // Plasma Gunner: its bombs stick to whatever they hit, blink, then go off one after another
      let stickyBombs = [];
      // Magnet Scavenger: lightning arcs from the hit to every hero it shocks
      let zaps = [];
      // Wardrum Bruiser: the drum thuds into the wall, drops off it and goes off where it lands
      let droppingDrums = [];
      let tidalSurges = [];
      let krakenHits = [];
      let shoves = [];
      const STICKY_FUSE = 0.9, STICKY_STEP = 0.22;
      const PIN_FLY = 0.5, PIN_DIST = 190; // how long / how far the harpoon carries its hero
      const LAVA_FUSE = 1.15;
      // Safety: a shot's effects never hold the turn longer than this (a stuck effect would freeze the battle).
      const RESOLVE_MAX_SECS = 12;
      const getMoveBonusFor = (target) => (target === 'enemy' ? getMoveBonus() : 1.0);
      let floatingTexts = [];
      let playerCraters = [];
      let enemyCraters = [];
      let textureShards = [];
      const shardPool = [];
      const MAX_SHARDS = 60;

      function getPooledCanvas(w, h) {
        const c = shardPool.length > 0 ? shardPool.pop() : document.createElement('canvas');
        // Only ever grows: resizing a canvas throws its memory away and is slow on phones.
        if (c.width < w || c.height < h || c.width === 300) { c.width = Math.max(72, w); c.height = Math.max(72, h); }
        return c;
      }

      function releasePooledCanvas(c) {
        if (c && shardPool.length < MAX_SHARDS + 12) shardPool.push(c);
      }

      function makeCraterPts(cx, cy, r, dirAngle, minPts = 18) {
        const n = minPts + Math.floor(Math.random() * 7);
        const rot = Math.random() * Math.PI * 2;
        const cd = Math.cos(dirAngle);
        const sd = Math.sin(dirAngle);
        const pts = [];
        for (let i = 0; i < n; i++) {
          const a = rot + (i / n) * Math.PI * 2;
          const rr = r * (0.58 + Math.random() * 0.78);
          const x = Math.cos(a) * rr;
          const y = Math.sin(a) * rr;
          const u = (x * cd + y * sd) * 1.28;
          const v = -x * sd + y * cd;
          pts.push({ x: cx + u * cd - v * sd, y: cy + u * sd + v * cd });
        }
        return pts;
      }

      function isTeamWarRig(team) {
        return isRigKey(team === 'player' ? playerRig : enemyRig);
      }

      function stampCraterIntoLayers(targetOwner, compX, compY, r, dirX, dirY) {
        const isPlayer = targetOwner === 'player';
        const isRig = isTeamWarRig(targetOwner);
        const comp = isPlayer ? playerComp : enemyComp;
        const holeCtx = isPlayer ? playerHoleCtx : enemyHoleCtx;
        const decalCtx = isPlayer ? playerDecalCtx : enemyDecalCtx;
        const cx = isPlayer ? playerX : enemyX;
        const gy = getRestPose(cx, targetOwner).y; // same base the caller used for compY
        const { hullH } = getCastleDrawSize(targetOwner);
        const hullTopY = comp.height - hullH + 8;
        const cutLimitY = isRig ? comp.height - getRigDims(targetOwner).deckUp : hullTopY;

        const pts = makeCraterPts(compX, compY, r, Math.atan2(dirY, dirX), 18);
        if (isRig) markDirty(targetOwner, compX - r * 1.7, compY - r * 1.7, compX + r * 1.7, compY + r * 1.7);

        // Bake scorch, broken material rim, and radiating fractures once into persistent decalLayer (O(1))
        // Clip above the tank tracks so blasts never paint over the treads/gears
        if (decalCtx) {
          const trackTopY = isRig ? comp.height - 38 : comp.height - 72;
          decalCtx.save();
          decalCtx.beginPath();
          decalCtx.rect(0, 0, comp.width, trackTopY);
          decalCtx.clip();
          const sg = decalCtx.createRadialGradient(compX, compY, r * 0.15, compX, compY, r * 0.95);
          sg.addColorStop(0, 'rgba(24, 16, 11, 0.4)');
          sg.addColorStop(0.55, 'rgba(28, 25, 23, 0.2)');
          sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
          decalCtx.fillStyle = sg;
          decalCtx.beginPath();
          decalCtx.arc(compX, compY, r * 0.95, 0, Math.PI * 2);
          decalCtx.fill();

          // Soft charred edge, clipped to upper walls / rig body
          if (compY < cutLimitY) {
            decalCtx.save();
            decalCtx.beginPath();
            decalCtx.rect(0, 0, comp.width, cutLimitY - 2);
            decalCtx.clip();
            decalCtx.fillStyle = 'rgba(12, 10, 9, 0.2)';
            decalCtx.shadowColor = 'rgba(12, 10, 9, 0.25)';
            decalCtx.shadowBlur = isRig ? 0 : 3;
            decalCtx.beginPath();
            for (let k = 0; k < pts.length; k++) {
              const px = compX + (pts[k].x - compX) * 1.14;
              const py = compY + (pts[k].y - compY) * 1.14;
              if (k === 0) decalCtx.moveTo(px, py);
              else decalCtx.lineTo(px, py);
            }
            decalCtx.closePath();
            decalCtx.fill();
            decalCtx.shadowBlur = 0;
            decalCtx.restore();
          }

          // Radiating jagged fracture lines (kept compact so they don't streak across the whole hull)
          decalCtx.strokeStyle = 'rgba(9, 9, 11, 0.85)';
          decalCtx.lineWidth = 1.8;
          const crackCount = 4 + Math.floor(Math.random() * 3);
          for (let c = 0; c < crackCount; c++) {
            const ca = Math.random() * Math.PI * 2;
            const len = r * (0.75 + Math.random() * 0.55);
            decalCtx.beginPath();
            decalCtx.moveTo(compX + Math.cos(ca) * (r * 0.55), compY + Math.sin(ca) * (r * 0.55));
            decalCtx.lineTo(
              compX + Math.cos(ca + (Math.random() - 0.5) * 0.35) * (len * 0.6),
              compY + Math.sin(ca + (Math.random() - 0.5) * 0.35) * (len * 0.6)
            );
            decalCtx.lineTo(
              compX + Math.cos(ca + (Math.random() - 0.5) * 0.5) * len,
              compY + Math.sin(ca + (Math.random() - 0.5) * 0.5) * len
            );
            decalCtx.stroke();
          }
          decalCtx.restore();
        }

        if (isPlayer) playerDamageVersion++;
        else enemyDamageVersion++;
      }

      // --- Progressive destruction -------------------------------------------------------
      // Everything that is cut out of a castle / rig goes through this queue: a broken wall
      // comes off chunk by chunk, starting at the point of impact, each chunk falling away.
      let carves = []; // { team, at, pts (comp px), block, keep, chunk }
      let carveClock = 0;
      let carveTick = 0;
      let lastCarveAt = -9;
      const holePolys = { player: [], enemy: [] }; // open areas, castle-local px
      let holeVersion = 0;
      // Part of each castle / rig picture that must be repainted (comp px). A falling brick only
      // repaints its own small area instead of the whole castle.
      // (Your tank has two pictures, closed and opened up, so a turn change repaints neither.)
      const dirty = { player: null, enemy: null, playerOpen: null };
      const openComp = hiCanvas(640, 660);
      const openCompCtx = openComp.getContext('2d');
      function markDirty(team, x0, y0, x1, y1) {
        if (team === 'player') markDirty('playerOpen', x0, y0, x1, y1);
        const d = dirty[team];
        const W = playerComp.width, H = playerComp.height;
        x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
        x1 = Math.min(W, Math.ceil(x1)); y1 = Math.min(H, Math.ceil(y1));
        if (x1 <= x0 || y1 <= y0) return;
        if (!d) dirty[team] = { x0, y0, x1, y1 };
        else { d.x0 = Math.min(d.x0, x0); d.y0 = Math.min(d.y0, y0); d.x1 = Math.max(d.x1, x1); d.y1 = Math.max(d.y1, y1); }
      }
      // Whole castle / rig: just its own box, the rest of the picture is always empty.
      const markAllDirty = (team) => {
        const W = playerComp.width, H = playerComp.height;
        const half = getHalfW(team) + 40;
        markDirty(team, W / 2 - half, H - getCastleDrawSize(team).drawH - (isTeamWarRig(team) ? 130 : 60), W / 2 + half, H);
      };
      function resetCarves() {
        dirty.player = null;
        dirty.enemy = null;
        dirty.playerOpen = null;
        rigBreaks = [];
        carves = [];
        carveTick = 0;
        lastCarveAt = -9;
        holePolys.player = [];
        holePolys.enemy = [];
        holeVersion++;
      }

      // Height range (px above the deck line) of one castle block. The small tower of an unfinished
      // column belongs to its top block.
      function getCastleRowSpan(team, row, col) {
        const { wall: [, wallTop, , foot], back } = castlePlace(team, col, row);
        const top = back ? Math.min(wallTop, back.y) : wallTop;
        return [(CASTLE_GEO.deck - foot) * CASTLE_K, (CASTLE_GEO.deck - top) * CASTLE_K];
      }

      // How far down its frame a tower art's first solid pixel is (0..1), read once per art.
      const capTopCache = {};
      function capArtTop(key) {
        if (capTopCache[key] !== undefined) return capTopCache[key];
        const img = rigPartImgs[key];
        if (!img || !img.complete || !img.naturalWidth) return 0;
        let v = 0;
        try {
          const c = document.createElement('canvas');
          c.width = 64; c.height = 128;
          const g = c.getContext('2d');
          g.drawImage(img, 0, 0, 64, 128);
          const d = g.getImageData(0, 0, 64, 128).data;
          let y = 0;
          for (; y < 128; y++) {
            let solid = false;
            for (let x = 0; x < 64; x++) if (d[(y * 64 + x) * 4 + 3] > 60) { solid = true; break; }
            if (solid) break;
          }
          v = Math.min(0.9, y / 128);
        } catch (e) { v = 0; }
        capTopCache[key] = v;
        return v;
      }
      // Is a world point on a rig piece's art? A tower or wing is far bigger than one box, and a
      // top box carries its taller top and battlement: a shot at any of that must hit the piece.
      function insideRigArt(b, wx, wy, pad) {
        const ox = b.owner === 'player' ? playerX : enemyX;
        const pose = getRestPose(ox, b.owner);
        const cos = Math.cos(pose.slope), sin = Math.sin(pose.slope);
        const dx = wx - ox, dy = wy - pose.y;
        const lx = dx * cos + dy * sin, ly = -dx * sin + dy * cos;
        // (the belfry is a box whose place the tower art takes: its whole belfry counts)
        const sunk = isHiddenRigBox(b);
        const R = getBlockCompRect(sunk ? { ...b, rigPart: 'tower' } : b);
        const W = playerComp.width, H = playerComp.height;
        let y0 = R.y0;
        if (sunk || b.rigPart === 'tower') {
          // a tower art's frame is the same for every kind: start at the top of what is drawn in it
          const t = getRigDims(b.owner).towers.find((q) => q.col === b.col);
          if (t) y0 += (R.y1 - R.y0) * capArtTop('cap_' + t.mat + '_' + t.kind);
        }
        if (!sunk && (b.rigPart === 'box' || !b.rigPart)) {
          const dims = getRigDims(b.owner);
          const covered = blocks.some((o) => o !== b && o.alive && o.owner === b.owner && o.col === b.col && o.row > b.row);
          if (!covered && dims.parapets && dims.parapets[b.col + ',' + b.row]) y0 -= 45 * dims.k;
        }
        return lx >= R.x0 - W / 2 - pad && lx <= R.x1 - W / 2 + pad && ly >= y0 - (H - 6) - pad && ly <= R.y1 - (H - 6) + pad;
      }
      // Is a point on (or within pad of) a wing's drawn wood? Its underside slants up to its far end.
      const wingMasks = {};
      function onWingArt(b, wx, wy, pad) {
        const key = 'wing_' + b.rigMat + '_' + b.side, img = rigPartImgs[key];
        if (!img || !img.naturalWidth) return true;
        if (!wingMasks[key]) {
          try {
            const c = document.createElement('canvas');
            c.width = 48; c.height = 48;
            const g = c.getContext('2d');
            g.drawImage(img, 0, 0, 48, 48);
            wingMasks[key] = g.getImageData(0, 0, 48, 48).data;
          } catch (e) { return true; }
        }
        const ox = b.owner === 'player' ? playerX : enemyX, pose = getRestPose(ox, b.owner);
        const cos = Math.cos(pose.slope), sin = Math.sin(pose.slope), R = getBlockCompRect(b);
        const flip = (b.owner === 'player') === !!RIG_PLAYER_FLIP[b.owner === 'player' ? playerRig : enemyRig];
        for (const [px, py] of [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad], [pad * 0.7, -pad * 0.7], [-pad * 0.7, -pad * 0.7]]) {
          const dx = wx + px - ox, dy = wy + py - pose.y;
          const u = (dx * cos + dy * sin + playerComp.width / 2 - R.x0) / (R.x1 - R.x0);
          const v = (-dx * sin + dy * cos + playerComp.height - 6 - R.y0) / (R.y1 - R.y0);
          if (u < 0 || u >= 1 || v < 0 || v >= 1) continue;
          if (wingMasks[key][(Math.floor(v * 48) * 48 + Math.floor((flip ? 1 - u : u) * 48)) * 4 + 3] > 90) return true;
        }
        return false;
      }
      // --- What is left of a broken front ---
      // Bricks that are gone leave an opening: a shot flies through it, and lands only on what stands.
      function toComp(team, x, y) { // a world point in the side's picture
        const ox = team === 'player' ? playerX : enemyX, pose = getRestPose(ox, team);
        const a = isTeamWarRig(team) ? pose.slope : 0, c = Math.cos(a), n = Math.sin(a), dx = x - ox, dy = y - pose.y;
        return { x: playerComp.width / 2 + dx * c + dy * n, y: playerComp.height - 6 - dx * n + dy * c };
      }
      function fromComp(team, px, py) {
        const ox = team === 'player' ? playerX : enemyX, pose = getRestPose(ox, team);
        const a = isTeamWarRig(team) ? pose.slope : 0, c = Math.cos(a), n = Math.sin(a), lx = px - playerComp.width / 2, ly = py - playerComp.height + 6;
        return { x: ox + lx * c - ly * n, y: pose.y + lx * n + ly * c };
      }
      // How far a brick is from a point of the picture (0 = on it).
      function brickOff(q, at) {
        if (!q.box) {
          const xs = q.pts.map((v) => v.x), ys = q.pts.map((v) => v.y);
          q.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        }
        const [x0, y0, x1, y1] = q.box;
        return Math.hypot(Math.max(0, x0 - at.x, at.x - x1), Math.max(0, y0 - at.y, at.y - y1));
      }
      // Is this brick still up? (a castle's loose bits fall too, and its towers are slimmer than their frame)
      function brickUp(b, q) {
        if (!b.alive || q.gone) return false;
        if (isTeamWarRig(b.owner)) return true;
        brickOff(q, q.pts[0]);
        const [x0, y0, x1, y1] = q.box, out = castleOutline[b.owner], open = holeGrid[b.owner];
        for (const [u, v] of [[0.5, 0.5], [0.25, 0.3], [0.75, 0.3], [0.25, 0.7], [0.75, 0.7]]) {
          const i = Math.floor((y0 + (y1 - y0) * v) * 0.25) * FLOOD_W + Math.floor((x0 + (x1 - x0) * u) * 0.25);
          if (out[i] === 1 && open[i] === 0) return true;
        }
        return false;
      }
      // Does something of this block's front stand within r of a world point?
      function frontNear(b, x, y, r) {
        if (!b.bricks) return true;
        const at = toComp(b.owner, x, y);
        return b.bricks.some((q) => brickOff(q, at) <= r && brickUp(b, q));
      }
      // A world point in an opening: bricks fell out there and none is left.
      function openAt(team, x, y) {
        const at = toComp(team, x, y);
        let gone = false;
        for (const b of blocks) {
          if (b.owner !== team || !b.bricks) continue;
          for (const q of b.bricks) if (brickOff(q, at) === 0) { if (brickUp(b, q)) return false; gone = true; }
        }
        return gone;
      }
      // The standing part of a block nearest its middle (its middle, while the front is whole).
      function woodSpot(b) {
        if (!b.bricks) return { x: b.x, y: b.y };
        const at = toComp(b.owner, b.x, b.y);
        let best = null, bd = Infinity;
        for (const q of b.bricks) {
          const d = brickOff(q, at);
          if (d < bd && brickUp(b, q)) { bd = d; best = q; }
        }
        return best ? fromComp(b.owner, (best.box[0] + best.box[2]) / 2, (best.box[1] + best.box[3]) / 2) : { x: b.x, y: b.y };
      }
      // Can a shot get at this hero, or does its wall still cover it?
      function heroOpen(u) {
        const w = blocks.find((b) => b.owner === u.owner && b.col === u.col && b.row === u.row);
        if (!w || !w.alive || w.hiddenByHole || u.exposedByHole) return true;
        return isTeamWarRig(u.owner) && openAt(u.owner, u.x, u.y - 10);
      }
      const SHOT_R = 9; // how close a shot has to pass to a broken front's bricks to hit them
      // Does a shot here touch this piece? Boxes by their size, a wing or tower by its own picture
      // (so nothing stops in the empty air under a wing or beside a slim tower).
      function touchesBlock(b, x, y) {
        if (!touchesArea(b, x, y)) return false;
        if (b.bricks) return frontNear(b, x, y, SHOT_R);
        // (a tower's picture belongs to all its floors: what fell out of another floor is open here too)
        const tower = (o) => o.rigPart === 'tower' || isHiddenRigBox(o);
        if (!isTeamWarRig(b.owner) || !tower(b)) return true;
        const at = toComp(b.owner, x, y);
        const floors = blocks.filter((o) => o !== b && o.owner === b.owner && o.col === b.col && o.bricks && tower(o));
        return !floors.some((o) => o.bricks.some((q) => brickOff(q, at) === 0 && !brickUp(o, q)));
      }
      function touchesArea(b, x, y) {
        const rig = isTeamWarRig(b.owner);
        const inBox = Math.abs(x - b.x) < b.w * 0.52 + 12 && Math.abs(y - b.y) < b.h * 0.52 + 12;
        if (!rig) return inBox;
        if (b.rigPart === 'wing') return insideRigArt(b, x, y, 10) && onWingArt(b, x, y, 10);
        if (b.rigPart === 'tower' || isHiddenRigBox(b)) return insideRigArt(b, x, y, 10);
        return inBox || insideRigArt(b, x, y, 10);
      }
      // Area of one wall / box in its team's comp canvas.
      function getBlockCompRect(b) {
        const W = playerComp.width, H = playerComp.height;
        if (isTeamWarRig(b.owner) && b.rigPart && b.rigPart !== 'box') {
          // A tower / wing seat repaints its whole tower or wing.
          const { G, top, k, rigH, rigW } = getRigDims(b.owner);
          let ax, ay, aw, ah;
          if (b.rigPart === 'tower') {
            const o = rigCapOrigin(b.owner, b.col);
            ax = o.x; ay = o.y; aw = RIG_CAP_GEOM.w; ah = RIG_CAP_GEOM.h;
          } else {
            const W = RIG_WING_GEOM[b.side];
            const wg = getRigDims(b.owner).wings.find((q) => q.side === b.side);
            ax = wg ? wg.wx : 0; ay = G.deckY - G.rows * G.rowStep - W.drop; aw = W.w; ah = W.h;
          }
          let x0 = (W - rigW) / 2 + ax * k;
          if (b.owner === 'enemy') x0 = W - x0 - aw * k;
          const y0 = H - rigH + (top + ay) * k;
          return { x0, x1: x0 + aw * k, y0, y1: y0 + ah * k, push: 1.5 };
        }
        if (isTeamWarRig(b.owner)) {
          const { G, top, k, rigH, rigW } = getRigDims(b.owner);
          const w = G.boxW * k;
          let x0 = (W - rigW) / 2 + (G.col0X + rigVC(b.owner, b.col, b.row) * G.colStep) * k;
          if (b.owner === 'enemy') x0 = W - x0 - w;
          const y1 = H - rigH + (top + G.deckY - b.row * G.rowStep) * k;
          const covered = blocks.some((o) => o !== b && (o.alive || o.carving) && o.owner === b.owner && o.col === b.col && o.row > b.row);
          const extra = covered ? 0 : Math.max(0, G.topH - G.boxH) * k;
          return { x0, x1: x0 + w, y0: y1 - G.boxH * k - extra, y1, push: 1.5 };
        }
        const { drawW, hullH } = getCastleDrawSize(b.owner);
        const [lo, hi] = getCastleRowSpan(b.owner, b.row, b.col);
        const C = getCastleCol(b.owner, b.col, b.row);
        const ox = (W - drawW) / 2;
        const base = H - hullH + 3;
        const near = (dc, dr) => blocks.some((o) => o.owner === b.owner && o.col === b.col + dc && o.row === b.row + dr);
        // (a battlement on it stands before the foot of the floor above)
        const open = !near(0, 1) || !!castlePlace(b.owner, b.col, b.row).front;
        return {
          x0: ox + C.x0 - (near(-1, 0) || castleFrontDome(b, -1) ? 0 : 14),
          x1: ox + C.x1 + (near(1, 0) || castleFrontDome(b, 1) ? 0 : 14),
          y0: base - hi - (open ? 10 : 0),
          y1: base - lo + (b.row === 0 ? 10 : 0),
          push: 6,
        };
      }

      // The blocks right above (dir 1) or under (-1) a castle block. Floors are centred, so there can
      // be two of them, each over half of it.
      function castleTouching(b, dir) {
        const C = getCastleCol(b.owner, b.col, b.row);
        return blocks.filter((o) => {
          if (o.owner !== b.owner || o.row !== b.row + dir) return false;
          const D = getCastleCol(b.owner, o.col, o.row);
          return Math.min(C.x1, D.x1) - Math.max(C.x0, D.x0) > 1;
        });
      }

      // The standing dome of the floor below that stands in front beside an outer block, if any.
      const castleFrontDome = (b, dc) => blocks.find((q) => q.owner === b.owner && q.alive && q.col === b.col + dc && q.row === b.row - 1
        && /^2[04]$/.test(castlePlace(q.owner, q.col, q.row).art) && !blocks.some((n) => n.owner === b.owner && n.col === q.col && n.row === b.row));

      // How far a break may run past a castle block's side towards a standing neighbour: into a wall it
      // is joined to, but only halfway to a tower or dome that stands apart from it.
      function castleTornReach(b, dc) {
        const o = blocks.find((q) => q.owner === b.owner && q.alive && q.col === b.col + dc && q.row === b.row);
        const d = o || castleFrontDome(b, dc);
        if (!d) return 11;
        const C = getCastleCol(b.owner, b.col, b.row), D = getCastleCol(b.owner, d.col, d.row);
        const gap = dc < 0 ? C.x0 - D.x1 : D.x0 - C.x1;
        if (!o) return Math.max(-3, Math.min(10, gap));
        return gap > 1 ? gap / 2 - 2 : 11;
      }

      // Brick courses of one castle wall. Where the neighbour still stands the edge is left torn
      // (some bricks stay, some are ripped out of it); next to a broken wall it overlaps, so no
      // strip is left standing between two openings.
      function castleWallChunks(b, R) {
        const pick = (a) => a[Math.floor(Math.random() * a.length)];
        const open = (o) => !o || !o.alive;
        const side = (dc) => (b.col + dc < 0 || b.col + dc >= CASTLE_COL_COUNT ? true : open(blocks.find((o) => o.owner === b.owner && o.col === b.col + dc && o.row === b.row)));
        const openL = side(-1), openR = side(1), openUp = castleTouching(b, 1).every(open), openDn = castleTouching(b, -1).every(open);
        const ny = Math.max(3, Math.round((R.y1 - R.y0) / 11.5));
        const ch = (R.y1 - R.y0) / ny;
        const reachL = castleTornReach(b, -1), reachR = castleTornReach(b, 1);
        const out = [];
        for (let j = 0; j < ny; j++) {
          const l = R.x0 - (reachL < 11 ? reachL : openL ? 12 : pick([-11, -7, -3, 1, 5, 8]));
          const e = R.x1 + (reachR < 11 ? reachR : openR ? 12 : pick([-11, -7, -3, 1, 5, 8]));
          const xs = [l];
          for (let x = l + 10 + Math.random() * 14; x < e - 12; x += 20 + Math.random() * 10) xs.push(x);
          xs.push(e);
          for (let i = 0; i < xs.length - 1; i++) {
            let t = R.y0 + j * ch;
            let u = t + ch;
            if (j === 0) t += openUp ? -8 : pick([-5, 0, 4, 8]);
            if (j === ny - 1) u += openDn ? 8 : pick([-11, -7, -3, 2]);
            if (u - t < 2) continue;
            const q = (k) => (Math.random() - 0.5) * k;
            out.push([
              { x: xs[i] + q(4), y: t + q(2.4) }, { x: xs[i + 1] + q(4), y: t + q(2.4) },
              { x: xs[i + 1] + q(4), y: u + q(2.4) }, { x: xs[i] + q(4), y: u + q(2.4) },
            ]);
          }
        }
        return out;
      }

      // --- Walls come apart bit by bit ---
      // One throw (all its arrows, pieces, flames and bites together) never takes a whole wall or a big
      // part of the side, and brings down one block that was already broken into (two on a big castle
      // / tank). The limits are soft: what a hit takes gets nearer to them the harder it is, but a
      // stronger hero, a higher hero level and a weaker block always count for more.
      const wallShare = (lvl) => 0.75 + 0.05 * (Math.max(1, Math.min(5, lvl || 1)) - 1); // of one block
      const THROW_SIDE_SHARE = 0.3; // of all the HP of that side's blocks
      const softCap = (raw, cap) => (raw * cap) / (raw + cap);
      const breaksMax = (team) => (blocks.filter((o) => o.owner === team).length >= 14 ? 2 : 1);
      let sideRaw = 0; // what this throw did to the blocks before the side's limit...
      let sideHurt = 0; // ...and what it has really taken off them so far
      let throwLvl = 1; // level of the hero that threw
      let throwNo = 0;
      let noFire = false; // a solid object is landing: walls break without a fireball
      let throwBreaks = 0;
      function newThrow(lvl) { throwNo++; throwBreaks = 0; sideRaw = 0; sideHurt = 0; throwLvl = lvl || 1; }
      // The part of a hit this block takes.
      function wallDmg(b, dmg) {
        if (b.hurtThrow !== throwNo) { b.hurtThrow = throwNo; b.hpWas = b.hp; b.hurtRaw = 0; b.hurtSum = 0; }
        b.hurtRaw += Math.max(0, dmg);
        const sum = softCap(b.hurtRaw, b.maxHp * wallShare(throwLvl));
        sideRaw += sum - b.hurtSum;
        b.hurtSum = sum;
        let all = 0;
        for (const o of blocks) if (o.owner === b.owner) all += o.maxHp;
        const d = Math.max(0, Math.round(softCap(sideRaw, all * THROW_SIDE_SHARE)) - sideHurt);
        sideHurt += d;
        return d;
      }
      // Badly broken, but still up (never with more HP than it had before this throw).
      const holdOn = (b) => { b.hp = Math.max(1, Math.min(b.hurtThrow === throwNo ? b.hpWas : Infinity, Math.round(b.maxHp * 0.08))); };
      // A wall that was on its last bricks before this throw: any blast that reaches it brings it down.
      const onItsLast = (b) => b.hurtThrow === throwNo && b.hpWas <= b.maxHp * 0.1;

      // The bricks a damaged block has lost: as much of its front is open as HP is gone, from where it
      // was hit, brick by brick. The rest falls when it breaks (see dismantleBlock).
      const OPEN_SHARE = 0.85; // of a block's front, with (almost) no HP left
      function wallBricks(b) {
        if (b.bricks) return b.bricks;
        const rig = isTeamWarRig(b.owner);
        const tower = rig && (b.rigPart === 'tower' || isHiddenRigBox(b));
        const R = getBlockCompRect(tower ? { ...b, rigPart: 'tower' } : b);
        // (a top box carries a battlement above its own top: that crumbles too)
        const roofY = R.y0;
        if (rig && !tower && b.rigPart !== 'wing' && (getRigDims(b.owner).parapets || {})[b.col + ',' + b.row]) R.y0 -= 45 * getRigDims(b.owner).k;
        let quads = rig ? rigWallChunks(b, R) : castleWallChunks(b, R);
        if (tower) {
          // (a tower's picture is one piece: each of its blocks loses bricks round its own seat)
          const at = compPoint(b.owner, b.x, b.y);
          quads = quads.filter((q) => Math.abs((q[0].y + q[2].y) / 2 - at.y) < b.h * 0.6);
        }
        b.bricks = quads.map((pts) => ({ pts, gone: false, open: rig && !tower && b.rigPart !== 'wing' && (pts[0].y + pts[2].y) / 2 < roofY + 4 }));
        return b.bricks;
      }
      function compPoint(team, x, y) {
        const cx = team === 'player' ? playerX : enemyX;
        return { x: playerComp.width / 2 + x - cx, y: playerComp.height - 6 + y - getRestPose(cx, team).y };
      }
      function crumble(b) {
        const all = wallBricks(b);
        const want = Math.round(all.length * OPEN_SHARE * (1 - Math.max(0, b.hp) / b.maxHp)) - all.filter((q) => q.gone).length;
        if (want <= 0) return;
        const melt = b.meltAt !== undefined && nowSec - b.meltAt < 4;
        const [dx, dy] = b.hitAt || [0, 0];
        const h = compPoint(b.owner, b.x + dx, b.y + dy);
        const list = all.filter((q) => !q.gone).map((q) => {
          const mx = (q.pts[0].x + q.pts[2].x) / 2, my = (q.pts[0].y + q.pts[2].y) / 2;
          return { q, d: melt ? my + Math.random() * 6 : Math.hypot(mx - h.x, my - h.y) + Math.random() * 9, ux: mx - h.x - (b.hurtDir || 0) * 45, uy: my - h.y };
        }).sort((a, c) => a.d - c.d).slice(0, want);
        // Above the roof line no back wall holds them: what stands on nothing comes down as well.
        const out = new Set(list.map((c) => c.q));
        const span = (q) => [Math.min(q.pts[0].x, q.pts[3].x), Math.max(q.pts[1].x, q.pts[2].x)];
        const loose = all.filter((q) => q.open && !q.gone && !out.has(q)).sort((a, c) => c.pts[0].y - a.pts[0].y);
        for (const q of loose) {
          const [l, r] = span(q), foot = q.pts[2].y;
          const held = all.some((u) => {
            if (u === q || u.gone || out.has(u) || Math.abs(u.pts[0].y - foot) > 9) return false;
            const [ul, ur] = span(u);
            return Math.min(r, ur) - Math.max(l, ul) > (r - l) * 0.3;
          });
          if (held) continue;
          out.add(q);
          list.push({ q, ux: (l + r) / 2 - h.x, uy: q.pts[0].y - h.y });
        }
        const secs = Math.min(0.5, list.length * 0.045);
        // Bricks are heard as they fall: once per hit, now and then while a fire eats a few at a
        // time, and not over the crack of a wall that came down in the same hit.
        if (b.alive && !winner && nowSec - crackAt > 0.25 && nowSec - crumbleAt > (list.length > 1 ? 0.3 : 0.7)) {
          crumbleAt = nowSec;
          sfx('crumble_' + wallKind(b));
        }
        list.forEach((c, i) => {
          c.q.gone = true;
          carves.push({ team: b.owner, at: carveClock + 0.03 + secs * (i / list.length), pts: c.q.pts, block: null, own: b, keep: true, chunk: melt ? null : { ux: c.ux, uy: c.uy }, melt });
        });
      }
      function updateCrumbles() {
        for (const b of blocks) {
          if (!b.alive || b.hp >= b.maxHp || b.crumbHp === b.hp) continue;
          b.crumbHp = b.hp;
          crumble(b);
        }
      }

      // --- What holds what up ---
      // A block stands on the ones right under it (a side wing hangs on the box beside it). When one
      // of those breaks, the block above is not hurt: the brick back wall holds it. As long as a
      // block under it, or a neighbour that stands firm, still holds it, it stays as it is. Only one
      // with nothing left to hold it is loose: it loses collapseDamagePct of its HP after every
      // later throw at that side, bricks dropping from its foot, until it comes down.
      function under(b) { // every block it was built on, broken or not
        if (!isTeamWarRig(b.owner)) return b.row > 0 ? castleTouching(b, -1) : [];
        const bw = b.w || 40, bh = b.h || 40;
        return blocks.filter((d) => d !== b && d.owner === b.owner && (b.rigPart === 'wing'
          ? d.rigPart === 'box' && Math.abs(b.y - d.y) < bh * 0.6 && Math.abs(b.x - d.x) < bw * 1.5
          : d.rigPart !== 'wing' && b.y < d.y - bh * 0.3 && d.y - b.y < bh * 1.5 && Math.abs(b.x - d.x) < bw * 0.78));
      }
      function nextTo(b) {
        if (b.rigPart === 'wing') return [];
        if (isTeamWarRig(b.owner)) return blocks.filter((o) => o !== b && o.owner === b.owner && o.rigPart !== 'wing' && Math.abs(o.y - b.y) < b.h * 0.4 && Math.abs(o.x - b.x) < b.w * 1.3);
        const C = getCastleCol(b.owner, b.col, b.row);
        return blocks.filter((o) => {
          if (o === b || o.owner !== b.owner || o.row !== b.row) return false;
          const D = getCastleCol(b.owner, o.col, o.row);
          return Math.max(C.x0, D.x0) - Math.min(C.x1, D.x1) < 12;
        });
      }
      // The blocks of a side that nothing holds up any more.
      let looseCache = { player: null, enemy: null };
      function looseBlocks(team) {
        const mine = blocks.filter((b) => b.owner === team);
        const key = mine.map((b) => (b.alive ? 1 : 0)).join('');
        const was = looseCache[team];
        if (was && was.key === key && was.first === mine[0]) return was.loose;
        const firm = new Set();
        const wings = mine.filter((b) => b.rigPart === 'wing');
        const order = mine.filter((b) => b.rigPart !== 'wing').sort((a, b) => a.row - b.row || b.y - a.y);
        for (let k = 0; k < order.length;) {
          const floor = order.filter((b) => b.row === order[k].row);
          k += floor.length;
          const direct = new Set(floor.filter((b) => {
            if (!b.alive) return false;
            const feet = under(b);
            return !feet.length || feet.some((d) => firm.has(d));
          }));
          for (const b of floor) if (b.alive && (direct.has(b) || nextTo(b).some((o) => direct.has(o)))) firm.add(b);
        }
        for (const b of wings) if (b.alive) { const feet = under(b); if (!feet.length || feet.some((d) => firm.has(d))) firm.add(b); }
        const loose = new Set(mine.filter((b) => b.alive && !firm.has(b)));
        looseCache[team] = { key, first: mine[0], loose };
        return loose;
      }
      // Once a throw at this side has played out: what was loose before it crumbles a bit more.
      // Lowest first and one at a time, so a gap eats its way up slowly. True: something is falling.
      let sagNo = 0;
      function sagStep(team) {
        if (sagNo === throwNo || practiceMode || winner) return false;
        sagNo = throwNo;
        const loose = looseBlocks(team);
        for (const b of blocks) if (b.owner === team && !loose.has(b)) b.looseFrom = 0;
        const due = [...loose].filter((b) => b.looseFrom && b.looseFrom < throwNo).sort((a, b) => a.row - b.row || a.hp - b.hp)[0];
        const fresh = [...loose].filter((b) => !b.looseFrom).sort((a, b) => a.row - b.row);
        for (const b of fresh) b.looseFrom = throwNo;
        if (fresh.length) {
          // (one word for all of them, over the middle of the lowest floor that lost its hold)
          const low = fresh.filter((b) => b.row === fresh[0].row);
          floatText({ x: low.reduce((n, b) => n + b.x, 0) / low.length, y: low[0].y - 10, text: 'LOOSE!', color: '#fde047', edge: '#b45309', life: 1.5, maxLife: 1.5, scale: 0.85 });
        }
        if (!due) return false;
        const cut = Math.max(1, Math.round(due.maxHp * collapseDamagePct));
        due.hp -= cut;
        if (due.hp <= 0 && throwBreaks >= breaksMax(team)) holdOn(due); // (enough came down this time)
        due.hitAt = [0, due.h * 0.5]; // (from its foot, where nothing holds it)
        due.hurtDir = 0;
        due.looseFrom = throwNo;
        floatText({ x: due.x, y: due.y, text: '-' + cut, color: '#fde047', edge: '#854d0e', life: 1.1, maxLife: 1.1, scale: 0.7 });
        trails.push({ x: due.x, y: due.y + due.h * 0.5, vx: 0, vy: 20, r: 8, maxR: 30, life: 0.7, maxLife: 0.7, isDust: true, color: '#d6d3d1' });
        screenShake = Math.max(screenShake, 3);
        if (due.hp <= 0) {
          due.hp = 0;
          due.alive = false;
          blocksDestroyed++;
          destroyBlockVisual(due, 0, 1, due.x, due.y + due.h * 0.5);
          dropBareRoof(team, due.x, due.y);
        }
        if (!due.alive) sfxCrack(due); // (still up: its falling bricks are heard, see crumble)
        postImpactTimer = 0;
        resolveHold = due.alive ? 0.9 : 1.6;
        syncStateToRN();
        return true;
      }
      // A rig box breaks like a castle wall: uneven courses of pieces. Where a neighbour still
      // stands the edge is torn (a few bites into it, a few stubs left); next to a broken one it
      // overlaps, so no box outline is ever left standing.
      function rigWallChunks(b, R) {
        const pick = (a) => a[Math.floor(Math.random() * a.length)];
        const bw = R.x1 - R.x0, bh = R.y1 - R.y0;
        const near = (o) => o !== b && o.owner === b.owner && o.alive && o.rigPart === 'box';
        const standsAt = (dx, dy) => blocks.some((o) => near(o) && Math.abs(o.x - (b.x + dx * bw)) < bw * 0.6 && Math.abs(o.y - (b.y + dy * bh)) < bh * 0.6);
        const keepL = standsAt(-1, 0), keepR = standsAt(1, 0), keepUp = standsAt(0, -1) || standsAt(-0.5, -1) || standsAt(0.5, -1);
        const torn = () => pick([-9, -6, -3, 1, 4, 7]);
        const ny = Math.max(3, Math.round(bh / 15));
        const ch = bh / ny;
        const out = [];
        for (let j = 0; j < ny; j++) {
          const l = R.x0 + (keepL ? torn() : -10);
          const e = R.x1 - (keepR ? torn() : -10);
          const xs = [l];
          for (let x = l + 9 + Math.random() * 12; x < e - 10; x += 15 + Math.random() * 12) xs.push(x);
          xs.push(e);
          for (let i = 0; i < xs.length - 1; i++) {
            let t = R.y0 + j * ch;
            let u = t + ch;
            if (j === 0) t += keepUp ? -torn() : -9;
            if (j === ny - 1) u += pick([-4, 0, 3, 6]);
            const q = (k) => (Math.random() - 0.5) * k;
            out.push([
              { x: xs[i] + q(5), y: t + q(3) }, { x: xs[i + 1] + q(5), y: t + q(3) },
              { x: xs[i + 1] + q(5), y: u + q(3) }, { x: xs[i] + q(5), y: u + q(3) },
            ]);
          }
        }
        return out;
      }

      // Queue a wall's break-up: bricks (castle) or panels (rig box), nearest to the hit first.
      function dismantleBlock(b, hitX, hitY, delay) {
        const { x: hx, y: hy } = compPoint(b.owner, hitX, hitY);
        const list = wallBricks(b).filter((q) => !q.gone).map(({ pts }) => {
          const mx = (pts[0].x + pts[2].x) / 2, my = (pts[0].y + pts[2].y) / 2;
          return { pts, d: Math.hypot(mx - hx, my - hy) + Math.random() * 18, ux: mx - hx, uy: my - hy };
        });
        list.sort((p, q) => p.d - q.d);
        b.carving = true;
        list.forEach((c, i) => {
          carves.push({ team: b.owner, at: carveClock + delay + 0.04 + 0.85 * (i / Math.max(1, list.length - 1)), pts: c.pts, block: b, keep: true, chunk: list.length < 18 || i % 2 === 0 ? { ux: c.ux, uy: c.uy } : null });
        });
      }

      // One falling piece, cut from the wall exactly where the chunk was.
      function spawnChunk(team, pts, ux, uy) {
        const comp = team === 'player' ? playerComp : enemyComp;
        const xs = pts.map((q) => q.x), ys = pts.map((q) => q.y);
        const x0 = Math.max(0, Math.floor(Math.min(...xs))), x1 = Math.min(comp.width, Math.ceil(Math.max(...xs)));
        const y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(comp.height, Math.ceil(Math.max(...ys)));
        const w = x1 - x0, h = y1 - y0;
        if (w < 3 || h < 3) return;
        const gx = Math.floor((x0 + w / 2) * 0.25), gyy = Math.floor((y0 + h / 2) * 0.25);
        if (holeGrid[team][gyy * FLOOD_W + gx]) return; // already open there: nothing to drop
        // Castle bricks are drawn straight from the castle's front picture: nothing to copy.
        const layers = isTeamWarRig(team) ? null : castleLayers[team];
        const sc = layers ? null : getPooledCanvas(w, h);
        if (sc) {
        const g = sc.getContext('2d');
        g.clearRect(0, 0, w, h);
        g.save();
        g.beginPath();
        pts.forEach((q, i) => (i ? g.lineTo(q.x - x0, q.y - y0) : g.moveTo(q.x - x0, q.y - y0)));
        g.closePath();
        g.clip();
        g.drawImage(comp, -x0, -y0);
        g.restore();
        }
        if (textureShards.length >= MAX_SHARDS) {
          const old = textureShards.shift();
          if (old) releasePooledCanvas(old.canvas);
        }
        const cx = team === 'player' ? playerX : enemyX;
        const x = cx - comp.width / 2 + x0 + w / 2;
        const y = getRestPose(cx, team).y - comp.height + 6 + y0 + h / 2;
        textureShards.push({
          canvas: sc, src: layers && layers.front, sx: layers ? x0 : 0, sy: layers ? y0 : 0, x, y, w, h,
          vx: Math.max(-90, Math.min(90, ux * 1.1)) + (Math.random() - 0.5) * 70,
          vy: -30 - Math.random() * 70 + Math.min(0, uy * 0.5),
          rot: 0, vr: (Math.random() - 0.5) * 5, life: 1.5,
        });
        if (Math.random() < 0.4) {
          trails.push({
            x, y, vx: (Math.random() - 0.5) * 40, vy: -12 - Math.random() * 22,
            r: 8, maxR: 26, life: 0.7, maxLife: 0.7, isDust: true, color: '#a8a29e',
          });
        }
      }

      // The opening a broken wall leaves: never a clean box. Towards a wall still standing the edge
      // is torn brick by brick (some bricks stay, some are bitten out of the neighbour) and the
      // corner between two standing walls is knocked off; towards an opening it overlaps, so the
      // two holes join without a seam. Seeded by the wall, so it is the same shape every redraw.
      function brokenWallOutline(b, x0, y0, x1, y1, openL, openR, openUp, openDn) {
        let rs = ((b.col + 3) * 97 + (b.row + 5) * 57 + (b.owner === 'player' ? 13 : 29)) % 233280;
        const rnd = () => { rs = (rs * 9301 + 49297) % 233280; return rs / 233280; };
        // outward push of an edge: an open side only a little more, a torn side jumps in and out
        const tornSide = () => -6 + rnd() * 20;
        const openSide = () => rnd() * 5;
        const chip = (a, c) => (!a && !c ? 9 + rnd() * 11 : 0);
        const cTL = chip(openUp, openL), cTR = chip(openUp, openR), cBR = chip(openDn, openR), cBL = chip(openDn, openL);
        const out = [];
        // top, left to right
        for (let x = x0 + cTL; x < x1 - cTR; x += 11 + rnd() * 9) out.push({ x, y: y0 - (openUp ? openSide() : tornSide()) });
        out.push({ x: x1 - cTR, y: y0 - (openUp ? openSide() : tornSide() * 0.5) });
        // right side, top to bottom: brick courses step in and out
        for (let y = y0 + cTR; y < y1 - cBR; y += 10 + rnd() * 5) {
          const d = openR ? openSide() : tornSide();
          out.push({ x: x1 + d, y }, { x: x1 + d, y: Math.min(y1 - cBR, y + 9) });
        }
        out.push({ x: x1 - cBR * 0.2, y: y1 - cBR });
        // bottom, right to left
        for (let x = x1 - cBR; x > x0 + cBL; x -= 11 + rnd() * 9) out.push({ x, y: y1 + (openDn ? openSide() : tornSide()) });
        out.push({ x: x0 + cBL, y: y1 + (openDn ? openSide() : tornSide() * 0.5) });
        // left side, bottom to top
        for (let y = y1 - cBL; y > y0 + cTL; y -= 10 + rnd() * 5) {
          const d = openL ? openSide() : tornSide();
          out.push({ x: x0 - d, y }, { x: x0 - d, y: Math.max(y0 + cTL, y - 9) });
        }
        out.push({ x: x0 + cTL * 0.2, y: y0 + cTL });
        return out;
      }

      // Finished broken walls are opened completely: everything inside them goes, including the
      // joints to other broken walls. Only a few torn bricks stay along a wall still standing.
      function clearBrokenWalls(team, g) {
        const own = blocks.filter((b) => b.owner === team);
        const gone = (o) => !o || (!o.alive && !o.carving);
        // one area per finished wall replaces all its single bricks
        holePolys[team] = holePolys[team].filter((h) => !h.core && ![h.block, h.own].some((o) => o && !o.alive && !o.carving));
        for (const b of own) {
          if (b.alive || b.carving) continue;
          const R = getBlockCompRect(b);
          const up = castleTouching(b, 1).every(gone), down = castleTouching(b, -1).every(gone);
          const side = (c) => c < 0 || c >= CASTLE_COL_COUNT || gone(own.find((o) => o.col === c && o.row === b.row));
          const reachL = castleTornReach(b, -1), reachR = castleTornReach(b, 1);
          const x0 = R.x0 + (reachL < 11 ? 5 - reachL : side(b.col - 1) ? -12 : 7); // (an open edge is up to 5 px further out)
          const x1 = R.x1 + (reachR < 11 ? reachR - 5 : side(b.col + 1) ? 12 : -7);
          const y0 = R.y0 + (up ? -12 : 7);
          const y1 = R.y1 + (down ? 12 : -7);
          const pts = brokenWallOutline(b, x0, y0, x1, y1, side(b.col - 1) || reachL < 11, side(b.col + 1) || reachR < 11, up, down);
          g.beginPath();
          pts.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
          g.closePath();
          g.fill();
          markHoleGrid(team, pts);
          holePolys[team].push({ block: b, core: true, pts: pts.map((q) => ({ x: q.x - playerComp.width / 2, y: q.y - playerComp.height + 6 })) });
        }
      }

      // --- War rig: how a box breaks ---
      // Its front armour comes apart in a few solid pieces that start exactly where the box was,
      // let go one after the other from the point of impact, and fly off. (It used to be eaten away
      // in small bites cut out of the live picture: slow on phones, and it looked torn, not broken.)
      let rigBreaks = []; // { b, at, hitX, hitY, dirX, dirY }
      let lastCaps = { player: null, enemy: null };
      // Towers that fell (col -> cap kind): a broken brick stump stays where each stood.
      let fallenCaps = { player: {}, enemy: {} };
      // A broken piece of castle art: what stays (keep: the bottom 'frac' of it, ragged on top,
      // as a dark brick back wall in the art's own outline) or what flies off (the rest).
      // Made at the art's own size; 'k' is art px per world px (for the brick size).
      function rigRuinArt(img, frac, seed, keep, k) {
        const key = 'ruin|' + (img.src || '').length + '|' + img.naturalWidth + '|' + frac + '|' + seed + '|' + keep;
        if (sprites[key]) return sprites[key];
        const w = img.naturalWidth, h = img.naturalHeight;
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        if (keep) {
          // brick back wall in the art's outline, a little shaded at the edges
          g.globalCompositeOperation = 'source-atop';
          g.save();
          g.scale(k, k);
          g.fillStyle = getRigBrickPattern(g);
          g.fillRect(0, 0, w / k, h / k);
          g.restore();
          g.fillStyle = 'rgba(0,0,0,0.18)';
          g.fillRect(0, 0, w, h);
        }
        if (keep && frac >= 1) {
          // the back wall never breaks: the whole outline stays, as brick
          sprites[key] = c;
          return c;
        }
        // ragged break line across the art
        let rs = seed * 9301 + 49297;
        const rnd = () => { rs = (rs * 9301 + 49297) % 233280; return rs / 233280; };
        const y0 = h * (1 - frac);
        g.globalCompositeOperation = keep ? 'destination-in' : 'destination-out';
        g.beginPath();
        g.moveTo(-2, h + 2);
        const n = 9;
        for (let i = 0; i <= n; i++) g.lineTo((w * i) / n, y0 + (rnd() - 0.5) * h * 0.16 + (i % 2 ? h * 0.05 : -h * 0.03));
        g.lineTo(w + 2, h + 2);
        g.closePath();
        g.fillStyle = '#000';
        g.fill();
        if (keep) {
          // a burnt rim along the break
          g.globalCompositeOperation = 'source-atop';
          g.strokeStyle = 'rgba(20,12,8,0.85)';
          g.lineWidth = Math.max(2, 3 * k);
          g.stroke();
        }
        sprites[key] = c;
        return c;
      }
      const boxArtKey = (b) => rigBoxKey(b.owner, b.rigMat, b.col, b.row);
      const isTopBox = (b) => {
        for (let r = b.row + 1; r < RIG_GEOM.rows; r++) {
          const o = blockAt(b.owner, b.col, r);
          if (o && (o.alive || o.carving)) return false;
        }
        return !(lastCaps[b.owner] && lastCaps[b.owner][b.col]);
      };
      // The n pieces of one box, side by side in one ready picture.
      function boxShards(b, n) {
        const top = isTopBox(b);
        const art = boxArtKey(b, top);
        const key = 'bs' + n + art + b.owner;
        if (sprites[key]) return sprites[key];
        const img = rigPartImgs[art];
        if (!img) return null;
        const k = getRigDims(b.owner).k;
        const w = RIG_GEOM.boxW * k, h = (top ? RIG_GEOM.topH : RIG_GEOM.boxH) * k;
        const nx = 2, ny = n / 2, res = 2.5;
        const jit = (q) => { const v = Math.sin(q * 91.7 + n * 13.1) * 43758.5; return v - Math.floor(v) - 0.5; };
        const pt = (i, j) => [
          (w * i) / nx + (i > 0 && i < nx ? jit(i * 7 + j * 3 + 1) * w * 0.3 : 0),
          (h * j) / ny + (j > 0 && j < ny ? jit(i * 5 + j * 11 + 2) * h * 0.2 : 0),
        ];
        // a cracked edge: both pieces that share it get the same points
        const edge = (p, q, seed) => [1 / 3, 2 / 3].map((t, i) => [
          p[0] + (q[0] - p[0]) * t + jit(seed + i * 17) * (Math.abs(q[1] - p[1]) > Math.abs(q[0] - p[0]) ? 9 : 2),
          p[1] + (q[1] - p[1]) * t + jit(seed + i * 23 + 5) * (Math.abs(q[1] - p[1]) > Math.abs(q[0] - p[0]) ? 2 : 9),
        ]);
        const hor = (i, j) => (j === 0 || j === ny ? [] : edge(pt(i, j), pt(i + 1, j), i * 31 + j * 57));
        const ver = (i, j) => (i === 0 || i === nx ? [] : edge(pt(i, j), pt(i, j + 1), i * 43 + j * 71 + 9));
        const parts = [];
        let wide = 0;
        for (let j = 0; j < ny; j++) {
          for (let i = 0; i < nx; i++) {
            const pts = [pt(i, j), ...hor(i, j), pt(i + 1, j), ...ver(i + 1, j), pt(i + 1, j + 1), ...hor(i, j + 1).reverse(), pt(i, j + 1), ...ver(i, j).reverse()];
            const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
            const x = Math.min(...xs) - 1, y = Math.min(...ys) - 1;
            const pw = Math.max(...xs) + 1 - x, ph = Math.max(...ys) + 1 - y;
            parts.push({ pts, x, y, w: pw, h: ph, at: wide });
            wide += Math.ceil(pw) + 1;
          }
        }
        const c = document.createElement('canvas');
        c.width = Math.ceil(wide * res);
        c.height = Math.ceil(Math.max(...parts.map((q) => q.h)) * res);
        const g = c.getContext('2d');
        for (const q of parts) {
          g.save();
          g.scale(res, res);
          g.translate(q.at - q.x, -q.y);
          g.beginPath();
          q.pts.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])));
          g.closePath();
          g.save();
          g.clip();
          if (b.owner === 'enemy') { g.translate(w, 0); g.scale(-1, 1); }
          g.drawImage(img, 0, 0, w, h);
          g.restore();
          g.lineWidth = 2;
          g.lineJoin = 'round';
          g.strokeStyle = 'rgba(24, 13, 8, 0.8)'; // burnt rim
          g.stroke();
          g.restore();
        }
        sprites[key] = { c, res, parts, up: h - RIG_GEOM.boxH * k };
        return sprites[key];
      }
      // A tower cut into jagged pieces (same cracks as a box), so it crumbles instead of falling
      // off in one block. Pieces keep only the tower's own pixels (no rim drawn in the air).
      function capShards(team, capKey, img, w, h) {
        const ny = Math.max(4, Math.min(8, Math.round((h / w) * 3)));
        const nx = 3;
        const key = 'cs' + capKey + team + Math.round(w);
        if (sprites[key]) return sprites[key];
        const res = 2;
        const jit = (q) => { const v = Math.sin(q * 77.3 + ny * 17.9) * 43758.5; return v - Math.floor(v) - 0.5; };
        const pt = (i, j) => [
          (w * i) / nx + (i > 0 && i < nx ? jit(i * 7 + j * 3 + 1) * w * 0.18 : 0),
          (h * j) / ny + (j > 0 && j < ny ? jit(i * 5 + j * 11 + 2) * (h / ny) * 0.45 : 0),
        ];
        const edge = (p, q, seed) => [1 / 3, 2 / 3].map((t, i) => [
          p[0] + (q[0] - p[0]) * t + jit(seed + i * 17) * (Math.abs(q[1] - p[1]) > Math.abs(q[0] - p[0]) ? 7 : 2),
          p[1] + (q[1] - p[1]) * t + jit(seed + i * 23 + 5) * (Math.abs(q[1] - p[1]) > Math.abs(q[0] - p[0]) ? 2 : 7),
        ]);
        const hor = (i, j) => (j === 0 || j === ny ? [] : edge(pt(i, j), pt(i + 1, j), i * 31 + j * 57));
        const ver = (i, j) => (i === 0 || i === nx ? [] : edge(pt(i, j), pt(i, j + 1), i * 43 + j * 71 + 9));
        const parts = [];
        let wide = 0;
        for (let j = 0; j < ny; j++) {
          for (let i = 0; i < nx; i++) {
            const pts = [pt(i, j), ...hor(i, j), pt(i + 1, j), ...ver(i + 1, j), pt(i + 1, j + 1), ...hor(i, j + 1).reverse(), pt(i, j + 1), ...ver(i, j).reverse()];
            const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
            const x = Math.min(...xs) - 1, y = Math.min(...ys) - 1;
            const pw = Math.max(...xs) + 1 - x, ph = Math.max(...ys) + 1 - y;
            parts.push({ pts, x, y, w: pw, h: ph, at: wide, j });
            wide += Math.ceil(pw) + 1;
          }
        }
        const c = document.createElement('canvas');
        c.width = Math.ceil(wide * res);
        c.height = Math.ceil(Math.max(...parts.map((q) => q.h)) * res);
        const g = c.getContext('2d');
        const paintTower = () => {
          if (team === 'enemy') { g.translate(w, 0); g.scale(-1, 1); }
          g.drawImage(img, 0, 0, w, h);
        };
        for (const q of parts) {
          g.save();
          g.scale(res, res);
          g.translate(q.at - q.x, -q.y);
          g.beginPath();
          q.pts.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])));
          g.closePath();
          g.clip();
          g.save(); paintTower(); g.restore();
          g.lineWidth = 2.2;
          g.lineJoin = 'round';
          g.strokeStyle = 'rgba(24, 13, 8, 0.75)'; // cracked rim
          g.stroke();
          g.globalCompositeOperation = 'destination-in'; // only where the tower has pixels
          g.save(); paintTower(); g.restore();
          g.restore();
        }
        // pieces with (almost) nothing of the tower in them are not thrown
        const a = g.getImageData(0, 0, c.width, c.height).data;
        const solid = parts.filter((q) => {
          let n = 0;
          const x0 = Math.floor(q.at * res), x1 = Math.min(c.width, Math.ceil((q.at + q.w) * res));
          const y1 = Math.min(c.height, Math.ceil(q.h * res));
          for (let y = 0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) if (a[(y * c.width + x) * 4 + 3] > 40) n++;
          return n > 6;
        });
        sprites[key] = { c, res, parts: solid, up: 0, ny };
        return sprites[key];
      }
      // Puts one piece into the world at the place it has on the box.
      function throwPiece(b, sheet, q, o) {
        if (textureShards.length >= MAX_SHARDS) {
          const old = textureShards.shift();
          if (old) releasePooledCanvas(old.canvas);
        }
        const L = rigBoxLocal(b.owner, b.col, b.row);
        const ox = b.owner === 'player' ? playerX : enemyX;
        const pose = getRestPose(ox, b.owner);
        const lx = L.x + q.x + q.w / 2, ly = L.y - sheet.up + q.y + q.h / 2;
        const cos = Math.cos(pose.slope), sin = Math.sin(pose.slope);
        const k = o.size || 1;
        textureShards.push({
          canvas: null, src: sheet.c, sx: q.at * sheet.res, sy: 0, sw: q.w * sheet.res, sh: q.h * sheet.res,
          x: o.x === undefined ? ox + lx * cos - ly * sin : o.x, y: o.y === undefined ? pose.y + lx * sin + ly * cos : o.y,
          w: q.w * k, h: q.h * k, rot: pose.slope, ...o.move,
        });
      }
      function breakRigBox({ b, hitX, hitY, dirX, dirY, crowd }) {
        const sheet = boxShards(b, crowd ? 4 : 6);
        if (sheet) {
          for (const q of sheet.parts) {
            const L = rigBoxLocal(b.owner, b.col, b.row);
            const px = b.x - L.w / 2 + q.x + q.w / 2, py = b.y - L.h / 2 - sheet.up + q.y + q.h / 2;
            const dx = px - hitX, dy = py - hitY;
            const d = Math.hypot(dx, dy) || 1;
            const push = 70 + 230 * Math.max(0, 1 - d / 150);
            throwPiece(b, sheet, q, { move: {
              hold: Math.min(0.12, d / 900) + Math.random() * 0.03,
              vx: (dx / d) * push + dirX * 130 + (Math.random() - 0.5) * 60,
              vy: (dy / d) * push * 0.6 - 120 - Math.random() * 150,
              vr: (Math.random() - 0.5) * 7 + dirX * 2, life: 1.5 + Math.random() * 0.4,
            } });
          }
        }
        rigMatBurst(b.x, b.y, b.rigMat, dirX, crowd ? 0.5 : 1);
        if (!noFire && explosions.length < 5) explosions.push({ x: b.x, y: b.y, life: 1, age: 0, kind: blastKind, scale: 0.6, small: true });
        // The front is gone: so are its holes. The brick room and the hero behind it stay.
        const R = getBlockCompRect(b);
        (b.owner === 'player' ? playerHoleCtx : enemyHoleCtx).clearRect(R.x0 - 1, R.y0, R.x1 - R.x0 + 2, R.y1 - R.y0 + 1);
        holePolys[b.owner] = holePolys[b.owner].filter((h) => h.own !== b);
        carves = carves.filter((c) => c.own !== b);
        b.carving = false;
        holeVersion++;
      }
      // What a castle piece throws out when it breaks, by its level: wood splinters and sawdust,
      // iron fittings with a few sparks, steel plates in a shower of sparks, brick shards with
      // red dust, stone rubble with grey dust. 'amt' scales it down when many break at once.
      const RIG_BURST = {
        wood:      { bits: ['#9a5b2c', '#7a4520', '#c08a52'], dust: '#a8875f', sparks: 0, n: 9 },
        iron:      { bits: ['#8a5a32', '#5a5d64', '#6e4a2a'], dust: '#8c7a66', sparks: 6, n: 9 },
        steel:     { bits: ['#9aa4b0', '#6b7280', '#c8d0da'], dust: '#9ca3af', sparks: 14, n: 8 },
        ironwood:  { bits: ['#9a5b2c', '#5a5d64', '#7a4520'], dust: '#9a866c', sparks: 6, n: 10 },
        marble:    { bits: ['#e6d3ad', '#c9b088', '#f3e6c8'], dust: '#e0d2b4', sparks: 2, n: 12 },
        brickwood: { bits: ['#b4643e', '#8a5a32', '#d9b98c'], dust: '#b89a7a', sparks: 3, n: 10 },
        brick:     { bits: ['#c27450', '#a85a38', '#e2c49a'], dust: '#cfa985', sparks: 0, n: 11 },
        stone:     { bits: ['#9ca3af', '#6b7280', '#c4c8ce'], dust: '#b8bcc2', sparks: 2, n: 12 },
      };
      function rigMatBurst(x, y, mat, dirX, amt) {
        const B = RIG_BURST[mat] || RIG_BURST.wood;
        const n = Math.max(2, Math.round(B.n * amt));
        for (let i = 0; i < B.bits.length; i++) spawnDebris(x, y, B.bits[i], Math.ceil(n / B.bits.length), dirX * 0.6, -0.9);
        for (let i = 0; i < Math.round(B.sparks * amt) && sparks.length < 110; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 200 + Math.random() * 320;
          sparks.push({ x, y, vx: Math.cos(a) * sp + dirX * 120, vy: Math.sin(a) * sp - 160, life: 0.4, maxLife: 0.4, color: i % 2 ? '#fde68a' : '#fb923c' });
        }
        for (let i = 0; i < Math.max(1, Math.round(3 * amt)); i++) {
          trails.push({
            x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 24,
            vx: (Math.random() - 0.5) * 50 + dirX * 45, vy: -22 - Math.random() * 34,
            r: 14, maxR: 46, life: 0.9, maxLife: 0.9, isDust: true, color: B.dust,
          });
        }
      }
      function updateRigBreaks() {
        if (!rigBreaks.length) return;
        const due = rigBreaks.filter((q) => q.at <= carveClock);
        if (!due.length) return;
        rigBreaks = rigBreaks.filter((q) => q.at > carveClock);
        for (const q of due) breakRigBox(q);
      }
      // A few small bits knocked out of a box that holds.
      function spawnBoxChips(b, x, y, dirX, n) {
        const sheet = boxShards(b, 6);
        if (!sheet) return;
        for (let i = 0; i < n; i++) {
          throwPiece(b, sheet, sheet.parts[(i * 2 + b.col + 1) % sheet.parts.length], { x: x + (Math.random() - 0.5) * 14, y: y + (Math.random() - 0.5) * 14, size: 0.3 + Math.random() * 0.2, move: {
            vx: -dirX * (70 + Math.random() * 170) + (Math.random() - 0.5) * 120, vy: -130 - Math.random() * 170,
            vr: (Math.random() - 0.5) * 14, life: 1.1,
          } });
        }
      }
      // A roof cap whose column no longer carries one is blown off.
      // A wing that breaks: its top half flies off, the rest stays as a broken brick wall.
      function throwWing(b, melt = false) {
        const img = rigPartImgs['wing_' + b.rigMat + '_' + b.side];
        if (!img || !img.naturalWidth) return;
        const W = RIG_WING_GEOM[b.side], k = getRigDims(b.owner).k;
        const rigKey = b.owner === 'player' ? playerRig : enemyRig;
        const flipX = (b.owner === 'player' && RIG_PLAYER_FLIP[rigKey]) || (b.owner === 'enemy' && !RIG_PLAYER_FLIP[rigKey]);
        let top = img; // the front flies off whole; the brick back wall stays
        if (flipX) {
          const c = document.createElement('canvas');
          c.width = top.naturalWidth; c.height = top.naturalHeight;
          const g = c.getContext('2d');
          g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(top, 0, 0);
          top = c;
        }
        const ww = W.w * k, wh = W.h * k;
        const sheet = { c: top, res: (top.naturalWidth || top.width) / ww, up: 0 };
        const away = b.side === 'l' ? -1 : 1;
        throwPiece(b, sheet, { x: 0, y: 0, w: ww, h: wh, at: 0 }, {
          x: b.x, y: b.y - wh * 0.15,
          move: melt ? { hold: 0, vx: 0, vy: 0, vr: 0, life: 9, melt: { delay: 0.1, dur: 1.3 } } : { hold: 0, vx: (flipX ? -away : away) * (90 + Math.random() * 120), vy: -200 - Math.random() * 120, vr: (Math.random() - 0.5) * 5, life: 1.6 },
        });
      }
      function throwCap(team, col, kind) {
        fallenCaps[team][col] = String(kind); // its brick back wall always stays, like a castle room
        if (String(kind).indexOf('|base') >= 0) return; // a lone base breaks like a box
        const full = rigPartImgs['cap_' + String(kind).split('|')[0]];
        let b = null;
        for (let r = 0; r < RIG_GEOM.rows; r++) { const o = blockAt(team, col, r); if (o && (o.alive || o.carving || !b)) b = o; }
        if (!full || !full.naturalWidth || !b) return;
        const C = RIG_CAP_GEOM, k = getRigDims(team).k;
        // The tower's front crumbles: jagged pieces come away from the bottom up and tumble
        // down (the brick back wall stays, see the rig repaint).
        const cw = C.w * k, chh = (full.naturalHeight / full.naturalWidth) * C.w * k;
        const sheet = capShards(team, String(kind).split('|')[0], full, cw, chh);
        const bw = getRigDims(team).G.boxW * k;
        const left = team === 'enemy' ? bw + C.padX * k - cw : -C.padX * k;
        const out = team === 'enemy' ? 1 : -1;
        const melt = blocks.some((o) => o.owner === team && o.col === col && o.meltAt && nowSec - o.meltAt < 1.5);
        // (bricks it had lost before do not fall a second time)
        const floors = blocks.filter((o) => o.owner === team && o.col === col && o.bricks && (o.rigPart === 'tower' || isHiddenRigBox(o)));
        const last = Math.max(...floors.map((o) => o.fellAt || 0));
        const L = rigBoxLocal(team, b.col, b.row);
        const lost = (q) => {
          const x = playerComp.width / 2 + L.x + left + q.x + q.w / 2, y = playerComp.height - 6 + L.y - C.up * k + q.y + q.h / 2;
          return floors.some((o) => o.bricks.some(({ pts, gone }) => (gone || (!o.alive && o.fellAt !== last))
            && x > pts[0].x && x < pts[1].x && y > pts[0].y && y < pts[2].y));
        };
        for (const q of sheet.parts) {
          if (lost(q)) continue;
          if (melt) {
            throwPiece(b, sheet, { x: left + q.x, y: -C.up * k + q.y, w: q.w, h: q.h, at: q.at }, {
              move: { hold: 0, vx: 0, vy: 0, vr: 0, life: 9, melt: { delay: (q.j / sheet.ny) * 0.9, dur: 0.8 } },
            });
            continue;
          }
          const fromBottom = sheet.ny - 1 - q.j;
          const mid = (q.x + q.w / 2) / cw - 0.5; // -0.5 .. 0.5 across the tower
          throwPiece(b, sheet, { x: left + q.x, y: -C.up * k + q.y, w: q.w, h: q.h, at: q.at }, {
            move: {
              hold: 0.03 + fromBottom * 0.06 + Math.random() * 0.05,
              vx: mid * 160 + out * (20 + Math.random() * 70),
              vy: -40 - Math.random() * 90 - q.j * 6,
              vr: (Math.random() - 0.5) * 8,
              life: 1.4 + Math.random() * 0.5,
            },
          });
        }
        rigMatBurst(b.x, b.y - chh * 0.4, b.rigMat || 'wood', out, 0.8);
      }
      function markBoxDirty(b) {
        if (b.rigPart && b.rigPart !== 'box') {
          const R = getBlockCompRect(b);
          markDirty(b.owner, R.x0 - 8, R.y0 - 8, R.x1 + 8, R.y1 + 8);
          return;
        }
        const q = rigBoxLocal(b.owner, b.col, b.row);
        const x = q.x + playerComp.width / 2, y = q.y + playerComp.height - 6;
        markDirty(b.owner, x - 8, y - q.h - 8, x + q.w + 8, y + q.h + 8);
      }
      // The part of area D that has holes in it (null = none): only that needs the torn rim.
      function holeBounds(team, D) {
        if (carves.some((c) => c.team === team)) return D;
        let B = null;
        const ox = playerComp.width / 2, oy = playerComp.height - 6;
        for (const h of holePolys[team]) {
          for (const q of h.pts) {
            const x = q.x + ox, y = q.y + oy;
            if (!B) B = { x0: x, y0: y, x1: x, y1: y };
            else { B.x0 = Math.min(B.x0, x); B.y0 = Math.min(B.y0, y); B.x1 = Math.max(B.x1, x); B.y1 = Math.max(B.y1, y); }
          }
        }
        if (!B) return null;
        B = { x0: Math.max(D.x0, Math.floor(B.x0) - 8), y0: Math.max(D.y0, Math.floor(B.y0) - 8), x1: Math.min(D.x1, Math.ceil(B.x1) + 8), y1: Math.min(D.y1, Math.ceil(B.y1) + 8) };
        return B.x1 > B.x0 && B.y1 > B.y0 ? B : null;
      }

      function updateCarves(dt) {
        carveClock += dt;
        updateRigBreaks();
        updateCrumbles();
        carveTick += dt;
        if (carves.length === 0 || carveTick < 0.04) return; // ~25 steps a second is smooth enough
        carveTick = 0;
        for (const team of ['player', 'enemy']) {
          const due = carves.filter((c) => c.team === team && c.at <= carveClock);
          if (due.length === 0) continue;
          carves = carves.filter((c) => !(c.team === team && c.at <= carveClock));
          lastCarveAt = carveClock;
          const isRig = isTeamWarRig(team);
          const g = team === 'player' ? playerHoleCtx : enemyHoleCtx;
          for (const c of due) if (c.chunk) spawnChunk(team, c.pts, c.chunk.ux, c.chunk.uy);
          g.save();
          if (isRig) { // the tank base never breaks
            g.beginPath();
            g.rect(0, 0, playerComp.width, Math.round(playerComp.height - getRigDims(team).deckUp));
            g.clip();
          }
          g.fillStyle = '#000000';
          g.strokeStyle = '#000000';
          g.lineWidth = isRig ? 2 : 3.5; // closes the hairline between neighbouring chunks
          for (const c of due) {
            g.beginPath();
            c.pts.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
            g.closePath();
            g.fill();
            g.stroke();
            if (!isRig) markHoleGrid(team, c.pts);
            for (const q of c.pts) markDirty(team, q.x - 8, q.y - 8, q.x + 8, q.y + 8);
            if (c.keep) holePolys[team].push({ block: c.block, own: c.own, pts: c.pts.map((q) => ({ x: q.x - playerComp.width / 2, y: q.y - playerComp.height + 6 })) });
          }
          g.restore();
          for (const b of new Set(due.map((c) => c.block).filter(Boolean))) {
            if (carves.some((c) => c.block === b)) continue;
            if (isRig) {
              // The box is gone for good, so its cut-out is no longer needed (the box below may
              // now show its own top here).
              const R = getBlockCompRect(b);
              g.clearRect(R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0);
              holePolys[team] = holePolys[team].filter((h) => h.block !== b && h.own !== b);
              markAllDirty(team); // the box below now shows its own top
            } else {
              const R = getBlockCompRect(b);
              markDirty(team, R.x0 - 28, R.y0 - 28, R.x1 + 28, R.y1 + 28);
            }
            b.carving = false;
            if (!isRig) { g.fillStyle = '#000000'; clearBrokenWalls(team, g); }
          }
          holeVersion++;
          if (!isRig && !carves.some((c) => c.team === team)) islandsDue[team] = 2;
        }
      }
      // Loose bits are cleaned up two frames after the last chunk, when the castle has been
      // redrawn with its new holes.
      const islandsDue = { player: 0, enemy: 0 };
      function updateIslands() {
        for (const team of ['player', 'enemy']) {
          if (!islandsDue[team] || --islandsDue[team] > 0) continue;
          pruneFloatingIslands(team, true);
        }
      }

      // Clip path of the torn openings right in front of one hero (null = none near), so the
      // part of the hero behind a hole shows: a leg, an arm, the face.
      let polyId = 0;
      // What shows of a tank hero through the holes of its box, as one ready picture.
      function drawPeek(u, team, clip, seat, moveBob) {
        const size = heroDrawSize(team);
        if (!u.peekPic || u.peekPic.clip !== clip || Math.abs(u.peekPic.size - size) > 3) {
          const hero = heroSprite('crew_' + u.ammo, team === 'enemy');
          if (!hero) return false;
          const c = document.createElement('canvas');
          const w = size * hero.aspect;
          const res = Math.max(2.5, Math.min(6, viewScale * 2.6 * Math.min(window.devicePixelRatio || 1, renderRes)));
          c.width = Math.max(1, Math.ceil(w * res));
          c.height = Math.max(1, Math.ceil(size * res));
          const g = c.getContext('2d');
          g.scale(c.width / w, c.height / size);
          g.translate(-(seat.lx - w / 2), -(seat.ly + 15 - size));
          g.clip(clip);
          g.drawImage(hero.c, seat.lx - w / 2, seat.ly + 15 - size, w, size);
          u.peekPic = { clip, size, w, c };
        }
        const q = u.peekPic;
        ctx.drawImage(q.c, seat.lx - q.w / 2, seat.ly + 15 - q.size - moveBob, q.w, q.size);
        return true;
      }
      function getHeroPeekClip(u, team, hx, hy) {
        if (u.peekV === holeVersion && u.peekRow === u.row) return u.peekClip;
        u.peekV = holeVersion;
        const near = [];
        for (const h of holePolys[team]) {
          if (!h.box) {
            h.id = ++polyId;
            h.box = [1e9, -1e9, 1e9, -1e9];
            for (const q of h.pts) { h.box[0] = Math.min(h.box[0], q.x); h.box[1] = Math.max(h.box[1], q.x); h.box[2] = Math.min(h.box[2], q.y); h.box[3] = Math.max(h.box[3], q.y); }
          }
          const [x0, x1, y0, y1] = h.box;
          if (x1 < hx - 34 || x0 > hx + 34 || y1 < hy - 52 || y0 > hy + 22) continue;
          near.push(h);
        }
        // The same holes as before: keep the path (and the picture made from it).
        const sig = u.row + '|' + near.map((h) => h.id).join();
        if (u.peekSig === sig) return u.peekClip;
        u.peekSig = sig;
        u.peekRow = u.row;
        u.peekClip = null;
        for (const h of near) {
          if (!u.peekClip) u.peekClip = new Path2D();
          h.pts.forEach((q, i) => (i ? u.peekClip.lineTo(q.x, q.y) : u.peekClip.moveTo(q.x, q.y)));
          u.peekClip.closePath();
        }
        return u.peekClip;
      }

      function pruneFloatingIslands(targetOwner, doIslands) {
        if (doIslands && (!castleArtReady || !floodCtx)) return;
        const isPlayer = targetOwner === 'player';
        const comp = isPlayer ? playerComp : enemyComp;
        const holeCtx = isPlayer ? playerHoleCtx : enemyHoleCtx;
        if (!holeCtx) return;
        if (doIslands) {

        const { hullH } = getCastleDrawSize(targetOwner);
        const hullSeedY = Math.min(FLOOD_H - 2, Math.max(1, Math.floor((comp.height - hullH + 14) * 0.25)));

        // The castle's outline was read once at match start; holes are tracked on the CPU. (Reading
        // the picture back from the GPU here froze the frame on phones.)
        const outline = castleOutline[targetOwner];
        const holesNow = holeGrid[targetOwner];
        const solid = (i) => outline[i] === 1 && holesNow[i] === 0;
        floodVisited.fill(0);
        let head = 0;
        let tail = 0;

        // Seed from all opaque pixels in the hull anchor band
        for (let y = hullSeedY; y < FLOOD_H; y++) {
          const rowOff = y * FLOOD_W;
          for (let x = 0; x < FLOOD_W; x++) {
            const idx = rowOff + x;
            if (solid(idx)) {
              floodVisited[idx] = 1;
              floodQueue[tail++] = idx;
            }
          }
        }

        // A wall still standing is held by the castle's back wall, so it never counts as loose.
        for (const b of blocks) {
          if (!b.alive || b.owner !== targetOwner) continue;
          const R = getBlockCompRect(b);
          const mx = (R.x1 - R.x0) * 0.25, my = (R.y1 - R.y0) * 0.25;
          for (let y = Math.max(0, Math.floor((R.y0 + my) * 0.25)); y <= Math.min(FLOOD_H - 1, (R.y1 - my) * 0.25); y++) {
            for (let x = Math.max(0, Math.floor((R.x0 + mx) * 0.25)); x <= Math.min(FLOOD_W - 1, (R.x1 - mx) * 0.25); x++) {
              const idx = y * FLOOD_W + x;
              if (!floodVisited[idx] && solid(idx)) { floodVisited[idx] = 1; floodQueue[tail++] = idx; }
            }
          }
        }

        while (head < tail) {
          const idx = floodQueue[head++];
          const x = idx % FLOOD_W;
          const y = (idx - x) / FLOOD_W;
          if (x > 0) {
            const n = idx - 1;
            if (!floodVisited[n] && solid(n)) { floodVisited[n] = 1; floodQueue[tail++] = n; }
          }
          if (x < FLOOD_W - 1) {
            const n = idx + 1;
            if (!floodVisited[n] && solid(n)) { floodVisited[n] = 1; floodQueue[tail++] = n; }
          }
          if (y > 0) {
            const n = idx - FLOOD_W;
            if (!floodVisited[n] && solid(n)) { floodVisited[n] = 1; floodQueue[tail++] = n; }
          }
          if (y < FLOOD_H - 1) {
            const n = idx + FLOOD_W;
            if (!floodVisited[n] && solid(n)) { floodVisited[n] = 1; floodQueue[tail++] = n; }
          }
        }

        // Erase any opaque pixels above hullSeedY that are NOT connected to the hull
        holeCtx.save();
        holeCtx.fillStyle = '#000000';
        for (let y = 0; y < hullSeedY; y++) {
          const rowOff = y * FLOOD_W;
          for (let x = 0; x < FLOOD_W; x++) {
            const idx = rowOff + x;
            if (!floodVisited[idx] && solid(idx)) {
              holeCtx.fillRect(x * 4 - 1, y * 4 - 1, 6, 6);
              holeGrid[targetOwner][idx] = 1;
              markDirty(targetOwner, x * 4 - 9, y * 4 - 9, x * 4 + 13, y * 4 + 13);
            }
          }
        }
        holeCtx.restore();
        } // doIslands

        // A wall counts as broken, and the hero behind it as exposed, only where the
        // HOLE MASK actually covers it. (Testing the castle art itself misfired: its
        // see-through windows and arches looked "broken" after the very first hit.)
        const ox = isPlayer ? playerX : enemyX;
        const gy = getGroundY(ox);
        const grid = holeGrid[targetOwner];
        const holeAt = (px, py) => {
          px = Math.round(px); py = Math.round(py);
          if (px < 0 || py < 0 || px >= FLOOD_W || py >= FLOOD_H) return false;
          return grid[py * FLOOD_W + px] === 1;
        };
        const rigQ = CELL_SIZE * 0.25 * 0.32;
        const isRig = isTeamWarRig(targetOwner);
        for (const b of blocks) {
          if (!b.alive || b.owner !== targetOwner) continue;
          const fx = (comp.width / 2 + (b.x - ox)) * 0.25;
          let wallH = b.h, midY = b.y;
          if (!isRig) {
            const [, top, , foot] = castleWall(targetOwner, b.col, b.row);
            wallH = (foot - top) * CASTLE_K;
            midY = b.y + (b.h - wallH) / 2; // (a small tower over it counts in b.h)
          }
          const fy = (comp.height - 6 + (midY - gy)) * 0.25;
          let holes = 0;
          for (let gyi = -1; gyi <= 1; gyi++) {
            for (let gxi = -1; gxi <= 1; gxi++) {
              if (holeAt(fx + gxi * (isRig ? rigQ : b.w * 0.075), fy + gyi * (isRig ? rigQ : wallH * 0.075))) holes++;
            }
          }
          // Most of the room's front is blown away.
          b.hiddenByHole = holes >= 7;
        }
        {
          for (const u of crewUnits) {
            if (!u.alive || u.owner !== targetOwner) continue;
            const fx = (comp.width / 2 + (u.x - ox)) * 0.25;
            const fy = (comp.height - 6 + (u.y - 10 - gy)) * 0.25;
            // Head, chest and both sides of the hero must be open, not just a chip near it.
            let open = 0;
            for (const [dx, dy] of [[0, 0], [-3, 0], [3, 0], [0, -5], [0, 4]]) if (holeAt(fx + dx, fy + dy)) open++;
            u.exposedByHole = open >= 4;
          }
        }
      }

      // Magma: the box does not break, it melts away from the top down. The wall goes in thin
      // strips (no falling chunks), a glowing molten edge runs down it and a lava pool spreads
      // at its foot, then cools.
      let meltDowns = [];
      const MELT_SECS = 1.4;
      function meltBlock(b, delay) {
        const R = getBlockCompRect(b);
        const quads = isTeamWarRig(b.owner) ? rigWallChunks(b, R) : castleWallChunks(b, R);
        const list = quads
          .map((pts) => ({ pts, my: (pts[0].y + pts[2].y) / 2 + (Math.random() - 0.5) * 6 }))
          .sort((p, q) => p.my - q.my);
        b.carving = true;
        list.forEach((c, i) => {
          carves.push({ team: b.owner, at: carveClock + delay + 0.15 + MELT_SECS * (i / Math.max(1, list.length - 1)), pts: c.pts, block: b, keep: true, chunk: null, melt: true });
        });
        meltDowns.push({ x: b.x, y: b.y, w: b.w, h: b.h, t: -delay, owner: b.owner });
        if (meltDowns.length > 12) meltDowns.shift();
      }
      function updateMelts(dt) {
        for (const m of meltDowns) m.t += dt;
        meltDowns = meltDowns.filter((m) => m.t < MELT_SECS + 2.2);
        for (const m of meltDowns) {
          const u = m.t / MELT_SECS;
          if (u < 0 || u > 1) continue;
          const fy = m.y - m.h * 0.5 + m.h * u;
          if (Math.random() < 0.5 && sparks.length < 120) {
            sparks.push({ x: m.x + (Math.random() - 0.5) * m.w * 0.8, y: fy, vx: (Math.random() - 0.5) * 12, vy: 40 + Math.random() * 40, life: 0.45, maxLife: 0.5, color: Math.random() < 0.5 ? '#fb923c' : '#fde047' });
          }
          if (Math.random() < 0.25 && trails.length < 260) {
            trails.push({ x: m.x + (Math.random() - 0.5) * m.w * 0.6, y: fy - 4, vx: (Math.random() - 0.5) * 12, vy: -40 - Math.random() * 20, r: 6, maxR: 22, life: 0.9, maxLife: 0.9, isDust: true, color: 'rgba(241,245,249,0.6)' });
          }
        }
      }
      function drawMelts() {
        if (meltDowns.length === 0) return;
        ctx.save();
        for (const m of meltDowns) {
          const u = Math.max(0, Math.min(1, m.t / MELT_SECS));
          if (m.t < 0) continue;
          const top = m.y - m.h * 0.5, foot = m.y + m.h * 0.5;
          // lava pool at the foot: spreads as it melts, then cools dark and fades
          const cool = Math.max(0, (m.t - MELT_SECS) / 2.2);
          const pw = m.w * (0.3 + 0.75 * u);
          ctx.globalAlpha = 1 - cool;
          ctx.fillStyle = cool > 0 ? 'rgb(' + Math.round(234 - 150 * cool) + ',' + Math.round(88 - 50 * cool) + ',' + Math.round(12 + 10 * cool) + ')' : '#ea580c';
          ctx.beginPath();
          ctx.ellipse(m.x, foot - 2, pw * 0.5, 5 + 3 * u, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(254,240,138,' + 0.8 * (1 - cool) + ')';
          ctx.beginPath();
          ctx.ellipse(m.x - pw * 0.1, foot - 4, pw * 0.22, 2, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          if (u >= 1) continue;
          // the glowing molten edge where it is melting now, with drips running off it
          const fy = top + m.h * u;
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createLinearGradient(0, fy - 10, 0, fy + 12);
          g.addColorStop(0, 'rgba(255,120,20,0)');
          g.addColorStop(0.45, 'rgba(255,190,80,0.85)');
          g.addColorStop(1, 'rgba(255,90,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(m.x - m.w * 0.5, fy - 10, m.w, 22);
          ctx.globalCompositeOperation = 'source-over';
          for (let i = 0; i < 5; i++) {
            const dx = m.x + (i / 4 - 0.5) * m.w * 0.8;
            const len = Math.min(foot - fy, 8 + ((i * 37) % 5) * 5 + 10 * Math.sin(m.t * 3 + i) ** 2);
            ctx.fillStyle = '#f97316';
            ctx.fillRect(dx - 2, fy, 4, len);
            ctx.fillStyle = '#ea580c';
            ctx.beginPath();
            ctx.arc(dx, fy + len, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
      function zigzag(x0, y0, x1, y1, jag) {
        const n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / 22));
        const nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        for (let i = 1; i < n; i++) {
          const k = i / n, off = (Math.random() - 0.5) * jag;
          ctx.lineTo(x0 + (x1 - x0) * k + (nx / L) * off, y0 + (y1 - y0) * k + (ny / L) * off);
        }
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      function thawSide(side) {
        for (const u of crewUnits) {
          if (u.owner !== side || !u.frozen) continue;
          u.frozen = false;
          if (!u.alive) continue;
          // the ice cracks off
          for (let i = 0; i < 10; i++) sparks.push({ x: u.x + (Math.random() - 0.5) * 30, y: u.y - 10 + (Math.random() - 0.5) * 40, vx: (Math.random() - 0.5) * 200, vy: -60 - Math.random() * 140, life: 0.5, maxLife: 0.5, color: i % 2 ? '#f0f9ff' : '#7dd3fc' });
        }
      }
      // A frozen hero sits in a block of ice.
      function drawFrozen() {
        ctx.save();
        for (const u of crewUnits) {
          if (!u.alive || !u.frozen) continue;
          const grow = Math.min(1, (nowSec - (u.frozenAt || 0)) / 0.25);
          const w = 46 * grow, h = 72 * grow, x = u.x - w / 2, y = u.y - 8 - h / 2 - 6;
          const g = ctx.createLinearGradient(x, y, x + w, y + h);
          g.addColorStop(0, 'rgba(224,242,254,0.62)');
          g.addColorStop(0.5, 'rgba(125,211,252,0.42)');
          g.addColorStop(1, 'rgba(56,189,248,0.55)');
          ctx.fillStyle = g;
          ctx.strokeStyle = 'rgba(240,249,255,0.95)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(x + 6, y);
          ctx.lineTo(x + w - 4, y + 3);
          ctx.lineTo(x + w, y + h - 6);
          ctx.lineTo(x + w - 7, y + h);
          ctx.lineTo(x + 3, y + h - 3);
          ctx.lineTo(x, y + 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // shine streaks
          ctx.strokeStyle = 'rgba(255,255,255,0.8)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x + 9, y + 10);
          ctx.lineTo(x + 15, y + h * 0.45);
          ctx.moveTo(x + w - 12, y + h * 0.55);
          ctx.lineTo(x + w - 9, y + h * 0.75);
          ctx.stroke();
          // a soft cold sparkle now and then
          if (Math.random() < 0.04 && sparks.length < 120) sparks.push({ x: x + Math.random() * w, y: y + Math.random() * h, vx: 0, vy: -20, life: 0.4, maxLife: 0.4, color: '#f0f9ff' });
        }
        ctx.restore();
      }
      function drawZaps(dt) {
        for (const z of zaps) z.t += dt;
        zaps = zaps.filter((z) => z.t < z.life);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const z of zaps) {
          if (z.t < 0) continue;
          const a = 1 - z.t / z.life;
          ctx.strokeStyle = 'rgba(' + (z.col || '96,165,250') + ',' + 0.55 * a + ')';
          ctx.lineWidth = 7 * (z.thin || 1);
          zigzag(z.x0, z.y0, z.x1, z.y1, 26 * (z.thin || 1));
          ctx.strokeStyle = 'rgba(240,249,255,' + a + ')';
          ctx.lineWidth = 2.2 * (z.thin || 1);
          zigzag(z.x0, z.y0, z.x1, z.y1, 22 * (z.thin || 1));
        }
        // a shocked hero flickers in blue light with little arcs crackling round it
        for (const u of crewUnits) {
          if (u.shockAt === undefined) continue;
          const t = nowSec - u.shockAt;
          if (t < 0 || t > 0.8) continue;
          const a = 1 - t / 0.8;
          if (Math.random() < 0.75) {
            const g = ctx.createRadialGradient(u.x, u.y - 10, 0, u.x, u.y - 10, 40);
            g.addColorStop(0, 'rgba(191,219,254,' + 0.6 * a + ')');
            g.addColorStop(1, 'rgba(59,130,246,0)');
            ctx.fillStyle = g;
            ctx.fillRect(u.x - 40, u.y - 50, 80, 80);
          }
          ctx.strokeStyle = 'rgba(224,242,254,' + a + ')';
          ctx.lineWidth = 1.6;
          for (let k = 0; k < 3; k++) {
            const ang = Math.random() * Math.PI * 2, r = 14 + Math.random() * 12;
            zigzag(u.x, u.y - 10, u.x + Math.cos(ang) * r, u.y - 10 + Math.sin(ang) * r, 8);
          }
        }
        ctx.restore();
      }
      function icePuff(x, y) {
        trails.push({ x, y, r: 10, maxR: 48, color: 'rgba(186,230,253,0.9)', life: 0.4, maxLife: 0.4, isRing: true });
        fxShards(x, y, ['#dff5ff', '#7cc8f0', '#ffffff'], 7, 300, 0, -1, 11);
        trails.push({ x, y, vx: 0, vy: -20, r: 12, maxR: 40, life: 0.9, maxLife: 0.9, isDust: true, color: 'rgba(224,242,254,0.7)' });
      }
      function destroyBlockVisual(b, dirX, dirY, hitX, hitY, delay = 0) {
        if (!b) return;
        if (b.meltAt === nowSec && !(isTeamWarRig(b.owner) && (isHiddenRigBox(b) || (b.rigPart && b.rigPart !== 'box')))) {
          meltBlock(b, delay);
          return;
        }
        if (isTeamWarRig(b.owner) && (isHiddenRigBox(b) || (b.rigPart && b.rigPart !== 'box'))) {
          // A hidden block / a tower or wing seat has no box art of its own: it bursts in its
          // material and is repainted (a tower falls once its last piece goes, see throwCap).
          rigMatBurst(b.x, b.y, b.rigMat, dirX, 0.8);
          b.fellAt = nowSec;
          if (b.rigPart === 'wing') {
            // (what is left of it comes off in bricks)
            if (b.meltAt === nowSec) throwWing(b, true);
            else {
              const at = compPoint(b.owner, b.x, b.y);
              for (const { pts, gone } of wallBricks(b)) if (!gone) spawnChunk(b.owner, pts, (pts[0].x + pts[2].x) / 2 - at.x + dirX * 40, (pts[0].y + pts[2].y) / 2 - at.y);
            }
          }
          if (b.rigPart === 'wing' || b.rigPart === 'tower') {
            const R = getBlockCompRect(b);
            (b.owner === 'player' ? playerHoleCtx : enemyHoleCtx).clearRect(R.x0 - 1, R.y0 - 1, R.x1 - R.x0 + 2, R.y1 - R.y0 + 2);
            holePolys[b.owner] = holePolys[b.owner].filter((h) => h.own !== b);
            carves = carves.filter((c) => c.own !== b);
            // The holes of the tower's other floor, still standing, stay open.
            const g = b.owner === 'player' ? playerHoleCtx : enemyHoleCtx;
            g.fillStyle = '#000000';
            for (const o of blocks) {
              if (o === b || !o.alive || o.owner !== b.owner || o.col !== b.col || o.rigPart !== 'tower' || !o.bricks) continue;
              for (const { pts, gone } of o.bricks) {
                if (!gone) continue;
                g.beginPath();
                pts.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
                g.closePath();
                g.fill();
              }
            }
            holeVersion++;
          }
          if (b.iceAt === nowSec) icePuff(b.x, b.y);
          else if (!noFire && b.meltAt !== nowSec && explosions.length < 5) explosions.push({ x: b.x, y: b.y, life: 1, age: 0, kind: blastKind, scale: 0.55, small: true });
          screenShake = Math.max(screenShake, b.meltAt === nowSec ? 3 : 8);
          markBoxDirty(b);
          return;
        }
        if (isTeamWarRig(b.owner)) {
          // Like a castle wall: it comes off piece by piece, starting where it was hit, and the
          // pieces fall away; the boxes beside it keep a torn edge.
          const hx = hitX === undefined ? b.x : hitX, hy = hitY === undefined ? b.y : hitY;
          const crowd = blocks.filter((o) => o.owner === b.owner && o.carving).length > 2;
          rigMatBurst(hx + (b.x - hx) * 0.5, hy + (b.y - hy) * 0.5, b.rigMat, dirX, crowd ? 0.45 : 0.9);
          if (b.iceAt === nowSec) icePuff(b.x, b.y);
          else if (!noFire && !crowd && explosions.length < 5) explosions.push({ x: b.x, y: b.y, life: 1, age: 0, kind: blastKind, scale: 0.5, small: true });
          dismantleBlock(b, hx, hy, delay);
          screenShake = Math.max(screenShake, 9);
          return;
        }
        dismantleBlock(b, hitX === undefined ? b.x : hitX, hitY === undefined ? b.y : hitY, delay);

        // Secondary dust cloud & mini-bursts
        trails.push({
          x: b.x + (Math.random() - 0.5) * 18,
          y: b.y + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 40,
          vy: -25 - Math.random() * 35,
          r: 14,
          maxR: 40,
          life: 0.75,
          maxLife: 0.75,
          isDust: true,
          color: (RIG_BURST[b.material] || RIG_BURST.wood).dust,
        });
        const bx = b.x;
        const by = b.y;
        if (b.iceAt === nowSec) { icePuff(bx, by); return; }
        rigMatBurst(bx, by, b.material, dirX, 0.8);
        trails.push({ x: bx, y: by, r: 10, maxR: 58, color: 'rgba(255,237,213,0.9)', life: 0.35, maxLife: 0.35, isRing: true });
        screenShake = Math.max(screenShake, 11);
        const burstAs = blastKind;
        if (!noFire) setTimeout(() => {
          if (blocks.length > 0 && !winner) {
            explosions.push({ x: bx + (Math.random() - 0.5) * 24, y: by + (Math.random() - 0.5) * 20, life: 0.7, age: 0, kind: burstAs, scale: 0.55, small: true });
          }
        }, 110 + Math.floor(Math.random() * 120));
      }

      function spawnTextureShards(compCanvas, pts, cx, cy, worldCenterX, worldGroundY, dirX, dirY, count) {
        if (!compCanvas || !pts || pts.length < 3) return;
        const centerPt = { x: cx, y: cy };
        const baseAng = Math.atan2(dirY, dirX);
        for (let i = 0; i < count; i++) {
          const idx = Math.floor(Math.random() * pts.length);
          const p1 = pts[idx];
          const p2 = pts[(idx + 1) % pts.length];
          const tri = [centerPt, p1, p2];
          const minX = Math.max(0, Math.floor(Math.min(tri[0].x, tri[1].x, tri[2].x)));
          const maxX = Math.min(compCanvas.width, Math.ceil(Math.max(tri[0].x, tri[1].x, tri[2].x)));
          const minY = Math.max(0, Math.floor(Math.min(tri[0].y, tri[1].y, tri[2].y)));
          const maxY = Math.min(compCanvas.height, Math.ceil(Math.max(tri[0].y, tri[1].y, tri[2].y)));
          const w = maxX - minX;
          const h = maxY - minY;
          if (w < 3 || h < 3) continue;
          const sc = getPooledCanvas(w, h);
          const g = sc.getContext('2d');
          g.clearRect(0, 0, w, h);
          g.save();
          g.beginPath();
          g.moveTo(tri[0].x - minX, tri[0].y - minY);
          g.lineTo(tri[1].x - minX, tri[1].y - minY);
          g.lineTo(tri[2].x - minX, tri[2].y - minY);
          g.closePath();
          g.clip();
          g.drawImage(compCanvas, -minX, -minY);
          g.restore();

          if (textureShards.length >= MAX_SHARDS) {
            const old = textureShards.shift();
            if (old) releasePooledCanvas(old.canvas);
          }
          const wx = worldCenterX - compCanvas.width / 2 + minX + w / 2;
          const wy = worldGroundY - compCanvas.height + 6 + minY + h / 2;
          const spread = (Math.random() - 0.5) * 1.9;
          const spd = 160 + Math.random() * 260;
          g.strokeStyle = 'rgba(15, 23, 42, 0.55)';
          g.lineWidth = 1.5;
          g.beginPath();
          g.moveTo(tri[0].x - minX, tri[0].y - minY);
          g.lineTo(tri[1].x - minX, tri[1].y - minY);
          g.lineTo(tri[2].x - minX, tri[2].y - minY);
          g.closePath();
          g.stroke();
          textureShards.push({
            canvas: sc,
            x: wx,
            y: wy,
            w,
            h,
            vx: Math.cos(baseAng + spread) * spd,
            vy: Math.sin(baseAng + spread) * spd * 0.7 - (115 + Math.random() * 155),
            rot: 0,
            vr: (Math.random() - 0.5) * 13,
            life: 1.55,
          });
        }
      }
      let playerRecoilX = 0;
      let enemyRecoilX = 0;
      let hitStopTimer = 0;
      let shakeTime = 0;
      let camPunch = 0; // brief zoom-in kick on impacts
      let currentArena = null;
      let ammoConfigs = null;

      // Frost Golem's freeze: a frozen hero cannot throw on its side's next turn.
      function canThrowAmmo(owner, ammoId) {
        return crewUnits.some((c) => c.alive && c.owner === owner && c.ammo === ammoId && !c.frozen);
      }
      function hasPlayerAmmo(ammoId) {
        return canThrowAmmo('player', ammoId);
      }

      function pickFallbackPlayerAmmo() {
        const alive = crewUnits.find((c) => c.alive && c.owner === 'player' && hasPlayerAmmo(c.ammo));
        return alive ? alive.ammo : 'iron_ball';
      }
      let collapseDamagePct = 0.5;
      let selectedAmmo = 'iron_ball';
      let turn = 'player';
      let round = 1;
      // Who throws first this match (a coin toss); a round ends when it is that side's turn again.
      let firstTurn = 'player';
      let maxRounds = 12; // grows with the crews, see initMatch
      let turnTimer = 28;
      let moveFuel = 1.0;
      // Fuel used per second of driving at full speed: a full tank drives about 1.6 s (~250 px).
      const FUEL_BURN = 0.62;
      let lastFuelSent = 100;
      let lastSentSec = 28;
      // Match intro: both tanks drive in from off screen (INTRO_DRIVE), then hold side by
      // side under the VS screen (INTRO_VS) before the first turn starts.
      const INTRO_DRIVE = 2.4;
      const INTRO_VS = 2.0;
      // "3, 2, 1, FIGHT!" plays after the VS screen, before the first turn (the intro is that much longer)
      const COUNT_T = 2.1;
      const INTRO_HOLD = INTRO_VS + COUNT_T;
      const INTRO_DIST = 560;
      let introTimer = 1.0;
      // Practice (the Units page's TRY): one throw, no turn clock and no winner; once the throw
      // has played out the app starts it again (PRACTICE_DONE).
      let practiceMode = false;
      let practiceShotDone = false;
      let introVsSent = false;
      // How far each tank still is from its spot: eases out so they brake as they arrive.
      function getIntroOffset() {
        if (introTimer <= INTRO_HOLD) return 0;
        const p = Math.min(1, (introTimer - INTRO_HOLD) / INTRO_DRIVE);
        return INTRO_DIST * p * p;
      }
      let forceOverview = false;
      let introK = 0; // 1 while the intro framing is on
      // 0..1, eased: how far the zoom-out view is in. Heroes grow with it so they stay
      // readable when both forts are on screen.
      let overviewK = 0;
      // Both forts whole on screen: full width with a margin, and full height (roof to
      // tracks) in the space under the top HUD. What is left over goes to the road first,
      // then to the sky (the backdrop is continued upwards, see paintBackdrop).
      const OVERVIEW_WATER = 84;
      // (only = one side: its whole castle / tank, a little room round it)
      function getOverviewFrame(only) {
        const gp = getGroundY(playerX), ge = getGroundY(enemyX);
        const hp = only === 'enemy' ? Infinity : gp - getCastleDrawSize('player').drawH;
        const he = only === 'player' ? Infinity : ge - getCastleDrawSize('enemy').drawH;
        const top = Math.min(hp, he) - (only ? 24 : 8);
        // On water only the hulls' waterline and some water in front of it must show, so the castles
        // can come closer than tanks, whose tracks stand on the road.
        const bottom = isWater() ? getSurfaceY(0) + OVERVIEW_WATER : Math.max(only === 'enemy' ? 0 : gp, only === 'player' ? 0 : ge) + 30;
        const left = only === 'enemy' ? enemyX - getHalfW('enemy') - 60 : playerX - getHalfW('player') - 34;
        const right = only === 'player' ? playerX + getHalfW('player') + 60 : enemyX + getHalfW('enemy') + 34;
        const visW = window.innerWidth / viewScale, visH = window.innerHeight / viewScale;
        const hud = 56 / viewScale;
        const z = Math.max(0.6, Math.min(1.35, visW / (right - left), (visH - hud) / (bottom - top)));
        // camera low enough for the road, but never so low that the roofs slide under the HUD
        const shownBottom = Math.max(bottom, Math.min(isWater() ? bottom : WORLD_H - 4, top + (visH - hud) / z));
        const visBottom = (window.innerHeight - viewOffsetY) / viewScale;
        return { x: (left + right) / 2, y: shownBottom - (visBottom - CAMERA_FOCUS_Y) / z, zoom: z };
      }
      let camX = WORLD_W * 0.5;
      // World y shown at CAMERA_FOCUS_Y on screen; moves down when a zoomed view would push
      // a (low) war rig below the bottom of a wide phone screen.
      let camY = CAMERA_FOCUS_Y;
      let camZoom = 1.0;
      let portal = null; // { x, y, used }
      // Meteor crate: the other power that may hang in the middle (never with the +1 portal).
      // A shot that touches it breaks it and flies on; meteors then rain down on the side it
      // was thrown at.
      let crate = null; // { x, y, baseY, amp, phase, used, born }
      const CRATE_SIZE = 50; // px, drawn width
      const CRATE_HIT = 30; // px, half size a shot has to come within
      const METEOR_N = 5; // meteors in the rain
      const METEOR_DMG = 0.42; // share of the thrower's damage in each
      const crateImg = new Image();
      crateImg.src = ${JSON.stringify(METEOR_CRATE_URI)};
      // The crate breaks: wood flies, and meteors set off from high above the foe, one after another.
      function breakCrate(p) {
        crate.used = true;
        crate.brokeAt = nowSec;
        sfx('crack_wood');
        sfxLater('gadget', 0.15);
        for (const col of ['#8b5a2b', '#c9772e', '#5a3412']) spawnDebris(crate.x, crate.y, col, 5, Math.sign(p.vx) || 1, -0.6);
        trails.push({ x: crate.x, y: crate.y, r: 22, maxR: 110, color: 'rgba(255,170,60,0.95)', life: 0.45, maxLife: 0.45, isRing: true });
        trails.push({ x: crate.x, y: crate.y, r: 50, color: '#fb923c', life: 0.2, maxLife: 0.2, isFlash: true });
        floatText({ x: crate.x, y: crate.y - 50, text: 'METEOR RAIN!', color: '#fdba74', life: 1.3, maxLife: 1.3, scale: 0.9 });
        screenShake = Math.max(screenShake, 5);
        const foe = p.targetOwner;
        const walls = blocks.filter((b) => b.alive && b.owner === foe);
        const heroes = crewUnits.filter((u) => u.alive && u.owner === foe);
        const spots = walls.length ? walls : heroes;
        if (!spots.length || !ammoConfigs) return;
        const base = ammoConfigs.goblin_bomber || ammoConfigs[Object.keys(ammoConfigs)[0]];
        const dmg = Math.max(4, Math.round((p.cfg.fullDamage || p.cfg.damage || base.damage) * METEOR_DMG));
        const cfg = { ...base, meteor: true, lvl: 1, throwType: 'arc', fullDamage: dmg, damage: dmg, blastRadius: base.blastRadius * 0.8, speedMultiplier: 1, trailColor: 'rgba(251,146,60,0.85)' };
        const dirX = foe === 'enemy' ? 1 : -1;
        // spread over the whole castle / tank: one strip each, front to back, in a random order
        const l = Math.min(...spots.map((o) => o.x - (o.w || 40) / 2)), rr = Math.max(...spots.map((o) => o.x + (o.w || 40) / 2));
        const order = [...Array(METEOR_N).keys()].sort(() => Math.random() - 0.5);
        for (let i = 0; i < METEOR_N; i++) {
          const x = l + ((order[i] + 0.5 + (Math.random() - 0.5) * 0.6) / METEOR_N) * (rr - l);
          // it comes down on whatever stands highest there
          let top = getSurfaceY(x);
          for (const o of spots) if (Math.abs(o.x - x) < (o.w || 40) / 2 + 10) top = Math.min(top, o.y - (o.h || 40) / 2);
          const t = { y: top };
          // they come almost straight down (a steep slant from the thrower's side), so a meteor meant
          // for the back is not caught by the front walls; the later ones start higher up
          const y0 = -260 - i * 230, vy = 620, g = GRAVITY * 0.55, vx = dirX * 70;
          const fall = (-vy + Math.sqrt(vy * vy + 2 * g * (t.y - y0))) / g;
          projectiles.push({
            owner: foe === 'enemy' ? 'player' : 'enemy', targetOwner: foe, cfg, meteor: true,
            x: x - vx * fall, y: y0, vx, vy, gk: 0.55, age: 0, trailTimer: 0,
          });
        }
      }
      function drawMeteor(p) {
        const a = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(a);
        ctx.globalCompositeOperation = 'lighter';
        const tail = ctx.createLinearGradient(-90, 0, 0, 0);
        tail.addColorStop(0, 'rgba(251,113,33,0)');
        tail.addColorStop(1, 'rgba(253,186,116,0.9)');
        ctx.fillStyle = tail;
        ctx.beginPath();
        ctx.moveTo(4, -17);
        ctx.quadraticCurveTo(-60, -12 + Math.sin(nowSec * 30) * 3, -96, 0);
        ctx.quadraticCurveTo(-60, 12 - Math.sin(nowSec * 27) * 3, 4, 17);
        ctx.closePath();
        ctx.fill();
        const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
        glow.addColorStop(0, 'rgba(255,230,150,0.9)');
        glow.addColorStop(1, 'rgba(249,115,22,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
        // the rock: dark red with pink craters, like the one on the crate
        ctx.fillStyle = '#d9465f';
        ctx.strokeStyle = '#4a1020';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f9a8c0';
        for (const [cx, cy, cr] of [[-4, -4, 3.6], [5, 1, 2.6], [-2, 6, 2.2]]) { ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
      function drawCrate() {
        if (!crate) return;
        const after = crate.used ? nowSec - crate.brokeAt : -1;
        if (after > 0.35) return;
        const pop = crate.born !== undefined ? Math.min(1, (nowSec - crate.born) / 0.35) : 1;
        const k = (1 - Math.pow(1 - pop, 3)) * (after >= 0 ? 1 + after * 2.4 : 1);
        ctx.save();
        ctx.translate(crate.x, crate.y);
        ctx.globalAlpha = after >= 0 ? Math.max(0, 1 - after / 0.35) : 1;
        // warm rays turning slowly behind it
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.rotate(nowSec * 0.5);
        for (let i = 0; i < 10; i++) {
          ctx.rotate(Math.PI / 5);
          const g = ctx.createLinearGradient(0, 0, 0, -78 * k);
          g.addColorStop(0, 'rgba(255,200,90,0.5)');
          g.addColorStop(1, 'rgba(255,170,60,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(-12, -78 * k); ctx.lineTo(12, -78 * k); ctx.lineTo(5, 0); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        ctx.rotate(Math.sin(nowSec * 2.4) * 0.06);
        ctx.scale(k, k);
        if (crateImg.complete && crateImg.naturalWidth) {
          const h = CRATE_SIZE * (crateImg.naturalHeight / crateImg.naturalWidth);
          ctx.drawImage(crateImg, -CRATE_SIZE / 2, -h / 2, CRATE_SIZE, h);
        }
        ctx.restore();
      }
      const PORTAL_RX = 22, PORTAL_RY = 64; // half width / height of the drawn oval
      let shootAnimTimer = 0;
      let lastShooterAmmo = null;
      // Best hero of the battle: what the enemy lost since the last look goes to the hero who
      // threw last (null = the power shell, that is nobody's).
      let hitBy = null;
      let hitSeen = null;
      let hitDone = {};
      function countHit(enemyHp) {
        if (hitBy && hitSeen !== null && enemyHp < hitSeen) hitDone[hitBy] = (hitDone[hitBy] || 0) + hitSeen - enemyHp;
        hitSeen = enemyHp;
      }
      // that hero's part of all the damage your team did, in percent
      const bestShare = () => {
        const all = Object.values(hitDone);
        return all.length ? Math.round((Math.max(...all) / all.reduce((n, d) => n + d, 0)) * 100) : 0;
      };
      const bestHitter = () => Object.keys(hitDone).sort((a, b) => hitDone[b] - hitDone[a])[0] || null;
      let enemyShootAnimTimer = 0;
      let lastEnemyShooterAmmo = null;
      // Throw timing (s): whole swing, and when in it the hand lets go of the shot.
      // Long enough to see it: wind back, a short stop, then the whip. The +1 ring and the crate
      // all but stop meanwhile (THROW_RING), so they are still where you aimed.
      const THROW_T = 0.78;
      const THROW_RELEASE = 0.3;
      const THROW_COCK = 0.13; // s, fully wound back; held there until
      const THROW_WHIP = 0.2; // s, when the arm whips forward
      const THROW_RING = 0.4 * (0.14 / THROW_RELEASE); // speed of the ring / crate while the arm swings
      const THROW_HOLD = 0.2; // s the camera stays on the thrower after the shot has left
      const ENEMY_WIND_T = 0.55; // s an enemy hero is seen lifting its object before the swing
      let enemyWind = null; // { ammo, angle, power, t } an enemy hero about to throw
      let throwHold = 0;
      let throwTeam = 'player';
      let handTrail = []; // where the throwing hand has just been (world), for its streak
      let pendingShot = null;
      let isResolvingShot = false;
      let resolveTimer = 0;
      let postImpactTimer = 0;
      let resolveHold = 0.9;
      let winner = null;
      let winnerRevealTimer = 0;
      // Beaten: first the enemy's castle / tank celebrates (its heroes hop, rockets burst over it),
      // then the camera goes over to your wreck. This counts down that first part.
      const LOSS_PARTY_T = 2.8;
      let lossShow = 0;
      function startLoss() {
        winner = 'enemy';
        lossShow = LOSS_PARTY_T;
        winnerRevealTimer = LOSS_PARTY_T + 1.5;
        call('ENEMY WINS!', false, { slot: 'wave', size: 0.8, life: 2.2, color: '#fca5a5', edge: '#7f1d1d' });
      }
      // Result camera: one eased, time-based glide from where the battle ended to the
      // result framing (frame stalls can't make it jump).
      let resultTween = null;
      const RESULT_CAM_T = 1.35;
      // Victory, two camera moves: a close-up of the winning castle / rig while the whole screen is
      // free, then (as the result panels slide in) a short glide into the corner they leave open.
      const WIN_SHOW_T = 2.1;
      const WIN_CLOSE_T = 1.1;
      const WIN_CORNER_T = 0.7;
      // Screen shares of that corner: the tracks (or the waterline) sit just above the MVP panel.
      const WIN_CORNER = { x: 0.225, w: 0.43, top: 0.05 };
      // Bottom of the open top-left window on the result screen (share of the height). The app
      // measures its MVP panel and sends the real value (RESULT_VIEW).
      let resultOpenBottom = 0.66;
      function getWinFrame(corner) {
        let { rigW, rigH } = getRigDims('player');
        let gy = getRestPose(playerX, 'player').y + 6;
        if (!isTeamWarRig('player')) {
          // a castle: from its tower tips (flag included) down to a little water under the hull
          const ds = getCastleDrawSize('player');
          const foot = isWater() ? getSurfaceY(playerX) + 26 : gy;
          rigW = getHalfW('player') * 2 + 16;
          rigH = ds.drawH + 26 - (gy - foot);
          gy = foot;
        }
        const vw = window.innerWidth, vh = window.innerHeight;
        // (beaten: no MVP panel below, so the wreck has the whole open left side, its middle)
        const box = winner === 'enemy' ? { x: vw * 0.225, w: vw * 0.42, h: vh * 0.78, ground: vh * 0.88 } : corner
          ? { x: vw * WIN_CORNER.x, w: vw * WIN_CORNER.w, h: vh * (resultOpenBottom - 0.02 - WIN_CORNER.top), ground: vh * (resultOpenBottom - 0.02) }
          : { x: vw * 0.5, w: vw * 0.82, h: vh * 0.72, ground: vh * 0.88 };
        const zoom = Math.max(0.4, Math.min(2.2, Math.min(box.w / (rigW + 16), box.h / (rigH + 16)) / viewScale));
        return {
          zoom,
          x: playerX - ((box.x - viewOffsetX) / viewScale - WORLD_W * 0.5) / zoom,
          y: gy - ((box.ground - viewOffsetY) / viewScale - CAMERA_FOCUS_Y) / zoom,
        };
      }
      // 0..1 ramp of the burnt-castle defeat effect
      let defeatBurn = 0;
      let defeatFires = null;
      // Where the wreck burns: on the deck in front of the walls, and on flat wall tops. Read
      // from the wreck's own picture, so no flame hangs in the air or halfway up a wall.
      function buildDefeatFires() {
        const H = playerComp.height, W = playerComp.width;
        const isRig = isTeamWarRig('player');
        const { hullH } = getCastleDrawSize('player');
        const deck = H - hullH + (isRig ? 2 : 10); // comp y of the deck
        const out = [];
        const add = (cx, cy, w, kind) => out.push({ x: cx - W / 2, y: cy - H + 6, w, h: w * 1.7, phase: out.length * 1.37 + 0.4, kind });
        // Deck fires along the foot of the wall (the biggest ones).
        const base = blocks.filter((b) => b.owner === 'player' && b.row === 0).sort((p, q) => p.col - q.col);
        base.forEach((b, i) => {
          const R = getBlockCompRect(b);
          add((R.x0 + R.x1) / 2 + (i % 2 ? 10 : -8), deck + 4, Math.min(50, (R.x1 - R.x0) * 0.7), 'deck');
        });
        // Fires in the rooms: on the floor of every other room up the castle.
        blocks
          .filter((b) => b.owner === 'player' && b.row > 0 && (!b.rigPart || b.rigPart === 'box'))
          .filter((b, i) => i % 2 === 0)
          .slice(0, 3)
          .forEach((b) => {
            const R = getBlockCompRect(b);
            add(R.x0 + (R.x1 - R.x0) * (0.3 + ((b.col * 37 + b.row * 11) % 40) / 100), R.y1 - 4, 32, 'room');
          });
        // The silhouette: flames licking up its two sides and along its flat tops.
        floodCtx.globalCompositeOperation = 'source-over';
        floodCtx.clearRect(0, 0, FLOOD_W, FLOOD_H);
        floodCtx.drawImage(playerComp, 0, 0, FLOOD_W, FLOOD_H);
        const data = floodCtx.getImageData(0, 0, FLOOD_W, FLOOD_H).data;
        const solid = (x, y) => data[(y * FLOOD_W + x) * 4 + 3] >= 128;
        // (none of them burns in the air beside the wall: pulled in over what is still standing)
        const row = Math.max(0, Math.min(FLOOD_H - 1, Math.floor((deck - 44) / 4)));
        let wl = 0, wr = FLOOD_W - 1;
        while (wl < FLOOD_W && !solid(wl, row)) wl++;
        while (wr > wl && !solid(wr, row)) wr--;
        if (wr - wl > 12) {
          for (const f of out) {
            if (f.kind !== 'deck') continue;
            const in0 = wl * 4 - W / 2 + f.w * 0.75, in1 = wr * 4 - W / 2 - f.w * 0.75;
            f.x = Math.max(in0, Math.min(in1, f.x));
          }
        }
        const top = Math.floor(FLOOD_H * 0.08);
        for (let y = Math.floor((deck - 30) / 4); y > top; y -= 34) {
          let l = 0;
          while (l < FLOOD_W && !solid(l, y)) l++;
          let r = FLOOD_W - 1;
          while (r > l && !solid(r, y)) r--;
          if (r - l < 6) continue;
          add(l * 4 + 20, y * 4, 26 + ((y * 7) % 10), 'side');
          add(r * 4 - 20, y * 4 + 30, 26 + ((y * 5) % 10), 'side');
        }
        const tops = [];
        for (let x = 0; x < FLOOD_W; x++) {
          let y = 0;
          while (y < FLOOD_H && !solid(x, y)) y++;
          tops.push(y);
        }
        const runs = [];
        for (let x = 0; x < FLOOD_W; ) {
          let e = x;
          while (e + 1 < FLOOD_W && Math.abs(tops[e + 1] - tops[x]) <= 1) e++;
          if (e - x >= 4 && tops[x] * 4 < deck - 30) runs.push({ x: ((x + e + 1) / 2) * 4, y: tops[x] * 4, w: (e - x + 1) * 4 });
          x = e + 1;
        }
        runs.sort((p, q) => q.w - p.w);
        const used = [];
        for (const t of runs) {
          if (used.length >= 2) break;
          if (used.some((o) => Math.abs(o.x - t.x) < 50)) continue;
          used.push(t);
          add(t.x, t.y + 6, Math.min(36, t.w * 0.8), 'top');
        }
        return out;
      }
      // Real-looking fire for the defeat: one flame worked out pixel by pixel from rising noise, as a
      // strip of frames that loops. It is made once, a frame per tick (it would stall as one job),
      // and every fire on the wreck plays it from its own spot, size and side.
      const FIRE_N = 30, FIRE_W = 84, FIRE_H = 140, FIRE_SECS = 1.25;
      let fireSheet = null;
      let fireReady = 0; // frames made so far
      let fireAge = 0; // secs the wreck has been burning
      const FIRE_LAT = Array.from({ length: 64 * 64 }, () => Math.random());
      function fireNoise(x, y, period) {
        const xi = Math.floor(x), yi = Math.floor(y);
        let u = x - xi, v = y - yi;
        u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const x0 = xi & 63, x1 = (xi + 1) & 63;
        const y0 = ((yi % period) + period) % period * 64, y1 = (((yi + 1) % period) + period) % period * 64;
        const a = FIRE_LAT[y0 + x0], b = FIRE_LAT[y0 + x1], c = FIRE_LAT[y1 + x0], d = FIRE_LAT[y1 + x1];
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
      }
      function makeFireFrame() {
        if (!fireSheet) {
          fireSheet = document.createElement('canvas');
          fireSheet.width = FIRE_W * FIRE_N;
          fireSheet.height = FIRE_H;
        }
        const g = fireSheet.getContext('2d');
        const img = g.createImageData(FIRE_W, FIRE_H);
        const T = fireReady / FIRE_N;
        for (let py = 0; py < FIRE_H; py++) {
          const uy = 1 - (py + 0.5) / FIRE_H; // 0 at the foot, 1 at the tip
          const qy = uy * 1.12 - 0.25;
          for (let px = 0; px < FIRE_W; px++) {
            const qx = ((px + 0.5) / FIRE_W - 0.5) * 1.1;
            // rising turbulence: finer swirls climb faster (whole turns, so the strip loops)
            const nx = qx * 3.6 + 20, ny = uy * 3.8;
            const n = fireNoise(nx, ny - T * 4, 4) * 0.5
              + fireNoise(nx * 2 + 7, ny * 2 - T * 8, 8) * 0.27
              + fireNoise(nx * 4 + 3, ny * 4 - T * 24, 16) * 0.15
              + fireNoise(nx * 8 + 11, ny * 8 - T * 64, 32) * 0.08;
            const lean = (fireNoise(5, ny * 0.8 - T * 4, 4) - 0.5) * 0.3 * uy;
            const dx = (qx - lean) * (1.45 + qy * 1.5), dy = qy * 0.74;
            const c = 1 - 15 * Math.pow(Math.max(0, Math.sqrt(dx * dx + dy * dy) - n * Math.max(0, qy + 0.27) * 1.15), 1.2);
            if (c <= 0) continue;
            const heat = Math.max(0, Math.min(1, (n * 1.5 - 0.1) * c * (1.12 - uy * 0.75)));
            const al = Math.min(1, c * 1.6) * (1 - Math.pow(uy, 4)) * Math.min(1, uy * 9) * Math.min(1, heat * 4);
            const i = (py * FIRE_W + px) * 4;
            img.data[i] = 255 * Math.min(1, 0.55 + heat * 1.6);
            img.data[i + 1] = 255 * Math.min(1, 0.05 + Math.pow(heat, 1.35) * 1.35);
            img.data[i + 2] = 255 * Math.min(1, 0.02 + Math.pow(heat, 4) * 1.1);
            img.data[i + 3] = 255 * Math.max(0, al);
          }
        }
        g.putImageData(img, fireReady * FIRE_W, 0);
        fireReady++;
      }
      let fxLayer = null;
      let fxLayerCtx = null;
      // Pre-rendered soft sprites for the defeat fire (smoke puff, warm glow), built
      // once so the fire doesn't create ~36 radial gradients every frame.
      const FX_SPRITE_R = 64;
      function makeRadialSprite(stops, innerR) {
        const c = document.createElement('canvas');
        c.width = c.height = FX_SPRITE_R * 2;
        const g2 = c.getContext('2d');
        const gr = g2.createRadialGradient(FX_SPRITE_R, FX_SPRITE_R, innerR, FX_SPRITE_R, FX_SPRITE_R, FX_SPRITE_R);
        for (let i = 0; i < stops.length; i++) gr.addColorStop(stops[i][0], stops[i][1]);
        g2.fillStyle = gr;
        g2.beginPath();
        g2.arc(FX_SPRITE_R, FX_SPRITE_R, FX_SPRITE_R, 0, Math.PI * 2);
        g2.fill();
        return c;
      }
      let smokePuffSprite = null;
      let fireGlowSprite = null;
      let blocksDestroyed = 0;
      let playerShieldActive = false;
      let enemyShieldActive = false;
      // Hero powers that last one shot (per team):
      // (Chrome Prophet's Mirror Flash is per hero instead: crewUnits[].blind, see blindHeroesNear)
      //   cloaked  - Dune Stalker's Sandstorm Cloak: the next shot AT that team may miss
      //   boosted  - War-Drum Bruiser's Thunder Beat: that team's next shot hits harder
      let heroFx = { player: { cloaked: 0, boosted: 0 }, enemy: { cloaked: 0, boosted: 0 } };
      let screenShake = 0;
      let impactFlash = 0;
      let blindGlow = 0; // 0..1 haze at the screen edges while the player's selected hero is blind
      let playerRock = 0;
      let enemyRock = 0;
      const ambientMotes = Array.from({ length: 24 }, () => ({
        x: Math.random() * WORLD_W,
        y: 80 + Math.random() * (GROUND_Y - 100),
        r: 2 + Math.random() * 3,
        vx: (Math.random() - 0.5) * 28,
        vy: -10 - Math.random() * 20,
        alpha: 0.25 + Math.random() * 0.5,
      }));

      // Aiming
      let isAiming = false;
      let aimGesturePending = false;
      let aimCurr = { x: 0, y: 0 };
      let aimHadDragged = false;
      let aimCancelActive = false;
      let dragStart = { x: 0, y: 0 };
      let aimAngleRad = 0.45;
      let aimPower = 0.72;

      // FPS
      let frameCount = 0;
      let lastFpsTime = performance.now();

      let playerX = PLAYER_CX;
      let moveDir = 0;
      let lastMoveDir = 0;
      let rigSoundOn = false;
      let rigSoundLevel = 0;
      function setRigSound(on, intensity) {
        // Quantise so we only message RN when the revs audibly change.
        const level = on ? Math.max(1, Math.min(4, Math.round((intensity || 0) * 4))) : 0;
        if (on === rigSoundOn && level === rigSoundLevel) return;
        rigSoundOn = on;
        rigSoundLevel = level;
        postToRN({ type: 'MOVE_SOUND', moving: on, intensity: level / 4, water: isWater() });
      }
      let smoothVelocity = 0;
      let bodyTilt = 0;
      let wheelSpin = 0;
      let castleSpeedMult = 1.0;
      let enemySpeedMult = 1.0;
      /** How fast a castle drives: a small castle is quick, every block slows it, heavy materials
       *  a little more (the same rule as computeCastleStats in castleRules.ts). A war rig: 1. */
      function castleDriveSpeed(spec) {
        const n = spec.length;
        if (!n) return 1;
        const wood = (BLOCK_STATS.wood && BLOCK_STATS.wood.weight) || 1.1;
        const extra = spec.reduce((s, c) => s + Math.max(0, ((BLOCK_STATS[c.material] || BLOCK_STATS.wood).weight || wood) - wood), 0);
        return Math.max(0.45, Math.min(1, 1 - 0.018 * Math.max(0, n - ${CASTLE_LEVEL_BLOCKS[0]}) - 0.004 * extra));
      }
      /** A war rig: every box / tower slows it a little more than a castle block (a rig has
       *  far fewer of them), heavier materials a little more. */
      function rigDriveSpeed(team) {
        const parts = blocks.filter((b) => b.owner === team);
        const n = parts.length;
        if (!n) return 1;
        const wood = (BLOCK_STATS.wood && BLOCK_STATS.wood.weight) || 1.1;
        const extra = parts.reduce((s, b) => s + Math.max(0, ((BLOCK_STATS[b.material] || BLOCK_STATS.wood).weight || wood) - wood), 0);
        return Math.max(0.5, Math.min(1, 1 - 0.03 * Math.max(0, n - 2) - 0.006 * extra));
      }
      /** Seconds to reach full speed: a light castle ~0.55 s, the heaviest ~1.3 s. */
      const driveRampSec = (mult) => 0.55 + (1 - mult) * 1.4;
      let dustTimer = 0;
      let enemyX = ENEMY_CX;
      let enemyTargetX = ENEMY_CX;
      let enemyVel = 0;
      let enemyWheelSpin = 0;
      let enemyDustTimer = 0;

      // The castle's blocks that have a place in its plan.
      const toBlockSpec = (team, list) => (Array.isArray(list) ? list : []).filter((c) => castlePlans[team].at[c.col + ',' + c.row]);
      const castleSpec = (team) => (team === 'player' ? playerCastleSpec : enemyCastleSpec);
      // One cell per floor, up to the tallest column (the middle one's block where there is one).
      function getCastleFloors(team) {
        const spec = castleSpec(team);
        const rows = [];
        for (let r = 0; ; r++) {
          const c = spec.find((o) => o.row === r && o.col === 2) || spec.find((o) => o.row === r);
          if (!c) break;
          rows.push(c);
        }
        return rows.length > 0 ? rows : [{ col: 2, row: 0, material: 'wood' }];
      }
      // The wall a block stands for: [x0, top, x1, foot] in picture px (same heights on both sides).
      const castleWall = (team, col, row) => castlePlace(team, col, row).wall;
      // Its sides in the castle picture (px from its left edge). The enemy's picture is mirrored.
      function getCastleCol(team, col, row) {
        const w = castleWall(team, col, row);
        const [l, r] = [w[0], w[2]].map((x) => (x - CASTLE_GEO.hull.x) * CASTLE_K);
        const [a, b] = team === 'enemy' ? [330 - r, 330 - l] : [l, r];
        return { x0: a, x1: b, w: b - a, cx: (a + b) / 2 };
      }

      function getCastleDrawSize(team) {
        if (isTeamWarRig(team)) {
          const { rigH, deckUp } = getRigDims(team);
          const drawW = 345;
          const hullH = deckUp;
          const upperH = Math.max(120, rigH - hullH);
          const floorH = upperH / 3;
          return { drawW, drawH: rigH, upperH, hullH, floorH };
        }
        const drawW = 330;
        const hullH = (castleShip(team).bottom - CASTLE_GEO.deck) * CASTLE_K;
        // up to the tip of the highest block
        const upperH = Math.max(40, ...castleSpec(team).map((c) => getCastleRowSpan(team, c.row, c.col)[1]));
        return { drawW, drawH: hullH + upperH, upperH, hullH, floorH: 50 };
      }

      // How tall a hero is drawn. In a castle they fill their floor and stay under the one above.
      // Both sides alike.
      function heroDrawSize(team) {
        if (isTeamWarRig(team)) return Math.round(RIG_GEOM.boxH * getRigDims(team).k * RIG_HERO_SCALE) * (1 + 0.25 * overviewK);
        // castle: a hero stands on its floor's ledge and must stay under the floor above
        return Math.round(getCastleDrawSize(team).floorH * 0.8) * (1 + 0.2 * overviewK);
      }

      function cellToWorld(originX, col, row, team = 'player') {
        const { y: gy, slope } = getRestPose(originX, team);
        let lx;
        let ly;
        if (isTeamWarRig(team)) {
          // Centre of deck box (col, row); the enemy rig is mirrored.
          const { G, top, k, rigH, rigW } = getRigDims(team);
          const xc = (G.col0X + rigVC(team, col, row) * G.colStep + G.boxW / 2) * k - rigW / 2;
          lx = team === 'enemy' ? -xc : xc;
          ly = 6 - rigH + (top + G.deckY - row * G.rowStep - G.boxH / 2) * k;
        } else {
          const { drawW, hullH } = getCastleDrawSize(team);
          const [lo, hi] = getCastleRowSpan(team, row, col);
          lx = -drawW / 2 + getCastleCol(team, col, row).cx;
          ly = -hullH + 9 - (lo + hi) / 2;
        }
        const cos = Math.cos(slope);
        const sin = Math.sin(slope);
        return {
          x: originX + lx * cos - ly * sin,
          y: gy + lx * sin + ly * cos,
        };
      }

      // War rig crew seat (local, unrotated): x = box centre, y = the 'uy' line the crew
      // drawing uses (feet at uy + 15). Inside a box the hero stands in its hatch; with no box
      // left there (blown away) it stands on whatever is below.
      function getRigSeatLocal(team, col, row) {
        const { G, top, k, rigH, rigW } = getRigDims(team);
        const xc = (G.col0X + rigVC(team, col, row) * G.colStep + G.boxW / 2) * k - rigW / 2;
        const floorY = 6 - rigH + (top + G.deckY - row * G.rowStep) * k;
        const box = blockAt(team, col, row);
        const inBox = !!box && box.alive;
        const feet = floorY - (inBox ? G.boxH * k * 0.2 : G.boxH * k * RIG_FRAME_BASE);
        return { lx: team === 'enemy' ? -xc : xc, ly: feet - 15, inBox };
      }

      // The same for a castle's hero room: feet on its ledge.
      function getCastleSeatLocal(team, col, row) {
        const { seat } = castlePlace(team, col, row);
        const lx = (seat.x - 441) * CASTLE_K;
        return { lx: team === 'enemy' ? -lx : lx, ly: 6 - (castleShip(team).bottom - seat.y) * CASTLE_K - 15 };
      }

      function crewCellToWorld(originX, col, row, team = 'player') {
        const { y: gy, slope } = getRestPose(originX, team);
        let lx;
        let ly;
        if (isTeamWarRig(team)) {
          ({ lx, ly } = getRigSeatLocal(team, col, row));
        } else {
          ({ lx, ly } = getCastleSeatLocal(team, col, row));
        }
        const cos = Math.cos(slope);
        const sin = Math.sin(slope);
        return {
          x: originX + lx * cos - ly * sin,
          y: gy + lx * sin + ly * cos,
        };
      }

      function syncCastlePositions() {
        for (const b of blocks) {
          const ox = b.owner === 'player' ? playerX : enemyX;
          const p = cellToWorld(ox, b.col, b.row, b.owner);
          b.x = p.x;
          b.y = p.y;
        }
        for (const u of crewUnits) {
          const ox = u.owner === 'player' ? playerX : enemyX;
          const p = crewCellToWorld(ox, u.col, u.row, u.owner);
          u.x = p.x;
          u.y = p.y;
        }
      }

      function getMoveBonus() {
        // Advancing forward (up to +180px) boosts shot speed & impact damage up to +18%
        const adv = Math.max(0, Math.min(1, (playerX - PLAYER_CX) / (MAX_PLAYER_X - PLAYER_CX)));
        return 1 + adv * 0.18;
      }

      function disposeMatch() {
        setRigSound(false);
        laterSfx = [];
        lastPrep = '';
        sprites = {};
        warmList = [];
        lastCaps = { player: null, enemy: null };
        fallenCaps = { player: {}, enemy: {} };
        blocks = [];
        crewUnits = [];
        projectiles = [];
        debris = [];
        sparks = [];
        trails = [];
        explosions = [];
        puffs = [];
        lavaFuses = [];
        pinnedShots = [];
        spentShots = [];
        hitView = null;
        flungHeroes = [];
        meltDowns = [];
        tryTarget = null;
        stickyBombs = [];
        burstQueue = [];
        zaps = [];
        droppingDrums = [];
        tidalSurges = [];
        krakenHits = [];
        shoves = [];
        sway.player = { t: 9, amp: 0 };
        sway.enemy = { t: 9, amp: 0 };
        calmWater();
        clearZone();
        floatingTexts = [];
        playerCraters = [];
        enemyCraters = [];
        playerDamageVersion = 0;
        enemyDamageVersion = 0;
        resetCarves();
        // Nothing of the last match's castle / tank may stay in the pictures (repaints are partial).
        playerCompCtx.clearRect(0, 0, playerComp.width, playerComp.height);
        enemyCompCtx.clearRect(0, 0, enemyComp.width, enemyComp.height);
        openCompCtx.clearRect(0, 0, openComp.width, openComp.height);
        for (const t of ['player', 'enemy']) {
          if (castleLayers[t]) castleLayers[t].cut.getContext('2d').clearRect(0, 0, playerComp.width, playerComp.height);
        }
        while (shardPool.length < 40) { const c = document.createElement('canvas'); c.width = 72; c.height = 72; shardPool.push(c); }
        islandsDue.player = islandsDue.enemy = 0;
        resolveHold = 0.9;
        defeatFires = null;
        holeGrid.player.fill(0);
        holeGrid.enemy.fill(0);
        if (playerHoleCtx) playerHoleCtx.clearRect(0, 0, playerHoleMask.width, playerHoleMask.height);
        if (enemyHoleCtx) enemyHoleCtx.clearRect(0, 0, enemyHoleMask.width, enemyHoleMask.height);
        if (playerDecalCtx) playerDecalCtx.clearRect(0, 0, playerDecalLayer.width, playerDecalLayer.height);
        if (enemyDecalCtx) enemyDecalCtx.clearRect(0, 0, enemyDecalLayer.width, enemyDecalLayer.height);
        for (const s of textureShards) releasePooledCanvas(s.canvas);
        textureShards = [];
        playerRecoilX = 0;
        enemyRecoilX = 0;
        hitStopTimer = 0;
        camPunch = 0;
        playerCacheKey = '';
        enemyCacheKey = '';
        if (activeBgImg) {
          activeBgImg.onload = null;
          activeBgImg.src = '';
          activeBgImg = null;
          activeBgTheme = null;
        }
      }

      // 12 up to 6 heroes, then about 1.2 more per hero: 8 -> 15, 12 -> 19, 16 -> 24, 20 -> 29, 25 -> 35.
      const roundsForCrew = (n) => Math.max(12, Math.round(5 + n * 1.2));
      function initMatch(arena, playerCastle, playerCrew, ammos, speedMult = 1.0, arenaBgUri = '', blockStats = null, collapsePct = 0.5, playerRigArg = 'castle', enemyRigArg = 'castle', playerRigHpMultArg = 1.0, plans = null) {
        disposeMatch();
        playerRig = playerRigArg || 'castle';
        enemyRig = enemyRigArg || 'castle';
        const playerHpMult = Math.max(1.0, Number(playerRigHpMultArg) || 1.0);
        const enemyHpMult = Math.max(0.5, Number(arena && arena.enemyHpMult) || 1.0);
        if (blockStats) BLOCK_STATS = { ...BLOCK_STATS, ...blockStats };
        if (typeof collapsePct === 'number') collapseDamagePct = collapsePct;
        currentArena = arena;
        if (arenaBgUri) {
          activeBgTheme = arena.theme;
          activeBgImg = new Image();
          activeBgImg.onload = () => {
            if (currentArena && currentArena.theme === arena.theme) {
              paintBackground(currentArena);
            }
          };
          activeBgImg.src = arenaBgUri;
        }
        ammoConfigs = ammos;
        if (plans) setCastlePlans(plans.playerPlan, plans.enemyPlan);
        playerCastleSpec = toBlockSpec('player', playerCastle);
        enemyCastleSpec = toBlockSpec('enemy', arena && arena.enemyCastle);
        castleSpeedMult = Math.max(0.45, Math.min(1.0, Number(speedMult) || 1.0));
        enemySpeedMult = 1.0;
        selectedAmmo = 'iron_ball';
        // (a hero's try on the units page is always yours)
        firstTurn = practiceMode || Math.random() < 0.5 ? 'player' : 'enemy';
        turn = firstTurn;
        round = 1;
        turnTimer = 28;
        moveFuel = 1.0;
        lastFuelSent = 100;
        lastSentSec = 28;
        introTimer = INTRO_DRIVE + INTRO_HOLD;
        introVsSent = false;
        resetVibe();
        fishDrops = [];
        fishLeaps = [];
        forceOverview = false;
        overviewK = 0;
        camX = WORLD_W * 0.5;
        camY = CAMERA_FOCUS_Y;
        camZoom = 1.0;
        portal = null;
        crate = null;
        isResolvingShot = false;
        resolveTimer = 0;
        winner = null;
        winnerRevealTimer = 0;
        lossShow = 0;
        resultOpenBottom = 0.66;
        resultTween = null;
        defeatBurn = 0;
        blocksDestroyed = 0;
        hitBy = null;
        hitSeen = null;
        hitDone = {};
        playerShieldActive = false;
        enemyShieldActive = false;
        heroFx = { player: { cloaked: 0, boosted: 0 }, enemy: { cloaked: 0, boosted: 0 } };
        pendingShot = null;
        enemyWind = null;
        throwHold = 0;
        handTrail = [];
        // a new match starts with no half-finished aim from the last one
        isAiming = false;
        aimGesturePending = false;
        aimHadDragged = false;
        aimCancelActive = false;
        shootAnimTimer = 0;
        enemyShootAnimTimer = 0;
        // A long war rig starts far enough in that its whole length is on screen.
        playerX = isTeamWarRig('player') ? Math.max(PLAYER_CX, getRigDims('player').rigW / 2 + 4) : PLAYER_CX;
        moveDir = 0;
        lastMoveDir = 0;
        smoothVelocity = 0;
        bodyTilt = 0;
        wheelSpin = 0;
        enemyX = isTeamWarRig('enemy') ? Math.min(ENEMY_CX, WORLD_W - getRigDims('enemy').rigW / 2 - 4) : ENEMY_CX;
        // Every enemy starts a little closer or further away, as far as the two tanks have room.
        const shift = Number(arena && arena.enemyShift) || 0;
        if (shift < 0) enemyX = Math.min(enemyX, Math.max(enemyX + shift, getEnemyMinX() + 95)); // (leaves room for a 2X zone)
        else if (shift > 0) enemyX = isTeamWarRig('enemy') ? Math.min(enemyX + shift, WORLD_W - getRigDims('enemy').rigW / 2 - 4) : enemyX + shift;
        // Long rigs: keep the no-go gap from the first frame (player backs off if needed).
        playerX = Math.min(playerX, Math.max(getHalfW('player') + 4, getPlayerMaxX()));
        playerHomeX = playerX;
        enemyHomeX = enemyX;
        enemyTargetX = enemyX;
        enemyVel = 0;
        enemyWheelSpin = 0;
        if (!isTeamWarRig('player')) castleSpeedMult = castleDriveSpeed(playerCastleSpec);
        if (!isTeamWarRig('enemy')) enemySpeedMult = castleDriveSpeed(enemyCastleSpec);
        camPunch = 0;
        terrainGap.l = playerX + getHalfW('player');
        terrainGap.r = enemyX - getHalfW('enemy');
        restCache.player = null;
        restCache.enemy = null;
        paintBackground(arena);
        {
          const f = getOverviewFrame();
          camX = f.x;
          camY = f.y;
          camZoom = f.zoom;
          introK = 1;
        }

        function populateCastleBlocks(specList, originX, owner) {
          if (isTeamWarRig(owner)) {
            // War rig: every deck box is a block; the tank base itself has no block, so it
            // can't be damaged. Small rigs get tougher boxes so a 1-box rig isn't one-shot.
            // Towers and wings are blocks too: one per hero seat (a big tower has two).
            const { G, seats, count, k } = getRigDims(owner);
            const hpScale = Math.max(1, 6 / Math.max(1, count));
            const mult = owner === 'player' ? playerHpMult : enemyHpMult;
            for (const st of seats) {
              const m = st.mat;
              const tier = RIG_MAT_TIER[m] || 'wood';
              const p = cellToWorld(originX, st.col, st.row, owner);
              const hp = Math.round((RIG_MAT_HP[m] || BLOCK_STATS[tier].hp) * hpScale * mult);
              blocks.push({
                owner, col: st.col, row: st.row, material: tier, rigMat: m, hasWindow: false,
                rigPart: st.part, towerKind: st.towerKind, side: st.side,
                x: p.x, y: p.y, w: G.boxW * k, h: G.boxH * k,
                hp, maxHp: hp, alive: true,
              });
            }
            return;
          }
          const mult = owner === 'player' ? playerHpMult : enemyHpMult;
          for (const c of [...specList].sort((a, b) => a.row - b.row || a.col - b.col)) {
            const material = BLOCK_STATS[c.material] ? c.material : 'wood';
            const p = cellToWorld(originX, c.col, c.row, owner);
            const [lo, hi] = getCastleRowSpan(owner, c.row, c.col);
            const hp = Math.round(BLOCK_STATS[material].hp * mult);
            blocks.push({
              owner, col: c.col, row: c.row, material, hasWindow: !!c.hasWindow,
              x: p.x, y: p.y, w: getCastleCol(owner, c.col, c.row).w, h: hi - lo,
              hp, maxHp: hp, alive: true,
            });
          }
        }
        populateCastleBlocks(playerCastleSpec, playerX, 'player');
        populateCastleBlocks(enemyCastleSpec, enemyX, 'enemy');
        // Mad Max: a rig's speed from its boxes and towers (a castle's is set above)
        if (isTeamWarRig('player')) castleSpeedMult = rigDriveSpeed('player');
        if (isTeamWarRig('enemy')) enemySpeedMult = rigDriveSpeed('enemy');

        // War rig crews ride in deck boxes: keep the player's chosen box, else take a free one.
        function seatRigCrew(list, team) {
          // Seats: blocks first (bottom up), then wings and towers.
          const cells = getRigDims(team).seats.filter((st) => !st.noSeat).map((st) => st.col + ',' + st.row);
          const n = cells.length;
          const used = new Set();
          const out = list.map((u) => {
            const idx = u.col + ',' + u.row;
            if (team === 'player' && cells.includes(idx) && !used.has(idx)) {
              used.add(idx);
              return { ...u };
            }
            return { ...u, _seat: -1 };
          });
          for (const u of out) {
            if (u._seat === undefined) continue;
            let b = cells.find((c) => !used.has(c));
            if (b === undefined) b = cells[out.indexOf(u) % Math.max(1, n)] ?? '0,0'; // more crew than seats: share
            used.add(b);
            const [bc, br] = b.split(',').map(Number);
            u.col = bc;
            u.row = br;
            delete u._seat;
          }
          return out;
        }
        // Castle heroes: one in each built block; one whose place is not built takes a free one.
        function seatCastleCrew(list, team) {
          const seats = castleSpec(team).map((b) => ({ col: b.col, row: b.row }))
            .sort((a, b) => a.row - b.row || Math.abs(a.col - 2) - Math.abs(b.col - 2));
          const isSeat = (u) => seats.some((c) => c.col === u.col && c.row === u.row);
          const free = seats.filter((c) => !list.some((u) => u.col === c.col && u.row === c.row));
          return list.map((u, i) => {
            if (isSeat(u)) return { ...u };
            return { ...u, ...(free.shift() || seats[i % seats.length]) };
          });
        }
        const pCrew = isTeamWarRig('player') ? seatRigCrew(playerCrew, 'player') : seatCastleCrew(playerCrew, 'player');
        for (const u of pCrew) {
          const p = crewCellToWorld(playerX, u.col, u.row, 'player');
          crewUnits.push({ ...u, owner: 'player', x: p.x, y: p.y, maxHp: u.hp, alive: true });
        }
        const eCrew = isTeamWarRig('enemy') ? seatRigCrew(arena.enemyCrew, 'enemy') : seatCastleCrew(arena.enemyCrew, 'enemy');
        for (const u of eCrew) {
          const p = crewCellToWorld(enemyX, u.col, u.row, 'enemy');
          crewUnits.push({ ...u, owner: 'enemy', x: p.x, y: p.y, maxHp: u.hp, alive: true });
        }

        // One hero falls per good hit at best, so big crews need more rounds to finish a battle.
        maxRounds = roundsForCrew(Math.max(pCrew.length, eCrew.length));
        queueWarmup();
        fxWarmUp();
        syncStateToRN();
      }

      function getShooterPos(owner, ammoId) {
        const u = crewUnits.find((c) => c.alive && c.owner === owner && c.ammo === ammoId && !c.frozen)
          || crewUnits.find((c) => c.alive && c.owner === owner && c.ammo === ammoId)
          || crewUnits.find((c) => c.alive && c.owner === owner);
        // the player's selected hero throws from its hand (where the object was held)
        const hw = handWorld[owner + ':' + ammoId];
        if (owner === 'player' && hw && nowSec - hw.t < 0.4) return { x: hw.x, y: hw.y };
        if (u) return rideTo(owner, u.x, u.y);
        const cx = owner === 'player' ? playerX : enemyX;
        return { x: cx + (owner === 'player' ? 45 : -45), y: getGroundY(cx) - 160 };
      }

      // Bomb power: fired from the hull's own cannons, not thrown by a hero.
      // Muzzle tips in the hull art: the castle ship's front gun, and the tank hull's two deck turrets (hull px, left-anchored, same on every length),
      // each with its barrel's tilt (radians up from level) in that art.
      const CASTLE_MUZZLE = [731, 1030, 0]; // (picture px)
      const RIG_TURRET_MUZZLES = [[207, 79, 0.17], [378, 77, 0.22]];
      // World muzzle tips; a = the barrel's direction in shot terms (up from level, toward the foe).
      function hullMuzzles(team) {
        const cx = team === 'player' ? playerX + playerRecoilX : enemyX + enemyRecoilX;
        const pose = getRestPose(cx, team);
        const swell = getFloat(team);
        const rot = pose.slope + swell.rot + (team === 'player' ? playerRock : enemyRock);
        const dirX = team === 'player' ? 1 : -1;
        let pts;
        if (isTeamWarRig(team)) {
          const d = getRigDims(team);
          const rig = team === 'player' ? playerRig : enemyRig;
          const flip = (team === 'player' && RIG_PLAYER_FLIP[rig]) || (team === 'enemy' && !RIG_PLAYER_FLIP[rig]);
          pts = RIG_TURRET_MUZZLES.map(([hx, hy, b]) => {
            const x = -d.rigW / 2 + hx * d.k;
            return { x: flip ? -x : x, y: -d.hullH * d.k + hy * d.k + 6, b };
          });
        } else {
          const ship = castleShip(team);
          const x = (ship.x(CASTLE_MUZZLE[0]) - 441) * CASTLE_K;
          pts = [{ x: team === 'enemy' ? -x : x, y: 6 - (ship.bottom - ship.y(CASTLE_MUZZLE[1])) * CASTLE_K, b: CASTLE_MUZZLE[2] }];
        }
        const c = Math.cos(rot), sn = Math.sin(rot);
        return pts.map((q) => ({ x: cx + q.x * c - q.y * sn, y: pose.y + swell.dy + q.x * sn + q.y * c, a: q.b - rot * dirX }));
      }
      // Launch onto (x1, y1) as close to the barrel's own line (bar) as it can: the fastest, flattest
      // shot that still lands; past 0.28 rad off the barrel it keeps the barrel's line.
      function cannonSolve(x0, y0, x1, y1, bar) {
        const dx = Math.max(40, Math.abs(x1 - x0)), up = y0 - y1;
        let best = null;
        for (let v = 1300; v <= 2500; v += 60) {
          const disc = v ** 4 - GRAVITY * (GRAVITY * dx * dx + 2 * up * v * v);
          if (disc < 0) continue;
          const a = Math.atan((v * v - Math.sqrt(disc)) / (GRAVITY * dx));
          if (!best || Math.abs(a - bar) < Math.abs(best.a - bar)) best = { a, v };
        }
        if (!best) return { a: bar + 0.28, v: 2500 };
        if (Math.abs(best.a - bar) > 0.28) best.a = bar + Math.sign(best.a - bar) * 0.28;
        return best;
      }
      // Directional muzzle blast: flame cone along the barrel, white core, shock ring,
      // a smoke ring punched forward, hot sparks, and side puffs.
      function cannonBlast(x, y, dirX, a) {
        const ux = Math.cos(a) * dirX, uy = -Math.sin(a);
        trails.push({ x, y, ang: Math.atan2(uy, ux), len: 92, wid: 30, life: 0.16, maxLife: 0.16, isCone: true });
        trails.push({ x: x + ux * 10, y: y + uy * 10, r: 34, color: '#fff7d6', life: 0.12, maxLife: 0.12, isFlash: true });
        trails.push({ x: x + ux * 26, y: y + uy * 26, r: 46, color: '#fb923c', life: 0.2, maxLife: 0.2, isFlash: true });
        trails.push({ x: x + ux * 14, y: y + uy * 14, r: 10, maxR: 70, color: 'rgba(254,243,199,0.95)', life: 0.32, maxLife: 0.32, isRing: true });
        for (let i = 0; i < 9; i++) {
          // ring of smoke shot out along the barrel, slowing and spreading
          const side = (i / 8 - 0.5) * 2;
          const sp = 260 + Math.random() * 160;
          trails.push({
            x: x + ux * 8 - uy * side * 6, y: y + uy * 8 + ux * side * 6,
            vx: ux * sp - uy * side * 70, vy: uy * sp + ux * side * 70 - 20,
            r: 7, maxR: 22 + Math.random() * 10, color: i % 3 ? 'rgba(120,113,108,0.75)' : 'rgba(214,211,209,0.8)',
            life: 0.7 + Math.random() * 0.3, maxLife: 1, isDust: true,
          });
        }
        for (let i = 0; i < 14; i++) {
          if (sparks.length > 120) sparks.shift();
          const sa = Math.atan2(uy, ux) + (Math.random() - 0.5) * 0.7;
          const spd = 320 + Math.random() * 420;
          sparks.push({ x, y, vx: Math.cos(sa) * spd, vy: Math.sin(sa) * spd, life: 0.2 + Math.random() * 0.25, maxLife: 0.45, color: Math.random() < 0.5 ? '#fef08a' : '#fb923c' });
        }
        for (let i = 0; i < 5; i++) {
          trails.push({ x: x - ux * 6, y: y - uy * 6 + (Math.random() - 0.5) * 8, vx: -ux * (20 + Math.random() * 40), vy: -25 - Math.random() * 35, r: 9, maxR: 30 + Math.random() * 12, life: 1.1, maxLife: 1.1, isSmoke: true });
        }
      }
      // The power shell: stronger than any hero (castle: one big shell; tank: one per turret).
      // Each cannon glows and rumbles for a moment, then fires along its barrel with a kick.
      const CANNON_CHARGE = 0.34;
      function fireHullCannon(owner) {
        if (!ammoConfigs || !ammoConfigs.goblin_bomber) return;
        const foe = owner === 'player' ? 'enemy' : 'player';
        const targets = blocks.filter((b) => b.owner === foe && b.alive);
        if (!targets.length) return;
        newThrow();
        // aim low on the foe (the bottom floors): a cannon shot comes in flat
        const lowY = Math.max(...targets.map((b) => b.y));
        const low = targets.filter((b) => b.y > lowY - 70);
        const mx = low.reduce((t, b) => t + b.x, 0) / low.length;
        low.sort((a, b) => Math.abs(a.x - mx) - Math.abs(b.x - mx));
        const topHero = Math.max(
          ...Object.values(ammoConfigs).map((c) => (c && typeof c.damage === 'number' ? c.damage : 0)),
          ...crewUnits.filter((u) => u.alive && typeof u.damage === 'number').map((u) => u.damage),
        );
        if (owner === 'player') hitBy = null;
        const muzzles = hullMuzzles(owner);
        const twin = muzzles.length > 1;
        const base = ammoConfigs.goblin_bomber;
        const dirX = owner === 'player' ? 1 : -1;
        isResolvingShot = true;
        resolveTimer = 0;
        sfx('gadget');
        muzzles.forEach((m0, i) => {
          const tgt = low[Math.min(i, low.length - 1)];
          const dmg = Math.round(topHero * (twin ? 1.15 : 1.7));
          const cfg = {
            ...base, cannon: true, lvl: 1, throwType: 'arc', fullDamage: dmg, damage: dmg,
            blastRadius: base.blastRadius * (twin ? 1.15 : 1.4), speedMultiplier: 1,
          };
          const delay = i * 220;
          const at = () => hullMuzzles(owner)[i] || m0;
          // charge: the muzzle glows hotter, sparks crackle, the hull shudders
          [0, 110, 220].forEach((ms, k) => setTimeout(() => {
            if (winner) return;
            const m = at();
            trails.push({ x: m.x, y: m.y, r: 12 + k * 7, color: '#fb923c', life: 0.3, maxLife: 0.3, isFlash: true });
            for (let j = 0; j < 4; j++) {
              if (sparks.length > 120) sparks.shift();
              const sa = Math.random() * Math.PI * 2;
              sparks.push({ x: m.x + Math.cos(sa) * 16, y: m.y + Math.sin(sa) * 16, vx: -Math.cos(sa) * 90, vy: -Math.sin(sa) * 90, life: 0.18, maxLife: 0.18, color: '#fde68a' });
            }
            screenShake = Math.max(screenShake, 1.5 + k);
            shakeTime = 0;
          }, delay + ms));
          setTimeout(() => {
            if (winner) return;
            const m = at();
            const { a, v } = cannonSolve(m.x, m.y, tgt.x, tgt.y, m.a);
            // the shell leaves from just inside the barrel, along its line
            const bx = m.x - Math.cos(a) * dirX * 8, by = m.y + Math.sin(a) * 8;
            projectiles.push({
              owner, targetOwner: foe, cfg, x: bx, y: by,
              vx: Math.cos(a) * v * dirX, vy: -Math.sin(a) * v, gk: 1, age: 0, trailTimer: 0,
            });
            cannonBlast(m.x, m.y, dirX, a);
            if (owner === 'player') { playerRecoilX = Math.min(playerRecoilX, -22); playerRock = -0.06; }
            else { enemyRecoilX = Math.max(enemyRecoilX, 22); enemyRock = 0.06; }
            screenShake = Math.max(screenShake, 11);
            shakeTime = 0;
            camPunch = Math.max(camPunch, -0.03);
            sfx(shotSound('iron_ball'));
            // smoke keeps curling out of the barrel for a moment
            [120, 260, 420].forEach((ms) => setTimeout(() => {
              const q = at();
              trails.push({ x: q.x, y: q.y, vx: Math.cos(q.a) * dirX * 30, vy: -40, r: 6, maxR: 20, life: 0.9, maxLife: 0.9, isSmoke: true });
            }, ms));
          }, delay + CANNON_CHARGE * 1000);
        });
        sfxPrepare([hitSound('goblin_bomber'), ...wallSoundsOf(foe), 'collapse']);
        powerText(owner, 'HULL CANNON!', '#fb923c');
        postToRN({ type: 'SHOT_FIRED', owner, ammo: 'goblin_bomber' });
        syncStateToRN();
      }

      // Castles driven close together: every throw is slower, for both sides alike, so the whole
      // pull still lands on the castle (even the softest pull used to fly right over a near one).
      // Range goes with speed squared, so this keeps the same feel at any distance.
      function closeShotK() {
        const gap = Math.abs(enemyX - playerX), normal = Math.abs(ENEMY_CX - PLAYER_CX) || 1;
        return Math.min(1, Math.max(0.55, Math.sqrt(gap / normal)));
      }
      function getShotSpeed(owner, power, cfg) {
        const bonus = owner === 'player' ? getMoveBonus() : 1.0;
        return (680 + power * 520) * cfg.speedMultiplier * bonus * closeShotK();
      }

      function spawnDebris(x, y, color, count, dirX = 0, dirY = -1) {
        for (let i = 0; i < count; i++) {
          if (debris.length > 60) debris.shift();
          const spread = (Math.random() - 0.5) * 2.2;
          const speed = 150 + Math.random() * 290;
          const ang = Math.atan2(dirY, dirX) + spread;
          debris.push({
            x: x + (Math.random() - 0.5) * 24,
            y: y + (Math.random() - 0.5) * 24,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed - 120 - Math.random() * 140,
            rot: Math.random() * 6.28,
            vrot: (Math.random() - 0.5) * 12,
            size: 3.5 + Math.random() * 5,
            color,
            life: 1.4 + Math.random() * 0.8,
            maxLife: 2.2,
          });
        }
      }

      // Real textured chunks of the castle's own wall fly off where it was hit.
      function spawnCastleDebris(hitX, hitY, targetOwner, count, dirX, dirY, material) {
        const sheet = isTeamWarRig(targetOwner) ? null : getCastleSheet(targetOwner, material);
        const [fx, fy, fw, fh] = CASTLE_GEO.art['12'];
        const frame = sheet ? { x: fx, y: fy, w: fw, h: fh } : null;
        const cx = targetOwner === 'player' ? playerX : enemyX;
        const gy = getGroundY(cx);
        const { drawW, drawH } = getCastleDrawSize(targetOwner);
        const lx = hitX - cx;
        const ly = hitY - gy;
        const uNorm = Math.max(0.08, Math.min(0.92, (lx + drawW / 2) / drawW));
        const vNorm = Math.max(0.08, Math.min(0.92, (drawH + ly - 6) / drawH));

        for (let i = 0; i < count; i++) {
          if (debris.length > 60) debris.shift();
          const isBig = i < Math.ceil(count * 0.35);
          const size = isBig ? (9 + Math.random() * 5) : (5 + Math.random() * 4);
          const spread = (Math.random() - 0.5) * 1.9;
          const speed = (isBig ? 140 : 210) + Math.random() * 250;
          const ang = Math.atan2(-dirY, -dirX) + spread;
          const su = Math.max(0.22, Math.min(0.76, uNorm + (Math.random() - 0.5) * 0.14));
          const sv = Math.max(0.32, Math.min(0.78, vNorm + (Math.random() - 0.5) * 0.14));
          debris.push({
            x: hitX + (Math.random() - 0.5) * 20,
            y: hitY + (Math.random() - 0.5) * 20,
            vx: Math.cos(ang) * speed + dirX * 90,
            vy: Math.sin(ang) * speed - 130 - Math.random() * 160,
            rot: Math.random() * 6.28,
            vrot: (Math.random() - 0.5) * 11,
            size,
            img: sheet,
            sx: frame ? frame.x + frame.w * su : 0,
            sy: frame ? frame.y + frame.h * sv : 0,
            sw: frame ? frame.w * (isBig ? 0.11 : 0.07) : 16,
            sh: frame ? frame.h * (isBig ? 0.11 : 0.07) : 16,
            color: '#92400e',
            life: 1.5 + Math.random() * 0.9,
            maxLife: 2.4,
          });
        }
      }

      const throwColor = (ammoId) =>
          ammoId === 'wizard' ? '#d946ef' :
          ammoId === 'goblin_bomber' ? '#f97316' :
          ammoId === 'archer' ? '#fde047' :
          ammoId === 'frost_golem' ? '#38bdf8' :
          ammoId === 'pyro_drake' ? '#f97316' :
          ammoId === 'venomfin_reaver' ? '#84cc16' :
          ammoId === 'kraken_corsair' ? '#2dd4bf' : '#fb923c';
${BATTLE_FX}
      // ---------- Water (arena battles) ----------
      // Every castle rides the swell a little. Only the picture moves: walls, hits and the shot's
      // path stay put, and the swell calms down while the player aims. (A big wave is different:
      // see below, it moves the aim and the target for real.)
      const floatCalm = { player: 1, enemy: 1 };
      function getFloat(team) {
        if (!isWater()) return { dy: 0, rot: 0 };
        const k = floatCalm[team];
        const ph = team === 'player' ? 0 : 2.4;
        const r = ride[team];
        return { dy: Math.sin(nowSec * 1.5 + ph) * 3 * k + r.dy, rot: Math.sin(nowSec * 1.1 + ph + 0.8) * 0.009 * k + r.rot };
      }

      // ---- Big wave ----
      // Now and then a big wave runs across the water, from either side. It lifts and tilts each
      // castle as it passes under it, and the castle keeps rocking for a moment afterwards.
      // While a castle leans, its shots leave leaning too (the aim guide shows it live), and the
      // walls and heroes a shot has to hit are where the rocking castle really is.
      const WAVE_H = 62; // px, crest above the still water
      const WAVE_CRESTS = [[0, 1], [205, 0.62], [390, 0.36]]; // px behind the front, share of the height
      const WAVE_W = 78; // px, half width of a crest
      const WAVE_AIM = 1.7; // how much of the castle's lean goes into the shot
      const RIDE_MAX = 0.22; // rad, the most a castle leans (a huge wave)
      // Waves on the water now: { dir, x (the front), k (height), wk (crest width), speed, hit, spray }.
      // A wave is small, medium or big at random, from the left or the right, and now and
      // then one comes from each side at once.
      let waves = [];
      const WAVE_SIZES = [
        { name: 'small', p: 0.35, k: [0.4, 0.58], wk: 0.8, speed: 470 },
        { name: 'medium', p: 0.4, k: [0.75, 0.95], wk: 1, speed: 430 },
        { name: 'big', p: 0.25, k: [1.2, 1.5], wk: 1.3, speed: 380 },
      ];
      function rollWaveSize() {
        let r = Math.random();
        for (const z of WAVE_SIZES) { if ((r -= z.p) <= 0) return z; }
        return WAVE_SIZES[1];
      }
      let waveDue = 12; // seconds of battle until the next one
      let waveFor = ''; // who it is meant to catch: 'foe' (about to throw) or 'any'
      const ride = { player: { dy: 0, vy: 0, rot: 0, vr: 0 }, enemy: { dy: 0, vy: 0, rot: 0, vr: 0 } };
      function calmWater() {
        waves = [];
        waveDue = 9 + Math.random() * 12;
        waveFor = '';
        for (const t of ['player', 'enemy']) ride[t] = { dy: 0, vy: 0, rot: 0, vr: 0 };
      }
      // Height of the big wave over the still water at x.
      function waveH(x) {
        if (!waves.length) return 0;
        let total = 0;
        for (const w of waves) {
          let h = 0;
          for (const [back, share] of WAVE_CRESTS) {
            const d = (x - (w.x - w.dir * back * w.wk)) / (WAVE_W * w.wk);
            if (d > -3.2 && d < 3.2) h += share * Math.exp(-d * d);
          }
          total += h * WAVE_H * w.k;
        }
        return total;
      }
      function addWave(dir, size) {
        const k = size.k[0] + Math.random() * (size.k[1] - size.k[0]);
        waves.push({ dir, k, wk: size.wk, speed: size.speed * (0.92 + Math.random() * 0.16), x: dir > 0 ? -230 : WORLD_W + 230, hit: {}, spray: 0 });
      }
      // dir: 1 from the left, -1 from the right, 0 one from each side at once
      function startWave(dir) {
        const size = rollWaveSize();
        if (dir === 0) {
          addWave(1, size);
          addWave(-1, Math.random() < 0.5 ? size : rollWaveSize());
        } else addWave(dir, size);
        waveDue = 13 + Math.random() * 15;
        waveFor = '';
        sfx('boat_wave');
        const big = waves.some((w) => w.k >= 1.2);
        const label = dir === 0 ? 'WAVES BOTH SIDES!' : big ? 'HUGE WAVE!' : size.name === 'medium' ? 'BIG WAVE!' : 'WAVE!';
        if (label !== 'WAVE!') call(label, true, { slot: 'wave', size: big || dir === 0 ? 0.85 : 0.7, life: 1.3, color: '#7dd3fc', edge: '#0c4a6e' });
      }
      function updateWave(dt) {
        if (!isWater() || practiceMode || blocks.length === 0) return;
        if (!waves.length && introTimer <= 0 && !winner) {
          waveDue -= dt;
          if (waveDue <= 0) {
            if (!waveFor) waveFor = Math.random() < 0.45 ? 'foe' : 'any';
            // Meant for the enemy: it sets off as your shot lands, so it is there when the enemy throws.
            const foeNext = turn === 'player' && isResolvingShot && !pendingShot && projectiles.length === 0;
            // Any other time: not in the middle of a throw, nor when you have no time left to wait it out.
            // On your turn it comes while you aim (or after a few seconds, if you do not).
            const open = !isResolvingShot && (turn === 'enemy' || (turnTimer > 8 && (isAiming || waveDue < -5)));
            // either side at random (each as likely), and one in five times from both sides
            const dir = Math.random() < 0.2 ? 0 : Math.random() < 0.5 ? 1 : -1;
            if (waveFor === 'foe' && foeNext) startWave(dir);
            else if ((waveFor === 'any' || waveDue < -14) && open) startWave(dir);
          }
        }
        for (const w of waves) {
          w.x += w.dir * w.speed * dt;
          w.spray += dt;
          if (w.spray > 0.045) {
            // foam blown off the crest
            w.spray = 0;
            const x = w.x + (Math.random() - 0.3) * 50 * w.dir;
            trails.push({
              x, y: getSurfaceY(x) - waveH(x) - 2, vx: w.dir * (120 + Math.random() * 190), vy: -(50 + Math.random() * 120),
              r: 2 + Math.random() * 3, color: rgba(waterColors().foam, 1), life: 0.6, maxLife: 0.6, isDrop: true, floor: getSurfaceY(x) + 3,
            });
          }
          for (const team of ['player', 'enemy']) {
            const side = (team === 'player' ? playerX : enemyX) - w.dir * 130; // the side it runs into
            if (w.hit[team] || (w.x - side) * w.dir < 0) continue;
            w.hit[team] = true;
            spawnSplash(side, 1.25 * Math.min(1.4, w.k));
            screenShake = Math.max(screenShake, 6 * w.k);
            shakeTime = 0;
            if (team === 'player') buzz('fight');
          }
          const end = (WAVE_CRESTS[WAVE_CRESTS.length - 1][0] + WAVE_W * 3) * w.wk;
          if (w.dir > 0 ? w.x - end > WORLD_W + 230 : w.x + end < -230) w.gone = true;
        }
        if (waves.some((w) => w.gone)) waves = waves.filter((w) => !w.gone);
        // The hull follows the water under it like a float on a spring: up and over the crest,
        // then a few smaller swings until it is still again.
        for (const team of ['player', 'enemy']) {
          const r = ride[team];
          const cx = team === 'player' ? playerX : enemyX;
          const l = waveH(cx - 115), m = waveH(cx), q = waveH(cx + 115);
          const wantY = -(l + m + q) / 3 * 0.72;
          const wantR = Math.atan2(l - q, 230) * 0.46; // left side up = leaning right
          r.vy += ((wantY - r.dy) * 38 - r.vy * 5.5) * dt;
          r.dy += r.vy * dt;
          r.vr += ((wantR - r.rot) * 20 - r.vr * 1.1) * dt;
          r.rot = Math.max(-RIDE_MAX, Math.min(RIDE_MAX, r.rot + r.vr * dt));
          if (!waves.length && Math.abs(r.dy) < 0.05 && Math.abs(r.rot) < 0.0006 && Math.abs(r.vr) < 0.004 && Math.abs(r.vy) < 0.2) ride[team] = { dy: 0, vy: 0, rot: 0, vr: 0 };
        }
      }
      // What a castle's lean does to its shots, in shot terms (up from level, toward the foe).
      const waveAim = (team) => ride[team].rot * (team === 'player' ? -1 : 1) * WAVE_AIM;
      const riding = (team) => ride[team].rot !== 0 || ride[team].dy !== 0;
      // A spot on a castle at rest -> where the wave has it now, and back again.
      function rideTo(team, x, y) {
        const cx = team === 'player' ? playerX : enemyX;
        const cy = getRestPose(cx, team).y;
        const r = ride[team], c = Math.cos(r.rot), n = Math.sin(r.rot);
        return { x: cx + (x - cx) * c - (y - cy) * n, y: cy + r.dy + (x - cx) * n + (y - cy) * c };
      }
      function rideFrom(team, x, y) {
        const cx = team === 'player' ? playerX : enemyX;
        const cy = getRestPose(cx, team).y;
        const r = ride[team], c = Math.cos(r.rot), n = Math.sin(r.rot);
        const dx = x - cx, dy = y - cy - r.dy;
        return { x: cx + dx * c + dy * n, y: cy - dx * n + dy * c };
      }
      // Draws things that sit on walls and heroes (fire, ice, stars) where the wave has them now.
      function drawRiding(draw) {
        if (!riding('player') && !riding('enemy')) { draw(); return; }
        const kept = [];
        for (const o of blocks.concat(crewUnits)) {
          if (!riding(o.owner)) continue;
          kept.push([o, o.x, o.y]);
          const p = rideTo(o.owner, o.x, o.y);
          o.x = p.x;
          o.y = p.y;
        }
        try { draw(); } finally { for (const [o, x, y] of kept) { o.x = x; o.y = y; } }
      }
      const waterWave = (x) => Math.sin(x * 0.021 + nowSec * 1.15) * 3.6 + Math.sin(x * 0.048 - nowSec * 0.8) * 1.6 - waveH(x);
      const WATER_GLINTS = [];
      for (let i = 0; i < 46; i++) {
        const n = (k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
        WATER_GLINTS.push({ x: n(1), y: n(2), w: 18 + n(3) * 40, a: 0.2 + n(4) * 0.26, v: 5 + n(5) * 9 });
      }
      let waterPaint = null; // gradients, made once per arena
      function drawWaterFront(x0, x1) {
        const C = waterColors();
        const S = getSurfaceY(0);
        const bottom = WORLD_H + 300;
        if (!waterPaint || waterPaint.arena !== currentArena || waterPaint.ctx !== ctx) {
          const top = ctx.createLinearGradient(0, S - 6, 0, S + 150);
          top.addColorStop(0, rgba(C.light, 0.75));
          top.addColorStop(0.16, rgba(mixRgb(C.light, C.body, 0.16), 1));
          top.addColorStop(1, rgba(C.body, 1));
          const deep = ctx.createLinearGradient(0, S + 46, 0, WORLD_H + 20);
          deep.addColorStop(0, rgba(mixRgb(C.light, C.body, 0.55), 1));
          deep.addColorStop(1, rgba(C.deep, 1));
          waterPaint = { arena: currentArena, ctx, top, deep, foam: rgba(C.foam, 1) };
        }
        const P = waterPaint;
        const step = 18;
        x0 = Math.floor(x0 / step) * step;
        const near = (x) => S + waterWave(x);
        const low = (x) => S + 54 + Math.sin(x * 0.013 + 4.4 - nowSec * 0.55) * 6 - waveH(x) * 0.45;
        const trace = (fn, dy) => {
          ctx.beginPath();
          ctx.moveTo(x0, fn(x0) + dy);
          for (let x = x0 + step; x < x1 + step; x += step) ctx.lineTo(x, fn(x) + dy);
        };
        const fillBelow = (fn, style) => {
          trace(fn, 0);
          ctx.lineTo(x1 + step, bottom);
          ctx.lineTo(x0, bottom);
          ctx.closePath();
          ctx.fillStyle = style;
          ctx.fill();
        };
        const glints = (from, to, yA, yB) => {
          const span = WORLD_W + 2 * BG_EDGE;
          ctx.fillStyle = P.foam;
          for (let i = from; i < to; i++) {
            const g = WATER_GLINTS[i];
            const gx = ((g.x * span + nowSec * g.v) % span) - BG_EDGE;
            if (gx > x1 || gx + g.w < x0) continue;
            ctx.globalAlpha = g.a;
            ctx.fillRect(gx, yA + g.y * (yB - yA), g.w, 2.6);
          }
          ctx.globalAlpha = 1;
        };
        ctx.save();
        ctx.lineJoin = 'round';
        fillBelow(near, P.top);
        glints(0, 24, S + 14, S + 46);
        fillBelow(low, P.deep);
        glints(24, 46, S + 72, WORLD_H - 4);
        ctx.strokeStyle = P.foam;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 2.5;
        trace(low, 0);
        ctx.stroke();
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = 4;
        trace(near, 0);
        ctx.stroke();
        // white caps: thick foam over each crest, streaks running down its back
        for (const bigWave of waves) {
          ctx.lineCap = 'round';
          for (const [back, share] of WAVE_CRESTS) {
            const at = bigWave.x - bigWave.dir * back * bigWave.wk;
            if (at < x0 - 90 || at > x1 + 90) continue;
            for (const [from, to, dy, w, a] of [[-46, 38, 1, 11, 0.95], [-78, -20, 13, 5, 0.6], [-96, -44, 25, 3.5, 0.42]]) {
              ctx.globalAlpha = a;
              ctx.lineWidth = w * (0.45 + 0.55 * share) * Math.min(1.3, 0.55 + 0.45 * bigWave.k);
              ctx.beginPath();
              for (let i = 0; i <= 8; i++) {
                const x = at + bigWave.dir * (from + ((to - from) * i) / 8);
                const y = near(x) + dy;
                if (i) ctx.lineTo(x, y);
                else ctx.moveTo(x, y);
              }
              ctx.stroke();
            }
          }
        }
        ctx.restore();
      }
      // ---------- 2X zone (castle and tank battles) ----------
      // Some turns a green stretch lights up near the side whose turn it is (never both sides at
      // once). Drive one end of the hull into it and throw from there: every object is doubled.
      // Both sides get the same number of zones (they are dealt in shuffled pairs, so nobody is ever
      // more than one ahead), from the same range of distances.
      const ZONE_SIZES = [105, 76]; // px, half its length (the short one when two long tanks leave little road)
      const ZONE_GAP = 45; // px of road two tanks keep when one drives for a zone
      const ZONE_IN = 35; // px the end of the hull has to be past the zone's edge
      const ZONE_NEAR = 90, ZONE_FAR = 230; // px a side has to drive to be in
      const ZONE_TANK = 0.88; // the most of a full tank that drive may need
      const ZONE_FRONT = 220; // px ahead of its usual spot a side may go for a zone
      const ZONE_GO = { weaker: 0.7, equal: 0.8, stronger: 0.88, boss: 0.95 }; // how often the enemy drives for it
      let zone = null; // { team, x, toX (the hull's x that puts it right in), t, lit, done, out }
      let zoneTurn = 'player'; // the turn it was last rolled for
      // Zones come a round at a time: in a zone round BOTH sides get one, of the same kind (2X or
      // BOOST), each on its own turn.
      let zoneBag = []; // who still gets this round's zone, in turn order
      let zoneKind = 'double'; // this round's kind
      let zoneWait = 1; // rounds still to go before the next zone round
      function clearZone() {
        zone = null;
        zoneTurn = turn; // (the very first turn has none)
        zoneBag = [];
        zoneWait = 1 + Math.floor(Math.random() * 2);
      }
      // Where the two ends of the hull / track stand, from its middle.
      const hullFoot = (team) => (isTeamWarRig(team) ? Math.max(60, getRigDims(team).rigW / 2 - 64) : 105);
      // Blue BOOST zone (the other kind): reaching it heals that side's heroes and makes its next
      // throw hit harder. (Only one zone is ever out, of either kind.)
      const BOOST_HEAL = 0.2; // share of each living hero's full health
      const BOOST_DMG = 1.3; // the next throw's damage
      const doubleZone = (team) => inZone(team) && zone.kind === 'double';
      function boostSide(team) {
        let healed = 0;
        for (const u of crewUnits) {
          if (!u.alive || u.owner !== team) continue;
          const add = Math.min(u.maxHp - u.hp, Math.round(u.maxHp * BOOST_HEAL));
          if (add > 0) {
            u.hp += add;
            healed += add;
            floatText({ x: u.x, y: u.y - 58, text: '+' + add, color: '#7dd3fc', life: 1.1, maxLife: 1.1, scale: 0.72 });
          }
          trails.push({ x: u.x, y: u.y - 20, r: 6, maxR: 38, color: 'rgba(56,189,248,0.9)', life: 0.55, maxLife: 0.55, isRing: true });
        }
        heroFx[team].zoneBoost = 1;
        powerText(team, healed > 0 ? 'HEALED + POWER UP!' : 'POWER UP!', '#7dd3fc');
        syncStateToRN();
      }
      function inZone(team) {
        if (!zone || zone.team !== team || zone.done) return false;
        const cx = team === 'player' ? playerX : enemyX, f = hullFoot(team);
        return Math.min(Math.abs(cx - f - zone.x), Math.abs(cx + f - zone.x)) < zone.half - ZONE_IN;
      }
      // How far (x) a side can really drive this turn: [furthest left, furthest right].
      function zoneReach(team) {
        const reach = (155 / FUEL_BURN) * castleSpeedMult * ZONE_TANK; // (the enemy is held to your tank's reach)
        const tanks = isTankBattle();
        if (team === 'player') {
          const back = playerHomeX - (tanks ? PLAYER_BACK_LIMIT : CASTLE_BACK_LIMIT);
          const front = Math.min(Math.max(PLAYER_CX, playerHomeX) + ZONE_FRONT, tanks ? getPlayerMaxX(ZONE_GAP) : enemyX - 400);
          return [Math.max(back, playerX - reach), Math.min(front, playerX + reach)];
        }
        const front = Math.max(ENEMY_CX - ZONE_FRONT, tanks ? getEnemyMinX(ZONE_GAP) : playerX + 400);
        const back = isTeamWarRig(team) ? WORLD_W - getRigDims('enemy').rigW / 2 - 4 : ENEMY_CX + 110;
        return [Math.max(front, enemyX - reach), Math.min(back, enemyX + reach)];
      }
      function makeZone(team) {
        const cx = team === 'player' ? playerX : enemyX;
        const foe = team === 'player' ? 'enemy' : 'player';
        const foeEdge = team === 'player' ? enemyX - getHalfW('enemy') : playerX + getHalfW('player');
        const reach = zoneReach(team);
        const spots = [];
        for (const half of ZONE_SIZES) for (const dir of spots.length ? [] : [-1, 1]) {
          const room = dir < 0 ? cx - reach[0] : reach[1] - cx;
          const toFoe = dir === (team === 'player' ? 1 : -1);
          // from the hull's middle to the zone's far edge, without the drive itself
          const rest = hullFoot(team) + 2 * half - ZONE_IN;
          const space = toFoe ? (foeEdge - cx) * dir - 8 : (dir < 0 ? cx + 40 : WORLD_W + 40 - cx);
          const hi = Math.min(ZONE_FAR, room, space - rest);
          if (hi < ZONE_NEAR) continue;
          const need = hi - Math.pow(Math.random(), 1.4) * (hi - ZONE_NEAR); // more often far than near
          spots.push({ x: cx + dir * (need + rest - half), toX: cx + dir * Math.min(need + 25, room), dir, half });
        }
        if (!spots.length) return null;
        const at = spots[Math.floor(Math.random() * spots.length)];
        return { team, foe, kind: zoneKind, x: at.x, toX: at.toX, dir: at.dir, half: at.half, t: 0, lit: 0, wasIn: false, done: false, out: 0 };
      }
      // As its throw flies, a side that went for a zone rolls back to its usual spot. So does one
      // that stands where the next zone would not fit: both sides always have the same room.
      function rollHome(team) {
        if (practiceMode) return;
        const went = zone && zone.team === team;
        if (!went && (zoneBag.length ? makeZone(zoneBag[0]) : makeZone('player') && makeZone('enemy'))) return;
        const from = team === 'player' ? playerX : enemyX;
        const to = team === 'player' ? playerHomeX : enemyHomeX;
        if (Math.abs(to - from) < 12) return;
        shoves.push({ team, from, to, dir: Math.sign(to - from), t: -0.25, secs: 0.5 + Math.abs(to - from) / 170, home: true });
      }
      function updateZone(dt) {
        if (practiceMode || blocks.length === 0) return;
        if (turn !== zoneTurn) {
          zoneTurn = turn;
          if (zone && !zone.done) rollHome(zone.team); // (its turn ran out on the way)
          zone = null;
          // a new round: is it a zone round, and of which kind?
          if (!zoneBag.length && turn === firstTurn) {
            if (zoneWait > 0) zoneWait--;
            else {
              zoneBag = [turn, turn === 'player' ? 'enemy' : 'player'];
              zoneKind = Math.random() < 0.5 ? 'double' : 'boost';
            }
          }
          if (!winner && zoneBag[0] === turn) {
            zone = makeZone(turn); // (no room for one right now: the same side gets it on its next turn)
            if (zone) {
              zoneBag.shift();
              if (!zoneBag.length) zoneWait = 1 + Math.floor(Math.random() * 3);
              sfx('gadget');
              if (zone.kind === 'boost') call('BOOST ZONE!', turn === 'player', { slot: 'wave', size: 0.7, life: 1.2, color: '#7dd3fc', edge: '#0c4a6e' });
              else call('2X ZONE!', turn === 'player', { slot: 'wave', size: 0.7, life: 1.2, color: '#a3ff4d', edge: '#14532d' });
            }
          }
        }
        if (!zone) return;
        zone.t += dt;
        const on = inZone(zone.team);
        if (on && !zone.wasIn) {
          sfx('portal');
          if (zone.team === 'player') buzz('tick');
          trails.push({ x: zone.x, y: getSurfaceY(zone.x) - 10, r: 20, maxR: 110, color: zone.kind === 'boost' ? 'rgba(125,211,252,0.95)' : 'rgba(190,255,90,0.95)', life: 0.45, maxLife: 0.45, isRing: true });
          // a boost is taken the moment the hull gets there
          if (zone.kind === 'boost') {
            boostSide(zone.team);
            zone.done = true;
          }
        }
        zone.wasIn = on;
        zone.lit += ((on ? 1 : 0) - zone.lit) * Math.min(1, dt * 9);
        if (zone.done || winner) {
          zone.out += dt; // (it fades out; it is cleared when the turn ends)
        }
      }
      function drawZone() {
        if (!zone) return;
        const z = zone;
        const blue = z.kind === 'boost';
        // light, its edge and the bright line, the sign's post and lit word, and the word
        const C = blue
          ? { glow: '90,190,255', body: '40,150,245', deep: '30,130,235', halo: 'rgba(125,211,252,0.45)', line: '#38bdf8', post: ['#2f7fc4', '#174a7a'], lit: '#bae6fd', word: 'BOOST', size: 19 }
          : { glow: '120,255,60', body: '70,235,20', deep: '60,210,10', halo: 'rgba(120,255,60,0.45)', line: '#39ff14', post: ['#4d9a2a', '#2c5c17'], lit: '#d9ff6b', word: '2X', size: 30 };
        const show = Math.min(1, z.t / 0.3) * Math.max(0, 1 - z.out / 0.5);
        if (show <= 0) return;
        const wet = isWater();
        const yAt = (x) => (wet ? getSurfaceY(x) + waterWave(x) : getGroundY(x));
        const l = z.x - z.half, q = z.x + z.half;
        const tilt = Math.atan2(yAt(q) - yAt(l), q - l);
        const up = 84, down = 78; // above / below the surface line
        // a spot h px straight out of the road at x (negative = into it)
        const pt = (x, h) => [x + Math.sin(tilt) * h, yAt(x) - Math.cos(tilt) * h];
        const N = 10;
        const edge = (h, back) => {
          for (let i = 0; i <= N; i++) ctx.lineTo(...pt(l + ((q - l) * (back ? N - i : i)) / N, h));
        };
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        // green light standing on the road and soaking into it
        ctx.save();
        ctx.beginPath();
        edge(up, false);
        edge(-down, true);
        ctx.closePath();
        ctx.clip();
        const mid = pt(z.x, 0), a = pt(z.x, up), b = pt(z.x, -down);
        const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
        const on = 0.16 * z.lit + 0.05 * Math.sin(nowSec * 5);
        g.addColorStop(0, 'rgba(' + C.glow + ',0)');
        g.addColorStop(0.5, 'rgba(' + C.body + ',' + (0.5 + on) + ')');
        g.addColorStop(0.56, 'rgba(' + C.deep + ',' + (0.62 + on) + ')');
        g.addColorStop(1, 'rgba(' + C.deep + ',' + (0.2 + on * 0.5) + ')');
        ctx.globalAlpha = show;
        ctx.fillStyle = g;
        ctx.fillRect(l - 60, mid[1] - 170, q - l + 120, 340);
        // white arrows climbing up through the ground
        const rise = (nowSec * (0.7 + z.lit * 0.9)) % 1;
        ctx.fillStyle = '#ffffff';
        for (let row = 0; row < 5; row++) {
          const h = -down - 14 + (row + rise) * 24;
          if (h > -9) continue;
          ctx.globalAlpha = show * Math.min(1, (h + down + 14) / 22) * Math.min(1, (-9 - h) / 9) * 0.88;
          for (let col = -4; col <= 3; col++) {
            const c = pt(z.x + col * 30 + (row % 2 ? 15 : 0), h);
            const cs = Math.cos(tilt), sn = Math.sin(tilt);
            ctx.beginPath();
            [[0, -8], [12, 2], [12, 9], [0, -1], [-12, 9], [-12, 2]].forEach(([x, y], i) => {
              const X = c[0] + x * cs - y * sn, Y = c[1] + x * sn + y * cs;
              if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
            });
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
        // the bright line along the surface
        ctx.globalAlpha = show;
        for (const [w, col] of [[11 + z.lit * 5, C.halo], [6, C.line]]) {
          ctx.strokeStyle = col;
          ctx.lineWidth = w;
          ctx.beginPath();
          edge(0, false);
          ctx.stroke();
        }
        // white ends
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = 3;
        for (const x of [l, q]) {
          ctx.beginPath();
          ctx.moveTo(...pt(x, up * 0.72));
          ctx.lineTo(...pt(x, -down));
          ctx.stroke();
        }
        // the wooden sign (2X / BOOST) at the far end
        const s = pt(z.dir > 0 ? q : l, 0);
        const pop = Math.min(1, z.t / 0.35);
        const k = 1.3 * (1 - Math.pow(1 - pop, 3)) * (1 + z.lit * (0.18 + 0.05 * Math.sin(nowSec * 9)));
        ctx.translate(s[0], s[1]);
        ctx.rotate(tilt * 0.6 + Math.sin(nowSec * 2.2) * 0.02);
        ctx.scale(k, k);
        ctx.fillStyle = C.post[0];
        ctx.strokeStyle = C.post[1];
        ctx.lineWidth = 2.5;
        roundRectPath(ctx, -5, -66, 10, 72, 3);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#6b3410';
        ctx.lineWidth = 3;
        for (const [x, y, w, col, rot] of [[-33, -82, 66, '#c9772e', 0.03], [-31, -62, 62, '#b5651f', -0.03]]) {
          ctx.save();
          ctx.rotate(rot);
          ctx.fillStyle = col;
          roundRectPath(ctx, x, y, w, 20, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,220,160,0.35)';
          ctx.fillRect(x + 6, y + 4, w - 12, 2.5);
          ctx.restore();
        }
        ctx.font = C.size + 'px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#5a2a0a';
        ctx.strokeText(C.word, 0, -61);
        ctx.fillStyle = z.lit > 0.5 ? C.lit : '#ffffff';
        ctx.fillText(C.word, 0, -62);
        ctx.restore();
      }
      // Foam where the water meets a hull; it piles up behind while the castle sails.
      function drawHullFoam(team, cx, vel) {
        const { k: shipK } = castleShip(team);
        const S = getSurfaceY(cx);
        ctx.save();
        ctx.fillStyle = waterPaint ? waterPaint.foam : '#ffffff';
        ctx.beginPath();
        for (const side of [-1, 1]) {
          const push = Math.max(0, -side * vel); // the stern side
          for (let i = 0; i < 7; i++) {
            const n = wreckNoise(i + (side > 0 ? 9 : 0), 6);
            const r = (6 + n * 6) * (1 - 0.07 * i) * (1 + 0.14 * Math.sin(nowSec * 3 + i * 1.9 + side)) * (1 + push * 0.5);
            const x = cx + side * (126 * shipK + i * (8 + push * 7));
            const y = S + 2 + i * 0.7 + waterWave(x) * 0.8;
            ctx.moveTo(x + r * 1.5, y);
            ctx.ellipse(x, y, r * 1.5, r * 0.62, 0, 0, Math.PI * 2);
          }
        }
        ctx.globalAlpha = 0.92;
        ctx.fill();
        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(cx, S + 9, 142 * shipK + Math.sin(nowSec * 1.7) * 5, 13, 0, 0.18, Math.PI - 0.18);
        ctx.stroke();
        ctx.restore();
      }
      // A shot (big) or a piece of wall (small) goes into the water: the pieces are heard once (sfxFall).
      // What falls after a hit is heard once per throw, softly: not every piece and every hop of it.
      let fallHeard = -1;
      function sfxFall(name) {
        if (fallHeard === throwNo) return;
        fallHeard = throwNo;
        sfx(name);
      }
      function spawnSplash(x, power) {
        const y = getSurfaceY(x);
        if (power > 0.5) sfx('splash');
        else sfxFall('plop');
        const col = rgba(waterColors().foam, 1);
        trails.push({ x, y: y + 3, r: 10 * power, maxR: 78 * power, color: col, life: 0.75, maxLife: 0.75, isRipple: true });
        if (power > 0.5) trails.push({ x, y: y + 4, r: 17 * power, maxR: 96 * power, color: col, life: 0.62, maxLife: 0.62, isColumn: true });
        const n = Math.round(power > 0.5 ? 14 * power : 3);
        for (let i = 0; i < n; i++) {
          const side = Math.random() - 0.5;
          trails.push({
            x: x + side * 22 * power, y: y - 2,
            vx: side * 330 * power, vy: -(130 + Math.random() * 250) * Math.sqrt(power),
            r: 2 + Math.random() * 3.6 * power, color: col, life: 0.8, maxLife: 0.8, isDrop: true, floor: y + 3,
          });
        }
      }

      // --- NEW: wheel dust burst used for start / brake / enemy move ---
      function spawnDustBurst(x, rearSign, count, power) {
        const col = dustColor();
        for (let i = 0; i < count; i++) {
          const dxp = x + rearSign * (95 + Math.random() * 50);
          trails.push({
            x: dxp,
            y: getSurfaceY(dxp) - 3,
            vx: rearSign * (30 + Math.random() * 60) * power,
            vy: -16 - Math.random() * 30 * power,
            r: 5 + Math.random() * 3,
            maxR: 16 + Math.random() * 10 * power,
            color: col,
            life: 0.6,
            maxLife: 0.6,
            isDust: true,
          });
        }
      }

      let lastKnock = -9;
      function triggerImpact({ x, y, dirX, dirY, damage, targetOwner, castleHit, silent, ammoId }) {
        const dmgScale = Math.max(0.65, Math.min(1.65, damage / 60));
        const blastK = 1.15; // the burst against the wall it hits
        // (A shot that went into the water already made its splash.)
        if (!silent && (castleHit || !isWater())) {
          const hitName = impactSound(ammoId, castleHit);
          sfx(hitName);
          if (!castleHit && hitName !== 'hit_ground') sfx('hit_ground');
        }
        if (isWater()) {
          // A miss is over once it is in the water: the splash (drawn as it went in) is all there is.
          if (!castleHit) {
            screenShake = Math.max(screenShake, 3 + dmgScale * 2);
            shakeTime = 0;
            return;
          }
          // A blast beside the hull shows on the surface, not below it.
          y = Math.min(y, getSurfaceY(x) - 8);
        }

        // 1. Stamp persistent crater + scorch + real-texture shards into offscreen damage layers
        let hitMat = 'wood';
        let hitRigMat = null; // the castle rig piece's level ('wood' .. 'stone'), if a rig was hit
        if (castleHit) {
          let bestDist = Infinity;
          for (const b of blocks) {
            if (b.owner !== targetOwner) continue;
            const d = Math.hypot(b.x - x, b.y - y);
            if (d < bestDist) { bestDist = d; hitMat = b.material || 'wood'; hitRigMat = b.rigMat || null; }
          }

          const cx = targetOwner === 'player' ? playerX : enemyX;
          const gy = getRestPose(cx, targetOwner).y;
          const comp = targetOwner === 'player' ? playerComp : enemyComp;
          const isRig = isTeamWarRig(targetOwner);
          const craterR = (isRig ? 24 : 22) * dmgScale + (isRig ? 12 : 10);
          // Shots stop at the outer face, so a crater centred there was mostly outside the
          // castle and barely showed. Push it a little into the wall, along the shot.
          const halfWc = getHalfW(targetOwner);
          let bx = x - cx + dirX * craterR * 0.55;
          bx = Math.max(-halfWc + craterR * 0.45, Math.min(halfWc - craterR * 0.45, bx));
          const compX = comp.width / 2 + bx;
          const compY = comp.height - 6 + (y - gy) + Math.max(0, dirY) * craterR * 0.25;
          // The impact only scorches and cracks the wall here; its bricks come out by its damage (crumble).
          if (isRig && ammoId !== 'magma_blaster' && ammoId !== 'venomfin_reaver' && ammoId !== 'lurefin_siren') {
            // A few chips off the rig box that was hit.
            const own = blocks.find((b) => {
              if (!b.alive || b.owner !== targetOwner || !b.rigMat) return false;
              const L = rigBoxLocal(b.owner, b.col, b.row);
              const px = compX - comp.width / 2, py = compY - comp.height + 6;
              return px >= L.x && px <= L.x + L.w && py >= L.y && py <= L.y + L.h;
            });
            if (own) spawnBoxChips(own, x, y, dirX, 4);
          }
          stampCraterIntoLayers(targetOwner, compX, compY, craterR, dirX, dirY);
          if (isRig) {
            // Keep the tank base clean: wipe any crater edge that spilled below the deck.
            const deckCompY = Math.round(comp.height - getRigDims(targetOwner).deckUp);
            const isP = targetOwner === 'player';
            (isP ? playerHoleCtx : enemyHoleCtx).clearRect(0, deckCompY, comp.width, comp.height - deckCompY);
            (isP ? playerDecalCtx : enemyDecalCtx).clearRect(0, deckCompY, comp.width, comp.height - deckCompY);
          }
          if (isRig) {
            const cList = targetOwner === 'player' ? playerCraters : enemyCraters;
            cList.push({ lx: x - cx, ly: y - gy });
            if (cList.length > 8) cList.shift();
          }
        }

        // Venomfin Reaver: no fire, a splat of acid: green flash, splashing gobs and fumes.
        if (ammoId === 'venomfin_reaver') {
          trails.push({ x, y, r: 24 * dmgScale, color: '#bef264', life: 0.16, maxLife: 0.16, isFlash: true });
          trails.push({ x, y, r: 10, maxR: 90 * dmgScale, color: 'rgba(163,230,53,0.9)', life: 0.45, maxLife: 0.45, isRing: true });
          fxDrops(x, y, ['#e4fca8', '#a3e635', '#65a30d', '#3f6212'], 26, 400 * dmgScale, -dirX, -dirY, 4.6, 3.2);
          for (let d = 0; d < 7; d++) {
            trails.push({ x: x + (Math.random() - 0.5) * 50, y: y + (Math.random() - 0.5) * 24, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 30, r: 10, maxR: 34 + Math.random() * 12, life: 1.2, maxLife: 1.2, isDust: true, color: 'rgba(190,242,100,0.55)' });
          }
          if (castleHit) {
            camPunch = Math.max(camPunch, 0.025 + dmgScale * 0.025);
            if (targetOwner === 'enemy') { enemyRecoilX = Math.max(enemyRecoilX, 10 * dmgScale); enemyRock = 0.08 * dmgScale; }
            else { playerRecoilX = Math.min(playerRecoilX, -10 * dmgScale); playerRock = -0.08 * dmgScale; }
          }
          screenShake = Math.min(16, Math.max(screenShake, 4 + dmgScale * 5));
          shakeTime = 0;
          return;
        }
        // Lurefin Siren: the fish lands jaws first: a wet slap, a green flash of its lure, droplets.
        if (ammoId === 'lurefin_siren') {
          trails.push({ x, y, r: 26, color: '#d9f99d', life: 0.14, maxLife: 0.14, isFlash: true });
          trails.push({ x, y, r: 8, maxR: 80, color: 'rgba(196,181,253,0.9)', life: 0.4, maxLife: 0.4, isRing: true });
          trails.push({ x, y, r: 6, maxR: 50, color: 'rgba(153,246,228,0.9)', life: 0.3, maxLife: 0.3, isRing: true });
          for (let d = 0; d < 4; d++) trails.push({ x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 40, vy: -30, r: 10, maxR: 32, life: 0.8, maxLife: 0.8, isDust: true, color: 'rgba(240,253,250,0.6)' });
          // the bubble pops: its skin flies off as little bubbles
          for (let d = 0; d < 9; d++) {
            const a = Math.random() * Math.PI * 2;
            trails.push({ x: x + Math.cos(a) * 22, y: y + Math.sin(a) * 22, r: 3, maxR: 5 + Math.random() * 6, color: 'rgba(204,251,241,0.9)', life: 0.35 + Math.random() * 0.2, maxLife: 0.55, isRing: true });
          }
          fxDrops(x, y, ['#f0fdfa', '#99f6e4', '#c4b5fd', '#5eead4'], 22, 320, -dirX, -dirY, 3.6, 3.4);
          screenShake = Math.min(12, Math.max(screenShake, 5));
          shakeTime = 0;
          return;
        }
        // Kraken Corsair: its mine bursts in a spray of sea water (and its rolling wave is water only).
        if (ammoId === 'kraken_corsair' || ammoId === 'kraken_surge') {
          fxBlast('water', x, y, dmgScale * (ammoId === 'kraken_surge' ? 0.8 : 1), dirX, dirY, false);
          trails.push({ x, y, r: 10, maxR: 80 * dmgScale, color: 'rgba(153,246,228,0.9)', life: 0.45, maxLife: 0.45, isRing: true });
          trails.push({ x, y: y - 6, vx: 0, vy: -18, r: 14, maxR: 46, life: 0.8, maxLife: 0.8, isDust: true, color: 'rgba(240,253,250,0.7)' });
          screenShake = Math.min(16, Math.max(screenShake, (ammoId === 'kraken_surge' ? 4 : 6) + dmgScale * 4));
          shakeTime = 0;
          return;
        }
        // Frost Golem: no fire, a burst of ice: white-blue flash, a frost ring, ice shards and cold mist.
        if (ammoId === 'frost_golem') {
          trails.push({ x, y, r: 26 * dmgScale, color: '#e0f2fe', life: 0.18, maxLife: 0.18, isFlash: true });
          trails.push({ x, y, r: 12, maxR: 110 * dmgScale, color: 'rgba(186,230,253,0.95)', life: 0.5, maxLife: 0.5, isRing: true });
          trails.push({ x, y, r: 8, maxR: 70 * dmgScale, color: 'rgba(255,255,255,0.9)', life: 0.32, maxLife: 0.32, isRing: true });
          fxBlast('ice', x, y, dmgScale * blastK, dirX, dirY, false);
          for (let d = 0; d < 8; d++) {
            trails.push({ x: x + (Math.random() - 0.5) * 50, y: y + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 70, vy: -15 - Math.random() * 30, r: 10, maxR: 36 + Math.random() * 14, life: 1.1, maxLife: 1.1, isDust: true, color: 'rgba(224,242,254,0.7)' });
          }
          if (castleHit) {
            camPunch = Math.max(camPunch, 0.03 + dmgScale * 0.03);
            if (targetOwner === 'enemy') { enemyRecoilX = Math.max(enemyRecoilX, 14 * dmgScale); enemyRock = 0.1 * dmgScale; }
            else { playerRecoilX = Math.min(playerRecoilX, -14 * dmgScale); playerRock = -0.1 * dmgScale; }
          }
          screenShake = Math.min(18, Math.max(screenShake, 5 + dmgScale * 6));
          shakeTime = 0;
          return;
        }
        // Magma Blaster does not blow up: its molten load splats on and melts in.
        if (ammoId === 'magma_blaster') {
          trails.push({ x, y, r: 18, color: '#f97316', life: 0.22, maxLife: 0.22, isFlash: true });
          fxDrops(x, y, ['#ffd75a', '#fb8a1e', '#ea580c'], 20, 300, -dirX, -dirY, 5, 2.8);
          for (let d = 0; d < 6; d++) addPuff('lava', x, y, (Math.random() - 0.5) * 110 - dirX * 50, (Math.random() - 0.5) * 90, { r0: 8, r1: 18 + Math.random() * 12, life: 0.35 + Math.random() * 0.2, rise: 50 });
          for (let d = 0; d < 6; d++) {
            trails.push({ x: x + (Math.random() - 0.5) * 30, y: y - 6, vx: (Math.random() - 0.5) * 30, vy: -50 - Math.random() * 40, r: 8, maxR: 30, life: 1.0, maxLife: 1.0, isDust: true, color: 'rgba(241,245,249,0.75)' });
          }
          if (castleHit) {
            if (targetOwner === 'enemy') enemyRecoilX = Math.max(enemyRecoilX, 5 * dmgScale);
            else playerRecoilX = Math.min(playerRecoilX, -5 * dmgScale);
          }
          screenShake = Math.min(18, Math.max(screenShake, 2 + dmgScale * 2));
          shakeTime = 0;
          return;
        }

        if (DIG_IN[ammoId] || THUMP[ammoId]) {
          // A solid object does not blow up: a sharp knock, and dust of the wall it hit.
          const B = castleHit ? RIG_BURST[hitRigMat || hitMat] || RIG_BURST.wood : null;
          trails.push({ x, y, r: 15 * dmgScale, color: '#fff7ed', life: 0.08, maxLife: 0.08, isFlash: true });
          fxAccent(ammoId, x, y, dirX, dirY);
          // (one of a stream of little hits: only a little more dust each time)
          const again = nowSec - lastKnock < 0.35;
          lastKnock = nowSec;
          for (let d = again ? 2 : 0; d < (again ? 4 : 6); d++) {
            const a = Math.atan2(-dirY, -dirX) + (d - 2.5) * 0.5;
            trails.push({ x, y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120 - 15, r: 8, maxR: 26 + Math.random() * 16, life: 0.75, maxLife: 0.75, isDust: true, color: B ? B.dust : dustColor() });
          }
        } else {
          // 2. The burst, a little into the wall: fire, water, sand, ice or magic, as the object is.
          explosions.push({ x: x + (castleHit ? dirX * 12 : 0), y, life: 1, age: 0, kind: fxKind({ id: ammoId, cannon: ammoId === 'cannon' }), scale: dmgScale * blastK, dirX, dirY });
        }

        // 2c. NEW: ground hits (misses) kick up a dirt / snow cloud instead of nothing
        if (!castleHit) {
          const col = dustColor();
          for (let d = 0; d < 7; d++) {
            trails.push({
              x: x + (Math.random() - 0.5) * 36,
              y: y + 6 + (Math.random() - 0.5) * 8,
              vx: (Math.random() - 0.5) * 120,
              vy: -40 - Math.random() * 70,
              r: 9,
              maxR: 30 + Math.random() * 16,
              color: col,
              life: 0.85,
              maxLife: 0.85,
              isDust: true,
            });
          }
          spawnDebris(x, y, '#57534e', 5, -dirX * 0.3, -1);
        }

        // 3. Material-specific directional sparks & dust (Step 4)
        // (a castle rig sparks only where it has metal: none off wood or brick)
        const rigBurst = hitRigMat ? RIG_BURST[hitRigMat] || RIG_BURST.wood : null;
        const wallBurst = rigBurst || RIG_BURST[hitMat] || RIG_BURST.wood;
        const sparkCount = castleHit ? Math.round(wallBurst.sparks * (0.6 + dmgScale * 0.4)) : 0;
        for (let i = 0; i < sparkCount; i++) {
          if (sparks.length > 110) sparks.shift();
          const spread = (Math.random() - 0.5) * 1.7;
          const baseAng = Math.atan2(-dirY, -dirX) + spread;
          const spd = (240 + Math.random() * 360) * dmgScale;
          const sparkCol = ['#fff3c4', '#ffd257', '#fb9a34'][i % 3];
          sparks.push({
            x,
            y,
            vx: Math.cos(baseAng) * spd,
            vy: Math.sin(baseAng) * spd - 60,
            life: 0.28 + Math.random() * 0.26,
            maxLife: 0.54,
            color: sparkCol,
          });
        }
        if ((hitMat === 'stone' || hitMat === 'brick' || hitMat === 'marble') && castleHit) {
          for (let d = 0; d < 4; d++) {
            trails.push({
              x: x + (Math.random() - 0.5) * 20,
              y: y + (Math.random() - 0.5) * 20,
              vx: (Math.random() - 0.5) * 45,
              vy: -25 - Math.random() * 35,
              r: 12,
              maxR: 32,
              life: 0.65,
              maxLife: 0.65,
              isDust: true,
              color: '#cbd5e1',
            });
          }
        }

        // 4. Wood splinters & real castle texture fragments
        if (rigBurst) {
          // the rig's own bits (its box art chips were thrown above) and dust in its colours
          for (const c of rigBurst.bits) spawnDebris(x, y, c, Math.round(1 + dmgScale), -dirX, -dirY);
          trails.push({ x, y, vx: -dirX * 30, vy: -30, r: 10, maxR: 34, life: 0.7, maxLife: 0.7, isDust: true, color: rigBurst.dust });
        } else {
          const B = RIG_BURST[hitMat] || RIG_BURST.wood;
          spawnCastleDebris(x, y, targetOwner, Math.round(4 + dmgScale * 3), dirX, dirY, hitMat);
          for (const c of B.bits) spawnDebris(x, y, c, Math.round(1 + dmgScale), -dirX, -dirY);
          trails.push({ x, y, vx: -dirX * 30, vy: -30, r: 10, maxR: 34, life: 0.7, maxLife: 0.7, isDust: true, color: B.dust });
        }

        // 5. Hit stop + white castle flash + recoil + damped-sine shake + camera punch
        if (castleHit) {
          camPunch = Math.max(camPunch, 0.03 + dmgScale * 0.03);
          if (targetOwner === 'enemy') {
            enemyRecoilX = Math.max(enemyRecoilX, 16 * dmgScale);
            enemyRock = 0.12 * dmgScale;
          } else {
            playerRecoilX = Math.min(playerRecoilX, -16 * dmgScale);
            playerRock = -0.12 * dmgScale;
          }
        }
        screenShake = Math.min(18, Math.max(screenShake, 5 + dmgScale * 7));
        shakeTime = 0;
      }

      // Per-hero body centre (fraction of sprite width) where the upper body pivots at the
      // waist; measured from each sprite's legs. Waist sits at 55% of sprite height.
      const HERO_RIG_PX = { crew_lurefin_siren: 0.55, crew_venomfin_reaver: 0.429, crew_kraken_corsair: 0.52, crew_frost_golem: 0.545, crew_pyro_drake: 0.477, crew_scrap_raider: 0.507, crew_frost_wastelander: 0.411, crew_crystal_breaker: 0.401, crew_lava_forged: 0.306, crew_wasteland_chief: 0.367, crew_ice_pickaxer: 0.368, crew_arctic_harpooner: 0.352, crew_frost_brawler: 0.47, crew_steam_juggernaut: 0.438, crew_drill_miner: 0.394, crew_crystal_miner: 0.441, crew_sonic_striker: 0.392, crew_iron_bastion: 0.521, crew_plasma_gunner: 0.367, crew_amethyst_mage: 0.452, crew_scrap_cleaver: 0.375, crew_chain_hooker: 0.414, crew_magma_blaster: 0.441, crew_forge_hammer: 0.435, crew_molten_caster: 0.481, crew_crome_prophet: 0.459, crew_dune_stalker: 0.442, crew_water_keeper: 0.391, crew_magnet_scavenger: 0.471, crew_wardrum_bruiser: 0.516, crew_cactus_gunslinger: 0.473, crew_harpy_warrior: 0.368, crew_lava_golem: 0.472, crew_mantis_blade: 0.479, crew_mummy_pharaoh: 0.416, crew_pumpkin_scarecrow: 0.427, crew_scorpion_queen: 0.516, crew_sea_queen: 0.44, crew_sea_witch: 0.498, crew_serpent_harpy: 0.486, crew_snail_warrior: 0.446 };
      const HERO_WAIST = 0.55;
      // Draws a hero sprite split at the waist: legs stay put, the upper body (head, arms,
      // weapon) rotates by upperAng around the hip. Returns the pivot (hero-local space).
      function drawHeroRigged(crewKey, spriteSize, upperAng) {
        // the hero art is always drawn smaller than it is: shrink it cleanly at every zoom, not
        // only zoomed out ('low' shrinks with a plain blend that looks soft and grainy). A few
        // heroes a frame, so it costs next to nothing. (callers save/restore)
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        const small = heroSprite(crewKey, false);
        const img = extraCrewImgs[crewKey];
        const aspect = img && img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
        const dw = spriteSize * aspect;
        const x0 = -dw / 2;
        const y0 = -spriteSize;
        const rig = heroPartImgs[crewKey];
        const rigReady = rig && rig.body.complete && rig.body.naturalWidth > 0 && rig.parts.every((p) => p.img.complete && p.img.naturalWidth > 0);
        const draw = () => {
          if (rigReady) {
            // wings / tail behind, each turned about its pivot, then the body over them
            const phase = (x0 * 0.013) % 1;
            for (const p of rig.parts) {
              const px = x0 + dw * p.px, py = y0 + spriteSize * p.py;
              ctx.save();
              ctx.translate(px, py);
              ctx.rotate(heroPartAngle(p.kind, p.side, phase));
              ctx.translate(-px, -py);
              ctx.drawImage(p.img, x0, y0, dw, spriteSize);
              ctx.restore();
            }
            ctx.drawImage(rig.body, x0, y0, dw, spriteSize);
            return;
          }
          if (small) ctx.drawImage(small.c, x0, y0, dw, spriteSize);
          else ctx.drawImage(img, x0, y0, dw, spriteSize);
        };
        const pivot = { x: x0 + dw * (HERO_RIG_PX[crewKey] ?? 0.5), y: y0 + spriteSize * HERO_WAIST };
        if (Math.abs(upperAng) < 0.004) {
          draw();
          return pivot;
        }
        // legs
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0 - dw, pivot.y, dw * 3, spriteSize);
        ctx.clip();
        draw();
        ctx.restore();
        // upper body (a few px of overlap hides the seam)
        ctx.save();
        ctx.translate(pivot.x, pivot.y);
        ctx.rotate(upperAng);
        ctx.translate(-pivot.x, -pivot.y);
        ctx.beginPath();
        ctx.rect(x0 - dw, y0 - spriteSize, dw * 3, pivot.y - (y0 - spriteSize) + Math.max(2, spriteSize * 0.04));
        ctx.clip();
        draw();
        ctx.restore();
        return pivot;
      }

      // World transform (camera applied) of the current frame, to turn a hand's local
      // position into world space so the shot leaves from the hand.
      let worldMatrix = null;
      const handWorld = {};

      // The selected hero holds the object it will throw. Idle: in the front hand at chest height.
      // Aiming / throwing: lifted over the head in its own hands; the swing is the hero's own
      // upper body leaning back and whipping forward (the object turns with it).
      // How far the thrower's upper body turns with the aim angle (rad, + = forward): aiming high
      // leans it back and up, aiming flat or low brings it forward over the throw.
      function aimBodyTurn(a) {
        return -Math.max(-0.5, Math.min(0.8, a - 0.55)) * 0.7;
      }
      // How each throw type is held and thrown:
      //  over:    lifted over the head and heaved over it (arcs, bombs, smash, fire, split)
      //  forward: held at the shoulder, pointed along the aim and thrust (piercing, multi shots)
      //  up:      raised straight up to the sky (sky drop)
      function throwPose(ammoId) {
        if (ammoId === 'venomfin_reaver') return 'forward';
        const k = throwOf(ammoId);
        return k === 'pierce' || k === 'multi' ? 'forward' : k === 'sky' ? 'up' : 'over';
      }
      // Heavy objects (short reach, or the smash heroes) get a deeper, bigger, slower-looking heave.
      const isHeavyThrow = (ammoId) => !!AIM_REACH[ammoId] || throwOf(ammoId) === 'smash';
      // Upper-body lean while aiming (rad, - = back), for this hero's pose.
      function aimLean(ammoId, pull, a) {
        const pose = throwPose(ammoId);
        let v;
        if (pose === 'up') v = -(0.2 + 0.3 * pull) + aimBodyTurn(1.25) * 0.6;
        else if (pose === 'forward') v = -(0.06 + 0.18 * pull) + aimBodyTurn(a) * 0.85;
        else v = -(0.14 + 0.32 * pull) * (isHeavyThrow(ammoId) ? 1.25 : 1) + aimBodyTurn(a);
        return Math.max(-0.95, Math.min(0.45, v));
      }
      // A hook's chain: dark iron links from the hero's hand to the hook, sagging a little.
      function drawChain(x0, y0, x1, y1) {
        const len = Math.hypot(x1 - x0, y1 - y0);
        const n = Math.max(2, Math.floor(len / 11));
        const sag = Math.min(40, len * 0.08);
        const a = Math.atan2(y1 - y0, x1 - x0);
        ctx.fillStyle = '#9aa4b0';
        ctx.strokeStyle = '#2b3440';
        ctx.lineWidth = 2;
        for (let i = 1; i < n; i++) {
          const t = i / n;
          ctx.save();
          ctx.translate(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag);
          ctx.rotate(a);
          ctx.beginPath();
          // links alternate: one seen flat, the next edge-on
          ctx.ellipse(0, 0, 6, i % 2 ? 2.2 : 3.6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
      function drawHandObject(team, ammoId, spriteSize, charge, aimAng, aiming, throwK, bodyAng = 0) {
        const img = madmaxShootImgs[ammoId];
        if (!img || !img.complete || !img.naturalWidth) return;
        const pull = aiming ? charge : 0;
        const raised = aiming || throwK != null;
        const pose = throwPose(ammoId);
        const fit = SHOOT_FIT[ammoId] || { hand: 0.3, spin: true };
        // idle: in the front hand at chest height. Aiming / throwing, by pose: over the head
        // (further back with more pull), at the shoulder pulled back along the aim, or straight up.
        let hx = spriteSize * 0.2;
        let hy = -spriteSize * 0.5 + Math.sin(nowSec * 3.2) * 1.2;
        if (raised && pose === 'over') { hx = spriteSize * (0.06 - 0.1 * pull); hy = -spriteSize * (0.98 + 0.04 * pull); }
        else if (raised && pose === 'forward') { hx = spriteSize * (0.18 - 0.22 * pull); hy = -spriteSize * 0.7; }
        else if (raised && pose === 'up') { hx = spriteSize * 0.04; hy = -spriteSize * (1.08 + 0.05 * pull); }
        // the shark brings it up in front of its jaws and spits it out
        if (raised && ammoId === 'venomfin_reaver') { hx = spriteSize * (0.24 - 0.06 * pull); hy = -spriteSize * 0.66; }
        const th = throwK != null ? throwK * 2.2 : 0;
        const size = spriteSize * fit.hand;
        ctx.save();
        ctx.translate(hx, hy);
        // remember where the hand is in the world (the shot starts here)
        if (worldMatrix && typeof ctx.getTransform === 'function') {
          const m = worldMatrix.inverse().multiply(ctx.getTransform());
          handWorld[team + ':' + ammoId] = { x: m.e, y: m.f, t: nowSec, s: size * Math.hypot(m.a, m.b) };
          if (throwK > 0) handTrail.push({ team, ammo: ammoId, ...handWorld[team + ':' + ammoId] });
          // acid drools off the jaws while it is held up to spit
          if (raised && ammoId === 'venomfin_reaver' && Math.random() < 0.18 && sparks.length < 110) {
            sparks.push({ x: m.e + (Math.random() - 0.5) * 8, y: m.f + 6, vx: (Math.random() - 0.5) * 12, vy: 40 + Math.random() * 40, life: 0.5, maxLife: 0.5, color: Math.random() < 0.5 ? '#a3e635' : '#65a30d' });
          }
        }
        // held object turns with the arm (spins forward through the whip)
        // a pointed object points where it will fly (straight up for a sky drop); a tumbling one
        // tilts back with the pull and spins forward through the throw
        if (raised && !fit.spin) ctx.rotate((pose === 'up' ? -Math.PI / 2 : -aimAng) - bodyAng + (fit.rot || 0)); // (the body's own turn undone)
        else ctx.rotate(throwK != null ? -0.6 + th : aiming ? -0.25 - pull * 0.35 - (aimAng - 0.55) * 0.5 : Math.sin(nowSec * 2.4) * 0.08);
        // soft contact shadow so it reads as gripped, not floating
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(1.5, size * 0.32, size * 0.36, size * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
        const w = size;
        const h = w * (img.naturalHeight / img.naturalWidth);
        ctx.drawImage(img, -w / 2, -h / 2, w, h);
        ctx.restore();
      }

      // ---- Game feel: announcer calls, shot combo, hit-stop, final-shot slow motion, countdown ----
      let slowMoTimer = 0;
      let killCam = null; // world point the camera closes in on for the killing blow
      let calls = []; // big screen calls: { text, sub, color, edge, t, life, size }
      let firstBlood = false;
      let shotLive = false;
      let comboBoxes = 0;
      // Where news starts (share of the screen's height): under the turn clock, and in the first round
      // under the hint for new players that stands there on your turn.
      const newsTop = () => (round === 1 && turn === 'player' && !isResolvingShot ? 0.385 : 0.31);
      let signAt = -9, signFoot = 0; // your blind sign: when it last hung at the top, and its lower edge
      let bands = []; // where the calls stand on the screen now
      let comboAt = 0; // when the last one of them fell
      let comboShow = 0; // seconds the combo counter stays after the shot
      let shotKills = 0;
      let shotKiller = null;
      let countShown = -1;
      function resetVibe() {
        slowMoTimer = 0; killCam = null; calls = []; firstBlood = false; shotLive = false;
        comboBoxes = 0; comboShow = 0; shotKills = 0; shotKiller = null; countShown = -1;
      }
      function hitStop(s) { if (slowMoTimer <= 0) hitStopTimer = Math.max(hitStopTimer, s); }
      function buzz(kind) { postToRN({ type: 'HAPTIC', kind }); }
      // mine = good news for the player (gold), else the enemy's (red)
      function call(text, mine, opts) {
        const o = opts || {};
        calls = calls.filter((c) => c.slot !== (o.slot || 'main'));
        calls.push({ text, sub: o.sub || '', slot: o.slot || 'main', t: 0, life: o.life || 1.45, size: o.size || 1,
          fill: o.fill, color: o.color || (mine ? '#ffd23f' : '#ff9a8f'), edge: o.edge || (mine ? '#7a3a00' : '#7a1420') });
      }
      const hitWord = (dmg) => (dmg >= 150 ? 'MEGA HIT' : dmg >= 85 ? 'CRITICAL' : '');
      // A darker shade of a colour, for the edge of the letters.
      const shades = {};
      function shadeOf(hex) {
        if (!shades[hex]) {
          const n = parseInt(hex.slice(1), 16);
          shades[hex] = 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * 0.32)).join() + ')';
        }
        return shades[hex];
      }
      // A number or a short word that floats up from a place in the world. Several hits on the
      // same spot add up in one number, and the same word is not said twice side by side.
      function floatText(o) {
        const num = o.text[0] === '-' ? Number(o.text.slice(1)) : 0;
        for (const f of floatingTexts) {
          if (nowSec - f.popAt > 0.8 || Math.abs(f.x0 - o.x) > (num ? 60 : 90) || Math.abs(f.y0 - o.y) > 60) continue;
          if (num ? !f.num || f.color !== o.color && !(f.hit && o.hit) : f.text !== o.text) continue;
          if (num) {
            f.num += num;
            f.text = '-' + f.num;
            if ((o.scale || 1) > f.scale) { f.scale = o.scale; f.color = o.color; f.edge = o.edge; }
            f.tag = f.tag === 'MEGA HIT' ? f.tag : o.tag || f.tag;
          }
          f.popAt = nowSec;
          f.life = f.maxLife = Math.max(f.maxLife, o.maxLife || 1.15);
          return;
        }
        const life = o.life || 1.15;
        floatingTexts.push({ ...o, num, x0: o.x, y0: o.y, scale: o.scale || 1, life, maxLife: life, popAt: nowSec, rise: 0, off: null });
      }
      // They keep one size on the screen at any zoom, stay under the top bar, and make room for
      // each other. Drawn in screen pixels, from the camera's own transform.
      function drawFloatTexts(dt) {
        if (!floatingTexts.length) return;
        const m = ctx.getTransform();
        const k = canvas.width / window.innerWidth;
        const vw = window.innerWidth, vh = window.innerHeight;
        const u = Math.max(0.85, Math.min(1.9, vh / 390));
        const placed = bands.slice(); // (they keep clear of the calls as well)
        ctx.save();
        ctx.setTransform(k, 0, 0, k, 0, 0);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        for (let i = 0; i < floatingTexts.length; i++) {
          const f = floatingTexts[i];
          f.life -= dt;
          if (f.life <= 0) { floatingTexts.splice(i--, 1); continue; }
          f.rise += (1 - f.rise) * Math.min(1, dt * 4.5); // (up quickly, then it hangs there to be read)
          const fs = (f.num ? 25 : 18) * f.scale * u;
          ctx.font = fs + 'px ' + FONT;
          const w = ctx.measureText(f.text).width, h = fs * (f.tag ? 1.55 : 1.02);
          let x = (m.a * f.x + m.c * f.y + m.e) / k;
          if (x < -40 || x > vw + 40) continue; // (the camera is somewhere else)
          x = Math.max(w / 2 + 10, Math.min(vw - w / 2 - 10, x));
          const base = Math.max(vh * 0.31 + h / 2, (m.b * f.x + m.d * f.y + m.f) / k - 30 * u * f.rise);
          let want = 0;
          for (let n = 0; n < placed.length; n++) {
            const p = placed[n];
            if (Math.abs(x - p.x) < (w + p.w) / 2 + 4 && Math.abs(base + want - p.y) < (h + p.h) / 2) { want = p.y + (h + p.h) / 2 - base + 1; n = -1; }
            if (want > vh) break;
          }
          f.off = f.off === null ? want : f.off + (want - f.off) * Math.min(1, dt * 14);
          const y = base + f.off;
          placed.push({ x, y, w, h });
          const age = nowSec - f.popAt;
          const pop = age < 0.09 ? 0.6 + 0.65 * (age / 0.09) : age < 0.2 ? 1.25 - 0.25 * ((age - 0.09) / 0.11) : 1;
          const edge = f.edge || shadeOf(f.color);
          ctx.save();
          ctx.globalAlpha = Math.min(1, f.life / 0.28);
          ctx.translate(x, y + (f.tag ? fs * 0.26 : 0));
          ctx.scale(pop, pop);
          ctx.lineWidth = Math.max(3, fs * 0.2);
          ctx.strokeStyle = edge;
          ctx.strokeText(f.text, 0, 0);
          ctx.fillStyle = f.color;
          ctx.fillText(f.text, 0, 0);
          if (f.tag) {
            ctx.font = fs * 0.46 + 'px ' + FONT;
            ctx.lineWidth = Math.max(2.5, fs * 0.13);
            ctx.strokeText(f.tag, 0, -fs * 0.72);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(f.tag, 0, -fs * 0.72);
          }
          ctx.restore();
        }
        ctx.restore();
      }
      // Each step of the countdown gets hotter: blue, gold, red, then a fiery FIGHT!
      const COUNT_LOOK = [
        { fill: ['#D8FBFF', '#35D0FF', '#1173F0'], color: '#35D0FF', edge: '#07307F' },
        { fill: ['#FFFBC2', '#FFD21F', '#FF9500'], color: '#FFD21F', edge: '#8A3B00' },
        { fill: ['#FFD3C2', '#FF5A4D', '#E0113F'], color: '#FF5A4D', edge: '#6E0424' },
        { fill: ['#FFF7A0', '#FFB300', '#FF3D1F'], color: '#FFB300', edge: '#7A0F1D' },
      ];
      // 3, 2, 1 in the last COUNT_T seconds of the intro, FIGHT! as the first turn starts
      function countdownTick(was, now) {
        const step = COUNT_T / 3;
        const idx = now <= 0 ? 3 : now > COUNT_T ? -1 : Math.min(2, Math.floor((COUNT_T - now) / step));
        if (idx < 0 || idx === countShown) return;
        countShown = idx;
        if (idx < 3) {
          call(String(3 - idx), true, { slot: 'count', life: step, size: 0.9, ...COUNT_LOOK[idx] });
          sfx('tap');
          buzz('tick');
        } else {
          call('FIGHT!', true, { slot: 'count', life: 0.9, size: 1, ...COUNT_LOOK[3] });
          screenShake = Math.max(screenShake, 6);
          buzz('fight');
        }
      }
      // Every frame: who fell and what broke since the last frame (whatever did it),
      // counted per shot for the combo and the kill calls.
      function watchVibe() {
        if (practiceMode) {
          for (const u of crewUnits) if (!u.alive) u.downSeen = true;
          for (const b of blocks) if (!b.alive) b.downSeen = true;
          return;
        }
        const live = !winner && (projectiles.length > 0 || isResolvingShot || !!pendingShot);
        if (live && !shotLive) { comboBoxes = 0; shotKills = 0; shotKiller = turn; }
        if (!live && shotLive) {
          const demolition = comboBoxes >= 6 && shotKills === 0;
          if (demolition) call('DEMOLITION!', shotKiller === 'player', { sub: comboBoxes + ' blocks down' });
          comboShow = comboBoxes >= 3 && !demolition ? 1.1 : 0; // (the call has the number already)
        }
        shotLive = live;
        if (!live && comboShow > 0) comboShow = Math.max(0, comboShow - 1 / 60);
        for (const b of blocks) {
          if (b.alive || b.downSeen) continue;
          b.downSeen = true;
          if (live && b.owner !== shotKiller) { comboBoxes++; comboAt = nowSec; }
        }
        const fallen = [];
        for (const u of crewUnits) {
          if (u.alive || u.downSeen) continue;
          u.downSeen = true;
          fallen.push(u);
        }
        if (!fallen.length || winner) return;
        for (const u of fallen) {
          const mine = u.owner === 'enemy'; // an enemy hero down is good news
          if (live && u.owner !== shotKiller) shotKills++;
          const head = u.directAt != null && nowSec - u.directAt < 0.6;
          const n = live ? shotKills : 1;
          if (n >= 4) call('MEGA KILL!', mine, { size: 1.25 });
          else if (n === 3) call('TRIPLE KILL!', mine, { size: 1.15 });
          else if (n === 2) call('DOUBLE KILL!', mine);
          else if (!firstBlood) call('FIRST BLOOD!', mine, { sub: mine ? '' : 'the enemy struck first' });
          else if (head) call('HEADSHOT!', mine, { size: 0.9 });
          else call('HERO DOWN!', mine, { size: 0.8, life: 1.1 });
          firstBlood = true;
        }
        buzz('kill');
        // The last hero of a side: the blow plays in slow motion with a close-up.
        for (const team of ['player', 'enemy']) {
          const left = crewUnits.some((u) => u.owner === team && u.alive);
          const had = fallen.find((u) => u.owner === team);
          if (!left && had && !killCam) {
            slowMoTimer = 1.7;
            hitStopTimer = 0;
            killCam = { x: had.x, y: had.y };
            call('K.O.!', team === 'enemy', { size: 1.5, life: 1.9 });
            screenShake = Math.max(screenShake, 9);
            buzz('ko');
          }
        }
        if (!killCam) hitStop(0.1);
      }
      // ---- Victory party: rockets go up from behind your castle and burst over it, and paper rains
      // down. Drawn over the world in screen pixels; each burst is one path, so it stays cheap.
      const PARTY_COLS = ['#FFD23F', '#FF5D8F', '#4ADE80', '#38BDF8', '#FF8A3D', '#C084FC', '#FFFFFF'];
      let party = null;
      function drawParty(rdt) {
        // (yours on a win; the enemy's, over its castle, while it celebrates beating you)
        const foeParty = winner === 'enemy' && lossShow > 0;
        if (!(winner === 'player' && resultTween) && !foeParty) { party = null; return; }
        const side = foeParty ? 'enemy' : 'player';
        const dt = Math.min(rdt, 1 / 30);
        const vw = window.innerWidth, vh = window.innerHeight;
        const u = vh / 390; // sizes are made for a 390px high screen
        const corner = !foeParty && winnerRevealTimer <= 0;
        const right = corner ? vw * 0.47 : vw, floor = corner ? vh * resultOpenBottom : vh;
        const sx = viewOffsetX + (((side === 'enemy' ? enemyX : playerX) - camX) * camZoom + WORLD_W * 0.5) * viewScale;
        const half = getHalfW(side) * camZoom * viewScale;
        if (!party) party = { t: 0, next: 0.25, side: 1, rockets: [], bursts: [], paper: [] };
        const P = party;
        P.t += dt;
        P.next -= dt;
        if (P.next <= 0 && P.rockets.length < 4) {
          P.side = -P.side;
          P.next = P.t < 4 ? 0.26 : 0.62; // a big salvo first, then it keeps going
          const x = Math.max(20, Math.min(right - 20, sx + P.side * half * (0.25 + Math.random() * 0.95)));
          P.rockets.push({ x, x0: sx + (x - sx) * 0.55, y0: floor * 0.72, y: floor * (0.1 + Math.random() * 0.34), t: 0, c: Math.floor(Math.random() * PARTY_COLS.length) });
        }
        const dpr = Math.min(window.devicePixelRatio || 1, renderRes);
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.lineCap = 'round';
        for (let i = P.rockets.length - 1; i >= 0; i--) {
          const r = P.rockets[i];
          r.t += dt / 0.45;
          if (r.t >= 1) {
            const n = 26, bits = [];
            const big = (0.8 + Math.random() * 0.5) * u;
            for (let k = 0; k < n; k++) {
              const a = (k / n) * Math.PI * 2 + Math.random() * 0.12;
              const v = (k % 2 ? 215 : 125) * big * (0.9 + Math.random() * 0.2);
              bits.push(Math.cos(a) * v, Math.sin(a) * v);
            }
            P.bursts.push({ x: r.x, y: r.y, t: 0, c: r.c, c2: (r.c + 2) % PARTY_COLS.length, bits });
            P.rockets.splice(i, 1);
            continue;
          }
          const at = (k) => { const e = 1 - (1 - k) * (1 - k); return [r.x0 + (r.x - r.x0) * k, r.y0 + (r.y - r.y0) * e]; };
          const a = at(Math.max(0, r.t - 0.16)), b = at(r.t);
          ctx.strokeStyle = 'rgba(255, 214, 110, 0.75)';
          ctx.lineWidth = 3 * u;
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath(); ctx.arc(b[0], b[1], 2.6 * u, 0, Math.PI * 2); ctx.fill();
        }
        for (let i = P.bursts.length - 1; i >= 0; i--) {
          const b = P.bursts[i];
          b.t += dt / 1.15;
          if (b.t >= 1) { P.bursts.splice(i, 1); continue; }
          if (b.t < 0.16) {
            const k = b.t / 0.16;
            ctx.globalAlpha = 0.75 * (1 - k);
            ctx.fillStyle = '#FFF7D0';
            ctx.beginPath(); ctx.arc(b.x, b.y, (8 + 34 * k) * u, 0, Math.PI * 2); ctx.fill();
          }
          // fast out, then hanging and sinking; each bit trails a short streak
          const reach = (k) => (1 - Math.pow(1 - k, 3)) * 0.5;
          const r1 = reach(b.t), r0 = reach(Math.max(0, b.t - 0.13)), drop = 34 * u * b.t * b.t;
          ctx.globalAlpha = Math.min(1, (1 - b.t) * 2.2);
          ctx.lineWidth = 3.4 * u * (1 - b.t * 0.5);
          for (let ring = 0; ring < 2; ring++) {
            ctx.strokeStyle = PARTY_COLS[ring ? b.c : b.c2];
            ctx.beginPath();
            for (let k = ring * 2; k < b.bits.length; k += 4) {
              ctx.moveTo(b.x + b.bits[k] * r0, b.y + b.bits[k + 1] * r0 + drop * 0.8);
              ctx.lineTo(b.x + b.bits[k] * r1, b.y + b.bits[k + 1] * r1 + drop);
            }
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
        // paper: falls through the open part of the picture and starts again at the top
        if (!P.paper.length) {
          for (let k = 0; k < 46; k++) P.paper.push({ x: Math.random(), y: -Math.random() * 1.1, v: 0.16 + Math.random() * 0.16, w: 4 + Math.random() * 4, p: Math.random() * 6.28, c: k % PARTY_COLS.length });
        }
        for (const q of P.paper) {
          q.y += q.v * dt;
          if (q.y > 1) { q.y = -0.04; q.x = Math.random(); }
          if (q.y < 0) continue;
          const tilt = Math.sin(P.t * 5 + q.p);
          ctx.fillStyle = PARTY_COLS[q.c];
          ctx.save();
          ctx.translate(q.x * right + Math.sin(P.t * 1.6 + q.p) * 9 * u, q.y * floor);
          ctx.rotate(q.p + tilt * 0.6);
          ctx.fillRect(-q.w * 0.5 * u, -q.w * 0.8 * u * Math.abs(tilt), q.w * u, q.w * 1.6 * u * Math.abs(tilt) + 1);
          ctx.restore();
        }
        ctx.restore();
      }

      // One line of news: letters on a soft band that fades out to both sides.
      function drawBand(text, sub, W, top, fs, alpha, open, pop, color, edge) {
        ctx.save();
        ctx.font = fs + 'px ' + FONT;
        const tw = ctx.measureText(text).width;
        const h = fs * (sub ? 1.95 : 1.4);
        const half = (tw / 2 + fs * 1.9) * open;
        ctx.translate(W / 2, top + h / 2);
        bands.push({ x: W / 2, y: top + h / 2, w: tw + fs, h });
        const band = (col, y, bh, a) => {
          const g = ctx.createLinearGradient(-half, 0, half, 0);
          g.addColorStop(0, 'rgba(0,0,0,0)');
          g.addColorStop(0.24, col);
          g.addColorStop(0.76, col);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = alpha * a;
          ctx.fillStyle = g;
          ctx.fillRect(-half, y, half * 2, bh);
        };
        band(edge, -h / 2, h, 0.78);
        band(color, -h / 2, 2, 0.95);
        band(color, h / 2 - 2, 2, 0.95);
        ctx.globalAlpha = alpha;
        ctx.scale(pop, pop);
        const ty = (sub ? -fs * 0.24 : 0) + fs * 0.04;
        ctx.lineWidth = Math.max(3, fs * 0.17);
        ctx.strokeStyle = edge;
        ctx.strokeText(text, 0, ty);
        const body = ctx.createLinearGradient(0, ty - fs * 0.42, 0, ty + fs * 0.4);
        body.addColorStop(0.15, '#ffffff');
        body.addColorStop(0.75, color);
        ctx.fillStyle = body;
        ctx.fillText(text, 0, ty);
        if (sub) {
          ctx.font = fs * 0.4 + 'px ' + FONT;
          ctx.fillStyle = '#ffffff';
          ctx.fillText(sub.toUpperCase(), 0, fs * 0.56);
        }
        ctx.restore();
        return h;
      }
      // A call opens like a ribbon, its letters land on it, and it slips up as it goes.
      // Returns where the next line starts.
      function drawCall(c, W, top, unit, rdt) {
        const fs = unit * 0.06 * c.size;
        const out = Math.min(1, (c.life - c.t) / 0.22);
        const inK = Math.min(1, c.t / 0.16);
        const pop = c.t < 0.14 ? 1.45 - 0.45 * (c.t / 0.14) : c.t < 0.26 ? 1 + 0.07 * Math.sin(((c.t - 0.14) / 0.12) * Math.PI) : 1;
        c.y = c.y === undefined ? top : c.y + (top - c.y) * Math.min(1, rdt * 14);
        const h = drawBand(c.text, c.sub, W, c.y - (1 - out) * fs * 0.4, fs, Math.min(inK * 1.5, out), 1 - (1 - inK) * (1 - inK), pop, c.color, c.edge);
        return top + (h + fs * 0.14) * out;
      }

      function drawVibe(rdt) {
        const live = shotLive && comboBoxes >= 3;
        bands = [];
        if (!calls.length && !live && comboShow <= 0) return;
        const dpr = Math.min(window.devicePixelRatio || 1, renderRes);
        const W = canvas.width / dpr;
        const H = canvas.height / dpr;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        // Everything said during the battle stands in one short column under the turn clock, so the
        // castles stay in view: the big call, then news of the battle, then the combo counter.
        const unit = Math.min(W, H * 1.6);
        const order = { main: 0, round: 1, wave: 2 };
        calls.sort((a, b) => (order[a.slot] || 0) - (order[b.slot] || 0));
        let rowY = Math.max(H * newsTop(), nowSec - signAt < 0.1 ? signFoot + 6 : 0); // (below the blind sign)
        for (let i = 0; i < calls.length; i++) {
          const c = calls[i];
          c.t += rdt;
          if (c.t >= c.life) { calls.splice(i--, 1); continue; }
          if (c.slot !== 'count') { rowY = drawCall(c, W, rowY, unit, rdt); continue; }
          const inK = Math.min(1, c.t / 0.16);
          const pop = c.t < 0.16 ? 1.6 - 0.6 * inK * inK : c.t < 0.26 ? 1 + 0.06 * Math.sin(((c.t - 0.16) / 0.1) * Math.PI) : 1;
          const fade = Math.min(1, (c.life - c.t) / 0.3);
          const fs = Math.round(unit * 0.085 * c.size);
          ctx.save();
          ctx.globalAlpha = fade * Math.min(1, c.t / 0.06);
          ctx.font = fs + 'px ' + FONT;
          // the countdown sits in the exact middle of the screen, measured on the drawn letters
          const m = ctx.measureText(c.text);
          const y = H / 2 + ((m.actualBoundingBoxAscent || 0) - (m.actualBoundingBoxDescent || 0)) / 2;
          ctx.translate(W / 2, y);
          ctx.scale(pop, pop);
          const top = -(m.actualBoundingBoxAscent || fs * 0.4), bot = m.actualBoundingBoxDescent || fs * 0.4;
          if (c.fill) {
            // a coloured light and a ring opening up behind the number
            const my = (top + bot) / 2, k = Math.min(1, c.t / 0.45), rr = fs * 1.7;
            const halo = ctx.createRadialGradient(0, my, 0, 0, my, rr);
            halo.addColorStop(0, c.color);
            halo.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.save();
            ctx.globalAlpha *= 0.5;
            ctx.fillStyle = halo;
            ctx.beginPath(); ctx.arc(0, my, rr, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            if (k < 1) {
              ctx.save();
              ctx.globalAlpha *= 1 - k;
              ctx.strokeStyle = c.color;
              ctx.lineWidth = fs * 0.14 * (1 - k) + 1;
              ctx.beginPath(); ctx.arc(0, my, fs * (0.6 + 1.2 * k), 0, Math.PI * 2); ctx.stroke();
              ctx.restore();
            }
            // white rim outside the dark edge, so it stands out on every arena
            ctx.lineWidth = Math.max(9, fs * 0.29);
            ctx.strokeStyle = '#FFFFFF';
            ctx.strokeText(c.text, 0, 0);
          }
          ctx.lineWidth = Math.max(5, fs * 0.16);
          ctx.strokeStyle = c.edge;
          ctx.strokeText(c.text, 0, 0);
          ctx.fillStyle = c.color;
          if (c.fill) {
            const body = ctx.createLinearGradient(0, top, 0, bot);
            c.fill.forEach((col, n) => body.addColorStop([0, 0.45, 1][n], col));
            ctx.fillStyle = body;
          }
          ctx.fillText(c.text, 0, 0);
          // light sweeping across the letters
          const tw = ctx.measureText(c.text).width;
          const sx = -tw / 2 + (tw + 60) * Math.min(1, c.t / 0.5) - 30;
          const g = ctx.createLinearGradient(sx - 26, 0, sx + 26, 0);
          g.addColorStop(0, 'rgba(255,255,255,0)');
          g.addColorStop(0.5, 'rgba(255,255,255,0.75)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalCompositeOperation = 'source-atop';
          ctx.fillStyle = g;
          ctx.fillText(c.text, 0, 0);
          ctx.globalCompositeOperation = 'source-over';
          ctx.restore();
        }
        // the combo counter: blocks this shot has broken, ticking up as they fall
        if ((live || comboShow > 0) && !calls.some((c) => c.slot === 'main')) {
          const mine = shotKiller === 'player';
          const beat = 1 + 0.3 * Math.max(0, 1 - (nowSec - comboAt) / 0.16);
          const alpha = live ? 1 : Math.min(1, comboShow / 0.3);
          drawBand('x' + comboBoxes + ' COMBO', '', W, rowY, unit * 0.044, alpha, 1, beat, mine ? '#ffb23f' : '#ff8a7a', mine ? '#8a3b00' : '#7a1420');
        }
        ctx.restore();
      }

      // ---- Hero powers ----
      function teamTopPos(team) {
        const x = team === 'player' ? playerX : enemyX;
        const h = isTeamWarRig(team) ? getRigDims(team).rigH : getCastleDrawSize(team).drawH;
        return { x, y: getGroundY(x) - h - 26 };
      }
      function powerText(team, text, color) {
        const p = teamTopPos(team);
        floatText({ x: p.x, y: p.y, text, color, life: 1.6, maxLife: 1.6, scale: 0.9 });
      }
      // ---- Level perks (same numbers as src/features/units/heroPerks.ts) ----
      const HERO_PERK_KIND = ${JSON.stringify(HERO_PERK_KIND)};
      // ---- Throw types (numbers from src/features/units/throwTypes.ts) ----
      const HERO_THROW = ${JSON.stringify(HERO_THROW)};
      const THROW_RULES = ${JSON.stringify(THROW_RULES)};
      const THROW_X = ${JSON.stringify(THROW_EXTRA)};
      const throwOf = (ammoId) => HERO_THROW[ammoId] || 'lob';
      // Heroes whose shot flies (almost) straight instead of curving down, whatever their throw type.
      const HERO_GRAVITY = { wasteland_chief: 0.04, sonic_striker: 0.04, frost_brawler: 0.55 };
      // Heroes that finish a hero they hit head-on (when the hit is enough to kill it):
      // carry = whisked off on the harpoon; yank = hooked, pulled off and dropped to the ground
      const PIN_HERO = { sonic_striker: 'carry', chain_hooker: 'yank' };
      // these aim like a gun: a level pull is a level shot (the rest curve, so theirs starts a little up)
      const aimsStraight = (ammoId) => HERO_GRAVITY[ammoId] != null && HERO_GRAVITY[ammoId] < 0.2;
      // hooks on a chain: the chain is seen paying out from the hero to the hook
      const CHAIN_SHOT = { frost_brawler: true, chain_hooker: true };
      const ruleOf = (ammoId) => (HERO_GRAVITY[ammoId] != null ? { ...THROW_RULES[throwOf(ammoId)], gravity: HERO_GRAVITY[ammoId] } : THROW_RULES[throwOf(ammoId)]);
      // Archer: 3 arrows, a 4th at Lvl.3 and a 5th at Lvl.5 (each with its full damage).
      const HERO_BURST = ${JSON.stringify(HERO_BURST)};
      const HERO_MULTI_N = ${JSON.stringify(HERO_MULTI_N)};
      const HERO_STICKY = ${JSON.stringify(HERO_STICKY)};
      const HERO_SKY_N = ${JSON.stringify(HERO_SKY_N)};
      const multiCount = (ammoId, lvl) => ammoId === 'archer' ? 3 + (lvl >= 3 ? 1 : 0) + (lvl >= 5 ? 1 : 0) : HERO_BURST[ammoId] ? HERO_BURST[ammoId].n : HERO_MULTI_N[ammoId] || 3;
      // Burst heroes: the later shots of a throw wait here, then leave the hand one by one.
      let burstQueue = [];
      const MULTI_SPREAD = 0.08;
      const ZONE_FAN = 0.55; // 2X zone: gaps in the doubled fan, of the normal ones
      const ZONE_PAIR = 28; // 2X zone: px between the two objects of a single throw
      const throwDmg = (ammoId) => ammoId === 'archer' ? 1 : HERO_BURST[ammoId] ? HERO_BURST[ammoId].dmg : HERO_SKY_N[ammoId] ? HERO_SKY_N[ammoId].dmg : THROW_RULES[throwOf(ammoId)].dmg;
      // shots in one throw (fan, burst or several sky drops)
      const shotsPerThrow = (ammoId, lvl) => throwOf(ammoId) === 'multi' ? multiCount(ammoId, lvl) : HERO_SKY_N[ammoId] ? HERO_SKY_N[ammoId].n : 1;
      // A split shot breaks just past the top of its arc.
      const splitTime = (vy) => Math.max(0.32, -vy / GRAVITY + 0.06);
      const SHARDS = [[0.86, -120], [1, 10], [1.13, 120]]; // [speed share, extra vy] of each piece
      // Bounce bomb: off the road it jumps up once; water does not carry it, there it sinks (null).
      const bounceCount = () => isWater() ? 0 : 1;
      const bounceV = (vx, vy) => isWater() ? null : [vx * 0.86, -Math.max(250, Math.abs(vy) * 0.5)];
      // Sky drop: the pull picks a spot from just before the target to just past it.
      const SKY_SWAY = 400; // px the mark moves per radian of aim error
      function skyTargetX(owner, power) {
        const foe = owner === 'player' ? 'enemy' : 'player';
        const dir = owner === 'player' ? 1 : -1;
        const hw = getHalfW(foe);
        const t = (power - 0.35) / 0.65;
        return (foe === 'enemy' ? enemyX : playerX) + dir * (t * (2 * hw + 110) - hw - 70);
      }
      // A bounce bomb often comes in low, against the hull under the floors. There it jumps up the
      // hull and goes off on the lowest floor. This is the box it goes for.
      function getLowBox(team) {
        const dir = team === 'enemy' ? 1 : -1;
        let best = null;
        for (const b of blocks) {
          if (!b.alive || b.owner !== team || b.material === 'roof') continue;
          if (!best || b.row < best.row || (b.row === best.row && (b.x - best.x) * dir < 0)) best = b;
        }
        return best;
      }
      // Is a bomb at (x, y), that was at lastX before, running into the hull under that box?
      const meetsHull = (b, dir, lastX, x, y) => {
        const front = b.x - dir * b.w * 0.5;
        return y > b.y + b.h * 0.5 && (lastX - front) * dir < 0 && (x - front) * dir >= 0;
      };
      function skyPowerFor(owner, x) {
        const foe = owner === 'player' ? 'enemy' : 'player';
        const dir = owner === 'player' ? 1 : -1;
        const hw = getHalfW(foe);
        return 0.35 + (0.65 * ((x - (foe === 'enemy' ? enemyX : playerX)) * dir + hw + 70)) / (2 * hw + 110);
      }
      // A fallen hero lies on its ledge until RIP_AT, then its stone drops there (RIP_DROP seconds).
      const RIP_AT = 0.95;
      const RIP_DROP = 0.2;
      function updateRips() {
        for (const u of crewUnits) {
          if (u.alive || u.ripShown || u.carried || u.diedAt === undefined) continue;
          if (nowSec - u.diedAt < (u.flung ? 0.3 : RIP_AT) + RIP_DROP) continue;
          u.ripShown = true;
          screenShake = Math.max(screenShake, 4);
        }
      }
      function hurtCrew(u, dmg, color) {
        u.hp -= dmg;
        u.hurtAt = nowSec;
        floatText({ x: u.x, y: u.y - 58, text: '-' + dmg, color, life: 0.95, maxLife: 0.95, scale: 0.68 });
        if (u.hp > 0) return false;
        u.hp = 0;
        u.alive = false;
        u.diedAt = nowSec;
        spawnDebris(u.x, u.y, '#94a3b8', 8, 0, -1);
        return true;
      }
      // With every floor gone nothing holds the roof: it comes down as well.
      function dropBareRoof(team, hitX, hitY) {
        if (isTeamWarRig(team) || blocks.some((b) => b.alive && b.owner === team && b.material !== 'roof')) return false;
        for (const b of blocks) {
          if (!b.alive || b.owner !== team) continue;
          b.hp = 0;
          b.alive = false;
          destroyBlockVisual(b, 0, 1, hitX, hitY, 0.3);
        }
        return true;
      }
      // Fire shot: what it hit burns right away, in the same turn. All of its burn damage
      // (what used to come over the next turns) is dealt while the flames play out, and the
      // turn only ends once the fire is out: nothing keeps burning into the next turn.
      const BURN_SECS = 2.4;
      function ignite(team, hitX, hitY, dmg, melt = false) {
        const near = (o) => Math.hypot(o.x - hitX, o.y - hitY);
        const lit = (o) => o.alive && o.owner === team && o.hurtAt === nowSec;
        const burn = (o, share) => {
          const total = Math.max(1, Math.round(dmg * share)) * THROW_X.burnTurns;
          o.burn = { total, t: 0, delay: melt ? 0.1 : 0.35, acc: 0, shown: 0, textAt: 0, melt };
        };
        blocks.filter(lit).sort((a, b) => near(a) - near(b)).slice(0, 2).forEach((b) => burn(b, THROW_X.burn));
        crewUnits.filter(lit).sort((a, b) => near(a) - near(b)).slice(0, 1).forEach((u) => burn(u, THROW_X.burnCrew));
      }
      // Venomfin Reaver: the acid splashes over the hit area and eats into every box and hero
      // in it for a few seconds (each takes its own share; heroes in it too, wall or not).
      const ACID_SECS = 2.4;
      // Nothing breaks on the splat: the acid first runs over everything the hit reached, then
      // eats in the hit's own damage plus its corrosion (30% for a box, 25% for a hero), so a box
      // gives way only once the acid has done its work.
      function acidSplash(due, dmg) {
        for (const [o, hit] of due) {
          if (!o.alive) continue;
          const total = Math.max(1, Math.round(hit + dmg * (o.ammo ? 0.25 : 0.3)));
          o.burn = { total, t: 0, delay: 0.25, acc: 0, shown: 0, textAt: 0, acid: true, dur: ACID_SECS };
        }
      }
      // ---- Lurefin Siren: an anglerfish that latches on and chews ----
      const FISH_BITES = 6;
      const FISH_SECS = 2.7;
      const FISH_SCHOOL = 4; // fish that come out of one throw
      const FISH_TOTAL = 1.7; // all their bites together, x the hero's damage
      const FISH_HERO_K = 1.3; // a fish on a hero bites harder
      let fishDrops = []; // fish that let go, falling and fading
      let fishLeaps = []; // fish on their way from the burst lure to their spot
      function leapSpot(f) {
        const o = f.o;
        if (o.ammo) return { x: o.x, y: o.y + 15 - heroDrawSize(o.owner) * 0.55 };
        return { x: o.x + f.ox, y: o.y + f.oy };
      }
      function updateFishLeaps(dt) {
        for (let i = fishLeaps.length - 1; i >= 0; i--) {
          const f = fishLeaps[i];
          f.t += dt;
          if (f.t < f.dur) continue;
          fishLeaps.splice(i, 1);
          // its spot is gone (box broke, hero fell): it goes for the nearest thing still standing
          let o = f.o;
          if (!o.alive) {
            const p = leapSpot(f);
            let bd = Infinity;
            o = null;
            for (const b of blocks) {
              if (!b.alive || b.owner !== f.o.owner) continue;
              const d = Math.hypot(b.x - p.x, b.y - p.y);
              if (d < bd) { bd = d; o = b; }
            }
            if (!o) continue;
            f.ox = 0; f.oy = 0;
          }
          const p = leapSpot({ ...f, o });
          latchFish(o, f.dmg, p.x >= f.x0 ? 1 : -1, f.ox, f.oy);
          trails.push({ x: p.x, y: p.y, r: 6, maxR: 30, color: 'rgba(196,181,253,0.9)', life: 0.25, maxLife: 0.25, isRing: true });
          sfx('crew_hurt');
        }
      }
      function latchFish(o, total, dir, ox, oy) {
        const half = o.ammo ? 0 : 1;
        const B = o.burn && o.burn.bite ? o.burn : null;
        if (B) { B.total += total; B.extra = (B.extra || 0) + 1; return; } // another fish on the same spot: more to chew
        o.burn = {
          total: Math.max(FISH_BITES, total), t: 0, delay: 0.22, acc: 0, shown: 0, textAt: 0,
          bite: true, n: FISH_BITES, dur: FISH_SECS, dir: dir >= 0 ? 1 : -1, lastBite: nowSec,
          ox: half ? Math.max(-o.w * 0.32, Math.min(o.w * 0.32, ox)) : 0,
          oy: half ? Math.max(-o.h * 0.3, Math.min(o.h * 0.3, oy)) : 0,
        };
        o.hurtAt = nowSec;
      }
      function fishSpot(o, B) {
        if (o.ammo) return { x: o.x - B.dir * 8, y: o.y + 15 - heroDrawSize(o.owner) * 0.55 };
        return { x: o.x + B.ox, y: o.y + B.oy };
      }
      function fishChomp(o, B) {
        B.lastBite = nowSec;
        const p = fishSpot(o, B);
        for (let i = 0; i < 7; i++) {
          if (sparks.length > 120) sparks.shift();
          const a = -Math.PI * Math.random();
          const sp = 70 + Math.random() * 130;
          sparks.push({ x: p.x + B.dir * 14, y: p.y, vx: Math.cos(a) * sp - B.dir * 40, vy: Math.sin(a) * sp, life: 0.4, maxLife: 0.5,
            color: o.ammo ? ['#fca5a5', '#ef4444', '#c4b5fd'][i % 3] : ['#d6d3d1', '#a8a29e', '#c4b5fd'][i % 3] });
        }
        if (!o.ammo) spawnDebris(p.x + B.dir * 12, p.y, '#a8a29e', 3, -B.dir, -0.5);
        sfx(o.ammo ? 'crew_hurt' : wallSound(o));
        if (o.owner === 'enemy') enemyRecoilX = Math.max(enemyRecoilX, 3); else playerRecoilX = Math.min(playerRecoilX, -3);
        screenShake = Math.max(screenShake, 3);
      }
      function fishLetGo(o, B) {
        const p = fishSpot(o, B);
        fishDrops.push({ x: p.x, y: p.y, vx: -B.dir * (60 + Math.random() * 40), vy: -160, rot: 0, vr: -B.dir * 5, dir: B.dir, t: 0 });
      }
      // The box it was chewing breaks: the fish goes for the hero inside, with what is left of its bites.
      function fishJump(o, B) {
        const left = B.total - B.acc;
        const hero = crewUnits.find((u) => u.alive && u.owner === o.owner && u.col === o.col && u.row === o.row);
        if (hero && left > 0 && B.n - Math.round((B.acc / B.total) * B.n) > 0) {
          const bitesLeft = Math.max(2, B.n - Math.round((B.acc / B.total) * B.n));
          hero.burn = { total: Math.max(bitesLeft, Math.round(left * 1.15)), t: 0, delay: 0.18, acc: 0, shown: 0, textAt: 0,
            bite: true, n: bitesLeft, dur: (FISH_SECS / FISH_BITES) * bitesLeft, dir: B.dir, lastBite: nowSec, ox: 0, oy: 0 };
          floatText({ x: hero.x, y: hero.y - 96, text: 'GOT YOU!', color: '#c4b5fd', edge: '#4c1d95', life: 1.1, maxLife: 1.1, scale: 0.7 });
        } else fishLetGo(o, B);
      }
      // jaw: 0 = mouth wide open (as drawn), 1 = snapped shut. The lower jaw (a mouth-shaped
      // piece of the art: hinge at the back of the mouth, along the gap under the top teeth,
      // round the front and back under the chin) is drawn again over the fish, swung up.
      const FISH_JAW = [[0.47, 0.64], [0.56, 0.6], [0.7, 0.57], [0.86, 0.56], [0.92, 0.6], [0.93, 1.0], [0.5, 1.0], [0.44, 0.82]];
      const FISH_HINGE = [0.48, 0.66];
      const FISH_SHUT = 0.3;
      function drawFish(img, x, y, dir, w, rot, alpha, jaw = 0) {
        const h = w * (img.naturalHeight / img.naturalWidth);
        const x0 = -w * 0.55;
        const y0 = -h / 2;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.scale(dir, 1);
        ctx.rotate(rot);
        ctx.drawImage(img, x0, y0, w, h);
        if (jaw > 0.02) {
          const hx = x0 + w * FISH_HINGE[0], hy = y0 + h * FISH_HINGE[1];
          ctx.translate(hx, hy);
          ctx.rotate(-FISH_SHUT * jaw);
          ctx.translate(-hx, -hy);
          ctx.beginPath();
          FISH_JAW.forEach(([fx, fy], k) => (k ? ctx.lineTo(x0 + w * fx, y0 + h * fy) : ctx.moveTo(x0 + w * fx, y0 + h * fy)));
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(img, x0, y0, w, h);
        }
        ctx.restore();
      }
      function drawFishLatches(dt) {
        const img = madmaxShootImgs.lurefin_fish;
        if (!img || !img.complete || !img.naturalWidth) return;
        for (const o of [...blocks, ...crewUnits]) {
          const B = o.burn;
          if (!B || !B.bite || !o.alive) continue;
          const p = fishSpot(o, B);
          const since = nowSec - B.lastBite;
          // a bite: it pulls back, then lunges in with its jaws, squashing on the hit
          const lunge = since < 0.16 ? Math.sin((since / 0.16) * Math.PI) : 0;
          const wiggle = Math.sin(nowSec * 15 + o.x) * 0.07;
          const w = o.ammo ? 44 : 48;
          // the jaw: snaps shut in 0.07s on each bite, holds, then slowly opens wide again
          const snap = since < 0.07 ? since / 0.07 : since < 0.13 ? 1 : since < 0.32 ? 1 - (since - 0.13) / 0.19 : 0;
          const chew = Math.max(snap, 0.18 + 0.14 * Math.sin(nowSec * 9 + o.x));
          drawFish(img, p.x + B.dir * (lunge * 7 - 4), p.y, B.dir, w * (1 + lunge * 0.1), wiggle - lunge * 0.12, 1, chew);
          if (B.extra && !o.ammo) drawFish(img, p.x - B.dir * 10, p.y + 12, -B.dir, w * 0.85, -wiggle + lunge * 0.1, 1, Math.max(0, 0.5 + 0.5 * Math.sin(nowSec * 11 + 1.7)));
          // the moment the jaws meet: a white crunch flash between the teeth
          if (since < 0.12) {
            const mx = p.x + B.dir * (w * 0.28 + lunge * 7 - 4);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.7 * (1 - since / 0.12)).toFixed(2) + ')';
            ctx.beginPath();
            ctx.arc(mx, p.y + w * 0.08, 7 + since * 60, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          // the lure on its head glows and pulses
          const g = 0.5 + 0.5 * Math.sin(nowSec * 6);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(190, 242, 100, ' + (0.25 + 0.3 * g).toFixed(2) + ')';
          ctx.beginPath();
          ctx.arc(p.x + B.dir * (w * 0.4 + lunge * 7 - 4), p.y - w * 0.13, 5 + g * 4, 0, Math.PI * 2); // the bulb on its lure
          ctx.fill();
          ctx.restore();
        }
        updateFishLeaps(dt);
        for (const f of fishLeaps) {
          if (f.t < 0) continue;
          const k = Math.min(1, f.t / f.dur);
          const p = leapSpot(f);
          const x = f.x0 + (p.x - f.x0) * k;
          const y = f.y0 + (p.y - f.y0) * k - Math.sin(k * Math.PI) * 70;
          const ang = Math.atan2((p.y - f.y0) - Math.cos(k * Math.PI) * 70 * Math.PI, p.x - f.x0);
          const dir = p.x >= f.x0 ? 1 : -1;
          drawFish(img, x, y, dir, 38, dir > 0 ? ang : Math.PI - ang, 1, Math.max(0, Math.sin(f.t * 22)));
          if (Math.random() < 0.35 && sparks.length < 110) sparks.push({ x, y, vx: (Math.random() - 0.5) * 40, vy: 20, life: 0.3, maxLife: 0.3, color: '#99f6e4' });
        }
        for (let i = fishDrops.length - 1; i >= 0; i--) {
          const f = fishDrops[i];
          f.t += dt;
          f.vy += GRAVITY * 0.7 * dt;
          f.x += f.vx * dt;
          f.y += f.vy * dt;
          f.rot += f.vr * dt;
          if (f.t > 1.1) { fishDrops.splice(i, 1); continue; }
          drawFish(img, f.x, f.y, f.dir, 42, f.rot, Math.min(1, (1.1 - f.t) / 0.35));
        }
      }
      function anyBurning() {
        return blocks.some((o) => o.alive && o.burn) || crewUnits.some((o) => o.alive && o.burn);
      }
      // The flames eat their damage over BURN_SECS, then go out.
      function updateBurns(dt) {
        let broke = null;
        for (const o of [...blocks, ...crewUnits]) {
          const B = o.burn;
          if (!B) continue;
          if (!o.alive) { o.burn = null; continue; }
          if (B.delay > 0) { B.delay -= dt; continue; }
          B.t += dt;
          const dur = B.dur || BURN_SECS;
          const share = B.bite ? Math.floor(Math.min(1, B.t / dur) * B.n + 1e-6) / B.n : Math.min(1, B.t / dur);
          const due = Math.min(B.total, Math.round(B.total * share));
          const step = due - B.acc;
          const done = B.t >= dur;
          if (step > 0) {
            B.acc = due;
            B.shown += step;
            if (B.bite) fishChomp(o, B);
            if (o.ammo) {
              if (hurtCrew(o, step, B.bite ? '#c4b5fd' : B.acid ? '#a3e635' : '#fb923c')) {
                sfxLater('crew_down', 0.1);
                if (B.bite) fishLetGo(o, B);
                o.burn = null;
                continue;
              }
            } else {
              o.hp -= wallDmg(o, step);
              o.hurtAt = nowSec;
              if (B.melt) o.meltAt = nowSec;
              if (o.hp <= 0 && throwBreaks >= breaksMax(o.owner)) holdOn(o);
              if (o.hp <= 0) {
                throwBreaks++;
                o.hp = 0;
                o.alive = false;
                if (B.melt) o.meltAt = nowSec;
                o.burn = null;
                if (B.bite) fishJump(o, B);
                blocksDestroyed++;
                broke = o;
                destroyBlockVisual(o, 0, 1, o.x, o.y, 0.22);
                continue;
              }
            }
          }
          // a "-N" every so often, not one per frame
          if (B.shown > 0 && (B.t - B.textAt > 0.6 || done || B.bite)) {
            B.textAt = B.t;
            floatText({ x: o.x + (B.bite ? (Math.random() - 0.5) * 16 : 0), y: o.y - 20 - (B.bite && o.ammo ? 40 : 0), text: '-' + B.shown, color: B.bite ? '#c4b5fd' : B.acid ? '#a3e635' : '#fb923c', life: 1.1, maxLife: 1.1, scale: 0.75 });
            B.shown = 0;
          }
          if (done) {
            if (B.bite) fishLetGo(o, B);
            o.burn = null;
          }
        }
        if (broke) {
          sfxCrack(broke);
          dropBareRoof(broke.owner, broke.x, broke.y);
        }
      }
      // (old turn-end burn: kept as a no-op guard, burns now finish within their own turn)
      function burnTick() {
        let broke = null;
        for (const o of [...blocks, ...crewUnits]) {
          if (!o.burn) continue;
          if (!o.alive || o.burn.total !== undefined) { o.burn = null; continue; }
          if (o.burn.fresh) { o.burn.fresh = false; continue; }
          const dmg = o.burn.dmg;
          if (--o.burn.turns <= 0) o.burn = null;
          if (o.ammo) { if (hurtCrew(o, dmg, '#fb923c')) sfxLater('crew_down', 0.1); continue; }
          o.hp -= dmg;
          o.hurtAt = nowSec;
          floatText({ x: o.x, y: o.y - 20, text: '-' + dmg, color: '#fb923c', life: 1.1, maxLife: 1.1, scale: 0.75 });
          if (o.hp <= 0) {
            o.hp = 0;
            o.alive = false;
            o.burn = null;
            blocksDestroyed++;
            broke = o;
            destroyBlockVisual(o, 0, 1, o.x, o.y, 0.22);
          }
        }
        if (broke) {
          sfxCrack(broke);
          dropBareRoof(broke.owner, broke.x, broke.y);
        }
      }
      function drawSmallFlame(x, y, h, seed) {
        const f = 0.85 + Math.sin(nowSec * 11 + seed) * 0.15;
        for (const [w, k, c] of [[0.36, 1, '#ef4444'], [0.26, 0.74, '#f97316'], [0.15, 0.46, '#fde047']]) {
          const hh = h * k * f;
          const ww = h * w;
          const sway = Math.sin(nowSec * 7 + seed) * ww * 0.35;
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.moveTo(x - ww, y);
          ctx.quadraticCurveTo(x - ww * 1.1, y - hh * 0.5, x + sway, y - hh);
          ctx.quadraticCurveTo(x + ww * 1.1, y - hh * 0.5, x + ww, y);
          ctx.quadraticCurveTo(x, y + ww * 0.5, x - ww, y);
          ctx.fill();
        }
      }
      // One licking flame: a soft glow, then red / orange / yellow / white tongues that rise,
      // sway and flicker, drawn additively so they light up whatever is behind them.
      function drawFireTongue(x, y, h, seed, k) {
        const t = nowSec * 9 + seed;
        const f = (0.78 + 0.22 * Math.sin(t * 1.3) * Math.sin(t * 0.7 + 1)) * k;
        const glow = ctx.createRadialGradient(x, y - h * 0.35, 1, x, y - h * 0.35, h * 0.95);
        glow.addColorStop(0, 'rgba(255, 170, 60, ' + (0.42 * k).toFixed(2) + ')');
        glow.addColorStop(1, 'rgba(255, 90, 20, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y - h * 0.35, h * 0.95, 0, Math.PI * 2);
        ctx.fill();
        for (const [w, kk, c] of [[0.42, 1, 'rgba(220, 38, 38, 0.85)'], [0.32, 0.82, 'rgba(249, 115, 22, 0.9)'], [0.21, 0.6, 'rgba(253, 224, 71, 0.92)'], [0.1, 0.34, 'rgba(255, 251, 235, 0.95)']]) {
          const hh = h * kk * f;
          const ww = h * w * (0.85 + 0.15 * k);
          const sway = Math.sin(t * 0.8 + kk * 3) * ww * 0.55;
          const lean = Math.sin(t * 0.45 + seed) * ww * 0.25;
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.moveTo(x - ww, y);
          ctx.bezierCurveTo(x - ww * 1.15, y - hh * 0.45, x - ww * 0.3 + lean, y - hh * 0.75, x + sway, y - hh);
          ctx.bezierCurveTo(x + ww * 0.35 + lean, y - hh * 0.7, x + ww * 1.15, y - hh * 0.4, x + ww, y);
          ctx.quadraticCurveTo(x, y + ww * 0.45, x - ww, y);
          ctx.fill();
        }
      }
      function drawBurning() {
        // flames grow in, roar, then die down as the burn runs out
        const level = (B) => {
          if (B.total === undefined) return 1;
          if (B.delay > 0) return 0.35;
          const u = B.t / (B.dur || BURN_SECS);
          return Math.max(0.15, Math.min(1, u * 4) * (u > 0.75 ? 1 - (u - 0.75) / 0.3 : 1));
        };
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const melting = [];
        for (const b of blocks) {
          if (!b.alive || !b.burn || b.burn.acid || b.burn.bite) continue;
          const k = level(b.burn);
          if (b.burn.melt) {
            // red-hot: the box glows from inside, pulsing
            const r = b.w * 0.62;
            const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
            g.addColorStop(0, 'rgba(255,170,60,' + (0.55 * k) * (0.85 + 0.15 * Math.sin(nowSec * 6 + b.x)) + ')');
            g.addColorStop(0.6, 'rgba(234,88,12,' + 0.3 * k + ')');
            g.addColorStop(1, 'rgba(120,20,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(b.x - r, b.y - r, r * 2, r * 2);
            melting.push(b);
            continue;
          }
          const n = b.w > 70 ? 5 : 4;
          for (let i = 0; i < n; i++) {
            const fx = b.x + (i / (n - 1) - 0.5) * b.w * 0.72;
            const fy = b.y + b.h * (0.28 + ((i * 37) % 5) * 0.03);
            drawFireTongue(fx, fy, (26 + ((i * 53) % 4) * 6) * (0.75 + 0.25 * Math.sin(nowSec * 5 + i)), b.x * 0.1 + i * 2.3, k);
          }
        }
        for (const u of crewUnits) if (u.alive && u.burn && !u.burn.melt && !u.burn.acid && !u.burn.bite) drawFireTongue(u.x - 10, u.y + 13, 26, u.x * 0.1, level(u.burn));
        ctx.globalCompositeOperation = 'source-over';
        // molten metal running down the melting boxes, a blob at each tip
        for (const b of melting) {
          const B = b.burn;
          const u = B.delay > 0 ? 0 : Math.min(1, B.t / (B.dur || BURN_SECS));
          const top = b.y - b.h * 0.42;
          const n = b.w > 70 ? 5 : 4;
          for (let i = 0; i < n; i++) {
            const seed = (i * 53 + Math.round(b.x)) % 7;
            const dx = b.x + (i / (n - 1) - 0.5) * b.w * 0.74 + Math.sin(nowSec * 1.3 + i) * 1.2;
            const grow = Math.min(1, u * (1.3 + seed * 0.12) + 0.08);
            const len = b.h * (0.35 + seed * 0.07) * grow;
            const w = 4 + (seed % 3) * 1.5;
            const lg = ctx.createLinearGradient(0, top, 0, top + len);
            lg.addColorStop(0, '#fef08a');
            lg.addColorStop(0.35, '#fb923c');
            lg.addColorStop(1, '#c2410c');
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.moveTo(dx - w * 0.5, top);
            ctx.lineTo(dx + w * 0.5, top);
            ctx.lineTo(dx + w * 0.35, top + len);
            ctx.lineTo(dx - w * 0.35, top + len);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ea580c';
            ctx.beginPath();
            ctx.arc(dx, top + len, w * 0.75, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(254,240,138,0.9)';
            ctx.beginPath();
            ctx.arc(dx - w * 0.2, top + len - w * 0.25, w * 0.25, 0, Math.PI * 2);
            ctx.fill();
          }
          // the molten pool along the top edge
          ctx.fillStyle = 'rgba(249,115,22,' + (0.55 + 0.35 * Math.min(1, u * 3)) + ')';
          ctx.beginPath();
          ctx.ellipse(b.x, top, b.w * 0.42, 5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // a hero caught in it glows hot
        for (const u of crewUnits) {
          if (!u.alive || !u.burn || !u.burn.melt) continue;
          const g = ctx.createRadialGradient(u.x, u.y, 0, u.x, u.y, 34);
          g.addColorStop(0, 'rgba(255,150,40,0.45)');
          g.addColorStop(1, 'rgba(255,80,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(u.x - 34, u.y - 34, 68, 68);
        }
        ctx.globalCompositeOperation = 'lighter';
        // Lava Forged fuse: flames take hold on the hit spot and roar higher until it blows
        for (const f of lavaFuses) {
          const u = f.t / LAVA_FUSE;
          const k = Math.min(1, u * 3);
          const grow = 0.7 + 0.6 * u;
          for (let i = 0; i < (f.lit ? 0 : 6); i++) {
            const fx = f.x + (i / 5 - 0.5) * 64;
            const fy = f.y + 14 + ((i * 37) % 5) * 3;
            drawFireTongue(fx, fy, (30 + ((i * 53) % 4) * 7) * grow * (0.8 + 0.2 * Math.sin(nowSec * 7 + i)), f.x * 0.1 + i * 2.3, k);
          }
          // white-hot glow swelling just before the blast
          const glow = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 30 + 40 * u);
          glow.addColorStop(0, 'rgba(255,240,200,' + (0.25 + 0.5 * u * u) + ')');
          glow.addColorStop(1, 'rgba(255,120,30,0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 30 + 40 * u, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        for (const f of lavaFuses) {
          if (Math.random() > 0.5 || trails.length > 260) continue;
          trails.push({ x: f.x + (Math.random() - 0.5) * 50, y: f.y - 20, vx: (Math.random() - 0.5) * 18, vy: -45 - Math.random() * 30, r: 8, maxR: 24, life: 0.9, maxLife: 0.9, isSmoke: true });
          if (sparks.length < 110) sparks.push({ x: f.x + (Math.random() - 0.5) * 40, y: f.y, vx: (Math.random() - 0.5) * 60, vy: -120 - Math.random() * 80, life: 0.6, maxLife: 0.8, color: Math.random() < 0.5 ? '#fde047' : '#fb923c' });
        }
        drawAcid(level);
        // dark smoke and embers rising off everything that burns
        for (const o of [...blocks, ...crewUnits]) {
          if (!o.alive || !o.burn || Math.random() > 0.35) continue;
          const w = o.w || 30;
          if (trails.length > 260) continue;
          if (o.burn.acid) {
            // sickly green fumes, and drops eating their way down
            trails.push({ x: o.x + (Math.random() - 0.5) * w * 0.7, y: o.y - (o.h || 30) * 0.3, vx: (Math.random() - 0.5) * 12, vy: -30 - Math.random() * 20, r: 6, maxR: 20, life: 0.9, maxLife: 0.9, isDust: true, color: 'rgba(190,242,100,0.45)' });
            if (Math.random() < 0.6 && sparks.length < 110) sparks.push({ x: o.x + (Math.random() - 0.5) * w * 0.7, y: o.y + (o.h || 30) * 0.35, vx: (Math.random() - 0.5) * 8, vy: 40 + Math.random() * 40, life: 0.5, maxLife: 0.6, color: Math.random() < 0.5 ? '#a3e635' : '#4d7c0f' });
            continue;
          }
          if (o.burn.melt) {
            trails.push({ x: o.x + (Math.random() - 0.5) * w * 0.7, y: o.y - (o.h || 30) * 0.45, vx: (Math.random() - 0.5) * 14, vy: -40 - Math.random() * 25, r: 6, maxR: 22, life: 0.9, maxLife: 0.9, isDust: true, color: 'rgba(241,245,249,0.6)' });
            if (Math.random() < 0.55 && sparks.length < 110) {
              sparks.push({ x: o.x + (Math.random() - 0.5) * w * 0.7, y: o.y + (o.h || 30) * 0.3, vx: (Math.random() - 0.5) * 10, vy: 30 + Math.random() * 40, life: 0.5, maxLife: 0.6, color: Math.random() < 0.5 ? '#fb923c' : '#ea580c' });
            }
            continue;
          }
          trails.push({
            x: o.x + (Math.random() - 0.5) * w * 0.7, y: o.y - (o.h || 30) * 0.1,
            vx: (Math.random() - 0.5) * 18, vy: -45 - Math.random() * 30,
            r: 7, maxR: 22, life: 0.9, maxLife: 0.9, isSmoke: true,
          });
          if (Math.random() < 0.5 && sparks.length < 110) {
            sparks.push({ x: o.x + (Math.random() - 0.5) * w * 0.6, y: o.y, vx: (Math.random() - 0.5) * 50, vy: -110 - Math.random() * 80, life: 0.5 + Math.random() * 0.3, maxLife: 0.8, color: Math.random() < 0.5 ? '#fde047' : '#fb923c' });
          }
        }
      }
      // Acid eating into boxes and heroes: a green stain that spreads, runs down and bubbles.
      function drawAcid(level) {
        ctx.save();
        for (const b of blocks) {
          if (!b.alive || !b.burn || !b.burn.acid) continue;
          const B = b.burn;
          const k = level(B);
          const u = B.delay > 0 ? 0 : Math.min(1, B.t / (B.dur || ACID_SECS));
          const top = b.y - b.h * 0.42;
          // the stain: green, darker where it has eaten in
          ctx.fillStyle = 'rgba(101,163,13,' + (0.18 + 0.22 * k) + ')';
          ctx.fillRect(b.x - b.w * 0.46, top, b.w * 0.92, b.h * (0.3 + 0.55 * Math.min(1, u * 1.6)));
          // acid running down the face, a drop at each tip
          const n = b.w > 70 ? 5 : 4;
          for (let i = 0; i < n; i++) {
            const seed = (i * 53 + Math.round(b.x)) % 7;
            const dx = b.x + (i / (n - 1) - 0.5) * b.w * 0.74 + Math.sin(nowSec * 1.6 + i) * 1.2;
            const len = b.h * (0.3 + seed * 0.07) * Math.min(1, u * (1.4 + seed * 0.12) + 0.1);
            const w = 3.5 + (seed % 3) * 1.4;
            const lg = ctx.createLinearGradient(0, top, 0, top + len);
            lg.addColorStop(0, '#d9f99d');
            lg.addColorStop(0.4, '#84cc16');
            lg.addColorStop(1, '#3f6212');
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.moveTo(dx - w * 0.5, top);
            ctx.lineTo(dx + w * 0.5, top);
            ctx.lineTo(dx + w * 0.3, top + len);
            ctx.lineTo(dx - w * 0.3, top + len);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#65a30d';
            ctx.beginPath();
            ctx.arc(dx, top + len, w * 0.7, 0, Math.PI * 2);
            ctx.fill();
          }
          // bubbles popping on the stain
          for (let i = 0; i < 4; i++) {
            const ph = (nowSec * 1.7 + i * 0.37 + b.x * 0.01) % 1;
            const bx = b.x + Math.sin(i * 2.4 + b.x) * b.w * 0.34;
            const by = top + 4 + ((i * 17) % 11) + b.h * 0.2 * (i / 4);
            ctx.strokeStyle = 'rgba(217,249,157,' + (0.9 * (1 - ph) * k) + ')';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(bx, by, 2 + 4 * ph, 0, Math.PI * 2);
            ctx.stroke();
          }
          // the puddle along the top edge
          ctx.fillStyle = 'rgba(132,204,22,' + (0.5 + 0.35 * k) + ')';
          ctx.beginPath();
          ctx.ellipse(b.x, top, b.w * 0.42, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        // a hero caught in it: a green sheen and fizzing bubbles
        for (const u of crewUnits) {
          if (!u.alive || !u.burn || !u.burn.acid) continue;
          const k = level(u.burn);
          const g = ctx.createRadialGradient(u.x, u.y, 0, u.x, u.y, 32);
          g.addColorStop(0, 'rgba(163,230,53,' + 0.45 * k + ')');
          g.addColorStop(1, 'rgba(101,163,13,0)');
          ctx.fillStyle = g;
          ctx.fillRect(u.x - 32, u.y - 32, 64, 64);
          for (let i = 0; i < 3; i++) {
            const ph = (nowSec * 2 + i * 0.33) % 1;
            ctx.strokeStyle = 'rgba(217,249,157,' + 0.9 * (1 - ph) + ')';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(u.x + (i - 1) * 9, u.y - 8 - ph * 22, 2 + 3 * ph, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      // ---- Aim guides: every throw type has its own look ----
      const GUIDE = {
        lob: ['#ffffff', '#0f172a', 'rgba(15, 23, 42, 0.58)'],
        bounce: ['#fdba74', '#7c2d12', 'rgba(124, 45, 18, 0.6)'],
        multi: ['#fde047', '#713f12', 'rgba(113, 63, 18, 0.5)'],
        pierce: ['#67e8f9', '#164e63', 'rgba(22, 78, 99, 0.6)'],
        sky: ['#e9d5ff', '#6b21a8', 'rgba(107, 33, 168, 0.55)'],
        split: ['#f9a8d4', '#831843', 'rgba(131, 24, 67, 0.55)'],
        smash: ['#fb923c', '#431407', 'rgba(67, 20, 7, 0.65)'],
        fire: ['#fca5a5', '#991b1b', 'rgba(153, 27, 27, 0.55)'],
        blind: ['#fde047', '#7c3aed', 'rgba(124, 58, 237, 0.7)'],
      };
      // One world px of the guide on this screen: the view pulls back to show both sides, and the
      // guide must not shrink to specks with it.
      const aimUnit = () => Math.max(1, Math.min(1.9, 1.1 / Math.max(0.3, camZoom)));
      // Does the enemy stand at this point? (a castle rocking on a wave: where it is now)
      function aimMeets(x, y) {
        if (Math.abs(x - enemyX) > 340) return false;
        if (riding('enemy')) ({ x, y } = rideFrom('enemy', x, y));
        const rig = isTeamWarRig('enemy');
        if (!rig || y <= getRigDeckWorldY('enemy', x)) for (const b of blocks) if (b.alive && b.owner === 'enemy' && touchesBlock(b, x, y)) return true;
        return crewUnits.some((u) => u.alive && u.owner === 'enemy' && Math.abs(x - u.x) < 28 && Math.abs(y - u.y) < 32 && heroOpen(u));
      }
      // A beam of light along the first part of the flight, wide at the hand and narrowing.
      function aimBeam(x, y, vx, vy, g, len, wide, col) {
        const up = [], dn = [], sp = Math.hypot(vx, vy) || 1, N = 12, T = len / sp;
        for (let i = 0; i <= N; i++) {
          const t = (i / N) * T, cx = x + vx * t, cy = y + vy * t + 0.5 * g * t * t;
          const uy = vy + g * t, l = Math.hypot(vx, uy) || 1, w = wide * (1 - 0.75 * (i / N));
          up.push([cx - (uy / l) * w, cy + (vx / l) * w]);
          dn.unshift([cx + (uy / l) * w, cy - (vx / l) * w]);
        }
        const q = fxRgb(col[0]), gr = ctx.createRadialGradient(x, y, 0, x, y, len);
        gr.addColorStop(0, fxCol(q, 0.15));
        gr.addColorStop(0.2, fxCol(q, 0.75));
        gr.addColorStop(1, fxCol(q, 0));
        ctx.fillStyle = gr;
        ctx.beginPath();
        up.concat(dn).forEach((v, i) => (i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])));
        ctx.closePath();
        ctx.fill();
      }
      function aimDot(x, y, r, col, a = 1) {
        ctx.globalAlpha = a;
        ctx.fillStyle = col[1];
        ctx.beginPath();
        ctx.arc(x, y, r * 1.38, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col[0];
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // The spot the shot hits: a ring closing in on it. Down in the road / water: a flat one.
      function aimMark(e, col, r) {
        const u = aimUnit(), flat = e.ground ? 0.34 : 1, k = 1 + 0.12 * Math.sin(nowSec * 7);
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.scale(1, flat);
        for (const [c, w] of [[col[1], 5.5], [col[0], 2.8]]) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w * u;
          ctx.beginPath();
          ctx.arc(0, 0, r * u * k, 0, Math.PI * 2);
          if (!e.ground) for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2, n = Math.cos(a), m = Math.sin(a);
            ctx.moveTo(n * r * u * k * 0.7, m * r * u * k * 0.7);
            ctx.lineTo(n * r * u * k * 1.45, m * r * u * k * 1.45);
          }
          ctx.stroke();
        }
        ctx.restore();
        if (!e.ground) aimDot(e.x, e.y, 2.6 * u, col);
      }
      // The flight from (x, y) as dots that run along it, evenly spaced and smaller further on.
      // It stops where the shot would: on a wall or hero of the enemy, or on the ground.
      function aimDots(x, y, vx, vy, g, from, to, r0, shrink, col) {
        const u = aimUnit(), dt = 0.012, gap = (r0 * 2.2 + 13) * u;
        let end = { x, y, vx, vy, ground: false, wall: false }, run = 0;
        const path = [];
        for (let t = from; t <= to; t += dt) {
          const px = x + vx * t, py = y + vy * t + 0.5 * g * t * t;
          if (path.length) run += Math.hypot(px - end.x, py - end.y);
          if (py > getSurfaceY(px)) { end = { ...end, vy: vy + g * t, ground: true }; break; }
          end = { x: px, y: py, vx, vy: vy + g * t, ground: false, wall: false };
          path.push([px, py, run]);
          if (aimMeets(px, py)) { end.wall = true; break; }
        }
        const total = Math.max(1, run), sure = end.wall || end.ground;
        for (let d = ((nowSec * 2.2) % 1) * gap, i = 0; d < total; d += gap) {
          while (i < path.length - 1 && path[i][2] < d) i++;
          const k = d / total;
          // (cut short in the air: it fades out, it does not just stop)
          const a = Math.min(1, d / (gap * 0.8) + 0.15) * (sure ? 1 : Math.min(1, (1 - k) * 3.2));
          aimDot(path[i][0], path[i][1], Math.max(3, r0 * (1 - 0.45 * k)) * u, col, a);
        }
        return end;
      }
      // The same flight as one thin line (several shots at once: dots of all would be a muddle).
      function aimLine(x, y, vx, vy, g, to, w, col) {
        const u = aimUnit();
        let end = { x, y, vx, vy, ground: false, wall: false };
        const pts = [[x, y]];
        for (let t = 0.03; t <= to; t += 0.012) {
          const px = x + vx * t, py = y + vy * t + 0.5 * g * t * t;
          if (py > getSurfaceY(px)) { end.ground = true; break; }
          end = { x: px, y: py, vx, vy: vy + g * t, ground: false, wall: aimMeets(px, py) };
          pts.push([px, py]);
          if (end.wall) break;
        }
        const q = fxRgb(col[0]), dk = fxRgb(col[1]), sure = end.wall || end.ground;
        for (const [c, lw, a] of [[dk, w + 3.4, 0.85], [q, w, 1]]) {
          const gr = ctx.createLinearGradient(x, y, end.x, y);
          gr.addColorStop(0, fxCol(c, a * 0.2));
          gr.addColorStop(0.15, fxCol(c, a));
          gr.addColorStop(0.65, fxCol(c, a));
          gr.addColorStop(1, fxCol(c, sure ? a : 0));
          ctx.strokeStyle = gr;
          ctx.lineWidth = lw * u;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          pts.forEach((v, i) => (i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])));
          ctx.stroke();
        }
        return end;
      }
      // Where a flight comes down on the road or the water, and how fast (null: past the world).
      function flyToSurface(from, g) {
        let { x, y, vx, vy } = from;
        for (let t = 0; t < 3; t += 0.01) {
          vy += g * 0.01;
          x += vx * 0.01;
          y += vy * 0.01 - 0.5 * g * 0.0001;
          if (x < -100 || x > WORLD_W + 100) return null;
          if (vy > 0 && y >= getSurfaceY(x) - 10) return { x, y, vx, vy };
        }
        return null;
      }
      // Landing mark of a sky drop, on the ground or on the top of what stands there.
      function drawSkyMark(x, team, col, alpha) {
        let y = getSurfaceY(x);
        for (const b of blocks) {
          if (!b.alive || b.owner !== team || Math.abs(x - b.x) >= b.w * 0.52 + 12) continue;
          if (!b.bricks) { y = Math.min(y, b.y - b.h * 0.5); continue; }
          // (a broken front: down to its first brick that still stands under the mark)
          for (let v = b.y - b.h * 0.5; v < Math.min(y, b.y + b.h * 0.5); v += 5) if (frontNear(b, x, v, SHOT_R)) { y = v; break; }
        }
        const pulse = 1 + Math.sin(nowSec * 7) * 0.08;
        ctx.save();
        ctx.globalAlpha = alpha;
        const u = aimUnit() * 0.92;
        ctx.lineCap = 'round';
        // (a dark edge under the light line: it has to show on a pale sky and a bright cave alike)
        for (const [c, w] of [[col[1], 7], [col[0], 3]]) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w * u;
          ctx.setLineDash([10 * u, 11 * u]);
          ctx.lineDashOffset = -nowSec * 60;
          ctx.beginPath();
          ctx.moveTo(x, y - 420);
          ctx.lineTo(x, y - 34 * u);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.fillStyle = col[2];
        ctx.beginPath();
        ctx.arc(x, y, 26 * u * pulse, 0, Math.PI * 2);
        ctx.fill();
        for (const [c, w] of [[col[1], 7.5], [col[0], 3.6]]) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w * u;
          ctx.beginPath();
          ctx.arc(x, y, 26 * u * pulse, 0, Math.PI * 2);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            ctx.moveTo(x + dx * 15 * u, y + dy * 15 * u);
            ctx.lineTo(x + dx * 37 * u, y + dy * 37 * u);
          }
          ctx.stroke();
        }
        aimDot(x, y, 4 * u, col, alpha);
        ctx.restore();
      }
      function drawAimGuide({ kind, origin, speed, rule, spread, sway, lvl }) {
        const col = spread ? GUIDE.blind : GUIDE[kind];
        const g = GRAVITY * rule.gravity;
        const angle = aimAngleRad + sway;
        const vx = Math.cos(angle) * speed;
        const vy = -Math.sin(angle) * speed;
        const reach = AIM_REACH[selectedAmmo] || 1;
        const len = 190 * aimPower * (reach < 1 ? 0.75 : 1);
        ctx.save();
        ctx.lineCap = 'round';
        if (spread && kind !== 'sky') {
          ctx.fillStyle = 'rgba(167, 139, 250, 0.32)';
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([9, 7]);
          ctx.beginPath();
          ctx.moveTo(origin.x, origin.y);
          ctx.arc(origin.x, origin.y, len + 70, -aimAngleRad - spread, -aimAngleRad + spread);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (kind === 'sky') {
          // a short arrow straight up from the hero, and the mark over there
          aimBeam(origin.x, origin.y - 14, 0, -400, 0, 90 + 60 * aimPower, 15, col);
          for (let i = 0; i < 3; i++) {
            const k = (nowSec * 1.3 + i / 3) % 1;
            aimDot(origin.x, origin.y - 24 - k * (70 + 50 * aimPower), (6.5 - 3 * k) * aimUnit(), col, Math.min(1, (1 - k) * 2.5));
          }
          const sn = HERO_SKY_N[selectedAmmo];
          for (const off of doubleZone('player') ? [-ZONE_PAIR, ZONE_PAIR] : [0])
            for (let j = 0; j < (sn ? sn.n : 1); j++)
              drawSkyMark(skyTargetX('player', aimPower) + sway * SKY_SWAY + off + (sn ? (j - (sn.n - 1) / 2) * sn.spread : 0), 'enemy', col, 1);
        } else if (kind === 'multi') {
          const twice = doubleZone('player');
          // (a burst flies along one line: one guide)
          const n = HERO_BURST[selectedAmmo] ? (twice ? 2 : 1) : multiCount(selectedAmmo, lvl) * (twice ? 2 : 1);
          for (let i = 0; i < n; i++) {
            const a = angle + (i - (n - 1) / 2) * MULTI_SPREAD * (twice ? ZONE_FAN : 1);
            const avx = Math.cos(a) * speed, avy = -Math.sin(a) * speed;
            const e = n > 1 ? aimLine(origin.x, origin.y, avx, avy, g, 0.93, 2.6, col) : aimDots(origin.x, origin.y, avx, avy, g, 0.05, 0.93, 6.5, 0, col);
            if (e.wall || e.ground) aimMark(e, col, n > 1 ? 7 : 11);
          }
        } else if (kind === 'pierce') {
          // one straight line to the wall, and a short arrow on through it: this shot goes on
          const e = aimLine(origin.x, origin.y, vx, vy, g, 0.93, 4, col);
          const u = aimUnit();
          ctx.save();
          ctx.translate(e.x, e.y);
          ctx.rotate(Math.atan2(e.vy, e.vx));
          ctx.scale(u, u);
          ctx.fillStyle = col[0];
          ctx.strokeStyle = col[1];
          ctx.lineWidth = 3;
          ctx.lineJoin = 'round';
          for (const [dx, a] of e.wall ? [[8 + 4 * Math.sin(nowSec * 8), 1], [28 + 4 * Math.sin(nowSec * 8), 0.75]] : [[0, 1]]) {
            ctx.globalAlpha = a;
            ctx.beginPath();
            ctx.moveTo(dx + 17, 0);
            ctx.lineTo(dx - 7, -12);
            ctx.lineTo(dx - 2, 0);
            ctx.lineTo(dx - 7, 12);
            ctx.closePath();
            ctx.stroke();
            ctx.fill();
          }
          ctx.restore();
        } else if (kind === 'smash') {
          aimBeam(origin.x, origin.y, vx, vy, g, len * 0.9, 24, col);
          // heavy: big dots, the whole way like everyone's
          const e = aimDots(origin.x, origin.y, vx, vy, g, 0.06, 0.93, 11, 0, col);
          if (e.wall || e.ground) aimMark(e, col, 17);
        } else {
          aimBeam(origin.x, origin.y, vx, vy, g, len, 16, col);
          if (kind === 'split') {
            const t = splitTime(vy);
            const e0 = aimDots(origin.x, origin.y, vx, vy, g, 0.065, t - 0.03, 8.5, 0, col);
            if (e0.wall || e0.ground) { aimMark(e0, col, 13); ctx.restore(); return; }
            const x = origin.x + vx * t;
            const y = origin.y + vy * t + 0.5 * g * t * t;
            for (const [kx, dv] of SHARDS) {
              const e = aimLine(x, y, vx * kx, vy + g * t + dv, g, 0.42, 2.6, col);
              if (e.wall || e.ground) aimMark(e, col, 7);
            }
            aimDot(x, y, 9 * aimUnit(), col);
          } else if (kind === 'bounce') {
            let at = { x: origin.x, y: origin.y, vx, vy };
            const low = getLowBox('enemy');
            for (let n = bounceCount(), hop = 0; at; n--, hop++) {
              // Does this part of the flight reach the enemy hull before it comes down?
              let hull = null;
              for (let t = 0.01; low && t < 2.2 && !hull; t += 0.01) {
                const x = at.x + at.vx * t;
                const hy = at.y + at.vy * t + 0.5 * g * t * t;
                if (at.vy + g * t > 0 && hy >= getSurfaceY(x) - 10) break;
                if (meetsHull(low, 1, x - at.vx * 0.01, x, hy)) hull = { x, y: hy, t };
              }
              const e = aimDots(at.x, at.y, at.vx, at.vy, g, 0.065, hull ? hull.t : hop ? 0.5 : 2.2, hop ? 6 : 8.5, 0, col);
              if (e.wall) { aimMark(e, col, 13); break; }
              if (hull) {
                // an arrow shows it jumping up the hull
                ctx.fillStyle = col[0];
                ctx.strokeStyle = col[1];
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(hull.x, hull.y - 52);
                for (const [ax, ay] of [[14, 30], [5, 30], [5, 0], [-5, 0], [-5, 30], [-14, 30]]) ctx.lineTo(hull.x + ax, hull.y - ay);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                break;
              }
              at = flyToSurface(at, g);
              // (past the enemy's front the shot has already hit a wall: no mark there)
              if (!at || (n <= 0 && !isWater()) || (low && at.x > low.x - low.w * 0.5)) break;
              const out = bounceV(at.vx, at.vy);
              const y = getSurfaceY(at.x);
              ctx.strokeStyle = out ? col[0] : '#ffffff';
              ctx.lineWidth = 4;
              ctx.beginPath();
              if (out) ctx.ellipse(at.x, y - 2, 24, 7, 0, 0, Math.PI * 2);
              else {
                // it would sink here
                ctx.moveTo(at.x - 11, y - 11); ctx.lineTo(at.x + 11, y + 11);
                ctx.moveTo(at.x + 11, y - 11); ctx.lineTo(at.x - 11, y + 11);
              }
              ctx.stroke();
              if (!out) break;
              at = { x: at.x, y: y - 10, vx: out[0], vy: out[1] };
            }
          } else {
            const e = aimDots(origin.x, origin.y, vx, vy, g, 0.065, 0.93 * reach, 8.5, 0, col);
            if (e.wall || e.ground) aimMark(e, col, 13);
            // a fire shot: the spot will burn
            if (kind === 'fire' && e.wall) drawSmallFlame(e.x, e.y + 12 * aimUnit(), 30 * aimUnit(), 1);
          }
        }
        ctx.restore();
      }
      // Flies a shot without drawing it: where it first touches the ground or the target.
      function traceShot(owner, origin, angle, speed, gk) {
        const foe = owner === 'player' ? 'enemy' : 'player';
        const dir = owner === 'player' ? 1 : -1;
        let x = origin.x;
        let y = origin.y;
        const vx = Math.cos(angle) * speed * dir;
        let vy = -Math.sin(angle) * speed;
        const dt = 0.016;
        // Only what is still standing over there, and only once the shot is near it.
        const walls = blocks.filter((b) => b.alive && b.owner === foe);
        const heroes = crewUnits.filter((u) => u.alive && u.owner === foe);
        let nearL = Infinity, nearR = -Infinity, nearT = Infinity;
        for (const o of walls.concat(heroes)) { nearL = Math.min(nearL, o.x - 70); nearR = Math.max(nearR, o.x + 70); nearT = Math.min(nearT, o.y - 70); }
        for (let t = 0; t < 4; t += dt) {
          vy += GRAVITY * gk * dt;
          x += vx * dt;
          y += vy * dt - 0.5 * GRAVITY * gk * dt * dt;
          if (y >= getGroundY(x) - 8) return { x, y, hit: false };
          if (x < nearL || x > nearR || y < nearT) continue;
          const deckY = isTeamWarRig(foe) ? getRigDeckWorldY(foe, x) : Infinity;
          for (const b of walls) {
            if (y <= deckY && touchesBlock(b, x, y)) return { x, y, hit: true };
          }
          for (const u of heroes) {
            if (Math.abs(x - u.x) < 28 && Math.abs(y - u.y) < 32 && heroOpen(u)) return { x, y, hit: true };
          }
        }
        return { x, y, hit: false };
      }
      const perkUp = (l) => Math.max(0, (l || 1) - 1);
      function heroLevel(owner, ammo) {
        const u = crewUnits.find((c) => c.owner === owner && c.ammo === ammo);
        return (u && u.level) || 1;
      }
      // multiplier a shot gets against a target kind: 'wood' | 'armor' | 'crew'
      function perkMult(cfg, kind) {
        if (HERO_PERK_KIND[cfg.id] !== kind) return 1;
        return 1 + 0.1 * perkUp(cfg.lvl);
      }
      // Status effects that bend a shot as it is fired.
      function applyShotFx(owner, angleRad, power, cfg, shooter) {
        const target = owner === 'player' ? 'enemy' : 'player';
        const fxO = heroFx[owner];
        const fxT = heroFx[target];
        let a = angleRad;
        let pw = power;
        let damage = cfg.damage;
        if (shooter && shooter.blind > 0) {
          const bk = 1 + 0.15 * perkUp(shooter.blind);
          shooter.blind = 0; // one shot and this hero sees again
          a += (Math.random() < 0.5 ? -1 : 1) * (0.12 + Math.random() * 0.14) * bk;
          pw = Math.max(0.2, Math.min(1, pw * (1 - (0.2 - Math.random() * 0.35) * bk)));
          powerText(owner, 'BLINDED!', '#e2e8f0');
        }
        if (fxT.cloaked > 0) {
          const missChance = Math.min(0.85, 0.55 + 0.06 * perkUp(fxT.cloaked));
          fxT.cloaked = 0;
          if (Math.random() < missChance) {
            a += (Math.random() < 0.5 ? -1 : 1) * (0.2 + Math.random() * 0.15);
            powerText(target, 'LOST IN SAND!', '#fde68a');
          }
        }
        if (fxO.boosted > 0) {
          damage = Math.round(damage * (1.3 + 0.05 * perkUp(fxO.boosted)));
          fxO.boosted = 0;
          powerText(owner, 'THUNDER BOOST!', '#fb923c');
        }
        return { a, pw, damage };
      }
      // Powers that go off on firing.
      function onHeroFired(owner, ammoId) {
        if (ammoId === 'dune_stalker') {
          heroFx[owner].cloaked = heroLevel(owner, 'dune_stalker');
          powerText(owner, 'SANDSTORM CLOAK', '#fde68a');
          const p = teamTopPos(owner);
          for (let i = 0; i < 10; i++) {
            trails.push({ x: p.x + (Math.random() - 0.5) * 160, y: p.y + 40 + Math.random() * 80, r: 26 + Math.random() * 18, color: 'rgba(214,163,92,0.55)', life: 0.9, maxLife: 0.9 });
          }
        }
      }
      // How far a blast reaches, in world px.
      const getBlastPx = (cfg) => cfg.blastPx || Math.max(85, cfg.blastRadius * 52);
      // Mirror Flash: only the heroes inside the blast go blind, each until its own next shot.
      function blindHeroesNear(hitX, hitY, team, cfg) {
        const reach = getBlastPx(cfg);
        let n = 0;
        for (const u of crewUnits) {
          if (!u.alive || u.owner !== team || Math.hypot(u.x - hitX, u.y - hitY) > reach) continue;
          u.blind = Math.max(u.blind || 0, cfg.lvl || 1);
          u.blindAt = nowSec;
          n++;
        }
        // ring that shows the reach of the flash
        if (n > 0) trails.push({ x: hitX, y: hitY, r: 14, maxR: reach, color: 'rgba(196,181,253,0.95)', life: 0.6, maxLife: 0.6, isRing: true });
        return n;
      }
      const blindHeroes = (team) => crewUnits.filter((u) => u.alive && u.owner === team && u.blind > 0);
      // The hero that will throw the player's next shot (same pick as fireProjectile).
      const playerShooter = () => crewUnits.find((c) => c.alive && c.owner === 'player' && c.ammo === selectedAmmo && !c.frozen)
        || crewUnits.find((c) => c.alive && c.owner === 'player' && c.ammo === selectedAmmo)
        || crewUnits.find((c) => c.alive && c.owner === 'player');
      // Powers that go off where the shot lands. Returns extra crew kills.
      function onHeroImpact(cfg, hitX, hitY, targetOwner, castleHit, baseDmg) {
        const shooter = targetOwner === 'enemy' ? 'player' : 'enemy';
        let killed = 0;
        if (cfg.id === 'crome_prophet' && castleHit) {
          if (blindHeroesNear(hitX, hitY, targetOwner, cfg) > 0) {
            powerText(targetOwner, 'MIRROR FLASH!', '#f8fafc');
            impactFlash = Math.max(impactFlash, 0.45);
          }
        } else if (cfg.id === 'water_keeper') {
          // heal own crew
          let healed = 0;
          for (const u of crewUnits) {
            if (!u.alive || u.owner !== shooter) continue;
            const add = Math.min(u.maxHp - u.hp, Math.round(u.maxHp * (0.22 + 0.04 * perkUp(cfg.lvl))));
            if (add <= 0) continue;
            u.hp += add;
            healed += add;
            floatText({ x: u.x, y: u.y - 58, text: '+' + add, color: '#4ade80', life: 1.1, maxLife: 1.1, scale: 0.72 });
            trails.push({ x: u.x, y: u.y - 20, r: 6, maxR: 34, color: 'rgba(56,189,248,0.85)', life: 0.5, maxLife: 0.5, isRing: true });
          }
          powerText(shooter, healed > 0 ? 'HEALING SPRAY' : 'CREW AT FULL HP', '#7dd3fc');
          
        } else if (cfg.id === 'wardrum_bruiser' && castleHit) {
          // shockwave rattles every enemy hero, and the drummer's crew fires harder next turn
          screenShake = Math.max(screenShake, 14);
          trails.push({ x: hitX, y: hitY, r: 20, maxR: 260, color: 'rgba(251,146,60,0.9)', life: 0.55, maxLife: 0.55, isRing: true });
          const quake = Math.max(4, Math.round(baseDmg * (0.12 + 0.03 * perkUp(cfg.lvl))));
          for (const u of crewUnits) {
            if (!u.alive || u.owner !== targetOwner) continue;
            u.hp -= quake;
            u.hurtAt = nowSec;
            floatText({ x: u.x, y: u.y - 58, text: '-' + quake, color: '#fb923c', life: 0.95, maxLife: 0.95, scale: 0.68 });
            if (u.hp <= 0) {
              u.hp = 0;
              u.alive = false;
              u.diedAt = nowSec;
              killed++;
              spawnDebris(u.x, u.y, '#f97316', 12, 0, -1);
            }
          }
          heroFx[shooter].boosted = cfg.lvl || 1;
          powerText(shooter, 'THUNDER BEAT!', '#fb923c');
        } else if (cfg.id === 'frost_golem') {
          // Deep freeze: the heroes in the blast are frozen solid for their side's next turn.
          // A side always keeps one hero free to throw, so it never loses a whole turn and can
          // never be frozen turn after turn.
          // Only heroes out in the open freeze: one still inside its box / room is sheltered by
          // the wall (once this or an earlier shot has broken that wall, it is out and freezes).
          const R = getBlastPx(cfg) * 1.15;
          const inOpen = (u) => {
            if (isTeamWarRig(u.owner)) return !getRigSeatLocal(u.owner, u.col, u.row).inBox;
            const wall = blockAt(u.owner, u.col, u.row);
            return !wall || !wall.alive;
          };
          const mine = crewUnits.filter((u) => u.alive && u.owner === targetOwner);
          const free = mine.filter((u) => !u.frozen);
          const near = free.filter((u) => Math.hypot(u.x - hitX, u.y - hitY) <= R);
          const sheltered = near.filter((u) => !inOpen(u));
          const inArea = near
            .filter((u) => inOpen(u))
            .sort((a, b) => Math.hypot(a.x - hitX, a.y - hitY) - Math.hypot(b.x - hitX, b.y - hitY));
          const canFreeze = Math.max(0, free.length - 1);
          const hit = inArea.slice(0, canFreeze);
          for (const u of hit) {
            u.frozen = true;
            u.frozenAt = nowSec;
            floatText({ x: u.x, y: u.y - 62, text: 'FROZEN', color: '#7dd3fc', life: 1.2, maxLife: 1.2, scale: 0.75 });
            for (let i = 0; i < 6; i++) sparks.push({ x: u.x, y: u.y - 10, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 160, life: 0.45, maxLife: 0.45, color: i % 2 ? '#e0f2fe' : '#7dd3fc' });
          }
          trails.push({ x: hitX, y: hitY, r: 12, maxR: R, color: 'rgba(186,230,253,0.9)', life: 0.5, maxLife: 0.5, isRing: true });
          if (hit.length > 0) powerText(targetOwner, 'DEEP FREEZE x' + hit.length, '#7dd3fc');
          else if (inArea.length > 0) powerText(targetOwner, 'LAST HERO RESISTS', '#bae6fd');
          else if (sheltered.length > 0) powerText(targetOwner, 'SHELTERED FROM THE FREEZE', '#bae6fd');
        } else if (cfg.id === 'magnet_scavenger' && castleHit) {
          // the magnet charges the whole castle: a current runs through it and shocks every hero inside
          powerText(targetOwner, 'SHOCK CURRENT!', '#93c5fd');
          for (let i = 0; i < 10; i++) {
            sparks.push({ x: hitX, y: hitY, vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 380, life: 0.4, maxLife: 0.4, color: i % 2 ? '#e0f2fe' : '#60a5fa' });
          }
          trails.push({ x: hitX, y: hitY, r: 10, maxR: 70, color: 'rgba(147,197,253,0.95)', life: 0.4, maxLife: 0.4, isRing: true });
          const shock = Math.max(4, Math.round(baseDmg * (0.15 + 0.03 * perkUp(cfg.lvl))));
          let n = 0;
          for (const u of crewUnits) {
            if (!u.alive || u.owner !== targetOwner) continue;
            const delay = 0.06 * n++;
            zaps.push({ x0: hitX, y0: hitY, x1: u.x, y1: u.y - 10, t: -delay, life: 0.5 });
            u.hp -= shock;
            u.hurtAt = nowSec;
            u.shockAt = nowSec + delay;
            floatText({ x: u.x, y: u.y - 58, text: '-' + shock, color: '#93c5fd', life: 1.0, maxLife: 1.0, scale: 0.7 });
            if (u.hp <= 0) {
              u.hp = 0;
              u.alive = false;
              u.diedAt = nowSec;
              killed++;
              spawnDebris(u.x, u.y, '#60a5fa', 10, 0, -1);
            }
          }
          screenShake = Math.max(screenShake, 6);
          sfxLater('crew_down', 0.05);
        }
        return killed;
      }
      // How far a blinded shot can stray (radians); same numbers as applyShotFx.
      const blindSpread = (lvl) => 0.26 * (1 + 0.15 * perkUp(lvl));
      // Stars circle the head of every blind hero.
      function drawBlindStars(team) {
        for (const u of blindHeroes(team)) {
          const hx = u.x;
          const hy = u.y - (isTeamWarRig(team) ? 48 : 40);
          ctx.save();
          ctx.lineWidth = 2;
          ctx.strokeStyle = 'rgba(233, 213, 255, 0.75)';
          ctx.beginPath();
          ctx.ellipse(hx, hy, 21, 7, 0, 0, Math.PI * 2);
          ctx.stroke();
          for (let i = 0; i < 3; i++) {
            const a = nowSec * 4.2 + (i * Math.PI * 2) / 3;
            const r = 6.5 + Math.sin(a) * 1.5; // nearer stars are bigger
            const sx = hx + Math.cos(a) * 21;
            const sy = hy + Math.sin(a) * 7;
            ctx.beginPath();
            for (let k = 0; k < 10; k++) {
              const rr = k % 2 ? r * 0.45 : r;
              const b = -Math.PI / 2 + (k * Math.PI) / 5;
              if (k === 0) ctx.moveTo(sx + Math.cos(b) * rr, sy + Math.sin(b) * rr);
              else ctx.lineTo(sx + Math.cos(b) * rr, sy + Math.sin(b) * rr);
            }
            ctx.closePath();
            ctx.fillStyle = '#fde047';
            ctx.fill();
            ctx.lineWidth = 1.4;
            ctx.strokeStyle = '#7c3aed';
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      // Where your sign may hang (shares of the screen): under the top bar where no hero is, else
      // low over the wheels.
      const BLIND_SIGN_SPOTS = [[0.5, 0], [0.7, 0], [0.3, 0], [0.78, 0], [0.22, 0], [0.5, 0.74]];
      let blindSignAt = BLIND_SIGN_SPOTS[0];
      // The sign keeps one size on the screen at any zoom. Yours hangs under the top bar, in the
      // middle or beside it when a hero is there; the enemy's hangs over the enemy.
      function drawBlindSign(team, world) {
        const blind = blindHeroes(team);
        if (!blind.length) return;
        const age = nowSec - Math.max(...blind.map((u) => u.blindAt || 0));
        // It waits until the MIRROR FLASH text has floated away, then pops in.
        const inK = Math.min(1, Math.max(0, (age - 0.8) / 0.25));
        if (inK <= 0) return;
        const p = teamTopPos(team);
        const m = world || ctx.getTransform();
        const cssK = canvas.width / window.innerWidth;
        const w = 214;
        const h = 46;
        const minY = window.innerHeight * newsTop() + h / 2; // (clear of the turn clock)
        let x = window.innerWidth / 2;
        let y = minY;
        if (team === 'player') {
          const spotY = (at) => Math.max(minY, at[1] * window.innerHeight);
          const free = (at) => !crewUnits.some((u) => {
            if (!u.alive || u.owner !== 'player') return false;
            const hx = (m.a * u.x + m.c * u.y + m.e) / cssK;
            const top = (m.b * u.x + m.d * (u.y - 62) + m.f) / cssK;
            const foot = (m.b * u.x + m.d * (u.y + 24) + m.f) / cssK;
            return Math.abs(hx - at[0] * window.innerWidth) < w / 2 + 34 && top < spotY(at) + h / 2 && foot > spotY(at) - h / 2;
          });
          // Stay put while the spot is free, so the sign does not jump about.
          if (!free(blindSignAt)) blindSignAt = BLIND_SIGN_SPOTS.find(free) || BLIND_SIGN_SPOTS[5];
          x = blindSignAt[0] * window.innerWidth;
          y = spotY(blindSignAt);
          if (blindSignAt[1] === 0) { signAt = nowSec; signFoot = y + h / 2; }
        }
        if (team === 'enemy') {
          x = (m.a * p.x + m.c * p.y + m.e) / cssK;
          if (x < 0 || x > window.innerWidth) return; // the camera is on your side
          x = Math.max(w / 2 + 8, Math.min(window.innerWidth - w / 2 - 8, x));
          y = Math.max(minY, (m.b * p.x + m.d * p.y + m.f) / cssK - 14);
        }
        const count = blind.length === 1 ? '1 HERO BLIND' : blind.length + ' HEROES BLIND';
        let title = team === 'player' ? count : 'ENEMY: ' + blind.length + ' BLIND';
        let note = 'THEIR SHOTS GO OFF AIM';
        if (team === 'player') {
          const allBlind = !crewUnits.some((u) => u.alive && u.owner === 'player' && !(u.blind > 0));
          const mine = playerShooter();
          if (mine && mine.blind > 0) title = 'THIS HERO IS BLIND';
          note = allBlind ? 'THE SHOT GOES OFF AIM' : 'PICK A HERO WITHOUT STARS';
          if (!(mine && mine.blind > 0)) note = 'STARS = SHOT GOES OFF AIM';
        }
        const k = cssK * inK * (1 + Math.sin(nowSec * 5) * 0.04);
        ctx.save();
        ctx.setTransform(k, 0, 0, k, x * cssK, y * cssK);
        roundRectPath(ctx, -w / 2, -h / 2, w, h, 12);
        ctx.fillStyle = '#7c3aed';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#fde047';
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.font = '17px ' + FONT;
        ctx.fillText(title, 0, 1);
        ctx.fillStyle = '#fef08a';
        ctx.font = '11px ' + FONT;
        ctx.fillText(note, 0, 16);
        ctx.restore();
      }
      // Badges over a team while a power is waiting to go off.
      function drawHeroFxBadges() {
        for (const team of ['player', 'enemy']) {
          const f = heroFx[team];
          const tags = [];
          if (f.cloaked) tags.push(['CLOAKED', '#fde68a']);
          if (f.boosted) tags.push(['BOOST', '#fb923c']);
          if (!winner) drawBlindStars(team);
          if (!tags.length) continue;
          const p = teamTopPos(team);
          if (f.cloaked) {
            // drifting sand haze over the cloaked team
            ctx.save();
            const t = nowSec;
            for (let i = 0; i < 6; i++) {
              ctx.globalAlpha = 0.18;
              ctx.fillStyle = '#d6a35c';
              ctx.beginPath();
              ctx.ellipse(p.x + Math.sin(t * 0.8 + i * 1.7) * 70, p.y + 60 + i * 18, 70, 26, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
          tags.forEach(([text, color], i) => {
            ctx.save();
            ctx.translate(p.x, p.y - 8 - i * 26 + Math.sin(nowSec * 3 + i) * 2);
            ctx.font = '20px ' + FONT;
            ctx.textAlign = 'center';
            ctx.fillStyle = color;
            ctx.fillText(text, 0, 0);
            ctx.restore();
          });
        }
      }

      // Repeatable 0..1 noise, so a broken wall keeps its shape from frame to frame.
      const wreckNoise = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
      // Per-castle pictures: front = walls as they look undamaged by holes, cut = front with its
      // holes and torn edges, wall = the black back wall.
      const castleLayers = { player: null, enemy: null };
      function getCastleLayers(team) {
        if (!castleLayers[team]) {
          const mk = () => hiCanvas(playerComp.width, playerComp.height);
          castleLayers[team] = { front: mk(), cut: mk(), wall: mk(), hull: mk() };
        }
        return castleLayers[team];
      }
      // Copy one area of a same-size picture, optionally shifted.
      const blit = (g, src, x, y, w, h, dx = 0, dy = 0) => g.drawImage(src, x, y, w, h, x + dx, y + dy, w, h);
      let tornLayer = null;
      function getTornLayer() {
        if (!tornLayer) {
          tornLayer = hiCanvas(playerComp.width, playerComp.height);
        }
        return tornLayer;
      }
      // Broken edge of the front wall around its holes: a pale cut face, then a dark outline.
      function paintTornEdge(g, holeMask, rx0, ry0, rx1, ry1, darkOnly = false) {
        const c = getTornLayer();
        const t = c.getContext('2d');
        const x = Math.max(0, rx0 - 5), y = Math.max(0, ry0 - 5);
        const w = Math.min(c.width, rx1 + 5) - x, h = Math.min(c.height, ry1 + 5) - y;
        g.save();
        g.globalCompositeOperation = 'source-atop';
        t.save();
        t.beginPath();
        t.rect(x, y, w, h);
        t.clip();
        for (const [color, alpha, offs] of [
          ...(darkOnly ? [] : [['#e8c496', 0.35, [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, -3], [3, -3], [-3, 3]]]]),
          ['#180e0a', 0.8, [[2, 0], [-2, 0], [0, 2], [0, -2]]],
        ]) {
          t.globalCompositeOperation = 'source-over';
          t.clearRect(x, y, w, h);
          blit(t, holeMask, x, y, w, h);
          t.globalCompositeOperation = 'source-in';
          t.fillStyle = color;
          t.fillRect(x, y, w, h);
          g.globalAlpha = alpha;
          for (const [dx, dy] of offs) blit(g, c, x, y, w, h, dx, dy);
        }
        t.restore();
        g.restore();
      }
      // Shadow the standing front wall throws on the back wall (call before drawing that wall,
      // with destination-over active).
      function paintWallShadow(g, front, wall, x0, y0, x1, y1) {
        const c = getTornLayer();
        const t = c.getContext('2d');
        const w = x1 - x0, h = y1 - y0;
        t.save();
        t.beginPath();
        t.rect(x0, y0, w, h);
        t.clip();
        t.globalCompositeOperation = 'source-over';
        t.clearRect(x0, y0, w, h);
        const sx = Math.max(0, x0 - 12), sy = Math.max(0, y0 - 12);
        const sw = Math.min(c.width, x1 + 12) - sx, sh = Math.min(c.height, y1 + 12) - sy;
        for (const [dx, dy, a] of [[3, 4, 0.35], [5, 8, 0.3], [-3, 4, 0.3], [0, 12, 0.22]]) {
          t.globalAlpha = a;
          blit(t, front, sx, sy, sw, sh, dx, dy);
        }
        t.globalAlpha = 1;
        t.globalCompositeOperation = 'source-in';
        t.fillStyle = '#000000';
        t.fillRect(x0, y0, w, h);
        t.globalCompositeOperation = 'destination-in';
        blit(t, wall, x0, y0, w, h);
        t.restore();
        blit(g, c, x0, y0, w, h);
      }
      // Broken bricks and beams lying on the deck at the foot of each opened bottom room.
      function paintRubble(g, team, ox, hullY) {
        for (const b of blocks) {
          if (b.owner !== team || b.row !== 0 || b.alive || b.carving) continue;
          const C = getCastleCol(team, b.col, 0);
          const lo = ox + C.x0 + 2;
          const hi = ox + C.x1 - 2;
          const mid = (lo + hi) / 2 + (wreckNoise(b.col, 1) - 0.5) * 24;
          const face = { wood: ['#96521a', '#763e14'], ironwood: ['#96521a', '#4b4f57'], steel: ['#6c7079', '#4b4f57'], brick: ['#a8523a', '#7c3a28'], marble: ['#d8c096', '#ab9068'] }[b.material] || ['#8b8f98', '#6c7079'];
          const tones = [face[0], face[1], '#46444a', '#343238', '#605c62'];
          const bits = [];
          for (let i = 0; i < 20; i++) {
            const px = lo + wreckNoise(b.col + 3, i) * (hi - lo);
            const k = Math.max(0, 1 - Math.abs(px - mid) / ((hi - lo) * 0.5));
            bits.push({ px, py: hullY + 1 - wreckNoise(b.col + 7, i) * 13 * k, r: 2.6 + wreckNoise(b.col + 11, i) * 2 + 2.6 * k, i });
          }
          bits.sort((p, q) => p.py - q.py);
          g.lineWidth = 1;
          g.strokeStyle = '#140c09';
          for (const bit of bits) {
            g.fillStyle = tones[Math.floor(wreckNoise(b.col + 13, bit.i) * tones.length)];
            const a = wreckNoise(b.col + 17, bit.i) * 6;
            g.beginPath();
            for (let k = 0; k < 5; k++) {
              const rr = bit.r * (0.75 + wreckNoise(bit.i, k + b.col * 5) * 0.4);
              const x = bit.px + Math.cos(a + k * 1.257) * rr, y = bit.py + Math.sin(a + k * 1.257) * rr * 0.75;
              if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
            }
            g.closePath();
            g.fill();
            g.stroke();
          }
        }
      }

      // Distance used for wall damage. A castle's blocks are small and close together: the distance
      // counts for more there, so a blast reaches about as many walls as it always did.
      const CASTLE_BLAST_K = 1.45;
      function blockHitDist(b, hitX, hitY) {
        const d = Math.hypot(b.x - hitX, b.y - hitY);
        return isTeamWarRig(b.owner) ? d : d * CASTLE_BLAST_K;
      }
      // How far outside a block's own wall a point is (0 = on it).
      const offWall = (b, x, y) => Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), Math.max(0, Math.abs(y - b.y) - b.h / 2));

      // Kraken Corsair's Tidal Surge: after its mine bursts, a wave runs out along the floor both
      // ways and crashes into the next box on each side (45% of the hit).
      const SURGE_SECS = 0.3;
      function startTidalSurge(team, hitX, hitY, cfg) {
        const step = (blocks.find((b) => b.owner === team) || { w: 70 }).w * 1.05;
        const surgeCfg = { ...cfg, id: 'kraken_surge', damage: Math.max(1, Math.round((cfg.damage || 0) * 0.45)), fullDamage: undefined, blastPx: Math.max(48, getBlastPx(cfg) * 0.5), throwType: 'lob' };
        for (const dir of [-1, 1]) {
          tidalSurges.push({ x0: hitX, x1: hitX + dir * step, y: hitY, dir, t: KRAKEN_DELAY - SURGE_SECS - 0.02, owner: team, cfg: surgeCfg, base: team === 'enemy' ? enemyX : playerX });
        }
        powerText(team, 'TIDAL SURGE!', '#2dd4bf');
      }
      // Kraken Corsair: the mine bursts into water first (spray, waves, the whole castle / tank
      // rocking like a boat in a swell); only then does it break what it hit.
      const KRAKEN_DELAY = 0.34;
      function krakenHit(x, y, team, cfg, vx, vy, onCastle) {
        const dmgScale = Math.max(0.65, Math.min(1.65, (cfg.damage || 60) / 60));
        trails.push({ x, y, r: 26 * dmgScale, color: '#ccfbf1', life: 0.16, maxLife: 0.16, isFlash: true });
        trails.push({ x, y, r: 14, maxR: 120 * dmgScale, color: 'rgba(240,253,250,0.95)', life: 0.5, maxLife: 0.5, isRing: true });
        fxBlast('water', x, y, dmgScale * 1.3, Math.sign(vx) || 1, 0, false);
        for (let d = 0; d < 8; d++) trails.push({ x: x + (Math.random() - 0.5) * 60, y: y + (Math.random() - 0.5) * 30, vx: (Math.random() - 0.5) * 80, vy: -30 - Math.random() * 40, r: 12, maxR: 40 + Math.random() * 14, life: 1, maxLife: 1, isDust: true, color: 'rgba(204,251,241,0.7)' });
        sfx('hit_water');
        screenShake = Math.min(16, Math.max(screenShake, 6 + dmgScale * 4));
        shakeTime = 0;
        const base = team === 'enemy' ? enemyX : playerX;
        if (onCastle) {
          swayTeam(team, 0.11 * Math.min(1.3, dmgScale));
          startTidalSurge(team, x, y, cfg);
          // ...and the swell pushes the whole castle / tank back a little
          shoveTeam(team, 36);
        }
        krakenHits.push({ x, y, owner: team, cfg, vx, vy, t: 0, base });
      }
      function updateKrakenHits(dt) {
        for (let i = krakenHits.length - 1; i >= 0; i--) {
          const q = krakenHits[i];
          q.t += dt;
          if (q.t < KRAKEN_DELAY) continue;
          krakenHits.splice(i, 1);
          // (it lands on the box it hit, wherever the push has carried the castle)
          applyExplosion(q.x + (q.owner === 'enemy' ? enemyX : playerX) - q.base, q.y, q.owner, q.cfg, q.vx, q.vy);
        }
      }
      // A push: the castle / tank slides back (away from the shooter) and settles, with dust.
      const SHOVE_SECS = 0.55;
      function shoveTeam(team, dist) {
        const dir = team === 'enemy' ? 1 : -1;
        const from = team === 'enemy' ? enemyX : playerX;
        const to = team === 'enemy'
          ? Math.min(isTeamWarRig('enemy') ? WORLD_W - getRigDims('enemy').rigW / 2 - 4 : ENEMY_CX + 110, from + dist)
          : Math.max(playerHomeX - (isTankBattle() ? PLAYER_BACK_LIMIT : CASTLE_BACK_LIMIT), from - dist);
        if (Math.abs(to - from) < 2) return;
        shoves.push({ team, from, to, dir, t: 0 });
      }
      function updateShoves(dt) {
        for (let i = shoves.length - 1; i >= 0; i--) {
          const q = shoves[i];
          q.t += dt;
          if (q.t < 0) continue;
          const k = Math.min(1, q.t / (q.secs || SHOVE_SECS));
          const x = q.from + (q.to - q.from) * (q.home ? k * k * (3 - 2 * k) : 1 - Math.pow(1 - k, 3));
          if (q.team === 'enemy') { enemyX = x; enemyTargetX = x; enemyWheelSpin += q.dir * dt * 6; }
          else { playerX = x; wheelSpin += q.dir * dt * 6; }
          syncCastlePositions();
          if (k < 0.8 && Math.random() < 0.6) spawnDustBurst(x, -q.dir, 2, 0.9);
          if (k >= 1) shoves.splice(i, 1);
        }
      }
      // The whole castle / tank sways back and forth and settles, like a boat hit by a wave.
      const sway = { player: { t: 9, amp: 0 }, enemy: { t: 9, amp: 0 } };
      function swayTeam(team, amp) { sway[team] = { t: 0, amp: Math.max(amp, sway[team].t < 1.5 ? sway[team].amp : 0) }; }
      const swayK = (team) => { const w = sway[team]; return w.t > 2.2 ? 0 : w.amp * Math.sin(w.t * 9) * Math.exp(-w.t * 1.9); };
      const surgeShift = (w) => (w.owner === 'enemy' ? enemyX : playerX) - w.base;
      function updateSurges(dt) {
        for (let i = tidalSurges.length - 1; i >= 0; i--) {
          const w = tidalSurges[i];
          w.t += dt;
          const sh = surgeShift(w);
          if (w.t < 0) continue;
          const k = Math.min(1, w.t / SURGE_SECS);
          const x = w.x0 + (w.x1 - w.x0) * k + sh;
          if (Math.random() < 0.7 && sparks.length < 120) sparks.push({ x, y: w.y + 8, vx: w.dir * (60 + Math.random() * 60), vy: -80 - Math.random() * 90, life: 0.4, maxLife: 0.4, color: Math.random() < 0.5 ? '#99f6e4' : '#f0fdfa' });
          if (k >= 1) {
            tidalSurges.splice(i, 1);
            applyExplosion(w.x1 + sh, w.y, w.owner, w.cfg, w.dir * 320, 0);
          }
        }
      }
      // a curling crest of sea water rolling out from the burst
      function drawSurges() {
        ctx.save();
        for (const w of tidalSurges) {
          if (w.t < 0) continue;
          const k = Math.min(1, w.t / SURGE_SECS);
          const x = w.x0 + (w.x1 - w.x0) * k + surgeShift(w);
          const h = 34 * (0.6 + 0.4 * Math.sin(k * Math.PI));
          ctx.save();
          ctx.translate(x, w.y + 18);
          ctx.scale(w.dir, 1);
          const g = ctx.createLinearGradient(0, -h, 0, 0);
          g.addColorStop(0, 'rgba(240,253,250,0.95)');
          g.addColorStop(0.4, 'rgba(45,212,191,0.9)');
          g.addColorStop(1, 'rgba(15,118,110,0.85)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(-34, 0);
          ctx.quadraticCurveTo(-18, -h * 0.5, 0, -h);
          ctx.quadraticCurveTo(14, -h * 1.05, 18, -h * 0.7);
          ctx.quadraticCurveTo(8, -h * 0.72, 6, -h * 0.45);
          ctx.quadraticCurveTo(10, -h * 0.15, 22, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-6, -h * 0.85);
          ctx.quadraticCurveTo(8, -h * 1.02, 16, -h * 0.72);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
      // --- A thrown object meets the wall ---
      // Points and blades dig in and hang there; heavy things thump and drop off. Everything else
      // (bombs, fire, magic) presses against the wall for a moment, then goes off.
      const DIG_IN = { archer: 1, wasteland_chief: 1, ice_pickaxer: 1, arctic_harpooner: 1, frost_brawler: 1, chain_hooker: 1, drill_miner: 1, crystal_miner: 1, sonic_striker: 1, iron_bastion: 1, scrap_cleaver: 1, crome_prophet: 1, harpy_warrior: 1, mantis_blade: 1, scorpion_queen: 1 };
      const THUMP = { iron_ball: 1, scrap_raider: 1, steam_juggernaut: 1, forge_hammer: 1, magnet_scavenger: 1, sea_queen: 1 };
      const isSolidShot = (cfg) => !!cfg && !cfg.cannon && !cfg.meteor && !!(DIG_IN[cfg.id] || THUMP[cfg.id]);
      const STRIKE_SOLID = 0.07, STRIKE_BURST = 0.24; // seconds against the wall before the hit counts
      let hitView = null; // the spot being hit: the camera is close to it for a moment
      // The spot to watch now: where a shot is just about to land, or has just landed.
      function hitSpot(dt) {
        if (hitView && (hitView.t -= dt) <= 0) hitView = null;
        if (hitView) return hitView;
        for (const p of projectiles) {
          if (p.rising || p.splashed || p.cfg.meteor || p.strike) continue;
          const foeX = p.targetOwner === 'player' ? playerX : enemyX, half = getHalfW(p.targetOwner);
          if (p.skyX !== undefined) { if (Math.abs(p.skyX - foeX) < half) return { x: p.skyX, y: getRestPose(foeX, p.targetOwner).y - getCastleDrawSize(p.targetOwner).drawH * 0.7, team: p.targetOwner }; continue; }
          const face = foeX - Math.sign(p.vx) * half, left = (face - p.x) * Math.sign(p.vx);
          if (left < Math.abs(p.vx) * 0.5 && left > -half * 2) return { x: left > 0 ? face : p.x, y: p.y + Math.max(0, Math.min(left / Math.max(60, Math.abs(p.vx)), 0.5)) * p.vy, team: p.targetOwner };
        }
        return null;
      }
      // Seen from far off, a thrown object is drawn a little bigger so it can be followed.
      const shotScale = () => Math.max(1, Math.min(1.4, 1.75 / camZoom));
      // Size of thrown objects (1 = the art's full size). Little ones thrown many at a time shrink less.
      const SHOT_SIZE = 0.7, SHOT_SIZE_SMALL = 0.85;
      const shotSize = (p) => (p.size || 1) * (p.cfg.cannon || p.cfg.id === 'sea_queen' || p.cfg.id === 'cactus_gunslinger' || p.size < 1 ? SHOT_SIZE_SMALL : SHOT_SIZE);
      let landedOn = null; // the piece the shot now landing touched
      let spentShots = []; // solid objects after their hit: stuck in the wall, then falling
      // How far along (ux, uy) from here the castle / tank picture begins (-50..90 px), or null.
      const probe = document.createElement('canvas');
      probe.width = 141; probe.height = 5;
      const probeCtx = probe.getContext('2d', { willReadFrequently: true });
      function wallAhead(team, x, y, ux, uy) {
        const comp = team === 'player' ? playerComp : enemyComp;
        const ox = team === 'player' ? playerX : enemyX, pose = getRestPose(ox, team);
        const rot = isTeamWarRig(team) ? pose.slope : 0, cos = Math.cos(rot), sin = Math.sin(rot);
        const dx = x - ox, dy = y - pose.y;
        // the strip of the picture that lies along the shot's way, laid flat
        probeCtx.setTransform(1, 0, 0, 1, 0, 0);
        probeCtx.clearRect(0, 0, 141, 5);
        probeCtx.translate(50, 2);
        probeCtx.rotate(rot - Math.atan2(uy, ux));
        probeCtx.translate(-(dx * cos + dy * sin + comp.width / 2), -(-dx * sin + dy * cos + comp.height - 6));
        probeCtx.drawImage(comp, 0, 0);
        try {
          const px = probeCtx.getImageData(0, 0, 141, 5).data;
          for (let i = 0; i < 141; i++) {
            let n = 0;
            for (let r = 0; r < 5; r++) if (px[(r * 141 + i) * 4 + 3] > 90) n++;
            // (not the back wall seen through an opening: the shot is past that)
            if (n >= 3 && !openAt(team, x + ux * (i - 50), y + uy * (i - 50))) return i - 50;
          }
        } catch (e) { return 0; }
        return null;
      }
      function startStrike(p, box, hero, ground) {
        const shielded = p.targetOwner === 'player' ? playerShieldActive : enemyShieldActive;
        // (these stay in view after landing by themselves)
        if (shielded || p.splashed || p.cfg.id === 'wardrum_bruiser' || HERO_STICKY[p.cfg.id] || (PIN_HERO[p.cfg.id] && (hero || practiceMode))) return false;
        const v = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / v, uy = p.vy / v;
        const dig = !!DIG_IN[p.cfg.id] && !p.cfg.cannon && !p.cfg.meteor;
        let x = p.x, y = p.y;
        if (box) {
          // On until it meets what is really drawn there: towers, domes and roofs are slimmer than
          // their hit area, and where the front is gone it goes in to the back wall.
          const from = wallAhead(p.targetOwner, p.x, p.y, ux, uy);
          const d = from === null ? 0 : from - (dig ? 4 : 9);
          x = p.x + ux * d;
          y = p.y + uy * d;
          if (p.skyX === undefined && (from === null || y > box.y + box.h * 0.5)) {
            // (it would slip down past the front of the wall: straight onto its face instead)
            const flat = wallAhead(p.targetOwner, p.x, p.y, ux < 0 ? -1 : 1, 0);
            x = p.x + (flat === null ? 0 : flat - (dig ? 4 : 9)) * (ux < 0 ? -1 : 1);
            y = Math.min(p.y, box.y + box.h * 0.5);
          }
          // (slid off onto a bare back wall: it stays by the wood it touched)
          if (box.bricks && !frontNear(box, x, y, 14)) { x = p.x; y = p.y; }
          box.hurtAt = nowSec;
          box.hurtDir = p.vx >= 0 ? 1 : -1;
          box.knockAt = nowSec;
          sfx(wallSound(box));
        } else if (!hero) y = Math.min(p.y, ground - (dig ? 3 : 9));
        if ((box || hero) && !p.cfg.meteor) hitView = { x, y, team: p.targetOwner, t: STRIKE_BURST + 0.5 };
        const rest = !!(box || hero); // (a spot on the castle: it rides the waves with it)
        const go = Math.max(0, Math.hypot(x - p.x, y - p.y) / Math.max(500, v)); // the last bit of its flight
        p.strike = { t: -go, go, x0: p.x, y0: p.y, hold: isSolidShot(p.cfg) ? STRIKE_SOLID : p.cfg.meteor ? 0.12 : STRIKE_BURST, x, y, rest, box, hero, ground };
        // the knock itself: chips, a puff of dust, a short jolt
        const at = rest && riding(p.targetOwner) ? rideTo(p.targetOwner, x, y) : { x, y };
        const B = box ? RIG_BURST[box.rigMat || box.material] || RIG_BURST.wood : null;
        spawnDebris(at.x + ux * 10, at.y + uy * 10, B ? B.bits[0] : '#a8a29e', 4, -ux, -uy);
        trails.push({ x: at.x + ux * 12, y: at.y + uy * 12, vx: -ux * 40, vy: -20, r: 7, maxR: 24, life: 0.45, maxLife: 0.45, isDust: true, color: B ? B.dust : dustColor() });
        screenShake = Math.max(screenShake, 4);
        return true;
      }
      // After the hit: a solid object is not gone, it hangs in the wall or drops off it.
      function leaveSpent(p, box) {
        const at = p.struckAt;
        if (!at || !isSolidShot(p.cfg)) return;
        if (spentShots.length > 14) spentShots.shift();
        const dig = !!DIG_IN[p.cfg.id];
        const cx = p.targetOwner === 'player' ? playerX : enemyX;
        const q = { p: { ...p, strike: null }, team: p.targetOwner, base: cx, x: at.x, y: at.y, rest: at.rest, box, t: 0, hang: dig ? (at.rest ? 0.75 : 1.1) : 0, dig, rot: 0, vr: 0, vx: 0, vy: 0, free: false, life: 1.5 };
        spentShots.push(q);
        if (!dig) freeSpent(q);
      }
      // Where a spot on a castle / tank is seen right now: on its wave, and pushed back by the hit.
      function wallSpot(team, x, y) {
        const at = riding(team) ? rideTo(team, x, y) : { x, y };
        const cx = team === 'player' ? playerX : enemyX, cy = getRestPose(cx, team).y;
        const rock = team === 'player' ? playerRock : enemyRock, c = Math.cos(rock), n = Math.sin(rock);
        const dx = at.x - cx, dy = at.y - cy;
        return { x: cx + (team === 'player' ? playerRecoilX : enemyRecoilX) + dx * c - dy * n, y: cy + dx * n + dy * c, rock };
      }
      function freeSpent(q) {
        const back = q.p.vx >= 0 ? -1 : 1;
        if (q.rest) {
          const x = q.x + (q.team === 'player' ? playerX : enemyX) - q.base;
          const at = wallSpot(q.team, x, q.y);
          q.x = at.x;
          q.y = at.y;
        }
        q.free = true;
        q.vx = back * (q.dig ? 25 + Math.random() * 25 : 90 + Math.random() * 60);
        q.vy = q.dig ? -30 : -170 - Math.random() * 60;
        q.vr = back * (q.dig ? 2.2 : 5);
      }
      function updateSpent(dt) {
        for (let i = spentShots.length - 1; i >= 0; i--) {
          const q = spentShots[i];
          q.t += dt;
          if (!q.free) {
            if (!q.rest) { if (q.t > q.hang) spentShots.splice(i, 1); } // (in the ground: it fades there)
            else if (q.t > q.hang || (q.box && !q.box.alive && q.t > 0.35)) freeSpent(q);
            continue;
          }
          q.life -= dt;
          if (q.life <= 0) { spentShots.splice(i, 1); continue; }
          q.vy += GRAVITY * dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          q.rot += q.vr * dt;
          if (isWater()) {
            if (q.y > getSurfaceY(q.x) + 6) { spawnSplash(q.x, 0.4); spentShots.splice(i, 1); }
          } else if (q.y > getGroundY(q.x) - 9) {
            q.y = getGroundY(q.x) - 9;
            if (q.vy > 120) sfxFall('drop');
            q.vy *= -0.3;
            q.vx *= 0.6;
            q.vr *= 0.5;
          }
        }
      }
      function drawSpent() {
        for (const q of spentShots) {
          let x = q.x, y = q.y, lean = 0;
          if (!q.free && q.rest) {
            x += (q.team === 'player' ? playerX : enemyX) - q.base;
            ({ x, y, rock: lean } = wallSpot(q.team, x, y));
          }
          ctx.save();
          ctx.globalAlpha = q.free ? Math.min(1, q.life * 2.5) : q.rest ? 1 : Math.min(1, (q.hang - q.t) * 3);
          ctx.translate(x, y);
          // (it quivers as it bites in)
          ctx.rotate(q.free ? q.rot : lean + Math.sin(q.t * 70) * 0.16 * Math.max(0, 1 - q.t / 0.4));
          const big = shotSize(q.p) * shotScale();
          ctx.scale(big, big);
          drawShotBody(q.p, true);
          ctx.restore();
        }
      }
      function drawShotBody(p, landed) {
        const shootImg = p.cfg.cannon ? null : madmaxShootImgs[p.cfg.id];
        if (p.cfg.cannon) {
          // hull cannon shell: comes out of the barrel small and grows, glowing hot, with a streak
          const grow = Math.min(1, 0.45 + p.age / 0.08 * 0.55);
          ctx.scale(grow, grow);
          const a = Math.atan2(p.vy, p.vx);
          ctx.lineCap = 'round';
          for (const [w, l, col] of [[22, 70, 'rgba(251,146,60,0.28)'], [10, 52, 'rgba(254,240,138,0.7)']]) {
            ctx.strokeStyle = col;
            ctx.lineWidth = w;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(-Math.cos(a) * l, -Math.sin(a) * l);
            ctx.stroke();
          }
          ctx.fillStyle = '#1f2937';
          ctx.strokeStyle = '#0b0f17';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(251,146,60,0.85)';
          ctx.beginPath(); ctx.arc(-Math.cos(a) * 4, -Math.sin(a) * 4, 8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath(); ctx.arc(-4, -5, 3.5, 0, Math.PI * 2); ctx.fill();
        } else if (shootImg && shootImg.complete && shootImg.naturalWidth > 0) {
          ctx.save();
          const fit = SHOOT_FIT[p.cfg.id];
          if (landed && fit && fit.spin && DIG_IN[p.cfg.id]) {
            // a tumbling blade bites in with its head
            ctx.rotate(Math.atan2(p.vy, p.vx));
            if (p.vx < 0) ctx.scale(1, -1);
            ctx.rotate(0.6);
          } else if (fit && fit.spin) ctx.rotate(p.age * 7 * (p.vx < 0 ? -1 : 1));
          else if (fit && fit.float) {
            ctx.rotate(Math.sin(p.age * 6) * 0.12);
            const wob = 1 + Math.sin(p.age * 11) * 0.05;
            ctx.scale(wob, 2 - wob);
          } else {
            ctx.rotate(Math.atan2(p.vy, p.vx));
            if (p.vx < 0 && fit) ctx.scale(1, -1); // keep the light on top when flying left
            if (fit && fit.rot) ctx.rotate(fit.rot);
          }
          const sw = fit ? fit.fly : 34;
          const sh = sw * (shootImg.naturalHeight / shootImg.naturalWidth);
          ctx.drawImage(shootImg, -sw * (fit ? fit.ax : 0.5), -sh / 2, sw, sh);
          ctx.restore();
        } else if (p.cfg.id === 'goblin_bomber') {
          // Spinning round lit bomb with burning fuse spark!
          ctx.rotate(p.age * 10);
          ctx.fillStyle = '#1e293b';
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
          // Fuse + spark
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(8, -10); ctx.lineTo(15, -17); ctx.stroke();
          ctx.fillStyle = '#f97316';
          ctx.beginPath(); ctx.arc(16, -18, 5, 0, Math.PI * 2); ctx.fill();
        } else if (p.cfg.id === 'archer') {
          // Sleek feathered arrow
          ctx.rotate(Math.atan2(p.vy, p.vx));
          ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 4.5;
          ctx.beginPath(); ctx.moveTo(-22, 0); ctx.lineTo(15, 0); ctx.stroke();
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath(); ctx.moveTo(11, -7); ctx.lineTo(23, 0); ctx.lineTo(11, 7); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.moveTo(-22, -5); ctx.lineTo(-14, 0); ctx.lineTo(-22, 5); ctx.closePath(); ctx.fill();
        } else if (p.cfg.id === 'frost_golem') {
          // Faceted crystal ice boulder with sharp icy ridges & frost glow
          ctx.rotate(p.age * 6);
          ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill(); ctx.restore();
          const pts = [];
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            const rad = k % 2 === 0 ? 19 : 14;
            pts.push({ x: Math.cos(a) * rad, y: Math.sin(a) * rad });
          }
          ctx.fillStyle = '#0284c7';
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
          ctx.beginPath();
          pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.shadowBlur = 0;

          // Inner bright ice facets
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.moveTo(0, 0); ctx.lineTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); ctx.lineTo(pts[2].x, pts[2].y);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#bae6fd';
          ctx.beginPath();
          ctx.moveTo(0, 0); ctx.lineTo(pts[4].x, pts[4].y); ctx.lineTo(pts[5].x, pts[5].y); ctx.lineTo(pts[6].x, pts[6].y);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(pts[0].x * 0.7, pts[0].y * 0.7);
          ctx.lineTo(0, 0);
          ctx.lineTo(pts[3].x * 0.7, pts[3].y * 0.7);
          ctx.moveTo(0, 0);
          ctx.lineTo(pts[5].x * 0.7, pts[5].y * 0.7);
          ctx.stroke();
        } else if (p.cfg.id === 'pyro_drake') {
          // Blazing comet fireball aligned to flight trajectory with flickering flame tail
          ctx.rotate(Math.atan2(p.vy, p.vx));
          const flick = Math.sin(p.age * 28) * 4;
          ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill(); ctx.restore();

          // Swept outer crimson/orange flame tail
          const tg = ctx.createLinearGradient(-42, 0, 16, 0);
          tg.addColorStop(0, 'rgba(220, 38, 38, 0)');
          tg.addColorStop(0.45, '#dc2626');
          tg.addColorStop(0.8, '#f97316');
          tg.addColorStop(1, '#fde047');
          ctx.fillStyle = tg;
          ctx.beginPath();
          ctx.moveTo(16, 0);
          ctx.bezierCurveTo(6, -18, -16, -15 + flick, -44, flick * 0.6);
          ctx.bezierCurveTo(-22, -4, -22, 4, -42, -flick * 0.6);
          ctx.bezierCurveTo(-16, 15 - flick, 6, 18, 16, 0);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;

          // Hot yellow-white fireball core
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.ellipse(2, 0, 12, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(5, 0, 5.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.cfg.id === 'wizard') {
          // Glowing purple arcane magic orb
          ctx.rotate(p.age * 8);
          ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = '#d946ef'; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill(); ctx.restore();
          ctx.fillStyle = '#a855f7';
          ctx.strokeStyle = '#fae8ff'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.shadowBlur = 0;
        } else {
          // Heavy Iron Cannonball
          ctx.fillStyle = '#64748b';
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath(); ctx.arc(-4, -4, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
      // What a shot does where it landed. Returns true when it flies on (it went through a wall).
      function landShot(p, hit, struckBox, struckHero, groundAtP) {
        const shielded = p.targetOwner === 'player' ? playerShieldActive : enemyShieldActive;
        // Sonic Striker straight into a hero (not after breaking through a wall): if the hit is
        // enough to finish it, it is pinned and carried off. (In its try it always is, to show it.)
        const pinDmg = Math.round((p.cfg.damage || 0) * getMoveBonusFor(p.targetOwner));
        const pinMode = PIN_HERO[p.cfg.id];
        // In the try, a shot that lands close to the opened-up hero catches it too: the try is
        // there to show the move, not to test pin-point aim.
        if (practiceMode && pinMode && hit && !struckHero && !shielded) {
          struckHero = (tryTarget && tryTarget.alive && tryTarget.owner === p.targetOwner && Math.hypot(tryTarget.x - p.x, tryTarget.y - p.y) < 130 ? [tryTarget] : crewUnits
            .filter((u) => u.alive && u.owner === p.targetOwner && Math.hypot(u.x - p.x, u.y - p.y) < 75))
            .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0] || null;
        }
        if (hit && struckHero && pinMode && (!p.cfg.through || practiceMode) && !shielded
          && (practiceMode || struckHero.hp <= pinDmg)) {
          hurtCrew(struckHero, Math.max(1, Math.ceil(struckHero.hp)), '#a5f3fc');
          sfxLater('crew_down', 0.1);
          floatText({ x: struckHero.x, y: struckHero.y - 80, text: pinMode === 'yank' ? 'HOOKED!' : 'PINNED!', color: pinMode === 'yank' ? '#fcd34d' : '#a5f3fc', life: 1.4, maxLife: 1.4, scale: 1 });
          trails.push({ x: struckHero.x, y: struckHero.y, r: 10, maxR: 60, color: 'rgba(165,243,252,0.95)', life: 0.4, maxLife: 0.4, isRing: true });
          struckHero.carried = true;
          struckBox = null; // the shot is spent on the hero: it does not go on through a wall
          pinnedShots.push({
            x0: struckHero.x, y0: struckHero.y, x: struckHero.x, y: struckHero.y,
            dir: (p.owner === 'player' ? 1 : -1), ang: Math.atan2(p.vy, p.vx), flip: p.vx < 0, t: 0,
            id: p.cfg.id, mode: pinMode, from: p.chainFrom, rot: 0, vy: 0,
            pullX: (() => {
              const own = blocks.filter((b) => b.alive && b.owner === struckHero.owner);
              const toward = p.owner === 'player' ? -1 : 1; // towards the thrower
              // clear of the whole tank / castle, its hull included
              const ox = struckHero.owner === 'player' ? playerX : enemyX;
              const half = getHalfW(struckHero.owner);
              const edge = toward < 0
                ? Math.min(ox - half, ...own.map((b) => b.x - b.w * 0.5))
                : Math.max(ox + half, ...own.map((b) => b.x + b.w * 0.5));
              return toward < 0 ? Math.min(struckHero.x - 60, edge - 45) : Math.max(struckHero.x + 60, edge + 45);
            })(),
            crew: 'crew_' + struckHero.ammo, heroFlip: struckHero.owner === 'enemy', size: heroDrawSize(struckHero.owner),
          });
          screenShake = Math.max(screenShake, 7);
        }
        if (hit && p.cfg.id === 'wardrum_bruiser' && !shielded) {
          const away = p.vx > 0 ? -1 : 1;
          droppingDrums.push({ y0: Math.min(groundAtP - 14, p.y), x: p.x + away * 6, y: Math.min(groundAtP - 14, p.y), vx: away * (40 + Math.random() * 20), vy: -130, rot: 0, vr: away * 7, t: 0, landT: 0, owner: p.targetOwner, cfg: p.cfg });
          trails.push({ x: p.x, y: p.y, r: 8, maxR: 40, color: 'rgba(254,215,170,0.85)', life: 0.3, maxLife: 0.3, isRing: true });
          spawnDebris(p.x, p.y, '#78350f', 4, away, -1);
          screenShake = Math.max(screenShake, 4);
          sfx(struckBox ? wallSound(struckBox) : 'drop');
        } else if (hit && HERO_STICKY[p.cfg.id] && !shielded) {
          const sx = p.x, sy = Math.min(groundAtP - 12, p.y);
          stickyBombs.push({ x: sx, y: sy, owner: p.targetOwner, cfg: p.cfg, vx: p.vx, vy: p.vy, t: 0, fuse: STICKY_FUSE + stickyBombs.length * STICKY_STEP, ang: Math.atan2(p.vy, p.vx), on: struckBox });
          spawnDebris(sx, sy, '#a5f3fc', 3, 0, -1);
          sfx(struckBox ? wallSound(struckBox) : 'drop');
        } else if (hit && p.cfg.id === 'kraken_corsair' && !shielded && !p.splashed) { // (a mine that sank does not burst)
          krakenHit(p.x, Math.min(groundAtP - 12, p.y), p.targetOwner, p.cfg, p.vx, p.vy, p.y < groundAtP - 10);
        } else if (hit && p.cfg.id === 'lava_forged' && !shielded) {
          const fx = p.x, fy = Math.min(groundAtP - 12, p.y);
          const lit = blocks
            .filter((b) => b.alive && b.owner === p.targetOwner && Math.hypot(b.x - fx, b.y - fy) < 150)
            .sort((a, b) => Math.hypot(a.x - fx, a.y - fy) - Math.hypot(b.x - fx, b.y - fy))
            .slice(0, 3);
          // the same fire damage as before (two walls' worth of burn), split across the lit boxes
          const fireTotal = Math.round((p.cfg.damage || 0) * getMoveBonusFor(p.targetOwner) * THROW_X.burn * THROW_X.burnTurns * 2);
          const share = lit.length ? Math.max(1, Math.round(fireTotal / lit.length)) : 0;
          for (const b of lit) b.burn = { total: share, t: 0, delay: 0.1, acc: 0, shown: 0, textAt: 0, dur: LAVA_FUSE - 0.12 };
          lavaFuses.push({ x: fx, y: fy, owner: p.targetOwner, cfg: p.cfg, vx: p.vx, vy: p.vy, t: 0, lit: lit.length });
          trails.push({ x: p.x, y: p.y, r: 8, maxR: 46, color: 'rgba(251,146,60,0.9)', life: 0.35, maxLife: 0.35, isRing: true });
        } else if (hit) {
          landedOn = struckBox;
          noFire = isSolidShot(p.cfg);
          applyExplosion(p.x, Math.min(groundAtP - 12, p.y), p.targetOwner, p.cfg, p.vx, p.vy);
          landedOn = null;
          noFire = false;
        }
        postImpactTimer = 0;
        if (hit && !(struckBox && p.pierce > 0) && !(struckHero && struckHero.carried)) leaveSpent(p, struckBox);
        p.struckAt = null;
        // Piercing shot: through the wall it goes, weaker, to the hero or wall behind.
        if (struckBox && p.pierce > 0 && !shielded) {
          p.pierce--;
          p.from = { x: p.x, y: p.y };
          p.cfg = { ...p.cfg, damage: Math.round(p.cfg.damage * THROW_X.through), through: true, skip: new Set([struckBox]) };
          p.vx *= 0.8;
          p.vy *= 0.5;
          return true;
        }
        return false;
      }

      function applyExplosion(hitX, hitY, targetOwner, cfg, velX = 0, velY = 0) {
        blastKind = fxKind(cfg);
        const vLen = Math.hypot(velX, velY) || 1;
        const dirX = velX / vLen;
        const dirY = velY / vLen;
        if (targetOwner === 'player' && playerShieldActive) {
          playerShieldActive = false;
          floatText({ x: hitX, y: hitY - 30, text: 'SHIELDED!', color: '#38bdf8', life: 1.1, maxLife: 1.1 });
          trails.push({ x: hitX, y: hitY, r: 12, maxR: 80, color: 'rgba(56,189,248,0.95)', life: 0.4, maxLife: 0.4, isRing: true });
          // A shield eats the impact, so it gets its own clank instead.
          sfx('shield');
          syncStateToRN();
          return;
        }
        if (targetOwner === 'enemy' && enemyShieldActive) {
          enemyShieldActive = false;
          floatText({ x: hitX, y: hitY - 30, text: 'SHIELDED!', color: '#38bdf8', life: 1.1, maxLife: 1.1 });
          trails.push({ x: hitX, y: hitY, r: 12, maxR: 80, color: 'rgba(56,189,248,0.95)', life: 0.4, maxLife: 0.4, isRing: true });
          sfx('shield');
          syncStateToRN();
          return;
        }

        const blastPx = getBlastPx(cfg);
        const shooterOwner = targetOwner === 'enemy' ? 'player' : 'enemy';
        const shooterUnit = crewUnits.find((c) => c.alive && c.owner === shooterOwner && c.ammo === cfg.id)
          || crewUnits.find((c) => c.owner === shooterOwner && c.ammo === cfg.id);
        // (cfg.damage already holds the shooter's level damage, plus any Thunder Boost)
        const baseDmg = cfg.damage || (shooterUnit && shooterUnit.damage) || 0;
        const dmgMult = targetOwner === 'enemy' ? getMoveBonus() : 1.0;
        let totalDmg = 0;
        let crewTotal = 0; // (the part of it that heroes took)
        let destroyedNow = 0;
        let castleHit = false;
        let lastBroken = null;
        let crewKilledNow = 0;
        let crewHurtNow = false;
        let castleFell = false;
        // War rig: the armoured tank base takes no damage; only the deck boxes (and crew) do.
        const hitRigBase = isTeamWarRig(targetOwner) && hitY > getRigDeckWorldY(targetOwner, hitX) + 4;

        const kind = cfg.throwType || 'lob';
        const acidDue = []; // Venomfin: [box or hero, damage] the acid eats in after it lands
        // The wall the shot actually touched always takes damage.
        let struck = null;
        let struckD = Infinity;
        let struckRank = Infinity;
        for (const b of blocks) {
          if (!b.alive || b.owner !== targetOwner) continue;
          if (Math.abs(hitX - b.x) >= b.w * 0.52 + 12 || Math.abs(hitY - b.y) >= b.h * 0.52 + 12) continue;
          if (!frontNear(b, hitX, hitY, 28)) continue; // (in its opening, nothing of it was touched)
          const d = blockHitDist(b, hitX, hitY);
          // (blocks differ in size: the one the point is on wins over a nearer centre)
          const rank = isTeamWarRig(targetOwner) ? d : d + offWall(b, hitX, hitY) * 20;
          if (rank < struckRank) { struckRank = rank; struckD = d; struck = b; }
        }
        // (a wing's end or a tower's roof lies outside its box: the shot says what it hit)
        if (!struck && landedOn && landedOn.alive && landedOn.owner === targetOwner) { struck = landedOn; struckD = blockHitDist(struck, hitX, hitY); }
        // Lurefin Siren: no blast. The thrown lure bursts open and a school of anglerfish leaps
        // out: each one flies to its own spot anywhere on the castle (boxes, or heroes out in the
        // open) and latches on there to chew. A hero hit head-on gets the first fish straight away.
        const fishOnly = cfg.id === 'lurefin_siren';
        if (fishOnly) {
          const openHero = (u) => {
            if (!u.alive || u.owner !== targetOwner) return false;
            const cw = blocks.find((b) => b.owner === targetOwner && b.col === u.col && b.row === u.row);
            return !cw || !cw.alive || cw.hiddenByHole || u.exposedByHole;
          };
          const total = baseDmg * dmgMult * FISH_TOTAL;
          const each = total / FISH_SCHOOL;
          const heroEach = Math.round(each * FISH_HERO_K * perkMult(cfg, 'crew'));
          const boxEach = Math.round(each);
          const direct = crewUnits.find((u) => u.alive && u.owner === targetOwner && u.directAt != null && nowSec - u.directAt < 0.3) || null;
          // every spot it could land on (each box, each hero out in the open), shuffled; a hero in
          // the open is put in twice so it is picked a little more often. Each fish takes a
          // different spot while there are enough of them.
          // (a throw that misses the castle lets its fish loose on the ground: they get nowhere)
          const reached = !!direct || !!struck || blocks.some((b) => b.alive && b.owner === targetOwner && blockHitDist(b, hitX, hitY) < blastPx + 40);
          const pool = [];
          if (reached) for (const b of blocks) if (b.alive && b.owner === targetOwner) pool.push(b);
          if (reached) for (const u of crewUnits) if (u !== direct && openHero(u)) pool.push(u, u);
          for (let k = pool.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [pool[k], pool[r]] = [pool[r], pool[k]]; }
          const spots = [...new Set(pool)];
          let n = 0;
          if (direct) { latchFish(direct, heroEach, dirX, 0, 0); n++; }
          for (let k = 0; spots.length && n < FISH_SCHOOL; k++) {
            const o = spots[k % spots.length];
            let ox = o.ammo ? 0 : (Math.random() - 0.5) * o.w * 0.6;
            let oy = o.ammo ? 0 : (Math.random() - 0.5) * o.h * 0.55;
            if (!o.ammo && !frontNear(o, o.x + ox, o.y + oy, 4)) { const at = woodSpot(o); ox = at.x - o.x; oy = at.y - o.y; } // (it bites wood, not an opening)
            fishLeaps.push({ x0: hitX, y0: hitY, o, ox, oy, t: -n * 0.07, dur: 0.42 + Math.random() * 0.22,
              dmg: o.ammo ? heroEach : boxEach, dir: Math.random() < 0.5 ? 1 : -1, spin: (Math.random() - 0.5) * 9 });
            n++;
          }
          if (n > 0) castleHit = true;
        }
        // Heavy smash: the shock runs down the floors under the hit, or sideways on the lowest one.
        const quake = new Map();
        if (kind === 'smash' && struck && !hitRigBase) {
          const mates = blocks.filter((b) => b.alive && b.owner === targetOwner && b.material !== 'roof' && b !== struck);
          const below = mates.filter((b) => b.col === struck.col && b.row < struck.row).sort((a, b) => b.row - a.row);
          below.slice(0, THROW_X.quake.length).forEach((b, i) => quake.set(b, THROW_X.quake[i]));
          if (!below.length) mates.filter((b) => b.row === struck.row && Math.abs(b.col - struck.col) === 1).forEach((b) => quake.set(b, THROW_X.quakeSide));
          for (const b of quake.keys()) trails.push({ x: b.x, y: b.y, r: 10, maxR: 58, color: 'rgba(253,186,116,0.95)', life: 0.5, maxLife: 0.5, isRing: true });
          if (quake.size) screenShake = Math.max(screenShake, 13);
        }
        // A hit never takes a whole wall (see wallDmg), so only a wall that was broken
        // into before can come down (a big blast: one more beside it). Walls around it are damaged
        // but hold; a shot into an opening that is already there breaks nothing.
        let breaksLeft = struck ? Math.min(blastPx >= 140 ? 2 : 1, breaksMax(targetOwner) - throwBreaks) : 0;
        const hitOrder = blocks
          .filter((b) => b.alive && b.owner === targetOwner)
          .map((b) => [b, b === struck ? -1 : blockHitDist(b, hitX, hitY)])
          .sort((a, c) => a[1] - c[1])
          .map((q) => q[0]);
        for (const b of hitOrder) {
          if (hitRigBase || fishOnly) break;
          if (!b.alive || b.owner !== targetOwner || (cfg.skip && cfg.skip.has(b))) continue;
          const dist = b === struck ? Math.min(struckD, blastPx * 0.8) : blockHitDist(b, hitX, hitY);
          const shock = quake.get(b) || 0;
          if (dist <= blastPx || shock > 0) {
            castleHit = true;
            // Magnet Pull rips armour: extra damage to steel / green boxes and stone walls
            const soft = b.material === 'wood' || b.material === 'ironwood' || b.material === 'roof';
            const magnet = cfg.id === 'magnet_scavenger' ? (soft ? 1.15 : 1.6 + 0.1 * perkUp(cfg.lvl)) : 1;
            // level perks: some heroes hit wood harder, some steel / stone
            const matPerk = soft ? perkMult(cfg, 'wood') : perkMult(cfg, 'armor');
            // the wall it struck takes the blow; the walls around it only catch the edge of the blast
            const near = dist <= blastPx ? (b === struck ? 1 - 0.4 * (dist / blastPx) : 0.5 - 0.25 * (dist / blastPx)) : 0;
            const dmg = Math.round(baseDmg * dmgMult * magnet * matPerk * (near + shock));
            // Venomfin's acid does not smash: the hit's damage is eaten in by the acid afterwards.
            if (cfg.id === 'venomfin_reaver') { acidDue.push([b, dmg]); b.hurtAt = nowSec; continue; }
            const took = wallDmg(b, dmg);
            b.hp -= took;
            // (its hole opens at the hit; the struck wall's further in, over its room)
            const inK = b === struck ? 0.5 : 1;
            b.hitAt = [(hitX - b.x) * inK, (hitY - b.y) * inK];
            b.hurtAt = nowSec;
            if (cfg.id === 'magma_blaster') b.meltAt = nowSec;
            if (cfg.id === 'frost_golem') b.iceAt = nowSec;
            b.hurtDir = dirX >= 0 ? 1 : -1;
            totalDmg += took; // (the number shown is what the wall really lost)
            if (b.hp <= 0 && breaksLeft <= 0 && !(onItsLast(b) && throwBreaks < breaksMax(targetOwner))) holdOn(b);
            if (b.hp <= 0) {
              breaksLeft--;
              throwBreaks++;
              b.hp = 0;
              b.alive = false;
              blocksDestroyed++;
              destroyedNow++;
              lastBroken = b;
              destroyBlockVisual(b, dirX, dirY, hitX, hitY);
              // (what stood on it is not hurt, see looseBlocks)
            }
          }
        }

        if (destroyedNow > 0) castleFell = dropBareRoof(targetOwner, hitX, hitY);
        // How long the camera stays on this hit before the turn passes.
        resolveHold = Math.max(resolveHold, destroyedNow > 0 ? 2.1 : castleHit ? 1.5 : 0.9);

        // The hero nearest the impact is the one actually hit and takes the full blow; heroes
        // beside it only catch light splash (so they fall only if already nearly dead).
        // Same rule for both sides.
        const crewReach = (u) => {
          if (!u.alive || u.owner !== targetOwner) return -1;
          if (cfg.through) return 46;
          const cw = blocks.find((b) => b.owner === targetOwner && b.col === u.col && b.row === u.row);
          const rigT = isTeamWarRig(targetOwner);
          const sheltered = rigT && cw && cw.alive;
          if (!rigT && cw && cw.alive && !cw.hiddenByHole && !u.exposedByHole) return -1;
          return sheltered ? RIG_GEOM.boxW * getRigDims(targetOwner).k * 0.55 : blastPx * 0.95;
        };
        let primaryCrew = null;
        let primaryDist = Infinity;
        for (const u of crewUnits) {
          const reach = crewReach(u);
          if (reach < 0) continue;
          const dd = Math.hypot(u.x - hitX, u.y - hitY);
          if (dd <= reach && dd < primaryDist) { primaryDist = dd; primaryCrew = u; }
        }
        for (const u of crewUnits) {
          if (hitRigBase || fishOnly) break;
          if (!u.alive || u.owner !== targetOwner) continue;
          // Crew is protected only while its covering wall block is still alive and visually covering the hero!
          const coverWall = blocks.find((b) => b.owner === targetOwner && b.col === u.col && b.row === u.row);
          const rigTarget = isTeamWarRig(targetOwner);
          // War rig: a box shields its hero but does not stop all of it — a direct hit on the
          // box sends shrapnel inside (both sides alike). Castle crew keep the old rule.
          // A piercing shot that came through the wall is inside: no shelter from it.
          const shelteredInBox = !cfg.through && rigTarget && coverWall && coverWall.alive;
          if (!cfg.through && !rigTarget && coverWall && coverWall.alive && !coverWall.hiddenByHole && !u.exposedByHole) continue;

          const dist = Math.hypot(u.x - hitX, u.y - hitY);
          // Sheltered heroes are only hurt by a hit on their own box, not by the whole blast.
          const shelterR = shelteredInBox ? RIG_GEOM.boxW * getRigDims(targetOwner).k * 0.55 : 0;
          const openR = cfg.through ? 46 : blastPx * 0.95;
          if (dist <= (shelteredInBox ? shelterR : openR)) {
            castleHit = true;
            const fullDmg = baseDmg * dmgMult * perkMult(cfg, 'crew') * (shelteredInBox ? 0.25 : 0.72);
            const reachNow = shelteredInBox ? shelterR : openR;
            const splash = Math.max(0.06, 0.2 * (1 - dist / Math.max(1, reachNow)));
            const crewDmg = Math.max(1, Math.round(u === primaryCrew ? fullDmg : fullDmg * splash));
            if (cfg.id === 'venomfin_reaver') { acidDue.push([u, crewDmg]); continue; }
            u.hp -= crewDmg;
            totalDmg += crewDmg;
            crewTotal += crewDmg;
            crewHurtNow = true;
            u.hurtAt = nowSec;
            u.hurtDir = dirX >= 0 ? 1 : -1;
            // The hero's own number: gold when it is the enemy's, red when it is yours. The hero that
            // was really hit gets the big one, with the word for a heavy blow.
            floatText({
              x: u.x,
              y: u.y - 58,
              text: '-' + crewDmg,
              tag: u === primaryCrew ? hitWord(crewDmg) : '',
              color: targetOwner === 'enemy' ? '#ffd23f' : '#ff6b5e',
              life: 1.2,
              maxLife: 1.2,
              scale: u === primaryCrew ? 1.15 : 0.75,
            });
            spawnDebris(u.x, u.y - 20, '#a8a29e', 4, dirX, -0.6);
            if (u.hp <= 0) {
              u.hp = 0;
              u.alive = false;
              crewKilledNow++;
              u.diedAt = nowSec;
              screenShake = Math.max(screenShake, 9);
              spawnDebris(u.x, u.y, '#78716c', 6, dirX, dirY);
              spawnDebris(u.x, u.y, '#94a3b8', 8, dirX, dirY);
            }
          }
        }
        // War rig: a broken box keeps its steel frame (base plank + side rails), so its hero —
        // or its RIP stone — stays right there on the frame's floor, out in the open.

        // Heroes in the shaken rooms feel the smash too (the War-Drum's own shockwave already does this).
        for (const b of cfg.id === 'wardrum_bruiser' ? [] : quake.keys()) {
          for (const u of crewUnits) {
            if (u.alive && u.owner === targetOwner && u.col === b.col && u.row === b.row && hurtCrew(u, Math.max(1, Math.round(baseDmg * dmgMult * THROW_X.quakeCrew)), '#fb923c')) crewKilledNow++;
          }
        }
        if (cfg.id === 'venomfin_reaver' && castleHit) acidSplash(acidDue, baseDmg * dmgMult);
        if (kind === 'fire' && castleHit && cfg.id !== 'lava_forged') ignite(targetOwner, hitX, hitY, (cfg.fullDamage || baseDmg) * dmgMult, cfg.id === 'magma_blaster');

        crewKilledNow += onHeroImpact(cfg, hitX, hitY, targetOwner, castleHit, baseDmg);

        triggerImpact({
          x: hitX,
          y: hitY,
          dirX,
          dirY,
          damage: totalDmg > 0 ? totalDmg : cfg.damage * 0.5,
          targetOwner,
          castleHit,
          ammoId: cfg.cannon || cfg.meteor ? 'cannon' : cfg.id,
        });
        // The impact is the hit sound; a block that actually breaks adds the
        // crack of its own material (wood splinters, stone rubble, iron clang).
        // A wall that holds answers with a knock of its material; floors coming down rumble after.
        if (destroyedNow > 0) sfxCrack(lastBroken);
        else if (struck && !(nowSec - struck.knockAt < 0.5)) sfx(wallSound(struck));
        if (destroyedNow > 1 || castleFell) sfxLater('collapse', 0.28);
        if (crewKilledNow > 0) sfxLater('crew_down', 0.12);
        if (crewKilledNow > 0) resolveHold = Math.max(resolveHold, RIP_AT + RIP_DROP + 0.6); // see the stone land
        else if (crewHurtNow) sfxLater('crew_hurt', 0.1);

        if (totalDmg > 0) {
          // One number per hit: the wall's, unless the blow was mostly a hero's (that one has its own).
          const wall = totalDmg - crewTotal;
          if (wall > crewTotal) {
            const word = hitWord(wall);
            floatText({
              hit: true,
              x: hitX,
              y: hitY - 62,
              text: '-' + Math.min(wall, 195),
              tag: word,
              color: word === 'MEGA HIT' ? '#ff9a3d' : word ? '#ffd23f' : '#ffffff',
              edge: word ? '#8a3b00' : '#3b4a6b',
              life: word ? 1.35 : 1.1,
              maxLife: word ? 1.35 : 1.1,
              scale: word === 'MEGA HIT' ? 1.45 : word ? 1.25 : 0.95,
            });
          }
        }
        if (destroyedNow >= 2 || totalDmg >= 85) hitStop(totalDmg >= 150 || destroyedNow >= 4 ? 0.11 : 0.07);
        postToRN({ type: 'IMPACT', intensity: Math.min(1, cfg.blastRadius / 4), destroyedCount: destroyedNow });
        syncStateToRN();
      }

      function fireProjectile(owner, ammoId, angleRad, power) {
        if (!ammoConfigs) return;
        if (owner === 'player' && !hasPlayerAmmo(ammoId)) {
          selectedAmmo = pickFallbackPlayerAmmo();
          ammoId = selectedAmmo;
          if (!hasPlayerAmmo(ammoId)) return;
        }
        // The selected hero may be dead (or was never in this line-up, e.g. the default
        // 'iron_ball' at match start): throw a living hero's own object instead of a stray ball.
        if (!crewUnits.some((c) => c.alive && c.owner === owner && c.ammo === ammoId)) {
          const alt = crewUnits.find((c) => c.alive && c.owner === owner);
          if (!alt) return;
          ammoId = alt.ammo;
          if (owner === 'player') {
            selectedAmmo = ammoId;
            postToRN({ type: 'CREW_SELECTED', ammo: ammoId });
          }
        }
        const baseCfg = ammoConfigs[ammoId];
        if (!baseCfg) return;
        const shooter = crewUnits.find((c) => c.alive && c.owner === owner && c.ammo === ammoId);
        const scaledDmg = (shooter && typeof shooter.damage === 'number') ? shooter.damage : baseCfg.damage;
        const shotFx = applyShotFx(owner, angleRad, power, { damage: scaledDmg }, shooter);
        if (heroFx[owner].zoneBoost) {
          // powered up in a boost zone: this throw hits harder
          shotFx.damage = Math.round(shotFx.damage * BOOST_DMG);
          heroFx[owner].zoneBoost = 0;
        }
        newThrow(shooter && shooter.level);
        const aimedRad = angleRad;
        angleRad = shotFx.a + waveAim(owner); // a castle rocking on a wave throws off line
        power = shotFx.pw;
        // Upgraded heroes also blast a wider area (6% per level, same as the units page).
        const shotLvl = (shooter && shooter.level) || 1;
        const perkK = HERO_PERK_KIND[ammoId];
        const kind = throwOf(ammoId);
        const rule = ruleOf(ammoId);
        const cfg = {
          ...baseCfg,
          lvl: shotLvl,
          throwType: kind,
          fullDamage: shotFx.damage,
          damage: Math.round(shotFx.damage * throwDmg(ammoId)),
          // 6%/level for everyone, +8%/level more for 'blast' heroes
          blastRadius: Math.round(baseCfg.blastRadius * (1 + 0.06 * perkUp(shotLvl)) * (perkK === 'blast' ? 1 + 0.08 * perkUp(shotLvl) : 1) * 100) / 100,
          speedMultiplier: baseCfg.speedMultiplier * rule.speed * (perkK === 'speed' ? 1 + 0.04 * perkUp(shotLvl) : 1),
        };
        if (rule.blast !== 1 && ammoId !== 'archer') cfg.blastPx = Math.max(58, cfg.blastRadius * 52 * rule.blast);
        // Sky drop lands on the mark, plus a little scatter; a wobbled aim moves the mark.
        const skyX = kind === 'sky' ? skyTargetX(owner, power) + ((angleRad - aimedRad) * SKY_SWAY + (Math.random() - 0.5) * 44) * (owner === 'player' ? 1 : -1) : 0;
        const dirX = owner === 'player' ? 1 : -1;
        const speed = getShotSpeed(owner, power, cfg);

        // The hero throws first: wind back, whip forward, and the shot only leaves the
        // hand at the release point of that swing (launchPendingShot).
        if (owner === 'player') {
          shootAnimTimer = THROW_T;
          lastShooterAmmo = ammoId;
          hitBy = ammoId;
        } else {
          enemyShootAnimTimer = THROW_T;
          lastEnemyShooterAmmo = ammoId;
        }
        // Freeze the start point now: the hand moves during the throw swing, and launching from
        // wherever it ended up made the shot leave the dotted aim line.
        const fireOrigin = getShooterPos(owner, ammoId);
        pendingShot = { owner, ammoId, cfg, angleRad, power, dirX, speed, skyX, origin: fireOrigin, at: THROW_RELEASE, twice: doubleZone(owner) };
        onHeroFired(owner, ammoId);
        isResolvingShot = true;
        resolveTimer = 0;
        syncStateToRN();
      }

      // Release: the projectile leaves the thrower's hand (+ launch blast, recoil, sound).
      function launchPendingShot() {
        const { owner, ammoId, cfg, angleRad, power, dirX, speed, skyX, twice } = pendingShot;
        const origin = pendingShot.origin || getShooterPos(owner, ammoId);
        pendingShot = null;
        const kind = cfg.throwType;
        // Thrown from the 2X zone: twice the objects. A fan gets twice as many in it; one object
        // becomes two flying side by side along the same aim.
        // A burst hero throws its shots one after another along the same aim, not in a fan.
        const burst = HERO_BURST[ammoId] || null;
        // several sky drops (jellies): their marks side by side, dropping one after another
        const skyN = kind === 'sky' ? HERO_SKY_N[ammoId] || null : null;
        const seq = burst || skyN;
        const seqGap = burst ? burst.gap : 0.16;
        const fan = kind === 'multi' && !burst ? multiCount(ammoId, cfg.lvl || 1) : 1;
        const count = (burst ? burst.n : skyN ? skyN.n : fan) * (twice ? 2 : 1);
        const step = MULTI_SPREAD * (twice ? ZONE_FAN : 1);
        rollHome(owner);
        if (zone && zone.team === owner) zone.done = true;
        if (twice) powerText(owner, '2X!', '#a3ff4d');
        for (let i = 0; i < count; i++) {
          // (a burst: every shot on the aim, the 2X zone's second row a little beside it)
          const a = angleRad + (fan > 1 ? (i - (count - 1) / 2) * step : 0);
          const beside = seq ? (twice ? ((i % 2) - 0.5) * ZONE_PAIR : 0) : twice && fan === 1 ? (i - 0.5) * ZONE_PAIR : 0;
          const j = seq ? Math.floor(i / (twice ? 2 : 1)) : 0; // place in the sequence
          const p = {
            owner,
            targetOwner: owner === 'player' ? 'enemy' : 'player',
            cfg,
            x: origin.x + Math.sin(a) * beside * dirX,
            y: origin.y + Math.cos(a) * beside,
            vx: Math.cos(a) * speed * dirX,
            vy: -Math.sin(a) * speed,
            gk: ruleOf(ammoId).gravity,
            chainFrom: CHAIN_SHOT[ammoId] ? { x: origin.x, y: origin.y } : undefined,
            age: 0,
            trailTimer: 0,
          };
          // seen leaving the hand: drawn from the hand (and at its size) for a moment, then on its
          // true path, which starts on the aim line
          const hw = handWorld[owner + ':' + ammoId];
          if (hw && nowSec - hw.t < 0.2) {
            const fit = SHOOT_FIT[ammoId];
            p.relDx = hw.x - origin.x;
            p.relDy = hw.y - origin.y;
            p.relS = hw.s ? Math.max(0.3, Math.min(1.2, hw.s / (fit ? fit.fly : 34))) : 1;
          }
          if (kind === 'bounce') p.bounces = bounceCount();
          else if (kind === 'split') p.splitAt = splitTime(p.vy);
          else if (kind === 'pierce') p.pierce = 1;
          else if (kind === 'sky') {
            p.skyX = skyX + beside * 2 + (skyN ? (j - (skyN.n - 1) / 2) * skyN.spread : 0);
            p.rising = true;
            p.vx = dirX * 130;
            p.vy = -1350;
            p.gk = 0.3;
          }
          if (seq && j > 0) {
            // later pearls / jellies: they leave the hand one after another
            delete p.relDx;
            delete p.relDy;
            delete p.relS;
            burstQueue.push({ t: j * seqGap, p, ammoId, angleRad, dirX });
            continue;
          }
          projectiles.push(p);
        }

        // Launch: muzzle blast + castle recoil + small camera kick
        const relHand = handWorld[owner + ':' + ammoId];
        const relAt = relHand && nowSec - relHand.t < 0.2 ? relHand : origin;
        spawnMuzzleBlast(relAt.x, relAt.y, dirX, angleRad, ammoId);
        throwHold = THROW_HOLD;
        throwTeam = owner;
        // dust kicked up behind the feet as it steps into the throw
        const thrower = owner === 'enemy' ? enemyOnShow() : shooterOf(owner);
        if (thrower) {
          const f = rideTo(owner, thrower.x, thrower.y + 15);
          for (let i = 0; i < 5; i++) {
            const back = i < 4 ? -dirX : dirX;
            trails.push({ x: f.x + back * (3 + i * 2), y: f.y - 2, vx: back * (22 + i * 13), vy: -7 - Math.random() * 12, r: 2.5, maxR: 8 + Math.random() * 4, life: 0.5, maxLife: 0.5, isDust: true, color: '#e2d6c0' });
          }
        }
        const kick = (ammoId === 'iron_ball' ? 12 : ammoId === 'goblin_bomber' ? 10 : 7) * (0.7 + power * 0.5);
        if (owner === 'player') {
          playerRecoilX = Math.min(playerRecoilX, -kick);
          playerRock = -0.035 * (0.7 + power);
        } else {
          enemyRecoilX = Math.max(enemyRecoilX, kick);
          enemyRock = 0.035 * (0.7 + power);
        }
        screenShake = Math.max(screenShake, 3 + power * 3);
        shakeTime = 0;
        camPunch = Math.max(camPunch, -0.015);

        sfx(shotSound(ammoId));
        sfxPrepare([hitSound(ammoId), ...wallSoundsOf(owner === 'player' ? 'enemy' : 'player'), ...(isWater() ? ['splash'] : []), 'collapse']);
        postToRN({ type: 'SHOT_FIRED', owner, ammo: ammoId });
        syncStateToRN();
      }

      function fireAIShot() {
        if (turn !== 'enemy' || isResolvingShot || winner || !currentArena) return;
        const bucket = currentArena.difficultyBucket || 'equal';
        // A 2X zone of its own: it mostly drives in first, then throws.
        if (zone && zone.team === 'enemy' && !zone.done && Math.random() < (ZONE_GO[bucket] || 0.75)) {
          enemyTargetX = zone.toX;
          const arrive = (n) => {
            if (turn !== 'enemy' || isResolvingShot || winner) return;
            if (Math.abs(enemyTargetX - enemyX) > 1 && n < 140) setTimeout(() => arrive(n + 1), 80);
            else setTimeout(performAIShot, 300);
          };
          arrive(0);
          return;
        }
        // Stronger / Boss bots do small tactical repositioning (now animated, then fire)
        if (bucket === 'stronger' || bucket === 'boss') {
          const step = (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 18);
          enemyTargetX = Math.max(Math.min(ENEMY_CX - 110, enemyX), getEnemyMinX(), Math.min(isTeamWarRig('enemy') ? Math.min(ENEMY_CX + 70, WORLD_W - getRigDims('enemy').rigW / 2 - 4) : ENEMY_CX + 70, enemyX + step));
          setTimeout(performAIShot, 1100);
        } else {
          performAIShot();
        }
      }

      function enemySpeedK(ammo) {
        const u = crewUnits.find((c) => c.alive && c.owner === 'enemy' && c.ammo === ammo);
        return (ammoConfigs[ammo] ? ammoConfigs[ammo].speedMultiplier : 1) * THROW_RULES[throwOf(ammo)].speed
          * (HERO_PERK_KIND[ammo] === 'speed' ? 1 + 0.04 * perkUp(u && u.level) : 1) * closeShotK();
      }
      const blastReach = (ammo) => Math.max(58, ((ammoConfigs[ammo] && ammoConfigs[ammo].blastRadius) || 1.6) * 52 * THROW_RULES[throwOf(ammo)].blast);

      // Careful aim of an enemy hero: of many angles, the one that lands closest to one of the marks.
      function findBestShot(ammo, marks) {
        const origin = getShooterPos('enemy', ammo);
        const rule = ruleOf(ammo);
        const speedK = enemySpeedK(ammo);
        const g = GRAVITY * rule.gravity;
        let best = null;
        for (const m of marks) {
          const mx = Math.abs(origin.x - m.x);
          const my = origin.y - m.y;
          for (let i = -14; i < 14; i++) {
            const a = 0.22 + i * 0.06;
            const c = Math.cos(a);
            const d = 2 * c * c * (mx * Math.tan(a) - my);
            if (d <= 1) continue;
            const v = Math.sqrt((g * mx * mx) / d);
            const need = (v / speedK - 680) / 520;
            if (need < 0.25 || need > 1) continue;
            const end = traceShot('enemy', origin, a, v, rule.gravity);
            const off = Math.hypot(end.x - m.x, end.y - m.y);
            if (!best || off < best.off) best = { angle: a, speed: v, off };
          }
        }
        return best;
      }

      // The enemy hero lifts its object first (and the camera goes to it), then it throws.
      function enemyThrows(ammo, angle, power) {
        enemyWind = { ammo, angle, power, t: 0 };
      }

      function performAIShot() {
        if (turn !== 'enemy' || isResolvingShot || enemyWind || winner || !currentArena) return;
        const blockTargets = blocks.filter((b) => b.alive && b.owner === 'player');
        const crewTargets = crewUnits.filter((u) => u.alive && u.owner === 'player');
        const targets = blockTargets.length > 0 ? blockTargets : crewTargets;
        if (targets.length === 0) return;

        const bucket = currentArena.difficultyBucket || 'equal';

        // Pick ammo from ALIVE enemy crew: each hero fires its own weapon, exactly like the
        // player's copy of that hero (heroes without a limited count — all Mad Max heroes — are unlimited).
        const aliveEnemyAmmos = Array.from(
          new Set(
            crewUnits
              .filter((u) => u.alive && u.owner === 'enemy' && !u.frozen)
              .map((u) => u.ammo)
          )
        );
        const specials = aliveEnemyAmmos.filter((a) => a !== 'iron_ball');
        // No living hero -> nothing to throw (never a stray default cannonball).
        if (aliveEnemyAmmos.length === 0) return;
        let aiAmmo = aliveEnemyAmmos.includes('iron_ball') ? 'iron_ball' : aliveEnemyAmmos[0];
        if (specials.length > 0 && (Math.random() < 0.65 || !aliveEnemyAmmos.includes('iron_ball'))) {
          aiAmmo = specials[Math.floor(Math.random() * specials.length)];
        } else if (aliveEnemyAmmos.length > 0) {
          aiAmmo = aliveEnemyAmmos[Math.floor(Math.random() * aliveEnemyAmmos.length)];
        }

        // An enemy with a style mostly throws the heroes that suit it.
        const style = currentArena.enemyStyle || '';
        if (style && Math.random() < 0.7) {
          const kinds = { sniper: ['pierce', 'multi', 'lob'], breaker: ['pierce', 'smash', 'bounce'] }[style];
          const blastOf = (a) => (ammoConfigs[a] && ammoConfigs[a].blastRadius) || 0;
          const big = Math.max(...aliveEnemyAmmos.map(blastOf));
          const liked = aliveEnemyAmmos.filter((a) => (kinds ? kinds.includes(throwOf(a)) : style === 'bomber' && blastOf(a) >= big * 0.85));
          if (liked.length > 0) aiAmmo = liked[Math.floor(Math.random() * liked.length)];
        }

        // Target selection: prioritize front-most alive column (right to left) so castle breaks from the front
        const frontCol = Math.max(...targets.map((b) => (typeof b.col === 'number' ? b.col : 4)));
        const frontTargets = targets.filter((b) => (typeof b.col === 'number' ? b.col : 4) === frontCol);
        const pool = frontTargets.length > 0 ? frontTargets : targets;
        let t = pool[Math.floor(Math.random() * pool.length)];
        if (bucket === 'stronger' || bucket === 'boss') {
          const sorted = [...pool].sort((a, b) => (a.row ?? 0) - (b.row ?? 0) || a.hp - b.hp);
          if (sorted.length > 0) t = sorted[0];
        }
        let marks = null; // careful aim: tries many angles and takes the one landing closest to a mark
        if (style === 'sniper' && crewTargets.length > 0 && Math.random() < 0.7) {
          // any hero it can reach, the weaker one first
          marks = [...crewTargets].sort((a, b) => a.hp - b.hp).slice(0, 4);
          t = marks[0];
          // and throws the hero whose blast gets to it best
          let top = Infinity;
          for (const a of [...aliveEnemyAmmos].sort(() => Math.random() - 0.5).slice(0, 4)) {
            if (throwOf(a) === 'sky') continue;
            const found = findBestShot(a, marks);
            const left = found ? found.off - blastReach(a) : Infinity;
            if (left < top) { top = left; aiAmmo = a; }
          }
        } else if (style === 'breaker' && blockTargets.length > 0) {
          const low = Math.min(...blockTargets.map((b) => b.row));
          t = blockTargets.filter((b) => b.row === low).sort((a, b) => b.col - a.col)[0];
          marks = [woodSpot(t)];
        } else if (style === 'bomber') {
          // the spot with the most walls and heroes around it
          const all = blockTargets.concat(crewTargets);
          const around = (b) => all.filter((o) => Math.hypot(o.x - b.x, o.y - b.y) < 130).length;
          t = [...targets].sort((a, b) => around(b) - around(a))[0];
        }

        // (a broken block: at the part that still stands)
        if (t.bricks) t = { ...t, ...woodSpot(t) };
        const origin = getShooterPos('enemy', aiAmmo);
        const dx = Math.abs(origin.x - t.x);
        const dy = origin.y - t.y; // + is up
        const kind = throwOf(aiAmmo);
        const rule = ruleOf(aiAmmo);
        const miss = 1 - currentArena.aiAccuracy;
        if (kind === 'sky') {
          const x = t.x + (Math.random() * 2 - 1) * miss * 150;
          enemyThrows( aiAmmo, 0.9, Math.max(0.3, Math.min(1.1, skyPowerFor('enemy', x))));
          return;
        }
        if (aimsStraight(aiAmmo)) {
          // a straight shooter just points at the target (a little off, by its skill)
          enemyThrows( aiAmmo, Math.atan2(dy, dx) + (Math.random() * 2 - 1) * miss * 0.12, 0.85);
          return;
        }
        const speedK = enemySpeedK(aiAmmo);
        const g = GRAVITY * rule.gravity;
        // Tries a few angles and keeps the first whose path reaches the target instead of a hill
        // (or the one that came closest).
        let angle = 0.5;
        let idealSpeed = 950;
        // (the last tries go flatter and then down, for a hero high above a low or near target)
        let near = null;
        for (let tries = 0; tries < 18; tries++) {
          angle = tries >= 7 ? 0.3 - (tries - 7) * 0.09 : kind === 'pierce' ? 0.24 + Math.random() * 0.16 + tries * 0.03 : 0.42 + Math.random() * 0.26 + tries * 0.02;
          const cosA = Math.cos(angle);
          const denom = 2 * cosA * cosA * (dx * Math.tan(angle) - dy);
          idealSpeed = denom > 1 ? Math.sqrt((g * dx * dx) / denom) : 950 * speedK;
          // (as soft or hard as a throw can really be)
          idealSpeed = (680 + 520 * Math.max(0.25, Math.min(1, (idealSpeed / speedK - 680) / 520))) * speedK;
          const end = traceShot('enemy', origin, angle, idealSpeed, rule.gravity);
          // a hit anywhere beats a miss, however near
          const off = Math.hypot(end.x - t.x, end.y - t.y) + (end.hit ? 0 : 2000);
          if (!near || off < near.off) near = { angle, speed: idealSpeed, off };
          if (off < 150) break;
        }
        if (near) { angle = near.angle; idealSpeed = near.speed; }
        const shot = marks ? findBestShot(aiAmmo, marks) : null;
        if (shot) { angle = shot.angle; idealSpeed = shot.speed; }
        idealSpeed *= 1 + (Math.random() * 2 - 1) * miss * (shot ? 0.15 : 0.24);
        const power = Math.max(0.25, Math.min(1.0, (idealSpeed / speedK - 680) / 520));
        enemyThrows( aiAmmo, angle, power);
      }

      // Starts the next round; after the last one decides the match on what is left of each side
      // (false: the match is over).
      function nextRound() {
        if (round < maxRounds) {
          round++;
          const left = maxRounds - round + 1;
          if (left <= 3) {
            call(left === 1 ? 'FINAL ROUND!' : left + ' ROUNDS LEFT', false, { slot: 'round', size: left === 1 ? 0.95 : 0.8, life: 1.8,
              color: left === 1 ? '#ff8a7a' : left === 2 ? '#ffa24d' : '#ffd23f', edge: left === 1 ? '#7a1420' : '#7a3a00' });
          }
          return true;
        }
        let pHp = 0, pMax = 0, eHp = 0, eMax = 0;
        for (const b of blocks) {
          if (b.owner === 'player') { pHp += b.alive ? b.hp : 0; pMax += b.maxHp; }
          else { eHp += b.alive ? b.hp : 0; eMax += b.maxHp; }
        }
        for (const u of crewUnits) {
          if (u.owner === 'player') { pHp += u.alive ? u.hp : 0; pMax += u.maxHp; }
          else { eHp += u.alive ? u.hp : 0; eMax += u.maxHp; }
        }
        const pPct = pMax > 0 ? pHp / pMax : 0;
        const ePct = eMax > 0 ? eHp / eMax : 0;
        if (pPct >= ePct) {
          winner = 'player';
          winnerRevealTimer = WIN_SHOW_T;
        } else startLoss();
        syncStateToRN();
        return false;
      }

      function syncStateToRN() {
        let pHp = 0, pMax = 0, eHp = 0, eMax = 0;
        let pBlocksAlive = 0, eBlocksAlive = 0;
        let pCrewAlive = 0, eCrewAlive = 0;

        for (const b of blocks) {
          const hp = b.alive ? Math.max(0, b.hp) : 0;
          if (b.owner === 'player') {
            pHp += hp; pMax += b.maxHp;
            if (b.alive) pBlocksAlive++;
          } else {
            eHp += hp; eMax += b.maxHp;
            if (b.alive) eBlocksAlive++;
          }
        }
        for (const u of crewUnits) {
          const hp = u.alive ? Math.max(0, u.hp) : 0;
          if (u.owner === 'player') { pHp += hp; pMax += u.maxHp; if (u.alive) pCrewAlive++; }
          else { eHp += hp; eMax += u.maxHp; if (u.alive) eCrewAlive++; }
        }

        countHit(eHp);

        // End the match ONLY when all crew units of one side are eliminated (fallback to blocks if no crew exist)
        const hasPlayerCrew = crewUnits.some((u) => u.owner === 'player');
        const hasEnemyCrew = crewUnits.some((u) => u.owner === 'enemy');
        if (!winner && !isResolvingShot && (blocks.length > 0 || crewUnits.length > 0)) {
          const enemyDefeated = hasEnemyCrew ? eCrewAlive === 0 : (blocks.length > 0 && eBlocksAlive === 0);
          const playerDefeated = hasPlayerCrew ? pCrewAlive === 0 : (blocks.length > 0 && pBlocksAlive === 0);
          if (practiceMode) {
            // no winner in practice
          } else if (enemyDefeated && !playerDefeated) {
            winner = 'player';
            winnerRevealTimer = WIN_SHOW_T;
          } else if (playerDefeated) {
            startLoss();
          }
        }

        const playerHpPercent = winner === 'enemy' ? 0 : (pMax > 0 ? Math.round((pHp / pMax) * 100) : 0);
        const enemyHpPercent = winner === 'player' ? 0 : (eMax > 0 ? Math.round((eHp / eMax) * 100) : 0);

        const aliveCrewAmmos = crewUnits
          .filter((u) => u.alive && u.owner === 'player')
          .map((u) => u.ammo);
        if (aliveCrewAmmos.length > 0 && !aliveCrewAmmos.includes(selectedAmmo)) {
          selectedAmmo = aliveCrewAmmos[0];
        }
        if (aliveCrewAmmos.length > 0 && !hasPlayerAmmo(selectedAmmo)) selectedAmmo = pickFallbackPlayerAmmo();
        const frozenAmmos = aliveCrewAmmos.filter((a) => !hasPlayerAmmo(a));

        postToRN({
          type: 'STATE_SYNC',
          frozenAmmos,
          playerHpPercent,
          enemyHpPercent,
          playerShieldActive,
          enemyShieldActive,
          blocksDestroyed,
          turn,
          round,
          maxRounds,
          turnSecondsLeft: Math.max(0, Math.ceil(turnTimer)),
          isResolvingShot: isResolvingShot || winnerRevealTimer > 0,
          selectedAmmo,
          aliveCrewAmmos,
          // enemy roster for the HUD (dead heroes get crossed out)
          enemyCrew: crewUnits.filter((u) => u.owner === 'enemy').map((u) => ({ ammo: u.ammo, alive: !!u.alive })),
          moveFuelPct: Math.round(moveFuel * 100),
          zoomedOut: forceOverview,
          winner: winnerRevealTimer > 0 ? null : winner,
          decided: winner,
          enemyBlocksDown: winner ? blocks.filter((b) => b.owner === 'enemy' && !b.alive).length : undefined,
          mvp: winner ? bestHitter() : undefined,
          mvpDamagePct: winner ? bestShare() : undefined,
        });
      }

      // --- Touch / Pointer Aiming & Crew Selection ---
      let dragDist = 0;
      // The one finger/mouse that owns the aim (a second finger can't hijack or misfire it).
      let aimPointerId = null;
      let fingerDown = false;
      const canAimNow = () => turn === 'player' && !isResolvingShot && !winner && introTimer <= 0 && !practiceShotDone;
      // Room for the pull: one that starts near the screen's edge (on a hero of the lowest or the top
      // floor) runs out of screen that way, so there each px of it counts for more. Every hero can
      // throw at every angle with full power, wherever the finger starts.
      const PULL_ROOM = 135; // px of pull each way that need no help
      const pullGain = { up: 1, down: 1, left: 1, right: 1 };
      const gainFor = (room) => Math.max(1, Math.min(1.8, PULL_ROOM / Math.max(1, room - 12)));
      function beginAimGesture(x, y) {
        pullGain.up = gainFor(y);
        pullGain.down = gainFor(window.innerHeight - y);
        pullGain.left = gainFor(x);
        pullGain.right = gainFor(window.innerWidth - x);
        isAiming = false;
        aimGesturePending = true;
        dragDist = 0;
        dragStart.x = x;
        dragStart.y = y;
        aimCurr.x = x;
        aimCurr.y = y;
        aimHadDragged = false;
        aimCancelActive = false;
      }
      let tapHero = null;
      const bigCrew = () => crewUnits.filter((u) => u.owner === 'player').length > 6;
      // The living hero under a finger: anywhere in its box on a tank; the nearest one wins.
      function heroAt(w) {
        const rig = isTeamWarRig('player') ? getRigDims('player').k : 0;
        const rx = rig ? Math.max(30, RIG_GEOM.boxW * rig * 0.62) : 30;
        const up = rig ? Math.max(34, RIG_GEOM.boxH * rig * 0.66) : 46;
        const dn = rig ? up : 20;
        let best = null;
        let bestD = Infinity;
        for (const u of crewUnits) {
          if (!u.alive || u.owner !== 'player' || Math.abs(w.x - u.x) > rx || w.y < u.y - up || w.y > u.y + dn) continue;
          const d = Math.hypot(w.x - u.x, w.y - (u.y - (rig ? 0 : 8)));
          if (d < bestD) { bestD = d; best = u; }
        }
        return best;
      }
      // Picking a hero on your turn brings the camera in on that hero (until you aim / the turn ends).
      let heroFocus = false;
      function focusPickedHero() {
        if (turn === 'player' && !isResolvingShot && !winner && introTimer <= 0) heroFocus = true;
      }
      function pickHero(u) {
        if (u.alive && u.frozen) {
          floatText({ x: u.x, y: u.y - 60, text: 'FROZEN', color: '#7dd3fc', life: 0.9, maxLife: 0.9, scale: 0.7 });
          sfx('back');
          return;
        }
        if (!u.alive || !hasPlayerAmmo(u.ammo)) return;
        focusPickedHero();
        selectedAmmo = u.ammo;
        prepareHero(selectedAmmo);
        sfx('select');
        postToRN({ type: 'CREW_SELECTED', ammo: u.ammo });
      }
      canvas.addEventListener('pointerdown', (e) => {
        // (a first finger always counts: if the last lift-off got lost, taps must not stay dead)
        if (fingerDown && aimPointerId !== null && e.pointerId !== aimPointerId && !e.isPrimary) return;
        tapHero = null;
        fingerDown = true;
        aimPointerId = e.pointerId;
        // Keep getting move/up even if the drag leaves the canvas (else the shot never fires).
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        if (!canAimNow()) return;
        let wPos = screenToWorld(e.clientX, e.clientY);
        if (riding('player')) wPos = rideFrom('player', wPos.x, wPos.y);

        // A big crew fills the screen, so nearly every aim starts on top of some hero: there a tap
        // picks and a drag aims with the hero already picked. A small crew does both at once.
        tapHero = heroAt(wPos);
        if (tapHero && !bigCrew()) { pickHero(tapHero); tapHero = null; }
        if (!hasPlayerAmmo(selectedAmmo)) {
          selectedAmmo = pickFallbackPlayerAmmo();
        }

        beginAimGesture(e.clientX, e.clientY);
      });

      canvas.addEventListener('pointermove', (e) => {
        if (aimPointerId !== null && e.pointerId !== aimPointerId) return;
        // Finger already down when your turn starts: the aim starts from where it is now.
        if (!aimGesturePending && fingerDown && canAimNow()) {
          if (!hasPlayerAmmo(selectedAmmo)) selectedAmmo = pickFallbackPlayerAmmo();
          beginAimGesture(e.clientX, e.clientY);
          return;
        }
        if (!aimGesturePending) return;
        // Turn ran out (or a shot is flying): drop the aim instead of showing it on the enemy's turn.
        if (!canAimNow()) {
          aimGesturePending = false;
          if (isAiming || aimHadDragged) {
            isAiming = false;
            aimHadDragged = false;
            aimCancelActive = false;
            postToRN({ type: 'AIM_UPDATE', angleDeg: Math.round((aimAngleRad * 180) / Math.PI), powerPct: Math.round(aimPower * 100), isAiming: false });
          }
          return;
        }
        aimCurr.x = e.clientX;
        aimCurr.y = e.clientY;
        const dx = dragStart.x - e.clientX;
        const dy = e.clientY - dragStart.y;
        dragDist = Math.hypot(dx, dy);
        if (dragDist < 16) {
          if (aimHadDragged) {
            aimCancelActive = true;
            isAiming = false;
            postToRN({
              type: 'AIM_UPDATE',
              angleDeg: Math.round((aimAngleRad * 180) / Math.PI),
              powerPct: Math.round(aimPower * 100),
              isAiming: false,
            });
          }
          return;
        }
        if (!aimHadDragged) {
          sfx(aimSound(selectedAmmo));
          aimFullPlayed = false;
        }
        aimHadDragged = true;
        aimCancelActive = aimHadDragged && dragDist <= 30;
        isAiming = !aimCancelActive;
        if (dragDist > 8 && !aimCancelActive) {
          const pullX = Math.abs(dx) * (dx > 0 ? pullGain.left : pullGain.right);
          const pullY = dy * (dy > 0 ? pullGain.down : pullGain.up);
          const useDx = Math.abs(dx) > 5 ? pullX : 40;
          if (aimsStraight(selectedAmmo)) {
            // A straight shooter aims like a gun: pull down to aim up, pull up to aim down (and flat
            // in between), so the line goes exactly where the finger says.
            aimAngleRad = Math.max(-0.6, Math.min(0.9, Math.atan2(pullY, useDx + 25)));
          } else {
            // The rest work the same way, only a little higher: a level pull throws in a small arc,
            // and pulling up lowers it to flat and then down. (Heroes up on the top floors need
            // that: thrown upwards, even their softest shot flew right over a low or near target.)
            aimAngleRad = Math.max(-0.75, Math.min(1.15, Math.atan2(pullY + 30, useDx + 25)));
          }
          aimPower = Math.max(0.35, Math.min(1.0, Math.hypot(pullX, pullY) / 150));
          // A click when the pull reaches full power (again only after letting go of some).
          if (aimPower >= 1 && !aimFullPlayed) {
            aimFullPlayed = true;
            sfx('aim_full');
          } else if (aimPower < 0.9) aimFullPlayed = false;
        }
        // Throttled: every message re-renders the RN app, so only send when the
        // numbers change, at most ~12 times a second (aiming state flips go at once).
        const aDeg = Math.round((aimAngleRad * 180) / Math.PI);
        const pPct = Math.round(aimPower * 100);
        const aOn = !aimCancelActive;
        const tNow = performance.now();
        if (aOn !== lastAimSent.on || ((aDeg !== lastAimSent.a || pPct !== lastAimSent.p) && tNow - lastAimSent.t > 80)) {
          lastAimSent = { a: aDeg, p: pPct, on: aOn, t: tNow };
          postToRN({ type: 'AIM_UPDATE', angleDeg: aDeg, powerPct: pPct, isAiming: aOn });
        }
      });
      let aimFullPlayed = false;
      let lastAimSent = { a: -1, p: -1, on: false, t: 0 };

      function releaseAim(e) {
        if (e && aimPointerId !== null && e.pointerId !== aimPointerId) return;
        fingerDown = false;
        aimPointerId = null;
        if (!aimGesturePending) return;
        const wasCancelled = aimCancelActive;
        const shouldFire = isAiming && aimHadDragged && dragDist > 30 && !wasCancelled;
        const hadDragged = aimHadDragged;
        if (tapHero && !hadDragged && canAimNow()) pickHero(tapHero);
        tapHero = null;
        aimGesturePending = false;
        isAiming = false;
        aimCancelActive = false;
        aimHadDragged = false;
        if (hadDragged) {
          postToRN({
            type: 'AIM_UPDATE',
            angleDeg: Math.round((aimAngleRad * 180) / Math.PI),
            powerPct: Math.round(aimPower * 100),
            isAiming: false,
          });
        }
        if (shouldFire && turn === 'player' && !isResolvingShot && !winner) {
          fireProjectile('player', selectedAmmo, aimAngleRad, aimPower);
        }
      }
      canvas.addEventListener('pointerup', releaseAim);
      canvas.addEventListener('pointercancel', (e) => {
        if (aimPointerId !== null && e.pointerId !== aimPointerId) return;
        fingerDown = false;
        aimPointerId = null;
        const hadDragged = aimHadDragged;
        aimGesturePending = false;
        isAiming = false;
        aimCancelActive = false;
        aimHadDragged = false;
        if (hadDragged) {
          postToRN({
            type: 'AIM_UPDATE',
            angleDeg: Math.round((aimAngleRad * 180) / Math.PI),
            powerPct: Math.round(aimPower * 100),
            isAiming: false,
          });
        }
      });

      function handleRNMessage(raw) {
        try {
          const msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (msg.type === 'INIT_MATCH') {
            // Settings → Performance: a lighter picture from the start (otherwise full sharpness,
            // and a phone that cannot keep up still steps down by itself)
            if (typeof msg.performanceMode === 'boolean') {
              const wantRes = msg.performanceMode ? 1.25 : 2.75;
              // (a phone that had to step down last match gets lighter castle pictures too)
              setHiK(msg.performanceMode ? 1 : renderRes <= 1.75 && renderRes < (window.devicePixelRatio || 1) ? 1.5 : 2);
              if (renderRes !== wantRes) {
                renderRes = wantRes;
                slowSecs = 0;
                resize();
              }
            }
            practiceMode = !!msg.practice;
            practiceShotDone = false;
            initMatch(msg.arena, msg.playerCastle, msg.playerCrew, msg.ammoConfigs, msg.speedMultiplier, msg.arenaBgUri, msg.blockStats, msg.collapseDamagePct, msg.playerRig, msg.enemyRig, msg.playerRigHpMult, msg.castlePlans);
            if (practiceMode) {
              introTimer = 0; // no drive-in or VS: straight to aiming
              maxRounds = 100000;
              if (msg.practiceHero && hasPlayerAmmo(msg.practiceHero)) {
                selectedAmmo = msg.practiceHero;
                prepareHero(selectedAmmo);
              }
              // Sonic Striker's power is pinning a hero it hits head-on: so in its try the enemy
              // castle comes already broken open in front of its front-most hero, a clear shot at it.
              if (PIN_HERO[msg.practiceHero]) {
                // a straight shot (Sonic Striker) gets the front-most hero, opened at its own height;
                // a curving one (Chain Hooker) the top-most front hero, opened above it too, so the
                // shot can drop onto it
                const curve = !aimsStraight(msg.practiceHero);
                const foes = crewUnits.filter((c) => c.alive && c.owner === 'enemy');
                const frontX = foes.length ? Math.min(...foes.map((c) => c.x)) : 0;
                // curving: the top hero of the front-most column; straight: the front-most hero
                const u = (curve ? foes.filter((c) => c.x < frontX + 30) : foes).sort((a, b) => (curve ? a.y - b.y : 0) || a.x - b.x)[0];
                if (u) {
                  tryTarget = u;
                  const inLine = blocks.filter((b) => b.alive && b.owner === 'enemy' && (
                    (b.x - b.w * 0.5 < u.x + 20 && Math.abs(b.y - u.y) < b.h * 0.5 + 34) // its own box and what is in front of it
                    || (curve && Math.abs(b.x - u.x) < b.w * 0.6 && b.y < u.y) // and what is over it
                    || (curve && b.x < u.x && b.y < u.y + 34))); // and the way in from above, in front
                  for (const b of inLine) {
                    b.hp = 0;
                    b.alive = false;
                    destroyBlockVisual(b, -1, 0.5, b.x, b.y, 0.15);
                  }
                }
              }
              syncStateToRN();
            }
          }
          else if (msg.type === 'RESULT_VIEW') {
            if (typeof msg.openBottom === 'number' && msg.openBottom > 0.2 && msg.openBottom < 0.95) resultOpenBottom = msg.openBottom;
          }
          else if (msg.type === 'SELECT_AMMO') {
            if (hasPlayerAmmo(msg.ammo)) {
              selectedAmmo = msg.ammo;
              focusPickedHero();
              prepareHero(selectedAmmo);
              // Say it back, so a status message already on its way cannot undo the pick in the HUD.
              postToRN({ type: 'CREW_SELECTED', ammo: selectedAmmo });
            }
          }
          else if (msg.type === 'ACTIVATE_GADGET') {
            if (turn !== 'player' || isResolvingShot || winner || introTimer > 0) return;
            if (msg.gadget === 'shield' && !playerShieldActive) {
              playerShieldActive = true;
              sfx('shield');
              postToRN({ type: 'GADGET_USED', owner: 'player', gadget: 'shield' });
              syncStateToRN();
            } else if (msg.gadget === 'hull_cannon') {
              sfx('gadget');
              postToRN({ type: 'GADGET_USED', owner: 'player', gadget: 'hull_cannon' });
              fireHullCannon('player');
            }
          } else if (msg.type === 'MOVE_BOAT') {
            if (turn !== 'player' || isResolvingShot || winner) {
              moveDir = 0;
              return;
            }
            if (msg.dir !== moveDir) stopTold = false;
            moveDir = msg.dir;
            if (moveDir !== 0 && moveFuel <= 0.01 && introTimer <= 0) tellStop('fuel');
          } else if (msg.type === 'TOGGLE_ZOOM') {
            if (winner) return;
            forceOverview = !forceOverview;
            syncStateToRN();
          } else if (msg.type === 'DISPOSE_MATCH') disposeMatch();
        } catch {}
      }
      window.addEventListener('message', (e) => handleRNMessage(e.data));
      document.addEventListener('message', (e) => handleRNMessage(e.data));

      // The one hero that is throwing now (null = nobody).
      function shooterOf(team) {
        const on = team === 'player' ? shootAnimTimer : enemyShootAnimTimer;
        const ammo = team === 'player' ? lastShooterAmmo : lastEnemyShooterAmmo;
        return (on > 0 && crewUnits.find((u) => u.alive && u.owner === team && u.ammo === ammo)) || null;
      }

      // The enemy hero that is lifting its object or throwing it.
      function enemyThrower() {
        if (enemyWind) return crewUnits.find((u) => u.alive && u.owner === 'enemy' && u.ammo === enemyWind.ammo) || null;
        return shooterOf('enemy');
      }
      // The same hero, but only when its wall / box is gone: behind a whole one it stays hidden, and
      // nothing (no close-up, no dust at its feet) may tell where it stands.
      function enemyOnShow() {
        const u = enemyThrower();
        if (!u) return null;
        if (isTeamWarRig('enemy')) return getRigSeatLocal('enemy', u.col, u.row).inBox ? null : u;
        const wall = blockAt('enemy', u.col, u.row);
        return wall && wall.alive ? null : u;
      }

      // --- 2D Drawing Helpers ---
      function roundRectPath(c, x, y, w, h, r) {
        c.beginPath();
        c.moveTo(x + r, y);
        c.lineTo(x + w - r, y);
        c.quadraticCurveTo(x + w, y, x + w, y + r);
        c.lineTo(x + w, y + h - r);
        c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        c.lineTo(x + r, y + h);
        c.quadraticCurveTo(x, y + h, x, y + h - r);
        c.lineTo(x, y + r);
        c.quadraticCurveTo(x, y, x + r, y);
        c.closePath();
      }

      // Fallback chassis (used only while the castle art is still loading)
      // Energy-dome shield around a castle / war rig. Drawn in the team's local frame
      // (origin = ground centre). Pops open on activation, then shimmers and pulses.
      const shieldFx = { player: { on: -10, last: -10 }, enemy: { on: -10, last: -10 } };
      function drawShieldDome(team) {
        const st = shieldFx[team];
        if (nowSec - st.last > 0.25) st.on = nowSec; // just switched on
        st.last = nowSec;
        const age = nowSec - st.on;
        const pop = age < 0.35 ? 1 - Math.pow(1 - age / 0.35, 3) * 0.45 : 1;
        const dir = team === 'player' ? 1 : -1;
        const halfW = getHalfW(team);
        const h = getCastleDrawSize(team).drawH;
        // Big enough to hold the whole castle / rig: towers at the sides must sit inside the
        // curve too, so the dome is ~1.3x the width and height (an ellipse is low at its sides).
        const rx = (halfW * 1.32 + 30) * pop;
        const ry = (h * 1.3 + 34) * pop;
        const cy = 4;
        const pulse = 0.85 + Math.sin(nowSec * 3.2) * 0.15;

        ctx.save();
        // Keep the dome above the road.
        ctx.beginPath();
        ctx.rect(-rx - 40, -ry * 2 - 60, rx * 2 + 80, ry * 2 + 60 + cy);
        ctx.clip();

        // Body: clear in the middle, cyan towards the edge.
        ctx.beginPath();
        ctx.ellipse(0, cy, rx, ry, 0, Math.PI, Math.PI * 2);
        ctx.closePath();
        const g = ctx.createRadialGradient(0, cy - ry * 0.35, Math.min(rx, ry) * 0.2, 0, cy - ry * 0.2, Math.max(rx, ry));
        g.addColorStop(0, 'rgba(125, 211, 252, 0.04)');
        g.addColorStop(0.7, 'rgba(56, 189, 248, ' + (0.16 * pulse).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(14, 165, 233, ' + (0.45 * pulse).toFixed(3) + ')');
        ctx.fillStyle = g;
        ctx.fill();

        // Hex energy grid, drifting slowly upward.
        ctx.save();
        ctx.clip();
        const hs = 22;
        const hx = hs * 1.5, hy = hs * Math.sqrt(3);
        const drift = (nowSec * 10) % hy;
        ctx.strokeStyle = 'rgba(186, 230, 253, ' + (0.22 * pulse).toFixed(3) + ')';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let cx0 = -rx - hx; cx0 < rx + hx; cx0 += hx) {
          const col = Math.round((cx0 + rx + hx) / hx);
          for (let cy0 = cy - ry * 2 - hy + drift + (col % 2) * hy * 0.5; cy0 < cy + hy; cy0 += hy) {
            for (let k = 0; k < 6; k++) {
              const a = (Math.PI / 3) * k;
              const px = cx0 + Math.cos(a) * hs * 0.5, py = cy0 + Math.sin(a) * hs * 0.5;
              if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
          }
        }
        ctx.stroke();
        ctx.restore();

        // Rim: soft outer glow + bright edge, brightest on the side facing the enemy.
        ctx.beginPath();
        ctx.ellipse(0, cy, rx, ry, 0, Math.PI, Math.PI * 2);
        ctx.strokeStyle = 'rgba(56, 189, 248, ' + (0.35 * pulse).toFixed(3) + ')';
        ctx.lineWidth = 18;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.95)';
        ctx.lineWidth = 4.5;
        ctx.stroke();
        const front0 = dir > 0 ? Math.PI * 1.62 : Math.PI * 1.05;
        ctx.beginPath();
        ctx.ellipse(0, cy, rx, ry, 0, front0, front0 + Math.PI * 0.33);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = 5;
        ctx.stroke();

        // A spark of light running along the rim.
        const t = (nowSec * 0.45) % 1;
        const ra = Math.PI + t * Math.PI;
        ctx.beginPath();
        ctx.ellipse(0, cy, rx, ry, 0, ra, Math.min(Math.PI * 2, ra + 0.35));
        ctx.strokeStyle = 'rgba(240, 249, 255, 0.85)';
        ctx.lineWidth = 6;
        ctx.stroke();

        // Activation flash.
        if (age < 0.35) {
          ctx.globalAlpha = 1 - age / 0.35;
          ctx.beginPath();
          ctx.ellipse(0, cy, rx, ry, 0, Math.PI, Math.PI * 2);
          ctx.closePath();
          ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
          ctx.fill();
        }
        ctx.restore();
      }

      function drawChassis(cx, rock, team, shieldActive) {
        const dir = team === 'player' ? 1 : -1;
        ctx.save();
        ctx.translate(cx, GROUND_Y);
        ctx.rotate(rock);

        // Trapezoid Tank Treads with Copper Gears (like reference image)
        for (const wx of [-92, 92]) {
          // Outer tread belt
          ctx.fillStyle = '#475569';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(wx - 48, -6);
          ctx.lineTo(wx + 48, -6);
          ctx.lineTo(wx + 36, -TREAD_H - 6);
          ctx.lineTo(wx - 36, -TREAD_H - 6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Inner dark tread housing
          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.moveTo(wx - 40, -11);
          ctx.lineTo(wx + 40, -11);
          ctx.lineTo(wx + 30, -TREAD_H - 1);
          ctx.lineTo(wx - 30, -TREAD_H - 1);
          ctx.closePath();
          ctx.fill();

          // Copper / bronze gears inside tread
          for (const [gx, gy, gr] of [[-22, -20, 9], [0, -24, 11], [22, -20, 9], [-11, -36, 7], [11, -36, 7]]) {
            ctx.fillStyle = '#d97706';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(wx + gx, gy, gr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#78350f';
            ctx.beginPath();
            ctx.arc(wx + gx, gy, gr * 0.35, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Curved Wooden War-Hull
        const hullTop = -TREAD_H - HULL_H + 10;
        ctx.fillStyle = '#c26d27';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(-152, hullTop);
        ctx.lineTo(152, hullTop);
        ctx.quadraticCurveTo(146, -TREAD_H + 8, 120, -TREAD_H + 12);
        ctx.lineTo(-120, -TREAD_H + 12);
        ctx.quadraticCurveTo(-146, -TREAD_H + 8, -152, hullTop);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Hull rim notches
        ctx.fillStyle = '#9a4f18';
        ctx.fillRect(-150, hullTop, 300, 11);

        // Two Arched Stone Gadget Ports under the Hull (Cannon + Shield Pod)
        for (const px of [-28, 28]) {
          ctx.fillStyle = '#cbd5e1';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(px, -TREAD_H + 4, 16, Math.PI, 0);
          ctx.lineTo(px + 16, -TREAD_H + 14);
          ctx.lineTo(px - 16, -TREAD_H + 14);
          ctx.closePath();
          ctx.fill(); ctx.stroke();

          ctx.fillStyle = '#1e293b';
          ctx.beginPath();
          ctx.arc(px, -TREAD_H + 6, 10, Math.PI, 0);
          ctx.lineTo(px + 10, -TREAD_H + 14);
          ctx.lineTo(px - 10, -TREAD_H + 14);
          ctx.closePath();
          ctx.fill();
        }

        // Red-tipped Green Hull Cannon sticking out of front port
        const cannonX = dir * 28;
        ctx.save();
        ctx.translate(cannonX, -TREAD_H + 6);
        ctx.fillStyle = '#4d7c0f';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        roundRectPath(ctx, dir > 0 ? 0 : -34, -8, 34, 16, 5);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#dc2626';
        roundRectPath(ctx, dir > 0 ? 22 : -36, -9, 14, 18, 4);
        ctx.fill(); ctx.stroke();
        ctx.restore();

        // Hanging Cyan Shield Generator Pod under rear port
        const podX = -dir * 28;
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        roundRectPath(ctx, podX - 11, -TREAD_H + 8, 22, 24, 5);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(podX, -TREAD_H + 14, 7, 0, Math.PI * 2);
        ctx.fill();

        // Cutaway interior backdrop on player castle
        if (team === 'player') {
          ctx.fillStyle = '#111827';
          ctx.fillRect(-138, hullTop - CELL_SIZE * 2, 276, CELL_SIZE * 2);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(-138, hullTop - CELL_SIZE, 276, 10);
        }

        if (shieldActive) drawShieldDome(team);

        ctx.restore();
      }

      // --- Main 2D Loop ---
      let lastTime = performance.now();
      let frameDt = 0.0167;
      let camModeWas = '';
      let camEase = 1;
      // After a hit has played out: seconds the whole side stays in view before the camera
      // eases into the next turn's close-up (no sudden zoom right after a hit).
      const TURN_SETTLE_SECS = 0.7;
      let turnSettle = 0;
      // how long (s) the camera takes to ease into the current view
      let camEaseSecs = 0.4;
      function animate(now) {
        requestAnimationFrame(animate);
        // Screens tick a little unevenly; moving by the averaged frame time keeps flight smooth.
        const rawDt = Math.min(0.033, (now - lastTime) / 1000);
        frameDt += (rawDt - frameDt) * 0.2;
        const realDt = Math.abs(rawDt - frameDt) > 0.009 ? rawDt : frameDt;
        if (hitStopTimer > 0) hitStopTimer = Math.max(0, hitStopTimer - realDt);
        if (slowMoTimer > 0) slowMoTimer = Math.max(0, slowMoTimer - realDt);
        if (slowMoTimer === 0) killCam = null;
        // (slow motion eases back to full speed over its last 0.45s)
        const timeK = hitStopTimer > 0 ? 0.06
          : slowMoTimer > 0 ? (slowMoTimer > 0.45 ? 0.28 : 0.28 + 0.72 * (1 - slowMoTimer / 0.45)) : 1;
        const dt = realDt * timeK;
        nowSec = now / 1000;
        if (laterSfx.length) runLaterSfx();
        lastTime = now;
        if (winner && winnerRevealTimer > 0) {
          winnerRevealTimer = Math.max(0, winnerRevealTimer - dt);
          if (winnerRevealTimer === 0) syncStateToRN();
        }
        if (lossShow > 0) lossShow = Math.max(0, lossShow - dt);
        // (your wreck starts burning once the camera has come over to it)
        defeatBurn = winner && lossShow <= 0 ? Math.min(1, defeatBurn + dt * 0.7) : 0;

        frameCount++;
        if (now - lastFpsTime >= 1000) {
          const secs = (now - lastFpsTime) / 1000;
          const fps = frameCount / secs;
          // (a steady 30 is the phone's own battery limit, not a struggle)
          const slow = secs < 1.5 && !document.hidden && blocks.length > 0 && introTimer <= 0 && fps < 36 && !(fps > 28.5 && fps < 31.5);
          slowSecs = slow ? slowSecs + 1 : 0;
          // (only one small step, and only after 4 slow seconds: going lower made heroes blurry)
          if (slowSecs >= 4 && renderRes > 1.5) {
            slowSecs = 0;
            // (the next step down that actually lowers this phone's picture)
            const dprNow = window.devicePixelRatio || 1;
            renderRes = RES_STEPS.find((r) => r < renderRes && r < dprNow) ?? 1.5;
            resize();
          }
          frameCount = 0;
          lastFpsTime = now;
        }

        const simDt = dt;
        watchVibe();
        if (warmList.length) { warmOne(); warmOne(); }
        updateIslands();
        updateRips();
        updateCarves(dt);
        updateBurns(dt);
        updateMelts(dt);
        for (let i = burstQueue.length - 1; i >= 0; i--) {
          const q = burstQueue[i];
          q.t -= dt;
          if (q.t <= 0) {
            burstQueue.splice(i, 1);
            projectiles.push(q.p);
            spawnMuzzleBlast(q.p.x, q.p.y, q.dirX, q.angleRad, q.ammoId);
            sfx(shotSound(q.ammoId));
          }
        }
        for (let i = stickyBombs.length - 1; i >= 0; i--) {
          const q = stickyBombs[i];
          q.t += dt;
          if (q.t >= q.fuse) {
            stickyBombs.splice(i, 1);
            applyExplosion(q.x, q.y, q.owner, q.cfg, q.vx, q.vy);
            postImpactTimer = 0;
          }
        }
        updateSurges(dt);
        updateShoves(dt);
        updateKrakenHits(dt);
        sway.player.t += dt;
        sway.enemy.t += dt;
        for (let i = droppingDrums.length - 1; i >= 0; i--) {
          const q = droppingDrums[i];
          q.t += dt;
          q.vy += GRAVITY * dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          q.rot += q.vr * dt;
          const ground = getGroundY(q.x) - 14;
          const onBox = q.vy > 0 && blocks.some((b) => b.alive && b.owner === q.owner && Math.abs(q.x - b.x) < b.w * 0.5 && q.y > b.y - b.h * 0.5 - 12 && q.y < b.y - b.h * 0.5 + 6);
          // (it drops about one box down the wall, so the blast still lands on the castle)
          if (!q.landT && (q.y >= ground || onBox || q.y - q.y0 > 50) && q.t > 0.12) {
            // lands: a dull bounce, a puff of dust, then it goes off
            q.landT = q.t;
            if (q.y > ground) q.y = ground;
            q.vy = -Math.abs(q.vy) * 0.25;
            q.vx *= 0.35;
            q.vr *= 0.4;
            trails.push({ x: q.x, y: q.y + 8, vx: 0, vy: -20, r: 8, maxR: 26, life: 0.5, maxLife: 0.5, isDust: true, color: dustColor() });
            sfx('hit_ground');
          }
          if (q.landT) { if (q.vy > 0) q.vy = 0; q.y = Math.min(q.y, ground); } // a small hop, then it sits
          if ((q.landT && q.t - q.landT > 0.28) || q.t > 0.95) {
            droppingDrums.splice(i, 1);
            applyExplosion(q.x, Math.min(ground, q.y), q.owner, q.cfg, q.vx, Math.max(60, q.vy));
            postImpactTimer = 0;
          }
        }
        for (const u of crewUnits) {
          if (u.alive || u.flung || u.carried || u.diedAt === undefined || nowSec - u.diedAt > 0.6) continue;
          u.flung = true;
          const ox = u.owner === 'player' ? playerX : enemyX;
          // mostly out to the front (towards the middle), sometimes over the back
          const away = (u.owner === 'player' ? 1 : -1) * (Math.random() < 0.65 ? 1 : -1);
          const edge = ox + away * (getHalfW(u.owner) + 45 + Math.random() * 40);
          const vx = Math.max(150, Math.abs(edge - u.x) / 0.95) * away;
          flungHeroes.push({ x: u.x, y: u.y - 6, vx, vy: -(470 + Math.random() * 110), rot: 0, vr: away * (6 + Math.random() * 4),
            crew: 'crew_' + u.ammo, flip: u.owner === 'enemy', size: heroDrawSize(u.owner), t: 0, landT: 0, fade: 1 });
        }
        for (let i = flungHeroes.length - 1; i >= 0; i--) {
          const q = flungHeroes[i];
          q.t += dt;
          if (q.landT) {
            // lies on the road a moment, then is gone
            q.fade = Math.max(0, 1 - (q.t - q.landT - 0.5) / 0.45);
            if (q.fade <= 0) flungHeroes.splice(i, 1);
            continue;
          }
          q.vy += 1300 * dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          q.rot += q.vr * dt;
          if (q.vy <= 0) continue;
          if (isWater()) {
            if (q.y >= getSurfaceY(q.x) - 4) {
              spawnSplash(q.x, 0.95);
              for (let k = 0; k < 10 && sparks.length < 130; k++) {
                const a = -Math.PI * (0.15 + Math.random() * 0.7);
                const sp = 160 + Math.random() * 200;
                sparks.push({ x: q.x, y: getSurfaceY(q.x), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5, maxLife: 0.5, color: k % 2 ? '#e0f2fe' : '#7dd3fc' });
              }
              flungHeroes.splice(i, 1);
            }
          } else {
            const ground = getGroundY(q.x) - q.size * 0.18;
            if (q.y >= ground) {
              q.y = ground;
              if (Math.abs(q.vy) > 260 && !q.bounced) {
                // one dull bounce
                q.bounced = true;
                q.vy = -q.vy * 0.3;
                q.vx *= 0.45;
                q.vr *= 0.4;
                trails.push({ x: q.x, y: q.y + q.size * 0.15, vx: 0, vy: -20, r: 8, maxR: 30, life: 0.55, maxLife: 0.55, isDust: true, color: dustColor() });
                sfx('hit_ground');
              } else {
                q.landT = q.t;
                q.rot = Math.sign(q.vx || 1) * Math.PI / 2;
              }
            }
          }
        }
        for (let i = pinnedShots.length - 1; i >= 0; i--) {
          const q = pinnedShots[i];
          q.t += dt;
          if (q.landed) continue; // (kept: its stone stays for the rest of the match)
          let down = false;
          if (q.mode === 'yank') {
            // hooked: first dragged along its floor towards the thrower, kicking up dust (slow at
            // first, then faster), out over the castle's edge; then it falls free and lands flat
            const DRAG = 0.8;
            if (q.t < DRAG) {
              const k = q.t / DRAG;
              const e = k * k * (3 - 2 * k);
              q.x = q.x0 + (q.pullX - q.x0) * e;
              q.y = q.y0 - Math.abs(Math.sin(q.t * 26)) * 3; // bumping along
              q.vy = -60;
              q.rot = -q.dir * (0.55 + Math.sin(q.t * 31) * 0.08); // leaning back, struggling
              if (sparks.length < 110 && Math.random() < 0.7) {
                sparks.push({ x: q.x, y: q.y + q.size * 0.4, vx: q.dir * (40 + Math.random() * 80), vy: -30 - Math.random() * 60, life: 0.35, maxLife: 0.35, color: Math.random() < 0.5 ? '#d6d3d1' : '#a8a29e' });
              }
              if (trails.length < 240 && Math.random() < 0.25) {
                trails.push({ x: q.x, y: q.y + q.size * 0.4, vx: q.dir * 20, vy: -20, r: 5, maxR: 16, life: 0.6, maxLife: 0.6, isDust: true, color: '#c9c2b8' });
              }
            } else {
              q.vy += 1500 * dt;
              q.y += q.vy * dt;
              q.x -= q.dir * 70 * dt;
              q.rot = Math.max(-1.5, Math.min(1.5, q.rot - q.dir * 3.2 * dt));
              const rest = getGroundY(q.x) - q.size * 0.2;
              if (q.y >= rest) {
                q.y = rest;
                q.rot = -q.dir * 1.5;
                down = true;
              }
            }
          } else {
            const k = Math.min(1, q.t / PIN_FLY);
            const e = 1 - Math.pow(1 - k, 3);
            q.x = q.x0 + q.dir * PIN_DIST * e;
            q.y = q.y0 + Math.tan(q.ang) * q.dir * PIN_DIST * e * 0.5 - Math.sin(k * Math.PI) * 10;
            q.rot = q.dir * k * 1.3;
            down = k >= 1;
          }
          if (down) {
            q.landed = true;
            q.landT = q.t;
            screenShake = Math.max(screenShake, q.mode === 'yank' ? 7 : 5);
            spawnDebris(q.x, q.y + (q.mode === 'yank' ? q.size * 0.2 : 0), q.mode === 'yank' ? '#a8a29e' : '#94a3b8', q.mode === 'yank' ? 10 : 7, 0, -1);
            if (q.mode === 'yank') sfx('hit_ground');
          }
        }
        for (let i = lavaFuses.length - 1; i >= 0; i--) {
          const f = lavaFuses[i];
          f.t += dt;
          if (f.t >= LAVA_FUSE) {
            lavaFuses.splice(i, 1);
            applyExplosion(f.x, f.y, f.owner, f.cfg, f.vx, f.vy);
            postImpactTimer = 0;
          }
        }

        if (introTimer > 0) {
          const introWas = introTimer;
          introTimer = Math.max(0, introTimer - simDt);
          if (!practiceMode && blocks.length > 0) countdownTick(introWas, introTimer);
          if (!introVsSent && introTimer <= INTRO_HOLD && blocks.length > 0) {
            introVsSent = true;
            screenShake = Math.max(screenShake, 5);
            postToRN({ type: 'INTRO_VS' });
          }
          if (introTimer === 0 && blocks.length > 0 && !winner) {
            sfx('round_start');
            prepareHero(selectedAmmo);
            if (turn === 'enemy') {
              call('ENEMY FIRST!', false, { slot: 'wave', size: 0.7, life: 1.2 });
              setTimeout(fireAIShot, 1100);
            }
          }
        }
        if (shootAnimTimer > 0) shootAnimTimer = Math.max(0, shootAnimTimer - simDt);
        // +1 ring sweeps up to the top and down to the road and back (~5.5 s a round trip)
        if (crate && !crate.used) {
          const slow = isAiming || projectiles.length > 0;
          crate.phase += simDt * 1.15 * (pendingShot ? THROW_RING : slow ? 0.4 : 1);
          crate.y = crate.baseY + Math.sin(crate.phase) * crate.amp;
        }
        if (portal && !portal.used && portal.baseY !== undefined) {
          // Slows down while you aim and while a shot is flying, so a well-timed shot connects.
          const slow = isAiming || projectiles.length > 0;
          portal.phase += simDt * 1.15 * (pendingShot ? THROW_RING : slow ? 0.4 : 1);
          portal.y = portal.baseY + Math.sin(portal.phase) * portal.amp;
        }
        if (throwHold > 0) throwHold = Math.max(0, throwHold - simDt);
        if (enemyWind && (turn !== 'enemy' || winner || isResolvingShot)) enemyWind = null;
        if (enemyWind && (enemyWind.t += simDt) >= ENEMY_WIND_T) {
          const w = enemyWind;
          enemyWind = null;
          fireProjectile('enemy', w.ammo, w.angle, w.power);
        }
        if (pendingShot) {
          pendingShot.at -= simDt;
          if (pendingShot.at <= 0) launchPendingShot();
        }
        if (enemyShootAnimTimer > 0) enemyShootAnimTimer = Math.max(0, enemyShootAnimTimer - simDt);
        playerRecoilX *= Math.pow(0.002, dt);
        enemyRecoilX *= Math.pow(0.002, dt);
        camPunch *= Math.pow(0.0006, dt);
        if (Math.abs(camPunch) < 0.0005) camPunch = 0;
        shakeTime += dt;

        // 28s Turn Countdown during Player's turn
        if (turn === 'player' && !isResolvingShot && !winner && introTimer <= 0 && !practiceMode) {
          turnTimer -= dt;
          const sec = Math.max(0, Math.ceil(turnTimer));
          if (sec !== lastSentSec) {
            lastSentSec = sec;
            syncStateToRN();
          }
          if (turnTimer <= 0) {
            isAiming = false;
            aimGesturePending = false;
            aimHadDragged = false;
            aimCancelActive = false;
            postToRN({ type: 'AIM_UPDATE', angleDeg: Math.round((aimAngleRad * 180) / Math.PI), powerPct: Math.round(aimPower * 100), isAiming: false });
            thawSide('player');
            turn = 'enemy';
            sfx('back');
            if (turn === firstTurn && !nextRound()) return;
            syncStateToRN();
            setTimeout(fireAIShot, 700);
          }
        }

        const canMove = turn === 'player' && !isResolvingShot && !winner && introTimer <= 0 && moveFuel > 0.01;
        // At the end of the way: the wheels stop too, and a word says why
        const limits = moveDir !== 0 && canMove ? driveLimits() : null;
        const stopped = !!limits && (moveDir > 0 ? playerX >= limits.front - 0.5 : playerX <= limits.back + 0.5);
        if (stopped) {
          if (Math.abs(smoothVelocity) > 0.3) { screenShake = Math.max(screenShake, 3); shakeTime = 0; }
          if (smoothVelocity * moveDir > 0) smoothVelocity = 0;
          tellStop(moveDir < 0 ? 'back' : limits.tooClose ? 'foe' : 'map');
        }
        const targetVel = canMove && !stopped ? moveDir : 0;
        if (!canMove) moveDir = 0;

        // Start / brake dust bursts so movement feels weighty
        if (moveDir !== 0 && lastMoveDir === 0 && canMove) {
          spawnDustBurst(playerX, moveDir > 0 ? -1 : 1, 6, 1.0);
        } else if (moveDir === 0 && lastMoveDir !== 0 && Math.abs(smoothVelocity) > 0.5) {
          spawnDustBurst(playerX, lastMoveDir > 0 ? 1 : -1, 5, 0.8);
          screenShake = Math.max(screenShake, 1.5);
          shakeTime = 0;
        }
        lastMoveDir = moveDir;

        // Picks up speed slowly, then cruises (a heavier castle takes longer); it brakes a
        // little quicker than it speeds up, and a change of direction brakes first.
        {
          const ramp = driveRampSec(castleSpeedMult);
          const braking = targetVel === 0 || Math.sign(targetVel) !== Math.sign(smoothVelocity);
          const step = dt / (braking ? ramp * 0.6 : ramp);
          const d = targetVel - smoothVelocity;
          smoothVelocity += Math.sign(d) * Math.min(Math.abs(d), step);
        }
        if (Math.abs(smoothVelocity) < 0.004 && targetVel === 0) smoothVelocity = 0;

        // Body lean: tilts into acceleration and settles back while cruising
        const accel = targetVel - smoothVelocity;
        const targetTilt = Math.abs(smoothVelocity) > 0.03 || Math.abs(accel) > 0.05
          ? smoothVelocity * 0.016 + accel * 0.03
          : 0;
        bodyTilt += (targetTilt - bodyTilt) * Math.min(1, dt * 9);

        if (Math.abs(smoothVelocity) > 0.004) {
          const prevX = playerX;
          // Reverse a set distance behind the starting spot, forward up to the stop line (and only
          // while fuel lasts); the backdrop is mirrored past the left edge, so there is road behind.
          const ends = driveLimits();
          playerX = Math.max(ends.back, Math.min(ends.front, playerX + smoothVelocity * 155 * castleSpeedMult * dt));
          if (Math.abs(playerX - prevX) > 0.005) {
            wheelSpin += smoothVelocity * castleSpeedMult * dt * 8;
            moveFuel = Math.max(0, moveFuel - Math.abs(smoothVelocity) * dt * FUEL_BURN);
            if (moveFuel <= 0.01 && moveDir !== 0) tellStop('fuel');
            const fuelPct = Math.round(moveFuel * 100);
            if (Math.abs(fuelPct - lastFuelSent) >= 3 || fuelPct === 0) {
              lastFuelSent = fuelPct;
              syncStateToRN();
            }
            syncCastlePositions();
          }
          if (Math.abs(smoothVelocity) > 0.1) {
            dustTimer += dt;
            if (dustTimer > 0.055) {
              dustTimer = 0;
              const rearSign = smoothVelocity > 0 ? -1 : 1;
              const col = dustColor();
              for (const off of [96, 140]) {
                const dxp = playerX + rearSign * off;
                trails.push({
                  x: dxp,
                  y: getSurfaceY(dxp) - 3,
                  vx: rearSign * (36 + Math.random() * 34),
                  vy: -16 - Math.random() * 24,
                  r: 5 + Math.random() * 3,
                  maxR: 14 + Math.random() * 8,
                  color: col,
                  life: 0.55,
                  maxLife: 0.55,
                  isDust: true,
                });
              }
              // tiny kicked-up grit
              if (sparks.length < 110 && Math.random() < 0.5) {
                const gx = playerX + rearSign * (110 + Math.random() * 40);
                sparks.push({
                  x: gx,
                  y: getSurfaceY(gx) - 4,
                  vx: rearSign * (60 + Math.random() * 80),
                  vy: -80 - Math.random() * 70,
                  life: 0.28,
                  maxLife: 0.28,
                  color: isWater() ? '#e0fbff' : '#a8a29e',
                });
              }
            }
          }
        }

        // --- NEW: smooth animated enemy repositioning (no more teleporting) ---
        {
          const diff = enemyTargetX - enemyX;
          const moving = Math.abs(diff) > 0.5 && !winner;
          const stepDir = moving ? Math.sign(diff) : 0;
          // the same slow start as yours, easing off as it nears the spot
          const eSpeed = 95 * enemySpeedMult;
          const ramp = driveRampSec(enemySpeedMult);
          const brakeDist = Math.max(4, eSpeed * ramp * 0.35);
          const want = moving ? stepDir * Math.min(1, Math.abs(diff) / brakeDist) : 0;
          const dv = want - enemyVel;
          enemyVel += Math.sign(dv) * Math.min(Math.abs(dv), dt / ramp);
          if (!moving && Math.abs(enemyVel) < 0.01) enemyVel = 0;
          if (moving) {
            enemyX += stepDir * Math.min(Math.abs(diff), Math.max(0.15, Math.abs(enemyVel)) * eSpeed * dt);
            enemyWheelSpin += stepDir * dt * 8;
            syncCastlePositions();
            enemyDustTimer += dt;
            if (enemyDustTimer > 0.07) {
              enemyDustTimer = 0;
              spawnDustBurst(enemyX, -stepDir, 2, 0.8);
            }
          }
        }

        // Engine rumble while either rig is driving
        {
          const pv = Math.abs(smoothVelocity);
          const ev = Math.abs(enemyVel);
          const driving = !winner && blocks.length > 0 && (pv > 0.08 || ev > 0.08);
          setRigSound(driving, Math.max(pv, ev * 0.7));
        }

        {
          const steady = turn === 'player' && (isAiming || pendingShot) ? 0 : 1;
          floatCalm.player += (steady - floatCalm.player) * Math.min(1, dt * 7);
        }
        updateWave(dt);
        updateZone(dt);
        playerRock *= Math.pow(0.04, dt);
        enemyRock *= Math.pow(0.04, dt);
        // Shake fades out quickly and steadily (about 0.6 s from the biggest hit),
        // instead of a long exponential buzz.
        screenShake = Math.max(0, screenShake - dt * (8 + screenShake * 1.2));

        // Update projectiles
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i];
          if (p.strike) {
            const S = p.strike;
            S.t += dt;
            if (S.t < S.hold) continue;
            p.strike = null;
            p.struckAt = { x: S.x, y: S.y, rest: S.rest };
            if (S.hero) S.hero.directAt = nowSec;
            if (!landShot(p, true, S.box, S.hero, S.ground)) projectiles.splice(i, 1);
            continue;
          }
          p.age += dt;
          p.vy += GRAVITY * (p.gk || 1) * dt;
          // try of a pin hero: once the shot is anywhere near the opened-up hero, it homes in on it
          if (practiceMode && tryTarget && tryTarget.alive && PIN_HERO[p.cfg.id] && p.owner === 'player') {
            const hx = tryTarget.x - p.x, hy = tryTarget.y - p.y, d = Math.hypot(hx, hy);
            // near it, or anywhere above / short of it once the shot is coming down: a high lob
            // or a weak throw still reaches the hero
            if (p.homing || (hx / 320) ** 2 + (hy / 280) ** 2 < 1 || (p.vy > 0 && Math.abs(hx) < 650)) {
              p.homing = true;
              const sp = Math.max(700, Math.hypot(p.vx, p.vy));
              const k = Math.min(1, dt * 9);
              p.vx += ((hx / (d || 1)) * sp - p.vx) * k;
              p.vy += ((hy / (d || 1)) * sp - p.vy) * k;
            }
          }
          p.x += p.vx * dt;
          // (the half step keeps it exactly on the drawn aim line, however slow the phone's frames are)
          p.y += p.vy * dt - 0.5 * GRAVITY * (p.gk || 1) * dt * dt;

          // Sky drop: up out of the picture, then straight down on its mark.
          if (p.rising) {
            if (p.y < -170) {
              p.rising = false;
              p.x = p.skyX;
              p.vx = 0;
              p.vy = 620;
              p.gk = 0.9;
            }
          } else if (p.splitAt && p.age >= p.splitAt) {
            const piece = { ...p.cfg, damage: Math.round(p.cfg.damage * THROW_X.shard), blastPx: Math.max(58, p.cfg.blastRadius * 52 * 0.7) };
            for (const [kx, vy] of SHARDS) projectiles.push({ ...p, cfg: piece, splitAt: 0, size: 0.68, vx: p.vx * kx, vy: p.vy + vy, trailTimer: 0 });
            const pumpkin = p.cfg.id === 'pumpkin_scarecrow';
            trails.push({ x: p.x, y: p.y, r: 8, maxR: pumpkin ? 64 : 54, color: pumpkin ? 'rgba(251,146,60,0.95)' : 'rgba(244,114,182,0.95)', life: 0.35, maxLife: 0.35, isRing: true });
            for (let k = 0; k < (pumpkin ? 14 : 8); k++) sparks.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 460, vy: (Math.random() - 0.5) * 460, life: 0.3, maxLife: 0.3, color: pumpkin ? (k % 3 === 0 ? '#fde68a' : k % 3 === 1 ? '#f97316' : '#fef3c7') : '#fbcfe8' });
            if (pumpkin) {
              // the shell cracks open: orange rind bits, seeds and a puff of eerie green smoke
              spawnDebris(p.x, p.y, '#ea580c', 6, Math.sign(p.vx) || 1, -1);
              trails.push({ x: p.x, y: p.y, vx: 0, vy: -30, r: 10, maxR: 40, life: 0.55, maxLife: 0.55, isSmoke: true, color: 'rgba(134,239,172,0.55)' });
              sfx('wall_wood');
            }
            projectiles.splice(i, 1);
            continue;
          } else if (p.bounces > 0 && p.vy > 0 && p.y >= getSurfaceY(p.x) - 10) {
            p.bounces--;
            p.y = getSurfaceY(p.x) - 10;
            [p.vx, p.vy] = bounceV(p.vx, p.vy);
            p.cfg = { ...p.cfg, damage: Math.round(p.cfg.damage * THROW_X.bounceBonus) };
            spawnDebris(p.x, p.y, '#a8a29e', 5, 0, -1);
            sfx('hit_ground');
            trails.push({ x: p.x, y: p.y, r: 8, maxR: 46, color: 'rgba(253,186,116,0.95)', life: 0.35, maxLife: 0.35, isRing: true });
          }

          if (p.bounces !== undefined && !p.climbing && !p.splashed) {
            const low = getLowBox(p.targetOwner);
            const dir = p.targetOwner === 'enemy' ? 1 : -1;
            if (low && meetsHull(low, dir, p.x - p.vx * dt, p.x, p.y)) {
              p.climbing = true;
              p.bounces = 0;
              p.x = low.x - dir * low.w * 0.5;
              p.vx = dir * 25;
              p.vy = -Math.sqrt(2 * GRAVITY * (p.y - low.y + 40));
              sfx('drop');
              for (let k = 0; k < 6; k++) sparks.push({ x: p.x, y: p.y, vx: -dir * Math.random() * 260, vy: (Math.random() - 0.7) * 320, life: 0.28, maxLife: 0.28, color: '#fde68a' });
            }
          }

          // Meteor crate: the shot breaks it and flies on.
          if (crate && !crate.used && !p.meteor && !p.rising && Math.abs(p.x - crate.x) < CRATE_HIT && Math.abs(p.y - crate.y) < CRATE_HIT) breakCrate(p);

          // Green +1 Portal Ring duplication!
          if (portal && !portal.used && Math.abs(p.x - portal.x) < PORTAL_RX + 14 && Math.abs(p.y - portal.y) < PORTAL_RY + 4) {
            portal.used = true;
            sfx('portal');
            floatText({ x: portal.x, y: portal.y - 40, text: '+1!', color: '#B6FF3C', life: 1.0, maxLife: 1.0 });
            trails.push({ x: portal.x, y: portal.y, r: 20, maxR: 90, color: 'rgba(160,240,60,0.95)', life: 0.45, maxLife: 0.45, isRing: true });
            projectiles.push({
              ...p,
              y: p.y - 26,
              vy: p.vy - 95,
              age: p.age,
              trailTimer: 0,
            });
          }

          p.trailTimer += dt;
          if (!p.splashed) fxTail(p);
          if (p.trailTimer > 0.016 && !p.splashed) {
            p.trailTimer = 0;
            if (p.cfg.cannon) {
              // cannon shell: a grey smoke wake that puffs up and fades
              trails.push({ x: p.x - p.vx * 0.01, y: p.y - p.vy * 0.01, vx: -p.vx * 0.03, vy: -18, r: 6, maxR: 16 + Math.random() * 6, life: 0.55, maxLife: 0.55, isSmoke: true });
            } else fxWake(p);
          }

          if (!p.splashed && isWater() && p.y >= getSurfaceY(p.x)) {
            p.splashed = true;
            spawnSplash(p.x, 1);
          }
          let hit = false;
          const groundAtP = getGroundY(p.x);
          let struckBox = null;
          let struckHero = null;
          // A piercing shot has to get clear of the wall it broke through before it can hit again.
          const inWall = p.from && Math.hypot(p.x - p.from.x, p.y - p.from.y) < 22;
          const clearOfWall = !p.from || Math.hypot(p.x - p.from.x, p.y - p.from.y) > 58;
          if (p.rising || inWall) hit = false;
          else if (p.y >= groundAtP - 8) hit = true;
          else if (p.targetOwner === 'player' && playerShieldActive && p.x < playerX + 215 && p.x > playerX + 110 && p.y > 260) {
            hit = true;
          } else if (p.targetOwner === 'enemy' && enemyShieldActive && p.x > enemyX - 215 && p.x < enemyX - 110 && p.y > 260) {
            hit = true;
          } else {
            // A castle rocking on a wave: the shot is checked against where its walls are now.
            const flyX = p.x, flyY = p.y;
            if (riding(p.targetOwner) && Math.abs(p.x - (p.targetOwner === 'player' ? playerX : enemyX)) < 320) {
              const q = rideFrom(p.targetOwner, p.x, p.y);
              p.x = q.x;
              p.y = q.y;
            }
            const rigDeckY = isTeamWarRig(p.targetOwner) ? getRigDeckWorldY(p.targetOwner, p.x) : Infinity;
            for (const b of blocks) {
              if (!b.alive || b.owner !== p.targetOwner || !clearOfWall || (p.cfg.skip && p.cfg.skip.has(b))) continue;
              if (p.y > rigDeckY) continue;
              // (a sky drop crashes into the top of the box before it goes off)
              if (p.skyX === undefined ? !(isTeamWarRig(b.owner) && !isRigBox(b)) && touchesBlock(b, p.x, p.y) : Math.abs(p.x - b.x) < b.w * 0.52 + 12 && Math.abs(p.y - b.y) < b.h * (b.bricks ? 0.52 : 0.25) && frontNear(b, p.x, p.y, SHOT_R)) {
                hit = true;
                struckBox = b;
                break;
              }
            }
            // A tower's roof, a wing's far end or a top box's battlement reach past the box-sized
            // hit area: a shot on that art hits the nearest piece it belongs to.
            if (!hit && p.skyX === undefined && clearOfWall && isTeamWarRig(p.targetOwner) && p.y <= rigDeckY) {
              let best = null, bd = Infinity;
              for (const b of blocks) {
                if (!b.alive || b.owner !== p.targetOwner || (p.cfg.skip && p.cfg.skip.has(b))) continue;
                if (!touchesBlock(b, p.x, p.y)) continue;
                const d = Math.hypot(p.x - b.x, p.y - b.y);
                if (d < bd) { bd = d; best = b; }
              }
              if (best) { hit = true; struckBox = best; }
            }
            if (!hit) {
              for (const u of crewUnits) {
                if (!u.alive || u.owner !== p.targetOwner) continue;
                if (Math.abs(p.x - u.x) < 28 && Math.abs(p.y - u.y) < 32 && (p.cfg.through || heroOpen(u))) {
                  hit = true;
                  struckHero = u;
                  u.directAt = nowSec;
                  break;
                }
              }
            }
            if (!hit) { p.x = flyX; p.y = flyY; }
          }

          // It really lands first: it is seen against the wall (or in the ground) before anything happens.
          if (hit && startStrike(p, struckBox, struckHero, groundAtP)) continue;

          if (hit || p.age > 4.0 || p.x < -100 || p.x > WORLD_W + 100) {
            if (!landShot(p, hit, struckBox, struckHero, groundAtP)) projectiles.splice(i, 1);
          }
        }
        updateSpent(dt);

        // Turn resolution: wait until explosion & exterior damage settle before switching turn!
        if (isResolvingShot) {
          resolveTimer += dt;
          if (projectiles.length === 0 && !pendingShot) {
            postImpactTimer += dt;
          }
          if ((projectiles.length === 0 && burstQueue.length === 0 && !pendingShot && explosions.length === 0 && carves.length === 0 && !anyBurning() && fishLeaps.length === 0 && lavaFuses.length === 0 && stickyBombs.length === 0 && droppingDrums.length === 0 && tidalSurges.length === 0 && krakenHits.length === 0 && shoves.length === 0 && flungHeroes.length === 0 && sway.player.t > 1.4 && sway.enemy.t > 1.4 && !pinnedShots.some((q) => !q.landed || q.t - q.landT < 1.1) && carveClock - lastCarveAt > 0.7 && postImpactTimer >= resolveHold && resolveTimer > 1.0 || resolveTimer > RESOLVE_MAX_SECS) && !sagStep(turn === 'player' ? 'enemy' : 'player')) {
            resolveHold = 0.9;
            isResolvingShot = false;
            // the view stays on the whole side for a moment before it closes in on the next turn
            turnSettle = TURN_SETTLE_SECS;
            burnTick();
            syncStateToRN();
            if (practiceMode) {
              // the one throw has played out: the app starts the try again
              if (!practiceShotDone) {
                practiceShotDone = true;
                postToRN({ type: 'PRACTICE_DONE' });
              }
            } else if (!winner) {
              heroFocus = false;
              thawSide(turn);
              turn = turn === 'player' ? 'enemy' : 'player';
              // (safety: a side with every living hero frozen is let off, it never loses its turn)
              if (!crewUnits.some((u) => u.alive && u.owner === turn && !u.frozen)) thawSide(turn);
              if (turn === 'player' && !hasPlayerAmmo(selectedAmmo)) selectedAmmo = pickFallbackPlayerAmmo();
              // Both sides have thrown: the next round, or after the last one the end of the match.
              if (turn === firstTurn && !nextRound()) return;
              if (turn === 'player') {
                turnTimer = 28;
                lastSentSec = 28;
                moveFuel = 1.0;
                lastFuelSent = 100;
                // Spawn the +1 power-up on even rounds
                if (round % 2 === 0) {
                  // Sweeps the whole height: from up under the top HUD down to just above the road.
                  const yTop = 130 + PORTAL_RY;
                  const yLow = getSurfaceY(WORLD_W * 0.5) - PORTAL_RY - 8;
                  const baseY = (yTop + yLow) / 2;
                  const power = { x: WORLD_W * 0.5, y: baseY, baseY, amp: Math.max(20, (yLow - yTop) / 2), phase: Math.random() * 6.28, used: false, born: nowSec };
                  // the +1 portal or the meteor crate, never both
                  if (Math.random() < 0.5) { portal = power; crate = null; }
                  else { crate = power; portal = null; }
                } else { portal = null; crate = null; }
                sfx('turn');
                prepareHero(selectedAmmo);
              } else {
                sfxPrepare(crewUnits.filter((u) => u.alive && u.owner === 'enemy').slice(0, 5).map((u) => shotSound(u.ammo)));
              }
              syncStateToRN();
              if (turn === 'enemy') setTimeout(fireAIShot, 800);
            }
          }
        }

        // A side's own close-up: a castle fills the screen; a tank, all its boxes, its tracks and a
        // little road, top to bottom (only the tips of the tallest towers may slip under the top HUD).
        function closeUp(team) {
          const cx = team === 'player' ? playerX : enemyX;
          if (!isTeamWarRig(team)) {
            // As close as it can be with the head of the highest hero still under the top HUD.
            const head = Math.min(CAMERA_FOCUS_Y, ...crewUnits.filter((u) => u.owner === team).map((u) => u.y + 15 - heroDrawSize(team)));
            // (the HUD grows with the screen on tablets, up to 1.55x, as in responsive.ts)
            const hudK = Math.max(1, Math.min(1.55, window.innerWidth / 844, window.innerHeight / 390));
            const room = CAMERA_FOCUS_Y - (46 * hudK - viewOffsetY) / viewScale;
            const zoom = Math.max(1.2, Math.min(2.0, room / Math.max(1, CAMERA_FOCUS_Y - head)));
            // A low castle is lifted, so its lowest heroes stand above the hero cards and the finger
            // has room to pull down (as far as the top HUD and the water in front allow).
            const visBottom = (window.innerHeight - viewOffsetY) / viewScale;
            const feet = Math.max(0, ...crewUnits.filter((u) => u.owner === team).map((u) => u.y));
            const lift = Math.min(
              feet - (visBottom - (92 * hudK) / viewScale - CAMERA_FOCUS_Y) / zoom - CAMERA_FOCUS_Y,
              head + room / zoom - CAMERA_FOCUS_Y,
              getSurfaceY(cx) + OVERVIEW_WATER - (visBottom - CAMERA_FOCUS_Y) / zoom - CAMERA_FOCUS_Y,
            );
            return { x: cx + (team === 'player' ? 60 : -60), y: CAMERA_FOCUS_Y + Math.max(0, lift), zoom, rig: false };
          }
          const { rigH, rigW } = getRigDims(team);
          const visH = (window.innerHeight - 30) / viewScale; // (under the top HUD)
          return { x: cx, zoom: Math.max(1.3, Math.min(2.6, (visH * 0.97) / (rigH + 16), WORLD_W / (rigW + 40))), rig: true };
        }
        // Camera Flow:
        // 1. Intro (introTimer > 0): Wide 1.0x showing both boats rolling in (no blackout!)
        // 2. Player turn (idle/choosing): Focus on player's boat for hero selection.
        // 3. Player aiming (dragging): Zoom out so BOTH boats are visible to aim!
        // 4. Firing: Follow projectile toward target!
        // 5. Landed: the side that was hit, until it has finished coming apart.
        // 6. Enemy turn: the same close-up on the enemy, which aims and throws from there.
        let targetCamX = WORLD_W * 0.5;
        let targetCamZoom = 0.92;
        let rigFocusCam = false;
        let camFocus = 'player'; // whose castle / tank a close-up is on
        let teamFrame = null; // one side framed whole (its own camera height too)
        let turnCamY; // camera height of your own turn's castle view
        let heroCam = null; // world point of the picked hero the camera closes in on
        const throwBy = pendingShot ? pendingShot.owner : enemyWind ? 'enemy' : throwTeam;
        const throwing = pendingShot || enemyWind || (throwHold > 0 && projectiles.length > 0)
          ? (throwBy === 'enemy' ? enemyOnShow() : shooterOf('player')) : null;
        // an enemy throwing from behind its wall: the view stays on its whole castle / tank
        const hiddenThrow = !throwing && !!(pendingShot || enemyWind) && throwBy === 'enemy';
        if (heroFocus && (turn !== 'player' || isResolvingShot || practiceShotDone || winner || pendingShot || projectiles.length > 0 || (isAiming && aimHadDragged))) heroFocus = false;
        // Intro: both sides whole, the same distance from the middle of the screen, from the
        // moment they drive in until the first turn (castles and tanks alike).
        const introFrame = introTimer > 0 && !winner && blocks.length > 0 ? getOverviewFrame() : null;
        introK += ((introFrame ? 1 : 0) - introK) * Math.min(1, dt * 6);
        if (introFrame) {
          targetCamX = introFrame.x;
          targetCamZoom = introFrame.zoom;
        }
        if (winner) forceOverview = false; // the result view has its own framing
        const overview = forceOverview && introTimer <= 0 ? getOverviewFrame() : null;
        overviewK += ((overview ? 1 : 0) - overviewK) * Math.min(1, dt * 6);
        if (overview) {
          targetCamX = overview.x;
          targetCamZoom = overview.zoom;
        }
        if (!forceOverview && introTimer <= 0) {
          if (winner) {
            // Result view always frames the player's own side in the left half:
            // the winning rig on victory, the burning wreck on defeat.
            targetCamX = playerX + 210;
            targetCamZoom = 1.25; // (a victory has its own framing further down)
            if (winner === 'enemy' && lossShow > 0) {
              // beaten: the winning enemy side first, whole, while it celebrates
              camFocus = 'enemy';
              teamFrame = getOverviewFrame('enemy');
              targetCamX = teamFrame.x;
              targetCamZoom = teamFrame.zoom;
              rigFocusCam = isTeamWarRig('enemy');
            }
            if (Math.random() < dt * 9) {
              if (winner === 'enemy' && lossShow <= 0) {
                // Soft rising smoke & tiny sparks from the wrecked boat deck fires
                const src = defeatFires && defeatFires.length ? defeatFires[Math.floor(Math.random() * defeatFires.length)] : null;
                const fx = playerX + (src ? src.x + (Math.random() - 0.5) * src.w * 0.6 : 0);
                const fy = getRestPose(playerX, 'player').y + (src ? src.y - src.h * 0.8 : -200);
                trails.push({
                  x: fx,
                  y: fy,
                  vx: (Math.random() - 0.5) * 22,
                  vy: -52 - Math.random() * 35,
                  r: 14,
                  maxR: 38,
                  life: 0.95,
                  maxLife: 0.95,
                  isSmoke: true,
                });
                if (Math.random() < 0.45 && sparks.length < 110) {
                  sparks.push({
                    x: fx,
                    y: fy + 8,
                    vx: (Math.random() - 0.5) * 55,
                    vy: -130 - Math.random() * 90,
                    life: 0.5 + Math.random() * 0.35,
                    maxLife: 0.85,
                    color: Math.random() < 0.5 ? '#fde047' : '#fb923c',
                  });
                }
              }
            }
          } else if (throwing) {
            // On the thrower: from the swing (an enemy: from lifting its object) until just after
            // the shot has left. A little ahead of it, so the shot has room to fly into.
            const at = rideTo(throwBy, throwing.x, throwing.y);
            targetCamX = at.x + (throwBy === 'player' ? 130 : -130);
            targetCamZoom = isTeamWarRig(throwBy) ? 1.75 : 1.65;
            heroCam = { x: at.x, y: at.y - heroDrawSize(throwBy) * 0.6, team: throwBy };
            camFocus = throwBy;
            rigFocusCam = true;
          } else if (projectiles.length > 0) {
            // (all of them: following only the first one made the view jump when it landed)
            targetCamX = projectiles.reduce((a, q) => a + q.x + (q.strike ? 0 : q.vx * 0.1), 0) / projectiles.length;
            targetCamZoom = 1.1;
          } else if (!hiddenThrow && (isResolvingShot || practiceShotDone || (turnSettle > 0 && turn === 'player' && !isAiming && !heroFocus && moveDir === 0))) {
            // Stay on the castle / tank that was hit, WHOLE, until it has finished coming apart
            // (and a moment after): no close-up while the blast and the pieces are still flying.
            // (a try stays there until it starts over; only then does the camera go to your hero)
            const hitTeam = isResolvingShot || practiceShotDone ? (turn === 'player' ? 'enemy' : 'player') : 'player';
            camFocus = hitTeam;
            teamFrame = getOverviewFrame(hitTeam);
            targetCamX = teamFrame.x;
            targetCamZoom = teamFrame.zoom;
            rigFocusCam = isTeamWarRig(hitTeam);
          } else if (turn === 'player' && moveDir !== 0) {
            // look slightly ahead of the direction of travel
            targetCamX = WORLD_W * 0.5 + smoothVelocity * 40;
            targetCamZoom = 0.92;
          } else if (turn === 'player' && (!isAiming || !aimHadDragged)) {
            const c = closeUp('player');
            targetCamX = c.x;
            targetCamZoom = c.zoom;
            turnCamY = c.y;
            rigFocusCam = c.rig;
            // Your 2X zone is on: the view takes it in too.
            if (zone && zone.team === 'player' && !zone.done && !heroFocus) {
              const half = getHalfW('player');
              const zl = Math.min(playerX - half, zone.x - zone.half) - 20, zr = Math.max(playerX + half, zone.x + zone.half) + 45;
              targetCamZoom = Math.min(targetCamZoom, WORLD_W / (zr - zl));
              targetCamX = (zl + zr) / 2;
            }
            const picked = heroFocus ? crewUnits.find((q) => q.alive && q.owner === 'player' && q.ammo === selectedAmmo) : null;
            if (picked) {
              // Close-up on the hero you just picked (castle or tank alike).
              targetCamZoom = Math.min(3.0, targetCamZoom * 1.4);
              targetCamX = picked.x;
              heroCam = { x: picked.x, y: picked.y - heroDrawSize('player') * 0.45 };
              rigFocusCam = true;
            }
          } else if (turn === 'enemy') {
            // The enemy's turn: its own castle / tank close up, mirrored from yours.
            // The enemy's turn: its whole castle / tank in view (not the close-up of your own turn).
            camFocus = 'enemy';
            teamFrame = getOverviewFrame('enemy');
            targetCamX = teamFrame.x;
            targetCamZoom = teamFrame.zoom;
            rigFocusCam = isTeamWarRig('enemy');
            // While it drives (into its zone, or a short step), the view rides along with it:
            // the frame above is its whole castle / tank where it is now.
            const enemyDriving = Math.abs(enemyTargetX - enemyX) > 0.5 || Math.abs(enemyVel) > 0.05;
            // its 2X zone is on (and it is not driving): that comes into view too
            if (zone && zone.team === 'enemy' && !zone.done && !enemyDriving) {
              const half = getHalfW('enemy');
              const zl = Math.min(enemyX - half, zone.x - zone.half) - 45, zr = Math.max(enemyX + half, zone.x + zone.half) + 20;
              targetCamZoom = Math.min(targetCamZoom, WORLD_W / (zr - zl));
              targetCamX = (zl + zr) / 2;
            }
          }
        }
        // The hit itself is seen from close by; the whole castle / tank comes back right after.
        // (but not before the throw itself has been seen: at close range the hit is near at once)
        const spot = hitSpot(dt) && !throwing ? hitView || hitSpot(0) : null;
        if (spot && !killCam && !winner && !overview && !introFrame) {
          targetCamZoom = Math.max(1.6, Math.min(2, getOverviewFrame(spot.team).zoom * 1.5));
          targetCamX = spot.x + (spot.team === 'enemy' ? 30 : -30);
          heroCam = { x: spot.x, y: spot.y, team: spot.team };
          camFocus = spot.team;
          rigFocusCam = isTeamWarRig(spot.team);
          teamFrame = null;
        }
        if (killCam && !winner) {
          targetCamX = killCam.x;
          targetCamZoom = Math.max(targetCamZoom, 1.55);
        }
        targetCamZoom += camPunch;
        // Every change of view starts gently instead of with a jerk.
        if (!isResolvingShot && turnSettle > 0) turnSettle = Math.max(0, turnSettle - dt);
        const settling = !isResolvingShot && turnSettle > 0 && turn === 'player' && !isAiming && !heroFocus && moveDir === 0;
        const camMode = introFrame ? 'in' : overview ? 'all' : spot ? 'strike' : throwing ? 'throw' : projectiles.length > 0 ? 'shot' : hiddenThrow ? turn : isResolvingShot || practiceShotDone || settling ? 'hit' : moveDir !== 0 ? 'move' : isAiming ? 'aim' : heroCam ? 'hero' : turn;
        if (camMode !== camModeWas) {
          // from the whole side after a hit into a turn's close-up: a slow, soft glide
          camEaseSecs = camModeWas === 'hit' && camMode === turn ? 1.1 : camMode === 'strike' ? 0.12 : camMode === 'throw' ? 0.15 : camModeWas === 'throw' ? 0.2 : 0.4;
          camModeWas = camMode;
          camEase = 0;
        }
        camEase = Math.min(1, camEase + dt / camEaseSecs);
        const camRate = (camEaseSecs > 0.5 ? 0.12 : 0.3) + (camEaseSecs > 0.5 ? 0.88 : 0.7) * camEase * camEase * (3 - 2 * camEase);
        const resultMode = !!winner && !forceOverview && introTimer <= 0 && !(winner === 'enemy' && lossShow > 0);
        if (resultMode) {
          if (!resultTween) resultTween = { t: 0, k: 0, x0: camX, y0: camY, z0: camZoom };
          resultTween.t += Math.min(dt, 1 / 30);
          const u = Math.min(1, resultTween.t / RESULT_CAM_T);
          resultTween.k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
          camZoom = resultTween.z0 + (targetCamZoom - resultTween.z0) * resultTween.k;
        } else {
          resultTween = null;
          camZoom += (targetCamZoom - camZoom) * Math.min(1, (killCam ? realDt * 1.6 : dt) * 5.5 * camRate);
        }
        const halfVisW = (WORLD_W * 0.5) / camZoom;
        // On victory the right half is covered by the result panel, so let the camera
        // run past the world edge and frame the enemy wreck in the left half.
        // The zoom-out view may use the painted backdrop past both world edges.
        const wide = (BG_EDGE - 20) * Math.max(overviewK, introK);
        // (the enemy's own view may also look past the right edge, so it stays centred as it drives)
        const camMaxX = WORLD_W - halfVisW + (winner === 'player' ? halfVisW : Math.max(wide, (rigFocusCam || turn === 'enemy') && camFocus === 'enemy' ? BG_EDGE - 20 : 0));
        // The own-tank close-up may look a little past the world's left edge (the backdrop is
        // drawn 120px wider) so a tank parked at the edge can still be centred.
        // A rig reversed past the left edge stays in view (backdrop is drawn BG_EDGE px wider).
        const rearOver = Math.min(BG_EDGE - 20, Math.max(0, 12 - (playerX - getHalfW('player'))));
        // (the own-tank close-up may pan as far as the painted backdrop goes, so a big castle that
        // needs a wider view is still centred on your tank instead of the middle of the field)
        // (a view wider than the field: the right limit wins, or the picture's right end would show)
        const camMinX = Math.min(camMaxX, halfVisW - Math.max(rigFocusCam && camFocus === 'player' ? BG_EDGE - 20 : 0, rearOver, wide));
        const clampedTargetX = Math.max(camMinX, Math.min(camMaxX, targetCamX));
        camX += (clampedTargetX - camX) * Math.min(1, (killCam ? realDt * 1.6 : dt) * 6.0 * camRate);
        camX = Math.max(rigFocusCam || rearOver > 0 || wide > 1 ? camMinX : Math.min(camX, halfVisW), Math.min(camMaxX, camX));
        if (resultTween) camX = resultTween.x0 + (clampedTargetX - resultTween.x0) * resultTween.k;
        // War rigs are low: when zoomed in, slide the view down just enough that the ground
        // (and the tracks on it) stay above the bottom edge of the screen.
        let targetCamY = turnCamY || CAMERA_FOCUS_Y;
        if (isRigKey(playerRig) || isRigKey(enemyRig)) {
          const visBottom = (window.innerHeight - viewOffsetY) / viewScale;
          let groundMax = 0;
          for (let i = 0; i <= 4; i++) groundMax = Math.max(groundMax, getGroundY(camX - halfVisW + (halfVisW * i) / 2));
          const needY = groundMax + 18 - (visBottom - 8 - CAMERA_FOCUS_Y) / camZoom;
          targetCamY = Math.max(CAMERA_FOCUS_Y, needY);
          if (rigFocusCam) {
            // Own-tank close-up: the road under the tank sits near the bottom edge, so the
            // full stack of boxes rises into view.
            const gy = getRestPose(camFocus === 'enemy' ? enemyX : playerX, camFocus).y;
            targetCamY = gy + 14 - (visBottom - 4 - CAMERA_FOCUS_Y) / camZoom;
          }
        }
        if (heroCam) {
          // the picked hero sits in the middle of the screen; never so low that the view dips under the road
          const visTop = -viewOffsetY / viewScale;
          const visBottom = (window.innerHeight - viewOffsetY) / viewScale;
          const mid = (visTop + visBottom) / 2;
          const side = heroCam.team || 'player', sideX = side === 'player' ? playerX : enemyX;
          const gy = isTeamWarRig(side) ? getRestPose(sideX, side).y : heroCam.team ? getSurfaceY(sideX) + 24 : getGroundY(sideX);
          const floorLimit = gy + 14 - (visBottom - 4 - CAMERA_FOCUS_Y) / camZoom;
          targetCamY = Math.min(floorLimit, heroCam.y - (mid - CAMERA_FOCUS_Y) / camZoom);
        }
        if (teamFrame && !heroCam) targetCamY = teamFrame.y;
        if (overview || introFrame) targetCamY = (overview || introFrame).y;
        camY += (targetCamY - camY) * Math.min(1, dt * 6.0 * camRate);
        if (resultTween) camY = resultTween.y0 + (targetCamY - resultTween.y0) * resultTween.k;

        // Result screen: only the top-left of the screen stays open (the result panel covers
        // the right side, the MVP panel the bottom-left). Fit the WHOLE castle / rig, from its
        // tower tips to its tracks, inside that window so it is never cut off.
        // On defeat the left side is open all the way down: one glide to the middle of it.
        if (winner && resultTween) {
          const won = winner === 'player';
          const corner = won && winnerRevealTimer <= 0;
          if (corner && !resultTween.corner) {
            resultTween.corner = true;
            resultTween.t = 0;
            resultTween.x0 = resultTween.px;
            resultTween.y0 = resultTween.py;
            resultTween.z0 = resultTween.pz;
          }
          const u = Math.min(1, resultTween.t / (!won ? RESULT_CAM_T : corner ? WIN_CORNER_T : WIN_CLOSE_T));
          const k = u * u * (3 - 2 * u);
          const f = getWinFrame(corner);
          camZoom = resultTween.z0 + (f.zoom - resultTween.z0) * k;
          camX = resultTween.x0 + (f.x - resultTween.x0) * k;
          camY = resultTween.y0 + (f.y - resultTween.y0) * k;
          // Never past the drawn backdrop on the left.
          camX = Math.max(camX, -BG_EDGE + 10 - ((0 - viewOffsetX) / viewScale - WORLD_W * 0.5) / camZoom);
          resultTween.px = camX;
          resultTween.py = camY;
          resultTween.pz = camZoom;
        }

        // --- Render Frame ---
        ctx.fillStyle = currentArena ? currentArena.groundColor : '#0f172a';
        ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
        // Ready-made pictures are drawn smaller than they were made: shrink them cleanly.
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.save();
        // Smooth "trauma" shake: strength eases in with the square of the trauma, and the
        // motion is a blend of slower sine waves (no high-frequency jitter), mostly sideways.
        // A hit shakes the whole view: up and down as well as sideways, with a slight roll. The
        // picture is blown up a touch while it shakes, so no edge ever shows.
        let sx = 0, sy = 0;
        if (screenShake > 0.2) {
          const trauma = Math.min(1, screenShake / 18);
          const amp = 17 * Math.pow(trauma, 1.25);
          const t = shakeTime;
          sx = (Math.sin(t * 26 + 1.3) * 0.65 + Math.sin(t * 41 + 0.4) * 0.35) * amp;
          sy = (Math.sin(t * 22 + 2.1) * 0.6 + Math.sin(t * 35 + 3.0) * 0.4) * amp * 0.8;
          const vw = window.innerWidth, vh = window.innerHeight;
          const roll = (Math.sin(t * 19 + 0.7) * 0.6 + Math.sin(t * 31) * 0.4) * 0.006 * trauma;
          const pad = 1 + (amp * 2.4 + Math.abs(roll) * vw) / Math.min(vw, vh);
          ctx.translate(vw / 2, vh / 2);
          ctx.rotate(roll);
          ctx.scale(pad, pad);
          ctx.translate(-vw / 2, -vh / 2);
        }
        ctx.translate(viewOffsetX + sx, viewOffsetY + sy);
        ctx.scale(viewScale, viewScale);

        // Apply dynamic camera zoom & pan with a slightly raised view of the battlefield
        ctx.translate(WORLD_W * 0.5, CAMERA_FOCUS_Y);
        ctx.scale(camZoom, camZoom);
        ctx.translate(-camX, -camY);
        worldMatrix = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;

        // 1. Background (extended edges so screen shake never shows gaps)
        // (plain bilinear filtering: Android's 'high' quality draws a big canvas in tiles and
        // leaves thin dark seams between them, a cross through the sky)
        ctx.imageSmoothingQuality = 'low';
        const paintBackdrop = () => {
          ctx.drawImage(bgCanvas, 0, 0);
          if (bgSidesTheme && currentArena && bgSidesTheme === currentArena.theme) {
            ctx.drawImage(bgSides[0], -BG_EDGE, 0);
            ctx.drawImage(bgSides[1], WORLD_W - SIDE_LAP, 0);
            return;
          }
          // Past each edge the backdrop is mirrored (seamless), matching getGroundY.
          ctx.save();
          ctx.scale(-1, 1);
          ctx.drawImage(bgCanvas, 0, 0, BG_EDGE, WORLD_H, -1, 0, BG_EDGE + 1, WORLD_H);
          ctx.restore();
          ctx.save();
          ctx.translate(2 * WORLD_W, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(bgCanvas, WORLD_W - BG_EDGE, 0, BG_EDGE, WORLD_H, WORLD_W - BG_EDGE, 0, BG_EDGE + 1, WORLD_H);
          ctx.restore();
        };
        paintBackdrop();
        // Camera looking below the painted soil (zoomed-out result view): carry the soil on down,
        // getting darker, instead of a flat empty slab.
        const worldBottom = camY + ((window.innerHeight - viewOffsetY) / viewScale - CAMERA_FOCUS_Y) / camZoom;
        if (worldBottom > WORLD_H && !isWater()) {
          const deep = worldBottom - WORLD_H + 24;
          // Slices of the lowest soil, each one flipped against the last, so they join up.
          const slice = 40;
          for (let i = 0, y = WORLD_H - 1; y < worldBottom; i++, y += slice) {
            ctx.save();
            ctx.translate(0, i % 2 ? y : y + slice);
            if (i % 2 === 0) ctx.scale(1, -1);
            for (let t = -1; t <= 1; t++) {
              ctx.save();
              if (t) { ctx.translate(t < 0 ? 0 : 2 * WORLD_W, 0); ctx.scale(-1, 1); }
              ctx.drawImage(bgCanvas, 0, WORLD_H - slice, WORLD_W, slice, 0, -0.5, WORLD_W, slice + 1);
              ctx.restore();
            }
            ctx.restore();
          }
          const sg = ctx.createLinearGradient(0, WORLD_H - 1, 0, WORLD_H + 260);
          sg.addColorStop(0, 'rgba(0,0,0,0)');
          sg.addColorStop(1, 'rgba(0,0,0,0.45)');
          ctx.fillStyle = sg;
          ctx.fillRect(-BG_EDGE, WORLD_H - 1, WORLD_W + 2 * BG_EDGE, deep);
        }
        // Camera looking above the painted sky: continue it with a mirrored copy.
        if (camY - (CAMERA_FOCUS_Y + viewOffsetY / viewScale) / camZoom < 2) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(-BG_EDGE, -420, WORLD_W + 2 * BG_EDGE, 421);
          ctx.clip();
          ctx.translate(0, 1);
          ctx.scale(1, -1);
          paintBackdrop();
          ctx.restore();
        }

        ctx.imageSmoothingQuality = 'high';
        drawCrate();
        // +1 portal: a tall glossy green oval seen from the side, dripping glowing sparks. A shot
        // that flies through it comes out as two.
        if (portal && !portal.used) {
          const pop = portal.born !== undefined ? Math.min(1, (nowSec - portal.born) / 0.35) : 1;
          const popK = 1 - Math.pow(1 - pop, 3);
          const wob = Math.sin(nowSec * 3) * 0.03;
          const ry = PORTAL_RY, rx = PORTAL_RX;
          const oval = (k, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 0, rx * k, ry * k, 0, 0, Math.PI * 2); ctx.fill(); };
          ctx.save();
          ctx.translate(portal.x, portal.y);
          ctx.scale(popK, popK);
          // sparks: they come off the lower half, drift down and fade
          for (let k = 0; k < 24; k++) {
            const t = (nowSec * (0.32 + (k % 5) * 0.05) + k * 0.381) % 1;
            const side = Math.sin(k * 2.4);
            const x = side * rx * (1.1 + t * 0.9) + Math.sin(nowSec * 2 + k) * 3;
            const y = ry * (0.1 + (k % 4) * 0.2) + t * ry * 1.9;
            const big = k % 6 === 0, r = (big ? 5.5 : 1.7 + (k % 3) * 0.8) * (1 - t * 0.5);
            const a = Math.min(1, t * 6) * Math.min(1, (1 - t) * 1.8);
            ctx.fillStyle = 'rgba(190, 255, 40, ' + (a * 0.4).toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(x, y, r * 2.3, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'rgba(226, 255, 70, ' + (a * (big ? 0.6 : 1)).toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
          }
          ctx.save();
          ctx.scale(1 + wob, 1 - wob);
          oval(1.2, 'rgba(225, 255, 120, 0.28)');
          oval(1.09, '#E9F58A'); // pale rim
          oval(1.02, '#4FB51E');
          oval(0.96, '#86E336');
          // the whirl: bands that run inwards, light and dark by turns
          ctx.save();
          ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2); ctx.clip();
          const run = (nowSec * 0.35) % 1;
          for (let n = 0; n < 4; n++) {
            const k = (4 - n - run) * 0.235;
            if (k <= 0.05) continue;
            ctx.save();
            ctx.translate(0, ry * 0.05 * (1 - k));
            oval(k, '#5CC120');
            ctx.translate(rx * 0.05, -ry * 0.03);
            oval(k * 0.78, '#86E336');
            ctx.restore();
          }
          ctx.restore();
          // wet shine: top left, a long thin one on the left, and one at the bottom
          ctx.fillStyle = 'rgba(240, 255, 215, 0.9)';
          ctx.beginPath(); ctx.ellipse(-rx * 0.22, -ry * 0.72, rx * 0.36, ry * 0.11, -0.5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(rx * 0.38, -ry * 0.7, rx * 0.11, ry * 0.06, -0.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(rx * 0.1, ry * 0.86, rx * 0.26, ry * 0.045, -0.1, 0, Math.PI * 2); ctx.fill();
          ctx.lineCap = 'round';
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = 'rgba(240, 255, 215, 0.75)';
          ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.72, ry * 0.74, 0, Math.PI * 0.82, Math.PI * 0.98); ctx.stroke();
          ctx.restore();
          // "+1", wider than the oval, with a dark edge that is heavier underneath
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          ctx.font = '31px ' + FONT;
          ctx.lineWidth = 5;
          ctx.strokeStyle = '#111A0C';
          ctx.strokeText('+1', 0, 4);
          ctx.strokeText('+1', -1, 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText('+1', -1, 1);
          ctx.textBaseline = 'alphabetic';
          ctx.restore();
        }

        // Draws everything drawFn paints into an offscreen layer, then puts that layer
        // on screen with one filtered drawImage. Brightness/saturate are linear colour
        // ops, so the result matches filtering each shape, at a fraction of the cost.
        function drawFilteredLayer(filterStr, wx, wy, ww, wh, drawFn) {
          if (!fxLayer || fxLayer.width !== canvas.width || fxLayer.height !== canvas.height) {
            fxLayer = document.createElement('canvas');
            fxLayer.width = canvas.width;
            fxLayer.height = canvas.height;
            fxLayerCtx = fxLayer.getContext('2d');
          }
          const m = ctx.getTransform();
          const xs = [], ys = [];
          const pts = [[wx, wy], [wx + ww, wy], [wx, wy + wh], [wx + ww, wy + wh]];
          for (let i = 0; i < 4; i++) {
            xs.push(m.a * pts[i][0] + m.c * pts[i][1] + m.e);
            ys.push(m.b * pts[i][0] + m.d * pts[i][1] + m.f);
          }
          const rx = Math.max(0, Math.floor(Math.min.apply(null, xs)) - 2);
          const ry = Math.max(0, Math.floor(Math.min.apply(null, ys)) - 2);
          const rx2 = Math.min(canvas.width, Math.ceil(Math.max.apply(null, xs)) + 2);
          const ry2 = Math.min(canvas.height, Math.ceil(Math.max.apply(null, ys)) + 2);
          if (rx2 <= rx || ry2 <= ry) return;
          fxLayerCtx.setTransform(1, 0, 0, 1, 0, 0);
          fxLayerCtx.clearRect(rx, ry, rx2 - rx, ry2 - ry);
          fxLayerCtx.setTransform(m);
          const mainCtx = ctx;
          ctx = fxLayerCtx;
          try { drawFn(); } finally { ctx = mainCtx; }
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.filter = filterStr;
          ctx.drawImage(fxLayer, rx, ry, rx2 - rx, ry2 - ry, rx, ry, rx2 - rx, ry2 - ry);
          ctx.restore();
        }

        function drawCastleSprite(cx, rock, team, shieldActive) {
          // Nothing to draw until INIT_MATCH arrives: before it the rigs still default to
          // 'castle', which flashed a castle when a fresh battle WebView started up.
          if (!currentArena) return;
          const comp = team === 'player' ? playerComp : enemyComp;
          const cctx = team === 'player' ? playerCompCtx : enemyCompCtx;

          ctx.save();
          const pose = getRestPose(cx, team);
          const onWater = isWater();
          const swell = getFloat(team);
          ctx.translate(cx, pose.y + swell.dy);
          ctx.rotate(pose.slope + rock + swell.rot);

          // Ground contact shadow under tank treads
          if (!onWater) {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
            ctx.beginPath();
            ctx.ellipse(0, 5, 152, 16, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // A war rig whose part sprites are still loading is not drawn at all, so the
          // castle art never flashes in its place at match start.
          const rigStillLoading = isRigKey(team === 'player' ? playerRig : enemyRig) && rigPartsPending > 0;
          if (castleArtReady && !rigStillLoading) {
            const { drawW, drawH, upperH, hullH } = getCastleDrawSize(team);
            const floors = getCastleFloors(team);
            const ox = (comp.width - drawW) / 2;
            const oy = comp.height - drawH;
            const showCutaway = team === 'player' && turn === 'player' && (!isResolvingShot || shootAnimTimer > 0) && !winner && introTimer <= 0;
            const activeRig = team === 'player' ? playerRig : enemyRig;
            const isWarRig = isRigKey(activeRig) && rigPartsPending === 0;

            // Engine vibration while rolling (works for both player and enemy now)
            const teamVel = team === 'player' ? smoothVelocity : enemyVel;
            const moveBob = !onWater && Math.abs(teamVel) > 0.02
              ? Math.abs(Math.sin(nowSec * 13 + (team === 'enemy' ? 1.7 : 0))) * 2.4 * Math.min(1, Math.abs(teamVel))
              : 0;

            if (isWarRig) {
              const teamBlocks = blocks.filter((b) => b.owner === team);
              const rigOpen = team === 'player' && showCutaway;
              const look = rigOpen ? 'playerOpen' : team;
              const comp = rigOpen ? openComp : team === 'player' ? playerComp : enemyComp;
              const cctx = rigOpen ? openCompCtx : team === 'player' ? playerCompCtx : enemyCompCtx;
              const capKinds = getRigCapKinds(team);
              // Only the roof caps can change on boxes that were not hit; a box that breaks (or is
              // burnt, see stampCraterIntoLayers) repaints just its own area.
              const cacheSig = 'rig|' + activeRig + '|' + JSON.stringify(capKinds);
              const prevSig = team === 'player' ? playerCacheKey : enemyCacheKey;

              if (cacheSig !== prevSig) {
                const was = lastCaps[team];
                if (was) for (const c in was) if (!capKinds[c]) throwCap(team, +c, was[c]);
                lastCaps[team] = capKinds;
                markAllDirty(team);
                if (team === 'player') playerCacheKey = cacheSig;
                else enemyCacheKey = cacheSig;
              }
              for (const b of teamBlocks) {
                const up = b.alive || !!b.carving;
                if (b.shown !== up) { b.shown = up; markBoxDirty(b); }
              }
              if (dirty[look]) {
                const D = dirty[look];
                dirty[look] = null;
                cctx.save();
                cctx.beginPath();
                cctx.rect(D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0);
                cctx.clip();

                cctx.clearRect(0, 0, comp.width, comp.height);
                cctx.globalCompositeOperation = 'source-over';

                const { G, top, k, rigH, rigW, cols, hullH: rigHullH, baseMat: rigBase } = getRigDims(team);
                const rx = (comp.width - rigW) / 2;
                const ry = comp.height - rigH;
                const flipX = (team === 'player' && RIG_PLAYER_FLIP[activeRig]) || (team === 'enemy' && !RIG_PLAYER_FLIP[activeRig]);

                cctx.save();
                if (flipX) {
                  cctx.translate(comp.width, 0);
                  cctx.scale(-1, 1);
                }
                // Hull body only: the track and wheels are drawn live under it (they move).
                // (the level's body comes with its armour skirt and is as tall as its running gear)
                cctx.drawImage(rigPartImgs['hullbody_' + cols + '_' + rigBase], rx, ry + top * k, rigW, rigHullH * k);
                // Boxes still standing.
                const standing = teamBlocks.filter((b) => (b.alive || b.carving) && b.rigMat).sort((a, b) => a.row - b.row);
                const colTop = {};
                for (const b of standing) colTop[b.col] = Math.max(colTop[b.col] === undefined ? -1 : colTop[b.col], b.row);
                // Boxes and caps go on their own layer so the open view can black them out
                // without touching the hull and its guns.
                if (!rigBoxLayer) rigBoxLayer = hiCanvas(comp.width, comp.height);
                const bl = rigBoxLayer.getContext('2d');
                bl.setTransform(1, 0, 0, 1, 0, 0);
                bl.save();
                bl.beginPath();
                bl.rect(D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0);
                bl.clip();
                bl.globalCompositeOperation = 'source-over';
                bl.clearRect(0, 0, comp.width, comp.height);
                if (flipX) { bl.translate(comp.width, 0); bl.scale(-1, 1); }
                // Side wings (decoration) hang behind the ends of the full 3rd floor.
                for (const wg of getRigDims(team).wings) {
                  const wb = standing.find((o) => o.rigPart === 'wing' && o.side === wg.side);
                  const img = wb && rigPartImgs['wing_' + wb.rigMat + '_' + wg.side];
                  if (!img) continue;
                  const W = RIG_WING_GEOM[wg.side];
                  bl.drawImage(img, rx + wg.wx * k, ry + (top + G.deckY - G.rows * G.rowStep - W.drop) * k, W.w * k, W.h * k);
                }
                const touched = (b) => {
                  const q = rigBoxLocal(team, b.col, b.row);
                  const x = q.x + comp.width / 2, y = q.y + comp.height - 6;
                  return x + q.w + 8 > D.x0 && x - 8 < D.x1 && y + q.h + 8 > D.y0 && y - q.h < D.y1;
                };
                const parTops = getRigDims(team).parapets || {};
                for (const b of standing) {
                  const par = parTops[b.col + ',' + b.row];
                  if (!isRigBox(b) || isHiddenRigBox(b) || (!touched(b) && !par)) continue;
                  const h = G.boxH;
                  const part = rigPartImgs[rigBoxKey(team, b.rigMat, b.col, b.row)];
                  const bxp = rx + (G.col0X + rigVC(b.owner, b.col, b.row) * G.colStep) * k;
                  const byp = ry + (top + G.deckY - b.row * G.rowStep - h) * k;
                  if (part) bl.drawImage(part, bxp, byp, G.boxW * k, h * k);
                  // its battlement top (kangoore), sitting a little down over the block's top edge
                  const pi = par && rigPartImgs['parapet_' + b.rigMat];
                  if (pi && pi.naturalWidth) bl.drawImage(pi, bxp + (G.boxW / 2 - 59) * k, byp - 45 * k, 118 * k, 52 * k);
                }
                // Built towers stand on their 3rd-floor block while one of their seats holds.
                for (const c in capKinds) {
                  const [capKey, stage, topMat] = capKinds[c].split('|');
                  const capImg = rigPartImgs['cap_' + capKey];
                  if (!capImg || !capImg.naturalWidth) continue;
                  const o = rigCapOrigin(team, +c);
                  const C = RIG_CAP_GEOM;
                  const px = capImg.naturalHeight / C.h; // art px per hull px
                  const dx = rx + o.x * k, dy0 = ry + (top + o.y) * k;
                  if (stage === 'base') {
                    // a big tower's base alone: its bottom floor, with its roof set straight on it
                    const roofH = RIG_CAP_ROOF_H[capKey.split('_').slice(1).join('_')] || 0;
                    const baseTop = C.h - G.boxH;
                    bl.drawImage(capImg, 0, baseTop * px, capImg.naturalWidth, G.boxH * px, dx, dy0 + baseTop * k, C.w * k, G.boxH * k);
                    if (roofH) bl.drawImage(capImg, 0, 0, capImg.naturalWidth, roofH * px, dx, dy0 + (baseTop - roofH) * k, C.w * k, roofH * k);
                  } else if (stage === 'top') {
                    // the base floor in the base's level, everything above in the top's
                    const kind = capKey.split('_').slice(1).join('_');
                    const topImg = rigPartImgs['cap_' + topMat + '_' + kind];
                    const baseTop = C.h - G.boxH;
                    bl.drawImage(capImg, 0, baseTop * px, capImg.naturalWidth, G.boxH * px, dx, dy0 + baseTop * k, C.w * k, G.boxH * k);
                    const ti = topImg && topImg.naturalWidth ? topImg : capImg;
                    bl.drawImage(ti, 0, 0, ti.naturalWidth, baseTop * (ti.naturalHeight / C.h), dx, dy0, C.w * k, baseTop * k);
                  } else bl.drawImage(capImg, dx, dy0, C.w * k, C.h * k);
                }
                // Your own turn: the boxes open up into one dark room (outline kept, brick inner wall).
                if (rigOpen) {
                  bl.globalCompositeOperation = 'source-atop';
                  bl.fillStyle = '#050507';
                  bl.fillRect(0, 0, comp.width, comp.height);
                  bl.fillStyle = getRigBrickPattern(bl);
                  const occ = {};
                  for (const b of standing) occ[b.col + ',' + b.row] = 1;
                  for (const b of standing) {
                    const x0 = rx + (G.col0X + rigVC(b.owner, b.col, b.row) * G.colStep) * k;
                    const yb = ry + (top + G.deckY - b.row * G.rowStep) * k;
                    bl.fillRect(x0 + 4, yb - G.boxH * k + 4, G.boxW * k - 8, G.boxH * k - 6);
                  }
                  // Close the seams between neighbouring boxes so it reads as one room.
                  for (const b of standing) {
                    const x0 = rx + (G.col0X + rigVC(b.owner, b.col, b.row) * G.colStep) * k;
                    const yb = ry + (top + G.deckY - b.row * G.rowStep) * k;
                    if (occ[(b.col + 1) + ',' + b.row]) bl.fillRect(x0 + G.boxW * k - 6, yb - G.boxH * k + 4, 14, G.boxH * k - 6);
                    if (occ[b.col + ',' + (b.row + 1)]) bl.fillRect(x0 + 4, yb - G.boxH * k - 8, G.boxW * k - 8, 14);
                  }
                  bl.globalCompositeOperation = 'source-over';
                  for (const b of standing) {
                    const x0 = rx + (G.col0X + rigVC(b.owner, b.col, b.row) * G.colStep) * k;
                    const yb = ry + (top + G.deckY - b.row * G.rowStep) * k;
                    // (the picked hero's golden ledge is drawn live, with the hero)
                    drawRigLedge(bl, x0 + (G.boxW * k) / 2, yb - G.boxH * k * 0.2, G.boxW * k * 0.62, false);
                  }
                }
                // Ruins: a broken wing's or fallen tower's back wall stays whole, as brick (under what stands).
                bl.globalCompositeOperation = 'destination-over';
                for (const wg of getRigDims(team).wings) {
                  const wb = teamBlocks.find((o) => o.rigPart === 'wing' && o.side === wg.side);
                  if (!wb || wb.alive || wb.carving) continue;
                  const img = rigPartImgs['wing_' + wb.rigMat + '_' + wg.side];
                  if (!img || !img.naturalWidth) continue;
                  const W = RIG_WING_GEOM[wg.side];
                  const ruin = rigRuinArt(img, 1, 0, true, img.naturalWidth / (W.w * k));
                  bl.drawImage(ruin, rx + wg.wx * k, ry + (top + G.deckY - G.rows * G.rowStep - W.drop) * k, W.w * k, W.h * k);
                }
                for (const c in fallenCaps[team]) {
                  if (capKinds[c] || fallenCaps[team][c].indexOf('|gone') >= 0) continue;
                  const capKey = fallenCaps[team][c].split('|')[0];
                  const full = rigPartImgs['cap_' + capKey];
                  if (!full || !full.naturalWidth) continue;
                  const C = RIG_CAP_GEOM, o = rigCapOrigin(team, +c);
                  const ruin = rigRuinArt(full, 1, 0, true, full.naturalWidth / (C.w * k));
                  bl.drawImage(ruin, rx + o.x * k, ry + (top + o.y) * k, C.w * k, C.h * k);
                }
                bl.globalCompositeOperation = 'source-over';
                bl.restore();
                // The layer is already mirrored for the enemy, so draw it without cctx's flip.
                cctx.save();
                cctx.setTransform(1, 0, 0, 1, 0, 0);
                blit(cctx, rigBoxLayer, D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0);
                cctx.restore();
                cctx.restore();

                // Scorch marks, cracks, and craters from decalLayer
                const decalLayer = team === 'player' ? playerDecalLayer : enemyDecalLayer;
                cctx.globalCompositeOperation = 'source-atop';
                blit(cctx, decalLayer, D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0);

                // Jagged blast holes carved by hits
                const holeMask = team === 'player' ? playerHoleMask : enemyHoleMask;
                const HB = holeBounds(team, D);
                if (HB) {
                  cctx.globalCompositeOperation = 'destination-out';
                  blit(cctx, holeMask, HB.x0, HB.y0, HB.x1 - HB.x0, HB.y1 - HB.y0);
                  paintTornEdge(cctx, holeMask, HB.x0, HB.y0, HB.x1, HB.y1, rigOpen);
                }

                // Behind the holes of a tower or wing that still stands: its own brick back wall.
                {
                  const { G, top, k, rigH, rigW, wings } = getRigDims(team);
                  const rx = (comp.width - rigW) / 2, ry = comp.height - rigH;
                  const holed = (b) => b.bricks && b.bricks.some((q) => q.gone);
                  cctx.save();
                  if ((team === 'player' && RIG_PLAYER_FLIP[activeRig]) || (team === 'enemy' && !RIG_PLAYER_FLIP[activeRig])) { cctx.translate(comp.width, 0); cctx.scale(-1, 1); }
                  cctx.globalCompositeOperation = 'destination-over';
                  for (const c in capKinds) {
                    if (!teamBlocks.some((b) => b.col === +c && (b.rigPart === 'tower' || isHiddenRigBox(b)) && holed(b))) continue;
                    const [capKey, stage] = capKinds[c].split('|');
                    const full = rigPartImgs['cap_' + capKey];
                    if (!full || !full.naturalWidth) continue;
                    const C = RIG_CAP_GEOM, o = rigCapOrigin(team, +c), px = full.naturalHeight / C.h;
                    const ruin = rigRuinArt(full, 1, 0, true, full.naturalWidth / (C.w * k));
                    const from = stage === 'base' ? C.h - G.boxH : 0; // (a lone base: only its floor)
                    cctx.drawImage(ruin, 0, from * px, full.naturalWidth, (C.h - from) * px, rx + o.x * k, ry + (top + o.y + from) * k, C.w * k, (C.h - from) * k);
                  }
                  for (const wg of wings) {
                    const wb = teamBlocks.find((b) => b.rigPart === 'wing' && b.side === wg.side && b.alive);
                    const img = wb && holed(wb) && rigPartImgs['wing_' + wb.rigMat + '_' + wg.side];
                    if (!img || !img.naturalWidth) continue;
                    const W = RIG_WING_GEOM[wg.side];
                    cctx.drawImage(rigRuinArt(img, 1, 0, true, img.naturalWidth / (W.w * k)), rx + wg.wx * k, ry + (top + G.deckY - G.rows * G.rowStep - W.drop) * k, W.w * k, W.h * k);
                  }
                  cctx.restore();
                }

                // The box's dark inner wall shows through torn holes, and stays where a box broke
                // (a blown-off top box leaves a ragged wall), like a castle room's back wall.
                {
                  const { G, top, k, rigH, rigW } = getRigDims(team);
                  const rx = (comp.width - rigW) / 2;
                  const ry = comp.height - rigH;
                  const flipX = (team === 'player' && RIG_PLAYER_FLIP[activeRig]) || (team === 'enemy' && !RIG_PLAYER_FLIP[activeRig]);
                  const slots = teamBlocks.filter((b) => isRigBox(b) && !isHiddenRigBox(b) && touched(b));
                  if (slots.length > 0) {
                    cctx.save();
                    if (flipX) { cctx.translate(comp.width, 0); cctx.scale(-1, 1); }
                    const wallPath = () => {
                      cctx.beginPath();
                      for (const b of slots) {
                        const x0 = rx + (G.col0X + rigVC(b.owner, b.col, b.row) * G.colStep) * k;
                        const yb = ry + (top + G.deckY - b.row * G.rowStep) * k;
                        // Only the box's front armour breaks; its brick back wall always stays whole.
                        const rag = {};
                        rigInteriorPath(cctx, x0, yb, G.boxW * k, G.boxH * k, rag, b.col * 7 + b.row * 13 + 3);
                      }
                    };
                    // drawn underneath (destination-over), so it only shows through holes and broken boxes
                    cctx.globalCompositeOperation = 'destination-over';
                    wallPath();
                    cctx.fillStyle = getRigBrickPattern(cctx);
                    cctx.fill();
                    // Ledges where a box broke (the hero, or its RIP stone, stands on it)
                    cctx.globalCompositeOperation = 'source-over';
                    for (const b of slots) {
                      if (b.alive || b.carving) continue;
                      const x0 = rx + (G.col0X + rigVC(b.owner, b.col, b.row) * G.colStep) * k;
                      const yb = ry + (top + G.deckY - b.row * G.rowStep) * k;
                      drawRigLedge(cctx, x0 + (G.boxW * k) / 2, yb - G.boxH * k * RIG_FRAME_BASE, G.boxW * k * 0.62, false);
                    }
                    cctx.restore();
                  }
                }

                cctx.restore();
                cctx.globalCompositeOperation = 'source-over';
              }

              const rigRoll = team === 'player'
                ? (introTimer > 0 ? -getIntroOffset() * 0.05 : wheelSpin)
                : (introTimer > 0 ? getIntroOffset() * 0.05 : enemyWheelSpin);
              drawRigRunningGear(team, moveBob, rigRoll);
              ctx.imageSmoothingQuality = 'low'; // (no tile seams across the castle on Android)
              ctx.drawImage(comp, -comp.width / 2, -comp.height + 6 - moveBob);
              ctx.imageSmoothingQuality = 'high';

              // A box that was just hit and held: it is knocked away from the blast, lights up and
              // springs back. Drawn over the finished picture, so nothing is repainted.
              for (const b of teamBlocks) {
                if (!b.alive || !b.rigMat || b.hurtAt === undefined || nowSec - b.hurtAt > 0.34) continue;
                const t = (nowSec - b.hurtAt) / 0.34;
                const k = (1 - t) * (1 - t);
                const q = rigBoxLocal(team, b.col, b.row);
                const dx = (b.hurtDir || 1) * Math.cos(t * 11) * 4.5 * k;
                ctx.drawImage(comp, q.x + comp.width / 2, q.y + comp.height - 6, q.w, q.h, q.x + dx, q.y - moveBob - 1.5 * k, q.w, q.h);
                ctx.globalCompositeOperation = 'lighter';
                ctx.fillStyle = 'rgba(255, 150, 60, ' + (0.4 * k).toFixed(2) + ')';
                ctx.fillRect(q.x + dx + 2, q.y - moveBob + 1, q.w - 4, q.h - 3);
                ctx.globalCompositeOperation = 'source-over';
              }

              // Mini HP bars on damaged deck boxes (not over the winner's victory shot)
              if (!showCutaway && winner !== team) {
                for (const b of teamBlocks) {
                  if (!b.alive || !b.rigMat || b.hp >= b.maxHp) continue;
                  const hpPct = Math.max(0, b.hp / b.maxHp);
                  const q = rigBoxLocal(team, b.col, b.row);
                  const by = q.y + 4 - moveBob;
                  ctx.fillStyle = '#0f172a';
                  ctx.fillRect(q.x + 6, by, q.w - 12, 6);
                  ctx.fillStyle = hpPct > 0.5 ? '#4ade80' : hpPct > 0.25 ? '#facc15' : '#ef4444';
                  ctx.fillRect(q.x + 7, by + 1, (q.w - 14) * hpPct, 4);
                }
              }

              // Realistic rising smoke & embers from blasted craters on the War Rig
              const cList = team === 'player' ? playerCraters : enemyCraters;
              for (let ci = 0; ci < cList.length; ci++) {
                const cr = cList[ci];
                const tSm = (nowSec * 1.4 + ci * 0.43) % 1;
                const csx = cr.lx + Math.sin(nowSec * 3 + ci) * 5;
                const csy = cr.ly - tSm * 34 - moveBob;
                const sr = 6 + tSm * 13;
                ctx.save();
                ctx.globalAlpha = (1 - tSm) * 0.48;
                ctx.fillStyle = tSm < 0.25 ? '#fb923c' : '#334155';
                ctx.beginPath();
                ctx.arc(csx, csy, sr, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
            } else {
            // Front walls are repainted only when HP, scorch marks or the open-room view change.
            const teamBlocks = blocks.filter((b) => b.owner === team);
            const damageVersion = team === 'player' ? playerDamageVersion : enemyDamageVersion;
            const cacheSig = showCutaway + '|' + damageVersion + '|' + floors.map((f) => f.material).join(',') + '|' + teamBlocks.map((b) => (b.alive ? Math.round(b.hp) : 0)).join(',');
            const prevSig = team === 'player' ? playerCacheKey : enemyCacheKey;

            const L = getCastleLayers(team);
            const hullY = comp.height - hullH;
            const baseMat = floors.length > 0 ? (floors[0].material || 'wood') : 'wood';
            const ship = castleShip(team);
            // The ship's rail: the castle shows above this line and sits behind it, inside the ship.
            const clipAboveRail = (g) => {
              const px = (x) => (team === 'enemy' ? comp.width - ox - (x - CASTLE_GEO.hull.x) * CASTLE_K : ox + (x - CASTLE_GEO.hull.x) * CASTLE_K);
              const rail = hullRail(baseMat).map(([x, y]) => [ship.x(x), ship.y(y)]);
              g.beginPath();
              g.moveTo(px(-120), 0);
              g.lineTo(px(-120), hullY + (rail[0][1] - CASTLE_GEO.deck) * CASTLE_K);
              for (const [x, y] of rail) g.lineTo(px(x), hullY + (y - CASTLE_GEO.deck) * CASTLE_K);
              g.lineTo(px(1004), hullY + (rail[0][1] - CASTLE_GEO.deck) * CASTLE_K);
              g.lineTo(px(1004), 0);
              g.closePath();
              g.clip();
            };
            const drawHull = (g) => {
              g.save();
              if (team === 'enemy') { g.translate(comp.width, 0); g.scale(-1, 1); }
              const hullImg = getCastleHull(baseMat);
              if (hullImg) g.drawImage(hullImg, ox + (ship.x(CASTLE_GEO.hull.x) - CASTLE_GEO.hull.x) * CASTLE_K, hullY + (ship.y(CASTLE_GEO.hull.y) - CASTLE_GEO.deck) * CASTLE_K, drawW * ship.k, CASTLE_GEO.hull.h * ship.k * CASTLE_K);
              g.restore();
            };

            if (cacheSig !== prevSig) {
              const cctx = L.front.getContext('2d'); // everything in this block paints the front picture
              markAllDirty(team);
              if (team === 'player') playerCacheKey = cacheSig;
              else enemyCacheKey = cacheSig;

              cctx.clearRect(0, 0, comp.width, comp.height);
              cctx.globalCompositeOperation = 'source-over';

              // The castle: its blocks, upper floors first (mirrored for the enemy). The ship comes last, in front.
              cctx.save();
              if (team === 'enemy') {
                cctx.translate(comp.width, 0);
                cctx.scale(-1, 1);
              }
              const spec = castleSpec(team);
              for (const q of castlePlans[team].places) {
                const col = team === 'enemy' ? CASTLE_COL_COUNT - 1 - q.col : q.col;
                const cell = spec.find((c) => c.col === col && c.row === q.row);
                const sheet = cell && getCastleSheet(team, cell.material);
                if (!sheet) continue;
                const put = (p) => cctx.drawImage(sheet, ...CASTLE_GEO.art[p.art],
                  ox + (p.x - CASTLE_GEO.hull.x) * CASTLE_K, hullY + (p.y - CASTLE_GEO.deck) * CASTLE_K, p.w * CASTLE_K, p.h * CASTLE_K);
                if (q.back) put(q.back);
                put(q);
                if (q.front) put(q.front);
              }
              cctx.restore();

              // Castle's brick back wall: same shape as the castle above the hull. It never breaks;
              // only the front walls do, so holes and broken rooms show this wall (like the war rig).
              // Built once per match (and again if late artwork arrives).
              if (prevSig === '') {
                const wl = L.wall.getContext('2d');
                wl.globalCompositeOperation = 'source-over';
                wl.clearRect(0, 0, comp.width, comp.height);
                wl.drawImage(L.front, 0, 0);
                wl.globalCompositeOperation = 'source-in';
                wl.fillStyle = getRigBrickPattern(wl);
                wl.fillRect(0, 0, comp.width, comp.height);
                wl.globalCompositeOperation = 'source-over';
                wl.clearRect(0, Math.round(hullY + 12), comp.width, comp.height);
                floodCtx.globalCompositeOperation = 'source-over';
                floodCtx.clearRect(0, 0, FLOOD_W, FLOOD_H);
                floodCtx.drawImage(L.front, 0, 0, FLOOD_W, FLOOD_H);
                floodCtx.save();
                floodCtx.scale(FLOOD_W / comp.width, FLOOD_H / comp.height);
                drawHull(floodCtx);
                floodCtx.restore();
                const px = floodCtx.getImageData(0, 0, FLOOD_W, FLOOD_H).data;
                for (let i = 0; i < FLOOD_W * FLOOD_H; i++) castleOutline[team][i] = px[i * 4 + 3] > 25 ? 1 : 0;
              }

              // Apply damage & jagged destruction ONLY onto castle pixels (source-atop!)
              cctx.globalCompositeOperation = 'source-atop';
              if (showCutaway) {
                // Player's turn only: the castle opened up, a dark brick room in exactly its own shape.
                const ix = ox - 20;
                const iy = hullY - upperH - 12;
                const iw = drawW + 40;
                const ih = hullY + 20 - iy;
                // Mortar base
                cctx.fillStyle = '#121215';
                cctx.fillRect(ix, iy, iw, ih);

                // Staggered dark brick pattern
                const bw = 20;
                const bh = 9;
                const rows = Math.ceil(ih / bh) + 1;
                const cols = Math.ceil(iw / bw) + 2;
                for (let r = 0; r < rows; r++) {
                  const offsetX = (r % 2) * (bw * 0.5);
                  for (let c = -1; c < cols; c++) {
                    const bx = ix + c * bw + offsetX;
                    const by = iy + r * bh;
                    const shade = ((r * 7 + c * 13) & 3);
                    cctx.fillStyle = shade === 0 ? '#2a2a30' : shade === 1 ? '#232328' : '#1e1e23';
                    cctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
                    cctx.fillStyle = 'rgba(255,255,255,0.04)';
                    cctx.fillRect(bx + 1, by + 1, bw - 2, 1.5);
                  }
                }
                // Floors between the rooms
                cctx.fillStyle = '#0b0b0d';
                for (const c of castleSpec(team)) {
                  if (c.row === 0) continue;
                  const C = getCastleCol(team, c.col, c.row);
                  cctx.fillRect(ox + C.x0, hullY - getCastleRowSpan(team, c.row, c.col)[0] - 1, C.w, 3);
                }
            } else {
              // Firing / Enemy Turn (and Enemy Castle): Show progressive damage, scorch decals & REAL transparent holes!
              for (const b of blocks) {
                if (b.owner !== team) continue;
                const { x0: colX, w: cellW } = getCastleCol(team, b.col, b.row);
                const dx = ox + colX;
                const [rowLo, rowHi] = getCastleRowSpan(team, b.row, b.col);
                const cellH = rowHi - rowLo;
                const dy = hullY + 3 - rowHi;
                if (b.alive && b.hp < b.maxHp) {
                  const dmgRatio = 1 - b.hp / b.maxHp;
                  const scorch = cctx.createRadialGradient(
                    dx + cellW * 0.52, dy + cellH * 0.52, 1,
                    dx + cellW * 0.52, dy + cellH * 0.52, Math.max(cellW, cellH) * 0.72
                  );
                  scorch.addColorStop(0, 'rgba(15, 23, 42, ' + (0.2 + 0.24 * dmgRatio).toFixed(2) + ')');
                  scorch.addColorStop(0.58, 'rgba(15, 23, 42, ' + (0.1 * dmgRatio).toFixed(2) + ')');
                  scorch.addColorStop(1, 'rgba(15, 23, 42, 0)');
                  cctx.fillStyle = scorch;
                  cctx.fillRect(dx - 5, dy - 5, cellW + 10, cellH + 10);
                  // Draw cracks on damaged blocks (70% -> 10% HP)
                  if (dmgRatio > 0.25) {
                    const arms = dmgRatio > 0.7 ? 6 : dmgRatio > 0.45 ? 4 : 3;
                    const seed = b.col * 7 + b.row * 31 + (team === 'enemy' ? 3 : 0);
                    const mx = dx + cellW * (0.4 + wreckNoise(seed, 1) * 0.2), my = dy + cellH * (0.45 + wreckNoise(seed, 2) * 0.2);
                    cctx.beginPath();
                    for (let i = 0; i < arms; i++) {
                      const a = (i / arms) * Math.PI * 2 + wreckNoise(seed, 10 + i) * 0.8;
                      let px = mx, py = my;
                      cctx.moveTo(px, py);
                      for (let k = 1; k <= 3; k++) {
                        const bend = a + (wreckNoise(seed + k, 20 + i) - 0.5) * 1.3;
                        px += Math.cos(bend) * cellW * 0.11;
                        py += Math.sin(bend) * cellH * 0.11;
                        cctx.lineTo(px, py);
                      }
                    }
                    // a pale lower lip under the dark line makes the crack look cut in
                    cctx.lineJoin = 'round';
                    cctx.save();
                    cctx.translate(0.8, 1);
                    cctx.strokeStyle = 'rgba(255, 236, 205, 0.32)';
                    cctx.lineWidth = 1.4;
                    cctx.stroke();
                    cctx.restore();
                    cctx.strokeStyle = 'rgba(15, 12, 14, 0.85)';
                    cctx.lineWidth = 1.2 + dmgRatio * 1.2;
                    cctx.stroke();
                  }
                }
              }

            }

            // Composite persistent decalLayer (scorch, rims, cracks) in O(1) across BOTH cutaway and exterior views
            const decalLayer = team === 'player' ? playerDecalLayer : enemyDecalLayer;
            cctx.globalCompositeOperation = 'source-atop';
            cctx.drawImage(decalLayer, 0, 0);
              cctx.globalCompositeOperation = 'source-over';
              // the ship in front of the walls' foot (scorched by its own hits only)
              const hullLayer = L.hull;
              const hg = hullLayer.getContext('2d');
              hg.globalCompositeOperation = 'source-over';
              hg.clearRect(0, 0, comp.width, comp.height);
              drawHull(hg);
              hg.globalCompositeOperation = 'source-atop';
              hg.drawImage(decalLayer, 0, 0);
              cctx.drawImage(hullLayer, 0, 0);
            }

            // Holes, torn edges, shadow and back wall: only where something changed.
            if (dirty[team]) {
              const D = dirty[team];
              dirty[team] = null;
              const holeMask = team === 'player' ? playerHoleMask : enemyHoleMask;
              const bandY = Math.round(hullY + 12);
              // 1. front with its holes
              {
                const g = L.cut.getContext('2d');
                const w = D.x1 - D.x0, h = D.y1 - D.y0;
                g.save();
                g.beginPath();
                g.rect(D.x0, D.y0, w, h);
                g.clip();
                g.globalCompositeOperation = 'source-over';
                g.clearRect(D.x0, D.y0, w, h);
                blit(g, L.front, D.x0, D.y0, w, h);
                g.save();
                clipAboveRail(g); // holes never reach the base's rail
                g.globalCompositeOperation = 'destination-out';
                const anyFloorAlive = blocks.some((b) => b.owner === team && b.material !== 'roof' && b.alive);
                if (!anyFloorAlive && !blocks.some((b) => b.owner === team && b.carving)) {
                  // If all lower floors are gone, erase entire upper castle so roof tips never float in mid-air
                  g.fillStyle = '#000000';
                  g.fillRect(0, 0, comp.width, bandY);
                } else {
                  blit(g, holeMask, D.x0, D.y0, w, h);
                  // (the player's own open room is black already: no edge needed there)
                  if (!showCutaway && D.y0 < bandY) paintTornEdge(g, holeMask, D.x0, D.y0, D.x1, Math.min(D.y1, bandY));
                }
                g.restore();
                // The deck rail behind the walls is whole again.
                g.globalCompositeOperation = 'destination-over';
                drawHull(g);
                g.restore();
              }
              // 2. + shadow and the brick back wall: the castle's full shape, in black
              {
                const x0 = Math.max(0, D.x0 - 14), y0 = Math.max(0, D.y0 - 14);
                const x1 = Math.min(comp.width, D.x1 + 14), y1 = Math.min(comp.height, D.y1 + 14);
                const w = x1 - x0, h = y1 - y0;
                cctx.save();
                cctx.beginPath();
                cctx.rect(x0, y0, w, h);
                cctx.clip();
                cctx.globalCompositeOperation = 'source-over';
                cctx.clearRect(x0, y0, w, h);
                blit(cctx, L.cut, x0, y0, w, h);
                cctx.globalCompositeOperation = 'destination-over';
                const yb = Math.min(y1, bandY); // the back wall ends at the deck
                if (y0 < yb) {
                  paintWallShadow(cctx, L.cut, L.wall, x0, y0, x1, yb);
                  blit(cctx, L.wall, x0, y0, w, yb - y0);
                }
                cctx.globalCompositeOperation = 'source-over';
                if (y1 > hullY - 24) paintRubble(cctx, team, ox, hullY);
                cctx.restore();
              }
            }

            // The finished picture of this castle
            ctx.drawImage(comp, -comp.width / 2, -comp.height + 6 - moveBob);

            // A block that was hit and held is knocked back and lights up for a moment.
            if (!showCutaway) {
              for (const b of teamBlocks) {
                if (!b.alive || b.hurtAt === undefined || nowSec - b.hurtAt > 0.34) continue;
                const t = (nowSec - b.hurtAt) / 0.34;
                const k = (1 - t) * (1 - t);
                const R = getBlockCompRect(b);
                const w = R.x1 - R.x0, h = R.y1 - R.y0;
                const x = R.x0 - comp.width / 2, y = R.y0 - comp.height + 6 - moveBob;
                ctx.drawImage(comp, R.x0, R.y0, w, h, x + (b.hurtDir || 1) * Math.cos(t * 11) * 3.5 * k, y - k, w, h);
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = 0.6 * k;
                putSprite(ctx, sprite('blockHit', 64, 64, 32, 32, (g) => {
                  const q = g.createRadialGradient(0, 0, 2, 0, 0, 32);
                  q.addColorStop(0, 'rgba(255,214,150,1)');
                  q.addColorStop(0.5, 'rgba(255,140,50,0.55)');
                  q.addColorStop(1, 'rgba(255,120,40,0)');
                  g.fillStyle = q;
                  g.fillRect(-32, -32, 64, 64);
                }), x + w / 2, y + h / 2, Math.min(w, h) / 44);
                ctx.restore();
              }
            }

            } // end !isWarRig

            // Every block's wooden ledge is bolted to the back wall: it stays when the front breaks and
            // when its hero falls. Behind a front that still stands only the part in a hole shows.
            if (!isWarRig) {
              for (const b of blocks) {
                if (b.owner !== team || b.material === 'roof') continue;
                const seat = getCastleSeatLocal(team, b.col, b.row);
                const lw = Math.round(crewLedgeW(team, b.col, b.row));
                const clip = showCutaway || (!b.alive && !b.carving) ? null : getHeroPeekClip(b, team, seat.lx, seat.ly);
                if (!showCutaway && (b.alive || b.carving) && !clip) continue;
                if (clip) { ctx.save(); ctx.clip(clip); }
                putSprite(ctx, sprite('ledge' + lw, lw + 6, 20, lw / 2 + 3, 3, (g) => drawRigLedge(g, 0, 0, lw, false)), seat.lx, seat.ly + 14 - moveBob);
                if (clip) ctx.restore();
              }
            }

            // Draw wooden room platforms + crew characters (or RIP tombstones) INSIDE cutaway rooms!
            let arrowAt = null;
            const pickedHero = team === 'player' ? crewUnits.find((u) => u.alive && u.owner === 'player' && u.ammo === selectedAmmo && !u.frozen) : null;
            const heroTags = [];
            const throwingUnit = team === 'enemy' ? enemyThrower() : null;
            // the rest of the crew steps back into the shade while one of them throws
            const teamT = team === 'player' ? shootAnimTimer : enemyShootAnimTimer;
            const shadeK = teamT > 0 && shooterOf(team) ? Math.min(1, (THROW_T - teamT) / 0.1, teamT / 0.2) : 0;
            let peekOn = false; // a hole-shaped clip is active for the hero being drawn
            for (const u of crewUnits) {
              if (peekOn) { ctx.restore(); peekOn = false; }
              if (u.owner !== team) continue;
              if (!u.alive && crewUnits.some((other) => other.alive && other.owner === team && other.col === u.col && other.row === u.row)) continue;
              const coverWall = blockAt(team, u.col, u.row);
              const wallDestroyed = !coverWall || !coverWall.alive;
              // Player crew is visible during player's turn cutaway OR after its covering wall breaks/erases;
              // Enemy crew is visible as soon as its covering wall is gone or blasted open!
              // War rig: a hero is out in the open once its box is gone (it then stands on top).
              const rigSeatNow = isWarRig ? getRigSeatLocal(team, u.col, u.row) : null;
              const seatNow = rigSeatNow || getCastleSeatLocal(team, u.col, u.row);
              const crewExposed = isWarRig ? !rigSeatNow.inBox : wallDestroyed;
              // Player crew shows on the player's own turn (the rig opens up) or once exposed;
              // enemy crew stays hidden inside its boxes until that box is blown away.
              // Behind a wall that is still there (or still coming apart) only the part of the hero
              // in front of a torn hole shows, exactly in the shape of that hole.
              const roomOpen = team === 'player' && showCutaway;
              // (an enemy that throws is no exception: its shot comes out of the wall)
              const isThrower = !!throwingUnit && u === throwingUnit;
              if (!roomOpen && ((coverWall && coverWall.carving) || (!crewExposed && u.alive))) {
                const peekClip = getHeroPeekClip(
                  u, team,
                  seatNow.lx,
                  seatNow.ly,
                );
                if (!peekClip) continue;
                if (isWarRig && u.alive && !(nowSec - u.hurtAt < 0.55) && !(shooterOf(team) === u) && !isThrower && drawPeek(u, team, peekClip, rigSeatNow, moveBob)) continue;
                ctx.save();
                ctx.clip(peekClip);
                peekOn = true;
              }

              let ux;
              let uy;
              const isSelected = u.alive && team === 'player' && pickedHero === u;
              const isShootingNow = u.alive && (team === 'player'
                ? shootAnimTimer > 0 && shooterOf(team) === u
                : enemyShootAnimTimer > 0 && shooterOf(team) === u);
              const throwT = team === 'player' ? shootAnimTimer : enemyShootAnimTimer;
              if (isWarRig) {
                // War rig: the hero rides inside its own deck box, seen through an open hatch.
                const seat = rigSeatNow;
                ux = seat.lx;
                uy = seat.ly - moveBob;
                if (seat.inBox && !peekOn && !(team === 'player' && showCutaway)) {
                  // Dark room behind the box window (the box frame is drawn over the hero later)
                  const p = getRigBoxPlace(team, u.col, u.row, moveBob);
                  if (p) {
                    ctx.save();
                    if (team === 'enemy') ctx.scale(-1, 1);
                    roundRectPath(ctx, p.win.x, p.win.y, p.win.w, p.win.h, 4);
                    ctx.fillStyle = 'rgba(12,16,24,0.9)';
                    ctx.fill();
                    const winHurt = u.hurtAt !== undefined ? Math.max(0, 1 - (nowSec - u.hurtAt) / 0.55) : 0;
                    if (winHurt > 0) {
                      ctx.fillStyle = 'rgba(239, 68, 68, ' + (0.55 * winHurt).toFixed(2) + ')';
                      ctx.fill();
                    }
                    ctx.restore();
                  }
                }
              } else {
                ux = seatNow.lx;
                uy = seatNow.ly - moveBob;
              }
              if (isWarRig && roomOpen && isSelected && rigSeatNow.inBox) {
                drawRigLedge(ctx, ux, uy + 15, RIG_GEOM.boxW * getRigDims(team).k * 0.62, true);
              }
              // (the plain ledges are drawn already, under all heroes)
              if (!isWarRig && isSelected) drawRigLedge(ctx, ux, uy + 14, crewLedgeW(team, u.col, u.row), true, 1.1);

              if (!u.alive && u.carried) continue; // carried off by a harpoon (drawn where it ends up)
              if (!u.alive) {
                const age = u.diedAt ? Math.max(0, nowSec - u.diedAt) : 2;
                if (u.flung && age < 0.3) continue; // thrown off: its stone pops up right after
                if (!u.flung && age < RIP_AT) {
                  // Full hero knock-out / fall-down animation before RIP tombstone
                  const fallT = Math.min(1, age / 0.38);
                  const ease = 1 - Math.pow(1 - fallT, 2);
                  const arcY = age < 0.38 ? -Math.sin(fallT * Math.PI) * 10 : 0;
                  const impactBounce = age >= 0.38 && age < 0.56 ? -Math.abs(Math.sin(((age - 0.38) / 0.18) * Math.PI)) * 3 : 0;
                  const fadeAlpha = age > 0.66 ? Math.max(0, 1 - (age - 0.66) / (RIP_AT - 0.66)) : 1;
                  const crewKey = 'crew_' + u.ammo;
                  const spriteSize = heroDrawSize(team);
                  if (extraCrewImgs[crewKey] && extraCrewImgs[crewKey].complete) {
                    ctx.save();
                    ctx.globalAlpha = fadeAlpha;
                    ctx.translate(ux, uy + 15 + arcY + impactBounce);
                    if (team === 'enemy') ctx.scale(-1, 1);
                    const img = extraCrewImgs[crewKey];
                    const aspect = img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
                    const drawW2 = spriteSize * aspect;
                    // ends up lying on its back in the middle of its own ledge
                    ctx.translate(ease * spriteSize * 0.5, -ease * drawW2 * 0.4);
                    ctx.rotate(-ease * (Math.PI / 2));
                    ctx.drawImage(img, -drawW2 / 2, -spriteSize, drawW2, spriteSize);
                    ctx.restore();
                  }
                  continue;
                }

                // Fallen Hero RIP Tombstone + subtle floating soul wisp
                // War rig: the stone stands on the hero's wooden ledge. A tower / wing seat has no
                // ledge of its own once its front is gone, so one is put there; where the piece
                // fell off altogether (nothing left to stand on) there is no stone at all.
                if (isWarRig) {
                  // only a box keeps a floor (its ledge) once broken; a tower or wing that broke
                  // leaves nothing to stand on, so its hero leaves no stone up in the air
                  // every broken piece keeps its back wall, so the stone stands on a ledge on that wall
                  const seatPiece = blocks.find((o) => o.owner === team && o.col === u.col && o.row === u.row);
                  if (seatPiece && seatPiece.rigPart && seatPiece.rigPart !== 'box') {
                    drawRigLedge(ctx, ux, uy + 15, RIG_GEOM.boxW * getRigDims(team).k * 0.5, false);
                  }
                }
                // The stone drops onto the ledge, bounces once and stays there.
                const ripAge = age - (u.flung ? 0.3 : RIP_AT);
                const dropK = Math.min(1, ripAge / RIP_DROP);
                const sinceLand = ripAge - RIP_DROP;
                const dropY = dropK < 1 ? -30 * (1 - dropK * dropK) : sinceLand < 0.18 ? -4 * Math.sin((sinceLand / 0.18) * Math.PI) : 0;
                const press = sinceLand >= 0 && sinceLand < 0.12 ? 0.16 * (1 - sinceLand / 0.12) : 0;
                // War rig: stone sized to the box it stands on (about 60% of a box wide)
                // (kept small: a stone a little under half a box wide)
                const tScale = isWarRig ? (RIG_GEOM.boxW * getRigDims(team).k * 0.4) / 26 : 0.8;

                ctx.save();
                ctx.translate(ux, uy + (isWarRig ? 15 : 14));
                if (sinceLand >= 0 && sinceLand < 0.5) {
                  // dust pushed out to both sides as it lands
                  const k = sinceLand / 0.5;
                  ctx.globalAlpha = 0.55 * (1 - k);
                  ctx.fillStyle = '#cbd5e1';
                  for (const side of [-1, 1]) {
                    for (let i = 0; i < 3; i++) {
                      ctx.beginPath();
                      ctx.arc(side * (9 + (6 + i * 5) * k), -2 - i * 3 * k, 2.2 + 3 * k, 0, Math.PI * 2);
                      ctx.fill();
                    }
                  }
                  ctx.globalAlpha = 1;
                }
                ctx.translate(0, dropY);
                ctx.scale(tScale * (1 + press), tScale * (1 - press));

                putSprite(ctx, sprite('rip' + (isWarRig ? 'rig' : team), 40, 44, 20, 38, (g) => {
                // Subtle eerie ground glow
                const auraCol = isWarRig ? 'rgba(0,0,0,0.38)' : team === 'player' ? 'rgba(125,211,252,0.22)' : 'rgba(248,113,113,0.22)';
                g.fillStyle = auraCol;
                g.beginPath();
                g.ellipse(0, -2, 16, 5, 0, 0, Math.PI * 2);
                g.fill();

                // Main gravestone slab with rounded arch top
                const stoneGrad = g.createLinearGradient(-12, -32, 12, -2);
                stoneGrad.addColorStop(0, '#cbd5e1');
                stoneGrad.addColorStop(0.6, '#94a3b8');
                stoneGrad.addColorStop(1, '#64748b');
                g.fillStyle = stoneGrad;
                g.strokeStyle = '#09090b';
                g.lineWidth = 2.2;
                g.lineJoin = 'round';
                g.beginPath();
                g.moveTo(-12, -4);
                g.lineTo(-11, -22);
                g.quadraticCurveTo(-10, -32, 0, -33);
                g.quadraticCurveTo(10, -32, 11, -22);
                g.lineTo(12, -4);
                g.closePath();
                g.fill();
                g.stroke();

                // Right-side stone bevel shadow
                g.fillStyle = 'rgba(15,23,42,0.22)';
                g.beginPath();
                g.moveTo(2, -32);
                g.quadraticCurveTo(10, -31, 11, -22);
                g.lineTo(12, -4);
                g.lineTo(1, -4);
                g.closePath();
                g.fill();

                // Chipped stone cracks (reference style)
                g.strokeStyle = '#1e293b';
                g.lineWidth = 1.4;
                g.beginPath();
                g.moveTo(-11, -23);
                g.lineTo(-7, -20);
                g.lineTo(-9, -18);
                g.moveTo(11, -13);
                g.lineTo(7, -11);
                g.lineTo(9, -9);
                g.stroke();

                // Stone base plinth
                g.fillStyle = '#94a3b8';
                g.strokeStyle = '#09090b';
                g.lineWidth = 2;
                roundRectPath(g, -15, -5, 30, 6, 2);
                g.fill();
                g.stroke();
                g.fillStyle = '#cbd5e1';
                g.fillRect(-13, -4, 26, 1.5);

                // Engraved "RIP" text
                g.font = '900 9.5px system-ui, sans-serif';
                g.textAlign = 'center';
                g.textBaseline = 'middle';
                g.fillStyle = '#e2e8f0';
                g.fillText('RIP', 0.6, -17.4);
                g.fillStyle = '#1e293b';
                g.fillText('RIP', 0, -18);

                }), 0, 0);
                // (No floating wisp: the stone sits on the box/deck under it, like a real grave.)
                ctx.restore();
                continue;
              }

              // Draw stylized chibi crew character sprite standing on the shelf (with throw lunge!)
              // feet stay planted on the ledge; only the upper body breathes and sways (upperAng)
              const bob = 0;
              // Just hit: knocked back away from the blast, leaning, shaking and blinking.
              const hurtK = u.alive && u.hurtAt !== undefined ? Math.max(0, 1 - (nowSec - u.hurtAt) / 0.55) : 0;
              const knock = hurtK > 0 ? (u.hurtDir || 1) * (9 * hurtK + Math.sin(nowSec * 70) * 2.5 * hurtK) : 0;
              const teamDir = team === 'player' ? 1 : -1;
              // swing progress 0..1; the hand lets go at relP
              const throwP = isShootingNow ? 1 - throwT / THROW_T : 0;
              const relP = THROW_RELEASE / THROW_T;
              // the weight goes onto the back foot while it winds up
              const backK = isShootingNow && throwP < relP ? Math.sin(Math.min(1, throwP / relP) * Math.PI) : 0;
              const windK = isThrower && enemyWind ? Math.min(1, enemyWind.t / (ENEMY_WIND_T * 0.8)) : 0;
              const stepK = isShootingNow && throwP > relP * 0.7 ? Math.sin(Math.min(1, (throwP - relP * 0.7) / (1 - relP * 0.7)) * Math.PI) : 0;
              // The rest of the crew backs the thrower up: while the shot is pulled back they lean
              // in towards the enemy (more with more pull), and the moment it leaves the hand
              // they all hop and cheer.
              const teamAimNow = team === 'player' && turn === 'player' && isAiming && aimHadDragged && !isResolvingShot && !winner;
              const teamThrowP = throwT > 0 ? 1 - throwT / THROW_T : -1;
              const backer = u.alive && !isSelected && !isShootingNow && hurtK === 0;
              let cheerLean = 0;
              let cheerHop = 0;
              if (backer && teamAimNow) cheerLean = 0.07 + 0.1 * aimPower + Math.sin(nowSec * 6 + u.col * 1.7) * 0.015;
              if (backer && teamThrowP >= relP) {
                const k = Math.min(1, (teamThrowP - relP) / (1 - relP));
                cheerHop = Math.sin(k * Math.PI) * (9 + (u.col % 3) * 2);
                cheerLean = 0.06 * (1 - k);
              }
              if (backer && team === 'enemy' && winner === 'enemy' && lossShow > 0) {
                // they beat you: the enemy crew jumps for joy
                cheerHop = Math.abs(Math.sin(nowSec * 7 + u.col * 1.3)) * (11 + (u.col % 3) * 2);
                cheerLean = Math.sin(nowSec * 5 + u.col) * 0.05;
              }
              const cheering = cheerLean !== 0 || cheerHop !== 0;
              // a heavy throw (short-reach heroes) puts the whole body into it
              const heavyK = isShootingNow && isHeavyThrow(u.ammo) ? 1.4 : 1;
              const lunge = (stepK * 20 * heavyK - backK * 6) * teamDir + knock;
              // aiming: the whole hero leans a little with the aim too (feet stay put)
              const aimTilt = isSelected && isAiming && turn === 'player' && !isResolvingShot && !isShootingNow ? aimBodyTurn(throwPose(u.ammo) === 'up' ? 1.25 : aimAngleRad) * 0.25 * teamDir : 0;
              const tilt = aimTilt + stepK * 0.12 * teamDir + (u.hurtDir || 1) * 0.35 * hurtK + cheerLean * teamDir;
              // The thrower squashes down as the shot is pulled back (storing power), then
              // stretches up through the release.
              let squash = 0;
              const heavyS = isHeavyThrow(u.ammo) ? 1.5 : 1;
              if (isSelected && isAiming && turn === 'player' && !isResolvingShot && !isShootingNow) squash = 0.09 * aimPower * heavyS;
              else if (isShootingNow) squash = throwP < relP ? 0.09 * heavyS * (1 - throwP / relP) : -0.06 * heavyS * Math.sin(Math.min(1, (throwP - relP) / 0.25) * Math.PI);
              // Throw pose (upper body twists at the waist, legs stay planted):
              // aiming = wind back (more pull, more lean); firing = whip forward, then settle.
              // Idle life (feet planted): a slow breath that lifts the chest, an easy two-speed sway,
              // and now and then a short lean, forward to eye the enemy or back to stretch.
              const ph = u.col * 1.7 + u.row * 2.3 + (team === 'enemy' ? 0.9 : 0);
              let upperAng = 0;
              if (u.alive) {
                upperAng = Math.sin(nowSec * 1.3 + ph) * 0.032 + Math.sin(nowSec * 3.1 + ph * 1.3) * 0.012;
                const cyc = (nowSec * 0.16 + ph * 0.137) % 1;
                if (cyc < 0.14) upperAng += Math.pow(Math.sin((cyc / 0.14) * Math.PI), 2) * ((u.col + u.row) % 2 ? 0.11 : -0.08);
                if (squash === 0 && hurtK === 0) squash = -Math.max(0, Math.sin(nowSec * 2.2 + ph)) * 0.018;
              }
              if (isShootingNow) {
                // 1) cock back further, 2) a short stop, 3) whip forward through the release, 4) settle
                const p = throwP;
                const startLean = team === 'player' ? aimLean(u.ammo, aimPower, aimAngleRad) : aimLean(u.ammo, 0.8, 0.6);
                // heavy objects cock further back; a thrust (forward pose) barely cocks
                const pose = throwPose(u.ammo);
                const deep = startLean - (isHeavyThrow(u.ammo) ? 0.5 : pose === 'forward' ? 0.25 : 0.4);
                const whip = pose === 'forward' ? 0.5 : pose === 'up' ? 0.35 : 0.8;
                const cockEnd = THROW_COCK / THROW_T, whipAt = THROW_WHIP / THROW_T, whipEnd = relP + 0.08;
                if (p < cockEnd) {
                  const k = p / cockEnd;
                  upperAng = startLean + (deep - startLean) * (k * (2 - k));
                } else if (p < whipAt) {
                  upperAng = deep; // held for a blink: the power is loaded
                } else if (p < whipEnd) {
                  const k = (p - whipAt) / (whipEnd - whipAt);
                  upperAng = deep + (whip - deep) * (k * k * (3 - 2 * k));
                } else {
                  const k = (p - whipEnd) / (1 - whipEnd);
                  upperAng = whip * (1 - k) * (1 - k);
                }
              } else if (windK > 0) {
                upperAng += (aimLean(u.ammo, 0.8, 0.6) - upperAng) * windK * windK * (3 - 2 * windK); // an enemy winding up
              } else if (isSelected && isAiming && turn === 'player' && !isResolvingShot) {
                // pulled back with the power, and turned with the aim: aiming high leans the
                // body back and up, aiming flat or low brings it forward over the throw
                upperAng = aimLean(u.ammo, aimPower, aimAngleRad);
              } else if (isSelected && turn === 'player' && !isResolvingShot && !winner) {
                upperAng = -0.06 + Math.sin(nowSec * 3) * 0.03 + Math.sin(nowSec * 7.3) * 0.008; // ready stance, a little restless
              }
              if (hurtK > 0) upperAng = 0;
              const shade = u.alive && !isShootingNow && hurtK === 0 ? shadeK : 0;
              if (shade > 0) upperAng *= 1 - shade; // (drawn in one piece: no seam shows through)
              const crewKey = 'crew_' + u.ammo;
              const spriteSize = heroDrawSize(team);
              // Standing heroes breathe and sway like the castle's; only far zoomed out (where that
              // motion can't be seen) is a still hero one copy of a small picture.
              const still = isWarRig && overviewK > 0.6 && !isSelected && !isShootingNow && hurtK === 0 && !cheering && !windK ? heroSprite(crewKey, team === 'enemy') : null;
              if (still) {
                const w = spriteSize * still.aspect;
                if (roomOpen) putSprite(ctx, heroGlow(false), ux, uy + 15 + bob - spriteSize * 0.5, (spriteSize * 0.72) / 32);
                ctx.drawImage(still.c, ux - w / 2, uy + 15 + bob - spriteSize, w, spriteSize);
              } else if (extraCrewImgs[crewKey] && extraCrewImgs[crewKey].complete) {
                ctx.save();
                ctx.translate(ux + lunge, uy + 15 + bob - 4 * hurtK - cheerHop);
                ctx.rotate(tilt);
                if (squash !== 0) ctx.scale(1 + squash * 0.7, 1 - squash);
                if (hurtK > 0 && Math.floor(nowSec * 22) % 2 === 0) ctx.globalAlpha = 0.45;
                if (shade > 0) ctx.globalAlpha *= 1 - 0.5 * shade;
                if (team === 'enemy') ctx.scale(-1, 1);
                // Open room on your turn: a soft light behind each hero lifts them off the wall.
                if (team === 'player' && showCutaway && u.alive) {
                  const gr = spriteSize * 0.72;
                  putSprite(ctx, heroGlow(isSelected), 0, -spriteSize * 0.5, gr / 32);
                }
                const pivot = drawHeroRigged(crewKey, spriteSize, upperAng);
                // Everything held moves with the upper body (arms + hands).
                ctx.save();
                ctx.translate(pivot.x, pivot.y);
                ctx.rotate(upperAng);
                ctx.translate(-pivot.x, -pivot.y);

                // Live Rotating Weapon in Hand while Selected / Aiming!
                // (heroes whose sprite already holds the weapon draw no extra one)
                if (isSelected && !SPRITE_HOLDS_WEAPON[u.ammo] && !madmaxShootImgs[u.ammo]) {
                  const weapAngle = isAiming ? -aimAngleRad : -0.35;
                  const heldImg = madmaxHeldImgs[u.ammo];
                  if (heldImg && heldImg.complete && heldImg.naturalWidth > 0) {
                    ctx.save();
                    ctx.translate(4, -spriteSize * 0.45);
                    ctx.rotate(weapAngle);
                    const hw = 26;
                    const hh = hw * (heldImg.naturalHeight / heldImg.naturalWidth);
                    ctx.drawImage(heldImg, -2, -hh / 2, hw, hh);
                    ctx.restore();
                  } else {
                    ctx.save();
                  ctx.translate(6, -18);
                  ctx.rotate(weapAngle);
                  if (u.ammo === 'goblin_bomber') {
                    // Lit bomb held in hand
                    ctx.fillStyle = '#1e293b'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.arc(10, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = '#f97316';
                    ctx.beginPath(); ctx.arc(16, -6, 3.5, 0, Math.PI * 2); ctx.fill();
                  } else if (u.ammo === 'archer') {
                    // Bow + notched arrow
                    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.arc(4, 0, 12, -1.1, 1.1); ctx.stroke();
                    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.5;
                    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(20, 0); ctx.stroke();
                    ctx.fillStyle = '#f59e0b';
                    ctx.beginPath(); ctx.moveTo(18, -4); ctx.lineTo(24, 0); ctx.lineTo(18, 4); ctx.closePath(); ctx.fill();
                  } else if (u.ammo === 'frost_golem') {
                    // Faceted glowing ice crystal boulder in hand
                    ctx.fillStyle = '#0ea5e9'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
                    ctx.beginPath();
                    for (let k = 0; k < 6; k++) {
                      const a = (k / 6) * Math.PI * 2;
                      const r = k % 2 === 0 ? 8.5 : 6.5;
                      if (k === 0) ctx.moveTo(10 + Math.cos(a) * r, Math.sin(a) * r);
                      else ctx.lineTo(10 + Math.cos(a) * r, Math.sin(a) * r);
                    }
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = '#bae6fd';
                    ctx.beginPath(); ctx.moveTo(7, -4); ctx.lineTo(13, -3); ctx.lineTo(10, 3); ctx.closePath(); ctx.fill();
                  } else if (u.ammo === 'pyro_drake') {
                    // Blazing fireball in hand
                    ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 1.8;
                    ctx.beginPath();
                    ctx.moveTo(4, 0);
                    ctx.quadraticCurveTo(10, -10, 20, -2);
                    ctx.quadraticCurveTo(14, 0, 20, 4);
                    ctx.quadraticCurveTo(10, 10, 4, 0);
                    ctx.fill(); ctx.stroke();
                    ctx.fillStyle = '#fef08a';
                    ctx.beginPath(); ctx.arc(10, 0, 4, 0, Math.PI * 2); ctx.fill();
                  } else if (u.ammo === 'wizard') {
                    // Arcane staff with glowing purple orb
                    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.moveTo(-4, 6); ctx.lineTo(18, -2); ctx.stroke();
                    ctx.fillStyle = '#d946ef';
                    ctx.beginPath(); ctx.arc(19, -3, 5.5, 0, Math.PI * 2); ctx.fill();
                  } else {
                    // Hand cannon barrel
                    ctx.fillStyle = '#334155'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2;
                    roundRectPath(ctx, 2, -5, 18, 10, 3); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = '#ef4444';
                    ctx.fillRect(16, -5, 4, 10);
                  }
                  ctx.restore();
                  }
                }
                // Charging object in hand: the selected hero holds the very thing it will
                // throw (its own sprite, or a coloured orb + badge for castle heroes), bobbing,
                // spinning and glowing harder as the aim is pulled back.
                const holdingShot = isShootingNow && throwP < relP;
                if (holdingShot || windK > 0 || (isSelected && !isShootingNow && turn === 'player' && !isResolvingShot && !winner)) {
                  const up = isAiming || holdingShot || windK > 0;
                  const whipK = holdingShot ? Math.max(0, (throwP - THROW_WHIP / THROW_T) / (relP - THROW_WHIP / THROW_T)) : null;
                  drawHandObject(team, u.ammo, spriteSize, team === 'player' ? aimPower : 0.8, up ? (team === 'player' ? aimAngleRad : 0.6) : 0.5, up, whipK, upperAng);
                }
                ctx.restore(); // upper-body space
                ctx.restore();
              } else {
                const charCol =
                  u.ammo === 'goblin_bomber' ? '#22c55e' :
                  u.ammo === 'wizard' ? '#a855f7' :
                  u.ammo === 'archer' ? '#f59e0b' : '#3b82f6';
                ctx.fillStyle = charCol;
                ctx.strokeStyle = '#0f172a';
                roundRectPath(ctx, ux - 11, uy - 8 + bob, 22, 22, 6);
                ctx.fill(); ctx.stroke();
                ctx.fillStyle = u.ammo === 'goblin_bomber' ? '#4ade80' : '#fde68a';
                ctx.beginPath();
                ctx.arc(ux, uy - 16 + bob, 10, 0, Math.PI * 2);
                ctx.fill(); ctx.stroke();
              }

              // Seen through a hole: no labels, unless the hero is out in the open for hits too.
              if (peekOn) {
                ctx.restore();
                peekOn = false;
                if (isWarRig || !((coverWall && coverWall.hiddenByHole) || u.exposedByHole)) continue;
              }

              // War rig: box frame over the hero, so only the window shows it (selected box glows)
              if (isWarRig && rigSeatNow && rigSeatNow.inBox && !(team === 'player' && showCutaway)) {
                drawRigBoxFrame(team, u.col, u.row, moveBob);
                if (isSelected) {
                  const p = getRigBoxPlace(team, u.col, u.row, moveBob);
                  if (p) {
                    ctx.save();
                    if (team === 'enemy') ctx.scale(-1, 1);
                    ctx.lineWidth = 3;
                    ctx.strokeStyle = '#fde047';
                    roundRectPath(ctx, p.x + 1, p.y + p.h - G_BOXH_K(team) + 1, p.w - 2, G_BOXH_K(team) - 2, 5);
                    ctx.stroke();
                    ctx.restore();
                  }
                }
              }

              // Power label neatly centered on the wooden shelf so it never overlaps heroes below (works cleanly for 6 heroes!)
              // (hidden when zoomed out: too small to read, and the bigger heroes need the room)
              if (team === 'player' && overviewK < 0.4 && ammoConfigs && ammoConfigs[u.ammo]) {
                const pwr = u.damage || ammoConfigs[u.ammo].damage;
                const pwrLabel = shotsPerThrow(u.ammo, u.level || 1) > 1 ? shotsPerThrow(u.ammo, u.level || 1) + 'x' + Math.round(pwr * throwDmg(u.ammo)) : String(pwr);
                const label = powerLabel('\u2694' + pwrLabel, isSelected && isWarRig && !roomOpen ? '#fef08a' : isSelected && isWarRig ? '#431407' : '#f8fafc');
                putSprite(ctx, label, ux, uy + 20.5);
              }

              // Castle floors are low: with a hero right above, the arrow points from the side, the HP
              // bar sits just under that ledge and the stars go next to the hero.
              const below = !isWarRig && crewUnits.some((o) => o.owner === team && o.col === u.col && o.row === u.row + 1);
              if (isSelected) arrowAt = below ? { ux: ux - 28, y: uy - 8, side: true } : { ux, y: uy - spriteSize + 8 };

              const drawTags = () => {
              // Mini HP bar for exposed/damaged crew
              const barY = isWarRig ? uy - 33 : below ? uy - 31.5 : uy + 7 - spriteSize;
              if (u.hp < u.maxHp || team === 'enemy') {
                const hpPct = Math.max(0, u.hp / u.maxHp);
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(ux - 18, barY, 36, 6);
                ctx.fillStyle = hpPct > 0.5 ? '#4ade80' : '#ef4444';
                ctx.fillRect(ux - 17, barY + 1, 34 * hpPct, 4);
              }
              // Level stars: one gold star per upgrade (Lvl.2 = 1 star ... Lvl.5 = 4), with a
              // soft glow from Lvl.3 so upgraded heroes stand out.
              const stars = Math.max(0, Math.min(4, (u.level || 1) - 1));
              if (stars > 0) {
                const sy = below ? uy + 4 : barY - 8;
                if (stars >= 2) ctx.globalAlpha = 0.85 + Math.sin(nowSec * 4) * 0.15;
                // (on a tank: at the hero's own feet; above its head they sat on the hero of the next box)
                if (isWarRig) putSprite(ctx, starRow(stars), ux, uy + 11.5, 0.62);
                else putSprite(ctx, starRow(stars), below ? ux + 31 + ((stars - 1) * 9) / 2 : ux, sy);
                ctx.globalAlpha = 1;
              }
              };
              // Behind a torn hole they are cut to the hole like the hero; else drawn over every hero.
              if (peekOn || isWarRig) drawTags();
              else heroTags.push(drawTags);
            }

            if (peekOn) ctx.restore();
            for (const tag of heroTags) tag();
            // Chunky white downward arrow over active player shooter (reference style)
            if (arrowAt) {
              const nudge = Math.sin(nowSec * 6) * 3;
              ctx.save();
              ctx.translate(arrowAt.ux, arrowAt.y);
              if (arrowAt.side) ctx.rotate(-Math.PI / 2);
              ctx.translate(0, nudge);
              ctx.fillStyle = '#ffffff';
              ctx.strokeStyle = '#09090b';
              ctx.lineWidth = 2.8;
              ctx.lineJoin = 'round';
              ctx.beginPath();
              ctx.moveTo(-4.5, -12);
              ctx.lineTo(4.5, -12);
              ctx.lineTo(4.5, -3);
              ctx.lineTo(10, -3);
              ctx.lineTo(0, 7);
              ctx.lineTo(-10, -3);
              ctx.lineTo(-4.5, -3);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }

            // Hit hero: a comic burst on its chest (only where the hero can be seen).
            if (!isWarRig) {
              for (const u of crewUnits) {
                if (u.owner !== team || u.hurtAt === undefined || u.carried || u.flung) continue;
                const t = (nowSec - u.hurtAt) / 0.28;
                if (t < 0 || t >= 1) continue;
                const wall = blockAt(team, u.col, u.row);
                if (!(team === 'player' && showCutaway) && wall && wall.alive && !wall.hiddenByHole && !u.exposedByHole) continue;
                const seat = getCastleSeatLocal(team, u.col, u.row);
                ctx.save();
                ctx.globalAlpha = 1 - t * t;
                putSprite(ctx, sprite('heroHit', 48, 48, 24, 24, (g) => {
                  const star = (n, a, b, col) => {
                    g.fillStyle = col;
                    g.beginPath();
                    for (let i = 0; i < n * 2; i++) {
                      const q = (i / (n * 2)) * Math.PI * 2 - 0.3, rr = i % 2 ? b : a * (0.82 + wreckNoise(i, 5) * 0.18);
                      g.lineTo(Math.cos(q) * rr, Math.sin(q) * rr);
                    }
                    g.closePath();
                    g.fill();
                  };
                  star(9, 23, 12, '#ef4444');
                  star(9, 18, 9, '#fde047');
                  star(9, 11, 6, '#ffffff');
                }), seat.lx, seat.ly + 15 - moveBob - heroDrawSize(team) * 0.5, 0.3 + 0.35 * Math.sqrt(t));
                ctx.restore();
              }
            }

            // Draw clean mini HP bars ONLY for damaged living blocks that are still visually present
            const anyTeamFloorAlive = blocks.some((o) => o.owner === team && o.material !== 'roof' && o.alive);
            // (a war rig draws its own, above: here they hung in the air beside it)
            if (!isWarRig && !showCutaway && anyTeamFloorAlive) {
              for (const b of blocks) {
                if (!b.alive || b.owner !== team || b.hp >= b.maxHp || b.hiddenByHole) continue;
                if (b.material === 'roof' && !blocks.some((o) => o.owner === team && o.col === b.col && o.material !== 'roof' && o.alive)) continue;
                const { x0: colX, w: cellW } = getCastleCol(team, b.col, b.row);
                const pad = 6;
                const dx = -drawW / 2 + colX;
                const [barLo] = getCastleRowSpan(team, b.row, b.col);
                // (on a pointed tower: under its roof)
                const dy = -hullH + 9 - Math.min((CASTLE_GEO.deck - castleWall(team, b.col, b.row)[1]) * CASTLE_K, barLo + 62);
                const hpPct = Math.max(0, b.hp / b.maxHp);
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(dx + pad, dy + 6, cellW - pad * 2, 8);
                ctx.fillStyle = hpPct > 0.5 ? '#4ade80' : hpPct > 0.25 ? '#facc15' : '#ef4444';
                ctx.fillRect(dx + pad + 1, dy + 7, (cellW - pad * 2 - 2) * hpPct, 6);
              }
            }
          } else if (!isRigKey(team === 'player' ? playerRig : enemyRig)) {
            // Castle chassis fallback while its art loads; never for a war rig (that was the
            // castle flash at the start of Mad Max battles, while the fresh WebView loads its art).
            drawChassis(0, 0, team, false);
          }

          if (shieldActive) drawShieldDome(team);
          ctx.restore();
        }
        const introOffset = getIntroOffset();
        // The end of the way: a small barrier (a buoy on the sea). It is there only while you drive
        // up to it or have just run into it, so the rest of your turn the field is clear.
        const mayDrive = !winner && introTimer <= 0 && turn === 'player' && !isResolvingShot && !isAiming && !practiceMode && blocks.length > 0;
        let stopWant = 0;
        if (mayDrive) {
          const lim = driveLimits();
          const hit = nowSec - stopHitAt < 1.1;
          if (!hit && Math.abs(smoothVelocity) > 0.05) stopSide = Math.sign(smoothVelocity);
          const near = stopSide > 0 ? lim.front - playerX : playerX - lim.back;
          if (hit || (Math.abs(smoothVelocity) > 0.05 && near < 130)) stopWant = 1;
          if (stopWant) stopX = stopSide > 0 ? lim.front + getHalfW('player') + 26 : lim.back - getHalfW('player') - 26;
        }
        stopShow += (stopWant - stopShow) * Math.min(1, dt * (stopWant ? 12 : 7));
        if (stopShow > 0.02) drawStop(stopX, stopShow);
        if (winner === 'enemy' && defeatBurn > 0) {
          // Burnt-out look: the defeated castle darkens to a charred silhouette.
          const pcx = playerX - introOffset + playerRecoilX;
          drawFilteredLayer(
            'brightness(' + (1 - 0.8 * defeatBurn).toFixed(3) + ') saturate(' + (1 - 0.7 * defeatBurn).toFixed(3) + ')',
            pcx - 360, getGroundY(pcx) - 820, 720, 880,
            () => drawCastleSprite(pcx - swayK('player') * 60, playerRock + bodyTilt + swayK('player'), 'player', playerShieldActive),
          );
        } else {
          drawCastleSprite(playerX - introOffset + playerRecoilX - swayK('player') * 60, playerRock + bodyTilt + swayK('player'), 'player', playerShieldActive);
        }
        if (winner === 'player' && defeatBurn > 0) {
          // Beaten enemy castle goes dark, like the reference wreck shot.
          const ecx = enemyX + introOffset + enemyRecoilX;
          drawFilteredLayer(
            'brightness(' + (1 - 0.72 * defeatBurn).toFixed(3) + ') saturate(' + (1 - 0.6 * defeatBurn).toFixed(3) + ')',
            ecx - 360, getGroundY(ecx) - 820, 720, 880,
            () => drawCastleSprite(ecx + swayK('enemy') * 60, enemyRock + enemyVel * 0.02 + swayK('enemy'), 'enemy', enemyShieldActive),
          );
        } else {
          drawCastleSprite(enemyX + introOffset + enemyRecoilX + swayK('enemy') * 60, enemyRock + enemyVel * 0.02 + swayK('enemy'), 'enemy', enemyShieldActive);
        }

        // Water in front of both hulls, then the foam round them.
        if (isWater()) {
          drawWaterFront(camX - halfVisW - 60, camX + halfVisW + 60);
          if (blocks.length > 0) {
            drawHullFoam('player', playerX - introOffset + playerRecoilX, introTimer > 0 ? 1 : smoothVelocity);
            drawHullFoam('enemy', enemyX + introOffset + enemyRecoilX, introTimer > 0 ? -1 : enemyVel);
          }
        }

        drawZone();

        // Victory: RIP tombstone pops up on the wrecked enemy deck. (Not on a war rig: each fallen
        // hero already has its own stone there, and this one stood in front of them.)
        if (winner === 'player' && defeatBurn > 0 && !isTeamWarRig('enemy')) {
          const size = castleArtReady ? getCastleDrawSize('enemy') : { drawW: 330, drawH: 420, hullH: 160 };
          const gy = getGroundY(enemyX);
          const baseY = gy - size.hullH * 0.72;
          const pop = Math.min(1, defeatBurn * 1.6);
          const bounce = pop < 1 ? Math.sin(pop * Math.PI) * 0.18 : 0;
          const sc = pop * (1 + bounce);
          const tx = enemyX - 18;
          ctx.save();
          ctx.translate(tx, baseY);
          ctx.scale(sc, sc);
          ctx.lineJoin = 'round';
          ctx.lineWidth = 5;
          ctx.strokeStyle = '#151518';
          // Plinth
          ctx.fillStyle = '#9EA2A8';
          ctx.beginPath();
          ctx.rect(-62, -18, 124, 18);
          ctx.fill(); ctx.stroke();
          // Stone body with rounded top
          const sg = ctx.createLinearGradient(-48, -130, 48, -18);
          sg.addColorStop(0, '#C9CCD1');
          sg.addColorStop(1, '#8D9198');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.moveTo(-46, -18);
          ctx.lineTo(-46, -92);
          ctx.quadraticCurveTo(-46, -134, 0, -134);
          ctx.quadraticCurveTo(46, -134, 46, -92);
          ctx.lineTo(46, -18);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          // Crack + highlight
          ctx.strokeStyle = 'rgba(40,40,46,0.8)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(40, -100); ctx.lineTo(30, -88); ctx.lineTo(36, -78); ctx.lineTo(28, -66);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.beginPath();
          ctx.moveTo(-36, -30); ctx.lineTo(-36, -90); ctx.quadraticCurveTo(-34, -118, -10, -124); ctx.lineTo(-24, -30);
          ctx.closePath();
          ctx.fill();
          // RIP
          ctx.font = '900 34px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#26272B';
          ctx.fillText('RIP', 0, -86);
          ctx.restore();
        }

        // Defeat: real-looking fire on the burnt castle, dark smoke and embers.
        // (the fires are placed on the wreck's outline: only once its last pieces have come off)
        if (winner === 'enemy' && defeatBurn > 0 && !defeatFires && !carves.some((c) => c.team === 'player') && !rigBreaks.some((q) => q.b.owner === 'player') && !dirty.player) {
          defeatFires = buildDefeatFires();
        }
        if (winner === 'enemy' && fireReady < FIRE_N) makeFireFrame();
        if (!winner) fireAge = 0;
        if (winner === 'enemy' && defeatFires && fireReady === FIRE_N) {
          fireAge += dt;
          const FLAMES = defeatFires;
          // each fire catches a moment after the one before it
          const growOf = (fi) => Math.max(0, Math.min(1, fireAge * 1.6 - (fi / FLAMES.length) * 1.3));

          if (!smokePuffSprite) {
            smokePuffSprite = makeRadialSprite([[0, 'rgba(38, 34, 34, 0.62)'], [0.5, 'rgba(58, 53, 52, 0.36)'], [1, 'rgba(80, 75, 74, 0)']], 2);
            fireGlowSprite = makeRadialSprite([[0, 'rgba(255, 140, 40, 0.35)'], [1, 'rgba(255, 80, 20, 0)']], 3);
          }
          ctx.save();
          // Drawn in the wreck's own space, so the fire sits on it and leans with it.
          const burnPose = getRestPose(playerX, 'player');
          const burnSwell = getFloat('player');
          ctx.translate(playerX, burnPose.y + burnSwell.dy);
          ctx.rotate(burnPose.slope + burnSwell.rot);
          // Smoke columns first so flames sit on top.
          for (let fi = 0; fi < FLAMES.length; fi++) {
            const f = FLAMES[fi];
            const grow = growOf(fi);
            if (grow <= 0) continue;
            if (f.kind === 'side' && fi % 3) continue;
            const fx = f.x;
            const fy = f.y;
            for (let puff = 0; puff < 3; puff++) {
              const t = (nowSec * 0.22 + fi * 0.173 + puff * 0.333) % 1;
              const px = fx + Math.sin(nowSec * 1.1 + fi * 1.7 + puff) * (4 + t * 16) + t * 22;
              const py = fy - f.h * 0.7 - t * 230;
              const pr = (16 + t * 52) * grow * (f.kind === 'deck' ? 1.2 : 0.85);
              if (pr <= 0) continue;
              ctx.globalAlpha = Math.min(0.95, (1 - t) * 1.3 * Math.min(1, t * 6)) * grow;
              ctx.drawImage(smokePuffSprite, px - pr, py - pr, pr * 2, pr * 2);
            }
          }
          ctx.globalAlpha = 1;

          // Warm glow on the walls behind the fire.
          ctx.globalCompositeOperation = 'lighter';
          for (let fi = 0; fi < FLAMES.length; fi++) {
            const f = FLAMES[fi];
            const grow = growOf(fi);
            if (grow <= 0) continue;
            const fx = f.x;
            const fy = f.y - f.h * 0.3;
            const gr = f.w * 1.6;
            ctx.globalAlpha = grow * (0.75 + Math.sin(nowSec * 11 + f.phase) * 0.15);
            ctx.drawImage(fireGlowSprite, fx - gr, fy - gr, gr * 2, gr * 2);
          }
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';

          // Flames, kept small so the castle still shows: the deck fires are two layers of the burning strip, out of step and mirrored, so no
          // two look alike; the others one. The ones lower down are drawn last, in front.
          const at = nowSec / FIRE_SECS * FIRE_N;
          for (let fi = FLAMES.length - 1; fi >= 0; fi--) {
            const f = FLAMES[fi];
            const grow = growOf(fi);
            if (grow <= 0) continue;
            for (let layer = 0; layer < (f.kind === 'deck' ? 2 : 1); layer++) {
              const fr = Math.floor(at * (layer ? 1.13 : 1) + fi * 7.3 + layer * 13) % FIRE_N;
              const k = (layer ? 0.72 : 1) * (0.94 + 0.06 * Math.sin(nowSec * 5 + f.phase));
              const w = f.w * 2 * k, h = f.w * 2.6 * k * (0.35 + 0.65 * grow);
              ctx.save();
              ctx.translate(f.x + (layer ? f.w * 0.42 * (f.x < 0 ? 1 : -1) : 0), f.y + h * 0.07);
              if ((fi + layer) % 2) ctx.scale(-1, 1);
              ctx.globalAlpha = Math.min(0.92, grow * 2);
              ctx.drawImage(fireSheet, fr * FIRE_W, 0, FIRE_W, FIRE_H, -w / 2, -h, w, h);
              ctx.restore();
            }
          }
          // embers carried up by the heat
          ctx.globalCompositeOperation = 'lighter';
          for (let k = 0; k < 26; k++) {
            const f = FLAMES[(k * 5) % FLAMES.length];
            const t = (nowSec * (0.28 + (k % 5) * 0.06) + k * 0.377) % 1;
            const x = f.x + Math.sin(k * 3.1) * f.w * 0.6 + Math.sin(nowSec * 2.2 + k) * 10 * t + t * 34;
            const y = f.y - f.w - t * 210;
            ctx.globalAlpha = Math.min(1, fireAge) * (1 - t) * (0.6 + 0.4 * Math.sin(nowSec * 17 + k * 2));
            ctx.fillStyle = k % 3 ? '#FF9A2E' : '#FFD97A';
            const q = 1.1 + (k % 3) * 0.6;
            ctx.beginPath(); ctx.arc(x, y, q, 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
          ctx.restore();
        }

        // 5. Tapered Aiming Cone + Trajectory Dots (hidden when hovering cancel X button)
        if (isAiming && !aimCancelActive && turn === 'player' && !isResolvingShot && ammoConfigs) {
          const baseAim = ammoConfigs[selectedAmmo];
          const aimShooter = crewUnits.find((c) => c.alive && c.owner === 'player' && c.ammo === selectedAmmo);
          const aimLvl = (aimShooter && aimShooter.level) || 1;
          // Same speed the real shot will use (incl. the Sonic Striker speed perk).
          const cfg = { ...baseAim, speedMultiplier: baseAim.speedMultiplier * (HERO_PERK_KIND[selectedAmmo] === 'speed' ? 1 + 0.04 * perkUp(aimLvl) : 1) };
          const origin = getShooterPos('player', selectedAmmo);
          const kind = throwOf(selectedAmmo);
          const rule = ruleOf(selectedAmmo);
          cfg.speedMultiplier *= rule.speed;
          const speed = getShotSpeed('player', aimPower, cfg);
          // Blind hero: the guide sways inside a fan that shows how far the shot can stray.
          const spread = aimShooter && aimShooter.blind > 0 ? blindSpread(aimShooter.blind) : 0;
          const sway = spread ? (Math.sin(nowSec * 4.3) * 0.75 + Math.sin(nowSec * 7.1) * 0.25) * spread : 0;
          drawAimGuide({ kind, origin, speed, rule, spread, sway: sway + waveAim('player'), lvl: aimLvl });
        }

        // 6. Smoke Trails / Flash / Rings
        if (trails.length > 150) trails.splice(0, trails.length - 150);
        for (let i = trails.length - 1; i >= 0; i--) {
          const tr = trails[i];
          tr.life -= dt;
          if (tr.life <= 0) { trails.splice(i, 1); continue; }
          ctx.save();
          if (tr.isDrop) {
            tr.vy += GRAVITY * 0.8 * dt;
            tr.x += tr.vx * dt;
            tr.y += tr.vy * dt;
            if (tr.vy > 0 && tr.y > tr.floor) { ctx.restore(); trails.splice(i, 1); continue; }
            // a drop, drawn out along its way, thinner as it goes
            ctx.globalAlpha = Math.min(1, tr.life * 5) * 0.95;
            const rr = tr.r * (0.55 + 0.45 * Math.min(1, tr.life / (tr.maxLife * 0.6)));
            const sp = Math.hypot(tr.vx, tr.vy) || 1, a = Math.atan2(tr.vy, tr.vx), far = rr + Math.min(22, sp * 0.03);
            ctx.fillStyle = tr.color;
            ctx.beginPath();
            ctx.arc(tr.x, tr.y, rr, a - 1.6, a + 1.6);
            ctx.lineTo(tr.x - Math.cos(a) * far, tr.y - Math.sin(a) * far);
            ctx.closePath();
            ctx.fill();
          } else if (tr.isRipple) {
            const q = 1 - tr.life / tr.maxLife;
            const rr = tr.r + (tr.maxR - tr.r) * (1 - (1 - q) * (1 - q));
            ctx.globalAlpha = 0.85 * (1 - q);
            ctx.strokeStyle = tr.color;
            ctx.lineWidth = 3.4 * (1 - q * 0.5);
            ctx.beginPath(); ctx.ellipse(tr.x, tr.y, rr, rr * 0.17, 0, 0, Math.PI * 2); ctx.stroke();
          } else if (tr.isColumn) {
            // water thrown up by a shot: shoots up, then falls back
            const q = 1 - tr.life / tr.maxLife;
            const ch = tr.maxR * Math.sin(Math.PI * Math.min(1, q * 0.92 + 0.08));
            const cw = tr.r * (1 + q * 0.7);
            ctx.globalAlpha = 0.88 * Math.min(1, (1 - q) * 2.2);
            ctx.fillStyle = tr.color;
            ctx.beginPath();
            ctx.moveTo(tr.x - cw * 1.5, tr.y);
            ctx.quadraticCurveTo(tr.x - cw * 0.55, tr.y - ch * 0.2, tr.x - cw * 0.5, tr.y - ch * 0.85);
            ctx.quadraticCurveTo(tr.x, tr.y - ch * 1.25, tr.x + cw * 0.5, tr.y - ch * 0.85);
            ctx.quadraticCurveTo(tr.x + cw * 0.55, tr.y - ch * 0.2, tr.x + cw * 1.5, tr.y);
            ctx.closePath();
            ctx.fill();
          } else if (tr.isFlame) {
            const sway = Math.sin(nowSec * 18 + (tr.seed || 0)) * 7;
            tr.x += (tr.vx + sway * 1.4) * dt;
            tr.y += tr.vy * dt;
            const prog = 1 - tr.life / tr.maxLife;
            const w = tr.r * (1 - prog * 0.55);
            const h = tr.r * (2.1 - prog * 0.6);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.max(0, (1 - prog * prog) * 0.92);
            ctx.translate(tr.x, tr.y);

            // Outer orange-red pointed flame tongue
            const fg = ctx.createLinearGradient(0, w * 0.4, 0, -h);
            fg.addColorStop(0, '#dc2626');
            fg.addColorStop(0.45, '#f97316');
            fg.addColorStop(0.85, '#fde047');
            fg.addColorStop(1, 'rgba(254, 240, 138, 0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.moveTo(0, w * 0.45);
            ctx.bezierCurveTo(-w * 0.95, w * 0.2, -w * 0.65, -h * 0.45, sway * 0.6, -h);
            ctx.bezierCurveTo(w * 0.65, -h * 0.45, w * 0.95, w * 0.2, 0, w * 0.45);
            ctx.closePath();
            ctx.fill();

            // Inner bright yellow-white core
            ctx.fillStyle = 'rgba(254, 249, 195, 0.85)';
            ctx.beginPath();
            ctx.moveTo(0, w * 0.3);
            ctx.bezierCurveTo(-w * 0.45, w * 0.1, -w * 0.3, -h * 0.25, sway * 0.3, -h * 0.55);
            ctx.bezierCurveTo(w * 0.3, -h * 0.25, w * 0.45, w * 0.1, 0, w * 0.3);
            ctx.closePath();
            ctx.fill();
          } else if (tr.isFlash) {
            // NEW: additive radial burst (muzzle flash / impact flash)
            const prog = 1 - tr.life / tr.maxLife;
            const rad = tr.r * (0.5 + prog * 1.1);
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.max(0, (1 - prog) * 0.95);
            const fc = tr.color || '#fde047';
            const fs = sprite('fl' + fc, 64, 64, 32, 32, (g) => {
              const fg = g.createRadialGradient(0, 0, 0, 0, 0, 32);
              const q = fxRgb(fc);
              fg.addColorStop(0, q[3] < 1 ? fxCol(q, q[3]) : '#ffffff');
              fg.addColorStop(0.3, fxCol(q, 0.75 * q[3]));
              fg.addColorStop(0.62, fxCol(q, 0.22 * q[3]));
              fg.addColorStop(1, fxCol(q, 0));
              g.fillStyle = fg;
              g.fillRect(-32, -32, 64, 64);
            }, 2);
            putSprite(ctx, fs, tr.x, tr.y, rad / 32);
          } else if (tr.isRing) {
            // NEW: expanding shockwave ring
            const prog = 1 - tr.life / tr.maxLife;
            const eased = 1 - Math.pow(1 - prog, 3);
            const rad = tr.r + (tr.maxR - tr.r) * eased;
            ctx.globalAlpha = Math.max(0, (1 - prog) * 0.85);
            putSprite(ctx, fxRingPic(tr.color || '#fed7aa'), tr.x, tr.y, rad / 46);
          } else if (tr.isCone) {
            // cannon flame: a stretched flash pointing out of the barrel
            const prog = 1 - tr.life / tr.maxLife;
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.max(0, 1 - prog);
            ctx.translate(tr.x, tr.y);
            ctx.rotate(tr.ang);
            const L = tr.len * (0.6 + prog * 0.6), W = tr.wid * (1 - prog * 0.4);
            for (const [f, col] of [[1, 'rgba(249,115,22,0.85)'], [0.7, 'rgba(253,224,71,0.9)'], [0.38, 'rgba(255,255,255,0.95)']]) {
              const g = ctx.createRadialGradient(L * 0.25 * f, 0, 0, L * 0.25 * f, 0, L * 0.6 * f);
              g.addColorStop(0, col);
              g.addColorStop(1, 'rgba(249,115,22,0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.ellipse(L * 0.45 * f, 0, L * 0.55 * f, W * 0.5 * f, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          } else if (tr.isSmoke) {
            tr.x += tr.vx * dt;
            tr.y += tr.vy * dt;
            const prog = 1 - tr.life / tr.maxLife;
            const rad = tr.r + (tr.maxR - tr.r) * prog;
            if (tr.v === undefined) { tr.v = Math.floor(Math.random() * 3); tr.rot = Math.random() * 6.28; }
            fxPutPuff(tr.color || 'soot', tr.v, prog, tr.x, tr.y, rad * 1.15, tr.rot, Math.min(1, (1 - prog) * 2) * 0.75);
          } else if (tr.isDust) {
            tr.x += tr.vx * dt;
            tr.y += tr.vy * dt;
            tr.vx *= Math.pow(0.35, dt);
            tr.vy *= Math.pow(0.35, dt);
            const prog = 1 - tr.life / tr.maxLife;
            const rad = tr.r + (tr.maxR - tr.r) * prog;
            if (tr.v === undefined) { tr.v = Math.floor(Math.random() * 3); tr.rot = Math.random() * 6.28; }
            fxPutPuff(tr.color || '#e2e8f0', tr.v, prog, tr.x, tr.y, rad * 1.2, tr.rot + prog * 0.5, Math.min(1, (1 - prog) * 2.2) * 0.9);
          } else {
            if (tr.vx) tr.x += tr.vx * dt;
            if (tr.vy) tr.y += tr.vy * dt;
            ctx.globalAlpha = Math.min(1, tr.life * 1.6);
            ctx.fillStyle = tr.color;
            ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r * (tr.life * 2), 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }

        drawRiding(() => {
          drawBurning();
          drawMelts();
          drawZaps(dt);
          drawSurges();
          drawFrozen();
        });

        // Plasma Gunner's stuck bombs: blinking faster and faster, then boom
        const drumImg = madmaxShootImgs.wardrum_bruiser;
        for (const q of droppingDrums) {
          if (!drumImg || !drumImg.complete || !drumImg.naturalWidth) continue;
          const dw = (SHOOT_FIT.wardrum_bruiser || { fly: 50 }).fly * SHOT_SIZE;
          const dh = dw * (drumImg.naturalHeight / drumImg.naturalWidth);
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(q.rot);
          ctx.drawImage(drumImg, -dw / 2, -dh / 2, dw, dh);
          // about to go: it glows hot
          if (q.landT) {
            ctx.globalCompositeOperation = 'lighter';
            const k = Math.min(1, (q.t - q.landT) / 0.28);
            const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, dw * 0.7);
            gl.addColorStop(0, 'rgba(255,230,160,' + 0.8 * k + ')');
            gl.addColorStop(1, 'rgba(251,146,60,0)');
            ctx.fillStyle = gl;
            ctx.beginPath();
            ctx.arc(0, 0, dw * 0.7, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        for (const q of stickyBombs) {
          const stickImg = madmaxShootImgs[q.cfg.id] || madmaxShootImgs.plasma_gunner;
          const left = q.fuse - q.t;
          const rate = left < 0.35 ? 18 : left < 0.7 ? 10 : 5;
          const blink = Math.sin(q.t * rate * Math.PI) > 0;
          const pulse = 1 + (left < 0.35 ? 0.15 * Math.sin(q.t * 60) : 0);
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.scale(pulse, pulse);
          if (stickImg && stickImg.complete && stickImg.naturalWidth > 0) {
            const sw = (SHOOT_FIT[q.cfg.id] || SHOOT_FIT.plasma_gunner || { fly: 46 }).fly * SHOT_SIZE;
            const sh = sw * (stickImg.naturalHeight / stickImg.naturalWidth);
            ctx.save();
            ctx.rotate(q.ang);
            ctx.drawImage(stickImg, -sw / 2, -sh / 2, sw, sh);
            ctx.restore();
          }
          if (blink) {
            ctx.globalCompositeOperation = 'lighter';
            const r = 16 + (left < 0.35 ? 8 : 0);
            const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
            gl.addColorStop(0, 'rgba(255,255,255,0.95)');
            gl.addColorStop(0.3, 'rgba(56,189,248,0.8)');
            gl.addColorStop(1, 'rgba(56,189,248,0)');
            ctx.fillStyle = gl;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        // Fallen heroes thrown off their castle / tank, tumbling through the air
        for (const q of flungHeroes) {
          const spr = heroSprite(q.crew, q.flip);
          if (!spr) continue;
          const w = q.size * spr.aspect;
          ctx.save();
          ctx.globalAlpha = q.fade;
          ctx.translate(q.x, q.y);
          ctx.rotate(q.rot);
          ctx.drawImage(spr.c, -w / 2, -q.size * 0.55, w, q.size);
          ctx.restore();
        }
        // Sonic Striker: the harpooned hero is carried off on the harpoon, then a stone where it lands
        for (const q of pinnedShots) {
          const after = q.landed ? q.t - q.landT : -1;
          const pinImg = madmaxShootImgs[q.id || 'sonic_striker'];
          // the chain stays taut from the thrower to the hooked hero while it is pulled off
          if (q.from && !q.landed) drawChain(q.from.x, q.from.y, q.x, q.y);
          if (after < 0.6) {
            // the hero, skewered and tumbling back, fading once it has landed
            const spr = heroSprite(q.crew, q.heroFlip);
            if (spr) {
              const w = q.size * spr.aspect;
              ctx.save();
              ctx.globalAlpha = after > 0 ? Math.max(0, 1 - after / 0.6) : 1;
              ctx.translate(q.x, q.y);
              ctx.rotate(q.rot || 0);
              ctx.drawImage(spr.c, -w / 2, -q.size * 0.55, w, q.size);
              ctx.restore();
            }
          }
          if (pinImg && pinImg.complete && pinImg.naturalWidth > 0 && after < 1.6) {
            const fit = SHOOT_FIT[q.id || 'sonic_striker'];
            const sw = fit.fly * SHOT_SIZE, sh = sw * (pinImg.naturalHeight / pinImg.naturalWidth);
            ctx.save();
            ctx.globalAlpha = after > 1.2 ? Math.max(0, (1.6 - after) / 0.4) : 1;
            ctx.translate(q.x + q.dir * 10, q.y);
            ctx.rotate(q.ang + (q.landed ? Math.sin(Math.min(1, after * 6) * Math.PI) * 0.08 : 0));
            if (fit.rot) ctx.rotate(fit.rot);
            if (q.flip) ctx.scale(1, -1);
            ctx.drawImage(pinImg, -sw * fit.ax, -sh / 2, sw, sh);
            ctx.restore();
          }
          if (q.landed) {
            // a small stone where the hero ended up
            const a = Math.min(1, (after - 0.3) / 0.3);
            if (a > 0) {
              const gy = Math.min(getGroundY(q.x) - 2, q.y + q.size * 0.4);
              ctx.save();
              ctx.globalAlpha = a;
              ctx.translate(q.x, gy);
              ctx.fillStyle = '#94a3b8';
              ctx.strokeStyle = '#334155';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(-10, 0);
              ctx.lineTo(-10, -16);
              ctx.arc(0, -16, 10, Math.PI, 0);
              ctx.lineTo(10, 0);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#334155';
              ctx.font = 'bold 7px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText('RIP', 0, -12);
              ctx.restore();
            }
          }
        }
        // The streak the throwing hand leaves in the air: thin where it began, wide where it let go.
        handTrail = handTrail.filter((q) => nowSec - q.t < 0.24);
        for (const team of ['player', 'enemy']) {
          const pts = handTrail.filter((q) => q.team === team);
          if (pts.length < 2) continue;
          ctx.save();
          ctx.lineCap = 'round';
          for (const [col, wide, al] of [[throwColor(pts[0].ammo), 0.62, 0.5], ['#fffbe6', 0.24, 0.85]]) {
            ctx.strokeStyle = col;
            for (let i = 1; i < pts.length; i++) {
              ctx.globalAlpha = al * Math.max(0, 1 - (nowSec - pts[i].t) / 0.24);
              ctx.lineWidth = Math.max(0.6, pts[i].s * wide * (i / (pts.length - 1)));
              ctx.beginPath();
              ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
              ctx.lineTo(pts[i].x, pts[i].y);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
        // 7. Styled Projectiles (Lit Bomb, Feathered Arrow, Iron Ball, Arcane Orb)
        for (const p of projectiles) {
          if (p.splashed) continue; // under water
          if (p.meteor) { drawMeteor(p); continue; }
          if (!p.rising) drawTail(p);
          if (p.chainFrom) drawChain(p.chainFrom.x, p.chainFrom.y, p.x, p.y);
          if (p.skyX !== undefined) drawSkyMark(p.skyX, p.targetOwner, GUIDE.sky, 0.75); // both sides see where it will land
          ctx.save();
          if (p.strike) {
            // against the wall: it squashes on it and springs back, a bomb shivers before it goes
            const S = p.strike;
            const near = S.t < 0 ? 1 + S.t / S.go : 1;
            const spot = { x: S.x0 + (S.x - S.x0) * near, y: S.y0 + (S.y - S.y0) * near };
            const at = S.rest ? wallSpot(p.targetOwner, spot.x, spot.y) : spot;
            const a = Math.atan2(p.vy, p.vx), sq = S.t < 0 ? 1 : 1 - 0.24 * Math.max(0, 1 - S.t / 0.12);
            const late = S.hold > 0.1 ? Math.max(0, (S.t - 0.1) / (S.hold - 0.1)) : 0;
            ctx.translate(at.x + Math.sin(S.t * 90) * 2 * late, at.y);
            ctx.rotate(a);
            ctx.scale(sq * (1 + 0.18 * late), (2 - sq) * (1 + 0.18 * late));
            ctx.rotate(-a);
            const big = shotSize(p) * shotScale();
            ctx.scale(big, big);
            drawShotBody(p, true);
            ctx.restore();
            continue;
          }
          const relE = p.relDx !== undefined ? Math.pow(Math.max(0, 1 - p.age / 0.16), 2) : 0;
          ctx.translate(p.x + (relE ? p.relDx * relE : 0), p.y + (relE ? p.relDy * relE : 0));
          const big = (p.size || 1) + (shotSize(p) * shotScale() - (p.size || 1)) * Math.min(1, p.age / 0.25);
          ctx.scale(big, big);
          if (relE) { const rs = 1 + (p.relS - 1) * relE; ctx.scale(rs, rs); }
          // a soft light round it, so it reads clearly against any sky (a solid object only a hint)
          ctx.globalAlpha = fxKind(p.cfg) === 'knock' ? 0.3 : 0.6;
          putSprite(ctx, fxGlow(p.cfg.trailColor || '#fde68a'), 0, 0, 1.15);
          ctx.globalAlpha = 1;

          drawShotBody(p, !!p.strike);
          ctx.restore();
        }

        // 8. Real Castle Texture Debris & Splinters
        for (let i = debris.length - 1; i >= 0; i--) {
          const d = debris[i];
          d.life -= simDt;
          if (d.life <= 0) { debris.splice(i, 1); continue; }
          d.vy += GRAVITY * simDt;
          d.x += d.vx * simDt;
          d.y += d.vy * simDt;
          if (isWater()) {
            if (d.y > getSurfaceY(d.x) + 3) {
              if (Math.random() < 0.35) spawnSplash(d.x, 0.2);
              debris.splice(i, 1);
              continue;
            }
          }
          const debrisGround = getGroundY(d.x);
          if (d.y > debrisGround - d.size / 2) { d.y = debrisGround - d.size / 2; d.vy *= -0.32; d.vx *= 0.72; d.vrot *= 0.75; }
          d.rot += d.vrot * simDt;
          ctx.save();
          ctx.globalAlpha = Math.min(1, d.life * 1.6);
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          const hs = d.size / 2;
          ctx.beginPath();
          ctx.moveTo(-hs, -hs * 0.75);
          ctx.lineTo(hs * 0.8, -hs);
          ctx.lineTo(hs, hs * 0.65);
          ctx.lineTo(-hs * 0.65, hs);
          ctx.closePath();
          ctx.fillStyle = d.color;
          if (d.shard) {
            // a splinter: pointed at both ends, one side in the light
            const w = d.size * d.slim;
            ctx.beginPath();
            ctx.moveTo(-d.size, 0); ctx.lineTo(-d.size * 0.1, -w); ctx.lineTo(d.size, 0); ctx.lineTo(-d.size * 0.1, w);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = d.shard;
            ctx.beginPath();
            ctx.moveTo(-d.size, 0); ctx.lineTo(d.size, 0); ctx.lineTo(-d.size * 0.1, w);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            continue;
          }
          ctx.fill();
          if (d.img) {
            ctx.save();
            ctx.clip();
            ctx.drawImage(d.img, d.sx, d.sy, d.sw, d.sh, -hs, -hs, d.size, d.size);
            ctx.restore();
          }
          ctx.strokeStyle = 'rgba(20, 12, 9, 0.55)';
          ctx.lineWidth = 0.9;
          ctx.stroke();
          ctx.restore();
        }

        // 8b. Directional Velocity-Stretched Sparks
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.life -= simDt;
          if (s.life <= 0) { sparks.splice(i, 1); continue; }
          if (s.glint) {
            const slow = Math.exp(-3.2 * simDt), q = s.life / s.maxLife;
            s.vx *= slow;
            s.vy = s.vy * slow - 40 * simDt;
            s.x += s.vx * simDt;
            s.y += s.vy * simDt;
            ctx.save();
            ctx.globalAlpha = Math.min(1, q * 2);
            putSprite(ctx, fxStar(s.color), s.x, s.y, (s.glint / 11) * (0.55 + 0.45 * Math.sin(nowSec * 16 + s.ph)) * Math.min(1, q * 1.6 + 0.2));
            ctx.restore();
            continue;
          }
          s.vy += GRAVITY * 0.65 * simDt;
          s.x += s.vx * simDt;
          s.y += s.vy * simDt;
          ctx.save();
          ctx.globalAlpha = Math.min(1, s.life / s.maxLife * 1.5);
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 1.2 + 1.6 * Math.min(1, s.life / s.maxLife);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.vx * 0.032, s.y - s.vy * 0.032);
          ctx.stroke();
          ctx.restore();
        }

        // 8c. Pooled Real-Texture Castle Shards (Step 2)
        for (let i = textureShards.length - 1; i >= 0; i--) {
          const s = textureShards[i];
          if (s.melt) {
            s.mt = (s.mt || 0) + simDt;
            const u = Math.max(0, Math.min(1, (s.mt - s.melt.delay) / s.melt.dur));
            if (u >= 1) { releasePooledCanvas(s.canvas); textureShards.splice(i, 1); continue; }
            const f = 1 - u;
            const sw = s.sw || s.w, sh = s.sh || s.h;
            ctx.save();
            ctx.translate(s.x, s.y);
            ctx.rotate(s.rot);
            const wv = s.w * (1 + 0.18 * u); // slumps wider as it goes soft
            ctx.drawImage(s.canvas || s.src, s.sx || 0, (s.sy || 0) + sh * u, sw, sh * f, -wv / 2, s.h / 2 - s.h * f, wv, s.h * f);
            if (u > 0) {
              ctx.globalCompositeOperation = 'lighter';
              const ty = s.h / 2 - s.h * f;
              const g = ctx.createLinearGradient(0, ty - 4, 0, ty + 14);
              g.addColorStop(0, 'rgba(255,200,90,0.9)');
              g.addColorStop(1, 'rgba(255,90,0,0)');
              ctx.fillStyle = g;
              ctx.fillRect(-wv / 2, ty - 4, wv, 18);
            }
            ctx.restore();
            if (u > 0 && Math.random() < 0.3 && sparks.length < 120) {
              sparks.push({ x: s.x + (Math.random() - 0.5) * s.w * 0.8, y: s.y + s.h / 2 - s.h * f, vx: (Math.random() - 0.5) * 10, vy: 30 + Math.random() * 40, life: 0.45, maxLife: 0.5, color: Math.random() < 0.5 ? '#fb923c' : '#fde047' });
            }
            continue;
          }
          if (s.hold > 0) {
            // still in place, shaking loose
            s.hold -= simDt;
            ctx.save();
            ctx.translate(s.x + Math.sin(nowSec * 90 + i) * 1.5, s.y);
            ctx.rotate(s.rot);
            ctx.drawImage(s.src, s.sx, s.sy, s.sw, s.sh, -s.w / 2, -s.h / 2, s.w, s.h);
            ctx.restore();
            continue;
          }
          s.life -= simDt;
          if (s.life <= 0) {
            releasePooledCanvas(s.canvas);
            textureShards.splice(i, 1);
            continue;
          }
          s.vy += GRAVITY * 0.92 * simDt;
          s.x += s.vx * simDt;
          s.y += s.vy * simDt;
          if (isWater() && s.y > getSurfaceY(s.x) + 4) {
            if (Math.random() < 0.6) spawnSplash(s.x, 0.3);
            releasePooledCanvas(s.canvas);
            textureShards.splice(i, 1);
            continue;
          }
          const sg = getGroundY(s.x);
          if (s.y > sg - s.h * 0.4) {
            s.y = sg - s.h * 0.4;
            s.vy *= -0.35;
            s.vx *= 0.7;
            s.vr *= 0.72;
          }
          s.rot += s.vr * simDt;
          ctx.save();
          ctx.globalAlpha = Math.min(1, s.life * 1.5);
          ctx.translate(s.x, s.y);
          ctx.rotate(s.rot);
          ctx.drawImage(s.canvas || s.src, s.sx || 0, s.sy || 0, s.sw || s.w, s.sh || s.h, -s.w / 2, -s.h / 2, s.w, s.h);
          ctx.restore();
        }

        drawSpent();

        // 9. Bursts: each lights up once, then its puffs live on their own.
        for (let i = explosions.length - 1; i >= 0; i--) {
          const ex = explosions[i];
          if (!ex.lit) {
            ex.lit = true;
            fxBlast(ex.kind || 'fire', ex.x, ex.y, ex.scale || 1, ex.dirX || 0, ex.dirY === undefined ? 1 : ex.dirY, !!ex.small);
          }
          ex.age = (ex.age || 0) + dt;
          ex.life = Math.max(0, 1 - ex.age / 0.9);
          if (ex.life <= 0) explosions.splice(i, 1);
        }
        drawPuffs(simDt);

        // Ambient Floating Arena Motes (Pollen / Snow / Embers / Crystal Sparkles)
        const baseAmbientTheme = (currentArena && currentArena.theme ? currentArena.theme : 'jungle').replace('madmax_', '');
        const moteColor =
          baseAmbientTheme === 'lava' ? '#fb923c' :
          baseAmbientTheme === 'crystal' ? '#e879f9' :
          baseAmbientTheme === 'snow' ? '#ffffff' : '#fef08a';
        for (const m of ambientMotes) {
          m.x += m.vx * dt;
          m.y += (baseAmbientTheme === 'snow' ? Math.abs(m.vy) : m.vy) * dt;
          const moteFloor = isWater() ? getSurfaceY(m.x) - 10 : GROUND_Y;
          if (m.y < 60) m.y = moteFloor - 30;
          if (m.y > moteFloor) m.y = 70;
          if (m.x < 0) m.x = WORLD_W;
          if (m.x > WORLD_W) m.x = 0;
          ctx.save();
          ctx.globalAlpha = m.alpha;
          ctx.fillStyle = moteColor;
          ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        // Brief Impact Flash
        if (impactFlash > 0) {
          impactFlash = Math.max(0, impactFlash - dt * 2.2);
          ctx.fillStyle = 'rgba(255, 247, 237, ' + impactFlash.toFixed(2) + ')';
          ctx.fillRect(0, 0, WORLD_W, WORLD_H);
        }

        drawRiding(() => {
          drawHeroFxBadges();
          drawFishLatches(dt);
        });

        // 10. Floating numbers and words
        drawFloatTexts(dt);

        if (!winner) drawBlindSign('enemy');
        const anyBlind = !winner && blindHeroes('player').length > 0;
        const worldView = anyBlind ? ctx.getTransform() : null;
        ctx.restore();

        // The selected hero is blind: a pulsing haze closes in from the screen edges.
        const nextShooter = anyBlind ? playerShooter() : null;
        const blindNow = !!nextShooter && nextShooter.blind > 0;
        blindGlow = blindNow ? Math.min(1, blindGlow + dt * 2.5) : Math.max(0, blindGlow - dt * 3);
        if (blindGlow > 0) {
          const bw = canvas.width;
          const bh = canvas.height;
          const ba = blindGlow * (0.72 + Math.sin(nowSec * 3.5) * 0.13);
          ctx.save();
          ctx.setTransform(bw / 2, 0, 0, bh / 2, bw / 2, bh / 2); // unit circle = screen-shaped oval
          const haze = ctx.createRadialGradient(0, 0, 0.72, 0, 0, 1.42);
          haze.addColorStop(0, 'rgba(237, 233, 254, 0)');
          haze.addColorStop(0.5, 'rgba(221, 214, 254, ' + (ba * 0.55).toFixed(3) + ')');
          haze.addColorStop(1, 'rgba(167, 139, 250, ' + ba.toFixed(3) + ')');
          ctx.fillStyle = haze;
          ctx.fillRect(-1, -1, 2, 2);
          ctx.restore();
        }
        if (anyBlind) drawBlindSign('player', worldView);
        else blindSignAt = BLIND_SIGN_SPOTS[0];

        // Screen-space Cancel Aim (X) button at the exact first-touch point
        if (isAiming && aimHadDragged && turn === 'player' && !isResolvingShot && !winner) {
          const dpr = Math.min(window.devicePixelRatio || 1, renderRes);
          ctx.save();
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          // Dashed slingshot tether from first touch to current finger
          ctx.strokeStyle = aimCancelActive ? 'rgba(239, 68, 68, 0.7)' : 'rgba(255, 255, 255, 0.45)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(dragStart.x, dragStart.y);
          ctx.lineTo(aimCurr.x, aimCurr.y);
          ctx.stroke();
          ctx.setLineDash([]);

          // Circular Cancel (X) badge at first touch
          const r = aimCancelActive ? 28 : 22;
          ctx.fillStyle = aimCancelActive ? 'rgba(220, 38, 38, 0.94)' : 'rgba(15, 23, 42, 0.84)';
          ctx.strokeStyle = aimCancelActive ? '#fecaca' : 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = aimCancelActive ? 3 : 2;
          ctx.beginPath();
          ctx.arc(dragStart.x, dragStart.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // X icon inside circle
          const xr = aimCancelActive ? 9 : 7;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(dragStart.x - xr, dragStart.y - xr);
          ctx.lineTo(dragStart.x + xr, dragStart.y + xr);
          ctx.moveTo(dragStart.x + xr, dragStart.y - xr);
          ctx.lineTo(dragStart.x - xr, dragStart.y + xr);
          ctx.stroke();

          if (aimCancelActive) {
            ctx.font = '11px ' + FONT;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fecaca';
            ctx.fillText('CANCEL', dragStart.x, dragStart.y - r - 8);
          }
          ctx.restore();
        }
        drawParty(realDt);
        drawVibe(realDt);
      }

      postToRN({ type: 'ENGINE_READY' });
      requestAnimationFrame(animate);
    })();
  </script>
</body>
</html>`;