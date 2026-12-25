/* =====================================================================
 * GAME 18: هوكي الأبطال (Air Hockey) — 30 Levels · 3 Arenas · Smart AI
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const ARENAS = [
    {
      name: 'صالة الجليد الكلاسيكية',
      ice: ['#e0f2fe', '#bae6fd'], rail: '#0284c7', line: 'rgba(225, 29, 72, 0.35)',
      circle: 'rgba(2, 132, 199, 0.35)', dark: false
    },
    {
      name: 'حلبة النيون الليلية',
      ice: ['#081428', '#0c213f'], rail: '#38bdf8', line: 'rgba(56, 189, 248, 0.42)',
      circle: 'rgba(250, 204, 21, 0.42)', dark: true
    },
    {
      name: 'استاد الذهب العالمي',
      ice: ['#111827', '#1e293b'], rail: '#facc15', line: 'rgba(250, 204, 21, 0.45)',
      circle: 'rgba(52, 211, 153, 0.42)', dark: true
    }
  ];

  registerGame('air-hockey', function (container, api, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.65, 510);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const arena = ARENAS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const GOALS_TO_WIN = worldIdx === 0 ? 4 : (worldIdx === 1 ? 5 : 6);
    const GOAL_W = Math.max(106, 128 - worldIdx * 8);
    const GOAL_L = (W - GOAL_W) / 2;
    const GOAL_R = GOAL_L + GOAL_W;
    const PAD = 10;
    const CORNER = 34;

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let myGoals = 0, aiGoals = 0, score = 0, resetTimer = 0;
    let hitFxCd = 0, stuckTimer = 0;

    let player = { x: W / 2, y: H - 72, vx: 0, vy: 0, tx: W / 2, ty: H - 72, r: 22 };
    let ai = { x: W / 2, y: 72, vx: 0, vy: 0, r: 22 };
    let puck = { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 13, boosted: false };
    let trail = [];
    let bumpers = [];
    let boostRing = null;
    let dragging = false;

    function servePuck(towardsPlayer) {
      puck = {
        x: W / 2, y: H / 2 + (towardsPlayer ? 36 : -36),
        vx: (Math.random() - 0.5) * 90,
        vy: towardsPlayer ? 120 : -120,
        r: 13, boosted: false
      };
      trail = [];
      stuckTimer = 0;
    }

    function buildLevel() {
      fx.clear();
      myGoals = 0; aiGoals = 0; score = 0; resetTimer = 0; elapsed = 0;
      hitFxCd = 0; stuckTimer = 0;
      player = { x: W / 2, y: H - 72, vx: 0, vy: 0, tx: W / 2, ty: H - 72, r: 22 };
      ai = { x: W / 2, y: 72, vx: 0, vy: 0, r: 22 };
      dragging = false;

      // Exciting arena twists across 30 levels
      bumpers = [];
      if (level >= 6 && level <= 15) {
        bumpers.push({ x: W * 0.24, y: H / 2, r: 13 }, { x: W * 0.76, y: H / 2, r: 13 });
      } else if (level >= 22) {
        bumpers.push({ x: W * 0.22, y: H * 0.42, r: 12 }, { x: W * 0.78, y: H * 0.58, r: 12 });
      }
      boostRing = level >= 12 ? { x: W / 2, y: H / 2, r: 26 } : null;

      servePuck(true);
      api.onScore(0);
      api.onGoal(`${arena.name} · سجّل ${GOALS_TO_WIN} أهداف قبل الخصم (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function resolveCornerBevels() {
      // 45-degree beveled corners prevent the puck from ever wedging into a 90-degree pocket
      const corners = [
        { cx: PAD + CORNER, cy: PAD + CORNER, nx: 0.7071, ny: 0.7071 },
        { cx: W - PAD - CORNER, cy: PAD + CORNER, nx: -0.7071, ny: 0.7071 },
        { cx: PAD + CORNER, cy: H - PAD - CORNER, nx: 0.7071, ny: -0.7071 },
        { cx: W - PAD - CORNER, cy: H - PAD - CORNER, nx: -0.7071, ny: -0.7071 }
      ];
      for (const c of corners) {
        const d = (puck.x - c.cx) * c.nx + (puck.y - c.cy) * c.ny;
        const limit = -CORNER * 0.7071 + puck.r;
        if (d < limit) {
          const push = limit - d + 0.5;
          puck.x += c.nx * push;
          puck.y += c.ny * push;
          const vn = puck.vx * c.nx + puck.vy * c.ny;
          if (vn < 0) {
            puck.vx -= 1.92 * vn * c.nx;
            puck.vy -= 1.92 * vn * c.ny;
          }
          if (Math.hypot(puck.vx, puck.vy) < 160) {
            puck.vx += c.nx * 140;
            puck.vy += c.ny * 140;
          }
        }
      }
    }

    function resolveMalletHit(m, isPlayer) {
      const dx = puck.x - m.x, dy = puck.y - m.y;
      const dist = Math.hypot(dx, dy);
      const minD = puck.r + m.r;
      if (dist < minD && dist > 0.01) {
        const nx = dx / dist, ny = dy / dist;
        const nearWall = puck.x < PAD + puck.r + 6 || puck.x > W - PAD - puck.r - 6 ||
                         puck.y < PAD + puck.r + 6 || puck.y > H - PAD - puck.r - 6;

        if (nearWall) {
          // Anti-pin escape: kick puck cleanly toward center arena & nudge mallet away
          const toCx = W / 2 - puck.x, toCy = H / 2 - puck.y;
          const toCd = Math.hypot(toCx, toCy) || 1;
          const inX = toCx / toCd, inY = toCy / toCd;
          puck.x += inX * 8;
          puck.y += inY * 8;
          puck.vx = inX * 290;
          puck.vy = inY * 290;
          if (!isPlayer) {
            m.x = Phys.clamp(m.x - nx * 8, PAD + m.r + 12, W - PAD - m.r - 12);
            m.y = Phys.clamp(m.y - ny * 8, PAD + m.r + 16, H / 2 - m.r - 6);
          }
        } else {
          puck.x = m.x + nx * (minD + 1);
          puck.y = m.y + ny * (minD + 1);
          const rvx = puck.vx - m.vx, rvy = puck.vy - m.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            puck.vx -= 1.85 * vn * nx;
            puck.vy -= 1.85 * vn * ny;
          }
          puck.vx += m.vx * 0.65;
          puck.vy += m.vy * 0.65;

          const maxSpd = 660;
          const spd = Math.hypot(puck.vx, puck.vy);
          if (spd > maxSpd) { puck.vx = (puck.vx / spd) * maxSpd; puck.vy = (puck.vy / spd) * maxSpd; }
          if (spd < 190) { puck.vx = nx * 220; puck.vy = ny * 220; }
        }

        if (hitFxCd <= 0) {
          hitFxCd = 0.07;
          SFX.rim(); haptic(isPlayer ? 12 : 6);
          fx.burst(puck.x - nx * puck.r, puck.y - ny * puck.r, isPlayer ? '#38bdf8' : '#fb7185', 8, 140);
          if (Math.hypot(puck.vx, puck.vy) > 460) fx.shake(4);
        }
      }
    }

    function onGoalScored(playerScored) {
      if (playerScored) {
        myGoals++;
        score += 120; api.onScore(score);
        SFX.swish(); haptic(22); fx.shake(8);
        fx.ring(puck.x, PAD + 14, '#fde047', 86);
        fx.burst(puck.x, PAD + 16, '#4ade80', 26, 200);
        fx.popup(W / 2, H * 0.36, '⚽ جوووول رائع!', '#fde047', 20);
      } else {
        aiGoals++;
        SFX.hit(); haptic(20); fx.shake(7);
        fx.burst(puck.x, H - PAD - 16, '#fb7185', 20, 170);
        fx.popup(W / 2, H * 0.64, 'هدف للخصم!', '#fb7185', 18);
      }

      if (myGoals >= GOALS_TO_WIN) {
        running = false;
        const margin = myGoals - aiGoals;
        const stars = margin >= 3 ? 3 : (margin >= 2 ? 2 : 1);
        score += margin * 80; api.onScore(score);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `بطل الهوكي! المستوى ${level}`,
          subtitle: `${arena.name} · النتيجة ${myGoals} - ${aiGoals}`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      } else if (aiGoals >= GOALS_TO_WIN) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({
          title: 'انتهت المباراة!',
          subtitle: `النتيجة ${myGoals} - ${aiGoals}`,
          scoreText: `النقاط: ${score}`,
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
      } else {
        resetTimer = 0.75;
        puck.vx = 0; puck.vy = 0;
        puck.x = W / 2; puck.y = H / 2;
        stuckTimer = 0;
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      if (hitFxCd > 0) hitFxCd = Math.max(0, hitFxCd - dt);
      fx.update(dt);

      // Player mallet smooth follow with real velocity computation
      const prevPx = player.x, prevPy = player.y;
      player.tx = Phys.clamp(player.tx, PAD + player.r + 4, W - PAD - player.r - 4);
      player.ty = Phys.clamp(player.ty, H / 2 + player.r + 4, H - PAD - player.r - 4);
      player.x += (player.tx - player.x) * Math.min(1, dt * 22);
      player.y += (player.ty - player.y) * Math.min(1, dt * 22);
      player.vx = (player.x - prevPx) / Math.max(0.008, dt);
      player.vy = (player.y - prevPy) / Math.max(0.008, dt);

      if (resetTimer > 0) {
        resetTimer -= dt;
        if (resetTimer <= 0) servePuck(aiGoals >= myGoals);
        return;
      }

      // Adaptive AI Opponent — smartly backs off from corners so puck never gets pinned!
      const aiMaxSpd = Math.min(340, 155 + subLvl * 11 + worldIdx * 48);
      const puckInTopCorner = puck.y < PAD + 56 && (puck.x < PAD + 62 || puck.x > W - PAD - 62);
      let aiTx = W / 2, aiTy = 74;
      if (puck.y < H / 2 + 12 && !puckInTopCorner && puck.y >= ai.y - 6) {
        // Attack or intercept puck cleanly in AI's half
        aiTx = Phys.clamp(puck.x + puck.vx * 0.08, PAD + ai.r + 14, W - PAD - ai.r - 14);
        aiTy = Phys.clamp(puck.y - 12, PAD + ai.r + 16, H / 2 - ai.r - 6);
      } else {
        // Defend goal mouth or step back to let corner/behind pucks escape
        aiTx = Phys.clamp(W / 2 + (puck.x - W / 2) * 0.48, GOAL_L + 10, GOAL_R - 10);
        aiTy = 70;
      }
      const prevAx = ai.x, prevAy = ai.y;
      const adx = aiTx - ai.x, ady = aiTy - ai.y;
      const ad = Math.hypot(adx, ady);
      if (ad > 1) {
        const step = Math.min(ad, aiMaxSpd * dt);
        ai.x += (adx / ad) * step;
        ai.y += (ady / ad) * step;
      }
      ai.vx = (ai.x - prevAx) / Math.max(0.008, dt);
      ai.vy = (ai.y - prevAy) / Math.max(0.008, dt);

      // Sub-stepped Puck Physics
      const steps = 4, sdt = dt / steps;
      for (let s = 0; s < steps; s++) {
        puck.x += puck.vx * sdt;
        puck.y += puck.vy * sdt;
        puck.vx *= Math.pow(0.92, sdt);
        puck.vy *= Math.pow(0.92, sdt);

        // Center Speed Boost Ring on levels 12+
        if (boostRing && !puck.boosted && Phys.dist(puck.x, puck.y, boostRing.x, boostRing.y) < boostRing.r) {
          const cur = Math.hypot(puck.vx, puck.vy);
          if (cur > 80 && cur < 520) {
            puck.vx *= 1.32; puck.vy *= 1.32;
            puck.boosted = true;
            SFX.launch();
            fx.ring(boostRing.x, boostRing.y, '#fde047', 44);
          }
        } else if (boostRing && Phys.dist(puck.x, puck.y, boostRing.x, boostRing.y) > boostRing.r + 18) {
          puck.boosted = false;
        }

        // Midfield Bumper Pillars
        for (const bp of bumpers) {
          const dx = puck.x - bp.x, dy = puck.y - bp.y;
          const dist = Math.hypot(dx, dy);
          if (dist < puck.r + bp.r && dist > 0.1) {
            const nx = dx / dist, ny = dy / dist;
            puck.x = bp.x + nx * (puck.r + bp.r + 1);
            puck.y = bp.y + ny * (puck.r + bp.r + 1);
            const dot = puck.vx * nx + puck.vy * ny;
            puck.vx = (puck.vx - 2 * dot * nx) * 1.05;
            puck.vy = (puck.vy - 2 * dot * ny) * 1.05;
            if (hitFxCd <= 0) { hitFxCd = 0.06; SFX.rim(); fx.burst(bp.x + nx * bp.r, bp.y + ny * bp.r, '#fde047', 6, 110); }
          }
        }

        resolveMalletHit(player, true);
        resolveMalletHit(ai, false);

        // Side walls
        if (puck.x - puck.r < PAD) { puck.x = PAD + puck.r; puck.vx = Math.abs(puck.vx) * 0.92; if (hitFxCd <= 0) { hitFxCd = 0.06; SFX.tap(); } }
        if (puck.x + puck.r > W - PAD) { puck.x = W - PAD - puck.r; puck.vx = -Math.abs(puck.vx) * 0.92; if (hitFxCd <= 0) { hitFxCd = 0.06; SFX.tap(); } }

        // Top & Bottom walls with Goal Openings
        const inGoalX = puck.x > GOAL_L + puck.r * 0.5 && puck.x < GOAL_R - puck.r * 0.5;
        if (puck.y - puck.r < PAD) {
          if (inGoalX) { onGoalScored(true); return; }
          puck.y = PAD + puck.r; puck.vy = Math.abs(puck.vy) * 0.92; if (hitFxCd <= 0) { hitFxCd = 0.06; SFX.tap(); }
        }
        if (puck.y + puck.r > H - PAD) {
          if (inGoalX) { onGoalScored(false); return; }
          puck.y = H - PAD - puck.r; puck.vy = -Math.abs(puck.vy) * 0.92; if (hitFxCd <= 0) { hitFxCd = 0.06; SFX.tap(); }
        }

        // Beveled 45-degree corners kick puck cleanly away from edges
        resolveCornerBevels();
      }

      // Universal Stuck-Puck Safety Watchdog (if puck stalls near any edge or in AI half)
      const pSpd = Math.hypot(puck.vx, puck.vy);
      const nearEdge = puck.x < PAD + 36 || puck.x > W - PAD - 36 || puck.y < PAD + 36 || puck.y > H - PAD - 36;
      if (pSpd < 55 && (nearEdge || puck.y < H / 2)) {
        stuckTimer += dt;
        if (stuckTimer >= 0.85) {
          stuckTimer = 0;
          const dx = W / 2 - puck.x, dy = H / 2 - puck.y;
          const d = Math.hypot(dx, dy) || 1;
          puck.vx = (dx / d) * 260;
          puck.vy = (dy / d) * 260;
          fx.ring(puck.x, puck.y, '#fde047', 34);
        }
      } else {
        stuckTimer = 0;
      }

      trail.push({ x: puck.x, y: puck.y, life: 0.22, fast: pSpd > 360 });
      if (trail.length > 16) trail.shift();
      trail.forEach(t => { t.life -= dt; });
      trail = trail.filter(t => t.life > 0);
    }

    function drawMallet(x, y, r, hi, mid, lo) {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.beginPath(); ctx.arc(x, y + 4, r, 0, Math.PI * 2); ctx.fill();
      Draw.glossySphere(ctx, x, y, r, hi, mid, lo, false);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, Math.max(1, r * 0.56), 0, Math.PI * 2); ctx.stroke();
      // 3D raised inner handle knob
      Draw.glossySphere(ctx, x, y - 1, Math.max(2, r * 0.42), '#ffffff', hi, mid, false);
    }

    function draw() {
      fx.beginShake(ctx);
      // Ice Rink surface
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, arena.ice[0]); bg.addColorStop(1, arena.ice[1]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Diagonal brushed-ice specular streaks
      ctx.save();
      ctx.fillStyle = arena.dark ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.moveTo(W * 0.1, 0); ctx.lineTo(W * 0.3, 0); ctx.lineTo(0, H * 0.52); ctx.lineTo(0, H * 0.32); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(W * 0.65, 0); ctx.lineTo(W * 0.8, 0); ctx.lineTo(W * 0.18, H); ctx.lineTo(W * 0.02, H); ctx.closePath(); ctx.fill();
      ctx.restore();

      // Rink Markings: Center Line, Center Circle, Goal Creases
      ctx.strokeStyle = arena.line; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(PAD, H / 2); ctx.lineTo(W - PAD, H / 2); ctx.stroke();
      ctx.strokeStyle = arena.circle; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(W / 2, H / 2, 52, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, PAD, GOAL_W * 0.52, 0, Math.PI); ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, H - PAD, GOAL_W * 0.52, Math.PI, 0); ctx.stroke();

      // Speed Boost Ring in center
      if (boostRing) {
        Draw.ambientGlow(ctx, boostRing.x, boostRing.y, boostRing.r * 1.9, '#facc15', 0.25);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)'; ctx.lineWidth = 2.5; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(boostRing.x, boostRing.y, boostRing.r, elapsed * 2, elapsed * 2 + Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fde047'; ctx.font = '900 13px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('⚡', boostRing.x, boostRing.y + 1);
      }

      // Outer Arena Rails with beveled corners (leaving crisp open Goal Mouths!)
      ctx.strokeStyle = arena.rail; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(GOAL_L, PAD); ctx.lineTo(PAD + CORNER, PAD); ctx.lineTo(PAD, PAD + CORNER);
      ctx.lineTo(PAD, H - PAD - CORNER); ctx.lineTo(PAD + CORNER, H - PAD); ctx.lineTo(GOAL_L, H - PAD);
      ctx.moveTo(GOAL_R, PAD); ctx.lineTo(W - PAD - CORNER, PAD); ctx.lineTo(W - PAD, PAD + CORNER);
      ctx.lineTo(W - PAD, H - PAD - CORNER); ctx.lineTo(W - PAD - CORNER, H - PAD); ctx.lineTo(GOAL_R, H - PAD);
      ctx.stroke();

      // Glowing Goal Slots with neon bloom
      Draw.ambientGlow(ctx, W / 2, PAD, GOAL_W * 0.6, '#f43f5e', 0.3);
      Draw.ambientGlow(ctx, W / 2, H - PAD, GOAL_W * 0.6, '#38bdf8', 0.3);
      ctx.fillStyle = 'rgba(244, 63, 94, 0.35)'; ctx.fillRect(GOAL_L, 2, GOAL_W, PAD - 1);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)'; ctx.fillRect(GOAL_L, H - PAD + 1, GOAL_W, PAD - 1);

      // Midfield Bumper Pillars
      bumpers.forEach(bp => {
        Draw.glossySphere(ctx, bp.x, bp.y, bp.r, '#fef08a', '#f59e0b', '#92400e', false);
      });

      // Puck Trail
      trail.forEach(t => {
        const a = Math.max(0, t.life / 0.22);
        ctx.fillStyle = t.fast ? `rgba(251, 146, 60, ${a * 0.65})` : `rgba(250, 204, 21, ${a * 0.32})`;
        ctx.beginPath(); ctx.arc(t.x, t.y, Math.max(0.5, puck.r * a * 0.85), 0, Math.PI * 2); ctx.fill();
      });

      // Glowing Golden Puck
      if (resetTimer <= 0) {
        Draw.ambientGlow(ctx, puck.x, puck.y, puck.r * 2.1, '#fbbf24', 0.4);
        Draw.glossySphere(ctx, puck.x, puck.y, puck.r, '#fef9c3', '#f59e0b', '#78350f', false);
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(puck.x, puck.y, Math.max(1, puck.r - 2), 0, Math.PI * 2); ctx.stroke();
      }

      // Opponent (Crimson) & Player (Cyan) Mallets
      drawMallet(ai.x, ai.y, ai.r, '#fda4af', '#e11d48', '#881337');
      drawMallet(player.x, player.y, player.r, '#bae6fd', '#0284c7', '#0c4a6e');

      // Scoreboard badges on side with frosted pills
      Draw.hudPill(ctx, 12, H / 2 - 40, 30, 32);
      Draw.hudPill(ctx, 12, H / 2 + 10, 30, 32);
      ctx.font = '900 20px Cairo, system-ui';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = arena.dark ? 'rgba(251, 113, 133, 0.92)' : 'rgba(251, 113, 133, 0.95)';
      ctx.fillText(String(aiGoals), 27, H / 2 - 23);
      ctx.fillStyle = arena.dark ? 'rgba(56, 189, 248, 0.95)' : 'rgba(125, 211, 252, 0.98)';
      ctx.fillText(String(myGoals), 27, H / 2 + 27);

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
    const onD = e => {
      if (e.target.closest('button') || !running || paused) return;
      dragging = true;
      const p = toC(e);
      player.tx = p.x; player.ty = p.y;
    };
    const onM = e => {
      if (!dragging) return;
      const p = toC(e);
      player.tx = p.x; player.ty = p.y;
    };
    const onU = () => { dragging = false; };

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU); window.addEventListener('pointercancel', onU);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل المباراة', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); window.removeEventListener('pointercancel', onU); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
