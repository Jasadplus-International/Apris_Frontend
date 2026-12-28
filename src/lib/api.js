// Central API base — one place to configure (VITE_API_URL overrides for deployments).
// The app always calls its OWN origin: the backend serves the built SPA over the
// API (single-origin deployment), and the dev server proxies /api to the Python
// backend (port 8010 locally — 8000 is occupied by an unrelated local app) —
// so every request is same-origin and none of them depend on CORS settings.
// VITE_API_URL stays as an escape hatch for unusual deployments.
const _localnames = ['localhost', '127.0.0.1', '[::1]', '::1'];
const _isLocal = _localnames.includes(window.location.hostname);
const _defaultBase = _isLocal ? '' : window.location.origin;
const _devBackendBase = 'http://localhost:8010';

export let API = import.meta.env.VITE_API_URL || _defaultBase;

const probe = async () => {
  const candidates = _isLocal
    ? ['', _devBackendBase, 'http://127.0.0.1:8010', 'http://[::1]:8010']
    : [API];
  const bases = candidates.filter((b, i, all) => all.indexOf(b) === i); // de-dupe, pinned first
  for (const base of bases) {
    try {
      const r = await fetch(`${base}/api/sanity-check`, { cache: 'no-store' });
      if (r.ok) {
        if (base !== API) API = base; // live binding: all importers see the new base
        return true;
      }
    } catch { /* try next candidate */ }
  }
  return false;
};

// Probe once at load to pin a reachable base early (fire and forget).
probe();

// A thenable, not a resolved promise: every `await APIReady` (sign-in etc.)
// re-runs the probe at that moment. A backend that was briefly down (a
// restart) is therefore retried on the next sign-in click instead of the
// page being stuck on a stale "server unreachable" verdict until reload.
export const APIReady = { then: (resolve, reject) => probe().then(resolve, reject) };

// Authenticated fetch: attaches the session token from local storage.
// All app data calls go through this — the backend rejects bare requests.
// A 401 response mid-session clears the dead session and signals the app
// to return to the sign-in screen.
export const authFetch = (url, opts = {}) => {
  let token = null;
  try { token = localStorage.getItem('arpis_token'); } catch {}
  const headers = new Headers(opts.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return fetch(url, { ...opts, headers }).then((r) => {
    if (r.status === 401 && token) {
      try {
        localStorage.removeItem('arpis_token');
        localStorage.removeItem('arpis_role');
        localStorage.removeItem('arpis_product');
      } catch {}
      window.dispatchEvent(new CustomEvent('arpis-session-expired'));
    }
    return r;
  });
};