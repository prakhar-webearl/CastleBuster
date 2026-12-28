/**
 * Blasts, smoke, trails and other hit effects of the battle engine (engineHtml.ts drops this
 * text into its script, so it uses the engine's own variables: ctx, trails, sparks, debris ...).
 *
 * Fire and smoke are made of rolling puffs: a handful of small cloud pictures is worked out from
 * noise once, coloured by heat (white, yellow, orange, dark red, soot) and then just copied.
 * What a hit looks like follows what the hero throws: a water bag splashes, a pot of sand
 * bursts into dust, magic glows in its own colour, and only fire makes fire.
 */
export const BATTLE_FX = String.raw`
      // ---------- Hit effects ----------
      // What each hero's object does when it lands. Not listed: a solid object ('knock').
      const FX_KIND = {
        goblin_bomber: 'fire', pyro_drake: 'fire', crystal_breaker: 'fire', lava_forged: 'fire',
        frost_wastelander: 'fire', plasma_gunner: 'fire', wardrum_bruiser: 'fire',
        lava_golem: 'lava', molten_caster: 'lava', magma_blaster: 'lava',
        pumpkin_scarecrow: 'pumpkin', snail_warrior: 'hex',
        wizard: 'arcane', serpent_harpy: 'arcane', amethyst_mage: 'crystal',
        sea_witch: 'jelly', mummy_pharaoh: 'curse', cactus_gunslinger: 'spike',
        dune_stalker: 'sand', water_keeper: 'water', kraken_corsair: 'water', kraken_surge: 'water',
        lurefin_siren: 'water', frost_golem: 'ice', venomfin_reaver: 'acid',
      };
      // Solid objects that carry something: a little of it comes off where they hit.
      const FX_ACCENT = {
        harpy_warrior: 'storm', mantis_blade: 'leaf', scorpion_queen: 'venom', sea_queen: 'drops',
        ice_pickaxer: 'chips', crystal_miner: 'gems', scrap_cleaver: 'embers', steam_juggernaut: 'embers',
      };
      // These fire a gun, so only these get a flash and smoke at the barrel.
      const FX_GUN = { arctic_harpooner: 1, crystal_breaker: 1, lava_forged: 1, magma_blaster: 1 };
      const fxKind = (cfg) => (!cfg ? 'fire' : cfg.cannon || cfg.meteor ? 'fire' : FX_KIND[cfg.id] || 'knock');
      let blastKind = 'fire'; // of the hit being worked out now: walls it breaks burst the same way

      // Heat to colour, hottest first; 'cloud' ones are lit from above instead.
      const FX_PAL = {
        fire:   [[1, 255, 251, 226], [0.8, 255, 220, 104], [0.6, 253, 150, 36], [0.4, 214, 68, 14], [0.2, 104, 32, 18], [0, 48, 38, 36]],
        lava:   [[1, 255, 246, 190], [0.8, 255, 190, 60], [0.6, 246, 110, 18], [0.4, 184, 40, 10], [0.2, 78, 24, 16], [0, 38, 30, 30]],
        arcane: [[1, 255, 246, 255], [0.8, 247, 190, 255], [0.6, 217, 92, 245], [0.4, 139, 38, 214], [0.2, 70, 22, 128], [0, 40, 24, 74]],
        hex:    [[1, 255, 244, 214], [0.8, 255, 170, 92], [0.6, 226, 62, 128], [0.4, 140, 24, 150], [0.2, 62, 16, 92], [0, 32, 16, 48]],
        curse:  [[1, 246, 255, 224], [0.8, 196, 255, 120], [0.6, 74, 222, 96], [0.4, 22, 146, 74], [0.2, 12, 76, 54], [0, 16, 42, 40]],
        ice:    [[1, 255, 255, 255], [0.8, 226, 246, 255], [0.6, 168, 224, 252], [0.4, 104, 184, 236], [0.2, 92, 152, 206], [0, 120, 160, 200]],
        foam:   [[1, 255, 255, 255], [0.8, 232, 251, 255], [0.6, 170, 232, 246], [0.4, 92, 194, 226], [0.2, 56, 150, 200], [0, 70, 140, 180]],
      };
      const FX_CLOUD = {
        soot: 'rgba(74,68,66,0.9)', violet: 'rgba(92,62,128,0.8)', green: 'rgba(58,104,72,0.8)',
        mist: 'rgba(226,241,252,0.75)', sand: 'rgba(214,172,104,0.95)', pulp: 'rgba(122,170,58,0.95)', steam: 'rgba(236,240,244,0.7)',
      };
      const FX_N = 72; // px, side of a cloud picture
      const FX_STEPS = 8; // ages of a puff, from fresh to nearly gone
      let fxShape = null; // [density, light, soft density, soft light] of the three cloud shapes
      function fxShapes() {
        if (fxShape) return fxShape;
        const hash = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
        const noise = (x, y, s) => {
          const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
          const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
          const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
          return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
        };
        fxShape = [1, 2, 3].map((seed) => {
          const D = new Float32Array(FX_N * FX_N), L = new Float32Array(FX_N * FX_N);
          for (let y = 0; y < FX_N; y++) for (let x = 0; x < FX_N; x++) {
            const u = (x + 0.5) / FX_N * 2 - 1, v = (y + 0.5) / FX_N * 2 - 1, r = Math.hypot(u, v);
            let n = 0, amp = 0.55, f = 2.1;
            // (folded noise: round billows with dark creases between them)
            for (let o = 0; o < 3; o++) { n += amp * (1 - Math.abs(noise(u * f + 9, v * f + 9, seed + o * 5) * 2 - 1)); amp *= 0.5; f *= 2.1; }
            D[y * FX_N + x] = Math.max(0, Math.min(1, (1 - r) * 1.5 + (n - 0.62) * 1.15)) * Math.max(0, Math.min(1, (0.98 - r) * 6));
          }
          for (let y = 1; y < FX_N - 1; y++) for (let x = 1; x < FX_N - 1; x++) {
            const i = y * FX_N + x;
            L[i] = Math.max(-1, Math.min(1, (D[i + 1] - D[i - 1] + (D[i + FX_N] - D[i - FX_N]) * 1.6) * 3.2));
          }
          // Smoke and dust: the same kind of cloud, but soft and rounded, without the hard creases.
          const S = new Float32Array(FX_N * FX_N), K = new Float32Array(FX_N * FX_N);
          for (let y = 0; y < FX_N; y++) for (let x = 0; x < FX_N; x++) {
            const u = (x + 0.5) / FX_N * 2 - 1, v = (y + 0.5) / FX_N * 2 - 1, r = Math.hypot(u, v);
            const n = noise(u * 1.9 + 5, v * 1.9 + 5, seed + 30) * 0.68 + noise(u * 4.1 + 5, v * 4.1 + 5, seed + 40) * 0.32;
            S[y * FX_N + x] = Math.max(0, Math.min(1, (1 - r) * 1.35 + (n - 0.55) * 1.1)) * fxStep(1, 0.7, r);
            K[y * FX_N + x] = Math.max(-1, Math.min(1, (n - 0.5) * 1.5 - v * 0.55 - u * 0.25));
          }
          return [D, L, S, K];
        });
        return fxShape;
      }
      // Any css colour to [r, g, b, a].
      const fxRgbCache = {};
      function fxRgb(col) {
        if (fxRgbCache[col]) return fxRgbCache[col];
        const c = document.createElement('canvas').getContext('2d');
        c.fillStyle = '#ffffff';
        c.fillStyle = col;
        const s = String(c.fillStyle);
        const out = s[0] === '#'
          ? [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 1]
          : s.slice(s.indexOf('(') + 1, -1).split(',').map(Number);
        return (fxRgbCache[col] = out);
      }
      const fxCol = (q, a) => 'rgba(' + q[0] + ',' + q[1] + ',' + q[2] + ',' + a + ')';
      const fxStep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); // (b may be the smaller one)
        return t * t * (3 - 2 * t); };
      let fxPuffs = {}; // the ready pictures
      let fxPuffCount = 0;
      // One cloud picture: pal is a name in FX_PAL / FX_CLOUD or any css colour (a cloud of it).
      function fxPuff(pal, shape, step) {
        const key = pal + '|' + shape + '|' + step;
        if (fxPuffs[key]) return fxPuffs[key];
        if (fxPuffCount > 420) { fxPuffs = {}; fxPuffCount = 0; } // (many arenas in one sitting)
        const hot = FX_PAL[pal], [D, L] = hot ? fxShapes()[shape] : fxShapes()[shape].slice(2), q = step / (FX_STEPS - 1);
        const base = hot ? null : fxRgb(FX_CLOUD[pal] || pal);
        const c = document.createElement('canvas');
        c.width = c.height = FX_N;
        const g = c.getContext('2d'), im = g.createImageData(FX_N, FX_N), px = im.data;
        for (let i = 0; i < D.length; i++) {
          const d = D[i];
          if (d <= 0.01) continue;
          const o = i * 4;
          if (hot) {
            const heat = Math.max(0, Math.min(1, d * 0.75 + 0.5 - q * 1.15 + L[i] * 0.16));
            let k = 1;
            while (k < hot.length - 1 && heat < hot[k][0]) k++;
            const A = hot[k - 1], B = hot[k], t = Math.max(0, Math.min(1, (heat - B[0]) / (A[0] - B[0])));
            for (let j = 0; j < 3; j++) px[o + j] = B[j + 1] + (A[j + 1] - B[j + 1]) * t;
            px[o + 3] = 255 * fxStep(q * 0.5, q * 0.5 + 0.3, d) * (1 - fxStep(0.62, 1.12, q) * 0.92);
          } else {
            const s = 0.9 + L[i] * 0.2;
            for (let j = 0; j < 3; j++) px[o + j] = Math.max(0, Math.min(255, base[j] * s + (s > 0.9 ? (s - 0.9) * 90 : 0)));
            px[o + 3] = 255 * base[3] * fxStep(q * 0.4, q * 0.4 + 0.62, d) * (1 - q * q * 0.75) * 0.9;
          }
        }
        g.putImageData(im, 0, 0);
        fxPuffCount++;
        return (fxPuffs[key] = c);
      }
      function fxPutPuff(pal, shape, q, x, y, r, rot, alpha) {
        const pic = fxPuff(pal, shape, Math.max(0, Math.min(FX_STEPS - 1, Math.floor(q * FX_STEPS))));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.drawImage(pic, -r, -r, r * 2, r * 2);
        ctx.restore();
      }
      // The pictures a battle needs are made two a frame during its first seconds, so the first
      // blast does not have to stop for them.
      let fxTodo = [];
      const FX_USES = {
        fire: ['fire', 'soot'], lava: ['lava', 'soot'], pumpkin: ['fire', 'violet'], hex: ['hex', 'violet'],
        arcane: ['arcane', 'violet'], crystal: ['arcane', 'violet'], jelly: ['arcane', 'violet'],
        curse: ['curse', 'green'], ice: ['ice', 'mist'], water: ['foam', 'mist'], sand: ['sand'], spike: ['pulp'],
      };
      function fxWarmUp() {
        const pals = new Set();
        for (const u of crewUnits) for (const p of FX_USES[FX_KIND[u.ammo]] || []) pals.add(p);
        fxTodo = [];
        for (const p of pals) for (let v = 0; v < 3; v++) for (let s = 0; s < FX_STEPS; s++) fxTodo.push([p, v, s]);
      }

      // ---- Puffs in the air ----
      let puffs = [];
      const FX_MAX = 110;
      const rnd = (a, b) => a + Math.random() * (b - a);
      // o: r0, r1 (size), life, delay, rise (px/s2 upwards), drag, a (opacity)
      function addPuff(pal, x, y, vx, vy, o) {
        if (puffs.length >= FX_MAX) puffs.shift();
        puffs.push({ pal, x, y, vx, vy, r0: o.r0, r1: o.r1, life: o.life, t: -(o.delay || 0), rise: o.rise || 0, drag: o.drag === undefined ? 3 : o.drag, a: o.a || 1,
          v: Math.floor(Math.random() * 3), rot: Math.random() * 6.28, vr: rnd(-1.2, 1.2), hot: !!FX_PAL[pal] });
      }
      function drawPuffs(dt) {
        for (let k = 0; k < 2 && fxTodo.length; k++) fxPuff(...fxTodo.shift());
        if (!puffs.length) return;
        for (let i = puffs.length - 1; i >= 0; i--) {
          const p = puffs[i];
          p.t += dt;
          if (p.t >= p.life) { puffs.splice(i, 1); continue; }
          if (p.t < 0) continue;
          const slow = Math.exp(-p.drag * dt);
          p.vx *= slow;
          p.vy = p.vy * slow - p.rise * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vr * dt;
        }
        // smoke first, the fire glows through it
        for (const hot of [false, true]) for (const p of puffs) {
          if (p.hot !== hot || p.t < 0) continue;
          const q = p.t / p.life, r = p.r0 + (p.r1 - p.r0) * (1 - Math.pow(1 - q, 3));
          fxPutPuff(p.pal, p.v, q, p.x, p.y, r, p.rot, p.a * Math.min(1, p.t / 0.05 + (hot ? 0.5 : 0)) * Math.min(1, (1 - q) * 3));
        }
      }

      // ---- Small bits ----
      // Drops of a liquid: arcs that fall and are gone at the ground / water.
      function fxDrops(x, y, cols, n, speed, nx, ny, r = 3, spread = 2.4) {
        const floor = getSurfaceY(x) + 3;
        for (let i = 0; i < n; i++) {
          const a = Math.atan2(ny - 0.7, nx) + (Math.random() - 0.5) * spread, sp = speed * rnd(0.35, 1);
          const life = rnd(0.6, 1);
          trails.push({ x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: r * rnd(0.5, 1.2), color: cols[i % cols.length], life, maxLife: life, isDrop: true, floor });
        }
      }
      // Splinters of ice, crystal or a cactus: long pointed bits with a light and a dark side.
      function fxShards(x, y, cols, n, speed, nx, ny, size = 10, slim = 0.32) {
        for (let i = 0; i < n; i++) {
          if (debris.length > 60) debris.shift();
          const a = Math.atan2(ny - 0.35, nx) + (Math.random() - 0.5) * 2.6, sp = speed * rnd(0.4, 1), life = rnd(0.7, 1.3);
          debris.push({ x: x + rnd(-8, 8), y: y + rnd(-8, 8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, rot: a, vrot: rnd(-9, 9), size: size * rnd(0.6, 1.3), slim, shard: cols[(i + 1) % cols.length], color: cols[i % cols.length], life, maxLife: life });
        }
      }
      function fxSparks(x, y, cols, n, speed, nx, ny, spread = 2.4, life = 0.4) {
        for (let i = 0; i < n; i++) {
          if (sparks.length > 120) sparks.shift();
          const a = Math.atan2(ny, nx) + (Math.random() - 0.5) * spread, sp = speed * rnd(0.35, 1), l = life * rnd(0.6, 1.4);
          sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, life: l, maxLife: l, color: cols[i % cols.length] });
        }
      }
      // Glints of magic or frost: they hang in the air, drift up and twinkle.
      function fxGlints(x, y, cols, n, reach, size = 7) {
        for (let i = 0; i < n; i++) {
          if (sparks.length > 120) sparks.shift();
          const a = Math.random() * 6.28, sp = reach * rnd(0.6, 2.2), l = rnd(0.5, 1.15);
          sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: l, maxLife: l, color: cols[i % cols.length], glint: size * rnd(0.5, 1.2), ph: Math.random() * 6 });
        }
      }
      function fxFlash(x, y, r, color, life = 0.14) { trails.push({ x, y, r, color, life, maxLife: life, isFlash: true }); }
      function fxRing(x, y, maxR, color, life = 0.32) { trails.push({ x, y, r: 8, maxR, color, life, maxLife: life, isRing: true }); }
      function fxArcs(x, y, n, reach, col) {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.28 + Math.random(), r = reach * rnd(0.55, 1.1);
          zaps.push({ x0: x, y0: y, x1: x + Math.cos(a) * r, y1: y + Math.sin(a) * r, t: -Math.random() * 0.1, life: rnd(0.14, 0.28), col, thin: 0.6 });
        }
      }
      // A ball of rolling fire (of any palette) with its smoke. n = away from the wall.
      function fxFireball(pal, smoke, x, y, k, nx, ny, small) {
        addPuff(pal, x, y, 0, 0, { r0: 14 * k, r1: 46 * k, life: 0.4, rise: 60 });
        const n = small ? 4 : 11;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.28 + rnd(-0.3, 0.3), sp = rnd(70, 210) * k;
          addPuff(pal, x + Math.cos(a) * 6 * k, y + Math.sin(a) * 6 * k, Math.cos(a) * sp + nx * 70 * k, Math.sin(a) * sp + ny * 40 * k - 20,
            { r0: rnd(8, 13) * k, r1: rnd(24, 38) * k, life: rnd(0.42, 0.78), rise: 130, drag: 4.2 });
        }
        for (let i = 0; i < (small ? 3 : 8); i++) {
          const a = Math.random() * 6.28, sp = rnd(20, 90) * k;
          addPuff(smoke, x + rnd(-12, 12) * k, y + rnd(-10, 10) * k, Math.cos(a) * sp + nx * 30, Math.sin(a) * sp * 0.6 - 20,
            { r0: rnd(12, 18) * k, r1: rnd(34, 56) * k, life: rnd(0.9, 1.6), delay: rnd(0.08, 0.24), rise: 70, drag: 2.4, a: 0.8 });
        }
      }

      // The burst of a hit. k: size (1 = a usual hit); dir: the way the shot flew.
      function fxBlast(kind, x, y, k, dirX, dirY, small) {
        const nx = -dirX, ny = -dirY;
        const some = (n) => Math.max(1, Math.round(small ? n * 0.4 : n));
        if (kind === 'knock') return;
        if (kind === 'fire' || kind === 'lava' || kind === 'pumpkin') {
          fxFlash(x, y, 62 * k, '#ffd27a', 0.13);
          fxFlash(x, y, 92 * k, 'rgba(251,146,60,0.45)', 0.42); // light on the wall
          if (!small) fxRing(x, y, 112 * k, 'rgba(255,244,224,0.75)', 0.26);
          fxFireball(kind === 'lava' ? 'lava' : 'fire', kind === 'pumpkin' ? 'violet' : 'soot', x, y, k, nx, ny, small);
          fxSparks(x, y, ['#fff3c4', '#ffc94d', '#fb8a24'], some(12), 460 * k, nx, ny, 4.4, 0.5);
          if (kind === 'lava') fxDrops(x, y, ['#ffb52e', '#f9731a', '#d9480f'], some(12), 340 * k, nx, ny, 4.6);
          if (kind === 'pumpkin') {
            spawnDebris(x, y, '#ea580c', some(4), nx, -1);
            fxDrops(x, y, ['#fdba74', '#fb923c', '#fef3c7'], some(8), 280 * k, nx, ny, 3.2);
          }
        } else if (kind === 'arcane' || kind === 'crystal' || kind === 'jelly' || kind === 'hex') {
          const pal = kind === 'hex' ? 'hex' : 'arcane';
          const cols = kind === 'hex' ? ['#ffd0a1', '#f472b6', '#a21caf'] : ['#fdf4ff', '#f0abfc', '#c026d3', '#a78bfa'];
          fxFlash(x, y, 60 * k, kind === 'hex' ? '#fda4af' : '#f5d0fe', 0.14);
          fxFlash(x, y, 90 * k, kind === 'hex' ? 'rgba(219,39,119,0.4)' : 'rgba(168,85,247,0.5)', 0.45);
          if (!small) fxRing(x, y, 104 * k, 'rgba(240,171,252,0.8)', 0.34);
          fxFireball(pal, 'violet', x, y, k * 0.92, nx, ny, small);
          fxGlints(x, y, cols, some(16), 60 * k);
          if (kind === 'crystal') fxShards(x, y, ['#d8b4fe', '#9333ea', '#f3e8ff'], some(14), 430 * k, nx, ny, 15, 0.4);
          if (kind === 'jelly') {
            fxArcs(x, y, some(5), 62 * k, '217,70,239');
            fxDrops(x, y, ['#f5d0fe', '#d946ef', '#a855f7'], some(12), 300 * k, nx, ny, 4);
          }
        } else if (kind === 'curse') {
          fxFlash(x, y, 54 * k, '#d9f99d', 0.14);
          fxFlash(x, y, 80 * k, 'rgba(74,222,128,0.4)', 0.42);
          fxFireball('curse', 'green', x, y, k * 0.86, nx, ny, small);
          fxGlints(x, y, ['#ecfccb', '#86efac', '#fde68a'], some(12), 55 * k, 6);
          for (let i = 0; i < some(5); i++) addPuff('sand', x, y, rnd(-90, 90) + nx * 50, rnd(-60, 10), { r0: 8, r1: rnd(20, 30) * k, life: rnd(0.6, 1), drag: 4, a: 0.7 });
        } else if (kind === 'ice') {
          fxFlash(x, y, 56 * k, '#e0f7ff', 0.14);
          for (let i = 0; i < some(9); i++) {
            const a = Math.random() * 6.28, sp = rnd(60, 200) * k;
            addPuff('ice', x, y, Math.cos(a) * sp + nx * 60, Math.sin(a) * sp, { r0: 9 * k, r1: rnd(24, 36) * k, life: rnd(0.35, 0.6), drag: 5 });
          }
          for (let i = 0; i < some(8); i++) addPuff('mist', x + rnd(-20, 20), y + rnd(-14, 14), rnd(-80, 80) + nx * 40, rnd(-30, 30), { r0: 12, r1: rnd(34, 52) * k, life: rnd(0.9, 1.5), delay: 0.05, rise: -14, drag: 2.6, a: 0.75 });
          fxShards(x, y, ['#dff5ff', '#7cc8f0', '#ffffff'], some(18), 480 * k, nx, ny, 13);
          fxGlints(x, y, ['#ffffff', '#bae6fd'], some(10), 60 * k, 6);
        } else if (kind === 'water') {
          const cols = ['#f0fdff', '#a5ecf7', '#4cc3e6', '#2596c9'];
          for (let i = 0; i < some(8); i++) {
            const a = Math.random() * 6.28, sp = rnd(50, 190) * k;
            addPuff('foam', x, y, Math.cos(a) * sp + nx * 80, Math.sin(a) * sp - 30, { r0: 6 * k, r1: rnd(14, 24) * k, life: rnd(0.24, 0.42), rise: -160, drag: 4, a: 0.85 });
          }
          fxDrops(x, y, cols, some(26), 470 * k, nx, ny, 4.6, 3.2);
          fxDrops(x, y, cols, some(24), 330 * k, nx, ny, 2.4, 4.4);
          fxDrops(x + dirX * 10, y, cols, some(10), 90, 0, 1, 3.2, 5); // runs down the wall
          for (let i = 0; i < some(5); i++) addPuff('mist', x + rnd(-16, 16), y, rnd(-50, 50), rnd(-50, -10), { r0: 10, r1: rnd(28, 44) * k, life: rnd(0.6, 1), delay: 0.06, drag: 2.6, a: 0.55 });
        } else if (kind === 'sand') {
          for (let i = 0; i < some(15); i++) {
            const a = Math.random() * 6.28, sp = rnd(40, 260) * k;
            addPuff('sand', x, y, Math.cos(a) * sp + nx * 70, Math.sin(a) * sp * 0.8 - 20, { r0: 9 * k, r1: rnd(28, 54) * k, life: rnd(0.7, 1.5), rise: -22, drag: 4.4, a: 0.95 });
          }
          fxDrops(x, y, ['#f3d9a2', '#d6a35c', '#b07c3a'], some(30), 460 * k, nx, ny, 1.9, 3.4);
          fxShards(x, y, ['#d79a55', '#8f5a2a'], some(6), 330 * k, nx, ny, 11, 0.8); // the pot
        } else if (kind === 'spike') {
          fxFlash(x, y, 34 * k, '#ecfccb', 0.1);
          for (let i = 0; i < some(8); i++) {
            const a = Math.random() * 6.28, sp = rnd(40, 170) * k;
            addPuff('pulp', x, y, Math.cos(a) * sp + nx * 60, Math.sin(a) * sp - 20, { r0: 7 * k, r1: rnd(18, 30) * k, life: rnd(0.35, 0.7), rise: -60, drag: 4.6 });
          }
          fxShards(x, y, ['#d9f99d', '#4d7c0f', '#f7fee7'], some(18), 560 * k, nx, ny, 15, 0.13); // needles
          fxDrops(x, y, ['#a3e635', '#65a30d', '#f87171'], some(10), 280 * k, nx, ny, 3.4);
        } else if (kind === 'acid') {
          fxDrops(x, y, ['#d9f99d', '#a3e635', '#65a30d'], some(16), 320 * k, nx, ny, 4);
        }
      }
      // What comes off a solid object where it bites in.
      function fxAccent(ammoId, x, y, dirX, dirY) {
        const nx = -dirX, ny = -dirY, what = FX_ACCENT[ammoId];
        if (what === 'storm') {
          fxFlash(x, y, 48, '#bfdbfe', 0.14);
          fxArcs(x, y, 7, 72, '96,165,250');
          fxGlints(x, y, ['#eff6ff', '#93c5fd'], 7, 60, 6);
        } else if (what === 'leaf') {
          fxFlash(x, y, 34, '#bbf7d0', 0.1);
          fxShards(x, y, ['#86efac', '#16a34a', '#dcfce7'], 9, 420, nx, ny, 12, 0.22);
        } else if (what === 'venom') {
          for (let i = 0; i < 5; i++) addPuff('arcane', x, y, rnd(-70, 70) + nx * 60, rnd(-70, 30), { r0: 6, r1: rnd(15, 24), life: rnd(0.35, 0.6), rise: 60, drag: 4 });
          fxDrops(x, y, ['#e9d5ff', '#a855f7', '#6b21a8'], 9, 260, nx, ny, 3.2);
        } else if (what === 'drops') fxDrops(x, y, ['#ffffff', '#a5f3fc', '#22b8d6'], 8, 260, nx, ny, 2.8);
        else if (what === 'chips') {
          fxShards(x, y, ['#e0f5ff', '#7cc8f0', '#ffffff'], 10, 380, nx, ny, 10);
          addPuff('mist', x, y, nx * 60, -20, { r0: 8, r1: 30, life: 0.7, a: 0.7 });
        } else if (what === 'gems') {
          fxShards(x, y, ['#d8b4fe', '#9333ea', '#f3e8ff'], 9, 400, nx, ny, 12, 0.4);
          fxGlints(x, y, ['#f5d0fe', '#c084fc'], 5, 50, 6);
        } else if (what === 'embers') fxSparks(x, y, ['#fff3c4', '#ffc94d', '#fb8a24'], 14, 420, nx, ny, 2.2, 0.45);
      }

      // ---- In the air ----
      // The object's wake: a soft streak that narrows to nothing, and a little of what it is made of.
      const FX_WAKE = {
        fire: ['fire', 'soot'], lava: ['lava', 'soot'], pumpkin: ['fire', 'violet'], hex: ['hex', 'violet'],
        arcane: ['arcane'], crystal: ['arcane'], jelly: ['arcane'], curse: ['curse'], ice: ['mist'], sand: ['sand'], acid: ['rgba(150,214,60,0.6)'],
      };
      // Pictures that already carry their own flames need less of a wake.
      function fxWake(p) {
        const kind = fxKind(p.cfg), w = FX_WAKE[kind], k = p.size || 1;
        p.wakeN = (p.wakeN || 0) + 1;
        const bx = p.x - p.vx * 0.016, by = p.y - p.vy * 0.016;
        const drift = { vx: p.vx * 0.12 + rnd(-14, 14), vy: p.vy * 0.12 + rnd(-14, 14) };
        if (p.cfg.id === 'goblin_bomber' && !p.cfg.cannon && !p.cfg.meteor) {
          // a lit fuse: thin smoke and a few sparks, no flames
          if (p.wakeN % 2 === 0) addPuff('soot', bx, by - 12, drift.vx, drift.vy - 10, { r0: 3, r1: 11, life: 0.6, rise: 30, a: 0.6 });
          if (Math.random() < 0.6) fxSparks(p.x, p.y - 14, ['#fff3c4', '#ffb02e'], 1, 120, 0, -1, 5, 0.25);
          return;
        }
        if (kind === 'water') { if (p.wakeN % 2 === 0) fxDrops(bx, by, ['#e0fbff', '#7dd8f0', '#2fa9d6'], 1, 60, 0, 1, 3, 5); return; }
        if (!w) return;
        if (p.wakeN % 2 === 0) addPuff(w[0], bx + rnd(-4, 4), by + rnd(-4, 4), drift.vx, drift.vy, { r0: 9 * k, r1: (FX_PAL[w[0]] ? 5 : 15) * k, life: FX_PAL[w[0]] ? 0.28 : 0.5, a: 0.75, rise: FX_PAL[w[0]] ? 40 : 0 });
        if (w[1] && p.wakeN % 4 === 0) addPuff(w[1], bx, by, drift.vx, drift.vy - 8, { r0: 6 * k, r1: 18 * k, life: 0.75, delay: 0.1, rise: 40, a: 0.5 });
        if ((kind === 'arcane' || kind === 'crystal' || kind === 'ice' || kind === 'curse') && p.wakeN % 5 === 0) fxGlints(bx, by, [p.cfg.trailColor, '#ffffff'], 1, 12, 6);
        if ((kind === 'fire' || kind === 'lava') && p.wakeN % 5 === 0) fxSparks(bx, by, ['#ffd98a', '#fb8a24'], 1, 60, 0, 1, 6, 0.35);
      }
      const FX_TAIL = 15; // points kept behind a shot
      function fxTail(p) {
        // (pieces of a split shot start as copies: each keeps its own tail)
        if (p.tailOf !== p) { p.tailOf = p; p.tail = []; }
        const last = p.tail[p.tail.length - 1];
        if (last && Math.hypot(last.x - p.x, last.y - p.y) > 260) p.tail = [];
        p.tail.push({ x: p.x, y: p.y });
        if (p.tail.length > FX_TAIL) p.tail.shift();
      }
      function drawTail(p) {
        const T = p.tailOf === p ? p.tail : null;
        if (!T || T.length < 3 || p.strike || p.age < 0.08) return;
        const solid = fxKind(p.cfg) === 'knock', col = solid ? [255, 255, 255] : fxRgb(p.cfg.trailColor);
        const wide = (solid ? 7 : 12) * (p.size || 1), n = T.length, up = [], dn = [];
        for (let i = 0; i < n; i++) {
          const a = T[Math.max(0, i - 1)], b = T[Math.min(n - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const w = wide * Math.pow(i / (n - 1), 1.4), ox = -(b.y - a.y) / l * w, oy = (b.x - a.x) / l * w;
          up.push([T[i].x + ox, T[i].y + oy]);
          dn.push([T[i].x - ox, T[i].y - oy]);
        }
        const g = ctx.createLinearGradient(T[0].x, T[0].y, T[n - 1].x, T[n - 1].y);
        g.addColorStop(0, fxCol(col, 0));
        g.addColorStop(1, fxCol(col, solid ? 0.34 : 0.6));
        ctx.save();
        ctx.fillStyle = g;
        ctx.beginPath();
        up.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
        for (let i = n - 1; i >= 0; i--) ctx.lineTo(dn[i][0], dn[i][1]);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      function fxGlow(col) {
        const q = fxRgb(col);
        return sprite('glow' + col, 64, 64, 32, 32, (g) => {
          const fg = g.createRadialGradient(0, 0, 0, 0, 0, 32);
          fg.addColorStop(0, fxCol(q, 0.9));
          fg.addColorStop(0.4, fxCol(q, 0.35));
          fg.addColorStop(1, fxCol(q, 0));
          g.fillStyle = fg;
          g.fillRect(-32, -32, 64, 64);
        }, 2);
      }
      // A four-pointed glint.
      function fxStar(col) {
        const q = fxRgb(col);
        return sprite('star' + col, 32, 32, 16, 16, (g) => {
          const fg = g.createRadialGradient(0, 0, 0, 0, 0, 15);
          fg.addColorStop(0, '#ffffff');
          fg.addColorStop(0.35, fxCol(q, 1));
          fg.addColorStop(1, fxCol(q, 0.15));
          g.fillStyle = fg;
          g.beginPath();
          for (let i = 0; i < 8; i++) {
            const r = i % 2 ? 3 : 15, a = (i * Math.PI) / 4;
            g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
          }
          g.closePath();
          g.fill();
        }, 2);
      }
      // A soft wave of pressure: thin at its front, fading inwards.
      function fxRingPic(col) {
        const q = fxRgb(col);
        return sprite('ring' + col, 96, 96, 48, 48, (g) => {
          const fg = g.createRadialGradient(0, 0, 30, 0, 0, 48);
          fg.addColorStop(0, fxCol(q, 0));
          fg.addColorStop(0.55, fxCol(q, 0.16 * q[3]));
          fg.addColorStop(0.86, fxCol(q, q[3]));
          fg.addColorStop(1, fxCol(q, 0));
          g.fillStyle = fg;
          g.fillRect(-48, -48, 96, 96);
        }, 2);
      }

      // The object leaves the hand (or the barrel).
      function spawnMuzzleBlast(x, y, dirX, angleRad, ammoId) {
        const ux = Math.cos(angleRad) * dirX, uy = -Math.sin(angleRad), kind = FX_KIND[ammoId] || 'knock';
        const fx = x + ux * 18, fy = y + uy * 18;
        if (FX_GUN[ammoId]) {
          trails.push({ x, y, ang: Math.atan2(uy, ux), len: 58, wid: 20, life: 0.12, maxLife: 0.12, isCone: true });
          fxSparks(fx, fy, ['#fff3c4', '#ffc94d', '#fb8a24'], 7, 420, ux, uy, 0.7, 0.25);
          for (let i = 0; i < 5; i++) addPuff('steam', fx, fy, ux * rnd(40, 150) + rnd(-20, 20), uy * rnd(40, 150) - 10, { r0: 5, r1: rnd(14, 24), life: rnd(0.45, 0.8), rise: 30, a: 0.7 });
          return;
        }
        if (kind === 'water') { fxDrops(fx, fy, ['#e0fbff', '#7dd8f0', '#2fa9d6'], 7, 170, ux, uy, 2.8, 1.6); return; }
        const w = FX_WAKE[kind];
        if (w && ammoId !== 'goblin_bomber') {
          fxFlash(fx, fy, 30, fxCol(fxRgb(ammoConfigs[ammoId] ? ammoConfigs[ammoId].trailColor : '#fde68a'), 0.7), 0.14);
          for (let i = 0; i < 4; i++) addPuff(w[0], fx, fy, ux * rnd(40, 170), uy * rnd(40, 170), { r0: 6, r1: rnd(10, 18), life: rnd(0.25, 0.45), rise: 40, a: 0.85 });
          return;
        }
        // thrown by hand: just the air it moves
        for (let i = 0; i < 3; i++) addPuff('steam', x, y + rnd(-5, 5), ux * rnd(30, 90), uy * rnd(30, 90), { r0: 4, r1: rnd(11, 17), life: rnd(0.3, 0.5), a: 0.38 });
      }
`;
