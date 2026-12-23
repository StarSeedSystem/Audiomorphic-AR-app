/**
 * Pruebas de la espiral de Audiomorphic como estación en vivo de StarSeed OS (2026-10-10).
 * `npm test` (node --test, sin dependencias nuevas).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  aplicarVisual,
  crearTiempoComun,
  debeAplicar,
  debeEnviar,
  enlaceDesdeDireccion,
  huellaVisual,
  INTERVALO_ENVIO_MS,
  parametrosQueViajan,
  posicionComun,
  textoReloj,
  tiempoAnimacion,
} from '../lib/estacionVisual.ts';
import { parametrosDesdeVisual, visualDesdeParametros, leerEstado, serializarEstado, aplicarAccion, MAX_BYTES_ESTADO } from '../lib/starseedLink/modelo.ts';
import { DEFAULT_PARAMS } from '../types.ts';

const desde = (v: Record<string, unknown>, base: Record<string, unknown>) => parametrosDesdeVisual(v as never, base);

test('lo de cada aparato no viaja: VR/AR, menús, fuente de audio, bloqueos ni objetivos internos', () => {
  const p = { ...DEFAULT_PARAMS, vrMode: true, audioSource: 'system', targetZoom: 3, lockedParams: ['k'] } as Record<string, unknown>;
  const viaja = parametrosQueViajan(p);
  for (const k of ['vrMode', 'arMode', 'audioSource', 'targetZoom', 'lockedParams', 'showIndicators', 'menuTransparency']) assert.equal(k in viaja, false, k);
  for (const k of ['k', 'psi', 'z0_r', 'z0_i', 'iter', 'zoom', 'baseHue', 'autoPilot']) assert.equal(k in viaja, true, k);
});

test('la espiral entera cabe en una estación (≤ 120 claves) y vuelve igual', () => {
  const visual = visualDesdeParametros(parametrosQueViajan(DEFAULT_PARAMS as unknown as Record<string, unknown>));
  const n = Object.keys(visual).length;
  assert.ok(n > 40 && n <= 120, `claves: ${n}`);
  const otro = { ...DEFAULT_PARAMS, k: 1.7, psi: 0.33, baseHue: 280, vrMode: true } as unknown as Record<string, unknown>;
  const vuelta = aplicarVisual(visualDesdeParametros(parametrosQueViajan(otro)) as never, DEFAULT_PARAMS as unknown as Record<string, unknown>, desde as never, { siguiendo: false });
  assert.equal(vuelta.k, 1.7);
  assert.equal(vuelta.psi, 0.33);
  assert.equal(vuelta.baseHue, 280);
  // El modo VR de quien transmite no se impone aquí.
  assert.equal(vuelta.vrMode, DEFAULT_PARAMS.vrMode);
  assert.equal(huellaVisual(visualDesdeParametros(parametrosQueViajan(vuelta))), huellaVisual(visualDesdeParametros(parametrosQueViajan(otro))));
});

test('quien sigue deja el piloto automático a quien transmite', () => {
  const host = { ...DEFAULT_PARAMS, autoPilot: true } as unknown as Record<string, unknown>;
  const visual = visualDesdeParametros(parametrosQueViajan(host));
  const aqui = aplicarVisual(visual as never, { ...DEFAULT_PARAMS, autoPilot: true } as unknown as Record<string, unknown>, desde as never, { siguiendo: true });
  assert.equal(aqui.autoPilot, false);
  const anfitrion = aplicarVisual(visual as never, DEFAULT_PARAMS as unknown as Record<string, unknown>, desde as never, { siguiendo: false });
  assert.equal(anfitrion.autoPilot, true);
});

test('aplicar: igual → no; distinto → sí; cambio propio en camino → esperar', () => {
  assert.equal(debeAplicar({ foto: 'A', local: 'A', enviado: null }), false);
  assert.equal(debeAplicar({ foto: 'B', local: 'A', enviado: null }), true);
  assert.equal(debeAplicar({ foto: 'B', local: 'A', enviado: { huella: 'A', hace: 200 } }), false);
  assert.equal(debeAplicar({ foto: 'B', local: 'A', enviado: { huella: 'A', hace: 60_000 } }), true);
});

test('enviar: solo con control, como mucho uno cada 1,5 s', () => {
  assert.deepEqual(debeEnviar({ control: false, local: 'B', foto: 'A', enviado: null }), { ahora: false, enMs: -1 });
  assert.deepEqual(debeEnviar({ control: true, local: 'A', foto: 'A', enviado: null }), { ahora: false, enMs: -1 });
  assert.deepEqual(debeEnviar({ control: true, local: 'B', foto: 'A', enviado: null }), { ahora: true, enMs: 0 });
  assert.deepEqual(debeEnviar({ control: true, local: 'C', foto: 'A', enviado: { huella: 'B', hace: 500 } }), { ahora: false, enMs: INTERVALO_ENVIO_MS - 500 });
  assert.deepEqual(debeEnviar({ control: true, local: 'B', foto: 'A', enviado: { huella: 'B', hace: 100 } }), { ahora: false, enMs: -1 });
});

test('la animación sale del reloj común: misma posición → mismo tiempo en todos', () => {
  assert.equal(posicionComun({ fase: 'sonando', ancla: 1000, posicionMs: 0 }, 4000), 3000);
  assert.equal(posicionComun({ fase: 'pausada', ancla: null, posicionMs: 2500 }, 9000), 2500);
  assert.equal(posicionComun({ fase: 'esperando', ancla: null, posicionMs: 0 }, 9000), 0);
  assert.equal(posicionComun(null, 9000), null);
  // 1 s a 60 cuadros/s con velocidad 0,5 = 30 pasos, igual que la app sin estación.
  assert.equal(tiempoAnimacion(1000, 0.5), 30);
});

test('una sesión larga de espiral cabe en el estado que leen los que llegan tarde', () => {
  const visual = visualDesdeParametros(parametrosQueViajan(DEFAULT_PARAMS as unknown as Record<string, unknown>));
  const ficha = { v: 1 as const, id: 'a'.repeat(22), fuente: 'audiomorphic' as const, titulo: 'Espiral', enlace: '/estaciones', pk: 'p'.repeat(87), privada: false, params: { tipo: 'audiomorphic' as const, visual }, creada: 1_791_600_000_000 };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let e: any = { ficha, linea: [], rev: 0 };
  e = aplicarAccion(e, { n: 1, t: ficha.creada + 5, tipo: 'iniciar' } as never);
  for (let i = 0; i < 300; i++) e = aplicarAccion(e, { n: 2 + i, t: ficha.creada + 1500 * (i + 1), tipo: 'parametros', params: { tipo: 'audiomorphic', visual: { ...visual, k: i } } } as never);
  const json = serializarEstado(e);
  assert.ok(json.length <= MAX_BYTES_ESTADO, `${json.length} bytes`);
  assert.ok(leerEstado(json));
});

test('reloj en palabras y enlace por la dirección', () => {
  assert.equal(textoReloj({ modo: 'sincronizado', precisionMs: 1.4, cotaMs: 3.2 }), 'reloj común ± 1 ms (cota 3 ms)');
  const vivo = 'https://starseed-os.vercel.app/estaciones/vivo/x?f=audiomorphic';
  assert.equal(enlaceDesdeDireccion(`https://audiomorphic.vercel.app/?estacion=${encodeURIComponent(vivo)}`), vivo);
  assert.equal(enlaceDesdeDireccion('https://audiomorphic.vercel.app/?estacion=data:x'), null);
});

test('el tiempo común no da saltos al cambiar la velocidad', () => {
  const t = crearTiempoComun();
  assert.equal(t.en(1000, 0.5), 30);
  assert.equal(t.en(600_000, 0.5), 18_000);
  const antes = t.en(600_016, 0.2);
  assert.ok(Math.abs(antes - 18_000) < 1);
  assert.ok(t.en(600_032, 0.2) - antes < 1);
  t.soltar();
  assert.equal(t.en(1000, 0.5), 30);
});
