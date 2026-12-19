import { VisualizerParams } from '../types';
import { clamp } from './oneEuroFilter';
import { AdaptiveDepthProfile, project3DPoint } from './spatialDepthEngine';

const PHI = 1.61803398875;
const GOLDEN_ANGLE = 2.399963229728653; // rad (~137.50776°)
const SPEED_OF_LIGHT = 299792458;
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const KNOWN_HARMONIC_RATIOS: ReadonlyArray<{
  value: number;
  label: string;
  symmetryOrder: number;
}> = [
  { value: 1.0, label: 'Unísono (1:1)', symmetryOrder: 3 },
  { value: 1.125, label: 'Segunda Mayor (9:8)', symmetryOrder: 9 },
  { value: 1.2, label: 'Tercera Menor (6:5)', symmetryOrder: 6 },
  { value: 1.25, label: 'Tercera Mayor (5:4)', symmetryOrder: 5 },
  { value: 1.33333, label: 'Cuarta Justa (4:3)', symmetryOrder: 4 },
  { value: 1.41421, label: 'Tritono (√2:1)', symmetryOrder: 8 },
  { value: 1.5, label: 'Quinta Justa (3:2)', symmetryOrder: 6 },
  { value: 1.61803, label: 'Áurea (φ)', symmetryOrder: 13 },
  { value: 1.66667, label: 'Sexta Mayor (5:3)', symmetryOrder: 5 },
  { value: 1.875, label: 'Séptima Mayor (15:8)', symmetryOrder: 15 },
  { value: 2.0, label: 'Octava (2:1)', symmetryOrder: 8 },
  { value: 3.0, label: 'Duodécima (3:1)', symmetryOrder: 9 },
  { value: 4.0, label: 'Doble Octava (4:1)', symmetryOrder: 12 },
];

export interface OpticalOctaveInfo {
  nm: number;
  band: string;
  hue: number;
  sat: number;
  light: number;
}

export interface OmniSpectralResonance {
  f1Hz: number;
  f2Hz: number;
  f3Hz: number;
  deltaHz: number;
  sumHz: number;
  ratio: number;
  intervalLabel: string;
  noteLabel: string;
  centsOffset: number;
  coherence: number;
  symmetryOrder: number;
  digitalRoot: number;
  optical: OpticalOctaveInfo;
  hasLiveSignal: boolean;
}

export interface OmniFieldRuntimeState {
  smoothF1: number;
  smoothF2: number;
  smoothF3: number;
  smoothBass: number;
  smoothMid: number;
  smoothTreble: number;
  depthPlungeEnv: number;
  zoomPhaseAccum: number;
  phaseAccum: number;
  lastSnapshot: OmniSpectralResonance;
}

export function computeNoteAndCents(hz: number): { noteLabel: string; centsOffset: number } {
  const safeHz = Math.max(8, Number.isFinite(hz) ? hz : 432);
  // Referencia armónica A4 = 432 Hz para coherencia bioacústica con OmniFrecuencias
  const midiFloat = 69 + 12 * Math.log2(safeHz / 432);
  const midiRound = Math.round(midiFloat);
  const centsOffset = Math.round((midiFloat - midiRound) * 100);
  const noteIdx = ((midiRound % 12) + 12) % 12;
  const octave = Math.floor(midiRound / 12) - 1;
  const sign = centsOffset > 0 ? `+${centsOffset}` : `${centsOffset}`;
  return {
    noteLabel: `${NOTE_NAMES[noteIdx]}${octave} (${sign}¢)`,
    centsOffset,
  };
}

export function digitalRoot(n: number): number {
  const safe = Math.abs(Math.round(Number.isFinite(n) ? n : 0));
  if (safe === 0) return 9;
  const mod = safe % 9;
  return mod === 0 ? 9 : mod;
}

/**
 * Eleva por octavas (2^n) una frecuencia acústica hasta la banda óptica visible (340–860 THz),
 * calculando su equivalente en nanómetros (380–750 nm) y tono HSL interpolado continuamente.
 */
export function computeOpticalOctaveHsl(hz: number): OpticalOctaveInfo {
  const safeHz = Math.max(0.5, Number.isFinite(hz) ? hz : 432);
  let shifted = safeHz;
  let octaves = 0;
  while (shifted < 3.4e14 && octaves < 60) {
    shifted *= 2;
    octaves++;
  }
  while (shifted > 8.6e14 && octaves > -60) {
    shifted /= 2;
    octaves--;
  }
  const nm = Math.round((SPEED_OF_LIGHT / shifted) * 1e9);

  // Interpolación continua de nm -> tono HSL para riqueza de matices entre frecuencias cercanas
  const clampedNm = clamp(nm, 360, 780);
  let hue = 210;
  let band = 'Azul Cian';
  if (clampedNm < 420) {
    const t = (clampedNm - 360) / 60;
    hue = 282 - t * 22;
    band = nm < 380 ? 'UV Biofotónico' : 'Violeta Estelar';
  } else if (clampedNm < 485) {
    const t = (clampedNm - 420) / 65;
    hue = 260 - t * 65;
    band = clampedNm < 450 ? 'Índigo Profundo' : 'Azul Cian';
  } else if (clampedNm < 565) {
    const t = (clampedNm - 485) / 80;
    hue = 195 - t * 62;
    band = 'Verde Esmeralda';
  } else if (clampedNm < 595) {
    const t = (clampedNm - 565) / 30;
    hue = 133 - t * 85;
    band = 'Amarillo Áureo';
  } else if (clampedNm < 640) {
    const t = (clampedNm - 595) / 45;
    hue = 48 - t * 26;
    band = 'Ámbar Solar';
  } else {
    const t = (clampedNm - 640) / 140;
    hue = (22 - t * 32 + 360) % 360;
    band = nm >= 750 ? 'Infrarrojo (NIR)' : 'Carmesí Resonante';
  }

  return { nm, band, hue: Math.round(hue), sat: 90, light: 67 };
}

