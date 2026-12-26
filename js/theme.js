/**
 * FinFlow Theme Controller (Dark / Light Mode)
 * - Runs synchronously in <head> before paint to prevent dark/light FOUC
 * - Persists user choice in localStorage ('finflow_theme')
 * - Swaps Logo2.png <-> Logo2-light.png automatically
 * - Mounts compact Sun/Moon toggle button in navbar and dashboard topbar
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'finflow_theme';
  const DARK_LOGO = 'assets/icons/Logo2.png';
  const LIGHT_LOGO = 'assets/icons/Logo2-light.png';

  const SUN_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2.5 12h2M19.5 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';
  const MOON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>';

  function readTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch (_) {
      return 'dark';
    }
  }

  function applyAttr(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta && document.head) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    if (meta) {
      meta.setAttribute('content', theme === 'light' ? '#F4F7FB' : '#070B1A');
    }
  }

  function syncLogos(theme) {
    const target = theme === 'light' ? LIGHT_LOGO : DARK_LOGO;
    document.querySelectorAll('img[src*="Logo2"]').forEach((img) => {
      if (img.getAttribute('src') !== target) {
        img.setAttribute('src', target);
      }
    });
  }

  function syncButtons(theme) {
    const isLight = theme === 'light';
    document.querySelectorAll('.theme-toggle-btn').forEach((btn) => {
      btn.innerHTML = isLight ? MOON_SVG : SUN_SVG;
      btn.removeAttribute('aria-pressed');
      const label = isLight ? 'Chuyển sang Dark Mode' : 'Chuyển sang Light Mode';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
    });
  }

  function setTheme(theme) {
    const next = theme === 'light' ? 'light' : 'dark';
    applyAttr(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch (_) {}
    syncLogos(next);
    syncButtons(next);
    document.dispatchEvent(new CustomEvent('finflow-theme-change', { detail: { theme: next } }));
    return next;
  }

  function toggleTheme() {
    return setTheme(readTheme() === 'light' ? 'dark' : 'light');
  }

  function createToggleBtn(extraClass) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = extraClass ? `theme-toggle-btn ${extraClass}` : 'theme-toggle-btn';
    btn.addEventListener('click', () => toggleTheme());
    return btn;
  }

  function mountToggles() {
    const headerInner = document.querySelector('.site-header .header-inner');
    if (headerInner && !headerInner.querySelector('.theme-toggle-btn')) {
      const btn = createToggleBtn('theme-toggle-btn--nav');
      const mobileToggle = headerInner.querySelector('#mobileToggle');
      if (mobileToggle) {
        headerInner.insertBefore(btn, mobileToggle);
      } else {
        headerInner.appendChild(btn);
      }
    }

    const dashActions = document.querySelector('.dash-topbar-actions');
    if (dashActions && !dashActions.querySelector('.theme-toggle-btn')) {
      const btn = createToggleBtn('theme-toggle-btn--dash');
      dashActions.insertBefore(btn, dashActions.firstChild);
    }

    const cur = readTheme();
    syncLogos(cur);
    syncButtons(cur);
  }

  // Synchronous boot before paint (prevents FOUC)
  applyAttr(readTheme());

  window.FinFlowTheme = {
    get: readTheme,
    set: setTheme,
    toggle: toggleTheme,
    syncLogos: () => syncLogos(readTheme())
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountToggles);
  } else {
    mountToggles();
  }

  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      const next = readTheme();
      applyAttr(next);
      syncLogos(next);
      syncButtons(next);
    }
  });
})();
