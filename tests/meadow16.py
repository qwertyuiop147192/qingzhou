from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse,datetime,zipfile,time,sys,json,hashlib,os,statistics
URL='https://appassets.androidplatform.net/assets/plan.html'
def create(b,html,w=393,h=820,reduce=True,mode='light',d=1,old=False):
 p=b.new_page(viewport={'width':w,'height':h},device_scale_factor=d,has_touch=True,is_mobile=True,color_scheme=mode,reduced_motion='reduce' if reduce else 'no-preference')
 p.set_default_timeout(18000)
 p.clock.set_fixed_time(datetime.datetime(2027,1,1,4,0,0,tzinfo=datetime.timezone.utc))
 p.failures=[];p.offsite=[]
 p.on('request',lambda r:p.offsite.append(r.resource_type) if r.url!=URL and not r.url.startswith(('blob:','data:')) else None)
 p.context.set_offline(True)
 p.route('**/*',lambda r:r.fulfill(content_type='text/html',body=html) if r.request.url==URL else r.abort())
 p.on('pageerror',lambda e:p.failures.append(str(e)[:175]))
 p.goto(URL)
 p.locator('.mossTrack' if old else 'qz-meadow').wait_for()
 return p
def fields(p):
 return p.evaluate("""()=>{const a=document.querySelector('dialog.qzPlan'), b=a.querySelector('.sheetbody');
  const xy=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.right,r.bottom].map(n=>Math.round(n*10)/10)};
  return {head:xy(a.querySelector('.sheethead h2')),close:xy(a.querySelector('.sheetclose')),save:xy(a.querySelector('button[form=setupForm]')),dialog:xy(a),field:xy(document.activeElement),view:xy(b),horizontal:b.scrollWidth-b.clientWidth,doc:document.documentElement.scrollWidth-innerWidth,offset:b.scrollTop,compact:a.hasAttribute('data-compact'),width:innerWidth,height:innerHeight}}""")
def slim(b,html,out):
 log=[]
 for w,start,end,px in [(821,376,159,16),(720,360,154,20),(568,289,143,16),(320,568,189,20),(393,820,442,16),(1024,768,470,18)]:
  p=create(b,html,w,start)
  p.evaluate("s=>document.documentElement.style.fontSize=s+'px'",px)
  p.get_by_role('button',name='计划设置',exact=True).click()
  p.get_by_label('英语一目标分').fill('76')
  p.wait_for_timeout(200)
  before=fields(p)
  for h in [int((start+end)/2),end]:
   p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(205)
  r=fields(p);print(w,start,end,r['head'],r['close'],r['save'],r['field'],r['view'],flush=True)
  p.screenshot(path=out/f'compact-{w}.png')
  assert r['view'][1]<=r['field'][1]+1 and r['view'][3]>=r['field'][3]-1,(w,r)
  assert r['save'][3]<=r['height']+1 and r['save'][1]>0 and r['horizontal']<=1 and r['doc']<=1,r
  if r['compact']:
   assert r['close'][0]>=r['save'][2] and r['save'][0]>=r['head'][2] and r['save'][3]<=r['view'][1],r
   if before['compact']:assert before['save']==r['save'] and before['close']==r['close'],r
  p.locator('button[form=setupForm]').click()
  p.locator('#setupForm').wait_for(state='hidden')
  p.set_viewport_size({'width':w,'height':start})
  p.get_by_role('button',name='计划设置',exact=True).click()
  assert p.get_by_label('英语一目标分').input_value()=='76' and not p.failures,p.failures
  log.append(dict(before=before,after=r,fontPx=px))
  p.close()
 (out/'compact.json').write_text(json.dumps(log,indent=1))

def get_page(path):
 if path.suffix.lower()=='.apk':
  with zipfile.ZipFile(path) as z:return z.read('assets/plan.html')
 return path.read_bytes()
def progress(p):
 return p.locator('qz-meadow').evaluate("""h=>{let find=n=>h.shadowRoot.querySelector(n),bar=find('.details');
 return {pct:bar.getAttribute('aria-valuenow'),meaning:bar.getAttribute('role'),aria:bar.getAttribute('aria-valuetext'),day:document.querySelector('.day.selected').getAttribute('aria-label'),width:h.offsetWidth,barOverflow:find('.meta').scrollWidth-find('.meta').clientWidth,overflow:document.documentElement.scrollWidth-innerWidth,motion:!find('#motion').hidden,rabbit:!find('.greet').hidden,metrics:h.metrics,error:h.engine?.gl.getError()||0}}""")
