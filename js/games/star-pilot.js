/* =====================================================================
 * GAME 6: طيار النجوم (Star Pilot) — 30 Levels · 3 Galaxies · Magnet & Boss
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const GALAXIES = [
    {
      name: 'مدار زحل الذهبي',
      bg: ['#040812', '#0a1628', '#10203a'],
      neb1: 'rgba(245, 158, 11, 0.17)', neb2: 'rgba(14, 165, 233, 0.09)',
      planet: ['#fed7aa', '#d97706', '#451a03'], ring: 'rgba(253, 224, 71, 0.30)',
      bar: '#38bdf8'
    },
    {
      name: 'سديم الزمرد',
      bg: ['#031113', '#072226', '#0c3336'],
      neb1: 'rgba(16, 185, 129, 0.20)', neb2: 'rgba(56, 189, 248, 0.10)',
      planet: ['#a7f3d0', '#059669', '#064e3b'], ring: 'rgba(110, 231, 183, 0.32)',
      bar: '#34d399'
    },
    {
      name: 'مجرة النجوم الحمراء',
      bg: ['#120411', '#220a1f', '#361029'],
      neb1: 'rgba(244, 63, 94, 0.22)', neb2: 'rgba(245, 158, 11, 0.11)',
      planet: ['#fecdd3', '#e11d48', '#4c0519'], ring: 'rgba(253, 186, 116, 0.34)',
      bar: '#fb7185'
    }
  ];

  registerGame('star-pilot', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 445);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const galaxy = GALAXIES[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;
    const IS_BOSS_LEVEL = level % 5 === 0;
    const MISSION_TIME = Math.min(48, 22 + Math.floor(level * 0.85));

    // Tactile Left / Right thumb buttons below canvas (plus smooth relative drag)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'grid grid-cols-2 gap-2.5 w-full select-none';
    controls.style.maxWidth = W + 'px';
    controls.innerHTML = `
      <button type="button" data-st="l" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-sm font-extrabold text-[var(--foreground)]"><span>◀</span><span>يسار</span></button>
      <button type="button" data-st="r" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-sm font-extrabold text-[var(--foreground)]"><span>يمين</span><span>▶</span></button>
    `;
    wrap.appendChild(controls);

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, lives = 3, invuln = 0, shield = 0, plasmaOverdrive = 0, magnet = 0;
    let dragging = false, dragX0 = 0, shipX0 = W / 2, targetX = W / 2;
    let steerL = false, steerR = false;
    const keys = { left: false, right: false };

    const ship = { x: W / 2, vx: 0, y: H - 56, r: 16 };
    const stars = Array.from({ length: 48 }, (_, i) => ({
      x: Math.random() * W, y: Math.random() * H,
      layer: i % 3, s: (i % 3 === 0 ? 1.9 : (i % 3 === 1 ? 1.2 : 0.7)),
      v: (i % 3 === 0 ? 75 : (i % 3 === 1 ? 38 : 16))
    }));
    let asteroids = [], crystals = [], bolts = [], ribbonL = [], ribbonR = [];
    let boss = null, bossSpawned = false;
    let spawnT = 0.75, crysT = 1.6, shotT = 0.25;

    function makeAsteroid(x, y, r, vy, vx) {
      const verts = [];
      const count = 9;
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2;
        verts.push({ a, rad: r * (0.82 + Math.random() * 0.26) });
      }
      return {
        x, y, r, vy, vx, verts, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 2.2,
        hp: r > 20 ? 3 : (r > 15 ? 2 : 1), maxHp: r > 20 ? 3 : (r > 15 ? 2 : 1), near: false
      };
    }

    function spawnBoss() {
      const verts = [];
      for (let k = 0; k < 13; k++) {
        const a = (k / 13) * Math.PI * 2;
        verts.push({ a, rad: 38 * (0.86 + (k % 2) * 0.16) });
      }
      const maxHp = 14 + Math.floor(level * 0.9);
      boss = {
        x: W / 2, y: -48, targetY: 96, r: 38, vx: 65 + worldIdx * 18,
        rot: 0, hp: maxHp, maxHp, verts, shardT: 1.6
      };
      fx.popup(W / 2, H * 0.34, '☄️ نيزك عملاق قادم!', '#fb7185', 18);
      fx.shake(7);
      SFX.hit();
    }

    function buildLevel() {
      fx.clear();
      score = 0; elapsed = 0; lives = 3; invuln = 0; shield = 0; plasmaOverdrive = 0; magnet = 0;
      ship.x = W / 2; ship.vx = 0; targetX = W / 2;
      asteroids = []; crystals = []; bolts = []; ribbonL = []; ribbonR = [];
      boss = null; bossSpawned = false;
      spawnT = 0.75; crysT = 1.5; shotT = 0.25;
      api.onScore(0);
      api.onGoal(`${galaxy.name} · ${IS_BOSS_LEVEL ? 'مهمة الزعيم! ' : ''}اصمد ${MISSION_TIME}ث (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      score += dt * 12;
      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (shield > 0) shield = Math.max(0, shield - dt);
      if (plasmaOverdrive > 0) plasmaOverdrive = Math.max(0, plasmaOverdrive - dt);
      if (magnet > 0) magnet = Math.max(0, magnet - dt);
      fx.update(dt);

      // Silky-smooth capped horizontal steering (never twitchy!)
      const l = keys.left || steerL, r = keys.right || steerR;
      if (l && !r) targetX = ship.x - 270 * dt;
      else if (r && !l) targetX = ship.x + 270 * dt;
      targetX = Phys.clamp(targetX, 26, W - 26);
      const desVx = Phys.clamp((targetX - ship.x) * 7.2, -230, 230);
      ship.vx += (desVx - ship.vx) * Math.min(1, dt * 10);
      ship.x = Phys.clamp(ship.x + ship.vx * dt, 26, W - 26);

      // Dual plasma thruster ribbons
      ribbonL.push({ x: ship.x - 9, y: ship.y + 15, life: 0.26 });
      ribbonR.push({ x: ship.x + 9, y: ship.y + 15, life: 0.26 });
      [ribbonL, ribbonR].forEach(arr => {
        for (let i = arr.length - 1; i >= 0; i--) {
          arr[i].y += 140 * dt; arr[i].life -= dt;
          if (arr[i].life <= 0) arr.splice(i, 1);
        }
      });

      stars.forEach(s => { s.y += s.v * dt; if (s.y > H) { s.y = -4; s.x = Math.random() * W; } });

      // Trigger Mega Boss Asteroid on every 5th level
      if (IS_BOSS_LEVEL && !bossSpawned && elapsed >= MISSION_TIME * 0.35) {
        bossSpawned = true;
        spawnBoss();
      }

      // Boss movement & meteor shard rain
      if (boss) {
        if (boss.y < boss.targetY) boss.y += 72 * dt;
        else {
          boss.x += boss.vx * dt;
          if (boss.x < boss.r + 14 || boss.x > W - boss.r - 14) boss.vx *= -1;
          boss.shardT -= dt;
          if (boss.shardT <= 0) {
            boss.shardT = Math.max(1.05, 1.85 - worldIdx * 0.28);
            const aimVx = Phys.clamp((ship.x - boss.x) * 0.45, -75, 75);
            asteroids.push(makeAsteroid(boss.x, boss.y + boss.r * 0.7, 13, 128 + worldIdx * 16, aimVx));
          }
        }
        boss.rot += 0.55 * dt;
      }

      // Plasma bolts when Overdrive active, Boss present, or level >= 3
      if (plasmaOverdrive > 0 || level >= 3 || boss) {
        shotT -= dt;
        const rate = plasmaOverdrive > 0 ? 0.16 : (boss ? 0.28 : 0.40);
        if (shotT <= 0) {
          shotT = rate;
          if (plasmaOverdrive > 0) {
            bolts.push({ x: ship.x - 10, y: ship.y - 12 }, { x: ship.x + 10, y: ship.y - 12 });
          } else {
            bolts.push({ x: ship.x, y: ship.y - 20 });
          }
          SFX.laser();
        }
      }

      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        b.y -= 440 * dt;
        let hit = false;

        // Check Mega Boss hit
        if (boss && Phys.dist(b.x, b.y, boss.x, boss.y) < boss.r + 5) {
          boss.hp--; hit = true;
          fx.burst(b.x, b.y, '#fbbf24', 6, 100, 0);
          if (boss.hp <= 0) {
            score += 250;
            SFX.explode(); haptic(32); fx.shake(14); fx.flash(0.32); fx.freeze(0.05);
            fx.burst(boss.x, boss.y, '#fb923c', 36, 220, 0);
            fx.ring(boss.x, boss.y, '#fde047', 130);
            fx.popup(boss.x, boss.y, '💥 تحطيم الزعيم +250!', '#fde047', 18);
            crystals.push({ x: boss.x, y: boss.y, r: 12, vy: 92, type: lives < 3 ? 'heart' : 'shield' });
            boss = null;
          }
        }

        if (!hit) {
          for (let j = asteroids.length - 1; j >= 0; j--) {
            const a = asteroids[j];
            if (Phys.dist(b.x, b.y, a.x, a.y) < a.r + 5) {
              a.hp--; hit = true;
              fx.burst(b.x, b.y, '#fbbf24', 5, 90, 0);
              if (a.hp <= 0) {
                score += 35;
                SFX.stone();
                fx.burst(a.x, a.y, '#ea580c', 14, 150, 0);
                fx.ring(a.x, a.y, '#fb923c', a.r * 2);
                if (a.r > 20) {
                  asteroids.push(makeAsteroid(a.x - 10, a.y, 11, a.vy * 1.05, -45));
                  asteroids.push(makeAsteroid(a.x + 10, a.y, 11, a.vy * 1.05, 45));
                }
                asteroids.splice(j, 1);
              }
              break;
            }
          }
        }
        if (hit || b.y < -12) bolts.splice(i, 1);
      }

      // Spawn asteroids (well-spaced, fair progression across 30 levels)
      const spdScale = Math.min(1.85, 0.96 + (level - 1) * 0.028 + elapsed * 0.008);
      spawnT -= dt;
      if (spawnT <= 0) {
        const rad = 12 + Math.random() * 12;
        let ax = rad + 10 + Math.random() * (W - (rad + 10) * 2);
        if (asteroids.some(a => a.y < 64 && Math.abs(a.x - ax) < 56)) ax = (ax + W * 0.5) % (W - rad * 2) + rad;
        asteroids.push(makeAsteroid(ax, -rad - 14, rad, (84 + Math.random() * 44) * spdScale, (Math.random() - 0.5) * 28));
        const baseInterval = Math.max(0.46, 1.02 - subLvl * 0.036 - worldIdx * 0.09);
        spawnT = boss ? baseInterval * 1.45 : baseInterval;
      }

      // Spawn energy crystals / magnet / shield / plasma overdrive / heart
      crysT -= dt;
      if (crysT <= 0) {
        const roll = Math.random();
        let type = 'crystal';
        if (lives < 3 && roll < 0.16) type = 'heart';
        else if (roll < 0.32) type = 'shield';
        else if (roll < 0.48) type = 'plasma';
        else if (roll < 0.62) type = 'magnet';
        crystals.push({ x: 28 + Math.random() * (W - 56), y: -16, r: 11, vy: 100, type });
        crysT = 2.0 + Math.random() * 1.1;
      }

      for (let i = asteroids.length - 1; i >= 0; i--) {
        const a = asteroids[i];
        a.x += a.vx * dt; a.y += a.vy * dt; a.rot += a.vr * dt;
        if (a.x < a.r + 4 || a.x > W - a.r - 4) a.vx *= -1;
        const d = Phys.dist(a.x, a.y, ship.x, ship.y);
        if (d < a.r + ship.r - 7) {
          if (shield > 0) {
            shield = 0; SFX.shield(); haptic(16);
            fx.ring(ship.x, ship.y, '#38bdf8', 58); fx.burst(a.x, a.y, '#38bdf8', 16, 150, 0);
            fx.popup(ship.x, ship.y - 26, 'الدرع حماك!', '#38bdf8', 15);
            asteroids.splice(i, 1); continue;
          } else if (invuln <= 0) {
            lives--; invuln = 1.5;
            SFX.hit(); haptic(28); fx.shake(10); fx.flash(0.22);
            fx.burst(a.x, a.y, '#fb7185', 18, 160, 0);
            asteroids.splice(i, 1);
            if (lives <= 0) {
              running = false; SFX.gameover(); api.onGameOver(Math.floor(score));
              overlay.show({
                title: 'تحطمت المركبة!',
                subtitle: `صمدت ${Math.floor(elapsed)} ثانية`,
                scoreText: `النقاط: ${Math.floor(score)}`,
                buttonText: 'حاول تاني',
                onAction: buildLevel
              });
              return;
            }
            continue;
          }
        } else if (!a.near && a.y > ship.y && d < a.r + ship.r + 24) {
          a.near = true; score += 20;
          fx.popup(ship.x, ship.y - 26, '+20 تفادي!', '#fde047', 13);
        }
        if (a.y > H + a.r + 24) asteroids.splice(i, 1);
      }

      for (let i = crystals.length - 1; i >= 0; i--) {
        const c = crystals[i];
        if (magnet > 0) {
          const dx = ship.x - c.x, dy = ship.y - c.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 170 && dist > 1) {
            c.x += (dx / dist) * 240 * dt;
            c.y += (dy / dist) * 240 * dt;
          } else {
            c.y += c.vy * dt;
          }
        } else {
          c.y += c.vy * dt;
        }
        if (Phys.dist(c.x, c.y, ship.x, ship.y) < c.r + ship.r + 8) {
          if (c.type === 'shield') { shield = 7.5; score += 40; SFX.shield(); fx.popup(c.x, c.y, 'درع طاقة!', '#38bdf8', 15); }
          else if (c.type === 'plasma') { plasmaOverdrive = 6.5; score += 40; SFX.shield(); fx.popup(c.x, c.y, 'ليزر مزدوج!', '#fbbf24', 15); }
          else if (c.type === 'magnet') { magnet = 7.5; score += 40; SFX.shield(); fx.popup(c.x, c.y, '🧲 مغناطيس!', '#c084fc', 15); }
          else if (c.type === 'heart') { lives = Math.min(3, lives + 1); score += 25; SFX.shield(); fx.popup(c.x, c.y, '+1 ♥', '#fb7185', 15); }
          else { score += 35; SFX.combo(2); fx.popup(c.x, c.y, '+35', '#2dd4bf', 14); }
          fx.burst(c.x, c.y, c.type === 'magnet' ? '#c084fc' : '#2dd4bf', 12, 130, 0);
          crystals.splice(i, 1); continue;
        }
        if (c.y > H + 20) crystals.splice(i, 1);
      }

      api.onScore(Math.floor(score));
      if (elapsed >= MISSION_TIME) {
        running = false;
        const starsEarned = lives >= 3 ? 3 : (lives === 2 ? 2 : 1);
        const total = Math.floor(score) + lives * 90;
        api.onScore(total); SFX.win(); api.onLevelComplete(level, total, starsEarned);
        overlay.show({
          title: `مهمة ناجحة! المستوى ${level}`,
          subtitle: `${galaxy.name} · أتممت الرحلة بـ ${lives} أرواح`,
          scoreText: `النقاط: ${total}`,
          stars: starsEarned,
          buttonText: level < 30 ? 'المهمة التالية' : 'إعادة المهمة',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      }
    }

    function drawDeepSpace() {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, galaxy.bg[0]);
      bg.addColorStop(0.55, galaxy.bg[1]);
      bg.addColorStop(1, galaxy.bg[2]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      const neb = ctx.createRadialGradient(W * 0.78, H * 0.25, 10, W * 0.78, H * 0.25, 165);
      neb.addColorStop(0, galaxy.neb1);
      neb.addColorStop(0.5, galaxy.neb2);
      neb.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);

      Draw.ambientGlow(ctx, W * 0.22, H * 0.68, 130, galaxy.bar, 0.14);

      const px = W * 0.78, py = H * 0.24;
      Draw.ambientGlow(ctx, px, py, 58, galaxy.planet[1], 0.3);
      ctx.save();
      ctx.strokeStyle = galaxy.ring; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(px, py, 44, 11, -0.25, 0, Math.PI * 2); ctx.stroke();
      Draw.glossySphere(ctx, px, py, 22, galaxy.planet[0], galaxy.planet[1], galaxy.planet[2], false);
      // Tiny crescent moon orbiting planet
      const mx = px - 36, my = py - 24;
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = galaxy.bg[0];
      ctx.beginPath(); ctx.arc(mx + 2.2, my - 1.2, 4.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      stars.forEach(s => {
        const tw = s.layer === 0 ? (0.65 + Math.sin(elapsed * 5 + s.x) * 0.35) : 0.45;
        ctx.fillStyle = s.layer === 0 ? `rgba(224,242,254,${tw.toFixed(2)})` : 'rgba(186,230,253,0.45)';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2); ctx.fill();
      });
    }

    function drawStarfighter() {
      [ribbonL, ribbonR].forEach(arr => {
        for (let i = 1; i < arr.length; i++) {
          const a = Math.max(0, arr[i].life / 0.26);
          ctx.strokeStyle = `rgba(56, 189, 248, ${a * 0.75})`;
          ctx.lineWidth = a * 5.5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(arr[i - 1].x, arr[i - 1].y); ctx.lineTo(arr[i].x, arr[i].y); ctx.stroke();
        }
      });

      if (invuln > 0 && Math.floor(elapsed * 16) % 2 === 1) return;
      ctx.save();
      ctx.translate(ship.x, ship.y);
      ctx.rotate(Phys.clamp(ship.vx / 580, -0.26, 0.26));

      // Magnet field pulse
      if (magnet > 0) {
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)'; ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.arc(0, 0, ship.r + 18 + Math.sin(elapsed * 10) * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }

      Draw.ambientGlow(ctx, 0, 16, 18, '#38bdf8', 0.65);

      const wg = ctx.createLinearGradient(-20, 0, 20, 0);
      wg.addColorStop(0, '#0284c7'); wg.addColorStop(0.5, '#e0f2fe'); wg.addColorStop(1, '#0284c7');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(0, -22); ctx.lineTo(20, 12); ctx.lineTo(7, 8); ctx.lineTo(0, 14); ctx.lineTo(-7, 8); ctx.lineTo(-20, 12);
      ctx.closePath(); ctx.fill();

      // Wingtip nav lights
      ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(-19, 11, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(19, 11, 2.2, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.ellipse(0, -2, 6.5, 16, 0, 0, Math.PI * 2); ctx.fill();
      Draw.glossySphere(ctx, 0, -5, 4.8, '#bae6fd', '#0ea5e9', '#0369a1', false);

      if (shield > 0) {
        Draw.ambientGlow(ctx, 0, 0, ship.r + 18, '#38bdf8', 0.25);
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5;
        ctx.globalAlpha = shield < 1.8 ? (0.45 + Math.sin(elapsed * 22) * 0.4) : 0.85;
        ctx.beginPath(); ctx.arc(0, 0, ship.r + 11, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    function drawBoss() {
      if (!boss) return;
      ctx.save();
      ctx.translate(boss.x, boss.y);
      Draw.ambientGlow(ctx, 0, 0, boss.r * 1.65, '#ef4444', 0.34);
      ctx.rotate(boss.rot);
      const bg = ctx.createRadialGradient(-12, -12, 4, 0, 0, boss.r);
      bg.addColorStop(0, '#fca5a5');
      bg.addColorStop(0.45, '#dc2626');
      bg.addColorStop(1, '#450a0a');
      ctx.fillStyle = bg;
      ctx.beginPath();
      boss.verts.forEach((v, i) => {
        const px = Math.cos(v.a) * v.rad, py = Math.sin(v.a) * v.rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
      ctx.closePath(); ctx.fill();
      // Glowing magma cracks
      ctx.strokeStyle = 'rgba(253,224,71,0.75)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -4); ctx.lineTo(-2, 4); ctx.lineTo(12, -6);
      ctx.moveTo(-2, 4); ctx.lineTo(6, 18);
      ctx.stroke();
      ctx.fillStyle = 'rgba(69,10,10,0.55)';
      ctx.beginPath(); ctx.arc(-11, -8, 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(13, 9, 8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Boss HP Bar
      const bw = 96, bx = boss.x - bw / 2, by = boss.y - boss.r - 16;
      Draw.hudBar(ctx, bx, by, bw, 7, boss.hp / Math.max(1, boss.maxHp), '#f43f5e', '#fbbf24');
    }

    function draw() {
      fx.beginShake(ctx);
      drawDeepSpace();

      bolts.forEach(b => {
        Draw.ambientGlow(ctx, b.x, b.y - 3, 14, '#38bdf8', 0.48);
        ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.roundRect(b.x - 2, b.y - 10, 4, 14, 2); ctx.fill();
      });

      crystals.forEach(c => {
        const col = c.type === 'shield' ? '#38bdf8' : (c.type === 'plasma' ? '#fbbf24' : (c.type === 'magnet' ? '#c084fc' : (c.type === 'heart' ? '#fb7185' : '#2dd4bf')));
        Draw.ambientGlow(ctx, c.x, c.y, 20, col, 0.36);
        ctx.save(); ctx.translate(c.x, c.y);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(9, 0); ctx.lineTo(0, 11); ctx.lineTo(-9, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(4, 0); ctx.lineTo(0, 4); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      });

      asteroids.forEach(a => {
        ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(a.rot);
        const ag = ctx.createRadialGradient(-a.r * 0.3, -a.r * 0.3, 2, 0, 0, a.r);
        ag.addColorStop(0, '#fdba74'); ag.addColorStop(0.55, '#c2410c'); ag.addColorStop(1, '#431407');
        ctx.fillStyle = ag;
        ctx.beginPath();
        a.verts.forEach((v, i) => {
          const px = Math.cos(v.a) * v.rad, py = Math.sin(v.a) * v.rad;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        });
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(67,20,7,0.55)';
        ctx.beginPath(); ctx.arc(-a.r * 0.24, -a.r * 0.14, a.r * 0.25, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(a.r * 0.26, a.r * 0.22, a.r * 0.18, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });

      drawBoss();
      drawStarfighter();

      const prog = Math.min(1, elapsed / MISSION_TIME);
      Draw.hudBar(ctx, 12, 8, W - 24, 6, prog, galaxy.bar, '#fde047');

      Draw.hudPill(ctx, 10, 17, 104, 21);
      Draw.hudPill(ctx, W - 66, 17, 56, 21);
      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#e0f2fe'; ctx.textAlign = 'left';
      ctx.fillText(`المتبقي: ${Math.max(0, Math.ceil(MISSION_TIME - elapsed))}ث${magnet > 0 ? ' · 🧲' : ''}`, 16, 32);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fb7185';
      ctx.fillText('♥'.repeat(lives) + '♡'.repeat(Math.max(0, 3 - lives)), W - 16, 32);

      fx.draw(ctx, W, H);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.045, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function mapX(cx) { const r = canvas.getBoundingClientRect(); return ((cx - r.left) / r.width) * W; }
    const onD = e => { if (e.target.closest('button')) return; dragging = true; dragX0 = mapX(e.clientX); shipX0 = ship.x; };
    const onM = e => { if (!dragging) return; targetX = Phys.clamp(shipX0 + (mapX(e.clientX) - dragX0) * 0.92, 26, W - 26); };
    const onU = () => { dragging = false; };
    const onKD = e => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true; };
    const onKU = e => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false; };

    const bind = (s, fn) => {
      const b = controls.querySelector(s);
      b.addEventListener('pointerdown', e => { e.preventDefault(); fn(true); haptic(6); });
      b.addEventListener('pointerup', () => fn(false));
      b.addEventListener('pointerleave', () => fn(false));
      b.addEventListener('pointercancel', () => fn(false));
    };
    bind('[data-st="l"]', v => { steerL = v; });
    bind('[data-st="r"]', v => { steerR = v; });

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU); window.addEventListener('pointercancel', onU);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() {
        running = false; cancelAnimationFrame(raf);
        frame.removeEventListener('pointerdown', onD);
        window.removeEventListener('pointermove', onM);
        window.removeEventListener('pointerup', onU); window.removeEventListener('pointercancel', onU);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
