paths.moon='M21 13A9 9 0 1 1 11 3a7.5 7.5 0 0 0 10 10Z'
paths.sun='M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1'
function theme(dark){
 document.documentElement.classList.toggle('dark',dark)
 for(const btn of document.querySelectorAll('.theme')){
  btn.innerHTML=icon(dark?'sun':'moon')
  btn.title=dark?'Switch to light mode':'Switch to dark mode'
  btn.setAttribute('aria-label',btn.title)
  btn.onclick=()=>{theme(!dark);localStorage.theme=dark?'light':'dark'}
 }
}
theme(localStorage.theme==='dark')
let selecting=false
$('selectText').onclick=()=>setSelection(!selecting)
function setSelection(on){
 if(on&&lensing)setLens(false)
 selecting=on
 $('selectText').setAttribute('aria-pressed',on)
 getSelection()?.removeAllRanges()
 refreshText()
 if(on)note('Drag over text to select it. Use OCR for scans.')
}
function refreshText(){
 for(const sheet of document.querySelectorAll('#pages .sheet')){
  sheet.querySelector('.textLayer')?.remove()
  if((selecting||mode==='findBook')&&doc)textFor(sheet,current,doc).then(()=>{const layer=sheet.querySelector('.textLayer');if(layer)markHits(layer,Number(sheet.dataset.number))}).catch(()=>note('Could not load selectable text.'))
 }
}
function hasText(content){return content.items.some(item=>item.str?.trim())}
async function textFor(sheet,b,d){
 const n=Number(sheet.dataset.number),layer=document.createElement('div')
 layer.className='textLayer';sheet.append(layer)
 const page=await d.getPage(n),content=await page.getTextContent()
 if(!layer.isConnected)return
 const size=sheet.getBoundingClientRect().width
 const rows=b.ocr?await read('pdf',[b.id,n]):null
 if(!layer.isConnected)return
 if(!rows?.length&&hasText(content)){
  const scale=size/page.getViewport({scale:1}).width
  layer.style.setProperty('--scale-factor',scale)
  await new lib.TextLayer({container:layer,viewport:page.getViewport({scale}),textContentSource:content}).render()
 }else if(rows?.length){
  if(!rows||!layer.isConnected)return
  const measure=document.createElement('canvas').getContext('2d')
  for(const [text,x,y,w,h] of rows){
   const span=document.createElement('span')
   span.textContent=text
   const font=h*sheet.clientHeight+'px Arial'
   measure.font=font
   Object.assign(span.style,{left:x*100+'%',top:y*100+'%',font,transform:'scaleX('+w*size/Math.max(1,measure.measureText(text).width)+')'})
   layer.append(span,document.createElement('br'))
  }
 }
}
function askOCR(files){
 if(!files.length)return
 if(files.every(f=>/\.epub$/i.test(f.name)))return upload(files,false)
 modal('<h2>Recognise scanned text?</h2><p>English OCR makes scanned pages selectable. It runs in this browser while the site is open. Pages with text are skipped.</p><p>Change this later under ••• → OCR.</p>')
 action('Yes, run OCR',()=>upload(files,true),'primary')
 action('No, just add PDF',()=>upload(files,false))
}
let active=false,engine,job
function updateOCR(){
 const b=current
 if(b){
  $('ocr').setAttribute('aria-pressed',!!b.ocr)
  $('ocr').title=b.ocr?'Turn off OCR · '+(b.done||0)+' / '+b.count:'Turn on English OCR'
  $('ocr').textContent=b.ocr&&b.done!==b.count?'OCR '+Math.floor(100*(b.done||0)/b.count)+'%':'OCR'
 }
 $('progress').hidden=!job
 if(job)$('progress').textContent='OCR · '+(job.done||0)+' / '+job.count+' · '+job.name
}
$('progress').onclick=()=>{if(job)menu(job)}
$('ocr').onclick=()=>{if(current)toggleOCR(current)}
async function toggleOCR(b){
 b.ocr=!b.ocr
 if(b.ocr&&b===current)setSelection(true)
 else refreshText()
 updateOCR()
 await save(b)
 note(b.ocr?(b.done===b.count?'OCR text available':'OCR enabled · English'):'OCR off')
 runOCR()
}
async function getEngine(){
 if(!window.Tesseract)await new Promise((ok,fail)=>{
  const script=document.createElement('script')
  script.onload=ok;script.onerror=fail;script.src='./vendor/tesseract/tesseract.min.js';document.head.append(script)
 })
 const base=new URL('./vendor/tesseract/',location.href).href
 return Tesseract.createWorker('eng',1,{workerPath:base+'worker.min.js',workerBlobURL:false,corePath:base+'tesseract-core-lstm.wasm.js',langPath:base.slice(0,-1),cacheMethod:'none',errorHandler:e=>console.warn(e)})
}
async function scan(d,n){
 const page=await d.getPage(n)
 const content=await page.getTextContent()
 if(hasText(content)){
  if(content.items.map(i=>i.str).join('').replace(/\s/g,'').length>=100)return null
  const ops=await page.getOperatorList()
  if(!ops.fnArray.some((op,i)=>op===lib.OPS.paintImageXObject&&ops.argsArray[i][1]*ops.argsArray[i][2]>140000))return null
 }
 engine??=await getEngine()
 const v=page.getViewport({scale:1})
 const c=await paint(d,n,Math.min(1800,2400*v.width/v.height))
 const {data}=await engine.recognize(c,{}, {blocks:true,text:true})
 const rows=[]
 for(const block of data.blocks||[])for(const para of block.paragraphs)for(const line of para.lines){
  const {x0,x1,y0,y1}=line.bbox
  if(line.text.trim())rows.push([line.text.trim(),x0/c.width,y0/c.height,(x1-x0)/c.width,(y1-y0)/c.height])
 }
 c.width=c.height=0
 return rows
}
function storeRows(key,rows){
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('pdf','readwrite')
  tx.objectStore('pdf').put(rows,key)
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)
 })
}
async function runOCR(){
 if(active)return
 active=true
 while((job=books.find(b=>b.ocr&&!b.deleted&&(b.done||0)<b.count))){
  const b=job
  let d
  try{
   updateOCR()
   d=await openDocument(b)
   while(b.ocr&&!b.deleted&&(b.done||0)<b.count){
    let n=(b.done||0)+1
    if(b.url){
     b.recognised??={}
     if(current===b){
      const visible=flow.active?[flow.page]:[...document.querySelectorAll('#pages .sheet')].map(el=>Number(el.dataset.number))
      n=visible.find(k=>!b.recognised[k])||n
     }
     if(b.recognised[n])n=Array.from({length:b.count},(_,i)=>i+1).find(k=>!b.recognised[k])
     if(!n){b.done=b.count;await save(b);break}
    }
    const rows=await scan(d,n)
    if(b.deleted||!b.ocr)break
    if(rows)await storeRows([b.id,n],rows)
    if(b.url){b.recognised[n]=true;b.done=Object.keys(b.recognised).length}else b.done=n
    await save(b)
    if(rows&&current===b){pageText.delete(n);flow.refresh(n,rows)}
    if(rows&&current===b&&(selecting||mode==='findBook')){
     const sheet=document.querySelector('#pages [data-number="'+n+'"]')
     if(sheet){sheet.querySelector('.textLayer')?.remove();await textFor(sheet,b,doc)}
    }
    updateOCR()
    if(!b.url&&n%10===0)await d.cleanup()
    await new Promise(r=>setTimeout(r,b.url?240:20))
   }
   if(b.done===b.count)note('OCR complete. Drag to select text or press T to toggle selection.')
  }catch(err){
   console.warn(err);b.ocr=false;await save(b).catch(()=>{})
   note('OCR paused. Check your connection and browser storage, then toggle OCR to retry.',6500)
  }finally{await d?.destroy()}
 }
 active=false;updateOCR()
 if(engine){engine.terminate();engine=null}
}

