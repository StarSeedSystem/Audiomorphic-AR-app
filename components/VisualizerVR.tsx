import React, { useRef, useMemo, useEffect, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { XR, createXRStore } from '@react-three/xr';
import { OrbitControls, Html, DeviceOrientationControls } from '@react-three/drei';
import * as THREE from 'three';
import { StereoEffect } from 'three-stdlib';
import { EffectComposer, Bloom, Noise, HueSaturation, Vignette, Glitch, ChromaticAberration, ColorAverage, DepthOfField } from '@react-three/postprocessing';
import { BlendFunction, GlitchMode } from 'postprocessing';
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

    const kPulse = (params.k - 1) + (sVol * 0.005); 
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
          const modes = params.sgResonanceModes || ['flowerOfLife'];
          const activeModes = modes.length > 0 ? modes : ['flowerOfLife'];
          
          let totalOffsetX = 0;
          let totalOffsetY = 0;
          
          activeModes.forEach(mode => {
              if (mode === 'goldenSpiral') {
                  const offset = Math.sin(angle * 1.6180339 - t) * 2 * sVol * react;
                  totalOffsetX += Math.cos(angle) * offset;
                  totalOffsetY += Math.sin(angle) * offset;
              } else if (mode === 'quantumWave') {
                  const wave = Math.sin(n * 0.1 - t) * Math.cos(n * 0.05 + t);
                  totalOffsetX += wave * 3 * sVol * react;
                  totalOffsetY -= wave * 3 * sVol * react;
              } else if (mode === 'flowerOfLife') {
                  const hex = Math.cos(angle * 6 + t) * 2 * sVol * react;
                  totalOffsetX += Math.cos(angle) * hex;
                  totalOffsetY += Math.sin(angle) * hex;
              } else if (mode === 'torus') {
                  const fold = Math.sin(dist * 0.1 - t * 2) * 2 * sVol * react;
                  totalOffsetX += Math.cos(angle) * fold;
                  totalOffsetY += Math.sin(angle) * fold;
              }
          });
          
          px += totalOffsetX / Math.sqrt(activeModes.length);
          py += totalOffsetY / Math.sqrt(activeModes.length);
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

const CameraBackground = ({ active, store }: { active: boolean, store: any }) => {
  const { scene, gl } = useThree();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const textureRef = useRef<THREE.VideoTexture | null>(null);

  useEffect(() => {
    if (!active) {
      if (videoRef.current) {
        const stream = videoRef.current.srcObject as MediaStream;
        if (stream) {
          stream.getTracks().forEach(track => track.stop());
        }
        videoRef.current = null;
      }
      if (textureRef.current) {
        textureRef.current.dispose();
        textureRef.current = null;
      }
      scene.background = null;
      return;
    }

    const video = document.createElement('video');
    video.autoplay = true;
    video.playsInline = true;
    video.muted = true;
    videoRef.current = video;

    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      .then(stream => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        
        const texture = new THREE.VideoTexture(videoRef.current);
        texture.colorSpace = THREE.SRGBColorSpace;
        textureRef.current = texture;
        scene.background = texture;
      })
      .catch(err => {
        console.error("Error accessing camera:", err?.message || err);
      });

    return () => {
      if (videoRef.current) {
        const stream = videoRef.current.srcObject as MediaStream;
        if (stream) {
          stream.getTracks().forEach(track => track.stop());
        }
      }
      if (textureRef.current) {
        textureRef.current.dispose();
      }
      scene.background = null;
    };
  }, [active, scene, gl]);

  useFrame(() => {
    if (active && textureRef.current) {
      const session = store.getState().session;
      if (session && session.mode === 'immersive-ar') {
        scene.background = null;
      } else {
        scene.background = textureRef.current;
      }
    }
  });

  return null;
};

