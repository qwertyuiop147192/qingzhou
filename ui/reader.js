import {Unzip,UnzipInflate} from 'fflate'
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs'
import {WorkerMessageHandler} from 'pdfjs-dist/legacy/build/pdf.worker.mjs'
globalThis.pdfjsWorker={WorkerMessageHandler}
function office(bytes,type){
 const files=[],seen=new Set()
 let total=0,count=0
 const zip=new Unzip(file=>{
  if(++count>2500)throw Error()
  const path=file.name
  if(!(type==='docx'?path==='word/document.xml':/^ppt\/slides\/slide\d{1,5}\.xml$/.test(path)))return
  if(seen.has(path)||seen.size>=150)throw Error()
  seen.add(path)
  const decoder=new TextDecoder('utf-8',{fatal:true})
  let xml=''
  file.ondata=(err,b,end)=>{
   if(err||(total+=b.length)>8*1024*1024)throw Error()
   xml+=decoder.decode(b,{stream:!end})
   if(end)files.push([Number(path.match(/\d+/)?.[0]||1),xml])
  }
  file.start()
 })
 zip.register(UnzipInflate)
 for(let i=0;i<bytes.length;i+=4096)zip.push(bytes.subarray(i,i+4096),i+4096>=bytes.length)
 if(files.length!==seen.size||!files.length)throw Error()
 return files.sort((a,b)=>a[0]-b[0])
}
onmessage=async({data:{bytes,type}})=>{
 try{
  if(type!=='pdf')return postMessage({xml:office(bytes,type)})
  const pdf=await getDocument({data:bytes,isEvalSupported:false,useWasm:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:true,verbosity:0}).promise
  if(pdf.numPages>150)throw Error()
  const pages=[]
  let size=0
  for(let i=1;i<=pdf.numPages;i++){
   const p=await pdf.getPage(i),contents=await p.getTextContent()
   const text=contents.items.map(x=>x.str+(x.hasEOL?'\n':'')).join('')
   if((size+=text.length)>240000)throw Error()
   pages.push([i,text]);p.cleanup()
  }
  postMessage({pages})
 }catch{postMessage({error:true})}
}

