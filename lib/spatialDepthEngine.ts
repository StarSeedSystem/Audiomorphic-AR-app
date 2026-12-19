import { VisualizerParams } from '../types';
import { clamp, softLimit } from './oneEuroFilter';
import { SpatialVisionBackend } from './universalFace3DTracker';

export type GyroSpatialMode = 'off' | 'ui' | 'full3d' | 'camera';

export interface SpatialMotionState {
  mode: GyroSpatialMode;
  intensity: number;
  /** Rotación 3D del UI / Menú en grados (con saturación suave coherente) */
  uiRotateXDeg: number;
  uiRotateYDeg: number;
  uiRotateZDeg: number;
  uiTranslateXPx: number;
  uiTranslateYPx: number;
  /** Vector normalizado de iluminación cristalina (-1 a +1) */
  normX: number;
  normY: number;
  /** Ángulos 3D de escena para espiral y capas geométricas (radianes; 0 en 'off' o 'ui') */
  scenePitchRad: number;
  sceneYawRad: number;
  sceneRollRad: number;
  /** Posición off-axis del observador respecto a la pantalla (modo 'camera') */
  viewerOffsetX: number;
  viewerOffsetY: number;
  viewerDepthRatio: number;
  /** Telemetría en tiempo real de cámara 3D */
  cameraActive: boolean;
  cameraFound: boolean;
  cameraPersonOnly: boolean;
  cameraBackend: SpatialVisionBackend;
  cameraDistanceCm: number;
  cameraXM: number;
  cameraYM: number;
  cameraZM: number;
  cameraPitchDeg: number;
  cameraYawDeg: number;
  cameraRollDeg: number;
  cameraViewAngleXDeg: number;
  cameraViewAngleYDeg: number;
}

export const DEFAULT_SPATIAL_MOTION_STATE: SpatialMotionState = {
  mode: 'ui',
  intensity: 1.25,
  uiRotateXDeg: 0,
  uiRotateYDeg: 0,
  uiRotateZDeg: 0,
  uiTranslateXPx: 0,
  uiTranslateYPx: 0,
  normX: 0,
  normY: 0,
  scenePitchRad: 0,
  sceneYawRad: 0,
  sceneRollRad: 0,
  viewerOffsetX: 0,
  viewerOffsetY: 0,
  viewerDepthRatio: 1.0,
  cameraActive: false,
  cameraFound: false,
  cameraPersonOnly: false,
  cameraBackend: 'idle',
  cameraDistanceCm: 58,
  cameraXM: 0,
  cameraYM: 0,
  cameraZM: 0.58,
  cameraPitchDeg: 0,
  cameraYawDeg: 0,
  cameraRollDeg: 0,
  cameraViewAngleXDeg: 0,
  cameraViewAngleYDeg: 0,
};

export interface AdaptiveDepthProfile {
  active: boolean;
  isCameraOffAxis: boolean;
  viewportWidth: number;
  viewportHeight: number;
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  focalLengthPx: number;
  effectiveFocalPx: number;
  coneDepthPx: number;
  layerDepthSpanPx: number;
  bgParallaxPx: number;
  pivotX: number;
  pivotY: number;
  offAxisEyeXPx: number;
  offAxisEyeYPx: number;
  viewXNorm: number;
  viewYNorm: number;
  depthZoomFactor: number;
  helicalWaveFreq: number;
  helicalWaveAmpPx: number;
  // Matriz de rotación 3x3 precalculada para este frame
  r00: number;
  r01: number;
  r02: number;
  r10: number;
  r11: number;
  r12: number;
  r20: number;
  r21: number;
  r22: number;
}

