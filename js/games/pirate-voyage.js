/* =====================================================================
 * أسطول القراصنة — Cinema 2.5D Naval Pirate Galleon Battle & Treasure Hunt
 * Broadside Cannons · Sparkling Sea Shimmer · Floating Treasure · Kraken Wave
 * 3 Exotic Seas · 30 Handcrafted Voyages · Giant Ghost Galleon Bosses
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const WORLDS = [
    {
      name: 'بحر الكاريبي',
      seaA: '#0284c7', seaB: '#0369a1', seaC: '#075985',
      islandSand: '#fde68a', palmCol: '#16a34a', enemySail: '#e11d48', accent: '#38bdf8'
    },
    {
      name: 'خليج العواصف',
      seaA: '#1e3a5f', seaB: '#1e293b', seaC: '#0f172a',
      islandSand: '#94a3b8', palmCol: '#15803d', enemySail: '#a855f7', accent: '#c084fc'
    },
    {
      name: 'بحر الكنز الذهبي',
      seaA: '#0e7490', seaB: '#115e59', seaC: '#134e4a',
      islandSand: '#fbbf24', palmCol: '#22c55e', enemySail: '#f97316', accent: '#fbbf24'
    }
  ];

  const VOYAGE_NAMES = [
    'ميناء النخيل', 'جزر اللؤلؤ', 'خليج الذهب', 'مطاردة الأسطول', 'سفينة الأشباح الأولى',
    'شعاب المرجان', 'كنز القبطان', 'بوابة البحر', 'معركة الخليج', 'قبطان بحر الكاريبي',
    'مدخل العاصفة', 'أمواج الرعد', 'دوامة الشمال', 'أسطول الضباب', 'سفينة الرعد العملاقة',
    'صخور البرق', 'كمين السفن', 'خليج الظلام', 'الحصار البحري', 'سيد خليج العواصف',
    'شاطئ الياقوت', 'جزر الكنز', 'تيار الذهب', 'حرس السلطان', 'الأسطول الملكي الشبح',
    'ممر المرجان', 'أمواج اللهب', 'معركة التاج', 'الرحلة الأخيرة', 'أسطورة بحار الكنز'
  ];

  registerGame('pirate-voyage', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const voyageName = VOYAGE_NAMES[level - 1] || `رحلة ${level}`;

    const stage = makeCanvasStage(container, 400, 0.58, 468);
    const { W, H, wrap, canvas, ctx, overlay } = stage;
    const fx = createFX();

    // Tactile LTR Action Bar
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[400px] grid grid-cols-2 gap-2.5 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-act="volley" class="btn-tactile relative overflow-hidden py-3.5 rounded-2xl bg-sky-600 active:bg-sky-500 border border-sky-300/40 text-white font-black text-sm flex items-center justify-center gap-1.5">
        <span data-vol-fill class="absolute inset-y-0 left-0 bg-white/20 pointer-events-none" style="width:100%"></span>
        <span class="relative z-10">💣</span><span class="relative z-10">وابل المدافع</span>
      </button>
      <button type="button" dir="ltr" data-act="kraken" class="btn-tactile relative overflow-hidden py-3.5 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-sm flex items-center justify-center gap-1.5">
        <span data-kr-fill class="absolute inset-y-0 left-0 bg-white/25 pointer-events-none" style="width:50%"></span>
        <span class="relative z-10">🐙</span><span class="relative z-10" data-kr-lbl>موجة الكراكن</span>
      </button>
    `;
    wrap.appendChild(controls);
    const btnVolley = controls.querySelector('[data-act="volley"]');
    const btnKraken = controls.querySelector('[data-act="kraken"]');
    const volFillEl = controls.querySelector('[data-vol-fill]');
    const krFillEl = controls.querySelector('[data-kr-fill]');
    const krLblEl = controls.querySelector('[data-kr-lbl]');

    const targetSinks = isBossLevel ? 6 + Math.floor(level / 5) : 7 + Math.floor(level * 0.65);
    const maxHp = 6;

    let hp = maxHp;
    let score = 0;
    let sunkCount = 0;
    let chestsLooted = 0;
    let elapsed = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let rafId = null;
    let lastTs = 0;

    const ship = {
      x: W * 0.5, y: H * 0.74, ang: -Math.PI / 2,
      invuln: 0, autoFireCd: 0, volleyCd: 0, krakenCharge: 50
    };
    const joy = { active: false, ox: 0, oy: 0, cx: 0, cy: 0, dx: 0, dy: 0 };
    const keys = {};

    let islands = [];
    let enemies = [];
    let cannonballs = [];
    let chests = [];
    let wakes = [];
    let boss = null;
    let spawnT = 0.8;

    function buildIslands() {
      islands = [];
      const count = 2 + (level % 2);
      for (let i = 0; i < count; i++) {
        const ix = i === 0 ? W * 0.22 : i === 1 ? W * 0.78 : W * 0.5;
        const iy = i === 2 ? H * 0.44 : (i === 0 ? H * 0.34 : H * 0.58);
        islands.push({ x: ix, y: iy, r: 24 + (i % 2) * 5 });
      }
    }

    function resetVoyage() {
      hp = maxHp;
      score = 0;
      sunkCount = 0;
      chestsLooted = 0;
      elapsed = 0;
      ended = false;
      ship.x = W * 0.5; ship.y = H * 0.78; ship.ang = -Math.PI / 2;
      ship.invuln = 1.0; ship.autoFireCd = 0.2; ship.volleyCd = 0; ship.krakenCharge = 50;
      joy.active = false; joy.dx = 0; joy.dy = 0;
      enemies = [];
      cannonballs = [];
      chests = [];
      wakes = [];
      boss = null;
      spawnT = 0.7;
      buildIslands();
      fx.clear();
      overlay.hide();
      api.onScore(0);
      api.onGoal(
        isBossLevel
          ? `${W_INFO.name} · ${voyageName} — أبحر وأغرق سفينة الأشباح العملاقة!`
          : `${W_INFO.name} · ${voyageName} — أغرق ${targetSinks} سفن قراصنة واجمع الكنوز!`
      );
      updateButtonsUI();
    }

    function updateButtonsUI() {
      const vp = ship.volleyCd <= 0 ? 100 : Math.round((1 - ship.volleyCd / 3.0) * 100);
      volFillEl.style.width = `${Phys.clamp(vp, 0, 100)}%`;
      const kp = Math.round(Phys.clamp(ship.krakenCharge, 0, 100));
      krFillEl.style.width = `${kp}%`;
      krLblEl.textContent = kp >= 100 ? 'موجة الكراكن جاهزة!' : `موجة الكراكن ${kp}%`;
      btnKraken.style.opacity = kp >= 100 ? '1' : '0.76';
    }

    function fireRingVolley() {
      if (ended || paused || ship.volleyCd > 0) return;
      ship.volleyCd = 3.0;
      SFX.launch();
      haptic(14);
      fx.ring(ship.x, ship.y, '#fbbf24', 52);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + ship.ang;
        cannonballs.push({
          fromPlayer: true, x: ship.x, y: ship.y,
          vx: Math.cos(a) * 280, vy: Math.sin(a) * 280, life: 1.35, dmg: 1
        });
      }
    }

    function triggerKraken() {
      if (ended || paused || ship.krakenCharge < 100) return;
      ship.krakenCharge = 0;
      SFX.explode();
      haptic(28);
      fx.flash(0.36);
      fx.shake(14);
      fx.ring(ship.x, ship.y, '#38bdf8', 210);
      fx.popup(W * 0.5, H * 0.42, '🐙 موجة الكراكن العاتية!', '#7dd3fc', 18);

      cannonballs = cannonballs.filter(c => c.fromPlayer);
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        fx.burst(e.x, e.y, '#38bdf8', 16, 160, 120);
        sinkEnemy(e, i);
      }
      if (boss) {
        boss.hp -= 8;
        fx.burst(boss.x, boss.y, '#38bdf8', 24, 190, 120);
        if (boss.hp <= 0) defeatBoss();
      }
      api.onScore(Math.round(score));
    }

    function sinkEnemy(e, idx) {
      SFX.explode();
      score += 75;
      sunkCount++;
      ship.krakenCharge = Math.min(100, ship.krakenCharge + 14);
      fx.splinters(e.x, e.y, '#b45309', 10);
      fx.popup(e.x, e.y - 12, '+75', '#fde047', 14);
      if (Math.random() < 0.45 && chests.length < 5) {
        chests.push({ x: e.x, y: e.y, heal: Math.random() < 0.35, life: 10 });
      }
      enemies.splice(idx, 1);
    }

    function defeatBoss() {
      if (!boss) return;
      fx.flash(0.48);
      fx.shake(18);
      fx.burst(boss.x, boss.y, '#fbbf24', 36, 220, 130);
      score += 450;
      boss = null;
      api.onScore(Math.round(score));
      finishWin();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      const finalScore = Math.round(score + hp * 45 + chestsLooted * 30);
      const stars = hp >= 5 ? 3 : hp >= 3 ? 2 : 1;
      api.onScore(finalScore);
      api.onLevelComplete(level, finalScore, stars);
      SFX.win();
      haptic(25);
      overlay.show({
        title: isBossLevel ? 'أغرقت سفينة الأشباح!' : `انتصار في ${voyageName}!`,
        subtitle: `${W_INFO.name} · كنوز مجموعة: ${chestsLooted}`,
        scoreText: `السكور: ${finalScore}`,
        stars,
        buttonText: level < 30 ? `المستوى ${level + 1} ◀` : 'إعادة الإبحار',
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
        icon: '🏴‍☠️',
        title: 'غرقت سفينتك في المعركة!',
        subtitle: 'تحرّك حول الجزر واجمع صناديق الكنز لإصلاح السفينة وشحن الكراكن.',
        scoreText: `السكور: ${finalScore}`,
        isNewBest: isNew,
        buttonText: 'إعادة المحاولة',
        onAction: () => restart(),
        secondaryText: 'المستويات',
        onSecondary: () => api.openLevelPicker()
      });
    }

    function onPtrDown(e) {
      if (ended || paused) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      joy.active = true;
      joy.ox = x; joy.oy = y;
      joy.cx = x; joy.cy = y;
      joy.dx = 0; joy.dy = 0;
    }
    function onPtrMove(e) {
      if (!joy.active || ended || paused) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const vx = x - joy.ox, vy = y - joy.oy;
      const d = Math.hypot(vx, vy);
      const maxR = 44;
      const k = d > maxR ? maxR / d : 1;
      joy.cx = joy.ox + vx * k;
      joy.cy = joy.oy + vy * k;
      joy.dx = d > 6 ? vx / Math.max(d, maxR) : 0;
      joy.dy = d > 6 ? vy / Math.max(d, maxR) : 0;
    }
    function onPtrUp() { joy.active = false; joy.dx = 0; joy.dy = 0; }
    function onKeyDown(e) {
      keys[e.code] = true;
      if (e.code === 'Space') { e.preventDefault(); fireRingVolley(); }
      if (e.code === 'KeyE') triggerKraken();
    }
    function onKeyUp(e) { keys[e.code] = false; }

    canvas.addEventListener('pointerdown', onPtrDown);
    window.addEventListener('pointermove', onPtrMove);
    window.addEventListener('pointerup', onPtrUp);
    window.addEventListener('pointercancel', onPtrUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    btnVolley.addEventListener('click', fireRingVolley);
    btnKraken.addEventListener('click', triggerKraken);

    function pushFromIslands(ent, r) {
      ent.x = Phys.clamp(ent.x, r + 8, W - r - 8);
      ent.y = Phys.clamp(ent.y, 58 + r, H - r - 8);
      for (const isl of islands) {
        const dx = ent.x - isl.x, dy = ent.y - isl.y;
        const d = Math.hypot(dx, dy);
        const minD = isl.r + r;
        if (d > 0.01 && d < minD) {
          ent.x = isl.x + (dx / d) * minD;
          ent.y = isl.y + (dy / d) * minD;
        }
      }
    }

    function update(dt) {
      if (ended) return;
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      // Ship Steering
      let mx = joy.dx, my = joy.dy;
      if (keys.ArrowLeft || keys.KeyA) mx -= 1;
      if (keys.ArrowRight || keys.KeyD) mx += 1;
      if (keys.ArrowUp || keys.KeyW) my -= 1;
      if (keys.ArrowDown || keys.KeyS) my += 1;
      const mlen = Math.hypot(mx, my);
      if (mlen > 0.05) {
        mx /= Math.max(1, mlen); my /= Math.max(1, mlen);
        ship.x += mx * 165 * dt;
        ship.y += my * 165 * dt;
        pushFromIslands(ship, 18);
        const targetAng = Math.atan2(my, mx);
        let diff = targetAng - ship.ang;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ship.ang += diff * Math.min(1, dt * 10);
        if (Math.random() < 0.45) wakes.push({ x: ship.x - Math.cos(ship.ang) * 14, y: ship.y - Math.sin(ship.ang) * 14, r: 5, life: 0.45 });
      }

      if (ship.invuln > 0) ship.invuln = Math.max(0, ship.invuln - dt);
      if (ship.volleyCd > 0) ship.volleyCd = Math.max(0, ship.volleyCd - dt);

      // Auto-Broadside Aim at Nearest Enemy or Boss
      ship.autoFireCd -= dt;
      if (ship.autoFireCd <= 0) {
        let tgt = boss;
        let bestD = 250;
        for (const e of enemies) {
          const d = Phys.dist(ship.x, ship.y, e.x, e.y);
          if (d < bestD) { bestD = d; tgt = e; }
        }
        if (tgt) {
          ship.autoFireCd = 0.42;
          const ang = Math.atan2(tgt.y - ship.y, tgt.x - ship.x);
          [-0.09, 0.09].forEach(off => {
            cannonballs.push({
              fromPlayer: true, x: ship.x, y: ship.y,
              vx: Math.cos(ang + off) * 310, vy: Math.sin(ang + off) * 310,
              life: 1.4, dmg: 1
            });
          });
          SFX.putt();
        }
      }

      // Check progress -> Spawn Boss or Win
      if (!boss && sunkCount >= targetSinks) {
        if (isBossLevel) {
          const bhp = 24 + level * 2.2;
          boss = { x: W * 0.5, y: 92, ang: Math.PI / 2, hp: bhp, maxHp: bhp, fireT: 1.1, vx: 65 + worldIdx * 18 };
          SFX.launch();
          fx.shake(10);
          fx.popup(W * 0.5, H * 0.36, '👑 سفينة الأشباح العملاقة!', '#fbbf24', 17);
        } else {
          finishWin();
          return;
        }
      }

      // Spawn Enemy Pirate Ships
      spawnT -= dt;
      if (spawnT <= 0 && enemies.length < (boss ? 2 : 5)) {
        spawnT = Math.max(1.1, 2.3 - level * 0.035);
        const edge = Math.floor(Math.random() * 3);
        const ex = edge === 0 ? 22 : edge === 1 ? W - 22 : 40 + Math.random() * (W - 80);
        const ey = edge === 2 ? 68 : 80 + Math.random() * (H * 0.45);
        enemies.push({
          x: ex, y: ey, ang: Math.PI / 2,
          hp: 2 + Math.floor(level / 9), maxHp: 2 + Math.floor(level / 9),
          spd: 58 + level * 1.4, fireT: 1.1 + Math.random() * 0.9
        });
      }

      // Update Enemy Ships
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        const ang = Math.atan2(ship.y - e.y, ship.x - e.x);
        const d = Phys.dist(e.x, e.y, ship.x, ship.y);
        const moveAng = d > 115 ? ang : ang + Math.PI * 0.42;
        e.x += Math.cos(moveAng) * e.spd * dt;
        e.y += Math.sin(moveAng) * e.spd * dt;
        e.ang = moveAng;
        pushFromIslands(e, 16);

        e.fireT -= dt;
        if (e.fireT <= 0) {
          e.fireT = Math.max(1.25, 2.2 - level * 0.028);
          cannonballs.push({
            fromPlayer: false, x: e.x, y: e.y,
            vx: Math.cos(ang) * (175 + level * 2.8),
            vy: Math.sin(ang) * (175 + level * 2.8),
            life: 2.2, dmg: 1
          });
        }
      }

      // Update Boss Galleon
      if (boss) {
        boss.x += boss.vx * dt;
        if (boss.x < 56 || boss.x > W - 56) boss.vx *= -1;
        boss.y = 104 + Math.sin(elapsed * 1.6) * 20;
        boss.fireT -= dt;
        if (boss.fireT <= 0) {
          boss.fireT = Math.max(0.85, 1.5 - worldIdx * 0.18);
          const base = Math.atan2(ship.y - boss.y, ship.x - boss.x);
          [-0.35, 0, 0.35].forEach(off => {
            cannonballs.push({
              fromPlayer: false, x: boss.x, y: boss.y + 12,
              vx: Math.cos(base + off) * (195 + level * 2.5),
              vy: Math.sin(base + off) * (195 + level * 2.5),
              life: 2.4, dmg: 1
            });
          });
          SFX.launch();
        }
      }

      // Update Cannonballs
      for (let i = cannonballs.length - 1; i >= 0; i--) {
        const c = cannonballs[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.life -= dt;

        // Blocked by island
        let hitIsl = false;
        for (const isl of islands) {
          if (Phys.dist(c.x, c.y, isl.x, isl.y) < isl.r) {
            fx.burst(c.x, c.y, '#fde68a', 5, 70, 80);
            hitIsl = true;
            break;
          }
        }
        if (hitIsl || c.life <= 0 || c.x < 0 || c.x > W || c.y < 46 || c.y > H) {
          cannonballs.splice(i, 1);
          continue;
        }

        if (c.fromPlayer) {
          let hit = false;
          for (let j = enemies.length - 1; j >= 0; j--) {
            const e = enemies[j];
            if (Phys.dist(c.x, c.y, e.x, e.y) < 20) {
              e.hp -= c.dmg;
              hit = true;
              fx.burst(c.x, c.y, '#fbbf24', 8, 110, 100);
              if (e.hp <= 0) sinkEnemy(e, j);
              else SFX.wood();
              break;
            }
          }
          if (!hit && boss && Phys.dist(c.x, c.y, boss.x, boss.y) < 34) {
            boss.hp -= c.dmg;
            hit = true;
            score += 12;
            ship.krakenCharge = Math.min(100, ship.krakenCharge + 3);
            SFX.wood();
            fx.burst(c.x, c.y, '#fb923c', 8, 120, 90);
            if (boss.hp <= 0) defeatBoss();
          }
          if (hit) cannonballs.splice(i, 1);
        } else {
          if (Phys.dist(c.x, c.y, ship.x, ship.y) < 18) {
            cannonballs.splice(i, 1);
            if (ship.invuln <= 0) {
              hp = Math.max(0, hp - 1);
              ship.invuln = 0.85;
              SFX.hit();
              haptic(16);
              fx.shake(9);
              fx.flash(0.2);
              if (hp <= 0) { finishLose(); return; }
            }
          }
        }
      }

      // Floating Treasure Chests
      for (let i = chests.length - 1; i >= 0; i--) {
        const ch = chests[i];
        ch.life -= dt;
        if (Phys.dist(ship.x, ship.y, ch.x, ch.y) < 26) {
          chestsLooted++;
          score += 50;
          ship.krakenCharge = Math.min(100, ship.krakenCharge + 16);
          if (ch.heal) {
            hp = Math.min(maxHp, hp + 1);
            fx.popup(ch.x, ch.y - 12, '+1 ❤️ كنز إصلاح!', '#4ade80', 14);
          } else {
            fx.popup(ch.x, ch.y - 12, '+50 🪙 كنز!', '#fde047', 14);
          }
          SFX.cup();
          fx.burst(ch.x, ch.y, '#fbbf24', 12, 130, 90);
          chests.splice(i, 1);
          continue;
        }
        if (ch.life <= 0) chests.splice(i, 1);
      }

      for (let i = wakes.length - 1; i >= 0; i--) {
        wakes[i].life -= dt;
        wakes[i].r += dt * 16;
        if (wakes[i].life <= 0) wakes.splice(i, 1);
      }

      api.onScore(Math.round(score));
      updateButtonsUI();
    }

    function drawShip(x, y, ang, sailCol, hullCol, scale = 1, isBoss = false) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.scale(scale, scale);

      // Water shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(2, 4, 21, 12, 0, 0, Math.PI * 2); ctx.fill();

      // Wooden Hull
      ctx.fillStyle = hullCol;
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.quadraticCurveTo(10, 12, -16, 10);
      ctx.lineTo(-20, 0);
      ctx.lineTo(-16, -10);
      ctx.quadraticCurveTo(10, -12, 22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Deck stripes
      ctx.fillStyle = 'rgba(255,220,170,0.25)';
      ctx.fillRect(-12, -5, 22, 10);

      // Billowing Sail
      ctx.fillStyle = sailCol;
      ctx.beginPath();
      ctx.ellipse(2, 0, 6.5, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Golden Mast Cap
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(2, 0, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      if (isBoss) Draw.crown(ctx, x, y - 28 * scale, 14);
    }

    function render() {
      fx.beginShake(ctx);

      // 1. Ocean Gradient + Shimmer
      const og = ctx.createLinearGradient(0, 0, 0, H);
      og.addColorStop(0, W_INFO.seaA);
      og.addColorStop(0.55, W_INFO.seaB);
      og.addColorStop(1, W_INFO.seaC);
      ctx.fillStyle = og;
      ctx.fillRect(0, 0, W, H);
      Draw.waterShimmer(ctx, 0, 0, W, H, elapsed, 0.16);

      // 2. Foam Wakes
      for (const wk of wakes) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, wk.life / 0.45) * 0.45;
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(wk.x, wk.y, wk.r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // 3. Tropical Islands
      for (const isl of islands) {
        // Shallow water halo
        ctx.fillStyle = 'rgba(125,211,252,0.22)';
        ctx.beginPath(); ctx.arc(isl.x, isl.y, isl.r + 8, 0, Math.PI * 2); ctx.fill();
        Draw.glossySphere(ctx, isl.x, isl.y, isl.r, '#fef3c7', W_INFO.islandSand, '#b45309', true);
        // Palm fronds
        for (let k = 0; k < 5; k++) {
          const a = k * 1.25 + Math.sin(elapsed * 2 + isl.x) * 0.1;
          ctx.fillStyle = W_INFO.palmCol;
          ctx.beginPath();
          ctx.ellipse(isl.x + Math.cos(a) * 10, isl.y + Math.sin(a) * 10, 9, 4, a, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Floating Treasure Chests
      for (const ch of chests) {
        const bob = Math.sin(elapsed * 5 + ch.x) * 2.5;
        Draw.ambientGlow(ctx, ch.x, ch.y + bob, 18, ch.heal ? '#4ade80' : '#fbbf24', 0.38);
        Draw.woodPlank(ctx, ch.x - 10, ch.y - 8 + bob, 20, 15);
        ctx.fillStyle = ch.heal ? '#4ade80' : '#fde047';
        ctx.fillRect(ch.x - 2, ch.y - 3 + bob, 4, 5);
      }

      // 5. Enemy Ships
      for (const e of enemies) {
        drawShip(e.x, e.y, e.ang, W_INFO.enemySail, '#475569', 0.92, false);
        if (e.hp < e.maxHp) Draw.hudBar(ctx, e.x - 16, e.y - 24, 32, 4, e.hp / e.maxHp, '#ef4444', '#fbbf24');
      }

      // 6. Boss Ghost Galleon
      if (boss) {
        Draw.ambientGlow(ctx, boss.x, boss.y, 48, '#a855f7', 0.38);
        drawShip(boss.x, boss.y, Math.PI / 2, '#9333ea', '#1e293b', 1.48, true);
      }

      // 7. Player Pirate Galleon
      if (ship.invuln <= 0 || Math.floor(elapsed * 16) % 2 === 0) {
        drawShip(ship.x, ship.y, ship.ang, '#38bdf8', '#b45309', 1.04, false);
      }

      // 8. Cannonballs
      for (const c of cannonballs) {
        if (c.fromPlayer) Draw.glossySphere(ctx, c.x, c.y, 5.2, '#fef08a', '#f59e0b', '#92400e', false);
        else Draw.glossySphere(ctx, c.x, c.y, 5.2, '#fda4af', '#e11d48', '#4c0519', false);
      }

      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // 9. Cinema Glass HUD
      Draw.hudPill(ctx, 10, 10, 128, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '800 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fecdd3';
      ctx.fillText(`❤️ الهيكل ${hp}/${maxHp}`, 18, 26);
      Draw.hudBar(ctx, 18, 33, 112, 7, hp / maxHp, '#ef4444', '#4ade80');

      Draw.hudPill(ctx, W - 140, 10, 130, 38);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'right';
      ctx.fillText(boss ? '👑 سفينة الأشباح' : `🏴‍☠️ ${sunkCount}/${targetSinks} سفينة`, W - 18, 26);
      Draw.hudBar(ctx, W - 130, 33, 112, 7, Math.min(1, sunkCount / targetSinks), '#38bdf8', '#fbbf24');

      if (boss) {
        Draw.hudPill(ctx, W * 0.5 - 106, 56, 212, 32);
        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'center';
        ctx.fillText('👑 سفينة الأشباح العملاقة', W * 0.5, 70);
        Draw.hudBar(ctx, W * 0.5 - 94, 76, 188, 7, Math.max(0, boss.hp / boss.maxHp), '#ef4444', '#fbbf24');
      }

      if (joy.active) {
        ctx.strokeStyle = 'rgba(255,255,255,0.34)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 44, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(56,189,248,0.68)';
        ctx.beginPath(); ctx.arc(joy.cx, joy.cy, 19, 0, Math.PI * 2); ctx.fill();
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
      resetVoyage();
      paused = false;
      startLoop();
    }

    resetVoyage();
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
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }
    };
  });
})();
