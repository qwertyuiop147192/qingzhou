/**
 * Offline JSON API v1, pure ES modules. No login, cookies, network or DOM required.
 * Write helpers return a new backup and never modify the caller's input.
 */
import {schedule,frozen,canPlan,monthDates,holidays} from '../ui/engine.js';
import {validate,readBackup,isDate} from '../ui/schema.js';
import {workout,monthFitness,fitChange,fitnessEnabled} from '../ui/fitness.js';

export const FORMAT='qingzhou.study/1';
export {readBackup as parseRecords,validate as validRecord,workout,monthFitness};
export function createBackup(records={}){
  const result={format:FORMAT,savedAt:new Date().toISOString(),data:records};
  return {...result,data:readBackup(JSON.stringify(result))};
}
export function decode(input){
  const s=typeof input==='string'?input:JSON.stringify(input);
  const records=readBackup(s);
  return {format:FORMAT,savedAt:JSON.parse(s).savedAt??null,data:records};
}
export function inspectDay(input,day){
  if(!isDate(day))throw new RangeError('学习日期需为 2027 年 YYYY-MM-DD');
  const {data}=decode(input),p=schedule(data);
  return {school:p.c.school.name, ...p.calendar[day],fitnessEnabled:fitnessEnabled(data),fitness:workout(data,day)};
}
export function inspectMonth(input,m){
  if(!Number.isInteger(m)||m<1||m>12)throw new RangeError('请输入 1 至 12 的整数月份');
  const {data}=decode(input),p=schedule(data);
  return {school:p.c.school.name,...p.stats[m-1],fitness:monthFitness(data,monthDates[m][0]),
    dates:monthDates[m].map(d=>({date:d,kind:p.calendar[d].kind,holiday:holidays[d]||null,minutes:p.calendar[d].mins}))};
}
export function revise(input,patch){
  const {data}=decode(input);
  if(!patch||typeof patch!=='object'||Array.isArray(patch))throw new TypeError('补丁应为键值对象');
  for(const [k,v] of Object.entries(patch)){
    if(!validate(k,v))throw new TypeError('无效记录 '+k);
    if(v===null)delete data[k];else data[k]=v;
  }
  const next=createBackup(data);
  const changed=Object.entries(patch).filter(([k,v])=>v!==null&&/^(task|done):/.test(k));
  if(changed.length){
    const p=schedule(data);
    for(const [k,t] of changed){
      const d=p.calendar[t.date];
      if(!d||!canPlan(d.kind))throw new RangeError('不能向休息日或排期外写入任务 '+k);
      if(d.kind==='buffer'&&d.mins>120)throw new RangeError('周六机动日最多 120 分钟');
    }
  }
  return next;
}
export function setComplete(input,id,checked=true){
  if(typeof checked!=='boolean')throw new TypeError('请传入 true 或 false');
  const {data}=decode(input),p=schedule(data),item=p.all[id];
  if(!Object.hasOwn(p.all,id)||!p.calendar[item.date].tasks.includes(item))throw new RangeError('任务不存在或未激活 '+id);
  return revise(input,{['done:'+id]:checked?frozen(item):null});
}
export function setFitness(input,day,part,state){
  return revise(input,fitChange(day,part,state));
}
export function enableFitness(input,enabled){
  if(typeof enabled!=='boolean')throw new TypeError('请传入 true 或 false');
  return revise(input,{'opt:fitness':enabled});
}

