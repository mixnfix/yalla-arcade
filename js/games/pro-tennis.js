/* =====================================================================
 * GAME 21: تنس الأبطال (Pro Tennis) — 30 Levels · 3 Grand Slam Courts
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const COURTS = [
    {
      name: 'الملاعب العشبية',
      outer: '#065f46', courtA: '#16a34a', courtB: '#15803d',
      sky: ['#0369a1', '#38bdf8'], dust: '#bbf7d0'
    },
    {
      name: 'الملاعب الترابية',
      outer: '#7c2d12', courtA: '#ea580c', courtB: '#c2410c',
      sky: ['#1e1b4b', '#fb923c'], dust: '#fed7aa'
    },
    {
      name: 'الملاعب الزرقاء الليلية',
      outer: '#0c2340', courtA: '#0284c7', courtB: '#0369a1',
      sky: ['#020617', '#1e3a8a'], dust: '#bae6fd'
    }
  ];

  registerGame('pro-tennis', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.58, 465);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const court = COURTS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const POINTS_TO_WIN = worldIdx === 0 ? 5 : (worldIdx === 1 ? 6 : 7);

    // Move + Super Smash controls below court
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'grid grid-cols-3 gap-2 w-full select-none';
    controls.style.maxWidth = W + 'px';
    wrap.appendChild(controls);

    // 3D Court projection: cx in [-1..1], cz in [0 (player baseline) .. 1 (rival baseline)]
    const TOP_Y = 108, BOT_Y = H - 36;
    const TOP_HW = W * 0.27, BOT_HW = W * 0.44;

    function project(cx, cz, cy = 0) {
      const z = Phys.clamp(cz, -0.15, 1.2);
      const y = Phys.lerp(BOT_Y, TOP_Y, z);
      const hw = Phys.lerp(BOT_HW, TOP_HW, z);
      const s = Phys.lerp(1.0, 0.46, z);
      return { x: W / 2 + cx * hw, y: y - cy * s, groundY: y, scale: s, hw };
    }

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let myPts = 0, aiPts = 0, score = 0, rally = 0, smashCharge = 40, smashArmed = false;
    let resetTimer = 0;
    let moveL = false, moveR = false;
    const keys = { left: false, right: false };
    let dragging = false, dragX0 = 0, px0 = 0;

    let player = { x: 0, swing: 0 };
    let rival = { x: 0, swing: 0 };
    let ball = null, trail = [];

    controls.innerHTML = `
      <button type="button" data-pt="l" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-black text-[var(--foreground)] flex items-center justify-center gap-1"><span>◀</span><span>يسار</span></button>
      <button type="button" data-pt="s" class="btn-tactile h-12 rounded-xl border text-xs font-black flex items-center justify-center gap-1"></button>
      <button type="button" data-pt="r" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-black text-[var(--foreground)] flex items-center justify-center gap-1"><span>يمين</span><span>▶</span></button>
    `;
    const smashBtn = controls.querySelector('[data-pt="s"]');
    const bindHold = (sel, fn) => {
      const b = controls.querySelector(sel);
      b.addEventListener('pointerdown', e => { e.preventDefault(); fn(true); haptic(6); });
      b.addEventListener('pointerup', () => fn(false));
      b.addEventListener('pointerleave', () => fn(false));
      b.addEventListener('pointercancel', () => fn(false));
    };
    bindHold('[data-pt="l"]', v => { moveL = v; });
    bindHold('[data-pt="r"]', v => { moveR = v; });
    smashBtn.onclick = () => {
      if (!running || paused || smashCharge < 100 || smashArmed) return;
      smashArmed = true; smashCharge = 0;
      SFX.shield(); haptic(12);
      fx.popup(W / 2, BOT_Y - 56, '🔥 الضربة الساحقة جاهزة!', '#fde047', 15);
      renderControls();
    };

    function renderControls() {
      const ready = smashCharge >= 100 && !smashArmed;
      smashBtn.disabled = smashCharge < 100 && !smashArmed;
      smashBtn.className = `btn-tactile h-12 rounded-xl border text-xs font-black flex items-center justify-center gap-1 ${
        smashArmed ? 'bg-amber-500 text-white border-amber-200 shadow-md' : (ready ? 'bg-gradient-to-l from-orange-500 to-amber-500 text-white border-amber-300 shadow-md' : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] opacity-60')
      }`;
      smashBtn.textContent = smashArmed ? '🔥 ساحقة جاهزة!' : `🔥 ساحقة ${Math.floor(smashCharge)}%`;
    }

    function serveBall(fromPlayer) {
      rally = 0;
      if (fromPlayer) {
        ball = {
          x: player.x, z: 0.06, y: 24,
          vx: (Math.random() - 0.5) * 0.6,
          vz: 0.92, vy: 120,
          bounced: false, smash: false, lastHit: 'player'
        };
      } else {
        ball = {
          x: rival.x, z: 0.94, y: 26,
          vx: (Math.random() - 0.5) * 0.7,
          vz: -0.82, vy: 125,
          bounced: false, smash: false, lastHit: 'ai'
        };
      }
      trail = [];
    }

    function buildLevel() {
      fx.clear();
      myPts = 0; aiPts = 0; score = 0; rally = 0; smashCharge = 40; smashArmed = false;
      resetTimer = 0; elapsed = 0;
      player = { x: 0, swing: 0 }; rival = { x: 0, swing: 0 };
      serveBall(false);
      renderControls();
      api.onScore(0);
      api.onGoal(`${court.name} · فُز بـ ${POINTS_TO_WIN} نقاط قبل الخصم (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function awardPoint(playerWon, reason) {
      if (playerWon) {
        myPts++;
        score += 100 + rally * 15; api.onScore(score);
        SFX.swish(); haptic(20);
        fx.ring(W / 2, TOP_Y + 35, '#fde047', 74);
        fx.popup(W / 2, H * 0.42, reason, '#fde047', 18);
      } else {
        aiPts++;
        SFX.hit(); haptic(16);
        fx.popup(W / 2, H * 0.58, reason, '#fb7185', 16);
      }

      if (myPts >= POINTS_TO_WIN) {
        running = false;
        const margin = myPts - aiPts;
        const stars = margin >= 3 ? 3 : (margin >= 2 ? 2 : 1);
        score += margin * 80; api.onScore(score);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `بطل التنس! المستوى ${level}`,
          subtitle: `${court.name} · النتيجة ${myPts} - ${aiPts}`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 30 ? 'المباراة التالية' : 'إعادة المباراة',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      } else if (aiPts >= POINTS_TO_WIN) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({
          title: 'انتهت المباراة! 🎾',
          subtitle: `النتيجة ${myPts} - ${aiPts}`,
          scoreText: `النقاط: ${score}`,
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
      } else {
        ball = null;
        resetTimer = 0.85;
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);
      if (player.swing > 0) player.swing = Math.max(0, player.swing - dt * 4.5);
      if (rival.swing > 0) rival.swing = Math.max(0, rival.swing - dt * 4.5);

      const l = keys.left || moveL, r = keys.right || moveR;
      if (l && !r) player.x -= 1.85 * dt;
      if (r && !l) player.x += 1.85 * dt;
      player.x = Phys.clamp(player.x, -0.96, 0.96);

      if (resetTimer > 0) {
        resetTimer -= dt;
        if (resetTimer <= 0) serveBall(aiPts >= myPts);
        return;
      }

      // Rival AI tracks ball across baseline (fairly beatable with angled shots & Super Smash!)
      const aiSpd = Math.min(1.62, 0.86 + subLvl * 0.045 + worldIdx * 0.22);
      const aiTargetX = ball && ball.vz > 0 ? Phys.clamp(ball.x, -0.92, 0.92) : 0;
      const adx = aiTargetX - rival.x;
      if (Math.abs(adx) > 0.02) rival.x += Math.sign(adx) * Math.min(Math.abs(adx), aiSpd * dt);

      if (!ball) return;

      // 3D Ball trajectory
      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;
      ball.vy -= 360 * dt;
      ball.y += ball.vy * dt;

      // Ground bounce
      if (ball.y <= 0) {
        ball.y = 0;
        ball.vy = Math.abs(ball.vy) * 0.68;
        if (ball.vy < 85) ball.vy = 95;
        const bp = project(ball.x, ball.z, 0);
        fx.burst(bp.x, bp.groundY, court.dust, 5, 65);
        SFX.tap();
      }

      // Player baseline hit check!
      if (ball.vz < 0 && ball.z <= 0.14 && ball.z >= -0.06) {
        const dx = ball.x - player.x;
        if (Math.abs(dx) < 0.34) {
          player.swing = 1.0;
          rally++;
          const isSmash = smashArmed;
          smashArmed = false;
          if (!isSmash) smashCharge = Math.min(100, smashCharge + 34);
          renderControls();

          const aimX = Phys.clamp(dx * 2.5 + (Math.random() - 0.5) * 0.25, -0.95, 0.95);
          const spdZ = isSmash ? 1.52 : Math.min(1.22, 0.94 + rally * 0.03);
          ball.vz = spdZ;
          ball.vx = (aimX - ball.x) * spdZ * 0.95;
          ball.vy = isSmash ? 115 : 155;
          ball.smash = isSmash;
          ball.lastHit = 'player';
          score += isSmash ? 45 : 15; api.onScore(score);

          const bp = project(ball.x, ball.z, ball.y);
          if (isSmash) {
            SFX.explode(); haptic(18); fx.shake(6); fx.freeze(0.03);
            fx.ring(bp.x, bp.y, '#fde047', 60);
            fx.burst(bp.x, bp.y, '#fb923c', 18, 175);
            fx.popup(bp.x, bp.y - 20, '🔥 ضربة ساحقة!', '#fde047', 16);
          } else {
            SFX.rim(); haptic(9);
            fx.burst(bp.x, bp.y, '#fef08a', 8, 110);
          }
        }
      }

      // Rival baseline hit check!
      if (ball.vz > 0 && ball.z >= 0.88 && ball.z <= 1.06) {
        const reach = ball.smash ? 0.19 : 0.28;
        if (Math.abs(ball.x - rival.x) < reach) {
          rival.swing = 1.0;
          rally++;
          const targetX = (Math.random() - 0.5) * 1.48;
          const spdZ = Math.min(1.16, 0.84 + subLvl * 0.02 + worldIdx * 0.08);
          ball.vz = -spdZ;
          ball.vx = (targetX - ball.x) * spdZ * 0.85;
          ball.vy = 152;
          ball.smash = false;
          ball.lastHit = 'ai';
          SFX.wood();
          const bp = project(ball.x, ball.z, ball.y);
          fx.burst(bp.x, bp.y, '#fda4af', 6, 90);
        }
      }

      // Point scored checks
      if (ball.z > 1.12) { awardPoint(true, ball.smash ? '🔥 نقطة ساحقة!' : '🎾 نقطة رائعة!'); return; }
      if (ball.z < -0.10) { awardPoint(false, 'نقطة للخصم!'); return; }

      const pt = project(ball.x, ball.z, ball.y);
      trail.push({ x: pt.x, y: pt.y, r: 9 * pt.scale, life: 0.25, smash: ball.smash });
      if (trail.length > 16) trail.shift();
      trail.forEach(t => { t.life -= dt; });
      trail = trail.filter(t => t.life > 0);
    }

    function drawPlayer(px, pz, isMe, swing) {
      const p = project(px, pz, 0);
      const s = p.scale;
      ctx.save(); ctx.translate(p.x, p.y);
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath(); ctx.ellipse(0, 4 * s, 16 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
      // Athlete jersey & shorts
      ctx.fillStyle = isMe ? '#0284c7' : '#e11d48';
      ctx.beginPath(); ctx.roundRect(-10 * s, -30 * s, 20 * s, 22 * s, 6 * s); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-9 * s, -10 * s, 7 * s, 12 * s); ctx.fillRect(2 * s, -10 * s, 7 * s, 12 * s);
      // Head + headband
      Draw.glossySphere(ctx, 0, -39 * s, 9 * s, '#fed7aa', '#fb923c', '#9a3412', false);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-9 * s, -43 * s, 18 * s, 3 * s);
      // Tennis Racket swinging with cross-hatched string mesh!
      ctx.save();
      ctx.translate(12 * s, -22 * s);
      ctx.rotate((isMe ? -0.4 : 0.4) - swing * 1.4);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = Math.max(1, 3 * s);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(14 * s, -10 * s); ctx.stroke();
      ctx.save();
      ctx.translate(20 * s, -16 * s);
      ctx.rotate(0.5);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = Math.max(0.5, 0.8 * s);
      ctx.beginPath();
      ctx.moveTo(-4 * s, -8 * s); ctx.lineTo(-4 * s, 8 * s);
      ctx.moveTo(0, -10 * s); ctx.lineTo(0, 10 * s);
      ctx.moveTo(4 * s, -8 * s); ctx.lineTo(4 * s, 8 * s);
      ctx.moveTo(-6 * s, -4 * s); ctx.lineTo(6 * s, -4 * s);
      ctx.moveTo(-7 * s, 0); ctx.lineTo(7 * s, 0);
      ctx.moveTo(-6 * s, 4 * s); ctx.lineTo(6 * s, 4 * s);
      ctx.stroke();
      ctx.strokeStyle = isMe ? '#38bdf8' : '#fda4af'; ctx.lineWidth = Math.max(1, 2.5 * s);
      ctx.beginPath(); ctx.ellipse(0, 0, Math.max(1, 8 * s), Math.max(1, 11 * s), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      ctx.restore();
      ctx.restore();
    }

    function draw() {
      fx.beginShake(ctx);
      // Stadium sky with dual floodlight glows & crowd tier dots
      const sky = ctx.createLinearGradient(0, 0, 0, TOP_Y);
      sky.addColorStop(0, court.sky[0]); sky.addColorStop(1, court.sky[1]);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, TOP_Y);
      Draw.ambientGlow(ctx, 42, 16, 86, '#fde047', 0.28);
      Draw.ambientGlow(ctx, W - 42, 16, 86, '#fde047', 0.28);
      ctx.fillStyle = 'rgba(15,23,42,0.52)';
      ctx.fillRect(0, Math.max(0, TOP_Y - 34), W, 34);
      for (let i = 0; i < 34; i++) {
        const cx = ((i * 37 + 11) % W);
        const cy = Math.max(6, TOP_Y - 8 - ((i * 19) % 24));
        ctx.fillStyle = i % 3 === 0 ? 'rgba(253,224,71,0.55)' : (i % 3 === 1 ? 'rgba(56,189,248,0.5)' : 'rgba(244,63,94,0.48)');
        ctx.beginPath(); ctx.arc(cx, cy, 1.8, 0, Math.PI * 2); ctx.fill();
      }

      // Court outer surround
      ctx.fillStyle = court.outer; ctx.fillRect(0, TOP_Y, W, H - TOP_Y);

      // 3D Perspective Tennis Court Surface
      ctx.fillStyle = court.courtA;
      ctx.beginPath();
      ctx.moveTo(W / 2 - TOP_HW, TOP_Y); ctx.lineTo(W / 2 + TOP_HW, TOP_Y);
      ctx.lineTo(W / 2 + BOT_HW, BOT_Y); ctx.lineTo(W / 2 - BOT_HW, BOT_Y);
      ctx.closePath(); ctx.fill();

      // Alternating mowed/rolled court surface bands
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let b = 0; b < 5; b++) {
        const z0 = b * 0.2, z1 = z0 + 0.1;
        const p0 = project(0, z0), p1 = project(0, z1);
        ctx.beginPath();
        ctx.moveTo(W / 2 - p0.hw, p0.groundY); ctx.lineTo(W / 2 + p0.hw, p0.groundY);
        ctx.lineTo(W / 2 + p1.hw, p1.groundY); ctx.lineTo(W / 2 - p1.hw, p1.groundY);
        ctx.closePath(); ctx.fill();
      }

      // Inner service box tint
      const sTop = project(0, 0.78), sBot = project(0, 0.22);
      ctx.fillStyle = court.courtB;
      ctx.beginPath();
      ctx.moveTo(W / 2 - sTop.hw * 0.78, sTop.groundY); ctx.lineTo(W / 2 + sTop.hw * 0.78, sTop.groundY);
      ctx.lineTo(W / 2 + sBot.hw * 0.78, sBot.groundY); ctx.lineTo(W / 2 - sBot.hw * 0.78, sBot.groundY);
      ctx.closePath(); ctx.fill();

      // Crisp White Court Lines
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - TOP_HW, TOP_Y); ctx.lineTo(W / 2 + TOP_HW, TOP_Y);
      ctx.lineTo(W / 2 + BOT_HW, BOT_Y); ctx.lineTo(W / 2 - BOT_HW, BOT_Y); ctx.closePath();
      ctx.moveTo(W / 2, sTop.groundY); ctx.lineTo(W / 2, sBot.groundY);
      ctx.moveTo(W / 2 - sTop.hw * 0.78, sTop.groundY); ctx.lineTo(W / 2 + sTop.hw * 0.78, sTop.groundY);
      ctx.moveTo(W / 2 - sBot.hw * 0.78, sBot.groundY); ctx.lineTo(W / 2 + sBot.hw * 0.78, sBot.groundY);
      ctx.stroke();

      // Rival behind net
      drawPlayer(rival.x, 0.96, false, rival.swing);

      // Center Net at z = 0.5 with side posts & white center strap
      const net = project(0, 0.5);
      ctx.fillStyle = 'rgba(15,23,42,0.35)';
      ctx.fillRect(W / 2 - net.hw - 8, net.groundY - 22, (net.hw + 8) * 2, 22);
      ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 1;
      for (let x = W / 2 - net.hw; x <= W / 2 + net.hw; x += 14) {
        ctx.beginPath(); ctx.moveTo(x, net.groundY - 22); ctx.lineTo(x, net.groundY); ctx.stroke();
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(W / 2 - net.hw - 11, net.groundY - 25, 5, 28);
      ctx.fillRect(W / 2 + net.hw + 6, net.groundY - 25, 5, 28);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(W / 2 - 2.5, net.groundY - 22, 5, 22);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(W / 2 - net.hw - 8, net.groundY - 22); ctx.lineTo(W / 2 + net.hw + 8, net.groundY - 22); ctx.stroke();

      // Ball Trail & Tennis Ball
      trail.forEach(t => {
        const a = Math.max(0, t.life / 0.25);
        ctx.fillStyle = t.smash ? `rgba(249, 115, 22, ${a * 0.72})` : `rgba(254, 240, 138, ${a * 0.42})`;
        ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(0.5, t.r * a), 0, Math.PI * 2); ctx.fill();
      });

      if (ball) {
        const bp = project(ball.x, ball.z, ball.y);
        const r = Math.max(4.5, 9 * bp.scale);
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath(); ctx.ellipse(bp.x, bp.groundY, r * 0.95, Math.max(1, r * 0.42), 0, 0, Math.PI * 2); ctx.fill();
        if (ball.smash) Draw.ambientGlow(ctx, bp.x, bp.y, r * 2.5, '#f97316', 0.55);
        Draw.glossySphere(ctx, bp.x, bp.y, r, '#fef9c3', '#d9f99d', '#65a30d', false);
      }

      // Player at near baseline
      drawPlayer(player.x, 0.04, true, player.swing);

      // Scoreboard HUD
      Draw.hudPill(ctx, W / 2 - 78, 12, 156, 34);
      ctx.font = '900 15px Cairo, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#38bdf8'; ctx.fillText(`أنت ${myPts}`, W / 2 - 36, 29);
      ctx.fillStyle = '#94a3b8'; ctx.fillText('-', W / 2, 29);
      ctx.fillStyle = '#fb7185'; ctx.fillText(`${aiPts} الخصم`, W / 2 + 38, 29);

      fx.draw(ctx, W, H);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function mapX(cx) { const r = canvas.getBoundingClientRect(); return ((cx - r.left) / r.width) * W; }
    const onD = e => { if (e.target.closest('button')) return; dragging = true; dragX0 = mapX(e.clientX); px0 = player.x; };
    const onM = e => {
      if (!dragging) return;
      player.x = Phys.clamp(px0 + (mapX(e.clientX) - dragX0) / (BOT_HW * 0.95), -0.96, 0.96);
    };
    const onU = () => { dragging = false; };
    const onKD = e => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
      if (e.key === ' ' && smashCharge >= 100 && !smashArmed) { smashArmed = true; smashCharge = 0; SFX.shield(); renderControls(); }
    };
    const onKU = e => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
    };

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU);
    window.addEventListener('pointercancel', onU);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل المباراة', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() {
        running = false; cancelAnimationFrame(raf);
        frame.removeEventListener('pointerdown', onD);
        window.removeEventListener('pointermove', onM);
        window.removeEventListener('pointerup', onU);
        window.removeEventListener('pointercancel', onU);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
