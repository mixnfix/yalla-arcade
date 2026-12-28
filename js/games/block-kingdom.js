/* =====================================================================
 * مكعبات المملكة — Cinema 2.5D Royal 8×8 Block Blast Jewel Puzzle
 * Sculpted 3D Bevel Jewels · Simultaneous Row+Col Combos · Crown Gems · Cross Blast
 * 3 Royal Halls · 30 Handcrafted Boards · Royal Vault Challenges Every 5th Level
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const GRID = 8;

  const WORLDS = [
    {
      name: 'قاعة الخشب الملكي',
      bgA: '#3b1f0e', bgB: '#1c0f07',
      boardBg: '#27150a', cellBg: '#3a2212', frameCol: '#d97706', accent: '#fbbf24'
    },
    {
      name: 'حديقة الزمرد',
      bgA: '#064e3b', bgB: '#022c22',
      boardBg: '#052e22', cellBg: '#0a4332', frameCol: '#10b981', accent: '#34d399'
    },
    {
      name: 'خزينة التاج',
      bgA: '#2e1065', bgB: '#0f0724',
      boardBg: '#1e0b42', cellBg: '#2e155c', frameCol: '#a855f7', accent: '#f472b6'
    }
  ];

  const STAGE_NAMES = [
    'بداية القصر', 'مكعبات الذهب', 'صفوف الياقوت', 'بوابة الخشب', 'خزينة التاج الأولى',
    'توازن القاعة', 'مضاعف النجوم', 'عقد الجواهر', 'تحدي الصفين', 'سيد قاعة الخشب',
    'مدخل الزمرد', 'نجمة الحديقة', 'ممر الكريستال', 'صفوف النعناع', 'خزينة الزمرد الكبرى',
    'بستان الجواهر', 'سلسلة الحظ', 'برج الزمرد', 'تحدي البستان', 'بطل حديقة الزمرد',
    'بوابة التاج', 'جواهر السلطان', 'تألق الياقوت', 'قصر الأميرة', 'خزينة التاج الملكي',
    'مصفوفة الماس', 'تاج القمر', 'برق الجواهر', 'الاختبار الملكي', 'أسطورة مكعبات المملكة'
  ];

  const GEM_PALETTE = [
    { hi: '#fda4af', mid: '#e11d48', lo: '#881337' }, // Ruby
    { hi: '#93c5fd', mid: '#2563eb', lo: '#1e3a8a' }, // Sapphire
    { hi: '#86efac', mid: '#16a34a', lo: '#14532d' }, // Emerald
    { hi: '#fde047', mid: '#f59e0b', lo: '#92400e' }, // Amber
    { hi: '#d8b4fe', mid: '#9333ea', lo: '#4c1d95' }, // Amethyst
    { hi: '#67e8f9', mid: '#0891b2', lo: '#164e63' }  // Cyan
  ];

  const SHAPES = [
    [[0, 0]],
    [[0, 0], [1, 0]],
    [[0, 0], [0, 1]],
    [[0, 0], [1, 0], [2, 0]],
    [[0, 0], [0, 1], [0, 2]],
    [[0, 0], [1, 0], [0, 1]],
    [[0, 0], [1, 0], [1, 1]],
    [[0, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [0, 1], [1, 1]],
    [[0, 0], [1, 0], [2, 0], [3, 0]],
    [[0, 0], [0, 1], [0, 2], [0, 3]],
    [[0, 0], [1, 0], [2, 0], [1, 1]],
    [[0, 0], [1, 0], [2, 0], [0, 1]],
    [[0, 0], [1, 0], [2, 0], [2, 1]],
    [[0, 0], [1, 0], [1, 1], [2, 1]],
    [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]],
    [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]],
    [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]]
  ];

  registerGame('block-kingdom', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const stageName = STAGE_NAMES[level - 1] || `لوحة ${level}`;

    const stage = makeCanvasStage(container, 400, 0.62, 500);
    const { W, H, wrap, canvas, ctx, overlay } = stage;
    const fx = createFX();

    // Board geometry
    const hudH = 52;
    const trayH = 104;
    const boardPad = 14;
    const availH = H - hudH - trayH - 12;
    const boardSize = Math.min(W - boardPad * 2, availH);
    const cell = Math.floor(boardSize / GRID);
    const actualBoard = cell * GRID;
    const boardX = Math.floor((W - actualBoard) * 0.5);
    const boardY = hudH + Math.floor((availH - actualBoard) * 0.5);
    const trayY = boardY + actualBoard + 10;

    // Tactile LTR Powers Bar
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[400px] grid grid-cols-2 gap-2.5 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-act="blast" class="btn-tactile py-3 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-xs flex items-center justify-center gap-1.5">
        <span>💥</span><span data-blast-lbl>قنبلة الصليب (2)</span>
      </button>
      <button type="button" dir="ltr" data-act="reroll" class="btn-tactile py-3 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-sky-400/40 text-white font-black text-xs flex items-center justify-center gap-1.5">
        <span>🔄</span><span data-reroll-lbl>تبديل القطع (2)</span>
      </button>
    `;
    wrap.appendChild(controls);
    const btnBlast = controls.querySelector('[data-act="blast"]');
    const btnReroll = controls.querySelector('[data-act="reroll"]');
    const blastLbl = controls.querySelector('[data-blast-lbl]');
    const rerollLbl = controls.querySelector('[data-reroll-lbl]');

    const targetScore = 240 + level * 55;
    const targetCrowns = isBossLevel ? 4 + Math.min(4, Math.floor(level / 5)) : (level >= 4 ? 2 + Math.floor(level / 8) : 0);

    let board = []; // 0 empty, { col, crown }
    let tray = [null, null, null];
    let score = 0;
    let crownsCleared = 0;
    let combo = 0;
    let blastsLeft = 2;
    let rerollsLeft = 2;
    let elapsed = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let rafId = null;
    let lastTs = 0;

    let drag = { active: false, slot: -1, x: 0, y: 0, hoverR: -1, hoverC: -1 };
    let selectedSlot = -1;

    function makeEmptyBoard() {
      return Array.from({ length: GRID }, () => Array(GRID).fill(null));
    }

    function canPlace(shape, r0, c0) {
      for (const [dc, dr] of shape) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || r >= GRID || c < 0 || c >= GRID || board[r][c]) return false;
      }
      return true;
    }

    function shapeFitsAnywhere(shape) {
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          if (canPlace(shape, r, c)) return true;
        }
      }
      return false;
    }

    function makePiece(forceFit = false) {
      const pool = SHAPES.slice(0, level < 5 ? 13 : SHAPES.length);
      if (forceFit) {
        const fitting = pool.filter(sh => shapeFitsAnywhere(sh));
        if (fitting.length > 0) {
          const sh = fitting[Math.floor(Math.random() * fitting.length)];
          return { cells: sh, col: Math.floor(Math.random() * GEM_PALETTE.length) };
        }
      }
      const sh = pool[Math.floor(Math.random() * pool.length)];
      return { cells: sh, col: Math.floor(Math.random() * GEM_PALETTE.length) };
    }

    function refillTray() {
      tray[0] = makePiece(true);
      tray[1] = makePiece(false);
      tray[2] = makePiece(false);
      // Guarantee at least one fits
      if (!tray.some(p => p && shapeFitsAnywhere(p.cells))) {
        tray[0] = makePiece(true);
      }
    }

    function seedInitialBoard() {
      board = makeEmptyBoard();
      // Deterministic royal starter blocks + golden crowns for level variety
      const seed = level * 37 + 13;
      const preBlocks = isBossLevel ? 14 + Math.min(8, Math.floor(level / 4)) : Math.min(14, 4 + Math.floor(level * 0.45));
      let placed = 0;
      let crownsPlaced = 0;
      for (let i = 0; i < 64 && placed < preBlocks; i++) {
        const idx = (seed + i * 19) % 64;
        const r = Math.floor(idx / GRID), c = idx % GRID;
        // Leave edges breathing room so rows aren't pre-filled
        if (r === 0 || r === GRID - 1) continue;
        if (!board[r][c]) {
          const isCrown = crownsPlaced < targetCrowns;
          board[r][c] = { col: (idx + level) % GEM_PALETTE.length, crown: isCrown };
          if (isCrown) crownsPlaced++;
          placed++;
        }
      }
    }

    function updatePowerUI() {
      blastLbl.textContent = `قنبلة الصليب (${blastsLeft})`;
      rerollLbl.textContent = `تبديل القطع (${rerollsLeft})`;
      btnBlast.style.opacity = blastsLeft > 0 ? '1' : '0.45';
      btnReroll.style.opacity = rerollsLeft > 0 ? '1' : '0.45';
    }

    function resetBoard() {
      score = 0;
      crownsCleared = 0;
      combo = 0;
      blastsLeft = isBossLevel ? 2 : 1;
      rerollsLeft = 2;
      elapsed = 0;
      ended = false;
      drag.active = false;
      drag.slot = -1;
      selectedSlot = -1;
      seedInitialBoard();
      refillTray();
      fx.clear();
      overlay.hide();
      api.onScore(0);
      api.onGoal(
        targetCrowns > 0
          ? `${W_INFO.name} · ${stageName} — حطّم ${targetCrowns} تيجان ذهبية واجمع ${targetScore} نقطة!`
          : `${W_INFO.name} · ${stageName} — اسحب المكعبات لإكمال الصفوف والأعمدة حتى ${targetScore} نقطة!`
      );
      updatePowerUI();
    }

    function checkWinOrStuck() {
      if (ended) return;
      if (score >= targetScore && crownsCleared >= targetCrowns) {
        ended = true;
        const bonus = (blastsLeft + rerollsLeft) * 35;
        const finalScore = Math.round(score + bonus);
        const stars = finalScore >= targetScore * 1.25 ? 3 : finalScore >= targetScore * 1.05 ? 2 : 1;
        api.onScore(finalScore);
        api.onLevelComplete(level, finalScore, stars);
        SFX.win();
        haptic(25);
        overlay.show({
          title: isBossLevel ? 'فتحت الخزينة الملكية!' : `اكتمل المستوى ${level}!`,
          subtitle: `${W_INFO.name} · ${stageName}`,
          scoreText: `السكور: ${finalScore}`,
          stars,
          buttonText: level < 30 ? `المستوى ${level + 1} ◀` : 'إعادة اللعب',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : restart(),
          secondaryText: 'خريطة المستويات',
          onSecondary: () => api.openLevelPicker()
        });
        return;
      }

      const anyLeft = tray.some(Boolean);
      if (!anyLeft) {
        refillTray();
      }
      const canMove = tray.some(p => p && shapeFitsAnywhere(p.cells));
      if (!canMove && blastsLeft <= 0 && rerollsLeft <= 0) {
        ended = true;
        const isNew = api.onGameOver(Math.round(score));
        SFX.gameover();
        haptic(22);
        overlay.show({
          icon: '👑',
          title: 'امتلأت اللوحة الملكية!',
          subtitle: 'استخدم قنبلة الصليب وتبديل القطع في الوقت المناسب لإكمال الصفوف.',
          scoreText: `السكور: ${Math.round(score)}`,
          isNewBest: isNew,
          buttonText: 'إعادة المحاولة',
          onAction: () => restart(),
          secondaryText: 'المستويات',
          onSecondary: () => api.openLevelPicker()
        });
      }
    }

    function clearFullLines() {
      const fullRows = [];
      const fullCols = [];
      for (let r = 0; r < GRID; r++) {
        if (board[r].every(Boolean)) fullRows.push(r);
      }
      for (let c = 0; c < GRID; c++) {
        let ok = true;
        for (let r = 0; r < GRID; r++) if (!board[r][c]) { ok = false; break; }
        if (ok) fullCols.push(c);
      }

      const lines = fullRows.length + fullCols.length;
      if (lines === 0) {
        combo = 0;
        return;
      }

      combo++;
      const toClear = new Set();
      for (const r of fullRows) for (let c = 0; c < GRID; c++) toClear.add(`${r},${c}`);
      for (const c of fullCols) for (let r = 0; r < GRID; r++) toClear.add(`${r},${c}`);

      let crownsHit = 0;
      toClear.forEach(key => {
        const [r, c] = key.split(',').map(Number);
        const item = board[r][c];
        if (item) {
          const cx = boardX + c * cell + cell * 0.5;
          const cy = boardY + r * cell + cell * 0.5;
          const pal = GEM_PALETTE[item.col];
          fx.burst(cx, cy, item.crown ? '#fde047' : pal.mid, item.crown ? 14 : 6, 130, 220);
          if (item.crown) crownsHit++;
          board[r][c] = null;
        }
      });

      crownsCleared += crownsHit;
      const pts = lines * 45 + (lines > 1 ? lines * 35 : 0) + combo * 20 + crownsHit * 50;
      score += pts;
      SFX.combo(lines + combo);
      haptic(16);
      fx.shake(Math.min(12, 4 + lines * 3));
      fx.freeze(0.025);
      fx.popup(W * 0.5, boardY + actualBoard * 0.48, lines > 1 ? `✨ كومبو ×${lines}! +${pts}` : `+${pts}`, '#fde047', lines > 1 ? 18 : 15);
      if (crownsHit > 0) fx.popup(W * 0.5, boardY + actualBoard * 0.36, `👑 +${crownsHit} تاج ذهبي!`, '#fbbf24', 16);
    }

    function placePiece(slot, r0, c0) {
      const piece = tray[slot];
      if (!piece || !canPlace(piece.cells, r0, c0)) return false;
      for (const [dc, dr] of piece.cells) {
        board[r0 + dr][c0 + dc] = { col: piece.col, crown: false };
      }
      score += piece.cells.length * 6;
      tray[slot] = null;
      selectedSlot = -1;
      SFX.putt();
      haptic(8);
      clearFullLines();
      api.onScore(Math.round(score));
      checkWinOrStuck();
      return true;
    }

    function triggerCrossBlast() {
      if (ended || paused || blastsLeft <= 0) return;
      // Pick row and col with most blocks
      let bestR = 3, bestRC = -1, bestC = 3, bestCC = -1;
      for (let r = 0; r < GRID; r++) {
        const cnt = board[r].filter(Boolean).length;
        if (cnt > bestRC) { bestRC = cnt; bestR = r; }
      }
      for (let c = 0; c < GRID; c++) {
        let cnt = 0;
        for (let r = 0; r < GRID; r++) if (board[r][c]) cnt++;
        if (cnt > bestCC) { bestCC = cnt; bestC = c; }
      }
      if (bestRC <= 0 && bestCC <= 0) return;

      blastsLeft--;
      let hit = 0;
      for (let i = 0; i < GRID; i++) {
        [[bestR, i], [i, bestC]].forEach(([r, c]) => {
          const item = board[r][c];
          if (item) {
            const cx = boardX + c * cell + cell * 0.5;
            const cy = boardY + r * cell + cell * 0.5;
            fx.burst(cx, cy, '#fbbf24', 8, 150, 180);
            if (item.crown) crownsCleared++;
            board[r][c] = null;
            hit++;
          }
        });
      }
      score += hit * 12;
      SFX.explode();
      haptic(22);
      fx.shake(12);
      fx.flash(0.28);
      fx.popup(W * 0.5, boardY + actualBoard * 0.5, '💥 تفجير الصليب الملكي!', '#fde047', 17);
      api.onScore(Math.round(score));
      updatePowerUI();
      checkWinOrStuck();
    }

    function triggerReroll() {
      if (ended || paused || rerollsLeft <= 0) return;
      rerollsLeft--;
      SFX.swoosh();
      haptic(10);
      refillTray();
      selectedSlot = -1;
      fx.popup(W * 0.5, trayY + 24, '🔄 قطع جديدة!', '#7dd3fc', 15);
      updatePowerUI();
      checkWinOrStuck();
    }

    function getShapeBounds(cells) {
      let maxC = 0, maxR = 0;
      for (const [c, r] of cells) { if (c > maxC) maxC = c; if (r > maxR) maxR = r; }
      return { w: maxC + 1, h: maxR + 1 };
    }

    function getTraySlotRect(slot) {
      const sw = (W - 24) / 3;
      return { x: 12 + slot * sw, y: trayY, w: sw, h: trayH - 6 };
    }

    function computeDropCell(piece, px, py) {
      const b = getShapeBounds(piece.cells);
      const liftY = py - 54;
      const topLeftX = px - (b.w * cell) * 0.5;
      const topLeftY = liftY - (b.h * cell) * 0.5;
      const c0 = Math.round((topLeftX - boardX) / cell);
      const r0 = Math.round((topLeftY - boardY) / cell);
      return { r0, c0 };
    }

    function getCanvasPt(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function onPtrDown(e) {
      if (ended || paused) return;
      const pt = getCanvasPt(e);

      // Check tray slots first
      for (let s = 0; s < 3; s++) {
        if (!tray[s]) continue;
        const r = getTraySlotRect(s);
        if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y - 6 && pt.y <= r.y + r.h + 10) {
          drag.active = true;
          drag.slot = s;
          drag.x = pt.x;
          drag.y = pt.y;
          selectedSlot = s;
          const dc = computeDropCell(tray[s], pt.x, pt.y);
          drag.hoverR = dc.r0; drag.hoverC = dc.c0;
          SFX.tap();
          return;
        }
      }

      // Tap-to-place if a tray piece was previously selected
      if (selectedSlot >= 0 && tray[selectedSlot]) {
        const piece = tray[selectedSlot];
        const b = getShapeBounds(piece.cells);
        const c0 = Math.floor((pt.x - boardX) / cell - (b.w - 1) * 0.5);
        const r0 = Math.floor((pt.y - boardY) / cell - (b.h - 1) * 0.5);
        placePiece(selectedSlot, r0, c0);
      }
    }

    function onPtrMove(e) {
      if (!drag.active || ended || paused) return;
      const pt = getCanvasPt(e);
      drag.x = pt.x;
      drag.y = pt.y;
      const piece = tray[drag.slot];
      if (piece) {
        const dc = computeDropCell(piece, pt.x, pt.y);
        drag.hoverR = dc.r0;
        drag.hoverC = dc.c0;
      }
    }

    function onPtrUp() {
      if (!drag.active) return;
      const piece = tray[drag.slot];
      if (piece && canPlace(piece.cells, drag.hoverR, drag.hoverC)) {
        placePiece(drag.slot, drag.hoverR, drag.hoverC);
      }
      drag.active = false;
      drag.slot = -1;
    }

    canvas.addEventListener('pointerdown', onPtrDown);
    window.addEventListener('pointermove', onPtrMove);
    window.addEventListener('pointerup', onPtrUp);
    window.addEventListener('pointercancel', onPtrUp);
    btnBlast.addEventListener('click', triggerCrossBlast);
    btnReroll.addEventListener('click', triggerReroll);

    function drawGemCell(x, y, sz, colIdx, isCrown = false, alpha = 1) {
      const pal = GEM_PALETTE[colIdx % GEM_PALETTE.length];
      ctx.save();
      ctx.globalAlpha = alpha;
      const pad = 2;
      const w = sz - pad * 2;
      const g = ctx.createLinearGradient(x + pad, y + pad, x + pad + w, y + pad + w);
      g.addColorStop(0, pal.hi);
      g.addColorStop(0.45, pal.mid);
      g.addColorStop(1, pal.lo);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad, w, w, Math.max(4, sz * 0.2));
      ctx.fill();

      // Inner crystal facet bevel
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.roundRect(x + pad + 3, y + pad + 3, w - 6, (w - 6) * 0.42, 3);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.38)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(x + pad + 0.5, y + pad + 0.5, w - 1, w - 1, Math.max(4, sz * 0.2));
      ctx.stroke();

      if (isCrown) {
        Draw.crown(ctx, x + sz * 0.5, y + sz * 0.52, sz * 0.34);
      }
      ctx.restore();
    }

    function render() {
      fx.beginShake(ctx);

      // 1. Royal Hall Background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, W_INFO.bgA);
      bg.addColorStop(1, W_INFO.bgB);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(255,235,180,0.045)', 3);

      // 2. Carved Board Frame
      ctx.fillStyle = W_INFO.boardBg;
      ctx.strokeStyle = W_INFO.frameCol;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(boardX - 6, boardY - 6, actualBoard + 12, actualBoard + 12, 14);
      ctx.fill();
      ctx.stroke();

      // Compute preview clear highlights if dragging valid piece
      const previewRows = new Set();
      const previewCols = new Set();
      let dragValid = false;
      const dragPiece = drag.active ? tray[drag.slot] : null;
      if (dragPiece && canPlace(dragPiece.cells, drag.hoverR, drag.hoverC)) {
        dragValid = true;
        const tempSet = new Set(dragPiece.cells.map(([dc, dr]) => `${drag.hoverR + dr},${drag.hoverC + dc}`));
        for (let r = 0; r < GRID; r++) {
          let ok = true;
          for (let c = 0; c < GRID; c++) if (!board[r][c] && !tempSet.has(`${r},${c}`)) { ok = false; break; }
          if (ok) previewRows.add(r);
        }
        for (let c = 0; c < GRID; c++) {
          let ok = true;
          for (let r = 0; r < GRID; r++) if (!board[r][c] && !tempSet.has(`${r},${c}`)) { ok = false; break; }
          if (ok) previewCols.add(c);
        }
      }

      // 3. 8×8 Cells & Gems
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          const cx = boardX + c * cell;
          const cy = boardY + r * cell;
          const willClear = previewRows.has(r) || previewCols.has(c);

          ctx.fillStyle = willClear ? 'rgba(251,191,36,0.28)' : W_INFO.cellBg;
          ctx.beginPath();
          ctx.roundRect(cx + 2, cy + 2, cell - 4, cell - 4, 5);
          ctx.fill();

          const item = board[r][c];
          if (item) {
            drawGemCell(cx, cy, cell, item.col, item.crown, 1);
            if (willClear) {
              ctx.strokeStyle = '#fde047';
              ctx.lineWidth = 2;
              ctx.strokeRect(cx + 2, cy + 2, cell - 4, cell - 4);
            }
          }
        }
      }

      // 4. Ghost Preview on Board
      if (dragValid && dragPiece) {
        for (const [dc, dr] of dragPiece.cells) {
          const cx = boardX + (drag.hoverC + dc) * cell;
          const cy = boardY + (drag.hoverR + dr) * cell;
          drawGemCell(cx, cy, cell, dragPiece.col, false, 0.45);
        }
      }

      // 5. Piece Tray (3 Slots)
      for (let s = 0; s < 3; s++) {
        const rect = getTraySlotRect(s);
        ctx.fillStyle = selectedSlot === s ? 'rgba(56,189,248,0.18)' : 'rgba(255,255,255,0.06)';
        ctx.strokeStyle = selectedSlot === s ? '#38bdf8' : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(rect.x + 3, rect.y + 4, rect.w - 6, rect.h - 8, 12);
        ctx.fill();
        ctx.stroke();

        const piece = tray[s];
        if (!piece || (drag.active && drag.slot === s)) continue;
        const b = getShapeBounds(piece.cells);
        const mini = Math.min(20, Math.floor((rect.w - 20) / Math.max(b.w, b.h)));
        const ox = rect.x + (rect.w - b.w * mini) * 0.5;
        const oy = rect.y + (rect.h - b.h * mini) * 0.5;
        const fits = shapeFitsAnywhere(piece.cells);
        for (const [dc, dr] of piece.cells) {
          drawGemCell(ox + dc * mini, oy + dr * mini, mini, piece.col, false, fits ? 1 : 0.35);
        }
      }

      // 6. Actively Dragged Floating Piece
      if (drag.active && dragPiece) {
        const b = getShapeBounds(dragPiece.cells);
        const drawSz = cell * 0.96;
        const ox = drag.x - (b.w * drawSz) * 0.5;
        const oy = (drag.y - 54) - (b.h * drawSz) * 0.5;
        for (const [dc, dr] of dragPiece.cells) {
          drawGemCell(ox + dc * drawSz, oy + dr * drawSz, drawSz, dragPiece.col, false, 0.95);
        }
      }

      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // 7. Top Cinema Glass HUD
      Draw.hudPill(ctx, 10, 8, W - 20, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '800 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`⭐ ${Math.round(score)}/${targetScore}`, 20, 24);
      Draw.hudBar(ctx, 20, 31, (W - 40) * 0.56, 7, score / targetScore, '#38bdf8', '#fbbf24');

      ctx.textAlign = 'right';
      ctx.fillStyle = targetCrowns > 0 ? '#fbbf24' : '#7dd3fc';
      ctx.fillText(
        targetCrowns > 0 ? `👑 التيجان ${crownsCleared}/${targetCrowns}` : `✨ كومبو ×${Math.max(1, combo)}`,
        W - 20, 31
      );
      ctx.restore();
    }

    function loop(ts) {
      if (destroyed || paused) { rafId = null; return; }
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      elapsed += dt;
      fx.update(dt);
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
        window.removeEventListener('pointermove', onPtrMove);
        window.removeEventListener('pointerup', onPtrUp);
        window.removeEventListener('pointercancel', onPtrUp);
      }
    };
  });
})();
