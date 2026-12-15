'use strict';
(() => {
  let memoryDay = '';
  const key = 'cj-welcome-last-day-v1';
  window.CJWelcome.shouldShow = day => {
    try { return localStorage.getItem(key) !== day; }
    catch { return memoryDay !== day; }
  };
  window.CJWelcome.markShown = day => {
    memoryDay = day;
    try { localStorage.setItem(key, day); } catch { /* This session still suppresses repeats. */ }
  };
})();
