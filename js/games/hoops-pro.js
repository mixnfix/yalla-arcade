/* =====================================================================
 * GAME 5: سلة النجوم (Hoops Pro) — Studio Twilight Rooftop Basketball
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  registerGame('hoops-pro', function (container, api, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.64, 510);
    const fx = createFX();

    const GRAV = 640;
    const GOAL_BASKETS = 3 + Math.floor((level + 1) / 2);
    const TOTAL_SHOTS = GOAL_BASKETS + 4;
    const WIND = level >= 4 ? (level % 2 === 0 ? 1 : -1) * (30 + level * 9) : 0;

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, baskets = 0, shotsLeft = TOTAL_SHOTS, streak = 0;
    let dragging = false, sx = 0, sy = 0, cx = 0, cy = 0;
    let ball = null, trail = [];
    let hoop = { x: W / 2, y: 122, w: 58, netWave: 0 };
    let startPos = { x: W / 2, y: H - 62 };

    // Silhouetted twilight skyline
    const buildings = Array.from({ length: 11 }, (_, i) => ({
      x: i * (W / 10) - 8, w: W / 10 + 14, h: 60 + ((i * 47) % 85),
      windows: Array.from({ length: 6 }, (__, w) => ({ ox: 6 + (w % 2) * 14, oy: 12 + Math.floor(w / 2) * 18, lit: (i + w) % 3 !== 0 }))
    }));

    function buildLevel() {
      fx.clear();
      score = 0; baskets = 0; shotsLeft = TOTAL_SHOTS; streak = 0;
      ball = null; trail = []; dragging = false;
      hoop = { x: W / 2, y: 118, w: Math.max(52, 62 - level), netWave: 0 };
      startPos = { x: W / 2, y: H - 62 };
      api.onScore(0);
      api.onGoal(`سجّل ${GOAL_BASKETS} سلات بـ ${TOTAL_SHOTS} رميات — المستوى ${level}/10`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function checkEnd() {
      if (baskets >= GOAL_BASKETS) {
        running = false;
        const stars = shotsLeft >= 3 ? 3 : (shotsLeft >= 1 ? 2 : 1);
        score += shotsLeft * 80; api.onScore(score);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `نجم الملعب! المستوى ${level}`,
          subtitle: `سجلت ${baskets} سلات متتالية`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      } else if (shotsLeft <= 0 && !ball) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({ title: 'انتهت الرميات!', subtitle: `سجلت ${baskets} من ${GOAL_BASKETS}`, scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);
      if (hoop.netWave > 0) hoop.netWave = Math.max(0, hoop.netWave - dt * 2.4);

      if (level >= 2) {
        const amp = Math.min(W * 0.28, 30 + level * 10);
        hoop.x = W / 2 + Math.sin(elapsed * (0.9 + level * 0.14)) * amp;
      }

      if (ball) {
        const steps = 4, sdt = dt / steps;
        for (let s = 0; s < steps; s++) {
          ball.vx += WIND * sdt;
          ball.vy += GRAV * sdt;
          ball.x += ball.vx * sdt; ball.y += ball.vy * sdt;
          ball.rot += ball.vx * sdt * 0.025;

          // Side arena wall soft bounce
          if (ball.x - ball.r < 6) { ball.x = 6 + ball.r; ball.vx = Math.abs(ball.vx) * 0.65; SFX.rim(); }
          if (ball.x + ball.r > W - 6) { ball.x = W - 6 - ball.r; ball.vx = -Math.abs(ball.vx) * 0.65; SFX.rim(); }

          // Rim posts collision
          const leftRim = { x: hoop.x - hoop.w / 2, y: hoop.y, r: 4.5, static: true };
          const rightRim = { x: hoop.x + hoop.w / 2, y: hoop.y, r: 4.5, static: true };
          if (Phys.resolveCircleCircle(ball, leftRim, 0.72) || Phys.resolveCircleCircle(ball, rightRim, 0.72)) {
            ball.touchedRim = true;
            SFX.rim(); haptic(8);
            fx.burst(ball.x, hoop.y, '#fb923c', 5, 90);
          }

          // Score through hoop while descending
          if (!ball.scored && ball.vy > 0 && Math.abs(ball.y - hoop.y) < 12 && Math.abs(ball.x - hoop.x) < hoop.w / 2 - 4) {
            ball.scored = true;
            baskets++;
            streak++;
            hoop.netWave = 1.0;
            const swish = !ball.touchedRim;
            const onFire = streak >= 2;
            const pts = (swish ? 150 : 100) * (onFire ? 2 : 1);
            score += pts; api.onScore(score);
            SFX.swish(); haptic(16);
            fx.ring(hoop.x, hoop.y + 8, onFire ? '#f97316' : '#fbbf24', 72);
            fx.burst(hoop.x, hoop.y + 10, onFire ? '#f97316' : '#fef08a', 20, 180);
            if (swish) fx.freeze(0.035);
            fx.popup(hoop.x, hoop.y - 20, onFire ? `مشتعل! +${pts}` : (swish ? `سويش مثالي! +${pts}` : `سلة! +${pts}`), onFire ? '#fb923c' : '#fde047', 17);
          }
        }
        trail.push({ x: ball.x, y: ball.y, life: 0.35, fire: streak >= 2 });
        if (trail.length > 24) trail.shift();

        if (ball.y > H + 35) {
          if (!ball.scored) streak = 0;
          ball = null;
          // Shift next shooting spot slightly on higher levels
          if (level >= 3) startPos.x = 64 + Math.random() * (W - 128);
          checkEnd();
        }
      }
      trail.forEach(t => { t.life -= dt; });
      trail = trail.filter(t => t.life > 0);
    }

    function drawBasketball(x, y, r, rot, onFire) {
      if (onFire) {
        ctx.shadowColor = '#f97316';
        ctx.shadowBlur = 18;
      }
      Draw.glossySphere(ctx, x, y, r, '#fdba74', '#ea580c', '#7c2d12', false);
      ctx.shadowBlur = 0;
      // Rotating black leather seam curves
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot);
      ctx.beginPath(); ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2); ctx.clip();
      ctx.strokeStyle = 'rgba(28, 12, 5, 0.72)'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
      ctx.moveTo(0, -r); ctx.lineTo(0, r);
      ctx.arc(-r * 0.72, 0, r * 0.85, -0.9, 0.9);
      ctx.moveTo(r * 0.72 + Math.cos(Math.PI - 0.9) * r * 0.85, Math.sin(Math.PI - 0.9) * r * 0.85);
      ctx.arc(r * 0.72, 0, r * 0.85, Math.PI - 0.9, Math.PI + 0.9);
      ctx.stroke();
      ctx.restore();
    }

    function drawTwilightCourt() {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0c1c33');
      sky.addColorStop(0.42, '#1e3a5f');
      sky.addColorStop(0.72, '#9a3412');
      sky.addColorStop(0.84, '#f59e0b');
      sky.addColorStop(0.85, '#1e293b');
      sky.addColorStop(1, '#0f172a');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

      // Stadium floodlight beams
      [W * 0.12, W * 0.88].forEach(lx => {
        const beam = ctx.createRadialGradient(lx, 12, 4, lx, 12, 160);
        beam.addColorStop(0, 'rgba(254, 249, 195, 0.38)');
        beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
        ctx.fillStyle = beam; ctx.fillRect(0, 0, W, H * 0.6);
      });

      // City skyline silhouette
      const baseH = H * 0.84;
      buildings.forEach(b => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.fillRect(b.x, baseH - b.h, b.w, b.h);
        b.windows.forEach(win => {
          if (!win.lit) return;
          ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
          ctx.fillRect(b.x + win.ox, baseH - b.h + win.oy, 5, 7);
        });
      });

      // Rooftop court floor
      ctx.fillStyle = '#334155'; ctx.fillRect(0, baseH, W, H - baseH);
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, baseH + 1); ctx.lineTo(W, baseH + 1); ctx.stroke();
    }

    function drawBackboardAndNet() {
      const hx = hoop.x, hy = hoop.y, hw = hoop.w;
      // Glass crystal backboard
      const bg = ctx.createLinearGradient(hx - 48, hy - 58, hx + 48, hy);
      bg.addColorStop(0, 'rgba(255,255,255,0.28)');
      bg.addColorStop(0.5, 'rgba(224,242,254,0.12)');
      bg.addColorStop(1, 'rgba(255,255,255,0.24)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.roundRect(hx - 48, hy - 58, 96, 56, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = 2.5; ctx.stroke();
      // Shooter's inner orange square
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 2.5;
      ctx.strokeRect(hx - 20, hy - 34, 40, 28);

      // Animated dynamic braided rope net
      const netH = 38;
      const sway = Math.sin(elapsed * 20) * hoop.netWave * 10;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.82)'; ctx.lineWidth = 1.6;
      const cols = 6;
      for (let i = 0; i <= cols; i++) {
        const tx = hx - hw / 2 + (i / cols) * hw;
        const bx = hx - hw * 0.34 + (i / cols) * hw * 0.68 + sway;
        ctx.beginPath(); ctx.moveTo(tx, hy); ctx.quadraticCurveTo((tx + bx) / 2 + sway * 0.5, hy + netH * 0.55, bx, hy + netH); ctx.stroke();
      }
      for (let r = 1; r <= 3; r++) {
        const f = r / 3;
        const ly = hy + netH * f;
        const half = Phys.lerp(hw / 2, hw * 0.34, f);
        ctx.beginPath(); ctx.moveTo(hx - half + sway * f, ly); ctx.lineTo(hx + half + sway * f, ly); ctx.stroke();
      }

      // Glowing orange metal rim
      ctx.strokeStyle = '#ea580c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx - hw / 2, hy); ctx.lineTo(hx + hw / 2, hy); ctx.stroke();
      ctx.strokeStyle = '#fdba74'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(hx - hw / 2 + 2, hy - 1); ctx.lineTo(hx + hw / 2 - 2, hy - 1); ctx.stroke();
    }

    function draw() {
      fx.beginShake(ctx);
      drawTwilightCourt();
      drawBackboardAndNet();

      // Aiming dotted arc preview
      if (dragging && !ball) {
        const dx = sx - cx, dy = sy - cy;
        const vx0 = Phys.clamp(dx * 5.8, -420, 420);
        const vy0 = Phys.clamp(dy * 6.8, -820, -320);
        for (let k = 1; k <= 12; k++) {
          const t = k * 0.055;
          const px = startPos.x + vx0 * t + 0.5 * WIND * t * t;
          const py = startPos.y + vy0 * t + 0.5 * GRAV * t * t;
          ctx.fillStyle = `rgba(254, 240, 138, ${0.9 - k * 0.06})`;
          ctx.beginPath(); ctx.arc(px, py, Math.max(2, 4.2 - k * 0.2), 0, Math.PI * 2); ctx.fill();
        }
      }

      // Motion / Fire Trail
      trail.forEach(t => {
        const a = Math.max(0, t.life / 0.35);
        ctx.fillStyle = t.fire ? `rgba(249, 115, 22, ${a * 0.72})` : `rgba(254, 240, 138, ${a * 0.35})`;
        ctx.beginPath(); ctx.arc(t.x, t.y, (t.fire ? 14 : 9) * a, 0, Math.PI * 2); ctx.fill();
      });

      if (!ball) {
        drawBasketball(startPos.x, startPos.y, 16, elapsed * 0.8, streak >= 2);
      } else {
        drawBasketball(ball.x, ball.y, ball.r, ball.rot, streak >= 2);
      }

      // HUD
      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'left';
      ctx.fillText(`السلات: ${baskets}/${GOAL_BASKETS}`, 12, 24);
      ctx.textAlign = 'right';
      ctx.fillText(`الرميات: ${shotsLeft}${WIND ? ` · رياح ${WIND > 0 ? '→' : '←'}` : ''}`, W - 12, 24);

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
    const onD = e => { if (e.target.closest('button') || !running || paused || ball || shotsLeft <= 0) return; dragging = true; const p = toC(e); sx = cx = p.x; sy = cy = p.y; };
    const onM = e => { if (!dragging) return; const p = toC(e); cx = p.x; cy = p.y; };
    const onU = () => {
      if (!dragging) return; dragging = false;
      const dx = sx - cx, dy = sy - cy;
      if (Math.hypot(dx, dy) < 16) return;
      shotsLeft--;
      ball = {
        x: startPos.x, y: startPos.y,
        vx: Phys.clamp(dx * 5.8, -420, 420),
        vy: Phys.clamp(dy * 6.8, -820, -320),
        r: 15, rot: 0, scored: false, touchedRim: false
      };
      trail = [];
      SFX.launch(); haptic(10);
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
