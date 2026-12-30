import test from 'node:test';
import assert from 'node:assert/strict';
import {createBackup,decode,revise,monthFitness} from '../sdk/index.mjs';
import {key,checked,defaultStart,departure,expenses,phases,progress,visible} from '../ui/travel.js';
import {schedule} from '../ui/engine.js';

const journal = createBackup({'fit:2027-07-23:chest':'done','memo:m7':'七月复盘','hit:7-en':true});
const items = phases.flatMap(s=>s[2].map(t=>t[0]));
const card=key+'check:card', passport=key+'check:passport';
test('travel defaults, completion and explicit passport reversal',()=>{
  const p=progress(journal.data);
  assert.equal(p.done,0);
  assert.equal(p.total,36);
  assert.equal(items.length,new Set(items).size);
  assert.equal(expenses.reduce((s,[,,v])=>s+v,0),0);
  assert.equal(visible({}),false);
  assert.equal(checked(journal.data,'passport'),false);
  assert.equal(progress(revise(journal,{[passport]:'0'}).data).done,0);
  const every=Object.fromEntries(items.map(t=>[key+'check:'+t,'1']));
  const all=revise(journal,every);
  assert.equal(progress(all.data).done,p.total);
  assert.equal(progress(revise(all,{[card]:null}).data).done,p.total-1);
});
test('travel edits survive backup, date and visibility changes without altering study or workouts',()=>{
  const saved=revise(journal,{[key+'start']:'2027-07-17',[card]:'1',[key+'visible']:'0',[key+'cost:air']:'4100',[key+'add:demo']:'雨衣',[key+'check:extra-demo']:'1'});
  const copy=decode(JSON.stringify(saved));
  assert.deepEqual(copy.data,saved.data);
  assert.equal(departure(copy.data),'2027-07-17');
  assert.equal(departure({[key+'start']:'2027-02-29'}),defaultStart);
  assert.equal(visible(copy.data),false);
  const restored=revise(copy,{[key+'visible']:'1'});
  assert.equal(visible(restored.data),true);
  assert.equal(progress(restored.data).done,2);
  assert.equal(progress(restored.data).total,37);
  assert.deepEqual(schedule(journal.data).stats,schedule(restored.data).stats);
  assert.deepEqual(schedule(journal.data).calendar,schedule(restored.data).calendar);
  assert.deepEqual(monthFitness(journal.data,'2027-07-23'),monthFitness(restored.data,'2027-07-23'));
});
