/* =====================================================================
 * ملاكمة الأبطال — Cinema 2.5D Arcade Championship Boxing
 * Telegraph Dodge & Guard · Counter Window ×2 · Fiery Golden Uppercut 🔥
 * 3 Championship Rings · 30 Bouts · World Heavyweight Bosses Every 5th Level
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const WORLDS = [
    {
      name: 'نادي الأبطال',
      bgA: '#1e3a5f', bgB: '#0f172a', matA: '#2563eb', matB: '#1d4ed8',
      ropeCol: '#ef4444', rivalHi: '#fda4af', rivalMid: '#e11d48', rivalLo: '#881337'
    },
    {
      name: 'حلبة النيون',
      bgA: '#312e81', bgB: '#090d24', matA: '#6d28d9', matB: '#4c1d95',
      ropeCol: '#38bdf8', rivalHi: '#d8b4fe', rivalMid: '#9333ea', rivalLo: '#3b0764'
    },
    {
      name: 'الحزام الذهبي',
      bgA: '#451a03', bgB: '#0f0a06', matA: '#b45309', matB: '#78350f',
      ropeCol: '#fbbf24', rivalHi: '#fdba74', rivalMid: '#ea580c', rivalLo: '#7c2d12'
    }
  ];

  const BOUT_NAMES = [
    'أول نزال', 'قفازات البداية', 'إيقاع الحلبة', 'تحدي المراوغة', 'بطل نادي الأبطال',
    'لكمة البرق', 'دفاع فولاذي', 'سلسلة اللكمات', 'نصف نهائي النادي', 'عملاق نادي الأبطال',
    'افتتاح النيون', 'ملاكم الصاعقة', 'سرعة الظل', 'نزال الأضواء', 'زعيم حلبة النيون',
    'اللكمة المزدوجة', 'بطل الوسط', 'عاصفة الحلبة', 'التحدي الكبير', 'ملك حلبة النيون',
    'طريق الحزام', 'نزال الجبابرة', 'قبضة النار', 'حارس التاج', 'الوزن الثقيل الأسطوري',
    'ملاكم العاصفة', 'قبضة الرعد', 'المباراة الحاسمة', 'قبل النهائي العالمي', 'بطل الحزام الذهبي'
  ];

  registerGame('boxing-champs', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const boutName = BOUT_NAMES[level - 1] || `نزال ${level}`;

    const stage = makeCanvasStage(container, 400, 0.54, 420);
    const { W, H, wrap, canvas, ctx, overlay } = stage;
    const fx = createFX();

    // Row 1: Strictly LTR Dodge & Guard Strip
    const row1 = document.createElement('div');
    row1.dir = 'ltr';
    row1.className = 'w-full max-w-[400px] grid grid-cols-3 gap-2 select-none';
    row1.innerHTML = `
      <button type="button" dir="ltr" data-act="left" class="btn-tactile py-3 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-xs">◀ تفادي يسار</button>
      <button type="button" dir="ltr" data-hold="guard" class="btn-tactile py-3 rounded-2xl bg-slate-800/90 active:bg-cyan-600 border border-cyan-400/35 text-white font-black text-xs">🛡️ صد</button>
      <button type="button" dir="ltr" data-act="right" class="btn-tactile py-3 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-xs">تفادي يمين ▶</button>
    `;
    wrap.appendChild(row1);

    // Row 2: Punch & Fiery Golden Uppercut
    const row2 = document.createElement('div');
    row2.dir = 'ltr';
    row2.className = 'w-full max-w-[400px] grid grid-cols-2 gap-2 select-none';
    row2.innerHTML = `
      <button type="button" dir="ltr" data-act="punch" class="btn-tactile py-3.5 rounded-2xl bg-sky-600 active:bg-sky-500 border border-sky-300/40 text-white font-black text-sm">🥊 لكمة سريعة</button>
      <button type="button" dir="ltr" data-act="uppercut" class="btn-tactile relative overflow-hidden py-3.5 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-sm">
        <span data-up-fill class="absolute inset-y-0 left-0 bg-white/25 pointer-events-none" style="width:40%"></span>
        <span class="relative z-10" data-up-lbl>🔥 اللكمة الذهبية</span>
      </button>
    `;
    wrap.appendChild(row2);

    const btnLeft = row1.querySelector('[data-act="left"]');
    const btnGuard = row1.querySelector('[data-hold="guard"]');
    const btnRight = row1.querySelector('[data-act="right"]');
    const btnPunch = row2.querySelector('[data-act="punch"]');
    const btnUpper = row2.querySelector('[data-act="uppercut"]');
    const upFillEl = row2.querySelector('[data-up-fill]');
    const upLblEl = row2.querySelector('[data-up-lbl]');

    const maxPlayerHp = 100;
    const maxRivalHp = 90 + level * 14 + (isBossLevel ? 50 : 0);

    let pHp = maxPlayerHp;
    let rHp = maxRivalHp;
    let score = 0;
    let combo = 0;
    let upperCharge = 40;
    let elapsed = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let rafId = null;
    let lastTs = 0;

    const player = {
      dodge: 0, // -1 left, +1 right
      dodgeT: 0,
      guard: false,
      punchSide: 1,
      punchT: 0,
      punchCd: 0,
      upperAnim: 0,
      hurtT: 0
    };

    const rival = {
      state: 'idle', // idle, windup, strike, stunned
      stateT: 1.2,
      attackDir: 1, // -1 left hook, +1 right hook, 0 heavy center
      hurtT: 0,
      recoilX: 0
    };

    function updateUpperUI() {
      const pct = Math.round(Phys.clamp(upperCharge, 0, 100));
      upFillEl.style.width = `${pct}%`;
      upLblEl.textContent = pct >= 100 ? '🔥 الذهبية جاهزة!' : `🔥 الذهبية ${pct}%`;
      btnUpper.style.opacity = pct >= 100 ? '1' : '0.76';
    }

    function resetBout() {
      pHp = maxPlayerHp;
      rHp = maxRivalHp;
      score = 0;
      combo = 0;
      upperCharge = 40;
      elapsed = 0;
      ended = false;
      player.dodge = 0; player.dodgeT = 0; player.guard = false;
      player.punchT = 0; player.punchCd = 0; player.upperAnim = 0; player.hurtT = 0;
      rival.state = 'idle'; rival.stateT = 1.25; rival.hurtT = 0; rival.recoilX = 0;
      fx.clear();
      overlay.hide();
      api.onScore(0);
      api.onGoal(
        isBossLevel
          ? `${W_INFO.name} · ${boutName} — تفادَ هجمات بطل الوزن الثقيل وأسقطه بالضربة القاضية!`
          : `${W_INFO.name} · ${boutName} — تفادَ أو صدّ اللكمات وردّ بلكمة سريعة وذهبية!`
      );
      updateUpperUI();
    }

    function doDodge(dir) {
      if (ended || paused || player.dodgeT > 0.12) return;
      player.dodge = dir;
      player.dodgeT = 0.44;
      player.guard = false;
      SFX.swoosh();
      haptic(8);
    }

    function doPunch(isUpper = false) {
      if (ended || paused) return;
      if (isUpper) {
        if (upperCharge < 100) return;
        upperCharge = 0;
        player.upperAnim = 0.36;
      } else {
        if (player.punchCd > 0) return;
        player.punchCd = 0.24;
        player.punchSide = -player.punchSide;
        player.punchT = 0.20;
      }
      player.guard = false;

      const isCounter = rival.state === 'stunned';
      const dmg = isUpper ? (38 + level * 1.4) : (isCounter ? 16 : 9);
      rHp = Math.max(0, rHp - dmg);
      rival.hurtT = isUpper ? 0.36 : 0.18;
      rival.recoilX = isUpper ? 0 : player.punchSide * 18;
      combo++;
      score += Math.round(dmg * 4 + combo * 6);
      if (!isUpper) upperCharge = Math.min(100, upperCharge + (isCounter ? 20 : 11));

      if (isUpper) {
        SFX.explode();
        haptic(26);
        fx.flash(0.36);
        fx.shake(14);
        fx.freeze(0.04);
        fx.ring(W * 0.5, H * 0.42, '#fb923c', 105);
        fx.burst(W * 0.5, H * 0.40, '#fde047', 26, 200, 160);
        fx.popup(W * 0.5, H * 0.28, '🔥 اللكمة الذهبية!', '#fde047', 19);
      } else {
        SFX.wood();
        haptic(10);
        fx.shake(isCounter ? 7 : 3);
        fx.burst(W * 0.5 + rival.recoilX, H * 0.44, isCounter ? '#fde047' : '#38bdf8', isCounter ? 14 : 7, 140, 140);
        if (isCounter) fx.popup(W * 0.5, H * 0.34, '⚡ هجمة مرتدة ×2!', '#7dd3fc', 15);
      }

      api.onScore(Math.round(score));
      updateUpperUI();
      if (rHp <= 0) finishWin();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      const finalScore = Math.round(score + pHp * 6);
      const stars = pHp >= 75 ? 3 : pHp >= 40 ? 2 : 1;
      api.onScore(finalScore);
      api.onLevelComplete(level, finalScore, stars);
      SFX.win();
      haptic(25);
      overlay.show({
        title: isBossLevel ? '🏆 الضربة القاضية على البطل!' : `فوز بالضربة القاضية!`,
        subtitle: `${W_INFO.name} · ${boutName}`,
        scoreText: `السكور: ${finalScore}`,
        stars,
        buttonText: level < 30 ? `النزال ${level + 1} ◀` : 'إعادة البطولة',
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
        icon: '🥊',
        title: 'انتهى النزال!',
        subtitle: 'راقب إشارة الهجوم الحمراء وتفادَ لفتح فرصة الهجمة المرتدة ×2!',
        scoreText: `السكور: ${finalScore}`,
        isNewBest: isNew,
        buttonText: 'إعادة النزال',
        onAction: () => restart(),
        secondaryText: 'المستويات',
        onSecondary: () => api.openLevelPicker()
      });
    }

    btnLeft.addEventListener('pointerdown', e => { e.preventDefault(); doDodge(-1); });
    btnRight.addEventListener('pointerdown', e => { e.preventDefault(); doDodge(1); });
    btnGuard.addEventListener('pointerdown', e => { e.preventDefault(); player.guard = true; });
    const guardUp = () => { player.guard = false; };
    btnGuard.addEventListener('pointerup', guardUp);
    btnGuard.addEventListener('pointerleave', guardUp);
    btnGuard.addEventListener('pointercancel', guardUp);
    btnPunch.addEventListener('pointerdown', e => { e.preventDefault(); doPunch(false); });
    btnUpper.addEventListener('click', () => doPunch(true));

    function onCanvasDown(e) {
      if (ended || paused) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      if (x < W * 0.25) doDodge(-1);
      else if (x > W * 0.75) doDodge(1);
      else doPunch(false);
    }

    function onKeyDown(e) {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') doDodge(-1);
      if (e.code === 'ArrowRight' || e.code === 'KeyD') doDodge(1);
      if (e.code === 'ArrowDown' || e.code === 'KeyS') player.guard = true;
      if (e.code === 'Space' || e.code === 'KeyJ') { e.preventDefault(); doPunch(false); }
      if (e.code === 'KeyE' || e.code === 'ShiftLeft') doPunch(true);
    }
    function onKeyUp(e) {
      if (e.code === 'ArrowDown' || e.code === 'KeyS') player.guard = false;
    }

    canvas.addEventListener('pointerdown', onCanvasDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function update(dt) {
      if (ended) return;
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      if (player.dodgeT > 0) {
        player.dodgeT = Math.max(0, player.dodgeT - dt);
        if (player.dodgeT === 0) player.dodge = 0;
      }
      if (player.punchT > 0) player.punchT = Math.max(0, player.punchT - dt);
      if (player.punchCd > 0) player.punchCd = Math.max(0, player.punchCd - dt);
      if (player.upperAnim > 0) player.upperAnim = Math.max(0, player.upperAnim - dt);
      if (player.hurtT > 0) player.hurtT = Math.max(0, player.hurtT - dt);
      if (rival.hurtT > 0) rival.hurtT = Math.max(0, rival.hurtT - dt);
      rival.recoilX *= Math.max(0, 1 - dt * 10);

      // Rival AI State Machine
      rival.stateT -= dt;
      if (rival.stateT <= 0) {
        if (rival.state === 'idle' || rival.state === 'stunned') {
          rival.state = 'windup';
          rival.attackDir = Math.random() < 0.35 ? -1 : Math.random() < 0.7 ? 1 : 0;
          rival.stateT = Math.max(0.42, 0.78 - level * 0.01 - (isBossLevel ? 0.06 : 0));
          SFX.tap();
        } else if (rival.state === 'windup') {
          rival.state = 'strike';
          rival.stateT = 0.26;
          // Resolve Hit vs Player Dodge/Guard
          const dodged = player.dodgeT > 0 && (rival.attackDir === 0 || player.dodge !== rival.attackDir);
          if (dodged) {
            rival.state = 'stunned';
            rival.stateT = 1.25;
            upperCharge = Math.min(100, upperCharge + 24);
            score += 40;
            SFX.combo(2);
            fx.popup(W * 0.5, H * 0.56, 'تفادي مثالي! اضرب الآن! ⚡', '#4ade80', 15);
            updateUpperUI();
          } else if (player.guard) {
            const chip = Math.max(3, Math.round((5 + level * 0.2) * (rival.attackDir === 0 ? 1.4 : 1)));
            pHp = Math.max(0, pHp - chip);
            SFX.rim();
            fx.shake(4);
            fx.popup(W * 0.5, H * 0.62, 'صدّ! 🛡️', '#7dd3fc', 14);
            if (pHp <= 0) finishLose();
          } else {
            const dmg = Math.round(12 + level * 0.45 + (isBossLevel ? 4 : 0));
            pHp = Math.max(0, pHp - dmg);
            combo = 0;
            player.hurtT = 0.32;
            SFX.hit();
            haptic(20);
            fx.shake(12);
            fx.flash(0.28);
            if (pHp <= 0) finishLose();
          }
        } else if (rival.state === 'strike') {
          rival.state = 'idle';
          rival.stateT = Math.max(0.75, 1.45 - level * 0.018);
        }
      }
    }

    function render() {
      fx.beginShake(ctx);

      // 1. Dramatic Arena Background + Spotlights
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, W_INFO.bgA);
      bg.addColorStop(0.65, W_INFO.bgB);
      bg.addColorStop(1, '#05070c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(255,245,210,0.09)', 3);

      // Ring Ropes & Canvas Mat
      const matY = H * 0.56;
      const mg = ctx.createLinearGradient(0, matY, 0, H);
      mg.addColorStop(0, W_INFO.matA);
      mg.addColorStop(1, W_INFO.matB);
      ctx.fillStyle = mg;
      ctx.fillRect(0, matY, W, H - matY);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i === 1 ? '#ffffff' : W_INFO.ropeCol;
        ctx.fillRect(0, matY - 12 - i * 24, W, 5);
      }

      // 2. Rival Boxer
      const bob = Math.sin(elapsed * 5) * 4;
      const rx = W * 0.5 + rival.recoilX + (rival.state === 'windup' ? rival.attackDir * 22 : 0);
      const ry = H * 0.44 + bob;
      const rScale = isBossLevel ? 1.18 : 1.0;

      ctx.save();
      ctx.translate(rx, ry);
      ctx.scale(rScale, rScale);

      // Rival Torso & Head
      Draw.glossySphere(ctx, 0, 44, 42, W_INFO.rivalHi, W_INFO.rivalMid, W_INFO.rivalLo, true);
      Draw.glossySphere(ctx, 0, -10, 32, rival.hurtT > 0 ? '#ffffff' : '#fed7aa', '#fb923c', '#9a3412', false);
      Draw.cuteEyes(ctx, 0, -14, 10, 4.2, 0, rival.state === 'stunned' ? -2 : 1, elapsed, false);
      if (isBossLevel) Draw.crown(ctx, 0, -45, 16);

      // Rival Boxing Gloves (Animate Windup & Strike!)
      const lGloveX = -46 + (rival.state === 'windup' && rival.attackDir === -1 ? -18 : 0);
      const rGloveX = 46 + (rival.state === 'windup' && rival.attackDir === 1 ? 18 : 0);
      const strikeY = rival.state === 'strike' ? 42 : 14;
      Draw.glossySphere(ctx, lGloveX, strikeY, 19, '#fca5a5', '#dc2626', '#7f1d1d', false);
      Draw.glossySphere(ctx, rGloveX, strikeY, 19, '#fca5a5', '#dc2626', '#7f1d1d', false);

      // Clear Telegraph Warning Halo!
      if (rival.state === 'windup') {
        Draw.ambientGlow(ctx, rival.attackDir * 44, 14, 42, '#ef4444', 0.72);
        ctx.fillStyle = '#fde047';
        ctx.font = '900 22px Cairo, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(rival.attackDir === -1 ? '⚠️ ◀' : rival.attackDir === 1 ? '▶ ⚠️' : '⚠️ صد!', 0, -56);
      } else if (rival.state === 'stunned') {
        ctx.fillStyle = '#7dd3fc';
        ctx.font = '900 16px Cairo, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('💫 اضرب الآن!', 0, -54);
      }
      ctx.restore();

      // 3. Player Foreground Gloves (Left & Right)
      const pxOff = player.dodge * 62;
      const guardY = player.guard ? -46 : 0;
      const lPunch = player.punchT > 0 && player.punchSide < 0 ? -95 : 0;
      const rPunch = player.punchT > 0 && player.punchSide > 0 ? -95 : 0;
      const upLift = player.upperAnim > 0 ? -135 : 0;

      if (player.upperAnim > 0) Draw.ambientGlow(ctx, W * 0.5 + pxOff, H * 0.56, 68, '#fb923c', 0.75);

      Draw.glossySphere(ctx, W * 0.30 + pxOff, H * 0.84 + guardY + lPunch, 30, '#93c5fd', '#2563eb', '#1e3a8a', true);
      Draw.glossySphere(
        ctx, W * 0.70 + pxOff + (player.upperAnim > 0 ? -45 : 0),
        H * 0.84 + guardY + rPunch + upLift, 30,
        player.upperAnim > 0 ? '#fef08a' : '#93c5fd',
        player.upperAnim > 0 ? '#f97316' : '#2563eb',
        player.upperAnim > 0 ? '#9a3412' : '#1e3a8a',
        true
      );

      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // 4. Dual Health Bars HUD
      Draw.hudPill(ctx, 10, 10, W * 0.45, 38);
      Draw.hudPill(ctx, W - 10 - W * 0.45, 10, W * 0.45, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '800 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(`🥊 أنت ${Math.ceil(pHp)}%`, 18, 26);
      Draw.hudBar(ctx, 18, 33, W * 0.45 - 16, 7, pHp / maxPlayerHp, '#38bdf8', '#4ade80');

      ctx.textAlign = 'right';
      ctx.fillStyle = '#fda4af';
      ctx.fillText(`${isBossLevel ? '👑 البطل' : 'الخصم'} ${Math.ceil((rHp / maxRivalHp) * 100)}%`, W - 18, 26);
      Draw.hudBar(ctx, W - W * 0.45 - 2, 33, W * 0.45 - 16, 7, rHp / maxRivalHp, '#ef4444', '#fbbf24');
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
      resetBout();
      paused = false;
      startLoop();
    }

    resetBout();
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
        canvas.removeEventListener('pointerdown', onCanvasDown);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }
    };
  });
})();
