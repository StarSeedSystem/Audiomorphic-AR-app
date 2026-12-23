import { detenerPresencia, iniciarPresencia } from './lib/presenciaStarSeed';
import { CURRENT_APP_VERSION } from './hooks/useAppUpdate';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import ControlPanel from './components/ControlPanel';
import VisualizerCanvas from './components/VisualizerCanvas';
import VisualizerVR from './components/VisualizerVR';
import OmniHolographicLayer from './components/OmniHolographicLayer';
import FaceMaskPreview from './components/FaceMaskPreview';
import { BackgroundLayer } from './components/BackgroundLayer';
import { AuthModal } from './components/AuthModal';
import { InfoHubModal, InfoHubTab } from './components/InfoHubModal';
import { LiveTransmissionHub, LiveHubTab } from './components/LiveTransmissionHub';
import LiveRoomOverlay from './components/LiveRoomOverlay';
import { HolographicCard4D } from './components/HolographicCard4D';
import { useStarSeedIdentity } from './hooks/useStarSeedIdentity';
import { useSubscription } from './hooks/useSubscription';
import { useStarSeedSync } from './hooks/useStarSeedSync';
import { useLiveTransmission } from './hooks/useLiveTransmission';
import { handleSpotifyOAuthCallback } from './lib/spotifyBridge';
import { getDesignById, isPersonallyDeliveredCard, NFT_PERSONAL_DELIVERY_NOTE } from './lib/starseedCards';
import { VisualizerParams, DEFAULT_PARAMS, GeometryInfo, GeometryRegime, SacredGeometryMode, SubscriptionTier } from './types';
import { useAudioAnalyzer } from './hooks/useAudioAnalyzer';
import { useAuth } from './contexts/AuthContext';
import ProfileMenu from './components/ProfileMenu';
import StarSeedSymbol from './components/StarSeedSymbol';
import { Zap, Activity, RotateCw, Star, Clock, Info, Heart, BrainCircuit, Radio, Compass, Camera, X } from 'lucide-react';
import { enrichPresetWithHarmonicStroke, computeAutoHarmonicCornerRoundingTarget } from './lib/harmonicSpiralStroke';
import { EMBED, getPresetParams, getSyntheticMetrics } from './utils/embedMode';
import { useChromaticMorph } from './hooks/useChromaticMorph';
import { useMenu3DTilt } from './hooks/useMenu3DTilt';
import { UpdateNotice } from './components/UpdateNotice';
import { usePresets } from './hooks/usePresets';
import { sanitizeVisualizerParams, safeNumber } from './utils/sanitizeParams';

// --- TREATISE DATA: GENESIS & MUSIC ---
const GENESIS_STAGES = [
  { name: 'I. El Vacío (Singularidad)', V: 1, E: 0 },
  { name: 'II. Vesica Piscis (Luz)', V: 2, E: 1 },
  { name: 'III. Semilla de la Vida', V: 7, E: 12 },
  { name: 'IV. Huevo de la Vida (Cubo)', V: 8, E: 12 }, // Cubo
  { name: 'V. Flor de la Vida', V: 19, E: 36 },
  { name: 'VI. Fruto de la Vida', V: 13, E: 24 }, // Vector Equilibrium
  { name: 'VII. Cubo de Metatrón', V: 13, E: 78 }
];

// Additional Platonic definitions for advanced mappings (future use or high energy)
const PLATONIC_FORMS = [
  { name: 'Tetraedro (Fuego)', V: 4, E: 6 },
  { name: 'Octaedro (Aire)', V: 6, E: 12 },
  { name: 'Icosaedro (Agua)', V: 12, E: 30 },
  { name: 'Dodecaedro (Éter)', V: 20, E: 30 }
];

// Paletas coherentes de perturbación ondulada por etapa Génesis y registro tonal
const GENESIS_WAVE_PALETTES: SacredGeometryMode[][] = [
  ['quantumWave', 'goldenSpiral'],
  ['flowerOfLife', 'yinYang'],
  ['flowerOfLife', 'torus', 'lotus'],
  ['platonicSolids', 'vectorEquilibrium', 'goldenSpiral'],
  ['flowerOfLife', 'sriYantra', 'mandala2'],
  ['vectorEquilibrium', 'merkaba', 'cymatics'],
  ['metatron', 'holographicFractal', 'sriYantra'],
];

const SPECTRAL_WAVE_SETS: Record<'bass' | 'mid' | 'treble', SacredGeometryMode[]> = {
  bass: ['torus', 'cymatics', 'sriYantra', 'vectorEquilibrium', 'mandala1', 'metatron'],
  mid: ['flowerOfLife', 'goldenSpiral', 'yinYang', 'treeOfLife', 'mandala2', 'lotus', 'dharmaChakra'],
  treble: ['quantumWave', 'holographicFractal', 'merkaba', 'platonicSolids', 'chakras', 'om', 'mandala3'],
};

// Linear interpolation
const lerp = (start: number, end: number, amt: number) => (1 - amt) * start + amt * end;

