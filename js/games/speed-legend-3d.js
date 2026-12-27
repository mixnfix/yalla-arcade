/* =====================================================================
 * أسطورة السرعة 3D — True Three.js WebGL AAA Mobile Arcade 3D Racer
 * PBR Metallic Supercars · Real 3D Spline Tracks · PMREM Reflections
 * 3 Iconic Worlds · 30 Handcrafted Tracks · Boss Hypercars · Garage
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, setupHiDPICanvas, SFX, haptic, Phys, Draw, createFX, Store } = window.YallaStudio;

  const SEG_LEN = 12;          // Real 3D world meters per spline segment
  const ROAD_W = 18;           // Real 3D highway width in meters
  const DRAW_AHEAD = 85;       // Visible 3D segments ahead
  const DRAW_BEHIND = 10;      // Visible 3D segments behind camera

  const SKINS = [
    { id: 0, name: 'القرمزي الملكي', cost: 0, hex: 0xdc2626, light: '#ff6b6b', mid: '#dc2626', dark: '#7f1d1d', trimHex: 0xfbbf24, wingHex: 0x111827 },
    { id: 1, name: 'الأزرق الصاعق', cost: 120, hex: 0x0284c7, light: '#67e8f9', mid: '#0284c7', dark: '#0c4a6e', trimHex: 0xf8fafc, wingHex: 0x0f172a },
    { id: 2, name: 'الذهبي الأسطوري', cost: 240, hex: 0xeab308, light: '#fef08a', mid: '#eab308', dark: '#854d0e', trimHex: 0xf97316, wingHex: 0x1c1917 }
  ];

  const RIVAL_PALETTES = [
    { hex: 0xeab308, trimHex: 0x0f172a, wingHex: 0x111827 },
    { hex: 0x2563eb, trimHex: 0xf8fafc, wingHex: 0x0f172a },
    { hex: 0x16a34a, trimHex: 0xfef08a, wingHex: 0x0f172a },
    { hex: 0xdb2777, trimHex: 0xfbcfe8, wingHex: 0x1e1b4b },
    { hex: 0xea580c, trimHex: 0xfef3c7, wingHex: 0x1c1917 },
    { hex: 0x7c3aed, trimHex: 0xe9d5ff, wingHex: 0x0f172a }
  ];
  const BOSS_PALETTE = { hex: 0x111827, trimHex: 0xfbbf24, wingHex: 0xf59e0b, boss: true };

  const WORLDS = [
    {
      name: 'ساحل الغروب',
      skyTop: '#0b1026', skyMid: '#4c1d95', skyHorizon: '#ea580c', skyBot: '#431407',
      sunCol: '#fef08a', sunHex: 0xfdba74, sunPos: [26, 32, -260],
      fogHex: 0x7c2d12, fogDensity: 0.00135,
      hemiSky: 0xfdba74, hemiGround: 0x1e1b4b, dirIntensity: 1.35,
      groundHex: 0x166534, roadHex: 0x1a202c, roadRough: 0.68, roadMetal: 0.08,
      curbA: '#ef4444', curbB: '#f8fafc', laneCol: '#fde047', edgeCol: '#f97316',
      railHex: 0xcbd5e1, railGlow: '#f59e0b', archHex: 0xf59e0b, propSet: 'coast', weather: 'sun'
    },
    {
      name: 'طوكيو النيون',
      skyTop: '#020617', skyMid: '#0f172a', skyHorizon: '#3b0764', skyBot: '#050816',
      sunCol: '#e0f2fe', sunHex: 0x38bdf8, sunPos: [-35, 58, -260],
      fogHex: 0x0f102e, fogDensity: 0.0016,
      hemiSky: 0x60a5fa, hemiGround: 0x1e1038, dirIntensity: 1.25,
      groundHex: 0x090d1a, roadHex: 0x111827, roadRough: 0.34, roadMetal: 0.28,
      curbA: '#06b6d4', curbB: '#f43f5e', laneCol: '#38bdf8', edgeCol: '#f43f5e',
      railHex: 0x38bdf8, railGlow: '#06b6d4', archHex: 0xec4899, propSet: 'tokyo', weather: 'neon'
    },
    {
      name: 'قمم الألب',
      skyTop: '#04172b', skyMid: '#0c4a6e', skyHorizon: '#7dd3fc', skyBot: '#334155',
      sunCol: '#f0f9ff', sunHex: 0xbae6fd, sunPos: [42, 46, -260],
      fogHex: 0x38789e, fogDensity: 0.0014,
      hemiSky: 0xe0f2fe, hemiGround: 0x1e293b, dirIntensity: 1.35,
      groundHex: 0xcbd5e1, roadHex: 0x1e293b, roadRough: 0.56, roadMetal: 0.12,
      curbA: '#0284c7', curbB: '#ffffff', laneCol: '#e0f2fe', edgeCol: '#38bdf8',
      railHex: 0xe2e8f0, railGlow: '#38bdf8', archHex: 0x38bdf8, propSet: 'alpine', weather: 'snow'
    }
  ];

  const TRACK_NAMES = [
    'انطلاقة الكورنيش', 'منعطف النخيل', 'جسر الخليج', 'تلال الريفييرا', 'تحدي ملك الساحل',
    'سريع المنارة', 'ثعبان الرمال', 'قفزة الشاطئ', 'ممر الغروب', 'نهائي الساحل الذهبي',
    'بوابة شيبويا', 'مضمار الأضواء', 'جسر الميناء', 'منعطف البرق', 'تحدي شبح طوكيو',
    'نفق النيون', 'سريع الأبراج', 'قفزة الميدان', 'مضمار منتصف الليل', 'بطولة طوكيو الكبرى',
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
  function saveGarage(g) { Store.set('speed_legend_3d_garage', g); }
  function upgradeCost(curLv) { return 50 + (curLv - 1) * 65; }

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

  /* ---------- Deterministic 30-Track Spline Builder ---------- */
  function buildTrack(level) {
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const isBoss = level % 5 === 0;
    const rng = mulberry32(level * 7919 + 1337);
    const segments = [];
    let lastY = 0;

    function addSeg(curve, y) {
      const n = segments.length;
      segments.push({
        index: n,
        z: n * SEG_LEN,
        y,
        curve,
        pad: null,
        arch: null,
        items: [],
        props: []
      });
      lastY = y;
    }

    function addRoad(enter, hold, leave, curve, hillDelta) {
      const startY = lastY;
      const endY = startY + hillDelta;
      const total = enter + hold + leave;
      for (let i = 0; i < enter; i++) addSeg(easeIn(0, curve, i / Math.max(1, enter)), easeInOut(startY, endY, i / Math.max(1, total)));
      for (let i = 0; i < hold; i++) addSeg(curve, easeInOut(startY, endY, (enter + i) / Math.max(1, total)));
      for (let i = 0; i < leave; i++) addSeg(easeInOut(curve, 0, i / Math.max(1, leave)), easeInOut(startY, endY, (enter + hold + i) / Math.max(1, total)));
    }

    // Starting straight
    addRoad(4, 14, 4, 0, 0);

    // 13..21 rich 3D spline sections (~26-40s thrilling races!)
    const sectionCount = 13 + Math.min(8, Math.floor(level / 3));
    const maxCurve = 1.6 + Math.min(2.2, level * 0.07);
    const maxHill = 7 + Math.min(13, level * 0.4);

    for (let s = 0; s < sectionCount; s++) {
      const roll = rng();
      const dir = rng() < 0.5 ? -1 : 1;
      if (roll < 0.28) {
        const c = dir * (1.0 + rng() * (maxCurve - 0.8));
        addRoad(6, 12 + Math.floor(rng() * 7), 6, c, (rng() - 0.45) * maxHill);
      } else if (roll < 0.54) {
        const c = dir * (1.1 + rng() * (maxCurve - 0.9));
        addRoad(5, 8, 5, c, (rng() - 0.5) * maxHill * 0.6);
        addRoad(5, 8, 5, -c * 0.95, (rng() - 0.5) * maxHill * 0.6);
      } else if (roll < 0.74) {
        const h = 5 + rng() * (maxHill * 0.85);
        addRoad(6, 8, 6, dir * rng() * 0.9, h);
        addRoad(6, 8, 6, -dir * rng() * 0.9, -h * 0.85);
      } else if (roll < 0.88) {
        const c = dir * Math.min(3.5, maxCurve * 1.05);
        addRoad(6, 10, 6, c, (rng() - 0.5) * 6);
      } else {
        addRoad(4, 12, 4, 0, (rng() - 0.5) * 5);
      }
    }

    // Finish straight + runoff
    addRoad(6, 22, 6, 0, -lastY * 0.3);
    const finishSegIdx = segments.length - 16;
    const totalLength = finishSegIdx * SEG_LEN;

    // Arches
    segments[4].arch = 'start';
    segments[finishSegIdx].arch = 'finish';
    for (let i = 34; i < finishSegIdx - 20; i += 38) {
      segments[i].arch = (i % 76 === 34) ? 'gantry' : 'tunnel';
    }

    // Boost pads & jump ramps
    for (let i = 18; i < finishSegIdx - 12; i += 14) {
      const seg = segments[i];
      const r = rng();
      if (r < 0.28) {
        const laneX = (Math.floor(rng() * 3) - 1) * 0.52;
        seg.pad = { type: 'boost', x: laneX };
      } else if (r < 0.40 && level >= 2 && Math.abs(seg.curve) < 1.6) {
        seg.pad = { type: 'ramp', x: rng() < 0.5 ? -0.34 : 0.34 };
      }
    }

    // Coins & Nitro cells
    for (let i = 16; i < finishSegIdx - 10; i += 16) {
      const seg = segments[i];
      const apex = Phys.clamp(-Math.sign(seg.curve || (rng() - 0.5)) * 0.46, -0.60, 0.60);
      if (rng() < 0.36) {
        seg.items.push({ type: 'nitro', x: apex, collected: false });
      } else {
        for (let k = 0; k < 4; k++) {
          const s2 = segments[i + k * 2];
          if (s2 && i + k * 2 < finishSegIdx - 4) {
            s2.items.push({ type: 'coin', x: apex, collected: false });
          }
        }
      }
    }

    // Roadside 3D Scenery Props
    const propSet = WORLDS[worldIdx].propSet;
    for (let i = 3; i < segments.length - 2; i += 2) {
      const seg = segments[i];
      if (propSet === 'coast') {
        seg.props.push({ side: -1, dist: 1.35 + rng() * 0.45, type: rng() < 0.72 ? 'palm' : 'resort', scale: 0.85 + rng() * 0.45 });
        seg.props.push({ side: 1, dist: 1.35 + rng() * 0.55, type: rng() < 0.68 ? 'palm' : 'tower', scale: 0.9 + rng() * 0.5 });
      } else if (propSet === 'tokyo') {
        seg.props.push({ side: -1, dist: 1.45 + rng() * 0.6, type: rng() < 0.78 ? 'skyscraper' : 'billboard', scale: 0.9 + rng() * 0.65 });
        seg.props.push({ side: 1, dist: 1.45 + rng() * 0.6, type: rng() < 0.78 ? 'skyscraper' : 'billboard', scale: 0.9 + rng() * 0.65 });
        if (i % 4 === 0) {
          seg.props.push({ side: -1, dist: 1.07, type: 'lamp', scale: 1 });
          seg.props.push({ side: 1, dist: 1.07, type: 'lamp', scale: 1 });
        }
      } else {
        seg.props.push({ side: -1, dist: 1.38 + rng() * 0.55, type: rng() < 0.74 ? 'pine' : 'chalet', scale: 0.85 + rng() * 0.55 });
        seg.props.push({ side: 1, dist: 1.38 + rng() * 0.55, type: rng() < 0.74 ? 'pine' : 'mountain', scale: 0.9 + rng() * 0.6 });
      }
    }

    const rivalCount = Math.min(7, 4 + Math.floor(level / 5));
    const targetRank = isBoss ? 1 : (level <= 4 ? 3 : level <= 14 ? 2 : 1);

    return {
      level,
      worldIdx,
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

  /* ---------- Procedural High-Res PBR Textures for Three.js ---------- */
  function makeEquirectSkyTexture(THREE, wInfo) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, wInfo.skyTop);
    grad.addColorStop(0.36, wInfo.skyMid);
    grad.addColorStop(0.50, wInfo.skyHorizon);
    grad.addColorStop(0.55, wInfo.skyBot);
    grad.addColorStop(1, '#0b101b');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);

    // Sun / Moon bloom on forward horizon (x=256)
    const rg = g.createRadialGradient(256, 112, 4, 256, 112, 84);
    rg.addColorStop(0, wInfo.sunCol);
    rg.addColorStop(0.28, wInfo.skyHorizon);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(150, 20, 212, 180);

    // Soft clouds or stars or aurora curtains
    if (wInfo.weather === 'neon') {
      g.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 80; i++) {
        g.fillRect((i * 73) % 512, (i * 29) % 105, (i % 2) + 1, (i % 2) + 1);
      }
      // Subtle cyan/magenta city horizon reflection band
      const cg = g.createLinearGradient(0, 112, 0, 140);
      cg.addColorStop(0, 'rgba(56,189,248,0.35)');
      cg.addColorStop(0.5, 'rgba(244,63,94,0.28)');
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = cg;
      g.fillRect(0, 112, 512, 28);
    } else if (wInfo.weather === 'snow') {
      // Polar aurora curtains (emerald + cyan)
      for (let b = 0; b < 3; b++) {
        g.fillStyle = b === 1 ? 'rgba(56,189,248,0.22)' : 'rgba(52,211,153,0.24)';
        g.beginPath();
        g.moveTo(0, 95);
        for (let x = 0; x <= 512; x += 32) {
          g.lineTo(x, 42 + b * 14 + Math.sin(x * 0.03 + b * 2) * 14);
        }
        g.lineTo(512, 95);
        g.closePath();
        g.fill();
      }
    } else {
      // Golden sunlit clouds
      g.fillStyle = 'rgba(255,244,214,0.24)';
      for (let i = 0; i < 12; i++) {
        g.beginPath();
        g.ellipse((i * 49 + 20) % 512, 62 + (i % 3) * 18, 36 + (i % 4) * 14, 9 + (i % 3) * 4, 0, 0, Math.PI * 2);
        g.fill();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    return tex;
  }

  function makeRoadTexture(THREE, wInfo) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');

    // Deep asphalt base
    g.fillStyle = '#' + wInfo.roadHex.toString(16).padStart(6, '0');
    g.fillRect(0, 0, 512, 512);

    // Realistic asphalt micro-grain + subtle longitudinal tire wear tracks
    for (let i = 0; i < 3600; i++) {
      const x = (i * 97) % 512;
      const y = (i * 151) % 512;
      const v = 26 + (i % 24);
      g.fillStyle = `rgba(${v + 28},${v + 34},${v + 48},0.22)`;
      g.fillRect(x, y, 2, 2);
    }

    // Wet/polished lane sheen strips (gives strong sensation of forward speed!)
    [118, 256, 394].forEach(lx => {
      const lg = g.createLinearGradient(lx - 34, 0, lx + 34, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.5, wInfo.weather === 'neon' ? 'rgba(125,211,252,0.12)' : 'rgba(255,255,255,0.055)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = lg;
      g.fillRect(lx - 34, 0, 68, 512);
    });

    // Painted Racing Curbs (left & right outer 26px)
    const stripeH = 64;
    for (let y = 0; y < 512; y += stripeH) {
      const col = (y / stripeH) % 2 === 0 ? wInfo.curbA : wInfo.curbB;
      g.fillStyle = col;
      g.fillRect(0, y, 28, stripeH);
      g.fillRect(484, y, 28, stripeH);
    }

    // Bright Edge Guide Lines
    g.fillStyle = wInfo.edgeCol;
    g.fillRect(32, 0, 8, 512);
    g.fillRect(472, 0, 8, 512);

    // Crisp Dashed 3-Lane Dividers
    g.fillStyle = wInfo.laneCol;
    for (let y = 24; y < 512; y += 128) {
      g.fillRect(180, y, 9, 68);
      g.fillRect(323, y, 9, 68);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    return tex;
  }

  function makeBuildingWindowTexture(THREE, theme) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 256, 512);
    if (theme === 'tokyo') {
      bg.addColorStop(0, '#0f172a'); bg.addColorStop(1, '#020617');
    } else if (theme === 'coast') {
      bg.addColorStop(0, '#1e293b'); bg.addColorStop(1, '#0f172a');
    } else {
      bg.addColorStop(0, '#451a03'); bg.addColorStop(1, '#291002');
    }
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 512);

    // Architectural glass mullions
    g.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 2, 512);

    const cols = 8, rows = 20;
    const cw = 256 / cols, rh = 512 / rows;
    for (let r = 1; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const seed = (r * 37 + col * 19) % 13;
        if (seed < 6) {
          // Dark tinted reflective window pane
          g.fillStyle = 'rgba(56,189,248,0.10)';
          g.fillRect(col * cw + 4, r * rh + 5, cw - 8, rh - 10);
          continue;
        }
        if (theme === 'tokyo') {
          g.fillStyle = seed % 3 === 0 ? '#38bdf8' : seed % 3 === 1 ? '#fde047' : '#f43f5e';
        } else if (theme === 'coast') {
          g.fillStyle = seed % 2 === 0 ? '#fef08a' : '#fb923c';
        } else {
          g.fillStyle = '#fde047';
        }
        g.fillRect(col * cw + 5, r * rh + 6, cw - 10, rh - 12);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function makeRailTexture(THREE, wInfo) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    const mg = g.createLinearGradient(0, 0, 0, 64);
    mg.addColorStop(0, '#f1f5f9');
    mg.addColorStop(0.35, '#94a3b8');
    mg.addColorStop(0.65, '#475569');
    mg.addColorStop(1, '#1e293b');
    g.fillStyle = mg;
    g.fillRect(0, 0, 256, 64);
    // Glowing highway reflector stripe along top-center
    g.fillStyle = wInfo.railGlow || '#f59e0b';
    g.fillRect(0, 18, 256, 12);
    // Vertical steel support posts
    g.fillStyle = '#0f172a';
    for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 6, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  function makeCheckeredTexture(THREE) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    const sz = 16;
    for (let y = 0; y < 64; y += sz) {
      for (let x = 0; x < 256; x += sz) {
        g.fillStyle = ((x / sz) + (y / sz)) % 2 === 0 ? '#ffffff' : '#0f172a';
        g.fillRect(x, y, sz, sz);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeBoostPadTexture(THREE) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#082f49';
    g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 3; i++) {
      const y = 30 + i * 76;
      g.strokeStyle = i === 0 ? '#fde047' : '#38bdf8';
      g.lineWidth = 14;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(22, y + 42);
      g.lineTo(64, y);
      g.lineTo(106, y + 42);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  /* ---------- True Sculpted 3D Supercar Mesh Builder ---------- */
  function buildSupercar3D(THREE, palette, isPlayer) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const paintMat = new THREE.MeshStandardMaterial({
      color: palette.hex,
      metalness: palette.boss ? 0.90 : 0.78,
      roughness: palette.boss ? 0.16 : 0.22
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: palette.trimHex,
      metalness: 0.7,
      roughness: 0.25,
      emissive: palette.boss ? palette.trimHex : 0x000000,
      emissiveIntensity: palette.boss ? 0.35 : 0
    });
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.45, roughness: 0.45 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b1628, metalness: 0.95, roughness: 0.06 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f1218, roughness: 0.85, metalness: 0.05 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0xff1e3c, emissive: 0xff1e3c, emissiveIntensity: 3.2, roughness: 0.2 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 2.6 });

    // 1. Sculpted Aerodynamic Side-Profile Chassis (Extruded across car width)
    const shape = new THREE.Shape();
    shape.moveTo(-2.45, 0.36);      // front splitter tip
    shape.lineTo(-2.35, 0.68);      // low nose
    shape.quadraticCurveTo(-1.55, 0.92, -0.75, 1.02); // sculpted hood
    shape.lineTo(1.75, 1.08);       // rear deck
    shape.lineTo(2.38, 1.00);       // aggressive tail lip
    shape.lineTo(2.45, 0.46);       // rear bumper
    shape.lineTo(2.15, 0.30);       // diffuser underside
    shape.lineTo(-2.25, 0.30);
    shape.closePath();

    const chassisGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 2.18,
      bevelEnabled: true,
      bevelThickness: 0.14,
      bevelSize: 0.10,
      bevelSegments: 2
    });
    // Orient length along -Z (forward) and center horizontally
    chassisGeo.rotateY(Math.PI / 2);
    chassisGeo.translate(-1.09, 0, 0);
    const chassis = new THREE.Mesh(chassisGeo, paintMat);
    bodyGroup.add(chassis);

    // 2. Center Metallic Racing Stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 4.45), trimMat);
    stripe.position.set(0, 1.13, 0.08);
    bodyGroup.add(stripe);

    // 3. Sculpted Tinted Glass Cockpit Canopy
    const cabShape = new THREE.Shape();
    cabShape.moveTo(-1.15, 0.96);
    cabShape.quadraticCurveTo(-0.55, 1.56, 0.25, 1.54);
    cabShape.quadraticCurveTo(1.15, 1.48, 1.65, 1.02);
    cabShape.closePath();
    const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
      depth: 1.52,
      bevelEnabled: true,
      bevelThickness: 0.10,
      bevelSize: 0.08,
      bevelSegments: 2
    });
    cabGeo.rotateY(Math.PI / 2);
    cabGeo.translate(-0.76, 0, 0);
    const canopy = new THREE.Mesh(cabGeo, glassMat);
    bodyGroup.add(canopy);

    // 4. Carbon Side Skirts & Aggressive Rear Diffuser
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.34, 0.42), carbonMat);
    diffuser.position.set(0, 0.44, 2.34);
    bodyGroup.add(diffuser);
    [-1.22, 1.22].forEach(sx => {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 3.2), carbonMat);
      skirt.position.set(sx, 0.38, 0.05);
      bodyGroup.add(skirt);
    });

    // 5. Raised GT Carbon Rear Wing + Painted Endplates
    const wingMat = new THREE.MeshStandardMaterial({ color: palette.wingHex, metalness: 0.6, roughness: 0.3 });
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.08, 0.46), wingMat);
    wingBlade.position.set(0, 1.50, 2.24);
    wingBlade.rotation.x = 0.12;
    bodyGroup.add(wingBlade);
    [-0.68, 0.68].forEach(px => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.28), carbonMat);
      pylon.position.set(px, 1.26, 2.18);
      bodyGroup.add(pylon);
    });
    [-1.22, 1.22].forEach(ex => {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.30, 0.56), trimMat);
      plate.position.set(ex, 1.48, 2.24);
      bodyGroup.add(plate);
    });

    // 6. Emissive Wrap-Around LED Tail Light Bar & Front Headlights
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.10), tailMat);
    tailL.position.set(-0.68, 0.84, 2.51);
    const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.10), tailMat);
    tailR.position.set(0.68, 0.84, 2.51);
    const tailCenter = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.08), tailMat);
    tailCenter.position.set(0, 0.84, 2.51);
    bodyGroup.add(tailL, tailR, tailCenter);

    [-0.78, 0.78].forEach(hx => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.12), headMat);
      hl.position.set(hx, 0.68, -2.42);
      bodyGroup.add(hl);
    });

    // 7. Dual Chrome Exhaust Pipes + Volumetric Nitro Plasma Cones
    const exGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.32, 10);
    exGeo.rotateX(Math.PI / 2);
    const flames = [];
    [-0.56, 0.56].forEach(ex => {
      const pipe = new THREE.Mesh(exGeo, rimMat);
      pipe.position.set(ex, 0.42, 2.52);
      bodyGroup.add(pipe);

      if (isPlayer || palette.boss) {
        const outerGeo = new THREE.ConeGeometry(0.24, 2.2, 10, 1, true);
        outerGeo.rotateX(Math.PI / 2);
        outerGeo.translate(0, 0, 1.1);
        const outerMat = new THREE.MeshBasicMaterial({
          color: 0x0ea5e9, transparent: true, opacity: 0.82,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        const outer = new THREE.Mesh(outerGeo, outerMat);
        outer.position.set(ex, 0.42, 2.58);
        outer.visible = false;

        const innerGeo = new THREE.ConeGeometry(0.12, 1.35, 8, 1, true);
        innerGeo.rotateX(Math.PI / 2);
        innerGeo.translate(0, 0, 0.68);
        const innerMat = new THREE.MeshBasicMaterial({
          color: 0xffffff, transparent: true, opacity: 0.95,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        });
        const inner = new THREE.Mesh(innerGeo, innerMat);
        outer.add(inner);
        bodyGroup.add(outer);
        flames.push(outer);
      }
    });

    // 8. Four Deep-Dish 3D Alloy Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.40, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.42, 10);
    hubGeo.rotateZ(Math.PI / 2);
    const wheels = [];
    const frontWheelPivots = [];
    [
      [-1.16, 0.46, -1.48, true],
      [1.16, 0.46, -1.48, true],
      [-1.18, 0.48, 1.44, false],
      [1.18, 0.48, 1.44, false]
    ].forEach(([wx, wy, wz, isFront]) => {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wy, wz);
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, tireMat);
      const hub = new THREE.Mesh(hubGeo, rimMat);
      wg.add(tire, hub);
      pivot.add(wg);
      root.add(pivot);
      wheels.push(wg);
      if (isFront) frontWheelPivots.push(pivot);
    });

    // 9. Ground Contact Shadow Blob (stays on road while jumping)
    const shC = document.createElement('canvas');
    shC.width = 64; shC.height = 128;
    const sg = shC.getContext('2d');
    const sgrad = sg.createRadialGradient(32, 64, 6, 32, 64, 52);
    sgrad.addColorStop(0, 'rgba(0,0,0,0.78)');
    sgrad.addColorStop(0.65, 'rgba(0,0,0,0.42)');
    sgrad.addColorStop(1, 'rgba(0,0,0,0)');
    sg.fillStyle = sgrad;
    sg.fillRect(0, 0, 64, 128);
    const shTex = new THREE.CanvasTexture(shC);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 6.2),
      new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.05;
    root.add(shadow);

    // 10. Boss 3D Golden Crown + Underglow
    let crownMesh = null;
    if (palette.boss) {
      const cGeo = new THREE.TorusGeometry(0.45, 0.11, 8, 6);
      cGeo.rotateX(Math.PI / 2);
      const cMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.9, metalness: 0.9, roughness: 0.15 });
      crownMesh = new THREE.Mesh(cGeo, cMat);
      crownMesh.position.set(0, 2.25, 0.2);
      bodyGroup.add(crownMesh);
    }

    return {
      root, bodyGroup, paintMat, trimMat, wingMat, tailMat, flames, wheels, frontWheelPivots, shadow, crownMesh,
      setSkin(sk) {
        paintMat.color.setHex(sk.hex);
        trimMat.color.setHex(sk.trimHex);
        wingMat.color.setHex(sk.wingHex);
      }
    };
  }

  /* ---------- Main Game Factory ---------- */
  registerGame('speed-legend-3d', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const track = buildTrack(level);
    const W_INFO = track.world;

    // Stage Frame with Layered 3D WebGL Canvas + 2D Cinema Glass HUD Canvas
    const stage = makeCanvasStage(container, 410, 0.58, 465);
    const { W, H, wrap, frame, canvas: hudCanvas, ctx, overlay } = stage;
    const fx = createFX();

    // Ensure HUD canvas sits transparently above WebGL canvas
    hudCanvas.style.position = 'relative';
    hudCanvas.style.zIndex = '2';

    // Initialize Real Three.js WebGL Engine (gracefully skipped only in headless Node audit)
    const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : null;
    let renderer = null, scene = null, camera = null;
    let glCanvas = null;
    let glOk = false;

    // 3D Dynamic Scene Objects
    let roadGeo = null, railGeoL = null, railGeoR = null, roadTex = null;
    let playerCar3D = null;
    let nitroLight = null, tailLight = null;
    let rivalCars3D = [];
    let propPool = {};
    let archPool = {};
    let itemPool = { coin: [], nitro: [] };
    let padPool = { boost: [], ramp: [] };
    let sparkPoints = null, sparkPosArr = null, sparkColArr = null;
    let snowPoints = null, snowPosArr = null;
    let sunMesh = null, groundPlane = null, oceanPlane = null;
    const SPARK_MAX = 90;

    function initWebGL3D() {
      if (!THREE || typeof document === 'undefined') return false;
      try {
        glCanvas = document.createElement('canvas');
        glCanvas.style.position = 'absolute';
        glCanvas.style.inset = '0';
        glCanvas.style.width = W + 'px';
        glCanvas.style.height = H + 'px';
        glCanvas.style.zIndex = '1';
        glCanvas.style.pointerEvents = 'none';
        frame.insertBefore(glCanvas, hudCanvas);

        renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance', alpha: false });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(W, H, false);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.04;
        renderer.outputEncoding = THREE.sRGBEncoding;

        scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(W_INFO.fogHex, W_INFO.fogDensity);

        camera = new THREE.PerspectiveCamera(60, W / H, 0.5, 1100);
        camera.position.set(0, 4.6, 10.5);
        camera.lookAt(0, 1.5, -45);

        // Procedural Skybox + PMREM Metallic Car Reflections!
        const skyTex = makeEquirectSkyTexture(THREE, W_INFO);
        scene.background = skyTex;
        try {
          const pmrem = new THREE.PMREMGenerator(renderer);
          pmrem.compileEquirectangularShader();
          scene.environment = pmrem.fromEquirectangular(skyTex).texture;
          pmrem.dispose();
        } catch (_) {}

        // Cinematic Multi-Light Rig
        const hemi = new THREE.HemisphereLight(W_INFO.hemiSky, W_INFO.hemiGround, 0.95);
        scene.add(hemi);
        const sunDir = new THREE.DirectionalLight(W_INFO.sunHex, W_INFO.dirIntensity);
        sunDir.position.set(W_INFO.sunPos[0], W_INFO.sunPos[1], W_INFO.sunPos[2]);
        scene.add(sunDir);
        const rimDir = new THREE.DirectionalLight(0x38bdf8, 0.55);
        rimDir.position.set(-20, 18, 40);
        scene.add(rimDir);

        // Glowing 3D Sun / Moon Disk in Sky
        sunMesh = new THREE.Mesh(
          new THREE.SphereGeometry(W_INFO.weather === 'neon' ? 14 : 24, 18, 14),
          new THREE.MeshBasicMaterial({ color: W_INFO.sunHex, fog: false })
        );
        sunMesh.position.set(W_INFO.sunPos[0] * 1.4, W_INFO.sunPos[1] * 1.6, -480);
        scene.add(sunMesh);

        // Vast Ground & Coastal Ocean Plane
        groundPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(1600, 1600),
          new THREE.MeshStandardMaterial({ color: W_INFO.groundHex, roughness: 0.92, metalness: 0.04 })
        );
        groundPlane.rotation.x = -Math.PI / 2;
        groundPlane.position.y = -1.6;
        scene.add(groundPlane);

        if (W_INFO.propSet === 'coast') {
          oceanPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(780, 1600),
            new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.24, metalness: 0.55 })
          );
          oceanPlane.rotation.x = -Math.PI / 2;
          oceanPlane.position.set(-400, -1.2, -400);
          scene.add(oceanPlane);
        }

        // Dynamic 3D Spline Highway Ribbon Mesh (updated smoothly every frame!)
        const stripCount = DRAW_AHEAD + DRAW_BEHIND;
        const vertCount = (stripCount + 1) * 2;
        roadGeo = new THREE.BufferGeometry();
        roadGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3));
        roadGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vertCount * 2), 2));
        const indices = [];
        for (let i = 0; i < stripCount; i++) {
          const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
          indices.push(a, b, c, b, d, c);
        }
        roadGeo.setIndex(indices);
        roadTex = makeRoadTexture(THREE, W_INFO);
        const roadMat = new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: W_INFO.roadRough,
          metalness: W_INFO.roadMetal
        });
        const roadMesh = new THREE.Mesh(roadGeo, roadMat);
        roadMesh.frustumCulled = false;
        scene.add(roadMesh);

        // Continuous 3D Guardrails (Left & Right) with Metallic Reflector Texture + Normals
        const railTex = makeRailTexture(THREE, W_INFO);
        function makeRail() {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3));
          g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vertCount * 2), 2));
          g.setIndex(indices);
          const m = new THREE.MeshStandardMaterial({
            map: railTex,
            metalness: 0.52,
            roughness: 0.35,
            emissive: W_INFO.weather === 'neon' ? W_INFO.railHex : 0x331a05,
            emissiveIntensity: W_INFO.weather === 'neon' ? 0.55 : 0.18,
            side: THREE.DoubleSide
          });
          const mesh = new THREE.Mesh(g, m);
          mesh.frustumCulled = false;
          scene.add(mesh);
          return g;
        }
        railGeoL = makeRail();
        railGeoR = makeRail();

        // Player 3D Supercar + Dynamic Point Lights
        playerCar3D = buildSupercar3D(THREE, SKINS[garage.skin] || SKINS[0], true);
        scene.add(playerCar3D.root);

        tailLight = new THREE.PointLight(0xff2244, 1.35, 8.5);
        tailLight.position.set(0, 0.95, 3.3);
        playerCar3D.root.add(tailLight);

        nitroLight = new THREE.PointLight(0x38bdf8, 0, 15);
        nitroLight.position.set(0, 1.0, 4.1);
        playerCar3D.root.add(nitroLight);

        // Build Pooled 3D Scenery Props (zero per-frame allocations!)
        const winTex = makeBuildingWindowTexture(THREE, W_INFO.propSet);
        const buildPropMesh = (type) => {
          const grp = new THREE.Group();
          if (type === 'palm') {
            const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.85 });
            const frondMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65, side: THREE.DoubleSide });
            const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 5.5, 7), trunkMat);
            t1.position.set(0.18, 2.7, 0); t1.rotation.z = -0.07;
            const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 4.8, 7), trunkMat);
            t2.position.set(0.55, 7.6, 0); t2.rotation.z = -0.09;
            grp.add(t1, t2);
            const fGeo = new THREE.ConeGeometry(0.85, 5.2, 4);
            fGeo.scale(1, 1, 0.18);
            for (let k = 0; k < 6; k++) {
              const frond = new THREE.Mesh(fGeo, frondMat);
              frond.position.set(0.75, 9.8, 0);
              frond.rotation.y = (k / 6) * Math.PI * 2;
              frond.rotation.z = -1.18;
              grp.add(frond);
            }
          } else if (type === 'resort' || type === 'tower' || type === 'skyscraper') {
            const isSky = type === 'skyscraper';
            const bw = isSky ? 10 : 8.5;
            const bh = isSky ? 38 : (type === 'tower' ? 28 : 16);
            const bd = isSky ? 10 : 8.5;
            const bMat = new THREE.MeshStandardMaterial({
              map: winTex,
              emissiveMap: winTex,
              emissive: isSky ? 0x93c5fd : 0xfde68a,
              emissiveIntensity: isSky ? 0.95 : 0.45,
              metalness: 0.65,
              roughness: 0.25
            });
            const box = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
            box.position.y = bh * 0.5;
            grp.add(box);
            if (isSky) {
              const rim = new THREE.Mesh(
                new THREE.BoxGeometry(bw + 0.3, 0.7, bd + 0.3),
                new THREE.MeshBasicMaterial({ color: 0xf43f5e })
              );
              rim.position.y = bh + 0.3;
              grp.add(rim);
            }
          } else if (type === 'billboard') {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 9, 6), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 }));
            pole.position.y = 4.5;
            const board = new THREE.Mesh(
              new THREE.BoxGeometry(7.5, 3.8, 0.4),
              new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x06b6d4, emissiveIntensity: 1.1, roughness: 0.2 })
            );
            board.position.y = 9.5;
            grp.add(pole, board);
          } else if (type === 'lamp') {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 9.5, 6), new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8 }));
            pole.position.y = 4.75;
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
            bulb.position.y = 9.6;
            grp.add(pole, bulb);
          } else if (type === 'pine') {
            const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 3, 6), new THREE.MeshStandardMaterial({ color: 0x5c3a21 }));
            tr.position.y = 1.5;
            grp.add(tr);
            for (let k = 0; k < 3; k++) {
              const cone = new THREE.Mesh(
                new THREE.ConeGeometry(2.9 - k * 0.65, 4.4, 7),
                new THREE.MeshStandardMaterial({ color: k === 2 ? 0xe0f2fe : 0x0f766e, roughness: 0.7 })
              );
              cone.position.y = 3.8 + k * 2.5;
              grp.add(cone);
            }
          } else if (type === 'chalet') {
            const body = new THREE.Mesh(
              new THREE.BoxGeometry(6.8, 4.8, 6.2),
              new THREE.MeshStandardMaterial({ map: winTex, emissiveMap: winTex, emissive: 0xfde047, emissiveIntensity: 0.75, roughness: 0.75 })
            );
            body.position.y = 2.4;
            const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3.4, 4), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 }));
            roof.rotation.y = Math.PI / 4;
            roof.position.y = 6.5;
            grp.add(body, roof);
          } else if (type === 'mountain') {
            const peak = new THREE.Mesh(
              new THREE.ConeGeometry(12, 26, 6),
              new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 })
            );
            peak.position.y = 11;
            const cap = new THREE.Mesh(
              new THREE.ConeGeometry(5.2, 10.5, 6),
              new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55 })
            );
            cap.position.y = 19.2;
            grp.add(peak, cap);
          }
          grp.visible = false;
          scene.add(grp);
          return grp;
        };

        const propTypes = W_INFO.propSet === 'coast'
          ? [['palm', 38], ['resort', 14], ['tower', 14]]
          : W_INFO.propSet === 'tokyo'
            ? [['skyscraper', 34], ['billboard', 14], ['lamp', 24]]
            : [['pine', 38], ['chalet', 12], ['mountain', 16]];
        propTypes.forEach(([type, count]) => {
          propPool[type] = Array.from({ length: count }, () => buildPropMesh(type));
        });

        // Pooled Overhead Arches (Start/Finish checkered & Glowing Highway Gantries)
        const checkTex = makeCheckeredTexture(THREE);
        const buildArch = (kind) => {
          const grp = new THREE.Group();
          const pilMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
          [-ROAD_W * 0.56, ROAD_W * 0.56].forEach(px => {
            const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 10.5, 1.4), pilMat);
            p.position.set(px, 5.25, 0);
            grp.add(p);
          });
          const beamMat = (kind === 'start' || kind === 'finish')
            ? new THREE.MeshBasicMaterial({ map: checkTex })
            : new THREE.MeshStandardMaterial({ color: W_INFO.archHex, emissive: W_INFO.archHex, emissiveIntensity: 1.4, metalness: 0.5 });
          const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W * 1.18, 2.1, 1.3), beamMat);
          beam.position.set(0, 9.8, 0);
          grp.add(beam);
          grp.visible = false;
          scene.add(grp);
          return grp;
        };
        archPool.start = [buildArch('start')];
        archPool.finish = [buildArch('finish')];
        archPool.gantry = Array.from({ length: 4 }, () => buildArch('gantry'));

        // Pooled 3D Boost Pads & Jump Ramps
        const boostTex = makeBoostPadTexture(THREE);
        for (let i = 0; i < 10; i++) {
          const bp = new THREE.Mesh(
            new THREE.PlaneGeometry(4.2, 9.5),
            new THREE.MeshBasicMaterial({ map: boostTex, transparent: true, opacity: 0.95 })
          );
          bp.rotation.x = -Math.PI / 2;
          bp.visible = false;
          scene.add(bp);
          padPool.boost.push(bp);

          const ramp = new THREE.Mesh(
            new THREE.BoxGeometry(4.6, 1.3, 8.2),
            new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf59e0b, emissiveIntensity: 0.85, roughness: 0.3 })
          );
          ramp.rotation.x = 0.22;
          ramp.visible = false;
          scene.add(ramp);
          padPool.ramp.push(ramp);
        }

        // Pooled 3D Gold Coins & Nitro Cells
        const coinGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.26, 16);
        coinGeo.rotateX(Math.PI / 2);
        const coinMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.55, metalness: 0.92, roughness: 0.14 });
        const nitroGeo = new THREE.CylinderGeometry(0.58, 0.58, 1.9, 12);
        const nitroMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.5, metalness: 0.7, roughness: 0.15 });
        for (let i = 0; i < 24; i++) {
          const cm = new THREE.Mesh(coinGeo, coinMat);
          cm.visible = false; scene.add(cm); itemPool.coin.push(cm);
        }
        for (let i = 0; i < 10; i++) {
          const nm = new THREE.Mesh(nitroGeo, nitroMat);
          nm.visible = false; scene.add(nm); itemPool.nitro.push(nm);
        }

        // 3D Drift Spark Particle System
        const spGeo = new THREE.BufferGeometry();
        sparkPosArr = new Float32Array(SPARK_MAX * 3);
        sparkColArr = new Float32Array(SPARK_MAX * 3);
        spGeo.setAttribute('position', new THREE.BufferAttribute(sparkPosArr, 3));
        spGeo.setAttribute('color', new THREE.BufferAttribute(sparkColArr, 3));
        sparkPoints = new THREE.Points(spGeo, new THREE.PointsMaterial({
          size: 0.42, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        sparkPoints.frustumCulled = false;
        scene.add(sparkPoints);

        // 3D Falling Snow System for Alpine World
        if (W_INFO.weather === 'snow') {
          const snCount = 220;
          const snGeo = new THREE.BufferGeometry();
          snowPosArr = new Float32Array(snCount * 3);
          for (let i = 0; i < snCount; i++) {
            snowPosArr[i * 3] = (Math.random() - 0.5) * 60;
            snowPosArr[i * 3 + 1] = Math.random() * 24;
            snowPosArr[i * 3 + 2] = -Math.random() * 90 + 12;
          }
          snGeo.setAttribute('position', new THREE.BufferAttribute(snowPosArr, 3));
          snowPoints = new THREE.Points(snGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, transparent: true, opacity: 0.85 }));
          snowPoints.frustumCulled = false;
          scene.add(snowPoints);
        }

        return true;
      } catch (_) {
        if (glCanvas && glCanvas.parentNode) glCanvas.parentNode.removeChild(glCanvas);
        return false;
      }
    }

    // Garage Overlay
    const garageEl = document.createElement('div');
    garageEl.className = 'hidden absolute inset-0 z-30 rounded-2xl bg-[#070b13]/95 backdrop-blur-lg flex flex-col justify-between p-4 text-white overflow-y-auto';
    frame.appendChild(garageEl);

    // Compact Utility Bar
    const utilBar = document.createElement('div');
    utilBar.className = 'w-full max-w-[410px] flex items-center justify-between gap-2 px-1';
    utilBar.innerHTML = `
      <div class="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
        <span class="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-400/35 text-amber-300 tabular-nums" data-g-coins>🪙 0</span>
        <span class="text-slate-400 truncate">${track.isBoss ? '👑 سباق زعيم 3D' : 'سحب أو أزرار + نيترو'}</span>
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

    glOk = initWebGL3D();

    // Game Simulation State (in real 3D meters & meters/sec!)
    let rafId = null;
    let lastTs = 0;
    let paused = false;
    let garageOpen = false;
    let destroyed = false;
    let phase = 'countdown';
    let countdown = 2.1;
    let lastCountInt = 4;

    let elapsed = 0;
    let raceTime = 0;
    let posZ = 0;
    let playerX = 0; // -1..1 on road (multiplied by ROAD_W*0.44 in meters)
    let playerY = 0; // jump height in meters
    let playerVY = 0;
    let speed = 0;   // meters/sec (~75-115 m/s ≈ 270-415 km/h!)
    let steerVal = 0;
    let driftAmt = 0;
    let driftDir = 0;
    let driftTimer = 0;
    let nitro = 45;
    let nitroActive = false;
    let nitroFOV = 0;
    let boostPadTimer = 0;
    let slipstream = 0;
    let hitCooldown = 0;
    let score = 0;
    let raceCoins = 0;
    let overtakes = 0;
    let currentRank = track.rivalCount + 1;
    let prevRank = currentRank;
    let lastScoreSent = -1;
    let camRoll = 0;

    // 3D Spark pool data
    const sparks3D = [];
    for (let i = 0; i < SPARK_MAX; i++) sparks3D.push({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 0, r: 1, g: 0.7, b: 0.1 });
    let sparkCursor = 0;

    function spawnSpark3D(x, y, z, vx, vy, vz, isCyan) {
      const sp = sparks3D[sparkCursor];
      sparkCursor = (sparkCursor + 1) % SPARK_MAX;
      sp.x = x; sp.y = y; sp.z = z;
      sp.vx = vx; sp.vy = vy; sp.vz = vz;
      sp.life = 0.25 + Math.random() * 0.18;
      if (isCyan) { sp.r = 0.22; sp.g = 0.78; sp.b = 1.0; }
      else { sp.r = 1.0; sp.g = 0.72; sp.b = 0.15; }
    }

    // Rivals
    let rivals = [];
    function getStats() {
      const topSpeedBase = 74 + (garage.engine - 1) * 4.2 + Math.min(11, level * 0.34); // m/s (~266-340 km/h)
      const accelBase = 34 + (garage.engine - 1) * 2.8;
      const nitroMult = 1.32 + (garage.nitro - 1) * 0.045;
      const nitroDrain = 30 - (garage.nitro - 1) * 2.4;
      const nitroGain = 1.0 + (garage.nitro - 1) * 0.16;
      const gripFactor = 1.0 + (garage.grip - 1) * 0.14;
      return { topSpeedBase, accelBase, nitroMult, nitroDrain, nitroGain, gripFactor };
    }

    function spawnRivals() {
      const st = getStats();
      const list = [];
      const count = track.rivalCount;
      const basePace = st.topSpeedBase * (0.74 + Math.min(0.14, level * 0.0045));

      // Clear previous 3D rival meshes if any
      if (glOk && scene) {
        rivalCars3D.forEach(rc => scene.remove(rc.root));
      }
      rivalCars3D = [];

      for (let i = 0; i < count; i++) {
        const isBossCar = track.isBoss && i === 0;
        const frac = i / Math.max(1, count - 1);
        const lane = ((i % 3) - 1) * 0.56;
        const startZ = (5 + (count - i) * 5.8) * SEG_LEN;
        const pace = isBossCar
          ? st.topSpeedBase * (0.91 + Math.min(0.05, level * 0.0014))
          : basePace * (1.13 - frac * 0.24);
        const pal = isBossCar ? BOSS_PALETTE : RIVAL_PALETTES[i % RIVAL_PALETTES.length];
        list.push({
          id: i, z: startZ, x: lane, targetX: lane, speed: 0, maxSpeed: pace,
          palette: pal, isBoss: isBossCar, weavePhase: i * 1.9
        });
        if (glOk && scene) {
          const rc = buildSupercar3D(THREE, pal, false);
          rc.root.visible = false;
          scene.add(rc.root);
          rivalCars3D.push(rc);
        }
      }
      return list;
    }

    const input = { left: false, right: false, nitro: false, brake: false, dragActive: false, dragTargetX: 0 };

    function triggerNitro() {
      if (paused || garageOpen || phase !== 'racing') return;
      if (!nitroActive && nitro >= 22) {
        nitroActive = true;
        SFX.launch();
        SFX.swoosh();
        haptic(16);
        fx.shake(6);
        fx.flash(0.15);
        fx.popup(W * 0.5, H * 0.52, 'نيترو خارق! 🔥', '#38bdf8', 19);
      }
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

    function resetRace() {
      overlay.hide();
      garageEl.classList.add('hidden');
      garageOpen = false;
      paused = false;
      api.onPauseChange(false);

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
      camRoll = 0;
      score = 0;
      raceCoins = 0;
      overtakes = 0;
      fx.clear();

      if (playerCar3D) playerCar3D.setSkin(SKINS[garage.skin] || SKINS[0]);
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

    /* ---------- Persistent Garage Drawer ---------- */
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
            <h3 class="text-lg font-black text-amber-300">🔧 ورشة السوبركار 3D</h3>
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
            <div class="text-xs font-black text-slate-200 text-right">🎨 طلاء السوبركار المعدني</div>
            <div class="grid grid-cols-3 gap-2">
              ${SKINS.map(sk => {
                const owned = garage.ownedSkins.includes(sk.id);
                const selected = garage.skin === sk.id;
                const canUnlock = !owned && garage.coins >= sk.cost;
                return `
                  <button type="button" data-skin="${sk.id}"
                    class="btn-tactile p-2 rounded-xl border text-center flex flex-col items-center gap-1 ${
                      selected ? 'bg-sky-500/25 border-sky-400 ring-1 ring-sky-300/50' : 'bg-white/5 border-white/15'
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
            if (playerCar3D) playerCar3D.setSkin(sk);
            SFX.tap();
            renderGarage();
          } else if (garage.coins >= sk.cost) {
            garage.coins -= sk.cost;
            garage.ownedSkins.push(id);
            garage.skin = id;
            saveGarage(garage);
            if (playerCar3D) playerCar3D.setSkin(sk);
            SFX.win();
            haptic(14);
            renderGarage();
          }
        });
      });

      const closeBtn = garageEl.querySelector('[data-close-garage]');
      if (closeBtn) closeBtn.addEventListener('click', closeGarage);
    }

    function openGarage() { SFX.tap(); garageOpen = true; renderGarage(); garageEl.classList.remove('hidden'); }
    function closeGarage() { SFX.tap(); garageOpen = false; garageEl.classList.add('hidden'); lastTs = 0; }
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

    let dragStartX = 0, dragBasePlayerX = 0;
    const onCanvasDown = (e) => {
      if (paused || garageOpen || phase === 'done') return;
      const rect = hudCanvas.getBoundingClientRect();
      input.dragActive = true;
      dragStartX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      dragBasePlayerX = playerX;
    };
    const onCanvasMove = (e) => {
      if (!input.dragActive || paused || garageOpen) return;
      const rect = hudCanvas.getBoundingClientRect();
      const curX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      input.dragTargetX = Phys.clamp(dragBasePlayerX + (curX - dragStartX) / (W * 0.36), -1.05, 1.05);
    };
    const onCanvasUp = () => { input.dragActive = false; };
    hudCanvas.addEventListener('pointerdown', onCanvasDown);
    hudCanvas.addEventListener('pointermove', onCanvasMove);
    hudCanvas.addEventListener('pointerup', onCanvasUp);
    hudCanvas.addEventListener('pointercancel', onCanvasUp);

    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') input.brake = true;
      if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault(); input.nitro = true; triggerNitro();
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
      const timeBonus = Math.max(0, Math.round((75 - raceTime) * 18));
      const finalScore = Math.max(100, Math.round(score + rankBonus + timeBonus));
      score = finalScore;
      api.onScore(finalScore);

      const prizeCoins = won ? (currentRank === 1 ? 75 + level * 4 : 45 + level * 2) : 20 + level;
      const totalEarnedCoins = raceCoins + prizeCoins;
      garage.coins += totalEarnedCoins;
      saveGarage(garage);
      refreshCoinsBadge();

      if (won) {
        SFX.win();
        haptic(25);
        api.onLevelComplete(level, finalScore, stars);
        overlay.show({
          stars,
          title: currentRank === 1 ? '🏆 المركز الأول!' : `🥈 المركز ${currentRank}`,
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
      fx.update(dt);

      // Update 3D sparks
      for (let i = 0; i < SPARK_MAX; i++) {
        const sp = sparks3D[i];
        if (sp.life > 0) {
          sp.life -= dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.z += sp.vz * dt;
          sp.vy -= 18 * dt;
          if (sp.life <= 0) sp.y = -99;
        }
      }

      if (phase === 'countdown') {
        countdown -= dt;
        const ci = Math.ceil(countdown);
        if (ci < lastCountInt && ci >= 1) { lastCountInt = ci; SFX.tap(); haptic(8); }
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

      let targetSteer = 0;
      if (input.left) targetSteer -= 1;
      if (input.right) targetSteer += 1;
      if (input.dragActive) targetSteer = Phys.clamp((input.dragTargetX - playerX) * 3.6, -1, 1);
      steerVal = Phys.lerp(steerVal, targetSteer, Math.min(1, dt * 11));

      if (nitroActive) {
        nitro -= st.nitroDrain * dt;
        if (nitro <= 0) { nitro = 0; nitroActive = false; }
      } else {
        nitro = Math.min(100, nitro + (3.4 * st.nitroGain) * dt);
      }

      const touchingRail = Math.abs(playerX) > 0.94;
      let maxSpd = st.topSpeedBase;
      if (nitroActive) maxSpd *= st.nitroMult;
      if (boostPadTimer > 0) maxSpd *= 1.24;
      if (slipstream > 0.25) maxSpd *= (1 + slipstream * 0.14);
      if (touchingRail) maxSpd *= 0.78;

      if (input.brake) {
        speed = Math.max(18, speed - st.accelBase * 1.5 * dt);
      } else if (speed < maxSpd) {
        speed = Math.min(maxSpd, speed + st.accelBase * ((nitroActive || boostPadTimer > 0) ? 2.15 : 1) * dt);
      } else {
        speed = Phys.lerp(speed, maxSpd, Math.min(1, dt * 3.4));
      }

      const speedRatio = Phys.clamp(speed / st.topSpeedBase, 0, 1.5);
      nitroFOV = Phys.lerp(nitroFOV, (nitroActive || boostPadTimer > 0) ? 1 : 0, Math.min(1, dt * 7));

      const steerPower = (1.75 + (garage.grip - 1) * 0.12) * (0.45 + 0.55 * Math.min(1, speedRatio));
      const centrifugal = (playerSeg.curve * speedRatio * speedRatio * 0.34) / st.gripFactor;
      playerX = Phys.clamp(playerX + (steerVal * steerPower - centrifugal) * dt, -0.98, 0.98);
      camRoll = Phys.lerp(camRoll, -steerVal * 0.045 - playerSeg.curve * 0.012, Math.min(1, dt * 6));

      // Smart Corner Drift + 3D Sparks!
      const curvingHard = Math.abs(playerSeg.curve) > 0.85 && Math.abs(steerVal) > 0.35 && speedRatio > 0.65 && playerY <= 0.1;
      if (curvingHard) {
        driftAmt = Phys.lerp(driftAmt, 1, Math.min(1, dt * 6.5));
        driftDir = Math.sign(steerVal);
        driftTimer += dt;
        nitro = Math.min(100, nitro + 18 * st.nitroGain * dt);
        score += 35 * dt;
        const carWorldX = playerX * (ROAD_W * 0.44);
        for (let k = 0; k < 2; k++) {
          spawnSpark3D(
            carWorldX + (k === 0 ? -1.1 : 1.1), 0.35, 1.5,
            -driftDir * (4 + Math.random() * 5), 2.5 + Math.random() * 4, 10 + Math.random() * 6,
            driftTimer > 0.65
          );
        }
      } else {
        if (driftTimer > 0.52) {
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
        playerVY -= 28 * dt;
        if (playerY <= 0) {
          playerY = 0; playerVY = 0;
          fx.shake(5); SFX.wood();
        }
      }

      posZ += speed * dt;
      score += speed * 1.45 * dt;

      // Boost Pads & Jump Ramps
      if (playerSeg.pad && playerY <= 0.2 && Math.abs(playerX - playerSeg.pad.x) < 0.36) {
        if (playerSeg.pad.type === 'boost' && boostPadTimer < 0.35) {
          boostPadTimer = 0.85;
          nitro = Math.min(100, nitro + 14);
          score += 80;
          SFX.swoosh(); haptic(10);
          fx.popup(W * 0.5, H * 0.56, 'تسريع فائق! ⚡', '#38bdf8', 16);
        } else if (playerSeg.pad.type === 'ramp' && playerY <= 0.15 && playerVY <= 0) {
          playerVY = 12.2;
          nitro = Math.min(100, nitro + 18);
          score += 140;
          SFX.launch(); haptic(14);
          fx.popup(W * 0.5, H * 0.5, 'قفزة هوائية! 🚀', '#fde047', 18);
        }
      }

      // Coins & Nitro Cells
      for (let idx = Math.max(0, playerSeg.index - 1); idx <= Math.min(track.segments.length - 1, playerSeg.index + 1); idx++) {
        const items = track.segments[idx].items;
        for (let j = 0; j < items.length; j++) {
          const it = items[j];
          if (it.collected) continue;
          if (Math.abs(playerX - it.x) < 0.32 && playerY < 2.8) {
            it.collected = true;
            if (it.type === 'coin') {
              raceCoins += 10;
              score += 50;
              SFX.merge(4);
              fx.burst(W * 0.5, H * 0.72, '#fbbf24', 8, 120, 200);
            } else {
              nitro = Math.min(100, nitro + 36);
              score += 90;
              SFX.shield(); haptic(10);
              fx.burst(W * 0.5, H * 0.72, '#38bdf8', 12, 140, 180);
              fx.popup(W * 0.5, H * 0.60, '+نيترو 🔋', '#38bdf8', 15);
            }
          }
        }
      }

      // AI Rivals, Slipstream & Collisions
      let aheadCount = 0;
      let draftingNow = false;
      for (let i = 0; i < rivals.length; i++) {
        const rv = rivals[i];
        const dz = rv.z - posZ;
        let targetSpd = rv.maxSpeed;
        if (dz > 280) targetSpd *= 0.87;
        else if (dz < -240) targetSpd *= 1.07;
        rv.speed = Phys.lerp(rv.speed, targetSpd, Math.min(1, dt * 2.2));
        rv.z += rv.speed * dt;

        rv.weavePhase += dt * (0.7 + (i % 3) * 0.25);
        const rSeg = getSegment(rv.z);
        rv.targetX = Phys.clamp(Math.sin(rv.weavePhase) * 0.58 - rSeg.curve * 0.06, -0.76, 0.76);
        rv.x = Phys.lerp(rv.x, rv.targetX, Math.min(1, dt * 2.1));

        if (rv.z > posZ) aheadCount++;
        if (dz > 8 && dz < 75 && Math.abs(rv.x - playerX) < 0.28 && playerY <= 0.6) draftingNow = true;

        if (Math.abs(rv.z - posZ) < 5.6 && Math.abs(rv.x - playerX) < 0.28 && playerY < 1.6) {
          if (nitroActive) {
            rv.x = Phys.clamp(rv.x + (rv.x >= playerX ? 0.42 : -0.42), -0.86, 0.86);
            rv.speed *= 0.76;
            if (hitCooldown <= 0) {
              hitCooldown = 0.4;
              score += 130;
              SFX.combo(3); fx.shake(6);
              fx.popup(W * 0.5, H * 0.54, 'تجاوز ناري! 🔥', '#38bdf8', 16);
            }
          } else if (hitCooldown <= 0) {
            hitCooldown = 0.55;
            speed = Math.max(22, speed * 0.78);
            playerX = Phys.clamp(playerX + (playerX >= rv.x ? 0.20 : -0.20), -0.94, 0.94);
            SFX.hit(); haptic(18); fx.shake(7);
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
      if (roundedScore !== lastScoreSent) { lastScoreSent = roundedScore; api.onScore(roundedScore); }
      updateNitroButtonUI();

      if (posZ >= track.totalLength) finishRace();
    }

    /* ---------- Real-Time 3D WebGL Spline & World Update ---------- */
    function renderWebGL3D() {
      if (!glOk || !renderer || !scene || !camera) return;

      const baseIdx = Math.max(0, Math.min(track.segments.length - 2, Math.floor(posZ / SEG_LEN)));
      const frac = (posZ - baseIdx * SEG_LEN) / SEG_LEN;
      const baseSeg = track.segments[baseIdx];
      const nextSeg = track.segments[Math.min(track.segments.length - 1, baseIdx + 1)];
      const baseY = Phys.lerp(baseSeg.y, nextSeg.y, frac);

      // Compute relative 3D spline points around player (player is at z = 0, y = 0!)
      const stripCount = DRAW_AHEAD + DRAW_BEHIND;
      const splinePts = new Array(stripCount + 1);

      // Forward integration from 0 -> DRAW_AHEAD
      let fxPos = 0, fdx = -baseSeg.curve * frac * 0.24;
      for (let i = 0; i <= DRAW_AHEAD; i++) {
        const sIdx = Math.min(track.segments.length - 1, baseIdx + i);
        const seg = track.segments[sIdx];
        const worldZ = -(i - frac) * SEG_LEN;
        const worldY = seg.y - baseY;
        splinePts[DRAW_BEHIND + i] = { x: fxPos, y: worldY, z: worldZ, segIdx: sIdx, seg, heading: fdx };
        fxPos += fdx;
        fdx += seg.curve * 0.24;
      }

      // Backward integration from -1 -> -DRAW_BEHIND
      let bxPos = 0, bdx = baseSeg.curve * (1 - frac) * 0.24;
      for (let i = 1; i <= DRAW_BEHIND; i++) {
        const sIdx = Math.max(0, baseIdx - i);
        const seg = track.segments[sIdx];
        const worldZ = (i + frac) * SEG_LEN;
        const worldY = seg.y - baseY;
        bxPos += bdx;
        bdx += seg.curve * 0.24;
        splinePts[DRAW_BEHIND - i] = { x: bxPos, y: worldY, z: worldZ, segIdx: sIdx, seg, heading: -bdx };
      }

      // 1. Update 3D Highway Ribbon & Guardrail Geometries
      const posAttr = roadGeo.attributes.position.array;
      const uvAttr = roadGeo.attributes.uv.array;
      const rLAttr = railGeoL.attributes.position.array;
      const rRAttr = railGeoR.attributes.position.array;
      const rLUv = railGeoL.attributes.uv.array;
      const rRUv = railGeoR.attributes.uv.array;
      const halfW = ROAD_W * 0.5;
      const railOff = halfW + 0.45;

      for (let i = 0; i <= stripCount; i++) {
        const pt = splinePts[i];
        const vIdx = i * 6;
        posAttr[vIdx] = pt.x - halfW;     posAttr[vIdx + 1] = pt.y; posAttr[vIdx + 2] = pt.z;
        posAttr[vIdx + 3] = pt.x + halfW; posAttr[vIdx + 4] = pt.y; posAttr[vIdx + 5] = pt.z;

        const uIdx = i * 4;
        const vCoord = (pt.segIdx) * 0.26;
        uvAttr[uIdx] = 0; uvAttr[uIdx + 1] = vCoord;
        uvAttr[uIdx + 2] = 1; uvAttr[uIdx + 3] = vCoord;

        const rU = pt.segIdx * 0.5;
        rLUv[uIdx] = rU; rLUv[uIdx + 1] = 0;
        rLUv[uIdx + 2] = rU; rLUv[uIdx + 3] = 1;
        rRUv[uIdx] = rU; rRUv[uIdx + 1] = 0;
        rRUv[uIdx + 2] = rU; rRUv[uIdx + 3] = 1;

        // Raised metallic guardrails (0.05m to 1.05m height)
        rLAttr[vIdx] = pt.x - railOff;     rLAttr[vIdx + 1] = pt.y + 0.05; rLAttr[vIdx + 2] = pt.z;
        rLAttr[vIdx + 3] = pt.x - railOff; rLAttr[vIdx + 4] = pt.y + 1.08; rLAttr[vIdx + 5] = pt.z;

        rRAttr[vIdx] = pt.x + railOff;     rRAttr[vIdx + 1] = pt.y + 0.05; rRAttr[vIdx + 2] = pt.z;
        rRAttr[vIdx + 3] = pt.x + railOff; rRAttr[vIdx + 4] = pt.y + 1.08; rRAttr[vIdx + 5] = pt.z;
      }
      roadGeo.attributes.position.needsUpdate = true;
      roadGeo.attributes.uv.needsUpdate = true;
      roadGeo.computeVertexNormals();
      railGeoL.attributes.position.needsUpdate = true;
      railGeoL.attributes.uv.needsUpdate = true;
      railGeoL.computeVertexNormals();
      railGeoR.attributes.position.needsUpdate = true;
      railGeoR.attributes.uv.needsUpdate = true;
      railGeoR.computeVertexNormals();

      // 2. Position Pooled 3D Props, Arches, Boost Pads, Jump Ramps & Collectibles
      const usedProp = {};
      Object.keys(propPool).forEach(k => { usedProp[k] = 0; propPool[k].forEach(m => { m.visible = false; }); });
      archPool.start[0].visible = false;
      archPool.finish[0].visible = false;
      archPool.gantry.forEach(m => { m.visible = false; });
      let usedGantry = 0, usedBoost = 0, usedRamp = 0, usedCoin = 0, usedNitro = 0;
      padPool.boost.forEach(m => { m.visible = false; });
      padPool.ramp.forEach(m => { m.visible = false; });
      itemPool.coin.forEach(m => { m.visible = false; });
      itemPool.nitro.forEach(m => { m.visible = false; });

      for (let i = 1; i < DRAW_AHEAD; i++) {
        const pt = splinePts[DRAW_BEHIND + i];
        const seg = pt.seg;

        // Arches
        if (seg.arch === 'start') {
          const a = archPool.start[0];
          a.visible = true; a.position.set(pt.x, pt.y, pt.z);
        } else if (seg.arch === 'finish') {
          const a = archPool.finish[0];
          a.visible = true; a.position.set(pt.x, pt.y, pt.z);
        } else if ((seg.arch === 'gantry' || seg.arch === 'tunnel') && usedGantry < archPool.gantry.length) {
          const a = archPool.gantry[usedGantry++];
          a.visible = true; a.position.set(pt.x, pt.y, pt.z);
        }

        // Boost Pads & Jump Ramps
        if (seg.pad) {
          const px = pt.x + seg.pad.x * (ROAD_W * 0.44);
          if (seg.pad.type === 'boost' && usedBoost < padPool.boost.length) {
            const m = padPool.boost[usedBoost++];
            m.visible = true; m.position.set(px, pt.y + 0.08, pt.z);
          } else if (seg.pad.type === 'ramp' && usedRamp < padPool.ramp.length) {
            const m = padPool.ramp[usedRamp++];
            m.visible = true; m.position.set(px, pt.y + 0.35, pt.z);
          }
        }

        // 3D Coins & Nitro Cells
        for (let k = 0; k < seg.items.length; k++) {
          const it = seg.items[k];
          if (it.collected) continue;
          const ix = pt.x + it.x * (ROAD_W * 0.44);
          const bob = Math.sin(elapsed * 5 + seg.index) * 0.28;
          if (it.type === 'coin' && usedCoin < itemPool.coin.length) {
            const m = itemPool.coin[usedCoin++];
            m.visible = true;
            m.position.set(ix, pt.y + 1.3 + bob, pt.z);
            m.rotation.y = elapsed * 3.4 + seg.index * 0.5;
          } else if (it.type === 'nitro' && usedNitro < itemPool.nitro.length) {
            const m = itemPool.nitro[usedNitro++];
            m.visible = true;
            m.position.set(ix, pt.y + 1.5 + bob, pt.z);
            m.rotation.y = elapsed * 2.6;
            m.rotation.z = 0.22;
          }
        }

        // Roadside 3D Props
        for (let p = 0; p < seg.props.length; p++) {
          const pr = seg.props[p];
          const pool = propPool[pr.type];
          if (!pool) continue;
          const u = usedProp[pr.type];
          if (u >= pool.length) continue;
          usedProp[pr.type] = u + 1;
          const mesh = pool[u];
          mesh.visible = true;
          mesh.position.set(pt.x + pr.side * (halfW * pr.dist + 2.5), pt.y - 0.3, pt.z);
          mesh.scale.setScalar(pr.scale);
          if (pr.type === 'palm') mesh.rotation.y = seg.index * 0.9;
        }
      }

      // 3. Position 3D AI Rival Supercars on Spline
      for (let i = 0; i < rivals.length; i++) {
        const rv = rivals[i];
        const rc = rivalCars3D[i];
        if (!rc) continue;
        const relSegs = (rv.z - posZ) / SEG_LEN;
        if (relSegs < -DRAW_BEHIND + 1 || relSegs >= DRAW_AHEAD - 1) {
          rc.root.visible = false;
          continue;
        }
        const fIdx = Math.floor(relSegs);
        const fFrac = relSegs - fIdx;
        const pA = splinePts[DRAW_BEHIND + fIdx];
        const pB = splinePts[DRAW_BEHIND + fIdx + 1];
        if (!pA || !pB) { rc.root.visible = false; continue; }
        rc.root.visible = true;
        const sx = Phys.lerp(pA.x, pB.x, fFrac) + rv.x * (ROAD_W * 0.44);
        const sy = Phys.lerp(pA.y, pB.y, fFrac);
        const sz = Phys.lerp(pA.z, pB.z, fFrac);
        rc.root.position.set(sx, sy, sz);
        rc.bodyGroup.rotation.y = -(rv.targetX - rv.x) * 0.25;
        rc.wheels.forEach(w => { w.rotation.x -= rv.speed * 0.04; });
        if (rc.crownMesh) rc.crownMesh.rotation.y = elapsed * 2.4;
        if (rc.flames.length) {
          const bossFlame = rv.isBoss && Math.sin(elapsed * 3) > 0.25;
          rc.flames.forEach(fl => { fl.visible = bossFlame; });
        }
      }

      // 4. Update Player 3D Supercar (Drift Yaw, Body Roll, Suspension, Spinning Wheels, Nitro Flames!)
      const carWorldX = playerX * (ROAD_W * 0.44);
      const carBounce = playerY <= 0.05 && speed > 10 ? Math.sin(elapsed * 26) * 0.035 : 0;
      playerCar3D.root.position.set(carWorldX, 0, 0);
      playerCar3D.bodyGroup.position.y = playerY + carBounce;
      playerCar3D.bodyGroup.rotation.y = -(steerVal * 0.14 + driftAmt * driftDir * 0.26);
      playerCar3D.bodyGroup.rotation.z = -steerVal * 0.075 - driftAmt * driftDir * 0.06;
      playerCar3D.bodyGroup.rotation.x = playerY > 0.05 ? Phys.clamp(playerVY * 0.025, -0.22, 0.28) : (nitroActive ? 0.03 : 0);

      const shScale = Math.max(0.45, 1 - playerY * 0.1);
      playerCar3D.shadow.scale.set(shScale, shScale, 1);

      playerCar3D.wheels.forEach(w => { w.rotation.x -= speed * 0.04; });
      playerCar3D.frontWheelPivots.forEach(p => { p.rotation.y = -steerVal * 0.34; });

      const turboOn = nitroActive || boostPadTimer > 0;
      playerCar3D.tailMat.emissiveIntensity = (input.brake || driftAmt > 0.35) ? 6.5 : 3.2;
      if (tailLight) tailLight.intensity = (input.brake || driftAmt > 0.35) ? 4.2 : 2.2;
      if (nitroLight) nitroLight.intensity = turboOn ? (5.5 + Math.sin(elapsed * 45) * 1.2) : 0;
      playerCar3D.flames.forEach(fl => {
        fl.visible = turboOn;
        if (turboOn) {
          const s = 0.85 + Math.sin(elapsed * 58) * 0.24;
          fl.scale.set(1, 1, s);
        }
      });

      // 5. Update 3D Drift Sparks & Falling Snow
      if (sparkPoints) {
        for (let i = 0; i < SPARK_MAX; i++) {
          const sp = sparks3D[i];
          sparkPosArr[i * 3] = sp.x;
          sparkPosArr[i * 3 + 1] = sp.y;
          sparkPosArr[i * 3 + 2] = sp.z;
          sparkColArr[i * 3] = sp.r;
          sparkColArr[i * 3 + 1] = sp.g;
          sparkColArr[i * 3 + 2] = sp.b;
        }
        sparkPoints.geometry.attributes.position.needsUpdate = true;
        sparkPoints.geometry.attributes.color.needsUpdate = true;
      }

      if (snowPoints && snowPosArr) {
        const snCount = snowPosArr.length / 3;
        for (let i = 0; i < snCount; i++) {
          snowPosArr[i * 3 + 1] -= 0.14;
          snowPosArr[i * 3 + 2] += (speed * 0.02 + 0.35);
          if (snowPosArr[i * 3 + 1] < 0 || snowPosArr[i * 3 + 2] > 14) {
            snowPosArr[i * 3] = carWorldX + (Math.random() - 0.5) * 55;
            snowPosArr[i * 3 + 1] = 10 + Math.random() * 14;
            snowPosArr[i * 3 + 2] = -70 - Math.random() * 25;
          }
        }
        snowPoints.geometry.attributes.position.needsUpdate = true;
      }

      // 6. Dynamic Chase Camera (Smooth Follow, Nitro FOV Surge, Banking Roll!)
      const targetFov = 58 + nitroFOV * 21;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
      const shakeAmt = nitroActive ? 0.09 : 0;
      const aheadPt = splinePts[DRAW_BEHIND + 7] || splinePts[DRAW_BEHIND];
      camera.position.set(
        carWorldX * 0.82 + (Math.random() - 0.5) * shakeAmt,
        4.15 + playerY * 0.45 + (Math.random() - 0.5) * shakeAmt,
        9.4 - nitroFOV * 1.1
      );
      camera.lookAt(
        carWorldX * 0.55 + aheadPt.x * 0.25,
        1.55 + aheadPt.y * 0.22 + playerY * 0.35,
        -48
      );
      camera.rotation.z += camRoll;

      renderer.render(scene, camera);
    }

    /* ---------- Transparent 2D Cinema Glass HUD & FX Overlay ---------- */
    function renderHUD() {
      ctx.clearRect(0, 0, W, H);
      fx.beginShake(ctx);

      // Nitro Warp Speed-Lines at Screen Edges
      if (nitroFOV > 0.12) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(125,211,252,${nitroFOV * 0.52})`;
        ctx.lineWidth = 2.2;
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2 + elapsed * 1.5;
          const r1 = W * 0.38, r2 = W * 0.74;
          ctx.beginPath();
          ctx.moveTo(W * 0.5 + Math.cos(ang) * r1, H * 0.48 + Math.sin(ang) * r1);
          ctx.lineTo(W * 0.5 + Math.cos(ang) * r2, H * 0.48 + Math.sin(ang) * r2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Slipstream Aero Ribbons
      if (slipstream > 0.22) {
        ctx.save();
        ctx.strokeStyle = `rgba(255,255,255,${slipstream * 0.42})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const lx = W * (0.28 + i * 0.09);
          const ly = ((elapsed * 440 + i * 75) % (H * 0.45)) + H * 0.36;
          ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly + 28); ctx.stroke();
        }
        ctx.restore();
      }

      fx.endShake(ctx);
      fx.draw(ctx, W, H);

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

      // Top-Center: Dynamic Upcoming Sharp-Turn Sign
      if (phase === 'racing') {
        const aheadSeg = getSegment(posZ + SEG_LEN * 18);
        if (Math.abs(aheadSeg.curve) >= 1.35) {
          const turnRight = aheadSeg.curve > 0;
          ctx.save();
          ctx.globalAlpha = 0.65 + Math.sin(elapsed * 14) * 0.35;
          Draw.hudPill(ctx, W * 0.5 - 22, 13, 44, 34);
          ctx.fillStyle = '#fbbf24';
          ctx.font = '900 20px Cairo, Tajawal, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(turnRight ? '↱' : '↰', W * 0.5, 36);
          ctx.restore();
        }
      }

      // Top-Right: Digital Speedometer (km/h) + Nitro Gauge
      Draw.hudPill(ctx, W - 134, 10, 124, 46);
      const kmh = Math.round(speed * 3.6);
      ctx.textAlign = 'left';
      ctx.fillStyle = (nitroActive || boostPadTimer > 0) ? '#38bdf8' : '#ffffff';
      ctx.font = '900 19px Cairo, Tajawal, system-ui, sans-serif';
      ctx.fillText(String(kmh), W - 122, 32);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.fillText('كم/س', W - 18, 31);
      Draw.hudBar(ctx, W - 124, 42, 104, 6, nitro / 100, '#0284c7', nitro >= 22 ? '#38bdf8' : '#64748b');

      // Starting Countdown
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

    function renderAll() {
      renderWebGL3D();
      renderHUD();
    }

    function loop(ts) {
      if (destroyed || paused) { rafId = null; return; }
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      if (!garageOpen) update(dt);
      renderAll();
      if (!destroyed && !paused) rafId = requestAnimationFrame(loop);
      else rafId = null;
    }

    function startLoop() {
      if (rafId !== null || destroyed || paused) return;
      lastTs = 0;
      rafId = requestAnimationFrame(loop);
    }

    resetRace();
    renderAll();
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
      onThemeChange() { renderAll(); },
      destroy() {
        destroyed = true;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        if (renderer) {
          try { renderer.dispose(); } catch (_) {}
          renderer = null;
        }
        if (glCanvas && glCanvas.parentNode) glCanvas.parentNode.removeChild(glCanvas);
      }
    };
  });
})();
