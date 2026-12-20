import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import { OneEuroFilter, OrganicSpring, clamp, softLimit } from '../lib/oneEuroFilter';
import {
  DEFAULT_SPATIAL_MOTION_STATE,
  GyroSpatialMode,
  SpatialMotionState,
} from '../lib/spatialDepthEngine';
import {
  DEFAULT_SPATIAL_CAMERA_FRAME,
  FaceMaskSnapshot,
  SpatialCameraFrame,
  SpatialVisionBackend,
  UniversalFace3DTracker,
  createEmptyFaceMaskSnapshot,
} from '../lib/universalFace3DTracker';

export interface Menu3DTiltOptions {
  /** Rotación máxima natural en grados para la ventana principal del menú. */
  maxDeg?: number;
  /** Desplazamiento máximo de paralaje en px de la ventana principal. */
  maxTranslatePx?: number;
  /** Permitir activar automáticamente la lectura de giroscopio si no requiere permiso explícito. */
  autoGyro?: boolean;
  /** Activar motor global de 3 modos (UI Cristal 3D / Espiral + Capas 3D / Cámara 3D Facial). */
  enableGlobalSpatial?: boolean;
}

export interface CameraTelemetryState {
  found: boolean;
  personOnly: boolean;
  distanceCm: number;
  xCm: number;
  yCm: number;
  normImgX: number;
  normImgY: number;
  pitchDeg: number;
  yawDeg: number;
  rollDeg: number;
  viewAngleXDeg: number;
  viewAngleYDeg: number;
}

export interface Menu3DTiltResult {
  surfaceRef: RefObject<HTMLDivElement | null>;
  spatialStateRef: MutableRefObject<SpatialMotionState>;
  faceMaskRef: MutableRefObject<FaceMaskSnapshot>;
  gyroMode: GyroSpatialMode;
  setGyroMode: (mode: GyroSpatialMode) => Promise<boolean>;
  gyroIntensity: number;
  setGyroIntensity: (intensity: number) => void;
  recalibrateGyro: () => void;
  retryCamera: () => Promise<boolean>;
  gyroSupported: boolean;
  gyroActive: boolean;
  needsGyroPermission: boolean;
  tiltEnabled: boolean;
  cameraActive: boolean;
  cameraStream: MediaStream | null;
  cameraBackend: SpatialVisionBackend;
  cameraError: string | null;
  availableCameras: MediaDeviceInfo[];
  selectedCameraId: string;
  setSelectedCameraId: (deviceId: string) => void;
  cameraTelemetry: CameraTelemetryState;
  requestGyroPermission: () => Promise<boolean>;
  toggleTilt: () => void;
  setInteractionPaused: (paused: boolean) => void;
  onPointerMove: (e: ReactPointerEvent<HTMLElement>) => void;
  onPointerLeave: () => void;
}

// v4: los modos giroscopio/cámara quedan APAGADOS por defecto en todos los dispositivos.
// (La clave v3 guardaba 'ui' como valor por defecto y mantenía el giroscopio activo sin pedirlo.)
const STORAGE_MODE_KEY = 'audiomorphic_gyro_spatial_mode_v4';
const STORAGE_INTENSITY_KEY = 'audiomorphic_gyro_spatial_intensity_v3';
/** Evento global para que todas las superficies (menú, Info, Auth) compartan el mismo modo. */
/** Cámara elegida a mano para el modo Cámara 3D (vacío = automática, gran angular si existe). */
const CAMERA_DEVICE_KEY = 'audiomorphic_camera_device_v1';

export const GYRO_MODE_EVENT = 'audiomorphic:gyro-mode';

function isGenuineIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const iOSUA = /iPad|iPhone|iPod/.test(ua);
  const iPadOS13Up = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return iOSUA || iPadOS13Up;
}

/** Pantallas táctiles / estrechas: la ventana del menú solo se desplaza (paralaje 2D), sin rotación 3D. */
function isCoarseOrNarrowDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(pointer: coarse)')?.matches ||
      window.matchMedia?.('(hover: none)')?.matches ||
      window.innerWidth < 768
  );
}

function readStoredMode(): GyroSpatialMode {
  if (typeof window === 'undefined') return 'off';
  try {
    const saved = window.localStorage.getItem(STORAGE_MODE_KEY);
    if (saved === 'off' || saved === 'ui' || saved === 'full3d' || saved === 'camera') {
      return saved;
    }
  } catch {
    /* ignore */
  }
  return 'off';
}

function readInitialMode(enableGlobalSpatial: boolean): GyroSpatialMode {
  const stored = readStoredMode();
  if (!enableGlobalSpatial) {
    // Las tarjetas secundarias solo usan relieve de UI; la cámara y la escena 3D son del menú principal.
    return stored === 'off' ? 'off' : 'ui';
  }
  // La cámara necesita un gesto del usuario para abrirse: al arrancar se restaura como Escena 3D.
  return stored === 'camera' ? 'full3d' : stored;
}

function readInitialIntensity(): number {
  if (typeof window === 'undefined') return 1.0;
  try {
    const raw = Number(window.localStorage.getItem(STORAGE_INTENSITY_KEY));
    if (Number.isFinite(raw) && raw >= 0.4 && raw <= 1.65) return raw;
  } catch {
    /* ignore */
  }
  return 1.0;
}

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  const angle =
    window.screen?.orientation?.angle ??
    (typeof (window as any).orientation === 'number' ? (window as any).orientation : 0);
  return Number.isFinite(angle) ? angle : 0;
}

