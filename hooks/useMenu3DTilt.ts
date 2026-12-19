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
import { OrganicSpring, clamp, softLimit } from '../lib/oneEuroFilter';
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

const STORAGE_MODE_KEY = 'audiomorphic_gyro_spatial_mode_v3';
const STORAGE_INTENSITY_KEY = 'audiomorphic_gyro_spatial_intensity_v3';

function isGenuineIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const iOSUA = /iPad|iPhone|iPod/.test(ua);
  const iPadOS13Up = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return iOSUA || iPadOS13Up;
}

function readInitialMode(enableGlobalSpatial: boolean): GyroSpatialMode {
  if (!enableGlobalSpatial || typeof window === 'undefined') return 'ui';
  try {
    const saved = window.localStorage.getItem(STORAGE_MODE_KEY);
    if (saved === 'off' || saved === 'ui' || saved === 'full3d') {
      return saved;
    }
    if (saved === 'camera') return 'full3d';
  } catch {
    /* ignore */
  }
  return 'ui';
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
  const [selectedCameraId, setSelectedCameraIdState] = useState<string>('');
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

  const ensureGyroFromNativeOrGenericSensors = useCallback(
    (ingestFn: (adjBeta: number, adjGamma: number) => void) => {
      if (typeof window === 'undefined') return () => {};
      const cleanups: Array<() => void> = [];

      // Respaldo W3C Generic Sensor API (Windows 10/11 tablets 2-en-1, Surface, ChromeOS, Linux IIO, Android Chromium)
      const SensorCtor =
        (window as any).RelativeOrientationSensor || (window as any).AbsoluteOrientationSensor;
      if (typeof SensorCtor === 'function') {
        try {
          const sensor = new SensorCtor({ frequency: 60, referenceFrame: 'screen' });
          const onReading = () => {
            if (gyroDetectedRef.current && (window as any).__amHasDomOrientation) return;
            const q = sensor.quaternion;
            if (!q || q.length < 4) return;
            const [qx, qy, qz, qw] = q;
            if (![qx, qy, qz, qw].every(Number.isFinite)) return;
            const upX = 2 * (qx * qz - qw * qy);
            const upY = 2 * (qy * qz + qw * qx);
            const upZ = 1 - 2 * (qx * qx + qy * qy);
            const betaDeg = (Math.atan2(upY, upZ) * 180) / Math.PI;
            const gammaDeg = (Math.atan2(-upX, Math.hypot(upY, upZ)) * 180) / Math.PI;
            ingestFn(betaDeg, gammaDeg);
          };
          sensor.addEventListener('reading', onReading);
          sensor.addEventListener('error', () => {});
          sensor.start();
          cleanups.push(() => {
            try {
              sensor.removeEventListener('reading', onReading);
              sensor.stop();
            } catch {}
          });
        } catch {
          /* Generic Sensor API bloqueada o no disponible en este hardware */
        }
      }

      // Respaldo de acelerómetro físico (`devicemotion`) para dispositivos móviles/tablets sin chip giroscopio dedicado
      if ('DeviceMotionEvent' in window) {
        const isIOS = isGenuineIOSDevice();
        const handleMotionFallback = (ev: DeviceMotionEvent) => {
          if ((window as any).__amHasDomOrientation) return;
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
          ingestFn(betaDeg, gammaDeg);
        };
        const timer = window.setTimeout(() => {
          if (!(window as any).__amHasDomOrientation) {
            window.addEventListener('devicemotion', handleMotionFallback, true);
            cleanups.push(() => window.removeEventListener('devicemotion', handleMotionFallback, true));
          }
        }, 650);
        cleanups.push(() => window.clearTimeout(timer));
      }

      return () => {
        cleanups.forEach((fn) => fn());
      };
    },
    []
  );

  const ingestPhysicalOrientation = useCallback((adjBeta: number, adjGamma: number) => {
    if (!Number.isFinite(adjBeta) || !Number.isFinite(adjGamma)) return;

    if (!gyroDetectedRef.current) {
      gyroDetectedRef.current = true;
      setGyroActive(true);
      setNeedsGyroPermission(false);
    }

    if (!gyroBaseRef.current) {
      gyroBaseRef.current = { beta: adjBeta, gamma: adjGamma };
    } else {
      const diffBetaRaw = adjBeta - gyroBaseRef.current.beta;
      const diffGammaRaw = adjGamma - gyroBaseRef.current.gamma;
      if (Math.abs(diffBetaRaw) < 40) {
        gyroBaseRef.current.beta += diffBetaRaw * 0.0012;
      }
      if (Math.abs(diffGammaRaw) < 40) {
        gyroBaseRef.current.gamma += diffGammaRaw * 0.0012;
      }
    }

    const relGamma = (adjGamma - gyroBaseRef.current.gamma) / 28;
    const relBeta = (adjBeta - gyroBaseRef.current.beta) / 25;

    // Estabilización mundial del giroscopio físico:
    // inclinar borde derecho hacia atrás (+relGamma) -> -relGamma -> rotateY < 0 y yaw < 0 (contrarrotación 3D);
    // inclinar borde superior hacia atrás (-relBeta) -> +relBeta en ny -> rotateX < 0 y pitch < 0 (contrarrotación 3D).
    gyroNormRef.current = {
      nx: softLimit(-relGamma, 1.15, 1.08),
      ny: softLimit(-relBeta, 1.15, 1.08),
      rollNorm: softLimit(-relGamma * 0.32, 0.6, 1.0),
    };
  }, []);

  const attachOrientationListener = useCallback(() => {
    if (typeof window === 'undefined') return;
    if (gyroListenerAttachedRef.current) return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (
        e.beta === null ||
        e.gamma === null ||
        !Number.isFinite(e.beta) ||
        !Number.isFinite(e.gamma)
      ) {
        return;
      }

      (window as any).__amHasDomOrientation = true;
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

      ingestPhysicalOrientation(adjBeta, adjGamma);
    };

    if ('DeviceOrientationEvent' in window) {
      window.addEventListener('deviceorientation', handleOrientation, true);
    }
    const cleanupFallbacks = ensureGyroFromNativeOrGenericSensors(ingestPhysicalOrientation);
    gyroListenerAttachedRef.current = true;

    (surfaceRef as any).__cleanupOrientation = () => {
      if ('DeviceOrientationEvent' in window) {
        window.removeEventListener('deviceorientation', handleOrientation, true);
      }
      cleanupFallbacks();
      gyroListenerAttachedRef.current = false;
    };
  }, [ensureGyroFromNativeOrGenericSensors, ingestPhysicalOrientation]);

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

  // Bucle 60/120fps
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mql = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = Boolean(mql?.matches);
    const onMqlChange = (ev: MediaQueryListEvent) => {
      reducedMotionRef.current = ev.matches;
    };
    mql?.addEventListener?.('change', onMqlChange);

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

    if (hasOrientation) {
      const reqFn = (window.DeviceOrientationEvent as any)?.requestPermission;
      // Solo pedir permiso iOS en hardware iOS/iPadOS real (evita falso positivo del polyfill WebXR `iwer` en Mac/PC)
      if (isGenuineIOSDevice() && typeof reqFn === 'function') {
        setNeedsGyroPermission(true);
      } else if (autoGyro) {
        attachOrientationListener();
      }
    }

    const handleGlobalPointer = (ev: PointerEvent) => {
      if (!enableGlobalSpatial || ev.pointerType === 'touch') return;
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
    let lastCssCommit = {
      rx: 999,
      ry: 999,
      tx: 999,
      ty: 999,
      lx: 999,
      ly: 999,
      hadTransform: false,
    };

    const rootEl = document.documentElement;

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

            const screenNx = softLimit(
              (cf.relXM / 0.25) + headYawRad * 0.38,
              1.12,
              intensity
            );
            const screenNy = softLimit(
              (-cf.relYM / 0.21) - headPitchRad * 0.38,
              1.12,
              intensity
            );
            const posAngleY = Math.atan2(cf.relXM, Math.max(0.25, cf.zM));
            const posAngleDown = Math.atan2(-cf.relYM, Math.max(0.25, cf.zM));

            // Perspectiva orbital LookAt coherente con ventana Kooima off-axis:
            // ojo a la derecha (+X) -> yaw negativo para que el túnel profundo siga hacia +X;
            // ojo arriba (screenNy < 0) -> pitch negativo para que el túnel profundo siga hacia -Y (arriba).
            targetSceneYaw = softLimit(-(posAngleY * 0.26 + headYawRad * 0.16), 0.28, intensity);
            targetScenePitch = softLimit((posAngleDown * 0.26 - headPitchRad * 0.16), 0.26, intensity);
            targetSceneRoll = softLimit(-headRollRad * 0.28, 0.2, intensity);

            targetViewX = clamp((cf.relXM / 0.30) * intensity, -1.35, 1.35);
            targetViewY = clamp((-cf.relYM / 0.25) * intensity, -1.35, 1.35); // +abajo, -arriba
            targetViewZ = clamp(cf.zM / 0.58, 0.62, 1.65);

            targetNx = screenNx;
            targetNy = screenNy;
            targetRz = softLimit(-headRollRad * 0.45, 0.45, intensity);
          }
        } else {
          // Puente IMU Nativo Android de alta frecuencia (sin latencia ni throttling de WebView)
          const androidImu = (window as any).AndroidSpatialSensors;
          if (androidImu && typeof androidImu.isActive === 'function' && androidImu.isActive()) {
            ingestPhysicalOrientation(Number(androidImu.getBeta()), Number(androidImu.getGamma()));
          }
          const useGyro = gyroDetectedRef.current;
          const gn = gyroNormRef.current;
          const pn = pointerNormRef.current;
          const pointerWeight = useGyro ? 0.35 : 1.0;

          // pn.nx > 0 = derecha, pn.ny > 0 = abajo (coincide con screenNx, screenNy)
          const rawNx = (useGyro ? gn.nx : 0) + pn.nx * pointerWeight;
          const rawNy = (useGyro ? gn.ny : 0) + pn.ny * pointerWeight;

          targetNx = softLimit(rawNx, 1.1, intensity);
          targetNy = softLimit(rawNy, 1.1, intensity);
          targetRz = softLimit(
            (useGyro ? gn.rollNorm : -pn.nx * pn.ny * 0.18) * intensity,
            0.5,
            1.0
          );

          if (mode === 'full3d') {
            // Perspectiva híbrida LookAt + off-axis: el fondo del vórtice sigue el ángulo del espectador
            targetSceneYaw = -targetNx * 0.22;
            targetScenePitch = targetNy * 0.22;
            targetSceneRoll = targetRz * 0.16;
          }
        }
      }

      const uiDamp = pausedRef.current ? 0.25 : 1.0;

      const sp = springsRef.current;
      const curNx = sp.nx.step(targetNx * uiDamp, dtSec);
      const curNy = sp.ny.step(targetNy * uiDamp, dtSec);
      const curRz = sp.rz.step(targetRz * uiDamp, dtSec);

      const curScenePitch = sp.scenePitch.step(targetScenePitch, dtSec);
      const curSceneYaw = sp.sceneYaw.step(targetSceneYaw, dtSec);
      const curSceneRoll = sp.sceneRoll.step(targetSceneRoll, dtSec);
      const curViewX = sp.viewX.step(targetViewX, dtSec);
      const curViewY = sp.viewY.step(targetViewY, dtSec);
      const curViewZ = sp.viewZ.step(targetViewZ, dtSec);

      // Ventana UI flotando en primer plano (+Z frente al vórtice profundo):
      // al mirar desde la derecha (curNx > 0), el plano frontal hace paralaje hacia la izquierda (-tx) y muestra el ángulo natural de perspectiva.
      const baseDeg = maxDegRef.current;
      const baseTx = maxTranslateRef.current;
      const uiRxDeg = softLimit(curNy * baseDeg, baseDeg * 1.18);
      const uiRyDeg = softLimit(-curNx * baseDeg, baseDeg * 1.18);
      const uiRzDeg = softLimit(curRz * 0.35, 0.65);
      const uiTxPx = softLimit(-curNx * baseTx, baseTx * 1.18);
      const uiTyPx = softLimit(-curNy * baseTx, baseTx * 1.18);

      // Relieve local sutil para botones y tarjetas elevadas en primer plano
      const elemRxDeg = softLimit(curNy * 2.35, 2.8);
      const elemRyDeg = softLimit(-curNx * 2.35, 2.8);

      // Reflejo especular cristalino natural en los bordes
      const lightX = clamp(50 + curNx * 34, 10, 90);
      const lightY = clamp(35 + curNy * 30, 8, 88);
      const lightAngleDeg =
        (Math.atan2(lightY - 50, lightX - 50) * (180 / Math.PI) + 135 + 360) % 360;

      const cf = cameraFrameRef.current;
      spatialStateRef.current = {
        mode,
        intensity,
        uiRotateXDeg: uiRxDeg,
        uiRotateYDeg: uiRyDeg,
        uiRotateZDeg: uiRzDeg,
        uiTranslateXPx: uiTxPx,
        uiTranslateYPx: uiTyPx,
        normX: curNx,
        normY: curNy,
        scenePitchRad: mode === 'full3d' || mode === 'camera' ? curScenePitch : 0,
        sceneYawRad: mode === 'full3d' || mode === 'camera' ? curSceneYaw : 0,
        sceneRollRad: mode === 'full3d' || mode === 'camera' ? curSceneRoll : 0,
        viewerOffsetX: mode === 'camera' ? curViewX : 0,
        viewerOffsetY: mode === 'camera' ? curViewY : 0,
        viewerDepthRatio: mode === 'camera' ? curViewZ : 1.0,
        cameraActive: mode === 'camera',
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

      const shouldTransform =
        !disabled &&
        (Math.abs(uiRxDeg) > 0.015 ||
          Math.abs(uiRyDeg) > 0.015 ||
          Math.abs(uiTxPx) > 0.04 ||
          Math.abs(uiTyPx) > 0.04);

      const changedEnough =
        shouldTransform !== lastCssCommit.hadTransform ||
        Math.abs(uiRxDeg - lastCssCommit.rx) > 0.012 ||
        Math.abs(uiRyDeg - lastCssCommit.ry) > 0.012 ||
        Math.abs(uiTxPx - lastCssCommit.tx) > 0.03 ||
        Math.abs(uiTyPx - lastCssCommit.ty) > 0.03 ||
        Math.abs(lightX - lastCssCommit.lx) > 0.12 ||
        Math.abs(lightY - lastCssCommit.ly) > 0.12;

      if (changedEnough) {
        lastCssCommit = {
          rx: uiRxDeg,
          ry: uiRyDeg,
          tx: uiTxPx,
          ty: uiTyPx,
          lx: lightX,
          ly: lightY,
          hadTransform: shouldTransform,
        };

        if (enableGlobalSpatial) {
          rootEl.style.setProperty('--crystal-lx', `${lightX.toFixed(1)}%`);
          rootEl.style.setProperty('--crystal-ly', `${lightY.toFixed(1)}%`);
          rootEl.style.setProperty('--crystal-angle', `${lightAngleDeg.toFixed(1)}deg`);
          rootEl.style.setProperty('--crystal-nx', curNx.toFixed(3));
          rootEl.style.setProperty('--crystal-ny', curNy.toFixed(3));
          rootEl.style.setProperty('--crystal-rx-deg', `${elemRxDeg.toFixed(2)}deg`);
          rootEl.style.setProperty('--crystal-ry-deg', `${elemRyDeg.toFixed(2)}deg`);
        }

        if (el) {
          const glareTx = ((lightX - 50) * 0.65).toFixed(1);
          const glareTy = ((lightY - 35) * 0.65).toFixed(1);
          el.style.setProperty('--glare-tx', `${glareTx}px`);
          el.style.setProperty('--glare-ty', `${glareTy}px`);

          if (shouldTransform) {
            el.style.transform = `perspective(1550px) translate3d(${uiTxPx.toFixed(2)}px, ${uiTyPx.toFixed(2)}px, 0) rotateX(${uiRxDeg.toFixed(3)}deg) rotateY(${uiRyDeg.toFixed(3)}deg) rotateZ(${uiRzDeg.toFixed(3)}deg)`;
          } else if (el.style.transform) {
            el.style.transform = '';
          }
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
      mql?.removeEventListener?.('change', onMqlChange);
      (surfaceRef as any).__cleanupOrientation?.();
    };
  }, [attachOrientationListener, autoGyro, enableGlobalSpatial, ingestPhysicalOrientation]);

  const setGyroMode = useCallback(
    async (nextMode: GyroSpatialMode): Promise<boolean> => {
      gyroBaseRef.current = null;
      setGyroModeState(nextMode);

      if (enableGlobalSpatial && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_MODE_KEY, nextMode);
        } catch {
          /* ignore */
        }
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
    [enableGlobalSpatial, ensureTracker, needsGyroPermission, requestGyroPermission]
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
    gyroBaseRef.current = null;
    pointerNormRef.current = { nx: 0, ny: 0 };
    trackerRef.current?.recalibrateCenter();
  }, []);

  const toggleTilt = useCallback(() => {
    setGyroModeState((prev) => {
      const next: GyroSpatialMode = prev === 'off' ? 'ui' : 'off';
      if (next !== 'off') gyroBaseRef.current = null;
      if (enableGlobalSpatial && typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_MODE_KEY, next);
        } catch {
          /* ignore */
        }
      }
      return next;
    });
  }, [enableGlobalSpatial]);

  const setInteractionPaused = useCallback((paused: boolean) => {
    pausedRef.current = paused;
  }, []);

  const setSelectedCameraId = useCallback(
    (deviceId: string) => {
      selectedCameraIdRef.current = deviceId;
      setSelectedCameraIdState(deviceId);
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
