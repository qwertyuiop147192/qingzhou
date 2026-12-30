import React,{useState} from 'react';
import {Target,ChevronRight,ChevronDown,ChevronLeft,Plus,Check,Clock3,CalendarCheck2,Bookmark,BookOpen,BookOpenCheck,BookMarked,NotebookPen,ClipboardList,Link2,GraduationCap,Globe,Info,PlayCircle,ChartNoAxesCombined,SlidersHorizontal,ExternalLink,PenLine,LibraryBig,Map,CalendarDays,Flag,School,NotebookTabs,ChartLine,Medal,Compass,FlaskConical,ScrollText,Brain,Layers3,SquareCheckBig} from 'lucide-react';
import {useApp,TitleRow,Btn,IconBtn,GoalLine,Ext,Chip,Bar,Label,CheckBox,MonthSwitcher,Message} from './common.jsx';
import {target,month,shortDate,dayNo,dates,monthDates,monthsArray,hr,start} from './engine.js';
import {tracks,monthMins,months,listBooks,books,courses,courseUrl,notices,subjectNames,subjectColor,sourcesText} from './content.js';
import {topics} from './topics.js';
import {set} from './store.js';

function Annual({m}){
 const {plan,setMonth,c}=useApp();
 const completed=plan.stats.reduce((n,s)=>n+s.done,0),total=plan.stats.reduce((n,s)=>n+s.total,0);
 return <section className="panel annual">
  <div className="between"><h2>全年路线</h2><span className="softtext">{completed} / {total} 项</span></div>
  <Bar v={completed} max={total}/>
  <div className="routelist">
   {plan.stats.map(s=>{
    const n=s.m,gs=s.goals.length,hit=s.goals.filter(g=>g.done).length;
    return <button key={n} className={n===m?'picked':''} onClick={()=>{setMonth(n);window.scrollTo({top:0})}}>
     <span className="routeindex">{n} 月</span><span className="routetitle">{months[n][1]}</span><span className="tinycount">{hit===gs?<Check size={18}/>:hit+' / '+gs}</span></button>
   })}
  </div>
 </section>
}
const types={main:'350',en:'英语一',pol:'政治',total:'总分',test:'自测'};
export function ResultCard({record:r}){
 const {open}=useApp();
 return <button className="resultrow" onClick={()=>r.auto?open('round',{record:r}):open('score',{mark:r})}>
   <span className="scoredate">{month(r.date)}/{dayNo(r.date)}</span><span className="resultinfo"><strong>{r.title}</strong><span>{types[r.subject]}{r.comment?' · '+r.comment:''}</span></span>
   <span className="scoreNumber">{r.score}<small> / {r.max}</small></span><ChevronRight size={16}/>
 </button>
}
export function ScorePanel({m}){
 const {plan,c,open}=useApp();const goal=target(c,m)||target(c,12);
 const marks=plan.marks.filter(s=>month(s.date)===m);
 const readings=marks.filter(r=>r.key.startsWith('mark:reading-')&&r.subject==='test'&&r.max===5);
 const hits=readings.reduce((a,x)=>a+x.score,0), num=readings.length*5;
 const list=[['en','英语一',100],['pol','政治',100],['main','专业课',300]];
 return <section id="scores" className="panel scores">
    <div className="between"><h2>成绩记录</h2><Btn icon={Plus} className="soft" onClick={()=>open('score')}>记成绩</Btn></div>
    <button className="targetcard" onClick={()=>open('settings')}>
      <div className="targetbig"><div className="row"><Target size={17}/>{m<9?'最终训练目标':m===12?'末轮目标':m+' 月模考目标'}</div><span><b>{goal.total}</b> / 500</span></div>
      <div className="targetsmall">{list.map(([k,name,max])=><span key={k}><i>{name}</i><b>{goal[k]}</b></span>)}</div>
    </button>
    <p className="helptext">{m<9?'从每日阅读任务中记下答对几题，本月会自动合计。9 月开始按整卷比较。':'从每张模考试卷的任务里记分，同一轮的三科录齐后自动合计。'}训练目标仅供复盘，不能当作录取线。</p>
    {num>0&&<div className="readingSum"><div className="between"><span>英语阅读 · {readings.length} 篇</span><b>答对 {hits} / {num} 题</b></div><Bar v={hits} max={num} small/></div>}
    {marks.length>0?<div className="resultlist">{marks.slice(0,4).map(r=><ResultCard key={r.key} record={r}/>)}</div>:<div className="noscores"><ChartLine size={23}/><span>本月还没有实测分数</span></div>}
    {plan.marks.length>0&&<button className="detailRow" onClick={()=>open('history')}><ChartNoAxesCombined size={18}/>全部成绩与变化趋势<span className="push">{plan.marks.length} 条</span><ChevronRight size={16}/></button>}
 </section>
}
export function Goals(){
 const {selected,plan,c,open,setMonth,changeTab}=useApp(),m=month(selected);
 const stat=plan.stats[m-1],n=stat.goals.filter(g=>g.done).length;
 return <main className="mainwrap">
   <TitleRow title="月度目标" sub={c.school.name+' · 105600 中药'}><Btn className="outlined" icon={ChartLine} onClick={()=>open('score')}>记成绩</Btn></TitleRow>
   <div className="goalMonths">{monthsArray.map(n=><button key={n} className={n===m?'sel':''} onClick={()=>setMonth(n)}>{n} 月</button>)}</div>
   <div className="cols goalColumns">
    <div className="col">
      <section className="panel phase">
        <div className="eyebrow"><span className="pill">{m} 月 · {months[m][0]}</span><span>{m===7&&c.campus?'7 月 12 日起 ':''}{hr(c.minutes||monthMins[m])} / 常规学习日</span></div>
        <h2>{months[m][1]}</h2><p>{c.campus&&m===7?'前 11 天的学习日只复习 90 分钟。':''}{months[m][2]}</p>
        <button className="handheld scoreJump" onClick={()=>document.getElementById('scores')?.scrollIntoView({block:'start'})}><Target size={16}/>{m<9?'最终训练目标':'本月训练目标'} {(target(c,m)||c).total} 分<span>看成绩</span><ChevronRight size={15}/></button>
        <div className="progressline"><span>清单进度</span><Bar v={stat.done} max={stat.total}/><b>{stat.done} / {stat.total}</b></div>
        <div className="recordgrid">
          <div><span>{stat.active}<small> / {stat.days}</small></span><small>已完成学习日</small></div>
          <div><span>{+(stat.minutes/60).toFixed(1)}<small> 小时</small></span><small>已勾选任务时长</small></div>
          <div><span>{stat.rest}<small> 天</small></span><small>完整休息</small></div>
        </div>
      </section>
      <section className="panel goalPanel">
       <div className="between"><div className="inline"><h2>本月验收</h2><span className="countlabel">{n} / {stat.goals.length}</span></div><Btn className="soft" icon={Plus} onClick={()=>open('goalEdit',{m})}>加目标</Btn></div>
       <p className="helptext">达到标准再勾选。点文字可以改成更适合你的标准。</p>
       <div className="goalList">{stat.goals.map(g=><GoalLine key={g.id} goal={g}/>)}</div>
      </section>
      <section className="panel modules">
        <div className="between"><h2>本月专业课范围</h2><button className="textbtn" onClick={()=>changeTab('books')}>书房<ChevronRight size={16}/></button></div>
        {c.school.ids.map(id=><button key={id} onClick={()=>open('book',{id})} className="subjectblock"><div className="between"><strong>{books[id].name}</strong><ChevronRight size={17}/></div><p>{topics(id,m).join('、')}</p></button>)}
      </section>
      <button className="panel reflection" onClick={()=>open('reflection',{m})}><NotebookPen size={22}/><span><b>{m} 月复盘</b><small>{plan.data?.['memo:m'+m]||'写下能独立完成的内容、薄弱点和下个月的调整。'}</small></span><PenLine size={18}/></button>
    </div>
    <aside className="col">
      <ScorePanel m={m}/>
      <Annual m={m}/>
    </aside>
   </div>
 </main>
}

