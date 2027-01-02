import test from 'node:test'
import assert from 'node:assert/strict'
import {decode,grade} from '../ui/cards.js'
const x={type:'单选',point:'要点',question:'选一项',options:['甲','乙'],answer:[0],explain:'理由',quote:'原文片段至少六字'}
test('reject unsupported cards and source mismatch',()=>{
 for(const patch of [{answer:[2]},{answer:[1,0]},{options:['甲','甲']},{type:'判断'},{type:'多选',answer:[0,0]},{quote:'伪造原文片段错误'},{html:'x'},{point:''}])assert.throws(()=>decode(JSON.stringify([{...x,...patch}]),x.quote))
 assert.equal(decode(JSON.stringify([x]),x.quote).length,1)
})
test('exact multi-select, no subjective grade',()=>{
 const c={...x,type:'多选',answer:[0,1]}
 assert.equal(grade(c,[1,0]),true)
 assert.equal(grade(c,[1]),false)
 assert.equal(grade({...x,type:'简答'},[]),null)
})
