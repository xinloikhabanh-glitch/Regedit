const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mko', {
  getCurrent: () => ipcRenderer.invoke('mko:getCurrent'),
  apply: (settings) => ipcRenderer.invoke('mko:apply', settings),
  restoreDefaults: () => ipcRenderer.invoke('mko:restoreDefaults')
});
