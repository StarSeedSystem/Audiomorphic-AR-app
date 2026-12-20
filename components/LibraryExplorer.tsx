import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Library,
  Play,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { AudiomorphicPresetRecord, Preset, PresetSourceMeta } from '../lib/starseedDb';
import type { SacredGeometryMode } from '../types';
import {
  buildFolderTree,
  ExplorerPreset,
  findFolderNode,
  GEOMETRY_LABELS,
  libraryRecordToExplorer,
  LIBRARY_ROOT_LABEL,
  personalPresetToExplorer,
  PERSONAL_NO_FOLDER_LABEL,
  PERSONAL_ROOT_LABEL,
  presetGeometryLabels,
  presetPalette,
} from '../lib/presetMeta';

// =============================================================================
// Explorador de la Librería de Presets (Ajustes Automáticos)
// -----------------------------------------------------------------------------
// - Navega todas las carpetas de la librería y las carpetas personales.
// - Busca en todo, filtra por energía 1-5 y ordena.
// - Ficha completa de cada preset con sus ajustes editables.
// - Carga el preset o lo guarda en una carpeta personal con toda su información.
// Sin transformaciones 3D ni perspectivas: el menú debe quedarse quieto en todos
// los dispositivos.
// =============================================================================

export interface LibraryExplorerSaveRequest {
  name: string;
  description: string;
  params: Record<string, unknown>;
  folder: string;
  category: string;
  meta: PresetSourceMeta;
}

interface LibraryExplorerProps {
  libraryPresets: AudiomorphicPresetRecord[];
  personalPresets: Preset[];
  personalFolders: string[];
  defaultTargetFolder?: string;
  onClose: () => void;
  onApply: (item: ExplorerPreset, params: Record<string, unknown>) => void;
  onSelectLibrary?: (record: AudiomorphicPresetRecord) => void;
  onSaveToFolder: (req: LibraryExplorerSaveRequest) => Promise<void>;
  onUpdatePersonal: (id: string, patch: { name: string; description: string; params: Record<string, unknown> }) => Promise<void>;
}

type SortMode = 'custom' | 'name' | 'energy-asc' | 'energy-desc';

const ENERGY_NAMES = ['', 'Contemplativo', 'Suave', 'En movimiento', 'Bailable', 'Pista de baile'];

// --- Controles editables de la ficha ----------------------------------------
type NumField = { kind: 'num'; key: string; label: string; min: number; max: number; step: number };
type BoolField = { kind: 'bool'; key: string; label: string };
type SelField = { kind: 'sel'; key: string; label: string; options: Array<[string, string]> };
type Field = NumField | BoolField | SelField;

