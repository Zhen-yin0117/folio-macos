// Injected only into a disposable copy of the installed application in CI.
const {app}=require('electron')
const fs=require('node:fs')
function finish(message,code){
  fs.writeFileSync(process.env.FOLIO_RESULT,message)
  app.exit(code)
}
app.once('browser-window-created',(_,win)=>{
  const wc=win.webContents
  wc.once('render-process-gone',(_,info)=>finish(info.reason,1))
  wc.once('did-finish-load',async()=>{
    try {
      const result=await wc.executeJavaScript('('+probe.toString()+')()')
      finish(result,0)
    }catch(e){finish(String(e.stack||e),1)}
  })
})
async function probe(){
  await window.boot
  const a=window.folio
  function check(ok,msg){if(!ok)throw Error(msg)}
  check(window.paper.windows && document.querySelector('#add-btn').title.includes('Ctrl+O'),'Windows controls')
  check(a.renderer.getContext() instanceof WebGL2RenderingContext,'WebGL2')
  check(a.views.images.length===23,'Scene manifest')
  for(const name of ['Nomad_1','Nomad_2']){
    const img=new Image()
    img.src='assets/views/'+name+'.jpg'
    await img.decode()
    await a.views.select(name,false)
  }
  const zip=new JSZip()
  zip.file('META-INF/container.xml','<container><rootfile full-path="book.opf"/></container>')
  zip.file('book.opf','<package><title>测试</title><manifest><item id="x" href="x.xhtml"/></manifest><spine><itemref idref="x"/></spine></package>')
  zip.file('x.xhtml','<html><body><h1>Chapter</h1>'+'<p>Folio test text.</p>'.repeat(64)+'</body></html>')
  const epub=new File([await zip.generateAsync({type:'blob'})],'测试.epub')
  const {PDFDocument}=await import('./vendor/pdf-lib/pdf-lib.esm.min.js')
  const pdf=await PDFDocument.create()
  for(let n=0;n<12;n++)pdf.addPage([400,600]).drawText('Page '+n)
  await a.addFiles([epub,epub,new File([await pdf.save()],'样本.pdf')])
  check(a.metas.length===2 && a.metas.some(m=>m.title==='测试'&&m.pages>=2) && a.metas.some(m=>m.pages===12),'Mixed import and duplicate handling: '+document.querySelector('#toast').textContent)
  const {makeBackup,openBackup}=await import('./js/backup.js')
  check((await openBackup(await makeBackup(a.metas))).lib.books.length===2,'Backup')
  const wait=async test=>{
    for(let i=0;i<400;i++){
      if(test())return
      await new Promise(resolve=>setTimeout(resolve,100))
    }
    throw Error('Reader timeout: '+a.reader.phase)
  }
  a.openSelected()
  await wait(()=>a.reader.phase==='reading' && a.reader.doc)
  const page=a.reader.s
  a.reader.next()
  await wait(()=>a.reader.s>page)
  check(!a.renderer.getContext().isContextLost(),'Lost graphics context')
  return 'PASS: Windows controls, WebGL2, 23 scenes, background switching, EPUB + PDF import, duplicate, backup, open and page turn'
}
