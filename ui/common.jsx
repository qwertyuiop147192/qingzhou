import React,{useContext,createContext,useEffect,useRef} from 'react';
import {X,Check,ChevronLeft,ChevronRight,ChevronDown,Clock3,CalendarDays,Cloud,CloudCheck,CloudOff,CloudUpload,CloudAlert,LoaderCircle,HardDrive,FileWarning,MoreHorizontal,PencilLine,Settings2,Plus,ExternalLink} from 'lucide-react';
import {month,monthsArray,dateOf,shortDate,baseDay,monthDates,canPlan,isOff,dayNo,dow,dateToday,start,yearEnd,here,shift,dayTypeNames,WEEK,hr} from './engine.js';
import {subjectNames,subjectColor,books} from './content.js';
import {android} from './android.js';
export const Context=createContext(null);
export const useApp=()=>useContext(Context);
export function Btn({className='',children,icon:Icon,...props}){return <button type="button" className={'btn '+className} {...props}>{Icon&&<Icon size={17}/>}{children}</button>}
export function IconBtn({icon:Icon,label,className='',size=20,...props}){return <button type="button" aria-label={label} title={label} className={'iconbtn '+className} {...props}><Icon size={size}/></button>}
export function Ext({href,children,className=''}){return <a href={href} target="_blank" rel="noopener noreferrer" className={'ext '+className}>{children}<ExternalLink size={14}/></a>}
export function Label({children}){return <div className="overline">{children}</div>}
export function Chip({sub,children}){return <span className={'chip '+(subjectColor[sub]||'plain')}>{children||subjectNames[sub]}</span>}
export function Bar({v,max,small=false}){return <div className={'bar '+(small?'sm':'')} aria-label={'已完成 '+v+' / '+max} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={max||1}><span style={{width:(max?Math.min(100,v/max*100):0)+'%'}}/></div>}
export function CheckBox({on,label,onClick,small=false}){
  return <button type="button" role="checkbox" aria-checked={!!on} aria-label={label} className={'checkfield '+(on?'on':'')+(small?' small':'')} onClick={onClick}><span><Check size={small?14:17} strokeWidth={3.1}/></span></button>
}
export function Sheet({title,tools,children,close,wide=false,foot=null}){
  const ref=useRef();
  useEffect(()=>{
    const dlg=ref.current;const prev=document.body.style.overflow;
    document.body.style.overflow='hidden';
    if(!dlg.open){if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','')}
    dlg.querySelector('.sheetclose')?.focus({preventScroll:true});
    return ()=>{document.body.style.overflow=prev;if(dlg.open&&dlg.close)dlg.close()};
  },[]);
  return <dialog className={'sheet '+(title==='个人助理'?'chatPage ':'')+(wide?'wide':'')} ref={ref} aria-labelledby="sheetTitle" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="sheetinner"><header className="between sheethead"><h2 id="sheetTitle">{title}</h2>{tools}<IconBtn label="关闭" icon={X} className="sheetclose" onClick={close}/></header>
    <div className="sheetbody">{children}</div>{foot&&<footer className="sheetfoot">{foot}</footer>}</div>
  </dialog>
}
export function CloudStatus({long=false}){
  const {journal:j,open}=useApp();
  const states={
    synced:[CloudCheck,'已同步','同一账号的学习、健身和旅行记录已同步。'],
    sync:[LoaderCircle,'同步中','正在核对这个账号的学习、健身和旅行记录。'],
    local:android?[Cloud,'连接云端','以前的记录已留在本机。连接后，手机和平板可以接着上次的进度学习。']:[HardDrive,'本机保存','离线文件只保存在当前浏览器。换设备前请导出备份。'],
    paused:[HardDrive,'已暂停','进度会留在本机。恢复后会自动合并暂停期间的记录。'],
    storage:[FileWarning,'存储受限','请先导出数据并检查可用空间。'],
    mismatch:[CloudAlert,'账号不符','当前账号与首次同步时的账号不同，已暂停上传。请退出并重新登录原账号。'],
    offline:[CloudOff,'离线保存',android?'断网期间照常打卡。联网后自动重试，若系统限制后台活动，打开轻舟即可继续。':'进度已留在本机，联网并打开页面后会补传。'],
    retry:[CloudAlert,'等待同步','进度保留在本机。联网后重试，若登录已过期请刷新后登录。'],
    pending:[CloudUpload,'待同步','正在准备上传本机的变化。'],
    guest:[HardDrive,'本机保存','当前未取得登录身份，进度只在当前浏览器。'],
    signin:[CloudAlert,'重新登录','登录状态变化，自动同步已暂停。导出本机数据后刷新登录。'],
  };
  const [Icon,word,info]=!j.io?[FileWarning,'存储受限',android?'设备存储空间受限，请先导出备份再关闭。':'浏览器阻止了本机存储或空间不足。请导出备份后再关闭。']:(states[j.mode]||states.local);
  if(long)return <div className="cloudinfo"><Icon size={22}/><div><strong>{word}{j.pending>0?' · '+j.pending+' 条待同步':''}</strong><p>{j.errorInfo||info}{j.lastSync?' 最近同步 '+new Date(j.lastSync).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})+'。':''}</p></div></div>;
  return <button type="button" onClick={()=>open('backup')} aria-label={'保存与同步，'+word} className={'cloud '+(!j.io||['retry','signin','mismatch','storage'].includes(j.mode)?'warn':'')}><Icon size={17} className={j.mode==='sync'?'spin':''}/><span>{word}</span></button>
}
export function MonthSwitcher({m,mini=false,onChange}){
  const {setMonth}=useApp();const move=n=>(onChange||setMonth)(n);
  return <div className={'switchmonth between '+(mini?'mini':'')}>
    <label className="monthselect"><span>2027 年 {m} 月</span><ChevronDown size={16}/><select aria-label="选择月份" value={m} onChange={e=>move(Number(e.target.value))}>{monthsArray.map(n=><option key={n} value={n}>{n} 月</option>)}</select></label>
    <div className="row compact"><IconBtn label="上个月" icon={ChevronLeft} disabled={m===1} onClick={()=>move(m-1)}/><IconBtn label="下个月" icon={ChevronRight} disabled={m===12} onClick={()=>move(m+1)}/></div>
  </div>
}
export function DayCell({date:d,big=false,selected,onPick,week=false}){
 const {plan,today}=useApp();
 const dy=plan.calendar[d];if(!dy)return <span className="blank"/>;
 const disabled=['before','after'].includes(dy.kind);
 const shortTag=dy.holiday||dy.campusBreak||(dy.kind==='study'?dy.checked===dy.n&&dy.n?'完成':dy.checked?dy.checked+'/'+dy.n:dy.n+' 项':dy.kind==='break'?'放松':dy.kind==='buffer'?(dy.n?dy.n+' 项':'机动'):dy.kind==='rest'||dy.kind==='free'?'休息':dy.kind==='light'?'轻量':dy.kind==='exam'?'初试':'');
 const done=dy.n>0&&dy.checked===dy.n;
 const cls=['day',dy.kind,selected===d?'selected':'',big?'big':'',today===d?'today':'',done?'finished':'',dy.checked>0?'started':'',disabled?'beyond':''].join(' ');
 return <button className={cls} aria-label={shortDate(d)+' 周'+WEEK[dow(d)]+' '+(dy.holiday||dy.campusBreak||dayTypeNames[dy.kind])+(dy.n?' 已完成'+dy.checked+'/'+dy.n:'')} aria-pressed={selected===d} onClick={()=>onPick(d)}>
   {week&&<span className="wlabel">{today===d?'今':WEEK[dow(d)]}</span>}
   <span className="digit">{dayNo(d)}</span>
   {big?<span className="tagday">{shortTag||' '}</span>:<span className="indicate">{done?<Check size={11} strokeWidth={3}/>:null}</span>}
 </button>
}
export function MiniCalendar({large=false,choose,date,m:showM}){
 const {selected,selectDay,setMonth,changeTab,plan}=useApp(),sel=date||selected,m=showM||month(sel);
 const offset=(dow(dateOf(m))+6)%7;
 return <section className={'panel cal '+(large?'large':'miniCal')}>
    <MonthSwitcher m={m} mini={!large} onChange={setMonth}/>
    <div className="gridweek">{'一二三四五六日'.split('').map(day=><span key={day}>{day}</span>)}</div>
    <div className="gridmonth">{Array.from({length:offset},(_,i)=><span key={i}/>)}{monthDates[m].map(d=><DayCell key={d} big={large} date={d} selected={sel} onPick={choose||selectDay}/>)}</div>
    <div className="legend"><span className="work">学习</span><span className="standby">机动</span><span className="off">休息</span><span className="complete">完成</span></div>
    {large&&<div className="monthstats">{['学习','机动','休息'].map((v,i)=><div key={v}><strong>{plan.stats[m-1][['days','buffer','rest'][i]]}</strong><small>天{v}</small></div>)}</div>}
 </section>
}
export function Week({date}){
 const {selectDay,changeTab}=useApp();
 const monday=shift(date,-(dow(date)+6)%7);
 return <div className="weekrow">
    <IconBtn label="上一周" icon={ChevronLeft} disabled={shift(date,-7)<'2027-01-01'} onClick={()=>selectDay(shift(date,-7))}/>
    <div className="weekdays">{Array.from({length:7},(_,i)=><DayCell key={i} date={shift(monday,i)} selected={date} onPick={selectDay} week/>)}</div>
    <IconBtn label="下一周" icon={ChevronRight} disabled={shift(date,7)>yearEnd} onClick={()=>selectDay(shift(date,7))}/>
 </div>
}
export function TitleRow({title,sub,children}){
 return <div className="pagetitle between"><div><h1>{title}</h1>{sub&&<p>{sub}</p>}</div>{children}</div>
}
export function Message({icon:Icon,children,kind=''}){return <div className={'message '+kind}>{Icon&&<Icon size={19}/>}<div>{children}</div></div>}
export function TaskLine({task:t}){
 const {toggleTask,open,c}=useApp();
 return <div className={'taskrow '+(t.done?'done':'')}>
   <CheckBox label={t.title} on={t.done} onClick={()=>toggleTask(t)}/>
   <button className="taskbody" onClick={()=>open('task',{t})} aria-label={'查看任务 '+t.title}>
     <strong className="tasktitle">{t.title}</strong>
     <span className="taskmeta">
       <Chip sub={t.subject}>{t.book&&t.subject==='main'?books[t.book]?.name||'中药 350':subjectNames[t.subject]}</Chip>
       <span className="time"><Clock3 size={14}/>{t.mins} 分钟</span>
       {t.moved&&<span className="from">{month(t.origin)}/{dayNo(t.origin)} 移入</span>}
       {t.track&&t.track!==c.track&&<span>{t.track==='cpu'?'中国药大':t.track==='nj'?'南中医':'上中医'}</span>}
     </span>
   </button>
   <IconBtn icon={MoreHorizontal} label={'调整任务 '+t.title} className="more" onClick={()=>open('editTask',{t})}/>
 </div>
}
export function GoalLine({goal:g,compact=false}){
 const {toggleGoal,open}=useApp();
 return <div className={'goalrow '+(g.done?'done':'')+(compact?' small':'')}>
  <CheckBox small={compact} label={g.label+' '+g.title} on={g.done} onClick={()=>toggleGoal(g)}/>
  <button className="goaltext" onClick={()=>open('goalEdit',{goal:g})}><span className={'goalname '+subjectColor[g.subject]}>{g.label}</span><span className="goalcopy">{g.title}</span></button>
  {!compact&&<IconBtn icon={PencilLine} size={17} label="编辑目标" onClick={()=>open('goalEdit',{goal:g})}/>}
 </div>
}
