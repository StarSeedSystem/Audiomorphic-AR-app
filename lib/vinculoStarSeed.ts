/**
 * vinculoStarSeed — Audiomorphic vinculada con StarSeed OS por el kit StarSeed Link (2026-10-10).
 * ═══════════════════════════════════════════════════════════════════════════════
 * Contrato en el repo del OS: `architecture/vinculo-apps-starseed-link.md`. Aquí solo lo propio de
 * Audiomorphic: quién es la app, cómo pasa una sesión de espiral a una estación y vuelve, su
 * presencia como medio de la neurona. Lo demás (cuenta, estaciones, reloj común, enlaces, malla)
 * es el kit, igual que en el OS y en Omnifrecuencias.
 */

import { supabase } from './supabaseClient';
import {
  estacion,
  motivoDe,
  parametrosDesdeVisual,
  presencia,
  visualDesdeParametros,
  type ClienteSupabase,
  type DatosPublicar,
  type OpcionesEstacion,
  type ParametrosSesion,
  type Presencia,
  type ValorVisual,
} from './starseed-link';
import { aplicarVisual, parametrosQueViajan } from './estacionVisual';
import type { VisualizerParams } from '../types';

export const APP_STARSEED = { id: 'audiomorphic', nombre: 'Audiomorphic', version: '1.2.2' } as const;
export const WEB_OFICIAL = 'https://audiomorphic.vercel.app';

export const cliente = supabase as unknown as ClienteSupabase;

export function enlaceDeLaApp(): string {
  try {
    if (typeof location !== 'undefined' && location.protocol === 'https:' && location.hostname !== 'localhost') return `${location.origin}/`;
  } catch {
    /* sin location */
  }
  return `${WEB_OFICIAL}/`;
}

export function opcionesEstacion(extra: Partial<OpcionesEstacion> = {}): OpcionesEstacion {
  return { app: APP_STARSEED.id, cliente, ...extra };
}

/** Parámetros de la espiral → parámetros de una estación (sin lo propio de este aparato). */
export function parametrosDeEspiral(p: VisualizerParams): ParametrosSesion {
  return { tipo: 'audiomorphic', visual: visualDesdeParametros(parametrosQueViajan(p as unknown as Record<string, unknown>)) };
}

/** Parámetros de una estación → espiral de aquí (sin tocar VR/AR, menús ni fuente de audio). */
export function espiralDeParametros(p: ParametrosSesion, actuales: VisualizerParams, siguiendo: boolean): VisualizerParams {
  if (p.tipo !== 'audiomorphic') return actuales;
  return aplicarVisual(
    p.visual,
    actuales as unknown as Record<string, unknown>,
    (v: Record<string, ValorVisual>, base: Record<string, unknown>) => parametrosDesdeVisual(v, base),
    { siguiendo },
  ) as unknown as VisualizerParams;
}

export function datosPublicar(titulo: string, p: VisualizerParams, privada: boolean, descripcion?: string): DatosPublicar {
  return {
    fuente: 'audiomorphic',
    titulo: titulo.trim().slice(0, 100) || 'Espiral en vivo',
    enlace: enlaceDeLaApp(),
    params: parametrosDeEspiral(p),
    privada,
    descripcion,
    categorias: ['espiral'],
  };
}

export const publicarEstacion = (d: DatosPublicar) => estacion.publicar(d, opcionesEstacion());
export const seguirEstacion = (enlace: string) => estacion.seguir(enlace, opcionesEstacion());
export const retomarEstacion = (id: string) => estacion.retomar(id, opcionesEstacion());
export const misEstacionesApp = () => estacion.misEstaciones();
export const estacionesEnVivo = () => estacion.directorio(cliente, { app: APP_STARSEED.id, soloEnDirecto: true });

/* ─────────────── presencia como medio de la neurona ─────────────── */

let presenciaActiva: Presencia | null = null;
let motivoPresencia: string | null = null;
let arrancando: Promise<void> | null = null;

/** La app aparece como un MEDIO de su neurona en el OS (una vez). Devuelve una frase; nunca lanza. */
export async function iniciarPresencia(): Promise<string> {
  if (!presenciaActiva && !arrancando) {
    arrancando = (async () => {
      const r = await presencia({ cliente, app: APP_STARSEED });
      if ('presencia' in r) {
        presenciaActiva = r.presencia;
        motivoPresencia = null;
      } else {
        motivoPresencia = motivoDe(r);
      }
    })().finally(() => {
      arrancando = null;
    });
  }
  if (arrancando) await arrancando;
  return estadoPresencia();
}

export function estadoPresencia(): string {
  if (presenciaActiva) {
    if (presenciaActiva.aviso) return presenciaActiva.aviso;
    return presenciaActiva.neurona ? 'Esta app aparece como medio de tu neurona en StarSeed OS.' : 'Conectada a las neuronas de tu cuenta.';
  }
  return motivoPresencia ?? 'Entra con tu cuenta de StarSeed OS para aparecer en tus neuronas.';
}

export function detenerPresencia(): void {
  presenciaActiva?.detener();
  presenciaActiva = null;
  motivoPresencia = null;
}
