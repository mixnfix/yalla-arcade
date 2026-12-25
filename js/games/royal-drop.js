/* =====================================================================
 * GAME 3: دمج الفواكه الملكي (Royal Drop) — 30 Levels · Shake/Swap Powers & Magic Star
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

  const WORLDS = [
    { name: 'المطبخ المشمس', bg: ['#362417', '#26180f', '#1a100a'], table: '#4a2c17' },
    { name: 'بستان الصيف',   bg: ['#123326', '#0c241b', '#071711'], table: '#2a4d38' },
    { name: 'قصر الحلوى',    bg: ['#381529', '#250e1c', '#160811'], table: '#4f1e3a' }
  ];

  registerGame('royal-drop', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 380, 0.58, 455);
    const fx = createFX();
    const world = WORLDS[Math.min(2, Math.floor((level - 1) / 10))];

    // Kid-friendly power buttons below jar: Shake Jar & Swap Fruit
    let shakesLeft = 2, swapsLeft = 3;
    const powerBar = document.createElement('div');
    powerBar.className = 'grid grid-cols-2 gap-2.5 w-full select-none';
    powerBar.style.maxWidth = W + 'px';
    wrap.appendChild(powerBar);

    const JAR = { x: 22, y: 74, w: W - 44, h: H - 90 };
    const DANGER_Y = JAR.y + 34;
    const GOAL_SCORE = 300 + level * 95;

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, bodies = [], dropX = W / 2, curTier = 0, nextTier = 1, curWild = false;
    let aiming = false, cooldown = 0, dangerTime = 0, comboCount = 0, comboWindow = 0, dropsCount = 0;

    function renderPowers() {
      powerBar.innerHTML = `
        <button type="button" data-pw="shake" ${shakesLeft <= 0 ? 'disabled' : ''} class="btn-tactile py-2.5 rounded-xl bg-[#141923] border border-white/10 text-xs font-extrabold text-amber-300 disabled:opacity-40">
          🌀 رجّة البرطمان (${shakesLeft})
        </button>
        <button type="button" data-pw="swap" ${swapsLeft <= 0 ? 'disabled' : ''} class="btn-tactile py-2.5 rounded-xl bg-[#141923] border border-white/10 text-xs font-extrabold text-sky-300 disabled:opacity-40">
          🔄 تبديل الفاكهة (${swapsLeft})
        </button>`;
      const sb = powerBar.querySelector('[data-pw="shake"]');
      const sw = powerBar.querySelector('[data-pw="swap"]');
      if (sb) sb.addEventListener('click', () => {
        if (shakesLeft <= 0 || !running || paused) return;
        shakesLeft--;
        SFX.launch(); haptic(18); fx.shake(10);
        bodies.forEach(b => { b.vy -= 180 + Math.random() * 110; b.vx += (Math.random() - 0.5) * 180; });
        fx.popup(W / 2, H / 2, 'رجّة سحرية! 🌀', '#fde047', 17);
        renderPowers();
      });
      if (sw) sw.addEventListener('click', () => {
        if (swapsLeft <= 0 || !running || paused || curWild) return;
        swapsLeft--;
        [curTier, nextTier] = [nextTier, curTier];
        SFX.tap(); haptic(8);
        renderPowers();
      });
    }

    function buildLevel() {
      fx.clear();
      score = 0; bodies = []; dropX = W / 2;
      curTier = 0; nextTier = 1; curWild = false; dropsCount = 0;
      shakesLeft = 2; swapsLeft = 3;
      aiming = false; cooldown = 0; dangerTime = 0; comboCount = 0; comboWindow = 0;
      renderPowers();
      api.onScore(0);
      api.onGoal(`${world.name} — اجمع ${GOAL_SCORE} نقطة (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function drawCuteFruit(x, y, r, tierIdx, rot = 0, squash = 1, isWild = false) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(2 - squash, squash);
      if (isWild) {
        Draw.ambientGlow(ctx, 0, 0, r * 1.9, '#fbbf24', 0.44);
        Draw.glossySphere(ctx, 0, 0, r, '#fef9c3', '#f59e0b', '#0ea5e9', false);
        ctx.fillStyle = '#ffffff'; ctx.font = '900 15px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('★', 0, 5.5);
        ctx.restore(); return;
      }

      const sp = TIERS[tierIdx];
      if (sp.gold) Draw.ambientGlow(ctx, 0, 0, r * 1.55, '#fbbf24', 0.36);
      Draw.glossySphere(ctx, 0, 0, r, sp.light, sp.mid, sp.dark, false);

      if (sp.gold) {
        ctx.strokeStyle = 'rgba(146, 64, 14, 0.35)'; ctx.lineWidth = 3;
        for (let o = -0.5; o <= 0.5; o += 0.5) { ctx.beginPath(); ctx.ellipse(0, 0, r * Math.abs(o) + 6, Math.max(1, r - 2), 0, 0, Math.PI * 2); ctx.stroke(); }
      }
      if (sp.seeds) {
        ctx.fillStyle = '#fef08a';
        for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.55, 1.4, 0, Math.PI * 2); ctx.fill(); }
      }
      if (sp.crown) {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath(); ctx.moveTo(-10, -r + 2); ctx.lineTo(-4, -r - 11); ctx.lineTo(0, -r - 4); ctx.lineTo(5, -r - 12); ctx.lineTo(10, -r + 2); ctx.closePath(); ctx.fill();
      } else if (sp.leaf) {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath(); ctx.ellipse(4, -r + 1, Math.max(4.5, r * 0.25), Math.max(2.6, r * 0.13), -0.45, 0, Math.PI * 2); ctx.fill();
      }

      const eyeGap = Math.max(4, r * 0.28), eyeR = Math.max(1.8, r * 0.105);
      const blinking = ((elapsed + tierIdx * 0.7) % 3.9) > 3.76;
      if (blinking) {
        ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = Math.max(1.3, r * 0.055); ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-eyeGap, eyeR * 0.15, eyeR * 0.9, Math.PI + 0.3, -0.3);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(eyeGap, eyeR * 0.15, eyeR * 0.9, Math.PI + 0.3, -0.3);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#1e1b4b';
        ctx.beginPath(); ctx.arc(-eyeGap, 0, eyeR, 0, Math.PI * 2); ctx.arc(eyeGap, 0, eyeR, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(-eyeGap - eyeR * 0.3, -eyeR * 0.35, eyeR * 0.42, 0, Math.PI * 2); ctx.arc(eyeGap - eyeR * 0.3, -eyeR * 0.35, eyeR * 0.42, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 140, 175, 0.45)';
      ctx.beginPath(); ctx.ellipse(-eyeGap * 1.45, eyeR * 1.3, eyeR * 1.15, eyeR * 0.65, 0, 0, Math.PI * 2); ctx.ellipse(eyeGap * 1.45, eyeR * 1.3, eyeR * 1.15, eyeR * 0.65, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1e1b4b'; ctx.lineWidth = Math.max(1.2, r * 0.055); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, eyeR * 0.7, eyeR * 1.1, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.restore();
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt; fx.update(dt);
      if (cooldown > 0) cooldown = Math.max(0, cooldown - dt);
      if (comboWindow > 0) { comboWindow -= dt; if (comboWindow <= 0) comboCount = 0; }

      const steps = 6, sdt = dt / steps;
      const leftWall = JAR.x + 6, rightWall = JAR.x + JAR.w - 6, floorY = JAR.y + JAR.h - 6;

      for (let s = 0; s < steps; s++) {
        for (const b of bodies) {
          b.vy += 760 * sdt; b.x += b.vx * sdt; b.y += b.vy * sdt;
          b.vx *= 0.996; b.rot += b.vx * sdt * 0.012;
          b.squash += (1 - b.squash) * Math.min(1, sdt * 16);
          if (b.x - b.r < leftWall) { b.x = leftWall + b.r; b.vx = Math.abs(b.vx) * 0.3; }
          if (b.x + b.r > rightWall) { b.x = rightWall - b.r; b.vx = -Math.abs(b.vx) * 0.3; }
          if (b.y + b.r > floorY) {
            if (b.vy > 140) b.squash = 0.86;
            b.y = floorY - b.r; b.vy *= -0.18; b.vx *= 0.90;
          }
        }

        const spawned = [];
        for (let i = 0; i < bodies.length; i++) {
          for (let j = i + 1; j < bodies.length; j++) {
            const a = bodies[i], b = bodies[j];
            if (a.dead || b.dead) continue;
            if (Phys.dist(a.x, a.y, b.x, b.y) < a.r + b.r) {
              const wildMerge = (a.wild && !b.wild && b.tier < TIERS.length - 1) || (b.wild && !a.wild && a.tier < TIERS.length - 1);
              if (wildMerge || (!a.wild && !b.wild && a.tier === b.tier && a.tier < TIERS.length - 1)) {
                const nt = wildMerge ? ((a.wild ? b.tier : a.tier) + 1) : (a.tier + 1);
                const nx = (a.x + b.x) / 2, ny = (a.y + b.y) / 2;
                a.dead = true; b.dead = true;
                spawned.push({ x: nx, y: ny, vx: (a.vx + b.vx) * 0.25, vy: -55, r: TIERS[nt].r, tier: nt, wild: false, mass: nt + 1.5, rot: 0, squash: 1.24, age: 0 });
                comboCount++; comboWindow = 0.9;
                const pts = Math.round(TIERS[nt].pts * Math.min(3, 1 + (comboCount - 1) * 0.5));
                score += pts; api.onScore(score);
                SFX.merge(nt); haptic(12);
                fx.burst(nx, ny, TIERS[nt].light, 16, 170, 220);
                fx.ring(nx, ny, TIERS[nt].mid, TIERS[nt].r * 2.1);
                if (nt >= 5 || wildMerge) { fx.freeze(0.035); fx.shake(5); }
                fx.popup(nx, ny - 12, wildMerge ? `دمج سحري! +${pts}` : (comboCount >= 2 ? `كومبو ×${comboCount}! +${pts}` : `+${pts}`), '#fde047', 15);
              } else {
                Phys.resolveCircleCircle(a, b, 0.2);
              }
            }
          }
        }
        if (spawned.length) bodies = bodies.filter(b => !b.dead).concat(spawned);
      }
      bodies.forEach(b => { b.age = (b.age || 0) + dt; });

      if (score >= GOAL_SCORE) {
        running = false;
        const stars = bodies.length <= 16 ? 3 : (bodies.length <= 22 ? 2 : 1);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `دمج ملكي! المستوى ${level}`,
          subtitle: `${world.name} · حققت الهدف بنجاح`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
        return;
      }

      if (bodies.some(b => b.age > 1.2 && (b.y - b.r) < DANGER_Y)) {
        dangerTime += dt;
        if (dangerTime >= 2.0) {
          running = false; SFX.gameover(); haptic(30); api.onGameOver(score);
          overlay.show({ title: 'امتلأ البرطمان!', subtitle: `وصلت إلى ${score} من ${GOAL_SCORE}`, scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
        }
      } else dangerTime = Math.max(0, dangerTime - dt * 2);
    }

    function draw() {
      fx.beginShake(ctx);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, world.bg[0]); bg.addColorStop(0.55, world.bg[1]); bg.addColorStop(1, world.bg[2]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(254,243,199,0.065)', 3);

      // Subtle background wall wainscot / shelf trim
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(0, JAR.y + 42, W, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, JAR.y + 48, W, 2);

      const beam = ctx.createRadialGradient(W * 0.2, 20, 10, W * 0.4, H * 0.4, W);
      beam.addColorStop(0, 'rgba(254, 243, 199, 0.16)'); beam.addColorStop(1, 'rgba(254, 243, 199, 0)');
      ctx.fillStyle = beam; ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = world.table; ctx.fillRect(0, JAR.y + JAR.h - 4, W, H - (JAR.y + JAR.h) + 4);
      ctx.fillStyle = 'rgba(255,215,170,0.22)'; ctx.fillRect(0, JAR.y + JAR.h - 4, W, 3);

      const jarG = ctx.createLinearGradient(JAR.x, 0, JAR.x + JAR.w, 0);
      jarG.addColorStop(0, 'rgba(255,255,255,0.12)'); jarG.addColorStop(0.15, 'rgba(255,255,255,0.03)');
      jarG.addColorStop(0.85, 'rgba(255,255,255,0.03)'); jarG.addColorStop(1, 'rgba(255,255,255,0.14)');
      ctx.fillStyle = jarG; ctx.beginPath(); ctx.roundRect(JAR.x, JAR.y, JAR.w, JAR.h, 22); ctx.fill();

      ctx.strokeStyle = dangerTime > 0 ? `rgba(239,68,68,${0.55 + Math.sin(elapsed * 16) * 0.35})` : 'rgba(255,255,255,0.18)';
      ctx.setLineDash([7, 6]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(JAR.x + 10, DANGER_Y); ctx.lineTo(JAR.x + JAR.w - 10, DANGER_Y); ctx.stroke();
      ctx.setLineDash([]);

      if (cooldown <= 0) {
        ctx.strokeStyle = 'rgba(254, 243, 199, 0.25)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 5]);
        ctx.beginPath(); ctx.moveTo(dropX, 44); ctx.lineTo(dropX, JAR.y + JAR.h - 8); ctx.stroke();
        ctx.setLineDash([]);
        drawCuteFruit(dropX, 42, curWild ? 18 : TIERS[curTier].r, curTier, 0, 1, curWild);
      }

      bodies.forEach(b => drawCuteFruit(b.x, b.y, b.r, b.tier, b.rot, b.squash, b.wild));

      // Crystal jar rim lip & dual glass specular streaks
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(JAR.x, JAR.y, JAR.w, JAR.h, 22); ctx.stroke();
      const lipG = ctx.createLinearGradient(0, JAR.y - 5, 0, JAR.y + 4);
      lipG.addColorStop(0, 'rgba(255,255,255,0.52)'); lipG.addColorStop(1, 'rgba(255,255,255,0.14)');
      ctx.fillStyle = lipG;
      ctx.beginPath(); ctx.roundRect(JAR.x - 5, JAR.y - 5, JAR.w + 10, 9, 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.beginPath(); ctx.roundRect(JAR.x + 8, JAR.y + 18, 8, JAR.h - 40, 4); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath(); ctx.roundRect(JAR.x + JAR.w - 14, JAR.y + 26, 5, JAR.h - 56, 3); ctx.fill();

      Draw.hudPill(ctx, W - 64, 10, 52, 40);
      ctx.fillStyle = '#fde68a'; ctx.font = '700 10px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.fillText('التالي', W - 38, 22);
      drawCuteFruit(W - 38, 36, Math.min(11, TIERS[nextTier].r * 0.62), nextTier, 0, 1, false);

      Draw.hudPill(ctx, 10, 8, 126, 18);
      ctx.fillStyle = '#fef3c7'; ctx.font = '800 12px Tajawal, system-ui'; ctx.textAlign = 'left';
      ctx.fillText(`الهدف: ${score}/${GOAL_SCORE}`, 16, 21);
      const prog = Math.min(1, score / GOAL_SCORE);
      Draw.hudBar(ctx, 14, 29, 118, 7, prog, '#f59e0b', '#fde047');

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
      const r = canvas.getBoundingClientRect(), rad = curWild ? 18 : TIERS[curTier].r;
      return Phys.clamp(((cx - r.left) / r.width) * W, JAR.x + rad + 10, JAR.x + JAR.w - rad - 10);
    }
    const onD = e => { if (e.target.closest('button') || !running || paused) return; aiming = true; dropX = mapX(e.clientX); };
    const onM = e => { if (!aiming) return; dropX = mapX(e.clientX); };
    const onU = () => {
      if (!aiming) return; aiming = false;
      if (!running || paused || cooldown > 0) return;
      const sp = TIERS[curTier];
      bodies.push({ x: dropX, y: 46, vx: (Math.random() - 0.5) * 10, vy: 30, r: curWild ? 18 : sp.r, tier: curTier, wild: curWild, mass: curWild ? 2.2 : curTier + 1.5, rot: 0, squash: 1, age: 0 });
      dropsCount++;
      curWild = (dropsCount % 9 === 0); // Every 9th drop is a Magic Wild Star!
      curTier = nextTier;
      nextTier = Math.floor(Math.random() * Math.min(4, 3 + Math.floor(level / 10)));
      cooldown = 0.34;
      SFX.tap(); haptic(7);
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
