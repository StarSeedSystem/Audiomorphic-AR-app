/**
 * starseedDb.ts
 * ---------------------------------------------------------------------------
 * Conexión soberana con la nueva base de datos de StarSeed OS.
 * Proyecto: el que diga StarSeed OS (`lib/supabaseClient.ts`, StarSeed Link 2026-10-10);
 * ya no se fija aquí (la base vieja pqzdpmedcsgcedkvndzl está retirada por tráfico).
 *
 * Principios:
 *  - LOCAL ES LA VERDAD: Tolerante a fallos sin conexión; el almacenamiento local
 *    (localStorage) siempre prevalece y mantiene al usuario operativo.
 *  - NUBE SOBERANA: Sincronización bidireccional con las tablas `user_settings`,
 *    `entity_state` y perfiles de `os_profiles`.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from './supabaseClient';

/** URL y clave anon del proyecto activo del OS (las da `config()` del kit; públicas por diseño). */
export const STARSEED_SUPABASE_URL = SUPABASE_URL;
export const STARSEED_SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;

/** El MISMO cliente que el resto de la app: una sola sesión y un solo GoTrue en la página. */
export function getStarSeedDb(): SupabaseClient {
  return supabase;
}

export interface StarSeedProfile {
  id: string;
  user_id?: string;
  handle?: string;
  display_name?: string;
  avatar_url?: string;
  bio?: string;
  updated_at?: string;
}

export interface ThankYouCardRecord {
  id: string;
  userId?: string;
  donorName: string;
  tierId: string;
  tierName: string;
  amount: string;
  issuedAt: string;
  folderPath: string; // Ubicación en biblioteca, e.g. "Biblioteca/Donaciones/Tarjetas"
  cardTheme: 'gold' | 'iridescent' | 'holographic' | 'celestial';
  message?: string;
}

export interface AudiomorphicPresetRecord {
  id: string;
  title: string;
  description: string;
  category: 'genesis' | 'harmonic' | 'drift' | 'quantum' | 'community' | 'custom' | 'rhythmic' | 'sacred' | 'essentials';
  author: {
    id?: string;
    name: string;
    handle?: string;
  };
  isOfficial: boolean;
  isPublic: boolean;
  orderIndex: number;
  folderPath: string;
  params: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}