// Component to handle dragging the environment
const DragRotation = ({ active, targetGroupRef }: { active: boolean, targetGroupRef: React.RefObject<THREE.Group> }) => {
  const { gl } = useThree();
  const isDragging = useRef(false);
  const previousMousePosition = useRef({ x: 0, y: 0 });
  const targetRotation = useRef({ x: 0, y: 0 });
  const currentRotation = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!active) return;

    const handlePointerDown = (e: PointerEvent) => {
      isDragging.current = true;
      previousMousePosition.current = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isDragging.current) return;

      const deltaMove = {
        x: e.clientX - previousMousePosition.current.x,
        y: e.clientY - previousMousePosition.current.y
      };

      targetRotation.current.x += deltaMove.y * 0.005;
      targetRotation.current.y += deltaMove.x * 0.005;

      previousMousePosition.current = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = () => {
      isDragging.current = false;
    };

    gl.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      gl.domElement.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [active, gl.domElement]);

  useFrame(() => {
    if (!active || !targetGroupRef.current) return;
    
    // Smoothly interpolate current rotation towards target rotation
    currentRotation.current.x += (targetRotation.current.x - currentRotation.current.x) * 0.1;
    currentRotation.current.y += (targetRotation.current.y - currentRotation.current.y) * 0.1;
    
    // Apply rotation to the target group
    targetGroupRef.current.rotation.x = currentRotation.current.x;
    targetGroupRef.current.rotation.y = currentRotation.current.y;
  });

  return null;
};

const AREffects = ({ filter, intensity, getAudioMetrics }: { filter: string, intensity: number, getAudioMetrics: any }) => {
  const glitchRef = useRef<any>(null);
  const bloomRef = useRef<any>(null);
  const chromaticRef = useRef<any>(null);
  const hueRef = useRef<any>(null);
  const noiseRef = useRef<any>(null);

  useFrame((state) => {
    const metrics = getAudioMetrics(5.0, 1.0);
    const vol = metrics.volume;
    const time = state.clock.elapsedTime;

    if (filter === 'psychedelic' && hueRef.current && bloomRef.current && chromaticRef.current) {
      hueRef.current.hue = (time * 0.5) % (Math.PI * 2);
      bloomRef.current.intensity = intensity * 2 + vol * 3;
      chromaticRef.current.offset.set(0.02 * intensity + vol * 0.05, 0.02 * intensity + vol * 0.05);
    }
    
    if (filter === 'noir' && noiseRef.current) {
      noiseRef.current.blendMode.opacity.value = intensity * 0.5 + vol * 0.5;
    }

    if (filter === 'neon' && bloomRef.current && chromaticRef.current) {
      bloomRef.current.intensity = intensity * 3 + vol * 4;
      chromaticRef.current.offset.set(0.01 * intensity + vol * 0.03, 0);
    }

    if (filter === 'glitch' && glitchRef.current) {
      // Glitch is mostly handled by its own active state, but we could toggle it on loud beats
      if (vol > 0.8) {
        glitchRef.current.mode = GlitchMode.CONSTANT_WILD;
      } else {
        glitchRef.current.mode = GlitchMode.SPORADIC;
      }
    }

    if (filter === 'dream' && bloomRef.current) {
      bloomRef.current.intensity = intensity * 1.5 + vol * 2;
    }

    if (filter === 'hypnotic' && hueRef.current && chromaticRef.current && bloomRef.current) {
      hueRef.current.hue = Math.sin(time * 0.2) * Math.PI;
      chromaticRef.current.offset.set(Math.sin(time) * 0.05 * intensity * (1+vol), Math.cos(time) * 0.05 * intensity * (1+vol));
      bloomRef.current.intensity = intensity * 2 + vol * 2;
    }
  });

  if (filter === 'none') return null;

  return (
    <EffectComposer disableNormalPass={false}>
      {filter === 'psychedelic' && (
        <>
          <HueSaturation ref={hueRef} hue={Math.PI * intensity} saturation={intensity * 2} />
          <ChromaticAberration ref={chromaticRef} offset={new THREE.Vector2(0.02 * intensity, 0.02 * intensity)} />
          <Bloom ref={bloomRef} luminanceThreshold={0.2} luminanceSmoothing={0.9} height={300} intensity={intensity * 2} />
        </>
      )}
      {filter === 'noir' && (
        <>
          <ColorAverage blendFunction={BlendFunction.NORMAL} />
          <Noise ref={noiseRef} opacity={intensity * 0.5} />
          <Vignette eskil={false} offset={0.1} darkness={intensity * 1.5} />
        </>
      )}
      {filter === 'neon' && (
        <>
          <HueSaturation saturation={intensity * 1.5} />
          <Bloom ref={bloomRef} luminanceThreshold={0.1} luminanceSmoothing={0.9} height={300} intensity={intensity * 3} />
          <ChromaticAberration ref={chromaticRef} offset={new THREE.Vector2(0.01 * intensity, 0.0)} />
        </>
      )}
      {filter === 'glitch' && (
        <>
          <Glitch 
            ref={glitchRef}
            delay={new THREE.Vector2(1.5, 3.5)} 
            duration={new THREE.Vector2(0.1, 0.3)} 
            strength={new THREE.Vector2(0.1 * intensity, 0.5 * intensity)} 
            active 
          />
          <Noise opacity={intensity * 0.2} />
        </>
      )}
      {filter === 'dream' && (
        <>
          <Bloom ref={bloomRef} luminanceThreshold={0.4} luminanceSmoothing={0.9} height={300} intensity={intensity * 1.5} />
          <DepthOfField focusDistance={0} focalLength={0.02} bokehScale={2 * intensity} height={480} />
          <Vignette eskil={false} offset={0.1} darkness={intensity} />
        </>
      )}
      {filter === 'hypnotic' && (
        <>
          <HueSaturation ref={hueRef} hue={Math.PI * 0.5 * intensity} saturation={intensity} />
          <ChromaticAberration ref={chromaticRef} offset={new THREE.Vector2(0.05 * intensity, 0.05 * intensity)} />
          <Noise opacity={intensity * 0.3} />
          <Bloom ref={bloomRef} luminanceThreshold={0.1} luminanceSmoothing={0.9} height={300} intensity={intensity * 2} />
        </>
      )}
    </EffectComposer>
  );
};

