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
 t.route('**/*',lambda r:r.fulfill(content_type='text/html',body=html))
 t.goto('https://appassets.androidplatform.net/')
 t.evaluate("""()=>{
 const ch=new MessageChannel();window.calls=[];window.changes=[];
 ch.port1.onmessage=e=>{
 let x=JSON.parse(e.data);if(x.action!=='assistant')return;
 const q=JSON.parse(x.value),emit=(action,v)=>ch.port1.postMessage(JSON.stringify({action,value:JSON.stringify(v)}));
 if(q.op==='status')emit('assistState',{feed:{track:q.track},model:{base:'https://example.invalid',model:'mock'},reminders:{enabled:false,times:['08:00'],title:'读书',allowed:true,from:'22:00',to:'07:00',weekdays:false}});
 if(q.op==='remind'){changes.push(q.config);emit('assistState',{feed:{track:q.track},model:{base:'https://example.invalid',model:'mock'},note:'学习提醒',reminders:q.config})}
 if(q.op==='lookup')emit('lookupResult',{id:q.id,items:[{url:'https://doi.org/10.1002/9781118669242.index',title:'Test publication',summary:'Mock reference'}]});if(q.op==='ask'){calls.push(JSON.parse(q.input));if(window.reply==='error')ch.port1.postMessage(JSON.stringify({action:'assistError',value:'HTTP 400'}));else emit('assistResponse',{body:window.reply,token:q.token})}
 };
 window.postMessage('qingzhou.android/1','*',[ch.port2])
 }""")
 t.click('.askboat')
 t.get_by_label('助理设置').click()
 t.click('.chatTools summary')
 t.fill('input[aria-label="公开关键词"]','tidal dynamics')
 t.get_by_text('仅向 Crossref 发送关键词').click()
 t.get_by_text('Test publication').wait_for()
 print('PASS retrieval UI')
 t.locator('.chatTools [role=switch]').first.click()
 t.locator('.chatTools [role=switch]').nth(1).click()
 t.get_by_text('对话',exact=True).click()
 def ask(q,r,approve=False):
  t.evaluate('x=>window.reply=x',r)
  t.fill('.aComposer textarea',q)
  t.click('.aComposer button')
  if approve:t.get_by_text('本次对话按此范围发送',exact=True).click()
  t.wait_for_timeout(250)
 ask('hi','你好，今天过得怎么样？',True)
 ask('挺好，你呢','也不错，想聊什么？')
 ask('解释一下潮汐','潮汐主要来自月球和太阳的引潮力。')
 assert t.evaluate('calls[2].history.length')==2
 assert t.locator('.aReply').count()==3
 for w,h in [(390,844),(390,460),(1024,768)]:
  t.set_viewport_size(dict(width=w,height=h))
  t.wait_for_timeout(300)
  pos=t.locator('.aComposer textarea').bounding_box()
  print(w,h,pos)
  assert pos['y']+pos['height']<=h
  t.screenshot(path='../../outputs/Qingzhou-1.5.0-preview/chat-'+str(h)+'.png')
 ask('查一下当天安排',json.dumps(dict(kind='list',date='2027-01-15',days=1)))
 assert '剩余' in t.locator('.aReply').last.inner_text()
 ask('当天轻量',json.dumps(dict(kind='mode',date='2027-01-15',mode='light')))
 def mood():return t.evaluate("()=>JSON.parse(localStorage.getItem('qingzhou.27.3.file')||'{}').items?.['mood:2027-01-15']?.value")
 assert mood() is None
 t.click('.aCompare .primary')
 assert mood()=='light'
 t.click('.aUndo')
 assert mood() is None
 ask('待办',json.dumps(dict(kind='todo',title='整理笔记'),ensure_ascii=False))
 t.click('.aCompare .primary')
 t.click('.aUndo')
 ask('test','error')
 t.get_by_text('重试 ·',exact=False).click()
 assert t.input_value('.aComposer textarea')=='test'
 ask('提醒',json.dumps(dict(kind='remind',time='08:00',weekdays=False,title='读书'),ensure_ascii=False),True)
 t.get_by_text('保存前',exact=False).first.wait_for()
 assert t.evaluate('changes.length')==0
 t.get_by_text('保存提醒',exact=True).click()
 t.get_by_text('撤销上次提醒设置',exact=True).click()
 t.get_by_text('学习提醒已关闭',exact=True).wait_for()
 assert t.evaluate('changes.map(c=>c.enabled)')==[True,False]
 print('PASS chat, query, plan change + undo, reminder preview + save + undo')
 b.close()
