/* =====================================================================
 * GAME 20: اقطع الحبل (Cut Candy) — 30 Levels · 3 Worlds · Rope Physics
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    { name: 'غابة الحلوى', bg: ['#1c140e', '#2d1e12', '#170f08'], beam: 'rgba(253,224,71,0.12)', ledge: '#78350f' },
    { name: 'طواحين الهواء', bg: ['#0c2238', '#153b5e', '#0a1c2e'], beam: 'rgba(186,230,253,0.12)', ledge: '#475569' },
    { name: 'قصر الكنز السحري', bg: ['#1a0f2e', '#2e1650', '#120821'], beam: 'rgba(250,204,21,0.14)', ledge: '#92400e' }
  ];

  // Segment-segment intersection helper for clean rope snipping
  function segHit(ax, ay, bx, by, cx, cy, dx, dy) {
    const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) => (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
    return ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
           ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy);
  }

  registerGame('cut-candy', function (container, api, level) {
    const { W, H, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.64, 505);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const world = WORLDS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const GRAV = 520;
    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, starsGot = 0, slicing = false, lastPtr = null;
    let slashTrail = [];

    let candy = null, dragon = null, ropes = [], stars = [], bumpers = [], fans = [], bubbles = [];

    function setupPuzzle() {
      const rx = f => Math.round(W * f), ry = f => Math.round(H * f);
      ropes = []; stars = []; bumpers = []; fans = []; bubbles = [];

      const pattern = (subLvl - 1) % 10;
      const flip = (worldIdx === 1 && subLvl % 2 === 0) ? -1 : 1;
      const fxX = f => rx(0.5 + (f - 0.5) * flip);

      // Default dragon on cozy wooden ledge near bottom
      dragon = { x: fxX(0.5), y: ry(0.86), r: 28, happy: 0 };
      candy = { x: fxX(0.5), y: ry(0.28), vx: 0, vy: 0, r: 16, rot: 0, inBubble: false };

      if (pattern === 0) {
        // Classic straight drop through 3 stars!
        ropes.push({ ax: fxX(0.5), ay: ry(0.08), len: ry(0.22), cut: false });
        stars.push({ x: fxX(0.5), y: ry(0.45), got: false }, { x: fxX(0.5), y: ry(0.60), got: false }, { x: fxX(0.5), y: ry(0.74), got: false });
      } else if (pattern === 1) {
        // Pendulum swing: cut right rope to swing into dragon!
        candy.x = fxX(0.26); candy.y = ry(0.26); dragon.x = fxX(0.68);
        ropes.push({ ax: fxX(0.5), ay: ry(0.10), len: Phys.dist(candy.x, candy.y, fxX(0.5), ry(0.10)), cut: false });
        ropes.push({ ax: fxX(0.22), ay: ry(0.10), len: Phys.dist(candy.x, candy.y, fxX(0.22), ry(0.10)), cut: false });
        stars.push({ x: fxX(0.44), y: ry(0.36), got: false }, { x: fxX(0.62), y: ry(0.46), got: false }, { x: fxX(0.68), y: ry(0.68), got: false });
      } else if (pattern === 2) {
        // Dual rope V-hang + mushroom bounce!
        candy.x = fxX(0.30); candy.y = ry(0.22); dragon.x = fxX(0.66);
        ropes.push({ ax: fxX(0.30), ay: ry(0.08), len: ry(0.14), cut: false });
        bumpers.push({ x: fxX(0.30), y: ry(0.58), r: 22, boostX: 225 * flip, boostY: -260 });
        stars.push({ x: fxX(0.30), y: ry(0.40), got: false }, { x: fxX(0.48), y: ry(0.48), got: false }, { x: fxX(0.66), y: ry(0.68), got: false });
      } else if (pattern === 3) {
        // Air Fan Blower puzzle — cut rope then blow candy right into dragon!
        candy.x = fxX(0.28); candy.y = ry(0.24); dragon.x = fxX(0.72);
        ropes.push({ ax: fxX(0.50), ay: ry(0.10), len: Phys.dist(candy.x, candy.y, fxX(0.50), ry(0.10)), cut: false });
        fans.push({ x: fxX(0.14), y: ry(0.48), dirX: flip, dirY: -0.25, pulse: 0 });
        stars.push({ x: fxX(0.42), y: ry(0.40), got: false }, { x: fxX(0.60), y: ry(0.48), got: false }, { x: fxX(0.72), y: ry(0.70), got: false });
      } else if (pattern === 4) {
        // Magic Float Bubble — drop into bubble, float up through stars, tap bubble to drop!
        candy.x = fxX(0.50); candy.y = ry(0.52); dragon.x = fxX(0.50); dragon.y = ry(0.86);
        ropes.push({ ax: fxX(0.50), ay: ry(0.34), len: ry(0.18), cut: false });
        bubbles.push({ x: fxX(0.50), y: ry(0.60), r: 24, active: true });
        stars.push({ x: fxX(0.50), y: ry(0.20), got: false }, { x: fxX(0.50), y: ry(0.35), got: false }, { x: fxX(0.50), y: ry(0.74), got: false });
      } else if (pattern === 5) {
        // 3-Rope Spider Web! Cut side ropes carefully to drop straight down
        candy.x = fxX(0.50); candy.y = ry(0.32); dragon.x = fxX(0.50);
        ropes.push({ ax: fxX(0.22), ay: ry(0.14), len: Phys.dist(candy.x, candy.y, fxX(0.22), ry(0.14)), cut: false });
        ropes.push({ ax: fxX(0.50), ay: ry(0.08), len: ry(0.24), cut: false });
        ropes.push({ ax: fxX(0.78), ay: ry(0.14), len: Phys.dist(candy.x, candy.y, fxX(0.78), ry(0.14)), cut: false });
        stars.push({ x: fxX(0.34), y: ry(0.48), got: false }, { x: fxX(0.50), y: ry(0.56), got: false }, { x: fxX(0.50), y: ry(0.72), got: false });
      } else if (pattern === 6) {
        // Swing + Bounce Combo!
        candy.x = fxX(0.74); candy.y = ry(0.24); dragon.x = fxX(0.32);
        ropes.push({ ax: fxX(0.52), ay: ry(0.09), len: Phys.dist(candy.x, candy.y, fxX(0.52), ry(0.09)), cut: false });
        ropes.push({ ax: fxX(0.80), ay: ry(0.12), len: Phys.dist(candy.x, candy.y, fxX(0.80), ry(0.12)), cut: false });
        bumpers.push({ x: fxX(0.50), y: ry(0.64), r: 20, boostX: -145 * flip, boostY: -220 });
        stars.push({ x: fxX(0.60), y: ry(0.38), got: false }, { x: fxX(0.44), y: ry(0.48), got: false }, { x: fxX(0.32), y: ry(0.70), got: false });
      } else if (pattern === 7) {
        // Bubble Lift + Side Fan Push!
        candy.x = fxX(0.28); candy.y = ry(0.56); dragon.x = fxX(0.72);
        ropes.push({ ax: fxX(0.28), ay: ry(0.40), len: ry(0.16), cut: false });
        bubbles.push({ x: fxX(0.28), y: ry(0.62), r: 24, active: true });
        fans.push({ x: fxX(0.12), y: ry(0.24), dirX: flip, dirY: 0, pulse: 0 });
        stars.push({ x: fxX(0.28), y: ry(0.24), got: false }, { x: fxX(0.52), y: ry(0.24), got: false }, { x: fxX(0.72), y: ry(0.58), got: false });
      } else if (pattern === 8) {
        // Double Bumper Pinball Drop!
        candy.x = fxX(0.24); candy.y = ry(0.18); dragon.x = fxX(0.74);
        ropes.push({ ax: fxX(0.24), ay: ry(0.07), len: ry(0.11), cut: false });
        bumpers.push({ x: fxX(0.24), y: ry(0.48), r: 21, boostX: 210 * flip, boostY: -220 });
        bumpers.push({ x: fxX(0.54), y: ry(0.62), r: 21, boostX: 165 * flip, boostY: -240 });
        stars.push({ x: fxX(0.24), y: ry(0.34), got: false }, { x: fxX(0.46), y: ry(0.42), got: false }, { x: fxX(0.74), y: ry(0.68), got: false });
      } else {
        // Grand Master Finale: 2 Ropes + Fan + Bumper!
        candy.x = fxX(0.26); candy.y = ry(0.22); dragon.x = fxX(0.74);
        ropes.push({ ax: fxX(0.48), ay: ry(0.08), len: Phys.dist(candy.x, candy.y, fxX(0.48), ry(0.08)), cut: false });
        ropes.push({ ax: fxX(0.22), ay: ry(0.08), len: Phys.dist(candy.x, candy.y, fxX(0.22), ry(0.08)), cut: false });
        fans.push({ x: fxX(0.12), y: ry(0.44), dirX: flip, dirY: -0.2, pulse: 0 });
        bumpers.push({ x: fxX(0.52), y: ry(0.66), r: 20, boostX: 175 * flip, boostY: -230 });
        stars.push({ x: fxX(0.44), y: ry(0.36), got: false }, { x: fxX(0.62), y: ry(0.44), got: false }, { x: fxX(0.74), y: ry(0.70), got: false });
      }
    }

    function buildLevel() {
      fx.clear();
      score = 0; starsGot = 0; elapsed = 0; slicing = false; lastPtr = null; slashTrail = [];
      setupPuzzle();
      api.onScore(0);
      api.onGoal(`${world.name} · اقطع الحبل وأطعم التنين الحلوى (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function cutRopesAlong(x1, y1, x2, y2) {
      for (const r of ropes) {
        if (r.cut) continue;
        if (segHit(x1, y1, x2, y2, r.ax, r.ay, candy.x, candy.y)) {
          r.cut = true;
          SFX.slice(); haptic(10);
          const mx = (r.ax + candy.x) / 2, my = (r.ay + candy.y) / 2;
          fx.burst(mx, my, '#fde047', 10, 130);
          fx.ring(mx, my, '#fef08a', 32);
        }
      }
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      slashTrail.forEach(s => { s.life -= dt; });
      slashTrail = slashTrail.filter(s => s.life > 0);
      fans.forEach(f => { if (f.pulse > 0) f.pulse = Math.max(0, f.pulse - dt * 3); });

      // Sub-stepped rope & buoyancy physics
      const steps = 6, sdt = dt / steps;
      for (let s = 0; s < steps; s++) {
        candy.vy += (candy.inBubble ? -155 : GRAV) * sdt;
        if (candy.inBubble) {
          candy.vx *= Math.pow(0.45, sdt);
          candy.vy = Phys.clamp(candy.vy, -110, 60);
          if (candy.y < 36) candy.y = 36;
        }
        candy.x += candy.vx * sdt;
        candy.y += candy.vy * sdt;
        candy.vx *= Math.pow(0.92, sdt);
        candy.rot += candy.vx * sdt * 0.02;

        // Soft arena walls so candy stays playable
        if (candy.x < candy.r + 6) { candy.x = candy.r + 6; candy.vx = Math.abs(candy.vx) * 0.65; }
        if (candy.x > W - candy.r - 6) { candy.x = W - candy.r - 6; candy.vx = -Math.abs(candy.vx) * 0.65; }

        // Enforce taut rope constraints
        for (const r of ropes) {
          if (r.cut) continue;
          const dx = candy.x - r.ax, dy = candy.y - r.ay;
          const d = Math.hypot(dx, dy);
          if (d > r.len && d > 0.01) {
            const nx = dx / d, ny = dy / d;
            candy.x = r.ax + nx * r.len;
            candy.y = r.ay + ny * r.len;
            const vn = candy.vx * nx + candy.vy * ny;
            if (vn > 0) {
              candy.vx -= vn * nx;
              candy.vy -= vn * ny;
            }
          }
        }

        // Bouncy Mushroom Bumpers
        for (const bp of bumpers) {
          const d = Phys.dist(candy.x, candy.y, bp.x, bp.y);
          if (d < candy.r + bp.r) {
            const nx = (candy.x - bp.x) / (d || 1), ny = (candy.y - bp.y) / (d || 1);
            candy.x = bp.x + nx * (candy.r + bp.r + 2);
            candy.y = bp.y + ny * (candy.r + bp.r + 2);
            candy.vx = bp.boostX; candy.vy = bp.boostY;
            candy.inBubble = false;
            SFX.rim(); haptic(12);
            fx.ring(bp.x, bp.y, '#4ade80', 48);
            fx.burst(bp.x, bp.y, '#86efac', 12, 140);
          }
        }

        // Magic Float Bubble pickup
        for (const bb of bubbles) {
          if (bb.active && !candy.inBubble && Phys.dist(candy.x, candy.y, bb.x, bb.y) < bb.r + candy.r) {
            bb.active = false;
            candy.inBubble = true;
            SFX.shield(); haptic(10);
            fx.popup(candy.x, candy.y - 20, 'المس الفقاعة لتفجيرها!', '#bae6fd', 13);
          }
        }
      }

      // Collect Golden Stars
      for (const st of stars) {
        if (!st.got && Phys.dist(candy.x, candy.y, st.x, st.y) < candy.r + 18) {
          st.got = true; starsGot++;
          score += 120; api.onScore(score);
          SFX.combo(starsGot + 1); haptic(10);
          fx.burst(st.x, st.y, '#fde047', 14, 150);
          fx.popup(st.x, st.y - 12, '★ +120', '#fde047', 15);
        }
      }

      // Check cute Baby Dragon eating the candy!
      if (Phys.dist(candy.x, candy.y, dragon.x, dragon.y) < candy.r + dragon.r + 4) {
        running = false;
        const earned = Math.max(1, starsGot);
        score += 200; api.onScore(score);
        SFX.win(); haptic(22);
        fx.ring(dragon.x, dragon.y, '#4ade80', 84);
        fx.burst(dragon.x, dragon.y, '#fde047', 26, 200);
        api.onLevelComplete(level, score, earned);
        overlay.show({
          title: `أحسنت! التنين سعيد! 🐉`,
          subtitle: `${world.name} · جمعت ${starsGot}/3 نجوم`,
          scoreText: `النقاط: ${score}`,
          stars: earned,
          buttonText: level < 30 ? 'اللغز التالي' : 'إعادة اللغز',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
        return;
      }

      // Fell off bottom of screen
      if (candy.y > H + 34) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({
          title: 'وقعت الحلوى! 🍭',
          subtitle: 'جرّب قطع الحبل بتوقيت مختلف',
          scoreText: `النقاط: ${score}`,
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
      }
    }

    function draw() {
      fx.beginShake(ctx);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, world.bg[0]); bg.addColorStop(0.55, world.bg[1]); bg.addColorStop(1, world.bg[2]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, world.beam, 3);

      const glow = ctx.createRadialGradient(W / 2, H * 0.25, 10, W / 2, H * 0.25, 220);
      glow.addColorStop(0, world.beam); glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

      // Cozy Wooden Ledge under Dragon
      ctx.fillStyle = world.ledge;
      ctx.beginPath(); ctx.roundRect(dragon.x - 46, dragon.y + 22, 92, 16, 6); ctx.fill();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.stroke();

      // Cute Emerald Baby Dragon Mascot with wings, belly, rosy cheeks & blinking eyes!
      const candyNear = Phys.dist(candy.x, candy.y, dragon.x, dragon.y) < 115;
      ctx.save(); ctx.translate(dragon.x, dragon.y);
      const flap = Math.sin(elapsed * 5.5) * 0.22;
      [-1, 1].forEach(side => {
        ctx.save(); ctx.translate(side * 22, -4); ctx.rotate(side * (-0.35 + flap));
        ctx.fillStyle = '#15803d';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(side * 20, -16, side * 24, 4); ctx.quadraticCurveTo(side * 12, 6, 0, 10); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#86efac'; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.restore();
      });
      Draw.glossySphere(ctx, 0, 0, dragon.r, '#86efac', '#22c55e', '#14532d', false);
      // Cream belly patch
      ctx.fillStyle = 'rgba(254,249,195,0.68)';
      ctx.beginPath(); ctx.ellipse(0, 14, 15, 11, 0, 0, Math.PI * 2); ctx.fill();
      // Tiny golden horns
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.moveTo(-14, -22); ctx.lineTo(-20, -34); ctx.lineTo(-6, -25); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(14, -22); ctx.lineTo(20, -34); ctx.lineTo(6, -25); ctx.closePath(); ctx.fill();
      // Rosy cheeks
      ctx.fillStyle = 'rgba(251,113,133,0.42)';
      ctx.beginPath(); ctx.ellipse(-16, 3, 4.5, 2.8, 0, 0, Math.PI * 2); ctx.ellipse(16, 3, 4.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
      // Wide sparkly eyes looking at candy with periodic blink
      const lookX = Phys.clamp((candy.x - dragon.x) / 60, -2.5, 2.5);
      const lookY = Phys.clamp((candy.y - dragon.y) / 60, -2.5, 2.5);
      const blinking = !candyNear && (elapsed % 3.7) > 3.56;
      [-10, 10].forEach(ex => {
        if (blinking) {
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(ex, -5, 5.5, Math.PI + 0.35, -0.35); ctx.stroke();
        } else {
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, -6, 6.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(ex + lookX, -6 + lookY, 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + lookX - 1.2, -7.2 + lookY, 1.2, 0, Math.PI * 2); ctx.fill();
        }
      });
      // Eager open mouth when candy approaches!
      ctx.fillStyle = '#881337';
      ctx.beginPath(); ctx.ellipse(0, 10, candyNear ? 13 : 8, candyNear ? 10 : 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      // Bouncy Mushroom Bumpers
      bumpers.forEach(bp => {
        ctx.fillStyle = '#fef3c7'; ctx.fillRect(bp.x - 6, bp.y + 4, 12, 14);
        Draw.glossySphere(ctx, bp.x, bp.y, bp.r, '#fda4af', '#e11d48', '#881337', false);
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(bp.x - 7, bp.y - 4, 4, 0, Math.PI * 2); ctx.arc(bp.x + 8, bp.y - 2, 3.5, 0, Math.PI * 2); ctx.fill();
      });

      // Interactive Air Fan Blowers with rotating 3-blade propeller
      fans.forEach(f => {
        ctx.save(); ctx.translate(f.x, f.y);
        const sc = 1 + f.pulse * 0.2;
        ctx.scale(sc, sc);
        Draw.ambientGlow(ctx, 0, 0, 28, '#38bdf8', 0.28 + f.pulse * 0.35);
        Draw.glossySphere(ctx, 0, 0, 20, '#bae6fd', '#0284c7', '#0c4a6e', false);
        ctx.save();
        ctx.rotate(elapsed * (3.5 + f.pulse * 12));
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        for (let b = 0; b < 3; b++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.beginPath(); ctx.ellipse(7, 0, 6.5, 3.2, 0.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(0, 0, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = 'rgba(186,230,253,0.6)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(f.dirX * 24, 0); ctx.lineTo(f.dirX * 42, f.dirY * 22); ctx.stroke();
        ctx.restore();
      });

      // Floating Magic Bubbles
      bubbles.forEach(bb => {
        if (!bb.active) return;
        ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2.2;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.beginPath(); ctx.arc(bb.x, bb.y + Math.sin(elapsed * 3) * 3, bb.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      });

      // Golden Collectible Stars
      stars.forEach(st => {
        if (st.got) return;
        const bob = Math.sin(elapsed * 4 + st.x) * 3;
        Draw.ambientGlow(ctx, st.x, st.y + bob, 24, '#facc15', 0.38);
        Draw.glossySphere(ctx, st.x, st.y + bob, 13, '#fef9c3', '#f59e0b', '#92400e', false);
        ctx.fillStyle = '#78350f'; ctx.font = '900 13px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★', st.x, st.y + bob + 1);
      });

      // Braided Ropes & Brass Anchor Pulleys
      ropes.forEach(r => {
        Draw.glossySphere(ctx, r.ax, r.ay, 8, '#fef08a', '#d97706', '#78350f', false);
        if (r.cut) return;
        ctx.strokeStyle = '#d97706'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(r.ax, r.ay); ctx.lineTo(candy.x, candy.y); ctx.stroke();
        ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(r.ax, r.ay); ctx.lineTo(candy.x, candy.y); ctx.stroke();
        ctx.setLineDash([]);
      });

      // Swirled Golden & Red Lollipop Candy with wrapper bow ears
      Draw.ambientGlow(ctx, candy.x, candy.y, candy.r * 2.1, '#f43f5e', 0.28);
      ctx.save(); ctx.translate(candy.x, candy.y); ctx.rotate(candy.rot);
      ctx.fillStyle = 'rgba(254,240,138,0.85)';
      ctx.beginPath(); ctx.moveTo(-candy.r + 2, 0); ctx.lineTo(-candy.r - 9, -7); ctx.lineTo(-candy.r - 9, 7); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(candy.r - 2, 0); ctx.lineTo(candy.r + 9, -7); ctx.lineTo(candy.r + 9, 7); ctx.closePath(); ctx.fill();
      Draw.glossySphere(ctx, 0, 0, candy.r, '#fef08a', '#e11d48', '#881337', false);
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, candy.r * 0.55, 0, Math.PI * 1.6); ctx.stroke();
      ctx.restore();

      // Active Float Bubble around Candy
      if (candy.inBubble) {
        Draw.ambientGlow(ctx, candy.x, candy.y, candy.r + 18, '#38bdf8', 0.24);
        ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.5;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.beginPath(); ctx.arc(candy.x, candy.y, candy.r + 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      // Scissor Slash Ribbon
      if (slashTrail.length > 1) {
        for (let i = 1; i < slashTrail.length; i++) {
          const a = Math.max(0, slashTrail[i].life / 0.16);
          ctx.strokeStyle = `rgba(254, 240, 138, ${a})`; ctx.lineWidth = a * 5; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(slashTrail[i - 1].x, slashTrail[i - 1].y); ctx.lineTo(slashTrail[i].x, slashTrail[i].y); ctx.stroke();
        }
      }

      // HUD
      Draw.hudPill(ctx, 8, 8, 92, 20);
      Draw.hudPill(ctx, W - 122, 8, 114, 20);
      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fde047'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`النجوم: ${'★'.repeat(starsGot)}${'☆'.repeat(3 - starsGot)}`, 14, 22);
      ctx.textAlign = 'right'; ctx.fillStyle = '#e0f2fe';
      ctx.fillText('اسحب لقطع الحبل ✂️', W - 14, 22);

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
    const onD = e => {
      if (e.target.closest('button') || !running || paused) return;
      const p = toC(e);
      // Tap active bubble around candy to pop it!
      if (candy.inBubble && Phys.dist(p.x, p.y, candy.x, candy.y) < candy.r + 28) {
        candy.inBubble = false;
        SFX.tap(); haptic(10);
        fx.ring(candy.x, candy.y, '#bae6fd', 44);
        return;
      }
      // Tap Air Fan Blower to push candy!
      for (const f of fans) {
        if (Phys.dist(p.x, p.y, f.x, f.y) < 34) {
          f.pulse = 1.0;
          candy.vx += f.dirX * 260;
          candy.vy += f.dirY * 180;
          SFX.swoosh(); haptic(10);
          fx.burst(f.x + f.dirX * 18, f.y, '#bae6fd', 10, 140);
          return;
        }
      }
      slicing = true; lastPtr = p;
      slashTrail.push({ ...p, life: 0.16 });
    };
    const onM = e => {
      if (!slicing || !running || paused) return;
      const p = toC(e);
      if (lastPtr && Phys.dist(lastPtr.x, lastPtr.y, p.x, p.y) > 3) {
        cutRopesAlong(lastPtr.x, lastPtr.y, p.x, p.y);
        slashTrail.push({ ...p, life: 0.16 });
        if (slashTrail.length > 14) slashTrail.shift();
        lastPtr = p;
      }
    };
    const onU = () => { slicing = false; lastPtr = null; };

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU);
    window.addEventListener('pointercancel', onU);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل اللغز', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() {
        running = false; cancelAnimationFrame(raf);
        frame.removeEventListener('pointerdown', onD);
        window.removeEventListener('pointermove', onM);
        window.removeEventListener('pointerup', onU);
        window.removeEventListener('pointercancel', onU);
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
