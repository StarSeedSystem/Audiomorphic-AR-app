import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import { OneEuroFilter, SchmittGate, clamp } from './oneEuroFilter';

export type SpatialVisionBackend =
  | 'appletd-osc'
  | 'appletd-vision'
  | 'mediapipe-3d'
  | 'silhouette-fallback'
  | 'idle';

export interface SpatialCameraFrame {
  found: boolean;
  personOnly: boolean;
  backend: SpatialVisionBackend;
  quality: number;
  /** Posición 3D exacta del observador respecto al centro de la pantalla en metros (+X derecha, +Y arriba, +Z distancia frontal) */
  xM: number;
  yM: number;
  zM: number;
  /** Coordenadas normalizadas 0..1 del rostro en la imagen de cámara para retícula de vista previa */
  normImgX: number;
  normImgY: number;
  /** Ángulo visual desde el centro de la pantalla hacia el rostro del observador (grados) */
  viewAngleXDeg: number;
  viewAngleYDeg: number;
  /** Rotación real de la cabeza en grados (continua, sin cuantización) */
  pitchDeg: number;
  yawDeg: number;
  rollDeg: number;
  /** Valores relativos a la postura calibrada del usuario */
  relXM: number;
  relYM: number;
  relZM: number;
  relPitchDeg: number;
  relYawDeg: number;
  relRollDeg: number;
  timestamp: number;
}

export const DEFAULT_SPATIAL_CAMERA_FRAME: SpatialCameraFrame = {
  found: false,
  personOnly: false,
  backend: 'idle',
  quality: 0,
  xM: 0,
  yM: 0,
  zM: 0.6,
  normImgX: 0.5,
  normImgY: 0.48,
  viewAngleXDeg: 0,
  viewAngleYDeg: 0,
  pitchDeg: 0,
  yawDeg: 0,
  rollDeg: 0,
  relXM: 0,
  relYM: 0,
  relZM: 0,
  relPitchDeg: 0,
  relYawDeg: 0,
  relRollDeg: 0,
  timestamp: 0,
};

const RAD_TO_DEG = 180 / Math.PI;
const DEG_TO_RAD = Math.PI / 180;

const FACE_OVAL_IDX = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
  397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
  172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
];
const LEFT_EYE_IDX = [33, 160, 159, 158, 133, 154, 145, 144];
const RIGHT_EYE_IDX = [263, 387, 386, 385, 362, 381, 374, 373];
const LEFT_BROW_IDX = [70, 63, 105, 66, 107];
const RIGHT_BROW_IDX = [300, 293, 334, 296, 336];
const NOSE_IDX = [168, 6, 195, 1, 98, 327];
const MOUTH_IDX = [61, 39, 0, 269, 291, 321, 17, 91];
const ANCHOR_IDX = [10, 152, 234, 454, 1, 168];

export interface FaceMaskSnapshot {
  found: boolean;
  personOnly: boolean;
  hasMesh: boolean;
  quality: number;
  timestamp: number;
  videoWidth: number;
  videoHeight: number;
  centerX: number;
  centerY: number;
  boxHalfW: number;
  boxHalfH: number;
  distanceCm: number;
  yawDeg: number;
  pitchDeg: number;
  rollDeg: number;
  oval: Float32Array;
  leftEye: Float32Array;
  rightEye: Float32Array;
  leftBrow: Float32Array;
  rightBrow: Float32Array;
  nose: Float32Array;
  mouth: Float32Array;
  irises: Float32Array;
  anchors: Float32Array;
}

export function createEmptyFaceMaskSnapshot(): FaceMaskSnapshot {
  return {
    found: false,
    personOnly: false,
    hasMesh: false,
    quality: 0,
    timestamp: 0,
    videoWidth: 480,
    videoHeight: 360,
    centerX: 0.5,
    centerY: 0.48,
    boxHalfW: 0.14,
    boxHalfH: 0.2,
    distanceCm: 58,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    oval: new Float32Array(FACE_OVAL_IDX.length * 2),
    leftEye: new Float32Array(LEFT_EYE_IDX.length * 2),
    rightEye: new Float32Array(RIGHT_EYE_IDX.length * 2),
    leftBrow: new Float32Array(LEFT_BROW_IDX.length * 2),
    rightBrow: new Float32Array(RIGHT_BROW_IDX.length * 2),
    nose: new Float32Array(NOSE_IDX.length * 2),
    mouth: new Float32Array(MOUTH_IDX.length * 2),
    irises: new Float32Array(4),
    anchors: new Float32Array(ANCHOR_IDX.length * 2),
  };
}

export interface UniversalFace3DTrackerCallbacks {
  onFrame: (frame: SpatialCameraFrame) => void;
  onMask?: (mask: FaceMaskSnapshot) => void;
  onStreamChange?: (stream: MediaStream | null) => void;
  onStatusChange?: (status: {
    active: boolean;
    backend: SpatialVisionBackend;
    error: string | null;
    cameras: MediaDeviceInfo[];
  }) => void;
}

/**
 * Motor 3D Universal de Detección de Persona, Rostro, Ángulo y Posición 3D Exacta frente a Pantalla.
 * - Abre `navigator.mediaDevices.getUserMedia` DE INMEDIATO dentro del gesto de clic del usuario
 *   (sin bloquear esperando la descarga/compilación WASM), entregando el stream en vivo al instante.
 * - Carga MediaPipe FaceLandmarker 3D en paralelo con URLs absolutas seguras para Vite/Vercel/Electron,
 *   y en Mac App también soporta el puente nativo Apple Vision / `ojrgb/appletd`.
 */
