(() => {
  let theme;
  try { if (parent !== window) theme = parent.document.documentElement.dataset.theme; } catch {}
  try { theme ||= localStorage.getItem('pg_theme'); } catch {}
  document.documentElement.dataset.theme = theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
})();