const SETTING_GROUPS: Array<{ title: string; fields: Field[] }> = [
  {
    title: 'Piloto automático y ritmo',
    fields: [
      { kind: 'sel', key: 'autoPilotMode', label: 'Modo de piloto', options: [['drift', 'Deriva'], ['harmonic', 'Armónico'], ['genesis', 'Génesis']] },
      {
        kind: 'sel', key: 'autoRandomMode', label: 'Cambios automáticos', options: [
          ['none', 'Ninguno'], ['subtle', 'Sutil'], ['harmonic', 'Armónico'], ['sacred', 'Sagrado'], ['rhythmic', 'Rítmico'],
          ['rainbow', 'Arcoíris'], ['astral', 'Astral'], ['smart', 'Inteligente'], ['dj', 'DJ'], ['chaotic', 'Caótico'], ['random', 'Aleatorio'],
        ],
      },
      { kind: 'bool', key: 'autoRandomOnBeat', label: 'Reaccionar al golpe (beat)' },
      { kind: 'num', key: 'autoViscosity', label: 'Suavidad de transiciones', min: 0.9, max: 0.995, step: 0.001 },
      { kind: 'num', key: 'autoSpeed', label: 'Velocidad de deriva', min: 0.1, max: 2.5, step: 0.05 },
      { kind: 'num', key: 'sensitivity', label: 'Sensibilidad al audio', min: 0.5, max: 10, step: 0.1 },
      { kind: 'num', key: 'autoEmotionSensitivity', label: 'Sensibilidad emocional', min: 0, max: 100, step: 1 },
    ],
  },
  {
    title: 'Espiral',
    fields: [
      { kind: 'num', key: 'k', label: 'Expansión (K)', min: 0.99, max: 1.02, step: 0.0005 },
      { kind: 'num', key: 'psi', label: 'Ángulo (Ψ)', min: 0.3, max: 3.2, step: 0.001 },
      { kind: 'num', key: 'iter', label: 'Detalle', min: 500, max: 3000, step: 50 },
      { kind: 'num', key: 'spiralThickness', label: 'Grosor', min: 0.3, max: 3, step: 0.05 },
      { kind: 'sel', key: 'spiralRenderMode', label: 'Trazo', options: [['continuous', 'Continuo'], ['dots', 'Puntos'], ['dashed', 'Discontinuo']] },
      { kind: 'sel', key: 'spiralDotShape', label: 'Forma de punto', options: [['circle', 'Círculo'], ['diamond', 'Diamante'], ['star', 'Estrella'], ['ring', 'Anillo']] },
    ],
  },
  {
    title: 'Color',
    fields: [
      { kind: 'num', key: 'baseHue', label: 'Tono base', min: 0, max: 360, step: 1 },
      { kind: 'num', key: 'hueRange', label: 'Rango de color', min: 0, max: 360, step: 1 },
      { kind: 'num', key: 'saturation', label: 'Saturación', min: 0, max: 100, step: 1 },
      { kind: 'num', key: 'brightness', label: 'Brillo', min: 0, max: 30, step: 0.5 },
      { kind: 'num', key: 'hueSpeed', label: 'Velocidad de color', min: 0, max: 1, step: 0.01 },
      { kind: 'bool', key: 'harmonicColor', label: 'Color armónico (sigue la música)' },
    ],
  },
  {
    title: 'Geometría sagrada',
    fields: [
      { kind: 'num', key: 'sgGlobalOpacity', label: 'Opacidad', min: 0, max: 1, step: 0.01 },
      { kind: 'num', key: 'sgGlobalFlowSpeed', label: 'Velocidad de flujo', min: 0, max: 1.5, step: 0.01 },
      { kind: 'num', key: 'sgGlobalAudioReactivity', label: 'Reacción al audio', min: 0, max: 2.5, step: 0.05 },
    ],
  },
  {
    title: 'Campo holográfico',
    fields: [
      { kind: 'bool', key: 'omniFieldEnabled', label: 'Campo holográfico activo' },
      {
        kind: 'sel', key: 'omniGeometryMode', label: 'Forma', options: [
          ['autoResonance', 'Autoresonancia'], ['holographicGalaxy', 'Galaxia'], ['harmonicMandala', 'Mandala armónico'],
          ['heterodyneLattice', 'Red heterodina'], ['phyllotaxisCymatic', 'Filotaxis cimática'], ['roseHarmonic', 'Rosa armónica'],
        ],
      },
      {
        kind: 'sel', key: 'omniColorMode', label: 'Color', options: [
          ['visualizerSync', 'Igual que la espiral'], ['opticalOctave', 'Octava óptica'], ['monochromePearl', 'Perla'],
          ['harmonicIntervals', 'Intervalos'], ['starseedHologram', 'Holograma StarSeed'], ['cymaticAurora', 'Aurora cimática'],
        ],
      },
      { kind: 'num', key: 'omniOpacity', label: 'Opacidad', min: 0.1, max: 1, step: 0.01 },
    ],
  },
  {
    title: 'Fondo',
    fields: [
      {
        kind: 'sel', key: 'bgMode', label: 'Tipo de fondo', options: [
          ['solid', 'Sólido'], ['gradient', 'Degradado'], ['organic-fade', 'Fundido orgánico'], ['liquid-rainbow', 'Arcoíris líquido'],
          ['crystal-bubbles', 'Burbujas de cristal'], ['morphing-colors', 'Colores en metamorfosis'],
        ],
      },
      { kind: 'num', key: 'bgSpeed', label: 'Velocidad del fondo', min: 0, max: 1.5, step: 0.01 },
      { kind: 'bool', key: 'bgVignette', label: 'Viñeta' },
    ],
  },
];

const ALL_GEOMETRIES = Object.keys(GEOMETRY_LABELS) as SacredGeometryMode[];

const formatNum = (v: number, step: number) => {
  if (!Number.isFinite(v)) return '-';
  const decimals = step >= 1 ? 0 : Math.min(4, Math.max(1, Math.ceil(-Math.log10(step))));
  return v.toFixed(decimals);
};

