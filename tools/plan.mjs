#!/usr/bin/env node
import {readFileSync,writeFileSync} from 'node:fs';
import {createBackup,decode,inspectDay,inspectMonth,revise,setComplete,setFitness,enableFitness} from '../sdk/index.mjs';
const usage=`轻舟 · 在本地处理备份，所有写操作只创建新文件
  node tools/plan.mjs new <输出.json>
  node tools/plan.mjs validate <备份.json>
  node tools/plan.mjs day <备份.json> YYYY-MM-DD
  node tools/plan.mjs month <备份.json> 1..12
  node tools/plan.mjs check <备份.json> 任务ID done|undo <输出.json>
  node tools/plan.mjs train <备份.json> YYYY-MM-DD chest|back|shoulders|legs plan|done|clear <输出.json>
  node tools/plan.mjs fitness <备份.json> on|off <输出.json>
  node tools/plan.mjs patch <备份.json> <补丁.json> <输出.json>`;
function print(o){console.log(JSON.stringify(o,null,2))}
function read(f){return readFileSync(f,'utf8').replace(/^\uFEFF/,'')}
function write(file,b){
  if(!file||!file.toLowerCase().endsWith('.json'))throw new Error('输出文件需以 .json 结尾');
  writeFileSync(file,JSON.stringify(b,null,2)+'\n',{flag:'wx',mode:0o600});
  print({created:file,records:Object.keys(b.data).length});
}
function run([action,...args]){
  if(!action||['-h','--help','help'].includes(action))return console.log(usage);
  const arity={new:1,validate:1,day:2,month:2,check:4,train:5,fitness:3,patch:3};
  if(!Object.hasOwn(arity,action)||args.length!==arity[action])throw new Error(usage);
  const [file,a,b,c,d]=args;
  if(action==='new')return write(file,createBackup());
  const input=decode(read(file));
  switch(action){
    case 'validate':return print({ok:true,format:input.format,records:Object.keys(input.data).length});
    case 'day':return print(inspectDay(input,a));
    case 'month':return print(inspectMonth(input,Number(a)));
    case 'check':
      if(!['done','undo'].includes(b))throw new Error('使用 done 或 undo');
      return write(c,setComplete(input,a,b==='done'));
    case 'train':return write(d,setFitness(input,a,b,c==='clear'?null:c));
    case 'fitness':
      if(!['on','off'].includes(a))throw new Error('使用 on 或 off');
      return write(b,enableFitness(input,a==='on'));
    case 'patch':return write(b,revise(input,JSON.parse(read(a))));
  }
}
try{run(process.argv.slice(2))}catch(e){console.error(e.message);process.exitCode=1}

