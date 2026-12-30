import {shift} from './engine.js'
export const tiers={保守:[14,14,14,6,22,18,12],基准:[14,20,20,8,30,26,18],进取:[14,24,24,10,36,32,22]}
export const phases=['诊断','寒假','春季','期末','暑期','秋季','考前']
const days=[[0,4,0,0,0,0,0],[0,0,0,0,0,0,0],[0,5,0,0,0,0,0],[0,4,0,0,0,0,0],[0,0,5,0,0,0,0],[0,0,5,0,0,0,0],[0,0,5,0,0,0,0],[0,0,4,0,0,0,0],[0,0,5,0,0,0,0],[0,0,3,0,0,0,0],[0,0,5,0,0,0,0],[0,0,5,0,0,0,0],[0,0,4,0,0,0,0],[0,0,2,0,0,0,0],[0,0,5,0,0,0,0],[0,0,5,0,0,0,0],[0,0,4,0,0,0,0],[0,0,5,0,0,0,0],[0,0,4,0,0,0,0],[0,0,5,0,0,0,0],[0,0,4,0,0,0,0],[0,0,3,2,0,0,0],[0,0,0,5,0,0,0],[0,0,0,0,5,0,0],[0,0,0,0,5,0,0],[0,0,0,0,4,0,0],[0,0,0,0,5,0,0],[0,0,0,0,5,0,0],[0,0,0,0,5,0,0],[0,0,0,0,4,0,0],[0,0,0,0,4,1,0],[0,0,0,0,0,5,0],[0,0,0,0,0,4,0],[0,0,0,0,0,4,0],[0,0,0,0,0,4,0],[0,0,0,0,0,1,0],[0,0,0,0,0,5,0],[0,0,0,0,0,5,0],[0,0,0,0,0,4,0],[0,0,0,0,0,5,0],[0,0,0,0,0,5,0],[0,0,0,0,0,5,0],[0,0,0,0,0,4,0],[0,0,0,0,0,2,3],[0,0,0,0,0,0,5],[0,0,0,0,0,0,5]]
export const weeks=[[5,0,0,0,0,0,0],[5,0,0,0,0,0,0],...days].map((counts,i)=>{
 const start=i<2?shift('2027-01-15',7*i):shift('2027-02-01',7*(i-2))
 return {start,end:i===47?'2027-12-17':shift(start,6),counts,label:phases.filter((_,j)=>counts[j]).join(' / ')||'休整'}
})
export const prefix='memo:adaptive:'
export const mode=prefix+'mode'
export const number=s=>s===undefined||s===null||s===''?null:Number(s)
const rnd=x=>Math.round(x*100)/100
export function summary(data,i,tier){
 const w=weeks[i],key=prefix+w.start+':',read=k=>number(data[key+k])
 const total=w.counts.reduce((a,b)=>a+b,0),lost=Math.min(total,Math.max(0,read('lost')||0))
 const budget=w.counts.reduce((a,n,j)=>a+n*tiers[tier][j]/5,0)
 const cap=total?rnd(budget*(total-lost)/total):0
 const goal=Math.min(cap,read('limit')??cap,read('adjust')??read('plan')??cap)
 const parts=['en','main','pol','oral'].map(read)
 const actual=rnd(parts.reduce((a,b)=>a+(b||0),0)),rate=goal>0&&parts.every(x=>x!==null)?actual/goal:null
 const retest=read('correct')!==null&&read('sample')>0&&read('correct')<=read('sample')?read('correct')/read('sample'):null
 const oral=total?Math.min(goal,rnd((total-w.counts[3]-w.counts[6])*(total-lost)/total/5)):0
 return {...w,key,read,rate,actual,retest,cap,goal,oral,parts,eligible:rate>=.85&&read('output')===3&&read('sleep')===1}
}
export function advice(data,i,tier){
 const a=summary(data,i,tier),b=i?summary(data,i-1,tier):null,n=weeks[i+1]?summary(data,i+1,tier):null
 const low=x=>x?.rate!=null&&x.rate<.75
 const weak=['chem','drug','prep'].some(k=>a.read(k)!=null&&a.read(k)<6)
 const reading=i===1&&b.read('reading')!==null&&a.read('reading')!==null&&a.read('reading')+b.read('reading')<10
 const review=a.retest!==null&&a.retest<.7
 const reasons=[reading&&'阅读不足 10/20，先练词句定位',weak&&'专业单科不足 6/10，优先补弱科',review&&'七日复测不足 70%，新学减三分之一，保留闭卷与订正',a.read('sleep')===0&&'睡眠受损，优先减量'].filter(Boolean)
 let target=null
 if(n?.goal>0&&i>=1){
  if(low(a)&&low(b)){target=rnd(n.goal*.8);reasons.push('连续两周低于 75%，下周减 20%')}
  else if(!reasons.length&&a.eligible&&b?.eligible&&a.retest>=.7&&(i===1||b.retest>=.7)&&!n.counts[3]&&!n.counts[6]&&n.goal+2<=Math.min(n.cap,n.read('limit')??n.cap)){target=n.goal+2;reasons.push('两周达标，可试加 2 小时')}
 }
 return {reasons,target,n,review}
}
export const diagnosis=[
 ['阅读第 1 篇限时 25 分，三科各 10 题闭卷 90 分','盲测 100 词，给天然药化错题标章节','阅读第 2 篇并定位依据，整理生药易混点','拆 4 个长句，中药药剂学解释题','小作文、90 秒科研说明与三科错因复盘'],
 ['阅读第 3 篇，原题隔七天复测并标记重错','100 词换序，天然药化换题','阅读第 4 篇，生药换题并核对依据','拆 4 个长句，中药药剂学换题','补齐各科 10 道新题，重写作文，练专业英语与追问']
]


