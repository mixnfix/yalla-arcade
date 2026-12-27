/* =====================================================================
 * قائد المجرة 3D — True Three.js WebGL AAA 3D Space Combat Shooter
 * PBR Metallic Starfighter · Homing Missiles · Barrel Roll · 3D Mothership Bosses
 * 3 Galaxies · 30 Handcrafted Missions · Persistent Hangar Upgrades
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX, Store } = window.YallaStudio;

  const WORLDS = [
    {
      name: 'مدار زحل الذهبي',
      skyTop: '#050816', skyMid: '#1e1b4b', skyBot: '#431407',
      nebulaA: 'rgba(245,158,11,0.34)', nebulaB: 'rgba(56,189,248,0.22)',
      fogHex: 0x0d0b1e, planetCol: 0xeab308, ringCol: 0xfde68a,
      starCol: 0xfef3c7, sunHex: 0xffd27d, enemyHex: 0xdc2626
    },
    {
      name: 'سديم الياقوت',
      skyTop: '#020617', skyMid: '#0f172a', skyBot: '#3b0764',
      nebulaA: 'rgba(56,189,248,0.34)', nebulaB: 'rgba(192,132,252,0.28)',
      fogHex: 0x0b0e26, planetCol: 0x0ea5e9, ringCol: 0x67e8f9,
      starCol: 0xe0f2fe, sunHex: 0x7dd3fc, enemyHex: 0xa855f7
    },
    {
      name: 'قلب المجرة',
      skyTop: '#09040c', skyMid: '#3b0716', skyBot: '#7c2d12',
      nebulaA: 'rgba(244,63,94,0.36)', nebulaB: 'rgba(251,191,36,0.28)',
      fogHex: 0x1a0810, planetCol: 0xf97316, ringCol: 0xfbbf24,
      starCol: 0xfecdd3, sunHex: 0xfb923c, enemyHex: 0xf59e0b
    }
  ];

  const MISSION_NAMES = [
    'دورية المدار', 'حزام الكويكبات', 'بوابة زحل', 'مطاردة القراصنة', 'سفينة زعيم المدار',
    'غبار النجوم', 'عاصفة النيازك', 'خط الدفاع الأول', 'هجوم السرب', 'نهائي مدار زحل',
    'مدخل السديم', 'حلقات الياقوت', 'كمين الفضاء', 'برق الكريستال', 'مدمرة سديم الياقوت',
    'ممر الليزر', 'أسطول الظلام', 'حاجز البلازما', 'حصار المحطة', 'معركة الياقوت الكبرى',
    'حافة المستعر', 'نهر النجوم', 'صائدو المجرة', 'ثقب الجاذبية', 'عملاق قلب المجرة',
    'جدار النار', 'عاصفة التوربو', 'الأسطول الملكي', 'الهجوم الأخير', 'سيد المجرة الأسطوري'
  ];

  function loadHangar() {
    const def = { crystals: 60, laser: 1, missile: 1, shield: 1 };
    const saved = Store.get('galaxy_cmd_3d_hangar', null);
    if (!saved || typeof saved !== 'object') return def;
    return {
      crystals: Math.max(0, Number(saved.crystals) || 0),
      laser: Phys.clamp(Number(saved.laser) || 1, 1, 5),
      missile: Phys.clamp(Number(saved.missile) || 1, 1, 5),
      shield: Phys.clamp(Number(saved.shield) || 1, 1, 5)
    };
  }
  function saveHangar(h) { Store.set('galaxy_cmd_3d_hangar', h); }
  function upgCost(lv) { return 45 + (lv - 1) * 55; }

  function makeSpaceSkyTexture(THREE, wInfo) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, wInfo.skyTop);
    grad.addColorStop(0.5, wInfo.skyMid);
    grad.addColorStop(1, wInfo.skyBot);
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);

    // Volumetric Nebula Clouds
    [[140, 110, 130, wInfo.nebulaA], [370, 130, 145, wInfo.nebulaB], [256, 95, 110, wInfo.nebulaA]].forEach(([x, y, r, col]) => {
      const rg = g.createRadialGradient(x, y, 4, x, y, r);
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, 512, 256);
    });

    // Crisp Starfield
    for (let i = 0; i < 160; i++) {
      const sx = (i * 89) % 512;
      const sy = (i * 53) % 256;
      const sz = (i % 7 === 0) ? 2.2 : 1.1;
      g.fillStyle = i % 5 === 0 ? '#fde68a' : '#ffffff';
      g.fillRect(sx, sy, sz, sz);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    return tex;
  }

  function makePlanetTexture(THREE, baseHex) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    const colStr = '#' + baseHex.toString(16).padStart(6, '0');
    g.fillStyle = colStr;
    g.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 128; y += 8) {
      g.fillStyle = y % 16 === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.22)';
      g.fillRect(0, y, 256, 4 + (y % 5));
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  /* ---------- Sculpted 3D Metallic Player Starfighter ---------- */
  function buildStarfighter3D(THREE) {
    const root = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.82, roughness: 0.20 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.88, roughness: 0.18 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.55, roughness: 0.4 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x082f49, metalness: 0.95, roughness: 0.05 });

    // Pointed Nose + Main Fuselage
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.8, 6), hullMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 0, -1.6);
    root.add(nose);

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 2.4), hullMat);
    body.position.set(0, 0, 0.25);
    root.add(body);

    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 2.8), goldMat);
    spine.position.set(0, 0.34, -0.1);
    root.add(spine);

    // Tinted Glass Canopy
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), glassMat);
    canopy.scale.set(0.95, 0.65, 2.05);
    canopy.position.set(0, 0.36, -0.25);
    root.add(canopy);

    // Swept Delta Wings + Gold Leading Trim + Wingtip Laser Cannons
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.7);
    wingShape.lineTo(2.45, -0.55);
    wingShape.lineTo(2.45, -1.05);
    wingShape.lineTo(0, -0.75);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
    wingGeo.rotateX(-Math.PI / 2);

    const wingR = new THREE.Mesh(wingGeo, hullMat);
    wingR.position.set(0.45, -0.05, 0.2);
    const wingL = new THREE.Mesh(wingGeo, hullMat);
    wingL.scale.x = -1;
    wingL.position.set(-0.45, -0.05, 0.2);
    root.add(wingL, wingR);

    [-2.55, 2.55].forEach(cx => {
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.5, 8), goldMat);
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(cx, 0, 0.35);
      root.add(cannon);
    });

    // Twin Vertical Tail Fins
    [-0.66, 0.66].forEach(fx => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.85, 1.15), goldMat);
      fin.position.set(fx, 0.45, 0.95);
      fin.rotation.z = fx > 0 ? -0.24 : 0.24;
      root.add(fin);
    });

    // Twin Ion Thrusters + Blazing Additive Cyan Cones
    const thrusters = [];
    [-0.42, 0.42].forEach(tx => {
      const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.45, 10), darkMat);
      noz.rotation.x = Math.PI / 2;
      noz.position.set(tx, -0.04, 1.52);
      root.add(noz);

      const coneGeo = new THREE.ConeGeometry(0.24, 2.1, 10, 1, true);
      coneGeo.rotateX(Math.PI / 2);
      coneGeo.translate(0, 0, 1.05);
      const flame = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({
        color: 0x38bdf8, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      }));
      flame.position.set(tx, -0.04, 1.65);
      const coreGeo = new THREE.ConeGeometry(0.12, 1.25, 8, 1, true);
      coreGeo.rotateX(Math.PI / 2);
      coreGeo.translate(0, 0, 0.62);
      flame.add(new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      })));
      root.add(flame);
      thrusters.push(flame);
    });

    // Translucent Energy Shield Bubble (visible during Barrel Roll or Hit Shield)
    const shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(2.35, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, wireframe: false, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    root.add(shieldMesh);

    const engLight = new THREE.PointLight(0x38bdf8, 2.4, 12);
    engLight.position.set(0, 0, 2.8);
    root.add(engLight);

    return { root, thrusters, shieldMesh, engLight };
  }

  /* ---------- Sculpted 3D Enemy Fighter & Boss Dreadnought ---------- */
  function buildEnemy3D(THREE, colorHex, isBoss) {
    const grp = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: isBoss ? 0x1e293b : colorHex, metalness: 0.82, roughness: 0.24 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 2.4 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });

    if (isBoss) {
      // Colossal Multi-Part 3D Dreadnought Mothership!
      const coreHull = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.4, 5.2), hullMat);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 2.4), trimMat);
      bridge.position.set(0, 1.8, -0.4);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.8, 3.2), hullMat);
      wingL.position.set(-5.2, 0, 0.4);
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.8, 3.2), hullMat);
      wingR.position.set(5.2, 0, 0.4);
      const reactor = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 12), glowMat);
      reactor.position.set(0, 0, 2.4);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.16, 8, 24), trimMat);
      ring.position.set(0, 0, 2.2);
      grp.add(coreHull, bridge, wingL, wingR, reactor, ring);
      grp.userData.ring = ring;
      grp.userData.reactor = reactor;
    } else {
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.58, 2.1, 5), hullMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.z = 0.8;
      const wings = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 1.1), hullMat);
      wings.rotation.z = 0.08;
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.26, 0.35), glowMat);
      eye.position.set(0, 0.18, 0.9);
      grp.add(nose, wings, eye);
    }
    return grp;
  }

  registerGame('galaxy-commander-3d', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const missionName = MISSION_NAMES[level - 1] || `مهمة ${level}`;
    const targetKills = isBossLevel ? 12 + Math.floor(level * 0.45) : 14 + Math.floor(level * 0.65);

    const stage = makeCanvasStage(container, 410, 0.58, 465);
    const { W, H, wrap, frame, canvas: hudCanvas, ctx, overlay } = stage;
    const fx = createFX();
    hudCanvas.style.position = 'relative';
    hudCanvas.style.zIndex = '2';

    // Hangar Upgrade Drawer
    const hangarEl = document.createElement('div');
    hangarEl.className = 'hidden absolute inset-0 z-30 rounded-2xl bg-[#070b13]/95 backdrop-blur-lg flex flex-col justify-between p-4 text-white overflow-y-auto';
    frame.appendChild(hangarEl);

    // Utility Strip
    const utilBar = document.createElement('div');
    utilBar.className = 'w-full max-w-[410px] flex items-center justify-between gap-2 px-1';
    utilBar.innerHTML = `
      <div class="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
        <span class="px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-cyan-300 tabular-nums" data-crys>💎 0</span>
        <span class="text-slate-400 truncate">${isBossLevel ? '👑 معركة السفينة الأم 3D' : 'اسحب للتحليق · إطلاق تلقائي'}</span>
      </div>
      <button type="button" data-open-hangar class="btn-tactile px-3 py-1 rounded-xl bg-amber-500/20 border border-amber-400/45 text-amber-300 text-xs font-extrabold">🔧 الحظيرة</button>
    `;
    wrap.appendChild(utilBar);
    const crysBadgeEl = utilBar.querySelector('[data-crys]');
    const openHangarBtn = utilBar.querySelector('[data-open-hangar]');

    // Tactile LTR Action Controls (NEVER rebuilt during play)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[410px] grid grid-cols-3 gap-2 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-ctrl="left" class="btn-tactile py-3 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-sm flex items-center justify-center gap-1">
        <span>◀</span><span class="text-xs">يسار</span>
      </button>
      <button type="button" dir="ltr" data-ctrl="missile" class="btn-tactile relative overflow-hidden py-3 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-xs flex items-center justify-center gap-1">
        <span data-msl-fill class="absolute inset-y-0 left-0 bg-white/25 pointer-events-none" style="width:100%"></span>
        <span class="relative z-10">🚀</span><span class="relative z-10" data-msl-lbl>صواريخ</span>
      </button>
      <button type="button" dir="ltr" data-ctrl="right" class="btn-tactile py-3 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-sm flex items-center justify-center gap-1">
        <span class="text-xs">يمين</span><span>▶</span>
      </button>
    `;
    wrap.appendChild(controls);
    const btnLeft = controls.querySelector('[data-ctrl="left"]');
    const btnRight = controls.querySelector('[data-ctrl="right"]');
    const btnMissile = controls.querySelector('[data-ctrl="missile"]');
    const mslFillEl = controls.querySelector('[data-msl-fill]');
    const mslLblEl = controls.querySelector('[data-msl-lbl]');

    let hangar = loadHangar();
    function refreshCrys() { if (crysBadgeEl) crysBadgeEl.textContent = `💎 ${hangar.crystals}`; }
    refreshCrys();

    // Real Three.js WebGL 3D Initialization
    const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : null;
    let renderer = null, scene = null, camera = null, glCanvas = null, glOk = false;
    let ship3D = null, planetGroup = null, starPoints = null, starPosArr = null;
    const meshPools = { enemies: [], boss: null, asteroids: [], pLasers: [], eLasers: [], missiles: [], rings: [], pickups: [], explosions: [] };

    function initWebGL() {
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

        renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(W, H, false);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;
        renderer.outputEncoding = THREE.sRGBEncoding;

        scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(W_INFO.fogHex, 0.0042);

        camera = new THREE.PerspectiveCamera(62, W / H, 0.5, 500);
        camera.position.set(0, 3.2, 11.5);
        camera.lookAt(0, 0.5, -40);

        const skyTex = makeSpaceSkyTexture(THREE, W_INFO);
        scene.background = skyTex;
        try {
          const pmrem = new THREE.PMREMGenerator(renderer);
          pmrem.compileEquirectangularShader();
          scene.environment = pmrem.fromEquirectangular(skyTex).texture;
          pmrem.dispose();
        } catch (_) {}

        scene.add(new THREE.HemisphereLight(0x93c5fd, 0x1e1b4b, 1.0));
        const sunL = new THREE.DirectionalLight(W_INFO.sunHex, 1.9);
        sunL.position.set(30, 45, -60);
        scene.add(sunL);
        const rimL = new THREE.DirectionalLight(0x38bdf8, 0.85);
        rimL.position.set(-25, 10, 35);
        scene.add(rimL);

        // Colossal 3D Ringed Planet in Background!
        planetGroup = new THREE.Group();
        const pTex = makePlanetTexture(THREE, W_INFO.planetCol);
        const planet = new THREE.Mesh(
          new THREE.SphereGeometry(28, 28, 20),
          new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.65, metalness: 0.15, fog: false })
        );
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(36, 52, 48),
          new THREE.MeshBasicMaterial({ color: W_INFO.ringCol, transparent: true, opacity: 0.45, side: THREE.DoubleSide, fog: false })
        );
        ring.rotation.x = Math.PI * 0.42;
        ring.rotation.y = 0.25;
        planetGroup.add(planet, ring);
        planetGroup.position.set(-34, 24, -195);
        scene.add(planetGroup);

        // 3D Flying Starfield Streaks
        const sCount = 260;
        const sGeo = new THREE.BufferGeometry();
        starPosArr = new Float32Array(sCount * 3);
        for (let i = 0; i < sCount; i++) {
          starPosArr[i * 3] = (Math.random() - 0.5) * 95;
          starPosArr[i * 3 + 1] = (Math.random() - 0.5) * 65;
          starPosArr[i * 3 + 2] = -Math.random() * 200 + 15;
        }
        sGeo.setAttribute('position', new THREE.BufferAttribute(starPosArr, 3));
        starPoints = new THREE.Points(sGeo, new THREE.PointsMaterial({ color: W_INFO.starCol, size: 0.48, transparent: true, opacity: 0.9 }));
        scene.add(starPoints);

        // Player Starfighter
        ship3D = buildStarfighter3D(THREE);
        scene.add(ship3D.root);

        // Pre-allocate 3D Pools (zero per-frame GC!)
        for (let i = 0; i < 16; i++) {
          const e = buildEnemy3D(THREE, W_INFO.enemyHex, false);
          e.visible = false; scene.add(e); meshPools.enemies.push(e);
        }
        meshPools.boss = buildEnemy3D(THREE, W_INFO.enemyHex, true);
        meshPools.boss.visible = false;
        scene.add(meshPools.boss);

        const astGeo = new THREE.DodecahedronGeometry(1.5, 0);
        const astMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9, metalness: 0.15 });
        for (let i = 0; i < 18; i++) {
          const a = new THREE.Mesh(astGeo, astMat);
          a.visible = false; scene.add(a); meshPools.asteroids.push(a);
        }

        const pLasGeo = new THREE.CylinderGeometry(0.10, 0.10, 3.6, 6);
        pLasGeo.rotateX(Math.PI / 2);
        const pLasMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
        for (let i = 0; i < 36; i++) {
          const b = new THREE.Mesh(pLasGeo, pLasMat);
          b.visible = false; scene.add(b); meshPools.pLasers.push(b);
        }

        const eLasGeo = new THREE.SphereGeometry(0.38, 8, 8);
        const eLasMat = new THREE.MeshBasicMaterial({ color: 0xff2a55 });
        for (let i = 0; i < 28; i++) {
          const b = new THREE.Mesh(eLasGeo, eLasMat);
          b.visible = false; scene.add(b); meshPools.eLasers.push(b);
        }

        const mslGeo = new THREE.ConeGeometry(0.22, 1.6, 8);
        mslGeo.rotateX(-Math.PI / 2);
        const mslMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        for (let i = 0; i < 12; i++) {
          const m = new THREE.Mesh(mslGeo, mslMat);
          m.visible = false; scene.add(m); meshPools.missiles.push(m);
        }

        const ringGeo = new THREE.TorusGeometry(3.2, 0.22, 10, 24);
        const ringMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.5 });
        for (let i = 0; i < 4; i++) {
          const r = new THREE.Mesh(ringGeo, ringMat);
          r.visible = false; scene.add(r); meshPools.rings.push(r);
        }

        const pickGeo = new THREE.OctahedronGeometry(0.75, 0);
        const pickMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.4, metalness: 0.8 });
        for (let i = 0; i < 10; i++) {
          const p = new THREE.Mesh(pickGeo, pickMat);
          p.visible = false; scene.add(p); meshPools.pickups.push(p);
        }

        const expGeo = new THREE.SphereGeometry(1, 10, 8);
        for (let i = 0; i < 10; i++) {
          const ex = new THREE.Mesh(expGeo, new THREE.MeshBasicMaterial({
            color: 0xf97316, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false
          }));
          ex.visible = false; scene.add(ex); meshPools.explosions.push(ex);
        }

        return true;
      } catch (_) {
        if (glCanvas && glCanvas.parentNode) glCanvas.parentNode.removeChild(glCanvas);
        return false;
      }
    }

    glOk = initWebGL();

    // Game Simulation State
    let rafId = null, lastTs = 0, paused = false, hangarOpen = false, destroyed = false;
    let phase = 'playing'; // 'playing' | 'boss' | 'done'
    let elapsed = 0, score = 0, lastScoreSent = -1;
    let kills = 0, earnedCrystals = 0;
    let maxHp = 5, hp = 5, invuln = 0;
    let shipX = 0, shipY = 0, shipVX = 0, shipVY = 0;
    let rollAnim = 0, fireTimer = 0, missileCharge = 100;
    let spawnTimer = 0.6, astTimer = 0.9, ringTimer = 5.5;
    let enemies = [], boss = null, asteroids = [], pLasers = [], eLasers = [], missiles = [], rings = [], pickups = [], explosions = [];

    const input = { left: false, right: false, up: false, down: false, dragActive: false, dragX: 0, dragY: 0 };

    function updateMissileUI() {
      const pct = Math.round(Phys.clamp(missileCharge, 0, 100));
      if (mslFillEl) mslFillEl.style.width = `${pct}%`;
      if (mslLblEl) mslLblEl.textContent = pct >= 100 ? 'إطلاق! 🔥' : `صواريخ ${pct}%`;
      if (btnMissile) btnMissile.style.opacity = pct >= 100 ? '1' : '0.68';
    }

    function fireMissiles() {
      if (paused || hangarOpen || phase === 'done') return;
      if (missileCharge < 100) return;
      const targets = [];
      if (boss && boss.hp > 0) targets.push(boss);
      for (let i = 0; i < enemies.length; i++) targets.push(enemies[i]);
      const salvoCount = 3 + hangar.missile;
      missileCharge = 0;
      SFX.launch();
      SFX.swoosh();
      haptic(16);
      fx.shake(6);
      fx.popup(W * 0.5, H * 0.54, `وابل صواريخ ×${salvoCount}! 🚀`, '#fbbf24', 17);
      for (let i = 0; i < salvoCount; i++) {
        const tgt = targets.length ? targets[i % targets.length] : null;
        missiles.push({
          x: shipX + (i % 2 === 0 ? -1.8 : 1.8),
          y: shipY - 0.2,
          z: -1.5,
          vx: (i % 2 === 0 ? -8 : 8),
          vy: (i - salvoCount * 0.5) * 1.4,
          vz: -68,
          target: tgt,
          dmg: 2.2 + hangar.missile * 0.7,
          life: 2.8
        });
      }
      updateMissileUI();
    }

    function triggerRoll() {
      if (paused || hangarOpen || phase === 'done' || rollAnim > 0) return;
      rollAnim = 0.55;
      invuln = Math.max(invuln, 0.65);
      SFX.swoosh();
      haptic(10);
    }

    function resetMission() {
      overlay.hide();
      hangarEl.classList.add('hidden');
      hangarOpen = false;
      paused = false;
      api.onPauseChange(false);

      phase = 'playing';
      elapsed = 0;
      score = 0;
      lastScoreSent = 0;
      kills = 0;
      earnedCrystals = 0;
      maxHp = 4 + hangar.shield;
      hp = maxHp;
      invuln = 0;
      shipX = 0; shipY = 0; shipVX = 0; shipVY = 0;
      rollAnim = 0; fireTimer = 0.1; missileCharge = 100;
      spawnTimer = 0.5; astTimer = 0.8; ringTimer = 4.5;
      enemies = []; boss = null; asteroids = []; pLasers = []; eLasers = []; missiles = []; rings = []; pickups = []; explosions = [];
      fx.clear();

      api.onScore(0);
      api.onGoal(`المستوى ${level}/30 · ${W_INFO.name} — ${missionName} (${isBossLevel ? 'دمّر السفينة الأم 👑' : `دمّر ${targetKills} مقاتلة`})`);
      refreshCrys();
      updateMissileUI();
    }

    function renderHangar() {
      refreshCrys();
      const items = [
        { key: 'laser', icon: '⚡', title: 'مدافع البلازما', lv: hangar.laser, desc: 'قوة نيران ومعدل إطلاق أعلى' },
        { key: 'missile', icon: '🚀', title: 'الصواريخ الموجهة', lv: hangar.missile, desc: 'عدد وضرر أكبر في كل وابل' },
        { key: 'shield', icon: '🛡️', title: 'درع المقاتلة', lv: hangar.shield, desc: 'طاقة درع أكبر ضد الليزر' }
      ];
      hangarEl.innerHTML = `
        <div class="space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-black text-cyan-300">🔧 حظيرة المقاتلة 3D</h3>
            <span class="px-2.5 py-1 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 text-xs font-extrabold tabular-nums">💎 ${hangar.crystals}</span>
          </div>
          <div class="space-y-2">
            ${items.map(r => {
              const maxed = r.lv >= 5;
              const cost = upgCost(r.lv);
              const canBuy = !maxed && hangar.crystals >= cost;
              return `
                <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <div class="text-right">
                    <div class="text-xs font-black">${r.icon} ${r.title} <span class="text-cyan-300">م${r.lv}/5</span></div>
                    <div class="text-[10px] text-slate-400">${r.desc}</div>
                  </div>
                  <button type="button" data-upg="${r.key}" ${canBuy ? '' : 'disabled'}
                    class="btn-tactile shrink-0 px-3 py-1.5 rounded-xl text-xs font-black ${
                      maxed ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                        : canBuy ? 'bg-cyan-400 text-slate-950 shadow' : 'bg-white/10 text-slate-400 opacity-60'
                    }">${maxed ? 'أقصى حد ✓' : `ترقية 💎${cost}`}</button>
                </div>`;
            }).join('')}
          </div>
        </div>
        <button type="button" data-close-hangar class="btn-tactile w-full mt-3 py-2.5 rounded-xl bg-gradient-to-b from-sky-400 to-sky-600 text-white text-sm font-black shadow-lg">عودة للمعركة ▶</button>
      `;
      hangarEl.querySelectorAll('[data-upg]').forEach(btn => {
        btn.addEventListener('click', () => {
          const k = btn.dataset.upg;
          const cost = upgCost(hangar[k]);
          if (hangar[k] < 5 && hangar.crystals >= cost) {
            hangar.crystals -= cost;
            hangar[k] += 1;
            saveHangar(hangar);
            maxHp = 4 + hangar.shield;
            hp = Math.min(maxHp, hp + 1);
            SFX.win(); haptic(14);
            renderHangar();
          }
        });
      });
      const cb = hangarEl.querySelector('[data-close-hangar]');
      if (cb) cb.addEventListener('click', () => { SFX.tap(); hangarOpen = false; hangarEl.classList.add('hidden'); lastTs = 0; });
    }

    if (openHangarBtn) openHangarBtn.addEventListener('click', () => { SFX.tap(); hangarOpen = true; renderHangar(); hangarEl.classList.remove('hidden'); });

    // Input Wiring
    function bindHold(el, key) {
      if (!el) return;
      const down = (e) => { e.preventDefault(); input[key] = true; };
      const up = () => { input[key] = false; };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    }
    bindHold(btnLeft, 'left');
    bindHold(btnRight, 'right');
    if (btnMissile) btnMissile.addEventListener('pointerdown', (e) => { e.preventDefault(); fireMissiles(); });

    let lastTapTs = 0;
    const onCanvasDown = (e) => {
      if (paused || hangarOpen || phase === 'done') return;
      const now = Date.now();
      if (now - lastTapTs < 260) triggerRoll();
      lastTapTs = now;
      const rect = hudCanvas.getBoundingClientRect();
      input.dragActive = true;
      input.dragX = (((e.clientX - rect.left) / Math.max(1, rect.width)) - 0.5) * 18;
      input.dragY = (0.5 - ((e.clientY - rect.top) / Math.max(1, rect.height))) * 11;
    };
    const onCanvasMove = (e) => {
      if (!input.dragActive || paused || hangarOpen) return;
      const rect = hudCanvas.getBoundingClientRect();
      input.dragX = (((e.clientX - rect.left) / Math.max(1, rect.width)) - 0.5) * 18;
      input.dragY = (0.5 - ((e.clientY - rect.top) / Math.max(1, rect.height))) * 11;
    };
    const onCanvasUp = () => { input.dragActive = false; };
    hudCanvas.addEventListener('pointerdown', onCanvasDown);
    hudCanvas.addEventListener('pointermove', onCanvasMove);
    hudCanvas.addEventListener('pointerup', onCanvasUp);
    hudCanvas.addEventListener('pointercancel', onCanvasUp);

    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') input.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') input.down = true;
      if (e.key === ' ') { e.preventDefault(); fireMissiles(); }
      if (e.key === 'Shift') triggerRoll();
    };
    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') input.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') input.down = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function spawnExplosion(x, y, z, size) {
      explosions.push({ x, y, z, r: 0.4, maxR: size || 3.4, life: 0.36, maxLife: 0.36 });
    }

    function takeDamage() {
      if (invuln > 0 || phase === 'done') return;
      hp -= 1;
      invuln = 1.25;
      SFX.hit(); haptic(22); fx.shake(9); fx.flash(0.24);
      if (hp <= 0) {
        phase = 'done';
        hangar.crystals += earnedCrystals + 15;
        saveHangar(hangar);
        refreshCrys();
        SFX.gameover();
        const isNewBest = api.onGameOver(score);
        overlay.show({
          icon: '💥',
          isNewBest,
          title: 'تضررت المقاتلة!',
          subtitle: `جمعت 💎 +${earnedCrystals + 15} لتطوير مقاتلتك في الحظيرة`,
          scoreText: `النتيجة: ${score}`,
          buttonText: 'إعادة المهمة ↻',
          onAction: resetMission,
          secondaryText: '🔧 الحظيرة',
          onSecondary: () => { overlay.hide(); hangarOpen = true; renderHangar(); hangarEl.classList.remove('hidden'); }
        });
      }
    }

    function winMission() {
      phase = 'done';
      const stars = hp >= maxHp - 1 ? 3 : hp >= 2 ? 2 : 1;
      const bonus = 500 + hp * 150 + level * 25;
      score += bonus;
      api.onScore(score);
      const prize = 45 + level * 4 + earnedCrystals;
      hangar.crystals += prize;
      saveHangar(hangar);
      refreshCrys();
      SFX.win(); haptic(24);
      api.onLevelComplete(level, score, stars);
      overlay.show({
        stars,
        title: isBossLevel ? '👑 سقطت السفينة الأم!' : '🚀 نصر مجرّي رائع!',
        subtitle: `${missionName} · كسبت 💎 +${prize} للحظيرة`,
        scoreText: `النتيجة: ${score}`,
        buttonText: level < 30 ? `المستوى ${level + 1} ▶` : 'إعادة النهائي ↻',
        onAction: () => { if (level < 30) api.goToLevel(level + 1); else resetMission(); },
        secondaryText: '🔧 الحظيرة',
        onSecondary: () => { overlay.hide(); hangarOpen = true; renderHangar(); hangarEl.classList.remove('hidden'); }
      });
    }

    function update(dt) {
      elapsed += dt;
      fx.update(dt);
      if (phase === 'done') return;

      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (rollAnim > 0) rollAnim = Math.max(0, rollAnim - dt);
      missileCharge = Math.min(100, missileCharge + (14 + hangar.missile * 2.5) * dt);
      updateMissileUI();

      // Smooth 3D Flight Controls
      let tx = shipX, ty = shipY;
      if (input.dragActive) {
        tx = Phys.clamp(input.dragX, -8.5, 8.5);
        ty = Phys.clamp(input.dragY, -4.5, 4.8);
      } else {
        const moveSpd = 15.5;
        if (input.left) tx -= moveSpd * dt;
        if (input.right) tx += moveSpd * dt;
        if (input.up) ty += moveSpd * 0.85 * dt;
        if (input.down) ty -= moveSpd * 0.85 * dt;
        tx = Phys.clamp(tx, -8.5, 8.5);
        ty = Phys.clamp(ty, -4.5, 4.8);
      }
      shipVX = (tx - shipX) * 9.5;
      shipVY = (ty - shipY) * 9.5;
      shipX = Phys.lerp(shipX, tx, Math.min(1, dt * 11));
      shipY = Phys.lerp(shipY, ty, Math.min(1, dt * 11));

      // Auto-Fire Twin/Triple Plasma Blasters
      fireTimer -= dt;
      if (fireTimer <= 0) {
        fireTimer = Math.max(0.11, 0.21 - (hangar.laser - 1) * 0.022);
        const dmg = 1 + (hangar.laser - 1) * 0.35;
        pLasers.push({ x: shipX - 2.3, y: shipY, z: -2.0, vz: -125, dmg });
        pLasers.push({ x: shipX + 2.3, y: shipY, z: -2.0, vz: -125, dmg });
        if (hangar.laser >= 3) pLasers.push({ x: shipX, y: shipY + 0.25, z: -2.6, vz: -132, dmg: dmg * 0.9 });
      }

      // Spawn Enemy Squadrons / Boss Mothership
      if (phase === 'playing') {
        spawnTimer -= dt;
        if (spawnTimer <= 0 && enemies.length < 10) {
          spawnTimer = Math.max(0.55, 1.35 - level * 0.024);
          const waveN = (level >= 8 && Math.random() < 0.45) ? 2 : 1;
          for (let w = 0; w < waveN; w++) {
            const ex = (Math.random() - 0.5) * 14;
            const ey = (Math.random() - 0.5) * 6.5;
            enemies.push({
              x: ex, y: ey, z: -125 - w * 14,
              baseX: ex, phase: Math.random() * 6.28,
              vz: 36 + Math.min(22, level * 0.7),
              hp: 2 + Math.floor(level / 6),
              fireCd: 0.9 + Math.random() * 0.9
            });
          }
        }
        if (kills >= targetKills) {
          if (isBossLevel && !boss) {
            phase = 'boss';
            const bMax = 38 + level * 4.5;
            boss = { x: 0, y: 1.5, z: -135, hp: bMax, maxHp: bMax, fireCd: 1.1, phase: 0 };
            SFX.explode(); fx.shake(8);
            fx.popup(W * 0.5, H * 0.36, '👑 السفينة الأم وصلت!', '#fbbf24', 20);
          } else if (!isBossLevel) {
            winMission();
            return;
          }
        }
      }

      // Spawn 3D Asteroids & Space Energy Rings
      astTimer -= dt;
      if (astTimer <= 0 && asteroids.length < 12) {
        astTimer = Math.max(0.45, 1.05 - level * 0.015);
        asteroids.push({
          x: (Math.random() - 0.5) * 20, y: (Math.random() - 0.5) * 10, z: -135,
          vz: 48 + Math.random() * 20,
          rotX: Math.random() * 6, rotY: Math.random() * 6,
          scale: 0.75 + Math.random() * 0.85, hp: 2
        });
      }

      ringTimer -= dt;
      if (ringTimer <= 0 && rings.length < 2) {
        ringTimer = 6.5;
        rings.push({ x: (Math.random() - 0.5) * 11, y: (Math.random() - 0.5) * 5, z: -135, vz: 52, passed: false });
      }

      // Update Boss Mothership
      if (boss) {
        boss.phase += dt;
        boss.z = Phys.lerp(boss.z, -44, Math.min(1, dt * 2.2));
        boss.x = Math.sin(boss.phase * 0.85) * 6.8;
        boss.y = Math.cos(boss.phase * 1.15) * 2.4 + 1.2;
        boss.fireCd -= dt;
        if (boss.fireCd <= 0 && boss.z > -60) {
          boss.fireCd = Math.max(0.65, 1.25 - level * 0.015);
          [-3.2, 0, 3.2].forEach(ox => {
            const dx = shipX - (boss.x + ox), dy = shipY - boss.y, dz = 0 - boss.z;
            const d = Math.max(1, Math.hypot(dx, dy, dz));
            eLasers.push({ x: boss.x + ox, y: boss.y, z: boss.z + 2.5, vx: (dx / d) * 44, vy: (dy / d) * 44, vz: (dz / d) * 44 });
          });
        }
      }

      // Update Player Lasers
      for (let i = pLasers.length - 1; i >= 0; i--) {
        const b = pLasers[i];
        b.z += b.vz * dt;
        let hit = false;
        if (boss && Math.abs(b.z - boss.z) < 4.5 && Math.abs(b.x - boss.x) < 6.4 && Math.abs(b.y - boss.y) < 3.2) {
          boss.hp -= b.dmg;
          hit = true;
          score += 15;
          if (boss.hp <= 0) {
            spawnExplosion(boss.x, boss.y, boss.z, 9.5);
            SFX.explode(); fx.shake(12); fx.flash(0.35);
            boss = null;
            winMission();
            return;
          }
        }
        if (!hit) {
          for (let j = enemies.length - 1; j >= 0; j--) {
            const e = enemies[j];
            if (Math.abs(b.z - e.z) < 3.4 && Math.hypot(b.x - e.x, b.y - e.y) < 2.6) {
              e.hp -= b.dmg;
              hit = true;
              if (e.hp <= 0) {
                kills += 1;
                score += 120;
                missileCharge = Math.min(100, missileCharge + 14);
                spawnExplosion(e.x, e.y, e.z, 3.8);
                SFX.explode();
                if (Math.random() < 0.55) pickups.push({ x: e.x, y: e.y, z: e.z, vz: 32 });
                enemies.splice(j, 1);
              }
              break;
            }
          }
        }
        if (!hit) {
          for (let j = asteroids.length - 1; j >= 0; j--) {
            const a = asteroids[j];
            if (Math.abs(b.z - a.z) < 3.0 && Math.hypot(b.x - a.x, b.y - a.y) < a.scale * 2.1) {
              a.hp -= b.dmg;
              hit = true;
              if (a.hp <= 0) {
                score += 45;
                spawnExplosion(a.x, a.y, a.z, 2.8);
                SFX.stone();
                asteroids.splice(j, 1);
              }
              break;
            }
          }
        }
        if (hit || b.z < -150) pLasers.splice(i, 1);
      }

      // Update Homing Missiles
      for (let i = missiles.length - 1; i >= 0; i--) {
        const m = missiles[i];
        m.life -= dt;
        if (m.target && ((m.target === boss && boss) || enemies.includes(m.target))) {
          const dx = m.target.x - m.x, dy = m.target.y - m.y, dz = m.target.z - m.z;
          const d = Math.max(0.5, Math.hypot(dx, dy, dz));
          m.vx = Phys.lerp(m.vx, (dx / d) * 85, Math.min(1, dt * 8));
          m.vy = Phys.lerp(m.vy, (dy / d) * 85, Math.min(1, dt * 8));
          m.vz = Phys.lerp(m.vz, (dz / d) * 85, Math.min(1, dt * 8));
        }
        m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
        let hit = false;
        if (boss && Math.abs(m.z - boss.z) < 5.2 && Math.abs(m.x - boss.x) < 6.8 && Math.abs(m.y - boss.y) < 3.6) {
          boss.hp -= m.dmg * 1.4;
          spawnExplosion(m.x, m.y, m.z, 4.5);
          SFX.explode(); hit = true;
          if (boss.hp <= 0) { boss = null; winMission(); return; }
        }
        if (!hit) {
          for (let j = enemies.length - 1; j >= 0; j--) {
            const e = enemies[j];
            if (Math.abs(m.z - e.z) < 4.2 && Math.hypot(m.x - e.x, m.y - e.y) < 3.2) {
              e.hp -= m.dmg;
              spawnExplosion(e.x, e.y, e.z, 4.2);
              SFX.explode(); hit = true;
              if (e.hp <= 0) {
                kills += 1; score += 150;
                pickups.push({ x: e.x, y: e.y, z: e.z, vz: 32 });
                enemies.splice(j, 1);
              }
              break;
            }
          }
        }
        if (hit || m.life <= 0 || m.z < -160) missiles.splice(i, 1);
      }

      // Update Enemies
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.z += e.vz * dt;
        e.phase += dt * 2.2;
        e.x = e.baseX + Math.sin(e.phase) * 2.4;
        e.fireCd -= dt;
        if (e.fireCd <= 0 && e.z < -18 && e.z > -95) {
          e.fireCd = 1.65;
          const dx = shipX - e.x, dy = shipY - e.y, dz = 0 - e.z;
          const d = Math.max(1, Math.hypot(dx, dy, dz));
          eLasers.push({ x: e.x, y: e.y, z: e.z + 1.5, vx: (dx / d) * 38, vy: (dy / d) * 38, vz: (dz / d) * 38 });
        }
        if (Math.abs(e.z) < 2.8 && Math.hypot(e.x - shipX, e.y - shipY) < 2.5) {
          spawnExplosion(e.x, e.y, e.z, 3.6);
          enemies.splice(i, 1);
          takeDamage();
        } else if (e.z > 14) enemies.splice(i, 1);
      }

      // Update Enemy Lasers
      for (let i = eLasers.length - 1; i >= 0; i--) {
        const b = eLasers[i];
        b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        if (Math.abs(b.z) < 2.2 && Math.hypot(b.x - shipX, b.y - shipY) < 1.85) {
          eLasers.splice(i, 1);
          takeDamage();
        } else if (b.z > 14) eLasers.splice(i, 1);
      }

      // Update Asteroids
      for (let i = asteroids.length - 1; i >= 0; i--) {
        const a = asteroids[i];
        a.z += a.vz * dt;
        a.rotX += dt * 1.4; a.rotY += dt * 1.1;
        if (Math.abs(a.z) < 2.6 && Math.hypot(a.x - shipX, a.y - shipY) < a.scale * 1.65 + 1.1) {
          spawnExplosion(a.x, a.y, a.z, 3.0);
          asteroids.splice(i, 1);
          takeDamage();
        } else if (a.z > 14) asteroids.splice(i, 1);
      }

      // Update Boost Rings & Crystal Pickups
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.z += r.vz * dt;
        if (!r.passed && Math.abs(r.z) < 3.0 && Math.hypot(r.x - shipX, r.y - shipY) < 3.6) {
          r.passed = true;
          missileCharge = 100;
          score += 200;
          SFX.shield(); haptic(12);
          fx.popup(W * 0.5, H * 0.48, 'حلقة الطاقة! +صواريخ ⚡', '#38bdf8', 16);
        }
        if (r.z > 15) rings.splice(i, 1);
      }

      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        p.z += p.vz * dt;
        if (Math.abs(p.z) < 4.5 && Math.hypot(p.x - shipX, p.y - shipY) < 3.4) {
          earnedCrystals += 12;
          score += 65;
          SFX.merge(5);
          pickups.splice(i, 1);
        } else if (p.z > 14) pickups.splice(i, 1);
      }

      for (let i = explosions.length - 1; i >= 0; i--) {
        const ex = explosions[i];
        ex.life -= dt;
        ex.r = Phys.lerp(ex.maxR, 0.4, Math.max(0, ex.life / ex.maxLife));
        if (ex.life <= 0) explosions.splice(i, 1);
      }

      const rs = Math.floor(score);
      if (rs !== lastScoreSent) { lastScoreSent = rs; api.onScore(rs); }
    }

    function render3D() {
      if (!glOk || !renderer || !scene || !camera) return;

      // Animate starfield streaking past
      if (starPoints && starPosArr) {
        const cnt = starPosArr.length / 3;
        for (let i = 0; i < cnt; i++) {
          starPosArr[i * 3 + 2] += 1.45;
          if (starPosArr[i * 3 + 2] > 16) {
            starPosArr[i * 3] = (Math.random() - 0.5) * 95;
            starPosArr[i * 3 + 1] = (Math.random() - 0.5) * 65;
            starPosArr[i * 3 + 2] = -185;
          }
        }
        starPoints.geometry.attributes.position.needsUpdate = true;
      }
      if (planetGroup) planetGroup.rotation.y = elapsed * 0.06;

      // Player Starfighter banking, pitch, barrel roll & thruster flicker
      ship3D.root.position.set(shipX, shipY, 0);
      const rollAngle = rollAnim > 0 ? (rollAnim / 0.55) * Math.PI * 2 : 0;
      ship3D.root.rotation.z = Phys.clamp(-shipVX * 0.045, -0.58, 0.58) + rollAngle;
      ship3D.root.rotation.x = Phys.clamp(shipVY * 0.032, -0.35, 0.35);
      ship3D.thrusters.forEach(fl => { fl.scale.set(1, 1, 0.85 + Math.sin(elapsed * 55) * 0.25); });
      ship3D.shieldMesh.material.opacity = (rollAnim > 0 || invuln > 0) ? 0.32 : 0;

      // Sync pools
      meshPools.enemies.forEach((m, i) => {
        const e = enemies[i];
        m.visible = Boolean(e);
        if (e) { m.position.set(e.x, e.y, e.z); m.rotation.z = Math.sin(e.phase) * 0.3; }
      });
      if (meshPools.boss) {
        meshPools.boss.visible = Boolean(boss);
        if (boss) {
          meshPools.boss.position.set(boss.x, boss.y, boss.z);
          if (meshPools.boss.userData.ring) meshPools.boss.userData.ring.rotation.z = elapsed * 2.5;
        }
      }
      meshPools.asteroids.forEach((m, i) => {
        const a = asteroids[i];
        m.visible = Boolean(a);
        if (a) { m.position.set(a.x, a.y, a.z); m.rotation.set(a.rotX, a.rotY, 0); m.scale.setScalar(a.scale); }
      });
      meshPools.pLasers.forEach((m, i) => { const b = pLasers[i]; m.visible = Boolean(b); if (b) m.position.set(b.x, b.y, b.z); });
      meshPools.eLasers.forEach((m, i) => { const b = eLasers[i]; m.visible = Boolean(b); if (b) m.position.set(b.x, b.y, b.z); });
      meshPools.missiles.forEach((m, i) => { const b = missiles[i]; m.visible = Boolean(b); if (b) m.position.set(b.x, b.y, b.z); });
      meshPools.rings.forEach((m, i) => { const r = rings[i]; m.visible = Boolean(r); if (r) { m.position.set(r.x, r.y, r.z); m.rotation.z = elapsed * 1.8; } });
      meshPools.pickups.forEach((m, i) => { const p = pickups[i]; m.visible = Boolean(p); if (p) { m.position.set(p.x, p.y, p.z); m.rotation.y = elapsed * 3.5; } });
      meshPools.explosions.forEach((m, i) => {
        const ex = explosions[i];
        m.visible = Boolean(ex);
        if (ex) { m.position.set(ex.x, ex.y, ex.z); m.scale.setScalar(ex.r); m.material.opacity = Math.max(0, ex.life / ex.maxLife); }
      });

      camera.position.set(shipX * 0.42, 3.0 + shipY * 0.35, 11.4);
      camera.lookAt(shipX * 0.25, shipY * 0.25, -42);
      renderer.render(scene, camera);
    }

    function renderHUD() {
      ctx.clearRect(0, 0, W, H);
      fx.beginShake(ctx);
      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // Top-Left: Shield HP Bar
      Draw.hudPill(ctx, 10, 10, 130, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '800 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`🛡️ ${hp}/${maxHp}`, 18, 26);
      Draw.hudBar(ctx, 18, 33, 114, 7, hp / Math.max(1, maxHp), '#0ea5e9', '#34d399');

      // Top-Right: Mission Kills Progress
      Draw.hudPill(ctx, W - 134, 10, 124, 38);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'right';
      ctx.fillText(`🎯 ${Math.min(kills, targetKills)}/${targetKills}`, W - 18, 26);
      Draw.hudBar(ctx, W - 124, 33, 106, 7, Math.min(1, kills / Math.max(1, targetKills)), '#f59e0b', '#fbbf24');

      // Boss Health Bar when Mothership is Active
      if (boss) {
        Draw.hudPill(ctx, W * 0.5 - 110, 56, 220, 32);
        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'center';
        ctx.font = '900 11px Cairo, Tajawal, system-ui, sans-serif';
        ctx.fillText('👑 السفينة الأم', W * 0.5, 70);
        Draw.hudBar(ctx, W * 0.5 - 98, 76, 196, 7, Math.max(0, boss.hp / boss.maxHp), '#ef4444', '#fbbf24');
      }
      ctx.restore();
    }

    function loop(ts) {
      if (destroyed || paused) { rafId = null; return; }
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      if (!hangarOpen) update(dt);
      render3D();
      renderHUD();
      if (!destroyed && !paused) rafId = requestAnimationFrame(loop);
      else rafId = null;
    }

    function startLoop() {
      if (rafId !== null || destroyed || paused) return;
      lastTs = 0;
      rafId = requestAnimationFrame(loop);
    }

    resetMission();
    render3D();
    renderHUD();
    startLoop();

    return {
      pause() { paused = true; if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } },
      resume() { if (!paused) return; paused = false; startLoop(); },
      restart() { resetMission(); paused = false; startLoop(); },
      onThemeChange() { render3D(); renderHUD(); },
      destroy() {
        destroyed = true;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        if (renderer) { try { renderer.dispose(); } catch (_) {} renderer = null; }
        if (glCanvas && glCanvas.parentNode) glCanvas.parentNode.removeChild(glCanvas);
      }
    };
  });
})();
