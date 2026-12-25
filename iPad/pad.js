(() => {
  'use strict';
  const send = (op, args = {}) => window.webkit.messageHandlers.folioPad.postMessage({ op, ...args });
  window.requestIdleCallback ??= task => setTimeout(() => task({ didTimeout:false, timeRemaining:()=>6 }), 50);
  window.cancelIdleCallback ??= clearTimeout;
  const paper = window.paper = {
    ipad:true,
    get pencilOnly() { return localStorage.getItem('folio.pencilOnly') !== '0'; },
    set pencilOnly(value) { localStorage.setItem('folio.pencilOnly',value?'1':'0'); },
    async print(url) {
      // Print the sanitized spine in its original blob context. No book HTML crosses the native bridge.
      const pages = document.createElement('div');
      pages.id = 'pad-print';
      try {
        pages.innerHTML = await (await fetch(url)).text();
        document.body.append(pages);
        const images = [...pages.querySelectorAll('img')];
        for(let i=0;i<images.length;i+=4)
          await Promise.all(images.slice(i,i+4).map(img=>img.decode().catch(()=>{})));
        if(images.length && !images.some(img=>img.naturalWidth)) throw Error('书中图片无法读取');
        await document.fonts.ready;
        const length = await send('print');
        if(!length) throw Error('这本 EPUB 排版失败');
        const result = new Uint8Array(length);
        for(let offset=0;offset<length;){
          const data = atob(await send('part',{offset}) || '');
          if(!data.length)throw Error('书页数据不完整');
          for(let i=0;i<data.length;i++) result[offset++]=data.charCodeAt(i);
        }
        return result.buffer;
      } finally {
        pages.remove();
        await send('release');
      }
    },
    async share(file) {
      if(this.sharing)throw Error('已有文件正在导出');
      this.sharing=true;
      try {
        await send('begin',{name:file.name});
        for(let offset=0;offset<file.size;offset+=393216){
          const value=await new Promise((resolve,reject)=>{
            const reader=new FileReader();
            reader.onload=()=>resolve(reader.result.split(',')[1]);
            reader.onerror=()=>reject(reader.error);
            reader.readAsDataURL(file.slice(offset,offset+393216));
          });
          await send('append',{value});
        }
        return await send('share');
      } finally { this.sharing=false; }
    }
  };
  window.folioPadTap = eraser => {
    const r=window.folio?.reader;
    if(r?.phase!=='reading'||r.drawing||r.app.ui.panelMode)return;
    const target=eraser ? (r.tool==='eraser'?r.padLastInk||'pen':'eraser') : r.padPrevious||'pencil';
    r.setTool(target===r.tool?'pen':target);
    r.app.ui.toast(({pen:'钢笔',pencil:'铅笔',eraser:'橡皮擦',pink:'荧光笔',yellow:'荧光笔'})[r.tool],750);
  };
  window.folioPadPause=()=>{
    const r=window.folio?.reader;
    if(!r)return;
    for(const id of [...r.pointers.keys()])r.pointerUp({pointerId:id,type:'pointercancel',timeStamp:performance.now()});
    r.app.saveNow();
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)window.folioPadPause()});
  document.addEventListener('DOMContentLoaded',()=>{
    document.querySelector('#add-btn').dataset.n='导入 PDF 或 EPUB';
    document.querySelector('#stage').addEventListener('lostpointercapture',e=>{
      const r=window.folio?.reader;
      if(r?.pointers.has(e.pointerId))r.pointerUp({pointerId:e.pointerId,type:'pointercancel',timeStamp:e.timeStamp});
    });
  });
})();
