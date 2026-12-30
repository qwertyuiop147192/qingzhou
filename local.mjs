import {Miniflare} from 'miniflare'
import {build} from 'esbuild'
import fs from 'node:fs'
import {createHash,randomBytes} from 'node:crypto'
const script=(await build({entryPoints:['independent.ts'],bundle:true,write:false,format:'esm'})).outputFiles[0].text
const m=new Miniflare({assets:{directory:'./assets',routerConfig:{has_user_worker:true}},verbose:false,modules:true,script,compatibilityDate:'2025-12-01',host:'127.0.0.1',port:17852,d1Databases:['DB'],bindings:{ORIGIN:'http://127.0.0.1:17852'}})
const db=await m.getD1Database('DB')
for(const file of ['drizzle/0000_acoustic_ben_grimm.sql','auth.sql'])for(const s of fs.readFileSync(file,'utf8').replaceAll('--> statement-breakpoint','').split(';'))if(s.trim())await db.prepare(s).run()
for(const k of [process.env.TEST_A,process.env.TEST_B])await db.prepare('INSERT INTO users VALUES (?,?)').bind(randomBytes(16).toString('hex'),createHash('sha256').update(k).digest('hex')).run()
console.log('ready')
process.stdin.once('data',async()=>{await m.dispose();process.exit()})

