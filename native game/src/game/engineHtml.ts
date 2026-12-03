import { ENEMY_CASTLE_URI, PLAYER_CASTLE_URI } from './castleSprites';
import { ARENA_BACKGROUND_URIS } from './arenaBackgrounds';
import { CREW_SPRITE_URIS } from './crewSprites';

export const ENGINE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Castle Busters 2D</title>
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
      const ctx = canvas.getContext('2d');

      // Offscreen composite canvases for clean source-atop jagged destruction
      const playerComp = document.createElement('canvas');
      playerComp.width = 360; playerComp.height = 460;
      const playerCompCtx = playerComp.getContext('2d');

      const enemyComp = document.createElement('canvas');
      enemyComp.width = 360; enemyComp.height = 460;
      const enemyCompCtx = enemyComp.getContext('2d');

      // Load high-detail PNG castle sprites
      const playerCastleImg = new Image();
      playerCastleImg.src = '${PLAYER_CASTLE_URI}';
      const enemyCastleImg = new Image();
      enemyCastleImg.src = '${ENEMY_CASTLE_URI}';

      // Preload high-detail 2D arena backgrounds
      const bgImages = {
        jungle: new Image(),
        snow: new Image(),
        crystal: new Image(),
        lava: new Image(),
      };
      for (const [themeKey, uri] of Object.entries({
        jungle: '${ARENA_BACKGROUND_URIS.jungle}',
        snow: '${ARENA_BACKGROUND_URIS.snow}',
        crystal: '${ARENA_BACKGROUND_URIS.crystal}',
        lava: '${ARENA_BACKGROUND_URIS.lava}',
      })) {
        const img = bgImages[themeKey];
        img.onload = () => {
          if (currentArena && currentArena.theme === themeKey) {
            paintBackground(currentArena);
          }
        };
        img.src = uri;
      }

      // Preload chibi crew character sprites
      const crewImages = {
        iron_ball: new Image(),
        goblin_bomber: new Image(),
        archer: new Image(),
        wizard: new Image(),
      };
      crewImages.iron_ball.src = '${CREW_SPRITE_URIS.iron_ball}';
      crewImages.goblin_bomber.src = '${CREW_SPRITE_URIS.goblin_bomber}';
      crewImages.archer.src = '${CREW_SPRITE_URIS.archer}';
      crewImages.wizard.src = '${CREW_SPRITE_URIS.wizard}';

      // Virtual 2D world coordinate space (1280 x 720 scaled cleanly to any screen)
      const WORLD_W = 1280;
      const WORLD_H = 720;
      const GROUND_Y = 610;
      const HULL_H = 56;
      const TREAD_H = 44;
      const HULL_TOP_Y = GROUND_Y - TREAD_H - HULL_H + 10;
      const CELL_SIZE = 92;
      const PLAYER_CX = 255;
      const ENEMY_CX = 955;
      const MIN_PLAYER_X = 185;
      const MAX_PLAYER_X = 435;
      const GRAVITY = 980; // px/s^2 in virtual world

      function getGroundY(x) {
        const theme = currentArena ? currentArena.theme : 'jungle';
        if (theme === 'jungle') {
          return 606 + 26 * Math.sin(x * 0.0052) - 12 * Math.cos(x * 0.011);
        } else if (theme === 'snow') {
          return 608 + 24 * Math.sin(x * 0.0048 - 0.3) + 10 * Math.sin(x * 0.012);
        } else if (theme === 'crystal') {
          return 608 + 22 * Math.sin(x * 0.0055 - 0.5) - 10 * Math.cos(x * 0.0105);
        } else {
          return 606 + 26 * Math.sin(x * 0.005 - 0.2) + 11 * Math.cos(x * 0.0115);
        }
      }

      function getGroundSlope(x) {
        return Math.atan2(getGroundY(x + 10) - getGroundY(x - 10), 20);
      }

      const BLOCK_STATS = {
        wood:       { hp: 52,  color: '#b45309' },
        stone:      { hp: 82,  color: '#cbd5e1' },
        reinforced: { hp: 125, color: '#475569' },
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
        viewOffsetY = h - WORLD_H * viewScale;
      }
      window.addEventListener('resize', resize);
      resize();

      function screenToWorld(sx, sy) {
        const vx = (sx - viewOffsetX) / viewScale;
        const vy = (sy - viewOffsetY) / viewScale;
        return {
          x: (vx - WORLD_W * 0.5) / camZoom + camX,
          y: (vy - GROUND_Y) / camZoom + GROUND_Y,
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

        const bodyGrad = bgCtx.createLinearGradient(0, 575, 0, h);
        if (arena.theme === 'jungle') {
          bodyGrad.addColorStop(0, '#3f6212');
          bodyGrad.addColorStop(0.28, '#362312');
          bodyGrad.addColorStop(1, '#1c1209');
        } else if (arena.theme === 'snow') {
          bodyGrad.addColorStop(0, '#e2e8f0');
          bodyGrad.addColorStop(0.32, '#475569');
          bodyGrad.addColorStop(1, '#1e293b');
        } else if (arena.theme === 'crystal') {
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
          if (arena.theme === 'jungle') {
            bgCtx.fillStyle = '#84cc16';
            bgCtx.beginPath();
            bgCtx.moveTo(-10, 2); bgCtx.lineTo(-4, -10); bgCtx.lineTo(2, 2);
            bgCtx.lineTo(7, -8); bgCtx.lineTo(12, 2);
            bgCtx.fill();
          } else if (arena.theme === 'snow') {
            bgCtx.fillStyle = '#94a3b8';
            bgCtx.beginPath();
            bgCtx.ellipse(0, 22, 18, 9, 0, 0, Math.PI * 2);
            bgCtx.fill();
            bgCtx.fillStyle = '#ffffff';
            bgCtx.beginPath();
            bgCtx.ellipse(0, 17, 15, 5, 0, Math.PI, Math.PI * 2);
            bgCtx.fill();
          } else if (arena.theme === 'crystal') {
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
        const bgImg = bgImages[arena.theme];
        if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
          bgCtx.clearRect(0, 0, w, h);
          bgCtx.drawImage(bgImg, 0, 0, w, h);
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
      let trails = [];
      let explosions = [];
      let floatingTexts = [];
      let currentArena = null;
      let ammoConfigs = null;
      let selectedAmmo = 'iron_ball';
      let turn = 'player';
      let round = 1;
      const maxRounds = 24;
      let turnTimer = 28;
      let lastSentSec = 28;
      let introTimer = 1.0;
      let forceOverview = false;
      let camX = WORLD_W * 0.5;
      let camZoom = 1.0;
      let portal = null; // { x, y, r, used }
      let isResolvingShot = false;
      let resolveTimer = 0;
      let postImpactTimer = 0;
      let winner = null;
      let blocksDestroyed = 0;
      let playerShieldActive = false;
      let enemyShieldActive = false;
      let screenShake = 0;
      let playerRock = 0;
      let enemyRock = 0;

      // Aiming
      let isAiming = false;
      let dragStart = { x: 0, y: 0 };
      let aimAngleRad = 0.45;
      let aimPower = 0.72;

      // FPS
      let frameCount = 0;
      let lastFpsTime = performance.now();

      let playerX = PLAYER_CX;
      let moveDir = 0;
      let wheelSpin = 0;
      let dustTimer = 0;
      let enemyX = ENEMY_CX;

      function getCastleDrawSize(team) {
        const img = team === 'player' ? playerCastleImg : enemyCastleImg;
        const drawW = 330;
        const drawH = (img.complete && img.naturalWidth > 0)
          ? (img.naturalHeight / img.naturalWidth) * drawW
          : 360;
        const upperH = drawH * 0.56;
        return { drawW, drawH, upperH, cellW: drawW / 3, cellH: upperH / 3 };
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

      function syncCastlePositions() {
        for (const b of blocks) {
          const ox = b.owner === 'player' ? playerX : enemyX;
          const p = cellToWorld(ox, b.col, b.row, b.owner);
          b.x = p.x;
          b.y = p.y;
        }
        for (const u of crewUnits) {
          const ox = u.owner === 'player' ? playerX : enemyX;
          const p = cellToWorld(ox, u.col, u.row, u.owner);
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
        blocks = [];
        crewUnits = [];
        projectiles = [];
        debris = [];
        trails = [];
        explosions = [];
        floatingTexts = [];
      }

      function initMatch(arena, playerCastle, playerCrew, ammos) {
        disposeMatch();
        currentArena = arena;
        ammoConfigs = ammos;
        selectedAmmo = 'iron_ball';
        turn = 'player';
        round = 1;
        turnTimer = 28;
        lastSentSec = 28;
        introTimer = 1.1;
        forceOverview = false;
        camX = WORLD_W * 0.5;
        camZoom = 1.0;
        portal = null;
        isResolvingShot = false;
        resolveTimer = 0;
        winner = null;
        blocksDestroyed = 0;
        playerShieldActive = false;
        enemyShieldActive = false;
        playerX = PLAYER_CX;
        moveDir = 0;
        wheelSpin = 0;
        enemyX = ENEMY_CX;
        paintBackground(arena);

        function populateCastleBlocks(specList, originX, owner) {
          for (let row = 0; row < 3; row++) {
            for (let col = 0; col < 3; col++) {
              const found = specList.find((s) => s.col === col && s.row === row);
              const mat = found ? found.material : (row === 2 ? 'roof' : 'stone');
              const p = cellToWorld(originX, col, row, owner);
              blocks.push({
                owner,
                col,
                row,
                material: mat,
                hasWindow: !!(found && found.hasWindow),
                x: p.x, y: p.y,
                w: 108, h: 74,
                hp: BLOCK_STATS[mat].hp,
                maxHp: BLOCK_STATS[mat].hp,
                alive: true,
              });
            }
          }
        }
        populateCastleBlocks(playerCastle, playerX, 'player');
        populateCastleBlocks(arena.enemyCastle, enemyX, 'enemy');

        for (const u of playerCrew) {
          const p = cellToWorld(playerX, u.col, u.row, 'player');
          crewUnits.push({ ...u, owner: 'player', x: p.x, y: p.y, maxHp: u.hp, alive: true });
        }
        for (const u of arena.enemyCrew) {
          const p = cellToWorld(enemyX, u.col, u.row, 'enemy');
          crewUnits.push({ ...u, owner: 'enemy', x: p.x, y: p.y, maxHp: u.hp, alive: true });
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

      function spawnDebris(x, y, color, count) {
        for (let i = 0; i < count; i++) {
          debris.push({
            x: x + (Math.random() - 0.5) * 36,
            y: y + (Math.random() - 0.5) * 36,
            vx: (Math.random() - 0.5) * 420,
            vy: -Math.random() * 340 - 80,
            rot: Math.random() * 6,
            vrot: (Math.random() - 0.5) * 10,
            size: 10 + Math.random() * 14,
            color,
            life: 1.0 + Math.random() * 0.5,
          });
        }
      }

      function applyExplosion(hitX, hitY, targetOwner, cfg) {
        if (targetOwner === 'player' && playerShieldActive) {
          playerShieldActive = false;
          floatingTexts.push({ x: hitX, y: hitY - 30, text: 'SHIELDED!', color: '#38bdf8', life: 1.1 });
          explosions.push({ x: hitX, y: hitY, life: 1.0, maxR: 95 });
          syncStateToRN();
          return;
        }
        if (targetOwner === 'enemy' && enemyShieldActive) {
          enemyShieldActive = false;
          floatingTexts.push({ x: hitX, y: hitY - 30, text: 'SHIELDED!', color: '#38bdf8', life: 1.1 });
          explosions.push({ x: hitX, y: hitY, life: 1.0, maxR: 95 });
          syncStateToRN();
          return;
        }

        const blastPx = Math.max(85, cfg.blastRadius * 52);
        const dmgMult = targetOwner === 'enemy' ? getMoveBonus() : 1.0;
        let totalDmg = 0;
        let destroyedNow = 0;

        for (const b of blocks) {
          if (!b.alive || b.owner !== targetOwner) continue;
          const dist = Math.hypot(b.x - hitX, b.y - hitY);
          if (dist <= blastPx) {
            const dmg = Math.round(cfg.damage * dmgMult * (1 - 0.4 * (dist / blastPx)));
            b.hp -= dmg;
            totalDmg += dmg;
            // Always spawn immediate hit splinters on the struck block so impact feels real!
            spawnDebris(b.x, b.y, BLOCK_STATS[b.material].color, b.hp <= 0 ? 16 : 6);
            if (b.hp <= 0) {
              b.alive = false;
              blocksDestroyed++;
              destroyedNow++;
              // Collapse unsupported blocks above in the same column
              for (const above of blocks) {
                if (above.alive && above.owner === targetOwner && above.col === b.col && above.row > b.row) {
                  above.hp -= 55;
                  if (above.hp <= 0) {
                    above.alive = false;
                    blocksDestroyed++;
                    destroyedNow++;
                    spawnDebris(above.x, above.y, BLOCK_STATS[above.material].color, 12);
                  }
                }
              }
            }
          }
        }

        for (const u of crewUnits) {
          if (!u.alive || u.owner !== targetOwner) continue;
          // Crew is protected while its covering wall block is still alive!
          const coverWall = blocks.find((b) => b.owner === targetOwner && b.col === u.col && b.row === u.row);
          if (coverWall && coverWall.alive && targetOwner === 'enemy') continue;

          const dist = Math.hypot(u.x - hitX, u.y - hitY);
          if (dist <= blastPx * 0.95) {
            const crewDmg = Math.round(cfg.damage * 0.72);
            u.hp -= crewDmg;
            totalDmg += crewDmg;
            if (u.hp <= 0) {
              u.hp = 0;
              u.alive = false;
              spawnDebris(u.x, u.y, '#ef4444', 10);
            }
          }
        }

        if (targetOwner === 'enemy') enemyRock = 0.08;
        else playerRock = -0.08;

        screenShake = Math.min(20, screenShake + blastPx * 0.1);
        explosions.push({ x: hitX, y: hitY, life: 1.0, maxR: blastPx * 0.9 });
        if (totalDmg > 0) {
          floatingTexts.push({ x: hitX, y: hitY - 24, text: '-' + Math.min(totalDmg, 195), color: '#fef08a', life: 1.1 });
        }
        spawnDebris(hitX, hitY, '#fb923c', 8);
        postToRN({ type: 'IMPACT', intensity: Math.min(1, cfg.blastRadius / 4), destroyedCount: destroyedNow });
        syncStateToRN();
      }

      function fireProjectile(owner, ammoId, angleRad, power) {
        if (!ammoConfigs) return;
        const cfg = ammoConfigs[ammoId];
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

        isResolvingShot = true;
        resolveTimer = 0;
        postToRN({ type: 'SHOT_FIRED', owner, ammo: ammoId });
        syncStateToRN();
      }

      function fireAIShot() {
        if (turn !== 'enemy' || isResolvingShot || winner || !currentArena) return;
        const targets = blocks.filter((b) => b.alive && b.owner === 'player');
        if (targets.length === 0) return;
        const t = targets[Math.floor(Math.random() * targets.length)];
        const origin = getShooterPos('enemy', 'iron_ball');
        const dx = Math.abs(origin.x - t.x);
        const dy = origin.y - t.y; // + is up
        const angle = 0.42 + Math.random() * 0.26;
        const cosA = Math.cos(angle);
        const denom = 2 * cosA * cosA * (dx * Math.tan(angle) - dy);
        let idealSpeed = denom > 1 ? Math.sqrt((GRAVITY * dx * dx) / denom) : 950;
        const variance = (1 - currentArena.aiAccuracy) * 0.24;
        idealSpeed *= 1 + (Math.random() * 2 - 1) * variance;
        const power = Math.max(0.25, Math.min(1.0, (idealSpeed - 680) / 520));
        const aiAmmo = Math.random() < 0.35 ? 'goblin_bomber' : 'iron_ball';
        fireProjectile('enemy', aiAmmo, angle, power);
      }

      function syncStateToRN() {
        let pHp = 0, pMax = 0, eHp = 0, eMax = 0;
        let pCrewAlive = 0, eCrewAlive = 0;

        for (const b of blocks) {
          const hp = b.alive ? Math.max(0, b.hp) : 0;
          if (b.owner === 'player') { pHp += hp; pMax += b.maxHp; }
          else { eHp += hp; eMax += b.maxHp; }
        }
        for (const u of crewUnits) {
          const hp = u.alive ? Math.max(0, u.hp) : 0;
          if (u.owner === 'player') { pHp += hp; pMax += u.maxHp; if (u.alive) pCrewAlive++; }
          else { eHp += hp; eMax += u.maxHp; if (u.alive) eCrewAlive++; }
        }

        const playerHpPercent = pMax > 0 ? Math.round((pHp / pMax) * 100) : 0;
        const enemyHpPercent = eMax > 0 ? Math.round((eHp / eMax) * 100) : 0;

        // Game only ends when all crew units inside the castle are eliminated!
        if (!winner && crewUnits.length > 0) {
          if (eCrewAlive === 0) winner = 'player';
          else if (pCrewAlive === 0) winner = 'enemy';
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
          isResolvingShot,
          winner,
        });
      }

      // --- Touch / Pointer Aiming & Crew Selection ---
      let dragDist = 0;
      canvas.addEventListener('pointerdown', (e) => {
        if (turn !== 'player' || isResolvingShot || winner) return;
        const wPos = screenToWorld(e.clientX, e.clientY);

        // Check if player tapped a living crew character inside their castle cutaway
        for (const u of crewUnits) {
          if (!u.alive || u.owner !== 'player') continue;
          if (Math.abs(wPos.x - u.x) < 42 && Math.abs(wPos.y - u.y) < 46) {
            selectedAmmo = u.ammo;
            postToRN({ type: 'CREW_SELECTED', ammo: u.ammo });
            break;
          }
        }

        isAiming = true;
        dragDist = 0;
        dragStart.x = e.clientX;
        dragStart.y = e.clientY;
        postToRN({
          type: 'AIM_UPDATE',
          angleDeg: Math.round((aimAngleRad * 180) / Math.PI),
          powerPct: Math.round(aimPower * 100),
          isAiming: true,
        });
      });

      canvas.addEventListener('pointermove', (e) => {
        if (!isAiming) return;
        const dx = dragStart.x - e.clientX;
        const dy = e.clientY - dragStart.y;
        dragDist = Math.hypot(dx, dy);
        if (dragDist > 8) {
          const useDx = Math.abs(dx) > 5 ? Math.abs(dx) : 40;
          const useDy = dy > -10 ? dy + 35 : Math.abs(dy) + 25;
          aimAngleRad = Math.max(0.16, Math.min(1.15, Math.atan2(useDy, useDx + 25)));
          aimPower = Math.max(0.35, Math.min(1.0, dragDist / 150));
        }
        postToRN({
          type: 'AIM_UPDATE',
          angleDeg: Math.round((aimAngleRad * 180) / Math.PI),
          powerPct: Math.round(aimPower * 100),
          isAiming: true,
        });
      });

      function releaseAim() {
        if (!isAiming) return;
        isAiming = false;
        postToRN({
          type: 'AIM_UPDATE',
          angleDeg: Math.round((aimAngleRad * 180) / Math.PI),
          powerPct: Math.round(aimPower * 100),
          isAiming: false,
        });
        // Only fire if player actually dragged to aim; a quick tap just selects the crew unit!
        if (dragDist >= 12 && turn === 'player' && !isResolvingShot && !winner) {
          fireProjectile('player', selectedAmmo, aimAngleRad, aimPower);
        }
      }
      canvas.addEventListener('pointerup', releaseAim);
      canvas.addEventListener('pointercancel', () => { isAiming = false; });

      function handleRNMessage(raw) {
        try {
          const msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (msg.type === 'INIT_MATCH') initMatch(msg.arena, msg.playerCastle, msg.playerCrew, msg.ammoConfigs);
          else if (msg.type === 'SELECT_AMMO') selectedAmmo = msg.ammo;
          else if (msg.type === 'ACTIVATE_GADGET') {
            if (turn !== 'player' || isResolvingShot || winner) return;
            if (msg.gadget === 'shield' && !playerShieldActive) {
              playerShieldActive = true;
              postToRN({ type: 'GADGET_USED', owner: 'player', gadget: 'shield' });
              syncStateToRN();
            } else if (msg.gadget === 'hull_cannon') {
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

      function drawCrewChar(u, nowSec) {
        const bob = Math.sin(nowSec * 4 + u.x) * 3;
        const x = u.x;
        const y = u.y + bob;
        const col =
          u.ammo === 'goblin_bomber' ? '#22c55e' :
          u.ammo === 'wizard' ? '#a855f7' :
          u.ammo === 'archer' ? '#f59e0b' : '#3b82f6';

        ctx.save();
        // Body
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        roundRectPath(ctx, x - 14, y - 6, 28, 30, 8);
        ctx.fill(); ctx.stroke();

        // Head
        ctx.fillStyle = u.ammo === 'goblin_bomber' ? '#4ade80' : '#fde68a';
        ctx.beginPath();
        ctx.arc(x, y - 16, 13, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();

        // Eyes
        const eyeDir = u.owner === 'player' ? 4 : -4;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(x + eyeDir, y - 17, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // --- Main 2D Loop ---
      let lastTime = performance.now();
      function animate(now) {
        requestAnimationFrame(animate);
        const dt = Math.min(0.033, (now - lastTime) / 1000);
        const nowSec = now / 1000;
        lastTime = now;

        frameCount++;
        if (now - lastFpsTime >= 1000) {
          postToRN({ type: 'FPS_UPDATE', fps: frameCount });
          frameCount = 0;
          lastFpsTime = now;
        }

        if (introTimer > 0) introTimer = Math.max(0, introTimer - dt);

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
            syncStateToRN();
            setTimeout(fireAIShot, 700);
          }
        }

        if (moveDir !== 0 && turn === 'player' && !isResolvingShot && !winner) {
          const prevX = playerX;
          playerX = Math.max(MIN_PLAYER_X, Math.min(MAX_PLAYER_X, playerX + moveDir * 145 * dt));
          if (Math.abs(playerX - prevX) > 0.01) {
            wheelSpin += moveDir * dt * 8;
            syncCastlePositions();
            dustTimer += dt;
            if (dustTimer > 0.09) {
              dustTimer = 0;
              trails.push({ x: playerX - 80, y: getGroundY(playerX) - 4, r: 9, color: 'rgba(203,213,225,0.65)', life: 0.35 });
              trails.push({ x: playerX + 80, y: getGroundY(playerX) - 4, r: 9, color: 'rgba(203,213,225,0.65)', life: 0.35 });
            }
          }
        } else {
          moveDir = 0;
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
            floatingTexts.push({ x: portal.x, y: portal.y - 40, text: '+1!', color: '#4ade80', life: 1.0 });
            projectiles.push({
              ...p,
              y: p.y - 26,
              vy: p.vy - 95,
              age: p.age,
              trailTimer: 0,
            });
          }

          p.trailTimer += dt;
          if (p.trailTimer > 0.02) {
            p.trailTimer = 0;
            trails.push({ x: p.x, y: p.y, r: p.cfg.id === 'goblin_bomber' ? 12 : 8, color: p.cfg.trailColor, life: 0.45 });
            if (p.cfg.id === 'goblin_bomber') {
              trails.push({ x: p.x - p.vx * 0.015, y: p.y - p.vy * 0.015, r: 10, color: '#334155', life: 0.55 });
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
            if (hit) applyExplosion(p.x, Math.min(groundAtP - 12, p.y), p.targetOwner, p.cfg);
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
                round++;
                turnTimer = 28;
                lastSentSec = 28;
                // Spawn green +1 portal ring on even rounds
                portal = round % 2 === 0 ? { x: WORLD_W * 0.5, y: 310 + Math.random() * 70, r: 44, used: false } : null;
              }
              syncStateToRN();
              if (turn === 'enemy') setTimeout(fireAIShot, 800);
            }
          }
        }

        // Camera Flow:
        // 1. Intro (introTimer > 0): Wide 1.0x showing both boats rolling in (no blackout!)
        // 2. Player turn (idle/choosing): Focus on player's boat (1.15x)
        // 3. Player aiming (isAiming): Zoom out to 1.0x so BOTH boats are visible to aim!
        // 4. Firing: Follow projectile toward target!
        let targetCamX = WORLD_W * 0.5;
        let targetCamZoom = 1.0;
        if (!forceOverview && introTimer <= 0) {
          if (projectiles.length > 0) {
            targetCamX = projectiles[0].x;
            targetCamZoom = 1.1;
          } else if (isResolvingShot) {
            targetCamX = turn === 'player' ? ENEMY_CX - 220 : PLAYER_CX + 220;
            targetCamZoom = 1.06;
          } else if (turn === 'player' && !isAiming) {
            targetCamX = playerX + 220;
            targetCamZoom = 1.15;
          }
        }
        camZoom += (targetCamZoom - camZoom) * Math.min(1, dt * 4.0);
        const halfVisW = (WORLD_W * 0.5) / camZoom;
        const clampedTargetX = Math.max(halfVisW, Math.min(WORLD_W - halfVisW, targetCamX));
        camX += (clampedTargetX - camX) * Math.min(1, dt * 4.5);
        camX = Math.max(halfVisW, Math.min(WORLD_W - halfVisW, camX));

        // --- Render Frame ---
        ctx.fillStyle = currentArena ? currentArena.groundColor : '#0f172a';
        ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
        ctx.save();
        const sx = screenShake > 0.5 ? (Math.random() - 0.5) * screenShake : 0;
        const sy = screenShake > 0.5 ? (Math.random() - 0.5) * screenShake : 0;
        ctx.translate(viewOffsetX + sx, viewOffsetY + sy);
        ctx.scale(viewScale, viewScale);

        // Apply dynamic camera zoom & pan around ground horizon
        ctx.translate(WORLD_W * 0.5, GROUND_Y);
        ctx.scale(camZoom, camZoom);
        ctx.translate(-camX, -GROUND_Y);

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

        function drawCastleSprite(cx, rock, team, shieldActive) {
          const img = team === 'player' ? playerCastleImg : enemyCastleImg;
          const comp = team === 'player' ? playerComp : enemyComp;
          const cctx = team === 'player' ? playerCompCtx : enemyCompCtx;

          ctx.save();
          ctx.translate(cx, getGroundY(cx));
          ctx.rotate(getGroundSlope(cx) + rock);

          if (img.complete && img.naturalWidth > 0) {
            const drawW = 330;
            const drawH = (img.naturalHeight / img.naturalWidth) * drawW;
            const ox = (comp.width - drawW) / 2;
            const oy = comp.height - drawH;

            cctx.clearRect(0, 0, comp.width, comp.height);
            cctx.globalCompositeOperation = 'source-over';
            cctx.drawImage(img, ox, oy, drawW, drawH);

            // Apply damage & jagged black destruction ONLY onto castle pixels (source-atop!)
            const upperH = drawH * 0.56;
            const cellW = drawW / 3;
            const cellH = upperH / 3;

            const showCutaway = team === 'player' && turn === 'player' && !isResolvingShot && !winner && introTimer <= 0;

            cctx.globalCompositeOperation = 'source-atop';
            if (showCutaway) {
              // Player's Turn ONLY: Show Cutaway Dark Interior above the wooden hull
              cctx.fillStyle = '#09090b';
              cctx.fillRect(ox, oy, drawW, upperH);
              cctx.fillStyle = '#18181b';
              cctx.fillRect(ox + 26, oy + upperH * 0.28, drawW - 52, upperH * 0.72);
            } else {
              // Firing / Enemy Turn (and Enemy Castle): Show normal exterior + jagged holes for broken walls!
              for (const b of blocks) {
                if (b.owner !== team) continue;
                const dx = ox + b.col * cellW;
                const dy = oy + (2 - b.row) * cellH;
                if (!b.alive) {
                  cctx.fillStyle = '#09090b';
                  drawJaggedBlastMask(cctx, dx, dy, cellW, cellH, b.col * 7 + b.row * 13 + 3);
                } else if (b.hp < b.maxHp) {
                  const dmgRatio = 1 - b.hp / b.maxHp;
                  cctx.fillStyle = 'rgba(15, 23, 42, ' + (0.42 * dmgRatio).toFixed(2) + ')';
                  cctx.fillRect(dx, dy, cellW, cellH);
                }
              }
            }
            cctx.globalCompositeOperation = 'source-over';

            // Blit full composited castle (keeps 100% original PNG tyre artwork!)
            const moveBob = (team === 'player' && moveDir !== 0) ? Math.abs(Math.sin(wheelSpin * 1.8)) * 2.2 : 0;
            ctx.drawImage(comp, -comp.width / 2, -comp.height + 6 - moveBob);

            // Spin the actual PNG bronze gears in-place while rolling (zero fake UI!)
            if (team === 'player') {
              const roll = introTimer > 0 ? -introTimer * 8 : wheelSpin;
              const img = playerCastleImg;
              const gearSpots = [
                { cx: -104, cy: -22, r: 12 },
                { cx: -64,  cy: -24, r: 13 },
                { cx: 64,   cy: -24, r: 13 },
                { cx: 104,  cy: -22, r: 12 },
              ];
              for (const g of gearSpots) {
                const srcX = ((g.cx + drawW / 2) / drawW) * img.naturalWidth;
                const srcY = ((drawH + g.cy - 6) / drawH) * img.naturalHeight;
                const srcR = (g.r / drawW) * img.naturalWidth;
                ctx.save();
                ctx.translate(g.cx, g.cy - moveBob);
                ctx.beginPath();
                ctx.arc(0, 0, g.r, 0, Math.PI * 2);
                ctx.clip();
                ctx.rotate(roll * 1.6);
                ctx.drawImage(
                  img,
                  srcX - srcR, srcY - srcR, srcR * 2, srcR * 2,
                  -g.r, -g.r, g.r * 2, g.r * 2
                );
                ctx.restore();
              }
            }

            // Draw wooden room platforms + crew characters INSIDE cutaway rooms!
            for (const u of crewUnits) {
              if (!u.alive || u.owner !== team) continue;
              const coverWall = blocks.find((b) => b.owner === team && b.col === u.col && b.row === u.row);
              // Player crew is visible ONLY during player's turn cutaway; Enemy crew ONLY after its wall breaks!
              if (team === 'player' && !showCutaway) continue;
              if (team === 'enemy' && coverWall && coverWall.alive) continue;

              const ux = -drawW / 2 + (u.col + 0.5) * cellW;
              const uy = -drawH + 6 + (2 - u.row + 0.62) * cellH;
              const isSelected = team === 'player' && u.ammo === selectedAmmo;

              // Small wooden platform shelf inside the room
              ctx.fillStyle = isSelected ? '#ca8a04' : '#854d0e';
              ctx.strokeStyle = isSelected ? '#fef08a' : '#0f172a';
              ctx.lineWidth = 2.5;
              roundRectPath(ctx, ux - 28, uy + 14, 56, 9, 3);
              ctx.fill(); ctx.stroke();

              // Draw stylized chibi crew character sprite standing on the shelf
              const bob = Math.sin(nowSec * 4 + u.col * 2) * 2;
              const cImg = crewImages[u.ammo];
              if (cImg && cImg.complete && cImg.naturalWidth > 0) {
                const spriteSize = 48;
                ctx.save();
                ctx.translate(ux, uy + 15 + bob);
                if (team === 'enemy') ctx.scale(-1, 1);
                ctx.drawImage(cImg, -spriteSize / 2, -spriteSize, spriteSize, spriteSize);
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

              // Power label on player's turn so player can choose based on power
              if (team === 'player' && ammoConfigs && ammoConfigs[u.ammo]) {
                const pwrLabel = u.ammo === 'archer' ? '3x34' : String(ammoConfigs[u.ammo].damage);
                ctx.font = '900 10px system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = isSelected ? '#fef08a' : '#cbd5e1';
                ctx.fillText('⚔' + pwrLabel, ux, uy + 33);
              }

              // White downward arrow over active player shooter
              if (isSelected) {
                const arrowY = uy - 44 + Math.sin(nowSec * 6) * 4;
                ctx.fillStyle = '#ffffff';
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(ux - 6, arrowY - 6);
                ctx.lineTo(ux + 6, arrowY - 6);
                ctx.lineTo(ux, arrowY + 4);
                ctx.closePath();
                ctx.fill(); ctx.stroke();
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

            // Draw clean mini HP bars ONLY for damaged living blocks when exterior is shown
            if (!showCutaway) {
              for (const b of blocks) {
                if (!b.alive || b.owner !== team || b.hp >= b.maxHp) continue;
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
        drawCastleSprite(playerX - introOffset, playerRock, 'player', playerShieldActive);
        drawCastleSprite(enemyX + introOffset, enemyRock, 'enemy', enemyShieldActive);

        // 5. Tapered Aiming Cone + Trajectory Dots (exact match with fired projectile!)
        if (isAiming && turn === 'player' && !isResolvingShot && ammoConfigs) {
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

        // 6. Smoke Trails
        for (let i = trails.length - 1; i >= 0; i--) {
          const tr = trails[i];
          tr.life -= dt;
          if (tr.life <= 0) { trails.splice(i, 1); continue; }
          ctx.save();
          ctx.globalAlpha = tr.life * 1.6;
          ctx.fillStyle = tr.color;
          ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r * (tr.life * 2), 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }

        // 7. Styled Projectiles (Rockets, Arrows, Cannonballs, Magic Orbs)
        for (const p of projectiles) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.atan2(p.vy, p.vx));
          if (p.cfg.id === 'goblin_bomber') {
            // Red-tipped rocket with fins
            ctx.fillStyle = '#94a3b8';
            ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3;
            roundRectPath(ctx, -18, -8, 24, 16, 4); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#ef4444';
            ctx.beginPath(); ctx.moveTo(6, -9); ctx.lineTo(22, 0); ctx.lineTo(6, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
          } else if (p.cfg.id === 'archer') {
            // Arrow
            ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(14, 0); ctx.stroke();
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(20, 0); ctx.lineTo(10, 6); ctx.closePath(); ctx.fill();
          } else {
            ctx.fillStyle = p.cfg.color;
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
          ctx.restore();
        }

        // 8. Debris
        for (let i = debris.length - 1; i >= 0; i--) {
          const d = debris[i];
          d.life -= dt;
          if (d.life <= 0) { debris.splice(i, 1); continue; }
          d.vy += GRAVITY * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          const debrisGround = getGroundY(d.x);
          if (d.y > debrisGround - d.size / 2) { d.y = debrisGround - d.size / 2; d.vy *= -0.35; d.vx *= 0.7; }
          d.rot += d.vrot * dt;
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(d.rot);
          ctx.fillStyle = d.color;
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.fillRect(-d.size / 2, -d.size / 2, d.size, d.size);
          ctx.strokeRect(-d.size / 2, -d.size / 2, d.size, d.size);
          ctx.restore();
        }

        // 9. Spiky Starburst + Smoke Explosions (Image 4 style)
        for (let i = explosions.length - 1; i >= 0; i--) {
          const ex = explosions[i];
          ex.life -= dt * 2.2;
          if (ex.life <= 0) { explosions.splice(i, 1); continue; }
          const r = (1 - ex.life * 0.45) * ex.maxR;
          ctx.save();
          ctx.globalAlpha = Math.min(1, ex.life * 1.15);
          // Dark smoke cloud
          ctx.fillStyle = 'rgba(30, 27, 45, 0.72)';
          ctx.beginPath(); ctx.arc(ex.x, ex.y, r * 0.85, 0, Math.PI * 2); ctx.fill();
          // Spiky starburst rays
          ctx.fillStyle = '#fb923c';
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          const spikes = 12;
          for (let s = 0; s < spikes * 2; s++) {
            const ang = (s * Math.PI) / spikes;
            const rad = s % 2 === 0 ? r * 1.15 : r * 0.42;
            const px = ex.x + Math.cos(ang) * rad;
            const py = ex.y + Math.sin(ang) * rad;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Expanding white shockwave ring (matching video!)
          ctx.strokeStyle = 'rgba(255, 255, 255, ' + (ex.life * 0.9).toFixed(2) + ')';
          ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(ex.x, ex.y, r * 1.25, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }

        // 10. Floating Damage Numbers
        for (let i = floatingTexts.length - 1; i >= 0; i--) {
          const ft = floatingTexts[i];
          ft.life -= dt;
          ft.y -= dt * 55;
          if (ft.life <= 0) { floatingTexts.splice(i, 1); continue; }
          ctx.save();
          ctx.globalAlpha = Math.min(1, ft.life * 2);
          ctx.font = '900 32px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 6;
          ctx.strokeStyle = '#0f172a';
          ctx.strokeText(ft.text, ft.x, ft.y);
          ctx.fillStyle = ft.color;
          ctx.fillText(ft.text, ft.x, ft.y);
          ctx.restore();
        }

        ctx.restore();
      }

      postToRN({ type: 'ENGINE_READY' });
      requestAnimationFrame(animate);
    })();
  </script>
</body>
</html>`;
