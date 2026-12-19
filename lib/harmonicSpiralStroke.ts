import {
  SpiralDotPattern,
  SpiralDotShape,
  SpiralRenderMode,
  VisualizerParams,
} from '../types';
import { clamp } from './oneEuroFilter';

const PHI = 1.61803398875;

/**
 * Tabla de proporciones armónicas justas / pitagóricas / áureas para los 12 intervalos cromáticos:
 * relaciona el tamaño relativo del elemento (punto o segmento) con la distancia relativa de separación.
 */
const HARMONIC_INTERVAL_PROPORTIONS: ReadonlyArray<{
  sizeRatio: number;
  gapRatio: number;
  cymaticNodes: number;
  isPureConsonance: boolean;
  consonanceWeight: number;
}> = [
  { sizeRatio: 1.0, gapRatio: 1.0, cymaticNodes: 2, isPureConsonance: true, consonanceWeight: 0.95 },        // 0: Unísono (1:1)
  { sizeRatio: 0.90, gapRatio: 1.067, cymaticNodes: 3, isPureConsonance: false, consonanceWeight: 0.05 },    // 1: Segunda menor (16:15)
  { sizeRatio: 1.125, gapRatio: 1.0, cymaticNodes: 4, isPureConsonance: false, consonanceWeight: 0.30 },     // 2: Segunda mayor (9:8)
  { sizeRatio: 1.20, gapRatio: 1.0, cymaticNodes: 3, isPureConsonance: false, consonanceWeight: 0.56 },      // 3: Tercera menor (6:5)
  { sizeRatio: 1.25, gapRatio: 0.96, cymaticNodes: 5, isPureConsonance: true, consonanceWeight: 0.88 },      // 4: Tercera mayor (5:4)
  { sizeRatio: 1.333, gapRatio: 1.0, cymaticNodes: 4, isPureConsonance: true, consonanceWeight: 0.90 },      // 5: Cuarta justa (4:3)
  { sizeRatio: 0.92, gapRatio: 1.414, cymaticNodes: 6, isPureConsonance: false, consonanceWeight: 0.0 },     // 6: Tritono (√2:1)
  { sizeRatio: 1.35, gapRatio: 0.90, cymaticNodes: 3, isPureConsonance: true, consonanceWeight: 1.0 },       // 7: Quinta justa (3:2)
  { sizeRatio: 1.05, gapRatio: PHI * 0.82, cymaticNodes: 5, isPureConsonance: true, consonanceWeight: 0.92 },// 8: Sexta menor áurea (8:5 ≈ φ)
  { sizeRatio: 1.28, gapRatio: 1.06, cymaticNodes: 5, isPureConsonance: true, consonanceWeight: 0.86 },      // 9: Sexta mayor (5:3)
  { sizeRatio: 1.16, gapRatio: 1.22, cymaticNodes: 7, isPureConsonance: false, consonanceWeight: 0.42 },     // 10: Séptima armónica (7:4)
  { sizeRatio: 0.94, gapRatio: 1.36, cymaticNodes: 8, isPureConsonance: false, consonanceWeight: 0.10 },     // 11: Séptima mayor (15:8)
];

function getHarmonicInterval(rawIndex: number) {
  const len = HARMONIC_INTERVAL_PROPORTIONS.length;
  const safeIdx = Number.isFinite(rawIndex)
    ? (((Math.floor(rawIndex) % len) + len) % len)
    : 0;
  return HARMONIC_INTERVAL_PROPORTIONS[safeIdx] ?? HARMONIC_INTERVAL_PROPORTIONS[0];
}

export interface LiveHarmonicStrokeModulation {
  renderMode: SpiralRenderMode;
  effectiveSize: number;
  effectiveGap: number;
  cymaticNodes: number;
  phaseOffset: number;
  dotPattern: SpiralDotPattern;
  dotShape: SpiralDotShape;
  radialTaper: number;
  harmonicColorShift: number;
  /** Fracción [0..0.45] de redondeo simétrico solo en las puntas de las esquinas del espiral (0 = 100% líneas rectas) */
  cornerRoundingFraction: number;
  /** Sesgo radial [-0.45..0.45] según balance agudos/graves para variar el redondeo entre núcleo y puntas exteriores */
  cornerRadialBias: number;
  /** Pulso armónico nodal [0..0.28] por vértice según resonancia sonora */
  cornerNodalPulse: number;
}

