// Runs before the page is painted, so a dark phone never sees a flash of the light page.
// It only sets one attribute on <html>; src/theme.js takes over once the app has loaded.
(function () {
  try {
    var saved = localStorage.getItem('vyzx-theme');
    var dark = saved === 'dark' || (saved !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0e0e12' : '#f3efe6');
  } catch (error) {
    document.documentElement.setAttribute('data-theme', 'light');
  }
}());
