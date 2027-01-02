import React,{useState} from 'react';
import {CalendarDays,SlidersHorizontal,ChevronDown,ChevronRight,ChevronLeft,Clock3,Coffee,Leaf,Sun,Sunset,CloudSun,CalendarRange,CalendarClock,ClipboardCheck,Plus,NotebookPen,Notebook,SquareCheckBig,RotateCcw,Settings2,PenLine,Flag,Route,CalendarHeart,CalendarCheck2,ExternalLink,BookOpen,CheckCircle2,PlayCircle,Target,ListChecks,MapPin,Focus,Moon,PanelTop,GraduationCap,ArchiveRestore} from 'lucide-react';
import {useApp,Btn,IconBtn,Bar,Week,TaskLine,GoalLine,MiniCalendar,TitleRow,Message,Ext} from './common.jsx';
import {Garden} from './Garden.jsx';
import {Adaptive} from './Adaptive.jsx';
import {TravelCard} from './Travel.jsx';
import {FitnessCard} from './Fitness.jsx';
import {Landscape} from './art.jsx';
import {dayTypeNames,dayIdea,WEEK,dow,month,shortDate,start,hr,isOff,canPlan,monthDates,shift,here,diff,saturdayChoices} from './engine.js';
import {notices,hols,months,tracks,monthMins} from './content.js';

function Hero(){
 const {selected:d,plan,c,open,today,selectDay}=useApp();
 const dy=plan.calendar[d],off=isOff(dy.kind),quiet=off||dy.kind==='buffer'&&!dy.n;
 const head=d===today?'今天':d===start&&today<start?'首日预览':d>today?'计划预览':'回顾';
 const info=dy.holiday||dy.campusBreak||dayTypeNames[dy.kind];
 const marker=off||dy.kind==='exam'||dy.kind==='before'||dy.kind==='after'||dy.kind==='buffer'||dy.kind==='light'?info:months[month(d)][0]+'阶段';
 return <><section className={'hero '+(quiet?'relax':'')}>
    <Landscape rest={quiet}/>
    <div className="heroText">
      <button className="schoolLink" onClick={()=>open('school')}><GraduationCap size={18}/>{c.school.name}<span className="schoolDot">·</span>中药专硕<ChevronDown size={15}/></button>
      <div className="mainDate"><h1>{shortDate(d)}</h1><span>周{WEEK[dow(d)]}</span></div>
      <div className="herosub">{d!==here(today)&&<button className="returnhome" onClick={()=>selectDay(here(today))}><RotateCcw size={13}/>{today<start?'回首日':'今天'}</button>}
      {d===here(today)&&<span>{head}</span>}<i/>{marker}{d>=start&&d<=c.end&&<><i/><span>第 {diff(d,start)+1} 天</span></>}</div>
    </div>
 </section><Garden day={dy} date={d===today?"今天":shortDate(d)}/></>;
}

