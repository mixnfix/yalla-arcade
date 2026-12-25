/* =====================================================================
 * أسطورة السرعة 3D — World-Class 3D Perspective Arcade Drift & Nitro Racer
 * 3 Iconic Worlds · 30 Handcrafted Tracks · Boss Hypercars · Garage Upgrades
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX, Store } = window.YallaStudio;

  const SEG_LEN = 200;
  const ROAD_W = 2150;
  const DRAW_DIST = 110;
  const CAM_H_BASE = 1040;
  const RUMBLE_LEN = 3;

  const SKINS = [
    { id: 0, name: 'القرمزي الملكي', cost: 0, light: '#ff6b6b', mid: '#dc2626', dark: '#7f1d1d', trim: '#fbbf24', wing: '#1e293b' },
    { id: 1, name: 'الأزرق الصاعق', cost: 120, light: '#67e8f9', mid: '#0284c7', dark: '#0c4a6e', trim: '#f8fafc', wing: '#0f172a' },
    { id: 2, name: 'الذهبي الأسطوري', cost: 240, light: '#fef08a', mid: '#eab308', dark: '#854d0e', trim: '#f97316', wing: '#1c1917' }
  ];

  const RIVAL_PALETTES = [
    { light: '#fde047', mid: '#eab308', dark: '#854d0e', trim: '#0f172a', wing: '#1e293b' },
    { light: '#60a5fa', mid: '#2563eb', dark: '#1e3a8a', trim: '#f8fafc', wing: '#0f172a' },
    { light: '#4ade80', mid: '#16a34a', dark: '#14532d', trim: '#fef08a', wing: '#0f172a' },
    { light: '#f472b6', mid: '#db2777', dark: '#831843', trim: '#fbcfe8', wing: '#1e1b4b' },
    { light: '#fb923c', mid: '#ea580c', dark: '#7c2d12', trim: '#fef3c7', wing: '#1c1917' },
    { light: '#c084fc', mid: '#7c3aed', dark: '#4c1d95', trim: '#e9d5ff', wing: '#0f172a' }
  ];
  const BOSS_PALETTE = { light: '#475569', mid: '#1e293b', dark: '#020617', trim: '#fbbf24', wing: '#f59e0b', boss: true };

  const WORLDS = [
    {
      name: 'ساحل الغروب',
      skyTop: '#1e1b4b', skyMid: '#c2410c', skyBot: '#fde047',
      sunCol: '#fef08a', sunGlow: '#f97316',
      fogCol: 'rgba(253, 186, 116, 0.28)',
      mountainFar: '#4c1d95', mountainNear: '#7c2d12',
      waterCol: '#0369a1',
      grassA: '#15803d', grassB: '#166534',
      sandA: '#d97706', sandB: '#b45309',
      roadA: '#334155', roadB: '#283447',
      rumbleA: '#ef4444', rumbleB: '#f8fafc',
      laneCol: '#fde047',
      archCol: '#f59e0b',
      propSet: 'coast',
      weather: 'sun'
    },
    {
      name: 'طوكيو النيون',
      skyTop: '#020617', skyMid: '#1e1b4b', skyBot: '#581c87',
      sunCol: '#e0f2fe', sunGlow: '#38bdf8',
      fogCol: 'rgba(56, 189, 248, 0.16)',
      mountainFar: '#0f172a', mountainNear: '#1e1b4b',
      waterCol: '#082f49',
      grassA: '#111827', grassB: '#0f172a',
      sandA: '#1e293b', sandB: '#0f172a',
      roadA: '#1e293b', roadB: '#162033',
      rumbleA: '#06b6d4', rumbleB: '#f43f5e',
      laneCol: '#38bdf8',
      archCol: '#ec4899',
      propSet: 'tokyo',
      weather: 'neon'
    },
    {
      name: 'قمم الألب',
      skyTop: '#082f49', skyMid: '#0e7490', skyBot: '#bae6fd',
      sunCol: '#f0f9ff', sunGlow: '#38bdf8',
      fogCol: 'rgba(186, 230, 253, 0.25)',
      mountainFar: '#1e3a5f', mountainNear: '#334155',
      waterCol: '#0284c7',
      grassA: '#e2e8f0', grassB: '#cbd5e1',
      sandA: '#94a3b8', sandB: '#64748b',
      roadA: '#334155', roadB: '#293548',
      rumbleA: '#0284c7', rumbleB: '#ffffff',
      laneCol: '#e0f2fe',
      archCol: '#38bdf8',
      propSet: 'alpine',
      weather: 'snow'
    }
  ];

  const TRACK_NAMES = [
    // World 1: ساحل الغروب (1-10)
    'انطلاقة الكورنيش', 'منعطف النخيل', 'جسر الخليج', 'تلال الريفييرا', 'تحدي ملك الساحل',
    'سريع المنارة', 'ثعبان الرمال', 'قفزة الشاطئ', 'ممر الغروب', 'نهائي الساحل الذهبي',
    // World 2: طوكيو النيون (11-20)
    'بوابة شيبويا', 'مضمار الأضواء', 'جسر الميناء', 'منعطف البرق', 'تحدي شبح طوكيو',
    'نفق النيون', 'سريع الأبراج', 'قفزة الميدان', 'مضمار منتصف الليل', 'بطولة طوكيو الكبرى',
    // World 3: قمم الألب (21-30)
    'ممر الصنوبر', 'وادي الجليد', 'قمة العاصفة', 'منعطف الشلال', 'تحدي زعيم الجليد',
    'نفق الكريستال', 'قفزة القمم', 'الشفق القطبي', 'مسار الأبطال', 'كأس الأسطورة العالمي'
  ];

  function loadGarage() {
    const def = { coins: 60, engine: 1, nitro: 1, grip: 1, skin: 0, ownedSkins: [0] };
    const saved = Store.get('speed_legend_3d_garage', null);
    if (!saved || typeof saved !== 'object') return def;
    return {
      coins: Math.max(0, Number(saved.coins) || 0),
      engine: Phys.clamp(Number(saved.engine) || 1, 1, 5),
      nitro: Phys.clamp(Number(saved.nitro) || 1, 1, 5),
      grip: Phys.clamp(Number(saved.grip) || 1, 1, 5),
      skin: Phys.clamp(Number(saved.skin) || 0, 0, SKINS.length - 1),
      ownedSkins: Array.isArray(saved.ownedSkins) && saved.ownedSkins.length ? saved.ownedSkins : [0]
    };
  }

  function saveGarage(g) {
    Store.set('speed_legend_3d_garage', g);
  }

  function upgradeCost(curLv) {
    return 50 + (curLv - 1) * 65;
  }

  // Deterministic pseudo-random generator per level so every track is handcrafted & reproducible
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function easeIn(a, b, t) { return a + (b - a) * t * t; }
  function easeInOut(a, b, t) { return a + (b - a) * (-Math.cos(t * Math.PI) * 0.5 + 0.5); }

  function buildTrack(level) {
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const localIdx = (level - 1) % 10; // 0..9
    const isBoss = level % 5 === 0;
    const rng = mulberry32(level * 7919 + 1337);
    const segments = [];
    let lastY = 0;

    function addSeg(curve, y) {
      const n = segments.length;
      segments.push({
        index: n,
        p1: { world: { x: 0, y: lastY, z: n * SEG_LEN }, camera: {}, screen: {} },
        p2: { world: { x: 0, y: y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
        curve,
        rumble: Math.floor(n / RUMBLE_LEN) % 2 === 0,
        sprites: [],
        items: [],
        pad: null,
        arch: null,
        clip: 0
      });
      lastY = y;
    }

    function addRoad(enter, hold, leave, curve, hillDelta) {
      const startY = lastY;
      const endY = startY + hillDelta * SEG_LEN;
      const total = enter + hold + leave;
      for (let i = 0; i < enter; i++) {
        addSeg(easeIn(0, curve, i / Math.max(1, enter)), easeInOut(startY, endY, i / Math.max(1, total)));
      }
      for (let i = 0; i < hold; i++) {
        addSeg(curve, easeInOut(startY, endY, (enter + i) / Math.max(1, total)));
      }
      for (let i = 0; i < leave; i++) {
        addSeg(easeInOut(curve, 0, i / Math.max(1, leave)), easeInOut(startY, endY, (enter + hold + i) / Math.max(1, total)));
      }
    }

    // Starting straight with checkered start gantry
    addRoad(10, 26, 10, 0, 0);

    // Build dynamic sequence of sections tailored to level difficulty (~24-40s thrilling races)
    const sectionCount = 16 + Math.min(10, Math.floor(level / 3));
    const maxCurve = 2.4 + Math.min(3.4, level * 0.11);
    const maxHill = 14 + Math.min(26, level * 0.85);

    for (let s = 0; s < sectionCount; s++) {
      const roll = rng();
      const dir = rng() < 0.5 ? -1 : 1;
      if (roll < 0.24) {
        // High-speed sweeping curve + hill crest
        const c = dir * (1.5 + rng() * (maxCurve - 1.2));
        const h = (rng() - 0.42) * maxHill;
        addRoad(12, 22 + Math.floor(rng() * 14), 12, c, h);
      } else if (roll < 0.48) {
        // S-Curve chicane!
        const c = dir * (1.8 + rng() * (maxCurve - 1.3));
        addRoad(10, 14, 10, c, (rng() - 0.5) * maxHill * 0.6);
        addRoad(10, 14, 10, -c * 0.95, (rng() - 0.5) * maxHill * 0.6);
      } else if (roll < 0.68) {
        // Roller-coaster hills
        const h = 10 + rng() * (maxHill * 0.9);
        addRoad(10, 14, 10, dir * rng() * 1.4, h);
        addRoad(10, 14, 10, -dir * rng() * 1.4, -h * 0.85);
      } else if (roll < 0.86) {
        // Fast drift hairpin
        const c = dir * Math.min(5.6, maxCurve * 1.05);
        addRoad(12, 18, 12, c, (rng() - 0.5) * 10);
      } else {
        // Nitro straightaway with gentle crest
        addRoad(8, 20, 8, 0, (rng() - 0.5) * 8);
      }
    }

    // Finish straight
    addRoad(12, 28, 12, 0, -lastY / SEG_LEN * 0.35);

    const finishSegIdx = segments.length - 18;
    const totalLength = finishSegIdx * SEG_LEN;

    // Place Start & Finish arches + mid-track overhead gantries
    segments[6].arch = 'start';
    segments[finishSegIdx].arch = 'finish';
    for (let i = 45; i < finishSegIdx - 25; i += 52) {
      segments[i].arch = (i % 104 === 45) ? 'gantry' : 'tunnel';
    }

    // Place Boost Pads, Jump Ramps, Gold Coins & Nitro Canisters
    for (let i = 28; i < finishSegIdx - 16; i += 18) {
      const seg = segments[i];
      const r = rng();
      if (r < 0.24) {
        // Boost pad on road
        const laneX = (Math.floor(rng() * 3) - 1) * 0.52;
        seg.pad = { type: 'boost', x: laneX };
        if (segments[i + 1]) segments[i + 1].pad = { type: 'boost', x: laneX };
      } else if (r < 0.36 && level >= 3 && Math.abs(seg.curve) < 2.2) {
        // Jump ramp on straighter sections!
        const laneX = (rng() < 0.5 ? -0.35 : 0.35);
        seg.pad = { type: 'ramp', x: laneX };
      }
    }

    // Coins in graceful racing arcs & Nitro cells
    for (let i = 24; i < finishSegIdx - 14; i += 24) {
      const seg = segments[i];
      const apex = Phys.clamp(-Math.sign(seg.curve || (rng() - 0.5)) * 0.48, -0.62, 0.62);
      if (rng() < 0.34) {
        seg.items.push({ type: 'nitro', x: apex, collected: false });
      } else {
        for (let k = 0; k < 4; k++) {
          const s2 = segments[i + k * 2];
          if (s2 && i + k * 2 < finishSegIdx - 6) {
            s2.items.push({ type: 'coin', x: apex, collected: false });
          }
        }
      }
    }

    // Roadside 3D Props per world
    const propSet = WORLDS[worldIdx].propSet;
    for (let i = 4; i < segments.length - 2; i += 3) {
      const seg = segments[i];
      const leftOff = -1.28 - rng() * 0.75;
      const rightOff = 1.28 + rng() * 0.75;
      if (propSet === 'coast') {
        seg.sprites.push({ x: leftOff, type: rng() < 0.72 ? 'palm' : 'resort', scale: 0.85 + rng() * 0.45 });
        seg.sprites.push({ x: rightOff, type: rng() < 0.7 ? 'palm' : 'billboard', scale: 0.85 + rng() * 0.45 });
        if (i % 15 === 0) seg.sprites.push({ x: -2.4 - rng() * 0.8, type: 'yacht', scale: 0.9 });
      } else if (propSet === 'tokyo') {
        seg.sprites.push({ x: leftOff - 0.25, type: rng() < 0.68 ? 'tower' : 'neon_sign', scale: 0.9 + rng() * 0.6 });
        seg.sprites.push({ x: rightOff + 0.25, type: rng() < 0.68 ? 'tower' : 'neon_sign', scale: 0.9 + rng() * 0.6 });
        if (i % 9 === 0) {
          seg.sprites.push({ x: -1.16, type: 'lamp', scale: 1 });
          seg.sprites.push({ x: 1.16, type: 'lamp', scale: 1 });
        }
      } else {
        seg.sprites.push({ x: leftOff, type: rng() < 0.76 ? 'pine' : 'chalet', scale: 0.85 + rng() * 0.5 });
        seg.sprites.push({ x: rightOff, type: rng() < 0.76 ? 'pine' : 'ice_rock', scale: 0.85 + rng() * 0.5 });
      }
    }

    // Rivals configuration
    const rivalCount = Math.min(7, 4 + Math.floor(level / 5));
    const targetRank = isBoss ? 1 : (level <= 4 ? 3 : level <= 14 ? 2 : 1);

    return {
      level,
      worldIdx,
      localIdx,
      isBoss,
      world: WORLDS[worldIdx],
      trackName: TRACK_NAMES[level - 1] || `مضمار ${level}`,
      segments,
      finishSegIdx,
      totalLength,
      rivalCount,
      targetRank
    };
  }

  registerGame('speed-legend-3d', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const track = buildTrack(level);
    const W_INFO = track.world;

    const stage = makeCanvasStage(container, 410, 0.58, 465);
    const { W, H, wrap, frame, canvas, ctx, overlay } = stage;
    const fx = createFX();

    // Garage Modal Overlay (inside stage frame, opened via button)
    const garageEl = document.createElement('div');
    garageEl.className = 'hidden absolute inset-0 z-30 rounded-2xl bg-[#070b13]/95 backdrop-blur-lg flex flex-col justify-between p-4 text-white overflow-y-auto';
    frame.appendChild(garageEl);

    // Compact Garage & Status Utility Strip above Controls
    const utilBar = document.createElement('div');
    utilBar.className = 'w-full max-w-[410px] flex items-center justify-between gap-2 px-1';
    utilBar.innerHTML = `
      <div class="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
        <span class="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-300 tabular-nums" data-g-coins>🪙 0</span>
        <span class="text-slate-400 truncate">${track.isBoss ? '👑 سباق زعيم' : 'اسحب أو استخدم الأزرار'}</span>
      </div>
      <button type="button" data-open-garage class="btn-tactile px-3 py-1 rounded-xl bg-amber-500/20 border border-amber-400/45 text-amber-300 text-xs font-extrabold">🔧 الورشة</button>
    `;
    wrap.appendChild(utilBar);
    const coinsBadgeEl = utilBar.querySelector('[data-g-coins]');
    const openGarageBtn = utilBar.querySelector('[data-open-garage]');

    // Tactile LTR Racing Controls (NEVER rebuilt during play)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[410px] grid grid-cols-3 gap-2 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-ctrl="left" class="btn-tactile py-3.5 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-base flex items-center justify-center gap-1.5">
        <span>◀</span><span class="text-xs">يسار</span>
      </button>
      <button type="button" dir="ltr" data-ctrl="nitro" class="btn-tactile relative overflow-hidden py-3.5 rounded-2xl bg-gradient-to-b from-cyan-500 to-blue-700 border border-cyan-300/45 text-white font-black text-sm flex items-center justify-center gap-1.5">
        <span data-nitro-fill class="absolute inset-y-0 left-0 bg-white/25 pointer-events-none" style="width:0%"></span>
        <span class="relative z-10">🔥</span><span class="relative z-10" data-nitro-lbl>نيترو</span>
      </button>
      <button type="button" dir="ltr" data-ctrl="right" class="btn-tactile py-3.5 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-base flex items-center justify-center gap-1.5">
        <span class="text-xs">يمين</span><span>▶</span>
      </button>
    `;
    wrap.appendChild(controls);

    const btnLeft = controls.querySelector('[data-ctrl="left"]');
    const btnRight = controls.querySelector('[data-ctrl="right"]');
    const btnNitro = controls.querySelector('[data-ctrl="nitro"]');
    const nitroFillEl = controls.querySelector('[data-nitro-fill]');
    const nitroLblEl = controls.querySelector('[data-nitro-lbl]');

    let garage = loadGarage();
    function refreshCoinsBadge() {
      if (coinsBadgeEl) coinsBadgeEl.textContent = `🪙 ${garage.coins}`;
    }
    refreshCoinsBadge();

    // Game State
    let rafId = null;
    let lastTs = 0;
    let paused = false;
    let garageOpen = false;
    let destroyed = false;
    let phase = 'countdown'; // 'countdown' | 'racing' | 'done'
    let countdown = 2.1;
    let lastCountInt = 4;

    let elapsed = 0;
    let raceTime = 0;
    let posZ = 0;
    let playerX = 0; // -1..1 on road, clamped to -1.75..1.75
    let playerY = 0; // airborne jump elevation
    let playerVY = 0;
    let speed = 0;
    let steerVal = 0; // smoothed -1..1
    let driftAmt = 0; // 0..1
    let driftDir = 0;
    let driftTimer = 0;
    let nitro = 45; // 0..100 (start with a ready burst!)
    let nitroActive = false;
    let nitroFOV = 0;
    let boostPadTimer = 0;
    let slipstream = 0;
    let hitCooldown = 0;
    let skyOffset = 0;
    let hillPitch = 0;
    let score = 0;
    let raceCoins = 0;
    let overtakes = 0;
    let currentRank = track.rivalCount + 1;
    let prevRank = currentRank;
    let lastScoreSent = -1;

    // Snowflakes / Ambient dust
    const snowParticles = Array.from({ length: 34 }, (_, i) => ({
      x: (i * 53) % W,
      y: (i * 37) % H,
      r: 1.2 + (i % 3) * 0.9,
      vy: 45 + (i % 5) * 18,
      vx: -18 - (i % 4) * 9
    }));
    const driftSparks = [];

    // AI Rivals
    let rivals = [];
    function getStats() {
      const topSpeedBase = 11200 + (garage.engine - 1) * 680 + Math.min(1800, level * 52);
      const accelBase = 5200 + (garage.engine - 1) * 420;
      const nitroMult = 1.32 + (garage.nitro - 1) * 0.045;
      const nitroDrain = 32 - (garage.nitro - 1) * 2.6;
      const nitroGain = 1.0 + (garage.nitro - 1) * 0.16;
      const gripFactor = 1.0 + (garage.grip - 1) * 0.14;
      return { topSpeedBase, accelBase, nitroMult, nitroDrain, nitroGain, gripFactor };
    }

    function spawnRivals() {
      const st = getStats();
      const list = [];
      const count = track.rivalCount;
      // Rival pace calibrated so skilled driving + nitro + drifts beats even Boss on Lv1 garage,
      // while upgrades make overtaking thrilling & commanding!
      const basePace = st.topSpeedBase * (0.74 + Math.min(0.14, level * 0.0045));
      for (let i = 0; i < count; i++) {
        const isBossCar = track.isBoss && i === 0;
        const frac = i / Math.max(1, count - 1); // 0 = fastest/front, 1 = back
        const lane = ((i % 3) - 1) * 0.56;
        const startZ = (8 + (count - i) * 7.5) * SEG_LEN;
        const pace = isBossCar
          ? st.topSpeedBase * (0.91 + Math.min(0.05, level * 0.0014))
          : basePace * (1.13 - frac * 0.24);
        list.push({
          id: i,
          z: startZ,
          x: lane,
          targetX: lane,
          speed: 0,
          maxSpeed: pace,
          palette: isBossCar ? BOSS_PALETTE : RIVAL_PALETTES[i % RIVAL_PALETTES.length],
          isBoss: isBossCar,
          weavePhase: i * 1.9,
          passed: false
        });
      }
      return list;
    }

    // Input state
    const input = { left: false, right: false, nitro: false, brake: false, dragActive: false, dragTargetX: 0 };

    function triggerNitro() {
      if (paused || garageOpen || phase !== 'racing') return;
      if (!nitroActive && nitro >= 22) {
        nitroActive = true;
        SFX.launch();
        SFX.swoosh();
        haptic(16);
        fx.shake(7);
        fx.flash(0.18);
        fx.popup(W * 0.5, H * 0.52, 'نيترو خارق! 🔥', '#38bdf8', 19);
      }
    }

    function resetRace() {
      overlay.hide();
      garageEl.classList.add('hidden');
      garageOpen = false;
      paused = false;
      api.onPauseChange(false);

      // Reset track items
      for (let i = 0; i < track.segments.length; i++) {
        const items = track.segments[i].items;
        for (let j = 0; j < items.length; j++) items[j].collected = false;
      }

      phase = 'countdown';
      countdown = 2.1;
      lastCountInt = 4;
      elapsed = 0;
      raceTime = 0;
      posZ = 2 * SEG_LEN;
      playerX = 0;
      playerY = 0;
      playerVY = 0;
      speed = 0;
      steerVal = 0;
      driftAmt = 0;
      driftDir = 0;
      driftTimer = 0;
      nitro = 45 + (garage.nitro - 1) * 8;
      nitroActive = false;
      nitroFOV = 0;
      boostPadTimer = 0;
      slipstream = 0;
      hitCooldown = 0;
      skyOffset = 0;
      hillPitch = 0;
      score = 0;
      raceCoins = 0;
      overtakes = 0;
      driftSparks.length = 0;
      fx.clear();

      rivals = spawnRivals();
      currentRank = rivals.length + 1;
      prevRank = currentRank;
      lastScoreSent = 0;
      api.onScore(0);
      const goalRankTxt = track.targetRank === 1 ? 'المركز الأول' : `ضمن أول ${track.targetRank}`;
      api.onGoal(`المستوى ${level}/30 · ${W_INFO.name} — ${track.trackName} (${goalRankTxt})`);
      refreshCoinsBadge();
      updateNitroButtonUI();
    }

    function updateNitroButtonUI() {
      const pct = Math.round(Phys.clamp(nitro, 0, 100));
      if (nitroFillEl) nitroFillEl.style.width = `${pct}%`;
      const ready = nitroActive || pct >= 22;
      if (nitroLblEl) nitroLblEl.textContent = nitroActive ? 'انطلاق!' : `نيترو ${pct}%`;
      if (btnNitro) {
        btnNitro.style.opacity = ready ? '1' : '0.62';
        btnNitro.style.boxShadow = nitroActive
          ? '0 0 22px rgba(56,189,248,0.85), inset 0 1px 0 rgba(255,255,255,0.45)'
          : (pct >= 22 ? '0 0 14px rgba(14,165,233,0.45)' : 'none');
      }
    }

    /* ---------- Persistent Garage UI ---------- */
    function renderGarage() {
      refreshCoinsBadge();
      const rows = [
        { key: 'engine', icon: '⚡', title: 'المحرك والسرعة', lv: garage.engine, desc: 'سرعة قصوى وتسارع أقوى' },
        { key: 'nitro', icon: '🔥', title: 'نظام النيترو', lv: garage.nitro, desc: 'دفعة نيترو أطول وشحن أسرع' },
        { key: 'grip', icon: '🛞', title: 'إطارات الدريفت', lv: garage.grip, desc: 'ثبات عالي بالمنعطفات' }
      ];
      garageEl.innerHTML = `
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-black text-amber-300">🔧 ورشة السوبركار</h3>
            <span class="px-2.5 py-1 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-extrabold tabular-nums">🪙 ${garage.coins}</span>
          </div>

          <div class="space-y-2">
            ${rows.map(r => {
              const maxed = r.lv >= 5;
              const cost = upgradeCost(r.lv);
              const canBuy = !maxed && garage.coins >= cost;
              return `
                <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <div class="text-right">
                    <div class="text-xs font-black">${r.icon} ${r.title} <span class="text-sky-300">م${r.lv}/5</span></div>
                    <div class="text-[10px] text-slate-400">${r.desc}</div>
                  </div>
                  <button type="button" data-upg="${r.key}" ${canBuy ? '' : 'disabled'}
                    class="btn-tactile shrink-0 px-3 py-1.5 rounded-xl text-xs font-black ${
                      maxed
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                        : canBuy
                          ? 'bg-amber-500 text-slate-950 shadow'
                          : 'bg-white/10 text-slate-400 opacity-60'
                    }">
                    ${maxed ? 'أقصى حد ✓' : `ترقية 🪙${cost}`}
                  </button>
                </div>`;
            }).join('')}
          </div>

          <div class="space-y-1.5">
            <div class="text-xs font-black text-slate-200 text-right">🎨 ألوان السيارة</div>
            <div class="grid grid-cols-3 gap-2">
              ${SKINS.map(sk => {
                const owned = garage.ownedSkins.includes(sk.id);
                const selected = garage.skin === sk.id;
                const canUnlock = !owned && garage.coins >= sk.cost;
                return `
                  <button type="button" data-skin="${sk.id}"
                    class="btn-tactile p-2 rounded-xl border text-center flex flex-col items-center gap-1 ${
                      selected
                        ? 'bg-sky-500/25 border-sky-400 ring-1 ring-sky-300/50'
                        : 'bg-white/5 border-white/15'
                    }">
                    <span class="w-7 h-3.5 rounded-full border border-white/30" style="background:linear-gradient(90deg,${sk.light},${sk.mid},${sk.dark})"></span>
                    <span class="text-[10px] font-extrabold leading-tight">${sk.name}</span>
                    <span class="text-[10px] ${selected ? 'text-sky-300' : owned ? 'text-emerald-300' : canUnlock ? 'text-amber-300' : 'text-slate-400'} font-bold">
                      ${selected ? 'مختار ✓' : owned ? 'تحديد' : `🪙 ${sk.cost}`}
                    </span>
                  </button>`;
              }).join('')}
            </div>
          </div>
        </div>

        <button type="button" data-close-garage class="btn-tactile w-full mt-3 py-2.5 rounded-xl bg-gradient-to-b from-sky-400 to-sky-600 text-white text-sm font-black shadow-lg">
          عودة للسباق ▶
        </button>
      `;

      garageEl.querySelectorAll('[data-upg]').forEach(btn => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.upg;
          const cost = upgradeCost(garage[key]);
          if (garage[key] < 5 && garage.coins >= cost) {
            garage.coins -= cost;
            garage[key] += 1;
            saveGarage(garage);
            SFX.win();
            haptic(14);
            renderGarage();
          }
        });
      });

      garageEl.querySelectorAll('[data-skin]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.skin);
          const sk = SKINS[id];
          if (!sk) return;
          if (garage.ownedSkins.includes(id)) {
            garage.skin = id;
            saveGarage(garage);
            SFX.tap();
            renderGarage();
          } else if (garage.coins >= sk.cost) {
            garage.coins -= sk.cost;
            garage.ownedSkins.push(id);
            garage.skin = id;
            saveGarage(garage);
            SFX.win();
            haptic(14);
            renderGarage();
          }
        });
      });

      const closeBtn = garageEl.querySelector('[data-close-garage]');
      if (closeBtn) closeBtn.addEventListener('click', closeGarage);
    }

    function openGarage() {
      SFX.tap();
      garageOpen = true;
      renderGarage();
      garageEl.classList.remove('hidden');
    }
    function closeGarage() {
      SFX.tap();
      garageOpen = false;
      garageEl.classList.add('hidden');
      lastTs = 0;
    }

    if (openGarageBtn) openGarageBtn.addEventListener('click', openGarage);

    /* ---------- Pointer & Keyboard Input ---------- */
    function bindHold(el, key) {
      if (!el) return;
      const down = (e) => { e.preventDefault(); input[key] = true; if (key === 'nitro') triggerNitro(); };
      const up = () => { input[key] = false; };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    }
    bindHold(btnLeft, 'left');
    bindHold(btnRight, 'right');
    bindHold(btnNitro, 'nitro');

    let dragStartX = 0;
    let dragBasePlayerX = 0;
    const onCanvasDown = (e) => {
      if (paused || garageOpen || phase === 'done') return;
      const rect = canvas.getBoundingClientRect();
      input.dragActive = true;
      dragStartX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      dragBasePlayerX = playerX;
    };
    const onCanvasMove = (e) => {
      if (!input.dragActive || paused || garageOpen) return;
      const rect = canvas.getBoundingClientRect();
      const curX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const delta = (curX - dragStartX) / (W * 0.36);
      input.dragTargetX = Phys.clamp(dragBasePlayerX + delta, -1.45, 1.45);
    };
    const onCanvasUp = () => { input.dragActive = false; };
    canvas.addEventListener('pointerdown', onCanvasDown);
    canvas.addEventListener('pointermove', onCanvasMove);
    canvas.addEventListener('pointerup', onCanvasUp);
    canvas.addEventListener('pointercancel', onCanvasUp);

    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') input.brake = true;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        input.nitro = true;
        triggerNitro();
      }
    };
    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') input.brake = false;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') input.nitro = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    /* ---------- Physics & Race Update ---------- */
    function getSegment(z) {
      const idx = Math.max(0, Math.min(track.segments.length - 1, Math.floor(z / SEG_LEN)));
      return track.segments[idx];
    }

    function finishRace() {
      phase = 'done';
      nitroActive = false;
      const won = currentRank <= track.targetRank;
      const stars = currentRank === 1 ? 3 : (currentRank === 2 ? 2 : 1);
      const rankBonus = currentRank === 1 ? 1200 : currentRank === 2 ? 750 : currentRank === 3 ? 450 : 150;
      const timeBonus = Math.max(0, Math.round((65 - raceTime) * 18));
      const finalScore = Math.max(100, Math.round(score + rankBonus + timeBonus));
      score = finalScore;
      api.onScore(finalScore);

      // Award persistent garage coins!
      const prizeCoins = won
        ? (currentRank === 1 ? 75 + level * 4 : 45 + level * 2)
        : 20 + Math.floor(level);
      const totalEarnedCoins = raceCoins + prizeCoins;
      garage.coins += totalEarnedCoins;
      saveGarage(garage);
      refreshCoinsBadge();

      if (won) {
        SFX.win();
        haptic(25);
        api.onLevelComplete(level, finalScore, stars);
        const rankLabel = currentRank === 1 ? '🏆 المركز الأول!' : `🥈 المركز ${currentRank}`;
        overlay.show({
          stars,
          title: rankLabel,
          subtitle: `${track.trackName} · كسبت 🪙 +${totalEarnedCoins} عملة للورشة!`,
          scoreText: `النتيجة: ${finalScore} · الزمن: ${raceTime.toFixed(1)}ث`,
          buttonText: level < 30 ? `المستوى ${level + 1} ▶` : 'إعادة النهائي ↻',
          onAction: () => { if (level < 30) api.goToLevel(level + 1); else resetRace(); },
          secondaryText: '🔧 الورشة',
          onSecondary: () => { overlay.hide(); openGarage(); }
        });
      } else {
        SFX.gameover();
        haptic(30);
        const isNewBest = api.onGameOver(finalScore);
        overlay.show({
          icon: '🏁',
          isNewBest,
          title: `أنهيت بالمركز ${currentRank}`,
          subtitle: `المطلوب ${track.targetRank === 1 ? 'المركز الأول' : `أول ${track.targetRank}`} · ربحت 🪙 +${totalEarnedCoins} لتطوير سيارتك!`,
          scoreText: `النتيجة: ${finalScore}`,
          buttonText: 'إعادة السباق ↻',
          onAction: resetRace,
          secondaryText: '🔧 تطوير السيارة',
          onSecondary: () => { overlay.hide(); openGarage(); }
        });
      }
    }

    function update(dt) {
      elapsed += dt;

      // Ambient snow/particles
      if (W_INFO.weather === 'snow') {
        for (let i = 0; i < snowParticles.length; i++) {
          const p = snowParticles[i];
          p.x += (p.vx - steerVal * 45) * dt;
          p.y += (p.vy + speed * 0.012) * dt;
          if (p.y > H) { p.y = -4; p.x = Math.random() * W; }
          if (p.x < 0) p.x += W;
          if (p.x > W) p.x -= W;
        }
      }

      // Update sparks
      for (let i = driftSparks.length - 1; i >= 0; i--) {
        const sp = driftSparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 320 * dt;
        sp.life -= dt;
        if (sp.life <= 0) driftSparks.splice(i, 1);
      }

      fx.update(dt);

      if (phase === 'countdown') {
        countdown -= dt;
        const ci = Math.ceil(countdown);
        if (ci < lastCountInt && ci >= 1) {
          lastCountInt = ci;
          SFX.tap();
          haptic(8);
        }
        if (countdown <= 0) {
          phase = 'racing';
          SFX.launch();
          haptic(16);
          fx.popup(W * 0.5, H * 0.44, 'انطلق! 🏁', '#fde047', 24);
        }
        return;
      }

      if (phase !== 'racing') return;

      raceTime += dt;
      if (hitCooldown > 0) hitCooldown = Math.max(0, hitCooldown - dt);
      if (boostPadTimer > 0) boostPadTimer = Math.max(0, boostPadTimer - dt);

      const st = getStats();
      const playerSeg = getSegment(posZ);
      const nextSeg = getSegment(posZ + SEG_LEN * 2);

      // Steering (Keyboard/Buttons + Direct Drag)
      let targetSteer = 0;
      if (input.left) targetSteer -= 1;
      if (input.right) targetSteer += 1;
      if (input.dragActive) {
        const diff = input.dragTargetX - playerX;
        targetSteer = Phys.clamp(diff * 3.4, -1, 1);
      }
      steerVal = Phys.lerp(steerVal, targetSteer, Math.min(1, dt * 11));

      // Speed, Nitro & Acceleration
      if (nitroActive) {
        nitro -= st.nitroDrain * dt;
        if (nitro <= 0) { nitro = 0; nitroActive = false; }
      } else {
        // Gentle passive trickle + drift/slipstream charges fast
        nitro = Math.min(100, nitro + (3.2 * st.nitroGain) * dt);
      }

      const offRoad = Math.abs(playerX) > 1.04 && playerY <= 1;
      let maxSpd = st.topSpeedBase;
      if (nitroActive) maxSpd *= st.nitroMult;
      if (boostPadTimer > 0) maxSpd *= 1.24;
      if (slipstream > 0.25) maxSpd *= (1 + slipstream * 0.14);
      if (offRoad) maxSpd *= (0.66 + (garage.grip - 1) * 0.04);

      if (input.brake) {
        speed = Math.max(2400, speed - st.accelBase * 1.45 * dt);
      } else if (speed < maxSpd) {
        const accelBoost = (nitroActive || boostPadTimer > 0) ? 2.15 : 1;
        speed = Math.min(maxSpd, speed + st.accelBase * accelBoost * dt);
      } else {
        speed = Phys.lerp(speed, maxSpd, Math.min(1, dt * 3.4));
      }

      const speedRatio = Phys.clamp(speed / st.topSpeedBase, 0, 1.5);
      nitroFOV = Phys.lerp(nitroFOV, (nitroActive || boostPadTimer > 0) ? 1 : 0, Math.min(1, dt * 7));

      // Lateral Movement + Centrifugal Curve Force + Smart Drift!
      const steerPower = (2.15 + (garage.grip - 1) * 0.14) * (0.45 + 0.55 * Math.min(1, speedRatio));
      const centrifugal = (playerSeg.curve * speedRatio * speedRatio * 0.44) / st.gripFactor;
      playerX += (steerVal * steerPower - centrifugal) * dt;
      playerX = Phys.clamp(playerX, -1.68, 1.68);

      // Drift detection: steering sharply while curving at high speed!
      const curvingHard = Math.abs(playerSeg.curve) > 1.15 && Math.abs(steerVal) > 0.35 && speedRatio > 0.65 && playerY <= 2;
      if (curvingHard) {
        driftAmt = Phys.lerp(driftAmt, 1, Math.min(1, dt * 6.5));
        driftDir = Math.sign(steerVal);
        driftTimer += dt;
        nitro = Math.min(100, nitro + 18 * st.nitroGain * dt);
        score += 35 * dt;
        // Emit sparks from rear wheels
        if (Math.random() < 0.72) {
          const sx = W * 0.5 + (Math.random() < 0.5 ? -26 : 26) + steerVal * 8;
          const sy = H * 0.85;
          driftSparks.push({
            x: sx, y: sy,
            vx: -driftDir * (60 + Math.random() * 110) + (Math.random() - 0.5) * 40,
            vy: -40 - Math.random() * 85,
            life: 0.25 + Math.random() * 0.18,
            maxLife: 0.43,
            color: driftTimer > 0.7 ? '#38bdf8' : '#fbbf24'
          });
        }
      } else {
        if (driftTimer > 0.55) {
          // Drift Exit Mini-Boost!
          boostPadTimer = Math.max(boostPadTimer, 0.55);
          score += 90;
          SFX.combo(2);
          fx.popup(W * 0.5, H * 0.62, 'دريفت أسطوري! ⚡', '#fbbf24', 16);
        }
        driftTimer = 0;
        driftAmt = Phys.lerp(driftAmt, 0, Math.min(1, dt * 8));
      }

      // Airborne Jump Physics
      if (playerY > 0 || playerVY > 0) {
        playerY += playerVY * dt;
        playerVY -= 2850 * dt;
        if (playerY <= 0) {
          playerY = 0;
          playerVY = 0;
          fx.shake(5);
          SFX.wood();
        }
      }

      // Advance Z
      posZ += speed * dt;
      skyOffset += playerSeg.curve * speedRatio * dt * 190;
      const slope = (nextSeg.p1.world.y - playerSeg.p1.world.y) / (SEG_LEN * 2);
      hillPitch = Phys.lerp(hillPitch, Phys.clamp(slope * 36, -34, 34), Math.min(1, dt * 5));
      score += (speed / 120) * dt;

      // Check Boost Pads & Jump Ramps on current segment
      if (playerSeg.pad && playerY <= 6 && Math.abs(playerX - playerSeg.pad.x) < 0.36) {
        if (playerSeg.pad.type === 'boost' && boostPadTimer < 0.35) {
          boostPadTimer = 0.85;
          nitro = Math.min(100, nitro + 12);
          score += 75;
          SFX.swoosh();
          haptic(10);
          fx.popup(W * 0.5, H * 0.56, 'تسريع فائق! ⚡', '#38bdf8', 16);
        } else if (playerSeg.pad.type === 'ramp' && playerY <= 4 && playerVY <= 0) {
          playerVY = 1120;
          nitro = Math.min(100, nitro + 18);
          score += 140;
          SFX.launch();
          haptic(14);
          fx.popup(W * 0.5, H * 0.5, 'قفزة هوائية! 🚀', '#fde047', 18);
        }
      }

      // Check Collectible Coins & Nitro Cells
      for (let idx = Math.max(0, playerSeg.index - 1); idx <= Math.min(track.segments.length - 1, playerSeg.index + 1); idx++) {
        const items = track.segments[idx].items;
        for (let j = 0; j < items.length; j++) {
          const it = items[j];
          if (it.collected) continue;
          if (Math.abs(playerX - it.x) < 0.33 && playerY < 260) {
            it.collected = true;
            if (it.type === 'coin') {
              raceCoins += 10;
              score += 50;
              SFX.merge(4);
              fx.burst(W * 0.5, H * 0.78, '#fbbf24', 8, 120, 200);
            } else if (it.type === 'nitro') {
              nitro = Math.min(100, nitro + 36);
              score += 90;
              SFX.shield();
              haptic(10);
              fx.burst(W * 0.5, H * 0.78, '#38bdf8', 12, 140, 180);
              fx.popup(W * 0.5, H * 0.62, '+نيترو 🔋', '#38bdf8', 15);
            }
          }
        }
      }

      // Update AI Rivals, Slipstream & Collisions
      let aheadCount = 0;
      let draftingNow = false;
      for (let i = 0; i < rivals.length; i++) {
        const rv = rivals[i];
        // Subtle fair rubber-banding so races stay thrilling wheel-to-wheel
        const dz = rv.z - posZ;
        let targetSpd = rv.maxSpeed;
        if (dz > 5500) targetSpd *= 0.88; // don't run away unfairly
        else if (dz < -4800) targetSpd *= 1.07; // keep pressure from behind
        rv.speed = Phys.lerp(rv.speed, targetSpd, Math.min(1, dt * 2.2));
        rv.z += rv.speed * dt;

        // Smooth racing line weave
        rv.weavePhase += dt * (0.7 + (i % 3) * 0.25);
        const rSeg = getSegment(rv.z);
        rv.targetX = Phys.clamp(Math.sin(rv.weavePhase) * 0.58 - rSeg.curve * 0.06, -0.78, 0.78);
        rv.x = Phys.lerp(rv.x, rv.targetX, Math.min(1, dt * 2.1));

        if (rv.z > posZ) aheadCount++;

        // Slipstream detection when right behind a rival
        if (dz > 280 && dz < 2300 && Math.abs(rv.x - playerX) < 0.28 && playerY <= 40) {
          draftingNow = true;
        }

        // Collision check (only when on ground)
        if (Math.abs(rv.z - posZ) < 165 && Math.abs(rv.x - playerX) < 0.30 && playerY < 130) {
          if (nitroActive) {
            // Nitro ram shoves rival aside cleanly!
            rv.x = Phys.clamp(rv.x + (rv.x >= playerX ? 0.45 : -0.45), -0.9, 0.9);
            rv.speed *= 0.78;
            if (hitCooldown <= 0) {
              hitCooldown = 0.4;
              score += 130;
              SFX.combo(3);
              fx.shake(6);
              fx.burst(W * 0.5, H * 0.74, '#38bdf8', 12, 160, 220);
              fx.popup(W * 0.5, H * 0.54, 'تجاوز ناري! 🔥', '#38bdf8', 16);
            }
          } else if (hitCooldown <= 0) {
            hitCooldown = 0.55;
            speed = Math.max(3200, speed * 0.78);
            playerX = Phys.clamp(playerX + (playerX >= rv.x ? 0.22 : -0.22), -1.45, 1.45);
            SFX.hit();
            haptic(18);
            fx.shake(8);
            fx.burst(W * 0.5, H * 0.76, '#f97316', 12, 150, 260);
          }
        }
      }

      if (draftingNow) {
        slipstream = Math.min(1, slipstream + dt * 1.6);
        nitro = Math.min(100, nitro + 10 * st.nitroGain * dt);
      } else {
        slipstream = Math.max(0, slipstream - dt * 2.2);
      }

      currentRank = aheadCount + 1;
      if (currentRank < prevRank) {
        overtakes += (prevRank - currentRank);
        score += 110;
        SFX.combo(Math.min(5, overtakes + 1));
        fx.popup(W * 0.5, H * 0.48, currentRank === 1 ? 'المركز الأول! 👑' : `تقدمت للمركز ${currentRank}!`, '#4ade80', 16);
      }
      prevRank = currentRank;

      const roundedScore = Math.floor(score);
      if (roundedScore !== lastScoreSent) {
        lastScoreSent = roundedScore;
        api.onScore(roundedScore);
      }
      updateNitroButtonUI();

      // Check Finish Line!
      if (posZ >= track.totalLength) {
        finishRace();
      }
    }

    /* ---------- 3D Projection & Rendering Helpers ---------- */
    function projectPoint(p, camX, camY, camZ, camD) {
      p.camera.x = (p.world.x || 0) - camX;
      p.camera.y = (p.world.y || 0) - camY;
      p.camera.z = (p.world.z || 0) - camZ;
      const cz = Math.max(1, p.camera.z);
      p.screen.scale = camD / cz;
      p.screen.x = W * 0.5 + p.screen.scale * p.camera.x * (W * 0.5);
      p.screen.y = H * 0.44 + hillPitch - p.screen.scale * p.camera.y * (H * 0.5);
      p.screen.w = p.screen.scale * ROAD_W * (W * 0.5);
    }

    function drawQuad(x1, y1, w1, x2, y2, w2, col) {
      if (!Number.isFinite(y1) || !Number.isFinite(y2) || Math.abs(y1 - y2) < 0.08) return;
      const yb = y1 + 0.85;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x1 - w1, yb);
      ctx.lineTo(x1 + w1, yb);
      ctx.lineTo(x2 + w2, y2);
      ctx.lineTo(x2 - w2, y2);
      ctx.closePath();
      ctx.fill();
    }

    /* ---------- Parallax 3D Skybox & Horizon ---------- */
    function drawSkybox(horizonY) {
      const hy = Phys.clamp(horizonY, H * 0.22, H * 0.62);
      const sg = ctx.createLinearGradient(0, 0, 0, hy + 20);
      sg.addColorStop(0, W_INFO.skyTop);
      sg.addColorStop(0.58, W_INFO.skyMid);
      sg.addColorStop(1, W_INFO.skyBot);
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, W, hy + 22);

      // Sun / Moon + Volumetric Glow
      const sunX = ((W * 0.52 - skyOffset * 0.14) % (W * 1.4) + W * 1.4) % (W * 1.4) - W * 0.2;
      const sunY = hy * 0.52;
      Draw.ambientGlow(ctx, sunX, sunY, 96, W_INFO.sunGlow, 0.36);
      ctx.fillStyle = W_INFO.sunCol;
      ctx.beginPath();
      ctx.arc(sunX, sunY, W_INFO.weather === 'neon' ? 22 : 30, 0, Math.PI * 2);
      ctx.fill();

      // World-specific sky accents
      if (W_INFO.weather === 'sun') {
        Draw.godRays(ctx, W, hy + 30, elapsed, 'rgba(255,244,196,0.08)', 3);
      } else if (W_INFO.weather === 'neon') {
        // Stars
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        for (let i = 0; i < 24; i++) {
          const sx = ((i * 67 - skyOffset * 0.08) % W + W) % W;
          const sy = 10 + (i * 29) % Math.max(20, Math.floor(hy * 0.65));
          ctx.fillRect(sx, sy, 1.8, 1.8);
        }
      } else {
        // Aurora polar curtains (emerald + cyan twilight bands)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let b = 0; b < 3; b++) {
          const ag = ctx.createLinearGradient(0, 12 + b * 14, 0, hy * 0.78);
          ag.addColorStop(0, 'rgba(0,0,0,0)');
          ag.addColorStop(0.5, b === 1 ? 'rgba(56,189,248,0.16)' : 'rgba(52,211,153,0.18)');
          ag.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = ag;
          ctx.beginPath();
          ctx.moveTo(0, hy * 0.75);
          for (let x = 0; x <= W; x += 40) {
            const wave = Math.sin(x * 0.015 + elapsed * 0.9 + b * 2.1) * 16;
            ctx.lineTo(x, 28 + b * 16 + wave);
          }
          ctx.lineTo(W, hy * 0.75);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Far Parallax Mountains / City Skyline
      const farShift = ((skyOffset * 0.25) % W + W) % W;
      ctx.fillStyle = W_INFO.mountainFar;
      ctx.beginPath();
      ctx.moveTo(0, hy + 18);
      if (W_INFO.propSet === 'tokyo') {
        // Glowing Cyberpunk City Skyline
        for (let x = -40; x <= W + 60; x += 26) {
          const idx = Math.floor((x + farShift) / 26);
          const bh = 28 + Math.abs(Math.sin(idx * 1.73) * 62);
          ctx.lineTo(x, hy + 6 - bh);
          ctx.lineTo(x + 22, hy + 6 - bh);
          ctx.lineTo(x + 22, hy + 8);
        }
      } else {
        for (let x = 0; x <= W + 24; x += 24) {
          const wx = x + farShift;
          const mh = 26 + Math.abs(Math.sin(wx * 0.0085)) * 46 + Math.cos(wx * 0.019) * 14;
          ctx.lineTo(x, hy + 6 - mh);
        }
      }
      ctx.lineTo(W, hy + 18);
      ctx.closePath();
      ctx.fill();

      // Lit windows on Tokyo Skyline
      if (W_INFO.propSet === 'tokyo') {
        ctx.fillStyle = 'rgba(56,189,248,0.45)';
        for (let x = 8; x < W; x += 26) {
          const idx = Math.floor((x + farShift) / 26);
          const bh = 24 + Math.abs(Math.sin(idx * 1.73) * 52);
          if (bh > 40) {
            ctx.fillRect(x, hy - bh + 12, 5, 3);
            ctx.fillRect(x + 8, hy - bh + 20, 5, 3);
          }
        }
      }

      // Near Parallax Ridge
      const nearShift = ((skyOffset * 0.45) % W + W) % W;
      ctx.fillStyle = W_INFO.mountainNear;
      ctx.beginPath();
      ctx.moveTo(0, hy + 18);
      for (let x = 0; x <= W + 20; x += 20) {
        const wx = x + nearShift;
        const mh = 12 + Math.abs(Math.sin(wx * 0.013 + 1.2)) * 22;
        ctx.lineTo(x, hy + 8 - mh);
      }
      ctx.lineTo(W, hy + 18);
      ctx.closePath();
      ctx.fill();

      // Base Ground Fill below horizon
      ctx.fillStyle = W_INFO.grassB;
      ctx.fillRect(0, hy, W, H - hy);
    }

    /* ---------- 3D Roadside Props & Overhead Arches ---------- */
    function drawArch(seg) {
      const s = seg.p1.screen;
      if (!s || !Number.isFinite(s.w) || s.w < 12 || s.y > H + 40) return;
      const w = s.w;
      const h = w * 0.85;
      const pillW = Math.max(3, w * 0.11);
      const xL = s.x - w * 1.06;
      const xR = s.x + w * 1.06;
      const topY = s.y - h;

      ctx.save();
      if (seg.clip > 0 && seg.clip < H) {
        ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
      }
      // Pillars
      ctx.fillStyle = seg.arch === 'finish' ? '#f8fafc' : '#1e293b';
      ctx.fillRect(xL - pillW * 0.5, topY, pillW, h);
      ctx.fillRect(xR - pillW * 0.5, topY, pillW, h);

      // Top Beam
      const beamH = Math.max(5, h * 0.22);
      if (seg.arch === 'start' || seg.arch === 'finish') {
        // Checkered Racing Banner!
        const cols = 10;
        const cellW = (xR - xL + pillW) / cols;
        for (let c = 0; c < cols; c++) {
          for (let r = 0; r < 2; r++) {
            ctx.fillStyle = (c + r) % 2 === 0 ? '#ffffff' : '#0f172a';
            ctx.fillRect(xL - pillW * 0.5 + c * cellW, topY + r * (beamH * 0.5), cellW + 0.5, beamH * 0.5 + 0.5);
          }
        }
        // Traffic Lights on Start Arch
        if (seg.arch === 'start' && w > 36) {
          const lit = phase === 'racing' ? 3 : Math.max(0, 3 - Math.ceil(countdown));
          for (let l = 0; l < 3; l++) {
            const lx = s.x + (l - 1) * (w * 0.22);
            const ly = topY + beamH + Math.max(4, beamH * 0.45);
            const rad = Math.max(2.5, beamH * 0.28);
            ctx.fillStyle = phase === 'racing' ? '#22c55e' : (l < lit ? '#ef4444' : '#334155');
            ctx.beginPath(); ctx.arc(lx, ly, rad, 0, Math.PI * 2); ctx.fill();
          }
        }
      } else {
        // Glowing Highway Gantry / Ice Arch
        ctx.fillStyle = W_INFO.archCol;
        ctx.fillRect(xL - pillW * 0.5, topY, xR - xL + pillW, beamH);
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fillRect(xL, topY + beamH * 0.25, xR - xL, Math.max(1.5, beamH * 0.22));
      }
      ctx.restore();
    }

    function drawProp(type, x, y, scale, clipY) {
      const sz = scale * W * 0.16;
      if (!Number.isFinite(sz) || sz < 2.5 || sz > W * 1.4 || x < -sz || x > W + sz) return;
      ctx.save();
      if (clipY > 0 && clipY < H) {
        ctx.beginPath(); ctx.rect(0, 0, W, clipY); ctx.clip();
      }
      ctx.translate(x, y);

      if (type === 'palm') {
        const h = sz * 2.15;
        const sway = Math.sin(elapsed * 2 + x * 0.02) * sz * 0.1;
        // Curved trunk
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = Math.max(2, sz * 0.18);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(sway * 0.5, -h * 0.5, sway, -h);
        ctx.stroke();
        // Lush palm fronds
        ctx.fillStyle = '#16a34a';
        for (let f = 0; f < 5; f++) {
          const ang = -Math.PI * 0.85 + f * 0.62;
          ctx.save();
          ctx.translate(sway, -h);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.ellipse(sz * 0.45, 0, sz * 0.55, Math.max(1.5, sz * 0.14), 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (type === 'resort' || type === 'tower') {
        const bw = sz * 1.15;
        const bh = type === 'tower' ? sz * 2.9 : sz * 1.85;
        const bg = ctx.createLinearGradient(-bw * 0.5, -bh, bw * 0.5, 0);
        if (type === 'tower') {
          bg.addColorStop(0, '#312e81'); bg.addColorStop(1, '#0f172a');
        } else {
          bg.addColorStop(0, '#fed7aa'); bg.addColorStop(1, '#c2410c');
        }
        ctx.fillStyle = bg;
        ctx.fillRect(-bw * 0.5, -bh, bw, bh);
        // Lit windows
        ctx.fillStyle = type === 'tower' ? '#38bdf8' : '#fef08a';
        const rows = Math.min(6, Math.max(2, Math.floor(bh / Math.max(6, sz * 0.35))));
        for (let r = 0; r < rows; r++) {
          const wy = -bh + (r + 0.4) * (bh / (rows + 0.5));
          ctx.fillRect(-bw * 0.34, wy, bw * 0.24, Math.max(1.5, bh * 0.05));
          ctx.fillRect(bw * 0.1, wy, bw * 0.24, Math.max(1.5, bh * 0.05));
        }
        if (type === 'tower') {
          ctx.fillStyle = '#f43f5e';
          ctx.fillRect(-bw * 0.5, -bh, bw, Math.max(2, bh * 0.04));
        }
      } else if (type === 'neon_sign' || type === 'billboard') {
        const bw = sz * 1.3;
        const bh = sz * 0.72;
        const poleH = sz * 1.15;
        ctx.fillStyle = '#475569';
        ctx.fillRect(-sz * 0.08, -poleH, sz * 0.16, poleH);
        ctx.fillStyle = type === 'neon_sign' ? '#0f172a' : '#1e293b';
        ctx.fillRect(-bw * 0.5, -poleH - bh, bw, bh);
        ctx.strokeStyle = type === 'neon_sign' ? '#06b6d4' : '#f59e0b';
        ctx.lineWidth = Math.max(1.5, sz * 0.09);
        ctx.strokeRect(-bw * 0.5, -poleH - bh, bw, bh);
        ctx.fillStyle = type === 'neon_sign' ? '#f43f5e' : '#fbbf24';
        ctx.fillRect(-bw * 0.34, -poleH - bh * 0.62, bw * 0.68, Math.max(2, bh * 0.24));
      } else if (type === 'lamp') {
        const h = sz * 1.9;
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-sz * 0.05, -h, Math.max(1.5, sz * 0.1), h);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, -h, Math.max(2, sz * 0.16), 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'pine') {
        const h = sz * 2.1;
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-sz * 0.12, -h * 0.25, sz * 0.24, h * 0.25);
        for (let k = 0; k < 3; k++) {
          const ly = -h * (0.22 + k * 0.25);
          const lw = sz * (0.72 - k * 0.16);
          ctx.fillStyle = k === 2 ? '#e2e8f0' : '#0f766e';
          ctx.beginPath();
          ctx.moveTo(0, ly - h * 0.36);
          ctx.lineTo(-lw, ly);
          ctx.lineTo(lw, ly);
          ctx.closePath();
          ctx.fill();
        }
      } else if (type === 'chalet') {
        const bw = sz * 1.3;
        const bh = sz * 1.05;
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-bw * 0.5, -bh, bw, bh);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(0, -bh * 1.65);
        ctx.lineTo(-bw * 0.68, -bh);
        ctx.lineTo(bw * 0.68, -bh);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-bw * 0.18, -bh * 0.62, bw * 0.36, bh * 0.34);
      } else if (type === 'ice_rock') {
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.moveTo(-sz * 0.55, 0);
        ctx.lineTo(-sz * 0.18, -sz * 1.35);
        ctx.lineTo(sz * 0.28, -sz * 0.95);
        ctx.lineTo(sz * 0.55, 0);
        ctx.closePath();
        ctx.fill();
      } else if (type === 'yacht') {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(-sz * 0.8, 0);
        ctx.lineTo(sz * 0.8, 0);
        ctx.lineTo(sz * 0.55, -sz * 0.3);
        ctx.lineTo(-sz * 0.6, -sz * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(0, -sz * 0.3);
        ctx.lineTo(0, -sz * 1.25);
        ctx.lineTo(sz * 0.45, -sz * 0.35);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    function drawItem(it, x, y, scale, clipY) {
      const r = scale * W * 0.065;
      if (!Number.isFinite(r) || r < 2 || r > 42) return;
      const bob = Math.sin(elapsed * 6 + x * 0.05) * r * 0.35;
      ctx.save();
      if (clipY > 0 && clipY < H) {
        ctx.beginPath(); ctx.rect(0, 0, W, clipY); ctx.clip();
      }
      const cy = y - r * 1.45 + bob;
      if (it.type === 'coin') {
        Draw.ambientGlow(ctx, x, cy, r * 1.9, '#fbbf24', 0.34);
        Draw.glossySphere(ctx, x, cy, r, '#fef9c3', '#f59e0b', '#92400e', false);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(x - r * 0.14, cy - r * 0.42, r * 0.28, r * 0.84);
      } else {
        // Glowing Blue Nitro Cell
        Draw.ambientGlow(ctx, x, cy, r * 2.2, '#38bdf8', 0.44);
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.roundRect(x - r * 0.65, cy - r * 1.05, r * 1.3, r * 2.0, Math.max(2, r * 0.4));
        ctx.fill();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = Math.max(1.2, r * 0.16);
        ctx.stroke();
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(x - r * 0.35, cy - r * 0.55, r * 0.7, r * 0.9);
      }
      ctx.restore();
    }

    /* ---------- 3D-Shaded Supercar Renderer (Player & Rivals) ---------- */
    function drawSupercar(cx, cy, carW, palette, opts) {
      if (!Number.isFinite(carW) || carW < 8 || carW > W * 1.3) return;
      const isPlayer = Boolean(opts && opts.isPlayer);
      const steer = (opts && opts.steer) || 0;
      const drift = (opts && opts.drift) || 0;
      const jumpH = (opts && opts.jumpH) || 0;
      const braking = Boolean(opts && opts.braking);
      const turbo = Boolean(opts && opts.turbo);
      const clipY = (opts && opts.clipY) || 0;

      const carH = carW * 0.52;
      const airOffset = jumpH * 0.16;
      const bounce = isPlayer && jumpH <= 1 ? Math.sin(elapsed * 28) * (speed > 2000 ? 1.1 : 0) : 0;

      ctx.save();
      if (clipY > 0 && clipY < H) {
        ctx.beginPath(); ctx.rect(0, 0, W, clipY); ctx.clip();
      }

      // Ground Contact Shadow (stays on road while car jumps!)
      const shScale = Math.max(0.55, 1 - airOffset / 180);
      ctx.fillStyle = `rgba(2, 6, 23, ${0.52 * shScale})`;
      ctx.beginPath();
      ctx.ellipse(cx + steer * carW * 0.04, cy + carH * 0.08, carW * 0.54 * shScale, Math.max(2, carH * 0.18 * shScale), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(cx, cy - airOffset + bounce);
      const tilt = steer * 0.075 + drift * Math.sign(steer || 1) * 0.065;
      ctx.rotate(tilt);

      const hw = carW * 0.5;
      const hh = carH;

      // Rear Wide Racing Tires
      const tw = carW * 0.19;
      const th = carH * 0.36;
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.roundRect(-hw * 0.96, -th * 0.82, tw, th, Math.max(2, tw * 0.25));
      ctx.roundRect(hw * 0.96 - tw, -th * 0.82, tw, th, Math.max(2, tw * 0.25));
      ctx.fill();
      // Tire specular tread band
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-hw * 0.92, -th * 0.62, tw * 0.72, th * 0.18);
      ctx.fillRect(hw * 0.92 - tw * 0.72, -th * 0.62, tw * 0.72, th * 0.18);

      // Carbon Lower Diffuser
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-hw * 0.74, -hh * 0.32, hw * 1.48, hh * 0.28, Math.max(2, carW * 0.04));
      ctx.fill();

      // Main Sculpted Supercar Lower Body
      const bodyGrad = ctx.createLinearGradient(0, -hh * 0.92, 0, -hh * 0.16);
      bodyGrad.addColorStop(0, palette.light);
      bodyGrad.addColorStop(0.45, palette.mid);
      bodyGrad.addColorStop(1, palette.dark);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.94, -hh * 0.26);
      ctx.lineTo(-hw * 0.88, -hh * 0.66);
      ctx.quadraticCurveTo(-hw * 0.72, -hh * 0.82, -hw * 0.45, -hh * 0.86);
      ctx.lineTo(hw * 0.45, -hh * 0.86);
      ctx.quadraticCurveTo(hw * 0.72, -hh * 0.82, hw * 0.88, -hh * 0.66);
      ctx.lineTo(hw * 0.94, -hh * 0.26);
      ctx.closePath();
      ctx.fill();

      // Racing Stripe Trim
      ctx.fillStyle = palette.trim;
      ctx.fillRect(-hw * 0.11 + steer * hw * 0.05, -hh * 0.85, hw * 0.22, hh * 0.56);

      // Sculpted Cabin & Tinted Rear Windshield
      const cabGrad = ctx.createLinearGradient(0, -hh * 1.24, 0, -hh * 0.74);
      cabGrad.addColorStop(0, '#38bdf8');
      cabGrad.addColorStop(0.32, '#0f172a');
      cabGrad.addColorStop(1, '#020617');
      ctx.fillStyle = cabGrad;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.58 + steer * hw * 0.04, -hh * 0.74);
      ctx.lineTo(-hw * 0.42 + steer * hw * 0.07, -hh * 1.16);
      ctx.quadraticCurveTo(steer * hw * 0.07, -hh * 1.26, hw * 0.42 + steer * hw * 0.07, -hh * 1.16);
      ctx.lineTo(hw * 0.58 + steer * hw * 0.04, -hh * 0.74);
      ctx.closePath();
      ctx.fill();

      // Clear-coat roof highlight
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = Math.max(1, carW * 0.018);
      ctx.beginPath();
      ctx.moveTo(-hw * 0.34 + steer * hw * 0.07, -hh * 1.15);
      ctx.lineTo(hw * 0.34 + steer * hw * 0.07, -hh * 1.15);
      ctx.stroke();

      // Raised Carbon GT Rear Wing / Spoiler
      const wingY = -hh * 0.98;
      ctx.fillStyle = '#090d16';
      ctx.fillRect(-hw * 0.46, wingY, hw * 0.08, hh * 0.22);
      ctx.fillRect(hw * 0.38, wingY, hw * 0.08, hh * 0.22);
      ctx.fillStyle = palette.wing;
      ctx.beginPath();
      ctx.roundRect(-hw * 0.84, wingY - hh * 0.09, hw * 1.68, Math.max(3, hh * 0.13), Math.max(1.5, carW * 0.02));
      ctx.fill();
      ctx.fillStyle = palette.trim;
      ctx.fillRect(-hw * 0.86, wingY - hh * 0.11, Math.max(2, hw * 0.08), hh * 0.19);
      ctx.fillRect(hw * 0.78, wingY - hh * 0.11, Math.max(2, hw * 0.08), hh * 0.19);

      // LED Wrap-Around Tail Lights
      const ledCol = (braking || drift > 0.35) ? '#ff2a55' : '#ef4444';
      ctx.fillStyle = ledCol;
      ctx.beginPath();
      ctx.roundRect(-hw * 0.84, -hh * 0.56, hw * 0.42, Math.max(2.5, hh * 0.13), 2);
      ctx.roundRect(hw * 0.42, -hh * 0.56, hw * 0.42, Math.max(2.5, hh * 0.13), 2);
      ctx.fill();
      if (isPlayer && (braking || drift > 0.35)) {
        Draw.ambientGlow(ctx, -hw * 0.62, -hh * 0.5, carW * 0.24, '#ff2a55', 0.45);
        Draw.ambientGlow(ctx, hw * 0.62, -hh * 0.5, carW * 0.24, '#ff2a55', 0.45);
      }

      // Twin Exhaust Pipes + Nitro Blue Plasma Flames!
      const exR = Math.max(2, carW * 0.055);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(-hw * 0.32, -hh * 0.22, exR, 0, Math.PI * 2);
      ctx.arc(hw * 0.32, -hh * 0.22, exR, 0, Math.PI * 2);
      ctx.fill();

      if (turbo) {
        const flen = hh * (0.65 + Math.sin(elapsed * 55) * 0.22);
        [-hw * 0.32, hw * 0.32].forEach(ex => {
          Draw.ambientGlow(ctx, ex, -hh * 0.15, carW * 0.32, '#38bdf8', 0.55);
          ctx.fillStyle = '#0ea5e9';
          ctx.beginPath();
          ctx.moveTo(ex - exR * 1.15, -hh * 0.2);
          ctx.lineTo(ex + exR * 1.15, -hh * 0.2);
          ctx.lineTo(ex, -hh * 0.2 + flen);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(ex - exR * 0.55, -hh * 0.2);
          ctx.lineTo(ex + exR * 0.55, -hh * 0.2);
          ctx.lineTo(ex, -hh * 0.2 + flen * 0.58);
          ctx.closePath();
          ctx.fill();
        });
      }

      // Boss Crown & Badge
      if (palette.boss && carW > 22) {
        Draw.crown(ctx, 0, -hh * 1.56, Math.min(14, carW * 0.14));
      }

      ctx.restore();
    }

    /* ---------- Master Frame Render ---------- */
    function render() {
      ctx.clearRect(0, 0, W, H);
      fx.beginShake(ctx);

      const baseSeg = getSegment(posZ);
      const basePercent = (posZ % SEG_LEN) / SEG_LEN;
      const playerSegY = Phys.lerp(baseSeg.p1.world.y, baseSeg.p2.world.y, basePercent);

      const camX = playerX * ROAD_W;
      const camY = playerSegY + CAM_H_BASE + playerY * 0.72;
      const camZ = posZ;
      const camD = 0.86 / (1 + nitroFOV * 0.22);

      // 1. Skybox & Horizon
      const horizonY = H * 0.44 + hillPitch;
      drawSkybox(horizonY);

      // 2. Project Road Front-to-Back & Draw Asphalt / Curbs / Lane Lines / Boost Pads
      let maxy = H;
      let x = 0;
      let dx = -(baseSeg.curve * basePercent);

      const visibleCount = Math.min(DRAW_DIST, track.segments.length - 1 - baseSeg.index);
      for (let n = 0; n < visibleCount; n++) {
        const seg = track.segments[baseSeg.index + n];
        projectPoint(seg.p1, camX - x, camY, camZ, camD);
        projectPoint(seg.p2, camX - x - dx, camY, camZ, camD);
        x += dx;
        dx += seg.curve;

        seg.clip = maxy;

        if (seg.p1.camera.z <= camD || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) {
          continue;
        }

        const p1 = seg.p1.screen;
        const p2 = seg.p2.screen;
        const rumble = seg.rumble;

        // Ground / Grass / Snow Verges
        ctx.fillStyle = rumble ? W_INFO.grassA : W_INFO.grassB;
        ctx.fillRect(0, p2.y, W, Math.max(0.5, p1.y - p2.y + 0.8));

        // Road Shoulders / Curbs
        drawQuad(p1.x, p1.y, p1.w * 1.16, p2.x, p2.y, p2.w * 1.16, rumble ? W_INFO.rumbleA : W_INFO.rumbleB);

        // Asphalt Surface
        const isFinishBand = seg.index === track.finishSegIdx || seg.index === track.finishSegIdx + 1;
        drawQuad(p1.x, p1.y, p1.w, p2.x, p2.y, p2.w, isFinishBand ? '#f8fafc' : (rumble ? W_INFO.roadA : W_INFO.roadB));

        // Finish Checkered Strip
        if (isFinishBand) {
          const checkCols = 8;
          for (let c = 0; c < checkCols; c += 2) {
            const f1 = -1 + (c / checkCols) * 2;
            const f2 = -1 + ((c + 1) / checkCols) * 2;
            const midF = (f1 + f2) * 0.5;
            const halfF = (f2 - f1) * 0.5;
            drawQuad(p1.x + p1.w * midF, p1.y, p1.w * halfF, p2.x + p2.w * midF, p2.y, p2.w * halfF, '#0f172a');
          }
        } else if (rumble) {
          // Glowing Dashed 3-Lane Dividers
          [-0.33, 0.33].forEach(lane => {
            drawQuad(
              p1.x + p1.w * lane, p1.y, Math.max(1, p1.w * 0.026),
              p2.x + p2.w * lane, p2.y, Math.max(0.8, p2.w * 0.026),
              W_INFO.laneCol
            );
          });
        }

        // Tokyo Wet Asphalt Neon Edge Glint
        if (W_INFO.weather === 'neon' && !isFinishBand) {
          drawQuad(p1.x - p1.w * 0.96, p1.y, p1.w * 0.028, p2.x - p2.w * 0.96, p2.y, p2.w * 0.028, 'rgba(56,189,248,0.65)');
          drawQuad(p1.x + p1.w * 0.96, p1.y, p1.w * 0.028, p2.x + p2.w * 0.96, p2.y, p2.w * 0.028, 'rgba(244,63,94,0.65)');
        }

        // On-Road Boost Pads & Jump Ramps
        if (seg.pad) {
          const px1 = p1.x + p1.w * seg.pad.x;
          const px2 = p2.x + p2.w * seg.pad.x;
          const pw1 = p1.w * 0.24;
          const pw2 = p2.w * 0.24;
          const padCol = seg.pad.type === 'boost'
            ? (Math.floor(elapsed * 12) % 2 === 0 ? '#38bdf8' : '#fde047')
            : '#f97316';
          drawQuad(px1, p1.y, pw1, px2, p2.y, pw2, padCol);
          drawQuad(px1, p1.y, pw1 * 0.55, px2, p2.y, pw2 * 0.55, '#ffffff');
        }

        maxy = p2.y;
      }

      // 3. Back-to-Front Painter's Pass: Arches, Roadside Props, Items & AI Rivals
      // Bucket rivals by segment index for accurate 3D occlusion!
      const rivalBuckets = new Map();
      for (let i = 0; i < rivals.length; i++) {
        const rv = rivals[i];
        const rIdx = Math.floor(rv.z / SEG_LEN);
        if (rIdx >= baseSeg.index && rIdx < baseSeg.index + visibleCount) {
          if (!rivalBuckets.has(rIdx)) rivalBuckets.set(rIdx, []);
          rivalBuckets.get(rIdx).push(rv);
        }
      }

      for (let n = visibleCount - 1; n >= 1; n--) {
        const segIdx = baseSeg.index + n;
        const seg = track.segments[segIdx];
        const s = seg.p1.screen;
        if (!s || !Number.isFinite(s.scale) || s.scale <= 0) continue;

        // Overhead Arch / Gantry / Start-Finish
        if (seg.arch) drawArch(seg);

        // Roadside Props
        for (let p = 0; p < seg.sprites.length; p++) {
          const sp = seg.sprites[p];
          const sx = s.x + s.w * sp.x;
          drawProp(sp.type, sx, s.y, s.scale * 1180 * sp.scale, seg.clip);
        }

        // Collectibles
        for (let k = 0; k < seg.items.length; k++) {
          const it = seg.items[k];
          if (it.collected) continue;
          const ix = s.x + s.w * it.x;
          drawItem(it, ix, s.y, s.scale * 1150, seg.clip);
        }

        // AI Rivals on this segment
        const bucket = rivalBuckets.get(segIdx);
        if (bucket) {
          for (let b = 0; b < bucket.length; b++) {
            const rv = bucket[b];
            const pct = (rv.z % SEG_LEN) / SEG_LEN;
            const rx = Phys.lerp(seg.p1.screen.x, seg.p2.screen.x, pct) + Phys.lerp(seg.p1.screen.w, seg.p2.screen.w, pct) * rv.x;
            const ry = Phys.lerp(seg.p1.screen.y, seg.p2.screen.y, pct);
            const rw = Phys.lerp(seg.p1.screen.w, seg.p2.screen.w, pct) * 0.56;
            drawSupercar(rx, ry, rw, rv.palette, {
              isPlayer: false,
              steer: (rv.targetX - rv.x) * 1.4,
              turbo: rv.isBoss && Math.sin(elapsed * 3) > 0.3,
              clipY: seg.clip
            });
          }
        }
      }

      // 4. Slipstream Wind Lines
      if (slipstream > 0.2) {
        ctx.save();
        ctx.strokeStyle = `rgba(255,255,255,${slipstream * 0.45})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const lx = W * (0.28 + i * 0.09);
          const ly = ((elapsed * 420 + i * 75) % (H * 0.45)) + H * 0.38;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx, ly + 28);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. Player Supercar
      const skin = SKINS[garage.skin] || SKINS[0];
      const carW = W * 0.34;
      const carX = W * 0.5 + steerVal * 12;
      const carY = H * 0.87;
      drawSupercar(carX, carY, carW, skin, {
        isPlayer: true,
        steer: steerVal,
        drift: driftAmt,
        jumpH: playerY,
        braking: input.brake,
        turbo: nitroActive || boostPadTimer > 0
      });

      // Drift Sparks
      if (driftSparks.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < driftSparks.length; i++) {
          const sp = driftSparks[i];
          const a = Math.max(0, sp.life / sp.maxLife);
          ctx.globalAlpha = a;
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, Math.max(0.8, 3.2 * a), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Nitro Warp Speed-Lines at Screen Edges
      if (nitroFOV > 0.12) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(125,211,252,${nitroFOV * 0.48})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + elapsed * 1.4;
          const r1 = W * 0.36;
          const r2 = W * 0.72;
          ctx.beginPath();
          ctx.moveTo(W * 0.5 + Math.cos(ang) * r1, H * 0.46 + Math.sin(ang) * r1);
          ctx.lineTo(W * 0.5 + Math.cos(ang) * r2, H * 0.46 + Math.sin(ang) * r2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Snow Weather Particles
      if (W_INFO.weather === 'snow') {
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        for (let i = 0; i < snowParticles.length; i++) {
          const p = snowParticles[i];
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // 6. Crisp Cinema Glass In-Canvas Racing HUD
      drawHUD();
    }

    function drawHUD() {
      // Top-Left: Position Badge + Race Progress Bar with Rival Dots
      Draw.hudPill(ctx, 10, 10, 126, 46);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = currentRank === 1 ? '#fbbf24' : '#ffffff';
      ctx.font = '900 19px Cairo, Tajawal, system-ui, sans-serif';
      ctx.fillText(`#${currentRank}`, 19, 32);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.fillText(`/ ${rivals.length + 1}`, 48, 31);

      const prog = Phys.clamp(posZ / Math.max(1, track.totalLength), 0, 1);
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'right';
      ctx.font = '800 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.fillText(`${Math.round(prog * 100)}%`, 127, 31);

      // Track progress bar + rival dots
      const barX = 18, barY = 42, barW = 110;
      Draw.hudBar(ctx, barX, barY, barW, 6, prog, '#0ea5e9', '#fbbf24');
      for (let i = 0; i < rivals.length; i++) {
        const rp = Phys.clamp(rivals[i].z / Math.max(1, track.totalLength), 0, 1);
        ctx.fillStyle = rivals[i].isBoss ? '#fbbf24' : '#f43f5e';
        ctx.beginPath();
        ctx.arc(barX + barW * rp, barY + 3, rivals[i].isBoss ? 3.4 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(barX + barW * prog, barY + 3, 3.6, 0, Math.PI * 2);
      ctx.fill();

      // Top-Center: Dynamic Upcoming Sharp-Turn Sign (OutRun / Asphalt style!)
      if (phase === 'racing') {
        const aheadSeg = getSegment(posZ + SEG_LEN * 22);
        if (Math.abs(aheadSeg.curve) >= 2.15) {
          const turnRight = aheadSeg.curve > 0;
          const pulseA = 0.65 + Math.sin(elapsed * 14) * 0.35;
          ctx.save();
          ctx.globalAlpha = pulseA;
          Draw.hudPill(ctx, W * 0.5 - 22, 13, 44, 34);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 20px Cairo, Tajawal, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(turnRight ? '↱' : '↰', W * 0.5, 36);
          ctx.restore();
        }
      }

      // Top-Right: Digital Speedometer (km/h) + Nitro Gauge (non-overlapping LTR layout)
      Draw.hudPill(ctx, W - 134, 10, 124, 46);
      const kmh = Math.round(speed / 44);
      ctx.textAlign = 'left';
      ctx.fillStyle = (nitroActive || boostPadTimer > 0) ? '#38bdf8' : '#ffffff';
      ctx.font = '900 19px Cairo, Tajawal, system-ui, sans-serif';
      ctx.fillText(String(kmh), W - 122, 32);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.fillText('كم/س', W - 18, 31);
      Draw.hudBar(ctx, W - 124, 42, 104, 6, nitro / 100, '#0284c7', nitro >= 22 ? '#38bdf8' : '#64748b');

      // Starting Countdown Traffic Overlay
      if (phase === 'countdown') {
        const ci = Math.max(1, Math.ceil(countdown));
        const pulse = 1 + (countdown - Math.floor(countdown)) * 0.25;
        ctx.save();
        ctx.translate(W * 0.5, H * 0.36);
        ctx.scale(pulse, pulse);
        Draw.ambientGlow(ctx, 0, 0, 62, ci === 1 ? '#fde047' : '#ef4444', 0.42);
        ctx.font = '900 58px Cairo, Tajawal, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 7;
        ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.strokeText(String(ci), 0, 0);
        ctx.fillStyle = ci === 1 ? '#fde047' : '#ffffff';
        ctx.fillText(String(ci), 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }

    function loop(ts) {
      if (destroyed || paused) { rafId = null; return; }
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      if (!garageOpen) {
        update(dt);
      }
      render();
      if (!destroyed && !paused) {
        rafId = requestAnimationFrame(loop);
      } else {
        rafId = null;
      }
    }

    function startLoop() {
      if (rafId !== null || destroyed || paused) return;
      lastTs = 0;
      rafId = requestAnimationFrame(loop);
    }

    resetRace();
    render();
    startLoop();

    return {
      pause() {
        paused = true;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      },
      resume() {
        if (!paused) return;
        paused = false;
        startLoop();
      },
      restart() {
        resetRace();
        paused = false;
        startLoop();
      },
      onThemeChange() { render(); },
      destroy() {
        destroyed = true;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      }
    };
  });
})();