/**
 * Calcula en el piloto automático el objetivo [0..1] de redondeo de puntas de esquinas del espiral:
 * - Principalmente 0 (líneas rectas puras y esquinas definidas como comportamiento base y en silencio o golpes percusivos).
 * - Se activa selectivamente en momentos inteligentes armónicos con variaciones relativas a factores sonoros
 *   (consonancia del intervalo musical, calidez melódica de medios/agudos, volumen sostenido y ausencia de transitorios bruscos).
 */
export function computeAutoHarmonicCornerRoundingTarget(
  p: VisualizerParams,
  metrics: { volume: number; frequency: number; bass: number; mid: number; treble: number },
  prevVolume: number,
  nowMs: number
): number {
  const vol = Number.isFinite(metrics?.volume) ? clamp(metrics.volume, 0, 1) : 0;
  const freq = Number.isFinite(metrics?.frequency) ? clamp(metrics.frequency, 0, 1) : 0;
  const bass = Number.isFinite(metrics?.bass) ? clamp(metrics.bass, 0, 1) : 0;
  const mid = Number.isFinite(metrics?.mid) ? clamp(metrics.mid, 0, 1) : 0;
  const treble = Number.isFinite(metrics?.treble) ? clamp(metrics.treble, 0, 1) : 0;
  const prevV = Number.isFinite(prevVolume) ? clamp(prevVolume, 0, 1) : vol;

  // En silencio o reposo sin señal sonora: 100% líneas rectas con esquinas nítidas
  if (vol < 0.022 && mid < 0.02 && bass < 0.025) {
    return 0;
  }

  const root = Number.isFinite(p?.rootNote) ? Math.round(p.rootNote) : 0;
  const continuousNote = freq * 36;
  const relPos = (((continuousNote - root) % 12) + 12) % 12;
  const idx0 = Math.floor(relPos);
  const frac = clamp(relPos - idx0, 0, 1);
  const h0 = getHarmonicInterval(idx0);
  const h1 = getHarmonicInterval(idx0 + 1);
  const consonance = h0.consonanceWeight + (h1.consonanceWeight - h0.consonanceWeight) * frac;

  // Los golpes percusivos / ataques bruscos afilan las puntas hacia 0 (esquinas rectas)
  const volAttack = Math.max(0, vol - prevV);
  const percussiveSharpness = clamp(volAttack * 3.8 + Math.max(0, bass - mid * 0.92) * 0.62, 0, 1.2);

  // Fluidez melódica y armónica (medios sostenidos + brillo armónico)
  const melodicWarmth = clamp(mid * 0.58 + treble * 0.34 + Math.min(vol, 0.75) * 0.28, 0, 1.1);

  // Ventana fraseológica cuasi-periódica áurea para que ocurra por momentos armónicos selectos (~28-35%)
  const tSec = (Number.isFinite(nowMs) ? nowMs : 0) * 0.001;
  const phraseWave =
    0.5 + 0.5 * (0.62 * Math.sin(tSec * 0.46) + 0.38 * Math.sin((tSec * 0.46) / PHI));

  const modeKey = p?.autoPilotMode === 'genesis' || p?.autoPilotMode === 'harmonic'
    ? p.autoPilotMode
    : (p?.autoRandomMode || 'smart');

  let threshold = 0.64;
  if (modeKey === 'dj' || modeKey === 'rhythmic') {
    threshold = 0.69; // Más percusivo: líneas rectas ~82% del tiempo, redondeo en puentes melódicos consonantes
  } else if (modeKey === 'sacred' || modeKey === 'harmonic' || modeKey === 'genesis' || modeKey === 'astral') {
    threshold = 0.59; // Más contemplativo: líneas rectas ~70% del tiempo, redondeo orgánico en resonancias armónicas
  }

  const harmonicActivation =
    consonance * 0.40 +
    melodicWarmth * 0.35 +
    phraseWave * 0.30 -
    percussiveSharpness * 0.55;

  if (harmonicActivation <= threshold) {
    return 0;
  }

  const excess = clamp((harmonicActivation - threshold) / Math.max(0.15, 1.0 - threshold), 0, 1);
  // Variación proporcional a factores sonoros (volumen, presencia armónica media y brillo)
  const sonicScale = clamp(0.38 + vol * 0.52 + mid * 0.32 + treble * 0.18, 0.32, 1.12);
  return Number(clamp((0.18 + excess * 0.78) * sonicScale, 0, 0.96).toFixed(3));
}

