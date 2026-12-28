/* =====================================================================
 * نينجا الأبراج — Cinema 2.5D Twin-Wall Ninja Ascent & Katana Slash
 * Wall-to-Wall Leap · Mid-Air Katana Slash · 3× Streak Shield · Shadow Dash
 * 3 Iconic Worlds · 30 Handcrafted Towers · Roof Shogun Bosses Every 5th Level
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const WORLDS = [
    {
      name: 'معبد الخيزران',
      skyA: '#1e3a5f', skyB: '#f97316', skyC: '#fde68a',
      wallA: '#92400e', wallB: '#451a03', trim: '#fbbf24',
      lantern: '#fb923c', petal: '#fbcfe8', accent: '#38bdf8'
    },
    {
      name: 'قلعة الشفق',
      skyA: '#0f172a', skyB: '#581c87', skyC: '#ec4899',
      wallA: '#334155', wallB: '#0f172a', trim: '#e879f9',
      lantern: '#f43f5e', petal: '#fda4af', accent: '#c084fc'
    },
    {
      name: 'برج الساموراي',
      skyA: '#020617', skyB: '#0c4a6e', skyC: '#38bdf8',
      wallA: '#1e293b', wallB: '#020617', trim: '#38bdf8',
      lantern: '#fde047', petal: '#e0f2fe', accent: '#fbbf24'
    }
  ];

  const TOWER_NAMES = [
    'بوابة المعبد', 'جسر الخيزران', 'فوانيس الفجر', 'حديقة الساكورا', 'سيد الغربان السريع',
    'سلم الرياح', 'ممر السيوف', 'أعمدة الذهب', 'قمة الخيزران', 'بطل معبد الخيزران',
    'جدار الشفق', 'أبراج الظل', 'نجوم الليل', 'سرب النينجا', 'شوجون الشفق المدرع',
    'فوانيس القمر', 'برق الساحة', 'قلعة الياقوت', 'عاصفة النجوم', 'سيد قلعة الشفق',
    'مدخل الساموراي', 'جسر الصقيع', 'أجنحة الريح', 'حرس الإمبراطور', 'الإمبراطور الحديدي',
    'برج البرق', 'قمة السحاب', 'سيف التنين', 'الصعود الأخير', 'أسطورة نينجا الأبراج'
  ];

  registerGame('ninja-climb', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const towerName = TOWER_NAMES[level - 1] || `برج ${level}`;

    const stage = makeCanvasStage(container, 400, 0.60, 480);
    const { W, H, wrap, canvas, ctx, overlay } = stage;
    const fx = createFX();

    const WALL_W = 46;
    const LEFT_X = WALL_W + 18;
    const RIGHT_X = W - WALL_W - 18;
    const PLAYER_Y = H * 0.72;

    // Tactile LTR Action Bar
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[400px] grid grid-cols-2 gap-2.5 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-act="jump" class="btn-tactile py-3.5 rounded-2xl bg-sky-600 active:bg-sky-500 border border-sky-300/40 text-white font-black text-sm flex items-center justify-center gap-1.5">
        <span>⚔️</span><span>قفزة وضربة</span>
      </button>
      <button type="button" dir="ltr" data-act="dash" class="btn-tactile relative overflow-hidden py-3.5 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-sm flex items-center justify-center gap-1.5">
        <span data-dash-fill class="absolute inset-y-0 left-0 bg-white/25 pointer-events-none" style="width:0%"></span>
        <span class="relative z-10">⚡</span><span class="relative z-10" data-dash-lbl>خطوة الظل</span>
      </button>
    `;
    wrap.appendChild(controls);
    const btnJump = controls.querySelector('[data-act="jump"]');
    const btnDash = controls.querySelector('[data-act="dash"]');
    const dashFillEl = controls.querySelector('[data-dash-fill]');
    const dashLblEl = controls.querySelector('[data-dash-lbl]');

    const targetHeight = 650 + level * 58;
    const maxHp = 3;

    let hp = maxHp;
    let score = 0;
    let climbed = 0;
    let elapsed = 0;
    let scrollY = 0;
    let streak = 0;
    let hasShield = false;
    let dashCharge = 35;
    let dashDur = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let rafId = null;
    let lastTs = 0;

    const ninja = {
      side: -1, // -1 left wall, +1 right wall
      x: LEFT_X,
      jumping: false,
      jumpT: 0,
      fromX: LEFT_X,
      toX: LEFT_X,
      rot: 0,
      invuln: 0,
      trail: []
    };

    let hazards = []; // wall spikes / balconies
    let enemies = []; // mid-air crows / shuriken enemies (slashable while jumping!)
    let coins = [];
    let petals = [];
    let boss = null;
    let bossShots = [];
    let spawnDist = 0;

    for (let i = 0; i < 16; i++) {
      petals.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: -18 - Math.random() * 24,
        vy: 35 + Math.random() * 35,
        r: 3 + Math.random() * 3,
        rot: Math.random() * 6.28
      });
    }

    function resetClimb() {
      hp = maxHp;
      score = 0;
      climbed = 0;
      elapsed = 0;
      scrollY = 0;
      streak = 0;
      hasShield = false;
      dashCharge = 35;
      dashDur = 0;
      ended = false;
      ninja.side = -1;
      ninja.x = LEFT_X;
      ninja.jumping = false;
      ninja.jumpT = 0;
      ninja.rot = 0;
      ninja.invuln = 0.8;
      ninja.trail = [];
      hazards = [];
      enemies = [];
      coins = [];
      boss = null;
      bossShots = [];
      spawnDist = 90;
      fx.clear();
      overlay.hide();
      api.onScore(0);
      api.onGoal(
        isBossLevel
          ? `${W_INFO.name} · ${towerName} — اقفز بين الجدران واهزم زعيم السطح!`
          : `${W_INFO.name} · ${towerName} — المس للقفز وتقطيع الأعداء في الهواء!`
      );
      updateButtonsUI();
    }

    function updateButtonsUI() {
      const pct = Math.round(Phys.clamp(dashCharge, 0, 100));
      dashFillEl.style.width = `${pct}%`;
      dashLblEl.textContent = pct >= 100 ? 'خطوة الظل جاهزة!' : `خطوة الظل ${pct}%`;
      btnDash.style.opacity = pct >= 100 ? '1' : '0.76';
    }

    function doLeap() {
      if (ended || paused) return;
      if (ninja.jumping && ninja.jumpT < 0.72) return;
      ninja.side = -ninja.side;
      ninja.fromX = ninja.x;
      ninja.toX = ninja.side < 0 ? LEFT_X : RIGHT_X;
      ninja.jumping = true;
      ninja.jumpT = 0;
      SFX.swoosh();
      haptic(8);
    }

    function triggerDash() {
      if (ended || paused || dashCharge < 100 || dashDur > 0) return;
      dashCharge = 0;
      dashDur = 2.4;
      ninja.invuln = Math.max(ninja.invuln, 2.7);
      SFX.launch();
      haptic(22);
      fx.flash(0.32);
      fx.shake(10);
      fx.ring(ninja.x, PLAYER_Y, '#fbbf24', 95);
      fx.popup(W * 0.5, H * 0.44, '⚡ خطوة الظل الخارقة!', '#fde047', 18);
    }

    function hurtNinja() {
      if (ninja.invuln > 0 || dashDur > 0 || ended) return;
      if (hasShield) {
        hasShield = false;
        ninja.invuln = 1.1;
        SFX.shield();
        haptic(14);
        fx.ring(ninja.x, PLAYER_Y, '#38bdf8', 58);
        fx.popup(ninja.x, PLAYER_Y - 24, 'الدرع أنقذك! 🛡️', '#7dd3fc', 14);
        return;
      }
      hp = Math.max(0, hp - 1);
      streak = 0;
      ninja.invuln = 1.3;
      SFX.hit();
      haptic(18);
      fx.shake(11);
      fx.flash(0.24);
      fx.burst(ninja.x, PLAYER_Y, '#fb7185', 14, 150, 200);
      if (hp <= 0) finishLose();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      const finalScore = Math.round(score + hp * 60 + (hasShield ? 50 : 0));
      const stars = hp >= 3 ? 3 : hp === 2 ? 2 : 1;
      api.onScore(finalScore);
      api.onLevelComplete(level, finalScore, stars);
      SFX.win();
      haptic(25);
      overlay.show({
        title: isBossLevel ? 'انتصار النينجا على الزعيم!' : `وصلت لقمة البرج ${level}!`,
        subtitle: `${W_INFO.name} · ${towerName}`,
        scoreText: `السكور: ${finalScore}`,
        stars,
        buttonText: level < 30 ? `المستوى ${level + 1} ◀` : 'إعادة الصعود',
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
        icon: '🥷',
        title: 'سقط النينجا عن الجدار!',
        subtitle: 'اقفز لتفادي الأشواك وقطّع الأعداء في الهواء لشحن الدرع وخطوة الظل.',
        scoreText: `السكور: ${finalScore}`,
        isNewBest: isNew,
        buttonText: 'إعادة المحاولة',
        onAction: () => restart(),
        secondaryText: 'المستويات',
        onSecondary: () => api.openLevelPicker()
      });
    }

    function spawnPattern() {
      const roll = Math.random();
      const side = Math.random() < 0.5 ? -1 : 1;

      // Wall hazard (spike balcony)
      if (roll < 0.58) {
        hazards.push({
          side,
          y: -36,
          w: 44 + (level > 15 ? 8 : 0),
          h: 22
        });
        // Coin arc on the opposite safe side
        for (let k = 0; k < 3; k++) {
          coins.push({
            x: side < 0 ? RIGHT_X : LEFT_X,
            y: -26 - k * 34,
            taken: false
          });
        }
      } else {
        // Mid-air slashable enemy (crow / bamboo ninja)
        const kind = Math.random() < 0.55 ? 'crow' : 'samurai';
        enemies.push({
          kind,
          x: W * 0.5 + (Math.random() - 0.5) * (W - WALL_W * 2 - 90),
          y: -36,
          vx: (Math.random() < 0.5 ? -1 : 1) * (42 + level * 1.8),
          r: 19,
          alive: true
        });
        coins.push({ x: W * 0.5, y: -74, taken: false });
      }
    }

    function onPtrDown() { doLeap(); }
    function onKeyDown(e) {
      if (e.code === 'Space' || e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'KeyA' || e.code === 'KeyD') {
        e.preventDefault();
        doLeap();
      }
      if (e.code === 'ShiftLeft' || e.code === 'KeyE' || e.code === 'ArrowUp') {
        e.preventDefault();
        triggerDash();
      }
    }

    canvas.addEventListener('pointerdown', onPtrDown);
    window.addEventListener('keydown', onKeyDown);
    btnJump.addEventListener('click', doLeap);
    btnDash.addEventListener('click', triggerDash);

    function update(dt) {
      if (ended) return;
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      if (ninja.invuln > 0) ninja.invuln = Math.max(0, ninja.invuln - dt);
      if (dashDur > 0) dashDur = Math.max(0, dashDur - dt);

      const baseSpd = 210 + level * 4.8;
      const spd = boss ? 75 : (dashDur > 0 ? baseSpd * 2.15 : baseSpd);
      scrollY += spd * dt;

      if (!boss) {
        climbed += (spd * dt) * 0.34;
        score += (spd * dt) * 0.08;
      }

      // Check summit
      if (!boss && climbed >= targetHeight) {
        if (isBossLevel) {
          const bhp = 5 + Math.floor(level / 5) * 2;
          boss = {
            x: W * 0.5, y: -60, targetY: PLAYER_Y - 12,
            hp: bhp, maxHp: bhp, vx: 65 + worldIdx * 20,
            fireT: 1.4, hurtT: 0
          };
          hazards.length = 0;
          enemies.length = 0;
          SFX.launch();
          fx.shake(10);
          fx.popup(W * 0.5, H * 0.36, '👑 زعيم السطح! اقفز واقطعه!', '#fbbf24', 16);
        } else {
          finishWin();
          return;
        }
      }

      // Update Ninja leap
      if (ninja.jumping) {
        ninja.jumpT += dt * 4.8;
        const t = Math.min(1, ninja.jumpT);
        // Smooth ease with slight arc
        ninja.x = Phys.lerp(ninja.fromX, ninja.toX, t);
        ninja.rot += dt * 20 * ninja.side;
        ninja.trail.push({ x: ninja.x, y: PLAYER_Y - Math.sin(t * Math.PI) * 18, life: 0.22 });
        if (t >= 1) {
          ninja.jumping = false;
          ninja.x = ninja.toX;
          ninja.rot = 0;
        }
      } else {
        ninja.x = ninja.side < 0 ? LEFT_X : RIGHT_X;
      }

      for (let i = ninja.trail.length - 1; i >= 0; i--) {
        ninja.trail[i].life -= dt;
        ninja.trail[i].y += spd * 0.5 * dt;
        if (ninja.trail[i].life <= 0) ninja.trail.splice(i, 1);
      }

      // Petals
      for (const pt of petals) {
        pt.x += pt.vx * dt;
        pt.y += (pt.vy + spd * 0.25) * dt;
        pt.rot += dt * 2.5;
        if (pt.y > H + 12) { pt.y = -12; pt.x = Math.random() * W; }
        if (pt.x < -12) pt.x = W + 12;
      }

      // Spawn patterns while climbing
      if (!boss) {
        spawnDist -= spd * dt;
        if (spawnDist <= 0) {
          spawnDist = Math.max(125, 205 - level * 2.2);
          spawnPattern();
        }
      }

      const ny = ninja.jumping ? PLAYER_Y - Math.sin(Math.min(1, ninja.jumpT) * Math.PI) * 18 : PLAYER_Y;

      // Update Wall Hazards
      for (let i = hazards.length - 1; i >= 0; i--) {
        const hz = hazards[i];
        hz.y += spd * dt;
        const hx = hz.side < 0 ? WALL_W : W - WALL_W - hz.w;
        if (
          ninja.x + 14 > hx && ninja.x - 14 < hx + hz.w &&
          ny + 14 > hz.y && ny - 14 < hz.y + hz.h
        ) {
          if (dashDur > 0) {
            fx.splinters(hx + hz.w * 0.5, hz.y + hz.h * 0.5, '#fbbf24', 10);
            SFX.wood();
            score += 30;
            hazards.splice(i, 1);
            continue;
          } else {
            hurtNinja();
            hazards.splice(i, 1);
            continue;
          }
        }
        if (hz.y > H + 40) hazards.splice(i, 1);
      }

      // Update Slashable Enemies
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.y += spd * 0.85 * dt;
        e.x += e.vx * dt;
        if (e.x < WALL_W + 26 || e.x > W - WALL_W - 26) e.vx *= -1;

        if (Phys.dist(ninja.x, ny, e.x, e.y) < e.r + 18) {
          if (ninja.jumping || dashDur > 0) {
            // Clean Katana Slash!
            SFX.slice();
            haptic(12);
            fx.freeze(0.03);
            fx.ring(e.x, e.y, '#38bdf8', 54);
            fx.burst(e.x, e.y, '#fde047', 16, 170, 220);
            streak++;
            const pts = 55 + Math.min(streak, 5) * 15;
            score += pts;
            dashCharge = Math.min(100, dashCharge + 22);
            fx.popup(e.x, e.y - 12, `⚔️ +${pts}`, '#7dd3fc', 15);
            if (streak >= 3 && !hasShield) {
              hasShield = true;
              streak = 0;
              SFX.shield();
              fx.popup(W * 0.5, H * 0.48, '🛡️ درع النينجا مفعّل!', '#38bdf8', 16);
            }
            enemies.splice(i, 1);
            continue;
          } else {
            hurtNinja();
            enemies.splice(i, 1);
            continue;
          }
        }
        if (e.y > H + 45) enemies.splice(i, 1);
      }

      // Update Coins
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.y += spd * dt;
        if (!c.taken && Phys.dist(ninja.x, ny, c.x, c.y) < 28) {
          c.taken = true;
          score += 20;
          dashCharge = Math.min(100, dashCharge + 7);
          SFX.combo(1);
          fx.burst(c.x, c.y, '#fbbf24', 7, 100, 120);
          coins.splice(i, 1);
          continue;
        }
        if (c.y > H + 30) coins.splice(i, 1);
      }

      // Update Roof Boss
      if (boss) {
        boss.y = Phys.lerp(boss.y, boss.targetY - 125 + Math.sin(elapsed * 2.2) * 115, dt * 3.0);
        boss.x += boss.vx * dt;
        if (boss.x < WALL_W + 58 || boss.x > W - WALL_W - 58) boss.vx *= -1;
        if (boss.hurtT > 0) boss.hurtT = Math.max(0, boss.hurtT - dt);

        boss.fireT -= dt;
        if (boss.fireT <= 0) {
          boss.fireT = Math.max(0.85, 1.55 - worldIdx * 0.22);
          const ang = Math.atan2(ny - boss.y, ninja.x - boss.x);
          const bSpd = 210 + level * 4;
          bossShots.push({ x: boss.x, y: boss.y, vx: Math.cos(ang) * bSpd, vy: Math.sin(ang) * bSpd, rot: 0 });
          SFX.swoosh();
        }

        // Player slashes boss by leaping through him!
        if (boss.hurtT <= 0 && (ninja.jumping || dashDur > 0) && Phys.dist(ninja.x, ny, boss.x, boss.y) < 42) {
          boss.hp--;
          boss.hurtT = 0.45;
          score += 90;
          dashCharge = Math.min(100, dashCharge + 24);
          SFX.slice();
          haptic(16);
          fx.freeze(0.035);
          fx.shake(9);
          fx.burst(boss.x, boss.y, '#fbbf24', 20, 180, 180);
          fx.popup(boss.x, boss.y - 26, '⚔️ ضربة زعيم!', '#fde047', 16);
          if (boss.hp <= 0) {
            score += 350;
            fx.flash(0.45);
            fx.burst(boss.x, boss.y, '#fb923c', 36, 220, 160);
            boss = null;
            finishWin();
            return;
          }
        }
      }

      for (let i = bossShots.length - 1; i >= 0; i--) {
        const s = bossShots[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += dt * 14;
        if (Phys.dist(ninja.x, ny, s.x, s.y) < 20) {
          if (dashDur > 0) {
            fx.burst(s.x, s.y, '#38bdf8', 8, 120, 120);
          } else {
            hurtNinja();
          }
          bossShots.splice(i, 1);
          continue;
        }
        if (s.x < 0 || s.x > W || s.y < -30 || s.y > H + 30) bossShots.splice(i, 1);
      }

      api.onScore(Math.round(score));
      updateButtonsUI();
    }

    function drawNinja(x, y) {
      if (ninja.invuln > 0 && Math.floor(elapsed * 16) % 2 === 0 && dashDur <= 0) return;

      // Katana slash trail
      for (const tr of ninja.trail) {
        const a = tr.life / 0.22;
        Draw.ambientGlow(ctx, tr.x, tr.y, 26 * a, dashDur > 0 ? '#fbbf24' : '#38bdf8', a * 0.55);
      }

      ctx.save();
      ctx.translate(x, y);
      if (ninja.jumping) ctx.rotate(ninja.rot);

      // Shield bubble
      if (hasShield || dashDur > 0) {
        ctx.strokeStyle = dashDur > 0 ? '#fde047' : '#38bdf8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 24 + Math.sin(elapsed * 12) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Fluttering Red Scarf
      const sway = Math.sin(elapsed * 16) * 5;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(-ninja.side * 12, 8 + sway, -ninja.side * 22, 16 + sway);
      ctx.stroke();

      // Glossy Ninja Body & Hood
      Draw.glossySphere(ctx, 0, 0, 16, '#3b82f6', '#1e3a8a', '#0f172a', true);
      // Headband
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-15, -7, 30, 5);
      // Expressive Eyes
      Draw.cuteEyes(ctx, 0, -2, 5.5, 2.7, ninja.side * 1.2, -0.5, elapsed, false);

      // Katana Slash Ring when leaping
      if (ninja.jumping) {
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 1.35);
        ctx.stroke();
      }
      ctx.restore();
    }

    function render() {
      fx.beginShake(ctx);

      // 1. Sky Gradient + God Rays
      const sg = ctx.createLinearGradient(0, 0, 0, H);
      sg.addColorStop(0, W_INFO.skyA);
      sg.addColorStop(0.55, W_INFO.skyB);
      sg.addColorStop(1, W_INFO.skyC);
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(255,245,210,0.075)', 3);

      // 2. Floating Cherry Petals / Snow
      ctx.fillStyle = W_INFO.petal;
      for (const pt of petals) {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.r, pt.r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Twin Ancient Pagoda Walls + Glowing Lanterns
      [0, W - WALL_W].forEach((wx, idx) => {
        const wg = ctx.createLinearGradient(wx, 0, wx + WALL_W, 0);
        wg.addColorStop(0, idx === 0 ? W_INFO.wallB : W_INFO.wallA);
        wg.addColorStop(1, idx === 0 ? W_INFO.wallA : W_INFO.wallB);
        ctx.fillStyle = wg;
        ctx.fillRect(wx, 0, WALL_W, H);

        // Scrolling horizontal timber joints & glowing paper lanterns
        const step = 76;
        const off = scrollY % step;
        for (let y = -step + off; y < H + step; y += step) {
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(wx, y, WALL_W, 4);
          ctx.fillStyle = W_INFO.trim;
          ctx.fillRect(idx === 0 ? WALL_W - 4 : wx, y, 4, step - 6);

          // Glowing Lantern
          const lx = idx === 0 ? WALL_W - 14 : wx + 14;
          Draw.ambientGlow(ctx, lx, y + 36, 22, W_INFO.lantern, 0.32);
          Draw.glossySphere(ctx, lx, y + 36, 7.5, '#fef08a', W_INFO.lantern, '#9a3412', false);
        }
      });

      // 4. Wall Spike Hazards
      for (const hz of hazards) {
        const hx = hz.side < 0 ? WALL_W : W - WALL_W - hz.w;
        Draw.woodPlank(ctx, hx, hz.y, hz.w, hz.h);
        // Metallic warning spikes on top & bottom
        ctx.fillStyle = '#e2e8f0';
        for (let sx = hx + 6; sx < hx + hz.w - 4; sx += 12) {
          ctx.beginPath();
          ctx.moveTo(sx - 4, hz.y);
          ctx.lineTo(sx, hz.y - 8);
          ctx.lineTo(sx + 4, hz.y);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 5. Golden Coins
      for (const c of coins) {
        Draw.ambientGlow(ctx, c.x, c.y, 16, '#fbbf24', 0.28);
        Draw.glossySphere(ctx, c.x, c.y, 9.5, '#fef08a', '#f59e0b', '#92400e', false);
      }

      // 6. Mid-Air Enemies
      for (const e of enemies) {
        const wingY = Math.sin(elapsed * 16 + e.x) * 6;
        ctx.fillStyle = e.kind === 'crow' ? '#312e81' : '#991b1b';
        ctx.beginPath();
        ctx.ellipse(e.x - 16, e.y + wingY * 0.5, 12, 6, -0.3, 0, Math.PI * 2);
        ctx.ellipse(e.x + 16, e.y + wingY * 0.5, 12, 6, 0.3, 0, Math.PI * 2);
        ctx.fill();
        Draw.glossySphere(ctx, e.x, e.y, e.r, '#fda4af', e.kind === 'crow' ? '#4f46e5' : '#dc2626', '#1e1b4b', true);
        Draw.cuteEyes(ctx, e.x, e.y - 2, 5, 2.6, 0, 1, elapsed, false);
      }

      // 7. Roof Boss
      if (boss) {
        Draw.ambientGlow(ctx, boss.x, boss.y, 52, '#ef4444', 0.35);
        Draw.glossySphere(ctx, boss.x, boss.y, 32, boss.hurtT > 0 ? '#ffffff' : '#fca5a5', '#b91c1c', '#450a0a', true);
        Draw.crown(ctx, boss.x, boss.y - 34, 15);
        Draw.cuteEyes(ctx, boss.x, boss.y - 3, 9, 4.2, 0, 1.5, elapsed, false);
      }

      // Boss Shurikens
      for (const s of bossShots) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillStyle = '#e2e8f0';
        for (let k = 0; k < 4; k++) {
          ctx.rotate(Math.PI * 0.5);
          ctx.beginPath();
          ctx.moveTo(0, -11); ctx.lineTo(4, -3); ctx.lineTo(0, 0); ctx.lineTo(-4, -3);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // 8. Ninja Hero
      const ny = ninja.jumping ? PLAYER_Y - Math.sin(Math.min(1, ninja.jumpT) * Math.PI) * 18 : PLAYER_Y;
      drawNinja(ninja.x, ny);

      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // 9. Cinema Glass HUD
      Draw.hudPill(ctx, 10, 10, 130, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '800 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fecdd3';
      ctx.fillText(`❤️ ${hp}/${maxHp} ${hasShield ? '🛡️' : ''}`, 18, 26);
      Draw.hudBar(ctx, 18, 33, 114, 7, hp / maxHp, '#ef4444', '#4ade80');

      Draw.hudPill(ctx, W - 140, 10, 130, 38);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'right';
      const pct = Math.min(100, Math.round((climbed / targetHeight) * 100));
      ctx.fillText(boss ? '👑 زعيم السطح' : `🏯 الارتفاع ${pct}%`, W - 18, 26);
      Draw.hudBar(ctx, W - 130, 33, 112, 7, climbed / targetHeight, '#38bdf8', '#fbbf24');

      if (boss) {
        Draw.hudPill(ctx, W * 0.5 - 102, 56, 204, 32);
        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'center';
        ctx.fillText('👑 زعيم الساموراي', W * 0.5, 70);
        Draw.hudBar(ctx, W * 0.5 - 90, 76, 180, 7, Math.max(0, boss.hp / boss.maxHp), '#ef4444', '#fbbf24');
      }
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
      resetClimb();
      paused = false;
      startLoop();
    }

    resetClimb();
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
        window.removeEventListener('keydown', onKeyDown);
      }
    };
  });
})();
