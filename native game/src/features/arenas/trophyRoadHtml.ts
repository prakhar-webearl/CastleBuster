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

      // which picture set an arena uses (Mad Max: every block of 10 arenas shares one)
      function themeOf(a) {
        const id = a && a.id ? a.id : 33;
        if (id >= 29) return { bgKey: MADMAX_KEYS[Math.min(3, Math.floor((id - 29) / 10))] };
        return { bgKey: THEME_CYCLE[(((id - 1) % 8) + 8) % 8] };
      }

      let waveT = 0; // seconds; set once per frame
      function roadYAt(wx, H) {
        if (mmOn()) return mmRoadY(wx, H);
        if (cpOn()) return cpRoadY(wx, H);
        return H * 0.7; // before the app has sent the map
      }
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
      // Every card sits the same distance above its point; it only drops a little on a very
      // short screen, to stay out of the title row.
      const CARD_REACH = 127; // road to the top of a bouncing CLAIM pill
      function cardLift(wx, H) {
        const room = roadYAt(wx, H) - CARD_REACH - (titleRow(H).bottom + 4);
        return Math.max(-6, Math.min(0, room));
      }
      // Full width when both neighbouring cards stay below the row, else only the gap between them.
      function titleMaxW(startX, H) {
        const clear = [1, 2].every((n) => {
          const wx = startX + (SECTION_W * n) / 3;
          return roadYAt(wx, H) - CARD_REACH - cardLift(wx, H) >= titleRow(H).bottom;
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
        let ls = label.length > 4 ? 13 : 16;
        while (ls > 10 && measureTextWidth(label, ls) > w - 10) ls -= 0.5;
        drawOutlinedText(label, cx, top + h - 10, ls, '#FFFFFF', '#0B1220', 3.5);
        // hero card: the hero's name on a tag above the card
        if (rw.type === 'hero' && rw.label) {
          const nm = String(rw.label).toUpperCase();
          const nw = Math.min(118, measureTextWidth(nm, 10) + 14);
          const tagY = state === 'claim' ? top - 38 : top - 17; // above the CLAIM pill, not behind it
          ctx.beginPath();
          ctx.roundRect(cx - nw / 2, tagY, nw, 15, 6);
          ctx.fillStyle = 'rgba(8, 13, 23, 0.92)';
          ctx.fill();
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          drawFittedText(nm, cx, tagY + 11, 10, nw - 8, '#FDE68A', 7);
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

      function drawPlayerCastle(x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 2.4;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.ellipse(0, 6, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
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

        // 1. backdrop paintings
        if (mmOn()) drawMadMaxBackdrop(W, H);
        if (cpOn()) {
          ctx.fillStyle = '#1B3A4B';
          ctx.fillRect(0, 0, W, H);
          drawArenaPictures(W, H, firstIdx, lastIdx);
        }
        // 2. arena titles + badges
        for (let i = firstIdx; i <= lastIdx; i++) {
          const startX = i * SECTION_W;
          if (i < ARENAS.length) {
            const a = ARENAS[i];
            const badgeX = startX + SECTION_W * 0.5 - scrollX;
            const row = titleRow(H);
            const titleW = drawArenaTitle(badgeX, a, H, titleMaxW(startX, H));
            // (new heroes have their own card on the road, so no text badge here)
            const rigH = a.rigLevelUp ? drawRigLevelBadge(badgeX, row.bottom + 8, a.rigLevelUp) + 8 : 0;
            const blockH = a.blockUnlock ? drawBlockUnlockBadge(badgeX, row.bottom + 8 + rigH, a.blockUnlock) + 8 : 0;
            hitBoxes.push({
              x: badgeX - titleW / 2,
              y: row.y,
              w: titleW,
              h: row.h + rigH + blockH,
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
          drawPlayerCastle(mx, py - 4);
          // "YOU" pin above the castle
          const bob = Math.sin(now * 0.004) * 2;
          const pyy = py - 66 + bob;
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
          a.rewards.forEach((rw) => {
            const wx = trophyToX(rw.trophies);
            const sx = wx - scrollX;
            if (sx < -90 || sx > W + 90) return;
            const ry = roadYAt(wx, H);
            const reached = trophies >= rw.trophies;
            const claimed = claimedIds.includes(rw.id);
            const state = claimed ? 'claimed' : reached ? 'claim' : 'locked';

            drawPip(sx, ry, state);

            const lift = cardLift(wx, H);
            const tipY = ry - 19 - (state === 'claim' ? Math.sin(now * 0.006) * 1.5 : 0) - lift;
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
