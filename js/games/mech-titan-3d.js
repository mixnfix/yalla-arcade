/* =====================================================================
 * عملاق الآليين 3D — True Three.js WebGL AAA 3D Giant Mecha Combat Arena
 * Sculpted PBR Battle Mech · Twin Plasma Cannons · Jump Jet · Orbital Mega Beam
 * 3 Sci-Fi Worlds · 30 Handcrafted Missions · Giant Kaiju-Mech Bosses
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const ARENA_R = 13.0;

  const WORLDS = [
    {
      name: 'مدينة المستقبل',
      bgHex: 0x0c1a30, fogHex: 0x132645,
      floorBase: '#334155', floorLine: '#38bdf8', floorAccent: '#fbbf24',
      towerHex: 0x64748b, glowHex: 0x38bdf8, lightHex: 0xe0f2fe,
      droneHex: 0xe11d48, bossHex: 0x991b1b
    },
    {
      name: 'صحراء الحديد',
      bgHex: 0x2b1608, fogHex: 0x3d200c,
      floorBase: '#78350f', floorLine: '#f59e0b', floorAccent: '#fb923c',
      towerHex: 0x57534e, glowHex: 0xf97316, lightHex: 0xffedd5,
      droneHex: 0xdc2626, bossHex: 0x7c2d12
    },
    {
      name: 'قاعدة المريخ',
      bgHex: 0x1f0a14, fogHex: 0x2f1020,
      floorBase: '#4c1d24', floorLine: '#f43f5e', floorAccent: '#a855f7',
      towerHex: 0x475569, glowHex: 0xe879f9, lightHex: 0xfce7f3,
      droneHex: 0x9333ea, bossHex: 0x581c87
    }
  ];

  const STAGE_NAMES = [
    'اختبار الآلي', 'ساحة البلازما', 'غارة الطائرات', 'دفاع المدينة', 'العملاق القرمزي الأول',
    'أبراج الطاقة', 'هجوم السرب', 'ممر الليزر', 'برج القيادة', 'بطل مدينة المستقبل',
    'بوابة الحديد', 'وادي الفولاذ', 'كمين الدرونز', 'قصف الصحراء', 'عملاق الحديد المدرع',
    'محطة الوقود', 'عاصفة الرمال', 'حرس المصنع', 'قلعة الصدأ', 'سيد صحراء الحديد',
    'مدخل المريخ', 'قبة الأكسجين', 'مختبر النيون', 'سرب الفضاء', 'ملك المريخ الآلي',
    'نفق الطاقة', 'جدار البلازما', 'هجوم العمالقة', 'المعركة الأخيرة', 'أسطورة عملاق الآليين'
  ];

  function makePlazaTex(THREE, wInfo) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = wInfo.floorBase;
    g.fillRect(0, 0, 512, 512);
    const step = 64;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        g.fillStyle = ((x + y) / step) % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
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
    g.lineWidth = 7;
    g.beginPath(); g.arc(256, 256, 128, 0, Math.PI * 2); g.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function buildMech3D(THREE, primaryHex, accentHex, visorHex, scale = 1) {
    const root = new THREE.Group();
    const armorMat = new THREE.MeshStandardMaterial({ color: primaryHex, metalness: 0.78, roughness: 0.22 });
    const goldMat = new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.88, roughness: 0.18 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.45 });
    const glowMat = new THREE.MeshBasicMaterial({ color: visorHex });

    // Legs
    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.95, 0.52), darkMat);
    leftLeg.position.set(-0.42, 0.48, 0);
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.95, 0.52), darkMat);
    rightLeg.position.set(0.42, 0.48, 0);
    root.add(leftLeg, rightLeg);

    // Armored Torso + Glowing Chest Core
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.18, 0.96), armorMat);
    torso.position.y = 1.45;
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowMat);
    chestCore.position.set(0, 1.48, 0.52);
    root.add(torso, chestCore);

    // Heavy Pauldrons + Twin Plasma Arm Cannons
    [-0.95, 0.95].forEach(sx => {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), goldMat);
      sh.position.set(sx, 1.88, 0);
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.15, 8), armorMat);
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(sx, 1.38, 0.45);
      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 8), glowMat);
      muzzle.rotation.x = Math.PI / 2;
      muzzle.position.set(sx, 1.38, 1.04);
      root.add(sh, cannon, muzzle);
    });

    // Head + Glowing Visor
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, 0.68), armorMat);
    head.position.set(0, 2.32, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.20, 0.18), glowMat);
    visor.position.set(0, 2.34, 0.34);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.48), goldMat);
    crest.position.set(0, 2.72, -0.02);
    root.add(head, visor, crest);

    // Jetpack Thrusters
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.78, 0.42), darkMat);
    pack.position.set(0, 1.56, -0.62);
    const jetFlame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 8), glowMat);
    jetFlame.rotation.x = Math.PI;
    jetFlame.position.set(0, 0.88, -0.68);
    jetFlame.visible = false;
    root.add(pack, jetFlame);

    root.scale.setScalar(scale);
    root.userData = { leftLeg, rightLeg, jetFlame };
    return root;
  }

  function buildDrone3D(THREE, hex) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: hex, metalness: 0.7, roughness: 0.25 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 1), mat);
    body.position.y = 1.25;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.10, 8, 18), mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.25;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), eyeMat);
    eye.position.set(0, 1.25, 0.58);
    g.add(body, ring, eye);
    g.userData = { ring };
    return g;
  }

  registerGame('mech-titan-3d', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const stageName = STAGE_NAMES[level - 1] || `مهمة ${level}`;

    const stage = makeCanvasStage(container, 410, 0.58, 465);
    const { W, H, wrap, frame, canvas: hudCanvas, ctx, overlay } = stage;
    const fx = createFX();
    hudCanvas.style.position = 'relative';
    hudCanvas.style.zIndex = '2';

    // Tactile LTR Action Bar
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[410px] grid grid-cols-2 gap-2.5 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-act="jet" class="btn-tactile relative overflow-hidden py-3.5 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-sky-400/40 text-white font-black text-sm flex items-center justify-center gap-1.5">
        <span data-jet-fill class="absolute inset-y-0 left-0 bg-sky-400/20 pointer-events-none" style="width:100%"></span>
        <span class="relative z-10">🚀</span><span class="relative z-10">قفزة نفاثة</span>
      </button>
      <button type="button" dir="ltr" data-act="beam" class="btn-tactile relative overflow-hidden py-3.5 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-sm flex items-center justify-center gap-1.5">
        <span data-bm-fill class="absolute inset-y-0 left-0 bg-white/25 pointer-events-none" style="width:55%"></span>
        <span class="relative z-10">⚡</span><span class="relative z-10" data-bm-lbl>شعاع المدار</span>
      </button>
    `;
    wrap.appendChild(controls);
    const btnJet = controls.querySelector('[data-act="jet"]');
    const btnBeam = controls.querySelector('[data-act="beam"]');
    const jetFillEl = controls.querySelector('[data-jet-fill]');
    const bmFillEl = controls.querySelector('[data-bm-fill]');
    const bmLblEl = controls.querySelector('[data-bm-lbl]');

    // Three.js WebGL 3D Setup
    const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : null;
    let renderer = null, scene = null, camera = null, glCanvas = null, glOk = false;
    let mech3D = null, boss3D = null;
    const pools = { drones: [], pShots: [], eShots: [], orbs: [] };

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
        scene.background = new THREE.Color(W_INFO.bgHex);
        scene.fog = new THREE.FogExp2(W_INFO.fogHex, 0.015);

        camera = new THREE.PerspectiveCamera(48, W / H, 0.5, 160);
        camera.position.set(0, 19.5, 17.5);
        camera.lookAt(0, 0.5, 0);

        scene.add(new THREE.HemisphereLight(W_INFO.lightHex, 0x1e293b, 1.15));
        const sun = new THREE.DirectionalLight(W_INFO.lightHex, 1.6);
        sun.position.set(16, 30, 14);
        scene.add(sun);

        // Circular Futuristic Plaza
        const floor = new THREE.Mesh(
          new THREE.CircleGeometry(ARENA_R + 0.8, 48),
          new THREE.MeshStandardMaterial({ map: makePlazaTex(THREE, W_INFO), roughness: 0.65, metalness: 0.2 })
        );
        floor.rotation.x = -Math.PI / 2;
        scene.add(floor);

        // Glowing Perimeter Energy Ring + Sci-Fi Towers
        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(ARENA_R + 0.6, 0.48, 10, 48),
          new THREE.MeshStandardMaterial({ color: W_INFO.glowHex, emissive: W_INFO.glowHex, emissiveIntensity: 0.65, metalness: 0.8, roughness: 0.2 })
        );
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.4;
        scene.add(rim);

        const towMat = new THREE.MeshStandardMaterial({ color: W_INFO.towerHex, metalness: 0.6, roughness: 0.35 });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          const t = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.2, 1.6), towMat);
          t.position.set(Math.cos(a) * (ARENA_R + 2.4), 2.6, Math.sin(a) * (ARENA_R + 2.4));
          scene.add(t);
        }

        mech3D = buildMech3D(THREE, 0x2563eb, 0xfbbf24, 0x38bdf8, 0.92);
        scene.add(mech3D);

        for (let i = 0; i < 14; i++) {
          const d = buildDrone3D(THREE, W_INFO.droneHex);
          d.visible = false;
          scene.add(d);
          pools.drones.push(d);
        }

        boss3D = buildMech3D(THREE, W_INFO.bossHex, 0xf97316, 0xfde047, 1.55);
        boss3D.visible = false;
        scene.add(boss3D);

        const pGeo = new THREE.SphereGeometry(0.28, 8, 6);
        const pMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        for (let i = 0; i < 28; i++) {
          const m = new THREE.Mesh(pGeo, pMat);
          m.visible = false;
          scene.add(m);
          pools.pShots.push(m);
        }

        const eGeo = new THREE.SphereGeometry(0.32, 8, 6);
        const eMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
        for (let i = 0; i < 24; i++) {
          const m = new THREE.Mesh(eGeo, eMat);
          m.visible = false;
          scene.add(m);
          pools.eShots.push(m);
        }

        const oGeo = new THREE.OctahedronGeometry(0.45, 0);
        const oMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
        for (let i = 0; i < 6; i++) {
          const m = new THREE.Mesh(oGeo, oMat);
          m.visible = false;
          scene.add(m);
          pools.orbs.push(m);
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

    const totalWaves = isBossLevel ? 3 : 2 + (level >= 14 ? 1 : 0);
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

    const mech = {
      x: 0, z: 5.5, y: 0, ang: Math.PI,
      fireCd: 0, jetCd: 0, jetDur: 0, beamCharge: 55, invuln: 0, step: 0
    };
    const joy = { active: false, ox: 0, oy: 0, cx: 0, cy: 0, dx: 0, dz: 0 };
    const keys = {};

    let enemies = [];
    let pShots = [];
    let eShots = [];
    let orbs = [];

    function arenaTo2D(ax, az) {
      return {
        x: W * 0.5 + (ax / (ARENA_R + 1.5)) * (W * 0.45),
        y: H * 0.52 + (az / (ARENA_R + 1.5)) * (H * 0.41)
      };
    }

    function spawnWave(wNum) {
      enemies = [];
      if (isBossLevel && wNum === totalWaves) {
        const bhp = 24 + level * 2.1;
        enemies.push({
          kind: 'boss', x: 0, z: -7.5, ang: 0,
          hp: bhp, maxHp: bhp, r: 1.85, spd: 3.6 + worldIdx * 0.6, fireCd: 1.0
        });
        SFX.launch();
        fx.popup(W * 0.5, H * 0.34, '👑 العملاق الآلي الزعيم!', '#fbbf24', 18);
      } else {
        const cnt = Math.min(12, 4 + Math.floor(level / 5) + wNum);
        for (let i = 0; i < cnt; i++) {
          const a = (i / cnt) * Math.PI * 2;
          const dist = 8.5 + (i % 2) * 2.2;
          enemies.push({
            kind: 'drone',
            x: Math.cos(a) * dist,
            z: Math.sin(a) * dist,
            ang: a,
            hp: 2 + Math.floor(level / 10),
            maxHp: 2 + Math.floor(level / 10),
            r: 0.95,
            spd: 3.4 + level * 0.08,
            fireCd: 1.2 + Math.random() * 1.4
          });
        }
      }
    }

    function resetBattle() {
      hp = maxHp;
      wave = 1;
      score = 0;
      elapsed = 0;
      ended = false;
      mech.x = 0; mech.z = 5.5; mech.y = 0; mech.ang = Math.PI;
      mech.fireCd = 0; mech.jetCd = 0; mech.jetDur = 0; mech.beamCharge = 55; mech.invuln = 0.9;
      pShots = [];
      eShots = [];
      orbs = [];
      joy.active = false; joy.dx = 0; joy.dz = 0;
      fx.clear();
      overlay.hide();
      spawnWave(1);
      api.onScore(0);
      api.onGoal(
        isBossLevel
          ? `${W_INFO.name} · ${stageName} — اسحب للحركة ودمّر العملاق الآلي!`
          : `${W_INFO.name} · ${stageName} — حطّم أسراب الآليين بالبلازما وشعاع المدار!`
      );
      updateButtonsUI();
    }

    function updateButtonsUI() {
      const jp = mech.jetCd <= 0 ? 100 : Math.round((1 - mech.jetCd / 3.4) * 100);
      jetFillEl.style.width = `${Phys.clamp(jp, 0, 100)}%`;
      const bp = Math.round(Phys.clamp(mech.beamCharge, 0, 100));
      bmFillEl.style.width = `${bp}%`;
      bmLblEl.textContent = bp >= 100 ? 'شعاع المدار جاهز!' : `شعاع المدار ${bp}%`;
      btnBeam.style.opacity = bp >= 100 ? '1' : '0.78';
    }

    function triggerJet() {
      if (ended || paused || mech.jetCd > 0) return;
      mech.jetCd = 3.4;
      mech.jetDur = 0.55;
      mech.invuln = Math.max(mech.invuln, 0.72);
      SFX.swoosh();
      haptic(14);
      const p = arenaTo2D(mech.x, mech.z);
      fx.ring(p.x, p.y, '#38bdf8', 72);
      fx.popup(p.x, p.y - 18, 'قفزة نفاثة! 🚀', '#7dd3fc', 15);
    }

    function triggerBeam() {
      if (ended || paused || mech.beamCharge < 100) return;
      mech.beamCharge = 0;
      SFX.explode();
      haptic(28);
      fx.flash(0.42);
      fx.shake(15);
      fx.ring(W * 0.5, H * 0.5, '#38bdf8', 190);
      fx.popup(W * 0.5, H * 0.4, '⚡ شعاع المدار المدمر!', '#fde047', 19);

      eShots.length = 0;
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.hp -= 8;
        const p = arenaTo2D(e.x, e.z);
        fx.burst(p.x, p.y, '#38bdf8', 16, 170, 120);
        if (e.hp <= 0) {
          score += e.kind === 'boss' ? 450 : 75;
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
        title: isBossLevel ? 'دمّرت العملاق الآلي!' : `اكتمل المستوى ${level}!`,
        subtitle: `${W_INFO.name} · ${stageName}`,
        scoreText: `السكور: ${finalScore}`,
        stars,
        buttonText: level < 30 ? `المستوى ${level + 1} ◀` : 'إعادة المهمة',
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
        icon: '🤖',
        title: 'توقّف الآلي عن العمل!',
        subtitle: 'استخدم القفزة النفاثة لتفادي الليزر واشحن شعاع المدار.',
        scoreText: `السكور: ${finalScore}`,
        isNewBest: isNew,
        buttonText: 'إعادة المحاولة',
        onAction: () => restart(),
        secondaryText: 'المستويات',
        onSecondary: () => api.openLevelPicker()
      });
    }

    function onPtrDown(e) {
      if (ended || paused) return;
      const rect = hudCanvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      joy.active = true;
      joy.ox = x; joy.oy = y; joy.cx = x; joy.cy = y;
      joy.dx = 0; joy.dz = 0;
    }
    function onPtrMove(e) {
      if (!joy.active || ended || paused) return;
      const rect = hudCanvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      const vx = x - joy.ox, vy = y - joy.oy;
      const d = Math.hypot(vx, vy);
      const k = d > 44 ? 44 / d : 1;
      joy.cx = joy.ox + vx * k; joy.cy = joy.oy + vy * k;
      joy.dx = d > 5 ? vx / Math.max(d, 44) : 0;
      joy.dz = d > 5 ? vy / Math.max(d, 44) : 0;
    }
    function onPtrUp() { joy.active = false; joy.dx = 0; joy.dz = 0; }
    function onKeyDown(e) {
      keys[e.code] = true;
      if (e.code === 'Space') { e.preventDefault(); triggerJet(); }
      if (e.code === 'KeyE' || e.code === 'ShiftLeft') triggerBeam();
    }
    function onKeyUp(e) { keys[e.code] = false; }

    hudCanvas.addEventListener('pointerdown', onPtrDown);
    window.addEventListener('pointermove', onPtrMove);
    window.addEventListener('pointerup', onPtrUp);
    window.addEventListener('pointercancel', onPtrUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    btnJet.addEventListener('click', triggerJet);
    btnBeam.addEventListener('click', triggerBeam);

    function update(dt) {
      if (ended) return;
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      let mx = joy.dx, mz = joy.dz;
      if (keys.ArrowLeft || keys.KeyA) mx -= 1;
      if (keys.ArrowRight || keys.KeyD) mx += 1;
      if (keys.ArrowUp || keys.KeyW) mz -= 1;
      if (keys.ArrowDown || keys.KeyS) mz += 1;
      const mlen = Math.hypot(mx, mz);
      const spd = mech.jetDur > 0 ? 15.5 : 8.2;
      if (mlen > 0.05) {
        mx /= Math.max(1, mlen); mz /= Math.max(1, mlen);
        mech.x += mx * spd * dt;
        mech.z += mz * spd * dt;
        mech.step += dt * 11;
      }
      const distR = Math.hypot(mech.x, mech.z);
      if (distR > ARENA_R - 1.1) {
        mech.x = (mech.x / distR) * (ARENA_R - 1.1);
        mech.z = (mech.z / distR) * (ARENA_R - 1.1);
      }

      if (mech.jetCd > 0) mech.jetCd = Math.max(0, mech.jetCd - dt);
      if (mech.jetDur > 0) {
        mech.jetDur = Math.max(0, mech.jetDur - dt);
        mech.y = Math.sin((mech.jetDur / 0.55) * Math.PI) * 2.8;
      } else mech.y = 0;
      if (mech.invuln > 0) mech.invuln = Math.max(0, mech.invuln - dt);

      // Auto-target nearest enemy & fire twin plasma bolts
      let nearest = null, bestD = 999;
      for (const e of enemies) {
        const d = Math.hypot(e.x - mech.x, e.z - mech.z);
        if (d < bestD) { bestD = d; nearest = e; }
      }
      if (nearest) {
        mech.ang = Math.atan2(nearest.x - mech.x, nearest.z - mech.z);
        mech.fireCd -= dt;
        if (mech.fireCd <= 0 && pShots.length < 26) {
          mech.fireCd = 0.24;
          const vx = Math.sin(mech.ang) * 24, vz = Math.cos(mech.ang) * 24;
          const px = Math.cos(mech.ang) * 0.55, pz = -Math.sin(mech.ang) * 0.55;
          pShots.push({ x: mech.x + px, z: mech.z + pz, vx, vz, life: 1.5 });
          pShots.push({ x: mech.x - px, z: mech.z - pz, vx, vz, life: 1.5 });
          SFX.laser();
        }
      } else if (mlen > 0.05) {
        mech.ang = Math.atan2(mx, mz);
      }

      // Update Enemies
      for (const e of enemies) {
        const dx = mech.x - e.x, dz = mech.z - e.z;
        const d = Math.max(0.01, Math.hypot(dx, dz));
        e.ang = Math.atan2(dx, dz);
        if (d > (e.kind === 'boss' ? 5.2 : 3.2)) {
          e.x += (dx / d) * e.spd * dt;
          e.z += (dz / d) * e.spd * dt;
        }
        const ed = Math.hypot(e.x, e.z);
        if (ed > ARENA_R - 1.2) { e.x = (e.x / ed) * (ARENA_R - 1.2); e.z = (e.z / ed) * (ARENA_R - 1.2); }

        e.fireCd -= dt;
        if (e.fireCd <= 0) {
          e.fireCd = e.kind === 'boss' ? Math.max(0.8, 1.4 - worldIdx * 0.16) : Math.max(1.3, 2.3 - level * 0.025);
          const fan = e.kind === 'boss' ? [-0.32, 0, 0.32] : [0];
          for (const off of fan) {
            if (eShots.length < 22) {
              const a = e.ang + off;
              const es = 11.5 + level * 0.16;
              eShots.push({ x: e.x, z: e.z, vx: Math.sin(a) * es, vz: Math.cos(a) * es, life: 2.5 });
            }
          }
        }
      }

      // Update Player Plasma Shots
      for (let i = pShots.length - 1; i >= 0; i--) {
        const s = pShots[i];
        s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
        let hit = false;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (Math.hypot(s.x - e.x, s.z - e.z) < e.r + 0.45) {
            e.hp--;
            hit = true;
            const p = arenaTo2D(e.x, e.z);
            fx.burst(p.x, p.y, '#38bdf8', 7, 110, 90);
            if (e.hp <= 0) {
              SFX.explode();
              const pts = e.kind === 'boss' ? 450 : 65;
              score += pts;
              mech.beamCharge = Math.min(100, mech.beamCharge + 14);
              fx.popup(p.x, p.y - 12, `+${pts}`, '#fde047', 14);
              if (Math.random() < 0.28 && orbs.length < 4) orbs.push({ x: e.x, z: e.z });
              enemies.splice(j, 1);
            } else {
              mech.beamCharge = Math.min(100, mech.beamCharge + 3);
            }
            break;
          }
        }
        if (hit || s.life <= 0 || Math.hypot(s.x, s.z) > ARENA_R + 1) pShots.splice(i, 1);
      }

      // Update Enemy Shots
      for (let i = eShots.length - 1; i >= 0; i--) {
        const s = eShots[i];
        s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
        if (mech.y < 1.1 && Math.hypot(s.x - mech.x, s.z - mech.z) < 1.1) {
          eShots.splice(i, 1);
          if (mech.invuln <= 0) {
            hp = Math.max(0, hp - 1);
            mech.invuln = 0.9;
            SFX.hit();
            haptic(16);
            fx.shake(9);
            fx.flash(0.22);
            if (hp <= 0) { finishLose(); return; }
          }
          continue;
        }
        if (s.life <= 0 || Math.hypot(s.x, s.z) > ARENA_R + 1) eShots.splice(i, 1);
      }

      // Energy Repair Orbs
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        if (Math.hypot(o.x - mech.x, o.z - mech.z) < 1.55) {
          hp = Math.min(maxHp, hp + 1);
          score += 35;
          SFX.cup();
          const p = arenaTo2D(o.x, o.z);
          fx.popup(p.x, p.y - 12, '+1 ❤️ طاقة', '#4ade80', 14);
          orbs.splice(i, 1);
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

      mech3D.position.set(mech.x, mech.y, mech.z);
      mech3D.rotation.y = mech.ang;
      mech3D.userData.leftLeg.position.z = Math.sin(mech.step) * 0.28;
      mech3D.userData.rightLeg.position.z = -Math.sin(mech.step) * 0.28;
      mech3D.userData.jetFlame.visible = mech.jetDur > 0;
      mech3D.visible = mech.invuln <= 0 || Math.floor(elapsed * 16) % 2 === 0;

      let dIdx = 0;
      let bossObj = null;
      for (const e of enemies) {
        if (e.kind === 'boss') { bossObj = e; continue; }
        const m = pools.drones[dIdx++];
        if (m) {
          m.visible = true;
          m.position.set(e.x, Math.sin(elapsed * 5 + dIdx) * 0.22, e.z);
          m.rotation.y = e.ang;
          m.userData.ring.rotation.z = elapsed * 4;
        }
      }
      for (; dIdx < pools.drones.length; dIdx++) pools.drones[dIdx].visible = false;

      if (bossObj) {
        boss3D.visible = true;
        boss3D.position.set(bossObj.x, 0, bossObj.z);
        boss3D.rotation.y = bossObj.ang;
      } else boss3D.visible = false;

      for (let i = 0; i < pools.pShots.length; i++) {
        const m = pools.pShots[i], s = pShots[i];
        if (s) { m.visible = true; m.position.set(s.x, 1.35, s.z); }
        else m.visible = false;
      }
      for (let i = 0; i < pools.eShots.length; i++) {
        const m = pools.eShots[i], s = eShots[i];
        if (s) { m.visible = true; m.position.set(s.x, 1.25, s.z); }
        else m.visible = false;
      }
      for (let i = 0; i < pools.orbs.length; i++) {
        const m = pools.orbs[i], o = orbs[i];
        if (o) { m.visible = true; m.position.set(o.x, 0.9 + Math.sin(elapsed * 5 + i) * 0.2, o.z); m.rotation.y = elapsed * 3; }
        else m.visible = false;
      }

      camera.position.x = Phys.lerp(camera.position.x, mech.x * 0.24, 0.1);
      camera.lookAt(mech.x * 0.18, 0.5, 0);
      renderer.render(scene, camera);
    }

    function renderFallback2D() {
      ctx.fillStyle = W_INFO.floorBase;
      ctx.fillRect(0, 0, W, H);
      for (const e of enemies) {
        const p = arenaTo2D(e.x, e.z);
        Draw.glossySphere(ctx, p.x, p.y, e.kind === 'boss' ? 24 : 13, '#fda4af', '#e11d48', '#4c0519', true);
      }
      for (const s of pShots) {
        const p = arenaTo2D(s.x, s.z);
        Draw.glossySphere(ctx, p.x, p.y, 4.5, '#e0f2fe', '#38bdf8', '#0284c7', false);
      }
      for (const s of eShots) {
        const p = arenaTo2D(s.x, s.z);
        Draw.glossySphere(ctx, p.x, p.y, 5, '#fecdd3', '#f43f5e', '#881337', false);
      }
      const mp = arenaTo2D(mech.x, mech.z);
      Draw.glossySphere(ctx, mp.x, mp.y, 16, '#93c5fd', '#2563eb', '#1e3a8a', true);
    }

    function renderHUD() {
      ctx.clearRect(0, 0, W, H);
      if (!glOk) renderFallback2D();
      fx.beginShake(ctx);
      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      Draw.hudPill(ctx, 10, 10, 128, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '800 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fecdd3';
      ctx.fillText(`❤️ الدرع ${hp}/${maxHp}`, 18, 26);
      Draw.hudBar(ctx, 18, 33, 112, 7, hp / maxHp, '#ef4444', '#4ade80');

      Draw.hudPill(ctx, W - 140, 10, 130, 38);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'right';
      ctx.fillText(`🤖 موجة ${wave}/${totalWaves} · ${enemies.length}`, W - 18, 26);
      Draw.hudBar(ctx, W - 130, 33, 112, 7, wave / totalWaves, '#38bdf8', '#fbbf24');

      const bossObj = enemies.find(e => e.kind === 'boss');
      if (bossObj) {
        Draw.hudPill(ctx, W * 0.5 - 110, 56, 220, 32);
        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'center';
        ctx.fillText('👑 العملاق الآلي الزعيم', W * 0.5, 70);
        Draw.hudBar(ctx, W * 0.5 - 98, 76, 196, 7, Math.max(0, bossObj.hp / bossObj.maxHp), '#ef4444', '#fbbf24');
      }

      if (joy.active) {
        ctx.strokeStyle = 'rgba(255,255,255,0.34)';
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
