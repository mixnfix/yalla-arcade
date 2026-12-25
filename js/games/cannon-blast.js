/* =====================================================================
 * GAME 23: مدفع الكرات (Cannon Blast) — 30 Levels · 3 Castles · Splitting Boulders
 * ===================================================================== */
(function (global) {
  'use strict';
  const { SFX, haptic, Phys, Draw, createFX, makeCanvasStage, registerGame } = global.YallaStudio;

  const WORLDS = [
    {
      name: 'حديقة القلعة',
      skyTop: '#0284c7', skyBot: '#bae6fd', castle: '#475569',
      ground: '#16a34a', stone: '#64748b', night: false
    },
    {
      name: 'جسر الصحراء',
      skyTop: '#ea580c', skyBot: '#fde68a', castle: '#9a3412',
      ground: '#d97706', stone: '#92400e', night: false
    },
    {
      name: 'برج النجوم',
      skyTop: '#0f172a', skyBot: '#312e81', castle: '#1e293b',
      ground: '#334155', stone: '#475569', night: true
    }
  ];

  const GEM_PALETTES = [
    { hi: '#fda4af', mid: '#e11d48', lo: '#881337' }, // Ruby
    { hi: '#7dd3fc', mid: '#0284c7', lo: '#0c4a6e' }, // Sapphire
    { hi: '#6ee7b7', mid: '#059669', lo: '#064e3b' }, // Emerald
    { hi: '#fcd34d', mid: '#d97706', lo: '#78350f' }, // Amber
    { hi: '#d8b4fe', mid: '#9333ea', lo: '#581c87' }  // Amethyst
  ];

  registerGame('cannon-blast', function (container, api, level) {
    const { W, H, wrap, canvas, ctx, overlay } = makeCanvasStage(container, 390, 0.56, 450);
    const fx = createFX();

    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const WCFG = WORLDS[worldIdx];
    const floorY = H - 34;
    const GRAV = 420;

    // Level wave budget
    const totalSpawns = 4 + Math.floor(level * 0.45);
    const baseHp = 5 + Math.floor(level * 1.15);

    // State
    let cannonX = W * 0.5;
    let targetX = null;
    let wheelRot = 0;
    let recoil = 0;
    let holdLeft = false;
    let holdRight = false;
    let autoFire = true;
    let fireCd = 0;
    let twinTimer = 0;
    let rapidTimer = 0;
    let shield = false;
    let invuln = 0;
    let hearts = 3;
    let score = 0;
    let spawnedCount = 0;
    let shatteredCount = 0;
    let nextSpawnTimer = 0.45;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let raf = 0;
    let lastTs = performance.now();

    let bullets = [];
    let boulders = [];
    let drops = [];

    // Persistent controls bar (created once)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full flex items-center justify-center gap-2.5 px-1 select-none';
    controls.style.maxWidth = W + 'px';

    const btnLeft = document.createElement('button');
    btnLeft.type = 'button';
    btnLeft.className = 'flex-1 py-3 rounded-xl font-black text-base text-white bg-indigo-600 active:scale-95 transition shadow-lg touch-none';
    btnLeft.textContent = '◀ يسار';

    const btnStatus = document.createElement('button');
    btnStatus.type = 'button';
    btnStatus.className = 'flex-1 py-3 rounded-xl font-black text-xs text-amber-950 bg-amber-400 active:scale-95 transition shadow-lg touch-none';
    btnStatus.textContent = '🔥 إطلاق تلقائي';

    const btnRight = document.createElement('button');
    btnRight.type = 'button';
    btnRight.className = 'flex-1 py-3 rounded-xl font-black text-base text-white bg-indigo-600 active:scale-95 transition shadow-lg touch-none';
    btnRight.textContent = 'يمين ▶';

    controls.appendChild(btnLeft);
    controls.appendChild(btnStatus);
    controls.appendChild(btnRight);
    wrap.appendChild(controls);

    function syncStatusBtn() {
      if (twinTimer > 0) {
        btnStatus.textContent = `⚡ طلقات مزدوجة ${Math.ceil(twinTimer)}ث`;
        btnStatus.className = 'flex-1 py-3 rounded-xl font-black text-xs text-slate-950 bg-cyan-400 transition shadow-lg touch-none';
      } else if (rapidTimer > 0) {
        btnStatus.textContent = `🔥 نار فائقة ${Math.ceil(rapidTimer)}ث`;
        btnStatus.className = 'flex-1 py-3 rounded-xl font-black text-xs text-white bg-orange-500 transition shadow-lg touch-none';
      } else {
        btnStatus.textContent = autoFire ? '🔥 إطلاق: يعمل' : '⏸️ إطلاق: متوقف';
        btnStatus.className = autoFire
          ? 'flex-1 py-3 rounded-xl font-black text-xs text-amber-950 bg-amber-400 active:scale-95 transition shadow-lg touch-none'
          : 'flex-1 py-3 rounded-xl font-black text-xs text-slate-200 bg-slate-600 active:scale-95 transition shadow touch-none';
      }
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
    btnStatus.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (twinTimer <= 0 && rapidTimer <= 0) {
        autoFire = !autoFire;
        SFX.tap();
        syncStatusBtn();
      }
    });

    // Touch drag directly on canvas
    let dragging = false;
    function getCanvasX(e) {
      const rect = canvas.getBoundingClientRect();
      return ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
    }
    function onPointerDown(e) {
      if (paused || ended) return;
      e.preventDefault();
      dragging = true;
      autoFire = true;
      targetX = Phys.clamp(getCanvasX(e), 28, W - 28);
    }
    function onPointerMove(e) {
      if (!dragging || paused || ended) return;
      e.preventDefault();
      targetX = Phys.clamp(getCanvasX(e), 28, W - 28);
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
    }
    function onKeyUp(e) {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') holdLeft = false;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') holdRight = false;
    }
    global.addEventListener('keydown', onKeyDown);
    global.addEventListener('keyup', onKeyUp);

    function updateHUD() {
      api.onScore(score);
      const remWaves = Math.max(0, totalSpawns - spawnedCount) + boulders.length;
      api.onGoal(`م ${level}/30 · ${WCFG.name} · متبقي ${remWaves}`);
    }

    function spawnBoulder(tier, x, y, vx, vy, hpOverride) {
      const r = tier === 3 ? 30 : tier === 2 ? 22 : 15;
      const hp = hpOverride !== undefined ? hpOverride : Math.max(2, Math.round(baseHp * (tier === 3 ? 1.35 : tier === 2 ? 0.72 : 0.35)));
      const pal = GEM_PALETTES[Math.floor(Math.random() * GEM_PALETTES.length)];
      boulders.push({
        tier, x, y, vx, vy, r, hp, maxHp: hp,
        pal, rot: Math.random() * 6.28, vrot: (Math.random() - 0.5) * 2.4, flash: 0
      });
    }

    function spawnNextWaveBoulder() {
      const fromLeft = spawnedCount % 2 === 0;
      const tier = (level >= 4 && spawnedCount % 3 === 1) ? 3 : 2;
      const x = fromLeft ? 28 : W - 28;
      const y = 78 + Math.random() * 55;
      const vx = (fromLeft ? 1 : -1) * (58 + Math.random() * 34 + worldIdx * 10);
      const vy = -35;
      spawnBoulder(tier, x, y, vx, vy);
      spawnedCount++;
    }

    function maybeDropPowerup(x, y) {
      if (Math.random() > 0.24) return;
      const roll = Math.random();
      const kind = roll < 0.42 ? 'twin' : roll < 0.78 ? 'rapid' : 'shield';
      drops.push({ kind, x, y, vy: -90, r: 14 });
    }

    function resetGame() {
      cannonX = W * 0.5;
      targetX = null;
      wheelRot = 0;
      recoil = 0;
      holdLeft = false;
      holdRight = false;
      autoFire = true;
      fireCd = 0;
      twinTimer = 0;
      rapidTimer = 0;
      shield = false;
      invuln = 0;
      hearts = 3;
      score = 0;
      spawnedCount = 0;
      shatteredCount = 0;
      nextSpawnTimer = 0.45;
      bullets = [];
      boulders = [];
      drops = [];
      paused = false;
      ended = false;
      fx.clear();
      api.onPauseChange(false);
      overlay.hide();
      syncStatusBtn();
      updateHUD();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      score += hearts * 90 + 150;
      const stars = hearts >= 3 ? 3 : hearts === 2 ? 2 : 1;
      SFX.win();
      haptic(25);
      fx.burst(cannonX, floorY - 30, '#facc15', 26, 175);
      updateHUD();
      api.onLevelComplete(level, score, stars);
      overlay.show({
        stars,
        icon: '👑',
        title: `تدمير كامل! (${level}/30)`,
        subtitle: `${'⭐'.repeat(stars)} · حطمت ${shatteredCount} صخرة · النقاط: ${score}`,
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
        icon: '💥',
        title: 'تحطم المدفع!',
        subtitle: `حطمت ${shatteredCount} صخرة · النقاط: ${score}`,
        buttonText: 'حاول مجدداً 🔄',
        secondaryText: 'المستويات',
        onAction: () => resetGame(),
        onSecondary: () => { api.openLevelPicker && api.openLevelPicker(); }
      });
    }

    function step(dt) {
      if (paused || ended) return;

      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (recoil > 0) recoil = Math.max(0, recoil - dt * 28);

      const prevTwin = twinTimer;
      const prevRapid = rapidTimer;
      if (twinTimer > 0) twinTimer = Math.max(0, twinTimer - dt);
      if (rapidTimer > 0) rapidTimer = Math.max(0, rapidTimer - dt);
      if (Math.ceil(prevTwin) !== Math.ceil(twinTimer) || Math.ceil(prevRapid) !== Math.ceil(rapidTimer)) {
        syncStatusBtn();
      }

      // Move cannon smoothly
      const prevX = cannonX;
      if (targetX !== null) {
        const dx = targetX - cannonX;
        cannonX += Phys.clamp(dx * 16 * dt, -340 * dt, 340 * dt);
      } else {
        const dir = (holdRight ? 1 : 0) - (holdLeft ? 1 : 0);
        cannonX += dir * 265 * dt;
      }
      cannonX = Phys.clamp(cannonX, 28, W - 28);
      wheelRot += (cannonX - prevX) * 0.085;

      // Auto-fire cannonballs
      if (autoFire) {
        fireCd -= dt;
        const interval = rapidTimer > 0 ? 0.075 : 0.135;
        if (fireCd <= 0) {
          fireCd = interval;
          recoil = 5;
          if (twinTimer > 0) {
            bullets.push({ x: cannonX - 9, y: floorY - 40, vx: -14, vy: -520, r: 5.5, dmg: 1 });
            bullets.push({ x: cannonX + 9, y: floorY - 40, vx: 14, vy: -520, r: 5.5, dmg: 1 });
          } else {
            bullets.push({ x: cannonX, y: floorY - 42, vx: 0, vy: -520, r: 6, dmg: 1 });
          }
          SFX.tap();
        }
      }

      // Wave spawner
      if (spawnedCount < totalSpawns) {
        nextSpawnTimer -= dt;
        if (nextSpawnTimer <= 0 && boulders.length < 5 + worldIdx) {
          spawnNextWaveBoulder();
          nextSpawnTimer = Math.max(1.5, 2.75 - level * 0.035);
        }
      }

      // Update bullets
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (b.y < -15 || b.x < -15 || b.x > W + 15) {
          bullets.splice(i, 1);
          continue;
        }
        // Check boulder hits
        let hit = false;
        for (let j = boulders.length - 1; j >= 0; j--) {
          const rock = boulders[j];
          if (Phys.dist(b.x, b.y, rock.x, rock.y) < b.r + rock.r) {
            rock.hp -= b.dmg;
            rock.flash = 0.09;
            score += 4;
            hit = true;
            if (rock.hp <= 0) {
              shatteredCount++;
              score += rock.tier * 25;
              SFX.glass();
              haptic(10);
              fx.burst(rock.x, rock.y, rock.pal.hi, 12 + rock.tier * 3, 130);
              const splitTier = rock.tier - 1;
              const rx = rock.x;
              const ry = rock.y;
              const splitHp = Math.max(2, Math.round(rock.maxHp * 0.48));
              boulders.splice(j, 1);
              if (splitTier >= 1) {
                spawnBoulder(splitTier, rx - 10, ry, -88 - Math.random() * 25, -240, splitHp);
                spawnBoulder(splitTier, rx + 10, ry, 88 + Math.random() * 25, -240, splitHp);
              } else {
                maybeDropPowerup(rx, ry);
              }
            } else {
              fx.burst(b.x, b.y, '#fef08a', 3, 60);
            }
            break;
          }
        }
        if (hit) bullets.splice(i, 1);
      }

      // Update boulders with crisp gravity & bouncy floor
      for (let i = boulders.length - 1; i >= 0; i--) {
        const r = boulders[i];
        if (r.flash > 0) r.flash = Math.max(0, r.flash - dt);
        r.vy += GRAV * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.rot += r.vrot * dt;

        // Walls
        if (r.x - r.r < 6) { r.x = 6 + r.r; r.vx = Math.abs(r.vx); }
        if (r.x + r.r > W - 6) { r.x = W - 6 - r.r; r.vx = -Math.abs(r.vx); }

        // Elastic bounce on floor (consistent readable height)
        if (r.y + r.r > floorY) {
          r.y = floorY - r.r;
          const bounceSpeed = r.tier === 3 ? 405 : r.tier === 2 ? 365 : 325;
          r.vy = -bounceSpeed;
          SFX.stone();
        }

        // Collide with cannon
        if (Phys.dist(r.x, r.y, cannonX, floorY - 18) < r.r + 18) {
          r.vy = -370;
          r.y = Math.min(r.y, floorY - 38 - r.r);
          if (invuln <= 0) {
            if (shield) {
              shield = false;
              invuln = 1.0;
              SFX.shield();
              haptic(14);
              fx.burst(cannonX, floorY - 22, '#38bdf8', 16, 130);
              fx.popup(cannonX, floorY - 46, 'حماية الدرع 🛡️', '#38bdf8');
            } else {
              hearts--;
              invuln = 1.4;
              SFX.hit();
              haptic(22);
              fx.shake(7);
              fx.burst(cannonX, floorY - 22, '#fb7185', 16, 130);
              if (hearts <= 0) {
                finishLose();
                return;
              }
            }
          }
        }
      }

      // Update falling powerup drops
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.vy += 320 * dt;
        d.y += d.vy * dt;
        if (d.y + d.r > floorY) {
          d.y = floorY - d.r;
          d.vy = -120;
        }
        if (Phys.dist(d.x, d.y, cannonX, floorY - 18) < d.r + 24) {
          drops.splice(i, 1);
          score += 30;
          if (d.kind === 'twin') {
            twinTimer = 7.5;
            SFX.swish();
            fx.popup(cannonX, floorY - 48, '⚡ طلقات مزدوجة!', '#38bdf8');
          } else if (d.kind === 'rapid') {
            rapidTimer = 7.5;
            SFX.combo(4);
            fx.popup(cannonX, floorY - 48, '🔥 نار فائقة!', '#fb923c');
          } else {
            shield = true;
            SFX.shield();
            fx.popup(cannonX, floorY - 48, '🛡️ درع ملكي!', '#7dd3fc');
          }
          syncStatusBtn();
          continue;
        }
        if (d.y > H + 20) drops.splice(i, 1);
      }

      fx.update(dt);
      updateHUD();

      if (spawnedCount >= totalSpawns && boulders.length === 0) {
        finishWin();
      }
    }

    function drawBackground() {
      const bg = ctx.createLinearGradient(0, 0, 0, floorY);
      bg.addColorStop(0, WCFG.skyTop);
      bg.addColorStop(1, WCFG.skyBot);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, floorY);

      if (WCFG.night) {
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        for (let i = 0; i < 24; i++) {
          const sx = (i * 67 + 19) % W;
          const sy = (i * 43 + 22) % (floorY - 90);
          ctx.fillRect(sx, sy, 2, 2);
        }
        Draw.ambientGlow(ctx, W * 0.82, 62, 54, '#bae6fd', 0.22);
      } else {
        // Warm sun glow & soft stylized clouds
        Draw.ambientGlow(ctx, W * 0.18, 56, 68, '#fef08a', 0.35);
        ctx.fillStyle = 'rgba(255,255,255,0.38)';
        for (const [cx, cy, cr] of [[78, 72, 22], [215, 58, 26], [315, 86, 20]]) {
          ctx.beginPath();
          ctx.arc(cx, cy, cr, 0, Math.PI * 2);
          ctx.arc(cx + cr * 0.8, cy + 4, cr * 0.72, 0, Math.PI * 2);
          ctx.arc(cx - cr * 0.8, cy + 5, cr * 0.68, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Distant castle silhouette with golden tower pennants
      ctx.fillStyle = WCFG.castle;
      ctx.globalAlpha = 0.42;
      ctx.fillRect(0, floorY - 46, W, 46);
      for (let x = 10; x < W; x += 56) {
        ctx.fillRect(x, floorY - 72, 28, 28);
        ctx.beginPath();
        ctx.moveTo(x - 3, floorY - 72);
        ctx.lineTo(x + 14, floorY - 92);
        ctx.lineTo(x + 31, floorY - 72);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(x + 14, floorY - 92);
        ctx.lineTo(x + 24, floorY - 88);
        ctx.lineTo(x + 14, floorY - 84);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = WCFG.castle;
      }
      ctx.globalAlpha = 1;

      // Ground & cobblestone floor
      ctx.fillStyle = WCFG.ground;
      ctx.fillRect(0, floorY, W, 10);
      ctx.fillStyle = WCFG.stone;
      ctx.fillRect(0, floorY + 8, W, H - floorY - 8);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.2;
      for (let x = 16; x < W; x += 32) {
        ctx.beginPath(); ctx.moveTo(x, floorY + 8); ctx.lineTo(x, H); ctx.stroke();
      }
    }

    function drawCrystalBoulder(r) {
      Draw.ambientGlow(ctx, r.x, r.y, r.r * 1.55, r.pal.hi, r.flash > 0 ? 0.55 : 0.22);
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      const scale = r.flash > 0 ? 1.1 : 1;
      ctx.scale(scale, scale);

      // 8-sided faceted crystal polygon
      const sides = 8;
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const ang = (i / sides) * Math.PI * 2;
        const rad = r.r * (i % 2 === 0 ? 1.03 : 0.92);
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(-r.r * 0.3, -r.r * 0.3, r.r * 0.08, 0, 0, r.r);
      grad.addColorStop(0, r.flash > 0 ? '#ffffff' : r.pal.hi);
      grad.addColorStop(0.55, r.pal.mid);
      grad.addColorStop(1, r.pal.lo);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Inner crystal facet wireframe lines for gem depth
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * r.r * 0.88, Math.sin(a) * r.r * 0.88);
      }
      ctx.stroke();

      // Specular facet glint
      ctx.beginPath();
      ctx.arc(-r.r * 0.28, -r.r * 0.28, r.r * 0.22, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.fill();
      ctx.restore();

      // Upright HP number
      ctx.save();
      ctx.font = `900 ${r.tier === 3 ? 17 : r.tier === 2 ? 14 : 12}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(15,23,42,0.8)';
      ctx.strokeText(String(r.hp), r.x, r.y + 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(String(r.hp), r.x, r.y + 1);
      ctx.restore();
    }

    function drawCannon() {
      if (invuln > 0 && Math.floor(invuln * 14) % 2 === 0) return;
      ctx.save();
      ctx.translate(cannonX, floorY);

      if (recoil > 1.8) {
        Draw.ambientGlow(ctx, 0, -48 + recoil, 26, '#fef08a', 0.6);
      }

      if (shield) {
        Draw.ambientGlow(ctx, 0, -18, 38, '#38bdf8', 0.32);
        ctx.beginPath();
        ctx.arc(0, -18, 32, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56,189,248,0.22)';
        ctx.fill();
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Vertical royal blue & gold cannon barrel
      const barY = -44 + recoil;
      const bg = ctx.createLinearGradient(-12, 0, 12, 0);
      bg.addColorStop(0, '#1d4ed8');
      bg.addColorStop(0.5, '#60a5fa');
      bg.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.roundRect(-11, barY, 22, 30, 6);
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Golden muzzle ring
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.roundRect(-13, barY - 3, 26, 6, 3);
      ctx.fill();

      // Wooden carriage body
      ctx.fillStyle = '#b45309';
      ctx.beginPath(); ctx.roundRect(-18, -18, 36, 13, 5);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Two rotating wheels
      for (const wx of [-14, 14]) {
        ctx.save();
        ctx.translate(wx, -8);
        ctx.rotate(wheelRot);
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fillStyle = '#78350f';
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-7, 0); ctx.lineTo(7, 0);
        ctx.moveTo(0, -7); ctx.lineTo(0, 7);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    function drawTopHUD() {
      // Progress pill on left
      const pct = Math.min(1, spawnedCount / Math.max(1, totalSpawns));
      const barW = W - 120;
      ctx.fillStyle = 'rgba(15,23,42,0.52)';
      ctx.beginPath(); ctx.roundRect(14, 14, barW, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.roundRect(14, 14, Math.max(8, barW * pct), 12, 6);
      ctx.fill();

      ctx.font = '15px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText('❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, 3 - hearts)), W - 12, 20);
    }

    function render() {
      fx.beginShake(ctx);
      drawBackground();

      // Cannonballs
      for (const b of bullets) {
        Draw.glossySphere(ctx, b.x, b.y, b.r, '#fef08a', '#fef08a', '#ea580c', false);
      }

      // Powerup drops
      for (const d of drops) {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.fillStyle = d.kind === 'twin' ? 'rgba(56,189,248,0.35)' : d.kind === 'rapid' ? 'rgba(251,146,60,0.35)' : 'rgba(125,211,252,0.35)';
        ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
        ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(d.kind === 'twin' ? '⚡' : d.kind === 'rapid' ? '🔥' : '🛡️', 0, 1);
        ctx.restore();
      }

      for (const r of boulders) drawCrystalBoulder(r);
      drawCannon();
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
