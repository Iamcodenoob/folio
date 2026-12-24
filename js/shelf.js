const library=JSON.parse(localStorage.shelf||'null')||{folders:[],members:{},recent:{},sort:'Newest added',flat:false}
let folder='',filter='All types',minPages=0,maxPages=0,dragged=null,suppressClick=false
const types={'All types':()=>true,'My PDFs':b=>b.sub==='PDF','EPUBs':b=>b.sub==='EPUB','Original textbooks':b=>b.url,'Recently opened':b=>library.recent[b.id],'Bookmarked':b=>b.marks?.length,'Annotated':b=>b.writing?.length||Object.values(b.notes||{}).some(a=>a.length),'OCR enabled':b=>b.ocr,'Ungrouped':b=>!library.members[b.id]}
const titleOf=b=>b.name+' '+b.sub
const sorts={'Newest added':(a,b)=>b.added-a.added,'Oldest added':(a,b)=>a.added-b.added,'Title A–Z':(a,b)=>titleOf(a).localeCompare(titleOf(b),'en',{numeric:true}),'Title Z–A':(a,b)=>sorts['Title A–Z'](b,a),'Most pages':(a,b)=>b.count-a.count,'Fewest pages':(a,b)=>a.count-b.count,'Last opened':(a,b)=>(library.recent[b.id]||0)-(library.recent[a.id]||0)}
function persist(){localStorage.shelf=JSON.stringify(library)}
function clearFilters(){filter='All types';minPages=maxPages=0;$('query').value='';draw()}
function enter(id){hideGroup(true);folder=id;library.flat=false;persist();clearFilters();document.querySelector('main').scrollLeft=0}
$('up').onclick=()=>enter('')
$('clear').onclick=clearFilters
$('editFolder').onclick=()=>folderMenu(library.folders.find(f=>f.id===folder))
function draw(){
 if(folder){renderGroup();return}
 const area=$('books'),q=$('query').value.trim().toLowerCase(),here=library.folders.find(f=>f.id===folder)
 const filtering=!!(q||filter!=='All types'||minPages||maxPages)
 const list=books.filter(b=>!b.deleted&&(!folder||library.members[b.id]===folder)&&types[filter](b)&&b.count>=minPages&&(!maxPages||b.count<=maxPages)&&titleOf(b).toLowerCase().includes(q)).sort(sorts[library.sort])
 const grouped=!library.flat&&!folder&&!filtering
 const visible=grouped?list.filter(b=>!library.members[b.id]):list
 const folders=grouped?library.folders:!folder&&q&&!library.flat?library.folders.filter(f=>f.name.toLowerCase().includes(q)&&filter==='All types'&&!minPages&&!maxPages):[]
 const total=visible.length+folders.length
 $('shelfBar').hidden=!folder&&!filtering&&!library.flat
 $('up').hidden=!here&&!library.flat;$('editFolder').hidden=!here;$('clear').hidden=!filtering
 $('place').textContent=here?.name||(library.flat?'All books':filtering?list.length+' results':'')
 $('options').classList.toggle('chosen',filtering||library.sort!=='Newest added'||library.flat)
 area.replaceChildren();area.classList.toggle('filtered',total<7)
 area.style.setProperty('--cols',Math.max(1,Math.min(7,total)))
 $('empty').hidden=!!total
 $('empty').textContent=here&&!filtering?'Empty folder. Add a book here or drag a book onto this folder.':'No matching books'
 for(const f of folders){
  const items=books.filter(b=>!b.deleted&&library.members[b.id]===f.id).sort(sorts[library.sort])
  const el=document.createElement('button')
  el.className='folder';el.dataset.id=f.id;el.title=f.name
  const mosaic=document.createElement('span');mosaic.className=items.length<=4?'mosaic few':'mosaic'
  for(const b of items.slice(0,9)){
   const img=new Image();img.alt='';img.draggable=false;img.src=b.url?new URL(covers[b.i],b.url).href:b.cover;mosaic.append(img)
  }
  const label=document.createElement('strong');label.textContent=f.name
  const count=document.createElement('small');count.textContent=items.length+(items.length===1?' book':' books')
  el.append(mosaic,label,count);el.onclick=()=>{if(!suppressClick)openGroup(f,mosaic)}
  area.append(tile(el,()=>folderMenu(f),null,f))
 }
 for(const b of visible)area.append(tile(makeBook(b),()=>menu(b),b))
}
function tile(el,options,b,f){
 const wrap=document.createElement('div');wrap.className='tile'
 const more=document.createElement('button');more.className='manage';more.innerHTML=icon('dots');more.title='Options for '+el.title
 more.onclick=options;el.oncontextmenu=e=>{e.preventDefault();if(!suppressClick&&e.pointerType!=='touch')options()}
 wrap.append(el,more)
 const receive=source=>{
  if(!source||b===source)return
  if(f)assign([source],f.id)
  else nameFolder(null,[b,source])
 }
 wrap.receive=receive
 if(b){
  el.draggable=true;el.firstChild.draggable=false
  el.ondragstart=e=>{dragged=b;e.dataTransfer.setData('text/plain',b.id);e.dataTransfer.effectAllowed='move'}
  el.ondragend=()=>{dragged=null;document.querySelectorAll('.over').forEach(t=>t.classList.remove('over'))}
  touchDrag(el,b)
 }
 wrap.ondragover=e=>{if(!dragged||b===dragged)return;e.preventDefault();e.dataTransfer.dropEffect='move';wrap.classList.add('over')}
 wrap.ondragleave=e=>{if(!wrap.contains(e.relatedTarget))wrap.classList.remove('over')}
 wrap.ondrop=e=>{if(!dragged)return;e.preventDefault();e.stopPropagation();wrap.classList.remove('over');receive(dragged);dragged=null}
 return wrap
}
function touchDrag(el,b){
 let delay,ghost,target
 el.addEventListener('touchstart',e=>{
  const t=e.touches[0]
  delay=setTimeout(()=>{
   suppressClick=true
   ghost=el.firstChild.cloneNode();ghost.className='floating';document.body.append(ghost)
   position(t)
  },400)
 },{passive:true})
 function position(t){
  ghost.style.left=t.clientX+'px';ghost.style.top=t.clientY+'px'
  target?.classList.remove('over')
  target=document.elementFromPoint(t.clientX,t.clientY)?.closest('.tile')
  target?.classList.add('over')
 }
 el.addEventListener('touchmove',e=>{clearTimeout(delay);if(ghost){e.preventDefault();position(e.touches[0])}},{passive:false})
 function finish(e){
  clearTimeout(delay);if(!ghost)return
  ghost.remove();ghost=null;target?.classList.remove('over')
  if(e.type==='touchend')target?.receive(b)
  setTimeout(()=>suppressClick=false,400)
 }
 el.ontouchend=el.ontouchcancel=finish
}
function assign(items,id){
 for(const b of items)library.members[b.id]=id
 persist();pop.close();enter('');note(id?'Moved to '+library.folders.find(f=>f.id===id).name:'Moved to shelf',1600)
}
function nameFolder(f,items=[]){
 modal('<h2>'+(f?'Rename folder':'New folder')+'</h2><input id="folderName" aria-label="Folder name" placeholder="Folder name" maxlength="60">')
 const field=$('folderName');field.value=f?.name||'';field.focus();field.select()
 function commit(){
  const name=field.value.trim()
  if(!name){field.focus();return}
  if(f){f.name=name;persist();pop.close();draw()}
  else{const id=crypto.randomUUID();library.folders.push({name,id});assign(items,id)}
 }
 field.onkeydown=e=>{if(e.key==='Enter')commit()}
 action(f?'Rename':'Create folder',commit,'primary')
}
function folderMenu(f){
 modal('<h2>'+escapeHTML(f.name)+'</h2>')
 action('Rename folder',()=>nameFolder(f))
 action('Dissolve folder',()=>{
  box.innerHTML='<h2>Remove folder?</h2><p>All books will return to the shelf.</p>'
  action('Remove folder',()=>{library.folders=library.folders.filter(x=>x!==f);assign(books.filter(b=>library.members[b.id]===f.id),'')},'danger')
 },'danger')
}
function moveMenu(b){
 modal('<h2>Move to folder</h2>')
 action('New folder',()=>nameFolder(null,[b]),'primary')
 if(library.members[b.id])action('Move to shelf',()=>assign([b],''))
 for(const f of library.folders)if(f.id!==library.members[b.id])action(f.name,()=>assign([b],f.id))
}
$('options').onclick=()=>{
 modal('<h2>Library</h2><div class="fields"><label>View<select id="view"><option>Folders</option><option>All books</option></select></label><label>Sort by<select id="sortBy"></select></label><label>Filter<select id="kind"></select></label><label>Pages <span><input type="number" min="1" placeholder="Min" id="low"> – <input type="number" min="1" id="high" placeholder="Max"></span></label></div>')
 for(const [el,obj,value] of [[$('sortBy'),sorts,library.sort],[$('kind'),types,filter]]){for(const name in obj)el.add(new Option(name,name));el.value=value}
 $('view').selectedIndex=+library.flat
 $('low').value=minPages||'';$('high').value=maxPages||''
 action('Apply',()=>{
  const low=+$('low').value,high=+$('high').value
  if(low<0||high<0||high&&high<low){$('high').setCustomValidity('Enter a valid page range');$('high').reportValidity();return}
  library.flat=!!$('view').selectedIndex;if(library.flat)folder=''
  library.sort=$('sortBy').value;filter=$('kind').value;minPages=low;maxPages=high
  persist();pop.close();draw()
 },'primary')
 action('New folder',()=>nameFolder())
 action('Transfer library',transferMenu)
 action('Reset',()=>{library.sort='Newest added';pop.close();enter('')})
}

