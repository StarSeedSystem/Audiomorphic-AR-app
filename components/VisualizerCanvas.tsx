import React, { useRef, useEffect } from 'react';
import { VisualizerParams } from '../types';

interface VisualizerCanvasProps {
  params: VisualizerParams;
  getAudioMetrics: (sensitivity: number, freqRange: number) => { volume: number, frequency: number };
}

// Shortest path interpolation for angles
const lerpAngle = (start: number, end: number, amt: number) => {
  const d = end - start;
  const delta = (d + 540) % 360 - 180; 
  return (start + delta * amt + 360) % 360;
};

// --- SACRED GEOMETRY DRAWERS (Metaphysical & Quantum) ---

const drawSeedOfLife = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rotation: number, alpha: number, hue: number, sat: number, light: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${light}%, ${alpha})`;
    ctx.fillStyle = `hsla(${hue}, ${sat}%, ${light}%, ${alpha * 0.1})`;
    ctx.lineWidth = 1;

    const circle = (x: number, y: number, rad: number) => {
        ctx.beginPath(); 
        ctx.arc(x, y, rad, 0, Math.PI*2); 
        ctx.stroke(); 
        ctx.fill();
    };

    circle(0, 0, r); // Center
    for(let i=0; i<6; i++) {
        const a = i * Math.PI / 3;
        circle(Math.cos(a)*r, Math.sin(a)*r, r);
    }
    ctx.restore();
};

const drawTorus = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rotation: number, alpha: number, hue: number, sat: number, light: number, time: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${light}%, ${alpha * 0.6})`;
    ctx.lineWidth = 0.5;
    const rings = 12;
    for(let i=0; i<rings; i++) {
        const a = (i / rings) * Math.PI * 2 + time * 0.5;
        const xOffset = Math.cos(a) * r * 0.5;
        const yOffset = Math.sin(a) * r * 0.5;
        ctx.beginPath();
        ctx.ellipse(xOffset, yOffset, r, r * 0.4, a, 0, Math.PI*2);
        ctx.stroke();
    }
    ctx.restore();
};

const drawQuantumCloud = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, time: number, vol: number, alpha: number, hue: number, sat: number, light: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = `hsla(${hue}, ${sat}%, ${light}%, ${alpha * 0.05})`;
    
    // Probability density (electron cloud)
    const layers = 8;
    for(let i=1; i<=layers; i++) {
        const radius = r * (i/layers) * (1 + Math.sin(time * i + cx) * 0.2 * vol);
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI*2);
        ctx.fill();
    }
    
    // Wave function interference (Euler's formula representation)
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, 100%, ${alpha * 0.8})`;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for(let a=0; a<Math.PI*2; a+=0.1) {
        const mod = 1 + 0.2 * Math.sin(a * 5 + time * 2);
        const x = Math.cos(a) * r * mod;
        const y = Math.sin(a) * r * mod;
        if(a===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
};

const drawGoldenSpiral = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rotation: number, alpha: number, hue: number, sat: number, light: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);
    ctx.strokeStyle = `hsla(${hue}, ${sat}%, ${light}%, ${alpha})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const a = r * 0.05;
    const b = Math.log(1.6180339) / (Math.PI / 2);
    for(let theta=0; theta<Math.PI*6; theta+=0.1) {
        const rad = a * Math.exp(b * theta);
        const x = rad * Math.cos(theta);
        const y = rad * Math.sin(theta);
        if(theta===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    }
    ctx.stroke();
    ctx.restore();
};

