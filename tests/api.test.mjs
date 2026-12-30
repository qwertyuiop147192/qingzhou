import test from 'node:test';
import assert from 'node:assert/strict';
import {createBackup,decode,inspectDay,inspectMonth,revise,setComplete,setFitness,enableFitness,monthFitness,workout} from '../sdk/index.mjs';
import {schedule,start} from '../ui/engine.js';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const initial=createBackup({'note:2027-01-15':'练习用书签','hit:1-en':true});
const first=inspectDay(initial,start);
test('read, check, uncheck, serialize and keep the original untouched',()=>{
 assert.equal(first.tasks.length,4);assert.equal(first.mins,180);
 const id=first.tasks[0].id;
 const second=setComplete(initial,id);
 assert.equal(inspectDay(JSON.stringify(second),start).checked,1);
 assert.equal(inspectDay(initial,start).checked,0);
 assert.deepEqual(setComplete(second,id,false).data,initial.data);
 assert.throws(()=>setComplete(second,'no-task'));
 assert.equal(inspectMonth(initial,1).rest,4);
 assert.equal(inspectDay(initial,'2027-02-05').n,0);
});
test('independent training survives old backups, edits, switching off and back on',()=>{
 let b=setComplete(initial,first.tasks[0].id);
 const study=schedule(b.data);
 b=setFitness(b,start,'chest','done');
 b=setFitness(b,start,'back','done');
 b=setFitness(b,start,'shoulders','plan');
 b=setFitness(b,'2027-01-16','legs','done');
 b=setFitness(b,'2027-02-05','legs','done');
 b=setFitness(b,'2026-12-26','shoulders','done');
 assert.deepEqual(monthFitness(b.data,start),{days:2,counts:{chest:1,back:1,shoulders:0,legs:1}});
 assert.equal(workout(b.data,start).active.length,3);
 assert.equal(inspectDay(b,'2027-02-05').n,0);
 const off=enableFitness(b,false);
 assert.equal(inspectDay(off,start).fitnessEnabled,false);
 assert.deepEqual(schedule(off.data).stats,study.stats);
 assert.deepEqual(schedule(off.data).calendar,study.calendar);
 const back=enableFitness(decode(JSON.stringify(off)),true);
 assert.deepEqual(workout(back.data,start).done,['chest','back']);
 assert.equal(monthFitness(setFitness(b,'2027-01-16','legs',null).data,start).days,1);
});
test('reject malformed keys, dates, links, reserved days and invalid options',()=>{
 for(const [k,v] of [['fit:2027-02-29:legs','done'],['fit:2027-01-15:wrong','done'],['fit:2027-01-15:back','yes'],['opt:fitness',1],['opt:minutes',33],['opt:major',400],['link:bad',{url:'javascript:alert(1)',title:'bad'}]])assert.throws(()=>revise(initial,{[k]:v}));
 const t={id:'u_demo',subject:'extra',title:'补笔记',detail:'',mins:30,date:'2027-02-05'};
 assert.throws(()=>revise(initial,{'task:u_demo':t}));
 assert.throws(()=>revise(initial,{'task:u_demo':{...t,mins:121,date:'2027-01-16'}}));
 assert.throws(()=>decode('{"format":"unknown","data":{}}'));
});
test('CLI uses a separate output file and declines overwrite',()=>{
 const dir=mkdtempSync(join(tmpdir(),'qingzhou-test-'));
 try{
  const a=join(dir,'a.json'),b=join(dir,'b.json');
  function run(...args){return spawnSync(process.execPath,['tools/plan.mjs',...args],{encoding:'utf8'})}
  assert.equal(run('new',a).status,0);
  const orig=readFileSync(a,'utf8');
  assert.equal(run('train',a,start,'chest','done',b).status,0);
  assert.equal(decode(readFileSync(b,'utf8')).data['fit:'+start+':chest'],'done');
  assert.notEqual(run('fitness',b,'off',a).status,0);
  assert.equal(readFileSync(a,'utf8'),orig);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
