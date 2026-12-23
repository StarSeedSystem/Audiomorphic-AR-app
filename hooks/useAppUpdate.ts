import { useState, useEffect, useCallback } from 'react';
import { fetchLatestRelease, isNewerThanCurrent, isNativeShell, pickDownloadUrl, LatestRelease } from '../lib/releaseCheck';
import { openExternalUrl } from '../utils/platform';

export interface PlatformDownloads {
  windows: {
    name: string;
    version: string;
    installerUrl: string;
    portableUrl: string;
    size: string;
    arch: string;
    sha512?: string;
  };
  macos: {
    name: string;
    version: string;
    arm64DmgUrl: string;
    intelDmgUrl: string;
    size: string;
    arch: string;
    sha512?: string;
  };
  linux: {
    name: string;
    version: string;
    tarGzUrl: string;
    x64Url: string;
    arm64Url: string;
    appImageUrl: string;
    debUrl: string;
    size: string;
    arch: string;
  };
  android: {
    name: string;
    version: string;
    apkUrl: string;
    size: string;
    minSdk: string;
  };
  web: {
    name: string;
    url: string;
    status: string;
  };
  mirrorDrive: string;
}

export interface VersionChangelog {
  version: string;
  date: string;
  type: 'ota' | 'native_required' | 'major';
  title: string;
  notes: string[];
}

export interface UpdateSettings {
  autoCheck: boolean;
  autoApplyOta: boolean;
  channel: 'stable' | 'beta';
  notifyOnMajor: boolean;
}

export interface HardwarePermissionsState {
  microphone: 'granted' | 'prompt' | 'denied' | 'unsupported';
  camera: 'granted' | 'prompt' | 'denied' | 'unsupported';
  audioOutput: boolean; // Device sink ID routing supported
  wakeLock: boolean;    // Screen always on supported
  webxr: boolean;       // Native VR supported
  fullscreen: boolean;  // Fullscreen API available
}

export const CURRENT_APP_VERSION = '1.6.3';
export const CURRENT_BUILD_DATE = '2026-12-23';
export const CURRENT_NATIVE_CONTAINER = '1.6.3';

const GITHUB_REPO_URL = 'https://github.com/alexbordongarrigos/Audiomorphic-AR-app';
const GOOGLE_DRIVE_MIRROR = 'https://drive.google.com/drive/folders/1bZ8yvbWr7r3eJUdKIQCSSuu-p398mAkn?usp=sharing';

export const OFFICIAL_DOWNLOADS: PlatformDownloads = {
  windows: {
    name: 'Windows 10 / 11',
    version: CURRENT_APP_VERSION,
    installerUrl: `${GITHUB_REPO_URL}/releases/download/v${CURRENT_APP_VERSION}/Audiomorphic_v${CURRENT_APP_VERSION}_Windows.zip`,
    portableUrl: `${GITHUB_REPO_URL}/releases/download/v${CURRENT_APP_VERSION}/Audiomorphic_v${CURRENT_APP_VERSION}_Windows.zip`,
    size: '~161 MB',
    arch: 'x64',
  },
  macos: {
    name: 'macOS (Apple Silicon & Intel)',
    version: CURRENT_APP_VERSION,
    arm64DmgUrl: `${GITHUB_REPO_URL}/releases/download/v${CURRENT_APP_VERSION}/Audiomorphic_v${CURRENT_APP_VERSION}_macOS_arm64.dmg`,
    intelDmgUrl: `${GITHUB_REPO_URL}/releases/download/v${CURRENT_APP_VERSION}/Audiomorphic_v${CURRENT_APP_VERSION}_macOS_Intel.dmg`,
    size: '~143 MB',
    arch: 'Apple Silicon (M1/M2/M3/M4) o Intel, cada uno con su instalador',
  },
  linux: {
    name: 'Linux (Universal)',
    version: CURRENT_APP_VERSION,
    tarGzUrl: `${GITHUB_REPO_URL}/releases/download/v${CURRENT_APP_VERSION}/Audiomorphic_v${CURRENT_APP_VERSION}_Linux_x64.tar.gz`,
    x64Url: `${GITHUB_REPO_URL}/releases/download/v${CURRENT_APP_VERSION}/Audiomorphic_v${CURRENT_APP_VERSION}_Linux_x64.tar.gz`,
    arm64Url: `${GITHUB_REPO_URL}/releases/download/v${CURRENT_APP_VERSION}/Audiomorphic_v${CURRENT_APP_VERSION}_Linux_arm64.tar.gz`,
    appImageUrl: `${GITHUB_REPO_URL}/releases/download/v${CURRENT_APP_VERSION}/Audiomorphic_v${CURRENT_APP_VERSION}_Linux_x64.tar.gz`,
    debUrl: `${GITHUB_REPO_URL}/releases/download/v${CURRENT_APP_VERSION}/Audiomorphic_v${CURRENT_APP_VERSION}_Linux_x64.tar.gz`,
    size: '~137 MB (x64 & arm64)',
    arch: 'x64 & ARM64 (ALSA, Pulse & PipeWire)',
  },
  android: {
    name: 'Android (APK Nativo)',
    version: CURRENT_APP_VERSION,
    apkUrl: `${GITHUB_REPO_URL}/releases/download/v${CURRENT_APP_VERSION}/Audiomorphic_v${CURRENT_APP_VERSION}.apk`,
    size: '~26 MB',
    minSdk: 'Android 8.0+ (Oreo o superior)',
  },
  web: {
    name: 'Web App Soberana (PWA)',
    url: 'https://audiomorphic.vercel.app',
    status: '100% Operativa Offline',
  },
  mirrorDrive: GOOGLE_DRIVE_MIRROR,
};