export class UniversalFace3DTracker {
  private callbacks: UniversalFace3DTrackerCallbacks;
  private running = false;
  private sessionSeq = 0;
  private landmarker: FaceLandmarker | null = null;
  private landmarkerLoading: Promise<FaceLandmarker | null> | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private rafId = 0;
  private rvfcId = 0;
  private activeDeviceId = '';
  private nativeUnsubscribe: (() => void) | null = null;
  private usingNativeMac = false;
  private lastProcessMs = 0;

  // Auto-calibración anatómica (`ojrgb/appletd` `_FACE_ASPECT_AT_REST = 1.15`)
  private restFaceAspect = 1.15;
  private restNoseFrac = 0.56;
  private aspectCalibCount = 0;

  private neutral = {
    xM: 0,
    yM: 0,
    zM: 0.58,
    pitchDeg: 0,
    yawDeg: 0,
    rollDeg: 0,
    hasAutoNeutral: false,
    autoSamples: 0,
  };

  private fallbackCanvas: HTMLCanvasElement | null = null;
  private fallbackCtx: CanvasRenderingContext2D | null = null;
  private prevLumaFrame: Float32Array | null = null;
  private lastCentroid = { x: 0.5, y: 0.45, spread: 0.22, confidence: 0 };

  private filterX = new OneEuroFilter(1.6, 3.2, 1.0);
  private filterY = new OneEuroFilter(1.6, 3.2, 1.0);
  private filterZ = new OneEuroFilter(1.25, 2.2, 1.0);
  private filterPitch = new OneEuroFilter(1.6, 0.18, 1.0);
  private filterYaw = new OneEuroFilter(1.6, 0.18, 1.0);
  private filterRoll = new OneEuroFilter(1.6, 0.15, 1.0);
  private presenceGate = new SchmittGate(2, 12);

  private lastFrame: SpatialCameraFrame = { ...DEFAULT_SPATIAL_CAMERA_FRAME };
  private maskBuffer: FaceMaskSnapshot = createEmptyFaceMaskSnapshot();

  constructor(callbacks: UniversalFace3DTrackerCallbacks) {
    this.callbacks = callbacks;
  }

  isRunningWithDevice(deviceId = ''): boolean {
    return (
      this.running &&
      this.activeDeviceId === deviceId &&
      (Boolean(this.stream && this.stream.active) || this.usingNativeMac)
    );
  }

  getStream(): MediaStream | null {
    return this.stream;
  }

  recalibrateCenter(): void {
    if (this.lastFrame.found) {
      this.neutral = {
        xM: this.lastFrame.xM,
        yM: this.lastFrame.yM,
        zM: clamp(this.lastFrame.zM, 0.28, 1.8),
        pitchDeg: this.lastFrame.pitchDeg,
        yawDeg: this.lastFrame.yawDeg,
        rollDeg: this.lastFrame.rollDeg,
        hasAutoNeutral: true,
        autoSamples: 30,
      };
    } else {
      this.neutral = {
        xM: 0,
        yM: 0,
        zM: 0.58,
        pitchDeg: 0,
        yawDeg: 0,
        rollDeg: 0,
        hasAutoNeutral: false,
        autoSamples: 0,
      };
    }
  }

  private resetFilters(): void {
    this.filterX.reset();
    this.filterY.reset();
    this.filterZ.reset();
    this.filterPitch.reset();
    this.filterYaw.reset();
    this.filterRoll.reset();
    this.presenceGate.reset();
    this.aspectCalibCount = 0;
    this.restFaceAspect = 1.15;
    this.restNoseFrac = 0.56;
    this.neutral.hasAutoNeutral = false;
    this.neutral.autoSamples = 0;
  }

