import {createHash,randomBytes} from 'node:crypto'
import {writeFileSync} from 'node:fs'
import {resolve,relative,sep} from 'node:path'
if(!process.argv[2])throw Error('Specify a new private file outside the project')
const path=resolve(process.argv[2])
if(!relative('.',path).startsWith('..'+sep))throw Error('Outside project only')
const key=randomBytes(32).toString('hex'),id=randomBytes(16).toString('hex')
writeFileSync(path,id+'\n'+key+'\n',{mode:0o600,flag:'wx'})
console.log("INSERT INTO users(id,credential) VALUES ('"+id+"','"+createHash('sha256').update(key).digest('hex')+"');")
