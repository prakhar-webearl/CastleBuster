import { GAME_ATLAS_FRAMES, GAME_ATLAS_URI } from './gameAtlas';
import { ARENA_BACKGROUND_URIS } from './arenaBackgrounds';
import { EXTRA_CREW_URIS } from './extraCrewSprites';
import { EXTRA_ROOF_URIS } from './extraRoofSprites';
import { EXTRA_HULL_URIS } from './extraHullSprites';
import { EXTRA_RIG_URIS, RIG_GEOM, RIG_SLOT_KINDS, RIG_TOP_KINDS } from './extraRigSprites';
import { RIG_CAP_GEOM, RIG_CAP_URIS } from './rigCapSprites';
import { MADMAX_HELD_URIS, MADMAX_SHOOT_URIS } from './madmaxWeaponSprites';
import { CASTLE_SHOOT_URIS } from './castleShootSprites';
import { HERO_PERK_KIND } from '../features/units/heroPerks';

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
      };
      const heroSound = (id) => (HERO_SOUND[id] ? id : 'iron_ball');
      const aimSound = (id) => 'aim_' + HERO_SOUND[heroSound(id)][0];
      const shotSound = (id) => 'shot_' + heroSound(id);
      const hitSound = (id) => 'hit_' + HERO_SOUND[heroSound(id)][1];
      const prepareHero = (id) => sfxPrepare([aimSound(id), shotSound(id), hitSound(id)]);
      const SPRITE_HOLDS_WEAPON = { crome_prophet: true, dune_stalker: true, water_keeper: true, magnet_scavenger: true, wardrum_bruiser: true };
      // What the wall is made of: how it sounds when it holds, and when it breaks.
      const WALL_SOUND = { wood: 'wall_wood', roof: 'wall_wood', stone: 'wall_stone', reinforced: 'wall_metal' };
      const CRACK_SOUND = { wood: 'crack_wood', roof: 'crack_wood', stone: 'crack_stone', reinforced: 'crack_metal' };
      const crackSound = (mat) => (CRACK_SOUND[mat] || 'crack_stone') + (Math.random() < 0.5 ? '' : '_2');
      const QUIET_ON_GROUND = ['arrow', 'blade', 'tool', 'harpoon', 'chain', 'bullet'];
      function impactSound(ammoId, castleHit) {
        // Light weapons landing in the dirt just thud.
        if (!castleHit && QUIET_ON_GROUND.includes(HERO_SOUND[heroSound(ammoId)][1])) return 'hit_ground';
        return hitSound(ammoId);
      }

      // Global clock (seconds). Shared so impact / collapse code can timestamp events safely.
      let nowSec = 0;

      // Offscreen composite canvases for clean source-atop jagged destruction
      const playerComp = document.createElement('canvas');
      playerComp.width = 640; playerComp.height = 660;
      const playerCompCtx = playerComp.getContext('2d');
      const playerHoleMask = document.createElement('canvas');
      playerHoleMask.width = 640; playerHoleMask.height = 660;
      const playerHoleCtx = playerHoleMask.getContext('2d');
      const playerDecalLayer = document.createElement('canvas');
      playerDecalLayer.width = 640; playerDecalLayer.height = 660;
      const playerDecalCtx = playerDecalLayer.getContext('2d');

      const enemyComp = document.createElement('canvas');
      enemyComp.width = 640; enemyComp.height = 660;
      const enemyCompCtx = enemyComp.getContext('2d');
      const enemyHoleMask = document.createElement('canvas');
      enemyHoleMask.width = 640; enemyHoleMask.height = 660;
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
      };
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
      const EXTRA_RIG_DATA = ${JSON.stringify({ ...EXTRA_RIG_URIS, ...RIG_CAP_URIS })};
      const RIG_CAP_GEOM = ${JSON.stringify(RIG_CAP_GEOM)};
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
      // Battle scale of the rig art (hull px -> world px). A full 5-column rig is 560 px long;
      // fewer box columns use a shorter hull, so the tank grows as boxes are added.
      const RIG_K = 560 / RIG_GEOM.hullW;
      // Tall rigs (many box rows) shrink as a whole so the full stack fits on screen
      // between the road and the top HUD.
      const RIG_MAX_H = 360;
      const RIG_MAX_W = 600; // comp layers are 640 wide
      // Rig box material -> block tier used for HP (castleConfig tierStats).
      const RIG_MAT_TIER = { wood: 'wood', steel: 'stone', green: 'reinforced' };
      function isRigKey(key) {
        return !!key && key.indexOf('war_rig') === 0;
      }
      // Roof caps (same rule as src/features/castle/rigCaps.ts, on the boxes still standing):
      // a column whose top standing box is on floor 3+ and whose floor-3 box is steel or
      // better wears a cap on that top box. Returns { col: kind } for the capped columns.
      function getRigCapKinds(team) {
        const heights = [0, 0, 0, 0, 0];
        const capped = [false, false, false, false, false];
        for (const b of blocks) {
          if (!b.alive || b.owner !== team || !b.rigMat) continue;
          heights[b.col] = Math.max(heights[b.col], b.row + 1);
          if (b.row === 2 && b.rigMat !== 'wood') capped[b.col] = true;
        }
        const cols = [];
        for (let c = 0; c < 5; c++) if (capped[c] && heights[c] >= 3) cols.push(c);
        const out = {};
        if (!cols.length) return out;
        let tallest = 0;
        for (const c of cols) tallest = Math.max(tallest, heights[c]);
        const tower = cols.filter((c) => heights[c] === tallest).sort((a, b) => Math.abs(a - 2) - Math.abs(b - 2) || a - b)[0];
        for (const c of cols) {
          out[c] = c === tower ? 'tower' : c === 0 ? 'horn_l' : c === 4 ? 'horn_r' : c === tower - 1 ? 'lamp' : c === tower + 1 ? 'exhaust' : 'spike';
        }
        return out;
      }
      function parseRigMats(key) {
        const G = RIG_GEOM;
        // One letter per deck cell (col = i % 5, row = i / 5); '-' = empty cell.
        const code = (String(key).split(':')[1] || 'w').slice(0, G.cols * G.rows);
        return code.split('').map((c) => (c === 's' ? 'steel' : c === 'g' ? 'green' : c === 'w' ? 'wood' : null));
      }
      // Base columns in use: the hull spans them (at least 2 columns long).
      function getRigBaseSpan(mats) {
        const G = RIG_GEOM;
        let minCol = G.cols;
        let maxCol = -1;
        for (let c = 0; c < G.cols; c++) if (mats[c]) { minCol = Math.min(minCol, c); maxCol = Math.max(maxCol, c); }
        if (maxCol < 0) return { minCol: 1, cols: 2 };
        if (maxCol === minCol) maxCol = Math.min(G.cols - 1, minCol + 1);
        return { minCol, cols: maxCol - minCol + 1 };
      }
      // Rig image space (hull px): rows of boxes stand on the deck; 'top' is the room above the hull.
      function getRigTop(mats) {
        const G = RIG_GEOM;
        let rows = 0;
        mats.forEach((m, i) => { if (m) rows = Math.max(rows, Math.floor(i / G.cols) + 1); });
        return rows > 0 ? Math.max(0, Math.ceil((rows - 1) * G.rowStep + G.topH - G.deckY)) : 0;
      }
      function getRigDims(team) {
        const key = team === 'player' ? playerRig : enemyRig;
        const G = RIG_GEOM;
        const mats = parseRigMats(key);
        const count = mats.filter(Boolean).length;
        const span = getRigBaseSpan(mats);
        const minCol = span.minCol;
        const top = getRigTop(mats);
        const k = RIG_K * Math.min(1, RIG_MAX_H / ((top + G.hullH) * RIG_K));
        const cols = Math.min(G.cols, Math.max(2, span.cols));
        const H = G.hulls[String(cols)];
        const rigW = H.hullW * k;
        const rigH = (top + G.hullH) * k;
        // Deck line, measured up from the tracks' bottom (world px).
        const deckUp = (G.hullH - G.deckY) * k;
        return { G, mats, count, minCol, top, k, rigH, deckUp, rigW, cols, hullW: H.hullW, gear: H.gear };
      }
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
        const G = RIG_GEOM;
        const { k, rigW, cols, hullW, gear: gr } = getRigDims(team);
        const gearImg = rigPartImgs['gear_' + cols];
        if (!gr || !gearImg) return false;
        // wheelSpin advances 8/s at full speed while the rig moves ~155 px/s: distance driven.
        const travel = ((team === 'enemy' ? -roll : roll) * (155 / 8)) / k;
        ctx.save();
        if (team === 'enemy') ctx.scale(-1, 1);
        ctx.translate(-rigW / 2, 6 - moveBob - G.hullH * k);
        ctx.scale(k, k);
        ctx.drawImage(gearImg, 0, 0, hullW, G.hullH);

        // Track shoes around the loop (clockwise: top run forward, bottom run back)
        const L = gr.rcx - gr.lcx;
        const C = Math.PI * gr.rr;
        const total = 2 * L + 2 * C;
        const n = Math.round(total / gr.link);
        const step = total / n;
        const off = ((travel % step) + step) % step;
        ctx.fillStyle = '#3e3e42';
        ctx.strokeStyle = '#0e0e10';
        ctx.lineWidth = 1.1;
        for (let i = 0; i < n; i++) {
          const sPos = (i * step + off) % total;
          let x;
          let y;
          let a;
          if (sPos < L) { x = gr.lcx + sPos; y = gr.cy - gr.rr; a = 0; }
          else if (sPos < L + C) { const t = -Math.PI / 2 + (sPos - L) / gr.rr; x = gr.rcx + gr.rr * Math.cos(t); y = gr.cy + gr.rr * Math.sin(t); a = t + Math.PI / 2; }
          else if (sPos < 2 * L + C) { x = gr.rcx - (sPos - L - C); y = gr.cy + gr.rr; a = Math.PI; }
          else { const t = Math.PI / 2 + (sPos - 2 * L - C) / gr.rr; x = gr.lcx + gr.rr * Math.cos(t); y = gr.cy + gr.rr * Math.sin(t); a = t + Math.PI / 2; }
          ctx.save();
          ctx.translate(x, y);
          if (a) ctx.rotate(a);
          roundRectPath(ctx, -gr.shoeW / 2, -gr.shoeH / 2, gr.shoeW, gr.shoeH, 1.4);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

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
        for (const [wx, wy] of gr.wheels) spin(rigPartImgs.wheel, wx, wy, wAng);
        spin(rigPartImgs.sprocket, gr.sprocket[0], gr.sprocket[1], travel / gr.rr);
        spin(rigPartImgs.idler, gr.idler[0], gr.idler[1], travel / gr.rr);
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
      function getRigBrickPattern(g) {
        if (!rigBrickTile) {
          const c = document.createElement('canvas');
          c.width = 44; c.height = 22;
          const p = c.getContext('2d');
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
        return g.createPattern(rigBrickTile, 'repeat');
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
        const { G, top, k, rigH, rigW, minCol } = getRigDims(team);
        let topRow = -1;
        for (const b of blocks) if (b.alive && b.owner === team && b.col === col) topRow = Math.max(topRow, b.row);
        const box = blocks.find((b) => b.alive && b.owner === team && b.col === col && b.row === row);
        if (!box) return null;
        const isTop = row === topRow && !getRigCapKinds(team)[col];
        const h = isTop ? G.topH : G.boxH;
        const key = isTop ? 'top_' + box.rigMat + '_' + RIG_TOP_KINDS[col] : 'box_' + box.rigMat + '_' + RIG_SLOT_KINDS[row][col];
        const x = -rigW / 2 + (G.col0X + (col - minCol) * G.colStep) * k;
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
      // Every hero on a war rig is drawn at one size, whether sitting in a box or on an open frame.
      const RIG_HERO_SCALE = 0.74;
      // Backdrop is stretched this far past each world edge, so a reversed tank never shows a void.
      const BG_EDGE = 360;
      // How far the player may reverse from where the match started (world px).
      // How far behind its starting spot the player may reverse (also needs fuel). Kept short so the
      // camera can still frame both sides while aiming.
      const PLAYER_BACK_LIMIT = 220; // war rig
      const CASTLE_BACK_LIMIT = 130; // castle
      let playerHomeX = 255;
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
      // Open road between the two tanks at match start (world x), where hills are placed.
      const terrainGap = { l: 560, r: 720 };
      function getGroundY(x) {
        // Past the world edges the backdrop is drawn mirrored, so the road mirrors too.
        if (x < 0) x = -x;
        if (x > WORLD_W) x = 2 * WORLD_W - x;
        x = Math.max(0, Math.min(WORLD_W, x));
        const base = getBaseGroundY(x);
        const r = currentArena ? Number(currentArena.terrainRough) || 0 : 0;
        if (r <= 0) return base;
        const seed = Number(currentArena.terrainSeed) || 0;
        const W = WORLD_W;
        const bump = (cx, w, h) => h * Math.exp(-Math.pow((x - cx) / w, 2));
        const ramp = (a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
        const roll = (amp) => amp * r * (0.5 + 0.5 * Math.sin(x * 0.0092 + seed)) * (0.55 + 0.45 * Math.sin(x * 0.0033 + seed * 1.7));
        // Road shape for this match (picked at matchmaking from the difficulty). Every shape
        // only ever rises from the base road, so nothing sinks off the bottom of the screen.
        // Hills and steps are placed in the open road BETWEEN the two tanks (terrainGap, set
        // at match start), so neither tank starts perched on a hump with its track in the air.
        const gl = terrainGap.l;
        const gr = Math.max(terrainGap.l + 80, terrainGap.r);
        const gc = (gl + gr) / 2;
        const gw = gr - gl;
        let lift;
        switch (currentArena.terrainType) {
          case 'flat': // calm, almost level road
            lift = roll(8);
            break;
          case 'rolling': // gentle waves, no mound in the middle
            lift = roll(46);
            break;
          case 'big_hill': // tall mound in the gap: flat shots won't get through
            lift = bump(gc, Math.max(55, gw * 0.42), 165 * r) + roll(14);
            break;
          case 'twin_hills': // bumpy road: a mound in the gap + big rolling humps that tip the tanks
            lift = bump(gc, Math.max(45, gw * 0.35), 90 * r) + roll(70);
            break;
          case 'enemy_high': // the enemy sits up on a raised plateau
            lift = 110 * r * ramp(gl + gw * 0.15, gr + 25) + roll(12);
            break;
          case 'player_high': // you sit up on the raised side
            lift = 110 * r * (1 - ramp(gl - 25, gr - gw * 0.15)) + roll(12);
            break;
          case 'valley': // both tanks up on the rims, a deep dip between them
            lift = 95 * r * (1 - Math.exp(-Math.pow((x - gc) / (gw * 0.45 + 40), 2))) + roll(10);
            break;
          case 'ridge': // a steep ridge right in front of the enemy
            lift = bump(gl + gw * 0.72, Math.max(38, gw * 0.28), 145 * r) + roll(16);
            break;
          default: // classic: mound in the middle + rolling bumps
            lift = bump(gc, Math.min(100, Math.max(55, gw * 0.5)), 84 * r) + roll(42);
        }
        return base - lift;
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
        return isTeamWarRig(team) ? getRigDims(team).rigW / 2 : getCastleDrawSize(team).drawW / 2;
      }
      // Furthest forward the player may go / closest the enemy may come (centre x).
      const isTankBattle = () => isTeamWarRig('player') || isTeamWarRig('enemy');
      function getPlayerMaxX() {
        if (!isTankBattle()) return Infinity;
        return enemyX - getHalfW('enemy') - getHalfW('player') - MIN_TANK_GAP;
      }
      function getEnemyMinX() {
        if (!isTankBattle()) return -Infinity;
        return playerX + getHalfW('player') + getHalfW('enemy') + MIN_TANK_GAP;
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
        roof:       { hp: 48,  color: '#dc2626' },
      };

      let viewScale = 1;
      let viewOffsetX = 0;
      let viewOffsetY = 0;

      function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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

      const ROAD_STRIP_SURF = 46;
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
        const rStrip = roadStripImgs[arena.theme];
        if (rStrip && rStrip.complete && rStrip.naturalWidth > 0) {
          bgCtx.save();
          bgCtx.clip();
          // Bend the road strip over the hills: thin columns, each lifted by the hill height.
          const sw = rStrip.naturalWidth;
          const sh = rStrip.naturalHeight;
          const slice = 4;
          for (let x = 0; x < w; x += slice) {
            // Follow the whole road line (base waves + hills), not just the hills: otherwise
            // where the base road rises above GROUND_Y the painted surface stayed low and
            // tanks resting on the real ground line floated over it.
            const lift = GROUND_Y - getGroundY(x + slice / 2);
            // The strip's painted road surface starts ~46 world px below its top edge (measured
            // on all four strips), so offset it by that: the surface then lies exactly on the
            // ground line the tanks stand on, with no gap under the tracks.
            const H0 = h - (GROUND_Y - ROAD_STRIP_SURF);
            const dy = GROUND_Y - ROAD_STRIP_SURF - lift;
            const sx = (x / w) * sw;
            const ssw = (slice / w) * sw;
            // Same scale as a flat road (so the drawn road surface sits on the hill), then
            // the strip's dirt bottom stretched to fill what the lift uncovered.
            bgCtx.drawImage(rStrip, sx, 0, ssw, sh, x, dy, slice + 0.5, H0);
            if (lift > 0.5) bgCtx.drawImage(rStrip, sx, sh * 0.7, ssw, sh * 0.3, x, dy + H0 - 2, slice + 0.5, lift + 4);
          }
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

      function stampCraterIntoLayers(targetOwner, compX, compY, r, dirX, dirY, shardCount, cutThrough) {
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
        // Chunks of the castle / box only fly off where a hole is really carved, and only
        // from inside that hole. Before, full-size chunks flew off a much smaller (or no)
        // hole, so it looked broken for a moment and then "repaired" itself.
        if (cutThrough && holeCtx && compY < cutLimitY) {
          const hsS = typeof cutThrough === 'number' ? cutThrough : 1;
          const shardPts = pts.map((q) => ({ x: compX + (q.x - compX) * hsS, y: compY + (q.y - compY) * hsS }));
          spawnTextureShards(comp, shardPts, compX, compY, cx, gy, dirX, dirY, Math.min(shardCount, 5));
        }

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

        // The hole itself opens in three quick steps (see updateCarves).
        if (cutThrough && holeCtx && compY < cutLimitY) {
          // A number shrinks the hole (war rig boxes get a smaller torn hole than castle walls).
          const hs = typeof cutThrough === 'number' ? cutThrough : 1;
          [0.5, 0.8, 1].forEach((g, i) => {
            carves.push({
              team: targetOwner, at: carveClock + i * 0.07, block: null, keep: i === 2,
              pts: pts.map((q) => ({ x: compX + (q.x - compX) * hs * g, y: compY + (q.y - compY) * hs * g })),
            });
          });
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
      const dirty = { player: null, enemy: null };
      function markDirty(team, x0, y0, x1, y1) {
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
        carves = [];
        carveTick = 0;
        lastCarveAt = -9;
        holePolys.player = [];
        holePolys.enemy = [];
        holeVersion++;
      }

      // Height range (px above the hull) of one castle row: each floor is its own row, and the
      // roof belongs to the row on top. Walls, hits and the art all use this same split.
      function getCastleRowSpan(team, row) {
        const { floorH, upperH } = getCastleDrawSize(team);
        const n = getCastleFloors(team).length;
        if (row < n && row < 2) return [row * floorH, (row + 1) * floorH];
        return [Math.min(row, n) * floorH, upperH];
      }

      // Area of one wall / box in its team's comp canvas.
      function getBlockCompRect(b) {
        const W = playerComp.width, H = playerComp.height;
        if (isTeamWarRig(b.owner)) {
          const { G, top, k, rigH, rigW, minCol } = getRigDims(b.owner);
          const w = G.boxW * k;
          let x0 = (W - rigW) / 2 + (G.col0X + (b.col - minCol) * G.colStep) * k;
          if (b.owner === 'enemy') x0 = W - x0 - w;
          const y1 = H - rigH + (top + G.deckY - b.row * G.rowStep) * k;
          const covered = blocks.some((o) => o !== b && (o.alive || o.carving) && o.owner === b.owner && o.col === b.col && o.row > b.row);
          const extra = covered ? 0 : getRigCapKinds(b.owner)[b.col] ? RIG_CAP_GEOM.up * k : Math.max(0, G.topH - G.boxH) * k;
          return { x0, x1: x0 + w, y0: y1 - G.boxH * k - extra, y1, push: 1.5 };
        }
        const { drawW, hullH, cellW } = getCastleDrawSize(b.owner);
        const [lo, hi] = getCastleRowSpan(b.owner, b.row);
        const ox = (W - drawW) / 2;
        const base = H - hullH + 3;
        const isTop = !blocks.some((o) => o !== b && o.owner === b.owner && o.col === b.col && o.row > b.row);
        return {
          x0: ox + b.col * cellW - (b.col === 0 ? 14 : 0),
          x1: ox + (b.col + 1) * cellW + (b.col === 2 ? 14 : 0),
          y0: base - hi - (isTop ? 16 : 0),
          y1: base - lo + (b.row === 0 ? 10 : 0),
          push: 6,
        };
      }

      // Brick courses of one castle wall. Where the neighbour still stands the edge is left torn
      // (some bricks stay, some are ripped out of it); next to a broken wall it overlaps, so no
      // strip is left standing between two openings.
      function castleWallChunks(b, R) {
        const pick = (a) => a[Math.floor(Math.random() * a.length)];
        const col = blocks.filter((o) => o.owner === b.owner && o.col === b.col).sort((p, q) => p.row - q.row);
        const at = col.indexOf(b);
        const open = (o) => !o || !o.alive;
        const side = (dc) => (b.col + dc < 0 || b.col + dc > 2 ? true : open(blocks.find((o) => o.owner === b.owner && o.col === b.col + dc && o.row === b.row)));
        const openL = side(-1), openR = side(1), openUp = open(col[at + 1]), openDn = open(col[at - 1]);
        const ny = Math.max(3, Math.round((R.y1 - R.y0) / 11.5));
        const ch = (R.y1 - R.y0) / ny;
        const out = [];
        for (let j = 0; j < ny; j++) {
          const l = R.x0 - (openL ? 12 : pick([-11, -7, -3, 1, 5, 8]));
          const e = R.x1 + (openR ? 12 : pick([-11, -7, -3, 1, 5, 8]));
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

      // Queue a wall's break-up: bricks (castle) or panels (rig box), nearest to the hit first.
      function dismantleBlock(b, hitX, hitY, delay) {
        const R = getBlockCompRect(b);
        const cx = b.owner === 'player' ? playerX : enemyX;
        const gy = getRestPose(cx, b.owner).y;
        const hx = playerComp.width / 2 + (hitX - cx);
        const hy = playerComp.height - 6 + (hitY - gy);
        const nx = 4;
        const ny = Math.max(2, Math.min(5, Math.round((R.y1 - R.y0) / 24)));
        const sw = (R.x1 - R.x0) / nx;
        const sh = (R.y1 - R.y0) / ny;
        const v = [];
        for (let j = 0; j <= ny; j++) {
          for (let i = 0; i <= nx; i++) {
            // Outer points bite a little into the neighbours, so the edge is torn and two broken
            // walls side by side leave no strip standing between them.
            const out = () => R.push * (0.35 + Math.random());
            const x = R.x0 + i * sw + (i === 0 ? -out() : i === nx ? out() : (Math.random() - 0.5) * sw * 0.5);
            const y = R.y0 + j * sh + (j === 0 ? -out() : j === ny ? out() : (Math.random() - 0.5) * sh * 0.5);
            v.push({ x, y });
          }
        }
        const isRig = isTeamWarRig(b.owner);
        const quads = isRig ? [] : castleWallChunks(b, R);
        for (let j = 0; isRig && j < ny; j++) {
          for (let i = 0; i < nx; i++) {
            const a = j * (nx + 1) + i;
            quads.push([v[a], v[a + 1], v[a + nx + 2], v[a + nx + 1]]);
          }
        }
        const list = quads.map((pts) => {
          const mx = (pts[0].x + pts[2].x) / 2, my = (pts[0].y + pts[2].y) / 2;
          return { pts, d: Math.hypot(mx - hx, my - hy) + Math.random() * 18, ux: mx - hx, uy: my - hy };
        });
        list.sort((p, q) => p.d - q.d);
        b.carving = true;
        list.forEach((c, i) => {
          carves.push({ team: b.owner, at: carveClock + delay + 0.04 + 0.6 * (i / (list.length - 1)), pts: c.pts, block: b, keep: true, chunk: list.length < 18 || i % 2 === 0 ? { ux: c.ux, uy: c.uy } : null });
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

      // Finished broken walls are opened completely: everything inside them goes, including the
      // joints to other broken walls. Only a few torn bricks stay along a wall still standing.
      function clearBrokenWalls(team, g) {
        const own = blocks.filter((b) => b.owner === team);
        const gone = (o) => !o || (!o.alive && !o.carving);
        // one area per finished wall replaces all its single bricks
        holePolys[team] = holePolys[team].filter((h) => !h.core && !(h.block && !h.block.alive && !h.block.carving));
        for (const b of own) {
          if (b.alive || b.carving) continue;
          const R = getBlockCompRect(b);
          const col = own.filter((o) => o.col === b.col).sort((p, q) => p.row - q.row);
          const at = col.indexOf(b);
          const side = (c) => c < 0 || c > 2 || gone(own.find((o) => o.col === c && o.row === b.row));
          const x0 = R.x0 + (side(b.col - 1) ? -12 : 12);
          const x1 = R.x1 + (side(b.col + 1) ? 12 : -12);
          const y0 = R.y0 + (gone(col[at + 1]) ? -12 : 12);
          const y1 = R.y1 + (gone(col[at - 1]) ? 12 : -12);
          g.fillRect(x0, y0, x1 - x0, y1 - y0);
          const pts = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }];
          markHoleGrid(team, pts);
          holePolys[team].push({ block: b, core: true, pts: pts.map((q) => ({ x: q.x - playerComp.width / 2, y: q.y - playerComp.height + 6 })) });
        }
      }

      function updateCarves(dt) {
        carveClock += dt;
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
            if (c.keep) holePolys[team].push({ block: c.block, pts: c.pts.map((q) => ({ x: q.x - playerComp.width / 2, y: q.y - playerComp.height + 6 })) });
          }
          g.restore();
          for (const b of new Set(due.map((c) => c.block).filter(Boolean))) {
            if (carves.some((c) => c.block === b)) continue;
            if (isRig) {
              // The box is gone for good, so its cut-out is no longer needed (the box below may
              // now show its own top here).
              const R = getBlockCompRect(b);
              g.clearRect(R.x0, R.y0, R.x1 - R.x0, R.y1 - R.y0);
              holePolys[team] = holePolys[team].filter((h) => h.block !== b);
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
      function getHeroPeekClip(u, team, hx, hy) {
        if (u.peekV === holeVersion && u.peekRow === u.row) return u.peekClip;
        u.peekV = holeVersion;
        u.peekRow = u.row;
        u.peekClip = null;
        for (const h of holePolys[team]) {
          let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
          for (const q of h.pts) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
          if (x1 < hx - 34 || x0 > hx + 34 || y1 < hy - 52 || y0 > hy + 22) continue;
          if (!u.peekClip) u.peekClip = new Path2D();
          h.pts.forEach((q, i) => (i ? u.peekClip.lineTo(q.x, q.y) : u.peekClip.moveTo(q.x, q.y)));
          u.peekClip.closePath();
        }
        return u.peekClip;
      }

      function pruneFloatingIslands(targetOwner, doIslands) {
        if (doIslands && (!atlasReady || !floodCtx)) return;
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
        const cellQ = CELL_SIZE * 0.25;
        for (const b of blocks) {
          if (!b.alive || b.owner !== targetOwner) continue;
          const fx = (comp.width / 2 + (b.x - ox)) * 0.25;
          const fy = (comp.height - 6 + (b.y - gy)) * 0.25;
          let holes = 0;
          for (let gyi = -1; gyi <= 1; gyi++) {
            for (let gxi = -1; gxi <= 1; gxi++) {
              if (holeAt(fx + gxi * cellQ * 0.32, fy + gyi * cellQ * 0.32)) holes++;
            }
          }
          // Most of the room's front is blown away.
          b.hiddenByHole = holes >= 7;
        }
        if (targetOwner === 'enemy') {
          for (const u of crewUnits) {
            if (!u.alive || u.owner !== 'enemy') continue;
            const fx = (comp.width / 2 + (u.x - ox)) * 0.25;
            const fy = (comp.height - 6 + (u.y - 10 - gy)) * 0.25;
            // Head, chest and both sides of the hero must be open, not just a chip near it.
            let open = 0;
            for (const [dx, dy] of [[0, 0], [-3, 0], [3, 0], [0, -5], [0, 4]]) if (holeAt(fx + dx, fy + dy)) open++;
            u.exposedByHole = open >= 4;
          }
        }
      }

      function destroyBlockVisual(b, dirX, dirY, hitX, hitY, delay = 0) {
        if (!b) return;
        dismantleBlock(b, hitX === undefined ? b.x : hitX, hitY === undefined ? b.y : hitY, delay);
        if (isTeamWarRig(b.owner)) {
          // Planks / plates and sparks on top of the box's own falling chunks.
          const matCol = b.rigMat === 'steel' ? '#6b7280' : b.rigMat === 'green' ? '#5f7a52' : '#9a5b2c';
          spawnDebris(b.x, b.y, matCol, 6, dirX, -0.9);
          spawnDebris(b.x, b.y, '#2b1d12', 5, -dirX * 0.4, -1);
          if (b.rigMat !== 'wood') {
            for (let i = 0; i < 14; i++) {
              const a = Math.random() * Math.PI * 2;
              const sp = 220 + Math.random() * 360;
              sparks.push({ x: b.x, y: b.y, vx: Math.cos(a) * sp + dirX * 120, vy: Math.sin(a) * sp - 160, life: 0.45, maxLife: 0.45, color: i % 2 ? '#fde68a' : '#fb923c' });
            }
          }
          for (let i = 0; i < 3; i++) {
            trails.push({
              x: b.x + (Math.random() - 0.5) * 40, y: b.y + (Math.random() - 0.5) * 30,
              vx: (Math.random() - 0.5) * 60 + dirX * 30, vy: -20 - Math.random() * 40,
              r: 16, maxR: 52, life: 1.0, maxLife: 1.0, isDust: true, color: '#78716c',
            });
          }
          screenShake = Math.max(screenShake, 7);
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
      // Match intro: both tanks drive in from off screen (INTRO_DRIVE), then hold side by
      // side under the VS screen (INTRO_VS) before the first turn starts.
      const INTRO_DRIVE = 2.4;
      const INTRO_VS = 2.0;
      const INTRO_DIST = 560;
      let introTimer = 1.0;
      let introVsSent = false;
      // How far each tank still is from its spot: eases out so they brake as they arrive.
      function getIntroOffset() {
        if (introTimer <= INTRO_VS) return 0;
        const p = Math.min(1, (introTimer - INTRO_VS) / INTRO_DRIVE);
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
      function getOverviewFrame() {
        const gp = getGroundY(playerX), ge = getGroundY(enemyX);
        const top = Math.min(gp - getCastleDrawSize('player').drawH, ge - getCastleDrawSize('enemy').drawH) - 8;
        // On water only the hulls' waterline and some water in front of it must show, so the castles
        // can come closer than tanks, whose tracks stand on the road.
        const bottom = isWater() ? getSurfaceY(0) + OVERVIEW_WATER : Math.max(gp, ge) + 30;
        const left = playerX - getHalfW('player') - 34, right = enemyX + getHalfW('enemy') + 34;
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
      let portal = null; // { x, y, r, used }
      let shootAnimTimer = 0;
      let lastShooterAmmo = null;
      let enemyShootAnimTimer = 0;
      let lastEnemyShooterAmmo = null;
      // Throw timing (s): whole swing, and when in it the hand lets go of the shot.
      // Short: the shot must leave right after you let go, or a moving target (the +1 ring)
      // has already slid away from where you aimed.
      const THROW_T = 0.42;
      const THROW_RELEASE = 0.1;
      let pendingShot = null;
      let isResolvingShot = false;
      let resolveTimer = 0;
      let postImpactTimer = 0;
      let resolveHold = 0.9;
      let winner = null;
      let winnerRevealTimer = 0;
      // Result camera: one eased, time-based glide from where the battle ended to the
      // result framing (frame stalls can't make it jump).
      let resultTween = null;
      const RESULT_CAM_T = 1.35;
      // War rig victory, two camera moves: a close-up of the winning rig while the whole screen is
      // free, then (as the result panels slide in) a short glide into the corner they leave open.
      const RIG_WIN_SHOW_T = 2.1;
      const RIG_WIN_CLOSE_T = 1.1;
      const RIG_WIN_CORNER_T = 0.7;
      // Screen shares of that corner: the rig's tracks stand just above the MVP panel.
      const RIG_WIN_CORNER = { x: 0.225, w: 0.43, top: 0.06, ground: 0.54 };
      function getRigWinFrame(corner) {
        const { rigW, rigH } = getRigDims('player');
        const vw = window.innerWidth, vh = window.innerHeight;
        const box = corner
          ? { x: vw * RIG_WIN_CORNER.x, w: vw * RIG_WIN_CORNER.w, h: vh * (RIG_WIN_CORNER.ground - RIG_WIN_CORNER.top), ground: vh * RIG_WIN_CORNER.ground }
          : { x: vw * 0.5, w: vw * 0.82, h: vh * 0.72, ground: vh * 0.88 };
        const zoom = Math.max(0.4, Math.min(2.2, Math.min(box.w / (rigW + 16), box.h / (rigH + 16)) / viewScale));
        const gy = getRestPose(playerX, 'player').y + 6;
        return {
          zoom,
          x: playerX - ((box.x - viewOffsetX) / viewScale - WORLD_W * 0.5) / zoom,
          y: gy - ((box.ground - viewOffsetY) / viewScale - CAMERA_FOCUS_Y) / zoom,
        };
      }
      // Zoom that fits the player's whole castle / rig in the open top-left window of the result screen.
      function getResultFitZoom() {
        const ds = getCastleDrawSize('player');
        const objW = getHalfW('player') * 2 + 70;
        const objH = ds.drawH + 70;
        const winW = window.innerWidth * 0.44, winH = window.innerHeight * 0.58;
        return Math.max(0.45, Math.min(1.35, Math.min(winW / objW, winH / objH) / viewScale));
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
        // Deck fires: one at the foot of each bottom room, biggest where the wall is gone.
        const base = blocks.filter((b) => b.owner === 'player' && b.row === 0).sort((a, b) => (a.alive ? 1 : 0) - (b.alive ? 1 : 0)).slice(0, 3);
        base.forEach((b, i) => {
          const R = getBlockCompRect(b);
          const w = Math.min([58, 46, 38][i], (R.x1 - R.x0) * 0.75);
          out.push({ x: (R.x0 + R.x1) / 2 - W / 2, y: deck - H + 6, w, h: w * 1.45, phase: i * 1.9 + 0.4 });
        });
        // Wall-top fires: the widest level stretches of the outline.
        floodCtx.globalCompositeOperation = 'source-over';
        floodCtx.clearRect(0, 0, FLOOD_W, FLOOD_H);
        floodCtx.drawImage(playerComp, 0, 0, FLOOD_W, FLOOD_H);
        const data = floodCtx.getImageData(0, 0, FLOOD_W, FLOOD_H).data;
        const tops = [];
        for (let x = 0; x < FLOOD_W; x++) {
          let y = 0;
          while (y < FLOOD_H && data[(y * FLOOD_W + x) * 4 + 3] < 128) y++;
          tops.push(y);
        }
        const runs = [];
        for (let x = 0; x < FLOOD_W; ) {
          let e = x;
          while (e + 1 < FLOOD_W && Math.abs(tops[e + 1] - tops[x]) <= 1) e++;
          if (e - x >= 5 && tops[x] * 4 < deck - 30) runs.push({ x: ((x + e + 1) / 2) * 4, y: tops[x] * 4, w: (e - x + 1) * 4 });
          x = e + 1;
        }
        runs.sort((a, b) => b.w - a.w);
        const used = [];
        for (const t of runs) {
          if (used.length >= 2) break;
          if (used.some((o) => Math.abs(o.x - t.x) < 60)) continue;
          used.push(t);
          const w = Math.min(34, t.w * 0.9);
          out.push({ x: t.x - W / 2, y: t.y - H + 6 + 5, w, h: w * 1.6, phase: used.length * 2.3 });
        }
        return out;
      }
      let fxLayer = null;
      let fxLayerCtx = null;
      // Pre-rendered soft sprites for the defeat fire (smoke puff, warm glow), built
      // once so the fire doesn't create ~36 radial gradients every frame.
      const FX_SPRITE_R = 64;
      let burstSmokeSprite = null;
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
      //   blinded  - Chrome Prophet's Mirror Flash: that team's next shot wobbles off target
      //   cloaked  - Dune Stalker's Sandstorm Cloak: the next shot AT that team may miss
      //   boosted  - War-Drum Bruiser's Thunder Beat: that team's next shot hits harder
      let heroFx = { player: { blinded: 0, cloaked: 0, boosted: 0 }, enemy: { blinded: 0, cloaked: 0, boosted: 0 } };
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
        postToRN({ type: 'MOVE_SOUND', moving: on, intensity: level / 4, water: isWater() });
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
          const { rigH, deckUp } = getRigDims(team);
          const drawW = 345;
          const hullH = deckUp;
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

      // How tall a hero is drawn. In a castle they fill their floor: 46 when another floor's ledge
      // is right above, taller when the castle has one floor and the whole room is theirs.
      function heroDrawSize(team) {
        if (isTeamWarRig(team)) return Math.round(RIG_GEOM.boxH * getRigDims(team).k * RIG_HERO_SCALE) * (1 + 0.25 * overviewK);
        return getCastleFloors(team).length >= 2 ? 46 * (1 + 0.2 * overviewK) : 62;
      }

      function cellToWorld(originX, col, row, team = 'player') {
        const { y: gy, slope } = getRestPose(originX, team);
        let lx;
        let ly;
        if (isTeamWarRig(team)) {
          // Centre of deck box (col, row); the enemy rig is mirrored.
          const { G, top, k, rigH, rigW, minCol } = getRigDims(team);
          const xc = (G.col0X + (col - minCol) * G.colStep + G.boxW / 2) * k - rigW / 2;
          lx = team === 'enemy' ? -xc : xc;
          ly = 6 - rigH + (top + G.deckY - row * G.rowStep - G.boxH / 2) * k;
        } else {
          const { drawW, hullH, cellW } = getCastleDrawSize(team);
          const [lo, hi] = getCastleRowSpan(team, row);
          lx = -drawW / 2 + (col + 0.5) * cellW;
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
        const { G, top, k, rigH, rigW, minCol } = getRigDims(team);
        const xc = (G.col0X + (col - minCol) * G.colStep + G.boxW / 2) * k - rigW / 2;
        const floorY = 6 - rigH + (top + G.deckY - row * G.rowStep) * k;
        const inBox = blocks.some((b) => b.alive && b.owner === team && b.col === col && b.row === row);
        const feet = floorY - (inBox ? G.boxH * k * 0.2 : G.boxH * k * RIG_FRAME_BASE);
        return { lx: team === 'enemy' ? -xc : xc, ly: feet - 15, inBox };
      }

      function crewCellToWorld(originX, col, row, team = 'player') {
        const { y: gy, slope } = getRestPose(originX, team);
        let lx;
        let ly;
        if (isTeamWarRig(team)) {
          ({ lx, ly } = getRigSeatLocal(team, col, row));
        } else {
          const { hullH, floorH } = getCastleDrawSize(team);
          lx = CREW_ROOM_XS[col] !== undefined ? CREW_ROOM_XS[col] : 0;
          ly = -hullH - row * floorH - floorH * 0.12;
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
        const adv = Math.max(0, (playerX - PLAYER_CX) / (MAX_PLAYER_X - PLAYER_CX));
        return 1 + adv * 0.18;
      }

      function disposeMatch() {
        setRigSound(false);
        laterSfx = [];
        lastPrep = '';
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
        resetCarves();
        // Nothing of the last match's castle / tank may stay in the pictures (repaints are partial).
        playerCompCtx.clearRect(0, 0, playerComp.width, playerComp.height);
        enemyCompCtx.clearRect(0, 0, enemyComp.width, enemyComp.height);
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
        introTimer = INTRO_DRIVE + INTRO_VS;
        introVsSent = false;
        forceOverview = false;
        overviewK = 0;
        camX = WORLD_W * 0.5;
        camY = CAMERA_FOCUS_Y;
        camZoom = 1.0;
        portal = null;
        isResolvingShot = false;
        resolveTimer = 0;
        winner = null;
        winnerRevealTimer = 0;
        resultTween = null;
        defeatBurn = 0;
        blocksDestroyed = 0;
        playerShieldActive = false;
        enemyShieldActive = false;
        heroFx = { player: { blinded: 0, cloaked: 0, boosted: 0 }, enemy: { blinded: 0, cloaked: 0, boosted: 0 } };
        pendingShot = null;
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
        // Long rigs: keep the no-go gap from the first frame (player backs off if needed).
        playerX = Math.min(playerX, Math.max(getHalfW('player') + 4, getPlayerMaxX()));
        playerHomeX = playerX;
        enemyTargetX = enemyX;
        enemyVel = 0;
        enemyWheelSpin = 0;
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
            const { G, mats, count, k } = getRigDims(owner);
            const hpScale = Math.max(1, 6 / Math.max(1, count));
            const mult = owner === 'player' ? playerHpMult : enemyHpMult;
            mats.forEach((m, i) => {
              if (!m) return; // empty deck cell
              const col = i % G.cols;
              const row = Math.floor(i / G.cols);
              const tier = RIG_MAT_TIER[m] || 'wood';
              const p = cellToWorld(originX, col, row, owner);
              const hp = Math.round(BLOCK_STATS[tier].hp * hpScale * mult);
              blocks.push({
                owner, col, row, material: tier, rigMat: m, hasWindow: false,
                x: p.x, y: p.y, w: G.boxW * k, h: G.boxH * k,
                hp, maxHp: hp, alive: true,
              });
            });
            return;
          }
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
                w: 108, h: getCastleRowSpan(owner, row)[1] - getCastleRowSpan(owner, row)[0],
                hp: Math.round(BLOCK_STATS[mat].hp * (owner === 'player' ? playerHpMult : enemyHpMult)),
                maxHp: Math.round(BLOCK_STATS[mat].hp * (owner === 'player' ? playerHpMult : enemyHpMult)),
                alive: true,
              });
            }
          }
        }
        populateCastleBlocks(playerCastle, playerX, 'player');
        populateCastleBlocks(arena.enemyCastle, enemyX, 'enemy');

        // War rig crews ride in deck boxes: keep the player's chosen box, else take a free one.
        function seatRigCrew(list, team) {
          const { mats } = getRigDims(team);
          const cells = [];
          mats.forEach((m, i) => { if (m) cells.push(i); });
          const n = cells.length;
          const G = RIG_GEOM;
          const used = new Set();
          const out = list.map((u) => {
            const idx = u.row * G.cols + u.col;
            if (team === 'player' && u.col < G.cols && mats[idx] && !used.has(idx)) {
              used.add(idx);
              return { ...u };
            }
            return { ...u, _seat: -1 };
          });
          for (const u of out) {
            if (u._seat === undefined) continue;
            let b = cells.find((c) => !used.has(c));
            if (b === undefined) b = cells[out.indexOf(u) % Math.max(1, n)] ?? 0; // more crew than boxes: share
            used.add(b);
            u.col = b % G.cols;
            u.row = Math.floor(b / G.cols);
            delete u._seat;
          }
          return out;
        }
        const pCrew = isTeamWarRig('player') ? seatRigCrew(playerCrew, 'player') : playerCrew;
        for (const u of pCrew) {
          const p = crewCellToWorld(playerX, u.col, u.row, 'player');
          crewUnits.push({ ...u, owner: 'player', x: p.x, y: p.y, maxHp: u.hp, alive: true });
        }
        const enemyMaxRow = Math.max(0, getCastleFloors('enemy').length - 1);
        const eCrew = isTeamWarRig('enemy')
          ? seatRigCrew(arena.enemyCrew, 'enemy')
          : arena.enemyCrew.map((u) => ({ ...u, row: Math.min(u.row, enemyMaxRow) }));
        for (const u of eCrew) {
          const p = crewCellToWorld(enemyX, u.col, u.row, 'enemy');
          crewUnits.push({ ...u, owner: 'enemy', x: p.x, y: p.y, maxHp: u.hp, alive: true });
        }

        syncStateToRN();
      }

      function getShooterPos(owner, ammoId) {
        const u = crewUnits.find((c) => c.alive && c.owner === owner && c.ammo === ammoId)
          || crewUnits.find((c) => c.alive && c.owner === owner);
        // the player's selected hero throws from its hand (where the object was held)
        const hw = handWorld[owner + ':' + ammoId];
        if (hw && nowSec - hw.t < 0.4) return { x: hw.x, y: hw.y };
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
            size: 3.5 + Math.random() * 5,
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
          if (sparks.length > 110) sparks.shift();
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

      // ---------- Water (arena battles) ----------
      // Every castle rides the swell a little. Only the picture moves: walls, hits and the shot's
      // path stay put, and the swell calms down while the player aims.
      const floatCalm = { player: 1, enemy: 1 };
      function getFloat(team) {
        if (!isWater()) return { dy: 0, rot: 0 };
        const k = floatCalm[team];
        const ph = team === 'player' ? 0 : 2.4;
        return { dy: Math.sin(nowSec * 1.5 + ph) * 3 * k, rot: Math.sin(nowSec * 1.1 + ph + 0.8) * 0.009 * k };
      }
      const waterWave = (x) => Math.sin(x * 0.021 + nowSec * 1.15) * 3.6 + Math.sin(x * 0.048 - nowSec * 0.8) * 1.6;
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
        const low = (x) => S + 54 + Math.sin(x * 0.013 + 4.4 - nowSec * 0.55) * 6;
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
        ctx.restore();
      }
      // Foam where the water meets a hull; it piles up behind while the castle sails.
      function drawHullFoam(cx, vel) {
        const S = getSurfaceY(cx);
        ctx.save();
        ctx.fillStyle = waterPaint ? waterPaint.foam : '#ffffff';
        ctx.beginPath();
        for (const side of [-1, 1]) {
          const push = Math.max(0, -side * vel); // the stern side
          for (let i = 0; i < 7; i++) {
            const n = wreckNoise(i + (side > 0 ? 9 : 0), 6);
            const r = (6 + n * 6) * (1 - 0.07 * i) * (1 + 0.14 * Math.sin(nowSec * 3 + i * 1.9 + side)) * (1 + push * 0.5);
            const x = cx + side * (126 + i * (8 + push * 7));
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
        ctx.ellipse(cx, S + 9, 142 + Math.sin(nowSec * 1.7) * 5, 13, 0, 0.18, Math.PI - 0.18);
        ctx.stroke();
        ctx.restore();
      }
      // A shot (big) or a piece of wall (small) goes into the water.
      let lastPlop = 0;
      function spawnSplash(x, power) {
        const y = getSurfaceY(x);
        if (power > 0.5) sfx('splash');
        else if (nowSec - lastPlop > 0.24) {
          lastPlop = nowSec;
          sfx('plop');
        }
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

      function triggerImpact({ x, y, dirX, dirY, damage, targetOwner, castleHit, silent, ammoId }) {
        const dmgScale = Math.max(0.65, Math.min(1.65, damage / 60));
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
        if (castleHit) {
          let bestDist = Infinity;
          for (const b of blocks) {
            if (b.owner !== targetOwner) continue;
            const d = Math.hypot(b.x - x, b.y - y);
            if (d < bestDist) { bestDist = d; hitMat = b.material || 'wood'; }
          }

          const cx = targetOwner === 'player' ? playerX : enemyX;
          const gy = getRestPose(cx, targetOwner).y;
          const { hullH } = getCastleDrawSize(targetOwner);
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
          const hullTopY = comp.height - hullH + 8;
          const cutLimitY = isRig ? comp.height - 42 : hullTopY;
          // War rig: a hit tears a smaller hole in the box; the dark inner wall shows through it.
          let cut = compY < cutLimitY ? 0.55 : false;
          if (cut && !isRig) {
            // Castle: only a wall that still stands gets a hole, sized to the damage it has taken,
            // and never so many that a standing wall looks destroyed. Roofs are only scorched.
            const roofLine = comp.height - hullH + 3 - getCastleFloors(targetOwner).length * getCastleDrawSize(targetOwner).floorH;
            let wall = null;
            let R = null;
            for (const b of blocks) {
              if (b.owner !== targetOwner || !b.alive) continue;
              R = getBlockCompRect(b);
              if (compX >= R.x0 && compX <= R.x1 && compY >= R.y0 && compY <= R.y1) { wall = b; break; }
            }
            if (!wall || compY < roofLine + 6) cut = false;
            else {
              let open = 0, all = 0;
              for (let gy4 = Math.ceil(Math.max(R.y0, roofLine) / 4); gy4 < R.y1 / 4; gy4++) {
                for (let gx4 = Math.ceil(R.x0 / 4); gx4 < R.x1 / 4; gx4++) { all++; open += holeGrid[targetOwner][gy4 * FLOOD_W + gx4] || 0; }
              }
              cut = open / Math.max(1, all) > 0.3 ? false : (10 + 6 * (1 - Math.max(0, wall.hp) / wall.maxHp)) / craterR; // 10-16px
            }
          }
          stampCraterIntoLayers(targetOwner, compX, compY, craterR, dirX, dirY, 16, cut);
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
        trails.push({ x, y, r: 24 * dmgScale, color: '#fb923c', life: 0.16, maxLife: 0.16, isFlash: true });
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
        const sparkCount = Math.round(10 + dmgScale * 5);
        for (let i = 0; i < sparkCount; i++) {
          if (sparks.length > 110) sparks.shift();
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
        spawnCastleDebris(x, y, targetOwner, Math.round(4 + dmgScale * 3), dirX, dirY);
        spawnDebris(x, y, '#78350f', Math.round(4 + dmgScale * 2), -dirX, -dirY);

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
      const HERO_RIG_PX = { crew_frost_golem: 0.545, crew_pyro_drake: 0.477, crew_scrap_raider: 0.507, crew_frost_wastelander: 0.411, crew_crystal_breaker: 0.401, crew_lava_forged: 0.306, crew_wasteland_chief: 0.367, crew_ice_pickaxer: 0.368, crew_arctic_harpooner: 0.352, crew_frost_brawler: 0.47, crew_steam_juggernaut: 0.438, crew_drill_miner: 0.394, crew_crystal_miner: 0.441, crew_sonic_striker: 0.392, crew_iron_bastion: 0.521, crew_plasma_gunner: 0.367, crew_amethyst_mage: 0.452, crew_scrap_cleaver: 0.375, crew_chain_hooker: 0.414, crew_magma_blaster: 0.441, crew_forge_hammer: 0.435, crew_molten_caster: 0.481, crew_crome_prophet: 0.459, crew_dune_stalker: 0.442, crew_water_keeper: 0.391, crew_magnet_scavenger: 0.471, crew_wardrum_bruiser: 0.516 };
      const HERO_WAIST = 0.55;
      // Draws a hero sprite split at the waist: legs stay put, the upper body (head, arms,
      // weapon) rotates by upperAng around the hip. Returns the pivot (hero-local space).
      function drawHeroRigged(crewKey, spriteSize, upperAng) {
        // small on screen when zoomed out: shrink the art cleanly (callers save/restore)
        if (overviewK > 0.05) ctx.imageSmoothingQuality = 'high';
        const isAtlas = !!ATLAS_FRAMES[crewKey];
        const img = isAtlas ? null : extraCrewImgs[crewKey];
        const aspect = img && img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
        const dw = isAtlas ? spriteSize : spriteSize * aspect;
        const x0 = -dw / 2;
        const y0 = -spriteSize;
        const draw = () => {
          if (isAtlas) drawAtlas(ctx, crewKey, x0, y0, dw, spriteSize);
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

      // Selected hero holding the object it will throw, in its throwing hand (hero's local
      // space; the sprite faces right). Idle: held at the hand, swaying with the hero.
      // Aiming: the arm winds back over the shoulder, further the harder you pull.
      function drawHandObject(team, ammoId, spriteSize, charge, aimAng, aiming) {
        const img = madmaxShootImgs[ammoId];
        if (!img || !img.complete || !img.naturalWidth) return;
        const pull = aiming ? charge : 0;
        // grip point: front hand at chest height
        const gx = spriteSize * 0.2;
        const gy = -spriteSize * 0.5;
        // wind-up: back along the throw line and up over the shoulder
        const dx = Math.cos(aimAng);
        const dy = -Math.sin(aimAng);
        // (the upper body already leans back; the hand only cocks a little further)
        const back = pull * spriteSize * 0.12;
        const hx = gx - dx * back;
        const hy = gy - dy * back - pull * spriteSize * 0.08 + (aiming ? 0 : Math.sin(nowSec * 3.2) * 1.2);
        const size = spriteSize * (SHOOT_FIT[ammoId] ? SHOOT_FIT[ammoId].hand : 0.3);
        ctx.save();
        ctx.translate(hx, hy);
        // remember where the hand is in the world (the shot starts here)
        if (worldMatrix && typeof ctx.getTransform === 'function') {
          const m = worldMatrix.inverse().multiply(ctx.getTransform());
          handWorld[team + ':' + ammoId] = { x: m.e, y: m.f, t: nowSec };
        }
        // held object tilts back with the arm
        ctx.rotate(aiming ? -aimAng * 0.4 - pull * 0.5 : Math.sin(nowSec * 2.4) * 0.08);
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

      // ---- Hero powers ----
      function teamTopPos(team) {
        const x = team === 'player' ? playerX : enemyX;
        const h = isTeamWarRig(team) ? getRigDims(team).rigH : getCastleDrawSize(team).drawH;
        return { x, y: getGroundY(x) - h - 26 };
      }
      function powerText(team, text, color) {
        const p = teamTopPos(team);
        floatingTexts.push({ x: p.x, y: p.y, text, color, life: 1.6, maxLife: 1.6, scale: 0.9 });
      }
      // ---- Level perks (same numbers as src/features/units/heroPerks.ts) ----
      const HERO_PERK_KIND = ${JSON.stringify(HERO_PERK_KIND)};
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
      function applyShotFx(owner, angleRad, power, cfg) {
        const target = owner === 'player' ? 'enemy' : 'player';
        const fxO = heroFx[owner];
        const fxT = heroFx[target];
        let a = angleRad;
        let pw = power;
        let damage = cfg.damage;
        if (fxO.blinded > 0) {
          const bk = 1 + 0.15 * perkUp(fxO.blinded);
          fxO.blinded = 0;
          a += (Math.random() < 0.5 ? -1 : 1) * (0.12 + Math.random() * 0.14) * bk;
          pw = Math.max(0.2, Math.min(1, pw * (1 - (0.2 - Math.random() * 0.35) * bk)));
          powerText(owner, '😵 BLINDED!', '#e2e8f0');
        }
        if (fxT.cloaked > 0) {
          const missChance = Math.min(0.85, 0.55 + 0.06 * perkUp(fxT.cloaked));
          fxT.cloaked = 0;
          if (Math.random() < missChance) {
            a += (Math.random() < 0.5 ? -1 : 1) * (0.2 + Math.random() * 0.15);
            powerText(target, '🌪️ LOST IN SAND!', '#fde68a');
          }
        }
        if (fxO.boosted > 0) {
          damage = Math.round(damage * (1.3 + 0.05 * perkUp(fxO.boosted)));
          fxO.boosted = 0;
          powerText(owner, '🥁 THUNDER BOOST!', '#fb923c');
        }
        return { a, pw, damage };
      }
      // Powers that go off on firing.
      function onHeroFired(owner, ammoId) {
        if (ammoId === 'dune_stalker') {
          heroFx[owner].cloaked = heroLevel(owner, 'dune_stalker');
          powerText(owner, '🌪️ SANDSTORM CLOAK', '#fde68a');
          const p = teamTopPos(owner);
          for (let i = 0; i < 10; i++) {
            trails.push({ x: p.x + (Math.random() - 0.5) * 160, y: p.y + 40 + Math.random() * 80, r: 26 + Math.random() * 18, color: 'rgba(214,163,92,0.55)', life: 0.9, maxLife: 0.9 });
          }
        }
      }
      // Powers that go off where the shot lands. Returns extra crew kills.
      function onHeroImpact(cfg, hitX, hitY, targetOwner, castleHit, baseDmg) {
        const shooter = targetOwner === 'enemy' ? 'player' : 'enemy';
        let killed = 0;
        if (cfg.id === 'crome_prophet' && castleHit) {
          heroFx[targetOwner].blinded = cfg.lvl || 1;
          powerText(targetOwner, '✨ MIRROR FLASH!', '#f8fafc');
          impactFlash = Math.max(impactFlash, 0.45);
        } else if (cfg.id === 'water_keeper') {
          // heal own crew
          let healed = 0;
          for (const u of crewUnits) {
            if (!u.alive || u.owner !== shooter) continue;
            const add = Math.min(u.maxHp - u.hp, Math.round(u.maxHp * (0.22 + 0.04 * perkUp(cfg.lvl))));
            if (add <= 0) continue;
            u.hp += add;
            healed += add;
            floatingTexts.push({ x: u.x, y: u.y - 58, text: '+' + add, color: '#4ade80', life: 1.1, maxLife: 1.1, scale: 0.72 });
            trails.push({ x: u.x, y: u.y - 20, r: 6, maxR: 34, color: 'rgba(56,189,248,0.85)', life: 0.5, maxLife: 0.5, isRing: true });
          }
          powerText(shooter, healed > 0 ? '💧 HEALING SPRAY' : '💧 CREW AT FULL HP', '#7dd3fc');
          for (let i = 0; i < 12; i++) spawnDebris(hitX, hitY, '#38bdf8', 1, (Math.random() - 0.5) * 2, -1);
        } else if (cfg.id === 'wardrum_bruiser') {
          // shockwave rattles every enemy hero, and the drummer's crew fires harder next turn
          screenShake = Math.max(screenShake, 14);
          trails.push({ x: hitX, y: hitY, r: 20, maxR: 260, color: 'rgba(251,146,60,0.9)', life: 0.55, maxLife: 0.55, isRing: true });
          const quake = Math.max(4, Math.round(baseDmg * (0.12 + 0.03 * perkUp(cfg.lvl))));
          for (const u of crewUnits) {
            if (!u.alive || u.owner !== targetOwner) continue;
            u.hp -= quake;
            u.hurtAt = nowSec;
            floatingTexts.push({ x: u.x, y: u.y - 58, text: '-' + quake, color: '#fb923c', life: 0.95, maxLife: 0.95, scale: 0.68 });
            if (u.hp <= 0) {
              u.hp = 0;
              u.alive = false;
              u.diedAt = nowSec;
              killed++;
              spawnDebris(u.x, u.y, '#f97316', 12, 0, -1);
            }
          }
          heroFx[shooter].boosted = cfg.lvl || 1;
          powerText(shooter, '🥁 THUNDER BEAT!', '#fb923c');
        } else if (cfg.id === 'magnet_scavenger' && castleHit) {
          powerText(targetOwner, '🧲 ARMOUR RIPPED!', '#93c5fd');
          for (let i = 0; i < 6; i++) {
            sparks.push({ x: hitX, y: hitY, vx: (Math.random() - 0.5) * 420, vy: -Math.random() * 380, life: 0.4, maxLife: 0.4, color: '#93c5fd' });
          }
        }
        return killed;
      }
      // Badges over a team while a power is waiting to go off.
      function drawHeroFxBadges() {
        for (const team of ['player', 'enemy']) {
          const f = heroFx[team];
          const tags = [];
          if (f.blinded) tags.push(['😵 BLINDED', '#e2e8f0']);
          if (f.cloaked) tags.push(['🌪️ CLOAKED', '#fde68a']);
          if (f.boosted) tags.push(['🥁 BOOST', '#fb923c']);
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
            ctx.font = '900 20px system-ui, -apple-system, sans-serif';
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
          const mk = () => { const c = document.createElement('canvas'); c.width = playerComp.width; c.height = playerComp.height; return c; };
          castleLayers[team] = { front: mk(), cut: mk(), wall: mk() };
        }
        return castleLayers[team];
      }
      // Copy one area of a same-size picture, optionally shifted.
      const blit = (g, src, x, y, w, h, dx = 0, dy = 0) => g.drawImage(src, x, y, w, h, x + dx, y + dy, w, h);
      let tornLayer = null;
      function getTornLayer() {
        if (!tornLayer) {
          tornLayer = document.createElement('canvas');
          tornLayer.width = playerComp.width;
          tornLayer.height = playerComp.height;
        }
        return tornLayer;
      }
      // Broken edge of the front wall around its holes: a pale cut face, then a dark outline.
      function paintTornEdge(g, holeMask, rx0, ry0, rx1, ry1) {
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
          ['#e8c496', 0.35, [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, -3], [3, -3], [-3, 3]]],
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
      function paintRubble(g, team, ox, cellW, hullY) {
        for (const b of blocks) {
          if (b.owner !== team || b.row !== 0 || b.alive || b.carving) continue;
          const lo = ox + b.col * cellW + (b.col === 0 ? 44 : 2);
          const hi = ox + (b.col + 1) * cellW - (b.col === 2 ? 44 : 2);
          const mid = (lo + hi) / 2 + (wreckNoise(b.col, 1) - 0.5) * 24;
          const face = b.material === 'wood' ? ['#96521a', '#763e14'] : b.material === 'reinforced' ? ['#4a5a70', '#39465a'] : ['#8b8f98', '#6c7079'];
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

      // Distance used for wall damage. Castle rows are drawn at their real floor heights; damage
      // keeps the even row spacing it was balanced on.
      function blockHitDist(b, hitX, hitY) {
        if (isTeamWarRig(b.owner)) return Math.hypot(b.x - hitX, b.y - hitY);
        const { hullH, upperH, cellH } = getCastleDrawSize(b.owner);
        const n = getCastleFloors(b.owner).length;
        const h = getGroundY(b.owner === 'player' ? playerX : enemyX) - hullH + 9 - hitY;
        let v = h <= 0 ? h / cellH : 3 + (h - upperH) / cellH;
        if (h > 0 && h <= upperH) {
          for (const row of [0, 1, 2]) {
            if (row >= n && row < 2) continue;
            const [lo, hi] = getCastleRowSpan(b.owner, row);
            if (h < lo || h > hi) continue;
            const from = Math.min(row, n);
            v = from + ((h - lo) / (hi - lo)) * (row + 1 - from);
            break;
          }
        }
        return Math.hypot(b.x - hitX, (v - (b.row + 0.45)) * cellH);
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
        // (cfg.damage already holds the shooter's level damage, plus any Thunder Boost)
        const baseDmg = cfg.damage || (shooterUnit && shooterUnit.damage) || 0;
        const dmgMult = targetOwner === 'enemy' ? getMoveBonus() : 1.0;
        let totalDmg = 0;
        let destroyedNow = 0;
        let castleHit = false;
        let lastBrokenMat = 'wood';
        let crewKilledNow = 0;
        let crewHurtNow = false;
        let castleFell = false;
        // War rig: the armoured tank base takes no damage; only the deck boxes (and crew) do.
        const hitRigBase = isTeamWarRig(targetOwner) && hitY > getRigDeckWorldY(targetOwner, hitX) + 4;

        // The wall the shot actually touched always takes damage.
        let struck = null;
        let struckD = Infinity;
        for (const b of blocks) {
          if (!b.alive || b.owner !== targetOwner) continue;
          if (Math.abs(hitX - b.x) >= b.w * 0.52 + 12 || Math.abs(hitY - b.y) >= b.h * 0.52 + 12) continue;
          const d = blockHitDist(b, hitX, hitY);
          if (d < struckD) { struckD = d; struck = b; }
        }
        for (const b of blocks) {
          if (hitRigBase) break;
          if (!b.alive || b.owner !== targetOwner) continue;
          const dist = b === struck ? Math.min(struckD, blastPx * 0.8) : blockHitDist(b, hitX, hitY);
          if (dist <= blastPx) {
            castleHit = true;
            // Magnet Pull rips armour: extra damage to steel / green boxes and stone walls
            const soft = b.material === 'wood' || b.material === 'roof';
            const magnet = cfg.id === 'magnet_scavenger' ? (soft ? 1.15 : 1.6 + 0.1 * perkUp(cfg.lvl)) : 1;
            // level perks: some heroes hit wood harder, some steel / stone
            const matPerk = soft ? perkMult(cfg, 'wood') : perkMult(cfg, 'armor');
            const dmg = Math.round(baseDmg * dmgMult * magnet * matPerk * (1 - 0.4 * (dist / blastPx)));
            b.hp -= dmg;
            b.hurtAt = nowSec;
            b.hurtDir = dirX >= 0 ? 1 : -1;
            totalDmg += dmg;
            if (b.hp <= 0) {
              b.alive = false;
              blocksDestroyed++;
              destroyedNow++;
              lastBrokenMat = b.material || 'wood';
              destroyBlockVisual(b, dirX, dirY, hitX, hitY);
              // Walls above lose their support and take collapseDamagePct of maxHp (heroes there are
              // shaken too). They stay where they are drawn, held by the castle's back wall.
              // (War rig boxes are bolted into the rig's frame: only the box that was hit breaks,
              // the ones above stay put and its hero is left standing in the gap.)
              const aboveList = isTeamWarRig(targetOwner) ? [] : blocks
                .filter((ab) => ab.alive && ab.owner === targetOwner && ab.col === b.col && ab.row > b.row)
                .sort((x, y) => x.row - y.row);
              for (const above of aboveList) {
                const fallDmg = Math.round(above.maxHp * collapseDamagePct);
                above.hp -= fallDmg;
                for (const cu of crewUnits) {
                  if (cu.owner === targetOwner && cu.col === above.col && cu.row === above.row) {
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
                  destroyBlockVisual(above, 0, 1, b.x, b.y, 0.22);
                }
              }
            }
          }
        }

        // With every floor gone nothing holds the roof: it comes down as well.
        if (destroyedNow > 0 && !isTeamWarRig(targetOwner) && !blocks.some((b) => b.alive && b.owner === targetOwner && b.material !== 'roof')) {
          castleFell = true;
          for (const b of blocks) {
            if (!b.alive || b.owner !== targetOwner) continue;
            b.hp = 0;
            b.alive = false;
            destroyBlockVisual(b, 0, 1, hitX, hitY, 0.3);
          }
        }
        // How long the camera stays on this hit before the turn passes.
        resolveHold = Math.max(resolveHold, destroyedNow > 0 ? 2.1 : castleHit ? 1.5 : 0.9);

        // The hero nearest the impact is the one actually hit and takes the full blow; heroes
        // beside it only catch light splash (so they fall only if already nearly dead).
        // Same rule for both sides.
        const crewReach = (u) => {
          if (!u.alive || u.owner !== targetOwner) return -1;
          const cw = blocks.find((b) => b.owner === targetOwner && b.col === u.col && b.row === u.row);
          const rigT = isTeamWarRig(targetOwner);
          const sheltered = rigT && cw && cw.alive;
          if (!rigT && cw && cw.alive && !cw.hiddenByHole && !u.exposedByHole && targetOwner === 'enemy') return -1;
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
          if (hitRigBase) break;
          if (!u.alive || u.owner !== targetOwner) continue;
          // Crew is protected only while its covering wall block is still alive and visually covering the hero!
          const coverWall = blocks.find((b) => b.owner === targetOwner && b.col === u.col && b.row === u.row);
          const rigTarget = isTeamWarRig(targetOwner);
          // War rig: a box shields its hero but does not stop all of it — a direct hit on the
          // box sends shrapnel inside (both sides alike). Castle crew keep the old rule.
          const shelteredInBox = rigTarget && coverWall && coverWall.alive;
          if (!rigTarget && coverWall && coverWall.alive && !coverWall.hiddenByHole && !u.exposedByHole && targetOwner === 'enemy') continue;

          const dist = Math.hypot(u.x - hitX, u.y - hitY);
          // Sheltered heroes are only hurt by a hit on their own box, not by the whole blast.
          const shelterR = shelteredInBox ? RIG_GEOM.boxW * getRigDims(targetOwner).k * 0.55 : 0;
          if (dist <= (shelteredInBox ? shelterR : blastPx * 0.95)) {
            castleHit = true;
            const fullDmg = baseDmg * dmgMult * perkMult(cfg, 'crew') * (shelteredInBox ? 0.25 : 0.72);
            const reachNow = shelteredInBox ? shelterR : blastPx * 0.95;
            const splash = Math.max(0.06, 0.2 * (1 - dist / Math.max(1, reachNow)));
            const crewDmg = Math.max(1, Math.round(u === primaryCrew ? fullDmg : fullDmg * splash));
            u.hp -= crewDmg;
            totalDmg += crewDmg;
            crewHurtNow = true;
            u.hurtAt = nowSec;
            u.hurtDir = dirX >= 0 ? 1 : -1;
            // Hero's own red damage number, so a hero hit reads apart from the box/total
            floatingTexts.push({
              x: u.x + (Math.random() - 0.5) * 10,
              y: u.y - 58,
              text: '-' + crewDmg,
              color: '#f87171',
              life: 0.95,
              maxLife: 0.95,
              scale: 0.72,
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
        // War rig: a broken box keeps its steel frame (base plank + side rails), so its hero —
        // or its RIP stone — stays right there on the frame's floor, out in the open.

        crewKilledNow += onHeroImpact(cfg, hitX, hitY, targetOwner, castleHit, baseDmg);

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
        // A wall that holds answers with a knock of its material; floors coming down rumble after.
        if (destroyedNow > 0) sfx(crackSound(lastBrokenMat));
        else if (struck) sfx(WALL_SOUND[struck.material] || 'wall_stone');
        if (destroyedNow > 1 || castleFell) sfxLater('collapse', 0.28);
        if (crewKilledNow > 0) sfxLater('crew_down', 0.12);
        else if (crewHurtNow) sfxLater('crew_hurt', 0.1);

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
        const shotFx = applyShotFx(owner, angleRad, power, { damage: scaledDmg });
        angleRad = shotFx.a;
        power = shotFx.pw;
        // Upgraded heroes also blast a wider area (6% per level, same as the units page).
        const shotLvl = (shooter && shooter.level) || 1;
        const perkK = HERO_PERK_KIND[ammoId];
        const cfg = {
          ...baseCfg,
          lvl: shotLvl,
          damage: shotFx.damage,
          // 6%/level for everyone, +8%/level more for 'blast' heroes
          blastRadius: Math.round(baseCfg.blastRadius * (1 + 0.06 * perkUp(shotLvl)) * (perkK === 'blast' ? 1 + 0.08 * perkUp(shotLvl) : 1) * 100) / 100,
          speedMultiplier: baseCfg.speedMultiplier * (perkK === 'speed' ? 1 + 0.04 * perkUp(shotLvl) : 1),
        };
        const dirX = owner === 'player' ? 1 : -1;
        const speed = getShotSpeed(owner, power, cfg);

        // The hero throws first: wind back, whip forward, and the shot only leaves the
        // hand at the release point of that swing (launchPendingShot).
        if (owner === 'player') {
          shootAnimTimer = THROW_T;
          lastShooterAmmo = ammoId;
        } else {
          enemyShootAnimTimer = THROW_T;
          lastEnemyShooterAmmo = ammoId;
        }
        // Freeze the start point now: the hand moves during the throw swing, and launching from
        // wherever it ended up made the shot leave the dotted aim line.
        const fireOrigin = getShooterPos(owner, ammoId);
        pendingShot = { owner, ammoId, cfg, angleRad, power, dirX, speed, origin: fireOrigin, at: THROW_RELEASE };
        onHeroFired(owner, ammoId);
        isResolvingShot = true;
        resolveTimer = 0;
        syncStateToRN();
      }

      // Release: the projectile leaves the thrower's hand (+ launch blast, recoil, sound).
      function launchPendingShot() {
        const { owner, ammoId, cfg, angleRad, power, dirX, speed } = pendingShot;
        const origin = pendingShot.origin || getShooterPos(owner, ammoId);
        pendingShot = null;
        // Archer: 3 arrows, a 4th at Lvl.3 and a 5th at Lvl.5
        const count = ammoId === 'archer' ? 3 + ((cfg.lvl || 1) >= 3 ? 1 : 0) + ((cfg.lvl || 1) >= 5 ? 1 : 0) : 1;
        for (let i = 0; i < count; i++) {
          const spread = count > 1 ? (i - (count - 1) / 2) * 0.08 : 0;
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

        sfx(shotSound(ammoId));
        sfxPrepare(isWater() ? [hitSound(ammoId), 'splash', 'collapse'] : [hitSound(ammoId), 'collapse']);
        postToRN({ type: 'SHOT_FIRED', owner, ammo: ammoId });
        syncStateToRN();
      }

      function fireAIShot() {
        if (turn !== 'enemy' || isResolvingShot || winner || !currentArena) return;
        const bucket = currentArena.difficultyBucket || 'equal';
        // Stronger / Boss bots do small tactical repositioning (now animated, then fire)
        if (bucket === 'stronger' || bucket === 'boss') {
          const step = (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 18);
          enemyTargetX = Math.max(ENEMY_CX - 110, getEnemyMinX(), Math.min(isTeamWarRig('enemy') ? Math.min(ENEMY_CX + 70, WORLD_W - getRigDims('enemy').rigW / 2 - 4) : ENEMY_CX + 70, enemyX + step));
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

        // Pick ammo from ALIVE enemy crew: each hero fires its own weapon, exactly like the
        // player's copy of that hero (heroes without a limited count — all Mad Max heroes — are unlimited).
        const aliveEnemyAmmos = Array.from(
          new Set(
            crewUnits
              .filter((u) => u.alive && u.owner === 'enemy')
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
            winnerRevealTimer = isTeamWarRig('player') ? RIG_WIN_SHOW_T : 1.5;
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
          // enemy roster for the HUD (dead heroes get crossed out)
          enemyCrew: crewUnits.filter((u) => u.owner === 'enemy').map((u) => ({ ammo: u.ammo, alive: !!u.alive })),
          moveFuelPct: Math.round(moveFuel * 100),
          zoomedOut: forceOverview,
          winner: winnerRevealTimer > 0 ? null : winner,
        });
      }

      // --- Touch / Pointer Aiming & Crew Selection ---
      let dragDist = 0;
      // The one finger/mouse that owns the aim (a second finger can't hijack or misfire it).
      let aimPointerId = null;
      let fingerDown = false;
      const canAimNow = () => turn === 'player' && !isResolvingShot && !winner && introTimer <= 0;
      function beginAimGesture(x, y) {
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
      canvas.addEventListener('pointerdown', (e) => {
        if (fingerDown && aimPointerId !== null && e.pointerId !== aimPointerId) return;
        fingerDown = true;
        aimPointerId = e.pointerId;
        // Keep getting move/up even if the drag leaves the canvas (else the shot never fires).
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        if (!canAimNow()) return;
        const wPos = screenToWorld(e.clientX, e.clientY);

        // Pick the closest living hero within a forgiving hitbox; nearest-center wins where hitboxes overlap.
        let bestHero = null;
        let bestDist = Infinity;
        for (const u of crewUnits) {
          if (!u.alive || u.owner !== 'player') continue;
          if (Math.abs(wPos.x - u.x) < 30 && wPos.y >= u.y - 46 && wPos.y <= u.y + 20) {
            const d = Math.hypot(wPos.x - u.x, wPos.y - (u.y - 8));
            if (d < bestDist) {
              bestDist = d;
              bestHero = u;
            }
          }
        }
        if (bestHero && hasPlayerAmmo(bestHero.ammo)) {
          selectedAmmo = bestHero.ammo;
          prepareHero(selectedAmmo);
          sfx('select');
          postToRN({ type: 'CREW_SELECTED', ammo: bestHero.ammo });
        }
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
          const useDx = Math.abs(dx) > 5 ? Math.abs(dx) : 40;
          const useDy = Math.abs(dy) + 30; // continuous: no sudden angle jump when crossing the start line
          aimAngleRad = Math.max(0.16, Math.min(1.15, Math.atan2(useDy, useDx + 25)));
          aimPower = Math.max(0.35, Math.min(1.0, dragDist / 150));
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
          if (msg.type === 'INIT_MATCH') initMatch(msg.arena, msg.playerCastle, msg.playerCrew, msg.ammoConfigs, msg.speedMultiplier, msg.arenaBgUri, msg.blockStats, msg.collapseDamagePct, msg.playerRig, msg.enemyRig, msg.playerRigHpMult);
          else if (msg.type === 'SELECT_AMMO') {
            if (hasPlayerAmmo(msg.ammo)) {
              selectedAmmo = msg.ammo;
              prepareHero(selectedAmmo);
            }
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
            if (winner) return;
            forceOverview = !forceOverview;
            syncStateToRN();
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
      function animate(now) {
        requestAnimationFrame(animate);
        const dt = Math.min(0.033, (now - lastTime) / 1000);
        nowSec = now / 1000;
        if (laterSfx.length) runLaterSfx();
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
        updateIslands();
        updateCarves(dt);

        if (introTimer > 0) {
          introTimer = Math.max(0, introTimer - simDt);
          if (!introVsSent && introTimer <= INTRO_VS && blocks.length > 0) {
            introVsSent = true;
            screenShake = Math.max(screenShake, 5);
            postToRN({ type: 'INTRO_VS' });
          }
          if (introTimer === 0 && blocks.length > 0 && !winner) {
            sfx('round_start');
            prepareHero(selectedAmmo);
          }
        }
        if (shootAnimTimer > 0) shootAnimTimer = Math.max(0, shootAnimTimer - simDt);
        // +1 ring sweeps up to the top and down to the road and back (~5.5 s a round trip)
        if (portal && !portal.used && portal.baseY !== undefined) {
          // Slows down while you aim and while a shot is flying, so a well-timed shot connects.
          const slow = isAiming || pendingShot || projectiles.length > 0;
          portal.phase += simDt * 1.15 * (slow ? 0.4 : 1);
          portal.y = portal.baseY + Math.sin(portal.phase) * portal.amp;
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
        if (turn === 'player' && !isResolvingShot && !winner && introTimer <= 0) {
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
            turn = 'enemy';
            sfx('back');
            syncStateToRN();
            setTimeout(fireAIShot, 700);
          }
        }

        const canMove = turn === 'player' && !isResolvingShot && !winner && introTimer <= 0 && moveFuel > 0.01;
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
          // Reverse: up to PLAYER_BACK_LIMIT behind the starting spot (a long rig may roll a
          // little past the left edge; the camera/backdrop allow for it). Forward: the gap rule.
          // Reverse a set distance behind the starting spot (and only while fuel lasts);
          // the backdrop is mirrored past the left edge, so there is road behind.
          const minX = playerHomeX - (isTankBattle() ? PLAYER_BACK_LIMIT : CASTLE_BACK_LIMIT);
          playerX = Math.max(minX, Math.min(Math.max(MAX_PLAYER_X, playerHomeX), getPlayerMaxX(), playerX + smoothVelocity * 155 * castleSpeedMult * dt));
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

        {
          const steady = turn === 'player' && (isAiming || pendingShot) ? 0 : 1;
          floatCalm.player += (steady - floatCalm.player) * Math.min(1, dt * 7);
        }
        playerRock *= Math.pow(0.04, dt);
        enemyRock *= Math.pow(0.04, dt);
        // Shake fades out quickly and steadily (about 0.6 s from the biggest hit),
        // instead of a long exponential buzz.
        screenShake = Math.max(0, screenShake - dt * (10 + screenShake * 1.6));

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
          if (p.trailTimer > 0.016 && !p.splashed) {
            p.trailTimer = 0;
            trails.push({ x: p.x, y: p.y, r: p.cfg.id === 'goblin_bomber' ? 12 : 9, color: p.cfg.trailColor, life: 0.5 });
            if (p.cfg.id === 'goblin_bomber') {
              trails.push({ x: p.x - p.vx * 0.015, y: p.y - p.vy * 0.015, r: 10, color: '#334155', life: 0.55 });
            }
            // light ember sparks falling off the shot
            if (sparks.length < 110 && Math.random() < 0.35) {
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

          if (!p.splashed && isWater() && p.y >= getSurfaceY(p.x)) {
            p.splashed = true;
            spawnSplash(p.x, 1);
          }
          let hit = false;
          const groundAtP = getGroundY(p.x);
          if (p.y >= groundAtP - 8) hit = true;
          else if (p.targetOwner === 'player' && playerShieldActive && p.x < playerX + 215 && p.x > playerX + 110 && p.y > 260) {
            hit = true;
          } else if (p.targetOwner === 'enemy' && enemyShieldActive && p.x > enemyX - 215 && p.x < enemyX - 110 && p.y > 260) {
            hit = true;
          } else {
            const rigDeckY = isTeamWarRig(p.targetOwner) ? getRigDeckWorldY(p.targetOwner, p.x) : Infinity;
            for (const b of blocks) {
              if (!b.alive || b.owner !== p.targetOwner) continue;
              if (p.y > rigDeckY) continue;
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
          if (projectiles.length === 0 && !pendingShot) {
            postImpactTimer += dt;
          }
          if (projectiles.length === 0 && !pendingShot && explosions.length === 0 && carves.length === 0 && carveClock - lastCarveAt > 0.7 && postImpactTimer >= resolveHold && resolveTimer > 1.0) {
            resolveHold = 0.9;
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
                  winnerRevealTimer = winner === 'player' && isTeamWarRig('player') ? RIG_WIN_SHOW_T : 1.5;
                  syncStateToRN();
                  return;
                }
                round++;
                turnTimer = 28;
                lastSentSec = 28;
                moveFuel = 1.0;
                lastFuelSent = 100;
                // Spawn green +1 portal ring on even rounds
                if (round % 2 === 0) {
                  // Sweeps the whole height: from up under the top HUD down to just above the road.
                  const R = 44;
                  const yTop = 150 + R;
                  const yLow = getSurfaceY(WORLD_W * 0.5) - R * 1.15 - 8;
                  const baseY = (yTop + yLow) / 2;
                  portal = { x: WORLD_W * 0.5, y: baseY, baseY, amp: Math.max(20, (yLow - yTop) / 2), phase: Math.random() * 6.28, r: R, used: false, born: nowSec };
                } else portal = null;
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

        // Camera Flow:
        // 1. Intro (introTimer > 0): Wide 1.0x showing both boats rolling in (no blackout!)
        // 2. Player turn (idle/choosing): Focus on player's boat for hero selection.
        // 3. Player aiming (dragging): Zoom out so BOTH boats are visible to aim!
        // 4. Firing: Follow projectile toward target!
        let targetCamX = WORLD_W * 0.5;
        let targetCamZoom = 0.92;
        let rigFocusCam = false;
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
            targetCamZoom = winner === 'player' ? getResultFitZoom() : 1.25;
            if (Math.random() < dt * (winner === 'player' && isTeamWarRig('player') ? 24 : 9)) {
              if (winner === 'enemy') {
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
              } else {
                // Celebration sparks on victorious castle
                const cols = ['#facc15', '#4ade80', '#38bdf8', '#f472b6', '#ffffff'];
                // (a rig is wide and low: pop them all along the top of its boxes)
                const rigWin = isTeamWarRig('player') ? getRigDims('player') : null;
                trails.push({
                  x: playerX + (Math.random() - 0.5) * (rigWin ? rigWin.rigW * 0.8 : 130),
                  y: rigWin ? getRestPose(playerX, 'player').y - rigWin.rigH * (0.85 + Math.random() * 0.2) : getGroundY(playerX) - 120 - Math.random() * 60,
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
          } else if (pendingShot) {
            // The hero is throwing: keep the camera exactly where the aim left it (no jump
            // back to the hero), then follow the shot once it leaves the hand.
            targetCamX = camX;
            targetCamZoom = camZoom - camPunch;
          } else if (projectiles.length > 0) {
            targetCamX = projectiles[0].x;
            targetCamZoom = 1.1;
          } else if (isResolvingShot) {
            // Stay on the castle / tank that was hit until it has finished coming apart.
            const hitTeam = turn === 'player' ? 'enemy' : 'player';
            targetCamX = turn === 'player' ? enemyX - 60 : playerX + 60;
            const seenBottom = (window.innerHeight - viewOffsetY) / viewScale;
            const groundFit = (seenBottom - CAMERA_FOCUS_Y - 8) / (getGroundY(hitTeam === 'enemy' ? enemyX : playerX) - CAMERA_FOCUS_Y);
            targetCamZoom = Math.max(1.0, Math.min(1.25, groundFit));
          } else if (turn === 'player' && moveDir !== 0) {
            // look slightly ahead of the direction of travel
            targetCamX = WORLD_W * 0.5 + smoothVelocity * 40;
            targetCamZoom = 0.92;
          } else if (turn === 'player' && (!isAiming || !aimHadDragged)) {
            targetCamX = playerX + 60;
            targetCamZoom = playerRig === 'castle' ? 2.0 : 1.32;
            if (isTeamWarRig('player')) {
              // Frame just your own tank: zoom until the whole rig (all boxes, tracks and a
              // little road) fills the view below the top HUD. Aiming zooms back out.
              const { rigH, rigW } = getRigDims('player');
              const visH = window.innerHeight / viewScale;
              // Close-up like a castle turn: the tank fills the screen (HUD overlaps its edges).
              const zH = (visH * 0.98) / (rigH + 24);
              const zW = WORLD_W / (rigW + 40);
              targetCamZoom = Math.max(1.3, Math.min(2.6, zH, zW));
              targetCamX = playerX;
              rigFocusCam = true;
            }
          }
        }
        targetCamZoom += camPunch;
        const resultMode = !!winner && !forceOverview && introTimer <= 0;
        if (resultMode) {
          if (!resultTween) resultTween = { t: 0, k: 0, x0: camX, y0: camY, z0: camZoom };
          resultTween.t += Math.min(dt, 1 / 30);
          const u = Math.min(1, resultTween.t / RESULT_CAM_T);
          resultTween.k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
          camZoom = resultTween.z0 + (targetCamZoom - resultTween.z0) * resultTween.k;
        } else {
          resultTween = null;
          camZoom += (targetCamZoom - camZoom) * Math.min(1, dt * 5.5);
        }
        const halfVisW = (WORLD_W * 0.5) / camZoom;
        // On victory the right half is covered by the result panel, so let the camera
        // run past the world edge and frame the enemy wreck in the left half.
        // The zoom-out view may use the painted backdrop past both world edges.
        const wide = (BG_EDGE - 20) * Math.max(overviewK, introK);
        const camMaxX = WORLD_W - halfVisW + (winner === 'player' ? halfVisW : wide);
        // The own-tank close-up may look a little past the world's left edge (the backdrop is
        // drawn 120px wider) so a tank parked at the edge can still be centred.
        // A rig reversed past the left edge stays in view (backdrop is drawn BG_EDGE px wider).
        const rearOver = Math.min(BG_EDGE - 20, Math.max(0, 12 - (playerX - getHalfW('player'))));
        const camMinX = halfVisW - Math.max(rigFocusCam ? 110 : 0, rearOver, wide);
        const clampedTargetX = Math.max(camMinX, Math.min(camMaxX, targetCamX));
        camX += (clampedTargetX - camX) * Math.min(1, dt * 6.0);
        camX = Math.max(rigFocusCam || rearOver > 0 || wide > 1 ? camMinX : Math.min(camX, halfVisW), Math.min(camMaxX, camX));
        if (resultTween) camX = resultTween.x0 + (clampedTargetX - resultTween.x0) * resultTween.k;
        // War rigs are low: when zoomed in, slide the view down just enough that the ground
        // (and the tracks on it) stay above the bottom edge of the screen.
        let targetCamY = CAMERA_FOCUS_Y;
        if (isRigKey(playerRig) || isRigKey(enemyRig)) {
          const visBottom = (window.innerHeight - viewOffsetY) / viewScale;
          let groundMax = 0;
          for (let i = 0; i <= 4; i++) groundMax = Math.max(groundMax, getGroundY(camX - halfVisW + (halfVisW * i) / 2));
          const needY = groundMax + 18 - (visBottom - 8 - CAMERA_FOCUS_Y) / camZoom;
          targetCamY = Math.max(CAMERA_FOCUS_Y, needY);
          if (rigFocusCam) {
            // Own-tank close-up: the road under the tank sits near the bottom edge, so the
            // full stack of boxes rises into view.
            const gy = getRestPose(playerX, 'player').y;
            targetCamY = gy + 14 - (visBottom - 4 - CAMERA_FOCUS_Y) / camZoom;
          }
        }
        if (overview || introFrame) targetCamY = (overview || introFrame).y;
        camY += (targetCamY - camY) * Math.min(1, dt * 6.0);
        if (resultTween) camY = resultTween.y0 + (targetCamY - resultTween.y0) * resultTween.k;

        // Result screen: only the top-left of the screen stays open (the result panel covers
        // the right side, the MVP panel the bottom-left). Fit the WHOLE castle / rig, from its
        // tower tips to its tracks, inside that window so it is never cut off.
        // Only on victory: the MVP panel covers the bottom-left there. On defeat the left
        // side is fully open, so the normal close-up (as before) is kept.
        if (winner === 'player' && isTeamWarRig('player') && resultTween) {
          const corner = winnerRevealTimer <= 0;
          if (corner && !resultTween.corner) {
            resultTween.corner = true;
            resultTween.t = 0;
            resultTween.x0 = resultTween.px;
            resultTween.y0 = resultTween.py;
            resultTween.z0 = resultTween.pz;
          }
          const u = Math.min(1, resultTween.t / (corner ? RIG_WIN_CORNER_T : RIG_WIN_CLOSE_T));
          const k = u * u * (3 - 2 * u);
          const f = getRigWinFrame(corner);
          camZoom = resultTween.z0 + (f.zoom - resultTween.z0) * k;
          camX = resultTween.x0 + (f.x - resultTween.x0) * k;
          camY = resultTween.y0 + (f.y - resultTween.y0) * k;
          // Never past the drawn backdrop on the left.
          camX = Math.max(camX, -BG_EDGE + 10 - ((0 - viewOffsetX) / viewScale - WORLD_W * 0.5) / camZoom);
          resultTween.px = camX;
          resultTween.py = camY;
          resultTween.pz = camZoom;
        } else if (winner === 'player' && !forceOverview && introTimer <= 0) {
          const team = 'player';
          const vw = window.innerWidth, vh = window.innerHeight;
          const ds = getCastleDrawSize(team);
          const gy = getRestPose(playerX, team).y;
          const midY = gy + 12 - ds.drawH / 2;
          const wantX = playerX - ((vw * 0.23 - viewOffsetX) / viewScale - WORLD_W * 0.5) / camZoom;
          const wantY = midY - ((vh * 0.30 - viewOffsetY) / viewScale - CAMERA_FOCUS_Y) / camZoom;
          // Don't look past the drawn backdrop on the left.
          const minX = -BG_EDGE + 10 - ((0 - viewOffsetX) / viewScale - WORLD_W * 0.5) / camZoom;
          // Same eased glide as the zoom, straight to this framing.
          if (resultTween) {
            camX = resultTween.x0 + (Math.max(minX, wantX) - resultTween.x0) * resultTween.k;
            camY = resultTween.y0 + (wantY - resultTween.y0) * resultTween.k;
          }
        }

        // --- Render Frame ---
        ctx.fillStyle = currentArena ? currentArena.groundColor : '#0f172a';
        ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
        ctx.save();
        // Smooth "trauma" shake: strength eases in with the square of the trauma, and the
        // motion is a blend of slower sine waves (no high-frequency jitter), mostly sideways.
        let sx = 0, sy = 0;
        if (screenShake > 0.2) {
          const trauma = Math.min(1, screenShake / 18);
          const amp = 10 * trauma * Math.sqrt(trauma);
          const t = shakeTime;
          sx = (Math.sin(t * 26 + 1.3) * 0.65 + Math.sin(t * 41 + 0.4) * 0.35) * amp;
          sy = (Math.sin(t * 22 + 2.1) * 0.6 + Math.sin(t * 35 + 3.0) * 0.4) * amp * 0.55;
        }
        ctx.translate(viewOffsetX + sx, viewOffsetY + sy);
        ctx.scale(viewScale, viewScale);

        // Apply dynamic camera zoom & pan with a slightly raised view of the battlefield
        ctx.translate(WORLD_W * 0.5, CAMERA_FOCUS_Y);
        ctx.scale(camZoom, camZoom);
        ctx.translate(-camX, -camY);
        worldMatrix = typeof ctx.getTransform === 'function' ? ctx.getTransform() : null;

        // 1. Background (extended edges so screen shake never shows gaps)
        const paintBackdrop = () => {
          ctx.drawImage(bgCanvas, 0, 0);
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

        // Green +1 Portal Ring: glowing swirl with a spinning dashed rim and a "+1" badge
        if (portal && !portal.used) {
          const R = portal.r;
          const pop = portal.born !== undefined ? Math.min(1, (nowSec - portal.born) / 0.35) : 1;
          const popK = pop < 1 ? 1 - Math.pow(1 - pop, 3) * (1 - 0.2 * Math.sin(pop * 9)) : 1;
          const pulse = 1 + Math.sin(nowSec * 4) * 0.04;
          ctx.save();
          ctx.translate(portal.x, portal.y);
          ctx.scale(popK, popK);
          // soft outer glow
          const glow = ctx.createRadialGradient(0, 0, R * 0.4, 0, 0, R * 1.9);
          glow.addColorStop(0, 'rgba(74, 222, 128, 0.35)');
          glow.addColorStop(1, 'rgba(74, 222, 128, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath(); ctx.arc(0, 0, R * 1.9, 0, Math.PI * 2); ctx.fill();
          // oval portal (seen a little side-on)
          ctx.save();
          ctx.scale(0.62 * pulse, 1.0 * pulse);
          const core = ctx.createRadialGradient(0, 0, 2, 0, 0, R);
          core.addColorStop(0, 'rgba(220, 255, 230, 0.95)');
          core.addColorStop(0.45, 'rgba(74, 222, 128, 0.55)');
          core.addColorStop(1, 'rgba(21, 128, 61, 0.35)');
          ctx.fillStyle = core;
          ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
          // swirl arms
          ctx.rotate(nowSec * 2.4);
          ctx.strokeStyle = 'rgba(240, 255, 244, 0.75)';
          ctx.lineWidth = 3;
          for (let k = 0; k < 3; k++) {
            ctx.rotate((Math.PI * 2) / 3);
            ctx.beginPath(); ctx.arc(0, 0, R * 0.62, 0, 1.4); ctx.stroke();
          }
          ctx.rotate(-nowSec * 2.4);
          // thick rim
          ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.25)';
          ctx.lineWidth = 24;
          ctx.stroke();
          ctx.strokeStyle = '#16a34a';
          ctx.lineWidth = 9;
          ctx.stroke();
          ctx.strokeStyle = '#86efac';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, R - 1, 0, Math.PI * 2); ctx.stroke();
          // spinning dashed outer ring
          ctx.setLineDash([10, 9]);
          ctx.lineDashOffset = -nowSec * 40;
          ctx.strokeStyle = 'rgba(187, 247, 208, 0.9)';
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(0, 0, R + 9, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          // sparkles drifting around the ring
          for (let k = 0; k < 6; k++) {
            const a = nowSec * 1.5 + k * 1.047;
            const px = Math.cos(a) * R * 0.85;
            const py = Math.sin(a) * R * 1.25;
            const tw = 0.5 + 0.5 * Math.sin(nowSec * 6 + k * 2);
            ctx.fillStyle = 'rgba(220, 252, 231, ' + (0.4 + 0.6 * tw).toFixed(2) + ')';
            ctx.beginPath(); ctx.arc(px, py, 1.6 + tw * 1.6, 0, Math.PI * 2); ctx.fill();
          }
          // "+1" badge
          ctx.fillStyle = 'rgba(10, 40, 20, 0.85)';
          roundRectPath(ctx, -20, -13, 40, 26, 9);
          ctx.fill();
          ctx.strokeStyle = '#4ade80';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.font = '900 19px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#ffffff';
          ctx.fillText('+1', 0, 1);
          ctx.textBaseline = 'alphabetic';
          ctx.restore();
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
          if (atlasReady && !rigStillLoading) {
            const { drawW, drawH, upperH, hullH, floorH, topH, cellW, cellH } = getCastleDrawSize(team);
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
              const damageVersion = team === 'player' ? playerDamageVersion : enemyDamageVersion;
              const rigOpen = team === 'player' && showCutaway;
              const cacheSig = 'rig|' + activeRig + '|' + (rigOpen ? 'open|' + selectedAmmo + '|' : '') + damageVersion + '|' +  '|' + teamBlocks.map((b) => (b.alive ? Math.round(b.hp) + '@' + b.row : 0)).join(',');
              const prevSig = team === 'player' ? playerCacheKey : enemyCacheKey;

              if (cacheSig !== prevSig) markAllDirty(team);
              if (dirty[team]) {
                if (team === 'player') playerCacheKey = cacheSig;
                else enemyCacheKey = cacheSig;
                const D = dirty[team];
                dirty[team] = null;
                cctx.save();
                cctx.beginPath();
                cctx.rect(D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0);
                cctx.clip();

                cctx.clearRect(0, 0, comp.width, comp.height);
                cctx.globalCompositeOperation = 'source-over';

                const { G, top, k, rigH, rigW, cols, minCol } = getRigDims(team);
                const rx = (comp.width - rigW) / 2;
                const ry = comp.height - rigH;
                const flipX = (team === 'player' && RIG_PLAYER_FLIP[activeRig]) || (team === 'enemy' && !RIG_PLAYER_FLIP[activeRig]);

                cctx.save();
                if (flipX) {
                  cctx.translate(comp.width, 0);
                  cctx.scale(-1, 1);
                }
                // Hull body only: the track and wheels are drawn live under it (they move).
                cctx.drawImage(rigPartImgs['body_' + cols], rx, ry + top * k, rigW, G.hullH * k);
                // Boxes still standing.
                const standing = teamBlocks.filter((b) => (b.alive || b.carving) && b.rigMat).sort((a, b) => a.row - b.row);
                const colTop = {};
                for (const b of standing) colTop[b.col] = Math.max(colTop[b.col] === undefined ? -1 : colTop[b.col], b.row);
                const capKinds = getRigCapKinds(team);
                // Boxes and caps go on their own layer so the open view can black them out
                // without touching the hull and its guns.
                if (!rigBoxLayer || rigBoxLayer.width !== comp.width || rigBoxLayer.height !== comp.height) {
                  rigBoxLayer = document.createElement('canvas');
                  rigBoxLayer.width = comp.width;
                  rigBoxLayer.height = comp.height;
                }
                const bl = rigBoxLayer.getContext('2d');
                bl.setTransform(1, 0, 0, 1, 0, 0);
                bl.save();
                bl.beginPath();
                bl.rect(D.x0, D.y0, D.x1 - D.x0, D.y1 - D.y0);
                bl.clip();
                bl.globalCompositeOperation = 'source-over';
                bl.clearRect(0, 0, comp.width, comp.height);
                if (flipX) { bl.translate(comp.width, 0); bl.scale(-1, 1); }
                const capAt = [];
                for (const b of standing) {
                  // A capped column's top box is a plain box; its cap is drawn after the boxes.
                  const isTopBox = b.row === colTop[b.col] && !capKinds[b.col];
                  const h = isTopBox ? G.topH : G.boxH;
                  const part = rigPartImgs[isTopBox ? 'top_' + b.rigMat + '_' + RIG_TOP_KINDS[b.col] : 'box_' + b.rigMat + '_' + RIG_SLOT_KINDS[b.row][b.col]];
                  // A box that was just hit jolts away from the blast and flashes white
                  // (The per-box jolt used to rebuild the whole rig every frame; the hit
                  // flash, recoil and shake already sell the impact.)
                  const hurt = 0;
                  const jx = hurt > 0 ? (Math.sin(nowSec * 90) * 3.5 + 4 * (b.hurtDir || 1) * (flipX ? -1 : 1)) * hurt : 0;
                  const jy = hurt > 0 ? Math.cos(nowSec * 77) * 2.5 * hurt : 0;
                  const bxp = rx + (G.col0X + (b.col - minCol) * G.colStep) * k + jx;
                  const byp = ry + (top + G.deckY - b.row * G.rowStep - h) * k + jy;
                  if (part) bl.drawImage(part, bxp, byp, G.boxW * k, h * k);
                  if (b.row === colTop[b.col] && capKinds[b.col]) capAt.push([capKinds[b.col], bxp, byp]);
                  if (hurt > 0.05) {
                    bl.save();
                    bl.globalCompositeOperation = 'source-atop';
                    bl.fillStyle = 'rgba(255, 244, 214, ' + (0.7 * hurt).toFixed(2) + ')';
                    bl.fillRect(bxp, byp, G.boxW * k, h * k);
                    bl.restore();
                  }
                }
                for (const [kind, cx0, cy0] of capAt) {
                  const capImg = rigPartImgs['cap_' + kind];
                  if (capImg) {
                    bl.drawImage(capImg, cx0 - RIG_CAP_GEOM.padX * k, cy0 - RIG_CAP_GEOM.up * k, RIG_CAP_GEOM.w * k, RIG_CAP_GEOM.h * k);
                  }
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
                    const x0 = rx + (G.col0X + (b.col - minCol) * G.colStep) * k;
                    const yb = ry + (top + G.deckY - b.row * G.rowStep) * k;
                    bl.fillRect(x0 + 4, yb - G.boxH * k + 4, G.boxW * k - 8, G.boxH * k - 6);
                  }
                  // Close the seams between neighbouring boxes so it reads as one room.
                  for (const b of standing) {
                    const x0 = rx + (G.col0X + (b.col - minCol) * G.colStep) * k;
                    const yb = ry + (top + G.deckY - b.row * G.rowStep) * k;
                    if (occ[(b.col + 1) + ',' + b.row]) bl.fillRect(x0 + G.boxW * k - 6, yb - G.boxH * k + 4, 14, G.boxH * k - 6);
                    if (occ[b.col + ',' + (b.row + 1)]) bl.fillRect(x0 + 4, yb - G.boxH * k - 8, G.boxW * k - 8, 14);
                  }
                  bl.globalCompositeOperation = 'source-over';
                  for (const b of standing) {
                    const x0 = rx + (G.col0X + (b.col - minCol) * G.colStep) * k;
                    const yb = ry + (top + G.deckY - b.row * G.rowStep) * k;
                    const sel = crewUnits.some((u) => u.alive && u.owner === team && u.col === b.col && u.row === b.row && u.ammo === selectedAmmo);
                    drawRigLedge(bl, x0 + (G.boxW * k) / 2, yb - G.boxH * k * 0.2, G.boxW * k * 0.62, sel);
                  }
                }
                bl.restore();
                // The layer is already mirrored for the enemy, so draw it without cctx's flip.
                cctx.save();
                cctx.setTransform(1, 0, 0, 1, 0, 0);
                cctx.drawImage(rigBoxLayer, 0, 0);
                cctx.restore();
                cctx.restore();

                // Scorch marks, cracks, and craters from decalLayer
                const decalLayer = team === 'player' ? playerDecalLayer : enemyDecalLayer;
                cctx.globalCompositeOperation = 'source-atop';
                cctx.drawImage(decalLayer, 0, 0);

                // Jagged blast holes carved by hits
                const holeMask = team === 'player' ? playerHoleMask : enemyHoleMask;
                cctx.globalCompositeOperation = 'destination-out';
                cctx.drawImage(holeMask, 0, 0);
                paintTornEdge(cctx, holeMask, D.x0, D.y0, D.x1, D.y1);

                // The box's dark inner wall shows through torn holes, and stays where a box broke
                // (a blown-off top box leaves a ragged wall), like a castle room's back wall.
                {
                  const { G, top, k, rigH, rigW, minCol } = getRigDims(team);
                  const rx = (comp.width - rigW) / 2;
                  const ry = comp.height - rigH;
                  const flipX = (team === 'player' && RIG_PLAYER_FLIP[activeRig]) || (team === 'enemy' && !RIG_PLAYER_FLIP[activeRig]);
                  const slots = teamBlocks.filter((b) => b.rigMat);
                  if (slots.length > 0) {
                    cctx.save();
                    if (flipX) { cctx.translate(comp.width, 0); cctx.scale(-1, 1); }
                    const wallPath = () => {
                      cctx.beginPath();
                      for (const b of slots) {
                        const x0 = rx + (G.col0X + (b.col - minCol) * G.colStep) * k;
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
                      const x0 = rx + (G.col0X + (b.col - minCol) * G.colStep) * k;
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
              ctx.drawImage(comp, -comp.width / 2, -comp.height + 6 - moveBob);

              // Mini HP bars on damaged deck boxes (not over the winner's victory shot)
              if (!showCutaway && winner !== team) {
                const gyHere = getRestPose(team === 'player' ? playerX : enemyX, team).y;
                const ox = team === 'player' ? playerX : enemyX;
                for (const b of teamBlocks) {
                  if (!b.alive || !b.rigMat || b.hp >= b.maxHp) continue;
                  const hpPct = Math.max(0, b.hp / b.maxHp);
                  const bx = b.x - ox - b.w / 2 + 6;
                  const by = b.y - gyHere - b.h / 2 + 4 - moveBob;
                  ctx.fillStyle = '#0f172a';
                  ctx.fillRect(bx, by, b.w - 12, 6);
                  ctx.fillStyle = hpPct > 0.5 ? '#4ade80' : hpPct > 0.25 ? '#facc15' : '#ef4444';
                  ctx.fillRect(bx + 1, by + 1, (b.w - 14) * hpPct, 4);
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
            // The base's iron rail: the castle shows above this line and sits behind it, inside the base.
            const clipAboveRail = (g) => {
              const u = drawW / 360;
              const px = (x) => (team === 'enemy' ? comp.width - ox - x * u : ox + x * u);
              g.beginPath();
              g.moveTo(px(-60), 0);
              for (const [x, y] of [[-60, 6], [24, 6.5], [60, 9], [112, 11.5], [116, 11.5], [117, 7], [243, 7], [244, 11.5], [265, 10.2], [299, 7], [341, 1.5], [420, 1.5]]) {
                g.lineTo(px(x), hullY + y * u);
              }
              g.lineTo(px(420), 0);
              g.closePath();
              g.clip();
            };
            const drawHull = (g) => {
              g.save();
              if (team === 'enemy') { g.translate(comp.width, 0); g.scale(-1, 1); }
              if (extraHullImgs[baseMat] && extraHullImgs[baseMat].complete) {
                g.drawImage(extraHullImgs[baseMat], ox, hullY, drawW, hullH);
              } else {
                drawAtlas(g, 'hull_and_tracks', ox, hullY, drawW, hullH);
              }
              g.restore();
            };

            if (cacheSig !== prevSig) {
              const cctx = L.front.getContext('2d'); // everything in this block paints the front picture
              markAllDirty(team);
              if (team === 'player') playerCacheKey = cacheSig;
              else enemyCacheKey = cacheSig;

              cctx.clearRect(0, 0, comp.width, comp.height);
              cctx.globalCompositeOperation = 'source-over';

              drawHull(cctx);
              // Compose modular castle from single Atlas: Hull + Stacked Floors + Top Roof (mirrored for enemy!)
              cctx.save();
              clipAboveRail(cctx);
              if (team === 'enemy') {
                cctx.translate(comp.width, 0);
                cctx.scale(-1, 1);
              }
              const deckShift = drawW * (3.0 / 360);
              const fDrawW = drawW * (344 / 360);
              const fOx = ox + (drawW - fDrawW) * 0.5 + deckShift + fDrawW * (18.5 / 339);
              for (let fi = 0; fi < floors.length; fi++) {
                const fSpec = floors[fi];
                const fKey = fSpec.material === 'wood' ? 'floor_wood' : fSpec.material === 'reinforced' ? 'floor_iron' : 'floor_stone';
                const fy = hullY - (fi + 1) * floorH + 3;
                // Each floor stands on the ledge of the one below; the first goes down into the base.
                const fh = floorH + (fi === 0 ? 9 : 3);
                drawAtlas(cctx, fKey, fOx, fy, fDrawW, fh);
                // Close the cut edges of the art: ledge on top, wall foot below.
                const fu = fDrawW / 339;
                cctx.fillStyle = '#140c0a';
                cctx.fillRect(fOx + 4.5 * fu, fy, 293 * fu, 1.6);
                cctx.fillRect(fOx + 13 * fu, fy + fh - 1.4, 275.5 * fu, 1.4);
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
                const px = floodCtx.getImageData(0, 0, FLOOD_W, FLOOD_H).data;
                for (let i = 0; i < FLOOD_W * FLOOD_H; i++) castleOutline[team][i] = px[i * 4 + 3] > 25 ? 1 : 0;
              }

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
                const [rowLo, rowHi] = getCastleRowSpan(team, b.row);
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
              cctx.globalCompositeOperation = 'source-over';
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
                if (y1 > hullY - 24) paintRubble(cctx, team, ox, cellW, hullY);
                cctx.restore();
              }
            }

            // Blit full composited castle (keeps 100% original PNG tyre artwork!)
            ctx.drawImage(comp, -comp.width / 2, -comp.height + 6 - moveBob);

            // Castle running gear, every frame for both sides: the track links travel round the belt
            // and every wheel turns with it (cut from the castle's own hull art, so they match it).
            // (On water the tracks are below the surface: nothing to animate.)
            if (!onWater) {
              const roll = team === 'player'
                ? (introTimer > 0 ? -getIntroOffset() * 0.05 : wheelSpin)
                : (introTimer > 0 ? getIntroOffset() * 0.05 : enemyWheelSpin);
              const BELT_R = 17.5; // belt radius round the end sprockets (local px)
              const hullBase = (getCastleFloors(team)[0] || {}).material || 'wood';
              const hImg = extraHullImgs[hullBase] && extraHullImgs[hullBase].complete ? extraHullImgs[hullBase] : null;
              const hFrame = hImg ? { x: 0, y: 0, w: hImg.naturalWidth, h: hImg.naturalHeight } : ATLAS_FRAMES.hull_and_tracks;
              const hSrc = hImg || (atlasReady ? atlasImg : null);
              const hullTop = 6 - hullH;
              const mirror = team === 'enemy';
              const spinWheel = (cx, cy, r, ang) => {
                if (!hSrc || !hFrame) return;
                // where this wheel sits in the hull art (the enemy's hull is drawn mirrored)
                const ax = mirror ? -cx : cx;
                const sx = hFrame.x + ((ax + drawW / 2) / drawW) * hFrame.w;
                const sy = hFrame.y + ((cy - hullTop) / hullH) * hFrame.h;
                const sr = (r / drawW) * hFrame.w;
                ctx.save();
                ctx.translate(cx, cy - moveBob);
                ctx.beginPath();
                ctx.arc(0, 0, r, 0, Math.PI * 2);
                ctx.clip();
                ctx.rotate(ang);
                if (mirror) ctx.scale(-1, 1);
                ctx.drawImage(hSrc, sx - sr, sy - sr, sr * 2, sr * 2, -r, -r, r * 2, r * 2);
                ctx.restore();
              };
              const drawTrack = (sgn) => {
                // belt centre line: two top idlers and two end sprockets (clockwise)
                const corners = sgn < 0
                  ? [{ x: -112, y: -69, r: 8 }, { x: -57, y: -69, r: 8 }, { x: -27, y: -15, r: BELT_R }, { x: -143, y: -15, r: BELT_R }]
                  : [{ x: 57, y: -69, r: 8 }, { x: 112, y: -69, r: 8 }, { x: 143, y: -15, r: BELT_R }, { x: 27, y: -15, r: BELT_R }];
                // wheels turn the same way as the belt; smaller ones turn faster
                spinWheel(sgn * 84, -44, 15, roll * 0.55);
                spinWheel(sgn * 143, -15, 13, roll);
                spinWheel(sgn * 27, -15, 13, roll);
                spinWheel(sgn * 103, -12, 7, roll * (BELT_R / 9));
                spinWheel(sgn * 66, -12, 7, roll * (BELT_R / 9));

                const pts = [];
                const n = corners.length;
                for (let k = 0; k < n; k++) {
                  const prev = corners[(k - 1 + n) % n];
                  const curr = corners[k];
                  const next = corners[(k + 1) % n];
                  const aIn = Math.atan2(curr.y - prev.y, curr.x - prev.x) - Math.PI / 2;
                  const aOut = Math.atan2(next.y - curr.y, next.x - curr.x) - Math.PI / 2;
                  let dA = aOut - aIn;
                  while (dA < 0) dA += Math.PI * 2;
                  for (let st = 0; st <= 8; st++) {
                    const a = aIn + (dA * st) / 8;
                    pts.push({ x: curr.x + Math.cos(a) * curr.r, y: curr.y + Math.sin(a) * curr.r });
                  }
                }
                const cum = [0];
                let total = 0;
                for (let k = 1; k <= pts.length; k++) {
                  const a = pts[k - 1];
                  const b = pts[k % pts.length];
                  total += Math.hypot(b.x - a.x, b.y - a.y);
                  cum.push(total);
                }
                ctx.save();
                ctx.translate(0, -moveBob);
                // belt bed (hides the painted, still links)
                ctx.beginPath();
                ctx.moveTo(pts[0].x, pts[0].y);
                for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
                ctx.closePath();
                ctx.lineJoin = 'round';
                ctx.strokeStyle = '#0b0d10';
                ctx.lineWidth = 8.5;
                ctx.stroke();
                // moving links, close together like a real chain
                const linkCount = Math.max(12, Math.round(total / 7.2));
                const spacing = total / linkCount;
                const phase = ((roll * BELT_R) % spacing + spacing) % spacing;
                let seg = 0;
                for (let k = 0; k < linkCount; k++) {
                  const d = k * spacing + phase;
                  const dd = d >= total ? d - total : d;
                  if (dd < cum[seg]) seg = 0;
                  while (seg < pts.length - 1 && cum[seg + 1] < dd) seg++;
                  const a = pts[seg];
                  const b = pts[(seg + 1) % pts.length];
                  const segLen = cum[seg + 1] - cum[seg] || 1;
                  const t = (dd - cum[seg]) / segLen;
                  ctx.save();
                  ctx.translate(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
                  ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
                  ctx.fillStyle = '#3d424b';
                  ctx.strokeStyle = '#0b0d10';
                  ctx.lineWidth = 1.2;
                  roundRectPath(ctx, -3.1, -3.4, 6.2, 6.8, 1.4);
                  ctx.fill();
                  ctx.stroke();
                  // grouser ridge on the outside + a highlight
                  ctx.fillStyle = '#5b616b';
                  ctx.fillRect(-2.2, -3.2, 4.4, 1.6);
                  ctx.fillStyle = 'rgba(0,0,0,0.45)';
                  ctx.fillRect(-0.4, -1.4, 0.8, 4.2);
                  ctx.restore();
                }
                ctx.restore();
              };
              drawTrack(-1);
              drawTrack(1);
            }
            } // end !isWarRig

            // Draw the empty ledges ONLY for built floors (2 shelves per floor, matching UnitsScreen!)
            if (!isWarRig && showCutaway) {
              for (let r = 0; r < floors.length; r++) {
                for (const c of [0, 2]) {
                  const hasWall = blocks.some((b) => b.owner === 'player' && b.col === c && b.row === r && b.alive);
                  if (!hasWall) continue;
                  const hasCrew = crewUnits.some((u) => u.owner === 'player' && u.col === c && u.row === r);
                  if (hasCrew) continue;
                  const shx = CREW_ROOM_XS[c];
                  const shy = -hullH - r * floorH - floorH * 0.12 - moveBob;
                  drawRigLedge(ctx, shx, shy + 14, 46, false);
                }
              }
            }

            // Draw wooden room platforms + crew characters (or RIP tombstones) INSIDE cutaway rooms!
            let arrowAt = null;
            const heroTags = [];
            let peekOn = false; // a hole-shaped clip is active for the hero being drawn
            for (const u of crewUnits) {
              if (peekOn) { ctx.restore(); peekOn = false; }
              if (u.owner !== team) continue;
              if (!u.alive && crewUnits.some((other) => other.alive && other.owner === team && other.col === u.col && other.row === u.row)) continue;
              const coverWall = blocks.find((b) => b.owner === team && b.col === u.col && b.row === u.row);
              const wallDestroyed = !coverWall || !coverWall.alive;
              // Player crew is visible during player's turn cutaway OR after its covering wall breaks/erases;
              // Enemy crew is visible as soon as its covering wall is gone or blasted open!
              // War rig: a hero is out in the open once its box is gone (it then stands on top).
              const rigSeatNow = isWarRig ? getRigSeatLocal(team, u.col, u.row) : null;
              const crewExposed = isWarRig ? !rigSeatNow.inBox : wallDestroyed;
              // Player crew shows on the player's own turn (the rig opens up) or once exposed;
              // enemy crew stays hidden inside its boxes until that box is blown away.
              // Behind a wall that is still there (or still coming apart) only the part of the hero
              // in front of a torn hole shows, exactly in the shape of that hole.
              const roomOpen = team === 'player' && showCutaway;
              if (!roomOpen && ((coverWall && coverWall.carving) || (!crewExposed && u.alive))) {
                const peekClip = getHeroPeekClip(
                  u, team,
                  isWarRig ? rigSeatNow.lx : CREW_ROOM_XS[u.col] || 0,
                  isWarRig ? rigSeatNow.ly : -hullH - u.row * floorH - floorH * 0.12,
                );
                if (!peekClip) continue;
                ctx.save();
                ctx.clip(peekClip);
                peekOn = true;
              }

              let ux;
              let uy;
              const isSelected = u.alive && team === 'player' && u.ammo === selectedAmmo;
              const isShootingNow = u.alive && (team === 'player'
                ? shootAnimTimer > 0 && u.ammo === lastShooterAmmo
                : enemyShootAnimTimer > 0 && u.ammo === lastEnemyShooterAmmo);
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
                ux = CREW_ROOM_XS[u.col] !== undefined ? CREW_ROOM_XS[u.col] : 0;
                uy = -hullH - u.row * floorH - floorH * 0.12 - moveBob;
              }
              if (!isWarRig) {
                // Same small wall ledge as the war rig: bolted to the brick wall, nothing under it.
                drawRigLedge(ctx, ux, uy + 14, 46, isSelected, 1.1);
              } // end castle shelf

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
                  const spriteSize = heroDrawSize(team);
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
                // War rig: stone sized to the box it stands on (about 60% of a box wide)
                const tScale = isWarRig ? (RIG_GEOM.boxW * getRigDims(team).k * 0.6) / 26 : floors.length >= 2 ? 0.78 : 0.92;

                ctx.save();
                ctx.translate(ux, uy + 14);
                ctx.scale(tScale * dropScale, tScale * dropScale);

                // Subtle eerie ground glow
                const auraCol = isWarRig ? 'rgba(0,0,0,0.38)' : team === 'player' ? 'rgba(125,211,252,0.22)' : 'rgba(248,113,113,0.22)';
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

                // (No floating wisp: the stone sits on the box/deck under it, like a real grave.)
                ctx.restore();
                continue;
              }

              // Draw stylized chibi crew character sprite from atlas standing on the shelf (with throw lunge!)
              const bob = Math.sin(nowSec * 4 + u.col * 2) * 2;
              // Just hit: knocked back away from the blast, leaning, shaking and blinking.
              const hurtK = u.alive && u.hurtAt !== undefined ? Math.max(0, 1 - (nowSec - u.hurtAt) / 0.55) : 0;
              const knock = hurtK > 0 ? (u.hurtDir || 1) * (9 * hurtK + Math.sin(nowSec * 70) * 2.5 * hurtK) : 0;
              const teamDir = team === 'player' ? 1 : -1;
              // swing progress 0..1; the hand lets go at relP
              const throwP = isShootingNow ? 1 - throwT / THROW_T : 0;
              const relP = THROW_RELEASE / THROW_T;
              const stepK = isShootingNow && throwP > relP * 0.7 ? Math.sin(Math.min(1, (throwP - relP * 0.7) / (1 - relP * 0.7)) * Math.PI) : 0;
              const lunge = stepK * 12 * teamDir + knock;
              const tilt = stepK * 0.08 * teamDir + (u.hurtDir || 1) * 0.35 * hurtK;
              // Throw pose (upper body twists at the waist, legs stay planted):
              // aiming = wind back (more pull, more lean); firing = whip forward, then settle.
              let upperAng = u.alive ? Math.sin(nowSec * 2.1 + u.col) * 0.02 : 0;
              if (isShootingNow) {
                // 1) cock back further, 2) whip forward through the release, 3) settle
                const p = throwP;
                const aimLean = team === 'player' ? -(0.12 + 0.24 * aimPower) : -0.2;
                const deep = aimLean - 0.22;
                const cockEnd = relP * 0.55;
                if (p < cockEnd) {
                  const k = p / cockEnd;
                  upperAng = aimLean + (deep - aimLean) * (k * (2 - k));
                } else if (p < relP + 0.12) {
                  const k = (p - cockEnd) / (relP + 0.12 - cockEnd);
                  upperAng = deep + (0.5 - deep) * (k * k * (3 - 2 * k));
                } else {
                  const k = (p - relP - 0.12) / (1 - relP - 0.12);
                  upperAng = 0.5 * (1 - k) * (1 - k);
                }
              } else if (isSelected && isAiming && turn === 'player' && !isResolvingShot) {
                upperAng = -(0.12 + 0.24 * aimPower);
              } else if (isSelected && turn === 'player' && !isResolvingShot && !winner) {
                upperAng = -0.06 + Math.sin(nowSec * 3) * 0.025; // ready stance
              }
              if (hurtK > 0) upperAng = 0;
              const crewKey = 'crew_' + u.ammo;
              const spriteSize = heroDrawSize(team);
              if ((atlasReady && ATLAS_FRAMES[crewKey]) || (extraCrewImgs[crewKey] && extraCrewImgs[crewKey].complete)) {
                ctx.save();
                ctx.translate(ux + lunge, uy + 15 + bob - 4 * hurtK);
                ctx.rotate(tilt);
                if (hurtK > 0 && Math.floor(nowSec * 22) % 2 === 0) ctx.globalAlpha = 0.45;
                if (team === 'enemy') ctx.scale(-1, 1);
                // Open room on your turn: a soft light behind each hero lifts them off the wall.
                if (team === 'player' && showCutaway && u.alive) {
                  const gr = spriteSize * 0.72;
                  const halo = ctx.createRadialGradient(0, -spriteSize * 0.5, 2, 0, -spriteSize * 0.5, gr);
                  halo.addColorStop(0, isSelected ? 'rgba(255, 226, 138, 0.75)' : 'rgba(214, 236, 248, 0.5)');
                  halo.addColorStop(1, isSelected ? 'rgba(255, 226, 138, 0)' : 'rgba(214, 236, 248, 0)');
                  ctx.fillStyle = halo;
                  ctx.beginPath();
                  ctx.arc(0, -spriteSize * 0.5, gr, 0, Math.PI * 2);
                  ctx.fill();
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
                if (holdingShot || (isSelected && !isShootingNow && turn === 'player' && !isResolvingShot && !winner)) {
                  drawHandObject(team, u.ammo, spriteSize, aimPower, isAiming || holdingShot ? (team === 'player' ? aimAngleRad : 0.6) : 0.5, isAiming || holdingShot);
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
                const pwrLabel = u.ammo === 'archer' ? '3x34' : String(u.damage || ammoConfigs[u.ammo].damage);
                ctx.font = '900 8.5px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = isSelected && isWarRig ? '#fef08a' : '#f8fafc';
                if (isWarRig) ctx.fillText('⚔' + pwrLabel, ux, uy + 20.5);
                else {
                  // Castle: beside the ledge, on the brick wall, clear of the hero on the floor below.
                  ctx.textAlign = 'left';
                  ctx.fillText('⚔' + pwrLabel, ux + 26, uy + 19.5);
                }
              }

              // Castle floors are low: with a hero right above, the arrow points from the side, the HP
              // bar sits just under that ledge and the stars go next to the hero.
              const below = !isWarRig && crewUnits.some((o) => o.owner === team && o.col === u.col && o.row === u.row + 1);
              if (isSelected) arrowAt = below ? { ux: ux - 36, y: uy - 8, side: true } : { ux, y: uy - spriteSize + 8 };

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
                const gap = 9;
                const sx0 = below ? ux + 31 : ux - ((stars - 1) * gap) / 2;
                ctx.save();
                if (stars >= 2) ctx.globalAlpha = 0.85 + Math.sin(nowSec * 4) * 0.15;
                for (let si = 0; si < stars; si++) {
                  const cx0 = sx0 + si * gap;
                  ctx.beginPath();
                  for (let k2 = 0; k2 < 10; k2++) {
                    const r2 = k2 % 2 ? 2.2 : 5;
                    const a2 = -Math.PI / 2 + (k2 * Math.PI) / 5;
                    const px2 = cx0 + Math.cos(a2) * r2;
                    const py2 = sy + Math.sin(a2) * r2;
                    if (k2 === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
                  }
                  ctx.closePath();
                  ctx.fillStyle = '#facc15';
                  ctx.fill();
                  ctx.lineWidth = 1.2;
                  ctx.strokeStyle = '#78350f';
                  ctx.stroke();
                }
                ctx.restore();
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

            // Draw clean mini HP bars ONLY for damaged living blocks that are still visually present
            const anyTeamFloorAlive = blocks.some((o) => o.owner === team && o.material !== 'roof' && o.alive);
            // (a war rig draws its own, above: here they hung in the air beside it)
            if (!isWarRig && !showCutaway && anyTeamFloorAlive) {
              for (const b of blocks) {
                if (!b.alive || b.owner !== team || b.hp >= b.maxHp || b.hiddenByHole) continue;
                if (b.material === 'roof' && !blocks.some((o) => o.owner === team && o.col === b.col && o.material !== 'roof' && o.alive)) continue;
                const dx = -drawW / 2 + b.col * cellW;
                const dy = -hullH + 9 - getCastleRowSpan(team, b.row)[1];
                const hpPct = Math.max(0, b.hp / b.maxHp);
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(dx + 14, dy + 6, cellW - 28, 8);
                ctx.fillStyle = hpPct > 0.5 ? '#4ade80' : hpPct > 0.25 ? '#facc15' : '#ef4444';
                ctx.fillRect(dx + 15, dy + 7, (cellW - 30) * hpPct, 6);
              }
            }
          } else if (!isRigKey(team === 'player' ? playerRig : enemyRig)) {
            // Castle chassis fallback while the atlas loads; never for a war rig (that was the
            // castle flash at the start of Mad Max battles, while the fresh WebView loads its art).
            drawChassis(0, 0, team, false);
          }

          if (shieldActive) drawShieldDome(team);
          ctx.restore();
        }
        const introOffset = getIntroOffset();
        // No-go line: how close the player's tank may drive to the enemy. Shown when it
        // gets near, solid red once the tank is stopped by it.
        if (!winner && introTimer <= 0 && isTankBattle()) {
          const limitFront = getPlayerMaxX() + getHalfW('player');
          const near = limitFront - (playerX + getHalfW('player'));
          const a = Math.max(0, Math.min(1, 1 - near / 220));
          const show = Math.max(a, turn === 'player' ? 0.35 : 0);
          if (show > 0.01) {
            const gx = limitFront + 6;
            const gy = getGroundY(gx);
            const atLimit = near < 2;
            ctx.save();
            ctx.globalAlpha = show;
            // dashed stripe across the road
            ctx.strokeStyle = atLimit ? '#ef4444' : '#fbbf24';
            ctx.lineWidth = 4;
            ctx.setLineDash([10, 8]);
            ctx.beginPath();
            ctx.moveTo(gx, gy - 4);
            ctx.lineTo(gx, gy + 22);
            ctx.stroke();
            ctx.setLineDash([]);
            // post with a hazard flag
            ctx.fillStyle = '#1f2937';
            ctx.fillRect(gx - 2.5, gy - 74, 5, 72);
            ctx.beginPath();
            ctx.moveTo(gx + 2, gy - 74);
            ctx.lineTo(gx + 30, gy - 64);
            ctx.lineTo(gx + 2, gy - 54);
            ctx.closePath();
            ctx.fillStyle = atLimit ? '#ef4444' : '#f59e0b';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#111827';
            ctx.stroke();
            ctx.font = '900 13px system-ui, sans-serif';
            ctx.textAlign = 'center';
            const lbl = Math.round(MIN_TANK_GAP / 10) + 'm LIMIT';
            ctx.fillStyle = atLimit ? '#fecaca' : '#fef3c7';
            ctx.fillText(lbl, gx, gy - 82);
            ctx.restore();
          }
        }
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

        // Water in front of both hulls, then the foam round them.
        if (isWater()) {
          drawWaterFront(camX - halfVisW - 60, camX + halfVisW + 60);
          if (blocks.length > 0) {
            drawHullFoam(playerX - introOffset + playerRecoilX, introTimer > 0 ? 1 : smoothVelocity);
            drawHullFoam(enemyX + introOffset + enemyRecoilX, introTimer > 0 ? -1 : enemyVel);
          }
        }

        // Victory: RIP tombstone pops up on the wrecked enemy deck. (Not on a war rig: each fallen
        // hero already has its own stone there, and this one stood in front of them.)
        if (winner === 'player' && defeatBurn > 0 && !isTeamWarRig('enemy')) {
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
          if (!defeatFires) defeatFires = buildDefeatFires();
          const FLAMES = defeatFires;
          // each fire catches a moment after the one before it
          const growOf = (fi) => Math.max(0, Math.min(1, defeatBurn * 2.2 - fi * 0.22));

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
            const fx = f.x;
            const fy = f.y;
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
            const grow = growOf(fi);
            if (grow <= 0) continue;
            const fx = f.x;
            const fy = f.y - f.h * 0.3;
            const gr = f.w * 1.3;
            ctx.globalAlpha = grow;
            ctx.drawImage(fireGlowSprite, fx - gr, fy - gr, gr * 2, gr * 2);
          }
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';

          for (let fi = 0; fi < FLAMES.length; fi++) {
            const f = FLAMES[fi];
            const grow = growOf(fi);
            if (grow <= 0) continue;
            const flick = 0.85 + (Math.sin(nowSec * (9 + fi * 1.9) + f.phase) + 1) * 0.1;
            const fx = f.x + Math.sin(nowSec * 3 + f.phase) * 2;
            const fy = f.y;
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
          const baseAim = ammoConfigs[selectedAmmo];
          const aimShooter = crewUnits.find((c) => c.alive && c.owner === 'player' && c.ammo === selectedAmmo);
          const aimLvl = (aimShooter && aimShooter.level) || 1;
          // Same speed the real shot will use (incl. the Sonic Striker speed perk).
          const cfg = { ...baseAim, speedMultiplier: baseAim.speedMultiplier * (HERO_PERK_KIND[selectedAmmo] === 'speed' ? 1 + 0.04 * perkUp(aimLvl) : 1) };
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
            if (py > getSurfaceY(px)) break;
            const r = Math.max(4, 9 - i * 0.35);
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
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
            ctx.globalAlpha = 0.9;
            ctx.fillStyle = tr.color;
            ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2); ctx.fill();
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
          if (p.splashed) continue; // under water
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
            const fit = SHOOT_FIT[p.cfg.id];
            if (fit && fit.spin) ctx.rotate(p.age * 7 * (p.vx < 0 ? -1 : 1));
            else {
              ctx.rotate(Math.atan2(p.vy, p.vx));
              if (p.vx < 0 && fit) ctx.scale(1, -1); // keep the light on top when flying left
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
          ctx.drawImage(s.canvas || s.src, s.sx || 0, s.sy || 0, s.w, s.h, -s.w / 2, -s.h / 2, s.w, s.h);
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
            if (!burstSmokeSprite) burstSmokeSprite = makeRadialSprite([[0, 'rgba(30, 30, 32, 0.7)'], [0.58, 'rgba(51, 65, 85, 0.32)'], [1, 'rgba(51, 65, 85, 0)']], 1);
            ctx.drawImage(burstSmokeSprite, smx - sr * 0.85, smy - sr, sr * 1.7, sr * 2);
          }

          // Stage 3: Uneven fire burst, kept close to the struck surface.
          if (ex.age < 0.38) {
            const fProg = ex.age / 0.38;
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = (1 - fProg) * 0.78;
            const fb = ctx.createRadialGradient(ex.x, ex.y, r * 0.03, ex.x, ex.y, r * 0.5);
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

        drawHeroFxBadges();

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
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, 0, 0);
          ctx.restore();
        }

        ctx.restore();

        // Screen-space Cancel Aim (X) button at the exact first-touch point
        if (isAiming && aimHadDragged && turn === 'player' && !isResolvingShot && !winner) {
          const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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