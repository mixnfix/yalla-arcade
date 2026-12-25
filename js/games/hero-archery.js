/* =====================================================================
 * GAME 15: رامي الأبطال (Hero Archery) — 30 Levels · 3 Ranges · Wind & Apple
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const RANGES = [
    {
      name: 'غابة الأبطال',
      sky: ['#0369a1', '#38bdf8', '#fde68a'],
      trees: '#14532d', turf: ['#22c55e', '#15803d'], banner: '#1d4ed8'
    },
    {
      name: 'ميدان القلعة',
      sky: ['#0f172a', '#1e3a8a', '#fb923c'],
      trees: '#334155', turf: ['#15803d', '#166534'], banner: '#b91c1c'
    },
    {
      name: 'ساحة البطولة الذهبية',
      sky: ['#090d24', '#312e81', '#eab308'],
      trees: '#1e1b4b', turf: ['#059669', '#065f46'], banner: '#ca8a04'
    }
  ];

  registerGame('hero-archery', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.58, 465);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const range = RANGES[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const GRAV = 350;
    const TOTAL_ARROWS = 6 + Math.floor(subLvl / 4);
    const TARGET_SCORE = Math.min(540, 170 + subLvl * 26 + worldIdx * 80);
    const HAS_WIND = level >= 5;
    const WIND = HAS_WIND ? (level % 2 === 0 ? 1 : -1) * (18 + subLvl * 4 + worldIdx * 10) : 0;

    const BOW_X = 56;
    const BOW_Y = H * 0.58;

    // Eagle Focus powerup button below canvas
    const bar = document.createElement('div');
    bar.className = 'flex items-center justify-center w-full select-none';
    bar.style.maxWidth = W + 'px';
    wrap.appendChild(bar);

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, arrowsLeft = TOTAL_ARROWS, streak = 0;
    let focusLeft = 2, focusTimer = 0;
    let dragging = false, sx = 0, sy = 0, cx = 0, cy = 0;

    let arrow = null;
    let stuckArrows = [];
    let target = { x: W - 56, y: H * 0.48, baseY: H * 0.48, r: 34, shake: 0 };
    let apple = null;
    let balloon = null;

    function renderBar() {
      bar.innerHTML = `
        <button type="button" data-ha="focus" ${focusLeft <= 0 || focusTimer > 0 ? 'disabled' : ''} class="btn-tactile w-full h-11 rounded-xl border font-extrabold text-xs flex items-center justify-center gap-2 ${
          focusTimer > 0 ? 'bg-amber-500 text-white border-amber-300' : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
        } ${focusLeft <= 0 && focusTimer <= 0 ? 'opacity-45' : ''}">
          <span>👁️</span><span>${focusTimer > 0 ? `تركيز الصقر مفعّل (${Math.ceil(focusTimer)}ث)` : `تركيز الصقر — إبطاء + خط تصويب (${focusLeft})`}</span>
        </button>`;
      bar.querySelector('[data-ha="focus"]').onclick = () => {
        if (!running || paused || focusLeft <= 0 || focusTimer > 0) return;
        focusLeft--; focusTimer = 5.5;
        SFX.shield(); haptic(12);
        fx.popup(W / 2, 110, '👁️ تركيز الصقر 5ث!', '#fde047', 16);
        renderBar();
      };
    }

    function spawnAppleAndBalloon() {
      apple = level >= 2 ? { alive: true, ox: 0, oy: -(target.r + 12) } : null;
      balloon = level >= 4 ? {
        alive: true, x: W * 0.54, y: H * 0.36, baseY: H * 0.36, r: 16, col: '#f43f5e'
      } : null;
    }

    function buildLevel() {
      fx.clear();
      score = 0; arrowsLeft = TOTAL_ARROWS; streak = 0; elapsed = 0;
      focusLeft = 2; focusTimer = 0;
      dragging = false; arrow = null; stuckArrows = [];
      target = {
        x: Math.min(W - 44, W - 76 + worldIdx * 10),
        y: H * 0.48, baseY: H * 0.48,
        r: Math.max(26, 36 - Math.floor(level * 0.28)),
        shake: 0
      };
      spawnAppleAndBalloon();
      renderBar();
      api.onScore(0);
      api.onGoal(`${range.name} · حقق ${TARGET_SCORE} نقطة بـ ${TOTAL_ARROWS} أسهم (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function computeLaunch() {
      const dx = sx - cx, dy = sy - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < 14 || dx <= 6) return null;
      const power = Phys.clamp(dist * 4.9, 170, 560);
      const ang = Phys.clamp(Math.atan2(dy, dx), -1.15, 0.55);
      return { vx: Math.cos(ang) * power, vy: Math.sin(ang) * power, ang, power };
    }

    function checkEnd() {
      if (score >= TARGET_SCORE) {
        running = false;
        const stars = arrowsLeft >= 2 ? 3 : (arrowsLeft >= 1 ? 2 : 1);
        score += arrowsLeft * 55; api.onScore(score);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `رامي أسطوري! المستوى ${level}`,
          subtitle: `${range.name} · متبقي ${arrowsLeft} أسهم`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      } else if (arrowsLeft <= 0 && !arrow) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({
          title: 'انتهت الأسهم! 🏹',
          subtitle: `حققت ${score} من ${TARGET_SCORE} نقطة`,
          scoreText: 'اصب منتصف الهدف أو التفاحة الذهبية لمضاعفة النقاط!',
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      const slowMult = focusTimer > 0 ? 0.35 : 1.0;
      elapsed += dt * slowMult;
      fx.update(dt);

      if (focusTimer > 0) {
        const prev = Math.ceil(focusTimer);
        focusTimer = Math.max(0, focusTimer - dt);
        if (Math.ceil(focusTimer) !== prev) renderBar();
      }
      if (target.shake > 0) target.shake = Math.max(0, target.shake - dt * 5);

      // Target vertical & subtle horizontal motion on higher levels
      if (level >= 2) {
        const ampY = Math.min(84, 24 + subLvl * 5.2 + worldIdx * 14);
        const spdY = 0.95 + subLvl * 0.09 + worldIdx * 0.24;
        target.y = target.baseY + Math.sin(elapsed * spdY) * ampY;
      }
      if (level >= 15) {
        target.x = (W - 58) + Math.cos(elapsed * 1.1) * 22;
      }

      if (balloon && balloon.alive) {
        balloon.y = balloon.baseY + Math.sin(elapsed * 2.2) * 34;
      }

      if (arrow) {
        const steps = 4, sdt = dt / steps;
        for (let s = 0; s < steps; s++) {
          arrow.vx += WIND * sdt;
          arrow.vy += GRAV * sdt;
          arrow.x += arrow.vx * sdt;
          arrow.y += arrow.vy * sdt;
          arrow.ang = Math.atan2(arrow.vy, arrow.vx);

          const tipX = arrow.x + Math.cos(arrow.ang) * 18;
          const tipY = arrow.y + Math.sin(arrow.ang) * 18;

          // Hit Floating Bonus Balloon (arrow slices right through it!)
          if (balloon && balloon.alive && Phys.dist(tipX, tipY, balloon.x, balloon.y) < balloon.r + 7) {
            balloon.alive = false;
            score += 90; api.onScore(score);
            SFX.combo(3); haptic(14);
            fx.ring(balloon.x, balloon.y, '#fb7185', 56);
            fx.burst(balloon.x, balloon.y, '#fda4af', 18, 160);
            fx.popup(balloon.x, balloon.y - 12, '🎈 +90 بونص!', '#fda4af', 16);
          }

          // Hit Golden Apple perched on top of target!
          if (apple && apple.alive) {
            const ax = target.x + apple.ox, ay = target.y + apple.oy;
            if (Phys.dist(tipX, tipY, ax, ay) < 14) {
              apple.alive = false;
              score += 150; api.onScore(score);
              SFX.win(); haptic(22); fx.freeze(0.04);
              fx.ring(ax, ay, '#fde047', 68);
              fx.burst(ax, ay, '#fbbf24', 24, 190);
              fx.popup(ax, ay - 16, '🍎 تفاحة ذهبية +150!', '#fde047', 17);
            }
          }

          // Hit Concentric Archery Target face
          if (Math.abs(tipX - target.x) < 12 && Math.abs(tipY - target.y) <= target.r + 3) {
            const distY = Math.abs(tipY - target.y);
            const ratio = distY / target.r;
            let pts = 25, label = '+25', col = '#e2e8f0';
            if (ratio <= 0.24) {
              streak++;
              pts = 100 + (streak >= 2 ? 40 : 0);
              label = streak >= 2 ? `🎯 ذهبي متتالي! +${pts}` : `🎯 منتصف الهدف! +${pts}`;
              col = '#fde047';
              SFX.combo(4); haptic(20); fx.freeze(0.035);
              fx.ring(target.x, tipY, '#fde047', 64);
              fx.burst(target.x, tipY, '#fef08a', 20, 175);
            } else if (ratio <= 0.52) {
              streak = 0; pts = 70; label = `رائع! +${pts}`; col = '#fb7185';
              SFX.combo(2); haptic(12);
              fx.burst(target.x, tipY, '#fb7185', 12, 130);
            } else if (ratio <= 0.78) {
              streak = 0; pts = 45; label = `+${pts}`; col = '#38bdf8';
              SFX.wood(); haptic(8);
            } else {
              streak = 0; SFX.wood(); haptic(6);
            }
            score += pts; api.onScore(score);
            target.shake = 1.0;
            fx.popup(target.x - 16, tipY - 14, label, col, 16);
            stuckArrows.push({ oy: tipY - target.y, ang: arrow.ang });
            if (stuckArrows.length > 6) stuckArrows.shift();
            arrow = null;
            checkEnd();
            break;
          }
        }

        if (arrow && (arrow.x > W + 30 || arrow.y > H + 30 || arrow.y < -80)) {
          streak = 0;
          arrow = null;
          checkEnd();
        }
      }
    }

    function drawArrow(x, y, ang) {
      ctx.save();
      ctx.translate(x, y); ctx.rotate(ang);
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(16, 0); ctx.stroke();
      // Golden tip
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.moveTo(14, -4); ctx.lineTo(22, 0); ctx.lineTo(14, 4); ctx.closePath(); ctx.fill();
      // Crimson feathers
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-24, -5); ctx.lineTo(-13, -4); ctx.lineTo(-11, 0); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-24, 5); ctx.lineTo(-13, 4); ctx.lineTo(-11, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    function draw() {
      fx.beginShake(ctx);
      // Range Sky
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
      sky.addColorStop(0, range.sky[0]); sky.addColorStop(0.55, range.sky[1]); sky.addColorStop(1, range.sky[2]);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(255,248,220,0.06)', 3);

      // Distant mountain ridge behind trees
      ctx.fillStyle = 'rgba(15,23,42,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.74); ctx.lineTo(W * 0.22, H * 0.38); ctx.lineTo(W * 0.48, H * 0.56);
      ctx.lineTo(W * 0.76, H * 0.34); ctx.lineTo(W, H * 0.54); ctx.lineTo(W, H * 0.74);
      ctx.closePath(); ctx.fill();

      // Forest / Castle silhouette
      ctx.fillStyle = range.trees;
      for (let i = 0; i < 10; i++) {
        const tx = i * 44;
        ctx.beginPath(); ctx.moveTo(tx - 24, H * 0.74); ctx.lineTo(tx, H * 0.48 + (i % 3) * 16); ctx.lineTo(tx + 24, H * 0.74); ctx.closePath(); ctx.fill();
      }

      // Wind streaks
      if (WIND !== 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.4;
        for (let i = 0; i < 4; i++) {
          const wy = 70 + i * 65;
          const wx = ((elapsed * WIND * 1.8 + i * 110) % (W + 60) + (W + 60)) % (W + 60) - 30;
          ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + (WIND > 0 ? 28 : -28), wy); ctx.stroke();
        }
      }

      // Lush Turf Floor with grass tufts
      const turfG = ctx.createLinearGradient(0, H * 0.72, 0, H);
      turfG.addColorStop(0, range.turf[0]); turfG.addColorStop(1, range.turf[1]);
      ctx.fillStyle = turfG; ctx.fillRect(0, H * 0.72, W, H * 0.28);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let gx = 16; gx < W; gx += 34) {
        ctx.beginPath(); ctx.moveTo(gx, H * 0.72); ctx.lineTo(gx + 3, H * 0.72 - 6); ctx.lineTo(gx + 6, H * 0.72); ctx.fill();
      }

      // Floating Bonus Balloon
      if (balloon && balloon.alive) {
        Draw.ambientGlow(ctx, balloon.x, balloon.y, balloon.r * 2.0, '#fb7185', 0.28);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(balloon.x, balloon.y + balloon.r); ctx.lineTo(balloon.x, balloon.y + balloon.r + 22); ctx.stroke();
        Draw.glossySphere(ctx, balloon.x, balloon.y, balloon.r, '#fda4af', '#f43f5e', '#881337', false);
        ctx.fillStyle = '#fff'; ctx.font = '900 10px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('+90', balloon.x, balloon.y + 1);
      }

      // Archery Target Stand (side-angled 3D elliptical bullseye)
      const shk = Math.sin(elapsed * 45) * target.shake * 3;
      const tx = target.x + shk, ty = target.y;
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + 12, H * 0.78); ctx.moveTo(tx, ty); ctx.lineTo(tx - 8, H * 0.78); ctx.stroke();

      // Straw backing
      ctx.fillStyle = '#92400e';
      ctx.beginPath(); ctx.ellipse(tx + 5, ty, 11, target.r, 0, 0, Math.PI * 2); ctx.fill();
      // Concentric colored target bands (viewed from archer's left-to-right perspective)
      const bands = [[1.0, '#f8fafc'], [0.78, '#0284c7'], [0.52, '#e11d48'], [0.24, '#facc15']];
      bands.forEach(([frac, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.ellipse(tx, ty, Math.max(1, 8.5 * frac), Math.max(1, target.r * frac), 0, 0, Math.PI * 2); ctx.fill();
      });
      Draw.ambientGlow(ctx, tx, ty, target.r * 0.65, '#facc15', 0.25);

      // Golden Apple perched on top!
      if (apple && apple.alive) {
        const ax = tx + apple.ox, ay = ty + apple.oy;
        Draw.ambientGlow(ctx, ax, ay, 22, '#facc15', 0.42);
        Draw.glossySphere(ctx, ax, ay, 9.5, '#fef9c3', '#f59e0b', '#92400e', false);
        ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.ellipse(ax + 5, ay - 10, 5, 2.5, -0.4, 0, Math.PI * 2); ctx.fill();
      }

      // Stuck arrows quivering in target
      stuckArrows.forEach(sa => drawArrow(tx - 16, ty + sa.oy, sa.ang));

      // Ornate Recurve Bow & Drawn String with laminated highlight & gold tips
      const launch = dragging ? computeLaunch() : null;
      const bowAng = launch ? launch.ang : -0.18;
      const pullAmt = launch ? Phys.clamp((launch.power - 150) / 16, 4, 24) : 0;

      ctx.save();
      ctx.translate(BOW_X, BOW_Y); ctx.rotate(bowAng);
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-4, -34); ctx.lineTo(-4 - pullAmt, 0); ctx.lineTo(-4, 34); ctx.stroke();
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-4, -34); ctx.quadraticCurveTo(18, 0, -4, 34); ctx.stroke();
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-3, -32); ctx.quadraticCurveTo(16, 0, -3, 32); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(-4, -34, 3, 0, Math.PI * 2); ctx.arc(-4, 34, 3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(6, -7); ctx.lineTo(6, 7); ctx.stroke();
      if (dragging && !arrow) drawArrow(-pullAmt + 6, 0, 0);
      ctx.restore();

      // Dotted Ballistic Trajectory Preview
      if (launch && !arrow) {
        const dots = focusTimer > 0 ? 15 : Math.max(7, 11 - worldIdx * 2);
        for (let k = 1; k <= dots; k++) {
          const t = k * 0.065;
          const px = BOW_X + launch.vx * t + 0.5 * WIND * t * t;
          const py = BOW_Y + launch.vy * t + 0.5 * GRAV * t * t;
          ctx.fillStyle = focusTimer > 0 ? `rgba(253, 224, 71, ${0.92 - k * 0.05})` : `rgba(255, 255, 255, ${0.88 - k * 0.07})`;
          ctx.beginPath(); ctx.arc(px, py, Math.max(2, 4.2 - k * 0.18), 0, Math.PI * 2); ctx.fill();
        }
      }

      // Flying Arrow
      if (arrow) drawArrow(arrow.x, arrow.y, arrow.ang);

      // Top HUD
      const prog = Math.min(1, score / TARGET_SCORE);
      Draw.hudBar(ctx, 12, 8, W - 24, 6, prog, prog >= 1 ? '#22c55e' : '#f59e0b', prog >= 1 ? '#86efac' : '#fde047');
      Draw.hudPill(ctx, 10, 17, 108, 19);
      Draw.hudPill(ctx, W - (WIND ? 124 : 78), 17, WIND ? 116 : 70, 19);

      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef08a'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`الهدف: ${score}/${TARGET_SCORE}`, 16, 30);
      ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe';
      ctx.fillText(`الأسهم: ${arrowsLeft}${WIND ? ` · رياح ${WIND > 0 ? '→' : '←'}` : ''}`, W - 16, 30);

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
    const onD = e => { if (e.target.closest('button') || !running || paused || arrow || arrowsLeft <= 0) return; dragging = true; const p = toC(e); sx = cx = p.x; sy = cy = p.y; };
    const onM = e => { if (!dragging) return; const p = toC(e); cx = p.x; cy = p.y; };
    const onU = () => {
      if (!dragging) return; dragging = false;
      const launch = computeLaunch();
      if (!launch) return;
      arrowsLeft--;
      arrow = { x: BOW_X, y: BOW_Y, vx: launch.vx, vy: launch.vy, ang: launch.ang };
      SFX.launch(); haptic(10);
    };

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU); window.addEventListener('pointercancel', onU);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل الرماية', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); window.removeEventListener('pointercancel', onU); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
