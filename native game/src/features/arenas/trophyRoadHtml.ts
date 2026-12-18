import arenasConfig from './arenasConfig.json';
import { COIN_ICON_DATA_URI, GEM_ICON_DATA_URI, TROPHY_ICON_DATA_URI, WOOD_ICON_DATA_URI } from '../../game/iconDataUris';

const ARENAS_JSON = JSON.stringify(arenasConfig.arenas);
const HARBOR_JSON = JSON.stringify(arenasConfig.harbor);

export const TROPHY_ROAD_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Trophy Road</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; user-select: none; -webkit-user-select: none; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: #0b1220; touch-action: none; }
    canvas { display: block; width: 100%; height: 100%; }
  </style>
</head>
<body>
  <canvas id="road"></canvas>
  <script>
    (function () {
      // Replaced on SYNC_ROAD with the arenas of the main level being shown.
      let ARENAS = ${ARENAS_JSON};
      let HARBOR = ${HARBOR_JSON};
      const HERO_UNLOCK_LABELS = {
        venomfin_reaver: 'VENOMFIN REAVER',
        kraken_corsair: 'KRAKEN CORSAIR',
        lurefin_siren: 'LUREFIN SIREN',
        scrap_raider: 'SCRAP RAIDER',
        frost_wastelander: 'FROST WASTELANDER',
        crystal_breaker: 'CRYSTAL BREAKER',
        lava_forged: 'LAVA FORGED',
        wasteland_chief: 'WASTELAND CHIEF',
        ice_pickaxer: 'ICE PICKAXER',
        arctic_harpooner: 'ARCTIC HARPOONER',
        frost_brawler: 'FROST BRAWLER',
        steam_juggernaut: 'STEAM JUGGERNAUT',
        drill_miner: 'DRILL MINER',
        crystal_miner: 'CRYSTAL MINER',
        sonic_striker: 'SONIC STRIKER',
        iron_bastion: 'IRON BASTION',
        plasma_gunner: 'PLASMA GUNNER',
        amethyst_mage: 'AMETHYST MAGE',
        scrap_cleaver: 'SCRAP CLEAVER',
        chain_hooker: 'CHAIN HOOKER',
        magma_blaster: 'MAGMA BLASTER',
        forge_hammer: 'FORGE HAMMER',
        molten_caster: 'MOLTEN CASTER',
        crome_prophet: 'CHROME PROPHET',
        dune_stalker: 'DUNE STALKER',
        water_keeper: 'WATER KEEPER',
        magnet_scavenger: 'MAGNET SCAVENGER',
        wardrum_bruiser: 'WAR-DRUM BRUISER',
      };

      const SECTION_W = 680;
      let TOTAL_W = ARENAS.length * SECTION_W + 680;

      // ---------- Mad Max map: one painted picture per theme ----------
      // Each picture repeats along the road as-is: its painted road line joins itself end to end.
      // On top, its scenery (sky, trees, trucks) repeats on a shorter loop whose seam is cross-faded,
      // so no join shows. Where the theme changes, the two pictures fade into each other. Every
      // picture has the same painted road line near the bottom (MM.path), and the road follows it.
      let MM = null; // { aspect, path } once the app sends it
      let mmSpans = []; // [{ key, x0, x1 }] one per theme, in world x
      const MM_FADE = 140;
      function mmOn() { return !!MM && ARENAS.length > 0 && ARENAS[0].id >= 29; }

      // ---------- Arena (castle) map: one painted picture per arena ----------
      // Picture i spans its arena plus CP_FADE/2 on each side; it fades in over the previous one
      // across that overlap. Every picture's road ends flat at CP.edgeY, so the joins line up.
      let CP = null; // { aspect, edgeY, paths } once the app sends it
      const CP_FADE = 140;
      const cpFaded = {}; // theme -> canvas with its left edge faded out (built once)
      function cpOn() { return !!CP && ARENAS.length > 0 && ARENAS[0].id < 29; }
      function picOn() { return mmOn() || cpOn(); }
      function cpKey(i) {
        if (i <= 0 && CP.paths.jungle_start) return 'jungle_start'; // where the road begins
        const a = i < ARENAS.length ? ARENAS[Math.max(0, i)] : ARENAS[ARENAS.length - 1];
        const k = themeOf(a).bgKey;
        return CP.paths[k] ? k : 'jungle';
      }
      // world x of picture i's left edge: the first one starts right at the map's start,
      // so its castle and the road's beginning are on screen
      function cpLeft(i) {
        return i <= 0 ? 0 : i * SECTION_W - CP_FADE / 2;
      }
      function cpGeom(H) {
        const PW = SECTION_W + CP_FADE;
        const Hi = PW / CP.aspect;
        const low = CP.low || (CP.low = Math.max.apply(null, Object.values(CP.paths).map((p) => Math.max.apply(null, p))));
        const oy = H - 62 - 16 - low * Hi;
        return { PW: PW, Hi: Hi, oy: oy };
      }
      function cpRoadY(wx, H) {
        const g = cpGeom(H);
        const i = Math.max(0, Math.min(ARENAS.length, Math.floor(wx / SECTION_W)));
        const path = CP.paths[cpKey(i)];
        const u = (wx - cpLeft(i)) / g.PW;
        const n = path.length;
        const f = Math.max(0, Math.min(1, u)) * (n - 1);
        const i0 = Math.floor(f);
        const t = f - i0;
        return g.oy + (path[i0] * (1 - t) + path[Math.min(n - 1, i0 + 1)] * t) * g.Hi;
      }
      function cpFadedImg(key, img) {
        if (cpFaded[key]) return cpFaded[key];
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const x = c.getContext('2d');
        x.drawImage(img, 0, 0);
        // one gradient over the whole picture: see-through at the left edge, solid from CP_FADE on
        // (a single pass, so there is no seam where the fade ends)
        const f = CP_FADE / (SECTION_W + CP_FADE);
        const gr = x.createLinearGradient(0, 0, c.width, 0);
        gr.addColorStop(0, 'rgba(0,0,0,0)');
        gr.addColorStop(f * 0.5, 'rgba(0,0,0,0.5)');
        gr.addColorStop(f, 'rgba(0,0,0,1)');
        gr.addColorStop(1, 'rgba(0,0,0,1)');
        x.globalCompositeOperation = 'destination-in';
        x.fillStyle = gr;
        x.fillRect(0, 0, c.width, c.height);
        x.globalCompositeOperation = 'source-over';
        cpFaded[key] = c;
        return c;
      }
      function drawArenaPictures(W, H, firstIdx, lastIdx) {
        const g = cpGeom(H);
        for (let i = firstIdx; i <= Math.min(lastIdx, ARENAS.length); i++) {
          const key = cpKey(i);
          const img = bgImgs['cp_' + key];
          if (!img || !img.complete || !img.naturalWidth) continue;
          const src = i === firstIdx ? img : cpFadedImg(key, img);
          const sx = Math.floor(cpLeft(i) - scrollX);
          const w = Math.ceil(g.PW);
          const sw = src.width || src.naturalWidth;
          const sh = src.height || src.naturalHeight;
          ctx.drawImage(src, sx, g.oy, w, g.Hi);
          // above the picture: its top rows stretched up; below it: its bottom rows stretched down
          if (g.oy > 0) ctx.drawImage(src, 0, 0, sw, 2, sx, 0, w, g.oy + 1);
          if (g.oy + g.Hi < H) ctx.drawImage(src, 0, sh - 2, sw, 2, sx, g.oy + g.Hi - 1, w, H - (g.oy + g.Hi) + 1);
        }
      }
      function mmLayout() {
        mmSpans = [];
        if (!mmOn()) return;
        let cur = null;
        for (let i = 0; i < ARENAS.length; i++) {
          const key = themeOf(ARENAS[i]).bgKey;
          if (!cur || cur.key !== key) {
            cur = { key: key, x0: i * SECTION_W, x1: (i + 1) * SECTION_W };
            mmSpans.push(cur);
          } else cur.x1 = (i + 1) * SECTION_W;
        }
        if (mmSpans.length) mmSpans[mmSpans.length - 1].x1 = TOTAL_W + 4000;
      }
      // picture size on screen: full height, lifted so its road sits above the bottom progress bar
      function mmGeom(H) {
        const Hi = H;
        const Wi = Hi * MM.aspect;
        // the road's lowest dip stays clear of the progress bar (62px) at the bottom
        const low = MM.low || (MM.low = Math.max.apply(null, MM.path));
        const oy = Math.min(0, H - 62 - 16 - low * Hi);
        return { Hi: Hi, Wi: Wi, oy: oy };
      }
      function mmRoadY(wx, H) {
        const g = mmGeom(H);
        const k = Math.floor(wx / g.Wi);
        const u = (wx - k * g.Wi) / g.Wi;
        const n = MM.path.length;
        const f = Math.max(0, Math.min(1, u)) * (n - 1);
        const i0 = Math.floor(f);
        const t = f - i0;
        const v = MM.path[i0] * (1 - t) + MM.path[Math.min(n - 1, i0 + 1)] * t;
        return g.oy + v * g.Hi;
      }
      // one theme's picture between world x a..b, at this opacity: the full picture, then its scenery loop
      function mmDrawRange(key, a, b, alpha, H, c) {
        c = c || ctx;
        const img = bgImgs['mm_' + key];
        if (!img || !img.complete || !img.naturalWidth || b <= a) return;
        const sky = bgImgs['mmsky_' + key];
        const g = mmGeom(H);
        c.save();
        c.globalAlpha = alpha;
        c.beginPath();
        c.rect(Math.floor(a - scrollX), 0, Math.ceil(b - a) + 1, H);
        c.clip();
        for (let k = Math.floor(a / g.Wi); k * g.Wi < b; k++) {
          const sx = Math.floor(k * g.Wi - scrollX);
          const w = Math.ceil(g.Wi) + 2;
          // source inset 1px: smoothing never mixes in the see-through edge, so no line at the joins
          c.drawImage(img, 1, 0, img.naturalWidth - 2, img.naturalHeight, sx - 1, g.oy, w, g.Hi);
          // below the picture (under the progress bar): its bottom row stretched down
          if (g.oy + g.Hi < H) {
            c.drawImage(img, 1, img.naturalHeight - 2, img.naturalWidth - 2, 2, sx - 1, g.oy + g.Hi - 1, w, H - (g.oy + g.Hi) + 1);
          }
        }
        if (sky && sky.complete && sky.naturalWidth) {
          const pw = g.Wi * MM.skyPeriod;
          const sh = g.Hi * MM.skyHeight;
          for (let k = Math.floor(a / pw); k * pw < b; k++) {
            c.drawImage(sky, 1, 0, sky.naturalWidth - 2, sky.naturalHeight, Math.floor(k * pw - scrollX) - 1, g.oy, Math.ceil(pw) + 2, sh);
          }
        }
        c.restore();
      }
      // the next theme is painted on its own layer, then faded in with one smooth gradient
      let mmLayer = null;
      function drawMadMaxBackdrop(W, H) {
        ctx.fillStyle = '#2A2018';
        ctx.fillRect(0, 0, W, H);
        const v0 = scrollX - 2;
        const v1 = scrollX + W + 2;
        const half = MM_FADE / 2;
        for (let j = 0; j < mmSpans.length; j++) {
          const sp = mmSpans[j];
          const a = j === 0 ? -4000 : sp.x0 + half;
          const nx = mmSpans[j + 1];
          // each theme runs through its fade zone; the next one is laid over it there
          const b = nx ? sp.x1 + half : sp.x1;
          mmDrawRange(sp.key, Math.max(a, v0), Math.min(b, v1), 1, H);
          if (!nx) continue;
          const f0 = sp.x1 - half;
          const f1 = sp.x1 + half;
          if (f1 < v0 || f0 > v1) continue;
          const dpr = window.devicePixelRatio || 1;
          if (!mmLayer) mmLayer = document.createElement('canvas');
          const pw = Math.round(W * dpr);
          const ph = Math.round(H * dpr);
          if (mmLayer.width !== pw || mmLayer.height !== ph) {
            mmLayer.width = pw;
            mmLayer.height = ph;
          }
          const lc = mmLayer.getContext('2d');
          lc.setTransform(1, 0, 0, 1, 0, 0);
          lc.clearRect(0, 0, pw, ph);
          lc.setTransform(dpr, 0, 0, dpr, 0, 0);
          lc.globalCompositeOperation = 'source-over';
          mmDrawRange(nx.key, Math.max(f0, v0), Math.min(f1, v1), 1, H, lc);
          const g = lc.createLinearGradient(f0 - scrollX, 0, f1 - scrollX, 0);
          g.addColorStop(0, 'rgba(0,0,0,0)');
          g.addColorStop(0.5, 'rgba(0,0,0,0.5)');
          g.addColorStop(1, 'rgba(0,0,0,1)');
          lc.globalCompositeOperation = 'destination-in';
          lc.fillStyle = g;
          lc.fillRect(0, 0, W, H);
          lc.globalCompositeOperation = 'source-over';
          ctx.drawImage(mmLayer, 0, 0, W, H);
        }
      }
      const THEME_CYCLE = ['jungle', 'desert', 'snow', 'lava', 'jungle', 'crystal', 'desert', 'lava'];
      const MADMAX_KEYS = ['madmax_jungle', 'madmax_snow', 'madmax_crystal', 'madmax_lava'];
      // Mad Max roads: a wasteland track per theme (base, edge, centre line).
      const MADMAX_ROADS = [
        { base: '#8A5A2E', edge: '#4A2C12', line: '#FCD34D' }, // Rust Jungle: packed mud track
        { base: '#8FA9BE', edge: '#3E5468', line: '#FFFFFF' }, // Frost Dam: icy grey road
        { base: '#7A5BB0', edge: '#34205E', line: '#F0ABFC' }, // Crystal Mine: purple ore track
        { base: '#4B3B36', edge: '#1C1210', line: '#FB923C' }, // Molten Foundry: scorched asphalt
      ];

      // Chunky 3D palettes: dirt band under the grass + deep underground shadow.
      const THEMES = [
        { dirt: '#9C6734', dirtDark: '#5E3A18', under: '#07251B' },
        { dirt: '#DB9C3E', dirtDark: '#9A621A', under: '#2B1B08' },
        { dirt: '#A9BFD2', dirtDark: '#6C87A1', under: '#092434' },
        { dirt: '#9E332A', dirtDark: '#5E1912', under: '#170607' },
        { dirt: '#9C6734', dirtDark: '#5E3A18', under: '#07251B' },
        { dirt: '#6B49BD', dirtDark: '#3C2670', under: '#120B26' },
        { dirt: '#DB9C3E', dirtDark: '#9A621A', under: '#2B1B08' },
        { dirt: '#9E332A', dirtDark: '#5E1912', under: '#170607' },
      ];

      const canvas = document.getElementById('road');
      const ctx = canvas.getContext('2d');
      const bgImgs = {};

      let trophies = 0;
      let claimedIds = [];
      let scrollX = 0;
      let targetScrollX = null;
      // road flow: light streaks race along the road while the map scrolls
      let lastScrollX = 0;
      let flowSpeed = 0; // smoothed px per frame (signed)
      let flowPhase = 0;
      let velX = 0;
      let isDragging = false;
      let dragStartX = 0;
      let dragStartScroll = 0;
      let dragMoved = 0;
      let hitBoxes = [];

      function postToRN(payload) {
        const msg = JSON.stringify(payload);
        if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
          window.ReactNativeWebView.postMessage(msg);
        } else if (window.parent && window.parent !== window) {
          window.parent.postMessage(msg, '*');
        }
      }

      function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(window.innerWidth * dpr);
        canvas.height = Math.round(window.innerHeight * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      window.addEventListener('resize', resize);
      resize();

      function trophyToX(tr) {
        for (let i = 0; i < ARENAS.length; i++) {
          const a = ARENAS[i];
          if (tr <= a.trophyEnd || i === ARENAS.length - 1) {
            // Rewards sit evenly along the arena (not by trophy count, which bunches some up);
            // trophies between two rewards fill the gap between them proportionally.
            const marks = [a.trophyStart];
            a.rewards
              .map((r) => r.trophies)
              .sort((x, y) => x - y)
              .forEach((t) => {
                if (t > marks[marks.length - 1] && t < a.trophyEnd) marks.push(t);
              });
            if (a.trophyEnd > marks[marks.length - 1]) marks.push(a.trophyEnd);
            const t = Math.max(a.trophyStart, Math.min(a.trophyEnd, tr));
            const n = marks.length - 1;
            if (n < 1) return i * SECTION_W;
            let j = 0;
            while (j < n - 1 && t > marks[j + 1]) j++;
            const f = (t - marks[j]) / Math.max(1, marks[j + 1] - marks[j]);
            return i * SECTION_W + ((j + Math.max(0, Math.min(1, f))) / n) * SECTION_W;
          }
        }
        return ARENAS.length * SECTION_W;
      }

      function themeOf(a) {
        const id = a && a.id ? a.id : 33;
        const mod = (((id - 1) % 8) + 8) % 8;
        if (id >= 29) {
          // Mad Max: every block of 10 arenas shares one theme, so its dirt,
          // underground and road follow that theme instead of the castle cycle.
          const t = Math.min(3, Math.floor((id - 29) / 10));
          const themeIdx = [0, 2, 5, 3][t];
          return { mod: themeIdx, theme: THEMES[themeIdx], bgKey: MADMAX_KEYS[t], madRoad: MADMAX_ROADS[t] };
        }
        return { mod: mod, theme: THEMES[mod], bgKey: THEME_CYCLE[mod] };
      }

      // Arena sections follow a river, Mad Max sections a road. Colours match the battle's water
      // (WATER_COLORS in engineHtml.ts).
      const WATER = {
        jungle: { light: '#56D6CD', body: '#168E9C', deep: '#084258', foam: '#E2FFF8', shore: '#D6BE82' },
        desert: { light: '#68DEE2', body: '#1896B2', deep: '#0A4E70', foam: '#F0FFFA', shore: '#F0D596' },
        snow: { light: '#96DEF6', body: '#348EC4', deep: '#124276', foam: '#FFFFFF', shore: '#FAFDFF' },
        lava: { light: '#6A8896', body: '#264258', deep: '#0E1828', foam: '#FFC48C', shore: '#5A4238' },
        crystal: { light: '#8096FF', body: '#3C42BE', deep: '#18145C', foam: '#E0D6FF', shore: '#B9A6E8' },
      };
      function waterOf(a) {
        if (cpOn()) return null; // the pictures have their own water and road
        const info = themeOf(a);
        return info.madRoad ? null : WATER[info.bgKey] || WATER.jungle;
      }
      let waveT = 0; // seconds; set once per frame
      function shoreYAt(wx, H) {
        return roadYAt(wx, H) - 24 + Math.sin(wx * 0.03 + 1) * 2 + Math.sin(wx * 0.069 + waveT * 0.9) * 1.2;
      }
      function deepYAt(wx, H) {
        return roadYAt(wx, H) + 40 + Math.sin(wx * 0.02 + 3 + waveT * 0.5) * 5;
      }

      // ---------- Terrain curves: continuous in world space so the hills never break ----------
      function hash01(n) {
        const v = Math.sin(n * 12.9898) * 43758.5453;
        return v - Math.floor(v);
      }
      function mixHex(hex, target, t) {
        const parse = (h) => {
          const s = String(h).replace('#', '');
          const full = s.length === 3 ? s[0] + s[0] + s[1] + s[1] + s[2] + s[2] : s;
          return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
        };
        const A = parse(hex);
        const B = parse(target);
        const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
        return 'rgb(' + c[0] + ', ' + c[1] + ', ' + c[2] + ')';
      }

      function roadYAt(wx, H) {
        if (mmOn()) return mmRoadY(wx, H);
        if (cpOn()) return cpRoadY(wx, H);
        return H * 0.615 + Math.sin(wx * 0.0085) * H * 0.045 + Math.sin(wx * 0.0034 + 1.4) * H * 0.022;
      }
      function ridgeYAt(wx, H) {
        const n =
          Math.sin(wx * 0.0072) * 0.6 +
          Math.sin(wx * 0.0031 + 2.1) * 0.35 +
          Math.sin(wx * 0.0016 + 0.6) * 0.4;
        return H * 0.42 - n * H * 0.1;
      }
      function cliffYAt(wx, H) {
        return Math.max(ridgeYAt(wx, H) + 66, roadYAt(wx, H) + 26 + Math.sin(wx * 0.013) * 5);
      }
      function cliffBottomYAt(wx, H) {
        return cliffYAt(wx, H) + 40 + Math.sin(wx * 0.0075 + 0.9) * 6;
      }

      function traceCurve(fn, startX, endX, H, step) {
        for (let wx = startX; wx <= endX; wx += step) {
          const px = wx - scrollX;
          const py = fn(wx, H);
          if (wx === startX) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        const ex = endX - scrollX;
        ctx.lineTo(ex, fn(endX, H));
      }

      // ---------- Text helpers ----------
      // Outlined text with a shared icon before (iconFirst) or after it, centred on x.
      function drawIconText(iconKey, iconFirst, txt, x, y, size, fill, stroke, lw) {
        const img = ICON_IMGS[iconKey];
        if (!img || !img.complete || !img.naturalWidth) {
          drawOutlinedText(txt, x, y, size, fill, stroke, lw);
          return;
        }
        ctx.font = '900 ' + size + 'px system-ui, -apple-system, sans-serif';
        const tw = ctx.measureText(txt).width;
        const ic = size * 1.35;
        const gap = size * 0.25;
        const left = x - (tw + gap + ic) / 2;
        const iconX = iconFirst ? left : left + tw + gap;
        const textX = iconFirst ? left + ic + gap + tw / 2 : left + tw / 2;
        ctx.drawImage(img, iconX, y - ic / 2, ic, ic);
        drawOutlinedText(txt, textX, y, size, fill, stroke, lw);
      }

      function drawOutlinedText(txt, x, y, size, fill, stroke, lw) {
        ctx.font = '900 ' + size + 'px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = fill || '#FFFFFF';
        ctx.fillText(txt, x, y);
      }

      function drawPlainText(txt, x, y, size, fill) {
        ctx.font = '900 ' + size + 'px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = fill || '#16202E';
        ctx.fillText(txt, x, y);
      }

      function measureTextWidth(txt, size) {
        ctx.font = '900 ' + size + 'px system-ui, -apple-system, sans-serif';
        return ctx.measureText(String(txt)).width;
      }

      // Keeps type big but never lets it spill out of its plate: shrinks only when needed.
      function drawFittedText(txt, x, y, size, maxW, fill, minSize) {
        let useSize = size;
        const floor = minSize || size * 0.7;
        while (useSize > floor && measureTextWidth(txt, useSize) > maxW) useSize -= 0.5;
        drawPlainText(txt, x, y, useSize, fill);
      }

      // ---------- Arena title: number and name in one row, in the arena's own colours ----------
      const TITLE_COLORS = {
        jungle: { top: '#2F8350', line: '#B4F0BE' },
        desert: { top: '#A0662A', line: '#FFE0A0' },
        snow: { top: '#2F74AB', line: '#D2EEFF' },
        lava: { top: '#AE3F25', line: '#FFC2A0' },
        crystal: { top: '#7650C6', line: '#E2D0FF' },
      };
      // The row hangs right under the screen's own title bar, above the reward cards.
      function titleRow(H) {
        const k = Math.max(0.85, Math.min(1.2, H / 360));
        return { k: k, y: 51 * k, h: 30 * k, bottom: 81 * k };
      }
      // How far a card is raised off the road: staggered, but never up into the title row.
      const CARD_REACH = 124; // road to the top of a bouncing CLAIM pill
      function cardLift(wx, H, rIdx) {
        const room = roadYAt(wx, H) - CARD_REACH - (titleRow(H).bottom + 4);
        return Math.max(-10, Math.min(rIdx % 2 === 0 ? 0 : 22, room));
      }
      // Full width when both neighbouring cards stay below the row, else only the gap between them.
      function titleMaxW(startX, H) {
        const clear = [1, 2].every((n) => {
          const wx = startX + (SECTION_W * n) / 3;
          return roadYAt(wx, H) - CARD_REACH - cardLift(wx, H, n - 1) >= titleRow(H).bottom;
        });
        return clear ? 300 : SECTION_W / 3 - 70;
      }
      function drawArenaTitle(x, a, H, maxW) {
        const row = titleRow(H);
        const k = row.k;
        const h = row.h;
        const isMadMax = a.id >= 29;
        const C = TITLE_COLORS[themeOf(a).bgKey.replace('madmax_', '')] || TITLE_COLORS.jungle;
        const tag = isMadMax ? 'MAD MAX ' + (((a.id - 29) % 10) + 1) : 'ARENA ' + a.id;
        const name = String(a.name).replace(/^Mad Max:\\s*/i, '').replace(/\\s+\\d+$/, '').toUpperCase();
        const slant = 9 * k;
        const pad = 13 * k;
        let tagSize = 14.5 * k;
        let nameSize = 17 * k;
        const widthNow = () => measureTextWidth(tag, tagSize) + measureTextWidth(name, nameSize) + pad * 4 + slant;
        while (widthNow() > maxW && nameSize > 8) { nameSize -= 0.5; tagSize -= 0.4; }
        const w = widthNow();
        const tagW = measureTextWidth(tag, tagSize) + pad * 2;
        const left = x - w / 2;
        const top = row.y;
        const mid = top + h / 2 + 0.5;

        ctx.save();
        ctx.lineJoin = 'round';
        // plate
        ctx.beginPath();
        ctx.roundRect(left, top, w, h, 10 * k);
        ctx.fillStyle = C.top;
        ctx.fill();
        // gold number end, cut on a slant like the home screen's bar
        ctx.save();
        ctx.clip();
        ctx.beginPath();
        ctx.moveTo(left, top);
        ctx.lineTo(left + tagW + slant, top);
        ctx.lineTo(left + tagW, top + h);
        ctx.lineTo(left, top + h);
        ctx.closePath();
        ctx.fillStyle = '#FACC5C';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(left + tagW + slant, top);
        ctx.lineTo(left + tagW, top + h);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = C.line;
        ctx.stroke();
        ctx.restore();
        ctx.beginPath();
        ctx.roundRect(left, top, w, h, 10 * k);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = C.line;
        ctx.stroke();
        drawPlainText(tag, left + tagW / 2 + slant * 0.25, mid, tagSize, '#4A2A06');
        drawPlainText(name, (left + tagW + slant + left + w) / 2 - 1, mid, nameSize, '#FFFFFF');
        ctx.restore();
        return w;
      }

      function drawHeroUnlockBadge(x, y, heroIds) {
        const labels = heroIds.map((id) => HERO_UNLOCK_LABELS[id]).filter(Boolean);
        if (!labels.length) return;
        const isMultiple = labels.length > 1;
        const contentW = Math.max(isMultiple ? 90 : 78, Math.max(...labels.map((label) => measureTextWidth(label, 10.5))));
        const boxW = Math.max(110, Math.min(150, contentW + 20));
        const lineH = 14;
        const titleY = y + 12;
        const boxH = 26 + labels.length * lineH;
        ctx.save();
        ctx.fillStyle = 'rgba(8, 13, 23, 0.94)';
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(x - boxW / 2, y - 2, boxW, boxH, 10);
        ctx.fill();
        ctx.stroke();
        drawPlainText(isMultiple ? 'NEW HEROES' : 'NEW HERO', x, titleY, 11, '#FBBF24');
        labels.forEach((label, index) => {
          drawFittedText(label, x, titleY + lineH + index * lineH, 10.5, boxW - 16, '#FFFFFF', 8.5);
        });
        ctx.restore();
      }

      // War Rig level-up marker: this arena raises the War Rig level (more castle pieces).
      function drawRigLevelBadge(x, y, lv) {
        const line1 = (lv.kind === 'castle' ? 'CASTLE LV ' : 'WAR RIG LV ') + lv.level;
        const line2 = 'UP TO ' + lv.pieces + ' BLOCKS';
        const boxW = Math.max(112, Math.min(150, Math.max(measureTextWidth(line1, 11), measureTextWidth(line2, 10.5)) + 22));
        const boxH = 40;
        ctx.save();
        ctx.fillStyle = 'rgba(8, 13, 23, 0.94)';
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.75)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(x - boxW / 2, y - 2, boxW, boxH, 10);
        ctx.fill();
        ctx.stroke();
        drawPlainText('🏰 ' + line1, x, y + 12, 11, '#FB923C');
        drawFittedText(line2, x, y + 27, 10.5, boxW - 16, '#FFFFFF', 8.5);
        ctx.restore();
        return boxH;
      }

      // War Rig block level that opens here (wood -> iron -> steel ...)
      function drawBlockUnlockBadge(x, y, bu) {
        const line1 = 'NEW BLOCK LV ' + bu.level;
        const line2 = String(bu.name).toUpperCase();
        const boxW = Math.max(112, Math.min(150, Math.max(measureTextWidth(line1, 11), measureTextWidth(line2, 10.5)) + 22));
        const boxH = 40;
        ctx.save();
        ctx.fillStyle = 'rgba(8, 13, 23, 0.94)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(x - boxW / 2, y - 2, boxW, boxH, 10);
        ctx.fill();
        ctx.stroke();
        drawPlainText('🧱 ' + line1, x, y + 12, 11, '#7DD3FC');
        drawFittedText(line2, x, y + 27, 10.5, boxW - 16, '#FFFFFF', 8.5);
        ctx.restore();
        return boxH;
      }

      // ---------- Reward art ----------
      // Shared game icons (assets/common/svgs) for coins, gems, wood and trophies.
      const ICON_IMGS = { coins: new Image(), gems: new Image(), wood: new Image(), trophy: new Image() };
      ICON_IMGS.coins.src = '${COIN_ICON_DATA_URI}';
      ICON_IMGS.gems.src = '${GEM_ICON_DATA_URI}';
      ICON_IMGS.wood.src = '${WOOD_ICON_DATA_URI}';
      ICON_IMGS.trophy.src = '${TROPHY_ICON_DATA_URI}';

      function drawRewardArt(type, x, y, s) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        const iconImg = ICON_IMGS[type];
        if (iconImg && iconImg.complete && iconImg.naturalWidth > 0) {
          ctx.drawImage(iconImg, -18, -18, 36, 36);
          ctx.restore();
          return;
        }
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 2.1;

        if (type === 'wood') {
          // Two cut logs: bark body with a sheen, pale cut face with growth rings.
          const drawLog = (lx, ly, len, thick, rot) => {
            const half = thick / 2;
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(rot);
            const body = ctx.createLinearGradient(0, -half, 0, half);
            body.addColorStop(0, '#F3C48C');
            body.addColorStop(0.45, '#C8813C');
            body.addColorStop(1, '#7B4315');
            ctx.fillStyle = body;
            ctx.beginPath(); ctx.roundRect(-len / 2, -half, len, thick, half); ctx.fill();
            ctx.strokeStyle = '#3A1E08'; ctx.lineWidth = 2.1; ctx.stroke();
            ctx.strokeStyle = 'rgba(255, 246, 224, 0.5)'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(-len / 2 + 6, -half * 0.55); ctx.lineTo(len / 2 - 6, -half * 0.55); ctx.stroke();
            ctx.strokeStyle = 'rgba(84, 44, 14, 0.5)'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.moveTo(-len / 2 + 7, half * 0.34); ctx.lineTo(len / 2 - 7, half * 0.34); ctx.stroke();
            const face = ctx.createRadialGradient(-len / 2 + 1, 0, 0.5, -len / 2 + 1, 0, half);
            face.addColorStop(0, '#FFE6B8');
            face.addColorStop(0.6, '#E8B374');
            face.addColorStop(1, '#BB7830');
            ctx.fillStyle = face;
            ctx.beginPath(); ctx.ellipse(-len / 2 + 1, 0, half * 0.8, half * 0.96, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#3A1E08'; ctx.lineWidth = 1.8; ctx.stroke();
            ctx.strokeStyle = 'rgba(122, 68, 24, 0.7)'; ctx.lineWidth = 1.1;
            ctx.beginPath(); ctx.ellipse(-len / 2 + 1, 0, half * 0.42, half * 0.52, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          };
          drawLog(1, 8, 31, 12.5, -0.07);
          drawLog(-1.5, -5.5, 25, 11.5, 0.09);
        } else if (type === 'gems') {
          // Faceted crystal cluster: frosted left face + bright table highlight.
          const drawGem = (gx, gy, gw, gh, rot) => {
            const gTop = -gh * 0.5, gBot = gh * 0.5, shoulder = gTop + gh * 0.3;
            ctx.save();
            ctx.translate(gx, gy);
            ctx.rotate(rot);
            ctx.beginPath();
            ctx.moveTo(0, gTop);
            ctx.lineTo(gw, shoulder);
            ctx.lineTo(gw * 0.6, gBot);
            ctx.lineTo(-gw * 0.6, gBot);
            ctx.lineTo(-gw, shoulder);
            ctx.closePath();
            const gg = ctx.createLinearGradient(-gw, gTop, gw, gBot);
            gg.addColorStop(0, '#8CE0FF');
            gg.addColorStop(0.5, '#22A6E8');
            gg.addColorStop(1, '#0A5C9E');
            ctx.fillStyle = gg;
            ctx.fill();
            ctx.strokeStyle = '#062B45'; ctx.lineWidth = 2; ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, gTop); ctx.lineTo(-gw, shoulder); ctx.lineTo(-gw * 0.6, gBot); ctx.lineTo(0, gBot);
            ctx.closePath();
            ctx.fillStyle = 'rgba(205, 240, 255, 0.42)'; ctx.fill();
            ctx.beginPath();
            ctx.moveTo(0, gTop);
            ctx.lineTo(gw * 0.52, gTop + gh * 0.2);
            ctx.lineTo(0, gTop + gh * 0.42);
            ctx.lineTo(-gw * 0.52, gTop + gh * 0.2);
            ctx.closePath();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'; ctx.fill();
            ctx.restore();
          };
          drawGem(-8.5, 1.5, 6.2, 15, -0.26);
          drawGem(8.5, 2, 5.8, 14, 0.28);
          drawGem(0.5, 0, 8.4, 25, -0.02);
          ctx.strokeStyle = '#EAF7FF';
          ctx.lineWidth = 1.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(12, -14); ctx.lineTo(12, -8);
          ctx.moveTo(9, -11); ctx.lineTo(15, -11);
          ctx.stroke();
        } else if (type === 'coins') {
          // Tidy coin stack: side rim + top face, embossed mark on the top coin.
          const crx = 11.5, cry = 5;
          for (let ci = 0; ci < 3; ci++) {
            const cy = 7 - ci * 5.4;
            ctx.fillStyle = '#B8790A';
            ctx.beginPath(); ctx.ellipse(0, cy + 2.6, crx, cry, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#3A2205'; ctx.lineWidth = 1.9; ctx.stroke();
            const cf = ctx.createLinearGradient(-crx, cy - cry, crx, cy + cry);
            cf.addColorStop(0, '#FFF3B0');
            cf.addColorStop(0.42, '#FACC15');
            cf.addColorStop(1, '#CE8A05');
            ctx.fillStyle = cf;
            ctx.beginPath(); ctx.ellipse(0, cy, crx, cry, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#3A2205'; ctx.lineWidth = 1.9; ctx.stroke();
            if (ci === 2) {
              ctx.strokeStyle = 'rgba(255, 251, 214, 0.95)'; ctx.lineWidth = 1.3;
              ctx.beginPath(); ctx.ellipse(0, cy, crx - 3.4, cry - 1.5, 0, 0, Math.PI * 2); ctx.stroke();
              ctx.strokeStyle = '#A5700A'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(0, cy - 2.2); ctx.lineTo(0, cy + 2.2);
              ctx.moveTo(-2.4, cy - 1.1); ctx.lineTo(2.4, cy - 1.1);
              ctx.moveTo(-2.4, cy + 1.1); ctx.lineTo(2.4, cy + 1.1);
              ctx.stroke();
            }
          }
        } else if (type === 'chest') {
          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          ctx.beginPath(); ctx.ellipse(0, 12, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
          const body = ctx.createLinearGradient(0, -3, 0, 12);
          body.addColorStop(0, '#E2A257');
          body.addColorStop(0.55, '#A25A22');
          body.addColorStop(1, '#5B2C12');
          ctx.fillStyle = body;
          ctx.beginPath(); ctx.roundRect(-15, -2, 30, 14, 3); ctx.fill(); ctx.stroke();
          const lid = ctx.createLinearGradient(0, -15, 0, 0);
          lid.addColorStop(0, '#F0B76C');
          lid.addColorStop(1, '#9A4F1C');
          ctx.fillStyle = lid;
          ctx.beginPath();
          ctx.moveTo(-15, -1); ctx.lineTo(-15, -7);
          ctx.quadraticCurveTo(-15, -15, -6, -15);
          ctx.lineTo(6, -15);
          ctx.quadraticCurveTo(15, -15, 15, -7);
          ctx.lineTo(15, -1);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(-12, -15, 3.5, 27);
          ctx.fillRect(8.5, -15, 3.5, 27);
          ctx.strokeStyle = '#713F12'; ctx.lineWidth = 1.2;
          ctx.strokeRect(-12, -15, 3.5, 27);
          ctx.strokeRect(8.5, -15, 3.5, 27);
          ctx.fillStyle = 'rgba(255, 246, 190, 0.6)';
          ctx.fillRect(-11.2, -14, 1.2, 25);
          ctx.fillRect(9.3, -14, 1.2, 25);
          ctx.fillStyle = '#FDE68A';
          ctx.beginPath(); ctx.roundRect(-4.6, -6, 9.2, 10, 2.5); ctx.fill();
          ctx.strokeStyle = '#713F12'; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.fillStyle = '#713F12';
          ctx.beginPath(); ctx.arc(0, -1.5, 1.3, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(-11, -11); ctx.quadraticCurveTo(-9, -13.5, -5, -13.5); ctx.stroke();
        } else if (type === 'power') {
          const badge = ctx.createLinearGradient(0, -13, 0, 13);
          badge.addColorStop(0, '#38BDF8');
          badge.addColorStop(0.55, '#1D6FE0');
          badge.addColorStop(1, '#123A82');
          ctx.beginPath(); ctx.roundRect(-13, -13, 26, 26, 7);
          ctx.fillStyle = badge;
          ctx.fill();
          ctx.strokeStyle = '#0B1B3A';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.beginPath(); ctx.roundRect(-10.5, -10.5, 21, 21, 5);
          ctx.strokeStyle = 'rgba(255,255,255,0.42)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = '#EAF2FB';
          ctx.strokeStyle = '#0B1B3A';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(0, -9); ctx.lineTo(3.2, -5.5); ctx.lineTo(3.2, 3);
          ctx.lineTo(-3.2, 3); ctx.lineTo(-3.2, -5.5);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath(); ctx.roundRect(-7.5, 3, 15, 3.4, 1.6); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#8A5A2B';
          ctx.beginPath(); ctx.roundRect(-1.9, 6.2, 3.8, 5.5, 1.4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath(); ctx.arc(0, 12.2, 2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (type === 'unit_card') {
          // Two hero cards fanned out, the front one with a mystery hero.
          const oneCard = (rot, dx, front) => {
            ctx.save();
            ctx.translate(dx, 0);
            ctx.rotate(rot);
            const cg = ctx.createLinearGradient(0, -20, 0, 20);
            cg.addColorStop(0, front ? '#FFF3C4' : '#E9D5FF');
            cg.addColorStop(1, front ? '#F59E0B' : '#9333EA');
            ctx.fillStyle = cg;
            ctx.beginPath(); ctx.roundRect(-13, -19, 26, 38, 5); ctx.fill();
            ctx.strokeStyle = '#1A0B2E'; ctx.lineWidth = 2.2; ctx.stroke();
            const inner = ctx.createLinearGradient(0, -15, 0, 15);
            inner.addColorStop(0, front ? '#7C3AED' : '#4C1D95');
            inner.addColorStop(1, front ? '#3B0764' : '#2E1065');
            ctx.fillStyle = inner;
            ctx.beginPath(); ctx.roundRect(-9.5, -15, 19, 30, 3); ctx.fill();
            if (front) {
              ctx.fillStyle = 'rgba(255,255,255,0.18)';
              ctx.beginPath(); ctx.arc(0, -5, 5.5, 0, Math.PI * 2); ctx.fill();
              ctx.beginPath(); ctx.ellipse(0, 9, 8, 6, 0, Math.PI, 0); ctx.fill();
              ctx.font = '900 17px system-ui, -apple-system, sans-serif';
              ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
              ctx.fillStyle = '#FDE047'; ctx.fillText('?', 0, 0);
            }
            ctx.restore();
          };
          oneCard(-0.22, -6, false);
          oneCard(0.12, 5, true);
        }
        ctx.restore();
      }

      // ---------- Padlock glyph: closed while a tier is locked, open once it is reached ----------
      function drawPadlock(x, y, isOpen, color, outline) {
        const bodyW = 16, bodyH = 12, radius = 3.7, ringR = 5, ringW = 3.2;
        ctx.save();
        ctx.translate(x, y);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Shackle first, so the body covers its leg ends: a clean U, not a squiggle.
        if (isOpen) {
          // Open lock: the right leg stays in the body, the left end is lifted clear of it.
          ctx.beginPath();
          ctx.moveTo(ringR - 0.4, bodyH * 0.45);
          ctx.lineTo(ringR - 0.4, -ringR * 0.7);
          ctx.arc(-0.4, -ringR * 0.7, ringR, 0, Math.PI * 1.06, true);
        } else {
          ctx.beginPath();
          ctx.moveTo(-ringR, bodyH * 0.45);
          ctx.lineTo(-ringR, -ringR * 0.7);
          ctx.arc(0, -ringR * 0.7, ringR, Math.PI, 0);
          ctx.lineTo(ringR, bodyH * 0.45);
        }
        ctx.strokeStyle = outline;
        ctx.lineWidth = ringW + 2.6;
        ctx.stroke();
        ctx.strokeStyle = color;
        ctx.lineWidth = ringW;
        ctx.stroke();

        ctx.beginPath();
        ctx.roundRect(-bodyW / 2, 0, bodyW, bodyH, radius);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.arc(0, bodyH * 0.4, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(-0.9, bodyH * 0.4, 1.8, bodyH * 0.36, 0.9);
        ctx.fill();
        ctx.restore();
      }

      // ---------- Reward card: coloured frame per reward type ----------
      const CARD_STYLE = {
        coins: { top: '#FFE27A', mid: '#F2B526', bot: '#A86A0C', rim: '#5A3604', label: '' },
        wood: { top: '#F4B675', mid: '#C9732E', bot: '#7A3E12', rim: '#3E1E07', label: '' },
        gems: { top: '#9BF0FF', mid: '#2FB6E6', bot: '#155C9E', rim: '#082A4E', label: '' },
        unit_card: { top: '#E3B8FF', mid: '#A35BE8', bot: '#5A238F', rim: '#2A0B47', label: 'CARDS' },
        chest: { top: '#FFD27A', mid: '#E4862A', bot: '#8F3E10', rim: '#431A04', label: 'CHEST' },
        power: { top: '#9CC9FF', mid: '#3F7FE8', bot: '#1C3D8F', rim: '#0B1B45', label: 'POWER' },
        hero: { top: '#FFE9A8', mid: '#F59E0B', bot: '#9A4A06', rim: '#4A2003', label: 'NEW HERO' },
      };
      // Hero card pictures (sent with SYNC_ROAD as data URIs)
      const heroIconImgs = {};
      function heroIconImg(id) {
        const im = heroIconImgs[id];
        return im && im.complete && im.naturalWidth > 0 ? im : null;
      }
      function drawRewardCard(cx, tipY, rw, state, now) {
        const st = CARD_STYLE[rw.type] || CARD_STYLE.coins;
        const w = 64;
        const h = 72;
        const left = cx - w / 2;
        const top = tipY - 12 - h;
        const rad = 12;
        const pulse = state === 'claim' ? 1 + Math.sin(now * 0.007) * 0.05 : 1;

        ctx.save();
        ctx.translate(cx, tipY);
        ctx.scale(pulse, pulse);
        ctx.translate(-cx, -tipY);

        // gold glow only when it can be claimed
        if (state === 'claim') {
          ctx.shadowColor = 'rgba(255, 214, 60, 1)';
          ctx.shadowBlur = 26;
        }
        // pointer to the road
        ctx.beginPath();
        ctx.moveTo(cx - 9, top + h - 6);
        ctx.lineTo(cx + 9, top + h - 6);
        ctx.lineTo(cx, tipY);
        ctx.closePath();
        ctx.fillStyle = st.mid;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        // frame
        ctx.beginPath();
        ctx.roundRect(left, top, w, h, rad);
        ctx.fillStyle = st.mid;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.stroke();

        // inner panel with sun-ray backdrop
        const ix = left + 5, iy = top + 5, iw = w - 10, ih = h - 24;
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(ix, iy, iw, ih, 8);
        ctx.clip();
        const ig = ctx.createRadialGradient(cx, iy + ih * 0.45, 2, cx, iy + ih * 0.45, iw * 0.8);
        ig.addColorStop(0, 'rgba(255,255,255,0.75)');
        ig.addColorStop(1, 'rgba(255,255,255,0.08)');
        ctx.fillStyle = ig;
        ctx.fillRect(ix, iy, iw, ih);
        ctx.translate(cx, iy + ih * 0.45);
        ctx.rotate(now * 0.0004);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        for (let r = 0; r < 8; r++) {
          ctx.rotate(Math.PI / 4);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-5, -40);
          ctx.lineTo(5, -40);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        ctx.beginPath();
        ctx.roundRect(ix, iy, iw, ih, 8);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // icon (a hero card shows the hero's own face)
        const heroImg = rw.type === 'hero' ? heroIconImg(rw.heroId) : null;
        if (heroImg) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(ix + 1, iy + 1, iw - 2, ih - 2, 7);
          ctx.clip();
          const sz = Math.min(iw, ih) + 4;
          ctx.drawImage(heroImg, cx - sz / 2, iy + ih / 2 - sz / 2, sz, sz);
          ctx.restore();
        } else {
          const artScale = rw.type === 'chest' ? 1.05 : rw.type === 'unit_card' || rw.type === 'hero' ? 0.78 : 0.95;
          drawRewardArt(rw.type === 'hero' ? 'unit_card' : rw.type, cx, iy + ih * 0.5, artScale);
        }

        // amount / label strip
        let label = st.label;
        if (rw.type === 'coins' || rw.type === 'wood' || rw.type === 'gems') label = String(rw.amount);
        else if (rw.type === 'unit_card') label = 'x2';
        else if (rw.type === 'power') label = '+' + rw.amount;
        let ls = label.length > 4 ? 13 : 16;
        while (ls > 10 && measureTextWidth(label, ls) > w - 10) ls -= 0.5;
        drawOutlinedText(label, cx, top + h - 10, ls, '#FFFFFF', '#0B1220', 3.5);
        // hero card: the hero's name on a tag above the card
        if (rw.type === 'hero' && rw.label) {
          const nm = String(rw.label).toUpperCase();
          const nw = Math.min(118, measureTextWidth(nm, 10) + 14);
          ctx.beginPath();
          ctx.roundRect(cx - nw / 2, top - 17, nw, 15, 6);
          ctx.fillStyle = 'rgba(8, 13, 23, 0.92)';
          ctx.fill();
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          drawFittedText(nm, cx, top - 6, 10, nw - 8, '#FDE68A', 7);
        }

        // top shine
        ctx.beginPath();
        ctx.roundRect(left + 4, top + 3, w - 8, 6, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fill();

        // locked: dim it and add a padlock badge
        if (state === 'locked') {
          ctx.beginPath();
          ctx.roundRect(left, top, w, h, rad);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(left + w - 4, top + 4, 12, 0, Math.PI * 2);
          ctx.fillStyle = '#1E293B';
          ctx.fill();
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          drawPadlock(left + w - 4, top + 1.5, false, '#CBD5E1', '#0B1220');
        }
        // claimed: green tick, faded
        if (state === 'claimed') {
          ctx.beginPath();
          ctx.roundRect(left, top, w, h, rad);
          ctx.fillStyle = 'rgba(10, 30, 18, 0.45)';
          ctx.fill();
          const bx = cx, by = top + h * 0.42;
          ctx.beginPath();
          ctx.arc(bx, by, 15, 0, Math.PI * 2);
          ctx.fillStyle = '#22C55E';
          ctx.fill();
          ctx.strokeStyle = '#15803D';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 3.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bx - 6.5, by);
          ctx.lineTo(bx - 1.5, by + 5.5);
          ctx.lineTo(bx + 7, by - 5.5);
          ctx.stroke();
        }
        ctx.restore();

        // claim: bouncing CLAIM pill above the card
        if (state === 'claim') {
          // sits on the card's top edge
          const py = top - 5 - Math.abs(Math.sin(now * 0.006)) * 3;
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(cx - 30, py - 11, 60, 22, 11);
          const cg = ctx.createLinearGradient(0, py - 11, 0, py + 11);
          cg.addColorStop(0, '#7CF06B');
          cg.addColorStop(1, '#1E9E3A');
          ctx.fillStyle = cg;
          ctx.fill();
          ctx.strokeStyle = '#14702A';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          drawOutlinedText('CLAIM', cx, py + 1, 12.5, '#FFFFFF', '#0B3D16', 3.5);
          ctx.restore();
        }

        return { x: left - 6, y: top - 30, w: w + 12, h: tipY - top + 36 };
      }

      // ---------- Road checkpoint pip ----------
      function drawPip(sx, sy, state) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.PI / 4);
        const size = 8;
        if (state === 'claim') {
          ctx.shadowColor = 'rgba(250, 204, 21, 0.9)';
          ctx.shadowBlur = 12;
        }
        const g = ctx.createLinearGradient(-size, -size, size, size);
        if (state === 'claim') {
          g.addColorStop(0, '#FFE9A3');
          g.addColorStop(1, '#E0A21C');
        } else if (state === 'claimed') {
          g.addColorStop(0, '#93A7BC');
          g.addColorStop(1, '#5A6D82');
        } else {
          g.addColorStop(0, '#B4C1D0');
          g.addColorStop(1, '#6D7D90');
        }
        ctx.beginPath();
        ctx.roundRect(-size, -size, size * 2, size * 2, 4);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
      }

      // On the river a buoy marks each reward: gold when it can be claimed, grey once taken.
      function drawBuoy(sx, sy, state, w) {
        ctx.save();
        ctx.translate(sx, sy + Math.sin(waveT * 2 + sx * 0.02) * 1.2);
        ctx.rotate(Math.sin(waveT * 1.4 + sx * 0.03) * 0.05);
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = w.foam;
        ctx.beginPath(); ctx.ellipse(0, 8, 18, 4.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        if (state === 'claim') {
          ctx.shadowColor = 'rgba(250, 204, 21, 0.9)';
          ctx.shadowBlur = 12;
        }
        const main = state === 'claim' ? '#F2B82E' : state === 'claimed' ? '#8296AA' : '#E03E30';
        const body = () => {
          ctx.beginPath();
          ctx.moveTo(-12, 8); ctx.lineTo(-6, -11);
          ctx.quadraticCurveTo(0, -15, 6, -11);
          ctx.lineTo(12, 8);
          ctx.quadraticCurveTo(0, 11, -12, 8);
          ctx.closePath();
        };
        ctx.lineJoin = 'round';
        body();
        ctx.fillStyle = main;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.save();
        body();
        ctx.clip();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-14, -4.5, 28, 5.5);
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.fillRect(4, -16, 12, 28);
        ctx.restore();
        body();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.restore();
      }

      // The wooden hull that carries the player's castle on the river.
      function drawBoatHull(x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.lineJoin = 'round';
        const g = ctx.createLinearGradient(0, -14, 0, 8);
        g.addColorStop(0, '#B9783F');
        g.addColorStop(1, '#7A4420');
        ctx.beginPath();
        ctx.moveTo(-29, -15); ctx.lineTo(-21, -10); ctx.lineTo(21, -10); ctx.lineTo(29, -15);
        ctx.quadraticCurveTo(28, 2, 17, 9); ctx.lineTo(-17, 9);
        ctx.quadraticCurveTo(-28, 2, -29, -15);
        ctx.closePath();
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = '#4A2812';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(74,40,18,0.55)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-25, -3); ctx.lineTo(25, -3); ctx.stroke();
        ctx.restore();
      }
      function drawBoatFoam(x, y, w) {
        ctx.save();
        ctx.fillStyle = w.body;
        ctx.globalAlpha = 0.75;
        ctx.beginPath(); ctx.ellipse(x, y + 9, 24, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = w.foam;
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const side = i < 4 ? -1 : 1;
          const k = i % 4;
          const fx = x + side * (18 + k * 5);
          const fy = y + 6 + k * 0.5 + Math.sin(waveT * 2.4 + i * 1.7) * 0.8;
          ctx.moveTo(fx + 6 - k, fy);
          ctx.ellipse(fx, fy, 6 - k, 2.6 - k * 0.3, 0, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      }

      function drawPlayerCastle(x, y, floats) {
        ctx.save();
        ctx.translate(x, y);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 2.4;
        if (!floats) {
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath(); ctx.ellipse(0, 6, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
        }
        const body = ctx.createLinearGradient(-14, -22, 14, 2);
        body.addColorStop(0, '#F8FAFC');
        body.addColorStop(0.55, '#CBD5E1');
        body.addColorStop(1, '#64748B');
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.roundRect(-14, -22, 28, 24, 3); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(250,204,21,0.9)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-11, -18); ctx.lineTo(11, -18); ctx.stroke();
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 2.4;
        ctx.fillStyle = '#173454';
        ctx.beginPath(); ctx.arc(0, -4, 5, Math.PI, 0); ctx.lineTo(5, 2); ctx.lineTo(-5, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        const roof = ctx.createLinearGradient(-16, -40, 16, -22);
        roof.addColorStop(0, '#7DD3FC');
        roof.addColorStop(0.38, '#2563EB');
        roof.addColorStop(1, '#142B57');
        ctx.fillStyle = roof;
        ctx.beginPath(); ctx.moveTo(-16, -22); ctx.lineTo(0, -40); ctx.lineTo(16, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(-14, -23); ctx.lineTo(0, -38); ctx.lineTo(14, -23); ctx.stroke();
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, -39); ctx.lineTo(0, -47); ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.moveTo(0, -47); ctx.lineTo(8, -44); ctx.lineTo(0, -41); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      function groundShadow(w) {
        ctx.fillStyle = 'rgba(8, 18, 10, 0.2)';
        ctx.beginPath();
        ctx.ellipse(0, 2, w, w * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      function drawPine(snow) {
        const OUT = '#16301C';
        const dark = snow ? '#9FC4DA' : '#1E6B33';
        const mid = snow ? '#D8EEF9' : '#2F8B46';
        const light = snow ? '#FFFFFF' : '#55B267';
        groundShadow(18);
        ctx.fillStyle = '#6B4A21';
        ctx.strokeStyle = '#2A1B0C';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-4, -15, 8, 16, 2);
        ctx.fill();
        ctx.stroke();
        const tiers = [[26, -10, -28], [21, -20, -38], [16, -30, -48], [10, -38, -56]];
        for (const t of tiers) {
          const w = t[0], by = t[1], ty = t[2];
          ctx.beginPath();
          ctx.moveTo(-w, by);
          ctx.quadraticCurveTo(-w * 0.5, (by + ty) * 0.5, 0, ty);
          ctx.quadraticCurveTo(w * 0.5, (by + ty) * 0.5, w, by);
          ctx.quadraticCurveTo(0, by + 3.5, -w, by);
          ctx.closePath();
          ctx.fillStyle = dark;
          ctx.fill();
          ctx.strokeStyle = OUT;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.save();
          ctx.clip();
          ctx.fillStyle = mid;
          ctx.beginPath();
          ctx.ellipse(-w * 0.24, by - 5, w * 0.8, (by - ty) * 0.85, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = light;
          ctx.beginPath();
          ctx.ellipse(-w * 0.5, by - 7, w * 0.34, (by - ty) * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      function drawBroadleaf(base, mid, light) {
        groundShadow(17);
        ctx.fillStyle = '#7A5227';
        ctx.strokeStyle = '#22160A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-4, 0); ctx.lineTo(-2.6, -19); ctx.lineTo(2.6, -19); ctx.lineTo(4, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -15); ctx.lineTo(-9, -21);
        ctx.moveTo(0, -17); ctx.lineTo(9, -23);
        ctx.stroke();
        const blobs = [[0, -31, 17], [-13, -25, 12], [13, -25, 12], [-7, -37, 12], [8, -37, 12]];
        ctx.fillStyle = '#16301C';
        for (const b of blobs) {
          ctx.beginPath(); ctx.arc(b[0] + 1.6, b[1] + 2, b[2], 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = base;
        for (const b of blobs) {
          ctx.beginPath(); ctx.arc(b[0], b[1], b[2] - 1.6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = mid;
        for (const b of blobs) {
          ctx.beginPath(); ctx.arc(b[0] - 3, b[1] - 3, (b[2] - 1.6) * 0.78, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = light;
        for (const b of [blobs[0], blobs[3], blobs[4]]) {
          ctx.beginPath(); ctx.arc(b[0] - 5, b[1] - 8, b[2] * 0.38, 0, Math.PI * 2); ctx.fill();
        }
      }

      function drawBush(base, mid, light, dry) {
        groundShadow(12);
        const blobs = [[-8, -7, 8], [0, -11, 10], [8, -6, 7]];
        ctx.fillStyle = dry ? '#3A2A16' : '#16301C';
        for (const b of blobs) {
          ctx.beginPath(); ctx.arc(b[0] + 1.2, b[1] + 1.6, b[2], 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = base;
        for (const b of blobs) {
          ctx.beginPath(); ctx.arc(b[0], b[1], b[2] - 1.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = mid;
        for (const b of blobs) {
          ctx.beginPath(); ctx.arc(b[0] - 2, b[1] - 2, (b[2] - 1.4) * 0.8, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = light;
        ctx.beginPath(); ctx.arc(-4, -14, 3.6, 0, Math.PI * 2); ctx.fill();
      }

      function drawRock() {
        groundShadow(13);
        ctx.beginPath();
        ctx.moveTo(-12, 1); ctx.lineTo(-9, -9); ctx.lineTo(-2, -14);
        ctx.lineTo(6, -12); ctx.lineTo(12, -2); ctx.lineTo(8, 1);
        ctx.closePath();
        const g = ctx.createLinearGradient(-10, -14, 10, 2);
        g.addColorStop(0, '#C2CED9');
        g.addColorStop(0.55, '#8A9AA9');
        g.addColorStop(1, '#5B6B79');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = '#25313C';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(-1, -12); ctx.lineTo(4, -10); ctx.stroke();
      }

      function drawCactus(base, mid) {
        groundShadow(11);
        ctx.fillStyle = base;
        ctx.strokeStyle = '#12401F';
        ctx.lineWidth = 1.7;
        ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.roundRect(-5, -30, 10, 31, 5); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(-14, -22, 7, 12, 3.5); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(-14, -22, 9, 7, 3.5); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(7, -18, 7, 10, 3.5); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(5, -18, 9, 7, 3.5); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = mid;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-1.7, -27); ctx.lineTo(-1.7, -2);
        ctx.moveTo(1.7, -27); ctx.lineTo(1.7, -2);
        ctx.stroke();
      }

      function drawDeadTree() {
        groundShadow(12);
        ctx.fillStyle = '#5A4023';
        ctx.strokeStyle = '#2A1B0C';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-4, 0); ctx.lineTo(-2.5, -26); ctx.lineTo(2.5, -26); ctx.lineTo(4, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.lineCap = 'round';
        ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(0, -20); ctx.quadraticCurveTo(-6, -26, -12, -30); ctx.stroke();
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(1, -24); ctx.quadraticCurveTo(6, -30, 11, -33); ctx.stroke();
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-8, -27); ctx.lineTo(-11, -34);
        ctx.moveTo(-9, -28); ctx.lineTo(-14, -32);
        ctx.moveTo(7, -31); ctx.lineTo(9, -38);
        ctx.moveTo(9, -30); ctx.lineTo(14, -35);
        ctx.stroke();
      }

      function drawGrave() {
        groundShadow(10);
        ctx.fillStyle = '#8C8FA6';
        ctx.strokeStyle = '#2B2A3C';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(-8, -16);
        ctx.quadraticCurveTo(-8, -24, 0, -24);
        ctx.quadraticCurveTo(8, -24, 8, -16);
        ctx.lineTo(8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.moveTo(-6, -2); ctx.lineTo(-6, -16);
        ctx.quadraticCurveTo(-6, -22, 0, -22);
        ctx.lineTo(0, -2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#4A4A63';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -18); ctx.lineTo(0, -9);
        ctx.moveTo(-4, -15); ctx.lineTo(4, -15);
        ctx.stroke();
      }

      function drawCrystalProp() {
        groundShadow(12);
        const shards = [[-7, 6, 18, -0.3], [1, 7, 26, -0.05], [8, 5, 16, 0.28]];
        for (const sh of shards) {
          ctx.save();
          ctx.translate(sh[0], 0);
          ctx.rotate(sh[3]);
          const w = sh[1], hh = sh[2];
          ctx.beginPath();
          ctx.moveTo(0, -hh);
          ctx.lineTo(w, -hh * 0.45);
          ctx.lineTo(w * 0.6, 0);
          ctx.lineTo(-w * 0.6, 0);
          ctx.lineTo(-w, -hh * 0.45);
          ctx.closePath();
          ctx.fillStyle = '#7C3AED';
          ctx.fill();
          ctx.strokeStyle = '#2B1058';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = '#A78BFA';
          ctx.beginPath(); ctx.moveTo(0, -hh); ctx.lineTo(-w * 0.55, -hh * 0.4); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.beginPath(); ctx.moveTo(0, -hh); ctx.lineTo(-w * 0.2, -hh * 0.78); ctx.lineTo(0, -hh * 0.64); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }

      function propPlan(arenaId) {
        const mod = (((arenaId - 1) % 8) + 8) % 8;
        if (mod === 0) return ['broadleaf', 'bush', 'pine', 'broadleaf'];
        if (mod === 1) return ['cactus', 'rock', 'deadbush', 'cactus'];
        if (mod === 2) return ['snowpine', 'rock', 'snowpine', 'bush'];
        if (mod === 3) return ['dead', 'rock', 'grave', 'dead'];
        if (mod === 4) return ['pine', 'bush', 'broadleaf', 'pine'];
        if (mod === 5) return ['crystal', 'dead', 'crystal', 'bush'];
        if (mod === 6) return ['cactus', 'rock', 'cactus', 'rock'];
        return ['grave', 'dead', 'rock', 'dead'];
      }

      function drawProp(kind, x, y, s, a) {
        const leafBase = a.ground || '#15803D';
        const leafMid = a.hill || '#22C55E';
        const leafLight = mixHex(leafMid, '#FFFFFF', 0.34);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        if (kind === 'pine' || kind === 'snowpine') drawPine(kind === 'snowpine');
        else if (kind === 'broadleaf') drawBroadleaf(leafBase, leafMid, leafLight);
        else if (kind === 'bush') drawBush(leafBase, leafMid, leafLight, false);
        else if (kind === 'deadbush') drawBush('#6B5A3A', '#8A7548', '#A89060', true);
        else if (kind === 'rock') drawRock();
        else if (kind === 'cactus') drawCactus(leafBase, leafMid);
        else if (kind === 'grave') drawGrave();
        else if (kind === 'crystal') drawCrystalProp();
        else drawDeadTree();
        ctx.restore();
      }

      // ---------- Backdrop ----------
      function drawBackdrop(sx, a, H, themeInfo) {
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, a.sky || '#7DD3FC');
        sky.addColorStop(0.6, a.sky || '#7DD3FC');
        sky.addColorStop(1, '#EAF3FB');
        ctx.fillStyle = sky;
        ctx.fillRect(sx - 1, 0, SECTION_W + 2, H);

        const img = bgImgs[themeInfo.bgKey];
        if (img && img.complete && img.naturalWidth > 0) {
          const aspect = img.naturalWidth / img.naturalHeight;
          let dH = H;
          let dW = dH * aspect;
          if (dW < SECTION_W) {
            dW = SECTION_W;
            dH = dW / aspect;
          }
          ctx.save();
          ctx.beginPath();
          ctx.rect(sx, 0, SECTION_W + 1, H);
          ctx.clip();
          ctx.drawImage(img, sx + (SECTION_W - dW) / 2, (H - dH) / 2, dW, dH);
          ctx.restore();
        }

        // soft horizon haze so the painting melts into the hills
        const haze = ctx.createLinearGradient(0, H * 0.2, 0, H * 0.62);
        haze.addColorStop(0, 'rgba(255,255,255,0)');
        haze.addColorStop(1, 'rgba(255,255,255,0.14)');
        ctx.fillStyle = haze;
        ctx.fillRect(sx, 0, SECTION_W + 1, H);
      }

      // ---------- Terrain: one continuous land mass per arena band ----------
      // River section: a grassy bank from the ridge to the shore, water below it.
      function drawRiver(sx, startX, endX, a, H, w) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx - 0.5, 0, SECTION_W + 1, H);
        ctx.clip();
        ctx.lineJoin = 'round';
        const area = (fn) => {
          ctx.beginPath();
          traceCurve(fn, startX, endX, H, 12);
          ctx.lineTo(endX - scrollX, H);
          ctx.lineTo(startX - scrollX, H);
          ctx.closePath();
        };
        const stroke = (fn, dy, colour, width, alpha) => {
          ctx.save();
          ctx.translate(0, dy);
          ctx.beginPath();
          traceCurve(fn, startX, endX, H, 12);
          ctx.strokeStyle = colour;
          ctx.lineWidth = width;
          ctx.globalAlpha = alpha;
          ctx.stroke();
          ctx.restore();
        };

        // bank
        area(ridgeYAt);
        ctx.fillStyle = a.hill || a.ground;
        ctx.fill();
        ctx.save();
        ctx.clip();
        stroke(ridgeYAt, 0, mixHex(a.hill || a.ground, '#FFFFFF', 0.32), 13, 1);
        for (let wx = startX + 8; wx < endX; wx += 30) {
          const r1 = hash01(wx * 0.37);
          const r2 = hash01(wx * 0.71 + 2);
          const top = ridgeYAt(wx, H) + 24;
          const bottom = shoreYAt(wx, H) - 14;
          if (bottom <= top) continue;
          ctx.fillStyle = r2 > 0.48 ? 'rgba(0, 0, 0, 0.07)' : 'rgba(255, 255, 255, 0.14)';
          ctx.beginPath();
          ctx.ellipse(wx - scrollX, top + r1 * (bottom - top), 2.6, 1.4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        stroke(ridgeYAt, 0, '#FFFFFF', 3, 0.5);
        stroke(shoreYAt, -7, a.ground, 16, 1);
        stroke(shoreYAt, -3, w.shore, 9, 1);

        // water
        const top = H * 0.5;
        const g1 = ctx.createLinearGradient(0, top, 0, H * 0.78);
        g1.addColorStop(0, w.light);
        g1.addColorStop(1, w.body);
        area(shoreYAt);
        ctx.fillStyle = g1;
        ctx.fill();
        const glint = (from, to, n, seed) => {
          ctx.fillStyle = w.foam;
          for (let k = 0; k < n; k++) {
            const r = hash01(startX * 0.17 + k * 3.1 + seed);
            const gx = startX + ((hash01(k * 7.7 + startX + seed) * SECTION_W + waveT * (4 + r * 6)) % SECTION_W);
            const len = 12 + r * 24;
            ctx.globalAlpha = 0.2 + r * 0.26;
            ctx.fillRect(gx - scrollX, roadYAt(gx, H) + from + hash01(k * 1.9 + seed) * (to - from), len, 2);
          }
          ctx.globalAlpha = 1;
        };
        glint(-14, 32, 16, 1);
        const g2 = ctx.createLinearGradient(0, H * 0.68, 0, H);
        g2.addColorStop(0, mixHex(w.light, w.body, 0.6));
        g2.addColorStop(1, w.deep);
        area(deepYAt);
        ctx.fillStyle = g2;
        ctx.fill();
        stroke(deepYAt, 0, w.foam, 2.2, 0.45);
        glint(56, H * 0.3, 12, 4);
        stroke(shoreYAt, 0, w.foam, 3.4, 0.95);

        // the route: a line of small white floats
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        for (let wx = Math.ceil(startX / 22) * 22; wx < endX; wx += 22) {
          const fy = roadYAt(wx, H) + Math.sin(waveT * 2 + wx * 0.05) * 1;
          ctx.moveTo(wx - scrollX + 2.6, fy);
          ctx.arc(wx - scrollX, fy, 2.6, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      }

      function drawTerrain(sx, startX, endX, a, H, theme) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx - 0.5, 0, SECTION_W + 1, H);
        ctx.clip();

        // underground shadow below the cliff
        ctx.beginPath();
        ctx.moveTo(sx - 1, H);
        for (let wx = startX; wx <= endX; wx += 12) {
          ctx.lineTo(wx - scrollX, cliffBottomYAt(wx, H));
        }
        ctx.lineTo(endX - scrollX, cliffBottomYAt(endX, H));
        ctx.lineTo(sx + SECTION_W + 1, H);
        ctx.closePath();
        // deep soil: fades from the dirt colour into the dark underground
        const ug = ctx.createLinearGradient(0, H * 0.72, 0, H);
        ug.addColorStop(0, mixHex(theme.dirtDark, '#000000', 0.1));
        ug.addColorStop(0.55, mixHex(theme.dirtDark, '#000000', 0.45));
        ug.addColorStop(1, mixHex(theme.dirtDark, '#000000', 0.7));
        ctx.fillStyle = ug;
        ctx.fill();
        // soil strata and buried stones, so the ground reads as rock, not a hole
        ctx.save();
        ctx.clip();
        for (let layer = 0; layer < 3; layer++) {
          ctx.beginPath();
          for (let wx = startX - 12; wx <= endX + 12; wx += 14) {
            const y = cliffBottomYAt(wx, H) + 22 + layer * 26 + Math.sin(wx * 0.011 + layer * 1.7) * 6;
            if (wx === startX - 12) ctx.moveTo(wx - scrollX, y);
            else ctx.lineTo(wx - scrollX, y);
          }
          ctx.strokeStyle = 'rgba(0,0,0,' + (0.16 + layer * 0.05) + ')';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.05)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        for (let wx = startX + 10; wx < endX; wx += 34) {
          const r = hash01(wx * 0.91 + 5);
          const r2 = hash01(wx * 0.33 + 9);
          const top = cliffBottomYAt(wx, H) + 12;
          const sy = top + r * Math.max(10, H - top - 30);
          const rw = 5 + r2 * 9;
          ctx.fillStyle = mixHex(theme.dirt, '#000000', 0.35 + r * 0.25);
          ctx.beginPath();
          ctx.ellipse(wx - scrollX + r2 * 14, sy, rw, rw * 0.6, r * 0.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.beginPath();
          ctx.ellipse(wx - scrollX + r2 * 14 - rw * 0.25, sy - rw * 0.2, rw * 0.45, rw * 0.2, r * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // grass mass (ridge top -> cliff lip)
        const grassPath = () => {
          ctx.beginPath();
          traceCurve(ridgeYAt, startX, endX, H, 10);
          ctx.lineTo(endX - scrollX, cliffYAt(endX, H));
          for (let wx = endX; wx >= startX; wx -= 10) {
            ctx.lineTo(wx - scrollX, cliffYAt(wx, H));
          }
          ctx.closePath();
        };
        grassPath();
        ctx.fillStyle = a.hill || a.ground;
        ctx.fill();

        ctx.save();
        grassPath();
        ctx.clip();

        // sunlit band under the ridge
        ctx.beginPath();
        traceCurve(ridgeYAt, startX, endX, H, 10);
        ctx.strokeStyle = mixHex(a.hill || a.ground, '#FFFFFF', 0.32);
        ctx.lineWidth = 13;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // grass speckles
        for (let wx = startX + 8; wx < endX; wx += 30) {
          const r1 = hash01(wx * 0.37);
          const r2 = hash01(wx * 0.71 + 2);
          const top = ridgeYAt(wx, H) + 24;
          const bottom = cliffYAt(wx, H) - 14;
          if (bottom <= top) continue;
          const gy = top + r1 * (bottom - top);
          ctx.fillStyle = r2 > 0.48 ? 'rgba(0, 0, 0, 0.07)' : 'rgba(255, 255, 255, 0.14)';
          ctx.beginPath();
          ctx.ellipse(wx - scrollX, gy, 2.6, 1.4, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // darker grass shade hugging the cliff lip for depth
        ctx.beginPath();
        traceCurve(cliffYAt, startX, endX, H, 12);
        ctx.strokeStyle = a.ground;
        ctx.lineWidth = 16;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // dirt band
        ctx.beginPath();
        traceCurve(cliffYAt, startX, endX, H, 10);
        ctx.lineTo(endX - scrollX, cliffBottomYAt(endX, H));
        for (let wx = endX; wx >= startX; wx -= 10) {
          ctx.lineTo(wx - scrollX, cliffBottomYAt(wx, H));
        }
        ctx.closePath();
        ctx.fillStyle = theme.dirt;
        ctx.fill();

        // pebbles in the dirt band
        for (let wx = startX + 14; wx < endX; wx += 26) {
          const r = hash01(wx * 0.53);
          const y1 = cliffYAt(wx, H);
          const y2 = cliffBottomYAt(wx, H);
          if (y2 - y1 < 16) continue;
          const py = y1 + 9 + r * (y2 - y1 - 16);
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = r > 0.6 ? mixHex(theme.dirt, '#FFFFFF', 0.22) : theme.dirtDark;
          ctx.beginPath();
          ctx.ellipse(wx - scrollX, py, 1.8 + r * 2.2, 1.2 + r, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        // dirt band lower edge
        ctx.beginPath();
        traceCurve(cliffBottomYAt, startX, endX, H, 10);
        ctx.strokeStyle = theme.dirtDark;
        ctx.lineWidth = 12;
        ctx.stroke();

        // crisp rim light on the ridge
        ctx.beginPath();
        traceCurve(ridgeYAt, startX, endX, H, 10);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.restore();
      }

      function drawTuft(x, y, s, a) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        ctx.strokeStyle = mixHex(a.ground || '#15803D', '#0B1A10', 0.3);
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-1.4, 0); ctx.quadraticCurveTo(-4.5, -6, -6.5, -10);
        ctx.moveTo(0, 0); ctx.quadraticCurveTo(0, -7, 1, -12);
        ctx.moveTo(1.4, 0); ctx.quadraticCurveTo(4.5, -6, 7, -9);
        ctx.stroke();
        ctx.restore();
      }

      function drawRoad(sx, startX, endX, a, H) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(sx - 0.5, 0, SECTION_W + 1, H);
        ctx.clip();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        const madRoad = themeOf(a).madRoad;
        const roadColor = madRoad ? madRoad.base : a.road || '#86EFAC';

        ctx.beginPath();
        traceCurve(roadYAt, startX, endX, H, 14);
        ctx.strokeStyle = 'rgba(12, 24, 14, 0.16)';
        ctx.lineWidth = 33;
        ctx.stroke();

        ctx.beginPath();
        traceCurve(roadYAt, startX, endX, H, 14);
        ctx.strokeStyle = madRoad ? madRoad.edge : mixHex(roadColor, '#20301E', 0.42);
        ctx.lineWidth = 27;
        ctx.stroke();

        ctx.beginPath();
        traceCurve(roadYAt, startX, endX, H, 14);
        ctx.strokeStyle = roadColor;
        ctx.lineWidth = 22;
        ctx.stroke();

        ctx.save();
        ctx.translate(0, -4);
        ctx.beginPath();
        traceCurve(roadYAt, startX, endX, H, 14);
        ctx.strokeStyle = mixHex(roadColor, '#FFFFFF', 0.5);
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        traceCurve(roadYAt, startX, endX, H, 14);
        ctx.strokeStyle = madRoad ? madRoad.line : 'rgba(255,255,255,0.72)';
        ctx.lineWidth = madRoad ? 2.6 : 2.2;
        ctx.setLineDash(madRoad ? [12, 12] : [8, 14]);
        ctx.lineDashOffset = -scrollX;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;

        for (let wx = startX + 16; wx < endX; wx += 56) {
          const r = hash01(wx * 0.13);
          const side = r > 0.5 ? 1 : -1;
          drawTuft(wx - scrollX + (11 + r * 9) * side, roadYAt(wx, H) + (15 + r * 4) * side, 0.9, a);
        }
        ctx.restore();
      }

      function render(now) {
        requestAnimationFrame(render);
        const W = window.innerWidth;
        const H = window.innerHeight;

        if (!isDragging) {
          if (targetScrollX !== null) {
            scrollX += (targetScrollX - scrollX) * 0.14;
            if (Math.abs(targetScrollX - scrollX) < 1) targetScrollX = null;
          } else if (Math.abs(velX) > 0.2) {
            scrollX += velX;
            velX *= 0.92;
          }
        }
        const maxScroll = Math.max(0, TOTAL_W - W);
        scrollX = Math.max(0, Math.min(maxScroll, scrollX));
        const dScroll = scrollX - lastScrollX;
        lastScrollX = scrollX;
        flowSpeed += (Math.max(-40, Math.min(40, dScroll)) - flowSpeed) * 0.25;
        flowPhase += flowSpeed * 2.2;

        ctx.clearRect(0, 0, W, H);
        hitBoxes = [];
        waveT = (now || 0) / 1000;

        const firstIdx = Math.max(0, Math.floor(scrollX / SECTION_W) - 1);
        const lastIdx = Math.min(ARENAS.length, Math.ceil((scrollX + W) / SECTION_W) + 1);

        const arenaAt = (i) => (
          i < ARENAS.length
            ? ARENAS[i]
            : { id: ARENAS[ARENAS.length - 1].id, sky: '#7DD3FC', hill: '#0284C7', ground: '#0369A1', road: '#38BDF8' }
        );

        // 1. backdrop paintings
        if (mmOn()) drawMadMaxBackdrop(W, H);
        if (cpOn()) {
          ctx.fillStyle = '#1B3A4B';
          ctx.fillRect(0, 0, W, H);
          drawArenaPictures(W, H, firstIdx, lastIdx);
        }
        for (let i = firstIdx; i <= (picOn() ? -1 : lastIdx); i++) {
          const a = arenaAt(i);
          drawBackdrop(i * SECTION_W - scrollX, a, H, themeOf(a));
        }

        // 2. terrain (the Mad Max pictures have their own ground and road)
        for (let i = firstIdx; i <= (picOn() ? -1 : lastIdx); i++) {
          const a = arenaAt(i);
          const info = themeOf(a);
          const river = waterOf(a);
          if (river) drawRiver(i * SECTION_W - scrollX, i * SECTION_W, (i + 1) * SECTION_W, a, H, river);
          else drawTerrain(i * SECTION_W - scrollX, i * SECTION_W, (i + 1) * SECTION_W, a, H, info.theme);
        }

        // 3. road + props + badges
        for (let i = firstIdx; i <= lastIdx; i++) {
          const startX = i * SECTION_W;
          const endX = startX + SECTION_W;
          const a = arenaAt(i);
          const river = waterOf(a);
          if (!river && !picOn()) drawRoad(startX - scrollX, startX, endX, a, H);

          // props sit on the grass, clear of the reward lanes (not on the painted Mad Max pictures)
          const plan = picOn() ? [] : propPlan(a.id);
          const spots = [0.06, 0.2, 0.37, 0.52, 0.68, 0.83, 0.95];
          for (let p = 0; p < (plan.length ? spots.length : 0); p++) {
            const kind = plan[p % plan.length];
            const wx = startX + spots[p] * SECTION_W + Math.sin(startX * 0.01 + p * 2.3) * 16;
            const propY = Math.min(
              roadYAt(wx, H) - (river ? 36 : 26), // on the bank, above the shore line
              Math.max(ridgeYAt(wx, H) + 30, roadYAt(wx, H) - 64)
            );
            drawProp(kind, wx - scrollX, propY, 0.95 + hash01(startX + p * 37) * 0.5, a);
          }

          if (i < ARENAS.length) {
            const badgeX = startX + SECTION_W * 0.5 - scrollX;
            const row = titleRow(H);
            const titleW = drawArenaTitle(badgeX, a, H, titleMaxW(startX, H));
            // (new heroes have their own card on the road, so no text badge here)
            const heroH = 0;
            const rigH = a.rigLevelUp ? drawRigLevelBadge(badgeX, row.bottom + 8 + heroH, a.rigLevelUp) + 8 : 0;
            const blockH = a.blockUnlock ? drawBlockUnlockBadge(badgeX, row.bottom + 8 + heroH + rigH, a.blockUnlock) + 8 : 0;
            hitBoxes.push({
              x: badgeX - titleW / 2,
              y: row.y,
              w: titleW,
              h: row.h + heroH + rigH + blockH,
              canClaim: false,
              arena: a,
            });
          } else {
            const hx = startX + 220 - scrollX;
            const hy = roadYAt(startX + 220, H);
            drawOutlinedText('⛵ BUSTER HARBOR', hx, hy - 68, 25, '#FFFFFF', '#091727', 5.5);
            drawIconText('trophy', false, HARBOR.trophyStart + '+', hx, hy - 40, 16, '#FDE047', '#091727', 3.5);
          }
        }

        // 4. player position marker (cards draw over it)
        const worldPx = trophyToX(trophies);
        const px = worldPx - scrollX;
        const py = roadYAt(worldPx, H);
        if (px > -60 && px < W + 60) {
          const mx = Math.max(30, Math.min(W - 30, px));
          const river = waterOf(ARENAS[Math.min(ARENAS.length - 1, Math.floor(worldPx / SECTION_W))]);
          if (river) {
            const ride = Math.sin(waveT * 1.5) * 1.5;
            drawBoatHull(mx, py + ride);
            drawPlayerCastle(mx, py - 11 + ride, true);
            drawBoatFoam(mx, py, river);
          } else {
            drawPlayerCastle(mx, py - 4);
          }
          // "YOU" pin above the castle
          const bob = Math.sin(now * 0.004) * 2;
          const pyy = py - (river ? 73 : 66) + bob;
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(mx - 24, pyy - 12, 48, 22, 11);
          const yg = ctx.createLinearGradient(0, pyy - 12, 0, pyy + 10);
          yg.addColorStop(0, '#60A5FA');
          yg.addColorStop(1, '#1D4ED8');
          ctx.fillStyle = yg;
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#BFDBFE';
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(mx - 6, pyy + 9); ctx.lineTo(mx + 6, pyy + 9); ctx.lineTo(mx, pyy + 16); ctx.closePath();
          ctx.fillStyle = '#1D4ED8'; ctx.fill(); ctx.stroke();
          drawOutlinedText('YOU', mx, pyy - 1, 12, '#FFFFFF', '#0B1220', 3.5);
          ctx.restore();
        }

        // 4b. road flow streaks (only while scrolling; fade out when the map stops)
        const flowA = Math.min(1, Math.abs(flowSpeed) / 6);
        if (flowA > 0.03) {
          const PERIOD = 150;
          const LEN = 46;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.shadowColor = 'rgba(255,240,170,0.9)';
          ctx.shadowBlur = 10;
          for (let x0 = -PERIOD; x0 < W + PERIOD; x0 += PERIOD) {
            // streak head position in world x, moving with the scroll
            const base = Math.floor((scrollX - flowPhase) / PERIOD) * PERIOD + flowPhase;
            const hx = base + x0;
            const sx0 = hx - scrollX;
            if (sx0 < -LEN || sx0 > W + LEN) continue;
            const dir = flowSpeed > 0 ? -1 : 1; // tail trails behind the motion
            const steps = 8;
            for (let q = 0; q < steps; q++) {
              const ax = hx + (dir * LEN * q) / steps;
              const bx = hx + (dir * LEN * (q + 1)) / steps;
              const fade = 1 - q / steps;
              ctx.strokeStyle = 'rgba(255,246,200,' + (0.85 * flowA * fade).toFixed(3) + ')';
              ctx.lineWidth = 4.5 * (0.5 + 0.5 * fade);
              ctx.beginPath();
              ctx.moveTo(ax - scrollX, roadYAt(ax, H));
              ctx.lineTo(bx - scrollX, roadYAt(bx, H));
              ctx.stroke();
            }
          }
          // dust kicked up along the road
          ctx.shadowBlur = 0;
          for (let i = 0; i < 14; i++) {
            const seed = i * 97.13;
            const wx = scrollX + ((seed * 7.7 + flowPhase * 0.6 * (1 + (i % 3) * 0.3)) % (W + 80) + W + 80) % (W + 80) - 40;
            const life = ((waveT * 1.6 + i * 0.37) % 1);
            const y = roadYAt(wx, H) - 4 - life * 18;
            ctx.fillStyle = 'rgba(235,215,170,' + (0.5 * flowA * (1 - life)).toFixed(3) + ')';
            ctx.beginPath();
            ctx.arc(wx - scrollX, y, 2 + life * 4, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // 5. reward pips + cards
        for (let i = firstIdx; i < Math.min(ARENAS.length, lastIdx + 1); i++) {
          const a = ARENAS[i];
          a.rewards.forEach((rw, rIdx) => {
            const wx = trophyToX(rw.trophies);
            const sx = wx - scrollX;
            if (sx < -90 || sx > W + 90) return;
            const ry = roadYAt(wx, H);
            const reached = trophies >= rw.trophies;
            const claimed = claimedIds.includes(rw.id);
            const state = claimed ? 'claimed' : reached ? 'claim' : 'locked';

            const river = waterOf(a);
            if (river) drawBuoy(sx, ry, state, river);
            else drawPip(sx, ry, state);

            const lift = cardLift(wx, H, rIdx);
            const tipY = ry - 16 - (state === 'claim' ? Math.sin(now * 0.006) * 3 : 0) - lift;
            const box = drawRewardCard(sx, tipY, rw, state, now);

            // label ribbon under unclaimed? keep cards clean like the reference
            hitBoxes.push({
              x: box.x,
              y: box.y,
              w: box.w,
              h: box.h,
              rw: rw,
              canClaim: state === 'claim',
              arena: a,
            });
          });
        }

        // 6. bottom trophy track: a riveted metal plank with a gold progress
        //    rail; reward checkpoints are numbered studs on the rail and the
        //    player's trophies ride on it as a round badge. The bottom of the
        //    plank is left clear for the phone's home indicator.
        const panelH = 62;
        const panelY = H - panelH;
        const railY = panelY + 24;
        const railH = 14;

        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = -3;
        const pg = ctx.createLinearGradient(0, panelY, 0, H);
        pg.addColorStop(0, '#3B4A63');
        pg.addColorStop(0.12, '#27344B');
        pg.addColorStop(1, '#111A2A');
        ctx.fillStyle = pg;
        ctx.fillRect(0, panelY, W, panelH);
        ctx.restore();
        // bevel + gold trim
        ctx.fillStyle = '#F2C14E';
        ctx.fillRect(0, panelY, W, 3);
        ctx.fillStyle = '#8A5A12';
        ctx.fillRect(0, panelY + 3, W, 2);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(0, panelY + 5, W, 1);
        // rivets along the plank
        const rivOff = -(scrollX % 90);
        for (let rx = rivOff + 20; rx < W + 20; rx += 90) {
          for (const ry of [panelY + 10, H - 10]) {
            ctx.beginPath();
            ctx.arc(rx, ry, 2.6, 0, Math.PI * 2);
            ctx.fillStyle = '#0B1220';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(rx - 0.6, ry - 0.6, 1.2, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.fill();
          }
        }

        // rail groove
        ctx.beginPath();
        ctx.roundRect(-20, railY - railH / 2, W + 40, railH, railH / 2);
        ctx.fillStyle = '#060A12';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // gold fill up to the player
        const fillW = Math.max(0, Math.min(W + 20, px));
        if (fillW > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(-20, railY - railH / 2 + 2.5, fillW + 20, railH - 5, (railH - 5) / 2);
          const fg = ctx.createLinearGradient(0, railY - railH / 2, 0, railY + railH / 2);
          fg.addColorStop(0, '#FFF0A0');
          fg.addColorStop(0.45, '#F7C433');
          fg.addColorStop(1, '#C27F0A');
          ctx.fillStyle = fg;
          ctx.fill();
          ctx.clip();
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          const off = (now * 0.03) % 22;
          for (let sx = -22 + off; sx < fillW + 22; sx += 22) {
            ctx.beginPath();
            ctx.moveTo(sx, railY - railH / 2);
            ctx.lineTo(sx + 8, railY - railH / 2);
            ctx.lineTo(sx + 2, railY + railH / 2);
            ctx.lineTo(sx - 6, railY + railH / 2);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // arena boundaries: small flag ticks with the arena number
        for (let i = firstIdx; i < Math.min(ARENAS.length, lastIdx + 1); i++) {
          const bx = i * SECTION_W - scrollX;
          if (bx < -30 || bx > W + 30 || i === 0) continue;
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.fillRect(bx - 1, panelY + 8, 2, panelH - 16);
        }

        // reward studs on the rail
        for (let i = firstIdx; i < Math.min(ARENAS.length, lastIdx + 1); i++) {
          for (const rw of ARENAS[i].rewards) {
            const tx = trophyToX(rw.trophies) - scrollX;
            if (tx < -40 || tx > W + 40) continue;
            const reached = trophies >= rw.trophies;
            const claimed = claimedIds.includes(rw.id);
            // stud on the rail
            ctx.beginPath();
            ctx.arc(tx, railY, 8, 0, Math.PI * 2);
            const sg = ctx.createLinearGradient(0, railY - 8, 0, railY + 8);
            if (reached) {
              sg.addColorStop(0, claimed ? '#86EFAC' : '#FFF3B0');
              sg.addColorStop(1, claimed ? '#15803D' : '#D4920F');
            } else {
              sg.addColorStop(0, '#94A3B8');
              sg.addColorStop(1, '#475569');
            }
            ctx.fillStyle = sg;
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#FFFFFF';
            ctx.stroke();
            // trophy count under the stud
            const txt = String(rw.trophies);
            drawOutlinedText(txt, tx, railY + 21, 12.5, reached ? '#FDE68A' : '#CBD5E1', '#060A12', 3.5);
          }
        }

        // player's trophy badge riding on the rail
        const markerX = Math.max(40, Math.min(W - 40, px));
        const label = String(trophies);
        const bw = Math.max(64, measureTextWidth(label, 15) + 46);
        ctx.save();
        ctx.shadowColor = 'rgba(250, 204, 21, 0.75)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.roundRect(markerX - bw / 2, railY - 15, bw, 30, 15);
        const mg = ctx.createLinearGradient(0, railY - 15, 0, railY + 15);
        mg.addColorStop(0, '#34507F');
        mg.addColorStop(1, '#14213A');
        ctx.fillStyle = mg;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#F7C433';
        ctx.stroke();
        ctx.restore();
        drawIconText('trophy', true, label, markerX, railY + 0.5, 15, '#FFFFFF', '#060A12', 3.5);
      }
      requestAnimationFrame(render);

      canvas.addEventListener('pointerdown', (e) => {
        isDragging = true;
        targetScrollX = null;
        velX = 0;
        dragStartX = e.clientX;
        dragStartScroll = scrollX;
        dragMoved = 0;
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        const dx = dragStartX - e.clientX;
        dragMoved = Math.max(dragMoved, Math.abs(dx));
        const next = dragStartScroll + dx;
        velX = next - scrollX;
        scrollX = next;
      });
      canvas.addEventListener('pointerup', (e) => {
        if (!isDragging) return;
        isDragging = false;
        if (dragMoved < 10) {
          for (const hb of hitBoxes) {
            if (e.clientX >= hb.x && e.clientX <= hb.x + hb.w && e.clientY >= hb.y && e.clientY <= hb.y + hb.h) {
              if (hb.canClaim) postToRN({ type: 'CLAIM_REWARD', reward: hb.rw });
              else postToRN({ type: 'ARENA_INFO', arena: hb.arena });
              break;
            }
          }
        }
      });

      function handleMsg(raw) {
        try {
          const msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (msg.type === 'SYNC_ROAD') {
            const firstSync = targetScrollX === null && scrollX === 0;
            trophies = msg.trophies;
            claimedIds = msg.claimedIds || [];
            if (Array.isArray(msg.arenas) && msg.arenas.length) {
              ARENAS = msg.arenas;
              TOTAL_W = ARENAS.length * SECTION_W + 680;
              MM = msg.madmaxMap || null;
              CP = msg.arenaMap || null;
              mmLayout();
              if (msg.harbor) HARBOR = msg.harbor;
            }
            if (msg.heroIcons) {
              for (const entry of Object.entries(msg.heroIcons)) {
                if (entry[1] && !heroIconImgs[entry[0]]) {
                  const im = new Image();
                  im.src = entry[1];
                  heroIconImgs[entry[0]] = im;
                }
              }
            }
            if (msg.bgUris) {
              for (const entry of Object.entries(msg.bgUris)) {
                if (entry[1] && !bgImgs[entry[0]]) {
                  const im = new Image();
                  im.src = entry[1];
                  bgImgs[entry[0]] = im;
                }
              }
            }
            if (msg.glide || firstSync) {
              targetScrollX = Math.max(0, trophyToX(trophies) - window.innerWidth * 0.45);
            }
          }
        } catch (err) {}
      }
      window.addEventListener('message', (e) => handleMsg(e.data));
      document.addEventListener('message', (e) => handleMsg(e.data));
      postToRN({ type: 'ROAD_READY' });
    })();
  </script>
</body>
</html>`;
