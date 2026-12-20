import type { AudiomorphicPresetRecord, Preset } from './starseedDb';
import type { SacredGeometryMode } from '../types';

// Utilidades para mostrar la información de un preset (energía, paleta, geometrías)
// en el explorador de la librería, sin depender de la UI.

export const LIBRARY_ROOT_LABEL = 'Librería';
export const PERSONAL_ROOT_LABEL = 'Mis Carpetas';
export const PERSONAL_NO_FOLDER_LABEL = 'Sin carpeta';

export const GEOMETRY_LABELS: Record<SacredGeometryMode, string> = {
  goldenSpiral: 'Espiral Dorada',
  flowerOfLife: 'Flor de la Vida',
  quantumWave: 'Onda Cuántica',
  torus: 'Toro',
  metatron: 'Cubo de Metatrón',
  merkaba: 'Merkaba',
  platonicSolids: 'Sólidos Platónicos',
  sriYantra: 'Sri Yantra',
  cymatics: 'Cimática',
  vectorEquilibrium: 'Vector Equilibrio',
  treeOfLife: 'Árbol de la Vida',
  yinYang: 'Yin-Yang',
  mandala1: 'Mandala I',
  mandala2: 'Mandala II',
  mandala3: 'Mandala III',
  holographicFractal: 'Fractal Holográfico',
  chakras: 'Chakras',
  om: 'Om',
  lotus: 'Loto',
  dharmaChakra: 'Rueda del Dharma',
};

export const parsePresetParams = (raw: unknown): Record<string, any> => {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return typeof raw === 'object' ? { ...(raw as Record<string, any>) } : {};
};

/** Energía 1 a 5: la declarada en la descripción, o estimada a partir de los ajustes. */
export const presetEnergy = (description: string | undefined, params: Record<string, any>, explicit?: number): number => {
  if (typeof explicit === 'number' && explicit >= 1 && explicit <= 5) return Math.round(explicit);
  const m = description ? /Energía\s+(\d)\s*\/\s*5/i.exec(description) : null;
  if (m) return Math.max(1, Math.min(5, Number(m[1])));
  const mode = String(params.autoRandomMode || '');
  if (mode === 'dj' || mode === 'chaotic') return 5;
  if (mode === 'rhythmic' || mode === 'rainbow') return 4;
  if (params.autoRandomOnBeat) return 3;
  if (mode === 'sacred' || mode === 'subtle' || mode === 'none') return 1;
  return 2;
};

/** Cinco colores de muestra a partir del tono base, rango y saturación del preset. */
export const presetPalette = (params: Record<string, any>): string[] => {
  const base = Number.isFinite(params.baseHue) ? Number(params.baseHue) : 200;
  const range = Number.isFinite(params.hueRange) ? Number(params.hueRange) : 120;
  const sat = Number.isFinite(params.saturation) ? Math.max(0, Math.min(100, Number(params.saturation))) : 90;
  const steps = 5;
  return Array.from({ length: steps }, (_, i) => {
    const hue = (((base + (range * i) / (steps - 1)) % 360) + 360) % 360;
    const light = sat < 8 ? 35 + i * 12 : 55;
    return `hsl(${hue.toFixed(0)}, ${sat}%, ${light}%)`;
  });
};

export const presetGeometryLabels = (params: Record<string, any>): string[] => {
  const modes: string[] = Array.isArray(params.sacredGeometryModes) ? params.sacredGeometryModes : [];
  return modes.map((m) => GEOMETRY_LABELS[m as SacredGeometryMode] || m);
};

/** Un preset tal como lo muestra el explorador, venga de la librería o de una carpeta personal. */
export interface ExplorerPreset {
  key: string;
  origin: 'library' | 'personal';
  title: string;
  description: string;
  author: string;
  category: string;
  /** Ruta de carpetas sin la raíz, p. ej. ["Librería Pública StarSeed", "Géneros", "House y Techno"]. */
  path: string[];
  folderLabel: string;
  energy: number;
  params: Record<string, any>;
  library?: AudiomorphicPresetRecord;
  personal?: Preset;
}

export const libraryRecordToExplorer = (record: AudiomorphicPresetRecord): ExplorerPreset => {
  const params = parsePresetParams(record.params);
  const parts = (record.folderPath || '').split('/').filter(Boolean);
  const path = parts[0] === LIBRARY_ROOT_LABEL ? parts.slice(1) : parts;
  return {
    key: `lib:${record.id}`,
    origin: 'library',
    title: record.title,
    description: record.description || '',
    author: record.author?.name || 'Audiomorphic',
    category: record.category,
    path,
    folderLabel: path[path.length - 1] || LIBRARY_ROOT_LABEL,
    energy: presetEnergy(record.description, params),
    params,
    library: record,
  };
};

export const personalPresetToExplorer = (preset: Preset): ExplorerPreset => {
  const params = parsePresetParams(preset.params);
  const folder = preset.folder || PERSONAL_NO_FOLDER_LABEL;
  return {
    key: `own:${preset.id}`,
    origin: 'personal',
    title: preset.name,
    description: preset.description || '',
    author: preset.author || 'Tú',
    category: preset.category || 'custom',
    path: [folder],
    folderLabel: folder,
    energy: presetEnergy(preset.description, params, preset.energy),
    params,
    personal: preset,
  };
};

export interface FolderNode {
  name: string;
  path: string[];
  children: FolderNode[];
  /** Presets que cuelgan de esta carpeta o de sus subcarpetas. */
  count: number;
}

/** Arma el árbol de carpetas de la librería a partir de las rutas de los presets. */
export const buildFolderTree = (items: ExplorerPreset[], rootName: string): FolderNode => {
  const root: FolderNode = { name: rootName, path: [], children: [], count: 0 };
  for (const item of items) {
    root.count += 1;
    let node = root;
    item.path.forEach((segment, idx) => {
      let child = node.children.find((c) => c.name === segment);
      if (!child) {
        child = { name: segment, path: item.path.slice(0, idx + 1), children: [], count: 0 };
        node.children.push(child);
      }
      child.count += 1;
      node = child;
    });
  }
  return root;
};

export const findFolderNode = (root: FolderNode, path: string[]): FolderNode | null => {
  let node: FolderNode | null = root;
  for (const segment of path) {
    node = node?.children.find((c) => c.name === segment) || null;
    if (!node) return null;
  }
  return node;
};

export const samePath = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);
