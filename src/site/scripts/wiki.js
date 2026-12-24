/* Small behaviour for the wiki layout: dark mode toggle and the navigation drawer.
   Everything else is CSS. */
(function () {
  'use strict';

  var root = document.documentElement;

  // dark / light mode: the choice is remembered; the first visit follows the system
  var themeBtn = document.querySelector('.wk-theme-btn');
  function setTheme(mode) {
    root.dataset.wkTheme = mode;
    try { localStorage.setItem('wk-theme', mode); } catch (e) {}
    if (themeBtn) themeBtn.setAttribute('aria-pressed', String(mode === 'dark'));
  }
  if (themeBtn) {
    themeBtn.setAttribute('aria-pressed', String(root.dataset.wkTheme === 'dark'));
    themeBtn.addEventListener('click', function () {
      setTheme(root.dataset.wkTheme === 'dark' ? 'light' : 'dark');
    });
  }
  // follow the system again if the visitor has not picked a mode
  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
      try { if (localStorage.getItem('wk-theme')) return; } catch (err) {}
      root.dataset.wkTheme = e.matches ? 'dark' : 'light';
    });
  }

  // navigation drawer on small screens
  var menuBtn = document.querySelector('.wk-menu-btn');
  var scrim = document.querySelector('.wk-scrim');
  function setNav(open) {
    if (open) {
      // the template hides its file tree inline on narrow screens; the drawer needs it shown
      document.querySelectorAll('.filetree-wrapper').forEach(function (el) { el.style.setProperty('display', 'block', 'important'); });
    }
    document.body.classList.toggle('nav-open', open);
    if (menuBtn) menuBtn.setAttribute('aria-expanded', String(open));
  }
  if (menuBtn) menuBtn.addEventListener('click', function () {
    setNav(!document.body.classList.contains('nav-open'));
  });
  if (scrim) scrim.addEventListener('click', function () { setNav(false); });
  var closeBtn = document.querySelector('.wk-side-close');
  if (closeBtn) closeBtn.addEventListener('click', function () { setNav(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setNav(false); });
  // closing the drawer when a page link is chosen
  var side = document.getElementById('wk-side');
  if (side) side.addEventListener('click', function (e) {
    if (e.target.closest('a')) setNav(false);
  });
})();
