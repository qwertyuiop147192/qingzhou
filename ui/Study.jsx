import React,{useState,useEffect,useRef} from 'react'
import MarkdownIt from 'markdown-it'
import {z} from 'zod'
import {instruction,pack,decode,grade,local} from './cards.js'
import {newId} from './assistantCore.js'
const md=new MarkdownIt({html:false,linkify:false,breaks:true,maxNesting:16}).disable(['link','image','autolink','reference'])
export function Answer({text}){
 return <div className="md" dangerouslySetInnerHTML={{__html:md.render(String(text))}}/>
}
async function extract(file){
 const type=file.name.split('.').pop().toLowerCase()
 if(!file.size||file.size>12*1024*1024)throw Error()
 const bytes=new Uint8Array(await file.arrayBuffer())
 if(['txt','md'].includes(type)){
  if(bytes.length>960000||bytes.includes(0))throw Error()
  return [[1,new TextDecoder('utf8',{fatal:true}).decode(bytes)]]
 }
 if(!['pptx','docx','pdf'].includes(type))throw Error()
 const url=URL.createObjectURL(new Blob([QZ_READER],{type:'text/javascript'}))
 let worker,timer
 try{
  worker=new Worker(url)
  const r=await new Promise((ok,bad)=>{
   timer=setTimeout(bad,20000)
   worker.onmessage=e=>{if(e.data?.pages||e.data?.xml)ok(e.data);else if(e.data?.error)bad()};worker.onerror=bad
   worker.postMessage({type,bytes},[bytes.buffer])
  })
  if(r.pages)return r.pages
  return r.xml.map(([no,src])=>{
   if(/<!DOCTYPE|<!ENTITY/i.test(src))throw Error()
   const doc=new DOMParser().parseFromString(src,'application/xml')
   if(doc.querySelector('parsererror'))throw Error()
   return [no,Array.from(doc.getElementsByTagNameNS('*','p'),p=>Array.from(p.getElementsByTagNameNS('*','t'),t=>t.textContent).join('')).join('\n')]
  })
 }finally{worker?.terminate();clearTimeout(timer);URL.revokeObjectURL(url)}
}
function chunks(pages,name){
 const label=/\.pdf$/i.test(name)?'页':/\.pptx$/i.test(name)?'幻灯片编号':'正文'
 const list=[]
 let count=0
 for(const [n,raw] of pages){
  if((count+=raw.length)>240000)throw Error()
  let text=raw.trim(),i=0
  while(text){
   let end=text.length>1400?Math.max(text.lastIndexOf('。',1399),text.lastIndexOf('\n',1399))+1:text.length
   if(end<700)end=Math.min(1400,text.length)
   if(/[\uD800-\uDBFF]/.test(text[end-1]))end--
   const part=text.slice(0,end).trim()
   if(part)list.push({from:label+(label==='正文'?'':' '+n)+' · 第 '+(++i)+' 段',text:part})
   text=text.slice(end).trim()
  }
 }
 if(!list.length)throw Error()
 return list
}
const key='qingzhou.practice.v1'
const schema=z.object({from:z.string(),text:z.string().max(1400),cards:pack,results:z.record(z.object({choice:z.union([z.array(z.number()),z.string()]),ok:z.boolean().nullable()})),at:z.number().int().nonnegative(),review:z.boolean(),ai:z.boolean()})
function restore(){
 try{const d=schema.parse(JSON.parse(localStorage.getItem(key)));if(d.cards[d.at])return d}catch{}
 return null
}
export function Study({active,dropped,clear,model,post,busy,route}){
 const [reveal,setReveal]=useState(false);
 const [parts,setParts]=useState([]),[index,pick]=useState(0),[draft,write]=useState(''),[deck,save]=useState(restore),[msg,note]=useState(''),[loading,wait]=useState(false),[confirm,ask]=useState(false),[choice,choose]=useState([]),[input,type]=useState(''),[building,build]=useState(false)
 const top=useRef(null),generation=useRef(0)
 const part=parts[index]
 useEffect(()=>{if(dropped){clear();read(dropped)}},[dropped])
 useEffect(()=>{ask(false)},[model?.base,model?.model,index,parts,active])
 useEffect(()=>()=>{route.current=null},[])
 useEffect(()=>{if(active){const el=top.current?.closest('.sheetbody');if(el)el.scrollTop=0}},[active,deck?.at,building])
 function persist(d){
  setReveal(false);save(d);choose([]);type('')
  try{if(d)localStorage.setItem(key,JSON.stringify(d));else localStorage.removeItem(key)}
  catch{note('本机存储不可用，进度变更仅当前页面有效。')}
 }
 async function read(file){
  if(!file||loading)return
  const id=++generation.current
  setParts([]);pick(0);note('正在本机读取…');build(true);write('')
  try{
   const pages=await extract(file)
   if(generation.current!==id)return
   setParts(chunks(pages,file.name));note(pages.some(p=>!p[1].trim())?'跳过了没有文字的页面，请核对原文。':'')
  }catch{if(generation.current===id)note('无法提取文字。请检查格式、大小、加密或扫描页，也可粘贴识别后的文字。')}
 }
 function start(cards,ai){
  persist({...part,cards,at:0,results:{},review:false,ai});build(false);setParts([]);write('');ask(false)
 }
 function generate(){
  if(route.current||busy||!model?.base||!confirm)return
  const token=newId()
  wait(true);note('正在按原文命题…');ask(false)
  const finish=(raw,error)=>{
   if(route.current?.token!==token)return
   clearTimeout(timeout);route.current=null;wait(false);note('')
   try{start(decode(raw,part.text),true)}catch{note(error||'题目结构或原文引用未通过校验。可用原文自测，或重新确认请求，可能再次计费。')}
  }
  const timeout=setTimeout(()=>finish(null,'请求超时，未自动重发。再次请求可能重复计费。'),95000)
  route.current={token,finish}
  post('ask',{model:model.model,base:model.base,input:JSON.stringify({passage:part.text}),system:instruction,token})
 }
 if(!active)return null
 const d=deck,c=d?.cards[d.at],result=d?.review?(reveal?{choice,ok:grade(c,choice)}:null):d?.results[d.at],answers=d?Object.values(d.results):[],wrong=d?d.cards.map((_,i)=>i).filter(i=>d.results[i]?.ok===false):[]
 const list=d?.review?wrong:d?.cards.map((_,i)=>i),pos=list?.indexOf(d?.at)
 const go=i=>persist({...d,at:i})
 const submit=()=>{if(d.review){setReveal(true);return}persist({...d,results:{...d.results,[d.at]:{choice:c.type==='简答'?input:choice,ok:grade(c,choice)}}})}
 return <section className="practice" ref={top}>
 {msg&&<p role="status">{msg}</p>}
 {(!d||building)?<>
 <h2>用资料练一练</h2>
 <label className="upload">＋ 选择或拖入复习资料<input type="file" aria-label="选择资料" disabled={loading} accept=".txt,.md,.docx,.pptx,.pdf" onChange={e=>{read(e.target.files[0]);e.target.value=''}}/></label>
 <small>本地读取 PDF 文字层、DOCX、PPTX、UTF-8 文本 · 12 MB / 150 页或幻灯片 / 24 万字以内。扫描件和图片请先用系统识字，旧版 PPT、DOC 请先转存。</small>
 {!parts.length?<><textarea placeholder="或粘贴一段原文" maxLength={240000} value={draft} onChange={e=>write(e.target.value)}/><button disabled={!draft.trim()||loading} onClick={()=>read(new File([draft],'paste.txt'))}>分段预览</button></>:<>
 <select aria-label="原文位置" disabled={loading} value={index} onChange={e=>pick(+e.target.value)}>{parts.map((p,i)=><option value={i} key={i}>{p.from} · {p.text.slice(0,18)}</option>)}</select>
 <blockquote>{part.text}</blockquote>
 <small>生成成功后将替换上一组，题目、所选段落及答题进度以明文留在本机，不参与同步。</small>
 <button disabled={loading} onClick={()=>{try{note('');start(local(part.text),false)}catch{note('请选择含至少六个连续文字的段落。')}}}>离线原句自测</button>
 {model?.base?<button className="go" disabled={busy||loading} onClick={()=>ask(!confirm)}>按本段提炼考点并出题</button>:<small>AI 出题需在安卓版「设置 → 模型配置」配置服务。</small>}
 {confirm&&<div className="consent">仅发送上方完整段落和固定命题指令至 {model?.base} · {model?.model}。请确认可分享，可能收费。<details><summary>查看指令</summary>{instruction}</details><button className="go" disabled={busy||loading} onClick={generate}>同意并发送一次</button></div>}
 </>}
 {d&&<button disabled={loading} onClick={()=>{generation.current++;build(false);note('')}}>返回原题</button>}
 </>:<>
 <small>{d.review?'错题重练 · 不改首次得分':d.ai?'模型练习':'原句自测'}　{pos+1} / {list.length}　·　客观题答对 {answers.filter(a=>a.ok).length} / {answers.filter(a=>a.ok!==null).length}</small>
 <progress value={answers.length} max={d.cards.length}/>
 <div className="paper"><small>{c.type}　·　{d.from}</small><h3>{c.question}</h3>
 {c.type==='简答'?<textarea placeholder="写下你的答案" maxLength={800} disabled={!!result} value={result?.choice??input} onChange={e=>type(e.target.value)}/>:c.options.map((o,i)=><button key={i} disabled={!!result} aria-pressed={(result?.choice||choice).includes(i)} onClick={()=>choose(c.type==='多选'?choice.includes(i)?choice.filter(n=>n!==i):[...choice,i]:[i])}>{'ABCDEF'[i]}　{o}</button>)}
 {!result?<button className="go" disabled={c.type==='简答'?!input.trim():!choice.length} onClick={submit}>提交答案</button>:<>
 <h3>{result.ok===null?'参考答案 · 自评':result.ok?'回答正确':'再看一下原文'}</h3>
 <b>{result.ok===null?c.answer:c.answer.map(i=>c.options[i]).join('、')}</b>
 <p>{c.point} · {c.explain}</p><blockquote>{c.quote}</blockquote>
 <details><summary>定位原文 · {d.from}</summary>{d.text.split(c.quote).map((s,i)=><React.Fragment key={i}>{i>0&&<mark>{c.quote}</mark>}{s}</React.Fragment>)}</details>
 {d.ai&&<small>模型答案供复习参考，请以原资料为准。</small>}
 </>}</div>
 <div className="moves"><button disabled={!pos} onClick={()=>go(list[pos-1])}>上一题</button><button disabled={pos===list.length-1} onClick={()=>go(list[pos+1])}>下一题</button></div>
 {!!wrong.length&&<button onClick={()=>persist({...d,review:!d.review,at:wrong[0]})}>{d.review?'全部题目':'复习错题 · '+wrong.length}</button>}
 <button onClick={()=>{build(true);note('')}}>换一份资料</button>
 <details><summary>删除本组</summary><button onClick={()=>{persist(null);note('')}}>确认删除题目、原文和记录</button></details>
 </>}
 </section>
}

