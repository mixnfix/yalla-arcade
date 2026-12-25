/* =====================================================================
 * GAME 28: بطل النفاثة (Jetpack Hero) — 30 Levels · 3 Worlds · Hold-to-Fly
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    {
      name: 'مختبر الغيوم',
      bgTop: '#1e3a5f', bgBot: '#334155', windowCol: '#38bdf8',
      floor: '#475569', ceil: '#334155', trim: '#facc15', laser: '#ef4444', stars: false
    },
    {
      name: 'كهف البراكين',
      bgTop: '#451a03', bgBot: '#1c1917', windowCol: '#ea580c',
      floor: '#78350f', ceil: '#44403c', trim: '#fb923c', laser: '#f97316', stars: false
    },
    {
      name: 'محطة النجوم',
      bgTop: '#090d1a', bgBot: '#1e1b4b', windowCol: '#0f172a',
      floor: '#1e293b', ceil: '#0f172a', trim: '#38bdf8', laser: '#e879f9', stars: true
    }
  ];

  registerGame('jetpack-hero', function (container, api, level) {
    const { W, H, wrap, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 450);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const WCFG = WORLDS[worldIdx];
    const targetDist = 800 + level * 40;
    const baseSpeed = 168 + level * 4.5;

    const ceilY = 46;
    const floorY = H - 36;
    const heroX = Math.round(W * 0.24);
    const heroR = 16;

    // State
    let heroY = floorY - heroR;
    let heroVy = 0;
    let thrusting = false;
    let runPhase = 0;
    let scrollX = 0;
    let dist = 0;
    let score = 0;
    let coins = 0;
    let hearts = 3;
    let shield = false;
    let invuln = 0;
    let turboCharge = 0; // 0..100
    let turboTimer = 0;
    let nextLaserDist = 85;
    let nextCoinDist = 45;
    let nextMissileDist = 175;
    let nextShieldDist = 310;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let raf = 0;
    let lastTs = performance.now();

    let lasers = [];
    let missiles = [];
    let pickups = [];
    let exhaust = [];

    // Persistent controls bar (created once)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full flex items-center justify-center gap-2.5 px-1 select-none';
    controls.style.maxWidth = W + 'px';

    const btnFly = document.createElement('button');
    btnFly.type = 'button';
    btnFly.className = 'flex-[2] py-3.5 rounded-xl font-black text-base text-white bg-sky-500 active:scale-95 transition shadow-lg touch-none';
    btnFly.textContent = '🚀 اضغط واستمر للطيران';

    const btnTurbo = document.createElement('button');
    btnTurbo.type = 'button';
    btnTurbo.className = 'flex-1 py-3.5 rounded-xl font-black text-xs text-slate-300 bg-slate-700 opacity-75 transition shadow touch-none';
    btnTurbo.textContent = '⚡ توربو 0%';
    btnTurbo.disabled = true;

    controls.appendChild(btnFly);
    controls.appendChild(btnTurbo);
    wrap.appendChild(controls);

    function syncTurboBtn() {
      if (turboTimer > 0) {
        btnTurbo.textContent = `⚡ نشط ${Math.ceil(turboTimer)}ث`;
        btnTurbo.disabled = true;
        btnTurbo.className = 'flex-1 py-3.5 rounded-xl font-black text-xs text-white bg-orange-500 animate-pulse shadow-lg touch-none';
      } else if (turboCharge >= 100) {
        btnTurbo.textContent = '⚡ انطلاق توربو!';
        btnTurbo.disabled = false;
        btnTurbo.className = 'flex-1 py-3.5 rounded-xl font-black text-xs text-amber-950 bg-amber-400 active:scale-95 transition shadow-lg touch-none';
      } else {
        btnTurbo.textContent = `⚡ توربو ${Math.round(turboCharge)}%`;
        btnTurbo.disabled = true;
        btnTurbo.className = 'flex-1 py-3.5 rounded-xl font-black text-xs text-slate-300 bg-slate-700 opacity-75 transition shadow touch-none';
      }
    }

    function activateTurbo() {
      if (paused || ended || turboCharge < 100 || turboTimer > 0) return;
      turboCharge = 0;
      turboTimer = 2.8;
      SFX.launch();
      haptic(16);
      fx.burst(heroX, heroY, '#facc15', 18, 150);
      fx.popup(heroX + 20, heroY - 26, 'انطلاق توربو! ⚡', '#facc15', 16);
      syncTurboBtn();
    }

    function setThrust(on) {
      if (on && !thrusting && !paused && !ended) SFX.tap();
      thrusting = on;
    }

    btnFly.addEventListener('pointerdown', (e) => { e.preventDefault(); setThrust(true); });
    const stopFly = () => setThrust(false);
    btnFly.addEventListener('pointerup', stopFly);
    btnFly.addEventListener('pointercancel', stopFly);
    btnFly.addEventListener('pointerleave', stopFly);
    btnTurbo.addEventListener('pointerdown', (e) => { e.preventDefault(); activateTurbo(); });

    canvas.addEventListener('pointerdown', (e) => { if (!paused && !ended) { e.preventDefault(); setThrust(true); } });
    canvas.addEventListener('pointerup', stopFly);
    canvas.addEventListener('pointercancel', stopFly);

    function onKeyDown(e) {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { e.preventDefault(); setThrust(true); }
      else if (e.key === 'Shift' || e.key === 'e' || e.key === 'E') activateTurbo();
    }
    function onKeyUp(e) {
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') setThrust(false);
    }
    global.addEventListener('keydown', onKeyDown);
    global.addEventListener('keyup', onKeyUp);

    function updateHUD() {
      api.onScore(score);
      const pct = Math.min(100, Math.round((dist / targetDist) * 100));
      api.onGoal(`م ${level}/30 · ${WCFG.name} · ${pct}%`);
    }

    function spawnLaser() {
      const midY = ceilY + 55 + Math.random() * (floorY - ceilY - 110);
      const halfLen = 36 + Math.min(24, level * 0.7);
      const roll = Math.random();
      const angle = roll < 0.35 ? 0 : roll < 0.7 ? Math.PI * 0.5 : (Math.random() < 0.5 ? 0.65 : -0.65);
      const rotSpeed = worldIdx >= 1 && Math.random() < 0.45 ? (Math.random() < 0.5 ? 1.15 : -1.15) : 0;
      lasers.push({ x: W + 64, y: midY, halfLen, angle, rotSpeed, pulse: Math.random() * 6.28 });
    }

    function spawnMissile() {
      const targetY = Phys.clamp(heroY + (Math.random() - 0.5) * 40, ceilY + 26, floorY - 26);
      missiles.push({ x: W + 30, y: targetY, warn: 0.85, vx: baseSpeed * 1.95 + 85, fired: false });
    }

    function spawnCoins() {
      const cy = ceilY + 54 + Math.random() * (floorY - ceilY - 108);
      const shape = Math.floor(Math.random() * 3);
      if (shape === 0) {
        // Arc of 5 coins
        for (let i = 0; i < 5; i++) {
          const yOff = Math.sin((i / 4) * Math.PI) * -38;
          pickups.push({ kind: 'coin', x: W + 30 + i * 28, y: Phys.clamp(cy + yOff, ceilY + 18, floorY - 18), phase: i * 0.5 });
        }
      } else if (shape === 1) {
        // Diamond of 5 coins
        const pts = [[0, 0], [26, -22], [26, 22], [52, 0], [26, 0]];
        for (const [dx, dy] of pts) {
          pickups.push({ kind: 'coin', x: W + 30 + dx, y: Phys.clamp(cy + dy, ceilY + 18, floorY - 18), phase: dx * 0.04 });
        }
      } else {
        // Straight fast line of 4 coins + 1 big gem
        for (let i = 0; i < 5; i++) {
          pickups.push({ kind: i === 4 ? 'gem' : 'coin', x: W + 30 + i * 28, y: cy, phase: i * 0.4 });
        }
      }
    }

    function spawnShield() {
      const y = ceilY + 45 + Math.random() * (floorY - ceilY - 90);
      pickups.push({ kind: 'shield', x: W + 30, y, phase: 0 });
    }

    function resetGame() {
      heroY = floorY - heroR;
      heroVy = 0;
      thrusting = false;
      runPhase = 0;
      scrollX = 0;
      dist = 0;
      score = 0;
      coins = 0;
      hearts = 3;
      shield = false;
      invuln = 0;
      turboCharge = 0;
      turboTimer = 0;
      nextLaserDist = 80;
      nextCoinDist = 40;
      nextMissileDist = 170;
      nextShieldDist = 290;
      lasers = [];
      missiles = [];
      pickups = [];
      exhaust = [];
      paused = false;
      ended = false;
      fx.clear();
      api.onPauseChange(false);
      overlay.hide();
      syncTurboBtn();
      updateHUD();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      score += hearts * 85 + 140;
      const stars = hearts >= 3 && coins >= 12 ? 3 : hearts >= 2 ? 2 : 1;
      SFX.win();
      haptic(25);
      fx.burst(heroX + 18, heroY, '#facc15', 26, 175);
      updateHUD();
      api.onLevelComplete(level, score, stars);
      overlay.show({
        stars,
        title: `طيران أسطوري! (${level}/30)`,
        subtitle: `جمعت ${coins} نجمة ذهبية · النقاط: ${score}`,
        buttonText: level < 30 ? 'المستوى التالي ◀' : 'إعادة اللعب',
        secondaryText: 'خريطة المستويات',
        onAction: () => { if (level < 30) api.goToLevel(level + 1); else resetGame(); },
        onSecondary: () => { api.openLevelPicker && api.openLevelPicker(); }
      });
    }

    function finishLose() {
      if (ended) return;
      ended = true;
      SFX.gameover();
      haptic(30);
      api.onGameOver(score);
      overlay.show({
        icon: '🛸',
        title: 'تعطّلت النفاثة!',
        subtitle: `قطعت ${Math.round((dist / targetDist) * 100)}% من المسار · النقاط: ${score}`,
        buttonText: 'حاول مجدداً 🔄',
        secondaryText: 'المستويات',
        onAction: () => resetGame(),
        onSecondary: () => { api.openLevelPicker && api.openLevelPicker(); }
      });
    }

    function damageHero(hitX, hitY) {
      if (invuln > 0) return;
      if (shield) {
        shield = false;
        invuln = 1.1;
        SFX.shield();
        haptic(14);
        fx.burst(heroX, heroY, '#38bdf8', 16, 130);
        fx.popup(heroX + 12, heroY - 26, 'حماية الدرع! 🛡️', '#38bdf8');
      } else {
        hearts--;
        invuln = 1.4;
        SFX.hit();
        haptic(22);
        fx.shake(7);
        fx.burst(hitX, hitY, '#fb7185', 16, 135);
        if (hearts <= 0) finishLose();
      }
    }

    function step(dt) {
      if (paused || ended) return;

      const prevTurboSec = Math.ceil(turboTimer);
      if (turboTimer > 0) {
        turboTimer = Math.max(0, turboTimer - dt);
        if (Math.ceil(turboTimer) !== prevTurboSec) syncTurboBtn();
      }
      if (invuln > 0) invuln = Math.max(0, invuln - dt);

      const curSpeed = baseSpeed * (turboTimer > 0 ? 1.85 : 1);
      scrollX += curSpeed * dt;
      dist += curSpeed * dt * 0.24;
      runPhase += dt * 16;

      // Jetpack vertical physics
      const GRAV = 580;
      const THRUST = 1120;
      if (thrusting) {
        heroVy -= (THRUST - GRAV) * dt;
        // Emit fiery exhaust sparks
        if (Math.random() < dt * 45) {
          exhaust.push({
            x: heroX - 10 + (Math.random() - 0.5) * 4,
            y: heroY + 12,
            vx: -curSpeed * 0.55 - Math.random() * 40,
            vy: 90 + Math.random() * 90,
            r: 3 + Math.random() * 3.5,
            life: 0.24
          });
        }
      } else {
        heroVy += GRAV * dt;
      }
      heroVy = Phys.clamp(heroVy, -275, 295);
      heroY += heroVy * dt;
      if (heroY < ceilY + heroR) { heroY = ceilY + heroR; heroVy = Math.max(0, heroVy * 0.2); }
      if (heroY > floorY - heroR) { heroY = floorY - heroR; heroVy = Math.min(0, heroVy * 0.2); }

      // Exhaust particles
      for (let i = exhaust.length - 1; i >= 0; i--) {
        const p = exhaust[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) exhaust.splice(i, 1);
      }

      // Spawners (pause near finish gate)
      if (dist < targetDist - 85) {
        if (dist >= nextLaserDist) {
          spawnLaser();
          nextLaserDist = dist + Math.max(70, 112 - level * 1.25);
        }
        if (dist >= nextCoinDist) {
          spawnCoins();
          nextCoinDist = dist + 98 + Math.random() * 38;
        }
        if (level >= 3 && dist >= nextMissileDist) {
          spawnMissile();
          nextMissileDist = dist + Math.max(115, 200 - level * 2.4);
        }
        if (dist >= nextShieldDist) {
          spawnShield();
          nextShieldDist = dist + 310 + Math.random() * 90;
        }
      }

      // Update lasers
      for (let i = lasers.length - 1; i >= 0; i--) {
        const l = lasers[i];
        l.x -= curSpeed * dt;
        l.angle += l.rotSpeed * dt;
        l.pulse += dt * 9;
        const dx = Math.cos(l.angle) * l.halfLen;
        const dy = Math.sin(l.angle) * l.halfLen;
        if (Phys.segIntersectsCircle(l.x - dx, l.y - dy, l.x + dx, l.y + dy, heroX, heroY, heroR - 2)) {
          if (turboTimer > 0) {
            lasers.splice(i, 1);
            score += 40;
            SFX.explode();
            fx.burst(l.x, l.y, '#facc15', 14, 130);
            fx.popup(l.x, l.y - 12, '+40 ⚡', '#facc15');
            continue;
          } else {
            damageHero(heroX, heroY);
            if (ended) return;
          }
        }
        if (l.x < -80) lasers.splice(i, 1);
      }

      // Update missiles
      for (let i = missiles.length - 1; i >= 0; i--) {
        const ms = missiles[i];
        if (!ms.fired) {
          ms.warn -= dt;
          ms.y += (heroY - ms.y) * Math.min(1, dt * 3.5);
          if (ms.warn <= 0) {
            ms.fired = true;
            SFX.laser();
          }
        } else {
          ms.x -= (ms.vx + (turboTimer > 0 ? 110 : 0)) * dt;
          if (Phys.dist(ms.x, ms.y, heroX, heroY) < heroR + 12) {
            missiles.splice(i, 1);
            if (turboTimer > 0) {
              score += 50;
              SFX.explode();
              fx.burst(ms.x, ms.y, '#facc15', 14, 130);
              fx.popup(ms.x, ms.y - 14, '+50 ⚡', '#facc15');
            } else {
              damageHero(ms.x, ms.y);
              if (ended) return;
            }
            continue;
          }
          if (ms.x < -40) missiles.splice(i, 1);
        }
      }

      // Update pickups
      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.x -= curSpeed * dt;
        p.phase += dt * 5;
        if (Phys.dist(p.x, p.y, heroX, heroY) < heroR + 13) {
          pickups.splice(i, 1);
          if (p.kind === 'coin') {
            coins++;
            score += 15;
            if (turboTimer <= 0 && turboCharge < 100) {
              turboCharge = Math.min(100, turboCharge + 10);
              syncTurboBtn();
            }
            SFX.combo(2);
            fx.burst(p.x, p.y, '#facc15', 7, 85);
          } else if (p.kind === 'gem') {
            coins += 2;
            score += 45;
            if (turboTimer <= 0 && turboCharge < 100) {
              turboCharge = Math.min(100, turboCharge + 24);
              syncTurboBtn();
            }
            SFX.swish();
            fx.burst(p.x, p.y, '#38bdf8', 12, 115);
            fx.popup(p.x, p.y - 14, '+45 💎', '#38bdf8');
          } else {
            shield = true;
            score += 25;
            SFX.shield();
            fx.popup(heroX + 10, heroY - 26, 'درع الطاقة! 🛡️', '#38bdf8');
          }
          continue;
        }
        if (p.x < -30) pickups.splice(i, 1);
      }

      fx.update(dt);
      updateHUD();

      if (dist >= targetDist) finishWin();
    }

    function drawBackground() {
      const bg = ctx.createLinearGradient(0, ceilY, 0, floorY);
      bg.addColorStop(0, WCFG.bgTop);
      bg.addColorStop(1, WCFG.bgBot);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Scrolling lab/station windows
      const winStep = 110;
      const off = scrollX * 0.45 % winStep;
      for (let x = -winStep - off; x < W + winStep; x += winStep) {
        ctx.fillStyle = WCFG.windowCol;
        ctx.globalAlpha = 0.25;
        ctx.beginPath(); ctx.roundRect(x + 14, ceilY + 26, 72, floorY - ceilY - 62, 10); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,255,255,0.10)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      if (WCFG.stars) {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        for (let i = 0; i < 20; i++) {
          const sx = ((i * 71 - scrollX * 0.2) % W + W) % W;
          const sy = ceilY + 20 + (i * 39) % (floorY - ceilY - 40);
          ctx.fillRect(sx, sy, 2, 2);
        }
      }

      // Ceiling & floor metallic decks with bolts
      ctx.fillStyle = WCFG.ceil;
      ctx.fillRect(0, 0, W, ceilY);
      ctx.fillStyle = WCFG.trim;
      ctx.fillRect(0, ceilY - 3, W, 3);

      ctx.fillStyle = WCFG.floor;
      ctx.fillRect(0, floorY, W, H - floorY);
      ctx.fillStyle = WCFG.trim;
      ctx.fillRect(0, floorY, W, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      const boltStep = 44;
      const bOff = scrollX % boltStep;
      for (let bx = -bOff; bx < W + boltStep; bx += boltStep) {
        ctx.beginPath();
        ctx.arc(bx, floorY + 14, 2.2, 0, Math.PI * 2);
        ctx.arc(bx, ceilY - 12, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Finish portal gate
      const remPx = (targetDist - dist) / 0.24;
      if (remPx < W + 60) {
        const gx = heroX + remPx;
        Draw.ambientGlow(ctx, gx, H * 0.5, 70, '#facc15', 0.36);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(gx - 6, ceilY, 12, floorY - ceilY);
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🏁', gx, ceilY + 28);
      }
    }

    function drawHazardsAndPickups() {
      // Pickups with ambient glow halos
      for (const p of pickups) {
        const bob = Math.sin(p.phase) * 3;
        ctx.save();
        ctx.translate(p.x, p.y + bob);
        if (p.kind === 'coin') {
          Draw.ambientGlow(ctx, 0, 0, 15, '#facc15', 0.32);
          Draw.glossySphere(ctx, 0, 0, 9.5, '#fef08a', '#facc15', '#ca8a04', false);
          ctx.fillStyle = '#78350f';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', 0, 0.5);
        } else if (p.kind === 'gem') {
          Draw.ambientGlow(ctx, 0, 0, 22, '#38bdf8', 0.45);
          Draw.glossySphere(ctx, 0, 0, 12, '#bae6fd', '#38bdf8', '#0284c7', false);
          ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('💎', 0, 1);
        } else {
          Draw.ambientGlow(ctx, 0, 0, 22, '#38bdf8', 0.42);
          ctx.fillStyle = 'rgba(56,189,248,0.34)';
          ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2; ctx.stroke();
          ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('🛡️', 0, 1);
        }
        ctx.restore();
      }

      // Laser barriers with emitter glow bloom
      for (const l of lasers) {
        const dx = Math.cos(l.angle) * l.halfLen;
        const dy = Math.sin(l.angle) * l.halfLen;
        Draw.ambientGlow(ctx, l.x - dx, l.y - dy, 22, WCFG.laser, 0.38);
        Draw.ambientGlow(ctx, l.x + dx, l.y + dy, 22, WCFG.laser, 0.38);
        ctx.save();
        ctx.strokeStyle = WCFG.laser;
        ctx.lineWidth = 10 + Math.sin(l.pulse) * 2.5;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.42;
        ctx.beginPath(); ctx.moveTo(l.x - dx, l.y - dy); ctx.lineTo(l.x + dx, l.y + dy); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(l.x - dx, l.y - dy); ctx.lineTo(l.x + dx, l.y + dy); ctx.stroke();
        Draw.glossySphere(ctx, l.x - dx, l.y - dy, 7.5, '#fde047', '#f59e0b', '#78350f', false);
        Draw.glossySphere(ctx, l.x + dx, l.y + dy, 7.5, '#fde047', '#f59e0b', '#78350f', false);
        ctx.restore();
      }

      // Missiles & red warning sign
      for (const ms of missiles) {
        if (!ms.fired) {
          const blink = Math.floor(ms.warn * 14) % 2 === 0;
          Draw.ambientGlow(ctx, W - 20, ms.y, 26, '#ef4444', blink ? 0.55 : 0.25);
          ctx.fillStyle = blink ? '#ef4444' : '#f97316';
          ctx.beginPath(); ctx.roundRect(W - 34, ms.y - 14, 28, 28, 8); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 18px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('!', W - 20, ms.y + 1);
        } else {
          Draw.ambientGlow(ctx, ms.x + 16, ms.y, 22, '#fb923c', 0.45);
          ctx.save();
          ctx.translate(ms.x, ms.y);
          // Exhaust flame
          ctx.fillStyle = '#fb923c';
          ctx.beginPath(); ctx.moveTo(14, -5); ctx.lineTo(28, 0); ctx.lineTo(14, 5); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.moveTo(14, -2.5); ctx.lineTo(22, 0); ctx.lineTo(14, 2.5); ctx.closePath(); ctx.fill();
          // Missile body
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.roundRect(-14, -7, 28, 14, 7); ctx.fill();
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-3, -6, 8, 12);
          ctx.restore();
        }
      }
    }

    function drawHero() {
      // Exhaust particles
      for (const p of exhaust) {
        ctx.fillStyle = p.life > 0.12 ? '#fef08a' : '#f97316';
        ctx.globalAlpha = Math.max(0, p.life / 0.24);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (invuln > 0 && Math.floor(invuln * 14) % 2 === 0) return;

      ctx.save();
      ctx.translate(heroX, heroY);
      const tilt = Phys.clamp(heroVy * 0.0009, -0.22, 0.25);
      ctx.rotate(tilt);

      // Turbo or Shield aura
      if (turboTimer > 0) {
        Draw.ambientGlow(ctx, 0, 0, 42, '#facc15', 0.5);
        ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250,204,21,0.28)'; ctx.fill();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.stroke();
      } else if (shield) {
        Draw.ambientGlow(ctx, 0, 0, 36, '#38bdf8', 0.36);
        ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56,189,248,0.22)'; ctx.fill();
        ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.5; ctx.stroke();
      }

      // Twin golden jetpack on back with glowing flame core
      ctx.fillStyle = '#eab308';
      ctx.beginPath(); ctx.roundRect(-17, -9, 10, 20, 4); ctx.fill();
      ctx.strokeStyle = '#a16207'; ctx.lineWidth = 1.5; ctx.stroke();
      if (thrusting || turboTimer > 0) {
        Draw.ambientGlow(ctx, -12, 18, 22, '#fb923c', 0.55);
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.moveTo(-16, 11); ctx.lineTo(-12, 25 + Math.random() * 8); ctx.lineTo(-8, 11); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.moveTo(-14, 11); ctx.lineTo(-12, 19 + Math.random() * 4); ctx.lineTo(-10, 11); ctx.closePath(); ctx.fill();
      }

      // Animated legs
      const grounded = heroY >= floorY - heroR - 2;
      const legSwing = grounded ? Math.sin(runPhase) * 6 : 3;
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath(); ctx.roundRect(-6 + legSwing, 8, 6, 9, 2); ctx.fill();
      ctx.beginPath(); ctx.roundRect(1 - legSwing, 8, 6, 9, 2); ctx.fill();

      // Suit torso
      ctx.fillStyle = '#0284c7';
      ctx.beginPath(); ctx.roundRect(-9, -6, 18, 16, 5); ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-7, -1, 14, 4);

      // Futuristic blue-gold helmet & dark visor
      Draw.glossySphere(ctx, 2, -10, 10.5, '#7dd3fc', '#0284c7', '#1e3a8a', false);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.roundRect(3, -14, 9, 7, 3); ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(6, -13, 4, 2);

      ctx.restore();
    }

    function drawTopHUD() {
      const barW = W - 120;
      ctx.fillStyle = 'rgba(15,23,42,0.6)';
      ctx.beginPath(); ctx.roundRect(14, 14, barW, 12, 6); ctx.fill();
      const prog = Phys.clamp(dist / targetDist, 0, 1);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.roundRect(14, 14, Math.max(8, barW * prog), 12, 6); ctx.fill();

      ctx.font = '15px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, 3 - hearts)), W - 12, 20);
    }

    function render() {
      fx.beginShake(ctx);
      drawBackground();
      drawHazardsAndPickups();
      drawHero();
      fx.draw(ctx, W, H);
      fx.endShake(ctx);
      drawTopHUD();
    }

    function loop(ts) {
      if (destroyed) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      step(dt);
      render();
      raf = requestAnimationFrame(loop);
    }

    resetGame();
    raf = requestAnimationFrame(loop);

    return {
      pause() {
        if (ended) { api.onPauseChange(false); return; }
        paused = true;
        thrusting = false;
        api.onPauseChange(true);
        overlay.show({
          icon: '⏸️',
          title: 'إيقاف مؤقت',
          subtitle: `${WCFG.name} · المستوى ${level}/30`,
          buttonText: 'استكمال الطيران ▶',
          secondaryText: 'إعادة المستوى',
          onAction: () => { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); },
          onSecondary: () => resetGame()
        });
      },
      resume() {
        paused = false;
        api.onPauseChange(false);
        overlay.hide();
        lastTs = performance.now();
      },
      restart() { resetGame(); },
      onThemeChange() {},
      destroy() {
        destroyed = true;
        cancelAnimationFrame(raf);
        global.removeEventListener('keydown', onKeyDown);
        global.removeEventListener('keyup', onKeyUp);
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