def state(p):return p.evaluate("()=>JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage[k]]))")
def no_moves(p,name):
 p.wait_for_timeout(430);a=progress(p)['metrics'];p.wait_for_timeout(680);z=progress(p)['metrics']
 assert z['events']==a['events'],(name,a,z)
 return [a,z]
def buttons(p,name):return p.get_by_role('button',name=name,exact=True)
def done(p):
 assert not p.failures and not p.offsite,(p.failures,p.offsite)
 p.close()
def render(b,html,out):
 r={}
 p=create(b,html,d=2)
 p.locator('qz-meadow[data-backend="webgl2"]').wait_for()
 checks=p.locator('.taskList .checkfield')
 assert checks.count()==4
 r['states']=[]
 for i in range(5):
  if i:
   checks.nth(i-1).click()
   p.evaluate('scrollTo(0,0)')
  p.wait_for_function("i=>document.querySelector('qz-meadow').metrics.growth>=i",arg=i+1)
  p.wait_for_timeout(300);s=progress(p)
  assert s['pct']==str(i*25) and s['day'].endswith(f'{i}/4') and not s['error'] and s['meaning']=='progressbar',s
  assert not s['motion'] and not s['rabbit'] and s['overflow']<=1 and s['barOverflow']<=1
  p.screenshot(path=out/f'webgl-{i*25:03}.png')
  r['states'].append(s)
  if i==2:
   before=state(p)
   rect=p.locator('qz-meadow .art').bounding_box()
   p.mouse.move(rect['x']+18,rect['y']+50);p.mouse.down()
   p.mouse.move(rect['x']+rect['width']-18,rect['y']+50,steps=6);p.mouse.up()
   p.wait_for_timeout(250)
   r['readOnly']=state(p)==before and progress(p)['pct']=='50';assert r['readOnly']
 p.get_by_role('button',name='1月17日 周日 周日休息',exact=True).click()
 p.evaluate('scrollTo(0,0)');p.wait_for_timeout(600);s=progress(p)
 assert s['pct'] is None and s['meaning']=='status' and not s['motion'] and not s['rabbit'],s
 r['empty']=s;p.screenshot(path=out/'webgl-rest.png')
 p.locator('button.day.study').first.click();p.wait_for_timeout(360);assert progress(p)['pct']=='100'
 p.reload();p.locator('qz-meadow[data-backend="webgl2"]').wait_for();assert progress(p)['pct']=='100'
 r['reload']=progress(p)
 done(p);print('WebGL2 states 0/25/50/75/100, rest, pointer, reload OK',flush=True)
 p=create(b,html,393,820,False)
 p.locator('qz-meadow[data-backend="webgl2"]').wait_for()
 buttons(p,'和小兔打招呼').click()
 r['hello']=p.locator('qz-meadow').evaluate('h=>h.hello!=null&&h.engine.stats.visitor.triangles>1500')
 assert r['hello']
 buttons(p,'暂停花园动画').click()
 r['pause']=no_moves(p,'pause')
 p.locator('.taskList .checkfield').first.click();p.wait_for_timeout(550)
 assert progress(p)['pct']=='25'
 buttons(p,'播放花园动画').click();p.wait_for_timeout(500)
 assert progress(p)['metrics']['events']>r['pause'][0]['events']
 buttons(p,'计划设置').click();p.locator('#setupForm').wait_for()
 r['dialog']=no_moves(p,'dialog');assert r['dialog'][0]['blocked']
 p.keyboard.press('Escape')
 p.set_viewport_size({'width':393,'height':395})
 p.evaluate('scrollTo(0,document.documentElement.scrollHeight)');p.wait_for_timeout(400)
 r['away']=no_moves(p,'away');assert not r['away'][0]['visible']
 p.evaluate('scrollTo(0,0)');p.set_viewport_size({'width':393,'height':820})
 p.wait_for_timeout(650);assert progress(p)['metrics']['events']>r['away'][1]['events']
 p.emulate_media(reduced_motion='reduce')
 r['reduced']=no_moves(p,'reduced');assert not progress(p)['motion'] and not progress(p)['rabbit']
 p.emulate_media(reduced_motion='no-preference');p.wait_for_timeout(560)
 renderer=p.locator('qz-meadow').evaluate("""h=>{const gl=h.engine.gl,e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)}""")
 r['renderer']=renderer
 r['sample']=p.evaluate("""async()=>{let h=document.querySelector('qz-meadow'),T=performance.now(),initial=h.metrics.events,last=initial,moments=[];
 return await new Promise(resolve=>{function sample(t){
 const n=h.metrics.events;if(n!==last){moments.push(Math.round(t-T));last=n}
 if(t-T<5000)requestAnimationFrame(sample);else resolve({ms:t-T,events:n-initial,times:moments,backend:h.metrics.backend})}requestAnimationFrame(sample)})}""")
 assert r['sample']['backend']=='webgl2' and r['sample']['events']>5
 r['sample']['fps']=round(1000*r['sample']['events']/r['sample']['ms'],2)
 print(renderer,r['sample']['fps'],'draws/s',flush=True)
 loss=p.locator('qz-meadow').evaluate("""h=>{const ex=h.engine.gl.getExtension('WEBGL_lose_context');if(!ex)return false;ex.loseContext();return true}""")
 if loss:
  p.locator('qz-meadow[data-backend="static"]').wait_for()
  r['lost']=progress(p)
  assert not r['lost']['motion'] and r['lost']['pct']=='25' and not r['lost']['rabbit']
  p.screenshot(path=out/'context-loss.png')
 done(p)
 (out/'webgl.json').write_text(json.dumps(r,ensure_ascii=False,indent=1),encoding='utf8')

