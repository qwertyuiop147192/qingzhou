import React,{useState,useRef,useEffect} from 'react';
import {Check,CircleCheck,Clock3,PlayCircle,CalendarPlus,ChevronsRight,ChevronRight,PenLine,Pencil,Plus,AlarmClock,RotateCcw,Trash2,CalendarClock,CalendarDays,Coffee,Sun,SunMedium,CloudSun,CheckCircle2,Tally3,Leaf,Undo2,NotebookPen,ChartNoAxesCombined,Lightbulb,ArrowRightLeft,BookOpen,Info,ListChecks,PauseCircle,Sparkles,Bookmark,X} from 'lucide-react';
import {useApp,Btn,IconBtn,Bar,CheckBox,Message,Ext,Sheet,Chip,TaskLine} from './common.jsx';
import {tracks,books,notices,subjectColor,subjectNames,courseUrl,courses} from './content.js';
import {month,dayNo,shortDate,dow,WEEK,dates,start,hr,diff,shift,baseDay,canPlan,bufferPlan,frozen,sum,dayTypeNames,saturdayChoices,linkedScoreKey} from './engine.js';
import {uid,save,set} from './store.js';
import {BookCover} from './views.jsx';

export function TaskInfo({t}){
 const {open,close,toggleTask,goTo,changeTab,plan,c,today}=useApp();
 const b=books[t.book],dy=plan.calendar[t.date],later=bufferPlan([t],plan,t.date,today>t.date&&today<=c.end?shift(today,-1):t.date).slots[0];
 const {commit,data}=useApp(); const scoreKey=linkedScoreKey(t),saved=data[scoreKey];
 return <Sheet title={shortDate(t.date)+' · 任务详情'} close={close} foot={<>
   <Btn icon={PenLine} className="outlined" onClick={()=>open('editTask',{t})}>调整任务</Btn>
   <Btn icon={t.done?Undo2:Check} className="primary grow" onClick={()=>{toggleTask(t);close()}}>{t.done?'取消完成':'标记完成'}</Btn>
 </>}>
  <div className="row"><Chip sub={t.subject}/><span className="time"><Clock3 size={16}/>{t.mins} 分钟</span>{t.done&&<span className="success">已完成</span>}</div>
  <h2 className="detailTitle">{t.title}</h2>
  <p className="instruction">{t.detail||'按你自己的节奏完成这项任务。'}</p>
  {t.mins>60&&<Message icon={Coffee}>可以分成 {Math.ceil(t.mins/55)} 段，中间离开书桌休息。整卷模拟尽量连续计时。</Message>}
  {b&&<div className="bookshortcut">
     <button onClick={()=>open('book',{id:t.book,back:t})}><BookCover id={t.book} small/><span><strong>{b.name}</strong><small>{b.author}</small></span><ChevronRight size={18}/></button>
     {b.course&&<Ext href={courseUrl(b.course)}><PlayCircle size={17}/>{courses[b.course][0]}</Ext>}
  </div>}
  {t.subject==='plan'&&<div className="sources"><Ext href={c.school.refs[0][1]}>{c.school.name} · 招生资料</Ext><Ext href={notices.grad}>研招网</Ext></div>}
  <div className="secondaryActions">
   {t.subject==='plan'?<Btn icon={BookOpen} className="soft" onClick={()=>{close();changeTab('books')}}>去书房</Btn>:<Btn icon={ChartNoAxesCombined} className="soft" onClick={()=>open('score',{t,mark:saved?{...saved,key:scoreKey}:undefined})}>{saved?'已记 '+saved.score+' / '+saved.max:'记录成绩'}</Btn>}
   <Btn icon={NotebookPen} className="quiet" onClick={()=>open('note',{d:t.date})}>随手记</Btn>
  </div>
  {!t.done&&later&&<button className="detailRow" onClick={()=>{commit({['task:'+t.id]:frozen(t,later.dest)},'已移至 '+shortDate(later.dest)+' 机动日');close()}}><CalendarClock size={18}/>移到机动日 · {shortDate(later.dest)}<ChevronRight size={16}/></button>}
 </Sheet>
}
export function EditTask({t,d}){
 const {plan,c,open,close,commit,selectDay,today}=useApp();
 const orig=t?.date||d;const [date,setDate]=useState(orig);
 const [title,setTitle]=useState(t?.title||''),[mins,setMins]=useState(t?.mins||30),[sub,setSub]=useState(t?.subject||'extra'),[detail,editDetail]=useState(t?.detail||'');
 const [error,setError]=useState('');
 const dy=plan.calendar[date];
 const next=t&&!t.done?bufferPlan([t],plan,t.date,today>t.date&&today<=c.end?shift(today,-1):t.date).slots[0]:null;
 const exists=t&&dy?.tasks.some(x=>x.id===t.id);
 const free=dy?.kind==='buffer'?120-dy.mins+(exists?t.mins:0):null;
 const blocked=(!dy||!['buffer','study'].includes(dy.kind))&&date!==orig;
 function submit(e){
    e.preventDefault();const name=title.trim();
    if(!name)return setError('请写一件要完成的事。');
    if(!Number.isInteger(+mins)||+mins<1||+mins>480)return setError('时长请填 1 至 480 之间的整数。');
    if(blocked||!dy)return setError('这天已留作休息或在排期之外，请另选学习日。');
    if(free!==null&&+mins>free)return setError('这个机动日还剩 '+Math.max(0,free)+' 分钟，请缩短任务或另选一天。');
    const id=t?.id||'u'+uid(),same=!t||t.subject===sub;
    const clean=frozen({id,origin:t?.origin||orig,subject:sub,mins:+mins,title:name,detail:detail.trim(),book:same?t?.book:'',track:same?t?.track:undefined,round:same?t?.round:undefined},date);
    const patch={['task:'+id]:clean,['skip:'+id]:null};
    if(t?.done)patch['done:'+id]=clean;
    commit(patch,date!==orig?'已改到 '+shortDate(date):t?'任务已更新':'任务已添加');
    close();
 }
 function remove(){
   if(t.custom)commit({['done:'+t.id]:null,['task:'+t.id]:null,['skip:'+t.id]:null},'已移除自选任务');
   else commit({['done:'+t.id]:null,['skip:'+t.id]:true},'已收起，可从原日恢复');
   close();
 }
 return <Sheet title={t?'调整任务':'添加任务'} close={close} foot={<>
    {t&&<Btn className="dangertext" icon={t.custom?Trash2:PauseCircle} onClick={remove}>{t.custom?'删除':'收起'}</Btn>}
    <button className="btn primary grow" type="submit" form="editTask">保存任务</button>
 </>}>
   <form className="formgrid" id="editTask" onSubmit={submit}>
    <label>任务名称<input required maxLength={105} placeholder="例如，重做周三的阅读错题" value={title} onChange={e=>setTitle(e.target.value)}/></label>
    <div className="fieldpair">
      <label>科目<select value={sub} onChange={e=>setSub(e.target.value)}>{Object.entries(subjectNames).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>时长（分钟）<input required type="number" inputMode="numeric" min={1} max={480} value={mins} onChange={e=>setMins(e.target.value)}/></label>
    </div>
    <label>日期<input required type="date" min={start} max={c.end} value={date} onChange={e=>{setDate(e.target.value);setError('')}}/></label>
    {blocked?<div className="error">该日不开放排课，节假日和休息日保留空白。</div>:<div className="softtext">{dy&&'周'+WEEK[dow(date)]+' · '+(dy.holiday||dayTypeNames[dy.kind])}{free!==null?' · 可用 '+free+' 分钟':dy?.kind==='study'?' · 调整后共 '+hr(dy.mins-(exists?t.mins:0)+(+mins||0)):''}</div>}
    {next&&<Btn icon={CalendarClock} className="soft fit" onClick={()=>{setDate(next.dest);setError('')}}>选机动日 · {shortDate(next.dest)}</Btn>}
    <label>完成标准与备注<textarea rows={4} value={detail} maxLength={1000} onChange={e=>editDetail(e.target.value)} placeholder="做到什么程度就可以打勾？"/></label>
    {t?.edited&&!t?.custom&&!!plan.base[t.id]&&!t.done&&<button type="button" className="textbtn" onClick={()=>{commit({['task:'+t.id]:null,['skip:'+t.id]:null},'已恢复默认安排');close()}}><RotateCcw size={16}/>恢复默认任务及日期</button>}
    {error&&<div role="alert" className="error">{error}</div>}
   </form>
 </Sheet>
}
export function Adjust({d}){
 const {plan,data,commit,open,close,today}=useApp();
 const dy=plan.calendar[d],orig=data['mood:'+d]||'normal';
 const [choice,pick]=useState(orig),[reschedule,toggle]=useState(false);
 const all=[...dy.tasks,...dy.paused],todo=all.filter(x=>!x.done),checked=all.filter(x=>x.done);
 const keep=choice!=='light'||checked.length?null:todo.find(t=>t.mins<=35&&!t.moved)||todo.find(t=>t.mins<=45);
 const held=choice==='normal'?[]:todo.filter(t=>t!==keep);
 const nextAfter=today>d&&today<=plan.c.end?shift(today,-1):d;
 const buf=bufferPlan(held,plan,d,nextAfter);
 const choices=[
  ['normal',SunMedium,dy.base==='buffer'?'恢复机动日':'按原计划','保留当前任务与之前手动设置的日期。'],
  ['light',Leaf,'今天少学一点',checked.length?'已有完成记录，余下任务先放下。':todo.find(t=>t.mins<=45)?'只留一项不超过 45 分钟的任务。':'没有短任务，今天不额外安排。'],
  ['rest',Coffee,'今天休息','保留已完成记录，未做的留在原日，随时恢复。']
 ];
 const submit=()=>{
   const patch={['mood:'+d]:choice==='normal'?null:choice};
   if(reschedule&&choice!=='normal')Object.assign(patch,buf.patch);
   commit(patch,choice==='normal'?'已恢复原日安排':choice==='light'?'已减少任务':'休息安排已保存');
   close();
 };
 return <Sheet title={shortDate(d)+' · 调整节奏'} close={close} foot={<Btn className="primary grow" onClick={submit}>保存安排</Btn>}>
  <div className="choices">{choices.map(([key,Icon,name,detail])=><button className={choice===key?'picked':''} key={key} onClick={()=>{pick(key);toggle(false)}}><Icon size={22}/><span><strong>{name}</strong><small>{detail}</small></span>{choice===key&&<CheckCircle2 size={20}/>}</button>)}</div>
  {choice!=='normal'&&keep&&<p className="helptext">只留「{keep.title}」 · {keep.mins} 分钟。</p>}
  {choice!=='normal'&&held.length>0&&<div className="reassign">
    <label className="checklabel"><input type="checkbox" checked={reschedule} onChange={e=>toggle(e.target.checked)}/>把能放下的任务分到后续机动日</label>
    <p>每个周六合计不超过 120 分钟，向后最多找 4 周。没放下的留在原日，不挤占假期。</p>
    {reschedule&&<>{buf.slots.map(({item,dest})=><div className="moveitem" key={item.id}><b>{shortDate(dest)}</b><span>{item.title}</span><small>{item.mins} 分</small></div>)}
    {buf.left.length>0&&<p>另有 {buf.left.length} 项保留在原日，可单独调整。</p>}</>}
  </div>}
  {choice==='normal'&&todo.length>0&&<div className="helptext">原日待完成 {todo.length} 项，预计 {hr(sum(todo))}。想只改一项，点任务右侧的「···」。</div>}
 </Sheet>
}
export function Hold({d}){
 const {open,close,commit,plan}=useApp();const dy=plan.calendar[d];
 return <Sheet title={shortDate(d)+' · 暂时放下的任务'} close={close}>
   <p className="helptext">这些任务不计入当前进度。可以点单项另选日期，或到「调整」恢复当天的节奏。已改期的任务保留新日期。</p>
   {dy.paused.length>0&&<><h3>已暂停</h3>{dy.paused.map(t=><button className="detailRow" key={t.id} onClick={()=>open('editTask',{t})}><span>{t.title}</span><b>{t.mins} 分</b><ChevronRight size={16}/></button>)}</>}
   {dy.skipped.length>0&&<><h3>已收起</h3>{dy.skipped.map(t=><div className="detailRow" key={t.id}><span>{t.title}</span><Btn className="soft" icon={RotateCcw} onClick={()=>{commit({['skip:'+t.id]:null},'已取消收起');close()}}>恢复</Btn></div>)}</>}
 </Sheet>
}
export function TextEditor({d,m,reflection}){
 const {data,commit,close}=useApp(),key=reflection?'memo:m'+m:'note:'+d;
 const [v,edit]=useState(data[key]||'');
 const hint=reflection?'哪几章可以合书讲清？\n本月失分最多的是哪一类？\n下个月准备少做什么、多练什么？':'今天做到哪一页？\n哪道题值得再做？\n下次从哪里开始？';
 return <Sheet title={reflection?m+' 月复盘':shortDate(d)+' · 随手记'} close={close} foot={<Btn className="primary grow" onClick={()=>{commit({[key]:v.trim()||null},'已保存');close()}}>保存</Btn>}>
  <textarea className="writing" aria-label="笔记" maxLength={1800} rows={9} placeholder={hint} value={v} onChange={e=>edit(e.target.value)}/><p className="softtext">{v.length} / 1800</p>
 </Sheet>
}
export function BookInfo({id,back}){
 const {close,open,commit,data}=useApp();const b=books[id],k='book:'+id,ready=data[k];
 if(!b)return null;
 return <Sheet title="用书指南" close={close} foot={<>{back&&<Btn className="outlined" onClick={()=>open('task',{t:back})}>回任务</Btn>}<Btn className="primary grow" icon={ready?Check:Plus} onClick={()=>{commit({[k]:!ready},ready?'已取消备齐标记':'已备齐这本书');close()}}>{ready?'已备齐 · 点此取消':'标记为已备齐'}</Btn></>}>
   <div className="booklink sheetbook"><BookCover id={id}/><div className="bookinfo"><h3>{b.name}</h3><span>{b.author}</span><span>{b.pub}</span></div></div>
   <div className="detailcopy"><h3>{b.when}</h3><p>{b.use}</p><h3>做到这一步就过关</h3><p>{b.pass}</p></div>
   {b.course&&<div className="coursecard"><Ext href={courseUrl(b.course)}><PlayCircle size={18}/>{courses[b.course][0]}</Ext><p>{courses[b.course][2]}</p></div>}
   {b.url&&<Ext href={b.url}>查看图书介绍</Ext>}
 </Sheet>
}

export function Saturday({d}){
 const {plan,commit,close}=useApp();
 const options=saturdayChoices(plan,d),[id,pick]=useState('');
 const item=options.find(t=>t.id===id);
 const room=120-plan.calendar[d].mins;
 function add(){
   if(!item||plan.calendar[d].kind!=='buffer'||room<item.mins)return;
   if(commit({['task:'+id]:frozen(item,d)},'已安排到 '+shortDate(d)))close();
 }
 return <Sheet title="从本周挑一件" close={close} foot={<>
   <Btn className="outlined" onClick={close}>先休息</Btn>
   <Btn className="primary grow" disabled={!item} onClick={add}>移到 {shortDate(d)}</Btn>
 </>}>
  <p className="helptext">这个周六还可安排 {room} 分钟。只列出周一至周五能放得下的事，没选的继续留在原日。</p>
  {options.length?<div className="choices saturdayoptions">{options.map(t=><button key={t.id} className={t.id===id?'picked':''} aria-pressed={id===t.id} onClick={()=>pick(id===t.id?'':t.id)}>
     <span><strong>{t.title}</strong><small>{shortDate(t.date)} · {subjectNames[t.subject]} · {t.mins} 分钟</small></span>
     {t.id===id?<CheckCircle2 size={20}/>:<Plus size={19}/>}
   </button>)}</div>:<Message icon={Coffee}>本周没有适合挪过来的任务。留给自己吧。</Message>}
 </Sheet>
}

