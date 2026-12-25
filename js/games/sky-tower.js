/* =====================================================================
 * GAME 14: برج السحاب (Sky Tower) — 30 Levels · 3 Worlds · Crane Balance
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    {
      name: 'المدينة المشمسة',
      sky: ['#0369a1', '#38bdf8', '#fde68a'],
      pals: [['#fef3c7', '#f59e0b', '#92400e'], ['#f8fafc', '#cbd5e1', '#64748b'], ['#fed7aa', '#ea580c', '#7c2d12']],
      win: '#fef08a', stars: false
    },
    {
      name: 'قلعة السحاب الملكية',
      sky: ['#090e24', '#1e3a8a', '#38bdf8'],
      pals: [['#f8fafc', '#cbd5e1', '#475569'], ['#bae6fd', '#0284c7', '#0c4a6e'], ['#fef3c7', '#d97706', '#78350f']],
      win: '#fde047', stars: true
    },
    {
      name: 'برج النجوم الفضائي',
      sky: ['#020617', '#0f172a', '#1e1b4b'],
      pals: [['#e0f2fe', '#0ea5e9', '#0c4a6e'], ['#fef08a', '#eab308', '#713f12'], ['#cbd5e1', '#475569', '#0f172a']],
      win: '#38bdf8', stars: true
    }
  ];

  registerGame('sky-tower', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.58, 465);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const world = WORLDS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const TARGET_FLOORS = Math.min(20, 7 + Math.floor(subLvl * 0.85) + worldIdx * 3);
    const BLOCK_H = 38;
    const BASE_W = Math.max(82, 110 - worldIdx * 8);

    // Big Drop + Magnet Stabilizer buttons below canvas
    const bar = document.createElement('div');
    bar.className = 'grid grid-cols-3 gap-2 w-full select-none';
    bar.style.maxWidth = W + 'px';
    wrap.appendChild(bar);

    const skyStars = Array.from({ length: 30 }, (_, i) => ({
      x: (i * 73 + 19) % W, y: (i * 47 + 12) % (H * 0.65), r: i % 3 === 0 ? 1.8 : 1.1
    }));
    const clouds = Array.from({ length: 5 }, (_, i) => ({
      x: i * 95 + 20, y: 75 + (i % 3) * 85, s: 0.7 + (i % 3) * 0.25, v: 9 + (i % 3) * 5
    }));

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, lives = 3, combo = 0, perfects = 0;
    let magnetLeft = 2, magnetActive = false;

    let tower = []; // [{ x, y, w, palIdx, isRoof, bounce }]
    let camY = 0, swayAmp = 0;
    let swingPhase = 0;
    let falling = null; // { x, y, vx, vy, w, palIdx, isRoof, missed, rot, vrot }

    function cranePivotY() { return camY + 18; }
    function craneLen() { return 66; }

    function currentHookPos() {
      const swingSpd = 1.75 + Math.min(1.15, subLvl * 0.085 + worldIdx * 0.25);
      const maxAng = Math.min(0.86, 0.56 + subLvl * 0.02 + worldIdx * 0.06);
      const ang = Math.sin(swingPhase * swingSpd) * maxAng;
      const hx = W / 2 + Math.sin(ang) * 145;
      const hy = cranePivotY() + Math.cos(ang) * craneLen() + 18;
      return { x: hx, y: hy, ang };
    }

    function renderBar() {
      bar.innerHTML = `
        <button type="button" data-st="drop" class="btn-tactile col-span-2 h-12 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 text-white font-black text-sm flex items-center justify-center gap-1.5 shadow-md">
          <span>⬇</span><span>أسقط الطابق</span>
        </button>
        <button type="button" data-st="mag" ${magnetLeft <= 0 || magnetActive ? 'disabled' : ''} class="btn-tactile h-12 rounded-xl border font-extrabold text-xs flex items-center justify-center gap-1 ${
          magnetActive ? 'bg-sky-500 text-white border-sky-300' : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
        } ${magnetLeft <= 0 && !magnetActive ? 'opacity-45' : ''}">
          <span>🧲</span><span>${magnetActive ? 'مفعّل' : `تثبيت (${magnetLeft})`}</span>
        </button>`;
      bar.querySelector('[data-st="drop"]').onclick = dropBlock;
      bar.querySelector('[data-st="mag"]').onclick = () => {
        if (!running || paused || magnetLeft <= 0 || magnetActive) return;
        magnetLeft--; magnetActive = true; swayAmp *= 0.25;
        SFX.shield(); haptic(10);
        fx.popup(W / 2, 120, '🧲 تثبيت مغناطيسي!', '#38bdf8', 15);
        renderBar();
      };
    }

    function buildLevel() {
      fx.clear();
      score = 0; lives = 3; combo = 0; perfects = 0; elapsed = 0; swingPhase = 0;
      magnetLeft = 2; magnetActive = false; swayAmp = 0; falling = null;
      // Solid foundation floor at bottom
      const baseY = H - 56;
      tower = [{ x: W / 2, y: baseY, w: BASE_W + 18, palIdx: 0, isRoof: false, bounce: 0 }];
      camY = 0;
      renderBar();
      api.onScore(0);
      api.onGoal(`${world.name} · ابنِ برجاً من ${TARGET_FLOORS} طوابق (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function dropBlock() {
      if (!running || paused || falling) return;
      const hook = currentHookPos();
      const nextIdx = tower.length;
      const isRoof = nextIdx === TARGET_FLOORS;
      const topBlock = tower[tower.length - 1];
      falling = {
        x: hook.x, y: hook.y,
        vx: 0, vy: 110,
        w: Math.max(54, topBlock.w),
        palIdx: nextIdx % world.pals.length,
        isRoof, missed: false, rot: 0, vrot: 0
      };
      SFX.launch(); haptic(8);
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      swingPhase += dt;
      fx.update(dt);

      clouds.forEach(c => { c.x += c.v * dt; if (c.x > W + 70) c.x = -70; });
      tower.forEach(b => { if (b.bounce > 0) b.bounce = Math.max(0, b.bounce - dt * 5); });

      // Gentle sway of upper tower
      const swayOffset = Math.sin(elapsed * 2.1) * swayAmp;

      if (falling) {
        falling.vy += 980 * dt;
        falling.x += falling.vx * dt;
        falling.y += falling.vy * dt;
        falling.rot += falling.vrot * dt;

        const top = tower[tower.length - 1];
        const topWorldX = top.x + swayOffset;
        const landY = top.y - BLOCK_H;

        if (!falling.missed && falling.y >= landY) {
          const dx = falling.x - topWorldX;
          const absDx = Math.abs(dx);
          const perfectTol = magnetActive ? 22 : 11;
          const maxAllow = top.w * 0.62;

          if (absDx <= maxAllow) {
            const isPerfect = absDx <= perfectTol;
            const snappedX = Phys.clamp(isPerfect ? top.x : top.x + dx * 0.85, BASE_W * 0.65, W - BASE_W * 0.65);
            const newW = isPerfect ? Math.min(BASE_W + 10, top.w + 4) : Math.max(52, top.w - absDx * 0.25);

            tower.push({
              x: snappedX, y: landY, w: newW,
              palIdx: falling.palIdx, isRoof: falling.isRoof, bounce: 1.0
            });

            if (isPerfect) {
              combo++; perfects++;
              swayAmp = Math.max(0, swayAmp - 4);
              const pts = 100 + combo * 35;
              score += pts; api.onScore(score);
              SFX.combo(Math.min(4, combo)); haptic(16); fx.freeze(0.03);
              const sy = landY - camY;
              fx.ring(W / 2 + (snappedX - W / 2), sy + BLOCK_H / 2, '#fde047', 74);
              fx.burst(snappedX, sy + BLOCK_H, '#fef08a', 20, 175);
              fx.popup(snappedX, sy - 8, combo >= 2 ? `⚡ مثالي ×${combo}! +${pts}` : `⚡ مثالي! +${pts}`, '#fde047', 17);
            } else {
              combo = 0;
              swayAmp = Math.min(20, swayAmp + absDx * 0.14);
              const pts = 55;
              score += pts; api.onScore(score);
              SFX.wood(); haptic(10);
              fx.burst(snappedX, landY - camY + BLOCK_H, '#e2e8f0', 10, 110);
              fx.popup(snappedX, landY - camY - 8, `+${pts}`, '#e2e8f0', 14);
            }

            magnetActive = false;
            falling = null;
            renderBar();

            // Check victory when Golden Roof / TARGET_FLOORS placed!
            if (tower.length > TARGET_FLOORS) {
              running = false;
              const stars = (lives >= 3 && perfects >= 3) ? 3 : (lives >= 2 ? 2 : 1);
              score += lives * 90; api.onScore(score);
              SFX.win(); api.onLevelComplete(level, score, stars);
              overlay.show({
                title: `مهندس السحاب! المستوى ${level}`,
                subtitle: `${world.name} · ${TARGET_FLOORS} طوابق · ${perfects} مثالي`,
                scoreText: `النقاط: ${score}`,
                stars,
                buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
                onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
                secondaryText: 'إعادة',
                onSecondary: buildLevel
              });
              return;
            }
          } else {
            // Missed the tower — block tumbles down!
            falling.missed = true;
            falling.vx = dx >= 0 ? 75 : -75;
            falling.vrot = dx >= 0 ? 4.5 : -4.5;
            combo = 0; magnetActive = false; renderBar();
            SFX.hit(); haptic(22); fx.shake(8);
            fx.popup(falling.x, landY - camY - 12, 'سقط الطابق!', '#fb7185', 15);
          }
        }

        if (falling && falling.y - camY > H + 70) {
          falling = null;
          lives--;
          if (lives <= 0) {
            running = false; SFX.gameover(); api.onGameOver(score);
            overlay.show({
              title: 'انهار البناء! 🗼',
              subtitle: `بنيت ${tower.length - 1} من ${TARGET_FLOORS} طوابق`,
              scoreText: `النقاط: ${score}`,
              buttonText: 'حاول تاني',
              onAction: buildLevel
            });
            return;
          }
        }
      }

      // Smooth upward camera scroll as tower grows
      const topY = tower[tower.length - 1].y;
      const desiredCam = Math.min(0, topY - H * 0.62);
      camY += (desiredCam - camY) * Math.min(1, dt * 6);
    }

    function drawBlock(x, y, w, palIdx, isRoof, bounce) {
      const [hi, mid, lo] = world.pals[palIdx % world.pals.length];
      const sq = bounce * 4;
      const bw = w + sq, bh = BLOCK_H - sq * 0.7;
      ctx.save();
      ctx.translate(x, y + sq * 0.7);

      const g = ctx.createLinearGradient(-bw / 2, 0, bw / 2, 0);
      g.addColorStop(0, lo); g.addColorStop(0.28, hi); g.addColorStop(0.68, mid); g.addColorStop(1, lo);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(-bw / 2, 0, bw, bh, 5); ctx.fill();

      // Gold trim ledge & subtle balcony balustrade line
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-bw / 2 - 2, 0, bw + 4, 4);
      ctx.fillRect(-bw / 2 - 1, bh - 3, bw + 2, 3);
      ctx.strokeStyle = 'rgba(255,248,220,0.28)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-bw / 2 + 4, bh - 6); ctx.lineTo(bw / 2 - 4, bh - 6); ctx.stroke();

      // Glowing arched palace windows with warm bloom
      const winCount = w > 88 ? 4 : 3;
      const gap = bw / (winCount + 0.7);
      for (let i = 0; i < winCount; i++) {
        const wx = -bw / 2 + gap * 0.85 + i * gap;
        Draw.ambientGlow(ctx, wx, bh * 0.5, 13, world.win, 0.2);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.roundRect(wx - 6, 9, 12, Math.max(4, bh - 16), [6, 6, 2, 2]); ctx.fill();
        ctx.fillStyle = world.win;
        ctx.beginPath(); ctx.roundRect(wx - 4, 11, 8, Math.max(3, bh - 20), [4, 4, 1, 1]); ctx.fill();
      }

      // Golden Crown Dome on final roof floor!
      if (isRoof) {
        Draw.ambientGlow(ctx, 0, -bw * 0.42, bw * 0.42, '#fde047', 0.35);
        ctx.fillStyle = '#0284c7';
        ctx.beginPath(); ctx.arc(0, 0, bw * 0.34, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.5; ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.moveTo(-4, -bw * 0.33); ctx.lineTo(0, -bw * 0.56); ctx.lineTo(4, -bw * 0.33); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    function draw() {
      fx.beginShake(ctx);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, world.sky[0]); bg.addColorStop(0.55, world.sky[1]); bg.addColorStop(1, world.sky[2]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(255,248,220,0.06)', 3);

      if (world.stars) {
        skyStars.forEach(s => {
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        });
      }

      // Drifting clouds
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      clouds.forEach(c => {
        ctx.beginPath();
        ctx.arc(c.x, c.y, 22 * c.s, 0, Math.PI * 2);
        ctx.arc(c.x + 18 * c.s, c.y - 6 * c.s, 18 * c.s, 0, Math.PI * 2);
        ctx.arc(c.x - 18 * c.s, c.y - 2 * c.s, 15 * c.s, 0, Math.PI * 2);
        ctx.fill();
      });

      const swayOffset = Math.sin(elapsed * 2.1) * swayAmp;

      // Ground base terrace & distant palace skyline silhouette
      const groundY = H - 18 - camY;
      if (groundY < H + 40) {
        ctx.fillStyle = 'rgba(15,23,42,0.24)';
        for (let i = 0; i < 6; i++) {
          const sx = i * (W / 5.5) - 10;
          const sh = 42 + (i % 3) * 26;
          ctx.fillRect(sx, groundY - sh, 44, sh);
          ctx.beginPath(); ctx.arc(sx + 22, groundY - sh, 20, Math.PI, 0); ctx.fill();
        }
        ctx.fillStyle = '#1e293b'; ctx.fillRect(0, groundY, W, H - groundY + 40);
        ctx.fillStyle = '#fbbf24'; ctx.fillRect(W / 2 - 75, groundY - 4, 150, 5);
      }

      // Draw stacked tower floors
      tower.forEach((b, idx) => {
        const sy = b.y - camY;
        if (sy > H + 50 || sy < -80) return;
        const swayFrac = idx === 0 ? 0 : Math.min(1, idx / Math.max(1, tower.length - 1));
        drawBlock(b.x + swayOffset * swayFrac, sy, b.w, b.palIdx, b.isRoof, b.bounce);
      });

      // Swinging Sky Crane + Mechanical Pulley Wheel + Hanging Next Floor
      const hook = currentHookPos();
      const pivY = cranePivotY() - camY;
      const hy = hook.y - camY;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.roundRect(W / 2 - 22, pivY - 26, 44, 10, 4); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(W / 2 - 14, pivY - 26, 6, 10); ctx.fillRect(W / 2 + 8, pivY - 26, 6, 10);
      ctx.strokeStyle = '#fcd34d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(W / 2, pivY - 18); ctx.lineTo(hook.x, hy); ctx.stroke();
      Draw.glossySphere(ctx, W / 2, pivY - 18, 7, '#fef08a', '#f59e0b', '#78350f', false);
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(hook.x, hy, 6, 0, Math.PI * 2); ctx.fill();

      if (!falling && tower.length <= TARGET_FLOORS) {
        const top = tower[tower.length - 1];
        const isRoof = tower.length === TARGET_FLOORS;
        drawBlock(hook.x, hy + 2, Math.max(54, top.w), tower.length % world.pals.length, isRoof, 0);
      }

      // Falling block
      if (falling) {
        ctx.save();
        ctx.translate(falling.x, falling.y - camY + BLOCK_H / 2);
        ctx.rotate(falling.rot);
        drawBlock(0, -BLOCK_H / 2, falling.w, falling.palIdx, falling.isRoof, 0);
        ctx.restore();
      }

      // Top HUD
      const built = tower.length - 1;
      const prog = Math.min(1, built / TARGET_FLOORS);
      Draw.hudBar(ctx, 12, 8, W - 24, 6, prog, '#f59e0b', '#fde047');
      Draw.hudPill(ctx, 10, 17, 118, 19);
      Draw.hudPill(ctx, W - 64, 17, 54, 19);

      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef08a'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`الطوابق: ${built}/${TARGET_FLOORS}${combo >= 2 ? ` · 🔥×${combo}` : ''}`, 16, 30);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fb7185';
      ctx.fillText('♥'.repeat(lives) + '♡'.repeat(Math.max(0, 3 - lives)), W - 16, 30);

      fx.draw(ctx, W, H);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    const onDown = e => { if (e.target.closest('button')) return; dropBlock(); };
    const onKD = e => { if (e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); dropBlock(); } };
    frame.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKD);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل البناء', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKD); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
