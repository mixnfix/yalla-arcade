/* =====================================================================
 * تنين السماء 3D — True Three.js WebGL AAA 3D Dragon Flight & Fireball Action
 * Sculpted Flapping 3D Dragon · Golden Sky Rings · Firebreath · Dragon Nova
 * 3 Floating Worlds · 30 Handcrafted Missions · Giant Sky Fortress Bosses
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const WORLDS = [
    {
      name: 'جزر السحاب',
      skyTop: '#0ea5e9', skyMid: '#7dd3fc', skyBot: '#fef08a',
      fogHex: 0x67b8e8, sunHex: 0xfff3c4, hemiSky: 0xdbeafe, hemiGnd: 0x15803d,
      islandTop: 0x22c55e, islandRock: 0x78716c, enemyHex: 0xe11d48, bossHex: 0x7c3aed,
      accent: '#fbbf24'
    },
    {
      name: 'وادي البراكين',
      skyTop: '#2a0808', skyMid: '#7c2d12', skyBot: '#fb923c',
      fogHex: 0x5c1f0e, sunHex: 0xffb76b, hemiSky: 0xfdba74, hemiGnd: 0x450a0a,
      islandTop: 0x44403c, islandRock: 0x1c1917, enemyHex: 0xf97316, bossHex: 0x991b1b,
      accent: '#fb923c'
    },
    {
      name: 'قمم الشفق',
      skyTop: '#090d24', skyMid: '#312e81', skyBot: '#a855f7',
      fogHex: 0x241d52, sunHex: 0xc4b5fd, hemiSky: 0xa5f3fc, hemiGnd: 0x1e1b4b,
      islandTop: 0x38bdf8, islandRock: 0x334155, enemyHex: 0xec4899, bossHex: 0x0284c7,
      accent: '#38bdf8'
    }
  ];

  const STAGE_NAMES = [
    'رحلة الفجر', 'حلقات الغيم', 'جسر الشلالات', 'سرب التنانين', 'حصن السحاب العملاق',
    'أبراج الرياح', 'وادي النسور', 'ممر الذهب', 'عاصفة الصيف', 'ملك جزر السحاب',
    'بوابة اللهب', 'قمة الحمم', 'أعمدة الجمر', 'سرب البركان', 'تنين الصهارة العملاق',
    'نهر النار', 'صخور الرعد', 'كمين الدخان', 'قلب البركان', 'سيد وادي البراكين',
    'أفق الشفق', 'جزر الكريستال', 'نجوم الشمال', 'بوابة الأثير', 'قلعة الشفق العظمى',
    'تيار النيزك', 'أجنحة البرق', 'حرس السماء', 'الاختبار الملكي', 'أسطورة تنين السماء'
  ];

  function makeSkyTexture(THREE, wInfo) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, wInfo.skyTop);
    grad.addColorStop(0.55, wInfo.skyMid);
    grad.addColorStop(1, wInfo.skyBot);
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);

    // Sun glow
    const sun = g.createRadialGradient(256, 132, 6, 256, 132, 95);
    sun.addColorStop(0, 'rgba(255,255,230,0.92)');
    sun.addColorStop(0.35, 'rgba(253,224,71,0.38)');
    sun.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, 512, 256);

    // Volumetric clouds
    g.fillStyle = 'rgba(255,255,255,0.22)';
    for (let i = 0; i < 18; i++) {
      const cx = (i * 83) % 512;
      const cy = 92 + (i * 31) % 90;
      g.beginPath();
      g.ellipse(cx, cy, 38 + (i % 4) * 14, 12 + (i % 3) * 5, 0, 0, Math.PI * 2);
      g.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function buildDragon3D(THREE) {
    const root = new THREE.Group();
    const scaleMat = new THREE.MeshStandardMaterial({ color: 0x10b981, metalness: 0.42, roughness: 0.30 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.35, roughness: 0.38 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.20 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x92400e, emissiveIntensity: 0.25, roughness: 0.42, side: THREE.DoubleSide });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });

    // Sculpted Torso + Armored Chest
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 2.2, 10), scaleMat);
    body.rotation.x = Math.PI / 2;
    root.add(body);

    const armor = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.48, 0.72, 10), goldMat);
    armor.rotation.x = Math.PI / 2;
    armor.position.z = -0.35;
    root.add(armor);

    // Neck & Snout
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.9, 8), scaleMat);
    neck.rotation.x = Math.PI * 0.38;
    neck.position.set(0, 0.34, -1.25);
    root.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.95), scaleMat);
    head.position.set(0, 0.54, -1.78);
    root.add(head);

    // Golden Horns & Glowing Eyes
    [-0.24, 0.24].forEach(sx => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 6), goldMat);
      horn.position.set(sx, 0.88, -1.48);
      horn.rotation.x = -0.6;
      horn.rotation.z = sx > 0 ? -0.25 : 0.25;
      root.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), glowMat);
      eye.position.set(sx * 1.15, 0.62, -2.02);
      root.add(eye);
    });

    // Articulated Tail + Golden Tail Tip
    const tail = new THREE.Group();
    tail.position.set(0, -0.05, 1.1);
    const t1 = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.7, 8), scaleMat);
    t1.rotation.x = Math.PI / 2;
    t1.position.z = 0.8;
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), goldMat);
    tip.position.z = 1.65;
    tail.add(t1, tip);
    root.add(tail);

    // Flapping Wings (Left & Right Pivots)
    function makeWing(dir) {
      const piv = new THREE.Group();
      piv.position.set(dir * 0.42, 0.22, -0.2);
      const spar = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.11, 0.16), scaleMat);
      spar.position.set(dir * 1.15, 0.05, -0.15);
      const membrane = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.04, 1.32), wingMat);
      membrane.position.set(dir * 1.12, 0, 0.42);
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 5), goldMat);
      claw.rotation.x = -Math.PI / 2;
      claw.position.set(dir * 2.25, 0.08, -0.34);
      piv.add(spar, membrane, claw);
      return piv;
    }
    const leftWing = makeWing(-1);
    const rightWing = makeWing(1);
    root.add(leftWing, rightWing);

    // Belly Flame Core
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), bellyMat);
    core.position.set(0, -0.25, -0.5);
    root.add(core);

    root.userData = { leftWing, rightWing, tail };
    return root;
  }

  function buildWyvern3D(THREE, hex) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: hex, metalness: 0.45, roughness: 0.32 });
    const glow = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.8, 7), mat);
    body.rotation.x = Math.PI / 2;
    const wings = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.09, 0.85), mat);
    wings.position.z = 0.1;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), glow);
    eye.position.set(0, 0.15, 0.72);
    g.add(body, wings, eye);
    g.userData = { wings };
    return g;
  }

  function buildSkyBoss3D(THREE, hex) {
    const g = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: hex, metalness: 0.65, roughness: 0.25 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.88, roughness: 0.18 });
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.0 });

    const fortress = new THREE.Mesh(new THREE.OctahedronGeometry(2.7, 1), hullMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.34, 10, 28), goldMat);
    ring.rotation.x = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 12), coreMat);
    core.position.z = 2.0;

    [-3.1, 3.1].forEach(sx => {
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.68, 2.2, 8), goldMat);
      turret.position.set(sx, 0.2, 0.4);
      g.add(turret);
    });
    g.add(fortress, ring, core);
    g.userData = { ring, core };
    return g;
  }

  registerGame('dragon-flight-3d', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const stageName = STAGE_NAMES[level - 1] || `رحلة ${level}`;

    const stage = makeCanvasStage(container, 410, 0.58, 465);
    const { W, H, wrap, frame, canvas: hudCanvas, ctx, overlay } = stage;
    const fx = createFX();
    hudCanvas.style.position = 'relative';
    hudCanvas.style.zIndex = '2';

    // Tactile LTR Action Buttons (NEVER rebuilt during play)
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[410px] grid grid-cols-2 gap-2.5 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-act="dash" class="btn-tactile relative overflow-hidden py-3.5 rounded-2xl bg-slate-800/90 active:bg-emerald-600 border border-emerald-400/40 text-white font-black text-sm flex items-center justify-center gap-1.5">
        <span data-dash-fill class="absolute inset-y-0 left-0 bg-emerald-400/20 pointer-events-none" style="width:100%"></span>
        <span class="relative z-10">🪽</span><span class="relative z-10">اندفاع الجناح</span>
      </button>
      <button type="button" dir="ltr" data-act="nova" class="btn-tactile relative overflow-hidden py-3.5 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-sm flex items-center justify-center gap-1.5">
        <span data-nova-fill class="absolute inset-y-0 left-0 bg-white/25 pointer-events-none" style="width:100%"></span>
        <span class="relative z-10">🔥</span><span class="relative z-10" data-nova-lbl>زئير اللهب</span>
      </button>
    `;
    wrap.appendChild(controls);
    const btnDash = controls.querySelector('[data-act="dash"]');
    const btnNova = controls.querySelector('[data-act="nova"]');
    const dashFillEl = controls.querySelector('[data-dash-fill]');
    const novaFillEl = controls.querySelector('[data-nova-fill]');
    const novaLblEl = controls.querySelector('[data-nova-lbl]');

    // Three.js WebGL 3D Setup
    const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : null;
    let renderer = null, scene = null, camera = null, glCanvas = null, glOk = false;
    let dragon3D = null, boss3D = null;
    const pools = { rings: [], enemies: [], shots: [], eShots: [], islands: [] };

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
        scene.background = makeSkyTexture(THREE, W_INFO);
        scene.fog = new THREE.FogExp2(W_INFO.fogHex, 0.011);

        camera = new THREE.PerspectiveCamera(56, W / H, 0.4, 220);
        camera.position.set(0, 3.8, 10.5);
        camera.lookAt(0, 1.0, -25);

        scene.add(new THREE.HemisphereLight(W_INFO.hemiSky, W_INFO.hemiGnd, 1.15));
        const sun = new THREE.DirectionalLight(W_INFO.sunHex, 1.6);
        sun.position.set(16, 28, 12);
        scene.add(sun);

        dragon3D = buildDragon3D(THREE);
        scene.add(dragon3D);

        // Floating Scenic Sky Islands Pool
        const topMat = new THREE.MeshStandardMaterial({ color: W_INFO.islandTop, roughness: 0.75 });
        const rockMat = new THREE.MeshStandardMaterial({ color: W_INFO.islandRock, roughness: 0.85 });
        for (let i = 0; i < 12; i++) {
          const isl = new THREE.Group();
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 2.8, 0.8, 8), topMat);
          const base = new THREE.Mesh(new THREE.ConeGeometry(2.8, 4.4, 7), rockMat);
          base.rotation.x = Math.PI;
          base.position.y = -2.5;
          isl.add(cap, base);
          const side = i % 2 === 0 ? -1 : 1;
          isl.position.set(side * (13 + (i % 3) * 5), -6 + (i % 4) * 3.8, -14 - i * 16);
          const sc = 0.8 + (i % 3) * 0.45;
          isl.scale.set(sc, sc, sc);
          scene.add(isl);
          pools.islands.push(isl);
        }

        // Golden Sky Rings Pool
        const ringGeo = new THREE.TorusGeometry(1.75, 0.18, 10, 26);
        const ringMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.75, metalness: 0.9, roughness: 0.15 });
        for (let i = 0; i < 10; i++) {
          const m = new THREE.Mesh(ringGeo, ringMat);
          m.visible = false;
          scene.add(m);
          pools.rings.push(m);
        }

        // Enemy Wyverns Pool
        for (let i = 0; i < 14; i++) {
          const m = buildWyvern3D(THREE, W_INFO.enemyHex);
          m.visible = false;
          scene.add(m);
          pools.enemies.push(m);
        }

        // Player Fireballs Pool
        const fGeo = new THREE.SphereGeometry(0.38, 10, 8);
        const fMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
        for (let i = 0; i < 24; i++) {
          const m = new THREE.Mesh(fGeo, fMat);
          m.visible = false;
          scene.add(m);
          pools.shots.push(m);
        }

        // Enemy Energy Orbs Pool
        const eGeo = new THREE.SphereGeometry(0.36, 8, 8);
        const eMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
        for (let i = 0; i < 20; i++) {
          const m = new THREE.Mesh(eGeo, eMat);
          m.visible = false;
          scene.add(m);
          pools.eShots.push(m);
        }

        boss3D = buildSkyBoss3D(THREE, W_INFO.bossHex);
        boss3D.visible = false;
        scene.add(boss3D);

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
    const targetDist = 850 + level * 70;
    const maxHp = 5;
    let hp = maxHp;
    let score = 0;
    let dist = 0;
    let ringsPassed = 0;
    let combo = 0;
    let elapsed = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let rafId = null;
    let lastTs = 0;

    const pxBounds = 6.2;
    const pyMin = -2.4, pyMax = 4.2;
    const player = { x: 0, y: 1.0, tx: 0, ty: 1.0, vx: 0, vy: 0, invuln: 0, dashCd: 0, dashDur: 0, novaCharge: 55, fireCd: 0 };
    const keys = {};
    let pointerActive = false;
    let lastPtrX = 0, lastPtrY = 0;

    let skyRings = [];
    let enemies = [];
    let shots = [];
    let eShots = [];
    let boss = null;
    let ringSpawnT = 0.8;
    let enemySpawnT = 1.2;

    function resetMission() {
      hp = maxHp;
      score = 0;
      dist = 0;
      ringsPassed = 0;
      combo = 0;
      elapsed = 0;
      ended = false;
      player.x = 0; player.y = 1.0; player.tx = 0; player.ty = 1.0;
      player.vx = 0; player.vy = 0;
      player.invuln = 1.0; player.dashCd = 0; player.dashDur = 0;
      player.novaCharge = 55; player.fireCd = 0;
      skyRings = [];
      enemies = [];
      shots = [];
      eShots = [];
      boss = null;
      ringSpawnT = 0.6;
      enemySpawnT = 1.1;
      fx.clear();
      overlay.hide();
      api.onScore(0);
      api.onGoal(
        isBossLevel
          ? `${W_INFO.name} · ${stageName} — اسحب للطيران ودمّر حصن السماء العملاق!`
          : `${W_INFO.name} · ${stageName} — حلّق عبر الحلقات الذهبية وأحرق الأعداء!`
      );
      updateButtonsUI();
    }

    function updateButtonsUI() {
      const dashPct = player.dashCd <= 0 ? 100 : Math.round((1 - player.dashCd / 3.2) * 100);
      dashFillEl.style.width = `${Phys.clamp(dashPct, 0, 100)}%`;
      const novaPct = Math.round(Phys.clamp(player.novaCharge, 0, 100));
      novaFillEl.style.width = `${novaPct}%`;
      novaLblEl.textContent = novaPct >= 100 ? 'زئير اللهب جاهز!' : `زئير اللهب ${novaPct}%`;
      btnNova.style.opacity = novaPct >= 100 ? '1' : '0.78';
    }

    function project2D(wx, wy, wz) {
      const dz = Math.max(2, 10.5 - wz);
      const scale = (W * 0.72) / dz;
      return {
        x: W * 0.5 + (wx - player.x * 0.25) * scale,
        y: H * 0.54 - (wy - 1.2) * scale,
        s: scale
      };
    }

    function triggerDash() {
      if (ended || paused || player.dashCd > 0) return;
      player.dashCd = 3.2;
      player.dashDur = 0.65;
      player.invuln = Math.max(player.invuln, 0.85);
      SFX.swoosh();
      haptic(14);
      fx.ring(W * 0.5, H * 0.68, '#34d399', 82);
      fx.popup(W * 0.5, H * 0.56, 'اندفاع الجناح! 🪽', '#6ee7b7', 16);
    }

    function triggerNova() {
      if (ended || paused || player.novaCharge < 100) return;
      player.novaCharge = 0;
      SFX.explode();
      haptic(28);
      fx.flash(0.42);
      fx.shake(14);
      fx.ring(W * 0.5, H * 0.5, '#fb923c', 180);
      fx.popup(W * 0.5, H * 0.42, '🔥 زئير اللهب الأسطوري!', '#fde047', 19);

      // Clear all enemy shots & burn all visible enemies + big damage to boss
      eShots.length = 0;
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        const p = project2D(e.x, e.y, e.z);
        fx.burst(p.x, p.y, '#fb923c', 16, 180, 120);
        score += 45;
        enemies.splice(i, 1);
      }
      if (boss) {
        boss.hp -= 12 + level * 0.6;
        fx.burst(W * 0.5, H * 0.34, '#fde047', 26, 220, 100);
        if (boss.hp <= 0) defeatBoss();
      }
      api.onScore(Math.round(score));
    }

    function defeatBoss() {
      if (!boss) return;
      boss = null;
      score += 450 + level * 20;
      SFX.explode();
      fx.flash(0.5);
      fx.shake(18);
      fx.burst(W * 0.5, H * 0.35, '#fbbf24', 36, 240, 120);
      api.onScore(Math.round(score));
      finishWin();
    }

    function finishWin() {
      if (ended) return;
      ended = true;
      const finalScore = Math.round(score + hp * 40 + ringsPassed * 15);
      const stars = hp >= 4 ? 3 : hp >= 2 ? 2 : 1;
      api.onScore(finalScore);
      api.onLevelComplete(level, finalScore, stars);
      SFX.win();
      haptic(25);
      overlay.show({
        title: isBossLevel ? 'انتصار أسطوري على الزعيم!' : `اكتمل المستوى ${level}!`,
        subtitle: `${W_INFO.name} · ${stageName} · حلقات ذهبية: ${ringsPassed}`,
        scoreText: `السكور: ${finalScore}`,
        stars,
        buttonText: level < 30 ? `المستوى ${level + 1} ◀` : 'إعادة الرحلة',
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
        icon: '🐉',
        title: 'سقط التنين في العاصفة!',
        subtitle: 'استخدم اندفاع الجناح وزئير اللهب لتفادي النيران وسحق الأعداء.',
        scoreText: `السكور: ${finalScore}`,
        isNewBest: isNew,
        buttonText: 'إعادة المحاولة',
        onAction: () => restart(),
        secondaryText: 'المستويات',
        onSecondary: () => api.openLevelPicker()
      });
    }

    function damagePlayer() {
      if (player.invuln > 0 || ended) return;
      hp = Math.max(0, hp - 1);
      combo = 0;
      player.invuln = 1.25;
      SFX.hit();
      haptic(18);
      fx.shake(11);
      fx.flash(0.24);
      fx.burst(W * 0.5, H * 0.72, '#fb7185', 14, 150, 160);
      if (hp <= 0) finishLose();
    }

    // Input Handlers
    function onPtrDown(e) {
      if (ended || paused) return;
      pointerActive = true;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
    }
    function onPtrMove(e) {
      if (!pointerActive || ended || paused) return;
      const dx = (e.clientX - lastPtrX) * 0.042;
      const dy = -(e.clientY - lastPtrY) * 0.036;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      player.tx = Phys.clamp(player.tx + dx, -pxBounds, pxBounds);
      player.ty = Phys.clamp(player.ty + dy, pyMin, pyMax);
    }
    function onPtrUp() { pointerActive = false; }

    function onKeyDown(e) {
      keys[e.code] = true;
      if (e.code === 'Space' || e.code === 'ShiftLeft') { e.preventDefault(); triggerDash(); }
      if (e.code === 'KeyE' || e.code === 'Enter') triggerNova();
    }
    function onKeyUp(e) { keys[e.code] = false; }

    hudCanvas.addEventListener('pointerdown', onPtrDown);
    window.addEventListener('pointermove', onPtrMove);
    window.addEventListener('pointerup', onPtrUp);
    window.addEventListener('pointercancel', onPtrUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    btnDash.addEventListener('click', triggerDash);
    btnNova.addEventListener('click', triggerNova);

    function update(dt) {
      if (ended) return;
      if (fx.consumeFreeze(dt)) return;
      elapsed += dt;
      fx.update(dt);

      // Keyboard steering
      const kSpd = 11.5;
      if (keys.ArrowLeft || keys.KeyA) player.tx = Phys.clamp(player.tx - kSpd * dt, -pxBounds, pxBounds);
      if (keys.ArrowRight || keys.KeyD) player.tx = Phys.clamp(player.tx + kSpd * dt, -pxBounds, pxBounds);
      if (keys.ArrowUp || keys.KeyW) player.ty = Phys.clamp(player.ty + kSpd * 0.85 * dt, pyMin, pyMax);
      if (keys.ArrowDown || keys.KeyS) player.ty = Phys.clamp(player.ty - kSpd * 0.85 * dt, pyMin, pyMax);

      const prevX = player.x, prevY = player.y;
      player.x = Phys.lerp(player.x, player.tx, Math.min(1, dt * 11));
      player.y = Phys.lerp(player.y, player.ty, Math.min(1, dt * 11));
      player.vx = (player.x - prevX) / Math.max(0.001, dt);
      player.vy = (player.y - prevY) / Math.max(0.001, dt);

      if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
      if (player.dashCd > 0) player.dashCd = Math.max(0, player.dashCd - dt);
      if (player.dashDur > 0) player.dashDur = Math.max(0, player.dashDur - dt);

      const flySpeed = (44 + level * 1.1) * (player.dashDur > 0 ? 1.85 : 1.0);
      if (!boss) {
        dist += flySpeed * dt;
        score += flySpeed * dt * 0.14;
      }

      // Check progress -> Spawn Boss or Win
      if (!boss && dist >= targetDist) {
        if (isBossLevel) {
          const maxBhp = 30 + level * 3.2;
          boss = { x: 0, y: 2.0, z: -48, hp: maxBhp, maxHp: maxBhp, t: 0, fireT: 1.0 };
          SFX.launch();
          fx.shake(10);
          fx.popup(W * 0.5, H * 0.34, '👑 حصن السماء العملاق!', '#fbbf24', 18);
        } else {
          finishWin();
          return;
        }
      }

      // Scroll Scenic Floating Islands
      if (glOk) {
        for (const isl of pools.islands) {
          isl.position.z += flySpeed * 0.65 * dt;
          if (isl.position.z > 14) {
            isl.position.z -= 192;
            isl.position.y = -6 + Math.random() * 11;
          }
        }
      }

      // Auto-Fire Dragon Fireballs
      player.fireCd -= dt;
      if (player.fireCd <= 0) {
        player.fireCd = player.dashDur > 0 ? 0.12 : 0.22;
        if (shots.length < 22) {
          // Mild auto-assist toward nearest forward target
          let aimX = 0, aimY = 0;
          let target = boss;
          if (!target) {
            let bestZ = -999;
            for (const e of enemies) {
              if (e.z < -4 && e.z > -62 && e.z > bestZ) { bestZ = e.z; target = e; }
            }
          }
          if (target) {
            const dz = Math.max(8, -target.z);
            aimX = Phys.clamp((target.x - player.x) / (dz / 75), -18, 18);
            aimY = Phys.clamp((target.y - player.y) / (dz / 75), -14, 14);
          }
          shots.push({ x: player.x, y: player.y + 0.35, z: -2.2, vx: aimX, vy: aimY, vz: -78 });
          SFX.laser();
        }
      }

      // Spawn Golden Sky Rings
      ringSpawnT -= dt;
      if (ringSpawnT <= 0 && !boss) {
        ringSpawnT = Math.max(1.25, 2.2 - level * 0.025);
        if (skyRings.length < 9) {
          skyRings.push({
            x: (Math.random() - 0.5) * 9.5,
            y: -0.6 + Math.random() * 3.8,
            z: -105,
            passed: false
          });
        }
      }

      // Spawn Enemy Wyverns
      enemySpawnT -= dt;
      if (enemySpawnT <= 0) {
        enemySpawnT = boss ? 2.4 : Math.max(0.65, 1.65 - level * 0.028);
        if (enemies.length < 12) {
          const ehp = 1 + (level >= 12 ? 1 : 0) + (level >= 22 ? 1 : 0);
          enemies.push({
            x: (Math.random() - 0.5) * 10.5,
            y: -0.5 + Math.random() * 4.0,
            z: -110,
            vx: (Math.random() - 0.5) * (2.6 + level * 0.09),
            hp: ehp,
            fireT: 1.1 + Math.random() * 1.1,
            phase: Math.random() * 6.28
          });
        }
      }

      // Update Sky Rings
      for (let i = skyRings.length - 1; i >= 0; i--) {
        const r = skyRings[i];
        r.z += flySpeed * dt;
        if (!r.passed && r.z > -2.0 && r.z < 2.2) {
          const d = Math.hypot(r.x - player.x, r.y - player.y);
          if (d < 2.35) {
            r.passed = true;
            ringsPassed++;
            combo++;
            const pts = 50 + Math.min(combo, 6) * 15;
            score += pts;
            player.novaCharge = Math.min(100, player.novaCharge + 18);
            SFX.combo(combo);
            haptic(10);
            const p = project2D(r.x, r.y, 0);
            fx.ring(p.x, p.y, '#fbbf24', 58);
            fx.popup(p.x, p.y - 16, `+${pts} حلقة ذهبية!`, '#fde047', 14);
          }
        }
        if (r.z > 10) skyRings.splice(i, 1);
      }

      // Update Player Fireballs
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        let hit = false;

        for (let j = enemies.length - 1; j >= 0; j--) {
          const e = enemies[j];
          if (Math.abs(s.z - e.z) < 2.8 && Math.hypot(s.x - e.x, s.y - e.y) < 1.85) {
            e.hp--;
            hit = true;
            const p = project2D(e.x, e.y, e.z);
            fx.burst(p.x, p.y, '#fb923c', 12, 140, 120);
            if (e.hp <= 0) {
              SFX.explode();
              score += 60;
              player.novaCharge = Math.min(100, player.novaCharge + 10);
              fx.popup(p.x, p.y - 10, '+60', '#fde047', 13);
              enemies.splice(j, 1);
            } else {
              SFX.hit();
            }
            break;
          }
        }

        if (!hit && boss && Math.abs(s.z - boss.z) < 4.5 && Math.hypot(s.x - boss.x, s.y - boss.y) < 3.6) {
          boss.hp--;
          hit = true;
          score += 15;
          player.novaCharge = Math.min(100, player.novaCharge + 3.5);
          SFX.wood();
          const p = project2D(boss.x, boss.y, boss.z);
          fx.burst(p.x, p.y, '#38bdf8', 8, 120, 80);
          if (boss.hp <= 0) defeatBoss();
        }

        if (hit || s.z < -120) shots.splice(i, 1);
      }

      // Update Enemies
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.phase += dt * 4.5;
        e.z += (flySpeed * 0.72) * dt;
        e.x = Phys.clamp(e.x + e.vx * dt, -pxBounds, pxBounds);
        if (Math.abs(e.x) >= pxBounds - 0.1) e.vx *= -1;

        e.fireT -= dt;
        if (e.fireT <= 0 && e.z < -18 && e.z > -85 && eShots.length < 18) {
          e.fireT = Math.max(1.2, 2.3 - level * 0.03);
          const dz = Math.max(8, -e.z);
          const spd = 34 + level * 0.55;
          eShots.push({
            x: e.x, y: e.y, z: e.z + 1.2,
            vx: (player.x - e.x) / (dz / spd),
            vy: (player.y - e.y) / (dz / spd),
            vz: spd
          });
        }

        if (e.z > -1.8 && e.z < 2.2 && Math.hypot(e.x - player.x, e.y - player.y) < 1.65) {
          if (player.dashDur > 0) {
            score += 75;
            SFX.explode();
            const p = project2D(e.x, e.y, 0);
            fx.burst(p.x, p.y, '#34d399', 16, 170, 120);
            enemies.splice(i, 1);
            continue;
          } else {
            damagePlayer();
            enemies.splice(i, 1);
            continue;
          }
        }
        if (e.z > 10) enemies.splice(i, 1);
      }

      // Update Boss
      if (boss) {
        boss.t += dt;
        boss.z = Phys.lerp(boss.z, -30, dt * 1.4);
        boss.x = Math.sin(boss.t * (0.95 + worldIdx * 0.25)) * 4.8;
        boss.y = 1.6 + Math.cos(boss.t * 1.3) * 1.5;
        boss.fireT -= dt;
        if (boss.fireT <= 0) {
          boss.fireT = Math.max(0.75, 1.45 - worldIdx * 0.18);
          const fan = [-2.2, 0, 2.2];
          for (const off of fan) {
            if (eShots.length < 20) {
              eShots.push({
                x: boss.x + off * 0.6, y: boss.y, z: boss.z + 2.5,
                vx: (player.x - boss.x) * 0.65 + off * 1.1,
                vy: (player.y - boss.y) * 0.65,
                vz: 36 + level * 0.4
              });
            }
          }
          SFX.launch();
        }
      }

      // Update Enemy Orbs
      for (let i = eShots.length - 1; i >= 0; i--) {
        const b = eShots[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        if (b.z > -1.4 && b.z < 1.8 && Math.hypot(b.x - player.x, b.y - player.y) < 1.25) {
          damagePlayer();
          eShots.splice(i, 1);
          continue;
        }
        if (b.z > 10) eShots.splice(i, 1);
      }

      api.onScore(Math.round(score));
      updateButtonsUI();
    }

    function render3D() {
      if (!glOk || !renderer || !scene || !camera) return;

      // Animate Dragon3D
      dragon3D.position.set(player.x, player.y, 0);
      dragon3D.rotation.z = Phys.clamp(-player.vx * 0.06, -0.58, 0.58) + (player.dashDur > 0 ? elapsed * 14 : 0);
      dragon3D.rotation.x = Phys.clamp(player.vy * 0.04, -0.32, 0.32);
      const flap = Math.sin(elapsed * (player.dashDur > 0 ? 18 : 9.5)) * 0.65;
      dragon3D.userData.leftWing.rotation.z = flap;
      dragon3D.userData.rightWing.rotation.z = -flap;
      dragon3D.userData.tail.rotation.y = Math.sin(elapsed * 7) * 0.25;
      dragon3D.visible = player.invuln <= 0 || Math.floor(elapsed * 16) % 2 === 0;

      // Follow camera smoothly
      camera.position.x = Phys.lerp(camera.position.x, player.x * 0.42, 0.14);
      camera.position.y = Phys.lerp(camera.position.y, 3.2 + player.y * 0.45, 0.14);
      camera.lookAt(player.x * 0.35, player.y * 0.55 + 0.5, -28);

      // Sync pools
      for (let i = 0; i < pools.rings.length; i++) {
        const m = pools.rings[i];
        const r = skyRings[i];
        if (r) {
          m.visible = true;
          m.position.set(r.x, r.y, r.z);
          m.rotation.z = elapsed * 2.2 + i;
          m.scale.setScalar(r.passed ? 1.25 : 1.0);
        } else m.visible = false;
      }

      for (let i = 0; i < pools.enemies.length; i++) {
        const m = pools.enemies[i];
        const e = enemies[i];
        if (e) {
          m.visible = true;
          m.position.set(e.x, e.y, e.z);
          m.rotation.z = Math.sin(e.phase) * 0.35;
        } else m.visible = false;
      }

      for (let i = 0; i < pools.shots.length; i++) {
        const m = pools.shots[i];
        const s = shots[i];
        if (s) { m.visible = true; m.position.set(s.x, s.y, s.z); }
        else m.visible = false;
      }

      for (let i = 0; i < pools.eShots.length; i++) {
        const m = pools.eShots[i];
        const b = eShots[i];
        if (b) { m.visible = true; m.position.set(b.x, b.y, b.z); }
        else m.visible = false;
      }

      if (boss) {
        boss3D.visible = true;
        boss3D.position.set(boss.x, boss.y, boss.z);
        boss3D.userData.ring.rotation.z = elapsed * 1.8;
        boss3D.userData.core.scale.setScalar(1 + Math.sin(elapsed * 8) * 0.14);
      } else {
        boss3D.visible = false;
      }

      renderer.render(scene, camera);
    }

    function renderFallback2D() {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, W_INFO.skyTop);
      g.addColorStop(0.55, W_INFO.skyMid);
      g.addColorStop(1, W_INFO.skyBot);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      Draw.godRays(ctx, W, H, elapsed, 'rgba(255,250,220,0.08)', 3);

      for (const r of skyRings) {
        const p = project2D(r.x, r.y, r.z);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = Math.max(2, p.s * 0.25);
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(6, p.s * 1.6), 0, Math.PI * 2); ctx.stroke();
      }
      for (const e of enemies) {
        const p = project2D(e.x, e.y, e.z);
        Draw.glossySphere(ctx, p.x, p.y, Math.max(7, p.s * 1.1), '#fda4af', '#e11d48', '#881337', false);
      }
      if (boss) {
        const p = project2D(boss.x, boss.y, boss.z);
        Draw.glossySphere(ctx, p.x, p.y, Math.max(18, p.s * 2.8), '#c4b5fd', '#7c3aed', '#2e1065', false);
      }
      for (const s of shots) {
        const p = project2D(s.x, s.y, s.z);
        Draw.glossySphere(ctx, p.x, p.y, Math.max(4, p.s * 0.45), '#fef08a', '#f97316', '#9a3412', false);
      }
      for (const b of eShots) {
        const p = project2D(b.x, b.y, b.z);
        Draw.glossySphere(ctx, p.x, p.y, Math.max(4, p.s * 0.45), '#fecdd3', '#f43f5e', '#881337', false);
      }
      const dp = project2D(player.x, player.y, 0);
      Draw.glossySphere(ctx, dp.x, dp.y, 20, '#6ee7b7', '#10b981', '#064e3b', true);
    }

    function renderHUD() {
      ctx.clearRect(0, 0, W, H);
      if (!glOk) renderFallback2D();

      fx.beginShake(ctx);
      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      // Top-Left: Dragon Hearts
      Draw.hudPill(ctx, 10, 10, 128, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '800 11px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fecdd3';
      ctx.fillText(`❤️ ${hp}/${maxHp} · 💍 ${ringsPassed}`, 18, 26);
      Draw.hudBar(ctx, 18, 33, 112, 7, hp / maxHp, '#ef4444', '#34d399');

      // Top-Right: Flight Distance Progress
      Draw.hudPill(ctx, W - 140, 10, 130, 38);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'right';
      const pct = Math.min(100, Math.round((dist / targetDist) * 100));
      ctx.fillText(boss ? '👑 معركة الزعيم' : `🐉 المسافة ${pct}%`, W - 18, 26);
      Draw.hudBar(ctx, W - 130, 33, 112, 7, dist / targetDist, '#38bdf8', '#fbbf24');

      // Boss HP Bar
      if (boss) {
        Draw.hudPill(ctx, W * 0.5 - 110, 56, 220, 32);
        ctx.fillStyle = '#fbbf24';
        ctx.textAlign = 'center';
        ctx.fillText('👑 حصن السماء العملاق', W * 0.5, 70);
        Draw.hudBar(ctx, W * 0.5 - 98, 76, 196, 7, Math.max(0, boss.hp / boss.maxHp), '#ef4444', '#fbbf24');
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
      resetMission();
      paused = false;
      startLoop();
    }

    resetMission();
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
