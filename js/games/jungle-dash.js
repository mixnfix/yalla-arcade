/* =====================================================================
 * GAME 25: ركض الأدغال (Jungle Dash) — 30 Levels · 3 Worlds · 3-Lane Runner
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    {
      name: 'غابة النخيل',
      bank: '#14532d', leaf: '#16a34a', path: '#b45309', pathLight: '#d97706',
      laneLine: 'rgba(254,243,199,0.28)', border: '#78350f', night: false
    },
    {
      name: 'معبد الذهب',
      bank: '#451a03', leaf: '#d97706', path: '#78350f', pathLight: '#92400e',
      laneLine: 'rgba(253,224,71,0.32)', border: '#f59e0b', night: false
    },
    {
      name: 'شلالات القمر',
      bank: '#0f172a', leaf: '#0284c7', path: '#1e293b', pathLight: '#334155',
      laneLine: 'rgba(125,211,252,0.30)', border: '#38bdf8', night: true
    }
  ];

  registerGame('jungle-dash', function (container, api, level) {
    const { W, H, wrap, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 450);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const WCFG = WORLDS[worldIdx];
    const targetDist = 860 + level * 42;
    const baseSpeed = 220 + level * 5.0;

    const roadW = Math.round(W * 0.72);
    const roadX = Math.round((W - roadW) / 2);
    const laneW = roadW / 3;
    const laneCenter = (idx) => roadX + laneW * (idx + 0.5);
    const runnerY = Math.round(H * 0.77);

    // State
    let lane = 1;
    let runnerX = laneCenter(1);
    let jumpZ = 0;
    let jumpVz = 0;
    let runPhase = 0;
    let scrollY = 0;
    let dist = 0;
    let score = 0;
    let coins = 0;
    let hearts = 3;
    let invuln = 0;
    let shield = false;
    let magnetTimer = 0;
    let nextObsDist = 95;
    let nextCoinDist = 55;
    let nextPowDist = 240;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let raf = 0;
    let lastTs = performance.now();

    let obstacles = [];
    let pickups = [];
    let fireflies = [];

    for (let i = 0; i < 16; i++) {
      fireflies.push({
        x: Math.random() * W,
        y: Math.random() * H,
        phase: Math.random() * 6.28
      });
    }

    // Persistent controls bar (created once)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full flex items-center justify-center gap-2.5 px-1 select-none';
    controls.style.maxWidth = W + 'px';

    const btnLeft = document.createElement('button');
    btnLeft.type = 'button';
    btnLeft.className = 'flex-1 py-3 rounded-xl font-black text-base text-white bg-emerald-600 active:scale-95 transition shadow-lg touch-none';
    btnLeft.textContent = '◀ يسار';

    const btnJump = document.createElement('button');
    btnJump.type = 'button';
    btnJump.className = 'flex-1 py-3 rounded-xl font-black text-base text-amber-950 bg-amber-400 active:scale-95 transition shadow-lg touch-none';
    btnJump.textContent = '⏫ قفز';

    const btnRight = document.createElement('button');
    btnRight.type = 'button';
    btnRight.className = 'flex-1 py-3 rounded-xl font-black text-base text-white bg-emerald-600 active:scale-95 transition shadow-lg touch-none';
    btnRight.textContent = 'يمين ▶';

    controls.appendChild(btnLeft);
    controls.appendChild(btnJump);
    controls.appendChild(btnRight);
    wrap.appendChild(controls);

    function moveLane(delta) {
      if (paused || ended) return;
      const next = Phys.clamp(lane + delta, 0, 2);
      if (next !== lane) {
        lane = next;
        SFX.tap();
        haptic(6);
      }
    }

    function doJump() {
      if (paused || ended || jumpZ > 1) return;
      jumpVz = 335;
      jumpZ = 2;
      SFX.swoosh();
      haptic(10);
      fx.burst(runnerX, runnerY + 14, '#fef3c7', 8, 80);
    }

    btnLeft.addEventListener('pointerdown', (e) => { e.preventDefault(); moveLane(-1); });
    btnRight.addEventListener('pointerdown', (e) => { e.preventDefault(); moveLane(1); });
    btnJump.addEventListener('pointerdown', (e) => { e.preventDefault(); doJump(); });

    // Swipe controls directly on canvas
    let swipeStart = null;
    function onPointerDown(e) {
      if (paused || ended) return;
      e.preventDefault();
      swipeStart = { x: e.clientX, y: e.clientY, handled: false };
    }
    function onPointerMove(e) {
      if (!swipeStart || swipeStart.handled || paused || ended) return;
      e.preventDefault();
      const dx = e.clientX - swipeStart.x;
      const dy = e.clientY - swipeStart.y;
      if (Math.abs(dx) > 26 && Math.abs(dx) > Math.abs(dy)) {
        moveLane(dx > 0 ? 1 : -1);
        swipeStart.handled = true;
      } else if (dy < -24 && Math.abs(dy) >= Math.abs(dx)) {
        doJump();
        swipeStart.handled = true;
      }
    }
    function onPointerEnd(e) {
      if (swipeStart && !swipeStart.handled && !paused && !ended && e && e.type === 'pointerup') {
        const rect = canvas.getBoundingClientRect();
        const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
        if (cx < roadX + laneW) moveLane(-1);
        else if (cx > roadX + laneW * 2) moveLane(1);
        else doJump();
      }
      swipeStart = null;
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerEnd);
    canvas.addEventListener('pointercancel', () => { swipeStart = null; });

    function onKeyDown(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') moveLane(-1);
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') moveLane(1);
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') { e.preventDefault(); doJump(); }
    }
    global.addEventListener('keydown', onKeyDown);

    function updateHUD() {
      api.onScore(score);
      const pct = Math.min(100, Math.round((dist / targetDist) * 100));
      api.onGoal(`م ${level}/30 · ${WCFG.name} · ${pct}%`);
    }

    function spawnObstacleRow() {
      // Guarantee at least 1 open lane (or jumpable log)
      const safeLane = Math.floor(Math.random() * 3);
      const twoBlocked = level >= 6 && Math.random() < (0.35 + worldIdx * 0.14);
      const lanes = [0, 1, 2].filter(l => l !== safeLane);
      const chosen = twoBlocked ? lanes : [lanes[Math.floor(Math.random() * lanes.length)]];

      for (const l of chosen) {
        const isLog = Math.random() < 0.55;
        obstacles.push({
          lane: l,
          x: laneCenter(l),
          y: -36,
          kind: isLog ? 'log' : 'boulder',
          jumpable: isLog
        });
      }
      // Reward jumping over logs with an optional coin above
      if (chosen.length === 1 && obstacles[obstacles.length - 1].jumpable && Math.random() < 0.5) {
        pickups.push({ kind: 'gem', lane: chosen[0], x: laneCenter(chosen[0]), y: -36, z: 24, phase: 0 });
      }
    }

    function spawnCoinLine() {
      const l = Math.floor(Math.random() * 3);
      const count = 4 + (Math.random() < 0.4 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        pickups.push({
          kind: 'coin',
          lane: l,
          x: laneCenter(l),
          y: -24 - i * 38,
          z: 0,
          phase: i * 0.5
        });
      }
    }

    function spawnPowerup() {
      const l = Math.floor(Math.random() * 3);
      const kind = Math.random() < 0.55 ? 'magnet' : 'shield';
      pickups.push({ kind, lane: l, x: laneCenter(l), y: -30, z: 0, phase: 0 });
    }

    function resetGame() {
      lane = 1;
      runnerX = laneCenter(1);
      jumpZ = 0;
      jumpVz = 0;
      runPhase = 0;
      scrollY = 0;
      dist = 0;
      score = 0;
      coins = 0;
      hearts = 3;
      invuln = 0;
      shield = false;
      magnetTimer = 0;
      nextObsDist = 90;
      nextCoinDist = 45;
      nextPowDist = 230;
      obstacles = [];
      pickups = [];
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
      score += hearts * 85 + 140;
      const stars = hearts >= 3 && coins >= 12 ? 3 : hearts >= 2 ? 2 : 1;
      SFX.win();
      haptic(25);
      fx.burst(runnerX, runnerY, '#facc15', 26, 175);
      updateHUD();
      api.onLevelComplete(level, score, stars);
      overlay.show({
        stars,
        icon: '🏛️',
        title: `وصلت للمعبد! (${level}/30)`,
        subtitle: `${'⭐'.repeat(stars)} · جمعت ${coins} عملة · النقاط: ${score}`,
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
        icon: '🦁',
        title: 'تعثّرت في الأدغال!',
        subtitle: `قطعت ${Math.round((dist / targetDist) * 100)}% من الطريق · النقاط: ${score}`,
        buttonText: 'حاول مجدداً 🔄',
        secondaryText: 'المستويات',
        onAction: () => resetGame(),
        onSecondary: () => { api.openLevelPicker && api.openLevelPicker(); }
      });
    }

    function step(dt) {
      if (paused || ended) return;

      const curSpeed = baseSpeed * (1 + (dist / targetDist) * 0.14);
      scrollY += curSpeed * dt;
      dist += curSpeed * dt * 0.24;
      runPhase += dt * 15;

      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (magnetTimer > 0) magnetTimer = Math.max(0, magnetTimer - dt);

      // Smooth lane spring interpolation
      const targetX = laneCenter(lane);
      runnerX += (targetX - runnerX) * Math.min(1, dt * 16);

      // Jump gravity arc
      if (jumpZ > 0 || jumpVz > 0) {
        jumpZ += jumpVz * dt;
        jumpVz -= 920 * dt;
        if (jumpZ <= 0) {
          jumpZ = 0;
          jumpVz = 0;
          SFX.putt();
        }
      }

      // Spawners
      if (dist < targetDist - 85) {
        if (dist >= nextObsDist) {
          spawnObstacleRow();
          nextObsDist = dist + Math.max(66, 108 - level * 1.3);
        }
        if (dist >= nextCoinDist) {
          spawnCoinLine();
          nextCoinDist = dist + 105 + Math.random() * 45;
        }
        if (dist >= nextPowDist) {
          spawnPowerup();
          nextPowDist = dist + 250 + Math.random() * 90;
        }
      }

      // Obstacles
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        ob.y += curSpeed * dt;
        const dy = Math.abs(ob.y - runnerY);
        const dx = Math.abs(ob.x - runnerX);
        if (dy < 22 && dx < laneW * 0.42) {
          if (ob.jumpable && jumpZ > 16) {
            // Cleanly jumped over!
            if (!ob.jumpedBonus) {
              ob.jumpedBonus = true;
              score += 20;
              fx.popup(runnerX, runnerY - 36, '+20 قفزة! 🦁', '#fde047');
            }
          } else {
            obstacles.splice(i, 1);
            if (invuln <= 0) {
              if (shield) {
                shield = false;
                invuln = 1.0;
                SFX.shield();
                haptic(14);
                fx.burst(runnerX, runnerY, '#34d399', 16, 130);
                fx.popup(runnerX, runnerY - 30, 'حماية الدرع! 🛡️', '#34d399');
              } else {
                hearts--;
                invuln = 1.35;
                SFX.hit();
                haptic(22);
                fx.shake(7);
                fx.burst(runnerX, runnerY, '#fb7185', 16, 130);
                if (hearts <= 0) {
                  finishLose();
                  return;
                }
              }
            }
            continue;
          }
        }
        if (ob.y > H + 50) obstacles.splice(i, 1);
      }

      // Pickups
      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.y += curSpeed * dt;
        p.phase += dt * 5;
        if (magnetTimer > 0 && (p.kind === 'coin' || p.kind === 'gem')) {
          const d = Phys.dist(p.x, p.y, runnerX, runnerY);
          if (d < 155) {
            p.x += (runnerX - p.x) * Math.min(1, dt * 11);
            p.y += (runnerY - p.y) * Math.min(1, dt * 11);
          }
        }
        if (Phys.dist(p.x, p.y, runnerX, runnerY) < 26) {
          pickups.splice(i, 1);
          if (p.kind === 'coin') {
            coins++;
            score += 15;
            SFX.combo(2);
            fx.burst(p.x, p.y, '#facc15', 7, 80);
          } else if (p.kind === 'gem') {
            coins += 2;
            score += 50;
            SFX.swish();
            fx.burst(p.x, p.y, '#38bdf8', 12, 110);
            fx.popup(p.x, p.y - 16, '+50 💎', '#38bdf8');
          } else if (p.kind === 'magnet') {
            magnetTimer = 6.5;
            score += 25;
            SFX.cup();
            fx.popup(runnerX, runnerY - 32, 'مغناطيس الذهب! 🧲', '#f59e0b');
          } else if (p.kind === 'shield') {
            shield = true;
            score += 25;
            SFX.shield();
            fx.popup(runnerX, runnerY - 32, 'درع الأدغال! 🛡️', '#34d399');
          }
          continue;
        }
        if (p.y > H + 40) pickups.splice(i, 1);
      }

      for (const ff of fireflies) ff.phase += dt * 3;

      fx.update(dt);
      updateHUD();

      if (dist >= targetDist) finishWin();
    }

    function drawBackground() {
      // Jungle banks with subtle depth gradient
      const bankGrad = ctx.createLinearGradient(0, 0, W, 0);
      bankGrad.addColorStop(0, WCFG.bank);
      bankGrad.addColorStop(0.5, WCFG.path);
      bankGrad.addColorStop(1, WCFG.bank);
      ctx.fillStyle = bankGrad;
      ctx.fillRect(0, 0, W, H);

      // Main 3-lane ancient stone temple road
      const rg = ctx.createLinearGradient(roadX, 0, roadX + roadW, 0);
      rg.addColorStop(0, WCFG.path);
      rg.addColorStop(0.5, WCFG.pathLight);
      rg.addColorStop(1, WCFG.path);
      ctx.fillStyle = rg;
      ctx.fillRect(roadX, 0, roadW, H);

      // Scrolling stone paving slab seams for rich motion feel
      const tileH = 44;
      const tileOff = scrollY % tileH;
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 1.5;
      for (let y = -tileH + tileOff; y < H + tileH; y += tileH) {
        ctx.beginPath();
        ctx.moveTo(roadX, y);
        ctx.lineTo(roadX + roadW, y);
        ctx.stroke();
      }

      // Carved stone borders with top highlight
      ctx.fillStyle = WCFG.border;
      ctx.fillRect(roadX - 7, 0, 8, H);
      ctx.fillRect(roadX + roadW - 1, 0, 8, H);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(roadX - 2, 0, 2, H);
      ctx.fillRect(roadX + roadW, 0, 2, H);

      // Dashed lane dividers
      ctx.strokeStyle = WCFG.laneLine;
      ctx.lineWidth = 3;
      ctx.setLineDash([18, 16]);
      ctx.lineDashOffset = -scrollY;
      for (let i = 1; i <= 2; i++) {
        const lx = roadX + laneW * i;
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, H);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Layered tropical palm trees & foliage clusters along both banks
      const palmStep = 76;
      const palmOff = scrollY % palmStep;
      for (let y = -palmStep + palmOff; y < H + palmStep; y += palmStep) {
        for (const side of [-1, 1]) {
          const px = side < 0 ? roadX * 0.44 : W - roadX * 0.44;
          const py = side < 0 ? y : y + 34;
          ctx.save();
          ctx.translate(px, py);
          // Dark shadow cluster
          ctx.fillStyle = 'rgba(0,0,0,0.25)';
          ctx.beginPath(); ctx.arc(2, 4, 20, 0, Math.PI * 2); ctx.fill();
          // 6 layered palm fronds
          for (let f = 0; f < 6; f++) {
            const ang = (f / 6) * Math.PI * 2 + (side * 0.3);
            ctx.save();
            ctx.rotate(ang);
            ctx.fillStyle = f % 2 === 0 ? WCFG.leaf : '#15803d';
            ctx.beginPath();
            ctx.ellipse(13, 0, 14, 5.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          // Golden coconut / crown center
          ctx.fillStyle = '#d97706';
          ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      }

      // Moonlit fireflies
      if (WCFG.night) {
        for (const ff of fireflies) {
          ctx.fillStyle = `rgba(125,211,252,${0.35 + Math.sin(ff.phase) * 0.35})`;
          ctx.beginPath(); ctx.arc(ff.x, ff.y, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Warm sunlit canopy light shafts sweeping across road
      ctx.save();
      ctx.fillStyle = WCFG.night ? 'rgba(125,211,252,0.06)' : 'rgba(254,249,195,0.11)';
      for (let i = 0; i < 3; i++) {
        const sy = ((i * 190 + scrollY * 0.35) % (H + 220)) - 110;
        ctx.beginPath();
        ctx.moveTo(roadX - 20, sy);
        ctx.lineTo(roadX + roadW + 20, sy + 52);
        ctx.lineTo(roadX + roadW + 20, sy + 94);
        ctx.lineTo(roadX - 20, sy + 42);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Finish Temple Arch when approaching
      const remPx = (targetDist - dist) / 0.24;
      if (remPx < H + 80) {
        const fy = runnerY - remPx;
        Draw.ambientGlow(ctx, W * 0.5, fy, 68, '#facc15', 0.35);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(roadX - 6, fy - 12, roadW + 12, 12);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(roadX - 8, fy - 14, 14, 24);
        ctx.fillRect(roadX + roadW - 6, fy - 14, 14, 24);
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🏛️', W / 2, fy - 16);
      }
    }

    function drawObjects() {
      // Obstacles
      for (const ob of obstacles) {
        ctx.save();
        ctx.translate(ob.x, ob.y);
        if (ob.kind === 'log') {
          // Fallen mossy tree log with bark texture & jump chevron
          const lw = laneW * 0.80;
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.beginPath(); ctx.roundRect(-lw / 2 + 2, 5, lw, 16, 8); ctx.fill();
          const lg = ctx.createLinearGradient(0, -10, 0, 10);
          lg.addColorStop(0, '#b45309');
          lg.addColorStop(0.45, '#78350f');
          lg.addColorStop(1, '#451a03');
          ctx.fillStyle = lg;
          ctx.beginPath(); ctx.roundRect(-lw / 2, -9, lw, 18, 8); ctx.fill();
          // Bark grain ridges
          ctx.strokeStyle = 'rgba(254,215,170,0.28)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-lw * 0.36, -3); ctx.lineTo(lw * 0.32, -3);
          ctx.moveTo(-lw * 0.28, 4); ctx.lineTo(lw * 0.36, 4);
          ctx.stroke();
          // Cut wood end-caps
          ctx.fillStyle = '#fde68a';
          ctx.beginPath(); ctx.ellipse(-lw / 2 + 4, 0, 3.5, 7, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(lw / 2 - 4, 0, 3.5, 7, 0, 0, Math.PI * 2); ctx.fill();
          // Lush moss tufts & crisp jump chevron indicator
          ctx.fillStyle = '#22c55e';
          ctx.beginPath(); ctx.arc(-lw * 0.24, -6, 5, 0, Math.PI * 2); ctx.arc(lw * 0.24, -5, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.font = '900 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('▲', 0, 0.5);
        } else {
          // Carved temple stone totem with glowing emerald eyes
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.beginPath(); ctx.ellipse(0, 12, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
          Draw.stoneBlock(ctx, -20, -22, 40, 32, false);
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath(); ctx.roundRect(-16, -26, 32, 6, 3); ctx.fill();
          // Glowing emerald totem eyes
          Draw.ambientGlow(ctx, -7, -10, 9, '#34d399', 0.55);
          Draw.ambientGlow(ctx, 7, -10, 9, '#34d399', 0.55);
          ctx.fillStyle = '#6ee7b7';
          ctx.beginPath(); ctx.arc(-7, -10, 3.2, 0, Math.PI * 2); ctx.arc(7, -10, 3.2, 0, Math.PI * 2); ctx.fill();
          // Carved mouth grill
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.roundRect(-9, -2, 18, 5, 2); ctx.fill();
        }
        ctx.restore();
      }

      // Pickups with soft golden/cyan glow halos
      for (const p of pickups) {
        const bob = Math.sin(p.phase) * 3;
        ctx.save();
        ctx.translate(p.x, p.y - p.z * 0.5 + bob);
        if (p.kind === 'coin') {
          Draw.ambientGlow(ctx, 0, 0, 16, '#facc15', 0.32);
          Draw.glossySphere(ctx, 0, 0, 10, '#fef08a', '#facc15', '#ca8a04', false);
          ctx.fillStyle = '#78350f';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', 0, 0.5);
        } else if (p.kind === 'gem') {
          Draw.ambientGlow(ctx, 0, 0, 22, '#38bdf8', 0.45);
          Draw.glossySphere(ctx, 0, 0, 12, '#bae6fd', '#38bdf8', '#0284c7', false);
          ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('💎', 0, 1);
        } else {
          Draw.ambientGlow(ctx, 0, 0, 22, p.kind === 'magnet' ? '#f59e0b' : '#34d399', 0.42);
          ctx.fillStyle = p.kind === 'magnet' ? 'rgba(245,158,11,0.35)' : 'rgba(52,211,153,0.35)';
          ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
          ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(p.kind === 'magnet' ? '🧲' : '🛡️', 0, 1);
        }
        ctx.restore();
      }
    }

    function drawLionRunner() {
      if (invuln > 0 && Math.floor(invuln * 14) % 2 === 0) return;

      // Ground shadow
      const shScale = Math.max(0.45, 1 - jumpZ * 0.008);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath();
      ctx.ellipse(runnerX, runnerY + 15, 19 * shScale, 7.5 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      const airScale = 1 + jumpZ * 0.007;
      ctx.translate(runnerX, runnerY - jumpZ * 0.85);
      ctx.scale(airScale, airScale);

      // Shield / Magnet aura
      if (shield) {
        Draw.ambientGlow(ctx, 0, 0, 34, '#34d399', 0.38);
        ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(52,211,153,0.22)'; ctx.fill();
        ctx.strokeStyle = '#6ee7b7'; ctx.lineWidth = 2.5; ctx.stroke();
      } else if (magnetTimer > 0) {
        Draw.ambientGlow(ctx, 0, 0, 34, '#facc15', 0.35);
        ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(250,204,21,0.75)'; ctx.lineWidth = 2.4; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
      }

      // Animated running paws with soft pads
      const stride = jumpZ > 2 ? 5 : Math.sin(runPhase) * 6.5;
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.ellipse(-10, 10 + stride, 5.2, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(10, 10 - stride, 5.2, 6.5, 0, 0, Math.PI * 2); ctx.fill();

      // Swishing lion tail with dark brown tuft
      const tailWag = Math.sin(runPhase * 0.75) * 11;
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.quadraticCurveTo(tailWag, 21, tailWag * 1.25, 25);
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      ctx.beginPath(); ctx.arc(tailWag * 1.25, 25, 3.6, 0, Math.PI * 2); ctx.fill();

      // Golden lion body
      Draw.glossySphere(ctx, 0, 3, 15.5, '#fde68a', '#f59e0b', '#b45309', false);

      // Fluttering red adventure bandana + ribbon tails
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-4, 5); ctx.lineTo(-10 - tailWag * 0.3, 17); ctx.lineTo(-2, 14); ctx.closePath();
      ctx.moveTo(4, 5); ctx.lineTo(10 - tailWag * 0.3, 17); ctx.lineTo(2, 14); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.roundRect(-14, 1, 28, 6.5, 3.2); ctx.fill();

      // Rounded lion ears with warm inner ear accent
      for (const sx of [-11, 11]) {
        ctx.fillStyle = '#d97706';
        ctx.beginPath(); ctx.arc(sx, -15, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fed7aa';
        ctx.beginPath(); ctx.arc(sx, -15, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      // Fluffy mane collar around head
      ctx.fillStyle = '#b45309';
      for (let m = 0; m < 8; m++) {
        const ang = (m / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * 11, -9 + Math.sin(ang) * 10, 5.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Lion cub head & spiky tuft
      Draw.glossySphere(ctx, 0, -9, 12.5, '#fef3c7', '#fbbf24', '#d97706', false);
      ctx.fillStyle = '#92400e';
      ctx.beginPath(); ctx.moveTo(-4.5, -20); ctx.lineTo(0, -27); ctx.lineTo(4.5, -20); ctx.closePath(); ctx.fill();

      ctx.restore();
    }

    function drawTopHUD() {
      const barW = W - 120;
      ctx.fillStyle = 'rgba(15,23,42,0.55)';
      ctx.beginPath(); ctx.roundRect(14, 14, barW, 12, 6); ctx.fill();
      const prog = Phys.clamp(dist / targetDist, 0, 1);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.roundRect(14, 14, Math.max(8, barW * prog), 12, 6); ctx.fill();

      ctx.font = '15px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, 3 - hearts)), W - 12, 20);

      if (magnetTimer > 0) {
        ctx.fillStyle = 'rgba(245,158,11,0.88)';
        ctx.beginPath(); ctx.roundRect(14, 32, 68, 20, 8); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = '800 11px Cairo, Tajawal, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`🧲 ${Math.ceil(magnetTimer)}ث`, 48, 42);
      }
    }

    function render() {
      fx.beginShake(ctx);
      drawBackground();
      drawObjects();
      drawLionRunner();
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
          buttonText: 'استكمال الركض ▶',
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
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
