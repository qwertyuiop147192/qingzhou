// Each check, adjustment, measurement and note is independent across devices.
import {useSyncExternalStore} from 'react';
import {android,watchPhone,toPhone} from './android.js';
const scope=document.querySelector('meta[name="qz"]')?.content||'file';
export const cloud=/^[0-9a-f]{32}$/.test(scope) && location.protocol!=='file:';
export const localFile=scope==='file'||location.protocol==='file:';
const namespace='qingzhou.27.3.'+(localFile?'file':scope);
const stampSuffix=Math.random().toString(36).slice(2,12).padEnd(10,'0');
const listeners=new Set();
let items={},cursor=0,latest=0,dirty=false,io=true,busy=false,timer,lastSync=0;
let mode=cloud?'sync':localFile?'local':'guest', errorInfo='';
let snapshot;
let phoneState={enabled:false,bound:false,pending:0,mode:'local',lastSync:0};
export function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
import {validate,readBackup} from './schema.js';
export {isDate,urlOK,readBackup} from './schema.js';
const validRow=(key,e)=>e&&/^\d{13}_[a-z0-9]{6,20}$/.test(e.stamp)&&validate(key,e.value);
function ingest(key,e,fromStorage=false){
  if(!validRow(key,e))return false;
  latest=Math.max(latest,Number(e.stamp.slice(0,13)));
  const old=items[key];
  if(!old||e.stamp>old.stamp){
    items[key]={stamp:e.stamp,value:e.value,unsent:fromStorage&&!!e.unsent};
    return true;
  }
  if(old.stamp===e.stamp&&old.unsent&&(!fromStorage||!e.unsent))old.unsent=false;
  return false;
}
function read(value){
  if(!value)return false;
  const data=JSON.parse(value);
  if(!data.items||typeof data.items!=='object'||Array.isArray(data.items))throw new Error('storage');
  let changed=false;
  for(const [k,e] of Object.entries(data.items))changed=ingest(k,e,true)||changed;
  if(Number.isSafeInteger(data.cursor)&&data.cursor>=0)cursor=Math.max(cursor,data.cursor);
  return changed;
}
try{
  const saved=localStorage.getItem(namespace);
  if(saved){try{read(saved)}catch{localStorage.setItem(namespace+'.damaged',saved);errorInfo='检测到损坏的本机备份，请导入最近备份。'}}
  localStorage.setItem(namespace+'.ok','1');
}catch{io=false}
function persist(){
  try{
    const raw=JSON.stringify({cursor,items});
    if(android)toPhone('mirror',raw);
    localStorage.setItem(namespace,raw);
    io=true;
  }catch{io=false}
}
function emit(update=true){
  let data=snapshot?.data;
  if(update||!data){
    data={};
    for(const [k,e] of Object.entries(items))if(e.value!==null)data[k]=e.value;
  }
  const pending=Object.values(items).filter(v=>v.unsent).length;
  snapshot={data,mode,pending,io,lastSync,errorInfo};
  if(android) snapshot={...snapshot,...phoneState,phone:true,errorInfo:phoneState.hint||errorInfo,
    pending:phoneState.enabled?Math.max(phoneState.pending||0,pending):0};
  for(const cb of listeners)cb();
}
emit();
// The Android mirror survives WebView cache eviction. Reconcile timestamps, never
// replace newer edits or revive a task that has an explicit deletion stamp.
if(android)watchPhone('cloud',text=>{
  try{
    const incoming=JSON.parse(text);
    if(!incoming||typeof incoming.mode!=='string'||typeof incoming.enabled!=='boolean')return;
    phoneState=incoming;emit(false);
  }catch{}
});
if(android)watchPhone('replica',raw=>{
  if(!raw){if(Object.keys(items).length)persist();return}
  try{
    if(read(raw)){persist();emit()}
    else if(Object.keys(items).length)persist();
  }catch{errorInfo='手机副本无法读取，当前记录已保留。';emit(false)}
});
function subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}
export function useJournal(){return useSyncExternalStore(subscribe,()=>snapshot)}
export function getData(){return snapshot.data}
function queue(delay=500){
  if(!cloud)return;
  clearTimeout(timer);
  if(busy){dirty=true;return}
  timer=setTimeout(syncNow,delay);
}
export function save(patch){
  for (const [k,v] of Object.entries(patch))if(v===undefined||!validate(k,v))throw new Error('内容超出范围，请缩短后重试。');
  try{read(localStorage.getItem(namespace))}catch{}
  for(const [k,v] of Object.entries(patch)){
    latest=Math.max(Date.now(),latest+1);
    items[k]={stamp:latest+'_'+stampSuffix,value:v,unsent:cloud||android};
  }
  if(android&&phoneState.enabled&&!['mismatch','signin'].includes(phoneState.mode)){
    phoneState={...phoneState,mode:navigator.onLine===false?'offline':'pending'};
  }
  if(cloud)mode=navigator.onLine===false?'offline':'pending';
  persist();emit();queue();
}
export function set(key,val){save({[key]:val})}
export function exportData(){
  return {format:'qingzhou.study/1',savedAt:new Date().toISOString(),data:snapshot.data};
}
export function priorBackup(){try{return localStorage.getItem(namespace+'.previous')}catch{return null}}
export function restore(records){
  const old=JSON.stringify(exportData());
  try{localStorage.setItem(namespace+'.previous',old)}catch{throw new Error('存储空间不足，未能保留导入前的状态。请先导出备份。')}
  const patch={};
  for(const k in snapshot.data) if(!(k in records))patch[k]=null;
  for(const [k,v] of Object.entries(records))patch[k]=v;
  save(patch);
}
export async function syncNow(){
  if(android){toPhone('syncNow');return}
  if(!cloud)return;
  if(busy){dirty=true;return}
  clearTimeout(timer);
  if(navigator.onLine===false){mode='offline';emit(false);return}
  mode='sync';busy=true;emit(false);
  try{
    let more=true;
    while(more){
      const entries=Object.entries(items).filter(([,e])=>e.unsent).slice(0,40).map(([key,e])=>({key,stamp:e.stamp,value:e.value}));
      const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),15000);
      let resp,ret;
      try{
        resp=await fetch('/api/progress?since='+cursor,{method:entries.length?'POST':'GET',cache:'no-store',credentials:'same-origin',redirect:'error',headers:{'X-Plan-Owner':scope,'Content-Type':'application/json'},body:entries.length?JSON.stringify({entries}):undefined,signal:ctrl.signal});
        if(!resp.ok||!resp.headers.get('content-type')?.includes('application/json'))throw new Error([401,403].includes(resp.status)?'signin':'sync');
        ret=await resp.json();
      }finally{clearTimeout(timeout)}
      if(!Array.isArray(ret.rows)||!Number.isSafeInteger(ret.cursor))throw new Error('sync');
      let changed=false;
      for(const row of ret.rows){
        if(!validRow(row.key,row))throw new Error('data');
        changed=ingest(row.key,row)||changed;
      }
      if(entries.some(e=>items[e.key].stamp===e.stamp&&items[e.key].unsent))throw new Error('ack');
      const moved=ret.cursor>cursor;
      cursor=Math.max(cursor,ret.cursor);
      if(changed||entries.length||moved){persist();emit(changed)}
      more=!!ret.more||Object.values(items).some(e=>e.unsent);
    }
    mode='synced';lastSync=Date.now();errorInfo='';
  }catch(e){
    mode=e.message==='signin'?'signin':navigator.onLine===false?'offline':'retry';
  }finally{
    busy=false;emit(false);if(dirty){dirty=false;queue(800)}
  }
}
window.addEventListener('storage',ev=>{
  if(ev.key===namespace&&ev.newValue){
    try{const changed=read(ev.newValue);emit(changed);if(snapshot.pending)queue(800)}catch{}
  }
});
if(cloud){
  window.addEventListener('online',()=>queue(50));
  window.addEventListener('offline',()=>{mode='offline';emit(false)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden||snapshot.pending)queue(20)});
  window.addEventListener('focus',()=>{if(Date.now()-lastSync>2000)queue(100)});
  setInterval(()=>{if(!document.hidden&&navigator.onLine!==false)queue(300)},45000);
  queue(10);
}
if(!localFile&&'serviceWorker' in navigator&&window.isSecureContext){
  navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(()=>{});
}
