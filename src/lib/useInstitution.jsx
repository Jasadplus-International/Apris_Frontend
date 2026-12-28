import { useEffect, useState } from 'react';
import { API, APIReady, authFetch } from './api';

let cache = null;        // module-level so every page shares one fetch
let pending = null;
let logoObjectUrl = null; // the logo endpoint is auth-gated, so <img> cannot load it directly

const DEFAULT_PROFILE = {
  display_name: 'ARPIS University',
  caps_name: 'ARPIS UNIVERSITY',
  logo_url: null,
  logo_src: null,
  report_defaults: {},
};

/* The logo route sits behind the JWT gate, so a bare <img src> gets a 401.
   Fetch it with the session token once per profile and hand the UI a blob URL. */
const withLogoSrc = async (profile) => {
  const resolved = { ...DEFAULT_PROFILE, ...profile, logo_src: null };
  if (!resolved.logo_url) return resolved;
  try {
    const r = await authFetch(`${API}${resolved.logo_url}`);
    if (!r.ok) return resolved;
    const blob = await r.blob();
    if (!blob.size) return resolved;
    if (logoObjectUrl) URL.revokeObjectURL(logoObjectUrl);
    logoObjectUrl = URL.createObjectURL(blob);
    return { ...resolved, logo_src: logoObjectUrl };
  } catch {
    return resolved;
  }
};

const load = () => {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = APIReady.then(() => authFetch(`${API}/api/institution`))
      .then((r) => (r.ok ? r.json() : null))
      .then(async (data) => {
        cache = await withLogoSrc(data || DEFAULT_PROFILE);
        return cache;
      })
      .catch(async () => {
        cache = await withLogoSrc(DEFAULT_PROFILE);
        return cache;
      })
      .finally(() => { pending = null; });
  }
  return pending;
};

export function useInstitution() {
  const [profile, setProfile] = useState(cache);
  useEffect(() => {
    if (!cache) load().then(setProfile);
    // when another page activates a different university, follow along
    const h = () => load().then(setProfile);
    window.addEventListener('arpis-institution-changed', h);
    return () => window.removeEventListener('arpis-institution-changed', h);
  }, []);
  return profile || { ...DEFAULT_PROFILE, display_name: '', caps_name: '' };
}

let version = 0; // bumped on refresh so components can re-render

export function useInstitutionVersion() {
  const [, force] = useState(0);
  useEffect(() => {
    const h = () => force(v => v + 1);
    window.addEventListener('arpis-institution-changed', h);
    return () => window.removeEventListener('arpis-institution-changed', h);
  }, []);
  return version;
}

/* Force every live page to re-read the institution profile (after activation) */
export function refreshInstitution() {
  version += 1;
  cache = null;
  pending = null;
  load();
  window.dispatchEvent(new CustomEvent('arpis-institution-changed'));
}

export function onInstitutionChanged(handler) {
  window.addEventListener('arpis-institution-changed', handler);
  return () => window.removeEventListener('arpis-institution-changed', handler);
}