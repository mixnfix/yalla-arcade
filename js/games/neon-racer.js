/* =====================================================================
 * GAME 19: سباق النيون (Neon Racer) — 30 Levels · 3 Highways · Nitro & Shield
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const HIGHWAYS = [
    {
      name: 'طريق الساحل المشمس',
      sideL: '#0284c7', sideR: '#16a34a', road: '#334155', edge: '#f8fafc', dash: '#fde047',
      tree: '#15803d', lamp: false
    },
    {
      name: 'طريق الصحراء الذهبي',
      sideL: '#d97706', sideR: '#b45309', road: '#292524', edge: '#fef08a', dash: '#fb923c',
      tree: '#78350f', lamp: false
    },
    {
      name: 'الطريق السريع الليلي',
      sideL: '#090d1a', sideR: '#0f172a', road: '#1e293b', edge: '#38bdf8', dash: '#facc15',
      tree: '#1e293b', lamp: true
    }
  ];

  const RIVAL_COLS = [
    ['#38bdf8', '#0284c7'], ['#4ade80', '#16a34a'], ['#facc15', '#ca8a04'],
    ['#c084fc', '#7c3aed'], ['#fb923c', '#c2410c']
  ];

  registerGame('neon-racer', function (container, api, level) {
    const { W, H, wrap, frame, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 450);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const hw = HIGHWAYS[worldIdx];
    const subLvl = ((level - 1) % 10) + 1;

    const ROAD_L = Math.round(W * 0.14);
    const ROAD_W = Math.round(W * 0.72);
    const ROAD_R = ROAD_L + ROAD_W;
    const LANES = 4;
    const LANE_W = ROAD_W / LANES;

    const TARGET_DIST = 1150 + subLvl * 140 + worldIdx * 360;
    const BASE_SPD = Math.min(365, 215 + subLvl * 10 + worldIdx * 34);

    // Steering + Nitro button bar below canvas
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'grid grid-cols-3 gap-2 w-full select-none';
    controls.style.maxWidth = W + 'px';
    wrap.appendChild(controls);

    let raf = 0, running = true, paused = false, lastTs = 0, elapsed = 0;
    let score = 0, dist = 0, lives = 3, invuln = 0, shield = 0, nitro = 35, nitroT = 0;
    let roadOff = 0, coinsGot = 0;
    let steerL = false, steerR = false;
    const keys = { left: false, right: false };
    let dragging = false, dragX0 = 0, carX0 = W / 2, targetX = W / 2;

    const player = { x: W / 2, y: H - 72, vx: 0, w: 28, h: 48 };
    let rivals = [], pickups = [];
    let spawnT = 0.7, pickT = 1.2;

    function laneCenter(l) { return ROAD_L + (l + 0.5) * LANE_W; }

    controls.innerHTML = `
      <button type="button" data-nr="l" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-black text-[var(--foreground)] flex items-center justify-center gap-1"><span>◀</span><span>يسار</span></button>
      <button type="button" data-nr="n" class="btn-tactile h-12 rounded-xl border text-xs font-black flex items-center justify-center gap-1"></button>
      <button type="button" data-nr="r" class="btn-tactile h-12 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm font-black text-[var(--foreground)] flex items-center justify-center gap-1"><span>يمين</span><span>▶</span></button>
    `;
    const nitroBtn = controls.querySelector('[data-nr="n"]');
    const bindHold = (sel, fn) => {
      const b = controls.querySelector(sel);
      b.addEventListener('pointerdown', e => { e.preventDefault(); fn(true); haptic(6); });
      b.addEventListener('pointerup', () => fn(false));
      b.addEventListener('pointerleave', () => fn(false));
      b.addEventListener('pointercancel', () => fn(false));
    };
    bindHold('[data-nr="l"]', v => { steerL = v; });
    bindHold('[data-nr="r"]', v => { steerR = v; });
    nitroBtn.onclick = activateNitro;

    function renderControls() {
      const ready = nitro >= 100 && nitroT <= 0;
      nitroBtn.disabled = !ready;
      nitroBtn.className = `btn-tactile h-12 rounded-xl border text-xs font-black flex items-center justify-center gap-1 ${
        nitroT > 0 ? 'bg-sky-500 text-white border-sky-300' : (ready ? 'bg-gradient-to-l from-amber-500 to-orange-500 text-white border-amber-300 shadow-md' : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] opacity-60')
      }`;
      nitroBtn.textContent = nitroT > 0 ? `🔥 نيترو ${Math.ceil(nitroT)}ث` : `🔥 نيترو ${Math.floor(nitro)}%`;
    }

    function activateNitro() {
      if (!running || paused || nitro < 100 || nitroT > 0) return;
      nitro = 0; nitroT = 4.2;
      SFX.launch(); haptic(18); fx.shake(6);
      fx.ring(player.x, player.y, '#38bdf8', 72);
      fx.popup(player.x, player.y - 28, '🔥 نيترو خارق!', '#38bdf8', 17);
      renderControls();
    }

    function buildLevel() {
      fx.clear();
      score = 0; dist = 0; lives = 3; invuln = 0; shield = 0; nitro = 40; nitroT = 0;
      coinsGot = 0; roadOff = 0; elapsed = 0;
      player.x = W / 2; player.vx = 0; targetX = W / 2;
      rivals = []; pickups = [];
      spawnT = 0.65; pickT = 1.1;
      renderControls();
      api.onScore(0);
      api.onGoal(`${hw.name} · اقطع ${TARGET_DIST}م لخط النهاية (${level}/30)`);
      running = true; paused = false; overlay.hide();
      lastTs = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
    }

    function update(dt) {
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);
      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (shield > 0) shield = Math.max(0, shield - dt);

      const prevNitroPct = Math.floor(nitro / 10);
      const prevNitroSec = Math.ceil(nitroT);
      if (nitroT > 0) {
        nitroT = Math.max(0, nitroT - dt);
      } else {
        nitro = Math.min(100, nitro + dt * 5.5);
      }
      if (Math.floor(nitro / 10) !== prevNitroPct || Math.ceil(nitroT) !== prevNitroSec) renderControls();

      const curSpd = nitroT > 0 ? BASE_SPD * 1.62 : BASE_SPD;
      roadOff = (roadOff + curSpd * dt) % 48;
      dist += (curSpd * dt) * 0.22;
      score += dt * (nitroT > 0 ? 35 : 16);

      // Smooth responsive steering clamped inside asphalt
      const l = keys.left || steerL, r = keys.right || steerR;
      if (l && !r) targetX = player.x - 285 * dt;
      else if (r && !l) targetX = player.x + 285 * dt;
      const minX = ROAD_L + 18, maxX = ROAD_R - 18;
      targetX = Phys.clamp(targetX, minX, maxX);
      const desVx = Phys.clamp((targetX - player.x) * 8.5, -260, 260);
      player.vx += (desVx - player.vx) * Math.min(1, dt * 12);
      player.x = Phys.clamp(player.x + player.vx * dt, minX, maxX);

      // Spawn rival traffic (always leaving at least 1 clear lane in any horizontal band!)
      spawnT -= dt;
      if (spawnT <= 0) {
        const occupied = new Set(rivals.filter(c => c.y < 110).map(c => c.lane));
        if (occupied.size < LANES - 1) {
          const openLanes = [0, 1, 2, 3].filter(ln => !occupied.has(ln));
          const ln = openLanes[Math.floor(Math.random() * openLanes.length)];
          const isTruck = Math.random() < 0.22;
          rivals.push({
            lane: ln, x: laneCenter(ln), y: -44,
            w: isTruck ? 30 : 26, h: isTruck ? 58 : 44,
            spd: (isTruck ? 0.55 : 0.62 + Math.random() * 0.16) * BASE_SPD,
            col: RIVAL_COLS[Math.floor(Math.random() * RIVAL_COLS.length)],
            truck: isTruck, near: false, smashed: false, vx: 0
          });
        }
        spawnT = Math.max(0.46, 1.04 - subLvl * 0.038 - worldIdx * 0.1);
      }

      // Spawn golden coins & shields
      pickT -= dt;
      if (pickT <= 0) {
        const ln = Math.floor(Math.random() * LANES);
        const type = Math.random() < 0.18 ? 'shield' : 'coin';
        pickups.push({ x: laneCenter(ln), y: -18, r: 11, type });
        pickT = 0.85 + Math.random() * 0.65;
      }

      // Update rival cars & check collisions / near-misses
      for (let i = rivals.length - 1; i >= 0; i--) {
        const c = rivals[i];
        if (c.smashed) {
          c.x += c.vx * dt; c.y -= 180 * dt;
          if (c.y < -60 || c.x < -50 || c.x > W + 50) rivals.splice(i, 1);
          continue;
        }
        c.y += (curSpd - c.spd * 0.48) * dt;
        const hitX = Math.abs(c.x - player.x) < (c.w + player.w) * 0.44;
        const hitY = Math.abs(c.y - player.y) < (c.h + player.h) * 0.44;
        if (hitX && hitY) {
          if (nitroT > 0) {
            c.smashed = true; c.vx = c.x >= player.x ? 260 : -260;
            score += 65; SFX.explode(); haptic(14); fx.shake(5);
            fx.burst(c.x, c.y, '#38bdf8', 14, 160);
            fx.popup(c.x, c.y - 14, '💥 تحطيم +65!', '#38bdf8', 15);
            continue;
          } else if (shield > 0) {
            shield = 0; c.smashed = true; c.vx = c.x >= player.x ? 220 : -220;
            SFX.shield(); haptic(14);
            fx.ring(player.x, player.y, '#38bdf8', 56);
            fx.popup(player.x, player.y - 24, 'الدرع حماك!', '#38bdf8', 15);
            continue;
          } else if (invuln <= 0) {
            lives--; invuln = 1.5;
            c.smashed = true; c.vx = c.x >= player.x ? 200 : -200;
            SFX.hit(); haptic(28); fx.shake(10); fx.flash(0.22);
            fx.burst(player.x, player.y, '#fb7185', 18, 170);
            if (lives <= 0) {
              running = false; SFX.gameover(); api.onGameOver(Math.floor(score));
              overlay.show({
                title: 'تحطمت السيارة!',
                subtitle: `قطعت ${Math.floor(dist)}م من ${TARGET_DIST}م`,
                scoreText: `النقاط: ${Math.floor(score)}`,
                buttonText: 'حاول تاني',
                onAction: buildLevel
              });
              return;
            }
            continue;
          }
        } else if (!c.near && c.y > player.y + 18 && Math.abs(c.x - player.x) < 52) {
          c.near = true; score += 40; nitro = Math.min(100, nitro + 18);
          SFX.combo(2);
          fx.popup(player.x, player.y - 24, '⚡ تجاوز خطير +40!', '#fde047', 14);
          renderControls();
        }
        if (c.y > H + 60) rivals.splice(i, 1);
      }

      // Collect coins & shields
      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.y += curSpd * 0.72 * dt;
        if (Phys.dist(p.x, p.y, player.x, player.y) < 28) {
          if (p.type === 'shield') {
            shield = 7.0; score += 40; SFX.shield();
            fx.popup(p.x, p.y, '🛡️ درع السيارة!', '#38bdf8', 15);
          } else {
            coinsGot++; score += 30; nitro = Math.min(100, nitro + 12);
            SFX.combo(1);
            fx.burst(p.x, p.y, '#fde047', 8, 110);
            fx.popup(p.x, p.y - 10, '+30 ★', '#fde047', 13);
          }
          renderControls();
          pickups.splice(i, 1); continue;
        }
        if (p.y > H + 24) pickups.splice(i, 1);
      }

      api.onScore(Math.floor(score));
      if (dist >= TARGET_DIST) {
        running = false;
        const stars = lives >= 3 ? 3 : (lives === 2 ? 2 : 1);
        const total = Math.floor(score) + lives * 90;
        api.onScore(total); SFX.win(); api.onLevelComplete(level, total, stars);
        overlay.show({
          title: `بطل السباق! المستوى ${level}`,
          subtitle: `${hw.name} · جمعت ${coinsGot} عملة`,
          scoreText: `النقاط: ${total}`,
          stars,
          buttonText: level < 30 ? 'المستوى التالي' : 'إعادة المستوى',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : buildLevel(),
          secondaryText: 'إعادة',
          onSecondary: buildLevel
        });
      }
    }

    function drawCar(x, y, w, h, cols, tilt, isPlayer) {
      ctx.save();
      ctx.translate(x, y); ctx.rotate(tilt);
      // Headlight beam cones
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const hg = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 - 48);
      hg.addColorStop(0, isPlayer ? 'rgba(254,249,195,0.28)' : 'rgba(254,249,195,0.16)');
      hg.addColorStop(1, 'rgba(254,249,195,0)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.moveTo(-w * 0.36, -h / 2); ctx.lineTo(-w * 0.65, -h / 2 - 48); ctx.lineTo(-w * 0.05, -h / 2 - 48); ctx.lineTo(-w * 0.16, -h / 2); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w * 0.36, -h / 2); ctx.lineTo(w * 0.65, -h / 2 - 48); ctx.lineTo(w * 0.05, -h / 2 - 48); ctx.lineTo(w * 0.16, -h / 2); ctx.closePath(); ctx.fill();
      ctx.restore();
      // Drop shadow
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath(); ctx.roundRect(-w / 2 + 3, -h / 2 + 4, w, h, 7); ctx.fill();
      // Tires
      ctx.fillStyle = '#090d14';
      ctx.fillRect(-w / 2 - 2, -h * 0.34, 4, 10); ctx.fillRect(w / 2 - 2, -h * 0.34, 4, 10);
      ctx.fillRect(-w / 2 - 2, h * 0.16, 4, 10); ctx.fillRect(w / 2 - 2, h * 0.16, 4, 10);
      // Glossy chassis
      const cg = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
      cg.addColorStop(0, cols[1]); cg.addColorStop(0.5, cols[0]); cg.addColorStop(1, cols[1]);
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 8); ctx.fill();
      if (isPlayer) {
        // Golden racing stripe
        ctx.fillStyle = '#fde047'; ctx.fillRect(-3, -h / 2 + 2, 6, h - 4);
        // Rear aerodynamic spoiler
        ctx.fillStyle = '#881337';
        ctx.beginPath(); ctx.roundRect(-w / 2 - 1, h / 2 - 7, w + 2, 5, 2); ctx.fill();
        ctx.fillStyle = '#fde047'; ctx.fillRect(-w / 2 + 2, h / 2 - 6, w - 4, 1.5);
        // Nitro exhaust flames
        if (nitroT > 0) {
          Draw.ambientGlow(ctx, 0, h / 2 + 12, 26, '#38bdf8', 0.45);
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath(); ctx.moveTo(-7, h / 2); ctx.lineTo(-2, h / 2); ctx.lineTo(-4.5, h / 2 + 18 + Math.random() * 8); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(2, h / 2); ctx.lineTo(7, h / 2); ctx.lineTo(4.5, h / 2 + 18 + Math.random() * 8); ctx.closePath(); ctx.fill();
        }
      }
      // Windshield + diagonal reflection streak
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.roundRect(-w * 0.35, -h * 0.18, w * 0.7, h * 0.24, 3); ctx.fill();
      ctx.fillStyle = 'rgba(224,242,254,0.34)';
      ctx.beginPath(); ctx.moveTo(-w * 0.24, -h * 0.16); ctx.lineTo(-w * 0.06, -h * 0.16); ctx.lineTo(-w * 0.18, h * 0.05); ctx.lineTo(-w * 0.32, h * 0.05); ctx.closePath(); ctx.fill();
      // Glowing red taillights
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(-w * 0.38, h / 2 - 2.5, 6, 2.5); ctx.fillRect(w * 0.38 - 6, h / 2 - 2.5, 6, 2.5);
      // Headlights
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(-w * 0.36, -h / 2, 5, 3); ctx.fillRect(w * 0.36 - 5, -h / 2, 5, 3);
      ctx.restore();
    }

    function draw() {
      fx.beginShake(ctx);
      // Scenic sides (Ocean/Palm or Desert or Night City)
      ctx.fillStyle = hw.sideL; ctx.fillRect(0, 0, ROAD_L, H);
      ctx.fillStyle = hw.sideR; ctx.fillRect(ROAD_R, 0, W - ROAD_R, H);
      if (worldIdx === 0) {
        Draw.waterShimmer(ctx, 0, 0, ROAD_L, H, elapsed, 0.18);
      }

      // Scrolling roadside scenery markers (palms/lamps)
      for (let y = (roadOff * 2) - 96; y < H + 48; y += 96) {
        if (hw.lamp) {
          Draw.ambientGlow(ctx, ROAD_L - 12, y, 28, '#fde047', 0.36);
          Draw.ambientGlow(ctx, ROAD_R + 12, y, 28, '#fde047', 0.36);
          ctx.fillStyle = '#fef08a';
          ctx.beginPath(); ctx.arc(ROAD_L - 12, y, 4, 0, Math.PI * 2); ctx.arc(ROAD_R + 12, y, 4, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath(); ctx.arc(ROAD_R + 22, y + 3, 14, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = hw.tree;
          ctx.beginPath(); ctx.arc(ROAD_R + 20, y, 14, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.beginPath(); ctx.arc(ROAD_R + 16, y - 4, 6, 0, Math.PI * 2); ctx.fill();
          if (worldIdx === 1) { ctx.fillStyle = hw.tree; ctx.beginPath(); ctx.arc(ROAD_L - 20, y + 48, 12, 0, Math.PI * 2); ctx.fill(); }
        }
      }

      // Asphalt highway
      ctx.fillStyle = hw.road; ctx.fillRect(ROAD_L, 0, ROAD_W, H);
      // Night neon highway subtle grid lines
      if (hw.lamp) {
        ctx.strokeStyle = 'rgba(56,189,248,0.07)'; ctx.lineWidth = 1;
        for (let gy = (roadOff * 1.5) % 48 - 48; gy < H; gy += 48) {
          ctx.beginPath(); ctx.moveTo(ROAD_L, gy); ctx.lineTo(ROAD_R, gy); ctx.stroke();
        }
      }
      // Red/white racing curb rumble strips
      const curbH = 22;
      const curbOff = (roadOff * 2) % (curbH * 2);
      for (let cy = curbOff - curbH * 2; cy < H + curbH; cy += curbH) {
        const isRed = Math.floor((cy - curbOff) / curbH) % 2 === 0;
        ctx.fillStyle = isRed ? '#ef4444' : '#f8fafc';
        ctx.fillRect(ROAD_L, cy, 5, curbH);
        ctx.fillRect(ROAD_R - 5, cy, 5, curbH);
      }

      // Scrolling lane dashes
      ctx.strokeStyle = hw.dash; ctx.lineWidth = 2.5; ctx.setLineDash([22, 26]);
      ctx.lineDashOffset = -roadOff;
      for (let ln = 1; ln < LANES; ln++) {
        const lx = ROAD_L + ln * LANE_W;
        ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, H); ctx.stroke();
      }
      ctx.setLineDash([]);

      // Pickups
      pickups.forEach(p => {
        if (p.type === 'shield') {
          Draw.ambientGlow(ctx, p.x, p.y, 19, '#38bdf8', 0.35);
          Draw.glossySphere(ctx, p.x, p.y, 11, '#e0f2fe', '#38bdf8', '#0369a1', false);
          ctx.fillStyle = '#fff'; ctx.font = '900 10px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('🛡', p.x, p.y + 1);
        } else {
          Draw.ambientGlow(ctx, p.x, p.y, 16, '#fbbf24', 0.32);
          Draw.glossySphere(ctx, p.x, p.y, 9.5, '#fef08a', '#f59e0b', '#92400e', false);
          ctx.fillStyle = '#78350f'; ctx.font = '900 10px Tajawal, system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('★', p.x, p.y + 1);
        }
      });

      // Rival cars
      rivals.forEach(c => drawCar(c.x, c.y, c.w, c.h, c.col, c.smashed ? 0.5 : 0, false));

      // Player supercar
      if (!(invuln > 0 && Math.floor(elapsed * 16) % 2 === 1)) {
        drawCar(player.x, player.y, player.w, player.h, ['#f43f5e', '#9f1239'], Phys.clamp(player.vx / 700, -0.22, 0.22), true);
        if (shield > 0 || nitroT > 0) {
          Draw.ambientGlow(ctx, player.x, player.y, 38, nitroT > 0 ? '#fde047' : '#38bdf8', 0.24);
          ctx.strokeStyle = nitroT > 0 ? '#fde047' : '#38bdf8'; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(player.x, player.y, 30, 0, Math.PI * 2); ctx.stroke();
        }
      }

      // HUD
      const prog = Math.min(1, dist / TARGET_DIST);
      Draw.hudBar(ctx, 12, 8, W - 24, 6, prog, '#0ea5e9', '#fde047');
      Draw.hudPill(ctx, 10, 17, 134, 19);
      Draw.hudPill(ctx, W - 64, 17, 54, 19);

      ctx.font = '800 12px Tajawal, system-ui';
      ctx.fillStyle = '#fef08a'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`🏁 ${Math.floor(dist)}/${TARGET_DIST}م · ★${coinsGot}`, 16, 30);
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

    function mapX(cx) { const r = canvas.getBoundingClientRect(); return ((cx - r.left) / r.width) * W; }
    const onD = e => { if (e.target.closest('button')) return; dragging = true; dragX0 = mapX(e.clientX); carX0 = player.x; };
    const onM = e => { if (!dragging) return; targetX = carX0 + (mapX(e.clientX) - dragX0) * 1.05; };
    const onU = () => { dragging = false; };
    const onKD = e => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = true;
      if (e.key === ' ' || e.key === 'ArrowUp') activateNitro();
    };
    const onKU = e => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keys.right = false;
    };

    frame.addEventListener('pointerdown', onD);
    window.addEventListener('pointermove', onM);
    window.addEventListener('pointerup', onU);
    window.addEventListener('pointercancel', onU);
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
        frame.removeEventListener('pointerdown', onD);
        window.removeEventListener('pointermove', onM);
        window.removeEventListener('pointerup', onU);
        window.removeEventListener('pointercancel', onU);
        window.removeEventListener('keydown', onKD);
        window.removeEventListener('keyup', onKU);
      }
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
