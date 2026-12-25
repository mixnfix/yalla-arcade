/* =====================================================================
 * GAME 16: قفز السحاب (Cloud Jump) — 30 Levels · 3 Sky Worlds · Jetpack
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    {
      name: 'وادي الغيوم',
      sky: ['#0c4a6e', '#0284c7', '#7dd3fc'],
      plat: ['#ffffff', '#cbd5e1'], movePlat: ['#fde68a', '#f59e0b'],
      grav: 740, jumpV: 505, stars: false
    },
    {
      name: 'جبال الشفق',
      sky: ['#1e1b4b', '#9a3412', '#fbbf24'],
      plat: ['#fef3c7', '#f59e0b'], movePlat: ['#bae6fd', '#0284c7'],
      grav: 740, jumpV: 510, stars: true
    },
    {
      name: 'مدار القمر',
      sky: ['#020617', '#0f172a', '#1e1b4b'],
      plat: ['#e0f2fe', '#38bdf8'], movePlat: ['#fde047', '#ca8a04'],
      grav: 560, jumpV: 465, stars: true
    }
  ];

  registerGame('cloud-jump', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 450);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const world = WORLDS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const TARGET_HEIGHT = 1250 + subLvl * 165 + worldIdx * 420;

    // Comfortable Left / Right thumb buttons below canvas + smooth relative drag
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'grid grid-cols-2 gap-2.5 w-full select-none';
    controls.style.maxWidth = W + 'px';
    controls.innerHTML = `
      <button type="button" data-cj="l" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-sm font-extrabold text-[var(--foreground)]"><span>◀</span><span>يسار</span></button>
      <button type="button" data-cj="r" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] flex items-center justify-center gap-2 text-sm font-extrabold text-[var(--foreground)]"><span>يمين</span><span>▶</span></button>
    `;
    wrap.appendChild(controls);

    const bgStars = Array.from({ length: 34 }, (_, i) => ({
      x: (i * 83 + 17) % W, y: (i * 53 + 11) % H, r: i % 3 === 0 ? 1.8 : 1.1
    }));

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, starsGot = 0, bestAlt = 0;
    let steerL = false, steerR = false;
    const keys = { left: false, right: false };
    let dragging = false, dragX0 = 0, heroX0 = W / 2;

    let hero = null, camY = 0;
    let platforms = [], coins = [], storms = [];

    function generateCourse() {
      platforms = []; coins = []; storms = [];
      let s = level * 113 + worldIdx * 41 + 7;
      const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s % 1000) / 1000; };

      // Solid launch pad at bottom (y = 0 in world altitude, going negative upward!)
      platforms.push({ x: W / 2 - 60, y: 0, w: 120, kind: 'solid', vx: 0, spring: false, rocket: false, broken: false });

      let curY = -58;
      let stepIdx = 0;
      const maxGap = Math.min(82, 56 + subLvl * 1.8 + worldIdx * 6);

      while (-curY < TARGET_HEIGHT + 60) {
        stepIdx++;
        const pw = Math.max(58, 78 - worldIdx * 6);
        const px = 16 + rand() * (W - pw - 32);
        let kind = 'solid';
        const r = rand();
        if (level >= 3 && r < 0.22 + worldIdx * 0.08) kind = 'moving';
        else if (level >= 6 && r < 0.34 + worldIdx * 0.06) kind = 'fragile';

        const spring = kind !== 'fragile' && stepIdx % 5 === 0;
        const rocket = kind === 'solid' && !spring && stepIdx % 11 === 0;

        platforms.push({
          x: px, y: curY, w: pw, kind,
          vx: kind === 'moving' ? (rand() < 0.5 ? 1 : -1) * (46 + subLvl * 4 + worldIdx * 16) : 0,
          spring, rocket, broken: false
        });

        if (rand() < 0.45) {
          coins.push({ x: px + pw / 2, y: curY - 34, got: false });
        }
        if (level >= 5 && stepIdx > 4 && stepIdx % 9 === 0 && -curY < TARGET_HEIGHT - 120) {
          storms.push({
            x: 50 + rand() * (W - 100), y: curY - 46,
            vx: (rand() < 0.5 ? 1 : -1) * (35 + worldIdx * 14), r: 17, alive: true
          });
        }
        curY -= (46 + rand() * (maxGap - 46));
      }
    }

    function buildLevel() {
      fx.clear();
      score = 0; starsGot = 0; bestAlt = 0; elapsed = 0;
      hero = { x: W / 2, y: -22, vx: 0, vy: -world.jumpV, r: 14, jetT: 0, squash: 0 };
      camY = -H + 80;
      generateCourse();
      api.onScore(0);
      api.onGoal(`${world.name} · اصعد لارتفاع ${TARGET_HEIGHT}م (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);
      if (hero.squash > 0) hero.squash = Math.max(0, hero.squash - dt * 5);

      // Horizontal movement (smooth & responsive)
      const l = keys.left || steerL, r = keys.right || steerR;
      if (l && !r) hero.vx += (-265 - hero.vx) * Math.min(1, dt * 12);
      else if (r && !l) hero.vx += (265 - hero.vx) * Math.min(1, dt * 12);
      else if (!dragging) hero.vx *= Math.pow(0.06, dt);

      hero.x += hero.vx * dt;
      // Classic wrap-around edges
      if (hero.x < -14) hero.x = W + 14;
      if (hero.x > W + 14) hero.x = -14;

      // Jetpack Sky Rocket boost!
      if (hero.jetT > 0) {
        hero.jetT = Math.max(0, hero.jetT - dt);
        hero.vy = -660;
        if (Math.random() < 0.6) fx.burst(hero.x, hero.y - camY + 14, '#fb923c', 2, 70, 60);
      } else {
        hero.vy += world.grav * dt;
      }

      const prevY = hero.y;
      hero.y += hero.vy * dt;

      // Move gliding clouds & storm clouds
      platforms.forEach(p => {
        if (p.vx) {
          p.x += p.vx * dt;
          if (p.x < 10 || p.x + p.w > W - 10) p.vx *= -1;
        }
      });
      storms.forEach(st => {
        if (!st.alive) return;
        st.x += st.vx * dt;
        if (st.x < 28 || st.x > W - 28) st.vx *= -1;
      });

      // Platform landing check while falling
      if (hero.vy > 0) {
        for (const p of platforms) {
          if (p.broken) continue;
          if (hero.x + 10 >= p.x && hero.x - 10 <= p.x + p.w &&
              prevY + hero.r <= p.y + 8 && hero.y + hero.r >= p.y - 4) {
            hero.y = p.y - hero.r;
            hero.squash = 1.0;
            if (p.rocket) {
              p.rocket = false;
              hero.jetT = 1.65;
              score += 120; api.onScore(score);
              SFX.launch(); haptic(18);
              fx.ring(hero.x, hero.y - camY, '#fb923c', 68);
              fx.popup(hero.x, hero.y - camY - 18, '🚀 صاروخ السماء!', '#fde047', 16);
            } else if (p.spring) {
              hero.vy = -world.jumpV * 1.56;
              score += 45; api.onScore(score);
              SFX.combo(3); haptic(14);
              fx.ring(hero.x, hero.y - camY + 10, '#fde047', 54);
              fx.burst(hero.x, hero.y - camY + 10, '#fef08a', 12, 140);
              fx.popup(hero.x, hero.y - camY - 14, '⬆ قفزة خارقة!', '#fde047', 14);
            } else {
              hero.vy = -world.jumpV;
              SFX.tap(); haptic(5);
              fx.burst(hero.x, hero.y - camY + 12, '#ffffff', 5, 70);
            }
            if (p.kind === 'fragile') {
              p.broken = true;
              SFX.wood();
              fx.burst(p.x + p.w / 2, p.y - camY, '#bae6fd', 10, 120);
            }
            break;
          }
        }
      }

      // Collect stars
      coins.forEach(c => {
        if (!c.got && Phys.dist(hero.x, hero.y, c.x, c.y) < 26) {
          c.got = true; starsGot++; score += 35;
          api.onScore(score);
          SFX.combo(2); haptic(7);
          fx.burst(c.x, c.y - camY, '#fde047', 10, 120);
          fx.popup(c.x, c.y - camY - 12, '+35 ★', '#fde047', 13);
        }
      });

      // Storm cloud interaction (bouncing on top defeats it! hitting from below knocks back gently)
      for (const st of storms) {
        if (!st.alive) continue;
        if (Phys.dist(hero.x, hero.y, st.x, st.y) < st.r + hero.r) {
          if (hero.jetT > 0 || hero.vy > 0) {
            st.alive = false;
            if (hero.jetT <= 0) hero.vy = -world.jumpV * 1.15;
            score += 75; api.onScore(score);
            SFX.explode(); haptic(14);
            fx.burst(st.x, st.y - camY, '#94a3b8', 16, 150);
            fx.popup(st.x, st.y - camY - 14, '+75 💥', '#fde047', 15);
          } else {
            st.alive = false;
            hero.vy = 140;
            SFX.hit(); haptic(18); fx.shake(7);
            fx.popup(hero.x, hero.y - camY - 14, '⚡ صعقة سحابة!', '#fb7185', 14);
          }
        }
      }

      // Altitude & camera scroll (camera only scrolls upward!)
      const alt = Math.max(0, Math.floor(-hero.y));
      if (alt > bestAlt) {
        score += Math.floor((alt - bestAlt) * 0.25);
        bestAlt = alt;
        api.onScore(score);
      }
      const targetCam = hero.y - H * 0.44;
      if (targetCam < camY) camY = targetCam;

      // Victory: Reached Target Altitude!
      if (bestAlt >= TARGET_HEIGHT) {
        running = false;
        const stars = starsGot >= 6 ? 3 : (starsGot >= 3 ? 2 : 1);
        score += 180; api.onScore(score);
        SFX.win(); api.onLevelComplete(level, score, stars);
        overlay.show({
          title: `بطل السحاب! المستوى ${level}`,
          subtitle: `${world.name} · وصلت لارتفاع ${TARGET_HEIGHT}م`,
          scoreText: `النقاط: ${score}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
        return;
      }

      // Fell below bottom of camera
      if (hero.y - camY > H + 34) {
        running = false; SFX.gameover(); api.onGameOver(score);
        overlay.show({
          title: 'سقطت من السحاب! ☁️',
          subtitle: `وصلت لارتفاع ${bestAlt}م من ${TARGET_HEIGHT}م`,
          scoreText: `النقاط: ${score}`,
          buttonText: 'حاول تاني',
          onAction: buildLevel
        });
      }
    }

    function draw() {
      fx.beginShake(ctx);
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, world.sky[0]); bg.addColorStop(0.55, world.sky[1]); bg.addColorStop(1, world.sky[2]);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(255,255,255,0.06)', 3);

      if (world.stars) {
        bgStars.forEach(s => {
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
          ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        });
      }

      // Finish Altitude Line
      const finY = -TARGET_HEIGHT - camY;
      if (finY > -40 && finY < H + 40) {
        Draw.ambientGlow(ctx, W / 2, finY, 90, '#fde047', 0.25);
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(0, finY); ctx.lineTo(W, finY); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#fde047'; ctx.font = '900 13px Tajawal, system-ui'; ctx.textAlign = 'center';
        ctx.fillText('🏁 قمة السحاب الذهبية 🏁', W / 2, finY - 8);
      }

      // Cloud Platforms (fluffy multi-puff silhouettes)
      platforms.forEach(p => {
        if (p.broken) return;
        const sy = p.y - camY;
        if (sy < -30 || sy > H + 30) return;

        if (p.kind === 'fragile') {
          ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
          ctx.beginPath(); ctx.roundRect(p.x, sy, p.w, 12, 6); ctx.fill();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
        } else {
          const cols = p.kind === 'moving' ? world.movePlat : world.plat;
          // Fluffy overlapping cloud puffs along the top
          ctx.fillStyle = cols[0];
          ctx.beginPath();
          ctx.arc(p.x + p.w * 0.22, sy + 2, 9, 0, Math.PI * 2);
          ctx.arc(p.x + p.w * 0.5, sy - 2, 11.5, 0, Math.PI * 2);
          ctx.arc(p.x + p.w * 0.78, sy + 2, 9, 0, Math.PI * 2);
          ctx.fill();
          const g = ctx.createLinearGradient(p.x, sy, p.x, sy + 14);
          g.addColorStop(0, cols[0]); g.addColorStop(1, cols[1]);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.roundRect(p.x, sy, p.w, 14, 7); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(p.x + 8, sy + 2); ctx.lineTo(p.x + p.w - 8, sy + 2); ctx.stroke();
        }
        if (p.spring) {
          Draw.ambientGlow(ctx, p.x + p.w / 2, sy - 4, 16, '#f59e0b', 0.35);
          ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.roundRect(p.x + p.w / 2 - 11, sy - 7, 22, 7, 3); ctx.fill();
          ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.5; ctx.stroke();
        }
        if (p.rocket) {
          ctx.font = '900 16px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('🚀', p.x + p.w / 2, sy - 11);
        }
      });

      // Golden Stars
      coins.forEach(c => {
        if (c.got) return;
        const sy = c.y - camY;
        if (sy < -20 || sy > H + 20) return;
        Draw.ambientGlow(ctx, c.x, sy, 18, '#fde047', 0.32);
        Draw.glossySphere(ctx, c.x, sy, 9, '#fef08a', '#f59e0b', '#92400e', false);
        ctx.fillStyle = '#78350f'; ctx.font = '900 10px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★', c.x, sy + 1);
      });

      // Grumpy Storm Clouds with crackling aura & eyebrows
      storms.forEach(st => {
        if (!st.alive) return;
        const sy = st.y - camY;
        if (sy < -30 || sy > H + 30) return;
        Draw.ambientGlow(ctx, st.x, sy, 28, '#fde047', 0.16 + Math.abs(Math.sin(elapsed * 8)) * 0.18);
        ctx.fillStyle = '#334155';
        ctx.beginPath(); ctx.arc(st.x, sy, 15, 0, Math.PI * 2); ctx.arc(st.x - 12, sy + 4, 11, 0, Math.PI * 2); ctx.arc(st.x + 12, sy + 4, 11, 0, Math.PI * 2); ctx.fill();
        // Grumpy angled eyebrows
        ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(st.x - 9, sy - 7); ctx.lineTo(st.x - 2, sy - 4); ctx.moveTo(st.x + 9, sy - 7); ctx.lineTo(st.x + 2, sy - 4); ctx.stroke();
        ctx.fillStyle = '#fde047'; ctx.font = '900 13px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('⚡', st.x, sy + 4);
      });

      // Cute Sky-Jumper Hero with waving scarf & blinking eyes
      const hy = hero.y - camY;
      ctx.save();
      ctx.translate(hero.x, hy);
      ctx.scale(1 + hero.squash * 0.22, 1 - hero.squash * 0.18);
      if (hero.jetT > 0) {
        Draw.ambientGlow(ctx, 0, 20, 28, '#f97316', 0.5);
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(8, 12); ctx.lineTo(0, 32 + Math.random() * 10); ctx.closePath(); ctx.fill();
      }
      // Animated waving red scarf
      const wave = Math.sin(elapsed * 12) * 5;
      ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, 6); ctx.quadraticCurveTo(-18, 8 + wave, -24, 14 - wave * 0.5); ctx.stroke();
      Draw.glossySphere(ctx, 0, 0, hero.r, '#7dd3fc', '#0284c7', '#0c4a6e', false);
      // Red/Gold Aviator Cap
      ctx.fillStyle = '#e11d48';
      ctx.beginPath(); ctx.arc(0, -3, hero.r, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2; ctx.stroke();
      // Expressive blinking eyes
      Draw.cuteEyes(ctx, 0, -1, 4.5, 2.2, Phys.clamp(hero.vx / 220, -1.2, 1.2), 0, elapsed, true);
      ctx.restore();

      // Top HUD
      const prog = Math.min(1, bestAlt / TARGET_HEIGHT);
      Draw.hudBar(ctx, 12, 8, W - 24, 6, prog, '#0ea5e9', '#fde047');
      Draw.hudPill(ctx, 10, 17, 118, 19);
      Draw.hudPill(ctx, W - 52, 17, 42, 19);

      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef08a'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`الارتفاع: ${bestAlt}/${TARGET_HEIGHT}م`, 16, 30);
      ctx.textAlign = 'right';
      ctx.fillText(`★ ${starsGot}`, W - 16, 30);

      fx.draw(ctx, W, H);
      fx.endShake(ctx);
    }

    function loop(ts) {
      if (!running || paused) return;
      const dt = Math.min(0.04, (ts - lastTs) / 1000); lastTs = ts;
      update(dt);
      if (running) { draw(); raf = requestAnimationFrame(loop); }
    }

    function mapX(cx) { const r = canvas.getBoundingClientRect(); return ((cx - r.left) / r.width) * W; }
    const onD = e => { if (e.target.closest('button')) return; dragging = true; dragX0 = mapX(e.clientX); heroX0 = hero.x; };
    const onM = e => {
      if (!dragging) return;
      const target = heroX0 + (mapX(e.clientX) - dragX0) * 1.1;
      hero.vx = Phys.clamp((target - hero.x) * 14, -300, 300);
    };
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
    bind('[data-cj="l"]', v => { steerL = v; });
    bind('[data-cj="r"]', v => { steerR = v; });

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU); window.addEventListener('pointercancel', onU);
    window.addEventListener('keydown', onKD);
    window.addEventListener('keyup', onKU);
    buildLevel();

    return {
      restart: buildLevel,
      pause() { paused = true; cancelAnimationFrame(raf); overlay.show({ title: 'إيقاف مؤقت', buttonText: 'كمّل القفز', onAction: () => this.resume() }); },
      resume() { paused = false; api.onPauseChange(false); overlay.hide(); lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); },
      onThemeChange: draw,
      destroy() { running = false; cancelAnimationFrame(raf); frame.removeEventListener('pointerdown', onD); window.removeEventListener('pointermove', onM); window.removeEventListener('pointerup', onU); window.removeEventListener('pointercancel', onU); window.removeEventListener('keydown', onKD); window.removeEventListener('keyup', onKU); }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
