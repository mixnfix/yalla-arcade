/* =====================================================================
 * صراع الدبابات 3D — True Three.js WebGL AAA 3D Armored Tank Ricochet Arena
 * PBR 3D Tanks · Rotating Turrets · Ricochet Plasma Shells · Energy Shield · Artillery
 * 3 Battlefields · 30 Handcrafted Missions · Giant Siege Boss Tanks
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const HALF_W = 11.2;
  const HALF_H = 12.6;

  const WORLDS = [
    {
      name: 'معسكر الصحراء',
      bgHex: 0x3b2614, fogHex: 0x4a311a,
      floorBase: '#d4a359', floorLine: '#a47232', floorAccent: '#f59e0b',
      wallHex: 0x926336, crateHex: 0xb45309, lightHex: 0xfff0d4,
      enemyHex: 0xdc2626, bossHex: 0x7f1d1d
    },
    {
      name: 'حصن الثلج',
      bgHex: 0x0b2239, fogHex: 0x102f4d,
      floorBase: '#93c5fd', floorLine: '#60a5fa', floorAccent: '#e0f2fe',
      wallHex: 0x475569, crateHex: 0x0284c7, lightHex: 0xe0f2fe,
      enemyHex: 0xe11d48, bossHex: 0x1e3a8a
    },
    {
      name: 'مصنع النيون',
      bgHex: 0x090b18, fogHex: 0x13172e,
      floorBase: '#1e293b', floorLine: '#38bdf8', floorAccent: '#a855f7',
      wallHex: 0x334155, crateHex: 0x7c3aed, lightHex: 0xa5f3fc,
      enemyHex: 0xf43f5e, bossHex: 0x581c87
    }
  ];

  const STAGE_NAMES = [
    'تدريب الدبابة', 'واحة الكمين', 'متاريس الرمال', 'فرقة الكشافة', 'دبابة الصحراء العملاقة',
    'ممر الصخور', 'ساحة الارتداد', 'دفاع المعسكر', 'قصف الكثبان', 'قائد معسكر الصحراء',
    'بوابة الصقيع', 'جدران الجليد', 'كمين الثلوج', 'سرب المدافع', 'عملاق الجليد المدرع',
    'خندق الشمال', 'عاصفة الثلج', 'قلعة الصقيع', 'خط الجبهة', 'بطل حصن الثلج',
    'مدخل المصنع', 'قاعة الليزر', 'ممر الطاقة', 'حرس النيون', 'دبابة النيون العظمى',
    'مختبر الدروع', 'شرارة الفولاذ', 'هجوم السرب', 'الاختبار الحديدي', 'أسطورة الدبابات 3D'
  ];

  // Symmetric strategic obstacle layouts (boxes in arena coords)
  const ARENA_LAYOUTS = [
    [{ x: 0, z: 0, w: 3.4, h: 1.8 }, { x: -5.5, z: -4.2, w: 2.2, h: 2.2 }, { x: 5.5, z: 4.2, w: 2.2, h: 2.2 }],
    [{ x: -4.5, z: 0, w: 2.0, h: 5.0 }, { x: 4.5, z: 0, w: 2.0, h: 5.0 }],
    [{ x: 0, z: -4.5, w: 5.6, h: 1.6 }, { x: 0, z: 4.5, w: 5.6, h: 1.6 }, { x: -6.4, z: 0, w: 1.8, h: 2.6 }, { x: 6.4, z: 0, w: 1.8, h: 2.6 }],
    [{ x: -4.2, z: -4.5, w: 3.0, h: 1.6 }, { x: 4.2, z: -4.5, w: 3.0, h: 1.6 }, { x: -4.2, z: 4.5, w: 3.0, h: 1.6 }, { x: 4.2, z: 4.5, w: 3.0, h: 1.6 }],
    [{ x: 0, z: 0, w: 2.8, h: 2.8 }, { x: -5.8, z: -5.2, w: 2.2, h: 1.8 }, { x: 5.8, z: -5.2, w: 2.2, h: 1.8 }, { x: 0, z: 5.6, w: 4.6, h: 1.5 }]
  ];

  function makeFloorTex(THREE, wInfo) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = wInfo.floorBase;
    g.fillRect(0, 0, 512, 512);
    const step = 64;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        const n = ((x * 11 + y * 7) % 18) - 9;
        g.fillStyle = n > 0 ? `rgba(255,255,255,${n * 0.008})` : `rgba(0,0,0,${-n * 0.01})`;
        g.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
    g.strokeStyle = wInfo.floorLine;
    g.lineWidth = 2.5;
    for (let i = 0; i <= 512; i += step) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
    }
    g.strokeStyle = wInfo.floorAccent;
    g.lineWidth = 6;
    g.strokeRect(18, 18, 476, 476);
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function buildTank3D(THREE, bodyHex, accentHex, scale = 1) {
    const root = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, metalness: 0.72, roughness: 0.25 });
    const trimMat = new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.85, roughness: 0.2 });
    const treadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });

    // Tracks
    [-0.74, 0.74].forEach(sx => {
      const tr = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 1.85), treadMat);
      tr.position.set(sx, 0.24, 0);
      root.add(tr);
    });

    // Armored Hull
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.52, 1.68), bodyMat);
    hull.position.y = 0.45;
    root.add(hull);

    // Front Bumper
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.22, 0.22), trimMat);
    bumper.position.set(0, 0.42, 0.86);
    root.add(bumper);

    // Independent Turret Group
    const turret = new THREE.Group();
    turret.position.set(0, 0.86, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.62, 0.44, 8), bodyMat);
    const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 8), trimMat);
    hatch.position.y = 0.25;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.28, 8), trimMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, 0.78);
    turret.add(cap, hatch, barrel);
    root.add(turret);

    root.scale.setScalar(scale);
    root.userData = { turret };
    return root;
  }

  registerGame('tank-clash-3d', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const stageName = STAGE_NAMES[level - 1] || `معركة ${level}`;
    const wallDefs = ARENA_LAYOUTS[(level - 1) % ARENA_LAYOUTS.length];

    const stage = makeCanvasStage(container, 410, 0.58, 465);
    const { W, H, wrap, frame, canvas: hudCanvas, ctx, overlay } = stage;
    const fx = createFX();
    hudCanvas.style.position = 'relative';
    hudCanvas.style.zIndex = '2';

    // Tactile LTR Action Bar (NEVER rebuilt during play)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[410px] grid grid-cols-3 gap-2 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-act="fire" class="btn-tactile py-3 rounded-2xl bg-sky-600 active:bg-sky-500 border border-sky-300/40 text-white font-black text-xs flex items-center justify-center gap-1">
        <span>💥</span><span>إطلاق</span>
      </button>
      <button type="button" dir="ltr" data-act="shield" class="btn-tactile relative overflow-hidden py-3 rounded-2xl bg-slate-800/90 active:bg-cyan-600 border border-cyan-400/40 text-white font-black text-xs flex items-center justify-center gap-1">
        <span data-sh-fill class="absolute inset-y-0 left-0 bg-cyan-400/20 pointer-events-none" style="width:100%"></span>
        <span class="relative z-10">🛡️</span><span class="relative z-10">درع</span>
      </button>
      <button type="button" dir="ltr" data-act="art" class="btn-tactile relative overflow-hidden py-3 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-xs flex items-center justify-center gap-1">
        <span data-art-fill class="absolute inset-y-0 left-0 bg-white/25 pointer-events-none" style="width:100%"></span>
        <span class="relative z-10">🚀</span><span class="relative z-10" data-art-lbl>قصف</span>
      </button>
    `;
    wrap.appendChild(controls);
    const btnFire = controls.querySelector('[data-act="fire"]');
    const btnShield = controls.querySelector('[data-act="shield"]');
    const btnArt = controls.querySelector('[data-act="art"]');
    const shFillEl = controls.querySelector('[data-sh-fill]');
    const artFillEl = controls.querySelector('[data-art-fill]');
    const artLblEl = controls.querySelector('[data-art-lbl]');

    // WebGL 3D Setup
    const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : null;
    let renderer = null, scene = null, camera = null, glCanvas = null, glOk = false;
    let player3D = null, shieldMesh = null, boss3D = null;
    const pools = { enemies: [], shells: [], pickups: [] };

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
        renderer.toneMappingExposure = 1.1;
        renderer.outputEncoding = THREE.sRGBEncoding;

        scene = new THREE.Scene();
        scene.background = new THREE.Color(W_INFO.bgHex);
        scene.fog = new THREE.FogExp2(W_INFO.fogHex, 0.012);

        camera = new THREE.PerspectiveCamera(46, W / H, 0.5, 160);
        camera.position.set(0, 22.5, 16.5);
        camera.lookAt(0, 0, 1.0);

        scene.add(new THREE.HemisphereLight(W_INFO.lightHex, 0x1e293b, 1.1));
        const sun = new THREE.DirectionalLight(W_INFO.lightHex, 1.55);
        sun.position.set(14, 28, 12);
        scene.add(sun);

        // Textured Battle Floor
        const floor = new THREE.Mesh(
          new THREE.PlaneGeometry(HALF_W * 2 + 1.2, HALF_H * 2 + 1.2),
          new THREE.MeshStandardMaterial({ map: makeFloorTex(THREE, W_INFO), roughness: 0.72, metalness: 0.12 })
        );
        floor.rotation.x = -Math.PI / 2;
        scene.add(floor);

        // Perimeter Fortress Walls
        const wallMat = new THREE.MeshStandardMaterial({ color: W_INFO.wallHex, roughness: 0.65, metalness: 0.22 });
        const borders = [
          [0, -HALF_H - 0.5, HALF_W * 2 + 2, 1.0],
          [0, HALF_H + 0.5, HALF_W * 2 + 2, 1.0],
          [-HALF_W - 0.5, 0, 1.0, HALF_H * 2 + 2],
          [HALF_W + 0.5, 0, 1.0, HALF_H * 2 + 2]
        ];
        borders.forEach(([x, z, bw, bh]) => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(bw, 1.6, bh), wallMat);
          m.position.set(x, 0.8, z);
          scene.add(m);
        });

        // Inner Tactical Cover Walls
        const crateMat = new THREE.MeshStandardMaterial({ color: W_INFO.crateHex, roughness: 0.55, metalness: 0.28 });
        wallDefs.forEach(w => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(w.w, 1.55, w.h), crateMat);
          m.position.set(w.x, 0.78, w.z);
          scene.add(m);
        });

        player3D = buildTank3D(THREE, 0x2563eb, 0xfbbf24, 1.0);
        scene.add(player3D);

        shieldMesh = new THREE.Mesh(
          new THREE.SphereGeometry(1.55, 16, 12),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.34, wireframe: true })
        );
        shieldMesh.position.y = 0.75;
        shieldMesh.visible = false;
        player3D.add(shieldMesh);

        for (let i = 0; i < 10; i++) {
          const t = buildTank3D(THREE, W_INFO.enemyHex, 0x94a3b8, 0.96);
          t.visible = false;
          scene.add(t);
          pools.enemies.push(t);
        }

        boss3D = buildTank3D(THREE, W_INFO.bossHex, 0xf59e0b, 1.65);
        boss3D.visible = false;
        scene.add(boss3D);

        const sGeo = new THREE.SphereGeometry(0.28, 10, 8);
        for (let i = 0; i < 36; i++) {
          const m = new THREE.Mesh(sGeo, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
          m.visible = false;
          scene.add(m);
          pools.shells.push(m);
        }

        const pGeo = new THREE.OctahedronGeometry(0.45, 0);
        const pMat = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 0.8 });
        for (let i = 0; i < 6; i++) {
          const m = new THREE.Mesh(pGeo, pMat);
          m.visible = false;
          scene.add(m);
          pools.pickups.push(m);
        }

        return true;
      } catch (_) {
        if (glCanvas && glCanvas.parentNode) glCanvas.parentNode.removeChild(glCanvas);
        glCanvas = null;
        renderer = null;
        return false;
      }
    }

    glOk = initWebGL();

    // Game State
    const totalWaves = isBossLevel ? 2 : (level >= 15 ? 3 : 2);
    const maxHp = 6;
    let hp = maxHp;
    let wave = 1;
    let score = 0;
    let elapsed = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let rafId = null;
    let lastTs = 0;

    const player = {
      x: 0, z: 8.5, bodyAng: Math.PI, turretAng: Math.PI,
      fireCd: 0, shieldCd: 0, shieldDur: 0, artCharge: 60, invuln: 0
    };
    const joy = { active: false, ox: 0, oy: 0, cx: 0, cy: 0, dx: 0, dz: 0 };
    const keys = {};

    let enemies = [];
    let shells = [];
    let pickups = [];

    function arenaTo2D(ax, az) {
      return {
        x: W * 0.5 + (ax / (HALF_W + 1.4)) * (W * 0.46),
        y: H * 0.52 + (az / (HALF_H + 1.4)) * (H * 0.42)
      };
    }

    function pushOutOfWalls(ent, rad) {
      ent.x = Phys.clamp(ent.x, -HALF_W + rad, HALF_W - rad);
      ent.z = Phys.clamp(ent.z, -HALF_H + rad, HALF_H - rad);
      for (const w of wallDefs) {
        const hw = w.w * 0.5 + rad, hh = w.h * 0.5 + rad;
        const dx = ent.x - w.x, dz = ent.z - w.z;
        if (Math.abs(dx) < hw && Math.abs(dz) < hh) {
          const penX = hw - Math.abs(dx), penZ = hh - Math.abs(dz);
          if (penX < penZ) ent.x += dx >= 0 ? penX : -penX;
          else ent.z += dz >= 0 ? penZ : -penZ;
        }
      }
    }

    function spawnWave(wNum) {
      enemies = [];
      if (isBossLevel && wNum === totalWaves) {
        const bhp = 16 + level * 1.4;
        enemies.push({
          kind: 'boss', x: 0, z: -8.5, bodyAng: 0, turretAng: 0,
          hp: bhp, maxHp: bhp, r: 1.65, speed: 3.1 + worldIdx * 0.5,
          fireCd: 1.1, moveT: 0, dirX: 1, dirZ: 0
        });
        SFX.launch();
        fx.popup(W * 0.5, H * 0.34, '👑 الدبابة العملاقة وصلت!', '#fbbf24', 18);
      } else {
        const count = Math.min(8, 3 + Math.floor(level / 6) + (wNum - 1));
        for (let i = 0; i < count; i++) {
          const ex = -8 + ((i + 0.5) / count) * 16;
          const ez = -9.5 + (i % 2) * 3.2;
          const e = {
            kind: i % 3 === 0 ? 'sniper' : 'scout',
            x: ex, z: ez, bodyAng: 0, turretAng: 0,
            hp: 2 + Math.floor(level / 10), maxHp: 2 + Math.floor(level / 10),
            r: 0.95, speed: 3.6 + level * 0.08,
            fireCd: 0.9 + Math.random() * 1.1,
            moveT: 0.5 + Math.random() * 1.2,
            dirX: (Math.random() - 0.5) * 2, dirZ: (Math.random() - 0.5) * 2
          };
          pushOutOfWalls(e, e.r);
          enemies.push(e);
        }
      }
    }

    function resetBattle() {
      hp = maxHp;
      wave = 1;
      score = 0;
      elapsed = 0;
      ended = false;
      player.x = 0; player.z = 9.0;
      player.bodyAng = Math.PI; player.turretAng = Math.PI;
      player.fireCd = 0; player.shieldCd = 0; player.shieldDur = 0;
      player.artCharge = 60; player.invuln = 0.9;
      shells = [];
      pickups = [];
      joy.active = false; joy.dx = 0; joy.dz = 0;
      fx.clear();
      overlay.hide();
      spawnWave(1);
      api.onScore(0);
      api.onGoal(
        isBossLevel
          ? `${W_INFO.name} · ${stageName} — اسحب للقيادة ودمّر الدبابة العملاقة!`
          : `${W_INFO.name} · ${stageName} — اسحب للقيادة وأطلق القذائف المرتدة!`
      );
      updateButtonsUI();
    }

    function updateButtonsUI() {
      const shPct = player.shieldCd <= 0 ? 100 : Math.round((1 - player.shieldCd / 6.0) * 100);
      shFillEl.style.width = `${Phys.clamp(shPct, 0, 100)}%`;
      const artPct = Math.round(Phys.clamp(player.artCharge, 0, 100));
      artFillEl.style.width = `${artPct}%`;
      artLblEl.textContent = artPct >= 100 ? 'قصف جاهز!' : `قصف ${artPct}%`;
      btnArt.style.opacity = artPct >= 100 ? '1' : '0.78';
    }

    function firePlayerShell() {
      if (ended || paused || player.fireCd > 0) return;
      player.fireCd = 0.34;
      const ang = player.turretAng;
      const spd = 19.5;
      if (shells.length < 34) {
        shells.push({
          fromPlayer: true,
          x: player.x + Math.sin(ang) * 1.35,
          z: player.z + Math.cos(ang) * 1.35,
          vx: Math.sin(ang) * spd,
          vz: Math.cos(ang) * spd,
          bounces: 2,
          life: 2.8
        });
        SFX.launch();
        haptic(8);
      }
    }

    function triggerShield() {
      if (ended || paused || player.shieldCd > 0) return;
      player.shieldCd = 6.0;
      player.shieldDur = 2.8;
      SFX.shield();
      haptic(14);
      const p = arenaTo2D(player.x, player.z);
      fx.ring(p.x, p.y, '#38bdf8', 68);
      fx.popup(p.x, p.y - 20, 'درع الطاقة! 🛡️', '#7dd3fc', 15);
    }

    function triggerArtillery() {
      if (ended || paused || player.artCharge < 100) return;
      player.artCharge = 0;
      SFX.explode();
      haptic(28);
      fx.flash(0.38);
      fx.shake(15);
      fx.popup(W * 0.5, H * 0.36, '🚀 قصف مدفعي مدمّر!', '#fde047', 18);

      // Clear enemy shells & deal heavy strike to all enemies
      shells = shells.filter(s => s.fromPlayer);
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.hp -= 5;
        const p = arenaTo2D(e.x, e.z);
        fx.ring(p.x, p.y, '#f97316', 64);
        fx.burst(p.x, p.y, '#fbbf24', 18, 170, 140);
        if (e.hp <= 0) {
          score += e.kind === 'boss' ? 400 : 80;
          enemies.splice(i, 1);
        }
      }
      api.onScore(Math.round(score));
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      const finalScore = Math.round(score + hp * 50);
      const stars = hp >= 5 ? 3 : hp >= 3 ? 2 : 1;
      api.onScore(finalScore);
      api.onLevelComplete(level, finalScore, stars);
      SFX.win();
      haptic(25);
      overlay.show({
        title: isBossLevel ? 'دمّرت الدبابة العملاقة!' : `اكتمل المستوى ${level}!`,
        subtitle: `${W_INFO.name} · ${stageName}`,
        scoreText: `السكور: ${finalScore}`,
        stars,
        buttonText: level < 30 ? `المستوى ${level + 1} ◀` : 'إعادة المعركة',
        onAction: () => level < 30 ? api.goToLevel(level + 1) : restart(),
        secondaryText: 'خريطة المستويات',
        onSecondary: () => api.openLevelPicker()
      });
    }

    function finishLose() {
      if (ended) return;
      ended = true;
      const finalScore = Math.round(score);
      const isNew = api.onGameOver(finalScore);
      SFX.gameover();
      haptic(22);
      overlay.show({
        icon: '💥',
        title: 'تعطّلت دباباتك!',
        subtitle: 'احتمِ خلف المتاريس واستخدم الارتداد والدرع لهزيمة العدو.',
        scoreText: `السكور: ${finalScore}`,
        isNewBest: isNew,
        buttonText: 'إعادة المحاولة',
        onAction: () => restart(),
        secondaryText: 'المستويات',
        onSecondary: () => api.openLevelPicker()
      });
    }

    // Touch Virtual Joystick + Tap to Fire
    function onPtrDown(e) {
      if (ended || paused) return;
      const rect = hudCanvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      joy.active = true;
      joy.ox = x; joy.oy = y;
      joy.cx = x; joy.cy = y;
      joy.dx = 0; joy.dz = 0;
      firePlayerShell();
    }
    function onPtrMove(e) {
      if (!joy.active || ended || paused) return;
      const rect = hudCanvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const vx = x - joy.ox, vy = y - joy.oy;
      const d = Math.hypot(vx, vy);
      const maxR = 44;
      const k = d > maxR ? maxR / d : 1;
      joy.cx = joy.ox + vx * k;
      joy.cy = joy.oy + vy * k;
      joy.dx = d > 6 ? (vx / Math.max(d, maxR)) : 0;
      joy.dz = d > 6 ? (vy / Math.max(d, maxR)) : 0;
    }
    function onPtrUp() { joy.active = false; joy.dx = 0; joy.dz = 0; }

    function onKeyDown(e) {
      keys[e.code] = true;
      if (e.code === 'Space') { e.preventDefault(); firePlayerShell(); }
      if (e.code === 'ShiftLeft' || e.code === 'KeyQ') triggerShield();
      if (e.code === 'KeyE') triggerArtillery();
    }
    function onKeyUp(e) { keys[e.code] = false; }

    hudCanvas.addEventListener('pointerdown', onPtrDown);
    window.addEventListener('pointermove', onPtrMove);
    window.addEventListener('pointerup', onPtrUp);
    window.addEventListener('pointercancel', onPtrUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    btnFire.addEventListener('click', firePlayerShell);
    btnShield.addEventListener('click', triggerShield);
    btnArt.addEventListener('click', triggerArtillery);

    function update(dt) {
      if (ended) return;
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      // Movement
      let mx = joy.dx, mz = joy.dz;
      if (keys.ArrowLeft || keys.KeyA) mx -= 1;
      if (keys.ArrowRight || keys.KeyD) mx += 1;
      if (keys.ArrowUp || keys.KeyW) mz -= 1;
      if (keys.ArrowDown || keys.KeyS) mz += 1;
      const mlen = Math.hypot(mx, mz);
      if (mlen > 0.05) {
        mx /= Math.max(1, mlen); mz /= Math.max(1, mlen);
        const spd = 7.4;
        player.x += mx * spd * dt;
        player.z += mz * spd * dt;
        pushOutOfWalls(player, 1.0);
        const targetAng = Math.atan2(mx, mz);
        let diff = targetAng - player.bodyAng;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        player.bodyAng += diff * Math.min(1, dt * 10);
      }

      // Auto-Aim Turret toward Nearest Enemy + Smooth Auto-Fire while moving
      let nearest = null, bestD = 999;
      for (const e of enemies) {
        const d = Math.hypot(e.x - player.x, e.z - player.z);
        if (d < bestD) { bestD = d; nearest = e; }
      }
      if (nearest) {
        const targetT = Math.atan2(nearest.x - player.x, nearest.z - player.z);
        let td = targetT - player.turretAng;
        while (td > Math.PI) td -= Math.PI * 2;
        while (td < -Math.PI) td += Math.PI * 2;
        player.turretAng += td * Math.min(1, dt * 12);
      } else {
        player.turretAng = player.bodyAng;
      }

      if (player.fireCd > 0) player.fireCd = Math.max(0, player.fireCd - dt);
      if (player.shieldCd > 0) player.shieldCd = Math.max(0, player.shieldCd - dt);
      if (player.shieldDur > 0) player.shieldDur = Math.max(0, player.shieldDur - dt);
      if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);

      // Gentle auto-fire when joystick active and enemy in sight
      if (joy.active && nearest && player.fireCd <= 0) {
        firePlayerShell();
      }

      // Update Enemy Tanks
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.moveT -= dt;
        if (e.moveT <= 0) {
          e.moveT = 1.0 + Math.random() * 1.4;
          const toP = Math.atan2(player.x - e.x, player.z - e.z) + (Math.random() - 0.5) * 1.4;
          e.dirX = Math.sin(toP);
          e.dirZ = Math.cos(toP);
        }
        e.x += e.dirX * e.speed * dt;
        e.z += e.dirZ * e.speed * dt;
        pushOutOfWalls(e, e.r);
        e.bodyAng = Math.atan2(e.dirX, e.dirZ);
        e.turretAng = Math.atan2(player.x - e.x, player.z - e.z);

        e.fireCd -= dt;
        if (e.fireCd <= 0) {
          e.fireCd = e.kind === 'boss' ? Math.max(0.85, 1.45 - worldIdx * 0.16) : Math.max(1.2, 2.2 - level * 0.025);
          const shotsToFire = e.kind === 'boss' ? [-0.26, 0, 0.26] : [0];
          for (const spread of shotsToFire) {
            if (shells.length < 34) {
              const ang = e.turretAng + spread;
              const spd = 12.5 + level * 0.14;
              shells.push({
                fromPlayer: false,
                x: e.x + Math.sin(ang) * (e.r + 0.4),
                z: e.z + Math.cos(ang) * (e.r + 0.4),
                vx: Math.sin(ang) * spd,
                vz: Math.cos(ang) * spd,
                bounces: e.kind === 'sniper' ? 2 : 1,
                life: 3.0
              });
            }
          }
          SFX.putt();
        }
      }

      // Update Ricochet Shells
      for (let i = shells.length - 1; i >= 0; i--) {
        const s = shells[i];
        s.life -= dt;
        const nx = s.x + s.vx * dt;
        const nz = s.z + s.vz * dt;
        let bounced = false;

        if (nx < -HALF_W + 0.3 || nx > HALF_W - 0.3) { s.vx *= -1; bounced = true; }
        else s.x = nx;
        if (nz < -HALF_H + 0.3 || nz > HALF_H - 0.3) { s.vz *= -1; bounced = true; }
        else s.z = nz;

        for (const w of wallDefs) {
          const hw = w.w * 0.5 + 0.3, hh = w.h * 0.5 + 0.3;
          if (Math.abs(s.x - w.x) < hw && Math.abs(s.z - w.z) < hh) {
            const penX = hw - Math.abs(s.x - w.x);
            const penZ = hh - Math.abs(s.z - w.z);
            if (penX < penZ) { s.vx *= -1; s.x += s.x > w.x ? penX : -penX; }
            else { s.vz *= -1; s.z += s.z > w.z ? penZ : -penZ; }
            bounced = true;
          }
        }

        if (bounced) {
          s.bounces--;
          SFX.rim();
          const bp = arenaTo2D(s.x, s.z);
          fx.burst(bp.x, bp.y, s.fromPlayer ? '#38bdf8' : '#fb7185', 5, 90, 40);
          if (s.bounces < 0) { shells.splice(i, 1); continue; }
        }

        if (s.fromPlayer) {
          let hit = false;
          for (let j = enemies.length - 1; j >= 0; j--) {
            const e = enemies[j];
            if (Math.hypot(s.x - e.x, s.z - e.z) < e.r + 0.42) {
              e.hp--;
              hit = true;
              const p = arenaTo2D(e.x, e.z);
              fx.burst(p.x, p.y, '#fbbf24', 12, 140, 120);
              if (e.hp <= 0) {
                SFX.explode();
                fx.shake(e.kind === 'boss' ? 14 : 6);
                const pts = e.kind === 'boss' ? 420 : 85;
                score += pts;
                player.artCharge = Math.min(100, player.artCharge + 22);
                fx.popup(p.x, p.y - 12, `+${pts}`, '#fde047', 14);
                if (Math.random() < 0.35 && pickups.length < 4) {
                  pickups.push({ x: e.x, z: e.z });
                }
                enemies.splice(j, 1);
              } else {
                SFX.wood();
                player.artCharge = Math.min(100, player.artCharge + 6);
              }
              break;
            }
          }
          if (hit) { shells.splice(i, 1); continue; }
        } else {
          if (Math.hypot(s.x - player.x, s.z - player.z) < 1.15) {
            shells.splice(i, 1);
            if (player.shieldDur > 0) {
              SFX.shield();
              const p = arenaTo2D(player.x, player.z);
              fx.ring(p.x, p.y, '#38bdf8', 42);
            } else if (player.invuln <= 0) {
              hp = Math.max(0, hp - 1);
              player.invuln = 0.85;
              SFX.hit();
              haptic(16);
              fx.shake(9);
              fx.flash(0.22);
              if (hp <= 0) { finishLose(); return; }
            }
            continue;
          }
        }

        if (s.life <= 0) shells.splice(i, 1);
      }

      // Repair Kits
      for (let i = pickups.length - 1; i >= 0; i--) {
        const pk = pickups[i];
        if (Math.hypot(pk.x - player.x, pk.z - player.z) < 1.45) {
          hp = Math.min(maxHp, hp + 1);
          score += 35;
          SFX.cup();
          const p = arenaTo2D(pk.x, pk.z);
          fx.popup(p.x, p.y - 12, '+1 ❤️ إصلاح', '#4ade80', 14);
          pickups.splice(i, 1);
        }
      }

      // Wave progression
      if (enemies.length === 0) {
        if (wave < totalWaves) {
          wave++;
          spawnWave(wave);
          fx.popup(W * 0.5, H * 0.42, `الموجة ${wave}/${totalWaves}!`, '#7dd3fc', 17);
        } else {
          finishWin();
          return;
        }
      }

      api.onScore(Math.round(score));
      updateButtonsUI();
    }

    function render3D() {
      if (!glOk || !renderer || !scene || !camera) return;

      player3D.position.set(player.x, 0, player.z);
      player3D.rotation.y = player.bodyAng;
      player3D.userData.turret.rotation.y = player.turretAng - player.bodyAng;
      player3D.visible = player.invuln <= 0 || Math.floor(elapsed * 16) % 2 === 0;
      shieldMesh.visible = player.shieldDur > 0;
      if (shieldMesh.visible) shieldMesh.rotation.y = elapsed * 3.5;

      let eIdx = 0;
      let bossObj = null;
      for (const e of enemies) {
        if (e.kind === 'boss') { bossObj = e; continue; }
        const m = pools.enemies[eIdx++];
        if (m) {
          m.visible = true;
          m.position.set(e.x, 0, e.z);
          m.rotation.y = e.bodyAng;
          m.userData.turret.rotation.y = e.turretAng - e.bodyAng;
        }
      }
      for (; eIdx < pools.enemies.length; eIdx++) pools.enemies[eIdx].visible = false;

      if (bossObj) {
        boss3D.visible = true;
        boss3D.position.set(bossObj.x, 0, bossObj.z);
        boss3D.rotation.y = bossObj.bodyAng;
        boss3D.userData.turret.rotation.y = bossObj.turretAng - bossObj.bodyAng;
      } else {
        boss3D.visible = false;
      }

      for (let i = 0; i < pools.shells.length; i++) {
        const m = pools.shells[i];
        const s = shells[i];
        if (s) {
          m.visible = true;
          m.position.set(s.x, 0.86, s.z);
          m.material.color.setHex(s.fromPlayer ? 0x38bdf8 : 0xf43f5e);
        } else m.visible = false;
      }

      for (let i = 0; i < pools.pickups.length; i++) {
        const m = pools.pickups[i];
        const pk = pickups[i];
        if (pk) {
          m.visible = true;
          m.position.set(pk.x, 0.7 + Math.sin(elapsed * 5 + i) * 0.18, pk.z);
          m.rotation.y = elapsed * 3;
        } else m.visible = false;
      }

      camera.position.x = Phys.lerp(camera.position.x, player.x * 0.25, 0.1);
      camera.lookAt(player.x * 0.18, 0, 0.8);
      renderer.render(scene, camera);
    }

    function renderFallback2D() {
      ctx.fillStyle = W_INFO.floorBase;
      ctx.fillRect(0, 0, W, H);
      for (const w of wallDefs) {
        const tl = arenaTo2D(w.x - w.w * 0.5, w.z - w.h * 0.5);
        const br = arenaTo2D(w.x + w.w * 0.5, w.z + w.h * 0.5);
        Draw.stoneBlock(ctx, tl.x, tl.y, br.x - tl.x, br.y - tl.y);
      }
      for (const e of enemies) {
        const p = arenaTo2D(e.x, e.z);
        Draw.glossySphere(ctx, p.x, p.y, e.kind === 'boss' ? 22 : 14, '#fda4af', '#dc2626', '#7f1d1d', true);
      }
      for (const s of shells) {
        const p = arenaTo2D(s.x, s.z);
        Draw.glossySphere(ctx, p.x, p.y, 5, '#e0f2fe', s.fromPlayer ? '#38bdf8' : '#f43f5e', '#0f172a', false);
      }
      const pp = arenaTo2D(player.x, player.z);
      Draw.glossySphere(ctx, pp.x, pp.y, 15, '#93c5fd', '#2563eb', '#1e3a8a', true);
    }

    function renderHUD() {
      ctx.clearRect(0, 0, W, H);
      if (!glOk) renderFallback2D();

      fx.beginShake(ctx);
      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // Top-Left: Tank Armor HP
      Draw.hudPill(ctx, 10, 10, 126, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '800 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fecdd3';
      ctx.fillText(`❤️ الدرع ${hp}/${maxHp}`, 18, 26);
      Draw.hudBar(ctx, 18, 33, 110, 7, hp / maxHp, '#ef4444', '#4ade80');

      // Top-Right: Wave & Remaining Tanks
      Draw.hudPill(ctx, W - 140, 10, 130, 38);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'right';
      ctx.fillText(`🛡️ موجة ${wave}/${totalWaves} · ${enemies.length}`, W - 18, 26);
      Draw.hudBar(ctx, W - 130, 33, 112, 7, wave / totalWaves, '#f59e0b', '#fbbf24');

      // Boss HP Bar
      const bossObj = enemies.find(e => e.kind === 'boss');
      if (bossObj) {
        Draw.hudPill(ctx, W * 0.5 - 110, 56, 220, 32);
        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'center';
        ctx.fillText('👑 الدبابة العملاقة', W * 0.5, 70);
        Draw.hudBar(ctx, W * 0.5 - 98, 76, 196, 7, Math.max(0, bossObj.hp / bossObj.maxHp), '#ef4444', '#fbbf24');
      }

      // Virtual Touch Joystick Visual
      if (joy.active) {
        ctx.strokeStyle = 'rgba(255,255,255,0.36)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 44, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(56,189,248,0.68)';
        ctx.beginPath(); ctx.arc(joy.cx, joy.cy, 19, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    function loop(ts) {
      if (destroyed || paused) { rafId = null; return; }
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      update(dt);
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

    function restart() {
      resetBattle();
      paused = false;
      startLoop();
    }

    resetBattle();
    render3D();
    renderHUD();
    startLoop();

    return {
      pause() {
        if (ended) return;
        paused = true;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      },
      resume() {
        if (ended || !paused) return;
        paused = false;
        startLoop();
      },
      restart,
      onThemeChange() { render3D(); renderHUD(); },
      destroy() {
        destroyed = true;
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        hudCanvas.removeEventListener('pointerdown', onPtrDown);
        window.removeEventListener('pointermove', onPtrMove);
        window.removeEventListener('pointerup', onPtrUp);
        window.removeEventListener('pointercancel', onPtrUp);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        if (renderer) { try { renderer.dispose(); } catch (_) {} renderer = null; }
        if (glCanvas && glCanvas.parentNode) glCanvas.parentNode.removeChild(glCanvas);
      }
    };
  });
})();
