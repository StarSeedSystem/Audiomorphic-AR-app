import { crearTiempoComun } from '../lib/estacionVisual';
import React, { useRef, useEffect } from 'react';
import { VisualizerParams, DEFAULT_PARAMS, SacredGeometrySettings, SacredGeometryMode } from '../types';
import { safeFixed } from '../utils/sanitizeParams';
import {
  SpatialMotionState,
  computeAdaptiveDepthProfile,
  drawOn3DPlane,
  project3DPoint,
} from '../lib/spatialDepthEngine';
import { computeLiveHarmonicStrokeModulation } from '../lib/harmonicSpiralStroke';
import { clamp, softLimit } from '../lib/oneEuroFilter';
import {
  drawMetatron,
  drawMerkaba,
  drawPlatonicSolids,
  drawSriYantra,
  drawCymatics,
  drawVectorEquilibrium,
  drawTreeOfLife,
  drawYinYang,
  drawMandala1,
  drawMandala2,
  drawMandala3,
  drawHolographicFractal,
  drawChakras,
  drawOm,
  drawLotus,
  drawDharmaChakra
} from './geometryDrawers';

interface VisualizerCanvasProps {
  params: VisualizerParams;
  liveParamsRef?: React.MutableRefObject<VisualizerParams>;
  /** ms de reproducción de la estación en el reloj común, o null para avanzar cuadro a cuadro. */
  tiempoComun?: () => number | null;
  spatialStateRef?: React.MutableRefObject<SpatialMotionState>;
  getAudioMetrics: (
    sensitivity: number,
    freqRange: number
  ) => { volume: number; frequency: number; bass?: number; mid?: number; treble?: number };
}

// Shortest path interpolation for angles
const lerpAngle = (start: number, end: number, amt: number) => {
  const d = end - start;
  const delta = (((d + 180) % 360) + 360) % 360 - 180;
  return (start + delta * amt + 360) % 360;
};

const getGeometryColor = (
  p: VisualizerParams,
  settings: any,
  baseHue: number,
  sVol: number,
  modeIndex: number,
  activeModesCount: number
) => {
  let hue = baseHue;
  let sat = p.saturation;
  let light = p.sgTheme === 'dark' ? 20 : 80;
  let lineOpacity = settings.lineOpacity;
  let bgOpacity = settings.bgOpacity;
  
  if (p.sgAutoHarmonic) {
    hue = (baseHue + modeIndex * (360 / activeModesCount) + sVol * 90) % 360;
    sat = 70 + sVol * 30;
    light = p.sgTheme === 'dark' ? 10 + sVol * 30 : 90 - sVol * 30;
    lineOpacity = Math.min(1.0, settings.lineOpacity * (0.5 + sVol * 1.5));
    bgOpacity = Math.min(1.0, settings.bgOpacity * (0.5 + sVol * 1.5));
  } else {
    if (settings.colored) {
      hue = settings.customColor;
    } else {
      sat = 0;
      light = p.sgTheme === 'dark' ? 0 : 100;
    }
  }
  
  return { hue, sat, light, lineOpacity, bgOpacity };
};

// --- SACRED GEOMETRY DRAWERS (Metaphysical & Quantum) ---

const drawSeedOfLife = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rotation: number, lineOpacity: number, bgOpacity: number, hue: number, sat: number, light: number, vol: number, thickness: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);
    
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${light}%, ${lineOpacity})`;
    ctx.fillStyle = `hsla(${hue}, ${sat}%, ${light}%, ${bgOpacity})`;
    ctx.lineWidth = (1 + vol * 2) * thickness;

    const circle = (x: number, y: number, rad: number) => {
        ctx.beginPath(); 
        ctx.arc(x, y, Math.max(0, rad), 0, Math.PI*2); 
        ctx.stroke(); 
        if (bgOpacity > 0) ctx.fill();
    };

    // Flower of Life expansion
    circle(0, 0, r); // Center
    for(let i=0; i<6; i++) {
        const a = i * Math.PI / 3;
        circle(Math.cos(a)*r, Math.sin(a)*r, r);
        
        // Outer tier
        const aOuter = a + Math.PI / 6;
        const rOuter = r * Math.sqrt(3);
        circle(Math.cos(aOuter)*rOuter, Math.sin(aOuter)*rOuter, r);
    }
    
    // Bounding circle
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0, r * 3), 0, Math.PI*2);
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${light}%, ${lineOpacity * 0.5})`;
    ctx.stroke();

    ctx.restore();
};

const drawTorus = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rotation: number, lineOpacity: number, bgOpacity: number, hue: number, sat: number, light: number, time: number, vol: number, thickness: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${light}%, ${lineOpacity * 0.8})`;
    ctx.fillStyle = `hsla(${hue}, ${sat}%, ${light}%, ${bgOpacity})`;
    ctx.lineWidth = (0.5 + vol) * thickness;
    
    const rings = 24; // More rings for smoother torus
    const tubeRadius = r * 0.6;
    const mainRadius = r;

    for(let i=0; i<rings; i++) {
        const a = (i / rings) * Math.PI * 2 + time * 0.2;
        const xOffset = Math.cos(a) * mainRadius;
        const yOffset = Math.sin(a) * mainRadius;
        
        // Dynamic ellipse to simulate 3D rotation
        const squeeze = Math.abs(Math.cos(time * 0.5 + i * 0.1));
        
        ctx.beginPath();
        ctx.ellipse(xOffset, yOffset, Math.max(0, tubeRadius), Math.max(0, tubeRadius * (0.2 + squeeze * 0.8)), a + time, 0, Math.PI*2);
        if (bgOpacity > 0) ctx.fill();
        ctx.stroke();
    }
    
    // Core energy line
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0, mainRadius), 0, Math.PI*2);
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, 100%, ${lineOpacity})`;
    ctx.lineWidth = (1 + vol * 2) * thickness;
    ctx.stroke();

    ctx.restore();
};

