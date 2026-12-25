/* =====================================================================
 * GAME 4: جولف الواحة (Oasis Mini-Golf) — Studio Striped Turf & Ricochet
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const COURSE_NAMES = [
    'البداية الخضراء', 'منعطف الواحة', 'وادي الرمال', 'بوابة الطاحونة', 'ساحة الارتداد',
    'بوابات السراب', 'الممر الضيق', 'الحلزون الأخضر', 'الحصن المزدوج', 'الواحة الكبرى'
  ];

  registerGame('oasis-golf', function (container, api, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 380, 0.64, 510);
    const fx = createFX();

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let strokes = 0, par = 3, score = 0;
    let dragging = false, aimX = 0, aimY = 0;
    let ball = { x: W / 2, y: H - 56, vx: 0, vy: 0, r: 9.5 };
    let trail = [];
    let hole = { x: W / 2, y: 58, r: 14 };
    let walls = [], bumpers = [], sands = [], portals = [], moving = [];

    function buildCourse(lvl) {
      const rx = (f) => Math.round(W * f);
      const ry = (f) => Math.round(H * f);
      walls = []; bumpers = []; sands = []; portals = []; moving = [];
      ball = { x: rx(0.5), y: ry(0.86), vx: 0, vy: 0, r: 9.5 };
      hole = { x: rx(0.5), y: ry(0.14), r: 14 };
      par = 2 + Math.ceil(lvl / 3);

      if (lvl === 1) {
        par = 2;
        bumpers.push({ x: rx(0.32), y: ry(0.5), r: 16, static: true });
        bumpers.push({ x: rx(0.68), y: ry(0.5), r: 16, static: true });
      } else if (lvl === 2) {
        par = 3;
        ball.x = rx(0.24); hole.x = rx(0.76);
        walls.push({ x: rx(0.12), y: ry(0.46), w: rx(0.56), h: 16 });
      } else if (lvl === 3) {
        par = 3;
        sands.push({ x: rx(0.2), y: ry(0.38), w: rx(0.6), h: ry(0.18) });
        walls.push({ x: rx(0.36), y: ry(0.62), w: rx(0.28), h: 15 });
      } else if (lvl === 4) {
        par = 3;
        walls.push({ x: rx(0.06), y: ry(0.46), w: rx(0.28), h: 16 });
        walls.push({ x: rx(0.66), y: ry(0.46), w: rx(0.28), h: 16 });
        moving.push({ x: rx(0.5) - 34, y: ry(0.46), w: 68, h: 14, baseX: rx(0.5) - 34, amp: rx(0.16), speed: 1.9 });
      } else if (lvl === 5) {
        par = 3;
        [[0.5, 0.52], [0.28, 0.34], [0.72, 0.34], [0.3, 0.68], [0.7, 0.68]].forEach(([fxp, fyp]) => {
          bumpers.push({ x: rx(fxp), y: ry(fyp), r: 17, static: true });
        });
      } else if (lvl === 6) {
        par = 3;
        walls.push({ x: rx(0.05), y: ry(0.48), w: rx(0.9), h: 18 });
        portals = [
          { x: rx(0.25), y: ry(0.64), r: 16, col: '#38bdf8', cd: 0 },
          { x: rx(0.75), y: ry(0.28), r: 16, col: '#fbbf24', cd: 0 }
        ];
        hole.x = rx(0.26);
      } else if (lvl === 7) {
        par = 4;
        walls.push({ x: rx(0.06), y: ry(0.30), w: rx(0.64), h: 16 });
        walls.push({ x: rx(0.30), y: ry(0.60), w: rx(0.64), h: 16 });
        sands.push({ x: rx(0.12), y: ry(0.42), w: rx(0.26), h: ry(0.14) });
      } else if (lvl === 8) {
        par = 4;
        ball.x = rx(0.22); hole.x = rx(0.5); hole.y = ry(0.45);
        walls.push({ x: rx(0.32), y: ry(0.28), w: rx(0.46), h: 15 });
        walls.push({ x: rx(0.32), y: ry(0.28), w: 15, h: ry(0.34) });
        walls.push({ x: rx(0.32), y: ry(0.62), w: rx(0.46), h: 15 });
      } else if (lvl === 9) {
        par = 4;
        moving.push({ x: rx(0.5) - 38, y: ry(0.34), w: 76, h: 14, baseX: rx(0.5) - 38, amp: rx(0.24), speed: 2.1 });
        moving.push({ x: rx(0.5) - 38, y: ry(0.62), w: 76, h: 14, baseX: rx(0.5) - 38, amp: -rx(0.24), speed: 1.7 });
        bumpers.push({ x: rx(0.5), y: ry(0.48), r: 18, static: true });
      } else {
        par = 5;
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
    }

    function buildLevel() {
      fx.clear();
      strokes = 0; score = 0; trail = []; dragging = false;
      buildCourse(level);
      api.onScore(0);
      api.onGoal(`${COURSE_NAMES[level - 1]} — البار ${par} (${level}/10)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function isStopped() { return Math.hypot(ball.vx, ball.vy) < 6; }

    function update(dt) {
      elapsed += dt;
      fx.update(dt);
      moving.forEach(m => { m.x = m.baseX + Math.sin(elapsed * m.speed) * m.amp; });
      portals.forEach(p => { if (p.cd > 0) p.cd -= dt; });

      const steps = 5, sdt = dt / steps;
      const pad = 16;
      for (let s = 0; s < steps; s++) {
        ball.x += ball.vx * sdt; ball.y += ball.vy * sdt;
        if (ball.x - ball.r < pad) { ball.x = pad + ball.r; ball.vx = Math.abs(ball.vx) * 0.85; SFX.wood(); }
        if (ball.x + ball.r > W - pad) { ball.x = W - pad - ball.r; ball.vx = -Math.abs(ball.vx) * 0.85; SFX.wood(); }
        if (ball.y - ball.r < pad) { ball.y = pad + ball.r; ball.vy = Math.abs(ball.vy) * 0.85; SFX.wood(); }
        if (ball.y + ball.r > H - pad) { ball.y = H - pad - ball.r; ball.vy = -Math.abs(ball.vy) * 0.85; SFX.wood(); }

        walls.forEach(w => { if (Phys.resolveCircleRect(ball, w, 0.86)) { SFX.wood(); fx.burst(ball.x, ball.y, '#fde68a', 4, 70); } });
        moving.forEach(m => { if (Phys.resolveCircleRect(ball, m, 0.92)) { SFX.wood(); fx.burst(ball.x, ball.y, '#fbbf24', 5, 80); } });
        bumpers.forEach(bp => {
          if (Phys.resolveCircleCircle(ball, bp, 1.18)) {
            SFX.rim(); haptic(10);
            fx.burst(bp.x, bp.y, '#fbbf24', 8, 120);
            fx.ring(bp.x, bp.y, '#fbbf24', 36);
          }
        });

        let fric = 0.986;
        sands.forEach(sn => { if (ball.x > sn.x && ball.x < sn.x + sn.w && ball.y > sn.y && ball.y < sn.y + sn.h) fric = 0.915; });
        const d = Math.pow(fric, sdt * 60);
        ball.vx *= d; ball.vy *= d;
        if (Math.hypot(ball.vx, ball.vy) < 7) { ball.vx = 0; ball.vy = 0; }
      }

      if (Math.hypot(ball.vx, ball.vy) > 40) {
        trail.push({ x: ball.x, y: ball.y, life: 0.38 });
        if (trail.length > 22) trail.shift();
      }
      trail.forEach(t => { t.life -= dt; });
      trail = trail.filter(t => t.life > 0);

      // Portals
      if (portals.length === 2 && portals[0].cd <= 0 && portals[1].cd <= 0) {
        if (Phys.dist(ball.x, ball.y, portals[0].x, portals[0].y) < portals[0].r) {
          ball.x = portals[1].x; ball.y = portals[1].y;
          portals[0].cd = portals[1].cd = 0.65;
          SFX.shield(); fx.ring(ball.x, ball.y, '#fbbf24', 45); fx.burst(ball.x, ball.y, '#fbbf24', 12);
        } else if (Phys.dist(ball.x, ball.y, portals[1].x, portals[1].y) < portals[1].r) {
          ball.x = portals[0].x; ball.y = portals[0].y;
          portals[0].cd = portals[1].cd = 0.65;
          SFX.shield(); fx.ring(ball.x, ball.y, '#38bdf8', 45); fx.burst(ball.x, ball.y, '#38bdf8', 12);
        }
      }

      // Cup capture
      if (Phys.dist(ball.x, ball.y, hole.x, hole.y) < hole.r + 1 && Math.hypot(ball.vx, ball.vy) < 430) {
        running = false;
        const stars = strokes <= par ? 3 : (strokes <= par + 2 ? 2 : 1);
        score = Math.max(120, 600 - (strokes - 1) * 75 + level * 50);
        api.onScore(score);
        SFX.cup(); haptic(20);
        fx.burst(hole.x, hole.y, '#fbbf24', 22, 180);
        fx.ring(hole.x, hole.y, '#4ade80', 60);
        api.onLevelComplete(level, score, stars);
        const tag = strokes === 1 ? 'ضربة واحدة أسطورية! ⛳' : (strokes <= par ? 'إنجاز مثالي!' : 'أحسنت!');
        overlay.show({
          title: tag,
          subtitle: `${COURSE_NAMES[level - 1]} · الضربات: ${strokes} (البار: ${par})`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 10 ? 'الحفرة التالية' : 'إعادة الحفرة',
          onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      }
    }

    function draw() {
      // Sandy Oasis outer frame
      ctx.fillStyle = '#c2955d';
      ctx.fillRect(0, 0, W, H);

      // Lush mowed striped emerald turf inside wooden rails
      ctx.save();
      ctx.beginPath(); ctx.roundRect(14, 14, W - 28, H - 28, 14); ctx.clip();
      const stripeH = 26;
      for (let y = 0; y < H; y += stripeH) {
        ctx.fillStyle = (Math.floor(y / stripeH) % 2 === 0) ? '#15803d' : '#16a34a';
        ctx.fillRect(14, y, W - 28, stripeH);
      }

      // Golden sand bunkers with shadow & grain
      sands.forEach(s => {
        ctx.fillStyle = '#d97706';
        ctx.beginPath(); ctx.roundRect(s.x - 2, s.y - 2, s.w + 4, s.h + 4, 18); ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath(); ctx.roundRect(s.x, s.y, s.w, s.h, 16); ctx.fill();
        ctx.fillStyle = 'rgba(180,83,9,0.22)';
        for (let i = 0; i < 16; i++) {
          ctx.beginPath(); ctx.arc(s.x + 12 + ((i * 37) % (s.w - 24)), s.y + 10 + ((i * 23) % (s.h - 20)), 1.6, 0, Math.PI * 2); ctx.fill();
        }
      });

      // Shimmering portals
      portals.forEach(p => {
        const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r + 4);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, p.col); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 2, elapsed * 3, elapsed * 3 + Math.PI * 1.3); ctx.stroke();
      });

      // Cup + red flag waving
      ctx.fillStyle = '#052e16';
      ctx.beginPath(); ctx.arc(hole.x, hole.y, hole.r + 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#090d14';
      ctx.beginPath(); ctx.arc(hole.x, hole.y, hole.r - 1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(hole.x, hole.y); ctx.lineTo(hole.x, hole.y - 34); ctx.stroke();
      const wave = Math.sin(elapsed * 5) * 3;
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(hole.x, hole.y - 34); ctx.quadraticCurveTo(hole.x + 10, hole.y - 30 + wave, hole.x + 20, hole.y - 26); ctx.lineTo(hole.x, hole.y - 19); ctx.closePath(); ctx.fill();

      // Walls & Moving wooden rails with shadows
      [...walls, ...moving].forEach(w => {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath(); ctx.roundRect(w.x + 3, w.y + 4, w.w, w.h, 4); ctx.fill();
        Draw.woodPlank(ctx, w.x, w.y, w.w, w.h);
      });

      // Brass/Gold bumpers
      bumpers.forEach(bp => {
        Draw.glossySphere(ctx, bp.x, bp.y, bp.r, '#fef08a', '#f59e0b', '#92400e', true);
      });

      // Golden speed trail
      trail.forEach(t => {
        const a = Math.max(0, t.life / 0.38);
        ctx.fillStyle = `rgba(254, 240, 138, ${a * 0.55})`;
        ctx.beginPath(); ctx.arc(t.x, t.y, 5.5 * a, 0, Math.PI * 2); ctx.fill();
      });

      // Aiming power arrow & bounce preview
      if (dragging && isStopped()) {
        const dx = ball.x - aimX, dy = ball.y - aimY;
        const d = Math.min(120, Math.hypot(dx, dy));
        const ang = Math.atan2(dy, dx);
        const pct = d / 120;
        const col = pct < 0.45 ? '#4ade80' : (pct < 0.8 ? '#fbbf24' : '#f97316');
        ctx.strokeStyle = col; ctx.lineWidth = 3.5; ctx.setLineDash([7, 5]); ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ball.x, ball.y);
        ctx.lineTo(ball.x + Math.cos(ang) * d * 1.35, ball.y + Math.sin(ang) * d * 1.35);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Glossy dimpled white golf ball
      Draw.glossySphere(ctx, ball.x, ball.y, ball.r, '#ffffff', '#e2e8f0', '#94a3b8', true);
      ctx.restore();

      // Carved mahogany outer border rails
      ctx.strokeStyle = '#6f3e15'; ctx.lineWidth = 10;
      ctx.beginPath(); ctx.roundRect(12, 12, W - 24, H - 24, 15); ctx.stroke();
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(14, 14, W - 28, H - 28, 13); ctx.stroke();

      // HUD pill
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.beginPath(); ctx.roundRect(22, 22, 114, 24, 8); ctx.fill();
      ctx.fillStyle = '#fef3c7'; ctx.font = '800 12px Tajawal, system-ui'; ctx.textAlign = 'center';
      ctx.fillText(`الضربات: ${strokes} / البار ${par}`, 79, 38);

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
      const pow = Math.min(640, d * 5.6);
      const ang = Math.atan2(dy, dx);
      ball.vx = Math.cos(ang) * pow; ball.vy = Math.sin(ang) * pow;
      strokes++;
      SFX.putt(); haptic(10);
    };

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
