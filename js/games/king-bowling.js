/* =====================================================================
 * GAME 12: ملك البولينج (King Bowling) — 30 Levels · 3 Alleys · Pin Physics
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const ALLEYS = [
    {
      name: 'صالة الأبطال',
      bg: ['#0f172a', '#1e293b'],
      woodA: '#d99b52', woodB: '#c5853c', gutter: '#1e293b', rail: '#fbbf24',
      ball: ['#38bdf8', '#0284c7', '#0c4a6e'], glow: 'rgba(251, 191, 36, 0.25)'
    },
    {
      name: 'صالة النجوم الليلية',
      bg: ['#040814', '#172554'],
      woodA: '#b57b42', woodB: '#9e6732', gutter: '#090d16', rail: '#38bdf8',
      ball: ['#c084fc', '#7c3aed', '#3b0764'], glow: 'rgba(56, 189, 248, 0.30)'
    },
    {
      name: 'البطولة الذهبية',
      bg: ['#140905', '#3b1d0a'],
      woodA: '#c47e36', woodB: '#a86726', gutter: '#1c1917', rail: '#facc15',
      ball: ['#fde047', '#d97706', '#78350f'], glow: 'rgba(250, 204, 21, 0.34)'
    }
  ];

  registerGame('king-bowling', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.58, 465);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const alley = ALLEYS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const TOTAL_FRAMES = Math.min(5, 3 + Math.floor(level / 11));
    const TARGET_SCORE = TOTAL_FRAMES * (66 + Math.min(34, subLvl * 2.4 + worldIdx * 7));
    const HAS_BUMPERS = level <= 5;
    const HAS_OBSTACLE = level >= 12;

    // Convenient Left / Right lane positioning buttons below canvas
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'grid grid-cols-2 gap-2.5 w-full select-none';
    controls.style.maxWidth = W + 'px';
    controls.innerHTML = `
      <button type="button" data-kb="l" class="btn-tactile h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-xs font-extrabold text-[var(--foreground)]"><span>◀</span><span>حرّك يسار</span></button>
      <button type="button" data-kb="r" class="btn-tactile h-11 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-xs font-extrabold text-[var(--foreground)]"><span>حرّك يمين</span><span>▶</span></button>
    `;
    wrap.appendChild(controls);

    // 3D Lane perspective projection:
    // laneX in [-1, 1], laneZ in [0 (bowler) .. 1 (pin deck back)]
    const TOP_Y = 92;
    const BOT_Y = H - 36;
    const TOP_HALF_W = 74;
    const BOT_HALF_W = 152;

    function project(lx, lz) {
      const z = Phys.clamp(lz, -0.05, 1.12);
      const y = Phys.lerp(BOT_Y, TOP_Y, z);
      const halfW = Phys.lerp(BOT_HALF_W, TOP_HALF_W, z);
      const scale = Phys.lerp(1.0, 0.46, z);
      return { x: W / 2 + lx * halfW, y, scale, halfW };
    }

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, frameNum = 1, rollInFrame = 1;
    let aimX = 0;
    let moveL = false, moveR = false;
    let swiping = false, swipePts = [];
    let ball = null, trail = [], pins = [], obstacle = null;
    let settleTimer = 0;

    function spawnRack() {
      pins = [];
      // Classic 10-pin triangle (rows 0..3 from front to back)
      const baseZ = 0.80;
      const rowStepZ = 0.055;
      const colStepX = 0.24;
      let id = 0;
      const kingIdx = (level + frameNum) % 10;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c <= r; c++) {
          const lx = (c - r / 2) * colStepX;
          const lz = baseZ + r * rowStepZ;
          pins.push({
            id, lx, lz, vx: 0, vz: 0,
            knocked: false, removed: false,
            rot: 0, vrot: 0,
            isKing: id === kingIdx
          });
          id++;
        }
      }

      obstacle = HAS_OBSTACLE ? {
        lx: 0, lz: 0.48, w: 0.28,
        vx: (0.42 + worldIdx * 0.16) * (frameNum % 2 === 0 ? 1 : -1)
      } : null;
    }

    function buildLevel() {
      fx.clear();
      score = 0; frameNum = 1; rollInFrame = 1; aimX = 0;
      ball = null; trail = []; swiping = false; swipePts = []; settleTimer = 0;
      spawnRack();
      api.onScore(0);
      api.onGoal(`${alley.name} · حقق ${TARGET_SCORE} نقطة في ${TOTAL_FRAMES} جولات (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function computeRollFromSwipe(pts) {
      const p0 = pts[0], p1 = pts[pts.length - 1];
      const dx = p1.x - p0.x;
      const dy = p0.y - p1.y;
      const mid = pts[Math.floor(pts.length / 2)];
      const bow = mid.x - (p0.x + p1.x) / 2;
      const power = Phys.clamp(dy / 165, 0.65, 1.35);
      const vx = Phys.clamp((dx / 150) * 1.15, -1.05, 1.05);
      const spin = Phys.clamp(-bow / 42, -1.35, 1.35);
      return { vx, vz: 1.05 * power, spin };
    }

    function finishRoll() {
      let newlyKnocked = 0;
      let hitKing = false;
      pins.forEach(p => {
        if (p.knocked && !p.removed) {
          newlyKnocked++;
          if (p.isKing) hitKing = true;
          p.removed = true;
        }
      });

      const standing = pins.filter(p => !p.removed).length;
      let rollPts = newlyKnocked * 10;
      if (hitKing) rollPts += 30;

      if (standing === 0 && rollInFrame === 1) {
        rollPts += 65;
        score += rollPts; api.onScore(score);
        SFX.win(); haptic(26); fx.shake(8);
        fx.ring(W / 2, TOP_Y + 46, '#fde047', 95);
        fx.burst(W / 2, TOP_Y + 46, '#fbbf24', 28, 200);
        fx.popup(W / 2, TOP_Y + 34, `⚡ سترايك! +${rollPts}`, '#fde047', 20);
        frameNum++; rollInFrame = 1;
        if (frameNum <= TOTAL_FRAMES) spawnRack();
      } else if (standing === 0 && rollInFrame === 2) {
        rollPts += 35;
        score += rollPts; api.onScore(score);
        SFX.combo(3); haptic(18);
        fx.burst(W / 2, TOP_Y + 46, '#38bdf8', 22, 175);
        fx.popup(W / 2, TOP_Y + 34, `✨ سبير! +${rollPts}`, '#38bdf8', 18);
        frameNum++; rollInFrame = 1;
        if (frameNum <= TOTAL_FRAMES) spawnRack();
      } else {
        score += rollPts; api.onScore(score);
        if (newlyKnocked > 0) {
          SFX.combo(Math.min(3, Math.ceil(newlyKnocked / 3)));
          fx.popup(W / 2, TOP_Y + 42, hitKing ? `👑 قارورة الملك! +${rollPts}` : `+${rollPts}`, hitKing ? '#fde047' : '#e2e8f0', 16);
        } else {
          fx.popup(W / 2, TOP_Y + 42, 'في المجرى!', '#94a3b8', 15);
        }
        if (rollInFrame === 1) {
          rollInFrame = 2;
        } else {
          frameNum++; rollInFrame = 1;
          if (frameNum <= TOTAL_FRAMES) spawnRack();
        }
      }

      ball = null; trail = []; settleTimer = 0;

      if (frameNum > TOTAL_FRAMES) {
        running = false;
        if (score >= TARGET_SCORE) {
          const stars = score >= TARGET_SCORE * 1.32 ? 3 : (score >= TARGET_SCORE * 1.12 ? 2 : 1);
          SFX.win(); api.onLevelComplete(level, score, stars);
          overlay.show({
            title: `ملك البولينج! المستوى ${level}`,
            subtitle: `${alley.name} · حققت ${score} نقطة`,
            scoreText: `الهدف: ${TARGET_SCORE}`,
            stars,
            buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
            onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
            secondaryText: 'إعادة',
            onSecondary: buildLevel
          });
        } else {
          SFX.gameover(); api.onGameOver(score);
          overlay.show({
            title: 'انتهت الجولات!',
            subtitle: `حققت ${score} من ${TARGET_SCORE} نقطة`,
            scoreText: 'قوّس الكرة نحو المنتصف لتحقيق سترايك!',
            buttonText: 'حاول تاني',
            onAction: buildLevel
          });
        }
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      if (!ball) {
        if (moveL) aimX = Phys.clamp(aimX - 1.25 * dt, -0.78, 0.78);
        if (moveR) aimX = Phys.clamp(aimX + 1.25 * dt, -0.78, 0.78);
      }

      if (obstacle) {
        obstacle.lx += obstacle.vx * dt;
        if (obstacle.lx < -0.68 || obstacle.lx > 0.68) obstacle.vx *= -1;
      }

      if (ball) {
        const steps = 4, sdt = dt / steps;
        const BALL_R = 0.135;
        const PIN_R = 0.072;

        for (let s = 0; s < steps; s++) {
          if (!ball.inGutter) {
            // Pro hook curve engages more strongly down-lane
            ball.vx += ball.spin * (0.35 + ball.lz * 0.9) * sdt;
          }
          ball.lx += ball.vx * sdt;
          ball.lz += ball.vz * sdt;
          ball.rot += ball.vz * 12 * sdt;

          // Side lane boundaries (bumpers on levels 1-5, gutters on 6+)
          if (Math.abs(ball.lx) > 0.92) {
            if (HAS_BUMPERS) {
              ball.lx = Math.sign(ball.lx) * 0.92;
              ball.vx = -ball.vx * 0.75;
              ball.spin *= -0.4;
              SFX.rim();
            } else {
              ball.inGutter = true;
              ball.lx = Math.sign(ball.lx) * 1.06;
              ball.vx = 0;
              ball.spin = 0;
            }
          }

          // Moving obstacle bumper on upper levels
          if (obstacle && !ball.inGutter && Math.abs(ball.lz - obstacle.lz) < 0.05 && Math.abs(ball.lx - obstacle.lx) < obstacle.w / 2 + BALL_R * 0.6) {
            ball.vx = (ball.lx >= obstacle.lx ? 1 : -1) * 0.95;
            SFX.rim(); haptic(12);
            const pp = project(ball.lx, ball.lz);
            fx.burst(pp.x, pp.y, '#fb7185', 10, 120);
          }

          // Ball -> Pin collisions
          if (!ball.inGutter) {
            for (const p of pins) {
              if (p.removed) continue;
              const dx = p.lx - ball.lx, dz = p.lz - ball.lz;
              const dist = Math.hypot(dx, dz);
              if (dist < BALL_R + PIN_R && dist > 0.001) {
                const nx = dx / dist, nz = dz / dist;
                p.knocked = true;
                p.vx += nx * (1.25 + ball.vz * 0.55) + ball.vx * 0.4;
                p.vz += nz * (1.15 + ball.vz * 0.55);
                p.vrot = (nx >= 0 ? 1 : -1) * (9 + Math.random() * 6);
                ball.vx -= nx * 0.08;
                const pp = project(p.lx, p.lz);
                SFX.wood(); haptic(10);
                fx.burst(pp.x, pp.y, p.isKing ? '#fde047' : '#ffffff', 7, 130);
              }
            }
          }

          // Knocked Pin -> Standing Pin domino chain collisions!
          for (let i = 0; i < pins.length; i++) {
            const a = pins[i];
            if (a.removed || !a.knocked) continue;
            a.lx += a.vx * sdt;
            a.lz += a.vz * sdt;
            a.vx *= Math.pow(0.28, sdt);
            a.vz *= Math.pow(0.28, sdt);
            a.rot += a.vrot * sdt;

            for (let j = 0; j < pins.length; j++) {
              if (i === j) continue;
              const b = pins[j];
              if (b.removed || b.knocked) continue;
              const dx = b.lx - a.lx, dz = b.lz - a.lz;
              const dist = Math.hypot(dx, dz);
              if (dist < PIN_R * 2.15 && dist > 0.001 && Math.hypot(a.vx, a.vz) > 0.14) {
                const nx = dx / dist, nz = dz / dist;
                b.knocked = true;
                b.vx = nx * 0.95 + a.vx * 0.55;
                b.vz = nz * 0.85 + a.vz * 0.55;
                b.vrot = (nx >= 0 ? 1 : -1) * (8 + Math.random() * 5);
                SFX.wood();
              }
            }
          }
        }

        const bp = project(ball.lx, ball.lz);
        trail.push({ x: bp.x, y: bp.y, r: 17 * bp.scale, life: 0.28, curved: Math.abs(ball.spin) > 0.35 });
        if (trail.length > 20) trail.shift();

        if (ball.lz >= 1.06) {
          settleTimer += dt;
          if (settleTimer >= 0.65) finishRoll();
        }
      }

      trail.forEach(t => { t.life -= dt; });
      trail = trail.filter(t => t.life > 0);
    }

    function drawLane() {
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, alley.bg[0]); bg.addColorStop(1, alley.bg[1]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Alley overhead spotlight glow
      const glow = ctx.createRadialGradient(W / 2, TOP_Y, 10, W / 2, TOP_Y, 165);
      glow.addColorStop(0, alley.glow); glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H * 0.6);

      // Gutters
      ctx.fillStyle = alley.gutter;
      ctx.beginPath();
      ctx.moveTo(W / 2 - TOP_HALF_W - 18, TOP_Y);
      ctx.lineTo(W / 2 + TOP_HALF_W + 18, TOP_Y);
      ctx.lineTo(W / 2 + BOT_HALF_W + 26, BOT_Y + 24);
      ctx.lineTo(W / 2 - BOT_HALF_W - 26, BOT_Y + 24);
      ctx.closePath(); ctx.fill();

      // Polished striped maple lane planks
      const planks = 8;
      for (let i = 0; i < planks; i++) {
        const f0 = -1 + (i / planks) * 2;
        const f1 = -1 + ((i + 1) / planks) * 2;
        ctx.fillStyle = i % 2 === 0 ? alley.woodA : alley.woodB;
        ctx.beginPath();
        ctx.moveTo(W / 2 + f0 * TOP_HALF_W, TOP_Y);
        ctx.lineTo(W / 2 + f1 * TOP_HALF_W, TOP_Y);
        ctx.lineTo(W / 2 + f1 * BOT_HALF_W, BOT_Y + 24);
        ctx.lineTo(W / 2 + f0 * BOT_HALF_W, BOT_Y + 24);
        ctx.closePath(); ctx.fill();
      }

      // Pin deck dark back pit
      ctx.fillStyle = '#090d14';
      ctx.fillRect(W / 2 - TOP_HALF_W - 18, TOP_Y - 42, (TOP_HALF_W + 18) * 2, 44);
      ctx.strokeStyle = alley.rail; ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(W / 2 - TOP_HALF_W - 18, TOP_Y - 42);
      ctx.lineTo(W / 2 + TOP_HALF_W + 18, TOP_Y - 42);
      ctx.stroke();

      // Glowing side rails (highlighted strongly when Bumpers active)
      Draw.ambientGlow(ctx, W / 2 - TOP_HALF_W, TOP_Y + 26, 38, HAS_BUMPERS ? '#4ade80' : alley.rail, 0.28);
      Draw.ambientGlow(ctx, W / 2 + TOP_HALF_W, TOP_Y + 26, 38, HAS_BUMPERS ? '#4ade80' : alley.rail, 0.28);
      ctx.strokeStyle = HAS_BUMPERS ? '#4ade80' : alley.rail;
      ctx.lineWidth = HAS_BUMPERS ? 4 : 2.2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - TOP_HALF_W, TOP_Y); ctx.lineTo(W / 2 - BOT_HALF_W, BOT_Y + 24);
      ctx.moveTo(W / 2 + TOP_HALF_W, TOP_Y); ctx.lineTo(W / 2 + BOT_HALF_W, BOT_Y + 24);
      ctx.stroke();

      // Overhead lane reflection sheen & foul line + range dots
      const laneSheen = ctx.createLinearGradient(0, TOP_Y, 0, BOT_Y);
      laneSheen.addColorStop(0, 'rgba(255,255,255,0.16)');
      laneSheen.addColorStop(0.45, 'rgba(255,255,255,0.03)');
      laneSheen.addColorStop(1, 'rgba(0,0,0,0.08)');
      ctx.fillStyle = laneSheen;
      ctx.beginPath();
      ctx.moveTo(W / 2 - TOP_HALF_W, TOP_Y); ctx.lineTo(W / 2 + TOP_HALF_W, TOP_Y);
      ctx.lineTo(W / 2 + BOT_HALF_W, BOT_Y + 24); ctx.lineTo(W / 2 - BOT_HALF_W, BOT_Y + 24);
      ctx.closePath(); ctx.fill();

      const fL = project(-1, 0.14), fR = project(1, 0.14);
      ctx.strokeStyle = 'rgba(244,63,94,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fL.x, fL.y); ctx.lineTo(fR.x, fR.y); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      [-0.6, -0.3, 0, 0.3, 0.6].forEach(dx => {
        const dp = project(dx, 0.18);
        ctx.beginPath(); ctx.arc(dp.x, dp.y, Math.max(1.2, 2.2 * dp.scale), 0, Math.PI * 2); ctx.fill();
      });

      // Aiming lane arrows
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      [-0.45, 0, 0.45].forEach(ax => {
        const p = project(ax, 0.32);
        ctx.beginPath(); ctx.moveTo(p.x, p.y - 7); ctx.lineTo(p.x - 5, p.y + 4); ctx.lineTo(p.x + 5, p.y + 4); ctx.closePath(); ctx.fill();
      });

      // Moving lane obstacle on levels 12+
      if (obstacle) {
        const op = project(obstacle.lx, obstacle.lz);
        const ow = obstacle.w * op.halfW;
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.roundRect(op.x - ow / 2, op.y - 7, ow, 13, 6); ctx.fill();
        ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 1.6; ctx.stroke();
      }
    }

    function drawPin(p) {
      if (p.removed) return;
      const pr = project(p.lx, p.lz);
      const s = pr.scale;
      if (p.isKing) Draw.ambientGlow(ctx, pr.x, pr.y - 18 * s, 26 * s, '#fbbf24', 0.36);
      ctx.save();
      ctx.translate(pr.x, pr.y);
      if (p.knocked) {
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0.35, 1 - settleTimer * 0.7);
      }
      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.ellipse(0, 3 * s, Math.max(1, 9 * s), Math.max(0.5, 3.5 * s), 0, 0, Math.PI * 2); ctx.fill();

      // Classic Pin Silhouette
      const bodyG = ctx.createLinearGradient(-8 * s, 0, 8 * s, 0);
      if (p.isKing) {
        bodyG.addColorStop(0, '#fef08a'); bodyG.addColorStop(0.5, '#f59e0b'); bodyG.addColorStop(1, '#92400e');
      } else {
        bodyG.addColorStop(0, '#ffffff'); bodyG.addColorStop(0.65, '#f1f5f9'); bodyG.addColorStop(1, '#cbd5e1');
      }
      ctx.fillStyle = bodyG;
      ctx.beginPath();
      ctx.ellipse(0, -10 * s, Math.max(1, 8.5 * s), Math.max(1, 14 * s), 0, 0, Math.PI * 2);
      ctx.fill();
      // Vertical glossy highlight streak
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.ellipse(-3 * s, -12 * s, Math.max(0.5, 1.8 * s), Math.max(1, 8 * s), -0.1, 0, Math.PI * 2);
      ctx.fill();
      // Neck & head
      ctx.fillStyle = bodyG;
      ctx.beginPath(); ctx.ellipse(0, -28 * s, Math.max(1, 5.2 * s), Math.max(1, 7 * s), 0, 0, Math.PI * 2); ctx.fill();
      // Red stripes around neck
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-5.2 * s, -23 * s, 10.4 * s, 2.5 * s);
      ctx.fillRect(-5.8 * s, -19 * s, 11.6 * s, 2 * s);
      if (p.isKing) {
        Draw.crown(ctx, 0, -39 * s, Math.max(5, 8.5 * s));
      }
      ctx.restore();
    }

    function drawBowlingBall(x, y, r, rot) {
      Draw.glossySphere(ctx, x, y, r, alley.ball[0], alley.ball[1], alley.ball[2], false);
      // Marble swirl & 3 finger holes rotating smoothly
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = Math.max(1, r * 0.09); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, Math.max(1, r * 0.62), 0.4, 2.1); ctx.stroke();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.beginPath(); ctx.arc(-r * 0.22, -r * 0.22, Math.max(0.6, r * 0.12), 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.14, -r * 0.28, Math.max(0.6, r * 0.12), 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, r * 0.06, Math.max(0.6, r * 0.13), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function draw() {
      fx.beginShake(ctx);
      drawLane();

      // Sort pins back-to-front by lz
      const sorted = [...pins].sort((a, b) => b.lz - a.lz);
      sorted.forEach(drawPin);

      // Live Swipe Curve Preview
      if (swiping && swipePts.length >= 2 && !ball) {
        const roll = computeRollFromSwipe(swipePts);
        let simX = aimX, simZ = 0.05, simVx = roll.vx;
        for (let k = 1; k <= 12; k++) {
          const dtSim = 0.06;
          simVx += roll.spin * (0.35 + simZ * 0.9) * dtSim;
          simX = Phys.clamp(simX + simVx * dtSim, -0.94, 0.94);
          simZ += roll.vz * dtSim;
          if (simZ > 0.92) break;
          const pt = project(simX, simZ);
          ctx.fillStyle = Math.abs(roll.spin) > 0.3 ? `rgba(56, 189, 248, ${0.9 - k * 0.06})` : `rgba(254, 240, 138, ${0.9 - k * 0.06})`;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(2.2, 5.2 * pt.scale), 0, Math.PI * 2); ctx.fill();
        }
      }

      // Ball roll trail
      trail.forEach(tr => {
        const a = Math.max(0, tr.life / 0.28);
        ctx.fillStyle = tr.curved ? `rgba(250, 204, 21, ${a * 0.58})` : `rgba(255, 255, 255, ${a * 0.35})`;
        ctx.beginPath(); ctx.arc(tr.x, tr.y, Math.max(0.5, tr.r * a * 0.85), 0, Math.PI * 2); ctx.fill();
      });

      // Bowling Ball
      if (!ball) {
        const bp = project(aimX, 0.04);
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath(); ctx.ellipse(bp.x, bp.y + 15, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
        drawBowlingBall(bp.x, bp.y, 19, elapsed * 0.5);
      } else {
        const bp = project(ball.lx, ball.lz);
        const r = Math.max(2, 19 * bp.scale);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath(); ctx.ellipse(bp.x, bp.y + r * 0.78, r, Math.max(1, r * 0.32), 0, 0, Math.PI * 2); ctx.fill();
        drawBowlingBall(bp.x, bp.y, r, ball.rot);
      }

      // Top HUD
      Draw.hudPill(ctx, 8, 7, 130, 20);
      Draw.hudPill(ctx, W - 118, 7, 110, 20);
      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef08a'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`الجولة: ${Math.min(frameNum, TOTAL_FRAMES)}/${TOTAL_FRAMES} (رمية ${rollInFrame})`, 14, 22);
      ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe';
      ctx.fillText(`الهدف: ${score}/${TARGET_SCORE}`, W - 14, 22);

      fx.draw(ctx, W, H);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function toC(e) { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; }
    let aimX0 = 0;
    const onD = e => {
      if (e.target.closest('button') || !running || paused || ball) return;
      const p = toC(e);
      swiping = true;
      aimX0 = aimX;
      swipePts = [p];
    };
    const onM = e => {
      if (!swiping) return;
      const p = toC(e);
      swipePts.push(p);
      if (swipePts.length > 36) swipePts.shift();
      // Only nudge ball position relatively when sliding horizontally near the bottom
      const p0 = swipePts[0];
      if (Math.abs(p.x - p0.x) > 10 && Math.abs(p.y - p0.y) < 14 && p0.y > H - 130) {
        aimX = Phys.clamp(aimX0 + (p.x - p0.x) / BOT_HALF_W, -0.78, 0.78);
      }
    };
    const onU = () => {
      if (!swiping) return;
      swiping = false;
      if (swipePts.length < 2) return;
      const p0 = swipePts[0], p1 = swipePts[swipePts.length - 1];
      if (p0.y - p1.y < 28) return;
      const roll = computeRollFromSwipe(swipePts);
      ball = { lx: aimX, lz: 0.04, vx: roll.vx, vz: roll.vz, spin: roll.spin, rot: 0, inGutter: false };
      trail = []; settleTimer = 0;
      SFX.launch(); haptic(12);
    };

    const bind = (s, fn) => {
      const b = controls.querySelector(s);
      b.addEventListener('pointerdown', e => { e.preventDefault(); fn(true); haptic(6); });
      b.addEventListener('pointerup', () => fn(false));
      b.addEventListener('pointerleave', () => fn(false));
      b.addEventListener('pointercancel', () => fn(false));
    };
    bind('[data-kb="l"]', v => { moveL = v; });
    bind('[data-kb="r"]', v => { moveR = v; });

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU); window.addEventListener('pointercancel', onU);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللعب', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); window.removeEventListener('pointercancel', onU); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
