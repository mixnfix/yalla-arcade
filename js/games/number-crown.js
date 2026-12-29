/* =====================================================================
 * تاج الأرقام 2048 — Cinema 2.5D Royal Jewel-Tile 2048 Merge Puzzle
 * 3D Glossy Crystal Tiles · Swipe / D-Pad / Arrows · Undo & Clear-Low Powers
 * 3 Royal Vaults · 30 Progressive Target-Tile Levels · Crown Vaults Every 5th Level
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const SIZE = 4;

  const WORLDS = [
    {
      name: 'قصر الياقوت',
      bgA: '#1e1b4b', bgB: '#090d24', boardBg: '#17143b', cellBg: '#26215c', frameCol: '#38bdf8'
    },
    {
      name: 'مكتبة الذهب',
      bgA: '#451a03', bgB: '#1c0b02', boardBg: '#2e1204', cellBg: '#47210b', frameCol: '#f59e0b'
    },
    {
      name: 'خزينة الأرقام',
      bgA: '#3b0764', bgB: '#130524', boardBg: '#240742', cellBg: '#391063', frameCol: '#e879f9'
    }
  ];

  const STAGE_NAMES = [
    'شرارة الرقم', 'تاج البداية', 'مضاعفة الياقوت', 'قاعة الأرقام', 'خزينة الياقوت الأولى',
    'توازن القصر', 'سلسلة الدمج', 'تألق الماس', 'تحدي الياقوت', 'سيد قصر الياقوت',
    'مدخل المكتبة', 'أرقام الذهب', 'كتاب السلاطين', 'تاج الفضة', 'خزينة الذهب الكبرى',
    'رفوف الجواهر', 'دمج البرق', 'مصفوفة الذهب', 'حكمة الأرقام', 'بطل مكتبة الذهب',
    'بوابة الخزينة', 'تاج الزمرد', 'قوة الـ 512', 'بريق الماس', 'خزينة التاج الأسطوري',
    'درع الأرقام', 'طريق الـ 1024', 'الماس الملكي', 'التحدي قبل الأخير', 'تاج الـ 2048 الخالد'
  ];

  const TILE_STYLES = {
    2:    { hi: '#e0f2fe', mid: '#38bdf8', lo: '#0369a1', txt: '#ffffff' },
    4:    { hi: '#a7f3d0', mid: '#10b981', lo: '#047857', txt: '#ffffff' },
    8:    { hi: '#fde68a', mid: '#f59e0b', lo: '#b45309', txt: '#ffffff' },
    16:   { hi: '#fdba74', mid: '#f97316', lo: '#c2410c', txt: '#ffffff' },
    32:   { hi: '#fda4af', mid: '#f43f5e', lo: '#be123c', txt: '#ffffff' },
    64:   { hi: '#f0abfc', mid: '#d946ef', lo: '#86198f', txt: '#ffffff' },
    128:  { hi: '#c4b5fd', mid: '#8b5cf6', lo: '#5b21b6', txt: '#ffffff' },
    256:  { hi: '#93c5fd', mid: '#2563eb', lo: '#1e3a8a', txt: '#ffffff' },
    512:  { hi: '#67e8f9', mid: '#06b6d4', lo: '#155e75', txt: '#ffffff' },
    1024: { hi: '#fef08a', mid: '#eab308', lo: '#854d0e', txt: '#1c1917' },
    2048: { hi: '#ffffff', mid: '#fbbf24', lo: '#b45309', txt: '#1c1917' }
  };

  function targetTileForLevel(lvl) {
    if (lvl <= 4) return 64;
    if (lvl <= 9) return 128;
    if (lvl <= 15) return 256;
    if (lvl <= 22) return 512;
    if (lvl <= 28) return 1024;
    return 2048;
  }

  registerGame('number-crown', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const stageName = STAGE_NAMES[level - 1] || `لوحة ${level}`;
    const targetTile = targetTileForLevel(level);
    const targetScore = targetTile * 5 + level * 20;

    const stage = makeCanvasStage(container, 400, 0.56, 430);
    const { W, H, wrap, canvas, ctx, overlay } = stage;
    const fx = createFX();

    const boardSize = Math.min(W - 28, H - 72);
    const cell = Math.floor(boardSize / SIZE);
    const actualBoard = cell * SIZE;
    const boardX = Math.floor((W - actualBoard) * 0.5);
    const boardY = 56 + Math.floor((H - 64 - actualBoard) * 0.5);

    // Row 1: Strictly LTR D-Pad for easy one-tap mobile play
    const dpad = document.createElement('div');
    dpad.dir = 'ltr';
    dpad.className = 'w-full max-w-[400px] grid grid-cols-4 gap-1.5 select-none';
    dpad.innerHTML = `
      <button type="button" dir="ltr" data-dir="left" class="btn-tactile py-3 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-base">◀</button>
      <button type="button" dir="ltr" data-dir="up" class="btn-tactile py-3 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-base">▲</button>
      <button type="button" dir="ltr" data-dir="down" class="btn-tactile py-3 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-base">▼</button>
      <button type="button" dir="ltr" data-dir="right" class="btn-tactile py-3 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-base">▶</button>
    `;
    wrap.appendChild(dpad);

    // Row 2: Royal Powers
    const powers = document.createElement('div');
    powers.dir = 'ltr';
    powers.className = 'w-full max-w-[400px] grid grid-cols-2 gap-2 select-none';
    powers.innerHTML = `
      <button type="button" dir="ltr" data-act="undo" class="btn-tactile py-2.5 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-sky-400/35 text-white font-black text-xs">↩️ <span data-undo-lbl>تراجع (3)</span></button>
      <button type="button" dir="ltr" data-act="clear" class="btn-tactile py-2.5 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-xs">💣 <span data-clr-lbl>مسح الصغار (2)</span></button>
    `;
    wrap.appendChild(powers);

    const btnUndo = powers.querySelector('[data-act="undo"]');
    const btnClear = powers.querySelector('[data-act="clear"]');
    const undoLbl = powers.querySelector('[data-undo-lbl]');
    const clrLbl = powers.querySelector('[data-clr-lbl]');

    let grid = [];
    let popAnim = []; // 4x4 pop scale timers
    let prevState = null;
    let score = 0;
    let bestTile = 2;
    let moves = 0;
    let undosLeft = 3;
    let clearsLeft = 2;
    let elapsed = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let rafId = null;
    let lastTs = 0;

    let swipeStart = null;

    function cloneGrid(g) { return g.map(row => row.slice()); }

    function updatePowerUI() {
      undoLbl.textContent = `تراجع (${undosLeft})`;
      clrLbl.textContent = `مسح الصغار (${clearsLeft})`;
      btnUndo.style.opacity = undosLeft > 0 && prevState ? '1' : '0.45';
      btnClear.style.opacity = clearsLeft > 0 ? '1' : '0.45';
    }

    function spawnTile(forcedVal = null) {
      const empties = [];
      for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (!grid[r][c]) empties.push([r, c]);
      if (!empties.length) return false;
      const [r, c] = empties[Math.floor(Math.random() * empties.length)];
      const val = forcedVal || (Math.random() < (level >= 10 ? 0.28 : 0.16) ? 4 : 2);
      grid[r][c] = val;
      popAnim[r][c] = 1.0;
      if (val > bestTile) bestTile = val;
      return true;
    }

    function resetBoard() {
      grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
      popAnim = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
      prevState = null;
      score = 0;
      bestTile = 2;
      moves = 0;
      undosLeft = 3;
      clearsLeft = isBossLevel ? 2 : 1;
      elapsed = 0;
      ended = false;
      // Seed generous starting tiles so action starts fast!
      spawnTile(level >= 15 ? 8 : 4);
      spawnTile(level >= 8 ? 4 : 2);
      spawnTile(2);
      if (isBossLevel) spawnTile(16);
      fx.clear();
      overlay.hide();
      api.onScore(0);
      api.onGoal(`${W_INFO.name} · ${stageName} — اسحب لدمج الأرقام والوصول إلى تاج ${targetTile}!`);
      updatePowerUI();
    }

    function hasMovesLeft() {
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const v = grid[r][c];
          if (v === 0) return true;
          if (c + 1 < SIZE && grid[r][c + 1] === v) return true;
          if (r + 1 < SIZE && grid[r + 1][c] === v) return true;
        }
      }
      return false;
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      const finalScore = Math.round(score + (undosLeft + clearsLeft) * 40);
      const stars = moves <= 45 + level * 3 ? 3 : moves <= 80 + level * 4 ? 2 : 1;
      api.onScore(finalScore);
      api.onLevelComplete(level, finalScore, stars);
      SFX.win();
      haptic(25);
      overlay.show({
        title: `👑 صنعت تاج ${targetTile}!`,
        subtitle: `${W_INFO.name} · ${stageName} · عدد الحركات: ${moves}`,
        scoreText: `السكور: ${finalScore}`,
        stars,
        buttonText: level < 30 ? `المستوى ${level + 1} ◀` : 'إعادة اللعب',
        onAction: () => level < 30 ? api.goToLevel(level + 1) : restart(),
        secondaryText: 'خريطة المستويات',
        onSecondary: () => api.openLevelPicker()
      });
    }

    function finishLose() {
      if (ended) return;
      ended = true;
      const finalScore = Math.round(score);
      const isNew = api.onGameOver(finalScore);
      SFX.gameover();
      haptic(22);
      overlay.show({
        icon: '💎',
        title: 'لا توجد حركات متاحة!',
        subtitle: 'حافظ على أكبر رقم في إحدى الزوايا واستخدم مسح الصغار لفتح المساحة.',
        scoreText: `أعلى رقم: ${bestTile} · السكور: ${finalScore}`,
        isNewBest: isNew,
        buttonText: 'إعادة المحاولة',
        onAction: () => restart(),
        secondaryText: 'المستويات',
        onSecondary: () => api.openLevelPicker()
      });
    }

    function slideLine(arr) {
      const nonZero = arr.filter(Boolean);
      const out = [];
      let gained = 0;
      const mergedIdx = [];
      for (let i = 0; i < nonZero.length; i++) {
        if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
          const val = nonZero[i] * 2;
          out.push(val);
          mergedIdx.push(out.length - 1);
          gained += val;
          i++;
        } else {
          out.push(nonZero[i]);
        }
      }
      while (out.length < SIZE) out.push(0);
      return { out, gained, mergedIdx };
    }

    function doMove(dir) {
      if (ended || paused) return;
      const snapshot = { grid: cloneGrid(grid), score, bestTile, moves };
      let changed = false;
      let totalGained = 0;
      let merges = 0;

      for (let i = 0; i < SIZE; i++) {
        const line = [];
        for (let j = 0; j < SIZE; j++) {
          if (dir === 'left') line.push(grid[i][j]);
          else if (dir === 'right') line.push(grid[i][SIZE - 1 - j]);
          else if (dir === 'up') line.push(grid[j][i]);
          else line.push(grid[SIZE - 1 - j][i]);
        }
        const { out, gained, mergedIdx } = slideLine(line);
        totalGained += gained;
        merges += mergedIdx.length;

        for (let j = 0; j < SIZE; j++) {
          let r = i, c = j;
          if (dir === 'right') c = SIZE - 1 - j;
          else if (dir === 'up') { r = j; c = i; }
          else if (dir === 'down') { r = SIZE - 1 - j; c = i; }
          if (grid[r][c] !== out[j]) changed = true;
          grid[r][c] = out[j];
          if (out[j] > bestTile) bestTile = out[j];
          if (mergedIdx.includes(j)) {
            popAnim[r][c] = 1.0;
            const cx = boardX + c * cell + cell * 0.5;
            const cy = boardY + r * cell + cell * 0.5;
            fx.burst(cx, cy, '#fbbf24', 8, 120, 140);
          }
        }
      }

      if (!changed) return;
      prevState = snapshot;
      moves++;
      score += totalGained + 4;
      spawnTile();
      if (merges > 0) {
        SFX.merge(Math.min(10, Math.round(Math.log2(Math.max(2, bestTile)))));
        haptic(10);
        if (totalGained >= 64) fx.popup(W * 0.5, boardY + actualBoard * 0.45, `+${totalGained} ✨`, '#fde047', 17);
      } else {
        SFX.tap();
      }

      api.onScore(Math.round(score));
      updatePowerUI();

      if (bestTile >= targetTile) {
        finishWin();
      } else if (!hasMovesLeft() && clearsLeft <= 0 && undosLeft <= 0) {
        finishLose();
      }
    }

    function doUndo() {
      if (ended || paused || undosLeft <= 0 || !prevState) return;
      undosLeft--;
      grid = cloneGrid(prevState.grid);
      score = prevState.score;
      bestTile = prevState.bestTile;
      moves = prevState.moves;
      prevState = null;
      SFX.swoosh();
      api.onScore(Math.round(score));
      updatePowerUI();
    }

    function doClearLow() {
      if (ended || paused || clearsLeft <= 0) return;
      let removed = 0;
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (grid[r][c] === 2 || grid[r][c] === 4) {
            const cx = boardX + c * cell + cell * 0.5;
            const cy = boardY + r * cell + cell * 0.5;
            fx.burst(cx, cy, '#38bdf8', 8, 130, 160);
            grid[r][c] = 0;
            removed++;
          }
        }
      }
      if (removed === 0) return;
      clearsLeft--;
      SFX.explode();
      haptic(18);
      fx.shake(8);
      fx.popup(W * 0.5, boardY + actualBoard * 0.5, `💣 تم مسح ${removed} مربعات!`, '#fde047', 16);
      updatePowerUI();
    }

    dpad.querySelectorAll('[data-dir]').forEach(btn => {
      btn.addEventListener('click', () => doMove(btn.dataset.dir));
    });
    btnUndo.addEventListener('click', doUndo);
    btnClear.addEventListener('click', doClearLow);

    function onPtrDown(e) {
      if (ended || paused) return;
      swipeStart = { x: e.clientX, y: e.clientY };
    }
    function onPtrUp(e) {
      if (!swipeStart || ended || paused) return;
      const dx = e.clientX - swipeStart.x;
      const dy = e.clientY - swipeStart.y;
      swipeStart = null;
      if (Math.hypot(dx, dy) < 22) return;
      if (Math.abs(dx) > Math.abs(dy)) doMove(dx > 0 ? 'right' : 'left');
      else doMove(dy > 0 ? 'down' : 'up');
    }

    function onKeyDown(e) {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); doMove('left'); }
      if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); doMove('right'); }
      if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); doMove('up'); }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); doMove('down'); }
    }

    canvas.addEventListener('pointerdown', onPtrDown);
    window.addEventListener('pointerup', onPtrUp);
    window.addEventListener('keydown', onKeyDown);

    function render() {
      fx.beginShake(ctx);

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, W_INFO.bgA);
      bg.addColorStop(1, W_INFO.bgB);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(255,240,190,0.05)', 3);

      // Royal Board Frame
      ctx.fillStyle = W_INFO.boardBg;
      ctx.strokeStyle = W_INFO.frameCol;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(boardX - 7, boardY - 7, actualBoard + 14, actualBoard + 14, 16);
      ctx.fill();
      ctx.stroke();

      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          const cx = boardX + c * cell;
          const cy = boardY + r * cell;
          ctx.fillStyle = W_INFO.cellBg;
          ctx.beginPath();
          ctx.roundRect(cx + 4, cy + 4, cell - 8, cell - 8, 11);
          ctx.fill();

          const val = grid[r][c];
          if (!val) continue;
          const st = TILE_STYLES[val] || TILE_STYLES[2048];
          const p = popAnim[r][c];
          const sc = p > 0 ? 1 + Math.sin(p * Math.PI) * 0.16 : 1;

          ctx.save();
          ctx.translate(cx + cell * 0.5, cy + cell * 0.5);
          ctx.scale(sc, sc);
          const half = (cell - 8) * 0.5;
          const g = ctx.createLinearGradient(-half, -half, half, half);
          g.addColorStop(0, st.hi);
          g.addColorStop(0.5, st.mid);
          g.addColorStop(1, st.lo);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.roundRect(-half, -half, half * 2, half * 2, 11);
          ctx.fill();

          // Gloss top highlight
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.beginPath();
          ctx.roundRect(-half + 4, -half + 4, half * 2 - 8, half * 0.72, 7);
          ctx.fill();

          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(-half + 0.5, -half + 0.5, half * 2 - 1, half * 2 - 1, 11);
          ctx.stroke();

          if (val >= 64) Draw.crown(ctx, 0, -half + 11, 8.5);

          ctx.fillStyle = st.txt;
          ctx.font = `900 ${val >= 1024 ? 20 : val >= 128 ? 24 : 28}px Cairo, Tajawal, system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(val), 0, val >= 64 ? 5 : 1);
          ctx.restore();
        }
      }

      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // Top HUD
      Draw.hudPill(ctx, 10, 8, W - 20, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '800 12px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`👑 الهدف: ${targetTile}`, 20, 31);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(`أعلى رقم: ${bestTile}`, W * 0.5, 31);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`حركات: ${moves}`, W - 20, 31);
      ctx.restore();
    }

    function loop(ts) {
      if (destroyed || paused) { rafId = null; return; }
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      elapsed += dt;
      fx.update(dt);
      for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
        if (popAnim[r][c] > 0) popAnim[r][c] = Math.max(0, popAnim[r][c] - dt * 4.5);
      }
      render();
      if (!destroyed && !paused) rafId = requestAnimationFrame(loop);
      else rafId = null;
    }

    function startLoop() {
      if (rafId !== null || destroyed || paused) return;
      lastTs = 0;
      rafId = requestAnimationFrame(loop);
    }

    function restart() {
      resetBoard();
      paused = false;
      startLoop();
    }

    resetBoard();
    render();
    startLoop();

    return {
      pause() {
        if (ended) return;
        paused = true;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      },
      resume() {
        if (ended || !paused) return;
        paused = false;
        startLoop();
      },
      restart,
      onThemeChange() { render(); },
      destroy() {
        destroyed = true;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        canvas.removeEventListener('pointerdown', onPtrDown);
        window.removeEventListener('pointerup', onPtrUp);
        window.removeEventListener('keydown', onKeyDown);
      }
    };
  });
})();
