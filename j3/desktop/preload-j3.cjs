if (location.protocol === "t3code:" && location.hostname === "app" && process.isMainFrame) {
  const { contextBridge, ipcRenderer } = require("electron");
  contextBridge.exposeInMainWorld("subchatTree", {
    read: () => ipcRenderer.invoke("local-subchat-tree"),
  });
  contextBridge.exposeInMainWorld("j3Maj", {
    lire: () => ipcRenderer.invoke("j3-maj-lire"),
    appliquer: () => ipcRenderer.invoke("j3-maj-appliquer"),
    installer: () => ipcRenderer.invoke("j3-maj-installer"),
  });
}