function smoothstep01(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/**
 * Calcula la geometría de perspectiva y profundidad 3D adaptándose inteligentemente a TODOS los
 * ajustes actuales y automáticos (`autoPilot`, `autoRandomMode`, `autoPilotMode`, `k`, `iter`,
 * `zoom`, `distanceZoom`, `psi`, `z0_r`, `z0_i`, `autoViscosity`, `geometryData.regime`, `vrDepth`, audio),
 * anclando el plano `Z = 0` exactamente a los márgenes de la pantalla como entrada de portal 3D real.
 */
export function computeAdaptiveDepthProfile(
  p: VisualizerParams,
  sVol: number,
  sFreq: number,
  spatial: SpatialMotionState | undefined | null,
  width: number,
  height: number
): AdaptiveDepthProfile {
  const safeW = Math.max(240, width);
  const safeH = Math.max(240, height);
  const cx = safeW * 0.5;
  const cy = safeH * 0.5;
  const halfW = cx;
  const halfH = cy;
  const minDim = Math.min(safeW, safeH);

  if (!spatial || (spatial.mode !== 'full3d' && spatial.mode !== 'camera')) {
    return {
      active: false,
      isCameraOffAxis: false,
      viewportWidth: safeW,
      viewportHeight: safeH,
      cx,
      cy,
      halfW,
      halfH,
      focalLengthPx: minDim * 1.15,
      effectiveFocalPx: minDim * 1.15,
      coneDepthPx: 0,
      layerDepthSpanPx: 0,
      bgParallaxPx: 0,
      pivotX: cx,
      pivotY: cy,
      offAxisEyeXPx: 0,
      offAxisEyeYPx: 0,
      viewXNorm: 0,
      viewYNorm: 0,
      depthZoomFactor: 1,
      helicalWaveFreq: 1,
      helicalWaveAmpPx: 0,
      r00: 1,
      r01: 0,
      r02: 0,
      r10: 0,
      r11: 1,
      r12: 0,
      r20: 0,
      r21: 0,
      r22: 1,
    };
  }

  const isCamera = spatial.mode === 'camera';

  // 1. Análisis del estado matemático vivo de la espiral (soportando k > 1 expansivo y k < 1 contraído hacia el fondo)
  const rawK = p.k || 1.008;
  const kDeviation = Math.max(0.0008, Math.abs(rawK - 1.0));
  const safeIter = clamp(p.iter || 1200, 150, 5000);
  const safeZoom = p.zoom || 0.001;
  const safeDistZoom = p.distanceZoom || 1.0;
  const effectiveScale = Math.max(0.000038, safeZoom * safeDistZoom);

  // Cuántas octavas exponenciales abarca la espiral actualmente (`iter * |k - 1|`)
  const logExpansion = clamp(safeIter * kDeviation, 1.2, 16.0);
  const expansionNorm = clamp(logExpansion / 7.2, 0.55, 1.8);

  // Cuando el piloto automático viaja hacia el fondo (effectiveScale pequeño), profundizamos aún más el túnel
  const zoomRatio = clamp(effectiveScale / 0.00115, 0.12, 2.5);
  const angleZoomCompensation = clamp(1.0 / Math.pow(Math.max(0.35, zoomRatio), 0.22), 0.72, 1.28);
  const backgroundPlungeBoost = clamp(Math.pow(1.0 / Math.max(0.16, zoomRatio), 0.18), 0.92, 1.38);

  // Sensibilidad según el modo automático activo y el régimen armónico
  const randomMode = p.autoRandomMode || 'none';
  const pilotMode = p.autoPilotMode || 'harmonic';
  const regime = p.geometryData?.regime || 'primary';

  let autoDepthMultiplier = 1.0;
  let angleGain = 1.0;

  if (p.autoPilot) {
    if (randomMode === 'dj' || randomMode === 'rhythmic') {
      autoDepthMultiplier = 1.18 + sVol * 0.42;
      angleGain = 1.08 + sVol * 0.14;
    } else if (randomMode === 'sacred' || pilotMode === 'genesis') {
      autoDepthMultiplier = 1.28 + sVol * 0.24;
      angleGain = 1.04;
    } else if (randomMode === 'astral' || randomMode === 'rainbow') {
      autoDepthMultiplier = 1.24 + sFreq * 0.24;
      angleGain = 1.1;
    } else if (pilotMode === 'harmonic') {
      autoDepthMultiplier = 1.14 + sVol * 0.25;
    }

    if (regime === 'reciprocal') {
      autoDepthMultiplier *= 1.14;
    } else if (regime === 'void') {
      autoDepthMultiplier *= 0.88;
      angleGain *= 0.92;
    }
  }

  // Acople con vrDepth y viscosidad
  const vrDepthScale = clamp((p.vrDepth ?? 20) / 20, 0.65, 1.85);
  const viscosityCalm = 1.0 - clamp(p.autoViscosity ?? 0.8, 0, 1) * 0.1;

  // Acople con el desplazamiento complejo z0 (centro matemático de la espiral)
  const responsiveZoom = effectiveScale * minDim;
  const z0ShiftX = clamp((p.z0_r || 0) * responsiveZoom * 10, -safeW * 0.14, safeW * 0.14);
  const z0ShiftY = clamp(-(p.z0_i || 0) * responsiveZoom * 10, -safeH * 0.14, safeH * 0.14);
  const pivotX = cx + z0ShiftX;
  const pivotY = cy + z0ShiftY;

  const z0TiltPitch = clamp(-(p.z0_i || 0) * 0.045, -0.11, 0.11);
  const z0TiltYaw = clamp((p.z0_r || 0) * 0.045, -0.11, 0.11);

  // Dirección visual del observador respecto al marco de la pantalla:
  // viewXNorm > 0: espectador mirando desde la derecha -> ve interior izquierdo del portal,
  // y el fondo profundo sigue hacia +X mientras los márgenes Z = 0 permanecen anclados a pantalla.
  const viewXNorm = isCamera
    ? clamp(spatial.viewerOffsetX * 0.72 + spatial.normX * 0.36, -1.35, 1.35)
    : clamp(spatial.normX, -1.25, 1.25);
  const viewYNorm = isCamera
    ? clamp(spatial.viewerOffsetY * 0.72 + spatial.normY * 0.36, -1.35, 1.35)
    : clamp(spatial.normY, -1.25, 1.25);

  // Rotación orbital sutil solo en el interior profundo del túnel (0 en bordes Z=0)
  const maxOrbitalRad = 0.16;
  const pitch = softLimit(
    (viewYNorm * 0.14 * angleGain * angleZoomCompensation * viscosityCalm) + z0TiltPitch * 0.35,
    maxOrbitalRad
  );
  const yaw = softLimit(
    (-viewXNorm * 0.14 * angleGain * angleZoomCompensation * viscosityCalm) + z0TiltYaw * 0.35,
    maxOrbitalRad
  );
  const roll = softLimit(spatial.sceneRollRad * 0.36, 0.16);

  // Matriz de rotación 3D R = Rz(roll) * Ry(yaw) * Rx(pitch)
  const cxRot = Math.cos(pitch);
  const sxRot = Math.sin(pitch);
  const cyRot = Math.cos(yaw);
  const syRot = Math.sin(yaw);
  const czRot = Math.cos(roll);
  const szRot = Math.sin(roll);

  const r00 = czRot * cyRot;
  const r01 = czRot * syRot * sxRot - szRot * cxRot;
  const r02 = czRot * syRot * cxRot + szRot * sxRot;

  const r10 = szRot * cyRot;
  const r11 = szRot * syRot * sxRot + czRot * cxRot;
  const r12 = szRot * syRot * cxRot - czRot * sxRot;

  const r20 = -syRot;
  const r21 = cyRot * sxRot;
  const r22 = cyRot * cxRot;

  const focalLengthPx = minDim * 1.04;
  const intensityScale = clamp(spatial.intensity, 0.45, 1.85);

  const coneDepthPx =
    minDim * 0.86 * expansionNorm * backgroundPlungeBoost * autoDepthMultiplier * vrDepthScale * intensityScale;
  const layerDepthSpanPx =
    minDim * 0.88 * autoDepthMultiplier * vrDepthScale * intensityScale;
  const bgParallaxPx = minDim * 0.105 * intensityScale;

  const depthZoomFactor = isCamera
    ? clamp(1.0 / clamp(spatial.viewerDepthRatio, 0.66, 1.58), 0.72, 1.42)
    : 1.0;
  const effectiveFocalPx = focalLengthPx / depthZoomFactor;

  // Desplazamiento de ojo virtual Kooima acotado al marco del portal:
  // mantener |eyeX| <= 0.88*halfW y |eyeY| <= 0.88*halfH garantiza que todo el túnel profundo
  // receda dentro de los márgenes de la pantalla como una puerta/portal real desde cualquier ángulo.
  const eyeSpan =
    (isCamera ? 0.54 : 0.44) *
    minDim *
    intensityScale *
    angleZoomCompensation *
    Math.pow(autoDepthMultiplier, 0.45);
  const offAxisEyeXPx = clamp(viewXNorm * eyeSpan, -halfW * 0.88, halfW * 0.88);
  const offAxisEyeYPx = clamp(viewYNorm * eyeSpan, -halfH * 0.88, halfH * 0.88);

  // Ondulación helicoidal 3D acoplada al ángulo psi y modos de resonancia
  const activeResCount = (p.spiralResonanceModes?.length || 0) + (p.sacredGeometryEnabled ? 1 : 0);
  const helicalWaveFreq = 1.5 + Math.abs(Math.sin(p.psi || 2.399)) * 2.5;
  const helicalWaveAmpPx =
    coneDepthPx * (0.08 + Math.min(0.12, activeResCount * 0.022) + sVol * 0.07);

  return {
    active: true,
    isCameraOffAxis: isCamera,
    viewportWidth: safeW,
    viewportHeight: safeH,
    cx,
    cy,
    halfW,
    halfH,
    focalLengthPx,
    effectiveFocalPx,
    coneDepthPx,
    layerDepthSpanPx,
    bgParallaxPx,
    pivotX,
    pivotY,
    offAxisEyeXPx,
    offAxisEyeYPx,
    viewXNorm,
    viewYNorm,
    depthZoomFactor,
    helicalWaveFreq,
    helicalWaveAmpPx,
    r00,
    r01,
    r02,
    r10,
    r11,
    r12,
    r20,
    r21,
    r22,
  };
}

function computePortalTwistWeight(
  dx: number,
  dy: number,
  dz: number,
  profile: AdaptiveDepthProfile
): number {
  if (dz >= 0) return 0;
  const depthBehind = clamp(-dz / Math.max(120, profile.coneDepthPx), 0, 1.45);
  const wx = (profile.pivotX - profile.cx) + dx;
  const wy = (profile.pivotY - profile.cy) + dy;
  const marginDist = Math.max(
    Math.abs(wx) / Math.max(1, profile.halfW),
    Math.abs(wy) / Math.max(1, profile.halfH)
  );
  const marginLock = smoothstep01((marginDist - 0.76) / 0.24);
  return depthBehind * (1 - marginLock * 0.92);
}

/**
 * Proyecta un punto 3D local `(dx, dy, dz)` respecto al pivote armónico hacia coordenadas 2D
 * en pantalla mediante proyección de ventana portal off-axis (Kooima):
 * - En `dz = 0` (plano del cristal y márgenes de la pantalla), `scale === 1` y deriva === `0`.
 * - En `dz < 0` (interior profundo detrás del portal), converge hacia el ángulo del observador.
 */
export function project3DPoint(
  dx: number,
  dy: number,
  dz: number,
  profile: AdaptiveDepthProfile
): { x: number; y: number; scale: number; zRot: number } {
  const twistWeight = computePortalTwistWeight(dx, dy, dz, profile);

  let rx = dx;
  let ry = dy;
  let rz = dz;
  if (twistWeight > 1e-5) {
    const rotX = profile.r00 * dx + profile.r01 * dy + profile.r02 * dz;
    const rotY = profile.r10 * dx + profile.r11 * dy + profile.r12 * dz;
    const rotZ = profile.r20 * dx + profile.r21 * dy + profile.r22 * dz;
    rx = dx + (rotX - dx) * twistWeight;
    ry = dy + (rotY - dy) * twistWeight;
    const blendedZ = dz + (rotZ - dz) * twistWeight;
    rz = dz <= 0 ? Math.min(0, blendedZ) : blendedZ;
  }

  const wx = (profile.pivotX - profile.cx) + rx;
  const wy = (profile.pivotY - profile.cy) + ry;

  const F = profile.effectiveFocalPx;
  const denom = Math.max(F * 0.22, F - rz);
  const persp = F / denom;

  const screenX = profile.cx + profile.offAxisEyeXPx + (wx - profile.offAxisEyeXPx) * persp;
  const screenY = profile.cy + profile.offAxisEyeYPx + (wy - profile.offAxisEyeYPx) * persp;

  return {
    x: screenX,
    y: screenY,
    scale: persp,
    zRot: rz,
  };
}

/**
 * Ejecuta cualquier función de dibujo 2D de Geometría Sagrada sobre un plano 3D real dentro del
 * frustum del portal a profundidad `planeZ`, aplicando escorzo elíptico exacto y anclaje en `Z = 0`.
 */
export function drawOn3DPlane(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  planeZ: number,
  profile: AdaptiveDepthProfile,
  drawLocalAtOrigin: (perspScale: number) => void
): void {
  if (!profile.active) {
    ctx.save();
    ctx.translate(anchorX, anchorY);
    drawLocalAtOrigin(1.0);
    ctx.restore();
    return;
  }

  const dx = anchorX - profile.pivotX;
  const dy = anchorY - profile.pivotY;
  const clampedZ = Math.min(0, planeZ);
  const centerProj = project3DPoint(dx, dy, clampedZ, profile);
  const w = computePortalTwistWeight(dx, dy, clampedZ, profile);

  const drxDu = (1 - w) + w * profile.r00;
  const drxDv = w * profile.r01;
  const dryDu = w * profile.r10;
  const dryDv = (1 - w) + w * profile.r11;
  const drzDu = w * profile.r20;
  const drzDv = w * profile.r21;

  let rx = dx;
  let ry = dy;
  if (w > 1e-5) {
    const rotX = profile.r00 * dx + profile.r01 * dy + profile.r02 * clampedZ;
    const rotY = profile.r10 * dx + profile.r11 * dy + profile.r12 * clampedZ;
    rx = dx + (rotX - dx) * w;
    ry = dy + (rotY - dy) * w;
  }
  const wx = (profile.pivotX - profile.cx) + rx;
  const wy = (profile.pivotY - profile.cy) + ry;

  const F = profile.effectiveFocalPx;
  const denom = Math.max(F * 0.22, F - centerProj.zRot);
  const s = centerProj.scale;
  const invDenom = 1.0 / denom;

  const qx = (wx - profile.offAxisEyeXPx) * invDenom;
  const qy = (wy - profile.offAxisEyeYPx) * invDenom;

  const m11 = s * (drxDu + qx * drzDu);
  const m21 = s * (dryDu + qy * drzDu);
  const m12 = s * (drxDv + qx * drzDv);
  const m22 = s * (dryDv + qy * drzDv);

  if (!Number.isFinite(m11) || !Number.isFinite(m22) || !Number.isFinite(centerProj.x) || !Number.isFinite(centerProj.y)) {
    return;
  }

  ctx.save();
  ctx.transform(m11, m21, m12, m22, centerProj.x, centerProj.y);
  drawLocalAtOrigin(clamp(s, 0.35, 2.4));
  ctx.restore();
}
