/* =====================================================================
 * GAME 4: جولف الواحة (Oasis Mini-Golf) — 30 Courses · 3 Worlds · Boost Pads & Stars
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    { name: 'واحة النخيل',   frame: '#c2955d', turf: ['#15803d', '#16a34a'], fric: 0.986 },
    { name: 'وادي الجليد',   frame: '#334155', turf: ['#0369a1', '#0284c7'], fric: 0.992 },
    { name: 'حدائق السلاطين', frame: '#78350f', turf: ['#065f46', '#047857'], fric: 0.987 }
  ];

  registerGame('oasis-golf', function (container, api, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 380, 0.64, 510);
    const fx = createFX();
    const world = WORLDS[Math.min(2, Math.floor((level - 1) / 10))];

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let strokes = 0, par = 3, score = 0, bonusStars = 0;
    let dragging = false, aimX = 0, aimY = 0;
    let ball = { x: W / 2, y: H - 56, vx: 0, vy: 0, r: 9.5 };
    let trail = [];
    let hole = { x: W / 2, y: 58, r: 14 };
    let walls = [], bumpers = [], sands = [], portals = [], moving = [], boosts = [], coins = [];

    function buildCourse(lvl) {
      const rx = f => Math.round(W * f), ry = f => Math.round(H * f);
      walls = []; bumpers = []; sands = []; portals = []; moving = []; boosts = []; coins = [];
      ball = { x: rx(0.5), y: ry(0.86), vx: 0, vy: 0, r: 9.5 };
      hole = { x: rx(0.5), y: ry(0.14), r: 14 };

      const stage = ((lvl - 1) % 10) + 1;
      const worldIdx = Math.floor((lvl - 1) / 10);
      par = 2 + Math.ceil(stage / 3) + (worldIdx >= 2 ? 1 : 0);

      // Collectible golden coin stars along the course
      coins.push({ x: rx(stage % 2 === 0 ? 0.72 : 0.28), y: ry(0.50), r: 9, taken: false });
      coins.push({ x: rx(stage % 2 === 0 ? 0.30 : 0.70), y: ry(0.28), r: 9, taken: false });

      if (stage === 1) {
        bumpers.push({ x: rx(0.32), y: ry(0.5), r: 16, static: true });
        bumpers.push({ x: rx(0.68), y: ry(0.5), r: 16, static: true });
        if (worldIdx >= 1) boosts.push({ x: rx(0.43), y: ry(0.64), w: rx(0.14), h: 42, dirY: -1 });
      } else if (stage === 2) {
        ball.x = rx(0.24); hole.x = rx(0.76);
        walls.push({ x: rx(0.10), y: ry(0.46), w: rx(0.58), h: 16 });
        boosts.push({ x: rx(0.74), y: ry(0.52), w: 36, h: 52, dirY: -1 });
      } else if (stage === 3) {
        sands.push({ x: rx(0.18), y: ry(0.38), w: rx(0.64), h: ry(0.18) });
        walls.push({ x: rx(0.36), y: ry(0.62), w: rx(0.28), h: 15 });
      } else if (stage === 4) {
        walls.push({ x: rx(0.06), y: ry(0.46), w: rx(0.28), h: 16 });
        walls.push({ x: rx(0.66), y: ry(0.46), w: rx(0.28), h: 16 });
        moving.push({ x: rx(0.5) - 34, y: ry(0.46), w: 68, h: 14, baseX: rx(0.5) - 34, amp: rx(0.16), speed: 1.7 + worldIdx * 0.4 });
      } else if (stage === 5) {
        [[0.5, 0.52], [0.28, 0.34], [0.72, 0.34], [0.3, 0.68], [0.7, 0.68]].forEach(([fxp, fyp]) => {
          bumpers.push({ x: rx(fxp), y: ry(fyp), r: 17, static: true });
        });
      } else if (stage === 6) {
        walls.push({ x: rx(0.05), y: ry(0.48), w: rx(0.9), h: 18 });
        portals = [
          { x: rx(0.25), y: ry(0.64), r: 16, col: '#38bdf8', cd: 0 },
          { x: rx(0.75), y: ry(0.28), r: 16, col: '#fbbf24', cd: 0 }
        ];
        hole.x = rx(0.26);
      } else if (stage === 7) {
        walls.push({ x: rx(0.06), y: ry(0.30), w: rx(0.64), h: 16 });
        walls.push({ x: rx(0.30), y: ry(0.60), w: rx(0.64), h: 16 });
        sands.push({ x: rx(0.12), y: ry(0.42), w: rx(0.26), h: ry(0.14) });
        boosts.push({ x: rx(0.74), y: ry(0.38), w: 36, h: 48, dirY: -1 });
      } else if (stage === 8) {
        ball.x = rx(0.22); hole.x = rx(0.5); hole.y = ry(0.45);
        walls.push({ x: rx(0.32), y: ry(0.28), w: rx(0.46), h: 15 });
        walls.push({ x: rx(0.32), y: ry(0.28), w: 15, h: ry(0.34) });
        walls.push({ x: rx(0.32), y: ry(0.62), w: rx(0.46), h: 15 });
      } else if (stage === 9) {
        moving.push({ x: rx(0.5) - 38, y: ry(0.34), w: 76, h: 14, baseX: rx(0.5) - 38, amp: rx(0.24), speed: 1.9 + worldIdx * 0.35 });
        moving.push({ x: rx(0.5) - 38, y: ry(0.62), w: 76, h: 14, baseX: rx(0.5) - 38, amp: -rx(0.24), speed: 1.6 + worldIdx * 0.35 });
        bumpers.push({ x: rx(0.5), y: ry(0.48), r: 18, static: true });
      } else {
        walls.push({ x: rx(0.06), y: ry(0.52), w: rx(0.54), h: 16 });
        walls.push({ x: rx(0.40), y: ry(0.28), w: rx(0.54), h: 16 });
        sands.push({ x: rx(0.62), y: ry(0.58), w: rx(0.28), h: ry(0.16) });
        portals = [
          { x: rx(0.8), y: ry(0.42), r: 15, col: '#38bdf8', cd: 0 },
          { x: rx(0.2), y: ry(0.16), r: 15, col: '#fbbf24', cd: 0 }
        ];
        bumpers.push({ x: rx(0.5), y: ry(0.16), r: 14, static: true });
        hole.x = rx(0.8);
      }

      // World 2 & 3 add extra bumper/boost safely away from walls & each other!
      if (worldIdx >= 1 && stage !== 6 && stage !== 3 && stage !== 8) {
        bumpers.push({ x: rx(stage % 2 === 0 ? 0.34 : 0.66), y: ry(0.74), r: 13, static: true });
      }
      if (worldIdx >= 2 && boosts.length === 0 && stage !== 3 && stage !== 8) {
        boosts.push({ x: rx(stage % 2 === 0 ? 0.68 : 0.22), y: ry(0.68), w: 38, h: 42, dirY: -1 });
      }
    }

    let rollTime = 0;
    function buildLevel() {
      fx.clear(); strokes = 0; score = 0; bonusStars = 0; trail = []; dragging = false; rollTime = 0;
      buildCourse(level);
      api.onScore(0);
      api.onGoal(`${world.name} — البار ${par} (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function isStopped() { return Math.hypot(ball.vx, ball.vy) < 6; }

    function update(dt) {
      elapsed += dt; fx.update(dt);
      moving.forEach(m => { m.x = m.baseX + Math.sin(elapsed * m.speed) * m.amp; });
      portals.forEach(p => { if (p.cd > 0) p.cd -= dt; });
      if (!isStopped()) rollTime += dt; else rollTime = 0;

      const steps = 5, sdt = dt / steps, pad = 16;
      for (let s = 0; s < steps; s++) {
        ball.x += ball.vx * sdt; ball.y += ball.vy * sdt;
        if (ball.x - ball.r < pad) { ball.x = pad + ball.r; ball.vx = Math.abs(ball.vx) * 0.85; SFX.wood(); }
        if (ball.x + ball.r > W - pad) { ball.x = W - pad - ball.r; ball.vx = -Math.abs(ball.vx) * 0.85; SFX.wood(); }
        if (ball.y - ball.r < pad) { ball.y = pad + ball.r; ball.vy = Math.abs(ball.vy) * 0.85; SFX.wood(); }
        if (ball.y + ball.r > H - pad) { ball.y = H - pad - ball.r; ball.vy = -Math.abs(ball.vy) * 0.85; SFX.wood(); }

        walls.forEach(w => { if (Phys.resolveCircleRect(ball, w, 0.86)) SFX.wood(); });
        moving.forEach(m => { if (Phys.resolveCircleRect(ball, m, 0.92)) SFX.wood(); });
        bumpers.forEach(bp => {
          if (Phys.resolveCircleCircle(ball, bp, 1.18)) { SFX.rim(); haptic(10); fx.burst(bp.x, bp.y, '#fbbf24', 8, 120); fx.ring(bp.x, bp.y, '#fbbf24', 36); }
        });

        // Speed boost pads (only boost while rolling actively, capped to prevent infinite loops)
        if (rollTime < 5.5) {
          boosts.forEach(bp => {
            if (ball.x > bp.x && ball.x < bp.x + bp.w && ball.y > bp.y && ball.y < bp.y + bp.h) {
              ball.vy += bp.dirY * 420 * sdt;
            }
          });
        }

        let fric = rollTime > 5.5 ? 0.88 : world.fric;
        sands.forEach(sn => { if (ball.x > sn.x && sn.x + sn.w > ball.x && ball.y > sn.y && ball.y < sn.y + sn.h) fric = 0.915; });
        const d = Math.pow(fric, sdt * 60);
        ball.vx *= d; ball.vy *= d;
        if (Math.hypot(ball.vx, ball.vy) < 7) { ball.vx = 0; ball.vy = 0; }
      }

      // Collectible golden stars
      coins.forEach(c => {
        if (!c.taken && Phys.dist(ball.x, ball.y, c.x, c.y) < ball.r + c.r + 3) {
          c.taken = true; bonusStars++; score += 100; api.onScore(score);
          SFX.combo(2); haptic(10); fx.burst(c.x, c.y, '#fde047', 12, 140); fx.popup(c.x, c.y - 10, '+100 ★', '#fde047');
        }
      });

      if (Math.hypot(ball.vx, ball.vy) > 40) { trail.push({ x: ball.x, y: ball.y, life: 0.36 }); if (trail.length > 22) trail.shift(); }
      trail.forEach(t => { t.life -= dt; }); trail = trail.filter(t => t.life > 0);

      if (portals.length === 2 && portals[0].cd <= 0 && portals[1].cd <= 0) {
        if (Phys.dist(ball.x, ball.y, portals[0].x, portals[0].y) < portals[0].r) {
          ball.x = portals[1].x; ball.y = portals[1].y; portals[0].cd = portals[1].cd = 0.65; SFX.shield(); fx.ring(ball.x, ball.y, '#fbbf24', 45);
        } else if (Phys.dist(ball.x, ball.y, portals[1].x, portals[1].y) < portals[1].r) {
          ball.x = portals[0].x; ball.y = portals[0].y; portals[0].cd = portals[1].cd = 0.65; SFX.shield(); fx.ring(ball.x, ball.y, '#38bdf8', 45);
        }
      }

      if (Phys.dist(ball.x, ball.y, hole.x, hole.y) < hole.r + 1 && Math.hypot(ball.vx, ball.vy) < 440) {
        running = false;
        const stars = strokes <= par ? 3 : (strokes <= par + 2 ? 2 : 1);
        score += Math.max(120, 560 - (strokes - 1) * 70 + level * 25);
        api.onScore(score);
        SFX.cup(); haptic(20);
        fx.burst(hole.x, hole.y, '#fbbf24', 22, 180); fx.ring(hole.x, hole.y, '#4ade80', 60);
        api.onLevelComplete(level, score, stars);
        overlay.show({
          title: strokes === 1 ? 'ضربة واحدة أسطورية! ⛳' : (strokes <= par ? 'إنجاز مثالي!' : 'أحسنت!'),
          subtitle: `${world.name} · الضربات: ${strokes} (البار: ${par})`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 30 ? 'الحفرة التالية' : 'إعادة الحفرة',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      }
    }

    function draw() {
      ctx.fillStyle = world.frame; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.beginPath(); ctx.roundRect(14, 14, W - 28, H - 28, 14); ctx.clip();
      const stripeH = 26;
      for (let y = 0; y < H; y += stripeH) {
        ctx.fillStyle = (Math.floor(y / stripeH) % 2 === 0) ? world.turf[0] : world.turf[1];
        ctx.fillRect(14, y, W - 28, stripeH);
      }
      if (level > 10 && level <= 20) Draw.waterShimmer(ctx, 14, 14, W - 28, H - 28, elapsed, 0.08);

      // Boost pads with glow
      boosts.forEach(bp => {
        Draw.ambientGlow(ctx, bp.x + bp.w / 2, bp.y + bp.h / 2, Math.max(bp.w, bp.h) * 0.85, '#38bdf8', 0.25);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.beginPath(); ctx.roundRect(bp.x, bp.y, bp.w, bp.h, 8); ctx.fill();
        ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#e0f2fe'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center';
        const offset = (elapsed * 24) % 12;
        ctx.fillText('▲', bp.x + bp.w / 2, bp.y + bp.h * 0.68 - offset * 0.5);
      });

      // Sand bunkers with inner shadow & raked curves
      sands.forEach(s => {
        ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.roundRect(s.x - 2, s.y - 2, s.w + 4, s.h + 4, 18); ctx.fill();
        ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.roundRect(s.x, s.y, s.w, s.h, 16); ctx.fill();
        ctx.strokeStyle = 'rgba(180,83,9,0.22)'; ctx.lineWidth = 1.4;
        for (let ry = s.y + 10; ry < s.y + s.h - 6; ry += 10) {
          ctx.beginPath(); ctx.moveTo(s.x + 12, ry); ctx.quadraticCurveTo(s.x + s.w * 0.5, ry + 3, s.x + s.w - 12, ry); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(120,53,15,0.28)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.roundRect(s.x + 1.5, s.y + 1.5, Math.max(2, s.w - 3), Math.max(2, s.h - 3), 15); ctx.stroke();
      });

      portals.forEach(p => {
        Draw.ambientGlow(ctx, p.x, p.y, p.r * 2.1, p.col, 0.36);
        const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r + 4);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, p.col); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 4, 0, Math.PI * 2); ctx.fill();
      });

      // Collectible golden coins
      coins.forEach(c => {
        if (c.taken) return;
        const bob = Math.sin(elapsed * 4 + c.x) * 2.5;
        Draw.ambientGlow(ctx, c.x, c.y + bob, c.r * 2.0, '#fbbf24', 0.32);
        Draw.glossySphere(ctx, c.x, c.y + bob, c.r, '#fef9c3', '#fbbf24', '#b45309', false);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('★', c.x, c.y + bob + 3.5);
      });

      // Cup + waving flag with golden finial
      ctx.fillStyle = '#052e16'; ctx.beginPath(); ctx.arc(hole.x, hole.y, hole.r + 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#090d14'; ctx.beginPath(); ctx.arc(hole.x, hole.y, Math.max(1, hole.r - 1), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(hole.x, hole.y); ctx.lineTo(hole.x, hole.y - 34); ctx.stroke();
      const wave = Math.sin(elapsed * 5) * 3;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(hole.x, hole.y - 34); ctx.quadraticCurveTo(hole.x + 10, hole.y - 30 + wave, hole.x + 20, hole.y - 26); ctx.lineTo(hole.x, hole.y - 19); ctx.closePath(); ctx.fill();
      Draw.glossySphere(ctx, hole.x, hole.y - 36, 3.2, '#fef08a', '#f59e0b', '#92400e', false);

      [...walls, ...moving].forEach(w => {
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.roundRect(w.x + 3, w.y + 4, w.w, w.h, 4); ctx.fill();
        Draw.woodPlank(ctx, w.x, w.y, w.w, w.h);
      });

      bumpers.forEach(bp => Draw.glossySphere(ctx, bp.x, bp.y, bp.r, '#fef08a', '#f59e0b', '#92400e', true));

      trail.forEach(t => {
        const a = Math.max(0, t.life / 0.36);
        ctx.fillStyle = `rgba(254, 240, 138, ${a * 0.55})`;
        ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(0.4, 5.5 * a), 0, Math.PI * 2); ctx.fill();
      });

      if (dragging && isStopped()) {
        const dx = ball.x - aimX, dy = ball.y - aimY, d = Math.min(120, Math.hypot(dx, dy)), ang = Math.atan2(dy, dx), pct = d / 120;
        ctx.strokeStyle = pct < 0.45 ? '#4ade80' : (pct < 0.8 ? '#fbbf24' : '#f97316');
        ctx.lineWidth = 3.5; ctx.setLineDash([7, 5]); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(ball.x + Math.cos(ang) * d * 1.35, ball.y + Math.sin(ang) * d * 1.35); ctx.stroke();
        ctx.setLineDash([]);
      }

      Draw.glossySphere(ctx, ball.x, ball.y, ball.r, '#ffffff', '#e2e8f0', '#94a3b8', true);
      // Subtle golf ball dimple dots
      ctx.fillStyle = 'rgba(148,163,184,0.45)';
      ctx.beginPath();
      ctx.arc(ball.x + 2, ball.y + 1, 1.1, 0, Math.PI * 2);
      ctx.arc(ball.x - 1, ball.y + 3.5, 1.1, 0, Math.PI * 2);
      ctx.arc(ball.x + 4, ball.y - 2, 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Wooden frame & brass corner plates with rivets
      ctx.strokeStyle = '#6f3e15'; ctx.lineWidth = 10; ctx.beginPath(); ctx.roundRect(12, 12, W - 24, H - 24, 15); ctx.stroke();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(14, 14, W - 28, H - 28, 13); ctx.stroke();
      [[10, 10], [W - 10, 10], [10, H - 10], [W - 10, H - 10]].forEach(([cx, cy]) => {
        Draw.glossySphere(ctx, cx, cy, 4.2, '#fef08a', '#d97706', '#78350f', false);
      });

      Draw.hudPill(ctx, 22, 22, 122, 24);
      ctx.fillStyle = '#fef3c7'; ctx.font = '800 12px Tajawal, system-ui'; ctx.textAlign = 'center';
      ctx.fillText(`الضربات: ${strokes} / البار ${par}`, 83, 38);

      fx.draw(ctx, W, H);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function toC(e) { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }
    const onD = e => { if (e.target.closest('button') || !running || paused || !isStopped()) return; dragging = true; const p = toC(e); aimX = p.x; aimY = p.y; };
    const onM = e => { if (!dragging) return; const p = toC(e); aimX = p.x; aimY = p.y; };
    const onU = () => {
      if (!dragging) return; dragging = false;
      const dx = ball.x - aimX, dy = ball.y - aimY, d = Math.hypot(dx, dy);
      if (d < 10) return;
      const pow = Math.min(640, d * 5.6), ang = Math.atan2(dy, dx);
      ball.vx = Math.cos(ang) * pow; ball.vy = Math.sin(ang) * pow;
      strokes++; SFX.putt(); haptic(10);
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