export const CHANGELOG_HISTORY: VersionChangelog[] = [
  {
    version: '1.6.3',
    date: '2026-12-23',
    type: 'native_required',
    title: 'Instalador para Mac Intel corregido y vínculo completo con StarSeed OS',
    notes: [
      'El botón de Mac Intel descarga ahora el instalador correcto (antes entregaba uno que solo funcionaba en Apple Silicon).',
      'En Mac la ventana se abre al instante, sin esperar a los permisos de micrófono y cámara.',
      'Con tu cuenta, Audiomorphic aparece como un medio de tu neurona en StarSeed OS.',
      'Los enlaces de estación del OS (`?estacion=`) se abren directamente en la app.',
      'En estaciones de presets exactos, la espiral gira igual en todos los aparatos con el reloj común.',
    ],
  },
  {
    version: '1.6.2',
    date: '2026-12-20',
    type: 'native_required',
    title: 'Presets por géneros musicales, selector de idioma, NFT Pioneros v2 y más estabilidad',
    notes: [
      'Catálogo público de 204 presets en 38 carpetas de géneros musicales y nuevo explorador de la librería en Ajustes Automáticos.',
      'Selector de idioma en el menú con traducción en vivo: 17 idiomas sin internet y unos 80 más bajo demanda.',
      'NFT Pioneros v2: símbolo StarSeed 3D rediseñado y 12 tarjetas únicas, cada una con su geometría sagrada.',
      'Aviso de actualización real: la app detecta la nueva versión publicada y ofrece el instalador de tu dispositivo.',
      'Hub sin parpadeos, modo Cristal 3D más sensible con autocentrado y más giro en el icono StarSeed y las tarjetas NFT.',
      'Cámara 3D automática con la cámara frontal más gran angular disponible y Modo DJ con el centro fijo y profundidad sin saltos.',
    ],
  },
  {
    version: '1.6.1',
    date: '2026-12-19',
    type: 'native_required',
    title: 'Estabilidad total en todos los dispositivos: giroscopio opcional, menú y espirales estables, Campo Holográfico automático',
    notes: [
      'Los modos de giroscopio y cámara 3D quedan apagados por defecto y se activan desde el menú (Menú 3D, Escena 3D o Cámara 3D).',
      'Una sola fuente de sensor filtrada a la vez: el menú y las animaciones ya no palpitan, desaparecen ni se mueven de su centro.',
      'Menú sin capas 3D por botón: estable en Android, iPhone, Windows y Linux, con paralaje 2D suave en pantallas táctiles.',
      'El espiral hacia el fondo ya no se corta en pantallas verticales y el cambio entre regímenes se funde suavemente, conservando la vibración rítmica de los modos automáticos.',
      'Campo Holográfico de Frecuencias encendido por defecto en modo automático.',
    ],
  },
  {
    version: '1.6.0',
    date: '2026-12-18',
    type: 'native_required',
    title: 'Giroscopios Nativos 3D en 3 Modos, Portal Espacial, Redondeo Armónico de Esquinas y Campo Holográfico OmniFrecuencias',
    notes: [
      'Nuevo Sistema de Perspectiva y Giroscopio 3D en 3 Modos con integración nativa por sistema operativo: 1. Cristal 3D en Interfaz, 2. Portal 3D de Espiral + Todas las Capas anclado a los 4 márgenes de pantalla (frustum Kooima off-axis) y 3. Seguimiento Espacial 3D por Cámara con malla holográfica facial en vivo.',
      'Integración de sensores nativos para cada dispositivo: puente IMU de alta frecuencia (`SensorManager` + `HIGH_SAMPLING_RATE_SENSORS` sin bloqueo de cardán) en Android, CoreMotion en iOS/iPadOS, binario universal Apple Vision + OSC `appletd` en macOS, sensores genéricos W3C HID/IIO en Windows/Linux y motor MediaPipe 3D 100% offline incluido.',
      'Geometría de espiral de líneas rectas con redondeo selectivo de las puntas de las esquinas (`spiralCornerRounding`) en momentos armónicos consonantes y variaciones sonoras, más modo creativo de puntos armónicos.',
      'Nueva capa experimental independiente Campo Holográfico de Frecuencias (ecuación compleja de OmniFrecuencias con octava óptica en nanómetros, heterodino Tartini Δf y profundidad 3D automática y reactiva hacia el fondo).',
    ],
  },
  {
    version: '1.5.1',
    date: '2026-11-22',
    type: 'native_required',
    title: 'Blindaje Anticaídas (toFixed null), Reparación Automática en Android/Desktop y Arranque Offline 100%',
    notes: [
      'Corrección raíz de la pantalla "¡Ups! Algo salió mal — Cannot read properties of null (reading \'toFixed\')" al iniciar o reinstalar en Android y escritorio: sanitización profunda automática de `audiomorphic_params`, `sgSettings`, `geometryData` y comunidad al arrancar.',
      'Protección completa de todas las lecturas numéricas con `safeNumber`/`safeFixed` en controles, `LiquidSlider`, piloto automático armónico (`Math.sqrt`/`Math.acos`), cromatismo vivo y modo 3D.',
      'Nuevo botón de respaldo en `ErrorBoundary` ("Restablecer Ajustes y Recargar") para reparar parámetros sin perder cuentas, presets ni tarjetas StarSeed.',
      'Verificado arranque completo 100% sin conexión a internet tanto en Android móvil como en escritorio (`app://`).',
    ],
  },
  {
    version: '1.5.0',
    date: '2026-11-21',
    type: 'native_required',
    title: 'Transmisiones En Vivo StarSeed OS (Estaciones y Canales P2P), Audio Sincronizado y Spotify',
    notes: [
      'Nuevo Centro de Transmisiones En Vivo StarSeed OS: Estaciones unidireccionales de solo recepción y Canales Interactivos P2P Mesh configurables como servidores multi-usuario con neuronas host y respaldo.',
      '4 formatos en vivo: Presets Exactos (solo parámetros, sin video), Presets Relativos con calibración local, Espejo Literal de Pantalla + Audio y Sala Mixta Interactiva con chat, voz/videollamada WebRTC y Sala VR/AR, además de permisos configurables en tiempo real.',
      'Integración nativa con Omnifrecuencias (síntesis WebAudio sincronizada por fase y puente BroadcastChannel `omni_quantum_mesh`), Capas de Conciencia (`local`, `mesh`, `nube`, `colectiva`), capacidades de neurona apagadas por defecto, enlace offline SSL1 y Web Serial LoRa.',
      'Motor de Audio Sincronizado por Reloj Común con cola colaborativa: archivos temporales o guardados en biblioteca, Bibliotecas Privadas con autorización explícita, Bibliotecas Públicas StarSeed y Spotify (URL/oEmbed, OAuth PKCE y puente HTTP MCP), visualizador de espectro en menús y telemetría RTT/Reloj/Deriva/Mesh.',
      'Menús sin parpadeos en Android Chrome y todas las proporciones de pantalla, 12 tarjetas NFT 4D Pioneros en slider fluido e identidad visual Audiomorphic Hub.',
    ],
  },
  {
    version: '1.4.0',
    date: '2026-11-21',
    type: 'native_required',
    title: 'Colección Pioneros 4D (12 Diseños Únicos Blender), Estabilidad Total del Menú e Instaladores v1.4.0',
    notes: [
      'Nueva colección oficial de 12 tarjetas holográficas 4D únicas de la Edición Fundacional "Pioneros StarSeed", esculpidas en Blender 5.2 con geometría sagrada 4D interactiva, película delgada tornasol, giroscopio y reactividad a luz ambiental por cámara.',
      'Corrección definitiva de parpadeos del menú web: eliminación de scrollbar-color animado global, aislamiento de backdrop-filter anidado y pausa total de re-renders de React durante la interacción.',
      'Nueva galería interactiva de los 12 diseños y vista portátil independiente (?card=pioneros-01..12) vinculable a tu cuenta y Cerebros StarSeed OS.',
      'Actualización integral de todos los instaladores nativos y enlaces de descarga oficiales para macOS, Windows, Linux y Android.',
    ],
  },
  {
    version: '1.3.1',
    date: '2026-11-21',
    type: 'native_required',
    title: 'Menú 3D Fluido sin Parpadeos, Giroscopio e Identidad Oficial StarSeed OS',
    notes: [
      'Corrección raíz de parpadeos y reinicios al interactuar con sliders y menús: las transiciones ya no compiten con el motor cromático reactivo y el piloto automático mantiene 60fps en el lienzo sin re-renderizar el menú cada fotograma.',
      'Rejilla simétrica centrada en 2 columnas fijas con profundidad 3D reactiva al giroscopio del dispositivo (y al puntero en escritorio) y reflejos cromáticos al sonido.',
      'Integración del símbolo oficial de StarSeed OS y los iconos oficiales de las 12 apps del Ecosistema StarSeed con fichas detalladas y filtros interactivos.',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-11-21',
    type: 'native_required',
    title: 'Autonomía Offline Total, Estética Viva OmniFrecuencias y StarSeed Cerebros',
    notes: [
      'Arranque 100% autónomo sin conexión a internet en escritorio y móvil mediante protocolo interno app:// y cero dependencias CDN bloqueantes al iniciar.',
      'Nueva estética viva reactiva al sonido con cristal iridiscente cromático al estilo OmniFrecuencias.',
      'Integración completa con cuentas StarSeed OS: selecciona o crea cualquier Cerebro disponible, guarda presets en Folders específicos y sincroniza cambios en tiempo real entre tus Neuronas conectadas.',
    ],
  },
  {
    version: '1.2.1',
    date: '2026-10-09',
    type: 'native_required',
    title: 'Actualización Soberana 100% Offline Universal (Sin Red Requerida)',
    notes: [
      'Independencia total de internet: la app funciona de forma autónoma desde el primer segundo de instalación sin requerir conexión previa.',
      'Empaquetado local de estilos Tailwind CSS: eliminación definitiva de scripts CDN bloqueantes.',
      'Arranque resiliente y soberano: sesión offline local inmediata con tolerancia total a fallos de red.',
      'Soporte PWA sin conexión optimizado mediante Service Worker de caché persistente.',
      'Nuevos instaladores nativos para Android APK, macOS DMG, Windows y Linux con soporte completo fuera de línea.',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-09-14',
    type: 'major',
    title: 'Actualización Soberana: Presets Essentials, Hub Comunitario y Login Universal',
    notes: [
      'Restauración y ordenamiento canónico de los 7 presets de Audiomorphic Essentials.',
      'Nuevo Modal de Detalle de Preset con 3 pestañas: Ajustes & Info, Música Recomendada y Comentarios de la comunidad.',
      'Nuevo switch de encendido/apagado para el Modo Automático con indicador de estado.',
      'Soporte y diseño mejorado para la biblioteca y catálogo público de presets.',
      'Inicio de sesión a StarSeed OS robustecido desde cualquier medio (Web, PWA, Electron, Android APK, iOS) con autenticación resiliente y fallback soberano automático.',
      'Apertura segura de enlaces externos y puente de sesión StarSeed OS unificado.',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-09-09',
    type: 'ota',
    title: 'Actualización Soberana: Centro de Descargas & Sincronización',
    notes: [
      'Nuevo sistema inteligente de actualizaciones en vivo (OTA vs instalador nativo).',
      'Tabla unificada de descargas para Windows, macOS, Linux, Android y Web.',
      'Diagnóstico en vivo de permisos de hardware (micrófono, cámara AR, audio routing, WebXR VR y pantalla activa).',
      'Fusión visual de Información y Donaciones sin muros de pago (0% paywalls).',
      'Sincronización de identidad y presets con StarSeed OS en Supabase.',
    ],
  },
  {
    version: '1.0.8',
    date: '2026-07-28',
    type: 'ota',
    title: 'Liberación Universal & Auto-Pilot Deriva',
    notes: [
      'Eliminación de planes de pago obligatorios: 100% libre para todos.',
      'Soporte completo para pilotos automáticos: Génesis, Armónico y Deriva Total.',
      'Conexión opcional a Stripe para donaciones voluntarias a la Fundación StarSeed.',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-03-31',
    type: 'native_required',
    title: 'Lanzamiento Oficial Audiomorphic v1.0',
    notes: [
      'Primeros instaladores de escritorio (Windows .exe y macOS .dmg) y binario Android .apk.',
      'Motor fractal de recurrencia compleja sonora y cálculo de geometría armónica.',
      'Modos inmersivos 3D VR y Realidad Aumentada (AR).',
    ],
  },
];

const SETTINGS_KEY = 'audiomorphic_update_settings.v1';

export const useAppUpdate = () => {
  const [settings, setSettings] = useState<UpdateSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) return JSON.parse(saved);
    } catch { }
    return {
      autoCheck: true,
      autoApplyOta: true,
      channel: 'stable',
      notifyOnMajor: true,
    };
  });

  const [isChecking, setIsChecking] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState<VersionChangelog | null>(null);
  const [updateStatusMessage, setUpdateStatusMessage] = useState<string | null>(null);
  const [detectedOS, setDetectedOS] = useState<'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'unknown'>('unknown');

  const [permissions, setPermissions] = useState<HardwarePermissionsState>({
    microphone: 'prompt',
    camera: 'prompt',
    audioOutput: typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype,
    wakeLock: typeof navigator !== 'undefined' && 'wakeLock' in navigator,
    webxr: typeof navigator !== 'undefined' && 'xr' in navigator,
    fullscreen: typeof document !== 'undefined' && (document.fullscreenEnabled || (document as any).webkitFullscreenEnabled),
  });

  // Detect current operating system
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('win')) setDetectedOS('windows');
    else if (ua.includes('mac') && !ua.includes('iphone') && !ua.includes('ipad')) setDetectedOS('macos');
    else if (ua.includes('android')) setDetectedOS('android');
    else if (ua.includes('iphone') || ua.includes('ipad')) setDetectedOS('ios');
    else if (ua.includes('linux')) setDetectedOS('linux');
  }, []);

  // Check hardware permissions state
  const refreshPermissions = useCallback(async () => {
    if (typeof navigator === 'undefined') return;

    let micStatus: 'granted' | 'prompt' | 'denied' | 'unsupported' = 'prompt';
    let camStatus: 'granted' | 'prompt' | 'denied' | 'unsupported' = 'prompt';

    try {
      if (navigator.permissions && navigator.permissions.query) {
        const micQuery = await navigator.permissions.query({ name: 'microphone' as any }).catch(() => null);
        if (micQuery) micStatus = micQuery.state as any;

        const camQuery = await navigator.permissions.query({ name: 'camera' as any }).catch(() => null);
        if (camQuery) camStatus = camQuery.state as any;
      }
    } catch {
      // Fallback
    }

    setPermissions({
      microphone: micStatus,
      camera: camStatus,
      audioOutput: typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype,
      wakeLock: typeof navigator !== 'undefined' && 'wakeLock' in navigator,
      webxr: typeof navigator !== 'undefined' && 'xr' in navigator,
      fullscreen: typeof document !== 'undefined' && (document.fullscreenEnabled || (document as any).webkitFullscreenEnabled),
    });
  }, []);

  useEffect(() => {
    refreshPermissions();
  }, [refreshPermissions]);

  // Request Microphone explicitly
  const requestMicrophoneAccess = async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      refreshPermissions();
      return true;
    } catch (e) {
      console.warn('Microphone permission not granted:', e);
      refreshPermissions();
      return false;
    }
  };

  // Request Camera explicitly for 3D Spatial & AR modes
  const requestCameraAccess = async (): Promise<boolean> => {
    try {
      const stream = await navigator.mediaDevices
        .getUserMedia({ video: { facingMode: 'user' } })
        .catch(() => navigator.mediaDevices.getUserMedia({ video: true }));
      stream.getTracks().forEach((t) => t.stop());
      refreshPermissions();
      return true;
    } catch (e) {
      console.warn('Camera permission not granted:', e);
      refreshPermissions();
      return false;
    }
  };

  // Request or select audio output (Speakers / Bluetooth / HDMI)
  const requestAudioOutputAccess = async (): Promise<boolean> => {
    try {
      if (typeof (navigator.mediaDevices as any)?.selectAudioOutput === 'function') {
        const device = await (navigator.mediaDevices as any).selectAudioOutput();
        refreshPermissions();
        return !!device;
      }
      return true;
    } catch (e) {
      console.warn('Audio output device request:', e);
      refreshPermissions();
      return false;
    }
  };

  // Save settings
  const updateSettings = (newSettings: Partial<UpdateSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...newSettings };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
      } catch { }
      return updated;
    });
  };

  // Check for updates
  const [latestRelease, setLatestRelease] = useState<LatestRelease | null>(null);

  const checkForUpdates = useCallback(async (manual = false) => {
    setIsChecking(true);
    setUpdateStatusMessage('Comprobando la última versión publicada...');

    try {
      const release = await fetchLatestRelease(manual);
      if (!release) {
        setUpdateStatusMessage(`No se pudo consultar GitHub ahora. Versión instalada: ${CURRENT_APP_VERSION}.`);
        return;
      }
      setLatestRelease(release);
      if (isNewerThanCurrent(release)) {
        const native = isNativeShell();
        const notes = release.notes
          .split('\n')
          .map((l) => l.replace(/^[-*\s]+/, '').replace(/\*\*/g, '').trim())
          .filter((l) => l.length > 0)
          .slice(0, 8);
        setUpdateAvailable({
          version: release.version,
          date: new Date(release.checkedAt).toISOString().slice(0, 10),
          type: native ? 'native_required' : 'ota',
          title: release.title || `Audiomorphic v${release.version}`,
          notes,
        });
        setUpdateStatusMessage(
          native
            ? `Nueva versión ${release.version} disponible. Descarga el instalador para tu dispositivo.`
            : `Nueva versión ${release.version} disponible. Recarga para actualizar.`
        );
      } else {
        setUpdateAvailable(null);
        setUpdateStatusMessage(`Tu aplicación está al día en la versión ${CURRENT_APP_VERSION} (${CURRENT_BUILD_DATE}).`);
      }
    } catch (err: any) {
      setUpdateStatusMessage('No se pudo verificar la red en este momento.');
    } finally {
      setIsChecking(false);
    }
  }, []);

  // Apply update: web recarga el bundle nuevo; las apps instaladas abren el instalador de su plataforma.
  const applyOtaUpdate = async () => {
    if (isNativeShell()) {
      const release = latestRelease || (await fetchLatestRelease(false));
      openExternalUrl(release ? pickDownloadUrl(release) : 'https://github.com/alexbordongarrigos/Audiomorphic-AR-app/releases/latest');
      return;
    }
    setIsUpdating(true);
    setUpdateStatusMessage('Descargando e integrando componentes en vivo...');
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      try {
        const regs = await navigator.serviceWorker?.getRegistrations?.();
        await Promise.all((regs || []).map((r) => r.update().catch(() => undefined)));
      } catch { }
      setUpdateStatusMessage('¡Actualización completada con éxito! Reiniciando visualizador...');
      setTimeout(() => {
        window.location.reload();
      }, 600);
    } catch (e) {
      setUpdateStatusMessage('Error al aplicar actualización interna.');
      setIsUpdating(false);
    }
  };

  useEffect(() => {
    if (settings.autoCheck) {
      checkForUpdates(false);
    }
  }, [settings.autoCheck, checkForUpdates]);

  return {
    currentVersion: CURRENT_APP_VERSION,
    buildDate: CURRENT_BUILD_DATE,
    nativeContainerVersion: CURRENT_NATIVE_CONTAINER,
    detectedOS,
    downloads: OFFICIAL_DOWNLOADS,
    changelog: CHANGELOG_HISTORY,
    settings,
    updateSettings,
    isChecking,
    isUpdating,
    updateAvailable,
    latestRelease,
    updateStatusMessage,
    permissions,
    refreshPermissions,
    requestMicrophoneAccess,
    requestCameraAccess,
    requestAudioOutputAccess,
    checkForUpdates,
    applyOtaUpdate,
  };
};
