/* =====================================================================
 * GAME 26: بينبول القصر (Royal Pinball) — 30 Levels · 3 Palaces · True Flipper Physics
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const PALACES = [
    {
      name: 'قاعة الياقوت',
      bgTop: '#1e1b4b', bgBot: '#312e81', rail: '#f59e0b', trim: '#fde047',
      bumpA: ['#fda4af', '#e11d48', '#881337'],
      bumpB: ['#7dd3fc', '#0284c7', '#0c4a6e'],
      bumpC: ['#fcd34d', '#d97706', '#78350f']
    },
    {
      name: 'قصر الزمرد',
      bgTop: '#064e3b', bgBot: '#0f172a', rail: '#34d399', trim: '#a7f3d0',
      bumpA: ['#6ee7b7', '#059669', '#064e3b'],
      bumpB: ['#fcd34d', '#d97706', '#78350f'],
      bumpC: ['#7dd3fc', '#0284c7', '#0c4a6e']
    },
    {
      name: 'برج الكريستال',
      bgTop: '#090d1a', bgBot: '#1e293b', rail: '#38bdf8', trim: '#bae6fd',
      bumpA: ['#38bdf8', '#0284c7', '#0c4a6e'],
      bumpB: ['#e879f9', '#a21caf', '#4a044e'],
      bumpC: ['#fde047', '#eab308', '#854d0e']
    }
  ];

  registerGame('magic-pinball', function (container, api, level) {
    const { W, H, wrap, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 450);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const WCFG = PALACES[worldIdx];
    const targetScore = 780 + level * 155;

    const pad = 16;
    const playL = pad;
    const playR = W - pad;
    const playT = 44;
    const flipY = H - 62;
    const flipLen = Math.round(W * 0.215);
    const leftPivot = { x: playL + Math.round(W * 0.20), y: flipY };
    const rightPivot = { x: playR - Math.round(W * 0.20), y: flipY };

    // Static slanted guide walls & upper corner deflectors
    const walls = [
      // Upper left & right corner bevels
      { x1: playL, y1: playT + 46, x2: playL + 46, y2: playT },
      { x1: playR - 46, y1: playT, x2: playR, y2: playT + 46 },
      // Lower inlane funnel rails feeding flippers
      { x1: playL, y1: flipY - 46, x2: leftPivot.x - 4, y2: leftPivot.y - 2 },
      { x1: playR, y1: flipY - 46, x2: rightPivot.x + 4, y2: rightPivot.y - 2 },
      // Side slingshot kickers above inlanes
      { x1: playL + 18, y1: flipY - 108, x2: playL + 52, y2: flipY - 62, kicker: true },
      { x1: playR - 18, y1: flipY - 108, x2: playR - 52, y2: flipY - 62, kicker: true }
    ];

    // State
    let score = 0;
    let ballsLeft = 3;
    let combo = 0;
    let comboTimer = 0;
    let stuckTimer = 0;
    let ball = { x: W * 0.5, y: flipY - 90, vx: 0, vy: 0, r: 9.5, waiting: true, trail: [] };
    let leftPressed = false;
    let rightPressed = false;
    let leftKickT = 0;
    let rightKickT = 0;
    let leftAng = 0.44;
    let rightAng = Math.PI - 0.44;
    let leftAngVel = 0;
    let rightAngVel = 0;
    let bumpers = [];
    let targets = [];
    let timeAcc = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let raf = 0;
    let lastTs = performance.now();

    // Persistent controls bar (created once)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full flex items-center justify-center gap-2.5 px-1 select-none';
    controls.style.maxWidth = W + 'px';

    const btnLeft = document.createElement('button');
    btnLeft.type = 'button';
    btnLeft.className = 'flex-1 py-3.5 rounded-xl font-black text-base text-white bg-indigo-600 active:scale-95 transition shadow-lg touch-none';
    btnLeft.textContent = '◀ زعنفة يسار';

    const btnLaunch = document.createElement('button');
    btnLaunch.type = 'button';
    btnLaunch.className = 'px-4 py-3.5 rounded-xl font-black text-sm text-amber-950 bg-amber-400 active:scale-95 transition shadow-lg touch-none';
    btnLaunch.textContent = '🚀 إطلاق';

    const btnRight = document.createElement('button');
    btnRight.type = 'button';
    btnRight.className = 'flex-1 py-3.5 rounded-xl font-black text-base text-white bg-indigo-600 active:scale-95 transition shadow-lg touch-none';
    btnRight.textContent = 'زعنفة يمين ▶';

    controls.appendChild(btnLeft);
    controls.appendChild(btnLaunch);
    controls.appendChild(btnRight);
    wrap.appendChild(controls);

    function syncLaunchBtn() {
      if (ball.waiting) {
        btnLaunch.textContent = '🚀 إطلاق';
        btnLaunch.disabled = false;
        btnLaunch.className = 'px-4 py-3.5 rounded-xl font-black text-sm text-amber-950 bg-amber-400 active:scale-95 transition shadow-lg touch-none';
      } else {
        btnLaunch.textContent = `⚪ ×${ballsLeft}`;
        btnLaunch.disabled = true;
        btnLaunch.className = 'px-4 py-3.5 rounded-xl font-black text-sm text-slate-300 bg-slate-700 opacity-80 transition shadow touch-none';
      }
    }

    function buildTable() {
      const cx = W * 0.5;
      bumpers = [
        { x: cx - 58, y: playT + 110, baseX: cx - 58, r: 21, pal: WCFG.bumpA, pts: 45, flash: 0, moveAmp: 0, phase: 0 },
        { x: cx + 58, y: playT + 110, baseX: cx + 58, r: 21, pal: WCFG.bumpB, pts: 45, flash: 0, moveAmp: 0, phase: 1.5 },
        { x: cx, y: playT + 172, baseX: cx, r: 23, pal: WCFG.bumpC, pts: 60, flash: 0, moveAmp: worldIdx >= 1 ? 28 : 0, phase: 0.7 }
      ];
      if (worldIdx >= 1) {
        bumpers.push({ x: cx - 76, y: playT + 225, baseX: cx - 76, r: 16, pal: WCFG.bumpB, pts: 55, flash: 0, moveAmp: 0, phase: 0 });
        bumpers.push({ x: cx + 76, y: playT + 225, baseX: cx + 76, r: 16, pal: WCFG.bumpA, pts: 55, flash: 0, moveAmp: 0, phase: 0 });
      }
      if (worldIdx === 2) {
        bumpers.push({ x: cx, y: playT + 74, baseX: cx, r: 16, pal: WCFG.bumpA, pts: 75, flash: 0, moveAmp: 40, phase: 2.2 });
      }

      // Top Royal Shield Targets
      targets = [];
      const tCount = 3 + worldIdx;
      const span = playR - playL - 110;
      for (let i = 0; i < tCount; i++) {
        const tx = playL + 55 + (tCount === 1 ? span / 2 : (i / (tCount - 1)) * span);
        targets.push({ x: tx, y: playT + 20, w: 26, h: 10, hit: false });
      }
    }

    function placeBallReady() {
      ball = {
        x: playR - 22,
        y: flipY - 120,
        vx: 0,
        vy: 0,
        r: 9.5,
        waiting: true,
        trail: []
      };
      stuckTimer = 0;
      syncLaunchBtn();
    }

    function launchBall() {
      if (paused || ended || !ball.waiting) return;
      ball.waiting = false;
      ball.vx = -150 - Math.random() * 90;
      ball.vy = -560 - Math.random() * 60;
      SFX.launch();
      haptic(14);
      fx.burst(ball.x, ball.y, '#fde047', 12, 120);
      syncLaunchBtn();
    }

    function triggerLeft(down) {
      if (down && !leftPressed && !paused && !ended) {
        if (ball.waiting) launchBall();
        leftKickT = 0.14;
        SFX.tap();
        haptic(8);
      }
      leftPressed = down;
    }
    function triggerRight(down) {
      if (down && !rightPressed && !paused && !ended) {
        if (ball.waiting) launchBall();
        rightKickT = 0.14;
        SFX.tap();
        haptic(8);
      }
      rightPressed = down;
    }

    function bindFlipper(btn, fn) {
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); fn(true); });
      const stop = () => fn(false);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointercancel', stop);
      btn.addEventListener('pointerleave', stop);
    }
    bindFlipper(btnLeft, triggerLeft);
    bindFlipper(btnRight, triggerRight);
    btnLaunch.addEventListener('pointerdown', (e) => { e.preventDefault(); launchBall(); });

    // Direct canvas tap (left half = left flipper, right half = right flipper)
    const activeCanvasSide = new Map();
    canvas.addEventListener('pointerdown', (e) => {
      if (paused || ended) return;
      e.preventDefault();
      if (ball.waiting) { launchBall(); return; }
      const rect = canvas.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      const side = relX < 0.5 ? 'L' : 'R';
      activeCanvasSide.set(e.pointerId, side);
      if (side === 'L') triggerLeft(true); else triggerRight(true);
    });
    function endCanvasPointer(e) {
      const side = activeCanvasSide.get(e.pointerId);
      if (side) {
        activeCanvasSide.delete(e.pointerId);
        if (side === 'L') triggerLeft(false); else triggerRight(false);
      }
    }
    canvas.addEventListener('pointerup', endCanvasPointer);
    canvas.addEventListener('pointercancel', endCanvasPointer);

    function onKeyDown(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') triggerLeft(true);
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') triggerRight(true);
      else if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); launchBall(); }
    }
    function onKeyUp(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') triggerLeft(false);
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') triggerRight(false);
    }
    global.addEventListener('keydown', onKeyDown);
    global.addEventListener('keyup', onKeyUp);

    function updateHUD() {
      api.onScore(score);
      api.onGoal(`م ${level}/30 · ${WCFG.name} · ${score}/${targetScore}`);
    }

    function resetGame() {
      score = 0;
      ballsLeft = 3;
      combo = 0;
      comboTimer = 0;
      leftPressed = false;
      rightPressed = false;
      leftKickT = 0;
      rightKickT = 0;
      leftAng = 0.44;
      rightAng = Math.PI - 0.44;
      buildTable();
      placeBallReady();
      paused = false;
      ended = false;
      fx.clear();
      api.onPauseChange(false);
      overlay.hide();
      updateHUD();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      const stars = ballsLeft >= 3 ? 3 : ballsLeft === 2 ? 2 : 1;
      SFX.win();
      haptic(25);
      fx.burst(W * 0.5, H * 0.4, '#facc15', 28, 180);
      updateHUD();
      api.onLevelComplete(level, score, stars);
      overlay.show({
        stars,
        icon: '🔮',
        title: `فوز ملكي! (${level}/30)`,
        subtitle: `${'⭐'.repeat(stars)} · النقاط: ${score} · كرات متبقية: ${ballsLeft}`,
        buttonText: level < 30 ? 'المستوى التالي ◀' : 'إعادة اللعب',
        secondaryText: 'خريطة المستويات',
        onAction: () => { if (level < 30) api.goToLevel(level + 1); else resetGame(); },
        onSecondary: () => { api.openLevelPicker && api.openLevelPicker(); }
      });
    }

    function finishLose() {
      if (ended) return;
      ended = true;
      SFX.gameover();
      haptic(30);
      api.onGameOver(score);
      overlay.show({
        icon: '⚪',
        title: 'انتهت الكرات!',
        subtitle: `حققت ${score} من ${targetScore} نقطة`,
        buttonText: 'حاول مجدداً 🔄',
        secondaryText: 'المستويات',
        onAction: () => resetGame(),
        onSecondary: () => { api.openLevelPicker && api.openLevelPicker(); }
      });
    }

    function collideSegment(x1, y1, x2, y2, restitution, boostImpulse, extraVx, extraVy) {
      const dx = x2 - x1, dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      if (len2 < 0.001) return false;
      const t = Phys.clamp(((ball.x - x1) * dx + (ball.y - y1) * dy) / len2, 0, 1);
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;
      const ex = ball.x - cx;
      const ey = ball.y - cy;
      const d = Math.hypot(ex, ey);
      const minD = ball.r + 4.5;
      if (d > 0.0001 && d < minD) {
        const nx = ex / d, ny = ey / d;
        ball.x += nx * (minD - d);
        ball.y += ny * (minD - d);
        const vn = ball.vx * nx + ball.vy * ny;
        if (vn < 0 || boostImpulse > 0) {
          const bounce = -(1 + restitution) * Math.min(0, vn);
          ball.vx += nx * (bounce + boostImpulse) + (extraVx || 0);
          ball.vy += ny * (bounce + boostImpulse) + (extraVy || 0);
        }
        return true;
      }
      return false;
    }

    function step(dt) {
      if (paused || ended) return;
      timeAcc += dt;

      if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) combo = 0;
      }
      if (leftKickT > 0) leftKickT = Math.max(0, leftKickT - dt);
      if (rightKickT > 0) rightKickT = Math.max(0, rightKickT - dt);

      // Animate moving bumpers
      for (const b of bumpers) {
        if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);
        if (b.moveAmp > 0) {
          b.x = b.baseX + Math.sin(timeAcc * 2.1 + b.phase) * b.moveAmp;
        }
      }

      // Flipper rotation physics
      const prevL = leftAng;
      const prevR = rightAng;
      const targetL = leftPressed ? -0.48 : 0.44;
      const targetR = rightPressed ? Math.PI + 0.48 : Math.PI - 0.44;
      const swingSpeed = 24;
      leftAng += Phys.clamp(targetL - leftAng, -swingSpeed * dt, swingSpeed * dt);
      rightAng += Phys.clamp(targetR - rightAng, -swingSpeed * dt, swingSpeed * dt);
      leftAngVel = (leftAng - prevL) / dt;
      rightAngVel = (rightAng - prevR) / dt;

      if (ball.waiting) {
        fx.update(dt);
        return;
      }

      // 4 substeps for rock-solid flipper & wall physics
      const sub = 4;
      const sdt = dt / sub;
      const GRAV = 540;

      for (let s = 0; s < sub; s++) {
        ball.vy += GRAV * sdt;
        // Mild air drag + speed cap
        const spd = Math.hypot(ball.vx, ball.vy);
        if (spd > 820) {
          const k = 820 / spd;
          ball.vx *= k;
          ball.vy *= k;
        }
        ball.x += ball.vx * sdt;
        ball.y += ball.vy * sdt;

        // Outer table bounds
        if (ball.x - ball.r < playL) { ball.x = playL + ball.r; ball.vx = Math.abs(ball.vx) * 0.85; SFX.rim(); }
        if (ball.x + ball.r > playR) { ball.x = playR - ball.r; ball.vx = -Math.abs(ball.vx) * 0.85; SFX.rim(); }
        if (ball.y - ball.r < playT) { ball.y = playT + ball.r; ball.vy = Math.abs(ball.vy) * 0.85; SFX.rim(); }

        // Static walls & slingshot kickers
        for (const w of walls) {
          if (collideSegment(w.x1, w.y1, w.x2, w.y2, w.kicker ? 0.95 : 0.78, w.kicker ? 190 : 0)) {
            if (w.kicker) {
              score += 20;
              SFX.putt();
              fx.burst(ball.x, ball.y, WCFG.trim, 6, 85);
            }
          }
        }

        // Left & Right Flippers (with 140ms kick grace window for crisp arcade feel)
        const lTipX = leftPivot.x + Math.cos(leftAng) * flipLen;
        const lTipY = leftPivot.y + Math.sin(leftAng) * flipLen;
        const lSwingingUp = leftAngVel < -2 || leftKickT > 0;
        if (collideSegment(leftPivot.x, leftPivot.y, lTipX, lTipY, 0.75, lSwingingUp ? 375 : 0, lSwingingUp ? 40 : 0, lSwingingUp ? -255 : 0)) {
          if (lSwingingUp) {
            leftKickT = 0;
            SFX.launch();
            haptic(10);
            fx.burst(ball.x, ball.y, '#fde047', 7, 90);
          }
        }

        const rTipX = rightPivot.x + Math.cos(rightAng) * flipLen;
        const rTipY = rightPivot.y + Math.sin(rightAng) * flipLen;
        const rSwingingUp = rightAngVel > 2 || rightKickT > 0;
        if (collideSegment(rightPivot.x, rightPivot.y, rTipX, rTipY, 0.75, rSwingingUp ? 375 : 0, rSwingingUp ? -40 : 0, rSwingingUp ? -255 : 0)) {
          if (rSwingingUp) {
            rightKickT = 0;
            SFX.launch();
            haptic(10);
            fx.burst(ball.x, ball.y, '#fde047', 7, 90);
          }
        }

        // Crystal Pop Bumpers
        for (const b of bumpers) {
          const dx = ball.x - b.x, dy = ball.y - b.y;
          const d = Math.hypot(dx, dy);
          const minD = ball.r + b.r;
          if (d > 0.0001 && d < minD) {
            const nx = dx / d, ny = dy / d;
            ball.x = b.x + nx * (minD + 0.5);
            ball.y = b.y + ny * (minD + 0.5);
            const kick = 410 + worldIdx * 20;
            ball.vx = nx * kick;
            ball.vy = ny * kick;
            b.flash = 0.16;
            combo++;
            comboTimer = 2.2;
            const pts = b.pts + Math.min(5, combo - 1) * 10;
            score += pts;
            SFX.combo(Math.min(7, combo));
            haptic(10);
            fx.ring(b.x, b.y, b.pal[0], b.r * 2.2);
            fx.burst(ball.x, ball.y, b.pal[0], 10, 115);
            fx.popup(b.x, b.y - b.r - 6, `+${pts}`, b.pal[0]);
          }
        }

        // Top Royal Targets
        for (const t of targets) {
          if (!t.hit && Math.abs(ball.x - t.x) < t.w * 0.5 + ball.r && Math.abs(ball.y - t.y) < t.h * 0.5 + ball.r) {
            t.hit = true;
            ball.vy = Math.abs(ball.vy) * 0.9 + 120;
            score += 65;
            SFX.glass();
            fx.burst(t.x, t.y, '#fde047', 10, 110);
            fx.popup(t.x, t.y + 18, '+65 👑', '#fde047');
            if (targets.every(x => x.hit)) {
              score += 150;
              SFX.swish();
              fx.popup(W * 0.5, playT + 64, 'مكافأة القصر +150 ✨', '#facc15', 16);
              targets.forEach(x => { x.hit = false; });
            }
          }
        }
      }

      // Trail
      ball.trail.push({ x: ball.x, y: ball.y });
      if (ball.trail.length > 10) ball.trail.shift();

      // Anti-stuck safeguard
      if (Math.hypot(ball.vx, ball.vy) < 22) {
        stuckTimer += dt;
        if (stuckTimer > 1.0) {
          ball.vy = -340;
          ball.vx = (ball.x < W * 0.5 ? 1 : -1) * 120;
          stuckTimer = 0;
        }
      } else {
        stuckTimer = 0;
      }

      // Ball drained out bottom
      if (ball.y - ball.r > H + 12) {
        ballsLeft--;
        SFX.hit();
        haptic(20);
        fx.shake(6);
        if (ballsLeft <= 0) {
          finishLose();
          return;
        }
        placeBallReady();
      }

      fx.update(dt);
      updateHUD();

      if (score >= targetScore) finishWin();
    }

    function drawTable() {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, WCFG.bgTop);
      bg.addColorStop(1, WCFG.bgBot);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Ornate starlit palace floor medallion & radial filigree
      ctx.save();
      ctx.translate(W * 0.5, (playT + flipY) * 0.5);
      Draw.ambientGlow(ctx, 0, 0, W * 0.44, WCFG.trim, 0.10);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 68, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 104, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 68, Math.sin(a) * 68);
        ctx.lineTo(Math.cos(a) * 104, Math.sin(a) * 104);
        ctx.stroke();
      }
      ctx.restore();

      // Ornate border frame with inner specular trim
      ctx.strokeStyle = WCFG.rail;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(playL, playT, playR - playL, H - playT - 8, 18);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(playL + 2, playT + 2, playR - playL - 4, H - playT - 12, 16);
      ctx.stroke();

      // Static guide rails & glowing slingshots
      for (const w of walls) {
        ctx.strokeStyle = w.kicker ? WCFG.trim : WCFG.rail;
        ctx.lineWidth = w.kicker ? 7 : 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(w.x1, w.y1);
        ctx.lineTo(w.x2, w.y2);
        ctx.stroke();
      }

      // Top Royal Shield Targets with glow when active
      for (const t of targets) {
        if (!t.hit) Draw.ambientGlow(ctx, t.x, t.y, 18, '#facc15', 0.35);
        ctx.fillStyle = t.hit ? 'rgba(255,255,255,0.18)' : '#facc15';
        ctx.beginPath();
        ctx.roundRect(t.x - t.w / 2, t.y - t.h / 2, t.w, t.h, 4.5);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Crystal Pop Bumpers with neon ambient glow halos
      for (const b of bumpers) {
        const sc = b.flash > 0 ? 1.18 : 1;
        Draw.ambientGlow(ctx, b.x, b.y, b.r * (b.flash > 0 ? 2.4 : 1.75), b.pal[0], b.flash > 0 ? 0.6 : 0.3);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.scale(sc, sc);
        Draw.glossySphere(ctx, 0, 0, b.r, b.flash > 0 ? '#ffffff' : b.pal[0], b.pal[1], b.pal[2], true);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, b.r * 0.64, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(b.pts), 0, 0.5);
        ctx.restore();
      }

      // Flippers
      function drawFlipper(pivot, ang) {
        const tx = pivot.x + Math.cos(ang) * flipLen;
        const ty = pivot.y + Math.sin(ang) * flipLen;
        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 13;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pivot.x, pivot.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(pivot.x, pivot.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        Draw.glossySphere(ctx, pivot.x, pivot.y, 7, '#fef08a', '#f59e0b', '#b45309', false);
        ctx.restore();
      }
      drawFlipper(leftPivot, leftAng);
      drawFlipper(rightPivot, rightAng);

      // Ball trail & metallic silver pinball
      for (let i = 0; i < ball.trail.length; i++) {
        const pt = ball.trail[i];
        ctx.fillStyle = `rgba(253,224,71,${(i / ball.trail.length) * 0.35})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, ball.r * (0.4 + 0.5 * (i / ball.trail.length)), 0, Math.PI * 2);
        ctx.fill();
      }
      Draw.glossySphere(ctx, ball.x, ball.y, ball.r, '#ffffff', '#cbd5e1', '#475569', true);

      // Launch prompt when ball is ready
      if (ball.waiting) {
        ctx.fillStyle = '#fde047';
        ctx.font = '900 13px Cairo, Tajawal, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('اضغط 🚀 إطلاق للبدء!', W * 0.5, flipY - 28);
      }
    }

    function drawTopHUD() {
      const barW = W - 115;
      ctx.fillStyle = 'rgba(15,23,42,0.6)';
      ctx.beginPath(); ctx.roundRect(14, 14, barW, 12, 6); ctx.fill();
      const prog = Phys.clamp(score / targetScore, 0, 1);
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.roundRect(14, 14, Math.max(8, barW * prog), 12, 6); ctx.fill();

      ctx.font = '14px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚪'.repeat(ballsLeft) + '⚫'.repeat(Math.max(0, 3 - ballsLeft)), W - 12, 20);
    }

    function render() {
      fx.beginShake(ctx);
      drawTable();
      fx.draw(ctx, W, H);
      fx.endShake(ctx);
      drawTopHUD();
    }

    function loop(ts) {
      if (destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      step(dt);
      render();
      raf = requestAnimationFrame(loop);
    }

    resetGame();
    raf = requestAnimationFrame(loop);

    return {
      pause() {
        if (ended) { api.onPauseChange(false); return; }
        paused = true;
        api.onPauseChange(true);
        overlay.show({
          icon: '⏸️',
          title: 'إيقاف مؤقت',
          subtitle: `${WCFG.name} · المستوى ${level}/30`,
          buttonText: 'استكمال اللعب ▶',
          secondaryText: 'إعادة المستوى',
          onAction: () => { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); },
          onSecondary: () => resetGame()
        });
      },
      resume() {
        paused = false;
        api.onPauseChange(false);
        overlay.hide();
        lastTs = performance.now();
      },
      restart() { resetGame(); },
      onThemeChange() {},
      destroy() {
        destroyed = true;
        cancelAnimationFrame(raf);
        global.removeEventListener('keydown', onKeyDown);
        global.removeEventListener('keyup', onKeyUp);
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
