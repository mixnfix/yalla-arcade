/* =====================================================================
 * GAME 6: طيار النجوم (Star Pilot) — Cinematic Deep-Space Starfighter
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  registerGame('star-pilot', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 445);
    const fx = createFX();
    const MISSION_TIME = 24 + level * 4;

    // Tactile Left / Right thumb buttons below canvas (plus smooth relative drag)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'grid grid-cols-2 gap-2.5 w-full select-none';
    controls.style.maxWidth = W + 'px';
    controls.innerHTML = `
      <button type="button" data-st="l" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-sm font-extrabold text-[var(--foreground)]"><span>◀</span><span>يسار</span></button>
      <button type="button" data-st="r" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-sm font-extrabold text-[var(--foreground)]"><span>يمين</span><span>▶</span></button>
    `;
    wrap.appendChild(controls);

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, lives = 3, invuln = 0, shield = 0, plasmaOverdrive = 0;
    let dragging = false, dragX0 = 0, shipX0 = W / 2, targetX = W / 2;
    let steerL = false, steerR = false;
    const keys = { left: false, right: false };

    const ship = { x: W / 2, vx: 0, y: H - 56, r: 16 };
    const stars = Array.from({ length: 48 }, (_, i) => ({
      x: Math.random() * W, y: Math.random() * H,
      layer: i % 3, s: (i % 3 === 0 ? 1.9 : (i % 3 === 1 ? 1.2 : 0.7)),
      v: (i % 3 === 0 ? 75 : (i % 3 === 1 ? 38 : 16))
    }));
    let asteroids = [], crystals = [], bolts = [], ribbonL = [], ribbonR = [];
    let spawnT = 0.75, crysT = 1.6, shotT = 0.25;

    function makeAsteroid(x, y, r, vy, vx) {
      const verts = [];
      const count = 9;
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2;
        verts.push({ a, rad: r * (0.82 + Math.random() * 0.26) });
      }
      return {
        x, y, r, vy, vx, verts, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 2.2,
        hp: r > 20 ? 3 : (r > 15 ? 2 : 1), maxHp: r > 20 ? 3 : (r > 15 ? 2 : 1), near: false
      };
    }

    function buildLevel() {
      fx.clear();
      score = 0; elapsed = 0; lives = 3; invuln = 0; shield = 0; plasmaOverdrive = 0;
      ship.x = W / 2; ship.vx = 0; targetX = W / 2;
      asteroids = []; crystals = []; bolts = []; ribbonL = []; ribbonR = [];
      spawnT = 0.75; crysT = 1.5; shotT = 0.25;
      api.onScore(0);
      api.onGoal(`مهمة الفضاء ${level}/10 — اصمد ${MISSION_TIME} ثانية`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      score += dt * 12;
      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (shield > 0) shield = Math.max(0, shield - dt);
      if (plasmaOverdrive > 0) plasmaOverdrive = Math.max(0, plasmaOverdrive - dt);
      fx.update(dt);

      // Silky-smooth capped horizontal steering (never twitchy!)
      const l = keys.left || steerL, r = keys.right || steerR;
      if (l && !r) targetX = ship.x - 270 * dt;
      else if (r && !l) targetX = ship.x + 270 * dt;
      targetX = Phys.clamp(targetX, 26, W - 26);
      const desVx = Phys.clamp((targetX - ship.x) * 7.2, -230, 230);
      ship.vx += (desVx - ship.vx) * Math.min(1, dt * 10);
      ship.x = Phys.clamp(ship.x + ship.vx * dt, 26, W - 26);

      // Dual plasma thruster ribbons
      ribbonL.push({ x: ship.x - 9, y: ship.y + 15, life: 0.26 });
      ribbonR.push({ x: ship.x + 9, y: ship.y + 15, life: 0.26 });
      [ribbonL, ribbonR].forEach(arr => {
        for (let i = arr.length - 1; i >= 0; i--) {
          arr[i].y += 140 * dt; arr[i].life -= dt;
          if (arr[i].life <= 0) arr.splice(i, 1);
        }
      });

      stars.forEach(s => { s.y += s.v * dt; if (s.y > H) { s.y = -4; s.x = Math.random() * W; } });

      // Plasma bolts when Overdrive active (or gentle single cannon on level >= 3)
      if (plasmaOverdrive > 0 || level >= 3) {
        shotT -= dt;
        const rate = plasmaOverdrive > 0 ? 0.16 : 0.42;
        if (shotT <= 0) {
          shotT = rate;
          if (plasmaOverdrive > 0) {
            bolts.push({ x: ship.x - 10, y: ship.y - 12 }, { x: ship.x + 10, y: ship.y - 12 });
          } else {
            bolts.push({ x: ship.x, y: ship.y - 20 });
          }
          SFX.laser();
        }
      }

      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        b.y -= 440 * dt;
        let hit = false;
        for (let j = asteroids.length - 1; j >= 0; j--) {
          const a = asteroids[j];
          if (Phys.dist(b.x, b.y, a.x, a.y) < a.r + 5) {
            a.hp--; hit = true;
            fx.burst(b.x, b.y, '#fbbf24', 5, 90, 0);
            if (a.hp <= 0) {
              score += 35;
              SFX.stone();
              fx.burst(a.x, a.y, '#ea580c', 14, 150, 0);
              fx.ring(a.x, a.y, '#fb923c', a.r * 2);
              // Fracture giant asteroid into two small rocks!
              if (a.r > 20) {
                asteroids.push(makeAsteroid(a.x - 10, a.y, 11, a.vy * 1.05, -45));
                asteroids.push(makeAsteroid(a.x + 10, a.y, 11, a.vy * 1.05, 45));
              }
              asteroids.splice(j, 1);
            }
            break;
          }
        }
        if (hit || b.y < -12) bolts.splice(i, 1);
      }

      // Spawn asteroids (well-spaced, fair progression)
      const spdScale = Math.min(1.9, 1 + (level - 1) * 0.08 + elapsed * 0.01);
      spawnT -= dt;
      if (spawnT <= 0) {
        const rad = 12 + Math.random() * 12;
        let ax = rad + 10 + Math.random() * (W - (rad + 10) * 2);
        if (asteroids.some(a => a.y < 64 && Math.abs(a.x - ax) < 56)) ax = (ax + W * 0.5) % (W - rad * 2) + rad;
        asteroids.push(makeAsteroid(ax, -rad - 14, rad, (86 + Math.random() * 48) * spdScale, (Math.random() - 0.5) * 28));
        spawnT = Math.max(0.48, 1.04 - level * 0.045);
      }

      // Spawn energy crystals / shield / plasma overdrive / heart
      crysT -= dt;
      if (crysT <= 0) {
        const roll = Math.random();
        let type = 'crystal';
        if (lives < 3 && roll < 0.16) type = 'heart';
        else if (roll < 0.34) type = 'shield';
        else if (roll < 0.52) type = 'plasma';
        crystals.push({ x: 28 + Math.random() * (W - 56), y: -16, r: 11, vy: 102, type });
        crysT = 2.1 + Math.random() * 1.2;
      }

      for (let i = asteroids.length - 1; i >= 0; i--) {
        const a = asteroids[i];
        a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
        if (a.x < a.r + 4 || a.x > W - a.r - 4) a.vx *= -1;
        const d = Phys.dist(a.x, a.y, ship.x, ship.y);
        if (d < a.r + ship.r - 7) {
          if (shield > 0) {
            shield = 0; SFX.shield(); haptic(16);
            fx.ring(ship.x, ship.y, '#38bdf8', 58); fx.burst(a.x, a.y, '#38bdf8', 16, 150, 0);
            fx.popup(ship.x, ship.y - 26, 'الدرع حماك!', '#38bdf8', 15);
            asteroids.splice(i, 1); continue;
          } else if (invuln <= 0) {
            lives--; invuln = 1.5;
            SFX.hit(); haptic(28); fx.shake(10); fx.flash(0.22);
            fx.burst(a.x, a.y, '#fb7185', 18, 160, 0);
            asteroids.splice(i, 1);
            if (lives <= 0) {
              running = false; SFX.gameover(); api.onGameOver(Math.floor(score));
              overlay.show({ title: 'تحطمت المركبة!', subtitle: `صمدت ${Math.floor(elapsed)} ثانية`, scoreText: `النقاط: ${Math.floor(score)}`, buttonText: 'حاول تاني', onAction: buildLevel });
              return;
            }
            continue;
          }
        } else if (!a.near && a.y > ship.y && d < a.r + ship.r + 24) {
          a.near = true; score += 20;
          fx.popup(ship.x, ship.y - 26, '+20 تفادي!', '#fde047', 13);
        }
        if (a.y > H + a.r + 24) asteroids.splice(i, 1);
      }

      for (let i = crystals.length - 1; i >= 0; i--) {
        const c = crystals[i];
        c.y += c.vy * dt;
        if (Phys.dist(c.x, c.y, ship.x, ship.y) < c.r + ship.r + 8) {
          if (c.type === 'shield') { shield = 7.5; score += 40; SFX.shield(); fx.popup(c.x, c.y, 'درع طاقة!', '#38bdf8', 15); }
          else if (c.type === 'plasma') { plasmaOverdrive = 6.5; score += 40; SFX.shield(); fx.popup(c.x, c.y, 'ليزر مزدوج!', '#fbbf24', 15); }
          else if (c.type === 'heart') { lives = Math.min(3, lives + 1); score += 25; SFX.shield(); fx.popup(c.x, c.y, '+1 ♥', '#fb7185', 15); }
          else { score += 35; SFX.combo(2); fx.popup(c.x, c.y, '+35', '#2dd4bf', 14); }
          fx.burst(c.x, c.y, '#2dd4bf', 12, 130, 0);
          crystals.splice(i, 1); continue;
        }
        if (c.y > H + 20) crystals.splice(i, 1);
      }

      api.onScore(Math.floor(score));
      if (elapsed >= MISSION_TIME) {
        running = false;
        const starsEarned = lives >= 3 ? 3 : (lives === 2 ? 2 : 1);
        const total = Math.floor(score) + lives * 90;
        api.onScore(total); SFX.win(); api.onLevelComplete(level, total, starsEarned);
        overlay.show({
          title: `مهمة ناجحة! المستوى ${level}`,
          subtitle: `أتممت الرحلة بـ ${lives} أرواح`,
          scoreText: `النقاط: ${total}`,
          stars: starsEarned,
          buttonText: level < 10 ? 'المهمة التالية' : 'إعادة المهمة',
          onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      }
    }

    function drawDeepSpace() {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#040812');
      bg.addColorStop(0.55, '#0a1628');
      bg.addColorStop(1, '#10203a');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Warm distant nebula glow
      const neb = ctx.createRadialGradient(W * 0.78, H * 0.25, 10, W * 0.78, H * 0.25, 160);
      neb.addColorStop(0, 'rgba(245, 158, 11, 0.16)');
      neb.addColorStop(0.5, 'rgba(14, 165, 233, 0.08)');
      neb.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);

      // Ringed planet in distance
      const px = W * 0.78, py = H * 0.24;
      ctx.save();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(px, py, 44, 11, -0.25, 0, Math.PI * 2); ctx.stroke();
      Draw.glossySphere(ctx, px, py, 22, '#fed7aa', '#d97706', '#451a03', false);
      ctx.restore();

      // Parallax stars
      stars.forEach(s => {
        ctx.fillStyle = s.layer === 0 ? 'rgba(224,242,254,0.9)' : 'rgba(186,230,253,0.45)';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2); ctx.fill();
      });
    }

    function drawStarfighter() {
      // Glowing plasma ribbons
      [ribbonL, ribbonR].forEach(arr => {
        for (let i = 1; i < arr.length; i++) {
          const a = Math.max(0, arr[i].life / 0.26);
          ctx.strokeStyle = `rgba(56, 189, 248, ${a * 0.75})`;
          ctx.lineWidth = a * 5.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(arr[i - 1].x, arr[i - 1].y); ctx.lineTo(arr[i].x, arr[i].y); ctx.stroke();
        }
      });

      if (invuln > 0 && Math.floor(elapsed * 16) % 2 === 1) return;
      ctx.save();
      ctx.translate(ship.x, ship.y);
      ctx.rotate(Phys.clamp(ship.vx / 580, -0.26, 0.26));

      // Wings metallic gradient
      const wg = ctx.createLinearGradient(-20, 0, 20, 0);
      wg.addColorStop(0, '#0284c7'); wg.addColorStop(0.5, '#e0f2fe'); wg.addColorStop(1, '#0284c7');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(0, -22); ctx.lineTo(20, 12); ctx.lineTo(7, 8); ctx.lineTo(0, 14); ctx.lineTo(-7, 8); ctx.lineTo(-20, 12);
      ctx.closePath(); ctx.fill();

      // Center fuselage & cyan glass canopy
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.ellipse(0, -2, 6.5, 16, 0, 0, Math.PI * 2); ctx.fill();
      Draw.glossySphere(ctx, 0, -5, 4.8, '#bae6fd', '#0ea5e9', '#0369a1', false);

      // Shimmering hex shield aura
      if (shield > 0) {
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5;
        ctx.globalAlpha = shield < 1.8 ? (0.45 + Math.sin(elapsed * 22) * 0.4) : 0.85;
        ctx.beginPath(); ctx.arc(0, 0, ship.r + 11, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    function draw() {
      fx.beginShake(ctx);
      drawDeepSpace();

      // Laser bolts
      bolts.forEach(b => {
        ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 10;
        ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.roundRect(b.x - 2, b.y - 10, 4, 14, 2); ctx.fill();
        ctx.shadowBlur = 0;
      });

      // Crystals & Powerups
      crystals.forEach(c => {
        const col = c.type === 'shield' ? '#38bdf8' : (c.type === 'plasma' ? '#fbbf24' : (c.type === 'heart' ? '#fb7185' : '#2dd4bf'));
        ctx.save(); ctx.translate(c.x, c.y);
        ctx.shadowColor = col; ctx.shadowBlur = 12;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(9, 0); ctx.lineTo(0, 11); ctx.lineTo(-9, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(4, 0); ctx.lineTo(0, 4); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
        ctx.shadowBlur = 0; ctx.restore();
      });

      // Cratered Rocky Asteroids
      asteroids.forEach(a => {
        ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot);
        const ag = ctx.createRadialGradient(-a.r * 0.3, -a.r * 0.3, 2, 0, 0, a.r);
        ag.addColorStop(0, '#fdba74'); ag.addColorStop(0.55, '#c2410c'); ag.addColorStop(1, '#431407');
        ctx.fillStyle = ag;
        ctx.beginPath();
        a.verts.forEach((v, i) => {
          const px = Math.cos(v.a) * v.rad, py = Math.sin(v.a) * v.rad;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.closePath(); ctx.fill();
        // Lit craters
        ctx.fillStyle = 'rgba(67,20,7,0.55)';
        ctx.beginPath(); ctx.arc(-a.r * 0.24, -a.r * 0.14, a.r * 0.25, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(a.r * 0.26, a.r * 0.22, a.r * 0.18, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });

      drawStarfighter();

      // Mission Progress bar & HUD
      const prog = Math.min(1, elapsed / MISSION_TIME);
      ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.beginPath(); ctx.roundRect(12, 8, W - 24, 5, 3); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.roundRect(12, 8, (W - 24) * prog, 5, 3); ctx.fill();

      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#e0f2fe'; ctx.textAlign = 'left';
      ctx.fillText(`المتبقي: ${Math.max(0, Math.ceil(MISSION_TIME - elapsed))}ث`, 12, 30);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fb7185';
      ctx.fillText('♥'.repeat(lives) + '♡'.repeat(Math.max(0, 3 - lives)), W - 12, 30);

      fx.draw(ctx, W, H);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.045, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function mapX(cx) { const r = canvas.getBoundingClientRect(); return ((cx - r.left) / r.width) * W; }
    const onD = e => { if (e.target.closest('button')) return; dragging = true; dragX0 = mapX(e.clientX); shipX0 = ship.x; };
    const onM = e => { if (!dragging) return; targetX = Phys.clamp(shipX0 + (mapX(e.clientX) - dragX0) * 0.92, 26, W - 26); };
    const onU = () => { dragging = false; };
    const onKD = e => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true; };
    const onKU = e => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false; };

    const bind = (s, fn) => {
      const b = controls.querySelector(s);
      b.addEventListener('pointerdown', e => { e.preventDefault(); fn(true); haptic(6); });
      b.addEventListener('pointerup', () => fn(false));
      b.addEventListener('pointerleave', () => fn(false));
      b.addEventListener('pointercancel', () => fn(false));
    };
    bind('[data-st="l"]', v => { steerL = v; });
    bind('[data-st="r"]', v => { steerR = v; });

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU);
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
        frame.removeEventListener('pointerdown', onD);
        window.removeEventListener('pointermove', onM);
        window.removeEventListener('pointerup', onU);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
