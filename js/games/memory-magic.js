/* =====================================================================
 * سحر الذاكرة — Cinema 2.5D Enchanted Royal Card-Matching & Combo Rush
 * 3D Flip Animation · Streak Multipliers · Peek Lantern & Magic Match Powers
 * 3 Enchanted Halls · 30 Progressive Card Grids · Golden Royal Challenges Every 5th Level
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const WORLDS = [
    {
      name: 'غابة السحر',
      bgA: '#064e3b', bgB: '#022c22', backA: '#0ea5e9', backB: '#1d4ed8', rim: '#fbbf24'
    },
    {
      name: 'مرصد النجوم',
      bgA: '#1e1b4b', bgB: '#090d24', backA: '#7c3aed', backB: '#4c1d95', rim: '#38bdf8'
    },
    {
      name: 'قصر الأحلام',
      bgA: '#500724', bgB: '#1f0614', backA: '#db2777', backB: '#831843', rim: '#fde047'
    }
  ];

  const HALL_NAMES = [
    'بداية السحر', 'أوراق الغابة', 'جواهر الفجر', 'حديقة النجوم', 'تحدي التاج الذهبي',
    'بريق الكريستال', 'ذاكرة الفارس', 'أوراق الذهب', 'ممر السحر', 'سيد غابة السحر',
    'قبة النجوم', 'مجرة البطاقات', 'فانوس القمر', 'برق الذاكرة', 'تحدي المرصد الذهبي',
    'أبراج السماء', 'كوكب الألماس', 'نجم الشمال', 'سلسلة الحظ', 'بطل مرصد النجوم',
    'بوابة الأحلام', 'قاعة السلطان', 'تاج الأميرة', 'سحر المرايا', 'تحدي القصر الملكي',
    'كنز الذاكرة', 'أوراق التنين', 'السر الذهبي', 'الاختبار الملكي', 'أسطورة سحر الذاكرة'
  ];

  const RELICS = [
    { icon: '👑', col: '#f59e0b' },
    { icon: '💎', col: '#38bdf8' },
    { icon: '🐉', col: '#10b981' },
    { icon: '🪄', col: '#a855f7' },
    { icon: '🛡️', col: '#2563eb' },
    { icon: '☀️', col: '#eab308' },
    { icon: '🌙', col: '#6366f1' },
    { icon: '🔥', col: '#f97316' },
    { icon: '🗝️', col: '#d97706' },
    { icon: '🏰', col: '#ec4899' },
    { icon: '⚔️', col: '#ef4444' },
    { icon: '🧪', col: '#14b8a6' }
  ];

  function gridForLevel(lvl) {
    if (lvl <= 4) return { cols: 4, rows: 3 }; // 6 pairs
    if (lvl <= 12) return { cols: 4, rows: 4 }; // 8 pairs
    if (lvl <= 22) return { cols: 5, rows: 4 }; // 10 pairs
    return { cols: 6, rows: 4 }; // 12 pairs
  }

  registerGame('memory-magic', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const hallName = HALL_NAMES[level - 1] || `قاعة ${level}`;
    const { cols, rows } = gridForLevel(level);
    const totalPairs = (cols * rows) / 2;
    const maxTime = 42 + totalPairs * 5 - Math.floor(level * 0.4) + (isBossLevel ? 6 : 0);

    const stage = makeCanvasStage(container, 400, 0.58, 465);
    const { W, H, wrap, canvas, ctx, overlay } = stage;
    const fx = createFX();

    // Tactile LTR Magical Powers Bar
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[400px] grid grid-cols-2 gap-2.5 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-act="peek" class="btn-tactile py-3.5 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-sky-400/40 text-white font-black text-xs flex items-center justify-center gap-1.5">
        <span>🔦</span><span data-peek-lbl>فانوس الكشف (2)</span>
      </button>
      <button type="button" dir="ltr" data-act="match" class="btn-tactile py-3.5 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-xs flex items-center justify-center gap-1.5">
        <span>✨</span><span data-mt-lbl>تطابق سحري (1)</span>
      </button>
    `;
    wrap.appendChild(controls);
    const btnPeek = controls.querySelector('[data-act="peek"]');
    const btnMatch = controls.querySelector('[data-act="match"]');
    const peekLbl = controls.querySelector('[data-peek-lbl]');
    const mtLbl = controls.querySelector('[data-mt-lbl]');

    const padX = 12, padTop = 58, padBot = 14;
    const gap = 8;
    const cardW = Math.floor((W - padX * 2 - gap * (cols - 1)) / cols);
    const cardH = Math.floor((H - padTop - padBot - gap * (rows - 1)) / rows);
    const startX = Math.floor((W - (cardW * cols + gap * (cols - 1))) * 0.5);
    const startY = padTop + Math.floor((H - padTop - padBot - (cardH * rows + gap * (rows - 1))) * 0.5);

    let cards = [];
    let firstIdx = -1, secondIdx = -1;
    let lockTimer = 0;
    let peekTimer = 0;
    let matchedPairs = 0;
    let streak = 0;
    let score = 0;
    let timeLeft = maxTime;
    let peeksLeft = 2;
    let magicsLeft = isBossLevel ? 2 : 1;
    let elapsed = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let rafId = null;
    let lastTs = 0;

    function updatePowerUI() {
      peekLbl.textContent = `فانوس الكشف (${peeksLeft})`;
      mtLbl.textContent = `تطابق سحري (${magicsLeft})`;
      btnPeek.style.opacity = peeksLeft > 0 ? '1' : '0.45';
      btnMatch.style.opacity = magicsLeft > 0 ? '1' : '0.45';
    }

    function resetBoard() {
      const deck = [];
      for (let i = 0; i < totalPairs; i++) {
        const relic = RELICS[i % RELICS.length];
        const golden = isBossLevel && i < 2;
        deck.push({ pairId: i, icon: relic.icon, col: relic.col, golden });
        deck.push({ pairId: i, icon: relic.icon, col: relic.col, golden });
      }
      // Fisher-Yates shuffle
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
      }

      cards = deck.map((d, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        return {
          ...d,
          x: startX + c * (cardW + gap),
          y: startY + r * (cardH + gap),
          w: cardW, h: cardH,
          flipped: false,
          matched: false,
          flipProg: 0 // 0 back, 1 face
        };
      });

      firstIdx = -1; secondIdx = -1;
      lockTimer = 0;
      peekTimer = 1.65; // Brief welcoming preview at level start!
      matchedPairs = 0;
      streak = 0;
      score = 0;
      timeLeft = maxTime;
      peeksLeft = 2;
      magicsLeft = isBossLevel ? 2 : 1;
      elapsed = 0;
      ended = false;
      fx.clear();
      overlay.hide();
      api.onScore(0);
      api.onGoal(
        isBossLevel
          ? `${W_INFO.name} · ${hallName} — طابق جميع البطاقات والبطاقات الذهبية قبل انتهاء الوقت!`
          : `${W_INFO.name} · ${hallName} — اكشف البطاقات المتشابهة بسلسلة متتالية!`
      );
      updatePowerUI();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      const timeBonus = Math.round(timeLeft * 12);
      const finalScore = Math.round(score + timeBonus);
      const ratio = timeLeft / maxTime;
      const stars = ratio >= 0.42 ? 3 : ratio >= 0.18 ? 2 : 1;
      api.onScore(finalScore);
      api.onLevelComplete(level, finalScore, stars);
      SFX.win();
      haptic(25);
      overlay.show({
        title: isBossLevel ? '✨ ذاكرة ملكية أسطورية!' : `أكملت ${hallName}!`,
        subtitle: `الوقت المتبقي: ${Math.ceil(timeLeft)} ثانية`,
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
        icon: '🪄',
        title: 'انتهى الوقت السحري!',
        subtitle: 'استخدم فانوس الكشف والتطابق السحري لتحقيق سلسلة تطابقات سريعة.',
        scoreText: `السكور: ${finalScore}`,
        isNewBest: isNew,
        buttonText: 'إعادة المحاولة',
        onAction: () => restart(),
        secondaryText: 'المستويات',
        onSecondary: () => api.openLevelPicker()
      });
    }

    function scoreMatch(c1, c2) {
      c1.matched = true;
      c2.matched = true;
      matchedPairs++;
      streak++;
      const pts = (c1.golden ? 120 : 60) + (streak - 1) * 25;
      score += pts;
      SFX.combo(streak);
      haptic(12);
      fx.burst(c1.x + c1.w * 0.5, c1.y + c1.h * 0.5, c1.golden ? '#fde047' : c1.col, 14, 150, 160);
      fx.burst(c2.x + c2.w * 0.5, c2.y + c2.h * 0.5, c2.golden ? '#fde047' : c2.col, 14, 150, 160);
      fx.popup(W * 0.5, H * 0.46, streak > 1 ? `✨ سلسلة ×${streak}! +${pts}` : `+${pts}`, '#fde047', streak > 1 ? 17 : 15);
      api.onScore(Math.round(score));
      if (matchedPairs >= totalPairs) finishWin();
    }

    function triggerPeek() {
      if (ended || paused || peeksLeft <= 0 || peekTimer > 0) return;
      peeksLeft--;
      peekTimer = 2.1;
      SFX.shield();
      haptic(14);
      fx.popup(W * 0.5, H * 0.45, '🔦 فانوس الكشف السحري!', '#7dd3fc', 16);
      updatePowerUI();
    }

    function triggerMagicMatch() {
      if (ended || paused || magicsLeft <= 0 || lockTimer > 0) return;
      const unmatched = cards.filter(c => !c.matched);
      if (unmatched.length < 2) return;
      const targetId = unmatched[0].pairId;
      const pair = cards.filter(c => c.pairId === targetId && !c.matched);
      if (pair.length < 2) return;
      magicsLeft--;
      if (firstIdx >= 0) { cards[firstIdx].flipped = false; firstIdx = -1; }
      pair[0].flipped = true;
      pair[1].flipped = true;
      scoreMatch(pair[0], pair[1]);
      updatePowerUI();
    }

    function onPtrDown(e) {
      if (ended || paused || lockTimer > 0 || peekTimer > 0) return;
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      for (let i = 0; i < cards.length; i++) {
        const c = cards[i];
        if (c.matched || c.flipped) continue;
        if (px >= c.x && px <= c.x + c.w && py >= c.y && py <= c.y + c.h) {
          c.flipped = true;
          SFX.tap();
          haptic(6);
          if (firstIdx < 0) {
            firstIdx = i;
          } else {
            secondIdx = i;
            const a = cards[firstIdx], b = cards[secondIdx];
            if (a.pairId === b.pairId) {
              scoreMatch(a, b);
              firstIdx = -1;
              secondIdx = -1;
            } else {
              streak = 0;
              lockTimer = 0.62;
            }
          }
          break;
        }
      }
    }

    canvas.addEventListener('pointerdown', onPtrDown);
    btnPeek.addEventListener('click', triggerPeek);
    btnMatch.addEventListener('click', triggerMagicMatch);

    function update(dt) {
      if (ended) return;
      elapsed += dt;
      fx.update(dt);

      if (peekTimer > 0) {
        peekTimer = Math.max(0, peekTimer - dt);
      } else {
        timeLeft = Math.max(0, timeLeft - dt);
        if (timeLeft <= 0) { finishLose(); return; }
      }

      if (lockTimer > 0) {
        lockTimer = Math.max(0, lockTimer - dt);
        if (lockTimer === 0 && firstIdx >= 0 && secondIdx >= 0) {
          cards[firstIdx].flipped = false;
          cards[secondIdx].flipped = false;
          firstIdx = -1;
          secondIdx = -1;
        }
      }

      for (const c of cards) {
        const want = (c.flipped || c.matched || peekTimer > 0) ? 1 : 0;
        c.flipProg = Phys.lerp(c.flipProg, want, Math.min(1, dt * 14));
      }
    }

    function render() {
      fx.beginShake(ctx);

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, W_INFO.bgA);
      bg.addColorStop(1, W_INFO.bgB);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(255,240,190,0.06)', 3);

      // Draw Cards with 3D Flip Perspective
      for (const c of cards) {
        const cx = c.x + c.w * 0.5;
        const cy = c.y + c.h * 0.5;
        const angle = c.flipProg * Math.PI;
        const scaleX = Math.max(0.06, Math.abs(Math.cos(angle)));
        const showFace = c.flipProg >= 0.5;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scaleX, 1);
        if (c.matched) ctx.globalAlpha = 0.72;

        const hw = c.w * 0.5, hh = c.h * 0.5;
        if (showFace) {
          const fg = ctx.createLinearGradient(-hw, -hh, hw, hh);
          fg.addColorStop(0, c.golden ? '#fef08a' : '#f8fafc');
          fg.addColorStop(1, c.golden ? '#f59e0b' : '#cbd5e1');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.roundRect(-hw, -hh, c.w, c.h, 10);
          ctx.fill();
          ctx.strokeStyle = c.matched ? '#4ade80' : (c.golden ? '#fbbf24' : c.col);
          ctx.lineWidth = c.matched ? 2.8 : 2.2;
          ctx.stroke();

          ctx.font = `${Math.min(34, Math.floor(Math.min(c.w, c.h) * 0.54))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(c.icon, 0, 2);
        } else {
          const bgC = ctx.createLinearGradient(-hw, -hh, hw, hh);
          bgC.addColorStop(0, W_INFO.backA);
          bgC.addColorStop(1, W_INFO.backB);
          ctx.fillStyle = bgC;
          ctx.beginPath();
          ctx.roundRect(-hw, -hh, c.w, c.h, 10);
          ctx.fill();
          ctx.strokeStyle = c.golden ? '#fde047' : W_INFO.rim;
          ctx.lineWidth = 2;
          ctx.stroke();

          // Ornate Magic Star Emblem on Card Back
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.font = '900 18px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(c.golden ? '👑' : '✦', 0, 1);
        }
        ctx.restore();
      }

      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // Top HUD
      Draw.hudPill(ctx, 10, 8, W - 20, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '800 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = timeLeft < 10 ? '#fb7185' : '#7dd3fc';
      ctx.fillText(`⏱️ ${Math.ceil(timeLeft)}ث`, 20, 24);
      Draw.hudBar(ctx, 20, 31, (W - 40) * 0.54, 7, timeLeft / maxTime, timeLeft < 10 ? '#ef4444' : '#38bdf8', '#fbbf24');

      ctx.textAlign = 'right';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`🃏 ${matchedPairs}/${totalPairs} · 🔥 ×${Math.max(1, streak)}`, W - 20, 31);
      ctx.restore();
    }

    function loop(ts) {
      if (destroyed || paused) { rafId = null; return; }
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      update(dt);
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
      }
    };
  });
})();
