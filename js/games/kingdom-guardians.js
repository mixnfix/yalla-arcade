/* =====================================================================
 * حراس المملكة — AAA Kingdom Rush-Style Strategy Tower Defense
 * 4 Upgradable 3D-Shaded Towers · Meteor Storm · Chain Lightning · 2× Speed
 * 3 Kingdoms · 30 Handcrafted Maps · Siege Bosses Every 5th Level
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const WORLDS = [
    {
      name: 'الغابة الملكية',
      bgA: '#1f6f3d', bgB: '#14532d',
      roadFill: '#d6bfa0', roadBorder: '#8c6d46', roadStone: 'rgba(120,85,48,0.28)',
      waterCol: '#0284c7', treeCol: '#15803d', treeHi: '#4ade80',
      castleRoof: '#eab308', accent: '#34d399'
    },
    {
      name: 'صحراء القلعة',
      bgA: '#c28135', bgB: '#92561c',
      roadFill: '#e7d2ad', roadBorder: '#7c4a1a', roadStone: 'rgba(130,80,30,0.28)',
      waterCol: '#0ea5e9', treeCol: '#16a34a', treeHi: '#86efac',
      castleRoof: '#f97316', accent: '#fbbf24'
    },
    {
      name: 'جبال التنين',
      bgA: '#334155', bgB: '#1e293b',
      roadFill: '#64748b', roadBorder: '#0f172a', roadStone: 'rgba(249,115,22,0.22)',
      waterCol: '#ea580c', treeCol: '#475569', treeHi: '#94a3b8',
      castleRoof: '#ef4444', accent: '#fb7185'
    }
  ];

  const MAP_NAMES = [
    'طريق القرية', 'جسر النهر', 'منعطف الصنوبر', 'بوابة الغابة', 'حصار زعيم الغول',
    'وادي الشلال', 'حقول الملك', 'معبر البستان', 'تلال الحرس', 'نهائي الغابة الملكية',
    'واحة النخيل', 'درب الكثبان', 'جسر السراب', 'بوابة الشمس', 'ملك الصحراء العملاق',
    'قلعة الرمال', 'وادي الصقور', 'حصن الذهب', 'طريق القوافل', 'بطولة الصحراء الكبرى',
    'سفح البركان', 'جسر الحمم', 'ممر الصخور', 'بوابة اللهب', 'تنين الجبل المدرع',
    'قمة الرعد', 'وادي الجمر', 'قلعة الحديد', 'الحصار الأخير', 'تاج المملكة الأسطوري'
  ];

  const TOWER_DEFS = {
    archer: { id: 'archer', name: 'رماة', icon: '🏹', cost: 40, range: 108, dmg: 14, rate: 0.52, col: '#22c55e', roof: '#854d0e' },
    cannon: { id: 'cannon', name: 'مدفع', icon: '💣', cost: 65, range: 96, dmg: 30, rate: 1.35, splash: 42, col: '#f97316', roof: '#475569' },
    bolt:   { id: 'bolt',   name: 'برق',  icon: '⚡', cost: 80, range: 112, dmg: 22, rate: 0.92, chain: 3, col: '#38bdf8', roof: '#1d4ed8' },
    frost:  { id: 'frost',  name: 'جليد', icon: '❄️', cost: 55, range: 98, dmg: 10, rate: 0.95, slow: 2.2, col: '#67e8f9', roof: '#0284c7' }
  };

  // 5 Distinct Strategic Winding Map Templates (normalized 0..1 coordinates)
  const MAP_TEMPLATES = [
    {
      path: [[0.0, 0.22], [0.76, 0.22], [0.76, 0.52], [0.22, 0.52], [0.22, 0.80], [0.88, 0.80]],
      pads: [[0.32, 0.13], [0.58, 0.36], [0.38, 0.36], [0.56, 0.66], [0.38, 0.66], [0.74, 0.66], [0.14, 0.66]]
    },
    {
      path: [[0.14, 0.0], [0.14, 0.36], [0.82, 0.36], [0.82, 0.68], [0.22, 0.68], [0.22, 0.88], [0.86, 0.88]],
      pads: [[0.34, 0.22], [0.64, 0.22], [0.46, 0.52], [0.66, 0.52], [0.26, 0.52], [0.48, 0.78], [0.68, 0.78]]
    },
    {
      path: [[0.0, 0.48], [0.26, 0.48], [0.26, 0.20], [0.74, 0.20], [0.74, 0.78], [0.92, 0.78]],
      pads: [[0.14, 0.32], [0.48, 0.34], [0.50, 0.10], [0.56, 0.54], [0.36, 0.62], [0.56, 0.78], [0.86, 0.48]]
    },
    {
      path: [[0.86, 0.0], [0.86, 0.28], [0.18, 0.28], [0.18, 0.60], [0.78, 0.60], [0.78, 0.86], [0.16, 0.86]],
      pads: [[0.62, 0.14], [0.36, 0.14], [0.48, 0.44], [0.72, 0.44], [0.34, 0.44], [0.52, 0.73], [0.34, 0.73]]
    },
    {
      path: [[0.0, 0.18], [0.48, 0.18], [0.48, 0.46], [0.84, 0.46], [0.84, 0.78], [0.16, 0.78], [0.16, 0.94]],
      pads: [[0.24, 0.32], [0.68, 0.30], [0.30, 0.56], [0.62, 0.62], [0.44, 0.62], [0.34, 0.90], [0.66, 0.90]]
    }
  ];

  registerGame('kingdom-guardians', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const mapName = MAP_NAMES[level - 1] || `خريطة ${level}`;
    const tpl = MAP_TEMPLATES[(level - 1) % MAP_TEMPLATES.length];
    const totalWaves = 3 + Math.min(2, Math.floor(level / 10));

    const stage = makeCanvasStage(container, 410, 0.55, 445);
    const { W, H, wrap, canvas, ctx, overlay } = stage;
    const fx = createFX();

    // Scale normalized path & tower pads to stage pixels (leaving top 52px for HUD)
    const mapTop = 54;
    const mapH = H - mapTop - 10;
    const pathPts = tpl.path.map(([nx, ny]) => ({ x: nx * W, y: mapTop + ny * mapH }));
    const padCoords = tpl.pads.map(([nx, ny], idx) => ({ id: idx, x: nx * W, y: mapTop + ny * mapH }));

    // Decorative scenery trees/rocks (away from road & pads)
    const decor = [];
    for (let i = 0; i < 18; i++) {
      const dx = ((i * 73 + level * 29) % 90 + 5) * 0.01 * W;
      const dy = mapTop + ((i * 47 + level * 19) % 86 + 6) * 0.01 * mapH;
      let tooClose = false;
      for (const p of padCoords) if (Phys.dist(dx, dy, p.x, p.y) < 34) tooClose = true;
      for (let k = 0; k < pathPts.length - 1; k++) {
        if (Phys.segIntersectsCircle(pathPts[k].x, pathPts[k].y, pathPts[k + 1].x, pathPts[k + 1].y, dx, dy, 30)) tooClose = true;
      }
      if (!tooClose) decor.push({ x: dx, y: dy, s: 10 + (i % 4) * 3 });
    }

    // Tower Selector Strip (Row 1 — NEVER rebuilt during play)
    const towerBar = document.createElement('div');
    towerBar.dir = 'ltr';
    towerBar.className = 'w-full max-w-[410px] grid grid-cols-4 gap-1.5 select-none';
    towerBar.innerHTML = ['archer', 'frost', 'cannon', 'bolt'].map(k => {
      const t = TOWER_DEFS[k];
      return `
        <button type="button" dir="ltr" data-tpick="${k}" class="btn-tactile py-2 px-1 rounded-xl bg-slate-800/90 border border-white/15 text-white flex flex-col items-center leading-tight">
          <span class="text-sm">${t.icon} <strong class="text-[11px]">${t.name}</strong></span>
          <span class="text-[10px] text-amber-300 font-extrabold">🪙${t.cost}</span>
        </button>`;
    }).join('');
    wrap.appendChild(towerBar);

    // Powers & Speed Strip (Row 2)
    const powerBar = document.createElement('div');
    powerBar.dir = 'ltr';
    powerBar.className = 'w-full max-w-[410px] grid grid-cols-3 gap-1.5 select-none';
    powerBar.innerHTML = `
      <button type="button" dir="ltr" data-act="meteor" class="btn-tactile relative overflow-hidden py-2 rounded-xl bg-gradient-to-b from-orange-500 to-rose-600 border border-amber-300/45 text-white text-xs font-black">
        <span data-m-fill class="absolute inset-y-0 left-0 bg-white/25 pointer-events-none" style="width:100%"></span>
        <span class="relative z-10" data-m-lbl>☄️ نيازك</span>
      </button>
      <button type="button" dir="ltr" data-act="upgrade" class="btn-tactile py-2 rounded-xl bg-amber-500/20 border border-amber-400/45 text-amber-300 text-xs font-black">
        <span data-u-lbl>⬆️ اضغط برج</span>
      </button>
      <button type="button" dir="ltr" data-act="speed" class="btn-tactile py-2 rounded-xl bg-slate-800/90 border border-white/15 text-sky-300 text-xs font-black">
        <span data-s-lbl>⏩ سرعة 1×</span>
      </button>
    `;
    wrap.appendChild(powerBar);

    const tPickBtns = towerBar.querySelectorAll('[data-tpick]');
    const btnMeteor = powerBar.querySelector('[data-act="meteor"]');
    const btnUpgrade = powerBar.querySelector('[data-act="upgrade"]');
    const btnSpeed = powerBar.querySelector('[data-act="speed"]');
    const mFillEl = powerBar.querySelector('[data-m-fill]');
    const mLblEl = powerBar.querySelector('[data-m-lbl]');
    const uLblEl = powerBar.querySelector('[data-u-lbl]');
    const sLblEl = powerBar.querySelector('[data-s-lbl]');

    // Game State
    let rafId = null, lastTs = 0, paused = false, destroyed = false;
    let phase = 'playing'; // 'playing' | 'done'
    let elapsed = 0, speedMult = 1;
    let gold = 140, lives = 10, maxLives = 10, score = 0, lastScoreSent = -1;
    let wave = 1, waveQueue = [], spawnCd = 1.4, betweenWaveCd = 0;
    let selectedTowerType = 'archer';
    let selectedPadId = -1;
    let meteorCd = 0;
    let towers = [], enemies = [], projs = [], lightnings = [], meteors = [];

    function refreshPickerUI() {
      tPickBtns.forEach(btn => {
        const k = btn.dataset.tpick;
        const active = k === selectedTowerType;
        btn.style.borderColor = active ? '#38bdf8' : 'rgba(255,255,255,0.15)';
        btn.style.background = active ? 'rgba(14,165,233,0.28)' : 'rgba(30,41,59,0.9)';
      });
      const selT = towers.find(t => t.padId === selectedPadId);
      if (uLblEl) {
        if (!selT) uLblEl.textContent = '⬆️ اضغط برج';
        else if (selT.lv >= 3) uLblEl.textContent = '⭐ أقصى مستوى';
        else uLblEl.textContent = `⬆️ ترقية 🪙${selT.upgradeCost()}`;
      }
      if (sLblEl) sLblEl.textContent = speedMult === 2 ? '⏩ سرعة 2×' : '⏩ سرعة 1×';
      const mp = Math.round((1 - Phys.clamp(meteorCd / 12, 0, 1)) * 100);
      if (mFillEl) mFillEl.style.width = `${mp}%`;
      if (mLblEl) mLblEl.textContent = mp >= 100 ? '☄️ نيازك جاهز!' : `☄️ ${mp}%`;
    }

    function queueWave(wNum) {
      wave = wNum;
      waveQueue = [];
      const count = 6 + wNum * 2 + Math.floor(level * 0.45);
      const hpMult = 1 + (level - 1) * 0.16 + (wNum - 1) * 0.30;
      for (let i = 0; i < count; i++) {
        let kind = 'goblin';
        if (wNum >= 2 && i % 4 === 3) kind = 'knight';
        if (wNum >= 3 && i % 5 === 2) kind = 'rider';
        const baseHp = kind === 'knight' ? 74 : kind === 'rider' ? 38 : 42;
        const baseSpd = kind === 'rider' ? 68 : kind === 'knight' ? 34 : 48;
        waveQueue.push({
          kind,
          hp: Math.round(baseHp * hpMult),
          maxHp: Math.round(baseHp * hpMult),
          speed: baseSpd + Math.min(18, level * 0.5),
          reward: kind === 'knight' ? 18 : 12
        });
      }
      if (isBossLevel && wNum === totalWaves) {
        const bHp = Math.round((260 + level * 36) * 1.15);
        waveQueue.push({ kind: 'boss', hp: bHp, maxHp: bHp, speed: 28, reward: 80 });
      }
      spawnCd = wNum === 1 ? 1.8 : 0.7;
      fx.popup(W * 0.5, mapTop + 34, isBossLevel && wNum === totalWaves ? '👑 موجة الزعيم!' : `الموجة ${wNum}/${totalWaves} 🛡️`, '#fde047', 17);
    }

    function resetBattle() {
      overlay.hide();
      paused = false;
      api.onPauseChange(false);

      phase = 'playing';
      elapsed = 0;
      speedMult = 1;
      gold = 135 + Math.min(75, level * 3);
      maxLives = 10;
      lives = maxLives;
      score = 0;
      lastScoreSent = 0;
      selectedTowerType = 'archer';
      selectedPadId = -1;
      meteorCd = 0;
      towers = []; enemies = []; projs = []; lightnings = []; meteors = [];
      fx.clear();

      queueWave(1);
      api.onScore(0);
      api.onGoal(`المستوى ${level}/30 · ${W_INFO.name} — ${mapName} (${isBossLevel ? 'صدّ جيش الزعيم 👑' : `احمِ القلعة (${totalWaves} موجات)`})`);
      refreshPickerUI();
    }

    function buildTowerAt(pad) {
      const def = TOWER_DEFS[selectedTowerType];
      if (!def) return;
      if (gold < def.cost) {
        SFX.hit();
        fx.popup(pad.x, pad.y - 16, 'ذهب غير كافٍ!', '#fb7185', 13);
        return;
      }
      gold -= def.cost;
      const t = {
        padId: pad.id, x: pad.x, y: pad.y,
        type: def.id, lv: 1, cd: 0.15, angle: 0,
        range: def.range, dmg: def.dmg, rate: def.rate,
        splash: def.splash || 0, chain: def.chain || 0, slow: def.slow || 0,
        upgradeCost() { return Math.round(def.cost * (0.75 + this.lv * 0.45)); }
      };
      towers.push(t);
      selectedPadId = pad.id;
      SFX.wood(); haptic(10);
      fx.ring(pad.x, pad.y, def.col, 34);
      fx.popup(pad.x, pad.y - 18, `${def.icon} تم البناء!`, '#4ade80', 13);
      refreshPickerUI();
    }

    function upgradeSelectedTower() {
      const t = towers.find(x => x.padId === selectedPadId);
      if (!t || t.lv >= 3) return;
      const cost = t.upgradeCost();
      if (gold < cost) {
        SFX.hit();
        fx.popup(t.x, t.y - 18, `تحتاج 🪙${cost}`, '#fb7185', 13);
        return;
      }
      gold -= cost;
      t.lv += 1;
      t.dmg = Math.round(t.dmg * 1.48);
      t.range = Math.round(t.range * 1.12);
      t.rate = Math.max(0.24, t.rate * 0.88);
      SFX.win(); haptic(14);
      fx.ring(t.x, t.y, '#fbbf24', 44);
      fx.popup(t.x, t.y - 20, `⭐ برج م${t.lv}!`, '#fbbf24', 15);
      refreshPickerUI();
    }

    function callMeteorStorm() {
      if (paused || phase === 'done' || meteorCd > 0) return;
      meteorCd = 12;
      SFX.launch(); SFX.explode(); haptic(22);
      fx.shake(10); fx.flash(0.24);
      fx.popup(W * 0.5, H * 0.42, '☄️ وابل النيازك!', '#f97316', 20);
      // Target up to 4 enemy clusters or road midpoints
      const targets = enemies.length
        ? enemies.slice(0, 4).map(e => ({ x: e.x, y: e.y }))
        : [pathPts[Math.floor(pathPts.length * 0.5)]];
      targets.forEach((pt, idx) => {
        meteors.push({ x: pt.x + (idx - 1) * 10, y: pt.y, r: 58, life: 0.45, maxLife: 0.45 });
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          if (Phys.dist(e.x, e.y, pt.x, pt.y) <= 68) {
            e.hp -= (65 + level * 6);
          }
        }
      });
      cleanupDeadEnemies();
      refreshPickerUI();
    }

    function cleanupDeadEnemies() {
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.hp <= 0) {
          gold += e.reward;
          score += e.kind === 'boss' ? 600 : 85;
          fx.burst(e.x, e.y, e.kind === 'boss' ? '#fbbf24' : '#4ade80', e.kind === 'boss' ? 22 : 10, 140, 220);
          fx.popup(e.x, e.y - 10, `+${e.reward}🪙`, '#fde047', 12);
          if (e.kind === 'boss') { SFX.explode(); fx.shake(9); } else SFX.slice();
          enemies.splice(i, 1);
        }
      }
    }

    // Wire Controls
    tPickBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        SFX.tap();
        selectedTowerType = btn.dataset.tpick;
        refreshPickerUI();
      });
    });
    if (btnMeteor) btnMeteor.addEventListener('click', callMeteorStorm);
    if (btnUpgrade) btnUpgrade.addEventListener('click', upgradeSelectedTower);
    if (btnSpeed) btnSpeed.addEventListener('click', () => { SFX.tap(); speedMult = speedMult === 1 ? 2 : 1; refreshPickerUI(); });

    const onCanvasTap = (e) => {
      if (paused || phase === 'done') return;
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
      for (const pad of padCoords) {
        if (Phys.dist(x, y, pad.x, pad.y) <= 26) {
          const existing = towers.find(t => t.padId === pad.id);
          if (existing) {
            if (selectedPadId === pad.id) upgradeSelectedTower();
            else { SFX.tap(); selectedPadId = pad.id; refreshPickerUI(); }
          } else {
            buildTowerAt(pad);
          }
          return;
        }
      }
      selectedPadId = -1;
      refreshPickerUI();
    };
    canvas.addEventListener('pointerdown', onCanvasTap);

    function update(rawDt) {
      const dt = rawDt * speedMult;
      elapsed += dt;
      fx.update(rawDt);
      if (phase === 'done') return;

      if (meteorCd > 0) meteorCd = Math.max(0, meteorCd - dt);

      // Spawn Enemies from Queue
      if (waveQueue.length > 0) {
        spawnCd -= dt;
        if (spawnCd <= 0) {
          const next = waveQueue.shift();
          spawnCd = next.kind === 'boss' ? 1.4 : Math.max(0.55, 1.05 - level * 0.014);
          enemies.push({
            ...next,
            seg: 0,
            x: pathPts[0].x,
            y: pathPts[0].y,
            slowT: 0,
            progress: 0
          });
        }
      } else if (enemies.length === 0) {
        if (wave < totalWaves) {
          betweenWaveCd += dt;
          if (betweenWaveCd >= 1.6) {
            betweenWaveCd = 0;
            gold += 35 + wave * 10;
            queueWave(wave + 1);
          }
        } else {
          // Victory!
          phase = 'done';
          const stars = lives >= maxLives - 1 ? 3 : lives >= 5 ? 2 : 1;
          score += 500 + lives * 100 + gold * 2;
          api.onScore(score);
          SFX.win(); haptic(24);
          api.onLevelComplete(level, score, stars);
          overlay.show({
            stars,
            title: isBossLevel ? '👑 هزمت جيش الزعيم!' : '🏰 صمدت المملكة!',
            subtitle: `${mapName} — دافعت عن القلعة ببطولة!`,
            scoreText: `النتيجة: ${score}`,
            buttonText: level < 30 ? `المستوى ${level + 1} ▶` : 'إعادة النهائي ↻',
            onAction: () => { if (level < 30) api.goToLevel(level + 1); else resetBattle(); }
          });
          return;
        }
      }

      // Move Enemies along Cobblestone Road
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (e.slowT > 0) e.slowT = Math.max(0, e.slowT - dt);
        const curSpd = e.speed * (e.slowT > 0 ? 0.48 : 1);
        const tgt = pathPts[e.seg + 1];
        if (!tgt) {
          // Reached Castle!
          enemies.splice(i, 1);
          lives -= (e.kind === 'boss' ? 4 : 1);
          SFX.hit(); haptic(20); fx.shake(8); fx.flash(0.22);
          if (lives <= 0) {
            lives = 0;
            phase = 'done';
            SFX.gameover();
            const isNewBest = api.onGameOver(score);
            overlay.show({
              icon: '🏰',
              isNewBest,
              title: 'اقتحم الأعداء القلعة!',
              subtitle: 'جرّب دمج برج الجليد ❄️ مع المدفع 💣 والبرق ⚡!',
              scoreText: `النتيجة: ${score}`,
              buttonText: 'إعادة الدفاع ↻',
              onAction: resetBattle
            });
            return;
          }
          continue;
        }
        const dx = tgt.x - e.x, dy = tgt.y - e.y;
        const d = Math.hypot(dx, dy);
        const step = curSpd * dt;
        e.progress += step;
        if (d <= step) { e.x = tgt.x; e.y = tgt.y; e.seg += 1; }
        else { e.x += (dx / d) * step; e.y += (dy / d) * step; }
      }

      // Towers Acquire Leading Target & Fire!
      for (const t of towers) {
        t.cd -= dt;
        if (t.cd > 0) continue;
        let best = null, bestProg = -1;
        for (const e of enemies) {
          if (Phys.dist(t.x, t.y, e.x, e.y) <= t.range && e.progress > bestProg) {
            best = e; bestProg = e.progress;
          }
        }
        if (!best) continue;
        t.cd = t.rate;
        t.angle = Math.atan2(best.y - t.y, best.x - t.x);

        if (t.type === 'bolt') {
          // Instant Chain Lightning across up to 3 enemies!
          const hitList = [best];
          best.hp -= t.dmg;
          let cur = best;
          for (let c = 1; c < t.chain; c++) {
            let nextE = null, nd = 78;
            for (const cand of enemies) {
              if (hitList.includes(cand)) continue;
              const dd = Phys.dist(cur.x, cur.y, cand.x, cand.y);
              if (dd < nd) { nd = dd; nextE = cand; }
            }
            if (!nextE) break;
            hitList.push(nextE);
            nextE.hp -= t.dmg * 0.78;
            cur = nextE;
          }
          lightnings.push({ pts: [{ x: t.x, y: t.y - 16 }, ...hitList.map(h => ({ x: h.x, y: h.y }))], life: 0.20, maxLife: 0.20 });
          SFX.laser();
        } else {
          projs.push({
            x: t.x, y: t.y - 14,
            tx: best.x, ty: best.y, target: best,
            speed: t.type === 'cannon' ? 230 : 340,
            type: t.type, dmg: t.dmg, splash: t.splash, slow: t.slow
          });
          if (t.type === 'cannon') SFX.launch(); else SFX.tap();
        }
      }

      // Update Projectiles
      for (let i = projs.length - 1; i >= 0; i--) {
        const p = projs[i];
        if (p.target && enemies.includes(p.target)) { p.tx = p.target.x; p.ty = p.target.y; }
        const dx = p.tx - p.x, dy = p.ty - p.y;
        const d = Math.hypot(dx, dy);
        const step = p.speed * dt;
        if (d <= step + 6) {
          if (p.splash > 0) {
            fx.ring(p.tx, p.ty, '#f97316', p.splash);
            fx.burst(p.tx, p.ty, '#fbbf24', 8, 120, 180);
            SFX.boom();
            for (const e of enemies) {
              if (Phys.dist(e.x, e.y, p.tx, p.ty) <= p.splash) e.hp -= p.dmg;
            }
          } else if (p.target && enemies.includes(p.target)) {
            p.target.hp -= p.dmg;
            if (p.slow > 0) {
              p.target.slowT = Math.max(p.target.slowT, p.slow);
              fx.ring(p.tx, p.ty, '#38bdf8', 24);
            }
          }
          projs.splice(i, 1);
        } else {
          p.x += (dx / d) * step;
          p.y += (dy / d) * step;
        }
      }

      cleanupDeadEnemies();

      for (let i = lightnings.length - 1; i >= 0; i--) {
        lightnings[i].life -= rawDt;
        if (lightnings[i].life <= 0) lightnings.splice(i, 1);
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        meteors[i].life -= rawDt;
        if (meteors[i].life <= 0) meteors.splice(i, 1);
      }

      const rs = Math.floor(score);
      if (rs !== lastScoreSent) { lastScoreSent = rs; api.onScore(rs); }
      refreshPickerUI();
    }

    /* ---------- Lush Cinema 2.5D Diorama Rendering ---------- */
    function render() {
      ctx.clearRect(0, 0, W, H);
      fx.beginShake(ctx);

      // 1. Kingdom Terrain Backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, W_INFO.bgA);
      bg.addColorStop(1, W_INFO.bgB);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Subtle atmospheric sunbeams & shimmering side stream
      Draw.godRays(ctx, W, H, elapsed, 'rgba(255,248,220,0.05)', 2);
      ctx.fillStyle = W_INFO.waterCol;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(0, H - 24, W, 24);
      ctx.globalAlpha = 1;
      Draw.waterShimmer(ctx, 0, H - 24, W, 24, elapsed, 0.22);

      // 2. Winding Cobblestone Road (layered border + sunlit surface + cobble dashes)
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = W_INFO.roadBorder;
      ctx.lineWidth = 34;
      ctx.beginPath();
      pathPts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.stroke();

      ctx.strokeStyle = W_INFO.roadFill;
      ctx.lineWidth = 26;
      ctx.stroke();

      ctx.strokeStyle = W_INFO.roadStone;
      ctx.lineWidth = 14;
      ctx.setLineDash([6, 12]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 3. Scenery Trees / Rocks
      for (const d of decor) {
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath(); ctx.ellipse(d.x + 2, d.y + 5, d.s * 0.85, d.s * 0.38, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = W_INFO.treeCol;
        ctx.beginPath(); ctx.arc(d.x, d.y - 2, d.s * 0.85, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = W_INFO.treeHi;
        ctx.beginPath(); ctx.arc(d.x - d.s * 0.25, d.y - d.s * 0.35, d.s * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // 4. Royal Castle Fortress at Path Exit!
      const goalPt = pathPts[pathPts.length - 1];
      ctx.save();
      ctx.translate(Phys.clamp(goalPt.x, 30, W - 30), Phys.clamp(goalPt.y, mapTop + 26, H - 26));
      Draw.stoneBlock(ctx, -22, -16, 44, 30, false);
      ctx.fillStyle = W_INFO.castleRoof;
      ctx.beginPath(); ctx.moveTo(-24, -16); ctx.lineTo(-12, -32); ctx.lineTo(0, -16); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(12, -32); ctx.lineTo(24, -16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#451a03';
      ctx.beginPath(); ctx.arc(0, 14, 9, Math.PI, 0); ctx.fill();
      ctx.restore();

      // 5. Build Pads & 3D-Shaded Defense Towers
      for (const pad of padCoords) {
        const tower = towers.find(t => t.padId === pad.id);
        const isSel = pad.id === selectedPadId;

        if (isSel && tower) {
          ctx.save();
          ctx.fillStyle = 'rgba(56,189,248,0.12)';
          ctx.strokeStyle = 'rgba(56,189,248,0.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(pad.x, pad.y, tower.range, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }

        if (!tower) {
          ctx.save();
          ctx.fillStyle = 'rgba(15,23,42,0.45)';
          ctx.beginPath(); ctx.ellipse(pad.x, pad.y + 4, 18, 12, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(253,224,71,0.22)';
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(pad.x, pad.y, 16, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fef08a';
          ctx.font = '900 15px Cairo, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('+', pad.x, pad.y);
          ctx.restore();
        } else {
          const def = TOWER_DEFS[tower.type];
          ctx.save();
          ctx.translate(pad.x, pad.y);
          // Stone Tower Base
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath(); ctx.ellipse(0, 8, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
          Draw.stoneBlock(ctx, -14, -14, 28, 22, false);
          // Tower Roof / Turret Top
          ctx.fillStyle = def.roof;
          ctx.beginPath();
          ctx.arc(0, -14, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isSel ? '#38bdf8' : '#fbbf24';
          ctx.lineWidth = isSel ? 2.5 : 1.5;
          ctx.stroke();
          // Glowing crystal / emblem
          Draw.glossySphere(ctx, 0, -16, 6.5, '#ffffff', def.col, def.roof, false);
          // Level stars
          ctx.fillStyle = '#fde047';
          ctx.font = '900 9px Cairo, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★'.repeat(tower.lv), 0, 15);
          ctx.restore();
        }
      }

      // 6. Marching Enemies & Giant Crowned Bosses
      for (const e of enemies) {
        const isBoss = e.kind === 'boss';
        const r = isBoss ? 17 : e.kind === 'knight' ? 12 : 9.5;
        const bob = Math.sin(elapsed * 10 + e.progress * 0.15) * 2;
        const colL = e.slowT > 0 ? '#bae6fd' : (isBoss ? '#fca5a5' : e.kind === 'knight' ? '#cbd5e1' : e.kind === 'rider' ? '#e9d5ff' : '#86efac');
        const colM = e.slowT > 0 ? '#0284c7' : (isBoss ? '#dc2626' : e.kind === 'knight' ? '#64748b' : e.kind === 'rider' ? '#9333ea' : '#16a34a');
        const colD = isBoss ? '#450a0a' : '#0f172a';

        Draw.glossySphere(ctx, e.x, e.y - 4 + bob, r, colL, colM, colD, true);
        Draw.cuteEyes(ctx, e.x, e.y - 5 + bob, r * 0.34, Math.max(1.8, r * 0.17), 0, 0, elapsed, false);
        if (isBoss) Draw.crown(ctx, e.x, e.y - r - 8 + bob, 9);

        // Mini HP bar above enemy
        const bw = isBoss ? 36 : 22;
        Draw.hudBar(ctx, e.x - bw * 0.5, e.y - r - (isBoss ? 22 : 11), bw, 4, Math.max(0, e.hp / e.maxHp), '#ef4444', '#4ade80');
      }

      // 7. Projectiles, Chain Lightning & Meteor Impacts
      for (const p of projs) {
        if (p.type === 'cannon') {
          Draw.glossySphere(ctx, p.x, p.y, 5.5, '#fdba74', '#1e293b', '#020617', false);
        } else if (p.type === 'frost') {
          Draw.glossySphere(ctx, p.x, p.y, 4.8, '#ffffff', '#38bdf8', '#0284c7', false);
        } else {
          ctx.save();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }

      for (const lt of lightnings) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, lt.life / lt.maxLife);
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        lt.pts.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else {
            const prev = lt.pts[idx - 1];
            ctx.lineTo((prev.x + pt.x) * 0.5 + (Math.random() - 0.5) * 12, (prev.y + pt.y) * 0.5 + (Math.random() - 0.5) * 12);
            ctx.lineTo(pt.x, pt.y);
          }
        });
        ctx.stroke();
        ctx.restore();
      }

      for (const m of meteors) {
        const a = Math.max(0, m.life / m.maxLife);
        Draw.ambientGlow(ctx, m.x, m.y, m.r * (1.2 - a * 0.4), '#f97316', a * 0.75);
      }

      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // 8. Top Cinema Glass HUD Bar
      Draw.hudPill(ctx, 10, 8, W - 20, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '900 13px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fecdd3';
      ctx.fillText(`❤️ ${lives}`, 22, 32);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'center';
      ctx.fillText(`🪙 ${gold}`, W * 0.5, 32);
      ctx.fillStyle = '#7dd3fc';
      ctx.textAlign = 'right';
      ctx.fillText(`🛡️ موجة ${wave}/${totalWaves}`, W - 22, 32);
      ctx.restore();
    }

    function loop(ts) {
      if (destroyed || paused) { rafId = null; return; }
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      update(dt);
      render();
      if (!destroyed && !paused) rafId = requestAnimationFrame(loop);
      else rafId = null;
    }

    function startLoop() {
      if (rafId !== null || destroyed || paused) return;
      lastTs = 0;
      rafId = requestAnimationFrame(loop);
    }

    resetBattle();
    render();
    startLoop();

    return {
      pause() { paused = true; if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } },
      resume() { if (!paused) return; paused = false; startLoop(); },
      restart() { resetBattle(); paused = false; startLoop(); },
      onThemeChange() { render(); },
      destroy() {
        destroyed = true;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      }
    };
  });
})();
