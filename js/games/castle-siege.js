/* =====================================================================
 * GAME 2: حصار القلعة (Castle Siege) — Studio Sunset Demolition Physics
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  // 10 Handcrafted Medieval Fortress Blueprints (normalized offsets from right fort base)
  const LEVEL_NAMES = [
    'بوابة القرية', 'البرج التوأم', 'مخزن البارود', 'قلعة الجليد', 'الهرم الحصين',
    'الجسر المعلق', 'القلعة الملكية', 'برج المتفجرات', 'الحصن المنيع', 'القصر الأعظم'
  ];

  registerGame('castle-siege', function (container, api, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 400, 0.62, 490);
    const fx = createFX();
    const GROUND_Y = H - 46;
    const ANCHOR = { x: 64, y: GROUND_Y - 64 };
    const GRAV = 560;

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let shotsLeft = 5, score = 0, settledT = 0;
    let dragging = false, pullX = ANCHOR.x, pullY = ANCHOR.y;
    let ball = null, trail = [], blocks = [], guards = [];
    const clouds = [
      { x: 48, y: 52, s: 1.0, v: 6 },
      { x: 210, y: 36, s: 0.78, v: 4.5 },
      { x: 330, y: 66, s: 0.9, v: 5.5 }
    ];

    function addArch(cx, baseY, mat = 'wood', roofMat = 'wood') {
      blocks.push({ x: cx - 22, y: baseY - 38, w: 10, h: 38, vx: 0, vy: 0, hp: mat === 'stone' ? 3 : (mat === 'ice' ? 1 : 2), maxHp: mat === 'stone' ? 3 : 2, type: mat });
      blocks.push({ x: cx + 12, y: baseY - 38, w: 10, h: 38, vx: 0, vy: 0, hp: mat === 'stone' ? 3 : (mat === 'ice' ? 1 : 2), maxHp: mat === 'stone' ? 3 : 2, type: mat });
      blocks.push({ x: cx - 25, y: baseY - 48, w: 50, h: 10, vx: 0, vy: 0, hp: roofMat === 'stone' ? 3 : (roofMat === 'ice' ? 1 : 2), maxHp: 2, type: roofMat });
    }
    function addTNT(cx, baseY) {
      blocks.push({ x: cx - 11, y: baseY - 24, w: 22, h: 24, vx: 0, vy: 0, hp: 1, maxHp: 1, type: 'tnt' });
    }
    function addGuard(cx, baseY) {
      guards.push({ x: cx, y: baseY - 12, r: 12, vx: 0, vy: 0, alive: true, blink: Math.random() * 4 });
    }

    function buildLevel() {
      fx.clear();
      blocks = []; guards = []; ball = null; trail = [];
      score = 0; settledT = 0; dragging = false;
      shotsLeft = Math.max(4, 6 - Math.floor(level / 4));
      const f1 = W * 0.62, f2 = W * 0.80, fmid = W * 0.71;

      if (level === 1) {
        addArch(fmid, GROUND_Y, 'wood', 'wood');
        addGuard(fmid, GROUND_Y);
        addGuard(fmid, GROUND_Y - 48);
      } else if (level === 2) {
        addArch(f1, GROUND_Y, 'wood', 'wood');
        addArch(f2, GROUND_Y, 'wood', 'wood');
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y);
      } else if (level === 3) {
        addArch(f1, GROUND_Y, 'wood', 'wood');
        addArch(f2, GROUND_Y, 'stone', 'wood');
        addTNT(fmid, GROUND_Y);
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(f2, GROUND_Y - 48);
      } else if (level === 4) {
        addArch(f1, GROUND_Y, 'ice', 'ice');
        addArch(f1, GROUND_Y - 48, 'ice', 'wood');
        addArch(f2, GROUND_Y, 'ice', 'ice');
        addGuard(f1, GROUND_Y); addGuard(f1, GROUND_Y - 48); addGuard(f2, GROUND_Y);
      } else if (level === 5) {
        addArch(f1, GROUND_Y, 'stone', 'wood');
        addArch(f2, GROUND_Y, 'stone', 'wood');
        addArch(fmid, GROUND_Y - 48, 'wood', 'stone');
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(fmid, GROUND_Y - 48);
      } else if (level === 6) {
        addArch(f1, GROUND_Y, 'wood', 'stone');
        addArch(f2, GROUND_Y, 'wood', 'stone');
        blocks.push({ x: f1 + 12, y: GROUND_Y - 58, w: f2 - f1 - 24, h: 10, vx: 0, vy: 0, hp: 2, maxHp: 2, type: 'wood' });
        addTNT(fmid, GROUND_Y - 58);
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(fmid, GROUND_Y);
      } else if (level === 7) {
        addArch(f1, GROUND_Y, 'stone', 'stone');
        addArch(f2, GROUND_Y, 'stone', 'stone');
        addArch(f1, GROUND_Y - 48, 'wood', 'ice');
        addArch(f2, GROUND_Y - 48, 'wood', 'ice');
        addTNT(fmid, GROUND_Y);
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(f1, GROUND_Y - 48); addGuard(f2, GROUND_Y - 48);
      } else if (level === 8) {
        addArch(f1, GROUND_Y, 'ice', 'wood');
        addArch(f2, GROUND_Y, 'ice', 'wood');
        addTNT(f1, GROUND_Y - 48); addTNT(f2, GROUND_Y - 48);
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(fmid, GROUND_Y);
      } else if (level === 9) {
        addArch(f1, GROUND_Y, 'stone', 'stone');
        addArch(f2, GROUND_Y, 'stone', 'stone');
        addArch(fmid, GROUND_Y - 48, 'stone', 'wood');
        addArch(fmid, GROUND_Y - 96, 'ice', 'wood');
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(fmid, GROUND_Y - 48); addGuard(fmid, GROUND_Y - 96);
      } else {
        addArch(f1, GROUND_Y, 'stone', 'stone');
        addArch(f2, GROUND_Y, 'stone', 'stone');
        addArch(f1, GROUND_Y - 48, 'wood', 'stone');
        addArch(f2, GROUND_Y - 48, 'wood', 'stone');
        addArch(fmid, GROUND_Y - 96, 'wood', 'wood');
        addTNT(fmid, GROUND_Y);
        addGuard(f1, GROUND_Y); addGuard(f2, GROUND_Y); addGuard(f1, GROUND_Y - 48); addGuard(f2, GROUND_Y - 48); addGuard(fmid, GROUND_Y - 96);
      }

      api.onScore(0);
      api.onGoal(`${LEVEL_NAMES[level - 1]} — اهدم القلعة (${level}/10)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function explodeTNT(ex, ey) {
      SFX.explode(); haptic(35);
      fx.shake(13); fx.flash(0.32); fx.freeze(0.045);
      fx.ring(ex, ey, '#f97316', 105);
      fx.burst(ex, ey, '#f97316', 26, 230, 180);
      fx.burst(ex, ey, '#fef08a', 14, 150, 120);
      fx.splinters(ex, ey, '#9c5d26', 12);
      fx.popup(ex, ey - 20, 'انفجار! 💥', '#fde047', 18);

      blocks.forEach(b => {
        const d = Phys.dist(ex, ey, b.x + b.w / 2, b.y + b.h / 2);
        if (d < 105) {
          b.hp -= 3;
          const a = Math.atan2(b.y + b.h / 2 - ey, b.x + b.w / 2 - ex);
          b.vx += Math.cos(a) * 230; b.vy += Math.sin(a) * 230 - 90;
        }
      });
      guards.forEach(g => {
        if (!g.alive) return;
        if (Phys.dist(ex, ey, g.x, g.y) < 110) {
          g.alive = false; score += 180;
          fx.burst(g.x, g.y, '#10b981', 16, 150);
          fx.popup(g.x, g.y - 12, '+180', '#34d399', 15);
        }
      });
    }

    function checkResult() {
      const alive = guards.filter(g => g.alive).length;
      if (alive === 0) {
        running = false;
        const bonus = shotsLeft * 150;
        score += bonus; api.onScore(score);
        const stars = shotsLeft >= 2 ? 3 : (shotsLeft === 1 ? 2 : 1);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `سقطت القلعة!`,
          subtitle: `${LEVEL_NAMES[level - 1]} · مكافأة الطلقات +${bonus}`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      } else if (shotsLeft <= 0 && !ball) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({ title: 'نفدت القذائف!', subtitle: `تبقّى ${alive} حارس — غيّر الزاوية وحاول مجدداً`, scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);
      clouds.forEach(c => { c.x += c.v * dt; if (c.x > W + 50) c.x = -50; });

      // Update blocks
      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        if (b.hp <= 0) {
          const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
          const wasTnt = b.type === 'tnt';
          blocks.splice(i, 1);
          score += 45;
          if (wasTnt) explodeTNT(cx, cy);
          else if (b.type === 'ice') { SFX.glass(); fx.burst(cx, cy, '#bae6fd', 12, 150); }
          else if (b.type === 'stone') { SFX.stone(); fx.splinters(cx, cy, '#94a3b8', 8); }
          else { SFX.wood(); fx.splinters(cx, cy, '#b45309', 9); }
          continue;
        }
        b.vy += GRAV * dt * 0.85;
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.vx *= 0.91;
        if (b.y + b.h > GROUND_Y) {
          if (Math.abs(b.vy) > 190) b.hp--;
          b.y = GROUND_Y - b.h; b.vy = 0;
        }
        for (let j = 0; j < blocks.length; j++) {
          if (i === j) continue;
          const o = blocks[j];
          if (b.x + b.w - 2 > o.x && b.x + 2 < o.x + o.w && b.y + b.h >= o.y && b.y + b.h <= o.y + 16 && b.vy >= 0) {
            if (b.vy > 180) { b.hp--; o.hp--; }
            b.y = o.y - b.h; b.vy = 0;
          }
        }
      }

      // Update guards
      guards.forEach(g => {
        if (!g.alive) return;
        g.vy += GRAV * dt;
        g.x += g.vx * dt; g.y += g.vy * dt; g.vx *= 0.95;
        if (g.y + g.r > GROUND_Y) {
          if (Math.abs(g.vy) > 165) {
            g.alive = false; score += 150; SFX.combo(2);
            fx.burst(g.x, g.y, '#10b981', 14); fx.popup(g.x, g.y - 12, '+150', '#34d399');
          }
          g.y = GROUND_Y - g.r; g.vy *= -0.25;
        }
        blocks.forEach(b => {
          if (g.x + g.r > b.x && g.x - g.r < b.x + b.w && g.y + g.r > b.y && g.y < b.y + 10 && g.vy >= 0) {
            g.y = b.y - g.r; g.vy = 0;
          }
          // Falling roof crushes guard
          if (b.vy > 120 && g.x + g.r > b.x && g.x - g.r < b.x + b.w && Math.abs((b.y + b.h) - (g.y - g.r)) < 12) {
            g.alive = false; score += 150; SFX.combo(2);
            fx.burst(g.x, g.y, '#10b981', 14); fx.popup(g.x, g.y - 12, '+150', '#34d399');
          }
        });
      });

      // Sub-stepped cannonball physics
      if (ball) {
        const steps = 4, sdt = dt / steps;
        for (let s = 0; s < steps; s++) {
          ball.vy += GRAV * sdt;
          ball.x += ball.vx * sdt; ball.y += ball.vy * sdt;
          ball.life -= sdt;
          if (ball.y + ball.r > GROUND_Y) {
            ball.y = GROUND_Y - ball.r;
            ball.vy *= -0.42; ball.vx *= 0.76;
            if (Math.abs(ball.vy) > 45) { SFX.stone(); fx.burst(ball.x, GROUND_Y, '#92400e', 5, 80); }
          }
          for (const b of blocks) {
            const spd = Math.hypot(ball.vx, ball.vy);
            if (Phys.resolveCircleRect(ball, b, 0.42)) {
              const dmg = spd > 260 ? 2 : 1;
              b.hp -= dmg;
              b.vx += ball.vx * 0.36; b.vy += ball.vy * 0.22 - 35;
              score += 25;
              SFX[b.type === 'ice' ? 'glass' : (b.type === 'stone' ? 'stone' : 'wood')]();
              fx.shake(5); fx.burst(ball.x, ball.y, '#fbbf24', 7, 110);
            }
          }
          for (const g of guards) {
            if (!g.alive) continue;
            if (Phys.dist(ball.x, ball.y, g.x, g.y) < ball.r + g.r + 3) {
              g.alive = false; score += 180;
              SFX.combo(3); haptic(16);
              fx.burst(g.x, g.y, '#10b981', 18, 160);
              fx.ring(g.x, g.y, '#34d399', 46);
              fx.popup(g.x, g.y - 14, '+180', '#34d399', 16);
            }
          }
        }
        trail.push({ x: ball.x, y: ball.y, life: 0.45 });
        if (trail.length > 26) trail.shift();
        const spd = Math.hypot(ball.vx, ball.vy);
        if (ball.x > W + 40 || ball.x < -40 || ball.life <= 0 || (spd < 28 && ball.y > GROUND_Y - ball.r - 4)) {
          ball = null; settledT = 0.65;
        }
      }

      trail.forEach(t => { t.life -= dt; });
      trail = trail.filter(t => t.life > 0);
      api.onScore(score);

      if (!ball && settledT > 0) {
        settledT -= dt;
        if (settledT <= 0) checkResult();
      } else if (guards.every(g => !g.alive)) checkResult();
    }

    function drawSunsetScene() {
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, '#1e293b');
      sky.addColorStop(0.45, '#7c2d12');
      sky.addColorStop(0.82, '#ea580c');
      sky.addColorStop(1, '#fbbf24');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, GROUND_Y);

      // Glowing setting sun
      const sunX = W * 0.24, sunY = GROUND_Y - 95;
      const glow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 95);
      glow.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
      glow.addColorStop(0.35, 'rgba(251, 191, 36, 0.4)');
      glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunX, sunY, 95, 0, Math.PI * 2); ctx.fill();

      // Volumetric clouds
      clouds.forEach(c => {
        ctx.fillStyle = 'rgba(255, 237, 213, 0.25)';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 18 * c.s, 0, Math.PI * 2);
        ctx.arc(c.x + 18 * c.s, c.y - 4 * c.s, 22 * c.s, 0, Math.PI * 2);
        ctx.arc(c.x + 36 * c.s, c.y + 2 * c.s, 15 * c.s, 0, Math.PI * 2);
        ctx.fill();
      });

      // Distant mountain silhouettes
      ctx.fillStyle = 'rgba(67, 20, 7, 0.45)';
      ctx.beginPath(); ctx.moveTo(0, GROUND_Y);
      ctx.lineTo(W * 0.18, GROUND_Y - 78); ctx.lineTo(W * 0.42, GROUND_Y - 28);
      ctx.lineTo(W * 0.68, GROUND_Y - 92); ctx.lineTo(W, GROUND_Y - 34); ctx.lineTo(W, GROUND_Y);
      ctx.closePath(); ctx.fill();

      // Lush grassy hill ground
      const gr = ctx.createLinearGradient(0, GROUND_Y, 0, H);
      gr.addColorStop(0, '#16a34a');
      gr.addColorStop(0.22, '#15803d');
      gr.addColorStop(0.32, '#5c3a21');
      gr.addColorStop(1, '#3b2313');
      ctx.fillStyle = gr;
      ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, GROUND_Y, W, 3);
    }

    function draw() {
      fx.beginShake(ctx);
      drawSunsetScene();

      // Wooden Catapult Frame
      ctx.strokeStyle = '#451a03'; ctx.lineWidth = 8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ANCHOR.x, GROUND_Y); ctx.lineTo(ANCHOR.x, ANCHOR.y + 12);
      ctx.lineTo(ANCHOR.x - 11, ANCHOR.y - 6); ctx.moveTo(ANCHOR.x, ANCHOR.y + 12); ctx.lineTo(ANCHOR.x + 11, ANCHOR.y - 6);
      ctx.stroke();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4.5; ctx.stroke();
      // Catapult wheel
      Draw.glossySphere(ctx, ANCHOR.x, GROUND_Y - 5, 9, '#b45309', '#78350f', '#291003', false);

      // Stretched leather band & dotted aim arc
      if (dragging && !ball) {
        ctx.strokeStyle = '#291003'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(ANCHOR.x - 9, ANCHOR.y - 4); ctx.lineTo(pullX, pullY); ctx.lineTo(ANCHOR.x + 9, ANCHOR.y - 4); ctx.stroke();
        const vx0 = (ANCHOR.x - pullX) * 7.0, vy0 = (ANCHOR.y - pullY) * 7.0;
        for (let k = 1; k <= 14; k++) {
          const t = k * 0.06;
          const px = pullX + vx0 * t, py = pullY + vy0 * t + 0.5 * GRAV * t * t;
          if (py > GROUND_Y) break;
          ctx.fillStyle = `rgba(255,255,255,${0.85 - k * 0.05})`;
          ctx.beginPath(); ctx.arc(px, py, Math.max(1.8, 3.8 - k * 0.16), 0, Math.PI * 2); ctx.fill();
        }
        Draw.glossySphere(ctx, pullX, pullY, 10, '#fef08a', '#f97316', '#7c2d12', false);
      } else if (!ball && shotsLeft > 0) {
        Draw.glossySphere(ctx, ANCHOR.x, ANCHOR.y, 10, '#fef08a', '#f97316', '#7c2d12', false);
      }

      // Fortress Blocks with rich procedural textures
      blocks.forEach(b => {
        const dmg = b.hp < b.maxHp;
        if (b.type === 'ice') Draw.iceBlock(ctx, b.x, b.y, b.w, b.h);
        else if (b.type === 'stone') Draw.stoneBlock(ctx, b.x, b.y, b.w, b.h, dmg);
        else if (b.type === 'tnt') {
          const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y);
          g.addColorStop(0, '#dc2626'); g.addColorStop(0.5, '#ef4444'); g.addColorStop(1, '#991b1b');
          ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 4); ctx.fill();
          ctx.fillStyle = '#334155'; ctx.fillRect(b.x, b.y + 3, b.w, 3); ctx.fillRect(b.x, b.y + b.h - 6, b.w, 3);
          ctx.fillStyle = '#fef08a'; ctx.font = '900 8px system-ui'; ctx.textAlign = 'center';
          ctx.fillText('TNT', b.x + b.w / 2, b.y + b.h / 2 + 3);
        } else Draw.woodPlank(ctx, b.x, b.y, b.w, b.h, dmg);
      });

      // Expressive Guards wearing tiny steel helmets (look toward incoming ball!)
      guards.forEach(g => {
        if (!g.alive) return;
        const scared = ball && Phys.dist(ball.x, ball.y, g.x, g.y) < 110;
        Draw.glossySphere(ctx, g.x, g.y, g.r, '#4ade80', '#16a34a', '#064e3b', false);
        // Steel helmet dome
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath(); ctx.arc(g.x, g.y - 2, g.r + 1, Math.PI, 0); ctx.fill();
        ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.5; ctx.stroke();
        // Eyes tracking ball
        const lookX = ball ? Phys.clamp((ball.x - g.x) / 60, -1.5, 1.5) : 0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(g.x - 4, g.y + 1, scared ? 3.5 : 2.8, 0, Math.PI * 2); ctx.arc(g.x + 4, g.y + 1, scared ? 3.5 : 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(g.x - 4 + lookX, g.y + 1, 1.4, 0, Math.PI * 2); ctx.arc(g.x + 4 + lookX, g.y + 1, 1.4, 0, Math.PI * 2); ctx.fill();
        if (scared) {
          ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(g.x, g.y + 6, 2.5, 0, Math.PI * 2); ctx.fill();
        }
      });

      // Flaming Cannonball Trail & Sphere
      trail.forEach((pt, idx) => {
        const a = Math.max(0, pt.life / 0.45);
        ctx.fillStyle = idx % 2 === 0 ? `rgba(251, 146, 60, ${a * 0.6})` : `rgba(254, 240, 138, ${a * 0.5})`;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 8 * a, 0, Math.PI * 2); ctx.fill();
      });
      if (ball) {
        ctx.shadowColor = '#f97316'; ctx.shadowBlur = 14;
        Draw.glossySphere(ctx, ball.x, ball.y, ball.r, '#fef08a', '#f97316', '#7c2d12', false);
        ctx.shadowBlur = 0;
      }

      // Top HUD
      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'left';
      ctx.fillText(`القذائف: ${'🔥'.repeat(Math.max(0, shotsLeft))}`, 12, 24);
      ctx.textAlign = 'right';
      ctx.fillText(`الحراس: ${guards.filter(g => g.alive).length}`, W - 12, 24);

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
      if (e.target.closest('button') || !running || paused || ball || shotsLeft <= 0) return;
      const p = toC(e);
      if (Phys.dist(p.x, p.y, ANCHOR.x, ANCHOR.y) < 82) { dragging = true; pullX = p.x; pullY = p.y; }
    };
    const onM = e => {
      if (!dragging) return;
      const p = toC(e);
      const dx = p.x - ANCHOR.x, dy = p.y - ANCHOR.y, d = Math.hypot(dx, dy), maxP = 70;
      if (d > maxP) { pullX = ANCHOR.x + (dx / d) * maxP; pullY = ANCHOR.y + (dy / d) * maxP; }
      else { pullX = p.x; pullY = p.y; }
    };
    const onU = () => {
      if (!dragging) return; dragging = false;
      const dx = ANCHOR.x - pullX, dy = ANCHOR.y - pullY;
      if (Math.hypot(dx, dy) < 12) return;
      shotsLeft--;
      ball = { x: pullX, y: pullY, vx: dx * 7.0, vy: dy * 7.0, r: 10, life: 5.5 };
      trail = [];
      SFX.launch(); haptic(14);
    };

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
