const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tablemateAutoSave", {
  openTableMateFolder: () => ipcRenderer.invoke("tablemate:open-folder")
});

ipcRenderer.on("tablemate:auto-saved", (_event, filePath) => {
  window.dispatchEvent(new CustomEvent("tablemate-auto-saved", { detail: filePath }));
});
