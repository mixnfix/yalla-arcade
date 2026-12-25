/* =====================================================================
 * GAME 11: كاسر الجواهر (Gem Breaker) — 30 Levels · 3 Temples · Multi-Ball & Lasers
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const TEMPLES = [
    {
      name: 'معبد الياقوت',
      bg: ['#081229', '#102046', '#1b2e5e'],
      arch: 'rgba(56, 189, 248, 0.14)',
      paddle: ['#38bdf8', '#0284c7'],
      pal: [
        ['#fda4af', '#e11d48', '#881337'],
        ['#7dd3fc', '#0284c7', '#0c4a6e'],
        ['#fde047', '#d97706', '#78350f'],
        ['#a7f3d0', '#059669', '#064e3b']
      ]
    },
    {
      name: 'قصر الزمرد',
      bg: ['#041a18', '#08332f', '#0f4c45'],
      arch: 'rgba(52, 211, 153, 0.15)',
      paddle: ['#34d399', '#059669'],
      pal: [
        ['#6ee7b7', '#10b981', '#064e3b'],
        ['#bae6fd', '#0ea5e9', '#075985'],
        ['#fef08a', '#eab308', '#713f12'],
        ['#ddd6fe', '#7c3aed', '#4c1d95']
      ]
    },
    {
      name: 'قلعة الشمس الذهبية',
      bg: ['#170c06', '#2c1608', '#422006'],
      arch: 'rgba(251, 191, 36, 0.16)',
      paddle: ['#fbbf24', '#d97706'],
      pal: [
        ['#fef08a', '#f59e0b', '#78350f'],
        ['#fca5a5', '#dc2626', '#7f1d1d'],
        ['#bae6fd', '#0284c7', '#0c4a6e'],
        ['#fed7aa', '#ea580c', '#7c2d12']
      ]
    }
  ];

  registerGame('gem-breaker', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 450);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const temple = TEMPLES[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;
    const IS_BOSS = level % 5 === 0;

    // Comfortable L/R thumb buttons below canvas + smooth relative drag on canvas
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'grid grid-cols-2 gap-2.5 w-full select-none';
    controls.style.maxWidth = W + 'px';
    controls.innerHTML = `
      <button type="button" data-gb="l" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-sm font-extrabold text-[var(--foreground)]"><span>◀</span><span>يسار</span></button>
      <button type="button" data-gb="r" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-sm font-extrabold text-[var(--foreground)]"><span>يمين</span><span>▶</span></button>
    `;
    wrap.appendChild(controls);

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, lives = 3, combo = 0;
    let wideT = 0, fireT = 0, laserT = 0, laserCd = 0;
    let steerL = false, steerR = false;
    const keys = { left: false, right: false };
    let dragging = false, dragX0 = 0, padX0 = W / 2, targetX = W / 2;

    const paddle = { x: W / 2, y: H - 34, w: 86, baseW: 86, h: 13 };
    let bricks = [], balls = [], capsules = [], lasers = [], boss = null;

    function baseBallSpeed() {
      return Math.min(370, 265 + subLvl * 6 + worldIdx * 20);
    }

    function spawnStuckBall() {
      balls = [{
        x: paddle.x, y: paddle.y - 14, vx: 0, vy: 0, r: 7.5, stuck: true, trail: []
      }];
    }

    function launchStuckBalls() {
      const spd = baseBallSpeed();
      let launched = false;
      balls.forEach(b => {
        if (!b.stuck) return;
        const a = -Math.PI / 2 + Math.sin(elapsed * 2.8) * 0.42;
        b.vx = Math.cos(a) * spd;
        b.vy = Math.sin(a) * spd;
        b.stuck = false;
        launched = true;
      });
      if (launched) { SFX.launch(); haptic(8); }
    }

    function generateBricks() {
      bricks = [];
      const cols = 8;
      const padX = 14, gap = 5;
      const bw = (W - padX * 2 - gap * (cols - 1)) / cols;
      const bh = 18;
      const rows = Math.min(7, 4 + Math.floor(subLvl / 3) + (worldIdx > 0 ? 1 : 0));
      const pattern = (level - 1) % 6;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          let keep = true;
          if (pattern === 1 && (r + c) % 2 === 1 && r > 0) keep = false; // Checkerboard
          if (pattern === 2 && Math.abs(c - 3.5) > (rows - r) * 0.9 + 0.8) keep = false; // Pyramid
          if (pattern === 3 && (c === 3 || c === 4) && r > 0 && r < rows - 1) keep = false; // Twin towers
          if (pattern === 4 && r > 0 && r < rows - 1 && c > 0 && c < cols - 1 && (r + c) % 3 === 0) keep = false; // Vault
          if (pattern === 5 && Math.abs(c - 3.5) < 1.2 && r % 2 === 1) keep = false; // Fortress gate
          if (!keep) continue;

          const isTnt = level >= 3 && r === Math.floor(rows / 2) && (c === 2 || c === 5);
          let hp = 1;
          if (!isTnt && r === 0 && level >= 4) hp = worldIdx === 2 ? 3 : 2;
          else if (!isTnt && r === 1 && level >= 11 && c % 2 === 0) hp = 2;

          bricks.push({
            x: padX + c * (bw + gap),
            y: 46 + r * (bh + gap),
            w: bw, h: bh,
            hp, maxHp: hp,
            colIdx: (r + c + worldIdx) % temple.pal.length,
            tnt: isTnt,
            alive: true
          });
        }
      }

      if (IS_BOSS) {
        const bHp = 8 + Math.floor(level * 0.45);
        boss = { x: W / 2, y: 46 + rows * (bh + gap) + 26, r: 22, vx: 72 + worldIdx * 18, hp: bHp, maxHp: bHp, alive: true };
      } else {
        boss = null;
      }
    }

    function buildLevel() {
      fx.clear();
      score = 0; lives = 3; combo = 0; elapsed = 0;
      wideT = 0; fireT = 0; laserT = 0; laserCd = 0;
      paddle.w = paddle.baseW; paddle.x = W / 2; targetX = W / 2;
      capsules = []; lasers = [];
      generateBricks();
      spawnStuckBall();
      api.onScore(0);
      api.onGoal(`${temple.name} · ${IS_BOSS ? 'حطّم قلب الكريستال والجواهر' : 'كسّر جميع الجواهر'} (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function maybeDropCapsule(x, y) {
      if (Math.random() > 0.24) return;
      const roll = Math.random();
      let type = 'wide';
      if (roll < 0.30) type = 'multi';
      else if (roll < 0.56) type = 'fire';
      else if (roll < 0.80) type = 'laser';
      capsules.push({ x, y, vy: 115, r: 12, type });
    }

    function damageBrick(br, instantDestroy) {
      if (!br.alive) return;
      br.hp = instantDestroy ? 0 : br.hp - 1;
      const cx = br.x + br.w / 2, cy = br.y + br.h / 2;
      const col = temple.pal[br.colIdx][1];

      if (br.hp <= 0) {
        br.alive = false;
        combo++;
        const pts = (br.maxHp * 25 + Math.min(40, combo * 5));
        score += pts; api.onScore(score);
        if (br.tnt) {
          SFX.explode(); haptic(20); fx.shake(8);
          fx.ring(cx, cy, '#fb923c', 74);
          fx.burst(cx, cy, '#f97316', 20, 180);
          fx.popup(cx, cy, '💥 انفجار!', '#fb923c', 15);
          bricks.forEach(nb => {
            if (nb.alive && Phys.dist(cx, cy, nb.x + nb.w / 2, nb.y + nb.h / 2) < 72) {
              damageBrick(nb, true);
            }
          });
        } else {
          SFX.combo(Math.min(4, combo)); haptic(7);
          fx.burst(cx, cy, col, 9, 145);
          maybeDropCapsule(cx, cy);
        }
      } else {
        SFX.stone(); haptic(5);
        fx.burst(cx, cy, '#e2e8f0', 4, 90);
      }
    }

    function damageBoss(hitX, hitY) {
      if (!boss || !boss.alive) return;
      boss.hp--;
      fx.burst(hitX, hitY, '#fde047', 8, 120);
      if (boss.hp <= 0) {
        boss.alive = false;
        score += 250; api.onScore(score);
        SFX.explode(); haptic(28); fx.shake(12); fx.flash(0.25); fx.freeze(0.04);
        fx.ring(boss.x, boss.y, '#fde047', 110);
        fx.burst(boss.x, boss.y, '#fbbf24', 30, 210);
        fx.popup(boss.x, boss.y, '👑 تحطيم القلب +250!', '#fde047', 17);
        capsules.push({ x: boss.x, y: boss.y, vy: 110, r: 12, type: 'multi' });
      } else {
        SFX.rim(); haptic(10);
      }
    }

    function checkWin() {
      const anyBrick = bricks.some(b => b.alive);
      const anyBoss = boss && boss.alive;
      if (!anyBrick && !anyBoss) {
        running = false;
        const stars = lives >= 3 ? 3 : (lives === 2 ? 2 : 1);
        score += lives * 100; api.onScore(score);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `سيد الجواهر! المستوى ${level}`,
          subtitle: `${temple.name} · متبقي ${lives} أرواح`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      if (wideT > 0) wideT = Math.max(0, wideT - dt);
      if (fireT > 0) fireT = Math.max(0, fireT - dt);
      if (laserT > 0) laserT = Math.max(0, laserT - dt);

      const targetW = wideT > 0 ? 124 : paddle.baseW;
      paddle.w += (targetW - paddle.w) * Math.min(1, dt * 10);

      // Smooth comfortable paddle steering
      const l = keys.left || steerL, r = keys.right || steerR;
      if (l && !r) targetX = paddle.x - 320 * dt;
      else if (r && !l) targetX = paddle.x + 320 * dt;
      const halfW = paddle.w / 2 + 6;
      targetX = Phys.clamp(targetX, halfW, W - halfW);
      paddle.x += (targetX - paddle.x) * Math.min(1, dt * 14);

      // Moving Crystal Guardian Core on Boss levels
      if (boss && boss.alive) {
        boss.x += boss.vx * dt;
        if (boss.x < boss.r + 16 || boss.x > W - boss.r - 16) boss.vx *= -1;
      }

      // Twin Laser Paddle firing
      if (laserT > 0 && balls.some(b => !b.stuck)) {
        laserCd -= dt;
        if (laserCd <= 0) {
          laserCd = 0.34;
          lasers.push(
            { x: paddle.x - paddle.w * 0.38, y: paddle.y - 10 },
            { x: paddle.x + paddle.w * 0.38, y: paddle.y - 10 }
          );
          SFX.laser();
        }
      }

      for (let i = lasers.length - 1; i >= 0; i--) {
        const lz = lasers[i];
        lz.y -= 480 * dt;
        let hit = false;
        if (boss && boss.alive && Phys.dist(lz.x, lz.y, boss.x, boss.y) < boss.r + 4) {
          damageBoss(lz.x, lz.y); hit = true;
        }
        if (!hit) {
          for (const br of bricks) {
            if (!br.alive) continue;
            if (lz.x >= br.x && lz.x <= br.x + br.w && lz.y >= br.y && lz.y <= br.y + br.h) {
              damageBrick(br, false); hit = true; break;
            }
          }
        }
        if (hit || lz.y < 16) lasers.splice(i, 1);
      }

      // Update Balls
      const spd = baseBallSpeed();
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        if (b.stuck) {
          b.x = paddle.x; b.y = paddle.y - 14;
          continue;
        }
        const steps = 3, sdt = dt / steps;
        for (let s = 0; s < steps; s++) {
          b.x += b.vx * sdt; b.y += b.vy * sdt;

          // Arena walls
          if (b.x - b.r < 6) { b.x = 6 + b.r; b.vx = Math.abs(b.vx); SFX.tap(); }
          if (b.x + b.r > W - 6) { b.x = W - 6 - b.r; b.vx = -Math.abs(b.vx); SFX.tap(); }
          if (b.y - b.r < 28) { b.y = 28 + b.r; b.vy = Math.abs(b.vy); SFX.tap(); }

          // Paddle bounce with precise angle steering
          if (b.vy > 0 && b.y + b.r >= paddle.y - paddle.h / 2 && b.y - b.r <= paddle.y + paddle.h / 2 &&
              b.x >= paddle.x - paddle.w / 2 - 4 && b.x <= paddle.x + paddle.w / 2 + 4) {
            const rel = Phys.clamp((b.x - paddle.x) / (paddle.w / 2), -0.92, 0.92);
            const bounceA = -Math.PI / 2 + rel * 1.08;
            b.vx = Math.cos(bounceA) * spd;
            b.vy = Math.sin(bounceA) * spd;
            b.y = paddle.y - paddle.h / 2 - b.r - 0.5;
            combo = 0;
            SFX.rim(); haptic(8);
            fx.burst(b.x, paddle.y - 6, temple.paddle[0], 6, 95);
          }

          // Boss collision
          if (boss && boss.alive) {
            const dx = b.x - boss.x, dy = b.y - boss.y;
            const dist = Math.hypot(dx, dy);
            if (dist < boss.r + b.r && dist > 0.1) {
              const nx = dx / dist, ny = dy / dist;
              b.x = boss.x + nx * (boss.r + b.r + 1);
              b.y = boss.y + ny * (boss.r + b.r + 1);
              const dot = b.vx * nx + b.vy * ny;
              b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
              damageBoss(b.x, b.y);
            }
          }

          // Brick collision
          for (const br of bricks) {
            if (!br.alive) continue;
            const cx = Phys.clamp(b.x, br.x, br.x + br.w);
            const cy = Phys.clamp(b.y, br.y, br.y + br.h);
            const dx = b.x - cx, dy = b.y - cy;
            if (dx * dx + dy * dy <= b.r * b.r) {
              if (fireT <= 0) {
                if (Math.abs(dx) > Math.abs(dy)) b.vx = dx >= 0 ? Math.abs(b.vx) : -Math.abs(b.vx);
                else b.vy = dy >= 0 ? Math.abs(b.vy) : -Math.abs(b.vy);
              }
              damageBrick(br, fireT > 0);
              break;
            }
          }
        }

        // Normalize ball speed slightly so it never stalls horizontally
        const curSpd = Math.hypot(b.vx, b.vy);
        if (curSpd > 1) {
          if (Math.abs(b.vy) < spd * 0.22) b.vy = (b.vy >= 0 ? 1 : -1) * spd * 0.25;
          const ns = Math.hypot(b.vx, b.vy);
          b.vx = (b.vx / ns) * spd; b.vy = (b.vy / ns) * spd;
        }

        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 9) b.trail.shift();

        if (b.y > H + 20) balls.splice(i, 1);
      }

      // Lost all balls
      if (balls.length === 0) {
        lives--; combo = 0;
        SFX.hit(); haptic(24); fx.shake(8);
        if (lives <= 0) {
          running = false; SFX.gameover(); api.onGameOver(score);
          overlay.show({
            title: 'انتهت المحاولات!',
            subtitle: 'التقط كبسولات القوة ×3 وكرة النار للفوز بسهولة',
            scoreText: `النقاط: ${score}`,
            buttonText: 'حاول تاني',
            onAction: buildLevel
          });
          return;
        }
        spawnStuckBall();
      }

      // Falling Powerup Capsules
      for (let i = capsules.length - 1; i >= 0; i--) {
        const cap = capsules[i];
        cap.y += cap.vy * dt;
        if (Math.abs(cap.y - paddle.y) < 18 && Math.abs(cap.x - paddle.x) < paddle.w / 2 + 12) {
          SFX.shield(); haptic(14);
          score += 50; api.onScore(score);
          if (cap.type === 'multi') {
            const src = balls[0];
            if (src && balls.length < 6) {
              const baseA = src.stuck ? -Math.PI / 2 : Math.atan2(src.vy, src.vx);
              src.stuck = false;
              if (Math.hypot(src.vx, src.vy) < 10) { src.vx = 0; src.vy = -spd; }
              [-0.36, 0.36].forEach(off => {
                balls.push({
                  x: src.x, y: src.y,
                  vx: Math.cos(baseA + off) * spd, vy: Math.sin(baseA + off) * spd,
                  r: 7.5, stuck: false, trail: []
                });
              });
            }
            fx.popup(paddle.x, paddle.y - 24, '×3 ثلاث كرات!', '#38bdf8', 16);
          } else if (cap.type === 'fire') {
            fireT = 7.0;
            fx.popup(paddle.x, paddle.y - 24, '🔥 كرة النار!', '#fb923c', 16);
          } else if (cap.type === 'wide') {
            wideT = 9.0;
            fx.popup(paddle.x, paddle.y - 24, '↔️ مضرب عملاق!', '#4ade80', 16);
          } else if (cap.type === 'laser') {
            laserT = 6.5;
            fx.popup(paddle.x, paddle.y - 24, '⚡ مدفع الليزر!', '#fde047', 16);
          }
          fx.burst(cap.x, cap.y, '#fde047', 12, 130);
          capsules.splice(i, 1); continue;
        }
        if (cap.y > H + 20) capsules.splice(i, 1);
      }

      checkWin();
    }

    function draw() {
      fx.beginShake(ctx);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, temple.bg[0]);
      bg.addColorStop(0.55, temple.bg[1]);
      bg.addColorStop(1, temple.bg[2]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(255,245,210,0.055)', 3);

      // Temple architectural arches & glowing crystal sconces in background
      ctx.strokeStyle = temple.arch; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const ax = W * (0.2 + i * 0.3);
        ctx.beginPath(); ctx.arc(ax, H * 0.45, 58, Math.PI, 0); ctx.stroke();
        Draw.ambientGlow(ctx, ax, H * 0.45 - 56, 26, temple.paddle[0], 0.24);
      }

      // Faceted Gemstone Bricks
      bricks.forEach(br => {
        if (!br.alive) return;
        if (br.tnt) {
          Draw.ambientGlow(ctx, br.x + br.w / 2, br.y + br.h / 2, 18, '#f97316', 0.32);
          ctx.fillStyle = '#dc2626';
          ctx.beginPath(); ctx.roundRect(br.x, br.y, br.w, br.h, 4); ctx.fill();
          ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = '#fef08a'; ctx.font = '900 10px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('💥', br.x + br.w / 2, br.y + br.h / 2 + 0.5);
          return;
        }
        const [hi, mid, lo] = temple.pal[br.colIdx];
        const g = ctx.createLinearGradient(br.x, br.y, br.x, br.y + br.h);
        g.addColorStop(0, hi); g.addColorStop(0.45, mid); g.addColorStop(1, lo);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.roundRect(br.x, br.y, br.w, br.h, 4); ctx.fill();
        // Cut-jewel diagonal upper-left facet shine
        ctx.fillStyle = 'rgba(255,255,255,0.24)';
        ctx.beginPath();
        ctx.moveTo(br.x + 2, br.y + 2);
        ctx.lineTo(br.x + br.w * 0.62, br.y + 2);
        ctx.lineTo(br.x + br.w * 0.32, br.y + br.h * 0.56);
        ctx.lineTo(br.x + 2, br.y + br.h * 0.72);
        ctx.closePath(); ctx.fill();
        // Faceted inner highlight bevel
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
        ctx.strokeRect(br.x + 2, br.y + 2, Math.max(1, br.w - 4), Math.max(1, br.h - 4));
        // Armor rim or cracks if multi-HP
        if (br.maxHp > 1) {
          ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.roundRect(br.x, br.y, br.w, br.h, 4); ctx.stroke();
          if (br.hp < br.maxHp) {
            ctx.strokeStyle = 'rgba(15,23,42,0.75)'; ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(br.x + br.w * 0.35, br.y + 2);
            ctx.lineTo(br.x + br.w * 0.5, br.y + br.h * 0.55);
            ctx.lineTo(br.x + br.w * 0.65, br.y + br.h - 2);
            ctx.stroke();
          }
        }
      });

      // Crystal Guardian Boss Core
      if (boss && boss.alive) {
        Draw.ambientGlow(ctx, boss.x, boss.y, boss.r * 1.9, '#fbbf24', 0.42);
        ctx.save();
        ctx.translate(boss.x, boss.y);
        Draw.glossySphere(ctx, 0, 0, boss.r, '#fef08a', '#f59e0b', '#92400e', false);
        ctx.fillStyle = '#fff'; ctx.font = '900 15px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('👑', 0, 1);
        ctx.restore();
        const bw = 54, bx = boss.x - bw / 2, by = boss.y - boss.r - 12;
        Draw.hudBar(ctx, bx, by, bw, 6, boss.hp / Math.max(1, boss.maxHp), '#f59e0b', '#fde047');
      }

      // Lasers
      lasers.forEach(lz => {
        Draw.ambientGlow(ctx, lz.x, lz.y - 4, 12, '#fde047', 0.5);
        ctx.fillStyle = '#fef08a'; ctx.fillRect(lz.x - 1.5, lz.y - 10, 3, 12);
      });

      // Powerup Capsules
      capsules.forEach(cap => {
        const meta = {
          multi: { bg: '#0284c7', txt: '×3' },
          fire:  { bg: '#ea580c', txt: '🔥' },
          wide:  { bg: '#16a34a', txt: '↔' },
          laser: { bg: '#ca8a04', txt: '⚡' }
        }[cap.type];
        Draw.ambientGlow(ctx, cap.x, cap.y, 18, meta.bg, 0.36);
        ctx.fillStyle = meta.bg;
        ctx.beginPath(); ctx.roundRect(cap.x - 14, cap.y - 9, 28, 18, 9); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.font = '900 10px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(meta.txt, cap.x, cap.y + 0.5);
      });

      // Metallic Energy Paddle with thruster glows
      Draw.ambientGlow(ctx, paddle.x - paddle.w / 2 + 4, paddle.y + 4, 14, temple.paddle[0], 0.42);
      Draw.ambientGlow(ctx, paddle.x + paddle.w / 2 - 4, paddle.y + 4, 14, temple.paddle[0], 0.42);
      const pg = ctx.createLinearGradient(paddle.x - paddle.w / 2, paddle.y, paddle.x + paddle.w / 2, paddle.y);
      pg.addColorStop(0, temple.paddle[1]); pg.addColorStop(0.5, temple.paddle[0]); pg.addColorStop(1, temple.paddle[1]);
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.roundRect(paddle.x - paddle.w / 2, paddle.y - paddle.h / 2, paddle.w, paddle.h, 7); ctx.fill();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.8; ctx.stroke();
      if (laserT > 0) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(paddle.x - paddle.w * 0.4, paddle.y - 11, 4, 6);
        ctx.fillRect(paddle.x + paddle.w * 0.4 - 4, paddle.y - 11, 4, 6);
      }

      // Balls & Energy Trails
      balls.forEach(b => {
        if (b.stuck) {
          // Animated launch aim preview
          const a = -Math.PI / 2 + Math.sin(elapsed * 2.8) * 0.42;
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + Math.cos(a) * 52, b.y + Math.sin(a) * 52); ctx.stroke();
          ctx.setLineDash([]);
        }
        b.trail.forEach((tr, idx) => {
          const f = (idx + 1) / b.trail.length;
          ctx.fillStyle = fireT > 0 ? `rgba(249, 115, 22, ${f * 0.55})` : `rgba(56, 189, 248, ${f * 0.35})`;
          ctx.beginPath(); ctx.arc(tr.x, tr.y, Math.max(0.5, b.r * f * 0.85), 0, Math.PI * 2); ctx.fill();
        });
        if (fireT > 0) {
          Draw.ambientGlow(ctx, b.x, b.y, b.r * 2.6, '#f97316', 0.52);
          Draw.glossySphere(ctx, b.x, b.y, b.r + 1, '#fef08a', '#f97316', '#9a3412', false);
        } else {
          Draw.ambientGlow(ctx, b.x, b.y, b.r * 2.1, '#38bdf8', 0.32);
          Draw.glossySphere(ctx, b.x, b.y, b.r, '#ffffff', '#38bdf8', '#0369a1', false);
        }
      });

      // Top HUD
      const remBricks = bricks.filter(b => b.alive).length;
      Draw.hudPill(ctx, 8, 5, 108, 20);
      Draw.hudPill(ctx, W - 64, 5, 56, 20);
      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#e0f2fe'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`الجواهر: ${remBricks}${fireT > 0 ? ' · 🔥' : ''}${laserT > 0 ? ' · ⚡' : ''}`, 14, 19);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fb7185';
      ctx.fillText('♥'.repeat(lives) + '♡'.repeat(Math.max(0, 3 - lives)), W - 14, 19);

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
    const onD = e => {
      if (e.target.closest('button') || !running || paused) return;
      dragging = true; dragX0 = mapX(e.clientX); padX0 = paddle.x;
      if (balls.some(b => b.stuck)) launchStuckBalls();
    };
    const onM = e => {
      if (!dragging) return;
      targetX = padX0 + (mapX(e.clientX) - dragX0) * 1.05;
    };
    const onU = () => { dragging = false; };
    const onKD = e => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
      if (e.key === ' ' || e.key === 'ArrowUp') launchStuckBalls();
    };
    const onKU = e => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
    };

    const bind = (s, fn) => {
      const b = controls.querySelector(s);
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); fn(true); haptic(6);
        if (balls.some(ball => ball.stuck)) launchStuckBalls();
      });
      b.addEventListener('pointerup', () => fn(false));
      b.addEventListener('pointerleave', () => fn(false));
      b.addEventListener('pointercancel', () => fn(false));
    };
    bind('[data-gb="l"]', v => { steerL = v; });
    bind('[data-gb="r"]', v => { steerR = v; });

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU); window.addEventListener('pointercancel', onU);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() {
        running = false; cancelAnimationFrame(raf);
        frame.removeEventListener('pointerdown', onD);
        window.removeEventListener('pointermove', onM);
        window.removeEventListener('pointerup', onU); window.removeEventListener('pointercancel', onU);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
