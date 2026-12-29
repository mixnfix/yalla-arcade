/* =====================================================================
 * كارتينج الأبطال 3D — True Three.js WebGL AAA 3D Arcade Kart Racing
 * Sculpted 3D Karts · Mystery Item Boxes (Turbo / Shield / Star Rocket) · Boost Pads
 * 3 Colorful Sky Worlds · 30 Tracks · Championship Rival Bosses Every 5th Level
 * ===================================================================== */
(function () {
  'use strict';
  const { registerGame, makeCanvasStage, SFX, haptic, Phys, Draw, createFX } = window.YallaStudio;

  const WORLDS = [
    {
      name: 'جزيرة الفواكه',
      skyTop: '#0284c7', skyBot: '#fef08a', fogHex: 0x7dd3fc,
      roadA: '#334155', roadB: '#475569', curbA: '#f59e0b', curbB: '#ffffff',
      sideHex: 0x22c55e, lightHex: 0xfff7d6, accent: '#fbbf24'
    },
    {
      name: 'مملكة الحلوى',
      skyTop: '#ec4899', skyBot: '#fbcfe8', fogHex: 0xf9a8d4,
      roadA: '#581c87', roadB: '#7e22ce', curbA: '#f472b6', curbB: '#fde047',
      sideHex: 0xf472b6, lightHex: 0xfce7f3, accent: '#f472b6'
    },
    {
      name: 'طريق قوس قزح',
      skyTop: '#090d24', skyBot: '#312e81', fogHex: 0x1e1b4b,
      roadA: '#1d4ed8', roadB: '#7c3aed', curbA: '#38bdf8', curbB: '#fbbf24',
      sideHex: 0x38bdf8, lightHex: 0xe0f2fe, accent: '#38bdf8'
    }
  ];

  const TRACK_NAMES = [
    'شاطئ الكارت', 'منعطف الأناناس', 'جسر النخيل', 'سباق الصناديق', 'بطل جزيرة الفواكه',
    'تلال المانجو', 'مضمار الموز', 'سباق الشلال', 'سرعة الجزيرة', 'كأس جزيرة الفواكه',
    'بوابة الكراميل', 'طريق الحلوى', 'قصر الدونات', 'سباق الفانيلا', 'أمير مملكة الحلوى',
    'جسر السكر', 'مضمار الفراولة', 'سرعة الكاندي', 'السباق الوردي', 'كأس مملكة الحلوى',
    'بداية القوس', 'أضواء النجوم', 'جسر الألوان', 'قفزة المجرة', 'زعيم قوس قزح',
    'منعطف البرق', 'سباق الشهب', 'الطريق الذهبي', 'السباق قبل الأخير', 'كأس كارتينج الأبطال'
  ];

  const ITEMS = [
    { id: 'turbo', icon: '🍄', name: 'توربو فائق!' },
    { id: 'shield', icon: '🛡️', name: 'درع الكارت!' },
    { id: 'star', icon: '⭐', name: 'صاروخ النجمة!' }
  ];

  function makeRoadTex(THREE, wInfo, rainbow) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const g = c.getContext('2d');
    if (rainbow) {
      const cols = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#38bdf8', '#a855f7'];
      const bw = 256 / cols.length;
      cols.forEach((col, idx) => { g.fillStyle = col; g.fillRect(idx * bw, 0, bw + 1, 512); });
      g.fillStyle = 'rgba(15,23,42,0.28)';
      g.fillRect(0, 0, 256, 512);
    } else {
      for (let y = 0; y < 512; y += 64) {
        g.fillStyle = (y / 64) % 2 === 0 ? wInfo.roadA : wInfo.roadB;
        g.fillRect(0, y, 256, 64);
      }
    }
    // Checkered Curbs
    for (let y = 0; y < 512; y += 32) {
      g.fillStyle = (y / 32) % 2 === 0 ? wInfo.curbA : wInfo.curbB;
      g.fillRect(0, y, 18, 32);
      g.fillRect(238, y, 18, 32);
    }
    // Center dashed lane dividers
    g.fillStyle = 'rgba(255,255,255,0.65)';
    for (let y = 12; y < 512; y += 64) {
      g.fillRect(88, y, 6, 32);
      g.fillRect(162, y, 6, 32);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 14);
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function buildKart3D(THREE, bodyHex, helmHex, scale = 1) {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, metalness: 0.55, roughness: 0.25 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.18 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 });
    const helmMat = new THREE.MeshStandardMaterial({ color: helmHex, metalness: 0.45, roughness: 0.22 });

    // Chassis + Nose
    const ch = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.42, 2.05), bodyMat);
    ch.position.y = 0.42;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.30, 0.62), trimMat);
    nose.position.set(0, 0.36, -1.18);
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.36), trimMat);
    spoiler.position.set(0, 0.92, 0.95);
    g.add(ch, nose, spoiler);

    // 4 Chunky Wheels
    [[-0.76, -0.68], [0.76, -0.68], [-0.80, 0.68], [0.80, 0.68]].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.28, 12), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.32, wz);
      g.add(w);
    });

    // Chibi Racer Helmet
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 10), helmMat);
    head.position.set(0, 1.12, 0.05);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.24), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
    visor.position.set(0, 1.12, -0.32);
    g.add(head, visor);

    // Twin Exhaust Flame
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.1, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    flame.rotation.x = Math.PI / 2;
    flame.position.set(0, 0.55, 1.55);
    flame.visible = false;
    g.add(flame);

    g.scale.setScalar(scale);
    g.userData = { flame };
    return g;
  }

  registerGame('sky-kart-3d', function (container, api, startLevel) {
    const level = Math.max(1, Math.min(30, startLevel || 1));
    const worldIdx = Math.min(2, Math.floor((level - 1) / 10));
    const W_INFO = WORLDS[worldIdx];
    const isBossLevel = level % 5 === 0;
    const trackName = TRACK_NAMES[level - 1] || `مضمار ${level}`;

    const stage = makeCanvasStage(container, 410, 0.56, 445);
    const { W, H, wrap, frame, canvas: hudCanvas, ctx, overlay } = stage;
    const fx = createFX();
    hudCanvas.style.position = 'relative';
    hudCanvas.style.zIndex = '2';

    // Strictly LTR Driving Controls Strip
    const controls = document.createElement('div');
    controls.dir = 'ltr';
    controls.className = 'w-full max-w-[410px] grid grid-cols-3 gap-2 select-none';
    controls.innerHTML = `
      <button type="button" dir="ltr" data-hold="left" class="btn-tactile py-3.5 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-sm">◀ يسار</button>
      <button type="button" dir="ltr" data-act="item" class="btn-tactile py-3.5 rounded-2xl bg-gradient-to-b from-amber-500 to-orange-600 border border-amber-300/45 text-white font-black text-xs flex items-center justify-center gap-1">
        <span data-item-lbl>🎁 صندوق</span>
      </button>
      <button type="button" dir="ltr" data-hold="right" class="btn-tactile py-3.5 rounded-2xl bg-slate-800/90 active:bg-sky-600 border border-white/15 text-white font-black text-sm">يمين ▶</button>
    `;
    wrap.appendChild(controls);
    const btnLeft = controls.querySelector('[data-hold="left"]');
    const btnRight = controls.querySelector('[data-hold="right"]');
    const btnItem = controls.querySelector('[data-act="item"]');
    const itemLbl = controls.querySelector('[data-item-lbl]');

    const THREE = (typeof window !== 'undefined' && window.THREE) ? window.THREE : null;
    let renderer = null, scene = null, camera = null, glCanvas = null, glOk = false;
    let roadTex = null, playerKart = null, shieldMesh = null;
    const pools = { rivals: [], boxes: [], coins: [], pads: [], pillars: [] };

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
        scene.background = new THREE.Color(W_INFO.fogHex);
        scene.fog = new THREE.FogExp2(W_INFO.fogHex, 0.0085);

        camera = new THREE.PerspectiveCamera(56, W / H, 0.4, 220);
        camera.position.set(0, 4.4, 8.2);
        camera.lookAt(0, 1.0, -24);

        scene.add(new THREE.HemisphereLight(W_INFO.lightHex, 0x1e293b, 1.2));
        const sun = new THREE.DirectionalLight(W_INFO.lightHex, 1.55);
        sun.position.set(16, 28, 12);
        scene.add(sun);

        // Elevated Sky Raceway
        roadTex = makeRoadTex(THREE, W_INFO, worldIdx === 2);
        const road = new THREE.Mesh(
          new THREE.PlaneGeometry(13.6, 220),
          new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.52, metalness: 0.14 })
        );
        road.rotation.x = -Math.PI / 2;
        road.position.z = -92;
        scene.add(road);

        // Scenic Roadside Arches/Pillars
        const pMat = new THREE.MeshStandardMaterial({ color: W_INFO.sideHex, roughness: 0.45 });
        for (let i = 0; i < 14; i++) {
          const side = i % 2 === 0 ? -1 : 1;
          const m = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.9, 4.2, 8), pMat);
          m.position.set(side * 8.4, 1.6, -i * 15);
          scene.add(m);
          pools.pillars.push(m);
        }

        playerKart = buildKart3D(THREE, 0xef4444, 0xdc2626, 1.0);
        scene.add(playerKart);

        shieldMesh = new THREE.Mesh(
          new THREE.SphereGeometry(1.7, 14, 10),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, wireframe: true })
        );
        shieldMesh.position.y = 0.85;
        shieldMesh.visible = false;
        playerKart.add(shieldMesh);

        const rivalColors = [0x22c55e, 0xa855f7, 0x0ea5e9, 0xf59e0b, 0xec4899, 0x14b8a6];
        for (let i = 0; i < 8; i++) {
          const k = buildKart3D(THREE, rivalColors[i % rivalColors.length], 0xfbbf24, i === 0 && isBossLevel ? 1.28 : 1.0);
          k.visible = false;
          scene.add(k);
          pools.rivals.push(k);
        }

        // Golden Mystery Item Cubes
        const bGeo = new THREE.BoxGeometry(1.15, 1.15, 1.15);
        const bMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.75, metalness: 0.85, roughness: 0.15 });
        for (let i = 0; i < 6; i++) {
          const m = new THREE.Mesh(bGeo, bMat);
          m.visible = false;
          scene.add(m);
          pools.boxes.push(m);
        }

        // Golden Coins
        const cGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.14, 12);
        const cMat = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 0.45, metalness: 0.9, roughness: 0.15 });
        for (let i = 0; i < 10; i++) {
          const m = new THREE.Mesh(cGeo, cMat);
          m.rotation.x = Math.PI / 2;
          m.visible = false;
          scene.add(m);
          pools.coins.push(m);
        }

        // Turbo Boost Pads
        const padGeo = new THREE.PlaneGeometry(2.1, 3.6);
        const padMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        for (let i = 0; i < 4; i++) {
          const m = new THREE.Mesh(padGeo, padMat);
          m.rotation.x = -Math.PI / 2;
          m.position.y = 0.05;
          m.visible = false;
          scene.add(m);
          pools.pads.push(m);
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

    const raceDist = 1800 + level * 115;
    const roadHalf = 5.4;

    let dist = 0;
    let speed = 55;
    let score = 0;
    let coinsGot = 0;
    let heldItem = ITEMS[0]; // Start with a Turbo Mushroom for instant joy!
    let boostDur = 0;
    let shieldDur = 0;
    let spinOut = 0;
    let elapsed = 0;
    let paused = false;
    let ended = false;
    let destroyed = false;
    let rafId = null;
    let lastTs = 0;

    const kart = { x: 0, vx: 0 };
    const hold = { left: false, right: false };
    const keys = {};
    let dragX = null;

    let rivals = [];
    let boxes = [];
    let coins = [];
    let pads = [];
    let spawnT = 0.7;

    function updateItemUI() {
      if (heldItem) {
        itemLbl.textContent = `${heldItem.icon} استخدام`;
        btnItem.style.opacity = '1';
      } else {
        itemLbl.textContent = '🎁 اجمع صندوق';
        btnItem.style.opacity = '0.68';
      }
    }

    function resetRace() {
      dist = 0;
      speed = 58;
      score = 0;
      coinsGot = 0;
      heldItem = ITEMS[0];
      boostDur = 0;
      shieldDur = 0;
      spinOut = 0;
      elapsed = 0;
      ended = false;
      kart.x = 0; kart.vx = 0;
      hold.left = false; hold.right = false;
      dragX = null;
      boxes = [];
      coins = [];
      pads = [];
      rivals = [];

      // Seed 5 competing AI karts across the race distance
      const rivalCount = 5;
      for (let i = 0; i < rivalCount; i++) {
        rivals.push({
          x: (i - 2) * 2.1,
          dist: 120 + i * (raceDist * 0.16),
          baseSpd: (62 + level * 0.82) * (0.94 + i * 0.03) + (i === 0 && isBossLevel ? 4.5 : 0),
          laneT: 1 + i * 0.6,
          targetX: (i - 2) * 2.0,
          stun: 0,
          boss: i === 0 && isBossLevel
        });
      }

      spawnT = 0.6;
      fx.clear();
      overlay.hide();
      api.onScore(0);
      api.onGoal(
        isBossLevel
          ? `${W_INFO.name} · ${trackName} — تجاوز البطل المتوّج واحتل المركز الأول!`
          : `${W_INFO.name} · ${trackName} — اجمع الصناديق الذهبية وتفوّق في السباق!`
      );
      updateItemUI();
    }

    function useItem() {
      if (ended || paused || !heldItem) return;
      const it = heldItem;
      heldItem = null;
      updateItemUI();

      if (it.id === 'turbo') {
        boostDur = 2.1;
        SFX.launch();
        haptic(18);
        fx.ring(W * 0.5, H * 0.75, '#38bdf8', 90);
        fx.popup(W * 0.5, H * 0.48, '🍄 توربو فائق!', '#7dd3fc', 18);
      } else if (it.id === 'shield') {
        shieldDur = 4.5;
        SFX.shield();
        haptic(14);
        fx.ring(W * 0.5, H * 0.75, '#38bdf8', 80);
        fx.popup(W * 0.5, H * 0.48, '🛡️ درع الكارت!', '#38bdf8', 17);
      } else {
        // Homing Star Rocket hits nearest rival ahead!
        SFX.explode();
        haptic(22);
        fx.flash(0.28);
        fx.shake(10);
        let ahead = null, bestD = 99999;
        for (const r of rivals) {
          if (r.dist > dist && r.dist - dist < bestD) { bestD = r.dist - dist; ahead = r; }
        }
        if (ahead) {
          ahead.stun = 2.6;
          score += 120;
          fx.popup(W * 0.5, H * 0.44, '⭐ إصابة المنافس! +120', '#fde047', 17);
        } else {
          boostDur = 1.6;
          score += 60;
          fx.popup(W * 0.5, H * 0.44, '⭐ اندفاع النجمة!', '#fde047', 17);
        }
      }
    }

    function computeRank() {
      let rank = 1;
      for (const r of rivals) if (r.dist > dist) rank++;
      return rank;
    }

    function finishRace() {
      if (ended) return;
      ended = true;
      const rank = computeRank();
      const won = rank <= 3;
      const finalScore = Math.round(score + coinsGot * 20 + (6 - rank) * 90);
      api.onScore(finalScore);

      if (won) {
        const stars = rank === 1 ? 3 : rank === 2 ? 2 : 1;
        api.onLevelComplete(level, finalScore, stars);
        SFX.win();
        haptic(25);
        overlay.show({
          title: rank === 1 ? '🏆 المركز الأول الذهبي!' : `وصلت في المركز #${rank}!`,
          subtitle: `${W_INFO.name} · ${trackName} · عملات: ${coinsGot}`,
          scoreText: `السكور: ${finalScore}`,
          stars,
          buttonText: level < 30 ? `المضمار ${level + 1} ◀` : 'إعادة البطولة',
          onAction: () => level < 30 ? api.goToLevel(level + 1) : restart(),
          secondaryText: 'خريطة المستويات',
          onSecondary: () => api.openLevelPicker()
        });
      } else {
        const isNew = api.onGameOver(finalScore);
        SFX.gameover();
        haptic(22);
        overlay.show({
          icon: '🏎️',
          title: `أنهيت في المركز #${rank}`,
          subtitle: 'اجمع صناديق الهدايا واستخدم منصات التسريع الزرقاء للوصول للمراكز الأولى!',
          scoreText: `السكور: ${finalScore}`,
          isNewBest: isNew,
          buttonText: 'إعادة السباق',
          onAction: () => restart(),
          secondaryText: 'المستويات',
          onSecondary: () => api.openLevelPicker()
        });
      }
    }

    function bindHold(btn, prop) {
      const dn = e => { e.preventDefault(); hold[prop] = true; dragX = null; };
      const up = () => { hold[prop] = false; };
      btn.addEventListener('pointerdown', dn);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('pointercancel', up);
    }
    bindHold(btnLeft, 'left');
    bindHold(btnRight, 'right');
    btnItem.addEventListener('click', useItem);

    function onPtrDown(e) {
      if (ended || paused) return;
      const rect = hudCanvas.getBoundingClientRect();
      dragX = ((e.clientX - rect.left) / W - 0.5) * 2 * roadHalf;
    }
    function onPtrMove(e) {
      if (dragX === null || ended || paused) return;
      const rect = hudCanvas.getBoundingClientRect();
      dragX = Phys.clamp(((e.clientX - rect.left) / W - 0.5) * 2 * roadHalf, -roadHalf, roadHalf);
    }
    function onPtrUp() { dragX = null; }
    function onKeyDown(e) {
      keys[e.code] = true;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); useItem(); }
    }
    function onKeyUp(e) { keys[e.code] = false; }

    hudCanvas.addEventListener('pointerdown', onPtrDown);
    window.addEventListener('pointermove', onPtrMove);
    window.addEventListener('pointerup', onPtrUp);
    window.addEventListener('pointercancel', onPtrUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function update(dt) {
      if (ended) return;
      elapsed += dt;
      fx.update(dt);

      if (boostDur > 0) boostDur = Math.max(0, boostDur - dt);
      if (shieldDur > 0) shieldDur = Math.max(0, shieldDur - dt);
      if (spinOut > 0) spinOut = Math.max(0, spinOut - dt);

      const baseTop = 66 + level * 0.85;
      const targetSpd = spinOut > 0 ? baseTop * 0.48 : (boostDur > 0 ? baseTop * 1.48 : baseTop);
      speed = Phys.lerp(speed, targetSpd, Math.min(1, dt * 4.5));

      let dir = 0;
      if (hold.left || keys.ArrowLeft || keys.KeyA) dir -= 1;
      if (hold.right || keys.ArrowRight || keys.KeyD) dir += 1;
      if (dir !== 0) {
        kart.vx = Phys.lerp(kart.vx, dir * 11.5, Math.min(1, dt * 10));
        kart.x = Phys.clamp(kart.x + kart.vx * dt, -roadHalf, roadHalf);
      } else if (dragX !== null) {
        const diff = dragX - kart.x;
        kart.vx = Phys.clamp(diff * 8, -12, 12);
        kart.x = Phys.clamp(kart.x + kart.vx * dt, -roadHalf, roadHalf);
      } else {
        kart.vx *= Math.max(0, 1 - dt * 10);
      }

      dist += speed * dt;
      score += speed * dt * 0.14;
      if (dist >= raceDist) { finishRace(); return; }

      if (roadTex) roadTex.offset.y -= speed * dt * 0.055;
      if (glOk) {
        for (const pl of pools.pillars) {
          pl.position.z += speed * dt;
          if (pl.position.z > 12) pl.position.z -= 210;
        }
      }

      // Spawn Mystery Boxes, Coins, and Turbo Pads
      spawnT -= dt;
      if (spawnT <= 0) {
        spawnT = 0.85;
        const laneX = (Math.floor(Math.random() * 5) - 2) * 2.1;
        const r = Math.random();
        if (r < 0.34 && boxes.length < 5) {
          boxes.push({ x: laneX, z: -130, taken: false });
        } else if (r < 0.72 && coins.length < 9) {
          coins.push({ x: laneX, z: -125, taken: false });
        } else if (pads.length < 4) {
          pads.push({ x: laneX, z: -130, used: false });
        }
      }

      // Update Mystery Item Boxes
      for (let i = boxes.length - 1; i >= 0; i--) {
        const b = boxes[i];
        b.z += speed * dt;
        if (!b.taken && b.z > -1.8 && b.z < 1.8 && Math.abs(b.x - kart.x) < 1.65) {
          b.taken = true;
          heldItem = ITEMS[Math.floor(Math.random() * ITEMS.length)];
          score += 45;
          SFX.combo(2);
          haptic(12);
          fx.popup(W * 0.5, H * 0.55, `${heldItem.icon} ${heldItem.name}`, '#fde047', 16);
          updateItemUI();
        }
        if (b.z > 10 || b.taken) boxes.splice(i, 1);
      }

      // Update Coins
      for (let i = coins.length - 1; i >= 0; i--) {
        const c = coins[i];
        c.z += speed * dt;
        if (!c.taken && c.z > -1.8 && c.z < 1.8 && Math.abs(c.x - kart.x) < 1.55) {
          c.taken = true;
          coinsGot++;
          score += 25;
          SFX.combo(1);
          fx.burst(W * 0.5, H * 0.72, '#fbbf24', 7, 110, 120);
        }
        if (c.z > 10 || c.taken) coins.splice(i, 1);
      }

      // Update Turbo Pads
      for (let i = pads.length - 1; i >= 0; i--) {
        const p = pads[i];
        p.z += speed * dt;
        if (!p.used && p.z > -2.0 && p.z < 2.0 && Math.abs(p.x - kart.x) < 1.75) {
          p.used = true;
          boostDur = Math.max(boostDur, 1.35);
          score += 40;
          SFX.swoosh();
          haptic(10);
          fx.popup(W * 0.5, H * 0.58, '⚡ تسريع!', '#38bdf8', 15);
        }
        if (p.z > 12) pads.splice(i, 1);
      }

      // Update Competing AI Karts
      for (const r of rivals) {
        if (r.stun > 0) r.stun = Math.max(0, r.stun - dt);
        const rSpd = r.stun > 0 ? r.baseSpd * 0.45 : r.baseSpd;
        r.dist += rSpd * dt;
        r.laneT -= dt;
        if (r.laneT <= 0) {
          r.laneT = 1.6 + Math.random() * 1.8;
          r.targetX = (Math.floor(Math.random() * 5) - 2) * 2.05;
        }
        r.x = Phys.lerp(r.x, r.targetX, Math.min(1, dt * 3));

        // Relative Z in camera view (negative = ahead)
        const relZ = -(r.dist - dist) * 0.65;
        if (relZ > -1.7 && relZ < 1.7 && Math.abs(r.x - kart.x) < 1.45) {
          if (shieldDur > 0 || boostDur > 0) {
            r.stun = 1.6;
            score += 55;
            SFX.wood();
            fx.burst(W * 0.5, H * 0.68, '#fbbf24', 12, 140, 120);
          } else if (spinOut <= 0) {
            spinOut = 0.65;
            SFX.hit();
            haptic(14);
            fx.shake(7);
          }
          kart.x = Phys.clamp(kart.x + (kart.x >= r.x ? 1.1 : -1.1), -roadHalf, roadHalf);
        }
      }

      api.onScore(Math.round(score));
    }

    function render3D() {
      if (!glOk || !renderer || !scene || !camera) return;

      playerKart.position.set(kart.x, 0, 0);
      playerKart.rotation.y = spinOut > 0 ? elapsed * 16 : -kart.vx * 0.032;
      playerKart.rotation.z = -kart.vx * 0.025;
      playerKart.userData.flame.visible = boostDur > 0;
      shieldMesh.visible = shieldDur > 0;
      if (shieldMesh.visible) shieldMesh.rotation.y = elapsed * 4;

      for (let i = 0; i < pools.rivals.length; i++) {
        const m = pools.rivals[i], r = rivals[i];
        if (r) {
          const relZ = -(r.dist - dist) * 0.65;
          if (relZ < 10 && relZ > -165) {
            m.visible = true;
            m.position.set(r.x, 0, relZ);
            m.rotation.y = r.stun > 0 ? elapsed * 14 : 0;
          } else m.visible = false;
        } else m.visible = false;
      }

      for (let i = 0; i < pools.boxes.length; i++) {
        const m = pools.boxes[i], b = boxes[i];
        if (b) { m.visible = true; m.position.set(b.x, 1.05 + Math.sin(elapsed * 5 + i) * 0.2, b.z); m.rotation.y = elapsed * 2.8; m.rotation.x = elapsed * 1.5; }
        else m.visible = false;
      }
      for (let i = 0; i < pools.coins.length; i++) {
        const m = pools.coins[i], c = coins[i];
        if (c) { m.visible = true; m.position.set(c.x, 0.8, c.z); m.rotation.z = elapsed * 4; }
        else m.visible = false;
      }
      for (let i = 0; i < pools.pads.length; i++) {
        const m = pools.pads[i], p = pads[i];
        if (p) { m.visible = true; m.position.set(p.x, 0.06, p.z); }
        else m.visible = false;
      }

      camera.position.x = Phys.lerp(camera.position.x, kart.x * 0.55, 0.14);
      camera.lookAt(kart.x * 0.35, 1.0, -24);
      renderer.render(scene, camera);
    }

    function renderFallback2D() {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, W_INFO.skyTop);
      g.addColorStop(0.45, W_INFO.skyBot);
      g.addColorStop(0.46, W_INFO.roadA);
      g.addColorStop(1, W_INFO.roadB);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      const px = W * 0.5 + (kart.x / roadHalf) * (W * 0.36);
      Draw.glossySphere(ctx, px, H * 0.78, 18, '#fca5a5', '#ef4444', '#7f1d1d', true);
    }

    function renderHUD() {
      ctx.clearRect(0, 0, W, H);
      if (!glOk) renderFallback2D();
      fx.beginShake(ctx);
      fx.endShake(ctx);
      fx.draw(ctx, W, H);

      const rank = computeRank();
      Draw.hudPill(ctx, 10, 10, 128, 38);
      ctx.save();
      ctx.direction = 'ltr';
      ctx.font = '900 12px Cairo, Tajawal, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = rank === 1 ? '#fde047' : '#7dd3fc';
      ctx.fillText(`🏆 المركز #${rank}/6 · 🪙 ${coinsGot}`, 18, 33);

      Draw.hudPill(ctx, W - 140, 10, 130, 38);
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'right';
      const pct = Math.min(100, Math.round((dist / raceDist) * 100));
      ctx.fillText(`🏁 المسافة ${pct}%`, W - 18, 26);
      Draw.hudBar(ctx, W - 130, 33, 112, 7, dist / raceDist, '#38bdf8', '#fbbf24');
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
      resetRace();
      paused = false;
      startLoop();
    }

    resetRace();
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