def sample_open(p):
 p.evaluate("""()=>{window.samplesQ=[];window.obsQ?.disconnect();let start;
 window.obsQ=new MutationObserver(()=>{
  const d=document.querySelector('dialog[open] #setupForm')?.closest('dialog');
  if(!d||start)return;
  start=performance.now();window.obsQ.disconnect();
  const save=d.querySelector('[form=setupForm]'),title=d.querySelector('h2'),cancel=d.querySelector('.sheetclose');
  const moving=d.getAnimations().find(a=>a.animationName==='appear');
  window.keyMotion=moving?.effect.getKeyframes().map(k=>k.transform)||[];
  const tick=()=>{if(!d.open)return;let box=d.getBoundingClientRect();
   let elapsed=performance.now()-start;
   let vec=[box.x,box.y,box.width,box.height,title.getBoundingClientRect().y,save.getBoundingClientRect().y,cancel.getBoundingClientRect().y,scrollY];
   samplesQ.push([elapsed,...vec]);
   if(elapsed<440||samplesQ.length<5)requestAnimationFrame(tick)
  };tick();
 });window.obsQ.observe(document,{subtree:true,attributes:true,attributeFilter:['open'],childList:true})}""")
 buttons(p,'计划设置').click()
 p.locator('#setupForm').wait_for()
 p.wait_for_function('()=>samplesQ.length>=5&&samplesQ.at(-1)[0]>=440')
 rows,anim=p.evaluate('()=>[samplesQ,keyMotion]')
 motion={k:round(max(f[i] for f in rows)-min(f[i] for f in rows),3) for i,k in enumerate(['ms','x','y','w','h','title','save','close','scroll']) if i}
 return dict(motion=motion,keyframes=anim,frames=rows)
