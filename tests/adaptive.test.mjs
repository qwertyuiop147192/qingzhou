import {tiers,summary,weeks,mode,advice,diagnosis} from '../ui/adaptive.js'
import {schedule} from '../ui/engine.js'
import {readFileSync} from 'node:fs'
import {revise,decode} from '../sdk/index.mjs'
import assert from 'node:assert/strict'
const old=decode(readFileSync('samples/demo.json','utf8'))
const patch={[mode]:'基准'}
assert.equal(weeks.length,48)
for(const [j,t] of Object.keys(tiers).entries()){
 const d={}
 const july=weeks.findIndex(w=>w.start==='2027-07-26')
 d[summary(d,july,t).key+'lost']='4'
 assert.equal(+weeks.reduce((total,w,i)=>total+summary(d,i,t).goal,0).toFixed(1),[662,928.8,1119.2][j])
 for(const i of [0,1]){assert.equal(summary({},i,t).goal,14);assert.equal(diagnosis[i].length,5)}
}
const key=i=>summary({},i,'基准').key
function row(i,values){for(const [k,v] of Object.entries(values))patch[key(i)+k]=String(v)}
const suggest=i=>advice(patch,i,'基准')
row(0,{reading:5});row(1,{reading:5,chem:6,prep:6,drug:6,sample:30,correct:21})
assert.deepEqual(suggest(1).reasons,[])
row(1,{reading:4,drug:5,correct:20});assert.equal(suggest(1).reasons.length,3)
for(const i of [6,7])row(i,{en:5,main:11,pol:0,oral:1,output:3,sleep:1,sample:10,correct:7})
row(8,{plan:16})
assert.equal(suggest(7).target,18)
row(7,{sleep:0});assert.equal(suggest(7).target,null)
row(6,{main:8});row(7,{main:9});assert.equal(suggest(7).target,null)
row(7,{main:8.99});assert.equal(suggest(7).target,12.8)
const changed=revise(old,patch)
assert.deepEqual(schedule(old.data).calendar,schedule(changed.data).calendar)
assert.deepEqual(revise(changed,Object.fromEntries(Object.keys(patch).map(k=>[k,null]))).data,old.data)
console.log('PASS tiers, thresholds, legacy journal and rollback')

