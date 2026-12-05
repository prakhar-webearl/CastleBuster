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
    html, body { width: 100%; height: 100%; overflow: hidden; background: #12161F; touch-action: none; }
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

      const canvas = document.getElementById('road');
      const ctx = canvas.getContext('2d');
      const bgImgs = {};

      let trophies = 1300;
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
        canvas.width = window.innerWidth * dpr;
        canvas.height = window.innerHeight * dpr;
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

      function roadYAt(wx, H) {
        const base = H * 0.72;
        return base + Math.sin(wx * 0.0085) * (H * 0.045) + Math.cos(wx * 0.004) * (H * 0.02);
      }

      function drawOutlinedText(txt, x, y, size, fill = '#FFFFFF', stroke = '#09090B', lw = 4) {
        ctx.font = '900 ' + size + 'px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.strokeText(txt, x, y);
        ctx.fillStyle = fill;
        ctx.fillText(txt, x, y);
      }

      function drawHexBadge(x, y, arenaNum) {
        ctx.save();
        ctx.translate(x, y);
        const r = 40;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i - Math.PI / 6;
          const px = Math.cos(ang) * r;
          const py = Math.sin(ang) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        const g = ctx.createLinearGradient(0, -r, 0, r);
        g.addColorStop(0, '#243B57');
        g.addColorStop(0.55, '#14283F');
        g.addColorStop(1, '#091727');
        ctx.shadowColor = 'rgba(250,204,21,0.55)';
        ctx.shadowBlur = 14;
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#D6A62E';
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const ang = (Math.PI / 3) * i - Math.PI / 6;
          const px = Math.cos(ang) * (r - 5);
          const py = Math.sin(ang) * (r - 5);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = 'rgba(125,211,252,0.82)';
        ctx.stroke();

        const isMadMax = arenaNum >= 29;
        const badgeLabel = isMadMax ? 'MAD MAX' : 'ARENA';
        const badgeNum = isMadMax ? ((arenaNum - 29) % 10) + 1 : arenaNum;
        drawOutlinedText(badgeLabel, 0, -13, isMadMax ? 9.5 : 11.5, isMadMax ? '#FB923C' : '#FDE68A', '#091727', 3);
        drawOutlinedText(String(badgeNum), 0, 11, 25, '#FFFFFF', '#091727', 4.5);
        ctx.restore();
      }

      function drawHeroUnlockBadge(x, y, heroIds) {
        const labels = heroIds.map((id) => HERO_UNLOCK_LABELS[id]).filter(Boolean);
        if (!labels.length) return;
        const isMultiple = labels.length > 1;
        const badgeHeight = isMultiple ? 40 : 28;
        ctx.save();
        ctx.fillStyle = 'rgba(9,23,39,0.94)';
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(x - 71, y - 2, 142, badgeHeight, 8);
        ctx.fill();
        ctx.stroke();
        drawOutlinedText(isMultiple ? 'NEW HEROES' : 'NEW HERO', x, y + (isMultiple ? 7 : 6), 8, '#FDE68A', '#091727', 2);
        labels.forEach((label, index) => {
          drawOutlinedText(label, x, y + (isMultiple ? 20 + index * 11 : 18), 7.5, '#FFFFFF', '#091727', 2);
        });
        ctx.restore();
      }

      function drawRewardArt(type, x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(1.38, 1.38);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 2.1;

        if (type === 'wood') {
          for (const [ox, oy, rot] of [[-5, 5, -0.1], [6, 5, 0.08], [0, -4, 0]]) {
            ctx.save();
            ctx.translate(ox, oy);
            ctx.rotate(rot);
            const g = ctx.createLinearGradient(0, -6, 0, 6);
            g.addColorStop(0, '#F4B45E');
            g.addColorStop(0.45, '#C77932');
            g.addColorStop(1, '#713F12');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.roundRect(-11, -5, 22, 10, 4); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = 'rgba(255,230,180,0.72)';
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(-5, -2.5); ctx.lineTo(3, -2.5); ctx.stroke();
            ctx.fillStyle = '#FDE68A';
            ctx.beginPath(); ctx.arc(8, 0, 4.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = '#92400E'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(8, 0, 2, 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = '#09090B'; ctx.lineWidth = 2.2;
            ctx.restore();
          }
        } else if (type === 'gems') {
          const sapphire = ctx.createLinearGradient(-10, -12, 10, 12);
          sapphire.addColorStop(0, '#BAE6FD');
          sapphire.addColorStop(0.38, '#38BDF8');
          sapphire.addColorStop(1, '#075985');
          ctx.fillStyle = sapphire;
          ctx.beginPath();
          ctx.moveTo(-13, -6); ctx.lineTo(-8, -14); ctx.lineTo(8, -14);
          ctx.lineTo(13, -6); ctx.lineTo(0, 14); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#E0F2FE';
          ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(0, -6); ctx.lineTo(-13, -6); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#7DD3FC';
          ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(0, -6); ctx.lineTo(0, 13); ctx.lineTo(-13, -6); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#0EA5E9';
          ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(13, -6); ctx.lineTo(0, 13); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#0369A1';
          ctx.beginPath(); ctx.moveTo(13, -6); ctx.lineTo(0, 13); ctx.lineTo(8, -14); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(224,242,254,0.9)';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(-8, -13); ctx.lineTo(-3, -9); ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(10, -16); ctx.lineTo(10, -12);
          ctx.moveTo(8, -14); ctx.lineTo(12, -14);
          ctx.stroke();
        } else if (type === 'coins') {
          for (const [ox, oy, radius] of [[-7, 4, 8], [6, 3, 9], [0, -5, 9]]) {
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
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.beginPath(); ctx.ellipse(0, 11, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
          const wood = ctx.createLinearGradient(0, -13, 0, 12);
          wood.addColorStop(0, '#D99146');
          wood.addColorStop(0.5, '#9A4F1C');
          wood.addColorStop(1, '#5B2C12');
          ctx.fillStyle = wood;
          ctx.beginPath();
          ctx.moveTo(-14, -2); ctx.lineTo(-14, -7);
          ctx.quadraticCurveTo(-14, -14, -7, -14);
          ctx.lineTo(7, -14); ctx.quadraticCurveTo(14, -14, 14, -7);
          ctx.lineTo(14, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.roundRect(-14, -3, 28, 15, 3); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#F3C969'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(12, -2); ctx.stroke();
          ctx.strokeStyle = '#5B2C12'; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-9, 1); ctx.lineTo(-9, 10);
          ctx.moveTo(9, 1); ctx.lineTo(9, 10);
          ctx.moveTo(-13, 5); ctx.lineTo(-5, 5);
          ctx.moveTo(5, 5); ctx.lineTo(13, 5);
          ctx.stroke();
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(-12, -12, 3, 22);
          ctx.fillRect(9, -12, 3, 22);
          ctx.strokeStyle = '#713F12'; ctx.lineWidth = 1.5;
          ctx.strokeRect(-12, -12, 3, 22);
          ctx.strokeRect(9, -12, 3, 22);
          ctx.strokeStyle = '#FEF08A'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.arc(0, 0, 3.8, Math.PI, 0); ctx.stroke();
          ctx.fillStyle = '#EAB308';
          ctx.beginPath(); ctx.roundRect(-4.5, -1, 9, 9, 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#713F12';
          ctx.beginPath(); ctx.arc(0, 2, 1.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillRect(-0.7, 2, 1.4, 3);
        } else if (type === 'power') {
          const powerBadge = ctx.createLinearGradient(0, -14, 0, 14);
          powerBadge.addColorStop(0, '#38BDF8');
          powerBadge.addColorStop(1, '#075985');
          ctx.fillStyle = '#0F172A';
          ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = powerBadge;
          ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.moveTo(2, -10); ctx.lineTo(-6, 1); ctx.lineTo(-1.5, 1);
          ctx.lineTo(-4, 10); ctx.lineTo(7, -3); ctx.lineTo(2, -3); ctx.closePath();
          ctx.fill(); ctx.strokeStyle = '#713F12'; ctx.lineWidth = 1.2; ctx.stroke();
          ctx.strokeStyle = '#FFF7AE'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(1, -7); ctx.lineTo(-3, -1); ctx.stroke();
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
          ctx.beginPath(); ctx.roundRect(-11, -15, 22, 22, 3); ctx.fill();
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
          ctx.fillStyle = '#0F172A';
          ctx.beginPath(); ctx.roundRect(-11, 8, 22, 7, 2); ctx.fill();
          ctx.fillStyle = '#FACC15';
          for (const sx of [-5, 0, 5]) {
            ctx.beginPath(); ctx.arc(sx, 11.5, 1.7, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = '#FACC15';
          ctx.beginPath(); ctx.arc(9, -13, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      }

      function drawPlayerCastle(x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 2.4;
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath(); ctx.ellipse(0, 6, 18, 6, 0, 0, Math.PI * 2); ctx.fill();
        // Steel body
        const body = ctx.createLinearGradient(-14, -22, 14, 2);
        body.addColorStop(0, '#F8FAFC');
        body.addColorStop(0.55, '#CBD5E1');
        body.addColorStop(1, '#64748B');
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.roundRect(-14, -22, 28, 24, 3); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(250,204,21,0.9)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-11, -18); ctx.lineTo(11, -18); ctx.stroke();
        // Door arch
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 2.4;
        ctx.fillStyle = '#173454';
        ctx.beginPath(); ctx.arc(0, -4, 5, Math.PI, 0); ctx.lineTo(5, 2); ctx.lineTo(-5, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
        // Enamel roof with gold trim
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

      function drawProp(arenaId, x, y) {
        const mod = (arenaId - 1) % 8;
        ctx.save();
        ctx.translate(x, y);
        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath(); ctx.ellipse(0, 4, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 2.2;

        if (mod === 1) {
          // Desert Cactus
          ctx.fillStyle = '#22C55E';
          ctx.beginPath(); ctx.roundRect(-5, -34, 10, 34, 5); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.roundRect(-14, -24, 10, 7, 3); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.roundRect(4, -20, 10, 7, 3); ctx.fill(); ctx.stroke();
        } else if (mod === 3) {
          // Volcano Dead Tree / Rock
          ctx.fillStyle = '#451A03';
          ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-2, -30); ctx.lineTo(2, -30); ctx.lineTo(4, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-1, -22); ctx.lineTo(-12, -32); ctx.moveTo(1, -18); ctx.lineTo(11, -28); ctx.stroke();
        } else if (mod === 4 || mod === 7) {
          // Ancient Ruins Column
          ctx.fillStyle = '#CBD5E1';
          ctx.fillRect(-7, -28, 14, 28); ctx.strokeRect(-7, -28, 14, 28);
          ctx.fillRect(-10, -32, 20, 5); ctx.strokeRect(-10, -32, 20, 5);
        } else {
          // Pine / Snowy Pine Tree
          ctx.fillStyle = '#78350F';
          ctx.fillRect(-3.5, -10, 7, 10); ctx.strokeRect(-3.5, -10, 7, 10);
          ctx.fillStyle = mod === 2 ? '#BAE6FD' : '#15803D';
          for (const [w, ty] of [[18, -10], [14, -22], [10, -33]]) {
            ctx.beginPath(); ctx.moveTo(-w, ty); ctx.lineTo(0, ty - 16); ctx.lineTo(w, ty); ctx.closePath();
            ctx.fill(); ctx.stroke();
          }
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

        // 1. Sky + Clouds + Far Parallax Mountains
        for (let i = firstIdx; i <= lastIdx; i++) {
          const sx = i * SECTION_W - scrollX;
          const a = i < ARENAS.length ? ARENAS[i] : { sky: HARBOR.sky, hill: '#0284C7', ground: HARBOR.sea, road: '#38BDF8', id: 29 };
          const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
          skyGrad.addColorStop(0, a.sky);
          skyGrad.addColorStop(1, '#F8FAFC');
          ctx.fillStyle = skyGrad;
          ctx.fillRect(sx - 2, 0, SECTION_W + 4, H);

          // Real Illustrated Arena Background Image clipped to this section
          const mod = ((a.id || 1) - 1) % 8;
          const themeCycle = ['jungle', 'desert', 'snow', 'lava', 'jungle', 'crystal', 'desert', 'lava'];
          const madmaxKeys = ['madmax_jungle', 'madmax_snow', 'madmax_crystal', 'madmax_lava'];
          const themeKey = a.id >= 29 ? madmaxKeys[Math.min(3, Math.floor((a.id - 29) / 10))] : (themeCycle[mod] || 'jungle');
          const bgImg = bgImgs[themeKey];
          if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(sx, 0, SECTION_W + 1, H * 0.66);
            ctx.clip();
            ctx.globalAlpha = 0.72;
            const imgAspect = bgImg.naturalWidth / bgImg.naturalHeight;
            const boxH = H * 0.66;
            const drawW = Math.max(SECTION_W + 4, boxH * imgAspect);
            const drawH = drawW / imgAspect;
            ctx.drawImage(bgImg, sx + (SECTION_W - drawW) * 0.5, (boxH - drawH) * 0.5, drawW, drawH);
            ctx.restore();
          }

          // Soft Clouds
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          const cx = sx + 120 - (scrollX * 0.12) % 80;
          ctx.beginPath(); ctx.ellipse(cx, H * 0.22, 48, 16, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(cx + 180, H * 0.16, 36, 12, 0, 0, Math.PI * 2); ctx.fill();

          // Back Mountain Layer (soft atmospheric depth)
          ctx.fillStyle = a.hill;
          ctx.globalAlpha = 0.48;
          ctx.beginPath();
          ctx.moveTo(sx - 20, H * 0.78);
          ctx.quadraticCurveTo(sx + SECTION_W * 0.35, H * 0.28, sx + SECTION_W * 0.72, H * 0.46);
          ctx.quadraticCurveTo(sx + SECTION_W * 0.9, H * 0.32, sx + SECTION_W + 20, H * 0.5);
          ctx.lineTo(sx + SECTION_W + 20, H * 0.78);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        // 2. Island Surface + 2-Layer 3D Cliff Crust + Themed Underground Silhouettes (matching Image 1!)
        for (let i = firstIdx; i <= lastIdx; i++) {
          const startX = i * SECTION_W;
          const endX = startX + SECTION_W;
          const sx = startX - scrollX;
          const a = i < ARENAS.length ? ARENAS[i] : { ground: HARBOR.sea, hill: '#0284C7', road: '#38BDF8', id: 33 };
          const mod = (a.id - 1) % 8;

          // Themed dark underground backdrop below floating island (no plain black void!)
          const underColor = mod === 1 ? '#1E1306' : mod === 2 ? '#081C2E' : mod === 3 ? '#1F0A0A' : '#061A14';
          ctx.fillStyle = underColor;
          ctx.fillRect(sx - 1, H * 0.65, SECTION_W + 2, H * 0.35);
          // Subtle silhouette trees/cacti in the underground shadow
          ctx.fillStyle = 'rgba(255,255,255,0.04)';
          for (let ux = startX + 80; ux < endX - 40; ux += 170) {
            const upx = ux - scrollX;
            if (mod === 1) {
              ctx.fillRect(upx - 4, H - 78, 8, 44);
              ctx.fillRect(upx - 14, H - 64, 10, 6);
              ctx.fillRect(upx + 4, H - 58, 10, 6);
            } else {
              ctx.beginPath();
              ctx.moveTo(upx - 18, H - 34);
              ctx.lineTo(upx, H - 84);
              ctx.lineTo(upx + 18, H - 34);
              ctx.closePath();
              ctx.fill();
            }
          }

          // Solid Rolling Foreground Hills forming the 3D Island Upper Slope
          ctx.fillStyle = a.ground;
          ctx.beginPath();
          ctx.moveTo(sx, roadYAt(startX, H) + 28);
          ctx.quadraticCurveTo(sx + SECTION_W * 0.26, H * 0.34, sx + SECTION_W * 0.56, H * 0.52);
          ctx.quadraticCurveTo(sx + SECTION_W * 0.82, H * 0.36, sx + SECTION_W, roadYAt(endX, H) + 28);
          for (let wx = endX; wx >= startX; wx -= 20) {
            ctx.lineTo(wx - scrollX, roadYAt(wx, H) + 28);
          }
          ctx.closePath();
          ctx.fill();

          // Custom Mad Max Ground Strip along the road for Arenas 29+
          if (a.id >= 29) {
            const roadKeys = ['road_madmax_jungle', 'road_madmax_snow', 'road_madmax_crystal', 'road_madmax_lava'];
            const rImg = bgImgs[roadKeys[Math.min(3, Math.floor((a.id - 29) / 10))]];
            if (rImg && rImg.complete && rImg.naturalWidth > 0) {
              ctx.save();
              ctx.beginPath();
              ctx.rect(sx, H * 0.60, SECTION_W + 1, H * 0.34);
              ctx.clip();
              ctx.globalAlpha = 0.85;
              ctx.drawImage(rImg, sx, H * 0.62, SECTION_W + 2, H * 0.28);
              ctx.restore();
            }
          }

          // 2-Layer Wavy 3D Cliff Crust (~38px thick, Image 1 style)
          const cliffTop = i === ARENAS.length ? '#0369A1' : (mod === 1 ? '#D97706' : mod === 2 ? '#0284C7' : '#78350F');
          const cliffBot = i === ARENAS.length ? '#0C4A6E' : (mod === 1 ? '#92400E' : mod === 2 ? '#0369A1' : '#451A03');

          // Lower darker strata with wavy bottom edge
          ctx.fillStyle = cliffBot;
          ctx.beginPath();
          for (let wx = startX; wx <= endX; wx += 20) {
            const px = wx - scrollX;
            const py = roadYAt(wx, H) + 26;
            if (wx === startX) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          for (let wx = endX; wx >= startX; wx -= 20) {
            const wave = Math.sin(wx * 0.04) * 5;
            ctx.lineTo(wx - scrollX, roadYAt(wx, H) + 60 + wave);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#09090B';
          ctx.lineWidth = 3;
          ctx.stroke();

          // Upper lighter cliff band
          ctx.fillStyle = cliffTop;
          ctx.beginPath();
          for (let wx = startX; wx <= endX; wx += 20) {
            const px = wx - scrollX;
            const py = roadYAt(wx, H) + 26;
            if (wx === startX) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          for (let wx = endX; wx >= startX; wx -= 20) {
            const wave = Math.cos(wx * 0.05) * 3;
            ctx.lineTo(wx - scrollX, roadYAt(wx, H) + 43 + wave);
          }
          ctx.closePath();
          ctx.fill();

          // Hanging Icicles in Ice Arena (mod === 2)
          if (mod === 2) {
            ctx.fillStyle = '#7DD3FC';
            for (let ix = startX + 45; ix < endX - 20; ix += 85) {
              const px = ix - scrollX;
              const py = roadYAt(ix, H) + 52;
              ctx.beginPath();
              ctx.moveTo(px - 8, py);
              ctx.lineTo(px, py + 22);
              ctx.lineTo(px + 8, py);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
          }

          // Top terrain fill
          ctx.fillStyle = a.ground;
          ctx.beginPath();
          for (let wx = startX; wx <= endX; wx += 20) {
            const px = wx - scrollX;
            const py = roadYAt(wx, H) - 34;
            if (wx === startX) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          for (let wx = endX; wx >= startX; wx -= 20) {
            ctx.lineTo(wx - scrollX, roadYAt(wx, H) + 28);
          }
          ctx.closePath();
          ctx.fill();

          // Island top rim & cliff lip lines
          ctx.strokeStyle = 'rgba(255,255,255,0.22)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          for (let wx = startX; wx <= endX; wx += 20) {
            const px = wx - scrollX;
            const py = roadYAt(wx, H) + 28;
            if (wx === startX) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Curved Winding Road
          ctx.strokeStyle = 'rgba(15,23,42,0.38)';
          ctx.lineWidth = 28;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let wx = startX; wx <= endX; wx += 16) {
            const px = wx - scrollX;
            const py = roadYAt(wx, H);
            if (wx === startX) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();

          ctx.strokeStyle = 'rgba(250,204,21,0.78)';
          ctx.lineWidth = 21;
          ctx.stroke();

          ctx.strokeStyle = a.road;
          ctx.lineWidth = 15;
          ctx.stroke();

          ctx.strokeStyle = 'rgba(255,255,255,0.82)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 11]);
          ctx.lineDashOffset = -scrollX;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.lineDashOffset = 0;

          // Decorations & Hexagon Badge
          if (i < ARENAS.length) {
            drawProp(a.id, startX + 75 - scrollX, roadYAt(startX + 75, H) - 32);
            drawProp(a.id, startX + 335 - scrollX, roadYAt(startX + 335, H) - 26);
            const badgeX = startX + SECTION_W * 0.5 - scrollX;
            const badgeY = H * 0.24;
            drawHexBadge(badgeX, badgeY, a.id);
            if (a.heroUnlocks?.length) {
              drawHeroUnlockBadge(badgeX, badgeY + 53, a.heroUnlocks);
            }
            hitBoxes.push({
              x: badgeX - 74,
              y: badgeY - 44,
              w: 148,
              h: a.heroUnlocks?.length ? 140 : 92,
              canClaim: false,
              arena: a,
            });
          } else {
            // Buster Harbor Finale Ship
            const hx = startX + 190 - scrollX;
            const hy = roadYAt(startX + 190, H) - 18;
            drawOutlinedText('⛵ BUSTER HARBOR', hx, hy - 55, 22, '#FFFFFF', '#09090B', 5);
            drawOutlinedText(HARBOR.trophyStart + '+ 🏆', hx, hy - 25, 14, '#FDE047', '#09090B', 3);
          }
        }

        // 3. Milestone Diamond Nodes + Zigzag Speech-Bubble Reward Cards
        for (let i = firstIdx; i < Math.min(ARENAS.length, lastIdx + 1); i++) {
          const a = ARENAS[i];
          a.rewards.forEach((rw, rIdx) => {
            const wx = trophyToX(rw.trophies);
            const sx = wx - scrollX;
            const ry = roadYAt(wx, H);
            const reached = trophies >= rw.trophies;
            const claimed = claimedIds.includes(rw.id);
            const canClaim = reached && !claimed;

            // Round checkpoint markers keep milestones distinct from gem rewards.
            ctx.save();
            ctx.translate(sx, ry);
            if (canClaim) {
              ctx.shadowColor = '#FACC15';
              ctx.shadowBlur = 12;
            }
            ctx.fillStyle = '#0F172A';
            ctx.strokeStyle = '#D6A62E';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.fillStyle = claimed ? '#FACC15' : reached ? '#4ADE80' : '#94A3B8';
            ctx.strokeStyle = '#FFF0AE';
            ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#0F172A';
            ctx.beginPath();
            ctx.moveTo(0, -4); ctx.lineTo(1.3, -1.3); ctx.lineTo(4, 0);
            ctx.lineTo(1.3, 1.3); ctx.lineTo(0, 4); ctx.lineTo(-1.3, 1.3);
            ctx.lineTo(-4, 0); ctx.lineTo(-1.3, -1.3); ctx.closePath(); ctx.fill();
            ctx.restore();

            // Floating reward art sits above its checkpoint, with room for its label.
            const by = ry - (rIdx % 2 === 0 ? 64 : 94) + (canClaim ? Math.sin(now * 0.006) * 4 : 0);
            const bw = 68;
            const bh = 62;

            ctx.save();
            if (claimed) ctx.globalAlpha = 0.7;
            if (canClaim) {
              ctx.shadowColor = '#22C55E';
              ctx.shadowBlur = 18;
            } else {
              ctx.shadowColor = 'rgba(0,0,0,0.45)';
              ctx.shadowBlur = 8;
            }

            drawRewardArt(rw.type, sx, by - 14);
            ctx.shadowBlur = 0;
            drawOutlinedText(rw.label, sx, by + 20, 13, '#FFFFFF', '#09090B', 4);

            if (canClaim) {
              ctx.fillStyle = '#16A34A';
              ctx.beginPath(); ctx.roundRect(sx - 24, by - 60, 48, 15, 6); ctx.fill();
              ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.stroke();
              drawOutlinedText('CLAIM', sx, by - 52.5, 8.5, '#FFFFFF', '#09090B', 2);
            } else if (claimed) {
              ctx.fillStyle = '#22C55E';
              ctx.beginPath(); ctx.arc(sx + 20, by - 36, 10, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = '#09090B'; ctx.lineWidth = 2; ctx.stroke();
              drawOutlinedText('✓', sx + 20, by - 35.5, 11, '#FFFFFF', '#09090B', 2);
            }
            ctx.restore();

            const hitTop = by - (canClaim ? 64 : claimed ? 50 : bh / 2 + 12);
            const hitBottom = by + bh / 2 + 10;
            hitBoxes.push({ x: sx - bw / 2, y: hitTop, w: bw, h: hitBottom - hitTop, rw, canClaim, arena: a });
          });
        }

        // 4. Player Current Position Castle Marker
        const px = trophyToX(trophies) - scrollX;
        const py = roadYAt(trophyToX(trophies), H);
        if (px > -60 && px < W + 60) {
          drawPlayerCastle(px, py - 6);
        }

        // 5. Bottom Synced Trophy Progress Bar (with diagonal stripe sheen)
        const barH = 34;
        const barY = H - barH;
        ctx.fillStyle = '#091727';
        ctx.fillRect(0, barY, W, barH);
        ctx.strokeStyle = '#D6A62E';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, barY); ctx.lineTo(W, barY); ctx.stroke();

        const fillW = Math.max(0, Math.min(W, px));
        if (fillW > 0) {
          const fg = ctx.createLinearGradient(0, barY, 0, H);
          fg.addColorStop(0, '#FDE047');
          fg.addColorStop(1, '#EAB308');
          ctx.fillStyle = fg;
          ctx.fillRect(0, barY + 2, fillW, barH - 2);
          // Subtle diagonal sheen stripes
          ctx.save();
          ctx.beginPath(); ctx.rect(0, barY + 2, fillW, barH - 2); ctx.clip();
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          for (let sx = -barH; sx < fillW + barH; sx += 26) {
            ctx.beginPath();
            ctx.moveTo(sx, barY + 2);
            ctx.lineTo(sx + 13, barY + 2);
            ctx.lineTo(sx + 2, H);
            ctx.lineTo(sx - 11, H);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // Milestone Tick Lines & Bold Numbers on Top Edge of Bottom Bar (Image 1 style)
        for (let i = firstIdx; i < Math.min(ARENAS.length, lastIdx + 1); i++) {
          for (const rw of ARENAS[i].rewards) {
            const tx = trophyToX(rw.trophies) - scrollX;
            if (tx < -30 || tx > W + 30) continue;
            ctx.strokeStyle = '#09090B';
            ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.moveTo(tx, barY); ctx.lineTo(tx, H); ctx.stroke();
            drawOutlinedText(String(rw.trophies), tx, barY - 4, 12.5, '#FFFFFF', '#09090B', 3.5);
          }
        }

        // Player Trophy Speech Pill above Bottom Bar (Image 1 style)
        const markerX = Math.max(40, Math.min(W - 40, px));
        ctx.fillStyle = '#13243A';
        ctx.strokeStyle = '#D6A62E';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(markerX - 32, barY - 38, 64, 24, 7); ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(markerX - 6, barY - 14);
        ctx.lineTo(markerX + 6, barY - 14);
        ctx.lineTo(markerX, barY - 7);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        drawOutlinedText('🏆 ' + trophies, markerX, barY - 26, 12, '#FFFFFF', '#09090B', 3);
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
              for (const [k, uri] of Object.entries(msg.bgUris)) {
                if (uri && !bgImgs[k]) {
                  const im = new Image();
                  im.src = uri;
                  bgImgs[k] = im;
                }
              }
            }
            if (msg.glide || firstSync) {
              targetScrollX = Math.max(0, trophyToX(trophies) - window.innerWidth * 0.45);
            }
          }
        } catch {}
      }
      window.addEventListener('message', (e) => handleMsg(e.data));
      document.addEventListener('message', (e) => handleMsg(e.data));
      postToRN({ type: 'ROAD_READY' });
    })();
  </script>
</body>
</html>`;
