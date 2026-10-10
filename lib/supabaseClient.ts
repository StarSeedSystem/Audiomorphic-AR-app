import { createClient } from '@supabase/supabase-js';
import { config as configVinculo, configSincrona } from './starseed-link/config';

// ── Cuenta StarSeed OS: a qué base de datos se conecta (StarSeed Link, 2026-10-10) ──────────────
// Antes estaba fijada aquí la base vieja del OS (pqzdpmedcsgcedkvndzl), retirada por tráfico: el
// inicio de sesión daba «exceed_egress_quota», como le pasó a Omnifrecuencias. Regla del contrato
// `architecture/vinculo-apps-starseed-link.md` del OS: ninguna app vinculada fija la base del OS.
// Orden: lo último que dijo el OS (`/api/vinculo/config`, guardado) → el entorno de compilación si
// no es un proyecto retirado → este respaldo (el proyecto activo). En segundo plano se pregunta
// al OS y su respuesta vale desde el próximo arranque. Las claves anon son públicas por diseño (van
// en el navegador); nunca se pone aquí una clave de servicio.
const PROYECTO_ACTIVO = { url: 'https://jhgvhkypqadfdkkqoxta.supabase.co', anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpoZ3Zoa3lwcWFkZmRra3FveHRhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA2NDUzNTcsImV4cCI6MjEwNjIyMTM1N30.egttZeqJm7quC962Hk5Lq_nInGmsCml6n0G37N6y4V0' };

const ENTORNO = {
  url: ((import.meta as any).env?.VITE_SUPABASE_URL as string | undefined) || '',
  anonKey: ((import.meta as any).env?.VITE_SUPABASE_ANON_KEY as string | undefined) || '',
};

export const CONFIG_VINCULO = configSincrona({ entorno: ENTORNO, respaldo: PROYECTO_ACTIVO });
const CONFIG = CONFIG_VINCULO.supabase ?? PROYECTO_ACTIVO;
export const SUPABASE_URL = CONFIG.url;
export const SUPABASE_ANON_KEY = CONFIG.anonKey;

if (typeof window !== 'undefined') {
  void configVinculo({ entorno: ENTORNO, respaldo: PROYECTO_ACTIVO }).catch(() => undefined);
}

// Una sola cuenta para todo StarSeed: mismo proyecto, storageKey compartido, UN solo cliente
// (lib/starseedDb.ts devuelve este mismo).
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'starseed.auth' },
});
