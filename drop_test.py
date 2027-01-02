from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='msedge')
 p=b.new_page(viewport=dict(width=360,height=740))
 p.set_default_timeout(4000)
 p.context.set_offline(True)
 p.goto(Path('public/qingzhou.html').resolve().as_uri())
 p.click('.askboat')
 p.evaluate("""()=>{let dt=new DataTransfer();dt.items.add(new File(['第一章中药分析方法的比较。'],'demo.txt'));document.querySelector('.assistant').dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:dt}))}""")
 p.get_by_text('第一章中药分析方法的比较。',exact=True).wait_for()
 for n,v in [('bad.docx',b'not a zip'),('too.txt',b'A'*(13*1024*1024)),('unsupported.doc',b'content')]:
  p.locator('.upload input').set_input_files(dict(name=n,mimeType='application/octet-stream',buffer=v))
  p.get_by_text('无法提取文字',exact=False).wait_for()
  assert not p.locator('.practice blockquote').count()
 p.locator('.practice textarea').fill('第一章中药分析方法的比较。')
 p.get_by_text('分段预览').click()
 p.get_by_text('离线原句自测').click()
 p.locator('.paper textarea').fill('方法的比较')
 p.get_by_text('提交答案').click()
 p.reload();p.click('.askboat');p.get_by_text('出题',exact=True).click()
 p.get_by_text('参考答案 · 自评').wait_for()
 print('PASS drop / invalid / size / offline persistence')

