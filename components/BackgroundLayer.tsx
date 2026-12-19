import React, { useEffect, useRef } from 'react';
import { VisualizerParams } from '../types';
import { SpatialMotionState } from '../lib/spatialDepthEngine';

interface BackgroundLayerProps {
  params: VisualizerParams;
  getAudioMetrics: (sensitivity: number, freqRange: number) => { volume: number; frequency: number };
  spatialStateRef?: React.MutableRefObject<SpatialMotionState>;
}

export const BackgroundLayer: React.FC<BackgroundLayerProps> = ({
  params,
  getAudioMetrics,
  spatialStateRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const timeRef = useRef(0);
  const reqRef = useRef<number>(0);
  const spatialRefRef = useRef(spatialStateRef);
  spatialRefRef.current = spatialStateRef;

  const bubblesRef = useRef(
    Array.from({ length: 32 }).map((_, idx) => {
      const depthTier = 0.25 + ((idx * 0.6180339) % 1) * 0.95; // 0.25 (fondo lejano) a 1.2 (primer plano)
      return {
        x: Math.random() * (typeof window !== 'undefined' ? window.innerWidth : 1280),
        y: Math.random() * (typeof window !== 'undefined' ? window.innerHeight : 800),
        r: (Math.random() * 42 + 12) * (0.65 + depthTier * 0.5),
        vx: (Math.random() - 0.5) * 1.8 * depthTier,
        vy: (Math.random() - 0.5) * 1.8 * depthTier,
        hue: Math.random() * 360,
        zDepth: depthTier,
      };
    })
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width === w && canvas.height === h) return; // sin cambio real: no borrar el fondo
      canvas.width = w;
      canvas.height = h;
    };

    let lastStaticKey = '';

    const renderFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      if (w <= 0 || h <= 0) return;

      const sp = spatialRefRef.current?.current;
      const spatial3DActive = Boolean(sp && (sp.mode === 'full3d' || sp.mode === 'camera'));
      const minDim = Math.min(w, h);

      // Perspectiva óptica real del fondo profundo dentro del portal (Z << 0, detrás del cristal):
      // El fondo profundo sigue el ángulo del espectador hacia el punto de fuga del portal.
      const spViewX = sp ? (sp.mode === 'camera' ? sp.viewerOffsetX * 0.72 + sp.normX * 0.36 : sp.normX) : 0;
      const spViewY = sp ? (sp.mode === 'camera' ? sp.viewerOffsetY * 0.72 + sp.normY * 0.36 : sp.normY) : 0;
      const spScale = sp ? Math.min(1.65, Math.max(0.45, sp.intensity || 1)) : 1;
      const parallaxX = spatial3DActive && sp
        ? spViewX * minDim * 0.105 * spScale
        : 0;
      const parallaxY = spatial3DActive && sp
        ? spViewY * minDim * 0.105 * spScale
        : 0;
      const lightShiftX = sp && sp.mode !== 'off' ? sp.normX * 0.22 : 0;
      const lightShiftY = sp && sp.mode !== 'off' ? sp.normY * 0.22 : 0;

      const isBaseStatic =
        params.bgMode === 'solid' || (params.bgMode === 'gradient' && !params.bgAnimatable);

      if (isBaseStatic) {
        const key = `${w}x${h}_${params.bgMode}_${(params.bgColors || []).join(',')}_${params.bgVignette}_${params.bgVignetteIntensity}_${parallaxX.toFixed(1)}_${parallaxY.toFixed(1)}`;
        if (key === lastStaticKey) return;
        lastStaticKey = key;
      } else {
        lastStaticKey = '';
      }

      const audioMetrics = getAudioMetrics(params.sensitivity, params.freqRange);
      timeRef.current += 0.01 * params.bgSpeed * (params.bgAnimatable ? 1 : 0);
      const t = timeRef.current;

      ctx.clearRect(0, 0, w, h);

      const bgColors = params.bgColors || ['#000000', '#1a1a2e'];

      // Base background con paralaje profundo 3D
      if (params.bgMode === 'solid') {
        ctx.fillStyle = bgColors[0] || '#000000';
        ctx.fillRect(0, 0, w, h);
      } else if (params.bgMode === 'gradient') {
        const endX = (params.bgAnimatable ? w * Math.cos(t) : w) + parallaxX * 1.4;
        const endY = (params.bgAnimatable ? h * Math.sin(t) : h) + parallaxY * 1.4;
        const grad = ctx.createLinearGradient(parallaxX * -0.8, parallaxY * -0.8, endX, endY);
        bgColors.forEach((color, i) => {
          grad.addColorStop(i / Math.max(1, bgColors.length - 1), color);
        });
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      } else if (params.bgMode === 'liquid-rainbow') {
        const ox = parallaxX * 0.6;
        const oy = parallaxY * 0.6;
        for (let x = 0; x < w; x += 20) {
          for (let y = 0; y < h; y += 20) {
            const hue =
              ((x - ox) * 0.1 + (y - oy) * 0.1 + t * 50 + audioMetrics.volume * 100 + 720) % 360;
            ctx.fillStyle = `hsl(${hue}, 80%, 20%)`;
            ctx.fillRect(x, y, 20, 20);
          }
        }
      } else if (params.bgMode === 'crystal-bubbles') {
        ctx.fillStyle = bgColors[0] || '#000000';
        ctx.fillRect(0, 0, w, h);

        bubblesRef.current.forEach((b) => {
          b.x += b.vx * (1 + audioMetrics.volume * 4.5);
          b.y += b.vy * (1 + audioMetrics.volume * 4.5);
          if (b.x < -b.r * 2) b.x = w + b.r * 2;
          if (b.x > w + b.r * 2) b.x = -b.r * 2;
          if (b.y < -b.r * 2) b.y = h + b.r * 2;
          if (b.y > h + b.r * 2) b.y = -b.r * 2;

          // Paralaje 3D por profundidad dentro del portal: cerca del cristal (zDepth -> 1.2) casi fijo,
          // fondo profundo (zDepth -> 0.25) sigue el punto de fuga del observador.
          const depthFactor = Math.max(0.08, (1.28 - b.zDepth) * 1.15);
          const bx = b.x + parallaxX * depthFactor;
          const by = b.y + parallaxY * depthFactor;
          const specX = bx - b.r * (0.3 - lightShiftX);
          const specY = by - b.r * (0.3 - lightShiftY);

          const grad = ctx.createRadialGradient(
            specX,
            specY,
            Math.max(0, b.r * 0.08),
            bx,
            by,
            Math.max(0.1, b.r)
          );
          grad.addColorStop(0, `hsla(${b.hue + t * 50}, 86%, 84%, 0.85)`);
          grad.addColorStop(0.65, `hsla(${b.hue + t * 50}, 82%, 34%, 0.28)`);
          grad.addColorStop(1, `hsla(${b.hue + t * 50}, 80%, 18%, 0.08)`);

          ctx.beginPath();
          ctx.arc(bx, by, Math.max(0, b.r), 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();

          // Reflejo especular de lente de cristal que responde al ángulo de iluminación vivo
          ctx.beginPath();
          ctx.arc(specX, specY, Math.max(0, b.r * 0.22), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
          ctx.fill();
        });
      } else if (params.bgMode === 'organic-fade') {
        const c1 = bgColors[0] || '#000000';
        const c2 = bgColors[1] || '#1a1a2e';
        const r1 = parseInt(c1.slice(1, 3), 16) || 0;
        const g1 = parseInt(c1.slice(3, 5), 16) || 0;
        const b1 = parseInt(c1.slice(5, 7), 16) || 0;
        const r2 = parseInt(c2.slice(1, 3), 16) || 0;
        const g2 = parseInt(c2.slice(3, 5), 16) || 0;
        const b2 = parseInt(c2.slice(5, 7), 16) || 0;

        const mix = (Math.sin(t) + 1) / 2;
        const r = Math.round(r1 * mix + r2 * (1 - mix));
        const g = Math.round(g1 * mix + g2 * (1 - mix));
        const b = Math.round(b1 * mix + b2 * (1 - mix));

        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(0, 0, w, h);
      } else if (params.bgMode === 'morphing-colors') {
        const gx = w / 2 + Math.cos(t * 0.5) * w * 0.2 + parallaxX * 1.25;
        const gy = h / 2 + Math.sin(t * 0.7) * h * 0.2 + parallaxY * 1.25;
        const grad = ctx.createRadialGradient(
          gx,
          gy,
          0,
          w / 2 + parallaxX * 0.4,
          h / 2 + parallaxY * 0.4,
          Math.max(w, h)
        );
        bgColors.forEach((color, i) => {
          grad.addColorStop(i / Math.max(1, bgColors.length - 1), color);
        });
        if (bgColors.length === 0) {
          grad.addColorStop(0, `hsl(${(t * 20) % 360}, 70%, 20%)`);
          grad.addColorStop(0.5, `hsl(${(t * 20 + 120) % 360}, 70%, 15%)`);
          grad.addColorStop(1, `hsl(${(t * 20 + 240) % 360}, 70%, 10%)`);
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Vignette con horizonte óptico 3D alineado al punto de fuga del portal
      if (params.bgVignette) {
        const vx = w / 2 + parallaxX * 0.85;
        const vy = h / 2 + parallaxY * 0.85;
        const vignette = ctx.createRadialGradient(vx, vy, 0, w / 2, h / 2, Math.max(w, h) * 0.56);
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, `rgba(0,0,0,${params.bgVignetteIntensity})`);
        ctx.fillStyle = vignette;
        ctx.fillRect(0, 0, w, h);
      }
    };

    const isStrictlyStatic =
      !spatialRefRef.current &&
      (params.bgMode === 'solid' || (params.bgMode === 'gradient' && !params.bgAnimatable));

    const handleResize = () => {
      lastStaticKey = '';
      resize();
      renderFrame();
    };
    window.addEventListener('resize', handleResize);
    resize();

    if (isStrictlyStatic) {
      renderFrame();
    } else {
      const render = () => {
        renderFrame();
        reqRef.current = requestAnimationFrame(render);
      };
      render();
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      if (reqRef.current) cancelAnimationFrame(reqRef.current);
    };
  }, [
    params.bgMode,
    params.bgColors,
    params.bgSpeed,
    params.bgAnimatable,
    params.bgVignette,
    params.bgVignetteIntensity,
    params.sensitivity,
    params.freqRange,
    getAudioMetrics,
  ]);

  return <canvas ref={canvasRef} className="absolute inset-0 z-0 pointer-events-none" />;
};
