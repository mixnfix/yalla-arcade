/* =====================================================================
 * GAME 10: خطاف الكنوز (Treasure Claw) — 30 Levels · 3 Worlds · Pendulum Physics
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    {
      name: 'خليج القراصنة',
      topSky: ['#0ea5e9', '#38bdf8'],
      water: ['#0284c7', '#0c4a6e', '#082f49'],
      bed: '#92400e', accent: '#38bdf8', boat: '#b45309', mode: 'sea'
    },
    {
      name: 'كهف الذهب',
      topSky: ['#1c1917', '#44403c'],
      water: ['#292524', '#1c1917', '#0c0a09'],
      bed: '#57534e', accent: '#f59e0b', boat: '#78350f', mode: 'cave'
    },
    {
      name: 'كنوز الفراعنة',
      topSky: ['#1e1b4b', '#78350f'],
      water: ['#0f2942', '#172554', '#091124'],
      bed: '#a16207', accent: '#fbbf24', boat: '#ca8a04', mode: 'temple'
    }
  ];

  registerGame('treasure-claw', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.58, 465);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const world = WORLDS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const SURFACE_Y = 76;
    const ORIGIN_X = W / 2;
    const ORIGIN_Y = SURFACE_Y + 2;
    const BASE_LEN = 28;
    const MAX_LEN = H - SURFACE_Y - 12;

    const TIME_LIMIT = 44 + Math.floor(subLvl * 1.4);
    const TARGET_GOLD = 420 + (level - 1) * 65;

    // Tactile Launch + Turbo Winch + Dynamite bar below canvas
    const bar = document.createElement('div');
    bar.className = 'grid grid-cols-3 gap-2 w-full select-none';
    bar.style.maxWidth = W + 'px';
    wrap.appendChild(bar);

    const bubbles = Array.from({ length: 14 }, (_, i) => ({
      x: (i * 39 + 12) % W, y: SURFACE_Y + 20 + ((i * 57) % (H - SURFACE_Y - 30)),
      r: 1.8 + (i % 3), v: 16 + (i % 4) * 8
    }));

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let timeLeft = TIME_LIMIT, score = 0;
    let turboLeft = 2, dynamiteLeft = 2, turboTimer = 0;

    // Pendulum claw state
    let claw = {
      angle: 0, dir: 1, len: BASE_LEN, state: 'swing', // swing | shoot | reel
      grabbed: null, tipX: ORIGIN_X, tipY: ORIGIN_Y + BASE_LEN
    };
    let items = [];

    function renderBar() {
      bar.innerHTML = `
        <button type="button" data-tc="drop" class="btn-tactile h-12 rounded-xl bg-gradient-to-l from-amber-500 to-orange-500 text-white font-black text-xs flex items-center justify-center gap-1 shadow-md">
          <span>⚓</span><span>أطلق الخطاف</span>
        </button>
        <button type="button" data-tc="turbo" ${turboLeft <= 0 || turboTimer > 0 ? 'disabled' : ''} class="btn-tactile h-12 rounded-xl border font-extrabold text-xs flex items-center justify-center gap-1 ${
          turboTimer > 0 ? 'bg-sky-500 text-white border-sky-300' : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
        } ${turboLeft <= 0 && turboTimer <= 0 ? 'opacity-45' : ''}">
          <span>⚡</span><span>${turboTimer > 0 ? `${Math.ceil(turboTimer)}ث` : `سريع (${turboLeft})`}</span>
        </button>
        <button type="button" data-tc="dyn" ${dynamiteLeft <= 0 ? 'disabled' : ''} class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] font-extrabold text-xs flex items-center justify-center gap-1 ${
          dynamiteLeft <= 0 ? 'opacity-45' : ''
        }">
          <span>💥</span><span>ديناميت (${dynamiteLeft})</span>
        </button>`;

      bar.querySelector('[data-tc="drop"]').onclick = launchClaw;
      bar.querySelector('[data-tc="turbo"]').onclick = () => {
        if (!running || paused || turboLeft <= 0 || turboTimer > 0) return;
        turboLeft--; turboTimer = 8.0;
        SFX.shield(); haptic(12);
        fx.popup(ORIGIN_X, ORIGIN_Y + 34, '⚡ سحب صاروخي 8ث!', '#38bdf8', 15);
        renderBar();
      };
      bar.querySelector('[data-tc="dyn"]').onclick = () => {
        if (!running || paused || dynamiteLeft <= 0) return;
        if (claw.state === 'reel' && claw.grabbed) {
          dynamiteLeft--;
          const g = claw.grabbed;
          claw.grabbed = null;
          SFX.explode(); haptic(22); fx.shake(8);
          fx.burst(claw.tipX, claw.tipY, '#fb923c', 20, 175);
          fx.ring(claw.tipX, claw.tipY, '#fde047', 60);
          fx.popup(claw.tipX, claw.tipY - 12, '💥 تم التفجير!', '#fb923c', 15);
          renderBar();
        }
      };
    }

    function launchClaw() {
      if (!running || paused || claw.state !== 'swing') return;
      claw.state = 'shoot';
      SFX.launch(); haptic(8);
    }

    function spawnItems() {
      items = [];
      let s = level * 131 + worldIdx * 47 + 19;
      const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s % 1000) / 1000; };

      const defs = [];
      // Always guarantee generous treasure total (~1.7x TARGET_GOLD)
      const chests = 2 + Math.floor(subLvl / 4) + (worldIdx === 2 ? 1 : 0);
      const diamonds = 2 + Math.floor(level / 7);
      const emeralds = 2 + Math.floor(subLvl / 3);
      const goldBig = 3 + Math.floor(subLvl / 3);
      const goldSmall = 4;
      const rocks = Math.min(7, 2 + Math.floor(level / 4));
      const tnts = level >= 4 ? Math.min(3, 1 + Math.floor(level / 10)) : 0;

      for (let i = 0; i < chests; i++) defs.push({ type: 'chest', r: 21, weight: 3.1, val: 240, minY: 0.56, maxY: 0.92 });
      for (let i = 0; i < diamonds; i++) defs.push({ type: 'diamond', r: 11, weight: 0.85, val: 230, minY: 0.45, maxY: 0.90 });
      for (let i = 0; i < emeralds; i++) defs.push({ type: 'emerald', r: 12, weight: 0.95, val: 165, minY: 0.35, maxY: 0.84 });
      for (let i = 0; i < goldBig; i++) defs.push({ type: 'goldL', r: 18, weight: 2.6, val: 160, minY: 0.40, maxY: 0.86 });
      for (let i = 0; i < goldSmall; i++) defs.push({ type: 'goldS', r: 11, weight: 1.15, val: 85, minY: 0.22, maxY: 0.65 });
      for (let i = 0; i < rocks; i++) defs.push({ type: 'rock', r: 17 + (i % 2) * 4, weight: 4.2, val: 20, minY: 0.25, maxY: 0.78 });
      for (let i = 0; i < tnts; i++) defs.push({ type: 'tnt', r: 15, weight: 1.0, val: 35, minY: 0.35, maxY: 0.78 });

      const zoneTop = SURFACE_Y + 54;
      const zoneH = H - zoneTop - 26;

      for (const d of defs) {
        for (let tries = 0; tries < 36; tries++) {
          const x = 28 + d.r + rand() * (W - (28 + d.r) * 2);
          const y = zoneTop + (d.minY + rand() * (d.maxY - d.minY)) * zoneH;
          if (!items.some(o => Phys.dist(x, y, o.x, o.y) < d.r + o.r + 9)) {
            items.push({ ...d, x, y, vx: 0, alive: true });
            break;
          }
        }
      }

      // Swimming golden treasure fish on levels >= 5
      if (level >= 5) {
        const fishCount = level >= 16 ? 2 : 1;
        for (let f = 0; f < fishCount; f++) {
          items.push({
            type: 'fish', r: 13, weight: 0.9, val: 175,
            x: 60 + f * 160, y: zoneTop + 34 + f * 68,
            vx: (f % 2 === 0 ? 1 : -1) * (44 + worldIdx * 12), alive: true
          });
        }
      }
    }

    function buildLevel() {
      fx.clear();
      score = 0; elapsed = 0; timeLeft = TIME_LIMIT;
      turboLeft = 2; dynamiteLeft = 2; turboTimer = 0;
      claw = { angle: 0, dir: 1, len: BASE_LEN, state: 'swing', grabbed: null, tipX: ORIGIN_X, tipY: ORIGIN_Y + BASE_LEN };
      spawnItems();
      renderBar();
      api.onScore(0);
      api.onGoal(`${world.name} · اجمع ${TARGET_GOLD} ذهب قبل انتهاء الوقت (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function detonateTNT(tntItem) {
      SFX.explode(); haptic(28); fx.shake(12); fx.flash(0.24);
      fx.ring(tntItem.x, tntItem.y, '#fb923c', 110);
      fx.burst(tntItem.x, tntItem.y, '#f97316', 28, 210);
      let bonus = 40;
      items.forEach(o => {
        if (!o.alive || o === tntItem) return;
        if (Phys.dist(o.x, o.y, tntItem.x, tntItem.y) < 88) {
          o.alive = false;
          if (o.type === 'rock') {
            fx.burst(o.x, o.y, '#94a3b8', 10, 140);
            bonus += 25;
          } else {
            // Collect blasted gems/gold directly!
            bonus += Math.round(o.val * 0.7);
            fx.burst(o.x, o.y, '#fde047', 10, 140);
          }
        }
      });
      score += bonus; api.onScore(score);
      fx.popup(tntItem.x, tntItem.y - 16, `💥 انفجار +${bonus}!`, '#fde047', 16);
    }

    function finishLevel() {
      running = false;
      if (score >= TARGET_GOLD) {
        const ratio = score / TARGET_GOLD;
        const stars = ratio >= 1.38 ? 3 : (ratio >= 1.15 ? 2 : 1);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `صياد الكنوز! المستوى ${level}`,
          subtitle: `${world.name} · جمعت ${score} ذهب`,
          scoreText: `الهدف: ${TARGET_GOLD}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      } else {
        SFX.gameover(); api.onGameOver(score);
        overlay.show({
          title: 'انتهى الوقت! ⏳',
          subtitle: `جمعت ${score} من ${TARGET_GOLD} ذهب`,
          scoreText: 'استهدف الألماس والصناديق واستخدم السحب السريع!',
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      timeLeft = Math.max(0, timeLeft - dt);
      fx.update(dt);

      if (turboTimer > 0) {
        const prevCeil = Math.ceil(turboTimer);
        turboTimer = Math.max(0, turboTimer - dt);
        if (Math.ceil(turboTimer) !== prevCeil) renderBar();
      }

      // Ambient bubbles & swimming fish
      bubbles.forEach(b => { b.y -= b.v * dt; if (b.y < SURFACE_Y + 4) { b.y = H - 10; b.x = Math.random() * W; } });
      items.forEach(it => {
        if (!it.alive || it.type !== 'fish') return;
        it.x += it.vx * dt;
        if (it.x < 26 || it.x > W - 26) it.vx *= -1;
      });

      // Claw state machine
      if (claw.state === 'swing') {
        const swingSpd = 1.45 + Math.min(0.85, level * 0.025);
        claw.angle += claw.dir * swingSpd * dt;
        if (claw.angle > 1.16) { claw.angle = 1.16; claw.dir = -1; }
        if (claw.angle < -1.16) { claw.angle = -1.16; claw.dir = 1; }
      } else if (claw.state === 'shoot') {
        claw.len += 385 * dt;
        claw.tipX = ORIGIN_X + Math.sin(claw.angle) * claw.len;
        claw.tipY = ORIGIN_Y + Math.cos(claw.angle) * claw.len;

        // Check bounds
        if (claw.tipX < 10 || claw.tipX > W - 10 || claw.tipY > H - 10 || claw.len >= MAX_LEN) {
          claw.state = 'reel';
          SFX.tap();
        } else {
          // Check treasure hit
          for (const it of items) {
            if (!it.alive) continue;
            if (Phys.dist(claw.tipX, claw.tipY, it.x, it.y) < it.r + 11) {
              it.alive = false;
              if (it.type === 'tnt') {
                detonateTNT(it);
                claw.state = 'reel';
              } else {
                claw.grabbed = it;
                claw.state = 'reel';
                SFX.rim(); haptic(12);
                fx.burst(it.x, it.y, it.type === 'rock' ? '#94a3b8' : '#fde047', 8, 95);
              }
              break;
            }
          }
        }
      } else if (claw.state === 'reel') {
        const baseReel = 360;
        const speedMult = turboTimer > 0 ? 2.5 : 1.0;
        const weightDiv = claw.grabbed ? claw.grabbed.weight : 0.85;
        const reelSpd = Math.min(540, (baseReel / weightDiv) * speedMult);
        claw.len -= reelSpd * dt;
        if (claw.len <= BASE_LEN) {
          claw.len = BASE_LEN;
          claw.state = 'swing';
          if (claw.grabbed) {
            const g = claw.grabbed;
            claw.grabbed = null;
            score += g.val;
            api.onScore(score);
            if (g.val >= 160) { SFX.combo(3); haptic(16); } else { SFX.combo(1); haptic(8); }
            fx.burst(ORIGIN_X, ORIGIN_Y + 12, g.type === 'rock' ? '#94a3b8' : '#fde047', 14, 140);
            fx.popup(ORIGIN_X, ORIGIN_Y + 26, `+${g.val} 💰`, g.val >= 160 ? '#fde047' : '#e2e8f0', 16);
          }
        }
      }

      claw.tipX = ORIGIN_X + Math.sin(claw.angle) * claw.len;
      claw.tipY = ORIGIN_Y + Math.cos(claw.angle) * claw.len;

      // Early victory if all valuable treasures cleared & target reached
      const anyValuable = items.some(it => it.alive && it.type !== 'rock' && it.type !== 'tnt');
      if (timeLeft <= 0 || (!anyValuable && claw.state === 'swing' && score >= TARGET_GOLD)) {
        finishLevel();
      }
    }

    function drawItem(it, x, y) {
      ctx.save();
      ctx.translate(x, y);
      if (it.type === 'chest') {
        Draw.ambientGlow(ctx, 0, 0, 32, '#fbbf24', 0.34);
        ctx.fillStyle = '#92400e';
        ctx.beginPath(); ctx.roundRect(-20, -14, 40, 28, 5); ctx.fill();
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-19, -8, 38, 2); ctx.fillRect(-19, 6, 38, 2);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = '#f59e0b'; ctx.fillRect(-20, -2, 40, 4);
        ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.roundRect(-5, -5, 10, 10, 2); ctx.fill();
        ctx.fillStyle = '#451a03'; ctx.beginPath(); ctx.arc(0, -1, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(-1, 0, 2, 3.2);
      } else if (it.type === 'diamond') {
        Draw.ambientGlow(ctx, 0, 0, 24, '#38bdf8', 0.42);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(11, -2); ctx.lineTo(0, 12); ctx.lineTo(-11, -2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(5, -2); ctx.lineTo(0, 4); ctx.lineTo(-5, -2); ctx.closePath(); ctx.fill();
      } else if (it.type === 'emerald') {
        Draw.ambientGlow(ctx, 0, 0, 24, '#10b981', 0.4);
        ctx.fillStyle = '#10b981';
        ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(10, -4); ctx.lineTo(8, 10); ctx.lineTo(-8, 10); ctx.lineTo(-10, -4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#a7f3d0';
        ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(4, -2); ctx.lineTo(0, 5); ctx.lineTo(-4, -2); ctx.closePath(); ctx.fill();
      } else if (it.type === 'goldL' || it.type === 'goldS') {
        if (it.type === 'goldL') Draw.ambientGlow(ctx, 0, 0, it.r * 1.9, '#fbbf24', 0.34);
        Draw.glossySphere(ctx, 0, 0, it.r, '#fef08a', '#f59e0b', '#92400e', false);
        ctx.fillStyle = '#78350f'; ctx.font = `900 ${it.r > 14 ? 12 : 9}px Tajawal, system-ui`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★', 0, 1);
      } else if (it.type === 'rock') {
        const rg = ctx.createRadialGradient(-it.r * 0.3, -it.r * 0.3, 2, 0, 0, it.r);
        rg.addColorStop(0, '#94a3b8'); rg.addColorStop(0.6, '#475569'); rg.addColorStop(1, '#1e293b');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(-it.r * 0.85, -it.r * 0.3); ctx.lineTo(-it.r * 0.3, -it.r * 0.9);
        ctx.lineTo(it.r * 0.55, -it.r * 0.75); ctx.lineTo(it.r * 0.95, 0);
        ctx.lineTo(it.r * 0.5, it.r * 0.85); ctx.lineTo(-it.r * 0.65, it.r * 0.75);
        ctx.closePath(); ctx.fill();
      } else if (it.type === 'tnt') {
        Draw.ambientGlow(ctx, 0, -14, 14, '#f97316', 0.32);
        ctx.fillStyle = '#dc2626';
        ctx.beginPath(); ctx.roundRect(-13, -15, 26, 30, 5); ctx.fill();
        ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#fef08a'; ctx.font = '900 10px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('TNT', 0, 1);
      } else if (it.type === 'fish') {
        const flip = it.vx < 0 ? -1 : 1;
        ctx.scale(flip, 1);
        // Dorsal fin
        ctx.fillStyle = '#ea580c';
        ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(1, -15); ctx.lineTo(5, -7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
        // Clownfish stripes
        ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-3, -7); ctx.lineTo(-3, 7); ctx.moveTo(2, -7.5); ctx.lineTo(2, 7.5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(-21, -8); ctx.lineTo(-21, 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(7, -2, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(8, -2, 1.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    function draw() {
      fx.beginShake(ctx);
      // Sky / Top band
      const topG = ctx.createLinearGradient(0, 0, 0, SURFACE_Y);
      topG.addColorStop(0, world.topSky[0]); topG.addColorStop(1, world.topSky[1]);
      ctx.fillStyle = topG; ctx.fillRect(0, 0, W, SURFACE_Y);

      // Underwater / Cavern zone
      const watG = ctx.createLinearGradient(0, SURFACE_Y, 0, H);
      watG.addColorStop(0, world.water[0]);
      watG.addColorStop(0.55, world.water[1]);
      watG.addColorStop(1, world.water[2]);
      ctx.fillStyle = watG; ctx.fillRect(0, SURFACE_Y, W, H - SURFACE_Y);

      // Sunbeams in sea / temple or glowing crystal stalactites in cave
      if (world.mode !== 'cave') {
        Draw.godRays(ctx, W, H, elapsed, 'rgba(224,242,254,0.06)', 3);
        Draw.waterShimmer(ctx, 0, SURFACE_Y + 6, W, H - SURFACE_Y - 20, elapsed, 0.12);
        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.beginPath();
          const bx = 42 + i * 95 + Math.sin(elapsed * 0.8 + i) * 10;
          ctx.moveTo(bx, SURFACE_Y); ctx.lineTo(bx + 32, SURFACE_Y); ctx.lineTo(bx + 76, H); ctx.lineTo(bx + 20, H); ctx.closePath();
          ctx.fill();
        }
      } else {
        for (let i = 0; i < 7; i++) {
          const sx = 24 + i * (W / 6.5);
          const sh = 18 + (i % 3) * 12;
          ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#818cf8';
          ctx.globalAlpha = 0.25;
          ctx.beginPath(); ctx.moveTo(sx - 8, SURFACE_Y); ctx.lineTo(sx, SURFACE_Y + sh); ctx.lineTo(sx + 8, SURFACE_Y); ctx.closePath(); ctx.fill();
          ctx.globalAlpha = 1;
          Draw.ambientGlow(ctx, sx, SURFACE_Y + sh * 0.6, 18, i % 2 === 0 ? '#38bdf8' : '#fbbf24', 0.18);
        }
      }

      // Swaying seabed seaweed fronds & coral silhouettes
      for (let i = 0; i < 6; i++) {
        const sx = 22 + i * ((W - 44) / 5);
        const sway = Math.sin(elapsed * 2.2 + i) * 8;
        ctx.strokeStyle = world.mode === 'cave' ? 'rgba(251,191,36,0.22)' : 'rgba(16,185,129,0.34)';
        ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, H - 8);
        ctx.quadraticCurveTo(sx + sway, H - 30, sx - sway * 0.6, H - 48 - (i % 2) * 14);
        ctx.stroke();
      }

      // Sandy seabed floor
      ctx.fillStyle = world.bed;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 26) ctx.lineTo(x, H - 14 + Math.sin(x * 0.04) * 5);
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();

      // Rising bubbles
      if (world.mode !== 'cave') {
        ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1;
        bubbles.forEach(b => { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke(); });
      }

      // Bobbing Explorer Boat / Winch rig at top center
      const bob = Math.sin(elapsed * 2.5) * 2.2;
      ctx.save();
      ctx.translate(ORIGIN_X, SURFACE_Y - 12 + bob);
      Draw.ambientGlow(ctx, 26, -12, 22, '#fde047', 0.42);
      ctx.fillStyle = world.boat;
      ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(42, 0); ctx.lineTo(30, 16); ctx.lineTo(-30, 16); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.roundRect(-16, -16, 32, 16, 4); ctx.fill();
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(-9, -12, 18, 8);
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(26, -10, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Water surface shimmer line
      ctx.strokeStyle = world.accent; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 14) {
        const wy = SURFACE_Y + Math.sin(elapsed * 3 + x * 0.06) * 2;
        if (x === 0) ctx.moveTo(x, wy); else ctx.lineTo(x, wy);
      }
      ctx.stroke();

      // Draw treasures & obstacles
      items.forEach(it => { if (it.alive) drawItem(it, it.x, it.y); });

      // Chain & Mechanical Brass Claw
      ctx.strokeStyle = turboTimer > 0 ? '#38bdf8' : '#fcd34d';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 3]);
      ctx.beginPath(); ctx.moveTo(ORIGIN_X, ORIGIN_Y); ctx.lineTo(claw.tipX, claw.tipY); ctx.stroke();
      ctx.setLineDash([]);

      // Draw grabbed item at tip
      if (claw.grabbed) drawItem(claw.grabbed, claw.tipX, claw.tipY + claw.grabbed.r * 0.55);

      // Brass grappling prongs
      ctx.save();
      ctx.translate(claw.tipX, claw.tipY);
      ctx.rotate(-claw.angle);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      const spread = claw.grabbed ? 0.35 : 0.65;
      ctx.beginPath();
      ctx.moveTo(-4, 2); ctx.lineTo(-13 * spread - 5, 11); ctx.lineTo(-5, 16);
      ctx.moveTo(4, 2); ctx.lineTo(13 * spread + 5, 11); ctx.lineTo(5, 16);
      ctx.stroke();
      ctx.restore();

      // HUD bar at top
      const prog = Math.min(1, score / TARGET_GOLD);
      Draw.hudBar(ctx, 12, 8, W - 24, 7, prog, prog >= 1 ? '#22c55e' : '#f59e0b', prog >= 1 ? '#86efac' : '#fde047');
      Draw.hudPill(ctx, 10, 17, 104, 20);
      Draw.hudPill(ctx, W - 64, 17, 54, 20);

      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef08a'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`💰 ${score} / ${TARGET_GOLD}`, 16, 31);
      ctx.textAlign = 'right'; ctx.fillStyle = timeLeft <= 10 ? '#fb7185' : '#ffffff';
      ctx.fillText(`⏱ ${Math.ceil(timeLeft)}ث`, W - 16, 31);

      fx.draw(ctx, W, H);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    const onDown = e => { if (e.target.closest('button')) return; launchClaw(); };
    const onKD = e => { if (e.key === ' ' || e.key === 'ArrowDown') { e.preventDefault(); launchClaw(); } };
    frame.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKD);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل الصيد', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKD); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
