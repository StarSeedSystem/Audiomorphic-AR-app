const { app, BrowserWindow, shell, powerSaveBlocker, ipcMain, desktopCapturer, systemPreferences, protocol } = require('electron');
const path = require('path');
const fs = require('fs');
const dgram = require('dgram');
const { spawn, execFileSync } = require('child_process');

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

let mainWindow;
let powerId;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.hdr': 'application/octet-stream',
  '.task': 'application/octet-stream',
  '.tflite': 'application/octet-stream',
  '.bin': 'application/octet-stream',
};

function registerAppProtocol() {
  const distDir = path.resolve(__dirname, 'dist');

  protocol.handle('app', async (request) => {
    try {
      const reqUrl = new URL(request.url);
      let relPath = decodeURIComponent(reqUrl.pathname || '/').replace(/^\/+/, '');
      if (!relPath) relPath = 'index.html';

      let filePath = path.resolve(distDir, relPath);
      if (filePath !== distDir && !filePath.startsWith(distDir + path.sep)) {
        return new Response('Forbidden', { status: 403 });
      }

      let isValidFile = false;
      try {
        const st = await fs.promises.stat(filePath);
        isValidFile = st.isFile();
      } catch {
        isValidFile = false;
      }

      if (!isValidFile) {
        if (!path.extname(relPath)) {
          filePath = path.join(distDir, 'index.html');
        } else {
          return new Response('Not Found', {
            status: 404,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      }

      const ext = path.extname(filePath).toLowerCase();
      const mimeType = MIME_TYPES[ext] || 'application/octet-stream';
      const content = await fs.promises.readFile(filePath);

      return new Response(content, {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Cache-Control': 'no-store',
        },
      });
    } catch (err) {
      console.error('[app:// protocol error]', err);
      return new Response('Internal Server Error', { status: 500 });
    }
  });
}

let spatialVisionSocket = null;
let spatialVisionProcess = null;

function readOscString(buf, offset) {
  let end = offset;
  while (end < buf.length && buf[end] !== 0) end++;
  const str = buf.toString('utf8', offset, end);
  const next = offset + Math.ceil((end - offset + 1) / 4) * 4;
  return [str, next];
}

function decodeAppleTdOsc(buf) {
  const out = {};
  if (!buf || buf.length < 8) return out;
  if (buf.subarray(0, 7).toString('ascii') === '#bundle') {
    let offset = 16; // "#bundle\0" (8) + timetag (8)
    while (offset + 4 <= buf.length) {
      const size = buf.readInt32BE(offset);
      offset += 4;
      if (size <= 0 || offset + size > buf.length) break;
      Object.assign(out, decodeAppleTdOsc(buf.subarray(offset, offset + size)));
      offset += size;
    }
    return out;
  }
  const [addr, afterAddr] = readOscString(buf, 0);
  if (!addr.startsWith('/')) return out;
  const [tags, afterTags] = readOscString(buf, afterAddr);
  if (!tags.startsWith(',')) return out;
  let cursor = afterTags;
  const key = addr.slice(1);
  for (let i = 1; i < tags.length; i++) {
    const t = tags[i];
    if (t === 'f' && cursor + 4 <= buf.length) {
      out[key] = buf.readFloatBE(cursor);
      cursor += 4;
    } else if (t === 'i' && cursor + 4 <= buf.length) {
      out[key] = buf.readInt32BE(cursor);
      cursor += 4;
    } else if (t === 's') {
      const [, next] = readOscString(buf, cursor);
      cursor = next;
    }
  }
  return out;
}

function stopMacSpatialVision() {
  if (spatialVisionSocket) {
    try {
      spatialVisionSocket.close();
    } catch {}
    spatialVisionSocket = null;
  }
  if (spatialVisionProcess) {
    try {
      spatialVisionProcess.kill('SIGTERM');
    } catch {}
    spatialVisionProcess = null;
  }
}

async function startMacSpatialVision() {
  if (process.platform !== 'darwin') {
    return { nativeActive: false, backend: 'web-universal' };
  }
  stopMacSpatialVision();

  // 1. Escuchar el contrato OSC de ojrgb/appletd en 127.0.0.1:10002 (stream `face`: 387 canales)
  let oscActive = false;
  try {
    const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    sock.on('message', (msg) => {
      const ch = decodeAppleTdOsc(msg);
      if (!('f0_found' in ch) || !mainWindow || mainWindow.isDestroyed()) return;
      oscActive = true;
      const found = Number(ch.f0_found) > 0.5;
      const bw = Number(ch.f0_bbox_w || 0);
      const bh = Number(ch.f0_bbox_h || 0);
      const bx = Number(ch.f0_bbox_x || 0);
      const by = Number(ch.f0_bbox_y || 0);
      // Reconstruir posición 3D exacta desde puntos clave normalizados en caja (ojrgb/appletd/face_types.py)
      const lx = bx + Number(ch.f0_eye_left_x || 0.35) * bw;
      const ly = by + Number(ch.f0_eye_left_y || 0.62) * bh;
      const rx = bx + Number(ch.f0_eye_right_x || 0.65) * bw;
      const ry = by + Number(ch.f0_eye_right_y || 0.62) * bh;
      const aspect = 16 / 9;
      const sepNorm = Math.hypot((rx - lx) * aspect, ry - ly);
      const yawDeg = -Number(ch.f0_angle_y || 0);
      const pitchDeg = Number(ch.f0_angle_x || 0);
      const rollDeg = -Number(ch.f0_angle_z || 0);
      const yawCos = Math.max(0.55, Math.cos((yawDeg * Math.PI) / 180 * 0.65));
      const focalNorm = aspect / (2 * Math.tan((29 * Math.PI) / 180));
      const zM = found && sepNorm > 0.01 ? Math.max(0.22, Math.min(2.6, (0.063 * focalNorm) / (sepNorm / yawCos))) : 0.6;
      const midXNorm = (lx + rx) * 0.5;
      const midYNorm = (ly + ry) * 0.5; // origen abajo-izquierda en Vision
      const xM = found ? -(((midXNorm - 0.5) * aspect) / focalNorm) * zM : 0;
      const yM = found ? ((midYNorm - 0.5) / focalNorm) * zM : 0;

      mainWindow.webContents.send('spatial-vision:frame', {
        source: 'appletd-osc',
        found,
        personOnly: false,
        quality: Number(ch.f0_quality || ch.f0_score || (found ? 0.9 : 0)),
        xM,
        yM,
        zM,
        pitchDeg,
        yawDeg,
        rollDeg,
      });
    });
    sock.on('error', () => {});
    sock.bind(10002, '127.0.0.1');
    spatialVisionSocket = sock;
  } catch {}

  await new Promise((r) => setTimeout(r, 120));
  if (oscActive) {
    return { nativeActive: true, backend: 'appletd-osc' };
  }

  // 2. Si el paquete python `appletd` está instalado en el Mac, lanzar su sidecar oficial (`python3 -m appletd.sidecar --port 10000 --streams face`)
  try {
    execFileSync('python3', ['-c', 'import appletd'], { stdio: 'ignore', timeout: 1500 });
    const pyProc = spawn('python3', ['-m', 'appletd.sidecar', '--port', '10000', '--streams', 'face'], {
      stdio: 'ignore',
    });
    spatialVisionProcess = pyProc;
    pyProc.on('error', () => {});
    return { nativeActive: true, backend: 'appletd-osc' };
  } catch {}

  // 3. Ejecutar el sidecar nativo Apple Vision Neural Engine integrado (`build/appletd-mac-vision` universal o `scripts/appletd-mac-vision.swift`)
  try {
    const unpackedRoot = __dirname.includes('app.asar')
      ? __dirname.replace('app.asar', 'app.asar.unpacked')
      : __dirname;
    const prebuiltCandidates = [
      path.join(unpackedRoot, 'build', 'appletd-mac-vision'),
      path.join(__dirname, 'build', 'appletd-mac-vision'),
      process.resourcesPath ? path.join(process.resourcesPath, 'app.asar.unpacked', 'build', 'appletd-mac-vision') : '',
    ].filter(Boolean);
    const swiftSrcCandidates = [
      path.join(unpackedRoot, 'scripts', 'appletd-mac-vision.swift'),
      path.join(__dirname, 'scripts', 'appletd-mac-vision.swift'),
    ];
    const swiftSrc = swiftSrcCandidates.find((p) => fs.existsSync(p)) || swiftSrcCandidates[0];
    const cachedBin = path.join(app.getPath('userData'), 'appletd-mac-vision');
    let binToRun = prebuiltCandidates.find((p) => fs.existsSync(p)) || null;

    if (!binToRun && fs.existsSync(swiftSrc)) {
      let needsCompile = !fs.existsSync(cachedBin);
      if (!needsCompile) {
        const srcMtime = fs.statSync(swiftSrc).mtimeMs;
        const binMtime = fs.statSync(cachedBin).mtimeMs;
        needsCompile = srcMtime > binMtime;
      }
      if (needsCompile) {
        execFileSync('swiftc', ['-O', swiftSrc, '-o', cachedBin], { stdio: 'ignore', timeout: 25000 });
      }
      if (fs.existsSync(cachedBin)) binToRun = cachedBin;
    }

    if (binToRun) {
      stopMacSpatialVision(); // liberar socket OSC si no se usa
      const proc = spawn(binToRun, [], { stdio: ['ignore', 'pipe', 'ignore'] });
      spatialVisionProcess = proc;
      let buffer = '';
      proc.stdout.on('data', (chunk) => {
        buffer += chunk.toString('utf8');
        let idx;
        while ((idx = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (!line) continue;
          try {
            const parsed = JSON.parse(line);
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('spatial-vision:frame', parsed);
            }
          } catch {}
        }
      });
      proc.on('error', () => {});
      return { nativeActive: true, backend: 'appletd-vision' };
    }
  } catch {}

  stopMacSpatialVision();
  return { nativeActive: false, backend: 'web-universal' };
}

let ipcRegistered = false;
function registerIpcHandlers() {
  if (ipcRegistered) return;
  ipcRegistered = true;

  ipcMain.handle('spatial-vision:start', async () => {
    return startMacSpatialVision();
  });

  ipcMain.handle('spatial-vision:stop', async () => {
    stopMacSpatialVision();
    return true;
  });

  ipcMain.handle('get-media-access-status', async (_event, mediaType) => {
    if (process.platform === 'darwin') {
      const status = systemPreferences.getMediaAccessStatus(mediaType);
      return status === 'granted';
    }
    return true;
  });

  ipcMain.handle('request-media-access', async (_event, mediaType) => {
    if (process.platform === 'darwin' && (mediaType === 'camera' || mediaType === 'microphone')) {
      try {
        const status = systemPreferences.getMediaAccessStatus(mediaType);
        if (status === 'granted') return true;
        return await systemPreferences.askForMediaAccess(mediaType);
      } catch {
        return false;
      }
    }
    return true;
  });

  ipcMain.on('toggle-fullscreen', () => {
    if (mainWindow) {
      const isFullScreen = mainWindow.isFullScreen();
      mainWindow.setFullScreen(!isFullScreen);
    }
  });

  ipcMain.handle('open-external', async (_event, url) => {
    if (url && typeof url === 'string') {
      await shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('get-desktop-sources', async () => {
    try {
      const sources = await desktopCapturer.getSources({
        types: ['window', 'screen'],
        thumbnailSize: { width: 150, height: 150 },
        fetchWindowIcons: true,
      });
      return sources.map((s) => ({
        id: s.id,
        name: s.name,
        thumbnail: s.thumbnail.toDataURL(),
      }));
    } catch (err) {
      console.error('Error fetching desktop sources:', err);
      return [];
    }
  });
}

async function createWindow() {
  const userAgent =
    process.platform === 'win32'
      ? 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
      : process.platform === 'linux'
      ? 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
      : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 540,
    fullscreen: true,
    autoHideMenuBar: true,
    frame: true,
    title: 'Audiomorphic',
    backgroundColor: '#050505',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
      webSecurity: true,
    },
  });

  mainWindow.setFullScreen(true);

  mainWindow.webContents.on('before-input-event', (event, input) => {
    if ((input.key === 'F11' || (input.key === 'Escape' && mainWindow.isFullScreen())) && input.type === 'keyDown') {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
      event.preventDefault();
    }
  });

  mainWindow.webContents.setUserAgent(userAgent);
  powerId = powerSaveBlocker.start('prevent-display-sleep');

  // Clear stale Service Workers and Cache Storage so updated builds load cleanly offline
  mainWindow.webContents.session.clearCache().catch(() => {});
  mainWindow.webContents.session.clearStorageData({ storages: ['serviceworkers', 'cachestorage'] }).catch(() => {});

  let didFallbackToFile = false;
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    if (!didFallbackToFile && errorCode !== -3 && validatedURL && validatedURL.startsWith('app://')) {
      didFallbackToFile = true;
      console.warn(`[Audiomorphic] app:// failed (${errorCode}: ${errorDescription}), falling back to local file.`);
      mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html')).catch(() => {});
    }
  });

  mainWindow.loadURL('app://audiomorphic/index.html', { userAgent });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const isAuthPopup =
      url.includes('firebaseapp.com') ||
      url.includes('accounts.google.com') ||
      url.includes('googleapis.com') ||
      url.includes('firebase.google.com') ||
      url.includes('auth.google.com') ||
      url.includes('supabase.co');

    if (isAuthPopup) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          autoHideMenuBar: true,
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
          },
        },
      };
    }

    const isLocalOrigin =
      url.startsWith('app://') ||
      url.startsWith('file://') ||
      url.includes('localhost') ||
      url.includes('127.0.0.1');

    if (url.startsWith('http') && !isLocalOrigin) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isLocalOrigin =
      url.startsWith('app://') ||
      url.startsWith('file://') ||
      url.includes('localhost') ||
      url.includes('127.0.0.1');
    const isAuthRedirect =
      url.includes('firebaseapp.com') ||
      url.includes('accounts.google.com') ||
      url.includes('googleapis.com') ||
      url.includes('firebase.googleapis.com') ||
      url.includes('supabase.co');

    if (url.startsWith('http') && !isLocalOrigin && !isAuthRedirect) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  const allowedPermissions = [
    'media', 'camera', 'microphone', 'display-capture', 'notifications',
    'speaker-selection', 'audio-capture', 'video-capture', 'midi', 'midi-sysex',
    'pointerLock', 'fullscreen', 'window-management', 'device-info', 'background-sync',
    'accessibility-events', 'sensors', 'gyroscope', 'accelerometer', 'magnetometer',
    'ambient-light-sensor', 'idle-detection',
  ];

  mainWindow.webContents.session.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(allowedPermissions.includes(permission));
  });

  mainWindow.webContents.session.setPermissionCheckHandler((_webContents, permission) => {
    return allowedPermissions.includes(permission);
  });

  if (mainWindow.webContents.session.on) {
    mainWindow.webContents.session.on('select-audio-output', (_event, audioOutputDevices, callback) => {
      callback(audioOutputDevices[0]?.deviceId || '');
    });
  }

  if (mainWindow.webContents.session.setDisplayMediaRequestHandler) {
    mainWindow.webContents.session.setDisplayMediaRequestHandler((_request, callback) => {
      desktopCapturer.getSources({ types: ['screen', 'window'] })
        .then((sources) => {
          if (sources.length > 0) {
            callback({ video: sources[0], audio: 'loopback' });
          } else {
            callback({});
          }
        })
        .catch((err) => {
          console.error('DisplayMedia handler error:', err);
          callback({});
        });
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (powerId && powerSaveBlocker.isStarted(powerId)) {
      powerSaveBlocker.stop(powerId);
    }
  });
}

