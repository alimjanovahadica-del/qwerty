/* VELOCITY DEFENSE — Core Application Controller (Vanilla ES6+) */
(function () {
  'use strict';

  var CATALOG = Array.isArray(window.VELOCITY_CATALOG) ? window.VELOCITY_CATALOG : [];
  var NUCLEAR = window.VELOCITY_NUCLEAR || {};
  var I18N = window.VELOCITY_I18N || {};

  var STORAGE_KEYS = {
    lang: 'vd_lang',
    theme: 'vd_theme',
    favorites: 'vd_favorites',
    compare: 'vd_compare',
    views: 'vd_views'
  };

  var CATEGORY_ORDER = [
    'aircraft', 'tanks', 'helicopters', 'warships',
    'drones', 'weapons', 'armor', 'uniforms', 'grenades'
  ];

  var state = {
    lang: loadStorage(STORAGE_KEYS.lang, 'uz'),
    theme: loadStorage(STORAGE_KEYS.theme, 'dark'),
    favorites: loadJsonStorage(STORAGE_KEYS.favorites, []),
    compare: loadJsonStorage(STORAGE_KEYS.compare, []),
    viewCounts: loadJsonStorage(STORAGE_KEYS.views, {}),
    search: '',
    category: 'all',
    subcategory: 'all',
    country: 'all',
    historicalOnly: false,
    sort: 'popular',
    page: 1,
    perPage: 12,
    highlightTab: 'popular',
    nuclearTab: 'missiles',
    heroIndex: 0,
    heroTimer: null,
    heroPaused: false,
    aiHistory: [],
    activeModalItemId: null
  };

  if (!I18N[state.lang]) state.lang = 'uz';

  /* ==================== UTILITIES ==================== */
  function loadStorage(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v !== null ? v : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveStorage(key, val) {
    try {
      localStorage.setItem(key, val);
    } catch (e) { /* storage quota / private mode */ }
  }

  function loadJsonStorage(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveJsonStorage(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (e) { /* ignore */ }
  }

  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    if (!url || typeof url !== 'string') return 'assets/images/fallback.svg';
    var trimmed = url.trim();
    if (/^(https?:\/\/|assets\/)/i.test(trimmed)) return trimmed;
    return 'assets/images/fallback.svg';
  }

  function t(path) {
    var dict = I18N[state.lang] || I18N.uz || {};
    var parts = path.split('.');
    var cur = dict;
    for (var i = 0; i < parts.length; i++) {
      if (cur && typeof cur === 'object' && parts[i] in cur) {
        cur = cur[parts[i]];
      } else {
        return path;
      }
    }
    return cur;
  }

  function pickLoc(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[state.lang] || obj.en || obj.uz || '';
  }

  function getItemViews(item) {
    var extra = Number(state.viewCounts[item.id] || 0);
    return Number(item.views || 0) + extra;
  }

  function byId(id) {
    return document.getElementById(id);
  }

  function showToast(msg) {
    var stack = byId('toast-stack');
    if (!stack) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2800);
  }

  /* ==================== THEME & LANGUAGE ==================== */
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    var icon = byId('theme-icon');
    if (icon) icon.textContent = state.theme === 'dark' ? '☀' : '☾';
  }

  function applyTranslations() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      var txt = t(key);
      if (typeof txt === 'string') el.textContent = txt;
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-placeholder');
      var txt = t(key);
      if (typeof txt === 'string') el.setAttribute('placeholder', txt);
    });
    document.querySelectorAll('.lang-switcher__btn').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-lang') === state.lang);
    });

    populateFilterDropdowns();
    renderStatsRibbon();
    renderCategoryPills();
    renderHeroContent();
    renderHighlights();
    renderCatalog();
    renderGrenadesSection();
    renderComparison();
    renderNuclearSection();
    renderFavorites();
    renderAIWelcomeIfEmpty();
  }

  /* ==================== HERO CAROUSEL ==================== */
  function getHeroSlidesData() {
    var ids = ['ac-f22', 'tk-m1', 'ws-ford', 'hl-ah64', 'ac-b2'];
    var slides = ids.map(function (id) {
      return CATALOG.find(function (item) { return item.id === id; });
    }).filter(Boolean);

    if (!slides.length && CATALOG.length) slides = CATALOG.slice(0, 5);
    return slides;
  }

  function initHeroCarousel() {
    var slidesContainer = byId('hero-slides');
    var dotsContainer = byId('hero-dots');
    var slides = getHeroSlidesData();
    if (!slidesContainer || !dotsContainer || !slides.length) return;

    slidesContainer.innerHTML = slides.map(function (item, idx) {
      return (
        '<div class="hero-slide' + (idx === 0 ? ' is-active' : '') + '" data-slide-idx="' + idx + '">' +
          '<img class="hero-slide__img" src="' + escapeHTML(safeUrl(item.image)) + '" alt="' + escapeHTML(item.imageAlt) + '" onerror="this.src=\'assets/images/fallback.svg\'" />' +
          '<div class="hero-slide__scrim"></div>' +
        '</div>'
      );
    }).join('');

    dotsContainer.innerHTML = slides.map(function (item, idx) {
      return '<button type="button" class="hero-dot' + (idx === 0 ? ' is-active' : '') + '" data-dot-idx="' + idx + '" aria-label="Slide ' + (idx + 1) + ': ' + escapeHTML(item.name) + '"></button>';
    }).join('');

    dotsContainer.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-dot-idx]');
      if (!btn) return;
      goToHeroSlide(Number(btn.getAttribute('data-dot-idx')));
    });

    var prevBtn = byId('hero-prev');
    var nextBtn = byId('hero-next');
    if (prevBtn) prevBtn.addEventListener('click', function () { goToHeroSlide(state.heroIndex - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { goToHeroSlide(state.heroIndex + 1); });

    var carousel = byId('hero-carousel');
    if (carousel) {
      carousel.addEventListener('mouseenter', function () { state.heroPaused = true; });
      carousel.addEventListener('mouseleave', function () { state.heroPaused = false; });

      var touchStartX = 0;
      carousel.addEventListener('touchstart', function (e) {
        if (e.changedTouches && e.changedTouches[0]) touchStartX = e.changedTouches[0].clientX;
      }, { passive: true });
      carousel.addEventListener('touchend', function (e) {
        if (!e.changedTouches || !e.changedTouches[0]) return;
        var dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 45) {
          goToHeroSlide(dx < 0 ? state.heroIndex + 1 : state.heroIndex - 1);
        }
      }, { passive: true });
    }

    var totalCountEl = byId('hero-total-count');
    if (totalCountEl) totalCountEl.textContent = CATALOG.length + '+';

    if (state.heroTimer) clearInterval(state.heroTimer);
    state.heroTimer = setInterval(function () {
      if (!state.heroPaused) goToHeroSlide(state.heroIndex + 1);
    }, 6000);

    renderHeroContent();
  }

  function goToHeroSlide(idx) {
    var slides = getHeroSlidesData();
    if (!slides.length) return;
    state.heroIndex = ((idx % slides.length) + slides.length) % slides.length;

    document.querySelectorAll('.hero-slide').forEach(function (el, i) {
      el.classList.toggle('is-active', i === state.heroIndex);
    });
    document.querySelectorAll('.hero-dot').forEach(function (el, i) {
      el.classList.toggle('is-active', i === state.heroIndex);
    });
    renderHeroContent();
  }

  function renderHeroContent() {
    var slides = getHeroSlidesData();
    var current = slides[state.heroIndex];
    var titleEl = byId('hero-dynamic-title');
    var subEl = byId('hero-dynamic-subtitle');
    if (!current || !titleEl || !subEl) return;
    titleEl.textContent = 'VELOCITY DEFENSE · ' + current.name;
    subEl.textContent = pickLoc(current.summary);
  }

  /* ==================== STATS & CATEGORY FILTERS ==================== */
  function getCategoryCounts() {
    var counts = { all: CATALOG.length };
    CATEGORY_ORDER.forEach(function (c) { counts[c] = 0; });
    CATALOG.forEach(function (item) {
      if (counts[item.category] !== undefined) counts[item.category]++;
    });
    return counts;
  }

  function renderStatsRibbon() {
    var el = byId('stats-ribbon');
    if (!el) return;
    var counts = getCategoryCounts();
    el.innerHTML = CATEGORY_ORDER.map(function (cat) {
      return (
        '<button type="button" class="stat-tile" data-stat-cat="' + escapeHTML(cat) + '">' +
          '<div class="stat-tile__num">' + counts[cat] + '</div>' +
          '<div class="stat-tile__label">' + escapeHTML(t('categories.' + cat)) + '</div>' +
        '</button>'
      );
    }).join('');
  }

  function renderCategoryPills() {
    var el = byId('category-pills');
    if (!el) return;
    var counts = getCategoryCounts();
    var html = '<button type="button" class="cat-pill' + (state.category === 'all' && !state.historicalOnly ? ' is-active' : '') + '" data-cat="all">' +
      escapeHTML(t('catalog.all')) + ' <span class="cat-pill__count">' + counts.all + '</span></button>';

    CATEGORY_ORDER.forEach(function (cat) {
      var active = state.category === cat && !state.historicalOnly;
      html += '<button type="button" class="cat-pill' + (active ? ' is-active' : '') + '" data-cat="' + escapeHTML(cat) + '">' +
        escapeHTML(t('categories.' + cat)) + ' <span class="cat-pill__count">' + counts[cat] + '</span></button>';
    });

    html += '<button type="button" class="cat-pill' + (state.historicalOnly ? ' is-active' : '') + '" data-cat="historical">' +
      escapeHTML(t('catalog.historicalOnly')) + '</button>';

    el.innerHTML = html;
  }

  function populateFilterDropdowns() {
    var catSelect = byId('filter-category');
    var subSelect = byId('filter-subcategory');
    var countrySelect = byId('filter-country');
    if (!catSelect || !subSelect || !countrySelect) return;

    var catHtml = '<option value="all">' + escapeHTML(t('catalog.all')) + '</option>';
    CATEGORY_ORDER.forEach(function (cat) {
      catHtml += '<option value="' + escapeHTML(cat) + '">' + escapeHTML(t('categories.' + cat)) + '</option>';
    });
    catSelect.innerHTML = catHtml;
    catSelect.value = state.category;

    var subSet = {};
    CATALOG.forEach(function (item) {
      if (state.category === 'all' || item.category === state.category) {
        if (item.subcategory) subSet[item.subcategory] = true;
      }
    });
    var subHtml = '<option value="all">' + escapeHTML(t('catalog.allSub')) + '</option>';
    Object.keys(subSet).sort().forEach(function (sub) {
      subHtml += '<option value="' + escapeHTML(sub) + '">' + escapeHTML(sub) + '</option>';
    });
    subSelect.innerHTML = subHtml;
    if (!subSet[state.subcategory]) state.subcategory = 'all';
    subSelect.value = state.subcategory;

    var ctrySet = {};
    CATALOG.forEach(function (item) {
      if (item.country) ctrySet[item.country] = true;
    });
    var ctryHtml = '<option value="all">' + escapeHTML(t('catalog.allCountries')) + '</option>';
    Object.keys(ctrySet).sort().forEach(function (ct) {
      ctryHtml += '<option value="' + escapeHTML(ct) + '">' + escapeHTML(ct) + '</option>';
    });
    countrySelect.innerHTML = ctryHtml;
    countrySelect.value = state.country;

    var sortEl = byId('filter-sort');
    if (sortEl) sortEl.value = state.sort;
  }

  /* ==================== CARD RENDERING ==================== */
  function buildCardHTML(item) {
    var isFav = state.favorites.indexOf(item.id) !== -1;
    var isCmp = state.compare.indexOf(item.id) !== -1;
    var specKeys = Object.keys(item.specs || {});
    var sp1 = specKeys[0] ? '<div><span>' + escapeHTML(specKeys[0]) + '</span><strong>' + escapeHTML(item.specs[specKeys[0]]) + '</strong></div>' : '';
    var sp2 = specKeys[1] ? '<div><span>' + escapeHTML(specKeys[1]) + '</span><strong>' + escapeHTML(item.specs[specKeys[1]]) + '</strong></div>' : '';

    return (
      '<article class="tech-card" data-id="' + escapeHTML(item.id) + '">' +
        '<div class="tech-card__media">' +
          '<img class="tech-card__img" src="' + escapeHTML(safeUrl(item.image)) + '" alt="' + escapeHTML(item.imageAlt) + '" loading="lazy" onerror="this.src=\'assets/images/fallback.svg\'" />' +
          '<div class="tech-card__badges">' +
            '<span class="tech-card__tag">' + escapeHTML(t('categories.' + item.category)) + '</span>' +
            '<span class="tech-card__tag">' + escapeHTML(item.year) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="tech-card__body">' +
          '<div class="tech-card__meta">' +
            '<span>' + escapeHTML(item.country) + '</span>' +
            '<span>' + escapeHTML(item.model) + '</span>' +
          '</div>' +
          '<h3 class="tech-card__title">' + escapeHTML(item.name) + '</h3>' +
          '<p class="tech-card__desc">' + escapeHTML(pickLoc(item.summary)) + '</p>' +
          '<div class="tech-card__specs">' + sp1 + sp2 + '</div>' +
          '<div class="tech-card__actions">' +
            '<button type="button" class="btn btn--primary btn--sm" style="flex:1;" data-action="detail" data-id="' + escapeHTML(item.id) + '">' + escapeHTML(t('catalog.detailsBtn')) + '</button>' +
            '<button type="button" class="btn btn--ghost btn--sm' + (isCmp ? ' is-active' : '') + '" data-action="compare" data-id="' + escapeHTML(item.id) + '">' + escapeHTML(isCmp ? t('catalog.comparedBtn') : t('catalog.compareBtn')) + '</button>' +
            '<button type="button" class="btn btn--ghost btn--sm' + (isFav ? ' is-active' : '') + '" data-action="favorite" data-id="' + escapeHTML(item.id) + '" aria-label="' + escapeHTML(t('catalog.favBtn')) + '">' + (isFav ? '♥' : '♡') + '</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  /* ==================== HIGHLIGHTS ==================== */
  function renderHighlights() {
    var grid = byId('highlights-grid');
    if (!grid) return;
    var list = CATALOG.slice();

    if (state.highlightTab === 'popular') {
      list.sort(function (a, b) { return getItemViews(b) - getItemViews(a); });
    } else if (state.highlightTab === 'new') {
      list = list.filter(function (i) { return i.isNew; });
      if (list.length < 4) list = CATALOG.slice().sort(function (a, b) { return b.year - a.year; });
    } else {
      list = list.filter(function (i) { return i.isHistorical; });
      list.sort(function (a, b) { return a.year - b.year; });
    }

    grid.innerHTML = list.slice(0, 4).map(buildCardHTML).join('');
  }

  /* ==================== MAIN CATALOG FILTERING & PAGINATION ==================== */
  function getFilteredCatalog() {
    var q = state.search.trim().toLowerCase();
    var filtered = CATALOG.filter(function (item) {
      if (state.historicalOnly && !item.isHistorical) return false;
      if (state.category !== 'all' && item.category !== state.category) return false;
      if (state.subcategory !== 'all' && item.subcategory !== state.subcategory) return false;
      if (state.country !== 'all' && item.country !== state.country) return false;
      if (q) {
        var hay = [
          item.name, item.model, item.manufacturer, item.country,
          item.category, item.subcategory, item.era, String(item.year),
          pickLoc(item.summary)
        ].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    filtered.sort(function (a, b) {
      if (state.sort === 'newest') return b.year - a.year;
      if (state.sort === 'oldest') return a.year - b.year;
      if (state.sort === 'az') return a.name.localeCompare(b.name);
      return getItemViews(b) - getItemViews(a);
    });

    return filtered;
  }

  function renderCatalog() {
    var grid = byId('catalog-grid');
    var emptyEl = byId('catalog-empty');
    var countEl = byId('catalog-result-count');
    var pagEl = byId('pagination-bar');
    if (!grid || !emptyEl || !countEl || !pagEl) return;

    var list = getFilteredCatalog();
    var totalPages = Math.max(1, Math.ceil(list.length / state.perPage));
    if (state.page > totalPages) state.page = totalPages;

    var start = (state.page - 1) * state.perPage;
    var slice = list.slice(start, start + state.perPage);

    countEl.textContent = t('catalog.showing') + ' ' + slice.length + ' ' + t('catalog.of') + ' ' + list.length + ' ' + t('catalog.items');

    if (list.length === 0) {
      grid.innerHTML = '';
      emptyEl.classList.remove('hidden-section');
      pagEl.innerHTML = '';
      return;
    }

    emptyEl.classList.add('hidden-section');
    grid.innerHTML = slice.map(buildCardHTML).join('');
    renderPagination(totalPages);
  }

  function renderPagination(totalPages) {
    var pagEl = byId('pagination-bar');
    if (!pagEl) return;
    if (totalPages <= 1) {
      pagEl.innerHTML = '';
      return;
    }

    var btns = [];
    btns.push('<button type="button" class="btn btn--ghost btn--sm" data-page="' + Math.max(1, state.page - 1) + '"' + (state.page === 1 ? ' disabled' : '') + '>‹</button>');

    for (var p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || Math.abs(p - state.page) <= 2) {
        btns.push('<button type="button" class="btn btn--ghost btn--sm' + (p === state.page ? ' is-active' : '') + '" data-page="' + p + '">' + p + '</button>');
      } else if (Math.abs(p - state.page) === 3) {
        btns.push('<span style="color:var(--text-muted);padding:0 4px;">…</span>');
      }
    }

    btns.push('<button type="button" class="btn btn--ghost btn--sm" data-page="' + Math.min(totalPages, state.page + 1) + '"' + (state.page === totalPages ? ' disabled' : '') + '>›</button>');
    pagEl.innerHTML = btns.join('');
  }

  /* ==================== GRENADES EDUCATIONAL SECTION ==================== */
  function renderGrenadesSection() {
    var grid = byId('grenades-grid');
    if (!grid) return;
    var items = CATALOG.filter(function (i) { return i.category === 'grenades'; });
    grid.innerHTML = items.map(buildCardHTML).join('');
  }

  /* ==================== COMPARISON MATRIX ==================== */
  function renderComparison() {
    var tray = byId('compare-tray');
    var matrix = byId('compare-matrix-container');
    if (!tray || !matrix) return;

    var selected = state.compare.map(function (id) {
      return CATALOG.find(function (i) { return i.id === id; });
    }).filter(Boolean);

    var slotsHtml = '';
    for (var i = 0; i < 4; i++) {
      var item = selected[i];
      if (item) {
        slotsHtml +=
          '<div class="compare-slot">' +
            '<div class="compare-slot__info">' +
              '<img src="' + escapeHTML(safeUrl(item.image)) + '" alt="' + escapeHTML(item.name) + '" onerror="this.src=\'assets/images/fallback.svg\'" />' +
              '<div><strong>' + escapeHTML(item.name) + '</strong><span>' + escapeHTML(item.country) + ' · ' + escapeHTML(item.year) + '</span></div>' +
            '</div>' +
            '<button type="button" class="icon-btn" data-remove-compare="' + escapeHTML(item.id) + '" aria-label="Remove">✕</button>' +
          '</div>';
      } else {
        slotsHtml += '<div class="compare-slot compare-slot--empty">' + escapeHTML(t('compare.emptySlot')) + '</div>';
      }
    }
    tray.innerHTML = slotsHtml;

    if (selected.length < 2) {
      matrix.innerHTML = '<div class="empty-state"><p>' + escapeHTML(t('compare.needTwo')) + '</p></div>';
      return;
    }

    var rows = [
      { label: t('compare.rowImage'), fn: function (it) { return '<img class="compare-table__img" src="' + escapeHTML(safeUrl(it.image)) + '" alt="' + escapeHTML(it.name) + '" onerror="this.src=\'assets/images/fallback.svg\'" />'; } },
      { label: t('compare.rowName'), fn: function (it) { return '<strong>' + escapeHTML(it.name) + '</strong>'; } },
      { label: t('compare.rowModel'), fn: function (it) { return escapeHTML(it.model); } },
      { label: t('compare.rowMfr'), fn: function (it) { return escapeHTML(it.manufacturer); } },
      { label: t('compare.rowCountry'), fn: function (it) { return escapeHTML(it.country); } },
      { label: t('compare.rowYear'), fn: function (it) { return escapeHTML(it.year + ' (' + it.era + ')'); } },
      { label: t('compare.rowCategory'), fn: function (it) { return escapeHTML(t('categories.' + it.category) + ' · ' + it.subcategory); } },
      { label: t('compare.rowDimensions'), fn: function (it) { return escapeHTML(it.dimensions); } },
      { label: t('compare.rowWeight'), fn: function (it) { return escapeHTML(it.weight); } },
      { label: t('compare.rowCrew'), fn: function (it) { return escapeHTML(it.crew); } },
      {
        label: t('compare.rowSpecs'),
        fn: function (it) {
          return Object.keys(it.specs || {}).map(function (k) {
            return '<div><span style="color:var(--text-muted);">' + escapeHTML(k) + ':</span> <strong>' + escapeHTML(it.specs[k]) + '</strong></div>';
          }).join('');
        }
      },
      { label: t('compare.rowDiff'), fn: function (it) { return escapeHTML(pickLoc(it.summary)); } }
    ];

    var headCols = '<th>' + escapeHTML(t('compare.rowCategory')) + '</th>' + selected.map(function (it) {
      return '<th>' + escapeHTML(it.name) + '</th>';
    }).join('');

    var bodyRows = rows.map(function (r) {
      return '<tr><th>' + escapeHTML(r.label) + '</th>' + selected.map(function (it) {
        return '<td>' + r.fn(it) + '</td>';
      }).join('') + '</tr>';
    }).join('');

    matrix.innerHTML =
      '<div class="table-scroll"><table class="compare-table"><thead><tr>' + headCols + '</tr></thead><tbody>' + bodyRows + '</tbody></table></div>';
  }

  /* ==================== NUCLEAR TECHNOLOGY & HISTORY ==================== */
  function renderNuclearSection() {
    var discEl = byId('nuclear-disclaimer');
    if (discEl && NUCLEAR.disclaimer) discEl.textContent = pickLoc(NUCLEAR.disclaimer);

    document.querySelectorAll('[data-nuclear-tab]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-nuclear-tab') === state.nuclearTab);
    });

    var container = byId('nuclear-panel-content');
    if (!container) return;

    if (state.nuclearTab === 'missiles') {
      container.innerHTML = '<div class="nuclear-grid">' + (NUCLEAR.missiles || []).map(function (m) {
        return (
          '<article class="tech-card">' +
            '<div class="tech-card__media">' +
              '<img class="tech-card__img" src="' + escapeHTML(safeUrl(m.image)) + '" alt="' + escapeHTML(m.name) + '" loading="lazy" onerror="this.src=\'assets/images/fallback.svg\'" />' +
              '<div class="tech-card__badges"><span class="tech-card__tag">' + escapeHTML(m.country) + '</span><span class="tech-card__tag">' + escapeHTML(m.era) + '</span></div>' +
            '</div>' +
            '<div class="tech-card__body">' +
              '<h3 class="tech-card__title">' + escapeHTML(m.name) + ' <small style="color:var(--text-muted);font-weight:400;">(' + escapeHTML(m.model) + ')</small></h3>' +
              '<div style="font-family:monospace;font-size:0.75rem;color:var(--text-muted);">' + escapeHTML(m.specs) + '</div>' +
              '<p class="tech-card__desc" style="-webkit-line-clamp:unset;">' + escapeHTML(pickLoc(m.history)) + '</p>' +
              '<div class="notice-banner" style="margin:0;padding:10px 12px;font-size:0.8rem;">' + escapeHTML(pickLoc(m.security)) + '</div>' +
              '<a class="btn btn--ghost btn--sm" href="' + escapeHTML(safeUrl(m.source)) + '" target="_blank" rel="noopener noreferrer">' + escapeHTML(t('modal.sourcesTitle')) + ' ↗</a>' +
            '</div>' +
          '</article>'
        );
      }).join('') + '</div>';
      return;
    }

    if (state.nuclearTab === 'history') {
      container.innerHTML = '<div class="nuclear-grid">' + (NUCLEAR.historyChapters || []).map(function (ch) {
        return '<article class="info-panel"><h3>' + escapeHTML(pickLoc(ch.title)) + '</h3><p>' + escapeHTML(pickLoc(ch.body)) + '</p></article>';
      }).join('') + '</div>';
      return;
    }

    if (state.nuclearTab === 'tests') {
      var rows = (NUCLEAR.tests || []).map(function (tst) {
        return (
          '<tr>' +
            '<td><strong>' + escapeHTML(tst.name) + '</strong><br><small style="color:var(--text-muted);">' + escapeHTML(tst.location) + '</small></td>' +
            '<td>' + escapeHTML(tst.country) + '</td>' +
            '<td><strong>' + escapeHTML(tst.year) + '</strong></td>' +
            '<td>' + escapeHTML(tst.context) + '</td>' +
            '<td>' + escapeHTML(tst.impact) + '</td>' +
            '<td>' + escapeHTML(tst.treaty) + '</td>' +
          '</tr>'
        );
      }).join('');
      container.innerHTML =
        '<div class="table-scroll"><table class="data-table"><thead><tr>' +
          '<th>' + escapeHTML(t('nuclear.thName')) + '</th>' +
          '<th>' + escapeHTML(t('nuclear.thCountry')) + '</th>' +
          '<th>' + escapeHTML(t('nuclear.thYear')) + '</th>' +
          '<th>' + escapeHTML(t('nuclear.thContext')) + '</th>' +
          '<th>' + escapeHTML(t('nuclear.thImpact')) + '</th>' +
          '<th>' + escapeHTML(t('nuclear.thTreaty')) + '</th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>';
      return;
    }

    if (state.nuclearTab === 'treaties') {
      container.innerHTML = '<div class="nuclear-grid">' + (NUCLEAR.treaties || []).map(function (tr) {
        return (
          '<article class="tech-card">' +
            '<div class="tech-card__media"><img class="tech-card__img" src="' + escapeHTML(safeUrl(tr.image)) + '" alt="' + escapeHTML(tr.name) + '" loading="lazy" onerror="this.src=\'assets/images/fallback.svg\'" />' +
              '<div class="tech-card__badges"><span class="tech-card__tag">' + escapeHTML(tr.code) + '</span></div>' +
            '</div>' +
            '<div class="tech-card__body"><h3 class="tech-card__title">' + escapeHTML(tr.name) + '</h3><p>' + escapeHTML(pickLoc(tr.summary)) + '</p></div>' +
          '</article>'
        );
      }).join('') + '</div>';
      return;
    }

    if (state.nuclearTab === 'map') {
      var sites = NUCLEAR.mapSites || [];
      var pinsSvg = sites.map(function (s, idx) {
        var color = s.type.indexOf('Diplomacy') !== -1 ? '#52b788' : (s.type.indexOf('Closed') !== -1 ? '#d4a853' : '#e2e8f0');
        return (
          '<g class="map-pin" data-map-idx="' + idx + '" tabindex="0" role="button" aria-label="' + escapeHTML(s.name) + '">' +
            '<circle cx="' + s.x + '" cy="' + s.y + '" r="10" fill="' + color + '" fill-opacity="0.22" />' +
            '<circle cx="' + s.x + '" cy="' + s.y + '" r="5" fill="' + color + '" stroke="#060709" stroke-width="1.5" />' +
          '</g>'
        );
      }).join('');

      container.innerHTML =
        '<div class="map-wrapper">' +
          '<p style="color:#94a3b8;font-size:0.84rem;margin:0 0 12px;">' + escapeHTML(t('nuclear.mapNote')) + '</p>' +
          '<svg class="nuclear-map-svg" viewBox="0 0 1000 460" role="img" aria-label="Historical Nuclear Events and Treaties World Map">' +
            '<rect width="1000" height="460" fill="#070a0f" rx="14" />' +
            '<g stroke="#1b2230" stroke-width="1">' +
              '<line x1="0" y1="115" x2="1000" y2="115" /><line x1="0" y1="230" x2="1000" y2="230" /><line x1="0" y1="345" x2="1000" y2="345" />' +
              '<line x1="250" y1="0" x2="250" y2="460" /><line x1="500" y1="0" x2="500" y2="460" /><line x1="750" y1="0" x2="750" y2="460" />' +
            '</g>' +
            '<!-- Stylized Continent Silhouettes (Historical Reference) -->' +
            '<g fill="#161c26" stroke="#2c3648" stroke-width="1.2">' +
              '<path d="M90,70 L280,55 L320,120 L250,195 L180,210 L125,155 Z" />' + /* North America */
              '<path d="M235,220 L330,235 L360,315 L295,415 L250,360 Z" />' + /* South America */
              '<path d="M450,70 L570,60 L585,135 L465,145 Z" />' + /* Europe */
              '<path d="M455,155 L585,155 L615,245 L555,365 L490,310 L445,225 Z" />' + /* Africa */
              '<path d="M580,55 L865,65 L905,165 L805,220 L660,215 L590,145 Z" />' + /* Asia */
              '<path d="M760,285 L885,280 L895,365 L780,360 Z" />' + /* Australia */
            '</g>' +
            pinsSvg +
          '</svg>' +
          '<div class="map-detail-card" id="map-detail-card">' +
            '<strong>' + escapeHTML(t('nuclear.mapPrompt')) + '</strong>' +
            '<p style="margin:6px 0 0;color:var(--text-secondary);">' + escapeHTML(sites[0] ? (sites[0].name + ' — ' + sites[0].note) : '') + '</p>' +
          '</div>' +
        '</div>';

      container.querySelectorAll('.map-pin').forEach(function (pin) {
        var handler = function () {
          var s = sites[Number(pin.getAttribute('data-map-idx'))];
          var card = byId('map-detail-card');
          if (s && card) {
            card.innerHTML =
              '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">' +
                '<strong>' + escapeHTML(s.name) + ' (' + escapeHTML(s.country) + ')</strong>' +
                '<span class="tech-card__tag">' + escapeHTML(s.type) + ' · ' + escapeHTML(s.year) + '</span>' +
              '</div>' +
              '<p style="margin:8px 0 0;color:var(--text-secondary);">' + escapeHTML(s.note) + '</p>';
          }
        };
        pin.addEventListener('click', handler);
        pin.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handler(); } });
      });
    }
  }

  /* ==================== FAVORITES ==================== */
  function renderFavorites() {
    var badge = byId('fav-count-badge');
    if (badge) badge.textContent = String(state.favorites.length);

    var grid = byId('favorites-grid');
    var empty = byId('favorites-empty');
    if (!grid || !empty) return;

    var favItems = state.favorites.map(function (id) {
      return CATALOG.find(function (i) { return i.id === id; });
    }).filter(Boolean);

    if (!favItems.length) {
      grid.innerHTML = '';
      empty.classList.remove('hidden-section');
      return;
    }

    empty.classList.add('hidden-section');
    grid.innerHTML = favItems.map(buildCardHTML).join('');
  }

  function toggleFavorite(id) {
    var idx = state.favorites.indexOf(id);
    if (idx === -1) {
      state.favorites.push(id);
      showToast(t('toasts.favAdded'));
    } else {
      state.favorites.splice(idx, 1);
      showToast(t('toasts.favRemoved'));
    }
    saveJsonStorage(STORAGE_KEYS.favorites, state.favorites);
    renderFavorites();
    renderCatalog();
    renderHighlights();
    renderGrenadesSection();
    if (state.activeModalItemId === id) openDetailModal(id, true);
  }

  function toggleCompare(id) {
    var idx = state.compare.indexOf(id);
    if (idx === -1) {
      if (state.compare.length >= 4) {
        showToast(t('toasts.cmpFull'));
        return;
      }
      state.compare.push(id);
      showToast(t('toasts.cmpAdded'));
    } else {
      state.compare.splice(idx, 1);
      showToast(t('toasts.cmpRemoved'));
    }
    saveJsonStorage(STORAGE_KEYS.compare, state.compare);
    renderComparison();
    renderCatalog();
    renderHighlights();
    renderGrenadesSection();
    if (state.activeModalItemId === id) openDetailModal(id, true);
  }

  /* ==================== DETAIL MODAL ==================== */
  function openDetailModal(id, skipViewIncrement) {
    var item = CATALOG.find(function (i) { return i.id === id; });
    if (!item) return;

    if (!skipViewIncrement) {
      state.viewCounts[id] = Number(state.viewCounts[id] || 0) + 1;
      saveJsonStorage(STORAGE_KEYS.views, state.viewCounts);
    }

    state.activeModalItemId = id;
    var modal = byId('detail-modal');
    var body = byId('modal-body-content');
    var eyebrow = byId('modal-item-eyebrow');
    if (!modal || !body) return;

    if (eyebrow) eyebrow.textContent = t('categories.' + item.category) + ' · ' + item.subcategory;

    var isFav = state.favorites.indexOf(item.id) !== -1;
    var isCmp = state.compare.indexOf(item.id) !== -1;

    var specBlocks = [
      { k: t('modal.mfr'), v: item.manufacturer },
      { k: t('modal.country'), v: item.country },
      { k: t('modal.year'), v: item.year + ' (' + item.era + ')' },
      { k: t('modal.dimensions'), v: item.dimensions },
      { k: t('modal.weight'), v: item.weight },
      { k: t('modal.crew'), v: item.crew }
    ];
    Object.keys(item.specs || {}).forEach(function (k) {
      specBlocks.push({ k: k, v: item.specs[k] });
    });

    var sourcesHtml = (item.sources || []).map(function (s) {
      return '<a class="btn btn--ghost btn--sm" href="' + escapeHTML(safeUrl(s)) + '" target="_blank" rel="noopener noreferrer">' + escapeHTML(s.replace(/^https?:\/\//, '').slice(0, 38)) + ' ↗</a>';
    }).join(' ');

    var safetyHtml = item.safetyNote ? '<div class="notice-banner" style="margin:14px 0;"><span>⚠</span><span>' + escapeHTML(pickLoc(item.safetyNote)) + '</span></div>' : '';

    body.innerHTML =
      '<div class="detail-layout">' +
        '<div>' +
          '<div class="detail-layout__media">' +
            '<img src="' + escapeHTML(safeUrl(item.image)) + '" alt="' + escapeHTML(item.imageAlt) + '" onerror="this.src=\'assets/images/fallback.svg\'" />' +
            '<div class="detail-layout__caption">' + escapeHTML(item.imageSource) + ' · ' + escapeHTML(item.imageAlt) + '</div>' +
          '</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;">' +
            '<button type="button" class="btn btn--primary btn--sm" id="modal-ask-ai-btn">✦ ' + escapeHTML(t('modal.askAI')) + '</button>' +
            '<button type="button" class="btn btn--ghost btn--sm' + (isCmp ? ' is-active' : '') + '" data-action="compare" data-id="' + escapeHTML(item.id) + '">' + escapeHTML(isCmp ? t('catalog.comparedBtn') : t('catalog.compareBtn')) + '</button>' +
            '<button type="button" class="btn btn--ghost btn--sm' + (isFav ? ' is-active' : '') + '" data-action="favorite" data-id="' + escapeHTML(item.id) + '">' + (isFav ? '♥ ' : '♡ ') + escapeHTML(t('catalog.favBtn')) + '</button>' +
          '</div>' +
        '</div>' +
        '<div>' +
          '<h2 id="modal-item-title" style="margin:0 0 6px;font-family:\'Space Grotesk\',sans-serif;">' + escapeHTML(item.name) + '</h2>' +
          '<div style="color:var(--text-muted);font-family:monospace;font-size:0.82rem;margin-bottom:12px;">' + escapeHTML(item.model) + '</div>' +
          '<p style="color:var(--text-secondary);line-height:1.6;">' + escapeHTML(pickLoc(item.summary)) + '</p>' +
          '<div class="spec-list">' +
            specBlocks.map(function (b) {
              return '<div class="spec-list__item"><span>' + escapeHTML(b.k) + '</span><strong>' + escapeHTML(b.v) + '</strong></div>';
            }).join('') +
          '</div>' +
          '<h3 style="margin:14px 0 6px;font-size:1rem;">' + escapeHTML(t('modal.historyTitle')) + '</h3>' +
          '<p style="color:var(--text-secondary);font-size:0.9rem;line-height:1.6;">' + escapeHTML(pickLoc(item.history)) + '</p>' +
          safetyHtml +
          '<h3 style="margin:14px 0 8px;font-size:0.92rem;">' + escapeHTML(t('modal.sourcesTitle')) + '</h3>' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;">' + sourcesHtml + '</div>' +
        '</div>' +
      '</div>';

    modal.classList.add('is-open');

    var aiAsk = byId('modal-ask-ai-btn');
    if (aiAsk) {
      aiAsk.addEventListener('click', function () {
        closeDetailModal();
        openAIDrawerWithPrompt(item);
      });
    }
  }

  function closeDetailModal() {
    var modal = byId('detail-modal');
    if (modal) modal.classList.remove('is-open');
    state.activeModalItemId = null;
  }

  /* ==================== AI TECHNOLOGY ASSISTANT ==================== */
  function renderAIWelcomeIfEmpty() {
    var box = byId('ai-messages');
    if (!box) return;
    if (state.aiHistory.length === 0) {
      box.innerHTML = '<div class="ai-msg ai-msg--assistant">' + escapeHTML(t('ai.welcome')) + '</div>';
    }
  }

  function appendAIMessage(role, text) {
    var box = byId('ai-messages');
    if (!box) return null;
    var el = document.createElement('div');
    el.className = 'ai-msg ai-msg--' + role;
    el.textContent = text;
    box.appendChild(el);
    box.scrollTop = box.scrollHeight;
    return el;
  }

  function toggleAIDrawer(open) {
    var drawer = byId('ai-drawer');
    if (!drawer) return;
    var shouldOpen = open !== undefined ? open : !drawer.classList.contains('is-open');
    drawer.classList.toggle('is-open', shouldOpen);
    drawer.setAttribute('aria-hidden', String(!shouldOpen));
    if (shouldOpen) {
      renderAIWelcomeIfEmpty();
      var input = byId('ai-input');
      if (input) input.focus();
    }
  }

  function openAIDrawerWithPrompt(item) {
    toggleAIDrawer(true);
    var input = byId('ai-input');
    if (!input) return;
    var promptMap = {
      uz: item.name + ' (' + item.model + ') tarixi va umumiy texnik xususiyatlari haqida tushuntirib bering.',
      ru: 'Расскажите об истории и основных характеристиках ' + item.name + ' (' + item.model + ').',
      en: 'Explain the history and general technical overview of ' + item.name + ' (' + item.model + ').'
    };
    input.value = promptMap[state.lang] || promptMap.en;
    input.focus();
  }

  function findCatalogMatchesForQuery(q) {
    var low = q.toLowerCase();
    return CATALOG.filter(function (it) {
      return low.indexOf(it.name.toLowerCase()) !== -1 || low.indexOf(it.model.toLowerCase()) !== -1;
    }).slice(0, 3);
  }

  function handleAISubmit(e) {
    e.preventDefault();
    var input = byId('ai-input');
    var sendBtn = byId('ai-send-btn');
    if (!input) return;

    var question = input.value.trim();
    if (!question) {
      showToast(t('ai.emptyErr'));
      return;
    }

    input.value = '';
    appendAIMessage('user', question);
    state.aiHistory.push({ role: 'user', content: question });

    var loadingEl = appendAIMessage('assistant', t('ai.thinking'));
    if (sendBtn) sendBtn.disabled = true;

    var matched = findCatalogMatchesForQuery(question);
    var apiUrl = window.location.protocol === 'file:' ? 'http://localhost:3000/api/ai/chat' : '/api/ai/chat';

    fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: question,
        language: state.lang,
        history: state.aiHistory.slice(-6),
        matchedItems: matched.map(function (m) {
          return {
            id: m.id, name: m.name, model: m.model, manufacturer: m.manufacturer,
            country: m.country, year: m.year, category: m.category,
            dimensions: m.dimensions, weight: m.weight, crew: m.crew,
            specs: m.specs, summary: pickLoc(m.summary), history: pickLoc(m.history)
          };
        })
      })
    })
      .then(function (res) {
        return res.json().then(function (data) { return { ok: res.ok, data: data }; });
      })
      .then(function (result) {
        if (result.ok && result.data && result.data.reply) {
          if (loadingEl) loadingEl.textContent = result.data.reply;
          state.aiHistory.push({ role: 'assistant', content: result.data.reply });
        } else {
          var errMsg = (result.data && result.data.error) ? result.data.error : 'AI service error.';
          if (loadingEl) loadingEl.textContent = buildLocalCatalogFallbackReply(question, matched, errMsg);
        }
      })
      .catch(function () {
        if (loadingEl) loadingEl.textContent = buildLocalCatalogFallbackReply(question, matched, 'Backend offline');
      })
      .finally(function () {
        if (sendBtn) sendBtn.disabled = false;
      });
  }

  function buildLocalCatalogFallbackReply(question, matched, reason) {
    if (matched.length > 0) {
      var m = matched[0];
      return m.name + ' (' + m.model + ', ' + m.country + ', ' + m.year + ')\n' +
        pickLoc(m.summary) + '\n' + pickLoc(m.history) +
        '\n\n[API Info: ' + reason + ' — showing verified local catalog record]';
    }
    var hints = {
      uz: 'AI backend serveri hozir ulanmagan (' + reason + '). Serverni ishga tushirish uchun "npm install && npm start" buyrugʻini bajaring va .env faylida OPENAI_API_KEY kiriting. Katalogdagi aniq model nomini yozsangiz, lokal arxivdan maʼlumot chiqarib beraman.',
      ru: 'Сервер AI-ассистента сейчас недоступен (' + reason + '). Для работы API запустите "npm install && npm start" и укажите OPENAI_API_KEY в .env. При упоминании модели из каталога я могу показать её архивную карточку.',
      en: 'AI backend API is currently offline (' + reason + '). Run "npm install && npm start" and set OPENAI_API_KEY in .env for live AI answers. Mention any model from the catalog to inspect its local archive summary.'
    };
    return hints[state.lang] || hints.en;
  }

  /* ==================== ROUTING & 404 CHECK ==================== */
  function handleHashRoute() {
    var hash = window.location.hash || '#hero';
    var sec404 = byId('section-404');
    var primary = byId('primary-views');
    if (!sec404 || !primary) return;

    var validHashes = ['#hero', '#highlights', '#catalog', '#grenades-edu', '#compare', '#nuclear', '#favorites', ''];
    if (hash.indexOf('#item/') === 0) {
      var itemId = hash.slice(6);
      var exists = CATALOG.some(function (i) { return i.id === itemId; });
      if (exists) {
        sec404.classList.add('hidden-section');
        primary.classList.remove('hidden-section');
        openDetailModal(itemId);
        return;
      }
      show404();
      return;
    }

    if (hash.indexOf('#category/') === 0) {
      var cat = hash.slice(10);
      if (CATEGORY_ORDER.indexOf(cat) !== -1) {
        sec404.classList.add('hidden-section');
        primary.classList.remove('hidden-section');
        selectCategory(cat);
        var catEl = byId('catalog');
        if (catEl) catEl.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      show404();
      return;
    }

    if (validHashes.indexOf(hash) !== -1) {
      sec404.classList.add('hidden-section');
      primary.classList.remove('hidden-section');
    } else {
      show404();
    }
  }

  function show404() {
    var sec404 = byId('section-404');
    var primary = byId('primary-views');
    if (sec404 && primary) {
      primary.classList.add('hidden-section');
      sec404.classList.remove('hidden-section');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function selectCategory(cat) {
    if (cat === 'historical') {
      state.historicalOnly = true;
      state.category = 'all';
    } else {
      state.historicalOnly = false;
      state.category = cat || 'all';
    }
    state.subcategory = 'all';
    state.page = 1;
    populateFilterDropdowns();
    renderCategoryPills();
    renderCatalog();
  }

  function clearFilters() {
    state.search = '';
    state.category = 'all';
    state.subcategory = 'all';
    state.country = 'all';
    state.historicalOnly = false;
    state.sort = 'popular';
    state.page = 1;
    var sInput = byId('search-input');
    if (sInput) sInput.value = '';
    populateFilterDropdowns();
    renderCategoryPills();
    renderCatalog();
    showToast(t('toasts.filtersCleared'));
  }

  /* ==================== EVENT BINDINGS ==================== */
  function bindEvents() {
    // Delegated clicks for cards, pills, stats, pagination, nav
    document.addEventListener('click', function (e) {
      var actionBtn = e.target.closest('[data-action]');
      if (actionBtn) {
        var act = actionBtn.getAttribute('data-action');
        var id = actionBtn.getAttribute('data-id');
        if (act === 'detail') openDetailModal(id);
        if (act === 'favorite') toggleFavorite(id);
        if (act === 'compare') toggleCompare(id);
        return;
      }

      var rmCmp = e.target.closest('[data-remove-compare]');
      if (rmCmp) {
        toggleCompare(rmCmp.getAttribute('data-remove-compare'));
        return;
      }

      var pill = e.target.closest('[data-cat]');
      if (pill) {
        selectCategory(pill.getAttribute('data-cat'));
        return;
      }

      var stat = e.target.closest('[data-stat-cat]');
      if (stat) {
        selectCategory(stat.getAttribute('data-stat-cat'));
        return;
      }

      var pg = e.target.closest('[data-page]');
      if (pg && !pg.disabled) {
        state.page = Number(pg.getAttribute('data-page')) || 1;
        renderCatalog();
        var catSec = byId('catalog');
        if (catSec) catSec.scrollIntoView({ behavior: 'smooth' });
        return;
      }

      var hl = e.target.closest('[data-highlight]');
      if (hl) {
        state.highlightTab = hl.getAttribute('data-highlight');
        document.querySelectorAll('[data-highlight]').forEach(function (b) {
          b.classList.toggle('is-active', b === hl);
        });
        renderHighlights();
        return;
      }

      var nuc = e.target.closest('[data-nuclear-tab]');
      if (nuc) {
        state.nuclearTab = nuc.getAttribute('data-nuclear-tab');
        renderNuclearSection();
        return;
      }

      var navEl = e.target.closest('[data-nav]');
      if (navEl) {
        var navVal = navEl.getAttribute('data-nav');
        if (navVal.indexOf('cat:') === 0) {
          selectCategory(navVal.slice(4));
        } else if (navVal === 'historical') {
          selectCategory('historical');
        } else if (navVal === 'grenades') {
          var grSec = byId('grenades-edu');
          if (grSec) grSec.scrollIntoView({ behavior: 'smooth' });
        }
        closeMobileDrawer();
      }
    });

    // Search & filter inputs
    var searchInput = byId('search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.search = searchInput.value;
        state.page = 1;
        renderCatalog();
      });
    }

    var filterCat = byId('filter-category');
    if (filterCat) {
      filterCat.addEventListener('change', function () {
        selectCategory(filterCat.value);
      });
    }

    var filterSub = byId('filter-subcategory');
    if (filterSub) {
      filterSub.addEventListener('change', function () {
        state.subcategory = filterSub.value;
        state.page = 1;
        renderCatalog();
      });
    }

    var filterCountry = byId('filter-country');
    if (filterCountry) {
      filterCountry.addEventListener('change', function () {
        state.country = filterCountry.value;
        state.page = 1;
        renderCatalog();
      });
    }

    var filterSort = byId('filter-sort');
    if (filterSort) {
      filterSort.addEventListener('change', function () {
        state.sort = filterSort.value;
        state.page = 1;
        renderCatalog();
      });
    }

    var clearBtn = byId('clear-filters-btn');
    if (clearBtn) clearBtn.addEventListener('click', clearFilters);
    var emptyClearBtn = byId('empty-clear-btn');
    if (emptyClearBtn) emptyClearBtn.addEventListener('click', clearFilters);

    var clearCmpBtn = byId('clear-compare-btn');
    if (clearCmpBtn) {
      clearCmpBtn.addEventListener('click', function () {
        state.compare = [];
        saveJsonStorage(STORAGE_KEYS.compare, state.compare);
        renderComparison();
        renderCatalog();
      });
    }

    // Language switcher
    document.querySelectorAll('.lang-switcher__btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.lang = btn.getAttribute('data-lang');
        saveStorage(STORAGE_KEYS.lang, state.lang);
        applyTranslations();
        showToast(t('toasts.langChanged'));
      });
    });

    // Theme toggle
    var themeBtn = byId('theme-toggle-btn');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        saveStorage(STORAGE_KEYS.theme, state.theme);
        applyTheme();
      });
    }

    // Search quick focus button
    var navSearch = byId('nav-search-btn');
    if (navSearch) {
      navSearch.addEventListener('click', function () {
        var s = byId('search-input');
        if (s) {
          s.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(function () { s.focus(); }, 350);
        }
      });
    }

    // Mobile drawer
    var hamBtn = byId('hamburger-btn');
    var closeDrawerBtn = byId('close-drawer-btn');
    var drawer = byId('mobile-drawer');
    if (hamBtn && drawer) {
      hamBtn.addEventListener('click', function () {
        drawer.classList.add('is-open');
        drawer.setAttribute('aria-hidden', 'false');
        hamBtn.setAttribute('aria-expanded', 'true');
      });
    }
    if (closeDrawerBtn) closeDrawerBtn.addEventListener('click', closeMobileDrawer);
    if (drawer) {
      drawer.addEventListener('click', function (e) {
        if (e.target === drawer) closeMobileDrawer();
      });
    }

    // Modal close
    var closeModalBtn = byId('close-modal-btn');
    var detailModal = byId('detail-modal');
    if (closeModalBtn) closeModalBtn.addEventListener('click', closeDetailModal);
    if (detailModal) {
      detailModal.addEventListener('click', function (e) {
        if (e.target === detailModal) closeDetailModal();
      });
    }

    // AI Assistant controls
    var navAiBtn = byId('nav-ai-btn');
    var heroAiBtn = byId('hero-cta-ai');
    var fabAiBtn = byId('ai-fab');
    var closeAiBtn = byId('close-ai-btn');
    var aiForm = byId('ai-form');

    if (navAiBtn) navAiBtn.addEventListener('click', function () { toggleAIDrawer(); });
    if (heroAiBtn) heroAiBtn.addEventListener('click', function () { toggleAIDrawer(true); });
    if (fabAiBtn) fabAiBtn.addEventListener('click', function () { toggleAIDrawer(); });
    if (closeAiBtn) closeAiBtn.addEventListener('click', function () { toggleAIDrawer(false); });
    if (aiForm) aiForm.addEventListener('submit', handleAISubmit);

    // 404 Back Home
    var btn404 = byId('btn-404-home');
    if (btn404) {
      btn404.addEventListener('click', function () {
        window.location.hash = '#hero';
      });
    }

    // Escape key closes modals/drawers
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeDetailModal();
        toggleAIDrawer(false);
        closeMobileDrawer();
      }
    });

    // Back to top
    var topBtn = byId('back-to-top');
    window.addEventListener('scroll', function () {
      if (topBtn) topBtn.classList.toggle('is-visible', window.scrollY > 450);
    }, { passive: true });
    if (topBtn) {
      topBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // Offline / Online detection
    function updateOnlineStatus() {
      var bar = byId('offline-banner');
      if (bar) bar.classList.toggle('is-visible', !navigator.onLine);
    }
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    updateOnlineStatus();

    window.addEventListener('hashchange', handleHashRoute);
  }

  function closeMobileDrawer() {
    var drawer = byId('mobile-drawer');
    var ham = byId('hamburger-btn');
    if (drawer) {
      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
    }
    if (ham) ham.setAttribute('aria-expanded', 'false');
  }

  /* ==================== INIT ==================== */
  function init() {
    applyTheme();
    initHeroCarousel();
    applyTranslations();
    bindEvents();
    handleHashRoute();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
