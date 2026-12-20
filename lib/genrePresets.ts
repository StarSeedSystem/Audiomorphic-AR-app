import type { AudiomorphicPresetRecord } from './starseedDb';
import type {
  AutoPilotMode,
  BackgroundMode,
  OmniColorMode,
  OmniGeometryMode,
  SacredGeometryMode,
  SpiralDotPattern,
  SpiralDotShape,
  SpiralRenderMode,
  VisualizerParams,
} from '../types';

// =============================================================================
// CATÁLOGO PÚBLICO DE PRESETS POR GÉNEROS MUSICALES
// -----------------------------------------------------------------------------
// 16 carpetas, ordenadas desde lo contemplativo (energía 1) hasta la pista de
// baile (energía 5). Cada preset define todos sus parámetros visuales para no
// heredar restos del preset anterior. Ninguno toca giroscopio, cámara, VR ni AR:
// esos modos siguen siendo decisión del usuario.
//
// Reglas de estabilidad (para que nada salte fuera del centro):
//  - Regeneración de parámetros siempre 'smooth', nunca 'instant'.
//  - Viscosidad del piloto entre 0.92 y 0.99 incluso en los presets de fiesta.
//  - Retardo de cambio 'smart' o 'custom', nunca instantáneo.
// =============================================================================

export const GENRE_LIBRARY_ROOT = 'Librería/Librería Pública StarSeed/Géneros';

export const GENRE_FOLDERS = [
  { key: 'meditacion', name: 'Meditación y Sonoterapia' },
  { key: 'mantras', name: 'Mantras, Devocional y Cantos Sagrados' },
  { key: 'ambient', name: 'Ambient, Drone y Naturaleza' },
  { key: 'clasica', name: 'Clásica y Cinemática' },
  { key: 'jazz', name: 'Jazz, Soul, Blues y Funk' },
  { key: 'chill', name: 'Downtempo, Chill y Lounge' },
  { key: 'house', name: 'House y Techno' },
  { key: 'trance', name: 'Trance y Psicodelia' },
  { key: 'bass', name: 'Bass, Breaks y Drum & Bass' },
  { key: 'urbano', name: 'Hip-Hop, Trap y Urbano' },
  { key: 'latino', name: 'Latino y Caribe' },
  { key: 'raices', name: 'Raíces del Mundo' },
  { key: 'rock', name: 'Rock, Indie y Metal' },
  { key: 'pop', name: 'Pop y Electropop' },
  { key: 'experimental', name: 'Experimental, IDM y Glitch' },
  { key: 'eventos', name: 'Eventos y Ocasiones' },
] as const;

export type GenreFolderKey = (typeof GENRE_FOLDERS)[number]['key'];

export const genreFolderPath = (key: GenreFolderKey): string => {
  const folder = GENRE_FOLDERS.find((f) => f.key === key);
  return `${GENRE_LIBRARY_ROOT}/${folder ? folder.name : key}`;
};

/** Nombre corto de la carpeta de género a partir del folderPath de un preset. */
export const genreFolderNameFromPath = (folderPath?: string): string | null => {
  if (!folderPath || !folderPath.startsWith(`${GENRE_LIBRARY_ROOT}/`)) return null;
  return folderPath.slice(GENRE_LIBRARY_ROOT.length + 1) || null;
};

// --- Ángulos de rotación (psi) con significado geométrico/musical -----------
const GOLD = 2.39996; // ángulo áureo (filotaxis)
const PI = 3.14159; // simetría bilateral, pulsos binarios
const HALF_PI = 1.5708; // cuadratura, 4/4
const THIRD = 2.0944; // 2π/3, tresillos y vals
const PENT = 1.25664; // 2π/5, pentagonal, flor de 5 pétalos
const HEPT = 0.89760; // 2π/7, escala heptatónica
const OCT = 0.78540; // 2π/8, octava y compás doble
const PHI = 1.61803; // proporción áurea como ángulo
const SQ2 = 1.41421; // √2, intervalo de tritono
const HEX = 1.04720; // 2π/6, hexagonal

type Energy = 1 | 2 | 3 | 4 | 5;
type RandomMode = VisualizerParams['autoRandomMode'];

interface SpiralStyle {
  m: SpiralRenderMode;
  dp?: SpiralDotPattern;
  ds?: SpiralDotShape;
  ss?: number; // tamaño de segmento
  sg?: number; // separación
  tp?: number; // estrechamiento radial
  cr?: number; // redondeo de esquinas
  cs?: number; // desplazamiento de color armónico
  th?: number; // grosor del trazo
}

interface OmniStyle {
  on?: boolean;
  g?: OmniGeometryMode;
  c?: OmniColorMode;
  o?: number; // opacidad
  n?: number; // número de puntos
  ps?: number; // tamaño de punto
  l?: boolean; // líneas de constelación
  am?: number; // multiplicador angular
  sym?: number; // influencia de simetría
}

interface BgStyle {
  m: BackgroundMode;
  c: string[];
  sp?: number;
  vig?: number; // intensidad de viñeta (0 = sin viñeta)
}

interface GenreSpec {
  id: string;
  f: GenreFolderKey;
  t: string;
  e: Energy;
  d: string;
  pm: AutoPilotMode;
  rm: RandomMode;
  fl: number; // fluidez 0.5 (cortante) a 1 (miel) → viscosidad del piloto
  k: number;
  psi: number;
  it?: number;
  z?: number;
  dz?: number;
  th?: number;
  h: number;
  hr: number;
  s?: number;
  b?: number;
  hc?: boolean;
  geo: SacredGeometryMode[];
  draw?: 'nodes' | 'layers' | 'both';
  sp?: SpiralStyle;
  om?: OmniStyle;
  bg?: BgStyle;
  root?: number;
  ar?: VisualizerParams['arFilter'];
  rel?: VisualizerParams['autoRelationshipMode'];
  beat?: boolean;
  x?: Partial<VisualizerParams>;
}

// Perfiles base por nivel de energía. Cada preset los ajusta con sus propios valores.
const ENERGY_PROFILE: Record<Energy, Partial<VisualizerParams>> = {
  1: {
    sensitivity: 2.2,
    freqRange: 0.85,
    hueSpeed: 0.05,
    trail: 1.0,
    harmonicSensitivity: 3.0,
    harmonicDepth: 140,
    autoSpeed: 0.35,
    autoEmotionSensitivity: 35,
    autoStyleFluidity: 88,
    autoRandomOnBeat: false,
    autoTimeDelayMode: 'custom',
    autoTimeDelay: 7,
    autoParamRegenMode: 'smooth',
    autoParamRegenDelay: 6,
    autoParamRegenBuffer: 88,
    autoOptionSaturationAuto: false,
    autoOptionSaturation: 35,
    autoRelationshipMode: 'empathetic',
    autoParamRatioLeveler: 78,
    sgGlobalFlowSpeed: 0.12,
    sgGlobalAudioReactivity: 0.45,
    sgGlobalViscosity: 1.5,
    sgGlobalOpacity: 0.75,
    omniDepthSpeed: 0.3,
    bgSpeed: 0.12,
  },
  2: {
    sensitivity: 3.0,
    freqRange: 0.9,
    hueSpeed: 0.1,
    trail: 1.0,
    harmonicSensitivity: 4.0,
    harmonicDepth: 200,
    autoSpeed: 0.6,
    autoEmotionSensitivity: 45,
    autoStyleFluidity: 76,
    autoRandomOnBeat: false,
    autoTimeDelayMode: 'smart',
    autoTimeDelay: 4,
    autoParamRegenMode: 'smooth',
    autoParamRegenDelay: 4,
    autoParamRegenBuffer: 72,
    autoOptionSaturationAuto: false,
    autoOptionSaturation: 45,
    autoRelationshipMode: 'empathetic',
    autoParamRatioLeveler: 68,
    sgGlobalFlowSpeed: 0.2,
    sgGlobalAudioReactivity: 0.7,
    sgGlobalViscosity: 1.25,
    sgGlobalOpacity: 0.82,
    omniDepthSpeed: 0.5,
    bgSpeed: 0.25,
  },
  3: {
    sensitivity: 3.8,
    freqRange: 1.0,
    hueSpeed: 0.18,
    trail: 0.96,
    harmonicSensitivity: 5.0,
    harmonicDepth: 260,
    autoSpeed: 0.9,
    autoEmotionSensitivity: 55,
    autoStyleFluidity: 66,
    autoRandomOnBeat: true,
    autoTimeDelayMode: 'smart',
    autoTimeDelay: 2.5,
    autoParamRegenMode: 'smooth',
    autoParamRegenDelay: 2.5,
    autoParamRegenBuffer: 56,
    autoOptionSaturationAuto: true,
    autoOptionSaturation: 55,
    autoRelationshipMode: 'empathetic',
    autoParamRatioLeveler: 56,
    sgGlobalFlowSpeed: 0.3,
    sgGlobalAudioReactivity: 1.0,
    sgGlobalViscosity: 1.0,
    sgGlobalOpacity: 0.88,
    omniDepthSpeed: 0.85,
    bgSpeed: 0.4,
  },
  4: {
    sensitivity: 4.6,
    freqRange: 1.0,
    hueSpeed: 0.28,
    trail: 0.92,
    harmonicSensitivity: 6.0,
    harmonicDepth: 320,
    autoSpeed: 1.2,
    autoEmotionSensitivity: 62,
    autoStyleFluidity: 58,
    autoRandomOnBeat: true,
    autoTimeDelayMode: 'smart',
    autoTimeDelay: 1.2,
    autoParamRegenMode: 'smooth',
    autoParamRegenDelay: 1.3,
    autoParamRegenBuffer: 42,
    autoOptionSaturationAuto: true,
    autoOptionSaturation: 65,
    autoRelationshipMode: 'rhythmic',
    autoParamRatioLeveler: 45,
    sgGlobalFlowSpeed: 0.42,
    sgGlobalAudioReactivity: 1.3,
    sgGlobalViscosity: 0.85,
    sgGlobalOpacity: 0.92,
    omniDepthSpeed: 1.2,
    bgSpeed: 0.6,
  },
  5: {
    sensitivity: 5.4,
    freqRange: 1.0,
    hueSpeed: 0.4,
    trail: 0.88,
    harmonicSensitivity: 7.0,
    harmonicDepth: 360,
    autoSpeed: 1.5,
    autoEmotionSensitivity: 70,
    autoStyleFluidity: 50,
    autoRandomOnBeat: true,
    autoTimeDelayMode: 'smart',
    autoTimeDelay: 0.7,
    autoParamRegenMode: 'smooth',
    autoParamRegenDelay: 0.9,
    autoParamRegenBuffer: 32,
    autoOptionSaturationAuto: true,
    autoOptionSaturation: 75,
    autoRelationshipMode: 'rhythmic',
    autoParamRatioLeveler: 38,
    sgGlobalFlowSpeed: 0.55,
    sgGlobalAudioReactivity: 1.6,
    sgGlobalViscosity: 0.72,
    sgGlobalOpacity: 0.95,
    omniDepthSpeed: 1.6,
    bgSpeed: 0.85,
  },
};

