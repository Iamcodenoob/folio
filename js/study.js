let penOnly=localStorage.penOnly==='true'
let resumeSelection=false,restoreAfterStudy=false
let mode='',stroke=null,erase=false,historyEdits=[],hits=[],cursor=-1,term='',searchId=0,searchTimer
const pageText=new Map(),bar=$('settings').parentElement,tools=$('tools')
const inking=()=>mode==='pen'||mode==='highlight'
const colors={pen:'#2464ef',highlight:'#ffda1f'}
function endStudy(){
 finishStroke()
 if(restoreAfterStudy){selecting=true;$('selectText').setAttribute('aria-pressed','true');restoreAfterStudy=false}
 mode='';erase=false;searchId++;clearTimeout(searchTimer)
 bar.classList.remove('studying');stage.classList.remove('inking')
 tools.hidden=true;tools.replaceChildren();bar.scrollLeft=0
 document.querySelectorAll('.matches').forEach(e=>e.remove())
 refreshText()
}
function resetStudy(){endStudy();pageText.clear();historyEdits=[];hits=[];term='';cursor=-1}
function chooseTool(kind){
 if(!doc)return
 if(lensing)setLens(false)
 endStudy()
 restoreAfterStudy=selecting
 if(selecting)setSelection(false)
 mode=kind;controls(true);bar.classList.add('studying');tools.hidden=false
 stage.classList.toggle('inking',inking())
 if(mode==='findBook'){
  tools.innerHTML='<input id="phrase" type="search" placeholder="Find in PDF" aria-label="Find in PDF"><small id="matchesCount" aria-live="polite"></small><button id="beforeHit" title="Previous result">'+icon('prev')+'</button><button id="afterHit" title="Next result">'+icon('next')+'</button>'
  $('phrase').value=term;$('phrase').focus();$('phrase').select()
  $('phrase').oninput=()=>{searchId++;clearTimeout(searchTimer);searchTimer=setTimeout(searchBook,220)}
  $('phrase').onkeydown=e=>{
   if(e.key==='Escape'){e.preventDefault();endStudy()}
   if(e.key==='Enter'){e.preventDefault();if(searchTimer){clearTimeout(searchTimer);searchBook()}else advance(e.shiftKey?-1:1)}
  }
  $('beforeHit').onclick=()=>advance(-1);$('afterHit').onclick=()=>advance(1)
  if(term)searchBook()
 }else{
  tools.innerHTML='<button id="inkPen" title="Handwrite">Pen</button><button id="inkHigh" title="Highlighter">Highlight</button><input type="color" id="tint" aria-label="Ink colour"><button id="thick" title="Change width"></button><button id="onlyPen" title="Ignore fingers while writing">Pen only</button><button id="rub">Erase</button><button id="undo">Undo</button>'
  $('inkPen').onclick=()=>chooseTool('pen');$('inkHigh').onclick=()=>chooseTool('highlight')
  $(mode==='pen'?'inkPen':'inkHigh').classList.add('active')
  $('tint').value=colors[mode];$('tint').oninput=e=>colors[mode]=e.target.value
  $('thick').textContent=widths[mode]+' px'
  $('thick').onclick=()=>{const sizes=mode==='pen'?[2,4,7]:[14,24,36];widths[mode]=sizes[(sizes.indexOf(widths[mode])+1)%3];$('thick').textContent=widths[mode]+' px'}
  $('onlyPen').classList.toggle('active',penOnly)
  $('onlyPen').setAttribute('aria-pressed',penOnly)
  $('onlyPen').onclick=()=>{
   penOnly=!penOnly;localStorage.penOnly=penOnly
   $('onlyPen').classList.toggle('active',penOnly)
   $('onlyPen').setAttribute('aria-pressed',penOnly)
  }
  $('rub').onclick=()=>{erase=!erase;$('rub').classList.toggle('active',erase)}
  $('undo').onclick=undo
 }
 const done=document.createElement('button');done.title='Done';done.innerHTML=icon('close');done.onclick=endStudy;tools.append(done)
 bar.scrollLeft=0
}
for(const id of ['pen','highlight','findBook'])$(id).onclick=()=>chooseTool(id)
const widths={pen:4,highlight:24},ns='http://www.w3.org/2000/svg'
function studyPage(){
 for(const sheet of document.querySelectorAll('#pages .sheet')){
  const svg=document.createElementNS(ns,'svg')
  svg.setAttribute('viewBox','0 0 1000 1000');svg.setAttribute('preserveAspectRatio','none')
  svg.classList.add('annotations');sheet.append(svg)
  svg.oncontextmenu=e=>e.preventDefault();svg.onpointerdown=beginStroke;svg.onpointermove=extendStroke
  svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=finishStroke
  renderNotes(svg)
 }
}
function pageNotes(svg){
 current.notes??={}
 return current.notes[svg.parentElement.dataset.number]??=[]
}
function pathFor(item){
 const path=document.createElementNS(ns,'path')
 for(const [key,value] of Object.entries({d:item.d,stroke:item.color,'stroke-width':item.width,'stroke-opacity':item.alpha,'stroke-linecap':'round','stroke-linejoin':'round',fill:'none'}))path.setAttribute(key,value)
 if(item.solid){path.setAttribute('fill',item.color);path.setAttribute('stroke-width','0.5')}
 return path
}
function renderNotes(svg){svg.replaceChildren(...pageNotes(svg).map(pathFor))}
function point(svg,e){
 const r=svg.getBoundingClientRect()
 return [Math.round(1000*(e.clientX-r.left)/r.width),Math.round(1000*(e.clientY-r.top)/r.height)]
}
function beginStroke(e){
 if(!inking()||stroke)return
 if(e.pointerType==='touch'&&penOnly)return
 const eraser=erase||(e.pointerType==='pen'&&(e.button===5||e.button===2))
 if(e.button!==0&&!eraser)return
 e.preventDefault()
 const svg=e.currentTarget,[x,y]=point(svg,e)
 svg.setPointerCapture(e.pointerId)
 const item={color:colors[mode],width:widths[mode],alpha:mode==='pen'?1:.42,d:'M'+x+' '+y+'l.01 0'}
 const pressure=e.pointerType==='pen'&&mode==='pen'&&!eraser
 stroke={svg,item,path:pathFor(item),id:e.pointerId,before:[...pageNotes(svg)],erase:eraser,points:pressure?[[x,y,e.pressure]]:null}
 if(eraser)extendStroke(e)
 else svg.append(stroke.path)
}
function extendStroke(e){
 if(!stroke||stroke.id!==e.pointerId)return
 const {svg,item,path}=stroke,[x,y]=point(svg,e)
 if(stroke.erase){
  const notes=pageNotes(svg)
  for(let i=notes.length-1;i>=0;i--){
   if(svg.children[i].isPointInStroke(new DOMPoint(x,y))||(notes[i].solid&&svg.children[i].isPointInFill(new DOMPoint(x,y)))){
    notes.splice(i,1);svg.children[i].remove();stroke.changed=true
   }
  }
 }else{
  const samples=e.getCoalescedEvents?.()||[]
  for(const s of samples.length?samples:[e]){
   const [u,v]=point(svg,s)
   item.d+='L'+u+' '+v
   if(stroke.points)stroke.points.push([u,v,s.pressure])
  }
  path.setAttribute('d',item.d)
 }
}
function finishStroke(e){
 if(!stroke||(e&&stroke.id!==e.pointerId))return
 const s=stroke;stroke=null
 if(s.points?.length>1){
  const left=[],right=[]
  s.points.forEach(([x,y,p],i)=>{
   const a=s.points[Math.max(i-1,0)],b=s.points[Math.min(i+1,s.points.length-1)]
   const angle=Math.atan2(b[1]-a[1],b[0]-a[0])+Math.PI/2,r=s.item.width*(.18+.72*p)
   const dx=Math.cos(angle)*r,dy=Math.sin(angle)*r
   left.push((x+dx).toFixed(2)+','+(y+dy).toFixed(2));right.push((x-dx).toFixed(2)+','+(y-dy).toFixed(2))
  })
  s.item.d='M'+left.concat(right.reverse()).join('L')+'Z'
  s.item.solid=true
  s.path.replaceWith(pathFor(s.item))
 }
 if(!s.erase)pageNotes(s.svg).push(s.item)
 else if(!s.changed)return
 historyEdits.push({n:s.svg.parentElement.dataset.number,before:s.before})
 if(historyEdits.length>60)historyEdits.shift()
 save(current).catch(()=>note('Could not save your notes. Check browser storage.'))
}
function undo(){
 const visible=[...document.querySelectorAll('#pages .annotations')]
 const i=historyEdits.findLastIndex(h=>visible.some(svg=>svg.parentElement.dataset.number===h.n))
 if(i<0){note('No more edits to undo on this spread.');return}
 const h=historyEdits.splice(i,1)[0]
 current.notes[h.n]=h.before;visible.forEach(renderNotes)
 save(current).catch(()=>note('Could not save changes.'))
}
function normal(s){return s.normalize('NFKC').toLowerCase().replace(/\s+/g,'')}
async function searchBook(){
 searchTimer=null
 const id=++searchId,d=doc,b=current
 term=$('phrase').value.trim()
 const q=normal(term)
 hits=[];cursor=-1
 document.querySelectorAll('.matches').forEach(e=>e.remove())
 $('matchesCount').textContent=''
 if(!q)return
 let missed=0,scans=0
 for(let n=1;n<=d.numPages;n++){
  if(id!==searchId)return
  try{
   let text=pageText.get(n)
   if(text===undefined){
    const content=b.url?{items:[]}:await (await d.getPage(n)).getTextContent()
    text=normal(content.items.map(i=>i.str).join(''))
    if(b.ocr&&text.length<100){const rows=await read('pdf',[b.id,n]);if(rows?.length)text=normal(rows.map(row=>row[0]).join(''))}
    if(id!==searchId)return
    if(text)pageText.set(n,text)
   }
   if(!text)scans++
   let index=0,offset=0
   while((offset=text.indexOf(q,offset))!==-1){
    hits.push({n,index:index++});offset+=q.length
   }
   if(cursor===-1&&hits.length){cursor=0;goHit()}
  }catch{missed++}
  if(id!==searchId)return
  if(n%8===0){countHits(true);await new Promise(r=>setTimeout(r,0))}
 }
 if(id!==searchId)return
 countHits(false)
 if(missed)note(missed+' pages could not be searched.')
 else if(scans&&!hits.length)note(b.ocr?'Some pages have no text yet. Retry when OCR finishes.':'Enable OCR to search scanned pages.')
}
function countHits(busy=false){
 $('matchesCount').textContent=(hits.length?(cursor+1)+' / '+hits.length:busy?'Searching':'No matches')+(busy&&hits.length?'…':'')
}
function advance(dir){
 if(!hits.length)return
 cursor=(cursor+dir+hits.length)%hits.length
 goHit()
}
function goHit(){
 const {n}=hits[cursor]
 countHits()
 if(document.querySelector('#pages [data-number="'+n+'"]'))refreshText()
 else show(n,0,true)
}
function markHits(layer,n){
 if(mode!=='findBook'||!layer.isConnected||!term)return
 const sheet=layer.parentElement,q=normal(term),r=sheet.getBoundingClientRect()
 sheet.querySelector('.matches')?.remove()
 if(!q)return
 const marks=document.createElement('div');marks.className='matches';sheet.append(marks)
 const offsets=[];let text=''
 for(const span of layer.querySelectorAll('span')){
  const node=span.firstChild
  if(!node||node.nodeType!==3)continue
  for(let j=0;j<node.length;j++){
   const ch=normal(node.data[j]);text+=ch
   for(let k=0;k<ch.length;k++)offsets.push([node,j])
  }
 }
 let pos=0,index=0
 while((pos=text.indexOf(q,pos))!==-1){
  const range=document.createRange(),last=offsets[pos+q.length-1]
  range.setStart(...offsets[pos]);range.setEnd(last[0],last[1]+1)
  const active=hits[cursor]?.n===n&&hits[cursor].index===index
  for(const rect of range.getClientRects()){
   if(!rect.width)continue
   const el=document.createElement('span')
   if(active)el.className='hit'
   Object.assign(el.style,{left:(rect.left-r.left)+'px',top:(rect.top-r.top)+'px',width:rect.width+'px',height:rect.height+'px'})
   marks.append(el)
  }
  pos+=q.length;index++
 }
 const target=marks.querySelector('.hit')
 if(target&&scale>1){
  const s=$('pages')
  s.scrollTop=sheet.offsetTop+target.offsetTop-s.clientHeight/2
  s.scrollLeft=sheet.offsetLeft+target.offsetLeft-s.clientWidth/2
 }
}

