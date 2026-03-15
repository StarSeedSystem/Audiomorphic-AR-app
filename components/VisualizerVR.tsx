import React, { useRef, useMemo, useEffect, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { XR, createXRStore, useXR } from '@react-three/xr';
import { OrbitControls, Html, DeviceOrientationControls } from '@react-three/drei';
import * as THREE from 'three';
import { StereoEffect } from 'three-stdlib';
import { VisualizerParams } from '../types';
import ControlPanel from './ControlPanel';

const store = createXRStore();

interface VisualizerVRProps {
  params: VisualizerParams;
  getAudioMetrics: (sensitivity: number, freqRange: number) => { volume: number, frequency: number };
  setParams: React.Dispatch<React.SetStateAction<VisualizerParams>>;
  audioActive: boolean;
  toggleAudio: () => void;
}

// A component to handle the device orientation (gyroscope) if not in WebXR
// Replaced by DeviceOrientationControls from drei

const StereoCamera = ({ active }: { active: boolean }) => {
  const { gl, camera, scene, size } = useThree();
  const effectRef = useRef<StereoEffect | null>(null);

  useEffect(() => {
    if (active) {
      effectRef.current = new StereoEffect(gl);
      effectRef.current.setSize(size.width, size.height);
    } else {
      effectRef.current = null;
      gl.setScissorTest(false);
      gl.setViewport(0, 0, size.width, size.height);
    }
  }, [active, gl, size]);

  useFrame(({ gl, scene, camera }) => {
    if (active && effectRef.current) {
      effectRef.current.render(scene, camera);
    } else {
      gl.render(scene, camera);
    }
  }, 1); // Render pass

  return null;
};

const Spiral3D = ({ params, getAudioMetrics }: { params: VisualizerParams, getAudioMetrics: any }) => {
  const lineRef = useRef<THREE.Line>(null);
  const positionsRef = useRef<Float32Array>(new Float32Array(0));
  const colorsRef = useRef<Float32Array>(new Float32Array(0));
  const materialRef = useRef<THREE.LineBasicMaterial>(null);
  
  const smoothedVolRef = useRef<number>(0);
  const smoothedFreqRef = useRef<number>(0);
  const timeRef = useRef<number>(0);
  const currentHueRef = useRef<number>(params.baseHue);

  useMemo(() => {
    positionsRef.current = new Float32Array(params.iter * 3);
    colorsRef.current = new Float32Array(params.iter * 3);
  }, [params.iter]);

  const geometryRef = useRef<THREE.BufferGeometry>(null);

  useFrame((state, delta) => {
    if (!lineRef.current || !geometryRef.current) return;

    const { volume, frequency } = getAudioMetrics(params.sensitivity, params.freqRange);
    
    smoothedVolRef.current += (volume - smoothedVolRef.current) * 0.05;
    smoothedFreqRef.current += (frequency - smoothedFreqRef.current) * 0.05;
    const sVol = smoothedVolRef.current;
    const sFreq = smoothedFreqRef.current;

    const kPulse = (params.k - 1) + (sVol * 0.03); 
    const dynamicK = 1.0 + kPulse;
    const dynamicPsi = params.psi + (sFreq * 0.05);

    const rotReal = Math.cos(dynamicPsi);
    const rotImag = Math.sin(dynamicPsi);
    
    let zReal = 1.0 + (sVol * 0.2); 
    let zImag = 0.0;

    const timeSpeed = params.autoPilotMode === 'genesis' ? params.hueSpeed * 0.2 : params.hueSpeed;
    timeRef.current += timeSpeed;

    let displayBaseHue = params.baseHue;
    if (params.harmonicColor || params.autoPilotMode !== 'drift') {
      let targetHue = params.baseHue;
      if (params.harmonicColor) {
         const logFreq = Math.log2(1 + sFreq * 32) / 5; 
         const hueOffset = logFreq * 360 * (params.harmonicSensitivity || 1);
         targetHue = (params.baseHue + hueOffset) % 360;
      }
      const d = targetHue - currentHueRef.current;
      const deltaHue = (d + 540) % 360 - 180; 
      currentHueRef.current = (currentHueRef.current + deltaHue * 0.05 + 360) % 360;
      displayBaseHue = currentHueRef.current;
    } else {
      currentHueRef.current = (params.baseHue + timeRef.current) % 360;
      displayBaseHue = currentHueRef.current;
    }

    const positions = positionsRef.current;
    const colors = colorsRef.current;

    const zoom = params.zoom * 10; // Scale up for 3D
    
    // If symmetric, we stretch the depth massively to make it feel truly infinite
    const effectiveDepth = params.vrSymmetric ? params.vrDepth * 10 : params.vrDepth;

    for (let n = 0; n < params.iter; n++) {
      const zrK = zReal * dynamicK;
      const ziK = zImag * dynamicK;

      let nextReal = (zrK * rotReal - ziK * rotImag) + params.z0_r;
      let nextImag = (zrK * rotImag + ziK * rotReal) + params.z0_i;

      zReal = nextReal;
      zImag = nextImag;

      let px = zReal * zoom;
      let py = zImag * zoom;
      
      // Continuous spiral from -effectiveDepth/2 to +effectiveDepth/2
      let pz = (n / params.iter - 0.5) * effectiveDepth;

      // Make it a portal around the user by adding vrRadius
      const dist = Math.sqrt(px*px + py*py);
      const angle = Math.atan2(py, px);
      
      // In symmetric mode, we use a logarithmic scale to flatten the exponential growth
      // of the complex recurrence. This turns the expanding cone into a uniform 3D cylinder/tunnel.
      const radiusFactor = params.vrSymmetric ? (Math.log1p(dist) * 5 + params.vrRadius) : (dist + params.vrRadius);
      
      px = Math.cos(angle) * radiusFactor;
      py = Math.sin(angle) * radiusFactor;

      // Genesis perturbation
      if (params.autoPilotMode === 'genesis') {
          const t = timeRef.current * 0.2;
          const react = params.sgAudioReactivity;
          
          if (params.sgResonanceMode === 'goldenSpiral') {
              const offset = Math.sin(angle * 1.6180339 - t) * 2 * sVol * react;
              px += Math.cos(angle) * offset;
              py += Math.sin(angle) * offset;
          } else if (params.sgResonanceMode === 'quantumWave') {
              const wave = Math.sin(n * 0.1 - t) * Math.cos(n * 0.05 + t);
              px += wave * 3 * sVol * react;
              py -= wave * 3 * sVol * react;
          } else if (params.sgResonanceMode === 'flowerOfLife') {
              const hex = Math.cos(angle * 6 + t) * 2 * sVol * react;
              px += Math.cos(angle) * hex;
              py += Math.sin(angle) * hex;
          } else if (params.sgResonanceMode === 'torus') {
              const fold = Math.sin(dist * 0.1 - t * 2) * 2 * sVol * react;
              px += Math.cos(angle) * fold;
              py += Math.sin(angle) * fold;
          }
      }

      positions[n * 3] = px;
      positions[n * 3 + 1] = py;
      positions[n * 3 + 2] = pz;

      // Fade to black at the ends to create the illusion of infinite depth
      let edgeFade = 1.0;
      if (params.vrSymmetric) {
          const progress = n / params.iter;
          // Fade out the first 25% and last 25%
          if (progress < 0.25) {
              edgeFade = progress / 0.25;
          } else if (progress > 0.75) {
              edgeFade = (1.0 - progress) / 0.25;
          }
          edgeFade = Math.pow(edgeFade, 1.5); // Smooth easing
      }

      // Color gradient along the spiral
      const hue = (displayBaseHue + (n / params.iter) * params.hueRange) % 360;
      const lightness = (params.brightness / 100 + sVol * 0.5) * edgeFade;
      const color = new THREE.Color().setHSL(hue / 360, params.saturation / 100, lightness);
      
      colors[n * 3] = color.r;
      colors[n * 3 + 1] = color.g;
      colors[n * 3 + 2] = color.b;
    }

    geometryRef.current.setDrawRange(0, params.iter);
    geometryRef.current.attributes.position.needsUpdate = true;
    geometryRef.current.attributes.color.needsUpdate = true;
    
    if (materialRef.current) {
      materialRef.current.linewidth = params.vrThickness + sVol * 5;
    }
  });

  return (
    <group>
      <line ref={lineRef}>
        <bufferGeometry ref={geometryRef}>
          <bufferAttribute
            attach="attributes-position"
            count={params.iter}
            array={positionsRef.current}
            itemSize={3}
          />
          <bufferAttribute
            attach="attributes-color"
            count={params.iter}
            array={colorsRef.current}
            itemSize={3}
          />
        </bufferGeometry>
        <lineBasicMaterial ref={materialRef} vertexColors transparent opacity={params.trail} />
      </line>
    </group>
  );
};

// VR HUD Menu that follows the camera
const VRMenu = ({ params, setParams, audioActive, toggleAudio, visible }: any) => {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);

  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const dir = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    if (groupRef.current && visible) {
      // Make the menu follow the camera smoothly
      camera.getWorldDirection(dir);
      targetPos.copy(camera.position).add(dir.multiplyScalar(2));
      groupRef.current.position.lerp(targetPos, 0.1);
      groupRef.current.quaternion.slerp(camera.quaternion, 0.1);
    }
  });

  if (!visible) return null;

  return (
    <group ref={groupRef}>
      <Html transform distanceFactor={1.5} position={[0, 0, 0]}>
        <div 
          className="w-[320px] h-[500px] overflow-hidden rounded-xl shadow-2xl pointer-events-auto" 
          style={{ background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(10px)' }}
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
        >
          <ControlPanel 
            params={params} 
            setParams={setParams} 
            audioActive={audioActive} 
            toggleAudio={toggleAudio} 
          />
        </div>
      </Html>
    </group>
  );
};

const CameraUpdater = ({ distance, isSymmetric }: { distance: number, isSymmetric: boolean }) => {
  const { camera } = useThree();
  useFrame(() => {
    // In symmetric mode (infinite tunnel), the user is exactly in the center (Z=0).
    // Otherwise, they are looking at the portal from the specified distance.
    // We only update the camera position if not in VR, as the VR headset controls its own position.
    if (!store.getState().session) {
      const targetZ = isSymmetric ? 0 : distance;
      camera.position.z += (targetZ - camera.position.z) * 0.05;
    }
  });
  return null;
};

const VisualizerVR: React.FC<VisualizerVRProps> = ({ params, getAudioMetrics, setParams, audioActive, toggleAudio }) => {
  const [hasOrientation, setHasOrientation] = useState(false);
  const [menuVisible, setMenuVisible] = useState(true);

  useEffect(() => {
    // Check if device has orientation sensor
    const checkOrientation = (e: DeviceOrientationEvent) => {
      if (e.alpha !== null) {
        setHasOrientation(true);
      }
      window.removeEventListener('deviceorientation', checkOrientation);
    };
    window.addEventListener('deviceorientation', checkOrientation);

    // Request device orientation permission on iOS
    const requestOrientation = async () => {
      if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
        try {
          const permission = await (DeviceOrientationEvent as any).requestPermission();
          if (permission === 'granted') {
            setHasOrientation(true);
          }
        } catch (e) {
          console.error(e);
        }
      }
    };
    window.addEventListener('click', requestOrientation, { once: true });
    
    return () => window.removeEventListener('deviceorientation', checkOrientation);
  }, []);

  return (
    <div className="w-full h-full relative bg-black">
      {params.showIndicators && (
        <div className="absolute top-4 left-4 z-50 flex gap-2">
          <button 
            onClick={() => {
              store.enterVR().catch((err) => {
                console.error("Error entering VR:", err);
                alert("Realidad Virtual no está soportada en este dispositivo o no se encontró un visor VR conectado.");
              });
            }}
            className="bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-lg font-bold shadow-lg"
          >
            Entrar a VR (WebXR)
          </button>
        </div>
      )}

      <Canvas 
        camera={{ position: [0, 0, params.vrDistance], fov: 75 }}
        onPointerMissed={() => setMenuVisible(v => !v)}
      >
        <color attach="background" args={['#050505']} />
        <ambientLight intensity={0.5} />
        
        <XR store={store}>
          <Spiral3D params={params} getAudioMetrics={getAudioMetrics} />
          {params.showIndicators && (
            <VRMenu params={params} setParams={setParams} audioActive={audioActive} toggleAudio={toggleAudio} visible={menuVisible} />
          )}
        </XR>

        {!hasOrientation && (
          <OrbitControls 
            enablePan={false} 
            enableZoom={false} 
            target={[0, 0, params.vrSymmetric ? -10 : 0]} 
          />
        )}
        {hasOrientation && <DeviceOrientationControls />}
        
        <CameraUpdater distance={params.vrDistance} isSymmetric={params.vrSymmetric} />
        <StereoCamera active={params.vrSplitScreen} />
      </Canvas>
    </div>
  );
};

export default VisualizerVR;