// Enable WebXR, Generic Hardware Sensors (gyroscope/accelerometer on Windows/Linux/macOS), hardware acceleration and autoplay policies
app.commandLine.appendSwitch('enable-webxr');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('enable-features', 'WebXR,WebXRIncubations,GenericSensorExtraClasses,AudioServiceOutOfProcess,SpeakerSelection,WebRTCPipeWireCapturer,VaapiVideoDecoder');

if (process.platform === 'linux') {
  app.commandLine.appendSwitch('alsa-output-device', 'default');
  app.commandLine.appendSwitch('enable-audio-service-sandbox');
  app.commandLine.appendSwitch('enable-raw-audio-capture');
  app.commandLine.appendSwitch('ozone-platform-hint', 'auto');
}

app.whenReady().then(async () => {
  registerAppProtocol();
  registerIpcHandlers();

  // La ventana se abre primero: esperar los permisos antes dejaba la app sin ventana hasta responderlos.
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });

  if (process.platform === 'darwin') {
    try {
      const micStatus = systemPreferences.getMediaAccessStatus('microphone');
      if (micStatus !== 'granted') {
        await systemPreferences.askForMediaAccess('microphone');
      }
      const camStatus = systemPreferences.getMediaAccessStatus('camera');
      if (camStatus !== 'granted') {
        await systemPreferences.askForMediaAccess('camera');
      }
      const screenStatus = systemPreferences.getMediaAccessStatus('screen');
      console.log('Screen Recording Access Status:', screenStatus);
    } catch (err) {
      console.error('SystemPreferences error:', err);
    }
  }
});

app.on('will-quit', () => {
  stopMacSpatialVision();
});

app.on('window-all-closed', () => {
  stopMacSpatialVision();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
