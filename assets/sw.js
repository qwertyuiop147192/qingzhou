const version='qingzhou-v-2e99745f91ab';
const assets=['/manifest.webmanifest','/mark-192.png','/mark-180.png','/mark-512.png','/favicon.svg'];
async function keepPage(r){
  if(r.ok&&!r.redirected&&r.headers.get('X-QZ-Shell')==='yes'){
    const copy=r.clone();
    const c=await caches.open(version);await c.put('/',copy);
  }
  return r;
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(version);
  try{await keepPage(await fetch('/',{cache:'reload',credentials:'same-origin'}))}catch{}
  await Promise.allSettled(assets.map(a=>c.add(a)));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const c=await caches.open(version),ready=await c.match('/');
 if(ready)for(const k of await caches.keys())if(k.startsWith('qingzhou-v-')&&k!==version)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method==='POST'&&url.origin===location.origin&&url.pathname==='/logout'){
   e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('qingzhou-v-')).map(k=>caches.delete(k)))));
 }
 if(req.method!=='GET'||url.origin!==location.origin)return;
 if(url.pathname==='/'&&req.mode==='navigate'){
   e.respondWith((async()=>{
     try{
       const r=await fetch(req);
       try{return await keepPage(r)}catch{return r}
     }catch{
       return (await caches.match('/'))||new Response('请联网打开一次轻舟，或使用已下载的单文件版。',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
     }
   })());
 }else if(assets.includes(url.pathname))e.respondWith(caches.match(req).then(r=>r||fetch(req)));
});