def layout(b,html,out,old):
 results={}
 if old:
  p=create(b,old,old=True,reduce=False)
  results['before']=sample_open(p)
  print('old',results['before']['motion'],flush=True)
  done(p)
 p=create(b,html,reduce=False)
 results['now']=[]
 for i in range(10):
  r=sample_open(p);results['now'].append(r)
  assert max(r['motion'].values())<.51,r['motion']
  if i%2:p.keyboard.press('Escape')
  else:p.locator('.sheetclose').click()
  p.locator('#setupForm').wait_for(state='hidden')
 print('after 10',sum(len(t['frames']) for t in results['now']),'frames, mode',progress(p)['metrics']['backend'],flush=True)
 done(p)
 results['sizes']=[]
 for w,h,font,mode in [(320,568,20,'dark'),(360,750,16,'light'),(393,820,16,'light'),(430,930,17,'dark'),(720,360,18,'light'),(800,1200,20,'light'),(1024,768,14,'dark')]:
  p=create(b,html,w,h,mode=mode)
  p.evaluate("s=>document.documentElement.style.fontSize=s+'px'",font)
  s=progress(p)
  assert s['barOverflow']<=1 and s['overflow']<=1 and not s['motion'],s
  if w in [320,800]:p.screenshot(path=out/f'fallback-{w}.png')
  m=sample_open(p)
  assert max(m['motion'].values())<.51
  top=fields(p)
  p.locator('dialog[open] .sheetbody').evaluate('e=>e.scrollTop=e.scrollHeight')
  p.wait_for_timeout(130)
  bottom=fields(p)
  assert bottom['offset']>0 and bottom['save']==top['save'] and bottom['head']==top['head'] and bottom['save'][3]<=h+1 and bottom['horizontal']<=1,(w,top,bottom)
  p.locator('dialog[open] .sheetbody').evaluate('e=>e.scrollTop=0')
  if w in [320,800,1024]:p.screenshot(path=out/f'settings-{w}.png')
  results['sizes'].append(dict(size=[w,h],font=font,mode=mode,home=s,top=top,bottom=bottom))
  done(p)
 (out/'layout.json').write_text(json.dumps(results,ensure_ascii=False,indent=1),encoding='utf8')
 print('seven sizes, fixed actions, no horizontal overflow',flush=True)
def chat(b,html,out):
 data=[]
 for w,h in [(393,820),(320,568),(1024,768)]:
  p=create(b,html,w,h)
  buttons(p,'学习助理').click()
  p.locator('.cloudling').wait_for()
  assert not p.locator('.cloudMenu').count()
  assert p.locator('.sheethead').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
  p.screenshot(path=out/f'chat-{w}.png')
  size=p.locator('.cloudling').bounding_box()
  buttons(p,'和小舟打招呼').click()
  assert p.locator('.touched').count()
  buttons(p,'助理设置').click()
  p.locator('.cloudMenu').wait_for()
  if w==393:p.screenshot(path=out/'chat-settings.png')
  labels=['提醒','资料管理','模型配置']
  for label in labels:
   p.get_by_text(label,exact=True).first.click()
   p.locator('.cloudTools button').click()
  p.get_by_text('对话',exact=True).click()
  p.locator('.clip input').set_input_files(dict(name='note.txt',mimeType='text/plain',buffer='复习内容只在本地显示。'.encode()))
  p.locator('.practice blockquote').wait_for()
  assert '只在本地' in p.locator('.practice blockquote').first.inner_text()
  data.append(dict(width=w,assistant=size,panels=labels,localFile=True,requests=p.offsite))
  done(p)
  print('assistant',w,round(size['width']),flush=True)
 (out/'assistant.json').write_text(json.dumps(data,ensure_ascii=False,indent=1),encoding='utf8')
def main():
 a=argparse.ArgumentParser(description="Offline Meadow regression. Android WebView's bundled asset or the standalone web page. No real device or credentials.")
 a.add_argument('--apk',type=Path,default=Path(__file__).resolve().parents[1]/'public/qingzhou.html')
 a.add_argument('--old',type=Path)
 a.add_argument('--out',type=Path,default=Path.cwd()/'meadow-test-artifacts')
 a.add_argument('--only',choices=['render','layout','chat','compact','all'],default='all')
 a.add_argument('--channel',default='msedge')
 args=a.parse_args()
 args.out.mkdir(exist_ok=True,parents=True)
 html=get_page(args.apk)
 print('asset sha256',hashlib.sha256(html).hexdigest(),flush=True)
 with sync_playwright() as pw:
  base=['--disable-background-networking','--no-first-run']
  if args.only in ('all','render'):
   b=pw.chromium.launch(channel=args.channel,args=base+['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-gpu-compositing'])
   render(b,html,args.out);b.close()
  if args.only!='render':
   b=pw.chromium.launch(channel=args.channel,args=base+['--disable-gpu','--disable-webgl'])
   if args.only in ('all','layout'):layout(b,html,args.out,get_page(args.old) if args.old else None)
   if args.only in ('all','compact'):slim(b,html,args.out)
   if args.only in ('all','chat'):chat(b,html,args.out)
   b.close()
if __name__=='__main__':main()
