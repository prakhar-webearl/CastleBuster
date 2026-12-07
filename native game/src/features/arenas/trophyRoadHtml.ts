import arenasConfig from './arenasConfig.json';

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
      const ARENAS = ${ARENAS_JSON};
      const HARBOR = ${HARBOR_JSON};
      const HERO_UNLOCK_LABELS = {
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
      };

      const SECTION_W = 680;
      const TOTAL_W = ARENAS.length * SECTION_W + 680;
      const THEME_CYCLE = ['jungle', 'desert', 'snow', 'lava', 'jungle', 'crystal', 'desert', 'lava'];
      const MADMAX_KEYS = ['madmax_jungle', 'madmax_snow', 'madmax_crystal', 'madmax_lava'];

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
            const span = Math.max(1, a.trophyEnd - a.trophyStart);
            const pct = Math.max(0, Math.min(1, (tr - a.trophyStart) / span));
            return i * SECTION_W + pct * SECTION_W;
          }
        }
        return ARENAS.length * SECTION_W;
      }

      function themeOf(a) {
        const id = a && a.id ? a.id : 33;
        const mod = (((id - 1) % 8) + 8) % 8;
        const key = id >= 29 ? MADMAX_KEYS[Math.min(3, Math.floor((id - 29) / 10))] : THEME_CYCLE[mod];
        return { mod: mod, theme: THEMES[mod], bgKey: key };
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
      function drawOutlinedText(txt, x, y, size, fill, stroke, lw) {
        ctx.font = '900 ' + size + 'px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = lw || 3;
          ctx.strokeText(txt, x, y);
        }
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

      // ---------- Arena hexagon badge (black plaque, white type) ----------
      function drawArenaBadge(x, y, arenaNum) {
        const r = 33;
        ctx.save();
        ctx.translate(x, y);

        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i - Math.PI / 6;
          const px = Math.cos(ang) * r;
          const py = Math.sin(ang) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.shadowColor = 'rgba(4, 8, 16, 0.45)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 3;
        const g = ctx.createLinearGradient(0, -r, 0, r);
        g.addColorStop(0, '#3A4050');
        g.addColorStop(0.45, '#1E232E');
        g.addColorStop(1, '#0C1017');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#090C12';
        ctx.stroke();

        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i - Math.PI / 6;
          const px = Math.cos(ang) * (r - 4);
          const py = Math.sin(ang) * (r - 4);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.stroke();

        const isMadMax = arenaNum >= 29;
        const badgeLabel = isMadMax ? 'MAD MAX' : 'ARENA';
        const badgeNum = isMadMax ? ((arenaNum - 29) % 10) + 1 : arenaNum;
        drawPlainText(badgeLabel, 0, -12, isMadMax ? 8.5 : 10.5, isMadMax ? '#FDBA74' : '#E8EEF6');
        drawPlainText(String(badgeNum), 0, 10, 26, '#FFFFFF');
        ctx.restore();
      }

      function drawHeroUnlockBadge(x, y, heroIds) {
        const labels = heroIds.map((id) => HERO_UNLOCK_LABELS[id]).filter(Boolean);
        if (!labels.length) return;
        const isMultiple = labels.length > 1;
        ctx.save();
        ctx.fillStyle = 'rgba(9, 14, 24, 0.92)';
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(x - 74, y - 2, 148, isMultiple ? 40 : 28, 9);
        ctx.fill();
        ctx.stroke();
        drawPlainText(isMultiple ? 'NEW HEROES' : 'NEW HERO', x, y + (isMultiple ? 7 : 6), 8, '#F5C542');
        labels.forEach((label, index) => {
          drawPlainText(label, x, y + (isMultiple ? 20 + index * 11 : 19), 7.5, '#FFFFFF');
        });
        ctx.restore();
      }

      // ---------- Reward art ----------
      function drawRewardArt(type, x, y, s) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s, s);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 2.1;

        if (type === 'wood') {
          const logs = [[-3, 5, -0.08], [3, -3, 0.06]];
          for (const lg of logs) {
            ctx.save();
            ctx.translate(lg[0], lg[1]);
            ctx.rotate(lg[2]);
            const g = ctx.createLinearGradient(0, -6, 0, 6);
            g.addColorStop(0, '#F7C078');
            g.addColorStop(0.45, '#CB7F35');
            g.addColorStop(1, '#7C4416');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.roundRect(-12, -5.5, 23, 11, 3); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = 'rgba(90, 48, 16, 0.6)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-6, -2.6); ctx.lineTo(5, -2.6);
            ctx.moveTo(-7, 1.6); ctx.lineTo(4, 1.6);
            ctx.stroke();
            ctx.fillStyle = '#F2C089';
            ctx.beginPath(); ctx.ellipse(11, 0, 4.6, 5.4, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#8A451A'; ctx.lineWidth = 1.1;
            ctx.beginPath(); ctx.ellipse(11, 0, 4.6, 5.4, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(11, 0, 2.3, 2.8, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#09090B'; ctx.lineWidth = 2.1;
            ctx.restore();
          }
        } else if (type === 'gems') {
          const shards = [[-8, 6.5, 15, -0.24], [1, 8, 22, 0], [9, 6, 14, 0.26]];
          for (const sh of shards) {
            ctx.save();
            ctx.translate(sh[0], 1);
            ctx.rotate(sh[3]);
            const w = sh[1], hh = sh[2];
            ctx.fillStyle = '#0EA5E9';
            ctx.beginPath();
            ctx.moveTo(0, -hh * 0.5);
            ctx.lineTo(w, -hh * 0.1);
            ctx.lineTo(w * 0.76, hh * 0.34);
            ctx.lineTo(0, hh * 0.5);
            ctx.lineTo(-w * 0.76, hh * 0.34);
            ctx.lineTo(-w, -hh * 0.1);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#082F49';
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.fillStyle = '#7DD3FC';
            ctx.beginPath();
            ctx.moveTo(0, -hh * 0.5);
            ctx.lineTo(0, hh * 0.5);
            ctx.lineTo(-w * 0.76, hh * 0.34);
            ctx.lineTo(-w, -hh * 0.1);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#BAE6FD';
            ctx.beginPath();
            ctx.moveTo(0, -hh * 0.5);
            ctx.lineTo(-w * 0.56, -hh * 0.2);
            ctx.lineTo(0, -hh * 0.08);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(224,242,254,0.9)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(-w * 0.5, -hh * 0.3);
            ctx.lineTo(-w * 0.22, -hh * 0.36);
            ctx.stroke();
            ctx.restore();
          }
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(13, -15); ctx.lineTo(13, -9);
          ctx.moveTo(10, -12); ctx.lineTo(16, -12);
          ctx.stroke();
        } else if (type === 'coins') {
          const coins = [[-7, 4, 8], [6, 3, 9], [0, -5, 9]];
          for (const coinItem of coins) {
            const ox = coinItem[0], oy = coinItem[1], radius = coinItem[2];
            const coin = ctx.createLinearGradient(ox - radius, oy - radius, ox + radius, oy + radius);
            coin.addColorStop(0, '#FEF08A');
            coin.addColorStop(0.48, '#FACC15');
            coin.addColorStop(1, '#CA8A04');
            ctx.fillStyle = '#A16207';
            ctx.beginPath(); ctx.ellipse(ox, oy + 2.5, radius, radius * 0.78, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = coin;
            ctx.beginPath(); ctx.arc(ox, oy, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = '#FEF3C7'; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(ox, oy, radius - 2.5, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#A16207'; ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(ox, oy - 4); ctx.lineTo(ox, oy + 4);
            ctx.moveTo(ox - 2, oy - 2); ctx.lineTo(ox + 2, oy - 2);
            ctx.moveTo(ox - 2, oy + 2); ctx.lineTo(ox + 2, oy + 2);
            ctx.stroke();
            ctx.strokeStyle = '#09090B'; ctx.lineWidth = 2.1;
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
          const card = ctx.createLinearGradient(0, -19, 0, 19);
          card.addColorStop(0, '#FDE68A');
          card.addColorStop(0.55, '#D97706');
          card.addColorStop(1, '#92400E');
          ctx.fillStyle = card;
          ctx.beginPath(); ctx.roundRect(-15, -19, 30, 38, 5); ctx.fill(); ctx.stroke();
          const art = ctx.createLinearGradient(-10, -15, 10, 5);
          art.addColorStop(0, '#38BDF8');
          art.addColorStop(1, '#1E3A8A');
          ctx.fillStyle = art;
          ctx.beginPath(); ctx.roundRect(-11, -15, 22, 26, 3); ctx.fill();
          ctx.strokeStyle = '#0F172A'; ctx.lineWidth = 1.5; ctx.stroke();
          const armor = ctx.createLinearGradient(-8, -12, 8, 6);
          armor.addColorStop(0, '#F1F5F9');
          armor.addColorStop(0.55, '#94A3B8');
          armor.addColorStop(1, '#475569');
          ctx.fillStyle = armor;
          ctx.beginPath();
          ctx.moveTo(-9, 6); ctx.lineTo(-7, 1); ctx.lineTo(-4, -2);
          ctx.lineTo(-4, -8); ctx.quadraticCurveTo(0, -14, 4, -8);
          ctx.lineTo(4, -2); ctx.lineTo(7, 1); ctx.lineTo(9, 6);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#0F172A';
          ctx.beginPath(); ctx.roundRect(-3.2, -7, 6.4, 3.4, 1.4); ctx.fill();
          ctx.fillStyle = '#38BDF8';
          ctx.fillRect(-2, -6, 1.2, 1);
          ctx.fillRect(0.8, -6, 1.2, 1);
          ctx.fillStyle = '#EF4444';
          ctx.beginPath(); ctx.moveTo(-3, -10); ctx.lineTo(0, -16); ctx.lineTo(3, -10); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FACC15';
          for (const sx of [-6, 0, 6]) {
            ctx.beginPath(); ctx.arc(sx, 13, 1.8, 0, Math.PI * 2); ctx.fill();
          }
        }
        ctx.restore();
      }

      // ---------- CR-style white reward card with a speech-bubble tail ----------
      function drawRewardCard(cx, tipY, rw, state, now) {
        const isUnit = rw.type === 'unit_card';
        const isChest = rw.type === 'chest';
        const w = isUnit ? 62 : 58;
        const h = isUnit ? 70 : 58;
        const left = cx - w / 2;
        const top = tipY - 13 - h;
        const rad = 13;
        const pulse = state === 'claim' ? 1 + Math.sin(now * 0.006) * 0.03 : 1;

        ctx.save();
        if (state === 'claimed') ctx.globalAlpha = 0.88;
        ctx.translate(cx, tipY);
        ctx.scale(pulse, pulse);
        ctx.translate(-cx, -tipY);

        if (state === 'claim') {
          ctx.shadowColor = 'rgba(250, 204, 21, 0.85)';
          ctx.shadowBlur = 16;
        } else {
          ctx.shadowColor = 'rgba(4, 10, 20, 0.35)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetY = 4;
        }

        // bubble tail
        ctx.beginPath();
        ctx.moveTo(cx - 10, top + h - 14);
        ctx.lineTo(cx + 10, top + h - 14);
        ctx.lineTo(cx, tipY);
        ctx.closePath();
        ctx.fillStyle = '#E9EFF6';
        ctx.strokeStyle = '#16202E';
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        // card body
        const g = ctx.createLinearGradient(0, top, 0, top + h);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.55, '#F3F7FB');
        g.addColorStop(1, '#D9E4EF');
        ctx.beginPath();
        ctx.roundRect(left, top, w, h, rad);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = '#16202E';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.beginPath();
        ctx.roundRect(left + 4, top + 4, w - 8, h - 8, rad - 4);
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // content
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(left + 2, top + 2, w - 4, h - 4, rad - 2);
        ctx.clip();

        if (isUnit) {
          drawRewardArt('unit_card', cx, top + 26, 0.72);
          ctx.fillStyle = '#16202E';
          ctx.beginPath();
          ctx.roundRect(left + 7, top + h - 20, w - 14, 14, 6);
          ctx.fill();
          drawPlainText('UNLOCK', cx, top + h - 12.5, 8.5, '#FFFFFF');
        } else if (isChest) {
          drawRewardArt('chest', cx, top + h / 2 + 1, 0.92);
        } else {
          drawRewardArt(rw.type, cx, top + 20, 0.84);
          let num = String(rw.amount);
          if (rw.type === 'power') num = '+' + rw.amount;
          drawPlainText(num, cx, top + h - 12, num.length > 3 ? 13 : 16, '#16202E');
        }
        ctx.restore();

        // state badge
        if (state === 'claim' || state === 'claimed') {
          const bx = left + w - 5;
          const by = top + 5;
          ctx.beginPath();
          ctx.arc(bx, by, 11, 0, Math.PI * 2);
          ctx.fillStyle = state === 'claim' ? '#22C55E' : '#15803D';
          ctx.fill();
          ctx.strokeStyle = '#0B1220';
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(bx - 4.5, by);
          ctx.lineTo(bx - 1, by + 4);
          ctx.lineTo(bx + 5, by - 4);
          ctx.stroke();
        }
        ctx.restore();

        return { x: left - 6, y: top - 6, w: w + 12, h: tipY - top + 12 };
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
        ctx.strokeStyle = '#0B1220';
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
        ctx.fillStyle = theme.under;
        ctx.fill();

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
        const roadColor = a.road || '#86EFAC';

        ctx.beginPath();
        traceCurve(roadYAt, startX, endX, H, 14);
        ctx.strokeStyle = 'rgba(12, 24, 14, 0.16)';
        ctx.lineWidth = 33;
        ctx.stroke();

        ctx.beginPath();
        traceCurve(roadYAt, startX, endX, H, 14);
        ctx.strokeStyle = mixHex(roadColor, '#20301E', 0.42);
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
        ctx.strokeStyle = 'rgba(255,255,255,0.72)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 14]);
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

        ctx.clearRect(0, 0, W, H);
        hitBoxes = [];

        const firstIdx = Math.max(0, Math.floor(scrollX / SECTION_W) - 1);
        const lastIdx = Math.min(ARENAS.length, Math.ceil((scrollX + W) / SECTION_W) + 1);

        const arenaAt = (i) => (
          i < ARENAS.length
            ? ARENAS[i]
            : { id: 33, sky: '#7DD3FC', hill: '#0284C7', ground: '#0369A1', road: '#38BDF8' }
        );

        // 1. backdrop paintings
        for (let i = firstIdx; i <= lastIdx; i++) {
          const a = arenaAt(i);
          drawBackdrop(i * SECTION_W - scrollX, a, H, themeOf(a));
        }

        // 2. terrain
        for (let i = firstIdx; i <= lastIdx; i++) {
          const a = arenaAt(i);
          const info = themeOf(a);
          drawTerrain(i * SECTION_W - scrollX, i * SECTION_W, (i + 1) * SECTION_W, a, H, info.theme);
        }

        // 3. road + props + badges
        for (let i = firstIdx; i <= lastIdx; i++) {
          const startX = i * SECTION_W;
          const endX = startX + SECTION_W;
          const a = arenaAt(i);
          drawRoad(startX - scrollX, startX, endX, a, H);

          // props sit on the grass, clear of the reward lanes
          const plan = propPlan(a.id);
          const spots = [0.06, 0.2, 0.37, 0.52, 0.68, 0.83, 0.95];
          for (let p = 0; p < spots.length; p++) {
            const kind = plan[p % plan.length];
            const wx = startX + spots[p] * SECTION_W + Math.sin(startX * 0.01 + p * 2.3) * 16;
            const propY = Math.min(
              roadYAt(wx, H) - 26,
              Math.max(ridgeYAt(wx, H) + 30, roadYAt(wx, H) - 64)
            );
            drawProp(kind, wx - scrollX, propY, 0.95 + hash01(startX + p * 37) * 0.5, a);
          }

          if (i < ARENAS.length) {
            const badgeX = startX + SECTION_W * 0.5 - scrollX;
            const badgeY = H * 0.21;
            drawArenaBadge(badgeX, badgeY, a.id);
            if (a.heroUnlocks && a.heroUnlocks.length) {
              drawHeroUnlockBadge(badgeX, badgeY + 46, a.heroUnlocks);
            }
            hitBoxes.push({
              x: badgeX - 76,
              y: badgeY - 40,
              w: 152,
              h: a.heroUnlocks && a.heroUnlocks.length ? 128 : 82,
              canClaim: false,
              arena: a,
            });
          } else {
            const hx = startX + 220 - scrollX;
            const hy = roadYAt(startX + 220, H);
            drawOutlinedText('⛵ BUSTER HARBOR', hx, hy - 64, 22, '#FFFFFF', '#091727', 5);
            drawOutlinedText(HARBOR.trophyStart + '+ 🏆', hx, hy - 38, 14, '#FDE047', '#091727', 3);
          }
        }

        // 4. player position marker (cards draw over it)
        const worldPx = trophyToX(trophies);
        const px = worldPx - scrollX;
        const py = roadYAt(worldPx, H);
        if (px > -60 && px < W + 60) {
          drawPlayerCastle(Math.max(24, Math.min(W - 24, px)), py - 4);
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

            drawPip(sx, ry, state);

            const lift = rIdx % 2 === 0 ? 0 : 22;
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

        // 6. bottom progress bar
        const barH = 36;
        const barY = H - barH;
        ctx.fillStyle = '#0A1220';
        ctx.fillRect(0, barY, W, barH);
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(0, barY, W, 2);

        const fillW = Math.max(0, Math.min(W, px));
        if (fillW > 0) {
          const fg = ctx.createLinearGradient(0, barY, 0, H);
          fg.addColorStop(0, '#FFD75A');
          fg.addColorStop(0.55, '#F3BE2B');
          fg.addColorStop(1, '#D79A12');
          ctx.fillStyle = fg;
          ctx.fillRect(0, barY + 2, fillW, barH - 2);
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, barY + 2, fillW, barH - 2);
          ctx.clip();
          ctx.fillStyle = 'rgba(255,255,255,0.14)';
          for (let sx = -barH; sx < fillW + barH; sx += 30) {
            ctx.beginPath();
            ctx.moveTo(sx, barY + 2);
            ctx.lineTo(sx + 14, barY + 2);
            ctx.lineTo(sx + 3, H);
            ctx.lineTo(sx - 11, H);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        for (let i = firstIdx; i < Math.min(ARENAS.length, lastIdx + 1); i++) {
          for (const rw of ARENAS[i].rewards) {
            const tx = trophyToX(rw.trophies) - scrollX;
            if (tx < -40 || tx > W + 40) continue;
            ctx.strokeStyle = 'rgba(6, 10, 18, 0.85)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(tx, barY);
            ctx.lineTo(tx, H);
            ctx.stroke();
            drawOutlinedText(String(rw.trophies), tx, barY - 8, 13, '#FFFFFF', '#060A12', 4.5);
          }
        }

        const markerX = Math.max(44, Math.min(W - 44, px));
        ctx.beginPath();
        ctx.roundRect(markerX - 38, barY - 42, 76, 26, 8);
        ctx.fillStyle = '#101A2B';
        ctx.fill();
        ctx.strokeStyle = '#E9B949';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(markerX - 7, barY - 16);
        ctx.lineTo(markerX + 7, barY - 16);
        ctx.lineTo(markerX, barY - 8);
        ctx.closePath();
        ctx.fillStyle = '#101A2B';
        ctx.fill();
        ctx.strokeStyle = '#E9B949';
        ctx.stroke();
        drawOutlinedText('🏆 ' + trophies, markerX, barY - 29, 13, '#FFFFFF', '#060A12', 3);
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
