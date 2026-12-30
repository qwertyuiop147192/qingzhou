import React,{useState,useRef} from 'react';
import {Plane,ChevronRight,ChevronDown,Check,Plus,Trash2,CalendarDays,MapPin,ArrowRight,LifeBuoy} from 'lucide-react';
import {Sheet,Bar,Ext,useApp,CloudStatus} from './common.jsx';
import {shift,diff} from './engine.js';
import {set,getData,save,uid} from './store.js';
import {key,visible,departure,progress,checked,links,days,expenses,defaultStart} from './travel.js';

const dateText=d=>Number(d.slice(5,7))+'月'+Number(d.slice(-2))+'日';
const when=(date,today)=>diff(date,today)>0?'还有 '+diff(date,today)+' 天':diff(date,today)>=-8?'行程第 '+(1-diff(date,today))+' 天':'行程已结束';
const cash=n=>'¥'+n.toLocaleString('zh-CN');
function Link({id}){const [text,url]=links[id];return <Ext href={url} className="tripLink">{text}</Ext>}
function Tile({children,title}){return <article className="tripTile"><h3>{title}</h3>{children}</article>}
export function TravelCard(){
 const {data,today,open}=useApp();
 if(!visible(data))return null;
 const {done,total,next}=progress(data),d=departure(data);
 return <button className="panel tripStart" onClick={()=>open('travel')} aria-label="旅行准备（示例）">
  <span className="tripIcon"><Plane size={22}/></span>
  <span className="tripMain"><span><strong>旅行准备（示例）</strong><small>{done}/{total}</small></span>
  <span>{dateText(d)}出发 · {when(d,today)}</span><Bar small v={done} max={total}/>
  <small>{next?'下一步　'+next:'准备齐了，出门前再看一眼航班'}</small></span>
  <ChevronRight size={18}/>
 </button>
}
function Prep({d,go}){
 const {data}=useApp();
 const {sections,done,total}=progress(data);
 const [todo,filter]=useState(false),[input,type]=useState(''),[error,err]=useState(''),[del,ask]=useState('');
 const [folded,fold]=useState({});
 const custom=useRef(null);
 function add(e){
  e.preventDefault();let text=input.trim();
  if(!text)return err('先写一件要准备的事。');
  if(/\d{7,}/.test(text))return err('清单只记事项，不要填证件号、银行卡号或手机号。');
  if(sections.some(g=>g[2].some(t=>t[1]===text)))return err('这件事已经在清单里了。');
  if(total>=130)return err('自定义事项已满。');
  set(key+'add:'+uid(),text);type('');err('');fold(f=>({...f,'自己添加':false}));
  requestAnimationFrame(()=>custom.current?.scrollIntoView({block:'nearest'}));
 }
 return <>
  <div className="tripLine"><b aria-live="polite">已准备 {done} / {total} 项</b><button onClick={()=>filter(!todo)} aria-pressed={todo} className="tripFilter">{todo?'显示全部':'只看未完成'}</button></div>
  <Bar v={done} max={total}/>
  {done===total&&<p className="tripTip">准备齐了。出发前再看一眼航班。</p>}
  {sections.map(([label,offset,tasks])=>{
    const list=tasks.filter(x=>!todo||!checked(data,x[0])),count=tasks.filter(t=>checked(data,t[0])).length;
    if(!list.length)return null;
    const isCustom=label==='自己添加';
    return <div key={label} className="tripGroup" ref={isCustom?custom:null}>
     <button className="tripGroupTitle" aria-expanded={!folded[label]} onClick={()=>fold(f=>({...f,[label]:!f[label]}))}>
     <span><b>{label}</b>{offset!==null&&<small>约 {dateText(shift(d,offset))}</small>}</span><span>{count}/{tasks.length}{folded[label]?<ChevronRight size={16}/>:<ChevronDown size={16}/>}</span></button>
     {!folded[label]&&list.map(([id,title,details,link])=>{
       const on=checked(data,id),rowkey=key+'check:'+id;
       function toggle(){const yes=checked(getData(),id);set(rowkey,yes?(id==='passport'?'0':null):'1')}
       return <div key={id} className={'tripItem'+(on?' isDone':'')}>
         <button className="tripToggle" role="checkbox" aria-checked={on} aria-label={title} onClick={toggle}><i>{on&&<Check size={15} strokeWidth={3}/>}</i><span>{title}</span></button>
         {isCustom&&<button aria-label={'删除'+title} className="tripRemove" onClick={()=>ask(id)}><Trash2 size={17}/></button>}
         {del===id&&<div className="tripAsk">删除这项？<button onClick={()=>ask('')}>保留</button><button onClick={()=>{save({[rowkey]:null,[key+'add:'+id.slice(6)]:null});ask('')}}>确认删除</button></div>}
         {!on&&details&&<p>{details}</p>}
         {!on&&link&&<div className="tripRes">{id==='card'?<button onClick={()=>go('支付')}>看办卡建议 <ArrowRight size={14}/></button>:<Link id={link}/>}</div>}
       </div>
     })}
    </div>
  })}
  <form className="tripForm" onSubmit={add}><input placeholder="添加要准备的东西" aria-label="添加旅行事项" maxLength={50} value={input} onChange={e=>{type(e.target.value);err('')}}/><button type="submit"><Plus size={18}/>添加</button></form>
  {error&&<small role="alert">{error}</small>}
  <p className="tripCaption">清单随轻舟进度保存。请勿填写卡号、密码、验证码或证件号码。</p>
 </>
}
function Payment(){
 return <>
  <Tile title="核对现有支付方式"><p>先查看实际发卡行的地区、支付渠道、费率和限额说明。准备备用方式，避免在公开清单中记录账号、密码或卡号。</p></Tile>
  <Tile title="跨境付款（如适用）"><p>以发卡行和收单机构的正式说明为准。核对币种、金额和手续费；不要依据示例办理金融业务。</p></Tile>
 </>
}
function Wallet(){
 const {data}=useApp();
 const [edit,change]=useState(null),[raw,type]=useState('');
 const budget=/^\d{1,6}$/.test(data[key+'budget']||'')?Number(data[key+'budget']):0;
 const value=([id,,base])=>/^\d{1,6}$/.test(data[key+'cost:'+id]||'')?Number(data[key+'cost:'+id]):base;
 const total=expenses.reduce((n,x)=>n+value(x),0);
 return <>
  <div className="tripWallet"><div><small>预计花费</small><b>{cash(total)}</b></div><div><small>{total<=budget?'剩余预算':'已超预算'}</small><b style={{color:total>budget?'var(--bad)':'var(--accent)'}}>{cash(Math.abs(budget-total))}</b></div></div>
  <label className="tripConvert">旅行总预算（元）<input aria-label="旅行总预算" type="number" inputMode="numeric" min="0" max="999999" defaultValue={budget} onBlur={e=>{if(/^\d{1,6}$/.test(e.target.value))set(key+'budget',String(+e.target.value))}}/></label>
  <Bar v={Math.min(Math.max(1,budget),total)} max={Math.max(1,budget)}/><p className="tripCaption">示例预算和费用默认为 0；请自行填写，并保留应急余量。</p>
  {expenses.map(x=>{const [id,name,base]=x;return <div key={id} className="tripExpense">
   {edit===id?<form onSubmit={e=>{e.preventDefault();if(/^\d{1,6}$/.test(raw)){set(key+'cost:'+id,String(+raw));change(null)}}}>
    <label>{name}（元）<input aria-label={name+'金额'} inputMode="numeric" maxLength={6} pattern="[0-9]{1,6}" required value={raw} onChange={e=>type(e.target.value)}/></label>
    <div className="tripAsk"><button type="button" onClick={()=>{set(key+'cost:'+id,null);change(null)}}>恢复 {base}</button><button type="button" onClick={()=>change(null)}>取消</button><button>保存金额</button></div>
   </form>:<button onClick={()=>{change(id);type(String(value(x)))}}>{name}<b>{cash(value(x))} <ChevronRight size={15}/></b></button>}
  </div>})}

 </>
}
function Route({d}){
 return <>
 <p className="tripCaption">演示九日路线，不代表实际目的地或预约；请按真实行程调整。</p>
 {days.map(([title,place,desc,id],i)=><div key={title} className="tripDay"><small>{dateText(shift(d,i))}</small><div><h3>{title}</h3><small><MapPin size={13}/>{place}</small><p>{desc}</p>{id&&<Link id={id}/>}</div></div>)}
 <Link id="guide"/>
 </>;
}
export function TravelSheet(){
 const {close,data,today}=useApp();
 const [tab,choose]=useState('准备'),[changed,editing]=useState(false);
 const d=departure(data),root=useRef(null),[candidate,select]=useState(d);
 function go(t){choose(t);root.current.closest('.sheetbody').scrollTop=0}
 return <Sheet title="旅行准备（示例）" close={close} wide>
  <div className="trip" ref={root}>
   <button className="tripDate" aria-expanded={changed} onClick={()=>{select(d);editing(!changed)}}><span><CalendarDays size={17}/> {d.slice(0,4)} 年 {dateText(d)} — {dateText(shift(d,8))}</span><span>{when(d,today)}<ChevronDown size={15}/></span></button>
   {changed&&<div className="tripPicker"><label>调整出发日<input type="date" min="2027-01-01" max="2027-12-23" value={candidate} onChange={e=>select(e.target.value)}/></label><p>只调整旅行日期和准备提示，保留已勾选事项。需自己复核旧订单、入境申报与考研冲突。</p>
   <div className="tripAsk"><button onClick={()=>select(defaultStart)}>示例日期</button><button disabled={!candidate||candidate<'2027-01-01'||candidate>'2027-12-23'} onClick={()=>{set(key+'start',candidate);editing(false)}}>保存日期</button></div></div>}
   <div className="tripNav" aria-label="旅行栏目">{['准备','支付','行程','预算'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>go(t)}>{t}</button>)}</div>
   {tab==='准备'?<Prep d={d} go={go}/>:tab==='支付'?<Payment/>:tab==='行程'?<Route d={d}/>:<Wallet/>}
   <div className="tripSafety"><h3><LifeBuoy size={17}/> 出行安全</h3><p>出发前核对当地官方求助方式和承运人规定，不在公共模板存放私人信息。</p><Link id="guide"/></div>
   <div className="tripLine"><small>与考研、健身分开记录</small><CloudStatus/></div>
  </div>
 </Sheet>
}
