async function layout(html){
 document.body.innerHTML=html
 await Promise.all(Array.from(document.images,i=>i.decode().catch(()=>{})))
 await document.fonts.ready
}
