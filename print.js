async function layout(url){
 const response=await fetch(url)
 if(!response.ok)throw Error('Cannot load book')
 document.body.innerHTML=await response.text()
 // Limit outstanding decodes for heavily illustrated books.
 const images=Array.from(document.images)
 for(let i=0;i<images.length;i+=6){
  await Promise.all(images.slice(i,i+6).map(img=>img.decode().catch(()=>{})))
 }
 await document.fonts.ready
 return [images.length,images.filter(img=>img.naturalWidth>0).length]
}
