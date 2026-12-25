/* =====================================================================
 * GAME 3: دمج الفواكه الملكي (Royal Drop / Suika) — Studio Physics Merge
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const TIERS = [
    { name: 'كرز',        r: 13, light: '#fda4af', mid: '#e11d48', dark: '#881337', pts: 10,  leaf: true },
    { name: 'فراولة',     r: 17, light: '#fca5a5', mid: '#ef4444', dark: '#991b1b', pts: 25,  seeds: true, leaf: true },
    { name: 'ليمون أخضر', r: 21, light: '#d9f99d', mid: '#84cc16', dark: '#3f6212', pts: 45,  leaf: true },
    { name: 'يوسفي',      r: 25, light: '#fed7aa', mid: '#f97316', dark: '#9a3412', pts: 80,  leaf: true },
    { name: 'برتقال',     r: 30, light: '#fde68a', mid: '#f59e0b', dark: '#92400e', pts: 130, leaf: true },
    { name: 'تفاح',       r: 35, light: '#86efac', mid: '#22c55e', dark: '#14532d', pts: 210, leaf: true },
    { name: 'خوخ',        r: 41, light: '#fbcfe8', mid: '#f472b6', dark: '#9d174d', pts: 320, leaf: true },
    { name: 'أناناس',     r: 47, light: '#fef08a', mid: '#eab308', dark: '#854d0e', pts: 480, crown: true },
    { name: 'بطيخة ذهبية',r: 54, light: '#fef9c3', mid: '#fbbf24', dark: '#92400e', pts: 750, gold: true }
  ];

  registerGame('royal-drop', function (container, api, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 380, 0.65, 520);
    const fx = createFX();

    const JAR = { x: 22, y: 78, w: W - 44, h: H - 96 };
    const DANGER_Y = JAR.y + 34;
    const GOAL_SCORE = 320 + level * 220;

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, bodies = [], dropX = W / 2, curTier = 0, nextTier = 1;
    let aiming = false, cooldown = 0, dangerTime = 0, comboCount = 0, comboWindow = 0;

    function buildLevel() {
      fx.clear();
      score = 0; bodies = []; dropX = W / 2;
      curTier = 0; nextTier = 1; aiming = false; cooldown = 0; dangerTime = 0;
      comboCount = 0; comboWindow = 0;
      api.onScore(0);
      api.onGoal(`ادمج الفواكه واجمع ${GOAL_SCORE} نقطة — المستوى ${level}/10`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function drawCuteFruit(x, y, r, tierIdx, rot = 0, squash = 1, alpha = 1) {
      const sp = TIERS[tierIdx];
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(2 - squash, squash);

      if (sp.gold) {
        ctx.shadowColor = '#fbbf24';
        ctx.shadowBlur = 14;
      }
      Draw.glossySphere(ctx, 0, 0, r, sp.light, sp.mid, sp.dark, false);
      ctx.shadowBlur = 0;

      // Golden watermelon stripes
      if (sp.gold) {
        ctx.strokeStyle = 'rgba(146, 64, 14, 0.35)'; ctx.lineWidth = 3;
        for (let o = -0.5; o <= 0.5; o += 0.5) {
          ctx.beginPath(); ctx.ellipse(0, 0, r * Math.abs(o) + 6, r - 2, 0, 0, Math.PI * 2); ctx.stroke();
        }
      }
      // Strawberry seeds
      if (sp.seeds) {
        ctx.fillStyle = '#fef08a';
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.55, 1.4, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Leaf / Crown on top
      if (sp.crown) {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath(); ctx.moveTo(-10, -r + 2); ctx.lineTo(-4, -r - 11); ctx.lineTo(0, -r - 4); ctx.lineTo(5, -r - 12); ctx.lineTo(10, -r + 2); ctx.closePath(); ctx.fill();
      } else if (sp.leaf) {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath(); ctx.ellipse(4, -r + 1, Math.max(4.5, r * 0.25), Math.max(2.6, r * 0.13), -0.45, 0, Math.PI * 2); ctx.fill();
      }

      // Adorable Kawaii Eyes & Rosy Cheeks
      const eyeGap = Math.max(4, r * 0.28);
      const eyeR = Math.max(1.8, r * 0.105);
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.arc(-eyeGap, 0, eyeR, 0, Math.PI * 2);
      ctx.arc(eyeGap, 0, eyeR, 0, Math.PI * 2);
      ctx.fill();
      // Eye sparkle
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-eyeGap - eyeR * 0.3, -eyeR * 0.35, eyeR * 0.42, 0, Math.PI * 2);
      ctx.arc(eyeGap - eyeR * 0.3, -eyeR * 0.35, eyeR * 0.42, 0, Math.PI * 2);
      ctx.fill();
      // Rosy cheeks
      ctx.fillStyle = 'rgba(255, 140, 175, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-eyeGap * 1.45, eyeR * 1.3, eyeR * 1.15, eyeR * 0.65, 0, 0, Math.PI * 2);
      ctx.ellipse(eyeGap * 1.45, eyeR * 1.3, eyeR * 1.15, eyeR * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cute smile
      ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = Math.max(1.2, r * 0.055); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, eyeR * 0.7, eyeR * 1.1, 0.2, Math.PI - 0.2); ctx.stroke();

      ctx.restore();
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);
      if (cooldown > 0) cooldown = Math.max(0, cooldown - dt);
      if (comboWindow > 0) {
        comboWindow -= dt;
        if (comboWindow <= 0) comboCount = 0;
      }

      const steps = 6, sdt = dt / steps;
      const leftWall = JAR.x + 6, rightWall = JAR.x + JAR.w - 6, floorY = JAR.y + JAR.h - 6;

      for (let s = 0; s < steps; s++) {
        for (const b of bodies) {
          b.vy += 760 * sdt;
          b.x += b.vx * sdt; b.y += b.vy * sdt;
          b.vx *= 0.996;
          b.rot += b.vx * sdt * 0.012;
          b.squash += (1 - b.squash) * Math.min(1, sdt * 16);

          if (b.x - b.r < leftWall) { b.x = leftWall + b.r; b.vx = Math.abs(b.vx) * 0.3; }
          if (b.x + b.r > rightWall) { b.x = rightWall - b.r; b.vx = -Math.abs(b.vx) * 0.3; }
          if (b.y + b.r > floorY) {
            if (b.vy > 140) b.squash = 0.86;
            b.y = floorY - b.r;
            b.vy *= -0.18; b.vx *= 0.90;
          }
        }

        // Pairwise circle-circle + merge
        const spawned = [];
        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            const a = bodies[i], b = bodies[j];
            if (a.dead || b.dead) continue;
            const d = Phys.dist(a.x, a.y, b.x, b.y);
            if (d < a.r + b.r) {
              if (a.tier === b.tier && a.tier < TIERS.length - 1) {
                const nt = a.tier + 1;
                const nx = (a.x + b.x) / 2, ny = (a.y + b.y) / 2;
                a.dead = true; b.dead = true;
                spawned.push({ x: nx, y: ny, vx: (a.vx + b.vx) * 0.25, vy: -55, r: TIERS[nt].r, tier: nt, mass: nt + 1.5, rot: 0, squash: 1.24, age: 0 });
                comboCount++; comboWindow = 0.9;
                const mult = Math.min(3, 1 + (comboCount - 1) * 0.5);
                const pts = Math.round(TIERS[nt].pts * mult);
                score += pts; api.onScore(score);
                SFX.merge(nt); haptic(12);
                fx.burst(nx, ny, TIERS[nt].light, 16, 170, 220);
                fx.ring(nx, ny, TIERS[nt].mid, TIERS[nt].r * 2.1);
                if (nt >= 5) { fx.freeze(0.035); fx.shake(5); }
                fx.popup(nx, ny - 12, comboCount >= 2 ? `كومبو ×${comboCount}! +${pts}` : `+${pts}`, '#fde047', comboCount >= 2 ? 16 : 14);
              } else {
                Phys.resolveCircleCircle(a, b, 0.2);
              }
            }
          }
        }
        if (spawned.length) {
          bodies = bodies.filter(b => !b.dead).concat(spawned);
        }
      }
      bodies.forEach(b => { b.age = (b.age || 0) + dt; });

      if (score >= GOAL_SCORE) {
        running = false;
        const stars = bodies.length <= 16 ? 3 : (bodies.length <= 22 ? 2 : 1);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `دمج ملكي! المستوى ${level}`,
          subtitle: `وصلت لهدف المستوى بنجاح`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 10 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
        return;
      }

      const overflowing = bodies.some(b => b.age > 1.2 && (b.y - b.r) < DANGER_Y);
      if (overflowing) {
        dangerTime += dt;
        if (dangerTime >= 2.0) {
          running = false; SFX.gameover(); haptic(30); api.onGameOver(score);
          overlay.show({ title: 'امتلأ البرطمان!', subtitle: `وصلت إلى ${score} من ${GOAL_SCORE}`, scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
        }
      } else {
        dangerTime = Math.max(0, dangerTime - dt * 2);
      }
    }

    function draw() {
      fx.beginShake(ctx);
      // Warm sunlit kitchen background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#362417');
      bg.addColorStop(0.55, '#26180f');
      bg.addColorStop(1, '#1a100a');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Soft warm sunbeam diagonal
      const beam = ctx.createRadialGradient(W * 0.2, 20, 10, W * 0.4, H * 0.4, W);
      beam.addColorStop(0, 'rgba(254, 243, 199, 0.16)');
      beam.addColorStop(1, 'rgba(254, 243, 199, 0)');
      ctx.fillStyle = beam; ctx.fillRect(0, 0, W, H);

      // Wooden tabletop beneath jar
      ctx.fillStyle = '#4a2c17';
      ctx.fillRect(0, JAR.y + JAR.h - 4, W, H - (JAR.y + JAR.h) + 4);
      ctx.fillStyle = 'rgba(255,215,170,0.16)';
      ctx.fillRect(0, JAR.y + JAR.h - 4, W, 3);

      // Frosted Crystal Glass Jar body
      const jarG = ctx.createLinearGradient(JAR.x, 0, JAR.x + JAR.w, 0);
      jarG.addColorStop(0, 'rgba(255,255,255,0.12)');
      jarG.addColorStop(0.15, 'rgba(255,255,255,0.03)');
      jarG.addColorStop(0.85, 'rgba(255,255,255,0.03)');
      jarG.addColorStop(1, 'rgba(255,255,255,0.14)');
      ctx.fillStyle = jarG;
      ctx.beginPath(); ctx.roundRect(JAR.x, JAR.y, JAR.w, JAR.h, 22); ctx.fill();

      // Danger line (pulses red if fruit nears top)
      ctx.strokeStyle = dangerTime > 0 ? `rgba(239,68,68,${0.55 + Math.sin(elapsed * 16) * 0.35})` : 'rgba(255,255,255,0.18)';
      ctx.setLineDash([7, 6]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(JAR.x + 10, DANGER_Y); ctx.lineTo(JAR.x + JAR.w - 10, DANGER_Y); ctx.stroke();
      ctx.setLineDash([]);

      // Aim drop guide line & preview fruit
      if (cooldown <= 0) {
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.25)';
        ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.moveTo(dropX, 46); ctx.lineTo(dropX, JAR.y + JAR.h - 8); ctx.stroke();
        ctx.setLineDash([]);
        drawCuteFruit(dropX, 44, TIERS[curTier].r, curTier, 0, 1, 0.96);
      }

      // Physics fruits inside jar
      bodies.forEach(b => drawCuteFruit(b.x, b.y, b.r, b.tier, b.rot, b.squash, 1));

      // Glass Jar rim & specular shine overlays
      ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(JAR.x, JAR.y, JAR.w, JAR.h, 22); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath(); ctx.roundRect(JAR.x + 8, JAR.y + 18, 8, JAR.h - 40, 4); ctx.fill();

      // Next fruit preview pill (top-right) & Goal progress (top-left)
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.roundRect(W - 64, 10, 52, 40, 12); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.font = '700 10px Tajawal, system-ui'; ctx.textAlign = 'center';
      ctx.fillText('التالي', W - 38, 22);
      drawCuteFruit(W - 38, 36, Math.min(11, TIERS[nextTier].r * 0.62), nextTier, 0, 1, 1);

      ctx.fillStyle = '#fef3c7'; ctx.font = '800 12px Tajawal, system-ui'; ctx.textAlign = 'left';
      ctx.fillText(`الهدف: ${score}/${GOAL_SCORE}`, 14, 24);
      const prog = Math.min(1, score / GOAL_SCORE);
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.beginPath(); ctx.roundRect(14, 30, 118, 6, 3); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.roundRect(14, 30, 118 * prog, 6, 3); ctx.fill();

      fx.draw(ctx, W, H);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function mapX(cx) {
      const r = canvas.getBoundingClientRect();
      const rad = TIERS[curTier].r;
      return Phys.clamp(((cx - r.left) / r.width) * W, JAR.x + rad + 10, JAR.x + JAR.w - rad - 10);
    }
    const onD = e => { if (e.target.closest('button') || !running || paused) return; aiming = true; dropX = mapX(e.clientX); };
    const onM = e => { if (!aiming) return; dropX = mapX(e.clientX); };
    const onU = () => {
      if (!aiming) return; aiming = false;
      if (!running || paused || cooldown > 0) return;
      const sp = TIERS[curTier];
      bodies.push({ x: dropX, y: 48, vx: (Math.random() - 0.5) * 10, vy: 30, r: sp.r, tier: curTier, mass: curTier + 1.5, rot: 0, squash: 1, age: 0 });
      curTier = nextTier;
      nextTier = Math.floor(Math.random() * Math.min(4, 3 + Math.floor(level / 4)));
      cooldown = 0.36;
      SFX.tap(); haptic(7);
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
