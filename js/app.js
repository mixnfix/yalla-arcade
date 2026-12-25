/* =====================================================================
 * Yalla Arcade Studio — Portal Controller for 6 Handcrafted Games
 * ===================================================================== */
(function () {
  'use strict';

  const { Store, SFX, getGameFactory } = window.YallaStudio;

  const GAMES = [
    {
      id: 'fruit-blade',
      title: 'سيف الفواكه',
      genre: 'تقطيع فيزيائي',
      control: 'سحب باللمس',
      desc: 'قطّع الفواكه الطائرة بنصل السيف مع انقسام واقعي للنصفين ورشاش عصير وكومبو سريع.',
      cover: 'assets/cover_fruit_blade.jpg'
    },
    {
      id: 'castle-siege',
      title: 'حصار القلعة',
      genre: 'هدم وفيزياء',
      control: 'سحب وإطلاق',
      desc: 'أطلق قذائف مشتعلة من المنجنيق واهدم قلاع الخشب والحجر والجليد وبراميل الـ TNT.',
      cover: 'assets/cover_castle_siege.jpg'
    },
    {
      id: 'royal-drop',
      title: 'دمج الفواكه الملكي',
      genre: 'فيزياء ودمج',
      control: 'سحب وإسقاط',
      desc: 'أسقط الفواكه اللامعة داخل البرطمان الزجاجي وادمجها لتصل إلى البطيخة الذهبية.',
      cover: 'assets/cover_royal_drop.jpg'
    },
    {
      id: 'oasis-golf',
      title: 'جولف الواحة',
      genre: 'دقة وارتداد',
      control: 'سحب للتصويب',
      desc: '10 ملاعب واحة مصممة بعناية مع الرمال الذهبية والبوابات السحرية والارتدادات.',
      cover: 'assets/cover_oasis_golf.jpg'
    },
    {
      id: 'hoops-pro',
      title: 'سلة النجوم',
      genre: 'رمي رياضي',
      control: 'سحب للرمي',
      desc: 'سدد رميات ثلاثية على ملعب السطح عند الغروب مع شبكة متحركة ووضع الكرة المشتعلة.',
      cover: 'assets/cover_hoops_pro.jpg'
    },
    {
      id: 'star-pilot',
      title: 'طيار النجوم',
      genre: 'أكشن فضائي',
      control: 'سحب / أزرار',
      desc: 'قُد مقاتلتك الفضائية بسلاسة بين الكويكبات المتكسرة واجمع الدروع والليزر المزدوج.',
      cover: 'assets/cover_star_pilot.jpg'
    }
  ];

  const RANKS = [
    { min: 0, title: 'مبتدئ', color: '#94a3b8' },
    { min: 15, title: 'هاوي', color: '#38bdf8' },
    { min: 40, title: 'محترف', color: '#10b981' },
    { min: 80, title: 'نجم', color: '#f59e0b' },
    { min: 120, title: 'بطل', color: '#f97316' },
    { min: 160, title: 'أسطورة', color: '#fbbf24' }
  ];

  let highScores = Store.get('scores', {});
  let progress = Store.get('progress', {});
  let lastPlayedId = Store.get('last_game', 'fruit-blade');
  let themeMode = Store.get('theme', 'dark');

  let activeGame = null;
  let activeLevel = 1;
  let activeInstance = null;
  let isPaused = false;

  const els = {
    stars: document.getElementById('header-stars'),
    rank: document.getElementById('header-rank'),
    themeBtn: document.getElementById('btn-theme-toggle'),
    iconSun: document.getElementById('icon-sun'),
    iconMoon: document.getElementById('icon-moon'),
    soundBtn: document.getElementById('btn-sound-toggle'),
    soundOn: document.getElementById('icon-sound-on'),
    soundOff: document.getElementById('icon-sound-off'),
    heroImg: document.getElementById('hero-img'),
    heroTag: document.getElementById('hero-tag'),
    heroTitle: document.getElementById('hero-title'),
    heroDesc: document.getElementById('hero-desc'),
    heroPlay: document.getElementById('btn-hero-play'),
    grid: document.getElementById('games-grid'),
    levelModal: document.getElementById('level-modal'),
    levelCover: document.getElementById('level-cover'),
    levelTitle: document.getElementById('level-game-title'),
    levelSub: document.getElementById('level-game-sub'),
    levelGrid: document.getElementById('level-grid'),
    levelClose: document.getElementById('btn-close-levels'),
    levelQuick: document.getElementById('btn-quick-play-level'),
    stageModal: document.getElementById('game-modal'),
    stageTitle: document.getElementById('stage-game-title'),
    stageLevelBadge: document.getElementById('stage-level-badge'),
    stageGoal: document.getElementById('stage-goal'),
    stageContainer: document.getElementById('stage-container'),
    hudScore: document.getElementById('hud-score'),
    hudBest: document.getElementById('hud-best'),
    stageBack: document.getElementById('btn-close-game'),
    stageLevelsBtn: document.getElementById('btn-open-levels'),
    stageRestart: document.getElementById('btn-stage-restart'),
    stagePause: document.getElementById('btn-stage-pause'),
    iconPause: document.getElementById('icon-pause'),
    iconResume: document.getElementById('icon-resume')
  };

  function getProg(id) {
    if (!progress[id]) progress[id] = { unlocked: 1, stars: {} };
    return progress[id];
  }
  function getStars(id) {
    const p = progress[id];
    return p && p.stars ? Object.values(p.stars).reduce((a, b) => a + b, 0) : 0;
  }
  function updateHeader() {
    const total = GAMES.reduce((s, g) => s + getStars(g.id), 0);
    els.stars.textContent = String(total);
    let r = RANKS[0];
    for (const item of RANKS) if (total >= item.min) r = item;
    els.rank.textContent = r.title;
    els.rank.style.color = r.color;
  }

  function applyTheme(mode) {
    themeMode = mode;
    document.documentElement.classList.toggle('light', mode === 'light');
    els.iconSun.classList.toggle('hidden', mode !== 'light');
    els.iconMoon.classList.toggle('hidden', mode === 'light');
    Store.set('theme', mode);
    if (activeInstance && activeInstance.onThemeChange) activeInstance.onThemeChange();
  }

  function updateSound() {
    const on = SFX.isEnabled();
    els.soundOn.classList.toggle('hidden', !on);
    els.soundOff.classList.toggle('hidden', on);
  }

  function renderHero() {
    const g = GAMES.find(x => x.id === lastPlayedId) || GAMES[0];
    const p = getProg(g.id);
    els.heroImg.src = g.cover;
    els.heroImg.alt = g.title;
    els.heroTag.textContent = p.unlocked > 1 ? `أكمل اللعب · المستوى ${p.unlocked}` : `${g.genre} · 10 مستويات`;
    els.heroTitle.textContent = g.title;
    els.heroDesc.textContent = g.desc;
    els.heroPlay.onclick = () => openLevels(g.id);
  }

  function renderGrid() {
    els.grid.innerHTML = GAMES.map(g => {
      const stars = getStars(g.id);
      const best = highScores[g.id] || 0;
      const prog = getProg(g.id);
      return `
        <article class="game-card rounded-3xl bg-[var(--card)] border border-[var(--border)] overflow-hidden shadow-sm flex flex-col">
          <button type="button" data-open="${g.id}" class="text-right flex flex-col flex-1 focus:outline-none">
            <div class="relative w-full aspect-[16/10] overflow-hidden bg-slate-900">
              <img src="${g.cover}" alt="${g.title}" class="card-img w-full h-full object-cover" />
              <div class="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15"></div>
              <span class="absolute top-3 left-3 px-2.5 py-1 rounded-xl bg-black/55 backdrop-blur-md text-xs font-bold text-white">${g.genre}</span>
              <span class="absolute bottom-2.5 left-3 px-2.5 py-0.5 rounded-lg bg-black/60 backdrop-blur-md text-xs font-extrabold text-amber-300 tabular-nums">★ ${stars}/30</span>
              <span class="absolute bottom-2.5 right-3 text-xs font-bold text-white/90">المستوى ${prog.unlocked}/10</span>
            </div>
            <div class="p-4 flex-1 flex flex-col justify-between gap-2.5">
              <div>
                <h3 class="text-lg font-black leading-snug">${g.title}</h3>
                <p class="text-xs text-[var(--muted-foreground)] mt-1 leading-relaxed">${g.desc}</p>
              </div>
              <div class="pt-2 border-t border-[var(--border)] flex items-center justify-between text-xs">
                <span class="text-[var(--muted-foreground)] font-medium">${g.control}</span>
                <span class="font-extrabold text-[var(--primary)]">أعلى سكور: ${best}</span>
              </div>
            </div>
          </button>
        </article>`;
    }).join('');

    els.grid.querySelectorAll('[data-open]').forEach(b => {
      b.addEventListener('click', () => openLevels(b.dataset.open));
    });
  }

  function openLevels(gameId) {
    const g = GAMES.find(x => x.id === gameId);
    if (!g) return;
    SFX.tap();
    activeGame = g;
    const prog = getProg(g.id);
    els.levelCover.src = g.cover;
    els.levelTitle.textContent = g.title;
    els.levelSub.textContent = `${g.genre} · ${g.control}`;

    els.levelGrid.innerHTML = Array.from({ length: 10 }, (_, idx) => {
      const lvl = idx + 1;
      const unlocked = lvl <= prog.unlocked;
      const st = prog.stars[lvl] || 0;
      return `
        <button type="button" data-lvl="${lvl}" ${unlocked ? '' : 'disabled'}
          class="btn-tactile rounded-2xl py-2.5 px-1 border flex flex-col items-center justify-center gap-1 ${
            unlocked ? 'bg-[var(--card)] border-[var(--border)] text-[var(--foreground)]' : 'bg-[var(--background)] border-[var(--border)]/40 opacity-50'
          }">
          <span class="text-base font-black tabular-nums">${unlocked ? lvl : '🔒'}</span>
          <span class="text-xs">${[1, 2, 3].map(n => `<span style="color:${n <= st ? '#f59e0b' : 'var(--border)'}">★</span>`).join('')}</span>
        </button>`;
    }).join('');

    els.levelGrid.querySelectorAll('[data-lvl]').forEach(b => {
      b.addEventListener('click', () => {
        els.levelModal.classList.add('hidden');
        launchLevel(g, Number(b.dataset.lvl));
      });
    });

    els.levelQuick.textContent = `العب المستوى ${prog.unlocked}`;
    els.levelQuick.onclick = () => {
      els.levelModal.classList.add('hidden');
      launchLevel(g, prog.unlocked);
    };

    els.levelModal.classList.remove('hidden');
  }

  function setPauseIcons(p) {
    isPaused = Boolean(p);
    els.iconPause.classList.toggle('hidden', isPaused);
    els.iconResume.classList.toggle('hidden', !isPaused);
  }

  function launchLevel(game, level) {
    const factory = getGameFactory(game.id);
    if (!factory) return;
    if (activeInstance) { activeInstance.destroy(); activeInstance = null; }

    activeGame = game;
    activeLevel = Math.max(1, Math.min(10, level));
    lastPlayedId = game.id;
    Store.set('last_game', lastPlayedId);

    els.stageTitle.textContent = game.title;
    els.stageLevelBadge.textContent = `م${activeLevel}`;
    els.stageGoal.textContent = game.desc;
    els.hudScore.textContent = '0';
    els.hudBest.textContent = String(highScores[game.id] || 0);
    els.stageContainer.innerHTML = '';
    setPauseIcons(false);

    els.stageModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';

    let roundStartBest = highScores[game.id] || 0;
    const api = {
      onPauseChange: setPauseIcons,
      onGoal(txt) { els.stageGoal.textContent = txt; },
      onScore(val) {
        if (val === 0) roundStartBest = highScores[game.id] || 0;
        els.hudScore.textContent = String(val);
        if (val > (highScores[game.id] || 0)) {
          highScores[game.id] = val;
          Store.set('scores', highScores);
          els.hudBest.textContent = String(val);
        }
      },
      onGameOver(finalScore) {
        if (finalScore > (highScores[game.id] || 0)) {
          highScores[game.id] = finalScore;
          Store.set('scores', highScores);
          els.hudBest.textContent = String(finalScore);
        }
        const isNew = finalScore > roundStartBest;
        roundStartBest = highScores[game.id] || 0;
        return isNew;
      },
      onLevelComplete(lvl, finalScore, starsEarned = 3) {
        const prog = getProg(game.id);
        prog.stars[lvl] = Math.max(prog.stars[lvl] || 0, Math.min(3, Math.max(1, starsEarned)));
        if (lvl < 10 && prog.unlocked <= lvl) prog.unlocked = lvl + 1;
        Store.set('progress', progress);
        if (finalScore > (highScores[game.id] || 0)) {
          highScores[game.id] = finalScore;
          Store.set('scores', highScores);
          els.hudBest.textContent = String(finalScore);
        }
        updateHeader();
      },
      goToLevel(nextLvl) { launchLevel(game, nextLvl); }
    };

    requestAnimationFrame(() => {
      activeInstance = factory(els.stageContainer, api, activeLevel);
    });
  }

  function closeStage() {
    SFX.tap();
    if (activeInstance) { activeInstance.destroy(); activeInstance = null; }
    els.stageModal.classList.add('hidden');
    document.body.style.overflow = '';
    updateHeader();
    renderHero();
    renderGrid();
  }

  els.themeBtn.addEventListener('click', () => { SFX.tap(); applyTheme(themeMode === 'light' ? 'dark' : 'light'); });
  els.soundBtn.addEventListener('click', () => { SFX.setEnabled(!SFX.isEnabled()); updateSound(); if (SFX.isEnabled()) SFX.tap(); });
  els.levelClose.addEventListener('click', () => { SFX.tap(); els.levelModal.classList.add('hidden'); });
  els.levelModal.addEventListener('click', e => { if (e.target === els.levelModal) els.levelModal.classList.add('hidden'); });
  els.stageBack.addEventListener('click', closeStage);
  els.stageLevelsBtn.addEventListener('click', () => { const id = activeGame && activeGame.id; closeStage(); if (id) openLevels(id); });
  els.stageRestart.addEventListener('click', () => { if (!activeInstance) return; SFX.tap(); setPauseIcons(false); activeInstance.restart(); });
  els.stagePause.addEventListener('click', () => {
    if (!activeInstance) return; SFX.tap();
    if (isPaused) { setPauseIcons(false); activeInstance.resume(); }
    else { setPauseIcons(true); activeInstance.pause(); }
  });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!els.stageModal.classList.contains('hidden')) closeStage();
      else if (!els.levelModal.classList.contains('hidden')) els.levelModal.classList.add('hidden');
    }
  });

  applyTheme(themeMode);
  updateSound();
  updateHeader();
  renderHero();
  renderGrid();
})();
