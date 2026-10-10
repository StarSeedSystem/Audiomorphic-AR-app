/**
 * useEstacionStarSeed — Audiomorphic transmite o sigue EN DIRECTO una sesión de espiral como
 * estación de StarSeed OS (pública o privada), con el mismo enlace y reloj común que el OS
 * (2026-10-10). Contrato en el repo del OS: `architecture/vinculo-apps-starseed-link.md`.
 *
 *   · Quien transmite: sus parámetros de espiral viajan (como mucho uno cada 1,5 s) con su instante
 *     en el reloj común; iniciar, pausar y terminar llegan a todos en el mismo instante.
 *   · Quien sigue: aplica la espiral sin tocar lo de su aparato (VR/AR, menús, audio) y la anima
 *     con el tiempo del reloj común (`tiempoComun()`), así gira igual que en los demás.
 *   · Dentro de StarSeed OS (la app en su marco), la estación la lleva el OS.
 * Sin estación no cambia nada de lo que hacía la app.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { VisualizerParams } from '../types';
import {
  datosPublicar,
  espiralDeParametros,
  estacionesEnVivo,
  misEstacionesApp,
  parametrosDeEspiral,
  publicarEstacion,
  retomarEstacion,
  seguirEstacion,
} from '../lib/vinculoStarSeed';
import { motivoDe, type AccionEstacion, type EstacionViva, type FilaDirectorio, type FotoEstacion } from '../lib/starseed-link';
import { debeAplicar, debeEnviar, huellaVisual, posicionComun, type Enviado } from '../lib/estacionVisual';

export interface EstacionStarSeed {
  estacion: EstacionViva | null;
  foto: FotoEstacion | null;
  ocupado: boolean;
  error: string | null;
  publicar(d: { titulo: string; privada: boolean; descripcion?: string }): Promise<boolean>;
  seguir(enlace: string): Promise<boolean>;
  retomar(id: string): Promise<boolean>;
  accion(tipo: AccionEstacion): Promise<void>;
  salir(): void;
  directorio(): Promise<FilaDirectorio[]>;
  mias(): { id: string; titulo: string; enlace: string; creada: number }[];
  /** ms de reproducción en el reloj común ahora (null sin estación): mueve la animación. */
  tiempoComun(): number | null;
}

export function useEstacionStarSeed(params: VisualizerParams, setParams: React.Dispatch<React.SetStateAction<VisualizerParams>>): EstacionStarSeed {
  const [estacion, setEstacion] = useState<EstacionViva | null>(null);
  const [foto, setFoto] = useState<FotoEstacion | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const paramsRef = useRef(params);
  paramsRef.current = params;
  const estacionRef = useRef<EstacionViva | null>(null);
  const fotoRef = useRef<FotoEstacion | null>(null);
  const enviado = useRef<{ huella: string; en: number } | null>(null);
  const envioPendiente = useRef<number | null>(null);

  const huellaLocal = () => huellaVisual(parametrosDeEspiral(paramsRef.current));
  const enviadoAhora = (): Enviado | null => (enviado.current ? { huella: enviado.current.huella, hace: Date.now() - enviado.current.en } : null);

  const seguirFoto = useCallback((f: FotoEstacion) => {
    const est = estacionRef.current;
    if (!est || est.modo !== 'propia') return;
    if (debeAplicar({ foto: huellaVisual(f.params), local: huellaLocal(), enviado: enviadoAhora() })) {
      setParams((prev) => espiralDeParametros(f.params, prev, !f.control));
    }
  }, [setParams]);

  useEffect(() => {
    estacionRef.current = estacion;
    if (!estacion) return;
    const alFoto = (f: FotoEstacion | null) => {
      fotoRef.current = f;
      setFoto(f);
      if (f) seguirFoto(f);
    };
    const baja = estacion.suscribir(alFoto);
    alFoto(estacion.foto());
    return () => baja();
  }, [estacion, seguirFoto]);

  // Quien tiene el control manda su espiral (como mucho una vez cada 1,5 s).
  useEffect(() => {
    const est = estacionRef.current;
    const f = fotoRef.current;
    if (!est || !f || !f.control || f.fase === 'terminada') return;
    const d = debeEnviar({ control: f.control, local: huellaLocal(), foto: huellaVisual(f.params), enviado: enviadoAhora() });
    if (!d.ahora && d.enMs < 0) return;
    if (envioPendiente.current) window.clearTimeout(envioPendiente.current);
    envioPendiente.current = window.setTimeout(() => {
      envioPendiente.current = null;
      const p = parametrosDeEspiral(paramsRef.current);
      enviado.current = { huella: huellaVisual(p), en: Date.now() };
      void est.accion('parametros', { params: p }).then((r) => {
        if (!r.ok) setError(r.motivo ?? 'No se pudo cambiar la espiral para todos.');
      });
    }, d.ahora ? 120 : d.enMs);
  }, [params]);

  const montar = (e: EstacionViva) => {
    estacionRef.current?.cerrar();
    enviado.current = null;
    setEstacion(e);
  };

  const publicar: EstacionStarSeed['publicar'] = async (d) => {
    setOcupado(true);
    setError(null);
    try {
      const datos = datosPublicar(d.titulo, paramsRef.current, d.privada, d.descripcion);
      const r = await publicarEstacion(datos);
      if ('estacion' in r) {
        enviado.current = { huella: huellaVisual(datos.params), en: Date.now() };
        montar(r.estacion);
        return true;
      }
      setError(motivoDe(r));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const conectar = async (fn: () => Promise<{ ok: boolean }>): Promise<boolean> => {
    setOcupado(true);
    setError(null);
    try {
      const r = await fn();
      if ('estacion' in r) {
        montar((r as { estacion: EstacionViva }).estacion);
        return true;
      }
      setError(motivoDe(r));
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const accion = async (tipo: AccionEstacion) => {
    const est = estacionRef.current;
    if (!est) return;
    const r = await est.accion(tipo);
    if (!r.ok) setError(r.motivo ?? 'No se pudo.');
  };

  const salir = () => {
    if (envioPendiente.current) window.clearTimeout(envioPendiente.current);
    envioPendiente.current = null;
    estacionRef.current?.cerrar();
    estacionRef.current = null;
    fotoRef.current = null;
    setEstacion(null);
    setFoto(null);
  };

  useEffect(() => () => estacionRef.current?.cerrar(), []);

  const tiempoComun = useCallback((): number | null => {
    const est = estacionRef.current;
    if (!est) return null;
    return posicionComun(fotoRef.current, est.ahoraComun());
  }, []);

  return {
    estacion,
    foto,
    ocupado,
    error,
    publicar,
    seguir: (enlace: string) => conectar(() => seguirEstacion(enlace.trim())),
    retomar: (id: string) => conectar(() => retomarEstacion(id)),
    accion,
    salir,
    directorio: estacionesEnVivo,
    mias: misEstacionesApp,
    tiempoComun,
  };
}
