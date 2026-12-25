/* =====================================================================
 * GAME 7: سباق التلال (Turbo Hill Buggy) — 30 Levels · 3 Worlds · Stunt Physics
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    {
      name: 'صحراء الأهرامات',
      sky: ['#1e1b4b', '#9a3412', '#f59e0b', '#fde68a'],
      hillBack: 'rgba(180, 83, 9, 0.42)',
      groundTop: '#f59e0b', groundMid: '#b45309', groundBot: '#451a03',
      surface: '#fef08a', grav: 530, grip: 1.0, body: ['#ef4444', '#b91c1c'], snow: false, moon: false
    },
    {
      name: 'جبال الثلج',
      sky: ['#0f172a', '#1e3a8a', '#38bdf8', '#e0f2fe'],
      hillBack: 'rgba(148, 163, 184, 0.35)',
      groundTop: '#e0f2fe', groundMid: '#64748b', groundBot: '#1e293b',
      surface: '#ffffff', grav: 500, grip: 0.86, body: ['#f97316', '#c2410c'], snow: true, moon: false
    },
    {
      name: 'سطح القمر',
      sky: ['#020617', '#0f172a', '#1e1b4b', '#312e81'],
      hillBack: 'rgba(99, 102, 241, 0.25)',
      groundTop: '#94a3b8', groundMid: '#475569', groundBot: '#0f172a',
      surface: '#cbd5e1', grav: 345, grip: 0.92, body: ['#eab308', '#a16207'], snow: false, moon: true
    }
  ];

  registerGame('turbo-buggy', function (container, api, level) {
    const { W, H, wrap, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 430);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const world = WORLDS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;
    const TRACK_LEN = 1950 + subLvl * 190 + worldIdx * 360;
    const HILL_AMP = Math.min(62, 24 + subLvl * 2.8 + worldIdx * 9);
    const SEED = level * 1.73 + worldIdx * 4.1;

    // Comfortable twin thumb pedals below canvas
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'grid grid-cols-2 gap-3 w-full select-none';
    controls.style.maxWidth = W + 'px';
    controls.innerHTML = `
      <button type="button" data-pd="b" class="btn-tactile h-14 rounded-2xl bg-[var(--card)] border-2 border-rose-500/40 flex items-center justify-center gap-2 text-sm font-black text-[var(--foreground)] shadow-sm">
        <span class="text-rose-400 text-base">◀</span><span>فرامل / توازن</span>
      </button>
      <button type="button" data-pd="g" class="btn-tactile h-14 rounded-2xl bg-gradient-to-l from-emerald-500 to-teal-500 text-white border-2 border-emerald-300/30 flex items-center justify-center gap-2 text-sm font-black shadow-md">
        <span>بنزين / قفز</span><span class="text-base">▶</span>
      </button>
    `;
    wrap.appendChild(controls);

    function terrainY(x) {
      const base = H * 0.69;
      if (x <= 130) return base;
      const rampIn = Math.min(1, (x - 130) / 160);
      const rampOut = x > TRACK_LEN - 140 ? Math.max(0, (TRACK_LEN - x) / 140) : 1;
      const env = rampIn * rampOut;
      const h1 = Math.sin(x * (0.0085 + subLvl * 0.0003) + SEED) * HILL_AMP;
      const h2 = Math.sin(x * 0.019 + SEED * 2.1) * (HILL_AMP * 0.42);
      const h3 = Math.cos(x * 0.0042 - SEED) * (HILL_AMP * 0.55);
      return base + (h1 + h2 + h3) * env;
    }

    function terrainSlope(x) {
      return (terrainY(x + 4) - terrainY(x - 4)) / 8;
    }

    const skyStars = Array.from({ length: 34 }, (_, i) => ({
      x: ((i * 83 + 17) % W), y: ((i * 47 + 9) % (H * 0.55)), r: i % 3 === 0 ? 1.8 : 1.1
    }));
    const snowFlakes = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 41) % W, y: (i * 29) % H, v: 26 + (i % 4) * 14, r: 1.6 + (i % 2)
    }));

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let gas = false, brake = false;
    const keys = { left: false, right: false };

    let score = 0, coinsGot = 0, flips = 0, fuel = 100;
    let camX = 0, upsideDownT = 0, airAngleAccum = 0, wasAirborne = false, boostT = 0;
    let car = null, coins = [], fuels = [], boosts = [];

    function buildLevel() {
      fx.clear();
      score = 0; coinsGot = 0; flips = 0; fuel = 100;
      upsideDownT = 0; airAngleAccum = 0; wasAirborne = false; boostT = 0;
      const startY = terrainY(80) - 24;
      car = {
        x: 80, y: startY, vx: 0, vy: 0,
        angle: 0, av: 0, wheelRot: 0,
        rearComp: 0, frontComp: 0, grounded: true
      };
      camX = 0;

      // Place sparkling coin arcs, fuel cans, and nitro pads along the hills
      coins = []; fuels = []; boosts = [];
      for (let cx = 220; cx < TRACK_LEN - 90; cx += 62) {
        const cy = terrainY(cx) - 28 - (Math.sin(cx * 0.03) > 0.4 ? 22 : 0);
        coins.push({ x: cx, y: cy, got: false });
      }
      const fuelStep = Math.max(460, 620 - worldIdx * 40);
      for (let fxX = 480; fxX < TRACK_LEN - 180; fxX += fuelStep) {
        fuels.push({ x: fxX, y: terrainY(fxX) - 20, got: false });
      }
      if (level >= 3) {
        for (let bx = 560; bx < TRACK_LEN - 260; bx += 540) {
          boosts.push({ x: bx, y: terrainY(bx), used: false });
        }
      }

      api.onScore(0);
      api.onGoal(`${world.name} · اوصل خط النهاية واجمع العملات (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      const gOn = gas || keys.right;
      const bOn = brake || keys.left;
      if (boostT > 0) boostT = Math.max(0, boostT - dt);

      // Sub-stepped 2-wheel spring/suspension simulation
      const steps = 3, sdt = dt / steps;
      const WB = 24; // half-wheelbase
      const WR = 12; // wheel radius
      const REST = 16; // suspension rest offset below chassis

      let anyGround = false;
      for (let s = 0; s < steps; s++) {
        car.vy += world.grav * sdt;

        const cosA = Math.cos(car.angle), sinA = Math.sin(car.angle);
        // Rear & Front wheel world positions at rest suspension
        const rwx = car.x - cosA * WB - sinA * REST;
        const rwy = car.y - sinA * WB + cosA * REST;
        const fwx = car.x + cosA * WB - sinA * REST;
        const fwy = car.y + sinA * WB + cosA * REST;

        const rGround = terrainY(rwx);
        const fGround = terrainY(fwx);
        const rPen = (rwy + WR) - rGround;
        const fPen = (fwy + WR) - fGround;

        car.rearComp = Phys.clamp(rPen, 0, 12);
        car.frontComp = Phys.clamp(fPen, 0, 12);

        let groundedNow = false;
        if (rPen > 0 || fPen > 0) {
          groundedNow = true;
          anyGround = true;
          const maxPen = Math.max(rPen, fPen);
          car.y -= maxPen * 0.72;

          const slopeAngle = Math.atan(terrainSlope(car.x));
          const diffAngle = Math.atan2(Math.sin(slopeAngle - car.angle), Math.cos(slopeAngle - car.angle));

          // Only align smoothly if car is upright-ish (< 105 deg from slope)
          if (Math.abs(diffAngle) < 1.85) {
            car.av += diffAngle * 34 * sdt;
            car.av *= Math.pow(0.08, sdt);
            if (car.vy > 0) car.vy *= 0.25;

            // Motor drive along terrain tangent
            const tx = Math.cos(slopeAngle), ty = Math.sin(slopeAngle);
            const driveAcc = (420 + worldIdx * 32) * world.grip;
            if (gOn && fuel > 0) {
              car.vx += tx * driveAcc * sdt;
              car.vy += ty * driveAcc * 0.55 * sdt;
              // Slight wheelie torque for fun jumps
              car.av -= 1.5 * sdt;
              fuel = Math.max(0, fuel - 4.0 * sdt);
            } else if (bOn && fuel > 0) {
              car.vx -= tx * (driveAcc * 0.72) * sdt;
              car.av += 1.4 * sdt;
              fuel = Math.max(0, fuel - 2.2 * sdt);
            }
            if (boostT > 0) {
              car.vx += tx * 420 * sdt;
            }
            car.vx *= Math.pow(0.84, sdt);
          } else {
            // Landed upside down — dampen sliding
            car.vx *= Math.pow(0.18, sdt);
            car.vy *= 0.2;
            car.av *= Math.pow(0.15, sdt);
          }
        } else {
          // Airborne stunt tilt control!
          if (gOn) car.av -= 6.4 * sdt; // pitch nose up (backflip)
          if (bOn) car.av += 6.4 * sdt; // pitch nose down (frontflip)
          car.av = Phys.clamp(car.av, -6.2, 6.2);
          car.av *= Math.pow(0.72, sdt);
        }

        car.vx = Phys.clamp(car.vx, -165, boostT > 0 ? 460 : 345);
        car.x = Math.max(36, car.x + car.vx * sdt);
        car.y += car.vy * sdt;
        car.angle += car.av * sdt;
        car.wheelRot += (car.vx * sdt) / WR;

        // Track airborne rotation for epic flip bonuses!
        if (!groundedNow) {
          wasAirborne = true;
          airAngleAccum += car.av * sdt;
          if (Math.abs(airAngleAccum) >= Math.PI * 1.82) {
            const back = airAngleAccum < 0;
            airAngleAccum = 0;
            flips++;
            score += 150;
            api.onScore(Math.floor(score));
            SFX.combo(3); haptic(18);
            fx.ring(car.x - camX, car.y, '#fde047', 66);
            fx.burst(car.x - camX, car.y, '#fbbf24', 18, 160);
            fx.popup(car.x - camX, car.y - 34, back ? '🌀 شقلبة خلفية +150!' : '🌀 شقلبة أمامية +150!', '#fde047', 16);
          }
        } else if (wasAirborne) {
          wasAirborne = false;
          airAngleAccum = 0;
          if (car.vy > 90) {
            fx.burst(car.x - camX, car.y + 18, world.surface, 8, 90);
          }
        }
      }

      car.grounded = anyGround;

      // Exhaust dust / sparks while accelerating on ground
      if (anyGround && gOn && Math.random() < 0.45) {
        fx.burst(car.x - camX - 24, car.y + 12, boostT > 0 ? '#38bdf8' : world.surface, 1, 55, -20);
      }

      // Check upside-down crash (forgiving 0.7s grace window)
      const normA = Math.abs(Math.atan2(Math.sin(car.angle), Math.cos(car.angle)));
      const roofY = car.y - Math.cos(car.angle) * 20;
      if (normA > 2.05 && roofY + 6 >= terrainY(car.x)) {
        upsideDownT += dt;
        if (upsideDownT >= 0.7) {
          running = false; SFX.gameover(); api.onGameOver(Math.floor(score));
          overlay.show({
            title: 'انقلبت العربية!',
            subtitle: 'استخدم الفرامل والبنزين للتوازن في الهواء',
            scoreText: `النقاط: ${Math.floor(score)}`,
            buttonText: 'حاول تاني',
            onAction: buildLevel
          });
          return;
        }
      } else {
        upsideDownT = Math.max(0, upsideDownT - dt * 2);
      }

      // Out of fuel and stopped
      if (fuel <= 0 && Math.abs(car.vx) < 12 && anyGround) {
        running = false; SFX.gameover(); api.onGameOver(Math.floor(score));
        overlay.show({
          title: 'خلص البنزين! ⛽',
          subtitle: 'اجمع عبوات البنزين الحمراء على الطريق',
          scoreText: `النقاط: ${Math.floor(score)}`,
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
        return;
      }

      // Collect coins
      for (const c of coins) {
        if (!c.got && Phys.dist(car.x, car.y, c.x, c.y) < 34) {
          c.got = true; coinsGot++; score += 25;
          api.onScore(Math.floor(score));
          SFX.combo(1); haptic(6);
          fx.burst(c.x - camX, c.y, '#fde047', 8, 110);
          fx.popup(c.x - camX, c.y - 16, '+25', '#fde047', 13);
        }
      }
      // Collect fuel cans
      for (const f of fuels) {
        if (!f.got && Phys.dist(car.x, car.y, f.x, f.y) < 36) {
          f.got = true; fuel = Math.min(100, fuel + 48); score += 40;
          api.onScore(Math.floor(score));
          SFX.shield(); haptic(12);
          fx.burst(f.x - camX, f.y, '#fb7185', 14, 130);
          fx.popup(f.x - camX, f.y - 20, '⛽ بنزين كامل!', '#4ade80', 15);
        }
      }
      // Nitro boost pads
      for (const b of boosts) {
        if (!b.used && Math.abs(car.x - b.x) < 28 && Math.abs(car.y - b.y) < 42) {
          b.used = true; boostT = 1.6; score += 50;
          SFX.launch(); haptic(16);
          fx.ring(b.x - camX, b.y - 10, '#38bdf8', 58);
          fx.popup(car.x - camX, car.y - 30, '⚡ تيربو!', '#38bdf8', 16);
        }
      }

      // Smooth camera tracking
      const targetCam = Math.max(0, Math.min(TRACK_LEN - W + 140, car.x - W * 0.30));
      camX += (targetCam - camX) * Math.min(1, dt * 7);

      // Update snow
      if (world.snow) {
        snowFlakes.forEach(fl => { fl.y += fl.v * dt; fl.x -= 12 * dt; if (fl.y > H) fl.y = -4; if (fl.x < 0) fl.x = W; });
      }

      // Distance score
      score = Math.max(score, Math.floor((car.x - 80) * 0.15) + coinsGot * 25 + flips * 150);
      api.onScore(Math.floor(score));

      // Finish line reached!
      if (car.x >= TRACK_LEN) {
        running = false;
        const coinRatio = coins.length ? coinsGot / coins.length : 1;
        const stars = (coinRatio >= 0.45 || flips >= 2) ? 3 : (coinRatio >= 0.2 ? 2 : 1);
        const total = Math.floor(score) + Math.floor(fuel) * 3;
        api.onScore(total); SFX.win(); api.onLevelComplete(level, total, stars);
        overlay.show({
          title: `بطل التلال! المستوى ${level}`,
          subtitle: `${world.name} · ${coinsGot} عملة · ${flips} شقلبات`,
          scoreText: `النقاط: ${total}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      }
    }

    function drawBackdrop() {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, world.sky[0]);
      sky.addColorStop(0.42, world.sky[1]);
      sky.addColorStop(0.76, world.sky[2]);
      sky.addColorStop(1, world.sky[3]);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

      // Far atmospheric parallax ridge
      const farPar = (camX * 0.06) % 260;
      ctx.fillStyle = world.moon ? 'rgba(79,70,229,0.16)' : (world.snow ? 'rgba(30,58,138,0.22)' : 'rgba(154,52,18,0.22)');
      for (let i = -1; i < 4; i++) {
        const fx = i * 260 - farPar;
        ctx.beginPath(); ctx.moveTo(fx, H * 0.72); ctx.lineTo(fx + 130, H * 0.48); ctx.lineTo(fx + 260, H * 0.72); ctx.closePath(); ctx.fill();
      }

      if (world.moon) {
        skyStars.forEach(s => {
          ctx.fillStyle = 'rgba(224,242,254,0.85)';
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        });
        // Glowing Blue Earth in Moon sky
        Draw.ambientGlow(ctx, W * 0.80, 62, 54, '#38bdf8', 0.34);
        Draw.glossySphere(ctx, W * 0.80, 62, 24, '#7dd3fc', '#0284c7', '#0c4a6e', false);
        // Subtle lunar craters on midground
        const cPar = (camX * 0.14) % 220;
        ctx.fillStyle = 'rgba(148,163,184,0.2)';
        for (let i = -1; i < 4; i++) {
          const cx = i * 220 - cPar;
          ctx.beginPath(); ctx.ellipse(cx + 80, H * 0.66, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(cx + 160, H * 0.63, 18, 5, 0, 0, Math.PI * 2); ctx.fill();
        }
      } else if (!world.snow) {
        // Warm desert sun & sunlit Egyptian pyramids
        Draw.ambientGlow(ctx, W * 0.78, 72, 90, '#fde047', 0.35);
        const sun = ctx.createRadialGradient(W * 0.78, 72, 6, W * 0.78, 72, 72);
        sun.addColorStop(0, '#fef9c3'); sun.addColorStop(0.4, 'rgba(253,224,71,0.45)'); sun.addColorStop(1, 'rgba(253,224,71,0)');
        ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H * 0.6);

        const par = (camX * 0.14) % 240;
        for (let i = -1; i < 4; i++) {
          const px = i * 240 - par;
          ctx.fillStyle = 'rgba(120, 53, 15, 0.45)';
          ctx.beginPath(); ctx.moveTo(px + 20, H * 0.72); ctx.lineTo(px + 90, H * 0.42); ctx.lineTo(px + 160, H * 0.72); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
          ctx.beginPath(); ctx.moveTo(px + 90, H * 0.42); ctx.lineTo(px + 160, H * 0.72); ctx.lineTo(px + 106, H * 0.72); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(120, 53, 15, 0.42)';
          ctx.beginPath(); ctx.moveTo(px + 115, H * 0.72); ctx.lineTo(px + 165, H * 0.50); ctx.lineTo(px + 215, H * 0.72); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
          ctx.beginPath(); ctx.moveTo(px + 165, H * 0.50); ctx.lineTo(px + 215, H * 0.72); ctx.lineTo(px + 178, H * 0.72); ctx.closePath(); ctx.fill();
        }
      } else {
        // Snowy Alpine peaks with snow caps
        const par = (camX * 0.14) % 220;
        for (let i = -1; i < 4; i++) {
          const px = i * 220 - par;
          ctx.fillStyle = 'rgba(30, 58, 138, 0.38)';
          ctx.beginPath(); ctx.moveTo(px, H * 0.72); ctx.lineTo(px + 110, H * 0.32); ctx.lineTo(px + 220, H * 0.72); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(241, 245, 249, 0.52)';
          ctx.beginPath(); ctx.moveTo(px + 110, H * 0.32); ctx.lineTo(px + 142, H * 0.43); ctx.lineTo(px + 118, H * 0.40); ctx.lineTo(px + 96, H * 0.45); ctx.lineTo(px + 78, H * 0.43); ctx.closePath(); ctx.fill();
        }
      }
    }

    function drawTerrain() {
      const grad = ctx.createLinearGradient(0, H * 0.45, 0, H);
      grad.addColorStop(0, world.groundTop);
      grad.addColorStop(0.35, world.groundMid);
      grad.addColorStop(1, world.groundBot);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-4, H + 4);
      for (let sx = -4; sx <= W + 12; sx += 8) {
        ctx.lineTo(sx, terrainY(camX + sx));
      }
      ctx.lineTo(W + 12, H + 4);
      ctx.closePath();
      ctx.fill();

      // Darker subsurface soil band for grounded 2.5D depth
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      for (let sx = -4; sx <= W + 12; sx += 8) {
        const y = terrainY(camX + sx) + 8;
        if (sx === -4) ctx.moveTo(sx, y); else ctx.lineTo(sx, y);
      }
      ctx.stroke();

      // Highlight crust top rim
      ctx.strokeStyle = world.surface;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let sx = -4; sx <= W + 12; sx += 8) {
        const y = terrainY(camX + sx);
        if (sx === -4) ctx.moveTo(sx, y); else ctx.lineTo(sx, y);
      }
      ctx.stroke();

      // Checkered Finish Gate
      const fxX = TRACK_LEN - camX;
      if (fxX > -40 && fxX < W + 40) {
        const fy = terrainY(TRACK_LEN);
        Draw.ambientGlow(ctx, fxX + 18, fy - 56, 48, '#fde047', 0.28);
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(fxX - 3, fy - 78, 6, 78);
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 4; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? '#0f172a' : '#f8fafc';
            ctx.fillRect(fxX + 3 + c * 9, fy - 76 + r * 9, 9, 9);
          }
        }
      }
    }

    function drawWheel(x, y, r, rot) {
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot);
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      // Rubber tire tread notches
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.2;
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
        ctx.lineTo(Math.cos(a) * (r + 0.8), Math.sin(a) * (r + 0.8));
        ctx.stroke();
      }
      ctx.strokeStyle = '#374151'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, r - 2.2, 0, Math.PI * 2); ctx.stroke();
      // Gold rim + spokes
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.8;
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45); ctx.stroke();
      }
      ctx.restore();
    }

    function drawBuggy() {
      ctx.save();
      ctx.translate(car.x - camX, car.y);
      ctx.rotate(car.angle);

      const rY = 16 - car.rearComp * 0.55;
      const fY = 16 - car.frontComp * 0.55;

      // Forward headlight light cone
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(254,240,138,0.18)';
      ctx.beginPath(); ctx.moveTo(26, -2); ctx.lineTo(94, -22); ctx.lineTo(94, 16); ctx.closePath(); ctx.fill();
      ctx.restore();

      // Suspension struts / coil springs
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-20, 2); ctx.lineTo(-24, rY); ctx.moveTo(20, 2); ctx.lineTo(24, fY); ctx.stroke();

      // Turbo flame
      if (boostT > 0 || (gas || keys.right)) {
        const flLen = boostT > 0 ? 24 + Math.random() * 10 : 10 + Math.random() * 6;
        Draw.ambientGlow(ctx, -32, 0, boostT > 0 ? 24 : 14, boostT > 0 ? '#38bdf8' : '#f97316', 0.45);
        ctx.fillStyle = boostT > 0 ? '#38bdf8' : '#f97316';
        ctx.beginPath(); ctx.moveTo(-28, 0); ctx.lineTo(-28 - flLen, -3); ctx.lineTo(-28 - flLen * 0.6, 4); ctx.closePath(); ctx.fill();
      }

      // Buggy metallic body
      const bg = ctx.createLinearGradient(0, -14, 0, 10);
      bg.addColorStop(0, world.body[0]); bg.addColorStop(1, world.body[1]);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.roundRect(-28, -9, 56, 17, 7);
      ctx.fill();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.6; ctx.stroke();

      // Roll cage & cheerful helmeted driver
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-14, -9); ctx.lineTo(-6, -24); ctx.lineTo(10, -24); ctx.lineTo(18, -9); ctx.stroke();
      Draw.glossySphere(ctx, 0, -15, 7.5, '#f8fafc', '#cbd5e1', '#475569', false);
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath(); ctx.roundRect(1, -18, 6.5, 4.5, 2); ctx.fill();

      // Headlight
      Draw.ambientGlow(ctx, 26, -2, 10, '#fef08a', 0.55);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(26, -2, 3.2, 0, Math.PI * 2); ctx.fill();

      // Chunky off-road wheels
      drawWheel(-24, rY, 12, car.wheelRot);
      drawWheel(24, fY, 12, car.wheelRot);

      ctx.restore();
    }

    function draw() {
      fx.beginShake(ctx);
      drawBackdrop();
      drawTerrain();

      // Nitro Boost pads
      boosts.forEach(b => {
        const sx = b.x - camX;
        if (sx < -30 || sx > W + 30) return;
        if (!b.used) Draw.ambientGlow(ctx, sx, b.y - 4, 24, '#38bdf8', 0.36);
        ctx.fillStyle = b.used ? 'rgba(56,189,248,0.28)' : '#38bdf8';
        ctx.beginPath(); ctx.roundRect(sx - 18, b.y - 6, 36, 7, 3); ctx.fill();
        ctx.fillStyle = '#e0f2fe'; ctx.font = '900 11px Tajawal, system-ui'; ctx.textAlign = 'center';
        ctx.fillText('⚡⚡', sx, b.y - 10);
      });

      // Gold Coins
      coins.forEach(c => {
        if (c.got) return;
        const sx = c.x - camX;
        if (sx < -20 || sx > W + 20) return;
        const bob = Math.sin(elapsed * 5 + c.x * 0.04) * 3;
        Draw.ambientGlow(ctx, sx, c.y + bob, 16, '#fbbf24', 0.28);
        Draw.glossySphere(ctx, sx, c.y + bob, 9.5, '#fef08a', '#f59e0b', '#92400e', false);
        ctx.fillStyle = '#78350f'; ctx.font = '900 10px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★', sx, c.y + bob + 0.5);
      });

      // Fuel Cans
      fuels.forEach(f => {
        if (f.got) return;
        const sx = f.x - camX;
        if (sx < -24 || sx > W + 24) return;
        Draw.ambientGlow(ctx, sx, f.y, 18, '#fb7185', 0.28);
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.roundRect(sx - 10, f.y - 12, 20, 22, 4); ctx.fill();
        ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '900 11px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('⛽', sx, f.y);
      });

      drawBuggy();

      if (world.snow) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        snowFlakes.forEach(fl => { ctx.beginPath(); ctx.arc(fl.x, fl.y, fl.r, 0, Math.PI * 2); ctx.fill(); });
      }

      // Top HUD: Progress bar + Fuel gauge
      const prog = Phys.clamp((car.x - 80) / (TRACK_LEN - 80), 0, 1);
      Draw.hudBar(ctx, 12, 8, W - 24, 7, prog, '#0ea5e9', '#fde047');

      // Fuel bar
      Draw.hudBar(ctx, 12, 20, 108, 11, fuel / 100, fuel < 25 ? '#ef4444' : '#22c55e', fuel < 25 ? '#fb7185' : '#86efac');
      Draw.hudPill(ctx, W - 92, 18, 82, 19);
      ctx.font = '800 11px Tajawal, system-ui'; ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('⛽', 124, 30);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fef08a';
      ctx.fillText(`★ ${coinsGot} · ${Math.round(prog * 100)}%`, W - 16, 31);

      fx.draw(ctx, W, H);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    const bind = (s, fn) => {
      const b = controls.querySelector(s);
      b.addEventListener('pointerdown', e => { e.preventDefault(); fn(true); haptic(6); });
      b.addEventListener('pointerup', () => fn(false));
      b.addEventListener('pointerleave', () => fn(false));
      b.addEventListener('pointercancel', () => fn(false));
    };
    bind('[data-pd="b"]', v => { brake = v; });
    bind('[data-pd="g"]', v => { gas = v; });

    const onKD = e => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true; };
    const onKU = e => { if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false; if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false; };
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل السباق', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() {
        running = false; cancelAnimationFrame(raf);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