const VisualizerVR: React.FC<VisualizerVRProps> = ({ params, getAudioMetrics, setParams, audioActive, toggleAudio }) => {
  const [hasOrientation, setHasOrientation] = useState(false);
  const [menuVisible, setMenuVisible] = useState(true);
  const spiralGroupRef = useRef<THREE.Group>(null);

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
        } catch (e: any) {
          console.error(e?.message || e);
        }
      }
    };
    window.addEventListener('click', requestOrientation, { once: true });
    
    return () => window.removeEventListener('deviceorientation', checkOrientation);
  }, []);

  return (
    <div className={`w-full h-full relative ${params.arMode ? 'bg-transparent' : 'bg-black'}`}>
      {params.showIndicators && (
        <div className="absolute top-4 left-4 z-50 flex gap-2">
          {!params.arMode ? (
            <button 
              onClick={() => {
                store.enterVR().catch((err) => {
                  console.error("Error entering VR:", err?.message || err);
                  alert("Realidad Virtual no está soportada en este dispositivo o no se encontró un visor VR conectado.");
                });
              }}
              className="bg-purple-600 hover:bg-purple-500 text-white px-4 py-2 rounded-lg font-bold shadow-lg"
            >
              Entrar a VR (WebXR)
            </button>
          ) : (
            <button 
              onClick={() => {
                store.enterAR().catch((err) => {
                  console.error("Error entering AR:", err?.message || err);
                  alert("Realidad Aumentada no está soportada en este dispositivo.");
                });
              }}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-lg font-bold shadow-lg"
            >
              Entrar a AR (Cámara)
            </button>
          )}
        </div>
      )}

      <Canvas 
        camera={{ position: [0, 0, params.vrDistance], fov: 75 }}
        onPointerMissed={() => setMenuVisible(v => !v)}
      >
        {!params.arMode && <color attach="background" args={['#050505']} />}
        <ambientLight intensity={0.5} />
        
        <XR store={store}>
          <group ref={spiralGroupRef}>
            <Spiral3D params={params} getAudioMetrics={getAudioMetrics} />
          </group>
          <VRMenu params={params} setParams={setParams} audioActive={audioActive} toggleAudio={toggleAudio} visible={menuVisible} />
        </XR>

        {!hasOrientation && !params.vrDragRotation && (
          <OrbitControls 
            enablePan={false} 
            enableZoom={false} 
            target={[0, 0, params.vrSymmetric ? -10 : 0]} 
          />
        )}
        {hasOrientation && !params.vrDragRotation && <DeviceOrientationControls />}
        
        <DragRotation active={params.vrDragRotation} targetGroupRef={spiralGroupRef} />
        
        <CameraUpdater distance={params.vrDistance} isSymmetric={params.vrSymmetric} />
        <StereoCamera active={params.vrSplitScreen} />
        <CameraBackground active={params.arMode} store={store} />
        
        {params.arMode && <AREffects filter={params.arFilter} intensity={params.arIntensity} getAudioMetrics={getAudioMetrics} />}
      </Canvas>
    </div>
  );
};

export default VisualizerVR;
