/**
 * Audiomorphic como MEDIO de su neurona en StarSeed OS (kit StarSeed Link).
 * Integrado de la rama vinculo-starseed-1010. Nunca lanza: sin cuenta o sin red no hace nada.
 */
import { supabase } from './supabaseClient';
import { presencia, type Presencia } from './starseedLink/presencia';
import type { ClienteSupabase } from './starseedLink/supabase';

let activa: Presencia | null = null;
let turno = 0;

export async function iniciarPresencia(version: string): Promise<void> {
  const mio = ++turno;
  if (activa) return;
  try {
    const r = await presencia({
      cliente: supabase as unknown as ClienteSupabase,
      app: { id: 'audiomorphic', nombre: 'Audiomorphic', version },
    });
    if (!('presencia' in r)) return;
    // Si se cerró la sesión mientras conectaba, no se deja el canal abierto.
    if (mio !== turno) r.presencia.detener();
    else activa = r.presencia;
  } catch {
    /* sin red: la app sigue igual */
  }
}

export function detenerPresencia(): void {
  turno++;
  activa?.detener();
  activa = null;
}
