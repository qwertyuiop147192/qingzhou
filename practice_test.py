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
 if(q.op==='lookup')emit('lookupResult',{id:q.id,items:[{url:'https://doi.org/10.1002/9781118669242.index',title:'Test publication',summary:'Mock reference'}]});if(q.op==='ask'){calls.push(JSON.parse(q.input));if(window.reply==='error')ch.port1.postMessage(JSON.stringify({action:'assistError',value:'HTTP 400'}));else emit('assistResponse',{body:window.reply,token:q.token})}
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
 ask('怎么复习？','**今日重点**\n\n- 归纳药性\n- 练习辨析\n\n<img src=x onerror=alert(1)>',True)
 assert t.locator('.md strong').count()==1 and t.locator('.md li').count()==2 and not t.locator('.md img').count()
 ask('举个例子','**温习方法**\n\n1. 合上课本，回忆概念。\n2. 对照原文补漏。')
 assert len(t.evaluate('calls[1].history'))==1
 t.get_by_label('助理设置').click();t.get_by_text('清空对话').click();t.get_by_text('对话',exact=True).click()
 ask('考前怎么复习？','**先回忆，再核对**\n\n- 闭卷说出三个关键词。\n- 翻开讲义，圈出漏掉的条件。')
 ask('还有十分钟呢？','留给一道错题。先解释**为什么选错**，再用一句话说清正确思路。')
 t.screenshot(path=out/'chat.png')
 t.get_by_text('出题',exact=True).first.click()
 import pymupdf,docx,io
 passage='Salvia has blue flowers.'
 pdf=pymupdf.open();pdf.new_page().insert_text((80,80),passage)
 doc=docx.Document();doc.add_paragraph(passage);buf=io.BytesIO();doc.save(buf)
 ppt=io.BytesIO()
 with zipfile.ZipFile(ppt,'w',zipfile.ZIP_DEFLATED) as z:z.writestr('ppt/slides/slide2.xml','<a:p xmlns:a="urn:test"><a:t>'+passage+'</a:t></a:p>')
 for ext,data in [('pdf',pdf.tobytes()),('docx',buf.getvalue()),('pptx',ppt.getvalue()),('txt',passage.encode())]:
  t.locator('.upload input').set_input_files(dict(name='class.'+ext,mimeType='application/octet-stream',buffer=data))
  t.wait_for_timeout(950)
  print(ext,t.locator('.practice').inner_text()[:18],flush=True)
  t.locator('.practice blockquote').wait_for()
  assert passage in t.locator('.practice blockquote').inner_text()
 assert t.evaluate('calls.length')==4
 item=dict(point='花色',type='单选',question='根据本段，花是什么颜色？',options=['蓝色','黄色','白色'],answer=[0],explain='原文 blue 指蓝色。',quote=passage)
 def send(items):
  t.evaluate('x=>window.reply=x',json.dumps(items,ensure_ascii=False))
  t.get_by_text('按本段提炼考点并出题').click()
  t.get_by_text('同意并发送一次').click()
 send([dict(item,quote='forged source')])
 t.get_by_text('题目结构',exact=False).wait_for()
 send([item,dict(item,question='原文说花是蓝色。',type='判断',options=['正确','错误']),dict(item,question='选出原文单词',type='多选',options=['blue','flowers','red'],answer=[0,1]),dict(item,question='描述花色',type='简答',options=[],answer='蓝色')])
 t.get_by_text('提交答案').wait_for()
 assert not t.locator('.paper blockquote').count() and t.evaluate('Object.keys(calls.at(-1)).join()')=='passage'
 t.screenshot(path=out/'quiz.png')
 def click(s):t.get_by_text(s,exact=True).last.click()
 t.locator('.paper button').nth(1).click();click('提交答案')
 t.get_by_text('再看一下原文').wait_for()
 t.screenshot(path=out/'answer.png')
 for i in [1,2,3]:
  click('下一题')
  if i==3:t.locator('.paper textarea').fill('蓝色')
  else:
   t.locator('.paper button').first.click()
   if i==2:t.locator('.paper button').nth(1).click()
  click('提交答案')
 t.get_by_text('参考答案 · 自评').wait_for()
 t.reload();t.click('.askboat');click('出题')
 t.get_by_text('复习错题 · 1').click()
 assert not t.locator('.paper blockquote').count()
 t.locator('.paper button').first.click();click('提交答案')
 t.get_by_text('回答正确').wait_for()
 t.set_viewport_size(dict(width=1024,height=768))
 t.screenshot(path=out/'tablet.png')
 click('换一份资料');t.locator('.practice textarea').fill('盐酸具有酸性，指示剂可以变色。');click('分段预览');click('离线原句自测')
 t.get_by_text('提交答案').wait_for()
 print('PASS')