export function DayTasks({d,home=false}){
 const {plan,c,open,today,goTo,selectDay,changeTab}=useApp();
 const dy=plan.calendar[d],n=dy.n,done=dy.checked;
 const off=isOff(dy.kind),complete=n>0&&n===done;
 const locked=off||['before','after','exam'].includes(dy.kind);
 const next=Object.values(plan.calendar).find(x=>x.date>d&&x.n&&x.checked<x.n);
 const emptyCopy={
    holiday:[dy.holiday+'，安心放假',dayIdea(d)],free:['给自己一天假',dayIdea(d)],rest:['周日，慢一点也好',dayIdea(d)],
    break:dy.campusBreak?[dy.campusBreak+' · 今天留空','示例休息日。请按自己的实际安排调整。']:['今天留给自己',dy.campusNote||dayIdea(d)],buffer:['这一天留给变化','没有落下的事，就好好休息。需要补学时，只挑一两件，合计最多 120 分钟。'],
    before:['1 月 15 日正式开始','这几天不用打卡。可以先看看第一天的任务，或到书房借齐主书。'],
    after:[c.exam?'这轮备考已经结束':'复习排期暂到 12 月 17 日',c.exam?'给自己几天时间休息。之前完成的记录都还在日历里。':'初试日期待当届公告确认。在设置填入正式首日后，考前安排会跟着调整。'],
    exam:['按准考证上的安排赴考','确认场次、考场与证件，提前出发。今天不安排补学。'],
    light:['今天已经减量','不额外安排新任务，留点时间给自己。'],
    study:['清单是空的','任务已移走或暂时收起。你也可以加一件自己的事。']
 }[dy.kind];
 const Icon=dy.kind==='buffer'?CalendarClock:dy.kind==='before'||dy.kind==='exam'?CalendarCheck2:off?Coffee:Sun;
 return <section className="panel taskcard">
   <div className="between sectionhead">
    <div className="inline"><h2>{off?'休息日':dy.kind==='buffer'?'机动安排':dy.kind==='light'?'轻量清单':d===today?'今日任务':'任务清单'}</h2>{n>0&&<span className="countlabel">{done} / {n}</span>}</div>
    <div className="row">
     {['study','buffer'].includes(dy.base)&&<Btn icon={SlidersHorizontal} className="quiet" onClick={()=>open('adjust',{d})}>{dy.kind==='free'||dy.kind==='light'?'恢复 / 调整':'调整'}</Btn>}
     {!locked&&dy.kind!=='light'&&<Btn className="primary addtask" icon={Plus} onClick={()=>open('editTask',{d})}>添加</Btn>}
    </div>
   </div>
   {n>0&&<>
    <div className="taskprogress">
     {!home&&<Bar v={done} max={n}/>}
     <span><Clock3 size={15}/>{complete?'已完成':done?'还需约':'预计'} {hr(complete?dy.mins:dy.mins-dy.doneMins)}</span>
    </div>
    {dy.kind==='light'&&<div className="inlinehint"><Leaf size={15}/>已减量，只留一件小事。</div>}
    <div className="taskList">{dy.tasks.map(t=><TaskLine key={t.id} task={t}/>)}</div>
    {complete&&<div className="win"><CheckCircle2 size={19}/>清单已完成，余下的时间归你。</div>}
   </>}
   {(!n||locked)&&<div className="emptyday">
      <div className="restIcon"><Icon size={31} strokeWidth={1.65}/></div>
      <h3>{emptyCopy[0]}</h3><p>{emptyCopy[1]}</p>
      {dy.holiday&&<small>全国放假日 · 不安排新课或补学</small>}
      {dy.kind==='after'&&!c.exam?<Btn className="soft" onClick={()=>open('settings')}>填写初试日期</Btn>:next&&<Btn className="soft" onClick={()=>goTo(next.date)}>{dy.kind==='before'?'查看首日':'下次学习'} · {shortDate(next.date)}</Btn>}
   </div>}
   {dy.campusNote&&dy.kind==='study'&&<button className="detailRow" onClick={()=>open('holidays')}><CalendarHeart size={17}/><span>{dy.campusNote}</span><ChevronRight size={16}/></button>}
   {dy.kind==='buffer'&&n>0&&<p className="micro">机动日已安排 {dy.mins} / 120 分钟，没有额外的新课。</p>}
   {dy.kind==='buffer'&&saturdayChoices(plan,d).length>0&&<button className="detailRow catchup" onClick={()=>open('saturday',{d})}><CalendarClock size={18}/><span>从本周挑一件补学</span><small>可选</small><ChevronRight size={16}/></button>}
   {dy.paused.length+dy.skipped.length>0&&<button className="detailRow" onClick={()=>open('hold',{d})}><ArchiveRestore size={17}/><span>{dy.paused.length+dy.skipped.length} 项已留在原日，可恢复或改期</span><ChevronRight size={17}/></button>}
   {dy.kind==='study'&&dy.mins>0&&dy.mins<.8*(c.minutes||monthMins[month(d)])&&d.slice(5)<'12-01'&&dy.tasks.some(x=>x.id.endsWith('-word'))&&!dy.paused.length&&!dy.skipped.length&&!dy.tasks.some(x=>x.custom||x.edited)&&<p className="micro">节后第一天已减量，按书签接着学。</p>}
 </section>
}
function Note({d}){
 const {data,open}=useApp();
 const note=data['note:'+d];
 return <button className="panel notecard" onClick={()=>open('note',{d})}><span className="noteicon"><NotebookPen size={20}/></span><span><strong>{d===dateLocal()?'今日笔记':'随手记'}</strong><span className="notecopy">{note||'记下错题、书签，或明天从哪一页开始。'}</span></span><PenLine size={17}/></button>
}
function dateLocal(){return new Date(Date.now()+8*3600e3).toISOString().slice(0,10)}
function MonthPreview(){
 const {plan,selected,changeTab}=useApp();const m=month(selected);
 const stat=plan.stats[m-1],n=stat.goals.filter(g=>g.done).length;
 return <section className="panel previewGoals">
  <div className="between"><h2>{m} 月目标</h2><button className="textbtn" onClick={()=>changeTab('goals')}>全部 {n}/{stat.goals.length}<ChevronRight size={16}/></button></div>
  <p className="phaseDesc">{months[m][1]}</p>
  <Bar max={stat.goals.length} v={n} small/>
  {stat.goals.slice(0,2).map(g=><GoalLine key={g.id} goal={g} compact/>)}
 </section>
}
export function Daily(){
 const {selected,open,today,plan,changeTab,selectDay,c}=useApp(),prev=shift(selected,-1),next=shift(selected,1);
 return <main className="mainwrap daily cols">
  <div className="col">
    <Adaptive/><Hero/>
    <Week date={selected}/>
    <DayTasks d={selected} home/>
    <div className="desktopDayNav between"><Btn icon={ChevronLeft} disabled={!plan.calendar[prev]} onClick={()=>selectDay(prev)}>前一天</Btn>
      <button className="textbtn" onClick={()=>selectDay(here(today))}>{today<start?'回到 1 月 15 日':'回到今天'}</button>
      <Btn disabled={!plan.calendar[next]} onClick={()=>selectDay(next)}>后一天<ChevronRight size={16}/></Btn></div>
    <FitnessCard/>
    <TravelCard/>
    <Note d={selected}/>
    <div className="handheld"><MonthPreview/></div>
  </div>
  <aside className="col deskaside">
   <MiniCalendar/>
   <MonthPreview/>
  </aside>
 </main>
}
export function CalendarView(){
 const {selected:d,plan,goTo,c,today,selectDay,open}=useApp();
 const dy=plan.calendar[d],m=month(d);
 const totals=plan.stats.reduce((a,v)=>[a[0]+v.days,a[1]+v.rest,a[2]+v.buffer],[0,0,0]);
 return <main className="mainwrap">
  <TitleRow title="学习日历" sub={'2027 年 1 月 15 日至 '+shortDate(c.end)+(c.exam?' · 已设初试首日':' · 暂定')}><Btn className="outlined" icon={CalendarDays} onClick={()=>selectDay(here(today))}>{today<start?'首日':'今天'}</Btn></TitleRow>
  <div className="cols calendarView">
    <div className="col">
      <MiniCalendar large/>
      <div className="mobileCalDay">
        <div className="between datedesc"><h2>{shortDate(d)} · 周{WEEK[dow(d)]}</h2><button className="textbtn" onClick={()=>goTo(d)}>查看日程<ChevronRight size={16}/></button></div>
        <DayTasks d={d}/>
        <Note d={d}/>
      </div>
      <section className="panel rhythm">
        <div className="between"><h2>这一年的节奏</h2><button className="textbtn" onClick={()=>open('holidays')}>放假安排<ChevronRight size={16}/></button></div>
        <div className="summaryLine">{['学习日','完整休息日','空闲机动日'].map((s,i)=><span key={s}><b>{totals[i]}</b>{s}</span>)}</div>
        <p>每周日休息，周六留空。1–11 月各有一个周五可以彻底放松。{c.campus?'已启用示例期末保护时段。':''}遇到学校的期末周、实验或实习，在当天点「调整」即可减量或休息。</p>
        <div className="miniLinks">{hols.filter(([,f])=>!f.startsWith('01')).map(([name,a,b])=><button key={name} onClick={()=>{selectDay('2027-'+a);window.scrollTo({top:0})}}>{name} <span>{Number(a.slice(0,2))}.{Number(a.slice(3))}{a!==b?'–'+Number(b.slice(3)):''}</span></button>)}</div>
      </section>
    </div>
    <aside className="col deskaside">
       <div className="between datedesc"><h2>{shortDate(d)} · 周{WEEK[dow(d)]}</h2><button className="textbtn" onClick={()=>goTo(d)}>查看日程<ChevronRight size={16}/></button></div>
       <DayTasks d={d}/><Note d={d}/>
    </aside>
  </div>
 </main>
}

