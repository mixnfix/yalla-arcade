/* =====================================================================
 * GAME 2: حصار القلعة (Castle Siege) — 30 Levels · 3 Kingdoms · 3 Ammo Types
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const KINGDOMS = [
    { name: 'مملكة الغروب', sky: ['#1e293b', '#7c2d12', '#ea580c', '#fbbf24'], mtn: 'rgba(67,20,7,0.45)', grass: ['#16a34a', '#15803d', '#4ade80'], mat: 'wood' },
    { name: 'قلعة الجليد',  sky: ['#082f49', '#0c4a6e', '#0284c7', '#bae6fd'], mtn: 'rgba(12,74,110,0.45)', grass: ['#e0f2fe', '#bae6fd', '#ffffff'], mat: 'ice' },
    { name: 'بركان التنين', sky: ['#1c0707', '#450a0a', '#b91c1c', '#f97316'], mtn: 'rgba(28,7,7,0.6)',     grass: ['#57534e', '#44403c', '#f97316'], mat: 'stone' }
  ];

  const AMMO = [
    { id: 'fire',  label: '🔥 نار',   desc: 'قذيفة متوازنة', light: '#fef08a', mid: '#f97316', dark: '#7c2d12', r: 10, dmg: 2 },
    { id: 'split', label: '💥 ثلاثية', desc: 'المس في الهواء للانقسام لـ 3!', light: '#bae6fd', mid: '#0ea5e9', dark: '#0c4a6e', r: 9.5, dmg: 1 },
    { id: 'iron',  label: '⚡ حديدية', desc: 'تحطم الحجر بقوة مضاعفة', light: '#e2e8f0', mid: '#64748b', dark: '#0f172a', r: 12, dmg: 3 }
  ];

  registerGame('castle-siege', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 400, 0.56, 445);
    const fx = createFX();
    const GROUND_Y = H - 44;
    const ANCHOR = { x: 62, y: GROUND_Y - 60 };
    const GRAV = 560;
    const kingdom = KINGDOMS[Math.min(2, Math.floor((level - 1) / 10))];

    // Ammo selector strip below canvas
    let ammoIdx = 0;
    const ammoBar = document.createElement('div');
    ammoBar.className = 'grid grid-cols-3 gap-2 w-full select-none';
    ammoBar.style.maxWidth = W + 'px';
    wrap.appendChild(ammoBar);

    function renderAmmoBar() {
      ammoBar.innerHTML = AMMO.map((a, idx) => `
        <button type="button" data-ammo="${idx}" class="btn-tactile py-2 px-2 rounded-xl text-xs font-extrabold border ${
          idx === ammoIdx ? 'bg-sky-500 text-white border-sky-400' : 'bg-[#141923] text-slate-200 border-white/10'
        }">${a.label}</button>`).join('');
      ammoBar.querySelectorAll('button').forEach(b => {
        b.addEventListener('click', () => { ammoIdx = Number(b.dataset.ammo); SFX.tap(); renderAmmoBar(); });
      });
    }

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let shotsLeft = 5, score = 0, settledT = 0;
    let dragging = false, pullX = ANCHOR.x, pullY = ANCHOR.y;
    let balls = [], trail = [], blocks = [], guards = [];
    const weather = Array.from({ length: 16 }, () => ({ x: Math.random() * W, y: Math.random() * GROUND_Y, s: 1.5 + Math.random() * 2.5, v: 18 + Math.random() * 24 }));

    function addArch(cx, baseY, mat = 'wood', roofMat = 'wood') {
      const hp = mat === 'stone' ? 3 : (mat === 'ice' ? 1 : 2);
      blocks.push({ x: cx - 22, y: baseY - 38, w: 10, h: 38, vx: 0, vy: 0, hp, maxHp: hp, type: mat });
      blocks.push({ x: cx + 12, y: baseY - 38, w: 10, h: 38, vx: 0, vy: 0, hp, maxHp: hp, type: mat });
      blocks.push({ x: cx - 25, y: baseY - 48, w: 50, h: 10, vx: 0, vy: 0, hp: roofMat === 'stone' ? 3 : (roofMat === 'ice' ? 1 : 2), maxHp: 2, type: roofMat });
    }
    function addTNT(cx, baseY) {
      blocks.push({ x: cx - 11, y: baseY - 24, w: 22, h: 24, vx: 0, vy: 0, hp: 1, maxHp: 1, type: 'tnt' });
    }
    function addGuard(cx, baseY) {
      guards.push({ x: cx, y: baseY - 12, r: 12, vx: 0, vy: 0, alive: true });
    }

    function buildLevel() {
      fx.clear();
      blocks = []; guards = []; balls = []; trail = [];
      score = 0; settledT = 0; dragging = false;
      shotsLeft = Math.max(4, 7 - Math.floor(level / 8));

      // 30 distinct fortress combinations based on kingdom & sub-stage 1..10
      const stage = ((level - 1) % 10) + 1;
      const m1 = kingdom.mat;
      const m2 = level > 20 ? 'stone' : (level > 10 ? 'ice' : 'wood');
      const f1 = W * 0.60, f2 = W * 0.80, fmid = W * 0.70;

      if (stage === 1) {
        addArch(fmid, GROUND_Y, m1, m1); addGuard(fmid, GROUND_Y); addGuard(fmid, GROUND_Y - 48);
      } else if (stage === 2) {
        addArch(f1, GROUND_Y, m1, m2); addArch(f2, GROUND_Y, m1, m2);
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y);
      } else if (stage === 3) {
        addArch(f1, GROUND_Y, m1, 'wood'); addArch(f2, GROUND_Y, 'stone', m1); addTNT(fmid, GROUND_Y);
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(f2, GROUND_Y - 48);
      } else if (stage === 4) {
        addArch(f1, GROUND_Y, 'ice', 'ice'); addArch(f1, GROUND_Y - 48, m1, 'ice'); addArch(f2, GROUND_Y, m2, m1);
        addGuard(f1, GROUND_Y); addGuard(f1, GROUND_Y - 48); addGuard(f2, GROUND_Y);
      } else if (stage === 5) {
        addArch(f1, GROUND_Y, 'stone', m1); addArch(f2, GROUND_Y, 'stone', m1); addArch(fmid, GROUND_Y - 48, m1, 'stone');
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(fmid, GROUND_Y - 48);
      } else if (stage === 6) {
        addArch(f1, GROUND_Y, m1, 'stone'); addArch(f2, GROUND_Y, m1, 'stone');
        blocks.push({ x: f1 + 12, y: GROUND_Y - 58, w: f2 - f1 - 24, h: 10, vx: 0, vy: 0, hp: 2, maxHp: 2, type: 'wood' });
        addTNT(fmid, GROUND_Y - 58);
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(fmid, GROUND_Y);
      } else if (stage === 7) {
        addArch(f1, GROUND_Y, 'stone', 'stone'); addArch(f2, GROUND_Y, 'stone', 'stone');
        addArch(f1, GROUND_Y - 48, m1, 'ice'); addArch(f2, GROUND_Y - 48, m1, 'ice');
        addTNT(fmid, GROUND_Y);
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(f1, GROUND_Y - 48); addGuard(f2, GROUND_Y - 48);
      } else if (stage === 8) {
        addArch(f1, GROUND_Y, 'ice', m1); addArch(f2, GROUND_Y, 'ice', m1);
        addTNT(f1, GROUND_Y - 48); addTNT(f2, GROUND_Y - 48);
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(fmid, GROUND_Y);
      } else if (stage === 9) {
        addArch(f1, GROUND_Y, 'stone', 'stone'); addArch(f2, GROUND_Y, 'stone', 'stone');
        addArch(fmid, GROUND_Y - 48, m2, m1); addArch(fmid, GROUND_Y - 96, 'ice', 'wood');
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(fmid, GROUND_Y - 48); addGuard(fmid, GROUND_Y - 96);
      } else {
        addArch(f1, GROUND_Y, 'stone', 'stone'); addArch(f2, GROUND_Y, 'stone', 'stone');
        addArch(f1, GROUND_Y - 48, m1, 'stone'); addArch(f2, GROUND_Y - 48, m1, 'stone');
        addArch(fmid, GROUND_Y - 96, m2, 'wood'); addTNT(fmid, GROUND_Y);
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(f1, GROUND_Y - 48); addGuard(f2, GROUND_Y - 48); addGuard(fmid, GROUND_Y - 96);
      }

      renderAmmoBar();
      api.onScore(0);
      api.onGoal(`${kingdom.name} — اهدم القلعة (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function explodeTNT(ex, ey) {
      SFX.explode(); haptic(35);
      fx.shake(13); fx.flash(0.32); fx.freeze(0.045);
      fx.ring(ex, ey, '#f97316', 105);
      fx.burst(ex, ey, '#f97316', 26, 230, 180);
      fx.splinters(ex, ey, '#9c5d26', 12);
      fx.popup(ex, ey - 20, 'انفجار! 💥', '#fde047', 18);

      blocks.forEach(b => {
        const d = Phys.dist(ex, ey, b.x + b.w / 2, b.y + b.h / 2);
        if (d < 105) {
          b.hp -= 3;
          const a = Math.atan2(b.y + b.h / 2 - ey, b.x + b.w / 2 - ex);
          b.vx += Math.cos(a) * 230; b.vy += Math.sin(a) * 230 - 90;
        }
      });
      guards.forEach(g => {
        if (g.alive && Phys.dist(ex, ey, g.x, g.y) < 110) {
          g.alive = false; score += 180;
          fx.burst(g.x, g.y, '#10b981', 16, 150); fx.popup(g.x, g.y - 12, '+180', '#34d399', 15);
        }
      });
    }

    function checkResult() {
      const alive = guards.filter(g => g.alive).length;
      if (alive === 0) {
        running = false;
        const bonus = shotsLeft * 150; score += bonus; api.onScore(score);
        const stars = shotsLeft >= 2 ? 3 : (shotsLeft === 1 ? 2 : 1);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `سقطت القلعة!`,
          subtitle: `${kingdom.name} · مكافأة الطلقات +${bonus}`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      } else if (shotsLeft <= 0 && balls.length === 0) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({ title: 'نفدت القذائف!', subtitle: `تبقّى ${alive} حارس — جرب القذيفة الثلاثية أو الحديدية`, scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      weather.forEach(p => {
        if (level > 20) { p.y -= p.v * dt; if (p.y < 0) { p.y = GROUND_Y; p.x = Math.random() * W; } }
        else if (level > 10) { p.y += p.v * dt; p.x -= 8 * dt; if (p.y > GROUND_Y) { p.y = 0; p.x = Math.random() * W; } }
      });

      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        if (b.hp <= 0) {
          const cx = b.x + b.w / 2, cy = b.y + b.h / 2, wasTnt = b.type === 'tnt';
          blocks.splice(i, 1); score += 45;
          if (wasTnt) explodeTNT(cx, cy);
          else if (b.type === 'ice') { SFX.glass(); fx.burst(cx, cy, '#bae6fd', 12, 150); }
          else if (b.type === 'stone') { SFX.stone(); fx.splinters(cx, cy, '#94a3b8', 8); }
          else { SFX.wood(); fx.splinters(cx, cy, '#b45309', 9); }
          continue;
        }
        b.vy += GRAV * dt * 0.85; b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.91;
        if (b.y + b.h > GROUND_Y) { if (Math.abs(b.vy) > 190) b.hp--; b.y = GROUND_Y - b.h; b.vy = 0; }
        for (let j = 0; j < blocks.length; j++) {
          if (i === j) continue;
          const o = blocks[j];
          if (b.x + b.w - 2 > o.x && b.x + 2 < o.x + o.w && b.y + b.h >= o.y && b.y + b.h <= o.y + 16 && b.vy >= 0) {
            if (b.vy > 180) { b.hp--; o.hp--; }
            b.y = o.y - b.h; b.vy = 0;
          }
        }
      }

      guards.forEach(g => {
        if (!g.alive) return;
        g.vy += GRAV * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.vx *= 0.95;
        if (g.x < -18 || g.x > W + 18) {
          g.alive = false; score += 150; SFX.combo(2);
          return;
        }
        if (g.y + g.r > GROUND_Y) {
          if (Math.abs(g.vy) > 165) { g.alive = false; score += 150; SFX.combo(2); fx.burst(g.x, g.y, '#10b981', 14); }
          g.y = GROUND_Y - g.r; g.vy *= -0.25;
        }
        blocks.forEach(b => {
          if (g.x + g.r > b.x && g.x - g.r < b.x + b.w && g.y + g.r > b.y && g.y < b.y + 10 && g.vy >= 0) { g.y = b.y - g.r; g.vy = 0; }
          if (b.vy > 120 && g.x + g.r > b.x && g.x - g.r < b.x + b.w && Math.abs((b.y + b.h) - (g.y - g.r)) < 12) {
            g.alive = false; score += 150; SFX.combo(2); fx.burst(g.x, g.y, '#10b981', 14);
          }
        });
      });

      const steps = 4, sdt = dt / steps;
      for (let bi = balls.length - 1; bi >= 0; bi--) {
        const b = balls[bi];
        for (let s = 0; s < steps; s++) {
          b.vy += GRAV * sdt; b.x += b.vx * sdt; b.y += b.vy * sdt; b.life -= sdt;
          if (b.y + b.r > GROUND_Y) {
            b.y = GROUND_Y - b.r; b.vy *= -0.4; b.vx *= 0.76;
            if (Math.abs(b.vy) > 45) SFX.stone();
          }
          for (const bl of blocks) {
            if (Phys.resolveCircleRect(b, bl, b.ammo.id === 'iron' ? 0.25 : 0.42)) {
              bl.hp -= b.ammo.dmg;
              bl.vx += b.vx * 0.36; bl.vy += b.vy * 0.2 - 35;
              score += 25;
              SFX[bl.type === 'ice' ? 'glass' : (bl.type === 'stone' ? 'stone' : 'wood')]();
              fx.shake(5); fx.burst(b.x, b.y, b.ammo.light, 7, 110);
            }
          }
          for (const g of guards) {
            if (g.alive && Phys.dist(b.x, b.y, g.x, g.y) < b.r + g.r + 3) {
              g.alive = false; score += 180; SFX.combo(3); haptic(16);
              fx.burst(g.x, g.y, '#10b981', 18, 160); fx.ring(g.x, g.y, '#34d399', 46);
              fx.popup(g.x, g.y - 14, '+180', '#34d399', 16);
            }
          }
        }
        trail.push({ x: b.x, y: b.y, col: b.ammo.mid, life: 0.38 });
        if (trail.length > 34) trail.shift();
        const spd = Math.hypot(b.vx, b.vy);
        if (b.x > W + 40 || b.x < -40 || b.life <= 0 || (spd < 28 && b.y > GROUND_Y - b.r - 4)) {
          balls.splice(bi, 1);
          if (balls.length === 0) settledT = 0.65;
        }
      }

      trail.forEach(t => { t.life -= dt; }); trail = trail.filter(t => t.life > 0);
      api.onScore(score);

      if (balls.length === 0 && settledT > 0) {
        settledT -= dt;
        if (settledT <= 0) checkResult();
      } else if (guards.every(g => !g.alive)) checkResult();
    }

    function draw() {
      fx.beginShake(ctx);
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, kingdom.sky[0]); sky.addColorStop(0.45, kingdom.sky[1]);
      sky.addColorStop(0.82, kingdom.sky[2]); sky.addColorStop(1, kingdom.sky[3]);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, GROUND_Y);

      // Celestial centerpiece (sunset sun / icy moon / volcano glow plume)
      if (level <= 10) {
        Draw.ambientGlow(ctx, W * 0.28, GROUND_Y - 110, 95, '#fbbf24', 0.36);
        Draw.glossySphere(ctx, W * 0.28, GROUND_Y - 110, 26, '#fef9c3', '#fbbf24', '#ea580c', false);
      } else if (level <= 20) {
        Draw.ambientGlow(ctx, W * 0.26, 78, 72, '#bae6fd', 0.34);
        Draw.glossySphere(ctx, W * 0.26, 78, 22, '#f8fafc', '#bae6fd', '#38bdf8', false);
      } else {
        Draw.ambientGlow(ctx, W * 0.72, GROUND_Y - 72, 120, '#f97316', 0.36);
        Draw.ambientGlow(ctx, W * 0.72, GROUND_Y - 96, 70, '#ef4444', 0.28);
      }

      // Far castle silhouette layer behind mountains
      ctx.fillStyle = 'rgba(15,23,42,0.22)';
      ctx.beginPath();
      ctx.moveTo(W * 0.08, GROUND_Y);
      ctx.lineTo(W * 0.08, GROUND_Y - 95); ctx.lineTo(W * 0.11, GROUND_Y - 118); ctx.lineTo(W * 0.14, GROUND_Y - 95);
      ctx.lineTo(W * 0.19, GROUND_Y - 95); ctx.lineTo(W * 0.19, GROUND_Y - 112); ctx.lineTo(W * 0.23, GROUND_Y - 112);
      ctx.lineTo(W * 0.23, GROUND_Y - 82); ctx.lineTo(W * 0.31, GROUND_Y - 82); ctx.lineTo(W * 0.31, GROUND_Y);
      ctx.closePath(); ctx.fill();

      // Ambient snow / embers for Kingdoms 2 & 3
      if (level > 10) {
        weather.forEach(p => {
          ctx.fillStyle = level > 20 ? 'rgba(251,146,60,0.55)' : 'rgba(255,255,255,0.65)';
          ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.fill();
        });
      }

      // Mountains
      ctx.fillStyle = kingdom.mtn;
      ctx.beginPath(); ctx.moveTo(0, GROUND_Y); ctx.lineTo(W * 0.2, GROUND_Y - 76); ctx.lineTo(W * 0.45, GROUND_Y - 26);
      ctx.lineTo(W * 0.72, GROUND_Y - 90); ctx.lineTo(W, GROUND_Y - 32); ctx.lineTo(W, GROUND_Y); ctx.closePath(); ctx.fill();

      // Ground
      const gr = ctx.createLinearGradient(0, GROUND_Y, 0, H);
      gr.addColorStop(0, kingdom.grass[0]); gr.addColorStop(0.25, kingdom.grass[1]); gr.addColorStop(0.35, '#473020'); gr.addColorStop(1, '#291a10');
      ctx.fillStyle = gr; ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = kingdom.grass[2]; ctx.fillRect(0, GROUND_Y, W, 3);
      // Ground edge details: grass tufts / snowdrifts / lava cracks
      if (level <= 10) {
        ctx.fillStyle = '#4ade80';
        for (let gx = 16; gx < W; gx += 38) {
          ctx.beginPath(); ctx.moveTo(gx, GROUND_Y); ctx.lineTo(gx + 3, GROUND_Y - 6); ctx.lineTo(gx + 6, GROUND_Y); ctx.fill();
        }
      } else if (level <= 20) {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        for (let gx = 18; gx < W; gx += 46) {
          ctx.beginPath(); ctx.ellipse(gx, GROUND_Y + 1, 14, 3.5, 0, Math.PI, 0); ctx.fill();
        }
      } else {
        ctx.strokeStyle = 'rgba(249,115,22,0.65)'; ctx.lineWidth = 1.6;
        for (let gx = 28; gx < W; gx += 64) {
          ctx.beginPath(); ctx.moveTo(gx, GROUND_Y + 8); ctx.lineTo(gx + 10, GROUND_Y + 16); ctx.lineTo(gx + 22, GROUND_Y + 12); ctx.stroke();
        }
      }

      // Catapult
      ctx.strokeStyle = '#451a03'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ANCHOR.x, GROUND_Y); ctx.lineTo(ANCHOR.x, ANCHOR.y + 12);
      ctx.lineTo(ANCHOR.x - 11, ANCHOR.y - 6); ctx.moveTo(ANCHOR.x, ANCHOR.y + 12); ctx.lineTo(ANCHOR.x + 11, ANCHOR.y - 6); ctx.stroke();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4.5; ctx.stroke();
      Draw.glossySphere(ctx, ANCHOR.x, GROUND_Y - 5, 9, '#b45309', '#78350f', '#291003', false);

      const curAmmo = AMMO[ammoIdx];
      if (dragging && balls.length === 0) {
        ctx.strokeStyle = '#291003'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(ANCHOR.x - 9, ANCHOR.y - 4); ctx.lineTo(pullX, pullY); ctx.lineTo(ANCHOR.x + 9, ANCHOR.y - 4); ctx.stroke();
        const vx0 = (ANCHOR.x - pullX) * 7.0, vy0 = (ANCHOR.y - pullY) * 7.0;
        for (let k = 1; k <= 14; k++) {
          const t = k * 0.06, px = pullX + vx0 * t, py = pullY + vy0 * t + 0.5 * GRAV * t * t;
          if (py > GROUND_Y) break;
          ctx.fillStyle = `rgba(255,255,255,${0.85 - k * 0.05})`;
          ctx.beginPath(); ctx.arc(px, py, Math.max(1.8, 3.8 - k * 0.16), 0, Math.PI * 2); ctx.fill();
        }
        if (curAmmo.id !== 'iron') Draw.ambientGlow(ctx, pullX, pullY, curAmmo.r * 2.1, curAmmo.mid, 0.36);
        Draw.glossySphere(ctx, pullX, pullY, curAmmo.r, curAmmo.light, curAmmo.mid, curAmmo.dark, false);
      } else if (balls.length === 0 && shotsLeft > 0) {
        if (curAmmo.id !== 'iron') Draw.ambientGlow(ctx, ANCHOR.x, ANCHOR.y, curAmmo.r * 2.1, curAmmo.mid, 0.32);
        Draw.glossySphere(ctx, ANCHOR.x, ANCHOR.y, curAmmo.r, curAmmo.light, curAmmo.mid, curAmmo.dark, false);
      }

      blocks.forEach(b => {
        const dmg = b.hp < b.maxHp;
        if (b.type === 'ice') Draw.iceBlock(ctx, b.x, b.y, b.w, b.h);
        else if (b.type === 'stone') Draw.stoneBlock(ctx, b.x, b.y, b.w, b.h, dmg);
        else if (b.type === 'tnt') {
          Draw.ambientGlow(ctx, b.x + b.w / 2, b.y - 3, 14, '#f97316', 0.38);
          ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 4); ctx.fill();
          ctx.fillStyle = '#334155'; ctx.fillRect(b.x, b.y + 3, b.w, 3); ctx.fillRect(b.x, b.y + b.h - 6, b.w, 3);
          ctx.fillStyle = '#fef08a'; ctx.font = '900 8px system-ui'; ctx.textAlign = 'center'; ctx.fillText('TNT', b.x + b.w / 2, b.y + b.h / 2 + 3);
          ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(b.x + b.w / 2, b.y - 2, 2.2 + Math.sin(elapsed * 22) * 0.8, 0, Math.PI * 2); ctx.fill();
        } else Draw.woodPlank(ctx, b.x, b.y, b.w, b.h, dmg);
      });

      const leadBall = balls[0];
      guards.forEach(g => {
        if (!g.alive) return;
        const scared = leadBall && Phys.dist(leadBall.x, leadBall.y, g.x, g.y) < 110;
        Draw.glossySphere(ctx, g.x, g.y, g.r, '#4ade80', '#16a34a', '#064e3b', false);
        // Helmet plume
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.ellipse(g.x, g.y - g.r - 4, 3.5, 6, 0.25, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#94a3b8'; ctx.beginPath(); ctx.arc(g.x, g.y - 2, g.r + 1, Math.PI, 0); ctx.fill();
        const lx = leadBall ? Phys.clamp((leadBall.x - g.x) / 60, -1.5, 1.5) : 0;
        const blinking = !scared && ((elapsed + g.x * 0.02) % 3.6) > 3.46;
        if (blinking) {
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(g.x - 6, g.y + 1); ctx.lineTo(g.x - 2, g.y + 1); ctx.moveTo(g.x + 2, g.y + 1); ctx.lineTo(g.x + 6, g.y + 1); ctx.stroke();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(g.x - 4, g.y + 1, scared ? 3.5 : 2.8, 0, Math.PI * 2); ctx.arc(g.x + 4, g.y + 1, scared ? 3.5 : 2.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.arc(g.x - 4 + lx, g.y + 1, 1.4, 0, Math.PI * 2); ctx.arc(g.x + 4 + lx, g.y + 1, 1.4, 0, Math.PI * 2); ctx.fill();
        }
      });

      trail.forEach(t => {
        const a = Math.max(0, t.life / 0.38);
        ctx.fillStyle = t.col; ctx.globalAlpha = a * 0.5;
        ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(0.4, 7 * a), 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;

      balls.forEach(b => {
        if (b.ammo.id !== 'iron') Draw.ambientGlow(ctx, b.x, b.y, b.r * 2.1, b.ammo.mid, 0.42);
        Draw.glossySphere(ctx, b.x, b.y, b.r, b.ammo.light, b.ammo.mid, b.ammo.dark, false);
      });

      Draw.hudPill(ctx, 8, 8, 76, 20);
      Draw.hudPill(ctx, W - 78, 8, 70, 20);
      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'left';
      ctx.fillText(`القذائف: ${shotsLeft}`, 14, 22);
      ctx.textAlign = 'right';
      ctx.fillText(`الحراس: ${guards.filter(g => g.alive).length}`, W - 14, 22);

      fx.draw(ctx, W, H);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function toC(e) { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }
    const onD = e => {
      if (e.target.closest('button') || !running || paused) return;
      // Mid-air split for Triple Split Ammo!
      if (balls.length === 1 && balls[0].ammo.id === 'split' && !balls[0].hasSplit) {
        const b = balls[0];
        b.hasSplit = true;
        SFX.combo(3); haptic(14);
        fx.ring(b.x, b.y, '#38bdf8', 42);
        balls.push({ ...b, vy: b.vy - 95, r: 7.5, hasSplit: true });
        balls.push({ ...b, vy: b.vy + 95, r: 7.5, hasSplit: true });
        return;
      }
      if (balls.length > 0 || shotsLeft <= 0) return;
      const p = toC(e);
      if (Phys.dist(p.x, p.y, ANCHOR.x, ANCHOR.y) < 82) { dragging = true; pullX = p.x; pullY = p.y; }
    };
    const onM = e => {
      if (!dragging) return;
      const p = toC(e), dx = p.x - ANCHOR.x, dy = p.y - ANCHOR.y, d = Math.hypot(dx, dy), maxP = 70;
      if (d > maxP) { pullX = ANCHOR.x + (dx / d) * maxP; pullY = ANCHOR.y + (dy / d) * maxP; }
      else { pullX = p.x; pullY = p.y; }
    };
    const onU = () => {
      if (!dragging) return; dragging = false;
      const dx = ANCHOR.x - pullX, dy = ANCHOR.y - pullY;
      if (Math.hypot(dx, dy) < 12) return;
      shotsLeft--;
      const ammo = AMMO[ammoIdx];
      balls = [{ x: pullX, y: pullY, vx: dx * 7.0, vy: dy * 7.0, r: ammo.r, ammo, hasSplit: false, life: 5.5 }];
      trail = [];
      SFX.launch(); haptic(14);
    };

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU); window.addEventListener('pointercancel', onU);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); window.removeEventListener('pointercancel', onU); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