/**
 * Calcula en tiempo real (60-120fps) las proporciones efectivas de tamaño, separación,
 * redondeo armónico de puntas de esquinas, patrón de constelación y matiz de color.
 */
export function computeLiveHarmonicStrokeModulation(
  p: VisualizerParams,
  sVol: number,
  sFreq: number,
  time: number,
  liveAudioBands?: { bass?: number; mid?: number; treble?: number; transientAttack?: number }
): LiveHarmonicStrokeModulation {
  const safeVol = Number.isFinite(sVol) ? clamp(sVol, 0, 2) : 0;
  const safeFreq = Number.isFinite(sFreq) ? clamp(sFreq, 0, 1) : 0;
  const safeTime = Number.isFinite(time) ? time : 0;
  const safeBass = Number.isFinite(liveAudioBands?.bass) ? clamp(liveAudioBands!.bass!, 0, 1) : 0;
  const safeMid = Number.isFinite(liveAudioBands?.mid) ? clamp(liveAudioBands!.mid!, 0, 1) : 0;
  const safeTreble = Number.isFinite(liveAudioBands?.treble) ? clamp(liveAudioBands!.treble!, 0, 1) : 0;
  const transientAttack = Number.isFinite(liveAudioBands?.transientAttack)
    ? clamp(liveAudioBands!.transientAttack!, 0, 1)
    : 0;

  const rawCornerParam = clamp(p?.spiralCornerRounding ?? 0, 0, 1);
  // Afilado instantáneo ante transitorios percusivos y modulación sonora del radio de punta [0..0.44]
  const transientDamp = p?.autoPilot && !p?.lockedParams?.includes('spiralCornerRounding')
    ? clamp(1.0 - transientAttack * 1.65, 0.15, 1.0)
    : 1.0;
  const sonicBreath = safeVol > 0.015 ? (0.90 + safeMid * 0.22 + safeVol * 0.12) : 1.0;
  const rawCornerFrac = rawCornerParam * 0.44 * transientDamp * sonicBreath;
  const cornerRoundingFraction = rawCornerFrac < 0.004 ? 0 : clamp(rawCornerFrac, 0, 0.44);
  const cornerRadialBias = clamp((safeTreble - safeBass) * 0.42, -0.42, 0.42);
  const cornerNodalPulse = cornerRoundingFraction > 0 && (p?.spiralHarmonicProportions ?? true)
    ? clamp((0.06 + safeTreble * 0.16 + safeMid * 0.08) * Math.min(1, safeVol * 2.5 + 0.25), 0, 0.26)
    : 0;

  const renderMode: SpiralRenderMode =
    p?.spiralRenderMode === 'dots' || p?.spiralRenderMode === 'dashed'
      ? p.spiralRenderMode
      : 'continuous';

  const baseSize = clamp(p?.spiralSegmentSize ?? 1.0, 0.15, 5.0);
  const baseGap = clamp(p?.spiralSegmentGap ?? 1.0, 0.15, 6.0);
  const dotPattern: SpiralDotPattern =
    p?.spiralDotPattern === 'uniform' ||
    p?.spiralDotPattern === 'golden' ||
    p?.spiralDotPattern === 'harmonicClusters' ||
    p?.spiralDotPattern === 'chordConstellation' ||
    p?.spiralDotPattern === 'cymaticPulse'
      ? p.spiralDotPattern
      : 'harmonicClusters';
  const dotShape: SpiralDotShape =
    p?.spiralDotShape === 'circle' ||
    p?.spiralDotShape === 'diamond' ||
    p?.spiralDotShape === 'star' ||
    p?.spiralDotShape === 'ring'
      ? p.spiralDotShape
      : 'circle';
  const radialTaper = clamp(p?.spiralRadialTaper ?? 1.0, 0.0, 2.0);
  const harmonicColorShift = clamp(p?.spiralHarmonicColorShift ?? 38, 0, 180);

  if (!p?.spiralHarmonicProportions) {
    return {
      renderMode,
      effectiveSize: baseSize,
      effectiveGap: baseGap,
      cymaticNodes: 3,
      phaseOffset: safeTime * 0.35,
      dotPattern,
      dotShape,
      radialTaper,
      harmonicColorShift,
      cornerRoundingFraction,
      cornerRadialBias,
      cornerNodalPulse: 0,
    };
  }

  // Interpolación continua entre intervalos armónicos según la frecuencia dominante y rootNote
  const continuousNote = safeFreq * 36;
  const root = Number.isFinite(p?.rootNote) ? Math.round(p.rootNote) : 0;
  const rawRel = (((continuousNote - root) % 12) + 12) % 12;
  const relPos = Number.isFinite(rawRel) ? rawRel : 0;
  const idx0 = Math.floor(relPos);
  const idx1 = idx0 + 1;
  const frac = clamp(relPos - idx0, 0, 1);

  const h0 = getHarmonicInterval(idx0);
  const h1 = getHarmonicInterval(idx1);

  const intervalSize = h0.sizeRatio + (h1.sizeRatio - h0.sizeRatio) * frac;
  const intervalGap = h0.gapRatio + (h1.gapRatio - h0.gapRatio) * frac;

  // Acople con el triángulo armónico topológico (alpha = estructura, beta = tensión)
  let regimeSize = 1.0;
  let regimeGap = 1.0;
  if (p.geometryData) {
    const { alpha, beta, regime } = p.geometryData;
    const structBalance = clamp((alpha + 1) / (beta + 1), 0.65, 1.5);
    if (regime === 'reciprocal') {
      regimeSize = 0.94 * Math.pow(structBalance, 0.18);
      regimeGap = 1.14;
    } else if (regime === 'void') {
      regimeSize = 0.85;
      regimeGap = 1.25;
    } else {
      regimeSize = 1.06 * Math.pow(structBalance, 0.15);
      regimeGap = 0.95;
    }
  }

  const bassPresence = 1.0 + safeVol * 0.28;
  const overtoneSpacing = 1.0 + (safeFreq - 0.35) * 0.18;

  return {
    renderMode,
    effectiveSize: clamp(baseSize * intervalSize * regimeSize * bassPresence, 0.18, 5.0),
    effectiveGap: clamp(baseGap * intervalGap * regimeGap * overtoneSpacing, 0.18, 6.0),
    cymaticNodes: h0.cymaticNodes,
    phaseOffset: safeTime * (0.28 + safeFreq * 0.35),
    dotPattern,
    dotShape,
    radialTaper,
    harmonicColorShift,
    cornerRoundingFraction,
    cornerRadialBias,
    cornerNodalPulse,
  };
}

