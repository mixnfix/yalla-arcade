/* =====================================================================
 * GAME 8: فقاعات المحيط (Ocean Pop) — 30 Levels · 3 Worlds · Cluster Drops
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    {
      name: 'الشعاب المرجانية',
      bg: ['#0284c7', '#0369a1', '#0c4a6e', '#082f49'],
      beam: 'rgba(186, 230, 253, 0.14)',
      floor: '#0e7490', accent: '#38bdf8'
    },
    {
      name: 'السفينة الغارقة',
      bg: ['#1e1b4b', '#1e3a5f', '#0f172a', '#090d16'],
      beam: 'rgba(253, 224, 71, 0.09)',
      floor: '#1e293b', accent: '#fbbf24'
    },
    {
      name: 'قصر أتلانتس',
      bg: ['#1e1b4b', '#4c1d95', '#0f766e', '#042f2e'],
      beam: 'rgba(167, 243, 208, 0.14)',
      floor: '#134e4a', accent: '#c084fc'
    }
  ];

  const COLORS = [
    { name: 'red',    hi: '#fda4af', mid: '#f43f5e', lo: '#881337' },
    { name: 'gold',   hi: '#fef08a', mid: '#f59e0b', lo: '#78350f' },
    { name: 'cyan',   hi: '#bae6fd', mid: '#0ea5e9', lo: '#0c4a6e' },
    { name: 'green',  hi: '#bbf7d0', mid: '#10b981', lo: '#064e3b' },
    { name: 'purple', hi: '#e9d5ff', mid: '#a855f7', lo: '#4c1d95' },
    { name: 'pink',   hi: '#fbcfe8', mid: '#ec4899', lo: '#831843' }
  ];

  registerGame('ocean-pop', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.58, 468);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const world = WORLDS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;
    const NUM_COLORS = Math.min(6, 4 + Math.floor(level / 9));

    const COLS = 10;
    const R = Math.min(17.5, Math.floor(((W - 18) / (COLS * 2)) * 10) / 10);
    const ROW_H = R * 1.72;
    const TOP_Y = 36;
    const LEFT_X = (W - (COLS * R * 2)) / 2 + R;
    const DANGER_Y = H - 86;
    const SHOOTER_X = W / 2, SHOOTER_Y = H - 40;

    // Powerup & Swap bar below canvas
    const bar = document.createElement('div');
    bar.className = 'grid grid-cols-3 gap-2 w-full select-none';
    bar.style.maxWidth = W + 'px';
    wrap.appendChild(bar);

    const ambBubbles = Array.from({ length: 16 }, (_, i) => ({
      x: (i * 37 + 15) % W, y: (i * 53) % H, r: 2 + (i % 4), v: 18 + (i % 3) * 12
    }));

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let grid = []; // grid[row][col] = null | { colIdx, special }
    let score = 0, shotsLeft = 24, totalShots = 24;
    let curColor = 0, nextColor = 1, curSpecial = null;
    let pearlLeft = 2, bombLeft = 1;
    let aimAngle = -Math.PI / 2, aiming = false;
    let flying = null, falling = [];

    function colsInRow(r) { return r % 2 === 0 ? COLS : COLS - 1; }
    function cellPos(r, c) {
      const offset = (r % 2 === 1) ? R : 0;
      return { x: LEFT_X + c * (R * 2) + offset, y: TOP_Y + r * ROW_H };
    }

    function neighbors(r, c) {
      const even = r % 2 === 0;
      const dirs = even
        ? [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]]
        : [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]];
      const out = [];
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < grid.length && nc >= 0 && nc < colsInRow(nr)) out.push([nr, nc]);
      }
      return out;
    }

    function activeColors() {
      const set = new Set();
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (grid[r][c] && grid[r][c].colIdx >= 0) set.add(grid[r][c].colIdx);
        }
      }
      return set.size ? [...set] : [0];
    }

    function pickColor() {
      const avail = activeColors();
      return avail[Math.floor(Math.random() * avail.length)];
    }

    function countRemaining() {
      let n = 0;
      for (const row of grid) for (const cell of row) if (cell) n++;
      return n;
    }

    function renderBar() {
      bar.innerHTML = `
        <button type="button" data-op="swap" class="btn-tactile h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-1.5 text-xs font-extrabold text-[var(--foreground)]">
          <span>🔄</span><span>تبديل</span>
        </button>
        <button type="button" data-op="pearl" ${pearlLeft <= 0 ? 'disabled' : ''} class="btn-tactile h-11 rounded-xl border flex items-center justify-center gap-1 text-xs font-extrabold ${
          curSpecial === 'pearl' ? 'bg-amber-500 text-white border-amber-300' : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
        } ${pearlLeft <= 0 ? 'opacity-45' : ''}">
          <span>★</span><span>لؤلؤة (${pearlLeft})</span>
        </button>
        <button type="button" data-op="bomb" ${bombLeft <= 0 ? 'disabled' : ''} class="btn-tactile h-11 rounded-xl border flex items-center justify-center gap-1 text-xs font-extrabold ${
          curSpecial === 'bomb' ? 'bg-rose-500 text-white border-rose-300' : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
        } ${bombLeft <= 0 ? 'opacity-45' : ''}">
          <span>💣</span><span>قنبلة (${bombLeft})</span>
        </button>`;

      bar.querySelector('[data-op="swap"]').onclick = () => {
        if (!running || paused || flying) return;
        SFX.tap(); haptic(6);
        const tmp = curColor; curColor = nextColor; nextColor = tmp;
        curSpecial = null; renderBar();
      };
      bar.querySelector('[data-op="pearl"]').onclick = () => {
        if (!running || paused || flying || pearlLeft <= 0) return;
        SFX.tap(); haptic(8);
        curSpecial = curSpecial === 'pearl' ? null : 'pearl'; renderBar();
      };
      bar.querySelector('[data-op="bomb"]').onclick = () => {
        if (!running || paused || flying || bombLeft <= 0) return;
        SFX.tap(); haptic(8);
        curSpecial = curSpecial === 'bomb' ? null : 'bomb'; renderBar();
      };
    }

    function buildLevel() {
      fx.clear();
      score = 0; flying = null; falling = [];
      curSpecial = null;
      pearlLeft = worldIdx >= 1 ? 2 : 1;
      bombLeft = worldIdx === 2 ? 2 : 1;

      const initRows = Math.min(7, 4 + Math.floor(subLvl / 3) + (worldIdx > 0 ? 1 : 0));
      grid = Array.from({ length: 13 }, (_, r) => Array(colsInRow(r)).fill(null));

      // Deterministic fun cluster patterns so matches are rewarding and fair!
      const pattern = level % 5;
      let s = level * 97 + 13;
      const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s % 1000) / 1000; };

      for (let r = 0; r < initRows; r++) {
        const cols = colsInRow(r);
        for (let c = 0; c < cols; c++) {
          let place = true;
          if (pattern === 1 && r >= 2 && (c === 0 || c === cols - 1)) place = false;
          if (pattern === 2 && r >= 3 && Math.abs(c - cols / 2) > (initRows - r + 1.5)) place = false;
          if (pattern === 3 && r % 2 === 1 && c === Math.floor(cols / 2)) place = false;
          if (pattern === 4 && r >= 2 && (c + r) % 4 === 0) place = false;
          if (!place) continue;
          // Slight color clustering so kids can trigger awesome chain pops!
          let colIdx;
          if (c > 0 && grid[r][c - 1] && rand() < 0.45) colIdx = grid[r][c - 1].colIdx;
          else if (r > 0 && grid[r - 1][Math.min(c, colsInRow(r - 1) - 1)] && rand() < 0.32) colIdx = grid[r - 1][Math.min(c, colsInRow(r - 1) - 1)].colIdx;
          else colIdx = Math.floor(rand() * NUM_COLORS);
          grid[r][c] = { colIdx };
        }
      }

      const rem = countRemaining();
      totalShots = Math.max(18, Math.ceil(rem * 0.72) + 8);
      shotsLeft = totalShots;
      curColor = pickColor();
      nextColor = pickColor();
      renderBar();

      api.onScore(0);
      api.onGoal(`${world.name} · فجّر كل الفقاعات (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function snapBubble(b) {
      // Find closest empty grid cell
      let bestR = 0, bestC = 0, bestD = 1e9;
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (grid[r][c]) continue;
          const p = cellPos(r, c);
          const d = Phys.dist(b.x, b.y, p.x, p.y);
          if (d < bestD) { bestD = d; bestR = r; bestC = c; }
        }
      }

      const pos = cellPos(bestR, bestC);
      if (b.special === 'bomb') {
        SFX.explode(); haptic(24); fx.shake(9);
        fx.ring(pos.x, pos.y, '#fb7185', 86);
        let popped = 0;
        for (let r = 0; r < grid.length; r++) {
          for (let c = 0; c < grid[r].length; c++) {
            if (!grid[r][c]) continue;
            const p = cellPos(r, c);
            if (Phys.dist(p.x, p.y, pos.x, pos.y) <= R * 4.4) {
              const col = COLORS[grid[r][c].colIdx];
              fx.burst(p.x, p.y, col.mid, 7, 140);
              grid[r][c] = null; popped++;
            }
          }
        }
        score += popped * 30 + 50;
        fx.popup(pos.x, pos.y - 12, `💣 انفجار! +${popped * 30 + 50}`, '#fda4af', 16);
      } else if (b.special === 'pearl') {
        // Match every color adjacent to landing spot!
        const adjColors = new Set();
        for (const [nr, nc] of neighbors(bestR, bestC)) {
          if (grid[nr][nc]) adjColors.add(grid[nr][nc].colIdx);
        }
        const toPop = new Set();
        const queue = [];
        for (const [nr, nc] of neighbors(bestR, bestC)) {
          if (grid[nr][nc] && adjColors.has(grid[nr][nc].colIdx)) {
            const k = `${nr},${nc}`;
            toPop.add(k); queue.push([nr, nc, grid[nr][nc].colIdx]);
          }
        }
        while (queue.length) {
          const [cr, cc, targetCol] = queue.shift();
          for (const [nr, nc] of neighbors(cr, cc)) {
            const k = `${nr},${nc}`;
            if (!toPop.has(k) && grid[nr][nc] && grid[nr][nc].colIdx === targetCol) {
              toPop.add(k); queue.push([nr, nc, targetCol]);
            }
          }
        }
        SFX.combo(3); haptic(18);
        fx.ring(pos.x, pos.y, '#fde047', 74);
        let popped = 0;
        toPop.forEach(k => {
          const [pr, pc] = k.split(',').map(Number);
          const p = cellPos(pr, pc);
          const col = COLORS[grid[pr][pc].colIdx];
          fx.burst(p.x, p.y, col.mid, 8, 150);
          grid[pr][pc] = null; popped++;
        });
        score += popped * 35 + 40;
        fx.popup(pos.x, pos.y - 12, `★ اللؤلؤة الذهبية! +${popped * 35 + 40}`, '#fde047', 16);
      } else {
        grid[bestR][bestC] = { colIdx: b.colIdx };
        // Flood-fill matching group
        const visited = new Set([`${bestR},${bestC}`]);
        const group = [[bestR, bestC]];
        const q = [[bestR, bestC]];
        while (q.length) {
          const [cr, cc] = q.shift();
          for (const [nr, nc] of neighbors(cr, cc)) {
            const k = `${nr},${nc}`;
            if (!visited.has(k) && grid[nr][nc] && grid[nr][nc].colIdx === b.colIdx) {
              visited.add(k); group.push([nr, nc]); q.push([nr, nc]);
            }
          }
        }
        if (group.length >= 3) {
          SFX.combo(Math.min(4, group.length - 1)); haptic(12);
          const col = COLORS[b.colIdx];
          group.forEach(([pr, pc]) => {
            const p = cellPos(pr, pc);
            fx.burst(p.x, p.y, col.mid, 8, 145);
            grid[pr][pc] = null;
          });
          const pts = group.length * 25 + (group.length >= 5 ? 60 : 0);
          score += pts;
          fx.ring(pos.x, pos.y, col.hi, 52);
          fx.popup(pos.x, pos.y - 10, group.length >= 5 ? `رائع! +${pts}` : `+${pts}`, col.hi, 15);
        } else {
          SFX.tap(); haptic(5);
        }
      }

      // Drop floating disconnected clusters!
      const anchored = new Set();
      const aq = [];
      for (let c = 0; c < grid[0].length; c++) {
        if (grid[0][c]) { anchored.add(`0,${c}`); aq.push([0, c]); }
      }
      while (aq.length) {
        const [cr, cc] = aq.shift();
        for (const [nr, nc] of neighbors(cr, cc)) {
          const k = `${nr},${nc}`;
          if (!anchored.has(k) && grid[nr][nc]) { anchored.add(k); aq.push([nr, nc]); }
        }
      }
      let dropped = 0;
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (grid[r][c] && !anchored.has(`${r},${c}`)) {
            const p = cellPos(r, c);
            falling.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 60, colIdx: grid[r][c].colIdx });
            grid[r][c] = null;
            dropped++;
          }
        }
      }
      if (dropped > 0) {
        score += dropped * 40;
        SFX.swish();
        fx.popup(W / 2, H * 0.48, `✨ سقوط ${dropped} فقاعات +${dropped * 40}!`, '#fde047', 16);
      }

      api.onScore(score);

      // Check win / lose
      const rem = countRemaining();
      if (rem === 0) {
        running = false;
        const stars = shotsLeft >= 7 ? 3 : (shotsLeft >= 3 ? 2 : 1);
        score += shotsLeft * 45;
        api.onScore(score); SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `بطل المحيط! المستوى ${level}`,
          subtitle: `${world.name} · متبقي ${shotsLeft} فقاعات`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
        return;
      }

      // Check if any bubble reached the danger line
      let danger = false;
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (grid[r][c] && cellPos(r, c).y + R >= DANGER_Y) danger = true;
        }
      }
      if (danger || shotsLeft <= 0) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({
          title: danger ? 'وصلت الفقاعات للقاع!' : 'انتهت الفقاعات!',
          subtitle: `تبقّى ${rem} فقاعة في البحر`,
          scoreText: `النقاط: ${score}`,
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
        return;
      }

      // Ensure active colors stay playable
      const avail = activeColors();
      if (!avail.includes(curColor)) curColor = pickColor();
      if (!avail.includes(nextColor)) nextColor = pickColor();
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      ambBubbles.forEach(ab => {
        ab.y -= ab.v * dt;
        if (ab.y < -10) { ab.y = H + 8; ab.x = Math.random() * W; }
      });

      // Falling detached bubbles with gravity
      for (let i = falling.length - 1; i >= 0; i--) {
        const fb = falling[i];
        fb.vy += 680 * dt;
        fb.x += fb.vx * dt; fb.y += fb.vy * dt;
        if (fb.y > H + 20) {
          fx.burst(fb.x, H - 8, COLORS[fb.colIdx].hi, 5, 90);
          falling.splice(i, 1);
        }
      }

      if (flying) {
        const steps = 4, sdt = dt / steps;
        for (let s = 0; s < steps; s++) {
          flying.x += flying.vx * sdt;
          flying.y += flying.vy * sdt;
          if (flying.x < LEFT_X) { flying.x = LEFT_X; flying.vx = Math.abs(flying.vx); SFX.rim(); }
          if (flying.x > W - LEFT_X) { flying.x = W - LEFT_X; flying.vx = -Math.abs(flying.vx); SFX.rim(); }

          let hit = flying.y <= TOP_Y;
          if (!hit) {
            outer: for (let r = 0; r < grid.length; r++) {
              for (let c = 0; c < grid[r].length; c++) {
                if (!grid[r][c]) continue;
                const p = cellPos(r, c);
                if (Phys.dist(flying.x, flying.y, p.x, p.y) <= R * 1.88) { hit = true; break outer; }
              }
            }
          }
          if (hit) {
            const landed = flying;
            flying = null;
            snapBubble(landed);
            break;
          }
        }
      }
    }

    function drawBubble(x, y, r, colIdx, special) {
      if (special === 'pearl') {
        Draw.ambientGlow(ctx, x, y, r * 1.85, '#fbbf24', 0.42);
        Draw.glossySphere(ctx, x, y, r, '#ffffff', '#fbbf24', '#92400e', false);
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(x, y, Math.max(1, r - 1), 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#78350f';
        ctx.font = '900 14px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★', x, y + 1);
      } else if (special === 'bomb') {
        Draw.ambientGlow(ctx, x, y, r * 1.8, '#fb7185', 0.36);
        Draw.glossySphere(ctx, x, y, r, '#94a3b8', '#334155', '#0f172a', false);
        ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, Math.max(1, r - 1), 0, Math.PI * 2); ctx.stroke();
        ctx.font = '900 13px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('💣', x, y + 1);
      } else {
        const c = COLORS[colIdx % COLORS.length];
        Draw.glossySphere(ctx, x, y, r, c.hi, c.mid, c.lo, false);
        // Subtle iridescent soap-bubble rim sheen
        ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, Math.max(1, r - 1.5), -2.5, -0.7); ctx.stroke();
        ctx.strokeStyle = 'rgba(186,230,253,0.35)'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(x, y, Math.max(1, r - 2.2), 0.35, 1.35); ctx.stroke();
      }
    }

    function drawAimGuide() {
      let x = SHOOTER_X, y = SHOOTER_Y;
      let vx = Math.cos(aimAngle), vy = Math.sin(aimAngle);
      const step = 14;
      for (let i = 1; i <= 26; i++) {
        x += vx * step; y += vy * step;
        if (x < LEFT_X) { x = LEFT_X + (LEFT_X - x); vx = -vx; }
        if (x > W - LEFT_X) { x = (W - LEFT_X) - (x - (W - LEFT_X)); vx = -vx; }
        if (y < TOP_Y) break;
        ctx.fillStyle = `rgba(255, 255, 255, ${0.85 - i * 0.028})`;
        ctx.beginPath(); ctx.arc(x, y, Math.max(2, 4.2 - i * 0.09), 0, Math.PI * 2); ctx.fill();
      }
    }

    function draw() {
      fx.beginShake(ctx);
      // Underwater backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, world.bg[0]);
      bg.addColorStop(0.4, world.bg[1]);
      bg.addColorStop(0.8, world.bg[2]);
      bg.addColorStop(1, world.bg[3]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(186,230,253,0.065)', 3);

      // Sunbeams
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = world.beam;
        ctx.beginPath();
        const bx = 45 + i * 95 + Math.sin(elapsed * 0.7 + i) * 14;
        ctx.moveTo(bx, 0); ctx.lineTo(bx + 36, 0); ctx.lineTo(bx + 90, H); ctx.lineTo(bx + 24, H); ctx.closePath();
        ctx.fill();
      }

      // Ambient rising micro-bubbles
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1;
      ambBubbles.forEach(ab => { ctx.beginPath(); ctx.arc(ab.x, ab.y, ab.r, 0, Math.PI * 2); ctx.stroke(); });

      // Danger horizon dashed line
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.35)'; ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(14, DANGER_Y); ctx.lineTo(W - 14, DANGER_Y); ctx.stroke();
      ctx.setLineDash([]);

      // Grid bubbles
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (!grid[r][c]) continue;
          const p = cellPos(r, c);
          drawBubble(p.x, p.y, R - 0.8, grid[r][c].colIdx, null);
        }
      }

      // Falling bubbles
      falling.forEach(fb => drawBubble(fb.x, fb.y, R - 1, fb.colIdx, null));

      // Aiming laser preview
      if (!flying && aiming) drawAimGuide();

      // Swaying coral & seaweed silhouettes flanking the cannon
      [28, 48, W - 48, W - 28].forEach((sx, i) => {
        const sway = Math.sin(elapsed * 2 + i * 1.3) * 6;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(16,185,129,0.4)' : 'rgba(244,63,94,0.34)';
        ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx, H); ctx.quadraticCurveTo(sx + sway, H - 24, sx - sway * 0.5, H - 44 - (i % 2) * 10); ctx.stroke();
      });

      // Ornate Pearl Cannon
      Draw.ambientGlow(ctx, SHOOTER_X, SHOOTER_Y, 34, '#38bdf8', 0.28);
      ctx.save();
      ctx.translate(SHOOTER_X, SHOOTER_Y);
      ctx.rotate(aimAngle + Math.PI / 2);
      const cg = ctx.createLinearGradient(-12, 0, 12, 0);
      cg.addColorStop(0, '#92400e'); cg.addColorStop(0.5, '#fde047'); cg.addColorStop(1, '#92400e');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.roundRect(-11, -34, 22, 34, 6); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.arc(SHOOTER_X, SHOOTER_Y + 6, 24, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(SHOOTER_X, SHOOTER_Y + 6, 24, Math.PI, 0); ctx.stroke();

      // Current loaded bubble & next preview bubble
      if (!flying) drawBubble(SHOOTER_X, SHOOTER_Y, R - 1, curColor, curSpecial);
      drawBubble(SHOOTER_X + 54, SHOOTER_Y + 6, 12, nextColor, null);

      // Flying bubble
      if (flying) drawBubble(flying.x, flying.y, R - 1, flying.colIdx, flying.special);

      // HUD
      Draw.hudPill(ctx, 8, 4, 126, 20);
      Draw.hudPill(ctx, W - 78, 4, 70, 20);
      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#e0f2fe'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`الفقاعات المتبقية: ${countRemaining()}`, 14, 18);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fde047';
      ctx.fillText(`الطلقات: ${shotsLeft}`, W - 14, 18);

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
    function updateAim(p) {
      let a = Math.atan2(p.y - SHOOTER_Y, p.x - SHOOTER_X);
      if (a > -0.22) a = p.x < SHOOTER_X ? -Math.PI + 0.22 : -0.22;
      if (a < -Math.PI + 0.22) a = -Math.PI + 0.22;
      aimAngle = a;
    }

    const onD = e => {
      if (e.target.closest('button') || !running || paused || flying || shotsLeft <= 0) return;
      aiming = true;
      updateAim(toC(e));
    };
    const onM = e => { if (!aiming) return; updateAim(toC(e)); };
    const onU = () => {
      if (!aiming) return;
      aiming = false;
      if (flying || shotsLeft <= 0) return;
      const spd = 620;
      const sp = curSpecial;
      if (sp === 'pearl') pearlLeft--;
      if (sp === 'bomb') bombLeft--;
      flying = {
        x: SHOOTER_X, y: SHOOTER_Y,
        vx: Math.cos(aimAngle) * spd,
        vy: Math.sin(aimAngle) * spd,
        colIdx: curColor, special: sp
      };
      shotsLeft--;
      curSpecial = null;
      curColor = nextColor;
      nextColor = pickColor();
      renderBar();
      SFX.launch(); haptic(8);
    };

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
