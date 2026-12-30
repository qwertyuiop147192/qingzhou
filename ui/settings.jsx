import React,{useEffect,useRef,useState} from 'react';
import {Check,ChevronRight,ChevronDown,Cloud,CalendarHeart,BookOpen,Settings2,GraduationCap,Sun,Moon,Monitor,HardDrive,RefreshCw,ExternalLink,CloudDownload,Download,Upload,FileJson,ArchiveRestore,Smartphone,Tablet,Redo2,RotateCcw,Database,Info,TriangleAlert,ShieldCheck,LifeBuoy,ClipboardList,Leaf,HelpCircle,MapPin} from 'lucide-react';
import {useApp,Sheet,Btn,IconBtn,Ext,Label,Message,CloudStatus} from './common.jsx';
import {tracks,books,months,monthMins,hols,notices,sourcesText} from './content.js';
import {hr,dayTypeNames,month,shortDate,shift,defaultEnd,diff,dates,start,yearEnd,here} from './engine.js';
import {visible as travelEnabled,key as travelKey} from './travel.js';
import {fitnessEnabled} from './fitness.js';
import {android,toPhone} from './android.js';
import {ReferenceLinks} from './views.jsx';
import {cloud,localFile,syncNow,priorBackup,readBackup,exportData,restore,save} from './store.js';
export function SchoolSheet(){
 const {c,commit,close}=useApp();
 const [id,setId]=useState(c.track),[dir,pick]=useState(c.dir);const s=tracks[id];
 const apply=()=>{
   if(id!==c.track||dir!==c.dir)commit({'opt:track':id,'opt:dir':dir},'主线已设为'+s.name);
   close();
 };
 return <Sheet title="选校与方向" close={close} foot={<Btn className="primary grow" onClick={apply}>{id===c.track?'保存方向':'切换到'+s.short}</Btn>}>
   <div className="switchtabs">{Object.entries(tracks).map(([k,v])=><button key={k} className={k===id?'active':''} onClick={()=>{setId(k);pick(k===c.track?c.dir:v.dirs[0])}}>{v.short}</button>)}</div>
   <div className="selectedschool"><h2>{s.name}</h2><span><MapPin size={15}/>{s.city} · 105600 中药 {id===c.track?'· 当前主线':''}</span></div>
   <div className="subjectrefs wideSubjects"><span>101 思想政治理论</span><span>201 英语（一）</span><span>350 中药专业基础综合</span></div>
   <div className="subbox"><h3>350 复习范围</h3><div className="bookNames">{s.ids.map(k=><span key={k}>{books[k].name}</span>)}</div><p>{s.basis}</p></div>
   <div className="formgrid"><label>优先了解的方向<select value={dir} onChange={e=>pick(e.target.value)}>{s.dirs.map(v=><option value={v} key={v}>{v}</option>)}</select></label></div>
   <p className="helptext">{s.focus}</p><ReferenceLinks school={s}/>
   <Message icon={Info}>{sourcesText} 切换后会更新默认专业任务、月目标与书单。已完成、手动调整和已改期的任务会保留。</Message>
 </Sheet>
}
export function SettingsSheet(){
 const {c,close,commit,open,data}=useApp();
 const [travel,showTravel]=useState(travelEnabled(data));
 const [fitness,showFitness]=useState(fitnessEnabled(data));
 const [campus,followCampus]=useState(c.campus),[finish,finishSet]=useState(c.finish);
 const [mins,mset]=useState(c.minutes),[exam,dset]=useState(c.exam),[theme,themeSet]=useState(c.theme);
 const [scores,change]=useState([c.en,c.pol,c.main]),[msg,fail]=useState('');
 const sum=scores.reduce((a,n)=>a+(+n||0),0);
 const submit=e=>{
  e.preventDefault();
  if(scores.some((v,i)=>v===''||!Number.isInteger(+v)||+v<0||+v>(i===2?300:100)))return fail('请检查每科的目标分。');
  if(exam&&(exam<'2027-12-01'||exam>'2027-12-31'))return fail('请在 2027 年 12 月中选择初试第一天。');
  const patch={};
  const changeIf=(key,v,old)=>{if(v!==old)patch['opt:'+key]=v};
  if(travel!==travelEnabled(data))patch[travelKey+'visible']=travel?'1':'0';
  changeIf('fitness',fitness,fitnessEnabled(data));changeIf('campus',campus,c.campus);changeIf('minutes',+mins,c.minutes);changeIf('exam',exam,c.exam);changeIf('theme',theme,c.theme);changeIf('finish',finish,c.finish);
  ['english','politics','major'].forEach((k,i)=>changeIf(k,+scores[i],[c.en,c.pol,c.main][i]));
  if(Object.keys(patch).length)commit(patch,'偏好已更新');
  close();
 };
 return <Sheet title="计划设置" close={close} foot={<button className="btn primary grow" form="setupForm" type="submit">保存设置</button>}>
  <button className="routeLine" onClick={()=>open('school')}><GraduationCap size={22}/><span><b>{c.school.name} · 105600</b><small>{c.dir}</small></span><ChevronRight size={18}/></button>
  <form id="setupForm" onSubmit={submit} className="formgrid settingsform">
   <label>常规学习日时长<select value={mins} onChange={e=>mset(+e.target.value)}><option value="0">分月安排 · 3 至 5.5 小时（推荐）</option>{[90,120,180,240,300,360,420].map(v=><option key={v} value={v}>{hr(v)} / 天</option>)}</select></label>
   <p className="fieldhint">{mins?'时长会分配给未编辑的常规任务。低于 3 小时请另找完整时段进行整卷模拟。':'1 月 3 小时，2 月 3.5 小时，3–4 月 4 小时，5 月 4.5 小时，6 月减至 3 小时。暑期 5–5.5 小时，秋季 4.5–5.5 小时。'} 节后、考前和模考日会单独调整，周六最多补学 2 小时。</p>
   <div className="campusPref"><label className="checklabel"><input type="checkbox" checked={campus} onChange={e=>followCampus(e.target.checked)}/>启用期末减量示例</label>
    <p className="fieldhint">这是通用的可选示例，不是任何学校的校历。6 月 21–30 日的学习日只复习 90 分钟。关闭后按常规强度排课，记录保留。</p></div>
   <div><label className="formlabel">初试第一天<input type="date" min="2027-12-01" max="2027-12-31" value={exam} onChange={e=>dset(e.target.value)}/></label>
    <div className="between"><small className="fieldhint">{exam?'排到 '+shortDate(shift(exam,-1))+'，最后一周减量。':'暂排至 2027 年 12 月 17 日。待当届公告后填写。'}</small>{exam&&<button type="button" className="textbtn" onClick={()=>dset('')}>清空</button>}</div>
   </div>
   <div>
    <div className="between scorehead"><b>最终训练目标</b><strong>{sum} / 500</strong></div>
    <div className="fieldtriple">{['英语一','政治','专业课'].map((s,i)=><label key={s}>{s}<input aria-label={s+'目标分'} value={scores[i]} type="number" required min={0} max={i===2?300:100} inputMode="numeric" onChange={e=>change(scores.map((v,j)=>i===j?e.target.value:v))}/></label>)}</div>
    <p className="fieldhint">满分依次为 100、100、300。9 至 11 月按目标自动设置阶段分数。</p>
   </div>
   <div><b>外观</b><div className="switchtabs themebar">{[['light','浅色',Sun],['dark','深色',Moon],['auto','随系统',Monitor]].map(([k,s,I])=><button key={k} type="button" className={k===theme?'active':''} onClick={()=>themeSet(k)}><I size={16}/>{s}</button>)}</div></div>
   <div className="fitPreference"><label className="fitToggle"><span><b>健身打卡</b><small>在每日清单下方单独记录训练。关闭后保留记录，不影响考研进度。</small></span>
    <input type="checkbox" role="switch" aria-label="健身打卡" checked={fitness} onChange={e=>showFitness(e.target.checked)}/></label></div>
   <div className="fitPreference"><label className="fitToggle"><span><b>旅行准备</b><small>启用通用旅行清单、行程和自定预算；默认关闭。隐藏后保留记录。</small></span>
    <input type="checkbox" role="switch" aria-label="旅行准备" checked={travel} onChange={e=>showTravel(e.target.checked)}/></label></div>
   <div className="finishChoice"><b>界面质感</b><div className="switchtabs themebar materials">{[['glass','通透玻璃'],['frost','柔雾玻璃'],['plain','简洁']].map(([k,s])=><button key={k} type="button" className={k===finish?'active':''} aria-pressed={k===finish} onClick={()=>finishSet(k)}>{s}</button>)}</div>
    <p className="fieldhint">{finish==='glass'?'保留湖面色彩和明亮的玻璃边缘。':finish==='frost'?'降低背景透光度，适合长时间阅读。':'纯色面板，减少透明效果和动画。'} 系统开启「降低透明度」时，玻璃会自动变得更实。</p></div>
   {msg&&<div role="alert" className="error">{msg}</div>}
  </form>
  <div className="routegroup">
   <button className="routeLine" onClick={()=>open('holidays')}><CalendarHeart size={20}/><span>放假和机动规则</span><ChevronRight size={17}/></button>
   <button className="routeLine" onClick={()=>open('backup')}><Database size={20}/><span>{android?'云同步与备份':'备份、同步与离线版'}</span><ChevronRight size={17}/></button>
   <button className="routeLine" onClick={()=>open('guide')}><HelpCircle size={20}/><span>怎么使用轻舟</span><ChevronRight size={17}/></button>
  </div>
 </Sheet>
}
function PhoneCloud({state:s}){
 const [leave,ask]=useState(false);
 const auth=['signin','mismatch'].includes(s.mode);
 const local=s.mode==='local', pause=s.mode==='paused';
 return <div className="phoneSync">
   {(local||auth)&&<Btn className="primary" icon={Cloud} onClick={()=>toPhone('link')}>{local?'登录并开启自动同步':'重新登录'}</Btn>}
   {local&&<p className="helptext">请登录轻舟网页版使用的 独立账号。连接时会先保存两端快照，再合并考研、健身和旅行记录，不用手动导入。</p>}
   {pause&&<Btn className="primary" icon={RefreshCw} onClick={()=>toPhone('resumeSync')}>恢复自动同步</Btn>}
   {s.enabled&&!auth&&s.mode!=='storage'&&<div className="backupButtons">
    <Btn className="soft" disabled={s.mode==='sync'} icon={RefreshCw} onClick={syncNow}>立即同步</Btn>
    <Btn className="outlined" onClick={()=>toPhone('pauseSync')}>暂停同步</Btn>
   </div>}
   {(s.beforeLocal||s.beforeCloud)&&<details className="beforeMerge">
    <summary>首次合并前的备份</summary>
    <p className="helptext">两份快照只保存在本机。导出不会修改现在的记录。</p>
    <div className="backupButtons">
     {s.beforeLocal&&<Btn className="soft" icon={Download} onClick={()=>toPhone('preMerge','local')}>本机快照</Btn>}
     {s.beforeCloud&&<Btn className="soft" icon={Download} onClick={()=>toPhone('preMerge','cloud')}>云端快照</Btn>}
    </div>
   </details>}
   {(s.enabled||pause)&&!leave&&<button className="textbtn" onClick={()=>ask(true)}>退出云端账号</button>}
   {leave&&<div className="confirmbox"><h3>退出云端账号？</h3>
    <p>本机和云端的记录都会保留。以后重新登录原账号即可继续同步。</p>
    <div className="backupButtons"><Btn className="outlined" onClick={()=>ask(false)}>取消</Btn><Btn className="soft" onClick={()=>{ask(false);toPhone('logout')}}>确认退出</Btn></div>
   </div>}
 </div>
}
function downloadBackup(){
 const backup=JSON.stringify(exportData(),null,2);
 if(android){toPhone('export',JSON.stringify(exportData()));return}
 const url=URL.createObjectURL(new Blob([backup],{type:'application/json;charset=utf-8'}));
 const a=document.createElement('a');
 a.href=url;a.download='轻舟学习进度-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000);
}
export function BackupSheet({source}){
 const {journal:j,close,open,notify}=useApp();
 const input=useRef();
 const [stage,stageIt]=useState(null),[error,fail]=useState('');
 const ready=priorBackup();
 function check(s,prev=false){try{
   const records=readBackup(s);stageIt({records,prev});fail('');
 }catch(e){fail(e.message);stageIt(null)}}
 useEffect(()=>{if(typeof source==='string')check(source)},[source]);
 async function choose(ev){
   const f=ev.target.files?.[0];if(!f)return;
   ev.target.value='';if(f.size>4000000)return fail('文件过大，请使用轻舟导出的 JSON。');
   try{check(await f.text())}catch{fail('读取失败，请重新选择本地文件。')}
 }
 function apply(){
   try{restore(stage.records);notify('进度已恢复，可在备份页撤回');close()}catch(e){fail(e.message)}
 }
 const stat=stage?Object.keys(stage.records):[];
 return <Sheet title={android?'云同步与备份':'进度与备份'} close={close}>
  <CloudStatus long/>
  {android&&<PhoneCloud state={j}/> }
  {cloud&&<div className="backupButtons"><a href="/account">账号与退出</a><Btn className="soft" icon={RefreshCw} disabled={j.mode==='sync'} onClick={syncNow}>立即同步</Btn>{j.mode==='signin'&&<Btn className="outlined" onClick={()=>location.reload()}>刷新登录</Btn>}</div>}
  <div className="detailcopy">
   <h3>保留一份进度</h3>
   <p>导出任务、目标、笔记、分数、健身记录、旅行准备、收藏和设置。建议每月留一份。备份可在网页版、安卓版和单文件版之间迁移。</p>
  </div>
  <div className="backupButtons">
   <Btn className="primary" icon={Download} onClick={downloadBackup}>导出备份</Btn>
   <Btn className="outlined" icon={Upload} onClick={()=>android?toPhone('import'):input.current.click()}>导入备份</Btn>
  </div>
  <input type="file" accept="application/json,.json" hidden ref={input} aria-label="选择备份" onChange={choose}/>
  {ready&&!stage&&<button className="detailRow" onClick={()=>check(ready,true)}><ArchiveRestore size={18}/>恢复至上次导入前<ChevronRight size={16}/></button>}
  {stage&&<div className="confirmbox"><h3>{stage.prev?'恢复导入前的数据？':'导入这份备份？'}</h3><p>包含 {stat.filter(k=>k.startsWith('done:')).length} 项学习记录，{stat.filter(k=>k.startsWith('mark:')).length} 次测验，{stat.filter(k=>k.startsWith('fit:')).length} 项训练标记。</p>
    <p>将替换当前记录，并在本机保留一份替换前的进度。{cloud||j.enabled?'联网后会同步到同一账号的其他设备。':''}</p>
    <div className="backupButtons"><Btn className="outlined" onClick={()=>stageIt(null)}>取消</Btn><Btn className="primary" onClick={apply}>确认恢复</Btn></div></div>}
  {error&&<div className="error" role="alert">{error}</div>}
  <div className="detailcopy"><h3>{android?'手机和平板同步':'在手机和平板上使用'}</h3>
   {android?<p>安卓平板安装同版轻舟，iPad 打开轻舟网页版。两边登录同一账号即可。首次连接会合并旧记录，之后同一条记录以较新的修改为准。换机或卸载前建议导出备份。</p>:localFile?<p>当前为单文件版。请用能运行网页脚本的浏览器打开，固定文件位置，避免无痕模式。清除浏览器数据前请先导出。</p>:<p>手机和平板用同一账号打开私人网址。轻舟会先保存到本机，再逐项同步。同时改了同一条记录时，以较新的修改为准。</p>}
   {!localFile&&<><a className="btn primary" href="/android.html"><Smartphone size={17}/>下载安卓安装包 APK</a><p>安卓 1.2 及以上版本在右上角点「连接云端」，登录同一账号即可自动同步。iPhone 和 iPad 可以在 Safari 分享菜单中选择「添加到主屏幕」。</p></>}
   {!localFile&&<><p>单文件版首次打开是空白进度。要带走已学内容，请同时导出上面的备份，再到单文件版中导入。</p><a href="/qingzhou.html" download="轻舟考研-离线版.html" className="btn outlined"><Download size={17}/>下载单文件版</a></>}
  </div>
 </Sheet>
}
export function HolidaySheet(){
 const {goTo,close,plan}=useApp();
 const breaks=dates.filter(d=>plan.calendar[d].base==='break'&&!plan.calendar[d].campusBreak);
 return <Sheet title="2027 放假与休息" close={close}>
  <p className="helptext">全国放假区间优先，假期不排学习，也不接收补学。计划从 1 月 15 日开始，元旦只在年历中展示。</p>
  <div className="holidaylist">{hols.map(([name,a,b])=><button key={name} onClick={()=>{close();goTo('2027-'+a)}}><strong>{name}</strong><span>{shortDate('2027-'+a)}{b!==a?' 至 '+shortDate('2027-'+b):''}</span><small>{diff('2027-'+b,'2027-'+a)+1} 天</small><ChevronRight size={16}/></button>)}</div>
  <Ext href={notices.holiday}>国务院办公厅 · 2027 年放假通知</Ext>
  <div className="detailcopy">
    <h3>期末保护示例 · {plan.c.campus?'已启用':'已关闭'}</h3>
    <p>可选的 6 月 21–30 日保护时段仅用于演示减量设计，默认关闭。请按自己的学校当期通知和课程、实习安排调整。</p>
    <p>该项目不收录个人校历。其他冲突可在每日页自行设置轻量或休息日。</p>
    <h3>周六机动，周日休息</h3>
    <p>周六没有默认功课，转入任务合计最多 2 小时。遇到周末调休上班，仍保留个人放松安排。如有额外的地方假期或院系安排，可在对应日期将节奏设为「今天休息」。</p>
    <h3>每月再休一个周五</h3>
    <p>1–11 月的最后一个非假期周五留给自己。12 月改成考前减量。</p>
    <div className="miniLinks">{breaks.map(d=><button key={d} onClick={()=>{close();goTo(d)}}>{shortDate(d)}</button>)}</div>
  </div>
 </Sheet>
}
export function GuideSheet(){
 const {close,open}=useApp();
 return <Sheet title="怎么使用轻舟" close={close}>
  <div className="detailcopy">
   <h3>第一天怎么开始</h3><p>1 月 15 日前可以预览和调整。到当天，先用 25 分钟认识第一组词，再做一篇旧卷阅读。点任务看具体做法，点方框打勾，再点一次撤销。</p>
   <h3>一天可以这样分</h3><p>上午先背词和做英语，下午把最长的专注时段留给 350，晚饭前后做政治或复盘。一段 45–55 分钟，段间休息约 10 分钟。页面只计算勾选任务的预计时长。</p>
   <h3>当天临时有事</h3><p>用「调整」切成轻量日或休息日。只把有必要的任务移到周六。错过的任务留在原日期，不自动堆到明天。日历里点回那天可以补记。</p>
   <h3>旅行准备怎么用</h3><p>在「每日」下方打开旅行准备（示例）。按阶段打勾，也能在清单末尾添加事项。顶部日期可调整，支付、行程和预算分开查看。旅行打卡不计入考研或健身统计。在计划设置里隐藏入口不会清除记录。</p>
   <h3>健身怎么记</h3><p>点每日清单下方的「健身打卡」，每个部位可单独选「计划练」或「已练」。未练时留空。即使关闭模块，备份也会保留记录。训练天数单独统计。</p>
   <h3>月底怎么检查</h3><p>在「目标」记录一次闭卷测验，达到验收标准再勾选。若同一模块连测两次未达标，下一周把一节新课改成旧题复盘。可以改目标或加自己的目标。</p>
   <h3>什么时候核对招生变化</h3><p>{sourcesText} 先做 6–8 周，再用成绩和方向决定主攻院校。9 月起看研招网和学校的当届通知。</p>
  </div>
  <Btn className="soft" icon={Smartphone} onClick={()=>open('backup')}>{android?'云同步与备份':'安装与备份'}</Btn>
 </Sheet>
}
