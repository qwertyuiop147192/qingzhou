from playwright.sync_api import sync_playwright
from pathlib import Path
import json,sys,zipfile,runpy
with sync_playwright() as p:
 b=p.chromium.launch(channel='msedge')
 t=b.new_page(viewport={'width':390,'height':844})
 t.set_default_timeout(5000)
 t.on('pageerror',lambda e:print(str(e)[:100]))
 html=runpy.run_path('android/build.py')['bundle'](Path('public/qingzhou.html'))
 if len(sys.argv)>1:
  with zipfile.ZipFile(sys.argv[1]) as apk:
   assert apk.read('assets/plan.html')==html
   html=apk.read('assets/plan.html')
 html=html.decode('utf8')
 t.on("console",lambda m:print(m.text[:180],flush=True) if m.type in ['error','warning'] else None)
 t.route('**/*',lambda r:r.fulfill(content_type='text/html',body=html))
 t.goto('https://appassets.androidplatform.net/')
 t.evaluate("""()=>{
 const ch=new MessageChannel();window.calls=[];window.changes=[];
 ch.port1.onmessage=e=>{
 let x=JSON.parse(e.data);if(x.action!=='assistant')return;
 const q=JSON.parse(x.value),emit=(action,v)=>ch.port1.postMessage(JSON.stringify({action,value:JSON.stringify(v)}));
 if(q.op==='status')emit('assistState',{feed:{track:q.track},model:{base:'https://example.invalid',model:'mock'},reminders:{enabled:false,times:['08:00'],title:'读书',allowed:true,from:'22:00',to:'07:00',weekdays:false}});
 if(q.op==='remind'){changes.push(q.config);emit('assistState',{feed:{track:q.track},model:{base:'https://example.invalid',model:'mock'},note:'学习提醒',reminders:q.config})}
 if(q.op==='lookup')emit('lookupResult',{id:q.id,items:[{url:'https://doi.org/10.1002/9781118669242.index',title:'Test publication',summary:'Mock reference'}]});if(q.op==='ask'){calls.push(JSON.parse(q.input));if(window.reply==='error')ch.port1.postMessage(JSON.stringify({action:'assistError',value:'HTTP 400'}));else setTimeout(()=>emit('assistResponse',{body:window.reply,token:q.token}),1800)}
 };
 window.postMessage('qingzhou.android/1','*',[ch.port2])
 }""")
 t.click('.askboat')
 t.get_by_label('助理设置').click()
 t.click('.chatTools summary')
 t.locator('.chatTools [role=switch]').first.click()
 t.locator('.chatTools [role=switch]').nth(1).click()
 t.get_by_text('对话',exact=True).click()
 def ask(q,r,approve=False):
  t.evaluate('x=>window.reply=x',r)
  t.fill('.aComposer textarea',q)
  t.click('.aComposer button')
  if approve:t.get_by_text('本次对话按此范围发送',exact=True).click()
  t.wait_for_timeout(250)
 out=Path('../../outputs/Qingzhou-1.5.0-preview')
 t.set_viewport_size(dict(width=320,height=460))
 ask('你好','你好！',True)
 t.wait_for_selector('.thinking')
 assert t.locator('.thought').count()==3
 t.screenshot(path='../../outputs/Qingzhou-1.5.0-preview/thinking.png')
 t.get_by_text('你好！',exact=True).wait_for()
 assert not t.locator('.thinking').count()
 assert t.locator('.sheethead').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
 t.locator('.cloudling.mini').click()
 assert t.locator('.mini.touched').count()==1
 t.evaluate("document.documentElement.dataset.theme='dark'")
 t.wait_for_timeout(600)
 t.screenshot(path='../../outputs/Qingzhou-1.5.0-preview/night.png')
 print('PASS pending, received, small viewport, touch')
