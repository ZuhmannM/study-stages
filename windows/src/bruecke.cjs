// Einzige Verbindung zwischen den Fenstern und dem Hauptprozess.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('studystages', {
  sende: (kanal, wert) => ipcRenderer.send(kanal, wert),
  hoere: (kanal, tu) => ipcRenderer.on(kanal, (_, wert) => tu(wert)),
  musik: (name) => ipcRenderer.invoke('musik', name),
});
