/* =====================================================================
 * كرة الطائرة الذهبية — Cinema 2.5D Arcade Beach & Stadium Volleyball
 * Glossy Athletic Heroes · Bouncy Spin Physics · Fiery Super Spike 🔥
 * 3 Iconic Arenas · 30 Matches · Champion Boss Rivals Every 5th Level
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const WORLDS = [
    {
      name: 'شاطئ النخيل',
      skyA: '#0284c7', skyB: '#38bdf8', skyC: '#bae6fd',
      seaCol: '#0ea5e9', sandA: '#fde68a', sandB: '#d97706',
      rivalHi: '#f9a8d4', rivalMid: '#db2777', rivalLo: '#831843', accent: '#fbbf24'
    },
    {
      name: 'ملعب الغروب',
      skyA: '#312e81', skyB: '#db2777', skyC: '#fb923c',
      seaCol: '#4338ca', sandA: '#fdba74', sandB: '#9a3412',
      rivalHi: '#c4b5fd', rivalMid: '#7c3aed', rivalLo: '#3b0764', accent: '#fb923c'
    },
    {
      name: 'الصالة الذهبية',
      skyA: '#0f172a', skyB: '#1e293b', skyC: '#334155',
      seaCol: '#0f172a', sandA: '#fbbf24', sandB: '#92400e',
      rivalHi: '#fca5a5', rivalMid: '#dc2626', rivalLo: '#7f1d1d', accent: '#38bdf8'
    }
  ];

  const MATCH_NAMES = [
    'مباراة الشاطئ', 'إرسال النخيل', 'دورة الصيف', 'كأس الرمال', 'بطل شاطئ النخيل',
    'أمواج السرعة', 'قفزة النجوم', 'تحدي الشبكة', 'نصف نهائي الشاطئ', 'ملك شاطئ النخيل',
    'بداية الغروب', 'نار الشبكة', 'رمية البرق', 'مباراة الأبطال', 'زعيم ملعب الغروب',
    'دوران اللهب', 'ثنائي السماء', 'تحدي الغروب', 'مباراة الشفق', 'قائد ملعب الغروب',
    'افتتاح الصالة', 'أضواء الملعب', 'ضربة النيزك', 'دفاع الأسطورة', 'العملاق الذهبي',
    'قمة الكؤوس', 'ساحقة البرق', 'ربع النهائي', 'المباراة الحاسمة', 'كأس الطائرة الذهبي'
  ];

  registerGame('champion-volley', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const matchName = MATCH_NAMES[level - 1] || `مباراة ${level}`;

    const stage = makeCanvasStage(container, 410, 0.56, 440);
    const { W, H, wrap, canvas, ctx, overlay } = stage;
    const fx = createFX();

    const FLOOR_Y = H - 56;
    const NET_X = W * 0.5;
    const NET_W = 10;
    const NET_H = 88;
    const NET_TOP = FLOOR_Y - NET_H;
    const GRAV = 980;
    const BALL_GRAV = 620;

    // Tactile LTR Controls Bar (strictly dir="ltr" so Left/Right are never RTL-flipped!)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[410px] grid grid-cols-4 gap-1.5 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-hold="left" class="btn-tactile py-3.5 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-sm">◀ يسار</button>
      <button type="button" dir="ltr" data-hold="right" class="btn-tactile py-3.5 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-sm">يمين ▶</button>
      <button type="button" dir="ltr" data-act="jump" class="btn-tactile py-3.5 rounded-2xl bg-sky-600 active:bg-sky-500 border border-sky-300/40 text-white font-black text-sm">⬆️ قفز</button>
      <button type="button" dir="ltr" data-act="spike" class="btn-tactile relative overflow-hidden py-3.5 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-xs">
        <span data-sp-fill class="absolute inset-y-0 left-0 bg-white/25 pointer-events-none" style="width:40%"></span>
        <span class="relative z-10" data-sp-lbl>🔥 ساحقة</span>
      </button>
    `;
    wrap.appendChild(controls);
    const btnLeft = controls.querySelector('[data-hold="left"]');
    const btnRight = controls.querySelector('[data-hold="right"]');
    const btnJump = controls.querySelector('[data-act="jump"]');
    const btnSpike = controls.querySelector('[data-act="spike"]');
    const spFillEl = controls.querySelector('[data-sp-fill]');
    const spLblEl = controls.querySelector('[data-sp-lbl]');

    const winPoints = isBossLevel ? 7 : 5 + Math.floor(level / 12);
    const aiSpeed = 148 + level * 5.8 + (isBossLevel ? 24 : 0);

    let pScore = 0, aiScore = 0, score = 0;
    let rally = 0;
    let spikeCharge = 40;
    let serveFreeze = 0.65;
    let netSway = 0;
    let elapsed = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let rafId = null;
    let lastTs = 0;

    const p = { x: W * 0.24, y: FLOOR_Y - 22, vx: 0, vy: 0, r: 22, onGround: true, spikeActive: 0 };
    const ai = { x: W * 0.76, y: FLOOR_Y - 22, vx: 0, vy: 0, r: isBossLevel ? 25 : 22, onGround: true };
    const ball = { x: W * 0.26, y: H * 0.34, vx: 0, vy: 0, r: 15, fire: false, rot: 0, trail: [] };

    const hold = { left: false, right: false };
    const keys = {};
    let dragTargetX = null;

    function serve(toPlayer) {
      rally = 0;
      serveFreeze = 0.65;
      p.x = W * 0.24; p.y = FLOOR_Y - p.r; p.vx = 0; p.vy = 0; p.onGround = true; p.spikeActive = 0;
      ai.x = W * 0.76; ai.y = FLOOR_Y - ai.r; ai.vx = 0; ai.vy = 0; ai.onGround = true;
      ball.x = toPlayer ? W * 0.26 : W * 0.74;
      ball.y = H * 0.28;
      ball.vx = toPlayer ? 18 : -18;
      ball.vy = -40;
      ball.fire = false;
      ball.trail = [];
    }

    function updateSpikeUI() {
      const pct = Math.round(Phys.clamp(spikeCharge, 0, 100));
      spFillEl.style.width = `${pct}%`;
      spLblEl.textContent = pct >= 100 ? '🔥 ساحقة!' : `🔥 ${pct}%`;
      btnSpike.style.opacity = pct >= 100 ? '1' : '0.76';
    }

    function resetMatch() {
      pScore = 0;
      aiScore = 0;
      score = 0;
      spikeCharge = 45;
      elapsed = 0;
      ended = false;
      hold.left = false; hold.right = false;
      dragTargetX = null;
      fx.clear();
      overlay.hide();
      serve(true);
      api.onScore(0);
      api.onGoal(
        isBossLevel
          ? `${W_INFO.name} · ${matchName} — أول من يصل إلى ${winPoints} نقاط يهزم البطل!`
          : `${W_INFO.name} · ${matchName} — سجّل ${winPoints} نقاط للفوز بالمباراة!`
      );
      updateSpikeUI();
    }

    function doJump() {
      if (ended || paused || !p.onGround) return;
      p.vy = -455;
      p.onGround = false;
      SFX.swoosh();
      haptic(8);
    }

    function doSuperSpike() {
      if (ended || paused || spikeCharge < 100) return;
      spikeCharge = 0;
      p.spikeActive = 1.1;
      if (p.onGround) { p.vy = -470; p.onGround = false; }
      SFX.launch();
      haptic(16);
      fx.ring(p.x, p.y, '#fb923c', 56);
      fx.popup(p.x, p.y - 34, '🔥 جاهز للساحقة!', '#fde047', 15);
      updateSpikeUI();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      const diff = pScore - aiScore;
      const finalScore = Math.round(score + pScore * 55 + diff * 35);
      const stars = aiScore === 0 ? 3 : diff >= 2 ? 2 : 1;
      api.onScore(finalScore);
      api.onLevelComplete(level, finalScore, stars);
      SFX.win();
      haptic(25);
      overlay.show({
        title: isBossLevel ? 'فزت بكأس البطولة!' : `فوز رائع ${pScore} - ${aiScore}!`,
        subtitle: `${W_INFO.name} · ${matchName}`,
        scoreText: `السكور: ${finalScore}`,
        stars,
        buttonText: level < 30 ? `المباراة ${level + 1} ◀` : 'إعادة البطولة',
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
        icon: '🏐',
        title: `انتهت المباراة ${pScore} - ${aiScore}`,
        subtitle: 'اقفز قرب الشبكة وفعّل الضربة الساحقة النارية لحسم النقاط!',
        scoreText: `السكور: ${finalScore}`,
        isNewBest: isNew,
        buttonText: 'إعادة المباراة',
        onAction: () => restart(),
        secondaryText: 'المستويات',
        onSecondary: () => api.openLevelPicker()
      });
    }

    // Hold buttons bindings
    function bindHold(btn, prop) {
      const down = e => { e.preventDefault(); hold[prop] = true; dragTargetX = null; };
      const up = () => { hold[prop] = false; };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('pointercancel', up);
    }
    bindHold(btnLeft, 'left');
    bindHold(btnRight, 'right');
    btnJump.addEventListener('pointerdown', e => { e.preventDefault(); doJump(); });
    btnSpike.addEventListener('click', doSuperSpike);

    // Direct canvas touch support (drag to move, tap high to jump)
    function onCanvasDown(e) {
      if (ended || paused) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      dragTargetX = Phys.clamp(x, p.r + 6, NET_X - NET_W * 0.5 - p.r - 4);
      if (y < FLOOR_Y - 75) doJump();
    }
    function onCanvasMove(e) {
      if (dragTargetX === null || ended || paused) return;
      const rect = canvas.getBoundingClientRect();
      dragTargetX = Phys.clamp(e.clientX - rect.left, p.r + 6, NET_X - NET_W * 0.5 - p.r - 4);
    }
    function onCanvasUp() { dragTargetX = null; }

    function onKeyDown(e) {
      keys[e.code] = true;
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') { e.preventDefault(); doJump(); }
      if (e.code === 'ShiftLeft' || e.code === 'KeyE') doSuperSpike();
    }
    function onKeyUp(e) { keys[e.code] = false; }

    canvas.addEventListener('pointerdown', onCanvasDown);
    window.addEventListener('pointermove', onCanvasMove);
    window.addEventListener('pointerup', onCanvasUp);
    window.addEventListener('pointercancel', onCanvasUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function hitBallByActor(actor, isPlayer) {
      const dx = ball.x - actor.x;
      const dy = ball.y - actor.y;
      const d = Math.hypot(dx, dy);
      const minD = ball.r + actor.r;
      if (d <= 0.01 || d >= minD) return false;

      const nx = dx / d, ny = dy / d;
      ball.x = actor.x + nx * (minD + 1);
      ball.y = actor.y + ny * (minD + 1);

      let speed = 420;
      let vx = nx * speed + actor.vx * 0.35;
      let vy = Math.min(-240, ny * speed - 120);

      if (isPlayer) {
        // Guide ball cleanly toward rival's side
        if (vx < 85) vx = 135 + Math.abs(nx) * 140;
        if (p.spikeActive > 0) {
          p.spikeActive = 0;
          ball.fire = true;
          vx = Math.max(330, Math.abs(vx) * 1.45);
          vy = -170;
          SFX.explode();
          haptic(20);
          fx.shake(10);
          fx.freeze(0.03);
          fx.burst(ball.x, ball.y, '#fb923c', 18, 180, 140);
          fx.popup(ball.x, ball.y - 20, '🔥 ضربة ساحقة!', '#fde047', 16);
        } else {
          ball.fire = false;
          SFX.putt();
          haptic(8);
          fx.burst(ball.x, ball.y, '#7dd3fc', 6, 90, 100);
        }
        rally++;
        score += 12;
        spikeCharge = Math.min(100, spikeCharge + 22);
      } else {
        if (vx > -85) vx = -135 - Math.abs(nx) * 140;
        ball.fire = isBossLevel && !ai.onGround && Math.random() < 0.35;
        if (ball.fire) { vx = -Math.max(300, Math.abs(vx) * 1.28); vy = -190; SFX.launch(); }
        else SFX.putt();
      }

      ball.vx = Phys.clamp(vx, -520, 520);
      ball.vy = Phys.clamp(vy, -560, 420);
      return true;
    }

    function update(dt) {
      if (ended) return;
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);
      netSway *= Math.max(0, 1 - dt * 8);

      // Player Horizontal Control
      const pSpd = 265;
      let dir = 0;
      if (hold.left || keys.ArrowLeft || keys.KeyA) dir -= 1;
      if (hold.right || keys.ArrowRight || keys.KeyD) dir += 1;
      if (dir !== 0) {
        p.vx = dir * pSpd;
        p.x += p.vx * dt;
      } else if (dragTargetX !== null) {
        const diff = dragTargetX - p.x;
        p.vx = Phys.clamp(diff * 12, -pSpd, pSpd);
        p.x += p.vx * dt;
      } else {
        p.vx *= Math.max(0, 1 - dt * 14);
      }
      p.x = Phys.clamp(p.x, p.r + 6, NET_X - NET_W * 0.5 - p.r - 3);

      // Player Vertical Physics
      p.vy += GRAV * dt;
      p.y += p.vy * dt;
      if (p.y >= FLOOR_Y - p.r) { p.y = FLOOR_Y - p.r; p.vy = 0; p.onGround = true; }
      if (p.spikeActive > 0) p.spikeActive = Math.max(0, p.spikeActive - dt);

      // AI Opponent Logic
      let aiTarget = W * 0.74;
      if (ball.x > NET_X - 24 || ball.vx > 20) {
        const predX = ball.x + ball.vx * 0.22;
        aiTarget = Phys.clamp(predX + 10, NET_X + NET_W * 0.5 + ai.r + 4, W - ai.r - 8);
      }
      const adiff = aiTarget - ai.x;
      ai.vx = Phys.clamp(adiff * 6.5, -aiSpeed, aiSpeed);
      ai.x = Phys.clamp(ai.x + ai.vx * dt, NET_X + NET_W * 0.5 + ai.r + 4, W - ai.r - 6);
      if (ai.onGround && ball.x > NET_X && Math.abs(ball.x - ai.x) < 52 && ball.y < FLOOR_Y - 58 && ball.y > FLOOR_Y - 160 && ball.vy > -60) {
        ai.vy = -(410 + worldIdx * 16);
        ai.onGround = false;
      }
      ai.vy += GRAV * dt;
      ai.y += ai.vy * dt;
      if (ai.y >= FLOOR_Y - ai.r) { ai.y = FLOOR_Y - ai.r; ai.vy = 0; ai.onGround = true; }

      // Ball Physics
      if (serveFreeze > 0) {
        serveFreeze = Math.max(0, serveFreeze - dt);
      } else {
        ball.vy += BALL_GRAV * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.rot += ball.vx * 0.015 * dt;

        // Walls & Ceiling
        if (ball.x < ball.r + 4) { ball.x = ball.r + 4; ball.vx = Math.abs(ball.vx) * 0.88; SFX.rim(); }
        if (ball.x > W - ball.r - 4) { ball.x = W - ball.r - 4; ball.vx = -Math.abs(ball.vx) * 0.88; SFX.rim(); }
        if (ball.y < 52 + ball.r) { ball.y = 52 + ball.r; ball.vy = Math.abs(ball.vy) * 0.8; }

        // Net Collision
        const netRect = { x: NET_X - NET_W * 0.5, y: NET_TOP, w: NET_W, h: NET_H };
        if (Phys.resolveCircleRect(ball, netRect, 0.78)) {
          netSway = ball.vx > 0 ? 7 : -7;
          SFX.rim();
        }

        // Actor Collisions
        hitBallByActor(p, true);
        hitBallByActor(ai, false);

        ball.trail.push({ x: ball.x, y: ball.y, fire: ball.fire, life: 0.25 });
        for (let i = ball.trail.length - 1; i >= 0; i--) {
          ball.trail[i].life -= dt;
          if (ball.trail[i].life <= 0) ball.trail.splice(i, 1);
        }

        // Point Scored when Ball Hits Sand!
        if (ball.y >= FLOOR_Y - ball.r) {
          if (ball.x > NET_X) {
            pScore++;
            score += 60 + rally * 10;
            spikeCharge = Math.min(100, spikeCharge + 25);
            SFX.swish();
            haptic(16);
            fx.burst(ball.x, FLOOR_Y - 4, '#fbbf24', 18, 160, 220);
            fx.popup(W * 0.72, H * 0.42, 'نقطة لك! ⭐', '#fde047', 17);
            if (pScore >= winPoints) { finishWin(); return; }
            serve(true);
          } else {
            aiScore++;
            SFX.hit();
            haptic(14);
            fx.shake(7);
            fx.burst(ball.x, FLOOR_Y - 4, '#fb7185', 14, 140, 220);
            fx.popup(W * 0.28, H * 0.42, 'نقطة للخصم!', '#fda4af', 15);
            if (aiScore >= winPoints) { finishLose(); return; }
            serve(false);
          }
        }
      }

      api.onScore(Math.round(score));
      updateSpikeUI();
    }

    function drawPlayerAvatar(actor, hi, mid, lo, facing, isBoss) {
      // Ground shadow
      const lift = Math.max(0, (FLOOR_Y - actor.r) - actor.y);
      const shScale = Math.max(0.45, 1 - lift / 220);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(actor.x, FLOOR_Y + 2, actor.r * 0.9 * shScale, 5.5 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();

      if (actor === p && p.spikeActive > 0) {
        Draw.ambientGlow(ctx, actor.x, actor.y, 40, '#fb923c', 0.48);
      }

      Draw.glossySphere(ctx, actor.x, actor.y, actor.r, hi, mid, lo, false);
      // Athletic headband
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(actor.x - actor.r * 0.82, actor.y - actor.r * 0.48, actor.r * 1.64, 5);
      Draw.cuteEyes(ctx, actor.x + facing * 3.5, actor.y - 2, 5.5, 2.8, facing * 1.6, -1.2, elapsed, true);
      if (isBoss) Draw.crown(ctx, actor.x, actor.y - actor.r - 7, 12);
    }

    function render() {
      fx.beginShake(ctx);

      // 1. Tropical / Stadium Sky
      const sg = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
      sg.addColorStop(0, W_INFO.skyA);
      sg.addColorStop(0.58, W_INFO.skyB);
      sg.addColorStop(1, W_INFO.skyC);
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, FLOOR_Y);
      Draw.godRays(ctx, W, FLOOR_Y, elapsed, 'rgba(255,250,220,0.08)', 3);

      // Distant Ocean Strip & Shimmer
      const seaY = FLOOR_Y - 58;
      ctx.fillStyle = W_INFO.seaCol;
      ctx.fillRect(0, seaY, W, 58);
      Draw.waterShimmer(ctx, 0, seaY, W, 58, elapsed, 0.16);

      // Decorative Palms at edges
      [28, W - 28].forEach((px, idx) => {
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(px, FLOOR_Y);
        ctx.quadraticCurveTo(px + (idx === 0 ? 12 : -12), FLOOR_Y - 52, px + (idx === 0 ? 20 : -20), FLOOR_Y - 102);
        ctx.stroke();
        const tx = px + (idx === 0 ? 20 : -20), ty = FLOOR_Y - 102;
        ctx.fillStyle = '#16a34a';
        for (let k = 0; k < 5; k++) {
          const a = -2.6 + k * 0.65 + Math.sin(elapsed * 2 + idx) * 0.08;
          ctx.beginPath();
          ctx.ellipse(tx + Math.cos(a) * 18, ty + Math.sin(a) * 12, 18, 5, a, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // 2. Golden Sand / Court Floor
      const fg = ctx.createLinearGradient(0, FLOOR_Y, 0, H);
      fg.addColorStop(0, W_INFO.sandA);
      fg.addColorStop(1, W_INFO.sandB);
      ctx.fillStyle = fg;
      ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(0, FLOOR_Y, W, 3);

      // 3. Volleyball Net with Dynamic Sway
      ctx.save();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(NET_X - 3, NET_TOP, 6, NET_H);
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 1.4;
      for (let y = NET_TOP + 10; y < FLOOR_Y; y += 12) {
        const bend = netSway * (1 - (y - NET_TOP) / NET_H);
        ctx.beginPath();
        ctx.moveTo(NET_X - 5 + bend, y);
        ctx.lineTo(NET_X + 5 + bend, y);
        ctx.stroke();
      }
      // Red/White Top Tape
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(NET_X - 5 + netSway * 0.5, NET_TOP - 3, 10, 7);
      ctx.restore();

      // 4. Ball Motion / Flame Trail
      for (const tr of ball.trail) {
        const a = tr.life / 0.25;
        Draw.ambientGlow(ctx, tr.x, tr.y, tr.fire ? 26 * a : 14 * a, tr.fire ? '#fb923c' : '#fde047', a * (tr.fire ? 0.65 : 0.3));
      }

      // 5. Players
      drawPlayerAvatar(p, '#93c5fd', '#0ea5e9', '#1e3a8a', 1, false);
      drawPlayerAvatar(ai, W_INFO.rivalHi, W_INFO.rivalMid, W_INFO.rivalLo, -1, isBossLevel);

      // 6. Glossy Volleyball
      if (ball.fire) Draw.ambientGlow(ctx, ball.x, ball.y, 34, '#f97316', 0.65);
      Draw.glossySphere(
        ctx, ball.x, ball.y, ball.r,
        ball.fire ? '#fef08a' : '#ffffff',
        ball.fire ? '#f97316' : '#fbbf24',
        ball.fire ? '#9a3412' : '#0284c7',
        false
      );
      // Curved seam lines
      ctx.save();
      ctx.translate(ball.x, ball.y);
      ctx.rotate(ball.rot);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, ball.r * 0.65, -0.7, 1.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, ball.r * 0.65, 2.2, 4.3); ctx.stroke();
      ctx.restore();

      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // 7. Stadium Scoreboard HUD
      Draw.hudPill(ctx, W * 0.5 - 122, 10, 244, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '900 15px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(`أنت  ${pScore}`, W * 0.5 - 64, 34);
      ctx.fillStyle = '#fde047';
      ctx.fillText(`— ${winPoints} —`, W * 0.5, 34);
      ctx.fillStyle = '#fb7185';
      ctx.fillText(`${aiScore}  ${isBossLevel ? '👑' : 'الخصم'}`, W * 0.5 + 64, 34);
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
      resetMatch();
      paused = false;
      startLoop();
    }

    resetMatch();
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
        window.removeEventListener('pointermove', onCanvasMove);
        window.removeEventListener('pointerup', onCanvasUp);
        window.removeEventListener('pointercancel', onCanvasUp);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }
    };
  });
})();
