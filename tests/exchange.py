"""Local APK page <-> production Java ledger/HTTP <-> Miniflare D1 <-> tablet.
The WebView port, Android cookie store, clock and snapshot files are test doubles.
Run in source directory with path to org.json jar and demo APK.
"""
import json, os, hashlib, runpy, secrets, subprocess, sys, tempfile, time, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
jar=Path(sys.argv[1]).resolve()
assert hashlib.sha256(jar.read_bytes()).hexdigest()=='3ea61b2a06e31edf1c91134fe9106b0ebb16628be169f3db75bc7a2b06b45796'
with zipfile.ZipFile(sys.argv[2]) as apk:
 page=apk.read('assets/plan.html')
 assert page==runpy.run_path('android/build.py')['bundle'](Path('public/qingzhou.html'))
 dex=apk.read('classes.dex')
 assert all(n in dex for n in [b'CloudSync;',b'ModelClient;',b'Lookup;',b'Reminders;',b'Transport;'])
java=Path(os.environ['JAVA_HOME'])/'bin'
src=Path('android/src/cn/qingzhou/studyplanner')
url='http://127.0.0.1:17852'
a,b=secrets.token_hex(32),secrets.token_hex(32)
task='memo:adaptive:2027-01-15:task0'
mode='memo:adaptive:mode'
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
 d=Path(tmp)
 (d/'CookieManager.java').write_text("""package android.webkit;
 public class CookieManager {
    final String value;
    public CookieManager(String cookie){value=cookie;}
    public String getCookie(String url){return value;}
    public void setCookie(String url,String cookie){throw new AssertionError();}
    public void flush(){}
 }""")
 (d/'SystemClock.java').write_text('package android.os; public class SystemClock { public static long elapsedRealtime(){return System.nanoTime()/1000000;} }')
 subprocess.run([java/'javac','-encoding','UTF-8','-cp',jar,'-d',tmp,src/'Ledger.java',src/'Transport.java','tests/ExchangeCheck.java',*d.glob('*.java')],check=True)
 def exchange(cookie,**kw):
  data=json.dumps(dict(cookie=cookie,**kw)).encode()
  return json.loads(subprocess.run([java/'java','-Dfile.encoding=UTF-8','-Dstdout.encoding=UTF-8','-cp',tmp+os.pathsep+str(jar),'cn.qingzhou.studyplanner.ExchangeCheck'],input=data,stdout=-1,check=True,timeout=35).stdout)
 server=subprocess.Popen(['node','local.mjs'],env=dict(os.environ,TEST_A=a,TEST_B=b),stdin=-1,stdout=-1)
 try:
  assert server.stdout.readline().strip()==b'ready'
  browser=pw.chromium.launch()
  def login(key):
   t=browser.new_page(viewport={'width':1024,'height':768})
   t.set_default_timeout(10000)
   t.goto(url)
   t.fill('input',key)
   t.click('button')
   t.wait_for_selector('.adTop')
   t.wait_for_function('!!navigator.serviceWorker.controller')
   return t,'qz='+next(c['value'] for c in t.context.cookies() if c['name']=='qz')
  tablet,_=login(a)
  phone=browser.new_context().request
  assert phone.post(url+'/login?app=1',headers={'Origin':url},form={'key':a}).ok
  token='qz='+next(c['value'] for c in phone.storage_state()['cookies'] if c['name']=='qz')
  other,otherToken=login(b)
  owner=tablet.locator('meta[name=qz]').get_attribute('content')
  headers={'Origin':url,'X-Plan-Owner':owner}
  endpoint=url+'/api/progress'
  def post(entries):
   r=tablet.request.post(endpoint,headers=headers,data={'entries':entries})
   assert r.ok,r.status
   return r.json()
  seed=[dict(key='memo:test:'+str(i),stamp='1700000000000_tablet',value=str(i)) for i in range(161)]
  for i in range(0,161,40):post(seed[i:i+40])
  x=tablet.request.get(endpoint,headers=headers).json()
  assert x['more'] and len(x['rows'])==160
  mobile=browser.new_page(viewport={'width':390,'height':844})
  mobile.set_default_timeout(10000)
  mobile.route('**/*',lambda route:route.fulfill(content_type='text/html',body=page))
  mobile.goto('https://appassets.androidplatform.net/')
  mobile.evaluate("""()=>{
   const ch=new MessageChannel();
   window.native=ch.port1;
   ch.port1.onmessage=e=>{const m=JSON.parse(e.data);if(m.action==='mirror')window.raw=m.value};
   window.postMessage('qingzhou.android/1','*',[ch.port2])
  }""")
  mobile.context.set_offline(True)
  mobile.click('.adTop')
  for name in ['基准','查看切换差异','确认切换']:mobile.get_by_role('button',name=name,exact=True).click()
  mobile.select_option('[aria-label=评估周]','0')
  mobile.locator('.adTask').first.click()
  mobile.wait_for_function('k=>window.raw&&JSON.parse(raw).items[k]?.value==="1"',arg=task)
  raw=mobile.evaluate('raw')
  during=json.dumps({'items':{'memo:flight':dict(value='later',stamp=str(int(time.time()*1000))+'_device')}})
  state=exchange(token,mirror=raw,during=during)
  assert state['items'][mode]['value']=='基准' and all(state['items'][e['key']]['value']==e['value'] for e in seed)
  assert state['items']['memo:flight']['unsent']
  assert exchange(otherToken,state=json.dumps(state),wrong=True)=={}
  assert not other.request.get(endpoint,headers={'X-Plan-Owner':other.locator('meta[name=qz]').get_attribute('content')}).json()['rows']
  state=exchange(token,state=json.dumps(state))
  assert not state['items']['memo:flight']['unsent']
  print('PASS APK page, 161 rows, first merge, snapshots, owner isolation, in-flight edit, Java restart')
  tablet.reload()
  tablet.wait_for_function("""k=>Object.keys(localStorage).some(s=>s.startsWith('qingzhou.27.3.')&&localStorage[s].includes(k))""",arg=task)
  def show():
   tablet.click('.adTop')
   tablet.select_option('[aria-label=评估周]','0')
   return tablet.locator('.adTask').first
  item=show()
  assert item.get_attribute('aria-pressed')=='true'
  tablet.context.set_offline(True)
  item.click()
  assert item.get_attribute('aria-pressed')=='false'
  tablet.reload()
  assert show().get_attribute('aria-pressed')=='false'
  with tablet.expect_response(lambda r:r.request.method=='POST' and r.url.startswith(endpoint)) as event:
   tablet.context.set_offline(False)
  assert event.value.ok
  first=state['items'][task]
  x=post([dict(key=task,stamp=first['stamp'],value='1')])
  assert x['rows'][-1]['key']==task and x['rows'][-1]['value'] is None
  state=exchange(token,state=json.dumps(state),mirror=raw)
  assert state['items'][task]['value'] is None
  mobile.evaluate("v=>native.postMessage(JSON.stringify({action:'replica',value:v}))",json.dumps(state))
  mobile.wait_for_selector('.adTask[aria-pressed=true]',state='detached')
  assert mobile.locator('.adTask').first.get_attribute('aria-pressed')=='false'
  print('PASS tablet offline SW reload, reconnect, stale replay rejected, deletion returned to APK page')
  browser.close()
 finally:
  server.communicate(b'q',timeout=10)
