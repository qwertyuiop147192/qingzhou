import {test} from 'node:test';
import assert from 'node:assert/strict';
import {schedule,frozen} from '../ui/engine.js';
import {planCommand,confirmCommand,canUndo,modelInput,decodeModel,localCommand,quietAt,todos} from '../ui/assistantCore.js';
import {validate} from '../ui/schema.js';
const selected='2027-01-15',today='2026-12-27';
const command=(text,data={})=>localCommand(text,{selected,today,plan:schedule(data)});
const preview=(text,data={})=>planCommand(command(text,data),data,'uatest',today);

test('有打卡时轻量和撤销都保留完成项、健身和其它模块',()=>{
 const t=schedule({}).calendar[selected].tasks[0];
 const original={['done:'+t.id]:frozen(t),'fit:2027-01-15:chest':'done','memo:travel:trip:check:card':'1'};
 const shot=JSON.stringify(original),change=preview('这天改成轻量日',original);
 assert.equal(JSON.stringify(original),shot);
 assert.deepEqual(Object.keys(change.patch),['mood:'+selected]);
 const after={...original,...confirmCommand(change,original,today)};
 assert.equal(schedule(after).calendar[selected].checked,1);
 assert.equal(schedule(after).calendar[selected].paused.length,3);
 assert.ok(canUndo(change,after));assert.ok(!canUndo(change,{...after,['mood:'+selected]:'rest'}));
 assert.deepEqual(schedule({...after,...change.before}).calendar[selected].tasks,schedule(original).calendar[selected].tasks);
});
test('移动精确匹配，已完成和晚到同步均受保护',()=>{
 const p=preview('把单词挪到周六'),k='task:2027-01-15-word';
 assert.equal(p.patch[k].date,'2027-01-16');assert.ok(validate(k,p.patch[k]));
 assert.throws(()=>preview('把英语挪到周六'),/多项/);
 const checked={'done:2027-01-15-word':p.patch[k]};
 assert.throws(()=>confirmCommand(p,checked,today));assert.ok(!canUndo(p,{...p.patch,...checked}));
 assert.throws(()=>planCommand({...p.action,to:'2027-01-17'},{}),/休息/);
 assert.throws(()=>planCommand({...p.action,id:'constructor'},{}));
 assert.throws(()=>planCommand({...p.action,date:'2027-01-19'},{}));
 assert.throws(()=>confirmCommand(p,{},'2027-01-17'));
 assert.throws(()=>confirmCommand(p,{'mood:2027-01-16':'light'},today));
});
test('节假日、超载和错误日期拦截',()=>{
 assert.throws(()=>preview('10月1日加 30 分钟复习'),/保护/);
 assert.throws(()=>preview('1月16日添加 121 分钟生药学'),/120/);
 assert.throws(()=>preview('2月30日轻量'),/不存在/);
 assert.throws(()=>preview('2028年1月15日加 30 分钟生药学'));
 assert.throws(()=>preview('每天27:80提醒我背单词'));
 const p=preview('加 20 分钟中药鉴定');assert.equal(p.patch['task:uatest'].mins,20);assert.equal(p.patch['task:uatest'].subject,'main');
 assert.equal(p.patch['task:uatest'].title,'中药鉴定');
 const moved=preview('机动日补漏安排');assert.ok(moved.lines.length>=4);
 for(const t of Object.values(moved.patch))assert.ok(schedule(moved.patch).calendar[t.date].mins<=120);
});
test('指令和模型同一校验，禁止任意写入、工具调用及超范围事项',()=>{
 for(const input of ['代我打卡','帮我支付','帮我发邮件','帮我发给老师','清空进度'])assert.throws(()=>command(input));
 for(const payload of [{kind:'patch',data:{}},{kind:'mode',date:selected,mode:'rest',done:true},{kind:'todo',title:'javascript:alert(1)'},{kind:'add',date:selected,title:'XX',subject:'main',minutes:1000},{kind:'answer',text:'https://example.invalid'},{kind:'delete'},{kind:'list',date:'2027-04-31',days:3}])assert.throws(()=>decodeModel(JSON.stringify(payload)));
 const a=decodeModel('{"kind":"mode","mode":"rest","date":"2027-01-15"}');
 assert.deepEqual(planCommand(a,{}).patch,{'mood:2027-01-15':'rest'});
});
test('模型上下文最小化，旅行、健身、日志和用户自定义文字不发送',()=>{
 const secret='LOCAL-ONLY-TEST',data={'memo:travel:trip:last':secret,'note:2027-01-15':secret,'fit:2027-01-15:chest':'done',...preview('加 10 分钟'+secret).patch};
 const p=schedule(data);
 assert.deepEqual(JSON.parse(modelInput('轻量',p,selected,today)),{request:'轻量'});
 const shared=modelInput('轻量',p,selected,today,true);
 assert.doesNotMatch(shared,/LOCAL-ONLY-TEST|travel|chest/);assert.match(shared,/school/);
});
test('待办、复习清单、提醒和免打扰',()=>{
 const data=preview('待办 借教材').patch;
 assert.equal(todos(data)[0].title,'借教材');assert.deepEqual(schedule({}).calendar[selected],schedule(data).calendar[selected]);
 assert.throws(()=>preview('待办 借教材',data));
 assert.equal(preview('所选日复习清单').items.length,4);
 assert.deepEqual(preview('工作日晚上八点半提醒我背单词').reminder,{kind:'remind',time:'20:30',weekdays:true,title:'背单词'});
 assert.throws(()=>preview('明天早上八点提醒我上课'));
 assert.equal(quietAt('23:50','22:00','07:00'),true);assert.equal(quietAt('07:00','22:00','07:00'),false);assert.equal(quietAt('12:00','12:00','14:00'),true);
});
