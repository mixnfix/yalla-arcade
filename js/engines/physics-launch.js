/* =====================================================================
 * Physics Launch Engines: Slingshot Demolition, Mini-Golf/Billiards, Arc Sports
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, mulberry32, hashStr, Phys, createFX, makeCanvasStage, registerEngine } = global.YallaCore;

  /* ===================================================================
   * ENGINE 1: SLINGSHOT DEMOLITION (Gravity, Momentum, TNT, Wind, Pendulum)
   * =================================================================== */
  registerEngine('slingshot', function (container, api, cfg, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.54, 440);
    const fx = createFX();
    const GROUND_Y = H - 34;
    const ANCHOR = { x: 64, y: GROUND_Y - 58 };
    const GRAV = cfg.gravity || 560;
    const WIND = (cfg.wind || 0) * (0.7 + level * 0.08);
    const BOUNCY = Boolean(cfg.bouncy);
    const PAL = cfg.palette || ['#0f172a', '#1e293b', '#38bdf8', '#f59e0b'];

    let raf = 0, running = true, paused = false, lastTs = 0;
    let shotsLeft = 5, score = 0, settledTimer = 0;
    let dragging = false, pullX = ANCHOR.x, pullY = ANCHOR.y;
    let projectile = null;
    let blocks = [], targets = [];
    let elapsed = 0;

    function buildLevel() {
      const rng = mulberry32(hashStr(cfg.id + '_L' + level));
      blocks = [];
      targets = [];
      projectile = null;
      fx.clear();
      score = 0;
      shotsLeft = Math.max(4, 7 - Math.floor(level / 4));
      api.onScore(0);
      api.onGoal(`دمّر كل الأهداف (${level}/10)`);

      const cols = Math.min(3, 1 + Math.floor((level + 1) / 3));
      const baseX = W * 0.52;
      const spacing = Math.min(54, (W - baseX - 24) / Math.max(1, cols));

      for (let c = 0; c < cols; c++) {
        const cx = baseX + c * spacing + 14;
        const tiers = Math.min(3, 1 + Math.floor((level + c) / 3));
        for (let t = 0; t < tiers; t++) {
          const yBot = GROUND_Y - t * 44;
          const isIce = cfg.material === 'ice';
          const isTnt = cfg.explosive && t === 0 && c === Math.floor(cols / 2);
          // Two pillars + top beam
          blocks.push({
            x: cx - 18, y: yBot - 34, w: 10, h: 34, vx: 0, vy: 0,
            hp: isIce ? 1 : (level >= 5 ? 2 : 1),
            type: isTnt ? 'tnt' : (isIce ? 'ice' : 'wood')
          });
          blocks.push({
            x: cx + 10, y: yBot - 34, w: 10, h: 34, vx: 0, vy: 0,
            hp: isIce ? 1 : 2,
            type: isIce ? 'ice' : 'wood'
          });
          blocks.push({
            x: cx - 20, y: yBot - 44, w: 42, h: 10, vx: 0, vy: 0,
            hp: level >= 6 ? 2 : 1,
            type: isTnt ? 'tnt' : (isIce ? 'ice' : 'stone')
          });
        }
        // Place target inside or on top
        const ty = GROUND_Y - 12 - (rng() < 0.5 ? 0 : 44 * Math.min(2, Math.floor((level + c) / 3)));
        targets.push({
          x: cx + 1, y: ty, r: 12, vx: 0, vy: 0, alive: true,
          pendulum: Boolean(cfg.pendulum && c % 2 === 0),
          anchorX: cx + 1, anchorY: 42, len: Math.max(70, ty - 42),
          phase: rng() * Math.PI * 2
        });
      }

      // Extra TNT crate for explosive levels
      if (cfg.explosive || level >= 4) {
        blocks.push({
          x: baseX - 24, y: GROUND_Y - 22, w: 20, h: 22, vx: 0, vy: 0,
          hp: 1, type: 'tnt'
        });
      }
      running = true;
      paused = false;
      overlay.hide();
      lastTs = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }

    function explodeAt(ex, ey) {
      SFX.explode();
      haptic(28);
      fx.shake(10);
      fx.burst(ex, ey, '#f97316', 24, 210);
      fx.popup(ex, ey - 16, 'بوووم!', '#fbbf24');
      blocks.forEach(b => {
        const d = Phys.dist(ex, ey, b.x + b.w / 2, b.y + b.h / 2);
        if (d < 92) {
          b.hp -= 2;
          const a = Math.atan2((b.y + b.h / 2) - ey, (b.x + b.w / 2) - ex);
          b.vx += Math.cos(a) * 200;
          b.vy += Math.sin(a) * 200 - 80;
        }
      });
      targets.forEach(t => {
        if (!t.alive) return;
        if (Phys.dist(ex, ey, t.x, t.y) < 96) {
          t.alive = false;
          score += 150;
          fx.burst(t.x, t.y, '#10b981', 16, 150);
          fx.popup(t.x, t.y - 10, '+150', '#10b981');
        }
      });
    }

    function checkResult() {
      const aliveTargets = targets.filter(t => t.alive).length;
      if (aliveTargets === 0) {
        running = false;
        const bonus = shotsLeft * 120;
        score += bonus;
        api.onScore(score);
        const stars = shotsLeft >= 2 ? 3 : (shotsLeft === 1 ? 2 : 1);
        SFX.win();
        api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `أحسنت! المستوى ${level}`,
          subtitle: `مكافأة الطلقات المتبقية: +${bonus}`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      } else if (shotsLeft <= 0 && !projectile) {
        running = false;
        SFX.gameover();
        api.onGameOver(score);
        overlay.show({
          title: 'خلصت الطلقات!',
          subtitle: `باقي ${aliveTargets} هدف فقط — جرب زاوية تانية`,
          scoreText: `النقاط: ${score}`,
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
      }
    }

    function update(dt) {
      elapsed += dt;
      fx.update(dt);

      // Update pendulum targets
      targets.forEach(t => {
        if (!t.alive) return;
        if (t.pendulum) {
          const ang = Math.sin(elapsed * 2.1 + t.phase) * 0.42;
          t.x = t.anchorX + Math.sin(ang) * t.len;
          t.y = t.anchorY + Math.cos(ang) * t.len;
        } else {
          t.vy += GRAV * dt;
          t.x += t.vx * dt;
          t.y += t.vy * dt;
          t.vx *= 0.96;
          if (t.y + t.r > GROUND_Y) {
            if (Math.abs(t.vy) > 190) {
              t.alive = false;
              score += 120;
              SFX.score();
              fx.burst(t.x, t.y, '#10b981', 14);
              fx.popup(t.x, t.y - 12, '+120', '#10b981');
            }
            t.y = GROUND_Y - t.r;
            t.vy *= -0.3;
          }
          // Rest on blocks
          blocks.forEach(b => {
            if (b.hp <= 0) return;
            if (t.x + t.r > b.x && t.x - t.r < b.x + b.w && t.y + t.r > b.y && t.y < b.y + 8 && t.vy >= 0) {
              t.y = b.y - t.r;
              t.vy = 0;
            }
          });
        }
      });

      // Update blocks (gravity + settling + crushing targets)
      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        if (b.hp <= 0) {
          if (b.type === 'tnt') explodeAt(b.x + b.w / 2, b.y + b.h / 2);
          else fx.burst(b.x + b.w / 2, b.y + b.h / 2, b.type === 'ice' ? '#7dd3fc' : '#d97706', 9);
          score += 35;
          blocks.splice(i, 1);
          continue;
        }
        b.vy += GRAV * dt * 0.85;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= (b.type === 'ice' ? 0.99 : 0.92);
        if (b.y + b.h > GROUND_Y) {
          b.y = GROUND_Y - b.h;
          if (Math.abs(b.vy) > 210) b.hp--;
          b.vy = 0;
        }
        // Simple stacking support from other blocks
        for (let j = 0; j < blocks.length; j++) {
          if (i === j) continue;
          const o = blocks[j];
          if (o.hp <= 0) continue;
          if (b.x + b.w - 2 > o.x && b.x + 2 < o.x + o.w && b.y + b.h >= o.y && b.y + b.h <= o.y + 14 && b.vy >= 0) {
            b.y = o.y - b.h;
            b.vy = 0;
          }
        }
      }

      // Projectile physics (sub-stepped for accuracy)
      if (projectile) {
        const steps = 4;
        const sdt = dt / steps;
        for (let s = 0; s < steps; s++) {
          projectile.vx += WIND * sdt;
          projectile.vy += GRAV * sdt;
          projectile.x += projectile.vx * sdt;
          projectile.y += projectile.vy * sdt;
          projectile.life -= sdt;

          if (projectile.y + projectile.r > GROUND_Y) {
            projectile.y = GROUND_Y - projectile.r;
            projectile.vy *= BOUNCY ? -0.78 : -0.45;
            projectile.vx *= BOUNCY ? 0.88 : 0.72;
            if (Math.abs(projectile.vy) > 55) SFX.bounce();
          }
          if (BOUNCY && (projectile.x - projectile.r < 0 || projectile.x + projectile.r > W)) {
            projectile.vx *= -0.82;
            projectile.x = Phys.clamp(projectile.x, projectile.r, W - projectile.r);
            SFX.bounce();
          }

          // Hit blocks
          for (let i = 0; i < blocks.length; i++) {
            const b = blocks[i];
            if (b.hp <= 0) continue;
            const speedBefore = Math.hypot(projectile.vx, projectile.vy);
            if (Phys.resolveCircleRect(projectile, b, BOUNCY ? 0.85 : 0.45)) {
              const dmg = speedBefore > 240 ? 2 : 1;
              b.hp -= dmg;
              b.vx += projectile.vx * 0.35;
              b.vy += projectile.vy * 0.25 - 40;
              score += 20;
              SFX.hit();
              fx.shake(4);
              fx.burst(projectile.x, projectile.y, '#fbbf24', 6);
            }
          }

          // Hit targets
          for (let i = 0; i < targets.length; i++) {
            const t = targets[i];
            if (!t.alive) continue;
            if (Phys.dist(projectile.x, projectile.y, t.x, t.y) < projectile.r + t.r + 2) {
              t.alive = false;
              score += 150;
              SFX.score();
              haptic(14);
              fx.burst(t.x, t.y, '#10b981', 16, 150);
              fx.popup(t.x, t.y - 12, '+150', '#10b981');
            }
          }
        }

        const spd = Math.hypot(projectile.vx, projectile.vy);
        if (projectile.x > W + 40 || projectile.x < -40 || projectile.life <= 0 || (spd < 28 && projectile.y > GROUND_Y - projectile.r - 4)) {
          projectile = null;
          settledTimer = 0.55;
        }
      }

      api.onScore(score);

      if (!projectile && settledTimer > 0) {
        settledTimer -= dt;
        if (settledTimer <= 0) checkResult();
      } else if (targets.every(t => !t.alive)) {
        checkResult();
      }
    }

    function draw() {
      fx.beginShake(ctx);
      // Sky gradient
      const grd = ctx.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, PAL[0]);
      grd.addColorStop(1, PAL[1]);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);

      // Ground
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = PAL[2];
      ctx.fillRect(0, GROUND_Y, W, 4);

      // HUD inside canvas
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 12px Tajawal, system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(`الطلقات: ${'●'.repeat(Math.max(0, shotsLeft))}`, 12, 22);
      if (Math.abs(WIND) > 1) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText(`الرياح: ${WIND > 0 ? '→' : '←'} ${Math.round(Math.abs(WIND) / 10)}`, W - 12, 22);
      }

      // Slingshot fork
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ANCHOR.x, GROUND_Y);
      ctx.lineTo(ANCHOR.x, ANCHOR.y + 10);
      ctx.lineTo(ANCHOR.x - 10, ANCHOR.y - 6);
      ctx.moveTo(ANCHOR.x, ANCHOR.y + 10);
      ctx.lineTo(ANCHOR.x + 10, ANCHOR.y - 6);
      ctx.stroke();

      // Aim elastic + dotted trajectory preview
      if (dragging && !projectile) {
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ANCHOR.x - 8, ANCHOR.y - 4);
        ctx.lineTo(pullX, pullY);
        ctx.lineTo(ANCHOR.x + 8, ANCHOR.y - 4);
        ctx.stroke();

        const vx0 = (ANCHOR.x - pullX) * 6.8;
        const vy0 = (ANCHOR.y - pullY) * 6.8;
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        for (let k = 1; k <= 12; k++) {
          const t = k * 0.065;
          const px = pullX + vx0 * t + 0.5 * WIND * t * t;
          const py = pullY + vy0 * t + 0.5 * GRAV * t * t;
          if (py > GROUND_Y) break;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1.8, 3.6 - k * 0.16), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = PAL[2];
        ctx.beginPath();
        ctx.arc(pullX, pullY, 10, 0, Math.PI * 2);
        ctx.fill();
      } else if (!projectile && shotsLeft > 0) {
        ctx.fillStyle = PAL[2];
        ctx.beginPath();
        ctx.arc(ANCHOR.x, ANCHOR.y, 10, 0, Math.PI * 2);
        ctx.fill();
      }

      // Blocks
      blocks.forEach(b => {
        ctx.fillStyle = b.type === 'tnt' ? '#ef4444' : (b.type === 'ice' ? '#7dd3fc' : (b.type === 'stone' ? '#94a3b8' : '#d97706'));
        ctx.beginPath();
        ctx.roundRect(b.x, b.y, b.w, b.h, 3);
        ctx.fill();
        if (b.type === 'tnt') {
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 9px system-ui';
          ctx.textAlign = 'center';
          ctx.fillText('TNT', b.x + b.w / 2, b.y + b.h / 2 + 3);
        }
      });

      // Targets
      targets.forEach(t => {
        if (!t.alive) return;
        if (t.pendulum) {
          ctx.strokeStyle = 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(t.anchorX, t.anchorY);
          ctx.lineTo(t.x, t.y);
          ctx.stroke();
        }
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(t.x - 4, t.y - 2, 2.5, 0, Math.PI * 2);
        ctx.arc(t.x + 4, t.y - 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(t.x - 4, t.y - 2, 1.2, 0, Math.PI * 2);
        ctx.arc(t.x + 4, t.y - 2, 1.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Active Projectile
      if (projectile) {
        ctx.fillStyle = PAL[2];
        ctx.beginPath();
        ctx.arc(projectile.x, projectile.y, projectile.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      fx.draw(ctx);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      update(dt);
      if (running) {
        draw();
        raf = requestAnimationFrame(loop);
      }
    }

    function toCanvas(e) {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    }

    function onDown(e) {
      if (e.target.closest('button') || !running || paused || projectile || shotsLeft <= 0) return;
      const p = toCanvas(e);
      if (Phys.dist(p.x, p.y, ANCHOR.x, ANCHOR.y) < 75) {
        dragging = true;
        pullX = p.x;
        pullY = p.y;
      }
    }
    function onMove(e) {
      if (!dragging) return;
      const p = toCanvas(e);
      const dx = p.x - ANCHOR.x, dy = p.y - ANCHOR.y;
      const d = Math.hypot(dx, dy);
      const maxPull = 68;
      if (d > maxPull) {
        pullX = ANCHOR.x + (dx / d) * maxPull;
        pullY = ANCHOR.y + (dy / d) * maxPull;
      } else {
        pullX = p.x;
        pullY = p.y;
      }
    }
    function onUp() {
      if (!dragging) return;
      dragging = false;
      const dx = ANCHOR.x - pullX, dy = ANCHOR.y - pullY;
      if (Math.hypot(dx, dy) < 12) return;
      shotsLeft--;
      projectile = { x: pullX, y: pullY, vx: dx * 6.8, vy: dy * 6.8, r: 10, life: 5.5 };
      SFX.shoot();
      haptic(12);
    }

    frame.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    buildLevel();
    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() {
        running = false;
        cancelAnimationFrame(raf);
        frame.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      }
    };
  });

  /* ===================================================================
   * ENGINE 2: MINI GOLF, BILLIARDS & AIR HOCKEY (2D Elastic Physics)
   * =================================================================== */
  registerEngine('golf', function (container, api, cfg, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 370, 0.56, 460);
    const fx = createFX();
    const MODE = cfg.mode || 'golf'; // 'golf' | 'billiards' | 'hockey'
    const FRICTION = cfg.friction || 0.985;
    const WIND = cfg.wind || 0;
    const PAL = cfg.palette || ['#064e3b', '#065f46', '#10b981', '#fbbf24'];

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let strokes = 0, par = 3, score = 0;
    let dragging = false, aimX = 0, aimY = 0;
    let ball = { x: W / 2, y: H - 56, vx: 0, vy: 0, r: 10 };
    let targetBalls = [];
    let hole = { x: W / 2, y: 54, r: 15 };
    let walls = [], bumpers = [], sands = [], portals = [], movingWall = null;

    function buildLevel() {
      const rng = mulberry32(hashStr(cfg.id + '_L' + level));
      fx.clear();
      strokes = 0;
      score = 0;
      par = Math.min(6, 2 + Math.ceil(level / 2));
      walls = [];
      bumpers = [];
      sands = [];
      portals = [];
      targetBalls = [];
      movingWall = null;

      ball = { x: W / 2, y: H - 58, vx: 0, vy: 0, r: 10, mass: 1 };
      hole = { x: 46 + rng() * (W - 92), y: 52 + rng() * 36, r: MODE === 'hockey' ? 24 : 15 };

      if (MODE === 'billiards') {
        par = 4 + Math.ceil(level / 2);
        const count = Math.min(6, 2 + Math.floor((level + 1) / 2));
        const cols = ['#ef4444', '#f59e0b', '#38bdf8', '#10b981', '#ec4899', '#eab308'];
        for (let i = 0; i < count; i++) {
          targetBalls.push({
            x: W * 0.25 + (i % 3) * (W * 0.25),
            y: 90 + Math.floor(i / 3) * 44,
            vx: 0, vy: 0, r: 11, mass: 1, alive: true, color: cols[i % cols.length]
          });
        }
        api.onGoal(`أدخل كل الكرات في الجيوب (${count})`);
      } else if (MODE === 'hockey') {
        hole = { x: W / 2, y: 24, r: 28 };
        movingWall = { x: W / 2 - 36, y: 82, w: 72, h: 12, baseX: W / 2 - 36, amp: W * 0.3, speed: 1.6 + level * 0.25 };
        for (let i = 0; i < Math.min(4, 1 + Math.floor(level / 2)); i++) {
          bumpers.push({ x: 56 + rng() * (W - 112), y: 150 + rng() * (H - 260), r: 16, static: true });
        }
        api.onGoal(`سجّل هدفاً في المرمى (البار: ${par})`);
      } else {
        // Golf obstacles
        const wallCount = Math.min(5, 1 + Math.floor(level / 2));
        for (let i = 0; i < wallCount; i++) {
          const horiz = i % 2 === 0;
          const ww = horiz ? 75 + rng() * 80 : 14;
          const wh = horiz ? 14 : 65 + rng() * 70;
          const wx = 26 + rng() * (W - ww - 52);
          const wy = 110 + (i / wallCount) * (H - 230);
          walls.push({ x: wx, y: wy, w: ww, h: wh });
        }
        if (cfg.bumpers || level >= 4) {
          for (let i = 0; i < Math.min(4, 2 + Math.floor(level / 3)); i++) {
            bumpers.push({ x: 52 + rng() * (W - 104), y: 120 + rng() * (H - 240), r: 15, static: true });
          }
        }
        if (cfg.sand) {
          sands.push({ x: 40 + rng() * (W - 140), y: 150 + rng() * (H - 280), w: 96, h: 52 });
        }
        if (cfg.portals) {
          portals = [
            { x: 56, y: H * 0.56, r: 16, color: '#38bdf8', cooldown: 0 },
            { x: W - 56, y: H * 0.28, r: 16, color: '#f59e0b', cooldown: 0 }
          ];
        }
        if (level >= 3) {
          movingWall = { x: W / 2 - 34, y: H * 0.44, w: 68, h: 12, baseX: W / 2 - 34, amp: W * 0.28, speed: 1.4 + level * 0.18 };
        }
        api.onGoal(`أدخل الكرة في الحفرة (البار: ${par})`);
      }

      api.onScore(0);
      running = true;
      paused = false;
      overlay.hide();
      lastTs = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }

    function allStopped() {
      if (Math.hypot(ball.vx, ball.vy) > 10) return false;
      return targetBalls.every(tb => !tb.alive || Math.hypot(tb.vx, tb.vy) <= 10);
    }

    function winLevel() {
      running = false;
      const stars = strokes <= par ? 3 : (strokes <= par + 2 ? 2 : 1);
      score = Math.max(100, 500 - (strokes - 1) * 65 + level * 40);
      api.onScore(score);
      SFX.win();
      haptic(20);
      api.onLevelComplete(level, score, stars);
      overlay.show({
        title: `رائع! المستوى ${level}`,
        subtitle: `عدد الضربات: ${strokes} (البار: ${par})`,
        scoreText: `النقاط: ${score}`,
        stars,
        buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
        onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
        secondaryText: 'إعادة',
        onSecondary: buildLevel
      });
    }

    function updateBallPhysics(b, sdt) {
      b.vx += WIND * sdt;
      b.x += b.vx * sdt;
      b.y += b.vy * sdt;

      // Arena boundaries
      const pad = 12;
      if (b.x - b.r < pad) { b.x = pad + b.r; b.vx = Math.abs(b.vx) * 0.85; SFX.bounce(); }
      if (b.x + b.r > W - pad) { b.x = W - pad - b.r; b.vx = -Math.abs(b.vx) * 0.85; SFX.bounce(); }
      if (b.y - b.r < pad) { b.y = pad + b.r; b.vy = Math.abs(b.vy) * 0.85; SFX.bounce(); }
      if (b.y + b.r > H - pad) { b.y = H - pad - b.r; b.vy = -Math.abs(b.vy) * 0.85; SFX.bounce(); }

      // Walls & moving gate
      walls.forEach(w => { if (Phys.resolveCircleRect(b, w, 0.86)) SFX.bounce(); });
      if (movingWall && Phys.resolveCircleRect(b, movingWall, 0.9)) SFX.bounce();

      // Bumpers
      bumpers.forEach(bp => {
        if (Phys.resolveCircleCircle(b, bp, 1.15)) {
          SFX.pop();
          fx.burst(bp.x, bp.y, '#fbbf24', 6, 90);
        }
      });

      // Sand friction
      let fric = FRICTION;
      sands.forEach(s => {
        if (b.x > s.x && b.x < s.x + s.w && b.y > s.y && b.y < s.y + s.h) fric = 0.92;
      });
      const decay = Math.pow(fric, sdt * 60);
      b.vx *= decay;
      b.vy *= decay;
      if (Math.hypot(b.vx, b.vy) < 8) { b.vx = 0; b.vy = 0; }
    }

    function update(dt) {
      elapsed += dt;
      fx.update(dt);

      if (movingWall) {
        movingWall.x = movingWall.baseX + Math.sin(elapsed * movingWall.speed) * movingWall.amp;
      }
      portals.forEach(p => { if (p.cooldown > 0) p.cooldown -= dt; });

      const steps = 4;
      const sdt = dt / steps;
      for (let s = 0; s < steps; s++) {
        updateBallPhysics(ball, sdt);
        targetBalls.forEach(tb => {
          if (!tb.alive) return;
          updateBallPhysics(tb, sdt);
          if (Phys.resolveCircleCircle(ball, tb, 0.94)) {
            SFX.bounce();
            haptic(8);
          }
        });
        for (let i = 0; i < targetBalls.length; i++) {
          for (let j = i + 1; j < targetBalls.length; j++) {
            if (targetBalls[i].alive && targetBalls[j].alive) {
              Phys.resolveCircleCircle(targetBalls[i], targetBalls[j], 0.92);
            }
          }
        }
      }

      // Portals
      if (portals.length === 2 && portals[0].cooldown <= 0 && portals[1].cooldown <= 0) {
        if (Phys.dist(ball.x, ball.y, portals[0].x, portals[0].y) < portals[0].r) {
          ball.x = portals[1].x; ball.y = portals[1].y;
          portals[0].cooldown = portals[1].cooldown = 0.6;
          SFX.powerup();
          fx.burst(ball.x, ball.y, '#f59e0b', 12);
        } else if (Phys.dist(ball.x, ball.y, portals[1].x, portals[1].y) < portals[1].r) {
          ball.x = portals[0].x; ball.y = portals[0].y;
          portals[0].cooldown = portals[1].cooldown = 0.6;
          SFX.powerup();
          fx.burst(ball.x, ball.y, '#38bdf8', 12);
        }
      }

      // Pocket / Hole checks
      if (MODE === 'billiards') {
        const pockets = [
          { x: 20, y: 20 }, { x: W - 20, y: 20 },
          { x: 20, y: H / 2 }, { x: W - 20, y: H / 2 },
          { x: 20, y: H - 20 }, { x: W - 20, y: H - 20 }
        ];
        targetBalls.forEach(tb => {
          if (!tb.alive) return;
          if (pockets.some(pk => Phys.dist(tb.x, tb.y, pk.x, pk.y) < 20)) {
            tb.alive = false;
            score += 100;
            api.onScore(score);
            SFX.score();
            fx.burst(tb.x, tb.y, tb.color, 14);
          }
        });
        if (targetBalls.every(tb => !tb.alive)) winLevel();
      } else {
        const dHole = Phys.dist(ball.x, ball.y, hole.x, hole.y);
        if (dHole < hole.r && Math.hypot(ball.vx, ball.vy) < (MODE === 'hockey' ? 999 : 420)) {
          fx.burst(hole.x, hole.y, '#fbbf24', 18);
          winLevel();
        }
      }
    }

    function draw() {
      ctx.fillStyle = PAL[0];
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = PAL[2];
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, W - 20, H - 20);

      // Sand traps
      sands.forEach(s => {
        ctx.fillStyle = '#d97706';
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.roundRect(s.x, s.y, s.w, s.h, 14);
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      // Portals
      portals.forEach(p => {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Hole or Pockets
      if (MODE === 'billiards') {
        [{ x: 20, y: 20 }, { x: W - 20, y: 20 }, { x: 20, y: H / 2 }, { x: W - 20, y: H / 2 }, { x: 20, y: H - 20 }, { x: W - 20, y: H - 20 }].forEach(pk => {
          ctx.fillStyle = '#05080f';
          ctx.beginPath();
          ctx.arc(pk.x, pk.y, 15, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        ctx.fillStyle = MODE === 'hockey' ? '#ef4444' : '#05080f';
        ctx.beginPath();
        ctx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
        ctx.fill();
        if (MODE !== 'hockey') {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(hole.x, hole.y);
          ctx.lineTo(hole.x, hole.y - 28);
          ctx.stroke();
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(hole.x, hole.y - 28);
          ctx.lineTo(hole.x + 16, hole.y - 22);
          ctx.lineTo(hole.x, hole.y - 16);
          ctx.fill();
        }
      }

      // Walls & Moving wall
      ctx.fillStyle = PAL[1];
      walls.forEach(w => {
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
      if (movingWall) {
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.roundRect(movingWall.x, movingWall.y, movingWall.w, movingWall.h, 6);
        ctx.fill();
      }

      // Bumpers
      bumpers.forEach(bp => {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      });

      // Target billiard balls
      targetBalls.forEach(tb => {
        if (!tb.alive) return;
        ctx.fillStyle = tb.color;
        ctx.beginPath();
        ctx.arc(tb.x, tb.y, tb.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Aim line
      if (dragging && allStopped()) {
        const dx = ball.x - aimX, dy = ball.y - aimY;
        const len = Math.min(115, Math.hypot(dx, dy));
        const ang = Math.atan2(dy, dx);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(ball.x, ball.y);
        ctx.lineTo(ball.x + Math.cos(ang) * len * 1.4, ball.y + Math.sin(ang) * len * 1.4);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Main ball
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();

      // Strokes HUD
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = 'bold 12px Tajawal, system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(`الضربات: ${strokes} / ${par}`, 18, 28);

      fx.draw(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      update(dt);
      if (running) {
        draw();
        raf = requestAnimationFrame(loop);
      }
    }

    function toCanvas(e) {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    }

    function onDown(e) {
      if (e.target.closest('button') || !running || paused || !allStopped()) return;
      dragging = true;
      const p = toCanvas(e);
      aimX = p.x;
      aimY = p.y;
    }
    function onMove(e) {
      if (!dragging) return;
      const p = toCanvas(e);
      aimX = p.x;
      aimY = p.y;
    }
    function onUp() {
      if (!dragging) return;
      dragging = false;
      const dx = ball.x - aimX, dy = ball.y - aimY;
      const d = Math.hypot(dx, dy);
      if (d < 10) return;
      const power = Math.min(620, d * 5.4);
      const ang = Math.atan2(dy, dx);
      ball.vx = Math.cos(ang) * power;
      ball.vy = Math.sin(ang) * power;
      strokes++;
      SFX.shoot();
      haptic(10);
    }

    frame.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    buildLevel();
    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() {
        running = false;
        cancelAnimationFrame(raf);
        frame.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      }
    };
  });

  /* ===================================================================
   * ENGINE 3: ARC SPORTS (Basketball, Bowling, Archery, Soccer Penalty)
   * =================================================================== */
  registerEngine('arcshot', function (container, api, cfg, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 370, 0.56, 460);
    const fx = createFX();
    const SPORT = cfg.sport || 'hoop'; // 'hoop' | 'bowling' | 'archery' | 'penalty'
    const GRAV = cfg.gravity || 620;
    const WIND = (cfg.wind || 0) * (0.7 + level * 0.12);
    const PAL = cfg.palette || ['#0f172a', '#1e293b', '#f97316', '#38bdf8'];

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, hits = 0, goalHits = 3 + Math.floor(level / 2), shotsLeft = 6 + Math.floor(level / 2);
    let dragging = false, sx = 0, sy = 0, cx = 0, cy = 0;
    let ball = null;
    let targetX = W / 2, targetY = 96;
    let pins = [];
    let keeper = { x: W / 2, w: 54, dir: 1 };

    function setupPins() {
      pins = [];
      let idx = 0;
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col <= row; col++) {
          pins.push({
            x: W / 2 + (col - row / 2) * 26,
            y: 72 + (3 - row) * 22,
            r: 8, vx: 0, vy: 0, down: false, id: idx++
          });
        }
      }
    }

    function buildLevel() {
      fx.clear();
      score = 0;
      hits = 0;
      ball = null;
      goalHits = SPORT === 'bowling' ? Math.min(10, 5 + Math.floor(level / 2)) : (3 + Math.floor(level / 2));
      shotsLeft = SPORT === 'bowling' ? 3 : goalHits + 4;
      if (SPORT === 'bowling') setupPins();
      api.onScore(0);
      api.onGoal(SPORT === 'bowling' ? `أسقط ${goalHits} قارورة بـ ${shotsLeft} رميات` : `سجّل ${goalHits} أهداف`);
      running = true;
      paused = false;
      overlay.hide();
      lastTs = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }

    function checkEnd() {
      if (hits >= goalHits) {
        running = false;
        const stars = shotsLeft >= 2 ? 3 : (shotsLeft >= 1 ? 2 : 1);
        score += shotsLeft * 60;
        api.onScore(score);
        SFX.win();
        api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `ممتاز! المستوى ${level}`,
          subtitle: `حققت الهدف بنجاح`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      } else if (shotsLeft <= 0 && !ball) {
        running = false;
        SFX.gameover();
        api.onGameOver(score);
        overlay.show({
          title: 'انتهت الرميات!',
          subtitle: `حققت ${hits} من ${goalHits}`,
          scoreText: `النقاط: ${score}`,
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
      }
    }

    function update(dt) {
      elapsed += dt;
      fx.update(dt);

      const moveSpeed = 1.1 + level * 0.16;
      if (SPORT === 'hoop' || SPORT === 'archery') {
        targetX = W / 2 + Math.sin(elapsed * moveSpeed) * (level >= 2 ? W * 0.27 : 0);
      } else if (SPORT === 'penalty') {
        keeper.w = Math.min(76, 48 + level * 3);
        keeper.x = W / 2 + Math.sin(elapsed * (1.7 + level * 0.22)) * (W * 0.28);
      }

      if (SPORT === 'bowling') {
        pins.forEach(p => {
          if (Math.hypot(p.vx, p.vy) > 5) {
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vx *= 0.94;
            p.vy *= 0.94;
          }
        });
        for (let i = 0; i < pins.length; i++) {
          for (let j = i + 1; j < pins.length; j++) {
            if (Phys.resolveCircleCircle(pins[i], pins[j], 0.85)) {
              if (!pins[i].down) { pins[i].down = true; hits++; score += 30; }
              if (!pins[j].down) { pins[j].down = true; hits++; score += 30; }
            }
          }
        }
      }

      if (ball) {
        if (SPORT === 'bowling') {
          ball.vx += ball.spin * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          if (ball.x < 38 || ball.x > W - 38) ball.vx *= -0.4;
          pins.forEach(p => {
            if (Phys.dist(ball.x, ball.y, p.x, p.y) < ball.r + p.r + 3) {
              const ang = Math.atan2(p.y - ball.y, p.x - ball.x);
              p.vx += Math.cos(ang) * 260;
              p.vy += Math.sin(ang) * 260;
              if (!p.down) {
                p.down = true;
                hits++;
                score += 40;
                SFX.pop();
                fx.burst(p.x, p.y, '#fbbf24', 6);
              }
            }
          });
          if (ball.y < 30 || ball.y > H + 20) {
            ball = null;
            api.onScore(score);
            checkEnd();
          }
        } else if (SPORT === 'penalty') {
          ball.vx += ball.spin * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          ball.r = Math.max(8, 15 - (H - ball.y) * 0.018);

          // Goalkeeper block check
          if (Math.abs(ball.y - 102) < 16 && Math.abs(ball.x - keeper.x) < keeper.w / 2 + ball.r) {
            SFX.hit();
            fx.popup(ball.x, ball.y, 'تصدى لها الحارس!', '#ef4444');
            ball = null;
            checkEnd();
          } else if (ball.y <= 68) {
            if (ball.x > 46 && ball.x < W - 46) {
              hits++;
              score += 120;
              SFX.score();
              haptic(14);
              fx.burst(ball.x, ball.y, '#10b981', 16);
              fx.popup(ball.x, ball.y + 18, 'جووول! +120', '#10b981');
            } else {
              SFX.hit();
              fx.popup(ball.x, 80, 'خارج المرمى!', '#fb7185');
            }
            ball = null;
            api.onScore(score);
            checkEnd();
          }
        } else if (SPORT === 'archery') {
          ball.vx += WIND * dt;
          ball.vy += GRAV * 0.55 * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          const d = Phys.dist(ball.x, ball.y, targetX, targetY);
          if (d < 34) {
            const pts = d < 12 ? 150 : (d < 22 ? 90 : 50);
            hits++;
            score += pts;
            SFX.score();
            haptic(14);
            fx.burst(ball.x, ball.y, '#fbbf24', 14);
            fx.popup(ball.x, ball.y - 10, d < 12 ? 'في المنتصف! +150' : `+${pts}`, '#fbbf24');
            ball = null;
            api.onScore(score);
            checkEnd();
          } else if (ball.y < -20 || ball.y > H + 20 || ball.x < -20 || ball.x > W + 20) {
            ball = null;
            checkEnd();
          }
        } else {
          // Basketball rim & backboard physics
          ball.vx += WIND * dt;
          ball.vy += GRAV * dt;
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;

          // Rim posts
          const leftRim = { x: targetX - 26, y: targetY, r: 5, static: true };
          const rightRim = { x: targetX + 26, y: targetY, r: 5, static: true };
          if (Phys.resolveCircleCircle(ball, leftRim, 0.72) || Phys.resolveCircleCircle(ball, rightRim, 0.72)) {
            SFX.bounce();
          }
          // Swish / score through hoop while descending
          if (!ball.scored && ball.vy > 0 && Math.abs(ball.y - targetY) < 14 && Math.abs(ball.x - targetX) < 22) {
            ball.scored = true;
            hits++;
            score += 100;
            SFX.score();
            haptic(14);
            fx.burst(targetX, targetY, '#fbbf24', 16);
            fx.popup(targetX, targetY - 16, 'سلة رائعة! +100', '#fbbf24');
            api.onScore(score);
          }
          if (ball.y > H + 30 || ball.x < -30 || ball.x > W + 30) {
            ball = null;
            checkEnd();
          }
        }
      }
    }

    function draw() {
      const grd = ctx.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, PAL[0]);
      grd.addColorStop(1, PAL[1]);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);

      if (SPORT === 'bowling') {
        // Bowling lane
        ctx.fillStyle = '#92400e';
        ctx.fillRect(36, 30, W - 72, H - 30);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(44, 30, W - 88, H - 30);
        pins.forEach(p => {
          ctx.globalAlpha = p.down ? 0.3 : 1;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = 2;
          ctx.stroke();
        });
        ctx.globalAlpha = 1;
      } else if (SPORT === 'penalty') {
        // Pitch & Goal frame
        ctx.fillStyle = '#15803d';
        ctx.fillRect(0, 64, W, H - 64);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.strokeRect(46, 26, W - 92, 54);
        // Goalkeeper
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.roundRect(keeper.x - keeper.w / 2, 92, keeper.w, 16, 8);
        ctx.fill();
      } else if (SPORT === 'archery') {
        // Concentric target
        [34, 22, 11].forEach((rad, i) => {
          ctx.fillStyle = i === 0 ? '#ffffff' : (i === 1 ? '#38bdf8' : '#ef4444');
          ctx.beginPath();
          ctx.arc(targetX, targetY, rad, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        // Basketball backboard & hoop
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.fillRect(targetX - 38, targetY - 46, 76, 46);
        ctx.strokeRect(targetX - 38, targetY - 46, 76, 46);
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(targetX - 26, targetY);
        ctx.lineTo(targetX + 26, targetY);
        ctx.stroke();
        // Net lines
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1.5;
        for (let k = -20; k <= 20; k += 10) {
          ctx.beginPath();
          ctx.moveTo(targetX + k, targetY);
          ctx.lineTo(targetX + k * 0.7, targetY + 26);
          ctx.stroke();
        }
      }

      // Ready ball / arrow at bottom
      const startPos = { x: W / 2, y: H - 56 };
      if (!ball) {
        if (dragging) {
          const dx = sx - cx, dy = sy - cy;
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(startPos.x, startPos.y);
          ctx.lineTo(startPos.x + dx * 1.1, startPos.y + dy * 1.1);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.fillStyle = SPORT === 'penalty' ? '#ffffff' : PAL[2];
        ctx.beginPath();
        ctx.arc(startPos.x, startPos.y, 15, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = SPORT === 'penalty' ? '#ffffff' : PAL[2];
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // HUD
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px Tajawal, system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(`الأهداف: ${hits}/${goalHits}`, 12, 22);
      ctx.textAlign = 'right';
      ctx.fillText(`المتبقي: ${shotsLeft}`, W - 12, 22);

      fx.draw(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      update(dt);
      if (running) {
        draw();
        raf = requestAnimationFrame(loop);
      }
    }

    function toCanvas(e) {
      const r = canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    }

    function onDown(e) {
      if (e.target.closest('button') || !running || paused || ball || shotsLeft <= 0) return;
      dragging = true;
      const p = toCanvas(e);
      sx = cx = p.x;
      sy = cy = p.y;
    }
    function onMove(e) {
      if (!dragging) return;
      const p = toCanvas(e);
      cx = p.x;
      cy = p.y;
    }
    function onUp() {
      if (!dragging) return;
      dragging = false;
      const dx = sx - cx, dy = sy - cy;
      if (Math.hypot(dx, dy) < 16) return;
      shotsLeft--;
      const power = SPORT === 'bowling' ? 4.8 : (SPORT === 'penalty' ? 5.2 : 6.4);
      ball = {
        x: W / 2, y: H - 56,
        vx: Phys.clamp(dx * power, -480, 480),
        vy: Phys.clamp(dy * power, -780, -240),
        r: SPORT === 'archery' ? 7 : 14,
        spin: dx * 1.1,
        scored: false
      };
      SFX.shoot();
      haptic(10);
    }

    frame.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    buildLevel();
    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() {
        running = false;
        cancelAnimationFrame(raf);
        frame.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
