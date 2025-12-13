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

const VisualizerCanvas: React.FC<VisualizerCanvasProps> = ({ params, getAudioMetrics }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>();
  const timeRef = useRef<number>(0);
  const currentHueRef = useRef<number>(params.baseHue);

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    // Get Audio Data
    const { volume, frequency } = getAudioMetrics(params.sensitivity, params.freqRange);

    // --- DYNAMIC PHYSICS ---
    
    // Volume Expansion Effect:
    // We strictly limit how much volume affects K to prevent the spiral from exploding or collapsing.
    // A subtle oscillation around 1.0 creates the "Breathing" effect.
    const volumeEffect = volume * 0.02; 
    
    // If K > 1, it spirals out. If K < 1, it spirals in.
    // We let the volume push it slightly outward from the base params.k
    const dynamicK = params.k + (volumeEffect * (params.k >= 1 ? 1 : -1)); 
    
    // Rotation Effect:
    // Frequency adds a slight angular velocity
    const dynamicPsi = params.psi + (frequency * 0.02); 

    // Visual setup
    const width = canvas.width;
    const height = canvas.height;
    const cx = width / 2;
    const cy = height / 2;
    
    // RESPONSIVE SCALING:
    const minDim = Math.min(width, height);
    const responsiveZoom = params.zoom * minDim;

    // Trail effect (Motion Blur)
    ctx.fillStyle = `rgba(0, 0, 0, ${params.trail})`;
    ctx.fillRect(0, 0, width, height);

    // Prepare Complex Math: e^(i*psi)
    const rotReal = Math.cos(dynamicPsi);
    const rotImag = Math.sin(dynamicPsi);

    // --- INITIAL POINT ---
    // To ensure centering, we start the iteration from a point relative to the center.
    // Starting at (1, 0) * scale is standard for unit circle projections.
    // The "Pulse" (volume) increases the starting radius slightly.
    let zReal = 1.0 + (volume * 0.1); 
    let zImag = 0.0;

    // Drawing Loop
    ctx.beginPath();
    
    // Move to starting position (Projected)
    let prevX = cx + zReal * responsiveZoom;
    let prevY = cy - zImag * responsiveZoom;
    
    ctx.moveTo(prevX, prevY);

    // Color Dynamics
    let displayBaseHue;
    if (params.harmonicColor) {
      const logFreq = Math.log2(1 + frequency * 32) / 5; 
      const sensitivityMultiplier = params.harmonicSensitivity || 1.0;
      const hueOffset = logFreq * 360 * sensitivityMultiplier;
      const targetHue = (params.baseHue + hueOffset) % 360;
      const colorLerpSpeed = volume > 0.1 ? 0.05 : 0.01;
      currentHueRef.current = lerpAngle(currentHueRef.current, targetHue, colorLerpSpeed);
      displayBaseHue = currentHueRef.current;
    } else {
      timeRef.current += params.hueSpeed;
      currentHueRef.current = (params.baseHue + timeRef.current) % 360;
      displayBaseHue = currentHueRef.current;
    }

    // FRACTAL ITERATION
    for (let n = 0; n < params.iter; n++) {
        // Equation: Zn+1 = Zn * (K * e^iψ) + Z0
        // Z0 acts as the offset. If Z0 is (0,0), it rotates around the center.
        
        // 1. Scale by K
        const zrK = zReal * dynamicK;
        const ziK = zImag * dynamicK;

        // 2. Rotate by Psi (Complex Multiplication)
        let nextReal = (zrK * rotReal - ziK * rotImag);
        let nextImag = (zrK * rotImag + ziK * rotReal);

        // 3. Add Constant Z0 (The "Drift")
        nextReal += params.z0_r;
        nextImag += params.z0_i;

        // Update State
        zReal = nextReal;
        zImag = nextImag;

        // Project to Screen
        const px = cx + zReal * responsiveZoom;
        const py = cy - zImag * responsiveZoom;

        // Draw segment
        ctx.lineTo(px, py);

        // Optional: Highlight nodes on beat
        if (volume > 0.4 && n % 15 === 0) {
           // Small optimization: don't change context state too often
        }
        
        prevX = px;
        prevY = py;
    }

    // Stroke Style
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    const intensity = Math.min(volume * 50, 30);
    const secondaryHue = (displayBaseHue + params.hueRange) % 360;
    
    const color1 = `hsl(${displayBaseHue}, ${params.saturation}%, ${Math.min(100, params.brightness + intensity)}%)`;
    const color2 = `hsl(${secondaryHue}, ${params.saturation}%, ${Math.max(0, params.brightness - 20 + intensity)}%)`;
    
    gradient.addColorStop(0, color1);
    gradient.addColorStop(1, color2);
    
    ctx.strokeStyle = gradient;
    ctx.lineWidth = 1 + (volume * 2); // Thicker lines on loud sounds
    ctx.lineJoin = 'round';
    
    // Subtle glow
    if (params.brightness > 30) {
       ctx.shadowBlur = volume * 10;
       ctx.shadowColor = color1;
    }
    
    ctx.stroke();
    ctx.shadowBlur = 0; // Reset

    requestRef.current = requestAnimationFrame(draw);
  };

  useEffect(() => {
    const resizeObserver = new ResizeObserver(entries => {
      if (!canvasRef.current) return;
      const { width, height } = entries[0].contentRect;
      const dpr = window.devicePixelRatio || 1;
      
      canvasRef.current.width = width * dpr;
      canvasRef.current.height = height * dpr;
      
      const ctx = canvasRef.current.getContext('2d');
      if(ctx) ctx.scale(dpr, dpr);
      
      // CSS display size
      canvasRef.current.style.width = `${width}px`;
      canvasRef.current.style.height = `${height}px`;
      
      // Internal logic size (matches display for 1:1 mapping simplicity in math)
      canvasRef.current.width = width;
      canvasRef.current.height = height;
    });

    if (canvasRef.current?.parentElement) {
      resizeObserver.observe(canvasRef.current.parentElement);
    }

    requestRef.current = requestAnimationFrame(draw);

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      resizeObserver.disconnect();
    };
  }, [params, getAudioMetrics]);

  return (
    <div className="w-full h-full relative bg-black overflow-hidden shadow-inner">
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
};

export default VisualizerCanvas;