import { useEffect } from 'react';

/* ---------------------------------------------------------------------------
   Inactivity logout. The access token lives in localStorage so a refresh (or
   a reopened browser) restores the session — which is wrong on a shared school
   computer: the next person can open the previous user's account. These helpers
   put an idle limit on that session and end it when the browser comes back.
   ------------------------------------------------------------------------- */

export const IDLE_LIMIT_MS = 30 * 60 * 1000; // 30 minutes without input
const LAST_ACTIVE_KEY = 'arpis_last_active';
const TOUCH_INTERVAL_MS = 15 * 1000;         // don't write storage on every key
let lastWrite = 0;

export function hasSession() {
  try { return Boolean(localStorage.getItem('arpis_token')); } catch { return false; }
}

/** Record activity now (throttled). No-op when signed out. */
export function touchSession() {
  if (!hasSession()) return;
  const now = Date.now();
  if (now - lastWrite < TOUCH_INTERVAL_MS) return;
  lastWrite = now;
  try { localStorage.setItem(LAST_ACTIVE_KEY, String(now)); } catch { /* storage unavailable */ }
}

/** True when the stored session has been idle past the limit. */
export function isSessionStale(now = Date.now()) {
  let raw;
  try { raw = localStorage.getItem(LAST_ACTIVE_KEY); } catch { return false; }
  const last = Number(raw || 0);
  // no timestamp (older session, or one created a moment ago): start the clock
  return last > 0 && now - last >= IDLE_LIMIT_MS;
}

/** Drop the session and its bookkeeping. */
export function clearSession() {
  try {
    localStorage.removeItem('arpis_token');
    localStorage.removeItem('arpis_role');
    localStorage.removeItem('arpis_product');
    localStorage.removeItem(LAST_ACTIVE_KEY);
  } catch { /* storage unavailable */ }
  lastWrite = 0;
}

/**
 * Mount once (App): ends an idle session and tells the shells via the
 * `arpis-session-expired` event they already listen for. Activity is tracked
 * on real input; a tab that was hidden past the limit is caught on return.
 */
export function useIdleLogout() {
  useEffect(() => {
    const expire = () => {
      clearSession();
      window.dispatchEvent(new CustomEvent('arpis-session-expired'));
    };
    const check = () => {
      if (hasSession() && isSessionStale()) expire();
    };
    const onActivity = () => touchSession();
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };

    const activityEvents = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
    activityEvents.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);
    const interval = setInterval(check, 60 * 1000);
    check();

    return () => {
      activityEvents.forEach((e) => window.removeEventListener(e, onActivity));
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
      clearInterval(interval);
    };
  }, []);
}