/**
 * Calcula objetivos armónicos para los modos automáticos y el piloto automático:
 * - Desactiva `'dashed'` ("Líneas Separadas") en TODOS los modos automáticos (solo manual).
 * - Prioriza `'continuous'` como estilo principal (~82%–88%), activando `'dots'` ("Puntos") únicamente
 *   en momentos armónicos/espectrales selectos con patrones, formas y matices creativos coherentes.
 */
export function computeAutoHarmonicStrokeTargets(
  mode: string,
  metrics: { volume: number; frequency: number; bass: number; mid: number; treble: number },
  prev: VisualizerParams,
  partial: boolean
): {
  spiralRenderMode?: SpiralRenderMode;
  spiralSegmentSize: number;
  spiralSegmentGap: number;
  spiralHarmonicProportions: boolean;
  spiralDotPattern?: SpiralDotPattern;
  spiralDotShape?: SpiralDotShape;
  spiralRadialTaper?: number;
  spiralHarmonicColorShift?: number;
} {
  const safeVol = Number.isFinite(metrics?.volume) ? clamp(metrics.volume, 0, 1) : 0;
  const safeFreq = Number.isFinite(metrics?.frequency) ? clamp(metrics.frequency, 0, 1) : 0;
  const safeBass = Number.isFinite(metrics?.bass) ? clamp(metrics.bass, 0, 1) : 0;
  const safeMid = Number.isFinite(metrics?.mid) ? clamp(metrics.mid, 0, 1) : 0;
  const safeTreble = Number.isFinite(metrics?.treble) ? clamp(metrics.treble, 0, 1) : 0;
  const safeRoot = Number.isFinite(prev?.rootNote) ? Math.round(prev.rootNote) : 0;

  const noteIdx = Math.floor(safeFreq * 36) - safeRoot;
  const harm = getHarmonicInterval(noteIdx);

  let size = harm.sizeRatio * (0.88 + safeBass * 0.40);
  let gap = harm.gapRatio * (0.86 + safeTreble * 0.46);

  let nextMode: SpiralRenderMode | undefined = undefined;
  let nextPattern: SpiralDotPattern | undefined = undefined;
  let nextShape: SpiralDotShape | undefined = undefined;
  let nextTaper: number | undefined = undefined;
  let nextColorShift: number | undefined = undefined;

  const isConsonantHarmonic = harm.isPureConsonance;
  const hasOvertoneSpark = safeTreble > 0.48 && safeTreble > safeBass * 1.06;

  // Regla estricta: si anteriormente estaba en `'dashed'` ("Líneas Separadas"), nunca preservarlo en modo automático
  if (prev?.spiralRenderMode === 'dashed') {
    nextMode = 'continuous';
  }

  if (!partial) {
    const r = Math.random();
    // Probabilidad selectiva de `dots` (nunca `dashed`), manteniendo `continuous` como modo principal
    let dotsProb = 0.14;
    if (mode === 'astral') {
      dotsProb = hasOvertoneSpark || isConsonantHarmonic ? 0.28 : 0.18;
      size *= 0.96 + safeVol * 0.32;
      gap *= 1.04 + safeTreble * 0.26;
    } else if (mode === 'sacred') {
      dotsProb = isConsonantHarmonic ? 0.25 : 0.14;
      size = harm.sizeRatio * (0.95 + safeMid * 0.26);
      gap = harm.gapRatio * (0.92 + (1 / PHI) * 0.22);
    } else if (mode === 'dj') {
      dotsProb = hasOvertoneSpark && safeVol > 0.35 ? 0.17 : 0.08;
      size *= 1.05;
      gap *= 0.94;
    } else if (mode === 'rhythmic') {
      dotsProb = safeTreble > safeBass && safeMid > 0.38 ? 0.18 : 0.10;
    } else if (mode === 'rainbow') {
      dotsProb = isConsonantHarmonic ? 0.18 : 0.10;
    } else if (mode === 'random') {
      dotsProb = 0.22;
      size = 0.6 + Math.random() * 1.4;
      gap = 0.65 + Math.random() * 1.65;
    } else {
      // 'smart' y modos empáticos: prioriza línea normal y usa puntos en pasajes armónicos/cristalinos
      dotsProb = hasOvertoneSpark || (safeVol < 0.45 && isConsonantHarmonic) ? 0.20 : 0.11;
    }

    nextMode = r < dotsProb ? 'dots' : 'continuous';

    if (nextMode === 'dots') {
      const patterns: SpiralDotPattern[] =
        mode === 'sacred'
          ? ['golden', 'chordConstellation', 'harmonicClusters']
          : mode === 'rhythmic' || mode === 'dj'
          ? ['cymaticPulse', 'harmonicClusters', 'chordConstellation']
          : ['harmonicClusters', 'golden', 'chordConstellation', 'cymaticPulse'];
      nextPattern = patterns[Math.floor(Math.random() * patterns.length)];

      const shapes: SpiralDotShape[] =
        mode === 'astral' || mode === 'sacred'
          ? ['star', 'circle', 'ring', 'diamond']
          : ['circle', 'diamond', 'star'];
      nextShape = shapes[Math.floor(Math.random() * shapes.length)];

      nextTaper = Number(clamp(0.75 + safeMid * 0.55 + Math.random() * 0.25, 0.5, 1.55).toFixed(2));
      nextColorShift = Math.round(clamp(24 + safeTreble * 48 + Math.random() * 28, 15, 110));
    }
  }

  return {
    ...(nextMode ? { spiralRenderMode: nextMode } : {}),
    ...(nextPattern ? { spiralDotPattern: nextPattern } : {}),
    ...(nextShape ? { spiralDotShape: nextShape } : {}),
    ...(nextTaper !== undefined ? { spiralRadialTaper: nextTaper } : {}),
    ...(nextColorShift !== undefined ? { spiralHarmonicColorShift: nextColorShift } : {}),
    spiralSegmentSize: Number(clamp(size, 0.45, 2.4).toFixed(2)),
    spiralSegmentGap: Number(clamp(gap, 0.45, 2.6).toFixed(2)),
    spiralHarmonicProportions: prev?.spiralHarmonicProportions ?? true,
  };
}

