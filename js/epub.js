// Rebuild the spine from inert XML. Only text, structural tags and local raster images survive.
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const all=(el,n)=>Array.from(el.getElementsByTagNameNS('*',n))
const attr=(el,n)=>el?.getAttribute(n)||''
const resolve=(base,href)=>{
 if(!href||/^([a-z]+:|\/\/)/i.test(href))return ''
 return decodeURIComponent(new URL(href,'https://book/'+base).pathname.slice(1))
}
const allowed=new Set('p section div span h1 h2 h3 h4 h5 h6 i b em strong small sub sup blockquote br hr pre code ol ul li table tbody thead th tr td figure figcaption ruby rt rp'.split(' '))
export async function typeset(file,known){
 const raw=await file.arrayBuffer()
 const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),v=>v.toString(16).padStart(2,'0')).join('')
 if(known?.has(fingerprint))return {fingerprint,duplicate:true}
 const zip=await JSZip.loadAsync(raw)
 let remaining=350*1024*1024
 const read=async(path,type)=>{
  const entry=zip.file(path)
  if(!entry||(remaining-=entry._data.uncompressedSize)<0)throw Error('Missing or oversized EPUB resource: '+path)
  return entry.async(type)
 }
 const xml=async path=>{
  const s=await read(path,'string')
  const clean=s.replace(/<!DOCTYPE[^>]*>/ig,'').replace(/&([a-zA-Z][a-zA-Z0-9]+);/g,(entity,key)=>{
   if(['amp','lt','gt','quot','apos'].includes(key))return entity
   const t=document.createElement('textarea')
   t.innerHTML=entity
   return esc(t.value)
  })
  const d=new DOMParser().parseFromString(clean,'application/xml')
  if(all(d,'parsererror').length)throw Error('Invalid XML: '+path)
  return d
 }
 const opf=attr(all(await xml('META-INF/container.xml'),'rootfile')[0],'full-path')
 const doc=await xml(opf)
 const field=n=>all(doc,n)[0]?.textContent.trim()
 const title=field('title')||file.name.replace(/\.epub$/i,''),author=field('creator')||''
 const items=all(doc,'item'),byId=new Map(items.map(i=>[i.id,i]))
 const path=i=>resolve(opf,attr(i,'href'))
 const coverId=attr(all(doc,'meta').find(m=>attr(m,'name')==='cover'),'content')
 const cover=path(items.find(i=>attr(i,'properties').split(/\s+/).includes('cover-image'))||byId.get(coverId)||items.find(i=>/cover\.(jpe?g|png|webp)$/i.test(path(i))))
 const cache=new Map()
 async function image(p){
  if(!p||!zip.file(p))return ''
  if(!cache.has(p)){
   const data=await read(p,'uint8array')
   const type=data[0]===255&&data[1]===216?'jpeg':data[0]===137&&data[1]===80?'png':data[0]===71&&data[1]===73?'gif':data[0]===82&&data[1]===73?'webp':''
   cache.set(p,type?'<img src="'+resource(data,'image/'+type)+'">':'')
  }
  return cache.get(p)
 }
 const urls=[]
 function resource(data,type){
  const url=URL.createObjectURL(new Blob([data],{type}))
  urls.push(url)
  return url
 }
 try{
 const front=await image(cover)
 let html='<header>'+(front||'<b>'+esc(title)+'</b>'+esc(author))+'</header>',count=0
 for(const ref of all(doc,'itemref')){
  const item=byId.get(attr(ref,'idref')),base=path(item)
  if(!base)throw Error('Missing spine entry')
  if(attr(item,'media-type').startsWith('image/')){
   if(base!==cover){const img=await image(base);if(img){html+='<article>'+img+'</article>';count++}}
   continue
  }
  const body=all(await xml(base),'body')[0]
  if(!body)throw Error('Missing chapter text')
  async function render(node){
   if(node.nodeType===3||node.nodeType===4)return esc(node.textContent)
   const n=node.localName?.toLowerCase()
   if(!n||['style','script','iframe','object','audio','video'].includes(n))return ''
   if(n==='img'||n==='image'){
    const p=resolve(base,attr(node,'src')||attr(node,'href')||attr(node,'xlink:href'))
    return p===cover&&front?'':await image(p)
   }
   if(n==='br'||n==='hr')return '<'+n+'>'
   let str=''
   for(const c of node.childNodes)str+=await render(c)
   return allowed.has(n)?'<'+n+'>'+str+'</'+n+'>':str
  }
  const content=await render(body)
  if(content.replace(/<[^>]*>/g,'').trim()||content.includes('<img ')){html+='<article>'+content+'</article>';count++}
 }
 if(!count)throw Error('Empty or protected EPUB')
 const buf=await window.paper.print(resource(html,'text/plain;charset=utf-8'))
 return {buf,title,author,fingerprint,front:!!front}
 }finally{for(const url of urls)URL.revokeObjectURL(url)}
}
