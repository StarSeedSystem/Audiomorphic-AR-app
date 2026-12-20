import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import ReactDOM from 'react-dom';
import { VisualizerParams, SacredGeometryMode, SacredGeometrySettings, DEFAULT_PARAMS, AutoPilotMode, BackgroundMode, GeometryInfo, SubscriptionTier, SpiralRenderMode, SpiralDotPattern, SpiralDotShape, OmniGeometryMode, OmniColorMode } from '../types';
import { Activity, Zap, Maximize, Minimize, RotateCw, Palette, Target, Music, BrainCircuit, Wind, Droplets, Waves, Shuffle, Sprout, Glasses, Download, X, RotateCcw, Save, Upload, Heart, Lock, Unlock, LogIn, LogOut, User, Star, Cloud, Trash2, Info, ChevronUp, ChevronDown, Volume2, Folder, FolderPlus, FolderOpen, Filter, ArrowUpDown, Plus, Bookmark, ExternalLink, Search, Sparkles, Check, Play, Cpu, RefreshCw, HardDrive, WifiOff, Compass, Globe, Radio, Camera, Layers } from 'lucide-react';
import { GyroSpatialMode } from '../lib/spatialDepthEngine';
import { FaceMaskSnapshot, SpatialVisionBackend } from '../lib/universalFace3DTracker';
import FaceMaskPreview from './FaceMaskPreview';
import { computeAutoHarmonicStrokeTargets, enrichPresetWithHarmonicStroke } from '../lib/harmonicSpiralStroke';
import {
  createOmniFieldRuntimeState,
  extractOmniSpectralResonance,
  computeOpticalOctaveHsl,
  renderOmniHolographicField,
  OmniSpectralResonance,
} from '../lib/omniHolographicField';
import { computeAdaptiveDepthProfile } from '../lib/spatialDepthEngine';
import type { SpectrumSnapshot } from '../hooks/useAudioAnalyzer';
import { useAuth } from '../contexts/AuthContext';
import { isInstalledApp } from '../utils/platform';
import { DEFAULT_PRESETS } from '../lib/defaultPresets';
import { sanitizeVisualizerParams, safeNumber, safeFixed } from '../utils/sanitizeParams';

import { usePresets, Preset, ESSENTIALS_FOLDER_NAME } from '../hooks/usePresets';
import { UseStarSeedSyncResult } from '../hooks/useStarSeedSync';
import PresetsHubModal from './PresetsHubModal';
import PresetDetailModal from './PresetDetailModal';
import SaveToBrainModal from './SaveToBrainModal';
import ProfileMenu from './ProfileMenu';
import LiquidSelect from './LiquidSelect';
import LiquidSlider from './LiquidSlider';
import StarSeedSymbol from './StarSeedSymbol';
import LanguageMenu from './LanguageMenu';

const normalizeDiscreteNumericParam = (k: keyof VisualizerParams, val: number): number => {
  if (k === 'rootNote') return (((Math.round(val) % 12) + 12) % 12);
  if (k === 'iter') return Math.max(10, Math.round(val));
  if (k === 'genesisStage') return Math.max(0, Math.min(6, Math.round(val)));
  if (k === 'omniPointCount') return Math.max(400, Math.min(6000, Math.round(val)));
  return val;
};

export const AUTO_MODE_LABELS: Record<string, string> = {
  rhythmic: 'Ritmos Musicales',
  dj: 'Modo DJ',
  sacred: 'Resonancias Sagradas',
  rainbow: 'Sinfonía Arcoíris',
  astral: 'Astromorphociberpsicodélico',
  smart: 'Modo Inteligente',
  random: 'Aleatorio Total',
  none: 'Apagado'
};

interface ControlPanelProps {
  params: VisualizerParams;
  setParams: React.Dispatch<React.SetStateAction<VisualizerParams>>;
  audioActive: boolean;
  toggleAudio: () => void;
  onClose?: () => void;
  getAudioMetrics: (sensitivity: number, freqRange: number) => { volume: number; frequency: number; bass: number; mid: number; treble: number };
  subscriptionTier: SubscriptionTier;
  trialEndTime: number | null;
  onShowSubscription: () => void;
  audioDevices?: MediaDeviceInfo[];
  selectedAudioDeviceId?: string;
  onAudioDeviceChange?: (deviceId: string) => void;
  outputAudioDevices?: MediaDeviceInfo[];
  selectedOutputAudioDeviceId?: string;
  onOutputAudioDeviceChange?: (deviceId: string) => void;
  onOpenInfo?: (tab?: 'guide' | 'ecosystem' | 'account' | 'donations' | 'presets' | 'updates') => void;
  onApplyPreset?: (preset: any) => void;
  selectedLibraryPreset?: any;
  onSelectLibraryPreset?: (preset: any) => void;
  sync?: UseStarSeedSyncResult;
  onOpenLive?: (tab?: 'discover' | 'create' | 'audio' | 'room' | 'mesh') => void;
  liveSession?: any;
  liveTelemetry?: any;
  gyroSupported?: boolean;
  gyroActive?: boolean;
  needsGyroPermission?: boolean;
  tiltEnabled?: boolean;
  onRequestGyro?: () => Promise<boolean> | void;
  onToggleTilt?: () => void;
  gyroMode?: GyroSpatialMode;
  onSetGyroMode?: (mode: GyroSpatialMode) => Promise<boolean> | void;
  gyroIntensity?: number;
  onSetGyroIntensity?: (intensity: number) => void;
  onRecalibrateGyro?: () => void;
  onRetryCamera?: () => Promise<boolean> | void;
  cameraActive?: boolean;
  cameraStream?: MediaStream | null;
  cameraBackend?: SpatialVisionBackend;
  cameraError?: string | null;
  availableCameras?: MediaDeviceInfo[];
  selectedCameraId?: string;
  onSelectCamera?: (deviceId: string) => void;
  cameraTelemetry?: {
    found: boolean;
    personOnly: boolean;
    distanceCm: number;
    xCm: number;
    yCm: number;
    normImgX?: number;
    normImgY?: number;
    pitchDeg: number;
    yawDeg: number;
    rollDeg: number;
    viewAngleXDeg: number;
    viewAngleYDeg: number;
  };
  faceMaskRef?: React.MutableRefObject<FaceMaskSnapshot>;
  menuVisible?: boolean;
  getSpectrumSnapshot?: (outFreq?: Uint8Array, outTime?: Uint8Array) => SpectrumSnapshot;
  getAudioContext?: () => AudioContext | null;
}

const SACRED_GEOMETRY_OPTIONS = [
  { id: 'goldenSpiral', label: 'Espiral Áurea' },
  { id: 'flowerOfLife', label: 'Flor de la Vida' },
  { id: 'quantumWave', label: 'Onda Cuántica' },
  { id: 'torus', label: 'Toroide' },
  { id: 'metatron', label: 'Cubo de Metatrón' },
  { id: 'merkaba', label: 'Merkaba' },
  { id: 'platonicSolids', label: 'Sólidos Platónicos' },
  { id: 'sriYantra', label: 'Sri Yantra' },
  { id: 'cymatics', label: 'Cimática' },
  { id: 'vectorEquilibrium', label: 'Equilibrio Vectorial' },
  { id: 'treeOfLife', label: 'Árbol de la Vida' },
  { id: 'yinYang', label: 'Yin Yang' },
  { id: 'mandala1', label: 'Mandala 1 (Externo)' },
  { id: 'mandala2', label: 'Mandala 2 (Interno)' },
  { id: 'mandala3', label: 'Mandala 3 (Secreto)' },
  { id: 'holographicFractal', label: 'Fractal Holográfico' },
  { id: 'chakras', label: 'Chakras' },
  { id: 'om', label: 'Om' },
  { id: 'lotus', label: 'Flor de Loto' },
  { id: 'dharmaChakra', label: 'Dharma Chakra' }
];