export function BookCover({id,small=false}){
 const b=books[id];const Icon=b.area==='raw'?BookMarked:b.area==='form'?Layers3:b.area==='natural'?FlaskConical:b.area==='pharm'?Brain:b.area==='clinic'?ScrollText:id==='paper'?ClipboardList:id==='words'?Bookmark:BookOpen;
 const color=({natural:'forest',raw:'olive',form:'peach',pharm:'navy',clinic:'olive'})[b.area]||({words:'red',grammar:'navy',paper:'yellow',polbook:'plum',finalpol:'red'})[id];
 return <div className={'bookcover '+color+(small?' smaller':'')} aria-hidden="true"><span className="bookspine"/><div><Icon size={small?20:24} strokeWidth={1.6}/><span>{b.tag}</span></div><i/></div>
}
export function BookTile({id}){
 const {open,data,notify}=useApp();const b=books[id],key='book:'+id,ready=!!data[key];
 return <article className="booktile">
  <button className="booklink" onClick={()=>open('book',{id})}>
    <BookCover id={id}/>
    <div className="bookinfo"><h3>{b.name}</h3><span>{b.author}</span><span>{b.pub}</span></div>
    <ChevronRight size={18}/>
  </button>
  <div className="booktail between"><span>{b.when}</span><button className={'ready '+(ready?'isready':'')} aria-pressed={ready} onClick={()=>{set(key,!ready);notify(ready?'已取消准备标记':'已标记为备齐')}}>{ready?<Check size={16}/>:<Plus size={16}/>}{ready?'已备齐':'标记备齐'}</button></div>
 </article>
}
export function ReferenceLinks({school}){
 return <div className="sources">{school.refs.map(([txt,url])=><Ext key={txt} href={url}>{txt}</Ext>)}<Ext href={school.url}>查最新通知</Ext></div>
}
export function BooksView(){
 const {plan,c,open,data,booktab:tab,setBooktab:setTab}=useApp();
 const ids=listBooks(c.track,tab),cr=ids.map(id=>books[id].course).filter(Boolean);
 if(c.track==='cpu'&&tab==='main')cr.push('raw2');
 const mine=Object.entries(data).filter(([k])=>k.startsWith('link:'));
 return <main className="mainwrap">
   <TitleRow title="备考书房" sub="主书读透，网课只补不懂的地方。"><Btn icon={GraduationCap} className="outlined" onClick={()=>open('school')}>比较院校</Btn></TitleRow>
   <div className="cols bookColumns">
    <div className="col">
     <section className="panel shelf">
      <div className="switchtabs">{[['main','专业课 350'],['en','英语一'],['pol','政治']].map(([k,v])=><button key={k} className={tab===k?'active':''} onClick={()=>setTab(k)}>{v}</button>)}</div>
      <div className="between shelfhead"><h2>{tab==='main'?c.school.short+'主书单':tab==='en'?'英语一用书':'政治用书'}</h2><span>{ids.filter(id=>data['book:'+id]).length} / {ids.length} 已备齐</span></div>
      <p className="helptext">{tab==='main'?'参考 2027 招生资料。先借阅核对版本，点书名查看学习方法与验收标准。':tab==='en'?'保留 2024–2027 四套卷做秋季模拟。先独立完成一遍，订正时再对照解析。':'7 月启动。时政和冲刺卷按当季出版进度使用，前期无需囤书。'}</p>
      <div className="tilegroup">{ids.map(id=><BookTile id={id} key={id}/>)}</div>
     </section>
     <section className="panel classes">
      <h2>网课建议</h2>
      <p className="helptext">一节课只解决一个问题。先尝试，再看相关片段，最后合上讲义做两道题。课程随学期开放，若已结课，可按课程名和学校搜索新一期。</p>
      {[...new Set(cr)].map(id=><a className="classitem" key={id} href={courseUrl(id)} target="_blank" rel="noreferrer">
       <span className="classicon"><PlayCircle size={22}/></span><div><strong>{courses[id][0]}</strong><p>{courses[id][2]}</p></div><ExternalLink size={16}/>
      </a>)}
      {tab==='en'&&<><CourseSearch title="田静 · 考研英语一语法长难句" sub="1–3 月重点补主干、从句、非谓语。每听一节，拆三句没看过的真题。"/><CourseSearch title="唐迟 · 英语一阅读真题解析" sub="按年份和篇号找对应讲解。只听定位错、推理错的题，随后自己重讲一遍。"/></>}
      {tab==='pol'&&<><CourseSearch title="徐涛 · 考研政治强化班" sub="7–9 月配合知识点看马原等难点。按当届大纲和章节匹配，不要求买齐课程用书。"/><CourseSearch title="考研政治 · 当季时政与分析题" sub="11 月后找当年材料题讲评，先写自己的答案。选一个讲得懂的老师即可。"/></>}
     </section>
    </div>
    <aside className="col">
     <section className="panel schoolBox">
      <div className="between"><Label>当前主线</Label><button className="textbtn" onClick={()=>open('school')}>切换<ChevronDown size={16}/></button></div>
      <h2>{c.school.name}</h2><p>105600 中药 · {c.school.city}</p><div className="direction"><Compass size={17}/>{c.dir}</div>
      <div className="subjectrefs"><span>101 思想政治理论</span><span>201 英语（一）</span><span>350 中药专业基础综合</span></div>
      <p>{c.school.basis}</p><p className="softtext">{sourcesText}</p>
      <ReferenceLinks school={c.school}/>
     </section>
     <section className="panel resources">
      <div className="between"><h2>我的资料</h2><Btn icon={Plus} className="soft" onClick={()=>open('resource')}>加链接</Btn></div>
      {!mine.length&&<p className="helptext">把找到的课、题库或学校公告放在这里。链接需要联网打开。</p>}
      {mine.map(([k,l])=><div key={k} className="savedlink">
       <div><Ext href={l.url}>{l.title}</Ext>{l.note&&<p>{l.note}</p>}</div><IconBtn icon={PenLine} size={17} label={'编辑资料 '+l.title} onClick={()=>open('resource',{item:l,id:k})}/>
      </div>)}
     </section>
     <section className="panel deadlines"><h2>报考核对</h2><p>9 月起核对 2028 招生目录和自命题调整。网上报名、确认和准考证打印以当届公告为准。</p>
     <div className="sources"><Ext href={notices.grad}>中国研究生招生信息网</Ext><Ext href={notices.major}>硕士专业目录</Ext></div></section>
    </aside>
   </div>
 </main>
}
function CourseSearch({title,sub}){
 return <div className="classitem"><span className="classicon"><PlayCircle size={22}/></span><div><strong>{title}</strong><p>{sub}</p></div></div>
}