// Angle interpolation (radians)
const lerpAngle = (start: number, end: number, amt: number) => {
  const d = end - start;
  const delta = (((d + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return start + delta * amt;
};

// Angle interpolation (degrees)
const lerpAngleDegrees = (start: number, end: number, amt: number) => {
  const d = end - start;
  const delta = (((d + 180) % 360) + 360) % 360 - 180;
  return start + delta * amt;
};

// --- MATH ENGINE: TREATISE ON HARMONIC UNIFICATION ---
const calculateHarmonicGeometry = (V: number, E: number): {
  alpha: number,
  beta: number,
  sigma: number,
  gamma: number,
  k: number,
  psi: number,
  regime: GeometryRegime
} => {
  // 1. INPUTS TOPOLOGICOS
  const alpha = V / 2;       // Variable Dual (Estructura)
  const beta = Math.sqrt(E); // Variable Potencial (Tensión)

  // 2. REGIMEN
  // Primario: Alpha >= Beta (Estabilidad)
  // Reciproco: Alpha < Beta (Tensión)
  // Void check: espiral curva suave hacia el fondo
  if (V === 1 && E === 0) {
    return { alpha: 0.5, beta: 0, sigma: 1, gamma: 0, k: 0.9958, psi: 0.11, regime: 'void' };
  }

  const regime: GeometryRegime = alpha >= beta ? 'primary' : 'reciprocal';

  // 3. TRIANGULO ARMONICO
  const c = Math.max(alpha, beta); // Hipotenusa
  const a = Math.min(alpha, beta); // Cateto Estructural
  // Cateto Base/Oculto: b = sqrt(c^2 - a^2)
  const b = Math.sqrt(Math.max(0, (c * c) - (a * a)));

  // 4. FACTORES DE RESPIRACION
  const sigma = c + b; // Expansión (Yang)
  const gamma = c - b; // Contracción (Yin)

  // 5. ECUACION DE LA ESPIRAL
  let k_raw = (sigma === 0) ? 1 : (gamma / sigma);
  if (b < 0.001) k_raw = 1.0;

  // Dualidad armónica real:
  // - Régimen recíproco (tensión Yin): contracción hacia el fondo profundo (k < 1.0: 0.9925..0.9968)
  // - Régimen primario (expansión Yang): espiral densa multicapa (k > 1.0: 1.0024..1.0078)
  const k =
    regime === 'reciprocal'
      ? safeNumber(0.9968 - (1.0 - k_raw) * 0.0043, 0.9945)
      : safeNumber(1.0024 + (1.0 - k_raw) * 0.0054, 1.0045);

  // Psi = Angulo de Giro = arccos(b/c)
  const ratio = c === 0 ? 1 : Math.max(-1, Math.min(1, b / c));
  const psi = (c === 0) ? 0 : safeNumber(Math.acos(ratio), 0);

  return { alpha: safeNumber(alpha, 0), beta: safeNumber(beta, 0), sigma: safeNumber(sigma, 1), gamma: safeNumber(gamma, 0), k, psi, regime };
};


const App: React.FC = () => {
  const { user, userData, updateSubscription, login, setAuthModalOpen, logout, loginWithGoogle } = useAuth();

  // Load initial params from localStorage if available, otherwise use DEFAULT_PARAMS
  const [params, setParams] = useState<VisualizerParams>(() => {
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    let saved: string | null = null;
    try {
      saved = localStorage.getItem('audiomorphic_params');
    } catch {
      saved = null;
    }
    let initialParams = sanitizeVisualizerParams(null, DEFAULT_PARAMS);

    if (saved) {
      try {
        initialParams = sanitizeVisualizerParams(JSON.parse(saved), DEFAULT_PARAMS);
        // Migración única v3: restaurar geometría principal de líneas rectas (evitando ángulos de bobina pequeña < 0.35 inyectados previamente)
        let migratedV3 = false;
        try {
          migratedV3 = localStorage.getItem('audiomorphic_straight_corners_v3') === '1';
        } catch {
          migratedV3 = false;
        }
        if (!migratedV3) {
          const wrappedPsi = Math.abs(Math.atan2(Math.sin(initialParams.psi || 0), Math.cos(initialParams.psi || 0)));
          if (wrappedPsi < 0.36 || Math.abs(wrappedPsi - Math.PI) < 0.16) {
            initialParams.psi = DEFAULT_PARAMS.psi;
          }
          initialParams.spiralCornerRounding = 0;
          if (!initialParams.autoPilot) {
            initialParams.sgAutoResonance = false;
            initialParams.spiralResonanceModes = [];
          }
          try {
            localStorage.setItem('audiomorphic_straight_corners_v3', '1');
          } catch {
            /* ignore */
          }
        }
        // Migración única v1.6.1: el Campo Holográfico de Frecuencias pasa a estar encendido por
        // defecto en modo automático también para quienes ya tenían ajustes guardados.
        try {
          if (localStorage.getItem('audiomorphic_omni_default_on_v1') !== '1') {
            initialParams.omniFieldEnabled = true;
            initialParams.omniFreqSource = 'liveAudio';
            initialParams.omniGeometryMode = 'autoResonance';
            localStorage.setItem('audiomorphic_omni_default_on_v1', '1');
          }
        } catch {
          /* ignore */
        }
        try {
          localStorage.setItem('audiomorphic_params', JSON.stringify(initialParams));
        } catch {
          /* ignore storage quota errors */
        }
      } catch (e) {
        initialParams = sanitizeVisualizerParams(null, DEFAULT_PARAMS);
      }
    }

    // Si es móvil, forzar micrófono por defecto (sobre-escribe localStorage)
    if (isMobile) {
      initialParams.audioSource = 'microphone';
    }

    // --- StarSeed OS embed overrides (additive, opt-in via URL params) ---
    if (EMBED.active) {
      const presetParams = getPresetParams(EMBED.preset);
      if (presetParams) {
        initialParams = sanitizeVisualizerParams(presetParams, initialParams);
      }
      // autostart / bg both imply the visualizer must run on its own.
      if (EMBED.autostart || EMBED.bg) {
        initialParams.autoPilot = true;
      }
      if (EMBED.bg) {
        // Background mode: never show the floating status pills.
        initialParams.showIndicators = false;
      }
    }

    return initialParams;
  });

  const [showSubscription, setShowSubscription] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [portableCardParam, setPortableCardParam] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('card');
    }
    return null;
  });
  const paramsRef = useRef<VisualizerParams>(params);

  // Integración viva StarSeed OS: identidad, cerebros, neuronas, donaciones y presets
  const identity = useStarSeedIdentity();
  const presetsStore = usePresets();
  const sync = useStarSeedSync(identity.user?.id || user?.id || null);
  const subscription = useSubscription(identity.isLoggedIn);

  // La app aparece como medio de su neurona en StarSeed OS mientras haya sesión.
  const idCuenta = identity.user?.id || user?.id || null;
  useEffect(() => {
    if (!idCuenta || EMBED.bg) return;
    void iniciarPresencia(CURRENT_APP_VERSION);
    return detenerPresencia;
  }, [idCuenta]);

  const [infoHubOpen, setInfoHubOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      return sp.has('info') || window.location.hash.includes('donar') || window.location.hash.includes('info') || window.location.hash.includes('descarg') || window.location.hash.includes('update');
    }
    return false;
  });
  const [infoHubTab, setInfoHubTab] = useState<InfoHubTab>(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const val = sp.get('info');
      if (val === 'donations' || val === 'guide' || val === 'updates' || val === 'ecosystem' || val === 'account' || val === 'presets') {
        return val as InfoHubTab;
      }
      if (window.location.hash.includes('info')) return 'guide';
      if (window.location.hash.includes('descarg') || window.location.hash.includes('update')) return 'updates';
    }
    return 'donations';
  });

  const [selectedLibraryPresetForFolder, setSelectedLibraryPresetForFolder] = useState<any | null>(null);
  const [liveHubOpen, setLiveHubOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('info') === 'live' || window.location.hash === '#envivo' || window.location.hash === '#transmisiones';
    }
    return false;
  });
  const [liveHubTab, setLiveHubTab] = useState<LiveHubTab>('discover');

  const handleOpenLive = useCallback((tab: LiveHubTab = 'discover') => {
    setLiveHubTab(tab);
    setLiveHubOpen(true);
  }, []);

  const handleOpenInfo = useCallback((tab: InfoHubTab = 'donations') => {
    setInfoHubTab(tab);
    setInfoHubOpen(true);
  }, []);

  useEffect(() => {
    void handleSpotifyOAuthCallback();
  }, []);

  // Listen to URL query params (?info=donations, ?info=guide, ?info=updates) and hash (#donar, #info, #descargas)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    const info = sp.get('info');
    if (info === 'live') {
      handleOpenLive('discover');
    } else if (info === 'donations' || info === 'guide' || info === 'updates' || info === 'ecosystem' || info === 'account' || info === 'presets') {
      handleOpenInfo(info as InfoHubTab);
    } else if (window.location.hash === '#envivo' || window.location.hash === '#transmisiones') {
      handleOpenLive('discover');
    } else if (window.location.hash === '#donar' || window.location.hash === '#donaciones' || window.location.hash === '#aportes') {
      handleOpenInfo('donations');
    } else if (window.location.hash === '#descargas' || window.location.hash === '#descargar' || window.location.hash === '#updates' || window.location.hash === '#versiones') {
      handleOpenInfo('updates');
    } else if (window.location.hash === '#info' || window.location.hash === '#about' || window.location.hash === '#ciencia') {
      handleOpenInfo('guide');
    }
  }, [handleOpenInfo, handleOpenLive]);

  // ── AUDIOMORPHIC ES LIBRE Y COMPLETO ───────────────────────────────────────
  // Decision del autor (Alex Bordon Garrigos, 2026-07-13): la app deja de tener
  // planes. TODAS las funciones (Deriva, modos de aleatorizacion, Genesis,
  // geometria sagrada, VR/AR, presets...) quedan abiertas para todo el mundo,
  // con o sin cuenta. No hay muro de acceso, ni prueba, ni corona.
  //
  // Antes esto dependia de `userData.subscriptionTier` (Stripe/Supabase) y solo
  // se desbloqueaba dentro del StarSeed OS (?starseed_os, iframe, referrer).
  // Ahora el desbloqueo es universal: la web oficial ES la version completa.
  //
  // La cuenta sigue existiendo, pero es OPCIONAL: solo sirve para guardar los
  // presets en la nube (sin ella, se guardan en el propio dispositivo).
  const subscriptionTier: SubscriptionTier = 'lifetime';
  const trialEndTime: number | null = null;

  // (Se han eliminado la cuenta atras de la prueba y su expiracion: ya no hay
  // planes. La app entera esta abierta desde el primer segundo.)
  // Sync params to paramsRef and debounce localStorage persistence (avoids 60Hz JSON writes)
  useEffect(() => {
    paramsRef.current = params;
  }, [params]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem('audiomorphic_params', JSON.stringify(sanitizeVisualizerParams(paramsRef.current)));
      } catch {
        /* ignore storage quota errors */
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [params]);

  useEffect(() => {
    const flushParams = () => {
      try {
        localStorage.setItem('audiomorphic_params', JSON.stringify(sanitizeVisualizerParams(paramsRef.current)));
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('pagehide', flushParams);
    return () => window.removeEventListener('pagehide', flushParams);
  }, []);

  const handleSubscribe = async (tier: SubscriptionTier, trialDurationMs?: number) => {
    handleOpenInfo('donations');
  };
  const audioAnalyzer = useAudioAnalyzer();
  const {
    isActive,
    error,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    outputDevices,
    selectedOutputDeviceId,
    setAudioOutputDevice,
    startAudio,
    stopAudio,
    getAudioMetrics
  } = audioAnalyzer;

  const setParamsSynced = useCallback(
    (updater: React.SetStateAction<VisualizerParams>) => {
      setParams((prev) => {
        const baseState = paramsRef.current.autoPilot
          ? {
              ...prev,
              k: paramsRef.current.k,
              psi: paramsRef.current.psi,
              z0_r: paramsRef.current.z0_r,
              z0_i: paramsRef.current.z0_i,
              baseHue: paramsRef.current.baseHue,
              zoom: paramsRef.current.zoom,
              distanceZoom: paramsRef.current.distanceZoom,
              spiralThickness: paramsRef.current.spiralThickness,
              spiralSegmentSize: paramsRef.current.spiralSegmentSize,
              spiralSegmentGap: paramsRef.current.spiralSegmentGap,
              genesisStage: paramsRef.current.genesisStage,
              geometryData: paramsRef.current.geometryData,
            }
          : prev;
        const next = typeof updater === 'function' ? updater(baseState) : updater;
        paramsRef.current = next;
        return next;
      });
    },
    []
  );

  const live = useLiveTransmission({
    params,
    setParams: setParamsSynced,
    paramsRef,
    identity,
    sync,
    audioAnalyzer,
  });

  // --- EMBED: autonomous fallback metrics ---
  // In StarSeed OS background mode the visualizer must ALWAYS move, even when
  // there is no microphone signal. When embedded and audio is not active, we
  // feed the canvas synthetic, time-based metrics so geometry keeps breathing.
  // Outside embed mode this is a no-op passthrough (identical to before).
  const getVisualMetrics = useCallback(
    (sensitivity: number, freqRange: number) => {
      if (EMBED.active && !isActive) {
        return getSyntheticMetrics(1);
      }
      return getAudioMetrics(sensitivity, freqRange);
    },
    [getAudioMetrics, isActive]
  );

  // Motor cromático vivo (reactivo al sonido y tono visual -> CSS vars globales)
  useChromaticMorph(getVisualMetrics, isActive, params.baseHue, params.sensitivity, params.freqRange);

  // --- EMBED: auto-start microphone (?mic=1) ---
  // Tries to capture the mic once on mount. If the browser/iframe denies it,
  // the synthetic fallback above keeps the background animated anyway.
  const micRequestedRef = useRef(false);
  useEffect(() => {
    if (!EMBED.mic || micRequestedRef.current) return;
    micRequestedRef.current = true;
    // Fire-and-forget; startAudio handles its own errors internally.
    Promise.resolve(startAudio('microphone')).catch(() => { });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- EMBED: auto-start camera background (?cam=1) ---
  // Renders the camera feed as a full-screen, non-interactive texture behind
  // the visualizer (AR-style). Silently ignored if the camera is unavailable.
  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const [camActive, setCamActive] = useState(false);
  useEffect(() => {
    if (!EMBED.cam) return;
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        camStreamRef.current = stream;
        if (camVideoRef.current) {
          camVideoRef.current.srcObject = stream;
          await camVideoRef.current.play().catch(() => { });
        }
        setCamActive(true);
      } catch (e) {
        // Camera denied / unavailable -> ignore, visualizer still renders.
      }
    })();
    return () => {
      cancelled = true;
      if (camStreamRef.current) {
        camStreamRef.current.getTracks().forEach((t) => t.stop());
        camStreamRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [controlsVisible, setControlsVisible] = useState(false);
  const [showCameraHudPreview, setShowCameraHudPreview] = useState(true);
  const [showTouchHint, setShowTouchHint] = useState(true);
  const hideTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controlsVisibleRef = useRef(false);
  controlsVisibleRef.current = controlsVisible;
  const menuInteractingRef = useRef(false);
  const interactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuHoveredRef = useRef(false);
  const lastUiSyncTimeRef = useRef(0);

  const menuTilt = useMenu3DTilt({
    maxDeg: 1.85,
    maxTranslatePx: 5.2,
    autoGyro: true,
    enableGlobalSpatial: true,
  });
  const { setInteractionPaused } = menuTilt;

  const setMenuInteracting = useCallback(
    (active: boolean) => {
      menuInteractingRef.current = active;
      setInteractionPaused(active);
      if (interactionTimerRef.current) {
        clearTimeout(interactionTimerRef.current);
        interactionTimerRef.current = null;
      }
      if (active) {
        interactionTimerRef.current = setTimeout(() => {
          menuInteractingRef.current = false;
          setInteractionPaused(false);
        }, 3000);
      }
    },
    [setInteractionPaused]
  );

  useEffect(() => {
    const release = () => {
      if (menuInteractingRef.current) setMenuInteracting(false);
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
    };
  }, [setMenuInteracting]);

  const handleCloseControls = useCallback(() => setControlsVisible(false), []);
  const handleOpenDonations = useCallback(() => handleOpenInfo('donations'), [handleOpenInfo]);

  const resetHideTimer = useCallback(() => {
    if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    const closeSec =
      Number.isFinite(paramsRef.current.menuAutoCloseTime) && paramsRef.current.menuAutoCloseTime > 0
        ? paramsRef.current.menuAutoCloseTime
        : 25;
    hideTimeoutRef.current = setTimeout(() => {
      if (menuHoveredRef.current || menuInteractingRef.current) {
        resetHideTimer();
        return;
      }
      setControlsVisible(false);
    }, closeSec * 1000);
  }, []);

  useEffect(() => {
    if (controlsVisible) {
      setShowTouchHint((prev) => (prev ? false : prev));
      if (paramsRef.current.autoPilot) {
        setParams({ ...paramsRef.current });
      }
      resetHideTimer();
    } else {
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
      menuHoveredRef.current = false;
      setMenuInteracting(false);
    }
    return () => {
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    };
  }, [controlsVisible, resetHideTimer, setMenuInteracting]);

  // Logic Refs
  const animationFrameRef = useRef<number>(0);

  // --- PILOT STATE ---
  const pilotRef = useRef({
    targetK: DEFAULT_PARAMS.k,
    targetPsi: DEFAULT_PARAMS.psi,
    targetZ0_r: DEFAULT_PARAMS.z0_r,
    targetZ0_i: DEFAULT_PARAMS.z0_i,
    targetHue: params.baseHue,
    targetZoom: DEFAULT_PARAMS.zoom,
    targetDistanceZoom: DEFAULT_PARAMS.distanceZoom,
    targetSpiralThickness: DEFAULT_PARAMS.spiralThickness,
    targetSpiralCornerRounding: DEFAULT_PARAMS.spiralCornerRounding,
    targetSpiralSegmentSize: DEFAULT_PARAMS.spiralSegmentSize,
    targetSpiralSegmentGap: DEFAULT_PARAMS.spiralSegmentGap,
    lastSetK: DEFAULT_PARAMS.k,
    lastSetPsi: DEFAULT_PARAMS.psi,
    lastSetZ0_r: DEFAULT_PARAMS.z0_r,
    lastSetZ0_i: DEFAULT_PARAMS.z0_i,
    lastSetBaseHue: params.baseHue,
    lastSetZoom: DEFAULT_PARAMS.zoom,
    lastSetDistanceZoom: DEFAULT_PARAMS.distanceZoom,
    lastSetSpiralThickness: DEFAULT_PARAMS.spiralThickness,
    lastSetSpiralCornerRounding: DEFAULT_PARAMS.spiralCornerRounding,
    lastSetSpiralSegmentSize: DEFAULT_PARAMS.spiralSegmentSize,
    lastSetSpiralSegmentGap: DEFAULT_PARAMS.spiralSegmentGap,
    lastEmittedK: DEFAULT_PARAMS.k,
    lastEmittedPsi: DEFAULT_PARAMS.psi,
    lastEmittedZ0_r: DEFAULT_PARAMS.z0_r,
    lastEmittedZ0_i: DEFAULT_PARAMS.z0_i,
    lastEmittedBaseHue: params.baseHue,
    lastEmittedZoom: DEFAULT_PARAMS.zoom,
    lastEmittedDistanceZoom: DEFAULT_PARAMS.distanceZoom,
    lastEmittedSpiralThickness: DEFAULT_PARAMS.spiralThickness,
    lastEmittedSpiralCornerRounding: DEFAULT_PARAMS.spiralCornerRounding,
    lastEmittedSpiralSegmentSize: DEFAULT_PARAMS.spiralSegmentSize,
    lastEmittedSpiralSegmentGap: DEFAULT_PARAMS.spiralSegmentGap,
    prevVolume: 0,
    lastBeatTime: 0,
    lastModeUpdateTime: 0,
    currentParams: { ...DEFAULT_PARAMS },
    genesisTargetStage: 0,
    sgModesUpdatedThisFrame: false
  });

  const toggleAudio = () => {
    if (isActive) {
      stopAudio();
    } else {
      startAudio(params.audioSource);
    }
  };

  // Handle Apply Preset (Robust Normalization & Instant Pilot Sync)
  const handleApplyPreset = (preset: any) => {
    try {
      const raw = preset?.params || preset?.params_json || preset;
      const parsedRaw = typeof raw === 'string' ? JSON.parse(raw) : { ...raw };
      if (parsedRaw && typeof parsedRaw === 'object') {
        const parsed = enrichPresetWithHarmonicStroke(parsedRaw, {
          id: preset?.id,
          category: preset?.category,
          name: preset?.name || preset?.title,
        });
        // Normalizar compatibilidad con modos de geometría sagrada y ondas de espiral
        if ((parsed as any).sgResonanceModes && !parsed.sacredGeometryModes) {
          parsed.sacredGeometryModes = (parsed as any).sgResonanceModes;
        }
        if ((parsed as any).sgResonanceModes && (!parsed.spiralResonanceModes || parsed.spiralResonanceModes.length === 0)) {
          parsed.spiralResonanceModes = (parsed as any).sgResonanceModes;
        }
        if (parsed.sacredGeometryModes && parsed.sacredGeometryModes.length > 0) {
          parsed.sacredGeometryEnabled = true;
        }
        if (parsed.autoPilotMode === 'genesis') {
          parsed.sacredGeometryEnabled = true;
          parsed.sgAutoResonance = true;
        }

        // Sincronizar inmediatamente los objetivos del piloto automático para evitar desfase o retención
        if (pilotRef.current) {
          const p = pilotRef.current;
          if (typeof parsed.k === 'number' && Number.isFinite(parsed.k)) { p.targetK = parsed.k; p.currentParams.k = parsed.k; p.lastEmittedK = parsed.k; p.lastSetK = parsed.k; }
          if (typeof parsed.psi === 'number' && Number.isFinite(parsed.psi)) { p.targetPsi = parsed.psi; p.currentParams.psi = parsed.psi; p.lastEmittedPsi = parsed.psi; p.lastSetPsi = parsed.psi; }
          if (typeof parsed.zoom === 'number' && Number.isFinite(parsed.zoom)) { p.targetZoom = parsed.zoom; p.currentParams.zoom = parsed.zoom; p.lastEmittedZoom = parsed.zoom; p.lastSetZoom = parsed.zoom; }
          if (typeof parsed.distanceZoom === 'number' && Number.isFinite(parsed.distanceZoom)) { p.targetDistanceZoom = parsed.distanceZoom; p.currentParams.distanceZoom = parsed.distanceZoom; p.lastEmittedDistanceZoom = parsed.distanceZoom; p.lastSetDistanceZoom = parsed.distanceZoom; }
          if (typeof parsed.baseHue === 'number' && Number.isFinite(parsed.baseHue)) { p.targetHue = parsed.baseHue; p.currentParams.baseHue = parsed.baseHue; p.lastEmittedBaseHue = parsed.baseHue; p.lastSetBaseHue = parsed.baseHue; }
          if (typeof parsed.z0_r === 'number' && Number.isFinite(parsed.z0_r)) { p.targetZ0_r = parsed.z0_r; p.currentParams.z0_r = parsed.z0_r; p.lastEmittedZ0_r = parsed.z0_r; p.lastSetZ0_r = parsed.z0_r; }
          if (typeof parsed.z0_i === 'number' && Number.isFinite(parsed.z0_i)) { p.targetZ0_i = parsed.z0_i; p.currentParams.z0_i = parsed.z0_i; p.lastEmittedZ0_i = parsed.z0_i; p.lastSetZ0_i = parsed.z0_i; }
          if (typeof parsed.spiralThickness === 'number' && Number.isFinite(parsed.spiralThickness)) { p.targetSpiralThickness = parsed.spiralThickness; p.currentParams.spiralThickness = parsed.spiralThickness; p.lastEmittedSpiralThickness = parsed.spiralThickness; p.lastSetSpiralThickness = parsed.spiralThickness; }
          const nextCorner = typeof parsed.spiralCornerRounding === 'number' && Number.isFinite(parsed.spiralCornerRounding) ? parsed.spiralCornerRounding : 0;
          p.targetSpiralCornerRounding = nextCorner; p.currentParams.spiralCornerRounding = nextCorner; p.lastEmittedSpiralCornerRounding = nextCorner; p.lastSetSpiralCornerRounding = nextCorner;
          if (typeof parsed.spiralSegmentSize === 'number' && Number.isFinite(parsed.spiralSegmentSize)) { p.targetSpiralSegmentSize = parsed.spiralSegmentSize; p.currentParams.spiralSegmentSize = parsed.spiralSegmentSize; p.lastEmittedSpiralSegmentSize = parsed.spiralSegmentSize; p.lastSetSpiralSegmentSize = parsed.spiralSegmentSize; }
          if (typeof parsed.spiralSegmentGap === 'number' && Number.isFinite(parsed.spiralSegmentGap)) { p.targetSpiralSegmentGap = parsed.spiralSegmentGap; p.currentParams.spiralSegmentGap = parsed.spiralSegmentGap; p.lastEmittedSpiralSegmentGap = parsed.spiralSegmentGap; p.lastSetSpiralSegmentGap = parsed.spiralSegmentGap; }
        }

        setParams(prev => sanitizeVisualizerParams(parsed, prev));
      }
    } catch (e) {
      console.error('Error al aplicar preset:', e);
    }
  };

  // Restart audio if source changes while active

  // --- AUTO PILOT ENGINE ---
  useEffect(() => {
    if (!params.autoPilot) {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      return;
    }

    const updateLoop = () => {
      const currentParams = paramsRef.current;
      if (!currentParams.autoPilot) return;

      // Factor de escala dinámico para móviles (Normalización de proporciones)
      const minDim = Math.min(window.innerWidth, window.innerHeight);
      const isMobile = minDim < 640;
      const scaleFactor = isMobile ? (minDim / 800) : 1.0; // Normalizado contra 800px

      const { volume, frequency, bass, mid, treble } = getAudioMetrics(currentParams.sensitivity, currentParams.freqRange);
      const now = Date.now();
      const p = pilotRef.current;

      let geometryData: GeometryInfo | undefined;
      const isLocked = (key: keyof VisualizerParams) => currentParams.lockedParams?.includes(key);

      // --- STATE SYNCHRONIZATION ---
      // 1. Detect user manual slider drag (if currentParams differs from what we emitted last frame)
      if (Math.abs(currentParams.k - p.lastEmittedK) > 0.001) {
        p.targetK = currentParams.k;
        p.currentParams.k = currentParams.k;
      }
      if (Math.abs(currentParams.psi - p.lastEmittedPsi) > 0.001) {
        p.targetPsi = currentParams.psi;
        p.currentParams.psi = currentParams.psi;
      }
      if (Math.abs(currentParams.z0_r - p.lastEmittedZ0_r) > 0.001) {
        p.targetZ0_r = currentParams.z0_r;
        p.currentParams.z0_r = currentParams.z0_r;
      }
      if (Math.abs(currentParams.z0_i - p.lastEmittedZ0_i) > 0.001) {
        p.targetZ0_i = currentParams.z0_i;
        p.currentParams.z0_i = currentParams.z0_i;
      }
      if (Math.abs(currentParams.baseHue - p.lastEmittedBaseHue) > 0.001) {
        p.targetHue = currentParams.baseHue;
        p.currentParams.baseHue = currentParams.baseHue;
      }
      if (Math.abs(currentParams.zoom - p.lastEmittedZoom) > 0.001) {
        p.targetZoom = currentParams.zoom;
        p.currentParams.zoom = currentParams.zoom;
      }
      if (Math.abs(currentParams.distanceZoom - p.lastEmittedDistanceZoom) > 0.001) {
        p.targetDistanceZoom = currentParams.distanceZoom;
        p.currentParams.distanceZoom = currentParams.distanceZoom;
      }
      if (Math.abs(currentParams.spiralThickness - p.lastEmittedSpiralThickness) > 0.001) {
        p.targetSpiralThickness = currentParams.spiralThickness;
        p.currentParams.spiralThickness = currentParams.spiralThickness;
      }
      if (Math.abs((currentParams.spiralCornerRounding ?? 0) - p.lastEmittedSpiralCornerRounding) > 0.001) {
        p.targetSpiralCornerRounding = currentParams.spiralCornerRounding ?? 0;
        p.currentParams.spiralCornerRounding = currentParams.spiralCornerRounding ?? 0;
      }
      if (Math.abs((currentParams.spiralSegmentSize ?? 1) - p.lastEmittedSpiralSegmentSize) > 0.001) {
        p.targetSpiralSegmentSize = currentParams.spiralSegmentSize ?? 1;
        p.currentParams.spiralSegmentSize = currentParams.spiralSegmentSize ?? 1;
      }
      if (Math.abs((currentParams.spiralSegmentGap ?? 1) - p.lastEmittedSpiralSegmentGap) > 0.001) {
        p.targetSpiralSegmentGap = currentParams.spiralSegmentGap ?? 1;
        p.currentParams.spiralSegmentGap = currentParams.spiralSegmentGap ?? 1;
      }

      // 2. Detect ControlPanel target updates
      if (currentParams.targetK !== undefined && currentParams.targetK !== p.lastSetK) {
        p.targetK = currentParams.targetK;
        p.lastSetK = currentParams.targetK;
      }
      if (currentParams.targetPsi !== undefined && currentParams.targetPsi !== p.lastSetPsi) {
        p.targetPsi = currentParams.targetPsi;
        p.lastSetPsi = currentParams.targetPsi;
      }
      if (currentParams.targetZ0_r !== undefined && currentParams.targetZ0_r !== p.lastSetZ0_r) {
        p.targetZ0_r = currentParams.targetZ0_r;
        p.lastSetZ0_r = currentParams.targetZ0_r;
      }
      if (currentParams.targetZ0_i !== undefined && currentParams.targetZ0_i !== p.lastSetZ0_i) {
        p.targetZ0_i = currentParams.targetZ0_i;
        p.lastSetZ0_i = currentParams.targetZ0_i;
      }
      if (currentParams.targetBaseHue !== undefined && currentParams.targetBaseHue !== p.lastSetBaseHue) {
        p.targetHue = currentParams.targetBaseHue;
        p.lastSetBaseHue = currentParams.targetBaseHue;
      }
      if (currentParams.targetZoom !== undefined && currentParams.targetZoom !== p.lastSetZoom) {
        p.targetZoom = currentParams.targetZoom;
        p.lastSetZoom = currentParams.targetZoom;
      }
      if (currentParams.targetDistanceZoom !== undefined && currentParams.targetDistanceZoom !== p.lastSetDistanceZoom) {
        p.targetDistanceZoom = currentParams.targetDistanceZoom;
        p.lastSetDistanceZoom = currentParams.targetDistanceZoom;
      }
      if (currentParams.targetSpiralThickness !== undefined && currentParams.targetSpiralThickness !== p.lastSetSpiralThickness) {
        p.targetSpiralThickness = currentParams.targetSpiralThickness;
        p.lastSetSpiralThickness = currentParams.targetSpiralThickness;
      }
      if (currentParams.targetSpiralCornerRounding !== undefined && currentParams.targetSpiralCornerRounding !== p.lastSetSpiralCornerRounding) {
        p.targetSpiralCornerRounding = currentParams.targetSpiralCornerRounding;
        p.lastSetSpiralCornerRounding = currentParams.targetSpiralCornerRounding;
      }
      if (currentParams.targetSpiralSegmentSize !== undefined && currentParams.targetSpiralSegmentSize !== p.lastSetSpiralSegmentSize) {
        p.targetSpiralSegmentSize = currentParams.targetSpiralSegmentSize;
        p.lastSetSpiralSegmentSize = currentParams.targetSpiralSegmentSize;
      }
      if (currentParams.targetSpiralSegmentGap !== undefined && currentParams.targetSpiralSegmentGap !== p.lastSetSpiralSegmentGap) {
        p.targetSpiralSegmentGap = currentParams.targetSpiralSegmentGap;
        p.lastSetSpiralSegmentGap = currentParams.targetSpiralSegmentGap;
      }

      // --- AUDIO REACTIVE DRIFT & PULSES ---
      let pulseK = 0;
      let pulsePsi = 0;
      let pulseZ0_r = 0;
      let pulseZ0_i = 0;
      let pulseHue = 0;
      let pulseZoom = 0;
      let pulseDistanceZoom = 0;
      let pulseSpiralThickness = 0;

      const applyModeLocks = (autoSelected: string[], current: string[], prefix: string) => {
        const result = new Set<string>();
        for (const mode of autoSelected) {
          if (!isLocked(`${prefix}_${mode}` as any)) result.add(mode);
        }
        for (const mode of current) {
          if (isLocked(`${prefix}_${mode}` as any)) result.add(mode);
        }
        return Array.from(result);
      };

      // --- GENESIS MODE (Treatise Implementation) ---
      if (currentParams.autoPilotMode === 'genesis') {

        // 1. Determine Stage based on Energy
        const emotionSens = currentParams.autoEmotionSensitivity ?? 0.5;
        const energy = (volume + (bass * 0.3) + (mid * 0.2) + (treble * 0.1)) * (0.5 + emotionSens);

        let stageIdx = 0;
        if (energy < 0.05) stageIdx = 0;      // Void
        else if (energy < 0.15) stageIdx = 1; // Vesica
        else if (energy < 0.30) stageIdx = 2; // Seed
        else if (energy < 0.45) stageIdx = 3; // Egg (Cube)
        else if (energy < 0.60) stageIdx = 4; // Flower
        else if (energy < 0.75) stageIdx = 5; // Fruit
        else stageIdx = 6;                    // Metatron (Max complexity)

        if (Math.abs(stageIdx - p.genesisTargetStage) > 0.1) {
          p.genesisTargetStage = stageIdx;
        }

        const safeStageIdx = Math.max(0, Math.min(GENESIS_STAGES.length - 1, Math.round(p.genesisTargetStage || 0)));
        const currentStage = GENESIS_STAGES[safeStageIdx] ?? GENESIS_STAGES[0];
        const math = calculateHarmonicGeometry(currentStage.V, currentStage.E);

        // Audio reactivity modulates the strict math slightly (Breathing)
        const breathing = math.k >= 1.0
          ? 1.0 + (volume * 0.004 * (emotionSens * 2))
          : 1.0 - (volume * 0.003 * (emotionSens * 2));

        p.targetPsi = math.psi > 0.01 ? math.psi : DEFAULT_PARAMS.psi;
        p.targetK = math.k * breathing;
        p.targetZ0_r = 0;
        p.targetZ0_i = 0;

        if (math.regime === 'primary') {
          p.targetHue = 200 - (p.genesisTargetStage * 10); // Cool colors
        } else if (math.regime === 'reciprocal') {
          p.targetHue = 0 + (p.genesisTargetStage * 5); // Warm/Hot colors
        } else {
          p.targetHue = 240; // Void = Dark Blue
        }

        geometryData = {
          V: currentStage.V,
          E: currentStage.E,
          alpha: math.alpha,
          beta: math.beta,
          regime: math.regime,
          name: currentStage.name
        };

        pulseZoom += (volume * 0.00024);
        pulseDistanceZoom += (volume * 0.08 * scaleFactor);
        pulseSpiralThickness += (bass * 0.04 * scaleFactor);
        pulseK += (p.currentParams.k < 1.0 ? -1 : 1) * (bass * 0.0035);
        pulseZ0_r += Math.sin(now * 0.0016) * (mid * 0.015);
        pulseZ0_i += Math.cos(now * 0.0014) * (treble * 0.015);
        pulsePsi += (0.00055 + mid * 0.0008) * (currentParams.autoSpeed ?? 1.0);
        pulseHue += (0.12 + volume * 0.5) * (currentParams.autoSpeed ?? 1.0);

        // Viaje automático de profundidad hacia el fondo y retorno orgánico en Génesis
        const deepPlunge = 0.5 - 0.5 * Math.cos(now * 0.00038 + safeStageIdx * 0.85); // 0..1 (1 = fondo profundo)
        const targetDeepZoom = lerp(0.00135, 0.00020, deepPlunge) + bass * 0.00035;
        const targetDeepDist = lerp(1.65, 0.26, deepPlunge) + Math.sin(now * 0.00052) * 0.18 + bass * 0.32;
        p.targetZoom += (targetDeepZoom - p.targetZoom) * 0.012;
        p.targetDistanceZoom += (targetDeepDist - p.targetDistanceZoom) * 0.012;
      }
      // --- HARMONIC MODE (Musical Geometry) ---
      else if (currentParams.autoPilotMode === 'harmonic') {
        const emotionSens = currentParams.autoEmotionSensitivity ?? 0.5;
        const rawNote = Math.floor((Number.isFinite(frequency) ? frequency : 0) * 36);
        const noteIndex = ((rawNote % 12) + 12) % 12;
        const safeRoot = Number.isFinite(currentParams.rootNote) ? Math.round(currentParams.rootNote) : 0;
        const interval = (((noteIndex - safeRoot) % 12) + 12) % 12;

        let V = 12, E = 12, name = "Cromática";
        switch (interval) {
          case 6: V = 2; E = 1; name = "Tritono"; break;
          case 4: V = 3; E = 3; name = "Aumentada"; break;
          case 3: V = 4; E = 4; name = "Disminuida"; break;
          case 2: V = 6; E = 6; name = "Tonos Enteros"; break;
          case 7: V = 7; E = 7; name = "Escala Mayor"; break;
          case 9: V = 7; E = 12; name = "Sexta Armónica"; break;
          default: V = 12; E = 12; name = "Cromática"; break;
        }

        const math = calculateHarmonicGeometry(V, E);
        const breathing = math.k >= 1.0
          ? 1.0 + (volume * 0.004 * (emotionSens * 2))
          : 1.0 - (volume * 0.003 * (emotionSens * 2));

        p.targetPsi = math.psi;
        p.targetK = math.k * breathing;
        p.targetHue = (noteIndex * 30) % 360;
        p.targetZ0_r = 0;
        p.targetZ0_i = 0;

        geometryData = {
          V, E, alpha: math.alpha, beta: math.beta, regime: math.regime, name
        };

        pulseZoom += (volume * 0.00022);
        pulseDistanceZoom += (volume * 0.07 * scaleFactor);
        pulseSpiralThickness += (bass * 0.04 * scaleFactor);
        pulseK += (p.currentParams.k < 1.0 ? -1 : 1) * (bass * 0.0035);
        pulseZ0_r += Math.sin(now * 0.0016) * (mid * 0.015);
        pulseZ0_i += Math.cos(now * 0.0014) * (treble * 0.015);
        pulsePsi += (0.00065 + mid * 0.0008) * (currentParams.autoSpeed ?? 1.0);
        pulseHue += (0.14 + volume * 0.5) * (currentParams.autoSpeed ?? 1.0);

        // Viaje continuo de profundidad hacia el fondo y acercamiento armónico
        const harmPlunge = 0.5 - 0.5 * Math.cos(now * 0.00034); // 0..1 (1 = inmersión profunda hacia el fondo)
        const targetHarmZoom = lerp(0.00132, 0.00018, harmPlunge) + mid * 0.00035;
        const targetHarmDist = lerp(1.62, 0.24, harmPlunge) + Math.sin(now * 0.00046) * 0.18 + bass * 0.28;
        p.targetZoom += (targetHarmZoom - p.targetZoom) * 0.011;
        p.targetDistanceZoom += (targetHarmDist - p.targetDistanceZoom) * 0.011;
      }
      // --- DRIFT & ADVANCED RANDOM MODES ---
      else {
        const emotionSens = currentParams.autoRelationshipMode === 'empathetic' ? (currentParams.autoEmotionSensitivity ?? 0.5) : 0.5;
        const fluidity = currentParams.autoRelationshipMode === 'empathetic' ? (currentParams.autoStyleFluidity ?? 0.5) : 0.5;
        const speed = currentParams.autoSpeed ?? 1.0;

        // Time Delay
        let beatCooldown = 0;
        if (currentParams.autoTimeDelayMode === 'custom') {
          beatCooldown = currentParams.autoTimeDelay * 1000;
        } else if (currentParams.autoTimeDelayMode === 'smart') {
          beatCooldown = (3000 - (fluidity * 2000)) / Math.max(0.1, speed);
        }

        // Los golpes de ritmo varían k, profundidad y centro, pero no deben cambiar de régimen
        // (espiral hacia el fondo / expansiva) ni sacar el punto de fuga de su centro: eso solo lo decide
        // la regeneración del modo. Guardamos el estado previo para acotarlo tras los golpes.
        const kInwardBeforeBeats = p.targetK < 1.0;
        const z0BeforeBeatR = p.targetZ0_r;
        const z0BeforeBeatI = p.targetZ0_i;
        const isDjMode = currentParams.autoRandomMode === 'dj';

        // Mode-specific continuous audio reactivity
        if (currentParams.autoRandomMode === 'sacred') {
          const isHarmonic = mid > 0.4 && treble < 0.8 && volume > 0.2;
          const isDeepResonance = bass > 0.6 && volume > 0.4;

          if ((isHarmonic || isDeepResonance) && (now - p.lastBeatTime > beatCooldown)) {
            p.lastBeatTime = now;
            p.targetPsi += (Math.PI / 4) * (isDeepResonance ? 0.35 : 0.6);
            p.targetK += (Math.random() - 0.5) * 0.003 * emotionSens;
            p.targetZoom += (Math.random() - 0.5) * 0.0003 * emotionSens;
            p.targetDistanceZoom += (Math.random() - 0.5) * 0.25 * emotionSens;
            p.targetSpiralThickness += (Math.random() - 0.5) * 0.18 * emotionSens;
          }
          pulsePsi += (0.0006 + mid * 0.0004 * (0.5 + emotionSens)) * speed;
          pulseHue += (0.1 + fluidity * 0.2) * speed;
          pulseZoom += (volume * 0.00018);
          pulseDistanceZoom += (volume * 0.05);
          pulseSpiralThickness += (bass * 0.04);
          pulseK += (p.currentParams.k < 1.0 ? -1 : 1) * (bass * 0.0025);
          pulseZ0_r += Math.sin(now * 0.0014) * (mid * 0.008);
          pulseZ0_i += Math.cos(now * 0.0012) * (treble * 0.008);
        }
        else if (currentParams.autoRandomMode === 'rhythmic') {
          const isBeat = bass > 0.6;
          const isSnare = treble > 0.6 && mid > 0.5;

          if ((isBeat || isSnare) && (now - p.lastBeatTime > beatCooldown)) {
            p.lastBeatTime = now;
            p.targetPsi += (Math.PI / 3) * (isBeat ? 0.55 : -0.55);
            p.targetK += (Math.random() > 0.5 ? 1 : -1) * (volume * 0.0045);
            p.targetZoom += (Math.random() > 0.5 ? 1 : -1) * (volume * 0.00045);
            p.targetDistanceZoom += (Math.random() > 0.5 ? 1 : -1) * (volume * 0.45);
            p.targetSpiralThickness += (Math.random() > 0.5 ? 1 : -1) * (volume * 0.22);
            if (isSnare) {
              p.targetZ0_r += (Math.random() - 0.5) * 0.28 * emotionSens;
              p.targetZ0_i += (Math.random() - 0.5) * 0.28 * emotionSens;
            }
          }
          pulsePsi += (0.0009 + mid * 0.0018) * speed;
          pulseHue += (0.2 + volume * 2.5) * speed;
          pulseZoom += (volume * 0.00028);
          pulseDistanceZoom += (volume * 0.09);
          pulseSpiralThickness += (bass * 0.08);
          pulseK += (p.currentParams.k < 1.0 ? -1 : 1) * (bass * 0.0045);
          pulseZ0_r += Math.sin(now * 0.0018) * (mid * 0.014);
          pulseZ0_i += Math.cos(now * 0.0016) * (treble * 0.014);
        }
        else {
          // Default/Smart/DJ/Rainbow/Astral/Drift
          const isBeat = currentParams.autoRelationshipMode === 'empathetic'
            ? bass > (0.6 - (emotionSens * 0.4)) || volume > (0.7 - (emotionSens * 0.3))
            : bass > 0.6 || volume > 0.7;

          if (isBeat && (now - p.lastBeatTime > beatCooldown)) {
            p.lastBeatTime = now;
            p.targetPsi += (Math.random() * 0.45 + 0.1) * Math.PI * 0.35;
            p.targetZoom += (Math.random() * 0.0007 - 0.00038) * emotionSens;
            p.targetDistanceZoom += (Math.random() * 0.75 - 0.42) * emotionSens;
            p.targetSpiralThickness += (Math.random() * 0.28 - 0.14) * emotionSens;

            if (currentParams.autoRelationshipMode === 'technical') {
              p.targetK += (Math.random() > 0.5 ? 1 : -1) * (volume * 0.0045);
              p.targetZ0_r += (Math.random() > 0.5 ? 1 : -1) * (frequency * 0.14);
              p.targetZ0_i += (Math.random() > 0.5 ? 1 : -1) * (volume * 0.14);
            } else {
              if (Math.random() < fluidity) {
                p.targetK += (Math.random() * 0.008 - 0.004) * emotionSens;
              }
              if (Math.random() < fluidity * 0.65) {
                p.targetZ0_r += (Math.random() * 0.28 - 0.14) * emotionSens;
                p.targetZ0_i += (Math.random() * 0.28 - 0.14) * emotionSens;
              }
            }
          }

          if (currentParams.autoRelationshipMode === 'technical') {
            pulsePsi += (0.0008 + mid * 0.0012) * speed;
            pulseHue += (0.18 + volume * 2.0) * speed;
            pulseZoom += (volume * 0.00025);
            pulseDistanceZoom += (volume * 0.08);
            pulseSpiralThickness += (bass * 0.05);
            pulseK += (p.currentParams.k < 1.0 ? -1 : 1) * (bass * 0.004);
            pulseZ0_r += Math.sin(now * 0.0016) * (mid * 0.012);
            pulseZ0_i += Math.cos(now * 0.0014) * (treble * 0.012);
          } else {
            pulsePsi += (0.0007 + mid * 0.0006 * (0.5 + emotionSens)) * speed;
            pulseHue += (0.2 + fluidity * 0.5) * (0.5 + emotionSens) * speed;
            pulseZoom += (volume * 0.0002);
            pulseDistanceZoom += (volume * 0.06);
            pulseSpiralThickness += (bass * 0.03);
            pulseK += (p.currentParams.k < 1.0 ? -1 : 1) * (bass * 0.0028);
            pulseZ0_r += Math.sin(now * 0.0015) * (mid * 0.01);
            pulseZ0_i += Math.cos(now * 0.0013) * (treble * 0.01);
          }
        }

        if ((p.targetK < 1.0) !== kInwardBeforeBeats) {
          p.targetK = kInwardBeforeBeats ? 0.9988 : 1.0012;
        }
        if (isDjMode) {
          // Modo DJ: el centro se mantiene; los golpes solo lo mueven un 30% de lo normal.
          p.targetZ0_r = z0BeforeBeatR + (p.targetZ0_r - z0BeforeBeatR) * 0.3;
          p.targetZ0_i = z0BeforeBeatI + (p.targetZ0_i - z0BeforeBeatI) * 0.3;
          p.targetZ0_r = Math.max(-0.12, Math.min(0.12, p.targetZ0_r));
          p.targetZ0_i = Math.max(-0.12, Math.min(0.12, p.targetZ0_i));
        }
      }

      // --- PHYSICS & REGENERATION ---
      let alpha = 0.06;

      if (currentParams.autoParamRegenMode === 'custom') {
        const delayFrames = Math.max(1, currentParams.autoParamRegenDelay * 60);
        const bufferFactor = 1.0 + (volume * (currentParams.autoParamRegenBuffer / 100));
        alpha = Math.min(0.16, (1.0 / delayFrames) * bufferFactor);
      } else if (currentParams.autoParamRegenMode === 'instant') {
        alpha = 0.14;
      } else {
        const viscosity = currentParams.autoViscosity ?? 0.96;
        const fluidity = currentParams.autoStyleFluidity ?? 0.5;
        const emotionSens = currentParams.autoEmotionSensitivity ?? 0.5;
        alpha = (1 - viscosity) * 0.08 * (0.5 + fluidity * 1.5);
        if (volume > 0.3) alpha *= (1.0 + emotionSens * 0.6);
      }

      const ratioLeveler = (currentParams.autoParamRatioLeveler ?? 50) / 100;
      const adjustedAlpha = Math.max(0.004, Math.min(0.14, alpha * (1.0 - ratioLeveler * 0.72)));

      // Viaje automático continuo hacia el fondo profundo manteniendo líneas rectas centradas
      const depthVoyage = 0.5 - 0.5 * Math.cos(now * 0.00033); // 0 = primer plano, 1 = inmersión profunda al fondo
      const kAttractor = p.targetK < 1.0 ? 0.9942 : 1.0052;
      const zoomAttractor = lerp(0.00145, 0.00018, depthVoyage);
      const distAttractor = lerp(1.75, 0.22, depthVoyage) + Math.sin(now * 0.00047) * 0.22;
      const thickCenter = 1.18;

      if (currentParams.autoPilotMode !== 'genesis' && currentParams.autoPilotMode !== 'harmonic') {
        p.targetK += (kAttractor - p.targetK) * 0.0025;
        p.targetZ0_r += (0 - p.targetZ0_r) * 0.006;
        p.targetZ0_i += (0 - p.targetZ0_i) * 0.006;
        p.targetZoom += (zoomAttractor - p.targetZoom) * 0.0055;
        p.targetDistanceZoom += (distAttractor - p.targetDistanceZoom) * 0.0055;
        p.targetSpiralThickness += (thickCenter - p.targetSpiralThickness) * 0.0035;
      } else {
        p.targetSpiralThickness += (thickCenter - p.targetSpiralThickness) * 0.0025;
      }

      // Dual-regime bounds: soporta tanto espirales contraídas hacia el fondo (0.985..0.9988)
      // como espirales expansivas densas (1.0012..1.016), evitando únicamente el punto muerto k=1.0
      p.targetK = Math.max(0.985, Math.min(1.016, p.targetK));
      if (p.targetK > 0.9988 && p.targetK < 1.0) p.targetK = 0.9988;
      else if (p.targetK >= 1.0 && p.targetK < 1.0012) p.targetK = 1.0012;

      p.targetZ0_r = Math.max(-1.05, Math.min(1.05, p.targetZ0_r));
      p.targetZ0_i = Math.max(-1.05, Math.min(1.05, p.targetZ0_i));
      p.targetZoom = Math.max(0.00012, Math.min(0.0042, p.targetZoom));
      p.targetDistanceZoom = Math.max(0.14, Math.min(2.85, p.targetDistanceZoom));
      p.targetSpiralThickness = Math.max(0.55, Math.min(3.0, p.targetSpiralThickness));
      if (currentParams.spiralHarmonicProportions ?? true) {
        const harmRatio = 0.85 + (bass * 0.45) + (mid * 0.22);
        const gapHarm = 0.86 + (treble * 0.48) + ((1 - volume) * 0.16);
        p.targetSpiralSegmentSize += (harmRatio - p.targetSpiralSegmentSize) * 0.025;
        p.targetSpiralSegmentGap += (gapHarm - p.targetSpiralSegmentGap) * 0.025;
      }
      p.targetSpiralSegmentSize = Math.max(0.35, Math.min(2.8, p.targetSpiralSegmentSize));
      p.targetSpiralSegmentGap = Math.max(0.35, Math.min(3.2, p.targetSpiralSegmentGap));
      if (!isLocked('spiralCornerRounding')) {
        p.targetSpiralCornerRounding = computeAutoHarmonicCornerRoundingTarget(
          currentParams,
          { volume, frequency, bass, mid, treble },
          p.prevVolume,
          now
        );
      }
      p.prevVolume = volume;
      const combinedZoom = p.targetZoom * p.targetDistanceZoom;
      if (combinedZoom < 0.000042) {
        p.targetDistanceZoom = Math.min(2.85, 0.000042 / p.targetZoom);
      } else if (combinedZoom > 0.0072) {
        p.targetDistanceZoom = Math.max(0.14, 0.0072 / p.targetZoom);
      }

      // Lerp base values towards targets smoothly (sin cruzar lentamente la banda muerta k=1.0)
      if (!isLocked('k')) {
        const sameSide = (p.currentParams.k < 1.0 && p.targetK < 1.0) || (p.currentParams.k >= 1.0 && p.targetK >= 1.0);
        p.currentParams.k = sameSide
          ? lerp(p.currentParams.k, p.targetK, adjustedAlpha)
          : p.targetK;
      }
      if (!isLocked('psi')) p.currentParams.psi = lerpAngle(p.currentParams.psi, p.targetPsi, adjustedAlpha);
      if (!isLocked('z0_r')) p.currentParams.z0_r = lerp(p.currentParams.z0_r, p.targetZ0_r, adjustedAlpha);
      if (!isLocked('z0_i')) p.currentParams.z0_i = lerp(p.currentParams.z0_i, p.targetZ0_i, adjustedAlpha);
      if (!isLocked('baseHue')) p.currentParams.baseHue = lerpAngleDegrees(p.currentParams.baseHue, p.targetHue, adjustedAlpha * 0.5);
      if (!isLocked('zoom')) p.currentParams.zoom = lerp(p.currentParams.zoom, p.targetZoom, adjustedAlpha * 0.55);
      if (!isLocked('distanceZoom')) p.currentParams.distanceZoom = lerp(p.currentParams.distanceZoom, p.targetDistanceZoom, adjustedAlpha * 0.55);
      if (!isLocked('spiralThickness')) p.currentParams.spiralThickness = lerp(p.currentParams.spiralThickness, p.targetSpiralThickness, adjustedAlpha * 0.6);
      if (!isLocked('spiralCornerRounding')) {
        const curCorner = p.currentParams.spiralCornerRounding ?? 0;
        const tgtCorner = Math.max(0, Math.min(1, p.targetSpiralCornerRounding ?? 0));
        const cornerAlpha = tgtCorner < curCorner
          ? 0.14
          : Math.max(0.035, adjustedAlpha * 0.9);
        const blendedCorner = lerp(curCorner, tgtCorner, cornerAlpha);
        p.currentParams.spiralCornerRounding = blendedCorner < 0.012 && tgtCorner === 0 ? 0 : blendedCorner;
      }
      if (!isLocked('spiralSegmentSize')) p.currentParams.spiralSegmentSize = lerp(p.currentParams.spiralSegmentSize ?? 1, p.targetSpiralSegmentSize, adjustedAlpha * 0.5);
      if (!isLocked('spiralSegmentGap')) p.currentParams.spiralSegmentGap = lerp(p.currentParams.spiralSegmentGap ?? 1, p.targetSpiralSegmentGap, adjustedAlpha * 0.5);

      // Evolución automática continua de variantes curvas/onduladas del espiral en TODOS los modos automáticos
      const prevStage = Math.round(p.currentParams.genesisStage ?? -1);
      const stageChanged = currentParams.autoPilotMode === 'genesis' && Math.round(p.genesisTargetStage) !== prevStage;
      const modeCooldownMs =
        currentParams.autoTimeDelayMode === 'custom'
          ? Math.max(2400, (currentParams.autoTimeDelay || 2) * 1800)
          : 5200;
      const existingSpiralModes = Array.isArray(currentParams.spiralResonanceModes) ? currentParams.spiralResonanceModes : [];
      const needsInitialWave = existingSpiralModes.length === 0;
      if (
        !isLocked('spiralResonanceModes') &&
        (currentParams.sgAutoResonance || currentParams.autoPilotMode === 'genesis') &&
        (needsInitialWave || stageChanged || now - p.lastModeUpdateTime > modeCooldownMs)
      ) {
        p.lastModeUpdateTime = now;
        let autoWaveSelection: SacredGeometryMode[];
        if (currentParams.autoPilotMode === 'genesis') {
          const idx = Math.max(0, Math.min(GENESIS_WAVE_PALETTES.length - 1, Math.round(p.genesisTargetStage || 0)));
          autoWaveSelection = GENESIS_WAVE_PALETTES[idx];
        } else {
          const reg =
            volume < 0.03
              ? (['mid', 'bass', 'treble'] as const)[Math.floor(now / Math.max(3000, modeCooldownMs)) % 3]
              : bass >= mid && bass >= treble
              ? 'bass'
              : treble > mid
              ? 'treble'
              : 'mid';
          const pool = SPECTRAL_WAVE_SETS[reg];
          const phaseIdx = Math.floor(now / Math.max(2800, modeCooldownMs)) % pool.length;
          if (!needsInitialWave && existingSpiralModes.length >= 2) {
            // Rotación líquida de 1 variante por ciclo para que las curvas evolucionen con suavidad
            const nextRot = existingSpiralModes.slice(1, 3);
            const candidate = pool.find((m) => !nextRot.includes(m)) || pool[phaseIdx];
            autoWaveSelection = [...nextRot, candidate];
          } else {
            autoWaveSelection = [
              pool[phaseIdx],
              pool[(phaseIdx + 2) % pool.length],
              ...(volume > 0.4 ? [pool[(phaseIdx + 4) % pool.length]] : [pool[(phaseIdx + 1) % pool.length]]),
            ];
          }
        }
        const mergedSpiral = applyModeLocks(autoWaveSelection, existingSpiralModes, 'spiralMode') as SacredGeometryMode[];
        const changedSpiral =
          mergedSpiral.length !== existingSpiralModes.length ||
          mergedSpiral.some((m, i) => existingSpiralModes[i] !== m);
        if (changedSpiral) {
          p.currentParams.spiralResonanceModes = mergedSpiral;
          p.sgModesUpdatedThisFrame = true;
        }
        if (
          currentParams.autoPilotMode === 'genesis' &&
          currentParams.sacredGeometryEnabled &&
          currentParams.sgAutoHarmonic &&
          currentParams.autoRandomMode === 'none' &&
          !isLocked('sacredGeometryModes')
        ) {
          const existingSg = Array.isArray(currentParams.sacredGeometryModes) ? currentParams.sacredGeometryModes : [];
          const mergedSg = applyModeLocks(autoWaveSelection, existingSg, 'sacredMode') as SacredGeometryMode[];
          if (mergedSg.length !== existingSg.length || mergedSg.some((m, i) => existingSg[i] !== m)) {
            p.currentParams.sacredGeometryModes = mergedSg;
            p.sgModesUpdatedThisFrame = true;
          }
        }
      }
      p.currentParams.genesisStage = p.genesisTargetStage;

      // Add pulses to base values for the final output (soportando régimen dual k < 1 y k > 1 y profundidad completa)
      let rawNextK = p.currentParams.k + (isLocked('k') ? 0 : pulseK);
      if (rawNextK > 0.999 && rawNextK < 1.0) rawNextK = 0.9988;
      else if (rawNextK >= 1.0 && rawNextK < 1.0011) rawNextK = 1.0012;
      const nextK = safeNumber(Math.max(0.982, Math.min(1.022, rawNextK)), DEFAULT_PARAMS.k);
      const nextPsi = safeNumber(p.currentParams.psi + (isLocked('psi') ? 0 : pulsePsi), DEFAULT_PARAMS.psi);
      const nextZ0_r = safeNumber(p.currentParams.z0_r + (isLocked('z0_r') ? 0 : pulseZ0_r), DEFAULT_PARAMS.z0_r);
      const nextZ0_i = safeNumber(p.currentParams.z0_i + (isLocked('z0_i') ? 0 : pulseZ0_i), DEFAULT_PARAMS.z0_i);
      const nextBaseHue = safeNumber((((p.currentParams.baseHue + (isLocked('baseHue') ? 0 : pulseHue)) % 360) + 360) % 360, DEFAULT_PARAMS.baseHue);
      const nextZoom = safeNumber(Math.max(0.00010, p.currentParams.zoom + (isLocked('zoom') ? 0 : pulseZoom)), DEFAULT_PARAMS.zoom);
      let nextDistanceZoom = safeNumber(Math.max(0.12, p.currentParams.distanceZoom + (isLocked('distanceZoom') ? 0 : pulseDistanceZoom)), DEFAULT_PARAMS.distanceZoom);
      if (nextZoom * nextDistanceZoom < 0.000038) {
        nextDistanceZoom = safeNumber(Math.min(2.85, 0.000038 / nextZoom), DEFAULT_PARAMS.distanceZoom);
      }
      const nextSpiralThickness = safeNumber(Math.max(0.65, p.currentParams.spiralThickness + (isLocked('spiralThickness') ? 0 : pulseSpiralThickness)), DEFAULT_PARAMS.spiralThickness);
      const nextSpiralCornerRounding = safeNumber(Math.max(0, Math.min(1, p.currentParams.spiralCornerRounding ?? 0)), DEFAULT_PARAMS.spiralCornerRounding);
      const nextSpiralSegmentSize = safeNumber(Math.max(0.2, p.currentParams.spiralSegmentSize ?? 1.0), DEFAULT_PARAMS.spiralSegmentSize);
      const nextSpiralSegmentGap = safeNumber(Math.max(0.2, p.currentParams.spiralSegmentGap ?? 1.0), DEFAULT_PARAMS.spiralSegmentGap);

      // Update lastEmitted so we can detect manual slider drags next frame
      p.lastEmittedK = nextK;
      p.lastEmittedPsi = nextPsi;
      p.lastEmittedZ0_r = nextZ0_r;
      p.lastEmittedZ0_i = nextZ0_i;
      p.lastEmittedBaseHue = nextBaseHue;
      p.lastEmittedZoom = nextZoom;
      p.lastEmittedDistanceZoom = nextDistanceZoom;
      p.lastEmittedSpiralThickness = nextSpiralThickness;
      p.lastEmittedSpiralCornerRounding = nextSpiralCornerRounding;
      p.lastEmittedSpiralSegmentSize = nextSpiralSegmentSize;
      p.lastEmittedSpiralSegmentGap = nextSpiralSegmentGap;

      const base = paramsRef.current;
      const next: VisualizerParams = {
        ...base,
        genesisStage: p.genesisTargetStage,
      };

      if (geometryData) {
        next.geometryData = geometryData;
      }

      if (!isLocked('k')) next.k = nextK;
      if (!isLocked('psi')) next.psi = nextPsi;
      if (!isLocked('z0_r')) next.z0_r = nextZ0_r;
      if (!isLocked('z0_i')) next.z0_i = nextZ0_i;
      if (!isLocked('baseHue')) next.baseHue = nextBaseHue;
      if (!isLocked('zoom')) next.zoom = nextZoom;
      if (!isLocked('distanceZoom')) next.distanceZoom = nextDistanceZoom;
      if (!isLocked('spiralThickness')) next.spiralThickness = nextSpiralThickness;
      if (!isLocked('spiralCornerRounding')) next.spiralCornerRounding = nextSpiralCornerRounding;
      if (!isLocked('spiralSegmentSize')) next.spiralSegmentSize = nextSpiralSegmentSize;
      if (!isLocked('spiralSegmentGap')) next.spiralSegmentGap = nextSpiralSegmentGap;

      const modesChanged = p.sgModesUpdatedThisFrame;
      if (modesChanged) {
        next.sacredGeometryModes = isLocked('sacredGeometryModes') ? base.sacredGeometryModes : p.currentParams.sacredGeometryModes;
        next.spiralResonanceModes = isLocked('spiralResonanceModes') ? base.spiralResonanceModes : p.currentParams.spiralResonanceModes;
        next.sgTheme = isLocked('sgTheme') ? base.sgTheme : p.currentParams.sgTheme;
        p.sgModesUpdatedThisFrame = false;
      }

      // Escribir a 60fps en ref para el canvas sin forzar re-render de React en cada fotograma
      paramsRef.current = next;

      const needsVrSync = Boolean(base.vrMode || base.arPortalMode);
      const shouldSyncUi =
        modesChanged ||
        needsVrSync ||
        (controlsVisibleRef.current &&
          !menuInteractingRef.current &&
          !menuHoveredRef.current &&
          now - lastUiSyncTimeRef.current >= 750);

      if (shouldSyncUi) {
        lastUiSyncTimeRef.current = now;
        setParams(next);
      }

      animationFrameRef.current = requestAnimationFrame(updateLoop);
    };

    pilotRef.current.currentParams = { ...paramsRef.current };
    animationFrameRef.current = requestAnimationFrame(updateLoop);

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [
    params.autoPilot,
    isActive,
    getAudioMetrics
  ]);

  // --- STANDALONE PORTABLE 4D CARD STAGE (?card=pioneros-01) ---
  if (portableCardParam) {
    const sp = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const donorFromUrl = sp?.get('donor') || identity.displayName || 'Pionero StarSeed';
    const resolvedDesign = getDesignById(portableCardParam);
    // Solo el dueño (NFT entregada en persona) ve su tarjeta completa; el resto ve una vista previa.
    const existingSaved = sync.thankYouCards.find(
      (c) => c.designId === resolvedDesign.designId && isPersonallyDeliveredCard(c, identity.user?.id)
    );
    const isOwner = Boolean(existingSaved);
    const portableCardRecord = existingSaved || {
      id: `portable-${resolvedDesign.designId}`,
      donorName: donorFromUrl,
      tierId: 'pioneros',
      tierName: 'Pionero Fundacional',
      amount: 'Aporte Libre',
      issuedAt: new Date().toISOString(),
      folderPath: 'Biblioteca/Donaciones y Agradecimientos',
      cardTheme: 'iridescent' as const,
      editionId: resolvedDesign.editionId,
      cardNumber: resolvedDesign.cardNumber,
      editionSize: resolvedDesign.editionSize,
      designId: resolvedDesign.designId,
      phase: resolvedDesign.phase,
      area: resolvedDesign.area,
      message: 'Reliquia 4D interactiva StarSeed OS · Portátil y vinculable a tu Cerebro.',
    };
    const liveMetrics = getVisualMetrics(params.sensitivity, params.freqRange);

    const handleExitPortable = () => {
      if (typeof window !== 'undefined') {
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('card');
        cleanUrl.searchParams.delete('donor');
        cleanUrl.searchParams.delete('serial');
        window.history.replaceState({}, '', cleanUrl.toString());
      }
      setPortableCardParam(null);
    };

    return (
      <div className="min-h-screen w-screen overflow-y-auto bg-[#030612] text-white relative flex flex-col items-center justify-between p-4 sm:p-6">
        <div className="fixed inset-0 z-0 opacity-60 pointer-events-none">
          <BackgroundLayer params={params} getAudioMetrics={getVisualMetrics} />
        </div>

        <header className="relative z-10 w-full max-w-4xl flex flex-wrap items-center justify-between gap-3 art-nouveau-frame rounded-2xl px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <StarSeedSymbol size="sm" glow />
            <div>
              <h1 className="text-sm sm:text-base font-extrabold starseed-text-gradient">
                Tarjeta Holográfica 4D · StarSeed OS
              </h1>
              <p className="text-[10px] sm:text-xs font-mono text-slate-300">
                {isOwner ? 'Tu NFT 4D · Giroscopio & Luz Ambiental Viva' : 'Vista previa · NFT personalizada y entregada en persona'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleAudio}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer border ${isActive
                ? 'bg-red-500/20 border-red-400/50 text-red-200 animate-pulse'
                : 'morph-btn-glass text-cyan-200'
                }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>{isActive ? 'Sonido Activo' : 'Activar Sonido'}</span>
            </button>
            {isOwner ? (
              <span className="px-3 py-1.5 rounded-full morph-btn-glass text-xs font-semibold flex items-center gap-1.5 text-amber-200">
                <BrainCircuit className="w-3.5 h-3.5 text-amber-300" />
                <span>En tu Cerebro</span>
              </span>
            ) : (
              <span className="px-3 py-1.5 rounded-full bg-black/50 border border-amber-400/40 text-xs font-mono text-amber-200">
                Vista previa · Entrega personal
              </span>
            )}
            <button
              type="button"
              onClick={handleExitPortable}
              className="px-3 py-1.5 rounded-full morph-btn-primary text-xs font-bold cursor-pointer"
            >
              Abrir Audiomorphic
            </button>
          </div>
        </header>

        <main className="relative z-10 w-full max-w-2xl my-auto py-4">
          <HolographicCard4D
            card={portableCardRecord}
            previewOnly={!isOwner}
            audioLevel={liveMetrics.volume}
            audioBass={liveMetrics.bass}
          />
        </main>

        <footer className="relative z-10 text-[11px] font-mono text-slate-400 text-center">
          {isOwner
            ? 'Mueve el dispositivo (giroscopio) · Activa Luz Cámara 4D · Escultura creada en Blender'
            : NFT_PERSONAL_DELIVERY_NOTE}
        </footer>

        <AuthModal />
      </div>
    );
  }

  return (
    <div
      className={`flex h-viewport-full w-screen overflow-hidden bg-black text-white relative ${EMBED.bg ? 'pointer-events-none select-none' : ''}`}
      onPointerDown={EMBED.bg ? undefined : () => {
        if (showTouchHint) setShowTouchHint(false);
        setControlsVisible(true);
      }}
      onPointerMove={EMBED.bg ? undefined : () => { if (controlsVisible) resetHideTimer(); }}
    >
      {EMBED.cam && (
        <video
          ref={camVideoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover z-0 pointer-events-none"
          style={{ opacity: camActive ? 1 : 0, transition: 'opacity 600ms ease' }}
        />
      )}
      <div className="absolute inset-0 z-0">
        <BackgroundLayer
          params={params}
          getAudioMetrics={getVisualMetrics}
          spatialStateRef={menuTilt.spatialStateRef}
        />
        {(params.vrMode || params.arPortalMode) ? (
          <VisualizerVR
            params={params}
            getAudioMetrics={getVisualMetrics}
            tiempoComun={live.getTiempoComunMs}
            setParams={setParamsSynced}
            audioActive={isActive}
            toggleAudio={toggleAudio}
            subscriptionTier={subscriptionTier}
            onShowSubscription={() => setShowSubscription(true)}
            audioDevices={devices}
            selectedAudioDeviceId={selectedDeviceId}
            onAudioDeviceChange={setSelectedDeviceId}
            spatialStateRef={menuTilt.spatialStateRef}
          />
        ) : (
          <VisualizerCanvas
            params={params}
            liveParamsRef={paramsRef}
            spatialStateRef={menuTilt.spatialStateRef}
            getAudioMetrics={getVisualMetrics}
          />
        )}
        <OmniHolographicLayer
          params={params}
          liveParamsRef={paramsRef}
          spatialStateRef={menuTilt.spatialStateRef}
          getAudioMetrics={getVisualMetrics}
          getSpectrumSnapshot={audioAnalyzer.getSpectrumSnapshot}
          getAudioContext={audioAnalyzer.getAudioContext}
        />
      </div>

      {!EMBED.bg && !(params.vrMode || params.arPortalMode) && params.showIndicators && (
        <div
          className="absolute top-3 right-3 sm:top-6 sm:right-6 flex items-center gap-1.5 sm:gap-2.5 z-20 transition-opacity duration-500 max-w-[calc(100vw-1.5rem)] overflow-hidden"
          style={{
            top: 'max(0.75rem, env(safe-area-inset-top))',
            right: 'max(0.75rem, env(safe-area-inset-right))',
            opacity: controlsVisible ? 1 : 0.78
          }}
        >
          <div className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full border text-[11px] sm:text-xs font-mono pointer-events-none shrink-0
             ${isActive
              ? 'bg-red-500/15 border-red-400/50 text-red-300 animate-pulse'
              : 'quantum-glass text-slate-300'}
           `}>
            <div className={`w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full ${isActive ? 'bg-red-400' : 'bg-slate-400'}`}></div>
            <span>{isActive ? 'MIC' : 'OFF'}</span>
          </div>

          {params.autoPilot && (
            <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full morph-pill text-[11px] sm:text-xs font-mono shrink min-w-0">
              <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 morph-accent-text shrink-0" />
              <span className="font-bold tracking-wider hidden md:inline starseed-text-gradient">Audiomorphic</span>
              <RotateCw size={10} className="animate-spin opacity-60 shrink-0 hidden xs:inline" />
              <span className="truncate max-w-[85px] xs:max-w-[120px] sm:max-w-none">
                {params.autoRandomMode === 'sacred' ? 'RESONANCIAS' :
                  params.autoRandomMode === 'rhythmic' ? 'RITMOS' :
                    params.autoPilotMode === 'harmonic' ? 'ARMÓNICA' :
                      params.autoPilotMode === 'genesis' ? 'GÉNESIS' :
                        'DERIVA'}
              </span>
            </div>
          )}

          {menuTilt.gyroMode !== 'off' && (
            <button
              type="button"
              onClick={() => setControlsVisible(true)}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full morph-btn-glass text-[11px] font-mono text-cyan-200 pointer-events-auto cursor-pointer shrink-0"
              title="Modo Espacial / Gyro 3D activo (toca para abrir menú)"
            >
              <Compass size={12} className="morph-accent-text shrink-0" />
              <span>
                {menuTilt.gyroMode === 'camera'
                  ? menuTilt.cameraTelemetry.found
                    ? `Cámara 3D · ${menuTilt.cameraTelemetry.distanceCm}cm`
                    : 'Cámara 3D'
                  : menuTilt.gyroMode === 'full3d'
                  ? 'Espiral 3D'
                  : 'UI Cristal 3D'}
              </span>
            </button>
          )}

          {presetsStore.selectedBrain && (
            <button
              type="button"
              onClick={() => handleOpenInfo('account')}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full quantum-glass hover:brightness-110 text-[11px] font-mono text-slate-100 pointer-events-auto cursor-pointer shrink-0 max-w-[170px]"
              title={`Cerebro activo: ${presetsStore.selectedBrain.name}`}
            >
              <StarSeedSymbol size="xs" glow />
              <span className="truncate">{presetsStore.selectedBrain.name}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleOpenLive(live.session ? 'room' : 'discover')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-mono pointer-events-auto cursor-pointer shrink-0 border ${live.session
              ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
              : 'morph-btn-glass text-cyan-200'
              }`}
            title="Transmisiones En Vivo: Estaciones & Canales P2P StarSeed"
          >
            <Radio size={12} className={live.session ? 'animate-pulse text-rose-300' : 'text-cyan-300'} />
            <span className="hidden xs:inline font-semibold">{live.session ? 'EN VIVO' : 'Transmitir'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenInfo('guide')}
            className="flex items-center gap-1 px-2.5 sm:px-3 py-1 rounded-full morph-btn-glass text-[11px] sm:text-xs font-mono pointer-events-auto cursor-pointer shrink-0"
            title="Centro de Información, Cerebros & Red StarSeed"
          >
            <Info size={12} className="morph-accent-text" />
            <span className="font-semibold tracking-wide">Info</span>
          </button>
        </div>
      )}

      {!EMBED.bg && error && (
        <div className="absolute top-20 left-1/2 transform -translate-x-1/2 z-50 bg-red-900/80 border border-red-500 text-red-100 px-6 py-3 rounded-lg shadow-lg backdrop-blur-md text-sm font-mono flex items-center gap-3">
          <span className="text-xl">⚠️</span>
          {error}
        </div>
      )}

      {/* Indicador parpadeante translúcido centrado al iniciar la app */}
      {showTouchHint && !controlsVisible && !EMBED.bg && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center pointer-events-none select-none px-4 animate-in fade-in duration-700"
          aria-hidden="true"
        >
          <div className="px-6 py-3.5 sm:px-8 sm:py-4 rounded-full art-nouveau-frame animate-pulse flex items-center gap-3">
            <StarSeedSymbol size="sm" glow />
            <p className="starseed-text-gradient text-sm sm:text-base md:text-lg font-bold tracking-wider text-center">
              Toca la pantalla para abrir el menú
            </p>
          </div>
        </div>
      )}

      {!EMBED.bg && menuTilt.gyroMode === 'camera' && (
        <div
          className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-25 pointer-events-auto"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {showCameraHudPreview ? (
            <div className="liquid-panel p-2 w-[164px] sm:w-[192px] rounded-2xl shadow-2xl space-y-1.5">
              <div className="flex items-center justify-between gap-1 px-0.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      menuTilt.cameraError
                        ? 'bg-red-400'
                        : menuTilt.cameraTelemetry.found
                        ? 'bg-emerald-400 animate-pulse'
                        : 'bg-amber-300 animate-pulse'
                    }`}
                  />
                  <span className="text-[10px] font-bold text-emerald-100 truncate">
                    {menuTilt.cameraTelemetry.found
                      ? `${menuTilt.cameraTelemetry.distanceCm}cm · 3D`
                      : menuTilt.cameraError
                      ? 'Error Cám.'
                      : 'Cámara 3D'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCameraHudPreview(false)}
                  className="text-slate-300 hover:text-white p-0.5 cursor-pointer"
                  title="Minimizar vista previa (mantiene seguimiento 3D activo)"
                >
                  <X size={12} />
                </button>
              </div>

              <FaceMaskPreview
                stream={menuTilt.cameraStream}
                faceMaskRef={menuTilt.faceMaskRef}
                cameraError={menuTilt.cameraError}
                onRetryCamera={menuTilt.retryCamera}
                compact
                aspectClass="aspect-[4/3]"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowCameraHudPreview(true)}
              className="liquid-bubble px-3 py-1.5 text-[11px] font-bold text-emerald-200 flex items-center gap-1.5 cursor-pointer"
              title="Mostrar vista previa de Cámara 3D"
            >
              <Camera size={13} className="text-emerald-300" />
              <span>
                {menuTilt.cameraTelemetry.found
                  ? `3D · ${menuTilt.cameraTelemetry.distanceCm}cm`
                  : 'Vista 3D'}
              </span>
            </button>
          )}
        </div>
      )}

      {!EMBED.bg && !(params.vrMode) && (
        <>
          {/* Overlay to close menu when clicking outside */}
          <div
            className={`absolute inset-0 z-20 transition-opacity duration-200 ${controlsVisible ? 'opacity-100 bg-black/40 desktop-backdrop-blur pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              setControlsVisible(false);
            }}
            onPointerMove={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
          />
          <div
            aria-hidden={!controlsVisible}
            className={`
              fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-4 md:p-5 overflow-hidden menu-3d-stage pointer-events-none
              transition-opacity duration-200 ease-out
              ${controlsVisible ? 'opacity-100' : 'opacity-0'}
            `}
          >
            <div
              ref={menuTilt.surfaceRef}
              className={`
                w-full max-w-6xl h-full sm:h-[92vh] max-h-[920px] flex flex-col relative menu-3d-surface overflow-hidden rounded-[20px] sm:rounded-[28px] md:rounded-[36px]
                ${controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'}
              `}
              onPointerDownCapture={() => {
                setMenuInteracting(true);
                resetHideTimer();
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setMenuInteracting(true);
                resetHideTimer();
              }}
              onPointerEnter={() => {
                menuHoveredRef.current = true;
              }}
              onPointerUp={() => setMenuInteracting(false)}
              onPointerCancel={() => setMenuInteracting(false)}
              onPointerMove={(e) => {
                e.stopPropagation();
                resetHideTimer();
                menuTilt.onPointerMove(e);
              }}
              onPointerLeave={() => {
                menuHoveredRef.current = false;
                menuTilt.onPointerLeave();
              }}
              onTouchMove={(e) => { e.stopPropagation(); resetHideTimer(); }}
              onWheel={(e) => { e.stopPropagation(); resetHideTimer(); }}
            >
              <div className="menu-3d-glare rounded-[inherit]" aria-hidden="true" />
              <ControlPanel
                params={params}
                setParams={setParamsSynced}
                audioActive={isActive}
                toggleAudio={toggleAudio}
                onClose={handleCloseControls}
                getAudioMetrics={getAudioMetrics}
                subscriptionTier={subscriptionTier}
                trialEndTime={trialEndTime}
                onShowSubscription={handleOpenDonations}
                onOpenInfo={handleOpenInfo}
                audioDevices={devices}
                selectedAudioDeviceId={selectedDeviceId}
                onAudioDeviceChange={setSelectedDeviceId}
                outputAudioDevices={outputDevices}
                selectedOutputAudioDeviceId={selectedOutputDeviceId}
                onOutputAudioDeviceChange={setAudioOutputDevice}
                onApplyPreset={handleApplyPreset}
                selectedLibraryPreset={selectedLibraryPresetForFolder}
                onSelectLibraryPreset={setSelectedLibraryPresetForFolder}
                sync={sync}
                onOpenLive={handleOpenLive}
                liveSession={live.session}
                liveTelemetry={live.telemetry}
                gyroSupported={menuTilt.gyroSupported}
                gyroActive={menuTilt.gyroActive}
                needsGyroPermission={menuTilt.needsGyroPermission}
                tiltEnabled={menuTilt.tiltEnabled}
                onRequestGyro={menuTilt.requestGyroPermission}
                onToggleTilt={menuTilt.toggleTilt}
                gyroMode={menuTilt.gyroMode}
                onSetGyroMode={menuTilt.setGyroMode}
                gyroIntensity={menuTilt.gyroIntensity}
                onSetGyroIntensity={menuTilt.setGyroIntensity}
                onRecalibrateGyro={menuTilt.recalibrateGyro}
                onRetryCamera={menuTilt.retryCamera}
                cameraActive={menuTilt.cameraActive}
                cameraStream={menuTilt.cameraStream}
                cameraBackend={menuTilt.cameraBackend}
                cameraError={menuTilt.cameraError}
                availableCameras={menuTilt.availableCameras}
                selectedCameraId={menuTilt.selectedCameraId}
                onSelectCamera={menuTilt.setSelectedCameraId}
                cameraTelemetry={menuTilt.cameraTelemetry}
                faceMaskRef={menuTilt.faceMaskRef}
                menuVisible={controlsVisible}
                getSpectrumSnapshot={audioAnalyzer.getSpectrumSnapshot}
                getAudioContext={audioAnalyzer.getAudioContext}
              />
            </div>
          </div>
        </>
      )}

      {!EMBED.bg && (
        <LiveRoomOverlay
          live={live}
          getSpectrumSnapshot={audioAnalyzer.getSpectrumSnapshot}
          onOpenHub={handleOpenLive}
          vrActive={params.vrMode}
          onToggleVr={() => setParams((p) => ({ ...p, vrMode: !p.vrMode }))}
        />
      )}

      {!EMBED.bg && <UpdateNotice />}

      {!EMBED.bg && (
        <InfoHubModal
          open={infoHubOpen}
          onClose={() => setInfoHubOpen(false)}
          initialTab={infoHubTab}
          identity={identity}
          subscription={subscription}
          sync={sync}
          currentParams={params}
          onApplyPreset={handleApplyPreset}
          onSelectLibraryPreset={(preset) => {
            setSelectedLibraryPresetForFolder(preset);
            setInfoHubOpen(false);
          }}
          onOpenLive={(tab) => {
            setInfoHubOpen(false);
            handleOpenLive(tab || 'discover');
          }}
        />
      )}

      {!EMBED.bg && (
        <LiveTransmissionHub
          open={liveHubOpen}
          onClose={() => setLiveHubOpen(false)}
          initialTab={liveHubTab}
          live={live}
          identity={identity}
          sync={sync}
          neurons={presetsStore.neurons}
          currentNeuron={presetsStore.currentNeuron}
          params={params}
          setParams={setParams}
          getSpectrumSnapshot={audioAnalyzer.getSpectrumSnapshot}
        />
      )}

      {!EMBED.bg && <AuthModal />}
    </div>
  );
};

export default App;