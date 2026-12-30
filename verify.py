import os,subprocess,secrets
from playwright.sync_api import sync_playwright
a,b=secrets.token_hex(32),secrets.token_hex(32)
server=subprocess.Popen(['node','local.mjs'],env=dict(os.environ,TEST_A=a,TEST_B=b),stdin=-1,stdout=-1)
url='http://127.0.0.1:17852'
try:
 assert server.stdout.readline().strip()==b'ready'
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='msedge')
  def login(key,w,h):
   page=browser.new_page(viewport=dict(width=w,height=h),service_workers='block')
   page.set_default_timeout(6000)
   page.on('response',lambda r:print(r.url,r.status)); page.on('pageerror',lambda e: print(str(e)[:120])); page.goto(url)
   page.fill('input',key)
   page.click('button')
   page.wait_for_timeout(500); print(page.title())
   return page
  x=login(a,390,844)
  import json,time
  y=login(a,1024,768)
  z=login(b,412,900)
  def openbackup(t):
   t.click('.setting')
   t.get_by_text('备份、同步与离线版',exact=True).click()
  def restore(t,data):
   openbackup(t)
   t.set_input_files('input[type=file]',dict(name='demo.json',mimeType='application/json',buffer=json.dumps(data).encode()))
   t.get_by_text('确认恢复',exact=True).click()
  def scope(t):return t.locator('meta[name=qz]').get_attribute('content')
  def read(t):
   res=t.request.get(url+'/api/progress',headers={'X-Plan-Owner':scope(t)})
   assert res.ok,res.status
   return {v['key']:v['value'] for v in res.json()['rows'] if v['value']!=None}
  assert scope(x)==scope(y)!=scope(z)
  assert z.request.get(url+'/api/progress',headers={'X-Plan-Owner':scope(x)}).status==403
  assert browser.new_context().request.get(url+'/api/progress',headers={'X-OpenAI-User-ID':scope(x),'X-Plan-Owner':scope(x)}).status==401
  assert x.request.post(url+'/logout',headers={'Origin':'https://evil.invalid'}).status==403
  d=json.load(open('samples/demo.json',encoding='utf8'))
  x.context.set_offline(True)
  restore(x,d)
  x.wait_for_timeout(1000)
  assert not read(y)
  key='note:2027-01-15'
  d2=dict(d,data={key:'second','note:2027-01-16':'tablet'})
  restore(y,d2)
  time.sleep(2)
  assert read(y)==d2['data'],len(read(y))
  x.context.set_offline(False)
  time.sleep(3)
  expected={**d['data'],**d2['data']}
  assert read(x)==expected,(len(read(x)),len(expected))
  assert not read(z)
  y.reload()
  time.sleep(2)
  openbackup(y)
  with y.expect_download() as dl:y.get_by_text('导出备份',exact=True).click()
  assert json.load(open(dl.value.path(),encoding='utf-8-sig'))['data']==expected
  restore(z,d)
  time.sleep(2)
  assert read(z)==d['data']
  openbackup(z)
  z.get_by_text('恢复至上次导入前').click()
  z.get_by_text('确认恢复').click()
  time.sleep(2)
  assert not read(z)
  restore(z,d)
  time.sleep(2)
  assert read(z)==d['data']
  restore(z,d2)
  time.sleep(2)
  assert read(z)==d2['data']
  openbackup(z)
  z.get_by_text('恢复至上次导入前').click()
  z.get_by_text('确认恢复').click()
  time.sleep(2)
  assert read(z)==d['data']
  z.reload()
  openbackup(z)
  with z.expect_download() as restored:z.get_by_text('导出备份',exact=True).click()
  subprocess.run(['node','compare.mjs','samples/demo.json',restored.value.path()],check=True)
  assert read(y)==expected
  assert z.request.post(url+'/api/progress',headers={'Origin':url,'X-Plan-Owner':scope(y)},data={'entries':[]}).status==403
  assert z.request.post(url+'/api/progress',headers={'Origin':'https://evil.invalid','X-Plan-Owner':scope(z)},data={'entries':[]}).status==403
  x.goto(url+'/account')
  x.click('button')
  assert y.request.get(url+'/api/app-session').status==401
  phone=browser.new_page()
  phone.goto(url+'/api/app-session?view=1')
  phone.fill('input',a)
  phone.click('button')
  assert phone.title()=='轻舟登录完成'
  assert phone.request.get(url+'/api/app-session').json()['scope']==scope(y)
  assert phone.request.post(url+'/revoke',headers={'Origin':url,'X-QZ-Client':'android'}).ok
  assert phone.request.get(url+'/api/app-session').status==401
  for i in range(11):
   response=phone.request.post(url+'/login',headers={'Origin':url},form={'key':'0'*64})
   if response.status==429:break
  assert response.status==429
  print('PASS independent sync',len(expected))
finally:
 print(server.communicate(b'q',timeout=10)[0][:150])



