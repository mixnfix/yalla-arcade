/* =====================================================================
 * أسطورة الأبطال 3D — True Three.js WebGL AAA 3D Action RPG Arena
 * PBR 3D Knight · Virtual Joystick · Dash & Whirlwind · Roguelite Skills
 * 3 Iconic 3D Arenas · 30 Handcrafted Levels · Giant 3D Bosses
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const ARENA_R = 13.5;

  const WORLDS = [
    {
      name: 'ساحة القلعة',
      bgHex: 0x1e293b, fogHex: 0x263144,
      floorBase: '#856a4c', floorLine: '#5c462f', floorAccent: '#fbbf24',
      pillarHex: 0x94a3b8, flameHex: 0xf97316, lightHex: 0xffe4b5,
      goblinHex: 0x22c55e, bossHex: 0x78350f
    },
    {
      name: 'معبد الحمم',
      bgHex: 0x1a0808, fogHex: 0x2a0c0c,
      floorBase: '#272025', floorLine: '#f97316', floorAccent: '#ef4444',
      pillarHex: 0x3f363d, flameHex: 0xef4444, lightHex: 0xfdba74,
      goblinHex: 0xf97316, bossHex: 0x450a0a
    },
    {
      name: 'قلعة الجليد',
      bgHex: 0x071a2b, fogHex: 0x0c2840,
      floorBase: '#3b6a8c', floorLine: '#bae6fd', floorAccent: '#38bdf8',
      pillarHex: 0xbae6fd, flameHex: 0x38bdf8, lightHex: 0xe0f2fe,
      goblinHex: 0x06b6d4, bossHex: 0x1e3a8a
    }
  ];

  const STAGE_NAMES = [
    'اختبار الفارس', 'بوابة القلعة', 'حراس الساحة', 'كمين العفاريت', 'عملاق الصخر الملكي',
    'ساحة الأبطال', 'هجوم الرماة', 'مضمار السيوف', 'حصار الفجر', 'بطل القلعة الذهبي',
    'مدخل البركان', 'جسر الحمم', 'شرارات الظلام', 'حرس النار', 'غولم الحمم العملاق',
    'غضب المعبد', 'عاصفة اللهب', 'فرسان الجمر', 'قلب البركان', 'سيد معبد الحمم',
    'بوابة الصقيع', 'حلبة الكريستال', 'أرواح الجليد', 'عاصفة الشمال', 'ملك الجليد العملاق',
    'قاعة المرايا', 'رمح الصقيع', 'حراس التاج', 'الاختبار الأخير', 'أسطورة الأبطال الخالدة'
  ];

  const SKILLS = [
    { id: 'triple', icon: '⚡', title: 'رمية ثلاثية', desc: 'تطلق 3 سيوف طاقة معاً' },
    { id: 'orbit', icon: '🌀', title: 'سيوف دوّارة', desc: 'سيوف ذهبية تدور حول البطل' },
    { id: 'haste', icon: '🔥', title: 'هجوم سريع', desc: 'سرعة رمي السيف +30%' },
    { id: 'power', icon: '⚔️', title: 'قوة البرق', desc: 'ضرر أعلى + انفجار طاقة' },
    { id: 'heal', icon: '❤️', title: 'قلب البطل', desc: 'شفاء كامل + درع إضافي' }
  ];

  function makeArenaFloorTex(THREE, wInfo) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = wInfo.floorBase;
    g.fillRect(0, 0, 512, 512);

    // Stone tile grid + weathered variations
    const step = 64;
    for (let y = 0; y < 512; y += step) {
      for (let x = 0; x < 512; x += step) {
        const shade = ((x * 7 + y * 13) % 20) - 10;
        g.fillStyle = shade > 0 ? `rgba(255,255,255,${shade * 0.008})` : `rgba(0,0,0,${-shade * 0.012})`;
        g.fillRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
    g.strokeStyle = wInfo.floorLine;
    g.lineWidth = 3;
    for (let i = 0; i <= 512; i += step) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(512, i); g.stroke();
    }

    // Center Royal Gladiator Emblem Circle
    g.strokeStyle = wInfo.floorAccent;
    g.lineWidth = 8;
    g.beginPath(); g.arc(256, 256, 112, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 4;
    g.beginPath(); g.arc(256, 256, 78, 0, Math.PI * 2); g.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 8;
    return tex;
  }

  /* ---------- Sculpted 3D Hero Knight Mesh ---------- */
  function buildHero3D(THREE) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const armorMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.80, roughness: 0.22 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.88, roughness: 0.18 });
    const capeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65, side: THREE.DoubleSide });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.8, metalness: 0.9, roughness: 0.1 });

    // Torso Plate Armor
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.44, 1.05, 10), armorMat);
    torso.position.y = 0.85;
    body.add(torso);

    // Golden Lion Pauldrons (Shoulders)
    [-0.64, 0.64].forEach(sx => {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.30, 10, 8), goldMat);
      sh.position.set(sx, 1.24, 0);
      body.add(sh);
    });

    // Knight Helmet + Visor + Winged Crest
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), armorMat);
    head.position.y = 1.66;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.20, 0.32), new THREE.MeshBasicMaterial({ color: 0x7dd3fc }));
    visor.position.set(0, 1.66, 0.28);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.62), goldMat);
    crest.position.set(0, 2.02, -0.02);
    body.add(head, visor, crest);

    // Flowing Crimson Cape
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.05, 0.08), capeMat);
    cape.position.set(0, 0.88, -0.48);
    cape.rotation.x = 0.24;
    body.add(cape);

    // Glowing Energy Greatsword (pivoted for swing animation!)
    const swordPivot = new THREE.Group();
    swordPivot.position.set(0.68, 0.98, 0.22);
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.48), goldMat);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.12), goldMat);
    guard.position.z = 0.24;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 1.75), bladeMat);
    blade.position.z = 1.15;
    swordPivot.add(hilt, guard, blade);
    body.add(swordPivot);

    // Shield on Left Arm
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.14, 8), goldMat);
    shield.rotation.x = Math.PI / 2;
    shield.position.set(-0.68, 0.96, 0.24);
    body.add(shield);

    // Ground Shadow Disc
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.88, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    root.add(shadow);

    // Whirlwind Slash Ring (visible during Ultimate!)
    const spinRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.8, 0.22, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    spinRing.rotation.x = Math.PI / 2;
    spinRing.position.y = 0.9;
    root.add(spinRing);

    const heroLight = new THREE.PointLight(0x38bdf8, 1.5, 9);
    heroLight.position.set(0, 1.6, 0.6);
    root.add(heroLight);

    return { root, body, swordPivot, cape, spinRing };
  }

  /* ---------- Sculpted 3D Enemies & Golem Boss ---------- */
  function buildMonster3D(THREE, kind, wInfo) {
    const grp = new THREE.Group();
    const isBoss = kind === 'boss';
    const isArcher = kind === 'archer';
    const sc = isBoss ? 2.05 : 1.0;

    const col = isBoss ? wInfo.bossHex : (isArcher ? 0x7c3aed : wInfo.goblinHex);
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      roughness: isBoss ? 0.55 : 0.48,
      metalness: isBoss ? 0.4 : 0.15,
      emissive: isBoss ? 0xf97316 : 0x000000,
      emissiveIntensity: isBoss ? 0.45 : 0
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: isBoss ? 0xfef08a : 0xff2a55 });

    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58 * sc, 0), mat);
    torso.position.y = 0.72 * sc;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38 * sc, 10, 8), mat);
    head.position.y = 1.38 * sc;
    [-0.15 * sc, 0.15 * sc].forEach(ex => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08 * sc, 6, 6), eyeMat);
      eye.position.set(ex, 1.42 * sc, 0.32 * sc);
      grp.add(eye);
    });
    grp.add(torso, head);

    if (isBoss) {
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(0.45 * sc, 0.1 * sc, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.9, metalness: 0.9 })
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 1.92 * sc;
      grp.add(crown);
    } else if (isArcher) {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), new THREE.MeshBasicMaterial({ color: 0xc084fc }));
      staff.position.set(0.55, 0.9, 0.2);
      grp.add(staff);
    }

    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(0.75 * sc, 14),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42 })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    grp.add(sh);

    return grp;
  }

  registerGame('hero-arena-3d', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const stageName = STAGE_NAMES[level - 1] || `ساحة ${level}`;
    const totalWaves = 3;

    const stage = makeCanvasStage(container, 410, 0.58, 465);
    const { W, H, wrap, frame, canvas: hudCanvas, ctx, overlay } = stage;
    const fx = createFX();
    hudCanvas.style.position = 'relative';
    hudCanvas.style.zIndex = '2';

    // Roguelite Skill Picker Drawer
    const skillEl = document.createElement('div');
    skillEl.className = 'hidden absolute inset-0 z-30 rounded-2xl bg-[#070b13]/92 backdrop-blur-lg flex flex-col items-center justify-center p-4 gap-3 text-white';
    frame.appendChild(skillEl);

    // Tactile LTR Action Buttons below Arena (NEVER rebuilt during play)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[410px] grid grid-cols-2 gap-2.5 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-act="dash" class="btn-tactile relative overflow-hidden py-3.5 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-sky-400/35 text-white font-black text-sm flex items-center justify-center gap-1.5">
        <span data-dash-fill class="absolute inset-y-0 left-0 bg-sky-400/20 pointer-events-none" style="width:100%"></span>
        <span class="relative z-10">💨</span><span class="relative z-10" data-dash-lbl>اندفاع</span>
      </button>
      <button type="button" dir="ltr" data-act="ult" class="btn-tactile relative overflow-hidden py-3.5 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-sm flex items-center justify-center gap-1.5">
        <span data-ult-fill class="absolute inset-y-0 left-0 bg-white/25 pointer-events-none" style="width:100%"></span>
        <span class="relative z-10">🌪️</span><span class="relative z-10" data-ult-lbl>إعصار السيوف</span>
      </button>
    `;
    wrap.appendChild(controls);
    const btnDash = controls.querySelector('[data-act="dash"]');
    const btnUlt = controls.querySelector('[data-act="ult"]');
    const dashFillEl = controls.querySelector('[data-dash-fill]');
    const ultFillEl = controls.querySelector('[data-ult-fill]');
    const ultLblEl = controls.querySelector('[data-ult-lbl]');

    // Real Three.js WebGL 3D Setup
    const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : null;
    let renderer = null, scene = null, camera = null, glCanvas = null, glOk = false;
    let hero3D = null;
    const pools = { goblins: [], archers: [], boss: null, pShots: [], eShots: [], orbs: [], orbitBlades: [] };
    const flameMeshes = [];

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
        scene.fog = new THREE.FogExp2(W_INFO.fogHex, 0.016);

        camera = new THREE.PerspectiveCamera(48, W / H, 0.5, 160);
        camera.position.set(0, 19, 17);
        camera.lookAt(0, 0, 0);

        scene.add(new THREE.HemisphereLight(W_INFO.lightHex, 0x1e293b, 1.05));
        const keyLight = new THREE.DirectionalLight(W_INFO.lightHex, 1.55);
        keyLight.position.set(14, 28, 16);
        scene.add(keyLight);

        // Textured Circular 3D Gladiator Arena Floor + Raised Stone Wall Rim
        const floorTex = makeArenaFloorTex(THREE, W_INFO);
        const floor = new THREE.Mesh(
          new THREE.CircleGeometry(ARENA_R + 0.8, 48),
          new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72, metalness: 0.14 })
        );
        floor.rotation.x = -Math.PI / 2;
        scene.add(floor);

        const wallRing = new THREE.Mesh(
          new THREE.TorusGeometry(ARENA_R + 0.6, 0.85, 10, 48),
          new THREE.MeshStandardMaterial({ color: W_INFO.pillarHex, roughness: 0.65, metalness: 0.25 })
        );
        wallRing.rotation.x = Math.PI / 2;
        wallRing.position.y = 0.5;
        scene.add(wallRing);

        // 6 Perimeter Pillars with Glowing Fire Braziers!
        const pilGeo = new THREE.CylinderGeometry(0.7, 0.88, 3.6, 8);
        const pilMat = new THREE.MeshStandardMaterial({ color: W_INFO.pillarHex, roughness: 0.6 });
        const flameGeo = new THREE.ConeGeometry(0.48, 1.15, 7);
        const flameMat = new THREE.MeshBasicMaterial({ color: W_INFO.flameHex });
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2 + 0.5;
          const px = Math.cos(ang) * (ARENA_R + 1.1);
          const pz = Math.sin(ang) * (ARENA_R + 1.1);
          const pil = new THREE.Mesh(pilGeo, pilMat);
          pil.position.set(px, 1.8, pz);
          scene.add(pil);
          const fl = new THREE.Mesh(flameGeo, flameMat);
          fl.position.set(px, 4.05, pz);
          scene.add(fl);
          flameMeshes.push(fl);
          if (i % 2 === 0) {
            const pl = new THREE.PointLight(W_INFO.flameHex, 1.8, 18);
            pl.position.set(px, 4.4, pz);
            scene.add(pl);
          }
        }

        // Player 3D Knight
        hero3D = buildHero3D(THREE);
        scene.add(hero3D.root);

        // Pre-allocate 3D Pools
        for (let i = 0; i < 16; i++) {
          const g = buildMonster3D(THREE, 'goblin', W_INFO);
          g.visible = false; scene.add(g); pools.goblins.push(g);
        }
        for (let i = 0; i < 8; i++) {
          const a = buildMonster3D(THREE, 'archer', W_INFO);
          a.visible = false; scene.add(a); pools.archers.push(a);
        }
        pools.boss = buildMonster3D(THREE, 'boss', W_INFO);
        pools.boss.visible = false;
        scene.add(pools.boss);

        const pShotGeo = new THREE.BoxGeometry(0.55, 0.14, 1.25);
        const pShotMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        for (let i = 0; i < 30; i++) {
          const s = new THREE.Mesh(pShotGeo, pShotMat);
          s.visible = false; scene.add(s); pools.pShots.push(s);
        }

        const eShotGeo = new THREE.SphereGeometry(0.36, 8, 8);
        const eShotMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
        for (let i = 0; i < 24; i++) {
          const s = new THREE.Mesh(eShotGeo, eShotMat);
          s.visible = false; scene.add(s); pools.eShots.push(s);
        }

        const orbGeo = new THREE.OctahedronGeometry(0.45, 0);
        const orbMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 1.2 });
        for (let i = 0; i < 14; i++) {
          const o = new THREE.Mesh(orbGeo, orbMat);
          o.visible = false; scene.add(o); pools.orbs.push(o);
        }

        const obGeo = new THREE.BoxGeometry(0.24, 0.12, 1.35);
        const obMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
        for (let i = 0; i < 4; i++) {
          const ob = new THREE.Mesh(obGeo, obMat);
          ob.visible = false; scene.add(ob); pools.orbitBlades.push(ob);
        }

        return true;
      } catch (_) {
        if (glCanvas && glCanvas.parentNode) glCanvas.parentNode.removeChild(glCanvas);
        return false;
      }
    }

    glOk = initWebGL();

    // Simulation State
    let rafId = null, lastTs = 0, paused = false, pickingSkill = false, destroyed = false;
    let phase = 'playing'; // 'playing' | 'done'
    let elapsed = 0, score = 0, lastScoreSent = -1;
    let wave = 1;
    let heroX = 0, heroZ = 0, heroRot = 0;
    let maxHp = 6, hp = 6, invuln = 0;
    let dashCd = 0, dashTime = 0, dashVX = 0, dashVZ = 0;
    let ultCharge = 100, ultTime = 0;
    let fireCd = 0.25, swingAnim = 0;
    let mods = { triple: false, orbit: 0, fireRate: 1, dmg: 1 };
    let enemies = [], pShots = [], eShots = [], orbs = [];

    // Virtual Joystick + Keyboard Input
    const joy = { active: false, ox: 0, oy: 0, cx: 0, cy: 0, vx: 0, vz: 0 };
    const keys = { left: false, right: false, up: false, down: false };

    function updateSkillButtonsUI() {
      const dPct = Math.round((1 - Phys.clamp(dashCd / 2.2, 0, 1)) * 100);
      if (dashFillEl) dashFillEl.style.width = `${dPct}%`;
      const uPct = Math.round(Phys.clamp(ultCharge, 0, 100));
      if (ultFillEl) ultFillEl.style.width = `${uPct}%`;
      if (ultLblEl) ultLblEl.textContent = uPct >= 100 ? 'إعصار جاهز! 🔥' : `إعصار ${uPct}%`;
      if (btnUlt) btnUlt.style.opacity = uPct >= 100 ? '1' : '0.68';
    }

    function triggerDash() {
      if (paused || pickingSkill || phase === 'done' || dashCd > 0) return;
      dashCd = 2.2;
      dashTime = 0.22;
      invuln = Math.max(invuln, 0.35);
      const dx = Math.sin(heroRot), dz = Math.cos(heroRot);
      dashVX = dx * 26;
      dashVZ = dz * 26;
      SFX.swoosh(); haptic(12);
    }

    function triggerUlt() {
      if (paused || pickingSkill || phase === 'done' || ultCharge < 100) return;
      ultCharge = 0;
      ultTime = 1.6;
      invuln = Math.max(invuln, 1.2);
      SFX.launch(); SFX.explode(); haptic(20);
      fx.shake(8); fx.flash(0.2);
      fx.popup(W * 0.5, H * 0.46, '🌪️ إعصار السيوف!', '#38bdf8', 20);
      // Immediate radial damage wave
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        if (Math.hypot(e.x - heroX, e.z - heroZ) < 6.2) {
          damageEnemy(e, 4.5 * mods.dmg);
        }
      }
      updateSkillButtonsUI();
    }

    function spawnWave(wNum) {
      wave = wNum;
      enemies = [];
      eShots = [];
      const baseCount = 4 + Math.floor(level * 0.45) + wNum * 2;
      const hpScale = 1 + (level - 1) * 0.14 + (wNum - 1) * 0.25;
      for (let i = 0; i < baseCount; i++) {
        const ang = (i / baseCount) * Math.PI * 2 + Math.random() * 0.3;
        const dist = 8.8 + Math.random() * 3.4;
        const isArcher = (wNum >= 2 || level >= 3) && (i % 3 === 0);
        enemies.push({
          kind: isArcher ? 'archer' : 'goblin',
          x: Math.cos(ang) * dist,
          z: Math.sin(ang) * dist,
          hp: (isArcher ? 2.2 : 2.8) * hpScale,
          maxHp: (isArcher ? 2.2 : 2.8) * hpScale,
          speed: isArcher ? 2.4 : (3.05 + Math.min(2.4, level * 0.075)),
          fireCd: 1.2 + Math.random() * 1.1,
          bob: Math.random() * 6.28
        });
      }
      if (isBossLevel && wNum === totalWaves) {
        const bHp = (28 + level * 3.2);
        enemies.push({
          kind: 'boss',
          x: 0, z: -9.5,
          hp: bHp, maxHp: bHp,
          speed: 2.9 + Math.min(1.4, level * 0.04),
          fireCd: 1.5, bob: 0
        });
        fx.popup(W * 0.5, H * 0.36, '👑 زعيم الساحة!', '#fbbf24', 20);
      } else {
        fx.popup(W * 0.5, H * 0.40, `الموجة ${wNum}/${totalWaves} ⚔️`, '#fde047', 18);
      }
    }

    function openSkillPicker() {
      pickingSkill = true;
      const pool = SKILLS.slice().sort(() => Math.random() - 0.5).slice(0, 3);
      skillEl.innerHTML = `
        <h3 class="text-lg font-black text-amber-300">⚡ اختر مهارة أسطورية!</h3>
        <div class="w-full space-y-2.5">
          ${pool.map(sk => `
            <button type="button" data-pick="${sk.id}" class="btn-tactile w-full p-3 rounded-2xl bg-white/10 hover:bg-sky-500/25 border border-white/15 flex items-center justify-between gap-3 text-right">
              <div>
                <div class="text-sm font-black text-white">${sk.icon} ${sk.title}</div>
                <div class="text-xs text-slate-300">${sk.desc}</div>
              </div>
              <span class="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-black">اختيار</span>
            </button>
          `).join('')}
        </div>
      `;
      skillEl.querySelectorAll('[data-pick]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.pick;
          if (id === 'triple') mods.triple = true;
          else if (id === 'orbit') mods.orbit = Math.min(4, mods.orbit + 2);
          else if (id === 'haste') mods.fireRate *= 1.32;
          else if (id === 'power') mods.dmg *= 1.38;
          else if (id === 'heal') { maxHp += 2; hp = maxHp; }
          SFX.win(); haptic(14);
          pickingSkill = false;
          skillEl.classList.add('hidden');
          lastTs = 0;
          spawnWave(wave + 1);
        });
      });
      skillEl.classList.remove('hidden');
    }

    function resetStage() {
      overlay.hide();
      skillEl.classList.add('hidden');
      pickingSkill = false;
      paused = false;
      api.onPauseChange(false);

      phase = 'playing';
      elapsed = 0; score = 0; lastScoreSent = 0;
      heroX = 0; heroZ = 4; heroRot = Math.PI;
      maxHp = 8; hp = 8; invuln = 0;
      dashCd = 0; dashTime = 0; ultCharge = 100; ultTime = 0;
      fireCd = 0.25; swingAnim = 0;
      mods = { triple: false, orbit: 0, fireRate: 1, dmg: 1 };
      pShots = []; eShots = []; orbs = [];
      fx.clear();

      spawnWave(1);
      api.onScore(0);
      api.onGoal(`المستوى ${level}/30 · ${W_INFO.name} — ${stageName} (${isBossLevel ? 'اهزم زعيم الساحة 👑' : 'تغلّب على 3 موجات'})`);
      updateSkillButtonsUI();
    }

    function damageEnemy(e, dmg) {
      e.hp -= dmg;
      if (e.hp <= 0) {
        const idx = enemies.indexOf(e);
        if (idx >= 0) enemies.splice(idx, 1);
        score += e.kind === 'boss' ? 800 : 110;
        ultCharge = Math.min(100, ultCharge + (e.kind === 'boss' ? 40 : 12));
        orbs.push({ x: e.x, z: e.z });
        SFX.slice();
        if (e.kind === 'boss') { SFX.explode(); fx.shake(10); fx.flash(0.28); }
      }
    }

    function hurtHero() {
      if (invuln > 0 || phase === 'done') return;
      hp -= 1;
      invuln = 1.05;
      SFX.hit(); haptic(20); fx.shake(8); fx.flash(0.2);
      if (hp <= 0) {
        phase = 'done';
        SFX.gameover();
        const isNewBest = api.onGameOver(score);
        overlay.show({
          icon: '🛡️',
          isNewBest,
          title: 'سقط البطل في الساحة!',
          subtitle: `وصلت إلى الموجة ${wave}/${totalWaves} — جرّب الاندفاع والإعصار!`,
          scoreText: `النتيجة: ${score}`,
          buttonText: 'إعادة المعركة ↻',
          onAction: resetStage
        });
      }
    }

    // Input Listeners
    if (btnDash) btnDash.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerDash(); });
    if (btnUlt) btnUlt.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerUlt(); });

    const onDown = (e) => {
      if (paused || pickingSkill || phase === 'done') return;
      const rect = hudCanvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
      joy.active = true; joy.ox = x; joy.oy = y; joy.cx = x; joy.cy = y; joy.vx = 0; joy.vz = 0;
    };
    const onMove = (e) => {
      if (!joy.active || paused || pickingSkill) return;
      const rect = hudCanvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * W;
      const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * H;
      const dx = x - joy.ox, dy = y - joy.oy;
      const d = Math.hypot(dx, dy);
      const maxR = 46;
      const k = d > maxR ? maxR / d : 1;
      joy.cx = joy.ox + dx * k; joy.cy = joy.oy + dy * k;
      joy.vx = d > 4 ? (dx / Math.max(d, maxR)) : 0;
      joy.vz = d > 4 ? (dy / Math.max(d, maxR)) : 0;
    };
    const onUp = () => { joy.active = false; joy.vx = 0; joy.vz = 0; };
    hudCanvas.addEventListener('pointerdown', onDown);
    hudCanvas.addEventListener('pointermove', onMove);
    hudCanvas.addEventListener('pointerup', onUp);
    hudCanvas.addEventListener('pointercancel', onUp);

    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = true;
      if (e.key === 'Shift') triggerDash();
      if (e.key === ' ') { e.preventDefault(); triggerUlt(); }
    };
    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function update(dt) {
      elapsed += dt;
      fx.update(dt);
      if (phase === 'done') return;

      if (invuln > 0) invuln = Math.max(0, invuln - dt);
      if (dashCd > 0) dashCd = Math.max(0, dashCd - dt);
      if (swingAnim > 0) swingAnim = Math.max(0, swingAnim - dt * 5);
      if (ultTime > 0) ultTime = Math.max(0, ultTime - dt);
      ultCharge = Math.min(100, ultCharge + 6 * dt);
      updateSkillButtonsUI();

      // Move Hero
      let mvx = joy.vx, mvz = joy.vz;
      if (keys.left) mvx -= 1;
      if (keys.right) mvx += 1;
      if (keys.up) mvz -= 1;
      if (keys.down) mvz += 1;
      const mLen = Math.hypot(mvx, mvz);
      if (mLen > 1) { mvx /= mLen; mvz /= mLen; }

      if (dashTime > 0) {
        dashTime -= dt;
        heroX += dashVX * dt;
        heroZ += dashVZ * dt;
      } else {
        heroX += mvx * 9.5 * dt;
        heroZ += mvz * 9.5 * dt;
      }

      // Clamp inside Circular Arena
      const hd = Math.hypot(heroX, heroZ);
      if (hd > ARENA_R - 1.1) {
        heroX = (heroX / hd) * (ARENA_R - 1.1);
        heroZ = (heroZ / hd) * (ARENA_R - 1.1);
      }

      // Find nearest enemy for Auto-Aim Energy Slash!
      let nearest = null, nearD = 999;
      for (let i = 0; i < enemies.length; i++) {
        const d = Math.hypot(enemies[i].x - heroX, enemies[i].z - heroZ);
        if (d < nearD) { nearD = d; nearest = enemies[i]; }
      }
      if (nearest) heroRot = Math.atan2(nearest.x - heroX, nearest.z - heroZ);
      else if (mLen > 0.1) heroRot = Math.atan2(mvx, mvz);

      // Auto-Fire Energy Sword Waves
      fireCd -= dt * mods.fireRate;
      if (fireCd <= 0 && nearest) {
        fireCd = 0.42;
        swingAnim = 1;
        SFX.laser();
        const angles = mods.triple ? [-0.22, 0, 0.22] : [0];
        angles.forEach(off => {
          const a = heroRot + off;
          pShots.push({ x: heroX, z: heroZ, vx: Math.sin(a) * 24, vz: Math.cos(a) * 24, rot: a, dmg: 1.35 * mods.dmg, life: 1.2 });
        });
      }

      // Orbital Blades Damage
      if (mods.orbit > 0) {
        for (let b = 0; b < mods.orbit; b++) {
          const ang = elapsed * 4.2 + (b / mods.orbit) * Math.PI * 2;
          const bx = heroX + Math.cos(ang) * 2.6;
          const bz = heroZ + Math.sin(ang) * 2.6;
          for (let i = enemies.length - 1; i >= 0; i--) {
            if (Math.hypot(enemies[i].x - bx, enemies[i].z - bz) < 1.35) {
              damageEnemy(enemies[i], 3.2 * mods.dmg * dt);
            }
          }
        }
      }

      // Active Whirlwind Ultimate continuous AoE
      if (ultTime > 0) {
        for (let i = enemies.length - 1; i >= 0; i--) {
          if (Math.hypot(enemies[i].x - heroX, enemies[i].z - heroZ) < 3.6) {
            damageEnemy(enemies[i], 6.5 * mods.dmg * dt);
          }
        }
      }

      // Update Player Energy Blades
      for (let i = pShots.length - 1; i >= 0; i--) {
        const s = pShots[i];
        s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
        let hit = false;
        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          const rad = e.kind === 'boss' ? 2.1 : 1.1;
          if (Math.hypot(s.x - e.x, s.z - e.z) < rad) {
            damageEnemy(e, s.dmg);
            hit = true;
            break;
          }
        }
        if (hit || s.life <= 0 || Math.hypot(s.x, s.z) > ARENA_R + 1) pShots.splice(i, 1);
      }

      // Update Enemies
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.bob += dt * 6;
        const dx = heroX - e.x, dz = heroZ - e.z;
        const d = Math.max(0.01, Math.hypot(dx, dz));
        if (e.kind === 'archer') {
          if (d > 6.5) { e.x += (dx / d) * e.speed * dt; e.z += (dz / d) * e.speed * dt; }
          e.fireCd -= dt;
          if (e.fireCd <= 0) {
            e.fireCd = 1.8;
            eShots.push({ x: e.x, z: e.z, vx: (dx / d) * 11, vz: (dz / d) * 11, life: 2.5 });
          }
        } else if (e.kind === 'boss') {
          e.x += (dx / d) * e.speed * dt;
          e.z += (dz / d) * e.speed * dt;
          e.fireCd -= dt;
          if (e.fireCd <= 0) {
            e.fireCd = 2.0;
            for (let k = 0; k < 6; k++) {
              const a = (k / 6) * Math.PI * 2 + elapsed;
              eShots.push({ x: e.x, z: e.z, vx: Math.cos(a) * 10, vz: Math.sin(a) * 10, life: 2.5 });
            }
          }
        } else {
          e.x += (dx / d) * e.speed * dt;
          e.z += (dz / d) * e.speed * dt;
        }
        if (d < (e.kind === 'boss' ? 2.2 : 1.15)) hurtHero();
      }

      // Update Enemy Orbs
      for (let i = eShots.length - 1; i >= 0; i--) {
        const s = eShots[i];
        s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt;
        if (Math.hypot(s.x - heroX, s.z - heroZ) < 0.95) {
          eShots.splice(i, 1);
          hurtHero();
        } else if (s.life <= 0 || Math.hypot(s.x, s.z) > ARENA_R + 1) eShots.splice(i, 1);
      }

      // Collect Golden Orbs
      for (let i = orbs.length - 1; i >= 0; i--) {
        const o = orbs[i];
        const d = Math.hypot(heroX - o.x, heroZ - o.z);
        if (d < 4.5) {
          o.x = Phys.lerp(o.x, heroX, Math.min(1, dt * 8));
          o.z = Phys.lerp(o.z, heroZ, Math.min(1, dt * 8));
        }
        if (d < 1.2) {
          score += 35;
          ultCharge = Math.min(100, ultCharge + 6);
          SFX.merge(3);
          orbs.splice(i, 1);
        }
      }

      const rs = Math.floor(score);
      if (rs !== lastScoreSent) { lastScoreSent = rs; api.onScore(rs); }

      // Wave Clear Check!
      if (enemies.length === 0 && phase === 'playing') {
        if (wave < totalWaves) {
          openSkillPicker();
        } else {
          phase = 'done';
          const stars = hp >= maxHp - 1 ? 3 : hp >= 3 ? 2 : 1;
          score += 500 + hp * 120 + level * 30;
          api.onScore(score);
          SFX.win(); haptic(24);
          api.onLevelComplete(level, score, stars);
          overlay.show({
            stars,
            title: isBossLevel ? '👑 هزمت زعيم الساحة!' : '⚔️ انتصار بطولي!',
            subtitle: `${stageName} — أتممت كل الموجات بنجاح!`,
            scoreText: `النتيجة: ${score}`,
            buttonText: level < 30 ? `المستوى ${level + 1} ▶` : 'إعادة النهائي ↻',
            onAction: () => { if (level < 30) api.goToLevel(level + 1); else resetStage(); }
          });
        }
      }
    }

    function render3D() {
      if (!glOk || !renderer || !scene || !camera) return;

      // Flickering Arena Torch Flames
      flameMeshes.forEach((fl, i) => {
        fl.scale.set(1, 0.85 + Math.sin(elapsed * 14 + i * 2) * 0.25, 1);
      });

      // Player Knight Position, Walk Bob, Sword Swing & Whirlwind Spin
      hero3D.root.position.set(heroX, 0, heroZ);
      hero3D.root.rotation.y = ultTime > 0 ? elapsed * 18 : heroRot;
      hero3D.body.position.y = Math.abs(Math.sin(elapsed * 12)) * (joy.active || keys.left || keys.right || keys.up || keys.down ? 0.14 : 0.03);
      hero3D.swordPivot.rotation.y = -0.5 + swingAnim * 1.65;
      hero3D.spinRing.material.opacity = ultTime > 0 ? 0.72 : 0;
      if (ultTime > 0) hero3D.spinRing.rotation.z = elapsed * 14;

      // Sync Enemies
      let gi = 0, ai = 0;
      pools.goblins.forEach(m => { m.visible = false; });
      pools.archers.forEach(m => { m.visible = false; });
      if (pools.boss) pools.boss.visible = false;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        const rot = Math.atan2(heroX - e.x, heroZ - e.z);
        if (e.kind === 'boss' && pools.boss) {
          pools.boss.visible = true;
          pools.boss.position.set(e.x, Math.abs(Math.sin(e.bob)) * 0.18, e.z);
          pools.boss.rotation.y = rot;
        } else if (e.kind === 'archer' && ai < pools.archers.length) {
          const m = pools.archers[ai++];
          m.visible = true; m.position.set(e.x, Math.abs(Math.sin(e.bob)) * 0.12, e.z); m.rotation.y = rot;
        } else if (gi < pools.goblins.length) {
          const m = pools.goblins[gi++];
          m.visible = true; m.position.set(e.x, Math.abs(Math.sin(e.bob)) * 0.16, e.z); m.rotation.y = rot;
        }
      }

      // Sync Projectiles, Orbs & Orbit Blades
      pools.pShots.forEach((m, i) => {
        const s = pShots[i]; m.visible = Boolean(s);
        if (s) { m.position.set(s.x, 0.95, s.z); m.rotation.y = s.rot; }
      });
      pools.eShots.forEach((m, i) => {
        const s = eShots[i]; m.visible = Boolean(s);
        if (s) m.position.set(s.x, 0.95, s.z);
      });
      pools.orbs.forEach((m, i) => {
        const o = orbs[i]; m.visible = Boolean(o);
        if (o) { m.position.set(o.x, 0.65 + Math.sin(elapsed * 5 + i) * 0.16, o.z); m.rotation.y = elapsed * 3.5; }
      });
      pools.orbitBlades.forEach((m, i) => {
        m.visible = i < mods.orbit;
        if (i < mods.orbit) {
          const ang = elapsed * 4.2 + (i / mods.orbit) * Math.PI * 2;
          m.position.set(heroX + Math.cos(ang) * 2.6, 1.0, heroZ + Math.sin(ang) * 2.6);
          m.rotation.y = -ang;
        }
      });

      // Smooth Dynamic 3D Camera Following Hero
      camera.position.set(heroX * 0.55, 18.5, heroZ * 0.55 + 15.5);
      camera.lookAt(heroX * 0.45, 0.5, heroZ * 0.45 - 1.0);
      renderer.render(scene, camera);
    }

    function renderHUD() {
      ctx.clearRect(0, 0, W, H);
      fx.beginShake(ctx);
      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // Top-Left: Hero HP
      Draw.hudPill(ctx, 10, 10, 130, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.fillStyle = '#fecdd3';
      ctx.font = '800 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`❤️ ${hp}/${maxHp}`, 18, 26);
      Draw.hudBar(ctx, 18, 33, 114, 7, hp / Math.max(1, maxHp), '#ef4444', '#4ade80');

      // Top-Right: Wave & Remaining Enemies
      Draw.hudPill(ctx, W - 136, 10, 126, 38);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'right';
      ctx.fillText(`⚔️ موجة ${wave}/${totalWaves} · ${enemies.length}`, W - 18, 26);
      Draw.hudBar(ctx, W - 126, 33, 108, 7, wave / totalWaves, '#f59e0b', '#fbbf24');

      // Boss HP Bar
      const bossObj = enemies.find(e => e.kind === 'boss');
      if (bossObj) {
        Draw.hudPill(ctx, W * 0.5 - 108, 56, 216, 32);
        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'center';
        ctx.fillText('👑 زعيم الساحة', W * 0.5, 70);
        Draw.hudBar(ctx, W * 0.5 - 96, 76, 192, 7, Math.max(0, bossObj.hp / bossObj.maxHp), '#ef4444', '#fbbf24');
      }

      // Virtual Touch Joystick Visual Indicator while dragging
      if (joy.active) {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 44, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(56,189,248,0.65)';
        ctx.beginPath(); ctx.arc(joy.cx, joy.cy, 19, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    function loop(ts) {
      if (destroyed || paused) { rafId = null; return; }
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      if (!pickingSkill) update(dt);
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

    resetStage();
    render3D();
    renderHUD();
    startLoop();

    return {
      pause() { paused = true; if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; } },
      resume() { if (!paused) return; paused = false; startLoop(); },
      restart() { resetStage(); paused = false; startLoop(); },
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
