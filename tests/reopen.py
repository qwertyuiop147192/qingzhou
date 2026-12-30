from playwright.sync_api import sync_playwright
from pathlib import Path
import os
from tempfile import TemporaryDirectory
with TemporaryDirectory() as d,sync_playwright() as pw:
 for step in range(2):
  b=pw.chromium.launch_persistent_context(d,channel=os.environ.get("QZ_TEST_BROWSER_CHANNEL","msedge"),headless=True,viewport=dict(width=390,height=844))
  try:
   p=b.new_page()
   p.set_default_timeout(10000)
   p.goto(Path('public/qingzhou.html').resolve().as_uri())
   def click(s):p.get_by_role('button',name=s,exact=True).click()
   p.click('.adTop')
   if not step:
    click('基准');click('查看切换差异');click('确认切换')
    p.select_option('[aria-label=评估周]','0')
    p.locator('.adTask').first.click()
    z=p.get_by_label('英语一 h',exact=True);z.fill('6');z.blur()
    p.wait_for_timeout(800)
   else:
    p.select_option('[aria-label=评估周]','0')
    assert p.locator('.adTask').first.get_attribute('aria-pressed')=='true'
    assert p.get_by_label('英语一 h',exact=True).input_value()=='6'
    print('PASS browser full restart / offline HTML')
  finally:b.close()
