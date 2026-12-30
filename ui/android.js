// Only the bundled page at the application origin can receive a native message port.
// No account cookies, server identifiers or general-purpose JS/native bridge are needed.
export const android=location.origin==='https://appassets.androidplatform.net'
  && document.querySelector('meta[name="qingzhou-app"]')?.content==='android';
const listeners=new Map();
let port=null, pending=new Map();
export function watchPhone(action,fn){
  if(!android)return ()=>{};
  listeners.set(action,fn);
  return ()=>{if(listeners.get(action)===fn)listeners.delete(action)};
}
export function toPhone(action,value=''){
  if(!android)return false;
  const msg=JSON.stringify({action,value});
  if(!port){pending.set(action,msg);return true}
  port.postMessage(msg);return true;
}
if(android){
  document.documentElement.dataset.device='android';
  window.addEventListener('message',ev=>{
    if(port||ev.data!=='qingzhou.android/1'||ev.ports.length!==1)return;
    port=ev.ports[0];
    port.onmessage=({data})=>{
      let msg;
      try{msg=JSON.parse(data)}catch{return}
      if(msg&&typeof msg.action==='string')listeners.get(msg.action)?.(msg.value);
    };
    port.start();
    toPhone('ready');
    for(const m of pending.values())port.postMessage(m);
    pending.clear();
  });
  document.addEventListener('click',event=>{
    const anchor=event.target.closest?.('a[href]');
    if(!anchor)return;
    event.preventDefault();
    // External lessons and catalogues always belong to the user's browser.
    if(event.isTrusted&&['https:','http:'].includes(anchor.protocol))toPhone('browse',anchor.href);
  },true);
}
