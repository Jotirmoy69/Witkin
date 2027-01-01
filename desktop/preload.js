const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('witkinsDesktop', {
  version: ipcRenderer.sendSync('version'),
  /** Colours the strip behind the window buttons. */
  frame: (color, symbols) => ipcRenderer.send('frame', color, symbols),
  /** This computer's name, for the list of devices. */
  name: ipcRenderer.sendSync('name'),
  /** Opens the browser to sign in; answers with a code, an error, or neither. */
  signIn: (url) => ipcRenderer.invoke('sign-in', url),
  cancelSignIn: () => ipcRenderer.send('cancel-sign-in'),
  findUpdate: () => ipcRenderer.invoke('find-update'),
  downloadUpdate: async (onProgress) => {
    const report = (_event, fraction) => onProgress(fraction);
    ipcRenderer.on('update-progress', report);
    try {
      await ipcRenderer.invoke('download-update');
    } finally {
      ipcRenderer.off('update-progress', report);
    }
  },
  installUpdate: () => ipcRenderer.invoke('install-update'),
  onClosing: (finish) =>
    ipcRenderer.on('closing', async () => {
      await finish().catch(() => {});
      ipcRenderer.send('closing-done');
    }),
  /** Synchronous, like expo-file-system, which the page's file module stands in for. */
  file: (operation, ...args) => {
    const { error, value } = ipcRenderer.sendSync('file', operation, args);
    if (error) throw new Error(error);
    return value;
  },
});
