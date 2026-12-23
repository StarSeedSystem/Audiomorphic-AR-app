/**
 * releaseCheck.ts
 * Comprobación real de nuevas versiones contra GitHub Releases.
 * Las apps instaladas (Electron / Capacitor) llevan su propio bundle local,
 * así que solo se enteran de una versión nueva preguntando a GitHub.
 */
import { CURRENT_APP_VERSION } from '../hooks/useAppUpdate';

const REPO = 'alexbordongarrigos/Audiomorphic-AR-app';
const API_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
const CACHE_KEY = 'audiomorphic_latest_release_v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export interface LatestRelease {
  version: string;
  title: string;
  notes: string;
  pageUrl: string;
  assets: { name: string; url: string }[];
  checkedAt: number;
}

export const compareVersions = (a: string, b: string): number => {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  return 0;
};

export const isNativeShell = (): boolean => {
  if (typeof window === 'undefined') return false;
  const w = window as any;
  return Boolean(
    w.electronAPI ||
    (typeof navigator !== 'undefined' && navigator.userAgent.includes('Electron')) ||
    w.Capacitor?.isNativePlatform?.() ||
    window.location.protocol === 'capacitor:' ||
    window.location.protocol === 'app:' ||
    window.location.protocol === 'file:'
  );
};

const readCache = (): LatestRelease | null => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LatestRelease;
    if (!parsed?.version || Date.now() - parsed.checkedAt > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
};

export const fetchLatestRelease = async (force = false): Promise<LatestRelease | null> => {
  if (!force) {
    const cached = readCache();
    if (cached) return cached;
  }
  if (typeof fetch === 'undefined') return null;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
  try {
    const res = await fetch(API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
      signal: ctrl?.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const release: LatestRelease = {
      version: String(data.tag_name || '').replace(/^v/i, ''),
      title: String(data.name || ''),
      notes: String(data.body || ''),
      pageUrl: String(data.html_url || `https://github.com/${REPO}/releases/latest`),
      assets: Array.isArray(data.assets)
        ? data.assets.map((a: any) => ({ name: String(a.name), url: String(a.browser_download_url) }))
        : [],
      checkedAt: Date.now(),
    };
    if (!release.version) return null;
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(release)); } catch { }
    return release;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
};

export const isNewerThanCurrent = (release: LatestRelease | null): boolean =>
  Boolean(release && compareVersions(release.version, CURRENT_APP_VERSION) > 0);

/** Enlace de descarga del instalador que corresponde a este dispositivo. */
export const pickDownloadUrl = (release: LatestRelease): string => {
  const ua = (typeof navigator !== 'undefined' ? navigator.userAgent : '').toLowerCase();
  const find = (re: RegExp) => release.assets.find((a) => re.test(a.name))?.url;
  let url: string | undefined;
  if (ua.includes('android')) url = find(/^Audiomorphic_v[\d.]+\.apk$/i) || find(/\.apk$/i);
  else if (ua.includes('iphone') || ua.includes('ipad')) url = undefined;
  else if (ua.includes('mac')) {
    // Electron siempre dice "Intel Mac OS X" en el user agent: usamos la arquitectura real que expone el preload.
    const arch = (window as any).electronAPI?.arch as string | undefined;
    const isArm = arch ? arch === 'arm64' : true;
    url = isArm ? find(/macOS_arm64\.dmg$/i) : find(/macOS_Intel\.dmg$/i);
    url = url || find(/\.dmg$/i);
  } else if (ua.includes('win')) url = find(/Windows\.zip$/i);
  else if (ua.includes('linux')) url = /aarch64|arm64/.test(ua) || (window as any).electronAPI?.arch === 'arm64' ? find(/Linux_arm64\.tar\.gz$/i) : find(/Linux_x64\.tar\.gz$/i);
  return url || release.pageUrl;
};
