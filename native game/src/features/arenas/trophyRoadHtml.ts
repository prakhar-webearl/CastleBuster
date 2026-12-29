import arenasConfig from './arenasConfig.json';
import { CHEST_TIER } from './chestTiers';
import { ROAD_CARDS_ICON_DATA_URI, ROAD_CASTLE_ICON_DATA_URI, ROAD_CHEST_ICON_DATA_URI, ROAD_CHEST_TIER_URIS, ROAD_COINS_ICON_DATA_URI, ROAD_FONT_DATA_URI, ROAD_GEM_ICON_DATA_URI, ROAD_LOCK_ICON_DATA_URI, ROAD_TROPHY_ICON_DATA_URI, ROAD_WOOD_ICON_DATA_URI } from './roadMapIcons';

const ARENAS_JSON = JSON.stringify(arenasConfig.arenas);
const HARBOR_JSON = JSON.stringify(arenasConfig.harbor);

export const TROPHY_ROAD_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Trophy Road</title>
  <style>
    @font-face { font-family: 'Lilita'; src: url('${ROAD_FONT_DATA_URI}'); }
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
      const ROAD_GAP = 42; // from the road's lowest dip down to the bottom bar: the whole road shows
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
        const oy = H - 62 - ROAD_GAP - low * Hi;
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
        const oy = Math.min(0, H - 62 - ROAD_GAP - low * Hi);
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
          const pw = g.Wi * ((MM.skyPeriods && MM.skyPeriods[key]) || MM.skyPeriod);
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
          const dpr = canvas.height / H;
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

      // The map is drawn for a phone's height. A taller screen (tablet) shows the same map bigger,
      // so the painted sky always reaches the top edge.
      const MAP_H = 415;
      const mapK = () => Math.max(1, window.innerHeight / MAP_H);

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
        const k = dpr * mapK();
        ctx.setTransform(k, 0, 0, k, 0, 0);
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
        ctx.font = size + 'px Lilita, system-ui, sans-serif';
        const tw = ctx.measureText(txt).width;
        const ic = size * 1.55;
        const gap = size * 0.25;
        const left = x - (tw + gap + ic) / 2;
        const iconX = iconFirst ? left : left + tw + gap;
        const textX = iconFirst ? left + ic + gap + tw / 2 : left + tw / 2;
        ctx.drawImage(img, iconX, y - ic / 2, ic, ic);
        drawOutlinedText(txt, textX, y, size, fill, stroke, lw);
      }

      function drawOutlinedText(txt, x, y, size, fill, stroke, lw) {
        ctx.font = size + 'px Lilita, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        ctx.strokeStyle = stroke || '#0B0E14';
        ctx.lineWidth = lw || 4;
        ctx.strokeText(txt, x, y);
        ctx.fillStyle = fill || '#FFFFFF';
        ctx.fillText(txt, x, y);
      }

      function drawPlainText(txt, x, y, size, fill) {
        ctx.font = size + 'px Lilita, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = fill || '#16202E';
        ctx.fillText(txt, x, y);
      }

      function measureTextWidth(txt, size) {
        ctx.font = size + 'px Lilita, system-ui, sans-serif';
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
      const CARD_REACH = 136; // road to the top of a bouncing CLAIM button over a hero card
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
      const ICON_IMGS = { coins: new Image(), gems: new Image(), wood: new Image(), trophy: new Image(), playerCastle: new Image(), lock: new Image(), chest: new Image(), unit_card: new Image() };
      ICON_IMGS.coins.src = '${ROAD_COINS_ICON_DATA_URI}';
      ICON_IMGS.gems.src = '${ROAD_GEM_ICON_DATA_URI}';
      ICON_IMGS.wood.src = '${ROAD_WOOD_ICON_DATA_URI}';
      ICON_IMGS.trophy.src = '${ROAD_TROPHY_ICON_DATA_URI}';
      ICON_IMGS.playerCastle.src = '${ROAD_CASTLE_ICON_DATA_URI}';
      ICON_IMGS.lock.src = '${ROAD_LOCK_ICON_DATA_URI}';
      ICON_IMGS.chest.src = '${ROAD_CHEST_ICON_DATA_URI}';
      ICON_IMGS.unit_card.src = '${ROAD_CARDS_ICON_DATA_URI}';
      // road chests by level (wood, iron, gold, pink, blue), and which one each chest reward is
      const CHEST_TIER = ${JSON.stringify(CHEST_TIER)};
      const CHEST_TIER_IMGS = ${JSON.stringify(ROAD_CHEST_TIER_URIS)}.map((u) => { const im = new Image(); im.src = u; return im; });

      // ---------- Reward cards ----------
      // body colours per reward type (top -> bottom) and the frame around it
      const CARD_STYLE = {
        coins: { top: '#FFD874', bot: '#C9770F', rim: '#FFE9A6' },
        wood: { top: '#E9A765', bot: '#8A4516', rim: '#FFD2A0' },
        gems: { top: '#7FE0FF', bot: '#1B62B5', rim: '#C4F2FF' },
        unit_card: { top: '#C79BFF', bot: '#5B2BB0', rim: '#E6D0FF' },
        chest: { top: '#8FB4FF', bot: '#2A3F9E', rim: '#D3E0FF' },
      };
      // hero cards: the same rarity colours as everywhere else in the game
      const RARITY_STYLE = {
        common: { top: '#E8A867', bot: '#9A5424', rim: '#F0B26A', label: 'COMMON' },
        rare: { top: '#6CC3FF', bot: '#2260C9', rim: '#8FD3FF', label: 'RARE' },
        epic: { top: '#C08BFF', bot: '#6A34C8', rim: '#DDB5FF', label: 'EPIC' },
        legendary: { top: '#FFDC62', bot: '#E2861A', rim: '#FFE79A', label: 'LEGENDARY' },
      };
      // Hero card pictures and rarities (sent with SYNC_ROAD)
      const heroIconImgs = {};
      let heroRarity = {};
      const claimedAt = {}; // reward id -> when it was claimed on this visit (the tick stamps in)
      function heroIconImg(id) {
        const im = heroIconImgs[id];
        return im && im.complete && im.naturalWidth > 0 ? im : null;
      }

      // green round tick; stamps in right after a claim
      function drawTick(x, y, r, id, now) {
        const age = claimedAt[id] ? (now - claimedAt[id]) / 380 : 1;
        const k = age >= 1 ? 1 : 2.2 - 1.2 * Math.max(0, age) * (2 - Math.max(0, age));
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(k, k);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        const g = ctx.createLinearGradient(0, -r, 0, r);
        g.addColorStop(0, '#7BE84A');
        g.addColorStop(1, '#2C9A1B');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = r * 0.2;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.45, r * 0.04);
        ctx.lineTo(-r * 0.1, r * 0.38);
        ctx.lineTo(r * 0.48, -r * 0.34);
        ctx.lineWidth = r * 0.3;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
        ctx.restore();
      }

      // slanted green CLAIM button with an arrow pointing at its card
      function drawClaimButton(cx, bottomY, now) {
        const w = 74, h = 25, sk = 5;
        const y = bottomY - h - 6 - Math.abs(Math.sin(now * 0.005)) * 4;
        ctx.save();
        ctx.lineJoin = 'round';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 2;
        ctx.beginPath();
        ctx.moveTo(cx - w / 2 + sk, y);
        ctx.lineTo(cx + w / 2 + sk, y);
        ctx.lineTo(cx + w / 2 - sk, y + h);
        ctx.lineTo(cx + 7, y + h);
        ctx.lineTo(cx, y + h + 7);
        ctx.lineTo(cx - 7, y + h);
        ctx.lineTo(cx - w / 2 - sk, y + h);
        ctx.closePath();
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#E9FFD8';
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, '#7FE32A');
        g.addColorStop(1, '#3FA30C');
        ctx.fillStyle = g;
        ctx.fill();
        drawPlainText('CLAIM', cx, y + h / 2 + 1, 17, '#FFFFFF');
        ctx.restore();
      }

      // turning light behind a card that waits for a claim
      function drawClaimRays(x, y, r, now) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(now * 0.0006);
        const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
        g.addColorStop(0, 'rgba(255, 236, 130, 0.95)');
        g.addColorStop(1, 'rgba(255, 220, 80, 0)');
        ctx.fillStyle = g;
        for (let i = 0; i < 10; i++) {
          ctx.rotate(Math.PI / 5);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-r * 0.17, -r);
          ctx.lineTo(r * 0.17, -r);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      function drawRewardCard(cx, tipY, rw, state, now) {
        const isHero = rw.type === 'hero';
        const st = isHero ? RARITY_STYLE[heroRarity[rw.heroId]] || RARITY_STYLE.common : CARD_STYLE[rw.type] || CARD_STYLE.coins;
        const w = isHero ? 68 : 66;
        const h = isHero ? 86 : 64;
        const left = cx - w / 2;
        const right = left + w;
        const bot = tipY - 8;
        const top = bot - h;
        const slope = isHero ? 7 : 5; // the top edge slants, like the hero cards in the album
        const locked = state === 'locked';
        const claimed = state === 'claimed';
        const rim = state === 'claim' ? '#FFE45C' : claimed ? '#63D63A' : locked ? '#A9B3D6' : st.rim;

        if (state === 'claim') drawClaimRays(cx, top + h * 0.5, h * 0.95, now);

        ctx.save();
        if (state === 'claim') {
          const pulse = 1 + Math.sin(now * 0.005) * 0.03;
          ctx.translate(cx, tipY);
          ctx.scale(pulse, pulse);
          ctx.translate(-cx, -tipY);
        }
        ctx.lineJoin = 'round';
        // plate with a pointer to its spot on the road
        ctx.beginPath();
        ctx.moveTo(left + 3, top + slope + 3);
        ctx.lineTo(right - 3, top + 3);
        ctx.lineTo(right - 3, bot - 3);
        ctx.lineTo(cx + 7, bot - 3);
        ctx.lineTo(cx, tipY - 2);
        ctx.lineTo(cx - 7, bot - 3);
        ctx.lineTo(left + 3, bot - 3);
        ctx.closePath();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = 8;
        ctx.shadowOffsetY = 3;
        ctx.lineWidth = 7;
        ctx.strokeStyle = rim;
        ctx.stroke();
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        const g = ctx.createLinearGradient(0, top, 0, bot);
        g.addColorStop(0, locked ? '#66719C' : st.top);
        g.addColorStop(1, locked ? '#2C3359' : st.bot);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = g;
        ctx.stroke();
        // light falling across the plate
        ctx.fillStyle = 'rgba(255, 255, 255, ' + (locked ? 0.07 : 0.2) + ')';
        ctx.beginPath();
        ctx.moveTo(left + w * 0.36, top + 8);
        ctx.lineTo(left + w * 0.66, top + 6);
        ctx.lineTo(left + w * 0.3, bot - 4);
        ctx.lineTo(left + 3, bot - 4);
        ctx.lineTo(left + 3, bot - 10);
        ctx.closePath();
        ctx.fill();

        const stripH = isHero ? 23 : 19;
        const stripY = isHero ? bot - stripH - 14 : bot - stripH - 2;
        // the reward itself; a locked hero still shows who is waiting there
        ctx.save();
        if (claimed && !isHero) ctx.globalAlpha = 0.6;
        else if (locked && isHero) ctx.globalAlpha = 0.85;
        if (isHero) {
          const im = heroIconImg(rw.heroId);
          const sz = 60;
          if (im) ctx.drawImage(im, cx - sz / 2, stripY - sz + 5, sz, sz);
        } else {
          const im = rw.type === 'chest' && CHEST_TIER[rw.id] != null ? CHEST_TIER_IMGS[CHEST_TIER[rw.id]] : ICON_IMGS[rw.type];
          if (im && im.complete && im.naturalWidth > 0) {
            // fits the space over the strip, its head rising a little over the plate
            const maxH = 45, maxW = rw.type === 'unit_card' ? 62 : 54;
            const z = Math.min(maxH / im.naturalHeight, maxW / im.naturalWidth);
            const iw = im.naturalWidth * z, ih = im.naturalHeight * z;
            ctx.drawImage(im, cx - iw / 2, stripY - ih + 2, iw, ih);
          }
        }
        ctx.restore();

        // black strip with the amount (or the hero's name)
        ctx.beginPath();
        ctx.moveTo(left - 2, stripY + 3);
        ctx.lineTo(right + 2, stripY);
        ctx.lineTo(right + 2, stripY + stripH - 2);
        ctx.lineTo(left - 2, stripY + stripH);
        ctx.closePath();
        ctx.fillStyle = '#090B16';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = rim;
        ctx.stroke();
        const mid = stripY + stripH / 2 + 0.5;
        if (isHero) {
          drawFittedText(String(rw.label || 'HERO').toUpperCase(), cx, mid - 3.5, 12, w - 6, '#FFFFFF', 7);
          drawPlainText(st.label, cx, mid + 6, 7.5, locked ? '#B6BFDE' : st.rim);
          const foot = claimed ? 'CLAIMED' : state === 'claim' ? 'NEW HERO' : 'LOCKED';
          drawPlainText(foot, cx, bot - 7.5, 10.5, claimed ? '#B8FF8A' : '#FFFFFF');
        } else {
          const label = claimed ? 'CLAIMED' : rw.type === 'unit_card' ? 'x2 CARDS' : rw.type === 'chest' ? 'CHEST' : '+' + rw.amount;
          drawFittedText(label, cx, mid, 15, w - 8, claimed ? '#8CF06A' : '#FFFFFF', 8);
        }

        if (locked) {
          const lim = ICON_IMGS.lock;
          if (lim.complete && lim.naturalWidth > 0) ctx.drawImage(lim, right - 15, top - 8, 23, 30);
        }
        // an unlocked hero keeps his face clear: his tick sits on the corner
        if (claimed && isHero) drawTick(right - 4, top + 6, 11, rw.id, now);
        else if (claimed) drawTick(cx, top + (stripY - top) * 0.56, 14, rw.id, now);
        ctx.restore();

        if (state === 'claim') drawClaimButton(cx, top, now);
        return { x: left - 8, y: top - 36, w: w + 16, h: tipY - top + 48 };
      }

      // ---------- The journey: a gold line on the road up to the player, dots for what is ahead ----------
      function drawJourney(W, H, px, now) {
        const line = (x0, x1) => {
          ctx.beginPath();
          for (let x = x0; ; x = Math.min(x1, x + 10)) {
            const y = roadYAt(x + scrollX, H);
            if (x === x0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            if (x >= x1) break;
          }
        };
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const a = Math.max(-20, -scrollX);
        const b = Math.min(W + 20, px);
        const end = Math.min(W + 20, ARENAS.length * SECTION_W - scrollX);
        if (end > Math.max(a, px)) {
          line(Math.max(a, px), end);
          ctx.setLineDash([1, 15]);
          ctx.lineDashOffset = Math.max(a, px) + scrollX;
          ctx.lineWidth = 6;
          ctx.strokeStyle = 'rgba(40, 24, 10, 0.5)';
          ctx.stroke();
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.stroke();
          ctx.setLineDash([]);
        }
        if (b > a) {
          line(a, b);
          ctx.lineWidth = 11;
          ctx.strokeStyle = 'rgba(122, 66, 4, 0.75)';
          ctx.stroke();
          ctx.lineWidth = 7.5;
          ctx.strokeStyle = '#FFC321';
          ctx.stroke();
          // bright dashes running towards the player
          ctx.setLineDash([12, 20]);
          ctx.lineDashOffset = a + scrollX - ((now * 0.03) % 32);
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#FFF6C8';
          ctx.stroke();
        }
        ctx.restore();
      }

      // ---------- Road checkpoint: small enough to lie on the road ----------
      function drawPip(sx, sy, state) {
        const r = state === 'claim' ? 6.5 : 5.5;
        ctx.save();
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fillStyle = state === 'claim' ? '#FFE45C' : state === 'claimed' ? '#4CC23E' : '#7B86AD';
        ctx.shadowColor = state === 'claim' ? 'rgba(255, 220, 60, 1)' : 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = state === 'claim' ? 12 : 3;
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
        ctx.restore();
      }

      function drawPlayerCastle(x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.ellipse(0, 4, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
        const img = ICON_IMGS.playerCastle;
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, -28, -54, 56, 56);
        } else {
          ctx.lineJoin = 'round';
          ctx.strokeStyle = '#09090B';
          ctx.lineWidth = 2.4;
          ctx.fillStyle = '#CBD5E1';
          ctx.beginPath(); ctx.roundRect(-14, -22, 28, 24, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#2563EB';
          ctx.beginPath(); ctx.moveTo(-16, -22); ctx.lineTo(0, -40); ctx.lineTo(16, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      }

      function render(now) {
        requestAnimationFrame(render);
        const W = window.innerWidth / mapK();
        const H = window.innerHeight / mapK();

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

        // 4. the journey so far, and the player on it (cards draw over them)
        const worldPx = trophyToX(trophies);
        const px = worldPx - scrollX;
        // the castle stands beside a reward card, never behind it
        let castleX = worldPx;
        for (let i = firstIdx; i < Math.min(ARENAS.length, lastIdx + 1); i++) {
          for (const rw of ARENAS[i].rewards) {
            const rx = trophyToX(rw.trophies);
            if (Math.abs(worldPx - rx) < 70) castleX = rx + (worldPx >= rx ? 70 : -70);
          }
        }
        const cx = castleX - scrollX;
        const py = roadYAt(castleX, H);
        drawJourney(W, H, cx, now || 0);
        if (cx > -60 && cx < W + 60) {
          const mx = Math.max(30, Math.min(W - 30, cx));
          drawPlayerCastle(mx, py - 2);
          // "YOU" pin above the castle
          const bob = Math.sin(now * 0.004) * 2;
          const pyy = py - 70 + bob;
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
            const tipY = ry - 9 - (state === 'claim' ? Math.sin(now * 0.006) * 1.5 : 0) - lift;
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

        // 6. bottom trophy track: a dark plate with a gold progress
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
        pg.addColorStop(0, '#1E2A4A');
        pg.addColorStop(0.12, '#141C36');
        pg.addColorStop(1, '#080B18');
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
            if (claimed) {
              ctx.beginPath();
              ctx.moveTo(tx - 3.4, railY + 0.3);
              ctx.lineTo(tx - 0.8, railY + 2.9);
              ctx.lineTo(tx + 3.8, railY - 2.7);
              ctx.lineWidth = 2.2;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.stroke();
            }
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
        ctx.lineJoin = 'round';
        ctx.moveTo(markerX - bw / 2 + 5, railY - 14);
        ctx.lineTo(markerX + bw / 2 + 5, railY - 14);
        ctx.lineTo(markerX + bw / 2 - 5, railY + 14);
        ctx.lineTo(markerX - bw / 2 - 5, railY + 14);
        ctx.closePath();
        const mg = ctx.createLinearGradient(0, railY - 15, 0, railY + 15);
        mg.addColorStop(0, '#20305C');
        mg.addColorStop(1, '#0A1026');
        ctx.fillStyle = mg;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#F7C433';
        ctx.stroke();
        ctx.restore();
        drawIconText('trophy', true, label, markerX, railY + 0.5, 15, '#FFFFFF', '#060A12', 3.5);
      }
      if (document.fonts) document.fonts.load('16px Lilita').catch(() => {});
      requestAnimationFrame(render);

      canvas.addEventListener('pointerdown', (e) => {
        isDragging = true;
        targetScrollX = null;
        velX = 0;
        dragStartX = e.clientX / mapK();
        dragStartScroll = scrollX;
        dragMoved = 0;
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!isDragging) return;
        const dx = dragStartX - e.clientX / mapK();
        dragMoved = Math.max(dragMoved, Math.abs(dx));
        const next = dragStartScroll + dx;
        velX = next - scrollX;
        scrollX = next;
      });
      canvas.addEventListener('pointerup', (e) => {
        if (!isDragging) return;
        isDragging = false;
        if (dragMoved < 10) {
          const tx = e.clientX / mapK();
          const ty = e.clientY / mapK();
          for (const hb of hitBoxes) {
            if (tx >= hb.x && tx <= hb.x + hb.w && ty >= hb.y && ty <= hb.y + hb.h) {
              if (hb.canClaim) postToRN({ type: 'CLAIM_REWARD', reward: hb.rw });
              else postToRN({ type: 'ARENA_INFO', arena: hb.arena });
              break;
            }
          }
        }
      });

      let synced = false;
      function handleMsg(raw) {
        try {
          const msg = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (msg.type === 'SYNC_ROAD') {
            const firstSync = targetScrollX === null && scrollX === 0;
            trophies = msg.trophies;
            const before = claimedIds;
            claimedIds = msg.claimedIds || [];
            // claimed just now, with the map open: its tick stamps in
            if (!msg.glide && synced) claimedIds.forEach((id) => { if (!before.includes(id)) claimedAt[id] = performance.now(); });
            synced = true;
            heroRarity = msg.heroRarity || heroRarity;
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
              targetScrollX = Math.max(0, trophyToX(trophies) - (window.innerWidth / mapK()) * 0.45);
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
