/* =====================================================================
 * GAME 27: بطل البينج بونج (Pro Ping Pong) — 30 Levels · 3 Arenas · Curve Spin & Smash
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const ARENAS = [
    {
      name: 'نادي الأبطال',
      floorTop: '#451a03', floorBot: '#78350f',
      tableTop: '#2563eb', tableBot: '#1d4ed8', line: '#f8fafc', net: '#e2e8f0'
    },
    {
      name: 'بطولة الصيف',
      floorTop: '#1e293b', floorBot: '#334155',
      tableTop: '#059669', tableBot: '#047857', line: '#f8fafc', net: '#fde68a'
    },
    {
      name: 'النهائي العالمي',
      floorTop: '#090d1a', floorBot: '#1e1b4b',
      tableTop: '#1e3a8a', tableBot: '#0f172a', line: '#38bdf8', net: '#facc15'
    }
  ];

  registerGame('table-pingpong', function (container, api, level) {
    const { W, H, wrap, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 450);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const WCFG = ARENAS[worldIdx];
    const winPts = 5 + worldIdx; // 5, 6, 7 points to win
    const aiMaxSpeed = 86 + level * 4.0;
    const baseBallSpeed = 265 + level * 4.6;

    // Perspective table dimensions (normalized logical coords nx in [-1, 1], ny in [0, 1])
    // ny = 0 (AI far end), ny = 0.5 (Net), ny = 1 (Player near end)
    const tblTopY = 74;
    const tblBotY = H - 56;
    const tblTopHalfW = W * 0.31;
    const tblBotHalfW = W * 0.45;
    const netY = (tblTopY + tblBotY) * 0.47;

    function tableToScreen(nx, ny, z = 0) {
      const sy = Phys.lerp(tblTopY, tblBotY, ny);
      const halfW = Phys.lerp(tblTopHalfW, tblBotHalfW, ny);
      const scale = Phys.lerp(0.68, 1.12, ny);
      return { x: W * 0.5 + nx * halfW, y: sy - z * scale, groundY: sy, scale };
    }

    // State
    let playerX = 0;       // normalized [-0.92, 0.92]
    let playerVx = 0;
    let targetNx = null;
    let aiX = 0;
    let holdLeft = false;
    let holdRight = false;
    let playerPts = 0;
    let aiPts = 0;
    let score = 0;
    let rally = 0;
    let smashMeter = 0;    // 0..100
    let smashArmed = false;
    let serveTimer = 0.7;
    let serveToPlayer = true;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let raf = 0;
    let lastTs = performance.now();

    let ball = {
      nx: 0, ny: 0.5, vx: 0, vy: 0, spin: 0, z: 18, vz: 0,
      smash: false, trail: []
    };

    // Persistent controls bar (created once)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full flex items-center justify-center gap-2.5 px-1 select-none';
    controls.style.maxWidth = W + 'px';

    const btnLeft = document.createElement('button');
    btnLeft.type = 'button';
    btnLeft.className = 'flex-1 py-3 rounded-xl font-black text-base text-white bg-sky-600 active:scale-95 transition shadow-lg touch-none';
    btnLeft.textContent = '◀ يسار';

    const btnSmash = document.createElement('button');
    btnSmash.type = 'button';
    btnSmash.className = 'flex-1 py-3 rounded-xl font-black text-xs text-slate-300 bg-slate-700 opacity-75 transition shadow touch-none';
    btnSmash.textContent = '🔥 دوّارة 0%';
    btnSmash.disabled = true;

    const btnRight = document.createElement('button');
    btnRight.type = 'button';
    btnRight.className = 'flex-1 py-3 rounded-xl font-black text-base text-white bg-sky-600 active:scale-95 transition shadow-lg touch-none';
    btnRight.textContent = 'يمين ▶';

    controls.appendChild(btnLeft);
    controls.appendChild(btnSmash);
    controls.appendChild(btnRight);
    wrap.appendChild(controls);

    function syncSmashBtn() {
      if (smashArmed) {
        btnSmash.textContent = '🔥 جاهزة للضرب!';
        btnSmash.disabled = false;
        btnSmash.className = 'flex-1 py-3 rounded-xl font-black text-xs text-white bg-orange-500 animate-pulse shadow-lg touch-none';
      } else if (smashMeter >= 100) {
        btnSmash.textContent = '🔥 ضربة دوارة!';
        btnSmash.disabled = false;
        btnSmash.className = 'flex-1 py-3 rounded-xl font-black text-xs text-amber-950 bg-amber-400 active:scale-95 transition shadow-lg touch-none';
      } else {
        btnSmash.textContent = `🔥 دوّارة ${Math.round(smashMeter)}%`;
        btnSmash.disabled = true;
        btnSmash.className = 'flex-1 py-3 rounded-xl font-black text-xs text-slate-300 bg-slate-700 opacity-75 transition shadow touch-none';
      }
    }

    function armSmash() {
      if (paused || ended || smashMeter < 100 || smashArmed) return;
      smashArmed = true;
      SFX.shield();
      haptic(12);
      syncSmashBtn();
    }

    function bindHold(btn, setFlag) {
      const start = (e) => { e.preventDefault(); setFlag(true); targetNx = null; };
      const stop = () => { setFlag(false); };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointercancel', stop);
      btn.addEventListener('pointerleave', stop);
    }
    bindHold(btnLeft, (v) => { holdLeft = v; });
    bindHold(btnRight, (v) => { holdRight = v; });
    btnSmash.addEventListener('pointerdown', (e) => { e.preventDefault(); armSmash(); });

    // Direct touch drag on canvas
    let dragging = false;
    function getNormalizedX(e) {
      const rect = canvas.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      return Phys.clamp((cx - W * 0.5) / tblBotHalfW, -0.95, 0.95);
    }
    canvas.addEventListener('pointerdown', (e) => {
      if (paused || ended) return;
      e.preventDefault();
      dragging = true;
      targetNx = getNormalizedX(e);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging || paused || ended) return;
      e.preventDefault();
      targetNx = getNormalizedX(e);
    });
    function endDrag() { dragging = false; targetNx = null; }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    function onKeyDown(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { holdLeft = true; targetNx = null; }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { holdRight = true; targetNx = null; }
      else if (e.key === ' ') { e.preventDefault(); armSmash(); }
    }
    function onKeyUp(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') holdLeft = false;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') holdRight = false;
    }
    global.addEventListener('keydown', onKeyDown);
    global.addEventListener('keyup', onKeyUp);

    function updateHUD() {
      api.onScore(score);
      api.onGoal(`م ${level}/30 · ${WCFG.name} · أنت ${playerPts} - ${aiPts} الخصم`);
    }

    function startServe(toPlayer) {
      serveToPlayer = toPlayer;
      serveTimer = 0.65;
      rally = 0;
      ball = {
        nx: toPlayer ? aiX * 0.4 : playerX * 0.4,
        ny: toPlayer ? 0.14 : 0.86,
        vx: 0, vy: 0, spin: 0, z: 22, vz: 0,
        smash: false, trail: []
      };
    }

    function launchServe() {
      const dirY = serveToPlayer ? 1 : -1;
      ball.vx = (Math.random() - 0.5) * 0.56;
      ball.vy = dirY * (0.90 + level * 0.014);
      ball.spin = 0;
      ball.z = 24;
      ball.vz = 85;
      SFX.putt();
    }

    function resetGame() {
      playerX = 0;
      playerVx = 0;
      aiX = 0;
      targetNx = null;
      holdLeft = false;
      holdRight = false;
      playerPts = 0;
      aiPts = 0;
      score = 0;
      rally = 0;
      smashMeter = 0;
      smashArmed = false;
      paused = false;
      ended = false;
      fx.clear();
      api.onPauseChange(false);
      overlay.hide();
      startServe(true);
      syncSmashBtn();
      updateHUD();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      const diff = playerPts - aiPts;
      score += 180 + diff * 45;
      const stars = aiPts <= 1 ? 3 : aiPts <= Math.floor(winPts / 2) ? 2 : 1;
      SFX.win();
      haptic(25);
      fx.burst(W * 0.5, H * 0.5, '#facc15', 26, 175);
      updateHUD();
      api.onLevelComplete(level, score, stars);
      overlay.show({
        stars,
        icon: '🏓',
        title: `فزت بالمباراة! (${level}/30)`,
        subtitle: `${'⭐'.repeat(stars)} · النتيجة ${playerPts} - ${aiPts} · النقاط: ${score}`,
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
        icon: '🏓',
        title: 'انتهت المباراة!',
        subtitle: `النتيجة ${playerPts} - ${aiPts} · النقاط: ${score}`,
        buttonText: 'مباراة جديدة 🔄',
        secondaryText: 'المستويات',
        onAction: () => resetGame(),
        onSecondary: () => { api.openLevelPicker && api.openLevelPicker(); }
      });
    }

    function awardPoint(forPlayer) {
      if (forPlayer) {
        playerPts++;
        score += 75 + rally * 12;
        SFX.swish();
        haptic(14);
        fx.burst(W * 0.5, tblTopY + 30, '#4ade80', 18, 140);
        fx.popup(W * 0.5, H * 0.42, 'نقطة رائعة! 🏓', '#4ade80', 16);
      } else {
        aiPts++;
        SFX.hit();
        haptic(18);
        fx.shake(5);
        fx.popup(W * 0.5, H * 0.58, 'نقطة للخصم!', '#fb7185', 15);
      }
      updateHUD();
      if (playerPts >= winPts) finishWin();
      else if (aiPts >= winPts) finishLose();
      else startServe(!forPlayer);
    }

    function step(dt) {
      if (paused || ended) return;

      // Move player paddle smoothly & track lateral velocity for spin!
      const prevPx = playerX;
      if (targetNx !== null) {
        const dx = targetNx - playerX;
        playerX += Phys.clamp(dx * 16 * dt, -3.6 * dt, 3.6 * dt);
      } else {
        const dir = (holdRight ? 1 : 0) - (holdLeft ? 1 : 0);
        playerX += dir * 2.25 * dt;
      }
      playerX = Phys.clamp(playerX, -0.95, 0.95);
      playerVx = (playerX - prevPx) / Math.max(0.001, dt);

      // Adaptive AI tracking (reacts once ball nears its side on lower levels, making angled shots rewarding!)
      const aiSeesBall = ball.vy < 0 && ball.ny < (0.58 + level * 0.012);
      const aiTarget = aiSeesBall ? Phys.clamp(ball.nx, -0.86, 0.86) : 0;
      const aiStep = (aiMaxSpeed / tblTopHalfW) * dt;
      aiX += Phys.clamp(aiTarget - aiX, -aiStep, aiStep);

      if (serveTimer > 0) {
        serveTimer -= dt;
        if (serveTimer <= 0) launchServe();
        fx.update(dt);
        return;
      }

      // Ball physics with sidespin curve & vertical bounce arc
      ball.vx += ball.spin * dt * 1.15;
      ball.spin *= Math.max(0, 1 - dt * 0.85);
      const speedScale = baseBallSpeed / (tblBotY - tblTopY);
      ball.nx += ball.vx * speedScale * dt;
      ball.ny += ball.vy * speedScale * dt;

      // Side air cushion (inverts & dampens spin so ball never hugs a wall)
      if (ball.nx < -1.02) { ball.nx = -1.02; ball.vx = Math.abs(ball.vx) * 0.82; ball.spin *= -0.45; }
      if (ball.nx > 1.02) { ball.nx = 1.02; ball.vx = -Math.abs(ball.vx) * 0.82; ball.spin *= -0.45; }

      // Vertical table bounce physics (ensuring clean visual clearance over the net)
      ball.vz -= 460 * dt;
      ball.z += ball.vz * dt;
      if (Math.abs(ball.ny - 0.5) < 0.08 && ball.z < 18) {
        ball.z = 18;
      }
      if (ball.z < 0 && ball.ny >= 0 && ball.ny <= 1) {
        ball.z = 0;
        ball.vz = Math.max(135, Math.abs(ball.vz) * 0.80);
        SFX.tap();
      }

      // Record trail
      const sp = tableToScreen(ball.nx, ball.ny, Math.max(0, ball.z));
      ball.trail.push({ x: sp.x, y: sp.y, smash: ball.smash });
      if (ball.trail.length > 12) ball.trail.shift();

      // Player paddle hit check (near ny = 0.95)
      if (ball.vy > 0 && ball.ny >= 0.89 && ball.ny <= 1.05) {
        const hitDiff = ball.nx - playerX;
        if (Math.abs(hitDiff) <= 0.31) {
          rally++;
          const isSmash = smashArmed;
          smashArmed = false;
          if (isSmash) smashMeter = 0;
          else smashMeter = Math.min(100, smashMeter + 45);
          syncSmashBtn();

          ball.ny = 0.88;
          const mult = isSmash ? 1.52 : Math.min(1.26, 1 + rally * 0.03);
          ball.vy = -mult * (0.98 + level * 0.014);
          ball.vx = hitDiff * 2.25 + Phys.clamp(playerVx * 0.25, -0.75, 0.75);
          ball.spin = Phys.clamp(playerVx * 0.7 + (isSmash ? Math.sign(hitDiff || 1) * 1.2 : 0), -1.7, 1.7);
          ball.vz = isSmash ? 155 : 185;
          ball.smash = isSmash;

          score += isSmash ? 45 : 15;
          if (isSmash) {
            SFX.launch();
            haptic(16);
            fx.shake(5);
            fx.burst(sp.x, sp.y, '#fb923c', 16, 140);
            fx.popup(sp.x, sp.y - 24, 'ضربة دوارة! 🔥', '#fb923c');
          } else {
            SFX.putt();
            haptic(8);
            fx.burst(sp.x, sp.y, '#fde047', 6, 75);
          }
          updateHUD();
        }
      }

      // AI paddle hit check (far ny = 0.05)
      if (ball.vy < 0 && ball.ny <= 0.10 && ball.ny >= -0.04) {
        const aiDiff = ball.nx - aiX;
        const aiReach = ball.smash ? 0.17 : (0.21 + worldIdx * 0.025);
        if (Math.abs(aiDiff) <= aiReach) {
          rally++;
          ball.ny = 0.11;
          ball.vy = Math.min(1.24, 0.94 + level * 0.012 + rally * 0.022);
          ball.vx = aiDiff * 1.9 + (Math.random() - 0.5) * (0.38 + worldIdx * 0.14);
          ball.spin = (Math.random() - 0.5) * (0.45 + worldIdx * 0.3);
          ball.vz = 185;
          ball.smash = false;
          SFX.putt();
          fx.burst(sp.x, sp.y, '#7dd3fc', 6, 75);
        }
      }

      // Out of bounds -> score point!
      if (ball.ny < -0.14) awardPoint(true);
      else if (ball.ny > 1.14) awardPoint(false);

      fx.update(dt);
    }

    function drawArenaAndTable() {
      const fl = ctx.createLinearGradient(0, 0, 0, H);
      fl.addColorStop(0, WCFG.floorTop);
      fl.addColorStop(1, WCFG.floorBot);
      ctx.fillStyle = fl;
      ctx.fillRect(0, 0, W, H);

      // Overhead arena spotlight cones & soft crowd bokeh lights
      Draw.ambientGlow(ctx, W * 0.25, 32, 130, '#38bdf8', 0.16);
      Draw.ambientGlow(ctx, W * 0.75, 32, 130, '#fde047', 0.16);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      for (let i = 0; i < 12; i++) {
        ctx.beginPath();
        ctx.arc(18 + i * (W / 12), 56 + (i % 2) * 8, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Perspective table trapezoid
      const tl = tableToScreen(-1, 0);
      const tr = tableToScreen(1, 0);
      const br = tableToScreen(1, 1);
      const bl = tableToScreen(-1, 1);

      // Soft floor shadow under table
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.moveTo(bl.x - 10, bl.y + 18);
      ctx.lineTo(br.x + 10, br.y + 18);
      ctx.lineTo(tr.x + 6, tr.y + 14);
      ctx.lineTo(tl.x - 6, tl.y + 14);
      ctx.closePath();
      ctx.fill();

      // Table edge thickness with metallic trim
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(bl.x, bl.y);
      ctx.lineTo(br.x, br.y);
      ctx.lineTo(br.x, br.y + 13);
      ctx.lineTo(bl.x, bl.y + 13);
      ctx.closePath();
      ctx.fill();

      // Glossy table surface
      const tg = ctx.createLinearGradient(0, tblTopY, 0, tblBotY);
      tg.addColorStop(0, WCFG.tableTop);
      tg.addColorStop(1, WCFG.tableBot);
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.lineTo(br.x, br.y);
      ctx.lineTo(bl.x, bl.y);
      ctx.closePath();
      ctx.fill();

      // Diagonal studio reflection sheen across table top
      ctx.save();
      ctx.clip();
      const sheen = ctx.createLinearGradient(tl.x, tl.y, br.x, br.y);
      sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
      sheen.addColorStop(0.42, 'rgba(255,255,255,0.03)');
      sheen.addColorStop(0.58, 'rgba(255,255,255,0.11)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, tblTopY, W, tblBotY - tblTopY);
      ctx.restore();

      // Crisp white court borders & center line
      ctx.strokeStyle = WCFG.line;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y); ctx.lineTo(br.x, br.y); ctx.lineTo(bl.x, bl.y); ctx.closePath();
      ctx.stroke();

      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(W * 0.5, tblTopY);
      ctx.lineTo(W * 0.5, tblBotY);
      ctx.stroke();

      // Woven mesh net across center
      const nl = tableToScreen(-1.05, 0.5);
      const nr = tableToScreen(1.05, 0.5);
      const netW = nr.x - nl.x;
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(nl.x, nl.y - 16, netW, 16);
      ctx.strokeStyle = 'rgba(255,255,255,0.26)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = nl.x + 8; x < nr.x; x += 10) {
        ctx.moveTo(x, nl.y - 16); ctx.lineTo(x, nl.y);
      }
      ctx.moveTo(nl.x, nl.y - 8); ctx.lineTo(nr.x, nl.y - 8);
      ctx.stroke();
      // White top net tape
      ctx.strokeStyle = WCFG.net;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(nl.x, nl.y - 16);
      ctx.lineTo(nr.x, nl.y - 16);
      ctx.stroke();
      // Metallic net posts
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(nl.x - 3.5, nl.y - 20, 7, 22);
      ctx.fillRect(nr.x - 3.5, nl.y - 20, 7, 22);
    }

    function drawPaddle(nx, ny, isPlayer) {
      const p = tableToScreen(nx, ny);
      const pw = (isPlayer ? 56 : 42) * p.scale;
      const ph = (isPlayer ? 15 : 11) * p.scale;
      ctx.save();
      ctx.translate(p.x, p.y);
      if (isPlayer && smashArmed) Draw.ambientGlow(ctx, 0, 0, pw * 0.9, '#fb923c', 0.45);
      // Soft drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.beginPath(); ctx.ellipse(2, 6, pw * 0.52, ph * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      // Wooden handle with highlight
      const hg = ctx.createLinearGradient(-5 * p.scale, 0, 5 * p.scale, 0);
      hg.addColorStop(0, '#92400e'); hg.addColorStop(0.5, '#f59e0b'); hg.addColorStop(1, '#78350f');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.roundRect(-5 * p.scale, isPlayer ? 4 : -14 * p.scale, 10 * p.scale, 14 * p.scale, 3.5);
      ctx.fill();
      // Glossy rubber blade gradient
      const bg = ctx.createRadialGradient(-pw * 0.16, -ph * 0.2, 2, 0, 0, pw * 0.6);
      if (isPlayer) {
        bg.addColorStop(0, smashArmed ? '#fed7aa' : '#fca5a5');
        bg.addColorStop(0.55, smashArmed ? '#f97316' : '#ef4444');
        bg.addColorStop(1, smashArmed ? '#c2410c' : '#991b1b');
      } else {
        bg.addColorStop(0, '#64748b'); bg.addColorStop(0.5, '#1e293b'); bg.addColorStop(1, '#020617');
      }
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(0, 0, pw * 0.55, ph * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isPlayer ? '#fde047' : '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }

    function drawBall() {
      // Curved spin trail
      for (let i = 0; i < ball.trail.length; i++) {
        const pt = ball.trail[i];
        const a = (i / ball.trail.length) * (pt.smash ? 0.65 : 0.35);
        ctx.fillStyle = pt.smash ? `rgba(251,146,60,${a})` : `rgba(254,240,138,${a})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, (pt.smash ? 8 : 5.5) * (i / ball.trail.length), 0, Math.PI * 2);
        ctx.fill();
      }

      const sp = tableToScreen(ball.nx, ball.ny, Math.max(0, ball.z));
      // Ground drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.groundY, 7 * sp.scale, 3.2 * sp.scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ping pong ball
      const r = 7.2 * sp.scale;
      if (ball.smash) {
        Draw.glossySphere(ctx, sp.x, sp.y, r + 1.5, '#fef08a', '#f97316', '#dc2626', false);
      } else {
        Draw.glossySphere(ctx, sp.x, sp.y, r, '#ffffff', '#f1f5f9', '#cbd5e1', false);
      }
    }

    function drawScoreboard() {
      ctx.fillStyle = 'rgba(15,23,42,0.72)';
      ctx.beginPath(); ctx.roundRect(W * 0.5 - 102, 10, 204, 42, 12); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Labels
      ctx.font = '700 10px Cairo, Tajawal, sans-serif';
      ctx.fillStyle = '#86efac';
      ctx.fillText('أنت', W * 0.5 - 52, 20);
      ctx.fillStyle = '#fda4af';
      ctx.fillText('الخصم', W * 0.5 + 52, 20);
      // Numbers
      ctx.font = '900 17px Cairo, Tajawal, sans-serif';
      ctx.fillStyle = '#4ade80';
      ctx.fillText(String(playerPts), W * 0.5 - 52, 37);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 11px Cairo, Tajawal, sans-serif';
      ctx.fillText(`الهدف ${winPts}`, W * 0.5, 31);
      ctx.font = '900 17px Cairo, Tajawal, sans-serif';
      ctx.fillStyle = '#fb7185';
      ctx.fillText(String(aiPts), W * 0.5 + 52, 37);
    }

    function render() {
      fx.beginShake(ctx);
      drawArenaAndTable();
      drawPaddle(aiX, 0.04, false);
      drawBall();
      drawPaddle(playerX, 0.96, true);
      fx.draw(ctx, W, H);
      fx.endShake(ctx);
      drawScoreboard();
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
          buttonText: 'استكمال المباراة ▶',
          secondaryText: 'إعادة المباراة',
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
