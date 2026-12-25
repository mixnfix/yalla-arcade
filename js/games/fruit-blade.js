/* =====================================================================
 * GAME 1: سيف الفواكه (Fruit Blade) — 30 Levels · 3 Dojo Worlds · Freeze & Mega Boss
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const FRUIT_TYPES = [
    { name: 'watermelon', r: 28, rind: '#15803d', stripe: '#052e16', inner: '#f43f5e', core: '#fda4af', juice: '#f43f5e', seeds: true, pts: 20 },
    { name: 'orange',     r: 23, rind: '#ea580c', stripe: '#f97316', inner: '#fb923c', core: '#fed7aa', juice: '#fb923c', segments: true, pts: 15 },
    { name: 'kiwi',       r: 21, rind: '#785028', stripe: '#5c3b1c', inner: '#84cc16', core: '#ecfccb', juice: '#84cc16', kiwi: true, pts: 18 },
    { name: 'apple',      r: 22, rind: '#16a34a', stripe: '#4ade80', inner: '#fef9c3', core: '#fde047', juice: '#4ade80', leaf: true, pts: 15 },
    { name: 'dragon',     r: 24, rind: '#db2777', stripe: '#f472b6', inner: '#fdf2f8', core: '#fbcfe8', juice: '#ec4899', seeds: true, pts: 22 }
  ];

  const WORLDS = [
    { name: 'الدوجو الذهبي', bg: ['#3a2214', '#2d190e', '#1c0f08'], spot: 'rgba(251, 191, 36, 0.20)', petal: 'rgba(251, 182, 206, 0.28)' },
    { name: 'دوجو الغروب',   bg: ['#431a21', '#2c1118', '#17090d'], spot: 'rgba(249, 115, 22, 0.22)', petal: 'rgba(254, 215, 170, 0.30)' },
    { name: 'دوجو القمر',    bg: ['#0f1c2e', '#0a1423', '#050a14'], spot: 'rgba(56, 189, 248, 0.22)', petal: 'rgba(186, 230, 253, 0.30)' }
  ];

  registerGame('fruit-blade', function (container, api, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 400, 0.64, 510);
    const fx = createFX();

    const world = WORLDS[Math.min(2, Math.floor((level - 1) / 10))];
    const isBossLevel = level % 5 === 0;
    const GOAL_FRUITS = 10 + Math.floor(level * 1.8);
    const BOMB_CHANCE = Math.min(0.25, 0.06 + level * 0.0065);

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, slicedCount = 0, lives = 3, freezeTimer = 0, bossSpawned = false;
    let fruits = [], halves = [], stains = [], blade = [];
    let petals = Array.from({ length: 14 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: -10 - Math.random() * 14, vy: 14 + Math.random() * 18,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 2, s: 4 + Math.random() * 4
    }));
    let waveTimer = 0.5, slicing = false, lastPtr = null;
    let swipeCombo = 0, swipeComboTimer = 0, comboCenter = { x: W / 2, y: H / 2 };

    function launchWave() {
      // Spawn Mega Boss Watermelon halfway through boss levels
      if (isBossLevel && !bossSpawned && slicedCount >= Math.floor(GOAL_FRUITS * 0.5)) {
        bossSpawned = true;
        fruits.push({
          x: W / 2, y: H + 42, vx: (Math.random() - 0.5) * 45, vy: -510,
          rot: 0, vr: 1.5, r: 44, isBoss: true, bossHp: 4, hitCd: 0,
          spec: FRUIT_TYPES[0], sliced: false
        });
        SFX.launch();
        fx.popup(W / 2, H * 0.35, 'بطيخة الميجا! قطّعها 4 مرات!', '#fde047', 16);
        return;
      }

      const maxBatch = Math.min(5, 2 + Math.floor(level / 8));
      const count = 1 + Math.floor(Math.random() * maxBatch);
      for (let i = 0; i < count; i++) {
        const isBomb = Math.random() < BOMB_CHANCE && slicedCount > 1;
        const isFreeze = !isBomb && Math.random() < 0.08;
        const isGolden = !isBomb && !isFreeze && Math.random() < 0.09;
        const spec = FRUIT_TYPES[Math.floor(Math.random() * FRUIT_TYPES.length)];
        const startX = 46 + Math.random() * (W - 92);
        const dirToCenter = (W / 2 - startX) * (0.35 + Math.random() * 0.48);
        fruits.push({
          x: startX, y: H + 32 + i * 24,
          vx: dirToCenter + (Math.random() - 0.5) * 60,
          vy: -(485 + Math.random() * 105 + Math.min(60, level * 2)),
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 4.5,
          r: isBomb ? 21 : (isGolden || isFreeze ? 24 : spec.r),
          isBomb, isGolden, isFreeze, isBoss: false, spec, sliced: false
        });
      }
      SFX.swoosh();
    }

    function buildLevel() {
      fx.clear();
      score = 0; slicedCount = 0; lives = 3; elapsed = 0; freezeTimer = 0; bossSpawned = false;
      fruits = []; halves = []; stains = []; blade = [];
      waveTimer = 0.45; slicing = false; lastPtr = null; swipeCombo = 0;
      api.onScore(0);
      api.onGoal(`${world.name} — قطّع ${GOAL_FRUITS} فاكهة (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function drawWoodDojo() {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, world.bg[0]); g.addColorStop(0.5, world.bg[1]); g.addColorStop(1, world.bg[2]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      const plankH = 54;
      for (let y = 0; y < H; y += plankH) {
        const even = Math.floor(y / plankH) % 2 === 0;
        ctx.fillStyle = even ? 'rgba(255,200,150,0.035)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, y, W, plankH - 2);
        ctx.strokeStyle = even ? 'rgba(255,220,175,0.06)' : 'rgba(255,200,150,0.035)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y + plankH * 0.32); ctx.lineTo(W, y + plankH * 0.32);
        ctx.moveTo(0, y + plankH * 0.68); ctx.lineTo(W, y + plankH * 0.68);
        ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fillRect(0, y + plankH - 2, W, 2);
      }

      const spot = ctx.createRadialGradient(W * 0.5, -20, 20, W * 0.5, H * 0.34, W * 0.9);
      spot.addColorStop(0, world.spot);
      spot.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
      ctx.fillStyle = spot; ctx.fillRect(0, 0, W, H);

      Draw.godRays(ctx, W, H, elapsed, world.spot, 3);
      Draw.ambientGlow(ctx, 28, 18, 65, '#fbbf24', 0.18);
      Draw.ambientGlow(ctx, W - 28, 18, 65, '#fbbf24', 0.18);

      petals.forEach(p => {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = world.petal;
        ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.arc(-p.s * 0.25, -p.s * 0.1, Math.max(0.7, p.s * 0.22), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });

      // Frost vignette when Freeze slow-mo is active
      if (freezeTimer > 0) {
        const fg = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, W * 0.72);
        fg.addColorStop(0, 'rgba(125,211,252,0)');
        fg.addColorStop(1, `rgba(56,189,248,${Math.min(0.32, freezeTimer * 0.14)})`);
        ctx.fillStyle = fg; ctx.fillRect(0, 0, W, H);
      }
    }

    function drawFruitSprite(f, halfSide = 0) {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);

      if (f.isBomb) {
        Draw.ambientGlow(ctx, 14, -f.r - 6, 18, '#f97316', 0.55);
        Draw.glossySphere(ctx, 0, 0, f.r, '#64748b', '#1e293b', '#020617', false);
        ctx.strokeStyle = 'rgba(226,232,240,0.28)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(0, 0, Math.max(1, f.r - 2.5), -2.4, -0.5); ctx.stroke();
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(5, 5); ctx.moveTo(5, -5); ctx.lineTo(-5, 5); ctx.stroke();
        ctx.strokeStyle = '#d97706'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, -f.r); ctx.quadraticCurveTo(8, -f.r - 11, 14, -f.r - 6); ctx.stroke();
        const sp = 3.5 + Math.sin(elapsed * 40) * 2;
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(14, -f.r - 6, Math.max(1, sp + 2), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(14, -f.r - 6, Math.max(0.8, sp), 0, Math.PI * 2); ctx.fill();
        ctx.restore(); return;
      }

      if (halfSide !== 0) {
        ctx.beginPath();
        if (halfSide < 0) ctx.rect(-f.r - 4, -f.r - 4, (f.r + 4) * 2, f.r + 4);
        else ctx.rect(-f.r - 4, 0, (f.r + 4) * 2, f.r + 4);
        ctx.clip();
      }

      const sp = f.spec;
      if (f.isFreeze) {
        Draw.ambientGlow(ctx, 0, 0, f.r * 1.9, '#38bdf8', 0.42);
        Draw.glossySphere(ctx, 0, 0, f.r, '#e0f2fe', '#38bdf8', '#0369a1', false);
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('❄', 0, 6);
      } else if (f.isGolden) {
        Draw.ambientGlow(ctx, 0, 0, f.r * 1.9, '#fbbf24', 0.44);
        Draw.glossySphere(ctx, 0, 0, f.r, '#fef9c3', '#f59e0b', '#92400e', false);
      } else if (halfSide === 0) {
        if (f.isBoss) Draw.ambientGlow(ctx, 0, 0, f.r * 1.65, '#4ade80', 0.4);
        Draw.glossySphere(ctx, 0, 0, f.r, sp.stripe, sp.rind, '#052e16', false);
        if (sp.name === 'watermelon') {
          ctx.strokeStyle = 'rgba(5,46,22,0.55)'; ctx.lineWidth = f.isBoss ? 5 : 3.5;
          for (let a = -0.6; a <= 0.6; a += 0.4) {
            ctx.beginPath(); ctx.ellipse(0, 0, f.r * Math.abs(a) + 4, Math.max(1, f.r - 1), 0, 0, Math.PI * 2); ctx.stroke();
          }
        }
        if (f.isBoss) {
          ctx.fillStyle = '#fef08a'; ctx.font = '900 16px Cairo, system-ui'; ctx.textAlign = 'center';
          ctx.fillText(`×${f.bossHp}`, 0, 6);
        } else if (sp.leaf || sp.name === 'orange') {
          ctx.fillStyle = '#22c55e';
          ctx.beginPath(); ctx.ellipse(5, -f.r + 1, 8, 4, -0.4, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        ctx.fillStyle = sp.rind; ctx.beginPath(); ctx.arc(0, 0, f.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fefce8'; ctx.beginPath(); ctx.arc(0, 0, f.r * 0.88, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = sp.inner; ctx.beginPath(); ctx.arc(0, 0, f.r * 0.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = sp.core; ctx.beginPath(); ctx.arc(0, 0, f.r * 0.34, 0, Math.PI * 2); ctx.fill();
        if (sp.seeds || sp.kiwi) {
          ctx.fillStyle = '#1c1917';
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            ctx.beginPath(); ctx.ellipse(Math.cos(a) * f.r * 0.52, Math.sin(a) * f.r * 0.52, 2.2, 1.3, a, 0, Math.PI * 2); ctx.fill();
          }
        } else if (sp.segments) {
          ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6;
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * Math.PI * 2;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * f.r * 0.78, Math.sin(a) * f.r * 0.78); ctx.stroke();
          }
        }
        // Juicy specular highlight arc on cut cross-section
        ctx.strokeStyle = 'rgba(255,255,255,0.48)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, 0, f.r * 0.68, -2.5, -1.2); ctx.stroke();
      }
      ctx.restore();
    }

    function sliceSegment(x1, y1, x2, y2) {
      const cutAngle = Math.atan2(y2 - y1, x2 - x1);
      for (let i = fruits.length - 1; i >= 0; i--) {
        const f = fruits[i];
        if (f.sliced) continue;
        if (Phys.segIntersectsCircle(x1, y1, x2, y2, f.x, f.y, f.r + 8)) {
          if (f.isBoss) {
            if (f.hitCd > 0) continue;
            f.bossHp--; f.hitCd = 0.14;
            f.vy = Math.min(f.vy, -190);
            SFX.slice(); haptic(14);
            fx.burst(f.x, f.y, '#f43f5e', 16, 210);
            fx.shake(6);
            if (f.bossHp > 0) {
              score += 35; api.onScore(score);
              fx.popup(f.x, f.y - 20, `ضربة! باقي ${f.bossHp}`, '#fde047', 15);
              continue;
            }
            // Boss defeated!
            score += 150; slicedCount += 2;
            fx.freeze(0.05); fx.flash(0.3); fx.ring(f.x, f.y, '#fbbf24', 95);
            fx.popup(f.x, f.y - 20, 'ميجا بونص! +150', '#fde047', 19);
            SFX.combo(5);
          }

          f.sliced = true;
          if (f.isBomb) {
            lives--;
            SFX.explode(); haptic(40); fx.shake(14); fx.flash(0.45); fx.freeze(0.06);
            fx.burst(f.x, f.y, '#f97316', 26, 260); fx.ring(f.x, f.y, '#ef4444', 90);
            fx.popup(f.x, f.y, 'قنبلة! -1 ♥', '#fb7185', 18);
            fruits.splice(i, 1);
            if (lives <= 0) {
              running = false; SFX.gameover(); api.onGameOver(score);
              overlay.show({ title: 'انفجرت القنبلة!', subtitle: `قطّعت ${slicedCount} من ${GOAL_FRUITS}`, scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
              return;
            }
            continue;
          }

          const jCol = f.isFreeze ? '#38bdf8' : (f.isGolden ? '#fbbf24' : f.spec.juice);
          if (f.isFreeze) {
            freezeTimer = 4.2;
            SFX.glass();
            fx.popup(f.x, f.y - 18, 'تجميد الوقت! ❄', '#7dd3fc', 17);
          }

          stains.push({
            x: f.x, y: f.y, r: f.r * (1.2 + Math.random() * 0.45), color: jCol, life: 4.2, maxLife: 4.2,
            blobs: Array.from({ length: 6 }, () => ({ a: Math.random() * 6.28, d: f.r * (0.7 + Math.random() * 0.9), r: 4 + Math.random() * 7 }))
          });

          const perp = cutAngle + Math.PI / 2;
          [-1, 1].forEach(side => {
            halves.push({
              x: f.x + Math.cos(perp) * side * 6, y: f.y + Math.sin(perp) * side * 6,
              vx: f.vx + Math.cos(perp) * side * 85, vy: f.vy - 40,
              rot: cutAngle, vr: side * (4 + Math.random() * 3),
              r: f.r, spec: f.spec, isGolden: f.isGolden, isFreeze: f.isFreeze, halfSide: side
            });
          });

          if (!f.isBoss) {
            const pts = f.isGolden ? 80 : (f.isFreeze ? 40 : f.spec.pts);
            score += pts; slicedCount++;
            swipeCombo++; swipeComboTimer = 0.22; comboCenter = { x: f.x, y: f.y };
            SFX.slice(); haptic(9);
            if (!f.isFreeze) fx.popup(f.x, f.y - 10, f.isGolden ? 'ذهبية! +80' : `+${pts}`, f.isGolden ? '#fde047' : '#ffffff', f.isGolden ? 17 : 14);
          }
          fx.burst(f.x, f.y, jCol, 16, 200, 340);
          fx.ring(f.x, f.y, jCol, f.r * 1.9);
          fruits.splice(i, 1);
          api.onScore(score);

          if (slicedCount >= GOAL_FRUITS) {
            running = false;
            const stars = lives >= 3 ? 3 : (lives === 2 ? 2 : 1);
            score += lives * 60; api.onScore(score);
            SFX.win(); api.onLevelComplete(level, score, stars);
            overlay.show({
              title: `سيف أسطوري! المستوى ${level}`,
              subtitle: `${world.name} · أتممت التحدي بـ ${lives} أرواح`,
              scoreText: `النقاط: ${score}`,
              stars,
              buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
              onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
              secondaryText: 'إعادة',
              onSecondary: buildLevel
            });
            return;
          }
        }
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      const timeScale = freezeTimer > 0 ? 0.52 : 1.0;
      const simDt = dt * timeScale;
      if (freezeTimer > 0) freezeTimer = Math.max(0, freezeTimer - dt);
      elapsed += simDt;
      fx.update(dt);

      petals.forEach(p => {
        p.x += p.vx * simDt; p.y += p.vy * simDt; p.rot += p.vr * simDt;
        if (p.y > H + 10) { p.y = -10; p.x = Math.random() * W; }
        if (p.x < -10) p.x = W + 10;
      });

      if (swipeComboTimer > 0) {
        swipeComboTimer -= dt;
        if (swipeComboTimer <= 0) {
          if (swipeCombo >= 3) {
            const bonus = swipeCombo * 25;
            score += bonus; api.onScore(score);
            SFX.combo(swipeCombo); haptic(18);
            fx.freeze(0.04); fx.ring(comboCenter.x, comboCenter.y, '#fbbf24', 85);
            fx.popup(comboCenter.x, comboCenter.y - 26, `كومبو ×${swipeCombo}! +${bonus}`, '#fde047', 19);
          }
          swipeCombo = 0;
        }
      }

      waveTimer -= simDt;
      if (waveTimer <= 0) {
        launchWave();
        waveTimer = Math.max(0.8, 1.7 - level * 0.028);
      }

      for (let i = fruits.length - 1; i >= 0; i--) {
        const f = fruits[i];
        if (f.hitCd > 0) f.hitCd -= dt;
        f.vy += (f.isBoss ? 360 : 500) * simDt;
        f.x += f.vx * simDt; f.y += f.vy * simDt; f.rot += f.vr * simDt;
        if (f.y > H + 70 && f.vy > 0) {
          if (!f.isBomb && !f.isGolden && !f.isFreeze && !f.isBoss) {
            lives--;
            SFX.hit(); fx.shake(6);
            fx.popup(Phys.clamp(f.x, 40, W - 40), H - 24, 'فاتت! -1 ♥', '#fb7185', 14);
            if (lives <= 0) {
              running = false; SFX.gameover(); api.onGameOver(score);
              overlay.show({ title: 'انتهت المحاولات!', subtitle: `قطّعت ${slicedCount} من ${GOAL_FRUITS}`, scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
              return;
            }
          }
          fruits.splice(i, 1);
        }
      }

      for (let i = halves.length - 1; i >= 0; i--) {
        const h = halves[i];
        h.vy += 640 * simDt; h.x += h.vx * simDt; h.y += h.vy * simDt; h.rot += h.vr * simDt;
        if (h.y > H + 60) halves.splice(i, 1);
      }
      stains.forEach(s => { s.life -= dt; }); stains = stains.filter(s => s.life > 0);
      blade.forEach(b => { b.life -= dt; }); blade = blade.filter(b => b.life > 0);
    }

    function draw() {
      fx.beginShake(ctx);
      drawWoodDojo();
      stains.forEach(s => {
        ctx.save(); ctx.globalAlpha = Math.min(0.42, (s.life / s.maxLife) * 0.45); ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.55, 0, Math.PI * 2); ctx.fill();
        s.blobs.forEach(b => { ctx.beginPath(); ctx.arc(s.x + Math.cos(b.a) * b.d, s.y + Math.sin(b.a) * b.d, b.r, 0, Math.PI * 2); ctx.fill(); });
        ctx.restore();
      });
      halves.forEach(h => drawFruitSprite(h, h.halfSide));
      fruits.forEach(f => drawFruitSprite(f, 0));

      if (blade.length > 1) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 1; i < blade.length; i++) {
          const p0 = blade[i - 1], p1 = blade[i], frac = i / blade.length;
          ctx.strokeStyle = freezeTimer > 0 ? `rgba(186,230,253,${frac * 0.85})` : `rgba(125,211,252,${frac * 0.78})`;
          ctx.lineWidth = frac * 13; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,255,${frac})`; ctx.lineWidth = frac * 4.5;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
        const tip = blade[blade.length - 1];
        Draw.ambientGlow(ctx, tip.x, tip.y, 18, freezeTimer > 0 ? '#bae6fd' : '#38bdf8', 0.65);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(tip.x, tip.y - 9); ctx.lineTo(tip.x + 2, tip.y - 2); ctx.lineTo(tip.x + 9, tip.y);
        ctx.lineTo(tip.x + 2, tip.y + 2); ctx.lineTo(tip.x, tip.y + 9); ctx.lineTo(tip.x - 2, tip.y + 2);
        ctx.lineTo(tip.x - 9, tip.y); ctx.lineTo(tip.x - 2, tip.y - 2); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      const prog = Math.min(1, slicedCount / GOAL_FRUITS);
      Draw.hudBar(ctx, 12, 10, W - 24, 7, prog, '#f97316', '#fde047');
      Draw.hudPill(ctx, 10, 20, 112, 20);
      Draw.hudPill(ctx, W - 66, 20, 56, 20);

      ctx.font = '800 13px Tajawal, system-ui';
      ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'left';
      ctx.fillText(`الفواكه: ${slicedCount}/${GOAL_FRUITS}`, 16, 35);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fb7185';
      ctx.fillText('♥'.repeat(lives) + '♡'.repeat(Math.max(0, 3 - lives)), W - 16, 35);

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
    const onD = e => { if (e.target.closest('button') || !running || paused) return; slicing = true; lastPtr = toC(e); blade.push({ ...lastPtr, life: 0.16 }); };
    const onM = e => {
      if (!slicing || !running || paused) return;
      const p = toC(e);
      if (lastPtr && Phys.dist(lastPtr.x, lastPtr.y, p.x, p.y) > 4) {
        sliceSegment(lastPtr.x, lastPtr.y, p.x, p.y);
        blade.push({ x: p.x, y: p.y, life: 0.16 });
        if (blade.length > 18) blade.shift();
        lastPtr = p;
      }
    };
    const onU = () => { slicing = false; lastPtr = null; };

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
