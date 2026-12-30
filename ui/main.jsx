import React,{useState,useMemo,useRef,useEffect,useLayoutEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {CalendarDays,BookOpen,ChartNoAxesCombined,CircleCheckBig,SlidersHorizontal,Settings,Settings2,ListChecks,Target,Check,Undo2,Compass,TriangleAlert,Cloud,CalendarCheck,GraduationCap,LibraryBig,NotebookTabs,LayoutList,Home} from 'lucide-react';
import {useJournal,save,set,getData,localFile} from './store.js';
import {dateToday,here,start,month,monthDates,schedule,frozen,shortDate,shift} from './engine.js';
import {Context,IconBtn,CloudStatus,Btn} from './common.jsx';
import {Mark} from './art.jsx';
import {GlassDock,Background} from './glass.jsx';
import {AssistantSheet,AssistantButton} from './Assistant.jsx';
import {TravelSheet} from './Travel.jsx';
import {FitnessSheet} from './Fitness.jsx';
import {android,toPhone,watchPhone} from './android.js';
import {Daily,CalendarView} from './day.jsx';
import {Goals,BooksView} from './views.jsx';
import {TaskInfo,EditTask,Hold,Adjust,Saturday,BookInfo,TextEditor} from './tasksheets.jsx';
import {GoalEditor,ScoreEditor,HistorySheet,RoundSummary,Resource} from './logs.jsx';
import {SettingsSheet,SchoolSheet,GuideSheet,BackupSheet,HolidaySheet} from './settings.jsx';

const sheets={assistant:AssistantSheet,fitness:FitnessSheet,travel:TravelSheet,task:TaskInfo,editTask:EditTask,adjust:Adjust,saturday:Saturday,hold:Hold,note:TextEditor,reflection:TextEditor,book:BookInfo,goalEdit:GoalEditor,score:ScoreEditor,round:RoundSummary,history:HistorySheet,resource:Resource,settings:SettingsSheet,school:SchoolSheet,guide:GuideSheet,backup:BackupSheet,holidays:HolidaySheet};
const tabs=[['daily','每日',CircleCheckBig],['calendar','日历',CalendarDays],['goals','目标',Target],['books','书房',BookOpen]];
const pages={daily:Daily,calendar:CalendarView,goals:Goals,books:BooksView};
function App(){
 const journal=useJournal(),data=journal.data;
 const plan=useMemo(()=>({...schedule(data),data}),[data]),c=plan.c;
 const [today,dayChanged]=useState(dateToday),[selected,selectDay]=useState(()=>here(today));
 const [tab,chooseTab]=useState('daily'),[booktab,setBooktab]=useState('main');
 const [panel,panelSet]=useState(null),[toast,toastSet]=useState(null);
 const timer=useRef(),modalId=useRef(0);
 function changeTab(n){chooseTab(n);window.scrollTo(0,0)}
 function goTo(d){selectDay(d);changeTab('daily')}
 function jump(){goTo(here(today))}
 function setMonth(m){
   const ds=monthDates[m];
   if(ds&&month(selected)!==m)selectDay(ds.find(d=>d===here(today))||ds.find(d=>plan.calendar[d].n)||ds[0]);
 }
 function open(kind,p={}){panelSet({kind,props:p,instance:++modalId.current})}
 function close(){panelSet(null)}
 function notify(text,undo=null){
   clearTimeout(timer.current);toastSet({text,undo});timer.current=setTimeout(()=>toastSet(null),undo?5500:2350);
 }
 function commit(patch,text){
   const before={};for(const k of Object.keys(patch))before[k]=getData()[k]??null;
   try{save(patch)}catch(e){notify(e.message);return false}
   notify(text,()=>{
     const current=getData();
     const safe=Object.keys(patch).every(k=>JSON.stringify(current[k]??null)===JSON.stringify(patch[k]));
     if(!safe){notify('记录已更新，请检查后手动调整');return}
     save(before);notify('已撤销');
   });
   return true;
 }
 function toggleTask(t){
   const key='done:'+t.id;
   if(getData()[key]){set(key,null);return}
   set(key,frozen(t));
 }
 function toggleGoal(g){set('hit:'+g.id,!getData()['hit:'+g.id])}
 useLayoutEffect(()=>{
   const theme=window.matchMedia('(prefers-color-scheme: dark)');
   function apply(){
     const dark=c.theme==='dark'||c.theme==='auto'&&theme.matches;
     document.documentElement.dataset.theme=dark?'dark':'light';
     document.documentElement.dataset.finish=c.finish;
     if(android)toPhone('theme',(dark?'dark':'light')+(c.finish==='plain'?'-plain':''));
     document.querySelector('meta[name="theme-color"]')?.setAttribute('content',c.finish==='plain'?(dark?'#102825':'#f5f8f7'):(dark?'#0a2538':'#e1f1f7'));
   }apply();theme.addEventListener?.('change',apply);return ()=>theme.removeEventListener?.('change',apply);
 },[c.theme,c.finish]);
 useEffect(()=>{
   function checkTime(){
     const now=dateToday();
     if(now!==today&&!panel){
       if(selected===here(today))selectDay(here(now));
       dayChanged(now);
     }
   }
   const tm=setInterval(checkTime,30000);
   document.addEventListener('visibilitychange',checkTime);
   return ()=>{clearInterval(tm);document.removeEventListener('visibilitychange',checkTime)};
 },[today,selected,panel]);
 useEffect(()=>{
   const touch=window.matchMedia('(max-width: 800px)');
   function responsive(){if(!touch.matches)window.scrollTo({top:0})}
   touch.addEventListener?.('change',responsive);
   return ()=>touch.removeEventListener?.('change',responsive);
 },[]);
 useEffect(()=>{
   if(!android)return;
   toPhone('backState',Boolean(panel)||tab!=='daily');
   const offBack=watchPhone('back',()=>{
     if(panel)close();
     else if(tab!=='daily')changeTab('daily');
     else toPhone('home');
   });
   return offBack;
 },[panel,tab]);
 useLayoutEffect(()=>watchPhone('file',text=>open('backup',{source:text})),[]);
 const Page=pages[tab],Modal=panel&&sheets[panel.kind];
 const ctx={journal,data,plan,c,today,selected,selectDay,setMonth,changeTab,goTo,open,close,tab,booktab,setBooktab,toggleTask,toggleGoal,notify,commit};
 return <Context.Provider value={ctx}>
  {c.finish!=='plain'&&<Background/>}
  <header className="topbar"><div className="mainwrap headerinner">
    <button className="brand" aria-label="轻舟，回到当天" onClick={jump}><Mark/><span>轻舟</span><span className="brandtitle">考研日程</span></button>
    <GlassDock items={tabs} value={tab} onSet={k=>k==='daily'&&tab==='daily'?jump():changeTab(k)} finish={c.finish}/>
    <div className="headerctl"><AssistantButton/><CloudStatus/><IconBtn icon={Settings} label="计划设置" className="setting" size={21} onClick={()=>open('settings')}/></div>
  </div></header>
  {!journal.io&&<div className="mainwrap storagewarn"><button onClick={()=>open('backup')}><TriangleAlert size={17}/>本机存储受限，请在关闭前导出进度</button></div>}
  <Page/>
  <footer className="appfooter mainwrap"><button onClick={()=>open('guide')}>使用指南</button><i/><button onClick={()=>open('backup')}>进度备份</button><i/><button onClick={()=>open('holidays')}>放假安排</button>{!localFile&&<><i/><a className="androidLink" href="/android.html">下载安卓 APK</a></>}</footer>
  {Modal&&<Modal key={panel.instance} {...panel.props} reflection={panel.kind==='reflection'}/>}
  {toast&&!Modal&&<div className="toast" role="status"><span>{toast.text}</span>{toast.undo&&<button onClick={toast.undo}><Undo2 size={16}/>撤销</button>}</div>}
 </Context.Provider>
}
class Guard extends React.Component{
 constructor(p){super(p);this.state={failed:false}}
 static getDerivedStateFromError(){return {failed:true}}
 render(){if(this.state.failed)return <div className="fallback"><Mark size={58}/><h1>轻舟</h1><p>页面没有完整载入，请重新打开。已保存的记录会保留。</p><Btn className="primary" onClick={()=>location.reload()}>重新载入</Btn></div>;return this.props.children}
}
createRoot(document.getElementById('app')).render(<Guard><App/></Guard>);
