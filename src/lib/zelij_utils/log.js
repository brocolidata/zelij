// Debug logging, off by default. Enable in the browser console: localStorage.setItem('zelij_debug', '1')
const enabled = () => typeof localStorage !== 'undefined' && localStorage.getItem('zelij_debug') === '1';

export function debug(...args) {
  if (enabled()) console.log('[zelij]', ...args);
}
