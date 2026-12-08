import { GAME_ATLAS_FRAMES, GAME_ATLAS_URI } from './gameAtlas';
import { ARENA_BACKGROUND_URIS } from './arenaBackgrounds';
import { EXTRA_CREW_URIS } from './extraCrewSprites';
import { EXTRA_ROOF_URIS } from './extraRoofSprites';
import { EXTRA_HULL_URIS } from './extraHullSprites';
import { EXTRA_RIG_URIS, RIG_GEOM, RIG_SLOT_KINDS, RIG_TOP_KINDS } from './extraRigSprites';
import { MADMAX_HELD_URIS, MADMAX_SHOOT_URIS } from './madmaxWeaponSprites';

export const ENGINE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>IRONFORT</title>
  <style>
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

      // Sound playback lives in the native layer (bundled WAV assets), so UI
      // clicks and battle events share one mixed sound set. The engine only
      // reports events; 'silent: true' means this hit makes no sound.

      function sfx(name) {
        postToRN({ type: 'SFX', name: name });
      }

      // Each hero belongs to a sound family: it decides the launch and impact sound.
      const SOUND_FAMILY = {
        iron_ball: 'cannon', iron_bastion: 'cannon', steam_juggernaut: 'cannon', forge_hammer: 'cannon', wasteland_chief: 'cannon',
        goblin_bomber: 'bomb', scrap_raider: 'bomb', drill_miner: 'bomb',
        archer: 'arrow', arctic_harpooner: 'arrow', chain_hooker: 'arrow',
        wizard: 'magic', amethyst_mage: 'magic', crystal_breaker: 'magic', crystal_miner: 'magic',
        frost_golem: 'frost', frost_wastelander: 'frost', ice_pickaxer: 'frost', frost_brawler: 'frost',
        pyro_drake: 'fire', lava_forged: 'fire', magma_blaster: 'fire', molten_caster: 'fire',
        plasma_gunner: 'energy', sonic_striker: 'energy',
        scrap_cleaver: 'throw',
      };
      const SHOT_SOUND = {
        cannon: 'shot_cannon', bomb: 'shot_bomb', arrow: 'shot_arrow', magic: 'shot_magic',
        frost: 'shot_frost', fire: 'shot_fire', energy: 'shot_energy', throw: 'shot_throw',
      };
      const HIT_SOUND = {
        cannon: 'hit_explosion', bomb: 'hit_explosion', arrow: 'hit_arrow', magic: 'hit_magic',
        frost: 'hit_frost', fire: 'hit_fire', energy: 'hit_energy', throw: 'hit_explosion',
      };
      const CRACK_SOUND = { wood: 'crack_wood', roof: 'crack_wood', stone: 'crack_stone', reinforced: 'crack_metal' };
      function soundFamily(ammoId) {
        return SOUND_FAMILY[ammoId] || 'cannon';
      }
      function impactSound(ammoId, castleHit) {
        const fam = soundFamily(ammoId);
        // Light projectiles landing in the dirt just thud.
        if (!castleHit && (fam === 'arrow' || fam === 'throw')) return 'hit_ground';
        return HIT_SOUND[fam];
      }

      // Global clock (seconds). Shared so impact / collapse code can timestamp events safely.
      let nowSec = 0;

      // Offscreen composite canvases for clean source-atop jagged destruction
      const playerComp = document.createElement('canvas');
      playerComp.width = 360; playerComp.height = 460;
      const playerCompCtx = playerComp.getContext('2d');
      const playerHoleMask = document.createElement('canvas');
      playerHoleMask.width = 360; playerHoleMask.height = 460;
      const playerHoleCtx = playerHoleMask.getContext('2d');
      const playerDecalLayer = document.createElement('canvas');
      playerDecalLayer.width = 360; playerDecalLayer.height = 460;
      const playerDecalCtx = playerDecalLayer.getContext('2d');

      const enemyComp = document.createElement('canvas');
      enemyComp.width = 360; enemyComp.height = 460;
      const enemyCompCtx = enemyComp.getContext('2d');
      const enemyHoleMask = document.createElement('canvas');
      enemyHoleMask.width = 360; enemyHoleMask.height = 460;
      const enemyHoleCtx = enemyHoleMask.getContext('2d');
      const enemyDecalLayer = document.createElement('canvas');
      enemyDecalLayer.width = 360; enemyDecalLayer.height = 460;
      const enemyDecalCtx = enemyDecalLayer.getContext('2d');

      const FLOOD_W = 90;
      const FLOOD_H = 115;
      const floodCanvas = document.createElement('canvas');
      floodCanvas.width = FLOOD_W; floodCanvas.height = FLOOD_H;
      const floodCtx = floodCanvas.getContext('2d', { willReadFrequently: true });
      const floodVisited = new Uint8Array(FLOOD_W * FLOOD_H);
      const floodQueue = new Int32Array(FLOOD_W * FLOOD_H);

      let playerDamageVersion = 0;
      let enemyDamageVersion = 0;

      // Single cached WebP Sprite Atlas (2048x2048 max) for all castle & crew sprites
      const ATLAS_FRAMES = ${JSON.stringify(GAME_ATLAS_FRAMES)};
      const EXTRA_CREW_DATA = ${JSON.stringify(EXTRA_CREW_URIS)};
      const extraCrewImgs = {};
      for (const k in EXTRA_CREW_DATA) {
        const im = new Image();
        im.src = EXTRA_CREW_DATA[k];
        extraCrewImgs[k] = im;
      }
      const MADMAX_HELD_DATA = ${JSON.stringify(MADMAX_HELD_URIS)};
      const MADMAX_SHOOT_DATA = ${JSON.stringify(MADMAX_SHOOT_URIS)};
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
      const EXTRA_ROOF_DATA = ${JSON.stringify(EXTRA_ROOF_URIS)};
      const extraRoofImgs = {};
      for (const k in EXTRA_ROOF_DATA) {
        const im = new Image();
        im.onload = () => { playerCacheKey = ''; };
        im.src = EXTRA_ROOF_DATA[k];
        extraRoofImgs[k] = im;
      }
      const EXTRA_HULL_DATA = ${JSON.stringify(EXTRA_HULL_URIS)};
      const extraHullImgs = {};
      for (const k in EXTRA_HULL_DATA) {
        const im = new Image();
        im.onload = () => { playerCacheKey = ''; enemyCacheKey = ''; };
        im.src = EXTRA_HULL_DATA[k];
        extraHullImgs[k] = im;
      }
      // War rig = tank hull + one box per deck slot. Rig keys look like 'war_rig:wwsg' (one
      // letter per box in slot order: w(ood) / s(teel) / g(reen)); the rig image is assembled
      // here from the part sprites, once per key.
      const EXTRA_RIG_DATA = ${JSON.stringify(EXTRA_RIG_URIS)};
      const RIG_GEOM = ${JSON.stringify(RIG_GEOM)};
      const RIG_SLOT_KINDS = ${JSON.stringify(RIG_SLOT_KINDS)};
      const RIG_TOP_KINDS = ${JSON.stringify(RIG_TOP_KINDS)};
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
      function getRigImage(key) {
        if (!key || key === 'castle' || key.indexOf('war_rig') !== 0) return null;
        if (extraRigImgs[key]) return extraRigImgs[key];
        if (rigPartsPending > 0) return null;
        const G = RIG_GEOM;
        const code = (key.split(':')[1] || 'w').slice(0, G.cols * G.rows);
        const mats = code.split('').map((c) => (c === 's' ? 'steel' : c === 'g' ? 'green' : 'wood'));
        const rows = Math.ceil(mats.length / G.cols);
        const top = rows > 0 ? Math.max(0, Math.ceil((rows - 1) * G.rowStep + G.topH - G.deckY)) : 0;
        const c = document.createElement('canvas');
        c.width = G.hullW;
        c.height = top + G.hullH;
        const g = c.getContext('2d');
        g.drawImage(rigPartImgs.hull, 0, top, G.hullW, G.hullH);
        const heights = [];
        for (let col = 0; col < G.cols; col++) heights.push(mats.filter((_, i) => i % G.cols === col).length);
        mats.forEach((mat, i) => {
          const col = i % G.cols;
          const row = Math.floor(i / G.cols);
          const isTop = row === heights[col] - 1;
          const h = isTop ? G.topH : G.boxH;
          const part = rigPartImgs[isTop ? 'top_' + mat + '_' + RIG_TOP_KINDS[col] : 'box_' + mat + '_' + RIG_SLOT_KINDS[row][col]];
          if (part) g.drawImage(part, G.col0X + col * G.colStep, top + G.deckY - row * G.rowStep - h, G.boxW, h);
        });
        // Behave like a loaded <img> for the drawing code.
        c.complete = true;
        c.naturalWidth = c.width;
        c.naturalHeight = c.height;
        extraRigImgs[key] = c;
        return c;
      }
      // The rig art faces right (glacis in front), so only the enemy copy is mirrored.
      // (No key is listed, so player rigs are drawn as-is and enemy rigs mirrored.)
      const RIG_PLAYER_FLIP = {};
      let playerRig = 'castle';
      let enemyRig = 'castle';
      const ROAD_STRIP_URIS = {
        madmax_jungle: ${JSON.stringify(ARENA_BACKGROUND_URIS.road_madmax_jungle || '')},
        madmax_snow: ${JSON.stringify(ARENA_BACKGROUND_URIS.road_madmax_snow || '')},
        madmax_crystal: ${JSON.stringify(ARENA_BACKGROUND_URIS.road_madmax_crystal || '')},
        madmax_lava: ${JSON.stringify(ARENA_BACKGROUND_URIS.road_madmax_lava || '')},
      };
      const roadStripImgs = {};
      for (const rk in ROAD_STRIP_URIS) {
        if (!ROAD_STRIP_URIS[rk]) continue;
        const rim = new Image();
        rim.onload = () => { if (currentArena && currentArena.theme === rk) paintBackground(currentArena); };
        rim.src = ROAD_STRIP_URIS[rk];
        roadStripImgs[rk] = rim;
      }
      const atlasImg = new Image();
      let atlasReady = false;
      const enemyTopRoofCanvas = document.createElement('canvas');
      let enemyTopRoofReady = false;

      function buildEnemyTopRoof() {
        const f = ATLAS_FRAMES.top_roof;
        if (!f) return;
        enemyTopRoofCanvas.width = f.w;
        enemyTopRoofCanvas.height = f.h;
        const ectx = enemyTopRoofCanvas.getContext('2d');
        ectx.clearRect(0, 0, f.w, f.h);
        ectx.drawImage(atlasImg, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h);
        const imgData = ectx.getImageData(0, 0, f.w, f.h);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] === 0) continue;
          const r = d[i], g = d[i + 1], b = d[i + 2];
          // Shift blue turret roof tiles to crimson red for enemy castle
          if (b > r + 18 && b > g + 12) {
            d[i] = Math.min(255, Math.round(b * 1.08));
            d[i + 1] = Math.round(g * 0.72);
            d[i + 2] = Math.round(r * 0.78);
          }
        }
        ectx.putImageData(imgData, 0, 0);
        enemyTopRoofReady = true;
      }

      atlasImg.onload = () => {
        atlasReady = true;
        buildEnemyTopRoof();
        playerCacheKey = '';
        enemyCacheKey = '';
      };
      atlasImg.src = '${GAME_ATLAS_URI}';

      function drawAtlas(c, key, dx, dy, dw, dh) {
        if (!atlasReady) return false;
        const f = ATLAS_FRAMES[key];
        if (!f) return false;
        c.drawImage(atlasImg, f.x, f.y, f.w, f.h, dx, dy, dw, dh);
        return true;
      }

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
      const HULL_TOP_Y = GROUND_Y - TREAD_H - HULL_H + 10;
      const CELL_SIZE = 92;
      const PLAYER_CX = 255;
      const ENEMY_CX = 955;
      const CREW_ROOM_XS = [-68, 0, 68];
      const MIN_PLAYER_X = 185;
      const MAX_PLAYER_X = 435;
      const GRAVITY = 980; // px/s^2 in virtual world

      function getGroundY(x) {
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

      function getGroundSlope(x) {
        return Math.atan2(getGroundY(x + 10) - getGroundY(x - 10), 20);
      }

      // Theme-aware dust colour for wheel / impact puffs
      function dustColor() {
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
        roof:       { hp: 48,  color: '#dc2626' },
      };

      let viewScale = 1;
      let viewOffsetX = 0;
      let viewOffsetY = 0;

      function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
          y: (vy - CAMERA_FOCUS_Y) / camZoom + CAMERA_FOCUS_Y,
        };
      }

      // --- Cached Offscreen Sprite Generators (Image-based 2D Rendering!) ---
      function createSprite(w, h, drawFn) {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        drawFn(c.getContext('2d'), w, h);
        return c;
      }

      const SPRITES = {
        wood: createSprite(128, 128, (g, w, h) => {
          g.fillStyle = '#92400e';
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#b45309';
          for (let y = 4; y < h; y += 30) g.fillRect(4, y, w - 8, 24);
          g.strokeStyle = '#78350f';
          g.lineWidth = 14;
          g.beginPath(); g.moveTo(0, h); g.lineTo(w, 0); g.stroke();
          g.strokeStyle = '#1e293b'; g.lineWidth = 6; g.strokeRect(2, 2, w - 4, h - 4);
        }),
        stone: createSprite(128, 128, (g, w, h) => {
          g.fillStyle = '#94a3b8'; g.fillRect(0, 0, w, h);
          g.fillStyle = '#cbd5e1';
          g.fillRect(6, 6, 54, 34); g.fillRect(66, 6, 56, 34);
          g.fillRect(6, 46, 80, 34); g.fillRect(92, 46, 30, 34);
          g.fillRect(6, 86, 44, 36); g.fillRect(56, 86, 66, 36);
          g.strokeStyle = '#78350f'; g.lineWidth = 11;
          g.beginPath(); g.moveTo(0, 120); g.lineTo(w, 8); g.stroke();
          g.strokeStyle = '#1e293b'; g.lineWidth = 6; g.strokeRect(2, 2, w - 4, h - 4);
        }),
        stone_win: createSprite(128, 128, (g, w, h) => {
          g.fillStyle = '#94a3b8'; g.fillRect(0, 0, w, h);
          g.fillStyle = '#cbd5e1';
          g.fillRect(6, 6, 54, 34); g.fillRect(66, 6, 56, 34);
          g.fillRect(6, 46, 80, 34); g.fillRect(92, 46, 30, 34);
          g.fillRect(6, 86, 44, 36); g.fillRect(56, 86, 66, 36);
          g.fillStyle = '#1e293b';
          g.beginPath(); g.arc(64, 58, 22, Math.PI, 0); g.lineTo(86, 98); g.lineTo(42, 98); g.closePath(); g.fill();
          g.strokeStyle = '#475569'; g.lineWidth = 5; g.stroke();
          g.strokeStyle = '#1e293b'; g.lineWidth = 6; g.strokeRect(2, 2, w - 4, h - 4);
        }),
        reinforced: createSprite(128, 128, (g, w, h) => {
          g.fillStyle = '#334155'; g.fillRect(0, 0, w, h);
          g.fillStyle = '#475569'; g.fillRect(10, 10, w - 20, h - 20);
          g.fillStyle = '#94a3b8';
          for (const [rx, ry] of [[20,20],[108,20],[20,108],[108,108]]) {
            g.beginPath(); g.arc(rx, ry, 7, 0, Math.PI * 2); g.fill();
          }
          g.strokeStyle = '#0f172a'; g.lineWidth = 8; g.strokeRect(2, 2, w - 4, h - 4);
        }),
        roof_player: createSprite(128, 128, (g, w, h) => {
          // Pointed blue shingled cone roof
          g.fillStyle = '#2563eb';
          g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w - 10, h - 26); g.lineTo(10, h - 26); g.closePath(); g.fill();
          g.fillStyle = '#1d4ed8';
          g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w - 10, h - 26); g.lineTo(w / 2, h - 26); g.closePath(); g.fill();
          g.strokeStyle = '#0f172a'; g.lineWidth = 5;
          g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w - 10, h - 26); g.lineTo(10, h - 26); g.closePath(); g.stroke();
          // Stone crenellation collar
          g.fillStyle = '#cbd5e1';
          g.fillRect(6, h - 28, w - 12, 24);
          g.strokeRect(6, h - 28, w - 12, 24);
          g.fillStyle = '#94a3b8';
          for (let bx = 12; bx < w - 18; bx += 28) g.fillRect(bx, h - 34, 16, 10);
        }),
        roof_enemy: createSprite(128, 128, (g, w, h) => {
          // Pointed red shingled cone roof
          g.fillStyle = '#dc2626';
          g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w - 10, h - 26); g.lineTo(10, h - 26); g.closePath(); g.fill();
          g.fillStyle = '#991b1b';
          g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w - 10, h - 26); g.lineTo(w / 2, h - 26); g.closePath(); g.fill();
          g.strokeStyle = '#0f172a'; g.lineWidth = 5;
          g.beginPath(); g.moveTo(w / 2, 4); g.lineTo(w - 10, h - 26); g.lineTo(10, h - 26); g.closePath(); g.stroke();
          // Stone crenellation collar
          g.fillStyle = '#cbd5e1';
          g.fillRect(6, h - 28, w - 12, 24);
          g.strokeRect(6, h - 28, w - 12, 24);
          g.fillStyle = '#94a3b8';
          for (let bx = 12; bx < w - 18; bx += 28) g.fillRect(bx, h - 34, 16, 10);
        }),
      };

      // --- Cached Scenic Background Image ---
      const bgCanvas = document.createElement('canvas');
      bgCanvas.width = WORLD_W;
      bgCanvas.height = WORLD_H;
      const bgCtx = bgCanvas.getContext('2d');

      function paintUnevenTerrain(arena) {
        const w = WORLD_W, h = WORLD_H;
        const step = 16;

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
        const rStrip = roadStripImgs[arena.theme];
        if (rStrip && rStrip.complete && rStrip.naturalWidth > 0) {
          bgCtx.save();
          bgCtx.clip();
          bgCtx.drawImage(rStrip, 0, GROUND_Y - 36, w, h - (GROUND_Y - 36));
          bgCtx.restore();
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
        if (activeBgImg && activeBgTheme === arena.theme && activeBgImg.complete && activeBgImg.naturalWidth > 0) {
          bgCtx.clearRect(0, 0, w, h);
          bgCtx.drawImage(activeBgImg, 0, 0, w, h);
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
      let floatingTexts = [];
      let playerDecals = [];
      let enemyDecals = [];
      let playerCraters = [];
      let enemyCraters = [];
      let textureShards = [];
      const shardPool = [];
      const MAX_SHARDS = 60;

      function getPooledCanvas(w, h) {
        const c = shardPool.length > 0 ? shardPool.pop() : document.createElement('canvas');
        if (c.width !== w) c.width = w;
        if (c.height !== h) c.height = h;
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
        const rig = team === 'player' ? playerRig : enemyRig;
        const im = rig && rig !== 'castle' ? getRigImage(rig) : null;
        return !!(im && im.complete && im.naturalWidth > 0);
      }

      function stampCraterIntoLayers(targetOwner, compX, compY, r, dirX, dirY, shardCount, cutThrough) {
        const isPlayer = targetOwner === 'player';
        const isRig = isTeamWarRig(targetOwner);
        const comp = isPlayer ? playerComp : enemyComp;
        const holeCtx = isPlayer ? playerHoleCtx : enemyHoleCtx;
        const decalCtx = isPlayer ? playerDecalCtx : enemyDecalCtx;
        const cx = isPlayer ? playerX : enemyX;
        const gy = getGroundY(cx);
        const { hullH } = getCastleDrawSize(targetOwner);
        const hullTopY = comp.height - hullH + 8;
        const cutLimitY = isRig ? comp.height - 42 : hullTopY;

        const pts = makeCraterPts(compX, compY, r, Math.atan2(dirY, dirX), 18);
        spawnTextureShards(comp, pts, compX, compY, cx, gy, dirX, dirY, shardCount);

        // Bake scorch, broken material rim, and radiating fractures once into persistent decalLayer (O(1))
        // Clip above the tank tracks so blasts never paint over the treads/gears
        if (decalCtx) {
          const trackTopY = isRig ? comp.height - 38 : comp.height - 72;
          decalCtx.save();
          decalCtx.beginPath();
          decalCtx.rect(0, 0, comp.width, trackTopY);
          decalCtx.clip();
          const sg = decalCtx.createRadialGradient(compX, compY, r * 0.15, compX, compY, r * 0.95);
          sg.addColorStop(0, 'rgba(9, 9, 11, 0.78)');
          sg.addColorStop(0.55, 'rgba(28, 25, 23, 0.42)');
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
            decalCtx.fillStyle = 'rgba(12, 10, 9, 0.52)';
            decalCtx.shadowColor = 'rgba(12, 10, 9, 0.55)';
            decalCtx.shadowBlur = 3;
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

        // Bake through-hole permanently into persistent holeMask
        if (cutThrough && holeCtx && compY < cutLimitY) {
          holeCtx.save();
          holeCtx.fillStyle = '#000000';
          holeCtx.beginPath();
          for (let k = 0; k < pts.length; k++) {
            if (k === 0) holeCtx.moveTo(pts[k].x, pts[k].y);
            else holeCtx.lineTo(pts[k].x, pts[k].y);
          }
          holeCtx.closePath();
          holeCtx.fill();
          holeCtx.restore();

          // Prune any disconnected floating islands only for modular castle walls
          if (!isRig) pruneFloatingIslands(targetOwner);
        }

        if (isPlayer) playerDamageVersion++;
        else enemyDamageVersion++;
      }

      function pruneFloatingIslands(targetOwner) {
        if (!atlasReady || !floodCtx) return;
        const isPlayer = targetOwner === 'player';
        const comp = isPlayer ? playerComp : enemyComp;
        const holeMask = isPlayer ? playerHoleMask : enemyHoleMask;
        const holeCtx = isPlayer ? playerHoleCtx : enemyHoleCtx;
        if (!holeCtx) return;

        const { hullH } = getCastleDrawSize(targetOwner);
        const hullSeedY = Math.min(FLOOD_H - 2, Math.max(1, Math.floor((comp.height - hullH + 14) * 0.25)));

        floodCtx.globalCompositeOperation = 'source-over';
        floodCtx.clearRect(0, 0, FLOOD_W, FLOOD_H);
        floodCtx.drawImage(comp, 0, 0, FLOOD_W, FLOOD_H);
        floodCtx.globalCompositeOperation = 'destination-out';
        floodCtx.drawImage(holeMask, 0, 0, FLOOD_W, FLOOD_H);
        floodCtx.globalCompositeOperation = 'source-over';

        const data = floodCtx.getImageData(0, 0, FLOOD_W, FLOOD_H).data;
        floodVisited.fill(0);
        let head = 0;
        let tail = 0;

        // Seed from all opaque pixels in the hull anchor band
        for (let y = hullSeedY; y < FLOOD_H; y++) {
          const rowOff = y * FLOOD_W;
          for (let x = 0; x < FLOOD_W; x++) {
            const idx = rowOff + x;
            if (data[idx * 4 + 3] > 25) {
              floodVisited[idx] = 1;
              floodQueue[tail++] = idx;
            }
          }
        }

        while (head < tail) {
          const idx = floodQueue[head++];
          const x = idx % FLOOD_W;
          const y = (idx - x) / FLOOD_W;
          if (x > 0) {
            const n = idx - 1;
            if (!floodVisited[n] && data[n * 4 + 3] > 25) { floodVisited[n] = 1; floodQueue[tail++] = n; }
          }
          if (x < FLOOD_W - 1) {
            const n = idx + 1;
            if (!floodVisited[n] && data[n * 4 + 3] > 25) { floodVisited[n] = 1; floodQueue[tail++] = n; }
          }
          if (y > 0) {
            const n = idx - FLOOD_W;
            if (!floodVisited[n] && data[n * 4 + 3] > 25) { floodVisited[n] = 1; floodQueue[tail++] = n; }
          }
          if (y < FLOOD_H - 1) {
            const n = idx + FLOOD_W;
            if (!floodVisited[n] && data[n * 4 + 3] > 25) { floodVisited[n] = 1; floodQueue[tail++] = n; }
          }
        }

        // Erase any opaque pixels above hullSeedY that are NOT connected to the hull
        holeCtx.save();
        holeCtx.fillStyle = '#000000';
        for (let y = 0; y < hullSeedY; y++) {
          const rowOff = y * FLOOD_W;
          for (let x = 0; x < FLOOD_W; x++) {
            const idx = rowOff + x;
            if (!floodVisited[idx] && data[idx * 4 + 3] > 25) {
              holeCtx.fillRect(x * 4 - 1, y * 4 - 1, 6, 6);
            }
          }
        }
        holeCtx.restore();

        // Hide HP bars for blocks whose castle pixels are completely erased / disconnected
        const ox = isPlayer ? playerX : enemyX;
        const gy = getGroundY(ox);
        for (const b of blocks) {
          if (!b.alive || b.owner !== targetOwner) continue;
          const fx = Math.round((comp.width / 2 + (b.x - ox)) * 0.25);
          const fy = Math.round((comp.height - 6 + (b.y - gy)) * 0.25);
          let hasPix = false;
          for (let dy = -2; dy <= 2 && !hasPix; dy++) {
            const py = fy + dy;
            if (py < 0 || py >= FLOOD_H) continue;
            for (let dx = -2; dx <= 2; dx++) {
              const px = fx + dx;
              if (px < 0 || px >= FLOOD_W) continue;
              const idx = py * FLOOD_W + px;
              if (floodVisited[idx] && data[idx * 4 + 3] > 25) {
                hasPix = true;
                break;
              }
            }
          }
          b.hiddenByHole = !hasPix;
        }

        // Expose enemy crew ONLY if holeMask actually carved a blast hole at the hero's chest position!
        if (targetOwner === 'enemy') {
          floodCtx.globalCompositeOperation = 'source-over';
          floodCtx.clearRect(0, 0, FLOOD_W, FLOOD_H);
          floodCtx.drawImage(holeMask, 0, 0, FLOOD_W, FLOOD_H);
          const holeData = floodCtx.getImageData(0, 0, FLOOD_W, FLOOD_H).data;
          for (const u of crewUnits) {
            if (!u.alive || u.owner !== 'enemy') continue;
            const fx = Math.round((comp.width / 2 + (u.x - ox)) * 0.25);
            const fy = Math.round((comp.height - 6 + (u.y - 10 - gy)) * 0.25);
            let blastedOpen = false;
            for (let dy = -1; dy <= 1 && !blastedOpen; dy++) {
              const py = fy + dy;
              if (py < 0 || py >= FLOOD_H) continue;
              for (let dx = -1; dx <= 1; dx++) {
                const px = fx + dx;
                if (px < 0 || px >= FLOOD_W) continue;
                const idx = py * FLOOD_W + px;
                if (holeData[idx * 4 + 3] > 25) {
                  blastedOpen = true;
                  break;
                }
              }
            }
            u.exposedByHole = blastedOpen;
          }
        }
      }

      function destroyBlockVisual(b, dirX, dirY) {
        if (!b) return;
        if (!isTeamWarRig(b.owner)) {
          const isPlayer = b.owner === 'player';
          const comp = isPlayer ? playerComp : enemyComp;
          const cx = isPlayer ? playerX : enemyX;
          const gy = getGroundY(cx);
          const { cellW, floorH } = getCastleDrawSize(b.owner);
          const compX = comp.width / 2 + (b.x - cx) + (Math.random() - 0.5) * 16;
          const compY = comp.height - 6 + (b.y - gy) + (Math.random() - 0.5) * 12;
          const r = (0.52 + Math.random() * 0.16) * Math.max(cellW, floorH * 1.4);
          stampCraterIntoLayers(b.owner, compX, compY, r, dirX, dirY, 18, true);
        }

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
          color: b.material === 'stone' ? '#cbd5e1' : '#94a3b8',
        });
        const bx = b.x;
        const by = b.y;
        setTimeout(() => {
          if (blocks.length > 0 && !winner) {
            explosions.push({ x: bx + (Math.random() - 0.5) * 24, y: by + (Math.random() - 0.5) * 20, life: 0.7, age: 0, maxR: 28, scale: 0.55 });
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
      let playerHitFlash = 0;
      let enemyHitFlash = 0;
      let playerRecoilX = 0;
      let enemyRecoilX = 0;
      let hitStopTimer = 0;
      let shakeTime = 0;
      let camPunch = 0; // brief zoom-in kick on impacts
      let currentArena = null;
      let ammoConfigs = null;
      let playerAmmoCounts = { iron_ball: 99, goblin_bomber: 4, archer: 4, wizard: 3 };
      let enemyAmmoCounts = { iron_ball: 99, goblin_bomber: 4, archer: 4, wizard: 3 };

      function hasPlayerAmmo(_ammoId) {
        return true;
      }

      function pickFallbackPlayerAmmo() {
        const alive = crewUnits.find((c) => c.alive && c.owner === 'player' && hasPlayerAmmo(c.ammo));
        return alive ? alive.ammo : 'iron_ball';
      }
      let collapseDamagePct = 0.5;
      let selectedAmmo = 'iron_ball';
      let turn = 'player';
      let round = 1;
      const maxRounds = 12;
      let turnTimer = 28;
      let moveFuel = 1.0;
      let lastFuelSent = 100;
      let lastSentSec = 28;
      let introTimer = 1.0;
      let forceOverview = false;
      let camX = WORLD_W * 0.5;
      let camZoom = 1.0;
      let portal = null; // { x, y, r, used }
      let shootAnimTimer = 0;
      let lastShooterAmmo = null;
      let isResolvingShot = false;
      let resolveTimer = 0;
      let postImpactTimer = 0;
      let winner = null;
      let winnerRevealTimer = 0;
      // 0..1 ramp of the burnt-castle defeat effect
      let defeatBurn = 0;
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
      let screenShake = 0;
      let impactFlash = 0;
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
        postToRN({ type: 'MOVE_SOUND', moving: on, intensity: level / 4 });
      }
      let smoothVelocity = 0;
      let bodyTilt = 0;
      let wheelSpin = 0;
      let castleSpeedMult = 1.0;
      let dustTimer = 0;
      let enemyX = ENEMY_CX;
      let enemyTargetX = ENEMY_CX;
      let enemyVel = 0;
      let enemyWheelSpin = 0;
      let enemyDustTimer = 0;

      function getCastleFloors(team) {
        const spec = team === 'player' ? playerCastleSpec : enemyCastleSpec;
        const rows = [0, 1, 2].map((r) => spec.find((s) => s.row === r)).filter(Boolean);
        return rows.length > 0 ? rows : [{ col: 1, row: 0, material: 'wood' }];
      }

      function getCastleDrawSize(team) {
        if (isTeamWarRig(team)) {
          const rig = team === 'player' ? playerRig : enemyRig;
          const rigImg = getRigImage(rig);
          const drawW = 345;
          const rigH = drawW * (rigImg.naturalHeight / rigImg.naturalWidth);
          const hullH = 52;
          const upperH = Math.max(120, rigH - hullH);
          const floorH = upperH / 3;
          return { drawW, drawH: rigH, upperH, hullH, floorH, topH: 26, cellW: drawW / 3, cellH: upperH / 3 };
        }
        const drawW = 330;
        const floors = getCastleFloors(team);
        const hullF = ATLAS_FRAMES.hull_and_tracks;
        const hullH = hullF ? (hullF.h / hullF.w) * drawW : 181;
        const floorH = drawW * (63 / 417);
        const topH = drawW * (126 / 417);
        const upperH = floors.length * floorH + topH;
        const drawH = hullH + upperH - 12;
        return { drawW, drawH, upperH, hullH, floorH, topH, cellW: drawW / 3, cellH: upperH / 3 };
      }

      function cellToWorld(originX, col, row, team = 'player') {
        const { drawW, drawH, cellW, cellH } = getCastleDrawSize(team);
        const gy = getGroundY(originX);
        const slope = getGroundSlope(originX);
        const lx = -drawW / 2 + (col + 0.5) * cellW;
        const ly = -drawH + 6 + (2 - row + 0.55) * cellH;
        const cos = Math.cos(slope);
        const sin = Math.sin(slope);
        return {
          x: originX + lx * cos - ly * sin,
          y: gy + lx * sin + ly * cos,
        };
      }

      function crewCellToWorld(originX, col, row, team = 'player') {
        const { hullH, floorH } = getCastleDrawSize(team);
        const gy = getGroundY(originX);
        const slope = getGroundSlope(originX);
        const lx = CREW_ROOM_XS[col] !== undefined ? CREW_ROOM_XS[col] : 0;
        const ly = -hullH - row * floorH - floorH * 0.12;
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
        const adv = Math.max(0, (playerX - PLAYER_CX) / (MAX_PLAYER_X - PLAYER_CX));
        return 1 + adv * 0.18;
      }

      function disposeMatch() {
        setRigSound(false);
        blocks = [];
        crewUnits = [];
        projectiles = [];
        debris = [];
        sparks = [];
        trails = [];
        explosions = [];
        floatingTexts = [];
        playerDecals = [];
        enemyDecals = [];
        playerCraters = [];
        enemyCraters = [];
        playerDamageVersion = 0;
        enemyDamageVersion = 0;
        if (playerHoleCtx) playerHoleCtx.clearRect(0, 0, playerHoleMask.width, playerHoleMask.height);
        if (enemyHoleCtx) enemyHoleCtx.clearRect(0, 0, enemyHoleMask.width, enemyHoleMask.height);
        if (playerDecalCtx) playerDecalCtx.clearRect(0, 0, playerDecalLayer.width, playerDecalLayer.height);
        if (enemyDecalCtx) enemyDecalCtx.clearRect(0, 0, enemyDecalLayer.width, enemyDecalLayer.height);
        for (const s of textureShards) releasePooledCanvas(s.canvas);
        textureShards = [];
        playerHitFlash = 0;
        enemyHitFlash = 0;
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

      function initMatch(arena, playerCastle, playerCrew, ammos, speedMult = 1.0, arenaBgUri = '', blockStats = null, collapsePct = 0.5, playerRigArg = 'castle', enemyRigArg = 'castle', playerRigHpMultArg = 1.0) {
        disposeMatch();
        playerRig = playerRigArg || 'castle';
        enemyRig = enemyRigArg || 'castle';
        const playerHpMult = Math.max(1.0, Number(playerRigHpMultArg) || 1.0);
        const enemyHpMult = Math.max(1.0, Number(arena && arena.enemyHpMult) || 1.0);
        if (blockStats) BLOCK_STATS = blockStats;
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
        playerAmmoCounts = {
          iron_ball: 99,
          goblin_bomber: ammos?.goblin_bomber?.count ?? 4,
          archer: ammos?.archer?.count ?? 4,
          wizard: ammos?.wizard?.count ?? 3,
        };
        enemyAmmoCounts = {
          iron_ball: ammos.iron_ball ? ammos.iron_ball.count : 99,
          goblin_bomber: ammos.goblin_bomber ? ammos.goblin_bomber.count : 4,
          archer: ammos.archer ? ammos.archer.count : 4,
          wizard: ammos.wizard ? ammos.wizard.count : 3,
        };
        playerCastleSpec = Array.isArray(playerCastle) ? JSON.parse(JSON.stringify(playerCastle)) : [];
        enemyCastleSpec = Array.isArray(arena && arena.enemyCastle) ? JSON.parse(JSON.stringify(arena.enemyCastle)) : [];
        castleSpeedMult = Math.max(0.45, Math.min(1.0, Number(speedMult) || 1.0));
        selectedAmmo = 'iron_ball';
        turn = 'player';
        round = 1;
        turnTimer = 28;
        moveFuel = 1.0;
        lastFuelSent = 100;
        lastSentSec = 28;
        introTimer = 1.1;
        forceOverview = false;
        camX = WORLD_W * 0.5;
        camZoom = 1.0;
        portal = null;
        isResolvingShot = false;
        resolveTimer = 0;
        winner = null;
        winnerRevealTimer = 0;
        defeatBurn = 0;
        blocksDestroyed = 0;
        playerShieldActive = false;
        enemyShieldActive = false;
        playerX = PLAYER_CX;
        moveDir = 0;
        lastMoveDir = 0;
        smoothVelocity = 0;
        bodyTilt = 0;
        wheelSpin = 0;
        enemyX = ENEMY_CX;
        enemyTargetX = ENEMY_CX;
        enemyVel = 0;
        enemyWheelSpin = 0;
        camPunch = 0;
        paintBackground(arena);

        function populateCastleBlocks(specList, originX, owner) {
          for (let row = 0; row < 3; row++) {
            const floorSpec = specList.find((s) => s.row === row);
            for (let col = 0; col < 3; col++) {
              const found = specList.find((s) => s.col === col && s.row === row) || floorSpec;
              if (!found && !(row === 2 && specList.length > 0)) continue;
              const mat = found ? found.material : 'roof';
              const p = cellToWorld(originX, col, row, owner);
              blocks.push({
                owner,
                col,
                row,
                material: mat,
                hasWindow: !!(found && found.hasWindow),
                x: p.x, y: p.y,
                w: 108, h: 74,
                hp: Math.round(BLOCK_STATS[mat].hp * (owner === 'player' ? playerHpMult : enemyHpMult)),
                maxHp: Math.round(BLOCK_STATS[mat].hp * (owner === 'player' ? playerHpMult : enemyHpMult)),
                alive: true,
              });
            }
          }
        }
        populateCastleBlocks(playerCastle, playerX, 'player');
        populateCastleBlocks(arena.enemyCastle, enemyX, 'enemy');

        for (const u of playerCrew) {
          const p = crewCellToWorld(playerX, u.col, u.row, 'player');
          crewUnits.push({ ...u, owner: 'player', x: p.x, y: p.y, maxHp: u.hp, alive: true });
        }
        const enemyMaxRow = Math.max(0, getCastleFloors('enemy').length - 1);
        for (const u of arena.enemyCrew) {
          const clampedRow = Math.min(u.row, enemyMaxRow);
          const p = crewCellToWorld(enemyX, u.col, clampedRow, 'enemy');
          crewUnits.push({ ...u, row: clampedRow, owner: 'enemy', x: p.x, y: p.y, maxHp: u.hp, alive: true });
        }

        syncStateToRN();
      }

      function getShooterPos(owner, ammoId) {
        const u = crewUnits.find((c) => c.alive && c.owner === owner && c.ammo === ammoId)
          || crewUnits.find((c) => c.alive && c.owner === owner);
        if (u) return { x: u.x, y: u.y };
        const cx = owner === 'player' ? playerX : enemyX;
        return { x: cx + (owner === 'player' ? 45 : -45), y: getGroundY(cx) - 160 };
      }

      function getShotSpeed(owner, power, cfg) {
        const bonus = owner === 'player' ? getMoveBonus() : 1.0;
        return (680 + power * 520) * cfg.speedMultiplier * bonus;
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
            size: 7 + Math.random() * 9,
            color,
            life: 1.4 + Math.random() * 0.8,
            maxLife: 2.2,
          });
        }
      }

      // Slice real textured chunks from the castle sprite in the atlas at the exact hit location!
      function spawnCastleDebris(hitX, hitY, targetOwner, count, dirX, dirY) {
        const frame = ATLAS_FRAMES[targetOwner === 'player' ? 'player_castle' : 'enemy_castle'];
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
          const size = isBig ? (16 + Math.random() * 10) : (8 + Math.random() * 7);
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
            img: (atlasReady && frame) ? atlasImg : null,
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

      // --- NEW: Muzzle blast (flash + ring + directional sparks + smoke puffs) ---
      function spawnMuzzleBlast(x, y, dirX, angleRad, ammoId) {
        const col =
          ammoId === 'wizard' ? '#d946ef' :
          ammoId === 'goblin_bomber' ? '#f97316' :
          ammoId === 'archer' ? '#fde047' :
          ammoId === 'frost_golem' ? '#38bdf8' :
          ammoId === 'pyro_drake' ? '#f97316' : '#fb923c';
        const fx = x + dirX * Math.cos(angleRad) * 18;
        const fy = y - Math.sin(angleRad) * 18;
        trails.push({ x: fx, y: fy, r: 36, color: col, life: 0.17, maxLife: 0.17, isFlash: true });
        trails.push({ x: fx, y: fy, r: 8, maxR: 48, color: 'rgba(254,243,199,0.95)', life: 0.3, maxLife: 0.3, isRing: true });
        for (let i = 0; i < 10; i++) {
          if (sparks.length > 160) sparks.shift();
          const a = angleRad + (Math.random() - 0.5) * 0.95;
          const spd = 220 + Math.random() * 340;
          sparks.push({
            x: fx,
            y: fy,
            vx: Math.cos(a) * spd * dirX,
            vy: -Math.sin(a) * spd,
            life: 0.22 + Math.random() * 0.22,
            maxLife: 0.44,
            color: Math.random() < 0.5 ? '#fef08a' : col,
          });
        }
        for (let i = 0; i < 4; i++) {
          trails.push({
            x: fx - dirX * 4,
            y: fy + (Math.random() - 0.5) * 6,
            vx: dirX * (30 + Math.random() * 70),
            vy: -20 - Math.random() * 40,
            r: 8,
            maxR: 24 + Math.random() * 12,
            life: 0.75,
            maxLife: 0.75,
            isSmoke: true,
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
            y: getGroundY(dxp) - 3,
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

      function triggerImpact({ x, y, dirX, dirY, damage, targetOwner, castleHit, silent, ammoId }) {
        const dmgScale = Math.max(0.65, Math.min(1.65, damage / 60));
        if (!silent) {
          const hitName = impactSound(ammoId, castleHit);
          sfx(hitName);
          if (!castleHit && hitName !== 'hit_ground') sfx('hit_ground');
        }

        // 1. Stamp persistent crater + scorch + real-texture shards into offscreen damage layers
        let hitMat = 'wood';
        if (castleHit) {
          let bestDist = Infinity;
          for (const b of blocks) {
            if (b.owner !== targetOwner) continue;
            const d = Math.hypot(b.x - x, b.y - y);
            if (d < bestDist) { bestDist = d; hitMat = b.material || 'wood'; }
          }

          const cx = targetOwner === 'player' ? playerX : enemyX;
          const gy = getGroundY(cx);
          const { hullH } = getCastleDrawSize(targetOwner);
          const comp = targetOwner === 'player' ? playerComp : enemyComp;
          const compX = comp.width / 2 + (x - cx);
          const compY = comp.height - 6 + (y - gy);
          const isRig = isTeamWarRig(targetOwner);
          const hullTopY = comp.height - hullH + 8;
          const cutLimitY = isRig ? comp.height - 42 : hullTopY;
          const craterR = (isRig ? 24 : 22) * dmgScale + (isRig ? 12 : 10);
          stampCraterIntoLayers(targetOwner, compX, compY, craterR, dirX, dirY, 16, compY < cutLimitY);
          if (isRig) {
            const cList = targetOwner === 'player' ? playerCraters : enemyCraters;
            cList.push({ lx: x - cx, ly: y - gy });
            if (cList.length > 8) cList.shift();
          }
        }

        // 2. Multi-stage explosion with a softened burst and broken shockwave arcs.
        explosions.push({
          x,
          y,
          life: 1.0,
          age: 0,
          maxR: 62 * dmgScale,
          scale: dmgScale,
          rotation: Math.random() * Math.PI * 2,
        });

        // 2b. NEW: punchy white-hot flash + expanding shockwave ring on every hit
        trails.push({ x, y, r: 44 * dmgScale, color: '#fde047', life: 0.16, maxLife: 0.16, isFlash: true });
        trails.push({ x, y, r: 12, maxR: 100 * dmgScale, color: 'rgba(254,215,170,0.95)', life: 0.42, maxLife: 0.42, isRing: true });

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
        const sparkCount = Math.round(18 + dmgScale * 8);
        for (let i = 0; i < sparkCount; i++) {
          if (sparks.length > 160) sparks.shift();
          const spread = (Math.random() - 0.5) * 1.7;
          const baseAng = Math.atan2(-dirY, -dirX) + spread;
          const spd = (240 + Math.random() * 360) * dmgScale;
          const sparkCol =
            hitMat === 'reinforced'
              ? (Math.random() < 0.55 ? '#e0f2fe' : '#38bdf8')
              : hitMat === 'stone'
              ? (Math.random() < 0.5 ? '#fde047' : '#cbd5e1')
              : (Math.random() < 0.5 ? '#fef08a' : '#fb923c');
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
        if (hitMat === 'stone' && castleHit) {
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
        spawnCastleDebris(x, y, targetOwner, Math.round(7 + dmgScale * 4), dirX, dirY);
        spawnDebris(x, y, '#78350f', Math.round(4 + dmgScale * 2), -dirX, -dirY);

        // 5. Hit stop + white castle flash + recoil + damped-sine shake + camera punch
        if (castleHit) {
          if (damage >= 30) hitStopTimer = Math.min(0.09, 0.04 + dmgScale * 0.03);
          camPunch = Math.max(camPunch, 0.03 + dmgScale * 0.03);
          if (targetOwner === 'enemy') {
            enemyHitFlash = 0.09;
            enemyRecoilX = Math.max(enemyRecoilX, 16 * dmgScale);
            enemyRock = 0.12 * dmgScale;
          } else {
            playerHitFlash = 0.09;
            playerRecoilX = Math.min(playerRecoilX, -16 * dmgScale);
            playerRock = -0.12 * dmgScale;
          }
        }
        screenShake = Math.min(18, Math.max(screenShake, 5 + dmgScale * 7));
        shakeTime = 0;
      }

      function applyExplosion(hitX, hitY, targetOwner, cfg, velX = 0, velY = 0) {
        const vLen = Math.hypot(velX, velY) || 1;
        const dirX = velX / vLen;
        const dirY = velY / vLen;
        if (targetOwner === 'player' && playerShieldActive) {
          playerShieldActive = false;
          floatingTexts.push({ x: hitX, y: hitY - 30, text: 'SHIELDED!', color: '#38bdf8', life: 1.1, maxLife: 1.1 });
          trails.push({ x: hitX, y: hitY, r: 12, maxR: 80, color: 'rgba(56,189,248,0.95)', life: 0.4, maxLife: 0.4, isRing: true });
          // A shield eats the impact, so it gets its own clank instead.
          sfx('shield');
          syncStateToRN();
          return;
        }
        if (targetOwner === 'enemy' && enemyShieldActive) {
          enemyShieldActive = false;
          floatingTexts.push({ x: hitX, y: hitY - 30, text: 'SHIELDED!', color: '#38bdf8', life: 1.1, maxLife: 1.1 });
          trails.push({ x: hitX, y: hitY, r: 12, maxR: 80, color: 'rgba(56,189,248,0.95)', life: 0.4, maxLife: 0.4, isRing: true });
          sfx('shield');
          syncStateToRN();
          return;
        }

        const blastPx = Math.max(85, cfg.blastRadius * 52);
        const shooterOwner = targetOwner === 'enemy' ? 'player' : 'enemy';
        const shooterUnit = crewUnits.find((c) => c.alive && c.owner === shooterOwner && c.ammo === cfg.id)
          || crewUnits.find((c) => c.owner === shooterOwner && c.ammo === cfg.id);
        const baseDmg = shooterUnit && shooterUnit.damage ? shooterUnit.damage : cfg.damage;
        const dmgMult = targetOwner === 'enemy' ? getMoveBonus() : 1.0;
        let totalDmg = 0;
        let destroyedNow = 0;
        let castleHit = false;
        let lastBrokenMat = 'wood';
        let crewKilledNow = 0;

        for (const b of blocks) {
          if (!b.alive || b.owner !== targetOwner) continue;
          const dist = Math.hypot(b.x - hitX, b.y - hitY);
          if (dist <= blastPx) {
            castleHit = true;
            const dmg = Math.round(baseDmg * dmgMult * (1 - 0.4 * (dist / blastPx)));
            b.hp -= dmg;
            totalDmg += dmg;
            if (b.hp <= 0) {
              b.alive = false;
              blocksDestroyed++;
              destroyedNow++;
              lastBrokenMat = b.material || 'wood';
              destroyBlockVisual(b, dirX, dirY);
              // Unsupported blocks above in the same column drop 1 row and take collapseDamagePct of maxHp
              const aboveList = blocks
                .filter((ab) => ab.alive && ab.owner === targetOwner && ab.col === b.col && ab.row > b.row)
                .sort((x, y) => x.row - y.row);
              if (aboveList.length > 0) {
                for (const cu of crewUnits) {
                  if (!cu.alive && !cu.buried && cu.owner === targetOwner && cu.col === b.col && cu.row === b.row) {
                    cu.buried = true;
                  }
                }
              }
              for (const above of aboveList) {
                const oldRow = above.row;
                above.row = oldRow - 1;
                const ox = targetOwner === 'player' ? playerX : enemyX;
                const np = cellToWorld(ox, above.col, above.row, targetOwner);
                above.x = np.x;
                above.y = np.y;
                const fallDmg = Math.round(above.maxHp * collapseDamagePct);
                above.hp -= fallDmg;
                for (const cu of crewUnits) {
                  if (!cu.alive && !cu.buried && cu.owner === targetOwner && cu.col === above.col && cu.row === above.row) {
                    cu.buried = true;
                  }
                }
                for (const cu of crewUnits) {
                  if (!cu.buried && cu.owner === targetOwner && cu.col === above.col && cu.row === oldRow) {
                    cu.row = above.row;
                    const cp = crewCellToWorld(ox, cu.col, cu.row, targetOwner);
                    cu.x = cp.x;
                    cu.y = cp.y;
                    if (cu.alive) {
                      cu.hp -= Math.round(cu.maxHp * collapseDamagePct);
                      if (cu.hp <= 0) {
                        cu.hp = 0;
                        cu.alive = false;
                        crewKilledNow++;
                        cu.diedAt = nowSec;
                        spawnDebris(cu.x, cu.y, '#94a3b8', 8, 0, 1);
                      }
                    }
                  }
                }
                if (above.hp <= 0) {
                  above.hp = 0;
                  above.alive = false;
                  blocksDestroyed++;
                  destroyedNow++;
                  destroyBlockVisual(above, 0, 1);
                }
              }
            }
          }
        }

        for (const u of crewUnits) {
          if (!u.alive || u.owner !== targetOwner) continue;
          // Crew is protected only while its covering wall block is still alive and visually covering the hero!
          const coverWall = blocks.find((b) => b.owner === targetOwner && b.col === u.col && b.row === u.row);
          if (coverWall && coverWall.alive && !coverWall.hiddenByHole && !u.exposedByHole && targetOwner === 'enemy') continue;

          const dist = Math.hypot(u.x - hitX, u.y - hitY);
          if (dist <= blastPx * 0.95) {
            castleHit = true;
            const crewDmg = Math.round(baseDmg * dmgMult * 0.72);
            u.hp -= crewDmg;
            totalDmg += crewDmg;
            if (u.hp <= 0) {
              u.hp = 0;
              u.alive = false;
              crewKilledNow++;
              u.diedAt = nowSec;
              screenShake = Math.max(screenShake, 9);
              spawnDebris(u.x, u.y, '#f97316', 14, dirX, dirY);
              spawnDebris(u.x, u.y, '#facc15', 10, -dirX, -1);
              spawnDebris(u.x, u.y, '#94a3b8', 8, dirX, dirY);
              floatingTexts.push({
                x: u.x,
                y: u.y - 34,
                text: '💀 R.I.P.',
                color: '#cbd5e1',
                vy: -28,
                life: 1.25,
                maxLife: 1.25,
                scale: 1.05,
              });
            }
          }
        }

        triggerImpact({
          x: hitX,
          y: hitY,
          dirX,
          dirY,
          damage: totalDmg > 0 ? totalDmg : cfg.damage * 0.5,
          targetOwner,
          castleHit,
          ammoId: cfg.id,
        });
        // The impact is the hit sound; a block that actually breaks adds the
        // crack of its own material (wood splinters, stone rubble, iron clang).
        if (destroyedNow > 0) sfx(CRACK_SOUND[lastBrokenMat] || 'crack_stone');
        if (crewKilledNow > 0) sfx('crew_down');

        impactFlash = 0.22;
        if (totalDmg > 0) {
          const isCrit = totalDmg >= 85;
          floatingTexts.push({
            x: hitX + (Math.random() - 0.5) * 18,
            y: hitY - 26,
            text: (isCrit ? '💥 ' : '') + '-' + Math.min(totalDmg, 195),
            color: isCrit ? '#facc15' : '#fef08a',
            life: 1.15,
            maxLife: 1.15,
            scale: isCrit ? 1.2 : 1,
          });
        }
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
        const baseCfg = ammoConfigs[ammoId];
        const shooter = crewUnits.find((c) => c.alive && c.owner === owner && c.ammo === ammoId)
          || crewUnits.find((c) => c.owner === owner && c.ammo === ammoId);
        const scaledDmg = (shooter && typeof shooter.damage === 'number') ? shooter.damage : baseCfg.damage;
        const cfg = { ...baseCfg, damage: scaledDmg };
        const origin = getShooterPos(owner, ammoId);
        const dirX = owner === 'player' ? 1 : -1;
        const speed = getShotSpeed(owner, power, cfg);
        const count = ammoId === 'archer' ? 3 : 1;

        for (let i = 0; i < count; i++) {
          const spread = count === 3 ? (i - 1) * 0.08 : 0;
          const a = angleRad + spread;
          projectiles.push({
            owner,
            targetOwner: owner === 'player' ? 'enemy' : 'player',
            cfg,
            x: origin.x,
            y: origin.y,
            vx: Math.cos(a) * speed * dirX,
            vy: -Math.sin(a) * speed,
            age: 0,
            trailTimer: 0,
          });
        }

        if (owner === 'player') {
          shootAnimTimer = 0.42;
          lastShooterAmmo = ammoId;
        }

        // Launch: muzzle blast + castle recoil + small camera kick
        spawnMuzzleBlast(origin.x, origin.y, dirX, angleRad, ammoId);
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

        isResolvingShot = true;
        resolveTimer = 0;
        sfx(SHOT_SOUND[soundFamily(ammoId)]);
        postToRN({ type: 'SHOT_FIRED', owner, ammo: ammoId });
        syncStateToRN();
      }

      function fireAIShot() {
        if (turn !== 'enemy' || isResolvingShot || winner || !currentArena) return;
        const bucket = currentArena.difficultyBucket || 'equal';
        // Stronger / Boss bots do small tactical repositioning (now animated, then fire)
        if (bucket === 'stronger' || bucket === 'boss') {
          const step = (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 18);
          enemyTargetX = Math.max(ENEMY_CX - 110, Math.min(ENEMY_CX + 70, enemyX + step));
          setTimeout(performAIShot, 650);
        } else {
          performAIShot();
        }
      }

      function performAIShot() {
        if (turn !== 'enemy' || isResolvingShot || winner || !currentArena) return;
        const blockTargets = blocks.filter((b) => b.alive && b.owner === 'player');
        const crewTargets = crewUnits.filter((u) => u.alive && u.owner === 'player');
        const targets = blockTargets.length > 0 ? blockTargets : crewTargets;
        if (targets.length === 0) return;

        const bucket = currentArena.difficultyBucket || 'equal';

        // Pick ammo from ALIVE enemy crew units with remaining finite counts
        const aliveEnemyAmmos = Array.from(
          new Set(
            crewUnits
              .filter((u) => u.alive && u.owner === 'enemy' && (enemyAmmoCounts[u.ammo] ?? 0) > 0)
              .map((u) => u.ammo)
          )
        );
        const specials = aliveEnemyAmmos.filter((a) => a !== 'iron_ball');
        let aiAmmo = 'iron_ball';
        if (specials.length > 0 && (Math.random() < 0.65 || !aliveEnemyAmmos.includes('iron_ball'))) {
          aiAmmo = specials[Math.floor(Math.random() * specials.length)];
        } else if (aliveEnemyAmmos.length > 0) {
          aiAmmo = aliveEnemyAmmos[Math.floor(Math.random() * aliveEnemyAmmos.length)];
        }
        if (aiAmmo !== 'iron_ball' && (enemyAmmoCounts[aiAmmo] ?? 0) > 0) {
          enemyAmmoCounts[aiAmmo] -= 1;
        }

        // Target selection: prioritize front-most alive column (col 2 -> 1 -> 0) so castle breaks from the front
        const frontCol = Math.max(...targets.map((b) => (typeof b.col === 'number' ? b.col : 2)));
        const frontTargets = targets.filter((b) => (typeof b.col === 'number' ? b.col : 2) === frontCol);
        const pool = frontTargets.length > 0 ? frontTargets : targets;
        let t = pool[Math.floor(Math.random() * pool.length)];
        if (bucket === 'stronger' || bucket === 'boss') {
          const sorted = [...pool].sort((a, b) => (a.row ?? 0) - (b.row ?? 0) || a.hp - b.hp);
          if (sorted.length > 0) t = sorted[0];
        }

        const origin = getShooterPos('enemy', aiAmmo);
        const dx = Math.abs(origin.x - t.x);
        const dy = origin.y - t.y; // + is up
        const angle = 0.42 + Math.random() * 0.26;
        const cosA = Math.cos(angle);
        const denom = 2 * cosA * cosA * (dx * Math.tan(angle) - dy);
        let idealSpeed = denom > 1 ? Math.sqrt((GRAVITY * dx * dx) / denom) : 950;
        const variance = (1 - currentArena.aiAccuracy) * 0.24;
        idealSpeed *= 1 + (Math.random() * 2 - 1) * variance;
        const power = Math.max(0.25, Math.min(1.0, (idealSpeed - 680) / 520));
        fireProjectile('enemy', aiAmmo, angle, power);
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

        // End the match ONLY when all crew units of one side are eliminated (fallback to blocks if no crew exist)
        const hasPlayerCrew = crewUnits.some((u) => u.owner === 'player');
        const hasEnemyCrew = crewUnits.some((u) => u.owner === 'enemy');
        if (!winner && !isResolvingShot && (blocks.length > 0 || crewUnits.length > 0)) {
          const enemyDefeated = hasEnemyCrew ? eCrewAlive === 0 : (blocks.length > 0 && eBlocksAlive === 0);
          const playerDefeated = hasPlayerCrew ? pCrewAlive === 0 : (blocks.length > 0 && pBlocksAlive === 0);
          if (enemyDefeated && !playerDefeated) {
            winner = 'player';
            winnerRevealTimer = 1.5;
          } else if (playerDefeated) {
            winner = 'enemy';
            winnerRevealTimer = 1.5;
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

        postToRN({
          type: 'STATE_SYNC',
          playerHpPercent,
          enemyHpPercent,
          playerShieldActive,
          enemyShieldActive,
          blocksDestroyed,
          turn,
          round,
          turnSecondsLeft: Math.max(0, Math.ceil(turnTimer)),
          isResolvingShot: isResolvingShot || winnerRevealTimer > 0,
          selectedAmmo,
          aliveCrewAmmos,
          moveFuelPct: Math.round(moveFuel * 100),
          winner: winnerRevealTimer > 0 ? null : winner,
        });
      }

      // --- Touch / Pointer Aiming & Crew Selection ---
      let dragDist = 0;
      canvas.addEventListener('pointerdown', (e) => {
        if (turn !== 'player' || isResolvingShot || winner) return;
        const wPos = screenToWorld(e.clientX, e.clientY);

        // Pick the closest living hero within a forgiving hitbox; nearest-center wins where hitboxes overlap.
        let bestHero = null;
        let bestDist = Infinity;
        for (const u of crewUnits) {
          if (!u.alive || u.owner !== 'player') continue;
          if (Math.abs(wPos.x - u.x) < 30 && wPos.y >= u.y - 36 && wPos.y <= u.y + 20) {
            const d = Math.hypot(wPos.x - u.x, wPos.y - (u.y - 8));
            if (d < bestDist) {
              bestDist = d;
              bestHero = u;
            }
          }
        }
        if (bestHero && hasPlayerAmmo(bestHero.ammo)) {
          selectedAmmo = bestHero.ammo;
          sfx('select');
          postToRN({ type: 'CREW_SELECTED', ammo: bestHero.ammo });
        }
        if (!hasPlayerAmmo(selectedAmmo)) {
          selectedAmmo = pickFallbackPlayerAmmo();
        }

        isAiming = false;
        aimGesturePending = true;
        dragDist = 0;
        dragStart.x = e.clientX;
        dragStart.y = e.clientY;
        aimCurr.x = e.clientX;
        aimCurr.y = e.clientY;
        aimHadDragged = false;
        aimCancelActive = false;
      });

      canvas.addEventListener('pointermove', (e) => {
        if (!aimGesturePending) return;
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
        if (!aimHadDragged) sfx('aim');
        aimHadDragged = true;
        aimCancelActive = aimHadDragged && dragDist <= 30;
        isAiming = !aimCancelActive;
        if (dragDist > 8 && !aimCancelActive) {
          const useDx = Math.abs(dx) > 5 ? Math.abs(dx) : 40;
          const useDy = dy > -10 ? dy + 35 : Math.abs(dy) + 25;
          aimAngleRad = Math.max(0.16, Math.min(1.15, Math.atan2(useDy, useDx + 25)));
          aimPower = Math.max(0.35, Math.min(1.0, dragDist / 150));
        }
        postToRN({
          type: 'AIM_UPDATE',
          angleDeg: Math.round((aimAngleRad * 180) / Math.PI),
          powerPct: Math.round(aimPower * 100),
          isAiming: !aimCancelActive,
        });
      });

      function releaseAim() {
        if (!aimGesturePending) return;
        const wasCancelled = aimCancelActive;
        const shouldFire = isAiming && aimHadDragged && dragDist > 30 && !wasCancelled;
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
        if (shouldFire && turn === 'player' && !isResolvingShot && !winner) {
          fireProjectile('player', selectedAmmo, aimAngleRad, aimPower);
        }
      }
      canvas.addEventListener('pointerup', releaseAim);
      canvas.addEventListener('pointercancel', () => {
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
          if (msg.type === 'INIT_MATCH') initMatch(msg.arena, msg.playerCastle, msg.playerCrew, msg.ammoConfigs, msg.speedMultiplier, msg.arenaBgUri, msg.blockStats, msg.collapseDamagePct, msg.playerRig, msg.enemyRig, msg.playerRigHpMult);
          else if (msg.type === 'SELECT_AMMO') {
            if (hasPlayerAmmo(msg.ammo)) selectedAmmo = msg.ammo;
          }
          else if (msg.type === 'ACTIVATE_GADGET') {
            if (turn !== 'player' || isResolvingShot || winner) return;
            if (msg.gadget === 'shield' && !playerShieldActive) {
              playerShieldActive = true;
              sfx('shield');
              postToRN({ type: 'GADGET_USED', owner: 'player', gadget: 'shield' });
              syncStateToRN();
            } else if (msg.gadget === 'hull_cannon') {
              sfx('gadget');
              postToRN({ type: 'GADGET_USED', owner: 'player', gadget: 'hull_cannon' });
              fireProjectile('player', 'goblin_bomber', 0.35, 0.85);
            }
          } else if (msg.type === 'MOVE_BOAT') {
            if (turn !== 'player' || isResolvingShot || winner) {
              moveDir = 0;
              return;
            }
            moveDir = msg.dir;
          } else if (msg.type === 'TOGGLE_ZOOM') {
            forceOverview = !forceOverview;
          } else if (msg.type === 'DISPOSE_MATCH') disposeMatch();
        } catch {}
      }
      window.addEventListener('message', (e) => handleRNMessage(e.data));
      document.addEventListener('message', (e) => handleRNMessage(e.data));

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

      // Fallback chassis (used only while the atlas is still loading)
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

        // Glowing Cyan Shield Arc
        if (shieldActive) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 9;
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 18;
          ctx.beginPath();
          ctx.arc(dir * 95, -180, 145, team === 'player' ? -0.9 : Math.PI - 0.9, team === 'player' ? 0.9 : Math.PI + 0.9);
          ctx.stroke();
          ctx.shadowBlur = 0;
        }

        ctx.restore();
      }

      // --- Main 2D Loop ---
      let lastTime = performance.now();
      function animate(now) {
        requestAnimationFrame(animate);
        const dt = Math.min(0.033, (now - lastTime) / 1000);
        nowSec = now / 1000;
        lastTime = now;
        if (winner && winnerRevealTimer > 0) {
          winnerRevealTimer = Math.max(0, winnerRevealTimer - dt);
          if (winnerRevealTimer === 0) syncStateToRN();
        }
        defeatBurn = winner ? Math.min(1, defeatBurn + dt * 0.7) : 0;

        frameCount++;
        if (now - lastFpsTime >= 1000) {
          postToRN({ type: 'FPS_UPDATE', fps: frameCount });
          frameCount = 0;
          lastFpsTime = now;
        }

        if (hitStopTimer > 0) {
          hitStopTimer = Math.max(0, hitStopTimer - dt);
        }
        const simDt = hitStopTimer > 0 ? dt * 0.08 : dt;

        if (introTimer > 0) {
          introTimer = Math.max(0, introTimer - simDt);
          if (introTimer === 0 && blocks.length > 0 && !winner) sfx('round_start');
        }
        if (shootAnimTimer > 0) shootAnimTimer = Math.max(0, shootAnimTimer - simDt);
        if (playerHitFlash > 0) playerHitFlash = Math.max(0, playerHitFlash - dt);
        if (enemyHitFlash > 0) enemyHitFlash = Math.max(0, enemyHitFlash - dt);
        playerRecoilX *= Math.pow(0.002, dt);
        enemyRecoilX *= Math.pow(0.002, dt);
        camPunch *= Math.pow(0.0006, dt);
        if (Math.abs(camPunch) < 0.0005) camPunch = 0;
        shakeTime += dt;

        // 28s Turn Countdown during Player's turn
        if (turn === 'player' && !isResolvingShot && !winner && introTimer <= 0) {
          turnTimer -= dt;
          const sec = Math.max(0, Math.ceil(turnTimer));
          if (sec !== lastSentSec) {
            lastSentSec = sec;
            syncStateToRN();
          }
          if (turnTimer <= 0) {
            isAiming = false;
            turn = 'enemy';
            sfx('back');
            syncStateToRN();
            setTimeout(fireAIShot, 700);
          }
        }

        const canMove = turn === 'player' && !isResolvingShot && !winner && moveFuel > 0.01;
        const targetVel = canMove ? moveDir : 0;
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

        // Smooth acceleration/deceleration (~250ms spring feel)
        const prevVel = smoothVelocity;
        smoothVelocity += (targetVel - smoothVelocity) * Math.min(1, dt * 11);
        if (Math.abs(smoothVelocity) < 0.004 && targetVel === 0) smoothVelocity = 0;

        // Body lean: tilts into acceleration and settles back while cruising
        const accel = targetVel - smoothVelocity;
        const targetTilt = Math.abs(smoothVelocity) > 0.03 || Math.abs(accel) > 0.05
          ? smoothVelocity * 0.016 + accel * 0.03
          : 0;
        bodyTilt += (targetTilt - bodyTilt) * Math.min(1, dt * 9);

        if (Math.abs(smoothVelocity) > 0.004) {
          const prevX = playerX;
          playerX = Math.max(MIN_PLAYER_X, Math.min(MAX_PLAYER_X, playerX + smoothVelocity * 155 * castleSpeedMult * dt));
          if (Math.abs(playerX - prevX) > 0.005) {
            wheelSpin += smoothVelocity * castleSpeedMult * dt * 8;
            moveFuel = Math.max(0, moveFuel - Math.abs(smoothVelocity) * dt * 0.45);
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
                  y: getGroundY(dxp) - 3,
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
              if (sparks.length < 160 && Math.random() < 0.5) {
                const gx = playerX + rearSign * (110 + Math.random() * 40);
                sparks.push({
                  x: gx,
                  y: getGroundY(gx) - 4,
                  vx: rearSign * (60 + Math.random() * 80),
                  vy: -80 - Math.random() * 70,
                  life: 0.28,
                  maxLife: 0.28,
                  color: '#a8a29e',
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
          enemyVel += (stepDir - enemyVel) * Math.min(1, dt * 10);
          if (!moving && Math.abs(enemyVel) < 0.01) enemyVel = 0;
          if (moving) {
            enemyX += stepDir * Math.min(Math.abs(diff), 95 * dt);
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

        playerRock *= Math.pow(0.04, dt);
        enemyRock *= Math.pow(0.04, dt);
        screenShake *= Math.pow(0.03, dt);

        // Update projectiles
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i];
          p.age += dt;
          p.vy += GRAVITY * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          // Green +1 Portal Ring duplication!
          if (portal && !portal.used && Math.hypot(p.x - portal.x, p.y - portal.y) < portal.r + 14) {
            portal.used = true;
            sfx('portal');
            floatingTexts.push({ x: portal.x, y: portal.y - 40, text: '+1!', color: '#4ade80', life: 1.0, maxLife: 1.0 });
            trails.push({ x: portal.x, y: portal.y, r: 20, maxR: 90, color: 'rgba(74,222,128,0.95)', life: 0.45, maxLife: 0.45, isRing: true });
            projectiles.push({
              ...p,
              y: p.y - 26,
              vy: p.vy - 95,
              age: p.age,
              trailTimer: 0,
            });
          }

          p.trailTimer += dt;
          if (p.trailTimer > 0.016) {
            p.trailTimer = 0;
            trails.push({ x: p.x, y: p.y, r: p.cfg.id === 'goblin_bomber' ? 12 : 9, color: p.cfg.trailColor, life: 0.5 });
            const shootImg = madmaxShootImgs[p.cfg.id];
          if (shootImg && shootImg.complete && shootImg.naturalWidth > 0) {
            ctx.save();
            ctx.rotate(Math.atan2(p.vy, p.vx));
            const sw = 34;
            const sh = sw * (shootImg.naturalHeight / shootImg.naturalWidth);
            ctx.drawImage(shootImg, -sw / 2, -sh / 2, sw, sh);
            ctx.restore();
          } else if (p.cfg.id === 'goblin_bomber') {
              trails.push({ x: p.x - p.vx * 0.015, y: p.y - p.vy * 0.015, r: 10, color: '#334155', life: 0.55 });
            }
            // light ember sparks falling off the shot
            if (sparks.length < 160 && Math.random() < 0.35) {
              sparks.push({
                x: p.x,
                y: p.y,
                vx: (Math.random() - 0.5) * 50 - p.vx * 0.05,
                vy: (Math.random() - 0.5) * 50,
                life: 0.2 + Math.random() * 0.15,
                maxLife: 0.35,
                color: '#fde68a',
              });
            }
          }

          let hit = false;
          const groundAtP = getGroundY(p.x);
          if (p.y >= groundAtP - 8) hit = true;
          else if (p.targetOwner === 'player' && playerShieldActive && p.x < playerX + 215 && p.x > playerX + 110 && p.y > 260) {
            hit = true;
          } else if (p.targetOwner === 'enemy' && enemyShieldActive && p.x > enemyX - 215 && p.x < enemyX - 110 && p.y > 260) {
            hit = true;
          } else {
            for (const b of blocks) {
              if (!b.alive || b.owner !== p.targetOwner) continue;
              if (Math.abs(p.x - b.x) < b.w * 0.52 + 12 && Math.abs(p.y - b.y) < b.h * 0.52 + 12) {
                hit = true;
                break;
              }
            }
            if (!hit) {
              for (const u of crewUnits) {
                if (!u.alive || u.owner !== p.targetOwner) continue;
                if (Math.abs(p.x - u.x) < 28 && Math.abs(p.y - u.y) < 32) {
                  hit = true;
                  break;
                }
              }
            }
          }

          if (hit || p.age > 4.0 || p.x < -100 || p.x > WORLD_W + 100) {
            if (hit) applyExplosion(p.x, Math.min(groundAtP - 12, p.y), p.targetOwner, p.cfg, p.vx, p.vy);
            postImpactTimer = 0;
            projectiles.splice(i, 1);
          }
        }

        // Turn resolution: wait until explosion & exterior damage settle before switching turn!
        if (isResolvingShot) {
          resolveTimer += dt;
          if (projectiles.length === 0) {
            postImpactTimer += dt;
          }
          if (projectiles.length === 0 && explosions.length === 0 && postImpactTimer >= 0.75 && resolveTimer > 1.0) {
            isResolvingShot = false;
            syncStateToRN();
            if (!winner) {
              turn = turn === 'player' ? 'enemy' : 'player';
              if (turn === 'player') {
                if (round >= maxRounds) {
                  // Final round completed: decide winner by remaining HP%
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
                  winner = pPct >= ePct ? 'player' : 'enemy';
                  winnerRevealTimer = 1.5;
                  syncStateToRN();
                  return;
                }
                round++;
                turnTimer = 28;
                lastSentSec = 28;
                moveFuel = 1.0;
                lastFuelSent = 100;
                // Spawn green +1 portal ring on even rounds
                portal = round % 2 === 0 ? { x: WORLD_W * 0.5, y: 310 + Math.random() * 70, r: 44, used: false } : null;
                sfx('turn');
              }
              syncStateToRN();
              if (turn === 'enemy') setTimeout(fireAIShot, 800);
            }
          }
        }

        // Camera Flow:
        // 1. Intro (introTimer > 0): Wide 1.0x showing both boats rolling in (no blackout!)
        // 2. Player turn (idle/choosing): Focus on player's boat for hero selection.
        // 3. Player aiming (dragging): Zoom out so BOTH boats are visible to aim!
        // 4. Firing: Follow projectile toward target!
        let targetCamX = WORLD_W * 0.5;
        let targetCamZoom = 0.92;
        if (!forceOverview && introTimer <= 0) {
          if (winner) {
            // Put the losing castle on the left half for the split-screen result view:
            // your burning castle on defeat, the wrecked enemy (with RIP stone) on victory.
            targetCamX = (winner === 'player' ? enemyX + 240 : playerX + 210);
            targetCamZoom = 1.25;
            if (Math.random() < dt * 16) {
              if (winner === 'enemy') {
                // Soft rising smoke & tiny sparks from the wrecked boat deck fires
                const fx = playerX + (Math.random() - 0.5) * 220;
                const fy = getGroundY(playerX) - 140 - Math.random() * 230;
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
                if (Math.random() < 0.45 && sparks.length < 160) {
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
              } else {
                // Celebration sparks on victorious castle
                const cols = ['#facc15', '#4ade80', '#38bdf8', '#f472b6', '#ffffff'];
                trails.push({
                  x: playerX + (Math.random() - 0.5) * 130,
                  y: getGroundY(playerX) - 120 - Math.random() * 60,
                  vx: (Math.random() - 0.5) * 160,
                  vy: -90 - Math.random() * 110,
                  r: 5,
                  maxR: 2,
                  color: cols[Math.floor(Math.random() * cols.length)],
                  life: 0.85,
                  maxLife: 0.85,
                  isDust: false,
                });
              }
            }
          } else if (projectiles.length > 0) {
            targetCamX = projectiles[0].x;
            targetCamZoom = 1.1;
          } else if (isResolvingShot) {
            targetCamX = turn === 'player' ? ENEMY_CX - 220 : PLAYER_CX + 220;
            targetCamZoom = 1.06;
          } else if (turn === 'player' && moveDir !== 0) {
            // look slightly ahead of the direction of travel
            targetCamX = WORLD_W * 0.5 + smoothVelocity * 40;
            targetCamZoom = 0.92;
          } else if (turn === 'player' && (!isAiming || !aimHadDragged)) {
            targetCamX = playerX + 60;
            targetCamZoom = playerRig !== 'castle' ? 1.32 : 2.0;
          }
        }
        targetCamZoom += camPunch;
        camZoom += (targetCamZoom - camZoom) * Math.min(1, dt * 5.5);
        const halfVisW = (WORLD_W * 0.5) / camZoom;
        // On victory the right half is covered by the result panel, so let the camera
        // run past the world edge and frame the enemy wreck in the left half.
        const camMaxX = WORLD_W - halfVisW + (winner === 'player' ? halfVisW : 0);
        const clampedTargetX = Math.max(halfVisW, Math.min(camMaxX, targetCamX));
        camX += (clampedTargetX - camX) * Math.min(1, dt * 6.0);
        camX = Math.max(halfVisW, Math.min(camMaxX, camX));

        // --- Render Frame ---
        ctx.fillStyle = currentArena ? currentArena.groundColor : '#0f172a';
        ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
        ctx.save();
        const sx = screenShake > 0.3 ? Math.sin(shakeTime * 58) * screenShake : 0;
        const sy = screenShake > 0.3 ? Math.cos(shakeTime * 47) * screenShake * 0.75 : 0;
        ctx.translate(viewOffsetX + sx, viewOffsetY + sy);
        ctx.scale(viewScale, viewScale);

        // Apply dynamic camera zoom & pan with a slightly raised view of the battlefield
        ctx.translate(WORLD_W * 0.5, CAMERA_FOCUS_Y);
        ctx.scale(camZoom, camZoom);
        ctx.translate(-camX, -CAMERA_FOCUS_Y);

        // 1. Background (extended edges so screen shake never shows gaps)
        ctx.drawImage(bgCanvas, 0, 0);
        ctx.drawImage(bgCanvas, 0, 0, 4, WORLD_H, -120, 0, 122, WORLD_H);
        ctx.drawImage(bgCanvas, WORLD_W - 4, 0, 4, WORLD_H, WORLD_W - 2, 0, 122, WORLD_H);

        // Green +1 Portal Ring
        if (portal && !portal.used) {
          ctx.save();
          const pulse = 1 + Math.sin(nowSec * 5) * 0.06;
          ctx.translate(portal.x, portal.y);
          ctx.scale(0.55 * pulse, 1.05 * pulse);
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 10;
          ctx.shadowColor = '#4ade80';
          ctx.shadowBlur = 18;
          ctx.fillStyle = 'rgba(74, 222, 128, 0.28)';
          ctx.beginPath(); ctx.arc(0, 0, portal.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.shadowBlur = 0;
          ctx.restore();
          ctx.font = '900 24px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 5;
          ctx.strokeText('+1', portal.x, portal.y + 8);
          ctx.fillStyle = '#ffffff';
          ctx.fillText('+1', portal.x, portal.y + 8);
        }

        // 2. High-Detail Wheeled Castle PNG Sprites with Jagged Black Destruction (Image 4 style)
        function drawJaggedBlastMask(c, dx, dy, cw, ch, seed) {
          const pad = 10;
          const x0 = dx - pad;
          const y0 = dy - pad;
          const w = cw + pad * 2;
          const h = ch + pad * 2;
          c.beginPath();
          const steps = 6;
          c.moveTo(x0, y0);
          for (let i = 1; i <= steps; i++) {
            const j = ((seed * 31 + i * 17) % 13) - 6;
            c.lineTo(x0 + (w * i) / steps, y0 + j);
          }
          for (let i = 1; i <= steps; i++) {
            const j = ((seed * 19 + i * 23) % 13) - 6;
            c.lineTo(x0 + w + j, y0 + (h * i) / steps);
          }
          for (let i = steps - 1; i >= 0; i--) {
            const j = ((seed * 41 + i * 11) % 15) - 7;
            c.lineTo(x0 + (w * i) / steps, y0 + h + j);
          }
          for (let i = steps - 1; i >= 1; i--) {
            const j = ((seed * 29 + i * 13) % 13) - 6;
            c.lineTo(x0 + j, y0 + (h * i) / steps);
          }
          c.closePath();
          c.fill();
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
          const comp = team === 'player' ? playerComp : enemyComp;
          const cctx = team === 'player' ? playerCompCtx : enemyCompCtx;

          ctx.save();
          ctx.translate(cx, getGroundY(cx));
          ctx.rotate(getGroundSlope(cx) + rock);

          // Ground contact shadow under tank treads
          ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
          ctx.beginPath();
          ctx.ellipse(0, 5, 152, 16, 0, 0, Math.PI * 2);
          ctx.fill();

          if (atlasReady) {
            const { drawW, drawH, upperH, hullH, floorH, topH, cellW, cellH } = getCastleDrawSize(team);
            const floors = getCastleFloors(team);
            const ox = (comp.width - drawW) / 2;
            const oy = comp.height - drawH;
            const showCutaway = team === 'player' && turn === 'player' && (!isResolvingShot || shootAnimTimer > 0) && !winner && introTimer <= 0;
            const activeRig = team === 'player' ? playerRig : enemyRig;
            const rigImg = activeRig && activeRig !== 'castle' ? getRigImage(activeRig) : null;
            const isWarRig = !!(rigImg && rigImg.complete && rigImg.naturalWidth > 0);

            // Engine vibration while rolling (works for both player and enemy now)
            const teamVel = team === 'player' ? smoothVelocity : enemyVel;
            const moveBob = Math.abs(teamVel) > 0.02
              ? Math.abs(Math.sin(nowSec * 13 + (team === 'enemy' ? 1.7 : 0))) * 2.4 * Math.min(1, Math.abs(teamVel))
              : 0;

            if (isWarRig) {
              const teamBlocks = blocks.filter((b) => b.owner === team);
              const damageVersion = team === 'player' ? playerDamageVersion : enemyDamageVersion;
              const hitFlash = team === 'player' ? playerHitFlash : enemyHitFlash;
              const cacheSig = 'rig|' + activeRig + '|' + (hitFlash > 0 ? 1 : 0) + '|' + damageVersion + '|' + teamBlocks.map((b) => (b.alive ? Math.round(b.hp) : 0)).join(',');
              const prevSig = team === 'player' ? playerCacheKey : enemyCacheKey;

              if (cacheSig !== prevSig) {
                if (team === 'player') playerCacheKey = cacheSig;
                else enemyCacheKey = cacheSig;

                cctx.clearRect(0, 0, comp.width, comp.height);
                cctx.globalCompositeOperation = 'source-over';

                const rigW = 420;
                const rigH = rigW * (rigImg.naturalHeight / rigImg.naturalWidth);
                const rx = (comp.width - rigW) / 2;
                const ry = comp.height - rigH;
                const flipX = (team === 'player' && RIG_PLAYER_FLIP[activeRig]) || (team === 'enemy' && !RIG_PLAYER_FLIP[activeRig]);

                cctx.save();
                if (flipX) {
                  cctx.translate(comp.width, 0);
                  cctx.scale(-1, 1);
                }
                cctx.drawImage(rigImg, rx, ry, rigW, rigH);
                cctx.restore();

                // Scorch marks, cracks, and craters from decalLayer
                const decalLayer = team === 'player' ? playerDecalLayer : enemyDecalLayer;
                cctx.globalCompositeOperation = 'source-atop';
                cctx.drawImage(decalLayer, 0, 0);

                // Jagged blast holes carved by hits
                const holeMask = team === 'player' ? playerHoleMask : enemyHoleMask;
                cctx.globalCompositeOperation = 'destination-out';
                cctx.drawImage(holeMask, 0, 0);

                // Hit flash tint strictly on rig pixels
                if (hitFlash > 0) {
                  cctx.globalCompositeOperation = 'source-atop';
                  cctx.fillStyle = 'rgba(254, 240, 138, ' + Math.min(0.55, hitFlash * 2.6).toFixed(2) + ')';
                  cctx.fillRect(0, 0, comp.width, comp.height);
                }
                cctx.globalCompositeOperation = 'source-over';
              }

              ctx.drawImage(comp, -comp.width / 2, -comp.height + 6 - moveBob);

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
            // Cache static castle composition unless block HP, alive state, decals, hitFlash, or cutaway mode changed
            const teamBlocks = blocks.filter((b) => b.owner === team);
            const damageVersion = team === 'player' ? playerDamageVersion : enemyDamageVersion;
            const hitFlash = team === 'player' ? playerHitFlash : enemyHitFlash;
            const cacheSig = showCutaway + '|' + (hitFlash > 0 ? 1 : 0) + '|' + damageVersion + '|' + floors.map((f) => f.material).join(',') + '|' + teamBlocks.map((b) => (b.alive ? Math.round(b.hp) : 0)).join(',');
            const prevSig = team === 'player' ? playerCacheKey : enemyCacheKey;

            if (cacheSig !== prevSig) {
              if (team === 'player') playerCacheKey = cacheSig;
              else enemyCacheKey = cacheSig;

              cctx.clearRect(0, 0, comp.width, comp.height);
              cctx.globalCompositeOperation = 'source-over';

              // Compose modular castle from single Atlas: Hull + Stacked Floors + Top Roof (mirrored for enemy!)
              cctx.save();
              if (team === 'enemy') {
                cctx.translate(comp.width, 0);
                cctx.scale(-1, 1);
              }
              const hullY = comp.height - hullH;
              const baseMat = floors.length > 0 ? (floors[0].material || 'wood') : 'wood';
              if (extraHullImgs[baseMat] && extraHullImgs[baseMat].complete) {
                cctx.drawImage(extraHullImgs[baseMat], ox, hullY, drawW, hullH);
              } else {
                drawAtlas(cctx, 'hull_and_tracks', ox, hullY, drawW, hullH);
              }
              const deckShift = drawW * (3.0 / 360);
              const fDrawW = drawW * (344 / 360);
              const fOx = ox + (drawW - fDrawW) * 0.5 + deckShift + fDrawW * (18.5 / 339);
              for (let fi = 0; fi < floors.length; fi++) {
                const fSpec = floors[fi];
                const fKey = fSpec.material === 'wood' ? 'floor_wood' : fSpec.material === 'reinforced' ? 'floor_iron' : 'floor_stone';
                const fy = hullY - (fi + 1) * floorH + 3;
                drawAtlas(cctx, fKey, fOx, fy, fDrawW, floorH + 2);
              }
              const rDrawW = fDrawW * (306 / 344);
              const rDrawH = rDrawW * (126 / 304);
              const rOx = ox + (drawW - rDrawW) * 0.5 + deckShift;
              const roofY = hullY - floors.length * floorH - rDrawH + 10;
              const topMat = floors.length > 0 ? (floors[floors.length - 1].material || 'wood') : 'wood';
              if (team === 'enemy' && enemyTopRoofReady) {
                cctx.drawImage(enemyTopRoofCanvas, rOx, roofY, rDrawW, rDrawH);
              } else if (team === 'player' && extraRoofImgs[topMat] && extraRoofImgs[topMat].complete) {
                cctx.drawImage(extraRoofImgs[topMat], rOx, roofY, rDrawW, rDrawH);
              } else {
                drawAtlas(cctx, 'top_roof', rOx, roofY, rDrawW, rDrawH);
              }
              cctx.restore();

              // Apply damage & jagged destruction ONLY onto castle pixels (source-atop!)
              cctx.globalCompositeOperation = 'source-atop';
              if (showCutaway) {
                // Player's Turn ONLY: Pure black castle silhouette with recessed dark brick interior
                cctx.fillStyle = '#050507';
                cctx.fillRect(ox, oy, drawW, upperH);

                const ix = ox + 36;
                const iy = oy + upperH * 0.24;
                const iw = drawW - 72;
              const ih = upperH * 0.74;

              cctx.save();
              cctx.beginPath();
              cctx.rect(ix, iy, iw, ih);
              cctx.clip();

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

              // Recessed inner shadow border
              cctx.strokeStyle = 'rgba(0,0,0,0.75)';
              cctx.lineWidth = 6;
              cctx.strokeRect(ix + 1, iy + 1, iw - 2, ih - 2);
              cctx.restore();
            } else {
              // Firing / Enemy Turn (and Enemy Castle): Show progressive damage, scorch decals & REAL transparent holes!
              for (const b of blocks) {
                if (b.owner !== team) continue;
                const dx = ox + b.col * cellW;
                const dy = oy + (2 - b.row) * cellH;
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
                    cctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
                    cctx.lineWidth = 2;
                    cctx.beginPath();
                    cctx.moveTo(dx + cellW * 0.18, dy + cellH * (0.22 + (b.col % 2) * 0.12));
                    cctx.lineTo(dx + cellW * 0.44, dy + cellH * 0.49);
                    cctx.lineTo(dx + cellW * 0.7, dy + cellH * (0.62 + (b.row % 2) * 0.12));
                    cctx.moveTo(dx + cellW * 0.44, dy + cellH * 0.49);
                    cctx.lineTo(dx + cellW * (0.24 + (b.row % 2) * 0.12), dy + cellH * 0.78);
                    cctx.stroke();
                  }
                }
              }

            }

            // Composite persistent decalLayer (scorch, rims, cracks) in O(1) across BOTH cutaway and exterior views
            const decalLayer = team === 'player' ? playerDecalLayer : enemyDecalLayer;
            cctx.globalCompositeOperation = 'source-atop';
            cctx.drawImage(decalLayer, 0, 0);

            // Composite persistent holeMask (irregular craters, never rectangles!) in O(1)
            cctx.save();
            cctx.beginPath();
            cctx.rect(ox - 16, 0, drawW + 32, hullY + 4);
            cctx.clip();
            cctx.globalCompositeOperation = 'destination-out';
            const anyFloorAlive = blocks.some((b) => b.owner === team && b.material !== 'roof' && b.alive);
            if (!anyFloorAlive) {
              // If all lower floors are gone, erase entire upper castle so roof tips never float in mid-air
              cctx.fillStyle = '#000000';
              cctx.fillRect(ox - 16, 0, drawW + 32, hullY + 4);
            } else {
              const holeMask = team === 'player' ? playerHoleMask : enemyHoleMask;
              cctx.drawImage(holeMask, 0, 0);
            }
            cctx.restore();

            // Longer, stronger white hit flash on struck castle
            if (hitFlash > 0) {
              cctx.globalCompositeOperation = 'source-atop';
              cctx.fillStyle = 'rgba(255, 255, 255, ' + Math.min(0.85, (hitFlash / 0.09) * 0.85).toFixed(2) + ')';
              cctx.fillRect(ox, oy, drawW, drawH);
            }
            cctx.globalCompositeOperation = 'source-over';
            } // end static castle composition cache

            // Blit full composited castle (keeps 100% original PNG tyre artwork!)
            ctx.drawImage(comp, -comp.width / 2, -comp.height + 6 - moveBob);

            // Animate BOTH the outer tank tread chain links AND meshing gears in sync while rolling
            if (team === 'player' || introTimer > 0 || Math.abs(enemyVel) > 0.02) {
              const roll = team === 'player'
                ? (introTimer > 0 ? -introTimer * 8 : wheelSpin)
                : (introTimer > 0 ? introTimer * 8 : enemyWheelSpin);

              // 1. Spin meshing bronze gears from atlas: bottom large gears clockwise, top gears anticlockwise (inverse to radius)
              if (team === 'player' && ATLAS_FRAMES.player_castle) {
                const pFrame = ATLAS_FRAMES.player_castle;
                const REF_R = 14;
                const gearSpots = [
                  { cx: -144, cy: -14, r: 12, dir: 1 },
                  { cx: -84,  cy: -44, r: 15, dir: -1 },
                  { cx: -26,  cy: -14, r: 12, dir: 1 },
                  { cx: 26,   cy: -14, r: 12, dir: 1 },
                  { cx: 84,   cy: -44, r: 15, dir: -1 },
                  { cx: 144,  cy: -14, r: 12, dir: 1 },
                ];
                for (const g of gearSpots) {
                  const srcX = pFrame.x + ((g.cx + drawW / 2) / drawW) * pFrame.w;
                  const srcY = pFrame.y + ((drawH + g.cy - 6) / drawH) * pFrame.h;
                  const srcR = (g.r / drawW) * pFrame.w;
                  ctx.save();
                  ctx.translate(g.cx, g.cy - moveBob);
                  ctx.beginPath();
                  ctx.arc(0, 0, g.r, 0, Math.PI * 2);
                  ctx.clip();
                  ctx.rotate(roll * 1.45 * g.dir * (REF_R / g.r));
                  ctx.drawImage(
                    atlasImg,
                    srcX - srcR, srcY - srcR, srcR * 2, srcR * 2,
                    -g.r, -g.r, g.r * 2, g.r * 2
                  );
                  ctx.restore();
                }
              }

              // 2. Animate the outer tank chain / tread belt around both trapezoid tracks
              const drawTreadChain = (corners) => {
                // Build smooth closed polyline around the 4 rounded corners (clockwise)
                const pts = [];
                const arcSteps = 10;
                const edgeSteps = 12;
                const n = corners.length;
                // Compute tangent points for each corner arc
                for (let i = 0; i < n; i++) {
                  const prev = corners[(i - 1 + n) % n];
                  const curr = corners[i];
                  const next = corners[(i + 1) % n];
                  const aIn = Math.atan2(curr.y - prev.y, curr.x - prev.x) - Math.PI / 2;
                  const aOut = Math.atan2(next.y - curr.y, next.x - curr.x) - Math.PI / 2;
                  let dA = aOut - aIn;
                  while (dA < 0) dA += Math.PI * 2;
                  while (dA > Math.PI * 2) dA -= Math.PI * 2;
                  for (let s = 0; s <= arcSteps; s++) {
                    const a = aIn + (dA * s) / arcSteps;
                    pts.push({ x: curr.x + Math.cos(a) * curr.r, y: curr.y + Math.sin(a) * curr.r });
                  }
                  // Straight segment to next corner's entry point
                  const nIn = Math.atan2(next.y - curr.y, next.x - curr.x) - Math.PI / 2;
                  const sx2 = curr.x + Math.cos(aOut) * curr.r;
                  const sy2 = curr.y + Math.sin(aOut) * curr.r;
                  const ex2 = next.x + Math.cos(nIn) * next.r;
                  const ey2 = next.y + Math.sin(nIn) * next.r;
                  for (let s = 1; s < edgeSteps; s++) {
                    const t = s / edgeSteps;
                    pts.push({ x: sx2 + (ex2 - sx2) * t, y: sy2 + (ey2 - sy2) * t });
                  }
                }

                // Cumulative arc lengths
                const cum = [0];
                let totalLen = 0;
                for (let i = 1; i < pts.length; i++) {
                  totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
                  cum.push(totalLen);
                }
                const closeLen = Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
                totalLen += closeLen;

                // Dark track bed under the moving links
                ctx.save();
                ctx.translate(0, -moveBob);
                ctx.beginPath();
                ctx.moveTo(pts[0].x, pts[0].y);
                for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
                ctx.closePath();
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 9;
                ctx.lineJoin = 'round';
                ctx.stroke();
                ctx.strokeStyle = '#1e293b';
                ctx.lineWidth = 5.5;
                ctx.stroke();

                // Moving rounded-rect tread dots (#d9d9d9) along the perimeter (N = 28 per track)
                const linkCount = 28;
                const spacing = totalLen / linkCount;
                const phase = ((roll * 18) % spacing + spacing) % spacing;

                for (let i = 0; i < linkCount; i++) {
                  const targetD = (i * spacing + phase) % totalLen;
                  let idx = 0;
                  while (idx < cum.length - 1 && cum[idx + 1] < targetD) idx++;
                  const p0 = pts[idx];
                  const p1 = pts[(idx + 1) % pts.length];
                  const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
                  const t = (targetD - cum[idx]) / segLen;
                  const lx = p0.x + (p1.x - p0.x) * t;
                  const ly = p0.y + (p1.y - p0.y) * t;
                  const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);

                  ctx.save();
                  ctx.translate(lx, ly);
                  ctx.rotate(ang);
                  ctx.fillStyle = '#d9d9d9';
                  ctx.strokeStyle = '#0f172a';
                  ctx.lineWidth = 1.4;
                  roundRectPath(ctx, -3.6, -2.4, 7.2, 4.8, 2);
                  ctx.fill();
                  ctx.stroke();
                  ctx.restore();
                }
                ctx.restore();
              };

              // Left tread & Right tread rounded-trapezoid corners (aligned to PNG treads)
              drawTreadChain([
                { x: -113, y: -61, r: 9 },
                { x: -49,  y: -61, r: 9 },
                { x: -26,  y: -14, r: 14 },
                { x: -144, y: -14, r: 14 },
              ]);
              drawTreadChain([
                { x: 49,   y: -61, r: 9 },
                { x: 113,  y: -61, r: 9 },
                { x: 144,  y: -14, r: 14 },
                { x: 26,   y: -14, r: 14 },
              ]);
            }
            } // end !isWarRig

            // Draw empty wooden shelves + gears ONLY for built floors (2 shelves per floor, matching UnitsScreen!)
            if (!isWarRig && showCutaway) {
              for (let r = 0; r < floors.length; r++) {
                for (const c of [0, 2]) {
                  const hasWall = blocks.some((b) => b.owner === 'player' && b.col === c && b.row === r && b.alive);
                  if (!hasWall) continue;
                  const hasCrew = crewUnits.some((u) => !u.buried && u.owner === 'player' && u.col === c && u.row === r);
                  if (hasCrew) continue;
                  const shx = CREW_ROOM_XS[c];
                  const shy = -hullH - r * floorH - floorH * 0.12 - moveBob;
                  ctx.save();
                  ctx.translate(shx, shy + 20);
                  ctx.fillStyle = '#3f3f46';
                  ctx.strokeStyle = '#09090b';
                  ctx.lineWidth = 2;
                  for (let t = 0; t < 6; t++) {
                    ctx.save();
                    ctx.rotate((t * Math.PI) / 3);
                    ctx.fillRect(-3, -11, 6, 4);
                    ctx.strokeRect(-3, -11, 6, 4);
                    ctx.restore();
                  }
                  ctx.beginPath();
                  ctx.arc(0, 0, 8, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                  ctx.fillStyle = '#18181b';
                  ctx.beginPath();
                  ctx.arc(0, 0, 3, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.restore();

                  ctx.fillStyle = '#92400e';
                  ctx.strokeStyle = '#09090b';
                  ctx.lineWidth = 2;
                  roundRectPath(ctx, shx - 25, shy + 13, 50, 9, 2.5);
                  ctx.fill(); ctx.stroke();
                  ctx.fillStyle = '#78350f';
                  ctx.fillRect(shx - 23, shy + 18.5, 46, 2.5);
                }
              }
            }

            // Draw wooden room platforms + crew characters (or RIP tombstones) INSIDE cutaway rooms!
            for (const u of crewUnits) {
              if (u.buried || u.owner !== team) continue;
              if (!u.alive && crewUnits.some((other) => other.alive && other.owner === team && other.col === u.col && other.row === u.row)) continue;
              const coverWall = blocks.find((b) => b.owner === team && b.col === u.col && b.row === u.row);
              const wallDestroyed = !coverWall || !coverWall.alive || (team === 'enemy' && (!!coverWall.hiddenByHole || !!u.exposedByHole));
              // Player crew is visible during player's turn cutaway OR after its covering wall breaks/erases;
              // Enemy crew is visible as soon as its covering wall is gone or blasted open!
              if (team === 'player' && !showCutaway && !wallDestroyed) continue;
              if (team === 'enemy' && !wallDestroyed) continue;

              const ux = CREW_ROOM_XS[u.col] !== undefined ? CREW_ROOM_XS[u.col] : 0;
              const uy = -hullH - u.row * floorH - floorH * 0.12 - moveBob;
              const isSelected = u.alive && team === 'player' && u.ammo === selectedAmmo;
              const isShootingNow = u.alive && team === 'player' && shootAnimTimer > 0 && u.ammo === lastShooterAmmo;

              // Small dark gear mechanism under each wooden shelf (reference style)
              ctx.save();
              ctx.translate(ux, uy + 20);
              ctx.fillStyle = '#3f3f46';
              ctx.strokeStyle = '#09090b';
              ctx.lineWidth = 2;
              for (let t = 0; t < 6; t++) {
                ctx.save();
                ctx.rotate((t * Math.PI) / 3);
                ctx.fillRect(-3, -11, 6, 4);
                ctx.strokeRect(-3, -11, 6, 4);
                ctx.restore();
              }
              ctx.beginPath();
              ctx.arc(0, 0, 8, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = '#18181b';
              ctx.beginPath();
              ctx.arc(0, 0, 3, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();

              // Thin outer side support struts (connects cleanly to deck or lower shelf without blocking heroes below!)
              const deckY = -hullH + 14 - moveBob;
              const pillarTop = uy + 19;
              const supportBottom = u.row === 0 ? deckY : Math.min(deckY, pillarTop + floorH - 4);
              const pillarH = Math.max(4, supportBottom - pillarTop);
              ctx.save();
              ctx.fillStyle = '#334155';
              ctx.strokeStyle = '#09090b';
              ctx.lineWidth = 1.6;
              ctx.fillRect(ux - 23, pillarTop, 3.5, pillarH);
              ctx.strokeRect(ux - 23, pillarTop, 3.5, pillarH);
              ctx.fillRect(ux + 19.5, pillarTop, 3.5, pillarH);
              ctx.strokeRect(ux + 19.5, pillarTop, 3.5, pillarH);
              if (u.row === 0) {
                roundRectPath(ctx, ux - 25, deckY - 4, 8, 5, 1.5);
                ctx.fillStyle = '#475569';
                ctx.fill(); ctx.stroke();
                roundRectPath(ctx, ux + 17, deckY - 4, 8, 5, 1.5);
                ctx.fill(); ctx.stroke();
              }
              ctx.restore();

              // Two-tone wooden plank shelf inside the room
              ctx.fillStyle = isSelected ? '#d97706' : '#b45309';
              ctx.strokeStyle = isSelected ? '#fef08a' : '#09090b';
              ctx.lineWidth = 2.2;
              roundRectPath(ctx, ux - 25, uy + 13, 50, 9, 2.5);
              ctx.fill(); ctx.stroke();
              ctx.fillStyle = '#78350f';
              ctx.fillRect(ux - 23, uy + 18.5, 46, 2.5);
              ctx.fillStyle = 'rgba(0,0,0,0.35)';
              ctx.fillRect(ux - 9, uy + 14, 1.5, 7);
              ctx.fillRect(ux + 9, uy + 14, 1.5, 7);

              if (!u.alive) {
                const age = u.diedAt ? Math.max(0, nowSec - u.diedAt) : 2;
                if (age < 1.35) {
                  // Full hero knock-out / fall-down animation before RIP tombstone
                  const fallT = Math.min(1, age / 0.45);
                  const ease = 1 - Math.pow(1 - fallT, 2);
                  const arcY = age < 0.45 ? -Math.sin(fallT * Math.PI) * 14 : 0;
                  const impactBounce = age >= 0.45 && age < 0.7 ? -Math.abs(Math.sin(((age - 0.45) / 0.25) * Math.PI)) * 4 : 0;
                  const fadeAlpha = age > 0.95 ? Math.max(0, 1 - (age - 0.95) / 0.4) : 1;
                  const crewKey = 'crew_' + u.ammo;
                  const spriteSize = floors.length >= 2 ? 40 : 48;
                  if ((atlasReady && ATLAS_FRAMES[crewKey]) || (extraCrewImgs[crewKey] && extraCrewImgs[crewKey].complete)) {
                    ctx.save();
                    ctx.globalAlpha = fadeAlpha;
                    ctx.translate(ux, uy + 15 + ease * 6 + arcY + impactBounce);
                    if (team === 'enemy') ctx.scale(-1, 1);
                    ctx.rotate(-ease * (Math.PI / 2));
                    if (ATLAS_FRAMES[crewKey]) {
                      drawAtlas(ctx, crewKey, -spriteSize / 2, -spriteSize, spriteSize, spriteSize);
                    } else {
                      const img = extraCrewImgs[crewKey];
                      const aspect = img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
                      const drawW2 = spriteSize * aspect;
                      ctx.drawImage(img, -drawW2 / 2, -spriteSize, drawW2, spriteSize);
                    }
                    ctx.restore();
                  }
                  continue;
                }

                // Fallen Hero RIP Tombstone + subtle floating soul wisp
                const ripAge = age - 1.35;
                const dropScale = ripAge < 0.35 ? 0.7 + 0.3 * Math.sin((ripAge / 0.35) * (Math.PI / 2)) : 1;
                const tScale = floors.length >= 2 ? 0.78 : 0.92;

                ctx.save();
                ctx.translate(ux, uy + 14);
                ctx.scale(tScale * dropScale, tScale * dropScale);

                // Subtle eerie ground glow
                const auraCol = team === 'player' ? 'rgba(125,211,252,0.22)' : 'rgba(248,113,113,0.22)';
                ctx.fillStyle = auraCol;
                ctx.beginPath();
                ctx.ellipse(0, -2, 16, 5, 0, 0, Math.PI * 2);
                ctx.fill();

                // Main gravestone slab with rounded arch top
                const stoneGrad = ctx.createLinearGradient(-12, -32, 12, -2);
                stoneGrad.addColorStop(0, '#cbd5e1');
                stoneGrad.addColorStop(0.6, '#94a3b8');
                stoneGrad.addColorStop(1, '#64748b');
                ctx.fillStyle = stoneGrad;
                ctx.strokeStyle = '#09090b';
                ctx.lineWidth = 2.2;
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(-12, -4);
                ctx.lineTo(-11, -22);
                ctx.quadraticCurveTo(-10, -32, 0, -33);
                ctx.quadraticCurveTo(10, -32, 11, -22);
                ctx.lineTo(12, -4);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                // Right-side stone bevel shadow
                ctx.fillStyle = 'rgba(15,23,42,0.22)';
                ctx.beginPath();
                ctx.moveTo(2, -32);
                ctx.quadraticCurveTo(10, -31, 11, -22);
                ctx.lineTo(12, -4);
                ctx.lineTo(1, -4);
                ctx.closePath();
                ctx.fill();

                // Chipped stone cracks (reference style)
                ctx.strokeStyle = '#1e293b';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(-11, -23);
                ctx.lineTo(-7, -20);
                ctx.lineTo(-9, -18);
                ctx.moveTo(11, -13);
                ctx.lineTo(7, -11);
                ctx.lineTo(9, -9);
                ctx.stroke();

                // Stone base plinth
                ctx.fillStyle = '#94a3b8';
                ctx.strokeStyle = '#09090b';
                ctx.lineWidth = 2;
                roundRectPath(ctx, -15, -5, 30, 6, 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#cbd5e1';
                ctx.fillRect(-13, -4, 26, 1.5);

                // Engraved "RIP" text
                ctx.font = '900 9.5px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = '#e2e8f0';
                ctx.fillText('RIP', 0.6, -17.4);
                ctx.fillStyle = '#1e293b';
                ctx.fillText('RIP', 0, -18);

                // Unique touch: gentle floating spirit wisp & tiny halo above tombstone
                const wispBob = Math.sin(nowSec * 3.2 + u.col * 1.7) * 3;
                const wispY = -41 + wispBob;
                const wispCol = team === 'player' ? 'rgba(186,230,253,0.75)' : 'rgba(254,202,202,0.75)';
                ctx.fillStyle = wispCol;
                ctx.beginPath();
                ctx.arc(0, wispY, 3.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = team === 'player' ? 'rgba(56,189,248,0.8)' : 'rgba(248,113,113,0.8)';
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.ellipse(0, wispY - 5, 5, 1.8, 0, 0, Math.PI * 2);
                ctx.stroke();

                ctx.restore();
                continue;
              }

              // Draw stylized chibi crew character sprite from atlas standing on the shelf (with throw lunge!)
              const bob = Math.sin(nowSec * 4 + u.col * 2) * 2;
              const lunge = isShootingNow ? Math.sin((shootAnimTimer / 0.42) * Math.PI) * 14 : 0;
              const tilt = isShootingNow ? Math.sin((shootAnimTimer / 0.42) * Math.PI) * 0.28 : 0;
              const crewKey = 'crew_' + u.ammo;
              const spriteSize = floors.length >= 2 ? 40 : 48;
              if ((atlasReady && ATLAS_FRAMES[crewKey]) || (extraCrewImgs[crewKey] && extraCrewImgs[crewKey].complete)) {
                ctx.save();
                ctx.translate(ux + lunge, uy + 15 + bob);
                ctx.rotate(tilt);
                if (team === 'enemy') ctx.scale(-1, 1);
                if (ATLAS_FRAMES[crewKey]) {
                  drawAtlas(ctx, crewKey, -spriteSize / 2, -spriteSize, spriteSize, spriteSize);
                } else {
                  const img = extraCrewImgs[crewKey];
                  const aspect = img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
                  const drawW2 = spriteSize * aspect;
                  ctx.drawImage(img, -drawW2 / 2, -spriteSize, drawW2, spriteSize);
                }

                // Live Rotating Weapon in Hand while Selected / Aiming!
                if (isSelected) {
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

              // Power label neatly centered on the wooden shelf so it never overlaps heroes below (works cleanly for 6 heroes!)
              if (team === 'player' && ammoConfigs && ammoConfigs[u.ammo]) {
                const pwrLabel = u.ammo === 'archer' ? '3x34' : String(u.damage || ammoConfigs[u.ammo].damage);
                ctx.font = '900 8.5px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.strokeStyle = '#09090b';
                ctx.lineWidth = 2.5;
                ctx.strokeText('⚔' + pwrLabel, ux, uy + 20.5);
                ctx.fillStyle = isSelected ? '#fef08a' : '#f8fafc';
                ctx.fillText('⚔' + pwrLabel, ux, uy + 20.5);
              }

              // Chunky white downward arrow over active player shooter (reference style)
              if (isSelected) {
                const arrowY = uy - spriteSize + 8 + Math.sin(nowSec * 6) * 3;
                ctx.fillStyle = '#ffffff';
                ctx.strokeStyle = '#09090b';
                ctx.lineWidth = 2.8;
                ctx.lineJoin = 'round';
                ctx.beginPath();
                ctx.moveTo(ux - 4.5, arrowY - 12);
                ctx.lineTo(ux + 4.5, arrowY - 12);
                ctx.lineTo(ux + 4.5, arrowY - 3);
                ctx.lineTo(ux + 10, arrowY - 3);
                ctx.lineTo(ux, arrowY + 7);
                ctx.lineTo(ux - 10, arrowY - 3);
                ctx.lineTo(ux - 4.5, arrowY - 3);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
              }

              // Mini HP bar for exposed/damaged crew
              if (u.hp < u.maxHp || team === 'enemy') {
                const hpPct = Math.max(0, u.hp / u.maxHp);
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(ux - 18, uy - 33, 36, 6);
                ctx.fillStyle = hpPct > 0.5 ? '#4ade80' : '#ef4444';
                ctx.fillRect(ux - 17, uy - 32, 34 * hpPct, 4);
              }
            }

            // Draw clean mini HP bars ONLY for damaged living blocks that are still visually present
            const anyTeamFloorAlive = blocks.some((o) => o.owner === team && o.material !== 'roof' && o.alive);
            if (!showCutaway && anyTeamFloorAlive) {
              for (const b of blocks) {
                if (!b.alive || b.owner !== team || b.hp >= b.maxHp || b.hiddenByHole) continue;
                if (b.material === 'roof' && !blocks.some((o) => o.owner === team && o.col === b.col && o.material !== 'roof' && o.alive)) continue;
                const dx = -drawW / 2 + b.col * cellW;
                const dy = -drawH + 6 + (2 - b.row) * cellH;
                const hpPct = Math.max(0, b.hp / b.maxHp);
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(dx + 14, dy + 6, cellW - 28, 8);
                ctx.fillStyle = hpPct > 0.5 ? '#4ade80' : hpPct > 0.25 ? '#facc15' : '#ef4444';
                ctx.fillRect(dx + 15, dy + 7, (cellW - 30) * hpPct, 6);
              }
            }
          } else {
            drawChassis(0, 0, team, false);
          }

          if (shieldActive) {
            const dir = team === 'player' ? 1 : -1;
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 9;
            ctx.shadowColor = '#38bdf8';
            ctx.shadowBlur = 18;
            ctx.beginPath();
            ctx.arc(dir * 95, -180, 145, team === 'player' ? -0.9 : Math.PI - 0.9, team === 'player' ? 0.9 : Math.PI + 0.9);
            ctx.stroke();
            ctx.shadowBlur = 0;
          }
          ctx.restore();
        }
        const introOffset = introTimer > 0 ? (introTimer / 1.1) * 180 : 0;
        if (winner === 'enemy' && defeatBurn > 0) {
          // Burnt-out look: the defeated castle darkens to a charred silhouette.
          const pcx = playerX - introOffset + playerRecoilX;
          drawFilteredLayer(
            'brightness(' + (1 - 0.8 * defeatBurn).toFixed(3) + ') saturate(' + (1 - 0.7 * defeatBurn).toFixed(3) + ')',
            pcx - 360, getGroundY(pcx) - 820, 720, 880,
            () => drawCastleSprite(pcx, playerRock + bodyTilt, 'player', playerShieldActive),
          );
        } else {
          drawCastleSprite(playerX - introOffset + playerRecoilX, playerRock + bodyTilt, 'player', playerShieldActive);
        }
        if (winner === 'player' && defeatBurn > 0) {
          // Beaten enemy castle goes dark, like the reference wreck shot.
          const ecx = enemyX + introOffset + enemyRecoilX;
          drawFilteredLayer(
            'brightness(' + (1 - 0.72 * defeatBurn).toFixed(3) + ') saturate(' + (1 - 0.6 * defeatBurn).toFixed(3) + ')',
            ecx - 360, getGroundY(ecx) - 820, 720, 880,
            () => drawCastleSprite(ecx, enemyRock + enemyVel * 0.02, 'enemy', enemyShieldActive),
          );
        } else {
          drawCastleSprite(enemyX + introOffset + enemyRecoilX, enemyRock + enemyVel * 0.02, 'enemy', enemyShieldActive);
        }

        // Victory: RIP tombstone pops up on the wrecked enemy deck.
        if (winner === 'player' && defeatBurn > 0) {
          const size = atlasReady ? getCastleDrawSize('enemy') : { drawW: 330, drawH: 420, hullH: 160 };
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

        // Defeat: cartoon flames climbing the burnt castle walls, thick smoke and embers.
        if (winner === 'enemy' && defeatBurn > 0) {
          const size = atlasReady ? getCastleDrawSize('player') : { drawW: 330, drawH: 420, hullH: 160 };
          const groundY = getGroundY(playerX);
          const wallBottom = groundY - size.hullH * 0.72;
          const wallTop = groundY - size.drawH * 0.9;
          const wallH = Math.max(80, wallBottom - wallTop);
          const halfW = size.drawW * 0.5;
          const grow = Math.min(1, defeatBurn * 1.4);
          const FLAMES = [
            { fx: 0.30, fy: 0.00, w: 62, h: 92, phase: 0.4 },
            { fx: -0.26, fy: 0.04, w: 50, h: 70, phase: 2.2 },
            { fx: 0.40, fy: 0.40, w: 40, h: 76, phase: 4.1 },
            { fx: -0.36, fy: 0.52, w: 34, h: 56, phase: 1.3 },
            { fx: 0.32, fy: 0.80, w: 38, h: 84, phase: 3.0 },
            { fx: 0.04, fy: 0.24, w: 30, h: 46, phase: 5.2 },
          ];

          const drawFlame = (x, y, w, h, phase) => {
            const sway = Math.sin(phase) * w * 0.12 + Math.sin(phase * 2.3) * w * 0.05;
            const layers = [
              { k: 1.0, c0: 'rgba(214, 48, 14, 0.95)', c1: 'rgba(255, 120, 24, 0.95)' },
              { k: 0.72, c0: 'rgba(255, 140, 20, 1)', c1: 'rgba(255, 190, 40, 1)' },
              { k: 0.42, c0: 'rgba(255, 228, 90, 1)', c1: 'rgba(255, 250, 200, 1)' },
            ];
            for (let li = 0; li < layers.length; li++) {
              const L = layers[li];
              const lw = w * L.k;
              const lh = h * L.k;
              const ly = y - (1 - L.k) * h * 0.08;
              const g = ctx.createLinearGradient(x, ly, x + sway, ly - lh);
              g.addColorStop(0, L.c0);
              g.addColorStop(1, L.c1);
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.moveTo(x - lw * 0.5, ly);
              ctx.quadraticCurveTo(x - lw * 0.62, ly - lh * 0.35, x - lw * 0.28 + sway * 0.3, ly - lh * 0.55);
              ctx.quadraticCurveTo(x - lw * 0.34 + sway * 0.6, ly - lh * 0.8, x + sway, ly - lh);
              ctx.quadraticCurveTo(x + lw * 0.06 + sway * 0.5, ly - lh * 0.7, x + lw * 0.22 + sway * 0.3, ly - lh * 0.62);
              ctx.quadraticCurveTo(x + lw * 0.3 + sway * 0.7, ly - lh * 0.86, x + lw * 0.38 + sway * 0.9, ly - lh * 0.78);
              ctx.quadraticCurveTo(x + lw * 0.66, ly - lh * 0.4, x + lw * 0.5, ly);
              ctx.quadraticCurveTo(x, ly + lw * 0.16, x - lw * 0.5, ly);
              ctx.closePath();
              ctx.fill();
            }
          };

          if (!smokePuffSprite) {
            smokePuffSprite = makeRadialSprite([[0, 'rgba(62, 64, 60, 0.95)'], [0.55, 'rgba(78, 82, 76, 0.7)'], [1, 'rgba(78, 82, 76, 0)']], 2);
            fireGlowSprite = makeRadialSprite([[0, 'rgba(255, 140, 40, 0.35)'], [1, 'rgba(255, 80, 20, 0)']], 3);
          }
          ctx.save();
          // Smoke columns first so flames sit on top.
          for (let fi = 0; fi < FLAMES.length; fi++) {
            const f = FLAMES[fi];
            const fx = playerX + f.fx * halfW;
            const fy = wallBottom - f.fy * wallH;
            for (let puff = 0; puff < 5; puff++) {
              const t = (nowSec * 0.26 + fi * 0.17 + puff * 0.2) % 1;
              const px = fx + Math.sin(nowSec * 1.4 + fi * 1.7 + puff) * (4 + t * 18) + t * 14;
              const py = fy - f.h * 0.6 - t * 260;
              const pr = (16 + t * 40) * grow;
              if (pr <= 0) continue;
              ctx.globalAlpha = Math.min(1, (1 - t) * 1.2) * grow;
              ctx.drawImage(smokePuffSprite, px - pr, py - pr, pr * 2, pr * 2);
            }
          }
          ctx.globalAlpha = 1;

          // Warm glow on the walls behind the fire.
          ctx.globalCompositeOperation = 'lighter';
          for (let fi = 0; fi < FLAMES.length; fi++) {
            const f = FLAMES[fi];
            const fx = playerX + f.fx * halfW;
            const fy = wallBottom - f.fy * wallH - f.h * 0.3;
            const gr = f.w * 1.3;
            ctx.globalAlpha = grow;
            ctx.drawImage(fireGlowSprite, fx - gr, fy - gr, gr * 2, gr * 2);
          }
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';

          for (let fi = 0; fi < FLAMES.length; fi++) {
            const f = FLAMES[fi];
            const flick = 0.85 + (Math.sin(nowSec * (9 + fi * 1.9) + f.phase) + 1) * 0.1;
            const fx = playerX + f.fx * halfW + Math.sin(nowSec * 3 + f.phase) * 2;
            const fy = wallBottom - f.fy * wallH;
            const fw = f.w * grow * (0.95 + flick * 0.08);
            const fh = f.h * grow * flick;
            const ph = nowSec * (8 + fi * 1.3) + f.phase;
            // Side tongues first, then the main flame, for a ragged cartoon fire.
            drawFlame(fx - fw * 0.34, fy + 2, fw * 0.55, fh * (0.55 + Math.sin(ph * 1.3) * 0.08), ph + 1.7);
            drawFlame(fx + fw * 0.36, fy + 2, fw * 0.5, fh * (0.62 + Math.cos(ph * 1.1) * 0.08), ph + 3.1);
            drawFlame(fx, fy, fw, fh, ph);
          }
          ctx.restore();
        }

        // 5. Tapered Aiming Cone + Trajectory Dots (hidden when hovering cancel X button)
        if (isAiming && !aimCancelActive && turn === 'player' && !isResolvingShot && ammoConfigs) {
          const cfg = ammoConfigs[selectedAmmo];
          const origin = getShooterPos('player', selectedAmmo);
          const speed = getShotSpeed('player', aimPower, cfg);
          const vx = Math.cos(aimAngleRad) * speed;
          const vy = -Math.sin(aimAngleRad) * speed;

          // Tapered translucent cone
          const coneLen = 190 * aimPower;
          const endX = origin.x + Math.cos(aimAngleRad) * coneLen;
          const endY = origin.y - Math.sin(aimAngleRad) * coneLen;
          const perpX = Math.sin(aimAngleRad);
          const perpY = Math.cos(aimAngleRad);
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(origin.x + perpX * 8, origin.y + perpY * 8);
          ctx.lineTo(endX + perpX * 22, endY + perpY * 22);
          ctx.lineTo(endX - perpX * 22, endY - perpY * 22);
          ctx.lineTo(origin.x - perpX * 8, origin.y - perpY * 8);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore();

          for (let i = 1; i <= 14; i++) {
            const t = i * 0.065;
            const px = origin.x + vx * t;
            const py = origin.y + vy * t + 0.5 * GRAVITY * t * t;
            if (py > getGroundY(px)) break;
            const r = Math.max(4, 9 - i * 0.35);
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
        }

        // 6. Smoke Trails / Flash / Rings
        for (let i = trails.length - 1; i >= 0; i--) {
          const tr = trails[i];
          tr.life -= dt;
          if (tr.life <= 0) { trails.splice(i, 1); continue; }
          ctx.save();
          if (tr.isFlame) {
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
            const fg = ctx.createRadialGradient(tr.x, tr.y, 0, tr.x, tr.y, rad);
            fg.addColorStop(0, '#ffffff');
            fg.addColorStop(0.35, tr.color || '#fde047');
            fg.addColorStop(1, 'rgba(249, 115, 22, 0)');
            ctx.fillStyle = fg;
            ctx.beginPath();
            ctx.arc(tr.x, tr.y, rad, 0, Math.PI * 2);
            ctx.fill();
          } else if (tr.isRing) {
            // NEW: expanding shockwave ring
            const prog = 1 - tr.life / tr.maxLife;
            const eased = 1 - Math.pow(1 - prog, 3);
            const rad = tr.r + (tr.maxR - tr.r) * eased;
            ctx.globalAlpha = Math.max(0, (1 - prog) * 0.8);
            ctx.strokeStyle = tr.color || '#fed7aa';
            ctx.lineWidth = 1 + 5 * (1 - prog);
            ctx.beginPath();
            ctx.arc(tr.x, tr.y, rad, 0, Math.PI * 2);
            ctx.stroke();
          } else if (tr.isSmoke) {
            tr.x += tr.vx * dt;
            tr.y += tr.vy * dt;
            const prog = 1 - tr.life / tr.maxLife;
            const rad = tr.r + (tr.maxR - tr.r) * prog;
            ctx.globalAlpha = Math.max(0, (1 - prog) * 0.48);
            const sg = ctx.createRadialGradient(tr.x, tr.y, 1, tr.x, tr.y, rad);
            sg.addColorStop(0, 'rgba(30, 41, 59, 0.85)');
            sg.addColorStop(0.55, 'rgba(51, 65, 85, 0.45)');
            sg.addColorStop(1, 'rgba(51, 65, 85, 0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(tr.x, tr.y, rad, 0, Math.PI * 2);
            ctx.fill();
          } else if (tr.isDust) {
            tr.x += tr.vx * dt;
            tr.y += tr.vy * dt;
            tr.vx *= Math.pow(0.35, dt);
            tr.vy *= Math.pow(0.35, dt);
            const prog = 1 - tr.life / tr.maxLife;
            const rad = tr.r + (tr.maxR - tr.r) * prog;
            ctx.globalAlpha = 0.65 * (1 - prog);
            ctx.fillStyle = tr.color || '#e2e8f0';
            ctx.beginPath(); ctx.arc(tr.x, tr.y, rad, 0, Math.PI * 2); ctx.fill();
          } else {
            if (tr.vx) tr.x += tr.vx * dt;
            if (tr.vy) tr.y += tr.vy * dt;
            ctx.globalAlpha = Math.min(1, tr.life * 1.6);
            ctx.fillStyle = tr.color;
            ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r * (tr.life * 2), 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }

        // 7. Styled Projectiles (Lit Bomb, Feathered Arrow, Iron Ball, Arcane Orb)
        for (const p of projectiles) {
          ctx.save();
          ctx.translate(p.x, p.y);

          // NEW: soft additive glow so every shot reads clearly in flight
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = p.cfg.trailColor || '#fde68a';
          ctx.globalAlpha = 0.22;
          ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 0.3;
          ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';

          const shootImg = madmaxShootImgs[p.cfg.id];
          if (shootImg && shootImg.complete && shootImg.naturalWidth > 0) {
            ctx.save();
            ctx.rotate(Math.atan2(p.vy, p.vx));
            const sw = 34;
            const sh = sw * (shootImg.naturalHeight / shootImg.naturalWidth);
            ctx.drawImage(shootImg, -sw / 2, -sh / 2, sw, sh);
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
            ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 12;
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
            ctx.shadowColor = '#f97316'; ctx.shadowBlur = 16;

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
            ctx.shadowColor = '#d946ef'; ctx.shadowBlur = 14;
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
          ctx.fill();
          if (d.img) {
            ctx.save();
            ctx.clip();
            ctx.drawImage(d.img, d.sx, d.sy, d.sw, d.sh, -hs, -hs, d.size, d.size);
            ctx.restore();
          }
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.restore();
        }

        // 8b. Directional Velocity-Stretched Sparks
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.life -= simDt;
          if (s.life <= 0) { sparks.splice(i, 1); continue; }
          s.vy += GRAVITY * 0.65 * simDt;
          s.x += s.vx * simDt;
          s.y += s.vy * simDt;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(1, s.life / s.maxLife * 1.5);
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 2.6;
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
          s.life -= simDt;
          if (s.life <= 0) {
            releasePooledCanvas(s.canvas);
            textureShards.splice(i, 1);
            continue;
          }
          s.vy += GRAVITY * 0.92 * simDt;
          s.x += s.vx * simDt;
          s.y += s.vy * simDt;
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
          ctx.drawImage(s.canvas, -s.w / 2, -s.h / 2);
          ctx.restore();
        }

        // 9. Multi-stage impact flash, fire, broken shockwave arcs and dispersing smoke.
        for (let i = explosions.length - 1; i >= 0; i--) {
          const ex = explosions[i];
          const rotation = ex.rotation || 0;
          ex.age = (ex.age || 0) + dt;
          ex.life = Math.max(0, 1 - ex.age / 0.9);
          if (ex.life <= 0) { explosions.splice(i, 1); continue; }
          const prog = ex.age / 0.9;
          const r = (0.4 + prog * 0.8) * ex.maxR;

          ctx.save();
          // Stage 5: Soft, irregular smoke that disperses above the impact.
          ctx.globalAlpha = Math.max(0, (1 - prog) * 0.58);
          for (let p = 0; p < 4; p++) {
            const ang = (p * Math.PI * 2) / 4 + rotation + prog * 0.8;
            const drift = Math.sin(nowSec * 2.4 + p * 1.7 + rotation) * (3 + prog * 9);
            const smx = ex.x + Math.cos(ang) * r * 0.3 + drift;
            const smy = ex.y + Math.sin(ang) * r * 0.18 - prog * 30;
            const sr = (8 + prog * 22) * (ex.scale || 1) * (0.8 + (p % 3) * 0.1);
            const sg = ctx.createRadialGradient(smx, smy, 1, smx, smy, sr);
            sg.addColorStop(0, 'rgba(30, 30, 32, 0.7)');
            sg.addColorStop(0.58, 'rgba(51, 65, 85, 0.32)');
            sg.addColorStop(1, 'rgba(51, 65, 85, 0)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.ellipse(smx, smy, sr * 0.85, sr * 1.2, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // Stage 3: Uneven fire burst, kept close to the struck surface.
          if (ex.age < 0.38) {
            const fProg = ex.age / 0.38;
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = (1 - fProg) * 0.78;
            const fb = ctx.createRadialGradient(ex.x, ex.y, r * 0.05, ex.x, ex.y, r * 0.9);
            fb.addColorStop(0, '#ffffff');
            fb.addColorStop(0.3, '#fde047');
            fb.addColorStop(0.68, '#f97316');
            fb.addColorStop(1, 'rgba(185, 28, 28, 0)');
            ctx.fillStyle = fb;
            ctx.beginPath();
            const burstPoints = 12;
            for (let p = 0; p < burstPoints; p++) {
              const a = (p / burstPoints) * Math.PI * 2 + rotation;
              const irregularity = 0.78 + Math.sin(p * 2.3 + rotation) * 0.13 + Math.cos(p * 4.1) * 0.06;
              const bx = ex.x + Math.cos(a) * r * 0.9 * irregularity;
              const by = ex.y + Math.sin(a) * r * 0.72 * irregularity;
              if (p === 0) ctx.moveTo(bx, by);
              else ctx.lineTo(bx, by);
            }
            ctx.closePath();
            ctx.fill();
          }

          // Stage 1: Crisp 80ms white-yellow impact flash (0.5x -> 1.5x)
          if (ex.age < 0.085) {
            const flProg = ex.age / 0.085;
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.72 * (1 - flProg);
            ctx.fillStyle = '#fde68a';
            ctx.beginPath();
            ctx.ellipse(ex.x, ex.y, ex.maxR * (0.48 + flProg * 0.82), ex.maxR * (0.36 + flProg * 0.65), rotation, 0, Math.PI * 2);
            ctx.fill();
          }

          // Stage 2: Broken arcs instead of a clean circular ring.
          if (ex.age < 0.25) {
            const swProg = ex.age / 0.25;
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 0.34 * (1 - swProg);
            ctx.strokeStyle = '#fed7aa';
            ctx.lineWidth = 2.2 * (1 - swProg * 0.5);
            const ringR = ex.maxR * (0.4 + swProg * 1.15);
            for (let arc = 0; arc < 3; arc++) {
              const start = rotation + arc * (Math.PI * 2 / 3) + swProg * 0.25;
              ctx.beginPath();
              ctx.arc(ex.x, ex.y, ringR, start, start + 0.42 + arc * 0.06);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        // Ambient Floating Arena Motes (Pollen / Snow / Embers / Crystal Sparkles)
        const baseAmbientTheme = (currentArena && currentArena.theme ? currentArena.theme : 'jungle').replace('madmax_', '');
        const moteColor =
          baseAmbientTheme === 'lava' ? '#fb923c' :
          baseAmbientTheme === 'crystal' ? '#e879f9' :
          baseAmbientTheme === 'snow' ? '#ffffff' : '#fef08a';
        for (const m of ambientMotes) {
          m.x += m.vx * dt;
          m.y += (baseAmbientTheme === 'snow' ? Math.abs(m.vy) : m.vy) * dt;
          if (m.y < 60) m.y = GROUND_Y - 30;
          if (m.y > GROUND_Y) m.y = 70;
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

        // 10. Floating Damage Numbers (now with a pop-in scale animation)
        for (let i = floatingTexts.length - 1; i >= 0; i--) {
          const ft = floatingTexts[i];
          ft.life -= dt;
          ft.y -= dt * 55;
          if (ft.life <= 0) { floatingTexts.splice(i, 1); continue; }
          const ml = ft.maxLife || 1.15;
          const age = ml - ft.life;
          const pop = age < 0.18 ? 1 + (1 - age / 0.18) * 0.7 : 1;
          const sc = (ft.scale || 1) * pop;
          ctx.save();
          ctx.globalAlpha = Math.min(1, ft.life * 2);
          ctx.translate(ft.x, ft.y);
          ctx.scale(sc, sc);
          ctx.font = '900 32px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 6;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = '#0f172a';
          ctx.strokeText(ft.text, 0, 0);
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, 0, 0);
          ctx.restore();
        }

        ctx.restore();

        // Screen-space Cancel Aim (X) button at the exact first-touch point
        if (isAiming && aimHadDragged && turn === 'player' && !isResolvingShot && !winner) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
            ctx.font = '900 11px system-ui, -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fecaca';
            ctx.fillText('CANCEL', dragStart.x, dragStart.y - r - 8);
          }
          ctx.restore();
        }
      }

      postToRN({ type: 'ENGINE_READY' });
      requestAnimationFrame(animate);
    })();
  </script>
</body>
</html>`;