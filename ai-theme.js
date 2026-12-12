// Apply the same preference as the rubric editor before the page is painted.
(() => {
  const key = 'rubricbouwer.theme.v1';
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() {
    let preference;
    try { preference = localStorage.getItem(key); } catch {}
    document.documentElement.dataset.theme = preference === 'dark' || preference === 'light'
      ? preference : systemTheme.matches ? 'dark' : 'light';
  }
  applyTheme();
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) applyTheme();
  });
  systemTheme.addEventListener('change', applyTheme);
})();