const ENERGY_LABEL: Record<Energy, string> = {
  1: 'Energía 1/5 · contemplativo',
  2: 'Energía 2/5 · suave',
  3: 'Energía 3/5 · en movimiento',
  4: 'Energía 4/5 · bailable',
  5: 'Energía 5/5 · pista de baile',
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Fluidez de la propuesta (0.5 cortante → 1 miel) a viscosidad real del piloto (0.92 → 0.99). */
const fluidityToViscosity = (fl: number) => Number(clamp(0.875 + fl * 0.115, 0.92, 0.99).toFixed(3));

function buildGenrePreset(spec: GenreSpec, orderIndex: number): AudiomorphicPresetRecord {
  const base = ENERGY_PROFILE[spec.e];
  const sp: SpiralStyle = spec.sp || { m: 'continuous' };
  const om: OmniStyle = spec.om || {};
  const bg: BgStyle = spec.bg || { m: 'solid', c: ['#000000', '#0a0a14'] };
  const geo = spec.geo || [];

  const params: Partial<VisualizerParams> = {
    ...base,
    // Piloto automático y ritmo
    autoPilot: true,
    autoPilotMode: spec.pm,
    autoRandomMode: spec.rm,
    autoRandomOnBeat: spec.beat ?? base.autoRandomOnBeat,
    autoViscosity: fluidityToViscosity(spec.fl),
    autoOffscreenFade: true,
    autoRelationshipMode: spec.rel ?? base.autoRelationshipMode,
    rootNote: spec.root ?? 0,
    genesisStage: 0,
    lockedParams: [],
    // Forma de la espiral
    k: spec.k,
    psi: spec.psi,
    iter: spec.it ?? (spec.e <= 2 ? 1700 : spec.e >= 4 ? 1950 : 1850),
    zoom: spec.z ?? 0.0006,
    distanceZoom: spec.dz ?? (spec.e <= 2 ? 0.78 : 0.86),
    spiralThickness: sp.th ?? spec.th ?? (spec.e <= 2 ? 1.0 : spec.e >= 4 ? 1.35 : 1.15),
    spiralRenderMode: sp.m,
    spiralDotPattern: sp.dp ?? 'harmonicClusters',
    spiralDotShape: sp.ds ?? 'circle',
    spiralSegmentSize: sp.ss ?? 1.0,
    spiralSegmentGap: sp.sg ?? 1.0,
    spiralRadialTaper: sp.tp ?? 1.0,
    spiralCornerRounding: sp.cr ?? 0.0,
    spiralHarmonicColorShift: sp.cs ?? 38,
    spiralHarmonicProportions: true,
    // Color
    baseHue: spec.h,
    hueRange: spec.hr,
    saturation: spec.s ?? 92,
    brightness: spec.b ?? (spec.e <= 1 ? 9 : spec.e >= 4 ? 13 : 11),
    harmonicColor: spec.hc ?? true,
    // Geometría sagrada
    sacredGeometryEnabled: geo.length > 0,
    sacredGeometryModes: geo,
    spiralResonanceModes: spec.pm === 'genesis' ? geo : [],
    sgDrawMode: spec.draw ?? 'layers',
    sgShowNodes: spec.draw !== 'layers' || spec.e >= 3,
    sgAutoResonance: true,
    sgAutoHarmonic: true,
    sgTheme: 'dark',
    // Campo holográfico Omni
    omniFieldEnabled: om.on ?? true,
    omniFreqSource: 'liveAudio',
    omniGeometryMode: om.g ?? 'autoResonance',
    omniColorMode: om.c ?? 'visualizerSync',
    omniOpacity: om.o ?? (spec.e <= 2 ? 0.55 : 0.7),
    omniPointCount: om.n ?? (spec.e <= 2 ? 2200 : 3000),
    omniPointSize: om.ps ?? 1.2,
    omniShowConstellationLines: om.l ?? false,
    omniAngleMultiplier: om.am ?? 1.0,
    omniSymmetryInfluence: om.sym ?? 0.62,
    // Fondo
    bgMode: bg.m,
    bgColors: bg.c,
    bgSpeed: bg.sp ?? base.bgSpeed,
    bgAnimatable: bg.m !== 'solid',
    bgVignette: (bg.vig ?? 0.6) > 0,
    bgVignetteIntensity: bg.vig ?? 0.6,
    // Filtro visual del modo cámara (solo se nota si el usuario activa AR)
    arFilter: spec.ar ?? 'none',
    ...spec.x,
  };

  return {
    id: `genre-${spec.f}-${spec.id}`,
    title: spec.t,
    description: `${spec.d} ${ENERGY_LABEL[spec.e]}.`,
    category: 'genre',
    author: { name: 'StarSeed Labs', handle: '@starseed' },
    isOfficial: true,
    isPublic: true,
    orderIndex,
    folderPath: genreFolderPath(spec.f),
    createdAt: '2026-12-20T00:00:00Z',
    updatedAt: '2026-12-20T00:00:00Z',
    params: params as Record<string, unknown>,
  };
}

// =============================================================================
// ESPECIFICACIONES
// =============================================================================
const SPECS: GenreSpec[] = [
  // ---------------------------------------------------------------------------
  // 1. MEDITACIÓN Y SONOTERAPIA — sin reacción a golpes, todo respira lento
  // ---------------------------------------------------------------------------
  {
    id: 'cuencos-tibetanos', f: 'meditacion', t: 'Cuencos Tibetanos de Cuarzo', e: 1,
    d: 'Anillos concéntricos de cuarzo que nacen con cada golpe de cuenco y se disuelven durante toda su resonancia, sin cortes. Los armónicos altos tiñen de oro los bordes mientras el cuerpo del sonido queda en blanco perla. Ideal para sonoterapia, cuencos de cuarzo o metal y meditación guiada.',
    pm: 'harmonic', rm: 'subtle', fl: 0.97, k: 1.0035, psi: GOLD, z: 0.00052, h: 48, hr: 70, s: 55, b: 9,
    geo: ['cymatics', 'lotus'], sp: { m: 'continuous', tp: 1.35, cr: 0.6 },
    om: { g: 'harmonicMandala', c: 'monochromePearl', o: 0.5, n: 1800, sym: 0.9 },
    bg: { m: 'organic-fade', c: ['#05040a', '#1a1408', '#0b0a12'], sp: 0.08, vig: 0.75 },
  },
  {
    id: 'bano-de-gong', f: 'meditacion', t: 'Baño de Gong Cósmico', e: 1,
    d: 'Cada gong levanta una marea de luz índigo que recorre la pantalla de adentro hacia afuera y vuelve al centro como una ola que se retira. Los graves largos ensanchan el toro y los batidos del metal hacen ondular la malla cuántica. Para baños de gong, sesiones de relajación profunda y ceremonias de sonido.',
    pm: 'drift', rm: 'sacred', fl: 0.95, k: 1.006, psi: PI, z: 0.00058, h: 255, hr: 90, s: 80, b: 9,
    geo: ['torus', 'quantumWave'], sp: { m: 'continuous', tp: 1.5 },
    om: { g: 'holographicGalaxy', c: 'cymaticAurora', o: 0.45, n: 2000, am: 0.6 },
    bg: { m: 'organic-fade', c: ['#020014', '#160a33', '#05021a'], sp: 0.1, vig: 0.8 },
  },
  {
    id: 'ondas-theta', f: 'meditacion', t: 'Ondas Theta Binaurales', e: 1,
    d: 'Dos espirales gemelas que respiran desfasadas, como el oído izquierdo y el derecho de un tono binaural, y se funden en el centro cuando la diferencia de frecuencia se estabiliza. Puntos áureos marcan el pulso theta sin acelerar nunca. Para usar con audífonos en estados de meditación, creatividad e hipnagogia.',
    pm: 'harmonic', rm: 'none', fl: 0.98, k: 1.002, psi: GOLD, z: 0.0005, h: 215, hr: 60, s: 70, b: 8,
    geo: ['yinYang', 'goldenSpiral'], sp: { m: 'dots', dp: 'golden', ds: 'circle', ss: 0.9, sg: 1.3 },
    om: { g: 'roseHarmonic', c: 'monochromePearl', o: 0.4, n: 1600, sym: 1.0 },
    bg: { m: 'gradient', c: ['#01030d', '#0a1530'], vig: 0.85 },
  },
  {
    id: 'solfeggio-nueve', f: 'meditacion', t: 'Solfeggio 9 Frecuencias', e: 2,
    d: 'Cada frecuencia Solfeggio (174, 285, 396, 417, 528, 639, 741, 852 y 963 Hz) despierta su propio color en la escala de octava óptica y un centro del Árbol de la Vida. Al pasar de una frecuencia a otra la geometría cambia de chakra con un fundido lento. Para sesiones de frecuencias sanadoras y recorridos de chakras.',
    pm: 'harmonic', rm: 'harmonic', fl: 0.93, k: 1.004, psi: PHI, z: 0.00055, h: 0, hr: 360, s: 85, b: 10,
    geo: ['treeOfLife', 'chakras'], draw: 'both', sp: { m: 'continuous', cs: 60 },
    om: { g: 'harmonicMandala', c: 'opticalOctave', o: 0.6, n: 2400, l: true },
    bg: { m: 'gradient', c: ['#03010a', '#120822'], vig: 0.7 },
  },
  {
    id: 'yoga-nidra', f: 'meditacion', t: 'Yoga Nidra y Sueño Profundo', e: 1,
    d: 'Casi oscuridad: una espiral tenue azul marino que se va apagando sola a medida que la música se vuelve más silenciosa, para que la pantalla no despierte a nadie. Un loto de plata aparece solo con la voz guía. Para yoga nidra, dormir y descanso nocturno.',
    pm: 'drift', rm: 'subtle', fl: 0.99, k: 1.0015, psi: HEPT, z: 0.00046, h: 225, hr: 40, s: 50, b: 6,
    geo: ['lotus'], sp: { m: 'continuous', tp: 1.6, cr: 0.8 },
    om: { on: false },
    bg: { m: 'solid', c: ['#000000', '#02040c'], vig: 0.95 },
    x: { trail: 0.9, sgGlobalOpacity: 0.45 },
  },
  {
    id: 'respiracion-478', f: 'meditacion', t: 'Respiración 4-7-8', e: 1,
    d: 'La Flor de la Vida se expande al inhalar, se sostiene quieta en la retención y se contrae despacio al exhalar, siguiendo la dinámica de la música. Verdes agua y turquesas que calman la mirada. Para ejercicios de respiración, pranayama y regulación del sistema nervioso.',
    pm: 'drift', rm: 'none', fl: 0.96, k: 1.004, psi: HEX, z: 0.00056, h: 170, hr: 50, s: 65, b: 9,
    geo: ['flowerOfLife'], sp: { m: 'continuous', cr: 0.5 },
    om: { g: 'phyllotaxisCymatic', c: 'cymaticAurora', o: 0.4, n: 1800 },
    bg: { m: 'organic-fade', c: ['#00100e', '#032a26', '#001412'], sp: 0.1, vig: 0.7 },
    x: { autoSpeed: 0.25 },
  },

  // ---------------------------------------------------------------------------
  // 2. MANTRAS, DEVOCIONAL Y CANTOS SAGRADOS — reacciona a la voz, no al golpe
  // ---------------------------------------------------------------------------
  {
    id: 'om-universal', f: 'mantras', t: 'Om Universal', e: 1,
    d: 'El símbolo Om nace del centro y vibra con la voz grave del mantra, mientras el Sri Yantra se dibuja alrededor con cada repetición. Las vocales largas abren la geometría y el silencio entre cantos la deja respirar. Para cantar o escuchar Om, mantras de una sílaba y meditación védica.',
    pm: 'harmonic', rm: 'sacred', fl: 0.94, k: 1.003, psi: THIRD, z: 0.00054, h: 35, hr: 40, s: 88, b: 10,
    geo: ['om', 'sriYantra'], draw: 'both', root: 1, sp: { m: 'continuous', tp: 1.2 },
    om: { g: 'harmonicMandala', c: 'harmonicIntervals', o: 0.5, n: 2000, sym: 0.85 },
    bg: { m: 'gradient', c: ['#0a0400', '#261200'], vig: 0.75 },
  },
  {
    id: 'kirtan-bhajan', f: 'mantras', t: 'Kirtan y Bhajan', e: 3,
    d: 'Mandalas florales magenta y azafrán que giran más rápido cuando el kirtan acelera, siguiendo la llamada y respuesta entre el solista y el coro. El harmonio sostiene el color y las tablas y kartals encienden los pétalos. Para kirtan en grupo, bhajans y celebraciones devocionales.',
    pm: 'harmonic', rm: 'sacred', fl: 0.85, k: 1.007, psi: PENT, h: 320, hr: 110, s: 95, b: 12,
    geo: ['mandala2', 'lotus'], sp: { m: 'dots', dp: 'chordConstellation', ds: 'star', ss: 1.05 },
    om: { g: 'roseHarmonic', c: 'harmonicIntervals', o: 0.65 },
    bg: { m: 'morphing-colors', c: ['#1a0010', '#2a0d00', '#120018'], sp: 0.3, vig: 0.6 },
    rel: 'empathetic',
  },
  {
    id: 'derviches-sufies', f: 'mantras', t: 'Derviches Sufíes', e: 3,
    d: 'Un giro continuo y perfecto alrededor del centro, como la danza del sema: la rueda del Dharma gira con el ney y el toro se acelera con los daf, sin perder nunca el eje. Turquesa y arena del desierto. Para qawwali, música sufí, sema y prácticas de giro.',
    pm: 'genesis', rm: 'astral', fl: 0.9, k: 1.005, psi: PI, h: 178, hr: 70, s: 80, b: 11,
    geo: ['dharmaChakra', 'torus'], root: 2, sp: { m: 'continuous', cr: 0.3 },
    om: { g: 'holographicGalaxy', c: 'starseedHologram', o: 0.6, am: 1.4 },
    bg: { m: 'gradient', c: ['#06100f', '#2a1d0c'], vig: 0.6 },
    x: { genesisStage: 2 },
  },
  {
    id: 'icaros-selva', f: 'mantras', t: 'Ícaros de la Selva', e: 2,
    d: 'Formas orgánicas verdes que brotan como enredaderas luminosas siguiendo el silbido y el canto del ícaro, con destellos ámbar cuando suena la chakapa. La geometría crece despacio y nunca se corta. Para música medicina, cantos amazónicos y ceremonias en la naturaleza.',
    pm: 'drift', rm: 'astral', fl: 0.88, k: 1.006, psi: GOLD, h: 110, hr: 80, s: 85, b: 10,
    geo: ['flowerOfLife', 'holographicFractal'], sp: { m: 'dashed', ss: 1.4, sg: 0.8, cr: 0.7 },
    om: { g: 'phyllotaxisCymatic', c: 'cymaticAurora', o: 0.55 },
    bg: { m: 'organic-fade', c: ['#010a03', '#0d2208', '#1a1203'], sp: 0.2, vig: 0.7 },
  },
  {
    id: 'coro-gospel', f: 'mantras', t: 'Coro Góspel', e: 3,
    d: 'Rayos de luz dorada que suben desde el centro y crecen con cada entrada del coro; el Árbol de la Vida se ilumina rama por rama en los crescendos y estalla en blanco en el clímax final. Para góspel, coros espirituales y celebraciones de alabanza.',
    pm: 'harmonic', rm: 'rainbow', fl: 0.8, k: 1.008, psi: HALF_PI, h: 42, hr: 60, s: 80, b: 13,
    geo: ['treeOfLife'], draw: 'both', sp: { m: 'continuous', tp: 0.8 },
    om: { g: 'harmonicMandala', c: 'harmonicIntervals', o: 0.65, l: true },
    bg: { m: 'gradient', c: ['#0d0800', '#2b1d05'], vig: 0.5 },
    x: { autoEmotionSensitivity: 72 },
  },
  {
    id: 'cantos-vedicos', f: 'mantras', t: 'Cantos Védicos al Amanecer', e: 1,
    d: 'Un sol geométrico que se forma de a poco con la recitación: cada verso añade un triángulo al Sri Yantra y la espiral dorada marca la respiración del canto. Colores durazno, rosa y oro de amanecer. Para cantos védicos, Gayatri mantra y prácticas matutinas.',
    pm: 'harmonic', rm: 'sacred', fl: 0.95, k: 1.0025, psi: GOLD, z: 0.00052, h: 22, hr: 55, s: 75, b: 10,
    geo: ['sriYantra', 'goldenSpiral'], root: 7, sp: { m: 'continuous', tp: 1.25 },
    om: { g: 'harmonicMandala', c: 'monochromePearl', o: 0.45, n: 1800 },
    bg: { m: 'gradient', c: ['#140508', '#3a1a0c'], vig: 0.6 },
  },

  // ---------------------------------------------------------------------------
  // 3. AMBIENT, DRONE Y NATURALEZA — paisajes lentos sin pulso marcado
  // ---------------------------------------------------------------------------
  {
    id: 'drone-abisal', f: 'ambient', t: 'Drone Abisal', e: 1,
    d: 'Profundidad infinita: una espiral verde abismo gira muy lento hacia el fondo mientras la onda cuántica ondula con los batidos del drone. Los cambios de tono se notan como corrientes submarinas, nunca como cortes. Para drone, música de larga duración y escucha profunda.',
    pm: 'drift', rm: 'subtle', fl: 0.98, k: 0.9965, psi: SQ2, z: 0.00048, dz: 0.68, h: 160, hr: 45, s: 70, b: 7,
    geo: ['quantumWave'], sp: { m: 'continuous', tp: 1.8 },
    om: { g: 'holographicGalaxy', c: 'cymaticAurora', o: 0.35, n: 1600, am: 0.5 },
    bg: { m: 'solid', c: ['#000403', '#00110d'], vig: 0.9 },
  },
  {
    id: 'nebulosa', f: 'ambient', t: 'Space Ambient Nebulosa', e: 1,
    d: 'Una galaxia holográfica con nubes púrpura, rosa y cian que se condensan en estrellas cuando aparecen los sintetizadores brillantes y se dispersan en los pasajes graves. Para space ambient, música cósmica y viajes interiores.',
    pm: 'genesis', rm: 'astral', fl: 0.93, k: 1.0045, psi: GOLD, z: 0.00055, h: 285, hr: 150, s: 85, b: 10,
    geo: ['holographicFractal', 'torus'], sp: { m: 'dots', dp: 'golden', ds: 'star', ss: 0.85, sg: 1.2 },
    om: { g: 'holographicGalaxy', c: 'starseedHologram', o: 0.75, n: 3400, ps: 1.1 },
    bg: { m: 'morphing-colors', c: ['#050012', '#14002a', '#001826'], sp: 0.1, vig: 0.7 },
    x: { genesisStage: 4 },
  },
  {
    id: 'lluvia-bosque', f: 'ambient', t: 'Lluvia en el Bosque', e: 1,
    d: 'Gotas de luz que caen hacia el centro y forman ondas cimáticas al tocarlo; cada transitorio suave de la lluvia es una gota nueva. Verdes musgo y grises de neblina sobre burbujas de cristal. Para grabaciones de lluvia, sonidos de naturaleza y concentración tranquila.',
    pm: 'drift', rm: 'subtle', fl: 0.92, k: 1.003, psi: HEX, h: 135, hr: 60, s: 45, b: 9,
    geo: ['cymatics'], sp: { m: 'dots', dp: 'cymaticPulse', ds: 'ring', ss: 0.8, sg: 1.5 },
    om: { g: 'phyllotaxisCymatic', c: 'monochromePearl', o: 0.4 },
    bg: { m: 'crystal-bubbles', c: ['#030806', '#0f1a14'], sp: 0.15, vig: 0.6 },
  },
  {
    id: 'oceano-bioluminiscente', f: 'ambient', t: 'Océano Bioluminiscente', e: 1,
    d: 'Olas azul eléctrico que brillan con los graves como plancton en la noche: el toro respira con el oleaje y la onda cuántica dibuja la superficie del agua. Para sonidos de océano, ambient acuático y descanso.',
    pm: 'drift', rm: 'harmonic', fl: 0.9, k: 1.005, psi: PI, h: 200, hr: 50, s: 100, b: 10,
    geo: ['torus', 'quantumWave'], sp: { m: 'continuous', tp: 1.3, cr: 0.5 },
    om: { g: 'phyllotaxisCymatic', c: 'cymaticAurora', o: 0.55 },
    bg: { m: 'liquid-rainbow', c: ['#00040d', '#001a33', '#000814'], sp: 0.12, vig: 0.75 },
  },
  {
    id: 'piano-neoclasico', f: 'ambient', t: 'Piano Neoclásico', e: 2,
    d: 'Trazos finos y elegantes que siguen cada nota del piano: las graves dibujan el contorno y las agudas añaden un acento dorado. Los pedales largos dejan estelas que se desvanecen con el sustain. Para piano neoclásico, solo piano y música para escribir o leer.',
    pm: 'harmonic', rm: 'harmonic', fl: 0.88, k: 1.004, psi: GOLD, th: 0.75, h: 40, hr: 30, s: 25, b: 11,
    geo: [], sp: { m: 'continuous', tp: 0.9, cs: 20 },
    om: { g: 'roseHarmonic', c: 'monochromePearl', o: 0.4, n: 1800 },
    bg: { m: 'solid', c: ['#050505', '#101010'], vig: 0.5 },
  },
  {
    id: 'dark-ambient-ritual', f: 'ambient', t: 'Dark Ambient Ritual', e: 1,
    d: 'Sombras que respiran con destellos carmesí ocasionales: la Merkaba gira en la penumbra y el fractal aparece solo en los picos de tensión. Inquietante pero hipnótico, sin sobresaltos. Para dark ambient, ritual ambient y bandas sonoras de terror atmosférico.',
    pm: 'drift', rm: 'subtle', fl: 0.95, k: 0.998, psi: SQ2, z: 0.0005, h: 352, hr: 25, s: 90, b: 7,
    geo: ['merkaba', 'holographicFractal'], sp: { m: 'dashed', ss: 1.6, sg: 1.4 },
    om: { g: 'heterodyneLattice', c: 'visualizerSync', o: 0.35 },
    bg: { m: 'solid', c: ['#000000', '#0d0000'], vig: 0.95 },
  },

  // ---------------------------------------------------------------------------
  // 4. CLÁSICA Y CINEMÁTICA
  // ---------------------------------------------------------------------------
  {
    id: 'fuga-barroca', f: 'clasica', t: 'Fuga Barroca de Bach', e: 2,
    d: 'Contrapunto visual: el Cubo de Metatrón y los sólidos platónicos se persiguen y se cruzan como las voces de una fuga, cada entrada del tema añade una capa. Oro viejo y marfil, trazo preciso. Para Bach, barroco, clave, órgano y música de cámara antigua.',
    pm: 'harmonic', rm: 'harmonic', fl: 0.82, k: 1.006, psi: PHI, h: 38, hr: 35, s: 60, b: 11,
    geo: ['metatron', 'platonicSolids'], draw: 'both', sp: { m: 'continuous', tp: 1.0 },
    om: { g: 'heterodyneLattice', c: 'harmonicIntervals', o: 0.5, l: true },
    bg: { m: 'gradient', c: ['#0a0703', '#1f170a'], vig: 0.6 },
    rel: 'technical',
  },
  {
    id: 'romanticismo', f: 'clasica', t: 'Romanticismo Apasionado', e: 3,
    d: 'Grandes expansiones de la espiral dorada en los crescendos y calma casi inmóvil en los pianissimos: el preset lee la dinámica emocional de Chopin, Rachmaninov o Tchaikovsky. Rojo vino y rosa con un loto que se abre en los temas líricos.',
    pm: 'harmonic', rm: 'smart', fl: 0.85, k: 1.007, psi: GOLD, h: 345, hr: 60, s: 85, b: 11,
    geo: ['goldenSpiral', 'lotus'], sp: { m: 'continuous', tp: 1.1, cr: 0.4 },
    om: { g: 'roseHarmonic', c: 'harmonicIntervals', o: 0.55 },
    bg: { m: 'gradient', c: ['#140208', '#2a0712'], vig: 0.65 },
    x: { autoEmotionSensitivity: 80 },
  },
  {
    id: 'minimalismo', f: 'clasica', t: 'Minimalismo Hipnótico', e: 2,
    d: 'Patrones que se repiten con cambios mínimos, al estilo de Philip Glass y Steve Reich: puntos uniformes en monocromo perla que se desfasan muy despacio hasta formar un mandala nuevo. Para minimalismo, música de procesos y arpegios repetitivos.',
    pm: 'drift', rm: 'rhythmic', fl: 0.9, k: 1.004, psi: OCT, h: 210, hr: 20, s: 15, b: 11, beat: true,
    geo: ['mandala1'], sp: { m: 'dots', dp: 'uniform', ds: 'circle', ss: 0.9, sg: 1.1 },
    om: { g: 'heterodyneLattice', c: 'monochromePearl', o: 0.45 },
    bg: { m: 'solid', c: ['#030303', '#0b0b0b'], vig: 0.5 },
    rel: 'technical',
  },
  {
    id: 'banda-sonora-epica', f: 'clasica', t: 'Banda Sonora Épica', e: 4,
    d: 'Explosiones de geometría en los clímax, como un tráiler de cine: los metales y timbales encienden el Cubo de Metatrón en azul acero y oro, y los pasajes de cuerdas lo recogen hacia el centro. Para música épica, bandas sonoras orquestales y tráileres.',
    pm: 'harmonic', rm: 'smart', fl: 0.75, k: 1.009, psi: HEX, h: 210, hr: 160, s: 75, b: 13,
    geo: ['metatron', 'vectorEquilibrium'], sp: { m: 'continuous', tp: 0.85 },
    om: { g: 'harmonicMandala', c: 'starseedHologram', o: 0.7, l: true },
    bg: { m: 'gradient', c: ['#02060d', '#14100a'], vig: 0.7 },
    x: { autoEmotionSensitivity: 78 },
  },
  {
    id: 'opera-aria', f: 'clasica', t: 'Ópera y Gran Aria', e: 3,
    d: 'La voz principal dibuja una espiral que sube y brilla con cada nota sostenida, mientras la Flor de la Vida enmarca la escena en terciopelo rojo y oro. Los agudos más largos producen un halo dorado alrededor del centro. Para ópera, arias, canto lírico y zarzuela.',
    pm: 'harmonic', rm: 'sacred', fl: 0.85, k: 1.0065, psi: GOLD, h: 355, hr: 50, s: 85, b: 12,
    geo: ['flowerOfLife'], draw: 'both', sp: { m: 'continuous', tp: 0.9, cs: 50 },
    om: { g: 'roseHarmonic', c: 'harmonicIntervals', o: 0.6 },
    bg: { m: 'gradient', c: ['#140003', '#2a1500'], vig: 0.7 },
  },
  {
    id: 'cuerdas-camara', f: 'clasica', t: 'Cuerdas de Cámara', e: 2,
    d: 'Íntimo y detallado: líneas que vibran como cuerdas frotadas, con patrones cimáticos sepia y crema que cambian con cada acorde del cuarteto. El pizzicato produce puntos breves que se apagan rápido. Para cuartetos, tríos, violonchelo solo y música de cámara.',
    pm: 'harmonic', rm: 'subtle', fl: 0.9, k: 1.004, psi: THIRD, th: 0.85, h: 32, hr: 30, s: 45, b: 11,
    geo: ['cymatics'], sp: { m: 'dashed', ss: 1.8, sg: 0.6, cr: 0.3 },
    om: { g: 'phyllotaxisCymatic', c: 'monochromePearl', o: 0.45 },
    bg: { m: 'gradient', c: ['#0a0703', '#1a1209'], vig: 0.55 },
  },

  // ---------------------------------------------------------------------------
  // 5. JAZZ, SOUL, BLUES Y FUNK
  // ---------------------------------------------------------------------------
  {
    id: 'blues-delta', f: 'jazz', t: 'Blues del Delta', e: 2,
    d: 'Ondas lentas que se doblan como una guitarra slide: las notas de blues tiran de la onda cuántica hacia los lados y vuelve al centro en cada turnaround. Azul medianoche con brillos ámbar de lámpara. Para blues acústico, Delta blues y slide guitar.',
    pm: 'drift', rm: 'smart', fl: 0.88, k: 1.005, psi: SQ2, h: 225, hr: 140, s: 70, b: 10, root: 4,
    geo: ['quantumWave'], sp: { m: 'continuous', tp: 1.2, cr: 0.6 },
    om: { g: 'roseHarmonic', c: 'harmonicIntervals', o: 0.45 },
    bg: { m: 'gradient', c: ['#02040d', '#1c1205'], vig: 0.75 },
  },
  {
    id: 'cool-jazz', f: 'jazz', t: 'Cool Jazz Medianoche', e: 2,
    d: 'Humo de color que se enrosca alrededor del centro como en un club de los años 50: la trompeta con sordina traza líneas discontinuas lavanda y el contrabajo marca el paso de la espiral dorada. Para cool jazz, modal jazz y jazz de noche.',
    pm: 'drift', rm: 'subtle', fl: 0.9, k: 1.0045, psi: GOLD, h: 240, hr: 60, s: 55, b: 10,
    geo: ['goldenSpiral'], sp: { m: 'dashed', ss: 1.3, sg: 1.1, cr: 0.5 },
    om: { g: 'holographicGalaxy', c: 'monochromePearl', o: 0.4, am: 0.7 },
    bg: { m: 'organic-fade', c: ['#03030d', '#140f24', '#05030a'], sp: 0.18, vig: 0.8 },
  },
  {
    id: 'big-band-swing', f: 'jazz', t: 'Big Band Swing', e: 4,
    d: 'Destellos dorados art déco en cada golpe de la sección de metales, con el Sri Yantra marcando el swing de tresillos y la batería encendiendo los nodos. Oro, negro y rojo de salón de baile. Para swing, big band, lindy hop y jazz de los años 30 y 40.',
    pm: 'harmonic', rm: 'rhythmic', fl: 0.75, k: 1.008, psi: THIRD, h: 45, hr: 40, s: 90, b: 13,
    geo: ['sriYantra'], draw: 'both', sp: { m: 'dots', dp: 'chordConstellation', ds: 'diamond', ss: 1.1 },
    om: { g: 'harmonicMandala', c: 'harmonicIntervals', o: 0.6 },
    bg: { m: 'gradient', c: ['#0d0800', '#1a0000'], vig: 0.55 },
  },
  {
    id: 'funk-70s', f: 'jazz', t: 'Funk 70s Groove', e: 4,
    d: 'Formas redondas que rebotan con el bajo slap y el golpe en el uno: el mandala se contrae en el contratiempo y se expande en el downbeat. Naranja, mostaza y marrón sobre un fondo de colores en metamorfosis. Para funk, disco funk, soul de los 70 y groove.',
    pm: 'drift', rm: 'rhythmic', fl: 0.7, k: 1.008, psi: HALF_PI, h: 30, hr: 50, s: 95, b: 13,
    geo: ['mandala3'], sp: { m: 'dots', dp: 'cymaticPulse', ds: 'circle', ss: 1.25, sg: 0.95 },
    om: { g: 'roseHarmonic', c: 'visualizerSync', o: 0.6 },
    bg: { m: 'morphing-colors', c: ['#1a0800', '#261400', '#140a00'], sp: 0.55, vig: 0.45 },
  },
  {
    id: 'neo-soul', f: 'jazz', t: 'Neo-Soul Terciopelo', e: 2,
    d: 'Suave y sensual: colores vino, cobre y rosa que se funden sin bordes; el yin-yang gira con los acordes de séptima y el loto se abre con la voz. El beat suelto mueve todo con un ligero retraso, como el groove arrastrado del neo-soul. Para neo-soul, R&B alternativo y soul moderno.',
    pm: 'harmonic', rm: 'smart', fl: 0.86, k: 1.0055, psi: PENT, h: 345, hr: 50, s: 75, b: 11,
    geo: ['lotus', 'yinYang'], sp: { m: 'continuous', tp: 1.2, cr: 0.7 },
    om: { g: 'roseHarmonic', c: 'harmonicIntervals', o: 0.5 },
    bg: { m: 'organic-fade', c: ['#12030a', '#1f0d08', '#0d0308'], sp: 0.2, vig: 0.65 },
    x: { autoTimeDelay: 3 },
  },

  // ---------------------------------------------------------------------------
  // 6. DOWNTEMPO, CHILL Y LOUNGE
  // ---------------------------------------------------------------------------
  {
    id: 'atardecer-balear', f: 'chill', t: 'Atardecer Balear', e: 2,
    d: 'Un sol que baja despacio con anillos de calor: la espiral dorada respira con el downtempo y el toro va pasando de naranja a coral y violeta a lo largo de la sesión. Para chillout balear, café del mar y sesiones al atardecer.',
    pm: 'drift', rm: 'rainbow', fl: 0.9, k: 1.005, psi: GOLD, h: 20, hr: 90, s: 90, b: 11,
    geo: ['goldenSpiral', 'torus'], sp: { m: 'continuous', tp: 1.1 },
    om: { g: 'phyllotaxisCymatic', c: 'cymaticAurora', o: 0.5 },
    bg: { m: 'gradient', c: ['#1a0602', '#1a0420'], sp: 0.15, vig: 0.55 },
    x: { hueSpeed: 0.06 },
  },
  {
    id: 'trip-hop-noir', f: 'chill', t: 'Trip-Hop Noir', e: 2,
    d: 'Atmósfera de cine negro: formas fractales grises con grano y un único acento rojo que aparece en el golpe de caja pesado. La espiral avanza a paso lento como el breakbeat arrastrado. Para trip-hop, Bristol sound y downtempo oscuro.',
    pm: 'drift', rm: 'subtle', fl: 0.88, k: 1.003, psi: SQ2, h: 0, hr: 20, s: 30, b: 10,
    geo: ['holographicFractal'], sp: { m: 'dashed', ss: 1.2, sg: 1.3 },
    om: { g: 'heterodyneLattice', c: 'monochromePearl', o: 0.4 },
    bg: { m: 'solid', c: ['#050505', '#0f0a0a'], vig: 0.85 },
    ar: 'noir', beat: true,
  },
  {
    id: 'organic-house', f: 'chill', t: 'Organic House Tierra', e: 3,
    d: 'Texturas de madera, arena y hojas que laten suave con el bombo amortiguado: la Flor de la Vida pulsa en terracota y oliva, y las percusiones de mano encienden pequeños nodos. Para organic house, downtempo house y sesiones al aire libre.',
    pm: 'drift', rm: 'rhythmic', fl: 0.82, k: 1.006, psi: PENT, h: 25, hr: 70, s: 65, b: 11,
    geo: ['flowerOfLife'], sp: { m: 'dots', dp: 'golden', ds: 'circle', ss: 1.0 },
    om: { g: 'phyllotaxisCymatic', c: 'cymaticAurora', o: 0.5 },
    bg: { m: 'organic-fade', c: ['#0d0703', '#1a1408', '#0a0d04'], sp: 0.25, vig: 0.55 },
  },
  {
    id: 'vaporwave', f: 'chill', t: 'Vaporwave Dream', e: 2,
    d: 'Nostalgia digital rosa pastel y turquesa: sólidos platónicos flotan sobre un arcoíris líquido y la espiral se ralentiza como un casete gastado. Para vaporwave, future funk lento, mallsoft y estética retro digital.',
    pm: 'drift', rm: 'astral', fl: 0.85, k: 1.004, psi: OCT, h: 315, hr: 140, s: 70, b: 12,
    geo: ['platonicSolids'], sp: { m: 'dots', dp: 'uniform', ds: 'diamond', ss: 1.0 },
    om: { g: 'heterodyneLattice', c: 'starseedHologram', o: 0.5 },
    bg: { m: 'liquid-rainbow', c: ['#1a0a1f', '#04202a', '#1f0a1a'], sp: 0.2, vig: 0.4 },
  },
  {
    id: 'lounge-cocktail', f: 'chill', t: 'Lounge Cocktail', e: 1,
    d: 'Elegante y discreto, pensado para quedar de fondo en una cena: un mandala champán que gira apenas y se ilumina un poco más con los acordes de piano eléctrico. Nunca distrae de la conversación. Para lounge, bossa lounge, cocktail jazz y cenas.',
    pm: 'drift', rm: 'subtle', fl: 0.93, k: 1.003, psi: HEX, h: 42, hr: 25, s: 45, b: 9,
    geo: ['mandala1'], sp: { m: 'continuous', tp: 1.3, cr: 0.5 },
    om: { g: 'harmonicMandala', c: 'monochromePearl', o: 0.35, n: 1600 },
    bg: { m: 'solid', c: ['#050403', '#120e08'], vig: 0.6 },
  },

  // ---------------------------------------------------------------------------
  // 7. HOUSE Y TECHNO
  // ---------------------------------------------------------------------------
  {
    id: 'melodic-techno', f: 'house', t: 'Melodic Techno Aurora', e: 4,
    d: 'Arcos de luz cian y violeta que crecen durante el build-up, se suspenden en el break y estallan en blanco en el drop. El vector equilibrio marca el bombo y el toro sigue las melodías largas de sintetizador. Para melodic techno, progressive y afterlife sound.',
    pm: 'harmonic', rm: 'dj', fl: 0.78, k: 1.008, psi: HEX, h: 200, hr: 110, s: 95, b: 13,
    geo: ['vectorEquilibrium', 'torus'], sp: { m: 'continuous', tp: 0.9 },
    om: { g: 'holographicGalaxy', c: 'starseedHologram', o: 0.7 },
    bg: { m: 'gradient', c: ['#01040d', '#0d0220'], vig: 0.7 },
  },
  {
    id: 'minimal-berlin', f: 'house', t: 'Minimal Techno Berlín', e: 4,
    d: 'Una sola forma precisa que late seca, sin adornos: el Cubo de Metatrón en línea fina blanca sobre negro puro, con cada hi-hat moviendo un nodo y el bombo empujando el conjunto. Para minimal techno, techno de Berlín y sesiones largas de club.',
    pm: 'drift', rm: 'rhythmic', fl: 0.7, k: 1.005, psi: HALF_PI, th: 0.8, h: 0, hr: 0, s: 0, b: 14, hc: false,
    geo: ['metatron'], draw: 'nodes', sp: { m: 'continuous', tp: 1.0 },
    om: { on: false },
    bg: { m: 'solid', c: ['#000000', '#000000'], vig: 0.3 },
    rel: 'technical',
  },
  {
    id: 'acid-303', f: 'house', t: 'Acid House 303', e: 5,
    d: 'Ondas ácidas verde lima y amarillo que se retuercen con cada barrido del filtro de la 303: cuanto más resonante el filtro, más se enrosca la onda cuántica. El bombo mantiene todo anclado al centro. Para acid house, acid techno y rave clásico.',
    pm: 'drift', rm: 'dj', fl: 0.65, k: 1.009, psi: SQ2, h: 80, hr: 50, s: 100, b: 14,
    geo: ['quantumWave'], sp: { m: 'dashed', ss: 1.1, sg: 0.8 },
    om: { g: 'heterodyneLattice', c: 'visualizerSync', o: 0.7 },
    bg: { m: 'solid', c: ['#000500', '#0a0d00'], vig: 0.5 },
    ar: 'neon',
  },
  {
    id: 'hard-techno', f: 'house', t: 'Hard Techno Industrial', e: 5,
    d: 'Golpes metálicos rojo y gris acero: la Merkaba y los sólidos platónicos se compactan con cada bombo saturado y se liberan en los breaks. Estrobo controlado por la viscosidad para que el impacto sea fuerte pero estable. Para hard techno, industrial y schranz.',
    pm: 'drift', rm: 'dj', fl: 0.6, k: 1.01, psi: PI, h: 0, hr: 20, s: 85, b: 14,
    geo: ['merkaba', 'platonicSolids'], draw: 'both', sp: { m: 'dashed', ss: 0.8, sg: 0.9 },
    om: { g: 'heterodyneLattice', c: 'visualizerSync', o: 0.65 },
    bg: { m: 'solid', c: ['#050000', '#120303'], vig: 0.6 },
    rel: 'technical',
  },
  {
    id: 'afro-house', f: 'house', t: 'Afro House Ritual', e: 4,
    d: 'La percusión africana dibuja patrones tribales en círculo: la rueda del Dharma gira con los congas y el mandala se enciende con las voces en llamada y respuesta. Ocre, oro y verde. Para afro house, tribal house y afro tech.',
    pm: 'drift', rm: 'rhythmic', fl: 0.75, k: 1.007, psi: PENT, h: 35, hr: 90, s: 90, b: 12,
    geo: ['dharmaChakra', 'mandala2'], sp: { m: 'dots', dp: 'cymaticPulse', ds: 'diamond', ss: 1.1 },
    om: { g: 'harmonicMandala', c: 'cymaticAurora', o: 0.6 },
    bg: { m: 'organic-fade', c: ['#0d0600', '#1a1000', '#03100a'], sp: 0.4, vig: 0.55 },
  },
  {
    id: 'progressive-house', f: 'house', t: 'Progressive House Ascenso', e: 4,
    d: 'Capas que se suman poco a poco durante el tema: arranca con una sola espiral azul y va sumando la Flor de la Vida y tonos dorados a medida que entran instrumentos, hasta el clímax. Para progressive house, sunrise sets y viajes largos de DJ.',
    pm: 'harmonic', rm: 'dj', fl: 0.8, k: 1.007, psi: GOLD, h: 215, hr: 180, s: 90, b: 12,
    geo: ['flowerOfLife', 'goldenSpiral'], sp: { m: 'continuous', tp: 1.0 },
    om: { g: 'phyllotaxisCymatic', c: 'opticalOctave', o: 0.6 },
    bg: { m: 'gradient', c: ['#010614', '#140d00'], vig: 0.6 },
    x: { hueSpeed: 0.15 },
  },

  // ---------------------------------------------------------------------------
  // 8. TRANCE Y PSICODELIA
  // ---------------------------------------------------------------------------
  {
    id: 'uplifting-trance', f: 'trance', t: 'Uplifting Trance Euforia', e: 5,
    d: 'Un estallido de luz cielo, rosa y blanco en cada clímax de manos arriba: el break largo deja la Flor de la Vida flotando sola y el supersaw del drop enciende el Cubo de Metatrón completo. Para uplifting trance, vocal trance y momentos de euforia.',
    pm: 'harmonic', rm: 'dj', fl: 0.75, k: 1.009, psi: GOLD, h: 195, hr: 140, s: 90, b: 14,
    geo: ['flowerOfLife', 'metatron'], draw: 'both', sp: { m: 'continuous', tp: 0.85 },
    om: { g: 'harmonicMandala', c: 'starseedHologram', o: 0.75, l: true },
    bg: { m: 'gradient', c: ['#020818', '#180818'], vig: 0.5 },
    x: { autoEmotionSensitivity: 78 },
  },
  {
    id: 'progressive-psy', f: 'trance', t: 'Progressive Psy Bosque', e: 4,
    d: 'Patrones fractales que avanzan como un túnel de hojas: el Árbol de la Vida crece con el bajo rodante en semicorcheas y los efectos psicodélicos abren ramas violeta neón. Para progressive psytrance, psy-prog y atardeceres de festival.',
    pm: 'genesis', rm: 'astral', fl: 0.72, k: 1.008, psi: GOLD, h: 120, hr: 160, s: 95, b: 12,
    geo: ['holographicFractal', 'treeOfLife'], sp: { m: 'dots', dp: 'golden', ds: 'star', ss: 1.05 },
    om: { g: 'phyllotaxisCymatic', c: 'opticalOctave', o: 0.7 },
    bg: { m: 'morphing-colors', c: ['#010d03', '#0d021a', '#000d0a'], sp: 0.4, vig: 0.6 },
    x: { genesisStage: 3 },
  },
  {
    id: 'psybient', f: 'trance', t: 'Psybient Chamánico', e: 2,
    d: 'Psicodelia lenta para escuchar acostado: mandalas que se despliegan por chakras con la rosa armónica del campo Omni girando en el fondo. Los paisajes sonoros y voces étnicas abren nuevas capas sin prisa. Para psybient, psychill, dub psicodélico y chill-out de festival.',
    pm: 'genesis', rm: 'astral', fl: 0.9, k: 1.005, psi: PHI, h: 280, hr: 200, s: 85, b: 11,
    geo: ['mandala3', 'chakras'], sp: { m: 'continuous', tp: 1.2, cr: 0.6 },
    om: { g: 'roseHarmonic', c: 'opticalOctave', o: 0.65, am: 1.3 },
    bg: { m: 'liquid-rainbow', c: ['#0a0214', '#020d14', '#14020a'], sp: 0.15, vig: 0.6 },
    x: { genesisStage: 1 },
  },
  {
    id: 'dark-forest', f: 'trance', t: 'Dark Forest Psy', e: 5,
    d: 'Oscuro, rápido y retorcido para la madrugada del festival: la Merkaba gira en verde tóxico sobre negro y la onda cuántica se distorsiona con los efectos del darkpsy, siempre anclada al centro. Para dark psy, forest, hi-tech y night sets.',
    pm: 'drift', rm: 'chaotic', fl: 0.6, k: 1.01, psi: HEPT, h: 100, hr: 60, s: 100, b: 12,
    geo: ['merkaba', 'quantumWave'], sp: { m: 'dashed', ss: 0.9, sg: 1.0 },
    om: { g: 'heterodyneLattice', c: 'visualizerSync', o: 0.6 },
    bg: { m: 'solid', c: ['#000300', '#030a00'], vig: 0.75 },
    ar: 'glitch',
  },
  {
    id: 'full-on', f: 'trance', t: 'Full-On Sol del Mediodía', e: 5,
    d: 'Colores saturados y alegres que giran sin parar: el Sri Yantra y el mandala recorren el arcoíris completo con cada frase de 16 compases y los leads melódicos encienden el centro. Para full-on psytrance, morning psy y festivales al sol.',
    pm: 'drift', rm: 'rainbow', fl: 0.68, k: 1.009, psi: GOLD, h: 0, hr: 360, s: 100, b: 14,
    geo: ['sriYantra', 'mandala1'], draw: 'both', sp: { m: 'dots', dp: 'chordConstellation', ds: 'star', ss: 1.15 },
    om: { g: 'harmonicMandala', c: 'opticalOctave', o: 0.75 },
    bg: { m: 'morphing-colors', c: ['#14000a', '#000a14', '#0a1400'], sp: 0.7, vig: 0.4 },
  },

  // ---------------------------------------------------------------------------
  // 9. BASS, BREAKS Y DRUM & BASS
  // ---------------------------------------------------------------------------
  {
    id: 'liquid-dnb', f: 'bass', t: 'Liquid DnB Cascada', e: 4,
    d: 'Agua luminosa aguamarina que corre rápido pero suave: la onda cuántica sigue el breakbeat a 174 BPM mientras el toro respira con los pads y el bajo redondo. Rápido arriba, calmo abajo. Para liquid drum & bass, liquid funk y soulful DnB.',
    pm: 'drift', rm: 'rhythmic', fl: 0.8, k: 1.007, psi: GOLD, h: 175, hr: 60, s: 90, b: 12,
    geo: ['quantumWave', 'torus'], sp: { m: 'continuous', tp: 1.1, cr: 0.5 },
    om: { g: 'phyllotaxisCymatic', c: 'cymaticAurora', o: 0.6 },
    bg: { m: 'liquid-rainbow', c: ['#00080d', '#001a1a', '#000a14'], sp: 0.5, vig: 0.55 },
  },
  {
    id: 'neurofunk', f: 'bass', t: 'Neurofunk Máquina', e: 5,
    d: 'Engranajes geométricos agresivos y precisos: los sólidos platónicos encajan como piezas de una máquina con cada reese bass y el vector equilibrio marca el snare en el 2 y el 4. Naranja y gris metal. Para neurofunk, techstep y DnB oscuro.',
    pm: 'drift', rm: 'dj', fl: 0.6, k: 1.01, psi: HEX, h: 25, hr: 30, s: 85, b: 13,
    geo: ['platonicSolids', 'vectorEquilibrium'], draw: 'both', sp: { m: 'dashed', ss: 0.75, sg: 0.8 },
    om: { g: 'heterodyneLattice', c: 'visualizerSync', o: 0.65 },
    bg: { m: 'solid', c: ['#050200', '#100804'], vig: 0.6 },
    rel: 'technical',
  },
  {
    id: 'jungle', f: 'bass', t: 'Jungle Selva Urbana', e: 5,
    d: 'Breaks rotos tipo Amen que hacen saltar las capas por separado: el mandala responde a las cajas cortadas y la Flor de la Vida al sub-bajo dub, en verde, amarillo y rojo. Para jungle, ragga jungle y oldschool breakbeat.',
    pm: 'drift', rm: 'rhythmic', fl: 0.65, k: 1.009, psi: THIRD, h: 60, hr: 120, s: 95, b: 13,
    geo: ['mandala2', 'flowerOfLife'], sp: { m: 'dots', dp: 'cymaticPulse', ds: 'diamond', ss: 1.1 },
    om: { g: 'roseHarmonic', c: 'visualizerSync', o: 0.6 },
    bg: { m: 'morphing-colors', c: ['#0a0d00', '#140500', '#001405'], sp: 0.6, vig: 0.5 },
  },
  {
    id: 'uk-garage', f: 'bass', t: 'UK Garage Swing', e: 4,
    d: 'Ritmo cojo y elegante: los pulsos se desplazan con el swing del 2-step y la espiral dorada se balancea en plata y lila, con destellos en los vocales cortados. Para UK garage, 2-step, speed garage y bassline.',
    pm: 'drift', rm: 'rhythmic', fl: 0.75, k: 1.007, psi: GOLD, h: 270, hr: 50, s: 60, b: 13,
    geo: ['goldenSpiral'], sp: { m: 'dots', dp: 'golden', ds: 'ring', ss: 1.05 },
    om: { g: 'roseHarmonic', c: 'monochromePearl', o: 0.55 },
    bg: { m: 'gradient', c: ['#08060d', '#140d1a'], vig: 0.55 },
  },
  {
    id: 'future-bass', f: 'bass', t: 'Future Bass Kawaii', e: 4,
    d: 'Los acordes grandes y modulados abren abanicos de color pastel rosa, menta y celeste; el loto florece en cada drop de supersaws y se cierra con los vocal chops. Para future bass, kawaii bass y melodic dubstep.',
    pm: 'harmonic', rm: 'rainbow', fl: 0.72, k: 1.008, psi: PENT, h: 320, hr: 180, s: 65, b: 14,
    geo: ['lotus', 'mandala1'], sp: { m: 'dots', dp: 'chordConstellation', ds: 'star', ss: 1.15 },
    om: { g: 'harmonicMandala', c: 'opticalOctave', o: 0.7 },
    bg: { m: 'liquid-rainbow', c: ['#1a0a14', '#0a141a', '#0a1a10'], sp: 0.4, vig: 0.4 },
  },

  // ---------------------------------------------------------------------------
  // 10. HIP-HOP, TRAP Y URBANO
  // ---------------------------------------------------------------------------
  {
    id: 'boom-bap', f: 'urbano', t: 'Boom Bap Vinilo 90s', e: 3,
    d: 'Golpes de caja secos con textura de vinilo: el mandala salta en cada boom y bap, y el sample de jazz o soul tiñe el fondo de mostaza y crema. Movimiento con cabeceo, nunca frenético. Para boom bap, hip-hop de los 90 y beats de MPC.',
    pm: 'drift', rm: 'rhythmic', fl: 0.75, k: 1.006, psi: HALF_PI, h: 38, hr: 40, s: 65, b: 11,
    geo: ['mandala3'], sp: { m: 'dashed', ss: 1.2, sg: 1.0 },
    om: { g: 'roseHarmonic', c: 'monochromePearl', o: 0.45 },
    bg: { m: 'organic-fade', c: ['#0d0903', '#1a1208', '#0a0703'], sp: 0.3, vig: 0.7 },
  },
  {
    id: 'trap-808', f: 'urbano', t: 'Trap 808 Sub', e: 4,
    d: 'El bajo 808 hace temblar el centro de la imagen: el toro se hunde con cada sub largo y la Merkaba reacciona a los hi-hats en tresillos y rolls. Púrpura y oro. Para trap, hip-hop moderno y beats con 808.',
    pm: 'drift', rm: 'dj', fl: 0.68, k: 1.008, psi: THIRD, h: 280, hr: 60, s: 90, b: 13,
    geo: ['merkaba', 'torus'], sp: { m: 'continuous', tp: 0.9 },
    om: { g: 'holographicGalaxy', c: 'visualizerSync', o: 0.6 },
    bg: { m: 'gradient', c: ['#0a0214', '#140d00'], vig: 0.6 },
  },
  {
    id: 'phonk-drift', f: 'urbano', t: 'Phonk Drift Nocturno', e: 5,
    d: 'Estética de carreras nocturnas: rojo neón sobre negro, la onda cuántica derrapa con el cencerro y el bajo saturado, y vuelve al centro como un coche que retoma la curva. Para phonk, drift phonk y Memphis rap.',
    pm: 'drift', rm: 'chaotic', fl: 0.62, k: 1.009, psi: SQ2, h: 350, hr: 30, s: 100, b: 13,
    geo: ['quantumWave'], sp: { m: 'dashed', ss: 0.9, sg: 1.1 },
    om: { g: 'heterodyneLattice', c: 'visualizerSync', o: 0.55 },
    bg: { m: 'solid', c: ['#050000', '#0d0003'], vig: 0.8 },
    ar: 'noir',
  },
  {
    id: 'rnb-seda', f: 'urbano', t: 'R&B Seda', e: 2,
    d: 'Sensual y lento, con brillos suaves borgoña y rosa: el loto se abre con los melismas de la voz y se cierra en los silencios. El beat mueve la imagen con suavidad, como seda. Para R&B contemporáneo, slow jams y baladas urbanas.',
    pm: 'harmonic', rm: 'smart', fl: 0.88, k: 1.005, psi: PENT, h: 340, hr: 35, s: 80, b: 11,
    geo: ['lotus'], sp: { m: 'continuous', tp: 1.25, cr: 0.8 },
    om: { g: 'roseHarmonic', c: 'harmonicIntervals', o: 0.5 },
    bg: { m: 'organic-fade', c: ['#12020a', '#1f0510', '#0a0205'], sp: 0.2, vig: 0.7 },
  },
  {
    id: 'drill-hielo', f: 'urbano', t: 'Drill Hielo', e: 4,
    d: 'Frío, cortante y minimal: sólidos platónicos azul hielo y blanco que se deslizan con el 808 deslizado y los hi-hats sincopados del drill. Sin colores cálidos, sin adornos. Para drill UK, drill de Nueva York y trap oscuro.',
    pm: 'drift', rm: 'rhythmic', fl: 0.7, k: 1.007, psi: HEX, th: 1.0, h: 195, hr: 25, s: 60, b: 13,
    geo: ['platonicSolids'], draw: 'nodes', sp: { m: 'dashed', ss: 0.8, sg: 1.2 },
    om: { g: 'heterodyneLattice', c: 'monochromePearl', o: 0.5 },
    bg: { m: 'solid', c: ['#00040a', '#020a12'], vig: 0.7 },
    rel: 'technical',
  },

  // ---------------------------------------------------------------------------
  // 11. LATINO Y CARIBE
  // ---------------------------------------------------------------------------
  {
    id: 'reggaeton-dembow', f: 'latino', t: 'Reggaetón Dembow', e: 5,
    d: 'El patrón dembow (tum, ta-tum, ta) hace rebotar la geometría en cada tiempo: el mandala salta en el bombo y el toro en la caja, en magenta, cian y amarillo. En el coro el color se abre y en la estrofa se concentra. Para reggaetón, perreo y urbano latino.',
    pm: 'drift', rm: 'rhythmic', fl: 0.68, k: 1.008, psi: HALF_PI, h: 310, hr: 200, s: 100, b: 14,
    geo: ['mandala2', 'torus'], sp: { m: 'dots', dp: 'cymaticPulse', ds: 'circle', ss: 1.2 },
    om: { g: 'roseHarmonic', c: 'visualizerSync', o: 0.65 },
    bg: { m: 'morphing-colors', c: ['#14000d', '#00101a', '#141000'], sp: 0.6, vig: 0.4 },
  },
  {
    id: 'salsa-brava', f: 'latino', t: 'Salsa Brava', e: 5,
    d: 'Giros rápidos como una vuelta de baile: la rueda del Dharma gira con la clave 3-2, la Flor de la Vida estalla con los metales y la conga mantiene el centro vivo. Rojo, oro y negro. Para salsa, salsa brava, timba y son montuno.',
    pm: 'drift', rm: 'rhythmic', fl: 0.7, k: 1.009, psi: THIRD, h: 5, hr: 50, s: 100, b: 14,
    geo: ['dharmaChakra', 'flowerOfLife'], draw: 'both', sp: { m: 'dots', dp: 'chordConstellation', ds: 'diamond', ss: 1.1 },
    om: { g: 'harmonicMandala', c: 'harmonicIntervals', o: 0.65 },
    bg: { m: 'gradient', c: ['#140000', '#140a00'], vig: 0.5 },
  },
  {
    id: 'cumbia-digital', f: 'latino', t: 'Cumbia Digital Andina', e: 4,
    d: 'Un tejido de colores tipo aguayo andino que gira con la güira y el bajo de la cumbia: el mandala y el Sri Yantra se entrelazan como un textil vivo. Para cumbia digital, cumbia andina, chicha y nueva cumbia electrónica.',
    pm: 'drift', rm: 'rhythmic', fl: 0.72, k: 1.007, psi: OCT, h: 340, hr: 300, s: 95, b: 13,
    geo: ['mandala1', 'sriYantra'], sp: { m: 'dashed', ss: 1.0, sg: 0.7 },
    om: { g: 'heterodyneLattice', c: 'opticalOctave', o: 0.6 },
    bg: { m: 'morphing-colors', c: ['#14000a', '#001414', '#140a00'], sp: 0.45, vig: 0.45 },
  },
  {
    id: 'bachata-luna', f: 'latino', t: 'Bachata Luna', e: 3,
    d: 'Romántica y ondulante: el yin-yang se mece con el requinto y el loto rosa y plata lunar se abre en el coro. El bongó marca un balanceo suave, nunca un salto. Para bachata, bachata sensual y baladas tropicales.',
    pm: 'harmonic', rm: 'smart', fl: 0.85, k: 1.006, psi: PI, h: 330, hr: 60, s: 60, b: 12,
    geo: ['yinYang', 'lotus'], sp: { m: 'continuous', tp: 1.1, cr: 0.7 },
    om: { g: 'roseHarmonic', c: 'monochromePearl', o: 0.5 },
    bg: { m: 'gradient', c: ['#0d050d', '#0a0a14'], vig: 0.6 },
  },
  {
    id: 'bossa-ipanema', f: 'latino', t: 'Bossa Nova Ipanema', e: 2,
    d: 'Brisa de playa suave y luminosa: la espiral dorada se balancea con la guitarra de bossa y los acordes de novena tiñen el agua de verde y arena. Ideal para tardes tranquilas. Para bossa nova, MPB y samba-jazz.',
    pm: 'drift', rm: 'subtle', fl: 0.9, k: 1.0045, psi: GOLD, h: 165, hr: 80, s: 60, b: 11,
    geo: ['goldenSpiral'], sp: { m: 'continuous', tp: 1.15, cr: 0.6 },
    om: { g: 'phyllotaxisCymatic', c: 'cymaticAurora', o: 0.45 },
    bg: { m: 'gradient', c: ['#001410', '#1a1408'], vig: 0.5 },
  },
  {
    id: 'samba-carnaval', f: 'latino', t: 'Samba de Carnaval', e: 5,
    d: 'Explosión de plumas y confeti geométrico: la batería de escola de samba enciende el mandala en cada surdo y la Flor de la Vida estalla en verde, amarillo y azul con el repinique. Para samba enredo, batucada y carnaval.',
    pm: 'drift', rm: 'rainbow', fl: 0.65, k: 1.01, psi: GOLD, h: 90, hr: 260, s: 100, b: 14,
    geo: ['mandala3', 'flowerOfLife'], draw: 'both', sp: { m: 'dots', dp: 'cymaticPulse', ds: 'star', ss: 1.25 },
    om: { g: 'harmonicMandala', c: 'opticalOctave', o: 0.75 },
    bg: { m: 'morphing-colors', c: ['#001405', '#141000', '#000a1a'], sp: 0.75, vig: 0.35 },
  },

  // ---------------------------------------------------------------------------
  // 12. RAÍCES DEL MUNDO
  // ---------------------------------------------------------------------------
  {
    id: 'raga-atardecer', f: 'raices', t: 'Raga del Atardecer', e: 2,
    d: 'Una nota base constante como la tanpura y adornos que se enroscan alrededor como los gamakas del sitar: el Sri Yantra sostiene el centro y el loto crece en el alap lento hasta animarse con la tabla en el jhala. Azafrán y turquesa. Para ragas indios, sitar, sarod y bansuri.',
    pm: 'harmonic', rm: 'sacred', fl: 0.9, k: 1.005, psi: HEPT, h: 30, hr: 150, s: 85, b: 11, root: 1,
    geo: ['sriYantra', 'lotus'], draw: 'both', sp: { m: 'continuous', tp: 1.15 },
    om: { g: 'harmonicMandala', c: 'harmonicIntervals', o: 0.55 },
    bg: { m: 'gradient', c: ['#140800', '#001214'], vig: 0.6 },
  },
  {
    id: 'gamelan-bali', f: 'raices', t: 'Gamelán de Bali', e: 2,
    d: 'Patrones metálicos que se entrelazan como campanas: el mandala se ilumina por capas siguiendo los metalófonos en interlocking (kotekan) y el gong grande cierra cada ciclo con un pulso dorado. Oro y verde jade. Para gamelán balinés y javanés.',
    pm: 'harmonic', rm: 'rhythmic', fl: 0.85, k: 1.0055, psi: PENT, h: 48, hr: 110, s: 80, b: 11, beat: true,
    geo: ['mandala2'], draw: 'both', sp: { m: 'dots', dp: 'chordConstellation', ds: 'ring', ss: 1.0 },
    om: { g: 'heterodyneLattice', c: 'harmonicIntervals', o: 0.5 },
    bg: { m: 'gradient', c: ['#0d0a00', '#00100a'], vig: 0.6 },
  },
  {
    id: 'oud-desierto', f: 'raices', t: 'Oud y Desierto', e: 2,
    d: 'Arabescos que se dibujan como caligrafía: el oud y los maqams con cuartos de tono curvan el Sri Yantra y el vector equilibrio forma mosaicos geométricos. Arena, índigo y oro. Para música árabe, oud, taqsim y música andalusí.',
    pm: 'harmonic', rm: 'smart', fl: 0.88, k: 1.0055, psi: OCT, h: 38, hr: 210, s: 75, b: 11, root: 2,
    geo: ['sriYantra', 'vectorEquilibrium'], sp: { m: 'continuous', tp: 1.05, cr: 0.5 },
    om: { g: 'heterodyneLattice', c: 'harmonicIntervals', o: 0.5, sym: 0.95 },
    bg: { m: 'gradient', c: ['#140d05', '#050314'], vig: 0.65 },
  },
  {
    id: 'reggae-dub', f: 'raices', t: 'Reggae Roots y Dub', e: 3,
    d: 'Ecos y retrasos: la imagen se repite como una cámara de eco de dub. El skank en el contratiempo enciende el toro y el bajo profundo hace respirar la espiral dorada, en rojo, oro y verde. Para reggae roots, dub, steppers y lovers rock.',
    pm: 'drift', rm: 'rhythmic', fl: 0.85, k: 1.006, psi: PI, h: 60, hr: 120, s: 90, b: 12,
    geo: ['torus', 'goldenSpiral'], sp: { m: 'dashed', ss: 1.3, sg: 1.3 },
    om: { g: 'holographicGalaxy', c: 'visualizerSync', o: 0.55 },
    bg: { m: 'gradient', c: ['#0d0000', '#000d03'], vig: 0.6 },
    x: { trail: 1.0, autoTimeDelay: 2.0 },
  },
  {
    id: 'afrobeats-amapiano', f: 'raices', t: 'Afrobeats y Amapiano', e: 4,
    d: 'El log drum del amapiano hace latir círculos concéntricos y los shakers mantienen un brillo constante; en afrobeats la rueda del Dharma gira con el patrón de la guitarra. Oro, verde y naranja. Para amapiano, afrobeats, afropop y afro fusion.',
    pm: 'drift', rm: 'rhythmic', fl: 0.72, k: 1.0075, psi: PENT, h: 40, hr: 100, s: 95, b: 13,
    geo: ['mandala2', 'dharmaChakra'], sp: { m: 'dots', dp: 'cymaticPulse', ds: 'circle', ss: 1.15 },
    om: { g: 'phyllotaxisCymatic', c: 'cymaticAurora', o: 0.6 },
    bg: { m: 'organic-fade', c: ['#140a00', '#001405', '#140500'], sp: 0.5, vig: 0.45 },
  },
  {
    id: 'andes-zampona', f: 'raices', t: 'Andes y Zampoña', e: 2,
    d: 'Viento de montaña, formas abiertas y aire: la quena y la zampoña dibujan la espiral dorada hacia el cielo y el charango enciende las ramas del Árbol de la Vida. Cielo, tierra y nieve. Para música andina, huayno, sikuris y folklore del altiplano.',
    pm: 'drift', rm: 'subtle', fl: 0.9, k: 1.005, psi: PENT, h: 205, hr: 160, s: 60, b: 11,
    geo: ['goldenSpiral', 'treeOfLife'], sp: { m: 'continuous', tp: 1.2 },
    om: { g: 'phyllotaxisCymatic', c: 'monochromePearl', o: 0.45 },
    bg: { m: 'gradient', c: ['#020a14', '#140d05'], vig: 0.55 },
  },
  {
    id: 'celta-gaita', f: 'raices', t: 'Celta y Gaita', e: 3,
    d: 'Nudos celtas que se forman y se deshacen: la gaita y el violín tejen la Flor de la Vida en verde esmeralda y plata, y el bodhrán marca el paso de la jiga en compás de 6/8. Para música celta, folk irlandés, gaita gallega y asturiana.',
    pm: 'harmonic', rm: 'harmonic', fl: 0.85, k: 1.006, psi: THIRD, h: 140, hr: 50, s: 80, b: 12,
    geo: ['flowerOfLife', 'mandala1'], sp: { m: 'dashed', ss: 1.6, sg: 0.6, cr: 0.8 },
    om: { g: 'harmonicMandala', c: 'monochromePearl', o: 0.5 },
    bg: { m: 'gradient', c: ['#000d05', '#05080d'], vig: 0.6 },
  },

  // ---------------------------------------------------------------------------
  // 13. ROCK, INDIE Y METAL
  // ---------------------------------------------------------------------------
  {
    id: 'rock-estadio', f: 'rock', t: 'Rock Clásico Estadio', e: 4,
    d: 'Luces de escenario ámbar y blanco que barren con cada acorde de power chord: el Cubo de Metatrón se enciende con el riff y el solo de guitarra hace girar el centro. El estribillo abre todo como un estadio iluminado. Para rock clásico, hard rock y rock de estadio.',
    pm: 'drift', rm: 'rhythmic', fl: 0.7, k: 1.008, psi: HALF_PI, h: 35, hr: 30, s: 80, b: 14,
    geo: ['metatron'], draw: 'both', sp: { m: 'continuous', tp: 0.9 },
    om: { g: 'harmonicMandala', c: 'visualizerSync', o: 0.6, l: true },
    bg: { m: 'gradient', c: ['#0d0800', '#050505'], vig: 0.6 },
  },
  {
    id: 'shoegaze', f: 'rock', t: 'Shoegaze y Dream Pop', e: 2,
    d: 'Un muro de color borroso y envolvente: rosa, lavanda y niebla que se funden con las guitarras llenas de reverb, y el fractal apenas se distingue entre la bruma. La voz flota encima como un brillo suave. Para shoegaze, dream pop y noise pop atmosférico.',
    pm: 'drift', rm: 'astral', fl: 0.92, k: 1.004, psi: PHI, h: 300, hr: 70, s: 55, b: 12,
    geo: ['holographicFractal'], sp: { m: 'continuous', th: 1.6, tp: 1.4, cr: 0.9 },
    om: { g: 'holographicGalaxy', c: 'monochromePearl', o: 0.6, ps: 1.6 },
    bg: { m: 'liquid-rainbow', c: ['#140a14', '#0a0a14', '#140d0d'], sp: 0.15, vig: 0.4 },
    x: { trail: 1.0 },
  },
  {
    id: 'post-rock', f: 'rock', t: 'Post-Rock Crescendo', e: 3,
    d: 'Calma larga y luego una explosión enorme: durante los minutos de guitarras limpias solo respira el toro en gris, y cuando llega el crescendo el Cubo de Metatrón se enciende en dorado de golpe pero sin perder el centro. Para post-rock, post-metal y música instrumental épica.',
    pm: 'harmonic', rm: 'smart', fl: 0.85, k: 1.006, psi: GOLD, h: 40, hr: 70, s: 50, b: 12,
    geo: ['torus', 'metatron'], sp: { m: 'continuous', tp: 1.0 },
    om: { g: 'holographicGalaxy', c: 'starseedHologram', o: 0.55 },
    bg: { m: 'gradient', c: ['#050505', '#141005'], vig: 0.65 },
    x: { autoEmotionSensitivity: 85, autoTimeDelay: 3.5 },
  },
  {
    id: 'heavy-metal', f: 'rock', t: 'Heavy Metal Forja', e: 5,
    d: 'Fuego y metal: cada doble bombo forja la Merkaba en rojo fuego y los sólidos platónicos se templan en negro con los riffs palm-muted. Los solos rápidos encienden chispas en los nodos. Para heavy metal, thrash, power metal y metal moderno.',
    pm: 'drift', rm: 'chaotic', fl: 0.6, k: 1.01, psi: PI, h: 12, hr: 30, s: 100, b: 14,
    geo: ['merkaba', 'platonicSolids'], draw: 'both', sp: { m: 'dashed', ss: 0.8, sg: 0.85 },
    om: { g: 'heterodyneLattice', c: 'visualizerSync', o: 0.6 },
    bg: { m: 'solid', c: ['#0a0000', '#140300'], vig: 0.7 },
  },
  {
    id: 'punk', f: 'rock', t: 'Punk Caos Controlado', e: 5,
    d: 'Cortes rápidos y crudos en rosa flúor y verde, sin perder el centro: el vector equilibrio salta con cada golpe de batería a doble tiempo y vuelve al eje enseguida. Energía de pogo con estabilidad. Para punk, pop punk, hardcore y garage rock.',
    pm: 'drift', rm: 'chaotic', fl: 0.55, k: 1.01, psi: HALF_PI, h: 320, hr: 160, s: 100, b: 14,
    geo: ['vectorEquilibrium'], sp: { m: 'dashed', ss: 0.7, sg: 1.0 },
    om: { g: 'heterodyneLattice', c: 'visualizerSync', o: 0.55 },
    bg: { m: 'solid', c: ['#0a000a', '#000a03'], vig: 0.5 },
  },

  // ---------------------------------------------------------------------------
  // 14. POP Y ELECTROPOP
  // ---------------------------------------------------------------------------
  {
    id: 'dance-pop', f: 'pop', t: 'Dance Pop Brillo', e: 4,
    d: 'Brillante, alegre y limpio: la Flor de la Vida en rosa, dorado y blanco marca el four-on-the-floor y el estribillo enciende todo el campo holográfico. Las estrofas bajan la intensidad para que el coro brille más. Para dance pop, pop de radio y fiestas.',
    pm: 'harmonic', rm: 'rainbow', fl: 0.72, k: 1.008, psi: GOLD, h: 330, hr: 90, s: 85, b: 14,
    geo: ['flowerOfLife'], draw: 'both', sp: { m: 'dots', dp: 'chordConstellation', ds: 'star', ss: 1.1 },
    om: { g: 'harmonicMandala', c: 'starseedHologram', o: 0.7 },
    bg: { m: 'gradient', c: ['#140510', '#140d05'], vig: 0.45 },
  },
  {
    id: 'kpop', f: 'pop', t: 'K-Pop Coreografía', e: 5,
    d: 'Cambios sincronizados y precisos en cada sección, como una coreografía grupal: el mandala cambia de forma en el pre-coro, los sólidos platónicos explotan en el drop del estribillo y el bridge baja todo a un solo color candy. Para K-pop, J-pop y pop idol.',
    pm: 'harmonic', rm: 'dj', fl: 0.7, k: 1.009, psi: HEX, h: 300, hr: 240, s: 90, b: 14,
    geo: ['mandala1', 'platonicSolids'], draw: 'both', sp: { m: 'dots', dp: 'chordConstellation', ds: 'diamond', ss: 1.15 },
    om: { g: 'roseHarmonic', c: 'opticalOctave', o: 0.7 },
    bg: { m: 'morphing-colors', c: ['#14051a', '#05141a', '#1a0a05'], sp: 0.6, vig: 0.35 },
  },
  {
    id: 'hyperpop', f: 'pop', t: 'Hyperpop Glitch', e: 5,
    d: 'Exceso divertido: verde lima y rosa ácido, el fractal salta con las voces con autotune extremo y los 808 distorsionados, y todo vuelve al centro tras cada glitch. Para hyperpop, digicore, bubblegum bass y nightcore.',
    pm: 'drift', rm: 'chaotic', fl: 0.55, k: 1.01, psi: SQ2, h: 90, hr: 240, s: 100, b: 14,
    geo: ['holographicFractal'], sp: { m: 'dots', dp: 'cymaticPulse', ds: 'star', ss: 1.2 },
    om: { g: 'heterodyneLattice', c: 'opticalOctave', o: 0.7 },
    bg: { m: 'morphing-colors', c: ['#0a1400', '#14001a', '#001414'], sp: 0.8, vig: 0.3 },
    ar: 'glitch',
  },
  {
    id: 'city-pop', f: 'pop', t: 'City Pop Tokio 80s', e: 3,
    d: 'Noche urbana nostálgica con reflejos de neón: la espiral dorada se mueve con el bajo slap y los acordes de séptima mayor, en durazno, lila y azul. Brilla un poco más en cada estribillo. Para city pop, J-pop de los 80, AOR y yacht rock.',
    pm: 'drift', rm: 'rhythmic', fl: 0.8, k: 1.0065, psi: GOLD, h: 260, hr: 120, s: 75, b: 12,
    geo: ['goldenSpiral'], sp: { m: 'continuous', tp: 1.0, cr: 0.5 },
    om: { g: 'holographicGalaxy', c: 'starseedHologram', o: 0.55 },
    bg: { m: 'gradient', c: ['#0d051a', '#1a0d0a'], vig: 0.5 },
  },
  {
    id: 'indie-acuarela', f: 'pop', t: 'Indie Pop Acuarela', e: 2,
    d: 'Colores suaves como pintura al agua que se mezclan sin bordes: el loto se pinta con las guitarras limpias y la voz íntima, y el fondo se funde despacio. Para indie pop, bedroom pop, indie folk y cantautores.',
    pm: 'drift', rm: 'subtle', fl: 0.88, k: 1.005, psi: PENT, h: 190, hr: 200, s: 45, b: 12,
    geo: ['lotus'], sp: { m: 'continuous', th: 1.3, tp: 1.2, cr: 0.8 },
    om: { g: 'phyllotaxisCymatic', c: 'monochromePearl', o: 0.4 },
    bg: { m: 'organic-fade', c: ['#0d0d14', '#140d0d', '#0d140f'], sp: 0.2, vig: 0.4 },
  },

  // ---------------------------------------------------------------------------
  // 15. EXPERIMENTAL, IDM Y GLITCH
  // ---------------------------------------------------------------------------
  {
    id: 'idm-relojeria', f: 'experimental', t: 'IDM Relojería', e: 3,
    d: 'Micro detalles complejos que se arman como un reloj: los ritmos programados mueven nodos individuales del Cubo de Metatrón y la red heterodina del campo Omni muestra las interferencias entre frecuencias. Cobre y gris. Para IDM, braindance y electrónica experimental.',
    pm: 'genesis', rm: 'smart', fl: 0.75, k: 1.007, psi: HEPT, h: 22, hr: 40, s: 55, b: 12,
    geo: ['metatron', 'vectorEquilibrium'], draw: 'nodes', sp: { m: 'dots', dp: 'harmonicClusters', ds: 'diamond', ss: 0.8, sg: 1.0 },
    om: { g: 'heterodyneLattice', c: 'harmonicIntervals', o: 0.7, l: true, n: 3600 },
    bg: { m: 'solid', c: ['#050403', '#0d0a08'], vig: 0.6 },
    rel: 'technical', x: { genesisStage: 5 },
  },
  {
    id: 'glitch-fractura', f: 'experimental', t: 'Glitch Fractura', e: 4,
    d: 'Formas que se fragmentan y se reconstruyen: el fractal se rompe en cian y magenta con cada click y corte digital, y vuelve a armarse en el centro un instante después. Para glitch, clicks & cuts y electrónica rota.',
    pm: 'drift', rm: 'chaotic', fl: 0.6, k: 1.008, psi: SQ2, h: 300, hr: 120, s: 100, b: 13,
    geo: ['holographicFractal'], sp: { m: 'dashed', ss: 0.6, sg: 1.5 },
    om: { g: 'heterodyneLattice', c: 'visualizerSync', o: 0.6 },
    bg: { m: 'solid', c: ['#00050a', '#0a000a'], vig: 0.5 },
    ar: 'glitch', rel: 'technical',
  },
  {
    id: 'chiptune', f: 'experimental', t: 'Chiptune 8-Bit', e: 4,
    d: 'Píxeles y colores de videojuego retro: la espiral se dibuja con diamantes como píxeles, los arpegios rápidos de onda cuadrada encienden los sólidos platónicos y el canal de ruido marca la batería. Para chiptune, 8-bit, bitpop y música de videojuegos.',
    pm: 'drift', rm: 'rhythmic', fl: 0.7, k: 1.007, psi: HALF_PI, h: 0, hr: 300, s: 100, b: 14, hc: false,
    geo: ['platonicSolids'], sp: { m: 'dots', dp: 'uniform', ds: 'diamond', ss: 1.3, sg: 0.9 },
    om: { g: 'heterodyneLattice', c: 'opticalOctave', o: 0.55 },
    bg: { m: 'solid', c: ['#000010', '#00001a'], vig: 0.3 },
  },
  {
    id: 'generativo-infinito', f: 'experimental', t: 'Generativo Infinito', e: 2,
    d: 'Nunca se repite: una evolución lenta guiada solo por el audio que recorre todas las geometrías sagradas una por una, con el campo Omni en autoresonancia. Ideal para dejar corriendo horas en instalaciones o música generativa. Para ambient generativo y arte sonoro.',
    pm: 'genesis', rm: 'random', fl: 0.9, k: 1.005, psi: GOLD, h: 180, hr: 360, s: 80, b: 11,
    geo: ['goldenSpiral', 'flowerOfLife', 'metatron', 'torus', 'sriYantra', 'treeOfLife'],
    sp: { m: 'continuous', tp: 1.1 },
    om: { g: 'autoResonance', c: 'starseedHologram', o: 0.6 },
    bg: { m: 'morphing-colors', c: ['#05000d', '#000d0a', '#0d0500'], sp: 0.1, vig: 0.6 },
    x: { genesisStage: 6, hueSpeed: 0.08 },
  },
  {
    id: 'ruido-textura', f: 'experimental', t: 'Ruido y Textura', e: 3,
    d: 'Para noise y sonido abstracto: estática hecha arte en monocromo con grano, la onda cuántica se agita con la densidad del ruido y se calma en los silencios. Sin color que distraiga de la textura. Para noise, musique concrète, drone ruidoso y experimental.',
    pm: 'drift', rm: 'chaotic', fl: 0.8, k: 1.004, psi: SQ2, h: 0, hr: 0, s: 0, b: 11, hc: false,
    geo: ['quantumWave'], sp: { m: 'dots', dp: 'uniform', ds: 'circle', ss: 0.6, sg: 0.7 },
    om: { g: 'heterodyneLattice', c: 'monochromePearl', o: 0.5, ps: 0.8 },
    bg: { m: 'solid', c: ['#030303', '#080808'], vig: 0.7 },
    ar: 'noir',
  },

  // ---------------------------------------------------------------------------
  // 16. EVENTOS Y OCASIONES
  // ---------------------------------------------------------------------------
  {
    id: 'boda-ceremonia', f: 'eventos', t: 'Boda: Ceremonia', e: 1,
    d: 'Dos espirales que se acercan y se unen en el centro durante la entrada y los votos: el yin-yang y la Flor de la Vida en blanco, oro y rosa, con movimiento muy suave para no distraer del momento. Para ceremonias de boda, entrada de novios y votos.',
    pm: 'harmonic', rm: 'sacred', fl: 0.94, k: 1.0035, psi: PI, h: 40, hr: 50, s: 45, b: 11,
    geo: ['yinYang', 'flowerOfLife'], sp: { m: 'continuous', tp: 1.2, cr: 0.8 },
    om: { g: 'roseHarmonic', c: 'monochromePearl', o: 0.5 },
    bg: { m: 'gradient', c: ['#0d0a08', '#140a0d'], vig: 0.5 },
  },
  {
    id: 'boda-fiesta', f: 'eventos', t: 'Boda: Fiesta', e: 4,
    d: 'Elegante pero bailable: el loto y el mandala en champán y rosa oro marcan el ritmo sin colores estridentes, para que la pista se vea festiva y las fotos salgan bonitas. Funciona igual con cumbia, pop, salsa o house. Para fiestas de boda, aniversarios y galas.',
    pm: 'drift', rm: 'rainbow', fl: 0.72, k: 1.008, psi: GOLD, h: 30, hr: 60, s: 65, b: 13,
    geo: ['lotus', 'mandala2'], draw: 'both', sp: { m: 'dots', dp: 'golden', ds: 'star', ss: 1.1 },
    om: { g: 'harmonicMandala', c: 'starseedHologram', o: 0.6 },
    bg: { m: 'gradient', c: ['#140d05', '#140508'], vig: 0.45 },
  },
  {
    id: 'cumpleanos', f: 'eventos', t: 'Cumpleaños Confeti', e: 4,
    d: 'Explosiones de color en cada coro: el mandala lanza confeti geométrico en todo el arcoíris y el campo Omni llena la pantalla en el momento del pastel. Alegre para todas las edades. Para cumpleaños, celebraciones y fiestas en casa.',
    pm: 'drift', rm: 'rainbow', fl: 0.68, k: 1.009, psi: GOLD, h: 0, hr: 360, s: 95, b: 14,
    geo: ['mandala3'], sp: { m: 'dots', dp: 'cymaticPulse', ds: 'star', ss: 1.2 },
    om: { g: 'phyllotaxisCymatic', c: 'opticalOctave', o: 0.7 },
    bg: { m: 'morphing-colors', c: ['#140510', '#05101a', '#141005'], sp: 0.6, vig: 0.3 },
  },
  {
    id: 'ano-nuevo', f: 'eventos', t: 'Cuenta Regresiva Año Nuevo', e: 5,
    d: 'Calma dorada que se acelera hasta un estallido final: el Cubo de Metatrón y el toro se van cargando con la tensión de la música y explotan en oro y plata con el drop de medianoche. Para fin de año, cuentas regresivas y lanzamientos.',
    pm: 'harmonic', rm: 'dj', fl: 0.7, k: 1.009, psi: HEX, h: 45, hr: 40, s: 70, b: 14,
    geo: ['metatron', 'torus'], draw: 'both', sp: { m: 'dots', dp: 'chordConstellation', ds: 'star', ss: 1.2 },
    om: { g: 'holographicGalaxy', c: 'starseedHologram', o: 0.8, l: true },
    bg: { m: 'gradient', c: ['#050403', '#141008'], vig: 0.55 },
    x: { autoEmotionSensitivity: 82 },
  },
  {
    id: 'festival-main-stage', f: 'eventos', t: 'Festival Main Stage', e: 5,
    d: 'Máxima energía pensada para pantalla gigante: el vector equilibrio y la Merkaba en blanco y colores de láser reaccionan a cada drop de EDM y big room, con la viscosidad justa para que el centro nunca salte. Para festivales, escenarios principales y EDM.',
    pm: 'drift', rm: 'dj', fl: 0.62, k: 1.01, psi: HALF_PI, h: 190, hr: 300, s: 100, b: 15,
    geo: ['vectorEquilibrium', 'merkaba'], draw: 'both', sp: { m: 'continuous', th: 1.5, tp: 0.85 },
    om: { g: 'holographicGalaxy', c: 'opticalOctave', o: 0.8, n: 4000 },
    bg: { m: 'solid', c: ['#000000', '#05050a'], vig: 0.4 },
    ar: 'neon',
  },
  {
    id: 'clase-yoga', f: 'eventos', t: 'Clase de Yoga', e: 1,
    d: 'Acompaña la práctica sin distraer: los chakras y el loto en verde y violeta cambian lentamente con la música, y el movimiento es tan suave que se puede proyectar de fondo durante toda la clase. Para clases de yoga, estiramientos y pilates suave.',
    pm: 'drift', rm: 'subtle', fl: 0.95, k: 1.003, psi: HEPT, h: 140, hr: 140, s: 55, b: 9,
    geo: ['chakras', 'lotus'], sp: { m: 'continuous', tp: 1.3, cr: 0.7 },
    om: { g: 'harmonicMandala', c: 'cymaticAurora', o: 0.4 },
    bg: { m: 'organic-fade', c: ['#020d06', '#0a0514', '#020a0a'], sp: 0.1, vig: 0.6 },
  },
  {
    id: 'ceremonia-cacao', f: 'eventos', t: 'Ceremonia de Cacao y Temazcal', e: 2,
    d: 'Calidez de fuego y tierra: la Flor de la Vida y la rueda del Dharma en cacao, rojo barro y oro, que responden a tambores de medicina, sonajas y cantos alrededor del fuego. Para ceremonias de cacao, temazcal, círculos de mujeres y fogatas.',
    pm: 'harmonic', rm: 'sacred', fl: 0.92, k: 1.0045, psi: PENT, h: 18, hr: 40, s: 80, b: 10,
    geo: ['flowerOfLife', 'dharmaChakra'], sp: { m: 'continuous', tp: 1.2, cr: 0.6 },
    om: { g: 'phyllotaxisCymatic', c: 'cymaticAurora', o: 0.5 },
    bg: { m: 'organic-fade', c: ['#0d0402', '#1a0a03', '#0a0503'], sp: 0.15, vig: 0.7 },
    beat: true,
  },
  {
    id: 'lanzamiento-marca', f: 'eventos', t: 'Lanzamiento de Marca', e: 2,
    d: 'Sobrio y moderno para presentaciones y eventos corporativos: el Cubo de Metatrón en línea fina con colores neutros que se adaptan a cualquier marca cambiando solo el tono base. Movimiento elegante, sin efectos que distraigan del escenario. Para lanzamientos, conferencias y eventos de empresa.',
    pm: 'drift', rm: 'subtle', fl: 0.9, k: 1.004, psi: HEX, th: 0.8, h: 210, hr: 20, s: 35, b: 12,
    geo: ['metatron'], draw: 'nodes', sp: { m: 'continuous', tp: 1.0 },
    om: { g: 'heterodyneLattice', c: 'monochromePearl', o: 0.4 },
    bg: { m: 'gradient', c: ['#05070a', '#0d0f14'], vig: 0.4 },
  },
  {
    id: 'fiesta-infantil', f: 'eventos', t: 'Fiesta Infantil', e: 3,
    d: 'Formas redondas, colores primarios vivos y nada agresivo: la Flor de la Vida y el mandala rebotan con las canciones infantiles y el brillo nunca llega a ser estroboscópico. Para fiestas infantiles, juegos musicales y canciones para niños.',
    pm: 'drift', rm: 'rainbow', fl: 0.8, k: 1.006, psi: PENT, h: 0, hr: 300, s: 90, b: 12,
    geo: ['flowerOfLife', 'mandala1'], sp: { m: 'dots', dp: 'golden', ds: 'circle', ss: 1.3 },
    om: { g: 'roseHarmonic', c: 'opticalOctave', o: 0.55 },
    bg: { m: 'gradient', c: ['#05051a', '#140a05'], vig: 0.3 },
    x: { sensitivity: 3.2 },
  },
  {
    id: 'concentracion-estudio', f: 'eventos', t: 'Concentración y Estudio', e: 1,
    d: 'Movimiento mínimo para no distraer: una espiral dorada azul grisácea que cambia casi imperceptiblemente con la música y mantiene el brillo bajo. Ideal en una segunda pantalla mientras estudias o trabajas. Para lo-fi, música para concentrarse y sesiones de estudio.',
    pm: 'drift', rm: 'none', fl: 0.98, k: 1.002, psi: GOLD, h: 210, hr: 30, s: 30, b: 8,
    geo: ['goldenSpiral'], sp: { m: 'continuous', th: 0.9, tp: 1.3 },
    om: { on: false },
    bg: { m: 'solid', c: ['#030405', '#080a0d'], vig: 0.7 },
    x: { autoSpeed: 0.2 },
  },
  {
    id: 'after-amanecer', f: 'eventos', t: 'After Party Amanecer', e: 2,
    d: 'Para cerrar la noche mientras sale el sol: el toro y la espiral dorada pasan lentamente del azul noche al naranja del amanecer a lo largo de la sesión, con un pulso suave que acompaña sin cansar. Para afters, sunrise sets y cierres de fiesta.',
    pm: 'drift', rm: 'astral', fl: 0.88, k: 1.005, psi: GOLD, h: 230, hr: 200, s: 80, b: 11,
    geo: ['torus', 'goldenSpiral'], sp: { m: 'continuous', tp: 1.1, cr: 0.5 },
    om: { g: 'holographicGalaxy', c: 'cymaticAurora', o: 0.5 },
    bg: { m: 'gradient', c: ['#020414', '#1a0a02'], sp: 0.08, vig: 0.5 },
    beat: true, x: { hueSpeed: 0.04 },
  },
];

/** Primer orderIndex del catálogo de géneros, después de la librería oficial. */
const GENRE_ORDER_START = 100;

export const GENRE_PRESETS: AudiomorphicPresetRecord[] = SPECS.map((spec, i) =>
  buildGenrePreset(spec, GENRE_ORDER_START + i)
);
