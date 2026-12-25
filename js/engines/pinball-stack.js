/* =====================================================================
 * Pinball/Plinko/Ballz, Stack/Bridge/Balance, and Racing Physics Engines
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, mulberry32, hashStr, Phys, createFX, makeCanvasStage, registerEngine } = global.YallaCore;

  /* ===================================================================
   * ENGINE 8: PINBALL / PLINKO / BALLZ / PEGGLE
   * =================================================================== */
  registerEngine('pinball', function (container, api, cfg, level) {
    const MODE = cfg.mode || 'pinball'; // 'pinball' | 'plinko' | 'ballz' | 'peggle'
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 370, MODE === 'pinball' ? 0.50 : 0.56, 445);
    const fx = createFX();
    const PAL = cfg.palette || ['#0f172a', '#1e293b', '#38bdf8', '#f59e0b'];

    let flipL = false, flipR = false;
    if (MODE === 'pinball') {
      const controls = document.createElement('div');
      controls.dir = 'ltr';
      controls.className = 'grid grid-cols-2 gap-2.5 w-full select-none';
      controls.style.maxWidth = W + 'px';
      controls.innerHTML = `
        <button type="button" data-fl="l" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] font-bold text-sm text-[var(--foreground)]">◀ ذراع يسار</button>
        <button type="button" data-fl="r" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] font-bold text-sm text-[var(--foreground)]">ذراع يمين ▶</button>
      `;
      wrap.appendChild(controls);
      const bind = (s, fn) => {
        const b = controls.querySelector(s);
        b.addEventListener('pointerdown', e => { e.preventDefault(); fn(true); SFX.tap(); haptic(8); });
        b.addEventListener('pointerup', () => fn(false));
        b.addEventListener('pointerleave', () => fn(false));
        b.addEventListener('pointercancel', () => fn(false));
      };
      bind('[data-fl="l"]', v => { flipL = v; });
      bind('[data-fl="r"]', v => { flipR = v; });
    }

    let raf = 0, running = true, paused = false, lastTs = 0;
    let score = 0, ballsLeft = 5, targetScore = 300 + level * 140;
    let balls = [], bumpers = [], bricks = [], aimX = W / 2, aimY = H / 2, aiming = false;
    let flipLAng = 0.45, flipRAng = -0.45, streamQueue = 0, streamTimer = 0, streamDir = { x: 0, y: -1 };
    let ballCount = 4 + Math.floor(level / 2), waveRows = 0;
    const keys = { left: false, right: false };

    function buildLevel() {
      fx.clear();
      score = 0;
      balls = [];
      bumpers = [];
      bricks = [];
      streamQueue = 0;
      waveRows = 0;
      ballCount = 4 + Math.floor(level / 2);
      targetScore = MODE === 'plinko' ? (200 + level * 100) : (320 + level * 150);

      if (MODE === 'pinball') {
        ballsLeft = 3;
        const rng = mulberry32(hashStr(cfg.id + '_L' + level));
        const count = Math.min(7, 4 + Math.floor(level / 2));
        for (let i = 0; i < count; i++) {
          bumpers.push({
            x: 54 + (i % 3) * ((W - 108) / 2) + (Math.floor(i / 3) % 2) * 24,
            y: 72 + Math.floor(i / 3) * 76 + rng() * 16,
            r: 16, static: true, hitFlash: 0, pts: 40 + (i % 2) * 20
          });
        }
        spawnPinball();
        api.onGoal(`اجمع ${targetScore} نقطة — المستوى ${level}/10`);
      } else if (MODE === 'plinko') {
        ballsLeft = 7 + Math.floor(level / 2);
        const rows = 7;
        for (let r = 0; r < rows; r++) {
          const cols = 5 + (r % 2);
          for (let c = 0; c < cols; c++) {
            const spacing = (W - 60) / (cols - 1);
            bumpers.push({ x: 30 + c * spacing, y: 74 + r * 42, r: 5.5, static: true, hitFlash: 0, pts: 5 });
          }
        }
        api.onGoal(`اجمع ${targetScore} نقطة بـ ${ballsLeft} كرات`);
      } else if (MODE === 'peggle') {
        ballsLeft = 6 + Math.floor(level / 3);
        const rng = mulberry32(hashStr(cfg.id + '_L' + level));
        const orangeNeed = Math.min(12, 5 + level);
        for (let i = 0; i < 20; i++) {
          bumpers.push({
            x: 34 + (i % 5) * ((W - 68) / 4) + (Math.floor(i / 5) % 2 ? 12 : -12),
            y: 110 + Math.floor(i / 5) * 58 + (rng() - 0.5) * 16,
            r: 9, static: true, orange: i < orangeNeed, alive: true, hitFlash: 0
          });
        }
        api.onGoal(`اكسر كل الكرات البرتقالية (${orangeNeed})`);
      } else {
        // Ballz stream breaker
        ballsLeft = 10;
        spawnBallzRow();
        spawnBallzRow();
        api.onGoal(`دمّر ${4 + level} موجات من الكتل`);
      }

      api.onScore(0);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }

    function spawnPinball() {
      balls = [{ x: W - 28, y: H * 0.42, vx: -130 - Math.random() * 80, vy: -260, r: 8.5 }];
    }

    function spawnBallzRow() {
      waveRows++;
      bricks.forEach(b => { b.y += 38; });
      const cols = 6, pad = 8, gap = 5, bw = (W - pad * 2 - gap * (cols - 1)) / cols;
      for (let c = 0; c < cols; c++) {
        if (Math.random() < 0.62) {
          bricks.push({ x: pad + c * (bw + gap), y: 42, w: bw, h: 30, hp: Math.max(2, waveRows + level) });
        }
      }
    }

    function win(stars = 3) {
      running = false;
      SFX.win();
      api.onLevelComplete(level, score, stars);
      overlay.show({
        title: `فوز رائع! المستوى ${level}`,
        scoreText: `النقاط: ${score}`,
        stars,
        buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
        onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
        secondaryText: 'إعادة',
        onSecondary: buildLevel
      });
    }

    function lose() {
      running = false;
      SFX.gameover();
      api.onGameOver(score);
      overlay.show({ title: 'انتهت المحاولات!', scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
    }

    function update(dt) {
      fx.update(dt);
      bumpers.forEach(bp => { if (bp.hitFlash > 0) bp.hitFlash = Math.max(0, bp.hitFlash - dt * 4); });

      if (MODE === 'pinball') {
        const lUp = flipL || keys.left, rUp = flipR || keys.right;
        const prevL = flipLAng, prevR = flipRAng;
        flipLAng += ((lUp ? -0.52 : 0.45) - flipLAng) * Math.min(1, dt * 22);
        flipRAng += ((rUp ? 0.52 : -0.45) - flipRAng) * Math.min(1, dt * 22);
        const lVelY = (flipLAng - prevL) * 420;
        const rVelY = (flipRAng - prevR) * 420;

        const pivL = { x: W * 0.24, y: H - 56 }, len = W * 0.23;
        const tipL = { x: pivL.x + Math.cos(flipLAng) * len, y: pivL.y + Math.sin(flipLAng) * len };
        const pivR = { x: W * 0.76, y: H - 56 };
        const tipR = { x: pivR.x - Math.cos(flipRAng) * len, y: pivR.y - Math.sin(flipRAng) * len };

        const steps = 4, sdt = dt / steps;
        for (let s = 0; s < steps; s++) {
          balls.forEach(b => {
            b.vy += 490 * sdt;
            b.x += b.vx * sdt; b.y += b.vy * sdt;
            if (b.x - b.r < 12) { b.x = 12 + b.r; b.vx = Math.abs(b.vx) * 0.88; SFX.bounce(); }
            if (b.x + b.r > W - 12) { b.x = W - 12 - b.r; b.vx = -Math.abs(b.vx) * 0.88; SFX.bounce(); }
            if (b.y - b.r < 12) { b.y = 12 + b.r; b.vy = Math.abs(b.vy) * 0.88; SFX.bounce(); }

            // Side drain rails directing ball toward flippers
            Phys.resolveCircleSegment(b, 12, H - 102, pivL.x, pivL.y, 0.8);
            Phys.resolveCircleSegment(b, W - 12, H - 102, pivR.x, pivR.y, 0.8);

            // Flippers
            if (Phys.resolveCircleSegment(b, pivL.x, pivL.y, tipL.x, tipL.y, 0.95, 0, lVelY)) {
              if (lUp) b.vy = Math.min(b.vy, -460);
              SFX.bounce();
            }
            if (Phys.resolveCircleSegment(b, pivR.x, pivR.y, tipR.x, tipR.y, 0.95, 0, -rVelY)) {
              if (rUp) b.vy = Math.min(b.vy, -460);
              SFX.bounce();
            }

            // Bumpers
            bumpers.forEach(bp => {
              if (Phys.resolveCircleCircle(b, bp, 1.18)) {
                bp.hitFlash = 1;
                score += bp.pts;
                api.onScore(score);
                SFX.pop(); haptic(8);
                fx.burst(bp.x, bp.y, '#fbbf24', 7, 100);
                fx.popup(bp.x, bp.y - 12, `+${bp.pts}`, '#fbbf24');
              }
            });
          });
        }

        if (score >= targetScore) { win(ballsLeft >= 3 ? 3 : (ballsLeft === 2 ? 2 : 1)); return; }
        for (let i = balls.length - 1; i >= 0; i--) {
          if (balls[i].y > H + 20) balls.splice(i, 1);
        }
        if (balls.length === 0) {
          ballsLeft--;
          SFX.hit();
          if (ballsLeft <= 0) { lose(); return; }
          spawnPinball();
        }
      } else if (MODE === 'plinko') {
        const mults = [15, 40, 80, 140, 80, 40, 15];
        const bucketW = W / mults.length;
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i];
          b.vy += 520 * dt;
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x - b.r < 8) { b.x = 8 + b.r; b.vx = Math.abs(b.vx) * 0.7; }
          if (b.x + b.r > W - 8) { b.x = W - 8 - b.r; b.vx = -Math.abs(b.vx) * 0.7; }
          bumpers.forEach(bp => {
            if (Phys.resolveCircleCircle(b, bp, 0.72)) {
              b.vx += (Math.random() - 0.5) * 45;
              bp.hitFlash = 1;
              SFX.tap();
            }
          });
          if (b.y > H - 30) {
            const idx = Phys.clamp(Math.floor(b.x / bucketW), 0, mults.length - 1);
            const pts = mults[idx];
            score += pts;
            api.onScore(score);
            SFX.score();
            fx.burst(b.x, H - 26, '#fbbf24', 12);
            fx.popup(b.x, H - 34, `+${pts}`, '#fbbf24');
            balls.splice(i, 1);
            if (score >= targetScore) { win(ballsLeft >= 2 ? 3 : 2); return; }
            if (ballsLeft <= 0 && balls.length === 0) { lose(); return; }
          }
        }
      } else if (MODE === 'peggle') {
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i];
          b.vy += 480 * dt;
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x - b.r < 8) { b.x = 8 + b.r; b.vx = Math.abs(b.vx) * 0.85; }
          if (b.x + b.r > W - 8) { b.x = W - 8 - b.r; b.vx = -Math.abs(b.vx) * 0.85; }
          if (b.y - b.r < 8) { b.y = 8 + b.r; b.vy = Math.abs(b.vy) * 0.85; }
          bumpers.forEach(bp => {
            if (!bp.alive) return;
            if (Phys.resolveCircleCircle(b, bp, 0.88)) {
              bp.alive = false;
              const pts = bp.orange ? 80 : 25;
              score += pts;
              api.onScore(score);
              SFX[bp.orange ? 'score' : 'pop']();
              fx.burst(bp.x, bp.y, bp.orange ? '#f97316' : '#38bdf8', 10);
            }
          });
          if (b.y > H + 20) balls.splice(i, 1);
        }
        const remOrange = bumpers.filter(bp => bp.orange && bp.alive).length;
        if (remOrange === 0) { win(ballsLeft >= 2 ? 3 : 2); return; }
        if (ballsLeft <= 0 && balls.length === 0) { lose(); return; }
      } else {
        // Ballz stream breaker
        if (streamQueue > 0) {
          streamTimer -= dt;
          if (streamTimer <= 0) {
            streamTimer = 0.08;
            streamQueue--;
            balls.push({ x: W / 2, y: H - 24, vx: streamDir.x * 460, vy: streamDir.y * 460, r: 6 });
          }
        }
        for (let bi = balls.length - 1; bi >= 0; bi--) {
          const b = balls[bi];
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x - b.r < 4) { b.x = 4 + b.r; b.vx = Math.abs(b.vx); }
          if (b.x + b.r > W - 4) { b.x = W - 4 - b.r; b.vx = -Math.abs(b.vx); }
          if (b.y - b.r < 4) { b.y = 4 + b.r; b.vy = Math.abs(b.vy); }
          for (let j = bricks.length - 1; j >= 0; j--) {
            if (Phys.resolveCircleRect(b, bricks[j], 1.0)) {
              bricks[j].hp--;
              score += 5;
              api.onScore(score);
              SFX.tap();
              if (bricks[j].hp <= 0) {
                fx.burst(bricks[j].x + bricks[j].w / 2, bricks[j].y + 15, PAL[2], 8);
                bricks.splice(j, 1);
              }
              break;
            }
          }
          if (b.y > H + 10) balls.splice(bi, 1);
        }
        if (streamQueue === 0 && balls.length === 0 && bricks.some(b => b.y > 0) && waveRows > 0 && aiming === false && streamDir.fired) {
          streamDir.fired = false;
          ballCount++;
          if (waveRows >= 4 + level && bricks.length === 0) { win(3); return; }
          if (waveRows < 4 + level) spawnBallzRow();
          if (bricks.some(b => b.y + b.h >= H - 42)) { lose(); return; }
          if (waveRows >= 4 + level && bricks.length === 0) { win(3); return; }
        }
      }
    }

    function draw() {
      const grd = ctx.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, PAL[0]); grd.addColorStop(1, PAL[1]);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);

      if (MODE === 'pinball') {
        const pivL = { x: W * 0.24, y: H - 56 }, len = W * 0.23;
        const tipL = { x: pivL.x + Math.cos(flipLAng) * len, y: pivL.y + Math.sin(flipLAng) * len };
        const pivR = { x: W * 0.76, y: H - 56 };
        const tipR = { x: pivR.x - Math.cos(flipRAng) * len, y: pivR.y - Math.sin(flipRAng) * len };

        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(12, H - 102); ctx.lineTo(pivL.x, pivL.y); ctx.moveTo(W - 12, H - 102); ctx.lineTo(pivR.x, pivR.y); ctx.stroke();

        ctx.strokeStyle = PAL[2]; ctx.lineWidth = 10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(pivL.x, pivL.y); ctx.lineTo(tipL.x, tipL.y); ctx.moveTo(pivR.x, pivR.y); ctx.lineTo(tipR.x, tipR.y); ctx.stroke();

        bumpers.forEach(bp => {
          ctx.fillStyle = bp.hitFlash > 0 ? '#ffffff' : PAL[3];
          ctx.beginPath(); ctx.arc(bp.x, bp.y, bp.r + bp.hitFlash * 3, 0, Math.PI * 2); ctx.fill();
        });
      } else if (MODE === 'plinko') {
        const mults = [15, 40, 80, 140, 80, 40, 15];
        const bw = W / mults.length;
        mults.forEach((m, i) => {
          ctx.fillStyle = m >= 100 ? '#f59e0b' : (m >= 80 ? '#10b981' : '#334155');
          ctx.fillRect(i * bw + 2, H - 30, bw - 4, 26);
          ctx.fillStyle = '#ffffff'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center';
          ctx.fillText(String(m), i * bw + bw / 2, H - 13);
        });
        bumpers.forEach(bp => {
          ctx.fillStyle = bp.hitFlash > 0 ? '#fbbf24' : '#cbd5e1';
          ctx.beginPath(); ctx.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(aimX, 34, 8, 0, Math.PI * 2); ctx.fill();
      } else if (MODE === 'peggle') {
        bumpers.forEach(bp => {
          if (!bp.alive) return;
          ctx.fillStyle = bp.orange ? '#f97316' : '#38bdf8';
          ctx.beginPath(); ctx.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2); ctx.fill();
        });
        if (aiming) {
          ctx.strokeStyle = '#fbbf24'; ctx.setLineDash([5, 5]); ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(W / 2, 26); ctx.lineTo(aimX, aimY); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(W / 2, 26, 10, 0, Math.PI * 2); ctx.fill();
      } else {
        // Ballz
        bricks.forEach(br => {
          ctx.fillStyle = br.hp > 6 ? '#ef4444' : (br.hp > 3 ? '#f59e0b' : '#10b981');
          ctx.beginPath(); ctx.roundRect(br.x, br.y, br.w, br.h, 5); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
          ctx.fillText(String(br.hp), br.x + br.w / 2, br.y + 19);
        });
        if (aiming && balls.length === 0) {
          ctx.strokeStyle = '#fbbf24'; ctx.setLineDash([5, 5]); ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(W / 2, H - 24); ctx.lineTo(aimX, Math.min(H - 50, aimY)); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(W / 2, H - 24, 8, 0, Math.PI * 2); ctx.fill();
      }

      balls.forEach(b => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      });

      ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 12px Tajawal, system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(MODE === 'ballz' ? `الكرات: ${ballCount}` : `الكرات: ${ballsLeft}`, 12, 20);
      ctx.textAlign = 'right';
      ctx.fillText(MODE === 'peggle' ? `البرتقالي: ${bumpers.filter(b => b.orange && b.alive).length}` : `الهدف: ${targetScore}`, W - 12, 20);
      fx.draw(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function toCanvas(e) { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }
    function onDown(e) {
      if (e.target.closest('button') || !running || paused) return;
      const p = toCanvas(e);
      if (MODE === 'plinko') {
        if (ballsLeft <= 0) return;
        aimX = Phys.clamp(p.x, 24, W - 24);
        ballsLeft--;
        balls.push({ x: aimX, y: 34, vx: (Math.random() - 0.5) * 28, vy: 10, r: 7.5 });
        SFX.shoot(); haptic(8);
      } else if (MODE === 'peggle') {
        if (balls.length > 0 || ballsLeft <= 0) return;
        aiming = true; aimX = p.x; aimY = p.y;
      } else if (MODE === 'ballz') {
        if (balls.length > 0 || streamQueue > 0) return;
        aiming = true; aimX = p.x; aimY = p.y;
      } else if (MODE === 'pinball') {
        if (p.x < W / 2) flipL = true; else flipR = true;
        SFX.tap();
      }
    }
    function onMove(e) {
      const p = toCanvas(e);
      if (MODE === 'plinko') aimX = Phys.clamp(p.x, 24, W - 24);
      if (aiming) { aimX = p.x; aimY = p.y; }
    }
    function onUp() {
      if (MODE === 'pinball') { flipL = false; flipR = false; }
      if (!aiming) return;
      aiming = false;
      if (MODE === 'peggle' && ballsLeft > 0) {
        ballsLeft--;
        const ang = Math.atan2(Math.max(40, aimY - 26), aimX - W / 2);
        balls.push({ x: W / 2, y: 26, vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440, r: 7.5 });
        SFX.shoot();
      } else if (MODE === 'ballz') {
        const dy = Math.min(-35, aimY - (H - 24));
        const dx = aimX - W / 2;
        const d = Math.hypot(dx, dy) || 1;
        streamDir = { x: dx / d, y: dy / d, fired: true };
        streamQueue = ballCount;
        streamTimer = 0;
        SFX.shoot();
      }
    }
    function onKD(e) { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true; }
    function onKU(e) { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false; }

    frame.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    buildLevel();
    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() {
        running = false; cancelAnimationFrame(raf);
        frame.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
      }
    };
  });

  /* ===================================================================
   * ENGINE 9: STACK / PENDULUM CRANE / STICK BRIDGE / BALANCE BEAM
   * =================================================================== */
  registerEngine('stack', function (container, api, cfg, level) {
    const MODE = cfg.mode || 'tower'; // 'tower' | 'crane' | 'bridge' | 'balance'
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 370, MODE === 'balance' ? 0.50 : 0.56, 445);
    const fx = createFX();
    const PAL = cfg.palette || ['#0f172a', '#1e293b', '#38bdf8', '#f59e0b'];
    const GOAL = MODE === 'balance' ? (16 + level * 3) : (8 + level * 2);

    let tiltL = false, tiltR = false;
    if (MODE === 'balance') {
      const controls = document.createElement('div');
      controls.dir = 'ltr';
      controls.className = 'grid grid-cols-2 gap-2.5 w-full select-none';
      controls.style.maxWidth = W + 'px';
      controls.innerHTML = `
        <button type="button" data-t="l" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] font-bold text-sm text-[var(--foreground)]">◀ ميل يسار</button>
        <button type="button" data-t="r" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] font-bold text-sm text-[var(--foreground)]">ميل يمين ▶</button>
      `;
      wrap.appendChild(controls);
      const bind = (s, fn) => {
        const b = controls.querySelector(s);
        b.addEventListener('pointerdown', e => { e.preventDefault(); fn(true); });
        b.addEventListener('pointerup', () => fn(false));
        b.addEventListener('pointerleave', () => fn(false));
        b.addEventListener('pointercancel', () => fn(false));
      };
      bind('[data-t="l"]', v => { tiltL = v; });
      bind('[data-t="r"]', v => { tiltR = v; });
    }

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, floors = 0, stack = [], falling = [], current = null;
    // Bridge state
    let pillars = [], pIdx = 0, bridgeLen = 0, growing = false, bridgeAng = 0, bridgePhase = 'idle', heroX = 0;
    // Balance beam state
    let beamAng = 0, balBall = { pos: 0, vel: 0 }, balStar = 40;
    const keys = { left: false, right: false };

    function spawnFloor() {
      const top = stack[stack.length - 1];
      const spd = (110 + level * 12 + floors * 6);
      current = {
        x: 20, y: top.y - 24, w: top.w, h: 24,
        vx: spd * (floors % 2 === 0 ? 1 : -1),
        dropping: false, vy: 0, craneAng: 0
      };
    }

    function buildLevel() {
      fx.clear();
      score = 0; floors = 0; elapsed = 0;
      stack = []; falling = []; current = null;
      beamAng = 0; balBall = { pos: 0, vel: (Math.random() - 0.5) * 40 }; balStar = 55;

      if (MODE === 'bridge') {
        pillars = [{ x: 30, w: 58 }];
        let cur = 30 + 58;
        for (let i = 0; i < GOAL; i++) {
          const gap = 46 + Math.random() * 88;
          const pw = Math.max(32, 60 - level * 2);
          cur += gap;
          pillars.push({ x: cur, w: pw });
          cur += pw;
        }
        pIdx = 0; bridgeLen = 0; growing = false; bridgeAng = 0; bridgePhase = 'idle';
        heroX = pillars[0].x + pillars[0].w - 14;
        api.onGoal(`اعبر ${GOAL} جسور — المستوى ${level}/10`);
      } else if (MODE === 'balance') {
        api.onGoal(`حافظ على توازن الكرة ${GOAL} ثانية`);
      } else {
        stack = [{ x: W / 2 - 76, y: H - 38, w: 152, h: 26, color: PAL[2] }];
        spawnFloor();
        api.onGoal(`ابنِ برجاً من ${GOAL} طوابق — المستوى ${level}/10`);
      }

      api.onScore(0);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }

    function win(stars = 3) {
      running = false;
      SFX.win();
      api.onLevelComplete(level, Math.floor(score), stars);
      overlay.show({
        title: `بناء أسطوري! المستوى ${level}`,
        scoreText: `النقاط: ${Math.floor(score)}`,
        stars,
        buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
        onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
        secondaryText: 'إعادة',
        onSecondary: buildLevel
      });
    }

    function fail() {
      running = false;
      SFX.gameover(); haptic(28);
      api.onGameOver(Math.floor(score));
      overlay.show({ title: 'سقط التوازن!', scoreText: `النقاط: ${Math.floor(score)}`, buttonText: 'حاول تاني', onAction: buildLevel });
    }

    function dropTowerBlock() {
      if (!current || !running || paused) return;
      if (MODE === 'crane' && !current.dropping) {
        current.dropping = true; current.vy = 40;
        SFX.tap();
        return;
      }
      const top = stack[stack.length - 1];
      const left = Math.max(current.x, top.x);
      const right = Math.min(current.x + current.w, top.x + top.w);
      const overlap = right - left;
      if (overlap <= 4) {
        falling.push({ x: current.x, y: current.y, w: current.w, h: current.h, vy: 20, rot: 0, vr: 2 });
        current = null;
        fail();
        return;
      }
      const perfect = Math.abs(current.x - top.x) < 7;
      const newW = perfect ? Math.min(156, top.w + 4) : overlap;
      const newX = perfect ? top.x - (newW - top.w) / 2 : left;
      if (!perfect) {
        const cutW = current.w - overlap;
        const cutX = current.x < top.x ? current.x : right;
        falling.push({ x: cutX, y: current.y, w: cutW, h: current.h, vy: 0, rot: 0, vr: current.x < top.x ? -2.2 : 2.2 });
      }
      const cols = [PAL[2], PAL[3], '#10b981', '#fb7185', '#38bdf8'];
      stack.push({ x: newX, y: top.y - 24, w: newW, h: 24, color: cols[floors % cols.length] });
      floors++;
      score += perfect ? 80 : 40;
      api.onScore(score);
      SFX[perfect ? 'powerup' : 'score']();
      haptic(perfect ? 14 : 7);
      if (perfect) fx.popup(W / 2, top.y - 34, 'ممتاز! +80', '#fbbf24');
      fx.burst(newX + newW / 2, top.y - 24, PAL[2], 8);
      if (floors >= GOAL) { win(3); return; }
      spawnFloor();
    }

    function update(dt) {
      elapsed += dt;
      fx.update(dt);

      if (MODE === 'balance') {
        const tl = tiltL || keys.left, tr = tiltR || keys.right;
        if (tl) beamAng -= 1.25 * dt;
        if (tr) beamAng += 1.25 * dt;
        if (!tl && !tr) beamAng *= Math.pow(0.92, dt * 60);
        beamAng = Phys.clamp(beamAng, -0.45, 0.45);
        // Ball rolls along inclined plane with real sin(theta) gravity + gentle wind wobble
        const gAcc = Math.sin(beamAng) * 440 + Math.sin(elapsed * (1.5 + level * 0.2)) * (18 + level * 4);
        balBall.vel = (balBall.vel + gAcc * dt) * Math.pow(0.992, dt * 60);
        balBall.pos += balBall.vel * dt;
        score += dt * 15;
        if (Math.abs(balBall.pos - balStar) < 18) {
          score += 50;
          SFX.score();
          fx.popup(W / 2 + balStar, H * 0.56 - 24, '+50', '#fbbf24');
          balStar = (Math.random() - 0.5) * 180;
        }
        api.onScore(Math.floor(score));
        if (Math.abs(balBall.pos) > 122) { fail(); return; }
        if (elapsed >= GOAL) { win(3); return; }
      } else if (MODE === 'bridge') {
        if (bridgePhase === 'idle' && growing) {
          bridgeLen += (170 + level * 10) * dt;
        } else if (bridgePhase === 'fall') {
          bridgeAng += 4.2 * dt;
          if (bridgeAng >= Math.PI / 2) {
            bridgeAng = Math.PI / 2;
            bridgePhase = 'walk';
          }
        } else if (bridgePhase === 'walk') {
          const curP = pillars[pIdx];
          const tipX = curP.x + curP.w + bridgeLen;
          const nextP = pillars[pIdx + 1];
          const ok = tipX >= nextP.x && tipX <= nextP.x + nextP.w;
          const stopX = ok ? (nextP.x + nextP.w - 14) : tipX + 10;
          heroX += 180 * dt;
          if (heroX >= stopX) {
            if (!ok) { fail(); return; }
            pIdx++;
            floors++;
            score += 75;
            api.onScore(score);
            SFX.score();
            bridgeLen = 0; bridgeAng = 0; bridgePhase = 'idle';
            if (pIdx >= pillars.length - 1) { win(3); return; }
          }
        }
      } else {
        // Tower / Crane
        if (current) {
          if (MODE === 'crane' && !current.dropping) {
            const amp = W * 0.34;
            current.x = W / 2 - current.w / 2 + Math.sin(elapsed * (2.0 + level * 0.18)) * amp;
            current.y = stack[stack.length - 1].y - 96;
          } else if (MODE === 'crane' && current.dropping) {
            current.vy += 880 * dt;
            current.y += current.vy * dt;
            if (current.y >= stack[stack.length - 1].y - 24) {
              current.y = stack[stack.length - 1].y - 24;
              current.dropping = false;
              dropTowerBlock();
            }
          } else {
            current.x += current.vx * dt;
            if (current.x < 10) { current.x = 10; current.vx = Math.abs(current.vx); }
            if (current.x + current.w > W - 10) { current.x = W - 10 - current.w; current.vx = -Math.abs(current.vx); }
          }
        }
        falling.forEach(f => { f.vy += 650 * dt; f.y += f.vy * dt; f.rot += f.vr * dt; });
      }
    }

    function draw() {
      const grd = ctx.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, PAL[0]); grd.addColorStop(1, PAL[1]);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);

      if (MODE === 'balance') {
        const cx = W / 2, cy = H * 0.58;
        ctx.fillStyle = '#334155';
        ctx.beginPath(); ctx.moveTo(cx, cy + 8); ctx.lineTo(cx - 22, cy + 54); ctx.lineTo(cx + 22, cy + 54); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(beamAng);
        ctx.fillStyle = PAL[2]; ctx.beginPath(); ctx.roundRect(-122, -7, 244, 14, 7); ctx.fill();
        ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(balStar, -16, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(balBall.pos, -18, 11, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px Tajawal, system-ui'; ctx.textAlign = 'left';
        ctx.fillText(`المتبقي: ${Math.max(0, Math.ceil(GOAL - elapsed))}ث`, 12, 22);
      } else if (MODE === 'bridge') {
        const camX = pillars[pIdx].x - 32;
        ctx.save(); ctx.translate(-camX, 0);
        pillars.forEach((p, idx) => {
          ctx.fillStyle = idx === pillars.length - 1 ? '#fbbf24' : '#1e293b';
          ctx.fillRect(p.x, H - 110, p.w, 110);
          ctx.fillStyle = PAL[2]; ctx.fillRect(p.x, H - 110, p.w, 6);
        });
        // Growing/falling bridge
        const p = pillars[pIdx];
        ctx.save(); ctx.translate(p.x + p.w, H - 110); ctx.rotate(bridgeAng);
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(-3, -bridgeLen, 6, bridgeLen);
        ctx.restore();
        // Hero
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(heroX, H - 122, 11, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px Tajawal, system-ui'; ctx.textAlign = 'left';
        ctx.fillText(`الجسر: ${pIdx}/${GOAL}`, 12, 22);
      } else {
        const camOffset = Math.max(0, (H - 160) - stack[stack.length - 1].y);
        ctx.save(); ctx.translate(0, camOffset);
        stack.forEach(b => {
          ctx.fillStyle = b.color;
          ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 4); ctx.fill();
        });
        if (current) {
          if (MODE === 'crane' && !current.dropping) {
            ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(W / 2, current.y - 80); ctx.lineTo(current.x + current.w / 2, current.y); ctx.stroke();
          }
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.roundRect(current.x, current.y, current.w, current.h, 4); ctx.fill();
        }
        falling.forEach(f => {
          ctx.save(); ctx.translate(f.x + f.w / 2, f.y + f.h / 2); ctx.rotate(f.rot);
          ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h);
          ctx.restore();
        });
        ctx.restore();
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px Tajawal, system-ui'; ctx.textAlign = 'left';
        ctx.fillText(`الطوابق: ${floors}/${GOAL}`, 12, 22);
      }
      fx.draw(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function onDown(e) {
      if (e.target.closest('button') || !running || paused) return;
      if (MODE === 'bridge') {
        if (bridgePhase === 'idle') growing = true;
      } else if (MODE !== 'balance') {
        dropTowerBlock();
      }
    }
    function onUp() {
      if (MODE === 'bridge' && growing) {
        growing = false;
        bridgePhase = 'fall';
        SFX.tap();
      }
    }
    function onKD(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
      if (e.code === 'Space' && (MODE === 'tower' || MODE === 'crane')) { e.preventDefault(); dropTowerBlock(); }
    }
    function onKU(e) { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false; }

    frame.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    buildLevel();
    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() {
        running = false; cancelAnimationFrame(raf);
        frame.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
      }
    };
  });

  /* ===================================================================
   * ENGINE 11: RACING (Highway/Desert/Police/Boat + Hill-Climb Physics)
   * =================================================================== */
  registerEngine('racing', function (container, api, cfg, level) {
    const MODE = cfg.mode || 'highway'; // 'highway' | 'hillclimb'
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 370, 0.49, 415);
    const fx = createFX();
    const PAL = cfg.palette || ['#111827', '#1e293b', '#38bdf8', '#f59e0b'];
    const GOAL_DIST = 900 + level * 280;

    let ctrlL = false, ctrlR = false;
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'grid grid-cols-2 gap-2.5 w-full select-none';
    controls.style.maxWidth = W + 'px';
    controls.innerHTML = MODE === 'hillclimb'
      ? `<button type="button" data-r="l" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] font-bold text-sm text-[var(--foreground)]">فرامل ◀</button>
         <button type="button" data-r="r" class="btn-tactile h-12 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] font-bold text-sm">بنزين ▶</button>`
      : `<button type="button" data-r="l" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] font-bold text-sm text-[var(--foreground)]">◀ يسار</button>
         <button type="button" data-r="r" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] font-bold text-sm text-[var(--foreground)]">يمين ▶</button>`;
    wrap.appendChild(controls);
    const bind = (s, fn) => {
      const b = controls.querySelector(s);
      b.addEventListener('pointerdown', e => { e.preventDefault(); fn(true); });
      b.addEventListener('pointerup', () => fn(false));
      b.addEventListener('pointerleave', () => fn(false));
      b.addEventListener('pointercancel', () => fn(false));
    };
    bind('[data-r="l"]', v => { ctrlL = v; });
    bind('[data-r="r"]', v => { ctrlR = v; });

    let raf = 0, running = true, paused = false, lastTs = 0;
    let score = 0, dist = 0, lives = 3, invuln = 0, nitro = 0, roadScroll = 0;
    let car = { x: W / 2, vx: 0, y: H - 64, w: 26, h: 42 };
    let targetX = W / 2, dragging = false, dragX0 = 0, carX0 = W / 2;
    let rivals = [], pickups = [], spawnT = 0.8;
    // Hill climb bike
    let bike = { x: 60, y: 200, vx: 0, vy: 0, ang: 0, fuel: 100 };
    const keys = { left: false, right: false };

    function hillY(x) {
      return H * 0.64 + Math.sin(x * 0.011) * (32 + level * 3) + Math.sin(x * 0.027) * 18;
    }

    function buildLevel() {
      fx.clear();
      score = 0; dist = 0; lives = 3; invuln = 0; nitro = 0; roadScroll = 0;
      car = { x: W / 2, vx: 0, y: H - 64, w: 26, h: 42 };
      targetX = W / 2;
      rivals = []; pickups = []; spawnT = 0.8;
      bike = { x: 60, y: hillY(60) - 18, vx: 0, vy: 0, ang: 0, fuel: 100 };
      if (MODE === 'hillclimb') {
        for (let fxPos = 320; fxPos < GOAL_DIST + 200; fxPos += 280) {
          pickups.push({ x: fxPos, y: hillY(fxPos) - 18, taken: false });
        }
      }
      api.onScore(0);
      api.onGoal(`صل لخط النهاية (${GOAL_DIST}م) — المستوى ${level}/10`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }

    function win() {
      running = false;
      const finalScore = Math.floor(score) + lives * 100;
      api.onScore(finalScore);
      SFX.win();
      api.onLevelComplete(level, finalScore, lives >= 3 ? 3 : (lives === 2 ? 2 : 1));
      overlay.show({
        title: `خط النهاية! المستوى ${level}`,
        scoreText: `النقاط: ${finalScore}`,
        stars: lives >= 3 ? 3 : (lives === 2 ? 2 : 1),
        buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
        onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
        secondaryText: 'إعادة',
        onSecondary: buildLevel
      });
    }

    function fail(msg = 'تحطمت السيارة!') {
      running = false;
      SFX.gameover(); haptic(28);
      api.onGameOver(Math.floor(score));
      overlay.show({ title: msg, scoreText: `النقاط: ${Math.floor(score)}`, buttonText: 'حاول تاني', onAction: buildLevel });
    }

    function update(dt) {
      fx.update(dt);
      const l = ctrlL || keys.left, r = ctrlR || keys.right;

      if (MODE === 'hillclimb') {
        if (r && bike.fuel > 0) { bike.vx = Math.min(280, bike.vx + 260 * dt); bike.fuel -= 7.5 * dt; }
        else if (l) { bike.vx = Math.max(-90, bike.vx - 280 * dt); }
        else { bike.vx *= Math.pow(0.97, dt * 60); }
        bike.fuel -= 1.8 * dt;
        bike.x = Math.max(20, bike.x + bike.vx * dt);
        const gy = hillY(bike.x) - 16;
        const slope = Math.atan2(hillY(bike.x + 12) - hillY(bike.x - 12), 24);
        bike.vy += 600 * dt;
        bike.y += bike.vy * dt;
        if (bike.y >= gy) {
          bike.y = gy;
          bike.vy = 0;
          bike.ang += (slope - bike.ang) * Math.min(1, dt * 12);
          bike.vx -= Math.sin(slope) * 140 * dt;
        }
        dist = Math.max(dist, Math.floor(bike.x - 60));
        score = dist;
        pickups.forEach(pk => {
          if (!pk.taken && Phys.dist(bike.x, bike.y, pk.x, pk.y) < 28) {
            pk.taken = true;
            bike.fuel = Math.min(100, bike.fuel + 38);
            score += 50;
            SFX.powerup();
            fx.popup(W * 0.35, bike.y - 24, 'وقود +38%', '#10b981');
          }
        });
        api.onScore(Math.floor(score));
        if (bike.fuel <= 0) { fail('نفد الوقود!'); return; }
        if (dist >= GOAL_DIST) { win(); return; }
        return;
      }

      // Highway / Desert / Police / Boat mode
      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (nitro > 0) nitro = Math.max(0, nitro - dt);
      const speed = (175 + level * 14) * (nitro > 0 ? 1.55 : 1);
      dist += speed * dt * 0.32;
      score += speed * dt * 0.25;
      roadScroll = (roadScroll + speed * dt) % 44;

      const roadL = 44, roadR = W - 44;
      if (l && !r) targetX = car.x - 270 * dt;
      if (r && !l) targetX = car.x + 270 * dt;
      targetX = Phys.clamp(targetX, roadL + 16, roadR - 16);
      car.vx = Phys.clamp((targetX - car.x) * 8, -260, 260);
      car.x = Phys.clamp(car.x + car.vx * dt, roadL + 16, roadR - 16);

      spawnT -= dt;
      if (spawnT <= 0) {
        const lanes = 4;
        const laneW = (roadR - roadL) / lanes;
        const lane = Math.floor(Math.random() * lanes);
        const rx = roadL + laneW * (lane + 0.5);
        if (Math.random() < 0.24) {
          pickups.push({ x: rx, y: -24, r: 11, type: Math.random() < 0.6 ? 'nitro' : 'coin' });
        } else {
          rivals.push({ x: rx, y: -44, w: 26, h: 40, vy: speed * (0.48 + Math.random() * 0.22), color: Math.random() < 0.5 ? '#ef4444' : '#f59e0b' });
        }
        spawnT = Math.max(0.46, 0.96 - level * 0.045);
      }

      for (let i = rivals.length - 1; i >= 0; i--) {
        const rv = rivals[i];
        rv.y += rv.vy * dt;
        if (invuln <= 0 && Math.abs(rv.x - car.x) < 22 && Math.abs(rv.y - car.y) < 34) {
          lives--;
          invuln = 1.4;
          SFX.hit(); haptic(24);
          fx.shake(8);
          fx.burst(car.x, car.y, '#ef4444', 14);
          rivals.splice(i, 1);
          if (lives <= 0) { fail(); return; }
          continue;
        }
        if (rv.y > H + 50) rivals.splice(i, 1);
      }

      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.y += speed * 0.62 * dt;
        if (Phys.dist(p.x, p.y, car.x, car.y) < 24) {
          if (p.type === 'nitro') { nitro = 3.2; score += 40; SFX.powerup(); fx.popup(car.x, car.y - 26, 'نيترو!', '#38bdf8'); }
          else { score += 50; SFX.score(); fx.popup(car.x, car.y - 26, '+50', '#fbbf24'); }
          pickups.splice(i, 1);
          continue;
        }
        if (p.y > H + 30) pickups.splice(i, 1);
      }

      api.onScore(Math.floor(score));
      if (dist >= GOAL_DIST) win();
    }

    function draw() {
      fx.beginShake(ctx);
      ctx.fillStyle = PAL[0];
      ctx.fillRect(0, 0, W, H);

      if (MODE === 'hillclimb') {
        const camX = bike.x - W * 0.3;
        ctx.save(); ctx.translate(-camX, 0);
        // Terrain fill
        ctx.fillStyle = PAL[3];
        ctx.beginPath();
        ctx.moveTo(camX - 20, H);
        for (let x = Math.floor(camX) - 20; x <= camX + W + 40; x += 12) {
          ctx.lineTo(x, hillY(x));
        }
        ctx.lineTo(camX + W + 40, H);
        ctx.closePath();
        ctx.fill();
        // Fuel cans
        pickups.forEach(pk => {
          if (pk.taken) return;
          ctx.fillStyle = '#ef4444'; ctx.fillRect(pk.x - 9, pk.y - 11, 18, 20);
          ctx.fillStyle = '#ffffff'; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText('F', pk.x, pk.y + 3);
        });
        // Bike
        ctx.save(); ctx.translate(bike.x, bike.y); ctx.rotate(bike.ang);
        ctx.fillStyle = PAL[2]; ctx.beginPath(); ctx.roundRect(-18, -10, 36, 14, 5); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-11, 8, 8, 0, Math.PI * 2); ctx.arc(11, 8, 8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.restore();

        // Fuel bar
        ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(12, 10, 110, 9);
        ctx.fillStyle = bike.fuel < 25 ? '#ef4444' : '#10b981'; ctx.fillRect(12, 10, 110 * Math.max(0, bike.fuel / 100), 9);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px Tajawal, system-ui'; ctx.textAlign = 'right';
        ctx.fillText(`${dist}/${GOAL_DIST}م`, W - 12, 20);
        fx.draw(ctx); fx.endShake(ctx);
        return;
      }

      // Highway surface
      ctx.fillStyle = PAL[1];
      ctx.fillRect(42, 0, W - 84, H);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(40, 0, 4, H); ctx.fillRect(W - 44, 0, 4, H);

      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2.5;
      for (let y = -44 + roadScroll; y < H + 44; y += 44) {
        ctx.beginPath(); ctx.moveTo(W / 2, y); ctx.lineTo(W / 2, y + 20); ctx.stroke();
      }

      pickups.forEach(p => {
        ctx.fillStyle = p.type === 'nitro' ? '#38bdf8' : '#fbbf24';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      });

      rivals.forEach(rv => {
        ctx.fillStyle = rv.color;
        ctx.beginPath(); ctx.roundRect(rv.x - rv.w / 2, rv.y - rv.h / 2, rv.w, rv.h, 6); ctx.fill();
      });

      if (invuln <= 0 || Math.floor(dist) % 2 === 0) {
        ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(Phys.clamp(car.vx / 900, -0.2, 0.2));
        ctx.fillStyle = nitro > 0 ? '#38bdf8' : PAL[2];
        ctx.beginPath(); ctx.roundRect(-car.w / 2, -car.h / 2, car.w, car.h, 7); ctx.fill();
        ctx.fillStyle = '#e0f2fe'; ctx.fillRect(-9, -11, 18, 10);
        ctx.restore();
      }

      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px Tajawal, system-ui';
      ctx.textAlign = 'left'; ctx.fillText(`${Math.floor(dist)}/${GOAL_DIST}م`, 12, 22);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fb7185'; ctx.fillText('♥'.repeat(lives), W - 12, 22);
      fx.draw(ctx); fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function mapX(cx) { const r = canvas.getBoundingClientRect(); return ((cx - r.left) / r.width) * W; }
    function onDown(e) { if (e.target.closest('button') || MODE === 'hillclimb') return; dragging = true; dragX0 = mapX(e.clientX); carX0 = car.x; }
    function onMove(e) { if (!dragging) return; targetX = Phys.clamp(carX0 + (mapX(e.clientX) - dragX0) * 0.95, 58, W - 58); }
    function onUp() { dragging = false; }
    function onKD(e) { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true; }
    function onKU(e) { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false; }

    frame.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);

    buildLevel();
    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() {
        running = false; cancelAnimationFrame(raf);
        frame.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
