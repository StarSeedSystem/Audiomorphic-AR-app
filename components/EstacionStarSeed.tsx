import React, { useEffect, useState } from 'react';
import { Copy, Link2, Square, Clock, Radio, X, Globe, Lock, Loader2, Eye, RefreshCw, Users, Play, Pause, Check, ExternalLink, LogOut } from 'lucide-react';
import EnlaceLocalStarSeed from './EnlaceLocalStarSeed';
import type { EstacionStarSeed as Estacion } from '../hooks/useEstacionStarSeed';
import type { FilaDirectorio } from '../lib/starseed-link';
import { TEXTO_FASE, textoReloj } from '../lib/estacionVisual';

/**
 * Estación de StarSeed OS (2026-10-10): transmitir en directo la sesión de espiral en una estación
 * pública o privada del OS, o sintonizar una, con el MISMO enlace y el mismo reloj común que el OS.
 * Contrato en el repo del OS: `architecture/vinculo-apps-starseed-link.md`.
 */

interface Props {
  est: Estacion;
  onClose: () => void;
  /** Título propuesto (el nombre del preset). */
  tituloInicial?: string;
  /** Pestaña con la que se abre y enlace ya puesto (p. ej. desde `?estacion=`). */
  modoInicial?: 'transmitir' | 'sintonizar';
  enlaceInicial?: string;
  privadaInicial?: boolean;
  /** Estado de la app como medio de la neurona. */
  presencia?: string;
}

const copiar = async (texto: string) => {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
};

