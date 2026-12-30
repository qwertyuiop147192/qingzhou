import assert from 'node:assert/strict';
import {schedule,start,dates,dow,diff,shift,sum,bufferPlan,frozen,defaultEnd,month,monthDates,dayNo,target} from './engine.js';
import {tracks,books,hols,monthMins} from './content.js';

const legal=['0101','0102','0103','0205','0206','0207','0208','0209','0210','0211','0212','0213','0403','0404','0405','0501','0502','0503','0504','0505','0609','0915','1001','1002','1003','1004','1005','1006','1007'];
assert.equal(legal.length,29);
let plans=0,visits=0,checked=0,allTargets=[278,302,322,330];
for (const campus of [true,false])for (const track in tracks)for(const minutes of [0,90,120,180,240,300,360,420])for(const exam of ['','2027-12-01','2027-12-18','2027-12-25','2027-12-31']){
 const p=schedule({'opt:track':track,'opt:campus':campus,'opt:minutes':minutes,'opt:exam':exam});
 plans++;const ids=new Set();let mocks=0,readings=[];
 for(const date of dates){
   visits++;
   const dy=p.calendar[date];
   assert.equal(dy.kind==='holiday',legal.includes(date.slice(-5).replace('-','')));
   if(dy.kind!=='study'||dow(date)===0||dow(date)===6||date<start||date>p.c.end)assert.equal(dy.tasks.length,0,date);
   else assert.ok(dy.n>0,date);
   assert.equal(dy.n,dy.tasks.length);
   assert.equal(sum(dy.tasks),dy.mins);assert.ok(dy.mins<=(minutes||monthMins[month(date)]),date+' '+dy.mins+' min');
   for(const t of dy.tasks){
     assert.ok(!ids.has(t.id));ids.add(t.id);
     assert.equal(t.date,date);assert.equal(t.origin,date);
     assert.ok(t.mins>0&&Number.isInteger(t.mins)&&t.mins<=480,t.id);
     assert.ok(t.title?.trim()&&t.detail?.trim());assert.ok(!t.title.includes('undefined')&&!t.detail.includes('undefined'));
     assert.ok(!t.book||books[t.book]);
     if(t.subject==='pol')assert.ok(month(date)>=7);
     if(t.subject==='main'&&t.book)assert.ok(tracks[track].ids.includes(t.book));
     if(t.id.endsWith('-mock'))mocks++;
     if(t.title.includes('年阅读 · Text'))readings.push(t.title);
     checked++;
   }
 }
 if(!exam&&!minutes){
   const types={};for(const d of dates.filter(d=>d>=start&&d<=defaultEnd)){let k=p.calendar[d].kind;types[k]=(types[k]||0)+1}
   assert.deepEqual(types,{study:213,buffer:43,rest:44,break:11,holiday:26});
   assert.equal(mocks,12);assert.equal(readings.length,56);assert.equal(new Set(readings).size,56);
   assert.equal(p.stats.reduce((a,s)=>a+s.total,0),campus?918:932);assert.equal(p.calendar[start].mins,180);
   assert.equal(p.stats.reduce((a,s)=>a+s.rest,0),81);
   assert.deepEqual(p.stats.slice(8).map(s=>target(p.c,s.m).total),allTargets);
   for(const s of p.stats){
     const modules=new Set(monthDates[s.m].flatMap(d=>p.calendar[d].tasks.filter(t=>t.subject==='main'&&t.book).map(t=>t.book)));
     assert.equal(modules.size,p.c.school.ids.length);
   }
   console.log(track,'monthly workload, ticks and goals:',p.stats.map(s=>[s.days,s.total,s.goals.length].join('/')).join(' '));
 }
}
const p=schedule({}),first=p.calendar[start].tasks,auto=bufferPlan(first,p,start);
assert.equal(auto.left.length,0);
const q=schedule({...auto.patch,['mood:'+start]:'rest'});
assert.equal(q.calendar[start].n,0);
for(const {item,dest} of auto.slots){
 assert.ok(q.calendar[dest].mins<=120);
 assert.equal(q.calendar[dest].kind,'buffer');
 assert.equal(q.all[item.id].moved,true);
}
assert.equal(q.stats[0].total,p.stats[0].total);
const done=frozen(first[2]);
const switched=schedule({'opt:track':'nj','opt:minutes':90,['done:'+done.id]:done});
assert.equal(switched.calendar[start].checked,1);
assert.equal(switched.all[done.id].book,'nat');
assert.equal(switched.all[done.id].mins,70);
assert.equal(schedule({'mood:2027-01-15':'light'}).calendar[start].n,1);
const x=schedule({'mood:2027-01-15':'rest',['done:'+done.id]:done});
assert.equal(x.calendar[start].checked,1);assert.equal(x.calendar[start].paused.length,3);
assert.equal(x.stats[0].rest,p.stats[0].rest);
assert.equal(p.stats[0].rest,4);
assert.equal(schedule({'mood:2027-01-15':'rest'}).stats[0].rest,p.stats[0].rest+1);
assert.equal(p.c.campus,false);
const protectedPlan=schedule({'opt:campus':true});
for(const d of dates.filter(t=>t>='2027-06-21'&&t<='2027-06-30'))assert.ok(protectedPlan.calendar[d].mins<=90);
assert.equal(p.calendar['2027-07-12'].mins,300);
assert.ok(p.calendar['2027-07-12'].tasks.some(t=>t.subject==='pol'));
console.log('PASS', {plans,visits,checked,defaultMinutes:sum(Object.values(p.base)),goals:p.stats.reduce((n,s)=>n+s.goals.length,0),moves:auto.slots.map(x=>[x.dest,x.item.mins])});