  async listVideoCameras(): Promise<MediaDeviceInfo[]> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
      return [];
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices.filter((d) => d.kind === 'videoinput');
    } catch {
      return [];
    }
  }

  /**
   * Inicia la cámara INMEDIATAMENTE dentro del gesto de usuario.
   * Si ya está corriendo con el mismo `deviceId`, no reinicia ni corta el stream.
   */
  async start(deviceId = ''): Promise<boolean> {
    if (this.isRunningWithDevice(deviceId)) {
      return true;
    }

    this.stop();
    const mySeq = ++this.sessionSeq;
    this.running = true;
    this.activeDeviceId = deviceId;
    this.resetFilters();

    // IMPORTANTE: En navegadores Web y Electron abrimos `getUserMedia` PRIMERO y DE INMEDIATO
    // para preservar el gesto de usuario (user activation), encender la cámara al instante y mostrar vista previa.
    // En Mac Electron además conectamos el puente `appletd` OSC/Apple Vision si está activo para telemetría de Neural Engine.
    // En Android APK solicitar permiso nativo de cámara si aún no fue concedido;
    // en macOS Electron solicitar acceso TCC a cámara antes de abrir WebRTC.
    if (typeof window !== 'undefined') {
      try {
        (window as any).AndroidSpatialSensors?.ensureCameraPermission?.();
      } catch {}
      const electronApi = (window as any).electronAPI;
      if (electronApi?.getMediaAccessStatus && electronApi?.requestMediaAccess) {
        try {
          const granted = await electronApi.getMediaAccessStatus('camera');
          if (!granted) {
            await electronApi.requestMediaAccess('camera');
          }
        } catch {}
      }
    }

    const webOk = await this.startUniversalWebEngine(deviceId, mySeq);
    if (webOk) {
      this.attachOptionalMacAppleTdOverlay(mySeq);
      return true;
    }

    // Si `getUserMedia` no estuvo disponible en un contenedor Mac sin WebRTC pero sí hay sidecar `appletd`, usarlo
    return this.tryMacNativeOnlyFallback(mySeq);
  }

  private attachOptionalMacAppleTdOverlay(mySeq: number): void {
    const electronApi = typeof window !== 'undefined' ? (window as any).electronAPI : null;
    if (!electronApi?.startSpatialVision || !electronApi?.onSpatialVisionFrame) return;

    void electronApi
      .startSpatialVision()
      .then((res: any) => {
        if (!this.running || this.sessionSeq !== mySeq) return;
        // Solo usar frames OSC externos de `appletd` si hay un emisor OSC activo en puerto 10002
        if (res?.nativeActive && res?.backend === 'appletd-osc') {
          this.usingNativeMac = true;
          this.nativeUnsubscribe = electronApi.onSpatialVisionFrame((raw: any) => {
            if (!this.running || this.sessionSeq !== mySeq || !this.usingNativeMac) return;
            this.ingestRawMeasurement({
              found: Boolean(raw.found),
              personOnly: Boolean(raw.personOnly),
              backend: 'appletd-osc',
              quality: Number(raw.quality ?? 0.9),
              xM: Number(raw.xM ?? 0),
              yM: Number(raw.yM ?? 0),
              zM: Number(raw.zM ?? 0.6),
              normImgX: 0.5 - clamp(Number(raw.xM ?? 0), -0.5, 0.5),
              normImgY: 0.5 - clamp(Number(raw.yM ?? 0), -0.4, 0.4),
              pitchDeg: Number(raw.pitchDeg ?? 0),
              yawDeg: Number(raw.yawDeg ?? 0),
              rollDeg: Number(raw.rollDeg ?? 0),
            });
          });
        }
      })
      .catch(() => {});
  }

  private async tryMacNativeOnlyFallback(mySeq: number): Promise<boolean> {
    const electronApi = typeof window !== 'undefined' ? (window as any).electronAPI : null;
    if (!electronApi?.startSpatialVision || !electronApi?.onSpatialVisionFrame) return false;
    try {
      const res = await electronApi.startSpatialVision();
      if (!res?.nativeActive || !this.running || this.sessionSeq !== mySeq) return false;
      this.usingNativeMac = true;
      this.nativeUnsubscribe = electronApi.onSpatialVisionFrame((raw: any) => {
        if (!this.running || this.sessionSeq !== mySeq) return;
        this.ingestRawMeasurement({
          found: Boolean(raw.found),
          personOnly: Boolean(raw.personOnly),
          backend: raw.source === 'appletd-osc' ? 'appletd-osc' : 'appletd-vision',
          quality: Number(raw.quality ?? 0.9),
          xM: Number(raw.xM ?? 0),
          yM: Number(raw.yM ?? 0),
          zM: Number(raw.zM ?? 0.6),
          normImgX: 0.5 - clamp(Number(raw.xM ?? 0), -0.5, 0.5),
          normImgY: 0.5 - clamp(Number(raw.yM ?? 0), -0.4, 0.4),
          pitchDeg: Number(raw.pitchDeg ?? 0),
          yawDeg: Number(raw.yawDeg ?? 0),
          rollDeg: Number(raw.rollDeg ?? 0),
        });
      });
      this.callbacks.onStatusChange?.({
        active: true,
        backend: res.backend === 'appletd-osc' ? 'appletd-osc' : 'appletd-vision',
        error: null,
        cameras: [],
      });
      return true;
    } catch {
      return false;
    }
  }

  private loadFaceLandmarker(): Promise<FaceLandmarker | null> {
    if (this.landmarker) return Promise.resolve(this.landmarker);
    if (this.landmarkerLoading) return this.landmarkerLoading;

    this.landmarkerLoading = (async () => {
      try {
        const { FaceLandmarker: FaceLandmarkerClass, FilesetResolver } = await import(
          '@mediapipe/tasks-vision'
        );

        const baseHref =
          typeof document !== 'undefined' && document.baseURI
            ? document.baseURI
            : typeof window !== 'undefined'
            ? window.location.href
            : 'http://localhost:5173/';
        const origin =
          typeof window !== 'undefined' &&
          window.location?.origin &&
          window.location.origin !== 'null'
            ? window.location.origin
            : '';

        const wasmCandidates = Array.from(
          new Set([
            './mediapipe/wasm',
            ...(origin ? [`${origin}/mediapipe/wasm`] : []),
            new URL('mediapipe/wasm', baseHref).href.replace(/\/$/, ''),
            'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.33/wasm',
          ])
        );
        const modelCandidates = Array.from(
          new Set([
            './mediapipe/face_landmarker.task',
            ...(origin ? [`${origin}/mediapipe/face_landmarker.task`] : []),
            new URL('mediapipe/face_landmarker.task', baseHref).href,
            'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          ])
        );

        let vision: any = null;
        for (const wasmUrl of wasmCandidates) {
          try {
            vision = await FilesetResolver.forVisionTasks(wasmUrl);
            if (vision) break;
          } catch {
            /* siguiente candidato */
          }
        }
        if (!vision) return null;

        for (const modelPath of modelCandidates) {
          for (const delegate of ['GPU', 'CPU'] as const) {
            try {
              const lm = await FaceLandmarkerClass.createFromOptions(vision, {
                baseOptions: {
                  modelAssetPath: modelPath,
                  delegate,
                },
                outputFaceBlendshapes: false,
                outputFacialTransformationMatrixes: true,
                minFaceDetectionConfidence: 0.45,
                minFacePresenceConfidence: 0.45,
                minTrackingConfidence: 0.45,
                runningMode: 'VIDEO',
                numFaces: 1,
              });
              this.landmarker = lm;
              return lm;
            } catch {
              /* probar CPU o siguiente ruta */
            }
          }
        }
        return null;
      } catch {
        return null;
      } finally {
        this.landmarkerLoading = null;
      }
    })();

    return this.landmarkerLoading;
  }

  /**
   * Puntuación de "gran angular" a partir del nombre de la cámara. Solo se cuentan cámaras que
   * miran al usuario: las traseras, teleobjetivo o "Desk View" (mira a la mesa) se descartan.
   */
  static wideAngleScore(label: string): number {
    const l = (label || '').toLowerCase();
    if (!l) return 0;
    if (/\b(back|rear|environment|trasera|posterior|telephoto|teleobjetivo|tele)\b|desk ?view|vista de escritorio/.test(l)) {
      return -10;
    }
    let score = 0;
    if (/ultra ?wide|ultrawide|ultra gran angular|ultra-wide|0[.,]5x/.test(l)) score += 6;
    else if (/wide|gran angular|angular|grand angle|weitwinkel/.test(l)) score += 4;
    if (/center ?stage|encuadre centrado/.test(l)) score += 2;
    // Cámara de Continuidad (iPhone/iPad como webcam): usa el ultra gran angular del teléfono.
    if (/iphone|ipad/.test(l)) score += 3;
    return score;
  }

  private async upgradeToWidestCamera(current: MediaStream): Promise<MediaStream> {
    try {
      const track = current.getVideoTracks()[0];
      const currentId = track?.getSettings?.().deviceId || '';
      const currentLabel = track?.label || '';
      const cams = await this.listVideoCameras();
      if (cams.length < 2) return current;
      const currentScore = UniversalFace3DTracker.wideAngleScore(currentLabel);
      let best: MediaDeviceInfo | null = null;
      let bestScore = currentScore;
      for (const cam of cams) {
        if (!cam.deviceId || cam.deviceId === currentId) continue;
        const sc = UniversalFace3DTracker.wideAngleScore(cam.label);
        if (sc > bestScore) {
          best = cam;
          bestScore = sc;
        }
      }
      if (!best || bestScore <= 0) return current;
      const wider = await navigator.mediaDevices.getUserMedia({
        video: {
          deviceId: { exact: best.deviceId },
          width: { ideal: 480 },
          height: { ideal: 360 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      });
      current.getTracks().forEach((t) => t.stop());
      return wider;
    } catch {
      return current;
    }
  }

  private async requestCameraStreamImmediate(deviceId: string): Promise<MediaStream> {
    const preferred: MediaTrackConstraints = deviceId
      ? {
          deviceId: { exact: deviceId },
          width: { ideal: 480 },
          height: { ideal: 360 },
          frameRate: { ideal: 30 },
        }
      : {
          facingMode: 'user',
          width: { ideal: 480 },
          height: { ideal: 360 },
          frameRate: { ideal: 30 },
        };

    try {
      return await navigator.mediaDevices.getUserMedia({ video: preferred, audio: false });
    } catch (firstErr: any) {
      // Si el usuario denegó explícitamente, no reintentar
      if (firstErr?.name === 'NotAllowedError' || firstErr?.name === 'SecurityError') {
        throw firstErr;
      }
      // Reintento universal sin restricciones estrictas (cámaras USB, Continuity Camera, etc.)
      return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }
  }

  private async startUniversalWebEngine(deviceId: string, mySeq: number): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.callbacks.onStatusChange?.({
        active: false,
        backend: 'idle',
        error: 'Este navegador o entorno no expone acceso a cámara (getUserMedia).',
        cameras: [],
      });
      return false;
    }

    try {
      // 1. LLAMADA INMEDIATA a `getUserMedia` (sin ningún `await` previo que rompa el gesto del clic)
      const streamPromise = this.requestCameraStreamImmediate(deviceId);
      // Iniciar carga de MediaPipe en paralelo sin bloquear la apertura de la cámara
      const landmarkerPromise = this.loadFaceLandmarker();

      let stream = await streamPromise;

      if (!this.running || this.sessionSeq !== mySeq) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }

      // Modo automático: si el dispositivo tiene una cámara más gran angular orientada al usuario,
      // cambiar a ella (mejor campo de visión = profundidad y posición más precisas).
      if (!deviceId) {
        stream = await this.upgradeToWidestCamera(stream);
        if (!this.running || this.sessionSeq !== mySeq) {
          stream.getTracks().forEach((t) => t.stop());
          return false;
        }
      }

      this.stream = stream;
      this.callbacks.onStreamChange?.(stream);

      const video = document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      video.muted = true;
      video.setAttribute('playsinline', 'true');
      video.srcObject = stream;
      this.videoEl = video;

      await new Promise<void>((resolve) => {
        if (video.readyState >= 1) {
          resolve();
          return;
        }
        const done = () => resolve();
        video.onloadedmetadata = done;
        setTimeout(done, 800);
      });
      await video.play().catch(() => {});

      if (!this.running || this.sessionSeq !== mySeq) {
        stream.getTracks().forEach((t) => t.stop());
        return false;
      }

      if (!this.fallbackCanvas && typeof document !== 'undefined') {
        this.fallbackCanvas = document.createElement('canvas');
        this.fallbackCanvas.width = 64;
        this.fallbackCanvas.height = 48;
        this.fallbackCtx = this.fallbackCanvas.getContext('2d', { willReadFrequently: true });
      }

      const cams = await this.listVideoCameras();
      this.callbacks.onStatusChange?.({
        active: true,
        backend: this.landmarker ? 'mediapipe-3d' : 'silhouette-fallback',
        error: null,
        cameras: cams,
      });

      // Cuando FaceLandmarker 3D termine de cargar en segundo plano (~250ms), activar su estado automáticamente
      void landmarkerPromise.then((lm) => {
        if (!this.running || this.sessionSeq !== mySeq || !lm) return;
        this.callbacks.onStatusChange?.({
          active: true,
          backend: 'mediapipe-3d',
          error: null,
          cameras: cams,
        });
      });

      let lastVideoTime = -1;
      const minIntervalMs = 26;
      const vAny = video as any;

      if (typeof vAny.requestVideoFrameCallback === 'function') {
        const onVideoFrame = () => {
          if (!this.running || this.sessionSeq !== mySeq || !this.videoEl) return;
          const v = this.videoEl;
          const nowMs = performance.now();
          if (
            v.readyState >= 2 &&
            !this.usingNativeMac &&
            nowMs - this.lastProcessMs >= minIntervalMs
          ) {
            this.lastProcessMs = nowMs;
            this.processVideoFrame(v, nowMs);
          }
          if (this.running && this.sessionSeq === mySeq && this.videoEl) {
            this.rvfcId = (this.videoEl as any).requestVideoFrameCallback(onVideoFrame);
          }
        };
        this.rvfcId = vAny.requestVideoFrameCallback(onVideoFrame);
      } else {
        const loop = () => {
          if (!this.running || this.sessionSeq !== mySeq || !this.videoEl) return;
          const v = this.videoEl;
          const nowMs = performance.now();
          if (
            v.readyState >= 2 &&
            v.currentTime !== lastVideoTime &&
            nowMs - this.lastProcessMs >= minIntervalMs
          ) {
            lastVideoTime = v.currentTime;
            this.lastProcessMs = nowMs;
            if (!this.usingNativeMac) {
              this.processVideoFrame(v, nowMs);
            }
          }
          this.rafId = requestAnimationFrame(loop);
        };
        this.rafId = requestAnimationFrame(loop);
      }
      return true;
    } catch (err: any) {
      const msg =
        err?.name === 'NotAllowedError' || err?.name === 'SecurityError'
          ? 'Permiso de cámara bloqueado en el navegador. Haz clic en el ícono de cámara/candado en la barra de direcciones para permitirla.'
          : err?.name === 'NotFoundError'
          ? 'No se detectó ninguna cámara disponible en este dispositivo.'
          : err?.name === 'NotReadableError'
          ? 'La cámara está ocupada por otra aplicación. Ciérrala y vuelve a pulsar Reintentar.'
          : `No se pudo abrir la cámara (${err?.name || 'Error'}).`;
      this.callbacks.onStreamChange?.(null);
      this.callbacks.onStatusChange?.({
        active: false,
        backend: 'idle',
        error: msg,
        cameras: [],
      });
      return false;
    }
  }

  private processVideoFrame(video: HTMLVideoElement, nowMs: number): void {
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    const focalPx = Math.max(vw, vh) / (2.0 * Math.tan(29.0 * DEG_TO_RAD));

    if (this.landmarker) {
      try {
        const res = this.landmarker.detectForVideo(video, nowMs);
        if (res.faceLandmarks && res.faceLandmarks.length > 0) {
          const lm = res.faceLandmarks[0];

          const rawEyeA = lm[468] || {
            x: (lm[33].x + lm[133].x) * 0.5,
            y: (lm[33].y + lm[133].y) * 0.5,
            z: (lm[33].z + lm[133].z) * 0.5,
          };
          const rawEyeB = lm[473] || {
            x: (lm[362].x + lm[263].x) * 0.5,
            y: (lm[362].y + lm[263].y) * 0.5,
            z: (lm[362].z + lm[263].z) * 0.5,
          };

          const ax = rawEyeA.x * vw;
          const ay = rawEyeA.y * vh;
          const bx = rawEyeB.x * vw;
          const by = rawEyeB.y * vh;

          const eyeL = ax <= bx ? { x: ax, y: vh - ay } : { x: bx, y: vh - by };
          const eyeR = ax <= bx ? { x: bx, y: vh - by } : { x: ax, y: vh - ay };

          const nosePt = lm[1] || lm[4];
          const nose = { x: nosePt.x * vw, y: vh - nosePt.y * vh };

          const lipIndices = [13, 14, 78, 308];
          let lipX = 0;
          let lipY = 0;
          for (const idx of lipIndices) {
            lipX += (lm[idx]?.x ?? 0.5) * vw;
            lipY += vh - (lm[idx]?.y ?? 0.65) * vh;
          }
          const mouth = { x: lipX / lipIndices.length, y: lipY / lipIndices.length };

          const acrossX = eyeR.x - eyeL.x;
          const acrossY = eyeR.y - eyeL.y;
          const separationPx = Math.hypot(acrossX, acrossY);

          if (separationPx > 4) {
            const rollAnat = Math.atan2(acrossY, acrossX) * RAD_TO_DEG;
            const midX = (eyeL.x + eyeR.x) * 0.5;
            const midY = (eyeL.y + eyeR.y) * 0.5;
            const unitAcrossX = acrossX / separationPx;
            const unitAcrossY = acrossY / separationPx;
            const unitDownX = unitAcrossY;
            const unitDownY = -unitAcrossX;

            const along = (nose.x - midX) * unitAcrossX + (nose.y - midY) * unitAcrossY;
            const yawAnat = -Math.asin(clamp(along / (separationPx * 0.5), -1, 1)) * RAD_TO_DEG;

            const downMouth = (mouth.x - midX) * unitDownX + (mouth.y - midY) * unitDownY;
            const downNose = (nose.x - midX) * unitDownX + (nose.y - midY) * unitDownY;
            const noseFrac = clamp(downNose / Math.max(4, downMouth), 0.18, 0.92);
            const ratio = Math.abs(downMouth) / separationPx;
            if (
              Math.abs(yawAnat) < 8 &&
              Math.abs(rollAnat) < 8 &&
              this.aspectCalibCount < 45 &&
              ratio > 0.85 &&
              ratio < 1.48
            ) {
              this.restFaceAspect = this.restFaceAspect * 0.92 + ratio * 0.08;
              this.restNoseFrac = this.restNoseFrac * 0.92 + noseFrac * 0.08;
              this.aspectCalibCount++;
            }
            const pitchAnat = clamp((this.restNoseFrac - noseFrac) * 115, -42, 42);

            const yawCos = Math.max(0.55, Math.cos(yawAnat * DEG_TO_RAD * 0.65));
            const trueIpdPx = separationPx / yawCos;
            let zMeters = clamp((0.063 * focalPx) / trueIpdPx, 0.2, 2.8);

            let pitchDeg = pitchAnat;
            let yawDeg = yawAnat;
            let rollDeg = -rollAnat;

            const matData = res.facialTransformationMatrixes?.[0]?.data;
            if (matData && matData.length === 16) {
              const tzCm = Math.abs(matData[14]);
              if (Number.isFinite(tzCm) && tzCm > 12 && tzCm < 320) {
                const zMatM = tzCm * 0.01;
                zMeters = zMatM * 0.62 + zMeters * 0.38;
              }
              const r02 = matData[8];
              const r12 = matData[9];
              const r22 = matData[10];
              const r00 = matData[0];
              const r01 = matData[1];
              const yawMat = -Math.atan2(r02, r22) * RAD_TO_DEG;
              const pitchMat = Math.asin(clamp(r12, -1, 1)) * RAD_TO_DEG;
              const rollMat = -Math.atan2(r01, r00) * RAD_TO_DEG;
              if (Number.isFinite(yawMat) && Number.isFinite(pitchMat) && Number.isFinite(rollMat)) {
                yawDeg = yawMat * 0.62 + yawAnat * 0.38;
                pitchDeg = pitchMat * 0.58 + pitchAnat * 0.42;
                rollDeg = rollMat * 0.55 + -rollAnat * 0.45;
              }
            }

            const eyeScreenY = vh - midY;
            const xMeters = -((midX - vw * 0.5) / focalPx) * zMeters;
            const yMeters = -((eyeScreenY - vh * 0.5) / focalPx) * zMeters;
            const normImgX = clamp(1.0 - midX / vw, 0.05, 0.95);
            const normImgY = clamp(eyeScreenY / vh, 0.05, 0.95);

            this.fillMeshMaskFromLandmarks(lm, vw, vh, normImgX, normImgY, zMeters, pitchDeg, yawDeg, rollDeg);

            this.ingestRawMeasurement({
              found: true,
              personOnly: false,
              backend: 'mediapipe-3d',
              quality: 0.96,
              xM: xMeters,
              yM: yMeters,
              zM: zMeters,
              normImgX, // espejado para coincidir con vista espejo
              normImgY,
              pitchDeg,
              yawDeg,
              rollDeg,
            });
            return;
          }
        }
      } catch {
        /* continuar al respaldo de silueta */
      }
    }

    const fallback = this.detectPersonSilhouette(video, vw, vh, focalPx);
    if (fallback) {
      this.ingestRawMeasurement(fallback);
    } else {
      this.ingestRawMeasurement({
        found: false,
        personOnly: false,
        backend: this.landmarker ? 'mediapipe-3d' : 'silhouette-fallback',
        quality: 0,
        xM: this.lastFrame.xM,
        yM: this.lastFrame.yM,
        zM: this.lastFrame.zM,
        normImgX: this.lastFrame.normImgX,
        normImgY: this.lastFrame.normImgY,
        pitchDeg: 0,
        yawDeg: 0,
        rollDeg: 0,
      });
    }
  }

  private detectPersonSilhouette(
    video: HTMLVideoElement,
    vw: number,
    vh: number,
    focalPx: number
  ): {
    found: boolean;
    personOnly: boolean;
    backend: SpatialVisionBackend;
    quality: number;
    xM: number;
    yM: number;
    zM: number;
    normImgX: number;
    normImgY: number;
    pitchDeg: number;
    yawDeg: number;
    rollDeg: number;
  } | null {
    if (!this.fallbackCtx || !this.fallbackCanvas) return null;
    const cw = 64;
    const ch = 48;
    try {
      this.fallbackCtx.drawImage(video, 0, 0, cw, ch);
      const img = this.fallbackCtx.getImageData(0, 0, cw, ch).data;
      if (!this.prevLumaFrame || this.prevLumaFrame.length !== cw * ch) {
        this.prevLumaFrame = new Float32Array(cw * ch);
      }

      let weightSum = 0;
      let wx = 0;
      let wy = 0;
      let motionEnergy = 0;

      for (let y = 2; y < ch - 2; y++) {
        for (let x = 2; x < cw - 2; x++) {
          const i = y * cw + x;
          const p = i * 4;
          const r = img[p];
          const g = img[p + 1];
          const b = img[p + 2];
          const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

          const diff = Math.abs(luma - this.prevLumaFrame[i]);
          this.prevLumaFrame[i] = this.prevLumaFrame[i] * 0.72 + luma * 0.28;

          const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
          const skinLike =
            r > 55 && g > 35 && r > g && r > b && cr >= 131 && cr <= 178 && cb >= 76 && cb <= 130
              ? 0.65
              : 0;

          const centerBias = 1.0 - 0.35 * Math.hypot((x / cw - 0.5) * 1.4, (y / ch - 0.45) * 1.4);
          const w = (diff > 0.028 ? diff * 3.8 : 0) + skinLike * Math.max(0.25, centerBias);
          if (w > 0.18) {
            weightSum += w;
            wx += (x / cw) * w;
            wy += (y / ch) * w;
            if (diff > 0.028) motionEnergy += diff;
          }
        }
      }

      if (weightSum < 14) {
        this.lastCentroid.confidence *= 0.88;
        if (this.lastCentroid.confidence < 0.25) return null;
      } else {
        const cxNorm = wx / weightSum;
        const cyNorm = wy / weightSum;
        let varSum = 0;
        for (let y = 4; y < ch - 4; y += 2) {
          for (let x = 4; x < cw - 4; x += 2) {
            const p = (y * cw + x) * 4;
            const r = img[p];
            const g = img[p + 1];
            const b = img[p + 2];
            const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
            if (r > 55 && cr >= 131 && cr <= 178) {
              varSum += Math.hypot(x / cw - cxNorm, y / ch - cyNorm);
            }
          }
        }
        const spread = clamp(varSum / 160, 0.09, 0.48);
        this.lastCentroid = {
          x: this.lastCentroid.x * 0.55 + cxNorm * 0.45,
          y: this.lastCentroid.y * 0.55 + cyNorm * 0.45,
          spread: this.lastCentroid.spread * 0.7 + spread * 0.3,
          confidence: clamp(
            0.45 + Math.min(0.45, motionEnergy * 0.08 + weightSum * 0.003),
            0.35,
            0.85
          ),
        };
      }

      const zMeters = clamp(0.18 / Math.max(0.08, this.lastCentroid.spread), 0.38, 2.5);
      const pxX = this.lastCentroid.x * vw;
      const pxY = this.lastCentroid.y * vh;
      const xMeters = -((pxX - vw * 0.5) / focalPx) * zMeters;
      const yMeters = -((pxY - vh * 0.5) / focalPx) * zMeters;

      return {
        found: true,
        personOnly: true,
        backend: 'silhouette-fallback',
        quality: this.lastCentroid.confidence,
        xM: xMeters,
        yM: yMeters,
        zM: zMeters,
        normImgX: clamp(1.0 - this.lastCentroid.x, 0.05, 0.95),
        normImgY: clamp(this.lastCentroid.y, 0.05, 0.95),
        pitchDeg: 0,
        yawDeg: 0,
        rollDeg: 0,
      };
    } catch {
      return null;
    }
  }

  private fillMeshMaskFromLandmarks(
    lm: { x: number; y: number; z?: number }[],
    vw: number,
    vh: number,
    fallbackCenterX: number,
    fallbackCenterY: number,
    zMeters: number,
    pitchDeg: number,
    yawDeg: number,
    rollDeg: number
  ): void {
    const m = this.maskBuffer;
    m.videoWidth = vw;
    m.videoHeight = vh;
    m.hasMesh = true;

    const copyIndices = (indices: number[], out: Float32Array) => {
      for (let i = 0; i < indices.length; i++) {
        const pt = lm[indices[i]];
        out[i * 2] = pt ? clamp(1.0 - pt.x, 0.0, 1.0) : fallbackCenterX;
        out[i * 2 + 1] = pt ? clamp(pt.y, 0.0, 1.0) : fallbackCenterY;
      }
    };

    copyIndices(FACE_OVAL_IDX, m.oval);
    copyIndices(LEFT_EYE_IDX, m.leftEye);
    copyIndices(RIGHT_EYE_IDX, m.rightEye);
    copyIndices(LEFT_BROW_IDX, m.leftBrow);
    copyIndices(RIGHT_BROW_IDX, m.rightBrow);
    copyIndices(NOSE_IDX, m.nose);
    copyIndices(MOUTH_IDX, m.mouth);
    copyIndices(ANCHOR_IDX, m.anchors);

    const irisL = lm[468];
    const irisR = lm[473];
    m.irises[0] = irisL ? clamp(1.0 - irisL.x, 0, 1) : (m.leftEye[0] + m.leftEye[8]) * 0.5;
    m.irises[1] = irisL ? clamp(irisL.y, 0, 1) : (m.leftEye[1] + m.leftEye[9]) * 0.5;
    m.irises[2] = irisR ? clamp(1.0 - irisR.x, 0, 1) : (m.rightEye[0] + m.rightEye[8]) * 0.5;
    m.irises[3] = irisR ? clamp(irisR.y, 0, 1) : (m.rightEye[1] + m.rightEye[9]) * 0.5;

    let minX = 1;
    let maxX = 0;
    let minY = 1;
    let maxY = 0;
    for (let i = 0; i < m.oval.length; i += 2) {
      const ox = m.oval[i];
      const oy = m.oval[i + 1];
      if (ox < minX) minX = ox;
      if (ox > maxX) maxX = ox;
      if (oy < minY) minY = oy;
      if (oy > maxY) maxY = oy;
    }
    m.centerX = (minX + maxX) * 0.5;
    m.centerY = (minY + maxY) * 0.5;
    m.boxHalfW = Math.max(0.05, (maxX - minX) * 0.5);
    m.boxHalfH = Math.max(0.07, (maxY - minY) * 0.5);
    m.distanceCm = Math.round(zMeters * 100);
    m.pitchDeg = pitchDeg;
    m.yawDeg = yawDeg;
    m.rollDeg = rollDeg;
  }

  private ingestRawMeasurement(raw: {
    found: boolean;
    personOnly: boolean;
    backend: SpatialVisionBackend;
    quality: number;
    xM: number;
    yM: number;
    zM: number;
    normImgX: number;
    normImgY: number;
    pitchDeg: number;
    yawDeg: number;
    rollDeg: number;
  }): void {
    const nowSec = performance.now() * 0.001;
    const isPresent = this.presenceGate.update(raw.found && raw.quality > 0.12);

    if (!isPresent) {
      const idleFrame: SpatialCameraFrame = {
        ...this.lastFrame,
        found: false,
        quality: 0,
        timestamp: nowSec,
      };
      this.lastFrame = idleFrame;
      this.maskBuffer.found = false;
      this.maskBuffer.hasMesh = false;
      this.maskBuffer.quality = 0;
      this.maskBuffer.timestamp = nowSec;
      this.callbacks.onFrame(idleFrame);
      this.callbacks.onMask?.(this.maskBuffer);
      return;
    }

    const xM = clamp(this.filterX.filter(raw.xM, nowSec), -1.4, 1.4);
    const yM = clamp(this.filterY.filter(raw.yM, nowSec), -1.1, 1.1);
    const zM = clamp(this.filterZ.filter(raw.zM, nowSec), 0.22, 2.8);
    const pitchDeg = clamp(this.filterPitch.filter(raw.pitchDeg, nowSec), -50, 50);
    const yawDeg = clamp(this.filterYaw.filter(raw.yawDeg, nowSec), -65, 65);
    const rollDeg = clamp(this.filterRoll.filter(raw.rollDeg, nowSec), -45, 45);

    if (!this.neutral.hasAutoNeutral) {
      this.neutral.autoSamples++;
      const w = 1 / this.neutral.autoSamples;
      this.neutral.xM = this.neutral.xM * (1 - w) + xM * w;
      this.neutral.yM = this.neutral.yM * (1 - w) + yM * w;
      this.neutral.zM = this.neutral.zM * (1 - w) + zM * w;
      this.neutral.pitchDeg = this.neutral.pitchDeg * (1 - w) + pitchDeg * w;
      this.neutral.yawDeg = this.neutral.yawDeg * (1 - w) + yawDeg * w;
      this.neutral.rollDeg = this.neutral.rollDeg * (1 - w) + rollDeg * w;
      if (this.neutral.autoSamples >= 16) {
        this.neutral.hasAutoNeutral = true;
      }
    }

    const viewAngleYDeg = Math.atan2(xM, zM) * RAD_TO_DEG;
    const viewAngleXDeg = Math.atan2(yM, zM) * RAD_TO_DEG;

    const frame: SpatialCameraFrame = {
      found: true,
      personOnly: raw.personOnly,
      backend: raw.backend,
      quality: raw.quality,
      xM,
      yM,
      zM,
      normImgX: raw.normImgX,
      normImgY: raw.normImgY,
      viewAngleXDeg,
      viewAngleYDeg,
      pitchDeg,
      yawDeg,
      rollDeg,
      relXM: xM - this.neutral.xM * 0.55,
      relYM: yM - this.neutral.yM * 0.65,
      relZM: zM - this.neutral.zM,
      relPitchDeg: pitchDeg - this.neutral.pitchDeg * 0.5,
      relYawDeg: yawDeg - this.neutral.yawDeg * 0.4,
      relRollDeg: rollDeg - this.neutral.rollDeg * 0.4,
      timestamp: nowSec,
    };

    const m = this.maskBuffer;
    m.found = true;
    m.personOnly = raw.personOnly;
    m.quality = raw.quality;
    m.timestamp = nowSec;
    m.distanceCm = Math.round(zM * 100);
    m.pitchDeg = pitchDeg;
    m.yawDeg = yawDeg;
    m.rollDeg = rollDeg;
    if (raw.backend !== 'mediapipe-3d') {
      m.hasMesh = false;
      m.videoWidth = this.videoEl?.videoWidth || 480;
      m.videoHeight = this.videoEl?.videoHeight || 360;
      m.centerX = raw.normImgX;
      m.centerY = raw.normImgY;
      const spreadScale = clamp(0.55 / Math.max(0.28, zM), 0.12, 0.34);
      m.boxHalfW = spreadScale * 0.72;
      m.boxHalfH = spreadScale;
    }

    this.lastFrame = frame;
    this.callbacks.onFrame(frame);
    this.callbacks.onMask?.(m);
  }

  stop(): void {
    this.running = false;
    this.sessionSeq++;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.rvfcId && this.videoEl && typeof (this.videoEl as any).cancelVideoFrameCallback === 'function') {
      try {
        (this.videoEl as any).cancelVideoFrameCallback(this.rvfcId);
      } catch {
        /* ignore */
      }
      this.rvfcId = 0;
    }
    this.maskBuffer.found = false;
    this.maskBuffer.hasMesh = false;
    this.callbacks.onMask?.(this.maskBuffer);
    if (this.nativeUnsubscribe) {
      this.nativeUnsubscribe();
      this.nativeUnsubscribe = null;
    }
    if (this.usingNativeMac) {
      this.usingNativeMac = false;
      const electronApi = typeof window !== 'undefined' ? (window as any).electronAPI : null;
      electronApi?.stopSpatialVision?.().catch(() => {});
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
      this.callbacks.onStreamChange?.(null);
    }
    if (this.videoEl) {
      this.videoEl.pause();
      this.videoEl.srcObject = null;
      this.videoEl = null;
    }
    this.prevLumaFrame = null;
  }

  dispose(): void {
    this.stop();
    if (this.landmarker) {
      try {
        this.landmarker.close();
      } catch {
        /* ignore */
      }
      this.landmarker = null;
    }
  }
}