export function createOmniFieldRuntimeState(): OmniFieldRuntimeState {
  const f1 = 432;
  const f2 = 369;
  const optical = computeOpticalOctaveHsl(f1);
  const { noteLabel, centsOffset } = computeNoteAndCents(f1);
  return {
    smoothF1: f1,
    smoothF2: f2,
    smoothF3: 528,
    smoothBass: 0,
    smoothMid: 0,
    smoothTreble: 0,
    depthPlungeEnv: 0.28,
    zoomPhaseAccum: 0,
    phaseAccum: 0,
    lastSnapshot: {
      f1Hz: f1,
      f2Hz: f2,
      f3Hz: 528,
      deltaHz: Math.abs(f1 - f2),
      sumHz: f1 + f2,
      ratio: Number((f1 / f2).toFixed(3)),
      intervalLabel: 'Resonancia Áurea Solfeggio',
      noteLabel,
      centsOffset,
      coherence: 0.78,
      symmetryOrder: 9,
      digitalRoot: 9,
      optical,
      hasLiveSignal: false,
    },
  };
}

function gcdApprox(a: number, b: number): number {
  let x = Math.max(1, Math.round(a));
  let y = Math.max(1, Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

/**
 * Extrae las frecuencias fundamentales reales (Hz) desde el espectro FFT con interpolación parabólica sub-bin
 * o desde el sintonizador manual, calculando heterodino Tartini Δf y simetría geométrica emergente.
 */
export function extractOmniSpectralResonance(
  freqBins: Uint8Array | null,
  sampleRate: number,
  hasLiveAudio: boolean,
  p: VisualizerParams,
  state: OmniFieldRuntimeState,
  timeSec: number = 0
): OmniSpectralResonance {
  const safeBaseHz = clamp(p.omniBaseFreqHz ?? 432, 1, 4000);
  const safeSecHz = clamp(p.omniSecondaryFreqHz ?? 369, 1, 4000);

  let targetF1 = safeBaseHz;
  let targetF2 = safeSecHz;
  let targetF3 = (safeBaseHz + safeSecHz) * 0.5;
  let liveSignal = false;

  if (p.omniFreqSource === 'liveAudio' && hasLiveAudio && freqBins && freqBins.length >= 16) {
    const fftSize = freqBins.length * 2;
    const nyquistMaxBin = Math.min(
      freqBins.length - 2,
      Math.max(8, Math.floor((3600 * fftSize) / Math.max(8000, sampleRate)))
    );

    const peaks: { bin: number; freqHz: number; mag: number }[] = [];
    for (let i = 1; i < nyquistMaxBin; i++) {
      const m = freqBins[i];
      if (m < 24) continue;
      const left = freqBins[i - 1];
      const right = freqBins[i + 1];
      if (m >= left && m >= right) {
        const denom = left - 2 * m + right;
        const delta = Math.abs(denom) > 1e-4 ? clamp((0.5 * (left - right)) / denom, -0.5, 0.5) : 0;
        const hz = ((i + delta) * sampleRate) / fftSize;
        if (hz >= 18 && hz <= 3600) {
          peaks.push({ bin: i, freqHz: hz, mag: m });
        }
      }
    }

    if (peaks.length > 0) {
      peaks.sort((a, b) => b.mag - a.mag);
      const selected: { freqHz: number; mag: number }[] = [peaks[0]];
      for (let i = 1; i < peaks.length && selected.length < 3; i++) {
        const cand = peaks[i];
        if (selected.every((s) => Math.abs(cand.freqHz - s.freqHz) > Math.max(12, s.freqHz * 0.06))) {
          selected.push(cand);
        }
      }
      liveSignal = true;
      targetF1 = selected[0].freqHz;
      targetF2 = selected[1]?.freqHz ?? targetF1 * 0.75;
      targetF3 = selected[2]?.freqHz ?? targetF1 + targetF2;
    }
  }

  if (!liveSignal && p.omniFreqSource === 'liveAudio') {
    // Respiración armónica sutil en silencio para que el campo de puntos esté vivo desde el instante 0
    const breath = Math.sin(timeSec * 0.35) * 0.38;
    const conjBreath = Math.cos(timeSec * 0.27) * 0.28;
    targetF1 = safeBaseHz + breath;
    targetF2 = safeSecHz + conjBreath;
    targetF3 = targetF1 + targetF2;
  } else if (p.omniFreqSource === 'manualHz') {
    targetF1 = safeBaseHz;
    targetF2 = safeSecHz;
    targetF3 = Math.abs(safeBaseHz - safeSecHz) > 0.5 ? safeBaseHz + safeSecHz : safeBaseHz * PHI;
    liveSignal = hasLiveAudio;
  }

  state.smoothF1 += (targetF1 - state.smoothF1) * 0.14;
  state.smoothF2 += (targetF2 - state.smoothF2) * 0.14;
  state.smoothF3 += (targetF3 - state.smoothF3) * 0.12;

  const f1Hz = clamp(state.smoothF1, 1, 4000);
  const f2Hz = clamp(state.smoothF2, 1, 4000);
  const f3Hz = clamp(state.smoothF3, 1, 4000);
  const deltaHz = Math.abs(f1Hz - f2Hz);
  const sumHz = f1Hz + f2Hz;
  const fMax = Math.max(f1Hz, f2Hz);
  const fMin = Math.max(0.5, Math.min(f1Hz, f2Hz));
  const rawRatio = fMax / fMin;

  let bestDiff = 99;
  let intervalLabel = `Razón ${rawRatio.toFixed(3)}:1`;
  let intervalSym = 9;
  for (const r of KNOWN_HARMONIC_RATIOS) {
    const relErr = Math.abs(rawRatio - r.value) / r.value;
    if (relErr < bestDiff) {
      bestDiff = relErr;
      if (relErr <= 0.022) {
        intervalLabel = r.label;
        intervalSym = r.symmetryOrder;
      }
    }
  }

  const coherence = clamp(1 - bestDiff / 0.1, 0.24, 1.0);
  const root = digitalRoot(f1Hz);

  const modDeg = ((Math.round(f1Hz) % 360) + 360) % 360;
  const baseSym = modDeg > 0 ? Math.round(360 / gcdApprox(modDeg, 360)) : root;
  const symmetryOrder = clamp(
    bestDiff <= 0.022 ? intervalSym : Math.max(3, Math.min(18, baseSym >= 3 && baseSym <= 18 ? baseSym : root + 2)),
    3,
    24
  );

  const optical = computeOpticalOctaveHsl(f1Hz);
  const { noteLabel, centsOffset } = computeNoteAndCents(f1Hz);
  const snapshot: OmniSpectralResonance = {
    f1Hz,
    f2Hz,
    f3Hz,
    deltaHz,
    sumHz,
    ratio: Number(rawRatio.toFixed(3)),
    intervalLabel,
    noteLabel,
    centsOffset,
    coherence,
    symmetryOrder,
    digitalRoot: root,
    optical,
    hasLiveSignal: liveSignal,
  };
  state.lastSnapshot = snapshot;
  return snapshot;
}

interface PointBucketItem {
  x: number;
  y: number;
  r: number;
}

function resolveSevenBucketStyles(
  p: VisualizerParams,
  res: OmniSpectralResonance,
  sFreq: number,
  time: number
): [string, string, string, string, string, string, string] {
  const mode = p.omniColorMode || 'opticalOctave';
  if (mode === 'monochromePearl') {
    return [
      'hsla(210, 22%, 95%, 0.90)',
      'hsla(215, 28%, 82%, 0.68)',
      'hsla(200, 48%, 86%, 0.80)',
      'hsla(220, 20%, 70%, 0.56)',
      'hsla(0, 0%, 100%, 0.98)',
      'hsla(205, 55%, 88%, 0.42)',
      'hsla(195, 70%, 92%, 0.92)',
    ];
  }
  if (mode === 'visualizerSync') {
    const b = ((p.baseHue || 200) % 360 + 360) % 360;
    const span = clamp(p.hueRange || 140, 30, 260);
    const s = clamp(p.saturation || 88, 38, 100);
    return [
      `hsla(${b}, ${s}%, 72%, 0.90)`,
      `hsla(${(b + span * 0.35) % 360}, ${s}%, 68%, 0.78)`,
      `hsla(${(b + span * 0.7) % 360}, ${s}%, 76%, 0.86)`,
      `hsla(${(b - span * 0.25 + 360) % 360}, ${s}%, 65%, 0.70)`,
      `hsla(${(b + 15) % 360}, 95%, 94%, 0.98)`,
      `hsla(${(b + span * 0.5) % 360}, ${s}%, 64%, 0.38)`,
      `hsla(${(b + span * 0.85) % 360}, 92%, 82%, 0.92)`,
    ];
  }
  if (mode === 'harmonicIntervals') {
    const h1 = (res.digitalRoot * 40 + res.coherence * 30) % 360;
    const h2 = (h1 + (res.ratio - 1) * 145) % 360;
    const hDelta = (res.deltaHz * 3.1 + 175) % 360;
    const hSum = (res.sumHz * 0.45 + 60) % 360;
    return [
      `hsla(${h1}, 90%, 72%, 0.90)`,
      `hsla(${h2}, 86%, 68%, 0.80)`,
      `hsla(${hDelta}, 92%, 75%, 0.88)`,
      `hsla(${hSum}, 84%, 70%, 0.72)`,
      `hsla(${h1}, 95%, 94%, 0.98)`,
      `hsla(${(h1 + 30) % 360}, 88%, 62%, 0.38)`,
      `hsla(${(hDelta + 24) % 360}, 94%, 84%, 0.94)`,
    ];
  }
  if (mode === 'cymaticAurora') {
    const base = (res.optical.hue + Math.sin(time * 0.25) * 18 + sFreq * 32 + 360) % 360;
    const hCyan = (base + 28) % 360;
    const hEmerald = (base + 82) % 360;
    const hViolet = (base + 148) % 360;
    const hGold = (base + 215) % 360;
    return [
      `hsla(${base}, 94%, 74%, 0.92)`,
      `hsla(${hCyan}, 90%, 70%, 0.82)`,
      `hsla(${hGold}, 95%, 76%, 0.88)`,
      `hsla(${hViolet}, 86%, 72%, 0.74)`,
      'hsla(192, 95%, 95%, 0.98)',
      `hsla(${hEmerald}, 88%, 66%, 0.40)`,
      `hsla(${(hGold + 20) % 360}, 95%, 86%, 0.94)`,
    ];
  }
  if (mode === 'starseedHologram') {
    const shift = sFreq * 28 + Math.sin(time * 0.18) * 12;
    return [
      `hsla(${(188 + shift + 360) % 360}, 92%, 72%, 0.90)`,
      `hsla(${(274 + shift + 360) % 360}, 88%, 73%, 0.80)`,
      `hsla(${(38 + shift + 360) % 360}, 94%, 70%, 0.86)`,
      `hsla(${(156 + shift + 360) % 360}, 86%, 68%, 0.72)`,
      'hsla(192, 96%, 95%, 0.98)',
      `hsla(${(218 + shift + 360) % 360}, 88%, 64%, 0.38)`,
      `hsla(${(48 + shift + 360) % 360}, 96%, 84%, 0.92)`,
    ];
  }

  // 'opticalOctave': octavas ópticas reales continuas de f1, f2, Tartini Δf y armónico suma f1+f2
  const opt1 = res.optical;
  const opt2 = computeOpticalOctaveHsl(res.f2Hz);
  const optDelta = computeOpticalOctaveHsl(Math.max(4, res.deltaHz));
  const optSum = computeOpticalOctaveHsl(res.sumHz);
  return [
    `hsla(${opt1.hue}, ${opt1.sat}%, ${opt1.light + 6}%, 0.92)`,
    `hsla(${opt2.hue}, ${opt2.sat}%, ${opt2.light + 4}%, 0.80)`,
    `hsla(${optDelta.hue}, ${optDelta.sat}%, ${optDelta.light + 9}%, 0.88)`,
    `hsla(${optSum.hue}, ${optSum.sat}%, ${optSum.light + 4}%, 0.72)`,
    `hsla(${opt1.hue}, 96%, 95%, 0.98)`,
    `hsla(${(opt1.hue + opt2.hue) * 0.5}, 88%, 64%, 0.38)`,
    `hsla(${optDelta.hue}, 96%, 86%, 0.94)`,
  ];
}

function projectToScreen(
  dx: number,
  dy: number,
  dzLocal: number,
  cx: number,
  cy: number,
  depthProfile: AdaptiveDepthProfile,
  camDist2D: number
): { x: number; y: number; perspScale: number } {
  if (!depthProfile.active) {
    // Proyección de túnel de profundidad 3D centrada incluso en modo 2D sin giroscopio:
    // los bordes exteriores (dzLocal ≈ 0) mantienen escala 1.0 a pantalla completa, mientras que
    // las vueltas internas (dzLocal < 0) se hunden hacia el punto de fuga del fondo con escorzo real.
    const persp2D = clamp(camDist2D / Math.max(80, camDist2D - dzLocal), 0.22, 1.45);
    return {
      x: cx + dx * persp2D,
      y: cy + dy * persp2D,
      perspScale: persp2D,
    };
  }
  const proj = project3DPoint(dx, dy, dzLocal, depthProfile);
  return {
    x: proj.x,
    y: proj.y,
    perspScale: clamp(proj.scale, 0.24, 1.9),
  };
}

/**
 * Renderiza la capa experimental independiente *Campo Holográfico de Frecuencias*
 * basada en la ecuación compleja de OmniFrecuencias:
 *   Z_{n+1} = Z_n · (k · e^{iΨ}),  Ψ = f · (π/180) · m
 * desacoplando el rango radial exponencial del número de puntos para cubrir toda la pantalla
 * desde el corazón estelar (~1 px) hasta las esquinas del viewport, formando galaxias logarítmicas,
 * lattices heterodinos Δf y rosas nodales sintonizadas a las frecuencias escuchadas.
 */
export function renderOmniHolographicField(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  p: VisualizerParams,
  sVol: number,
  sFreq: number,
  time: number,
  depthProfile: AdaptiveDepthProfile,
  spectrumBins: Uint8Array | null,
  sampleRate: number,
  hasLiveAudio: boolean,
  runtimeState: OmniFieldRuntimeState,
  audioBands?: { bass?: number; mid?: number; treble?: number; rawVolume?: number }
): void {
  if (!p.omniFieldEnabled || width <= 0 || height <= 0) return;

  const res = extractOmniSpectralResonance(spectrumBins, sampleRate, hasLiveAudio, p, runtimeState, time);
  const cx = depthProfile.active ? depthProfile.pivotX : width * 0.5;
  const cy = depthProfile.active ? depthProfile.pivotY : height * 0.5;
  const minDim = Math.max(200, Math.min(width, height));
  const diagRadius = Math.hypot(width, height) * 0.63;

  // --- PROFUNDIDAD DE FONDO AUTOMÁTICA Y REACTIVA DEL ESPIRAL HOLOGRÁFICO ---
  const rawBass = clamp(audioBands?.bass ?? 0, 0, 1);
  const rawMid = clamp(audioBands?.mid ?? 0, 0, 1);
  const rawTreble = clamp(audioBands?.treble ?? 0, 0, 1);
  const prevBass = runtimeState.smoothBass ?? 0;
  const bassTransient = Math.max(0, rawBass - prevBass);
  runtimeState.smoothBass = prevBass + (rawBass - prevBass) * 0.11;
  runtimeState.smoothMid = (runtimeState.smoothMid ?? 0) + (rawMid - (runtimeState.smoothMid ?? 0)) * 0.09;
  runtimeState.smoothTreble = (runtimeState.smoothTreble ?? 0) + (rawTreble - (runtimeState.smoothTreble ?? 0)) * 0.10;
  const sBass = runtimeState.smoothBass;
  const sMid = runtimeState.smoothMid;
  const sTreble = runtimeState.smoothTreble;

  const depthSpeed = clamp(p.omniDepthSpeed ?? 0.85, 0.0, 3.0);
  // Acoplar el viaje hacia el fondo con el modo automático principal (zoom * distanceZoom y régimen k) + respiración propia y reactividad sonora
  const mainScale = Math.max(0.000038, (p.zoom || 0.001) * (p.distanceZoom || 1.0));
  const autoScalePlunge = p.autoPilot
    ? clamp(1.0 - Math.log10(mainScale / 0.000038) / 2.15, 0, 1)
    : 0.35;
  const autonomousDepthWave =
    0.5 - 0.5 * Math.cos(time * (0.24 + depthSpeed * 0.14) + res.deltaHz * 0.006);
  const sonicDepthPush = clamp(
    sBass * 0.54 + sVol * 0.36 + bassTransient * 0.45 + (1 - res.coherence) * 0.12,
    0,
    1.15
  );
  const targetDepthPlunge = clamp(
    (p.autoPilot ? autoScalePlunge * 0.42 + autonomousDepthWave * 0.30 : autonomousDepthWave * 0.48) +
      sonicDepthPush * 0.52,
    0.08,
    1.0
  );
  runtimeState.depthPlungeEnv =
    (runtimeState.depthPlungeEnv ?? 0.28) +
    (targetDepthPlunge - (runtimeState.depthPlungeEnv ?? 0.28)) * 0.065;
  const depthPlunge = clamp(runtimeState.depthPlungeEnv, 0.05, 1.0);

  const kBase = clamp(p.omniK ?? 1.0022, 1.0005, 1.012);
  const angleMult = clamp(p.omniAngleMultiplier ?? 1.0, 0.2, 4.0);
  const psi1 = (res.f1Hz * Math.PI / 180) * angleMult;
  const psi2 = (res.f2Hz * Math.PI / 180) * angleMult;
  const psiSum = (res.sumHz * Math.PI / 180) * angleMult;

  const safePsi1 = Math.abs(psi1) > 0.0004 ? psi1 : 0.0004;
  // Normalizar Ψ al rango [-π, π] para calcular stepsPerTurn sin subestimar espirales densas
  const wrappedPsi = Math.atan2(Math.sin(safePsi1), Math.cos(safePsi1));

  // Flujo bidireccional reactivo en el túnel: en graves profundos o régimen contractivo (k < 1),
  // las espirales se sumergen hacia el abismo del fondo; en aperturas armónicas / agudos emergen desde el fondo.
  const inwardPull =
    (p.autoPilot && (p.k || 1) < 1.0 ? -0.55 : 0.35) +
    (sTreble - sBass * 1.15) * 0.85 +
    Math.cos(time * 0.19) * 0.35;
  const signedFlowDir = clamp(inwardPull, -1.15, 1.15);
  const phaseStep =
    depthSpeed *
    (0.0042 + sVol * 0.014 + bassTransient * 0.022 + sMid * 0.008) *
    (Math.abs(signedFlowDir) < 0.14 ? (signedFlowDir >= 0 ? 0.14 : -0.14) : signedFlowDir);
  runtimeState.zoomPhaseAccum = (((runtimeState.zoomPhaseAccum ?? 0) + phaseStep) % 1 + 1) % 1;
  runtimeState.phaseAccum = (runtimeState.phaseAccum + 0.0012 * depthSpeed * (0.7 + sVol * 0.9)) % 1;
  const zoomPhase = runtimeState.zoomPhaseAccum;

  const totalPoints = clamp(Math.round(p.omniPointCount ?? 2800), 400, 6000);
  const symMix = clamp(p.omniSymmetryInfluence ?? 0.62, 0.0, 1.0);
  const geomMode = p.omniGeometryMode || 'autoResonance';
  const symM = res.symmetryOrder;
  const ptBaseRadius = clamp(p.omniPointSize ?? 1.25, 0.35, 3.5);
  const baseOpacity = clamp(p.omniOpacity ?? 0.92, 0.1, 1.0);
  const layerAlpha = clamp(baseOpacity * (0.78 + sVol * 0.22), 0.22, 1.0);

  // Rango radial logarítmico con inmersión reactiva hacia el fondo:
  // rMin se contrae profundamente hacia la singularidad lejana al sumergirse, mientras rMax cubre siempre los bordes del portal
  const kScaleShift = clamp(1.10 - ((kBase - 1.0022) / 0.004) * 0.32 - sVol * 0.08, 0.50, 1.42);
  const deepCoreShrink = 1.0 - depthPlunge * 0.68; // 1.0 -> 0.32 en inmersión máxima al fondo
  const rMin = Math.max(0.85, minDim * 0.0044 * kScaleShift * deepCoreShrink);
  const rMax = Math.max(minDim * 0.74, diagRadius * (1.02 + (1 - depthPlunge) * 0.08 + sTreble * 0.06));

  // Partición de puntos en 3 flujos armónicos: f1 principal, f2 conjugada, corona geométrica Δf / f1+f2
  const n1Count = Math.max(240, Math.round(totalPoints * 0.66));
  const n2Count = Math.max(80, Math.round(totalPoints * 0.22));
  const n3Count = Math.max(48, totalPoints - n1Count - n2Count);

  const k1 = Math.pow(rMax / rMin, 1.0 / Math.max(120, n1Count - 1));
  const k2 = Math.pow((rMax * 0.92) / Math.max(2.4, rMin * 1.3), 1.0 / Math.max(60, n2Count - 1));

  const stepsPerTurn = clamp((2 * Math.PI) / Math.max(0.015, Math.abs(wrappedPsi)), 8, n1Count * 0.18);
  const growthPerTurn = clamp(Math.pow(k1, stepsPerTurn), 1.01, 2.2);
  const continuousScale1 = Math.pow(growthPerTurn, zoomPhase);
  const rotOffset1 = 2 * Math.PI * zoomPhase * Math.sign(wrappedPsi || 1) + time * 0.04;
  const cosRot1 = Math.cos(rotOffset1);
  const sinRot1 = Math.sin(rotOffset1);

  const cosP1 = Math.cos(psi1);
  const sinP1 = Math.sin(psi1);
  const cosP2 = Math.cos(psi2);
  const sinP2 = Math.sin(psi2);

  // 3 planos de profundidad atmosférica (0 = fondo abisal lejano, 1 = túnel medio, 2 = primer plano del portal) x 7 estilos cromáticos
  const bucketStyles = resolveSevenBucketStyles(p, res, sFreq, time);
  const depthBuckets: PointBucketItem[][][] = [
    [[], [], [], [], [], [], []],
    [[], [], [], [], [], [], []],
    [[], [], [], [], [], [], []],
  ];
  const constellationAnchors: { x: number; y: number }[] = [];
  const keepConstellation = Boolean(p.omniShowConstellationLines);

  const worldLimitX = width * 0.86;
  const worldLimitY = height * 0.86;
  const basePortalSpan = depthProfile.active ? Math.max(150, depthProfile.coneDepthPx) : minDim * 0.68;
  const portalSpan = basePortalSpan * (0.82 + depthPlunge * 0.82 + sBass * 0.34);
  const camDist2D = Math.max(260, minDim * (1.28 - depthPlunge * 0.32));
  const clampPortalZ = (zVal: number) => clamp(zVal, -portalSpan * 1.18, 0);

  const pushPoint = (
    dx: number,
    dy: number,
    dzLocal: number,
    rNormHint: number,
    isStarCore: boolean,
    isAntinode: boolean,
    bucketIdx: number,
    sizeBoost: number = 1.0
  ) => {
    if (Math.abs(dx) > worldLimitX || Math.abs(dy) > worldLimitY) return;
    const { x: screenX, y: screenY, perspScale } = projectToScreen(
      dx,
      dy,
      dzLocal,
      cx,
      cy,
      depthProfile,
      camDist2D
    );
    if (screenX < -24 || screenX > width + 24 || screenY < -24 || screenY > height + 24) return;

    // 0 = fondo lejano (-portalSpan), 1 = primer plano en márgenes de pantalla (Z = 0)
    const zNear01 = clamp(1.0 + dzLocal / Math.max(80, portalSpan), 0, 1);
    const tierIdx = isStarCore ? 2 : zNear01 < 0.34 ? 0 : zNear01 < 0.68 ? 1 : 2;

    const radialNorm = clamp(rNormHint, 0.02, 1.3);
    const depthSizeScale = 0.42 + zNear01 * 0.76;
    const radius = clamp(
      ptBaseRadius *
        (0.42 + radialNorm * 0.72) *
        depthSizeScale *
        clamp(perspScale, 0.34, 1.75) *
        (isAntinode ? 1.30 : 1.0) *
        (isStarCore ? 0.95 : 1.0) *
        sizeBoost,
      0.38,
      4.8
    );

    depthBuckets[tierIdx][bucketIdx].push({ x: screenX, y: screenY, r: radius });

    // Halo exterior tenue solo en antinodos principales para efecto fotónico cinematográfico
    if (isAntinode && radialNorm > 0.14 && depthBuckets[tierIdx][5].length < 140) {
      depthBuckets[tierIdx][5].push({ x: screenX, y: screenY, r: radius * 2.35 });
    }

    if (keepConstellation && isAntinode && constellationAnchors.length < 54 && radialNorm > 0.15) {
      constellationAnchors.push({ x: screenX, y: screenY });
    }
  };

  // --- FLUJO 1: GALAXIA LOGARÍTMICA PORTADORA f₁ ---
  let zr1 = rMin * continuousScale1 * (1.0 + sVol * 0.16);
  let zi1 = 0;

  for (let i = 0; i < n1Count; i++) {
    const u = i / Math.max(1, n1Count - 1);
    const zrK = zr1 * k1;
    const ziK = zi1 * k1;
    const nextR = zrK * cosP1 - ziK * sinP1;
    const nextI = zrK * sinP1 + ziK * cosP1;
    zr1 = nextR;
    zi1 = nextI;

    let dx = zr1 * cosRot1 - zi1 * sinRot1;
    let dy = -(zr1 * sinRot1 + zi1 * cosRot1);
    // Perfil de embudo exponencial hacia el fondo reactivo con ondas axiales sonoras en Z
    const baseEdge1 = clamp(1.0 - Math.pow(u, 0.74 + (1 - depthPlunge) * 0.24), 0, 1);
    const axialDepthRipple =
      Math.sin(u * Math.PI * (4 + depthPlunge * 4) - zoomPhase * Math.PI * 2) *
      portalSpan *
      0.065 *
      (0.3 + sVol * 0.9);
    let dzLocal = clampPortalZ(-Math.pow(baseEdge1, 1.18) * portalSpan * 0.98 + axialDepthRipple * baseEdge1);
    let nodalEnergy = 0;

    const dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);

    if (geomMode !== 'holographicGalaxy' && symMix > 0.01) {
      if (geomMode === 'harmonicMandala' || (geomMode === 'autoResonance' && res.coherence >= 0.7)) {
        const wave = Math.sin(symM * ang - time * 0.28) * Math.cos(u * Math.PI * res.ratio * 3.0);
        const mod = 1.0 + wave * 0.22 * symMix * (0.45 + res.coherence * 0.75);
        dx *= mod;
        dy *= mod;
        dzLocal = clampPortalZ(dzLocal + wave * portalSpan * 0.09 * symMix);
        nodalEnergy = Math.abs(wave);
      } else if (geomMode === 'heterodyneLattice' || (geomMode === 'autoResonance' && res.coherence < 0.7)) {
        const beatPhase = (psi1 - psi2) * i * 0.22 + time * 0.34;
        const lattice = Math.cos(beatPhase) * Math.sin(ang * Math.max(3, res.digitalRoot));
        const shift = lattice * (minDim * 0.032 + dist * 0.085) * symMix;
        dx += Math.cos(ang + Math.PI * 0.5) * shift;
        dy += Math.sin(ang + Math.PI * 0.5) * shift;
        dzLocal = clampPortalZ(dzLocal + Math.sin(beatPhase) * portalSpan * 0.09 * symMix);
        nodalEnergy = Math.max(0, Math.cos(beatPhase));
      } else if (geomMode === 'phyllotaxisCymatic') {
        const rn = clamp(dist / (minDim * 0.48), 0.02, 1.35);
        const chiral = Math.sin(symM * ang + i * GOLDEN_ANGLE * 0.015) * Math.sin(rn * Math.PI * res.ratio * 2.4);
        dx += Math.cos(ang) * chiral * dist * 0.22 * symMix;
        dy += Math.sin(ang) * chiral * dist * 0.22 * symMix;
        dzLocal = clampPortalZ(dzLocal + chiral * portalSpan * 0.1 * symMix);
        nodalEnergy = Math.abs(chiral);
      } else if (geomMode === 'roseHarmonic') {
        const petals = Math.cos(symM * ang - time * 0.22);
        const roseMod = 1.0 + petals * 0.28 * symMix;
        dx *= roseMod;
        dy *= roseMod;
        dzLocal = clampPortalZ(dzLocal + petals * portalSpan * 0.1 * symMix);
        nodalEnergy = Math.max(0, petals);
      }
    }

    const rNorm = dist / Math.max(1, minDim * 0.5);
    const isStarCore = i < Math.max(24, n1Count * 0.06) && rNorm < 0.08;
    const isAntinode = nodalEnergy > 0.72 || i % Math.max(7, symM * 3) === 0;
    const bucketIdx = isStarCore ? 4 : nodalEnergy > 0.65 ? 2 : i % 6 === 0 ? 3 : 0;
    pushPoint(dx, dy, dzLocal, rNorm, isStarCore, isAntinode, bucketIdx, 1.0);
  }

  // --- FLUJO 2: ESPIRAL CONJUGADA ARMÓNICA f₂ ---
  const rotOffset2 = -rotOffset1 * 0.78 + (psi2 - psi1) * 1.5;
  const cosRot2 = Math.cos(rotOffset2);
  const sinRot2 = Math.sin(rotOffset2);
  let zr2 = rMin * 1.4 * Math.pow(growthPerTurn, (zoomPhase + 0.5) % 1) * (1.0 + sVol * 0.14);
  let zi2 = 0;

  for (let i = 0; i < n2Count; i++) {
    const u = i / Math.max(1, n2Count - 1);
    const zrK = zr2 * k2;
    const ziK = zi2 * k2;
    const nextR = zrK * cosP2 - ziK * sinP2;
    const nextI = zrK * sinP2 + ziK * cosP2;
    zr2 = nextR;
    zi2 = nextI;

    const dx0 = zr2 * cosRot2 - zi2 * sinRot2;
    const dy0 = -(zr2 * sinRot2 + zi2 * cosRot2);
    const ang = Math.atan2(dy0, dx0);
    const dist = Math.hypot(dx0, dy0);
    const beatMod =
      geomMode === 'holographicGalaxy'
        ? 1.0
        : 1.0 + 0.12 * symMix * Math.cos((psi1 - psi2) * i * 0.3 + ang * Math.max(2, symM - 2));

    const dx = dx0 * beatMod;
    const dy = dy0 * beatMod;
    const edge2 = clamp(1.0 - Math.pow(u, 0.78 + (1 - depthPlunge) * 0.20), 0, 1);
    const dzLocal = clampPortalZ(
      -Math.pow(edge2, 1.15) * portalSpan * 0.88 +
        Math.cos(u * Math.PI * 5 + zoomPhase * Math.PI * 2) * portalSpan * 0.05 * (0.3 + sMid * 0.8)
    );
    const rNorm = dist / Math.max(1, minDim * 0.5);
    const isAntinode = i % Math.max(6, symM * 2) === 0;
    pushPoint(dx, dy, dzLocal, rNorm, false, isAntinode, i % 5 === 0 ? 2 : 1, 0.92);
  }

  // --- FLUJO 3: CONSTELACIÓN DE GEOMETRÍAS EMERGENTES SINTONIZADAS CON VIAJE DE PROFUNDIDAD (Δf y f₁+f₂) ---
  if (geomMode !== 'holographicGalaxy' || symMix > 0.1) {
    const rings = geomMode === 'roseHarmonic' ? 5 : 4;
    const ptsPerRing = Math.max(12, Math.floor(n3Count / rings));
    const ringWeight = geomMode === 'holographicGalaxy' ? symMix * 0.45 : Math.max(0.32, symMix);

    for (let ring = 0; ring < rings; ring++) {
      // Anillos viajando continuamente a lo largo del eje Z hacia/desde el fondo reactivo
      const ringProgress = (((ring + zoomPhase) % rings) + rings) % rings / rings;
      const depthEnv = Math.sin(clamp(ringProgress, 0.04, 0.98) * Math.PI);
      const baseRingR = minDim * (0.045 + Math.pow(ringProgress, 1.18) * 0.50) * (0.94 + sVol * 0.18);
      const twist = (ring % 2 === 0 ? 1 : -1) * time * 0.12 + ring * (psiSum * 0.08);
      const lobing = Math.max(3, ring % 2 === 0 ? symM : res.digitalRoot + 2);

      for (let j = 0; j < ptsPerRing; j++) {
        const theta = (j / ptsPerRing) * Math.PI * 2 + twist;
        const roseAmp = 0.16 * ringWeight * (0.55 + 0.45 * res.coherence);
        const r =
          geomMode === 'phyllotaxisCymatic'
            ? minDim * 0.50 * Math.sqrt((ring * ptsPerRing + j + 1) / (rings * ptsPerRing)) * (0.92 + 0.08 * Math.cos(symM * theta))
            : baseRingR * (1.0 + roseAmp * Math.cos(lobing * theta + time * 0.25));
        const phylloTheta = geomMode === 'phyllotaxisCymatic' ? (ring * ptsPerRing + j) * GOLDEN_ANGLE + time * 0.08 : theta;
        const dx = Math.cos(phylloTheta) * r;
        const dy = Math.sin(phylloTheta) * r;
        const dzLocal = clampPortalZ(
          -Math.pow(1 - ringProgress, 1.15) * portalSpan * 0.94 +
            Math.sin(lobing * theta - time * 0.24) * portalSpan * 0.08 * (0.4 + sBass * 0.8)
        );
        const isVertex = j % Math.max(3, Math.round(ptsPerRing / lobing)) === 0;
        const sizeEnv = (isVertex ? 1.18 : 0.86) * (0.55 + 0.55 * depthEnv);
        pushPoint(dx, dy, dzLocal, r / Math.max(1, minDim * 0.5), false, isVertex, isVertex ? 6 : 3, sizeEnv);
      }
    }
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Horizontes concéntricos y singularidad holográfica proyectados hacia el fondo reactivo del túnel
  const coreScreen = projectToScreen(0, 0, -portalSpan * 0.96, cx, cy, depthProfile, camDist2D);
  const midTunnelScreen = projectToScreen(0, 0, -portalSpan * 0.52, cx, cy, depthProfile, camDist2D);
  const abyssRadius = clamp(minDim * (0.11 + depthPlunge * 0.08 + sBass * 0.05) * midTunnelScreen.perspScale, 18, minDim * 0.28);
  const abyssGrad = ctx.createRadialGradient(
    midTunnelScreen.x,
    midTunnelScreen.y,
    abyssRadius * 0.08,
    coreScreen.x,
    coreScreen.y,
    abyssRadius
  );
  abyssGrad.addColorStop(0, `hsla(${res.optical.hue}, 92%, 72%, ${(0.12 + depthPlunge * 0.10) * layerAlpha})`);
  abyssGrad.addColorStop(0.55, `hsla(${(res.optical.hue + 36) % 360}, 86%, 56%, ${(0.06 + sVol * 0.06) * layerAlpha})`);
  abyssGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = abyssGrad;
  ctx.beginPath();
  ctx.arc(coreScreen.x, coreScreen.y, abyssRadius, 0, Math.PI * 2);
  ctx.fill();

  const coreRadius = clamp(minDim * (0.038 + sVol * 0.028 + (1 - depthPlunge) * 0.014) * coreScreen.perspScale, 7, 50);
  const coreGrad = ctx.createRadialGradient(
    coreScreen.x,
    coreScreen.y,
    0,
    coreScreen.x,
    coreScreen.y,
    coreRadius
  );
  coreGrad.addColorStop(0, `hsla(${res.optical.hue}, 90%, 96%, ${0.48 * layerAlpha})`);
  coreGrad.addColorStop(0.35, `hsla(${res.optical.hue}, 90%, 70%, ${0.16 * layerAlpha})`);
  coreGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(coreScreen.x, coreScreen.y, coreRadius, 0, Math.PI * 2);
  ctx.fill();

  // Dibujo estratificado del fondo abisal (tier 0) -> túnel medio (tier 1) -> primer plano del portal (tier 2)
  const tierAlphas = [0.44, 0.74, 1.0];
  for (let tier = 0; tier < 3; tier++) {
    const tierAlpha = layerAlpha * tierAlphas[tier];
    const tBuckets = depthBuckets[tier];
    for (let b = 0; b < 7; b++) {
      const pts = tBuckets[b];
      if (pts.length === 0) continue;
      ctx.globalAlpha = b === 5 ? tierAlpha * 0.44 : tierAlpha;
      ctx.fillStyle = bucketStyles[b];
      ctx.beginPath();
      for (let kIdx = 0; kIdx < pts.length; kIdx++) {
        const pt = pts[kIdx];
        ctx.moveTo(pt.x + pt.r, pt.y);
        ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  // Filamentos opcionales entre nodos resonantes (conecta armónicos afines según simetría M)
  if (keepConstellation && constellationAnchors.length >= 3) {
    ctx.strokeStyle = bucketStyles[6];
    ctx.globalAlpha = layerAlpha * 0.28;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    const stride = Math.max(2, symM % constellationAnchors.length || 3);
    for (let i = 0; i < constellationAnchors.length; i++) {
      const a = constellationAnchors[i];
      const b = constellationAnchors[(i + stride) % constellationAnchors.length];
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }

  ctx.restore();
}
