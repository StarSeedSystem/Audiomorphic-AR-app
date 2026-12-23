/**
 * estacionVisual — reglas PURAS para que una sesión de espiral de Audiomorphic viaje como estación
 * en vivo de StarSeed OS y se vea igual, al mismo tiempo, en todos los aparatos (2026-10-10).
 * ═══════════════════════════════════════════════════════════════════════════════
 * Contrato en el repo del OS: `architecture/vinculo-apps-starseed-link.md`.
 *
 * Viajan los parámetros de la espiral (no la imagen) y una línea de tiempo con instantes en el
 * reloj común. Cada aparato dibuja en local; el tiempo de la animación sale del reloj común, así que
 * la espiral gira igual en todos. Lo propio de cada aparato NO viaja: VR/AR, menús, fuente de
 * audio, parámetros bloqueados ni los objetivos internos de la interpolación.
 *
 * Sin red, sin React: se prueba con `npm test` (node --test) en `tests/`.
 */

import type { FotoEstacion, ParametrosSesion, ValorVisual } from './starseedLink';

/** Claves que son de ESTE aparato y nunca viajan (ni se pisan al seguir una estación). */
export const CLAVES_LOCALES = new Set<string>([
  'vrMode',
  'arMode',
  'vrDragRotation',
  'vrSplitScreen',
  'arPortalMode',
  'showIndicators',
  'menuTransparency',
  'menuAutoCloseTime',
  'audioSource',
  'lockedParams',
  'geometryData',
]);

const esLocal = (k: string) => CLAVES_LOCALES.has(k) || k.startsWith('target');

/** Parámetros de la espiral que viajan: sin lo local y sin los objetivos internos. */
export function parametrosQueViajan<T extends Record<string, unknown>>(p: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p ?? {})) if (!esLocal(k)) out[k] = v;
  return out;
}

/**
 * Aplica lo que trae la estación sobre los parámetros de aquí sin tocar lo local. Quien sigue una
 * estación deja el piloto automático en manos de quien transmite (si no, cada aparato derivaría
 * por su cuenta y dejarían de verse igual).
 */
export function aplicarVisual<T extends Record<string, unknown>>(
  visual: Record<string, ValorVisual>,
  actuales: T,
  desde: (v: Record<string, ValorVisual>, base: T) => T,
  op: { siguiendo: boolean },
): T {
  const limpio: Record<string, ValorVisual> = {};
  for (const [k, v] of Object.entries(visual ?? {})) {
    const base = k.endsWith('__lista') ? k.slice(0, -'__lista'.length) : k;
    if (!esLocal(base)) limpio[k] = v;
  }
  const nuevo = desde(limpio, actuales);
  return op.siguiendo && 'autoPilot' in nuevo ? ({ ...nuevo, autoPilot: false } as T) : nuevo;
}

/** Huella comparable de unos parámetros visuales (orden de claves estable). */
export function huellaVisual(p: ParametrosSesion | Record<string, ValorVisual> | null | undefined): string {
  if (!p) return '';
  const v = 'tipo' in p ? (p.tipo === 'audiomorphic' ? p.visual : null) : (p as Record<string, ValorVisual>);
  if (!v) return '';
  const claves = Object.keys(v).filter((k) => !esLocal(k.replace(/__lista$/, ''))).sort();
  return JSON.stringify(claves.map((k) => [k, v[k]]));
}

/** Como mucho un envío de parámetros cada tanto (el piloto automático cambia muchas veces por segundo). */
export const INTERVALO_ENVIO_MS = 1500;
export const ESPERA_PROPIO_MS = 5000;

export interface Enviado {
  huella: string;
  hace: number;
}

/** ¿Aplicar lo que trae la estación? No, si es igual o si es un cambio propio que aún no ha vuelto. */
export function debeAplicar(op: { foto: string; local: string; enviado: Enviado | null }): boolean {
  if (!op.foto || op.foto === op.local) return false;
  const esperandoPropio = !!op.enviado && op.enviado.huella === op.local && op.enviado.hace < ESPERA_PROPIO_MS;
  return !esperandoPropio;
}