const VisualizerCanvas: React.FC<VisualizerCanvasProps> = ({ params, getAudioMetrics }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // REFS FOR PERSISTENT LOOP STATE
  const paramsRef = useRef(params);
  const getMetricsRef = useRef(getAudioMetrics);
  const timeRef = useRef<number>(0);
  const currentHueRef = useRef<number>(params.baseHue);
  
  // Smoothing refs for organic movement
  const smoothedVolRef = useRef<number>(0);
  const smoothedFreqRef = useRef<number>(0);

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
    
    // Resize Observer to handle window changes
    const resizeObserver = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect;
      const dpr = window.devicePixelRatio || 1;
      
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      
      const ctx = canvas.getContext('2d');
      if(ctx) ctx.scale(dpr, dpr);
      
      // Keep CSS size matched
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      
      // We store logical size for the draw function to use
      (canvas as any).logicalWidth = width;
      (canvas as any).logicalHeight = height;
    });

    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    let animationFrameId: number;

    const render = () => {
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) {
         animationFrameId = requestAnimationFrame(render);
         return;
      }

      // Read latest state from REFS
      const p = paramsRef.current;
      const getMetrics = getMetricsRef.current;
      
      const { volume, frequency } = getMetrics(p.sensitivity, p.freqRange);
      
      // Smooth audio for organic movement
      smoothedVolRef.current += (volume - smoothedVolRef.current) * 0.05;
      smoothedFreqRef.current += (frequency - smoothedFreqRef.current) * 0.05;
      const sVol = smoothedVolRef.current;
      const sFreq = smoothedFreqRef.current;
      
      const width = (canvas as any).logicalWidth || canvas.width;
      const height = (canvas as any).logicalHeight || canvas.height;
      const cx = width / 2;
      const cy = height / 2;
      
      // Clear with Trail
      ctx.fillStyle = `rgba(0, 0, 0, ${p.trail})`;
      ctx.fillRect(0, 0, width, height);

      // --- DYNAMIC CALCULATIONS ---
      
      // 1. Center Breathing (Expansion)
      const kPulse = (p.k - 1) + (sVol * 0.03); 
      const dynamicK = 1.0 + kPulse;

      // 2. Angular Velocity
      const dynamicPsi = p.psi + (sFreq * 0.05);

      // 3. Zoom/Scale
      const minDim = Math.min(width, height);
      const responsiveZoom = p.zoom * minDim;

      // Prepare Math
      const rotReal = Math.cos(dynamicPsi);
      const rotImag = Math.sin(dynamicPsi);
      
      // Start Point (Centered)
      let zReal = 1.0 + (sVol * 0.2); 
      let zImag = 0.0;

      ctx.beginPath();
      
      let prevX = cx + zReal * responsiveZoom;
      let prevY = cy - zImag * responsiveZoom;
      ctx.moveTo(prevX, prevY);

      // Update time unconditionally for animations
      // In Genesis mode, time moves slower for calmer, organic flow
      const timeSpeed = p.autoPilotMode === 'genesis' ? p.hueSpeed * 0.2 : p.hueSpeed;
      timeRef.current += timeSpeed;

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

      const spiralPoints: {x: number, y: number, mag: number, angle: number}[] = [];

      // FRACTAL LOOP (The Spiral Equation: Zn+1 = Zn * (k * e^iψ))
      for (let n = 0; n < p.iter; n++) {
        
        // Scale
        const zrK = zReal * dynamicK;
        const ziK = zImag * dynamicK;

        // Rotate
        let nextReal = (zrK * rotReal - ziK * rotImag);
        let nextImag = (zrK * rotImag + ziK * rotReal);

        // Translate (Z0)
        nextReal += p.z0_r;
        nextImag += p.z0_i;

        zReal = nextReal;
        zImag = nextImag;

        let px = cx + zReal * responsiveZoom;
        let py = cy - zImag * responsiveZoom;

        // --- METAPHYSICAL PERTURBATION (Genesis Mode) ---
        // Modulate the spiral's path organically based on the selected sacred geometry
        if (p.autoPilotMode === 'genesis') {
            const t = timeRef.current * 0.2;
            const react = p.sgAudioReactivity;
            
            if (p.sgResonanceMode === 'goldenSpiral') {
                const angle = Math.atan2(py - cy, px - cx);
                const offset = Math.sin(angle * 1.6180339 - t) * 10 * sVol * react;
                px += Math.cos(angle) * offset;
                py += Math.sin(angle) * offset;
            } else if (p.sgResonanceMode === 'quantumWave') {
                const wave = Math.sin(n * 0.1 - t) * Math.cos(n * 0.05 + t);
                px += wave * 15 * sVol * react;
                py -= wave * 15 * sVol * react;
            } else if (p.sgResonanceMode === 'flowerOfLife') {
                const angle = Math.atan2(py - cy, px - cx);
                const hex = Math.cos(angle * 6 + t) * 12 * sVol * react;
                px += Math.cos(angle) * hex;
                py += Math.sin(angle) * hex;
            } else if (p.sgResonanceMode === 'torus') {
                const dist = Math.sqrt((px-cx)**2 + (py-cy)**2);
                const fold = Math.sin(dist * 0.01 - t * 2) * 10 * sVol * react;
                const angle = Math.atan2(py - cy, px - cx);
                px += Math.cos(angle) * fold;
                py += Math.sin(angle) * fold;
            }
        }

        ctx.lineTo(px, py);
        prevX = px;
        prevY = py;
        
        // Store point for sacred geometry
        if (p.autoPilotMode === 'genesis') {
            const mag = Math.sqrt(zReal*zReal + zImag*zImag);
            const angle = Math.atan2(zImag, zReal);
            spiralPoints.push({x: px, y: py, mag, angle});
        }
      }

      // Stroke Application
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      const intensity = Math.min(sVol * 60, 40);
      const secHue = (displayBaseHue + p.hueRange) % 360;
      
      // If Reciprocal Regime (High Tension), add white/bright center
      const brightnessBoost = p.geometryData?.regime === 'reciprocal' ? 30 : 0;

      const col1 = `hsl(${displayBaseHue}, ${p.saturation}%, ${Math.min(100, p.brightness + intensity + brightnessBoost)}%)`;
      const col2 = `hsl(${secHue}, ${p.saturation}%, ${Math.max(0, p.brightness - 20 + intensity)}%)`;
      
      gradient.addColorStop(0, col1);
      gradient.addColorStop(1, col2);
      
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1 + (sVol * 2);
      ctx.lineJoin = 'round';
      
      if (p.brightness > 30) {
         ctx.shadowBlur = sVol * 15;
         ctx.shadowColor = col1;
      }
      
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Draw Sacred Geometry Web
      if (p.autoPilotMode === 'genesis' && p.geometryData && spiralPoints.length > 0) {
          const getSpiralPoint = (t: number) => {
              const len = spiralPoints.length;
              let safeT = ((t % len) + len) % len;
              const i = Math.floor(safeT);
              const j = (i + 1) % len;
              const frac = safeT - i;
              
              const p1 = spiralPoints[i];
              const p2 = spiralPoints[j];
              
              const angleDiff = (p2.angle - p1.angle + Math.PI*3) % (Math.PI*2) - Math.PI;
              
              return {
                  x: p1.x + (p2.x - p1.x) * frac,
                  y: p1.y + (p2.y - p1.y) * frac,
                  mag: p1.mag + (p2.mag - p1.mag) * frac,
                  angle: p1.angle + angleDiff * frac
              };
          };

          const numNodes = Math.max(1, Math.floor(p.sgComplexity));
          const step = spiralPoints.length / numNodes;
          
          // Flowing effect: nodes move continuously along the spiral
          const flowSpeed = p.sgFlowSpeed * 15; 
          const timeOffset = timeRef.current * flowSpeed; 
          
          for (let i = 0; i < numNodes; i++) {
              const t1 = timeOffset + i * step;
              const pt1 = getSpiralPoint(t1);
              
              // Dynamic radius
              let radius = Math.pow(pt1.mag, 0.5) * responsiveZoom * 0.05 * p.sgScale;
              radius *= (1.0 + sVol * p.sgAudioReactivity);
              
              // Color & Opacity
              const hueOffset = (i / numNodes) * p.hueRange * 0.5;
              const nodeHue = (displayBaseHue + hueOffset) % 360;
              
              const regime = p.geometryData.regime;
              const baseLightness = regime === 'reciprocal' ? p.brightness + 30 : p.brightness + 15;
              const nodeLightness = Math.min(100, baseLightness + sVol * 40 * p.sgAudioReactivity);
              
              let alpha = p.sgOpacity * (0.15 + 0.85 * sVol * p.sgAudioReactivity);
              alpha = Math.min(1.0, Math.max(0.02, alpha));
              
              const rotation = pt1.angle + timeRef.current * 0.1;

              if (p.sgResonanceMode === 'flowerOfLife') {
                  drawSeedOfLife(ctx, pt1.x, pt1.y, radius, rotation, alpha, nodeHue, p.saturation, nodeLightness);
              } else if (p.sgResonanceMode === 'torus') {
                  drawTorus(ctx, pt1.x, pt1.y, radius, rotation, alpha, nodeHue, p.saturation, nodeLightness, timeRef.current);
              } else if (p.sgResonanceMode === 'quantumWave') {
                  drawQuantumCloud(ctx, pt1.x, pt1.y, radius, timeRef.current, sVol * p.sgAudioReactivity, alpha, nodeHue, p.saturation, nodeLightness);
              } else if (p.sgResonanceMode === 'goldenSpiral') {
                  drawGoldenSpiral(ctx, pt1.x, pt1.y, radius, rotation, alpha, nodeHue, p.saturation, nodeLightness);
              }
          }
      }
      
      // Draw Regime HUD (optional, subtle)
      if (p.geometryData && p.autoPilotMode !== 'drift') {
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.font = '10px monospace';
          ctx.fillText(`${p.geometryData.name} [α:${p.geometryData.alpha.toFixed(1)} β:${p.geometryData.beta.toFixed(2)}]`, 20, height - 20);
      }

      animationFrameId = requestAnimationFrame(render);
    };

    // Start loop
    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
    };
  }, []); 

  return (
    <div className="w-full h-full relative bg-black overflow-hidden shadow-inner">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};

export default VisualizerCanvas;