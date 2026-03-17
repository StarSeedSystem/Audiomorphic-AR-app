import React, { useState, useEffect } from 'react';
import { VisualizerParams, SacredGeometryMode, SacredGeometrySettings } from '../types';
import { Activity, Zap, Maximize, Minimize, RotateCw, Palette, Target, Music, BrainCircuit, Wind, Droplets, Waves, Shuffle, Sprout, Glasses } from 'lucide-react';

interface ControlPanelProps {
  params: VisualizerParams;
  setParams: React.Dispatch<React.SetStateAction<VisualizerParams>>;
  audioActive: boolean;
  toggleAudio: () => void;
}

const ControlPanel: React.FC<ControlPanelProps> = ({ params, setParams, audioActive, toggleAudio }) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedSgEditMode, setSelectedSgEditMode] = useState<SacredGeometryMode>('flowerOfLife');

  useEffect(() => {
    const handleFullScreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFullScreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullScreenChange);
  }, []);

  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable full-screen mode: ${err.message} (${err.name})`);
      });
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };
  
  const handleChange = (key: keyof VisualizerParams, value: number | boolean | string) => {
    // Allow any number, check for NaN to prevent crashes if field is empty temporarily
    if (typeof value === 'number' && isNaN(value)) return;
    setParams(prev => ({ ...prev, [key]: value }));
  };

  const centerSpiral = () => {
    setParams(prev => ({ ...prev, z0_r: 0, z0_i: 0 }));
  };

  const renderControl = (
    label: string, 
    key: keyof VisualizerParams, 
    min: number, 
    max: number, 
    step: number,
    icon?: React.ReactNode,
    disabled: boolean = false
  ) => (
    <div className={`mb-5 transition-opacity duration-500 ${disabled ? 'opacity-40 pointer-events-none' : 'opacity-100'}`}>
      <div className="flex justify-between items-end mb-2">
        <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2">
          {icon && <span className="text-cyan-400">{icon}</span>}
          {label}
        </label>
        <input
          type="number"
          step="any"
          value={typeof params[key] === 'number' ? Number(params[key]).toFixed(3) : params[key] as number}
          onChange={(e) => handleChange(key, parseFloat(e.target.value))}
          disabled={disabled}
          className="font-mono text-xs text-cyan-300 bg-transparent border-b border-gray-700 focus:border-cyan-500 outline-none text-right w-20 hover:border-gray-500 transition-colors"
        />
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={params[key] as number}
        onChange={(e) => handleChange(key, parseFloat(e.target.value))}
        disabled={disabled}
        className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-cyan-500 hover:accent-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
      />
    </div>
  );

  const renderSgControl = (
    label: string, 
    key: keyof SacredGeometrySettings, 
    min: number, 
    max: number, 
    step: number
  ) => {
    const value = params.sgSettings[selectedSgEditMode][key];
    return (
      <div className="mb-5 transition-opacity duration-500 opacity-100">
        <div className="flex justify-between items-end mb-2">
          <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2">
            {label}
          </label>
          <input
            type="number"
            step="any"
            value={Number(value).toFixed(3)}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              if (isNaN(val)) return;
              setParams(prev => ({
                ...prev,
                sgSettings: {
                  ...prev.sgSettings,
                  [selectedSgEditMode]: {
                    ...prev.sgSettings[selectedSgEditMode],
                    [key]: val
                  }
                }
              }));
            }}
            className="font-mono text-xs text-emerald-300 bg-transparent border-b border-gray-700 focus:border-emerald-500 outline-none text-right w-20 hover:border-gray-500 transition-colors"
          />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            setParams(prev => ({
              ...prev,
              sgSettings: {
                ...prev.sgSettings,
                [selectedSgEditMode]: {
                  ...prev.sgSettings[selectedSgEditMode],
                  [key]: val
                }
              }
            }));
          }}
          className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-emerald-500 hover:accent-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
        />
      </div>
    );
  };

  return (
    <div className="w-80 bg-gray-900/80 backdrop-blur-xl border-r border-gray-800 h-full flex flex-col shadow-2xl z-10 relative">
      <div className="p-6 border-b border-gray-800">
        <h1 className="text-xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent flex items-center gap-2">
          <Activity className="w-6 h-6 text-cyan-400" />
          AudioMorphic
        </h1>
        <p className="text-xs text-gray-500 mt-1">Recurrencia Compleja Sonora</p>
      </div>

      <div className="p-6 overflow-y-auto flex-1 custom-scrollbar">
        <div className="mb-8 space-y-3">
          <button
            onClick={toggleAudio}
            className={`w-full py-3 px-4 rounded-lg font-bold transition-all duration-300 flex items-center justify-center gap-2 ${
              audioActive 
                ? 'bg-red-500/10 text-red-400 border border-red-500/50 hover:bg-red-500/20' 
                : 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/50 hover:bg-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.3)]'
            }`}
          >
            {audioActive ? (
              <>Detener Micrófono</>
            ) : (
              <>Iniciar Micrófono</>
            )}
          </button>

          <button
            onClick={toggleFullScreen}
            className={`w-full py-3 px-4 rounded-lg font-bold transition-all duration-300 flex items-center justify-center gap-2 
              ${isFullscreen 
                ? 'bg-purple-500/10 text-purple-400 border border-purple-500/50 hover:bg-purple-500/20' 
                : 'bg-gray-800/50 text-gray-300 border border-gray-600 hover:bg-gray-700 hover:text-white'
              }`}
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
            {isFullscreen ? 'Salir de Pantalla' : 'Pantalla Completa'}
          </button>
        </div>

        <div className="space-y-6">
          
          {/* Auto Pilot Section */}
          <div className={`p-4 rounded-lg border transition-all duration-500 ${params.autoPilot ? 'bg-indigo-900/30 border-indigo-500/50 shadow-[0_0_10px_rgba(99,102,241,0.2)]' : 'bg-gray-800/40 border-gray-700/50'}`}>
             <div className="flex justify-between items-center mb-2">
               <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <BrainCircuit className={`w-4 h-4 ${params.autoPilot ? 'text-indigo-400 animate-pulse' : 'text-gray-500'}`} /> 
                Piloto Automático
              </h3>
              <div 
                 onClick={() => handleChange('autoPilot', !params.autoPilot)}
                 className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors duration-300 ${params.autoPilot ? 'bg-indigo-500 border border-indigo-400' : 'bg-gray-700 border border-gray-600'}`}
               >
                 <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-all duration-300 ${params.autoPilot ? 'left-5' : 'left-1'}`}></div>
               </div>
             </div>
             
             {params.autoPilot && (
                <div className="mt-4 pt-4 border-t border-indigo-500/30 animate-in fade-in slide-in-from-top-2 duration-500">
                    
                    {/* Mode Selector */}
                    <div className="flex bg-gray-900/50 p-1 rounded-lg mb-4 border border-indigo-500/20">
                      <button
                        onClick={() => handleChange('autoPilotMode', 'drift')}
                        className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-[9px] uppercase font-bold rounded transition-all ${
                          params.autoPilotMode === 'drift' 
                            ? 'bg-indigo-500 text-white shadow-sm' 
                            : 'text-gray-400 hover:text-gray-200'
                        }`}
                        title="Modo Aleatorio"
                      >
                        <Shuffle size={10} /> Deriva
                      </button>
                      <button
                        onClick={() => handleChange('autoPilotMode', 'harmonic')}
                        className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-[9px] uppercase font-bold rounded transition-all ${
                          params.autoPilotMode === 'harmonic' 
                            ? 'bg-indigo-500 text-white shadow-sm' 
                            : 'text-gray-400 hover:text-gray-200'
                        }`}
                        title="Teoría Musical"
                      >
                        <Waves size={10} /> Armónico
                      </button>
                      <button
                        onClick={() => {
                          handleChange('autoPilotMode', 'genesis');
                          handleChange('sgResonanceModes', ['goldenSpiral', 'flowerOfLife', 'quantumWave', 'torus']);
                        }}
                        className={`flex-1 flex items-center justify-center gap-1 py-1.5 text-[9px] uppercase font-bold rounded transition-all ${
                          params.autoPilotMode === 'genesis' 
                            ? 'bg-emerald-500 text-white shadow-sm' 
                            : 'text-gray-400 hover:text-gray-200'
                        }`}
                        title="Tratado de Unificación"
                      >
                        <Sprout size={10} /> Génesis
                      </button>
                    </div>

                    {/* Genesis/Math Display Info */}
                    {(params.autoPilotMode === 'genesis' || params.autoPilotMode === 'harmonic') && params.geometryData && (
                       <div className="mb-4 text-center p-3 bg-gray-900/50 rounded border border-gray-700/50 space-y-2">
                          
                          <div className="border-b border-gray-700/50 pb-2">
                            <span className="text-[10px] text-gray-400 uppercase tracking-widest block mb-1">Geometría Activa</span>
                            <span className="text-xs font-serif text-white font-bold block">{params.geometryData.name}</span>
                            <span className={`text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full inline-block mt-1 ${
                                params.geometryData.regime === 'primary' 
                                  ? 'bg-emerald-500/10 text-emerald-400' 
                                  : params.geometryData.regime === 'reciprocal'
                                    ? 'bg-red-500/10 text-red-400'
                                    : 'bg-blue-500/10 text-blue-400'
                            }`}>
                                Régimen {params.geometryData.regime === 'primary' ? 'Primario' : params.geometryData.regime === 'reciprocal' ? 'Recíproco' : 'Vacío'}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                              <div className="bg-gray-800/50 p-1 rounded">
                                  <div className="text-gray-500">α (Estructura)</div>
                                  <div className="text-cyan-300 font-bold">{params.geometryData.alpha.toFixed(1)}</div>
                              </div>
                              <div className="bg-gray-800/50 p-1 rounded">
                                  <div className="text-gray-500">β (Potencial)</div>
                                  <div className="text-pink-300 font-bold">{params.geometryData.beta.toFixed(2)}</div>
                              </div>
                          </div>
                       </div>
                    )}

                    {renderControl("Viscosidad", "autoViscosity", 0.01, 0.999, 0.001, <Droplets className="w-3 h-3"/>)}
                    {params.autoPilotMode === 'drift' && renderControl("Velocidad Deriva", "autoSpeed", 0.01, 1.0, 0.01, <Wind className="w-3 h-3"/>)}
                </div>
             )}

              <p className="text-[10px] text-gray-400 leading-tight mt-2">
               {params.autoPilot 
                 ? (
                    params.autoPilotMode === 'harmonic' ? 'Modo: Geometría basada en intervalos musicales y armonía.' :
                    params.autoPilotMode === 'genesis' ? 'Modo: Secuencia evolutiva del Tratado de Unificación.' :
                    'Modo: Transformación aleatoria fluida.'
                   )
                 : 'Ajuste manual completo.'}
             </p>
          </div>

          {params.autoPilot && params.autoPilotMode === 'genesis' && (
            <div className="bg-gray-800/40 p-4 rounded-lg border border-emerald-700/50 hover:bg-gray-800/60 transition-colors">
              <h3 className="text-sm font-semibold text-emerald-400 mb-4 flex items-center gap-2">
                <Sprout className="w-4 h-4" /> Geometría Sagrada
              </h3>
              
              <div className="mb-4">
                <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2 mb-2">
                  Estilos de Resonancia (Combinables)
                </label>
                <div className="grid grid-cols-2 gap-1 bg-gray-900/50 p-1 rounded-lg border border-emerald-500/20">
                  {[
                    { id: 'goldenSpiral', label: 'Espiral Áurea' },
                    { id: 'flowerOfLife', label: 'Flor de la Vida' },
                    { id: 'quantumWave', label: 'Onda Cuántica' },
                    { id: 'torus', label: 'Toroide' }
                  ].map(mode => {
                    const isActive = params.sgResonanceModes?.includes(mode.id as any);
                    return (
                      <button
                        key={mode.id}
                        onClick={() => {
                          const currentModes = params.sgResonanceModes || [];
                          let newModes;
                          if (isActive) {
                            newModes = currentModes.filter(m => m !== mode.id);
                            if (newModes.length === 0) newModes = [mode.id]; // Keep at least one
                          } else {
                            newModes = [...currentModes, mode.id];
                          }
                          handleChange('sgResonanceModes', newModes);
                        }}
                        className={`py-1.5 px-1 text-[9px] uppercase font-bold rounded transition-all ${
                          isActive 
                            ? 'bg-emerald-500 text-white shadow-sm' 
                            : 'text-gray-400 hover:text-gray-200'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mb-4">
                <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2 mb-2">
                  Modo de Dibujo
                </label>
                <div className="grid grid-cols-2 gap-1 bg-gray-900/50 p-1 rounded-lg border border-emerald-500/20">
                  <button
                    onClick={() => handleChange('sgDrawMode', 'layers')}
                    className={`py-1.5 px-1 text-[9px] uppercase font-bold rounded transition-all ${
                      params.sgDrawMode === 'layers' 
                        ? 'bg-emerald-500 text-white shadow-sm' 
                        : 'text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    Capas Infinitas
                  </button>
                  <button
                    onClick={() => handleChange('sgDrawMode', 'nodes')}
                    className={`py-1.5 px-1 text-[9px] uppercase font-bold rounded transition-all ${
                      params.sgDrawMode === 'nodes' 
                        ? 'bg-emerald-500 text-white shadow-sm' 
                        : 'text-gray-400 hover:text-gray-200'
                    }`}
                  >
                    Nodos en Espiral
                  </button>
                </div>
              </div>

              {params.sgDrawMode === 'nodes' && (
                <div className="mb-5 flex justify-between items-center">
                   <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2 cursor-pointer group">
                      <span className="group-hover:text-gray-300 transition-colors">Mostrar Nodos Emanantes</span>
                   </label>
                   <div 
                     onClick={() => handleChange('sgShowNodes', !params.sgShowNodes)}
                     className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors duration-300 ${params.sgShowNodes ? 'bg-emerald-500/50 border border-emerald-400' : 'bg-gray-700 border border-gray-600'}`}
                   >
                     <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-all duration-300 ${params.sgShowNodes ? 'left-5' : 'left-1'}`}></div>
                   </div>
                </div>
              )}

              <div className="mb-5 flex justify-between items-center">
                 <label className="text-xs uppercase tracking-wider text-emerald-400 flex items-center gap-2 cursor-pointer group">
                    <span className="group-hover:text-emerald-300 transition-colors">Resonancia Automática</span>
                 </label>
                 <div 
                   onClick={() => handleChange('sgAutoResonance', !params.sgAutoResonance)}
                   className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors duration-300 ${params.sgAutoResonance ? 'bg-emerald-500/50 border border-emerald-400' : 'bg-gray-700 border border-gray-600'}`}
                 >
                   <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-all duration-300 ${params.sgAutoResonance ? 'left-5' : 'left-1'}`}></div>
                 </div>
              </div>

              {!params.sgAutoResonance ? (
                <>
                  <div className="mb-4 mt-6">
                    <label className="text-xs uppercase tracking-wider text-emerald-400 flex items-center gap-2 mb-2">
                      Ajustes Independientes
                    </label>
                    <div className="grid grid-cols-2 gap-1 bg-gray-900/50 p-1 rounded-lg border border-emerald-500/20 mb-4">
                      {[
                        { id: 'goldenSpiral', label: 'Espiral Áurea' },
                        { id: 'flowerOfLife', label: 'Flor de la Vida' },
                        { id: 'quantumWave', label: 'Onda Cuántica' },
                        { id: 'torus', label: 'Toroide' }
                      ].map(mode => (
                        <button
                          key={`edit-${mode.id}`}
                          onClick={() => setSelectedSgEditMode(mode.id as SacredGeometryMode)}
                          className={`py-1.5 px-1 text-[9px] uppercase font-bold rounded transition-all ${
                            selectedSgEditMode === mode.id 
                              ? 'bg-emerald-600 text-white shadow-sm' 
                              : 'text-gray-400 hover:text-gray-200 bg-gray-800/50'
                          }`}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {renderSgControl("Complejidad (Nodos)", "complexity", 1, 100, 1)}
                  {renderSgControl("Distancia Conexión", "connectionSpan", 1, 100, 1)}
                  {renderSgControl("Escala (Tamaño)", "scale", 0.01, 5.0, 0.01)}
                  {renderSgControl("Opacidad Líneas", "lineOpacity", 0.0, 1.0, 0.01)}
                  {renderSgControl("Opacidad Fondo", "bgOpacity", 0.0, 1.0, 0.01)}
                  {renderSgControl("Grosor de Línea", "thickness", 0.01, 5.0, 0.01)}
                  {renderSgControl("Velocidad Flujo", "flowSpeed", -5.0, 5.0, 0.01)}
                  {renderSgControl("Reactividad Audio", "audioReactivity", 0.0, 10.0, 0.1)}
                </>
              ) : (
                <div className="mt-4 p-3 bg-emerald-900/20 border border-emerald-500/30 rounded-lg text-center">
                  <p className="text-xs text-emerald-300 italic">
                    La Resonancia Automática está controlando inteligentemente todos los parámetros geométricos en armonía con el sonido.
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="bg-gray-800/40 p-4 rounded-lg border border-purple-700/50 hover:bg-gray-800/60 transition-colors">
            <h3 className="text-sm font-semibold text-purple-400 mb-4 flex items-center gap-2">
              <Glasses className="w-4 h-4" /> Realidad Virtual
            </h3>
            
            <div className="mb-5 flex justify-between items-center">
               <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2 cursor-pointer group">
                  <span className="group-hover:text-gray-300 transition-colors">Modo VR 3D</span>
               </label>
               <div 
                 onClick={() => {
                   const newVrMode = !params.vrMode;
                   if (newVrMode) {
                     setParams(prev => ({
                       ...prev,
                       vrMode: true,
                       vrSplitScreen: false,
                       vrSymmetric: true,
                       vrDepth: 100,
                       vrRadius: 0,
                       vrThickness: 0.1,
                       vrDistance: 0
                     }));
                   } else {
                     handleChange('vrMode', false);
                   }
                 }}
                 className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors duration-300 ${params.vrMode ? 'bg-purple-500/50 border border-purple-400' : 'bg-gray-700 border border-gray-600'}`}
               >
                 <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-all duration-300 ${params.vrMode ? 'left-5' : 'left-1'}`}></div>
               </div>
            </div>

            {params.vrMode && (
              <div className="pl-4 border-l-2 border-purple-500/20 mb-4 bg-purple-500/5 rounded-r-lg pt-2 pr-2">
                <div className="mb-5 flex justify-between items-center">
                   <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2 cursor-pointer group">
                      <span className="group-hover:text-gray-300 transition-colors">Modo AR (Cámara)</span>
                   </label>
                   <div 
                     onClick={() => handleChange('arMode', !params.arMode)}
                     className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors duration-300 ${params.arMode ? 'bg-emerald-500/50 border border-emerald-400' : 'bg-gray-700 border border-gray-600'}`}
                   >
                     <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-all duration-300 ${params.arMode ? 'left-5' : 'left-1'}`}></div>
                   </div>
                </div>

                {params.arMode && (
                  <div className="mb-5">
                    <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2 mb-2">
                      Filtro AR
                    </label>
                    <select 
                      value={params.arFilter}
                      onChange={(e) => handleChange('arFilter', e.target.value)}
                      className="w-full bg-gray-900 border border-gray-700 text-cyan-300 text-xs rounded p-1 outline-none focus:border-cyan-500"
                    >
                      <option value="none">Ninguno</option>
                      <option value="psychedelic">Psicodélico</option>
                      <option value="noir">Noir (Blanco y Negro)</option>
                      <option value="neon">Neón</option>
                      <option value="glitch">Glitch</option>
                      <option value="dream">Sueño</option>
                      <option value="hypnotic">Hipnótico</option>
                    </select>
                    <div className="mt-3">
                      {renderControl("Intensidad Filtro", "arIntensity", 0.0, 1.0, 0.05)}
                    </div>
                  </div>
                )}

                <div className="mb-5 flex justify-between items-center">
                   <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2 cursor-pointer group">
                      <span className="group-hover:text-gray-300 transition-colors">Rotación Manual (Arrastrar)</span>
                   </label>
                   <div 
                     onClick={() => handleChange('vrDragRotation', !params.vrDragRotation)}
                     className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors duration-300 ${params.vrDragRotation ? 'bg-purple-500/50 border border-purple-400' : 'bg-gray-700 border border-gray-600'}`}
                   >
                     <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-all duration-300 ${params.vrDragRotation ? 'left-5' : 'left-1'}`}></div>
                   </div>
                </div>
                <div className="mb-5 flex justify-between items-center">
                   <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2 cursor-pointer group">
                      <span className="group-hover:text-gray-300 transition-colors">Pantalla Dividida</span>
                   </label>
                   <div 
                     onClick={() => handleChange('vrSplitScreen', !params.vrSplitScreen)}
                     className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors duration-300 ${params.vrSplitScreen ? 'bg-purple-500/50 border border-purple-400' : 'bg-gray-700 border border-gray-600'}`}
                   >
                     <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-all duration-300 ${params.vrSplitScreen ? 'left-5' : 'left-1'}`}></div>
                   </div>
                </div>
                <div className="mb-5 flex justify-between items-center">
                   <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2 cursor-pointer group">
                      <span className="group-hover:text-gray-300 transition-colors">Portal Infinito</span>
                   </label>
                   <div 
                     onClick={() => handleChange('vrSymmetric', !params.vrSymmetric)}
                     className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors duration-300 ${params.vrSymmetric ? 'bg-purple-500/50 border border-purple-400' : 'bg-gray-700 border border-gray-600'}`}
                   >
                     <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-all duration-300 ${params.vrSymmetric ? 'left-5' : 'left-1'}`}></div>
                   </div>
                </div>
                {renderControl("Profundidad Z", "vrDepth", 1, 100, 1)}
                {renderControl("Radio del Portal", "vrRadius", 0, 20, 0.5)}
                {renderControl("Grosor de Línea", "vrThickness", 0.1, 10, 0.1)}
                {renderControl("Desplazamiento Z", "vrDistance", -20, 20, 0.5)}
              </div>
            )}
          </div>

          <div className="bg-gray-800/40 p-4 rounded-lg border border-gray-700/50 hover:bg-gray-800/60 transition-colors">
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <Zap className="w-4 h-4 text-yellow-400" /> Interfaz
            </h3>
            <div className="mb-5 flex justify-between items-center">
               <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2 cursor-pointer group">
                  <span className="group-hover:text-gray-300 transition-colors">Mostrar Indicadores</span>
               </label>
               <div 
                 onClick={() => handleChange('showIndicators', !params.showIndicators)}
                 className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors duration-300 ${params.showIndicators ? 'bg-cyan-500/50 border border-cyan-400' : 'bg-gray-700 border border-gray-600'}`}
               >
                 <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-all duration-300 ${params.showIndicators ? 'left-5' : 'left-1'}`}></div>
               </div>
            </div>
          </div>

          <div className="bg-gray-800/40 p-4 rounded-lg border border-gray-700/50 hover:bg-gray-800/60 transition-colors">
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <Zap className="w-4 h-4 text-yellow-400" /> Reactividad
            </h3>
            {renderControl("Sensibilidad", "sensitivity", 0.1, 5.0, 0.1)}
            {renderControl("Espectro Freq", "freqRange", 0.1, 1.0, 0.05)}
            {renderControl("Persistencia", "trail", 0.01, 1.0, 0.01)}
          </div>

          <div className="bg-gray-800/40 p-4 rounded-lg border border-gray-700/50 hover:bg-gray-800/60 transition-colors">
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <Palette className="w-4 h-4 text-pink-400" /> Cromatismo
            </h3>
            
            {/* Harmonic Mode Toggle */}
            <div className="mb-5 flex justify-between items-center">
               <label className="text-xs uppercase tracking-wider text-gray-400 flex items-center gap-2 cursor-pointer group">
                  <Music className={`w-4 h-4 ${params.harmonicColor ? 'text-pink-400' : 'text-gray-600'} transition-colors`} />
                  <span className="group-hover:text-gray-300 transition-colors">Color Armónico</span>
               </label>
               <div 
                 onClick={() => handleChange('harmonicColor', !params.harmonicColor)}
                 className={`w-10 h-5 rounded-full relative cursor-pointer transition-colors duration-300 ${params.harmonicColor ? 'bg-pink-500/50 border border-pink-400' : 'bg-gray-700 border border-gray-600'}`}
               >
                 <div className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white shadow-sm transition-all duration-300 ${params.harmonicColor ? 'left-5' : 'left-1'}`}></div>
               </div>
            </div>

            {params.harmonicColor ? (
              <div className="pl-4 border-l-2 border-pink-500/20 mb-4 bg-pink-500/5 rounded-r-lg pt-2 pr-2">
                {renderControl("Sensibilidad Color", "harmonicSensitivity", 0.1, 5.0, 0.1)}
                {renderControl("Profundidad Color", "harmonicDepth", 0, 360, 10)}
              </div>
            ) : (
              <>
                {renderControl("Tono Base", "baseHue", 0, 360, 1)}
                {renderControl("Velocidad Ciclo", "hueSpeed", 0, 5, 0.1)}
              </>
            )}
            
            {renderControl("Rango Gradiente", "hueRange", 0, 360, 1)}
            {renderControl("Saturación", "saturation", 0, 100, 1)}
            {renderControl("Brillo Base", "brightness", 0, 100, 1)}
          </div>

          <div className="bg-gray-800/40 p-4 rounded-lg border border-gray-700/50 hover:bg-gray-800/60 transition-colors">
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <Maximize className="w-4 h-4 text-purple-400" /> Geometría Base
            </h3>
            {/* Auto Pilot controls K/Expansion, but Zoom and Iter are now INDEPENDENT */}
            {renderControl("Factor K (Expansión)", "k", 0.8, 1.2, 0.001, undefined, params.autoPilot)}
            
            {/* Iterations is Detail/Depth, User keeps control */}
            {renderControl("Detalle (Iteraciones)", "iter", 100, 2000, 10, undefined, false)}
            
            {/* Zoom is visual Depth, User keeps control */}
            {renderControl("Profundidad (Zoom)", "zoom", 0.001, 3.0, 0.001, undefined, false)}
          </div>

          <div className="bg-gray-800/40 p-4 rounded-lg border border-gray-700/50 hover:bg-gray-800/60 transition-colors">
            <div className="flex justify-between items-center mb-4">
               <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <RotateCw className="w-4 h-4 text-green-400" /> Transformación
              </h3>
              <button 
                onClick={centerSpiral}
                disabled={params.autoPilot}
                className={`text-[10px] bg-gray-700 hover:bg-gray-600 px-2 py-1 rounded border border-gray-600 flex items-center gap-1 transition-all ${params.autoPilot ? 'opacity-50 cursor-not-allowed' : ''}`}
                title="Restablecer coordenadas X/Y a 0"
              >
                <Target size={12} /> CENTRAR
              </button>
            </div>
            
            {renderControl("Ángulo ψ", "psi", -6.28, 6.28, 0.01, undefined, params.autoPilot)}
            {renderControl("Desplazamiento X", "z0_r", -2, 2, 0.01, undefined, params.autoPilot)}
            {renderControl("Desplazamiento Y", "z0_i", -2, 2, 0.01, undefined, params.autoPilot)}
          </div>
        </div>
      </div>
      
      <div className="p-4 border-t border-gray-800 text-center">
        <p className="font-serif italic text-gray-500 text-xs">
          Z<sub>n+1</sub> = Z<sub>n</sub> · (k · e<sup>iψ</sup>) + Z<sub>0</sub>
        </p>
      </div>
    </div>
  );
};

export default ControlPanel;