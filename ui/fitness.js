// Stand-alone training journal. It never creates study tasks or changes the exam schedule.
export const muscleGroups=Object.freeze({chest:'胸',back:'背',shoulders:'肩',legs:'腿'});
export const muscles=Object.keys(muscleGroups);
export const fitnessEnabled=data=>data['opt:fitness']!==false;
export function validFitDate(day){
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||day<'1900-01-01'||day>'9999-12-31')return false;
  const n=Date.parse(day+'T12:00:00Z');
  return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===day;
}
export function fitKey(day,part){
  if(!validFitDate(day)||!muscles.includes(part))throw new RangeError('请检查健身日期和部位');
  return 'fit:'+day+':'+part;
}
export function isFitEntry(key,v){
  const a=key.split(':');
  return a.length===3&&a[0]==='fit'&&validFitDate(a[1])&&muscles.includes(a[2])&&(v===null||v==='plan'||v==='done');
}
export function fitChange(day,part,state){
  const k=fitKey(day,part);
  if(!isFitEntry(k,state))throw new RangeError('请选择未选、计划练或已练');
  return {[k]:state};
}
export function workout(data,day){
  const states=Object.fromEntries(muscles.map(k=>[k,data[fitKey(day,k)]??null]));
  const active=muscles.filter(m=>states[m]!==null),done=active.filter(m=>states[m]==='done');
  return {day,states,active,done};
}
export function monthFitness(data,day){
  if(!validFitDate(day))throw new RangeError('请检查健身日期');
  const prefix='fit:'+day.slice(0,7)+'-',days=new Set(),counts=Object.fromEntries(muscles.map(p=>[p,0]));
  for(const [k,v] of Object.entries(data)){
    if(v!=='done'||!k.startsWith(prefix)||!isFitEntry(k,v))continue;
    const [,date,p]=k.split(':');days.add(date);counts[p]++;
  }
  return {days:days.size,counts};
}

