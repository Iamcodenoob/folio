// Read only packaged content. Never mount the publisher's HTML, styles or scripts.
const epub=(()=>{
 const path=(base,href)=>decodeURIComponent(new URL(href,'https://book.invalid/'+base).pathname.slice(1))
 const all=(xml,tag)=>Array.from(xml.getElementsByTagNameNS('*',tag))
 async function unpack(file){
  let total=0
  if(file.size>150e6)throw Error('Large EPUB')
  const files=fflate.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:e=>{
   if((total+=e.originalSize)>220e6||e.originalSize>40e6)throw Error('Large archive')
   return /\.(xml|opf|x?html?|jpg|jpeg|png|gif|webp|ncx)$/i.test(e.name)
  }})
  function parse(key){
   const xml=new DOMParser().parseFromString(fflate.strFromU8(files[key]),'application/xml')
   if(xml.querySelector('parsererror'))throw Error('Invalid EPUB')
   return xml
  }
  const root=all(parse('META-INF/container.xml'),'rootfile')[0].getAttribute('full-path')
  const opf=parse(root),items=all(opf,'item')
  const manifest=new Map(items.map(el=>[el.id,path(root,el.getAttribute('href'))]))
  const spine=all(opf,'itemref').map(el=>manifest.get(el.getAttribute('idref'))).filter(k=>files[k])
  if(!spine.length)throw Error('Empty spine')
  const id=all(opf,'meta').find(el=>el.getAttribute('name')==='cover')?.getAttribute('content')
  const cover=manifest.get(id||items.find(el=>el.getAttribute('properties')?.includes('cover-image'))?.id)
  const name=all(opf,'title')[0]?.textContent.trim()||file.name?.slice(0,-5)||'Book'
  const image=k=>files[k]&&/\.(png|jpe?g|gif|webp)$/i.test(k)?URL.createObjectURL(new Blob([files[k]])):null
  const labels=new Map()
  for(const item of items.filter(el=>el.getAttribute('properties')?.split(' ').includes('nav')||el.getAttribute('media-type')==='application/x-dtbncx+xml')){
   try{
    const key=manifest.get(item.id),xml=parse(key)
    for(const a of xml.querySelectorAll('nav a,navPoint content')){
     const target=path(key,a.getAttribute('href')||a.getAttribute('src'))
     if(!labels.has(target))labels.set(target,(a.localName==='a'?a:a.parentNode).textContent.trim().slice(0,140))
    }
   }catch{}
  }
  function section(i,el,urls,jump){
   const key=spine[i],body=all(parse(key),'body')[0]
   function copy(node,parent){
    if(node.nodeType===3){parent.append(node.data);return}
    const tag=node.localName
    if(!tag||/^(script|style|iframe|object|form|audio|video)$/i.test(tag))return
    if(tag==='img'||tag==='image'){
     const url=image(path(key,node.getAttribute('src')||node.getAttribute('xlink:href')||node.getAttribute('href')))
     if(url){const img=new Image();img.loading='lazy';urls.push(url);img.src=url;img.alt=node.getAttribute('alt')||'';parent.append(img)}
     return
    }
    const child=document.createElement(/^(p|h[1-6]|em|strong|i|b|sub|sup|br|a|blockquote|ol|ul|li|hr|div|section|span|pre|table|tr|td|th)$/.test(tag)?tag:'span')
    if(node.id)child.dataset.anchor=node.id
    if(tag==='a'){
     const href=node.getAttribute('href')||''
     if(/^https?:\/\//i.test(href)){child.href=href;child.target='_blank';child.rel='noopener noreferrer'}
     else{
      const n=spine.indexOf(path(key,href))+1
      if(n){child.href='#reader';child.onclick=e=>{e.preventDefault();jump(n,decodeURIComponent(href.split('#')[1]||''))}}
     }
    }
    for(const sub of node.childNodes)copy(sub,child)
    parent.append(child)
   }
   for(const node of body.childNodes)copy(node,el)
   return labels.get(key)||el.querySelector('h1,h2,h3,h4')?.textContent.trim()||'Section '+(i+1)
  }
  return {section,name,count:spine.length,cover:()=>image(cover)}
 }
 async function book(file){
  const data=await unpack(file),url=data.cover(),canvas=document.createElement('canvas')
  canvas.width=480;canvas.height=720
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#2f4750';ctx.fillRect(0,0,480,720);ctx.fillStyle='#f5e3bb';ctx.font='22px Arial';ctx.fillText('E P U B',40,72)
  ctx.font='42px Georgia'
  data.name.match(/.{1,18}(\s|$)|.{1,18}/g)?.slice(0,8).forEach((line,i)=>ctx.fillText(line,40,210+i*52,400))
  if(url)try{const img=new Image();img.src=url;await img.decode();ctx.drawImage(img,0,0,480,720)}catch{}finally{URL.revokeObjectURL(url)}
  return {id:crypto.randomUUID(),sub:'EPUB',name:data.name,count:data.count,added:Date.now(),cover:canvas.toDataURL('image/jpeg',.89)}
 }
 return {book,unpack}
})()