const Boton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { tono?: 'fucsia' | 'cian' | 'gris' | 'rojo' }> = ({ tono = 'gris', className = '', ...p }) => {
  const tonos = {
    fucsia: 'bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white shadow-[0_0_15px_rgba(6,182,212,0.35)]',
    cian: 'bg-cyan-500/20 border border-cyan-500/40 text-cyan-100 hover:bg-cyan-500/30',
    gris: 'bg-white/5 border border-white/10 text-slate-200 hover:bg-white/10',
    rojo: 'bg-red-500/15 border border-red-500/30 text-red-200 hover:bg-red-500/25',
  };
  return (
    <button
      {...p}
      className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-colors duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${tonos[tono]} ${className}`}
    />
  );
};

const EstacionStarSeed: React.FC<Props> = ({ est, onClose, tituloInicial, modoInicial = 'transmitir', enlaceInicial, privadaInicial = false, presencia }) => {
  const [modo, setModo] = useState<'transmitir' | 'sintonizar'>(modoInicial);
  const [titulo, setTitulo] = useState(tituloInicial || 'Espiral en vivo');
  const [descripcion, setDescripcion] = useState('');
  const [privada, setPrivada] = useState(privadaInicial);
  const [enlace, setEnlace] = useState(enlaceInicial || '');
  const [enDirecto, setEnDirecto] = useState<FilaDirectorio[] | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);
  const mias = est.mias();
  const f = est.foto;
  const e = est.estacion;

  const cargarDirectorio = () => {
    setEnDirecto(null);
    void est.directorio().then(setEnDirecto);
  };

  useEffect(() => {
    if (!e && modo === 'sintonizar' && enDirecto === null) cargarDirectorio();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo, e]);

  const marcarCopiado = async (que: string, texto: string) => {
    if (await copiar(texto)) {
      setCopiado(que);
      window.setTimeout(() => setCopiado(null), 1500);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Estación de StarSeed OS">
      <div className="bg-[#0b1020]/95 backdrop-blur-xl border border-white/10 rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]">
        <div className="p-4 border-b border-white/10 flex justify-between items-center bg-white/5 shrink-0">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Radio size={18} className="text-cyan-400" />
            Estación de StarSeed OS
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white transition-colors p-1 cursor-pointer" aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto custom-scrollbar space-y-4">
          {!e && (
            <>
              <div className="flex bg-black/40 border border-white/10 rounded-xl p-1" role="tablist">
                {(['transmitir', 'sintonizar'] as const).map((m) => (
                  <button
                    key={m}
                    role="tab"
                    aria-selected={modo === m}
                    onClick={() => setModo(m)}
                    className={`flex-1 px-3 py-2 text-sm font-bold rounded-lg transition-colors cursor-pointer ${modo === m ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                  >
                    {m === 'transmitir' ? 'Transmitir en directo' : 'Sintonizar una estación'}
                  </button>
                ))}
              </div>

              {modo === 'transmitir' ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-400">
                    Viaja la espiral (sus parámetros), no la imagen: cada aparato la dibuja y gira igual en todos con el reloj común.
                    Lo tuyo (VR/AR, menús, micrófono) no viaja. El enlace es el mismo en StarSeed OS y en esta app.
                  </p>
                  <label className="block">
                    <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Título</span>
                    <input
                      value={titulo}
                      onChange={(ev) => setTitulo(ev.target.value)}
                      maxLength={100}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-cyan-500/50"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Descripción (opcional)</span>
                    <textarea
                      value={descripcion}
                      onChange={(ev) => setDescripcion(ev.target.value)}
                      maxLength={1000}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2 text-white text-sm h-16 resize-none focus:outline-none focus:border-cyan-500/50"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Visibilidad">
                    {[
                      { v: false, t: 'Pública', d: 'Sale en Transmisiones del OS.', i: 'Globe' as const },
                      { v: true, t: 'Privada', d: 'Solo con tu enlace de invitación; viaja cifrada.', i: 'Lock' as const },
                    ].map((o) => (
                      <button
                        key={o.t}
                        role="radio"
                        aria-checked={privada === o.v}
                        onClick={() => setPrivada(o.v)}
                        className={`text-left border rounded-xl p-3 transition-colors cursor-pointer ${privada === o.v ? 'bg-cyan-500/15 border-cyan-500/60 text-white' : 'bg-black/30 border-white/10 text-slate-400 hover:border-white/30'}`}
                      >
                        <span className="font-bold text-sm flex items-center gap-2">
                          {o.i === 'Globe' ? <Globe size={14} /> : <Lock size={14} />} {o.t}
                        </span>
                        <span className="block text-xs opacity-75 mt-1">{o.d}</span>
                      </button>
                    ))}
                  </div>
                  <Boton tono="fucsia" className="w-full" disabled={est.ocupado || !titulo.trim()} onClick={() => void est.publicar({ titulo, privada, descripcion })}>
                    {est.ocupado ? <Loader2 className="animate-spin" size={16} /> : <Radio size={16} />}
                    Abrir la estación
                  </Boton>
                  {mias.length > 0 && (
                    <div className="pt-2 border-t border-white/10">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Tus estaciones en este aparato</p>
                      <ul className="space-y-1">
                        {mias.slice(0, 5).map((m) => (
                          <li key={m.id} className="flex items-center justify-between gap-2 text-sm text-slate-300">
                            <span className="truncate">{m.titulo}</span>
                            <Boton tono="gris" className="!px-3 !py-1.5 text-xs" disabled={est.ocupado} onClick={() => void est.retomar(m.id)}>
                              Retomar
                            </Boton>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block">
                    <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Enlace de la estación</span>
                    <input
                      value={enlace}
                      onChange={(ev) => setEnlace(ev.target.value)}
                      placeholder="https://starseed-os.vercel.app/estaciones/vivo/…"
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500/50"
                    />
                  </label>
                  <Boton tono="cian" className="w-full" disabled={est.ocupado || !enlace.trim()} onClick={() => void est.seguir(enlace)}>
                    {est.ocupado ? <Loader2 className="animate-spin" size={16} /> : <Eye size={16} />}
                    Sintonizar
                  </Boton>
                  <div className="pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">En directo ahora</p>
                      <button onClick={cargarDirectorio} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer" aria-label="Actualizar">
                        <RefreshCw size={14} />
                      </button>
                    </div>
                    {enDirecto === null ? (
                      <p className="text-xs text-slate-500">Buscando…</p>
                    ) : enDirecto.length === 0 ? (
                      <p className="text-xs text-slate-500">Ninguna estación pública de Audiomorphic en directo ahora mismo.</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {enDirecto.map((d) => (
                          <li key={d.id} className="flex items-center justify-between gap-2 bg-black/30 border border-white/5 rounded-xl px-3 py-2">
                            <span className="min-w-0">
                              <span className="block text-sm text-white truncate">{d.titulo}</span>
                              <span className="block text-[11px] text-slate-500">
                                {d.pausada ? 'En pausa' : 'Sonando'} · {d.espectadores} conectados
                              </span>
                            </span>
                            <Boton tono="cian" className="!px-3 !py-1.5 text-xs shrink-0" disabled={est.ocupado} onClick={() => void est.seguir(d.enlace)}>
                              Sintonizar
                            </Boton>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {e && (
            <div className="space-y-4">
              <div
                className="bg-black/30 border border-white/10 rounded-xl p-4"
                data-estacion-fase={f?.fase ?? ''}
                data-estacion-ancla={f?.ancla ?? ''}
                data-estacion-inicio-local={f?.ancla ? e.aLocal(f.ancla).toFixed(1) : ''}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-white font-bold truncate">{f?.titulo ?? '…'}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {f?.privada ? 'Privada' : 'Pública'} · {e.modo === 'os' ? 'la lleva StarSeed OS' : 'se dibuja en este aparato'}
                      {e.directorio && e.directorio !== 'publicada' && e.directorio !== 'siguiendo' && e.directorio !== 'privada' ? ` · ${e.directorio}` : ''}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-bold px-2.5 py-1 rounded-full border ${
                      f?.fase === 'sonando'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                        : f?.fase === 'pausada'
                          ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                          : f?.fase === 'terminada'
                            ? 'bg-slate-500/15 border-slate-500/40 text-slate-300'
                            : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200'
                    }`}
                  >
                    {TEXTO_FASE[f?.fase ?? 'esperando']}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <Clock size={13} className="text-cyan-400" /> {textoReloj(f?.reloj)}
                  </span>
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <Users size={13} className="text-cyan-400" /> {typeof f?.conectados === 'number' ? `${f.conectados} conectados` : 'conectados: midiendo'}
                  </span>
                </div>
                {f && f.canales.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {f.canales.map((c, i) => (
                      <span key={`${c.tipo}-${i}`} className={`text-[11px] px-2 py-0.5 rounded-full border ${c.abierto ? 'border-emerald-500/40 text-emerald-200' : 'border-white/10 text-slate-500'}`}>
                        {c.etiqueta}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {f?.control ? (
                <div className="grid grid-cols-2 gap-2">
                  {(f.fase === 'esperando' || f.fase === 'terminada') && (
                    <Boton tono="fucsia" className="col-span-2" onClick={() => void est.accion('iniciar')}>
                      <Play size={16} /> Iniciar para todos
                    </Boton>
                  )}
                  {f.fase === 'sonando' && (
                    <Boton tono="gris" onClick={() => void est.accion('pausar')}>
                      <Pause size={16} /> Pausar para todos
                    </Boton>
                  )}
                  {f.fase === 'pausada' && (
                    <Boton tono="fucsia" onClick={() => void est.accion('reanudar')}>
                      <Play size={16} /> Reanudar para todos
                    </Boton>
                  )}
                  {(f.fase === 'sonando' || f.fase === 'pausada') && (
                    <Boton tono="rojo" onClick={() => void est.accion('terminar')}>
                      <Square size={14} /> Terminar
                    </Boton>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Ves la espiral en sincronía: quien transmite decide cuándo empieza, se pausa o cambia. Tu piloto automático queda en sus manos.</p>
              )}
              {f?.control && <p className="text-[11px] text-slate-500">Los cambios que hagas en la espiral llegan a todos en su instante común (como mucho uno cada 1,5 s).</p>}

              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Link2 size={14} className="text-slate-400 shrink-0" />
                  <input readOnly value={e.enlace} className="flex-1 min-w-0 bg-black/50 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-slate-200" aria-label="Enlace de la estación" />
                  <button onClick={() => void marcarCopiado('enlace', e.enlace)} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer" aria-label="Copiar enlace">
                    {copiado === 'enlace' ? <Check size={14} /> : <Copy size={14} />}
                  </button>
                  <a href={e.enlace} target="_blank" rel="noreferrer" className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer" aria-label="Abrir en StarSeed OS">
                    <ExternalLink size={14} />
                  </a>
                </div>
                {e.enlaceControl && (
                  <div className="flex items-center gap-2">
                    <Lock size={14} className="text-amber-400 shrink-0" />
                    <span className="flex-1 text-[11px] text-amber-200/80">Enlace de control (lleva la llave): para mandar desde otro aparato tuyo. No lo compartas.</span>
                    <button onClick={() => void marcarCopiado('control', e.enlaceControl!)} className="p-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-100 cursor-pointer" aria-label="Copiar enlace de control">
                      {copiado === 'control' ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                )}
              </div>

              <Boton tono="gris" className="w-full" onClick={est.salir}>
                <LogOut size={16} /> Salir de la estación
              </Boton>
            </div>
          )}

          {est.error && (
            <p className="text-sm text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2" role="alert">
              {est.error}
            </p>
          )}
          <EnlaceLocalStarSeed />
          {presencia && <p className="text-[11px] text-slate-500 border-t border-white/10 pt-3">Neurona: {presencia}</p>}
        </div>
      </div>
    </div>
  );
};

export default EstacionStarSeed;
