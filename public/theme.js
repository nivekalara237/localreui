// Applies the saved theme before the first paint, to avoid a flash. A file rather than an inline
// script, so the Content-Security-Policy can forbid inline scripts.
try {
  const saved = localStorage.getItem('lr-theme');
  const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  if (dark) document.documentElement.classList.add('dark')
} catch (e) {
  /* storage unavailable */
}
