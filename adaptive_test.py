import os
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(channel=os.environ.get('QZ_TEST_BROWSER_CHANNEL','msedge'),args=['--disable-gpu','--renderer-process-limit=1'])
 ctx=b.new_context(viewport=dict(width=360,height=800))
 t=ctx.new_page();ctx.set_default_timeout(8000)
 t.on('pageerror',lambda e:print(str(e)[:100]))
 ctx.route('**/*',lambda r:r.fulfill(content_type='text/html',body=Path('public/qingzhou.html').read_text('utf8')))
 t.goto('https://test.invalid/');print(t.locator('body').inner_text()[:50])
 def button(label): t.get_by_role('button',name=label,exact=True).click()
 t.click('.adTop')
 button('基准');button('查看切换差异');button('确认切换')
 t.select_option('[aria-label=评估周]','0')
 assert t.locator('.adTask').count()==5
 t.locator('.adTask').first.click()
 t.locator('.toast button').click()
 assert t.locator('.adTask').first.get_attribute('aria-pressed')=='false'
 for name,v in zip(['英语一 h','350 专业课 h','政治 h','复试 h'],['6','7','0','1']):
  el=t.get_by_label(name,exact=True);el.fill(v);el.blur()
 t.get_by_text('14 h / 14 h · 100%',exact=True).wait_for()
 for width in [320,390,1024]:
  t.set_viewport_size(dict(width=width,height=820))
  assert t.locator('.adaptive').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
 t.set_viewport_size(dict(width=390,height=844));t.evaluate('window.scrollTo(0,0)');t.wait_for_timeout(300)
 t.screenshot(path='../adaptive.png')
 button('原计划');button('查看切换差异');button('确认切换')
 assert t.evaluate('JSON.stringify(localStorage).includes("memo:adaptive:2027-01-15:en")');button('基准');button('查看切换差异');button('确认切换')
 t.select_option('[aria-label=评估周]','0')
 assert t.get_by_label('英语一 h',exact=True).input_value()=='6'
 print('PASS mobile entry, input, undo and persistence')
 b.close()







