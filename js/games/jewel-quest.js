/* =====================================================================
 * GAME 17: مملكة الجواهر (Jewel Quest) — 30 Levels · 3 Worlds · Match-3
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    { name: 'خزينة السلطان', bg: ['#090d24', '#172554'], border: '#f59e0b', tileA: '#1e293b', tileB: '#162033' },
    { name: 'كهف الكريستال الجليدي', bg: ['#041322', '#0c4a6e'], border: '#38bdf8', tileA: '#13314a', tileB: '#0f273d' },
    { name: 'معبد الشمس الأسطوري', bg: ['#120b05', '#422006'], border: '#fde047', tileA: '#291a0d', tileB: '#21140a' }
  ];

  const GEMS = [
    { id: 0, hi: '#fda4af', mid: '#e11d48', lo: '#881337', shape: 'ruby' },
    { id: 1, hi: '#bae6fd', mid: '#0284c7', lo: '#0c4a6e', shape: 'sapphire' },
    { id: 2, hi: '#a7f3d0', mid: '#10b981', lo: '#064e3b', shape: 'emerald' },
    { id: 3, hi: '#fef08a', mid: '#f59e0b', lo: '#92400e', shape: 'gold' },
    { id: 4, hi: '#e9d5ff', mid: '#9333ea', lo: '#4c1d95', shape: 'amethyst' },
    { id: 5, hi: '#fed7aa', mid: '#ea580c', lo: '#7c2d12', shape: 'amber' }
  ];

  registerGame('jewel-quest', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.58, 445);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const world = WORLDS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const N = 7;
    const NUM_TYPES = worldIdx === 2 ? 6 : 5;
    const MOVES_LIMIT = Math.max(16, 22 + Math.floor(subLvl / 3));
    const TARGET_SCORE = 480 + (level - 1) * 70;
    const HAS_ICE = level >= 8;

    const BOARD_SIZE = Math.min(W - 24, H - 64);
    const CELL = BOARD_SIZE / N;
    const OX = (W - BOARD_SIZE) / 2;
    const OY = 46;

    // Shuffle + Golden Hammer powerup bar below board
    const bar = document.createElement('div');
    bar.className = 'grid grid-cols-2 gap-2.5 w-full select-none';
    bar.style.maxWidth = W + 'px';
    wrap.appendChild(bar);

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, movesLeft = MOVES_LIMIT, combo = 0;
    let shuffleLeft = 2, hammerLeft = 2, hammerMode = false;

    let board = []; // N x N of { type, special: null|'line'|'bomb', yOff, scale }
    let ice = [];   // N x N boolean
    let selected = null;
    let busy = false, resolveTimer = 0;

    function countIce() {
      let n = 0;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (ice[r][c]) n++;
      return n;
    }

    function renderBar() {
      bar.innerHTML = `
        <button type="button" data-jq="shuf" ${shuffleLeft <= 0 ? 'disabled' : ''} class="btn-tactile h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] text-xs font-extrabold flex items-center justify-center gap-1.5 ${shuffleLeft <= 0 ? 'opacity-45' : ''}">
          <span>🔀</span><span>خلط الجواهر (${shuffleLeft})</span>
        </button>
        <button type="button" data-jq="ham" ${hammerLeft <= 0 ? 'disabled' : ''} class="btn-tactile h-11 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1.5 ${
          hammerMode ? 'bg-amber-500 text-white border-amber-300' : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
        } ${hammerLeft <= 0 ? 'opacity-45' : ''}">
          <span>🔨</span><span>${hammerMode ? 'اختر جوهرة!' : `مطرقة (${hammerLeft})`}</span>
        </button>`;
      bar.querySelector('[data-jq="shuf"]').onclick = () => {
        if (!running || paused || busy || shuffleLeft <= 0) return;
        shuffleLeft--; hammerMode = false;
        shuffleBoard();
        SFX.swish(); haptic(10);
        fx.popup(W / 2, H / 2, '🔀 تم الخلط!', '#38bdf8', 16);
        renderBar();
      };
      bar.querySelector('[data-jq="ham"]').onclick = () => {
        if (!running || paused || busy || hammerLeft <= 0) return;
        hammerMode = !hammerMode; selected = null;
        SFX.tap(); haptic(8);
        renderBar();
      };
    }

    function randType() { return Math.floor(Math.random() * NUM_TYPES); }

    function findMatches() {
      const groups = [];
      // Horizontal
      for (let r = 0; r < N; r++) {
        let c = 0;
        while (c < N) {
          const t = board[r][c] ? board[r][c].type : -1;
          let k = c + 1;
          while (k < N && board[r][k] && board[r][k].type === t) k++;
          if (t >= 0 && k - c >= 3) {
            const cells = [];
            for (let x = c; x < k; x++) cells.push([r, x]);
            groups.push(cells);
          }
          c = k;
        }
      }
      // Vertical
      for (let c = 0; c < N; c++) {
        let r = 0;
        while (r < N) {
          const t = board[r][c] ? board[r][c].type : -1;
          let k = r + 1;
          while (k < N && board[k][c] && board[k][c].type === t) k++;
          if (t >= 0 && k - r >= 3) {
            const cells = [];
            for (let y = r; y < k; y++) cells.push([y, c]);
            groups.push(cells);
          }
          r = k;
        }
      }
      return groups;
    }

    function hasValidMove() {
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          for (const [dr, dc] of [[0, 1], [1, 0]]) {
            const nr = r + dr, nc = c + dc;
            if (nr >= N || nc >= N) continue;
            const tmp = board[r][c]; board[r][c] = board[nr][nc]; board[nr][nc] = tmp;
            const ok = findMatches().length > 0;
            board[nr][nc] = board[r][c]; board[r][c] = tmp;
            if (ok) return true;
          }
        }
      }
      return false;
    }

    function shuffleBoard() {
      for (let tries = 0; tries < 25; tries++) {
        for (let r = 0; r < N; r++) {
          for (let c = 0; c < N; c++) {
            board[r][c] = { type: randType(), special: null, yOff: -16, scale: 1 };
          }
        }
        // Clear initial accidental matches
        for (let pass = 0; pass < 4; pass++) {
          const m = findMatches();
          if (!m.length) break;
          m.forEach(g => g.forEach(([r, c]) => { board[r][c].type = (board[r][c].type + 1) % NUM_TYPES; }));
        }
        if (findMatches().length === 0 && hasValidMove()) break;
      }
    }

    function buildLevel() {
      fx.clear();
      score = 0; movesLeft = MOVES_LIMIT; combo = 0; elapsed = 0;
      shuffleLeft = 2; hammerLeft = 2; hammerMode = false;
      selected = null; busy = false; resolveTimer = 0;

      board = Array.from({ length: N }, () => Array(N).fill(null));
      ice = Array.from({ length: N }, () => Array(N).fill(false));
      if (HAS_ICE) {
        const iceCount = Math.min(14, 4 + Math.floor((level - 7) * 0.55));
        for (let i = 0; i < iceCount; i++) {
          const r = 2 + (i % 3);
          const c = 1 + ((i * 2 + level) % (N - 2));
          ice[r][c] = true;
        }
      }
      shuffleBoard();
      renderBar();

      api.onScore(0);
      const iceGoal = countIce() > 0 ? `وكسر ${countIce()} جليد ` : '';
      api.onGoal(`${world.name} · حقق ${TARGET_SCORE} نقطة ${iceGoal}(${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function cellCenter(r, c) {
      return { x: OX + c * CELL + CELL / 2, y: OY + r * CELL + CELL / 2 };
    }

    function triggerSpecialAndCollect(toRemove) {
      const extra = new Set(toRemove);
      const q = [...toRemove];
      while (q.length) {
        const key = q.shift();
        const [r, c] = key.split(',').map(Number);
        const cell = board[r][c];
        if (!cell || !cell.special) continue;
        const p = cellCenter(r, c);
        if (cell.special === 'line') {
          SFX.laser(); fx.ring(p.x, p.y, '#38bdf8', 70);
          for (let k = 0; k < N; k++) {
            const k1 = `${r},${k}`, k2 = `${k},${c}`;
            if (!extra.has(k1)) { extra.add(k1); q.push(k1); }
            if (!extra.has(k2)) { extra.add(k2); q.push(k2); }
          }
        } else if (cell.special === 'bomb') {
          SFX.explode(); fx.shake(8); fx.ring(p.x, p.y, '#fde047', 82);
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = r + dr, nc = c + dc;
              if (nr >= 0 && nr < N && nc >= 0 && nc < N) {
                const nk = `${nr},${nc}`;
                if (!extra.has(nk)) { extra.add(nk); q.push(nk); }
              }
            }
          }
        }
      }
      return extra;
    }

    function resolveMatches() {
      const groups = findMatches();
      if (!groups.length) {
        busy = false;
        combo = 0;
        if (!hasValidMove()) {
          shuffleBoard();
          fx.popup(W / 2, H / 2, '🔀 خلط تلقائي!', '#38bdf8', 15);
        }
        checkEnd();
        return;
      }

      combo++;
      const toRemove = new Set();
      const spawns = [];
      groups.forEach(g => {
        g.forEach(([r, c]) => toRemove.add(`${r},${c}`));
        if (g.length === 4) {
          const [sr, sc] = g[1];
          spawns.push({ r: sr, c: sc, type: board[sr][sc].type, special: 'line' });
        } else if (g.length >= 5) {
          const [sr, sc] = g[2];
          spawns.push({ r: sr, c: sc, type: board[sr][sc].type, special: 'bomb' });
        }
      });

      const finalSet = triggerSpecialAndCollect(toRemove);
      let cleared = 0;
      let sumX = 0, sumY = 0;
      finalSet.forEach(k => {
        const [r, c] = k.split(',').map(Number);
        const cell = board[r][c];
        if (!cell) return;
        const p = cellCenter(r, c);
        sumX += p.x; sumY += p.y;
        fx.burst(p.x, p.y, GEMS[cell.type].mid, 7, 130);
        if (ice[r][c]) {
          ice[r][c] = false;
          fx.burst(p.x, p.y, '#bae6fd', 10, 150);
          score += 40;
        }
        board[r][c] = null;
        cleared++;
      });

      // Place newly created special lightning/bomb gems
      spawns.forEach(sp => {
        board[sp.r][sp.c] = { type: sp.type, special: sp.special, yOff: 0, scale: 1.25 };
        const p = cellCenter(sp.r, sp.c);
        fx.popup(p.x, p.y - 10, sp.special === 'bomb' ? '💥 قنبلة جواهر!' : '⚡ جوهرة البرق!', '#fde047', 15);
      });

      const pts = cleared * 30 * combo;
      score += pts; api.onScore(score);
      SFX.combo(Math.min(4, combo + (cleared >= 4 ? 1 : 0))); haptic(10);
      if (cleared > 0) {
        fx.popup(sumX / cleared, sumY / cleared - 10, combo >= 2 ? `كومبو ×${combo}! +${pts}` : `+${pts}`, '#fde047', 16);
      }

      // Gravity drop & refill columns
      for (let c = 0; c < N; c++) {
        let writeR = N - 1;
        for (let r = N - 1; r >= 0; r--) {
          if (board[r][c]) {
            if (writeR !== r) {
              board[writeR][c] = board[r][c];
              board[writeR][c].yOff = -(writeR - r) * CELL;
              board[r][c] = null;
            }
            writeR--;
          }
        }
        for (let r = writeR; r >= 0; r--) {
          board[r][c] = { type: randType(), special: null, yOff: -(writeR + 1 - r) * CELL - 24, scale: 1 };
        }
      }
      busy = true;
      resolveTimer = 0.24;
    }

    function checkEnd() {
      const remIce = countIce();
      if (score >= TARGET_SCORE && remIce === 0) {
        running = false;
        const stars = movesLeft >= 6 ? 3 : (movesLeft >= 2 ? 2 : 1);
        score += movesLeft * 45; api.onScore(score);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `ملك الجواهر! المستوى ${level}`,
          subtitle: `${world.name} · متبقي ${movesLeft} حركات`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      } else if (movesLeft <= 0) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({
          title: 'انتهت الحركات!',
          subtitle: remIce > 0 ? `تبقّى ${remIce} بلاطة جليد` : `حققت ${score} من ${TARGET_SCORE}`,
          scoreText: `النقاط: ${score}`,
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
      }
    }

    function trySwap(r1, c1, r2, c2) {
      if (busy || !running || paused) return;
      if (r2 < 0 || r2 >= N || c2 < 0 || c2 >= N) return;
      if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;

      const a = board[r1][c1], b = board[r2][c2];
      board[r1][c1] = b; board[r2][c2] = a;
      if (findMatches().length > 0) {
        movesLeft--;
        selected = null;
        combo = 0;
        resolveMatches();
      } else {
        // Invalid swap — bounce back
        board[r1][c1] = a; board[r2][c2] = b;
        SFX.tap(); haptic(6);
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      // Smooth gem fall animation
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const g = board[r][c];
          if (!g) continue;
          if (g.yOff < 0) g.yOff = Math.min(0, g.yOff + 420 * dt);
          if (g.scale > 1) g.scale = Math.max(1, g.scale - dt * 2.5);
        }
      }

      if (busy) {
        resolveTimer -= dt;
        if (resolveTimer <= 0) resolveMatches();
      }
    }

    function drawGem(cx, cy, r, gem, special) {
      const col = GEMS[gem % GEMS.length];
      if (special) Draw.ambientGlow(ctx, cx, cy, r * 1.9, special === 'bomb' ? '#fde047' : '#38bdf8', 0.42);
      ctx.save(); ctx.translate(cx, cy);
      const g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, col.hi); g.addColorStop(0.5, col.mid); g.addColorStop(1, col.lo);
      ctx.fillStyle = g;
      ctx.beginPath();
      if (col.shape === 'ruby') {
        ctx.moveTo(0, -r); ctx.lineTo(r * 0.85, -r * 0.25); ctx.lineTo(r * 0.58, r * 0.9); ctx.lineTo(-r * 0.58, r * 0.9); ctx.lineTo(-r * 0.85, -r * 0.25);
      } else if (col.shape === 'sapphire') {
        ctx.moveTo(0, -r); ctx.lineTo(r * 0.88, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.88, 0);
      } else if (col.shape === 'emerald') {
        ctx.roundRect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56, 5);
      } else if (col.shape === 'gold') {
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + i * Math.PI / 3;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
      } else if (col.shape === 'amethyst') {
        ctx.moveTo(0, -r * 0.95); ctx.lineTo(r * 0.9, r * 0.78); ctx.lineTo(-r * 0.9, r * 0.78);
      } else {
        ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.48)'; ctx.lineWidth = 1.2; ctx.stroke();

      // Crisp inner cut-gem facet highlight polygon
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.62);
      ctx.lineTo(r * 0.42, -r * 0.14);
      ctx.lineTo(0, r * 0.08);
      ctx.lineTo(-r * 0.42, -r * 0.14);
      ctx.closePath(); ctx.fill();

      if (special) {
        ctx.fillStyle = '#ffffff'; ctx.font = '900 13px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(special === 'bomb' ? '💥' : '⚡', 0, 1);
      }
      ctx.restore();
    }

    function draw() {
      fx.beginShake(ctx);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, world.bg[0]); bg.addColorStop(1, world.bg[1]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(253,224,71,0.055)', 3);

      // Subtle floating golden dust sparkles
      for (let i = 0; i < 10; i++) {
        const dx = (i * 53 + 17) % W;
        const dy = ((i * 71 + elapsed * (8 + (i % 3) * 4)) % H);
        const a = 0.25 + Math.abs(Math.sin(elapsed * 2 + i)) * 0.45;
        ctx.fillStyle = `rgba(253,224,71,${a.toFixed(2)})`;
        ctx.beginPath(); ctx.arc(dx, dy, 1.5 + (i % 2) * 0.8, 0, Math.PI * 2); ctx.fill();
      }

      // Gold-framed jewel board
      ctx.fillStyle = 'rgba(2,6,23,0.68)';
      ctx.beginPath(); ctx.roundRect(OX - 6, OY - 6, BOARD_SIZE + 12, BOARD_SIZE + 12, 14); ctx.fill();
      ctx.strokeStyle = world.border; ctx.lineWidth = 2.5; ctx.stroke();

      // Ornate golden corner jewels
      [[OX - 5, OY - 5], [OX + BOARD_SIZE + 5, OY - 5], [OX - 5, OY + BOARD_SIZE + 5], [OX + BOARD_SIZE + 5, OY + BOARD_SIZE + 5]].forEach(([cx, cy]) => {
        Draw.glossySphere(ctx, cx, cy, 4.5, '#fef08a', '#f59e0b', '#92400e', false);
      });

      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const tx = OX + c * CELL, ty = OY + r * CELL;
          ctx.fillStyle = (r + c) % 2 === 0 ? world.tileA : world.tileB;
          ctx.beginPath(); ctx.roundRect(tx + 2, ty + 2, CELL - 4, CELL - 4, 7); ctx.fill();

          if (ice[r][c]) {
            ctx.fillStyle = 'rgba(186, 230, 253, 0.34)';
            ctx.beginPath(); ctx.roundRect(tx + 2, ty + 2, CELL - 4, CELL - 4, 7); ctx.fill();
            ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 1.8; ctx.stroke();
          }

          if (selected && selected.r === r && selected.c === c) {
            Draw.ambientGlow(ctx, tx + CELL / 2, ty + CELL / 2, CELL * 0.72, '#fde047', 0.36);
            ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6;
            ctx.beginPath(); ctx.roundRect(tx + 2, ty + 2, CELL - 4, CELL - 4, 7); ctx.stroke();
          }

          const g = board[r][c];
          if (g) {
            drawGem(tx + CELL / 2, ty + CELL / 2 + g.yOff, CELL * 0.38 * g.scale, g.type, g.special);
          }
        }
      }

      // Top HUD
      const prog = Math.min(1, score / TARGET_SCORE);
      Draw.hudBar(ctx, 12, 8, W - 24, 6, prog, prog >= 1 ? '#22c55e' : '#f59e0b', prog >= 1 ? '#86efac' : '#fde047');
      Draw.hudPill(ctx, 10, 17, 134, 20);
      Draw.hudPill(ctx, W - 82, 17, 72, 20);

      const remIce = countIce();
      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef08a'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`الهدف: ${score}/${TARGET_SCORE}${remIce > 0 ? ` · ❄️${remIce}` : ''}`, 16, 31);
      ctx.textAlign = 'right'; ctx.fillStyle = movesLeft <= 4 ? '#fb7185' : '#e0f2fe';
      ctx.fillText(`الحركات: ${movesLeft}`, W - 16, 31);

      fx.draw(ctx, W, H);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function toCell(e) {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * W;
      const y = ((e.clientY - rect.top) / rect.height) * H;
      const c = Math.floor((x - OX) / CELL);
      const r = Math.floor((y - OY) / CELL);
      if (r < 0 || r >= N || c < 0 || c >= N) return null;
      return { r, c, x, y };
    }

    let dragStart = null;
    const onD = e => {
      if (e.target.closest('button') || !running || paused || busy) return;
      const hit = toCell(e);
      if (!hit) return;

      if (hammerMode) {
        hammerMode = false; hammerLeft--;
        const p = cellCenter(hit.r, hit.c);
        const toSmash = triggerSpecialAndCollect(new Set([`${hit.r},${hit.c}`]));
        toSmash.forEach(k => {
          const [r, c] = k.split(',').map(Number);
          if (ice[r][c]) ice[r][c] = false;
          board[r][c] = null;
        });
        score += toSmash.size * 35; api.onScore(score);
        SFX.explode(); haptic(18); fx.shake(6);
        fx.burst(p.x, p.y, '#fde047', 16, 150);
        fx.popup(p.x, p.y - 12, '🔨 تحطيم!', '#fde047', 15);
        // Drop columns & trigger cascades
        for (let c = 0; c < N; c++) {
          let wR = N - 1;
          for (let r = N - 1; r >= 0; r--) {
            if (board[r][c]) {
              if (wR !== r) { board[wR][c] = board[r][c]; board[wR][c].yOff = -(wR - r) * CELL; board[r][c] = null; }
              wR--;
            }
          }
          for (let r = wR; r >= 0; r--) board[r][c] = { type: randType(), special: null, yOff: -(wR + 1 - r) * CELL - 24, scale: 1 };
        }
        busy = true; resolveTimer = 0.24;
        renderBar();
        return;
      }

      dragStart = hit;
      if (selected) {
        if (Math.abs(selected.r - hit.r) + Math.abs(selected.c - hit.c) === 1) {
          trySwap(selected.r, selected.c, hit.r, hit.c);
          dragStart = null;
          return;
        }
      }
      selected = { r: hit.r, c: hit.c };
      SFX.tap();
    };

    const onM = e => {
      if (!dragStart || busy) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * W;
      const y = ((e.clientY - rect.top) / rect.height) * H;
      const dx = x - dragStart.x, dy = y - dragStart.y;
      if (Math.hypot(dx, dy) > CELL * 0.42) {
        const dr = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
        const dc = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
        const s = dragStart;
        dragStart = null;
        trySwap(s.r, s.c, s.r + dr, s.c + dc);
      }
    };
    const onU = () => { dragStart = null; };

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
