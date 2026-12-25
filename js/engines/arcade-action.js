/* =====================================================================
 * Arcade Action Engines: Brick Breaker, Meteor/Space, Flight, Platformer
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, mulberry32, hashStr, Phys, createFX, getCanvasTheme, makeCanvasStage, registerEngine } = global.YallaCore;

  /* ===================================================================
   * ENGINE 4: BRICK BREAKER (10 Shaped Maps, Explosive, Laser, Magnet)
   * =================================================================== */
  registerEngine('breaker', function (container, api, cfg, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 380, 0.56, 450);
    const fx = createFX();
    const PAL = cfg.palette || ['#0f172a', '#1e293b', '#38bdf8', '#f97316'];
    const ROW_COLORS = ['#f97316', '#f59e0b', '#10b981', '#0ea5e9', '#fb7185', '#14b8a6'];

    let raf = 0, running = true, paused = false, lastTs = 0;
    let score = 0, lives = 3, combo = 0, launchDelay = 0, laserCd = 0;
    const paddle = { w: cfg.wideStart ? 104 : 88, h: 12, x: W / 2 - 44, y: H - 38 };
    let targetX = paddle.x, dragging = false, dragStartX = 0, dragStartPadX = 0;
    let balls = [], bricks = [], drops = [], lasers = [];
    const keys = { left: false, right: false };

    function inShape(r, c, rows, cols, pattern) {
      const midC = (cols - 1) / 2, midR = (rows - 1) / 2;
      if (pattern === 1) return Math.abs(c - midC) <= r * 0.75 + 0.6; // Pyramid
      if (pattern === 2) return Math.abs(c - midC) + Math.abs(r - midR) <= 3.1; // Diamond
      if (pattern === 3) return (r + c) % 2 === 0; // Checkerboard
      if (pattern === 4) return c <= 1 || c >= cols - 2 || r === 0 || r === rows - 1; // Fortress
      if (pattern === 5) return !(c === Math.floor(midC) || c === Math.ceil(midC)); // Twin Towers
      if (pattern === 6) return r === 0 || r === 2 || r === 4 || c === 0 || c === cols - 1; // Crown
      return true;
    }

    function buildLevel() {
      fx.clear();
      score = 0;
      lives = 3;
      combo = 0;
      drops = [];
      lasers = [];
      paddle.w = cfg.wideStart ? 104 : 88;
      paddle.x = W / 2 - paddle.w / 2;
      targetX = paddle.x;

      bricks = [];
      const cols = 6;
      const rows = Math.min(6, 4 + Math.floor(level / 3));
      const pad = 10, gap = 6;
      const bw = (W - pad * 2 - gap * (cols - 1)) / cols;
      const bh = 18;
      const pattern = (level + hashStr(cfg.id)) % 7;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (!inShape(r, c, rows, cols, pattern)) continue;
          const isBomb = cfg.explosive && r === 1 && (c === 1 || c === cols - 2);
          const hp = (cfg.armored || level >= 4) && r === 0 ? 2 : 1;
          bricks.push({
            x: pad + c * (bw + gap), y: 42 + r * (bh + gap),
            w: bw, h: bh, hp, bomb: isBomb,
            color: isBomb ? '#ef4444' : ROW_COLORS[r % ROW_COLORS.length]
          });
        }
      }
      spawnBall(true);
      api.onScore(0);
      api.onGoal(`اكسر كل الطوب — المستوى ${level}/10`);
      running = true;
      paused = false;
      overlay.hide();
      lastTs = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }

    function spawnBall(wait = false) {
      const spd = Math.min(350, 230 + level * 11);
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 0.5;
      launchDelay = wait ? 0.6 : 0;
      balls = [{ x: paddle.x + paddle.w / 2, y: paddle.y - 9, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: 7 }];
      if (cfg.multiball) {
        balls.push({ x: paddle.x + paddle.w / 2, y: paddle.y - 9, vx: -Math.cos(ang) * spd, vy: Math.sin(ang) * spd, r: 7 });
      }
    }

    function damageBrick(idx) {
      const br = bricks[idx];
      if (!br) return;
      br.hp--;
      combo++;
      score += 12 + Math.min(24, combo * 2);
      api.onScore(score);
      SFX.score();
      haptic(7);
      fx.burst(br.x + br.w / 2, br.y + br.h / 2, br.color, br.hp <= 0 ? 10 : 5);
      if (br.hp <= 0) {
        const cx = br.x + br.w / 2, cy = br.y + br.h / 2;
        const wasBomb = br.bomb;
        bricks.splice(idx, 1);
        if (wasBomb) {
          SFX.explode();
          fx.shake(7);
          fx.burst(cx, cy, '#f97316', 18, 170);
          for (let j = bricks.length - 1; j >= 0; j--) {
            if (Phys.dist(cx, cy, bricks[j].x + bricks[j].w / 2, bricks[j].y + bricks[j].h / 2) < 76) {
              score += 20;
              bricks.splice(j, 1);
            }
          }
        } else if (Math.random() < 0.24) {
          const r = Math.random();
          const type = (lives < 3 && r < 0.2) ? 'life' : (r < 0.62 ? 'wide' : 'multi');
          drops.push({ x: cx, y: cy, type });
        }
      }
    }

    function update(dt) {
      fx.update(dt);
      if (keys.left) targetX -= 310 * dt;
      if (keys.right) targetX += 310 * dt;
      targetX = Phys.clamp(targetX, 6, W - paddle.w - 6);
      paddle.x += (targetX - paddle.x) * Math.min(1, dt * 16);

      if (launchDelay > 0) {
        launchDelay -= dt;
        balls.forEach(b => { b.x = paddle.x + paddle.w / 2; b.y = paddle.y - 9; });
        return;
      }

      // Laser paddle mode
      if (cfg.laser) {
        laserCd -= dt;
        if (laserCd <= 0) {
          laserCd = 0.72;
          lasers.push({ x: paddle.x + 12, y: paddle.y - 4 }, { x: paddle.x + paddle.w - 12, y: paddle.y - 4 });
        }
        for (let i = lasers.length - 1; i >= 0; i--) {
          const l = lasers[i];
          l.y -= 390 * dt;
          let hit = false;
          for (let j = bricks.length - 1; j >= 0; j--) {
            const br = bricks[j];
            if (l.x >= br.x && l.x <= br.x + br.w && l.y >= br.y && l.y <= br.y + br.h) {
              damageBrick(j);
              hit = true;
              break;
            }
          }
          if (hit || l.y < 0) lasers.splice(i, 1);
        }
      }

      // Drops
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.y += 116 * dt;
        if (d.y + 10 >= paddle.y && d.y - 10 <= paddle.y + paddle.h && d.x >= paddle.x - 4 && d.x <= paddle.x + paddle.w + 4) {
          SFX.powerup();
          haptic(14);
          if (d.type === 'wide') {
            paddle.w = Math.min(134, paddle.w + 22);
            targetX = Math.min(targetX, W - paddle.w - 6);
          } else if (d.type === 'life') {
            lives = Math.min(4, lives + 1);
          } else if (balls.length < 4 && balls[0]) {
            balls.push({ x: balls[0].x, y: balls[0].y, vx: -balls[0].vx, vy: balls[0].vy, r: 7 });
          }
          drops.splice(i, 1);
          continue;
        }
        if (d.y > H + 16) drops.splice(i, 1);
      }

      // Balls
      for (let bi = balls.length - 1; bi >= 0; bi--) {
        const b = balls[bi];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx); SFX.bounce(); }
        if (b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx); SFX.bounce(); }
        if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy); SFX.bounce(); }

        if (b.vy > 0 && b.y + b.r >= paddle.y && b.y - b.r <= paddle.y + paddle.h && b.x >= paddle.x - 5 && b.x <= paddle.x + paddle.w + 5) {
          const hitPos = Phys.clamp((b.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2), -0.88, 0.88);
          const spd = Math.hypot(b.vx, b.vy);
          const ang = -Math.PI / 2 + hitPos * 1.05;
          b.vx = Math.cos(ang) * spd;
          b.vy = Math.sin(ang) * spd;
          b.y = paddle.y - b.r - 1;
          combo = 0;
          SFX.bounce();
          haptic(6);
        }

        for (let i = bricks.length - 1; i >= 0; i--) {
          const br = bricks[i];
          if (Phys.resolveCircleRect(b, br, 1.0)) {
            damageBrick(i);
            break;
          }
        }
        if (b.y - b.r > H) balls.splice(bi, 1);
      }

      if (balls.length === 0) {
        lives--;
        SFX.hit();
        haptic(22);
        if (lives <= 0) {
          running = false;
          SFX.gameover();
          api.onGameOver(score);
          overlay.show({
            title: 'انتهت المحاولات!',
            scoreText: `النقاط: ${score}`,
            buttonText: 'حاول تاني',
            onAction: buildLevel
          });
          return;
        }
        spawnBall(true);
      }

      if (bricks.length === 0) {
        running = false;
        const stars = lives >= 3 ? 3 : (lives === 2 ? 2 : 1);
        score += lives * 80;
        api.onScore(score);
        SFX.win();
        api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `أبدعت! المستوى ${level}`,
          subtitle: `أنهيت الخريطة بنجاح`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      }
    }

    function draw() {
      fx.beginShake(ctx);
      ctx.fillStyle = PAL[0];
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 12px Tajawal, system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(`المستوى ${level}`, 12, 24);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fb7185';
      ctx.fillText('♥'.repeat(Math.max(0, lives)), W - 12, 24);

      bricks.forEach(br => {
        ctx.fillStyle = br.color;
        ctx.beginPath();
        ctx.roundRect(br.x, br.y, br.w, br.h, 5);
        ctx.fill();
        if (br.hp > 1) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      });

      lasers.forEach(l => {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(l.x - 2, l.y - 8, 4, 12);
      });

      drops.forEach(d => {
        ctx.fillStyle = d.type === 'wide' ? '#10b981' : (d.type === 'life' ? '#fb7185' : '#f59e0b');
        ctx.beginPath();
        ctx.roundRect(d.x - 13, d.y - 8, 26, 16, 8);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText(d.type === 'wide' ? '↔' : (d.type === 'life' ? '♥' : '2×'), d.x, d.y + 4);
      });

      ctx.fillStyle = PAL[2];
      ctx.beginPath();
      ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 6);
      ctx.fill();

      balls.forEach(b => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
      });

      fx.draw(ctx);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function mapX(cx) {
      const r = canvas.getBoundingClientRect();
      return ((cx - r.left) / r.width) * W;
    }
    function onDown(e) { if (e.target.closest('button')) return; dragging = true; dragStartX = mapX(e.clientX); dragStartPadX = paddle.x; }
    function onMove(e) { if (!dragging) return; targetX = Phys.clamp(dragStartPadX + (mapX(e.clientX) - dragStartX), 6, W - paddle.w - 6); }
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

  /* ===================================================================
   * ENGINE 5: METEOR / SPACE / SEA SURVIVAL (Calm Physics + Levels + Blaster)
   * =================================================================== */
  registerEngine('meteor', function (container, api, cfg, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 380, 0.49, 415);
    const fx = createFX();
    const PAL = cfg.palette || ['#090f19', '#0f172a', '#38bdf8', '#ea580c'];
    const GOAL_TIME = 22 + level * 4;

    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'grid grid-cols-2 gap-2.5 w-full select-none';
    controls.style.maxWidth = W + 'px';
    controls.innerHTML = `
      <button type="button" data-steer="left" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-sm font-bold text-[var(--foreground)]"><span>◀</span><span>يسار</span></button>
      <button type="button" data-steer="right" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-sm font-bold text-[var(--foreground)]"><span>يمين</span><span>▶</span></button>
    `;
    wrap.appendChild(controls);

    let raf = 0, running = true, paused = false, lastTs = 0;
    let score = 0, elapsed = 0, lives = 3, invuln = 0, shield = 0;
    let dragging = false, dragStartX = 0, dragStartShipX = W / 2, targetX = W / 2;
    let steerL = false, steerR = false;
    const ship = { x: W / 2, vx: 0, y: H - 50, r: 15 };
    const stars = Array.from({ length: 30 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 0.9 + Math.random() * 1.4, v: 22 + Math.random() * 40 }));
    let hazards = [], orbs = [], bullets = [], spawnT = 0.7, orbT = 1.6, shotT = 0.25;
    const keys = { left: false, right: false };

    function buildLevel() {
      fx.clear();
      score = 0; elapsed = 0; lives = 3; invuln = 0; shield = 0;
      ship.x = W / 2; ship.vx = 0; targetX = W / 2;
      hazards = []; orbs = []; bullets = [];
      spawnT = 0.7; orbT = 1.5;
      api.onScore(0);
      api.onGoal(`اصمد ${GOAL_TIME} ثانية — المستوى ${level}/10`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }

    function update(dt) {
      elapsed += dt;
      score += dt * 12;
      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (shield > 0) shield = Math.max(0, shield - dt);
      fx.update(dt);

      const moveL = keys.left || steerL, moveR = keys.right || steerR;
      if (moveL && !moveR) targetX = ship.x - 285 * dt;
      else if (moveR && !moveL) targetX = ship.x + 285 * dt;
      targetX = Phys.clamp(targetX, 24, W - 24);
      const desiredVx = Phys.clamp((targetX - ship.x) * 7.2, -235, 235);
      ship.vx += (desiredVx - ship.vx) * Math.min(1, dt * 10.5);
      ship.x = Phys.clamp(ship.x + ship.vx * dt, 24, W - 24);

      stars.forEach(s => { s.y += s.v * dt; if (s.y > H) { s.y = -4; s.x = Math.random() * W; } });

      // Optional auto-blaster mode
      if (cfg.blaster) {
        shotT -= dt;
        if (shotT <= 0) {
          shotT = 0.28;
          bullets.push({ x: ship.x, y: ship.y - 18 });
        }
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.y -= 420 * dt;
          let hit = false;
          for (let j = hazards.length - 1; j >= 0; j--) {
            const h = hazards[j];
            if (Phys.dist(b.x, b.y, h.x, h.y) < h.r + 5) {
              h.hp--;
              hit = true;
              fx.burst(b.x, b.y, PAL[3], 5, 80);
              if (h.hp <= 0) {
                score += 30;
                SFX.pop();
                fx.burst(h.x, h.y, PAL[3], 12, 130);
                hazards.splice(j, 1);
              }
              break;
            }
          }
          if (hit || b.y < -10) bullets.splice(i, 1);
        }
      }

      // Spawn hazards
      const diff = 1 + (level - 1) * 0.1 + elapsed * 0.012;
      spawnT -= dt;
      if (spawnT <= 0) {
        const r = 11 + Math.random() * 11;
        hazards.push({
          x: r + 8 + Math.random() * (W - (r + 8) * 2),
          y: -r - 10, r,
          vy: (88 + Math.random() * 52) * Math.min(2.1, diff),
          vx: (Math.random() - 0.5) * (cfg.wind ? 55 : 26),
          hp: r > 17 ? 2 : 1, rot: 0, vr: (Math.random() - 0.5) * 2.4, near: false
        });
        spawnT = Math.max(0.42, 1.02 - level * 0.045 - elapsed * 0.005);
      }

      orbT -= dt;
      if (orbT <= 0) {
        const r = Math.random();
        const type = lives < 3 && r < 0.18 ? 'heart' : (r < 0.4 ? 'shield' : 'orb');
        orbs.push({ x: 26 + Math.random() * (W - 52), y: -14, r: 10, vy: 108, type });
        orbT = 2.0 + Math.random() * 1.2;
      }

      for (let i = hazards.length - 1; i >= 0; i--) {
        const m = hazards[i];
        m.x += m.vx * dt; m.y += m.vy * dt; m.rot += m.vr * dt;
        if (m.x < m.r + 4 || m.x > W - m.r - 4) m.vx *= -1;
        const d = Phys.dist(m.x, m.y, ship.x, ship.y);
        if (d < m.r + ship.r - 7) {
          if (shield > 0) {
            shield = 0;
            SFX.bounce();
            fx.burst(m.x, m.y, '#38bdf8', 14);
            fx.popup(ship.x, ship.y - 24, 'الدرع حماك!', '#38bdf8');
            hazards.splice(i, 1);
            continue;
          } else if (invuln <= 0) {
            lives--;
            invuln = 1.45;
            fx.shake(8);
            SFX.hit();
            haptic(24);
            fx.burst(m.x, m.y, '#fb7185', 14);
            hazards.splice(i, 1);
            if (lives <= 0) {
              running = false;
              SFX.gameover();
              api.onGameOver(Math.floor(score));
              overlay.show({ title: 'انتهت الجولة!', scoreText: `النقاط: ${Math.floor(score)}`, buttonText: 'حاول تاني', onAction: buildLevel });
              return;
            }
            continue;
          }
        } else if (!m.near && m.y > ship.y && d < m.r + ship.r + 22) {
          m.near = true;
          score += 15;
          fx.popup(ship.x, ship.y - 24, '+15 تفادي!', '#fbbf24');
        }
        if (m.y > H + m.r + 20) hazards.splice(i, 1);
      }

      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        o.y += o.vy * dt;
        if (Phys.dist(o.x, o.y, ship.x, ship.y) < o.r + ship.r + 7) {
          if (o.type === 'shield') { shield = 7; score += 30; SFX.powerup(); fx.popup(o.x, o.y, 'درع!', '#38bdf8'); }
          else if (o.type === 'heart') { lives = Math.min(3, lives + 1); score += 20; SFX.powerup(); fx.popup(o.x, o.y, '+1 ♥', '#fb7185'); }
          else { score += 25; SFX.score(); fx.popup(o.x, o.y, '+25', '#2dd4bf'); }
          fx.burst(o.x, o.y, '#2dd4bf', 10);
          orbs.splice(i, 1);
          continue;
        }
        if (o.y > H + 20) orbs.splice(i, 1);
      }

      api.onScore(Math.floor(score));

      if (elapsed >= GOAL_TIME) {
        running = false;
        const starsEarned = lives >= 3 ? 3 : (lives === 2 ? 2 : 1);
        const total = Math.floor(score) + lives * 75;
        api.onScore(total);
        SFX.win();
        api.onLevelComplete(level, total, starsEarned);
        overlay.show({
          title: `أتممت المستوى ${level}!`,
          subtitle: `صمدت بنجاح مع ${lives} أرواح`,
          scoreText: `النقاط: ${total}`,
          stars: starsEarned,
          buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      }
    }

    function draw() {
      fx.beginShake(ctx);
      const grd = ctx.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, PAL[0]); grd.addColorStop(1, PAL[1]);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);

      stars.forEach(s => {
        ctx.fillStyle = 'rgba(224,242,254,0.55)';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2); ctx.fill();
      });

      // Progress bar at top
      const prog = Math.min(1, elapsed / GOAL_TIME);
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(12, 8, W - 24, 5);
      ctx.fillStyle = PAL[2];
      ctx.fillRect(12, 8, (W - 24) * prog, 5);

      ctx.font = 'bold 12px Tajawal, system-ui';
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'left';
      ctx.fillText(`المتبقي: ${Math.max(0, Math.ceil(GOAL_TIME - elapsed))}ث`, 12, 30);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fb7185';
      ctx.fillText('♥'.repeat(lives) + '♡'.repeat(Math.max(0, 3 - lives)), W - 12, 30);

      bullets.forEach(b => { ctx.fillStyle = '#fbbf24'; ctx.fillRect(b.x - 2, b.y - 8, 4, 12); });

      orbs.forEach(o => {
        ctx.fillStyle = o.type === 'shield' ? '#38bdf8' : (o.type === 'heart' ? '#fb7185' : '#2dd4bf');
        ctx.beginPath(); ctx.arc(o.x, o.y, o.r * 0.85, 0, Math.PI * 2); ctx.fill();
      });

      hazards.forEach(m => {
        ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.rot);
        ctx.fillStyle = PAL[3];
        ctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2, rad = m.r * (k % 2 === 0 ? 1 : 0.84);
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath(); ctx.fill(); ctx.restore();
      });

      if (invuln <= 0 || Math.floor(elapsed * 16) % 2 === 0) {
        ctx.save(); ctx.translate(ship.x, ship.y);
        ctx.rotate(Phys.clamp(ship.vx / 620, -0.26, 0.26));
        ctx.fillStyle = '#fb923c';
        ctx.beginPath(); ctx.moveTo(-5, 11); ctx.lineTo(0, 20 + Math.random() * 5); ctx.lineTo(5, 11); ctx.fill();
        ctx.fillStyle = PAL[2];
        ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(14, 12); ctx.lineTo(0, 6); ctx.lineTo(-14, 12); ctx.closePath(); ctx.fill();
        if (shield > 0) {
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(0, 0, ship.r + 9, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
      fx.draw(ctx);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function mapX(cx) { const r = canvas.getBoundingClientRect(); return ((cx - r.left) / r.width) * W; }
    function onDown(e) { if (e.target.closest('button')) return; dragging = true; dragStartX = mapX(e.clientX); dragStartShipX = ship.x; }
    function onMove(e) { if (!dragging) return; targetX = Phys.clamp(dragStartShipX + (mapX(e.clientX) - dragStartX) * 0.92, 24, W - 24); }
    function onUp() { dragging = false; }
    function onKD(e) { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true; }
    function onKU(e) { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false; }

    const bind = (sel, fn) => {
      const b = controls.querySelector(sel);
      b.addEventListener('pointerdown', e => { e.preventDefault(); fn(true); haptic(6); });
      b.addEventListener('pointerup', () => fn(false));
      b.addEventListener('pointerleave', () => fn(false));
      b.addEventListener('pointercancel', () => fn(false));
    };
    bind('[data-steer="left"]', v => { steerL = v; });
    bind('[data-steer="right"]', v => { steerR = v; });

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
   * ENGINE 6: FLIGHT (Flappy, Jetpack Thrust, Gravity-Flip Runner)
   * =================================================================== */
  registerEngine('flappy', function (container, api, cfg, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 370, 0.56, 450);
    const fx = createFX();
    const MODE = cfg.mode || 'flap'; // 'flap' | 'jetpack' | 'gravflip'
    const PAL = cfg.palette || ['#0369a1', '#0c2a44', '#fbbf24', '#10b981'];
    const GROUND_H = 38;
    const GOAL_GATES = 7 + level * 2;

    let raf = 0, running = true, paused = false, lastTs = 0;
    let score = 0, gates = 0, gravDir = 1, holding = false, spawnT = 0.85;
    const bird = { x: W * 0.28, y: H * 0.48, vy: 0, r: 12 };
    let pipes = [], coins = [];

    function buildLevel() {
      fx.clear();
      bird.y = H * 0.48; bird.vy = MODE === 'gravflip' ? 0 : -150;
      gravDir = 1; holding = false;
      pipes = []; coins = [];
      score = 0; gates = 0; spawnT = 0.8;
      api.onScore(0);
      api.onGoal(`اعبر ${GOAL_GATES} بوابات — المستوى ${level}/10`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }

    function act() {
      if (!running || paused) return;
      if (MODE === 'gravflip') {
        gravDir *= -1;
        bird.vy = gravDir * 120;
        SFX.tap();
        fx.burst(bird.x, bird.y, PAL[2], 6, 70);
      } else if (MODE === 'flap') {
        bird.vy = -265;
        SFX.tap();
        haptic(6);
        fx.burst(bird.x - 10, bird.y + 4, '#fef3c7', 4, 65);
      }
    }

    function die() {
      running = false;
      SFX.gameover();
      haptic(30);
      api.onGameOver(score);
      overlay.show({
        title: 'انتهت الرحلة!',
        subtitle: `عبرت ${gates} من ${GOAL_GATES} بوابات`,
        scoreText: `النقاط: ${score}`,
        buttonText: 'حاول تاني',
        onAction: buildLevel
      });
    }

    function update(dt) {
      fx.update(dt);
      if (MODE === 'jetpack') {
        bird.vy += (holding ? -680 : 620) * dt;
        bird.vy = Phys.clamp(bird.vy, -260, 320);
        if (holding) fx.burst(bird.x - 12, bird.y + 6, '#fb923c', 1, 50);
      } else if (MODE === 'gravflip') {
        bird.vy = Phys.clamp(bird.vy + gravDir * 780 * dt, -360, 360);
      } else {
        bird.vy = Math.min(380, bird.vy + 710 * dt);
      }
      bird.y += bird.vy * dt;

      if (bird.y - bird.r < 12) {
        bird.y = 12 + bird.r;
        bird.vy = 0;
      }
      if (bird.y + bird.r >= H - GROUND_H) {
        if (MODE === 'gravflip') { bird.y = H - GROUND_H - bird.r; bird.vy = 0; }
        else { bird.y = H - GROUND_H - bird.r; die(); return; }
      }

      const speed = Math.min(205, 122 + level * 7);
      spawnT -= dt;
      if (spawnT <= 0) {
        const gap = Math.max(114, 152 - level * 3);
        const topH = 40 + Math.random() * Math.max(24, H - GROUND_H - gap - 84);
        pipes.push({ x: W + 24, w: 44, topH, gap, passed: false });
        if (Math.random() < 0.7) coins.push({ x: W + 46, y: topH + gap / 2, r: 9 });
        spawnT = Math.max(1.25, 1.65 - level * 0.03);
      }

      for (let i = pipes.length - 1; i >= 0; i--) {
        const p = pipes[i];
        p.x -= speed * dt;
        if (!p.passed && p.x + p.w < bird.x) {
          p.passed = true;
          gates++;
          score += 10;
          api.onScore(score);
          SFX.score();
          if (gates >= GOAL_GATES) {
            running = false;
            const stars = score >= GOAL_GATES * 14 ? 3 : (score >= GOAL_GATES * 11 ? 2 : 1);
            SFX.win();
            api.onLevelComplete(level, score, stars);
            overlay.show({
              title: `رحلة ناجحة! المستوى ${level}`,
              scoreText: `النقاط: ${score}`,
              stars,
              buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
              onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
              secondaryText: 'إعادة',
              onSecondary: buildLevel
            });
            return;
          }
        }
        if (bird.x + bird.r - 4 > p.x && bird.x - bird.r + 4 < p.x + p.w) {
          if (bird.y - bird.r + 4 < p.topH || bird.y + bird.r - 4 > p.topH + p.gap) { die(); return; }
        }
        if (p.x + p.w < -14) pipes.splice(i, 1);
      }

      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.x -= speed * dt;
        if (Phys.dist(c.x, c.y, bird.x, bird.y) < c.r + bird.r + 4) {
          score += 15;
          api.onScore(score);
          SFX.powerup();
          fx.burst(c.x, c.y, '#fbbf24', 10);
          fx.popup(c.x, c.y - 10, '+15', '#fbbf24');
          coins.splice(i, 1);
          continue;
        }
        if (c.x < -16) coins.splice(i, 1);
      }
    }

    function draw() {
      const grd = ctx.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, PAL[0]); grd.addColorStop(1, PAL[1]);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);

      pipes.forEach(p => {
        ctx.fillStyle = PAL[3];
        ctx.fillRect(p.x, 0, p.w, p.topH);
        ctx.fillRect(p.x, p.topH + p.gap, p.w, H - GROUND_H - (p.topH + p.gap));
      });

      coins.forEach(c => {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill();
      });

      ctx.fillStyle = '#0f766e';
      ctx.fillRect(0, H - GROUND_H, W, GROUND_H);

      // Bird / Flyer
      ctx.save(); ctx.translate(bird.x, bird.y);
      ctx.rotate(Phys.clamp(bird.vy / 440, -0.45, 0.8));
      ctx.fillStyle = PAL[2];
      ctx.beginPath(); ctx.ellipse(0, 0, 14, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(6, -3, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(7.2, -3, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px Tajawal, system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(`البوابات: ${gates}/${GOAL_GATES}`, 12, 22);
      fx.draw(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.045, (ts - lastTs) / 1000);
      lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function onDown(e) { if (e.target.closest('button')) return; holding = true; act(); }
    function onUp() { holding = false; }
    function onKD(e) { if (e.code === 'Space' || e.key === 'ArrowUp') { e.preventDefault(); if (!holding) { holding = true; act(); } } }
    function onKU(e) { if (e.code === 'Space' || e.key === 'ArrowUp') holding = false; }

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
   * ENGINE 7: PLATFORMER (Vertical Jumper, Wall Ninja, Charge Jump)
   * =================================================================== */
  registerEngine('platformer', function (container, api, cfg, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 370, 0.50, 420);
    const fx = createFX();
    const MODE = cfg.mode || 'climb'; // 'climb' | 'wallninja' | 'chargejump'
    const GRAV = cfg.gravity || 760;
    const PAL = cfg.palette || ['#0f172a', '#1e293b', '#38bdf8', '#10b981'];
    const GOAL_ALT = 900 + level * 260;

    let steerL = false, steerR = false;
    if (MODE === 'climb') {
      const controls = document.createElement('div');
      controls.dir = 'ltr';
      controls.className = 'grid grid-cols-2 gap-2.5 w-full select-none';
      controls.style.maxWidth = W + 'px';
      controls.innerHTML = `
        <button type="button" data-p="l" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-sm font-bold text-[var(--foreground)]"><span>◀</span><span>يسار</span></button>
        <button type="button" data-p="r" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-sm font-bold text-[var(--foreground)]"><span>يمين</span><span>▶</span></button>
      `;
      wrap.appendChild(controls);
      const bind = (s, fn) => {
        const b = controls.querySelector(s);
        b.addEventListener('pointerdown', e => { e.preventDefault(); fn(true); });
        b.addEventListener('pointerup', () => fn(false));
        b.addEventListener('pointerleave', () => fn(false));
        b.addEventListener('pointercancel', () => fn(false));
      };
      bind('[data-p="l"]', v => { steerL = v; });
      bind('[data-p="r"]', v => { steerR = v; });
    }

    let raf = 0, running = true, paused = false, lastTs = 0;
    let score = 0, altitude = 0, camY = 0, dragging = false, dragX0 = 0, shipX0 = W / 2, targetX = W / 2;
    let player = { x: W / 2, y: H - 80, vx: 0, vy: -380, r: 12, wall: -1 };
    let platforms = [], spikes = [];
    let charging = false, chargePow = 0, landed = true, islandIdx = 0;
    const keys = { left: false, right: false };

    function buildLevel() {
      fx.clear();
      score = 0; altitude = 0; camY = 0;
      platforms = []; spikes = [];
      charging = false; chargePow = 0; landed = true; islandIdx = 0;

      if (MODE === 'wallninja') {
        player = { x: 26, y: H - 90, vx: 0, vy: -120, r: 12, wall: -1 };
        for (let y = H - 180; y > -GOAL_ALT - 200; y -= 125) {
          const side = Math.random() < 0.5 ? -1 : 1;
          spikes.push({ side, y, h: 36 });
        }
        api.onGoal(`اصعد الجدران وتفادَ الأشواك (${GOAL_ALT}م)`);
      } else if (MODE === 'chargejump') {
        let px = 40;
        for (let i = 0; i <= 6 + level; i++) {
          const pw = Math.max(42, 68 - level * 2);
          platforms.push({ x: px, y: H - 90, w: pw, h: 90 });
          px += pw + 55 + Math.random() * 72;
        }
        player = { x: platforms[0].x + platforms[0].w / 2, y: H - 102, vx: 0, vy: 0, r: 12 };
        camY = 0; // used as camX in chargejump
        api.onGoal(`اقفز عبر ${platforms.length - 1} منصات`);
      } else {
        player = { x: W / 2, y: H - 90, vx: 0, vy: -420, r: 12 };
        targetX = W / 2;
        platforms.push({ x: W / 2 - 44, y: H - 44, w: 88, h: 12, type: 'solid', vx: 0 });
        for (let y = H - 104; y > -GOAL_ALT - 150; y -= 62) {
          const r = Math.random();
          const type = r < 0.16 ? 'spring' : (r < 0.34 ? 'moving' : (r < 0.44 && level >= 3 ? 'crumble' : 'solid'));
          platforms.push({
            x: 16 + Math.random() * (W - 96), y, w: 68, h: 11,
            type, vx: type === 'moving' ? (65 + level * 8) * (Math.random() < 0.5 ? 1 : -1) : 0, broken: false
          });
        }
        api.onGoal(`صل لارتفاع ${GOAL_ALT}م — المستوى ${level}/10`);
      }

      api.onScore(0);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    }

    function win() {
      running = false;
      const finalScore = Math.max(score, 200 + level * 80);
      api.onScore(finalScore);
      SFX.win();
      api.onLevelComplete(level, finalScore, 3);
      overlay.show({
        title: `وصلت للقمة! المستوى ${level}`,
        scoreText: `النقاط: ${finalScore}`,
        stars: 3,
        buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
        onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
        secondaryText: 'إعادة',
        onSecondary: buildLevel
      });
    }

    function fail() {
      running = false;
      SFX.gameover();
      haptic(28);
      api.onGameOver(score);
      overlay.show({ title: 'سقطت!', scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
    }

    function update(dt) {
      fx.update(dt);
      if (MODE === 'wallninja') {
        const climbSpd = 125 + level * 12;
        player.y -= climbSpd * dt;
        player.x += player.vx * dt;
        if (player.x <= 24) { player.x = 24; player.vx = 0; player.wall = -1; }
        if (player.x >= W - 24) { player.x = W - 24; player.vx = 0; player.wall = 1; }
        camY = player.y - H * 0.65;
        altitude = Math.max(altitude, Math.floor((H - 90 - player.y)));
        score = altitude;
        api.onScore(score);
        for (const sp of spikes) {
          const sx = sp.side === -1 ? 18 : W - 18;
          if (Math.abs(player.x - sx) < 18 && player.y + player.r > sp.y && player.y - player.r < sp.y + sp.h) {
            fail(); return;
          }
        }
        if (altitude >= GOAL_ALT) win();
      } else if (MODE === 'chargejump') {
        if (charging && landed) {
          chargePow = Math.min(1, chargePow + dt * 1.15);
        }
        if (!landed) {
          player.vy += GRAV * dt;
          player.x += player.vx * dt;
          player.y += player.vy * dt;
          if (player.vy > 0) {
            for (let i = 0; i < platforms.length; i++) {
              const p = platforms[i];
              if (player.x >= p.x - 4 && player.x <= p.x + p.w + 4 && player.y + player.r >= p.y && player.y + player.r <= p.y + 22) {
                player.y = p.y - player.r;
                player.vx = 0; player.vy = 0; landed = true;
                if (i > islandIdx) {
                  islandIdx = i;
                  score += 80;
                  api.onScore(score);
                  SFX.score();
                  fx.burst(player.x, p.y, '#10b981', 10);
                  if (islandIdx === platforms.length - 1) { win(); return; }
                }
              }
            }
          }
          if (player.y > H + 30) { fail(); return; }
        }
        camY += (player.x - 74 - camY) * Math.min(1, dt * 8);
      } else {
        // Vertical climb jumper
        if (keys.left || steerL) targetX = player.x - 240 * dt;
        if (keys.right || steerR) targetX = player.x + 240 * dt;
        player.vx = Phys.clamp((targetX - player.x) * 8, -260, 260);
        player.x += player.vx * dt;
        if (player.x < -10) { player.x = W + 10; targetX = player.x; }
        if (player.x > W + 10) { player.x = -10; targetX = player.x; }

        player.vy += GRAV * dt;
        player.y += player.vy * dt;

        platforms.forEach(p => {
          if (p.vx) {
            p.x += p.vx * dt;
            if (p.x < 8 || p.x + p.w > W - 8) p.vx *= -1;
          }
          if (!p.broken && player.vy > 0 && player.x + 8 > p.x && player.x - 8 < p.x + p.w &&
              player.y + player.r >= p.y && player.y + player.r <= p.y + 18) {
            player.vy = p.type === 'spring' ? -620 : -440;
            SFX[p.type === 'spring' ? 'powerup' : 'bounce']();
            haptic(p.type === 'spring' ? 14 : 6);
            fx.burst(player.x, p.y, p.type === 'spring' ? '#fbbf24' : PAL[2], 7);
            if (p.type === 'crumble') p.broken = true;
          }
        });

        if (player.y < camY + H * 0.42) camY = player.y - H * 0.42;
        altitude = Math.max(altitude, Math.floor(H - 90 - player.y));
        score = altitude;
        api.onScore(score);

        if (altitude >= GOAL_ALT) { win(); return; }
        if (player.y - camY > H + 30) { fail(); return; }
      }
    }

    function draw() {
      const grd = ctx.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, PAL[0]); grd.addColorStop(1, PAL[1]);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);

      if (MODE === 'wallninja') {
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, 0, 14, H);
        ctx.fillRect(W - 14, 0, 14, H);
        spikes.forEach(sp => {
          const sy = sp.y - camY;
          if (sy < -40 || sy > H + 40) return;
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          if (sp.side === -1) { ctx.moveTo(14, sy); ctx.lineTo(30, sy + sp.h / 2); ctx.lineTo(14, sy + sp.h); }
          else { ctx.moveTo(W - 14, sy); ctx.lineTo(W - 30, sy + sp.h / 2); ctx.lineTo(W - 14, sy + sp.h); }
          ctx.fill();
        });
        ctx.fillStyle = PAL[2];
        ctx.beginPath(); ctx.arc(player.x, player.y - camY, player.r, 0, Math.PI * 2); ctx.fill();
      } else if (MODE === 'chargejump') {
        ctx.save(); ctx.translate(-camY, 0);
        platforms.forEach((p, idx) => {
          ctx.fillStyle = idx === platforms.length - 1 ? '#fbbf24' : PAL[3];
          ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 8); ctx.fill();
        });
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        if (charging) {
          ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(W / 2 - 60, 40, 120, 10);
          ctx.fillStyle = '#fbbf24'; ctx.fillRect(W / 2 - 60, 40, 120 * chargePow, 10);
        }
      } else {
        platforms.forEach(p => {
          if (p.broken) return;
          const py = p.y - camY;
          if (py < -20 || py > H + 20) return;
          ctx.fillStyle = p.type === 'spring' ? '#fbbf24' : (p.type === 'moving' ? '#38bdf8' : (p.type === 'crumble' ? '#fb7185' : PAL[3]));
          ctx.beginPath(); ctx.roundRect(p.x, py, p.w, p.h, 5); ctx.fill();
        });
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(player.x, player.y - camY, player.r, 0, Math.PI * 2); ctx.fill();
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px Tajawal, system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(MODE === 'chargejump' ? `المنصة: ${islandIdx}/${platforms.length - 1}` : `الارتفاع: ${altitude}/${GOAL_ALT}م`, 12, 22);
      fx.draw(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000);
      lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function mapX(cx) { const r = canvas.getBoundingClientRect(); return ((cx - r.left) / r.width) * W; }
    function onDown(e) {
      if (e.target.closest('button') || !running || paused) return;
      if (MODE === 'wallninja') {
        player.vx = player.wall === -1 ? 460 : -460;
        SFX.tap(); haptic(8);
      } else if (MODE === 'chargejump') {
        if (landed) { charging = true; chargePow = 0.1; }
      } else {
        dragging = true; dragX0 = mapX(e.clientX); shipX0 = player.x;
      }
    }
    function onMove(e) {
      if (!dragging || MODE !== 'climb') return;
      targetX = Phys.clamp(shipX0 + (mapX(e.clientX) - dragX0), 14, W - 14);
    }
    function onUp() {
      dragging = false;
      if (MODE === 'chargejump' && charging && landed) {
        charging = false; landed = false;
        player.vx = 130 + chargePow * 290;
        player.vy = -(280 + chargePow * 310);
        SFX.shoot(); haptic(10);
      }
    }
    function onKD(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
      if (e.code === 'Space' && MODE === 'wallninja') { e.preventDefault(); player.vx = player.wall === -1 ? 460 : -460; }
    }
    function onKU(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
    }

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
