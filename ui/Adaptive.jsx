import React,{useState} from 'react'
import {useApp} from './common.jsx'
import {shift} from './engine.js'
import {tiers,phases,weeks,mode,summary,diagnosis,advice} from './adaptive.js'
const names=['英语一','350 专业课','政治','复试']
const date=s=>s.slice(5).replace('-','/')
function Field({id,label,max,whole=false,record}){
 const {data,commit,notify}=useApp(),key=record.key+id,old=data[key]??''
 function update(e){
  const el=e.target,v=el.value
  if(el.validity.badInput||!el.checkValidity()||id==='correct'&&record.read('sample')!==null&&+v>record.read('sample')||id==='sample'&&v&&+v<record.read('correct')){
    el.value=old;notify('请检查范围，答对题数不能超过总题数');return
  }
  if(v!==old)commit({[key]:v||null},'已更新周记录')
 }
 return <label>{label}<input type="number" key={key+old} aria-label={label} min={id==='sample'?1:0} step={whole?1:.01} max={max} inputMode={whole?'numeric':'decimal'} placeholder="未填" defaultValue={old} onBlur={update}/></label>
}
export function Adaptive(){
 const {data,selected,commit,notify}=useApp()
 const active=Object.prototype.hasOwnProperty.call(tiers,data[mode])?data[mode]:'原计划'
 const [open,show]=useState(false),[draft,set]=useState(active),[idx,go]=useState(null),[confirm,ask]=useState(null)
 const i=idx??Math.min(47,Math.max(0,weeks.findLastIndex?weeks.findLastIndex(w=>w.start<=selected):weeks.filter(w=>w.start<=selected).length-1))
 const tier=active==='原计划'?'基准':active,a=summary(data,i,tier),{n,reasons,target,review}=advice(data,i,tier)
 const field=(id,label,max,whole=false)=><Field key={id} {...{id,label,max,whole,record:a}}/>
 const change=(key,value,text)=>ask({key,value,text,old:data[key]})
 function apply(){
  if(confirm.old!==data[confirm.key])notify('记录已变化，请重新核对')
  else commit({[confirm.key]:confirm.value},'方案已更新')
  ask(null)
 }
 const weekLabel=w=>date(w.start)+' – '+date(w.end)+' · '+w.label
 const measured=a.parts.every(x=>x!==null)
 return <section className="panel adaptive">
 <button className="adTop" onClick={()=>{show(!open);set(active);ask(null)}} aria-expanded={open}><b>{active==='原计划'?'两周诊断与周计划':active+'档 · '+weekLabel(a)}</b><span>{open?'收起':active==='原计划'?'查看方案 ›':'记录 ›'}</span></button>
 {active!=='原计划'&&<><progress value={Math.min(1,a.rate||0)} max="1"/><div>{measured?a.actual+' h':'已填 '+a.actual+' h'} / {a.goal} h · {a.rate===null?a.goal?'待补齐四科':'休整':Math.round(a.rate*100)+'%'}</div></>}
 {open&&<>
 <p>2028 入学 · 暂按中国药科大学中药 105600。初试 350–360 分为训练目标。2024–25 拟录取样本、2026 复试规则仅供参考，以新简章为准。</p>
 <div className="adGrid">{['原计划',...Object.keys(tiers)].map(t=><button key={t} aria-pressed={draft===t} onClick={()=>{set(t);ask(null)}}>{t}</button>)}</div>
 {draft!=='原计划'&&<p>{phases.map((p,j)=>p+' '+tiers[draft][j]).join(' · ')} 小时/完整周。短周按学习日折算。期末和考前不预留复试。</p>}
 {draft!==active&&<button className="adAction" onClick={()=>change(mode,draft==='原计划'?null:draft,active+' → '+draft+'。切换周预算与诊断清单，保留原任务、打卡和周记录。')}>查看切换差异</button>}
 {confirm&&confirm.key===mode&&<div role="alert">{confirm.text}<button onClick={apply}>确认切换</button><button onClick={()=>ask(null)}>取消</button></div>}
 {active!=='原计划'&&<>
 <select aria-label="评估周" value={i} onChange={e=>{go(+e.target.value);ask(null)}}>{weeks.map((w,j)=><option key={w.start} value={j}>{weekLabel(w)}</option>)}</select>
 <p>周六只补关键缺口，周日休息。健身 2–3 次另计。科研忙周填可用上限，旅行按实际占用扣日，不预扣。1/29–31 休整。</p>
 {i<2?<><b>每周英语 6 h · 专业 7 h · 复试 1 h</b>
 {diagnosis[i].map((task,j)=>{const key=a.key+'task'+j;return <button className="adTask" key={key} aria-pressed={data[key]==='1'} onClick={()=>commit({[key]:data[key]==='1'?null:'1'},'已更新诊断成果')}>{data[key]==='1'?'✓':'○'} {date(shift(a.start,[0,3,4,5,6][j]))} · {j===4?'2':'3'} h　{task}</button>})}
 <small>诊断成果单独计，不与下方原任务叠加。两次阅读各 10 题，专业第二周换等难新题。</small></>:<p>本周三科 {+(a.goal-a.oral).toFixed(2)} h，按下方原清单选练。复试 {a.oral} h，轮换专业英语、口语、实验复盘、中药分析与科研表达。</p>}
 <h3>实际净学时</h3><small>未学填 0，未知留空。点输入框外保存。限额仅能调低当周预算。</small>
 <div className="adGrid">{['en','main','pol','oral'].map((k,j)=>field(k,names[j]+' h',100))}{field('limit','可用上限 h',100)}{field('plan','本周自定 h',100)}{field('lost','冲突学习日',a.counts.reduce((x,y)=>x+y),true)}</div>
 <h3>闭卷与复测</h3><div className="adGrid">{i<2&&field('reading','阅读 /10',10,true)}{i<2&&field('words','词义 /100',100,true)}
 {field('chem','天然药化 /10',10,true)}{field('drug','生药学 /10',10,true)}{field('prep','中药药剂 /10',10,true)}
 {field('sample','七日复测题数',999,true)}{field('correct','复测答对',999,true)}{field('output','核心产出 /3',3,true)}
 <label>睡眠<select value={data[a.key+'sleep']??''} onChange={e=>commit({[a.key+'sleep']:e.target.value||null},'睡眠记录已更新')}><option value="">未填</option><option value="1">稳定</option><option value="0">受损</option></select></label></div>
 <small>核心产出为英语限时定位、专业闭卷订正、复试记录或政治小测。</small>
 <p>复测 {a.retest===null?'待记录':+(100*a.retest).toFixed(1)+'%'} · {reasons.join('。')||'维持预算，按实际记录复盘。'}</p>
 {review&&<b>下一轮每 3 个新知识点只学 2 个，另 1 个时段改订正。</b>}
 {n&&target!==null&&n.read('adjust')===null&&<button onClick={()=>change(n.key+'adjust',String(target),weekLabel(n)+'　'+n.goal+' → '+target+' h')}>预览下周调整</button>}
 {a.read('adjust')!==null&&<button onClick={()=>change(a.key+'adjust',null,'清除本周建议值，恢复当前档位与可用上限')}>恢复本周预算</button>}
 {confirm&&confirm.key!==mode&&<div role="alert">{confirm.text}<button onClick={apply}>确认调整</button><button onClick={()=>ask(null)}>取消</button></div>}
 <details><summary>初试实测成绩</summary><div className="adGrid">{field('scoreP','政治 /100',100,true)}{field('scoreE','英语 /100',100,true)}{field('scoreM','专业 /300',300,true)}</div>{['scoreP','scoreE','scoreM'].every(k=>a.read(k)!==null)&&<b>总分 {a.read('scoreP')+a.read('scoreE')+a.read('scoreM')}</b>}</details>
 </>}</>}
 </section>
}


