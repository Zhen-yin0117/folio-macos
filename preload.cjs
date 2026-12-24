const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('paper',{print:html=>ipcRenderer.invoke('print-book',html)})
