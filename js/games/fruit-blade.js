/* =====================================================================
 * GAME 1: سيف الفواكه (Fruit Blade) — Studio Katana Slicing Physics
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

  registerGame('fruit-blade', function (container, api, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 400, 0.64, 510);
    const fx = createFX();

    const GOAL_FRUITS = 12 + level * 4;
    const BOMB_CHANCE = Math.min(0.24, 0.08 + level * 0.016);

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, slicedCount = 0, lives = 3;
    let fruits = [], halves = [], stains = [], blade = [];
    let petals = Array.from({ length: 12 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: -10 - Math.random() * 14, vy: 14 + Math.random() * 18,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 2, s: 4 + Math.random() * 4
    }));
    let waveTimer = 0.6, slicing = false, lastPtr = null;
    let swipeCombo = 0, swipeComboTimer = 0, comboCenter = { x: W / 2, y: H / 2 };

    function launchWave() {
      const count = Math.min(5, 1 + Math.floor(Math.random() * (2 + Math.floor(level / 3))));
      for (let i = 0; i < count; i++) {
        const isBomb = Math.random() < BOMB_CHANCE && slicedCount > 1;
        const isGolden = !isBomb && Math.random() < 0.09;
        const spec = FRUIT_TYPES[Math.floor(Math.random() * FRUIT_TYPES.length)];
        const startX = 46 + Math.random() * (W - 92);
        const dirToCenter = (W / 2 - startX) * (0.35 + Math.random() * 0.5);
        fruits.push({
          x: startX, y: H + 32 + i * 24,
          vx: dirToCenter + (Math.random() - 0.5) * 60,
          vy: -(485 + Math.random() * 110 + Math.min(55, level * 5)),
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 4.5,
          r: isBomb ? 21 : (isGolden ? 25 : spec.r),
          isBomb, isGolden, spec, sliced: false
        });
      }
      SFX.swoosh();
    }

    function buildLevel() {
      fx.clear();
      score = 0; slicedCount = 0; lives = 3; elapsed = 0;
      fruits = []; halves = []; stains = []; blade = [];
      waveTimer = 0.45; slicing = false; lastPtr = null; swipeCombo = 0;
      api.onScore(0);
      api.onGoal(`قطّع ${GOAL_FRUITS} فاكهة وتجنب القنابل — المستوى ${level}/10`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function drawWoodDojo() {
      // Rich warm wood planks background
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#3a2214');
      g.addColorStop(0.5, '#2d190e');
      g.addColorStop(1, '#1c0f08');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Horizontal dojo timber planks
      const plankH = 54;
      for (let y = 0; y < H; y += plankH) {
        ctx.fillStyle = (Math.floor(y / plankH) % 2 === 0) ? 'rgba(255,190,120,0.035)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, y, W, plankH - 2);
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.fillRect(0, y + plankH - 2, W, 2);
        // Subtle wood grain
        ctx.strokeStyle = 'rgba(255,210,160,0.04)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y + 18); ctx.bezierCurveTo(W * 0.35, y + 12, W * 0.65, y + 26, W, y + 17);
        ctx.stroke();
      }

      // Warm golden lantern spotlight from top
      const spot = ctx.createRadialGradient(W * 0.5, -20, 20, W * 0.5, H * 0.32, W * 0.9);
      spot.addColorStop(0, 'rgba(251, 191, 36, 0.20)');
      spot.addColorStop(0.6, 'rgba(249, 115, 22, 0.06)');
      spot.addColorStop(1, 'rgba(0, 0, 0, 0.45)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, W, H);

      // Floating sakura petals
      petals.forEach(p => {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(251, 182, 206, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.s, p.s * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    function drawFruitSprite(f, halfSide = 0) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);

      if (f.isBomb) {
        // Metallic iron bomb with lit sparkling fuse
        Draw.glossySphere(ctx, 0, 0, f.r, '#64748b', '#1e293b', '#020617', false);
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, f.r * 0.52, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.moveTo(-5, -5); ctx.lineTo(5, 5); ctx.moveTo(5, -5); ctx.lineTo(-5, 5);
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3; ctx.stroke();
        // Fuse & sizzling spark
        ctx.strokeStyle = '#d97706'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, -f.r); ctx.quadraticCurveTo(8, -f.r - 11, 14, -f.r - 6); ctx.stroke();
        const sp = 3.5 + Math.sin(elapsed * 40) * 2;
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(14, -f.r - 6, sp + 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(14, -f.r - 6, sp, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return;
      }

      if (halfSide !== 0) {
        // Clip to half circle so sliced halves look like real cut fruit cross-sections!
        ctx.beginPath();
        if (halfSide < 0) ctx.rect(-f.r - 4, -f.r - 4, (f.r + 4) * 2, f.r + 4);
        else ctx.rect(-f.r - 4, 0, (f.r + 4) * 2, f.r + 4);
        ctx.clip();
      }

      const sp = f.spec;
      if (f.isGolden) {
        ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 16;
        Draw.glossySphere(ctx, 0, 0, f.r, '#fef9c3', '#f59e0b', '#92400e', false);
        ctx.shadowBlur = 0;
      } else if (halfSide === 0) {
        // Whole 3D shaded fruit
        Draw.glossySphere(ctx, 0, 0, f.r, sp.stripe, sp.rind, '#052e16', false);
        if (sp.name === 'watermelon') {
          ctx.strokeStyle = 'rgba(5,46,22,0.55)'; ctx.lineWidth = 3.5;
          for (let a = -0.6; a <= 0.6; a += 0.4) {
            ctx.beginPath(); ctx.ellipse(0, 0, f.r * Math.abs(a) + 4, f.r - 1, 0, 0, Math.PI * 2); ctx.stroke();
          }
        }
        if (sp.leaf || sp.name === 'orange') {
          ctx.fillStyle = '#22c55e';
          ctx.beginPath(); ctx.ellipse(5, -f.r + 1, 8, 4, -0.4, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#713f12'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(0, -f.r + 2); ctx.lineTo(-2, -f.r - 5); ctx.stroke();
        }
      } else {
        // Cut cross-section revealing juicy interior!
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
      }
      ctx.restore();
    }

    function sliceSegment(x1, y1, x2, y2) {
      const cutAngle = Math.atan2(y2 - y1, x2 - x1);
      for (let i = fruits.length - 1; i >= 0; i--) {
        const f = fruits[i];
        if (f.sliced) continue;
        if (Phys.segIntersectsCircle(x1, y1, x2, y2, f.x, f.y, f.r + 8)) {
          f.sliced = true;
          if (f.isBomb) {
            lives--;
            SFX.explode(); haptic(40);
            fx.shake(14); fx.flash(0.45); fx.freeze(0.06);
            fx.burst(f.x, f.y, '#f97316', 26, 260);
            fx.burst(f.x, f.y, '#fef08a', 14, 180);
            fx.ring(f.x, f.y, '#ef4444', 90);
            fx.popup(f.x, f.y, 'قنبلة! -1 ♥', '#fb7185', 18);
            fruits.splice(i, 1);
            if (lives <= 0) {
              running = false; SFX.gameover(); api.onGameOver(score);
              overlay.show({ title: 'انفجرت القنبلة!', subtitle: `قطّعت ${slicedCount} من ${GOAL_FRUITS} فاكهة`, scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
              return;
            }
            continue;
          }

          // Clean fruit slice! Spawn two rotating halves + juice stain on dojo wall
          const jCol = f.isGolden ? '#fbbf24' : f.spec.juice;
          stains.push({
            x: f.x, y: f.y, r: f.r * (1.2 + Math.random() * 0.5), color: jCol,
            life: 4.5, maxLife: 4.5,
            blobs: Array.from({ length: 6 }, () => ({ a: Math.random() * 6.28, d: f.r * (0.7 + Math.random() * 0.9), r: 4 + Math.random() * 7 }))
          });

          const perp = cutAngle + Math.PI / 2;
          const sep = 85;
          [-1, 1].forEach(side => {
            halves.push({
              x: f.x + Math.cos(perp) * side * 6, y: f.y + Math.sin(perp) * side * 6,
              vx: f.vx + Math.cos(perp) * side * sep, vy: f.vy - 40,
              rot: cutAngle, vr: side * (4 + Math.random() * 3),
              r: f.r, spec: f.spec, isGolden: f.isGolden, halfSide: side
            });
          });

          const pts = f.isGolden ? 80 : f.spec.pts;
          score += pts; slicedCount++;
          swipeCombo++; swipeComboTimer = 0.22; comboCenter = { x: f.x, y: f.y };

          SFX.slice(); haptic(9);
          fx.burst(f.x, f.y, jCol, 16, 200, 340);
          fx.ring(f.x, f.y, jCol, f.r * 1.9);
          if (f.isGolden) { fx.flash(0.2); fx.popup(f.x, f.y - 16, 'ذهبية! +80', '#fde047', 17); }
          else fx.popup(f.x, f.y - 10, `+${pts}`, '#ffffff', 14);

          fruits.splice(i, 1);
          api.onScore(score);

          if (slicedCount >= GOAL_FRUITS) {
            running = false;
            const stars = lives >= 3 ? 3 : (lives === 2 ? 2 : 1);
            score += lives * 60;
            api.onScore(score);
            SFX.win();
            api.onLevelComplete(level, score, stars);
            overlay.show({
              title: `سيف أسطوري! المستوى ${level}`,
              subtitle: `أتممت التحدي بـ ${lives} أرواح`,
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
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      petals.forEach(p => {
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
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

      waveTimer -= dt;
      if (waveTimer <= 0) {
        launchWave();
        waveTimer = Math.max(0.85, 1.75 - level * 0.08);
      }

      for (let i = fruits.length - 1; i >= 0; i--) {
        const f = fruits[i];
        f.vy += 510 * dt;
        f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
        if (f.y > H + 65 && f.vy > 0) {
          if (!f.isBomb && !f.isGolden) {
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
        h.vy += 640 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt;
        if (h.y > H + 60) halves.splice(i, 1);
      }

      for (let i = stains.length - 1; i >= 0; i--) {
        stains[i].life -= dt;
        if (stains[i].life <= 0) stains.splice(i, 1);
      }
      for (let i = blade.length - 1; i >= 0; i--) {
        blade[i].life -= dt;
        if (blade[i].life <= 0) blade.splice(i, 1);
      }
    }

    function draw() {
      fx.beginShake(ctx);
      drawWoodDojo();

      // Juice splatters on wood backdrop
      stains.forEach(s => {
        ctx.save();
        ctx.globalAlpha = Math.min(0.42, (s.life / s.maxLife) * 0.45);
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.55, 0, Math.PI * 2); ctx.fill();
        s.blobs.forEach(b => {
          ctx.beginPath(); ctx.arc(s.x + Math.cos(b.a) * b.d, s.y + Math.sin(b.a) * b.d, b.r, 0, Math.PI * 2); ctx.fill();
        });
        ctx.restore();
      });

      halves.forEach(h => drawFruitSprite(h, h.halfSide));
      fruits.forEach(f => drawFruitSprite(f, 0));

      // Gleaming Katana Blade Ribbon
      if (blade.length > 1) {
        for (let i = 1; i < blade.length; i++) {
          const p0 = blade[i - 1], p1 = blade[i];
          const frac = i / blade.length;
          ctx.strokeStyle = `rgba(125, 211, 252, ${frac * 0.7})`;
          ctx.lineWidth = frac * 11;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${frac})`;
          ctx.lineWidth = frac * 4.5;
          ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        }
      }

      // Top Progress Bar & Lives
      const prog = Math.min(1, slicedCount / GOAL_FRUITS);
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.roundRect(12, 10, W - 24, 6, 3); ctx.fill();
      const pg = ctx.createLinearGradient(12, 0, W - 12, 0);
      pg.addColorStop(0, '#f97316'); pg.addColorStop(1, '#fbbf24');
      ctx.fillStyle = pg; ctx.beginPath(); ctx.roundRect(12, 10, (W - 24) * prog, 6, 3); ctx.fill();

      ctx.font = '800 13px Tajawal, system-ui';
      ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'left';
      ctx.fillText(`الفواكه: ${slicedCount}/${GOAL_FRUITS}`, 14, 34);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fb7185';
      ctx.fillText('♥'.repeat(lives) + '♡'.repeat(Math.max(0, 3 - lives)), W - 14, 34);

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
