import React, { useEffect, useState } from 'react';
import { Copy, RadioReceiver, ChevronUp, ChevronDown } from 'lucide-react';
import {
  alCambiarEnlacesLocales,
  enlacesLocales,
  iniciarEmparejamiento,
  motivoDe,
  responderEmparejamiento,
  soportaEmparejado,
  type Emparejamiento,
} from '../lib/starseed-link';

/**
 * Enlace local SIN internet con otro aparato (2026-10-10, StarSeed Link): el mismo emparejado por
 * código que StarSeed OS (mismo Wi-Fi o punto de acceso de un móvil, aunque no tenga datos). Por
 * ese enlace viajan las estaciones en vivo con la ida y vuelta de la red local, y el reloj común
 * baja a ± 1 ms. Pasarse el código es el consentimiento. Un código del OS vale aquí y al revés.
 */

const ESTADO: Record<string, string> = {
  preparando: 'Preparando el código…',
  'esperando-respuesta': 'Esperando el código de respuesta del otro aparato',
  conectando: 'Conectando…',
  abierto: 'Enlazados',
  fallido: 'No se pudo enlazar',
  cerrado: 'Cerrado',
};

const EnlaceLocalStarSeed: React.FC = () => {
  const [abierto, setAbierto] = useState(false);
  const [emp, setEmp] = useState<Emparejamiento | null>(null);
  const [, setTic] = useState(0);
  const [entrada, setEntrada] = useState('');
  const [motivo, setMotivo] = useState<string | null>(null);
  const [enlaces, setEnlaces] = useState(enlacesLocales());
  const soporte = soportaEmparejado();

  useEffect(() => alCambiarEnlacesLocales(() => setEnlaces(enlacesLocales())), []);
  useEffect(() => (emp ? emp.alCambiar(() => setTic((n) => n + 1)) : undefined), [emp]);
  useEffect(() => {
    // La ida y vuelta medida cambia sola: se refresca mientras haya enlaces.
    if (!enlaces.length) return;
    const h = window.setInterval(() => setTic((n) => n + 1), 2000);
    return () => window.clearInterval(h);
  }, [enlaces.length]);

  const empezar = async () => {
    setMotivo(null);
    emp?.cancelar();
    const r = await iniciarEmparejamiento({ nombre: 'Audiomorphic' });
    if ('emp' in r) setEmp(r.emp);
    else setMotivo(motivoDe(r));
  };

  const responder = async () => {
    setMotivo(null);
    emp?.cancelar();
    const r = await responderEmparejamiento(entrada.trim(), { nombre: 'Audiomorphic' });
    if ('emp' in r) {
      setEmp(r.emp);
      setEntrada('');
    } else setMotivo(motivoDe(r));
  };

  const completar = async () => {
    if (!emp) return;
    setMotivo(null);
    const r = await emp.completar(entrada.trim());
    if (!r.ok) setMotivo(r.motivo ?? 'Ese código no sirve.');
    else setEntrada('');
  };

  const estado = emp?.estado();
  const codigo = emp && estado !== 'abierto' ? emp.codigo() : '';

  return (
    <div className="border-t border-white/10 pt-3">
      <button
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className="w-full flex items-center justify-between text-xs font-bold text-slate-400 uppercase tracking-wider cursor-pointer hover:text-slate-200"
      >
        <span className="flex items-center gap-2">
          <RadioReceiver size={14} /> Enlace local sin internet {enlaces.length ? `· ${enlaces.length} enlazado${enlaces.length > 1 ? 's' : ''}` : ''}
        </span>
        {abierto ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {abierto && (
        <div className="mt-3 space-y-2" data-enlace-local={estado ?? 'ninguno'}>
          {!soporte.ok ? (
            <p className="text-xs text-amber-200/80">{soporte.motivo}</p>
          ) : (
            <>
              <p className="text-[11px] text-slate-500">
                Mismo Wi-Fi o punto de acceso de un móvil, aunque no tenga datos. Uno crea el código, el otro lo pega y devuelve el suyo.
              </p>
              {enlaces.length > 0 && (
                <ul className="space-y-1">
                  {enlaces.map((l) => (
                    <li key={l.id} className="text-xs text-emerald-200 flex items-center justify-between">
                      <span>{l.par.nombre || 'Aparato enlazado'}</span>
                      <span className="text-slate-400">{l.rttMs() !== null ? `ida y vuelta ${l.rttMs()!.toFixed(1)} ms` : 'midiendo…'}</span>
                    </li>
                  ))}
                </ul>
              )}
              {emp && <p className="text-xs text-slate-300">{ESTADO[estado ?? 'preparando']}{emp.motivo() ? ` · ${emp.motivo()}` : ''}</p>}
              {codigo && (
                <div className="flex items-start gap-2">
                  <textarea readOnly value={codigo} aria-label={emp?.rol === 'inicia' ? 'Tu código' : 'Tu código de respuesta'} className="flex-1 h-16 bg-black/50 border border-white/10 rounded-lg px-2 py-1 text-[10px] text-slate-300 font-mono resize-none" />
                  <button onClick={() => void navigator.clipboard?.writeText(codigo).catch(() => undefined)} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 cursor-pointer" aria-label="Copiar código">
                    <Copy size={14} />
                  </button>
                </div>
              )}
              {estado !== 'abierto' && (
                <div className="flex gap-2">
                  <input
                    value={entrada}
                    onChange={(e) => setEntrada(e.target.value)}
                    placeholder={emp?.rol === 'inicia' ? 'Pega aquí el código de respuesta' : 'Pega aquí el código del otro aparato'}
                    aria-label="Código del otro aparato"
                    className="flex-1 min-w-0 bg-black/50 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500/50"
                  />
                  {emp?.rol === 'inicia' ? (
                    <button onClick={() => void completar()} disabled={!entrada.trim()} className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-100 text-xs font-bold cursor-pointer disabled:opacity-50">
                      Conectar
                    </button>
                  ) : (
                    <button onClick={() => void responder()} disabled={!entrada.trim()} className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-100 text-xs font-bold cursor-pointer disabled:opacity-50">
                      Responder
                    </button>
                  )}
                </div>
              )}
              {(!emp || estado === 'abierto' || estado === 'fallido' || estado === 'cerrado') && (
                <button onClick={() => void empezar()} className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-slate-200 text-xs font-bold hover:bg-white/10 cursor-pointer">
                  Crear un código para enlazar otro aparato
                </button>
              )}
              {motivo && <p className="text-xs text-red-300">{motivo}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default EnlaceLocalStarSeed;
