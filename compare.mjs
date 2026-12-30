import {decode} from './sdk/index.mjs'
import {readFileSync} from 'node:fs'
import {isDeepStrictEqual} from 'node:util'
import {createHash} from 'node:crypto'
function check(path){
 const data=decode(readFileSync(path,'utf8').replace(/^\uFEFF/,'')).data
 const sorted=Object.entries(data).sort(([a],[b])=>a<b?-1:1)
 console.log(sorted.length,'records',createHash('sha256').update(JSON.stringify(sorted)).digest('hex'))
 return data
}
if(!isDeepStrictEqual(check(process.argv[2]),check(process.argv[3])))throw Error('Records differ. Stop migration.')
console.log('Verified')