/**
 * Enriquece cualquier preset existente con proporciones armónicas coherentes:
 * usa línea continua por defecto y reservando puntos selectos para presets estelares/cuánticos
 * (nunca asigna `'dashed'` automáticamente).
 */
export function enrichPresetWithHarmonicStroke(
  rawParams: Record<string, any>,
  presetMeta?: { id?: string; category?: string; name?: string }
): Record<string, any> {
  const out = { ...rawParams };
  if (typeof out.spiralHarmonicProportions !== 'boolean') {
    out.spiralHarmonicProportions = true;
  }

  const hasExplicitMode =
    out.spiralRenderMode === 'continuous' ||
    out.spiralRenderMode === 'dots' ||
    out.spiralRenderMode === 'dashed';

  if (!hasExplicitMode) {
    const idStr = `${presetMeta?.id || ''} ${presetMeta?.category || ''} ${presetMeta?.name || ''} ${out.autoRandomMode || ''}`.toLowerCase();
    const hashSeed = Math.abs(
      Math.round(((Number(out.psi) || 2.399) * 1000) + ((Number(out.k) || 1.007) * 10000)) +
        idStr.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    );

    if (idStr.includes('essential_')) {
      out.spiralRenderMode = 'continuous';
      out.spiralSegmentSize = idStr.includes('astral') || idStr.includes('dj') ? 1.15 : 1.05;
      out.spiralSegmentGap = idStr.includes('astral') ? 0.9 : 1.0;
    } else if (
      idStr.includes('quantum') ||
      idStr.includes('cuánt') ||
      idStr.includes('cuant') ||
      idStr.includes('star') ||
      idStr.includes('estelar') ||
      idStr.includes('constel') ||
      idStr.includes('pulsar') ||
      idStr.includes('atom') ||
      hashSeed % 6 === 3
    ) {
      out.spiralRenderMode = 'dots';
      out.spiralSegmentSize = 1.12;
      out.spiralSegmentGap = 1.02;
      out.spiralDotPattern = hashSeed % 2 === 0 ? 'chordConstellation' : 'golden';
      out.spiralDotShape = hashSeed % 3 === 0 ? 'star' : 'circle';
    } else {
      out.spiralRenderMode = 'continuous';
      out.spiralSegmentSize = 1.0;
      out.spiralSegmentGap = 1.0;
    }
  }

  if (typeof out.spiralSegmentSize !== 'number' || !Number.isFinite(out.spiralSegmentSize)) {
    out.spiralSegmentSize = 1.0;
  }
  if (typeof out.spiralSegmentGap !== 'number' || !Number.isFinite(out.spiralSegmentGap)) {
    out.spiralSegmentGap = 1.0;
  }

  if (typeof out.spiralCornerRounding !== 'number' || !Number.isFinite(out.spiralCornerRounding)) {
    out.spiralCornerRounding = 0.0;
  } else {
    out.spiralCornerRounding = clamp(out.spiralCornerRounding, 0, 1);
  }

  return out;
}
