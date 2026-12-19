import React, { useEffect, useRef, type MutableRefObject } from 'react';
import {
  FaceMaskSnapshot,
  createEmptyFaceMaskSnapshot,
} from '../lib/universalFace3DTracker';

interface FaceMaskPreviewProps {
  stream: MediaStream | null;
  faceMaskRef?: MutableRefObject<FaceMaskSnapshot>;
  cameraError?: string | null;
  onRetryCamera?: () => Promise<boolean> | void;
  compact?: boolean;
  aspectClass?: string;
}

function lerpFloatArray(
  src: Float32Array,
  dst: Float32Array,
  alpha: number,
  snap: boolean
): void {
  const len = Math.min(src.length, dst.length);
  if (snap) {
    for (let i = 0; i < len; i++) dst[i] = src[i];
    return;
  }
  for (let i = 0; i < len; i++) {
    dst[i] += (src[i] - dst[i]) * alpha;
  }
}

export const FaceMaskPreview: React.FC<FaceMaskPreviewProps> = ({
  stream,
  faceMaskRef,
  cameraError = null,
  onRetryCamera,
  compact = false,
  aspectClass = 'aspect-[16/10]',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskRefProp = useRef(faceMaskRef);
  maskRefProp.current = faceMaskRef;

  const smoothBufRef = useRef<FaceMaskSnapshot>(createEmptyFaceMaskSnapshot());
  const smoothPresenceRef = useRef(0);
  const hadPoseRef = useRef(false);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (stream) {
      if (vid.srcObject !== stream) {
        vid.srcObject = stream;
      }
      void vid.play().catch(() => {});
    } else if (vid.srcObject) {
      vid.srcObject = null;
    }
  }, [stream]);

  useEffect(() => {
    if (!stream) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let prevMs = performance.now();

    const drawSmoothContour = (
      pts: Float32Array,
      closed: boolean,
      mapX: (nx: number) => number,
      mapY: (ny: number) => number
    ) => {
      const count = pts.length >> 1;
      if (count < 2) return;
      ctx.beginPath();
      if (closed && count >= 3) {
        const lastX = mapX(pts[(count - 1) * 2]);
        const lastY = mapY(pts[(count - 1) * 2 + 1]);
        const firstX = mapX(pts[0]);
        const firstY = mapY(pts[1]);
        ctx.moveTo((lastX + firstX) * 0.5, (lastY + firstY) * 0.5);
        for (let i = 0; i < count; i++) {
          const nextIdx = (i + 1) % count;
          const x = mapX(pts[i * 2]);
          const y = mapY(pts[i * 2 + 1]);
          const nx = mapX(pts[nextIdx * 2]);
          const ny = mapY(pts[nextIdx * 2 + 1]);
          ctx.quadraticCurveTo(x, y, (x + nx) * 0.5, (y + ny) * 0.5);
        }
        ctx.closePath();
      } else {
        ctx.moveTo(mapX(pts[0]), mapY(pts[1]));
        for (let i = 1; i < count - 1; i++) {
          const x = mapX(pts[i * 2]);
          const y = mapY(pts[i * 2 + 1]);
          const nx = mapX(pts[(i + 1) * 2]);
          const ny = mapY(pts[(i + 1) * 2 + 1]);
          ctx.quadraticCurveTo(x, y, (x + nx) * 0.5, (y + ny) * 0.5);
        }
        ctx.lineTo(mapX(pts[(count - 1) * 2]), mapY(pts[(count - 1) * 2 + 1]));
      }
    };

    const renderLoop = (nowMs: number) => {
      const dtSec = Math.min(0.05, Math.max(1 / 240, (nowMs - prevMs) * 0.001));
      prevMs = nowMs;

      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (cw <= 0 || ch <= 0) {
        rafId = requestAnimationFrame(renderLoop);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(cw * dpr);
      const targetH = Math.round(ch * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      const src = maskRefProp.current?.current;
      const sm = smoothBufRef.current;

      const targetPresence = src?.found ? 1 : 0;
      const presRate = src?.found ? 14 : 7;
      smoothPresenceRef.current +=
        (targetPresence - smoothPresenceRef.current) * (1 - Math.exp(-presRate * dtSec));
      const presence = smoothPresenceRef.current;

      if (src && src.found) {
        const snap = !hadPoseRef.current;
        hadPoseRef.current = true;
        const alpha = 1 - Math.exp(-24 * dtSec);

        sm.found = true;
        sm.hasMesh = src.hasMesh;
        sm.personOnly = src.personOnly;
        sm.videoWidth = src.videoWidth;
        sm.videoHeight = src.videoHeight;

        if (snap) {
          sm.centerX = src.centerX;
          sm.centerY = src.centerY;
          sm.boxHalfW = src.boxHalfW;
          sm.boxHalfH = src.boxHalfH;
          sm.yawDeg = src.yawDeg;
          sm.pitchDeg = src.pitchDeg;
          sm.rollDeg = src.rollDeg;
        } else {
          sm.centerX += (src.centerX - sm.centerX) * alpha;
          sm.centerY += (src.centerY - sm.centerY) * alpha;
          sm.boxHalfW += (src.boxHalfW - sm.boxHalfW) * alpha;
          sm.boxHalfH += (src.boxHalfH - sm.boxHalfH) * alpha;
          sm.yawDeg += (src.yawDeg - sm.yawDeg) * alpha;
          sm.pitchDeg += (src.pitchDeg - sm.pitchDeg) * alpha;
          sm.rollDeg += (src.rollDeg - sm.rollDeg) * alpha;
        }

        if (src.hasMesh) {
          lerpFloatArray(src.oval, sm.oval, alpha, snap);
          lerpFloatArray(src.leftEye, sm.leftEye, alpha, snap);
          lerpFloatArray(src.rightEye, sm.rightEye, alpha, snap);
          lerpFloatArray(src.leftBrow, sm.leftBrow, alpha, snap);
          lerpFloatArray(src.rightBrow, sm.rightBrow, alpha, snap);
          lerpFloatArray(src.nose, sm.nose, alpha, snap);
          lerpFloatArray(src.mouth, sm.mouth, alpha, snap);
          lerpFloatArray(src.irises, sm.irises, alpha, snap);
          lerpFloatArray(src.anchors, sm.anchors, alpha, snap);
        }
      } else if (presence < 0.04) {
        hadPoseRef.current = false;
      }

      const vid = videoRef.current;
      const vw = Math.max(1, vid?.videoWidth || sm.videoWidth || 480);
      const vh = Math.max(1, vid?.videoHeight || sm.videoHeight || 360);
      const covScale = Math.max(cw / vw, ch / vh);
      const offsetX = (cw - vw * covScale) * 0.5;
      const offsetY = (ch - vh * covScale) * 0.5;
      const mapX = (nx: number) => offsetX + nx * vw * covScale;
      const mapY = (ny: number) => offsetY + ny * vh * covScale;

      if (presence > 0.03) {
        const cxPx = mapX(sm.centerX);
        const cyPx = mapY(sm.centerY);
        const hwPx = Math.max(18, sm.boxHalfW * vw * covScale * 1.14);
        const hhPx = Math.max(24, sm.boxHalfH * vh * covScale * 1.1);
        const bracketLen = clampSize(Math.min(hwPx, hhPx) * 0.28, 6, compact ? 11 : 16);

        ctx.save();

        // Esquinas de encuadre biométrico limpias
        ctx.strokeStyle = `rgba(110, 231, 183, ${(0.58 * presence).toFixed(3)})`;
        ctx.lineWidth = compact ? 1.25 : 1.5;
        ctx.beginPath();
        // Top-left
        ctx.moveTo(cxPx - hwPx, cyPx - hhPx + bracketLen);
        ctx.lineTo(cxPx - hwPx, cyPx - hhPx);
        ctx.lineTo(cxPx - hwPx + bracketLen, cyPx - hhPx);
        // Top-right
        ctx.moveTo(cxPx + hwPx - bracketLen, cyPx - hhPx);
        ctx.lineTo(cxPx + hwPx, cyPx - hhPx);
        ctx.lineTo(cxPx + hwPx, cyPx - hhPx + bracketLen);
        // Bottom-right
        ctx.moveTo(cxPx + hwPx, cyPx + hhPx - bracketLen);
        ctx.lineTo(cxPx + hwPx, cyPx + hhPx);
        ctx.lineTo(cxPx + hwPx - bracketLen, cyPx + hhPx);
        // Bottom-left
        ctx.moveTo(cxPx - hwPx + bracketLen, cyPx + hhPx);
        ctx.lineTo(cxPx - hwPx, cyPx + hhPx);
        ctx.lineTo(cxPx - hwPx, cyPx + hhPx - bracketLen);
        ctx.stroke();

        if (sm.hasMesh) {
          // 1. Contorno facial suave con relleno translúcido holográfico
          drawSmoothContour(sm.oval, true, mapX, mapY);
          ctx.fillStyle = `rgba(34, 211, 238, ${(0.08 * presence).toFixed(3)})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(103, 232, 249, ${(0.72 * presence).toFixed(3)})`;
          ctx.lineWidth = compact ? 1.2 : 1.45;
          ctx.stroke();

          // 2. Red geométrica sutil (frente, pómulos, punta nasal, mentón)
          const a = sm.anchors; // 0:frente, 1:menton, 2:pomulo L, 3:pomulo R, 4:nariz, 5:entrecejo
          ctx.strokeStyle = `rgba(52, 211, 153, ${(0.24 * presence).toFixed(3)})`;
          ctx.lineWidth = compact ? 0.7 : 0.85;
          ctx.beginPath();
          const fx = mapX(a[0]), fy = mapY(a[1]);
          const chX = mapX(a[2]), chY = mapY(a[3]);
          const cLX = mapX(a[4]), cLY = mapY(a[5]);
          const cRX = mapX(a[6]), cRY = mapY(a[7]);
          const nX = mapX(a[8]), nY = mapY(a[9]);
          const glX = mapX(a[10]), glY = mapY(a[11]);

          ctx.moveTo(fx, fy); ctx.lineTo(glX, glY); ctx.lineTo(nX, nY); ctx.lineTo(chX, chY);
          ctx.moveTo(cLX, cLY); ctx.lineTo(nX, nY); ctx.lineTo(cRX, cRY);
          ctx.moveTo(cLX, cLY); ctx.lineTo(glX, glY); ctx.lineTo(cRX, cRY);
          ctx.moveTo(cLX, cLY); ctx.lineTo(chX, chY); ctx.lineTo(cRX, cRY);
          ctx.stroke();

          // 3. Cejas, ojos y boca
          ctx.strokeStyle = `rgba(167, 243, 208, ${(0.68 * presence).toFixed(3)})`;
          ctx.lineWidth = compact ? 1.05 : 1.25;
          drawSmoothContour(sm.leftBrow, false, mapX, mapY);
          ctx.stroke();
          drawSmoothContour(sm.rightBrow, false, mapX, mapY);
          ctx.stroke();

          ctx.strokeStyle = `rgba(110, 231, 183, ${(0.82 * presence).toFixed(3)})`;
          ctx.lineWidth = compact ? 1.05 : 1.3;
          drawSmoothContour(sm.leftEye, true, mapX, mapY);
          ctx.stroke();
          drawSmoothContour(sm.rightEye, true, mapX, mapY);
          ctx.stroke();

          // Puente nasal y alas
          ctx.strokeStyle = `rgba(165, 243, 252, ${(0.64 * presence).toFixed(3)})`;
          ctx.lineWidth = compact ? 0.95 : 1.15;
          ctx.beginPath();
          ctx.moveTo(mapX(sm.nose[0]), mapY(sm.nose[1]));
          ctx.lineTo(mapX(sm.nose[2]), mapY(sm.nose[3]));
          ctx.lineTo(mapX(sm.nose[4]), mapY(sm.nose[5]));
          ctx.lineTo(mapX(sm.nose[6]), mapY(sm.nose[7]));
          ctx.moveTo(mapX(sm.nose[8]), mapY(sm.nose[9]));
          ctx.lineTo(mapX(sm.nose[6]), mapY(sm.nose[7]));
          ctx.lineTo(mapX(sm.nose[10]), mapY(sm.nose[11]));
          ctx.stroke();

          // Labios
          ctx.strokeStyle = `rgba(103, 232, 249, ${(0.68 * presence).toFixed(3)})`;
          drawSmoothContour(sm.mouth, true, mapX, mapY);
          ctx.stroke();

          // Puntos focales de iris + vector normal 3D de orientación facial
          const irisR = compact ? 1.8 : 2.4;
          ctx.fillStyle = `rgba(167, 243, 208, ${(0.95 * presence).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(mapX(sm.irises[0]), mapY(sm.irises[1]), irisR, 0, Math.PI * 2);
          ctx.arc(mapX(sm.irises[2]), mapY(sm.irises[3]), irisR, 0, Math.PI * 2);
          ctx.fill();

          const axisScale = compact ? 11 : 16;
          const vecX = nX - Math.sin((sm.yawDeg * Math.PI) / 180) * axisScale * 1.4;
          const vecY = nY - Math.sin((sm.pitchDeg * Math.PI) / 180) * axisScale * 1.4;
          ctx.strokeStyle = `rgba(52, 211, 153, ${(0.85 * presence).toFixed(3)})`;
          ctx.lineWidth = compact ? 1.2 : 1.5;
          ctx.beginPath();
          ctx.moveTo(nX, nY);
          ctx.lineTo(vecX, vecY);
          ctx.stroke();

          ctx.fillStyle = `rgba(110, 231, 183, ${(0.98 * presence).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(vecX, vecY, compact ? 1.8 : 2.3, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Respaldo fluido en modo silueta / OSC
          ctx.translate(cxPx, cyPx);
          ctx.rotate((-sm.rollDeg * Math.PI) / 180);
          ctx.strokeStyle = `rgba(103, 232, 249, ${(0.72 * presence).toFixed(3)})`;
          ctx.fillStyle = `rgba(34, 211, 238, ${(0.08 * presence).toFixed(3)})`;
          ctx.lineWidth = compact ? 1.2 : 1.5;
          ctx.beginPath();
          ctx.ellipse(0, 0, hwPx * 0.72, hhPx * 0.82, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, compact ? 2.5 : 3.2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(110, 231, 183, ${(0.95 * presence).toFixed(3)})`;
          ctx.fill();
        }

        ctx.restore();
      } else {
        // Retícula sutil de búsqueda cuando todavía no detecta rostro
        const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.004);
        const r = (compact ? 14 : 20) + pulse * 4;
        ctx.save();
        ctx.strokeStyle = `rgba(52, 211, 153, ${(0.22 + pulse * 0.22).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(cw * 0.5, ch * 0.48, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);
    return () => cancelAnimationFrame(rafId);
  }, [stream, compact]);

  return (
    <div className={`relative w-full ${aspectClass} rounded-xl overflow-hidden bg-black/75 border border-white/15`}>
      {stream ? (
        <>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover -scale-x-100"
          />
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
          />
        </>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-2.5 text-center gap-2">
          {cameraError ? (
            <>
              {!compact && (
                <p className="text-[10px] text-red-300 leading-snug">{cameraError}</p>
              )}
              {onRetryCamera && (
                <button
                  type="button"
                  onClick={() => void onRetryCamera()}
                  className="morph-btn-primary px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer"
                >
                  Reintentar Cámara
                </button>
              )}
            </>
          ) : (
            <span className="text-[10px] sm:text-[11px] text-emerald-200/85 animate-pulse">
              {compact ? 'Abriendo cámara...' : 'Encendiendo cámara 3D...'}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

function clampSize(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export default FaceMaskPreview;
