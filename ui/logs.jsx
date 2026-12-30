import React,{useState} from 'react';
import {Trash2,Check,CircleCheck,Medal,NotebookPen,PenLine,BookOpen,ChevronRight,CalendarDays,CalendarRange,Download,ChartNoAxesCombined,Search,Plus,ChartLine,BarChart3,Info,History,RotateCcw} from 'lucide-react';
import {useApp,Btn,IconBtn,Sheet,Chip,Label,Message,Ext,Bar} from './common.jsx';
import {getData,uid,urlOK} from './store.js';
import {ResultCard} from './views.jsx';
import {shortDate,month,target,start,dateOf,here,yearEnd,dates,hr,linkedScoreKey} from './engine.js';
import {books,subjectNames,tracks} from './content.js';
export function GoalEditor({goal:g,m}){
 const {plan,c,data,commit,close}=useApp();
 const [value,edit]=useState(g?.title||'');
 const [error,setErr]=useState('');
 const submit=()=>{
   if(!value.trim())return setErr('请写下可检查的目标。');
   if(g){commit({[g.custom?'extra:'+g.id:'goal:'+g.id]:value.trim(),...(g.title!==value.trim()?{['hit:'+g.id]:null}:{})},'已更新目标');}
   else commit({['extra:'+m+'-'+uid()]:value.trim()},'已添加月目标');
   close();
 };
 return <Sheet title={g?'编辑目标':m+' 月 · 加目标'} close={close} foot={<>
  {g?.custom&&<Btn icon={Trash2} className="dangertext" onClick={()=>{commit({['extra:'+g.id]:null,['hit:'+g.id]:null},'已删除目标');close()}}>删除</Btn>}
  <Btn className="primary grow" onClick={submit}>保存目标</Btn>
 </>}>
   {g&&<Chip sub={g.subject}>{g.label}</Chip>}
   <label className="formlabel">本月完成标准<textarea rows={4} maxLength={230} value={value} onChange={e=>edit(e.target.value)} placeholder="例如，独立做完 4 篇阅读并标出每题的原文依据。"/></label>
   {g?.done&&<p className="helptext">如果改变标准，这条目标会重新变为待验收。</p>}
   {g&&!g.custom&&data['goal:'+g.id]&&<Btn icon={RotateCcw} className="quiet" onClick={()=>{commit({['goal:'+g.id]:null,['hit:'+g.id]:null},'已恢复建议标准');close()}}>恢复建议标准</Btn>}
   {error&&<p role="alert" className="error">{error}</p>}
 </Sheet>
}
const markNames={test:'小测 / 阅读',en:'英语一整卷',pol:'政治整卷',main:'350 整卷',total:'同轮总分'};
const maxima={test:20,en:100,main:300,pol:100,total:500};
export function ScoreEditor({mark,t}){
 const {c,today,selected,commit,close,open,changeTab,setMonth}=useApp();
 const linked=mark?.key||linkedScoreKey(t);
 const lockPaper=linked.startsWith('mark:mock-'),lockReading=linked.startsWith('mark:reading-');
 const isMock=lockPaper||t?.id?.endsWith('-mock')&&t.mins>=180;
 const locked=lockPaper||lockReading;
 const initial=mark?.subject||(isMock?t.subject:'test');
 const [subject,pick]=useState(initial),[date,setDate]=useState(mark?.date||t?.date||selected),[title,edit]=useState(mark?.title||t?.title?.slice(0,65)||''),[score,num]=useState(mark?.score??''),[max,changeMax]=useState(mark?.max??(t?.title?.includes('Text')?5:t?.title?.includes('半卷')?150:Number(t?.title?.match(/(\d+) (?:道|题)/)?.[1])||maxima[initial]));
 const [comment,note]=useState(mark?.comment||''),[error,fail]=useState('');
 const submit=e=>{
   e.preventDefault();
   if(!date||date<'2027-01-01'||date>yearEnd)return fail('请选 2027 年内的日期。');
   if(score===''||max===''||Number(max)<1||Number(max)>1000||Number(score)>Number(max)||Number(score)<0)return fail('分数应在 0 和满分之间。');
   if(lockReading&&(!Number.isInteger(+score)||+score>5))return fail('阅读请填写答对的题数，0 至 5 的整数。');
   const k=linked||'mark:'+uid();
   commit({[k]:{date,subject,score:+score,max:+max,title:title.trim()||markNames[subject],comment:comment.trim()}},'成绩已记在 '+shortDate(date));close();
 };
 return <Sheet title={mark?'编辑成绩':'记录成绩'} close={close} foot={<>
   {mark&&<Btn icon={Trash2} className="dangertext" onClick={()=>{commit({[mark.key]:null},'已删除记录');close()}}>删除</Btn>}
   <button className="btn primary grow" type="submit" form="scoreform">保存成绩</button>
 </>}>
  <form id="scoreform" className="formgrid" onSubmit={submit}>
   <div className="fieldpair">
    <label>测验类型<select disabled={locked} value={subject} onChange={e=>{pick(e.target.value);changeMax(maxima[e.target.value]);fail('')}}>{Object.entries(markNames).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label>
    <label>测验日期<input required type="date" min="2027-01-01" max="2027-12-31" value={date} onChange={e=>setDate(e.target.value)}/></label>
   </div>
   <label>名称<input type="text" placeholder={subject==='test'?'例如，第一篇阅读或章末测验':'例如，秋季第一轮模拟'} maxLength={65} value={title} onChange={e=>edit(e.target.value)}/></label>
   <div className="fieldpair">
    <label>得分 / 答对数<input required type="number" step="0.1" min={0} max={max||1000} inputMode="decimal" placeholder="0" value={score} onChange={e=>num(e.target.value)}/></label>
    <label>满分 / 总题数<input required type="number" step="0.1" min={1} max={1000} readOnly={subject!=='test'||lockReading} value={max} inputMode="decimal" onChange={e=>changeMax(e.target.value)}/></label>
   </div>
   {score!==''&&+max>=1&&<div className="scorepct">得分率 {Math.round(+score*1000/+max)/10}%{subject!=='test'&&month(date||selected)>=9?' · 当月训练目标 '+target(c,month(date||selected))[subject]+' 分':''}</div>}
   <label>下次怎么改<textarea rows={3} maxLength={280} placeholder="例如，定位对了，但漏读了否定词。" value={comment} onChange={e=>note(e.target.value)}/></label>
   {lockReading&&<p className="helptext">这篇阅读共 5 题。记下第一次答对的题数，同一篇只算一次，再次保存会更新原记录。</p>}
   {lockPaper&&<p className="helptext">本轮三科从各自的试卷任务录入后，自动计算总分，不用重复录入。</p>}
   {subject==='total'&&<p className="helptext">从计划内三张试卷分别记分后会自动相加。这里仅用于额外的模拟，按同一轮三科成绩填写。</p>}
   {error&&<p role="alert" className="error">{error}</p>}
  </form>
 </Sheet>
}
export function HistorySheet(){
 const {plan,c,close,open}=useApp();
 const [filter,change]=useState('all');
 const list=plan.marks.filter(v=>filter==='all'||v.subject===filter);
 const recent=list.slice(0,8).reverse();
 const comps=filter!=='all'&&recent.length>1;
 return <Sheet title="成绩与变化" close={close} foot={<Btn icon={Plus} className="primary grow" onClick={()=>open('score')}>记一次成绩</Btn>}>
  <div className="formgrid"><label>查看测验<select value={filter} onChange={e=>change(e.target.value)}><option value="all">全部类型</option>{Object.entries(markNames).map(([k,t])=><option key={k} value={k}>{t}</option>)}</select></label></div>
  {comps?<div className="chartarea">
    <p>最近 {recent.length} 次得分率</p><div className="chart">{recent.map(v=><div key={v.key}><strong>{Math.round(v.score/v.max*100)}%</strong><span style={{height:Math.max(2,v.score/v.max*93)+'px'}}></span><small>{month(v.date)}/{+v.date.slice(-2)}</small></div>)}</div>
  </div>:<p className="helptext">选择一个类型，录入至少两次成绩即可看趋势。</p>}
  {list.length?list.map(r=><ResultCard key={r.key} record={r}/>):<p>这个类型暂时没有记录。</p>}
 </Sheet>
}
export function Resource({item,id}){
 const {close,commit}=useApp();
 const [title,name]=useState(item?.title||''),[url,link]=useState(item?.url||''),[note,edit]=useState(item?.note||''),[error,fail]=useState('');
 function submit(e){
  e.preventDefault();
  if(!title.trim()||!urlOK(url.trim()))return fail('请填写名称，以及用 http 或 https 开头的完整网址。');
  commit({[id||'link:'+uid()]:{title:title.trim(),url:url.trim(),note:note.trim()}},'已收入我的资料');close();
 }
 return <Sheet title={id?'编辑资料':'添加网课或资料'} close={close} foot={<>{id&&<Btn icon={Trash2} className="dangertext" onClick={()=>{commit({[id]:null},'已移除链接');close()}}>删除</Btn>}<button type="submit" form="linkform" className="btn primary grow">保存链接</button></>}>
  <form className="formgrid" id="linkform" onSubmit={submit}>
   <label>名称<input value={title} required maxLength={80} onChange={e=>name(e.target.value)} placeholder="课程名或学校通知"/></label>
   <label>网址<input type="url" required inputMode="url" maxLength={700} value={url} placeholder="https://" onChange={e=>link(e.target.value)}/></label>
   <label>备注<textarea rows={3} placeholder="例如，看到第 3 节，下次看例题。" value={note} maxLength={220} onChange={e=>edit(e.target.value)}/></label>
   {error&&<div role="alert" className="error">{error}</div>}
  </form>
 </Sheet>
}

export function RoundSummary({record}){
 const {plan,c,open,close}=useApp();
 const r=plan.marks.find(x=>x.key===record.key);
 const ref=r&&target(c,Math.max(9,month(r.date)));
 return <Sheet title="同轮模拟总分" close={close}>
  {r?<><h2>{r.title}</h2>
    <div className="computedScore"><strong>{r.score} / 500</strong><span>{r.score>=ref.total?'达到阶段目标':'距阶段目标还差 '+Math.round((ref.total-r.score)*10)/10+' 分'}</span></div>
    {r.subs.map(s=><ResultCard key={s.key} record={s}/>)}
    <p className="helptext">该总分由同一学校、同一轮的三张试卷相加。点科目可订正，合计会一起更新。</p></>:<p>数据已更新，请重新查看本轮成绩。</p>}
 </Sheet>
}

