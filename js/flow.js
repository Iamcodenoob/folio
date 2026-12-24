const flow=(()=>{
 const root=document.createElement('div')
 root.id='flow';root.hidden=true
 root.innerHTML='<div id="stream" tabindex="0"><article id="prose"></article></div>'+
 '<nav id="fbar"><button id="fback" title="Back to library">'+icon('prev')+'</button><button id="contents" title="Contents and bookmarks">'+icon('list')+'</button><button id="pageMode">Page mode</button><span id="ftitle"></span><button id="fsearch" title="Find in book">'+icon('search')+'</button><button id="fmark" title="Bookmark">'+icon('bookmark')+'</button><button id="write" title="Handwrite">'+$('pen').innerHTML+'</button><button id="typeface" title="Reading settings">Aa</button><button id="ffull" title="Fullscreen">'+icon('full')+'</button></nav>'+
 '<div id="track" title="Jump through book"><div></div><span></span></div><div id="metrics"><span></span><span></span></div>'+
 '<aside id="drawer" hidden></aside><div id="pens" hidden><button id="fpen">Pen</button><button id="fhigh">Highlight</button><input id="tint" type="color" aria-label="Colour" value="#498aff"><input id="thickness" aria-label="Thickness" type="range" min="1" max="8" value="3"><button id="rub">Erase</button><button id="fundo">Undo</button><label><input type="checkbox" id="onlyPen">Stylus only</label><button id="fdone">Done</button></div>'
 document.body.append(root)
 const stream=$('stream'),article=$('prose'),drawer=$('drawer'),track=$('track'),metrics=$('metrics')
 const defaults={theme:'Dark',font:'PT Serif',size:18,height:1.55,width:648,indent:1.3,gap:.45,align:'justify',chapter:true,book:true,ticks:true,hyphens:true}
 let prefs={...defaults,...JSON.parse(localStorage.folioReading||'{}')}
 let session,timeout,panel='',tool='',drawing,undos=[],scheduled=false
 function element(tag,parent,text){
  const node=document.createElement(tag)
  if(text!=null)node.textContent=text
  parent.append(node);return node
 }
 function button(parent,text,fn){
  const el=element('button',parent,text);el.onclick=fn;return el
 }
 function reveal(on=true){
  clearTimeout(timeout)
  root.classList.toggle('visible',on||!!panel||!!tool)
  if(on&&!panel&&!tool)timeout=setTimeout(()=>reveal(false),2600)
 }
 function hidePanel(){panel='';drawer.hidden=true;drawer.replaceChildren();reveal()}
 function openPanel(id,title){
  const same=panel===id
  hidePanel()
  if(same)return false
  setTool('');panel=id;drawer.hidden=false;drawer.className=id
  const head=element('div',drawer);element('strong',head,title)
  button(head,'×',hidePanel).title='Close'
  reveal();return true
 }
 function apply(){
  const p=prefs
  root.dataset.theme=p.theme
  Object.assign(article.style,{fontFamily:'"'+p.font+'", serif',fontSize:p.size+'px',lineHeight:p.height,maxWidth:p.width+'px',textAlign:p.align,hyphens:p.hyphens?'auto':'manual'})
  article.style.setProperty('--indent',p.indent+'em')
  article.style.setProperty('--gap',p.gap+'em')
  track.hidden=!p.book;track.lastChild.hidden=!p.ticks
  metrics.firstChild.hidden=!p.chapter;metrics.lastChild.hidden=!p.book
  metrics.hidden=!p.chapter&&!p.book
  localStorage.folioReading=JSON.stringify(p)
 }
 function change(fn){
  const pos=position()
  fn();apply();go(pos.n,pos.r,false)
 }
 $('typeface').onclick=()=>{
  if(!openPanel('settings','Reading settings'))return
  function field(name,key,options){
   const label=element('label',drawer,name),el=element(Array.isArray(options)&&typeof options[0]==='string'?'select':'input',label)
   if(!options){el.type='checkbox';el.checked=prefs[key]}
   else if(el.tagName==='SELECT'){
    options.forEach(v=>element('option',el,v));el.value=prefs[key]
   }else{
    const [min,max,step]=options
    Object.assign(el,{type:'range',min,max,step,value:prefs[key]})
    element('output',label,prefs[key])
   }
   el.oninput=()=>change(()=>{
    prefs[key]=!options?el.checked:el.type==='range'?+el.value:el.value
    if(el.nextSibling)el.nextSibling.textContent=el.value
   })
  }
  field('Theme','theme',['Light','Dark','Sepia'])
  field('Font','font',['PT Serif','PT Sans','Noto Sans','Montserrat','Times New Roman','Verdana'])
  field('Font size','size',[13,42,1]);field('Line height','height',[1.1,2.5,.05])
  field('Column width','width',[400,960,8]);field('Indent','indent',[0,3,.1]);field('Paragraph gap','gap',[0,2,.05])
  field('Alignment','align',['left','justify','right'])
  field('Word division','hyphens');field('Chapter progress','chapter');field('Book progress','book');field('Chapter markers','ticks')
  button(drawer,'Reset settings',()=>{change(()=>prefs={...defaults});hidePanel();$('typeface').click()})
 }
 // Each section maps to one original PDF page or EPUB spine item.
 function position(){
  const pages=session.pages
  let l=0,h=pages.length-1
  const top=stream.scrollTop+68
  while(l<h){const m=Math.ceil((l+h)/2);if(pages[m].offsetTop<=top)l=m;else h=m-1}
  const el=pages[l]
  return {n:l+1,r:Math.max(0,Math.min(1,(top-el.offsetTop)/el.offsetHeight))||0}
 }
 function go(n,r=0,close=true){
  const el=session.pages[n-1]
  if(!el)return
  if(close)hidePanel()
  stream.scrollTop=el.offsetTop-68+el.offsetHeight*r
  update()
 }
 function update(){
  if(!session||!session.ready)return
  const {pages,chapters,b}=session,pos=position()
  b.place=pos
  const end=stream.scrollHeight-stream.clientHeight-stream.scrollTop<2
  const book=end?1:(pos.n-1+pos.r)/pages.length
  const chapter=chapters.findLast(c=>c.n<=pos.n)
  const start=chapter?.n||pos.n,next=chapter?(chapters.find(c=>c.n>pos.n)?.n||pages.length+1):pos.n+1
  const fraction=end?1:(pos.n-start+pos.r)/(next-start)
  metrics.firstChild.textContent=(chapter?'Chapter':'Page '+pos.n)+' · '+Math.floor(fraction*100)+'%'
  metrics.lastChild.textContent='Book · '+Math.floor(book*100)+'%'
  track.firstChild.style.width=book*100+'%'
  $('ftitle').textContent=chapter?.title||b.name
  $('fmark').setAttribute('aria-pressed',!!b.marks?.includes(pos.n))
  clearTimeout(session.timer);session.timer=setTimeout(persistFlow,500)
 }
 function persistFlow(){if(session)save(session.b).catch(()=>note('Could not save reading changes.'))}
 function tick(){
  if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;update()})}
 }
 stream.onscroll=tick
 stream.onwheel=()=>{if(!panel&&!tool)reveal(false)}
 track.onclick=e=>{const x=e.clientX/track.clientWidth*session.pages.length;go(Math.floor(x)+1,x%1)}
 $('contents').onclick=()=>{
  if(!openPanel('contents','Contents'))return
  const {b,chapters,pages}=session
  const label=b.sub==='EPUB'?'Section ':'Page '
  const jump=element('form',drawer),num=element('input',jump)
  Object.assign(num,{type:'number',min:1,max:pages.length,value:position().n,required:true})
  num.setAttribute('aria-label',label.trim());element('button',jump,'Go · '+pages.length)
  jump.onsubmit=e=>{e.preventDefault();go(+num.value)}
  for(const n of b.marks||[])button(drawer,'★  '+label+n,()=>go(n))
  for(const n of new Set(b.writing?.map(s=>s.n)))button(drawer,'✎  '+label+n,()=>go(n))
  for(const {title,n} of chapters)button(drawer,title,()=>go(n))
  if(!chapters.length)element('p',drawer,'No chapter list. Progress follows each page.')
 }
 $('fmark').onclick=()=>{
  const {b}=session,n=position().n,marks=new Set(b.marks)
  if(marks.has(n))marks.delete(n);else marks.add(n)
  b.marks=[...marks].sort((a,b)=>a-b);update();persistFlow()
  note(marks.has(n)?'Bookmark added':'Bookmark removed',1400)
 }
 $('fsearch').onclick=()=>{
  if(!openPanel('contentsSearch','Find in book'))return
  const input=element('input',drawer),list=element('section',drawer)
  input.type='search';input.placeholder='Find text';input.focus()
  input.oninput=()=>{
   list.replaceChildren()
   const q=input.value.trim().toLowerCase()
   if(!q)return
   for(const p of article.querySelectorAll('p,h1,h2,h3,h4,li,blockquote')){
    const t=p.textContent,i=t.toLowerCase().indexOf(q)
    if(i<0)continue
    button(list,t.slice(Math.max(i-38,0),i+q.length+62),()=>{
     hidePanel();p.scrollIntoView({block:'center'})
     p.animate([{background:'#e6b93988'},{background:'transparent'}],1800)
    })
    if(list.childElementCount===150)break
   }
   if(!list.childElementCount)element('p',list,'No results in loaded text.')
  }
 }
 $('ffull').onclick=()=>$('full').click()
 $('fback').onclick=()=>history.back()
 $('pageMode').onclick=()=>{const n=position().n;session.b.readingMode=false;close();scale=1;show(n)}
 root.onpointermove=e=>{if(e.pointerType==='mouse'&&e.clientY<54)reveal()}
 stream.onclick=e=>{
  if(tool||e.target.closest('a,button')||!getSelection().isCollapsed)return
  if(panel)hidePanel();else reveal(!root.classList.contains('visible'))
 }
 root.onfocusin=e=>{if(e.target!==stream)reveal()}
 document.addEventListener('keydown',e=>{
  if(!session||pop.open)return
  if(e.key==='Escape'){
   if(panel)hidePanel();else if(tool)setTool('');else if(doc)$('pageMode').click();else history.back()
   return
  }
  if(e.target.matches('input,select')||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();stream.scrollBy(0,(e.key==='ArrowRight'?1:-1)*(stream.clientHeight-100))}
  if(e.key==='f')$('ffull').click()
  if(e.key==='b')$('fmark').click()
  if(e.key==='/'){e.preventDefault();$('fsearch').click()}
 })

 // Ink uses paragraph-local anchors, with uniform scaling to preserve letter shapes.
 const blocks='p,h1,h2,h3,h4,h5,h6,li,pre,blockquote'
 const svgNS='http://www.w3.org/2000/svg'
 function restore(item){
  const place=item.place
  return {place:Number.isInteger(place?.n)&&Number.isFinite(place.r)?place:null,
   writing:(item.writing||[]).filter(s=>Number.isInteger(s.n)&&Number.isInteger(s.index)&&Number.isFinite(s.y)&&Number.isFinite(s.width)&&/^#[\da-f]{6}$/i.test(s.color)&&/^[ML0-9., -]+$/.test(s.d))}
 }
 function drawStroke(s){
  const page=session.pages[s.n-1]
  if(!page)return
  const block=page.querySelectorAll(blocks)[s.index]||page
  let layer=block.querySelector(':scope > .flowInk')
  if(!layer){
   layer=document.createElementNS(svgNS,'svg');layer.classList.add('flowInk')
   block.style.position='relative';block.append(layer)
  }
  const frame=document.createElementNS(svgNS,'svg')
  frame.setAttribute('y',s.y+'%')
  frame.setAttribute('height','100%');frame.setAttribute('width','100%')
  frame.setAttribute('overflow','visible')
  const path=document.createElementNS(svgNS,'path')
  for(const [key,value] of Object.entries({d:s.d,stroke:s.color,'stroke-width':s.width,opacity:s.high?.38:1,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none'}))path.setAttribute(key,value)
  // Map 1000 local units to the width of this paragraph, independent of height.
  path.style.transform='scale(var(--inkScale))'
  session.observer.observe(layer)
  layer.style.setProperty('--inkScale',block.clientWidth/1000)
  path.ink=s;frame.append(path);layer.append(frame)
  return path
 }
 function redraw(){
  article.querySelectorAll('.flowInk').forEach(el=>el.remove())
  session.observer.disconnect()
  for(const s of session.b.writing||[])drawStroke(s)
 }
 function setTool(name){
  finish()
  tool=name
  $('pens').hidden=!tool
  root.classList.toggle('writing',!!tool)
  root.classList.toggle('erasing',tool==='rub')
  for(const id of ['fpen','fhigh','rub'])$(id).setAttribute('aria-pressed',id===tool)
  $('write').setAttribute('aria-pressed',!!tool)
  if(name==='fhigh'||name==='fpen')$('tint').value=localStorage['folio'+name]||(name==='fhigh'?'#ffca28':'#498aff')
  reveal()
 }
 $('tint').oninput=e=>localStorage['folio'+tool]=e.target.value
 $('onlyPen').checked=penOnly
 $('onlyPen').onchange=e=>{penOnly=e.target.checked;localStorage.penOnly=penOnly}
 $('write').onclick=()=>{hidePanel();$('onlyPen').checked=penOnly;setTool(tool?'':'fpen')}
 for(const id of ['fpen','fhigh','rub'])$(id).onclick=()=>setTool(id)
 $('fdone').onclick=()=>setTool('')
 $('fundo').onclick=()=>{
  if(!undos.length)return
  session.b.writing=undos.pop();redraw();persistFlow()
 }
 function eraseAt(e){
  const path=document.elementsFromPoint(e.clientX,e.clientY).find(p=>p.ink)
  if(!path)return
  session.b.writing=session.b.writing.filter(s=>s!==path.ink)
  path.parentNode.remove()
 }
 article.onpointerdown=e=>{
  if(!tool||drawing||e.button!==0)return
  if($('onlyPen').checked&&e.pointerType==='touch'){
   article.setPointerCapture(e.pointerId)
   drawing={id:e.pointerId,pan:e.clientY+stream.scrollTop}
   return
  }
  const page=e.target.closest('[data-n]')
  if(!page)return
  e.preventDefault();article.setPointerCapture(e.pointerId)
  const rows=session.b.writing??=[]
  undos.push(rows.slice());if(undos.length>40)undos.shift()
  drawing={id:e.pointerId}
  if(tool==='rub')return eraseAt(e)
  const block=e.target.closest(blocks)||page,rect=block.getBoundingClientRect()
  const scale=1000/rect.width,y=e.clientY
  const x=Math.round((e.clientX-rect.left)*scale)
  const s={n:+page.dataset.n,index:[...page.querySelectorAll(blocks)].indexOf(block),y:100*(y-rect.top)/rect.height,
   d:'M'+x+' 0L'+x+' 0.1',width:+$('thickness').value*scale*(tool==='fhigh'?6:1),color:$('tint').value,high:tool==='fhigh'}
  rows.push(s)
  Object.assign(drawing,{s,path:drawStroke(s),scale,left:rect.left,y})
 }
 article.onpointermove=e=>{
  if(drawing?.id!==e.pointerId)return
  if(drawing.pan!=null){stream.scrollTop=drawing.pan-e.clientY;return}
  if(tool==='rub')return eraseAt(e)
  const {s,path,scale,left,y}=drawing
  s.d+='L'+Math.round((e.clientX-left)*scale)+' '+Math.round((e.clientY-y)*scale)
  path.setAttribute('d',s.d)
 }
 function finish(){
  if(!drawing)return
  drawing=null;persistFlow()
 }
 article.onlostpointercapture=article.onpointerup=article.onpointercancel=e=>{if(e.pointerId===drawing?.id)finish()}

 function paragraphs(items){
  const lines=[]
  let line
  for(const item of items){
   if(!item.str?.trim())continue
   const [, , , ,x,y]=item.transform,h=item.height||12
   if(!line||Math.abs(y-line.y)>h*.55||x<line.x-h){
    line={x,y,h,end:x,text:''};lines.push(line)
   }
   line.text+=(x-line.end>h*.13?' ':'')+item.str
   line.end=x+item.width
  }
  return combine(lines)
 }
 function combine(lines){
  const result=[]
  let prev
  const right=Math.max(...lines.map(l=>l.end))
  for(const l of lines){
   const t=l.text.trim()
   if(!t)continue
   if(!prev||Math.abs(l.y-prev.y)>prev.h*1.85||l.x-prev.x>l.h||prev.end<right-prev.h*4||Math.abs(prev.h-l.h)>l.h*.28)result.push(t)
   else if(/[-\u00ad]$/.test(prev.text.trim())&&/^\p{Ll}/u.test(t))result[result.length-1]=result.at(-1).slice(0,-1)+t
   else result[result.length-1]+=' '+t
   prev=l
  }
  return result
 }
 // Earlier pages can shrink as their placeholders turn into text.
 function anchorBeforeLoad(el){
  if(session.ready&&+el.dataset.n<=session.b.place.n)return position()
 }
 function textPage(el,lines){
  const anchor=anchorBeforeLoad(el)
  el.replaceChildren();el.style.minHeight='';el.classList.remove('pending')
  for(const line of lines)element('p',el,line)
  if(anchor)go(anchor.n,anchor.r,false)
 }
 function refresh(n,rows){
  if(!session||!rows.length)return
  const el=session.pages[n-1]
  session.images.unobserve(el)
  textPage(el,combine(rows.map(([text,x,y,w,h])=>({text,x,y,h,end:x+w}))))
  for(const s of session.b.writing||[])if(s.n===n)drawStroke(s)
  tick()
 }
 async function picture(el,s){
  if(el.firstChild||s!==session)return
  const n=+el.dataset.n
  const holder=element('div',el)
  try{
   const c=await paint(s.d,n,1100)
   if(s!==session||!holder.isConnected)return
   const anchor=anchorBeforeLoad(el)
   holder.append(c)
   for(const stroke of s.b.writing||[])if(stroke.n===n)drawStroke(stroke)
   if(!s.b.ocr)button(holder,'Enable English OCR',async()=>{if(!s.b.ocr)await toggleOCR(s.b)
    if(s!==session)return
    for(const p of article.querySelectorAll('[data-n] button'))p.remove()
    for(const page of s.pages){
     if(session!==s)return
     const k=+page.dataset.n
     if(k<=s.b.done||s.b.recognised?.[k]){
      const rows=await read('pdf',[s.b.id,k])
      if(session===s&&rows?.length)refresh(k,rows)
     }
    }})
   el.classList.remove('pending')
   if(anchor)go(anchor.n,anchor.r,false)
   tick()
  }catch{holder.textContent='Page '+n+' unavailable'}
 }
 async function pdfPage(s,n){
  const el=s.pages[n-1],b=s.b
  try{
   if(b.ocr){
    const rows=await read('pdf',[b.id,n])
    if(s!==session)return
    if(rows?.length)return refresh(n,rows)
   }
   if(!b.url){
    const items=(await (await s.d.getPage(n)).getTextContent()).items
    if(s!==session||!el.classList.contains('pending'))return
    const lines=paragraphs(items)
    if(lines.join('').length>4){
     textPage(el,lines)
     for(const stroke of b.writing||[])if(stroke.n===n)drawStroke(stroke)
     return
    }
   }
  }catch{}
  if(s===session)s.images.observe(el)
 }
 async function outline(s){
  try{
   for(const item of await s.d.getOutline()||[]){
    if(session!==s)return
    try{
     const dest=typeof item.dest==='string'?await s.d.getDestination(item.dest):item.dest
     const n=1+(Number.isInteger(dest[0])?dest[0]:await s.d.getPageIndex(dest[0]))
     if(s.pages[n-1]&&!s.chapters.some(c=>c.n===n))s.chapters.push({n,title:item.title})
    }catch{}
   }
   s.chapters.sort((a,b)=>a.n-b.n)
   if(s===session)markers()
  }catch{}
 }
 function markers(){
  track.lastChild.replaceChildren()
  for(const c of session.chapters)element('b',track.lastChild).style.left=100*(c.n-1)/session.pages.length+'%'
  tick()
 }

 async function open(){
  if(session||!current)return
  const b=current,isEpub=b.sub==='EPUB'
  if(!isEpub&&!doc)return
  controls(false);rev++
  const s=session={b,d:doc,chapters:[],pages:[],urls:[],observer:new ResizeObserver(entries=>{
   for(const e of entries)e.target.style.setProperty('--inkScale',e.contentRect.width/1000)
  }),images:new IntersectionObserver(entries=>{
   for(const {target:el,isIntersecting} of entries){
    if(isIntersecting)picture(el,s)
    else if(el.querySelector('canvas')&&!el.querySelector('.flowInk')){
     el.style.minHeight=el.offsetHeight+'px';el.replaceChildren()
    }
   }
  },{root:stream,rootMargin:'1200px'})}
  const pos=(isEpub||b.readingMode||b.page===1||b.page===b.place?.n)&&b.place?b.place:{n:b.page||1,r:0}
  if(!isEpub&&!b.readingMode){b.readingMode=true;persistFlow()}
  const n=Math.max(1,Math.min(b.count,pos.n))
  track.lastChild.replaceChildren();$('toast').hidden=true
  root.hidden=false;document.body.classList.add('flowing');$('pageMode').hidden=isEpub
  $('reader').inert=true
  stream.style.overflowAnchor=isEpub?'auto':'none'
  apply();reveal();stream.focus()
  for(let k=1;k<=b.count;k++){
   const el=element('section',article)
   el.dataset.n=k;el.className='pending';s.pages.push(el)
  }
  if(isEpub){
   const data=await epub.unpack(await read('pdf',b.id))
   if(session!==s)return
   for(const [i,el] of s.pages.entries()){
    try{
     const title=data.section(i,el,s.urls,(n,id)=>{
      go(n)
      if(id)Array.from(s.pages[n-1].querySelectorAll('[data-anchor]')).find(p=>p.dataset.anchor===id)?.scrollIntoView({block:'center'})
     })
     s.chapters.push({n:i+1,title})
    }catch{el.textContent='This section could not be displayed.'}
    el.className='chapter'
   }
   markers();redraw()
  }else{
   if(!b.url)outline(s)
   await pdfPage(s,n)
   if(session!==s)return
  }
  s.ready=true;go(n,pos.r)
  if(!isEpub){
   const queue=s.pages.map((_,i)=>i+1).filter(k=>k!==n).sort((a,b)=>Math.abs(a-n)-Math.abs(b-n))
   for(const k of queue){
    if(session!==s)return
    await pdfPage(s,k)
    if(k%12===0)await new Promise(r=>setTimeout(r,10))
   }
   tick()
  }
 }
 function close(){
  if(!session)return
  hidePanel();setTool('');clearTimeout(timeout)
  update();clearTimeout(session.timer);persistFlow()
  session.images.disconnect();session.observer.disconnect();session.urls.forEach(url=>URL.revokeObjectURL(url))
  session=null;undos=[];article.replaceChildren();root.hidden=true
  document.body.classList.remove('flowing');$('reader').inert=false
 }
 $('readMode').onclick=open
 window.addEventListener('resize',()=>{
  const pos=session?.b.place
  if(pos)go(pos.n,pos.r,false)
 })
 document.fonts.addEventListener('loadingdone',()=>{
  const pos=session?.b.place
  if(pos)go(pos.n,pos.r,false)
 })
 window.addEventListener('pagehide',persistFlow)
 return {open,close,refresh,restore,get active(){return !!session},get page(){return session?.b.place?.n||1}}
})()
