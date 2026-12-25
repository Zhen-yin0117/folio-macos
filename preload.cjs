const {contextBridge,ipcRenderer}=require('electron')

// Never send the book itself in a single IPC message.
contextBridge.exposeInMainWorld('paper',{
 windows:process.platform==='win32',
 async print(url){
  const size=await ipcRenderer.invoke('print-book',url)
  try{
   const bytes=new Uint8Array(size)
   for(let offset=0;offset<size;){
    const chunk=await ipcRenderer.invoke('print-chunk',offset)
    if(!chunk.length)throw Error('Incomplete PDF')
    bytes.set(chunk,offset)
    offset+=chunk.length
   }
   return bytes.buffer
  }finally{await ipcRenderer.invoke('print-release')}
 }
})
