/* =====================================================================
 * GAME 9: ركلات الأبطال (Super Curve Kick) — 30 Levels · 3 Stadiums · R2 Curve
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const STADIUMS = [
    {
      name: 'ملعب الحي',
      sky: ['#1e3a8a', '#c2410c', '#fbbf24'],
      stands: '#334155', grassA: '#16a34a', grassB: '#15803d',
      beam: 'rgba(254, 240, 138, 0.28)', confetti: false
    },
    {
      name: 'استاد الأبطال',
      sky: ['#090d24', '#1e1b4b', '#312e81'],
      stands: '#1e293b', grassA: '#15803d', grassB: '#166534',
      beam: 'rgba(186, 230, 253, 0.34)', confetti: false
    },
    {
      name: 'نهائي الكأس الليلي',
      sky: ['#020617', '#1e1b4b', '#713f12'],
      stands: '#0f172a', grassA: '#059669', grassB: '#047857',
      beam: 'rgba(253, 224, 71, 0.38)', confetti: true
    }
  ];

  registerGame('curve-kick', function (container, api, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.64, 505);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const stadium = STADIUMS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const GOAL_NEEDED = Math.min(7, 3 + Math.floor((level - 1) / 5));
    const TOTAL_KICKS = GOAL_NEEDED + (worldIdx === 0 ? 4 : 5);
    const WIND = level >= 8 ? (level % 2 === 0 ? 1 : -1) * (18 + subLvl * 4 + worldIdx * 10) : 0;

    // Goal geometry in screen coordinates (at depth z = 1)
    const GOAL_Y_BOT = 205;
    const GOAL_H = 104;
    const GOAL_Y_TOP = GOAL_Y_BOT - GOAL_H;
    const GOAL_W = Math.min(248, Math.round(W * 0.68));
    const GOAL_L = (W - GOAL_W) / 2;
    const GOAL_R = GOAL_L + GOAL_W;
    const SPOT_Y = H - 62;

    const crowdDots = Array.from({ length: 65 }, (_, i) => ({
      x: ((i * 37) % (W - 20)) + 10,
      y: 72 + ((i * 23) % 58),
      col: ['#fde047', '#38bdf8', '#fb7185', '#4ade80', '#ffffff'][i % 5]
    }));

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, goals = 0, kicksLeft = TOTAL_KICKS, streak = 0;
    let spotX = W / 2;
    let swiping = false, swipePts = [];
    let ball = null, trail = [];
    let keeper = { x: W / 2, vx: 0, dive: 0, diveDir: 0 };
    let wall = { count: 0, x: W / 2, jump: 0 };
    let bonusTarget = { x: GOAL_L + 34, y: GOAL_Y_TOP + 26, r: 22, active: true };
    let netRipple = 0;

    function setupKick() {
      spotX = level >= 4 ? (W * 0.34 + Math.random() * (W * 0.32)) : W / 2;
      keeper = { x: W / 2, vx: 0, dive: 0, diveDir: 0 };
      const wallCount = level < 3 ? 0 : Math.min(4, 1 + Math.floor((level - 1) / 6));
      wall = {
        count: wallCount,
        x: W / 2 + (spotX < W / 2 ? -22 : 22) + (Math.random() - 0.5) * 32,
        jump: 0
      };
      const leftCorner = Math.random() < 0.5;
      bonusTarget = {
        x: leftCorner ? GOAL_L + 36 : GOAL_R - 36,
        y: GOAL_Y_TOP + 28,
        r: 22,
        active: true
      };
    }

    function buildLevel() {
      fx.clear();
      score = 0; goals = 0; kicksLeft = TOTAL_KICKS; streak = 0;
      ball = null; trail = []; swiping = false; swipePts = []; netRipple = 0;
      setupKick();
      api.onScore(0);
      api.onGoal(`${stadium.name} · سجّل ${GOAL_NEEDED} أهداف من ${TOTAL_KICKS} ركلات (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function checkEnd() {
      if (goals >= GOAL_NEEDED) {
        running = false;
        const stars = kicksLeft >= 3 ? 3 : (kicksLeft >= 1 ? 2 : 1);
        score += kicksLeft * 85; api.onScore(score);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `هدّاف البطولة! المستوى ${level}`,
          subtitle: `${stadium.name} · سجلت ${goals} أهداف رائعة`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      } else if (kicksLeft <= 0 && !ball) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({
          title: 'انتهت الركلات!',
          subtitle: `سجلت ${goals} من ${GOAL_NEEDED} — قوّس الكورة حوالين الحائط!`,
          scoreText: `النقاط: ${score}`,
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
      }
    }

    function computeShotFromSwipe(pts) {
      const p0 = pts[0];
      const p1 = pts[pts.length - 1];
      const dy = p0.y - p1.y;
      const dx = p1.x - p0.x;
      // Compute lateral curve from midpoint bow of the player's finger swipe!
      const mid = pts[Math.floor(pts.length / 2)];
      const chordX = (p0.x + p1.x) / 2;
      const bow = mid.x - chordX; // bowing right = curves back left (and vice versa!)
      const curve = Phys.clamp(-bow * 2.4, -145, 145);

      // Map swipe aim onto goal plane (z=1)
      const targetX = Phys.clamp(spotX + dx * 1.15, GOAL_L - 48, GOAL_R + 48);
      const lift = Phys.clamp((dy - 40) / 190, 0.08, 1.08);
      const targetY = GOAL_Y_BOT - 12 - lift * (GOAL_H + 14);
      return { targetX, targetY, curve };
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);
      if (netRipple > 0) netRipple = Math.max(0, netRipple - dt * 2.2);

      // Goalkeeper idle patrol before shot
      if (!ball) {
        const patrolAmp = Math.min(72, 24 + subLvl * 4 + worldIdx * 14);
        const patrolSpd = 1.2 + subLvl * 0.09 + worldIdx * 0.25;
        keeper.x = W / 2 + Math.sin(elapsed * patrolSpd) * patrolAmp;
        keeper.dive = 0;
      }

      if (ball) {
        if (!ball.resolved) {
          ball.t += dt / ball.dur;
          const t = Math.min(1, ball.t);
          // Parabolic 3D-like trajectory + Magnus curve + wind
          const baseX = Phys.lerp(ball.sx, ball.tx, t);
          const curveOffset = Math.sin(t * Math.PI) * ball.curve + (t * t) * WIND * 0.55;
          ball.x = baseX + curveOffset;
          const arcLift = Math.sin(t * Math.PI) * ball.arcH;
          ball.y = Phys.lerp(ball.sy, ball.ty, t) - arcLift;
          ball.z = t;
          ball.rot += (8 + Math.abs(ball.curve) * 0.08) * dt;

          // Defenders jump as ball passes z ~ 0.35
          if (wall.count > 0 && t > 0.28 && t < 0.72) {
            wall.jump = Math.sin(((t - 0.28) / 0.44) * Math.PI) * 18;
          } else {
            wall.jump = 0;
          }

          // Check defending wall block at z ~ 0.50
          if (wall.count > 0 && !ball.wallChecked && t >= 0.50) {
            ball.wallChecked = true;
            const wallHalfW = wall.count * 13;
            const wallTop = 266 - wall.jump;
            if (Math.abs(ball.x - wall.x) < wallHalfW + 6 && ball.y > wallTop) {
              ball.resolved = true;
              ball.outcome = 'blocked';
              ball.rvx = (ball.x >= wall.x ? 1 : -1) * 120;
              ball.rvy = -120;
              streak = 0;
              SFX.hit(); haptic(16); fx.shake(6);
              fx.burst(ball.x, ball.y, '#fbbf24', 14, 150);
              fx.popup(ball.x, ball.y - 20, 'صدّها الحائط!', '#fb7185', 16);
            }
          }

          // Goalkeeper reacts & dives once t > 0.34
          if (!ball.resolved && t > 0.34) {
            const keeperSpeed = 128 + subLvl * 8 + worldIdx * 24;
            const aimX = Phys.clamp(ball.tx + WIND * 0.3, GOAL_L + 22, GOAL_R - 22);
            const diff = aimX - keeper.x;
            keeper.x += Phys.clamp(diff, -keeperSpeed * dt, keeperSpeed * dt);
            keeper.dive = Math.min(1, keeper.dive + dt * 3.4);
            keeper.diveDir = diff >= 0 ? 1 : -1;
          }

          trail.push({ x: ball.x, y: ball.y, r: 16 * (1 - t * 0.54), life: 0.32, curve: Math.abs(ball.curve) > 28 });
          if (trail.length > 22) trail.shift();

          // Arrival at goal line (t >= 1)
          if (!ball.resolved && t >= 1) {
            ball.resolved = true;
            const inWidth = ball.x > GOAL_L + 7 && ball.x < GOAL_R - 7;
            const inHeight = ball.y > GOAL_Y_TOP + 6 && ball.y < GOAL_Y_BOT + 4;
            const hitPost = (Math.abs(ball.x - GOAL_L) <= 9 || Math.abs(ball.x - GOAL_R) <= 9) && ball.y >= GOAL_Y_TOP - 4 && ball.y <= GOAL_Y_BOT + 4;
            const keeperSaved = Math.abs(ball.x - keeper.x) < 28 && Math.abs(ball.y - (GOAL_Y_BOT - 34)) < 38;

            if (inWidth && inHeight && !keeperSaved) {
              ball.outcome = 'goal';
              ball.rvx = 0; ball.rvy = 45;
              goals++; streak++; netRipple = 1.0;
              const hitBonus = bonusTarget.active && Phys.dist(ball.x, ball.y, bonusTarget.x, bonusTarget.y) < bonusTarget.r + 12;
              const isCurved = Math.abs(ball.curve) >= 34;
              const pts = (hitBonus ? 260 : (isCurved ? 170 : 120)) + (streak >= 2 ? 40 : 0);
              score += pts; api.onScore(score);
              SFX.swish(); haptic(20);
              if (hitBonus) { bonusTarget.active = false; fx.freeze(0.04); }
              fx.ring(ball.x, ball.y, hitBonus ? '#fde047' : '#38bdf8', 78);
              fx.burst(ball.x, ball.y, hitBonus ? '#fde047' : '#4ade80', 26, 195);
              const msg = hitBonus ? `🎯 في التسعين! +${pts}` : (isCurved ? `🌀 قذيفة مقوّسة! +${pts}` : `⚽ جوووول! +${pts}`);
              fx.popup(ball.x, ball.y - 16, msg, '#fde047', 18);
            } else if (keeperSaved) {
              ball.outcome = 'saved'; streak = 0;
              ball.rvx = (ball.x >= keeper.x ? 1 : -1) * 140; ball.rvy = -90;
              SFX.hit(); haptic(14);
              fx.burst(keeper.x, ball.y, '#38bdf8', 14, 150);
              fx.popup(keeper.x, ball.y - 24, '🧤 تصدى لها الحارس!', '#fb7185', 16);
            } else if (hitPost) {
              ball.outcome = 'post'; streak = 0;
              ball.rvx = (ball.x < W / 2 ? -1 : 1) * 150; ball.rvy = -100;
              SFX.rim(); haptic(14); fx.shake(5);
              fx.burst(ball.x, ball.y, '#ffffff', 12, 140);
              fx.popup(ball.x, ball.y - 20, 'في العارضة!', '#fbbf24', 16);
            } else {
              ball.outcome = 'miss'; streak = 0;
              ball.rvx = (ball.tx - ball.sx) * 0.4; ball.rvy = -40;
              SFX.tap();
              fx.popup(W / 2, GOAL_Y_TOP - 10, 'خارج المرمى!', '#cbd5e1', 15);
            }
          }
        } else {
          // Physical rebound / net drop after impact
          ball.x += (ball.rvx || 0) * dt;
          ball.rvy = (ball.rvy || 0) + (ball.outcome === 'goal' ? 180 : 420) * dt;
          ball.y = Math.min(GOAL_Y_BOT + 18, ball.y + ball.rvy * dt);
          if (ball.outcome === 'blocked') ball.z = Math.max(0.25, ball.z - dt * 0.35);
          ball.rot += 6 * dt;
          ball.wait = (ball.wait || 0) + dt;
          if (ball.wait >= 0.72) {
            ball = null;
            setupKick();
            checkEnd();
          }
        }
      }

      trail.forEach(tr => { tr.life -= dt; });
      trail = trail.filter(tr => tr.life > 0);
    }

    function drawSoccerBall(x, y, r, rot) {
      Draw.glossySphere(ctx, x, y, r, '#ffffff', '#e2e8f0', '#64748b', false);
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot);
      ctx.beginPath(); ctx.arc(0, 0, r - 0.5, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, r * 0.3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    function drawPitch() {
      // Sky
      const sky = ctx.createLinearGradient(0, 0, 0, 145);
      sky.addColorStop(0, stadium.sky[0]);
      sky.addColorStop(0.55, stadium.sky[1]);
      sky.addColorStop(1, stadium.sky[2]);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 145);

      // Stadium Floodlights
      [48, W - 48].forEach(lx => {
        Draw.ambientGlow(ctx, lx, 22, 92, stadium.beam, 0.42);
        const beam = ctx.createRadialGradient(lx, 26, 4, lx, 26, 145);
        beam.addColorStop(0, stadium.beam); beam.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = beam; ctx.fillRect(0, 0, W, 210);
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(lx - 14, 16, 28, 10);
      });

      // Stadium Stands & Cheering Crowd with camera flashbulbs
      ctx.fillStyle = stadium.stands; ctx.fillRect(0, 68, W, 78);
      crowdDots.forEach((d, idx) => {
        const bounce = netRipple > 0 ? Math.abs(Math.sin(elapsed * 20 + idx)) * 5 : 0;
        ctx.fillStyle = d.col;
        ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.arc(d.x, d.y - bounce, 2.2, 0, Math.PI * 2); ctx.fill();
        if ((idx * 17 + Math.floor(elapsed * 6)) % 53 === 0) {
          ctx.globalAlpha = 0.92; ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(d.x, d.y - bounce, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      });
      ctx.globalAlpha = 1;

      // Glowing LED Stadium Ad-Board Ribbon
      const ledG = ctx.createLinearGradient(0, 140, W, 140);
      ledG.addColorStop(0, '#0284c7'); ledG.addColorStop(0.5, '#fbbf24'); ledG.addColorStop(1, '#10b981');
      ctx.fillStyle = ledG; ctx.fillRect(0, 140, W, 6);
      Draw.ambientGlow(ctx, W * 0.5, 143, W * 0.45, '#fde047', 0.14);

      // Striped Lush Green Pitch
      const stripes = 9;
      const pitchTop = 146;
      const stripeH = (H - pitchTop) / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? stadium.grassA : stadium.grassB;
        ctx.fillRect(0, pitchTop + i * stripeH, W, stripeH + 1);
      }

      // Crisp White Penalty Box Perspective Lines
      ctx.strokeStyle = 'rgba(255,255,255,0.58)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, GOAL_Y_BOT); ctx.lineTo(W, GOAL_Y_BOT);
      ctx.moveTo(46, GOAL_Y_BOT); ctx.lineTo(14, H - 110); ctx.lineTo(W - 14, H - 110); ctx.lineTo(W - 46, GOAL_Y_BOT);
      ctx.stroke();

      // Penalty spot
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.ellipse(spotX, SPOT_Y + 12, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    }

    function drawGoalAndKeeper() {
      // Goal net mesh
      const sway = Math.sin(elapsed * 22) * netRipple * 7;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(GOAL_L, GOAL_Y_TOP, GOAL_W, GOAL_H);

      ctx.strokeStyle = 'rgba(248, 250, 252, 0.42)'; ctx.lineWidth = 1;
      for (let x = GOAL_L + 14; x < GOAL_R; x += 14) {
        ctx.beginPath(); ctx.moveTo(x, GOAL_Y_TOP); ctx.quadraticCurveTo(x + sway, GOAL_Y_TOP + GOAL_H * 0.5, x, GOAL_Y_BOT); ctx.stroke();
      }
      for (let y = GOAL_Y_TOP + 13; y < GOAL_Y_BOT; y += 13) {
        ctx.beginPath(); ctx.moveTo(GOAL_L, y); ctx.quadraticCurveTo(W / 2, y + sway * 0.6, GOAL_R, y); ctx.stroke();
      }

      // Golden Top-Corner Bonus Target (الـ 90)
      if (bonusTarget.active) {
        Draw.ambientGlow(ctx, bonusTarget.x, bonusTarget.y, bonusTarget.r * 2.1, '#facc15', 0.36);
        ctx.save();
        ctx.translate(bonusTarget.x, bonusTarget.y);
        const pulse = 1 + Math.sin(elapsed * 5) * 0.08;
        ctx.scale(pulse, pulse);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, bonusTarget.r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.22)'; ctx.fill();
        ctx.fillStyle = '#fef08a'; ctx.font = '900 11px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★×2', 0, 1);
        ctx.restore();
      }

      // Goalkeeper with jersey stripe & cap
      ctx.save();
      ctx.translate(keeper.x, GOAL_Y_BOT - 24);
      ctx.rotate(keeper.dive * keeper.diveDir * 0.68);
      ctx.fillStyle = '#14b8a6';
      ctx.beginPath(); ctx.roundRect(-12, -16, 24, 28, 7); ctx.fill();
      ctx.fillStyle = '#0f766e'; ctx.fillRect(-3, -16, 6, 28);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-10, 12, 8, 13); ctx.fillRect(2, 12, 8, 13);
      // Outstretched arms + yellow gloves
      ctx.strokeStyle = '#14b8a6'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-11, -10); ctx.lineTo(-24, -18); ctx.moveTo(11, -10); ctx.lineTo(24, -18); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(-25, -19, 5, 0, Math.PI * 2); ctx.arc(25, -19, 5, 0, Math.PI * 2); ctx.fill();
      // Head + goalkeeper cap
      Draw.glossySphere(ctx, 0, -24, 9, '#fed7aa', '#fb923c', '#9a3412', false);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(0, -27, 9, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillRect(-2, -27, 13, 3);
      ctx.restore();

      // White Goalposts & Crossbar with cylindrical highlight
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(GOAL_L, GOAL_Y_BOT); ctx.lineTo(GOAL_L, GOAL_Y_TOP);
      ctx.lineTo(GOAL_R, GOAL_Y_TOP); ctx.lineTo(GOAL_R, GOAL_Y_BOT);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(GOAL_L - 1, GOAL_Y_BOT); ctx.lineTo(GOAL_L - 1, GOAL_Y_TOP - 1);
      ctx.lineTo(GOAL_R - 1, GOAL_Y_TOP - 1); ctx.lineTo(GOAL_R - 1, GOAL_Y_BOT);
      ctx.stroke();
    }

    function drawWall() {
      if (wall.count <= 0) return;
      const spacing = 26;
      const startX = wall.x - ((wall.count - 1) * spacing) / 2;
      for (let i = 0; i < wall.count; i++) {
        const dx = startX + i * spacing;
        const dy = 312 - wall.jump;
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath(); ctx.ellipse(dx, 326, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
        // Defender body
        ctx.fillStyle = '#facc15';
        ctx.beginPath(); ctx.roundRect(dx - 9, dy - 32, 18, 28, 6); ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(dx - 7, dy - 4, 6, 15); ctx.fillRect(dx + 1, dy - 4, 6, 15);
        Draw.glossySphere(ctx, dx, dy - 40, 8, '#fde68a', '#d97706', '#78350f', false);
      }
    }

    function draw() {
      fx.beginShake(ctx);
      drawPitch();
      drawGoalAndKeeper();
      drawWall();

      // Live Swipe Curve Preview
      if (swiping && swipePts.length >= 2 && !ball) {
        const shot = computeShotFromSwipe(swipePts);
        for (let k = 1; k <= 12; k++) {
          const t = k / 12;
          const px = Phys.lerp(spotX, shot.targetX, t) + Math.sin(t * Math.PI) * shot.curve + (t * t) * WIND * 0.55;
          const py = Phys.lerp(SPOT_Y, shot.targetY, t) - Math.sin(t * Math.PI) * 34;
          ctx.fillStyle = Math.abs(shot.curve) > 30 ? `rgba(56, 189, 248, ${0.95 - t * 0.5})` : `rgba(254, 240, 138, ${0.95 - t * 0.5})`;
          ctx.beginPath(); ctx.arc(px, py, Math.max(2.2, 5.2 - t * 2.5), 0, Math.PI * 2); ctx.fill();
        }
      }

      // Fiery Curve Trail
      trail.forEach(tr => {
        const a = Math.max(0, tr.life / 0.32);
        ctx.fillStyle = tr.curve ? `rgba(56, 189, 248, ${a * 0.72})` : `rgba(254, 240, 138, ${a * 0.45})`;
        ctx.beginPath(); ctx.arc(tr.x, tr.y, Math.max(0.5, tr.r * a * 0.9), 0, Math.PI * 2); ctx.fill();
      });

      // Soccer Ball
      if (!ball) {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath(); ctx.ellipse(spotX, SPOT_Y + 14, 15, 5, 0, 0, Math.PI * 2); ctx.fill();
        drawSoccerBall(spotX, SPOT_Y, 17, elapsed * 0.6);
      } else {
        const scale = 1 - ball.z * 0.52;
        const groundY = Phys.lerp(SPOT_Y + 14, GOAL_Y_BOT + 4, ball.z);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath(); ctx.ellipse(ball.x, groundY, Math.max(1, 15 * scale), Math.max(1, 5 * scale), 0, 0, Math.PI * 2); ctx.fill();
        drawSoccerBall(ball.x, ball.y, Math.max(2, 17 * scale), ball.rot);
      }

      // HUD
      Draw.hudPill(ctx, 8, 7, 86, 20);
      Draw.hudPill(ctx, W - (WIND ? 124 : 78), 7, WIND ? 116 : 70, 20);
      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`الأهداف: ${goals}/${GOAL_NEEDED}`, 14, 22);
      ctx.textAlign = 'right';
      ctx.fillText(`الركلات: ${kicksLeft}${WIND ? ` · رياح ${WIND > 0 ? '→' : '←'}` : ''}`, W - 14, 22);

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
      if (e.target.closest('button') || !running || paused || ball || kicksLeft <= 0) return;
      swiping = true;
      swipePts = [toC(e)];
    };
    const onM = e => {
      if (!swiping) return;
      swipePts.push(toC(e));
      if (swipePts.length > 40) swipePts.shift();
    };
    const onU = () => {
      if (!swiping) return;
      swiping = false;
      if (swipePts.length < 2) return;
      const p0 = swipePts[0], p1 = swipePts[swipePts.length - 1];
      if (p0.y - p1.y < 24) return;
      const shot = computeShotFromSwipe(swipePts);
      kicksLeft--;
      ball = {
        sx: spotX, sy: SPOT_Y,
        tx: shot.targetX, ty: shot.targetY,
        x: spotX, y: SPOT_Y, z: 0,
        curve: shot.curve, arcH: 34,
        t: 0, dur: 0.62, rot: 0,
        resolved: false, wallChecked: false
      };
      trail = [];
      SFX.launch(); haptic(12);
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
