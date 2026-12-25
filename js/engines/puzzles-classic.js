/* =====================================================================
 * Puzzles & Classic Engines: Snake/Slither, 2048/Suika Merge, Match/Bubble/Tetris
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, mulberry32, hashStr, Phys, createFX, getCanvasTheme, makeCanvasStage, createOverlay, registerEngine } = global.YallaCore;

  /* ===================================================================
   * ENGINE 10: SNAKE (Grid Mazes / Portals / Wrap) & 360° SLITHER
   * =================================================================== */
  registerEngine('snake', function (container, api, cfg, level) {
    const MODE = cfg.mode || 'grid'; // 'grid' | 'slither'
    const PAL = cfg.palette || ['#0c1f1a', '#064e3b', '#10b981', '#fb7185'];
    const GOAL_APPLES = 6 + level * 2;

    if (MODE === 'slither') {
      const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 370, 0.56, 440);
      const fx = createFX();
      let raf = 0, running = true, paused = false, lastTs = 0;
      let score = 0, eaten = 0, goal = 14 + level * 4;
      let head = { x: W / 2, y: H / 2, ang: 0 };
      let trail = [], orbs = [], foes = [];
      let pointer = { active: false, x: W / 2 + 50, y: H / 2 };

      function buildLevel() {
        fx.clear(); score = 0; eaten = 0;
        head = { x: W / 2, y: H / 2, ang: 0 };
        trail = Array.from({ length: 18 }, (_, i) => ({ x: W / 2 - i * 4, y: H / 2 }));
        orbs = Array.from({ length: 14 }, () => ({ x: 24 + Math.random() * (W - 48), y: 24 + Math.random() * (H - 48), r: 6, color: '#fbbf24' }));
        foes = Array.from({ length: Math.min(4, 1 + Math.floor(level / 3)) }, (_, i) => ({
          x: i % 2 === 0 ? 30 : W - 30, y: 40 + i * 70, ang: Math.random() * 6.28, r: 10
        }));
        api.onScore(0);
        api.onGoal(`اجمع ${goal} كرة طاقة — المستوى ${level}/10`);
        running = true; paused = false; overlay.hide();
        lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      }

      function update(dt) {
        fx.update(dt);
        if (pointer.active) {
          const targetAng = Math.atan2(pointer.y - head.y, pointer.x - head.x);
          let diff = targetAng - head.ang;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          head.ang += Phys.clamp(diff, -5.5 * dt, 5.5 * dt);
        }
        const spd = 125 + level * 6;
        head.x = (head.x + Math.cos(head.ang) * spd * dt + W) % W;
        head.y = (head.y + Math.sin(head.ang) * spd * dt + H) % H;
        trail.unshift({ x: head.x, y: head.y });
        const maxLen = 18 + eaten * 3;
        while (trail.length > maxLen) trail.pop();

        for (let i = orbs.length - 1; i >= 0; i--) {
          if (Phys.dist(head.x, head.y, orbs[i].x, orbs[i].y) < 17) {
            fx.burst(orbs[i].x, orbs[i].y, '#fbbf24', 7);
            SFX.score(); haptic(8);
            eaten++; score += 20; api.onScore(score);
            orbs[i] = { x: 24 + Math.random() * (W - 48), y: 24 + Math.random() * (H - 48), r: 6, color: '#fbbf24' };
            if (eaten >= goal) {
              running = false; SFX.win(); api.onLevelComplete(level, score, 3);
              overlay.show({ title: `رائع! المستوى ${level}`, scoreText: `النقاط: ${score}`, stars: 3, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
              return;
            }
          }
        }

        for (const f of foes) {
          f.ang += (Math.random() - 0.5) * 2.5 * dt;
          f.x += Math.cos(f.ang) * (75 + level * 6) * dt;
          f.y += Math.sin(f.ang) * (75 + level * 6) * dt;
          if (f.x < 16 || f.x > W - 16) f.ang = Math.PI - f.ang;
          if (f.y < 16 || f.y > H - 16) f.ang = -f.ang;
          if (Phys.dist(head.x, head.y, f.x, f.y) < 18) {
            running = false; SFX.gameover(); api.onGameOver(score);
            overlay.show({ title: 'اصطدام!', scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
            return;
          }
        }
      }

      function draw() {
        ctx.fillStyle = PAL[0]; ctx.fillRect(0, 0, W, H);
        orbs.forEach(o => { ctx.fillStyle = o.color; ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill(); });
        foes.forEach(f => { ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill(); });
        for (let i = trail.length - 1; i >= 0; i--) {
          ctx.fillStyle = i === 0 ? '#ffffff' : (i % 2 === 0 ? PAL[2] : '#059669');
          ctx.beginPath(); ctx.arc(trail[i].x, trail[i].y, i === 0 ? 9.5 : 7.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px Tajawal, system-ui'; ctx.textAlign = 'left';
        ctx.fillText(`الطاقة: ${eaten}/${goal}`, 12, 22);
        fx.draw(ctx);
      }

      function loop(ts) {
        if (!running || paused) return;
        const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
        update(dt); if (running) { draw(); raf = requestAnimationFrame(loop); }
      }
      function toC(e) { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }
      const onD = e => { if (e.target.closest('button')) return; const p = toC(e); pointer = { active: true, x: p.x, y: p.y }; };
      const onM = e => { if (!pointer.active) return; const p = toC(e); pointer.x = p.x; pointer.y = p.y; };
      const onU = () => { pointer.active = false; };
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

    // Grid Snake (Classic / Maze / Portals)
    const GRID = 16;
    const size = Math.min(336, Math.max(272, Math.floor((container.clientWidth || 320) / GRID) * GRID));
    const cell = size / GRID;
    const wrap = document.createElement('div');
    wrap.className = 'w-full flex flex-col items-center gap-2';
    const frame = document.createElement('div');
    frame.className = 'relative rounded-2xl overflow-hidden border border-[var(--border)] game-stage-surface';
    frame.style.width = size + 'px'; frame.style.height = size + 'px';
    const canvas = document.createElement('canvas');
    const ctx = global.YallaCore.setupHiDPICanvas(canvas, size, size);
    frame.appendChild(canvas);
    const overlay = createOverlay(frame);
    wrap.appendChild(frame);

    const dpad = document.createElement('div');
    dpad.dir = 'rtl';
    dpad.className = 'grid grid-cols-3 gap-1.5 w-40 select-none';
    dpad.innerHTML = `
      <div></div><button type="button" data-d="up" class="btn-tactile h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]">▲</button><div></div>
      <button type="button" data-d="right" class="btn-tactile h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]">▶</button>
      <button type="button" data-d="down" class="btn-tactile h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]">▼</button>
      <button type="button" data-d="left" class="btn-tactile h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]">◀</button>
    `;
    wrap.appendChild(dpad);
    container.appendChild(wrap);

    const fx = createFX();
    let snake = [], dir = { x: 1, y: 0 }, nextDirs = [], walls = [], portals = [], food = { x: 10, y: 8 }, bonus = null;
    let score = 0, eaten = 0, running = true, paused = false, timer = 0, stepMs = 148, raf = 0, lastTs = 0;

    function randFree() {
      const used = new Set([...snake, ...walls, ...portals].map(c => `${c.x},${c.y}`));
      const free = [];
      for (let x = 0; x < GRID; x++) for (let y = 0; y < GRID; y++) if (!used.has(`${x},${y}`)) free.push({ x, y });
      return free[Math.floor(Math.random() * free.length)] || { x: 8, y: 8 };
    }

    function queue(nx, ny) {
      const last = nextDirs.length ? nextDirs[nextDirs.length - 1] : dir;
      if (last.x + nx === 0 && last.y + ny === 0) return;
      if (last.x === nx && last.y === ny) return;
      if (nextDirs.length < 2) nextDirs.push({ x: nx, y: ny });
    }

    function buildLevel() {
      fx.clear();
      snake = [{ x: 5, y: 8 }, { x: 4, y: 8 }, { x: 3, y: 8 }];
      dir = { x: 1, y: 0 }; nextDirs = [];
      walls = []; portals = [];
      if (cfg.maze) {
        const bar = Math.min(7, 3 + Math.floor(level / 2));
        for (let k = 0; k < bar; k++) {
          walls.push({ x: 8, y: 2 + k });
          if (level >= 3) walls.push({ x: 4 + k, y: 12 });
        }
      }
      if (cfg.portals) portals = [{ x: 3, y: 3 }, { x: 12, y: 12 }];
      food = randFree(); bonus = null;
      score = 0; eaten = 0; timer = 0;
      stepMs = Math.max(95, 154 - level * 5);
      api.onScore(0);
      api.onGoal(`كل ${GOAL_APPLES} تفاحات — المستوى ${level}/10`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function step() {
      if (nextDirs.length) dir = nextDirs.shift();
      let nx = (snake[0].x + dir.x + GRID) % GRID;
      let ny = (snake[0].y + dir.y + GRID) % GRID;

      if (portals.length === 2) {
        if (nx === portals[0].x && ny === portals[0].y) { nx = (portals[1].x + dir.x + GRID) % GRID; ny = (portals[1].y + dir.y + GRID) % GRID; SFX.powerup(); }
        else if (nx === portals[1].x && ny === portals[1].y) { nx = (portals[0].x + dir.x + GRID) % GRID; ny = (portals[0].y + dir.y + GRID) % GRID; SFX.powerup(); }
      }

      if (walls.some(w => w.x === nx && w.y === ny) || snake.some((s, i) => i < snake.length - 1 && s.x === nx && s.y === ny)) {
        running = false; SFX.gameover(); haptic(28); api.onGameOver(score);
        overlay.show({ title: 'انتهت الجولة!', scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
        return;
      }

      snake.unshift({ x: nx, y: ny });
      if (nx === food.x && ny === food.y) {
        eaten++; score += 15;
        SFX.score(); haptic(8);
        fx.burst(nx * cell + cell / 2, ny * cell + cell / 2, PAL[3], 8);
        food = randFree();
        if (!bonus && eaten % 4 === 0) bonus = { ...randFree(), ttl: 7500, maxTtl: 7500 };
        if (eaten >= GOAL_APPLES) {
          running = false; SFX.win(); api.onLevelComplete(level, score, 3);
          overlay.show({ title: `أحسنت! المستوى ${level}`, scoreText: `النقاط: ${score}`, stars: 3, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
          return;
        }
      } else if (bonus && nx === bonus.x && ny === bonus.y) {
        score += 40; SFX.powerup(); fx.burst(nx * cell + cell / 2, ny * cell + cell / 2, '#fbbf24', 12); bonus = null;
      } else {
        snake.pop();
      }
      api.onScore(score);
    }

    function draw() {
      const t = getCanvasTheme();
      ctx.fillStyle = PAL[0]; ctx.fillRect(0, 0, size, size);
      walls.forEach(w => { ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.roundRect(w.x * cell + 1, w.y * cell + 1, cell - 2, cell - 2, 4); ctx.fill(); });
      portals.forEach((p, i) => { ctx.strokeStyle = i === 0 ? '#38bdf8' : '#f59e0b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x * cell + cell / 2, p.y * cell + cell / 2, cell * 0.42, 0, Math.PI * 2); ctx.stroke(); });
      ctx.fillStyle = PAL[3]; ctx.beginPath(); ctx.arc(food.x * cell + cell / 2, food.y * cell + cell / 2, cell * 0.36, 0, Math.PI * 2); ctx.fill();
      if (bonus) {
        const bx = bonus.x * cell + cell / 2, by = bonus.y * cell + cell / 2;
        ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(bx, by, cell * 0.34, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx, by, cell * 0.48, -1.57, -1.57 + 6.28 * (bonus.ttl / bonus.maxTtl)); ctx.stroke();
      }
      snake.forEach((s, i) => {
        ctx.fillStyle = i === 0 ? '#ffffff' : (i % 2 === 0 ? PAL[2] : PAL[1]);
        ctx.beginPath(); ctx.roundRect(s.x * cell + 2, s.y * cell + 2, cell - 4, cell - 4, 5); ctx.fill();
      });
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = 'bold 11px Tajawal, system-ui'; ctx.textAlign = 'left';
      ctx.fillText(`${eaten}/${GOAL_APPLES}`, 8, 16);
      fx.draw(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dtMs = Math.min(60, ts - lastTs); lastTs = ts;
      fx.update(dtMs / 1000);
      timer += dtMs;
      if (bonus) { bonus.ttl -= dtMs; if (bonus.ttl <= 0) bonus = null; }
      if (timer >= stepMs) { timer -= stepMs; step(); }
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    let sx = 0, sy = 0, swiping = false;
    const onD = e => { if (e.target.closest('button')) return; swiping = true; sx = e.clientX; sy = e.clientY; };
    const onU = e => {
      if (!swiping) return; swiping = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
      if (Math.abs(dx) > Math.abs(dy)) queue(dx > 0 ? 1 : -1, 0); else queue(0, dy > 0 ? 1 : -1);
    };
    const onK = e => {
      const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
      if (m[e.key]) { e.preventDefault(); queue(m[e.key][0], m[e.key][1]); }
    };
    const dm = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    dpad.querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); const v = dm[b.dataset.d]; queue(v[0], v[1]); haptic(6); }));
    frame.addEventListener('pointerdown', onD); window.addEventListener('pointerup', onU); window.addEventListener('keydown', onK);
    buildLevel();
    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onD); window.removeEventListener('pointerup', onU); window.removeEventListener('keydown', onK); }
    };
  });

  /* ===================================================================
   * ENGINE 12: MERGE (2048, Column Drop-Merge, Real 2D Physics Suika Fruit)
   * =================================================================== */
  registerEngine('merge', function (container, api, cfg, level) {
    const MODE = cfg.mode || '2048'; // '2048' | 'suika' | 'drop'
    const PAL = cfg.palette || ['#1f1b16', '#2e2720', '#f59e0b', '#10b981'];

    if (MODE === 'suika') {
      // REAL 2D CIRCLE-PHYSICS FRUIT MERGE (SUIKA GAME!)
      const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 350, 0.56, 445);
      const fx = createFX();
      const FRUITS = [
        { r: 12, color: '#ef4444', pts: 10 },
        { r: 16, color: '#f97316', pts: 25 },
        { r: 20, color: '#eab308', pts: 50 },
        { r: 25, color: '#22c55e', pts: 90 },
        { r: 30, color: '#0ea5e9', pts: 150 },
        { r: 36, color: '#ec4899', pts: 240 },
        { r: 42, color: '#14b8a6', pts: 380 }
      ];
      const GOAL_SCORE = 260 + level * 150;
      let raf = 0, running = true, paused = false, lastTs = 0;
      let score = 0, dropX = W / 2, nextTier = 0, cool = 0, bodies = [], overLineT = 0;

      function buildLevel() {
        fx.clear(); score = 0; bodies = []; dropX = W / 2; nextTier = 0; cool = 0; overLineT = 0;
        api.onScore(0);
        api.onGoal(`ادمج الفواكه واجمع ${GOAL_SCORE} نقطة`);
        running = true; paused = false; overlay.hide();
        lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      }

      function update(dt) {
        fx.update(dt);
        if (cool > 0) cool -= dt;
        const steps = 4, sdt = dt / steps;
        for (let s = 0; s < steps; s++) {
          for (const b of bodies) {
            b.vy += 680 * sdt;
            b.x += b.vx * sdt; b.y += b.vy * sdt;
            b.vx *= 0.996;
            if (b.x - b.r < 10) { b.x = 10 + b.r; b.vx = Math.abs(b.vx) * 0.35; }
            if (b.x + b.r > W - 10) { b.x = W - 10 - b.r; b.vx = -Math.abs(b.vx) * 0.35; }
            if (b.y + b.r > H - 10) { b.y = H - 10 - b.r; b.vy *= -0.22; b.vx *= 0.92; }
          }
          // Circle-circle physics + merge identical touching tiers
          for (let i = 0; i < bodies.length; i++) {
            for (let j = i + 1; j < bodies.length; j++) {
              const a = bodies[i], b = bodies[j];
              if (!a || !b || a.dead || b.dead) continue;
              const d = Phys.dist(a.x, a.y, b.x, b.y);
              if (d < a.r + b.r) {
                if (a.tier === b.tier && a.tier < FRUITS.length - 1) {
                  const nt = a.tier + 1;
                  const nx = (a.x + b.x) / 2, ny = (a.y + b.y) / 2;
                  a.dead = true; b.dead = true;
                  bodies.push({ x: nx, y: ny, vx: 0, vy: -45, r: FRUITS[nt].r, tier: nt, mass: nt + 1 });
                  score += FRUITS[nt].pts;
                  api.onScore(score);
                  SFX.merge(nt); haptic(12);
                  fx.burst(nx, ny, FRUITS[nt].color, 12, 130);
                  fx.popup(nx, ny - 10, `+${FRUITS[nt].pts}`, '#fbbf24');
                } else {
                  Phys.resolveCircleCircle(a, b, 0.25);
                }
              }
            }
          }
          bodies = bodies.filter(b => !b.dead);
        }

        if (score >= GOAL_SCORE) {
          running = false; SFX.win(); api.onLevelComplete(level, score, 3);
          overlay.show({ title: `دمج رائع! المستوى ${level}`, scoreText: `النقاط: ${score}`, stars: 3, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
          return;
        }
        const high = bodies.some(b => b.y - b.r < 62 && Math.abs(b.vy) < 40);
        if (high) {
          overLineT += dt;
          if (overLineT > 1.8) {
            running = false; SFX.gameover(); api.onGameOver(score);
            overlay.show({ title: 'امتلأ الصندوق!', scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
          }
        } else overLineT = 0;
      }

      function draw() {
        ctx.fillStyle = PAL[0]; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(239,68,68,0.45)'; ctx.setLineDash([6, 5]); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(10, 62); ctx.lineTo(W - 10, 62); ctx.stroke(); ctx.setLineDash([]);
        // Preview fruit
        const f0 = FRUITS[nextTier];
        ctx.fillStyle = f0.color; ctx.beginPath(); ctx.arc(dropX, 34, f0.r, 0, Math.PI * 2); ctx.fill();
        bodies.forEach(b => {
          ctx.fillStyle = FRUITS[b.tier].color;
          ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath(); ctx.arc(b.x - b.r * 0.28, b.y - b.r * 0.28, b.r * 0.26, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 12px Tajawal, system-ui'; ctx.textAlign = 'left';
        ctx.fillText(`الهدف: ${score}/${GOAL_SCORE}`, 12, 20);
        fx.draw(ctx);
      }

      function loop(ts) {
        if (!running || paused) return;
        const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
        update(dt); if (running) { draw(); raf = requestAnimationFrame(loop); }
      }
      let aiming = false;
      function mapX(cx) { const r = canvas.getBoundingClientRect(); return Phys.clamp(((cx - r.left) / r.width) * W, 24, W - 24); }
      const onD = e => { if (e.target.closest('button') || !running || paused) return; aiming = true; dropX = mapX(e.clientX); };
      const onM = e => { if (!aiming) return; dropX = mapX(e.clientX); };
      const onU = e => {
        if (!aiming) return;
        aiming = false;
        if (!running || paused || cool > 0) return;
        const f = FRUITS[nextTier];
        bodies.push({ x: dropX, y: 40, vx: (Math.random() - 0.5) * 14, vy: 20, r: f.r, tier: nextTier, mass: nextTier + 1 });
        nextTier = Math.floor(Math.random() * 3);
        cool = 0.34;
        SFX.tap(); haptic(6);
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
    }

    // 2048 & Column Drop-Merge
    const COLORS = {
      0: { bg: 'var(--background)', fg: 'transparent' },
      '-1': { bg: '#475569', fg: '#cbd5e1' },
      2: { bg: '#e7e5e4', fg: '#292524' }, 4: { bg: '#fde68a', fg: '#451a03' },
      8: { bg: '#fb923c', fg: '#fff' }, 16: { bg: '#f97316', fg: '#fff' },
      32: { bg: '#ef4444', fg: '#fff' }, 64: { bg: '#dc2626', fg: '#fff' },
      128: { bg: '#eab308', fg: '#fff' }, 256: { bg: '#ca8a04', fg: '#fff' },
      512: { bg: '#0ea5e9', fg: '#fff' }, 1024: { bg: '#0284c7', fg: '#fff' },
      2048: { bg: '#10b981', fg: '#fff' }
    };
    const GOAL_TILE = Math.min(2048, Math.pow(2, 5 + Math.floor(level / 2))); // 32..1024..2048
    const wrapper = document.createElement('div');
    wrapper.className = 'w-full max-w-[340px] space-y-2.5';
    const bar = document.createElement('div');
    bar.className = 'flex items-center justify-between text-xs';
    bar.innerHTML = `<span class="text-[var(--muted-foreground)]">الهدف: الوصول إلى <strong class="text-[var(--warning)]">${GOAL_TILE}</strong></span><button type="button" data-undo class="btn-tactile px-3 py-1 rounded-lg bg-[var(--card)] border border-[var(--border)] font-bold disabled:opacity-40" disabled>تراجع</button>`;
    wrapper.appendChild(bar);
    const boardWrap = document.createElement('div');
    boardWrap.className = 'relative p-2.5 rounded-2xl bg-[var(--card)] border border-[var(--border)] game-stage-surface';
    boardWrap.dir = 'ltr';
    const gridEl = document.createElement('div');
    gridEl.className = 'grid grid-cols-4 gap-2 aspect-square';
    boardWrap.appendChild(gridEl);
    const overlay = createOverlay(boardWrap);
    wrapper.appendChild(boardWrap);
    container.appendChild(wrapper);

    const undoBtn = bar.querySelector('[data-undo]');
    let grid = [], prev = null, score = 0, nextDrop = 2;

    function addTile() {
      const e = [];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (grid[r][c] === 0) e.push([r, c]);
      if (!e.length) return;
      const [r, c] = e[Math.floor(Math.random() * e.length)];
      grid[r][c] = Math.random() < 0.88 ? 2 : 4;
    }

    function render() {
      gridEl.innerHTML = '';
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        const v = grid[r][c];
        const st = COLORS[v] || { bg: '#059669', fg: '#fff' };
        const d = document.createElement(MODE === 'drop' ? 'button' : 'div');
        d.className = `rounded-xl flex items-center justify-center font-extrabold tabular-nums select-none ${v >= 1024 ? 'text-base' : 'text-xl'}`;
        d.style.background = st.bg; d.style.color = st.fg;
        if (v === 0) d.style.border = '1px solid var(--card-border)';
        d.textContent = v === -1 ? '■' : (v > 0 ? v : '');
        if (MODE === 'drop') d.addEventListener('click', () => dropInCol(c));
        gridEl.appendChild(d);
      }
      undoBtn.disabled = !prev;
    }

    function dropInCol(c) {
      let row = -1;
      for (let r = 3; r >= 0; r--) if (grid[r][c] === 0) { row = r; break; }
      if (row === -1) return;
      prev = { g: grid.map(x => x.slice()), s: score };
      grid[row][c] = nextDrop;
      nextDrop = Math.random() < 0.7 ? 2 : 4;
      // Chain merge vertically
      while (row < 3 && grid[row + 1][c] === grid[row][c]) {
        grid[row + 1][c] *= 2;
        grid[row][c] = 0;
        score += grid[row + 1][c];
        row++;
        SFX.merge(3);
      }
      api.onScore(score);
      render();
      checkWinLose();
    }

    function slideLine(line) {
      // Respect stone obstacles (-1)
      const out = line.slice();
      let gained = 0;
      let start = 0;
      for (let end = 0; end <= 4; end++) {
        if (end === 4 || out[end] === -1) {
          const seg = out.slice(start, end).filter(v => v > 0);
          const merged = [];
          for (let i = 0; i < seg.length; i++) {
            if (seg[i] === seg[i + 1]) { const nv = seg[i] * 2; merged.push(nv); gained += nv; i++; }
            else merged.push(seg[i]);
          }
          for (let k = start; k < end; k++) out[k] = merged[k - start] || 0;
          start = end + 1;
        }
      }
      return { row: out, gained };
    }

    function canMove() {
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
        if (grid[r][c] === 0) return true;
        if (grid[r][c] > 0 && c < 3 && grid[r][c] === grid[r][c + 1]) return true;
        if (grid[r][c] > 0 && r < 3 && grid[r][c] === grid[r + 1][c]) return true;
      }
      return false;
    }

    function checkWinLose() {
      if (grid.some(r => r.some(v => v >= GOAL_TILE))) {
        SFX.win(); api.onLevelComplete(level, score, 3);
        overlay.show({ title: `وصلت إلى ${GOAL_TILE}!`, scoreText: `النقاط: ${score}`, stars: 3, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
        return;
      }
      if (!canMove()) {
        SFX.gameover(); api.onGameOver(score);
        overlay.show({ title: 'انتهت الحركات!', scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
      }
    }

    function move(dirName) {
      if (MODE === 'drop') return;
      const snap = grid.map(r => r.slice());
      let moved = false, gainedTotal = 0;
      const apply = (getL, setL) => {
        for (let i = 0; i < 4; i++) {
          const oldL = getL(i);
          const { row, gained } = slideLine(oldL);
          gainedTotal += gained;
          for (let j = 0; j < 4; j++) if (row[j] !== oldL[j]) moved = true;
          setL(i, row);
        }
      };
      if (dirName === 'left') apply(r => grid[r].slice(), (r, l) => { grid[r] = l; });
      if (dirName === 'right') apply(r => grid[r].slice().reverse(), (r, l) => { grid[r] = l.reverse(); });
      if (dirName === 'up') apply(c => [grid[0][c], grid[1][c], grid[2][c], grid[3][c]], (c, l) => { for (let r = 0; r < 4; r++) grid[r][c] = l[r]; });
      if (dirName === 'down') apply(c => [grid[3][c], grid[2][c], grid[1][c], grid[0][c]], (c, l) => { for (let r = 0; r < 4; r++) grid[3 - r][c] = l[r]; });
      if (!moved) return;
      prev = { g: snap, s: score };
      score += gainedTotal;
      api.onScore(score);
      addTile();
      SFX[gainedTotal > 0 ? 'merge' : 'tap']();
      render();
      checkWinLose();
    }

    function buildLevel() {
      grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
      if (cfg.obstacles) grid[1][2] = -1;
      prev = null; score = 0;
      api.onScore(0);
      api.onGoal(`كوّن الرقم ${GOAL_TILE} — المستوى ${level}/10`);
      overlay.hide();
      addTile(); addTile(); render();
    }

    undoBtn.addEventListener('click', () => { if (!prev) return; grid = prev.g; score = prev.s; prev = null; api.onScore(score); SFX.tap(); render(); });
    let sx = 0, sy = 0, swiping = false;
    const onD = e => { if (e.target.closest('button') && MODE !== 'drop') return; swiping = true; sx = e.clientX; sy = e.clientY; };
    const onU = e => {
      if (!swiping || MODE === 'drop') return; swiping = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left'); else move(dy > 0 ? 'down' : 'up');
    };
    const onK = e => { const m = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }; if (m[e.key]) { e.preventDefault(); move(m[e.key]); } };
    boardWrap.addEventListener('pointerdown', onD); window.addEventListener('pointerup', onU); window.addEventListener('keydown', onK);
    buildLevel();
    return {
      restart: buildLevel,
      pause() { overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => { api.onPauseChange(false); overlay.hide(); } }); },
      resume() { api.onPauseChange(false); overlay.hide(); },
      onThemeChange: render,
      destroy() { boardWrap.removeEventListener('pointerdown', onD); window.removeEventListener('pointerup', onU); window.removeEventListener('keydown', onK); }
    };
  });

  /* ===================================================================
   * ENGINE 13: MATCH-3 SWAP, CLUSTER POP, BUBBLE SHOOTER, TETRIS, 8x8 BLOCKS
   * =================================================================== */
  registerEngine('match', function (container, api, cfg, level) {
    const MODE = cfg.mode || 'swap'; // 'swap' | 'pop' | 'bubble' | 'tetris'
    const COLORS = ['#ef4444', '#f59e0b', '#10b981', '#0ea5e9', '#ec4899'];

    if (MODE === 'bubble') {
      // BUBBLE SHOOTER PHYSICS
      const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 360, 0.56, 445);
      const fx = createFX();
      const R = 15, COLS = Math.floor((W - 20) / (R * 2));
      let raf = 0, running = true, paused = false, lastTs = 0;
      let grid = [], shot = null, curCol = 0, nextCol = 1, score = 0, shotsLeft = 22, aiming = false, aimX = W / 2, aimY = H / 2;

      function buildLevel() {
        fx.clear(); score = 0; shot = null; shotsLeft = 18 + level * 2;
        grid = [];
        const rows = Math.min(6, 3 + Math.floor(level / 2));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < COLS; c++) {
            grid.push({ x: 18 + c * R * 2 + (r % 2 ? R * 0.5 : 0), y: 26 + r * R * 1.82, col: Math.floor(Math.random() * 4), r: R - 1 });
          }
        }
        curCol = Math.floor(Math.random() * 4); nextCol = Math.floor(Math.random() * 4);
        api.onScore(0); api.onGoal(`نظّف كل الفقاعات (${shotsLeft} طلقة)`);
        running = true; paused = false; overlay.hide();
        lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      }

      function snapAndPop(b) {
        grid.push({ x: b.x, y: b.y, col: b.col, r: R - 1 });
        // BFS connected same color
        const start = grid.length - 1;
        const visited = new Set([start]), q = [start];
        while (q.length) {
          const cur = q.shift();
          for (let i = 0; i < grid.length; i++) {
            if (!visited.has(i) && grid[i].col === b.col && Phys.dist(grid[cur].x, grid[cur].y, grid[i].x, grid[i].y) < R * 2.45) {
              visited.add(i); q.push(i);
            }
          }
        }
        if (visited.size >= 3) {
          const pts = visited.size * 30;
          score += pts; api.onScore(score);
          SFX.score(); haptic(12);
          visited.forEach(idx => fx.burst(grid[idx].x, grid[idx].y, COLORS[grid[idx].col], 6));
          grid = grid.filter((_, i) => !visited.has(i));
        } else SFX.bounce();

        if (grid.length === 0) {
          running = false; SFX.win(); api.onLevelComplete(level, score, 3);
          overlay.show({ title: `رائع! المستوى ${level}`, scoreText: `النقاط: ${score}`, stars: 3, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
        } else if (shotsLeft <= 0 || grid.some(g => g.y > H - 70)) {
          running = false; SFX.gameover(); api.onGameOver(score);
          overlay.show({ title: 'انتهت الطلقات!', scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
        }
      }

      function update(dt) {
        fx.update(dt);
        if (!shot) return;
        shot.x += shot.vx * dt; shot.y += shot.vy * dt;
        if (shot.x - R < 4) { shot.x = R + 4; shot.vx = Math.abs(shot.vx); SFX.bounce(); }
        if (shot.x + R > W - 4) { shot.x = W - R - 4; shot.vx = -Math.abs(shot.vx); SFX.bounce(); }
        if (shot.y <= 24 || grid.some(g => Phys.dist(g.x, g.y, shot.x, shot.y) < R * 1.9)) {
          const s = shot; shot = null; snapAndPop(s);
        }
      }

      function draw() {
        ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, H);
        grid.forEach(g => { ctx.fillStyle = COLORS[g.col]; ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2); ctx.fill(); });
        if (aiming && !shot) {
          ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.setLineDash([5, 5]); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(W / 2, H - 30); ctx.lineTo(aimX, Math.min(H - 55, aimY)); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.fillStyle = COLORS[curCol]; ctx.beginPath(); ctx.arc(W / 2, H - 30, R, 0, Math.PI * 2); ctx.fill();
        if (shot) { ctx.fillStyle = COLORS[shot.col]; ctx.beginPath(); ctx.arc(shot.x, shot.y, R - 1, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px Tajawal, system-ui'; ctx.textAlign = 'left';
        ctx.fillText(`الطلقات: ${shotsLeft}`, 12, H - 10);
        fx.draw(ctx);
      }

      function loop(ts) {
        if (!running || paused) return;
        const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
        update(dt); if (running) { draw(); raf = requestAnimationFrame(loop); }
      }
      function toC(e) { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }
      const onD = e => { if (e.target.closest('button') || shot || !running || paused) return; aiming = true; const p = toC(e); aimX = p.x; aimY = p.y; };
      const onM = e => { if (!aiming) return; const p = toC(e); aimX = p.x; aimY = p.y; };
      const onU = () => {
        if (!aiming || shot || shotsLeft <= 0) return; aiming = false;
        const dx = aimX - W / 2, dy = Math.min(-40, aimY - (H - 30)), d = Math.hypot(dx, dy) || 1;
        shot = { x: W / 2, y: H - 30, vx: (dx / d) * 480, vy: (dy / d) * 480, col: curCol };
        curCol = nextCol; nextCol = Math.floor(Math.random() * 4); shotsLeft--;
        SFX.shoot(); haptic(8);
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
    }

    if (MODE === 'tetris') {
      // TETRIS FALLING BLOCKS WITH MOBILE CONTROLS
      const COLS = 10, ROWS = 16, CS = 20;
      const W = COLS * CS, H = ROWS * CS;
      const wrap = document.createElement('div');
      wrap.className = 'w-full flex flex-col items-center gap-2';
      const frame = document.createElement('div');
      frame.className = 'relative rounded-2xl overflow-hidden border border-[var(--border)] game-stage-surface';
      frame.style.width = W + 'px'; frame.style.height = H + 'px';
      const canvas = document.createElement('canvas');
      const ctx = global.YallaCore.setupHiDPICanvas(canvas, W, H);
      frame.appendChild(canvas);
      const overlay = createOverlay(frame);
      wrap.appendChild(frame);
      const ctrls = document.createElement('div');
      ctrls.dir = 'ltr';
      ctrls.className = 'grid grid-cols-4 gap-2 w-full max-w-[260px] select-none';
      ctrls.innerHTML = `
        <button type="button" data-t="l" class="btn-tactile h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] font-bold">◀</button>
        <button type="button" data-t="rot" class="btn-tactile h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] font-bold">↻</button>
        <button type="button" data-t="d" class="btn-tactile h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] font-bold">▼</button>
        <button type="button" data-t="r" class="btn-tactile h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] font-bold">▶</button>
      `;
      wrap.appendChild(ctrls);
      container.appendChild(wrap);

      const SHAPES = [[[1,1,1,1]], [[1,1],[1,1]], [[0,1,0],[1,1,1]], [[1,0,0],[1,1,1]], [[0,0,1],[1,1,1]], [[1,1,0],[0,1,1]]];
      const GOAL_LINES = 3 + level * 2;
      let board = [], cur = null, score = 0, lines = 0, timer = 0, raf = 0, running = true, paused = false, lastTs = 0;

      function collide(sh, ox, oy) {
        for (let r = 0; r < sh.length; r++) for (let c = 0; c < sh[r].length; c++) {
          if (!sh[r][c]) continue;
          const x = ox + c, y = oy + r;
          if (x < 0 || x >= COLS || y >= ROWS) return true;
          if (y >= 0 && board[y][x]) return true;
        }
        return false;
      }
      function spawn() {
        const idx = Math.floor(Math.random() * SHAPES.length);
        cur = { sh: SHAPES[idx].map(r => r.slice()), x: 3, y: 0, col: COLORS[idx % COLORS.length] };
        if (collide(cur.sh, cur.x, cur.y)) {
          running = false; SFX.gameover(); api.onGameOver(score);
          overlay.show({ title: 'انتهت الجولة!', scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
        }
      }
      function lock() {
        cur.sh.forEach((row, r) => row.forEach((v, c) => { if (v && cur.y + r >= 0) board[cur.y + r][cur.x + c] = cur.col; }));
        let cleared = 0;
        for (let r = ROWS - 1; r >= 0; r--) {
          if (board[r].every(Boolean)) { board.splice(r, 1); board.unshift(Array(COLS).fill(null)); cleared++; r++; }
        }
        if (cleared > 0) {
          lines += cleared; score += cleared * 100; api.onScore(score); SFX.score(); haptic(12);
          if (lines >= GOAL_LINES) {
            running = false; SFX.win(); api.onLevelComplete(level, score, 3);
            overlay.show({ title: `بطل الترتيب! المستوى ${level}`, scoreText: `النقاط: ${score}`, stars: 3, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
            return;
          }
        }
        spawn();
      }
      function buildLevel() {
        board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
        score = 0; lines = 0; timer = 0; api.onScore(0); api.onGoal(`أكمل ${GOAL_LINES} صفوف — المستوى ${level}/10`);
        running = true; paused = false; overlay.hide(); spawn();
        lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      }
      function draw() {
        ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, W, H);
        board.forEach((row, r) => row.forEach((col, c) => { if (col) { ctx.fillStyle = col; ctx.fillRect(c * CS + 1, r * CS + 1, CS - 2, CS - 2); } }));
        if (cur) cur.sh.forEach((row, r) => row.forEach((v, c) => { if (v) { ctx.fillStyle = cur.col; ctx.fillRect((cur.x + c) * CS + 1, (cur.y + r) * CS + 1, CS - 2, CS - 2); } }));
      }
      function loop(ts) {
        if (!running || paused) return;
        const dt = Math.min(80, ts - lastTs); lastTs = ts; timer += dt;
        const step = Math.max(180, 520 - level * 32);
        if (timer >= step) {
          timer = 0;
          if (!collide(cur.sh, cur.x, cur.y + 1)) cur.y++; else lock();
        }
        if (running) { draw(); raf = requestAnimationFrame(loop); }
      }
      function act(a) {
        if (!running || paused || !cur) return;
        if (a === 'l' && !collide(cur.sh, cur.x - 1, cur.y)) cur.x--;
        if (a === 'r' && !collide(cur.sh, cur.x + 1, cur.y)) cur.x++;
        if (a === 'd') { if (!collide(cur.sh, cur.x, cur.y + 1)) cur.y++; else lock(); }
        if (a === 'rot') {
          const rot = cur.sh[0].map((_, c) => cur.sh.map(r => r[c]).reverse());
          if (!collide(rot, cur.x, cur.y)) cur.sh = rot;
        }
        SFX.tap(); draw();
      }
      ctrls.querySelectorAll('button').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); act(b.dataset.t); }));
      const onK = e => { const m = { ArrowLeft: 'l', ArrowRight: 'r', ArrowDown: 'd', ArrowUp: 'rot' }; if (m[e.key]) { e.preventDefault(); act(m[e.key]); } };
      window.addEventListener('keydown', onK);
      buildLevel();
      return {
        restart: buildLevel,
        pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
        resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); raf = requestAnimationFrame(loop); },
        onThemeChange: draw,
        destroy() { running = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', onK); }
      };
    }

    // Match-3 Swap & Cluster Pop
    const N = 6;
    const GOAL = 260 + level * 95;
    const wrapper = document.createElement('div');
    wrapper.className = 'w-full max-w-[340px] space-y-2.5';
    const info = document.createElement('div');
    info.className = 'flex items-center justify-between text-xs px-1';
    wrapper.appendChild(info);
    const boardWrap = document.createElement('div');
    boardWrap.className = 'relative p-2 rounded-2xl bg-[var(--card)] border border-[var(--border)]';
    const gridEl = document.createElement('div');
    gridEl.className = 'grid grid-cols-6 gap-1.5 aspect-square';
    boardWrap.appendChild(gridEl);
    const overlay = createOverlay(boardWrap);
    wrapper.appendChild(boardWrap);
    container.appendChild(wrapper);

    let board = [], sel = null, moves = 18, score = 0;

    function collapse() {
      for (let c = 0; c < N; c++) {
        const col = [];
        for (let r = N - 1; r >= 0; r--) if (board[r][c] !== null) col.push(board[r][c]);
        for (let r = N - 1; r >= 0; r--) board[r][c] = col[N - 1 - r] !== undefined ? col[N - 1 - r] : Math.floor(Math.random() * 5);
      }
    }

    function clearMatches() {
      const rem = new Set();
      for (let r = 0; r < N; r++) for (let c = 0; c < N - 2; c++) {
        const v = board[r][c];
        if (v !== null && v === board[r][c + 1] && v === board[r][c + 2]) { rem.add(`${r},${c}`); rem.add(`${r},${c + 1}`); rem.add(`${r},${c + 2}`); }
      }
      for (let c = 0; c < N; c++) for (let r = 0; r < N - 2; r++) {
        const v = board[r][c];
        if (v !== null && v === board[r + 1][c] && v === board[r + 2][c]) { rem.add(`${r},${c}`); rem.add(`${r + 1},${c}`); rem.add(`${r + 2},${c}`); }
      }
      if (!rem.size) return 0;
      rem.forEach(k => { const [r, c] = k.split(',').map(Number); board[r][c] = null; });
      collapse();
      return rem.size;
    }

    function onCell(r, c) {
      if (MODE === 'pop') {
        const target = board[r][c], vis = new Set([`${r},${c}`]), q = [[r, c]];
        while (q.length) {
          const [cr, cc] = q.shift();
          [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dr, dc]) => {
            const nr = cr + dr, nc = cc + dc, key = `${nr},${nc}`;
            if (nr >= 0 && nr < N && nc >= 0 && nc < N && !vis.has(key) && board[nr][nc] === target) { vis.add(key); q.push([nr, nc]); }
          });
        }
        if (vis.size < 2) return;
        vis.forEach(k => { const [rr, cc] = k.split(',').map(Number); board[rr][cc] = null; });
        collapse();
        moves--; score += vis.size * vis.size * 8;
        SFX.score(); haptic(10);
      } else {
        if (!sel) { sel = [r, c]; SFX.tap(); render(); return; }
        const [sr, sc] = sel;
        if (Math.abs(sr - r) + Math.abs(sc - c) !== 1) { sel = [r, c]; render(); return; }
        [board[sr][sc], board[r][c]] = [board[r][c], board[sr][sc]];
        let total = 0, m = clearMatches();
        if (!m) {
          [board[sr][sc], board[r][c]] = [board[r][c], board[sr][sc]];
          sel = null; SFX.hit(); render(); return;
        }
        while (m > 0) { total += m; m = clearMatches(); }
        sel = null; moves--; score += total * 25;
        SFX.score(); haptic(10);
      }
      api.onScore(score);
      render();
      if (score >= GOAL) {
        SFX.win(); api.onLevelComplete(level, score, moves >= 6 ? 3 : (moves >= 3 ? 2 : 1));
        overlay.show({ title: `رائع! المستوى ${level}`, scoreText: `النقاط: ${score}`, stars: moves >= 6 ? 3 : 2, buttonText: level < 10 ? 'المستوى التالي' : 'إعادة', onAction: () => level < 10 ? api.goToLevel(level + 1) : buildLevel(), secondaryText: 'إعادة', onSecondary: buildLevel });
      } else if (moves <= 0) {
        SFX.gameover(); api.onGameOver(score);
        overlay.show({ title: 'انتهت الحركات!', scoreText: `النقاط: ${score}/${GOAL}`, buttonText: 'حاول تاني', onAction: buildLevel });
      }
    }

    function render() {
      info.innerHTML = `<span class="text-[var(--muted-foreground)]">الحركات المتبقية: <strong class="text-[var(--foreground)]">${moves}</strong></span><span class="text-[var(--muted-foreground)]">الهدف: <strong class="text-[var(--warning)]">${score}/${GOAL}</strong></span>`;
      gridEl.innerHTML = '';
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const b = document.createElement('button');
        b.type = 'button';
        const isSel = sel && sel[0] === r && sel[1] === c;
        b.className = `btn-tactile rounded-xl aspect-square flex items-center justify-center ${isSel ? 'ring-2 ring-white scale-95' : ''}`;
        b.style.background = COLORS[board[r][c]];
        b.innerHTML = '<span class="w-3 h-3 rounded-full bg-white/30"></span>';
        b.addEventListener('click', () => onCell(r, c));
        gridEl.appendChild(b);
      }
    }

    function buildLevel() {
      board = Array.from({ length: N }, () => Array.from({ length: N }, () => Math.floor(Math.random() * 5)));
      while (MODE === 'swap' && clearMatches() > 0) {}
      sel = null; moves = 16 + Math.floor(level / 2); score = 0;
      api.onScore(0); api.onGoal(`اجمع ${GOAL} نقطة في ${moves} حركة`);
      overlay.hide(); render();
    }

    buildLevel();
    return {
      restart: buildLevel,
      pause() { overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => { api.onPauseChange(false); overlay.hide(); } }); },
      resume() { api.onPauseChange(false); overlay.hide(); },
      onThemeChange: render,
      destroy() {}
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