/** ¿Mandar los parámetros de aquí? Solo con control, si cambiaron y respetando el intervalo. */
export function debeEnviar(op: { control: boolean; local: string; foto: string; enviado: Enviado | null }): { ahora: boolean; enMs: number } {
  if (!op.control || !op.local || op.local === op.foto) return { ahora: false, enMs: -1 };
  if (op.enviado && op.enviado.huella === op.local && op.enviado.hace < ESPERA_PROPIO_MS) return { ahora: false, enMs: -1 };
  const espera = op.enviado ? Math.max(0, INTERVALO_ENVIO_MS - op.enviado.hace) : 0;
  return espera === 0 ? { ahora: true, enMs: 0 } : { ahora: false, enMs: espera };
}

/**
 * Milisegundos de reproducción de la estación en el instante común `ahora` (lo que mueve la
 * animación): corre mientras suena, se congela en pausa, 0 antes de empezar.
 */
export function posicionComun(f: Pick<FotoEstacion, 'fase' | 'ancla' | 'posicionMs'> | null | undefined, ahora: number): number | null {
  if (!f) return null;
  if (f.fase === 'sonando' && typeof f.ancla === 'number') return Math.max(0, ahora - f.ancla);
  return Math.max(0, f.posicionMs || 0);
}

/** El tiempo de la animación de la espiral para una posición común (equivale a 60 cuadros/s). */
export function tiempoAnimacion(posicionMs: number, velocidad: number): number {
  return (posicionMs * 60) / 1000 * velocidad;
}

/** La precisión medida del reloj común, en palabras. */
export function textoReloj(r: FotoEstacion['reloj'] | null | undefined): string {
  if (!r) return 'sin reloj';
  if (r.modo === 'referencia') return 'reloj de referencia (este aparato)';
  if (typeof r.precisionMs === 'number' && Number.isFinite(r.precisionMs)) {
    const p = r.precisionMs < 1 ? '< 1' : String(Math.round(r.precisionMs));
    const cota = typeof r.cotaMs === 'number' && Number.isFinite(r.cotaMs) ? ` (cota ${Math.round(r.cotaMs)} ms)` : '';
    return `reloj común ± ${p} ms${cota}`;
  }
  return 'midiendo el reloj común…';
}

export const TEXTO_FASE: Record<string, string> = {
  esperando: 'Lista para empezar',
  sonando: 'En vivo para todos',
  pausada: 'En pausa',
  terminada: 'Terminada',
};

/** Enlace de una estación en la dirección de la app (`?estacion=<enlace del OS>`). */
export function enlaceDesdeDireccion(href: string): string | null {
  try {
    const u = new URL(href);
    const e = u.searchParams.get('estacion');
    if (e && /^https?:\/\//.test(e)) return e;
    if (u.pathname.includes('/estaciones/vivo/')) return u.toString();
  } catch {
    /* dirección rara */
  }
  return null;
}

/**
 * Tiempo de la animación siguiendo el reloj común. Con velocidad constante es la misma cuenta en
 * todos los aparatos; si la velocidad cambia (piloto automático, sliders) sigue desde donde iba, sin saltos.
 */
export function crearTiempoComun() {
  let velocidad: number | null = null;
  let desdePos = 0;
  let desdeTiempo = 0;
  return {
    en(posicionMs: number, v: number): number {
      if (velocidad === null || posicionMs < desdePos) {
        desdePos = 0;
        desdeTiempo = 0;
        velocidad = v;
      }
      const t = desdeTiempo + tiempoAnimacion(posicionMs - desdePos, velocidad);
      if (v !== velocidad) {
        desdePos = posicionMs;
        desdeTiempo = t;
        velocidad = v;
      }
      return t;
    },
    soltar() {
      velocidad = null;
      desdePos = 0;
      desdeTiempo = 0;
    },
  };
}