const EnergyDots: React.FC<{ value: number }> = ({ value }) => (
  <span className="inline-flex items-center gap-0.5" title={`Energía ${value}/5 · ${ENERGY_NAMES[value] || ''}`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <span key={i} className={`w-1.5 h-1.5 rounded-full ${i <= value ? 'bg-amber-300' : 'bg-white/15'}`} />
    ))}
  </span>
);

const PaletteStrip: React.FC<{ params: Record<string, any>; className?: string }> = ({ params, className }) => (
  <div className={`flex h-1.5 rounded-full overflow-hidden ${className || ''}`}>
    {presetPalette(params).map((c, i) => (
      <span key={i} className="flex-1" style={{ background: c }} />
    ))}
  </div>
);

const LibraryExplorer: React.FC<LibraryExplorerProps> = ({
  libraryPresets,
  personalPresets,
  personalFolders,
  defaultTargetFolder,
  onClose,
  onApply,
  onSelectLibrary,
  onSaveToFolder,
  onUpdatePersonal,
}) => {
  const [root, setRoot] = useState<'library' | 'personal'>('library');
  const [path, setPath] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [energyFilter, setEnergyFilter] = useState<number>(0);
  const [sortMode, setSortMode] = useState<SortMode>('custom');

  const [detail, setDetail] = useState<ExplorerPreset | null>(null);
  const [draftParams, setDraftParams] = useState<Record<string, any>>({});
  const [draftName, setDraftName] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [targetFolder, setTargetFolder] = useState<string>(defaultTargetFolder || '');
  const [newFolder, setNewFolder] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const libraryItems = useMemo(() => libraryPresets.map(libraryRecordToExplorer), [libraryPresets]);
  const personalItems = useMemo(() => personalPresets.map(personalPresetToExplorer), [personalPresets]);
  const libraryTree = useMemo(() => buildFolderTree(libraryItems, LIBRARY_ROOT_LABEL), [libraryItems]);

  const personalFolderList = useMemo(() => {
    const names = new Set<string>();
    personalFolders.filter(Boolean).forEach((f) => names.add(f));
    personalPresets.forEach((p) => names.add(p.folder || PERSONAL_NO_FOLDER_LABEL));
    return Array.from(names);
  }, [personalFolders, personalPresets]);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3200);
  };

  const applyFilters = (list: ExplorerPreset[]) => {
    let out = list;
    if (energyFilter > 0) out = out.filter((p) => p.energy === energyFilter);
    const q = query.trim().toLowerCase();
    if (q) {
      out = out.filter((p) => {
        const hay = [p.title, p.description, p.author, p.folderLabel, ...presetGeometryLabels(p.params)].join(' ').toLowerCase();
        return hay.includes(q);
      });
    }
    const sorted = [...out];
    if (sortMode === 'name') sorted.sort((a, b) => a.title.localeCompare(b.title));
    if (sortMode === 'energy-asc') sorted.sort((a, b) => a.energy - b.energy);
    if (sortMode === 'energy-desc') sorted.sort((a, b) => b.energy - a.energy);
    return sorted;
  };

  const searching = query.trim().length > 0 || energyFilter > 0;

  // Contenido de la carpeta actual
  const currentNode = root === 'library' ? findFolderNode(libraryTree, path) : null;
  const subfolders =
    root === 'library'
      ? (currentNode?.children || []).map((c) => ({ name: c.name, count: c.count, path: c.path }))
      : path.length === 0
      ? personalFolderList.map((name) => ({
          name,
          count: personalItems.filter((p) => p.folderLabel === name).length,
          path: [name],
        }))
      : [];

  const folderPresets = useMemo(() => {
    if (searching) {
      return applyFilters(root === 'library' ? libraryItems : personalItems);
    }
    if (root === 'library') {
      return applyFilters(
        libraryItems.filter((p) => p.path.length === path.length && p.path.every((seg, i) => seg === path[i]))
      );
    }
    if (path.length === 0) return [];
    return applyFilters(personalItems.filter((p) => p.folderLabel === path[0]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searching, root, path, libraryItems, personalItems, query, energyFilter, sortMode]);

  const openDetail = (item: ExplorerPreset) => {
    setDetail(item);
    setDraftParams({ ...item.params });
    setDraftName(item.title);
    setDraftDescription(item.description);
    setNewFolder('');
    if (item.origin === 'personal' && item.personal) setTargetFolder(item.personal.folder || '');
  };

  const isDirty =
    !!detail &&
    (draftName.trim() !== detail.title ||
      draftDescription.trim() !== detail.description.trim() ||
      JSON.stringify(draftParams) !== JSON.stringify(detail.params));

  const setParam = (key: string, value: unknown) => setDraftParams((prev) => ({ ...prev, [key]: value }));

  const toggleGeometry = (mode: SacredGeometryMode) => {
    setDraftParams((prev) => {
      const current: string[] = Array.isArray(prev.sacredGeometryModes) ? prev.sacredGeometryModes : [];
      const next = current.includes(mode) ? current.filter((m) => m !== mode) : [...current, mode];
      return { ...prev, sacredGeometryModes: next, sacredGeometryEnabled: next.length > 0 };
    });
  };

  const buildMeta = (item: ExplorerPreset): PresetSourceMeta => ({
    author: item.author,
    sourceId: item.library ? item.library.id : item.personal?.sourceId,
    sourceFolder: item.library ? item.library.folderPath : item.personal?.sourceFolder,
    energy: item.energy,
    tags: presetGeometryLabels(draftParams),
  });

  const handleSave = async () => {
    if (!detail) return;
    const folder = newFolder.trim() || targetFolder;
    const name = draftName.trim() || detail.title;
    await onSaveToFolder({
      name,
      description: draftDescription.trim(),
      params: draftParams,
      folder,
      category: detail.category === 'essentials' ? 'custom' : detail.category,
      meta: buildMeta(detail),
    });
    setNewFolder('');
    if (folder) setTargetFolder(folder);
    flash(`"${name}" se guardó en ${folder ? `la carpeta "${folder}"` : 'tus presets (sin carpeta)'}.`);
  };

  const handleUpdate = async () => {
    if (!detail?.personal) return;
    await onUpdatePersonal(detail.personal.id, {
      name: draftName.trim() || detail.title,
      description: draftDescription.trim(),
      params: draftParams,
    });
    const refreshed: ExplorerPreset = { ...detail, title: draftName.trim() || detail.title, description: draftDescription.trim(), params: { ...draftParams } };
    setDetail(refreshed);
    flash('Tu copia se actualizó.');
  };

  const goToFolder = (nextRoot: 'library' | 'personal', nextPath: string[]) => {
    setRoot(nextRoot);
    setPath(nextPath);
    setDetail(null);
  };

  // ----------------------------------------------------------------- render
  const header = (
    <div className="flex items-center justify-between pb-2 border-b border-white/10">
      <div className="flex items-center gap-1.5 min-w-0">
        <Library size={14} className="text-purple-300 shrink-0" />
        <span className="text-xs font-bold text-white truncate">Librería de Presets</span>
        <span className="text-[9px] font-mono px-1.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-500/30 shrink-0">
          {libraryItems.length + personalItems.length}
        </span>
      </div>
      <button type="button" onClick={onClose} className="text-gray-400 hover:text-white p-1 cursor-pointer" title="Cerrar librería">
        <X size={14} />
      </button>
    </div>
  );

  const noticeBar = notice && (
    <div className="text-[10px] text-emerald-200 bg-emerald-500/15 border border-emerald-500/30 rounded-lg px-2 py-1 flex items-center gap-1">
      <Check size={11} className="shrink-0" />
      <span>{notice}</span>
    </div>
  );

  // ------------------------------------------------------------- ficha
  if (detail) {
    const geoActive: string[] = Array.isArray(draftParams.sacredGeometryModes) ? draftParams.sacredGeometryModes : [];
    const sourcePath = detail.origin === 'library' ? [LIBRARY_ROOT_LABEL, ...detail.path] : [PERSONAL_ROOT_LABEL, ...detail.path];
    const folderChoices = Array.from(new Set(personalFolders.filter(Boolean)));

    return (
      <div className="mb-3 p-3 bg-black/90 border border-purple-500/40 rounded-xl space-y-3">
        {header}
        <button
          type="button"
          onClick={() => setDetail(null)}
          className="text-[11px] text-cyan-300 hover:text-cyan-200 flex items-center gap-1 cursor-pointer"
        >
          <ArrowLeft size={12} /> Volver a {detail.folderLabel}
        </button>

        <div className="space-y-2">
          <PaletteStrip params={draftParams} />
          <input
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            className="w-full bg-transparent text-sm font-bold text-white outline-none border-b border-white/15 focus:border-purple-400 pb-0.5"
            aria-label="Nombre del preset"
          />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-gray-400">
            <span>Autor: <strong className="text-gray-200">{detail.author}</strong></span>
            <span className="flex items-center gap-1">Energía <EnergyDots value={detail.energy} /> <span className="text-gray-300">{ENERGY_NAMES[detail.energy]}</span></span>
          </div>
          <div className="text-[10px] text-gray-400 flex items-center gap-1 flex-wrap">
            <FolderOpen size={11} className="text-cyan-400 shrink-0" />
            {sourcePath.map((seg, i) => (
              <React.Fragment key={`${seg}-${i}`}>
                {i > 0 && <ChevronRight size={10} className="text-gray-600" />}
                <span className={i === sourcePath.length - 1 ? 'text-cyan-200' : ''}>{seg}</span>
              </React.Fragment>
            ))}
          </div>
          <textarea
            value={draftDescription}
            onChange={(e) => setDraftDescription(e.target.value)}
            rows={4}
            className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-[11px] text-gray-200 leading-relaxed outline-none focus:border-purple-400 resize-y"
            aria-label="Descripción del preset"
          />
        </div>

        {/* Acciones principales */}
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              onApply(detail, draftParams);
              flash(`"${draftName.trim() || detail.title}" está sonando en el visualizador.`);
            }}
            className="px-3 py-1.5 rounded-lg bg-cyan-600/40 hover:bg-cyan-600/60 text-cyan-100 border border-cyan-400/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Play size={12} /> Cargar
          </button>
          {detail.origin === 'library' && detail.library && onSelectLibrary && (
            <button
              type="button"
              onClick={() => {
                onSelectLibrary({ ...detail.library!, title: draftName.trim() || detail.title, description: draftDescription, params: draftParams });
                flash('Preset seleccionado sobre la barra de carpetas.');
              }}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-200 border border-white/10 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Sparkles size={12} className="text-purple-300" /> Seleccionar
            </button>
          )}
          {isDirty && (
            <button
              type="button"
              onClick={() => openDetail(detail)}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw size={12} /> Deshacer cambios
            </button>
          )}
        </div>

        {/* Guardar en carpeta personal */}
        <div className="p-2.5 rounded-lg bg-purple-950/30 border border-purple-500/25 space-y-2">
          <div className="text-[10px] font-bold text-purple-200 uppercase tracking-wider">Guardar en mis carpetas</div>
          <div className="flex flex-col sm:flex-row gap-1.5">
            <select
              value={targetFolder}
              onChange={(e) => setTargetFolder(e.target.value)}
              className="flex-1 bg-black/60 border border-white/15 rounded px-2 py-1 text-[11px] text-white outline-none focus:border-purple-400 cursor-pointer"
            >
              <option value="">📁 Sin carpeta</option>
              {folderChoices.map((f) => (
                <option key={f} value={f}>📁 {f}</option>
              ))}
            </select>
            <input
              type="text"
              value={newFolder}
              onChange={(e) => setNewFolder(e.target.value)}
              placeholder="o crea una carpeta nueva…"
              className="flex-1 bg-black/60 border border-white/15 rounded px-2 py-1 text-[11px] text-white placeholder-gray-500 outline-none focus:border-purple-400"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {detail.origin === 'personal' && detail.personal ? (
              <>
                <button
                  type="button"
                  onClick={handleUpdate}
                  disabled={!isDirty}
                  className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-40 disabled:cursor-default text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Save size={12} /> Actualizar mi copia
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <FolderPlus size={12} /> Guardar como nuevo
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleSave}
                className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <FolderPlus size={12} /> {isDirty ? 'Guardar mi versión' : 'Guardar en mi carpeta'}
              </button>
            )}
          </div>
          <p className="text-[9px] text-gray-500">Se guarda con su descripción, autor, carpeta de origen, energía y geometrías.</p>
        </div>
        {noticeBar}

        {/* Ajustes editables */}
        <div className="space-y-1.5">
          {SETTING_GROUPS.map((group) => (
            <details key={group.title} className="rounded-lg bg-white/[0.03] border border-white/10">
              <summary className="px-2.5 py-1.5 text-[11px] font-semibold text-gray-200 cursor-pointer select-none">{group.title}</summary>
              <div className="px-2.5 pb-2.5 space-y-2">
                {group.title === 'Geometría sagrada' && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {ALL_GEOMETRIES.map((mode) => {
                      const on = geoActive.includes(mode);
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => toggleGeometry(mode)}
                          className={`px-2 py-0.5 rounded-full text-[10px] border cursor-pointer ${
                            on ? 'bg-purple-500/30 text-purple-100 border-purple-400/50' : 'bg-white/5 text-gray-400 border-white/10 hover:text-white'
                          }`}
                        >
                          {GEOMETRY_LABELS[mode]}
                        </button>
                      );
                    })}
                  </div>
                )}
                {group.fields.map((field) => {
                  if (field.kind === 'num') {
                    const raw = Number(draftParams[field.key]);
                    const value = Number.isFinite(raw) ? raw : field.min;
                    return (
                      <label key={field.key} className="block">
                        <div className="flex justify-between text-[10px] text-gray-400">
                          <span>{field.label}</span>
                          <span className="font-mono text-gray-200">{formatNum(value, field.step)}</span>
                        </div>
                        <input
                          type="range"
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          value={Math.max(field.min, Math.min(field.max, value))}
                          onChange={(e) => setParam(field.key, Number(e.target.value))}
                          className="w-full accent-purple-400 cursor-pointer"
                        />
                      </label>
                    );
                  }
                  if (field.kind === 'bool') {
                    const on = !!draftParams[field.key];
                    return (
                      <label key={field.key} className="flex items-center justify-between text-[10px] text-gray-300 cursor-pointer">
                        <span>{field.label}</span>
                        <input type="checkbox" checked={on} onChange={(e) => setParam(field.key, e.target.checked)} className="accent-purple-400" />
                      </label>
                    );
                  }
                  return (
                    <label key={field.key} className="flex items-center justify-between gap-2 text-[10px] text-gray-300">
                      <span className="shrink-0">{field.label}</span>
                      <select
                        value={String(draftParams[field.key] ?? field.options[0][0])}
                        onChange={(e) => setParam(field.key, e.target.value)}
                        className="bg-black/60 border border-white/15 rounded px-1.5 py-0.5 text-[10px] text-white outline-none cursor-pointer max-w-[60%]"
                      >
                        {field.options.map(([val, label]) => (
                          <option key={val} value={val}>{label}</option>
                        ))}
                      </select>
                    </label>
                  );
                })}
              </div>
            </details>
          ))}
        </div>
      </div>
    );
  }

  // ------------------------------------------------------------- navegación
  const crumbs = [root === 'library' ? LIBRARY_ROOT_LABEL : PERSONAL_ROOT_LABEL, ...path];

  return (
    <div className="mb-3 p-3 bg-black/90 border border-purple-500/40 rounded-xl space-y-2.5">
      {header}

      {/* Raíz: librería o carpetas personales */}
      <div className="grid grid-cols-2 gap-1.5">
        {(['library', 'personal'] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => goToFolder(r, [])}
            className={`py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer flex items-center justify-center gap-1 ${
              root === r ? 'bg-purple-500/25 text-purple-100 border-purple-400/50' : 'bg-white/5 text-gray-400 border-white/10 hover:text-white'
            }`}
          >
            {r === 'library' ? <Library size={12} /> : <Folder size={12} />}
            {r === 'library' ? `${LIBRARY_ROOT_LABEL} (${libraryItems.length})` : `${PERSONAL_ROOT_LABEL} (${personalItems.length})`}
          </button>
        ))}
      </div>

      {/* Búsqueda y filtros */}
      <div className="space-y-1.5">
        <div className="relative">
          <Search size={11} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={root === 'library' ? 'Buscar en toda la librería: género, nombre, geometría…' : 'Buscar en mis presets…'}
            className="w-full pl-7 pr-7 py-1 bg-black/50 border border-white/10 rounded text-[11px] text-white placeholder-gray-500 outline-none focus:border-purple-400"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-[10px] cursor-pointer">
              ✕
            </button>
          )}
        </div>
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[10px] text-gray-500 mr-0.5">Energía</span>
          {[0, 1, 2, 3, 4, 5].map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setEnergyFilter(e)}
              title={e ? ENERGY_NAMES[e] : 'Todas'}
              className={`px-1.5 py-0.5 rounded text-[10px] border cursor-pointer ${
                energyFilter === e ? 'bg-amber-400/20 text-amber-100 border-amber-300/40' : 'bg-white/5 text-gray-400 border-white/10 hover:text-white'
              }`}
            >
              {e === 0 ? 'Todas' : e}
            </button>
          ))}
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="ml-auto bg-black/50 border border-white/10 rounded px-1.5 py-0.5 text-[10px] text-gray-300 outline-none cursor-pointer"
            aria-label="Ordenar"
          >
            <option value="custom">Orden original</option>
            <option value="name">Nombre A-Z</option>
            <option value="energy-asc">Energía ↑</option>
            <option value="energy-desc">Energía ↓</option>
          </select>
        </div>
      </div>

      {/* Ruta de carpetas */}
      {!searching && (
        <div className="flex items-center gap-1 flex-wrap text-[10px]">
          {crumbs.map((seg, i) => (
            <React.Fragment key={`${seg}-${i}`}>
              {i > 0 && <ChevronRight size={10} className="text-gray-600" />}
              <button
                type="button"
                onClick={() => setPath(path.slice(0, i))}
                className={`cursor-pointer ${i === crumbs.length - 1 ? 'text-cyan-200 font-semibold' : 'text-gray-400 hover:text-white'}`}
              >
                {seg}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
      {searching && (
        <div className="text-[10px] text-gray-400">
          {folderPresets.length} resultado{folderPresets.length === 1 ? '' : 's'} en {root === 'library' ? 'toda la librería' : 'tus carpetas'}
        </div>
      )}

      {noticeBar}

      <div className="max-h-[26rem] overflow-y-auto pr-1 space-y-2 custom-scrollbar">
        {/* Subcarpetas */}
        {!searching && subfolders.length > 0 && (
          <div className="grid grid-cols-2 gap-1.5">
            {subfolders.map((f) => (
              <button
                key={f.name}
                type="button"
                onClick={() => setPath(root === 'library' ? f.path : [f.name])}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 hover:border-cyan-400/40 text-left cursor-pointer flex items-start gap-1.5 min-w-0"
              >
                <Folder size={13} className="text-cyan-300 shrink-0 mt-0.5" />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold text-gray-100 leading-tight break-words">{f.name}</span>
                  <span className="block text-[9px] text-gray-500">{f.count} preset{f.count === 1 ? '' : 's'}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Presets */}
        {folderPresets.map((item) => {
          const geos = presetGeometryLabels(item.params).slice(0, 3);
          return (
            <div key={item.key} className="p-2.5 rounded-lg bg-white/5 border border-white/10 hover:border-purple-400/40 space-y-1.5">
              <PaletteStrip params={item.params} />
              <div className="flex items-start justify-between gap-2">
                <button type="button" onClick={() => openDetail(item)} className="min-w-0 text-left cursor-pointer">
                  <span className="block text-[11px] font-bold text-gray-100 leading-tight break-words">{item.title}</span>
                  <span className="block text-[9px] text-gray-500 truncate">{item.folderLabel}</span>
                </button>
                <EnergyDots value={item.energy} />
              </div>
              {geos.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {geos.map((g) => (
                    <span key={g} className="px-1.5 rounded bg-purple-500/15 text-purple-200 text-[9px] border border-purple-500/20">{g}</span>
                  ))}
                </div>
              )}
              {item.description && <p className="text-[10px] text-gray-400 line-clamp-2">{item.description}</p>}
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onApply(item, item.params)}
                  className="px-2.5 py-1 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-100 border border-cyan-400/30 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Play size={11} /> Cargar
                </button>
                <button
                  type="button"
                  onClick={() => openDetail(item)}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-gray-200 border border-white/10 text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles size={11} className="text-purple-300" /> Ver ficha y editar
                </button>
              </div>
            </div>
          );
        })}

        {!searching && subfolders.length === 0 && folderPresets.length === 0 && (
          <p className="text-[11px] text-gray-500 text-center py-4">
            {root === 'personal' ? 'Esta carpeta está vacía. Abre un preset de la librería y guárdalo aquí.' : 'No hay presets en esta carpeta.'}
          </p>
        )}
        {searching && folderPresets.length === 0 && (
          <p className="text-[11px] text-gray-500 text-center py-4">Nada coincide con la búsqueda.</p>
        )}
      </div>
    </div>
  );
};

export default LibraryExplorer;