const ControlPanel: React.FC<ControlPanelProps> = ({ 
  params, 
  setParams, 
  audioActive, 
  toggleAudio, 
  onClose, 
  getAudioMetrics, 
  subscriptionTier, 
  trialEndTime, 
  onShowSubscription,
  audioDevices = [],
  selectedAudioDeviceId = '',
  onAudioDeviceChange,
  outputAudioDevices = [],
  selectedOutputAudioDeviceId = '',
  onOutputAudioDeviceChange,
  onOpenInfo,
  onApplyPreset,
  selectedLibraryPreset,
  onSelectLibraryPreset,
  sync,
  onOpenLive,
  liveSession,
  liveTelemetry,
  gyroSupported = false,
  gyroActive = false,
  needsGyroPermission = false,
  tiltEnabled = true,
  onRequestGyro,
  onToggleTilt,
  gyroMode = 'ui',
  onSetGyroMode,
  gyroIntensity = 1.25,
  onSetGyroIntensity,
  onRecalibrateGyro,
  onRetryCamera,
  cameraActive = false,
  cameraStream = null,
  cameraBackend = 'idle',
  cameraError = null,
  availableCameras = [],
  selectedCameraId = '',
  onSelectCamera,
  cameraTelemetry,
  faceMaskRef,
  menuVisible = true,
  getSpectrumSnapshot,
  getAudioContext,
}) => {
  const { user, login, setAuthModalOpen, logout, createStripeCheckout } = useAuth();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showGyroPopover, setShowGyroPopover] = useState(false);
  const [gyroPopoverPos, setGyroPopoverPos] = useState<{ top: number; left: number; width: number }>({
    top: 64,
    left: 16,
    width: 348,
  });
  const gyroBtnRef = useRef<HTMLButtonElement | null>(null);
  const gyroPopoverRef = useRef<HTMLDivElement | null>(null);
  const omniUiStateRef = useRef(createOmniFieldRuntimeState());
  const omniMiniStateRef = useRef(createOmniFieldRuntimeState());
  const omniMiniCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const omniUiBufRef = useRef<Uint8Array>(new Uint8Array(1024));
  const [omniResonanceUi, setOmniResonanceUi] = useState<OmniSpectralResonance>(() =>
    createOmniFieldRuntimeState().lastSnapshot
  );

  // Cerrar la ventana del Gyro automáticamente cuando se cierra el menú principal
  useEffect(() => {
    if (!menuVisible && showGyroPopover) {
      setShowGyroPopover(false);
    }
  }, [menuVisible, showGyroPopover]);

  // Telemetría de frecuencias sintonizadas para el panel experimental OmniFrecuencias
  useEffect(() => {
    if (!menuVisible || !params.omniFieldEnabled) return;
    const updateOmniReadout = () => {
      const snap = getSpectrumSnapshot ? getSpectrumSnapshot(omniUiBufRef.current) : null;
      const ctx = getAudioContext ? getAudioContext() : null;
      const res = extractOmniSpectralResonance(
        snap ? snap.freq : null,
        ctx?.sampleRate || 48000,
        Boolean(snap?.active),
        paramsRef.current,
        omniUiStateRef.current,
        Date.now() * 0.001
      );
      setOmniResonanceUi(res);
    };
    updateOmniReadout();
    const id = window.setInterval(updateOmniReadout, 180);
    return () => window.clearInterval(id);
  }, [menuVisible, params.omniFieldEnabled, params.omniFreqSource, params.omniBaseFreqHz, params.omniSecondaryFreqHz, getSpectrumSnapshot, getAudioContext]);

  // Vista previa en vivo del campo de puntos dentro del menú
  useEffect(() => {
    if (!menuVisible || !params.omniFieldEnabled) return;
    const canvas = omniMiniCanvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let t = 0;
    const drawMini = () => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const w = canvas.width;
        const h = canvas.height;
        t += 0.025;
        ctx.clearRect(0, 0, w, h);
        const snap = getSpectrumSnapshot ? getSpectrumSnapshot(omniUiBufRef.current) : null;
        const audioCtx = getAudioContext ? getAudioContext() : null;
        const cur = paramsRef.current;
        const neutralDepth = computeAdaptiveDepthProfile(cur, 0.25, 0.35, undefined, w, h);
        const miniParams: VisualizerParams = {
          ...cur,
          omniFieldEnabled: true,
          omniPointCount: Math.min(900, Math.round((cur.omniPointCount || 2800) * 0.4)),
          omniPointSize: Math.max(0.85, (cur.omniPointSize || 1.25) * 0.78),
        };
        renderOmniHolographicField(
          ctx,
          w,
          h,
          miniParams,
          0.25,
          0.35,
          t,
          neutralDepth,
          snap ? snap.freq : null,
          audioCtx?.sampleRate || 48000,
          Boolean(snap?.active),
          omniMiniStateRef.current
        );
      }
      rafId = requestAnimationFrame(drawMini);
    };
    rafId = requestAnimationFrame(drawMini);
    return () => cancelAnimationFrame(rafId);
  }, [menuVisible, params.omniFieldEnabled, getSpectrumSnapshot, getAudioContext]);

  const updateGyroPopoverPos = useCallback(() => {
    if (!gyroBtnRef.current || typeof window === 'undefined') return;
    const rect = gyroBtnRef.current.getBoundingClientRect();
    const margin = 10;
    const width = Math.min(364, window.innerWidth - margin * 2);
    const left = Math.max(margin, Math.min(rect.right - width, window.innerWidth - width - margin));
    const top = Math.min(rect.bottom + 8, window.innerHeight - 120);
    setGyroPopoverPos({ top, left, width });
  }, []);

  useEffect(() => {
    if (!showGyroPopover) return;
    updateGyroPopoverPos();
    const handleOutside = (ev: PointerEvent) => {
      const target = ev.target as Node;
      if (gyroBtnRef.current?.contains(target)) return;
      if (gyroPopoverRef.current?.contains(target)) return;
      setShowGyroPopover(false);
    };
    const handleEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setShowGyroPopover(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    window.addEventListener('resize', updateGyroPopoverPos);
    window.addEventListener('scroll', updateGyroPopoverPos, true);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
      window.removeEventListener('resize', updateGyroPopoverPos);
      window.removeEventListener('scroll', updateGyroPopoverPos, true);
    };
  }, [showGyroPopover, updateGyroPopoverPos]);
  const [selectedSgEditMode, setSelectedSgEditMode] = useState<SacredGeometryMode>('flowerOfLife');
  const [showPresetModal, setShowPresetModal] = useState(false);
  const [showRandomizerMenu, setShowRandomizerMenu] = useState(false);
  const [autoRandomInterval, setAutoRandomInterval] = useState<number>(10);
  const [autoRandomOnEmotionChange, setAutoRandomOnEmotionChange] = useState<boolean>(true);
  const [autoEmotionSensitivity, setAutoEmotionSensitivity] = useState<number>(50);
  const [autoBeatSensitivity, setAutoBeatSensitivity] = useState<number>(50);
  const [autoStyleFluidity, setAutoStyleFluidity] = useState<number>(50);

  // ── APP LIBRE Y COMPLETA (2026-07-13) ──────────────────────────────────────
  // Ya no hay planes: todo abierto para todo el mundo, con o sin cuenta.
  // (Antes `isLocked = !isPremium` cerraba DE VERDAD la Deriva, los modos de
  // aleatorizacion, la deteccion de emocion/ritmo, la autorregeneracion
  // avanzada, la geometria sagrada, los temas, el VR/AR y los presets.)
  const isPremium = true;
  const isLocked = false;
  const isGenesisLocked = false;
  const isAutoPilotLocked = false;
  const isReactivityLocked = false;
  const isVRARLocked = false;
  const [autoRandomReactivitySpeed, setAutoRandomReactivitySpeed] = useState<number>(50);
  const [autoTransitionSmoothness, setAutoTransitionSmoothness] = useState<number>(50);
  const lastMetricsRef = useRef({ volume: 0, frequency: 0, bass: 0, mid: 0, treble: 0, time: 0, longTermVolume: 0 });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const paramsRef = useRef(params);
  const tweenAnimRef = useRef<number>(0);

  useEffect(() => {
    if (params.autoRandomOnBeat && autoRandomOnEmotionChange) {
      setAutoEmotionSensitivity(80);
      setAutoBeatSensitivity(75);
      setAutoStyleFluidity(70);
      setAutoRandomReactivitySpeed(80);
      setParams(prev => ({
        ...prev,
        autoTimeDelay: 2,
        autoParamRegenDelay: 1,
        autoParamRegenBuffer: 50,
        autoOptionSaturation: 60,
        autoParamRatioLeveler: 60
      }));
    } else if (params.autoRandomOnBeat) {
      setAutoEmotionSensitivity(60);
      setAutoBeatSensitivity(85);
      setAutoStyleFluidity(80);
      setAutoRandomReactivitySpeed(90);
      setParams(prev => ({
        ...prev,
        autoTimeDelay: 1,
        autoParamRegenDelay: 0.5,
        autoParamRegenBuffer: 30,
        autoOptionSaturation: 80,
        autoParamRatioLeveler: 40
      }));
    } else if (autoRandomOnEmotionChange) {
      setAutoEmotionSensitivity(70);
      setAutoBeatSensitivity(50);
      setAutoStyleFluidity(60);
      setAutoRandomReactivitySpeed(60);
      setParams(prev => ({
        ...prev,
        autoTimeDelay: 4,
        autoParamRegenDelay: 2,
        autoParamRegenBuffer: 70,
        autoOptionSaturation: 50,
        autoParamRatioLeveler: 70
      }));
    }
  }, [params.autoRandomOnBeat, autoRandomOnEmotionChange, setParams]);

  useEffect(() => {
    paramsRef.current = params;
  }, [params]);

  const handleAutoRandomModeChange = (mode: VisualizerParams['autoRandomMode']) => {
    if (mode !== 'none') {
      setAutoRandomOnEmotionChange(true);
      
        // Balance advanced parameters when starting auto-regeneration
      setParams(prev => ({
        ...prev,
        autoRandomMode: mode,
        autoRandomOnBeat: true, // Detección de Ritmos seleccionada por predeterminado en modos inteligentes
        autoTimeDelayMode: 'smart',
        autoTimeDelay: 1.5 + Math.random() * 2.5, // 1.5-4 seconds
        autoParamRegenMode: 'smooth', // Always smooth by default so viscosity works
        autoParamRegenDelay: 0.6 + Math.random() * 1.4,
        autoParamRegenBuffer: 30 + Math.random() * 40, // 30-70%
        autoOptionSaturationAuto: true,
        autoOptionSaturation: 40 + Math.random() * 40, // 40-80
        autoRelationshipMode: (mode === 'sacred' || mode === 'astral') ? 'empathetic' : (mode === 'rhythmic' ? 'technical' : (Math.random() > 0.5 ? 'empathetic' : 'technical')),
        autoParamRatioLeveler: (mode === 'sacred' || mode === 'astral') ? 68 : (mode === 'rhythmic' ? 38 : 52),
        autoOffscreenFade: mode !== 'astral' // Mostly true, false for astral
      }));
      
      // Generate initial parameters immediately for immediate feedback
      generateRandomParams(mode as any, false);
    } else {
      setParams(prev => ({
        ...prev,
        autoRandomMode: 'none',
        sgAutoHarmonic: false,
        // Mantener Auto-Variación Ondulada activa si el piloto automático sigue encendido
        sgAutoResonance: prev.autoPilot ? prev.sgAutoResonance : false
      }));
    }
  };

  const tweenParams = useCallback((targetParams: Partial<VisualizerParams>, duration: number = 2000, smoothness: number = 0.5) => {
    if (tweenAnimRef.current) cancelAnimationFrame(tweenAnimRef.current);
    
    const startTime = Date.now();
    const startParams = { ...paramsRef.current };
    
    const animate = () => {
      const now = Date.now();
      let progress = (now - startTime) / duration;
      if (progress > 1) progress = 1;
      
      let easeProgress;
      if (smoothness >= 0.8) {
        // Very smooth, progressive but constant (linear)
        easeProgress = progress;
      } else if (smoothness <= 0.2) {
        // Instant/immediate resonant change (ease-out cubic)
        easeProgress = 1 - Math.pow(1 - progress, 3);
      } else {
        // Standard smooth (ease-in-out sine)
        easeProgress = -(Math.cos(Math.PI * progress) - 1) / 2;
      }
      
      setParams(prev => {
        const next = { ...prev };
        for (const key in targetParams) {
          const k = key as keyof VisualizerParams;
          
          // Skip if parameter is locked
          if (prev.lockedParams?.includes(k)) {
            continue;
          }

          // When AutoPilot is running, delegate continuous visual parameters to App.tsx targets
          // so ControlPanel tweens and the 60fps pilot loop never fight over zoom/depth/thickness.
          if (
            prev.autoPilot &&
            (k === 'k' || k === 'psi' || k === 'z0_r' || k === 'z0_i' || k === 'baseHue' || k === 'zoom' || k === 'distanceZoom' || k === 'spiralThickness' || k === 'spiralSegmentSize' || k === 'spiralSegmentGap')
          ) {
            if (k === 'k') next.targetK = targetParams[k] as number;
            if (k === 'psi') next.targetPsi = targetParams[k] as number;
            if (k === 'z0_r') next.targetZ0_r = targetParams[k] as number;
            if (k === 'z0_i') next.targetZ0_i = targetParams[k] as number;
            if (k === 'baseHue') next.targetBaseHue = targetParams[k] as number;
            if (k === 'zoom') next.targetZoom = targetParams[k] as number;
            if (k === 'distanceZoom') next.targetDistanceZoom = targetParams[k] as number;
            if (k === 'spiralThickness') next.targetSpiralThickness = targetParams[k] as number;
            if (k === 'spiralSegmentSize') next.targetSpiralSegmentSize = targetParams[k] as number;
            if (k === 'spiralSegmentGap') next.targetSpiralSegmentGap = targetParams[k] as number;
            continue;
          }
          
          const targetVal = targetParams[k];
          const startVal = startParams[k];
          
          if (typeof targetVal === 'number' && typeof startVal === 'number') {
            const interp = (startVal as number) + ((targetVal as number) - (startVal as number)) * easeProgress;
            (next as any)[k] = normalizeDiscreteNumericParam(k, interp);
          } else if (typeof targetVal === 'string' && targetVal.startsWith('#') && typeof startVal === 'string' && startVal.startsWith('#')) {
            if (progress === 1) {
              (next as any)[k] = targetVal;
            } else {
              const r1 = parseInt(startVal.slice(1, 3), 16);
              const g1 = parseInt(startVal.slice(3, 5), 16);
              const b1 = parseInt(startVal.slice(5, 7), 16);
              const r2 = parseInt(targetVal.slice(1, 3), 16);
              const g2 = parseInt(targetVal.slice(3, 5), 16);
              const b2 = parseInt(targetVal.slice(5, 7), 16);
              
              const r = Math.round(r1 + (r2 - r1) * easeProgress);
              const g = Math.round(g1 + (g2 - g1) * easeProgress);
              const b = Math.round(b1 + (b2 - b1) * easeProgress);
              
              (next as any)[k] = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
            }
          } else if (Array.isArray(targetVal) && Array.isArray(startVal)) {
            const isColorArray = k === 'bgColors' || targetVal.some((v) => typeof v === 'string' && v.startsWith('#'));
            if (!isColorArray) {
              if (progress >= 0.25) {
                (next as any)[k] = targetVal;
              }
            } else if (progress === 1) {
              (next as any)[k] = targetVal;
            } else {
              const newArray = [];
              const maxLen = Math.max(targetVal.length, startVal.length);
              for (let i = 0; i < maxLen; i++) {
                const tv = targetVal[i] || targetVal[targetVal.length - 1] || '#000000';
                const sv = startVal[i] || startVal[startVal.length - 1] || '#000000';
                if (typeof tv === 'string' && tv.startsWith('#') && typeof sv === 'string' && sv.startsWith('#')) {
                  const r1 = parseInt(sv.slice(1, 3), 16) || 0;
                  const g1 = parseInt(sv.slice(3, 5), 16) || 0;
                  const b1 = parseInt(sv.slice(5, 7), 16) || 0;
                  const r2 = parseInt(tv.slice(1, 3), 16) || 0;
                  const g2 = parseInt(tv.slice(3, 5), 16) || 0;
                  const b2 = parseInt(tv.slice(5, 7), 16) || 0;
                  const r = Math.round(r1 + (r2 - r1) * easeProgress);
                  const g = Math.round(g1 + (g2 - g1) * easeProgress);
                  const b = Math.round(b1 + (b2 - b1) * easeProgress);
                  newArray.push(`#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`);
                } else {
                  newArray.push(tv);
                }
              }
              (next as any)[k] = newArray;
            }
          } else {
            if (progress > 0.5) {
              (next as any)[k] = targetVal;
            }
          }
        }
        return next;
      });
      
      if (progress < 1) {
        tweenAnimRef.current = requestAnimationFrame(animate);
      }
    };
    
    tweenAnimRef.current = requestAnimationFrame(animate);
  }, [setParams]);

  const generateRandomParams = useCallback((mode: 'random' | 'smart' | 'dj' | 'sacred' | 'rhythmic' | 'rainbow' | 'astral', partial: boolean = false) => {
    const prev = paramsRef.current;
    const targetParams: Partial<VisualizerParams> = {};
    
    const metrics = getAudioMetrics(prev.sensitivity, prev.freqRange);
    const hasAudio = audioActive && metrics.volume > 0.01;
    
    // Detect song part based on long-term volume
    const longTermVol = lastMetricsRef.current.longTermVolume;
    let songPart: 'intro/bridge' | 'verse' | 'chorus' = 'verse';
    if (hasAudio) {
      if (metrics.volume > longTermVol * 1.3 && metrics.volume > 0.5) {
        songPart = 'chorus';
      } else if (metrics.volume < longTermVol * 0.7 || metrics.volume < 0.2) {
        songPart = 'intro/bridge';
      }
    }
    
    let mood = 'balanced';
    if ((mode === 'smart' || mode === 'dj' || mode === 'sacred' || mode === 'rhythmic' || mode === 'astral') && hasAudio) {
      if (metrics.frequency < 0.3) mood = 'bass';
      else if (metrics.frequency > 0.6) mood = 'treble';
      else mood = 'mid';
    } else {
      const rand = Math.random();
      if (rand < 0.33) mood = 'bass';
      else if (rand < 0.66) mood = 'treble';
      else mood = 'mid';
    }

    const isDJ = mode === 'dj';

    const pickDualK = (inwardMin: number, inwardMax: number, outMin: number, outMax: number, inwardProb = 0.52) =>
      Math.random() < inwardProb
        ? inwardMin + Math.random() * (inwardMax - inwardMin)
        : outMin + Math.random() * (outMax - outMin);

    const pickStraightGeometricPsi = (prevPsi: number, rawDelta: number) => {
      let candidate = prevPsi + rawDelta;
      // Evitar ángulos diminutos (< 0.42 rad) cercanos a 0 o 2π que eliminan las líneas rectas y esquinas geométricas
      const wrapped = Math.atan2(Math.sin(candidate), Math.cos(candidate));
      if (Math.abs(wrapped) < 0.42) {
        candidate += (wrapped >= 0 ? 1 : -1) * 0.52;
      }
      return candidate;
    };

    const genGeometry = () => {
      if (mode === 'random') {
        targetParams.k = pickDualK(0.986, 0.9975, 1.0018, 1.013, 0.5);
        targetParams.psi = pickStraightGeometricPsi(prev.psi, (Math.random() - 0.5) * Math.PI * 1.4);
        targetParams.z0_r = (Math.random() - 0.5) * 0.18;
        targetParams.z0_i = (Math.random() - 0.5) * 0.18;
        targetParams.iter = Math.floor(1300 + Math.random() * 900);
        targetParams.zoom = 0.00018 + Math.random() * 0.0021;
        targetParams.distanceZoom = 0.22 + Math.random() * 2.15;
        targetParams.spiralThickness = 0.75 + Math.random() * 1.75;

        // Smooth auto-regeneration settings without abrupt jumps
        targetParams.autoTimeDelayMode = 'smart';
        targetParams.autoTimeDelay = 1.5 + Math.random() * 2.5;
        targetParams.autoParamRegenMode = 'smooth';
        targetParams.autoParamRegenDelay = 0.8 + Math.random() * 1.5;
        targetParams.autoParamRegenBuffer = 30 + Math.random() * 40;
        targetParams.autoOptionSaturationAuto = Math.random() > 0.5;
        targetParams.autoOptionSaturation = 30 + Math.random() * 50;
        targetParams.autoRelationshipMode = Math.random() > 0.5 ? 'empathetic' : 'technical';
        targetParams.autoParamRatioLeveler = 35 + Math.random() * 35;
        targetParams.autoOffscreenFade = Math.random() > 0.2;
      } else if (mode === 'dj') {
        // Dedicated Modo DJ geometry: líneas geométricas rectas con punch rítmico y profundidad hacia el fondo.
        // Estabilidad: el régimen (espiral hacia el fondo k<1 / expansiva k>1) se mantiene casi siempre
        // entre regeneraciones; antes se sorteaba en cada una (cada 1.5–3 s) y el cambio de régimen se veía
        // como un tirón que sacaba la animación de su centro y la devolvía. El centro queda fijo (z0 = 0):
        // el pulso rítmico lo aportan el audio, el grosor y la profundidad.
        const prevKForRegime = (prev.autoPilot && typeof prev.targetK === 'number') ? prev.targetK : prev.k;
        const prevInward = (prevKForRegime ?? 1.005) < 1.0;
        const djInward = Math.random() < (prevInward ? 0.9 : 0.1);
        targetParams.k = djInward
          ? 0.991 + metrics.bass * 0.0065
          : 1.0035 + metrics.bass * 0.0065 + metrics.mid * 0.0018;
        targetParams.psi = pickStraightGeometricPsi(prev.psi, (0.25 + metrics.mid * 0.75) * (Math.PI / 2));
        targetParams.z0_r = 0;
        targetParams.z0_i = 0;

        targetParams.autoTimeDelayMode = 'smart';
        targetParams.autoTimeDelay = 1.5 + Math.random() * 1.5;
        targetParams.autoParamRegenMode = 'smooth';
        targetParams.autoParamRegenDelay = 0.8 + Math.random() * 0.8;
        targetParams.autoParamRegenBuffer = 35 + Math.random() * 25;
        targetParams.autoOptionSaturationAuto = true;
        targetParams.autoOptionSaturation = 55 + Math.random() * 25;
        targetParams.autoRelationshipMode = 'empathetic';
        targetParams.autoParamRatioLeveler = 40 + Math.random() * 25;
        targetParams.autoOffscreenFade = true;

        if (mood === 'bass') {
          targetParams.iter = 1650 + Math.floor(metrics.bass * 500);
          targetParams.zoom = 0.00055 + (metrics.bass * 0.00125);
          targetParams.distanceZoom = 1.15 + (metrics.bass * 1.05);
          targetParams.spiralThickness = 1.25 + (metrics.bass * 0.85);
        } else if (mood === 'treble') {
          // Caída profunda hacia el fondo del túnel en pasajes agudos / drops
          targetParams.iter = 1900 + Math.floor(metrics.treble * 500);
          targetParams.zoom = 0.00018 + (metrics.treble * 0.00042);
          targetParams.distanceZoom = 0.25 + (metrics.treble * 0.48);
          targetParams.spiralThickness = 0.82 + (metrics.treble * 0.45);
        } else {
          targetParams.iter = 1750 + Math.floor(metrics.mid * 500);
          targetParams.zoom = 0.00035 + (metrics.mid * 0.00085);
          targetParams.distanceZoom = 0.55 + (metrics.mid * 0.85);
          targetParams.spiralThickness = 1.05 + (metrics.mid * 0.55);
        }
        // Profundidad sin saltos: cada regeneración cambia como mucho ×1.5 la escala anterior.
        const limitRatio = (prevVal: number | undefined, target: number, maxRatio: number) => {
          if (typeof prevVal !== 'number' || !Number.isFinite(prevVal) || prevVal <= 0) return target;
          return Math.min(prevVal * maxRatio, Math.max(prevVal / maxRatio, target));
        };
        const prevZoomRef = prev.autoPilot && typeof prev.targetZoom === 'number' ? prev.targetZoom : prev.zoom;
        const prevDistRef = prev.autoPilot && typeof prev.targetDistanceZoom === 'number' ? prev.targetDistanceZoom : prev.distanceZoom;
        targetParams.zoom = limitRatio(prevZoomRef, targetParams.zoom as number, 1.5);
        targetParams.distanceZoom = limitRatio(prevDistRef, targetParams.distanceZoom as number, 1.5);
        targetParams.iter = Math.round(limitRatio(prev.iter, targetParams.iter as number, 1.18));
      } else if (mode === 'sacred') {
        targetParams.k = pickDualK(0.993, 0.9978, 1.0018, 1.0068, 0.5);
        targetParams.psi = pickStraightGeometricPsi(prev.psi, (Math.PI / 4) * (0.5 + metrics.mid * 0.5));
        targetParams.z0_r = Math.sin(Date.now() / 5000) * 0.02 * metrics.volume;
        targetParams.z0_i = Math.cos(Date.now() / 5000) * 0.02 * metrics.volume;
        targetParams.iter = Math.floor(1550 + Math.random() * 550);
        targetParams.zoom = 0.00022 + Math.random() * 0.0011;
        targetParams.distanceZoom = 0.32 + Math.random() * 1.45;
        targetParams.spiralThickness = 0.8 + Math.random() * 0.8;

        targetParams.autoTimeDelayMode = 'smart';
        targetParams.autoParamRegenMode = 'smooth';
        targetParams.autoOptionSaturationAuto = true;
        targetParams.autoRelationshipMode = 'empathetic';
        targetParams.autoParamRatioLeveler = 48 + Math.random() * 20;
        targetParams.autoOffscreenFade = true;
      } else if (mode === 'rhythmic') {
        // Intelligent Rhythmic Geometry con líneas rectas y viaje hacia el fondo
        targetParams.k = Math.random() < 0.62
          ? 0.988 + metrics.bass * 0.0095
          : 1.0028 + metrics.bass * 0.0065;
        targetParams.psi = pickStraightGeometricPsi(prev.psi, metrics.mid * (Math.PI / 2));
        targetParams.z0_r = Math.sin(Date.now() / 3000) * (metrics.mid * 0.04);
        targetParams.z0_i = Math.cos(Date.now() / 3000) * (metrics.treble * 0.04);

        let baseIter = 1200;
        if (songPart === 'chorus') baseIter = 1550;
        else if (songPart === 'intro/bridge') baseIter = 1100;
        targetParams.iter = Math.floor(baseIter + 350 + (metrics.volume * 350) + (metrics.mid * 250));

        const plungePhase = 0.5 - 0.5 * Math.cos(Date.now() / 4200);
        targetParams.zoom = 0.00020 + (1 - plungePhase) * 0.00095 + metrics.bass * 0.00035;
        targetParams.distanceZoom = (songPart === 'chorus' ? 1.65 : 0.35 + (1 - plungePhase) * 1.05) - (metrics.bass * 0.18);
        targetParams.spiralThickness = 0.9 + (metrics.treble * 1.1);

        targetParams.autoTimeDelayMode = 'smart';
        targetParams.autoParamRegenMode = 'smooth';
        targetParams.autoOptionSaturationAuto = true;
        targetParams.autoRelationshipMode = 'technical';
        targetParams.autoParamRatioLeveler = 35 + (metrics.volume * 30);
        targetParams.autoOffscreenFade = true;
      } else if (mode === 'rainbow') {
        // Rainbow mode: geometría recta cromática profunda a través de todo el espectro
        targetParams.k = pickDualK(0.990, 0.9975, 1.0022, 1.0085, 0.48);
        targetParams.psi = pickStraightGeometricPsi(prev.psi, (0.2 + metrics.treble * 0.8) * (Math.PI / 2));

        targetParams.z0_r = (Math.random() - 0.5) * (metrics.volume * 0.08);
        targetParams.z0_i = (Math.random() - 0.5) * (metrics.volume * 0.08);

        targetParams.iter = 1600 + Math.floor(metrics.volume * 600);
        targetParams.zoom = 0.00020 + (metrics.bass * 0.00105) + Math.random() * 0.00035;
        targetParams.distanceZoom = 0.28 + (metrics.treble * 1.55) + Math.random() * 0.35;
        targetParams.spiralThickness = 1.05 + (metrics.bass * 1.0);

        targetParams.autoTimeDelayMode = 'smart';
        targetParams.autoParamRegenMode = 'smooth';
        targetParams.autoOptionSaturationAuto = true;
        targetParams.autoRelationshipMode = 'empathetic';
        targetParams.autoParamRatioLeveler = 40 + Math.random() * 28;
        targetParams.autoOffscreenFade = true;
      } else if (mode === 'astral') {
        // Astral mode: túnel geométrico profundo, fluido y metamórfico
        targetParams.k = Math.random() < 0.58
          ? 0.990 + metrics.bass * 0.0075
          : 1.0024 + metrics.bass * 0.0068;
        targetParams.psi = pickStraightGeometricPsi(prev.psi, (0.25 + metrics.volume * 0.75) * (Math.PI / 2));

        targetParams.z0_r = Math.sin(Date.now() / 5000) * 0.04 * (1 + metrics.mid);
        targetParams.z0_i = Math.cos(Date.now() / 5000) * 0.04 * (1 + metrics.mid);

        targetParams.iter = 1500 + Math.floor(metrics.mid * 700);
        targetParams.zoom = 0.00018 + (metrics.treble * 0.00095) + Math.random() * 0.0003;
        targetParams.distanceZoom = 0.24 + (metrics.bass * 1.75) + Math.random() * 0.35;
        targetParams.spiralThickness = 0.95 + (metrics.volume * 1.2);

        targetParams.autoTimeDelayMode = 'smart';
        targetParams.autoParamRegenMode = 'smooth';
        targetParams.autoOptionSaturationAuto = true;
        targetParams.autoRelationshipMode = 'empathetic';
        targetParams.autoParamRatioLeveler = 42 + Math.random() * 25;
        targetParams.autoOffscreenFade = false;
      } else {
        // Smart / Default modes
        targetParams.k = pickDualK(0.991, 0.9975, 1.0025, 1.0085, 0.52);
        targetParams.psi = pickStraightGeometricPsi(prev.psi, metrics.mid * (Math.PI / 2));

        if (metrics.bass > 0.6) {
          targetParams.z0_r = (Math.random() - 0.5) * (metrics.bass * 0.12);
          targetParams.z0_i = (Math.random() - 0.5) * (metrics.bass * 0.12);
        } else {
          targetParams.z0_r = Math.sin(Date.now() / 4000) * 0.02 * metrics.volume;
          targetParams.z0_i = Math.cos(Date.now() / 4000) * 0.02 * metrics.volume;
        }

        targetParams.autoTimeDelayMode = 'smart';
        targetParams.autoTimeDelay = 2 + Math.random() * 2;
        targetParams.autoParamRegenMode = 'smooth';
        targetParams.autoParamRegenDelay = 1 + Math.random() * 1.5;
        targetParams.autoParamRegenBuffer = 40 + Math.random() * 20;
        targetParams.autoOptionSaturationAuto = true;
        targetParams.autoOptionSaturation = 50 + Math.random() * 30;
        targetParams.autoRelationshipMode = 'empathetic';
        targetParams.autoParamRatioLeveler = 40 + Math.random() * 28;
        targetParams.autoOffscreenFade = true;

        if (mood === 'bass') {
          targetParams.iter = 1450 + Math.floor(metrics.bass * 500);
          targetParams.zoom = 0.00065 + (metrics.bass * 0.00105);
          targetParams.distanceZoom = 1.15 + (metrics.bass * 0.95);
          targetParams.spiralThickness = 1.1 + (metrics.bass * 0.65);
        } else if (mood === 'treble') {
          targetParams.iter = 1750 + Math.floor(metrics.treble * 500);
          targetParams.zoom = 0.00018 + (metrics.treble * 0.00055);
          targetParams.distanceZoom = 0.26 + (metrics.treble * 0.58);
          targetParams.spiralThickness = 0.85 + (metrics.treble * 0.5);
        } else {
          targetParams.iter = 1600 + Math.floor(metrics.mid * 500);
          targetParams.zoom = 0.00038 + (metrics.mid * 0.00085);
          targetParams.distanceZoom = 0.55 + (metrics.mid * 0.85);
          targetParams.spiralThickness = 0.95 + (metrics.mid * 0.6);
        }
      }

      // Proporciones armónicas de trazo (Línea Continua principal y Puntos selectos; sin líneas separadas automáticas)
      const strokeTargets = computeAutoHarmonicStrokeTargets(mode, metrics, prev, partial);
      if (strokeTargets.spiralRenderMode && !prev.lockedParams?.includes('spiralRenderMode')) {
        targetParams.spiralRenderMode = strokeTargets.spiralRenderMode;
      }
      if (strokeTargets.spiralDotPattern && !prev.lockedParams?.includes('spiralDotPattern')) {
        targetParams.spiralDotPattern = strokeTargets.spiralDotPattern;
      }
      if (strokeTargets.spiralDotShape && !prev.lockedParams?.includes('spiralDotShape')) {
        targetParams.spiralDotShape = strokeTargets.spiralDotShape;
      }
      if (strokeTargets.spiralRadialTaper !== undefined && !prev.lockedParams?.includes('spiralRadialTaper')) {
        targetParams.spiralRadialTaper = strokeTargets.spiralRadialTaper;
      }
      if (strokeTargets.spiralHarmonicColorShift !== undefined && !prev.lockedParams?.includes('spiralHarmonicColorShift')) {
        targetParams.spiralHarmonicColorShift = strokeTargets.spiralHarmonicColorShift;
      }
      if (!prev.lockedParams?.includes('spiralSegmentSize')) {
        targetParams.spiralSegmentSize = strokeTargets.spiralSegmentSize;
      }
      if (!prev.lockedParams?.includes('spiralSegmentGap')) {
        targetParams.spiralSegmentGap = strokeTargets.spiralSegmentGap;
      }
      if (!prev.lockedParams?.includes('spiralHarmonicProportions')) {
        targetParams.spiralHarmonicProportions = strokeTargets.spiralHarmonicProportions;
      }
    };

    const genColors = () => {
      if (mode === 'random') {
        targetParams.harmonicColor = Math.random() > 0.5;
        targetParams.baseHue = Math.random() * 360;
        targetParams.hueRange = Math.random() * 720;
        targetParams.saturation = Math.random() * 100;
        targetParams.brightness = Math.random() * 100;
        targetParams.hueSpeed = Math.random() * 5;
        if (!isLocked) {
          targetParams.trail = Math.random();
        }
      } else if (mode === 'sacred') {
        targetParams.harmonicColor = true;
        targetParams.baseHue = Math.random() * 360;
        targetParams.hueRange = 60 + Math.random() * 60;
        
        // Tonal geometry (light and dark)
        const isDark = Math.random() > 0.5;
        targetParams.brightness = isDark ? 10 + Math.random() * 20 : 70 + Math.random() * 30;
        targetParams.saturation = 40 + Math.random() * 40;
        
        targetParams.hueSpeed = 0.1 + Math.random() * 0.3;
        targetParams.trail = 0.8 + Math.random() * 0.15;
      } else if (mode === 'rhythmic') {
        targetParams.harmonicColor = true;
        
        // Base hue shifts slowly, but jumps on strong treble or bass
        if (metrics.treble > 0.7 || metrics.bass > 0.8) {
          targetParams.baseHue = (prev.baseHue + 60 + Math.random() * 60) % 360;
        } else {
          targetParams.baseHue = (prev.baseHue + 10) % 360;
        }
        
        // Hue range expands with mid/treble and song part
        let baseHueRange = 60;
        if (songPart === 'chorus') baseHueRange = 180;
        else if (songPart === 'intro/bridge') baseHueRange = 30;
        targetParams.hueRange = baseHueRange + (metrics.mid * 120); 
        
        // Brightness and saturation
        targetParams.brightness = (songPart === 'chorus' ? 50 : 30) + (metrics.volume * 40);
        targetParams.saturation = (songPart === 'intro/bridge' ? 40 : 60) + (metrics.bass * 40);
        
        targetParams.hueSpeed = (songPart === 'chorus' ? 0.5 : 0.2) + (metrics.treble * 1.5);
        targetParams.trail = (songPart === 'intro/bridge' ? 0.9 : 0.8) - (metrics.bass * 0.4); // Less trail on heavy bass for punchy look
      } else if (mode === 'rainbow') {
        targetParams.harmonicColor = Math.random() > 0.5;
        targetParams.baseHue = Math.random() * 360;
        targetParams.hueRange = 360; // Full rainbow
        
        targetParams.brightness = 50 + Math.random() * 50;
        targetParams.saturation = 80 + Math.random() * 20;
        
        targetParams.hueSpeed = 1.0 + Math.random() * 2.0; // Fast color cycling
        targetParams.trail = 0.5 + Math.random() * 0.4;
      } else if (mode === 'astral') {
        targetParams.harmonicColor = true;
        targetParams.baseHue = (prev.baseHue + 5 + (metrics.treble * 20)) % 360; // Continuous shifting
        targetParams.hueRange = 180 + Math.random() * 180; // Wide, psychedelic range
        targetParams.brightness = 60 + (metrics.volume * 40); // Luminous
        targetParams.saturation = 80 + (metrics.mid * 20); // Vibrant
        targetParams.hueSpeed = 0.5 + (metrics.treble * 2.0); // Liquid color flow
        targetParams.trail = 0.8 + (metrics.bass * 0.15); // Hypnotic trails
      } else {
        targetParams.harmonicColor = mode === 'smart' ? true : Math.random() > 0.3;
        if (mood === 'bass') {
          targetParams.baseHue = (Math.random() * 60 + 200) % 360; // Blues/Purples
          targetParams.hueRange = 40 + Math.random() * 40; // Tight range
          targetParams.saturation = isDJ ? 90 + Math.random() * 10 : 70 + Math.random() * 20;
          targetParams.brightness = isDJ ? 20 + Math.random() * 15 : 10 + Math.random() * 10;
          targetParams.hueSpeed = isDJ ? 0.8 + Math.random() * 0.5 : 0.1 + Math.random() * 0.2;
          targetParams.trail = isDJ ? 0.85 + Math.random() * 0.1 : 0.7 + Math.random() * 0.2;
        } else if (mood === 'treble') {
          targetParams.baseHue = (Math.random() * 60 + 0) % 360; // Reds/Oranges/Yellows
          targetParams.hueRange = isDJ ? 180 + Math.random() * 180 : 120 + Math.random() * 120; // Wide range
          targetParams.saturation = isDJ ? 95 + Math.random() * 5 : 85 + Math.random() * 15;
          targetParams.brightness = isDJ ? 40 + Math.random() * 30 : 25 + Math.random() * 20;
          targetParams.hueSpeed = isDJ ? 2.0 + Math.random() * 1.5 : 0.8 + Math.random() * 1.0;
          targetParams.trail = isDJ ? 0.1 + Math.random() * 0.1 : 0.3 + Math.random() * 0.2;
        } else {
          targetParams.baseHue = (Math.random() * 120 + 80) % 360; // Greens/Cyans
          targetParams.hueRange = 90 + Math.random() * 90;
          targetParams.saturation = 75 + Math.random() * 20;
          targetParams.brightness = 15 + Math.random() * 15;
          targetParams.hueSpeed = 0.3 + Math.random() * 0.5;
          targetParams.trail = 0.5 + Math.random() * 0.2;
        }
      }
    };

    const genSG = () => {
      const allSgModes = SACRED_GEOMETRY_OPTIONS.map(o => o.id as SacredGeometryMode);

      const selectModes = (options: SacredGeometryMode[], maxPossible: number) => {
        const count = Math.max(1, Math.floor(saturationFactor * maxPossible));
        
        // Intelligent selection based on audio metrics
        const bassModes = options.filter(m => ['torus', 'sriYantra', 'mandala1', 'cymatics', 'vectorEquilibrium', 'metatron'].includes(m));
        const midModes = options.filter(m => ['flowerOfLife', 'treeOfLife', 'mandala2', 'lotus', 'yinYang', 'goldenSpiral', 'dharmaChakra'].includes(m));
        const trebleModes = options.filter(m => ['chakras', 'om', 'mandala3', 'quantumWave', 'holographicFractal', 'merkaba', 'platonicSolids'].includes(m));
        
        let available: SacredGeometryMode[] = [];
        
        // Empathic mixing based on audio characteristics
        if (metrics.bass > 0.3) available.push(...bassModes);
        if (metrics.mid > 0.2) available.push(...midModes);
        if (metrics.treble > 0.3) available.push(...trebleModes);
        
        // If no audio or very low volume, use all options
        if (available.length === 0) {
          available = [...options];
        }
        
        // Ensure we only pick from the provided options
        available = available.filter(m => options.includes(m));
        
        // Remove duplicates
        available = [...new Set(available)];
        
        // If still empty, fallback to options
        if (available.length === 0) {
          available = [...options];
        }

        // Shuffle
        const shuffled = available.sort(() => 0.5 - Math.random());
        
        // If we don't have enough, fill with remaining options
        if (shuffled.length < count) {
          const remaining = options.filter(m => !shuffled.includes(m)).sort(() => 0.5 - Math.random());
          shuffled.push(...remaining);
        }
        
        return shuffled.slice(0, count);
      };

      const evolveWaveModes = (current: SacredGeometryMode[] | undefined, maxCount: number): SacredGeometryMode[] => {
        const candidates = selectModes(allSgModes, maxCount);
        const existing = Array.isArray(current) ? current : [];
        if (!partial || existing.length === 0) return candidates;
        // En cambios parciales por pulso/emoción, rota suavemente 1 variante ondulada sin brusquedad
        const nextSet = new Set(existing.slice(0, maxCount));
        const incoming = candidates.find((m) => !nextSet.has(m));
        const result = Array.from(nextSet);
        if (incoming) {
          if (result.length >= maxCount) {
            result.shift();
          }
          result.push(incoming);
        }
        return result;
      };

      if (mode === 'random') {
        targetParams.sacredGeometryEnabled = Math.random() > 0.5;
        
        if (!isLocked) {
          targetParams.sgTheme = Math.random() > 0.5 ? 'light' : 'dark';
          
          if (!partial) {
            targetParams.sgAutoHarmonic = Math.random() > 0.5;
            targetParams.sgAutoResonance = Math.random() > 0.35;
          }
          const drawModes = ['layers', 'nodes', 'both'] as const;
          targetParams.sgDrawMode = drawModes[Math.floor(Math.random() * drawModes.length)];
          targetParams.sgShowNodes = Math.random() > 0.5;
        }
        
        targetParams.sgGlobalOpacity = Math.random() * 3;
        targetParams.sgGlobalFlowSpeed = (Math.random() - 0.5) * 6;
        targetParams.sgGlobalAudioReactivity = 0.8 + Math.random() * 3.8;
        targetParams.sgGlobalViscosity = Math.random() * 3;
        
        if (!partial && (prev.sgAutoHarmonic || targetParams.sgAutoHarmonic)) {
          targetParams.sacredGeometryModes = selectModes(allSgModes, 5);
        }
        if (prev.sgAutoResonance || targetParams.sgAutoResonance) {
          targetParams.spiralResonanceModes = evolveWaveModes(prev.spiralResonanceModes, 4);
        }
      } else if (mode === 'sacred') {
        targetParams.sacredGeometryEnabled = true;
        targetParams.sgTheme = Math.random() > 0.5 ? 'light' : 'dark';
        
        if (!partial) {
          targetParams.sgAutoHarmonic = true;
          targetParams.sgAutoResonance = true;
        }
        
        if (!partial && (prev.sgAutoHarmonic || targetParams.sgAutoHarmonic)) {
          targetParams.sacredGeometryModes = selectModes(allSgModes, 5);
        }
        
        targetParams.sgDrawMode = Math.random() > 0.7 ? 'layers' : 'both'; // Favor both in sacred mode
        targetParams.sgShowNodes = Math.random() > 0.5;
        targetParams.sgGlobalOpacity = 1.5 + Math.random() * 1.5;
        targetParams.sgGlobalFlowSpeed = (Math.random() - 0.5) * 2;
        targetParams.sgGlobalAudioReactivity = 1.2 + Math.random() * 2.2;
        targetParams.sgGlobalViscosity = 1.5 + Math.random() * 1.5;
        
        if (prev.sgAutoResonance || targetParams.sgAutoResonance) {
          targetParams.spiralResonanceModes = evolveWaveModes(prev.spiralResonanceModes, 4);
        }
      } else if (mode === 'rhythmic') {
        targetParams.sacredGeometryEnabled = true;
        targetParams.sgTheme = metrics.bass > 0.6 ? 'dark' : 'light';
        
        if (!partial) {
          targetParams.sgAutoHarmonic = true;
          targetParams.sgAutoResonance = true;
        }
        
        if (!partial && (prev.sgAutoHarmonic || targetParams.sgAutoHarmonic)) {
          targetParams.sacredGeometryModes = selectModes(allSgModes, 4);
        }
        if (prev.sgAutoResonance || targetParams.sgAutoResonance) {
          targetParams.spiralResonanceModes = evolveWaveModes(prev.spiralResonanceModes, 4);
        }
        
        // Prefer 'both' for higher energy parts of the song
        targetParams.sgDrawMode = (songPart === 'chorus' || metrics.treble > 0.5 || metrics.volume > 0.6) ? 'both' : (Math.random() > 0.5 ? 'both' : 'nodes');
        targetParams.sgShowNodes = true;
        targetParams.sgGlobalOpacity = (songPart === 'intro/bridge' ? 0.35 : 0.55) + (metrics.volume * 0.45);
        targetParams.sgGlobalFlowSpeed = (metrics.mid * (songPart === 'chorus' ? 4 : 2.5)) * (Math.random() > 0.5 ? 1 : -1);
        targetParams.sgGlobalAudioReactivity = (songPart === 'intro/bridge' ? 0.8 : 1.3) + (metrics.bass * 2.8);
        targetParams.sgGlobalViscosity = (songPart === 'chorus' ? 0.5 : 0.8) - (metrics.treble * 0.4);
      } else if (mode === 'rainbow') {
        targetParams.sacredGeometryEnabled = true;
        targetParams.sgTheme = 'light';
        
        if (!partial) {
          targetParams.sgAutoHarmonic = true;
          targetParams.sgAutoResonance = true;
        }
        
        if (!partial && (prev.sgAutoHarmonic || targetParams.sgAutoHarmonic)) {
          targetParams.sacredGeometryModes = selectModes(allSgModes, 6);
        }
        
        targetParams.sgDrawMode = 'both';
        targetParams.sgShowNodes = true;
        targetParams.sgGlobalOpacity = 2.0 + Math.random() * 1.0;
        targetParams.sgGlobalFlowSpeed = (Math.random() - 0.5) * 6;
        targetParams.sgGlobalAudioReactivity = 2.2 + Math.random() * 2.5;
        targetParams.sgGlobalViscosity = 1.0 + Math.random() * 2.0;
        
        if (prev.sgAutoResonance || targetParams.sgAutoResonance) {
          targetParams.spiralResonanceModes = evolveWaveModes(prev.spiralResonanceModes, 4);
        }
      } else if (mode === 'astral') {
        targetParams.sacredGeometryEnabled = true;
        targetParams.sgTheme = 'light'; // Christic luminosity
        
        if (!partial) {
          targetParams.sgAutoHarmonic = true;
          targetParams.sgAutoResonance = true;
        }
        
        if (!partial && (prev.sgAutoHarmonic || targetParams.sgAutoHarmonic)) {
          targetParams.sacredGeometryModes = selectModes(allSgModes, 6);
        }
        
        targetParams.sgDrawMode = 'both';
        targetParams.sgShowNodes = true;
        targetParams.sgGlobalOpacity = 0.6 + (metrics.volume * 0.4);
        targetParams.sgGlobalFlowSpeed = (metrics.mid * 4) * (Math.random() > 0.5 ? 1 : -1);
        targetParams.sgGlobalAudioReactivity = 2.0 + (metrics.bass * 2.2);
        targetParams.sgGlobalViscosity = 1.0 + (metrics.treble * 1.0); // Hyperfluid
        
        if (prev.sgAutoResonance || targetParams.sgAutoResonance) {
          targetParams.spiralResonanceModes = evolveWaveModes(prev.spiralResonanceModes, 5);
        }
      } else {
        targetParams.sacredGeometryEnabled = isDJ ? true : Math.random() > 0.2;
        targetParams.sgTheme = mood === 'bass' ? 'dark' : (mood === 'treble' ? 'light' : (Math.random() > 0.5 ? 'light' : 'dark'));
        
        if (!partial) {
          targetParams.sgAutoHarmonic = mode === 'smart' ? true : Math.random() > 0.25;
          targetParams.sgAutoResonance = (mode === 'smart' || isDJ) ? true : Math.random() > 0.25;
        }
        
        targetParams.sgGlobalOpacity = isDJ ? 0.7 + Math.random() * 0.3 : 0.4 + Math.random() * 0.6;
        targetParams.sgGlobalFlowSpeed = isDJ ? 1.5 + Math.random() * 2.0 : 0.5 + Math.random() * 1.5;
        targetParams.sgGlobalAudioReactivity = isDJ ? 2.0 + Math.random() * 3.0 : 0.9 + Math.random() * 2.0;
        targetParams.sgGlobalViscosity = Math.random();
        
        // Favorite 'both' (60% probability) or vary according to energy
        const rand = Math.random();
        targetParams.sgDrawMode = (mode === 'smart' || isDJ || metrics.volume > 0.6) ? 'both' : (rand > 0.4 ? 'both' : (rand > 0.2 ? 'layers' : 'nodes'));
        
        if (hasAudio && !isDJ && mode !== 'smart') {
           if (metrics.bass > 0.8) targetParams.sgDrawMode = 'nodes';
           else if (metrics.treble > 0.8) targetParams.sgDrawMode = 'layers';
        }
        
        targetParams.sgShowNodes = isDJ ? true : Math.random() > 0.3;
        
        const maxSg = isDJ ? 6 : 4;
        const maxSpiral = isDJ ? 5 : 3;
        
        if (!partial && (prev.sgAutoHarmonic || targetParams.sgAutoHarmonic)) {
          targetParams.sacredGeometryModes = selectModes(allSgModes, maxSg);
        }
        if (prev.sgAutoResonance || targetParams.sgAutoResonance) {
          targetParams.spiralResonanceModes = evolveWaveModes(prev.spiralResonanceModes, maxSpiral);
        }
      }
    };

    const genReact = () => {
      const apModes: AutoPilotMode[] = isLocked ? ['harmonic', 'genesis'] : ['drift', 'harmonic', 'genesis'];
      if (mode === 'random') {
        if (!isLocked) {
          targetParams.sensitivity = 1.5 + Math.random() * 3.5;
          targetParams.freqRange = 0.2 + Math.random() * 0.8;
          targetParams.autoSpeed = 0.25 + Math.random() * 0.75;
          targetParams.autoViscosity = 0.65 + Math.random() * 0.30;
        }
        targetParams.autoPilot = true;
        if (!partial) {
          targetParams.autoPilotMode = apModes[Math.floor(Math.random() * apModes.length)];
        }
        targetParams.rootNote = Math.floor(Math.random() * 12);
      } else if (mode === 'dj') {
        targetParams.sensitivity = 3.5 + Math.random() * 2.5;
        targetParams.freqRange = 0.5 + Math.random() * 0.5;
        targetParams.autoPilot = true;
        targetParams.autoPilotMode = 'drift';
        targetParams.rootNote = Math.floor(Math.random() * 12);
        targetParams.autoSpeed = mood === 'treble' ? 0.65 + Math.random() * 0.35 : 0.35 + Math.random() * 0.45;
        targetParams.autoViscosity = mood === 'treble' ? 0.68 + Math.random() * 0.14 : 0.78 + Math.random() * 0.14;
      } else if (mode === 'sacred') {
        targetParams.sensitivity = 0.8 + Math.random() * 1.2;
        targetParams.freqRange = 0.2 + Math.random() * 0.6;
        targetParams.autoPilot = true;
        if (!partial) {
          targetParams.autoPilotMode = 'harmonic';
        }
        targetParams.rootNote = Math.floor(Math.random() * 12);
        targetParams.autoSpeed = 0.2 + Math.random() * 0.4;
        targetParams.autoViscosity = 0.75 + Math.random() * 0.2;
      } else if (mode === 'rhythmic') {
        targetParams.sensitivity = (songPart === 'chorus' ? 3.0 : 2.0) + (metrics.volume * 2.0);
        targetParams.freqRange = (songPart === 'intro/bridge' ? 0.3 : 0.5) + (metrics.mid * 0.4);
        targetParams.autoPilot = true;
        if (partial) {
          targetParams.autoPilotMode = 'drift';
        } else {
          targetParams.autoPilotMode = (songPart === 'chorus' || metrics.bass > 0.7) ? 'drift' : 'harmonic';
        }

        // Root note based on baseHue to keep it harmonic
        targetParams.rootNote = Math.floor((targetParams.baseHue || prev.baseHue) / 30) % 12;

        targetParams.autoSpeed = (songPart === 'chorus' ? 0.45 : 0.25) + (metrics.mid * 0.55);
        targetParams.autoViscosity = Math.max(0.68, (songPart === 'intro/bridge' ? 0.88 : 0.78) - (metrics.bass * 0.1));
      } else if (mode === 'rainbow') {
        targetParams.sensitivity = 2.5 + Math.random() * 2.0;
        targetParams.freqRange = 0.7 + Math.random() * 0.3;
        targetParams.autoPilot = true;
        if (!partial) {
          targetParams.autoPilotMode = 'genesis';
        }
        targetParams.rootNote = Math.floor(Math.random() * 12);
        targetParams.autoSpeed = 0.4 + Math.random() * 0.5;
        targetParams.autoViscosity = 0.78 + Math.random() * 0.16;
      } else if (mode === 'astral') {
        targetParams.sensitivity = 2.5 + (metrics.volume * 2.5);
        targetParams.freqRange = 0.6 + (metrics.mid * 0.4);
        targetParams.autoPilot = true;
        if (!partial) {
          targetParams.autoPilotMode = 'genesis';
        }
        targetParams.rootNote = Math.floor((targetParams.baseHue || prev.baseHue) / 30) % 12;
        targetParams.autoSpeed = 0.35 + (metrics.mid * 0.55);
        targetParams.autoViscosity = 0.78 + (metrics.bass * 0.16);
      } else {
        targetParams.sensitivity = 3.0 + Math.random() * 3.0;
        targetParams.freqRange = 0.5 + Math.random() * 0.5;
        targetParams.autoPilot = true;
        if (!partial) {
          targetParams.autoPilotMode = mode === 'smart' ? 'harmonic' : apModes[Math.floor(Math.random() * apModes.length)];
        }
        targetParams.rootNote = Math.floor(Math.random() * 12);

        if (mood === 'bass') {
          targetParams.autoSpeed = 0.25 + Math.random() * 0.4;
          targetParams.autoViscosity = 0.8 + Math.random() * 0.12;
        } else if (mood === 'treble') {
          targetParams.autoSpeed = 0.6 + Math.random() * 0.4;
          targetParams.autoViscosity = 0.72 + Math.random() * 0.14;
        } else {
          targetParams.autoSpeed = 0.45 + Math.random() * 0.45;
          targetParams.autoViscosity = 0.76 + Math.random() * 0.14;
        }
      }
    };

    const genBg = () => {
      const bgModes: BackgroundMode[] = ['solid', 'gradient', 'liquid-rainbow', 'crystal-bubbles', 'organic-fade', 'morphing-colors'];
      
      const generateHarmonicColors = (baseHue: number, count: number, isDark: boolean) => {
        const colors = [];
        for (let i = 0; i < count; i++) {
          const hue = (baseHue + i * (360 / count)) % 360;
          const sat = 40 + Math.random() * 40;
          const light = isDark ? 5 + Math.random() * 15 : 70 + Math.random() * 20;
          
          // Convert HSL to Hex
          const s = sat / 100;
          const l = light / 100;
          const k = (n: number) => (n + hue / 30) % 12;
          const a = s * Math.min(l, 1 - l);
          const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
          
          const r = Math.round(255 * f(0)).toString(16).padStart(2, '0');
          const g = Math.round(255 * f(8)).toString(16).padStart(2, '0');
          const b = Math.round(255 * f(4)).toString(16).padStart(2, '0');
          
          colors.push(`#${r}${g}${b}`);
        }
        return colors;
      };

      if (mode === 'random') {
        targetParams.bgMode = bgModes[Math.floor(Math.random() * bgModes.length)];
        const numColors = 2 + Math.floor(Math.random() * 3);
        targetParams.bgColors = generateHarmonicColors(Math.random() * 360, numColors, Math.random() > 0.5);
        targetParams.bgSpeed = Math.random() * 2;
        targetParams.bgVignetteIntensity = Math.random();
      } else if (mode === 'sacred') {
        const sacredBgModes: BackgroundMode[] = ['gradient', 'organic-fade', 'morphing-colors'];
        targetParams.bgMode = sacredBgModes[Math.floor(Math.random() * sacredBgModes.length)];
        
        const isDark = Math.random() > 0.5; // Tonal geometry
        const baseHue = Math.random() * 360;
        targetParams.bgColors = generateHarmonicColors(baseHue, 3, isDark);
        
        targetParams.bgSpeed = 0.1 + Math.random() * 0.3;
        targetParams.bgVignetteIntensity = 0.6 + Math.random() * 0.4;
      } else if (mode === 'rhythmic') {
        if (songPart === 'chorus' || metrics.bass > 0.8) targetParams.bgMode = 'morphing-colors';
        else if (metrics.treble > 0.7) targetParams.bgMode = 'gradient';
        else targetParams.bgMode = 'organic-fade';
        
        const isDark = metrics.bass > 0.5 || songPart === 'intro/bridge';
        targetParams.bgColors = generateHarmonicColors(targetParams.baseHue || prev.baseHue, (songPart === 'chorus' || metrics.volume > 0.6) ? 4 : 2, isDark);
        
        targetParams.bgSpeed = (songPart === 'chorus' ? 0.5 : 0.1) + (metrics.mid * 1.8);
        targetParams.bgVignetteIntensity = (songPart === 'intro/bridge' ? 0.6 : 0.3) + (metrics.bass * 0.5);
      } else if (mode === 'rainbow') {
        const rainbowBgModes: BackgroundMode[] = ['morphing-colors', 'organic-fade', 'gradient'];
        targetParams.bgMode = rainbowBgModes[Math.floor(Math.random() * rainbowBgModes.length)];
        
        const baseHue = Math.random() * 360;
        targetParams.bgColors = generateHarmonicColors(baseHue, 5, false); // Bright, many colors
        
        targetParams.bgSpeed = 1.0 + Math.random() * 2.0;
        targetParams.bgVignetteIntensity = 0.2 + Math.random() * 0.6;
      } else if (mode === 'astral') {
        targetParams.bgMode = 'organic-fade'; // Liquid transitions
        targetParams.bgColors = generateHarmonicColors(targetParams.baseHue || prev.baseHue, 5, false); // Many balanced colors
        targetParams.bgSpeed = 0.3 + (metrics.mid * 1.5);
        targetParams.bgVignetteIntensity = 0.2 + (metrics.bass * 0.3); // Bright, luminous
      } else {
        targetParams.bgMode = isDJ ? 'morphing-colors' : bgModes[Math.floor(Math.random() * bgModes.length)];
        const isDark = mood === 'bass' ? true : (mood === 'treble' ? false : Math.random() > 0.5);
        const baseHue = Math.random() * 360;
        const numColors = isDJ ? 4 : 2 + Math.floor(Math.random() * 2);
        targetParams.bgColors = generateHarmonicColors(baseHue, numColors, isDark);
        
        targetParams.bgSpeed = isDJ ? 1.5 + Math.random() * 1.5 : 0.5 + Math.random() * 1.0;
        targetParams.bgVignetteIntensity = isDJ ? 0.8 + Math.random() * 0.2 : 0.4 + Math.random() * 0.4;
      }
    };

    const fluidityFactor = autoStyleFluidity / 100;
    const reactivityFactor = autoRandomReactivitySpeed / 100;

    let currentSaturation = prev.autoOptionSaturation;
    if (prev.autoOptionSaturationAuto && hasAudio) {
      // Adapt intelligently to audio
      currentSaturation = 20 + (metrics.volume * 40) + (metrics.bass * 20) + (metrics.treble * 20);
      currentSaturation = Math.min(100, Math.max(0, currentSaturation));
    }
    const saturationFactor = currentSaturation / 100;

    if (partial) {
      const categories = [genGeometry, genColors, genSG, genReact, genBg];
      categories.sort(() => Math.random() - 0.5);
      
      // Saturation determines how many categories update during a partial change
      const maxUpdates = isDJ ? 5 : 4;
      const minUpdates = 1;
      const numToUpdate = Math.max(minUpdates, Math.floor(saturationFactor * maxUpdates));
      
      for (let i = 0; i < numToUpdate; i++) {
        categories[i]();
      }
    } else {
      genGeometry();
      genColors();
      genSG();
      genReact();
      genBg();
    }

    // Blend targetParams with current params based on fluidity for numeric values
    // 100% fluidity = use targetParams entirely
    // 0% fluidity = keep current params (no change)
    if (fluidityFactor < 1.0) {
      for (const key in targetParams) {
        const k = key as keyof VisualizerParams;
        if (typeof targetParams[k] === 'number' && typeof prev[k] === 'number') {
          const blended = (prev as any)[k] + ((targetParams as any)[k] - (prev as any)[k]) * fluidityFactor;
          (targetParams as any)[k] = normalizeDiscreteNumericParam(k, blended);
        }
      }
    }
    
    // Base duration depends on partial update and mood
    let baseDuration = partial ? 3000 : 1500;
    if (mood === 'bass') baseDuration *= 1.5; // Slower, heavier transitions for bass
    else if (mood === 'treble') baseDuration *= 0.7; // Faster, snappier transitions for treble
    
    // Calculate final duration using reactivity speed and transition smoothness
    // 0% reactivity = very slow (e.g. up to 8000ms)
    // 100% reactivity = very fast (e.g. 100ms)
    let tweenDuration = 100 + (baseDuration * 3 * (1 - reactivityFactor));
    
    // Apply transition smoothness
    // If emotional detection is on, automatically seek more smoothness
    let finalSmoothness = autoTransitionSmoothness / 100;
    if (autoRandomOnEmotionChange) {
      finalSmoothness = Math.min(1.0, finalSmoothness + 0.2); // Boost smoothness automatically
    }
    
    // Smoothness also affects duration: smoother = longer duration
    tweenDuration = tweenDuration * (0.5 + finalSmoothness);
    // Modo DJ: la geometría nunca salta de golpe (el golpe rítmico lo da el audio en tiempo real).
    if (isDJ) tweenDuration = Math.max(tweenDuration, 900);

    // Remove locked params
    if (prev.lockedParams && prev.lockedParams.length > 0) {
      for (const key of prev.lockedParams) {
        if (key in targetParams) {
          delete (targetParams as any)[key];
        }
      }
      
      // Handle individual array locks
      if (targetParams.sacredGeometryModes) {
        const currentSgModes = prev.sacredGeometryModes || [];
        const newSgModes: SacredGeometryMode[] = [];
        const allModes = SACRED_GEOMETRY_OPTIONS.map(o => o.id as SacredGeometryMode);
        
        allModes.forEach(mode => {
          const isLocked = prev.lockedParams?.includes(`sacredMode_${mode}`);
          if (isLocked) {
            if (currentSgModes.includes(mode)) newSgModes.push(mode);
          } else {
            if (targetParams.sacredGeometryModes?.includes(mode)) newSgModes.push(mode);
          }
        });
        targetParams.sacredGeometryModes = newSgModes;
      }

      if (targetParams.spiralResonanceModes) {
        const currentResModes = prev.spiralResonanceModes || [];
        const newResModes: SacredGeometryMode[] = [];
        const allModes = SACRED_GEOMETRY_OPTIONS.map(o => o.id as SacredGeometryMode);
        
        allModes.forEach(mode => {
          const isLocked = prev.lockedParams?.includes(`spiralMode_${mode}`);
          if (isLocked) {
            if (currentResModes.includes(mode)) newResModes.push(mode);
          } else {
            if (targetParams.spiralResonanceModes?.includes(mode)) newResModes.push(mode);
          }
        });
        targetParams.spiralResonanceModes = newResModes;
      }
    }

    tweenParams(targetParams, tweenDuration, finalSmoothness);
  }, [tweenParams, getAudioMetrics, audioActive, autoStyleFluidity, autoRandomReactivitySpeed, autoTransitionSmoothness, autoRandomOnEmotionChange]);

  useEffect(() => {
    let intervalId: any;
    
    // Run interval if emotion change is disabled OR if audio is not active (autonomous living fallback)
    if (params.autoRandomMode !== 'none' && (!autoRandomOnEmotionChange || !audioActive)) {
      const effectiveIntervalSec = !audioActive ? Math.min(autoRandomInterval, 4.5) : autoRandomInterval;
      intervalId = setInterval(() => {
        // Pass false so that structural changes (depth, curvature & wave modes) also update smoothly
        generateRandomParams(params.autoRandomMode as any, false);
      }, effectiveIntervalSec * 1000);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [params.autoRandomMode, autoRandomInterval, autoRandomOnEmotionChange, audioActive, generateRandomParams]);

  useEffect(() => {
    let animationFrameId: number;
    let beatCooldown = 0;
    
    const checkEmotion = () => {
      if (params.autoRandomMode !== 'none' && (autoRandomOnEmotionChange || params.autoRandomOnBeat) && audioActive) {
        const now = Date.now();
        const metrics = getAudioMetrics(params.sensitivity, params.freqRange);
        const last = lastMetricsRef.current;
        
        const deltaV = metrics.volume - last.volume;
        const deltaF = Math.abs(metrics.frequency - last.frequency);
        const deltaBass = metrics.bass - last.bass;
        
        const sensitivityFactor = autoEmotionSensitivity / 100;
        const beatSensitivityFactor = autoBeatSensitivity / 100;
        
        const thresholdV = 0.8 - (0.7 * sensitivityFactor);
        const thresholdF = 0.5 - (0.45 * sensitivityFactor);
        const cooldown = 4000 - (3500 * sensitivityFactor);
        const maxWaitTime = 15000 - (10000 * sensitivityFactor); // 5-15 seconds fallback
        
        // Emotion/Style Detection (Slow, structural changes)
        if (autoRandomOnEmotionChange) {
          if (now - last.time > cooldown) {
            if (deltaV > thresholdV) {
              generateRandomParams(params.autoRandomMode as any, false);
              lastMetricsRef.current = { ...metrics, time: now, longTermVolume: last.longTermVolume };
            } else if (deltaF > thresholdF) {
              generateRandomParams(params.autoRandomMode as any, true);
              lastMetricsRef.current = { ...metrics, time: now, longTermVolume: last.longTermVolume };
            } else if (now - last.time > maxWaitTime) {
              // Fallback if no significant emotion change detected for a while
              generateRandomParams(params.autoRandomMode as any, true);
              lastMetricsRef.current = { ...metrics, time: now, longTermVolume: last.longTermVolume };
            }
          }
        }

        // Beat Detection (Fluid, non-thrashing reactive changes)
        if (params.autoRandomOnBeat) {
          const beatThreshold = 0.7 - (0.5 * beatSensitivityFactor); // 0.2 to 0.7
          const minCooldown = 1300 - (650 * beatSensitivityFactor); // 650ms to 1300ms cooldown
          
          if (now - beatCooldown > minCooldown) { 
            // Detect beat primarily from bass, fallback to volume
            const isBeat = (deltaBass > beatThreshold && metrics.bass > 0.45) || 
                           (deltaV > beatThreshold && metrics.volume > 0.55);
                           
            if (isBeat) {
              generateRandomParams(params.autoRandomMode as any, true); // Partial update on beat
              beatCooldown = now;
            }
          }
        }
        
        lastMetricsRef.current.volume = last.volume * 0.95 + metrics.volume * 0.05;
        lastMetricsRef.current.frequency = last.frequency * 0.95 + metrics.frequency * 0.05;
        lastMetricsRef.current.bass = last.bass * 0.95 + metrics.bass * 0.05;
        lastMetricsRef.current.mid = last.mid * 0.95 + metrics.mid * 0.05;
        lastMetricsRef.current.treble = last.treble * 0.95 + metrics.treble * 0.05;
        lastMetricsRef.current.longTermVolume = last.longTermVolume * 0.995 + metrics.volume * 0.005; // Very slow moving average for song parts
      }
      
      animationFrameId = requestAnimationFrame(checkEmotion);
    };
    
    checkEmotion();
    
    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [params.autoRandomMode, autoRandomOnEmotionChange, params.autoRandomOnBeat, audioActive, params.sensitivity, params.freqRange, generateRandomParams, getAudioMetrics, autoEmotionSensitivity, autoBeatSensitivity]);

  const prevAutoRandomModeRef = useRef(params.autoRandomMode);
  useEffect(() => {
    if (params.autoRandomMode !== prevAutoRandomModeRef.current) {
      if (params.autoRandomMode !== 'none') {
        generateRandomParams(params.autoRandomMode as any, false);
      }
      prevAutoRandomModeRef.current = params.autoRandomMode;
    }
  }, [params.autoRandomMode, generateRandomParams]);

  const handleInstallClick = () => {
    if (onOpenInfo) {
      onOpenInfo('updates');
    } else {
      window.open("https://drive.google.com/drive/folders/1bZ8yvbWr7r3eJUdKIQCSSuu-p398mAkn?usp=sharing", "_blank");
    }
  };

  const wakeLockRef = useRef<any>(null);

  useEffect(() => {
    const handleFullScreenChange = async () => {
      const isFull = !!(document.fullscreenElement || (document as any).webkitFullscreenElement);
      setIsFullscreen(isFull);
      
      if (isFull) {
        try {
          if ('wakeLock' in navigator) {
            wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
          }
        } catch (err: any) {
          if (err.name !== 'NotAllowedError') {
            console.warn(`Wake Lock error: ${err.message}`);
          }
        }
      } else {
        if (wakeLockRef.current) {
          wakeLockRef.current.release().then(() => {
            wakeLockRef.current = null;
          }).catch((err: any) => console.error(err));
        }
      }
    };
    document.addEventListener('fullscreenchange', handleFullScreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullScreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullScreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullScreenChange);
      if (wakeLockRef.current) {
         wakeLockRef.current.release().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const doc = document as any;
      setIsFullscreen(!!(doc.fullscreenElement || doc.webkitFullscreenElement));
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    };
  }, []);

  const toggleFullScreen = async () => {
    const electronAPI = (window as any).electronAPI;
    if (electronAPI && electronAPI.toggleFullscreen) {
      electronAPI.toggleFullscreen();
      setIsFullscreen(!isFullscreen);
      return;
    }

    const doc = document as any;
    const docEl = document.documentElement as any;
    const Capacitor = (window as any).Capacitor;

    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen().catch((err: any) => console.error(err));
      } else if (docEl.webkitRequestFullscreen) {
        docEl.webkitRequestFullscreen();
      } else if (Capacitor && Capacitor.isNative) {
        // Fallback for Capacitor/Android if web APIs fail
        const StatusBar = Capacitor.Plugins?.StatusBar;
        if (StatusBar) {
           await StatusBar.hide().catch(() => {});
        }
        setIsFullscreen(true);
      }
    } else {
      if (doc.exitFullscreen) {
        doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      } else if (Capacitor && Capacitor.isNative) {
        const StatusBar = Capacitor.Plugins?.StatusBar;
        if (StatusBar) {
           await StatusBar.show().catch(() => {});
        }
        setIsFullscreen(false);
      }
    }
  };
  
  const handleChange = (key: keyof VisualizerParams, value: number | boolean | string | string[]) => {
    if (typeof value === 'number' && isNaN(value)) return;
    
    if (key === 'autoPilot' && value === true) {
      setParams(prev => ({ 
        ...prev, 
        [key]: value,
        autoTimeDelayMode: Math.random() > 0.5 ? 'smart' : 'custom',
        autoTimeDelay: 1 + Math.random() * 4, // 1-5 seconds
        autoParamRegenMode: 'smooth',
        autoParamRegenDelay: Math.random() * 3, // 0-3 seconds
        autoParamRegenBuffer: 20 + Math.random() * 60, // 20-80%
        autoOptionSaturationAuto: Math.random() > 0.5,
        autoOptionSaturation: 40 + Math.random() * 40, // 40-80
        autoRelationshipMode: Math.random() > 0.5 ? 'empathetic' : 'technical',
        autoOffscreenFade: Math.random() > 0.3 // Mostly true
      }));
    } else {
      setParams(prev => ({ ...prev, [key]: value }));
    }
  };

  const randomizeSection = (section: string) => {
    if (isLocked) {
      onShowSubscription();
      return;
    }
    setParams(prev => {
      const next = { ...prev };
      const isLocked = (key: keyof VisualizerParams) => prev.lockedParams?.includes(key);

      switch (section) {
        case 'background':
          const modes: any[] = ['solid', 'gradient', 'liquid-rainbow', 'crystal-bubbles', 'organic-fade', 'morphing-colors'];
          if (!isLocked('bgMode')) next.bgMode = modes[Math.floor(Math.random() * modes.length)];
          if (!isLocked('bgColors')) next.bgColors = [
            `#${Math.floor(Math.random()*16777215).toString(16).padStart(6, '0')}`,
            `#${Math.floor(Math.random()*16777215).toString(16).padStart(6, '0')}`
          ];
          if (!isLocked('bgSpeed')) next.bgSpeed = Math.random() * 2;
          if (!isLocked('bgVignetteIntensity')) next.bgVignetteIntensity = Math.random();
          break;
        case 'baseGeometry': {
          if (!isLocked('k')) next.k = Math.random() < 0.5 ? (0.988 + Math.random() * 0.009) : (1.002 + Math.random() * 0.011);
          if (!isLocked('iter')) next.iter = Math.floor(1100 + Math.random() * 1100);
          if (!isLocked('zoom')) next.zoom = 0.00018 + Math.random() * 0.0018;
          if (!isLocked('distanceZoom')) next.distanceZoom = 0.25 + Math.random() * 2.0;
          if (!isLocked('spiralThickness')) next.spiralThickness = 0.75 + Math.random() * 2.2;
          if (!isLocked('spiralRenderMode')) {
            next.spiralRenderMode = Math.random() < 0.78 ? 'continuous' : 'dots';
          }
          if (!isLocked('spiralSegmentSize')) next.spiralSegmentSize = Number((0.55 + Math.random() * 1.75).toFixed(2));
          if (!isLocked('spiralSegmentGap')) next.spiralSegmentGap = Number((0.55 + Math.random() * 1.95).toFixed(2));
          break;
        }
        case 'transformation':
          if (!isLocked('psi')) next.psi = Math.random() * Math.PI * 2;
          if (!isLocked('z0_r')) next.z0_r = (Math.random() - 0.5) * 2;
          if (!isLocked('z0_i')) next.z0_i = (Math.random() - 0.5) * 2;
          break;
        case 'color':
          if (!isLocked('baseHue')) next.baseHue = Math.random() * 360;
          if (!isLocked('hueSpeed')) next.hueSpeed = Math.random() * 2;
          if (!isLocked('hueRange')) next.hueRange = Math.random() * 720;
          if (!isLocked('saturation')) next.saturation = 50 + Math.random() * 50;
          if (!isLocked('brightness')) next.brightness = Math.random() * 100;
          if (!isLocked('harmonicSensitivity')) next.harmonicSensitivity = Math.random() * 5;
          if (!isLocked('harmonicDepth')) next.harmonicDepth = Math.random() * 360;
          break;
        case 'reactivity':
          if (!isLocked('sensitivity')) next.sensitivity = Math.random() * 5;
          if (!isLocked('freqRange')) next.freqRange = 0.1 + Math.random() * 0.9;
          if (!isLocked('trail')) next.trail = Math.random();
          break;
        case 'spiralResonance':
          const resModes: SacredGeometryMode[] = ['goldenSpiral', 'flowerOfLife', 'quantumWave', 'torus', 'metatron', 'merkaba', 'platonicSolids', 'sriYantra', 'cymatics', 'vectorEquilibrium', 'treeOfLife', 'yinYang', 'mandala1', 'mandala2', 'mandala3', 'holographicFractal', 'chakras', 'om', 'lotus', 'dharmaChakra'];
          const currentResModes = prev.spiralResonanceModes || [];
          const newResModes: SacredGeometryMode[] = [];
          resModes.forEach(mode => {
            const isModeLocked = prev.lockedParams?.includes(`spiralMode_${mode}`);
            if (isModeLocked) {
              if (currentResModes.includes(mode)) newResModes.push(mode);
            } else {
              if (Math.random() > 0.7) newResModes.push(mode);
            }
          });
          if (newResModes.length === 0 && !prev.lockedParams?.some(k => k.startsWith('spiralMode_'))) {
             newResModes.push(resModes[Math.floor(Math.random() * resModes.length)]);
          }
          next.spiralResonanceModes = newResModes;
          break;
        case 'sacredGeometry':
          const sgModes: SacredGeometryMode[] = ['goldenSpiral', 'flowerOfLife', 'quantumWave', 'torus', 'metatron', 'merkaba', 'platonicSolids', 'sriYantra', 'cymatics', 'vectorEquilibrium', 'treeOfLife', 'yinYang', 'mandala1', 'mandala2', 'mandala3', 'holographicFractal', 'chakras', 'om', 'lotus', 'dharmaChakra'];
          const currentSgModes = prev.sacredGeometryModes || [];
          const newSgModes: SacredGeometryMode[] = [];
          sgModes.forEach(mode => {
            const isModeLocked = prev.lockedParams?.includes(`sacredMode_${mode}`);
            if (isModeLocked) {
              if (currentSgModes.includes(mode)) newSgModes.push(mode);
            } else {
              if (Math.random() > 0.7) newSgModes.push(mode);
            }
          });
          if (newSgModes.length === 0 && !prev.lockedParams?.some(k => k.startsWith('sacredMode_'))) {
             newSgModes.push(sgModes[Math.floor(Math.random() * sgModes.length)]);
          }
          next.sacredGeometryModes = newSgModes;
          if (!isLocked('sgGlobalOpacity')) next.sgGlobalOpacity = Math.random() * 3;
          if (!isLocked('sgGlobalFlowSpeed')) next.sgGlobalFlowSpeed = (Math.random() - 0.5) * 6;
          if (!isLocked('sgGlobalAudioReactivity')) next.sgGlobalAudioReactivity = Math.random() * 5;
          if (!isLocked('sgGlobalViscosity')) next.sgGlobalViscosity = Math.random() * 3;
          if (!isLocked('sgDrawMode')) next.sgDrawMode = 'both';
          break;
        case 'vrAr':
          if (!isLocked('vrDepth')) next.vrDepth = 1 + Math.random() * 99;
          if (!isLocked('vrRadius')) next.vrRadius = Math.random() * 20;
          if (!isLocked('vrThickness')) next.vrThickness = 0.1 + Math.random() * 9.9;
          if (!isLocked('vrDistance')) next.vrDistance = (Math.random() - 0.5) * 40;
          if (!isLocked('arIntensity')) next.arIntensity = Math.random();
          if (!isLocked('arPortalScale')) next.arPortalScale = 0.1 + Math.random() * 19.9;
          if (!isLocked('arPortalPerspectiveIntensity')) next.arPortalPerspectiveIntensity = Math.random() * 5;
          if (!isLocked('arPortalVanishingRadius')) next.arPortalVanishingRadius = Math.random() * 10;
          if (!isLocked('arPortalFade')) next.arPortalFade = Math.random() * 5;
          if (!isLocked('arPortalBending')) next.arPortalBending = Math.random();
          break;
      }
      return next;
    });
  };

  const centerSpiral = () => setParams(prev => ({ ...prev, z0_r: 0, z0_i: 0 }));

  const [presetCategories, setPresetCategories] = useState({
    baseGeometry: true,
    colors: true,
    sacredGeometry: true,
    vrAr: true,
    reactivity: true
  });
  const { 
    cloudPresets, 
    folders,
    createFolder,
    deleteFolder,
    renameFolder,
    movePresetToFolder,
    savePreset, 
    addPresetFromLibrary,
    deletePreset: deleteCloudPresetFromServer, 
    exportPresets,
    importPresets,
    reorderPresets,
    brains,
    selectedBrainId,
    selectedBrain,
    canWriteCurrentBrain,
    neurons,
    currentNeuron,
    syncState,
    syncMessage,
    lastSyncedAt,
    isOnline,
    isLoadingBrains,
    hasLocalDevicePresets,
    selectBrain,
    createBrain,
    refreshBrainsAndSync,
    importLocalPresetsIntoBrain,
  } = usePresets();

  const [showSaveToBrainModal, setShowSaveToBrainModal] = useState(false);
  const [showQuickNewBrain, setShowQuickNewBrain] = useState(false);
  const [quickNewBrainName, setQuickNewBrainName] = useState('');
  const [creatingQuickBrain, setCreatingQuickBrain] = useState(false);
  const [showNeuronsPopover, setShowNeuronsPopover] = useState(false);

  const [isInstalled, setIsInstalled] = useState(false);
  useEffect(() => {
    setIsInstalled(isInstalledApp());
  }, []);

  // Presets & Folders inside Ajustes Automáticos
  const [selectedFolder, setSelectedFolder] = useState<string>(ESSENTIALS_FOLDER_NAME);
  const [folderSearch, setFolderSearch] = useState('');
  const [presetSearch, setPresetSearch] = useState('');
  const [presetCategoryFilter, setPresetCategoryFilter] = useState('all');
  const [presetSortMode, setPresetSortMode] = useState<'custom' | 'name-asc' | 'name-desc' | 'newest' | 'oldest'>('custom');

  const filteredFolders = useMemo(() => {
    if (!folderSearch.trim()) return folders;
    const q = folderSearch.toLowerCase().trim();
    return folders.filter(f => f.toLowerCase().includes(q));
  }, [folders, folderSearch]);

  const [showCreateFolderInput, setShowCreateFolderInput] = useState(false);
  const [newFolderNameInput, setNewFolderNameInput] = useState('');

  const [showSavePresetInput, setShowSavePresetInput] = useState(false);
  const [quickPresetName, setQuickPresetName] = useState('');
  const [quickPresetFolder, setQuickPresetFolder] = useState('');

  const [showLibraryPicker, setShowLibraryPicker] = useState(false);
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryCategory, setLibraryCategory] = useState('all');

  // Selected preset from library to display above the folders bar
  const [internalSelectedLibraryPreset, setInternalSelectedLibraryPreset] = useState<any | null>(null);
  const activeSelectedLibraryPreset = selectedLibraryPreset !== undefined ? selectedLibraryPreset : internalSelectedLibraryPreset;
  const setActiveSelectedLibraryPreset = (preset: any) => {
    setInternalSelectedLibraryPreset(preset);
    if (onSelectLibraryPreset) onSelectLibraryPreset(preset);
  };
  const [targetFolderForSelectedLibraryPreset, setTargetFolderForSelectedLibraryPreset] = useState<string>('');
  const [libraryAddSuccessMessage, setLibraryAddSuccessMessage] = useState<string | null>(null);

  // Modal para inspeccionar detalle de preset (comentarios, música recomendada, ajustes e info)
  const [inspectingPreset, setInspectingPreset] = useState<Preset | any | null>(null);

  const [selectedPresetInfo, setSelectedPresetInfo] = useState<{
    id?: string;
    name: string;
    isFromLibrary?: boolean;
    isEssential?: boolean;
    folder?: string;
    raw?: any;
  } | null>(() => ({
    id: 'essential_rhythmic',
    name: 'Ritmos Musicales',
    isFromLibrary: false,
    isEssential: true,
    folder: ESSENTIALS_FOLDER_NAME
  }));

  useEffect(() => {
    if (selectedLibraryPreset) {
      setSelectedPresetInfo({
        id: selectedLibraryPreset.id,
        name: selectedLibraryPreset.title || selectedLibraryPreset.name,
        isFromLibrary: true,
        isEssential: selectedLibraryPreset.category === 'essentials',
        folder: selectedLibraryPreset.folderPath,
        raw: selectedLibraryPreset
      });
    }
  }, [selectedLibraryPreset]);

  const autoFileImportRef = useRef<HTMLInputElement>(null);

  const filteredAndSortedPresets = useMemo(() => {
    let list = [...cloudPresets];

    // Filter by folder
    if (selectedFolder === 'none') {
      list = list.filter(p => !p.folder);
    } else if (selectedFolder !== 'all') {
      list = list.filter(p => p.folder === selectedFolder);
    }

    // Filter by category
    if (presetCategoryFilter !== 'all') {
      list = list.filter(p => (p.category || 'custom') === presetCategoryFilter);
    }

    // Filter by search query
    if (presetSearch.trim()) {
      const q = presetSearch.toLowerCase();
      list = list.filter(p => 
        p.name.toLowerCase().includes(q) || 
        (p.folder && p.folder.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q))
      );
    }

    // Sorting
    if (presetSortMode === 'name-asc') {
      list.sort((a, b) => a.name.localeCompare(b.name));
    } else if (presetSortMode === 'name-desc') {
      list.sort((a, b) => b.name.localeCompare(a.name));
    } else if (presetSortMode === 'newest') {
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } else if (presetSortMode === 'oldest') {
      list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    }

    return list;
  }, [cloudPresets, selectedFolder, presetCategoryFilter, presetSearch, presetSortMode]);

  const handleMoveFilteredPriority = (presetId: string, direction: 'up' | 'down') => {
    const currentIndex = cloudPresets.findIndex(p => p.id === presetId);
    if (currentIndex === -1) return;
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= cloudPresets.length) return;
    const copy = [...cloudPresets];
    const item = copy[currentIndex];
    copy[currentIndex] = copy[targetIndex];
    copy[targetIndex] = item;
    reorderPresets(copy);
  };

  const handleApplyPresetItem = (preset: Preset) => {
    setSelectedPresetInfo({
      id: preset.id,
      name: preset.name,
      isFromLibrary: preset.id?.startsWith('lib-') || false,
      isEssential: preset.id?.startsWith('essential_') || preset.folder === ESSENTIALS_FOLDER_NAME,
      folder: preset.folder,
      raw: preset
    });
    if (onApplyPreset) {
      onApplyPreset(preset);
    }
    try {
      const rawParsed = typeof preset.params === 'string' ? JSON.parse(preset.params) : preset.params;
      if (rawParsed && typeof rawParsed === 'object') {
        const raw = enrichPresetWithHarmonicStroke(rawParsed, {
          id: preset.id,
          category: preset.category,
          name: preset.name,
        });
        if ((raw as any).sgResonanceModes && !raw.sacredGeometryModes) {
          raw.sacredGeometryModes = (raw as any).sgResonanceModes;
        }
        if ((raw as any).sgResonanceModes && (!raw.spiralResonanceModes || raw.spiralResonanceModes.length === 0)) {
          raw.spiralResonanceModes = (raw as any).sgResonanceModes;
        }
        if (raw.sacredGeometryModes && raw.sacredGeometryModes.length > 0) {
          raw.sacredGeometryEnabled = true;
        }
        if (raw.autoPilotMode === 'genesis') {
          raw.sgAutoResonance = true;
        }
        setParams(prev => sanitizeVisualizerParams({
          ...prev,
          ...raw
        }, prev));

        // Si el preset incluye un modo de regeneración automática, generar valores de inmediato
        if (raw.autoRandomMode && raw.autoRandomMode !== 'none') {
          setTimeout(() => {
            generateRandomParams(raw.autoRandomMode as any, false);
          }, 50);
        }
      }
    } catch (e) {
      console.error("Error parsing preset params", e);
    }
  };

  const handleApplyLibraryPreset = (libPreset: any) => {
    if (!libPreset) return;
    setSelectedPresetInfo({
      id: libPreset.id,
      name: libPreset.title || libPreset.name || 'Preset de Librería',
      isFromLibrary: true,
      isEssential: libPreset.category === 'essentials',
      folder: libPreset.folderPath,
      raw: libPreset
    });
    const presetItem: Preset = {
      id: libPreset.id || 'lib-' + Date.now(),
      name: libPreset.title || libPreset.name || 'Preset de Librería',
      params: typeof libPreset.params === 'string' ? libPreset.params : JSON.stringify(libPreset.params),
      createdAt: Date.now(),
      category: libPreset.category,
    };
    handleApplyPresetItem(presetItem);
  };

  const handleSaveSelectedLibraryPresetToFolder = async () => {
    const libTarget = activeSelectedLibraryPreset || selectedPresetInfo?.raw;
    if (!libTarget) return;
    const folderToSave = targetFolderForSelectedLibraryPreset || (selectedFolder === 'all' || selectedFolder === 'none' ? '' : selectedFolder);
    const title = libTarget.title || libTarget.name;
    const paramsToSave = libTarget.params;
    const categoryToSave = libTarget.category || 'custom';

    await addPresetFromLibrary(title, paramsToSave as any, folderToSave, categoryToSave);
    setSelectedFolder(folderToSave || 'none');
    setLibraryAddSuccessMessage(`¡Preset "${title}" guardado con éxito${folderToSave ? ` en la carpeta "${folderToSave}"` : ' en tu biblioteca'}!`);
    setTimeout(() => {
      setLibraryAddSuccessMessage(null);
      setActiveSelectedLibraryPreset(null);
      setSelectedPresetInfo(prev => prev ? { ...prev, isFromLibrary: false, folder: folderToSave } : null);
    }, 2500);
  };

  const lastActiveAutoModeRef = useRef<VisualizerParams['autoRandomMode']>('rhythmic');
  useEffect(() => {
    if (params.autoRandomMode && params.autoRandomMode !== 'none') {
      lastActiveAutoModeRef.current = params.autoRandomMode;
    }
  }, [params.autoRandomMode]);

  const isAutoModeActive = !!(params.autoRandomMode && params.autoRandomMode !== 'none');

  const handleToggleAutoMode = () => {
    if (isAutoModeActive) {
      handleAutoRandomModeChange('none');
    } else {
      if (selectedPresetInfo?.raw) {
        if (selectedPresetInfo.isFromLibrary) {
          handleApplyLibraryPreset(selectedPresetInfo.raw);
        } else {
          handleApplyPresetItem(selectedPresetInfo.raw);
        }
      } else {
        const presetId = selectedPresetInfo?.id || '';
        let targetMode: VisualizerParams['autoRandomMode'] = lastActiveAutoModeRef.current || 'rhythmic';
        if (presetId === 'essential_dj') targetMode = 'dj';
        else if (presetId === 'essential_sacred') targetMode = 'sacred';
        else if (presetId === 'essential_rainbow') targetMode = 'rainbow';
        else if (presetId === 'essential_astral') targetMode = 'astral';
        else if (presetId === 'essential_smart') targetMode = 'smart';
        else if (presetId === 'essential_random') targetMode = 'random';
        handleAutoRandomModeChange(targetMode);
      }
    }
  };

  const handleQuickSavePreset = async () => {
    if (!quickPresetName.trim()) return;
    setIsSavingPreset(true);
    try {
      await savePreset(
        quickPresetName.trim(), 
        params, 
        quickPresetFolder === 'none' ? '' : quickPresetFolder,
        params.autoRandomMode === 'rhythmic' ? 'rhythmic' : 'custom'
      );
      setQuickPresetName('');
      setShowSavePresetInput(false);
    } finally {
      setIsSavingPreset(false);
    }
  };

  const [presetName, setPresetName] = useState('');
  const [isSavingPreset, setIsSavingPreset] = useState(false);

  const handleMovePriority = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= cloudPresets.length) return;
    const copy = [...cloudPresets];
    const item = copy[index];
    copy[index] = copy[target];
    copy[target] = item;
    reorderPresets(copy);
  };

  const getExportData = () => {
    const exportData: Partial<VisualizerParams> = {};
    if (presetCategories.baseGeometry) {
      exportData.k = params.k; exportData.iter = params.iter; exportData.zoom = params.zoom;
      exportData.distanceZoom = params.distanceZoom; exportData.psi = params.psi;
      exportData.z0_r = params.z0_r; exportData.z0_i = params.z0_i; exportData.spiralThickness = params.spiralThickness;
      exportData.spiralCornerRounding = params.spiralCornerRounding;
      exportData.spiralRenderMode = params.spiralRenderMode;
      exportData.spiralSegmentSize = params.spiralSegmentSize;
      exportData.spiralSegmentGap = params.spiralSegmentGap;
      exportData.spiralHarmonicProportions = params.spiralHarmonicProportions;
    }
    if (presetCategories.colors) {
      exportData.baseHue = params.baseHue; exportData.hueSpeed = params.hueSpeed;
      exportData.hueRange = params.hueRange; exportData.saturation = params.saturation;
      exportData.brightness = params.brightness; exportData.trail = params.trail;
    }
    if (presetCategories.sacredGeometry) {
      exportData.sacredGeometryEnabled = params.sacredGeometryEnabled; exportData.sgTheme = params.sgTheme;
      exportData.sgAutoHarmonic = params.sgAutoHarmonic; exportData.sgAutoResonance = params.sgAutoResonance;
      exportData.sgGlobalOpacity = params.sgGlobalOpacity; exportData.sgGlobalFlowSpeed = params.sgGlobalFlowSpeed;
      exportData.sgGlobalAudioReactivity = params.sgGlobalAudioReactivity; exportData.sgGlobalViscosity = params.sgGlobalViscosity;
      exportData.sgSettings = params.sgSettings; exportData.spiralResonanceModes = params.spiralResonanceModes;
    }
    if (presetCategories.vrAr) {
      exportData.vrMode = params.vrMode; exportData.vrDepth = params.vrDepth; exportData.vrRadius = params.vrRadius;
      exportData.vrThickness = params.vrThickness; exportData.vrDistance = params.vrDistance;
      exportData.arMode = params.arMode; exportData.arPortalMode = params.arPortalMode;
      exportData.arPortalScale = params.arPortalScale; exportData.arPortalPerspectiveIntensity = params.arPortalPerspectiveIntensity;
      exportData.arPortalVanishingRadius = params.arPortalVanishingRadius; exportData.arPortalFade = params.arPortalFade;
      exportData.arPortalBending = params.arPortalBending;
    }
    if (presetCategories.reactivity) {
      exportData.sensitivity = params.sensitivity; exportData.freqRange = params.freqRange;
    }
    return exportData;
  };

  const handleSaveCloudPreset = async () => {
    if (!presetName.trim()) return;
    if (isLocked) {
      onShowSubscription();
      return;
    }
    
    setIsSavingPreset(true);
    try {
      const exportData = getExportData();
      await savePreset(presetName, { ...params, ...exportData });
      setPresetName('');
    } finally {
      setIsSavingPreset(false);
    }
  };

  const handleDeleteCloudPreset = async (id: string) => {
    await deleteCloudPresetFromServer(id);
  };

  const applyPresetData = (json: Partial<VisualizerParams>) => {
    const importData: Partial<VisualizerParams> = {};
    
    if (presetCategories.baseGeometry) {
      if (json.k !== undefined) importData.k = json.k;
      if (json.iter !== undefined) importData.iter = json.iter;
      if (json.zoom !== undefined) importData.zoom = json.zoom;
      if (json.distanceZoom !== undefined) importData.distanceZoom = json.distanceZoom;
      if (json.psi !== undefined) importData.psi = json.psi;
      if (json.z0_r !== undefined) importData.z0_r = json.z0_r;
      if (json.z0_i !== undefined) importData.z0_i = json.z0_i;
      if (json.spiralThickness !== undefined) importData.spiralThickness = json.spiralThickness;
      if (json.spiralCornerRounding !== undefined) importData.spiralCornerRounding = json.spiralCornerRounding;
      if (json.spiralRenderMode !== undefined) importData.spiralRenderMode = json.spiralRenderMode;
      if (json.spiralSegmentSize !== undefined) importData.spiralSegmentSize = json.spiralSegmentSize;
      if (json.spiralSegmentGap !== undefined) importData.spiralSegmentGap = json.spiralSegmentGap;
      if (json.spiralHarmonicProportions !== undefined) importData.spiralHarmonicProportions = json.spiralHarmonicProportions;
    }
    if (presetCategories.colors) {
      if (json.baseHue !== undefined) importData.baseHue = json.baseHue;
      if (json.hueSpeed !== undefined) importData.hueSpeed = json.hueSpeed;
      if (json.hueRange !== undefined) importData.hueRange = json.hueRange;
      if (json.saturation !== undefined) importData.saturation = json.saturation;
      if (json.brightness !== undefined) importData.brightness = json.brightness;
      if (json.trail !== undefined) importData.trail = json.trail;
    }
    if (presetCategories.sacredGeometry) {
      if (json.sacredGeometryEnabled !== undefined) importData.sacredGeometryEnabled = json.sacredGeometryEnabled;
      if (json.sgTheme !== undefined) importData.sgTheme = json.sgTheme;
      if (json.sgAutoHarmonic !== undefined) importData.sgAutoHarmonic = json.sgAutoHarmonic;
      if (json.sgAutoResonance !== undefined) importData.sgAutoResonance = json.sgAutoResonance;
      if (json.sgGlobalOpacity !== undefined) importData.sgGlobalOpacity = json.sgGlobalOpacity;
      if (json.sgGlobalFlowSpeed !== undefined) importData.sgGlobalFlowSpeed = json.sgGlobalFlowSpeed;
      if (json.sgGlobalAudioReactivity !== undefined) importData.sgGlobalAudioReactivity = json.sgGlobalAudioReactivity;
      if (json.sgGlobalViscosity !== undefined) importData.sgGlobalViscosity = json.sgGlobalViscosity;
      if (json.sgSettings !== undefined) {
        importData.sgSettings = { ...DEFAULT_PARAMS.sgSettings };
        for (const key in json.sgSettings) {
          const mode = key as SacredGeometryMode;
          if (importData.sgSettings[mode]) {
            importData.sgSettings[mode] = { ...importData.sgSettings[mode], ...json.sgSettings[mode] };
          }
        }
      }
      if (json.spiralResonanceModes !== undefined) importData.spiralResonanceModes = json.spiralResonanceModes;
    }
    if (presetCategories.vrAr) {
      if (json.vrMode !== undefined) importData.vrMode = json.vrMode;
      if (json.vrDepth !== undefined) importData.vrDepth = json.vrDepth;
      if (json.vrRadius !== undefined) importData.vrRadius = json.vrRadius;
      if (json.vrThickness !== undefined) importData.vrThickness = json.vrThickness;
      if (json.vrDistance !== undefined) importData.vrDistance = json.vrDistance;
      if (json.arMode !== undefined) importData.arMode = json.arMode;
      if (json.arPortalMode !== undefined) importData.arPortalMode = json.arPortalMode;
      if (json.arPortalScale !== undefined) importData.arPortalScale = json.arPortalScale;
      if (json.arPortalPerspectiveIntensity !== undefined) importData.arPortalPerspectiveIntensity = json.arPortalPerspectiveIntensity;
      if (json.arPortalVanishingRadius !== undefined) importData.arPortalVanishingRadius = json.arPortalVanishingRadius;
      if (json.arPortalFade !== undefined) importData.arPortalFade = json.arPortalFade;
      if (json.arPortalBending !== undefined) importData.arPortalBending = json.arPortalBending;
    }
    if (presetCategories.reactivity) {
      if (json.sensitivity !== undefined) importData.sensitivity = json.sensitivity;
      if (json.freqRange !== undefined) importData.freqRange = json.freqRange;
    }

    setParams(prev => sanitizeVisualizerParams(importData, prev));
    setShowPresetModal(false);
  };

  const handleLoadCloudPreset = (preset: Preset) => {
    handleApplyPresetItem(preset);
    setShowPresetModal(false);
  };

  const handleExportPreset = () => {
    const exportData = getExportData();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportData, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "audiomorphic_preset.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
    setShowPresetModal(false);
  };

  const handleImportPreset = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const json = JSON.parse(e.target?.result as string) as Partial<VisualizerParams>;
        applyPresetData(json);
      } catch (err) {
        alert("Error al cargar el preset. Archivo inválido.");
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const renderSaturationLeveler = () => (
    <div className={`bg-black/30 p-2 rounded-lg border border-white/5 space-y-1.5 mb-3 ${isLocked ? 'opacity-50 cursor-pointer' : ''}`} onClick={() => { if (isLocked) onShowSubscription(); }}>
      <div className="flex justify-between items-center">
        <label className="text-[10px] text-gray-300 font-semibold flex items-center gap-1">
          <Activity size={12} className="text-purple-400" /> Nivelador de Saturación {isLocked && <Lock size={10} className="text-yellow-500" />}
        </label>
        <div className="flex items-center gap-1">
          <span className="text-[9px] text-gray-400">Auto</span>
          <input 
            type="checkbox" 
            checked={params.autoOptionSaturationAuto}
            onChange={(e) => {
              if (isLocked) {
                onShowSubscription();
                return;
              }
              handleChange('autoOptionSaturationAuto', e.target.checked);
            }}
            className={`accent-purple-500 w-3 h-3 ${isLocked ? 'cursor-not-allowed' : 'cursor-pointer'}`}
          />
        </div>
      </div>
      {!params.autoOptionSaturationAuto && (
        <div className="pt-1">
          {renderControl("Cantidad (%)", "autoOptionSaturation", 0, 100, 1)}
        </div>
      )}
    </div>
  );

  const renderControl = (
    label: string, 
    key: keyof VisualizerParams, 
    min: number, 
    max: number, 
    step: number,
    icon?: React.ReactNode,
    isAutoControlled: boolean = false,
    needsPremium: boolean = true 
  ) => {
    const isParamLocked = params.lockedParams?.includes(key);
    const isAutoActive = isAutoControlled && params.autoPilot && !isParamLocked;
    const isPremiumLocked = needsPremium && isLocked;

    const handleManualChange = (val: number) => {
      if (typeof val !== 'number' || !Number.isFinite(val)) return;
      if (isPremiumLocked) {
        onShowSubscription();
        return;
      }
      if (isAutoControlled && params.autoPilot && !isParamLocked) {
        setParams(p => ({ ...p, [key]: val, lockedParams: [...(p.lockedParams || []), key] }));
      } else {
        handleChange(key, val);
      }
    };

    const toggleLock = () => {
      if (isPremiumLocked) {
        onShowSubscription();
        return;
      }
      setParams(p => {
        const newLocked = p.lockedParams?.includes(key) 
          ? p.lockedParams.filter(k => k !== key)
          : [...(p.lockedParams || []), key];
        return { ...p, lockedParams: newLocked };
      });
    };

    const rawDefault = DEFAULT_PARAMS[key];
    const safeVal = safeNumber(params[key], typeof rawDefault === 'number' ? rawDefault : min);

    return (
      <div className={`mb-3 transition-colors duration-500 ${isParamLocked ? 'bg-indigo-900/40 border border-indigo-500/50 p-2 rounded-lg' : ''} ${isAutoActive ? 'opacity-70' : 'opacity-100'} ${isPremiumLocked ? 'opacity-80' : 'opacity-100'}`}>
        <div className="flex justify-between items-center mb-1.5 gap-2">
          <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 flex items-center gap-1 sm:gap-2 font-semibold truncate flex-1 cursor-pointer">
            {icon && <span className="text-cyan-300 drop-shadow-[0_0_5px_rgba(0,242,254,0.8)] shrink-0">{icon}</span>}
            <span className="truncate flex items-center gap-2">
              {label}
              {isPremiumLocked && <Star size={12} className="text-yellow-500 shrink-0 fill-current" />}
            </span>
          </label>
          <div className="flex items-center gap-2">
            {isAutoControlled && params.autoPilot && (
              <button onClick={toggleLock} className="text-gray-400 hover:text-white transition-colors" title={isParamLocked ? "Desbloquear autoregeneración" : "Bloquear autoregeneración"}>
                {isParamLocked ? <Lock size = {14} className="text-indigo-400" /> : <Unlock size={14} className="opacity-30" />}
              </button>
            )}
            <input
              type="number"
              step="any"
              value={safeVal.toFixed(3)}
              onChange={(e) => handleManualChange(parseFloat(e.target.value))}
              className="font-mono text-xs text-cyan-200 bg-black/30 border border-white/10 rounded-lg px-2 py-1 focus:border-cyan-400 outline-none text-right w-16 sm:w-20 hover:border-white/30 transition-colors shadow-inner shrink-0"
              readOnly={isPremiumLocked}
              onClick={isPremiumLocked ? onShowSubscription : undefined}
            />
          </div>
        </div>
        <div onClick={isPremiumLocked ? onShowSubscription : undefined} className={isPremiumLocked ? "cursor-pointer" : ""}>
          <LiquidSlider
            value={safeVal}
            onChange={handleManualChange}
            min={min}
            max={max}
            step={step}
            className={isParamLocked ? 'locked' : ''}
            disabled={isPremiumLocked}
          />
        </div>
      </div>
    );
  };

  const renderSgControl = (
    label: string, 
    key: keyof SacredGeometrySettings, 
    min: number, 
    max: number, 
    step: number,
    needsPremium: boolean = true
  ) => {
    const fallbackSg = DEFAULT_PARAMS.sgSettings[selectedSgEditMode] || DEFAULT_PARAMS.sgSettings.flowerOfLife;
    const rawSgVal = params.sgSettings?.[selectedSgEditMode]?.[key];
    const value = safeNumber(rawSgVal, typeof fallbackSg[key] === 'number' ? (fallbackSg[key] as number) : min);
    const isPremiumLocked = needsPremium && isLocked;
    return (
      <div className={`mb-3 transition-colors duration-500 ${isPremiumLocked ? 'opacity-60' : 'opacity-100'}`}>
        <div className="flex justify-between items-center mb-1.5 gap-2">
          <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 flex items-center gap-1 sm:gap-2 font-semibold truncate flex-1">
            <span className="truncate flex items-center gap-1">
              {label}
              {isPremiumLocked && <Star size={12} className="text-yellow-500 cursor-pointer fill-current" onClick={onShowSubscription} />}
            </span>
          </label>
          <input
            type="number"
            step="any"
            value={value.toFixed(3)}
            onChange={(e) => {
              if (isPremiumLocked) {
                onShowSubscription();
                return;
              }
              const val = parseFloat(e.target.value);
              if (isNaN(val)) return;
              setParams(prev => ({
                ...prev,
                sgSettings: {
                  ...prev.sgSettings,
                  [selectedSgEditMode]: {
                    ...prev.sgSettings[selectedSgEditMode],
                    [key]: val
                  }
                }
              }));
            }}
            className="font-mono text-xs text-emerald-200 bg-black/30 border border-white/10 rounded-lg px-2 py-1 focus:border-emerald-400 outline-none text-right w-16 sm:w-20 hover:border-white/30 transition-colors shadow-inner shrink-0"
            readOnly={isPremiumLocked}
            onClick={isPremiumLocked ? onShowSubscription : undefined}
          />
        </div>
        <div onClick={isPremiumLocked ? onShowSubscription : undefined} className={isPremiumLocked ? "cursor-pointer" : ""}>
          <LiquidSlider
            value={value}
            onChange={(val) => {
              if (isPremiumLocked) {
                onShowSubscription();
                return;
              }
              setParams(prev => ({
                ...prev,
                sgSettings: {
                  ...prev.sgSettings,
                  [selectedSgEditMode]: {
                    ...prev.sgSettings[selectedSgEditMode],
                    [key]: val
                  }
                }
              }));
            }}
            min={min}
            max={max}
            step={step}
            className="liquid-slider-emerald"
            disabled={isPremiumLocked}
          />
        </div>
      </div>
    );
  };

  return (
    <>
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="neon-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00f2fe" />
            <stop offset="100%" stopColor="#4facfe" />
          </linearGradient>
          <linearGradient id="emerald-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0ba360" />
            <stop offset="100%" stopColor="#3cba92" />
          </linearGradient>
          <linearGradient id="pink-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ff0844" />
            <stop offset="100%" stopColor="#ffb199" />
          </linearGradient>
          <linearGradient id="indigo-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#c084fc" />
          </linearGradient>
        </defs>
      </svg>
      <div
        className="liquid-panel menu-audio-rim w-full h-full flex-1 flex flex-col relative z-10 overflow-hidden"
        style={{ '--menu-transparency': params.menuTransparency } as React.CSSProperties}
      >
        {/* ROW 1: BALANCED STARSEED OS HEADER */}
        <div className="crystal-depth-bar px-3 sm:px-6 py-2.5 sm:py-3 border-b border-white/10 flex justify-between items-center bg-black/25 gap-2.5 shrink-0 relative z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 starseed-app-squircle p-0.5 shrink-0 flex items-center justify-center">
              <img
                src="./starseed/app-icons/audiomorphic.png"
                alt="Audiomorphic"
                className="w-full h-full object-cover rounded-[20%]"
              />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-2xl font-extrabold starseed-text-gradient tracking-wider truncate">
                Audiomorphic
              </h1>
              <p className="text-[9px] sm:text-[11px] morph-accent-text font-medium tracking-wide truncate hidden xs:block">
                Recurrencia Compleja Sonora · StarSeed OS
              </p>
            </div>
          </div>

          {/* Center: Cerebro / Autónomo status pill */}
          <div className="hidden lg:flex items-center justify-center flex-1 min-w-0 px-2">
            <button
              type="button"
              onClick={() => (user ? setShowPresetModal(true) : setAuthModalOpen(true))}
              className="morph-pill px-3.5 py-1.5 text-xs font-semibold flex items-center gap-2 max-w-[260px] cursor-pointer hover:brightness-110 transition-opacity"
              title={
                user
                  ? `Cerebro activo: ${selectedBrain?.name || 'Personal'} (${isOnline ? `${neurons.filter((n) => n.isOnline).length} neurona(s) en línea` : 'Modo autónomo offline'})`
                  : 'Modo autónomo local — Conectar cuenta StarSeed OS'
              }
            >
              <StarSeedSymbol size="xs" glow />
              <span className="truncate">
                {user ? (selectedBrain?.name || 'Cerebro') : 'StarSeed · Autónomo Local'}
              </span>
              {user && (
                <span className="text-[10px] opacity-85 font-mono shrink-0">
                  {isOnline ? `${neurons.filter((n) => n.isOnline).length}N` : 'Offline'}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {(gyroSupported || onToggleTilt || onSetGyroMode) && (
              <button
                ref={gyroBtnRef}
                type="button"
                aria-haspopup="dialog"
                aria-expanded={showGyroPopover}
                onClick={() => {
                  if (!onSetGyroMode) {
                    if (needsGyroPermission && onRequestGyro) {
                      void onRequestGyro();
                    } else {
                      onToggleTilt?.();
                    }
                    return;
                  }
                  if (needsGyroPermission && onRequestGyro && (gyroMode === 'ui' || gyroMode === 'full3d')) {
                    void onRequestGyro();
                  }
                  if (!showGyroPopover) {
                    updateGyroPopoverPos();
                  }
                  setShowGyroPopover((prev) => !prev);
                }}
                className={`liquid-bubble p-2 sm:px-3.5 sm:py-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  gyroMode === 'camera'
                    ? 'text-emerald-200'
                    : gyroMode === 'full3d'
                    ? 'text-cyan-200'
                    : gyroMode === 'ui'
                    ? 'morph-accent-text'
                    : 'text-slate-400'
                }`}
                title="Configurar perspectiva 3D por rotación angular o cámara"
              >
                {gyroMode === 'camera' ? (
                  <Camera size={15} className="shrink-0 text-emerald-300 icon-neon" />
                ) : gyroMode === 'full3d' ? (
                  <Layers size={15} className="shrink-0 text-cyan-300 icon-neon" />
                ) : (
                  <Compass size={15} className="shrink-0" />
                )}
                <span className="hidden sm:inline">
                  {gyroMode === 'camera'
                    ? cameraTelemetry?.found
                      ? `Cámara 3D · ${cameraTelemetry.distanceCm}cm`
                      : 'Cámara 3D'
                    : gyroMode === 'full3d'
                    ? 'Escena 3D'
                    : gyroMode === 'ui'
                    ? 'Menú 3D'
                    : '3D Fijo'}
                </span>
                <ChevronDown
                  size={13}
                  className={`shrink-0 opacity-75 transition-transform duration-200 ${
                    showGyroPopover ? 'rotate-180' : ''
                  }`}
                />
              </button>
            )}

            {showGyroPopover &&
              typeof document !== 'undefined' &&
              ReactDOM.createPortal(
                <div
                  ref={gyroPopoverRef}
                  role="dialog"
                  aria-label="Perspectiva y Rotación 3D"
                  style={{
                    position: 'fixed',
                    top: gyroPopoverPos.top,
                    left: gyroPopoverPos.left,
                    width: gyroPopoverPos.width,
                    maxHeight: `calc(100dvh - ${gyroPopoverPos.top + 14}px)`,
                    zIndex: 99999,
                  }}
                  className="liquid-panel gyro-3d-floating-window p-3.5 overflow-y-auto custom-scrollbar space-y-3 animate-in fade-in slide-in-from-top-2 text-white"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  {/* Encabezado rediseñado con horizonte angular 3D en vivo */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="relative w-9 h-9 rounded-full bg-black/55 border border-white/15 shrink-0 flex items-center justify-center overflow-hidden shadow-inner"
                        title="Indicador de ángulo y perspectiva en tiempo real"
                      >
                        <div className="absolute inset-x-1.5 h-px bg-white/15" />
                        <div className="absolute inset-y-1.5 w-px bg-white/15" />
                        <div
                          className="w-2.5 h-2.5 rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.9)]"
                          style={{
                            transform:
                              gyroMode === 'off'
                                ? 'translate3d(0, 0, 0)'
                                : 'translate3d(calc(var(--crystal-nx, 0) * 10px), calc(var(--crystal-ny, 0) * 10px), 0)',
                          }}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold tracking-wide uppercase starseed-text-gradient truncate">
                            Perspectiva y Rotación 3D
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-300/80 mt-0.5 truncate">
                          {gyroMode === 'camera'
                            ? 'Seguimiento espacial por cámara en tiempo real'
                            : gyroMode === 'off'
                            ? 'Perspectiva desactivada (plano fijo)'
                            : gyroActive
                            ? 'Sensor angular del dispositivo activo'
                            : needsGyroPermission
                            ? 'Pulsa un modo para activar el sensor angular'
                            : 'Rotación angular orgánica y profundidad activa'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onRecalibrateGyro && gyroMode !== 'off' && (
                        <button
                          type="button"
                          onClick={() => onRecalibrateGyro()}
                          className="morph-btn-glass px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          title="Fijar el ángulo actual como punto neutro"
                        >
                          <Target size={11} className="morph-accent-text" />
                          <span>Centrar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowGyroPopover(false)}
                        className="liquid-bubble p-1.5 text-slate-300 hover:text-white cursor-pointer"
                        aria-label="Cerrar selector de perspectiva"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  </div>

                  {/* 3 modos directos de rotación angular y perspectiva */}
                  <div className="space-y-2">
                    {/* OPCIÓN 1: Relieve en Menú y Controles */}
                    <button
                      type="button"
                      onClick={() => {
                        void onSetGyroMode?.('ui');
                      }}
                      className={`w-full text-left p-2.5 rounded-2xl transition-opacity cursor-pointer flex items-start gap-2.5 ${
                        gyroMode === 'ui' ? 'morph-tab-active' : 'morph-btn-glass opacity-90 hover:opacity-100'
                      }`}
                    >
                      <div className="p-2 rounded-xl bg-cyan-500/20 border border-cyan-300/35 shrink-0 mt-0.5">
                        <Sparkles size={15} className="text-cyan-200" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-white">
                            1. Relieve en Menú y Controles
                          </span>
                          {gyroMode === 'ui' && (
                            <span className="text-[9px] px-2 py-0.5 rounded-full bg-cyan-400/25 border border-cyan-300/50 text-cyan-100 font-bold">
                              Activo
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-200/80 leading-snug mt-0.5">
                          Inclina suavemente paneles, botones y reflejos de borde según la rotación angular del dispositivo o puntero, manteniendo la escena visual plana.
                        </p>
                      </div>
                    </button>

                    {/* OPCIÓN 2: Profundidad 3D en Espiral y Capas */}
                    <button
                      type="button"
                      onClick={() => {
                        void onSetGyroMode?.('full3d');
                      }}
                      className={`w-full text-left p-2.5 rounded-2xl transition-opacity cursor-pointer flex items-start gap-2.5 ${
                        gyroMode === 'full3d' ? 'morph-tab-active' : 'morph-btn-glass opacity-90 hover:opacity-100'
                      }`}
                    >
                      <div className="p-2 rounded-xl bg-purple-500/20 border border-purple-300/35 shrink-0 mt-0.5">
                        <Layers size={15} className="text-purple-200" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-white">
                            2. Profundidad 3D en Espiral y Capas
                          </span>
                          {gyroMode === 'full3d' && (
                            <span className="text-[9px] px-2 py-0.5 rounded-full bg-purple-400/25 border border-purple-300/50 text-purple-100 font-bold">
                              Activo
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-200/80 leading-snug mt-0.5">
                          El túnel de la espiral, las capas geométricas y el fondo siguen naturalmente el ángulo de rotación, adaptando la profundidad al zoom y modo automático.
                        </p>
                      </div>
                    </button>

                    {/* OPCIÓN 3: Seguimiento Espacial por Cámara */}
                    <button
                      type="button"
                      onClick={() => {
                        void onSetGyroMode?.('camera');
                      }}
                      className={`w-full text-left p-2.5 rounded-2xl transition-opacity cursor-pointer flex items-start gap-2.5 ${
                        gyroMode === 'camera' ? 'morph-tab-active' : 'morph-btn-glass opacity-90 hover:opacity-100'
                      }`}
                    >
                      <div className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-300/35 shrink-0 mt-0.5">
                        <Camera size={15} className="text-emerald-200" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-white">
                            3. Seguimiento Espacial por Cámara
                          </span>
                          {gyroMode === 'camera' && (
                            <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-400/25 border border-emerald-300/50 text-emerald-100 font-bold">
                              Activo
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-200/80 leading-snug mt-0.5">
                          Detecta rostro, distancia Z y desplazamiento lateral frente a la pantalla para proyectar perspectiva volumétrica en vivo en todo el espacio 3D.
                        </p>
                      </div>
                    </button>
                  </div>

                  {/* Telemetría en vivo de Cámara 3D cuando la Opción 3 está seleccionada */}
                  {gyroMode === 'camera' && (
                    <div className="p-2.5 rounded-2xl bg-black/45 border border-emerald-400/30 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              cameraError
                                ? 'bg-red-400'
                                : cameraTelemetry?.found
                                ? 'bg-emerald-400 animate-pulse'
                                : cameraActive
                                ? 'bg-amber-300 animate-pulse'
                                : 'bg-slate-400'
                            }`}
                          />
                          <span className="text-[11px] font-bold text-emerald-100">
                            {cameraError
                              ? 'Cámara bloqueada o no disponible'
                              : cameraTelemetry?.found
                              ? cameraTelemetry.personOnly
                                ? 'Persona detectada en escena'
                                : 'Rostro y profundidad sincronizados'
                              : cameraActive
                              ? 'Buscando rostro frente a pantalla...'
                              : 'Iniciando seguimiento por cámara...'}
                          </span>
                        </div>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-200">
                          {cameraTelemetry?.found ? 'En vivo' : 'Cámara 3D'}
                        </span>
                      </div>

                      {/* Vista previa de Cámara 3D en vivo con máscara facial holográfica */}
                      <FaceMaskPreview
                        stream={cameraStream ?? null}
                        faceMaskRef={faceMaskRef}
                        cameraError={cameraError}
                        onRetryCamera={onRetryCamera}
                        aspectClass="aspect-[16/10]"
                      />

                      {!cameraError && (
                        <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[10px]">
                          <div className="p-1.5 rounded-xl bg-white/5 border border-white/10">
                            <div className="text-[9px] text-slate-400">Profundidad Z</div>
                            <div className="font-bold text-emerald-200">
                              {cameraTelemetry?.distanceCm ?? 58} cm
                            </div>
                          </div>
                          <div className="p-1.5 rounded-xl bg-white/5 border border-white/10">
                            <div className="text-[9px] text-slate-400">Posición X / Y</div>
                            <div className="font-bold text-cyan-200">
                              {(cameraTelemetry?.xCm ?? 0) >= 0 ? '+' : ''}
                              {cameraTelemetry?.xCm ?? 0} / {(cameraTelemetry?.yCm ?? 0) >= 0 ? '+' : ''}
                              {cameraTelemetry?.yCm ?? 0}cm
                            </div>
                          </div>
                          <div className="p-1.5 rounded-xl bg-white/5 border border-white/10">
                            <div className="text-[9px] text-slate-400">Ángulo Giro / Cab.</div>
                            <div className="font-bold text-purple-200">
                              {cameraTelemetry?.yawDeg ?? 0}° / {cameraTelemetry?.pitchDeg ?? 0}°
                            </div>
                          </div>
                        </div>
                      )}

                      {availableCameras.length > 1 && onSelectCamera && (
                        <div className="pt-1">
                          <select
                            aria-label="Seleccionar cámara para seguimiento 3D"
                            value={selectedCameraId}
                            onChange={(e) => onSelectCamera(e.target.value)}
                            className="liquid-select-native !py-1.5 !text-xs"
                          >
                            <option value="">Automática (gran angular si existe)</option>
                            {availableCameras.map((cam, idx) => (
                              <option key={cam.deviceId} value={cam.deviceId}>
                                {cam.label || `Cámara ${idx + 1}`}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Control de amplitud angular + botón de fijar/apagar */}
                  <div className="pt-1 space-y-2 border-t border-white/10">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-200">
                        Amplitud de Perspectiva
                      </span>
                      <span className="font-mono font-bold morph-accent-text">
                        {Math.round(gyroIntensity * 100)}%
                      </span>
                    </div>
                    <LiquidSlider
                      value={Math.round(gyroIntensity * 100)}
                      min={45}
                      max={160}
                      step={5}
                      disabled={gyroMode === 'off'}
                      onChange={(val) => onSetGyroIntensity?.(val / 100)}
                    />

                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          void onSetGyroMode?.(gyroMode === 'off' ? 'ui' : 'off');
                        }}
                        className={`w-full py-1.5 px-3 rounded-full text-[11px] font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
                          gyroMode === 'off' ? 'morph-btn-primary' : 'morph-btn-glass text-slate-300'
                        }`}
                      >
                        <Compass size={12} />
                        <span>
                          {gyroMode === 'off'
                            ? 'Activar Movimiento 3D'
                            : 'Fijar Vista (Desactivar Giro)'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>,
                document.body
              )}

            <LanguageMenu />

            <button
              onClick={toggleAudio}
              className={`liquid-bubble px-3 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer ${
                audioActive 
                  ? 'text-red-300 shadow-[0_0_15px_rgba(239,68,68,0.4)] border-red-500/40 bg-red-950/30' 
                  : 'morph-accent-text hover:text-white'
              }`}
              title={audioActive ? 'Detener captura de audio' : 'Iniciar captura de audio'}
            >
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${audioActive ? 'bg-red-400 animate-pulse' : 'bg-cyan-400'}`} />
              <span className="hidden xs:inline">{audioActive ? 'Detener Audio' : 'Iniciar Audio'}</span>
              <span className="xs:hidden">{audioActive ? 'Detener' : 'Audio'}</span>
            </button>

            <button
              onClick={toggleFullScreen}
              className="liquid-bubble p-2 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-bold flex items-center gap-1.5 text-purple-200 hover:text-white cursor-pointer"
              title="Alternar Pantalla Completa (F11)"
            >
              {isFullscreen ? <Minimize className="w-4 h-4 sm:w-5 sm:h-5 icon-neon" /> : <Maximize className="w-4 h-4 sm:w-5 sm:h-5 icon-neon" />}
              <span className="hidden md:inline">Pantalla</span>
            </button>

            {onClose && (
              <button
                onClick={() => {
                  setShowGyroPopover(false);
                  onClose();
                }}
                className="liquid-bubble p-2 sm:px-3 sm:py-2 text-red-400 hover:text-red-300 border-red-500/30 cursor-pointer"
                title="Cerrar Menú"
                aria-label="Cerrar Menú"
              >
                <X className="w-4 h-4 sm:w-5 sm:h-5 icon-neon" />
              </button>
            )}
          </div>
        </div>

        {/* ROW 2: RESPONSIVE TOOLBAR & AUDIO ROUTING (single scrollable row on mobile, wrapped on desktop) */}
        <div className="crystal-depth-bar px-2.5 sm:px-5 py-1.5 sm:py-2 border-b border-white/10 bg-black/35 flex flex-nowrap lg:flex-wrap items-center justify-start lg:justify-between gap-2 overflow-x-auto no-scrollbar shrink-0 relative z-10">
          {/* Quick Hub & Presets Buttons */}
          <div className="flex flex-nowrap lg:flex-wrap items-center justify-start gap-1.5 sm:gap-2 py-0.5 shrink-0">
            {onOpenLive && (
              <button
                type="button"
                onClick={() => onOpenLive(liveSession ? 'room' : 'discover')}
                className={`liquid-bubble px-3 py-1.5 flex items-center gap-1.5 text-xs font-bold shrink-0 cursor-pointer ${
                  liveSession
                    ? 'text-rose-200 border-rose-400/50 bg-rose-500/15'
                    : 'text-cyan-200 hover:text-white'
                }`}
                title="Transmisiones En Vivo: Estaciones y Canales P2P (StarSeed + Omnifrecuencias)"
              >
                <Radio size={14} className={liveSession ? 'text-rose-400 animate-pulse' : 'text-cyan-300'} />
                <span>{liveSession ? 'En Vivo ●' : 'En Vivo'}</span>
              </button>
            )}
            {onOpenInfo && (
              <>
                <button
                  onClick={() => onOpenInfo('guide')}
                  className="liquid-bubble px-3 py-1.5 text-cyan-200 hover:text-white flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer"
                  title="Información & Ciencia"
                >
                  <Info size={14} className="morph-accent-text" />
                  <span>Info</span>
                </button>
                <button
                  onClick={() => onOpenInfo('ecosystem')}
                  className="liquid-bubble px-3 py-1.5 text-slate-100 hover:text-white flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer"
                  title="Explorar Ecosistema StarSeed y aplicaciones conectadas"
                >
                  <StarSeedSymbol size="xs" glow />
                  <span>Ecosistema</span>
                </button>
                <button
                  onClick={() => onOpenInfo('donations')}
                  className="liquid-bubble px-3 py-1.5 text-amber-300 hover:text-amber-200 flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer"
                  title="Donaciones Opcionales & Tarjeta 3D"
                >
                  <Heart size={14} className="text-amber-400" fill="currentColor" />
                  <span>Donar</span>
                </button>
                {!isInstalled && (
                  <button
                    onClick={() => onOpenInfo('updates')}
                    className="liquid-bubble px-3 py-1.5 text-emerald-300 hover:text-emerald-200 flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer"
                    title="Instaladores para Android, Windows, Mac y Linux"
                  >
                    <Download size={14} className="text-emerald-400" />
                    <span>Apps</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => (user ? setShowPresetModal(true) : setAuthModalOpen(true))}
              className="lg:hidden morph-pill px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
              title={
                user
                  ? `Cerebro activo: ${selectedBrain?.name || 'Personal'} (${isOnline ? `${neurons.filter((n) => n.isOnline).length} neurona(s) en línea` : 'Modo autónomo offline'})`
                  : 'Modo autónomo local — Conectar cuenta StarSeed OS'
              }
            >
              <StarSeedSymbol size="xs" glow />
              <span className="max-w-[115px] truncate">
                {user ? (selectedBrain?.name || 'Cerebro') : 'Autónomo Local'}
              </span>
              {user && (
                <span className="text-[10px] opacity-80 font-mono">
                  {isOnline ? `${neurons.filter((n) => n.isOnline).length}N` : 'Offline'}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowSaveToBrainModal(true)}
              className="morph-btn-primary px-3 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-bold shrink-0 cursor-pointer"
              title="Guardar ajuste actual en un Cerebro y Folder específico de StarSeed OS"
            >
              <Cloud size={14} className="shrink-0" />
              <span>Guardar en Cerebro</span>
            </button>
            <button
              onClick={() => setShowPresetModal(true)}
              className="liquid-bubble px-3 py-1.5 text-yellow-200 hover:text-white flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer"
              title="Guardar / Cargar Ajustes y Presets"
            >
              <Save size={14} className="icon-neon" />
              <span>Presets</span>
            </button>

            <button
              onClick={() => setParams(DEFAULT_PARAMS)}
              className="liquid-bubble p-1.5 text-red-400 hover:text-red-300 shrink-0 cursor-pointer"
              title="Restaurar Valores por Defecto"
            >
              <RotateCcw size={14} className="icon-neon" />
            </button>
          </div>

          {/* Audio Inputs, Outputs & Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap shrink-0">
            <div className="flex bg-black/60 rounded-full p-0.5 border border-white/10 shrink-0">
              <button
                onClick={() => handleChange('audioSource', 'microphone')}
                className={`px-3 py-1 text-xs font-bold rounded-full transition-opacity cursor-pointer ${
                  params.audioSource === 'microphone' 
                    ? 'morph-tab-active' 
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                Mic
              </button>
              <button
                onClick={() => handleChange('audioSource', 'system')}
                className={`px-3 py-1 text-xs font-bold rounded-full transition-opacity cursor-pointer ${
                  params.audioSource === 'system' 
                    ? 'morph-tab-active' 
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                Dispositivo
              </button>
            </div>

            {params.audioSource === 'microphone' && audioDevices.length > 0 && (
              <div className="w-[130px] sm:w-[160px]" title="Dispositivo de Entrada (Micrófono)">
                <LiquidSelect
                  value={selectedAudioDeviceId}
                  onChange={(val) => onAudioDeviceChange?.(val)}
                  options={audioDevices.map(device => ({
                    value: device.deviceId,
                    label: device.label || `Mic ${device.deviceId.slice(0, 5)}`
                  }))}
                />
              </div>
            )}

            {params.audioSource === 'system' && outputAudioDevices.length > 0 && (
              <div className="w-[130px] sm:w-[160px]" title="Salida de Audio (Altavoces / Auriculares / Bluetooth)">
                <LiquidSelect
                  value={selectedOutputAudioDeviceId}
                  onChange={(val) => onOutputAudioDeviceChange?.(val)}
                  options={outputAudioDevices.map(device => ({
                    value: device.deviceId,
                    label: `🔊 ${device.label || `Salida ${device.deviceId.slice(0, 5)}`}`
                  }))}
                />
              </div>
            )}

            <ProfileMenu 
              subscriptionTier={subscriptionTier}
              trialEndTime={trialEndTime}
              onShowPresets={() => setShowPresetModal(true)}
              onShowSubscription={() => onOpenInfo ? onOpenInfo('donations') : onShowSubscription()}
              onLoadPreset={(preset) => handleApplyPresetItem(preset)}
            />
          </div>
        </div>

        <div className="p-2.5 md:p-4 overflow-y-auto flex-1 min-h-0 liquid-scroll relative z-10">
          {liveSession && onOpenLive && (
            <div className="max-w-6xl mx-auto mb-3 px-3 py-2 rounded-2xl border border-cyan-400/40 bg-black/55 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0" />
                <span className="font-bold text-white truncate">
                  {liveSession.kind === 'station' ? 'Estación:' : 'Canal Interactivo:'} {liveSession.title}
                </span>
                <span className="text-[11px] font-mono text-cyan-200 shrink-0">
                  {liveTelemetry?.clockPrecisionMs != null ? `±${liveTelemetry.clockPrecisionMs}ms` : 'Mesh P2P'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenLive('audio')}
                  className="liquid-bubble px-2.5 py-1 text-[11px] font-semibold text-cyan-200 cursor-pointer"
                >
                  Audio & Cola
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLive('room')}
                  className="morph-btn-primary px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
                >
                  Abrir Sala
                </button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 items-start gap-3 md:gap-4 max-w-6xl mx-auto">
            <div className="space-y-4 min-w-0">
            
            {/* Ajustes Automáticos Section */}
            <div className="liquid-section">
               <div className="flex justify-between items-center mb-4">
                 <h3 className="text-lg font-bold neon-text flex items-center gap-2">
                  <Shuffle className="w-5 h-5 icon-neon" /> 
                  Ajustes Automáticos
                </h3>
               </div>
               
               <div className="space-y-4">
                  {/* Estado y Control del Modo Automático Activo */}
                  {(() => {
                    const cleanedPresetName = (selectedPresetInfo?.name || '')
                      .replace(/\s*\(Audiomorphic Essentials\)\s*/i, '')
                      .trim();
                    const modeLabel =
                      AUTO_MODE_LABELS[params.autoRandomMode || 'none'] ||
                      params.autoRandomMode ||
                      'Apagado';
                    const activeDisplayName =
                      cleanedPresetName ||
                      (isAutoModeActive ? modeLabel : 'Sin preset seleccionado');
                    const showModeSubtitle =
                      isAutoModeActive &&
                      cleanedPresetName !== '' &&
                      cleanedPresetName.toLowerCase() !== modeLabel.toLowerCase();

                    return (
                      <div className="mb-4">
                        <div
                          className={`crystal-depth-card p-3 rounded-2xl border backdrop-blur-md transition-all duration-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isAutoModeActive || selectedPresetInfo
                              ? 'bg-gradient-to-br from-slate-900/80 via-purple-950/45 to-cyan-950/35 border-cyan-400/40 shadow-[0_0_24px_rgba(6,182,212,0.14),inset_0_1px_0_rgba(255,255,255,0.08)]'
                              : 'bg-black/45 border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {/* Switch principal del Modo Automático */}
                            <div
                              onClick={handleToggleAutoMode}
                              className={`liquid-switch shrink-0 cursor-pointer ${isAutoModeActive ? 'active' : ''}`}
                              title={isAutoModeActive ? 'Apagar modo automático' : 'Encender modo automático seleccionado'}
                              role="switch"
                              aria-checked={isAutoModeActive}
                            >
                              <div className="liquid-switch-thumb"></div>
                            </div>

                            <div className="min-w-0 flex-1">
                              {/* Eyebrow + estado */}
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] uppercase tracking-[0.14em] text-white/55 font-bold">
                                  Modo Automático
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${
                                    isAutoModeActive
                                      ? 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40 shadow-[0_0_10px_rgba(34,211,238,0.18)]'
                                      : 'bg-white/5 text-slate-400 border-white/10'
                                  }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isAutoModeActive ? 'bg-cyan-300 animate-pulse' : 'bg-slate-500'
                                    }`}
                                  />
                                  <span>{isAutoModeActive ? 'Activo' : 'Apagado'}</span>
                                </span>
                              </div>

                              {/* Nombre único del preset o modo + una sola insignia de origen */}
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <span
                                  className={`text-sm font-bold tracking-tight truncate max-w-[220px] sm:max-w-xs ${
                                    isAutoModeActive ? 'text-white' : 'text-white/65'
                                  }`}
                                >
                                  {activeDisplayName}
                                </span>
                                {showModeSubtitle && (
                                  <span className="text-[11px] font-medium text-cyan-300/80">
                                    · {modeLabel}
                                  </span>
                                )}
                                {selectedPresetInfo?.isFromLibrary ? (
                                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-400/35 font-semibold">
                                    🌐 Librería
                                  </span>
                                ) : selectedPresetInfo?.isEssential ? (
                                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-200 border border-cyan-400/35 font-semibold">
                                    ✨ Esencial
                                  </span>
                                ) : selectedPresetInfo?.folder ? (
                                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-white/10 text-gray-200 border border-white/15 font-semibold">
                                    📁 {selectedPresetInfo.folder}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          {/* Botones de Acción Superior */}
                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            {/* Si es un preset de librería que aún no está guardado, botón directo de guardar */}
                            {selectedPresetInfo?.isFromLibrary && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveSelectedLibraryPreset(selectedPresetInfo.raw);
                                  handleSaveSelectedLibraryPresetToFolder();
                                }}
                                className="morph-btn-primary px-2.5 py-1.5 rounded-xl text-[10px] font-bold cursor-pointer flex items-center gap-1"
                                title="Guardar este preset de la librería a tu biblioteca"
                              >
                                <Bookmark size={11} className="text-white" />
                                <span>+ A mi Biblioteca</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setSelectedFolder(ESSENTIALS_FOLDER_NAME)}
                              className="morph-btn-glass px-2.5 py-1.5 rounded-xl text-cyan-100 text-[10px] font-semibold cursor-pointer flex items-center gap-1"
                              title="Abrir carpeta Audiomorphic Essentials"
                            >
                              <FolderOpen size={11} className="morph-accent-text" />
                              <span>Ver Essentials</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (isAutoModeActive) {
                                  generateRandomParams(params.autoRandomMode as any, false);
                                } else {
                                  handleToggleAutoMode();
                                }
                              }}
                              className={`liquid-bubble p-2 sm:p-2.5 flex items-center justify-center cursor-pointer ${
                                isAutoModeActive ? 'text-purple-200' : 'text-cyan-200'
                              }`}
                              title={isAutoModeActive ? 'Regenerar Valores Inmediatos' : 'Encender Modo Automático'}
                            >
                              <RotateCw size={16} className={isAutoModeActive ? 'animate-spin-slow' : ''} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Presets */}
                  <div className="quantum-glass p-3.5 rounded-2xl border border-white/15">
                    {/* StarSeed OS Cerebro & Neuronas Sync Bar */}
                    <div className="mb-3 p-2.5 rounded-xl bg-black/35 border border-white/10 space-y-2">
                      {user ? (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider morph-accent-text">
                                <StarSeedSymbol size="xs" glow />
                                Cerebro StarSeed:
                              </span>
                              {brains.length > 0 ? (
                                <select
                                  aria-label="Seleccionar Cerebro de StarSeed OS"
                                  value={selectedBrainId || ''}
                                  onChange={(e) => {
                                    if (e.target.value) void selectBrain(e.target.value);
                                  }}
                                  className="bg-black/50 border border-cyan-400/35 rounded-lg px-2 py-1 text-[11px] font-semibold text-white outline-none focus:border-cyan-300 max-w-[180px]"
                                >
                                  {brains.map((b) => (
                                    <option key={b.id} value={b.id} className="bg-slate-950 text-white">
                                      {b.name}
                                      {b.accessLevel === 'lectura' ? ' (Solo lectura)' : b.isOwner ? '' : ` (${b.accessLevel})`}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="text-[11px] text-white/75">
                                  {isLoadingBrains ? 'Cargando cerebros...' : 'Personal (Local)'}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setShowQuickNewBrain((v) => !v)}
                                disabled={!isOnline}
                                className="morph-btn-glass px-2 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                                title={isOnline ? 'Crear un nuevo Cerebro en tu cuenta StarSeed OS' : 'Conéctate a internet para crear un Cerebro'}
                              >
                                <Plus size={11} />
                                <span>Cerebro</span>
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="morph-pill px-2 py-0.5 text-[10px] font-semibold inline-flex items-center gap-1">
                                {syncState === 'syncing' ? (
                                  <>
                                    <RefreshCw size={10} className="animate-spin text-cyan-300" />
                                    <span>Sincronizando</span>
                                  </>
                                ) : syncState === 'synced' ? (
                                  <>
                                    <Check size={10} className="text-emerald-300" />
                                    <span>Sincronizado</span>
                                  </>
                                ) : syncState === 'offline_queued' ? (
                                  <>
                                    <WifiOff size={10} className="text-amber-300" />
                                    <span>Cola offline</span>
                                  </>
                                ) : syncState === 'read_only' ? (
                                  <>
                                    <Lock size={10} className="text-amber-300" />
                                    <span>Solo lectura</span>
                                  </>
                                ) : syncState === 'error' ? (
                                  <>
                                    <WifiOff size={10} className="text-rose-300" />
                                    <span>Error sync</span>
                                  </>
                                ) : (
                                  <>
                                    <Cloud size={10} className="text-cyan-300" />
                                    <span>{isOnline ? 'Conectado' : 'Local offline'}</span>
                                  </>
                                )}
                              </span>

                              <button
                                type="button"
                                onClick={() => setShowNeuronsPopover((v) => !v)}
                                className="morph-btn-glass px-2 py-0.5 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                title="Ver dispositivos (Neuronas) conectados en este Cerebro"
                              >
                                <Cpu size={10} className="text-purple-300" />
                                <span>
                                  {neurons.filter((n) => n.isOnline).length}{' '}
                                  {neurons.filter((n) => n.isOnline).length === 1 ? 'Neurona' : 'Neuronas'}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => void refreshBrainsAndSync()}
                                disabled={!isOnline || isLoadingBrains}
                                className="morph-btn-glass px-2 py-0.5 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                                title="Sincronizar cambios con StarSeed OS y otras Neuronas"
                              >
                                <RefreshCw size={10} className={syncState === 'syncing' ? 'animate-spin' : ''} />
                                <span>Sincronizar</span>
                              </button>

                              {hasLocalDevicePresets && canWriteCurrentBrain && (
                                <button
                                  type="button"
                                  onClick={() => void importLocalPresetsIntoBrain()}
                                  className="morph-btn-primary px-2 py-0.5 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  title="Combinar e importar presets locales de este dispositivo al Cerebro activo"
                                >
                                  <Upload size={10} />
                                  <span>Importar locales</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {showQuickNewBrain && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                              <input
                                type="text"
                                value={quickNewBrainName}
                                onChange={(e) => setQuickNewBrainName(e.target.value)}
                                placeholder="Nombre del nuevo Cerebro..."
                                className="flex-1 min-w-[140px] bg-black/50 border border-white/20 rounded-lg px-2.5 py-1 text-[11px] text-white outline-none focus:border-cyan-400"
                              />
                              <button
                                type="button"
                                disabled={creatingQuickBrain || !quickNewBrainName.trim() || !isOnline}
                                onClick={async () => {
                                  const trimmed = quickNewBrainName.trim();
                                  if (!trimmed) return;
                                  setCreatingQuickBrain(true);
                                  try {
                                    await createBrain(trimmed);
                                    setQuickNewBrainName('');
                                    setShowQuickNewBrain(false);
                                  } finally {
                                    setCreatingQuickBrain(false);
                                  }
                                }}
                                className="morph-btn-primary px-2.5 py-1 rounded-lg text-[10px] font-bold disabled:opacity-40 cursor-pointer"
                              >
                                {creatingQuickBrain ? 'Creando...' : 'Crear Cerebro'}
                              </button>
                            </div>
                          )}

                          {showNeuronsPopover && (
                            <div className="pt-1.5 border-t border-white/10 space-y-1">
                              <div className="flex items-center justify-between text-[10px] text-white/60">
                                <span>Dispositivos (Neuronas) — Dispositivo actual: {currentNeuron.name}</span>
                                {syncMessage && <span className="text-cyan-300/90 truncate max-w-[220px]">{syncMessage}</span>}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {neurons.length > 0 ? (
                                  neurons.map((n) => (
                                    <span
                                      key={n.id}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] text-white/85"
                                    >
                                      <Cpu size={10} className={n.isOnline ? 'text-emerald-300' : 'text-white/40'} />
                                      <span>{n.name}</span>
                                      {(n.isCurrentDevice || n.id === currentNeuron.id) && (
                                        <span className="text-cyan-300">(este)</span>
                                      )}
                                      <span className="text-white/45">• {n.isOnline ? 'En línea' : 'Offline'}</span>
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-[10px] text-white/55">
                                    Neurona local: {currentNeuron.name} ({isOnline ? 'En línea' : 'Autónoma offline'})
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-200">
                            <HardDrive size={12} className="text-emerald-300 shrink-0" />
                            Almacenamiento Local Autónomo (100% operativo sin internet)
                          </span>
                          <button
                            type="button"
                            onClick={() => setAuthModalOpen(true)}
                            className="morph-btn-glass px-2.5 py-1 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <StarSeedSymbol size="xs" />
                            <span>Conectar StarSeed OS</span>
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <FolderOpen className="w-4 h-4 text-cyan-400" />
                        <div>
                          <h4 className="text-xs font-bold text-white tracking-wide flex items-center gap-1.5">
                            Presets
                            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                              {filteredAndSortedPresets.length}
                            </span>
                          </h4>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setShowSaveToBrainModal(true)}
                          className="morph-btn-primary px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          title="Guardar ajuste actual eligiendo Cerebro y Folder"
                        >
                          <Cloud size={11} />
                          <span>En Cerebro</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowLibraryPicker(!showLibraryPicker)}
                          className="liquid-bubble px-2.5 py-1 text-[10px] font-semibold text-purple-300 hover:text-purple-200 flex items-center gap-1 cursor-pointer"
                          title="Explorar la Librería de Presets para seleccionar y agregar a tus carpetas"
                        >
                          <Sparkles size={11} className="text-purple-400" />
                          <span>De Librería</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => exportPresets(selectedFolder)}
                          className="p-1 rounded bg-black/40 hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer"
                          title="Exportar presets a JSON"
                        >
                          <Download size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => autoFileImportRef.current?.click()}
                          className="p-1 rounded bg-black/40 hover:bg-white/10 text-gray-300 hover:text-white transition-colors cursor-pointer"
                          title="Importar presets desde JSON"
                        >
                          <Upload size={12} />
                        </button>
                        <input
                          type="file"
                          ref={autoFileImportRef}
                          accept=".json"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              importPresets(file, selectedFolder === 'all' ? '' : selectedFolder);
                              e.target.value = '';
                            }
                          }}
                        />
                      </div>
                    </div>

                    {/* Selector / Picker de Presets de la Librería */}
                    {showLibraryPicker && (
                      <div className="mb-3 p-3 bg-black/90 border border-purple-500/40 rounded-xl space-y-2.5 animate-in fade-in duration-200 shadow-[0_0_25px_rgba(168,85,247,0.25)]">
                        <div className="flex items-center justify-between pb-1 border-b border-white/10">
                          <div className="flex items-center gap-1.5">
                            <Sparkles size={13} className="text-purple-400" />
                            <span className="text-xs font-bold text-white">Catálogo de Librería</span>
                            <span className="text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                              {DEFAULT_PRESETS.length} presets
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {onOpenInfo && (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowLibraryPicker(false);
                                  onOpenInfo('presets');
                                }}
                                className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                                title="Abrir Librería completa con comentarios y recomendaciones"
                              >
                                <span>Ver comunidad</span>
                                <ExternalLink size={10} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setShowLibraryPicker(false)}
                              className="text-gray-400 hover:text-white text-xs px-1 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <Search size={11} className="absolute left-2.5 top-1/2 transform -translate-y-1/2 text-gray-500" />
                            <input
                              type="text"
                              value={librarySearch}
                              onChange={(e) => setLibrarySearch(e.target.value)}
                              placeholder="Buscar en la librería oficial..."
                              className="w-full pl-7 pr-2 py-1 bg-black/50 border border-white/10 rounded text-[11px] text-white placeholder-gray-500 outline-none focus:border-purple-400"
                            />
                          </div>
                          <select
                            value={libraryCategory}
                            onChange={(e) => setLibraryCategory(e.target.value)}
                            className="bg-black/50 border border-white/10 rounded px-2 py-1 text-[11px] text-gray-300 outline-none cursor-pointer"
                          >
                            <option value="all">Todas</option>
                            <option value="genesis">Génesis</option>
                            <option value="harmonic">Armónicos</option>
                            <option value="drift">Deriva</option>
                            <option value="quantum">Cuántica</option>
                          </select>
                        </div>
                        <div className="max-h-48 overflow-y-auto pr-1 space-y-1.5 custom-scrollbar">
                          {DEFAULT_PRESETS
                            .filter(p => {
                              const matchesCat = libraryCategory === 'all' || p.category === libraryCategory;
                              const matchesQ = !librarySearch.trim() || p.title.toLowerCase().includes(librarySearch.toLowerCase()) || p.description.toLowerCase().includes(librarySearch.toLowerCase());
                              return matchesCat && matchesQ;
                            })
                            .map(item => (
                              <div key={item.id} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/5 flex items-center justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[11px] font-bold text-gray-200 truncate">{item.title}</span>
                                    <span className="text-[9px] uppercase font-mono px-1 rounded bg-white/10 text-cyan-300">
                                      {item.category}
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-gray-400 truncate">{item.description}</p>
                                </div>
                                 <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                                   <button
                                     type="button"
                                     onClick={() => {
                                       setActiveSelectedLibraryPreset(item);
                                       setTargetFolderForSelectedLibraryPreset(selectedFolder === 'all' || selectedFolder === 'none' ? '' : selectedFolder);
                                       setShowLibraryPicker(false);
                                     }}
                                     className="px-2.5 py-1 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-200 border border-cyan-400/30 text-[10px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                                     title="Seleccionar preset para colocar sobre la barra de folders"
                                   >
                                     <Check size={11} />
                                     <span>Seleccionar</span>
                                   </button>
                                   <button
                                     type="button"
                                     onClick={async () => {
                                       const target = selectedFolder === 'all' || selectedFolder === 'none' ? '' : selectedFolder;
                                       await addPresetFromLibrary(item.title, item.params, target, item.category);
                                       setLibraryAddSuccessMessage(`¡"${item.title}" agregado a tu biblioteca!`);
                                       setTimeout(() => setLibraryAddSuccessMessage(null), 3000);
                                       setShowLibraryPicker(false);
                                     }}
                                     className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-bold transition-colors shadow-[0_0_10px_rgba(168,85,247,0.4)] flex items-center gap-1 cursor-pointer"
                                     title="Agregar este preset a tu carpeta"
                                   >
                                     <FolderPlus size={11} />
                                     <span>Agregar a carpeta</span>
                                   </button>
                                 </div>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}

                    {/* Preset Seleccionado de la Librería (SOBRE LA BARRA DE LOS FOLDERS) */}
                    {activeSelectedLibraryPreset && (
                      <div className="mb-3 p-3 rounded-xl bg-gradient-to-r from-purple-950/70 via-black/85 to-cyan-950/70 border border-purple-500/40 shadow-[0_0_20px_rgba(168,85,247,0.25)] animate-in fade-in slide-in-from-top-2 duration-300">
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-1.5">
                            <Sparkles size={13} className="text-purple-400 shrink-0" />
                            <span className="text-[10px] font-bold text-purple-200 uppercase tracking-wider">
                              Preset de Librería Seleccionado
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveSelectedLibraryPreset(null)}
                            className="text-gray-400 hover:text-white text-xs p-1 cursor-pointer"
                            title="Deseleccionar"
                          >
                            ✕
                          </button>
                        </div>

                        <div className="mb-2">
                          <div className="flex items-center gap-2 flex-wrap mb-0.5">
                            <h5 className="text-xs font-bold text-white">
                              {activeSelectedLibraryPreset.title || activeSelectedLibraryPreset.name}
                            </h5>
                            {activeSelectedLibraryPreset.category && (
                              <span className="text-[9px] uppercase font-mono px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                {activeSelectedLibraryPreset.category}
                              </span>
                            )}
                          </div>
                          {activeSelectedLibraryPreset.description && (
                            <p className="text-[10px] text-gray-300 line-clamp-2">
                              {activeSelectedLibraryPreset.description}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-white/10">
                          <div className="flex items-center gap-1.5 flex-1">
                            <span className="text-[10px] text-gray-400 shrink-0">Guardar en:</span>
                            <select
                              value={targetFolderForSelectedLibraryPreset}
                              onChange={(e) => setTargetFolderForSelectedLibraryPreset(e.target.value)}
                              className="flex-1 bg-black/60 border border-white/20 rounded px-2 py-1 text-[11px] text-white outline-none focus:border-purple-400 cursor-pointer"
                            >
                              <option value="">📁 Sin Carpeta (Raíz)</option>
                              {folders.map(f => (
                                <option key={f} value={f}>📁 {f}</option>
                              ))}
                            </select>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={handleSaveSelectedLibraryPresetToFolder}
                              className="px-3.5 py-1.5 rounded bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-bold transition-colors shadow-[0_0_12px_rgba(168,85,247,0.4)] flex items-center gap-1.5 cursor-pointer"
                            >
                              <FolderPlus size={12} />
                              <span>Agregar a carpeta</span>
                            </button>
                          </div>
                        </div>

                        {libraryAddSuccessMessage && (
                          <div className="mt-2 text-[10px] text-emerald-300 bg-emerald-500/20 border border-emerald-500/30 rounded px-2 py-1 flex items-center gap-1 animate-in fade-in">
                            <Check size={11} />
                            <span>{libraryAddSuccessMessage}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Formulario Crear Carpeta */}
                    {showCreateFolderInput && (
                      <div className="mb-3 p-2 bg-black/50 border border-purple-500/30 rounded-lg flex items-center gap-2 animate-in fade-in duration-200">
                        <FolderPlus size={14} className="text-purple-400 shrink-0" />
                        <input
                          type="text"
                          value={newFolderNameInput}
                          onChange={(e) => setNewFolderNameInput(e.target.value)}
                          placeholder="Nombre de la nueva carpeta..."
                          className="flex-1 bg-transparent text-xs text-white placeholder-gray-500 outline-none border-b border-white/20 focus:border-purple-400 pb-0.5"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newFolderNameInput.trim()) {
                              createFolder(newFolderNameInput.trim());
                              setSelectedFolder(newFolderNameInput.trim());
                              setNewFolderNameInput('');
                              setShowCreateFolderInput(false);
                            }
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (newFolderNameInput.trim()) {
                              createFolder(newFolderNameInput.trim());
                              setSelectedFolder(newFolderNameInput.trim());
                              setNewFolderNameInput('');
                              setShowCreateFolderInput(false);
                            }
                          }}
                          className="px-2 py-0.5 rounded bg-purple-500/40 hover:bg-purple-500/60 text-purple-200 text-[10px] font-bold cursor-pointer"
                        >
                          Crear
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCreateFolderInput(false)}
                          className="text-gray-400 hover:text-gray-200 text-xs px-1 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    )}

                    {/* Cabecera de Carpetas con Buscador Dedicado */}
                    <div className="flex items-center justify-between gap-2 mb-2 pt-1 border-t border-white/5">
                      <div className="flex items-center gap-1.5">
                        <Folder className="w-3.5 h-3.5 text-cyan-400" />
                        <span className="text-[11px] font-bold text-gray-300 tracking-wide">
                          Carpetas
                        </span>
                        <span className="text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/25">
                          {folders.length + 2}
                        </span>
                      </div>

                      {/* Buscador Dedicado de Carpetas */}
                      <div className="relative w-36 sm:w-44">
                        <Search size={10} className="absolute left-2.5 top-1/2 transform -translate-y-1/2 text-gray-400" />
                        <input
                          type="text"
                          value={folderSearch}
                          onChange={(e) => setFolderSearch(e.target.value)}
                          placeholder="Buscar carpeta..."
                          className="w-full pl-6 pr-5 py-0.5 bg-black/50 border border-white/10 rounded-full text-[10px] text-white placeholder-gray-500 outline-none focus:border-cyan-400 transition-colors"
                        />
                        {folderSearch && (
                          <button
                            type="button"
                            onClick={() => setFolderSearch('')}
                            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-[9px] p-0.5 cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Barra de los Folders */}
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 mb-3">
                      {(!folderSearch.trim() || 'todas'.includes(folderSearch.toLowerCase()) || 'all'.includes(folderSearch.toLowerCase())) && (
                        <button
                          type="button"
                          onClick={() => setSelectedFolder('all')}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition-colors shrink-0 cursor-pointer flex items-center gap-1 ${
                            selectedFolder === 'all'
                              ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/60 shadow-[0_0_10px_rgba(6,182,212,0.25)]'
                              : 'bg-black/40 text-gray-400 hover:text-white border border-white/10 hover:border-white/20'
                          }`}
                        >
                          <Folder size={11} className={selectedFolder === 'all' ? 'text-cyan-300' : 'text-gray-400'} />
                          <span>Todas ({cloudPresets.length})</span>
                        </button>
                      )}

                      {(!folderSearch.trim() || 'sin carpeta'.includes(folderSearch.toLowerCase()) || 'raíz'.includes(folderSearch.toLowerCase())) && (
                        <button
                          type="button"
                          onClick={() => setSelectedFolder('none')}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition-colors shrink-0 cursor-pointer flex items-center gap-1 ${
                            selectedFolder === 'none'
                              ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/60 shadow-[0_0_10px_rgba(6,182,212,0.25)]'
                              : 'bg-black/40 text-gray-400 hover:text-white border border-white/10 hover:border-white/20'
                          }`}
                        >
                          <span>📄 Sin Carpeta ({cloudPresets.filter(p => !p.folder).length})</span>
                        </button>
                      )}

                      {filteredFolders.map(f => {
                        const count = cloudPresets.filter(p => p.folder === f).length;
                        const isActive = selectedFolder === f;
                        const isEssentials = f === ESSENTIALS_FOLDER_NAME;
                        return (
                          <div key={f} className="flex items-center shrink-0">
                            <button
                              type="button"
                              onClick={() => setSelectedFolder(f)}
                              className={`px-2.5 py-1 ${isEssentials ? 'rounded-full' : 'rounded-l-full'} text-[10px] font-semibold transition-colors cursor-pointer flex items-center gap-1 ${
                                isActive
                                  ? (isEssentials 
                                      ? 'bg-gradient-to-r from-purple-500/40 to-cyan-500/40 text-cyan-200 border border-cyan-400/60 shadow-[0_0_12px_rgba(6,182,212,0.3)]' 
                                      : 'bg-purple-500/35 text-purple-200 border-y border-l border-purple-400/60 shadow-[0_0_10px_rgba(168,85,247,0.3)]')
                                  : (isEssentials
                                      ? 'bg-purple-950/40 text-purple-300 hover:text-white border border-purple-500/30'
                                      : 'bg-black/40 text-gray-400 hover:text-white border-y border-l border-white/10')
                              }`}
                            >
                              <span>{isEssentials ? '✨ ' : '📁 '}</span>
                              <span>{f}</span>
                              <span className={`text-[9px] px-1 py-0.2 rounded-full ${isActive ? 'bg-white/20 text-white' : 'bg-white/5 text-gray-400'}`}>
                                {count}
                              </span>
                            </button>
                            {!isEssentials && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (confirm(`¿Eliminar la carpeta "${f}"? Los presets se conservarán en la raíz.`)) {
                                    deleteFolder(f);
                                    if (selectedFolder === f) setSelectedFolder(ESSENTIALS_FOLDER_NAME);
                                  }
                                }}
                                className={`px-2 py-1 rounded-r-full text-[10px] text-gray-500 hover:text-red-400 transition-colors cursor-pointer border-y border-r ${
                                  isActive ? 'bg-purple-500/35 border-purple-400/60' : 'bg-black/40 border-white/10'
                                }`}
                                title={`Eliminar carpeta "${f}"`}
                              >
                                ×
                              </button>
                            )}
                          </div>
                        );
                      })}

                      {filteredFolders.length === 0 && folderSearch.trim() && (
                        <span className="text-[10px] text-gray-500 italic px-2 py-1 shrink-0">
                          Sin carpetas coincidentes
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => setShowCreateFolderInput(!showCreateFolderInput)}
                        className="px-2.5 py-1 rounded-full text-[10px] font-medium bg-gradient-to-r from-purple-500/10 to-cyan-500/10 hover:from-purple-500/20 hover:to-cyan-500/20 text-cyan-300 border border-cyan-500/40 shrink-0 flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <FolderPlus size={11} />
                        <span>+ Carpeta</span>
                      </button>
                    </div>

                    {/* Filtros de Búsqueda de Presets, Categoría y Acomodo */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-3">
                      <div className="relative">
                        <Search size={11} className="absolute left-2.5 top-1/2 transform -translate-y-1/2 text-gray-500" />
                        <input
                          type="text"
                          value={presetSearch}
                          onChange={(e) => setPresetSearch(e.target.value)}
                          placeholder="Buscar presets por nombre..."
                          className="w-full pl-7 pr-6 py-1.5 bg-black/50 border border-white/10 rounded-lg text-[11px] text-white placeholder-gray-500 outline-none focus:border-cyan-400 transition-colors"
                        />
                        {presetSearch && (
                          <button
                            type="button"
                            onClick={() => setPresetSearch('')}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white text-[10px] cursor-pointer"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 bg-black/50 border border-white/10 rounded-lg px-2.5 py-1">
                        <Filter size={11} className="text-cyan-400 shrink-0" />
                        <select
                          value={presetCategoryFilter}
                          onChange={(e) => setPresetCategoryFilter(e.target.value)}
                          className="w-full bg-transparent text-[11px] text-gray-200 outline-none cursor-pointer"
                        >
                          <option value="all" className="bg-gray-900 text-white">Todas las Categorías</option>
                          <option value="rhythmic" className="bg-gray-900 text-white">Ritmos Musicales</option>
                          <option value="sacred" className="bg-gray-900 text-white">Resonancias Sagradas</option>
                          <option value="harmonic" className="bg-gray-900 text-white">Armónicos</option>
                          <option value="genesis" className="bg-gray-900 text-white">Génesis Sagrado</option>
                          <option value="drift" className="bg-gray-900 text-white">Deriva & Fluidez</option>
                          <option value="quantum" className="bg-gray-900 text-white">Cuántica & AR</option>
                          <option value="community" className="bg-gray-900 text-white">Comunidad</option>
                          <option value="custom" className="bg-gray-900 text-white">Personalizados</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-1.5 bg-black/50 border border-white/10 rounded-lg px-2.5 py-1">
                        <ArrowUpDown size={11} className="text-purple-400 shrink-0" />
                        <select
                          value={presetSortMode}
                          onChange={(e) => setPresetSortMode(e.target.value as any)}
                          className="w-full bg-transparent text-[11px] text-gray-200 outline-none cursor-pointer"
                        >
                          <option value="custom" className="bg-gray-900 text-white">Acomodo Manual (▲/▼)</option>
                          <option value="name-asc" className="bg-gray-900 text-white">Nombre (A - Z)</option>
                          <option value="name-desc" className="bg-gray-900 text-white">Nombre (Z - A)</option>
                          <option value="newest" className="bg-gray-900 text-white">Más Recientes</option>
                          <option value="oldest" className="bg-gray-900 text-white">Más Antiguos</option>
                        </select>
                      </div>
                    </div>

                    {/* Lista de Presets */}
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
                      {filteredAndSortedPresets.length === 0 ? (
                        <div className="text-center py-6 text-gray-400 text-xs bg-black/20 rounded-xl border border-white/5 space-y-1">
                          <p className="font-semibold text-gray-300">No hay presets en esta carpeta o con los filtros seleccionados.</p>
                          <p className="text-[11px] text-gray-500">Puedes crear un nuevo preset desde el menú o explorar el catálogo de Librería.</p>
                        </div>
                      ) : (
                        filteredAndSortedPresets.map((preset, index) => {
                          const isSelected = selectedPresetInfo?.id === preset.id || (selectedPresetInfo?.name === preset.name && (!preset.folder || selectedPresetInfo?.folder === preset.folder));
                          
                          const defaultMatch = DEFAULT_PRESETS.find(dp => 
                            dp.id === preset.id || 
                            dp.title.toLowerCase() === preset.name.toLowerCase() ||
                            dp.title.toLowerCase().startsWith(preset.name.toLowerCase()) ||
                            preset.name.toLowerCase().startsWith(dp.title.toLowerCase())
                          );
                          const presetDesc = preset.description || defaultMatch?.description || 'Configuración armónica y visual del espectro sonoro.';
                          const folderName = preset.folder || 'Audiomorphic Essentials';

                          return (
                            <div
                              key={preset.id}
                              className={`crystal-depth-card group relative rounded-xl p-2.5 sm:p-3 transition-colors duration-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border ${
                                isSelected
                                  ? 'bg-gradient-to-r from-cyan-950/60 via-slate-900/70 to-purple-950/60 border-cyan-400/60 shadow-[0_0_18px_rgba(6,182,212,0.2)]'
                                  : 'bg-black/45 hover:bg-white/[0.04] border-white/10 hover:border-white/20'
                              }`}
                            >
                              <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                                {presetSortMode === 'custom' && (
                                  <div className="flex flex-col shrink-0 pt-0.5 sm:pt-0">
                                    <button
                                      type="button"
                                      onClick={() => handleMoveFilteredPriority(preset.id, 'up')}
                                      disabled={index === 0}
                                      className={`p-0.5 rounded ${index === 0 ? 'text-gray-700' : 'text-gray-400 hover:text-cyan-300'} cursor-pointer transition-colors`}
                                      title="Subir prioridad"
                                    >
                                      <ChevronUp size={11} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleMoveFilteredPriority(preset.id, 'down')}
                                      disabled={index === filteredAndSortedPresets.length - 1}
                                      className={`p-0.5 rounded ${index === filteredAndSortedPresets.length - 1 ? 'text-gray-700' : 'text-gray-400 hover:text-cyan-300'} cursor-pointer transition-colors`}
                                      title="Bajar prioridad"
                                    >
                                      <ChevronDown size={11} />
                                    </button>
                                  </div>
                                )}

                                <div className="min-w-0 flex-1 space-y-1">
                                  {/* Nombre, Estado Activo y Ubicación de Folder */}
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs sm:text-sm font-bold text-white tracking-wide truncate max-w-[200px] sm:max-w-xs">
                                      {preset.name}
                                    </span>
                                    {isSelected && (
                                      <span className="px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 text-[9px] font-bold flex items-center gap-1 shadow-[0_0_8px_rgba(6,182,212,0.3)] shrink-0">
                                        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                                        Activo
                                      </span>
                                    )}
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30 font-medium flex items-center gap-1 shrink-0">
                                      <Folder size={10} className="text-purple-400 shrink-0" />
                                      <span className="truncate max-w-[150px]">{folderName}</span>
                                    </span>
                                  </div>

                                  {/* Descripción del Preset */}
                                  <p className="text-[11px] text-gray-400 leading-snug line-clamp-2">
                                    {presetDesc}
                                  </p>
                                </div>
                              </div>

                              {/* Acciones del Preset: Información, Cargar y Eliminar */}
                              <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                                {/* Botón de Información (Abre ventana con comentarios, recomendaciones y ajustes) */}
                                <button
                                  type="button"
                                  onClick={() => setInspectingPreset(preset)}
                                  className="p-1.5 rounded-lg bg-white/5 hover:bg-cyan-500/20 text-cyan-300 hover:text-cyan-200 border border-white/10 hover:border-cyan-400/40 transition-colors cursor-pointer shadow-sm flex items-center justify-center shrink-0"
                                  title="Ver comentarios, música recomendada, ajustes e información completa"
                                >
                                  <Info size={13} />
                                </button>

                                {/* Cargar Preset */}
                                <button
                                  type="button"
                                  onClick={() => handleApplyPresetItem(preset)}
                                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                                    isSelected
                                      ? 'bg-cyan-500/25 hover:bg-cyan-500/35 text-cyan-200 border border-cyan-400/50 shadow-[0_0_12px_rgba(6,182,212,0.25)]'
                                      : 'bg-gradient-to-r from-cyan-600/30 to-purple-600/30 hover:from-cyan-600/50 hover:to-purple-600/50 text-white border border-cyan-400/40 hover:border-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.15)]'
                                  }`}
                                  title={isSelected ? "Preset cargado actualmente (haz clic para re-aplicar)" : "Cargar y aplicar este preset al visualizador"}
                                >
                                  {isSelected ? (
                                    <>
                                      <Check size={11} className="text-cyan-300" />
                                      <span>Cargado</span>
                                    </>
                                  ) : (
                                    <>
                                      <Play size={10} fill="currentColor" className="text-cyan-300" />
                                      <span>Cargar</span>
                                    </>
                                  )}
                                </button>

                                {/* Eliminar (Protegiendo presets esenciales) */}
                                {preset.id.startsWith('essential_') ? (
                                  <span className="p-1.5 text-cyan-400/40" title="Preset esencial protegido del sistema">
                                    <Sparkles size={12} />
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (confirm(`¿Eliminar preset "${preset.name}"?`)) {
                                        deleteCloudPresetFromServer(preset.id);
                                      }
                                    }}
                                    className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-gray-400 hover:text-red-300 border border-white/5 hover:border-red-500/30 transition-colors cursor-pointer"
                                    title="Eliminar preset"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Ajustes de Auto-Regeneración */}
                 <div className="bg-black/30 p-3 rounded-xl border border-white/10">
                   <h4 className="text-xs font-bold text-white mb-3 flex items-center gap-2">
                     <Activity size={14} className="text-purple-400" />
                     Ajustes de Auto-Regeneración
                   </h4>
                   
                   <div className="space-y-3">
                     {params.autoRandomMode !== 'none' ? (
                       <>
                         <div className="flex items-center justify-between">
                           <label className="text-[10px] text-gray-300 flex items-center gap-1">Detección de Emoción/Estilo {isLocked && <Star size={10} className="text-yellow-500 fill-current" />}</label>
                           <input
                             type="checkbox"
                             checked={autoRandomOnEmotionChange}
                             onChange={(e) => {
                               if (isLocked) {
                                 onShowSubscription();
                                 return;
                               }
                               setAutoRandomOnEmotionChange(e.target.checked);
                             }}
                             className={`w-3 h-3 accent-cyan-500 ${isLocked ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}`}
                             disabled={isLocked}
                           />
                         </div>
                         
                         <div className="flex items-center justify-between mt-2">
                           <label className="text-[10px] text-gray-300 flex items-center gap-1">Detección de Ritmos {isLocked && <Star size={10} className="text-yellow-500 fill-current" />}</label>
                           <input
                             type="checkbox"
                             checked={params.autoRandomOnBeat}
                             onChange={(e) => {
                               if (isLocked) {
                                 onShowSubscription();
                                 return;
                               }
                               handleChange('autoRandomOnBeat', e.target.checked);
                             }}
                             className={`w-3 h-3 accent-cyan-500 ${isLocked ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}`}
                             disabled={isLocked}
                           />
                         </div>

                         {(autoRandomOnEmotionChange || params.autoRandomOnBeat) && (
                           <div className="space-y-3 mt-2">
                             <div className="flex flex-col items-center">
                               <label className="text-[10px] text-gray-300 flex justify-between w-full mb-1">
                                 <span className="flex items-center gap-1">Sensibilidad a Emoción {isLocked && <Star size={10} className="text-yellow-500 fill-current" />}</span>
                                 <span className="text-cyan-400">{autoEmotionSensitivity}%</span>
                               </label>
                               <input
                                 type="range"
                                 min="0"
                                 max="100"
                                 step="1"
                                 value={autoEmotionSensitivity}
                                 onChange={(e) => {
                                   if (isLocked) {
                                     onShowSubscription();
                                     return;
                                   }
                                   setAutoEmotionSensitivity(Number(e.target.value));
                                 }}
                                 className={`w-full h-1 accent-cyan-500 ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                               />
                             </div>

                             <div className="flex flex-col items-center">
                               <label className="text-[10px] text-gray-300 flex justify-between w-full mb-1">
                                 <span className="flex items-center gap-1">Sensibilidad a Ritmos {isLocked && <Star size={10} className="text-yellow-500 fill-current" />}</span>
                                 <span className="text-cyan-400">{autoBeatSensitivity}%</span>
                               </label>
                               <input
                                 type="range"
                                 min="0"
                                 max="100"
                                 step="1"
                                 value={autoBeatSensitivity}
                                 onChange={(e) => {
                                   if (isLocked) {
                                     onShowSubscription();
                                     return;
                                   }
                                   setAutoBeatSensitivity(Number(e.target.value));
                                 }}
                                 className={`w-full h-1 accent-cyan-500 ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                               />
                             </div>

                             <div className="flex flex-col items-center">
                               <label className="text-[10px] text-gray-300 flex justify-between w-full mb-1">
                                 <span className="flex items-center gap-1">Fluidez de Estilo {isLocked && <Star size={10} className="text-yellow-500 fill-current" />}</span>
                                 <span className="text-cyan-400">{autoStyleFluidity}%</span>
                               </label>
                               <input
                                 type="range"
                                 min="0"
                                 max="100"
                                 step="1"
                                 value={autoStyleFluidity}
                                 onChange={(e) => {
                                   if (isLocked) {
                                     onShowSubscription();
                                     return;
                                   }
                                   setAutoStyleFluidity(Number(e.target.value));
                                 }}
                                 className={`w-full h-1 accent-cyan-500 ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                               />
                             </div>
                             
                             <div className="flex flex-col items-center">
                               <label className="text-[10px] text-gray-300 flex justify-between w-full mb-1">
                                 <span className="flex items-center gap-1">Velocidad de Reactividad {isLocked && <Star size={10} className="text-yellow-500 fill-current" />}</span>
                                 <span className="text-cyan-400">{autoRandomReactivitySpeed}%</span>
                               </label>
                               <input
                                 type="range"
                                 min="0"
                                 max="100"
                                 step="1"
                                 value={autoRandomReactivitySpeed}
                                 onChange={(e) => {
                                   if (isLocked) {
                                     onShowSubscription();
                                     return;
                                   }
                                   setAutoRandomReactivitySpeed(Number(e.target.value));
                                 }}
                                 className={`w-full h-1 accent-cyan-500 ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                               />
                             </div>

                             <div className="flex flex-col items-center mt-4">
                               <label className="text-[10px] text-gray-300 flex justify-between w-full mb-1">
                                 <span className="flex items-center gap-1">Suavidad de Transición {isLocked && <Star size={10} className="text-yellow-500 fill-current" />}</span>
                                 <span className="text-cyan-400">{autoTransitionSmoothness}%</span>
                               </label>
                               <input
                                 type="range"
                                 min="0"
                                 max="100"
                                 step="1"
                                 value={autoTransitionSmoothness}
                                 onChange={(e) => {
                                   if (isLocked) {
                                     onShowSubscription();
                                     return;
                                   }
                                   setAutoTransitionSmoothness(Number(e.target.value));
                                 }}
                                 className={`w-full h-1 accent-cyan-500 ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                               />
                             </div>
                           </div>
                         )}

                         {(!autoRandomOnEmotionChange && !params.autoRandomOnBeat) && (
                           <div>
                             <label className="text-[10px] text-gray-300 flex justify-between mb-1">
                               <span className="flex items-center gap-1">Intervalo (Velocidad de Reactividad) {isLocked && <Star size={10} className="text-yellow-500 fill-current" />}</span>
                               <span className="text-cyan-400">{autoRandomInterval}s</span>
                             </label>
                             <input
                               type="range"
                               min="1"
                               max="60"
                               step="1"
                               value={autoRandomInterval}
                               onChange={(e) => {
                                 if (isLocked) {
                                   onShowSubscription();
                                   return;
                                 }
                                 setAutoRandomInterval(Number(e.target.value));
                               }}
                               className={`w-full h-1 accent-cyan-500 ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                             />
                           </div>
                         )}

                         {/* Advanced Auto-Regeneration Settings */}
                         <div className="mt-4 pt-4 border-t border-purple-500/30">
                           <h4 className="text-xs font-bold text-purple-300 mb-3 flex items-center gap-2">
                             <BrainCircuit className="w-3 h-3" /> Autoregeneración Avanzada {isLocked && <Star size={12} className="text-yellow-500 fill-current" />}
                           </h4>
                           
                           <div className={`space-y-3 ${isLocked ? 'opacity-50 cursor-pointer' : ''}`} onClick={() => { if (isLocked) onShowSubscription(); }}>
                             <div className="flex items-center justify-between bg-black/30 p-2 rounded-lg border border-white/5">
                               <label className="text-[10px] text-gray-300">Desvanecimiento Fuera de Pantalla</label>
                               <button 
                                 onClick={() => handleChange('autoOffscreenFade', !params.autoOffscreenFade)}
                                 className={`w-8 h-4 rounded-full transition-colors relative ${params.autoOffscreenFade ? 'bg-purple-500' : 'bg-gray-700'}`}
                               >
                                 <div className={`w-3 h-3 bg-white rounded-full absolute top-0.5 transition-transform ${params.autoOffscreenFade ? 'translate-x-4' : 'translate-x-0.5'}`} />
                               </button>
                             </div>

                             <div className="bg-black/30 p-2 rounded-lg border border-white/5 space-y-1.5">
                               <label className="text-[10px] text-gray-300 font-semibold">Relación de Parámetros</label>
                               <div className="flex gap-1">
                                 <button 
                                   onClick={() => handleChange('autoRelationshipMode', 'empathetic')}
                                   className={`flex-1 py-1 text-[10px] rounded transition-colors ${params.autoRelationshipMode === 'empathetic' ? 'bg-purple-500/40 text-purple-200 border border-purple-500/50' : 'bg-black/50 text-gray-400 border border-white/10'}`}
                                 >
                                   Empática
                                 </button>
                                 <button 
                                   onClick={() => handleChange('autoRelationshipMode', 'rhythmic')}
                                   className={`flex-1 py-1 text-[10px] rounded transition-colors ${params.autoRelationshipMode === 'rhythmic' ? 'bg-purple-500/40 text-purple-200 border border-purple-500/50' : 'bg-black/50 text-gray-400 border border-white/10'}`}
                                 >
                                   Rítmica
                                 </button>
                                 <button 
                                   onClick={() => handleChange('autoRelationshipMode', 'technical')}
                                   className={`flex-1 py-1 text-[10px] rounded transition-colors ${params.autoRelationshipMode === 'technical' ? 'bg-purple-500/40 text-purple-200 border border-purple-500/50' : 'bg-black/50 text-gray-400 border border-white/10'}`}
                                 >
                                   Técnica
                                 </button>
                               </div>
                             </div>

                             <div className="bg-black/30 p-2 rounded-lg border border-white/5 space-y-1.5">
                               <label className="text-[10px] text-gray-300 font-semibold">Retardo de Tiempo</label>
                               <LiquidSelect
                                  value={params.autoTimeDelayMode || 'smart'}
                                  onChange={(val) => handleChange('autoTimeDelayMode', val)}
                                  options={[
                                    { value: 'instant', label: 'Instantáneo' },
                                    { value: 'smart', label: 'Automático Inteligente' },
                                    { value: 'custom', label: 'Personalizable' }
                                  ]}
                                />
                               {params.autoTimeDelayMode === 'custom' && (
                                 <div className="pt-1">
                                   {renderControl("Segundos", "autoTimeDelay", 0, 10, 0.1)}
                                 </div>
                               )}
                             </div>

                             <div className="bg-black/30 p-2 rounded-lg border border-white/5 space-y-1.5">
                               <label className="text-[10px] text-gray-300 font-semibold">Regeneración de Parámetros</label>
                               <LiquidSelect
                                  value={params.autoParamRegenMode || 'custom'}
                                  onChange={(val) => handleChange('autoParamRegenMode', val)}
                                  options={[
                                    { value: 'instant', label: 'Instantáneo' },
                                    { value: 'smooth', label: 'Suave (Líquido)' },
                                    { value: 'custom', label: 'Retardo Personalizable' }
                                  ]}
                                />
                               {params.autoParamRegenMode === 'custom' && (
                                 <div className="pt-1 space-y-1">
                                   {renderControl("Retardo (s)", "autoParamRegenDelay", 0, 10, 0.1)}
                                   {renderControl("Búfer Resonancia (%)", "autoParamRegenBuffer", 0, 100, 1)}
                                 </div>
                               )}
                             </div>

                             {renderSaturationLeveler()}

                             <div className="bg-black/30 p-2 rounded-lg border border-white/5 space-y-1.5">
                               <label className="text-[10px] text-gray-300 font-semibold">Nivelador de Relación de Parámetros</label>
                               <div className="pt-1">
                                 {renderControl("Nivelador (%)", "autoParamRatioLeveler", 0, 100, 1)}
                               </div>
                             </div>
                           </div>
                         </div>
                       </>
                     ) : (
                       <div className="text-center py-4 text-gray-500 text-xs">
                         Selecciona un modo para ver los ajustes.
                       </div>
                     )}
                    </div>
                  </div>
                </div>
             </div>

            {/* Interface Section (Segunda sección después de Ajustes Automáticos) */}
            <div className="liquid-section">
              <h3 className="text-lg font-bold neon-text text-yellow-400 mb-6 flex items-center gap-2" style={{backgroundImage: 'linear-gradient(135deg, #fde047 0%, #eab308 100%)'}}>
                <Zap className="w-5 h-5 icon-neon" /> Interfaz
              </h3>
              <div 
                 className="flex justify-between items-center bg-black/20 p-3 rounded-2xl border border-white/5 gap-2 mb-4 cursor-pointer group"
                 onClick={() => {
                   if (isLocked) {
                     onShowSubscription();
                   } else {
                     handleChange('showIndicators', !params.showIndicators);
                   }
                 }}
               >
                  <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 font-semibold truncate flex-1 cursor-pointer flex items-center gap-2">
                    Mostrar Indicadores
                    {isLocked && <Lock size={12} className="text-yellow-500 group-hover:scale-110 transition-colors font-bold" />}
                  </label>
                  <div className={`liquid-switch shrink-0 ${params.showIndicators ? 'active' : ''} ${isLocked ? 'opacity-50' : ''}`}>
                    <div className="liquid-switch-thumb"></div>
                  </div>
               </div>
              {renderControl("Transparencia Menú", "menuTransparency", 0.0, 1.0, 0.05)}
              {renderControl("Cierre Automático (s)", "menuAutoCloseTime", 1, 60, 1)}
            </div>

            {/* Auto Pilot Section */}
            <div className="liquid-section">
               <div className="flex justify-between items-center mb-4">
                 <h3 className="text-lg font-bold neon-text flex items-center gap-2">
                  <BrainCircuit className="w-5 h-5 icon-neon-indigo" /> 
                  Espiral Automático
                </h3>
                <div 
                   onClick={() => {
                     handleChange('autoPilot', !params.autoPilot);
                   }}
                   className={`liquid-switch shrink-0 ${params.autoPilot ? 'active' : ''}`}
                 >
                   <div className="liquid-switch-thumb"></div>
                 </div>
               </div>
               
               {params.autoPilot && (
                  <div className="animate-in fade-in slide-in-from-top-4 duration-700">
                      
                      {/* Mode Selector */}
                      <div className="flex flex-col sm:flex-row bg-black/40 p-1.5 rounded-2xl mb-4 border border-white/10 shadow-inner gap-1 sm:gap-0">
                        {/* DRIFT - LOCKED for free users */}
                        <button
                          onClick={() => {
                            if (!isPremium) {
                              onShowSubscription();
                              return;
                            }
                            handleChange('autoPilotMode', 'drift');
                          }}
                          className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-xs uppercase font-bold rounded-xl transition-colors ${
                            params.autoPilotMode === 'drift' 
                              ? 'liquid-bubble text-cyan-300 shadow-[0_0_15px_rgba(34,211,238,0.3)]' 
                              : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                          } ${!isPremium ? 'opacity-70 bg-amber-900/10' : ''}`}
                        >
                          <Shuffle size={14} className="icon-neon" /> Deriva {!isPremium && <Lock size={12} className="text-amber-400 ml-1" />}
                        </button>
                        {/* HARMONIC - UNLOCKED for ALL users */}
                        <button
                          onClick={() => {
                            handleChange('autoPilotMode', 'harmonic');
                          }}
                          className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-xs uppercase font-bold rounded-xl transition-colors ${
                            params.autoPilotMode === 'harmonic' 
                              ? 'liquid-bubble text-cyan-300' 
                              : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                          }`}
                        >
                          <Waves size={14} className="icon-neon" /> Armónico
                        </button>
                        {/* GENESIS - UNLOCKED for ALL users */}
                        <button
                          onClick={() => {
                            const ALL_SG = SACRED_GEOMETRY_OPTIONS.map(o => o.id as any);
                            const random3SG = [...ALL_SG].sort(() => 0.5 - Math.random()).slice(0, 3);
                            const random3SR = [...ALL_SG].sort(() => 0.5 - Math.random()).slice(0, 3);
                            setParams(p => ({
                              ...p,
                              autoPilotMode: 'genesis',
                              sacredGeometryModes: random3SG,
                              spiralResonanceModes: random3SR,
                              sacredGeometryEnabled: true,
                              sgDrawMode: 'both',
                              sgShowNodes: true,
                              sgAutoHarmonic: true,
                              sgTheme: Math.random() > 0.5 ? 'light' : 'dark',
                              sgAutoResonance: true
                            }));
                          }}
                          className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-xs uppercase font-bold rounded-xl transition-colors ${
                            params.autoPilotMode === 'genesis' 
                              ? 'liquid-bubble text-emerald-300 shadow-[0_0_20px_rgba(10,185,129,0.3)]' 
                              : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                          }`}
                        >
                          <Sprout size={14} className="icon-neon-emerald" /> Génesis
                        </button>
                      </div>

                      {/* Genesis/Math Display Info */}
                      {(params.autoPilotMode === 'genesis' || params.autoPilotMode === 'harmonic') && params.geometryData && (
                         <div className="mb-4 text-center p-3 bg-black/30 rounded-2xl border border-white/10 shadow-inner space-y-2">
                            <div className="border-b border-white/10 pb-2">
                              <span className="text-xs text-gray-400 uppercase tracking-widest block mb-1">Geometría Activa</span>
                              <span className="text-lg font-serif text-white font-bold block drop-shadow-md">{params.geometryData.name}</span>
                              <span className={`text-xs uppercase font-bold tracking-wider px-3 py-1 rounded-full inline-block mt-2 shadow-sm ${
                                  params.geometryData.regime === 'primary' 
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' 
                                    : params.geometryData.regime === 'reciprocal'
                                      ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                                      : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                              }`}>
                                  Régimen {params.geometryData.regime === 'primary' ? 'Primario' : params.geometryData.regime === 'reciprocal' ? 'Recíproco' : 'Vacío'}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                                <div className="bg-black/40 p-2 rounded-xl border border-white/5">
                                    <div className="text-gray-400 mb-1">α (Estructura)</div>
                                    <div className="text-cyan-300 font-bold text-sm drop-shadow-[0_0_5px_rgba(0,242,254,0.5)]">{safeFixed(params.geometryData.alpha, 1, 0)}</div>
                                </div>
                                <div className="bg-black/40 p-2 rounded-xl border border-white/5">
                                    <div className="text-gray-400 mb-1">β (Potencial)</div>
                                    <div className="text-pink-300 font-bold text-sm drop-shadow-[0_0_5px_rgba(255,8,68,0.5)]">{safeFixed(params.geometryData.beta, 2, 0)}</div>
                                </div>
                            </div>
                         </div>
                      )}

                      {renderControl("Viscosidad", "autoViscosity", 0.01, 0.999, 0.001, <Droplets className="w-4 h-4 icon-neon"/>, false, isAutoPilotLocked)}
                      {renderControl("Velocidad", "autoSpeed", 0.01, 1.0, 0.01, <Wind className="w-4 h-4 icon-neon"/>, false, isAutoPilotLocked)}
                      {renderControl("Sensibilidad Emocional", "autoEmotionSensitivity", 0.0, 1.0, 0.01, <Heart className="w-4 h-4 icon-neon"/>, false, isAutoPilotLocked)}
                      {renderControl("Fluidez de Estilo", "autoStyleFluidity", 0.0, 1.0, 0.01, <Palette className="w-4 h-4 icon-neon"/>, false, isAutoPilotLocked)}
                  </div>
               )}
            </div>

            {/* Perturbación de Espiral Section */}
            <div className="liquid-section border-emerald-500/30 shadow-[inset_0_0_30px_rgba(16,185,129,0.05)]">
              <div className="flex justify-between items-center mb-3 gap-2">
                <h3 className="text-lg font-bold neon-text-emerald flex items-center gap-2">
                  <Waves className="w-5 h-5 icon-neon-emerald" /> Perturbación de Espiral
                </h3>
                <div className="flex items-center gap-2">
                  {(params.spiralResonanceModes?.length || 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setParams((prev) => ({
                          ...prev,
                          spiralResonanceModes: [],
                          sgAutoResonance: false,
                        }));
                      }}
                      className="text-[10px] px-2 py-1 rounded-full bg-white/5 hover:bg-white/15 text-slate-300 border border-white/10 cursor-pointer"
                      title="Quitar variantes onduladas activas"
                    >
                      Limpiar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => randomizeSection('spiralResonance')}
                    className="text-emerald-400 hover:text-emerald-300 transition-colors cursor-pointer"
                    title="Armonía Aleatoria de Onda"
                  >
                    <Shuffle size={18} className="icon-neon-emerald" />
                  </button>
                </div>
              </div>

              {/* Switch directo de Ondulación / Resonancia Automática para la Espiral */}
              <div className="mb-3 flex justify-between items-center bg-emerald-950/35 p-2.5 rounded-2xl border border-emerald-500/30 gap-2">
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] sm:text-xs uppercase tracking-wider text-emerald-200 font-bold block truncate">
                    Auto-Variación Ondulada de Espiral
                  </span>
                  <span className="text-[10px] text-emerald-200/70 block truncate">
                    Alterna ondas geométricas y respiración 3D con la música
                  </span>
                </div>
                <div
                  role="switch"
                  aria-checked={Boolean(params.sgAutoResonance)}
                  onClick={() => {
                    const nextVal = !params.sgAutoResonance;
                    setParams((prev) => {
                      const hasWaves = (prev.spiralResonanceModes?.length || 0) > 0;
                      return {
                        ...prev,
                        sgAutoResonance: nextVal,
                        spiralResonanceModes:
                          nextVal && !hasWaves
                            ? ['flowerOfLife', 'quantumWave', 'goldenSpiral']
                            : prev.spiralResonanceModes || [],
                      };
                    });
                  }}
                  className={`liquid-switch shrink-0 ${params.sgAutoResonance ? 'active-emerald' : ''}`}
                >
                  <div className="liquid-switch-thumb" />
                </div>
              </div>

              {params.sgAutoResonance && renderSaturationLeveler()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-black/40 p-1.5 rounded-2xl border border-emerald-500/20 shadow-inner transition-colors duration-500">
                {SACRED_GEOMETRY_OPTIONS.map(mode => {
                  const isActive = params.spiralResonanceModes?.includes(mode.id as any);
                  const isLocked = params.lockedParams?.includes(`spiralMode_${mode.id}`);
                  return (
                    <div key={mode.id} className="relative flex group">
                      <button
                        onClick={() => {
                          const currentModes = params.spiralResonanceModes || [];
                          let newModes;
                          if (isActive) {
                            newModes = currentModes.filter(m => m !== mode.id);
                          } else {
                            newModes = [...currentModes, mode.id];
                          }
                          handleChange('spiralResonanceModes', newModes);
                        }}
                        className={`flex-1 py-2.5 px-2 text-[10px] sm:text-xs uppercase font-bold rounded-xl transition-colors ${
                          isActive 
                            ? 'liquid-bubble text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.4)]' 
                            : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                        }`}
                      >
                        {mode.label}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setParams(p => {
                            const lockKey = `spiralMode_${mode.id}`;
                            const newLocked = p.lockedParams?.includes(lockKey)
                              ? p.lockedParams.filter(k => k !== lockKey)
                              : [...(p.lockedParams || []), lockKey];
                            return { ...p, lockedParams: newLocked };
                          });
                        }}
                        className={`absolute top-1 right-1 p-1 rounded-full transition-colors ${
                          isLocked ? 'bg-amber-500/20 text-amber-400' : 'opacity-0 group-hover:opacity-100 text-gray-500 hover:text-gray-300 hover:bg-white/10'
                        }`}
                        title={isLocked ? "Desbloquear" : "Bloquear"}
                      >
                        {isLocked ? <Lock size={10} /> : <Unlock size={10} />}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Intensidad de Ondulación y Profundidad Directa */}
              <div className="mt-3.5 pt-3 border-t border-emerald-500/20 space-y-1">
                <label className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold block mb-2">
                  Dinámica de Onda y Profundidad
                </label>
                {renderControl("Amplitud de Onda", "sgGlobalAudioReactivity", 0.1, 5.0, 0.05, undefined, false, true)}
                {renderControl("Velocidad de Ondulación", "sgGlobalFlowSpeed", -3.0, 3.0, 0.05, undefined, false, true)}
                {renderControl("Profundidad de Espiral (Zoom)", "zoom", 0.0002, 0.02, 0.0001, undefined, false, true)}
                {renderControl("Distancia 3D", "distanceZoom", 0.25, 3.5, 0.02, undefined, false, true)}
              </div>
            </div>
            </div>

            <div className="space-y-4 min-w-0">
            {/* Capa Experimental Independiente: Campo Holográfico de Frecuencias (OmniFrecuencias) */}
            <div className="liquid-section border-cyan-500/35 shadow-[inset_0_0_28px_rgba(34,211,238,0.08)]">
              <div className="flex justify-between items-center mb-3 gap-2">
                <h3 className="text-base sm:text-lg font-bold flex items-center gap-2 flex-wrap">
                  <Sparkles className="w-5 h-5 text-cyan-300 icon-neon shrink-0" />
                  <span className="starseed-text-gradient">Campo Holográfico de Frecuencias</span>
                  <span className="text-[9px] uppercase font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/35">
                    Experimental
                  </span>
                </h3>
                <div
                  role="switch"
                  aria-checked={Boolean(params.omniFieldEnabled)}
                  onClick={() => handleChange('omniFieldEnabled', !params.omniFieldEnabled)}
                  className={`liquid-switch shrink-0 ${params.omniFieldEnabled ? 'active' : ''}`}
                  title="Activar o desactivar esta capa independiente de puntos sintonizados por frecuencia"
                >
                  <div className="liquid-switch-thumb" />
                </div>
              </div>

              <p className="text-[11px] text-slate-300/80 mb-3 leading-snug">
                Capa independiente de puntos complejos por frecuencias reales (Hz) y resonancia heterodina Δf, separada del trazo de la espiral.
              </p>

              <div className="text-[10px] font-mono text-cyan-200/90 bg-black/45 px-3 py-1.5 rounded-xl border border-cyan-400/20 mb-3 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Zₙ₊₁ = Zₙ · (k · e^iΨ) | Ψ = f·(π/180)·{(params.omniAngleMultiplier ?? 1.0).toFixed(1)}
                </span>
                {params.omniFieldEnabled && (
                  <span className="text-emerald-200 font-bold">
                    {omniResonanceUi.f1Hz.toFixed(1)} Hz · {omniResonanceUi.noteLabel} · {omniResonanceUi.optical.nm} nm
                  </span>
                )}
              </div>

              {!params.omniFieldEnabled ? (
                <button
                  type="button"
                  onClick={() => handleChange('omniFieldEnabled', true)}
                  className="w-full py-2 px-3 rounded-2xl morph-btn-glass border border-cyan-400/30 text-xs font-bold text-cyan-200 hover:text-white flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles size={14} className="text-cyan-300" />
                  <span>Activar Capa de Puntos OmniFrecuencias</span>
                </button>
              ) : (
                <div className="space-y-3.5 animate-in fade-in slide-in-from-top-2 duration-300">
                  {/* Vista previa holográfica en vivo */}
                  <div className="relative rounded-2xl overflow-hidden bg-black/80 border border-cyan-400/30 shadow-inner">
                    <canvas
                      ref={omniMiniCanvasRef}
                      width={340}
                      height={92}
                      className="w-full h-[92px] block"
                    />
                    <div className="absolute bottom-1.5 left-2.5 right-2.5 flex items-center justify-between text-[9px] font-mono pointer-events-none">
                      <span className="px-2 py-0.5 rounded-full bg-black/65 border border-white/10 text-cyan-200">
                        {omniResonanceUi.hasLiveSignal ? 'Espectro en vivo' : 'Resonancia armónica base'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-black/65 border border-white/10 text-emerald-200">
                        Simetría M={omniResonanceUi.symmetryOrder} · {omniResonanceUi.optical.band}
                      </span>
                    </div>
                  </div>

                  {/* Lectura espectral en vivo: f1, f2, heterodino Δf e intervalo */}
                  <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[10px]">
                    <div className="p-2 rounded-xl bg-black/40 border border-white/10">
                      <div className="text-[9px] text-slate-400">Portadora f₁</div>
                      <div className="font-bold text-cyan-200">{omniResonanceUi.f1Hz.toFixed(1)} Hz</div>
                    </div>
                    <div className="p-2 rounded-xl bg-black/40 border border-white/10">
                      <div className="text-[9px] text-slate-400">Armónica f₂</div>
                      <div className="font-bold text-purple-200">{omniResonanceUi.f2Hz.toFixed(1)} Hz</div>
                    </div>
                    <div className="p-2 rounded-xl bg-black/40 border border-white/10">
                      <div className="text-[9px] text-slate-400">Heterodino Δf</div>
                      <div className="font-bold text-amber-200">{omniResonanceUi.deltaHz.toFixed(1)} Hz</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/30 border border-white/10 text-[10px]">
                    <span className="text-slate-300">
                      Intervalo: <strong className="text-white">{omniResonanceUi.intervalLabel}</strong>
                    </span>
                    <span className="text-slate-300">
                      f₁+f₂: <strong className="text-cyan-200">{omniResonanceUi.sumHz.toFixed(1)} Hz</strong>
                    </span>
                  </div>

                  {/* Fuente de Frecuencias */}
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-slate-300 font-bold block mb-1.5">
                      Origen de Frecuencias (Hz)
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 bg-black/35 p-1 rounded-2xl border border-white/10">
                      {[
                        { id: 'liveAudio', label: 'Espectro en Vivo' },
                        { id: 'manualHz', label: 'Sintonizador Hz' },
                      ].map((src) => (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() => handleChange('omniFreqSource', src.id)}
                          className={`py-1.5 px-2.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                            (params.omniFreqSource || 'liveAudio') === src.id
                              ? 'morph-tab-active text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {src.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5 p-2.5 rounded-2xl bg-black/30 border border-white/10">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: '432 / 369 Hz', f1: 432, f2: 369 },
                        { label: '528 / 396 Hz', f1: 528, f2: 396 },
                        { label: 'Quinta 432 / 648', f1: 432, f2: 648 },
                        { label: 'Áurea φ 432 / 699', f1: 432, f2: 699 },
                        { label: 'Octava 288 / 576', f1: 288, f2: 576 },
                        { label: 'Fibonacci 144 / 233', f1: 144, f2: 233 },
                      ].map((pair) => (
                        <button
                          key={pair.label}
                          type="button"
                          onClick={() =>
                            setParams((prev) => ({
                              ...prev,
                              omniBaseFreqHz: pair.f1,
                              omniSecondaryFreqHz: pair.f2,
                            }))
                          }
                          className="liquid-bubble px-2.5 py-1 text-[10px] font-semibold text-cyan-200 hover:text-white cursor-pointer"
                        >
                          {pair.label}
                        </button>
                      ))}
                    </div>
                    {params.omniFreqSource === 'manualHz' && (
                      <>
                        {renderControl("Frecuencia Portadora f₁ (Hz)", "omniBaseFreqHz", 20, 1200, 1, undefined, false, true)}
                        {renderControl("Frecuencia Armónica f₂ (Hz)", "omniSecondaryFreqHz", 20, 1200, 1, undefined, false, true)}
                      </>
                    )}
                  </div>

                  {/* Geometría de puntos emergente & Paleta de matices */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-slate-300 font-bold block mb-1.5">
                        Geometría por Resonancia
                      </label>
                      <LiquidSelect
                        value={params.omniGeometryMode || 'autoResonance'}
                        onChange={(val) => handleChange('omniGeometryMode', val as OmniGeometryMode)}
                        options={[
                          { value: 'autoResonance', label: 'Adaptativa por Intervalo' },
                          { value: 'holographicGalaxy', label: 'Galaxia Logarítmica Pura' },
                          { value: 'harmonicMandala', label: 'Mandala Nodal Armónico' },
                          { value: 'heterodyneLattice', label: 'Red de Interferencia Δf' },
                          { value: 'phyllotaxisCymatic', label: 'Filotaxis Cimática φ' },
                          { value: 'roseHarmonic', label: 'Rosa Polar Armónica' },
                        ]}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-slate-300 font-bold block mb-1.5">
                        Matices y Tonalidades
                      </label>
                      <LiquidSelect
                        value={params.omniColorMode || 'opticalOctave'}
                        onChange={(val) => handleChange('omniColorMode', val as OmniColorMode)}
                        options={[
                          { value: 'opticalOctave', label: 'Octava Óptica Real (nm)' },
                          { value: 'cymaticAurora', label: 'Aurora Multitonal' },
                          { value: 'harmonicIntervals', label: 'Intervalos y Raíz Sonora' },
                          { value: 'starseedHologram', label: 'Prisma Holográfico' },
                          { value: 'visualizerSync', label: 'Sincronía con Espiral' },
                          { value: 'monochromePearl', label: 'Perla Estelar Clásica' },
                        ]}
                      />
                    </div>
                  </div>

                  {renderControl("Cantidad de Puntos", "omniPointCount", 400, 6000, 100, undefined, false, true)}
                  {renderControl("Tamaño de Puntos", "omniPointSize", 0.35, 3.0, 0.05, undefined, false, true)}
                  {renderControl("Expansión Campo k", "omniK", 1.0006, 1.008, 0.0002, undefined, false, true)}
                  {renderControl("Multiplicador Angular Ψ", "omniAngleMultiplier", 0.2, 4.0, 0.1, undefined, false, true)}
                  {renderControl("Velocidad de Túnel", "omniDepthSpeed", 0.0, 3.0, 0.05, undefined, false, true)}
                  {renderControl("Fuerza Geométrica", "omniSymmetryInfluence", 0.0, 1.0, 0.05, undefined, false, true)}
                  {renderControl("Opacidad del Campo", "omniOpacity", 0.1, 1.0, 0.05, undefined, false, true)}

                  <div className="flex justify-between items-center bg-black/25 p-2.5 rounded-2xl border border-white/10 gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-200 font-semibold block truncate">
                        Filamentos entre Nodos Resonantes
                      </span>
                      <span className="text-[10px] text-slate-400 block truncate">
                        Enlaza armónicos simétricos dentro de la nube de puntos
                      </span>
                    </div>
                    <div
                      role="switch"
                      aria-checked={Boolean(params.omniShowConstellationLines)}
                      onClick={() => handleChange('omniShowConstellationLines', !params.omniShowConstellationLines)}
                      className={`liquid-switch shrink-0 ${params.omniShowConstellationLines ? 'active' : ''}`}
                    >
                      <div className="liquid-switch-thumb" />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Sacred Geometry Section */}
            <div className="liquid-section border-emerald-500/30 shadow-[inset_0_0_30px_rgba(16,185,129,0.05)]">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold neon-text-emerald flex items-center gap-2">
                  <Sprout className="w-5 h-5 icon-neon-emerald" /> Geometría Sagrada
                  {!isPremium && <Lock size={14} className="text-amber-400 cursor-pointer" onClick={onShowSubscription} />}
                </h3>
                <div className="flex items-center gap-3">
                  <button onClick={() => randomizeSection('sacredGeometry')} className={`text-emerald-400 hover:text-emerald-300 transition-colors`} title="Armonía Aleatoria">
                    <Shuffle size={18} className="icon-neon-emerald" />
                  </button>
                  <div 
                     onClick={() => {
                       if (isLocked) {
                         onShowSubscription();
                         return;
                       }
                       const isEnabling = !params.sacredGeometryEnabled;
                       handleChange('sacredGeometryEnabled', isEnabling);
                     }}
                     className={`liquid-switch shrink-0 ${params.sacredGeometryEnabled ? 'active' : ''} ${isLocked ? 'opacity-60' : ''}`}
                   >
                     <div className="liquid-switch-thumb"></div>
                   </div>
                </div>
              </div>

              {params.sacredGeometryEnabled && (
                <div className="animate-in fade-in slide-in-from-top-4 duration-700">
                  {params.sgAutoHarmonic && renderSaturationLeveler()}
                  <div className="mb-4">
                    <div className="flex justify-between items-center mb-3">
                      <label className="text-xs uppercase tracking-wider text-gray-300 flex items-center gap-2 font-semibold">
                        Tipos de Geometría
                      </label>
                    </div>
                    <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2 bg-black/40 p-1.5 rounded-2xl border border-emerald-500/20 shadow-inner transition-colors duration-500`}>
                      {SACRED_GEOMETRY_OPTIONS.map(mode => {
                        const isActive = params.sacredGeometryModes?.includes(mode.id as any);
                        const isLocked = params.lockedParams?.includes(`sacredMode_${mode.id}`);
                        return (
                          <div key={mode.id} className="relative flex group">
                            <button
                              onClick={() => {
                                const currentModes = params.sacredGeometryModes || [];
                                let newModes;
                                if (isActive) {
                                  newModes = currentModes.filter(m => m !== mode.id);
                                } else {
                                  newModes = [...currentModes, mode.id];
                                }
                                handleChange('sacredGeometryModes', newModes);
                              }}
                              className={`flex-1 py-2.5 px-2 text-[10px] sm:text-xs uppercase font-bold rounded-xl transition-colors ${
                                isActive 
                                  ? 'liquid-bubble text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.4)]' 
                                  : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                              }`}
                            >
                              {mode.label} {isGenesisLocked && <Star size={10} className="text-yellow-500 fill-current inline-block ml-1" />}
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setParams(p => {
                                  const lockKey = `sacredMode_${mode.id}`;
                                  const newLocked = p.lockedParams?.includes(lockKey)
                                    ? p.lockedParams.filter(k => k !== lockKey)
                                    : [...(p.lockedParams || []), lockKey];
                                  return { ...p, lockedParams: newLocked };
                                });
                              }}
                              className={`absolute top-1 right-1 p-1 rounded-full transition-colors ${
                                isLocked ? 'bg-amber-500/20 text-amber-400' : 'opacity-0 group-hover:opacity-100 text-gray-500 hover:text-gray-300 hover:bg-white/10'
                              }`}
                              title={isLocked ? "Desbloquear" : "Bloquear"}
                            >
                              {isLocked ? <Lock size={10} /> : <Unlock size={10} />}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                <div className="mb-6">
                  <label className="text-xs uppercase tracking-wider text-gray-300 flex items-center gap-2 mb-3 font-semibold">
                    Modo de Dibujo {isGenesisLocked && <Star size={12} className="text-yellow-500 fill-current" />}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-black/40 p-1.5 rounded-2xl border border-emerald-500/20 shadow-inner">
                    <button
                      onClick={() => {
                        if (isGenesisLocked) { onShowSubscription(); return; }
                        handleChange('sgDrawMode', 'layers');
                      }}
                      className={`py-2.5 px-2 text-xs uppercase font-bold rounded-xl transition-colors ${
                        params.sgDrawMode === 'layers' 
                          ? 'liquid-bubble text-emerald-300' 
                          : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                      } ${isGenesisLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      Capas Infinitas
                    </button>
                    <button
                      onClick={() => {
                        if (isGenesisLocked) { onShowSubscription(); return; }
                        handleChange('sgDrawMode', 'both');
                      }}
                      className={`py-2.5 px-2 text-xs uppercase font-bold rounded-xl transition-colors ${
                        params.sgDrawMode === 'both' 
                          ? 'liquid-bubble text-emerald-300' 
                          : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                      } ${isGenesisLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      Ambos
                    </button>
                    <button
                      onClick={() => {
                        if (isGenesisLocked) { onShowSubscription(); return; }
                        handleChange('sgDrawMode', 'nodes');
                      }}
                      className={`py-2.5 px-2 text-xs uppercase font-bold rounded-xl transition-colors ${
                        params.sgDrawMode === 'nodes' 
                          ? 'liquid-bubble text-emerald-300' 
                          : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                      } ${isGenesisLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      Nodos en Espiral
                    </button>
                  </div>
                </div>

                {(params.sgDrawMode === 'nodes' || params.sgDrawMode === 'both') && (
                  <div className="mb-6 flex justify-between items-center bg-black/20 p-3 rounded-2xl border border-white/5 gap-2">
                     <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 font-semibold truncate flex-1 flex items-center gap-2">
                        Mostrar Nodos Emanantes {isGenesisLocked && <Star size={12} className="text-yellow-500 fill-current" />}
                     </label>
                     <div 
                       onClick={() => {
                         if (isGenesisLocked) { onShowSubscription(); return; }
                         handleChange('sgShowNodes', !params.sgShowNodes);
                       }}
                       className={`liquid-switch shrink-0 ${params.sgShowNodes ? 'active-emerald' : ''} ${isGenesisLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                     >
                       <div className="liquid-switch-thumb"></div>
                     </div>
                  </div>
                )}

                <div className="mb-4 flex justify-between items-center bg-emerald-900/20 p-3 rounded-2xl border border-emerald-500/30 gap-2">
                   <label className="text-[10px] sm:text-xs uppercase tracking-wider text-emerald-300 font-bold drop-shadow-[0_0_5px_rgba(16,185,129,0.5)] truncate flex-1 flex items-center gap-2">
                      Armonía Automática Total {isGenesisLocked && <Star size={12} className="text-yellow-500 fill-current" />}
                   </label>
                   <div 
                     onClick={() => {
                       if (isGenesisLocked) { onShowSubscription(); return; }
                       handleChange('sgAutoHarmonic', !params.sgAutoHarmonic);
                     }}
                     className={`liquid-switch shrink-0 ${params.sgAutoHarmonic ? 'active-emerald' : ''} ${isGenesisLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                   >
                     <div className="liquid-switch-thumb"></div>
                   </div>
                </div>

                <div className="mb-6">
                  <label className="text-xs uppercase tracking-wider text-gray-300 flex items-center gap-2 mb-3 font-semibold">
                    Tema de Geometría {isGenesisLocked && <Star size={12} className="text-yellow-500 fill-current" />}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-black/40 p-1.5 rounded-2xl border border-emerald-500/20 shadow-inner">
                    <button
                      onClick={() => {
                        if (isGenesisLocked) { onShowSubscription(); return; }
                        handleChange('sgTheme', 'light');
                      }}
                      className={`py-2.5 px-2 text-xs uppercase font-bold rounded-xl transition-colors ${
                        params.sgTheme === 'light' 
                          ? 'liquid-bubble text-emerald-300' 
                          : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                      } ${isGenesisLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      Tonos Claros
                    </button>
                    <button
                      onClick={() => {
                        if (isGenesisLocked) { onShowSubscription(); return; }
                        handleChange('sgTheme', 'dark');
                      }}
                      className={`py-2.5 px-2 text-xs uppercase font-bold rounded-xl transition-colors ${
                        params.sgTheme === 'dark' 
                          ? 'liquid-bubble text-emerald-300' 
                          : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                      } ${isGenesisLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      Tonos Oscuros
                    </button>
                  </div>
                </div>

                <div className="mb-4 flex justify-between items-center bg-emerald-900/20 p-3 rounded-2xl border border-emerald-500/30 gap-2">
                   <label className="text-[10px] sm:text-xs uppercase tracking-wider text-emerald-300 font-bold drop-shadow-[0_0_5px_rgba(16,185,129,0.5)] truncate flex-1 flex items-center gap-2">
                      Resonancia Automática {isGenesisLocked && <Star size={12} className="text-yellow-500 fill-current" />}
                   </label>
                   <div 
                     onClick={() => {
                       if (isGenesisLocked) { onShowSubscription(); return; }
                       handleChange('sgAutoResonance', !params.sgAutoResonance);
                     }}
                     className={`liquid-switch shrink-0 ${params.sgAutoResonance ? 'active-emerald' : ''} ${isGenesisLocked ? 'opacity-50 cursor-not-allowed' : ''}`}
                   >
                     <div className="liquid-switch-thumb"></div>
                   </div>
                </div>

                <div className="mb-6 mt-6">
                  <label className="text-xs uppercase tracking-wider text-emerald-400 flex items-center gap-2 mb-3 font-semibold">
                    Ajustes Globales (Todas las Geometrías)
                  </label>
                  {renderControl("Transparencia Global", "sgGlobalOpacity", 0.0, 3.0, 0.01, undefined, false, true)}
                  {renderControl("Velocidad de Flujo Global", "sgGlobalFlowSpeed", -3.0, 3.0, 0.01, undefined, false, true)}
                  {renderControl("Reactividad de Audio Global", "sgGlobalAudioReactivity", 0.0, 5.0, 0.01, undefined, false, true)}
                  {renderControl("Viscosidad Global", "sgGlobalViscosity", 0.0, 3.0, 0.01, undefined, false, true)}
                </div>

                {!params.sgAutoResonance ? (
                  <div className="animate-in fade-in slide-in-from-top-4 duration-700">
                    <div className="mb-5 mt-6">
                      <label className="text-xs uppercase tracking-wider text-emerald-400 flex items-center gap-2 mb-3 font-semibold">
                        Ajustes Independientes
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-black/40 p-1.5 rounded-2xl border border-emerald-500/20 mb-4 shadow-inner">
                        {SACRED_GEOMETRY_OPTIONS.map(mode => (
                          <button
                            key={`edit-${mode.id}`}
                            onClick={() => setSelectedSgEditMode(mode.id as SacredGeometryMode)}
                            className={`py-2.5 px-2 text-xs uppercase font-bold rounded-xl transition-colors ${
                              selectedSgEditMode === mode.id 
                                ? 'liquid-bubble text-emerald-300' 
                                : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'
                            }`}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {renderSgControl("Complejidad (Nodos)", "complexity", 1, 100, 1)}
                    {renderSgControl("Distancia Conexión", "connectionSpan", 1, 100, 1)}
                    {renderSgControl("Escala (Tamaño)", "scale", 0.01, 5.0, 0.01)}
                    {renderSgControl("Opacidad Líneas", "lineOpacity", 0.0, 1.0, 0.01)}
                    {renderSgControl("Opacidad Fondo", "bgOpacity", 0.0, 1.0, 0.01)}
                    {renderSgControl("Grosor de Línea", "thickness", 0.01, 5.0, 0.01)}
                    {renderSgControl("Velocidad Flujo", "flowSpeed", -5.0, 5.0, 0.01)}
                    {renderSgControl("Reactividad Audio", "audioReactivity", 0.0, 10.0, 0.1)}
                    {renderSgControl("Viscosidad", "viscosity", 0.01, 1.0, 0.01)}
                    
                    <div className="mb-3 flex justify-between items-center bg-black/20 p-3 rounded-2xl border border-white/5 gap-2">
                       <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 font-semibold truncate flex-1">
                          Con Color
                       </label>
                       <div 
                         onClick={() => {
                           setParams(prev => ({
                             ...prev,
                             sgSettings: {
                               ...prev.sgSettings,
                               [selectedSgEditMode]: {
                                 ...prev.sgSettings[selectedSgEditMode],
                                 colored: !prev.sgSettings[selectedSgEditMode].colored
                               }
                             }
                           }));
                         }}
                         className={`liquid-switch shrink-0 ${params.sgSettings[selectedSgEditMode].colored ? 'active-emerald' : ''}`}
                       >
                         <div className="liquid-switch-thumb"></div>
                       </div>
                    </div>
                    
                    {params.sgSettings[selectedSgEditMode].colored && (
                      <div className="mb-3 transition-colors duration-500 opacity-100">
                        <div className="flex justify-between items-center mb-1.5 gap-2">
                          <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 flex items-center gap-1 sm:gap-2 font-semibold truncate flex-1">
                            <span className="truncate">Tono Personalizado</span>
                          </label>
                          <input
                            type="number"
                            step="1"
                            value={params.sgSettings[selectedSgEditMode].customColor}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              if (isNaN(val)) return;
                              setParams(prev => ({
                                ...prev,
                                sgSettings: {
                                  ...prev.sgSettings,
                                  [selectedSgEditMode]: {
                                    ...prev.sgSettings[selectedSgEditMode],
                                    customColor: val
                                  }
                                }
                              }));
                            }}
                            className="bg-black/50 border border-white/10 rounded-lg px-2 py-1 text-xs text-white w-16 text-right focus:outline-none focus:border-emerald-500/50"
                          />
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="360"
                          step="1"
                          value={params.sgSettings[selectedSgEditMode].customColor}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setParams(prev => ({
                              ...prev,
                              sgSettings: {
                                ...prev.sgSettings,
                                [selectedSgEditMode]: {
                                  ...prev.sgSettings[selectedSgEditMode],
                                  customColor: val
                                }
                              }
                            }));
                          }}
                          className="w-full liquid-slider"
                          style={{
                            background: `linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)`
                          }}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-6 p-4 bg-emerald-900/20 border border-emerald-500/30 rounded-2xl text-center shadow-inner">
                    <p className="text-sm text-emerald-300 italic font-medium">
                      La Resonancia Automática está controlando inteligentemente todos los parámetros geométricos en armonía con el sonido.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>

            {/* Reactivity */}
            <div className="liquid-section">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-bold neon-text text-yellow-400 flex items-center gap-2" style={{backgroundImage: 'linear-gradient(135deg, #fde047 0%, #eab308 100%)'}}>
                  <Zap className="w-5 h-5 icon-neon" /> Reactividad
                </h3>
                  <button onClick={() => randomizeSection('reactivity')} className={`text-yellow-400 hover:text-yellow-300 transition-colors ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`} title="Armonía Aleatoria">
                    <Shuffle size={18} className="icon-neon" />
                  </button>
                </div>
                {renderControl("Sensibilidad", "sensitivity", 0.1, 5.0, 0.1, undefined, false, true)}
                {renderControl("Espectro Freq", "freqRange", 0.1, 1.0, 0.05, undefined, false, true)}
                {renderControl("Persistencia", "trail", 0.01, 1.0, 0.01, undefined, false, true)}
            </div>

            {/* Colors */}
            <div className="liquid-section border-pink-500/30 shadow-[inset_0_0_30px_rgba(236,72,153,0.05)]">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold neon-text-pink flex items-center gap-2">
                  <Palette className="w-5 h-5 icon-neon-pink" /> Cromatismo
                  {isLocked && <Lock size={16} className="text-amber-400" />}
                </h3>
                <button onClick={() => randomizeSection('color')} className={`text-pink-400 hover:text-pink-300 transition-colors ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`} title="Armonía Aleatoria">
                  <Shuffle size={18} className="icon-neon-pink" />
                </button>
              </div>
              
              <div className={`mb-4 flex justify-between items-center bg-pink-900/20 p-3 rounded-2xl border border-pink-500/30 gap-2 ${isLocked ? 'opacity-50 cursor-pointer' : ''}`} onClick={() => { if (isLocked) onShowSubscription(); }}>
                 <label className="text-[10px] sm:text-xs uppercase tracking-wider text-pink-300 font-bold flex items-center gap-2 drop-shadow-[0_0_5px_rgba(236,72,153,0.5)] truncate flex-1">
                    <Music className="w-4 h-4 shrink-0 icon-neon-pink" /> <span className="truncate">Color Armónico</span> {isLocked && <Star size={12} className="text-yellow-500 fill-current" />}
                 </label>
                 <div onClick={() => {
                   if (isLocked) {
                     onShowSubscription();
                     return;
                   }
                   handleChange('harmonicColor', !params.harmonicColor);
                 }} className={`liquid-switch shrink-0 ${params.harmonicColor ? 'active-pink' : ''} ${isLocked ? 'opacity-60' : ''}`}>
                   <div className="liquid-switch-thumb"></div>
                 </div>
              </div>

              {params.harmonicColor ? (
                <div className="animate-in fade-in slide-in-from-top-4 duration-700">
                  {renderControl("Sensibilidad Color", "harmonicSensitivity", 0.1, 5.0, 0.1)}
                  {renderControl("Profundidad Color", "harmonicDepth", 0, 360, 10)}
                </div>
              ) : (
                <div className="animate-in fade-in slide-in-from-top-4 duration-700">
                  {renderControl("Tono Base", "baseHue", 0, 360, 1, undefined, params.autoPilot)}
                  {renderControl("Velocidad Ciclo", "hueSpeed", 0, 5, 0.1)}
                </div>
              )}
              
              <div className="mt-6">
                {renderControl("Rango Gradiente", "hueRange", 0, 360, 1, undefined, false, true)}
                {renderControl("Saturación", "saturation", 0, 100, 1, undefined, false, true)}
                {renderControl("Brillo Base", "brightness", 0, 100, 1, undefined, false, true)}
              </div>
            </div>

            {/* Background */}
            <div className="liquid-section border-cyan-500/30 shadow-[inset_0_0_30px_rgba(0,242,254,0.05)]">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold neon-text flex items-center gap-2">
                  <Palette className="w-5 h-5 icon-neon" /> Fondo
                  {isLocked && <Lock size={16} className="text-amber-400" />}
                </h3>
                <button onClick={() => randomizeSection('background')} className={`text-cyan-400 hover:text-cyan-300 transition-colors ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`} title="Armonía Aleatoria">
                  <Shuffle size={18} className="icon-neon" />
                </button>
              </div>

              <div className="mb-4 bg-black/20 p-4 rounded-2xl border border-white/5">
                <label className="text-xs uppercase tracking-wider text-gray-300 flex items-center gap-2 mb-3 font-semibold">
                  Modo de Fondo
                </label>
                <LiquidSelect
                  value={params.bgMode || 'solid'}
                  onChange={(val) => handleChange('bgMode', val)}
                  options={[
                    { value: 'solid', label: 'Color Sólido' },
                    { value: 'gradient', label: 'Degradado' },
                    { value: 'liquid-rainbow', label: 'Arcoíris Líquido', locked: isLocked },
                    { value: 'crystal-bubbles', label: 'Burbujas de Cristal', locked: isLocked },
                    { value: 'organic-fade', label: 'Transición Orgánica', locked: isLocked },
                    { value: 'morphing-colors', label: 'Colores Mórficos', locked: isLocked }
                  ]}
                />
              </div>

              <div className={`mb-4 bg-black/20 p-4 rounded-2xl border border-white/5 ${isLocked ? 'opacity-50 cursor-pointer' : ''}`} onClick={() => { if (isLocked) onShowSubscription(); }}>
                <div className="flex justify-between items-center mb-3">
                  <label className="text-xs uppercase tracking-wider text-gray-300 font-semibold flex items-center gap-2">
                    Colores Personalizables {isLocked && <Star size={12} className="text-yellow-500 fill-current" />}
                  </label>
                  <button 
                    onClick={() => {
                      if (isLocked) {
                        onShowSubscription();
                        return;
                      }
                      handleChange('bgColors', [...(params.bgColors || []), '#ffffff']);
                    }}
                    className="text-cyan-400 hover:text-cyan-300 text-xs px-2 py-1 bg-cyan-500/10 rounded"
                  >
                    + Añadir
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(params.bgColors || []).map((color, idx) => (
                    <div key={idx} className="relative group">
                      <input 
                        type="color" 
                        value={color} 
                        onChange={(e) => {
                          const newColors = [...(params.bgColors || [])];
                          newColors[idx] = e.target.value;
                          handleChange('bgColors', newColors);
                        }} 
                        className="w-full h-8 rounded cursor-pointer bg-transparent border-none" 
                      />
                      {(params.bgColors || []).length > 1 && (
                        <button 
                          onClick={() => {
                            const newColors = (params.bgColors || []).filter((_, i) => i !== idx);
                            handleChange('bgColors', newColors);
                          }}
                          className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className={`flex justify-between items-center bg-black/20 p-3 rounded-2xl border border-white/5 gap-2 mb-4 ${isLocked ? 'opacity-50 cursor-pointer' : ''}`} onClick={() => { if (isLocked) onShowSubscription(); }}>
                 <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 font-semibold truncate flex-1 flex items-center gap-1">
                   Animado {isLocked && <Star size={12} className="text-yellow-500 fill-current" />}
                 </label>
                 <div onClick={() => {
                   if (isLocked) {
                     onShowSubscription();
                     return;
                   }
                   handleChange('bgAnimatable', !params.bgAnimatable);
                 }} className={`liquid-switch shrink-0 ${params.bgAnimatable ? 'active' : ''} ${isLocked ? 'opacity-60' : ''}`}><div className="liquid-switch-thumb"></div></div>
              </div>

              {renderControl("Velocidad Animación", "bgSpeed", 0, 5, 0.1)}

              <div className={`flex justify-between items-center bg-black/20 p-3 rounded-2xl border border-white/5 gap-2 mb-4 mt-4 ${isLocked ? 'opacity-50 cursor-pointer' : ''}`} onClick={() => { if (isLocked) onShowSubscription(); }}>
                 <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 font-semibold truncate flex-1 flex items-center gap-1">
                   Viñeta {isLocked && <Star size={12} className="text-yellow-500 fill-current" />}
                 </label>
                 <div onClick={() => {
                   if (isLocked) {
                     onShowSubscription();
                     return;
                   }
                   handleChange('bgVignette', !params.bgVignette);
                 }} className={`liquid-switch shrink-0 ${params.bgVignette ? 'active' : ''} ${isLocked ? 'opacity-60' : ''}`}><div className="liquid-switch-thumb"></div></div>
              </div>

              {params.bgVignette && renderControl("Intensidad Viñeta", "bgVignetteIntensity", 0, 1, 0.05)}
            </div>

            {/* Base Geometry */}
            <div className="liquid-section">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold neon-text text-purple-400 flex items-center gap-2" style={{backgroundImage: 'linear-gradient(135deg, #c084fc 0%, #a855f7 100%)'}}>
                  <Maximize className="w-5 h-5 icon-neon" /> Geometría Base
                </h3>
                <button onClick={() => randomizeSection('baseGeometry')} className={`text-purple-400 hover:text-purple-300 transition-colors ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`} title="Armonía Aleatoria">
                  <Shuffle size={18} className="icon-neon" />
                </button>
              </div>
              {renderControl("Factor K", "k", 0.8, 1.2, 0.001, undefined, params.autoPilot, true)}
              {renderControl("Detalle", "iter", 100, 2000, 10, undefined, false, true)}
              {renderControl("Profundidad", "zoom", 0.0002, 3.0, 0.0002, undefined, false, true)}
              {renderControl("Distancia", "distanceZoom", 0.1, 5.0, 0.01, undefined, false, true)}
              {renderControl("Grosor de Línea Espiral", "spiralThickness", 0.1, 10, 0.1, undefined, false, true)}

              {/* Estilo y Proporciones Armónicas del Trazo del Espiral (Continua / Puntos / Líneas Separadas) */}
              <div className="mt-4 pt-3.5 border-t border-white/10 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[10px] sm:text-xs uppercase tracking-wider text-purple-200 font-bold flex items-center gap-1.5">
                    <Sparkles size={13} className="text-purple-300" />
                    <span>Forma del Trazo del Espiral</span>
                  </label>
                  {params.autoPilot && (
                    <button
                      type="button"
                      onClick={() =>
                        setParams((p) => {
                          const locked = p.lockedParams?.includes('spiralRenderMode');
                          return {
                            ...p,
                            lockedParams: locked
                              ? p.lockedParams.filter((k) => k !== 'spiralRenderMode')
                              : [...(p.lockedParams || []), 'spiralRenderMode'],
                          };
                        })
                      }
                      className="text-gray-400 hover:text-white transition-colors flex items-center gap-1 text-[10px] cursor-pointer"
                      title={
                        params.lockedParams?.includes('spiralRenderMode')
                          ? 'Desbloquear cambio automático de forma del trazo'
                          : 'Fijar esta forma del trazo durante el piloto automático'
                      }
                    >
                      {params.lockedParams?.includes('spiralRenderMode') ? (
                        <>
                          <Lock size={13} className="text-indigo-400" />
                          <span className="text-indigo-300 font-semibold">Fijo</span>
                        </>
                      ) : (
                        <>
                          <Unlock size={13} className="opacity-45" />
                          <span className="opacity-65">Auto</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 bg-black/35 p-1.5 rounded-2xl border border-white/10">
                  {(
                    [
                      { id: 'continuous', label: 'Línea Continua' },
                      { id: 'dots', label: 'Puntos' },
                      { id: 'dashed', label: 'Líneas Separadas' },
                    ] as { id: SpiralRenderMode; label: string }[]
                  ).map((opt) => {
                    const active = (params.spiralRenderMode || 'continuous') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setParams((p) => ({
                            ...p,
                            spiralRenderMode: opt.id,
                            lockedParams:
                              p.autoPilot && !p.lockedParams?.includes('spiralRenderMode')
                                ? [...(p.lockedParams || []), 'spiralRenderMode']
                                : p.lockedParams || [],
                          }));
                        }}
                        className={`py-2 px-2 rounded-xl text-[10px] sm:text-xs font-bold transition-opacity cursor-pointer ${
                          active
                            ? 'morph-tab-active text-white'
                            : 'text-slate-300 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {(params.spiralRenderMode || 'continuous') === 'continuous' && (
                  <div className="space-y-1">
                    {renderControl(
                      'Redondeo de Puntas (Esquinas)',
                      'spiralCornerRounding',
                      0.0,
                      1.0,
                      0.02,
                      undefined,
                      false,
                      true
                    )}
                    <p className="text-[10px] text-slate-400 px-1">
                      0 = líneas rectas puras; en modo automático redondea las puntas en momentos armónicos sonoros.
                    </p>
                  </div>
                )}

                {renderControl(
                  params.spiralRenderMode === 'dots'
                    ? 'Tamaño Relativo de Puntos'
                    : 'Longitud Relativa de Trazos',
                  'spiralSegmentSize',
                  0.2,
                  4.0,
                  0.05,
                  undefined,
                  false,
                  true
                )}

                {(params.spiralRenderMode || 'continuous') === 'continuous' && (
                  <div className="space-y-1">
                    {renderControl(
                      'Redondeo de Puntas (Esquinas)',
                      'spiralCornerRounding',
                      0.0,
                      1.0,
                      0.02,
                      undefined,
                      false,
                      true
                    )}
                    <p className="text-[10px] text-slate-400 px-1">
                      0 = líneas rectas puras; en modo automático redondea las puntas en momentos armónicos sonoros.
                    </p>
                  </div>
                )}

                {renderControl(
                  params.spiralRenderMode === 'dots'
                    ? 'Distancia Relativa entre Puntos'
                    : 'Separación Relativa entre Líneas',
                  'spiralSegmentGap',
                  0.2,
                  5.0,
                  0.05,
                  undefined,
                  false,
                  true
                )}

                {params.spiralRenderMode === 'dashed' && (
                  <p className="text-[10px] text-amber-200/80 bg-amber-500/10 border border-amber-400/20 rounded-xl px-2.5 py-1.5">
                    Líneas Separadas: modo manual exclusivo (no se activa en modos automáticos).
                  </p>
                )}

                {params.spiralRenderMode === 'dots' && (
                  <div className="space-y-3 p-2.5 rounded-2xl bg-black/25 border border-purple-400/20">
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-purple-200 font-bold block mb-1.5">
                        Patrón Armónico de Puntos
                      </label>
                      <LiquidSelect
                        value={params.spiralDotPattern || 'harmonicClusters'}
                        onChange={(val) => handleChange('spiralDotPattern', val as SpiralDotPattern)}
                        options={[
                          { value: 'harmonicClusters', label: 'Racimos Armónicos' },
                          { value: 'golden', label: 'Filotaxis Áurea (φ)' },
                          { value: 'chordConstellation', label: 'Constelación Nodal' },
                          { value: 'cymaticPulse', label: 'Ondas Estacionarias' },
                          { value: 'uniform', label: 'Progresión Limpia' },
                        ]}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase tracking-wider text-purple-200 font-bold block mb-1.5">
                        Geometría del Punto
                      </label>
                      <LiquidSelect
                        value={params.spiralDotShape || 'circle'}
                        onChange={(val) => handleChange('spiralDotShape', val as SpiralDotShape)}
                        options={[
                          { value: 'circle', label: 'Esfera Luminosa' },
                          { value: 'diamond', label: 'Cristal Romboidal' },
                          { value: 'star', label: 'Destello Estelar' },
                          { value: 'ring', label: 'Anillo Armónico' },
                        ]}
                      />
                    </div>
                  </div>
                )}

                {(params.spiralRenderMode === 'dots' || params.spiralRenderMode === 'dashed') && (
                  <>
                    {renderControl(
                      'Progresión Radial (Centro → Exterior)',
                      'spiralRadialTaper',
                      0.0,
                      2.0,
                      0.05,
                      undefined,
                      false,
                      true
                    )}
                    {renderControl(
                      'Matiz Armónico de Color',
                      'spiralHarmonicColorShift',
                      0,
                      180,
                      2,
                      undefined,
                      false,
                      true
                    )}
                  </>
                )}

                <div className="flex justify-between items-center bg-black/25 p-2.5 rounded-2xl border border-white/10 gap-2">
                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-200 font-semibold block truncate">
                      Proporción por Resonancia Armónica
                    </span>
                    <span className="text-[10px] text-slate-400 block truncate">
                      Sincroniza tamaño y distancia con intervalos armónicos del sonido
                    </span>
                  </div>
                  <div
                    role="switch"
                    aria-checked={params.spiralHarmonicProportions ?? true}
                    onClick={() =>
                      handleChange('spiralHarmonicProportions', !(params.spiralHarmonicProportions ?? true))
                    }
                    className={`liquid-switch shrink-0 ${(params.spiralHarmonicProportions ?? true) ? 'active' : ''}`}
                  >
                    <div className="liquid-switch-thumb" />
                  </div>
                </div>
              </div>
            </div>

            {/* Transformation */}
            <div className="liquid-section">
              <div className="flex justify-between items-center mb-4">
                 <h3 className="text-lg font-bold neon-text text-green-400 flex items-center gap-2" style={{backgroundImage: 'linear-gradient(135deg, #4ade80 0%, #22c55e 100%)'}}>
                  <RotateCw className="w-5 h-5 icon-neon" /> Transformación
                </h3>
                <div className="flex gap-2">
                  <button onClick={() => randomizeSection('transformation')} className={`text-green-400 hover:text-green-300 transition-colors ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`} title="Armonía Aleatoria">
                    <Shuffle size={18} className="icon-neon" />
                  </button>
                  <button 
                    onClick={() => {
                      if (isLocked) {
                        onShowSubscription();
                        return;
                      }
                      centerSpiral();
                    }}
                    disabled={params.autoPilot || isLocked}
                    className={`liquid-bubble px-3 py-2 text-xs uppercase font-bold text-cyan-300 flex items-center gap-1 ${(params.autoPilot || isLocked) ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <Target size={14} className="icon-neon" /> CENTRAR {isLocked && <Star size={12} className="text-yellow-500 fill-current" />}
                  </button>
                </div>
              </div>
              
              {renderControl("Ángulo ψ", "psi", -6.28, 6.28, 0.01, undefined, params.autoPilot, true)}
              {renderControl("Desplazamiento X", "z0_r", -2, 2, 0.01, undefined, params.autoPilot, true)}
              {renderControl("Desplazamiento Y", "z0_i", -2, 2, 0.01, undefined, params.autoPilot, true)}
            </div>

            {/* VR Section (Versión Alpha) */}
            <div className="liquid-section border-purple-500/30 shadow-[inset_0_0_30px_rgba(168,85,247,0.05)]">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold neon-text text-purple-400 flex items-center gap-2" style={{backgroundImage: 'linear-gradient(135deg, #c084fc 0%, #a855f7 100%)'}}>
                  <Glasses className="w-5 h-5 icon-neon-pink" /> 
                  <span>Realidad Virtual</span>
                  <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30">Versión Alpha</span>
                  {isLocked && <Lock size={16} className="text-amber-400" />}
                </h3>
                <button onClick={() => randomizeSection('vrAr')} className={`text-purple-400 hover:text-purple-300 transition-colors ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`} title="Armonía Aleatoria">
                  <Shuffle size={18} className="icon-neon-pink" />
                </button>
              </div>
              
              <div className="mb-6 flex justify-between items-center bg-black/20 p-3 rounded-2xl border border-white/5 gap-2">
                 <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 font-semibold truncate flex-1 flex items-center gap-1">
                    Modo VR 3D
                    {isLocked && <Lock size={12} className="text-amber-400 cursor-pointer" onClick={onShowSubscription} />}
                 </label>
                 <div 
                   onClick={() => {
                     if (isLocked) {
                       onShowSubscription();
                       return;
                     }
                     const newVrMode = !params.vrMode;
                     if (newVrMode) {
                       setParams(prev => ({
                         ...prev,
                         vrMode: true,
                         vrSplitScreen: false,
                         vrSymmetric: true,
                         vrDepth: 100,
                         vrRadius: 0,
                         vrThickness: 0.1,
                         vrDistance: 0
                       }));
                     } else {
                       handleChange('vrMode', false);
                     }
                   }}
                   className={`liquid-switch shrink-0 ${params.vrMode ? 'active-purple' : ''} ${isLocked ? 'opacity-60' : ''}`}
                 >
                   <div className="liquid-switch-thumb"></div>
                 </div>
              </div>

              {params.vrMode && (
                <div className="animate-in fade-in slide-in-from-top-4 duration-700">
                  <div className="mb-6 flex justify-between items-center bg-black/20 p-3 rounded-2xl border border-white/5 gap-2">
                     <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 font-semibold truncate flex-1 flex items-center gap-1">
                        Modo AR (Cámara)
                         {isLocked && <Lock size={12} className="text-amber-400 cursor-pointer" onClick={onShowSubscription} />}
                     </label>
                     <div 
                       onClick={() => {
                         if (isLocked) {
                           onShowSubscription();
                           return;
                         }
                         handleChange('arMode', !params.arMode);
                       }}
                       className={`liquid-switch shrink-0 ${params.arMode ? 'active-emerald' : ''} ${isLocked ? 'opacity-60' : ''}`}
                     >
                       <div className="liquid-switch-thumb"></div>
                     </div>
                  </div>

                  {params.arMode && (
                    <div className="mb-4 bg-black/20 p-4 rounded-2xl border border-white/5 relative">
                      <label className="text-xs uppercase tracking-wider text-gray-300 flex items-center gap-2 mb-3 font-semibold">
                        Filtro AR {isLocked && <Lock size={12} className="text-amber-400" />}
                      </label>
                      <LiquidSelect
                        value={params.arFilter}
                        onChange={(val) => {
                          if (isLocked) {
                            onShowSubscription();
                            return;
                          }
                          handleChange('arFilter', val);
                        }}
                        options={[
                          { value: "none", label: "Ninguno" },
                          { value: "psychedelic", label: "Psicodélico", locked: isLocked },
                          { value: "noir", label: "Noir (B&N)", locked: isLocked },
                          { value: "neon", label: "Neón", locked: isLocked },
                          { value: "glitch", label: "Glitch", locked: isLocked },
                          { value: "dream", label: "Sueño", locked: isLocked },
                          { value: "hypnotic", label: "Hipnótico", locked: isLocked }
                        ]}
                      />
                      <div className="mt-5">
                        {renderControl("Intensidad Filtro", "arIntensity", 0.0, 1.0, 0.05, undefined, false, true)}
                      </div>
                    </div>
                  )}

                  <div className="space-y-4 mb-4">
                    <div className="flex justify-between items-center bg-black/20 p-3 rounded-2xl border border-white/5 gap-2">
                       <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 font-semibold truncate flex-1">Rotación Manual</label>
                       <div onClick={() => handleChange('vrDragRotation', !params.vrDragRotation)} className={`liquid-switch shrink-0 ${params.vrDragRotation ? 'active-purple' : ''}`}><div className="liquid-switch-thumb"></div></div>
                    </div>
                    <div className="flex justify-between items-center bg-black/20 p-3 rounded-2xl border border-white/5 gap-2">
                       <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 font-semibold truncate flex-1">Pantalla Dividida</label>
                       <div onClick={() => handleChange('vrSplitScreen', !params.vrSplitScreen)} className={`liquid-switch shrink-0 ${params.vrSplitScreen ? 'active-purple' : ''}`}><div className="liquid-switch-thumb"></div></div>
                    </div>
                    <div className="flex justify-between items-center bg-black/20 p-3 rounded-2xl border border-white/5 gap-2">
                       <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 font-semibold truncate flex-1">Portal Infinito</label>
                       <div onClick={() => handleChange('vrSymmetric', !params.vrSymmetric)} className={`liquid-switch shrink-0 ${params.vrSymmetric ? 'active-purple' : ''}`}><div className="liquid-switch-thumb"></div></div>
                    </div>
                  </div>
                  
                  {renderControl("Profundidad Z", "vrDepth", 1, 100, 1, undefined, false, isVRARLocked)}
                  {renderControl("Radio del Portal", "vrRadius", 0, 20, 0.5, undefined, false, isVRARLocked)}
                  {renderControl("Grosor de Línea", "vrThickness", 0.1, 10, 0.1, undefined, false, isVRARLocked)}
                  {renderControl("Desplazamiento Z", "vrDistance", -20, 20, 0.5, undefined, false, isVRARLocked)}
                </div>
              )}
            </div>

            {/* AR Portal Section (Versión Alpha) */}
            <div className="liquid-section border-emerald-500/30 shadow-[inset_0_0_30px_rgba(168,85,247,0.05)]">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-bold neon-text text-emerald-400 flex items-center gap-2" style={{backgroundImage: 'linear-gradient(135deg, #34d399 0%, #10b981 100%)'}}>
                  <Glasses className="w-5 h-5 icon-neon-pink" /> 
                  <span>Portal AR</span>
                  <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">Versión Alpha</span>
                  {isLocked && <Lock size={16} className="text-amber-400" />}
                </h3>
                <button onClick={() => randomizeSection('vrAr')} className={`text-emerald-400 hover:text-emerald-300 transition-colors ${isLocked ? 'opacity-50 cursor-not-allowed' : ''}`} title="Armonía Aleatoria">
                  <Shuffle size={18} className="icon-neon-emerald" />
                </button>
              </div>
              
              <div className="mb-6 flex justify-between items-center bg-black/20 p-3 rounded-2xl border border-white/5 gap-2">
                 <label className="text-[10px] sm:text-xs uppercase tracking-wider text-gray-300 font-semibold truncate flex-1 flex items-center gap-1">
                    Modo Portal Inteligente
                    {isLocked && <Lock size={12} className="text-amber-400 cursor-pointer" onClick={onShowSubscription} />}
                 </label>
                 <div 
                   onClick={() => {
                     if (isLocked) {
                       onShowSubscription();
                       return;
                     }
                     handleChange('arPortalMode', !params.arPortalMode);
                   }}
                   className={`liquid-switch shrink-0 ${params.arPortalMode ? 'active-emerald' : ''} ${isLocked ? 'opacity-60' : ''}`}
                 >
                   <div className="liquid-switch-thumb"></div>
                 </div>
              </div>

              {params.arPortalMode && (
                <div className="animate-in fade-in slide-in-from-top-4 duration-700">
                  {renderControl("Escala del Portal", "arPortalScale", 0.1, 20.0, 0.1, undefined, false, true)}
                  {renderControl("Intensidad Perspectiva", "arPortalPerspectiveIntensity", 0.0, 5.0, 0.1, undefined, false, true)}
                  {renderControl("Amplitud Punto de Fuga", "arPortalVanishingRadius", 0.0, 10.0, 0.1, undefined, false, true)}
                  {renderControl("Difuminado de Profundidad", "arPortalFade", 0.0, 5.0, 0.01, undefined, false, true)}
                  {renderControl("Doblado del Portal", "arPortalBending", 0.0, 1.0, 0.01, undefined, false, true)}
                </div>
              )}
            </div>

            </div>
          </div>
        </div>
      </div>

      {/* Presets Hub Modal (Ventana de 2 opciones: Librería y Biblioteca) */}
      {showPresetModal && (
        <PresetsHubModal
          open={showPresetModal}
          onClose={() => setShowPresetModal(false)}
          currentParams={params}
          setParams={setParams}
          onApplyPreset={(preset) => {
            handleApplyLibraryPreset(preset);
            if (onApplyPreset) onApplyPreset(preset);
          }}
          selectedLibraryPreset={activeSelectedLibraryPreset}
          onSelectLibraryPreset={(preset) => {
            setActiveSelectedLibraryPreset(preset);
            handleApplyLibraryPreset(preset);
            setTargetFolderForSelectedLibraryPreset(selectedFolder === 'all' || selectedFolder === 'none' ? '' : selectedFolder);
          }}
          sync={sync}
          userDisplayName={user?.displayName || (user?.email ? user.email.split('@')[0] : 'Viajero Sónico')}
        />
      )}

      {/* Preset Detail Modal (Comentarios, Recomendaciones Musicales, Ajustes e Información Completa) */}
      {inspectingPreset && (
        <PresetDetailModal
          open={!!inspectingPreset}
          onClose={() => setInspectingPreset(null)}
          preset={inspectingPreset}
          onApplyPreset={(presetToApply) => {
            handleApplyPresetItem(presetToApply);
          }}
          isSelected={
            selectedPresetInfo?.id === inspectingPreset.id ||
            (selectedPresetInfo?.name === (inspectingPreset.name || inspectingPreset.title) &&
              (!inspectingPreset.folder || selectedPresetInfo?.folder === inspectingPreset.folder))
          }
          userDisplayName={user?.displayName || (user?.email ? user.email.split('@')[0] : 'Viajero Sónico')}
        />
      )}

      <SaveToBrainModal
        isOpen={showSaveToBrainModal}
        onClose={() => setShowSaveToBrainModal(false)}
        currentParams={params}
        initialFolder={selectedFolder === 'all' || selectedFolder === 'none' ? '' : selectedFolder}
      />
    </>
  );
};

export default React.memo(ControlPanel);
