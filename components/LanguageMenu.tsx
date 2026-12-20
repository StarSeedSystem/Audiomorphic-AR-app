import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { Languages, Check, Search, Wifi, MapPin, Loader2, X } from 'lucide-react';
import { LANGUAGES, getLanguage, shortLabel } from '../lib/i18n/languages';
import { useLanguage } from '../lib/i18n/useLanguage';

/**
 * Botón de idioma de la barra superior del menú principal.
 *
 * Abre una ventana flotante (fuera del árbol 3D del menú, como la de
 * perspectiva) con:
 *  - "Automático": el idioma del dispositivo / región del usuario
 *  - Idiomas incluidos (funcionan sin internet)
 *  - Más idiomas: se traducen una vez al elegirlos y quedan guardados
 * El cambio es instantáneo, sin reiniciar ni reinstalar.
 */
const LanguageMenu: React.FC = () => {
  const { preference, language, detected, loading, progress, error, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState({ top: 64, left: 12, width: 300 });
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const updatePos = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect();
    const vw = window.innerWidth;
    const width = Math.min(320, vw - 16);
    if (!r) return setPos({ top: 64, left: Math.max(8, (vw - width) / 2), width });
    const left = Math.min(Math.max(8, r.right - width), vw - width - 8);
    setPos({ top: Math.round(r.bottom + 8), left: Math.round(left), width });
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target) || btnRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', updatePos);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', updatePos);
    };
  }, [open, updatePos]);

  const q = query.trim().toLowerCase();
  const matches = useCallback(
    (l: (typeof LANGUAGES)[number]) =>
      !q || l.native.toLowerCase().includes(q) || l.es.toLowerCase().includes(q) || l.code.toLowerCase().startsWith(q),
    [q]
  );
  const bundled = useMemo(() => LANGUAGES.filter((l) => l.bundled && matches(l)), [matches]);
  const more = useMemo(
    () => LANGUAGES.filter((l) => !l.bundled && matches(l)).sort((a, b) => a.native.localeCompare(b.native)),
    [matches]
  );

  const choose = (code: string) => {
    setLanguage(code);
    setQuery('');
    if (code === 'auto' || getLanguage(code)?.bundled) setOpen(false);
  };

  const detectedInfo = getLanguage(detected);
  const current = getLanguage(language);

  const renderItem = (l: (typeof LANGUAGES)[number]) => {
    const active = preference !== 'auto' && preference === l.code;
    return (
      <button
        key={l.code}
        type="button"
        onClick={() => choose(l.code)}
        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-[12px] cursor-pointer transition-colors ${
          active ? 'bg-cyan-500/20 text-white border border-cyan-400/40' : 'text-slate-200 hover:bg-white/10 border border-transparent'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <span translate="no" className="font-semibold truncate">{l.native}</span>
          <span className="text-[10px] font-mono uppercase opacity-50 shrink-0" translate="no">{l.code}</span>
        </span>
        {active && (loading ? <Loader2 size={13} className="animate-spin shrink-0" /> : <Check size={13} className="shrink-0 text-cyan-300" />)}
      </button>
    );
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (!open) updatePos();
          setOpen((v) => !v);
        }}
        className="liquid-bubble p-2 sm:px-3 sm:py-2 text-xs font-bold flex items-center gap-1.5 text-cyan-100 hover:text-white cursor-pointer"
        title="Idioma de la interfaz"
        aria-label="Idioma de la interfaz"
      >
        {loading ? <Loader2 size={15} className="shrink-0 animate-spin" /> : <Languages size={15} className="shrink-0 icon-neon" />}
        <span className="hidden xs:inline font-mono" translate="no">{shortLabel(language)}</span>
      </button>

      {open &&
        typeof document !== 'undefined' &&
        ReactDOM.createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Idioma de la interfaz"
            style={{
              position: 'fixed',
              top: pos.top,
              left: pos.left,
              width: pos.width,
              maxHeight: `calc(100dvh - ${pos.top + 14}px)`,
              zIndex: 99999,
            }}
            className="liquid-panel p-3 flex flex-col gap-2.5 text-white animate-in fade-in slide-in-from-top-2"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <Languages size={16} className="morph-accent-text shrink-0" />
                <span className="text-[13px] font-bold truncate">Idioma</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Cerrar"
                title="Cerrar"
              >
                <X size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => choose('auto')}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left cursor-pointer transition-colors ${
                preference === 'auto' ? 'bg-cyan-500/20 border border-cyan-400/40' : 'bg-white/5 hover:bg-white/10 border border-white/10'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <MapPin size={14} className="shrink-0 text-emerald-300" />
                <span className="flex flex-col min-w-0">
                  <span className="text-[12px] font-bold">Automático</span>
                  <span className="text-[10px] text-slate-400 truncate">
                    <span>Según tu dispositivo y región:</span>{' '}
                    <span translate="no">{detectedInfo?.native ?? detected}</span>
                  </span>
                </span>
              </span>
              {preference === 'auto' && <Check size={14} className="shrink-0 text-cyan-300" />}
            </button>

            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar idioma..."
                aria-label="Buscar idioma"
                className="w-full bg-black/40 border border-white/10 rounded-full pl-8 pr-3 py-1.5 text-[12px] text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/50"
              />
            </div>

            {loading && preference !== 'auto' && !getLanguage(preference)?.bundled && (
              <div className="text-[11px] text-cyan-200 flex items-center gap-2">
                <Loader2 size={12} className="animate-spin shrink-0" />
                <span>Traduciendo la interfaz…</span>
                <span className="font-mono" translate="no">{Math.round(progress * 100)}%</span>
              </div>
            )}
            {error === 'offline' && (
              <div className="text-[11px] text-amber-300">
                Sin conexión: este idioma necesita internet la primera vez. Se mantiene el español.
              </div>
            )}
            {error === 'offline-partial' && (
              <div className="text-[11px] text-amber-300">
                Sin conexión: algunos textos siguen en español hasta que vuelva internet.
              </div>
            )}

            <div className="overflow-y-auto custom-scrollbar -mx-1 px-1 space-y-2.5" style={{ maxHeight: 'min(52dvh, 420px)' }}>
              {bundled.length > 0 && (
                <div className="space-y-0.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 pb-0.5">
                    Incluidos · sin conexión
                  </div>
                  {bundled.map(renderItem)}
                </div>
              )}
              {more.length > 0 && (
                <div className="space-y-0.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 pb-0.5 flex items-center gap-1.5">
                    <Wifi size={11} />
                    <span>Más idiomas · se descargan una vez</span>
                  </div>
                  {more.map(renderItem)}
                </div>
              )}
              {bundled.length === 0 && more.length === 0 && (
                <div className="text-[11px] text-slate-400 px-1 py-2">Ningún idioma coincide con la búsqueda.</div>
              )}
            </div>

            {current && (
              <div className="pt-2 border-t border-white/10 text-[10px] text-slate-400 flex items-center justify-between gap-2">
                <span>Idioma actual</span>
                <span translate="no" className="font-semibold text-slate-200">{current.native}</span>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};

export default LanguageMenu;
