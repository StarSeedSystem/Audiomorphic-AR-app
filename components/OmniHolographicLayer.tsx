import React, { useEffect, useRef } from 'react';
import { VisualizerParams } from '../types';
import { SpatialMotionState, computeAdaptiveDepthProfile } from '../lib/spatialDepthEngine';
import { createOmniFieldRuntimeState, renderOmniHolographicField } from '../lib/omniHolographicField';
import type { SpectrumSnapshot } from '../hooks/useAudioAnalyzer';

interface OmniHolographicLayerProps {
  params: VisualizerParams;
  liveParamsRef?: React.MutableRefObject<VisualizerParams>;
  spatialStateRef?: React.MutableRefObject<SpatialMotionState>;
  getAudioMetrics: (
    sensitivity: number,
    freqRange: number
  ) => { volume: number; frequency: number; bass?: number; mid?: number; treble?: number };
  getSpectrumSnapshot?: (outFreq?: Uint8Array, outTime?: Uint8Array) => SpectrumSnapshot;
  getAudioContext?: () => AudioContext | null;
}

export const OmniHolographicLayer: React.FC<OmniHolographicLayerProps> = ({
  params,
  liveParamsRef,
  spatialStateRef,
  getAudioMetrics,
  getSpectrumSnapshot,
  getAudioContext,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const liveParamsRefRef = useRef(liveParamsRef);
  liveParamsRefRef.current = liveParamsRef;

  const spatialStateRefRef = useRef(spatialStateRef);
  spatialStateRefRef.current = spatialStateRef;

  const getMetricsRef = useRef(getAudioMetrics);
  getMetricsRef.current = getAudioMetrics;

  const getSpectrumRef = useRef(getSpectrumSnapshot);
  getSpectrumRef.current = getSpectrumSnapshot;

  const getAudioCtxRef = useRef(getAudioContext);
  getAudioCtxRef.current = getAudioContext;

  const runtimeRef = useRef(createOmniFieldRuntimeState());
  const spectrumBufRef = useRef<Uint8Array>(new Uint8Array(1024));
  const timeRef = useRef(0);
  const smoothedVolRef = useRef(0.01);
  const smoothedFreqRef = useRef(0.2);

  useEffect(() => {
    if (!params.omniFieldEnabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(window.innerWidth || 0, document.documentElement?.clientWidth || 0);
      const h = Math.max(window.innerHeight || 0, document.documentElement?.clientHeight || 0);
      if (w > 0 && h > 0) {
        const pxW = Math.round(w * dpr);
        const pxH = Math.round(h * dpr);
        if (canvas.width === pxW && canvas.height === pxH) return; // evita borrar el lienzo sin cambio real
        canvas.width = pxW;
        canvas.height = pxH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      }
    };

    resizeCanvas();
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(document.documentElement);
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', resizeCanvas);

    let rafId = 0;

    const render = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;

      if (width <= 0 || height <= 0) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const p = liveParamsRefRef.current?.current ?? paramsRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (!p.omniFieldEnabled) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const { volume, frequency, bass = 0, mid = 0, treble = 0 } = getMetricsRef.current(p.sensitivity, p.freqRange);
      const targetVol = Math.max(0.012, volume);
      smoothedVolRef.current += (targetVol - smoothedVolRef.current) * 0.08;
      smoothedFreqRef.current += (frequency - smoothedFreqRef.current) * 0.08;
      const sVol = smoothedVolRef.current;
      const sFreq = smoothedFreqRef.current;

      timeRef.current += 0.016;

      const depthProfile = computeAdaptiveDepthProfile(
        p,
        sVol,
        sFreq,
        spatialStateRefRef.current?.current,
        width,
        height
      );

      const snapFn = getSpectrumRef.current;
      const audioCtxFn = getAudioCtxRef.current;
      const audioCtx = audioCtxFn ? audioCtxFn() : null;
      const snap = snapFn ? snapFn(spectrumBufRef.current) : null;

      renderOmniHolographicField(
        ctx,
        width,
        height,
        p,
        sVol,
        sFreq,
        timeRef.current,
        depthProfile,
        snap ? snap.freq : null,
        audioCtx?.sampleRate || 48000,
        Boolean(snap?.active),
        runtimeRef.current,
        { bass, mid, treble, rawVolume: volume }
      );

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('orientationchange', resizeCanvas);
    };
  }, [params.omniFieldEnabled]);

  if (!params.omniFieldEnabled) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-label="Capa Holográfica de Frecuencias OmniFrecuencias"
      className="fixed inset-0 w-full h-full block pointer-events-none"
      style={{ zIndex: 2 }}
    />
  );
};

export default OmniHolographicLayer;
