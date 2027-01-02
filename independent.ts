import {shell} from './lib/site-shell'
import {sync} from './progress'
const hex=(a:ArrayBuffer)=>Array.from(new Uint8Array(a),b=>b.toString(16).padStart(2,'0')).join('')
const digest=async(s:string)=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))
const style='<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>body{margin:12vh auto;padding:20px;max-width:380px;font:17px/1.7 system-ui;color:#14344a;background:#eef7fa}input,button{display:block;margin:15px 0;padding:14px;border:1px solid #bcd;border-radius:12px;font:inherit;width:100%;box-sizing:border-box}button{background:#086c77;color:white}html{min-height:100%;background:radial-gradient(at 8% 0%,#c4eae5,transparent 54%),linear-gradient(135deg,#eef8fc,#dadff6)}body{margin:clamp(32px,20vh,190px) auto;padding:clamp(22px,6vw,42px);max-width:416px;width:calc(100% - 32px);box-sizing:border-box;background:#ffffffb8;border:1px solid #fffe;border-radius:30px;box-shadow:0 26px 80px #27496918;backdrop-filter:blur(20px);font-size:14px;color:#456075;overflow-wrap:anywhere}h1{font-size:26px;color:#13384c;margin:0 0 22px}input,button{font-size:16px;border-radius:16px}button{background:linear-gradient(110deg,#087973,#206294);border:none;font-weight:600;cursor:pointer}input:focus{outline:3px solid #309c9970}</style>'
const html=(s:string,app=false)=>new Response(app?s:style+s,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'private,no-store','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'; worker-src blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:",...(app?{'X-QZ-Shell':'yes'}:{})}})
export default {async fetch(r:Request,e:any){
 const u=new URL(r.url),p=u.pathname,h=r.headers,post=r.method==='POST',db=e.DB,now=Date.now()
 const fail=(status:number)=>Response.json({status},{status,headers:{'Cache-Control':'no-store'}})
 const local=u.hostname==='127.0.0.1'&&u.protocol==='http:'
 if(u.origin!==e.ORIGIN||(!local&&u.protocol!=='https:'))return fail(403)
 if(!post&&r.method!=='GET')return fail(405)
 if(h.get('Sec-Fetch-Site')==='cross-site'&&p.startsWith('/api/'))return fail(403)
 if(post&&h.get('Origin')!==u.origin&&!(p==='/api/progress'&&!h.has('Origin')&&h.has('X-Plan-Owner')&&!h.has('Sec-Fetch-Site')))return fail(403)
 const name=local?'qz':'__Host-qz'
 const sid=h.get('Cookie')?.split(/; */).find(v=>v.startsWith(name+'='))?.slice(name.length+1)
 const hash=sid?await digest(sid):''
 const owner=hash&&await db.prepare('SELECT users.id FROM sessions JOIN users ON users.id=sessions.owner WHERE hash=? AND expiry>?').bind(hash,now).first('id')
 const redirect=(where:string,key='')=>new Response(null,{status:303,headers:{Location:where,'Cache-Control':'no-store','Set-Cookie':name+'='+key+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(key?604800:0)+(local?'':'; Secure')}})
 const mobile=p==='/api/app-session'&&u.searchParams.has('view')
 if(post&&p==='/login'){
  const bucket=(h.get('CF-Connecting-IP')||'local')+':'+Math.floor(now/60000)
  const count=await db.prepare('INSERT INTO attempts VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=n+1 RETURNING n').bind(bucket,now+120000).first('n')
  if(count>10)return fail(429)
  if(Number(h.get('Content-Length')||9999)>512||!h.get('Content-Type')?.startsWith('application/x-www-form-urlencoded'))return fail(400)
  const key=new URLSearchParams(await r.text()).get('key')||''
  const id=/^[a-f0-9]{64}$/.test(key)&&await db.prepare('SELECT id FROM users WHERE credential=?').bind(await digest(key)).first('id')
  if(!id)return fail(401)
  const token=hex(crypto.getRandomValues(new Uint8Array(32)).buffer)
  await db.batch([db.prepare('DELETE FROM sessions WHERE expiry<=? OR hash=?').bind(now,hash),db.prepare('DELETE FROM attempts WHERE deadline<?').bind(now),db.prepare('INSERT INTO sessions VALUES (?,?,?)').bind(await digest(token),id,now+604800000)])
  return redirect(u.searchParams.has('app')?'/api/app-session?view=1':'/',token)
 }
 if(!owner){
  if(p==='/'||mobile||p==='/account')return html('<title>轻舟登录</title><h1>轻舟 · 私有同步</h1><form method=post action="/login'+(mobile?'?app=1':'')+'">输入管理员分配的个人登录密钥<input aria-label="个人登录密钥" placeholder="粘贴登录密钥" name=key type=password required pattern="[a-f0-9]{64}" autocomplete=current-password><button>登录轻舟</button></form>仅在自己的设备登录。本机保留离线记录。')
  return fail(401)
 }
 if(post&&p==='/revoke'&&h.get('X-QZ-Client')==='android'){
  await db.prepare('DELETE FROM sessions WHERE hash=?').bind(hash).run()
  return Response.json({ok:true})
 }
 if(post&&p==='/logout'){
  await db.prepare('DELETE FROM sessions WHERE owner=?').bind(owner).run()
  const response=redirect('/');response.headers.set('Clear-Site-Data','"cache"');return response
 }
 if(p==='/account')return html('<h2>轻舟账号</h2>'+owner+'<form method=post action=/logout><button>退出所有设备</button></form>离线记录仍在本机。<a href="/">返回</a>')
 if(p==='/api/app-session')return mobile?html('<title>轻舟登录完成</title>请返回轻舟'):Response.json({scope:owner},{headers:{'Cache-Control':'no-store'}})
 if(p==='/api/progress')return sync(r,post,owner,db)
 if(p==='/')return html(shell.replace('QZ_BROWSER_SCOPE',owner),true)
 return fail(404)
}}


