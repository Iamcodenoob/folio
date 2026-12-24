const $=s=>document.getElementById(s), paths={
search:'M17 17l5 5 M19 11a8 8 0 1 1-16 0 8 8 0 1 1 16 0',plus:'M12 4v16M4 12h16',bookmark:'M5 21V3h14v18l-7-5z',sort:'M3 6h18M3 12h12M3 18h6',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',list:'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',close:'M5 5l14 14M19 5L5 19',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',full:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',spread:'M2 4h20v16H2zM12 4v16',dots:'M4 12h.1M12 12h.1M20 12h.1'}
const icon=n=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${n=='dots'?3.6:1.9}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`
document.querySelectorAll('i').forEach(e=>e.outerHTML=icon(e.dataset.i))
const escapeHTML=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const subjects=['Pure Maths','Statistics and Mechanics','Core Pure Maths','Further Pure Maths','Further Mechanics','Further Statistics','Decision Maths']
const starter=Array.from({length:14},(_,i)=>{
let j=i%7,y=i<7?1:2,name=subjects[j],sub=(j<2?'Year ':'Book ')+y
return {count:[408,240,255,248,152,220,344,432,216,262,271,252,263,332][i],id:'ref'+i,i,name,sub,url:'https://driller987.github.io/ALevelMathsTextbooks/'+encodeURIComponent(name+' '+(j<2?'Year ':'')+y)+'.html',added:-i}})
const covers=["BookImages/PureMaths1/Pure_Maths_1-001.jpg", "BookImages/StatisticsAndMechanics1/StatisticsAndMechanics1-001.jpg", "BookImages/CorePureMaths1/CorePureMaths1-001.jpg", "BookImages/FurtherPureMaths1/FurtherPureMaths1-001.jpg", "BookImages/FurtherMechanics1/FurtherMechanics1-001.jpg", "BookImages/FurtherStatistics1/FurtherStatistics1-001.jpg", "BookImages/DecisionMaths1/DecisionMaths1-001.jpg", "BookImages/PureMaths2/PureMaths2-001.jpg", "BookImages/StatisticsAndMechanics2/StatisticsAndMechanics2-001.jpg", "BookImages/CorePureMaths2/CorePureMaths2-001.jpg", "BookImages/FurtherPureMaths2/FurtherPureMaths2-001.jpg", "BookImages/FurtherMechanics2/FurtherMechanics2-001.jpg", "BookImages/FurtherStatistics2/FurtherStatistics2-001.jpg", "BookImages/DecisionMaths2/DecisionMaths2-001.jpg"]
let db,books=[],timer
function note(msg,ms=3500){clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,ms)}
const req=indexedDB.open('folio',1)
req.onupgradeneeded=()=>{req.result.createObjectStore('books',{keyPath:'id'});req.result.createObjectStore('pdf')}
req.onerror=async()=>{if(document.readyState==='loading')await new Promise(r=>document.addEventListener('DOMContentLoaded',r,{once:true}));books=starter;draw();note('Enable browser storage to add PDFs.')}
req.onsuccess=async()=>{db=req.result;if(document.readyState==='loading')await new Promise(r=>document.addEventListener('DOMContentLoaded',r,{once:true}));const data=await read('books');books=[...starter.filter(b=>!data.some(d=>d.id==b.id)),...data];draw();runOCR()}
function read(store,key){return new Promise((resolve,reject)=>{let s=db.transaction(store).objectStore(store),r=key?s.get(key):s.getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function save(b,file){return new Promise((resolve,reject)=>{let tx=db.transaction(['books','pdf'],'readwrite');tx.objectStore('books').put(b);if(file)tx.objectStore('pdf').put(file,b.id);if(b.deleted){tx.objectStore('pdf').delete(b.id);tx.objectStore('pdf').delete(IDBKeyRange.bound([b.id,0],[b.id,Infinity]))}tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)})}

function makeBook(b){
  const el=document.createElement('button'),img=new Image()
  el.className='cover'
  img.alt=b.name+' '+b.sub
  el.title=img.alt
  img.src=b.url?new URL(covers[b.i],b.url).href:b.cover
  el.append(img)
  el.onclick=()=>{
   if(suppressClick)return
   library.recent[b.id]=Date.now();persist()
   $('readingTheme').hidden=$('back').hidden=false
   return openPDF(b)
  }
  return el
}
$('query').oninput=()=>{draw();document.querySelector('main').scrollLeft=0}
const pop=$('popup'),box=$('body')
function modal(html){box.innerHTML=html;pop.showModal()}
function action(label,fn,cls=''){let e=document.createElement('button');e.textContent=label;e.className=cls;e.onclick=fn;box.append(e)}
function menu(b){
modal('<h2>'+escapeHTML(b.name)+'</h2><p>'+(b.url?b.sub+' · '+b.count+' pages · Requires internet':b.count+(b.sub==='EPUB'?' sections':' pages')+' · Stored in this browser')+'</p>')
action('Move to folder',()=>moveMenu(b))
async function update(){await save(b);pop.close();draw()}
if(b.sub!=='EPUB')action(b.ocr?'Turn off OCR':'Turn on OCR',()=>{pop.close();toggleOCR(b)})
if(!b.url)action('Rename',()=>{box.innerHTML='<h2>Rename textbook</h2><input id="rename" maxlength="150" aria-label="Title">';$('rename').value=b.name;action('Save',()=>{if($('rename').value.trim()){b.name=$('rename').value.trim();update()}},'primary')})
action('Remove from library',()=>{box.innerHTML='<h2>Remove textbook?</h2><p>This removes '+escapeHTML(b.name)+' from this library. Your original file is unchanged.</p>';action('Cancel',()=>pop.close());action('Remove',()=>{b.deleted=true;delete b.cover;update()},'danger')},'danger')
}
$('add').onclick=()=>{modal('<h2>Add textbooks</h2><p>Drop PDFs or EPUBs here or choose files. Books and reading progress stay in this browser. Keep your original files as a backup.</p>');action('Choose books',()=>$('files').click(),'primary')}
$('files').onchange=e=>{askOCR([...e.target.files]);e.target.value=''}
document.ondragover=e=>e.preventDefault()
document.ondrop=e=>{e.preventDefault();if(e.dataTransfer.files.length)askOCR([...e.dataTransfer.files])}
async function openDocument(b){
 if(!b.url)return pdf(await read('pdf',b.id))
 const pages=new Map()
 return {
  numPages:b.count,
  async getPage(n){
   if(!pages.has(n)){
    if(pages.size>=6)pages.delete(pages.keys().next().value)
    const image=new Image()
    image.crossOrigin='anonymous'
    image.src=new URL(covers[b.i].replace('001.jpg',String(n).padStart(3,'0')+'.jpg'),starter[b.i].url).href
    pages.set(n,image.decode().then(()=>({
     getViewport:({scale})=>({width:image.naturalWidth*scale,height:image.naturalHeight*scale}),
     getTextContent:async()=>({items:[]}),
     getAnnotations:async()=>[],
     render({canvasContext,viewport}){
      canvasContext.drawImage(image,0,0,viewport.width,viewport.height)
      return {promise:Promise.resolve()}
     }
    })).catch(err=>{pages.delete(n);throw err}))
   }
   return pages.get(n)
  },
  cleanup(){},destroy(){pages.clear()}
 }
}
let lib
async function pdf(file){lib??=await import('../vendor/pdfjs/pdf.min.mjs');lib.GlobalWorkerOptions.workerSrc='./vendor/pdfjs/pdf.worker.min.mjs';return lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise}
async function paint(doc,n,w){
let p=await doc.getPage(n),view=p.getViewport({scale:w/p.getViewport({scale:1}).width}),canvas=document.createElement('canvas')
canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height)
await p.render({canvasContext:canvas.getContext('2d'),viewport:view}).promise
return canvas}
async function upload(files,ocr){
pop.close();let count=0,errors=[]
for(let file of files){
note('Adding '+file.name,120000)
let doc
try{let b;if(/\.epub$/i.test(file.name))b=await epub.book(file);else{doc=await pdf(file);let c=await paint(doc,1,480);b={ocr,id:crypto.randomUUID(),name:file.name.replace(/\.pdf$/i,''),sub:'PDF',added:Date.now(),count:doc.numPages,cover:c.toDataURL('image/jpeg',.88)}}
await save(b,file);books.unshift(b);if(folder){library.members[b.id]=folder;persist()}count++
}catch(e){errors.push(file.name)}finally{doc?.destroy()}}
$('query').value='';draw();runOCR();note(count+' added'+(errors.length?' · Could not import '+errors.join(', ')+'. Check PDF protection and browser storage.':''),6000)
}
let current,doc,scale=1,single=false,rev=0,cache=new Map()
const paired=()=>!single&&innerWidth>1024
async function openPDF(b){
resetTools();current=b;selecting=!!b.ocr;$('selectText').setAttribute('aria-pressed',selecting);scale=1;controls(false);$("jump").hidden=true;delete $("pages").dataset.page;$('reader').hidden=false;document.body.style.overflow='hidden';$('settings').title=b.name;updateOCR();$('pages').textContent='Opening…';history.pushState({},'','#reader')
try{if(b.sub==='EPUB')return await flow.open();let d=await openDocument(b);if(current!==b)return d.destroy();doc=d;$('total').textContent='of '+b.count;$('page').max=b.count;b.resume=b.resume||b.page||1;if(b.readingMode)return await flow.open();show(1)}catch{closeBook();note('Could not open this book.')}
}
function closeBook(){flow.close();resetStudy();resetTools();$('readingTheme').hidden=$('back').hidden=true;$('original').hidden=true;$('original').replaceChildren();$("stage").replaceChildren($("pages"));current=null;rev++;cache.clear();doc?.destroy();doc=null;$('reader').hidden=true;$('pages').replaceChildren();document.body.style.overflow='';if(document.fullscreenElement)document.exitFullscreen();draw()}
window.onpopstate=closeBook
$('back').onclick=()=>history.back()
function controls(open){
 if(!open&&mode)endStudy()
 $('settings').parentElement.classList.toggle('open',open)
 $('settings').setAttribute('aria-expanded',open)
}
$('settings').onclick=()=>controls(!$('settings').parentElement.classList.contains('open'))
$('stage').onclick=()=>{if(!mode)controls(false);$('jump').hidden=true}
$('go').onclick=()=>{
 if(!doc)return
 const menu=$('jump'), choices=$('choices')
 menu.hidden=!menu.hidden
 if(menu.hidden)return
 $('marks').replaceChildren()
 if(current.page===1&&current.resume>1){
  const resume=document.createElement('button')
  resume.textContent='Resume '+current.resume
  resume.onclick=()=>show(current.resume)
  $('marks').append(resume)
 }
 for(const n of current.marks||[]){
  const mark=document.createElement('button')
  mark.innerHTML=icon('bookmark')+' '+n
  mark.title='Go to bookmark on page '+n
  mark.onclick=()=>show(n,0,true)
  $('marks').append(mark)
 }
 choices.replaceChildren()
 for(let k=1;k<=current.count;k+=paired()&&k>1?2:1){
  const button=document.createElement('button')
  button.textContent=paired()&&k>1&&k<current.count?k+' – '+(k+1):k
  if(k===current.page)button.className='active'
  button.onclick=()=>show(k)
  choices.append(button)
 }
 choices.querySelector('.active')?.scrollIntoView({block:'center'})
}
async function followLink(d,k,link){
 try{
  const actions={FirstPage:1,LastPage:d.numPages,NextPage:k+1,PrevPage:k-1}
  let target=actions[link.action]
  if(link.dest!=null){
   const dest=typeof link.dest==='string'?await d.getDestination(link.dest):link.dest
   const ref=dest[0]
   target=1+(Number.isInteger(ref)?ref:await d.getPageIndex(ref))
  }
  if(d!==doc)return
  if(!Number.isInteger(target)||target<1||target>d.numPages)throw Error()
  trail.push(current.page)
  $('returnLink').hidden=false
  show(target,0,true)
 }catch{if(doc===d)note('This link has no valid destination in this PDF.')}
}
async function addLinks(container,d,k){
 const page=await d.getPage(k),v=page.getViewport({scale:1})
 for(const link of await page.getAnnotations({intent:'display'})){
  if(link.subtype!=='Link'||!link.rect)continue
  const a=document.createElement('a')
  if(/^https?:\/\//i.test(link.url)){
   a.href=link.url;a.target='_blank';a.rel='noopener noreferrer'
   a.title=link.url
  }else if(link.dest!=null||['FirstPage','LastPage','NextPage','PrevPage'].includes(link.action)){
   a.href='#reader';a.title='Go to linked page'
   a.onclick=e=>{e.preventDefault();followLink(d,k,link)}
  }else continue
  const [x,y,u,z]=v.convertToViewportRectangle(link.rect)
  Object.assign(a.style,{left:100*Math.min(x,u)/v.width+'%',top:100*Math.min(y,z)/v.height+'%',
   width:100*Math.abs(x-u)/v.width+'%',height:100*Math.abs(y-z)/v.height+'%'})
  a.setAttribute('aria-label',link.contentsObj?.str||a.title)
  container.append(a)
 }
}
async function show(num,dir=0,linked=false,anchor=null){
 if(!doc)return
 finishStroke();const token=++rev,d=doc,b=current,two=paired(),stage=$('stage'),zoom=scale
 let n=Math.min(b.count,Math.max(1,Math.round(+num)||1))
 if(two&&n>1)n-=n%2
 const group=k=>two&&k>1&&k<b.count?[k,k+1]:[k]
 const nums=group(n),width=stage.clientWidth,height=stage.clientHeight
 $('jump').hidden=true
 $('glass').hidden=true
 $('prev').disabled=n===1
 $('next').disabled=nums.at(-1)===b.count
 if(n>1)b.resume=n
 b.page=n;updateMark();$('page').value=n;$('zoom').textContent=Math.round(scale*100)+'%'
 async function render(k,length){
  const v=(await d.getPage(k)).getViewport({scale:1})
  if(token!==rev)return
  const w=Math.min(width/length,height*v.width/v.height)*zoom
  const res=Math.min(Math.ceil(w*Math.max(devicePixelRatio,lensing?2.5:1.5)),3200,Math.ceil(Math.sqrt(10000000*v.width/v.height)))
  const key=k+'-'+res
  let task=cache.get(key)
  if(!task)task=paint(d,k,res)
  cache.delete(key);cache.set(key,task)
  if(cache.size>6)cache.delete(cache.keys().next().value)
  try{return {c:await task,w}}catch(err){cache.delete(key);throw err}
 }
 try{
  const ready=await Promise.all(nums.map(k=>render(k,nums.length)))
  if(token!==rev)return
  const old=$('pages'),previous=Number(old.dataset.page)
  const fresh=document.createElement('div')
  fresh.className='slide';fresh.dataset.page=n;fresh.dataset.zoom=zoom
  ready.forEach(({c,w},i)=>{
   const sheet=document.createElement('div')
   sheet.className='sheet';sheet.style.width=w+'px'
   sheet.dataset.number=nums[i];sheet.append(c);fresh.append(sheet)
   addLinks(sheet,d,nums[i]).catch(()=>{})
  })
  old.inert=true
  old.removeAttribute('id');fresh.id='pages'
  stage.replaceChildren(old,fresh);refreshText();studyPage()
  fresh.scrollLeft=(fresh.scrollWidth-width)/2
  if(linked&&zoom>1&&nums.length>1){
   fresh.scrollLeft=num===n?0:fresh.scrollWidth-width
  }
  fresh.classList.toggle('zoomed',zoom>1)
  if(anchor){
   const sheet=fresh.children[anchor.index]
   if(sheet){
    const rect=sheet.getBoundingClientRect()
    fresh.scrollLeft+=rect.left+rect.width*anchor.fx-anchor.x
    fresh.scrollTop+=rect.top+rect.height*anchor.fy-anchor.y
   }
  }
  const direction=dir||Math.sign(n-previous)
  if(previous&&previous!==n&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   old.getAnimations().forEach(a=>a.cancel())
   const timing={duration:500,easing:'ease',fill:'both'}
   const at=x=>({transform:'translateX('+x+'%)'})
   const leave=old.animate([at(0),at(-100*direction)],timing)
   fresh.animate([at(100*direction),at(0)],{...timing,fill:'backwards'})
   leave.onfinish=()=>old.remove()
  }else old.remove()
  save(b).catch(()=>note('Could not save reading progress.'))
  if(zoom===1){
   let ahead=nums.at(-1)+1,behind=n-(two&&n>2?2:1)
   for(const k of [ahead,behind]){
    if(k<1||k>b.count||token!==rev)continue
    const pages=group(k)
    await Promise.allSettled(pages.map(p=>render(p,pages.length)))
   }
  }
 }catch{if(token===rev)note(b.url?'Could not load this page. Check your connection and retry.':'Page could not be rendered. Try zooming out.')}
}
function move(dir){
 if(!doc)return
 const p=current.page,step=paired()&&p>1?2:1
 let target=p+dir*step
 if(dir<0&&p>1)show(Math.max(1,target),dir)
 if(dir>0&&target<=current.count)show(target,dir)
}
$('prev').onclick=()=>move(-1)
$('next').onclick=()=>move(1)
$('page').onkeydown=e=>{if(e.key=='Enter'){e.preventDefault();show(e.target.value)}}

$('spread').onclick=()=>{single=!single;show(current.page)}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>note('Fullscreen unavailable'))
for(let id of ['more','minus','zoom'])$(id).onclick=()=>zoomAt(id==='zoom'?1:scale+(id==='more'?.25:-.25))
let resize;window.onresize=()=>{clearTimeout(resize);resize=setTimeout(()=>{if(current&&!flow.active)show(current.page)},100)}
document.onkeydown=e=>{if(flow.active)return;if(folder&&!current&&$('original').hidden)return;if(pop.open||e.target.tagName=='INPUT')return
if(current){
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(e.key==='Escape'){
  if(mode){endStudy();return}
  if(selecting&&!getSelection().isCollapsed){getSelection().removeAllRanges();return}
  if(lensing)setLens(false)
  else if(!$('jump').hidden)$('jump').hidden=true
  else if($('settings').parentElement.classList.contains('open'))controls(false)
  else if(scale!==1)zoomAt(1)
  else history.back()
  return
 }
 if(!doc)return
 const key=e.key.toLowerCase()
 if(key==='+'||key==='=')zoomAt(scale+.25)
 if(key==='-')zoomAt(scale-.25)
 if(key==='0')zoomAt(1)
 if(key==='home')show(1)
 if(key==='end')show(current.count)
 if(!e.repeat&&({t:'selectText',m:'lens',b:'mark',f:'full',g:'go'})[key]){
  e.preventDefault()
  $(({t:'selectText',m:'lens',b:'mark',f:'full',g:'go'})[key]).click()
 }
 if(e.key=='ArrowLeft')$('prev').click();if(e.key=='ArrowRight')$('next').click()}
else if(e.key=='/'){e.preventDefault();$('query').focus()}}
let start,pinch
function touchPair(touches){
 const [a,b]=touches
 return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,d:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
}
function startTouch(e){
 start=null
 if(!doc)return
 if(e.touches.length===1){start=e.touches[0];return}
 if(e.cancelable)e.preventDefault()
 if(pinch||stroke?.penInput)return
 const slide=$('pages')
 if(!slide.dataset.page||slide.dataset.page!==String(current.page))return
 const sheets=[...slide.querySelectorAll('.sheet')]
 if(!sheets.length)return
 if(stroke){
  const s=stroke;stroke=null
  current.notes[s.svg.parentElement.dataset.number]=s.before
  renderNotes(s.svg)
 }
 glass.hidden=true
 getSelection()?.removeAllRanges()
 const center=touchPair(e.touches)
 const rects=sheets.map(s=>s.getBoundingClientRect())
 const index=rects.length===2&&center.x>rects[0].right?1:0
 const r=rects[index]
 const initial=Number(slide.dataset.zoom)||1
 pinch={slide,initial,center,sheets,rects,value:initial,anchor:{index,fx:(center.x-r.left)/r.width,fy:(center.y-r.top)/r.height,x:center.x,y:center.y}}
 for(const [i,sheet] of sheets.entries()){
  sheet.style.transformOrigin=(center.x-rects[i].left)+'px '+(center.y-rects[i].top)+'px'
  sheet.style.willChange='transform'
 }
}
function moveTouch(e){
 if(!pinch||e.touches.length<2)return
 if(e.cancelable)e.preventDefault()
 const p=pinch,c=touchPair(e.touches)
 if(p.slide!==$('pages'))return
 const value=Math.min(4,Math.max(.5,p.initial*c.d/p.center.d))
 p.value=Math.abs(value-1)<.04?1:value
 p.anchor.x=c.x;p.anchor.y=c.y
 const transform='translate('+(c.x-p.center.x)+'px,'+(c.y-p.center.y)+'px) scale('+p.value/p.initial+')'
 for(const sheet of p.sheets)sheet.style.transform=transform
 $('zoom').textContent=Math.round(p.value*100)+'%'
}
function finishTouch(e){
 if(pinch){
  if(e.touches.length>=2)return
  const p=pinch;pinch=null;start=null
  if(e.cancelable)e.preventDefault()
  if(!doc||p.slide!==$('pages'))return
  scale=Math.round(p.value*100)/100
  show(current.page,0,false,scale===1?null:p.anchor)
  return
 }
 const first=start;start=null
 if(!first||e.type==='touchcancel'||mode||scale>1||lensing||(selecting&&!getSelection().isCollapsed))return
 const x=e.changedTouches[0].clientX-first.clientX
 if(Math.abs(x)>65&&Math.abs(x)>Math.abs(e.changedTouches[0].clientY-first.clientY))$(x<0?'next':'prev').click()
}
const surface=$('stage')
surface.style.touchAction='pan-x pan-y'
surface.addEventListener('touchstart',startTouch,{passive:false})
surface.addEventListener('touchmove',moveTouch,{passive:false})
surface.addEventListener('touchend',finishTouch,{passive:false})
surface.addEventListener('touchcancel',finishTouch)
surface.addEventListener('pointerdown',e=>{
 if(pinch&&e.pointerType==='touch')e.stopPropagation()
},true)
surface.addEventListener('pointerdown',e=>{
 if(stroke?.id===e.pointerId)stroke.penInput=e.pointerType==='pen'
})

let lensing=false,drag=null,trail=[]
const glass=$('glass'),stage=$('stage')
function resetTools(){pinch=null;start=null;
 resumeSelection=false
 lensing=false;drag=null;trail=[];glass.hidden=true
 $('returnLink').hidden=true
 $('lens').setAttribute('aria-pressed','false')
 stage.classList.remove('magnifying')
}
$('returnLink').onclick=()=>{
 if(trail.length)show(trail.pop(),0,true)
 $('returnLink').hidden=!trail.length
}
function updateMark(){
 const marked=current.marks?.includes(current.page)||false
 $('mark').setAttribute('aria-pressed',marked)
 $('mark').title=marked?'Remove bookmark (B)':'Bookmark page (B)'
}
$('mark').onclick=()=>{
 if(!doc)return
 const b=current,n=b.page
 const marks=new Set(b.marks)
 if(marks.has(n))marks.delete(n)
 else marks.add(n)
 b.marks=[...marks].sort((a,b)=>a-b)
 updateMark()
 $('jump').hidden=true
 save(b).then(()=>note(marks.has(n)?'Page '+n+' saved in Go To':'Bookmark removed',1800)).catch(()=>note('Unable to save bookmark'))
}
function zoomAt(value,x=innerWidth/2,y=innerHeight/2){
 if(!doc)return
 const sheets=[...$('pages').children]
 let anchor
 for(const [index,sheet] of sheets.entries()){
  const r=sheet.getBoundingClientRect()
  if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom){
   anchor={index,fx:(x-r.left)/r.width,fy:(y-r.top)/r.height,x,y}
   break
  }
 }
 scale=Math.min(4,Math.max(.5,value))
 show(current.page,0,false,scale===1?null:anchor)
}
function setLens(on){
 if(!doc)return
 if(on&&selecting)resumeSelection=true
 if(on&&selecting)setSelection(false)
 if(!on&&resumeSelection){resumeSelection=false;lensing=false;setSelection(true)}
 lensing=on;glass.hidden=true
 stage.classList.toggle('magnifying',on)
 $('lens').setAttribute('aria-pressed',on)
 if(on){
  controls(false)
  zoomAt(scale)
  note('Move over a page to magnify. Press M or tap the lens button to exit.',2500)
 }
}
$('lens').onclick=()=>setLens(!lensing)
stage.ondblclick=e=>{if(!mode&&!e.target.closest('a')&&!lensing&&!selecting)zoomAt(scale===1?2:1,e.clientX,e.clientY)}
stage.addEventListener('wheel',e=>{
 if(!doc||!e.ctrlKey)return
 e.preventDefault()
 zoomAt(scale+(e.deltaY<0?.25:-.25),e.clientX,e.clientY)
},{passive:false})
function magnify(e){
 const sheet=e.target.closest('#pages .sheet')
 if(!sheet||e.target.closest('a')){glass.hidden=true;return}
 const c=sheet.querySelector('canvas'),r=c.getBoundingClientRect()
 const size=Math.min(220,innerWidth*.48),px=Math.round(size*Math.min(2,devicePixelRatio))
 const sx=c.width/r.width,sy=c.height/r.height
 const w=size*sx/2.25,h=size*sy/2.25
 if(glass.width!==px)glass.width=glass.height=px
 glass.style.width=glass.style.height=size+'px'
 glass.style.left=e.clientX+'px'
 glass.style.top=(e.clientY-(e.pointerType==='touch'?size*.6:0))+'px'
 const ctx=glass.getContext('2d')
 ctx.fillStyle='white';ctx.fillRect(0,0,px,px)
 ctx.drawImage(c,(e.clientX-r.left)*sx-w/2,(e.clientY-r.top)*sy-h/2,w,h,0,0,px,px)
 glass.hidden=false
}
stage.onpointerdown=e=>{
 if(inking())return
 if(lensing){if(e.pointerType==='touch'&&e.target.tagName==='CANVAS')e.target.releasePointerCapture(e.pointerId);magnify(e);return}
 if(e.button===0&&scale>1&&e.pointerType==='mouse'&&e.target.tagName==='CANVAS'){
  const s=$('pages')
  drag={x:e.clientX+s.scrollLeft,y:e.clientY+s.scrollTop}
  stage.setPointerCapture(e.pointerId)
 }
}
stage.onpointermove=e=>{
 if(pinch)return;else if(lensing)magnify(e)
 else if(drag){
  $('pages').scrollLeft=drag.x-e.clientX
  $('pages').scrollTop=drag.y-e.clientY
 }
}
stage.onpointercancel=stage.onpointerup=e=>{drag=null;if(e.pointerType==='touch')glass.hidden=true}
stage.onpointerleave=()=>glass.hidden=true
stage.addEventListener('scroll',()=>glass.hidden=true,true)




