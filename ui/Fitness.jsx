import React,{useState} from 'react';
import {Dumbbell,ChevronRight,ChevronLeft,Check,CalendarDays,CalendarCheck} from 'lucide-react';
import {useApp,Sheet,Btn,IconBtn} from './common.jsx';
import {fitnessEnabled,fitChange,muscles,muscleGroups,workout,validFitDate,monthFitness} from './fitness.js';
import {start,yearEnd,shortDate,shift,dow,WEEK} from './engine.js';

const names=a=>a.map(k=>muscleGroups[k]).join('、');
export function FitnessCard(){
 const {data,selected,today,open}=useApp();
 if(!fitnessEnabled(data))return null;
 // While the study planner is previewing its first/last day, training can start today.
 const current=(today<start&&selected===start)||(today>yearEnd&&selected===yearEnd)?today:selected;
 const {done,active}=workout(data,current);
 const planned=active.filter(p=>!done.includes(p));
 const note=active.length?[done.length?'已练 '+names(done):'',planned.length?'计划 '+names(planned):''].filter(Boolean).join(' · '):'胸、背、肩、腿，按需记录';
 return <button type="button" className="panel fitCard" onClick={()=>open('fitness',{initial:current})}>
  <span className="fitIcon"><Dumbbell size={21}/></span>
  <span className="fitText"><strong>健身打卡</strong><small>{current===today?'今天 · ':''}{shortDate(current)}</small><span>{note}</span></span>
  {done.length>0&&<span className="fitDone"><Check size={15}/>{done.length}/{active.length}</span>}<ChevronRight size={17}/>
 </button>
}
const choices=[[null,'未选'],['plan','计划练'],['done','已练']];
export function FitnessSheet({initial}){
 const {data,close,today,commit}=useApp();
 const [d,go]=useState(initial);
 if(!fitnessEnabled(data))return <Sheet title="健身打卡已关闭" close={close}><p>记录仍然保留，可在计划设置重新开启。</p></Sheet>;
 const w=workout(data,d),stat=monthFitness(data,d),mo=Number(d.slice(5,7)),base=shift(d,-((dow(d)+6)%7));
 const navigate=v=>{if(validFitDate(v))go(v)};
 return <Sheet title="健身打卡" close={close}>
  <div className="fitHead between">
    <label className="fitDate"><CalendarDays size={17}/>{d.slice(0,4)} 年 {shortDate(d)}<input aria-label="训练日期" type="date" min="1900-01-01" max="9999-12-31" value={d} onChange={e=>navigate(e.target.value)}/></label>
    <button className="textbtn" onClick={()=>go(today)} aria-label="回到今天的训练">{d===today?'今天':'回今天'}</button>
  </div>
  <div className="fitWeek">
    <IconBtn icon={ChevronLeft} label="上周训练" size={17} onClick={()=>navigate(shift(d,-7))}/>
    {Array.from({length:7},(_,i)=>{
      const date=shift(base,i),ok=validFitDate(date),day=ok?workout(data,date):null;
      return ok?<button key={i} type="button" onClick={()=>go(date)} className={date===d?'picked':''} aria-label={shortDate(date)+'，已练 '+day.done.length+' 个部位'} aria-pressed={date===d}><span>{WEEK[dow(date)]}</span><b>{+date.slice(-2)}</b><i className={day.done.length?'did':day.active.length?'pending':''}/></button>:<span key={i}/>;
    })}
    <IconBtn icon={ChevronRight} label="下周训练" size={17} onClick={()=>navigate(shift(d,7))}/>
  </div>
  <div className="between fitIntro"><h3>{d===today?'今天练哪里':shortDate(d)+' · 周'+WEEK[dow(d)]}</h3><small aria-live="polite">{w.active.length?'已练 '+w.done.length+' / '+w.active.length+' 项':'休息时留空'}</small></div>
  <div className="fitRows">{muscles.map(part=>
    <div key={part} className="fitPart">
      <div className="fitLabel"><b>{muscleGroups[part]}</b>{part==='legs'&&<small>偶尔</small>}</div>
      <div className="fitOptions" role="group" aria-label={muscleGroups[part]+'部训练'}>{choices.map(([v,t])=>
        <button key={t} type="button" className={w.states[part]===v?'chosen '+(v||'empty'):''} aria-label={muscleGroups[part]+' · '+t} aria-pressed={w.states[part]===v} onClick={()=>{if(w.states[part]!==v)commit(fitChange(d,part,v),muscleGroups[part]+' · '+t)}}>
        {v==='done'&&w.states[part]===v&&<Check size={14} strokeWidth={3}/>}{t}</button>
      )}</div>
    </div>)}</div>
  <div className="fitTotals"><div className="between"><strong><CalendarCheck size={17}/>{mo} 月训练</strong><b>{stat.days} 天</b></div>
    <div>{muscles.map(k=><span key={k}>{muscleGroups[k]} <b>{stat.counts[k]}</b> 次</span>)}</div>
  </div>
  <p className="helptext fitHelp">点选即保存。只统计已练的部位，同一天计一次训练。与考研打卡分开，随时可以在设置中关闭。</p>
  <Btn className="primary fitClose" onClick={close}>完成</Btn>
 </Sheet>
}