const drawQuantumCloud = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, time: number, vol: number, lineOpacity: number, bgOpacity: number, hue: number, sat: number, light: number, thickness: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    
    // Probability density (electron cloud)
    const layers = 12;
    for(let i=1; i<=layers; i++) {
        const layerVol = vol * (1 - i/layers);
        const radius = r * (i/layers) * (1 + Math.sin(time * 2 + i) * 0.15 * layerVol);
        ctx.fillStyle = `hsla(${hue}, ${sat}%, ${light}%, ${bgOpacity * 0.8 * (1 - i/layers)})`;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0, radius), 0, Math.PI*2);
        if (bgOpacity > 0) ctx.fill();
    }
    
    // Wave function interference (Euler's formula representation)
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, 100%, ${lineOpacity * 0.9})`;
    ctx.lineWidth = (0.8 + vol * 1.5) * thickness;
    
    const petals = 5 + Math.floor(vol * 3); // Dynamic petals
    
    ctx.beginPath();
    for(let a=0; a<=Math.PI*2.01; a+=0.05) {
        // Complex interference pattern
        const mod1 = Math.sin(a * petals + time * 3);
        const mod2 = Math.cos(a * (petals - 2) - time * 2);
        const mod = 1 + 0.3 * mod1 * mod2 * (1 + vol);
        
        const x = Math.cos(a) * r * mod;
        const y = Math.sin(a) * r * mod;
        if(a===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.closePath();
    ctx.stroke();
    
    // Inner core
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0, r * 0.2 * (1 + vol)), 0, Math.PI*2);
    ctx.fillStyle = `hsla(${hue}, ${sat}%, 100%, ${bgOpacity})`;
    if (bgOpacity > 0) ctx.fill();

    ctx.restore();
};

const drawGoldenSpiral = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rotation: number, lineOpacity: number, bgOpacity: number, hue: number, sat: number, light: number, vol: number, thickness: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);
    
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${light}%, ${lineOpacity})`;
    ctx.fillStyle = `hsla(${hue}, ${sat}%, ${light}%, ${bgOpacity})`;
    ctx.lineWidth = (1.5 + vol * 2) * thickness;
    
    // Draw the spiral
    ctx.beginPath();
    const a = r * 0.02;
    const b = Math.log(1.6180339) / (Math.PI / 2);
    const maxTheta = Math.PI * 8;
    
    for(let theta=0; theta<maxTheta; theta+=0.05) {
        const rad = a * Math.exp(b * theta);
        const x = rad * Math.cos(theta);
        const y = rad * Math.sin(theta);
        if(theta===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.stroke();

    ctx.restore();
};

const dispatchSacredGeometryDrawer = (
  mode: SacredGeometryMode,
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
  lineOpacity: number,
  bgOpacity: number,
  hue: number,
  sat: number,
  light: number,
  time: number,
  volReact: number,
  thickness: number
) => {
  if (mode === 'flowerOfLife') {
    drawSeedOfLife(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, volReact, thickness);
  } else if (mode === 'torus') {
    drawTorus(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, time, volReact, thickness);
  } else if (mode === 'quantumWave') {
    drawQuantumCloud(ctx, cx, cy, radius, time, volReact, lineOpacity, bgOpacity, hue, sat, light, thickness);
  } else if (mode === 'goldenSpiral') {
    drawGoldenSpiral(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, volReact, thickness);
  } else if (mode === 'metatron') {
    drawMetatron(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, volReact, thickness);
  } else if (mode === 'merkaba') {
    drawMerkaba(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, time, volReact, thickness);
  } else if (mode === 'platonicSolids') {
    drawPlatonicSolids(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, time, volReact, thickness);
  } else if (mode === 'sriYantra') {
    drawSriYantra(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, volReact, thickness);
  } else if (mode === 'cymatics') {
    drawCymatics(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, time, volReact, thickness);
  } else if (mode === 'vectorEquilibrium') {
    drawVectorEquilibrium(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, time, volReact, thickness);
  } else if (mode === 'treeOfLife') {
    drawTreeOfLife(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, volReact, thickness);
  } else if (mode === 'yinYang') {
    drawYinYang(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, time, volReact, thickness);
  } else if (mode === 'mandala1') {
    drawMandala1(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, volReact, thickness);
  } else if (mode === 'mandala2') {
    drawMandala2(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, time, volReact, thickness);
  } else if (mode === 'mandala3') {
    drawMandala3(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, time, volReact, thickness);
  } else if (mode === 'holographicFractal') {
    drawHolographicFractal(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, time, volReact, thickness);
  } else if (mode === 'chakras') {
    drawChakras(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, time, volReact, thickness);
  } else if (mode === 'om') {
    drawOm(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, volReact, thickness);
  } else if (mode === 'lotus') {
    drawLotus(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, time, volReact, thickness);
  } else if (mode === 'dharmaChakra') {
    drawDharmaChakra(ctx, cx, cy, radius, rotation, lineOpacity, bgOpacity, hue, sat, light, time, volReact, thickness);
  }
};

const VisualizerCanvas: React.FC<VisualizerCanvasProps> = ({
  params,
  liveParamsRef,
  spatialStateRef,
  getAudioMetrics,
  tiempoComun,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // REFS FOR PERSISTENT LOOP STATE
  const paramsRef = useRef(params);
  const liveParamsRefRef = useRef(liveParamsRef);
  liveParamsRefRef.current = liveParamsRef;
  const spatialStateRefRef = useRef(spatialStateRef);
  spatialStateRefRef.current = spatialStateRef;
  const getMetricsRef = useRef(getAudioMetrics);
  const timeRef = useRef<number>(0);
  const tiempoComunRef = useRef(tiempoComun);
  tiempoComunRef.current = tiempoComun;
  const relojAnimacionRef = useRef(crearTiempoComun());
  const currentHueRef = useRef<number>(params.baseHue);
  
  // Fading modes tracking for autoOffscreenFade
  const fadingSgModesRef = useRef<{ mode: SacredGeometryMode, opacity: number, scale: number }[]>([]);
  const prevSgModesRef = useRef<SacredGeometryMode[]>([]);
  const fadingResonanceModesRef = useRef<{ mode: SacredGeometryMode, opacity: number, scale: number }[]>([]);
  const prevResonanceModesRef = useRef<SacredGeometryMode[]>([]);
  
  // Smoothing refs for organic movement
  const smoothedVolRef = useRef<number>(0);
  const smoothedFreqRef = useRef<number>(0);
  const smoothedBassRef = useRef<number>(0);
  const smoothedMidRef = useRef<number>(0);
  const smoothedTrebleRef = useRef<number>(0);
  // Transición suave entre régimen expansivo (k >= 1) y régimen hacia el fondo (k < 1):
  // antes el cambio era instantáneo y el espiral "desaparecía" y saltaba de tamaño/centro.
  const regimeRef = useRef<{ inward: boolean | null; fade: number }>({ inward: null, fade: 1 });

  // Sync refs with props
  useEffect(() => {
    paramsRef.current = params;
  }, [params]);

  useEffect(() => {
    getMetricsRef.current = getAudioMetrics;
  }, [getAudioMetrics]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    // Resize Observer and orientation listeners to handle window/device rotation
    const updateDimensions = (w?: number, h?: number) => {
      const parent = canvas.parentElement;
      const width = w ?? (parent ? parent.clientWidth : window.innerWidth);
      const height = h ?? (parent ? parent.clientHeight : window.innerHeight);
      if (!(width > 0) || !(height > 0)) return;
      const maxDpr = width < 768 ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const pxW = Math.round(width * dpr);
      const pxH = Math.round(height * dpr);

      // Reasignar canvas.width/height BORRA el lienzo (y la estela del espiral). En móviles la barra
      // del navegador dispara `resize` continuamente aunque el tamaño no cambie: solo redimensionar
      // cuando el tamaño real cambia, para que el espiral no desaparezca y reaparezca.
      if (
        canvas.width === pxW &&
        canvas.height === pxH &&
        (canvas as any).logicalWidth === width &&
        (canvas as any).logicalHeight === height
      ) {
        return;
      }

      canvas.width = pxW;
      canvas.height = pxH;
      
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.scale(dpr, dpr);
      
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      
      (canvas as any).logicalWidth = width;
      (canvas as any).logicalHeight = height;
    };

    const resizeObserver = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      updateDimensions(width, height);
    });

    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    let orientationTimer: ReturnType<typeof setTimeout> | null = null;
    const handleOrientationChange = () => {
      updateDimensions();
      if (orientationTimer) clearTimeout(orientationTimer);
      orientationTimer = setTimeout(() => updateDimensions(), 150);
    };

    window.addEventListener('orientationchange', handleOrientationChange);
    window.addEventListener('resize', handleOrientationChange);
    if (typeof screen !== 'undefined' && screen.orientation) {
      screen.orientation.addEventListener('change', handleOrientationChange);
    }

    let animationFrameId: number;

    const render = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) {
         animationFrameId = requestAnimationFrame(render);
         return;
      }

      // Read latest state from REFS (liveParamsRef allows 60fps updates without React menu re-renders)
      const p = liveParamsRefRef.current?.current ?? paramsRef.current;
      const getMetrics = getMetricsRef.current;
      
      const rawMetrics = getMetrics(p.sensitivity, p.freqRange);
      const { volume, frequency, bass = 0, mid = 0, treble = 0 } = rawMetrics;
      
      // Smooth audio for organic movement + transient detection for corner sharpening
      const restingPulse = 0.005; // Keep it alive even in silence
      const targetVol = Math.max(restingPulse, volume);
      const transientAttack = Math.max(0, volume - smoothedVolRef.current);
      smoothedVolRef.current += (targetVol - smoothedVolRef.current) * 0.05;
      smoothedFreqRef.current += (frequency - smoothedFreqRef.current) * 0.05;
      smoothedBassRef.current += (bass - smoothedBassRef.current) * 0.08;
      smoothedMidRef.current += (mid - smoothedMidRef.current) * 0.07;
      smoothedTrebleRef.current += (treble - smoothedTrebleRef.current) * 0.08;
      const sVol = smoothedVolRef.current;
      const sFreq = smoothedFreqRef.current;
      const sBass = smoothedBassRef.current;
      const sMid = smoothedMidRef.current;
      const sTreble = smoothedTrebleRef.current;
      
      const width = (canvas as any).logicalWidth || canvas.width;
      const height = (canvas as any).logicalHeight || canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      
      // --- AUTO RESONANCE LOGIC ---
      let currentSgSettings = p.sgSettings;
      const hasSpiralModes = p.spiralResonanceModes && p.spiralResonanceModes.length > 0;
      if ((p.autoPilotMode === 'genesis' || p.sacredGeometryEnabled || hasSpiralModes) && p.sgAutoResonance) {
          const t = timeRef.current;
          currentSgSettings = { ...p.sgSettings };
          const modes = Object.keys(DEFAULT_PARAMS.sgSettings) as SacredGeometryMode[];
          
          modes.forEach((mode, i) => {
              const phi = 1.6180339;
              const phase = i * phi * Math.PI;
              
              // Harmonic oscillators (slower, more subtle)
              const slowOsc = Math.sin(t * 0.02 + phase);
              const midOsc = Math.cos(t * 0.05 + phase * phi);
              const fastOsc = Math.sin(t * 0.1 + phase / phi);
              
              // Complexity: Base 3, subtle variation (2 to 4) to prevent lag
              const complexity = Math.max(2, Math.min(4, Math.floor(3 + slowOsc + sVol * 1.5)));
              
              // Scale: Base 0.1, breathes subtly with volume and mid oscillation
              const scale = 0.1 + (sVol * 0.03) + (midOsc * 0.02);
              
              // Opacity: Base 0.5 for lines, 0.1 for bg. 
              // Adjusted by activeCount to prevent white-out, but kept highly visible.
              const activeSpiralModes = p.spiralResonanceModes || [];
              const activeSgModes = p.sacredGeometryEnabled ? (p.sacredGeometryModes || []) : [];
              const uniqueActiveModes = new Set([...activeSpiralModes, ...activeSgModes]);
              const activeCount = Math.max(1, uniqueActiveModes.size);
              const opacityDamping = Math.sqrt(activeCount);
              
              const lineOpacity = (0.4 + sVol * 0.2 + fastOsc * 0.1) / opacityDamping;
              const bgOpacity = (0.08 + sVol * 0.04 + slowOsc * 0.02) / opacityDamping;
              
              // Thickness: Base 0.1, subtle audio reaction
              const thickness = 0.1 + sVol * 0.05 + (sFreq > 0.8 ? 0.05 : 0);
              
              // Flow speed: Base 0.2, gentle drift
              const flowSpeed = 0.2 + slowOsc * 0.05 + midOsc * 0.05;
              
              // Audio reactivity: Base 5.0
              const audioReactivity = 4.0 + sFreq * 2.0;
              
              currentSgSettings[mode] = {
                  ...(DEFAULT_PARAMS.sgSettings[mode] || {}),
                  ...(p.sgSettings[mode] || {}),
                  complexity,
                  connectionSpan: Math.floor(100 + slowOsc * 20),
                  scale: Math.max(0.05, scale),
                  lineOpacity: Math.max(0.1, Math.min(1.0, lineOpacity)),
                  bgOpacity: Math.max(0.0, Math.min(1.0, bgOpacity)),
                  thickness: Math.max(0.05, thickness),
                  flowSpeed,
                  audioReactivity
              } as SacredGeometrySettings;
          });
      }

      // --- GLOBAL MULTIPLIERS ---
      if (p.sgGlobalOpacity !== undefined) {
          const modes = Object.keys(DEFAULT_PARAMS.sgSettings) as SacredGeometryMode[];
          
          if (currentSgSettings === p.sgSettings) {
              currentSgSettings = { ...p.sgSettings };
          }
          
          modes.forEach(mode => {
              const baseSettings = currentSgSettings[mode] || DEFAULT_PARAMS.sgSettings[mode];
              if (!baseSettings) return;
              currentSgSettings[mode] = {
                  ...baseSettings,
                  lineOpacity: Math.max(0.0, Math.min(1.0, baseSettings.lineOpacity * (p.sgGlobalOpacity ?? 1.0))),
                  bgOpacity: Math.max(0.0, Math.min(1.0, baseSettings.bgOpacity * (p.sgGlobalOpacity ?? 1.0))),
                  flowSpeed: baseSettings.flowSpeed * (p.sgGlobalFlowSpeed ?? 1.0),
                  audioReactivity: baseSettings.audioReactivity * (p.sgGlobalAudioReactivity ?? 1.0),
                  viscosity: (baseSettings.viscosity ?? 0.5) * (p.sgGlobalViscosity ?? 1.0)
              };
          });
      }

      // Clear with Trail
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = `rgba(0, 0, 0, ${p.trail})`;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';

      // --- DYNAMIC CALCULATIONS ---
      
      // 1. Center / Background Breathing (Dual Regime: k > 1 outward & k < 1 inward toward deep background)
      const safeK = p.k || 1.0;
      const kDir = safeK < 1.0 ? -1 : 1;
      let dynamicK = safeK + kDir * (sVol * 0.0035);
      if (p.autoPilot) {
        if (dynamicK >= 1.0 && dynamicK < 1.0012) dynamicK = 1.0012;
        else if (dynamicK < 1.0 && dynamicK > 0.9988) dynamicK = 0.9988;
      }

      // 2. Angular Velocity
      const dynamicPsi = (p.psi || 0) + (sFreq * 0.05);

      // 3. Zoom/Scale (permite inmersión profunda hacia el fondo hasta 0.000038 sin colapsar)
      const minDim = Math.min(width, height);
      const safeZoom = p.zoom || 0.001;
      const safeDistZoom = p.distanceZoom || 1.0;
      const effectiveScale = p.autoPilot
        ? Math.max(0.000038, safeZoom * safeDistZoom)
        : Math.max(0.00001, safeZoom * safeDistZoom);
      const responsiveZoom = effectiveScale * minDim;

      // Prepare Math
      const rotReal = Math.cos(dynamicPsi);
      const rotImag = Math.sin(dynamicPsi);

      // Start Point & Dual-Regime Normalization:
      // Si dynamicK < 1.0, la espiral nace en el perímetro exterior y gira cientos de vueltas
      // hundiéndose hacia el punto de fuga profundo en el fondo (sin colapsar a 1px).
      // El régimen se decide por el `k` base (no por `k` modulado con el audio), para que la música
      // no lo haga alternar 60 veces por segundo cuando `k` está cerca de 1.
      const wantsInward = safeK < 0.9998 && responsiveZoom < minDim * 0.14;
      const regime = regimeRef.current;
      if (regime.inward === null) regime.inward = wantsInward;
      if (wantsInward !== regime.inward) {
        regime.fade = Math.max(0, regime.fade - 0.09); // ~180 ms de fundido de salida
        if (regime.fade <= 0.02) regime.inward = wantsInward;
      } else if (regime.fade < 1) {
        regime.fade = Math.min(1, regime.fade + 0.06); // ~280 ms de fundido de entrada
      }
      const isInwardBackgroundSpiral = regime.inward;
      const regimeFade = regime.fade;
      if (wantsInward !== isInwardBackgroundSpiral) {
        // Durante el fundido se mantiene la forma del régimen anterior
        if (isInwardBackgroundSpiral && dynamicK >= 0.9998) dynamicK = 0.9988;
        if (!isInwardBackgroundSpiral && dynamicK < 1.0) dynamicK = 1.0012;
      }
      const depthScaleMod = clamp(Math.pow((safeZoom * safeDistZoom) / 0.001, 0.52), 0.22, 2.45);
      let zReal = 1.0 + (sVol * 0.2);
      let zImag = 0.0;
      let effZ0_r = p.z0_r;
      let effZ0_i = p.z0_i;

      if (isInwardBackgroundSpiral) {
        const outerScreenPx = Math.hypot(width, height) * 0.62 * depthScaleMod;
        const inwardStartMag = outerScreenPx / Math.max(0.02, responsiveZoom);
        zReal = inwardStartMag * (1.0 + sVol * 0.14);
        const denomMag = Math.max(0.03, Math.hypot(1 - dynamicK * rotReal, -dynamicK * rotImag));
        // Punto de fuga anclado al centro de la pantalla: z0 solo lo desplaza ligeramente (máx. ~7%
        // del lado corto). Antes podía alejarlo hasta ~60% y el espiral se iba de su centro.
        const targetShiftWorld =
          (minDim * 0.07 * Math.min(1, depthScaleMod)) / Math.max(0.02, responsiveZoom);
        effZ0_r = softLimit(clamp(p.z0_r || 0, -1.5, 1.5), 1.0) * targetShiftWorld * denomMag;
        effZ0_i = softLimit(clamp(p.z0_i || 0, -1.5, 1.5), 1.0) * targetShiftWorld * denomMag;
      }

      // Update time unconditionally for animations
      // In Genesis mode, time moves slower for calmer, organic flow
      const timeSpeed = p.autoPilotMode === 'genesis' ? p.hueSpeed * 0.2 : p.hueSpeed;
      const posComun = tiempoComunRef.current ? tiempoComunRef.current() : null;
      if (posComun !== null) {
        timeRef.current = relojAnimacionRef.current.en(posComun, timeSpeed);
      } else {
        relojAnimacionRef.current.soltar();
        timeRef.current += timeSpeed;
      }

      // Color Calculation
      let displayBaseHue;
      if (p.harmonicColor || p.autoPilotMode !== 'drift') {
        let targetHue = p.baseHue;
        if (p.harmonicColor) {
           const logFreq = Math.log2(1 + sFreq * 32) / 5; 
           const hueOffset = logFreq * 360 * (p.harmonicSensitivity || 1);
           targetHue = (p.baseHue + hueOffset) % 360;
        }
        // Smooth color transition
        currentHueRef.current = lerpAngle(currentHueRef.current, targetHue, 0.05);
        displayBaseHue = currentHueRef.current;
      } else {
        currentHueRef.current = (p.baseHue + timeRef.current) % 360;
        displayBaseHue = currentHueRef.current;
      }

      const depthProfile = computeAdaptiveDepthProfile(
        p,
        sVol,
        sFreq,
        spatialStateRefRef.current?.current,
        width,
        height
      );

      const spiralPoints: {
        x: number;
        y: number;
        rawX: number;
        rawY: number;
        z: number;
        perspScale: number;
        mag: number;
        angle: number;
      }[] = [];

      // --- OFFSCREEN FADE LOGIC ---
      const currentSgModes = p.sacredGeometryModes || [];
      const currentResonanceModes = p.spiralResonanceModes || [];
      
      if (p.autoOffscreenFade) {
        // SG Modes
        prevSgModesRef.current.forEach(mode => {
          if (!currentSgModes.includes(mode) && !fadingSgModesRef.current.find(f => f.mode === mode)) {
            fadingSgModesRef.current.push({ mode, opacity: 1.0, scale: 1.0 });
          }
        });
        fadingSgModesRef.current = fadingSgModesRef.current.filter(f => {
          f.opacity -= 0.005; // Fade out speed
          f.scale += 0.02; // Expand speed
          return f.opacity > 0;
        });
        
        // Resonance Modes
        prevResonanceModesRef.current.forEach(mode => {
          if (!currentResonanceModes.includes(mode) && !fadingResonanceModesRef.current.find(f => f.mode === mode)) {
            fadingResonanceModesRef.current.push({ mode, opacity: 1.0, scale: 1.0 });
          }
        });
        fadingResonanceModesRef.current = fadingResonanceModesRef.current.filter(f => {
          f.opacity -= 0.005; // Fade out speed
          f.scale += 0.02; // Expand speed
          return f.opacity > 0;
        });
      } else {
        fadingSgModesRef.current = [];
        fadingResonanceModesRef.current = [];
      }
      
      prevSgModesRef.current = currentSgModes;
      prevResonanceModesRef.current = currentResonanceModes;

      const activeSgModes = currentSgModes;
      const allSgModesToDraw = [...activeSgModes.map(m => ({mode: m, opacity: 1.0, scale: 1.0})), ...fadingSgModesRef.current];

      // --- NEW LAYERED VISUALIZATION (BACKGROUND / 3D STRATIFIED TEMPLE PLATES) ---
      if (p.sacredGeometryEnabled && (p.sgDrawMode === 'layers' || p.sgDrawMode === 'both')) {
          allSgModesToDraw.forEach(({mode, opacity: fadeOpacity, scale: fadeScale}, modeIndex) => {
              const settings = currentSgSettings[mode] || DEFAULT_PARAMS.sgSettings[mode];
              if (!settings) return;
              const numLayers = Math.max(1, Math.floor(settings.complexity));
              const baseRadius = Math.min(width, height) * 0.1 * settings.scale * fadeScale;
              const effectiveFlowSpeed = settings.flowSpeed * 0.5 * (1 - settings.viscosity * 0.8);
              const timeOffset = timeRef.current * effectiveFlowSpeed;
              const effectiveReactivity = settings.audioReactivity * (1 - settings.viscosity * 0.5);
              
              for (let i = 0; i < numLayers; i++) {
                  // Calculate layer properties
                  const layerProgress = (i + (timeOffset % 1)) / numLayers; // 0 to 1, moving outward
                  
                  // Exponential expansion for infinite feel
                  const scale = Math.pow(2, layerProgress * 4) * baseRadius;
                  const radius = scale * (1.0 + sVol * effectiveReactivity * 0.5);
                  
                  // Color & Opacity
                  const hueOffset = layerProgress * p.hueRange;
                  const layerHue = (displayBaseHue + hueOffset) % 360;
                  
                  const { hue: finalHue, sat: finalSat, light: finalLight, lineOpacity: baseLineOpacity, bgOpacity: baseBgOpacity } = getGeometryColor(
                    p, settings, layerHue, sVol, modeIndex, allSgModesToDraw.length
                  );
                  
                  // Fade in at center, fade out at edges
                  let alphaMultiplier = Math.sin(layerProgress * Math.PI);
                  alphaMultiplier *= (0.3 + 0.7 * sVol * effectiveReactivity);
                  alphaMultiplier = Math.min(1.0, Math.max(0.0, alphaMultiplier));
                  
                  // Rotation based on depth and time
                  const rotation = timeRef.current * 0.2 * (i % 2 === 0 ? 1 : -1) + layerProgress * Math.PI;

                  if (alphaMultiplier > 0.01) {
                      const modeRotation = rotation + (modeIndex * Math.PI / allSgModesToDraw.length);
                      const modeRadius = radius * (1 - (modeIndex * 0.05));
                      
                      const lineOpacity = baseLineOpacity * alphaMultiplier * fadeOpacity / Math.sqrt(allSgModesToDraw.length);
                      const bgOpacity = baseBgOpacity * alphaMultiplier * fadeOpacity / Math.sqrt(allSgModesToDraw.length);

                      if (depthProfile.active) {
                          // Plano Z 3D real dentro del portal: nace en el fondo (-Z) y avanza hasta el cristal (Z = 0)
                          const modeDepthOffset =
                            (modeIndex - (allSgModesToDraw.length - 1) * 0.5) * 0.08;
                          const prog01 = clamp(layerProgress + (fadeScale - 1.0) * 0.35, 0, 1);
                          const planeZ = clamp(
                            -Math.pow(1 - prog01, 1.25) * depthProfile.layerDepthSpanPx +
                              modeDepthOffset * depthProfile.layerDepthSpanPx * 0.24,
                            -depthProfile.layerDepthSpanPx * 1.15,
                            0
                          );
                          const depthShade = clamp(
                            1.0 + (planeZ / Math.max(1, depthProfile.layerDepthSpanPx)) * 0.42,
                            0.46,
                            1.0
                          );

                          drawOn3DPlane(ctx, cx, cy, planeZ, depthProfile, (perspScale) => {
                            const depthThick = settings.thickness * clamp(perspScale, 0.56, 1.68);
                            dispatchSacredGeometryDrawer(
                              mode,
                              ctx,
                              0,
                              0,
                              modeRadius,
                              modeRotation,
                              Math.min(1, lineOpacity * depthShade),
                              Math.min(1, bgOpacity * depthShade),
                              finalHue,
                              finalSat,
                              finalLight,
                              timeRef.current,
                              sVol * effectiveReactivity,
                              depthThick
                            );
                          });
                      } else {
                          dispatchSacredGeometryDrawer(
                            mode,
                            ctx,
                            cx,
                            cy,
                            modeRadius,
                            modeRotation,
                            lineOpacity,
                            bgOpacity,
                            finalHue,
                            finalSat,
                            finalLight,
                            timeRef.current,
                            sVol * effectiveReactivity,
                            settings.thickness
                          );
                      }
                  }
              }
          });
      }

      // FRACTAL LOOP (The Spiral Equation: Zn+1 = Zn * (k * e^iψ))
      const rawSpiralVertices: {
        rawX: number;
        rawY: number;
        dist2D: number;
        zPerturb: number;
        mag: number;
        angle: number;
      }[] = [];

      const activeSpiralModes = p.spiralResonanceModes || [];
      const allResonanceModesToDraw = [
        ...activeSpiralModes.map(m => ({ mode: m, opacity: 1.0, scale: 1.0 })),
        ...fadingResonanceModesRef.current,
      ];
      const worldGuardMultiplier = depthProfile.active ? 2.85 : 2.0;
      // Límite igual en X e Y (lado largo): en vertical el límite por ancho cortaba el espiral
      // hacia el fondo en su primer punto y la animación desaparecía (solo se veía bien en Mac).
      const worldGuardPx = Math.max(width, height) * worldGuardMultiplier;

      const startRawX = cx + zReal * responsiveZoom;
      const startRawY = cy - zImag * responsiveZoom;
      rawSpiralVertices.push({
        rawX: startRawX,
        rawY: startRawY,
        dist2D: Math.hypot(startRawX - cx, startRawY - cy),
        zPerturb: 0,
        mag: Math.hypot(zReal, zImag),
        angle: Math.atan2(zImag, zReal),
      });

      let maxDist2D = Math.max(1, rawSpiralVertices[0].dist2D);

      for (let n = 0; n < p.iter; n++) {
        // Scale
        const zrK = zReal * dynamicK;
        const ziK = zImag * dynamicK;

        // Rotate
        let nextReal = (zrK * rotReal - ziK * rotImag);
        let nextImag = (zrK * rotImag + ziK * rotReal);

        // Translate (Z0 - curva el eje del túnel hacia el punto de fuga en el fondo)
        nextReal += effZ0_r;
        nextImag += effZ0_i;

        zReal = nextReal;
        zImag = nextImag;

        let px = cx + zReal * responsiveZoom;
        let py = cy - zImag * responsiveZoom;
        let zPerturb = 0;

        // --- SAFEGUARD: Prevent huge coordinates or NaN crashing the 2D Canvas renderer ---
        if (!Number.isFinite(px) || !Number.isFinite(py)) {
          break;
        }
        if (Math.abs(px - cx) > worldGuardPx || Math.abs(py - cy) > worldGuardPx) {
          // Espiral hacia el fondo: nace fuera de pantalla y entra; se saltan los puntos lejanos.
          if (isInwardBackgroundSpiral) continue;
          break;
        }

        // --- METAPHYSICAL PERTURBATION (Estrictamente proporcional al sonido real; 0 distorsión en reposo) ---
        const audioWaveSignal = Math.max(0, sVol - 0.012);
        if (allResonanceModesToDraw.length > 0 && audioWaveSignal > 0.001) {
          const viewportScale = clamp(minDim / 860, 0.55, 1.45);
          const distFromCenter = Math.hypot(px - cx, py - cy);
          const radialEnv = clamp(distFromCenter / Math.max(120, minDim * 0.34), 0.14, 1.35);
          let totalOffsetX = 0;
          let totalOffsetY = 0;
          let totalOffsetZ = 0;

          allResonanceModesToDraw.forEach(({ mode, opacity: fadeOpacity, scale: fadeScale }) => {
            const settings = currentSgSettings[mode] || p.sgSettings[mode] || DEFAULT_PARAMS.sgSettings[mode];
            if (!settings) return;
            const react = settings.audioReactivity * fadeOpacity * fadeScale;
            const waveDrive =
              audioWaveSignal *
              clamp(react, 0.25, 12.0) *
              0.30 *
              viewportScale *
              radialEnv;
            const flow = settings.flowSpeed ?? 0.2;
            const t = timeRef.current * (0.18 + Math.min(2.8, Math.abs(flow)) * 0.32) * (flow < 0 ? -1 : 1);
            const angle = Math.atan2(py - cy, px - cx);
            const dist = distFromCenter;

            if (mode === 'goldenSpiral') {
              const offset = Math.sin(angle * 1.6180339 - t) * 10 * waveDrive;
              totalOffsetX += Math.cos(angle) * offset;
              totalOffsetY += Math.sin(angle) * offset;
              totalOffsetZ += Math.cos(angle * 2 + t) * offset * 1.4;
            } else if (mode === 'quantumWave') {
              const wave = Math.sin(n * 0.1 - t) * Math.cos(n * 0.05 + t);
              totalOffsetX += wave * 15 * waveDrive;
              totalOffsetY -= wave * 15 * waveDrive;
              totalOffsetZ += Math.sin(n * 0.07 + t) * 18 * waveDrive;
            } else if (mode === 'flowerOfLife') {
              const hex = Math.cos(angle * 6 + t) * 12 * waveDrive;
              totalOffsetX += Math.cos(angle) * hex;
              totalOffsetY += Math.sin(angle) * hex;
              totalOffsetZ += Math.sin(angle * 3 - t) * hex * 1.3;
            } else if (mode === 'torus') {
              const fold = Math.sin(dist * 0.01 - t * 2) * 10 * waveDrive;
              totalOffsetX += Math.cos(angle) * fold;
              totalOffsetY += Math.sin(angle) * fold;
              totalOffsetZ += Math.cos(dist * 0.012 - t * 2) * 16 * waveDrive;
            } else if (mode === 'metatron') {
              const hex = Math.cos(angle * 6 - t * 0.85) * 15 * waveDrive;
              totalOffsetX += Math.cos(angle) * hex;
              totalOffsetY += Math.sin(angle) * hex;
              totalOffsetZ += Math.cos(angle * 6 + t) * 14 * waveDrive;
            } else if (mode === 'merkaba') {
              const tri1 = Math.sin(angle * 3 + t) * 10 * waveDrive;
              const tri2 = Math.sin(angle * 3 - t + Math.PI) * 10 * waveDrive;
              totalOffsetX += Math.cos(angle) * (tri1 + tri2);
              totalOffsetY += Math.sin(angle) * (tri1 + tri2);
              totalOffsetZ += (tri1 - tri2) * 1.2;
            } else if (mode === 'platonicSolids') {
              const poly = Math.cos(angle * 5 + t * 2) * 12 * waveDrive;
              totalOffsetX += Math.cos(angle) * poly;
              totalOffsetY += Math.sin(angle) * poly;
              totalOffsetZ += Math.sin(angle * 5 - t) * 14 * waveDrive;
            } else if (mode === 'sriYantra') {
              const triangles = Math.sin(angle * 9 + t * 0.9) * Math.cos(dist * 0.04 - t * 0.6) * 15 * waveDrive;
              totalOffsetX += Math.cos(angle) * triangles;
              totalOffsetY += Math.sin(angle) * triangles;
              totalOffsetZ += triangles * 1.1;
            } else if (mode === 'cymatics') {
              const nodes = 6 + Math.floor(sVol * 6) * 2;
              const wave = Math.sin(nodes * angle + t) * Math.cos(dist * 0.02 - t) * 20 * waveDrive;
              totalOffsetX += Math.cos(angle) * wave;
              totalOffsetY += Math.sin(angle) * wave;
              totalOffsetZ += wave * 1.25;
            } else if (mode === 'vectorEquilibrium') {
              const jitter = Math.sin(t * 3.2) * Math.cos(angle * 12 - t) * 10 * waveDrive;
              totalOffsetX += Math.cos(angle) * jitter;
              totalOffsetY += Math.sin(angle) * jitter;
              totalOffsetZ += jitter * 1.15;
            } else if (mode === 'treeOfLife') {
              const nodes = Math.sin(dist * 0.06 - t * 1.2) * Math.cos(dist * 0.03 + t * 0.5) * 12 * waveDrive;
              totalOffsetY += nodes;
              totalOffsetZ += nodes * 1.2;
            } else if (mode === 'yinYang') {
              const swirl = Math.sin(angle + t) * 15 * waveDrive;
              totalOffsetX += Math.cos(angle + Math.PI / 2) * swirl;
              totalOffsetY += Math.sin(angle + Math.PI / 2) * swirl;
              totalOffsetZ += Math.cos(angle + t) * 15 * waveDrive;
            } else if (mode === 'mandala1' || mode === 'mandala2' || mode === 'mandala3') {
              const petals = Math.cos(angle * 8 + t) * 12 * waveDrive;
              totalOffsetX += Math.cos(angle) * petals;
              totalOffsetY += Math.sin(angle) * petals;
              totalOffsetZ += Math.sin(angle * 8 - t) * 12 * waveDrive;
            } else if (mode === 'holographicFractal') {
              const frac = Math.sin(angle * 6 - t * 0.7) * Math.cos(dist * 0.06 + t) * 15 * waveDrive;
              totalOffsetX += Math.cos(angle) * frac;
              totalOffsetY += Math.sin(angle) * frac;
              totalOffsetZ += frac * 1.35;
            } else if (mode === 'chakras') {
              const pulse = Math.sin(dist * 0.05 - t * 3) * 10 * waveDrive;
              totalOffsetY -= pulse;
              totalOffsetZ += pulse * 1.3;
            } else if (mode === 'om') {
              const vibration = Math.sin(dist * 0.02 - t * 4) * Math.cos(angle * 3 + t * 0.6) * 15 * waveDrive;
              totalOffsetX += Math.cos(angle) * vibration;
              totalOffsetY += Math.sin(angle) * vibration;
              totalOffsetZ += vibration * 1.2;
            } else if (mode === 'lotus') {
              const open = Math.sin(angle * 8 - t * 0.5) * (0.45 + 0.55 * Math.abs(Math.sin(t))) * 15 * waveDrive;
              totalOffsetX += Math.cos(angle) * open;
              totalOffsetY += Math.sin(angle) * open;
              totalOffsetZ += open * 1.25;
            } else if (mode === 'dharmaChakra') {
              const wheel = Math.cos(angle * 8 + t * 2) * 12 * waveDrive;
              totalOffsetX += Math.cos(angle) * wheel;
              totalOffsetY += Math.sin(angle) * wheel;
              totalOffsetZ += wheel * 1.15;
            }
          });

          const normDiv = Math.sqrt(allResonanceModesToDraw.length);
          let dxWave = totalOffsetX / normDiv;
          let dyWave = totalOffsetY / normDiv;
          const waveMag = Math.hypot(dxWave, dyWave);
          const maxWavePx = minDim * 0.28;
          if (waveMag > maxWavePx) {
            const softScale = (maxWavePx * Math.tanh(waveMag / maxWavePx)) / waveMag;
            dxWave *= softScale;
            dyWave *= softScale;
          }
          px += dxWave;
          py += dyWave;
          zPerturb = clamp((totalOffsetZ / normDiv) * 1.45, -minDim * 0.26, minDim * 0.26);
        }

        const d2d = Math.hypot(px - cx, py - cy);
        if (d2d > maxDist2D) maxDist2D = d2d;

        rawSpiralVertices.push({
          rawX: px,
          rawY: py,
          dist2D: d2d,
          zPerturb,
          mag: Math.hypot(zReal, zImag),
          angle: Math.atan2(zImag, zReal),
        });
      }

      // Stroke Colors & Gradient Preparation
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      const intensity = Math.min(sVol * 60, 40);
      const secHue = (displayBaseHue + p.hueRange) % 360;
      const brightnessBoost = p.geometryData?.regime === 'reciprocal' ? 30 : 0;

      let baseLightness = p.brightness;
      if (p.sgAutoHarmonic) {
        baseLightness = p.sgTheme === 'dark' ? 20 : 80;
      }

      const col1Lightness = p.sgTheme === 'dark'
        ? Math.max(0, baseLightness - intensity - brightnessBoost)
        : Math.min(100, baseLightness + intensity + brightnessBoost);

      const col2Lightness = p.sgTheme === 'dark'
        ? Math.min(100, baseLightness + 20 - intensity)
        : Math.max(0, baseLightness - 20 + intensity);

      const col1 = `hsl(${displayBaseHue}, ${p.saturation}%, ${col1Lightness}%)`;
      const col2 = `hsl(${secHue}, ${p.saturation}%, ${col2Lightness}%)`;

      gradient.addColorStop(0, col1);
      gradient.addColorStop(1, col2);

      const baseLineWidth = (p.spiralThickness || 1.0) + (sVol * 2);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      if (p.brightness > 30) {
        ctx.shadowBlur = sVol * 15;
        ctx.shadowColor = col1;
      }

      const totalVerts = rawSpiralVertices.length;
      const needSpiralNodes = p.sacredGeometryEnabled || activeSpiralModes.length > 0;
      const strokeMod = computeLiveHarmonicStrokeModulation(p, sVol, sFreq, timeRef.current, {
        bass: sBass,
        mid: sMid,
        treble: sTreble,
        transientAttack,
      });
      const logMax = Math.max(0.5, Math.log1p(maxDist2D));

      // Arquitectura sutil de entrada de portal 3D anclada a los 4 márgenes de la pantalla (Z = 0)
      if (depthProfile.active) {
        const tiltMag = Math.min(1.2, Math.hypot(depthProfile.viewXNorm, depthProfile.viewYNorm));
        const portalLineAlpha = clamp(0.042 + tiltMag * 0.068 + sVol * 0.025, 0.035, 0.14);
        const cornerX0 = 0 - depthProfile.pivotX;
        const cornerX1 = width - depthProfile.pivotX;
        const cornerY0 = 0 - depthProfile.pivotY;
        const cornerY1 = height - depthProfile.pivotY;
        const portalDeepZ = -depthProfile.coneDepthPx * 0.94;
        const dTL = project3DPoint(cornerX0, cornerY0, portalDeepZ, depthProfile);
        const dTR = project3DPoint(cornerX1, cornerY0, portalDeepZ, depthProfile);
        const dBR = project3DPoint(cornerX1, cornerY1, portalDeepZ, depthProfile);
        const dBL = project3DPoint(cornerX0, cornerY1, portalDeepZ, depthProfile);

        ctx.save();
        ctx.shadowBlur = 0;
        ctx.lineWidth = 1.0;

        // 4 aristas de fuga desde las esquinas exactas del margen de pantalla hacia el fondo
        ctx.strokeStyle = `hsla(${displayBaseHue}, 75%, 72%, ${portalLineAlpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(dTL.x, dTL.y);
        ctx.moveTo(width, 0); ctx.lineTo(dTR.x, dTR.y);
        ctx.moveTo(width, height); ctx.lineTo(dBR.x, dBR.y);
        ctx.moveTo(0, height); ctx.lineTo(dBL.x, dBL.y);
        ctx.stroke();

        // Anillos rectangulares de profundidad decreciente desde el borde de pantalla
        const portalDepthFracs = [0.20, 0.45, 0.72, 0.94];
        for (let pf = 0; pf < portalDepthFracs.length; pf++) {
          const frac = portalDepthFracs[pf];
          const zRing = -depthProfile.coneDepthPx * frac;
          const rTL = project3DPoint(cornerX0, cornerY0, zRing, depthProfile);
          const rTR = project3DPoint(cornerX1, cornerY0, zRing, depthProfile);
          const rBR = project3DPoint(cornerX1, cornerY1, zRing, depthProfile);
          const rBL = project3DPoint(cornerX0, cornerY1, zRing, depthProfile);
          const ringAlpha = portalLineAlpha * (1.0 - frac * 0.58);
          ctx.strokeStyle = `hsla(${(displayBaseHue + frac * 35) % 360}, 78%, 74%, ${ringAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(rTL.x, rTL.y);
          ctx.lineTo(rTR.x, rTR.y);
          ctx.lineTo(rBR.x, rBR.y);
          ctx.lineTo(rBL.x, rBL.y);
          ctx.closePath();
          ctx.stroke();
        }
        ctx.restore();
      }

      if (totalVerts > 1) {
        ctx.globalAlpha = regimeFade;
        const screenVerts: { x: number; y: number; scale: number; rNorm: number; zRot: number; zNorm: number }[] = new Array(totalVerts);
        const coneSpanDenom = Math.max(80, depthProfile.coneDepthPx);

        for (let i = 0; i < totalVerts; i++) {
          const v = rawSpiralVertices[i];
          const u = i / Math.max(1, totalVerts - 1);
          const rNorm = Math.log1p(v.dist2D) / logMax;

          if (!depthProfile.active) {
            screenVerts[i] = { x: v.rawX, y: v.rawY, scale: 1.0, rNorm, zRot: 0, zNorm: 1.0 };
            if (needSpiralNodes && i > 0) {
              spiralPoints.push({
                x: v.rawX,
                y: v.rawY,
                rawX: v.rawX,
                rawY: v.rawY,
                z: 0,
                perspScale: 1.0,
                mag: v.mag,
                angle: v.angle,
              });
            }
          } else {
            // Embudo portal 3D anclado en Z = 0 en los márgenes y hundido hacia -coneDepthPx en el núcleo
            const edgeNorm = clamp(
              Math.max(
                Math.abs(v.rawX - cx) / Math.max(1, depthProfile.halfW),
                Math.abs(v.rawY - cy) / Math.max(1, depthProfile.halfH)
              ),
              0,
              1.04
            );
            const funnelProgress = clamp(edgeNorm * 0.6 + rNorm * 0.4, 0, 1);
            const rimT = clamp((funnelProgress - 0.78) / 0.22, 0, 1);
            const rimAtten = 1.0 - rimT * rimT * (3 - 2 * rimT);
            const funnelZ = -Math.pow(1.0 - funnelProgress, 1.42) * depthProfile.coneDepthPx;
            const helixWave =
              Math.sin(u * Math.PI * 2 * depthProfile.helicalWaveFreq + timeRef.current * 0.08) *
              depthProfile.helicalWaveAmpPx *
              (0.22 + 0.78 * rNorm);
            const pointZ = Math.min(0, funnelZ + (helixWave + v.zPerturb) * rimAtten);

            const proj = project3DPoint(
              v.rawX - depthProfile.pivotX,
              v.rawY - depthProfile.pivotY,
              pointZ,
              depthProfile
            );
            const zNorm = clamp(1.0 + proj.zRot / coneSpanDenom, 0, 1);
            screenVerts[i] = { x: proj.x, y: proj.y, scale: proj.scale, rNorm, zRot: proj.zRot, zNorm };

            if (needSpiralNodes && i > 0) {
              spiralPoints.push({
                x: proj.x,
                y: proj.y,
                rawX: v.rawX,
                rawY: v.rawY,
                z: pointZ,
                perspScale: proj.scale,
                mag: v.mag,
                angle: v.angle,
              });
            }
          }
        }

        if (strokeMod.renderMode === 'dots') {
          // --- MODO PUNTOS ARMÓNICOS CREATIVOS (Patrones Matemáticos, Formas, Relieve Radial y Matices) ---
          const numColorBuckets = 4;
          const numDepthBands = depthProfile.active ? 6 : 2;
          const dotBuckets: { x: number; y: number; r: number }[][][] = Array.from(
            { length: numColorBuckets },
            () => Array.from({ length: numDepthBands }, () => [])
          );

          const shiftDeg = strokeMod.harmonicColorShift;
          const dotHues = [
            displayBaseHue,
            (displayBaseHue + shiftDeg * 0.55) % 360,
            (displayBaseHue + shiftDeg) % 360,
            (displayBaseHue - shiftDeg * 0.42 + 360) % 360,
          ];
          const dotLightness = [
            clamp(col1Lightness + 6, 18, 92),
            clamp((col1Lightness + col2Lightness) * 0.5 + 8, 20, 94),
            clamp(col2Lightness + 12, 24, 96),
            clamp(col1Lightness + 18, 26, 98),
          ];
          const taper = strokeMod.radialTaper;
          const depthDenom = Math.max(80, depthProfile.coneDepthPx * 0.65);

          let carryDist = 0;
          let dotCounter = 0;

          for (let i = 1; i < totalVerts; i++) {
            const p0 = screenVerts[i - 1];
            const p1 = screenVerts[i];
            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const segLen = Math.hypot(dx, dy);
            if (segLen < 0.001 || segLen > Math.max(width, height) * 1.5) continue;

            const midRNorm = (p0.rNorm + p1.rNorm) * 0.5;
            const midScale = clamp((p0.scale + p1.scale) * 0.5, 0.52, 1.9);
            const radialGapScale = clamp((1 - taper * 0.35) + taper * (0.28 + 0.96 * midRNorm), 0.25, 2.2);

            let patternGapMult = 1.0;
            if (strokeMod.dotPattern === 'harmonicClusters') {
              const phrasePos = dotCounter % Math.max(2, strokeMod.cymaticNodes);
              patternGapMult = phrasePos === 0 ? 1.55 : 0.72;
            } else if (strokeMod.dotPattern === 'golden') {
              patternGapMult = 0.85 + 0.38 * (0.5 + 0.5 * Math.cos(dotCounter * 2.399963));
            } else if (strokeMod.dotPattern === 'chordConstellation') {
              patternGapMult = dotCounter % strokeMod.cymaticNodes === 0 ? 1.35 : 0.82;
            }

            const stepPx = Math.max(
              2.2,
              (3.8 + baseLineWidth * 2.6) *
                radialGapScale *
                midScale *
                strokeMod.effectiveGap *
                patternGapMult
            );

            let cursor = carryDist > 0 ? Math.max(0, stepPx - carryDist) : 0;
            if (cursor > segLen) {
              carryDist += segLen;
              continue;
            }

            while (cursor <= segLen) {
              const t = cursor / segLen;
              const px = p0.x + dx * t;
              const py = p0.y + dy * t;
              const locR = p0.rNorm + (p1.rNorm - p0.rNorm) * t;
              const locS = clamp(p0.scale + (p1.scale - p0.scale) * t, 0.52, 1.9);
              const locZ = p0.zRot + (p1.zRot - p0.zRot) * t;

              let patternSizeMult = 1.0;
              let colorIdx = 0;

              if (strokeMod.dotPattern === 'harmonicClusters') {
                const mod = dotCounter % Math.max(2, strokeMod.cymaticNodes);
                const crest = 1.0 - mod / Math.max(2, strokeMod.cymaticNodes);
                patternSizeMult = mod === 0 ? 1.48 : 0.68 + crest * 0.42;
                colorIdx = mod === 0 ? 2 : mod % 2 === 1 ? 0 : 1;
              } else if (strokeMod.dotPattern === 'golden') {
                const phiWave = 0.5 + 0.5 * Math.cos(dotCounter * 2.399963 - strokeMod.phaseOffset * 0.6);
                patternSizeMult = 0.68 + phiWave * 0.72;
                colorIdx = phiWave > 0.72 ? 2 : phiWave > 0.42 ? 1 : 0;
              } else if (strokeMod.dotPattern === 'chordConstellation') {
                const isPrincipal = dotCounter % Math.max(2, strokeMod.cymaticNodes) === 0;
                const twinkle = 0.92 + 0.22 * Math.sin(dotCounter * 1.7 + strokeMod.phaseOffset * 1.5);
                patternSizeMult = (isPrincipal ? 1.65 : 0.66) * twinkle;
                colorIdx = isPrincipal ? 3 : (dotCounter % 3);
              } else if (strokeMod.dotPattern === 'cymaticPulse') {
                const wave = Math.abs(Math.sin(dotCounter * (Math.PI / (strokeMod.cymaticNodes * 1.5)) - strokeMod.phaseOffset));
                patternSizeMult = 0.58 + wave * 0.85;
                colorIdx = wave > 0.75 ? 2 : wave > 0.4 ? 1 : 3;
              } else {
                colorIdx = shiftDeg > 4 ? Math.floor((locR * 3.99)) % numColorBuckets : 0;
              }

              const harmonicWave = p.spiralHarmonicProportions
                ? 1.0 + 0.14 * Math.sin(dotCounter * (Math.PI / strokeMod.cymaticNodes) - strokeMod.phaseOffset)
                : 1.0;

              const radialSizeScale = clamp((1 - taper * 0.35) + taper * (0.34 + 0.94 * locR), 0.25, 2.2);
              const dotRadius = Math.max(
                0.55,
                (0.75 + baseLineWidth * 0.68) *
                  strokeMod.effectiveSize *
                  radialSizeScale *
                  locS *
                  harmonicWave *
                  patternSizeMult
              );

              const zNorm = depthProfile.active ? clamp(1.0 + locZ / Math.max(80, depthProfile.coneDepthPx), 0, 0.999) : (i / totalVerts) * 0.999;
              const bandIdx = Math.min(numDepthBands - 1, Math.max(0, Math.floor(zNorm * numDepthBands)));
              dotBuckets[colorIdx][bandIdx].push({ x: px, y: py, r: dotRadius });
              dotCounter++;
              cursor += stepPx;
            }
            carryDist = segLen - (cursor - stepPx);
          }

          for (let cIdx = 0; cIdx < numColorBuckets; cIdx++) {
            const fillCss =
              shiftDeg <= 2 && cIdx === 0
                ? gradient
                : `hsl(${dotHues[cIdx]}, ${p.saturation}%, ${dotLightness[cIdx]}%)`;
            ctx.fillStyle = fillCss;
            ctx.strokeStyle = fillCss;

            for (let b = 0; b < numDepthBands; b++) {
              const bucket = dotBuckets[cIdx][b];
              if (bucket.length === 0) continue;
              ctx.globalAlpha = (depthProfile.active
                ? clamp(0.56 + ((b + 0.5) / numDepthBands) * 0.44, 0.52, 1.0)
                : 1.0) * regimeFade;

              if (strokeMod.dotShape === 'ring') {
                ctx.lineWidth = Math.max(0.8, 0.8 + baseLineWidth * 0.32);
                ctx.beginPath();
                for (let k = 0; k < bucket.length; k++) {
                  const d = bucket[k];
                  ctx.moveTo(d.x + d.r, d.y);
                  ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
                }
                ctx.stroke();
              } else {
                ctx.beginPath();
                for (let k = 0; k < bucket.length; k++) {
                  const d = bucket[k];
                  if (strokeMod.dotShape === 'diamond') {
                    const dr = d.r * 1.25;
                    ctx.moveTo(d.x, d.y - dr);
                    ctx.lineTo(d.x + dr, d.y);
                    ctx.lineTo(d.x, d.y + dr);
                    ctx.lineTo(d.x - dr, d.y);
                    ctx.closePath();
                  } else if (strokeMod.dotShape === 'star') {
                    const outer = d.r * 1.55;
                    const inner = d.r * 0.46;
                    ctx.moveTo(d.x, d.y - outer);
                    ctx.lineTo(d.x + inner, d.y - inner);
                    ctx.lineTo(d.x + outer, d.y);
                    ctx.lineTo(d.x + inner, d.y + inner);
                    ctx.lineTo(d.x, d.y + outer);
                    ctx.lineTo(d.x - inner, d.y + inner);
                    ctx.lineTo(d.x - outer, d.y);
                    ctx.lineTo(d.x - inner, d.y - inner);
                    ctx.closePath();
                  } else {
                    ctx.moveTo(d.x + d.r, d.y);
                    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
                  }
                }
                ctx.fill();
              }
            }
          }
          ctx.globalAlpha = regimeFade;
        } else if (strokeMod.renderMode === 'dashed') {
          // --- MODO LÍNEAS SEPARADAS ARMÓNICAS (Solo Manual: Longitud, Separación y Progresión Radial) ---
          const numBands = depthProfile.active
            ? Math.min(18, Math.max(2, Math.floor(totalVerts / 12)))
            : 4;
          const dashPaths: { x0: number; y0: number; x1: number; y1: number; scale: number; zRot: number }[][] =
            Array.from({ length: numBands }, () => []);

          let isDrawingOn = true;
          let phaseRemaining = 0;

          for (let i = 1; i < totalVerts; i++) {
            const p0 = screenVerts[i - 1];
            const p1 = screenVerts[i];
            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const segLen = Math.hypot(dx, dy);
            if (segLen < 0.001 || segLen > Math.max(width, height) * 1.5) continue;

            const midRNorm = (p0.rNorm + p1.rNorm) * 0.5;
            const midScale = clamp((p0.scale + p1.scale) * 0.5, 0.52, 1.9);
            const midZRot = (p0.zRot + p1.zRot) * 0.5;
            const radialDashScale = clamp((1 - strokeMod.radialTaper * 0.35) + strokeMod.radialTaper * (0.34 + 0.94 * midRNorm), 0.25, 2.2);
            const onTargetLen = Math.max(
              2.4,
              (7.5 + baseLineWidth * 3.2) *
                radialDashScale *
                midScale *
                strokeMod.effectiveSize
            );
            const offTargetLen = Math.max(
              1.8,
              (5.5 + baseLineWidth * 2.5) *
                radialDashScale *
                midScale *
                strokeMod.effectiveGap
            );

            if (i === 1) {
              // Fase inicial continua sin parpadeos bruscos
              const cycle = onTargetLen + offTargetLen;
              const phaseShift = ((strokeMod.phaseOffset * 6) % cycle + cycle) % cycle;
              if (phaseShift < onTargetLen) {
                isDrawingOn = true;
                phaseRemaining = onTargetLen - phaseShift;
              } else {
                isDrawingOn = false;
                phaseRemaining = cycle - phaseShift;
              }
            }

            const bandIdx = Math.min(numBands - 1, Math.floor((i / totalVerts) * numBands));
            let consumed = 0;

            while (consumed < segLen) {
              if (phaseRemaining <= 0.001) {
                isDrawingOn = !isDrawingOn;
                phaseRemaining = isDrawingOn ? onTargetLen : offTargetLen;
              }
              const step = Math.min(segLen - consumed, phaseRemaining);
              if (isDrawingOn && step > 0.05) {
                const t0 = consumed / segLen;
                const t1 = (consumed + step) / segLen;
                dashPaths[bandIdx].push({
                  x0: p0.x + dx * t0,
                  y0: p0.y + dy * t0,
                  x1: p0.x + dx * t1,
                  y1: p0.y + dy * t1,
                  scale: midScale,
                  zRot: midZRot,
                });
              }
              consumed += step;
              phaseRemaining -= step;
            }
          }

          ctx.strokeStyle = gradient;
          const depthDenom = Math.max(80, depthProfile.coneDepthPx * 0.65);
          for (let b = 0; b < numBands; b++) {
            const segs = dashPaths[b];
            if (segs.length === 0) continue;
            let scaleSum = 0;
            let zSum = 0;
            ctx.beginPath();
            for (let k = 0; k < segs.length; k++) {
              const sg = segs[k];
              ctx.moveTo(sg.x0, sg.y0);
              ctx.lineTo(sg.x1, sg.y1);
              scaleSum += sg.scale;
              zSum += sg.zRot;
            }
            const avgScale = scaleSum / segs.length;
            const avgZ = zSum / segs.length;
            const bandProgress = (b + 0.5) / numBands;
            const zNorm = clamp(1.0 + avgZ / Math.max(80, depthProfile.coneDepthPx), 0, 1);
            ctx.globalAlpha = (depthProfile.active
              ? clamp(0.54 + zNorm * 0.46, 0.50, 1.0)
              : 1.0) * regimeFade;
            ctx.lineWidth = baseLineWidth * (depthProfile.active ? clamp(avgScale, 0.48, 1.85) : (0.72 + bandProgress * 0.36));
            ctx.stroke();
          }
          ctx.globalAlpha = regimeFade;
        } else {
          // --- TRAZADO CONTINUO: PRINCIPALMENTE LÍNEAS RECTAS + REDONDEO ARMÓNICO DE LAS PUNTAS DE LAS ESQUINAS ---
          const getVertexCornerFillet = (idx: number) => {
            const vPrev = screenVerts[idx - 1];
            const vCurr = screenVerts[idx];
            const vNext = screenVerts[idx + 1];
            const ax = vCurr.x - vPrev.x;
            const ay = vCurr.y - vPrev.y;
            const lenA = Math.hypot(ax, ay);
            const bx = vNext.x - vCurr.x;
            const by = vNext.y - vCurr.y;
            const lenB = Math.hypot(bx, by);
            if (lenA < 0.5 || lenB < 0.5) {
              return { inX: vCurr.x, inY: vCurr.y, outX: vCurr.x, outY: vCurr.y, sharp: true };
            }
            const radialMod = clamp(1.0 + strokeMod.cornerRadialBias * (vCurr.rNorm - 0.5) * 1.4, 0.58, 1.42);
            const nodalMod = strokeMod.cornerNodalPulse > 0
              ? 1.0 + strokeMod.cornerNodalPulse * Math.sin(idx * (Math.PI / Math.max(2, strokeMod.cymaticNodes)) - strokeMod.phaseOffset)
              : 1.0;
            const rFrac = clamp(strokeMod.cornerRoundingFraction * radialMod * nodalMod, 0.004, 0.45);
            const cutDist = rFrac * Math.min(lenA, lenB);
            return {
              inX: vCurr.x - (ax / lenA) * cutDist,
              inY: vCurr.y - (ay / lenA) * cutDist,
              outX: vCurr.x + (bx / lenB) * cutDist,
              outY: vCurr.y + (by / lenB) * cutDist,
              sharp: false,
            };
          };

          const traceSpiralBand = (startIdx: number, endIdx: number) => {
            ctx.beginPath();
            if (endIdx <= startIdx) return;

            // Estado principal (cornerRoundingFraction === 0): 100% líneas rectas puras y esquinas nítidas como antes
            if (strokeMod.cornerRoundingFraction <= 0.002 || totalVerts < 3) {
              ctx.moveTo(screenVerts[startIdx].x, screenVerts[startIdx].y);
              for (let k = startIdx + 1; k <= endIdx; k++) {
                ctx.lineTo(screenVerts[k].x, screenVerts[k].y);
              }
              return;
            }

            // Momento armónico / sonoro: segmentos rectos intactos y redondeo únicamente en las puntas de las esquinas
            let firstCorner = 1;
            if (startIdx === 0) {
              ctx.moveTo(screenVerts[0].x, screenVerts[0].y);
              firstCorner = 1;
            } else {
              const fStart = getVertexCornerFillet(startIdx);
              ctx.moveTo(fStart.inX, fStart.inY);
              firstCorner = startIdx;
            }

            const lastCorner = Math.min(endIdx - 1, totalVerts - 2);
            for (let k = firstCorner; k <= lastCorner; k++) {
              const fk = getVertexCornerFillet(k);
              if (k > firstCorner || startIdx === 0) {
                ctx.lineTo(fk.inX, fk.inY);
              }
              if (!fk.sharp) {
                ctx.quadraticCurveTo(screenVerts[k].x, screenVerts[k].y, fk.outX, fk.outY);
              }
            }

            if (endIdx === totalVerts - 1) {
              ctx.lineTo(screenVerts[totalVerts - 1].x, screenVerts[totalVerts - 1].y);
            } else {
              const fEnd = getVertexCornerFillet(endIdx);
              ctx.lineTo(fEnd.inX, fEnd.inY);
            }
          };

          if (!depthProfile.active) {
            // --- MODO CONTINUO 2D: LÍNEAS RECTAS PRINCIPALES + REDONDEO SONORO DE PUNTAS Y PROFUNDIDAD HACIA EL FONDO ---
            const numBands2D = Math.min(16, Math.max(3, Math.floor(totalVerts / 14)));
            const bands2D: { startIdx: number; endIdx: number; avgRNorm: number }[] = [];
            for (let b = 0; b < numBands2D; b++) {
              const sIdx = Math.floor((b / numBands2D) * (totalVerts - 1));
              const eIdx = b === numBands2D - 1 ? totalVerts - 1 : Math.floor(((b + 1) / numBands2D) * (totalVerts - 1));
              if (eIdx <= sIdx) continue;
              let rSum = 0;
              for (let i = sIdx; i <= eIdx; i++) rSum += screenVerts[i].rNorm;
              bands2D.push({ startIdx: sIdx, endIdx: eIdx, avgRNorm: rSum / (eIdx - sIdx + 1) });
            }
            bands2D.sort((a, b) => a.avgRNorm - b.avgRNorm);

            ctx.strokeStyle = gradient;
            for (let b = 0; b < bands2D.length; b++) {
              const band = bands2D[b];
              const depthR = clamp(band.avgRNorm, 0, 1);
              traceSpiralBand(band.startIdx, band.endIdx);
              ctx.globalAlpha = (clamp(0.50 + depthR * 0.50, 0.46, 1.0)) * regimeFade;
              ctx.lineWidth = Math.max(0.5, baseLineWidth * (0.48 + depthR * 0.72));
              ctx.stroke();
            }
            ctx.globalAlpha = regimeFade;
          } else {
            // --- MODO CONTINUO 3D PORTAL: LÍNEAS RECTAS PRINCIPALES + REDONDEO SONORO DE PUNTAS EN 3D ---
            const numBands = Math.min(24, Math.max(4, Math.floor(totalVerts / 10)));
            const bandInfos: { startIdx: number; endIdx: number; avgScale: number; avgZ: number; zDepth01: number }[] = [];

            for (let b = 0; b < numBands; b++) {
              const startIdx = Math.floor((b / numBands) * (totalVerts - 1));
              const endIdx =
                b === numBands - 1
                  ? totalVerts - 1
                  : Math.floor(((b + 1) / numBands) * (totalVerts - 1));
              if (endIdx <= startIdx) continue;

              let scaleAcc = 0;
              let zAcc = 0;
              let znAcc = 0;
              let count = 0;
              for (let i = startIdx; i <= endIdx; i++) {
                const pv = screenVerts[i];
                scaleAcc += pv.scale;
                zAcc += pv.zRot;
                znAcc += pv.zNorm;
                count++;
              }
              bandInfos.push({
                startIdx,
                endIdx,
                avgScale: count > 0 ? scaleAcc / count : 1.0,
                avgZ: count > 0 ? zAcc / count : 0,
                zDepth01: count > 0 ? clamp(znAcc / count, 0, 1) : 0.5,
              });
            }

            bandInfos.sort((a, b) => a.avgZ - b.avgZ);

            // Nervaduras / meridianos estructurales sutiles que unen vueltas sucesivas del túnel espiral
            if (totalVerts > 80) {
              const wrappedStepAngle = Math.abs(Math.atan2(Math.sin(dynamicPsi), Math.cos(dynamicPsi)));
              if (wrappedStepAngle > 0.04) {
                const turnStride = clamp(Math.round((Math.PI * 2) / wrappedStepAngle), 5, Math.floor(totalVerts * 0.4));
                const numRibs = Math.min(18, Math.max(6, Math.round(turnStride * 0.45)));
                const ribStep = Math.max(1, Math.floor(turnStride / numRibs));
                const tiltBoost = clamp(Math.hypot(depthProfile.viewXNorm, depthProfile.viewYNorm), 0, 1.2);
                const ribAlpha = clamp(0.045 + tiltBoost * 0.065 + sVol * 0.03, 0.04, 0.14);
                const maxSegDist = Math.max(width, height) * 0.42;

                ctx.save();
                ctx.shadowBlur = 0;
                ctx.lineWidth = Math.max(0.6, 0.72 + sVol * 0.45);
                ctx.strokeStyle = `hsla(${(displayBaseHue + p.hueRange * 0.35) % 360}, ${Math.max(45, p.saturation)}%, 72%, ${ribAlpha.toFixed(3)})`;
                ctx.beginPath();
                for (let rIdx = 2; rIdx < turnStride; rIdx += ribStep) {
                  for (let k = rIdx; k + turnStride < totalVerts; k += turnStride) {
                    const p0 = screenVerts[k];
                    const p1 = screenVerts[k + turnStride];
                    const segD = Math.hypot(p1.x - p0.x, p1.y - p0.y);
                    if (segD > 2 && segD < maxSegDist) {
                      ctx.moveTo(p0.x, p0.y);
                      ctx.lineTo(p1.x, p1.y);
                    }
                  }
                }
                ctx.stroke();
                ctx.restore();
              }
            }

            for (let b = 0; b < bandInfos.length; b++) {
              const band = bandInfos[b];
              const clampedScale = clamp(band.avgScale, 0.38, 1.85);
              const z01 = band.zDepth01;

              traceSpiralBand(band.startIdx, band.endIdx);

              // Pass 1: cuerpo volumétrico translúcido graduado por profundidad
              const bodyHue = (displayBaseHue + (1 - z01) * Math.max(16, p.hueRange * 0.25) + 360) % 360;
              const bodyLight = clamp(col1Lightness * (0.64 + z01 * 0.36), 16, 82);
              ctx.strokeStyle = `hsl(${bodyHue}, ${p.saturation}%, ${bodyLight}%)`;
              ctx.globalAlpha = (clamp(0.14 + z01 * 0.28, 0.10, 0.42)) * regimeFade;
              ctx.lineWidth = Math.max(1.1, baseLineWidth * clampedScale * (1.45 + z01 * 0.95));
              ctx.stroke();

              // Pass 2: filamento estructural nítido con mayor brillo en la embocadura del portal
              ctx.strokeStyle = gradient;
              ctx.globalAlpha = (clamp(0.42 + z01 * 0.58, 0.38, 1.0)) * regimeFade;
              ctx.lineWidth = Math.max(0.65, baseLineWidth * clampedScale * (0.52 + z01 * 0.56));
              ctx.stroke();
            }
            ctx.globalAlpha = regimeFade;
          }
        }
      }
      ctx.globalAlpha = 1.0;

      ctx.shadowBlur = 0;

      // Draw Sacred Geometry Web (Emanating 3D Nodes riding on the Spiral)
      if (p.sacredGeometryEnabled && spiralPoints.length > 0) {
          if ((p.sgDrawMode === 'nodes' || p.sgDrawMode === 'both') && p.sgShowNodes) {
              const getSpiralPoint = (t: number) => {
                  const len = spiralPoints.length;
                  const safeT = ((t % len) + len) % len;
                  const i = Math.floor(safeT);
                  const j = (i + 1) % len;
                  const frac = safeT - i;
                  
                  const p1 = spiralPoints[i];
                  const p2 = spiralPoints[j];
                  
                  const angleDiff = (p2.angle - p1.angle + Math.PI * 3) % (Math.PI * 2) - Math.PI;
                  
                  return {
                      x: p1.x + (p2.x - p1.x) * frac,
                      y: p1.y + (p2.y - p1.y) * frac,
                      rawX: p1.rawX + (p2.rawX - p1.rawX) * frac,
                      rawY: p1.rawY + (p2.rawY - p1.rawY) * frac,
                      z: p1.z + (p2.z - p1.z) * frac,
                      mag: p1.mag + (p2.mag - p1.mag) * frac,
                      angle: p1.angle + angleDiff * frac,
                  };
              };

              allSgModesToDraw.forEach(({mode, opacity: fadeOpacity, scale: fadeScale}, modeIndex) => {
                  const settings = currentSgSettings[mode] || DEFAULT_PARAMS.sgSettings[mode];
                  if (!settings) return;
                  const numNodes = Math.max(1, Math.floor(settings.complexity));
                  const step = spiralPoints.length / numNodes;
                  
                  const effectiveFlowSpeed = settings.flowSpeed * 15 * (1 - settings.viscosity * 0.8);
                  const timeOffset = timeRef.current * effectiveFlowSpeed; 
                  const effectiveReactivity = settings.audioReactivity * (1 - settings.viscosity * 0.5);
                  
                  for (let i = 0; i < numNodes; i++) {
                      const t1 = timeOffset + i * step;
                      const pt1 = getSpiralPoint(t1);
                      
                      let radius = Math.pow(pt1.mag, 0.5) * responsiveZoom * 0.05 * settings.scale * fadeScale;
                      radius *= (1.0 + sVol * effectiveReactivity);
                      
                      const hueOffset = (i / numNodes) * p.hueRange * 0.5;
                      const nodeHue = (displayBaseHue + hueOffset) % 360;
                      
                      const { hue: finalHue, sat: finalSat, light: finalLight, lineOpacity: baseLineOpacity, bgOpacity: baseBgOpacity } = getGeometryColor(
                        p, settings, nodeHue, sVol, modeIndex, allSgModesToDraw.length
                      );
                      
                      let alphaMultiplier = (0.15 + 0.85 * sVol * effectiveReactivity);
                      alphaMultiplier = Math.min(1.0, Math.max(0.02, alphaMultiplier));
                      
                      const rotation = pt1.angle + timeRef.current * 0.1;
                      const modeRotation = rotation + (modeIndex * Math.PI / allSgModesToDraw.length);
                      const modeRadius = radius * (1 - (modeIndex * 0.05));
                      
                      const lineOpacity = baseLineOpacity * alphaMultiplier * fadeOpacity / Math.sqrt(allSgModesToDraw.length);
                      const bgOpacity = baseBgOpacity * alphaMultiplier * fadeOpacity / Math.sqrt(allSgModesToDraw.length);

                      if (depthProfile.active) {
                          const nodePlaneZ = pt1.z + modeIndex * 12;
                          drawOn3DPlane(ctx, pt1.rawX, pt1.rawY, nodePlaneZ, depthProfile, (perspScale) => {
                              dispatchSacredGeometryDrawer(
                                mode,
                                ctx,
                                0,
                                0,
                                modeRadius,
                                modeRotation,
                                lineOpacity,
                                bgOpacity,
                                finalHue,
                                finalSat,
                                finalLight,
                                timeRef.current,
                                sVol * effectiveReactivity,
                                settings.thickness * clamp(perspScale, 0.65, 1.55)
                              );
                          });
                      } else {
                          dispatchSacredGeometryDrawer(
                            mode,
                            ctx,
                            pt1.x,
                            pt1.y,
                            modeRadius,
                            modeRotation,
                            lineOpacity,
                            bgOpacity,
                            finalHue,
                            finalSat,
                            finalLight,
                            timeRef.current,
                            sVol * effectiveReactivity,
                            settings.thickness
                          );
                      }
                  }
              });
          }
      }
      
      // Draw Regime HUD (optional, subtle)
      if (p.geometryData && p.autoPilotMode !== 'drift' && p.showIndicators) {
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.font = '10px monospace';
          ctx.fillText(`${p.geometryData.name || 'Cromática'} [α:${safeFixed(p.geometryData.alpha, 1, 0)} β:${safeFixed(p.geometryData.beta, 2, 0)}]`, 20, height - 20);
      }

      animationFrameId = requestAnimationFrame(render);
    };

    // Start loop
    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      window.removeEventListener('orientationchange', handleOrientationChange);
      window.removeEventListener('resize', handleOrientationChange);
      if (typeof screen !== 'undefined' && screen.orientation) {
        screen.orientation.removeEventListener('change', handleOrientationChange);
      }
    };
  }, []); 

  return (
    <div className="w-full h-full relative bg-transparent overflow-hidden shadow-inner">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};

export default VisualizerCanvas;