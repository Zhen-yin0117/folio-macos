const {app,BrowserWindow,Menu,protocol,net,session,ipcMain}=require('electron')
const path=require('path'),{pathToFileURL}=require('url')
app.setPath('userData',path.join(app.getPath('appData'),'Folio Local'))
protocol.registerSchemesAsPrivileged([{scheme:'folio',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}])
const windows=process.platform==='win32'
if(windows)app.setAppUserModelId('local.reader.Folio')
let win
const origin='folio://library/'
app.on('web-contents-created',(_,c)=>{
 c.setWindowOpenHandler(()=>({action:'deny'}))
 c.on('will-navigate',e=>e.preventDefault())
})
let printing=false, printed=null
function checkReader(e){
 if(!win||win.isDestroyed()||e.sender!==win.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==origin+'index.html')throw Error('Invalid origin')
}
ipcMain.handle('print-book',async(e,url)=>{
 checkReader(e)
 if(typeof url!=='string'||!/^blob:folio:\/\/library\/[a-f0-9-]{36}$/.test(url))throw Error('Invalid book URL')
 if(printing||printed)throw Error('Printer busy')
 printing=true
 let w
 try{
  w=new BrowserWindow({show:false,webPreferences:{sandbox:true,backgroundThrottling:false}})
  await w.loadURL(origin+'print.html')
  const [total,loaded]=await w.webContents.executeJavaScript('layout('+JSON.stringify(url)+')')
  if(total && !loaded)throw Error('No images loaded')
  const pdf=await w.webContents.printToPDF({printBackground:true,preferCSSPageSize:true,generateTaggedPDF:true,generateDocumentOutline:true})
  checkReader(e)
  printed=pdf
  return pdf.length
 }finally{
  printing=false
  if(w&&!w.isDestroyed())w.destroy()
 }
})
ipcMain.handle('print-chunk',(e,offset)=>{
 checkReader(e)
 if(!printed||!Number.isSafeInteger(offset)||offset<0||offset>=printed.length)throw Error('Invalid PDF offset')
 return Uint8Array.from(printed.subarray(offset,offset+4*1024*1024))
})
ipcMain.handle('print-release',e=>{checkReader(e);printed=null})
async function start(){
 win=new BrowserWindow({width:1280,height:860,
  ...(windows?{autoHideMenuBar:true,icon:path.join(__dirname,'icons','icon-512.png')}:{}),
  minWidth:680,minHeight:500,backgroundColor:'#e6e3db',title:'Folio',webPreferences:{sandbox:true,preload:path.join(__dirname,'preload.cjs')}})
 win.webContents.on('did-start-navigation',(_,details)=>{if(details.isMainFrame&&!details.isSameDocument)printed=null})
 win.webContents.on('destroyed',()=>{printed=null})
 // Refresh the packaged interface on upgrade without touching books or preferences.
 await win.loadURL(origin+'index.html',{extraHeaders:'Cache-Control: no-cache\n'})
}
app.whenReady().then(async()=>{
 app.setAboutPanelOptions({credits:'Folio 阅读器原作 · proclus381/folio\n场景交互参考 · Stripe Press — Devin Jacoviello、Nick Jones 与团队\n非官方桌面适配 · EPUB 与简体中文'})
 session.defaultSession.setPermissionRequestHandler((_,p,cb)=>cb(false))
 session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(_,cb)=>cb({cancel:true}))
 protocol.handle('folio',req=>{
 const url=new URL(req.url),file=path.resolve(__dirname,'.'+decodeURIComponent(url.pathname))
 if(url.host!=='library'||!file.startsWith(__dirname+path.sep)||file.toLowerCase().endsWith('.cjs'))return new Response('',{status:403})
 return net.fetch(pathToFileURL(file).href)
 })
 const library=[
  {label:'添加 PDF 或 EPUB…',accelerator:'CmdOrCtrl+O',click:()=>win.webContents.executeJavaScript("window.folio.pickFiles()",true)},
  {label:'添加文件夹…',accelerator:'CmdOrCtrl+Shift+O',click:()=>win.webContents.executeJavaScript("document.getElementById('folder-input').click()",true)}
 ]
 const quit={role:'quit',label:'退出 Folio'}
 const about={role:'about',label:'关于 Folio'}
 const menu=[]
 if(!windows)menu.push({label:'Folio',submenu:[about,{role:'hide',label:'隐藏 Folio'},quit]})
 menu.push({label:'书库',submenu:[...library,{type:'separator'},windows?quit:{role:'close',label:'关闭窗口'}]})
 // Windows handles editing in Chromium. Native edit accelerators would swallow ink undo and text selection.
 if(!windows)menu.push({label:'编辑',submenu:[{role:'undo',label:'撤销'},{role:'redo',label:'重做'},{role:'cut',label:'剪切'},{role:'copy',label:'复制'},{role:'paste',label:'粘贴'},{role:'selectAll',label:'全选'}]})
 menu.push({label:'显示',submenu:[{role:'togglefullscreen',label:'切换全屏',...(windows?{accelerator:'F11'}:{})}]})
 if(windows)menu.push({label:'帮助',submenu:[about]})
 else menu.push({label:'窗口',submenu:[{role:'minimize',label:'最小化'},{role:'zoom',label:'缩放'}]})
 Menu.setApplicationMenu(Menu.buildFromTemplate(menu))
 await start()
})
app.on('window-all-closed',()=>app.quit())
