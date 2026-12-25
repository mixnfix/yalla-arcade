/* =====================================================================
 * Yalla Arcade 100 — Portal Controller, Player Ranks & Level Progression
 * ===================================================================== */
(function () {
  'use strict';

  const { Store, SFX, haptic, buildThumbnail, getEngine } = window.YallaCore;
  const { CATEGORIES, GAMES } = window.YallaCatalog;

  // Persistent Player Progress
  let highScores = Store.get('scores', {});       // { [gameId]: number }
  let progress = Store.get('progress', {});       // { [gameId]: { unlocked: 1..10, stars: { [lvl]: 1..3 } } }
  let favorites = Store.get('favorites', []);     // [gameId]
  let recentIds = Store.get('recent', []);        // [gameId]
  let themeMode = Store.get('theme', 'dark');

  let activeCategory = 'all';
  let showFavsOnly = false;
  let searchQuery = '';
  let activeGame = null;
  let activeLevel = 1;
  let activeInstance = null;
  let isPaused = false;

  const RANKS = [
    { min: 0, title: 'مبتدئ', color: '#94a3b8' },
    { min: 10, title: 'هاوي', color: '#38bdf8' },
    { min: 30, title: 'محترف', color: '#10b981' },
    { min: 70, title: 'نجم', color: '#f59e0b' },
    { min: 140, title: 'بطل', color: '#f97316' },
    { min: 240, title: 'أسطورة', color: '#ef4444' }
  ];

  const els = {
    starsCount: document.getElementById('header-stars'),
    rankBadge: document.getElementById('header-rank'),
    themeBtn: document.getElementById('btn-theme-toggle'),
    iconSun: document.getElementById('icon-sun'),
    iconMoon: document.getElementById('icon-moon'),
    soundBtn: document.getElementById('btn-sound-toggle'),
    soundOn: document.getElementById('icon-sound-on'),
    soundOff: document.getElementById('icon-sound-off'),
    featuredArt: document.getElementById('featured-art'),
    featuredTitle: document.getElementById('featured-title'),
    featuredDesc: document.getElementById('featured-desc'),
    featuredMeta: document.getElementById('featured-meta'),
    playFeatured: document.getElementById('btn-play-featured'),
    randomBtn: document.getElementById('btn-random-game'),
    categoryTabs: document.getElementById('category-tabs'),
    favToggle: document.getElementById('btn-fav-filter'),
    searchInput: document.getElementById('search-input'),
    recentSection: document.getElementById('recent-section'),
    recentStrip: document.getElementById('recent-strip'),
    gamesGrid: document.getElementById('games-grid'),
    gamesCount: document.getElementById('games-count'),
    emptyState: document.getElementById('empty-state'),
    resetFilter: document.getElementById('btn-reset-filter'),
    // Level Select Sheet
    levelModal: document.getElementById('level-modal'),
    levelGameTitle: document.getElementById('level-game-title'),
    levelGameSub: document.getElementById('level-game-sub'),
    levelGrid: document.getElementById('level-grid'),
    levelClose: document.getElementById('btn-close-levels'),
    levelQuickPlay: document.getElementById('btn-quick-play-level'),
    // Game Stage Modal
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

  function getGameProg(id) {
    if (!progress[id]) progress[id] = { unlocked: 1, stars: {} };
    return progress[id];
  }

  function getGameStars(id) {
    const p = progress[id];
    if (!p || !p.stars) return 0;
    return Object.values(p.stars).reduce((a, b) => a + b, 0);
  }

  function getTotalStars() {
    return Object.keys(progress).reduce((sum, id) => sum + getGameStars(id), 0);
  }

  function updateHeaderStats() {
    const total = getTotalStars();
    els.starsCount.textContent = String(total);
    let rank = RANKS[0];
    for (const r of RANKS) if (total >= r.min) rank = r;
    els.rankBadge.textContent = rank.title;
    els.rankBadge.style.color = rank.color;
  }

  function applyTheme(mode) {
    themeMode = mode;
    document.documentElement.classList.toggle('light', mode === 'light');
    els.iconSun.classList.toggle('hidden', mode !== 'light');
    els.iconMoon.classList.toggle('hidden', mode === 'light');
    Store.set('theme', mode);
    if (activeInstance && activeInstance.onThemeChange) activeInstance.onThemeChange();
  }

  function updateSoundUI() {
    const on = SFX.isEnabled();
    els.soundOn.classList.toggle('hidden', !on);
    els.soundOff.classList.toggle('hidden', on);
  }

  // Pick spotlight game (Slingshot Castle or Suika Fruit)
  const SPOTLIGHT = GAMES.find(g => g.id === 'slingshot-castle') || GAMES[0];
  function renderSpotlight() {
    els.featuredTitle.textContent = SPOTLIGHT.title;
    els.featuredDesc.textContent = `${SPOTLIGHT.subtitle} — اختبر فيزياء حقيقية عبر 10 مستويات متدرجة بالنجوم.`;
    els.featuredMeta.textContent = `${getGameStars(SPOTLIGHT.id)}/30 ★ · أعلى سكور: ${highScores[SPOTLIGHT.id] || 0}`;
    els.featuredArt.innerHTML = buildThumbnail(SPOTLIGHT);
  }

  function renderCategories() {
    els.categoryTabs.innerHTML = CATEGORIES.map(cat => {
      const active = !showFavsOnly && cat.id === activeCategory;
      return `<button type="button" data-cat="${cat.id}" class="btn-tactile whitespace-nowrap px-3.5 py-1.5 rounded-xl text-xs font-bold border ${
        active ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent' : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
      }">${cat.label}</button>`;
    }).join('');

    els.categoryTabs.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => {
        showFavsOnly = false;
        activeCategory = b.dataset.cat;
        SFX.tap();
        updateFavBtn();
        renderCategories();
        renderGrid();
      });
    });
  }

  function updateFavBtn() {
    els.favToggle.classList.toggle('bg-[var(--primary)]', showFavsOnly);
    els.favToggle.classList.toggle('text-[var(--primary-foreground)]', showFavsOnly);
    els.favToggle.classList.toggle('bg-[var(--card)]', !showFavsOnly);
  }

  function renderRecent() {
    if (!recentIds.length) {
      els.recentSection.classList.add('hidden');
      return;
    }
    els.recentSection.classList.remove('hidden');
    els.recentStrip.innerHTML = recentIds
      .map(id => GAMES.find(g => g.id === id))
      .filter(Boolean)
      .map(g => {
        const p = getGameProg(g.id);
        return `
          <button type="button" data-rec="${g.id}" class="btn-tactile shrink-0 flex items-center gap-2.5 pl-3 pr-2 py-1.5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-right">
            <span class="w-11 h-8 rounded-lg overflow-hidden shrink-0 border border-[var(--card-border)]">${buildThumbnail(g)}</span>
            <span>
              <span class="block text-xs font-bold leading-tight">${g.title}</span>
              <span class="block text-xs text-[var(--muted-foreground)] tabular-nums">م${p.unlocked}/10 · ★${getGameStars(g.id)}</span>
            </span>
          </button>`;
      }).join('');

    els.recentStrip.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => openLevelSelector(b.dataset.rec));
    });
  }

  function renderGrid() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = GAMES.filter(g => {
      if (showFavsOnly && !favorites.includes(g.id)) return false;
      if (!showFavsOnly && activeCategory !== 'all' && g.category !== activeCategory) return false;
      if (q && !(g.title.toLowerCase().includes(q) || g.subtitle.toLowerCase().includes(q) || g.categoryLabel.includes(q))) return false;
      return true;
    });

    els.gamesCount.textContent = `${filtered.length} لعبة`;
    els.emptyState.classList.toggle('hidden', filtered.length > 0);

    els.gamesGrid.innerHTML = filtered.map(g => {
      const stars = getGameStars(g.id);
      const best = highScores[g.id] || 0;
      const isFav = favorites.includes(g.id);
      return `
        <article class="game-card relative rounded-2xl bg-[var(--card)] border border-[var(--border)] overflow-hidden flex flex-col">
          <button type="button" data-fav="${g.id}" aria-label="مفضلة" class="btn-tactile absolute top-2 right-2 z-10 w-7 h-7 rounded-lg bg-[var(--background)]/80 backdrop-blur-sm flex items-center justify-center text-xs ${isFav ? 'text-[#fb7185]' : 'text-[var(--muted-foreground)]'}">
            ${isFav ? '♥' : '♡'}
          </button>
          <button type="button" data-open="${g.id}" class="text-right flex flex-col flex-1 focus:outline-none">
            <div class="relative w-full aspect-[16/10] overflow-hidden border-b border-[var(--card-border)]">
              ${buildThumbnail(g)}
              <span class="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[var(--background)]/85 backdrop-blur-sm text-xs font-semibold text-[var(--foreground)]">${g.categoryLabel}</span>
            </div>
            <div class="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-1.5">
              <div>
                <h3 class="text-sm font-bold leading-snug truncate">${g.title}</h3>
                <p class="text-xs text-[var(--muted-foreground)] mt-0.5 line-clamp-2 leading-relaxed">${g.subtitle}</p>
              </div>
              <div class="pt-1 flex items-center justify-between gap-1 text-xs">
                <span class="text-[var(--muted-foreground)] truncate">${g.control}</span>
                <span class="font-bold tabular-nums shrink-0 ${stars > 0 ? 'text-[var(--warning)]' : 'text-[var(--muted-foreground)]'}">★ ${stars > 0 ? stars + '/30' : best}</span>
              </div>
            </div>
          </button>
        </article>`;
    }).join('');

    els.gamesGrid.querySelectorAll('[data-open]').forEach(b => {
      b.addEventListener('click', () => openLevelSelector(b.dataset.open));
    });
    els.gamesGrid.querySelectorAll('[data-fav]').forEach(b => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = b.dataset.fav;
        if (favorites.includes(id)) favorites = favorites.filter(x => x !== id);
        else favorites.push(id);
        Store.set('favorites', favorites);
        SFX.tap();
        renderGrid();
      });
    });
  }

  /* ---------- Level Selector Sheet ---------- */
  function openLevelSelector(gameId) {
    const game = GAMES.find(g => g.id === gameId);
    if (!game) return;
    SFX.tap();
    activeGame = game;
    const prog = getGameProg(game.id);
    els.levelGameTitle.textContent = game.title;
    els.levelGameSub.textContent = `${game.subtitle} · ${game.control}`;

    els.levelGrid.innerHTML = Array.from({ length: 10 }, (_, idx) => {
      const lvl = idx + 1;
      const unlocked = lvl <= prog.unlocked;
      const st = prog.stars[lvl] || 0;
      return `
        <button type="button" data-lvl="${lvl}" ${unlocked ? '' : 'disabled'}
          class="btn-tactile rounded-xl p-2.5 border flex flex-col items-center justify-center gap-1 ${
            unlocked ? 'bg-[var(--card)] border-[var(--border)] text-[var(--foreground)]' : 'bg-[var(--background)] border-[var(--border)]/50 text-[var(--muted-foreground)] opacity-55'
          }">
          <span class="text-base font-extrabold tabular-nums">${unlocked ? lvl : '🔒'}</span>
          <span class="text-xs tracking-tight">${[1, 2, 3].map(n => `<span style="color:${n <= st ? '#f59e0b' : 'var(--border)'}">★</span>`).join('')}</span>
        </button>`;
    }).join('');

    els.levelGrid.querySelectorAll('[data-lvl]').forEach(b => {
      b.addEventListener('click', () => {
        const lvl = Number(b.dataset.lvl);
        els.levelModal.classList.add('hidden');
        launchGameLevel(game, lvl);
      });
    });

    els.levelQuickPlay.textContent = `العب المستوى ${prog.unlocked}`;
    els.levelQuickPlay.onclick = () => {
      els.levelModal.classList.add('hidden');
      launchGameLevel(game, prog.unlocked);
    };

    els.levelModal.classList.remove('hidden');
  }

  /* ---------- Full-Screen Game Stage ---------- */
  function setPauseIcons(p) {
    isPaused = Boolean(p);
    els.iconPause.classList.toggle('hidden', isPaused);
    els.iconResume.classList.toggle('hidden', !isPaused);
  }

  function launchGameLevel(game, level) {
    const factory = getEngine(game.engine);
    if (!factory) return;

    if (activeInstance) {
      activeInstance.destroy();
      activeInstance = null;
    }

    activeGame = game;
    activeLevel = Math.max(1, Math.min(10, level));

    recentIds = [game.id, ...recentIds.filter(id => id !== game.id)].slice(0, 8);
    Store.set('recent', recentIds);

    els.stageTitle.textContent = game.title;
    els.stageLevelBadge.textContent = `م${activeLevel}`;
    els.stageGoal.textContent = game.subtitle;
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
        const prog = getGameProg(game.id);
        prog.stars[lvl] = Math.max(prog.stars[lvl] || 0, Math.min(3, Math.max(1, starsEarned)));
        if (lvl < 10 && prog.unlocked <= lvl) prog.unlocked = lvl + 1;
        Store.set('progress', progress);
        if (finalScore > (highScores[game.id] || 0)) {
          highScores[game.id] = finalScore;
          Store.set('scores', highScores);
          els.hudBest.textContent = String(finalScore);
        }
        updateHeaderStats();
      },
      goToLevel(nextLvl) {
        launchGameLevel(game, nextLvl);
      }
    };

    requestAnimationFrame(() => {
      activeInstance = factory(els.stageContainer, api, game, activeLevel);
    });
  }

  function closeStage() {
    SFX.tap();
    if (activeInstance) { activeInstance.destroy(); activeInstance = null; }
    els.stageModal.classList.add('hidden');
    document.body.style.overflow = '';
    updateHeaderStats();
    renderSpotlight();
    renderRecent();
    renderGrid();
  }

  // Wire global events
  els.themeBtn.addEventListener('click', () => { SFX.tap(); applyTheme(themeMode === 'light' ? 'dark' : 'light'); });
  els.soundBtn.addEventListener('click', () => { SFX.setEnabled(!SFX.isEnabled()); updateSoundUI(); if (SFX.isEnabled()) SFX.tap(); });
  els.playFeatured.addEventListener('click', () => openLevelSelector(SPOTLIGHT.id));
  els.randomBtn.addEventListener('click', () => {
    const pick = GAMES[Math.floor(Math.random() * GAMES.length)];
    openLevelSelector(pick.id);
  });
  els.favToggle.addEventListener('click', () => {
    showFavsOnly = !showFavsOnly;
    SFX.tap();
    updateFavBtn();
    renderCategories();
    renderGrid();
  });
  els.searchInput.addEventListener('input', e => { searchQuery = e.target.value; renderGrid(); });
  els.resetFilter.addEventListener('click', () => {
    activeCategory = 'all'; showFavsOnly = false; searchQuery = ''; els.searchInput.value = '';
    updateFavBtn(); renderCategories(); renderGrid();
  });
  els.levelClose.addEventListener('click', () => { SFX.tap(); els.levelModal.classList.add('hidden'); });
  els.levelModal.addEventListener('click', e => { if (e.target === els.levelModal) els.levelModal.classList.add('hidden'); });
  els.stageBack.addEventListener('click', closeStage);
  els.stageLevelsBtn.addEventListener('click', () => {
    const id = activeGame && activeGame.id;
    closeStage();
    if (id) openLevelSelector(id);
  });
  els.stageRestart.addEventListener('click', () => {
    if (!activeInstance) return;
    SFX.tap(); setPauseIcons(false); activeInstance.restart();
  });
  els.stagePause.addEventListener('click', () => {
    if (!activeInstance) return;
    SFX.tap();
    if (isPaused) { setPauseIcons(false); activeInstance.resume(); }
    else { setPauseIcons(true); activeInstance.pause(); }
  });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!els.stageModal.classList.contains('hidden')) closeStage();
      else if (!els.levelModal.classList.contains('hidden')) els.levelModal.classList.add('hidden');
    }
  });

  // Boot
  applyTheme(themeMode);
  updateSoundUI();
  updateHeaderStats();
  renderSpotlight();
  renderCategories();
  renderRecent();
  renderGrid();
})();
