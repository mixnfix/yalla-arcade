/* =====================================================================
 * مغامرة الفارس — Cinema 2.5D Classic Side-Scrolling Platformer
 * Double Jump · Stomp Slimes · Golden Treasure Blocks · Sword Wave Slash
 * 3 Fantasy Worlds · 30 Handcrafted Courses · King Slime Bosses Every 5th Level
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const WORLDS = [
    {
      name: 'وادي المروج',
      skyA: '#0284c7', skyB: '#7dd3fc', skyC: '#fef9c3',
      grassTop: '#22c55e', dirtA: '#92400e', dirtB: '#451a03',
      slimeHi: '#86efac', slimeMid: '#16a34a', slimeLo: '#14532d', hillCol: 'rgba(21,128,61,0.35)'
    },
    {
      name: 'كهوف الكريستال',
      skyA: '#0f172a', skyB: '#312e81', skyC: '#6d28d9',
      grassTop: '#38bdf8', dirtA: '#334155', dirtB: '#0f172a',
      slimeHi: '#d8b4fe', slimeMid: '#9333ea', slimeLo: '#4c1d95', hillCol: 'rgba(139,92,246,0.28)'
    },
    {
      name: 'قلعة الغيوم',
      skyA: '#1e1b4b', skyB: '#db2777', skyC: '#fde68a',
      grassTop: '#fbbf24', dirtA: '#78350f', dirtB: '#451a03',
      slimeHi: '#fca5a5', slimeMid: '#dc2626', slimeLo: '#7f1d1d', hillCol: 'rgba(251,191,36,0.24)'
    }
  ];

  const STAGE_NAMES = [
    'مروج البداية', 'جسر النهر', 'مكعبات الذهب', 'تلال السلايم', 'ملك السلايم الأخضر',
    'غابة الفارس', 'شلالات السماء', 'قفزة الوادي', 'طريق القلعة', 'بطل وادي المروج',
    'مدخل الكهف', 'جسر الكريستال', 'أحجار النور', 'وادي الألماس', 'ملك سلايم الكريستال',
    'أعماق الياقوت', 'نهر النجوم', 'كهف الصدى', 'طريق الجواهر', 'سيد كهوف الكريستال',
    'سلالم الغيوم', 'أبراج الشفق', 'جزر السحاب', 'ممر التاج', 'ملك سلايم القلعة',
    'قمة الرياح', 'بوابة الشمس', 'حرس الملك', 'الرحلة الأخيرة', 'أسطورة الفارس الذهبي'
  ];

  registerGame('knight-quest', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const stageName = STAGE_NAMES[level - 1] || `مرحلة ${level}`;

    const stage = makeCanvasStage(container, 410, 0.56, 440);
    const { W, H, wrap, canvas, ctx, overlay } = stage;
    const fx = createFX();

    const GROUND_Y = H - 54;
    const GRAV = 1150;

    // Strictly LTR Platformer Controls Strip
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[410px] grid grid-cols-4 gap-1.5 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-hold="left" class="btn-tactile py-3.5 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-sm">◀ يسار</button>
      <button type="button" dir="ltr" data-hold="right" class="btn-tactile py-3.5 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-sm">يمين ▶</button>
      <button type="button" dir="ltr" data-act="jump" class="btn-tactile py-3.5 rounded-2xl bg-sky-600 active:bg-sky-500 border border-sky-300/40 text-white font-black text-sm">⬆️ قفز</button>
      <button type="button" dir="ltr" data-act="slash" class="btn-tactile py-3.5 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-sm">⚔️ سيف</button>
    `;
    wrap.appendChild(controls);
    const btnLeft = controls.querySelector('[data-hold="left"]');
    const btnRight = controls.querySelector('[data-hold="right"]');
    const btnJump = controls.querySelector('[data-act="jump"]');
    const btnSlash = controls.querySelector('[data-act="slash"]');

    const maxHp = 4;
    let hp = maxHp;
    let score = 0;
    let coinsGot = 0;
    let camX = 0;
    let elapsed = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let rafId = null;
    let lastTs = 0;

    const knight = {
      x: 64, y: GROUND_Y - 22, vx: 0, vy: 0, w: 28, h: 36,
      facing: 1, onGround: false, jumpsLeft: 2, invuln: 0, slashCd: 0, slashAnim: 0
    };
    const hold = { left: false, right: false };
    const keys = {};

    let platforms = [];
    let qBlocks = [];
    let coins = [];
    let slimes = [];
    let waves = [];
    let boss = null;
    let goalX = 1600;

    function buildLevel() {
      platforms = [];
      qBlocks = [];
      coins = [];
      slimes = [];
      waves = [];
      boss = null;

      // Ground segments with fun jumpable chasms + elevated platforms
      const segments = 7 + Math.min(5, Math.floor(level / 5));
      let cx = 0;
      platforms.push({ x: -40, y: GROUND_Y, w: 320, h: 70, ground: true });
      cx = 280;

      for (let i = 0; i < segments; i++) {
        const gap = 58 + ((level * 7 + i * 13) % 34);
        cx += gap;
        const segW = 190 + ((level * 11 + i * 29) % 110);
        platforms.push({ x: cx, y: GROUND_Y, w: segW, h: 70, ground: true });

        // Elevated floating island platform
        const platY = GROUND_Y - 76 - ((i % 2) * 38);
        const platX = cx + 26;
        const platW = Math.min(110, segW - 40);
        platforms.push({ x: platX, y: platY, w: platW, h: 20, ground: false });

        // Golden ? Treasure Block
        if (i % 2 === 0) {
          qBlocks.push({
            x: platX + platW * 0.5 - 14,
            y: platY - 62,
            w: 28, h: 28,
            hit: false, bounce: 0, heal: i === 2
          });
        }

        // Coin arc over platform
        for (let k = 0; k < 3; k++) {
          coins.push({ x: platX + 18 + k * 34, y: platY - 24, taken: false });
        }

        // Patrolling Slime
        slimes.push({
          x: cx + segW * 0.5,
          y: GROUND_Y - 15,
          minX: cx + 18,
          maxX: cx + segW - 18,
          vx: (i % 2 === 0 ? 1 : -1) * (54 + level * 2.1),
          r: 15,
          alive: true
        });

        cx += segW;
      }

      // Final Castle Arena Platform
      const arenaX = cx + 52;
      const arenaW = isBossLevel ? 360 : 220;
      platforms.push({ x: arenaX, y: GROUND_Y, w: arenaW, h: 70, ground: true });
      goalX = arenaX + arenaW - 64;

      if (isBossLevel) {
        const bhp = 5 + Math.floor(level / 5) * 2;
        boss = {
          x: arenaX + 170, y: GROUND_Y - 30,
          minX: arenaX + 42, maxX: arenaX + arenaW - 95,
          vx: 72 + worldIdx * 24, vy: 0, r: 30,
          hp: bhp, maxHp: bhp, jumpT: 1.5, hurtT: 0
        };
      }
    }

    function resetStage() {
      hp = maxHp;
      score = 0;
      coinsGot = 0;
      camX = 0;
      elapsed = 0;
      ended = false;
      knight.x = 64; knight.y = GROUND_Y - 22; knight.vx = 0; knight.vy = 0;
      knight.facing = 1; knight.onGround = false; knight.jumpsLeft = 2;
      knight.invuln = 0.8; knight.slashCd = 0; knight.slashAnim = 0;
      hold.left = false; hold.right = false;
      buildLevel();
      fx.clear();
      overlay.hide();
      api.onScore(0);
      api.onGoal(
        isBossLevel
          ? `${W_INFO.name} · ${stageName} — اهزم ملك السلايم وارفع راية القلعة!`
          : `${W_INFO.name} · ${stageName} — اقفز فوق السلايم واجمع الذهب حتى راية القلعة!`
      );
    }

    function doJump() {
      if (ended || paused || knight.jumpsLeft <= 0) return;
      knight.vy = knight.jumpsLeft === 2 ? -470 : -425;
      knight.onGround = false;
      knight.jumpsLeft--;
      SFX.swoosh();
      haptic(8);
      fx.burst(knight.x - camX, knight.y + 18, '#e0f2fe', 5, 70, 120);
    }

    function doSlash() {
      if (ended || paused || knight.slashCd > 0) return;
      knight.slashCd = 0.34;
      knight.slashAnim = 0.22;
      SFX.slice();
      haptic(10);
      waves.push({
        x: knight.x + knight.facing * 20,
        y: knight.y,
        vx: knight.facing * 390,
        life: 0.42
      });
    }

    function hurtKnight() {
      if (knight.invuln > 0 || ended) return;
      hp = Math.max(0, hp - 1);
      knight.invuln = 1.3;
      knight.vy = -310;
      SFX.hit();
      haptic(18);
      fx.shake(10);
      fx.flash(0.22);
      fx.burst(knight.x - camX, knight.y, '#fb7185', 14, 150, 220);
      if (hp <= 0) finishLose();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      const finalScore = Math.round(score + hp * 60 + coinsGot * 15);
      const stars = hp >= 4 ? 3 : hp >= 2 ? 2 : 1;
      api.onScore(finalScore);
      api.onLevelComplete(level, finalScore, stars);
      SFX.win();
      haptic(25);
      overlay.show({
        title: isBossLevel ? 'انتصار الفارس على ملك السلايم!' : `وصلت للقلعة ${level}!`,
        subtitle: `${W_INFO.name} · ${stageName} · عملات: ${coinsGot}`,
        scoreText: `السكور: ${finalScore}`,
        stars,
        buttonText: level < 30 ? `المستوى ${level + 1} ◀` : 'إعادة المغامرة',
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
        icon: '🛡️',
        title: 'سقط الفارس في المغامرة!',
        subtitle: 'استخدم القفز المزدوج وموجة السيف لتجاوز الفجوات وهزيمة السلايم.',
        scoreText: `السكور: ${finalScore}`,
        isNewBest: isNew,
        buttonText: 'إعادة المحاولة',
        onAction: () => restart(),
        secondaryText: 'المستويات',
        onSecondary: () => api.openLevelPicker()
      });
    }

    function bindHold(btn, prop) {
      const dn = e => { e.preventDefault(); hold[prop] = true; };
      const up = () => { hold[prop] = false; };
      btn.addEventListener('pointerdown', dn);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('pointercancel', up);
    }
    bindHold(btnLeft, 'left');
    bindHold(btnRight, 'right');
    btnJump.addEventListener('pointerdown', e => { e.preventDefault(); doJump(); });
    btnSlash.addEventListener('pointerdown', e => { e.preventDefault(); doSlash(); });

    function onKeyDown(e) {
      keys[e.code] = true;
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') { e.preventDefault(); doJump(); }
      if (e.code === 'ShiftLeft' || e.code === 'KeyE' || e.code === 'KeyJ') doSlash();
    }
    function onKeyUp(e) { keys[e.code] = false; }
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function hitQBlock(qb) {
      if (qb.hit) return;
      qb.hit = true;
      qb.bounce = 1;
      SFX.cup();
      haptic(12);
      if (qb.heal && hp < maxHp) {
        hp++;
        fx.popup(qb.x + 14 - camX, qb.y - 16, '+1 ❤️ قلب!', '#4ade80', 15);
      } else {
        coinsGot += 3;
        score += 75;
        fx.popup(qb.x + 14 - camX, qb.y - 16, '+75 🪙 كنز!', '#fde047', 15);
      }
      fx.burst(qb.x + 14 - camX, qb.y, '#fbbf24', 14, 150, 220);
    }

    function update(dt) {
      if (ended) return;
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      // Horizontal Movement
      let dir = 0;
      if (hold.left || keys.ArrowLeft || keys.KeyA) dir -= 1;
      if (hold.right || keys.ArrowRight || keys.KeyD) dir += 1;
      if (dir !== 0) {
        knight.facing = dir;
        knight.vx = Phys.lerp(knight.vx, dir * 220, Math.min(1, dt * 14));
      } else {
        knight.vx *= Math.max(0, 1 - dt * 14);
      }
      knight.x = Math.max(18, knight.x + knight.vx * dt);

      // Vertical Physics & Platform Landing
      const prevBottom = knight.y + knight.h * 0.5;
      knight.vy = Math.min(680, knight.vy + GRAV * dt);
      knight.y += knight.vy * dt;
      knight.onGround = false;

      for (const pl of platforms) {
        if (knight.x + 11 > pl.x && knight.x - 11 < pl.x + pl.w) {
          const curBottom = knight.y + knight.h * 0.5;
          if (knight.vy >= 0 && prevBottom <= pl.y + 10 && curBottom >= pl.y) {
            knight.y = pl.y - knight.h * 0.5;
            knight.vy = 0;
            knight.onGround = true;
            knight.jumpsLeft = 2;
          }
        }
      }

      // Fell into Chasm -> Recover on nearest left ground at cost of 1 heart
      if (knight.y > H + 52) {
        hurtKnight();
        if (!ended) {
          let safe = platforms[0];
          for (const pl of platforms) if (pl.ground && pl.x <= knight.x) safe = pl;
          knight.x = safe.x + 36;
          knight.y = safe.y - 44;
          knight.vx = 0; knight.vy = 0;
        }
      }

      if (knight.invuln > 0) knight.invuln = Math.max(0, knight.invuln - dt);
      if (knight.slashCd > 0) knight.slashCd = Math.max(0, knight.slashCd - dt);
      if (knight.slashAnim > 0) knight.slashAnim = Math.max(0, knight.slashAnim - dt);

      // Head-bump Golden ? Blocks
      for (const qb of qBlocks) {
        if (qb.bounce > 0) qb.bounce = Math.max(0, qb.bounce - dt * 5);
        if (!qb.hit && knight.x + 12 > qb.x && knight.x - 12 < qb.x + qb.w && knight.y - 18 < qb.y + qb.h && knight.y + 18 > qb.y) {
          hitQBlock(qb);
          if (knight.vy < 0) knight.vy = 80;
        }
      }

      // Collect Coins
      for (const c of coins) {
        if (!c.taken && Phys.dist(knight.x, knight.y, c.x, c.y) < 24) {
          c.taken = true;
          coinsGot++;
          score += 20;
          SFX.combo(1);
          fx.burst(c.x - camX, c.y, '#fbbf24', 7, 110, 140);
        }
      }

      // Sword Waves
      for (let i = waves.length - 1; i >= 0; i--) {
        const w = waves[i];
        w.x += w.vx * dt;
        w.life -= dt;
        let used = false;
        for (const qb of qBlocks) {
          if (!qb.hit && w.x > qb.x && w.x < qb.x + qb.w && w.y > qb.y && w.y < qb.y + qb.h) hitQBlock(qb);
        }
        for (const s of slimes) {
          if (s.alive && Phys.dist(w.x, w.y, s.x, s.y) < s.r + 16) {
            s.alive = false;
            used = true;
            score += 55;
            SFX.explode();
            fx.burst(s.x - camX, s.y, W_INFO.slimeMid, 14, 150, 180);
            fx.popup(s.x - camX, s.y - 16, '+55', '#fde047', 14);
            break;
          }
        }
        if (!used && boss && boss.hurtT <= 0 && Phys.dist(w.x, w.y, boss.x, boss.y) < boss.r + 16) {
          boss.hp--;
          boss.hurtT = 0.35;
          used = true;
          score += 65;
          SFX.wood();
          fx.burst(boss.x - camX, boss.y, '#fde047', 14, 160, 160);
          if (boss.hp <= 0) {
            score += 350;
            SFX.explode();
            fx.flash(0.42);
            fx.shake(14);
            fx.burst(boss.x - camX, boss.y, '#fbbf24', 30, 210, 180);
            boss = null;
          }
        }
        if (used || w.life <= 0) waves.splice(i, 1);
      }

      // Patrolling Slimes (Stomp from above!)
      for (const s of slimes) {
        if (!s.alive) continue;
        s.x += s.vx * dt;
        if (s.x < s.minX) { s.x = s.minX; s.vx = Math.abs(s.vx); }
        if (s.x > s.maxX) { s.x = s.maxX; s.vx = -Math.abs(s.vx); }
        if (Phys.dist(knight.x, knight.y, s.x, s.y) < s.r + 16) {
          if (knight.vy > 40 && knight.y < s.y) {
            s.alive = false;
            knight.vy = -380;
            knight.jumpsLeft = 2;
            score += 65;
            SFX.combo(2);
            haptic(12);
            fx.burst(s.x - camX, s.y, W_INFO.slimeMid, 14, 150, 180);
            fx.popup(s.x - camX, s.y - 18, '+65 سحق!', '#86efac', 14);
          } else {
            hurtKnight();
          }
        }
      }

      // King Slime Boss
      if (boss) {
        if (boss.hurtT > 0) boss.hurtT = Math.max(0, boss.hurtT - dt);
        boss.x += boss.vx * dt;
        if (boss.x < boss.minX) { boss.x = boss.minX; boss.vx = Math.abs(boss.vx); }
        if (boss.x > boss.maxX) { boss.x = boss.maxX; boss.vx = -Math.abs(boss.vx); }
        boss.jumpT -= dt;
        if (boss.jumpT <= 0 && boss.y >= GROUND_Y - boss.r - 1) {
          boss.jumpT = 1.65;
          boss.vy = -420;
        }
        boss.vy += GRAV * dt;
        boss.y += boss.vy * dt;
        if (boss.y >= GROUND_Y - boss.r) { boss.y = GROUND_Y - boss.r; boss.vy = 0; }

        if (Phys.dist(knight.x, knight.y, boss.x, boss.y) < boss.r + 16) {
          if (knight.vy > 40 && knight.y < boss.y - 6 && boss.hurtT <= 0) {
            boss.hp -= 2;
            boss.hurtT = 0.45;
            knight.vy = -410;
            knight.jumpsLeft = 2;
            score += 95;
            SFX.combo(3);
            fx.shake(8);
            fx.burst(boss.x - camX, boss.y, '#fbbf24', 18, 180, 160);
            if (boss.hp <= 0) {
              score += 350;
              SFX.explode();
              fx.flash(0.42);
              fx.burst(boss.x - camX, boss.y, '#fbbf24', 32, 220, 180);
              boss = null;
            }
          } else {
            hurtKnight();
          }
        }
      }

      // Reach Castle Flag (if boss defeated)
      if (!boss && Math.abs(knight.x - goalX) < 34) {
        finishWin();
        return;
      }

      // Smooth Camera Tracking
      const targetCam = Math.max(0, knight.x - W * 0.36);
      camX = Phys.lerp(camX, targetCam, Math.min(1, dt * 8));
      api.onScore(Math.round(score));
    }

    function render() {
      fx.beginShake(ctx);

      // 1. Sky + God Rays + Parallax Hills
      const sg = ctx.createLinearGradient(0, 0, 0, H);
      sg.addColorStop(0, W_INFO.skyA);
      sg.addColorStop(0.6, W_INFO.skyB);
      sg.addColorStop(1, W_INFO.skyC);
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(255,250,220,0.075)', 3);

      ctx.fillStyle = W_INFO.hillCol;
      for (let i = 0; i < 6; i++) {
        const hx = ((i * 180 - camX * 0.22) % (W + 240) + (W + 240)) % (W + 240) - 120;
        ctx.beginPath(); ctx.arc(hx, GROUND_Y + 25, 95, Math.PI, 0); ctx.fill();
      }

      ctx.save();
      ctx.translate(-camX, 0);

      // 2. Platforms
      for (const pl of platforms) {
        if (pl.x + pl.w < camX - 40 || pl.x > camX + W + 40) continue;
        const dg = ctx.createLinearGradient(pl.x, pl.y, pl.x, pl.y + pl.h);
        dg.addColorStop(0, W_INFO.dirtA);
        dg.addColorStop(1, W_INFO.dirtB);
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.roundRect(pl.x, pl.y, pl.w, pl.h, pl.ground ? 6 : 8);
        ctx.fill();
        ctx.fillStyle = W_INFO.grassTop;
        ctx.beginPath();
        ctx.roundRect(pl.x, pl.y, pl.w, 8, 5);
        ctx.fill();
      }

      // 3. Golden ? Blocks
      for (const qb of qBlocks) {
        if (qb.x + qb.w < camX - 30 || qb.x > camX + W + 30) continue;
        const by = qb.y - qb.bounce * 8;
        if (qb.hit) {
          Draw.stoneBlock(ctx, qb.x, by, qb.w, qb.h);
        } else {
          const g = ctx.createLinearGradient(qb.x, by, qb.x, by + qb.h);
          g.addColorStop(0, '#fef08a'); g.addColorStop(1, '#d97706');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.roundRect(qb.x, by, qb.w, qb.h, 5); ctx.fill();
          ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.fillStyle = '#78350f';
          ctx.font = '900 16px Cairo, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★', qb.x + qb.w * 0.5, by + 20);
        }
      }

      // 4. Coins
      for (const c of coins) {
        if (c.taken || c.x < camX - 20 || c.x > camX + W + 20) continue;
        const bob = Math.sin(elapsed * 5 + c.x * 0.05) * 3;
        Draw.ambientGlow(ctx, c.x, c.y + bob, 14, '#fbbf24', 0.25);
        Draw.glossySphere(ctx, c.x, c.y + bob, 8.5, '#fef08a', '#f59e0b', '#92400e', false);
      }

      // 5. Royal Castle Flag at Goal
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(goalX - 3, GROUND_Y - 110, 6, 110);
      ctx.fillStyle = boss ? '#64748b' : '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(goalX + 3, GROUND_Y - 108);
      ctx.lineTo(goalX + 44, GROUND_Y - 92 + Math.sin(elapsed * 6) * 4);
      ctx.lineTo(goalX + 3, GROUND_Y - 74);
      ctx.closePath();
      ctx.fill();
      Draw.crown(ctx, goalX, GROUND_Y - 116, 10);

      // 6. Slimes
      for (const s of slimes) {
        if (!s.alive || s.x < camX - 30 || s.x > camX + W + 30) continue;
        const sq = Math.sin(elapsed * 8 + s.x * 0.1) * 2;
        Draw.glossySphere(ctx, s.x, s.y + sq * 0.5, s.r, W_INFO.slimeHi, W_INFO.slimeMid, W_INFO.slimeLo, true);
        Draw.cuteEyes(ctx, s.x + (s.vx > 0 ? 2 : -2), s.y - 2, 4.5, 2.3, s.vx > 0 ? 1 : -1, 0, elapsed, true);
      }

      // 7. King Slime Boss
      if (boss) {
        Draw.ambientGlow(ctx, boss.x, boss.y, 48, '#fbbf24', 0.35);
        Draw.glossySphere(ctx, boss.x, boss.y, boss.r, boss.hurtT > 0 ? '#ffffff' : W_INFO.slimeHi, W_INFO.slimeMid, W_INFO.slimeLo, true);
        Draw.crown(ctx, boss.x, boss.y - boss.r - 6, 14);
        Draw.cuteEyes(ctx, boss.x, boss.y - 3, 8, 3.8, -1, 0, elapsed, false);
      }

      // 8. Sword Energy Waves
      for (const w of waves) {
        Draw.ambientGlow(ctx, w.x, w.y, 24, '#38bdf8', 0.55);
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(w.x, w.y, 14, w.vx > 0 ? -1.1 : Math.PI - 1.1, w.vx > 0 ? 1.1 : Math.PI + 1.1);
        ctx.stroke();
      }

      // 9. Chibi Knight Hero
      if (knight.invuln <= 0 || Math.floor(elapsed * 16) % 2 === 0) {
        // Flowing Red Cape
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.moveTo(knight.x, knight.y - 4);
        ctx.lineTo(knight.x - knight.facing * 22, knight.y + 10 + Math.sin(elapsed * 14) * 3);
        ctx.lineTo(knight.x - knight.facing * 6, knight.y + 14);
        ctx.closePath();
        ctx.fill();

        // Armored Body & Helmet
        Draw.glossySphere(ctx, knight.x, knight.y, 16, '#93c5fd', '#2563eb', '#1e3a8a', true);
        // Helmet Plume
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.ellipse(knight.x - knight.facing * 4, knight.y - 17, 9, 4.5, -0.3 * knight.facing, 0, Math.PI * 2); ctx.fill();
        Draw.cuteEyes(ctx, knight.x + knight.facing * 4, knight.y - 2, 4.5, 2.5, knight.facing * 1.2, 0, elapsed, false);

        // Sword Slash Arc
        if (knight.slashAnim > 0) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(knight.x + knight.facing * 12, knight.y, 24, knight.facing > 0 ? -1.2 : Math.PI - 1.2, knight.facing > 0 ? 1.2 : Math.PI + 1.2);
          ctx.stroke();
        }
      }

      ctx.restore();
      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // 10. Cinema Glass HUD
      Draw.hudPill(ctx, 10, 10, 130, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '800 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fecdd3';
      ctx.fillText(`❤️ ${hp}/${maxHp} · 🪙 ${coinsGot}`, 18, 26);
      Draw.hudBar(ctx, 18, 33, 114, 7, hp / maxHp, '#ef4444', '#4ade80');

      Draw.hudPill(ctx, W - 140, 10, 130, 38);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'right';
      const pct = Math.min(100, Math.round((knight.x / goalX) * 100));
      ctx.fillText(boss ? '👑 ملك السلايم' : `🏰 القلعة ${pct}%`, W - 18, 26);
      Draw.hudBar(ctx, W - 130, 33, 112, 7, knight.x / goalX, '#38bdf8', '#fbbf24');

      if (boss) {
        Draw.hudPill(ctx, W * 0.5 - 102, 56, 204, 32);
        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'center';
        ctx.fillText('👑 ملك السلايم العملاق', W * 0.5, 70);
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
      resetStage();
      paused = false;
      startLoop();
    }

    resetStage();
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
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }
    };
  });
})();
