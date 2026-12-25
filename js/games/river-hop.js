/* =====================================================================
 * GAME 13: قفزة النهر (River Hop) — 30 Levels · 3 Worlds · Frog Jumper
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    {
      name: 'بحيرة اللوتس',
      water: ['#06b6d4', '#0284c7', '#0369a1'],
      bank: ['#22c55e', '#15803d'],
      log: ['#b45309', '#78350f'], pad: ['#4ade80', '#16a34a'],
      ripple: 'rgba(224,242,254,0.34)', snow: false
    },
    {
      name: 'أنهار الجليد',
      water: ['#0284c7', '#1e3a8a', '#0f172a'],
      bank: ['#e0f2fe', '#94a3b8'],
      log: ['#bae6fd', '#38bdf8'], pad: ['#e0f2fe', '#7dd3fc'],
      ripple: 'rgba(255,255,255,0.42)', snow: true
    },
    {
      name: 'شلالات الذهب',
      water: ['#0891b2', '#0f766e', '#134e4a'],
      bank: ['#f59e0b', '#92400e'],
      log: ['#d97706', '#92400e'], pad: ['#fde047', '#ca8a04'],
      ripple: 'rgba(254,240,138,0.34)', snow: false
    }
  ];

  registerGame('river-hop', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 450);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const world = WORLDS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const LANE_H = 44;
    const TOTAL_LANES = 10 + Math.min(8, Math.floor(subLvl * 0.7) + worldIdx * 2);
    const TIME_LIMIT = 34 + TOTAL_LANES * 2;

    // 3 big comfortable jump buttons below canvas (Left, Forward, Right) + swipe on canvas!
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'grid grid-cols-3 gap-2 w-full select-none';
    controls.style.maxWidth = W + 'px';
    controls.innerHTML = `
      <button type="button" data-rh="l" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-black text-[var(--foreground)] flex items-center justify-center gap-1"><span>◀</span><span>يسار</span></button>
      <button type="button" data-rh="u" class="btn-tactile h-12 rounded-xl bg-gradient-to-t from-emerald-600 to-emerald-400 text-white text-sm font-black shadow-md flex items-center justify-center gap-1"><span>⬆</span><span>اقفز</span></button>
      <button type="button" data-rh="r" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-black text-[var(--foreground)] flex items-center justify-center gap-1"><span>يمين</span><span>▶</span></button>
    `;
    wrap.appendChild(controls);

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, lives = 3, timeLeft = TIME_LIMIT, coinsGot = 0, maxLane = 0;
    let shield = false;
    let camLane = 0;

    // Frog state (lane 0 = start bank, lane TOTAL_LANES = golden finish bank!)
    let frog = {
      x: W / 2, lane: 0,
      jumping: false, jt: 0, jDur: 0.19,
      sx: W / 2, sl: 0, tx: W / 2, tl: 0,
      facing: 0
    };
    let lanes = [];
    let coins = [];

    function laneToScreenY(laneFloat) {
      return H - 54 - (laneFloat - camLane) * LANE_H;
    }

    function generateLanes() {
      lanes = [];
      coins = [];
      let s = level * 89 + worldIdx * 37 + 11;
      const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s % 1000) / 1000; };

      for (let i = 0; i <= TOTAL_LANES; i++) {
        if (i === 0 || i === TOTAL_LANES || (i > 2 && i % 6 === 0 && i < TOTAL_LANES - 1)) {
          lanes.push({ idx: i, type: 'bank', items: [] });
          if (i > 0 && i < TOTAL_LANES) {
            coins.push({ lane: i, x: 75 + rand() * (W - 150), got: false, shield: i === 6 && level >= 4 });
          }
          continue;
        }
        const dir = (i % 2 === 0 ? 1 : -1);
        const baseSpd = (36 + subLvl * 3.8 + worldIdx * 12) * (0.82 + rand() * 0.42);
        const kindRoll = rand();
        const items = [];
        if (kindRoll < 0.46) {
          // Floating wooden logs / ice floes (generous width for fun mobile play!)
          const count = 2 + (rand() < 0.45 ? 1 : 0);
          const w = Math.max(76, 114 - worldIdx * 10 - (count === 3 ? 12 : 0));
          const gap = (W + 120) / count;
          for (let k = 0; k < count; k++) {
            items.push({ kind: 'log', x: k * gap + rand() * 22, w, spring: false });
          }
        } else if (kindRoll < 0.80) {
          // Floating Lily Pads (with occasional Super Spring Leaf!)
          const count = 3;
          const gap = (W + 90) / count;
          for (let k = 0; k < count; k++) {
            items.push({ kind: 'pad', x: k * gap + 15, w: 66, spring: (k === 1 && i < TOTAL_LANES - 2 && rand() < 0.35) });
          }
        } else {
          // Mixed Rafts & Crocodile (safe logs + 1 croc with warning eyes!)
          const count = 3;
          const gap = (W + 110) / count;
          for (let k = 0; k < count; k++) {
            const isCroc = (k === 0 && level >= 3);
            items.push({ kind: isCroc ? 'croc' : 'log', x: k * gap, w: isCroc ? 74 : 94, spring: false });
          }
        }
        lanes.push({ idx: i, type: 'river', dir, spd: baseSpd, items });
        if (rand() < 0.58) {
          coins.push({ lane: i, x: 56 + rand() * (W - 112), got: false, shield: false });
        }
      }
    }

    function buildLevel() {
      fx.clear();
      score = 0; lives = 3; timeLeft = TIME_LIMIT; coinsGot = 0; maxLane = 0; shield = false;
      camLane = 0;
      frog = { x: W / 2, lane: 0, jumping: false, jt: 0, jDur: 0.18, sx: W / 2, sl: 0, tx: W / 2, tl: 0, facing: 0 };
      generateLanes();
      api.onScore(0);
      api.onGoal(`${world.name} · اعبر ${TOTAL_LANES} ممرات للنهاية (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function hop(dx, dLane) {
      if (!running || paused || frog.jumping) return;
      const nl = Phys.clamp(frog.lane + dLane, 0, TOTAL_LANES);
      const nx = Phys.clamp(frog.x + dx, 24, W - 24);
      frog.jumping = true; frog.jt = 0; frog.jDur = 0.17;
      frog.sx = frog.x; frog.sl = frog.lane;
      frog.tx = nx; frog.tl = nl;
      frog.facing = dx < 0 ? -0.35 : (dx > 0 ? 0.35 : 0);
      SFX.launch(); haptic(7);
    }

    function findPlatformAt(laneIdx, fxX) {
      const ln = lanes[laneIdx];
      if (!ln || ln.type === 'bank') return { safe: true, bank: true };
      for (const it of ln.items) {
        if (fxX >= it.x - 10 && fxX <= it.x + it.w + 10) {
          if (it.kind === 'croc') return { safe: false, croc: true };
          return { safe: true, item: it, dir: ln.dir, spd: ln.spd };
        }
      }
      return { safe: false };
    }

    function hurtFrog(reason) {
      if (shield) {
        shield = false;
        SFX.shield(); haptic(18);
        fx.ring(frog.x, laneToScreenY(frog.lane), '#38bdf8', 58);
        fx.popup(frog.x, laneToScreenY(frog.lane) - 22, 'الدرع أنقذك!', '#38bdf8', 15);
        // Hop back safely to nearest bank behind
        let safeLane = frog.lane;
        while (safeLane > 0 && lanes[safeLane].type !== 'bank') safeLane--;
        frog.lane = safeLane; frog.x = W / 2; frog.jumping = false;
        return;
      }
      lives--;
      SFX.hit(); haptic(26); fx.shake(9);
      fx.burst(frog.x, laneToScreenY(frog.lane), '#bae6fd', 18, 150);
      fx.popup(frog.x, laneToScreenY(frog.lane) - 18, reason, '#fb7185', 15);
      if (lives <= 0) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({
          title: 'سقطت في النهر! 💦',
          subtitle: `وصلت للممر ${maxLane} من ${TOTAL_LANES}`,
          scoreText: `النقاط: ${score}`,
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
        return;
      }
      // Respawn on nearest safe bank behind
      let safeLane = frog.lane;
      while (safeLane > 0 && lanes[safeLane].type !== 'bank') safeLane--;
      frog.lane = safeLane; frog.x = W / 2; frog.jumping = false;
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      timeLeft = Math.max(0, timeLeft - dt);
      fx.update(dt);

      if (timeLeft <= 0) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({ title: 'انتهى الوقت! ⏳', subtitle: `وصلت للممر ${maxLane} من ${TOTAL_LANES}`, scoreText: `النقاط: ${score}`, buttonText: 'حاول تاني', onAction: buildLevel });
        return;
      }

      // Move all river logs / pads / crocs
      lanes.forEach(ln => {
        if (ln.type !== 'river') return;
        ln.items.forEach(it => {
          it.x += ln.dir * ln.spd * dt;
          if (ln.dir > 0 && it.x > W + 45) it.x = -it.w - 45;
          if (ln.dir < 0 && it.x + it.w < -45) it.x = W + 45;
        });
      });

      if (frog.jumping) {
        frog.jt += dt / frog.jDur;
        const t = Math.min(1, frog.jt);
        frog.x = Phys.lerp(frog.sx, frog.tx, t);
        frog.lane = Phys.lerp(frog.sl, frog.tl, t);
        if (t >= 1) {
          frog.jumping = false;
          frog.lane = Math.round(frog.tl);
          frog.facing = 0;

          if (frog.lane > maxLane) {
            score += (frog.lane - maxLane) * 25;
            maxLane = frog.lane;
            api.onScore(score);
          }

          // Collect coins / shield on landed lane
          coins.forEach(c => {
            if (!c.got && c.lane === frog.lane && Math.abs(c.x - frog.x) < 34) {
              c.got = true;
              if (c.shield) {
                shield = true; score += 40; SFX.shield();
                fx.popup(frog.x, laneToScreenY(frog.lane) - 22, '🛡️ درع مائي!', '#38bdf8', 15);
              } else {
                coinsGot++; score += 45; SFX.combo(2);
                fx.burst(c.x, laneToScreenY(c.lane), '#fde047', 10, 120);
                fx.popup(c.x, laneToScreenY(c.lane) - 16, '+45 ★', '#fde047', 14);
              }
              api.onScore(score);
            }
          });

          // Check Finish Bank!
          if (frog.lane >= TOTAL_LANES) {
            running = false;
            const stars = lives >= 3 ? 3 : (lives === 2 ? 2 : 1);
            score += Math.floor(timeLeft) * 6 + lives * 75;
            api.onScore(score); SFX.win(); api.onLevelComplete(level, score, stars);
            overlay.show({
              title: `بطل النهر! المستوى ${level}`,
              subtitle: `${world.name} · جمعت ${coinsGot} عملات`,
              scoreText: `النقاط: ${score}`,
              stars,
              buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
              onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
              secondaryText: 'إعادة',
              onSecondary: buildLevel
            });
            return;
          }

          // Check platform safety
          const plat = findPlatformAt(frog.lane, frog.x);
          if (!plat.safe) {
            hurtFrog(plat.croc ? 'انتبه للتمساح! 🐊' : 'سقطت في الماء! 💦');
          } else if (plat.item && plat.item.spring) {
            // Super Leaf Spring! Auto-leap +2 lanes forward!
            score += 60; api.onScore(score);
            SFX.combo(3); haptic(14);
            fx.ring(frog.x, laneToScreenY(frog.lane), '#4ade80', 55);
            fx.popup(frog.x, laneToScreenY(frog.lane) - 18, '🍃 قفزة مضاعفة!', '#4ade80', 15);
            hop(0, 2);
          } else {
            fx.ring(frog.x, laneToScreenY(frog.lane), world.ripple, 28);
          }
        }
      } else {
        // Ride moving river platform smoothly
        const plat = findPlatformAt(frog.lane, frog.x);
        if (!plat.safe) {
          hurtFrog('سقطت في الماء! 💦');
        } else if (!plat.bank) {
          frog.x += plat.dir * plat.spd * dt;
          if (frog.x < 10 || frog.x > W - 10) hurtFrog('جرفك التيار! 🌊');
        }
      }

      // Smooth camera follow
      const desiredCam = Math.max(0, Math.min(TOTAL_LANES - 7.5, frog.lane - 2.6));
      camLane += (desiredCam - camLane) * Math.min(1, dt * 6.5);
    }

    function draw() {
      fx.beginShake(ctx);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, world.water[0]); bg.addColorStop(0.55, world.water[1]); bg.addColorStop(1, world.water[2]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      Draw.waterShimmer(ctx, 0, 0, W, H, elapsed, 0.12);

      // Render visible lanes
      lanes.forEach(ln => {
        const cy = laneToScreenY(ln.idx);
        if (cy < -LANE_H || cy > H + LANE_H) return;

        if (ln.type === 'bank') {
          const isFinish = ln.idx === TOTAL_LANES;
          const g = ctx.createLinearGradient(0, cy - LANE_H / 2, 0, cy + LANE_H / 2);
          if (isFinish) { g.addColorStop(0, '#fef08a'); g.addColorStop(1, '#ca8a04'); }
          else { g.addColorStop(0, world.bank[0]); g.addColorStop(1, world.bank[1]); }
          ctx.fillStyle = g;
          ctx.fillRect(0, cy - LANE_H / 2, W, LANE_H);
          ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(0, cy - LANE_H / 2); ctx.lineTo(W, cy - LANE_H / 2); ctx.stroke();
          if (isFinish) {
            Draw.ambientGlow(ctx, W / 2, cy, 90, '#fde047', 0.25);
            [36, 72, W - 72, W - 36].forEach(gx => {
              Draw.glossySphere(ctx, gx, cy, 5.5, '#e0f2fe', '#38bdf8', '#0284c7', false);
            });
            ctx.fillStyle = '#78350f'; ctx.font = '900 13px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('🏁 ضفة الكنز الذهبي 🏁', W / 2, cy);
          } else {
            for (let i = 0; i < 6; i++) {
              const fxX = 28 + i * ((W - 56) / 5);
              ctx.fillStyle = i % 2 === 0 ? '#86efac' : '#fbcfe8';
              ctx.beginPath(); ctx.arc(fxX, cy + ((i % 2) * 8 - 4), 3, 0, Math.PI * 2); ctx.fill();
            }
          }
        } else {
          // Subtle current streaks
          ctx.strokeStyle = world.ripple; ctx.lineWidth = 1.4;
          const rx = ((elapsed * ln.dir * ln.spd * 0.7 + ln.idx * 90) % (W + 80) + (W + 80)) % (W + 80) - 40;
          ctx.beginPath(); ctx.moveTo(rx, cy); ctx.lineTo(rx + 28, cy); ctx.stroke();

          // Draw logs, lily pads, crocs
          ln.items.forEach(it => {
            if (it.kind === 'log') {
              const lg = ctx.createLinearGradient(0, cy - 14, 0, cy + 14);
              lg.addColorStop(0, world.log[0]); lg.addColorStop(1, world.log[1]);
              ctx.fillStyle = lg;
              ctx.beginPath(); ctx.roundRect(it.x, cy - 14, it.w, 28, 12); ctx.fill();
              ctx.strokeStyle = 'rgba(255,220,175,0.28)'; ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.moveTo(it.x + 12, cy - 5); ctx.lineTo(it.x + it.w - 12, cy - 5);
              ctx.moveTo(it.x + 16, cy + 5); ctx.lineTo(it.x + it.w - 14, cy + 5);
              ctx.stroke();
              ctx.fillStyle = 'rgba(254,230,138,0.55)';
              ctx.beginPath(); ctx.ellipse(it.x + 6, cy, 3.5, 9, 0, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.5;
              ctx.beginPath(); ctx.roundRect(it.x, cy - 14, it.w, 28, 12); ctx.stroke();
            } else if (it.kind === 'pad') {
              const px = it.x + it.w / 2;
              const pg = ctx.createRadialGradient(px - 8, cy - 6, 3, px, cy, Math.max(2, it.w / 2));
              pg.addColorStop(0, it.spring ? '#fef08a' : world.pad[0]);
              pg.addColorStop(1, it.spring ? '#16a34a' : world.pad[1]);
              ctx.fillStyle = pg;
              ctx.beginPath(); ctx.ellipse(px, cy, Math.max(2, it.w / 2), 16, 0, 0.25, Math.PI * 2 - 0.25); ctx.lineTo(px, cy); ctx.closePath(); ctx.fill();
              if (it.spring) {
                Draw.ambientGlow(ctx, px, cy, 22, '#fde047', 0.3);
                ctx.fillStyle = '#fef08a'; ctx.font = '900 13px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.fillText('⬆', px, cy + 1);
              } else {
                // Blooming lotus flower accent
                ctx.fillStyle = '#f9a8d4';
                ctx.beginPath(); ctx.ellipse(px - it.w * 0.28, cy - 5, 4.5, 2.5, -0.5, 0, Math.PI * 2); ctx.ellipse(px - it.w * 0.24, cy - 8, 2.5, 4.5, 0.2, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(px - it.w * 0.25, cy - 5, 1.8, 0, Math.PI * 2); ctx.fill();
              }
            } else if (it.kind === 'croc') {
              ctx.fillStyle = '#15803d';
              ctx.beginPath(); ctx.roundRect(it.x, cy - 12, it.w, 24, 11); ctx.fill();
              // Scaly back ridges
              ctx.fillStyle = '#14532d';
              for (let rx = it.x + 14; rx < it.x + it.w - 18; rx += 12) {
                ctx.beginPath(); ctx.ellipse(rx, cy, 4, 7, 0, 0, Math.PI * 2); ctx.fill();
              }
              ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.6;
              ctx.beginPath(); ctx.roundRect(it.x, cy - 12, it.w, 24, 11); ctx.stroke();
              const headX = ln.dir > 0 ? it.x + it.w - 14 : it.x + 14;
              ctx.fillStyle = '#fef08a';
              ctx.beginPath(); ctx.arc(headX, cy - 4, 3.5, 0, Math.PI * 2); ctx.arc(headX, cy + 4, 3.5, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = '#0f172a';
              ctx.beginPath(); ctx.arc(headX, cy - 4, 1.6, 0, Math.PI * 2); ctx.arc(headX, cy + 4, 1.6, 0, Math.PI * 2); ctx.fill();
            }
          });
        }
      });

      // Coins & Shields
      coins.forEach(c => {
        if (c.got) return;
        const cy = laneToScreenY(c.lane);
        if (cy < -20 || cy > H + 20) return;
        const bob = Math.sin(elapsed * 5 + c.lane) * 3;
        if (c.shield) {
          Draw.ambientGlow(ctx, c.x, cy + bob, 19, '#38bdf8', 0.36);
          Draw.glossySphere(ctx, c.x, cy + bob, 11, '#e0f2fe', '#38bdf8', '#0369a1', false);
          ctx.fillStyle = '#fff'; ctx.font = '900 10px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('🛡', c.x, cy + bob + 1);
        } else {
          Draw.ambientGlow(ctx, c.x, cy + bob, 16, '#fbbf24', 0.32);
          Draw.glossySphere(ctx, c.x, cy + bob, 9.5, '#fef08a', '#f59e0b', '#92400e', false);
          ctx.fillStyle = '#78350f'; ctx.font = '900 10px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('★', c.x, cy + bob + 1);
        }
      });

      // Cheerful Explorer Frog with parabolic leap arc & shadow!
      const fy = laneToScreenY(frog.lane);
      const hopArc = frog.jumping ? Math.sin(frog.jt * Math.PI) * 26 : 0;
      const scale = 1 + (hopArc / 26) * 0.28;

      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(frog.x, fy + 10, Math.max(2, 14 * (1 - hopArc * 0.012)), 6, 0, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.translate(frog.x, fy - hopArc);
      ctx.rotate(frog.facing);
      ctx.scale(scale, scale);
      if (shield) {
        Draw.ambientGlow(ctx, 0, 0, 26, '#38bdf8', 0.32);
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.stroke();
      }
      // Legs & plump body
      ctx.fillStyle = '#15803d';
      ctx.beginPath(); ctx.ellipse(-11, 6, 5, 8, 0.4, 0, Math.PI * 2); ctx.ellipse(11, 6, 5, 8, -0.4, 0, Math.PI * 2); ctx.fill();
      Draw.glossySphere(ctx, 0, 0, 14, '#86efac', '#22c55e', '#14532d', false);
      // Golden aviator goggles / eyes with natural blink
      const blink = ((elapsed % 3.6) > 3.46);
      [-6, 6].forEach(ex => {
        ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(ex, -10, 5.5, 0, Math.PI * 2); ctx.fill();
        if (blink) {
          ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(ex - 3, -10); ctx.lineTo(ex + 3, -10); ctx.stroke();
        } else {
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex, -10, 3.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(ex, -11, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      });
      ctx.restore();

      // Top HUD
      const prog = Math.min(1, maxLane / TOTAL_LANES);
      Draw.hudBar(ctx, 12, 8, W - 24, 6, prog, '#22c55e', '#fde047');
      Draw.hudPill(ctx, 10, 17, 94, 19);
      Draw.hudPill(ctx, W - 64, 17, 54, 19);

      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef08a'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`⏱ ${Math.ceil(timeLeft)}ث · ★ ${coinsGot}`, 16, 30);
      ctx.textAlign = 'right'; ctx.fillStyle = '#fb7185';
      ctx.fillText('♥'.repeat(lives) + '♡'.repeat(Math.max(0, 3 - lives)), W - 16, 30);

      fx.draw(ctx, W, H);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    // Swipe or tap on canvas to hop cleanly
    let swX = 0, swY = 0, down = false;
    const onD = e => { if (e.target.closest('button')) return; down = true; swX = e.clientX; swY = e.clientY; };
    const onU = e => {
      if (!down) return; down = false;
      const dx = e.clientX - swX, dy = e.clientY - swY;
      if (Math.hypot(dx, dy) < 22) { hop(0, 1); return; }
      if (Math.abs(dx) > Math.abs(dy)) hop(dx > 0 ? 54 : -54, 0);
      else hop(0, dy < 0 ? 1 : -1);
    };
    const onKD = e => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === ' ') { e.preventDefault(); hop(0, 1); }
      if (e.key === 'ArrowDown' || e.key === 's') hop(0, -1);
      if (e.key === 'ArrowLeft' || e.key === 'a') hop(-54, 0);
      if (e.key === 'ArrowRight' || e.key === 'd') hop(54, 0);
    };

    controls.querySelector('[data-rh="l"]').onclick = () => hop(-54, 0);
    controls.querySelector('[data-rh="u"]').onclick = () => hop(0, 1);
    controls.querySelector('[data-rh="r"]').onclick = () => hop(54, 0);

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointerup', onU); window.addEventListener('pointercancel', onU);
    window.addEventListener('keydown', onKD);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل القفز', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onD); window.removeEventListener('pointerup', onU); window.removeEventListener('pointercancel', onU); window.removeEventListener('keydown', onKD); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
