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
      const SECTION_W = 420;
      const TOTAL_W = ARENAS.length * SECTION_W + 420;

      const canvas = document.getElementById('road');
      const ctx = canvas.getContext('2d');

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
        const base = H * 0.68;
        return base + Math.sin(wx * 0.0085) * (H * 0.055) + Math.cos(wx * 0.004) * (H * 0.025);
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
        const r = 32;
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
        g.addColorStop(0, '#334155');
        g.addColorStop(1, '#0F172A');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = '#09090B';
        ctx.stroke();

        drawOutlinedText('ARENA', 0, -10, 9.5, '#CBD5E1', '#09090B', 3);
        drawOutlinedText(String(arenaNum), 0, 9, 20, '#FFFFFF', '#09090B', 4);
        ctx.restore();
      }

      function drawRewardArt(type, x, y) {
        ctx.save();
        ctx.translate(x, y);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 2.2;

        if (type === 'wood') {
          // Two stacked illustrated logs
          for (const [ox, oy] of [[-5, 4], [5, -2]]) {
            ctx.fillStyle = '#B45309';
            ctx.beginPath(); ctx.roundRect(ox - 10, oy - 5, 20, 10, 4); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#FDE68A';
            ctx.beginPath(); ctx.arc(ox + 7, oy, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          }
        } else if (type === 'gems') {
          // Blue crystal gem cluster
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(10, -3); ctx.lineTo(6, 11); ctx.lineTo(-6, 11); ctx.lineTo(-10, -3); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#BAE6FD';
          ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(5, -3); ctx.lineTo(0, 6); ctx.lineTo(-5, -3); ctx.closePath(); ctx.fill();
        } else if (type === 'coins') {
          ctx.fillStyle = '#FACC15';
          ctx.beginPath(); ctx.arc(-4, 2, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(4, -2, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath(); ctx.arc(4, -2, 4.5, 0, Math.PI * 2); ctx.fill();
        } else if (type === 'chest') {
          ctx.fillStyle = '#0284C7';
          ctx.beginPath(); ctx.roundRect(-13, -10, 26, 20, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(-13, -2, 26, 4);
          ctx.fillRect(-3, -5, 6, 8);
          ctx.strokeRect(-3, -5, 6, 8);
        } else if (type === 'power') {
          // Crossed sword boost
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath(); ctx.roundRect(-12, -12, 24, 24, 6); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath(); ctx.moveTo(-5, 6); ctx.lineTo(5, -7); ctx.lineTo(8, -4); ctx.lineTo(-2, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else {
          // Unit Card
          ctx.fillStyle = '#22C55E';
          ctx.beginPath(); ctx.roundRect(-11, -13, 22, 26, 4); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#FDE047';
          ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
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

          // Soft Clouds (0.15x feel)
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          const cx = sx + 120 - (scrollX * 0.12) % 80;
          ctx.beginPath(); ctx.ellipse(cx, H * 0.22, 48, 16, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(cx + 180, H * 0.16, 36, 12, 0, 0, Math.PI * 2); ctx.fill();

          // Far Hills (curved waves)
          ctx.fillStyle = a.hill;
          ctx.globalAlpha = 0.55;
          ctx.beginPath();
          ctx.moveTo(sx - 20, H);
          ctx.quadraticCurveTo(sx + SECTION_W * 0.28, H * 0.36, sx + SECTION_W * 0.6, H * 0.52);
          ctx.quadraticCurveTo(sx + SECTION_W * 0.85, H * 0.34, sx + SECTION_W + 20, H * 0.56);
          ctx.lineTo(sx + SECTION_W + 20, H);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        // 2. Terrain Island Surface + Thick 3D Soil Strata + Curved Road
        for (let i = firstIdx; i <= lastIdx; i++) {
          const startX = i * SECTION_W;
          const endX = startX + SECTION_W;
          const a = i < ARENAS.length ? ARENAS[i] : { ground: HARBOR.sea, road: '#38BDF8', id: 29 };

          // Top terrain fill
          ctx.fillStyle = a.ground;
          ctx.beginPath();
          ctx.moveTo(startX - scrollX, H);
          for (let wx = startX; wx <= endX; wx += 20) {
            ctx.lineTo(wx - scrollX, roadYAt(wx, H) - 34);
          }
          ctx.lineTo(endX - scrollX, H);
          ctx.closePath();
          ctx.fill();

          // Thick 3D Soil Strata below terrain
          ctx.fillStyle = i === ARENAS.length ? '#0C4A6E' : '#78350F';
          ctx.beginPath();
          ctx.moveTo(startX - scrollX, H);
          for (let wx = startX; wx <= endX; wx += 20) {
            ctx.lineTo(wx - scrollX, roadYAt(wx, H) + 32);
          }
          ctx.lineTo(endX - scrollX, H);
          ctx.closePath();
          ctx.fill();

          // Dark soil edge line
          ctx.strokeStyle = '#09090B';
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let wx = startX; wx <= endX; wx += 20) {
            const px = wx - scrollX;
            const py = roadYAt(wx, H) + 32;
            if (wx === startX) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();

          // Curved Winding Road
          ctx.strokeStyle = 'rgba(15,23,42,0.38)';
          ctx.lineWidth = 24;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let wx = startX; wx <= endX; wx += 16) {
            const px = wx - scrollX;
            const py = roadYAt(wx, H);
            if (wx === startX) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();

          ctx.strokeStyle = a.road;
          ctx.lineWidth = 17;
          ctx.stroke();

          // Decorations & Hexagon Badge
          if (i < ARENAS.length) {
            drawProp(a.id, startX + 75 - scrollX, roadYAt(startX + 75, H) - 32);
            drawProp(a.id, startX + 335 - scrollX, roadYAt(startX + 335, H) - 26);
            drawHexBadge(startX + SECTION_W * 0.5 - scrollX, H * 0.24, a.id);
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

            // Diamond Node
            ctx.save();
            ctx.translate(sx, ry);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = claimed ? '#FACC15' : reached ? '#4ADE80' : '#A78BFA';
            ctx.strokeStyle = '#09090B';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.roundRect(-10, -10, 20, 20, 4); ctx.fill(); ctx.stroke();
            ctx.restore();

            // Zigzag speech bubble height
            const by = ry - (rIdx % 2 === 0 ? 74 : 108) + (canClaim ? Math.sin(now * 0.006) * 4 : 0);
            const bw = 72;
            const bh = 62;

            ctx.save();
            if (claimed) ctx.globalAlpha = 0.65;
            // Bubble glow if claimable
            if (canClaim) {
              ctx.shadowColor = '#22C55E';
              ctx.shadowBlur = 16;
            }
            const bg = ctx.createLinearGradient(sx, by - bh / 2, sx, by + bh / 2);
            bg.addColorStop(0, canClaim ? '#DCFCE7' : '#FFFFFF');
            bg.addColorStop(1, canClaim ? '#86EFAC' : '#E2E8F0');
            ctx.fillStyle = bg;
            ctx.strokeStyle = canClaim ? '#16A34A' : '#09090B';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(sx - bw / 2, by - bh / 2, bw, bh, 11);
            ctx.fill();
            ctx.stroke();
            ctx.shadowBlur = 0;

            // Speech tail
            ctx.fillStyle = canClaim ? '#86EFAC' : '#E2E8F0';
            ctx.beginPath();
            ctx.moveTo(sx - 7, by + bh / 2 - 1);
            ctx.lineTo(sx + 7, by + bh / 2 - 1);
            ctx.lineTo(sx, by + bh / 2 + 9);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            drawRewardArt(rw.type, sx, by - 9);
            drawOutlinedText(rw.label, sx, by + 17, 11, '#FFFFFF', '#09090B', 3.5);

            if (canClaim) {
              ctx.fillStyle = '#16A34A';
              ctx.beginPath(); ctx.roundRect(sx - 24, by - bh / 2 - 11, 48, 15, 5); ctx.fill();
              ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.5; ctx.stroke();
              drawOutlinedText('CLAIM', sx, by - bh / 2 - 3.5, 8.5, '#FFFFFF', '#09090B', 2);
            } else if (claimed) {
              drawOutlinedText('✓', sx + bw / 2 - 10, by - bh / 2 + 10, 12, '#22C55E', '#09090B', 3);
            }
            ctx.restore();

            hitBoxes.push({ x: sx - bw / 2, y: by - bh / 2 - 12, w: bw, h: bh + 22, rw, canClaim, arena: a });
          });
        }

        // 4. Player Current Position Marker
        const px = trophyToX(trophies) - scrollX;
        const py = roadYAt(trophyToX(trophies), H);
        if (px > -60 && px < W + 60) {
          drawOutlinedText('🏰', px, py - 24, 24, '#FFFFFF', '#09090B', 3);
        }

        // 5. Bottom Synced Trophy Progress Bar
        const barH = 34;
        const barY = H - barH;
        ctx.fillStyle = '#12161F';
        ctx.fillRect(0, barY, W, barH);
        ctx.strokeStyle = '#09090B';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, barY); ctx.lineTo(W, barY); ctx.stroke();

        const fillW = Math.max(0, Math.min(W, px));
        if (fillW > 0) {
          const fg = ctx.createLinearGradient(0, barY, 0, H);
          fg.addColorStop(0, '#FDE047');
          fg.addColorStop(1, '#EAB308');
          ctx.fillStyle = fg;
          ctx.fillRect(0, barY + 2, fillW, barH - 2);
        }

        // Milestone Tick Numbers on bottom bar
        for (let i = firstIdx; i < Math.min(ARENAS.length, lastIdx + 1); i++) {
          for (const rw of ARENAS[i].rewards) {
            const tx = trophyToX(rw.trophies) - scrollX;
            if (tx < -30 || tx > W + 30) continue;
            ctx.strokeStyle = '#09090B';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(tx, barY); ctx.lineTo(tx, barY + 8); ctx.stroke();
            drawOutlinedText(String(rw.trophies), tx, barY + 20, 10.5, '#FFFFFF', '#09090B', 3);
          }
        }

        // Player Trophy Pill on Bottom Bar
        const markerX = Math.max(36, Math.min(W - 36, px));
        ctx.fillStyle = '#09090B';
        ctx.beginPath(); ctx.roundRect(markerX - 28, barY - 22, 56, 20, 8); ctx.fill();
        ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 2; ctx.stroke();
        drawOutlinedText('🏆 ' + trophies, markerX, barY - 12, 10, '#FACC15', '#09090B', 2);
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
