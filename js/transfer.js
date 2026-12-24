function transferMenu(){
 modal('<h2>Transfer library</h2><p>Save your books, folders, notes and bookmarks together. Keep the file private. OCR runs again when you import.</p><input id="backup" type="file" accept=".folio" hidden>')
 action('Export library',async()=>{
  try{
   const files=[],items=[]
   for(const b of books.filter(b=>!b.url&&!b.deleted)){
    const f=await read('pdf',b.id)
    files.push(f)
    const {id,name,added,notes,marks,resume,ocr,sub,writing,place,readingMode}=b
    items.push({id,name,added,notes,marks,resume,ocr,sub,writing,place,readingMode,size:f.size})
   }
   const header=new TextEncoder().encode(JSON.stringify({version:1,library,items}))
   const len=new DataView(new ArrayBuffer(4));len.setUint32(0,header.length)
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([len.buffer,header,...files],{type:'application/octet-stream'}))
   a.download='Folio-'+new Date().toISOString().slice(0,10)+'.folio'
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),120000)
   pop.close()
  }catch{note('Export failed. Check browser storage.')}
 },'primary')
 action('Import library',()=>$('backup').click())
 $('backup').onchange=async e=>{
  const f=e.target.files[0]
  if(!f)return
  try{
   let offset=4+new DataView(await f.slice(0,4).arrayBuffer()).getUint32(0)
   if(offset>f.size||offset>256000000)throw Error()
   const {version,items,library:other}=JSON.parse(await f.slice(4,offset).text())
   const uuid=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id)
   if(version!==1||!Array.isArray(items)||!Array.isArray(other.folders)||items.reduce((sum,b)=>sum+b.size,offset)!==f.size)throw Error()
   pop.close()
   const added=[]
   for(const item of items){
    if(!uuid(item.id)||!Number.isSafeInteger(item.size)||item.size<1)throw Error()
    const file=f.slice(offset,offset+item.size,item.sub==='EPUB'?'application/epub+zip':'application/pdf');offset+=item.size
    if(books.some(b=>b.id===item.id&&!b.deleted))continue
    note('Restoring '+String(item.name),60000)
    const extra={...flow.restore(item),readingMode:item.readingMode===true}
    if(item.sub==='EPUB'){
     const book=await epub.book(file)
     Object.assign(book,extra,{id:item.id,name:String(item.name),added:Number(item.added)||Date.now(),marks:(item.marks||[]).filter(Number.isInteger)})
     await save(book,file);books.push(book);added.push(book);continue
    }
    const d=await pdf(file)
    try{
     const cover=(await paint(d,1,480)).toDataURL('image/jpeg',.88)
     const b={...extra,id:item.id,added:Number(item.added)||Date.now(),cover,name:String(item.name),sub:'PDF',count:d.numPages,ocr:!!item.ocr,resume:Number(item.resume)||1,marks:(item.marks||[]).filter(n=>Number.isInteger(n)&&n>0&&n<=d.numPages),notes:{}}
     for(const [n,rows] of Object.entries(item.notes||{})){
      if(!/^\d+$/.test(n))continue
      b.notes[n]=rows.filter(s=>/^#[\da-f]{6}$/i.test(s.color)&&/^[MLlZ0-9., -]+$/.test(s.d)&&Number.isFinite(s.width)&&Number.isFinite(s.alpha))
     }
     await save(b,file);books.push(b);added.push(b)
    }finally{await d.destroy()}
   }
   for(const f of other.folders)if(uuid(f.id)&&!library.folders.some(existing=>existing.id===f.id))library.folders.push({id:f.id,name:String(f.name)})
   for(const b of [...starter,...added]){
    const id=other.members[b.id]
    if(!library.members[b.id]&&library.folders.some(f=>f.id===id))library.members[b.id]=id
   }
   enter('');runOCR();note(added.length+' books restored. Existing books kept.')
  }catch{pop.close();draw();note('Import incomplete. Check the backup file and available space.',6000)}
 }
}
