export interface VisualizerParams {
  k: number;          // Base expansion factor
  psi: number;        // Base rotation angle
  z0_r: number;       // Complex constant Real part
  z0_i: number;       // Complex constant Imaginary part
  iter: number;       // Number of iterations per frame
  zoom: number;       // Visual scale (Normalized relative to screen size)
  sensitivity: number;// Audio reactivity sensitivity
  freqRange: number;  // Spectrum sampling range
  hueSpeed: number;   // Color cycling speed
  trail: number;      // Persistence/Trail effect (0-1)
  
  // Color Params
  baseHue: number;    // Starting Hue (0-360)
  hueRange: number;   // Gradient spread (0-360)
  saturation: number; // 0-100%
  brightness: number; // 0-100%
  harmonicColor: boolean; // Sync color with frequency
  harmonicSensitivity: number; // How much frequency impacts color
  harmonicDepth: number; // Range of color swing
  
  // Automation
  autoPilot: boolean; // Automatically morph parameters
  autoViscosity: number; // 0.0 (Water/Fast) to 1.0 (Honey/Slow) - Smoothness
  autoSpeed: number; // Speed of the base pattern drift
}

export const DEFAULT_PARAMS: VisualizerParams = {
  k: 1.00,            // 1.0 = Perfect Circle/Stability
  psi: 2.399,         // Golden Angle default
  z0_r: 0.0,          // 0.0 = Perfectly Centered
  z0_i: 0.0,          // 0.0 = Perfectly Centered
  iter: 700,
  zoom: 0.30,         // Size relative to screen min dimension
  sensitivity: 1.5,
  freqRange: 0.5,
  hueSpeed: 0.2,
  trail: 0.35,        // High trails for smooth flow
  
  baseHue: 200,
  hueRange: 60,
  saturation: 90,
  brightness: 50,
  harmonicColor: false,
  harmonicSensitivity: 1.0,
  harmonicDepth: 120,
  
  autoPilot: false,
  autoViscosity: 0.96, // Very high viscosity for cinematic smoothness
  autoSpeed: 0.1
};

export interface AudioMetrics {
  volume: number;     // 0 - 1 normalized
  frequency: number;  // 0 - 1 normalized (centroid or dominant)
}