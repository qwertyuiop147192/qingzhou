// Single source of validation for the browser, worker and offline tools.
import {isFitEntry} from './fitness.js';
export function isDate(s) {
  if(typeof s!=='string'||!/^2027-\d\d-\d\d$/.test(s))return false;
  const d=new Date(s+'T12:00:00Z');
  return !isNaN(+d)&&d.toISOString().slice(0,10)===s;
}
const short=(s,n)=>typeof s==='string'&&s.length<=n;
const numeric=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const knownKey=/^(opt|done|task|skip|mood|goal|hit|book|note|mark|link|extra|review|memo|fit):[A-Za-z0-9:_-]{1,95}$/;
const subjects=['en','main','pol','plan','extra'];
export function validate(k,v){
  if(typeof k!=='string'||v===undefined||!knownKey.test(k))return false;
  const [type,suffix]=k.split(':');
  if(type==='fit')return isFitEntry(k,v);
  if(v===null)return true;
  if(JSON.stringify(v).length>2800)return false;
  if(['hit','skip','book','review'].includes(type))return typeof v==='boolean';
  if(type==='opt')return (
    suffix==='fitness'?typeof v==='boolean':
    suffix==='campus'?typeof v==='boolean':
    suffix==='track'?['cpu','nj','sh'].includes(v):
    suffix==='minutes'?[0,90,120,180,240,300,360,420].includes(v):
    suffix==='exam'?v===''||isDate(v)&&v>='2027-12-01'&&v<='2027-12-31':
    suffix==='finish'?['glass','frost','plain'].includes(v):
    suffix==='theme'?['light','dark','auto'].includes(v):
    suffix==='dir'?short(v,80):
    ['english','politics','major'].includes(suffix)&&Number.isInteger(v)&&numeric(v,0,suffix==='major'?300:100)
  );
  if(type==='mood')return isDate(suffix)&&['rest','light'].includes(v);
  if(type==='note')return isDate(suffix)&&short(v,1800);
  if(type==='memo')return short(v,1800);
  if(type==='goal'||type==='extra')return short(v,230)&&v.trim().length>0;
  if(typeof v!=='object'||Array.isArray(v))return false;
  if(type==='mark')return isDate(v.date)&&short(v.title,65)&&['en','main','pol','total','test'].includes(v.subject)&&numeric(v.max,1,1000)&&numeric(v.score,0,v.max)&&short(v.comment||'',280);
  if(type==='link')return short(v.title,80)&&short(v.url,700)&&urlOK(v.url)&&short(v.note||'',220);
  if(type==='task'||type==='done')return short(v.id,60)&&v.id===k.slice(type.length+1)&&isDate(v.date)&&(!v.origin||isDate(v.origin))&&v.date>='2027-01-15'
       &&numeric(v.mins,1,480)&&Number.isInteger(v.mins)&&short(v.title,110)&&v.title.trim()&&short(v.detail,1000)
       &&subjects.includes(v.subject)&&(!v.topic||short(v.topic,30))&&(!v.book||short(v.book,30))
       &&(!v.track||['cpu','nj','sh'].includes(v.track))&&(!v.round||[1,2,3,4].includes(v.round));
  return false;
}
export function urlOK(s){try{let t=new URL(s);return ['https:','http:'].includes(t.protocol)&&!t.username&&!t.password}catch{return false}}

export function readBackup(input){
  if(input.length>3000000)throw new Error('文件太大，请选择轻舟导出的 JSON。');
  let parsed;try{parsed=JSON.parse(input)}catch{throw new Error('无法识别，请选择轻舟导出的 JSON。')}
  const records=parsed?.data;
  if(parsed?.format!=='qingzhou.study/1'||!records||typeof records!=='object'||Array.isArray(records)||Object.keys(records).length>11000||
      !Object.entries(records).every(([k,v])=>v!==null&&validate(k,v)))throw new Error('备份格式或内容有误。本机数据未改变。');
  return records;
}
