const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  arch: process.arch,
  getDesktopSources: () => ipcRenderer.invoke('get-desktop-sources'),
  getMediaAccessStatus: (mediaType) => ipcRenderer.invoke('get-media-access-status', mediaType),
  requestMediaAccess: (mediaType) => ipcRenderer.invoke('request-media-access', mediaType),
  toggleFullscreen: () => ipcRenderer.send('toggle-fullscreen'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  startSpatialVision: () => ipcRenderer.invoke('spatial-vision:start'),
  stopSpatialVision: () => ipcRenderer.invoke('spatial-vision:stop'),
  onSpatialVisionFrame: (callback) => {
    const listener = (_event, frame) => callback(frame);
    ipcRenderer.on('spatial-vision:frame', listener);
    return () => {
      ipcRenderer.removeListener('spatial-vision:frame', listener);
    };
  },
});
