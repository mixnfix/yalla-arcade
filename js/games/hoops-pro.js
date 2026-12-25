/* =====================================================================
 * GAME 5: سلة النجوم (Hoops Pro) — 30 Levels · 3 Arenas · Bonus Star Ring
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const ARENAS = [
    {
      name: 'ملعب الغروب',
      sky: ['#0c1c33', '#1e3a5f', '#9a3412', '#f59e0b'],
      floor: '#334155', floorLine: 'rgba(251, 146, 60, 0.5)',
      beam: 'rgba(254, 249, 195, 0.36)', winCol: 'rgba(254, 240, 138, 0.36)',
      rim: '#ea580c', rimHi: '#fdba74', stars: false
    },
    {
      name: 'ملعب النجوم الليلي',
      sky: ['#09061f', '#1e1b4b', '#312e81', '#0ea5e9'],
      floor: '#1e293b', floorLine: 'rgba(56, 189, 248, 0.6)',
      beam: 'rgba(56, 189, 248, 0.32)', winCol: 'rgba(125, 211, 252, 0.42)',
      rim: '#ec4899', rimHi: '#fbcfe8', stars: true
    },
    {
      name: 'الاستاد الذهبي',
      sky: ['#0a1628', '#172554', '#713f12', '#eab308'],
      floor: '#1f2937', floorLine: 'rgba(250, 204, 21, 0.68)',
      beam: 'rgba(253, 224, 71, 0.42)', winCol: 'rgba(254, 240, 138, 0.52)',
      rim: '#f59e0b', rimHi: '#fef08a', stars: true
    }
  ];

  registerGame('hoops-pro', function (container, api, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.64, 510);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const arena = ARENAS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const GRAV = 640;
    const GOAL_BASKETS = Math.min(9, 3 + Math.floor((level - 1) / 4));
    const TOTAL_SHOTS = GOAL_BASKETS + (worldIdx === 0 ? 4 : 5);
    const HAS_WIND = level >= 4 && (subLvl >= 3 || worldIdx >= 1);
    const WIND = HAS_WIND ? (level % 2 === 0 ? 1 : -1) * (24 + subLvl * 6 + worldIdx * 14) : 0;

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, baskets = 0, shotsLeft = TOTAL_SHOTS, streak = 0;
    let dragging = false, sx = 0, sy = 0, cx = 0, cy = 0;
    let ball = null, trail = [];
    let hoop = { x: W / 2, y: 122, w: 58, netWave: 0 };
    let startPos = { x: W / 2, y: H - 62 };
    let bonusRing = null;

    // Silhouetted skyline & night stars
    const buildings = Array.from({ length: 11 }, (_, i) => ({
      x: i * (W / 10) - 8, w: W / 10 + 14, h: 58 + ((i * 47 + worldIdx * 19) % 86),
      windows: Array.from({ length: 6 }, (__, w) => ({
        ox: 6 + (w % 2) * 14, oy: 12 + Math.floor(w / 2) * 18, lit: (i + w + worldIdx) % 3 !== 0
      }))
    }));
    const skyStars = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 79 + 23) % (W - 20)) + 10,
      y: ((i * 53 + 17) % Math.floor(H * 0.45)) + 12,
      r: (i % 3 === 0 ? 1.8 : 1.1),
      ph: i * 0.8
    }));

    function spawnBonusRing() {
      if (level < 3) { bonusRing = null; return; }
      bonusRing = {
        x: W * 0.28 + Math.random() * (W * 0.44),
        y: H * 0.44 + Math.random() * (H * 0.14),
        r: 22,
        vx: worldIdx >= 1 ? (Math.random() < 0.5 ? 1 : -1) * (26 + worldIdx * 16) : 0,
        active: true
      };
    }

    function buildLevel() {
      fx.clear();
      score = 0; baskets = 0; shotsLeft = TOTAL_SHOTS; streak = 0;
      ball = null; trail = []; dragging = false;
      hoop = { x: W / 2, y: 120, w: Math.max(48, 62 - Math.floor(level * 0.42)), netWave: 0 };
      startPos = { x: W / 2, y: H - 62 };
      spawnBonusRing();
      api.onScore(0);
      api.onGoal(`${arena.name} · سجّل ${GOAL_BASKETS} سلات بـ ${TOTAL_SHOTS} رميات (${level}/30)`);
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
          subtitle: `${arena.name} · سجلت ${baskets} سلات`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      } else if (shotsLeft <= 0 && !ball) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({
          title: 'انتهت الرميات!',
          subtitle: `سجلت ${baskets} من ${GOAL_BASKETS}`,
          scoreText: `النقاط: ${score}`,
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);
      if (hoop.netWave > 0) hoop.netWave = Math.max(0, hoop.netWave - dt * 2.4);

      // Hoop movement progression across 30 levels
      if (level >= 2) {
        const ampX = Math.min(W * 0.28, 28 + subLvl * 8 + worldIdx * 12);
        const spdX = Math.min(2.1, 0.85 + subLvl * 0.08 + worldIdx * 0.22);
        hoop.x = W / 2 + Math.sin(elapsed * spdX) * ampX;
      }
      if (level >= 11) {
        const ampY = worldIdx === 2 ? 24 : 15;
        const spdY = worldIdx === 2 ? 1.55 : 1.05;
        hoop.y = 124 + Math.cos(elapsed * spdY) * ampY;
      } else {
        hoop.y = 118;
      }

      // Bonus star ring drift
      if (bonusRing && bonusRing.active && bonusRing.vx) {
        bonusRing.x += bonusRing.vx * dt;
        if (bonusRing.x < 54 || bonusRing.x > W - 54) bonusRing.vx *= -1;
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

          // Pass through Golden Bonus Star Ring!
          if (bonusRing && bonusRing.active && !ball.ringBonus &&
              Phys.dist(ball.x, ball.y, bonusRing.x, bonusRing.y) < bonusRing.r + ball.r * 0.45) {
            ball.ringBonus = true;
            bonusRing.active = false;
            score += 50; api.onScore(score);
            SFX.combo(3); haptic(12);
            fx.ring(bonusRing.x, bonusRing.y, '#fde047', 62);
            fx.burst(bonusRing.x, bonusRing.y, '#fef08a', 18, 170);
            fx.popup(bonusRing.x, bonusRing.y - 16, '★ حلقة ذهبية ×2!', '#fde047', 16);
          }

          // Rim posts collision
          const leftRim = { x: hoop.x - hoop.w / 2, y: hoop.y, r: 4.5, static: true };
          const rightRim = { x: hoop.x + hoop.w / 2, y: hoop.y, r: 4.5, static: true };
          if (Phys.resolveCircleCircle(ball, leftRim, 0.72) || Phys.resolveCircleCircle(ball, rightRim, 0.72)) {
            ball.touchedRim = true;
            SFX.rim(); haptic(8);
            fx.burst(ball.x, hoop.y, arena.rimHi, 5, 90);
          }

          // Score through hoop while descending
          if (!ball.scored && ball.vy > 0 && Math.abs(ball.y - hoop.y) < 12 && Math.abs(ball.x - hoop.x) < hoop.w / 2 - 4) {
            ball.scored = true;
            baskets++;
            streak++;
            hoop.netWave = 1.0;
            const swish = !ball.touchedRim;
            const onFire = streak >= 2;
            const mult = (onFire ? 2 : 1) * (ball.ringBonus ? 2 : 1);
            const pts = (swish ? 150 : 100) * mult;
            score += pts; api.onScore(score);
            SFX.swish(); haptic(16);
            fx.ring(hoop.x, hoop.y + 8, ball.ringBonus ? '#fde047' : (onFire ? '#f97316' : '#fbbf24'), 78);
            fx.burst(hoop.x, hoop.y + 10, onFire ? '#f97316' : '#fef08a', 22, 185);
            if (swish || ball.ringBonus) fx.freeze(0.035);
            const label = ball.ringBonus ? `سلة ذهبية! +${pts}` : (onFire ? `مشتعل! +${pts}` : (swish ? `سويش مثالي! +${pts}` : `سلة! +${pts}`));
            fx.popup(hoop.x, hoop.y - 20, label, onFire ? '#fb923c' : '#fde047', 17);
          }
        }
        trail.push({ x: ball.x, y: ball.y, life: 0.35, fire: streak >= 2 || ball.ringBonus });
        if (trail.length > 24) trail.shift();

        if (ball.y > H + 35) {
          if (!ball.scored) streak = 0;
          ball = null;
          if (level >= 4) startPos.x = 64 + Math.random() * (W - 128);
          if (bonusRing && !bonusRing.active) spawnBonusRing();
          checkEnd();
        }
      }
      trail.forEach(t => { t.life -= dt; });
      trail = trail.filter(t => t.life > 0);
    }

    function drawBasketball(x, y, r, rot, onFire) {
      if (onFire) {
        Draw.ambientGlow(ctx, x, y, r * 2.1, '#f97316', 0.52);
      }
      Draw.glossySphere(ctx, x, y, r, '#fdba74', '#ea580c', '#7c2d12', false);
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot);
      ctx.beginPath(); ctx.arc(0, 0, Math.max(1, r - 0.5), 0, Math.PI * 2); ctx.clip();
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

    function drawArenaCourt() {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, arena.sky[0]);
      sky.addColorStop(0.42, arena.sky[1]);
      sky.addColorStop(0.72, arena.sky[2]);
      sky.addColorStop(0.84, arena.sky[3]);
      sky.addColorStop(0.85, '#1e293b');
      sky.addColorStop(1, '#0f172a');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

      if (arena.stars) {
        skyStars.forEach(st => {
          const alpha = 0.35 + Math.abs(Math.sin(elapsed * 2 + st.ph)) * 0.6;
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
          ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
        });
      }

      // Stadium floodlight beams & ambientGlow banks
      [W * 0.12, W * 0.88].forEach(lx => {
        Draw.ambientGlow(ctx, lx, 14, 92, arena.beam, 0.45);
        const beam = ctx.createRadialGradient(lx, 12, 4, lx, 12, 175);
        beam.addColorStop(0, arena.beam);
        beam.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = beam; ctx.fillRect(0, 0, W, H * 0.65);
      });

      // Subtle animated wind streaks when wind is active
      if (WIND !== 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.4;
        for (let i = 0; i < 4; i++) {
          const wy = 90 + i * 75;
          const wx = ((elapsed * WIND * 1.4 + i * 110) % (W + 80) + (W + 80)) % (W + 80) - 40;
          ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + (WIND > 0 ? 34 : -34), wy); ctx.stroke();
        }
      }

      // City / stadium skyline silhouette
      const baseH = H * 0.84;
      buildings.forEach(b => {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(b.x, baseH - b.h, b.w, b.h);
        b.windows.forEach(win => {
          if (!win.lit) return;
          ctx.fillStyle = arena.winCol;
          ctx.fillRect(b.x + win.ox, baseH - b.h + win.oy, 5, 7);
        });
      });

      // Court floor with painted key / 3-point ellipse arc
      ctx.fillStyle = arena.floor; ctx.fillRect(0, baseH, W, H - baseH);
      ctx.strokeStyle = arena.floorLine; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, baseH + 1); ctx.lineTo(W, baseH + 1); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(W / 2, baseH + 2, W * 0.36, 36, 0, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(W / 2, baseH + 2, W * 0.14, 18, 0, 0, Math.PI);
      ctx.stroke();
    }

    function drawBonusRing() {
      if (!bonusRing || !bonusRing.active) return;
      Draw.ambientGlow(ctx, bonusRing.x, bonusRing.y, bonusRing.r * 2.0, '#facc15', 0.34);
      ctx.save();
      ctx.translate(bonusRing.x, bonusRing.y);
      const pulse = 1 + Math.sin(elapsed * 5) * 0.08;
      ctx.scale(pulse, pulse);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, bonusRing.r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(0, 0, Math.max(1, bonusRing.r - 4), elapsed * 2, elapsed * 2 + Math.PI * 1.3); ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 13px Tajawal, system-ui';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('★×2', 0, 1);
      ctx.restore();
    }

    function drawBackboardAndNet() {
      const hx = hoop.x, hy = hoop.y, hw = hoop.w;
      const bg = ctx.createLinearGradient(hx - 48, hy - 58, hx + 48, hy);
      bg.addColorStop(0, 'rgba(255,255,255,0.28)');
      bg.addColorStop(0.5, 'rgba(224,242,254,0.12)');
      bg.addColorStop(1, 'rgba(255,255,255,0.24)');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.roundRect(hx - 48, hy - 58, 96, 56, 6); ctx.fill();
      // Diagonal glass reflection streak on backboard
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(hx - 40, hy - 4); ctx.lineTo(hx - 10, hy - 56); ctx.lineTo(hx + 6, hy - 56); ctx.lineTo(hx - 24, hy - 4);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(hx - 48, hy - 58, 96, 56, 6); ctx.stroke();
      ctx.strokeStyle = arena.rim; ctx.lineWidth = 2.5;
      ctx.strokeRect(hx - 20, hy - 34, 40, 28);
      // Metallic rim bracket
      ctx.fillStyle = '#475569';
      ctx.beginPath(); ctx.roundRect(hx - 8, hy - 6, 16, 8, 2); ctx.fill();

      const netH = 38;
      const sway = Math.sin(elapsed * 20) * hoop.netWave * 10;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.84)'; ctx.lineWidth = 1.6;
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

      ctx.strokeStyle = arena.rim; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx - hw / 2, hy); ctx.lineTo(hx + hw / 2, hy); ctx.stroke();
      ctx.strokeStyle = arena.rimHi; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(hx - hw / 2 + 2, hy - 1); ctx.lineTo(hx + hw / 2 - 2, hy - 1); ctx.stroke();
    }

    function draw() {
      fx.beginShake(ctx);
      drawArenaCourt();
      drawBackboardAndNet();
      drawBonusRing();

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

      trail.forEach(t => {
        const a = Math.max(0, t.life / 0.35);
        ctx.fillStyle = t.fire ? `rgba(249, 115, 22, ${a * 0.72})` : `rgba(254, 240, 138, ${a * 0.35})`;
        ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(0.5, (t.fire ? 14 : 9) * a), 0, Math.PI * 2); ctx.fill();
      });

      if (!ball) {
        drawBasketball(startPos.x, startPos.y, 16, elapsed * 0.8, streak >= 2);
      } else {
        drawBasketball(ball.x, ball.y, ball.r, ball.rot, streak >= 2 || ball.ringBonus);
      }

      Draw.hudPill(ctx, 8, 9, 86, 20);
      Draw.hudPill(ctx, W - (WIND ? 124 : 78), 9, WIND ? 116 : 70, 20);
      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'left';
      ctx.fillText(`السلات: ${baskets}/${GOAL_BASKETS}`, 14, 24);
      ctx.textAlign = 'right';
      ctx.fillText(`الرميات: ${shotsLeft}${WIND ? ` · رياح ${WIND > 0 ? '→' : '←'}` : ''}`, W - 14, 24);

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
        r: 15, rot: 0, scored: false, touchedRim: false, ringBonus: false
      };
      trail = [];
      SFX.launch(); haptic(10);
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