const shade=$('shade'),panel=$('group'),track=$('groupPages'),dots=$('indicators')
let originTile,groupPage=0,closing=false
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
function focusGroup(on){
 for(const el of document.querySelectorAll('header,main,#shelfBar,#progress'))el.inert=on
 document.body.classList.toggle('inGroup',on)
}
function groupTransform(){
 const a=originTile.getBoundingClientRect(),b=panel.getBoundingClientRect()
 return 'translate('+(a.left+a.width/2-b.left-b.width/2)+'px,'+(a.top+a.height/2-b.top-b.height/2)+'px) scale('+Math.min(a.width/b.width,a.height/b.height)+')'
}
function openGroup(f,mosaic){
 originTile=mosaic;folder=f.id;groupPage=0
 shade.hidden=false;focusGroup(true);renderGroup()
 panel.focus({preventScroll:true})
 if(reduceMotion())return
 const start=groupTransform()
 panel.animate([{transform:start,opacity:.35},{transform:'scale(1.025)',opacity:1,offset:.79},{transform:'none'}],{duration:350,easing:'cubic-bezier(.2,.75,.28,1)'})
 shade.animate([{opacity:0},{opacity:1}],{duration:185})
}
function hideGroup(now=false){
 if(!folder||closing)return
 closing=true
 const id=folder
 const finish=()=>{
  shade.hidden=true;folder='';closing=false;focusGroup(false);track.replaceChildren()
  if(!now){
   draw()
   document.querySelector('.folder[data-id="'+id+'"]')?.focus({preventScroll:true})
  }
 }
 if(now||reduceMotion())return finish()
 const end=groupTransform()
 panel.animate([{transform:'none'},{transform:end,opacity:.3}],{duration:215,easing:'cubic-bezier(.38,0,.75,.5)'})
 shade.animate([{opacity:1},{opacity:0}],{duration:215}).onfinish=finish
}
function renderGroup(){
 const f=library.folders.find(f=>f.id===folder)
 if(!f)return hideGroup(true)
 $('groupTitle').textContent=f.name
 const items=books.filter(b=>!b.deleted&&library.members[b.id]===folder).sort(sorts[library.sort])
 const count=Math.max(1,Math.ceil(items.length/9))
 groupPage=Math.min(groupPage,count-1)
 track.replaceChildren();dots.replaceChildren()
 for(let i=0;i<count;i++){
  const grid=document.createElement('div');grid.className='groupGrid'
  for(const b of items.slice(i*9,i*9+9))grid.append(tile(makeBook(b),()=>menu(b),b))
  if(!items.length){
   const add=document.createElement('button');add.innerHTML=icon('plus')+'Add book';add.onclick=()=>$('files').click();grid.append(add)
  }
  track.append(grid)
  if(count>1){
   const dot=document.createElement('button');dot.title='Page '+(i+1)
   dot.onclick=()=>turnGroup(i)
   dots.append(dot)
  }
 }
 dots.hidden=count===1
 track.scrollLeft=groupPage*track.clientWidth
 updateDots()
}
function updateDots(){Array.from(dots.children).forEach((d,i)=>d.classList.toggle('selected',i===groupPage))}
function turnGroup(i){
 track.scrollTo({left:Math.max(0,Math.min(i,track.children.length-1))*track.clientWidth,behavior:reduceMotion()?'instant':'smooth'})
}
track.onscroll=()=>{if(track.clientWidth){groupPage=Math.round(track.scrollLeft/track.clientWidth);updateDots()}}
$('groupMenu').onclick=()=>folderMenu(library.folders.find(f=>f.id===folder))
$('groupTitle').onclick=()=>nameFolder(library.folders.find(f=>f.id===folder))
$('dismissGroup').onclick=()=>hideGroup()
shade.onclick=e=>{if(e.target===shade)hideGroup()}
document.addEventListener('keydown',e=>{
 if(!folder||pop.open||current||!$('original').hidden)return
 if(e.key==='Escape'){e.preventDefault();hideGroup()}
 if(e.key==='ArrowRight')turnGroup(groupPage+1)
 if(e.key==='ArrowLeft')turnGroup(groupPage-1)
})