export function useMenu3DTilt(options: Menu3DTiltOptions = {}): Menu3DTiltResult {
  const {
    maxDeg = 2.3,
    maxTranslatePx = 5.5,
    autoGyro = true,
    enableGlobalSpatial = false,
  } = options;

  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const [gyroMode, setGyroModeState] = useState<GyroSpatialMode>(() =>
    readInitialMode(enableGlobalSpatial)
  );
  const [gyroIntensity, setGyroIntensityState] = useState<number>(() => readInitialIntensity());

  const [gyroSupported, setGyroSupported] = useState(false);
  const [gyroActive, setGyroActive] = useState(false);
  const [needsGyroPermission, setNeedsGyroPermission] = useState(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraBackend, setCameraBackend] = useState<SpatialVisionBackend>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraIdState] = useState<string>(() => {
    try {
      return localStorage.getItem(CAMERA_DEVICE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [cameraTelemetry, setCameraTelemetry] = useState<CameraTelemetryState>({
    found: false,
    personOnly: false,
    distanceCm: 58,
    xCm: 0,
    yCm: 0,
    normImgX: 0.5,
    normImgY: 0.48,
    pitchDeg: 0,
    yawDeg: 0,
    rollDeg: 0,
    viewAngleXDeg: 0,
    viewAngleYDeg: 0,
  });

  const tiltEnabled = gyroMode !== 'off';

  const modeRef = useRef<GyroSpatialMode>(gyroMode);
  modeRef.current = gyroMode;
  const intensityRef = useRef<number>(gyroIntensity);
  intensityRef.current = gyroIntensity;
  const selectedCameraIdRef = useRef<string>(selectedCameraId);
  selectedCameraIdRef.current = selectedCameraId;
  const maxDegRef = useRef(maxDeg);
  maxDegRef.current = maxDeg;
  const maxTranslateRef = useRef(maxTranslatePx);
  maxTranslateRef.current = maxTranslatePx;
  const pausedRef = useRef(false);
  const reducedMotionRef = useRef(false);

  const gyroListenerAttachedRef = useRef(false);
  const gyroDetectedRef = useRef(false);
  const gyroBaseRef = useRef<{ beta: number; gamma: number } | null>(null);

  const pointerNormRef = useRef({ nx: 0, ny: 0 });
  const gyroNormRef = useRef({ nx: 0, ny: 0, rollNorm: 0 });
  const cameraFrameRef = useRef<SpatialCameraFrame>({ ...DEFAULT_SPATIAL_CAMERA_FRAME });
  const faceMaskRef = useRef<FaceMaskSnapshot>(createEmptyFaceMaskSnapshot());
  const trackerRef = useRef<UniversalFace3DTracker | null>(null);
  const lastUiTelemetryMsRef = useRef(0);

  // Resortes físicos críticamente amortiguados para perspectiva sedosa sin rebotes artificiales
  const springsRef = useRef({
    nx: new OrganicSpring(0, 88, 18.8),
    ny: new OrganicSpring(0, 88, 18.8),
    rz: new OrganicSpring(0, 84, 18.6),
    scenePitch: new OrganicSpring(0, 86, 18.6),
    sceneYaw: new OrganicSpring(0, 86, 18.6),
    sceneRoll: new OrganicSpring(0, 82, 18.4),
    viewX: new OrganicSpring(0, 90, 19.0),
    viewY: new OrganicSpring(0, 90, 19.0),
    viewZ: new OrganicSpring(0, 84, 18.8),
  });

  const spatialStateRef = useRef<SpatialMotionState>({
    ...DEFAULT_SPATIAL_MOTION_STATE,
    mode: gyroMode,
    intensity: gyroIntensity,
  });

  const ensureTracker = useCallback((): UniversalFace3DTracker => {
    if (!trackerRef.current) {
      trackerRef.current = new UniversalFace3DTracker({
        onFrame: (frame) => {
          cameraFrameRef.current = frame;
          const now = performance.now();
          if (now - lastUiTelemetryMsRef.current > 85) {
            lastUiTelemetryMsRef.current = now;
            setCameraTelemetry({
              found: frame.found,
              personOnly: frame.personOnly,
              distanceCm: Math.round(frame.zM * 100),
              xCm: Math.round(frame.xM * 100),
              yCm: Math.round(frame.yM * 100),
              normImgX: frame.normImgX,
              normImgY: frame.normImgY,
              pitchDeg: Math.round(frame.pitchDeg),
              yawDeg: Math.round(frame.yawDeg),
              rollDeg: Math.round(frame.rollDeg),
              viewAngleXDeg: Math.round(frame.viewAngleXDeg),
              viewAngleYDeg: Math.round(frame.viewAngleYDeg),
            });
          }
        },
        onMask: (mask) => {
          faceMaskRef.current = mask;
        },
        onStreamChange: (stream) => {
          setCameraStream(stream);
        },
        onStatusChange: (st) => {
          setCameraActive(st.active);
          setCameraBackend(st.backend);
          setCameraError(st.error);
          if (st.cameras.length > 0) {
            setAvailableCameras(st.cameras);
          }
        },
      });
    }
    return trackerRef.current;
  }, []);

  // --- Arbitraje de una sola fuente de orientación ---
  // Antes se mezclaban hasta 4 fuentes a la vez (puente IMU Android, `deviceorientation`,
  // Generic Sensor API y acelerómetro) con convenciones distintas: se pisaban entre sí en cada
  // frame y el menú y el espiral "palpitaban". Ahora gana siempre la fuente de mayor prioridad
  // que esté entregando datos; las demás se ignoran.
  const SOURCE_PRIORITY = { motion: 1, generic: 2, dom: 3, android: 4 } as const;
  type OrientationSource = keyof typeof SOURCE_PRIORITY;
  const activeSourceRef = useRef<{ source: OrientationSource | null; lastMs: number }>({
    source: null,
    lastMs: 0,
  });
  const gyroFiltersRef = useRef({
    nx: new OneEuroFilter(0.9, 1.1, 1.0),
    ny: new OneEuroFilter(0.9, 1.1, 1.0),
  });
  const lastRawRef = useRef<{ beta: number; gamma: number; jumpCount: number } | null>(null);
  // Autocentrado: el punto neutro sigue la postura en la que sostienes el dispositivo.
  const recenterRef = useRef({ lastMs: 0, stillSinceMs: 0, prevBeta: 0, prevGamma: 0 });

  const resetGyroState = useCallback(() => {
    gyroBaseRef.current = null;
    lastRawRef.current = null;
    recenterRef.current = { lastMs: 0, stillSinceMs: 0, prevBeta: 0, prevGamma: 0 };
    activeSourceRef.current = { source: null, lastMs: 0 };
    gyroFiltersRef.current.nx.reset();
    gyroFiltersRef.current.ny.reset();
    gyroNormRef.current = { nx: 0, ny: 0, rollNorm: 0 };
  }, []);

  const ingestPhysicalOrientation = useCallback(
    (source: OrientationSource, adjBeta: number, adjGamma: number) => {
      if (!Number.isFinite(adjBeta) || !Number.isFinite(adjGamma)) return;

      const now = performance.now();
      const active = activeSourceRef.current;
      if (
        active.source &&
        active.source !== source &&
        SOURCE_PRIORITY[source] < SOURCE_PRIORITY[active.source] &&
        now - active.lastMs < 600
      ) {
        return; // una fuente de mayor prioridad está viva
      }
      if (active.source !== source) {
        // Cambio de fuente: recalibrar para no saltar entre convenciones distintas
        gyroBaseRef.current = null;
        lastRawRef.current = null;
      }
      activeSourceRef.current = { source, lastMs: now };

      if (!gyroDetectedRef.current) {
        gyroDetectedRef.current = true;
        setGyroActive(true);
        setNeedsGyroPermission(false);
      }

      // Rechazo de saltos bruscos de ±180° (paso por la vertical / gimbal) que hacían girar el menú de golpe
      const last = lastRawRef.current;
      if (last) {
        const jump = Math.max(Math.abs(adjBeta - last.beta), Math.abs(adjGamma - last.gamma));
        if (jump > 45) {
          last.jumpCount += 1;
          if (last.jumpCount < 4) return;
          gyroBaseRef.current = null; // salto sostenido: nueva postura, recentrar suavemente
        }
      }
      lastRawRef.current = { beta: adjBeta, gamma: adjGamma, jumpCount: 0 };

      const rc = recenterRef.current;
      if (!gyroBaseRef.current) {
        gyroBaseRef.current = { beta: adjBeta, gamma: adjGamma };
        rc.lastMs = now;
        rc.stillSinceMs = now;
        rc.prevBeta = adjBeta;
        rc.prevGamma = adjGamma;
      } else {
        // Recalibración automática basada en tiempo (independiente de la frecuencia del sensor):
        // en movimiento el centro se desplaza despacio (~7 s); con el dispositivo quieto más de
        // 1.2 s se recentra en ~2.2 s, así la UI vuelve sola a su sitio sin saltos.
        const dtMs = clamp(now - (rc.lastMs || now), 0, 250);
        rc.lastMs = now;
        const motion = Math.max(Math.abs(adjBeta - rc.prevBeta), Math.abs(adjGamma - rc.prevGamma));
        rc.prevBeta = adjBeta;
        rc.prevGamma = adjGamma;
        if (motion > 0.35) rc.stillSinceMs = now;
        const still = now - rc.stillSinceMs > 1200;
        const tauMs = still ? 2200 : 7000;
        const alpha = 1 - Math.exp(-dtMs / tauMs);
        const diffBetaRaw = adjBeta - gyroBaseRef.current.beta;
        const diffGammaRaw = adjGamma - gyroBaseRef.current.gamma;
        if (Math.abs(diffBetaRaw) < 40) {
          gyroBaseRef.current.beta += diffBetaRaw * alpha;
        }
        if (Math.abs(diffGammaRaw) < 40) {
          gyroBaseRef.current.gamma += diffGammaRaw * alpha;
        }
      }

      // Zona muerta de ±0.6° para que el temblor de la mano no haga vibrar la UI en reposo.
      // En el modo Cristal 3D (solo menú) la respuesta es más sensible para que el relieve de
      // los botones se note con inclinaciones naturales; los modos de escena conservan su ganancia.
      const dead = (d: number) => (Math.abs(d) < 0.6 ? 0 : d - Math.sign(d) * 0.6);
      const uiGain = modeRef.current === 'ui' ? 1.55 : 1.0;
      const relGamma = (dead(adjGamma - gyroBaseRef.current.gamma) / 28) * uiGain;
      const relBeta = (dead(adjBeta - gyroBaseRef.current.beta) / 25) * uiGain;

      const tSec = now * 0.001;
      const fx = gyroFiltersRef.current.nx.filter(-relGamma, tSec);
      const fy = gyroFiltersRef.current.ny.filter(-relBeta, tSec);

      // Contrarrotación 3D: inclinar el borde derecho hacia atrás -> rotateY < 0 y yaw < 0;
      // inclinar el borde superior hacia atrás -> rotateX < 0 y pitch < 0.
      gyroNormRef.current = {
        nx: softLimit(fx, 1.15, 1.0),
        ny: softLimit(fy, 1.15, 1.0),
        rollNorm: softLimit(fx * 0.32, 0.6, 1.0),
      };
    },
    []
  );

  const detachOrientationListener = useCallback(() => {
    (surfaceRef as any).__cleanupOrientation?.();
    (surfaceRef as any).__cleanupOrientation = undefined;
    gyroListenerAttachedRef.current = false;
  }, []);

  const attachOrientationListener = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (gyroListenerAttachedRef.current) return;
    const cleanups: Array<() => void> = [];

    // 1) `deviceorientation` (iOS, Android Chrome/WebView, tablets)
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (
        e.beta === null ||
        e.gamma === null ||
        !Number.isFinite(e.beta) ||
        !Number.isFinite(e.gamma)
      ) {
        return;
      }
      const orientAngle = getScreenOrientationAngle();
      let adjBeta = e.beta;
      let adjGamma = e.gamma;
      if (orientAngle === 90) {
        adjBeta = -e.gamma;
        adjGamma = e.beta;
      } else if (orientAngle === -90 || orientAngle === 270) {
        adjBeta = e.gamma;
        adjGamma = -e.beta;
      } else if (orientAngle === 180) {
        adjBeta = -e.beta;
        adjGamma = -e.gamma;
      }
      ingestPhysicalOrientation('dom', adjBeta, adjGamma);
    };
    if ('DeviceOrientationEvent' in window) {
      window.addEventListener('deviceorientation', handleOrientation, true);
      cleanups.push(() => window.removeEventListener('deviceorientation', handleOrientation, true));
    }

    // 2) W3C Generic Sensor API (Windows 2-en-1, Surface, ChromeOS, Linux IIO)
    const SensorCtor =
      (window as any).RelativeOrientationSensor || (window as any).AbsoluteOrientationSensor;
    if (typeof SensorCtor === 'function') {
      try {
        const sensor = new SensorCtor({ frequency: 60, referenceFrame: 'screen' });
        const onReading = () => {
          const q = sensor.quaternion;
          if (!q || q.length < 4) return;
          const [qx, qy, qz, qw] = q;
          if (![qx, qy, qz, qw].every(Number.isFinite)) return;
          const upX = 2 * (qx * qz - qw * qy);
          const upY = 2 * (qy * qz + qw * qx);
          const upZ = 1 - 2 * (qx * qx + qy * qy);
          const betaDeg = (Math.atan2(upY, upZ) * 180) / Math.PI;
          const gammaDeg = (Math.atan2(-upX, Math.hypot(upY, upZ)) * 180) / Math.PI;
          ingestPhysicalOrientation('generic', betaDeg, gammaDeg);
        };
        sensor.addEventListener('reading', onReading);
        sensor.addEventListener('error', () => {});
        sensor.start();
        cleanups.push(() => {
          try {
            sensor.removeEventListener('reading', onReading);
            sensor.stop();
          } catch {
            /* ignore */
          }
        });
      } catch {
        /* Generic Sensor API bloqueada o no disponible */
      }
    }

    // 3) Acelerómetro (`devicemotion`) solo como último recurso, sin chip de orientación
    if ('DeviceMotionEvent' in window) {
      const isIOS = isGenuineIOSDevice();
      const handleMotionFallback = (ev: DeviceMotionEvent) => {
        const acc = ev.accelerationIncludingGravity;
        if (!acc || acc.x === null || acc.y === null || acc.z === null) return;
        const sign = isIOS ? -1 : 1;
        const rawX = acc.x * sign;
        const rawY = acc.y * sign;
        const rawZ = acc.z * sign;
        const mag = Math.hypot(rawX, rawY, rawZ);
        if (!Number.isFinite(mag) || mag < 2.5 || mag > 18.0) return;
        const orientAngle = getScreenOrientationAngle();
        let sx = rawX;
        let sy = rawY;
        if (orientAngle === 90) {
          sx = -rawY;
          sy = rawX;
        } else if (orientAngle === -90 || orientAngle === 270) {
          sx = rawY;
          sy = -rawX;
        } else if (orientAngle === 180) {
          sx = -rawX;
          sy = -rawY;
        }
        const betaDeg = (Math.atan2(sy, rawZ) * 180) / Math.PI;
        const gammaDeg = (Math.atan2(-sx, Math.hypot(sy, rawZ)) * 180) / Math.PI;
        ingestPhysicalOrientation('motion', betaDeg, gammaDeg);
      };
      window.addEventListener('devicemotion', handleMotionFallback, true);
      cleanups.push(() => window.removeEventListener('devicemotion', handleMotionFallback, true));
    }

    gyroListenerAttachedRef.current = true;
    (surfaceRef as any).__cleanupOrientation = () => {
      cleanups.forEach((fn) => fn());
    };
  }, [ingestPhysicalOrientation]);

  const requestGyroPermission = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined') return false;
    const reqOrient = (window.DeviceOrientationEvent as any)?.requestPermission;
    const reqMotion = (window as any).DeviceMotionEvent?.requestPermission;
    try {
      if (isGenuineIOSDevice() && (typeof reqOrient === 'function' || typeof reqMotion === 'function')) {
        const [resOrient, resMotion] = await Promise.all([
          typeof reqOrient === 'function' ? reqOrient().catch(() => 'denied') : Promise.resolve('granted'),
          typeof reqMotion === 'function' ? reqMotion().catch(() => 'denied') : Promise.resolve('granted'),
        ]);
        if (resOrient === 'granted' || resMotion === 'granted') {
          setNeedsGyroPermission(false);
          gyroBaseRef.current = null;
          attachOrientationListener();
          return true;
        }
        return false;
      }
      setNeedsGyroPermission(false);
      gyroBaseRef.current = null;
      attachOrientationListener();
      return true;
    } catch {
      return false;
    }
  }, [attachOrientationListener]);

  // Sincronización de respaldo si cambia `selectedCameraId` o se sale del modo `'camera'`
  useEffect(() => {
    if (!enableGlobalSpatial) return;

    if (gyroMode !== 'camera') {
      trackerRef.current?.stop();
      setCameraActive(false);
      setCameraStream(null);
      setCameraBackend('idle');
      cameraFrameRef.current = { ...DEFAULT_SPATIAL_CAMERA_FRAME };
      faceMaskRef.current.found = false;
      faceMaskRef.current.hasMesh = false;
      return;
    }

    const tracker = ensureTracker();
    if (!tracker.isRunningWithDevice(selectedCameraId)) {
      void tracker.start(selectedCameraId);
    }
  }, [enableGlobalSpatial, ensureTracker, gyroMode, selectedCameraId]);

  useEffect(() => {
    return () => {
      trackerRef.current?.dispose();
      trackerRef.current = null;
    };
  }, []);

  // Detección de soporte (una sola vez). No se adjunta ningún sensor aquí: los sensores solo
  // se encienden cuando el usuario elige un modo de giroscopio en el menú.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const androidBridge = (window as any).AndroidSpatialSensors;
    const hasAndroidImu = Boolean(androidBridge?.isAvailable?.());
    const hasGenericSensor =
      typeof (window as any).RelativeOrientationSensor === 'function' ||
      typeof (window as any).AbsoluteOrientationSensor === 'function';
    const hasOrientation =
      'DeviceOrientationEvent' in window ||
      'DeviceMotionEvent' in window ||
      hasAndroidImu ||
      hasGenericSensor;
    setGyroSupported(hasOrientation);
    const reqFn = (window.DeviceOrientationEvent as any)?.requestPermission;
    if (hasOrientation && isGenuineIOSDevice() && typeof reqFn === 'function') {
      setNeedsGyroPermission(true);
    }
  }, []);

  // Sensores de orientación encendidos SOLO en modos 'ui' / 'full3d'. En 'off' y 'camera' se apagan.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const wantsGyro = autoGyro && (gyroMode === 'ui' || gyroMode === 'full3d');
    if (!wantsGyro) {
      detachOrientationListener();
      resetGyroState();
      gyroDetectedRef.current = false;
      setGyroActive(false);
      return;
    }
    const reqFn = (window.DeviceOrientationEvent as any)?.requestPermission;
    const needsIOSPermission = isGenuineIOSDevice() && typeof reqFn === 'function';
    if (!needsIOSPermission || !needsGyroPermission) {
      // En iOS el permiso ya concedido se recuerda; en el resto no hace falta permiso.
      attachOrientationListener();
    }
    return () => {
      detachOrientationListener();
    };
  }, [
    attachOrientationListener,
    autoGyro,
    detachOrientationListener,
    gyroMode,
    needsGyroPermission,
    resetGyroState,
  ]);

  // Sincronizar todas las superficies (menú, Info, Auth) con el modo elegido en el menú principal
  useEffect(() => {
    if (enableGlobalSpatial || typeof window === 'undefined') return;
    const onMode = (ev: Event) => {
      const next = (ev as CustomEvent<GyroSpatialMode>).detail;
      setGyroModeState(next === 'off' ? 'off' : 'ui');
    };
    window.addEventListener(GYRO_MODE_EVENT, onMode as EventListener);
    return () => window.removeEventListener(GYRO_MODE_EVENT, onMode as EventListener);
  }, [enableGlobalSpatial]);

  // Bucle 60/120fps
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mql = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = Boolean(mql?.matches);
    const onMqlChange = (ev: MediaQueryListEvent) => {
      reducedMotionRef.current = ev.matches;
    };
    mql?.addEventListener?.('change', onMqlChange);

    let isCoarse = isCoarseOrNarrowDevice();
    const onResize = () => {
      isCoarse = isCoarseOrNarrowDevice();
    };
    window.addEventListener('resize', onResize, { passive: true });

    const handleGlobalPointer = (ev: PointerEvent) => {
      if (!enableGlobalSpatial || ev.pointerType === 'touch') return;
      if (modeRef.current === 'off') return;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      pointerNormRef.current = {
        nx: clamp((ev.clientX / w) * 2 - 1, -1, 1),
        ny: clamp((ev.clientY / h) * 2 - 1, -1, 1),
      };
    };

    if (enableGlobalSpatial) {
      window.addEventListener('pointermove', handleGlobalPointer, { passive: true });
    }

    let rafId = 0;
    let prevTimeMs = performance.now();
    let lastVarWriteMs = 0;
    let lastCss = {
      rx: 999,
      ry: 999,
      rz: 999,
      tx: 999,
      ty: 999,
      lx: 999,
      ly: 999,
      transformOn: false,
      neutralWritten: false,
    };
    // Mientras el usuario toca el menú se congela la pose actual (antes se encogía al 25% y
    // rebotaba al soltar, lo que se veía como un latido del menú en cada toque).
    const heldTargets = { nx: 0, ny: 0, rz: 0 };

    const rootEl = document.documentElement;

    const writeNeutralVars = (el: HTMLDivElement | null) => {
      if (enableGlobalSpatial) {
        rootEl.style.setProperty('--crystal-lx', '38%');
        rootEl.style.setProperty('--crystal-ly', '22%');
        rootEl.style.setProperty('--crystal-angle', '135deg');
        rootEl.style.setProperty('--crystal-nx', '0');
        rootEl.style.setProperty('--crystal-ny', '0');
        rootEl.style.setProperty('--crystal-rx-deg', '0deg');
        rootEl.style.setProperty('--crystal-ry-deg', '0deg');
      }
      if (el) {
        el.style.setProperty('--glare-tx', '0px');
        el.style.setProperty('--glare-ty', '0px');
        if (el.style.transform) el.style.transform = '';
        if (el.style.willChange) el.style.willChange = '';
      }
    };

    const tick = (nowMs: number) => {
      const dtSec = clamp((nowMs - prevTimeMs) * 0.001, 1 / 240, 0.05);
      prevTimeMs = nowMs;

      const mode = modeRef.current;
      const intensity = intensityRef.current;
      const disabled = mode === 'off' || reducedMotionRef.current;
      const el = surfaceRef.current;

      if (enableGlobalSpatial) {
        const wantedAttr = disabled ? 'off' : 'active';
        if (rootEl.dataset.gyroUi !== wantedAttr) {
          rootEl.dataset.gyroUi = wantedAttr;
        }
      }

      let targetNx = 0;
      let targetNy = 0;
      let targetRz = 0;
      let targetScenePitch = 0;
      let targetSceneYaw = 0;
      let targetSceneRoll = 0;
      let targetViewX = 0;
      let targetViewY = 0;
      let targetViewZ = 1.0;

      if (!disabled) {
        if (mode === 'camera') {
          const cf = cameraFrameRef.current;
          if (cf.found) {
            const headYawRad = (cf.relYawDeg * Math.PI) / 180;
            const headPitchRad = (cf.relPitchDeg * Math.PI) / 180;
            const headRollRad = (cf.relRollDeg * Math.PI) / 180;

            const screenNx = softLimit(cf.relXM / 0.25 + headYawRad * 0.38, 1.12, intensity);
            const screenNy = softLimit(-cf.relYM / 0.21 - headPitchRad * 0.38, 1.12, intensity);
            const posAngleY = Math.atan2(cf.relXM, Math.max(0.25, cf.zM));
            const posAngleDown = Math.atan2(-cf.relYM, Math.max(0.25, cf.zM));

            // Perspectiva orbital LookAt coherente con la ventana Kooima off-axis
            targetSceneYaw = softLimit(-(posAngleY * 0.26 + headYawRad * 0.16), 0.28, intensity);
            targetScenePitch = softLimit(posAngleDown * 0.26 - headPitchRad * 0.16, 0.26, intensity);
            targetSceneRoll = softLimit(-headRollRad * 0.28, 0.2, intensity);

            targetViewX = clamp((cf.relXM / 0.3) * intensity, -1.35, 1.35);
            targetViewY = clamp((-cf.relYM / 0.25) * intensity, -1.35, 1.35);
            targetViewZ = clamp(cf.zM / 0.58, 0.62, 1.65);

            targetNx = screenNx;
            targetNy = screenNy;
            targetRz = softLimit(-headRollRad * 0.45, 0.45, intensity);
          }
          // Si se pierde el rostro, la escena vuelve suavemente al centro (sin saltos).
        } else {
          // Puente IMU nativo Android (prioridad máxima; desplaza a `deviceorientation`)
          const androidImu = (window as any).AndroidSpatialSensors;
          if (
            autoGyro &&
            androidImu &&
            typeof androidImu.isActive === 'function' &&
            androidImu.isActive()
          ) {
            ingestPhysicalOrientation(
              'android',
              Number(androidImu.getBeta()),
              Number(androidImu.getGamma())
            );
          }
          const useGyro =
            gyroDetectedRef.current && nowMs - activeSourceRef.current.lastMs < 1500;
          const gn = gyroNormRef.current;
          const pn = pointerNormRef.current;
          const pointerWeight = useGyro ? 0.35 : 1.0;

          const rawNx = (useGyro ? gn.nx : 0) + pn.nx * pointerWeight;
          const rawNy = (useGyro ? gn.ny : 0) + pn.ny * pointerWeight;

          targetNx = softLimit(rawNx, 1.1, intensity);
          targetNy = softLimit(rawNy, 1.1, intensity);
          targetRz = softLimit((useGyro ? gn.rollNorm : -pn.nx * pn.ny * 0.18) * intensity, 0.5, 1.0);

          if (mode === 'full3d') {
            // Perspectiva híbrida LookAt + off-axis: el fondo del vórtice sigue al espectador
            targetSceneYaw = -targetNx * 0.22;
            targetScenePitch = targetNy * 0.22;
            targetSceneRoll = targetRz * 0.16;
          }
        }
      }

      if (pausedRef.current && !disabled) {
        targetNx = heldTargets.nx;
        targetNy = heldTargets.ny;
        targetRz = heldTargets.rz;
      } else {
        heldTargets.nx = targetNx;
        heldTargets.ny = targetNy;
        heldTargets.rz = targetRz;
      }

      const sp = springsRef.current;
      if (disabled) {
        // Modo apagado: todo queda clavado en el centro inmediatamente (sin derivas residuales).
        sp.nx.snap(0);
        sp.ny.snap(0);
        sp.rz.snap(0);
        sp.scenePitch.snap(0);
        sp.sceneYaw.snap(0);
        sp.sceneRoll.snap(0);
        sp.viewX.snap(0);
        sp.viewY.snap(0);
        sp.viewZ.snap(1);
      }
      const curNx = sp.nx.step(targetNx, dtSec);
      const curNy = sp.ny.step(targetNy, dtSec);
      const curRz = sp.rz.step(targetRz, dtSec);
      const curScenePitch = sp.scenePitch.step(targetScenePitch, dtSec);
      const curSceneYaw = sp.sceneYaw.step(targetSceneYaw, dtSec);
      const curSceneRoll = sp.sceneRoll.step(targetSceneRoll, dtSec);
      const curViewX = sp.viewX.step(targetViewX, dtSec);
      const curViewY = sp.viewY.step(targetViewY, dtSec);
      const curViewZ = sp.viewZ.step(targetViewZ, dtSec);

      // Ventana del menú flotando en primer plano (+Z frente al vórtice profundo)
      const baseDeg = maxDegRef.current;
      // En táctiles el menú solo se desplaza (sin rotación 3D): en Cristal 3D ese desplazamiento
      // es algo mayor para que la profundidad se perciba sin exagerar.
      const baseTx = maxTranslateRef.current * (isCoarse && mode === 'ui' ? 1.6 : 1);
      const uiRxDeg = disabled ? 0 : softLimit(curNy * baseDeg, baseDeg * 1.18);
      const uiRyDeg = disabled ? 0 : softLimit(-curNx * baseDeg, baseDeg * 1.18);
      const uiRzDeg = disabled ? 0 : softLimit(curRz * 0.35, 0.65);
      const uiTxPx = disabled ? 0 : softLimit(-curNx * baseTx, baseTx * 1.18);
      const uiTyPx = disabled ? 0 : softLimit(-curNy * baseTx, baseTx * 1.18);

      const elemRxDeg = softLimit(curNy * 2.35, 2.8);
      const elemRyDeg = softLimit(-curNx * 2.35, 2.8);

      const lightX = clamp(50 + curNx * 34, 10, 90);
      const lightY = clamp(35 + curNy * 30, 8, 88);
      const lightAngleDeg =
        (Math.atan2(lightY - 50, lightX - 50) * (180 / Math.PI) + 135 + 360) % 360;

      const is3DScene = !disabled && (mode === 'full3d' || mode === 'camera');
      const cf = cameraFrameRef.current;
      spatialStateRef.current = {
        mode: disabled ? 'off' : mode,
        intensity,
        uiRotateXDeg: uiRxDeg,
        uiRotateYDeg: uiRyDeg,
        uiRotateZDeg: uiRzDeg,
        uiTranslateXPx: uiTxPx,
        uiTranslateYPx: uiTyPx,
        normX: disabled ? 0 : curNx,
        normY: disabled ? 0 : curNy,
        scenePitchRad: is3DScene ? curScenePitch : 0,
        sceneYawRad: is3DScene ? curSceneYaw : 0,
        sceneRollRad: is3DScene ? curSceneRoll : 0,
        viewerOffsetX: !disabled && mode === 'camera' ? curViewX : 0,
        viewerOffsetY: !disabled && mode === 'camera' ? curViewY : 0,
        viewerDepthRatio: !disabled && mode === 'camera' ? curViewZ : 1.0,
        cameraActive: !disabled && mode === 'camera',
        cameraFound: cf.found,
        cameraPersonOnly: cf.personOnly,
        cameraBackend: cf.backend,
        cameraDistanceCm: Math.round(cf.zM * 100),
        cameraXM: cf.xM,
        cameraYM: cf.yM,
        cameraZM: cf.zM,
        cameraPitchDeg: cf.pitchDeg,
        cameraYawDeg: cf.yawDeg,
        cameraRollDeg: cf.rollDeg,
        cameraViewAngleXDeg: cf.viewAngleXDeg,
        cameraViewAngleYDeg: cf.viewAngleYDeg,
      };

      if (disabled) {
        if (!lastCss.neutralWritten) {
          writeNeutralVars(el);
          lastCss = { ...lastCss, transformOn: false, neutralWritten: true, rx: 999 };
        }
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastCss.neutralWritten = false;

      // En táctiles las variables CSS se escriben a ~30 Hz (menos recálculo de estilos);
      // la transformación de la ventana (solo compositor) sigue a la frecuencia de pantalla.
      const varIntervalMs = isCoarse ? 33 : 0;
      const varsChanged =
        Math.abs(lightX - lastCss.lx) > 0.25 || Math.abs(lightY - lastCss.ly) > 0.25;
      if (varsChanged && nowMs - lastVarWriteMs >= varIntervalMs) {
        lastVarWriteMs = nowMs;
        lastCss.lx = lightX;
        lastCss.ly = lightY;
        if (enableGlobalSpatial) {
          rootEl.style.setProperty('--crystal-lx', `${lightX.toFixed(1)}%`);
          rootEl.style.setProperty('--crystal-ly', `${lightY.toFixed(1)}%`);
          rootEl.style.setProperty('--crystal-angle', `${lightAngleDeg.toFixed(0)}deg`);
          rootEl.style.setProperty('--crystal-nx', curNx.toFixed(3));
          rootEl.style.setProperty('--crystal-ny', curNy.toFixed(3));
          rootEl.style.setProperty('--crystal-rx-deg', `${elemRxDeg.toFixed(2)}deg`);
          rootEl.style.setProperty('--crystal-ry-deg', `${elemRyDeg.toFixed(2)}deg`);
        }
        if (el) {
          el.style.setProperty('--glare-tx', `${((lightX - 50) * 0.65).toFixed(1)}px`);
          el.style.setProperty('--glare-ty', `${((lightY - 35) * 0.65).toFixed(1)}px`);
        }
      }

      if (el) {
        // Capa de composición ESTABLE mientras el modo está activo: la transformación nunca se
        // quita/pone alrededor de un umbral (eso creaba y destruía la capa GPU y hacía parpadear
        // el menú). En táctiles solo se desplaza (2D) para no rasterizar el menú en 3D.
        const rx = isCoarse ? 0 : uiRxDeg;
        const ry = isCoarse ? 0 : uiRyDeg;
        const rz = isCoarse ? 0 : uiRzDeg;
        if (
          !lastCss.transformOn ||
          Math.abs(rx - lastCss.rx) > 0.01 ||
          Math.abs(ry - lastCss.ry) > 0.01 ||
          Math.abs(rz - lastCss.rz) > 0.01 ||
          Math.abs(uiTxPx - lastCss.tx) > 0.03 ||
          Math.abs(uiTyPx - lastCss.ty) > 0.03
        ) {
          lastCss.rx = rx;
          lastCss.ry = ry;
          lastCss.rz = rz;
          lastCss.tx = uiTxPx;
          lastCss.ty = uiTyPx;
          if (!lastCss.transformOn) {
            el.style.willChange = 'transform';
            lastCss.transformOn = true;
          }
          el.style.transform = isCoarse
            ? `translate3d(${uiTxPx.toFixed(2)}px, ${uiTyPx.toFixed(2)}px, 0)`
            : `perspective(1550px) translate3d(${uiTxPx.toFixed(2)}px, ${uiTyPx.toFixed(2)}px, 0) rotateX(${rx.toFixed(3)}deg) rotateY(${ry.toFixed(3)}deg) rotateZ(${rz.toFixed(3)}deg)`;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (enableGlobalSpatial) {
        window.removeEventListener('pointermove', handleGlobalPointer);
      }
      window.removeEventListener('resize', onResize);
      mql?.removeEventListener?.('change', onMqlChange);
    };
  }, [autoGyro, enableGlobalSpatial, ingestPhysicalOrientation]);

  const setGyroMode = useCallback(
    async (nextMode: GyroSpatialMode): Promise<boolean> => {
      resetGyroState();
      pointerNormRef.current = { nx: 0, ny: 0 };
      setGyroModeState(nextMode);

      if (enableGlobalSpatial && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_MODE_KEY, nextMode);
        } catch {
          /* ignore */
        }
        window.dispatchEvent(new CustomEvent(GYRO_MODE_EVENT, { detail: nextMode }));
      }

      // ACTIVACIÓN INMEDIATA EN EL GESTO DE CLIC DEL USUARIO:
      // Si selecciona Cámara 3D, abrimos `getUserMedia` sincrónicamente aquí mismo antes de cualquier await
      if (nextMode === 'camera' && enableGlobalSpatial) {
        setCameraError(null);
        const tracker = ensureTracker();
        return tracker.start(selectedCameraIdRef.current);
      }

      if ((nextMode === 'ui' || nextMode === 'full3d') && needsGyroPermission) {
        await requestGyroPermission();
      }

      return true;
    },
    [enableGlobalSpatial, ensureTracker, needsGyroPermission, requestGyroPermission, resetGyroState]
  );

  const retryCamera = useCallback(async (): Promise<boolean> => {
    setCameraError(null);
    const tracker = ensureTracker();
    tracker.stop();
    return tracker.start(selectedCameraIdRef.current);
  }, [ensureTracker]);

  const setGyroIntensity = useCallback(
    (nextIntensity: number) => {
      const safe = clamp(nextIntensity, 0.4, 1.65);
      setGyroIntensityState(safe);
      if (enableGlobalSpatial && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_INTENSITY_KEY, String(safe));
        } catch {
          /* ignore */
        }
      }
    },
    [enableGlobalSpatial]
  );

  const recalibrateGyro = useCallback(() => {
    resetGyroState();
    pointerNormRef.current = { nx: 0, ny: 0 };
    trackerRef.current?.recalibrateCenter();
  }, [resetGyroState]);

  const toggleTilt = useCallback(() => {
    setGyroModeState((prev) => {
      const next: GyroSpatialMode = prev === 'off' ? 'ui' : 'off';
      if (enableGlobalSpatial && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_MODE_KEY, next);
        } catch {
          /* ignore */
        }
        window.setTimeout(
          () => window.dispatchEvent(new CustomEvent(GYRO_MODE_EVENT, { detail: next })),
          0
        );
      }
      return next;
    });
    resetGyroState();
    pointerNormRef.current = { nx: 0, ny: 0 };
  }, [enableGlobalSpatial, resetGyroState]);

  const setInteractionPaused = useCallback((paused: boolean) => {
    pausedRef.current = paused;
  }, []);

  const setSelectedCameraId = useCallback(
    (deviceId: string) => {
      selectedCameraIdRef.current = deviceId;
      setSelectedCameraIdState(deviceId);
      try {
        if (deviceId) localStorage.setItem(CAMERA_DEVICE_KEY, deviceId);
        else localStorage.removeItem(CAMERA_DEVICE_KEY);
      } catch { }
      if (modeRef.current === 'camera' && enableGlobalSpatial) {
        const tracker = ensureTracker();
        tracker.stop();
        void tracker.start(deviceId);
      }
    },
    [enableGlobalSpatial, ensureTracker]
  );

  const onPointerMove = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (modeRef.current === 'off' || reducedMotionRef.current) return;
    if (e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    pointerNormRef.current = {
      nx: clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1),
      ny: clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1),
    };
  }, []);

  const onPointerLeave = useCallback(() => {
    if (!enableGlobalSpatial) {
      pointerNormRef.current = { nx: 0, ny: 0 };
    }
  }, [enableGlobalSpatial]);

  return useMemo(
    () => ({
      surfaceRef,
      spatialStateRef,
      faceMaskRef,
      gyroMode,
      setGyroMode,
      gyroIntensity,
      setGyroIntensity,
      recalibrateGyro,
      retryCamera,
      gyroSupported,
      gyroActive,
      needsGyroPermission,
      tiltEnabled,
      cameraActive,
      cameraStream,
      cameraBackend,
      cameraError,
      availableCameras,
      selectedCameraId,
      setSelectedCameraId,
      cameraTelemetry,
      requestGyroPermission,
      toggleTilt,
      setInteractionPaused,
      onPointerMove,
      onPointerLeave,
    }),
    [
      gyroMode,
      setGyroMode,
      gyroIntensity,
      setGyroIntensity,
      recalibrateGyro,
      retryCamera,
      gyroSupported,
      gyroActive,
      needsGyroPermission,
      tiltEnabled,
      cameraActive,
      cameraStream,
      cameraBackend,
      cameraError,
      availableCameras,
      selectedCameraId,
      setSelectedCameraId,
      cameraTelemetry,
      requestGyroPermission,
      toggleTilt,
      setInteractionPaused,
      onPointerMove,
      onPointerLeave,
    ]
  );
}
