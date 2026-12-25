/* =====================================================================
 * Memory/Brain, Shooter/Fruit-Slice/Tank-Ricochet, and Maze/Pipe/Reflex Engines
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, mulberry32, hashStr, Phys, createFX, makeCanvasStage, createOverlay, registerEngine } = global.YallaCore;

  /* ===================================================================
   * ENGINE 14: MEMORY & BRAIN (3D Flip, Simon Says, Path Recall, Number Order)
   * =================================================================== */
  registerEngine('memory', function (container, api, cfg, level) {
    const MODE = cfg.mode || 'flip'; // 'flip' | 'simon' | 'path' | 'order'
    const wrapper = document.createElement('div');
    wrapper.className = 'w-full max-w-[340px] space-y-2.5';
    const info = document.createElement('div');
    info.className = 'flex items-center justify-between text-xs px-1';
    wrapper.appendChild(info);
    const boardWrap = document.createElement('div');
    boardWrap.className = 'relative p-2.5 rounded-2xl bg-[var(--card)] border border-[var(--border)]';
    const gridEl = document.createElement('div');
    boardWrap.appendChild(gridEl);
    const overlay = createOverlay(boardWrap);
    wrapper.appendChild(boardWrap);
    container.appendChild(wrapper);

    let timers = [], score = 0;
    const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); };

    if (MODE === 'simon') {
      const PADS = ['#ef4444', '#10b981', '#0ea5e9', '#f59e0b'];
      const GOAL = 3 + level;
      let seq = [], stepIdx = 0, locked = true;
      gridEl.className = 'grid grid-cols-2 gap-3 aspect-square';
      const padEls = PADS.map((col, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn-tactile rounded-2xl transition-opacity duration-150 opacity-70';
        b.style.background = col;
        b.addEventListener('click', () => onPad(idx));
        gridEl.appendChild(b);
        return b;
      });
      function flash(idx) {
        padEls[idx].style.opacity = '1'; padEls[idx].style.transform = 'scale(0.96)';
        SFX.note(idx);
        later(() => { padEls[idx].style.opacity = '0.7'; padEls[idx].style.transform = ''; }, 320);
      }
      function playSeq() {
        locked = true;
        info.innerHTML = `<span class="text-[var(--muted-foreground)]">شاهد النمط... (${seq.length}/${GOAL})</span>`;
        seq.forEach((p, i) => later(() => flash(p), 450 + i * 520));
        later(() => { locked = false; stepIdx = 0; info.innerHTML = `<span class="text-[var(--success)] font-bold">دورك! كرّر النمط</span>`; }, 450 + seq.length * 520);
      }
      function onPad(idx) {
        if (locked) return;
        flash(idx); haptic(8);
        if (idx !== seq[stepIdx]) {
          locked = true; SFX.gameover(); api.onGameOver(score);
          overlay.show({ title: 'خطأ في التسلسل!', scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
          return;
        }
        stepIdx++; score += 30; api.onScore(score);
        if (stepIdx === seq.length) {
          if (seq.length >= GOAL) {
            locked = true; SFX.win(); api.onLevelComplete(level, score, 3);
            overlay.show({ title: `ذاكرة موسيقية! المستوى ${level}`, scoreText: `النقاط: ${score}`, stars: 3, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
          } else {
            seq.push(Math.floor(Math.random() * 4));
            later(playSeq, 550);
          }
        }
      }
      function buildLevel() {
        clearTimers(); score = 0; seq = [Math.floor(Math.random() * 4), Math.floor(Math.random() * 4)];
        api.onScore(0); api.onGoal(`تذكّر تسلسل من ${GOAL} نغمات`);
        overlay.hide(); playSeq();
      }
      buildLevel();
      return { restart: buildLevel, pause() { overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => { api.onPauseChange(false); overlay.hide(); } }); }, resume() { api.onPauseChange(false); overlay.hide(); }, onThemeChange() {}, destroy: clearTimers };
    }

    if (MODE === 'path' || MODE === 'order') {
      const N = 4;
      const TARGET_COUNT = Math.min(10, 3 + level);
      let targets = [], nextIdx = 0, showing = true;
      gridEl.className = 'grid grid-cols-4 gap-2 aspect-square';
      function renderCells() {
        gridEl.innerHTML = '';
        for (let i = 0; i < N * N; i++) {
          const b = document.createElement('button');
          b.type = 'button';
          const orderPos = targets.indexOf(i);
          const revealed = showing ? orderPos !== -1 : (orderPos !== -1 && orderPos < nextIdx);
          b.className = 'btn-tactile rounded-xl font-extrabold text-lg flex items-center justify-center border border-[var(--border)]';
          b.style.background = revealed ? (MODE === 'order' ? '#0ea5e9' : '#10b981') : 'var(--background)';
          b.style.color = revealed ? '#ffffff' : 'transparent';
          b.textContent = revealed ? String(orderPos + 1) : '';
          b.addEventListener('click', () => {
            if (showing) return;
            if (i === targets[nextIdx]) {
              nextIdx++; score += 45; api.onScore(score); SFX.score(); haptic(8); renderCells();
              if (nextIdx >= targets.length) {
                SFX.win(); api.onLevelComplete(level, score, 3);
                overlay.show({ title: `تركيز خارق! المستوى ${level}`, scoreText: `النقاط: ${score}`, stars: 3, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
              }
            } else {
              SFX.gameover(); api.onGameOver(score);
              overlay.show({ title: 'مربع خطأ!', scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
            }
          });
          gridEl.appendChild(b);
        }
      }
      function buildLevel() {
        clearTimers(); score = 0; nextIdx = 0; showing = true;
        const pool = Array.from({ length: N * N }, (_, i) => i);
        for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
        targets = pool.slice(0, TARGET_COUNT);
        api.onScore(0); api.onGoal(`احفظ ترتيب ${TARGET_COUNT} مربعات`);
        info.innerHTML = `<span class="text-[var(--warning)] font-bold">احفظ الأماكن بالترتيب...</span>`;
        overlay.hide(); renderCells();
        later(() => { showing = false; info.innerHTML = `<span class="text-[var(--success)] font-bold">اضغط بالترتيب 1 ← ${TARGET_COUNT}</span>`; renderCells(); }, 1800 + level * 180);
      }
      buildLevel();
      return { restart: buildLevel, pause() { overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => { api.onPauseChange(false); overlay.hide(); } }); }, resume() { api.onPauseChange(false); overlay.hide(); }, onThemeChange: renderCells, destroy: clearTimers };
    }

    // 3D Card Memory Flip
    const SYMBOLS = [
      { c: '#0ea5e9', s: '<polygon points="12,2 15,9 22,9.5 16.5,14 18.2,21 12,17.2 5.8,21 7.5,14 2,9.5 9,9" fill="currentColor"/>' },
      { c: '#10b981', s: '<polygon points="12,3 21,12 12,21 3,12" fill="currentColor"/>' },
      { c: '#f59e0b', s: '<circle cx="12" cy="12" r="8" fill="currentColor"/>' },
      { c: '#f97316', s: '<polygon points="12,3 21,19 3,19" fill="currentColor"/>' },
      { c: '#ef4444', s: '<path d="M12 20.5s-7.5-4.7-7.5-10A4.5 4.5 0 0 1 12 7.2a4.5 4.5 0 0 1 7.5 3.3c0 5.3-7.5 10-7.5 10z" fill="currentColor"/>' },
      { c: '#14b8a6', s: '<rect x="4" y="4" width="16" height="16" rx="4" fill="currentColor"/>' },
      { c: '#eab308', s: '<polygon points="13,2 4,14 11,14 10,22 20,10 13,10" fill="currentColor"/>' },
      { c: '#38bdf8', s: '<path d="M12 2.5C8 8 5.5 11.2 5.5 14.5a6.5 6.5 0 1 0 13 0C18.5 11.2 16 8 12 2.5z" fill="currentColor"/>' },
      { c: '#ec4899', s: '<path d="M12 3l3 6 6 3-6 3-3 6-3-6-6-3 6-3z" fill="currentColor"/>' },
      { c: '#22c55e', s: '<path d="M6 19L19 6M6 6l13 13" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>' }
    ];
    let cards = [], flipped = [], locked = false, moves = 0, streak = 0, matched = 0;

    function buildLevel() {
      clearTimers();
      const pairs = Math.min(10, 4 + Math.floor((level + 1) / 2));
      const cols = pairs > 8 ? 5 : 4;
      gridEl.className = cols === 5 ? 'grid grid-cols-5 gap-1.5' : 'grid grid-cols-4 gap-2';
      flipped = []; locked = false; moves = 0; streak = 0; matched = 0; score = 0;
      const chosen = SYMBOLS.slice(0, pairs);
      cards = [...chosen, ...chosen].map((sym, i) => ({ pk: i % pairs, sym, matched: false }));
      for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
      api.onScore(0); api.onGoal(`طابق ${pairs} أزواج — المستوى ${level}/10`);
      info.innerHTML = `<span class="text-[var(--muted-foreground)]">الحركات: <strong id="m-mv" class="text-[var(--foreground)]">0</strong></span><span class="text-[var(--muted-foreground)]">سلسلة: <strong id="m-st" class="text-[var(--success)]">0×</strong></span>`;
      overlay.hide();
      gridEl.innerHTML = '';
      cards.forEach((c, idx) => {
        const w = document.createElement('button');
        w.type = 'button';
        w.className = 'mem-card-wrap aspect-square w-full focus:outline-none';
        w.innerHTML = `<div class="mem-card-inner"><div class="mem-card-face bg-[var(--background)] border border-[var(--border)]"><span class="w-4 h-4 rounded-full border-2 border-[var(--muted-foreground)]/40"></span></div><div class="mem-card-face mem-card-front border border-[var(--card-border)]" style="background:${c.sym.c}22;color:${c.sym.c}"><svg width="${cols === 5 ? 22 : 28}" height="${cols === 5 ? 22 : 28}" viewBox="0 0 24 24">${c.sym.s}</svg></div></div>`;
        w.addEventListener('click', () => {
          if (locked || c.matched || flipped.some(f => f.idx === idx)) return;
          w.classList.add('flipped'); SFX.tap(); haptic(6);
          flipped.push({ idx, w, c });
          if (flipped.length === 2) {
            moves++;
            const mvEl = info.querySelector('#m-mv'), stEl = info.querySelector('#m-st');
            if (mvEl) mvEl.textContent = String(moves);
            const [a, b] = flipped;
            if (a.c.pk === b.c.pk) {
              a.c.matched = b.c.matched = true;
              a.w.classList.add('matched'); b.w.classList.add('matched');
              streak++; matched += 2; score += 50 + (streak - 1) * 25;
              if (stEl) stEl.textContent = `${streak}×`;
              api.onScore(score); SFX.score(); haptic(12); flipped = [];
              if (matched === cards.length) {
                const stars = moves <= pairs * 1.7 ? 3 : (moves <= pairs * 2.3 ? 2 : 1);
                SFX.win(); api.onLevelComplete(level, score, stars);
                overlay.show({ title: `ذاكرة حديدية! المستوى ${level}`, subtitle: `في ${moves} حركة`, scoreText: `النقاط: ${score}`, stars, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
              }
            } else {
              streak = 0; if (stEl) stEl.textContent = '0×';
              locked = true;
              later(() => { a.w.classList.remove('flipped'); b.w.classList.remove('flipped'); flipped = []; locked = false; }, 540);
            }
          }
        });
        gridEl.appendChild(w);
      });
    }
    buildLevel();
    return { restart: buildLevel, pause() { overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => { api.onPauseChange(false); overlay.hide(); } }); }, resume() { api.onPauseChange(false); overlay.hide(); }, onThemeChange() {}, destroy: clearTimers };
  });

  /* ===================================================================
   * ENGINE 15: SHOOTER (Space Invaders, Tank Ricochet, Fruit Slice, Orbit Shield, Balloons)
   * =================================================================== */
  registerEngine('shooter', function (container, api, cfg, level) {
    const MODE = cfg.mode || 'invaders'; // 'invaders' | 'tank' | 'slice' | 'orbit' | 'balloon'
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 370, 0.56, 445);
    const fx = createFX();
    const PAL = cfg.palette || ['#0f172a', '#1e293b', '#38bdf8', '#ef4444'];

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, lives = 3, hits = 0, goal = 10 + level * 3;
    let playerX = W / 2, targetX = W / 2, dragging = false, dragX0 = 0, px0 = W / 2;
    let bullets = [], enemies = [], walls = [], slashTrail = [], aimX = W / 2, aimY = H / 2, shieldAng = 0;
    let spawnT = 0.6, shotT = 0.25, shotsLeft = 8;

    function buildLevel() {
      fx.clear(); score = 0; lives = 3; hits = 0; elapsed = 0;
      bullets = []; enemies = []; walls = []; slashTrail = [];
      playerX = targetX = W / 2;
      spawnT = 0.5; shotT = 0.25;

      if (MODE === 'invaders') {
        const cols = 5, rows = Math.min(4, 2 + Math.floor(level / 3));
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          enemies.push({ x: 46 + c * ((W - 92) / (cols - 1)), y: 52 + r * 36, r: 12, vx: (42 + level * 6), hp: r === 0 && level >= 4 ? 2 : 1 });
        }
        goal = enemies.length;
        api.onGoal(`اقضِ على كل الغزاة (${goal})`);
      } else if (MODE === 'tank') {
        shotsLeft = 6 + Math.floor(level / 2);
        const count = Math.min(4, 1 + Math.floor((level + 1) / 3));
        for (let i = 0; i < count; i++) {
          enemies.push({ x: 56 + i * ((W - 112) / Math.max(1, count - 1)), y: 58 + (i % 2) * 34, r: 15, alive: true });
        }
        walls = [{ x: W * 0.2, y: H * 0.48, w: W * 0.6, h: 14 }];
        if (level >= 4) walls.push({ x: W * 0.35, y: H * 0.28, w: W * 0.3, h: 12 });
        goal = count;
        api.onGoal(`دمّر ${count} دبابات بارتداد القذائف!`);
      } else if (MODE === 'slice') {
        goal = 10 + level * 3;
        api.onGoal(`قطّع ${goal} فاكهة وتجنب القنابل!`);
      } else if (MODE === 'orbit') {
        goal = 12 + level * 4;
        api.onGoal(`صدّ ${goal} هجمة بالدرع الدائري`);
      } else {
        goal = 12 + level * 3;
        api.onGoal(`فرقع ${goal} بالون قبل هروبها`);
      }
      api.onScore(0);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function win(stars = 3) {
      running = false; SFX.win(); api.onLevelComplete(level, score, stars);
      overlay.show({ title: `انتصار! المستوى ${level}`, scoreText: `النقاط: ${score}`, stars, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
    }
    function lose() {
      running = false; SFX.gameover(); haptic(28); api.onGameOver(score);
      overlay.show({ title: 'انتهت الجولة!', scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
    }

    function update(dt) {
      elapsed += dt;
      fx.update(dt);

      if (MODE === 'invaders') {
        playerX += (targetX - playerX) * Math.min(1, dt * 14);
        shotT -= dt;
        if (shotT <= 0) { shotT = 0.26; bullets.push({ x: playerX, y: H - 46, vy: -410, friendly: true }); }
        let edgeHit = false;
        enemies.forEach(e => { e.x += e.vx * dt; if (e.x < 22 || e.x > W - 22) edgeHit = true; });
        if (edgeHit) enemies.forEach(e => { e.vx *= -1; e.y += 14; });
        if (Math.random() < (0.012 + level * 0.002) && enemies.length) {
          const shooter = enemies[Math.floor(Math.random() * enemies.length)];
          bullets.push({ x: shooter.x, y: shooter.y + 12, vy: 185 + level * 12, friendly: false });
        }
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i]; b.y += b.vy * dt;
          if (b.friendly) {
            let hit = false;
            for (let j = enemies.length - 1; j >= 0; j--) {
              if (Phys.dist(b.x, b.y, enemies[j].x, enemies[j].y) < enemies[j].r + 5) {
                enemies[j].hp--; hit = true;
                if (enemies[j].hp <= 0) {
                  fx.burst(enemies[j].x, enemies[j].y, PAL[3], 10);
                  enemies.splice(j, 1); score += 40; api.onScore(score); SFX.pop();
                }
                break;
              }
            }
            if (hit || b.y < 0) bullets.splice(i, 1);
          } else {
            if (Phys.dist(b.x, b.y, playerX, H - 36) < 18) {
              lives--; SFX.hit(); fx.shake(7); bullets.splice(i, 1);
              if (lives <= 0) { lose(); return; }
            } else if (b.y > H) bullets.splice(i, 1);
          }
        }
        if (enemies.some(e => e.y > H - 64)) { lose(); return; }
        if (enemies.length === 0) win(lives >= 3 ? 3 : 2);
      } else if (MODE === 'tank') {
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.x - 5 < 8 || b.x + 5 > W - 8) { b.vx *= -1; b.bounces--; SFX.bounce(); }
          if (b.y - 5 < 8 || b.y + 5 > H - 8) { b.vy *= -1; b.bounces--; SFX.bounce(); }
          walls.forEach(w => { if (Phys.resolveCircleRect(b, w, 1.0)) { b.bounces--; SFX.bounce(); } });
          for (const e of enemies) {
            if (e.alive && Phys.dist(b.x, b.y, e.x, e.y) < e.r + 6) {
              e.alive = false; b.bounces = -1; score += 150; api.onScore(score);
              SFX.explode(); fx.shake(6); fx.burst(e.x, e.y, '#f97316', 16);
            }
          }
          if (b.bounces < 0) bullets.splice(i, 1);
        }
        if (enemies.every(e => !e.alive)) { win(shotsLeft >= 2 ? 3 : 2); return; }
        if (shotsLeft <= 0 && bullets.length === 0) { lose(); return; }
      } else if (MODE === 'slice') {
        spawnT -= dt;
        if (spawnT <= 0) {
          const isBomb = Math.random() < Math.min(0.24, 0.1 + level * 0.015);
          const cols = ['#ef4444', '#f59e0b', '#22c55e', '#ec4899'];
          enemies.push({
            x: 42 + Math.random() * (W - 84), y: H + 16,
            vx: (Math.random() - 0.5) * 110, vy: -(430 + Math.random() * 110),
            r: isBomb ? 15 : 18, bomb: isBomb, color: isBomb ? '#1e293b' : cols[Math.floor(Math.random() * cols.length)], sliced: false
          });
          spawnT = Math.max(0.45, 0.95 - level * 0.04);
        }
        for (let i = enemies.length - 1; i >= 0; i--) {
          const f = enemies[i];
          f.vy += 490 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
          if (f.y > H + 40 && f.vy > 0) enemies.splice(i, 1);
        }
        slashTrail = slashTrail.filter(p => (p.life -= dt) > 0);
      } else if (MODE === 'orbit') {
        spawnT -= dt;
        if (spawnT <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const dist0 = Math.max(W, H) * 0.58;
          enemies.push({ x: W / 2 + Math.cos(ang) * dist0, y: H / 2 + Math.sin(ang) * dist0, ang, spd: 95 + level * 11, r: 8 });
          spawnT = Math.max(0.48, 1.1 - level * 0.055);
        }
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          const dx = W / 2 - e.x, dy = H / 2 - e.y, d = Math.hypot(dx, dy) || 1;
          e.x += (dx / d) * e.spd * dt; e.y += (dy / d) * e.spd * dt;
          if (d < 46 && d > 32) {
            const incomingAng = Math.atan2(e.y - H / 2, e.x - W / 2);
            let diff = incomingAng - shieldAng;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            if (Math.abs(diff) < 0.72) {
              hits++; score += 30; api.onScore(score); SFX.bounce(); haptic(8);
              fx.burst(e.x, e.y, PAL[2], 9); enemies.splice(i, 1);
              if (hits >= goal) { win(lives >= 3 ? 3 : 2); return; }
              continue;
            }
          }
          if (d < 20) {
            lives--; SFX.hit(); fx.shake(7); enemies.splice(i, 1);
            if (lives <= 0) { lose(); return; }
          }
        }
      } else {
        // Balloons sniper
        spawnT -= dt;
        if (spawnT <= 0) {
          const cols = ['#ef4444', '#f59e0b', '#10b981', '#38bdf8', '#ec4899'];
          enemies.push({ x: 30 + Math.random() * (W - 60), y: H + 20, r: 19, vy: -(78 + level * 9 + Math.random() * 40), vx: Math.sin(elapsed * 2) * 35, color: cols[Math.floor(Math.random() * cols.length)] });
          spawnT = Math.max(0.42, 0.92 - level * 0.045);
        }
        for (let i = enemies.length - 1; i >= 0; i--) {
          const b = enemies[i];
          b.y += b.vy * dt; b.x += Math.sin(elapsed * 3 + i) * 30 * dt;
          if (b.y < -25) {
            enemies.splice(i, 1); lives--; SFX.hit();
            if (lives <= 0) { lose(); return; }
          }
        }
      }
    }

    function draw() {
      fx.beginShake(ctx);
      const grd = ctx.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, PAL[0]); grd.addColorStop(1, PAL[1]);
      ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);

      if (MODE === 'invaders') {
        enemies.forEach(e => { ctx.fillStyle = e.hp > 1 ? '#f59e0b' : PAL[3]; ctx.beginPath(); ctx.roundRect(e.x - 13, e.y - 9, 26, 18, 5); ctx.fill(); });
        bullets.forEach(b => { ctx.fillStyle = b.friendly ? '#fbbf24' : '#fb7185'; ctx.fillRect(b.x - 2, b.y - 6, 4, 12); });
        ctx.fillStyle = PAL[2]; ctx.beginPath(); ctx.moveTo(playerX, H - 48); ctx.lineTo(playerX + 16, H - 24); ctx.lineTo(playerX - 16, H - 24); ctx.closePath(); ctx.fill();
      } else if (MODE === 'tank') {
        walls.forEach(w => { ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.roundRect(w.x, w.y, w.w, w.h, 4); ctx.fill(); });
        enemies.forEach(e => { if (e.alive) { ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill(); } });
        if (dragging) {
          ctx.strokeStyle = '#fbbf24'; ctx.setLineDash([5, 5]); ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(W / 2, H - 32); ctx.lineTo(aimX, aimY); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.fillStyle = PAL[2]; ctx.beginPath(); ctx.arc(W / 2, H - 32, 15, 0, Math.PI * 2); ctx.fill();
        bullets.forEach(b => { ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, Math.PI * 2); ctx.fill(); });
      } else if (MODE === 'slice') {
        enemies.forEach(f => {
          ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
          if (f.bomb) { ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.5; ctx.stroke(); }
        });
        if (slashTrail.length > 1) {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
          ctx.beginPath();
          slashTrail.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
          ctx.stroke();
        }
      } else if (MODE === 'orbit') {
        ctx.fillStyle = PAL[2]; ctx.beginPath(); ctx.arc(W / 2, H / 2, 18, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(W / 2, H / 2, 39, shieldAng - 0.65, shieldAng + 0.65); ctx.stroke();
        enemies.forEach(e => { ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2); ctx.fill(); });
      } else {
        enemies.forEach(b => {
          ctx.fillStyle = b.color; ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r * 0.85, b.r, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(b.x, b.y + b.r); ctx.lineTo(b.x, b.y + b.r + 14); ctx.stroke();
        });
      }

      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px Tajawal, system-ui';
      ctx.textAlign = 'left'; ctx.fillText(MODE === 'tank' ? `القذائف: ${shotsLeft}` : `${hits}/${goal}`, 12, 22);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fb7185'; ctx.fillText('♥'.repeat(lives), W - 12, 22);
      fx.draw(ctx); fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
      update(dt); if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function toC(e) { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }
    function sliceAt(x, y) {
      slashTrail.push({ x, y, life: 0.16 });
      for (let i = enemies.length - 1; i >= 0; i--) {
        const f = enemies[i];
        if (Phys.dist(x, y, f.x, f.y) < f.r + 14) {
          if (f.bomb) {
            lives--; SFX.explode(); fx.shake(9); fx.burst(f.x, f.y, '#ef4444', 18); enemies.splice(i, 1);
            if (lives <= 0) { lose(); return; }
          } else {
            hits++; score += 30; api.onScore(score); SFX.slice(); haptic(8);
            fx.burst(f.x, f.y, f.color, 12); fx.popup(f.x, f.y, '+30', '#fbbf24');
            enemies.splice(i, 1);
            if (hits >= goal) { win(lives >= 3 ? 3 : 2); return; }
          }
        }
      }
    }
    const onD = e => {
      if (e.target.closest('button') || !running || paused) return;
      const p = toC(e); dragging = true; dragX0 = p.x; px0 = playerX; aimX = p.x; aimY = p.y;
      if (MODE === 'slice') sliceAt(p.x, p.y);
      if (MODE === 'orbit') shieldAng = Math.atan2(p.y - H / 2, p.x - W / 2);
      if (MODE === 'balloon') {
        for (let i = enemies.length - 1; i >= 0; i--) {
          if (Phys.dist(p.x, p.y, enemies[i].x, enemies[i].y) < enemies[i].r + 12) {
            hits++; score += 25; api.onScore(score); SFX.pop(); haptic(8);
            fx.burst(enemies[i].x, enemies[i].y, enemies[i].color, 10); enemies.splice(i, 1);
            if (hits >= goal) win(lives >= 3 ? 3 : 2);
            break;
          }
        }
      }
    };
    const onM = e => {
      if (!dragging) return;
      const p = toC(e); aimX = p.x; aimY = p.y;
      if (MODE === 'invaders') targetX = Phys.clamp(px0 + (p.x - dragX0), 22, W - 22);
      if (MODE === 'slice') sliceAt(p.x, p.y);
      if (MODE === 'orbit') shieldAng = Math.atan2(p.y - H / 2, p.x - W / 2);
    };
    const onU = () => {
      if (!dragging) return; dragging = false;
      if (MODE === 'tank' && shotsLeft > 0) {
        shotsLeft--;
        const dx = aimX - W / 2, dy = aimY - (H - 32), d = Math.hypot(dx, dy) || 1;
        bullets.push({ x: W / 2, y: H - 32, vx: (dx / d) * 380, vy: (dy / d) * 380, r: 5, bounces: 3 });
        SFX.shoot(); haptic(10);
      }
    };
    frame.addEventListener('pointerdown', onD); window.addEventListener('pointermove', onM); window.addEventListener('pointerup', onU);
    buildLevel();
    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); }
    };
  });

  /* ===================================================================
   * ENGINE 16: REFLEX & SPATIAL BRAIN (Pipes, Physics Maze, Lights, Slide, Lock, Ice Slide)
   * =================================================================== */
  registerEngine('reflex', function (container, api, cfg, level) {
    const MODE = cfg.mode || 'lock'; // 'lock' | 'maze' | 'pipes' | 'lights' | 'slide' | 'ice'
    const PAL = cfg.palette || ['#0f172a', '#1e293b', '#38bdf8', '#f59e0b'];

    if (MODE === 'lock') {
      // ORBITAL POP-THE-LOCK TIMING
      const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 350, 0.54, 420);
      const fx = createFX();
      let raf = 0, running = true, paused = false, lastTs = 0;
      let ang = 0, dir = 1, targetAng = 1.4, hits = 0, goal = 5 + level * 2, score = 0;

      function pickTarget() { targetAng = (ang + dir * (1.2 + Math.random() * 2.8) + Math.PI * 4) % (Math.PI * 2); }
      function buildLevel() {
        fx.clear(); ang = 0; dir = 1; hits = 0; score = 0; pickTarget();
        api.onScore(0); api.onGoal(`افتح القفل ${goal} مرات — المستوى ${level}/10`);
        running = true; paused = false; overlay.hide();
        lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      }
      function tap() {
        if (!running || paused) return;
        let diff = (ang - targetAng + Math.PI * 3) % (Math.PI * 2) - Math.PI;
        if (Math.abs(diff) < Math.max(0.24, 0.42 - level * 0.015)) {
          hits++; score += 50; api.onScore(score); dir *= -1; pickTarget();
          SFX.score(); haptic(10); fx.burst(W / 2, H / 2, '#10b981', 12);
          if (hits >= goal) {
            running = false; SFX.win(); api.onLevelComplete(level, score, 3);
            overlay.show({ title: `فُتح القفل! المستوى ${level}`, scoreText: `النقاط: ${score}`, stars: 3, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
          }
        } else {
          running = false; SFX.gameover(); haptic(28); api.onGameOver(score);
          overlay.show({ title: 'توقيت خاطئ!', scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
        }
      }
      function draw() {
        ctx.fillStyle = PAL[0]; ctx.fillRect(0, 0, W, H);
        const cx = W / 2, cy = H / 2, R = 96;
        ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 18;
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
        // Target zone
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 18;
        ctx.beginPath(); ctx.arc(cx, cy, R, targetAng - 0.22, targetAng + 0.22); ctx.stroke();
        // Moving marker
        const mx = cx + Math.cos(ang) * R, my = cy + Math.sin(ang) * R;
        ctx.fillStyle = PAL[2]; ctx.beginPath(); ctx.arc(mx, my, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px system-ui'; ctx.textAlign = 'center';
        ctx.fillText(String(goal - hits), cx, cy + 12);
        fx.draw(ctx);
      }
      function loop(ts) {
        if (!running || paused) return;
        const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
        fx.update(dt);
        ang = (ang + dir * (2.0 + level * 0.22) * dt + Math.PI * 2) % (Math.PI * 2);
        draw(); raf = requestAnimationFrame(loop);
      }
      const onD = e => { if (e.target.closest('button')) return; tap(); };
      const onK = e => { if (e.code === 'Space') { e.preventDefault(); tap(); } };
      frame.addEventListener('pointerdown', onD); window.addEventListener('keydown', onK);
      buildLevel();
      return {
        restart: buildLevel,
        pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
        resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
        onThemeChange: draw,
        destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onD); window.removeEventListener('keydown', onK); }
      };
    }

    if (MODE === 'maze') {
      // PHYSICS ROLLING BALL MAZE
      const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 350, 0.56, 420);
      const fx = createFX();
      let raf = 0, running = true, paused = false, lastTs = 0;
      let ball = { x: 32, y: 32, vx: 0, vy: 0, r: 10 }, goalPos = { x: W - 32, y: H - 32 }, walls = [], dragging = false, ptr = { x: 32, y: 32 }, score = 500;

      function buildLevel() {
        fx.clear(); score = 500 + level * 50;
        ball = { x: 32, y: 32, vx: 0, vy: 0, r: 10 };
        goalPos = { x: W - 32, y: H - 32 };
        const rng = mulberry32(hashStr(cfg.id + '_L' + level));
        walls = [];
        const rows = Math.min(5, 2 + Math.floor(level / 2));
        for (let r = 0; r < rows; r++) {
          const wy = 74 + r * ((H - 130) / rows);
          const gapX = 40 + rng() * (W - 110);
          walls.push({ x: 8, y: wy, w: gapX - 8, h: 12 });
          walls.push({ x: gapX + 52, y: wy, w: W - (gapX + 60), h: 12 });
        }
        api.onScore(score); api.onGoal(`وجّه الكرة إلى العلم — المستوى ${level}/10`);
        running = true; paused = false; overlay.hide();
        lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      }
      function update(dt) {
        fx.update(dt);
        score = Math.max(100, score - dt * 10);
        api.onScore(Math.floor(score));
        if (dragging) {
          const dx = ptr.x - ball.x, dy = ptr.y - ball.y;
          ball.vx += Phys.clamp(dx * 5, -360, 360) * dt;
          ball.vy += Phys.clamp(dy * 5, -360, 360) * dt;
        }
        ball.vx *= Math.pow(0.92, dt * 60); ball.vy *= Math.pow(0.92, dt * 60);
        ball.x += ball.vx * dt; ball.y += ball.vy * dt;
        if (ball.x - ball.r < 8) { ball.x = 8 + ball.r; ball.vx *= -0.6; }
        if (ball.x + ball.r > W - 8) { ball.x = W - 8 - ball.r; ball.vx *= -0.6; }
        if (ball.y - ball.r < 8) { ball.y = 8 + ball.r; ball.vy *= -0.6; }
        if (ball.y + ball.r > H - 8) { ball.y = H - 8 - ball.r; ball.vy *= -0.6; }
        walls.forEach(w => { if (Phys.resolveCircleRect(ball, w, 0.55)) SFX.tap(); });
        if (Phys.dist(ball.x, ball.y, goalPos.x, goalPos.y) < 22) {
          running = false; SFX.win(); const s = Math.floor(score); api.onLevelComplete(level, s, 3);
          overlay.show({ title: `خرجت من المتاهة! المستوى ${level}`, scoreText: `النقاط: ${s}`, stars: 3, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
        }
      }
      function draw() {
        ctx.fillStyle = PAL[0]; ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#10b981'; ctx.beginPath(); ctx.arc(goalPos.x, goalPos.y, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = PAL[1];
        walls.forEach(w => { ctx.beginPath(); ctx.roundRect(w.x, w.y, w.w, w.h, 5); ctx.fill(); });
        ctx.fillStyle = PAL[2]; ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
        fx.draw(ctx);
      }
      function loop(ts) {
        if (!running || paused) return;
        const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
        update(dt); if (running) { draw(); raf = requestAnimationFrame(loop); }
      }
      function toC(e) { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }
      const onD = e => { if (e.target.closest('button')) return; dragging = true; ptr = toC(e); };
      const onM = e => { if (dragging) ptr = toC(e); };
      const onU = () => { dragging = false; };
      frame.addEventListener('pointerdown', onD); window.addEventListener('pointermove', onM); window.addEventListener('pointerup', onU);
      buildLevel();
      return {
        restart: buildLevel,
        pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
        resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
        onThemeChange: draw,
        destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); }
      };
    }

    // Grid Logic Puzzles: Lights Out, Sliding Puzzle, Pipes Connect, Ice Slide
    const N = MODE === 'slide' ? (level >= 6 ? 4 : 3) : 5;
    const wrapper = document.createElement('div');
    wrapper.className = 'w-full max-w-[330px] space-y-2.5';
    const boardWrap = document.createElement('div');
    boardWrap.className = 'relative p-2.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] game-stage-surface';
    const gridEl = document.createElement('div');
    gridEl.className = `grid gap-2 aspect-square`;
    gridEl.style.gridTemplateColumns = `repeat(${N}, minmax(0, 1fr))`;
    boardWrap.appendChild(gridEl);
    const overlay = createOverlay(boardWrap);
    wrapper.appendChild(boardWrap);
    container.appendChild(wrapper);

    let cells = [], moves = 0, score = 0, px = 0, py = 0, gx = N - 1, gy = N - 1;

    function winGrid() {
      score = Math.max(120, 420 - moves * 10 + level * 35);
      api.onScore(score); SFX.win(); api.onLevelComplete(level, score, moves <= 12 ? 3 : 2);
      overlay.show({ title: `حلّ ذكي! المستوى ${level}`, subtitle: `في ${moves} حركة`, scoreText: `النقاط: ${score}`, stars: moves <= 12 ? 3 : 2, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
    }

    function renderGrid() {
      gridEl.innerHTML = '';
      if (MODE === 'lights') {
        for (let i = 0; i < N * N; i++) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-tactile rounded-xl border border-[var(--border)]';
          b.style.background = cells[i] ? '#fbbf24' : 'var(--background)';
          b.addEventListener('click', () => {
            const r = Math.floor(i / N), c = i % N;
            [[0,0],[1,0],[-1,0],[0,1],[0,-1]].forEach(([dr, dc]) => {
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < N && nc >= 0 && nc < N) cells[nr * N + nc] ^= 1;
            });
            moves++; SFX.tap(); renderGrid();
            if (cells.every(v => v === 0)) winGrid();
          });
          gridEl.appendChild(b);
        }
      } else if (MODE === 'slide') {
        cells.forEach((v, idx) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-tactile rounded-xl font-extrabold text-xl border border-[var(--border)]';
          b.style.background = v === 0 ? 'var(--background)' : PAL[2];
          b.style.color = '#ffffff';
          b.textContent = v === 0 ? '' : String(v);
          b.addEventListener('click', () => {
            const z = cells.indexOf(0);
            const r1 = Math.floor(idx / N), c1 = idx % N, r2 = Math.floor(z / N), c2 = z % N;
            if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
            [cells[idx], cells[z]] = [cells[z], cells[idx]];
            moves++; SFX.tap(); renderGrid();
            if (cells.every((val, i) => val === (i === N * N - 1 ? 0 : i + 1))) winGrid();
          });
          gridEl.appendChild(b);
        });
      } else if (MODE === 'pipes') {
        cells.forEach((tile) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn-tactile rounded-xl border border-[var(--border)] flex items-center justify-center overflow-hidden';
          b.style.background = tile.onPath ? '#0f172a' : 'var(--background)';
          if (tile.onPath) {
            const aligned = (tile.rot % tile.mod) === (tile.solvedRot % tile.mod);
            const pathSvg = tile.shape === 'I'
              ? '<line x1="12" y1="0" x2="12" y2="24" stroke="currentColor" stroke-width="6"/>'
              : '<path d="M12 0 V12 H24" fill="none" stroke="currentColor" stroke-width="6"/>';
            b.innerHTML = `<svg width="100%" height="100%" viewBox="0 0 24 24" style="transform:rotate(${tile.rot * 90}deg);color:${aligned ? '#38bdf8' : '#64748b'};transition:transform 140ms">${pathSvg}</svg>`;
            b.addEventListener('click', () => {
              tile.rot = (tile.rot + 1) % 4; moves++; SFX.tap(); renderGrid();
              if (cells.every(t => !t.onPath || (t.rot % t.mod) === (t.solvedRot % t.mod))) winGrid();
            });
          }
          gridEl.appendChild(b);
        });
      } else {
        // Ice Slide Penguin
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
          const cell = document.createElement('div');
          const rock = cells[r * N + c] === 1;
          const isPlayer = r === py && c === px;
          const isGoal = r === gy && c === gx;
          cell.className = 'rounded-xl flex items-center justify-center font-bold text-lg border border-[var(--border)]';
          cell.style.background = rock ? '#475569' : (isGoal ? '#10b981' : '#e0f2fe22');
          cell.textContent = isPlayer ? '●' : (isGoal ? '★' : '');
          if (isPlayer) cell.style.color = '#38bdf8';
          gridEl.appendChild(cell);
        }
      }
    }

    function slideIce(dx, dy) {
      if (MODE !== 'ice') return;
      let moved = false;
      while (true) {
        const nx = px + dx, ny = py + dy;
        if (nx < 0 || nx >= N || ny < 0 || ny >= N || cells[ny * N + nx] === 1) break;
        px = nx; py = ny; moved = true;
        if (px === gx && py === gy) break;
      }
      if (!moved) return;
      moves++; SFX.tap(); renderGrid();
      if (px === gx && py === gy) winGrid();
    }

    function buildLevel() {
      moves = 0; score = 0;
      const rng = mulberry32(hashStr(cfg.id + '_L' + level));
      if (MODE === 'lights') {
        cells = Array(N * N).fill(0);
        const clicks = Math.min(8, 2 + level);
        for (let k = 0; k < clicks; k++) {
          const i = Math.floor(rng() * N * N), r = Math.floor(i / N), c = i % N;
          [[0,0],[1,0],[-1,0],[0,1],[0,-1]].forEach(([dr, dc]) => { const nr = r + dr, nc = c + dc; if (nr >= 0 && nr < N && nc >= 0 && nc < N) cells[nr * N + nc] ^= 1; });
        }
        api.onGoal(`أطفئ كل الأنوار — المستوى ${level}/10`);
      } else if (MODE === 'slide') {
        cells = Array.from({ length: N * N }, (_, i) => (i === N * N - 1 ? 0 : i + 1));
        for (let k = 0; k < 12 + level * 6; k++) {
          const z = cells.indexOf(0), r = Math.floor(z / N), c = z % N;
          const opts = [];
          if (r > 0) opts.push(z - N); if (r < N - 1) opts.push(z + N); if (c > 0) opts.push(z - 1); if (c < N - 1) opts.push(z + 1);
          const pick = opts[Math.floor(rng() * opts.length)];
          [cells[z], cells[pick]] = [cells[pick], cells[z]];
        }
        api.onGoal(`رتّب الأرقام 1..${N * N - 1}`);
      } else if (MODE === 'pipes') {
        cells = Array.from({ length: N * N }, () => ({ onPath: false, shape: 'I', rot: 0, solvedRot: 0, mod: 2 }));
        // Continuous visually-connected path (0,0)->(0,2)->(2,2)->(2,3)->(4,3)->(4,4)
        // L shape at rot=0 connects Up+Right; rot=1 Right+Down; rot=2 Down+Left; rot=3 Left+Up
        const pathSpec = [
          { idx: 0, shape: 'I', solvedRot: 1, mod: 2 },
          { idx: 1, shape: 'I', solvedRot: 1, mod: 2 },
          { idx: 2, shape: 'L', solvedRot: 2, mod: 4 },
          { idx: 7, shape: 'I', solvedRot: 0, mod: 2 },
          { idx: 12, shape: 'L', solvedRot: 0, mod: 4 },
          { idx: 13, shape: 'L', solvedRot: 2, mod: 4 },
          { idx: 18, shape: 'I', solvedRot: 0, mod: 2 },
          { idx: 23, shape: 'L', solvedRot: 0, mod: 4 },
          { idx: 24, shape: 'I', solvedRot: 1, mod: 2 }
        ];
        pathSpec.forEach(s => {
          const scramble = 1 + Math.floor(rng() * (s.mod === 2 ? 1 : 3));
          cells[s.idx] = { onPath: true, shape: s.shape, solvedRot: s.solvedRot, rot: (s.solvedRot + scramble) % 4, mod: s.mod };
        });
        api.onGoal(`دوّر الأنابيب لتوصيل الماء — المستوى ${level}/10`);
      } else {
        cells = Array(N * N).fill(0);
        px = 0; py = 0; gx = N - 1; gy = N - 1;
        // Guaranteed solvable rock layout
        cells[0 * N + 3] = 1;
        cells[2 * N + 2] = 1;
        cells[4 * N + 1] = 1;
        if (level >= 3) cells[1 * N + 0] = 1;
        api.onGoal(`اسحب للانزلاق والوصول للنجمة ★`);
      }
      api.onScore(0); overlay.hide(); renderGrid();
    }

    let sx = 0, sy = 0, swiping = false;
    const onD = e => { if (MODE !== 'ice') return; swiping = true; sx = e.clientX; sy = e.clientY; };
    const onU = e => {
      if (!swiping || MODE !== 'ice') return; swiping = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      if (Math.abs(dx) > Math.abs(dy)) slideIce(dx > 0 ? 1 : -1, 0); else slideIce(0, dy > 0 ? 1 : -1);
    };
    const onK = e => {
      if (MODE !== 'ice') return;
      const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
      if (m[e.key]) { e.preventDefault(); slideIce(m[e.key][0], m[e.key][1]); }
    };
    boardWrap.addEventListener('pointerdown', onD); window.addEventListener('pointerup', onU); window.addEventListener('keydown', onK);
    buildLevel();
    return {
      restart: buildLevel,
      pause() { overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => { api.onPauseChange(false); overlay.hide(); } }); },
      resume() { api.onPauseChange(false); overlay.hide(); },
      onThemeChange: renderGrid,
      destroy() { boardWrap.removeEventListener('pointerdown', onD); window.removeEventListener('pointerup', onU); window.removeEventListener('keydown', onK); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
