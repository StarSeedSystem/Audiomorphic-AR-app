import { useEffect, useRef, useState } from 'react';

export const useAudioAnalyzer = () => {
  const [isActive, setIsActive] = useState(false);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);

  const startAudio = async () => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }

      // Resume context if suspended (browser policy)
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 4096; // Higher resolution for better bass detection
      analyserRef.current.smoothingTimeConstant = 0.88; // Smoother transition between frames

      sourceRef.current = audioContextRef.current.createMediaStreamSource(stream);
      sourceRef.current.connect(analyserRef.current);

      dataArrayRef.current = new Uint8Array(analyserRef.current.frequencyBinCount);
      
      setIsActive(true);
    } catch (err) {
      console.error("Error accessing microphone:", err);
      setIsActive(false);
    }
  };

  const stopAudio = () => {
    if (sourceRef.current) {
      sourceRef.current.disconnect();
    }
    setIsActive(false);
  };

  const getAudioMetrics = (sensitivity: number, freqRange: number): { volume: number, frequency: number } => {
    if (!analyserRef.current || !dataArrayRef.current || !isActive) {
      return { volume: 0, frequency: 0 };
    }

    analyserRef.current.getByteFrequencyData(dataArrayRef.current);

    // Limit range to relevant frequencies
    const rangeLimit = Math.floor(dataArrayRef.current.length * freqRange);
    
    let totalMagnitude = 0;
    let weightedFrequencySum = 0;
    let maxMagnitude = 0;

    // Calculate Spectral Centroid (Center of Mass of the spectrum)
    // This gives a much smoother "perceived pitch" than just finding the max bin
    for (let i = 0; i < rangeLimit; i++) {
      const val = dataArrayRef.current[i];
      
      // Filter out low-level noise to avoid color jitter in silence
      if (val > 30) { 
        totalMagnitude += val;
        weightedFrequencySum += i * val;
        if (val > maxMagnitude) maxMagnitude = val;
      }
    }

    // Normalized volume (0-1)
    // Using RMS-like approximation from average magnitude
    const average = rangeLimit > 0 ? totalMagnitude / rangeLimit : 0;
    const volume = Math.min((average / 60) * sensitivity, 1.0); 

    // Normalized frequency (0-1) based on Centroid
    // If totalMagnitude is low, keep previous frequency or default to 0 to avoid division by zero
    let frequency = 0;
    if (totalMagnitude > 0) {
      const centroidBin = weightedFrequencySum / totalMagnitude;
      frequency = centroidBin / rangeLimit;
    }

    return { volume, frequency };
  };

  return {
    isActive,
    startAudio,
    stopAudio,
    getAudioMetrics
  };
};