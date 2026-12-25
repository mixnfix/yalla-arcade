/* =====================================================================
 * GAME 29: ثعبان الكنز (Treasure Snake) — 30 Levels · 3 Worlds · Smooth Dragon Snake
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    {
      name: 'حديقة الكنز',
      tileA: '#15803d', tileB: '#166534', frame: '#78350f', frameHi: '#d97706',
      wallTop: '#94a3b8', wallBot: '#475569', bodyHi: '#4ade80', bodyMid: '#16a34a', bodyLo: '#14532d'
    },
    {
      name: 'واحة الرمال',
      tileA: '#b45309', tileB: '#92400e', frame: '#451a03', frameHi: '#f59e0b',
      wallTop: '#fde68a', wallBot: '#b45309', bodyHi: '#34d399', bodyMid: '#059669', bodyLo: '#064e3b'
    },
    {
      name: 'قاعة التاج',
      tileA: '#1e293b', tileB: '#0f172a', frame: '#312e81', frameHi: '#facc15',
      wallTop: '#60a5fa', wallBot: '#1e3a8a', bodyHi: '#fde047', bodyMid: '#10b981', bodyLo: '#065f46'
    }
  ];

  registerGame('treasure-snake', function (container, api, level) {
    const { W, H, wrap, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.54, 430);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const WCFG = WORLDS[worldIdx];

    const COLS = 15;
    const ROWS = 15;
    const topHudH = 42;
    const boardSize = Math.min(W - 18, H - topHudH - 12);
    const cell = boardSize / COLS;
    const ox = Math.round((W - boardSize) / 2);
    const oy = Math.round(topHudH + (H - topHudH - boardSize) / 2);

    const targetFruits = 7 + Math.floor(level * 0.45);
    const stepInterval = Math.max(0.105, 0.195 - level * 0.0028);

    // Build level wall pillars (guaranteed to keep center row 7 completely clear for safe spawn)
    const wallSet = new Set();
    const walls = [];
    function addWall(c, r) {
      if (c < 1 || c >= COLS - 1 || r < 1 || r >= ROWS - 1) return;
      if (r === 7 && c >= 2 && c <= 12) return; // Safe spawn corridor
      const k = `${c},${r}`;
      if (!wallSet.has(k)) {
        wallSet.add(k);
        walls.push({ c, r });
      }
    }

    const pattern = (level - 1) % 10;
    if (pattern === 1 || pattern === 6) {
      [[3, 3], [11, 3], [3, 11], [11, 11]].forEach(([c, r]) => addWall(c, r));
    } else if (pattern === 2 || pattern === 7) {
      for (let c = 5; c <= 9; c++) { addWall(c, 3); addWall(c, 11); }
    } else if (pattern === 3 || pattern === 8) {
      for (let r = 3; r <= 5; r++) { addWall(4, r); addWall(10, r); }
      for (let r = 9; r <= 11; r++) { addWall(4, r); addWall(10, r); }
    } else if (pattern === 4 || pattern === 9) {
      [[2, 2], [3, 2], [2, 3], [12, 2], [11, 2], [12, 3],
       [2, 12], [3, 12], [2, 11], [12, 12], [11, 12], [12, 11]].forEach(([c, r]) => addWall(c, r));
    } else if (pattern === 5) {
      for (let c = 3; c <= 5; c++) { addWall(c, 4); addWall(c, 10); }
      for (let c = 9; c <= 11; c++) { addWall(c, 4); addWall(c, 10); }
    }
    if (worldIdx >= 1 && pattern !== 0) {
      addWall(7, 2); addWall(7, 12);
    }
    if (worldIdx === 2 && pattern >= 3) {
      addWall(2, 5); addWall(12, 9);
    }

    // State
    let snake = [];
    let prevSnake = [];
    let dir = { x: 1, y: 0 };
    let dirQueue = [];
    let stepAcc = 0;
    let eaten = 0;
    let score = 0;
    let hearts = 3;
    let invuln = 0;
    let apple = { c: 10, r: 7 };
    let crown = null; // bonus timed crown { c, r, ttl }
    let crownCd = 6.5;
    let animT = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let raf = 0;
    let lastTs = performance.now();

    // Persistent 4-way mobile touch D-pad (created once)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full grid grid-cols-4 gap-2 px-1 select-none';
    controls.style.maxWidth = W + 'px';

    function makeDirBtn(label, dx, dy) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'py-3 rounded-xl font-black text-lg text-white bg-emerald-600 active:scale-95 transition shadow-lg touch-none';
      b.textContent = label;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); queueDir(dx, dy); });
      return b;
    }
    // Physical LTR order: Left, Up, Down, Right
    controls.appendChild(makeDirBtn('◀', -1, 0));
    controls.appendChild(makeDirBtn('▲', 0, -1));
    controls.appendChild(makeDirBtn('▼', 0, 1));
    controls.appendChild(makeDirBtn('▶', 1, 0));
    wrap.appendChild(controls);

    function queueDir(dx, dy) {
      if (paused || ended) return;
      const last = dirQueue.length > 0 ? dirQueue[dirQueue.length - 1] : dir;
      if (last.x === dx && last.y === dy) return;
      if (last.x === -dx && last.y === -dy) return; // prevent 180 reversal
      if (dirQueue.length < 2) {
        dirQueue.push({ x: dx, y: dy });
        SFX.tap();
      }
    }

    // Swipe controls on canvas
    let swipe = null;
    canvas.addEventListener('pointerdown', (e) => {
      if (paused || ended) return;
      e.preventDefault();
      swipe = { x: e.clientX, y: e.clientY, done: false };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!swipe || swipe.done || paused || ended) return;
      e.preventDefault();
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      if (Math.hypot(dx, dy) > 20) {
        if (Math.abs(dx) > Math.abs(dy)) queueDir(dx > 0 ? 1 : -1, 0);
        else queueDir(0, dy > 0 ? 1 : -1);
        swipe.x = e.clientX;
        swipe.y = e.clientY;
        swipe.done = true;
      }
    });
    const endSwipe = () => { swipe = null; };
    canvas.addEventListener('pointerup', endSwipe);
    canvas.addEventListener('pointercancel', endSwipe);

    function onKeyDown(e) {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); queueDir(0, -1); }
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { e.preventDefault(); queueDir(0, 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); queueDir(-1, 0); }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); queueDir(1, 0); }
    }
    global.addEventListener('keydown', onKeyDown);

    function isCellOccupied(c, r) {
      if (wallSet.has(`${c},${r}`)) return true;
      for (const seg of snake) if (seg.c === c && seg.r === r) return true;
      if (apple && apple.c === c && apple.r === r) return true;
      if (crown && crown.c === c && crown.r === r) return true;
      return false;
    }

    function randomFreeCell() {
      const free = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (!isCellOccupied(c, r)) free.push({ c, r });
        }
      }
      return free.length ? free[Math.floor(Math.random() * free.length)] : { c: 7, r: 7 };
    }

    function spawnSnakeCenter(len) {
      snake = [];
      const count = Math.min(6, Math.max(3, len));
      for (let i = 0; i < count; i++) {
        snake.push({ c: 6 - i, r: 7 });
      }
      prevSnake = snake.map(s => ({ ...s }));
      dir = { x: 1, y: 0 };
      dirQueue = [];
      stepAcc = 0;
    }

    function updateHUD() {
      api.onScore(score);
      api.onGoal(`م ${level}/30 · ${WCFG.name} · 🍎 ${eaten}/${targetFruits}`);
    }

    function resetGame() {
      eaten = 0;
      score = 0;
      hearts = 3;
      invuln = 0;
      crown = null;
      crownCd = 6.0;
      spawnSnakeCenter(3);
      apple = { c: 11, r: 7 };
      paused = false;
      ended = false;
      fx.clear();
      api.onPauseChange(false);
      overlay.hide();
      updateHUD();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      score += hearts * 90 + 150;
      const stars = hearts >= 3 ? 3 : hearts === 2 ? 2 : 1;
      SFX.win();
      haptic(25);
      const h = snake[0];
      fx.burst(ox + (h.c + 0.5) * cell, oy + (h.r + 0.5) * cell, '#facc15', 26, 175);
      updateHUD();
      api.onLevelComplete(level, score, stars);
      overlay.show({
        stars,
        title: `تاج الكنز! (${level}/30)`,
        subtitle: `جمعت ${eaten} ثمرة · النقاط: ${score}`,
        buttonText: level < 30 ? 'المستوى التالي ◀' : 'إعادة اللعب',
        secondaryText: 'خريطة المستويات',
        onAction: () => { if (level < 30) api.goToLevel(level + 1); else resetGame(); },
        onSecondary: () => { api.openLevelPicker && api.openLevelPicker(); }
      });
    }

    function finishLose() {
      if (ended) return;
      ended = true;
      SFX.gameover();
      haptic(30);
      api.onGameOver(score);
      overlay.show({
        icon: '🐍',
        title: 'انتهت المحاولات!',
        subtitle: `جمعت ${eaten} من ${targetFruits} · النقاط: ${score}`,
        buttonText: 'حاول مجدداً 🔄',
        secondaryText: 'المستويات',
        onAction: () => resetGame(),
        onSecondary: () => { api.openLevelPicker && api.openLevelPicker(); }
      });
    }

    function handleBump() {
      hearts--;
      SFX.hit();
      haptic(22);
      fx.shake(7);
      const h = snake[0];
      fx.burst(ox + (h.c + 0.5) * cell, oy + (h.r + 0.5) * cell, '#fb7185', 16, 130);
      if (hearts <= 0) {
        finishLose();
        return;
      }
      invuln = 1.2;
      spawnSnakeCenter(Math.min(5, snake.length));
      fx.popup(W * 0.5, oy + boardSize * 0.45, 'انتبه! ❤️-1', '#fb7185', 16);
    }

    function advanceGrid() {
      if (dirQueue.length > 0) dir = dirQueue.shift();
      prevSnake = snake.map(s => ({ ...s }));
      const head = snake[0];
      const nc = head.c + dir.x;
      const nr = head.r + dir.y;

      // Wall or border collision
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS || wallSet.has(`${nc},${nr}`)) {
        handleBump();
        return;
      }
      // Self-tail collision (excluding last tail segment which moves away)
      for (let i = 0; i < snake.length - 1; i++) {
        if (snake[i].c === nc && snake[i].r === nr) {
          handleBump();
          return;
        }
      }

      snake.unshift({ c: nc, r: nr });
      let grew = false;

      if (apple && nc === apple.c && nr === apple.r) {
        grew = true;
        eaten++;
        score += 30;
        SFX.combo(Math.min(7, 2 + (eaten % 5)));
        haptic(10);
        const ax = ox + (nc + 0.5) * cell;
        const ay = oy + (nr + 0.5) * cell;
        fx.burst(ax, ay, '#f87171', 12, 110);
        fx.popup(ax, ay - 12, '+30 🍎', '#fde047');
        apple = randomFreeCell();
      } else if (crown && nc === crown.c && nr === crown.r) {
        grew = true;
        eaten = Math.min(targetFruits, eaten + 2);
        score += 80;
        SFX.swish();
        haptic(14);
        const cx = ox + (nc + 0.5) * cell;
        const cy = oy + (nr + 0.5) * cell;
        fx.burst(cx, cy, '#facc15', 16, 130);
        fx.popup(cx, cy - 14, '+80 👑', '#facc15', 16);
        crown = null;
        crownCd = 8.0;
      }

      if (!grew) {
        snake.pop();
      } else {
        // Keep prevSnake same length for clean interpolation
        prevSnake.push({ ...prevSnake[prevSnake.length - 1] });
      }

      updateHUD();
      if (eaten >= targetFruits) finishWin();
    }

    function step(dt) {
      if (paused || ended) return;
      animT += dt;
      if (invuln > 0) invuln = Math.max(0, invuln - dt);

      // Timed bonus Golden Crown spawner
      if (crown) {
        crown.ttl -= dt;
        if (crown.ttl <= 0) { crown = null; crownCd = 7.5; }
      } else {
        crownCd -= dt;
        if (crownCd <= 0) {
          const spot = randomFreeCell();
          crown = { c: spot.c, r: spot.r, ttl: 6.5 };
        }
      }

      stepAcc += dt;
      while (stepAcc >= stepInterval && !ended) {
        stepAcc -= stepInterval;
        advanceGrid();
      }

      fx.update(dt);
    }

    function drawBoard() {
      ctx.fillStyle = WCFG.frame;
      ctx.fillRect(0, 0, W, H);

      // Checkered tiles with subtle bevel
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          ctx.fillStyle = (r + c) % 2 === 0 ? WCFG.tileA : WCFG.tileB;
          ctx.fillRect(ox + c * cell, oy + r * cell, cell + 0.5, cell + 0.5);
        }
      }

      // Warm golden corner lantern ambient glows
      Draw.ambientGlow(ctx, ox + 12, oy + 12, 54, '#fde047', 0.22);
      Draw.ambientGlow(ctx, ox + boardSize - 12, oy + 12, 54, '#fde047', 0.22);
      Draw.ambientGlow(ctx, ox + 12, oy + boardSize - 12, 54, '#fde047', 0.18);
      Draw.ambientGlow(ctx, ox + boardSize - 12, oy + boardSize - 12, 54, '#fde047', 0.18);

      // Ornate double-beveled border around grid
      ctx.strokeStyle = WCFG.frameHi;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(ox - 3, oy - 3, boardSize + 6, boardSize + 6, 10);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(ox - 1, oy - 1, boardSize + 2, boardSize + 2, 8);
      ctx.stroke();

      // Stone pillar obstacles with 3D top bevel & shadow
      for (const w of walls) {
        const wx = ox + w.c * cell + 1.5;
        const wy = oy + w.r * cell + 1.5;
        const ws = cell - 3;
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.roundRect(wx + 2, wy + 3, ws, ws, 5); ctx.fill();
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + ws);
        wg.addColorStop(0, WCFG.wallTop);
        wg.addColorStop(1, WCFG.wallBot);
        ctx.fillStyle = wg;
        ctx.beginPath(); ctx.roundRect(wx, wy, ws, ws, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Shiny red Apple with warm highlight glow
      if (apple) {
        const ax = ox + (apple.c + 0.5) * cell;
        const ay = oy + (apple.r + 0.5) * cell;
        const pulse = 1 + Math.sin(animT * 6) * 0.08;
        Draw.ambientGlow(ctx, ax, ay, cell * 0.9, '#fb7185', 0.32);
        ctx.save();
        ctx.translate(ax, ay);
        ctx.scale(pulse, pulse);
        Draw.glossySphere(ctx, 0, 1, cell * 0.40, '#fca5a5', '#ef4444', '#991b1b', true);
        // Green leaf
        ctx.fillStyle = '#4ade80';
        ctx.beginPath(); ctx.ellipse(3, -cell * 0.38, 4.8, 2.3, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Bonus Golden Crown with radiant bloom
      if (crown) {
        const cx = ox + (crown.c + 0.5) * cell;
        const cy = oy + (crown.r + 0.5) * cell;
        const pulse = 1 + Math.sin(animT * 9) * 0.12;
        Draw.ambientGlow(ctx, cx, cy, cell * 1.15, '#facc15', 0.5);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = 'rgba(250,204,21,0.32)';
        ctx.beginPath(); ctx.arc(0, 0, cell * 0.48, 0, Math.PI * 2); ctx.fill();
        ctx.font = `${Math.round(cell * 0.72)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('👑', 0, 1);
        ctx.restore();
      }
    }

    function drawSnake() {
      if (invuln > 0 && Math.floor(invuln * 14) % 2 === 0) return;
      const t = Phys.clamp(stepAcc / stepInterval, 0, 1);

      // Draw from tail to head so head sits neatly on top
      for (let i = snake.length - 1; i >= 0; i--) {
        const cur = snake[i];
        const prev = prevSnake[i] || cur;
        const x = ox + (Phys.lerp(prev.c, cur.c, t) + 0.5) * cell;
        const y = oy + (Phys.lerp(prev.r, cur.r, t) + 0.5) * cell;
        const frac = i / Math.max(1, snake.length);
        const r = cell * (i === 0 ? 0.46 : Phys.lerp(0.41, 0.25, frac));
        Draw.glossySphere(ctx, x, y, r, WCFG.bodyHi, WCFG.bodyMid, WCFG.bodyLo, i === 0);

        if (i === 0) {
          // Friendly eyes & tiny golden crown on head
          const ex = dir.x * r * 0.28;
          const ey = dir.y * r * 0.28;
          const px = -dir.y * r * 0.36;
          const py = dir.x * r * 0.36;
          for (const side of [-1, 1]) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(x + ex + px * side, y + ey + py * side, 3.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.beginPath(); ctx.arc(x + ex + px * side + dir.x * 1.1, y + ey + py * side + dir.y * 1.1, 1.7, 0, Math.PI * 2); ctx.fill();
          }
          // Tiny golden crown dot
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.moveTo(x - 4, y - r + 2);
          ctx.lineTo(x - 2, y - r - 4);
          ctx.lineTo(x, y - r);
          ctx.lineTo(x + 2, y - r - 4);
          ctx.lineTo(x + 4, y - r + 2);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    function drawTopHUD() {
      const barW = W - 120;
      ctx.fillStyle = 'rgba(15,23,42,0.6)';
      ctx.beginPath(); ctx.roundRect(14, 14, barW, 12, 6); ctx.fill();
      const prog = Phys.clamp(eaten / targetFruits, 0, 1);
      ctx.fillStyle = '#4ade80';
      ctx.beginPath(); ctx.roundRect(14, 14, Math.max(8, barW * prog), 12, 6); ctx.fill();

      ctx.font = '15px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, 3 - hearts)), W - 12, 20);
    }

    function render() {
      fx.beginShake(ctx);
      drawBoard();
      drawSnake();
      fx.draw(ctx, W, H);
      fx.endShake(ctx);
      drawTopHUD();
    }

    function loop(ts) {
      if (destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      step(dt);
      render();
      raf = requestAnimationFrame(loop);
    }

    resetGame();
    raf = requestAnimationFrame(loop);

    return {
      pause() {
        if (ended) { api.onPauseChange(false); return; }
        paused = true;
        api.onPauseChange(true);
        overlay.show({
          icon: '⏸️',
          title: 'إيقاف مؤقت',
          subtitle: `${WCFG.name} · المستوى ${level}/30`,
          buttonText: 'استكمال اللعب ▶',
          secondaryText: 'إعادة المستوى',
          onAction: () => { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); },
          onSecondary: () => resetGame()
        });
      },
      resume() {
        paused = false;
        api.onPauseChange(false);
        overlay.hide();
        lastTs = performance.now();
      },
      restart() { resetGame(); },
      onThemeChange() {},
      destroy() {
        destroyed = true;
        cancelAnimationFrame(raf);
        global.removeEventListener('keydown', onKeyDown);
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
