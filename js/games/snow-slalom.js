/* =====================================================================
 * GAME 24: تزلج الجبال (Snow Slalom) — 30 Levels · 3 Alpine Peaks · Carving & Jumps
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const PEAKS = [
    {
      name: 'قمة الصنوبر',
      snowTop: '#f8fafc', snowBot: '#dbeafe', track: 'rgba(148,163,184,0.42)',
      treeDark: '#14532d', treeMid: '#15803d', treeSnow: '#f8fafc',
      gateA: '#ef4444', gateB: '#2563eb', night: false
    },
    {
      name: 'وادي الجليد الذهبي',
      snowTop: '#fff7ed', snowBot: '#bae6fd', track: 'rgba(125,211,252,0.52)',
      treeDark: '#1e3a8a', treeMid: '#0284c7', treeSnow: '#fef3c7',
      gateA: '#f97316', gateB: '#0284c7', night: false
    },
    {
      name: 'بطولة الألب الليلية',
      snowTop: '#334155', snowBot: '#1e293b', track: 'rgba(148,163,184,0.34)',
      treeDark: '#0f172a', treeMid: '#1e3a8a', treeSnow: '#cbd5e1',
      gateA: '#38bdf8', gateB: '#facc15', night: true
    }
  ];

  registerGame('snow-slalom', function (container, api, level) {
    const { W, H, wrap, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 450);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const WCFG = PEAKS[worldIdx];
    const targetDist = 760 + level * 38;
    const baseSpeed = 195 + level * 4.8;
    const skierY = Math.round(H * 0.27);
    const marginX = 28;

    // State
    let skierX = W * 0.5;
    let skierVx = 0;
    let targetX = null;
    let holdLeft = false;
    let holdRight = false;
    let jumpZ = 0;       // height above snow
    let jumpVz = 0;
    let jumpCd = 0;
    let speedBoost = 0;
    let hearts = 3;
    let invuln = 0;
    let dist = 0;
    let score = 0;
    let gatesCleared = 0;
    let gateStreak = 0;
    let totalGates = 0;
    let nextGateDist = 90;
    let nextHazardDist = 70;
    let nextRampDist = 185;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let raf = 0;
    let lastTs = performance.now();

    let tracks = [];     // ski trail points scrolling up
    let gates = [];      // slalom flag gates
    let obstacles = [];  // pine trees, rocks, snowmen
    let ramps = [];      // snow jump ramps
    let medals = [];     // golden stars
    let flakes = [];     // snowfall particles

    for (let i = 0; i < 24; i++) {
      flakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 1.4 + Math.random() * 2.2,
        vy: 30 + Math.random() * 45,
        vx: (Math.random() - 0.5) * 20
      });
    }

    // Persistent controls bar (created once)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full flex items-center justify-center gap-2.5 px-1 select-none';
    controls.style.maxWidth = W + 'px';

    const btnLeft = document.createElement('button');
    btnLeft.type = 'button';
    btnLeft.className = 'flex-1 py-3 rounded-xl font-black text-base text-white bg-sky-600 active:scale-95 transition shadow-lg touch-none';
    btnLeft.textContent = '◀ يسار';

    const btnJump = document.createElement('button');
    btnJump.type = 'button';
    btnJump.className = 'flex-1 py-3 rounded-xl font-black text-sm text-amber-950 bg-amber-400 active:scale-95 transition shadow-lg touch-none';
    btnJump.textContent = '⏫ قفز';

    const btnRight = document.createElement('button');
    btnRight.type = 'button';
    btnRight.className = 'flex-1 py-3 rounded-xl font-black text-base text-white bg-sky-600 active:scale-95 transition shadow-lg touch-none';
    btnRight.textContent = 'يمين ▶';

    controls.appendChild(btnLeft);
    controls.appendChild(btnJump);
    controls.appendChild(btnRight);
    wrap.appendChild(controls);

    function syncJumpBtn() {
      if (jumpZ > 0) {
        btnJump.textContent = '✨ طيران!';
        btnJump.disabled = true;
        btnJump.className = 'flex-1 py-3 rounded-xl font-black text-sm text-white bg-cyan-500 transition shadow-lg touch-none';
      } else if (jumpCd > 0) {
        btnJump.textContent = '⏫ يستعد...';
        btnJump.disabled = true;
        btnJump.className = 'flex-1 py-3 rounded-xl font-black text-sm text-slate-300 bg-slate-600 opacity-75 transition shadow touch-none';
      } else {
        btnJump.textContent = '⏫ قفز';
        btnJump.disabled = false;
        btnJump.className = 'flex-1 py-3 rounded-xl font-black text-sm text-amber-950 bg-amber-400 active:scale-95 transition shadow-lg touch-none';
      }
    }

    function triggerJump(power = 250, bonus = false) {
      if (paused || ended) return;
      if (jumpZ > 0 && !bonus) return;
      if (!bonus && jumpCd > 0) return;
      jumpVz = power;
      jumpZ = Math.max(jumpZ, 2);
      jumpCd = bonus ? 0.4 : 1.7;
      if (bonus) {
        speedBoost = Math.max(speedBoost, 1.3);
        score += 50;
        SFX.launch();
        fx.popup(skierX, skierY - 26, '+50 قفزة رائعة! ⛷️', '#f59e0b');
      } else {
        SFX.swoosh();
      }
      haptic(12);
      fx.burst(skierX, skierY + 12, '#e0f2fe', 10, 90);
      syncJumpBtn();
    }

    function bindHold(btn, setFlag) {
      const start = (e) => { e.preventDefault(); setFlag(true); targetX = null; };
      const stop = () => { setFlag(false); };
      btn.addEventListener('pointerdown', start);
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointercancel', stop);
      btn.addEventListener('pointerleave', stop);
    }
    bindHold(btnLeft, (v) => { holdLeft = v; });
    bindHold(btnRight, (v) => { holdRight = v; });
    btnJump.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerJump(245, false); });

    // Direct canvas drag carving
    let dragging = false;
    function getCanvasX(e) {
      const rect = canvas.getBoundingClientRect();
      return ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
    }
    function onPointerDown(e) {
      if (paused || ended) return;
      e.preventDefault();
      dragging = true;
      targetX = Phys.clamp(getCanvasX(e), marginX, W - marginX);
    }
    function onPointerMove(e) {
      if (!dragging || paused || ended) return;
      e.preventDefault();
      targetX = Phys.clamp(getCanvasX(e), marginX, W - marginX);
    }
    function onPointerEnd() {
      dragging = false;
      targetX = null;
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerEnd);
    canvas.addEventListener('pointercancel', onPointerEnd);

    function onKeyDown(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { holdLeft = true; targetX = null; }
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { holdRight = true; targetX = null; }
      else if (e.key === ' ' || e.key === 'ArrowUp') { e.preventDefault(); triggerJump(245, false); }
    }
    function onKeyUp(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') holdLeft = false;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') holdRight = false;
    }
    global.addEventListener('keydown', onKeyDown);
    global.addEventListener('keyup', onKeyUp);

    function updateHUD() {
      api.onScore(score);
      const pct = Math.min(100, Math.round((dist / targetDist) * 100));
      api.onGoal(`م ${level}/30 · ${WCFG.name} · ${pct}%`);
    }

    function spawnGate() {
      totalGates++;
      const gateW = Math.max(78, 108 - level * 0.8);
      const cx = marginX + gateW * 0.55 + Math.random() * (W - marginX * 2 - gateW * 1.1);
      const color = totalGates % 2 === 0 ? WCFG.gateA : WCFG.gateB;
      gates.push({ cx, y: H + 30, w: gateW, color, passed: false });
      // Put a golden medal inside the gate center
      medals.push({ x: cx, y: H + 30, r: 10, phase: Math.random() * 6.28 });
    }

    function spawnHazard() {
      // Pick X avoiding current bottom-most gate center so path stays fair
      let hx = marginX + Math.random() * (W - marginX * 2);
      const recentGate = gates[gates.length - 1];
      if (recentGate && Math.abs(recentGate.y - (H + 35)) < 85 && Math.abs(hx - recentGate.cx) < recentGate.w * 0.65) {
        hx = recentGate.cx < W * 0.5 ? Math.min(W - marginX, recentGate.cx + recentGate.w * 0.85) : Math.max(marginX, recentGate.cx - recentGate.w * 0.85);
      }
      const rRoll = Math.random();
      const kind = rRoll < 0.55 ? 'tree' : rRoll < 0.8 ? 'rock' : 'snowman';
      obstacles.push({ kind, x: hx, y: H + 36, r: kind === 'tree' ? 16 : 14 });
    }

    function spawnRamp() {
      const rx = marginX + 35 + Math.random() * (W - marginX * 2 - 70);
      ramps.push({ x: rx, y: H + 32, w: 46, h: 20, used: false });
      medals.push({ x: rx, y: H + 76, r: 10, phase: 0 });
    }

    function resetGame() {
      skierX = W * 0.5;
      skierVx = 0;
      targetX = null;
      holdLeft = false;
      holdRight = false;
      jumpZ = 0;
      jumpVz = 0;
      jumpCd = 0;
      speedBoost = 0;
      hearts = 3;
      invuln = 0;
      dist = 0;
      score = 0;
      gatesCleared = 0;
      gateStreak = 0;
      totalGates = 0;
      nextGateDist = 85;
      nextHazardDist = 55;
      nextRampDist = 175;
      tracks = [];
      gates = [];
      obstacles = [];
      ramps = [];
      medals = [];
      paused = false;
      ended = false;
      fx.clear();
      api.onPauseChange(false);
      overlay.hide();
      syncJumpBtn();
      updateHUD();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      score += hearts * 85 + gatesCleared * 20 + 120;
      const ratio = totalGates > 0 ? gatesCleared / totalGates : 1;
      const stars = (hearts >= 3 && ratio >= 0.6) ? 3 : (hearts >= 2 || ratio >= 0.4) ? 2 : 1;
      SFX.win();
      haptic(25);
      fx.burst(skierX, skierY, '#facc15', 26, 170);
      updateHUD();
      api.onLevelComplete(level, score, stars);
      overlay.show({
        stars,
        icon: '🏅',
        title: `بطل المنحدر! (${level}/30)`,
        subtitle: `${'⭐'.repeat(stars)} · عبرت ${gatesCleared} بوابة · النقاط: ${score}`,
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
        icon: '❄️',
        title: 'سقطت على الثلج!',
        subtitle: `قطعت ${Math.round((dist / targetDist) * 100)}% من السباق · النقاط: ${score}`,
        buttonText: 'حاول مجدداً 🔄',
        secondaryText: 'المستويات',
        onAction: () => resetGame(),
        onSecondary: () => { api.openLevelPicker && api.openLevelPicker(); }
      });
    }

    function step(dt) {
      if (paused || ended) return;

      const curSpeed = baseSpeed * (speedBoost > 0 ? 1.28 : 1) * (jumpZ > 0 ? 1.12 : 1);
      if (speedBoost > 0) speedBoost = Math.max(0, speedBoost - dt);
      if (invuln > 0) invuln = Math.max(0, invuln - dt);

      const wasCd = jumpCd > 0;
      if (jumpCd > 0) jumpCd = Math.max(0, jumpCd - dt);
      if (wasCd && jumpCd === 0) syncJumpBtn();

      // Jump arc physics
      const wasAir = jumpZ > 0;
      if (jumpZ > 0 || jumpVz > 0) {
        jumpZ += jumpVz * dt;
        jumpVz -= 560 * dt;
        if (jumpZ <= 0) {
          jumpZ = 0;
          jumpVz = 0;
          if (wasAir) {
            SFX.putt();
            fx.burst(skierX, skierY + 12, '#ffffff', 8, 70);
            syncJumpBtn();
          }
        }
      }

      // Smooth carving horizontal movement
      if (targetX !== null) {
        const diff = targetX - skierX;
        const desiredVx = Phys.clamp(diff * 9, -290, 290);
        skierVx += (desiredVx - skierVx) * Math.min(1, dt * 12);
      } else {
        const dir = (holdRight ? 1 : 0) - (holdLeft ? 1 : 0);
        const desiredVx = dir * 240;
        skierVx += (desiredVx - skierVx) * Math.min(1, dt * 9);
      }
      skierX = Phys.clamp(skierX + skierVx * dt, marginX, W - marginX);

      // Advance downhill distance
      dist += curSpeed * dt * 0.25;

      // Record ski tracks while touching snow
      if (jumpZ <= 1) {
        tracks.push({ x: skierX, y: skierY + 8 });
        if (Math.abs(skierVx) > 120 && Math.random() < dt * 22) {
          fx.burst(skierX - Math.sign(skierVx) * 8, skierY + 10, '#ffffff', 2, 45);
        }
      }
      for (let i = tracks.length - 1; i >= 0; i--) {
        tracks[i].y -= curSpeed * dt;
        if (tracks[i].y < -15) tracks.splice(i, 1);
      }

      // Snowfall particles
      for (const fl of flakes) {
        fl.y += fl.vy * dt;
        fl.x += fl.vx * dt;
        if (fl.y > H + 6) { fl.y = -6; fl.x = Math.random() * W; }
        if (fl.x < -6) fl.x = W + 6;
        if (fl.x > W + 6) fl.x = -6;
      }

      // Spawn features until near finish line
      if (dist < targetDist - 80) {
        if (dist >= nextGateDist) {
          spawnGate();
          nextGateDist = dist + Math.max(82, 118 - level * 0.9);
        }
        if (dist >= nextHazardDist) {
          spawnHazard();
          nextHazardDist = dist + Math.max(36, 72 - level * 1.15);
        }
        if (dist >= nextRampDist) {
          spawnRamp();
          nextRampDist = dist + 170 + Math.random() * 60;
        }
      }

      // Update gates
      for (let i = gates.length - 1; i >= 0; i--) {
        const g = gates[i];
        g.y -= curSpeed * dt;
        if (!g.passed && g.y <= skierY + 4) {
          g.passed = true;
          if (Math.abs(skierX - g.cx) <= g.w * 0.52) {
            gatesCleared++;
            gateStreak++;
            const pts = 35 + Math.min(5, gateStreak) * 10;
            score += pts;
            speedBoost = Math.max(speedBoost, 0.75);
            SFX.combo(Math.min(6, gateStreak));
            haptic(8);
            fx.burst(skierX, skierY, g.color, 10, 100);
            fx.popup(skierX, skierY - 22, `+${pts} 🚩`, g.color);
          } else {
            gateStreak = 0;
          }
        }
        if (g.y < -40) gates.splice(i, 1);
      }

      // Update ramps
      for (let i = ramps.length - 1; i >= 0; i--) {
        const rm = ramps[i];
        rm.y -= curSpeed * dt;
        if (!rm.used && jumpZ < 8 && Math.abs(skierX - rm.x) < rm.w * 0.55 && Math.abs(skierY - rm.y) < 18) {
          rm.used = true;
          triggerJump(320, true);
        }
        if (rm.y < -30) ramps.splice(i, 1);
      }

      // Update medals
      for (let i = medals.length - 1; i >= 0; i--) {
        const md = medals[i];
        md.y -= curSpeed * dt;
        md.phase += dt * 5;
        if (Phys.dist(skierX, skierY, md.x, md.y) < md.r + 19) {
          medals.splice(i, 1);
          score += 20;
          SFX.cup();
          fx.burst(md.x, md.y, '#facc15', 8, 85);
          continue;
        }
        if (md.y < -25) medals.splice(i, 1);
      }

      // Update obstacles (can jump cleanly over them when jumpZ > 14!)
      for (let i = obstacles.length - 1; i >= 0; i--) {
        const ob = obstacles[i];
        ob.y -= curSpeed * dt;
        if (jumpZ <= 14 && invuln <= 0 && Phys.dist(skierX, skierY, ob.x, ob.y) < ob.r + 13) {
          obstacles.splice(i, 1);
          hearts--;
          gateStreak = 0;
          invuln = 1.35;
          SFX.hit();
          haptic(22);
          fx.shake(7);
          fx.burst(skierX, skierY, '#ffffff', 16, 130);
          if (hearts <= 0) {
            finishLose();
            return;
          }
          continue;
        }
        if (ob.y < -40) obstacles.splice(i, 1);
      }

      fx.update(dt);
      updateHUD();

      if (dist >= targetDist) {
        finishWin();
      }
    }

    function drawBackground() {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, WCFG.snowTop);
      bg.addColorStop(1, WCFG.snowBot);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle groomed slope stripes
      ctx.strokeStyle = WCFG.night ? 'rgba(255,255,255,0.06)' : 'rgba(148,163,184,0.16)';
      ctx.lineWidth = 2;
      for (let x = 32; x < W; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }

      // Dual ski carving tracks
      if (tracks.length > 1) {
        ctx.strokeStyle = WCFG.track;
        ctx.lineWidth = 2.6;
        for (const off of [-5, 5]) {
          ctx.beginPath();
          for (let i = 0; i < tracks.length; i++) {
            const pt = tracks[i];
            if (i === 0) ctx.moveTo(pt.x + off, pt.y);
            else ctx.lineTo(pt.x + off, pt.y);
          }
          ctx.stroke();
        }
      }

      // Finish Banner when close
      const remPx = (targetDist - dist) / 0.25;
      if (remPx < H + 60) {
        const fy = skierY + remPx;
        const sq = 16;
        for (let x = 0; x < W; x += sq) {
          ctx.fillStyle = Math.floor(x / sq) % 2 === 0 ? '#0f172a' : '#ffffff';
          ctx.fillRect(x, fy - 7, sq, 7);
          ctx.fillStyle = Math.floor(x / sq) % 2 === 0 ? '#ffffff' : '#0f172a';
          ctx.fillRect(x, fy, sq, 7);
        }
      }
    }

    function drawFeatures() {
      // Ramps
      for (const rm of ramps) {
        Draw.ambientGlow(ctx, rm.x, rm.y, 32, '#38bdf8', 0.30);
        ctx.save();
        ctx.translate(rm.x, rm.y);
        const rg = ctx.createLinearGradient(0, -rm.h / 2, 0, rm.h / 2);
        rg.addColorStop(0, '#0284c7');
        rg.addColorStop(0.5, '#38bdf8');
        rg.addColorStop(1, '#e0f2fe');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.roundRect(-rm.w / 2, -rm.h / 2, rm.w, rm.h, 6);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('▲▲▲', 0, 1);
        ctx.restore();
      }

      // Slalom Gates
      for (const g of gates) {
        const lx = g.cx - g.w / 2;
        const rx = g.cx + g.w / 2;
        ctx.save();
        ctx.strokeStyle = g.color;
        ctx.globalAlpha = g.passed ? 0.14 : 0.38;
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(lx, g.y);
        ctx.lineTo(rx, g.y);
        ctx.stroke();
        ctx.restore();

        for (const px of [lx, rx]) {
          ctx.fillStyle = 'rgba(15,23,42,0.22)';
          ctx.beginPath(); ctx.ellipse(px, g.y + 3, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#334155';
          ctx.fillRect(px - 2, g.y - 25, 4, 27);
          ctx.fillStyle = g.color;
          ctx.beginPath();
          ctx.moveTo(px + 2, g.y - 25);
          ctx.lineTo(px + 19, g.y - 19);
          ctx.lineTo(px + 2, g.y - 12);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Golden medals with warm glow halo
      for (const md of medals) {
        const bob = Math.sin(md.phase) * 2.5;
        Draw.ambientGlow(ctx, md.x, md.y + bob, 18, '#facc15', 0.36);
        Draw.glossySphere(ctx, md.x, md.y + bob, md.r, '#fef08a', '#facc15', '#ca8a04', false);
        ctx.fillStyle = '#78350f';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', md.x, md.y + bob + 0.5);
      }

      // Obstacles
      for (const ob of obstacles) {
        ctx.save();
        ctx.translate(ob.x, ob.y);
        ctx.fillStyle = 'rgba(15,23,42,0.22)';
        ctx.beginPath();
        ctx.ellipse(2, 10, ob.r * 1.02, ob.r * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();

        if (ob.kind === 'tree') {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(-3.5, 2, 7, 9);
          ctx.fillStyle = WCFG.treeDark;
          ctx.beginPath(); ctx.moveTo(-17, 4); ctx.lineTo(0, -18); ctx.lineTo(17, 4); ctx.closePath(); ctx.fill();
          ctx.fillStyle = WCFG.treeMid;
          ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(0, -25); ctx.lineTo(14, -4); ctx.closePath(); ctx.fill();
          ctx.fillStyle = WCFG.treeSnow;
          ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(0, -26); ctx.lineTo(8, -14); ctx.closePath(); ctx.fill();
        } else if (ob.kind === 'rock') {
          Draw.glossySphere(ctx, 0, -2, 13.5, '#cbd5e1', '#94a3b8', '#475569', false);
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath(); ctx.arc(-3, -7, 6.5, Math.PI, 0); ctx.fill();
        } else {
          // Detailed cute Snowman with eyes, buttons, carrot nose & scarf
          Draw.glossySphere(ctx, 0, 2, 11, '#ffffff', '#f1f5f9', '#cbd5e1', false);
          Draw.glossySphere(ctx, 0, -10, 7.8, '#ffffff', '#f1f5f9', '#cbd5e1', false);
          ctx.fillStyle = '#0f172a';
          ctx.beginPath(); ctx.arc(-2.5, -12, 1.3, 0, Math.PI * 2); ctx.arc(2.5, -12, 1.3, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(0, 1, 1.3, 0, Math.PI * 2); ctx.arc(0, 5, 1.3, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f97316';
          ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7.5, -8.5); ctx.lineTo(0, -7); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(-7.5, -4.5, 15, 3.2);
          ctx.fillRect(3, -3, 3, 7);
        }
        ctx.restore();
      }
    }

    function drawSkier() {
      if (invuln > 0 && Math.floor(invuln * 14) % 2 === 0) return;

      // Ground shadow (separates when airborne!)
      ctx.save();
      ctx.fillStyle = 'rgba(15,23,42,0.22)';
      const shScale = Math.max(0.55, 1 - jumpZ * 0.008);
      ctx.beginPath();
      ctx.ellipse(skierX, skierY + 12, 15 * shScale, 6 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      const airScale = 1 + jumpZ * 0.009;
      ctx.translate(skierX, skierY - jumpZ * 0.7);
      ctx.scale(airScale, airScale);
      const carveAng = Phys.clamp(-skierVx * 0.0022, -0.42, 0.42);
      ctx.rotate(carveAng);

      // Dual skis pointing downhill
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.roundRect(-9, -11, 4.5, 28, 2);
      ctx.fill();
      ctx.beginPath(); ctx.roundRect(4.5, -11, 4.5, 28, 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-9, 10, 4.5, 5);
      ctx.fillRect(4.5, 10, 4.5, 5);

      // Racing jacket body
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.roundRect(-10, -10, 20, 17, 7);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-9, -3, 18, 4);

      // Ski poles
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, -2); ctx.lineTo(-18, -14);
      ctx.moveTo(10, -2); ctx.lineTo(18, -14);
      ctx.stroke();

      // Helmet & navy goggles
      Draw.glossySphere(ctx, 0, -12, 8.5, '#f8fafc', '#f8fafc', '#dc2626', false);
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath(); ctx.roundRect(-6, -12, 12, 4.5, 2);
      ctx.fill();

      ctx.restore();
    }

    function drawSnowAndHUD() {
      // Falling snow
      ctx.fillStyle = WCFG.night ? 'rgba(226,232,240,0.7)' : 'rgba(255,255,255,0.8)';
      for (const fl of flakes) {
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Top HUD bar
      const barW = W - 120;
      ctx.fillStyle = 'rgba(15,23,42,0.52)';
      ctx.beginPath(); ctx.roundRect(14, 14, barW, 12, 6);
      ctx.fill();
      const prog = Phys.clamp(dist / targetDist, 0, 1);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.roundRect(14, 14, Math.max(8, barW * prog), 12, 6);
      ctx.fill();

      ctx.font = '15px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, 3 - hearts)), W - 12, 20);
    }

    function render() {
      fx.beginShake(ctx);
      drawBackground();
      drawFeatures();
      drawSkier();
      fx.draw(ctx, W, H);
      fx.endShake(ctx);
      drawSnowAndHUD();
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
          buttonText: 'استكمال التزلج ▶',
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
