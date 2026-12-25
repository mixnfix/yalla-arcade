/* =====================================================================
 * GAME 30: بلياردو الأبطال (Pro Billiards) — 30 Levels · 3 Clubs · True 2D Pool Physics
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const CLUBS = [
    {
      name: 'نادي الكلاسيك',
      feltA: '#16a34a', feltB: '#14532d', railA: '#92400e', railB: '#451a03', trim: '#fbbf24'
    },
    {
      name: 'صالة الأبطال',
      feltA: '#2563eb', feltB: '#1e3a8a', railA: '#475569', railB: '#1e293b', trim: '#38bdf8'
    },
    {
      name: 'البطولة الذهبية',
      feltA: '#be123c', feltB: '#4c0519', railA: '#78350f', railB: '#292524', trim: '#facc15'
    }
  ];

  const BALL_COLS = [
    ['#fef08a', '#eab308', '#854d0e'], // 1 Yellow
    ['#93c5fd', '#2563eb', '#1e3a8a'], // 2 Blue
    ['#fca5a5', '#dc2626', '#7f1d1d'], // 3 Red
    ['#d8b4fe', '#9333ea', '#581c87'], // 4 Purple
    ['#fdba74', '#ea580c', '#7c2d12'], // 5 Orange
    ['#86efac', '#16a34a', '#14532d'], // 6 Green
    ['#fda4af', '#9f1239', '#4c0519'], // 7 Maroon
    ['#94a3b8', '#1e293b', '#020617'], // 8 Black
    ['#fde047', '#f59e0b', '#78350f']  // 9 Gold
  ];

  registerGame('pro-billiards', function (container, api, level) {
    const { W, H, wrap, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 450);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const WCFG = CLUBS[worldIdx];

    // Portrait pool table bounds
    const rail = 20;
    const topHud = 34;
    const tblL = rail + 8;
    const tblR = W - rail - 8;
    const tblT = topHud + rail;
    const tblB = H - rail - 8;
    const tblW = tblR - tblL;
    const tblH = tblB - tblT;
    const ballR = Math.max(9.5, Math.min(11.5, tblW * 0.036));
    const pocketR = ballR * 1.65;

    const pockets = [
      { x: tblL + 2, y: tblT + 2 },
      { x: tblR - 2, y: tblT + 2 },
      { x: tblL - 2, y: (tblT + tblB) * 0.5 },
      { x: tblR + 2, y: (tblT + tblB) * 0.5 },
      { x: tblL + 2, y: tblB - 2 },
      { x: tblR - 2, y: tblB - 2 }
    ];

    const cueHome = { x: (tblL + tblR) * 0.5, y: tblT + tblH * 0.76 };

    // Level rack size & shot allowance
    const ballCount = Math.min(9, 3 + Math.floor((level - 1) / 4));
    const maxShots = ballCount * 2 + Math.max(3, 6 - worldIdx);

    // State
    let balls = []; // balls[0] is cue ball
    let shotsLeft = maxShots;
    let totalBalls = ballCount;
    let sunkCount = 0;
    let score = 0;
    let combo = 0;
    let moving = false;
    let sunkThisTurn = 0;
    let scratchedThisTurn = false;
    let aimAngle = -Math.PI * 0.5;
    let pullPower = 0.65;
    let dragging = false;
    let dragStart = null;
    let holdTurn = 0;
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
    btnLeft.className = 'flex-1 py-3 rounded-xl font-black text-sm text-white bg-emerald-700 active:scale-95 transition shadow-lg touch-none';
    btnLeft.textContent = '↺ يسار';

    const btnShoot = document.createElement('button');
    btnShoot.type = 'button';
    btnShoot.className = 'flex-1 py-3 rounded-xl font-black text-base text-amber-950 bg-amber-400 active:scale-95 transition shadow-lg touch-none';
    btnShoot.textContent = '⚡ تسديد';

    const btnRight = document.createElement('button');
    btnRight.type = 'button';
    btnRight.className = 'flex-1 py-3 rounded-xl font-black text-sm text-white bg-emerald-700 active:scale-95 transition shadow-lg touch-none';
    btnRight.textContent = 'يمين ↻';

    controls.appendChild(btnLeft);
    controls.appendChild(btnShoot);
    controls.appendChild(btnRight);
    wrap.appendChild(controls);

    function syncShootBtn() {
      btnShoot.disabled = moving || ended;
      btnShoot.textContent = moving ? '🎱 تتحرك...' : '⚡ تسديد';
      btnShoot.className = (moving || ended)
        ? 'flex-1 py-3 rounded-xl font-black text-sm text-slate-300 bg-slate-700 opacity-75 transition shadow touch-none'
        : 'flex-1 py-3 rounded-xl font-black text-base text-amber-950 bg-amber-400 active:scale-95 transition shadow-lg touch-none';
    }

    function autoAimAtNearest() {
      const cue = balls[0];
      if (!cue || !cue.active) return;
      let best = null;
      let bestD = Infinity;
      for (let i = 1; i < balls.length; i++) {
        const b = balls[i];
        if (!b.active) continue;
        const d = Phys.dist(cue.x, cue.y, b.x, b.y);
        if (d < bestD) { bestD = d; best = b; }
      }
      if (best) aimAngle = Math.atan2(best.y - cue.y, best.x - cue.x);
    }

    function shoot(powerNorm) {
      if (paused || ended || moving || shotsLeft <= 0) return;
      const cue = balls[0];
      if (!cue || !cue.active) return;
      const p = Phys.clamp(powerNorm, 0.22, 1);
      const speed = 260 + p * 540;
      cue.vx = Math.cos(aimAngle) * speed;
      cue.vy = Math.sin(aimAngle) * speed;
      shotsLeft--;
      moving = true;
      sunkThisTurn = 0;
      scratchedThisTurn = false;
      SFX.putt();
      haptic(12);
      fx.burst(cue.x, cue.y, '#fef08a', 7, 75);
      syncShootBtn();
      updateHUD();
    }

    function bindTurn(btn, dirVal) {
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); holdTurn = dirVal; });
      const stop = () => { if (holdTurn === dirVal) holdTurn = 0; };
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointercancel', stop);
      btn.addEventListener('pointerleave', stop);
    }
    bindTurn(btnLeft, -1);
    bindTurn(btnRight, 1);
    btnShoot.addEventListener('pointerdown', (e) => { e.preventDefault(); shoot(0.78); });

    // Drag-to-aim & pull-to-shoot on canvas
    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * W,
        y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * H
      };
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (paused || ended || moving) return;
      e.preventDefault();
      dragging = true;
      dragStart = getPos(e);
      const cue = balls[0];
      if (cue && cue.active) {
        const dx = dragStart.x - cue.x;
        const dy = dragStart.y - cue.y;
        if (Math.hypot(dx, dy) > 16) {
          aimAngle = Math.atan2(dy, dx);
        }
      }
      pullPower = 0.55;
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!dragging || paused || ended || moving) return;
      e.preventDefault();
      const pt = getPos(e);
      const cue = balls[0];
      if (!cue || !cue.active) return;
      const dx = pt.x - dragStart.x;
      const dy = pt.y - dragStart.y;
      const pullDist = Math.hypot(dx, dy);
      if (pullDist > 12) {
        // Pull-back slingshot aim (opposite of drag vector)
        aimAngle = Math.atan2(-dy, -dx);
        pullPower = Phys.clamp(pullDist / 120, 0.22, 1);
      } else {
        const tx = pt.x - cue.x;
        const ty = pt.y - cue.y;
        if (Math.hypot(tx, ty) > 14) aimAngle = Math.atan2(ty, tx);
      }
    });

    function releaseShot(e) {
      if (!dragging) return;
      dragging = false;
      if (e && e.type === 'pointerup' && !paused && !ended && !moving && dragStart) {
        const pt = getPos(e);
        const pullDist = Math.hypot(pt.x - dragStart.x, pt.y - dragStart.y);
        if (pullDist > 18) {
          shoot(pullPower);
        }
      }
      dragStart = null;
    }
    canvas.addEventListener('pointerup', releaseShot);
    canvas.addEventListener('pointercancel', () => { dragging = false; dragStart = null; });

    function onKeyDown(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') holdTurn = -1;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') holdTurn = 1;
      else if (e.key === ' ') { e.preventDefault(); shoot(0.8); }
    }
    function onKeyUp(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' || e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') holdTurn = 0;
    }
    global.addEventListener('keydown', onKeyDown);
    global.addEventListener('keyup', onKeyUp);

    function buildRack() {
      balls = [{ id: 0, x: cueHome.x, y: cueHome.y, vx: 0, vy: 0, r: ballR, active: true, mass: 1 }];
      const cx = (tblL + tblR) * 0.5;
      const apexY = tblT + tblH * 0.34;
      const sp = ballR * 2.12;
      const layout = (level - 1) % 5;

      const coords = [];
      if (level === 1) {
        // Welcoming 3-ball alignment pointing right toward top pockets!
        coords.push([cx, apexY], [cx - tblW * 0.25, tblT + tblH * 0.22], [cx + tblW * 0.25, tblT + tblH * 0.22]);
      } else if (layout === 0 || layout === 3) {
        // Classic triangle rack
        let row = 0;
        while (coords.length < ballCount) {
          for (let c = 0; c <= row && coords.length < ballCount; c++) {
            const x = cx + (c - row / 2) * sp;
            const y = apexY - row * (sp * 0.88);
            coords.push([x, y]);
          }
          row++;
        }
      } else if (layout === 1) {
        // Diamond rack
        const pts = [[0, 0], [-1, -1], [1, -1], [0, -2], [-2, -2], [2, -2], [-1, -3], [1, -3], [0, -4]];
        for (let i = 0; i < ballCount; i++) {
          coords.push([cx + pts[i][0] * sp * 0.72, apexY + 26 + pts[i][1] * sp * 0.72]);
        }
      } else if (layout === 2) {
        // Twin clusters near left & right pockets
        for (let i = 0; i < ballCount; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const idx = Math.floor(i / 2);
          coords.push([cx + side * (tblW * 0.22 + (idx % 2) * sp * 0.65), tblT + tblH * (0.20 + idx * 0.11)]);
        }
      } else {
        // Circle ring rack around center
        const rad = Math.min(tblW * 0.24, 54);
        coords.push([cx, apexY - 12]);
        for (let i = 1; i < ballCount; i++) {
          const ang = ((i - 1) / (ballCount - 1)) * Math.PI * 2;
          coords.push([cx + Math.cos(ang) * rad, apexY - 12 + Math.sin(ang) * rad]);
        }
      }

      for (let i = 0; i < Math.min(ballCount, coords.length); i++) {
        const bx = Phys.clamp(coords[i][0], tblL + ballR * 2, tblR - ballR * 2);
        const by = Phys.clamp(coords[i][1], tblT + ballR * 2, tblT + tblH * 0.56);
        balls.push({
          id: i + 1, x: bx, y: by, vx: 0, vy: 0, r: ballR,
          active: true, mass: 1, pal: BALL_COLS[i % BALL_COLS.length]
        });
      }
      totalBalls = balls.length - 1;
    }

    function updateHUD() {
      api.onScore(score);
      api.onGoal(`م ${level}/30 · ${WCFG.name} · 🎱 ${sunkCount}/${totalBalls} · ضربات ${shotsLeft}`);
    }

    function resetGame() {
      buildRack();
      shotsLeft = maxShots;
      sunkCount = 0;
      score = 0;
      combo = 0;
      moving = false;
      dragging = false;
      holdTurn = 0;
      paused = false;
      ended = false;
      fx.clear();
      api.onPauseChange(false);
      overlay.hide();
      autoAimAtNearest();
      syncShootBtn();
      updateHUD();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      score += shotsLeft * 70 + 180;
      const stars = shotsLeft >= Math.ceil(maxShots * 0.4) ? 3 : shotsLeft >= 2 ? 2 : 1;
      SFX.win();
      haptic(25);
      fx.burst(W * 0.5, H * 0.45, '#facc15', 28, 180);
      updateHUD();
      syncShootBtn();
      api.onLevelComplete(level, score, stars);
      overlay.show({
        stars,
        title: `تنظيف الطاولة! (${level}/30)`,
        subtitle: `أدخلت كل الكرات · ضربات متبقية: ${shotsLeft} · النقاط: ${score}`,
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
      syncShootBtn();
      api.onGameOver(score);
      overlay.show({
        icon: '🎱',
        title: 'انتهت الضربات!',
        subtitle: `أدخلت ${sunkCount} من ${totalBalls} كرات · النقاط: ${score}`,
        buttonText: 'حاول مجدداً 🔄',
        secondaryText: 'المستويات',
        onAction: () => resetGame(),
        onSecondary: () => { api.openLevelPicker && api.openLevelPicker(); }
      });
    }

    function respawnCueBall() {
      const cue = balls[0];
      cue.active = true;
      cue.vx = 0;
      cue.vy = 0;
      cue.x = cueHome.x;
      cue.y = cueHome.y;
      // Nudge slightly if another ball occupies home spot
      for (let tries = 0; tries < 8; tries++) {
        let overlap = false;
        for (let i = 1; i < balls.length; i++) {
          if (balls[i].active && Phys.dist(cue.x, cue.y, balls[i].x, balls[i].y) < ballR * 2.2) {
            overlap = true;
            break;
          }
        }
        if (!overlap) break;
        cue.x = cueHome.x + (tries % 2 === 0 ? 1 : -1) * (Math.floor(tries / 2) + 1) * (ballR * 2.3);
      }
    }

    function step(dt) {
      if (paused || ended) return;

      if (!moving && holdTurn !== 0) {
        aimAngle += holdTurn * 1.9 * dt;
      }

      if (moving) {
        const sub = 6;
        const sdt = dt / sub;
        const friction = Math.pow(0.24, sdt);

        for (let s = 0; s < sub; s++) {
          // Move active balls & wall cushions
          for (const b of balls) {
            if (!b.active) continue;
            b.x += b.vx * sdt;
            b.y += b.vy * sdt;
            b.vx *= friction;
            b.vy *= friction;

            // Check pockets FIRST so balls near pocket openings drop cleanly!
            let pocketed = false;
            for (const pk of pockets) {
              if (Phys.dist(b.x, b.y, pk.x, pk.y) < pocketR) {
                b.active = false;
                b.vx = 0;
                b.vy = 0;
                pocketed = true;
                if (b.id === 0) {
                  scratchedThisTurn = true;
                  SFX.hit();
                  fx.popup(pk.x, pk.y, 'خطأ الكرة البيضاء!', '#fb7185');
                } else {
                  sunkCount++;
                  sunkThisTurn++;
                  combo++;
                  const pts = 90 + Math.min(4, combo - 1) * 35;
                  score += pts;
                  SFX.cup();
                  haptic(14);
                  fx.ring(pk.x, pk.y, '#facc15', 34);
                  fx.burst(pk.x, pk.y, b.pal[0], 14, 130);
                  fx.popup(pk.x, pk.y, `+${pts} 🎱`, '#fde047');
                }
                updateHUD();
                break;
              }
            }
            if (pocketed) continue;

            // Cushion rails
            if (b.x - b.r < tblL) { b.x = tblL + b.r; b.vx = Math.abs(b.vx) * 0.84; SFX.wood(); }
            if (b.x + b.r > tblR) { b.x = tblR - b.r; b.vx = -Math.abs(b.vx) * 0.84; SFX.wood(); }
            if (b.y - b.r < tblT) { b.y = tblT + b.r; b.vy = Math.abs(b.vy) * 0.84; SFX.wood(); }
            if (b.y + b.r > tblB) { b.y = tblB - b.r; b.vy = -Math.abs(b.vy) * 0.84; SFX.wood(); }
          }

          // Ball-to-ball elastic collisions
          for (let i = 0; i < balls.length; i++) {
            const a = balls[i];
            if (!a.active) continue;
            for (let j = i + 1; j < balls.length; j++) {
              const b = balls[j];
              if (!b.active) continue;
              if (Phys.resolveCircleCircle(a, b, 0.93)) {
                const spd = Math.hypot(a.vx - b.vx, a.vy - b.vy);
                if (spd > 35) SFX.putt();
              }
            }
          }
        }

        // Check if all active balls have come to rest
        let anyMoving = false;
        for (const b of balls) {
          if (!b.active) continue;
          if (Math.hypot(b.vx, b.vy) < 9) {
            b.vx = 0;
            b.vy = 0;
          } else {
            anyMoving = true;
          }
        }

        if (!anyMoving) {
          moving = false;
          if (sunkThisTurn === 0) combo = 0;
          if (scratchedThisTurn || !balls[0].active) respawnCueBall();
          syncShootBtn();

          if (sunkCount >= totalBalls) {
            finishWin();
            return;
          }
          if (shotsLeft <= 0) {
            finishLose();
            return;
          }
          autoAimAtNearest();
        }
      }

      fx.update(dt);
    }

    function drawTable() {
      ctx.fillStyle = '#0b1120';
      ctx.fillRect(0, 0, W, H);

      // Mahogany / wooden outer rail frame with inner sheen
      const rg = ctx.createLinearGradient(0, tblT - rail, 0, tblB + rail);
      rg.addColorStop(0, WCFG.railA);
      rg.addColorStop(0.5, WCFG.railB);
      rg.addColorStop(1, WCFG.railA);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.roundRect(tblL - rail, tblT - rail, tblW + rail * 2, tblH + rail * 2, 18);
      ctx.fill();
      ctx.strokeStyle = WCFG.trim;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Classic brass diamond rail sights inlaid on mahogany rails
      ctx.fillStyle = '#fde68a';
      const drawDiamond = (dx, dy) => {
        ctx.beginPath();
        ctx.moveTo(dx, dy - 3.2); ctx.lineTo(dx + 3.2, dy);
        ctx.lineTo(dx, dy + 3.2); ctx.lineTo(dx - 3.2, dy);
        ctx.closePath(); ctx.fill();
      };
      for (const f of [0.25, 0.5, 0.75]) {
        drawDiamond(tblL + tblW * f, tblT - rail * 0.5);
        drawDiamond(tblL + tblW * f, tblB + rail * 0.5);
      }
      for (const f of [0.22, 0.78]) {
        drawDiamond(tblL - rail * 0.5, tblT + tblH * f);
        drawDiamond(tblR + rail * 0.5, tblT + tblH * f);
      }

      // Felt playing surface with warm overhead pool-hall lamp glow
      const fg = ctx.createRadialGradient(W * 0.5, (tblT + tblB) * 0.45, 18, W * 0.5, (tblT + tblB) * 0.5, tblH * 0.68);
      fg.addColorStop(0, WCFG.feltA);
      fg.addColorStop(1, WCFG.feltB);
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.roundRect(tblL, tblT, tblW, tblH, 8);
      ctx.fill();

      // Soft overhead club spotlight bloom on felt center
      Draw.ambientGlow(ctx, W * 0.5, (tblT + tblB) * 0.44, tblW * 0.56, '#fef9c3', 0.14);

      // Inner cushion drop shadow around felt perimeter
      ctx.strokeStyle = 'rgba(0,0,0,0.36)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(tblL + 1, tblT + 1, tblW - 2, tblH - 2, 7);
      ctx.stroke();

      // Subtle baulk line & foot spot
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tblL + 8, cueHome.y);
      ctx.lineTo(tblR - 8, cueHome.y);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.arc(W * 0.5, tblT + tblH * 0.34, 2.8, 0, Math.PI * 2); ctx.fill();

      // 6 gleaming brass-rimmed pockets
      for (const pk of pockets) {
        ctx.beginPath();
        ctx.arc(pk.x, pk.y, pocketR + 3, 0, Math.PI * 2);
        ctx.fillStyle = WCFG.trim;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pk.x, pk.y, pocketR - 0.5, 0, Math.PI * 2);
        ctx.fillStyle = '#020617';
        ctx.fill();
      }
    }

    function drawAimGuide() {
      if (moving || ended || !balls[0] || !balls[0].active) return;
      const cue = balls[0];
      const dx = Math.cos(aimAngle);
      const dy = Math.sin(aimAngle);

      // Raycast against active target balls + table cushions to show exact Ghost Ball target!
      let bestT = 340;
      let hitBall = null;

      // Wall bounds raycast
      if (dx < -0.001) bestT = Math.min(bestT, (tblL + ballR - cue.x) / dx);
      if (dx > 0.001) bestT = Math.min(bestT, (tblR - ballR - cue.x) / dx);
      if (dy < -0.001) bestT = Math.min(bestT, (tblT + ballR - cue.y) / dy);
      if (dy > 0.001) bestT = Math.min(bestT, (tblB - ballR - cue.y) / dy);

      for (let i = 1; i < balls.length; i++) {
        const b = balls[i];
        if (!b.active) continue;
        const ocx = b.x - cue.x;
        const ocy = b.y - cue.y;
        const proj = ocx * dx + ocy * dy;
        if (proj <= 0) continue;
        const perp2 = ocx * ocx + ocy * ocy - proj * proj;
        const minSum = ballR * 2;
        if (perp2 < minSum * minSum) {
          const hitT = proj - Math.sqrt(minSum * minSum - perp2);
          if (hitT > 0 && hitT < bestT) {
            bestT = hitT;
            hitBall = b;
          }
        }
      }

      const gx = cue.x + dx * bestT;
      const gy = cue.y + dy * bestT;

      // Dashed aim line
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(cue.x, cue.y);
      ctx.lineTo(gx, gy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Ghost ball preview circle
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(gx, gy, ballR, 0, Math.PI * 2);
      ctx.stroke();

      // Target ball predicted direction vector!
      if (hitBall) {
        const nx = hitBall.x - gx;
        const ny = hitBall.y - gy;
        const nLen = Math.hypot(nx, ny) || 1;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(hitBall.x, hitBall.y);
        ctx.lineTo(hitBall.x + (nx / nLen) * 58, hitBall.y + (ny / nLen) * 58);
        ctx.stroke();
      }

      // Polished wooden pool cue stick behind cue ball
      const pullBack = dragging ? (12 + pullPower * 36) : 14;
      const tipX = cue.x - dx * (ballR + pullBack);
      const tipY = cue.y - dy * (ballR + pullBack);
      const buttX = cue.x - dx * (ballR + pullBack + 115);
      const buttY = cue.y - dy * (ballR + pullBack + 115);

      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(buttX, buttY);
      ctx.stroke();

      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(cue.x - dx * (ballR + pullBack + 44), cue.y - dy * (ballR + pullBack + 44));
      ctx.stroke();

      // Blue chalk tip
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(tipX, tipY, 3, 0, Math.PI * 2); ctx.fill();

      // Power gauge pill when dragging
      if (dragging) {
        const pCol = pullPower < 0.45 ? '#4ade80' : pullPower < 0.78 ? '#facc15' : '#ef4444';
        ctx.fillStyle = 'rgba(15,23,42,0.78)';
        ctx.beginPath(); ctx.roundRect(W * 0.5 - 52, tblB - 24, 104, 14, 7); ctx.fill();
        ctx.fillStyle = pCol;
        ctx.beginPath(); ctx.roundRect(W * 0.5 - 50, tblB - 22, 100 * pullPower, 10, 5); ctx.fill();
      }

      ctx.restore();
    }

    function drawBalls() {
      for (const b of balls) {
        if (!b.active) continue;
        if (b.id === 0) {
          Draw.glossySphere(ctx, b.x, b.y, b.r, '#ffffff', '#f1f5f9', '#94a3b8', true);
        } else {
          Draw.glossySphere(ctx, b.x, b.y, b.r, b.pal[0], b.pal[1], b.pal[2], true);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.46, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.font = `900 ${Math.round(b.r * 0.76)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(b.id), b.x, b.y + 0.5);
        }
      }
    }

    function drawTopHUD() {
      // Remaining balls dots on left, shots counter on right
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      ctx.beginPath(); ctx.roundRect(14, 6, W - 28, 22, 10); ctx.fill();

      ctx.font = '800 11px Cairo, Tajawal, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`🎱 ${sunkCount}/${totalBalls}`, 24, 17);

      ctx.textAlign = 'right';
      ctx.fillStyle = shotsLeft <= 2 ? '#fb7185' : '#38bdf8';
      ctx.fillText(`الضربات المتبقية: ${shotsLeft}`, W - 24, 17);
    }

    function render() {
      fx.beginShake(ctx);
      drawTable();
      drawAimGuide();
      drawBalls();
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
        holdTurn = 0;
        dragging = false;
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
