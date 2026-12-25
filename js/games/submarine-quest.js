/* =====================================================================
 * GAME 22: غواصة الأعماق (Deep Sub) — 30 Levels · 3 Ocean Worlds · Sonar Torpedo
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    {
      name: 'الشعاب المرجانية',
      top: '#0284c7', mid: '#0369a1', deep: '#082f49',
      sand: '#ca8a04', coral1: '#fb7185', coral2: '#34d399', beam: 'rgba(186,230,253,0.16)',
      crystal: false
    },
    {
      name: 'السفينة الغارقة',
      top: '#0d9488', mid: '#115e59', deep: '#042f2e',
      sand: '#78350f', coral1: '#f59e0b', coral2: '#38bdf8', beam: 'rgba(153,246,228,0.12)',
      crystal: false
    },
    {
      name: 'كهف الكريستال المضيء',
      top: '#1e3a8a', mid: '#1e1b4b', deep: '#020617',
      sand: '#312e81', coral1: '#38bdf8', coral2: '#c084fc', beam: 'rgba(125,211,252,0.10)',
      crystal: true
    }
  ];

  registerGame('submarine-quest', function (container, api, level) {
    const { W, H, wrap, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 450);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const WCFG = WORLDS[worldIdx];
    const targetDist = 680 + level * 34;
    const baseSpeed = 148 + level * 4.2;

    const topSafe = 54;
    const bottomSafe = H - 56;
    const subX = Math.round(W * 0.23);

    // State
    let subY = H * 0.5;
    let subVy = 0;
    let targetY = null;
    let holdUp = false;
    let holdDown = false;
    let hearts = 3;
    let shield = false;
    let invuln = 0;
    let sonarAmmo = 3;
    let sonarCharge = 0;
    let dist = 0;
    let score = 0;
    let coinsCollected = 0;
    let scrollBg = 0;
    let propAng = 0;
    let spawnTimer = 0.6;
    let coinTimer = 0.5;
    let powerTimer = 5.5;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let raf = 0;
    let lastTs = performance.now();

    let obstacles = [];
    let pickups = [];
    let torpedoes = [];
    let bubbles = [];

    // Seed ambient ocean bubbles
    for (let i = 0; i < 18; i++) {
      bubbles.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 2 + Math.random() * 4.5,
        vy: 18 + Math.random() * 28,
        wob: Math.random() * 6.28
      });
    }

    // Persistent controls bar (created once so hold-buttons never drop pointerup)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full flex items-center justify-center gap-2.5 px-1 select-none';
    controls.style.maxWidth = W + 'px';

    const btnUp = document.createElement('button');
    btnUp.type = 'button';
    btnUp.className = 'flex-1 py-3 rounded-xl font-black text-base text-white bg-sky-600 active:scale-95 transition shadow-lg touch-none';
    btnUp.textContent = '⬆️ صعود';

    const btnSonar = document.createElement('button');
    btnSonar.type = 'button';
    btnSonar.className = 'flex-1 py-3 rounded-xl font-black text-sm text-slate-950 bg-cyan-400 active:scale-95 transition shadow-lg touch-none';
    btnSonar.textContent = '🫧 سونار (3)';

    const btnDown = document.createElement('button');
    btnDown.type = 'button';
    btnDown.className = 'flex-1 py-3 rounded-xl font-black text-base text-white bg-sky-600 active:scale-95 transition shadow-lg touch-none';
    btnDown.textContent = '⬇️ غوص';

    controls.appendChild(btnUp);
    controls.appendChild(btnSonar);
    controls.appendChild(btnDown);
    wrap.appendChild(controls);

    function syncSonarBtn() {
      btnSonar.textContent = sonarAmmo > 0 ? `🫧 سونار (${sonarAmmo})` : '🫧 يشحن...';
      btnSonar.disabled = sonarAmmo <= 0;
      btnSonar.className = sonarAmmo > 0
        ? 'flex-1 py-3 rounded-xl font-black text-sm text-slate-950 bg-cyan-400 active:scale-95 transition shadow-lg touch-none'
        : 'flex-1 py-3 rounded-xl font-black text-sm text-slate-300 bg-slate-700 opacity-70 transition shadow touch-none';
    }

    function updateHUD() {
      api.onScore(score);
      const pct = Math.min(100, Math.round((dist / targetDist) * 100));
      api.onGoal(`م ${level}/30 · ${WCFG.name} · ${pct}%`);
    }

    function fireSonar() {
      if (paused || ended || sonarAmmo <= 0) return;
      sonarAmmo--;
      syncSonarBtn();
      torpedoes.push({ x: subX + 30, y: subY + 2, vx: 370, r: 9, life: 1.6 });
      SFX.laser();
      haptic(10);
      fx.burst(subX + 28, subY + 2, '#67e8f9', 8, 90);
    }

    function bindHold(btn, setFlag) {
      const start = (e) => { e.preventDefault(); setFlag(true); targetY = null; };
      const stop = () => { setFlag(false); };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointercancel', stop);
      btn.addEventListener('pointerleave', stop);
    }
    bindHold(btnUp, (v) => { holdUp = v; });
    bindHold(btnDown, (v) => { holdDown = v; });
    btnSonar.addEventListener('pointerdown', (e) => { e.preventDefault(); fireSonar(); });

    // Direct canvas drag steering
    let dragActive = false;
    function getPosY(e) {
      const rect = canvas.getBoundingClientRect();
      return ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
    }
    function onPointerDown(e) {
      if (paused || ended) return;
      e.preventDefault();
      dragActive = true;
      targetY = Phys.clamp(getPosY(e), topSafe, bottomSafe);
    }
    function onPointerMove(e) {
      if (!dragActive || paused || ended) return;
      e.preventDefault();
      targetY = Phys.clamp(getPosY(e), topSafe, bottomSafe);
    }
    function onPointerEnd() {
      dragActive = false;
      targetY = null;
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerEnd);
    canvas.addEventListener('pointercancel', onPointerEnd);

    function onKeyDown(e) {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { holdUp = true; targetY = null; }
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { holdDown = true; targetY = null; }
      else if (e.key === ' ') { e.preventDefault(); fireSonar(); }
    }
    function onKeyUp(e) {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') holdUp = false;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') holdDown = false;
    }
    global.addEventListener('keydown', onKeyDown);
    global.addEventListener('keyup', onKeyUp);

    function spawnObstacle() {
      const rRoll = Math.random();
      const y = topSafe + 16 + Math.random() * (bottomSafe - topSafe - 32);
      if (rRoll < 0.42) {
        // Spiky Sea Mine (bobbing gently)
        obstacles.push({
          kind: 'mine', x: W + 34, y, baseY: y, r: 17,
          vx: baseSpeed * 0.96, amp: 14 + worldIdx * 6, freq: 2.0 + Math.random(), phase: Math.random() * 6.28
        });
      } else if (rRoll < 0.76) {
        // Pufferfish (oscillates & inflates gently)
        obstacles.push({
          kind: 'puffer', x: W + 34, y, baseY: y, r: 16,
          vx: baseSpeed * (1.06 + worldIdx * 0.06), amp: 24 + worldIdx * 8, freq: 2.8, phase: Math.random() * 6.28
        });
      } else {
        // Glowing Jellyfish (rises & drifts)
        obstacles.push({
          kind: 'jelly', x: W + 34, y, baseY: y, r: 16,
          vx: baseSpeed * 0.88, amp: 34, freq: 1.9, phase: Math.random() * 6.28
        });
      }
    }

    function spawnCoinArc() {
      const centerY = topSafe + 42 + Math.random() * (bottomSafe - topSafe - 84);
      const count = 4 + (Math.random() < 0.4 ? 1 : 0);
      const isPearlEnd = Math.random() < 0.45;
      for (let i = 0; i < count; i++) {
        const yOff = Math.sin((i / (count - 1)) * Math.PI) * -28;
        pickups.push({
          kind: (isPearlEnd && i === count - 1) ? 'pearl' : 'coin',
          x: W + 28 + i * 32,
          y: Phys.clamp(centerY + yOff, topSafe + 10, bottomSafe - 10),
          r: (isPearlEnd && i === count - 1) ? 12 : 10,
          phase: i * 0.6
        });
      }
    }

    function spawnPowerup() {
      const y = topSafe + 24 + Math.random() * (bottomSafe - topSafe - 48);
      const kind = (hearts < 3 && Math.random() < 0.45) ? 'heart' : 'shield';
      pickups.push({ kind, x: W + 30, y, r: 14, phase: 0 });
    }

    function resetGame() {
      subY = H * 0.5;
      subVy = 0;
      targetY = null;
      holdUp = false;
      holdDown = false;
      hearts = 3;
      shield = false;
      invuln = 0;
      sonarAmmo = 3;
      sonarCharge = 0;
      dist = 0;
      score = 0;
      coinsCollected = 0;
      spawnTimer = 0.65;
      coinTimer = 0.4;
      powerTimer = 5.5;
      obstacles = [];
      pickups = [];
      torpedoes = [];
      paused = false;
      ended = false;
      fx.clear();
      api.onPauseChange(false);
      overlay.hide();
      syncSonarBtn();
      updateHUD();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      score += hearts * 80 + 120;
      const stars = hearts >= 3 && coinsCollected >= 10 ? 3 : hearts >= 2 ? 2 : 1;
      SFX.win();
      haptic(25);
      fx.burst(subX + 20, subY, '#facc15', 26, 170);
      updateHUD();
      api.onLevelComplete(level, score, stars);
      overlay.show({
        stars,
        icon: '🏆',
        title: `وصلت للكنز! (${level}/30)`,
        subtitle: `${'⭐'.repeat(stars)} · جمعت ${coinsCollected} كنز · النقاط: ${score}`,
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
        icon: '🫧',
        title: 'تضررت الغواصة!',
        subtitle: `قطعت ${Math.round((dist / targetDist) * 100)}% من العمق · النقاط: ${score}`,
        buttonText: 'حاول مجدداً 🔄',
        secondaryText: 'المستويات',
        onAction: () => resetGame(),
        onSecondary: () => { api.openLevelPicker && api.openLevelPicker(); }
      });
    }

    function step(dt) {
      if (paused || ended) return;
      propAng += dt * 16;
      scrollBg += baseSpeed * dt;
      dist += baseSpeed * dt * 0.24;

      if (invuln > 0) invuln = Math.max(0, invuln - dt);

      // Recharge sonar torpedo
      if (sonarAmmo < 3) {
        sonarCharge += dt;
        if (sonarCharge >= 1.45) {
          sonarCharge = 0;
          sonarAmmo++;
          syncSonarBtn();
        }
      }

      // Submarine smooth buoyancy vertical physics
      let accelY = 0;
      if (targetY !== null) {
        const diff = targetY - subY;
        accelY = Phys.clamp(diff * 16, -980, 980) - subVy * 4.5;
      } else {
        if (holdUp) accelY -= 720;
        if (holdDown) accelY += 720;
        accelY -= subVy * 3.8;
      }
      subVy = Phys.clamp(subVy + accelY * dt, -310, 310);
      subY = Phys.clamp(subY + subVy * dt, topSafe, bottomSafe);
      if (subY === topSafe || subY === bottomSafe) subVy *= 0.2;

      // Ambient bubbles + propeller trail
      if (Math.random() < dt * 14) {
        bubbles.push({
          x: subX - 28,
          y: subY + (Math.random() - 0.5) * 10,
          r: 2 + Math.random() * 3.5,
          vy: 22 + Math.random() * 25,
          vx: -65,
          wob: Math.random() * 6.28
        });
      }
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.y -= b.vy * dt;
        b.x += (b.vx || -25) * dt + Math.sin(b.wob + scrollBg * 0.02) * 8 * dt;
        if (b.y < -10 || b.x < -12) {
          if (bubbles.length <= 22) {
            b.x = W + Math.random() * 30;
            b.y = H + 5;
            b.vx = -30;
          } else {
            bubbles.splice(i, 1);
          }
        }
      }

      // Spawners (stop spawning new hazards near the finish gate)
      const remaining = targetDist - dist;
      if (remaining > 65) {
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnObstacle();
          const interval = Math.max(0.56, 1.38 - level * 0.026);
          spawnTimer = interval * (0.8 + Math.random() * 0.4);
        }
        coinTimer -= dt;
        if (coinTimer <= 0) {
          spawnCoinArc();
          coinTimer = 1.65 + Math.random() * 0.7;
        }
        powerTimer -= dt;
        if (powerTimer <= 0) {
          spawnPowerup();
          powerTimer = 7.5 + Math.random() * 3.5;
        }
      }

      // Move sonar torpedoes & check hits
      for (let i = torpedoes.length - 1; i >= 0; i--) {
        const tp = torpedoes[i];
        tp.x += tp.vx * dt;
        tp.life -= dt;
        let hitSomething = false;
        for (let j = obstacles.length - 1; j >= 0; j--) {
          const ob = obstacles[j];
          if (Phys.dist(tp.x, tp.y, ob.x, ob.y) < tp.r + ob.r + 4) {
            obstacles.splice(j, 1);
            score += 25;
            SFX.explode();
            haptic(12);
            fx.burst(ob.x, ob.y, '#67e8f9', 14, 130);
            fx.popup(ob.x, ob.y - 10, '+25 🫧', '#67e8f9');
            hitSomething = true;
            break;
          }
        }
        if (hitSomething || tp.life <= 0 || tp.x > W + 24) {
          torpedoes.splice(i, 1);
        }
      }

      // Update obstacles & collide with submarine
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        ob.x -= ob.vx * dt;
        ob.phase += ob.freq * dt;
        ob.y = Phys.clamp(ob.baseY + Math.sin(ob.phase) * ob.amp, topSafe, bottomSafe);

        if (Phys.dist(subX, subY, ob.x, ob.y) < ob.r + 18) {
          obstacles.splice(i, 1);
          if (invuln <= 0) {
            if (shield) {
              shield = false;
              invuln = 1.0;
              SFX.shield();
              haptic(14);
              fx.burst(subX, subY, '#38bdf8', 16, 130);
              fx.popup(subX, subY - 22, 'حماية الدرع! 🛡️', '#38bdf8');
            } else {
              hearts--;
              invuln = 1.4;
              SFX.hit();
              haptic(22);
              fx.shake(7);
              fx.burst(subX, subY, '#fb7185', 16, 130);
              if (hearts <= 0) {
                finishLose();
                return;
              }
            }
          }
          continue;
        }
        if (ob.x < -40) obstacles.splice(i, 1);
      }

      // Update pickups
      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.x -= baseSpeed * dt;
        p.phase += dt * 4;
        if (Phys.dist(subX, subY, p.x, p.y) < p.r + 22) {
          pickups.splice(i, 1);
          if (p.kind === 'coin') {
            coinsCollected++;
            score += 15;
            SFX.combo(2);
            fx.burst(p.x, p.y, '#facc15', 8, 90);
          } else if (p.kind === 'pearl') {
            coinsCollected += 2;
            score += 45;
            SFX.swish();
            haptic(10);
            fx.burst(p.x, p.y, '#fde047', 14, 120);
            fx.popup(p.x, p.y - 12, '+45 🦪', '#fde047');
          } else if (p.kind === 'shield') {
            shield = true;
            score += 20;
            SFX.shield();
            haptic(12);
            fx.popup(subX, subY - 24, 'درع الفقاعة 🛡️', '#38bdf8');
          } else if (p.kind === 'heart') {
            hearts = Math.min(3, hearts + 1);
            SFX.cup();
            fx.popup(subX, subY - 24, '+1 ❤️', '#fb7185');
          }
          continue;
        }
        if (p.x < -30) pickups.splice(i, 1);
      }

      fx.update(dt);
      updateHUD();

      if (dist >= targetDist) {
        finishWin();
      }
    }

    function drawBackground() {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, WCFG.top);
      bg.addColorStop(0.55, WCFG.mid);
      bg.addColorStop(1, WCFG.deep);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Volumetric sunbeams from water surface
      ctx.save();
      ctx.fillStyle = WCFG.beam;
      for (let i = 0; i < 4; i++) {
        const bx = ((i * 130 - (scrollBg * 0.14) % 520) + 520) % 520 - 60;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 46, 0);
        ctx.lineTo(bx - 18, H);
        ctx.lineTo(bx - 76, H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Parallax ocean floor & coral / crystals
      const floorY = H - 30;
      ctx.fillStyle = WCFG.sand;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W + 20; x += 24) {
        const wave = Math.sin((x + scrollBg * 0.5) * 0.025) * 6;
        ctx.lineTo(x, floorY + wave);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Distant parallax swimming fish school silhouettes
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      for (let i = 0; i < 6; i++) {
        const fxX = ((i * 115 - (scrollBg * 0.34) % 690) + 690) % 690 - 40;
        const fxY = 92 + (i % 3) * 85 + Math.sin(scrollBg * 0.02 + i) * 12;
        ctx.beginPath();
        ctx.ellipse(fxX, fxY, 10, 5, 0, 0, Math.PI * 2);
        ctx.moveTo(fxX + 8, fxY); ctx.lineTo(fxX + 15, fxY - 5); ctx.lineTo(fxX + 15, fxY + 5);
        ctx.fill();
      }

      // Shimmering seabed caustic highlights
      ctx.strokeStyle = 'rgba(186,230,253,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 22) {
        const wy = floorY + 2 + Math.sin((x + scrollBg * 0.8) * 0.05) * 4;
        if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
      }
      ctx.stroke();

      // Decor silhouettes
      for (let i = 0; i < 7; i++) {
        const cx = ((i * 90 - (scrollBg * 0.55) % 630) + 630) % 630 - 40;
        ctx.fillStyle = i % 2 === 0 ? WCFG.coral1 : WCFG.coral2;
        ctx.globalAlpha = 0.78;
        if (WCFG.crystal) {
          Draw.ambientGlow(ctx, cx, floorY - 14, 24, WCFG.coral1, 0.28);
          ctx.beginPath();
          ctx.moveTo(cx - 8, floorY + 4);
          ctx.lineTo(cx, floorY - 28 - (i % 3) * 8);
          ctx.lineTo(cx + 8, floorY + 4);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(cx, floorY - 8, 12, Math.PI, 0);
          ctx.arc(cx + 10, floorY - 12, 9, Math.PI, 0);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Ambient bubbles with tiny specular glint
      ctx.strokeStyle = 'rgba(224,242,254,0.52)';
      ctx.lineWidth = 1.2;
      for (const b of bubbles) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, Math.max(0.8, b.r * 0.25), 0, Math.PI * 2);
        ctx.fill();
      }

      // Finish Treasure Gate when close
      const remPx = (targetDist - dist) / 0.24;
      if (remPx < W + 60) {
        const gx = subX + remPx;
        Draw.ambientGlow(ctx, gx, H * 0.5, 72, '#facc15', 0.36);
        ctx.save();
        ctx.fillStyle = '#facc15';
        ctx.fillRect(gx - 8, topSafe - 16, 16, bottomSafe - topSafe + 32);
        ctx.font = 'bold 24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('👑', gx, topSafe - 22);
        ctx.restore();
      }
    }

    function drawSubmarine() {
      if (invuln > 0 && Math.floor(invuln * 14) % 2 === 0) return;
      ctx.save();
      ctx.translate(subX, subY);
      const tilt = Phys.clamp(subVy * 0.0011, -0.28, 0.28);
      ctx.rotate(tilt);

      // Warm headlight ambient bloom
      Draw.ambientGlow(ctx, 32, 4, 34, '#fef08a', 0.24);

      // Shield bubble aura
      if (shield) {
        Draw.ambientGlow(ctx, 0, 0, 40, '#38bdf8', 0.35);
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56,189,248,0.22)';
        ctx.fill();
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Spinning propeller
      const bladeH = 4 + Math.abs(Math.sin(propAng)) * 10;
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-33, -bladeH, 5, bladeH * 2);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-28, -4, 7, 8);

      // Conning tower & periscope
      ctx.fillStyle = '#eab308';
      ctx.beginPath(); ctx.roundRect(-10, -24, 18, 12, 5);
      ctx.fill();
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(0, -32);
      ctx.lineTo(8, -32);
      ctx.stroke();

      // Main yellow hull with 3D sheen
      const hullGrad = ctx.createLinearGradient(0, -16, 0, 16);
      hullGrad.addColorStop(0, '#fef08a');
      hullGrad.addColorStop(0.45, '#facc15');
      hullGrad.addColorStop(1, '#ca8a04');
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Front glass porthole
      ctx.beginPath();
      ctx.arc(12, -1, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = '#bae6fd';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(14, -3, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Side porthole
      ctx.beginPath();
      ctx.arc(-5, 0, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Headlight beam
      ctx.fillStyle = 'rgba(254,249,195,0.20)';
      ctx.beginPath();
      ctx.moveTo(24, 3);
      ctx.lineTo(78, -14);
      ctx.lineTo(78, 22);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    function drawEntities() {
      // Pickups
      for (const p of pickups) {
        const bob = Math.sin(p.phase) * 3;
        ctx.save();
        ctx.translate(p.x, p.y + bob);
        if (p.kind === 'coin') {
          Draw.glossySphere(ctx, 0, 0, p.r, '#fde047', '#fde047', '#ca8a04', false);
          ctx.fillStyle = '#78350f';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', 0, 0.5);
        } else if (p.kind === 'pearl') {
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 12;
          Draw.glossySphere(ctx, 0, 0, p.r, '#ffffff', '#ffffff', '#38bdf8', false);
          ctx.shadowBlur = 0;
        } else if (p.kind === 'shield') {
          ctx.fillStyle = 'rgba(56,189,248,0.32)';
          ctx.beginPath(); ctx.arc(0, 0, p.r + 2, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2; ctx.stroke();
          ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('🛡️', 0, 1);
        } else {
          ctx.font = '16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('❤️', 0, 1);
        }
        ctx.restore();
      }

      // Sonar torpedoes
      for (const tp of torpedoes) {
        ctx.save();
        ctx.translate(tp.x, tp.y);
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, tp.r, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
        Draw.glossySphere(ctx, -3, 0, 5, '#ecfeff', '#ecfeff', '#06b6d4', false);
        ctx.restore();
      }

      // Obstacles
      for (const ob of obstacles) {
        ctx.save();
        ctx.translate(ob.x, ob.y);
        if (ob.kind === 'mine') {
          // Spikes
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 3;
          for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * Math.PI * 2 + ob.phase * 0.4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(ang) * 12, Math.sin(ang) * 12);
            ctx.lineTo(Math.cos(ang) * 21, Math.sin(ang) * 21);
            ctx.stroke();
          }
          Draw.glossySphere(ctx, 0, 0, 14, '#64748b', '#64748b', '#1e293b', false);
          ctx.fillStyle = Math.sin(ob.phase * 3) > 0 ? '#ef4444' : '#fca5a5';
          ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
        } else if (ob.kind === 'puffer') {
          const pulse = 1 + Math.sin(ob.phase * 2) * 0.08;
          ctx.scale(pulse, pulse);
          Draw.glossySphere(ctx, 0, 0, 15, '#fdba74', '#fdba74', '#ea580c', false);
          // Cute angry eyes
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(-6, -3, 3.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.arc(-7, -3, 1.8, 0, Math.PI * 2); ctx.fill();
        } else {
          // Bioluminescent Jellyfish
          ctx.fillStyle = 'rgba(244,114,182,0.85)';
          ctx.beginPath();
          ctx.arc(0, -3, 14, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(249,168,212,0.85)';
          ctx.lineWidth = 2;
          for (let t = -8; t <= 8; t += 8) {
            ctx.beginPath();
            ctx.moveTo(t, -2);
            ctx.quadraticCurveTo(t + Math.sin(ob.phase * 2 + t) * 5, 8, t, 17);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    function drawTopBar() {
      // Progress bar
      const barW = W - 120;
      const barX = 14;
      const barY = 14;
      ctx.fillStyle = 'rgba(15,23,42,0.52)';
      ctx.beginPath(); ctx.roundRect(barX, barY, barW, 12, 6);
      ctx.fill();
      const prog = Phys.clamp(dist / targetDist, 0, 1);
      const pg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      pg.addColorStop(0, '#38bdf8');
      pg.addColorStop(1, '#facc15');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.roundRect(barX, barY, Math.max(8, barW * prog), 12, 6);
      ctx.fill();

      // Hearts on right
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, 3 - hearts)), W - 12, 20);
    }

    function render() {
      fx.beginShake(ctx);
      drawBackground();
      drawEntities();
      drawSubmarine();
      fx.draw(ctx, W, H);
      fx.endShake(ctx);
      drawTopBar();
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
        api.onPauseChange(true);
        overlay.show({
          icon: '⏸️',
          title: 'إيقاف مؤقت',
          subtitle: `${WCFG.name} · المستوى ${level}/30`,
          buttonText: 'استكمال اللعب ▶',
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
