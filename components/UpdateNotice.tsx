import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';
import { fetchLatestRelease, isNewerThanCurrent, isNativeShell, pickDownloadUrl, LatestRelease } from '../lib/releaseCheck';
import { openExternalUrl } from '../utils/platform';

const DISMISS_KEY = 'audiomorphic_update_notice_dismissed';

/**
 * Aviso discreto al abrir la app cuando hay una versión publicada más nueva.
 * Las apps instaladas no se actualizan solas: este aviso lleva al instalador correcto.
 */
export const UpdateNotice: React.FC = () => {
  const [release, setRelease] = useState<LatestRelease | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      const latest = await fetchLatestRelease(false);
      if (cancelled || !latest || !isNewerThanCurrent(latest)) return;
      try {
        if (localStorage.getItem(DISMISS_KEY) === latest.version) return;
      } catch { }
      setRelease(latest);
    }, 4000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  if (!release) return null;
  const native = isNativeShell();

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, release.version); } catch { }
    setRelease(null);
  };

  const act = async () => {
    if (native) {
      openExternalUrl(pickDownloadUrl(release));
      return;
    }
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch { }
    window.location.reload();
  };

  return (
    <div
      role="status"
      className="fixed left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-black/80 border border-cyan-400/40 text-white text-xs shadow-[0_0_24px_rgba(6,182,212,0.35)] backdrop-blur-md"
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 16px)' }}
    >
      <span className="font-semibold">Audiomorphic v{release.version} disponible</span>
      <button
        onClick={act}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold uppercase tracking-wider cursor-pointer"
      >
        <Download size={13} />
        <span>{native ? 'Descargar' : 'Actualizar'}</span>
      </button>
      <button onClick={dismiss} aria-label="Cerrar aviso" className="p-1 rounded-lg text-gray-300 hover:text-white cursor-pointer">
        <X size={14} />
      </button>
    </div>
  );
};
