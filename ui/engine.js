import {months,monthMins,tracks,books,hols,shifted} from './content.js';
import {topics,outputs,coreMilestones,englishRoute,polRoute,enGoals,polGoals,checkpoint} from './topics.js';
export const start='2027-01-15',yearEnd='2027-12-31',defaultEnd='2027-12-17';
export const WEEK='日一二三四五六';
export const pad=n=>String(n).padStart(2,'0');
export const dateOf=(m,d=1)=>'2027-'+pad(m)+'-'+pad(d);
export const month=d=>Number(d.slice(5,7));
export const dayNo=d=>Number(d.slice(-2));
export const dow=d=>new Date(d+'T12:00:00Z').getUTCDay();
export const shift=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export const diff=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000);
export const shortDate=d=>month(d)+'月'+dayNo(d)+'日';
export const dateToday=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
export const here=day=>day<start?start:day>yearEnd?yearEnd:day;
export const hr=n=>n<60?n+' 分钟':Math.floor(n/60)+' 小时'+(n%60?' '+n%60+' 分':'');
export const sum=tasks=>tasks.reduce((a,b)=>a+b.mins,0);
export const dates=Array.from({length:365},(_,i)=>shift('2027-01-01',i));
export const monthsArray=Array.from({length:12},(_,i)=>i+1);
export const monthDates=Object.fromEntries(monthsArray.map(m=>[m,dates.filter(d=>month(d)===m)]));
export const holidays=Object.fromEntries(dates.map(d=>[d,hols.find(([,lo,hi])=>d.slice(5)>=lo&&d.slice(5)<=hi)?.[0]]));
const breaks=new Set(monthsArray.slice(0,11).map(m=>monthDates[m].filter(d=>!holidays[d]&&dow(d)===5&&d>=start).at(-1)));
export function config(data){
  const exam=data['opt:exam']||'';
  const track=data['opt:track']||'cpu';
  const en=data['opt:english']??60,pol=data['opt:politics']??60,main=data['opt:major']??210;
  return {track,school:tracks[track],exam,campus:data['opt:campus']===true,minutes:data['opt:minutes']||0,end:exam?shift(exam,-1):defaultEnd,
    en,pol,main,total:en+pol+main,theme:data['opt:theme']||'light',finish:data['opt:finish']||'glass',dir:data['opt:dir']||tracks[track].dirs[0]};
}
export function target(c,m){
  if(m<9)return null;
  const en=Math.max(0,c.en-[13,8,3,0][m-9]),pol=Math.max(0,c.pol-[9,5,0,0][m-9]),main=Math.max(0,c.main-[30,15,5,0][m-9]);
  return {en,pol,main,total:en+pol+main};
}
export const schoolBreaks={}; // Optional sample calendar, never pre-filled with a student's school dates.
export const schoolDates={};
export const termEnd=(d,c)=>c.campus&&d>='2027-06-21'&&d<='2027-06-30';
export function baseDay(d,c){
  if(holidays[d])return 'holiday';
  if(d<start)return 'before';
  if(c.exam&&(d===c.exam||d===shift(c.exam,1)))return 'exam';
  if(d>c.end)return 'after';
  if(dow(d)===0)return 'rest';
  if(c.campus&&schoolBreaks[d])return 'break';
  if(breaks.has(d))return 'break';
  if(dow(d)===6)return 'buffer';
  return 'study';
}
export const dayTypeNames={holiday:'节假日',before:'开始前',exam:'初试日',after:'计划外',rest:'周日休息',break:'放松日',buffer:'机动日',study:'学习日',light:'轻量日',free:'临时休息'};
export const canPlan=kind=>kind==='study'||kind==='buffer'||kind==='light';
export const isOff=kind=>['holiday','rest','break','free'].includes(kind);
export const restIdeas=[
 '找朋友吃顿饭，聊聊最近看的电影。','今天可以睡到自然醒，傍晚出去散散步。','带上耳机去公园，挑一条平时很少走的路。','去吃一家惦记很久的小店，给家里打个电话。','把书桌留给喜欢的小说或一部电影。','如果天气不错，去校园里拍一张喜欢的照片。','约朋友打球，或者什么也不安排。','留一段不用看时间的下午，做件自己喜欢的事。'
];
export const dayIdea=d=>restIdeas[Math.floor(diff(d,'2027-01-01')*0.71)%restIdeas.length];
export function lessonBudget(m,c,restart=false){
  const n=c.minutes||monthMins[m];return restart?Math.min(n,Math.round(n*.62/5)*5):n;
}
const readCount=[0,4,4,8,8,8,4,8,8,4,0,0,0];
const newCount=[0,20,22,26,28,25,18,15,10,0,0,0];
const mockStart={9:[13],10:[7],11:[2,12]};
export function mockInfo(m,i){
  const off=mockStart[m]?.find(s=>i>=s&&i<s+3);
  if(off===undefined)return null;
  const order=m===9?1:m===10?2:off===2?3:4;
  const sub=['pol','en','main'][i-off];
  return {order,sub,year:2023+order};
}
const eventInfo={
 '01-15':['核对初试科目和书单','打开书房的招生目录，找到 105600 中药。核对 101、201、350 与参考书作者，把能借到的书先标上。'],
 '01-22':['比较两个研究方向','各读 1 个课题组的公开介绍，记下研究问题、常用能力和毕业去向。把更想了解的一点记在当天笔记里。'],
 '02-04':['封存春节前的书签','用 3 句话写下已经会的内容、一个疑问和下一次从哪一页接上。合书过节。'],
 '02-19':['看看研究和工作的日常','选南京或上海的两则研发招聘，记录学历和技能要求。对照两个课题组，写出你想亲自了解的工作。'],
 '03-11':['完成八周方向复盘','对照首测与本周阅读正确率，比较三校专业书的覆盖度和补课时间。把更合适的学校选在设置里。'],
 '03-19':['核实目标与备选的差异','查目标学院研究方向，列出 2 条适合自己的理由和 1 条风险。换校时先查参考书，再换计划。'],
 '04-16':['写一段研究兴趣说明','用 150 字描述你做过的一项文献或数据工作。写清楚你的贡献、证据和一个还没解决的问题。'],
 '05-21':['把期末考试留在日程里','核对本学期期末、实验课和实习时间。重合的日子先标为轻量日或临时休息，再挑一件重点转移。'],
 '06-18':['检查暑假可用时间','按课程、实习和返家安排检查 7 月日历。挑出必须留白的日期，给余下学习日确定一个可长期保持的上限。'],
 '07-16':['核对学校自命题更新','从书房进入研究生院官网，看有无 2028 初试变更公告。若尚未发布，保留原计划，在 9 月再查。'],
 '08-18':['整理一页择校依据','并排写下专业课匹配度、方向、培养地点、就业去向。复核招生人数的统计口径与推免情况。'],
 '09-01':['查当届考试公告','浏览研招网和报考学校研究生院。记录正式时间或写明待发布，切勿套用上一年的日期。'],
 '09-20':['复核 2028 简章和科目','查看报名资格、英语科目、参考书和研究方向。逐项对照书房，给变化的部分加自选任务。'],
 '09-28':['登记报名与确认节点','按正式公告记录预报名、正式报名、缴费及确认时间，打开设置填写初试首日。未发布的事项留待再次核实。'],
 '10-08':['核对报名窗口与材料','在研招网、本地招生考试机构和报考点公告中确认本人适用的时间和材料。若已开放，按要求办理。'],
 '10-18':['复核志愿及缴费状态','用本人报名记录核实报考单位、专业方向、报考点及缴费。记录确认时间，证件号码无需填入轻舟。'],
 '10-25':['查看网上确认要求','只按当年报考点公告准备确认材料、查询审核结果。留意补正的截止时间。'],
 '11-01':['检查确认及补正状态','进入研招网确认本人状态。尚未到时间就按公告加任务，已办妥就在这里打勾。'],
 '11-22':['准备考试行程清单','核对初试通知和准考证下载安排，估算通勤时间，留一个备选路线。'],
 '12-01':['确认准考证下载时间','根据当年正式公告核实下载窗口、证件有效期和文具要求，开放后再打印。']
};
const tests=[0,10,10,20,20,20,20,30,0,0,0,0,0];
const ratios=[0,0,60,60,65,70,70,70,70,0,0,0,0];
const pct=(n,x)=>Math.round(n*x/5)*5;
function splitBudget(arr,limit){
  const total=sum(arr);
  if(total===limit||!arr.length)return arr;
  let remaining=limit;
  arr.forEach((v,i)=>{
    v.mins=i===arr.length-1?remaining:Math.min(remaining-(arr.length-i-1)*5,Math.max(5,pct(limit,v.mins/total)));
    remaining-=v.mins;
  });return arr;
}
const firstSyllable={natural:'结构',raw:'鉴别',form:'剂型',pharm:'机制',clinic:'功效'};
function assignCore(groups,c,m){
  const bank={};const ids=c.school.ids;
  let mainIndex=0;
  for(const list of groups){
    let last=-1;
    for(const t of list.filter(t=>t.unit)){
      const index=t.unit==='learn'?(mainIndex++%ids.length):last!==-1?(last+1)%ids.length:(mainIndex+1)%ids.length;
      last=index;const id=ids[index];(bank[id]??=[]).push(t);
    }
  }
  for(const [id,ts] of Object.entries(bank)){
    const b=books[id],all=topics(id,m);
    ts.forEach((t,j)=>{
      const idx=Math.floor(j*all.length/ts.length);
      const prev=j>0?Math.floor((j-1)*all.length/ts.length):-1;
      const end=Math.max(idx,Math.floor((j+1)*all.length/ts.length)-1);
      const top=all.slice(idx,end+1).join('、'),first=prev!==idx;
      let mode=m<=6?(first?(t.unit==='learn'?'读懂':'梳理'):'合书复述'):m<=8?(first?'专项练习':'错题复测'):m<=11?(first?'限时练习':'重做错题'):'回顾';
      const prompt=outputs[b.area][(j+m-1)%3];
      const prefix='《'+b.name+'》· '+top+'。';
      const part=m<=6?(first?'先读对应小节，遇到难点再选看一段课，视频不超过本次时间的三分之一。':'先合书回忆 5 分钟，再用教材纠正遗漏。'):
        m<12?('先限时做 '+(t.mins<=40?'3–5':'6–10')+' 道相关题或 1 道综合题。写出错因，标记一道下周再做。'):'只看自己的错题与短卡，口述 3 个最容易漏掉的得分点。';
      t.book=id;t.topic=b.tag;t.track=c.track;t.title=mode+' · '+top;
      t.detail=prefix+part+ (m<12?prompt:'')+(m<7&&['raw','ident'].includes(id)&&m>1?' 每次选 4–5 个新例子，月末按目标核对累计卡数。':'');
      delete t.unit;
    });
  }
}
function studyMonth(m,c,days){
  const ordinary=days.filter((d,i)=>!termEnd(d,c)&&!mockInfo(m,i)&&!(m===12&&diff(c.end,d)<7));
  const reads=new Map(),cnt=readCount[m],offset=readCount.slice(0,m).reduce((a,b)=>a+b,0);
  for(let k=0;k<cnt;k++)reads.set(ordinary[Math.floor(k*ordinary.length/cnt)],offset+k);
  const groups=[];
  const wordsBase=ordinary.length;
  const eTasks=ordinary.filter(d=>!reads.has(d));
  let seq=0;
  for(const [i,d] of days.entries()){
    const tasks=[];groups.push(tasks);
    const put=(slot,subject,title,mins,detail,book='',extra={})=>{
      const t={id:d+'-'+slot,date:d,origin:d,subject,title,mins,detail,book,...extra};
      tasks.push(t);return t;
    };
    const restart=d!==start&&[1,2,3].map(k=>shift(d,-k)).some(x=>holidays[x]&&(!i||days[i-1]<x));
    const budget=lessonBudget(m,c,restart);
    const mock=mockInfo(m,i),examGap=diff(c.end,d);
    if(termEnd(d,c)){
      const block=c.school.ids[i%c.school.ids.length],b=books[block];
      const enLite=[['重看 10 个常错词','把 6 月做过的词卡抽出 10 张，先看例句猜词义，再对答案。','words'],['重拆 2 个旧卷长句','用前期阅读里的 2 个句子，遮住解析标出主干，再翻译其中一句。','grammar'],['重做 3 道阅读错题','翻出前期真题，写下每道题的定位句和一个干扰项的错处。','paper']][i%3];
      put('retain','en',enLite[0],30,enLite[1]+' 今天不学新词。',enLite[2]);
      put('old','main',b.tag+' · 复习一轮错题',60,'从《'+b.name+'》的错题中抽 3 道，合书回答，再把遗忘点写回上一轮笔记。有校内考试时直接切换到轻量日。',block,{track:c.track});
      continue;
    }
    if(examGap<7){
      const pick=Math.max(0,examGap);
      if(pick===0){
        put('pack','plan','核对证件、路线与出发时间',20,'逐项对照准考证上的考点、场次和物品要求。把需要的证件、准考证、文具放好。另设起床闹钟。');
        put('end','plan','收好资料，提前结束复习',10,'看一眼次日清单，确认交通预案。其余时间放松，按平时作息休息。');continue;
      }
      put('en','en',pick<3?'回看作文提纲与熟词':'过一遍错句与写作提纲',25,'读一篇自己改过的作文，口述开头和结尾。只看熟悉的材料。','paper');
      put('core','main','抽查 '+c.school.ids.map(id=>firstSyllable[books[id].area]).join('、'),45,'每本主书只抽一张最容易错的卡。说清关键词，再看笔记，不做整套新卷。',c.school.ids[0],{track:c.track});
      put('pol','pol','合书说出 3 组分析题要点',30,'材料在问什么、用哪个原理、如何落到材料。回看当季内容，不无限扩充。','finalpol');
      put('pack','plan',pick<=2?'检查行程，早点休息':'核实准考证和考场信息',15,'以正式准考证及考点公告为准。确认出门时间，留出绕行余量。');
      splitBudget(tasks,Math.min(budget,pick<3?60:pick<5?100:145));continue;
    }
    if(mock){
      const {order,sub,year}=mock;
      const labels={en:'英语一 · '+year+' 年留卷',main:'350 · 第 '+order+' 套校本模拟',pol:'政治 · 第 '+order+' 套模拟'};
      const intros={en:'取 '+year+' 年英语一整卷（若已做过，换用同难度未见卷）。按正式顺序写完两篇作文。',main:'用目标校公开样题、合法取得的同校往年卷，或按其最新范围组卷。按 300 分计，记录自组卷口径。',pol:'用当年大纲配套卷，未出版则选覆盖已学模块的完整练习卷。主观题写要点再按参考答案估分。'};
      const time=Math.min(budget,180);
      put('mock',sub,labels[sub],time,intros[sub]+(time<180?' 当前时长不足 180 分钟，先做部分题，另找完整时段再测。勿将分项练习当作整卷分数。':' 独立计时 180 分钟，中途不翻书。'),sub==='en'?'paper':sub==='pol'?(m>10?'finalpol':'polbook'):'',{track:c.track,round:order});
      if(budget>180)put('check',sub,'核分，写下 3 个主要失分点',Math.min(60,budget-180),'按一致标准估分，主观题注明自评。点当天的试卷任务，选择「记录成绩」。从同一轮的三张试卷分别录入，系统会算出总分。');
      if(budget>240)put('fix','plan','选 1 道典型错题重做',Math.min(budget-240,40),'写下正确解法与上次失分原因，隔一个学习日再次回忆。其余时间留给休息。');
      continue;
    }
    const wordN=Math.max(5,Math.round(newCount[m]*Math.min(1,budget/165)));
    const lex=m<9?'新词 '+wordN+' 个，复习旧词':m===12?'抽查 25 个高频错词':'复习 40 个易混词';
    put('word','en',d===start?'学 20 个核心词':lex,25,
      d===start?'用《红宝书》必考词起步。先遮住释义自测，把不熟的 20 个词抄进词卡，各留一个真题里的常见义。':
      m<9?'从《红宝书》上次书签接着学，先必考词再基础词。回看第 1、3、7 个学习日前的错词，每次最多 30 个。抽 10 个，认识 8 个即可。若旧词不稳，今天只复习。':
        '遮住中文，从近期真题和写作错词中抽查。说出句中义，再对照原文。把仍不熟的词留下，其余移出错词表。','words');
    if(reads.has(d)){
      const n=reads.get(d),yy=2010+Math.floor(n/4),num=n%4+1;
      put('en','en',yy+' 年阅读 · Text '+num,50,'英语一 '+yy+' 年阅读 A 节第 '+num+' 篇。先用 '+(m<3?25:m<6?22:18)+' 分钟独立做 5 题，保留首次得分。再给每道题画出原文证据，拆 2 个长句，只听错题对应的讲解。','paper');
    }else{
      const a=englishRoute[m],p=Math.max(0,eTasks.indexOf(d)),j=Math.min(a.length-1,Math.floor(p*a.length/Math.max(1,eTasks.length))),top=a[j];
      const writing=/作文|写作|书信|应用文|论证|图画/.test(top);
      const first=p===0||Math.floor((p-1)*a.length/Math.max(1,eTasks.length))!==j;
      let inst=m<=3?'用《句句真研》对应专题，先学例句，再独立拆 3 句真题。标主谓、括从句、写中文大意，给错处标记原因。':
        writing?'从做过的真题挑 1 道。先写提纲，再限时成文。对照范文改 3 处表达，合书重写 1 段。':
        top.includes('翻译')?'从旧卷中选 3 句，圈出逻辑词与指代，独立翻译后对照解析，改掉漏译或误译。':
        '从已做年份抽 1 组题，按题型练习并订正。新题型、完形优先用尚未练过的部分。阅读写出证据和干扰项区别。';
      put('en','en',(first?'':'复练 · ')+top,50,inst+(first?'':' 本次换一组材料，先回忆上一次的错误。'),m<=3?'grammar':'paper');
    }
    const isTest=i===days.length-1&&m<=8;
    const closing=m===12&&i===ordinary.length-1;
    if(isTest){
      put('core','main',m===1?'350 摸底 · 10 道基础题':m===8?'350 半卷 · 90 分钟':'350 闭卷自测 · '+tests[m]+' 题',
       m===8?90:70,
       (m===8?'从各主书练习里自组 150 分半卷，90 分钟内完成。保留首次记录，训练目标 105 分。':
       '从本月各门主书的章末题或对应习题选 '+tests[m]+' 道，每个模块都要覆盖。合书限时做，分清会做、猜对和没学过。'+(m===1?'第一次只记录分数和最薄弱的两项。':'训练参考正确率 '+ratios[m]+'%。'))+' 去「目标」记一次自测，写下需要复习的章节。','',{track:c.track});
    }else{
      put('core','main','',m<=2?70:95,'','',{unit:'learn'});
    }
    const event=eventInfo[d.slice(5)];
    if(event)put('supp','plan',event[0],d===start?35:30,event[1]);
    else if(isTest||closing)put('supp','plan',m===1?'记下首次成绩与薄弱项':'对照月目标，做一次复盘',30,
      '按实际完成情况勾选月目标。把本月做过的英语阅读首次成绩合计，另记专业抽测分。若连续两次没达标，下一周先减一次新课，把时间给失分最多的一项。');
    else if(m>=7&&m<=8&&seq%5===3){
      const wm=seq%10===3?'小作文':'大作文';
      put('supp','en',wm+' · 限时写一篇',40,'从 2010–2022 年试卷中选一道未写过的题，写成完整文章。对照真题要求和参考表达修改，再重写最弱的一段。','paper');
    }else if(m===3&&i===days.length-2){
      put('supp','en','长难句结课自测 · 10 句',40,'从近两个月的阅读里随机挑 10 句，独立标记主干、从句和逻辑。以至少 8 句主干正确为目标。','grammar');
    }else put('supp','main','',m<7?45:60,'','',{unit:'review'});
    if(m>=7){
      const a=polRoute[m],p=Math.min(a.length-1,Math.floor(seq*a.length/Math.max(1,wordsBase))),top=a[p];
      const second=seq>0&&Math.floor((seq-1)*a.length/Math.max(1,wordsBase))===p;
      put('pol','pol',(second?(seq%2?'复练 · ':'订正 · '):'')+top,m>=10?65:50,m<10?
        '按当季大纲在《精讲精练》中找到对应内容。'+(second?'不翻书先做 12 道相关选择题。':'先读框架或看一小节强化课，再做 8 道配套选择。')+' 对照《1000题》解析，给错项补一句原因。':
        m<11?'限时完成 15 道同专题选择，订正错项。再选 1 道分析题，列出问题、原理和材料依据。':
        '按当季资料完成 1 组选择或 1 道分析题。先合书写得分点，核对答案后只留 3–5 个提示词。尚未出版的新卷用已备材料替代。',m>10?'finalpol':'polbook');
    }
    seq++;
    splitBudget(tasks,budget);
    if(isTest&&m===8&&budget>=180){
      const core=tasks.find(t=>t.id.endsWith('core'));
      core.mins=90;splitBudget(tasks.filter(t=>t!==core),budget-90);
    }
    if(budget<150){
      for(const t of tasks){
        if(t.subject==='plan')continue;
        if(t.id.endsWith('-word')){t.title='复习 10 个核心词';t.detail='只回看最近标记的 10 个词，合书复述句中义。初次学习先做 10 张词卡。'}
        else if(t.subject==='pol')t.detail='回忆本专题 3 个概念，再做 3 道选择题。到时停止。';
        else if(t.subject==='en')t.detail='按标题定位材料。阅读只做 5 道题并圈出错题。语法或翻译只做 1 句，写作只写 1 段。到时停止。';
        else if(isTest&&t.subject==='main'){t.title='350 短测 · 5 题';t.detail='时长已缩短。抽 5 道当月基础题，合书作答并订正，单独记录正确数。'}
      }
    }
  }
  assignCore(groups,c,m);
  for(const arr of groups)for(const t of arr)if(t.book&&t.subject==='main'&&t.mins<32)t.detail='《'+books[t.book].name+'》选本专题的 1 个小节。读一个例子，合书说清 2 点并写下 1 个问题，时间到就停。';
  return groups;
}
let cached,cacheKey;
function baseline(c){
  const key=[c.track,c.minutes,c.end,c.exam,c.campus].join('/');
  if(key===cacheKey)return cached;
  const base={};
  for(const m of monthsArray){
    const ds=monthDates[m].filter(d=>baseDay(d,c)==='study'),plan=studyMonth(m,c,ds);
    for(const ts of plan)for(const t of ts)base[t.id]=t;
  }
  cached=base;cacheKey=key;return base;
}
const slotOrder=['word','retain','en','core','old','supp','pol'];
export function schedule(data){
  const c=config(data), base=baseline(c),calendar={},idSet=new Set(Object.keys(base));
  for(const k in data)if(k.startsWith('task:')||k.startsWith('done:'))idSet.add(k.slice(5));
  for(const d of dates){
    const baseType=baseDay(d,c),mood=data['mood:'+d];
    const kind=['study','buffer'].includes(baseType)?mood==='rest'?'free':mood==='light'?'light':baseType:baseType;
    calendar[d]={date:d,base:baseType,kind,holiday:holidays[d],campusBreak:c.campus?schoolBreaks[d]:'',campusNote:c.campus?(schoolDates[d]||(termEnd(d,c)&&baseType==='study'?'学期末保护时间 · 今天只复习 90 分钟，不开新课。':'')):'',shifted:shifted.includes(d.slice(5)),tasks:[],paused:[],skipped:[],n:0,checked:0,mins:0,doneMins:0};
  }
  const all={};const tasksByMonth=Array.from({length:13},()=>[]);
  for(const id of idSet){
    const done=data['done:'+id],edit=data['task:'+id];
    const src=done||edit||base[id];if(!src)continue;
    const item={...src,done:!!done,custom:id.startsWith('u'),edited:!!edit,moved:src.date!==src.origin};
    const dy=calendar[item.date];if(!dy)continue;
    all[id]=item;
    if(!item.done&&data['skip:'+id]){dy.skipped.push(item);continue}
    if(!item.done&&!canPlan(dy.kind)){dy.paused.push(item);continue}
    dy.tasks.push(item);
  }
  for(const d of dates){
    const dy=calendar[d];
    if(dy.kind==='light'){
      const keep=dy.tasks.find(t=>!t.done&&t.mins<=35&&!t.moved)||dy.tasks.find(t=>!t.done&&t.mins<=45);
      const completed=dy.tasks.filter(t=>t.done);
      const retain=completed.length?null:keep;
      dy.paused.push(...dy.tasks.filter(t=>!t.done&&t!==retain));
      dy.tasks=dy.tasks.filter(t=>t.done||t===retain);
    }
    dy.tasks.sort((a,b)=>(a.moved||a.custom?10:slotOrder.indexOf(a.id.split('-').at(-1)))-(b.moved||b.custom?10:slotOrder.indexOf(b.id.split('-').at(-1))));
    dy.checked=dy.tasks.filter(t=>t.done).length;
    dy.n=dy.tasks.length;dy.mins=sum(dy.tasks);dy.doneMins=sum(dy.tasks.filter(t=>t.done));
    tasksByMonth[month(d)].push(...dy.tasks);
  }
  const stats=monthsArray.map(m=>{
    const ts=tasksByMonth[m],ds=monthDates[m].filter(d=>d>=start&&d<=c.end).map(d=>calendar[d]);
    return {m,done:ts.filter(t=>t.done).length,total:ts.length,minutes:sum(ts.filter(t=>t.done)),days:ds.filter(x=>x.n>0).length,
      rest:ds.filter(x=>isOff(x.kind)&&!x.n).length,buffer:ds.filter(x=>x.kind==='buffer'&&!x.n).length,
      active:ds.filter(x=>x.n&&x.checked===x.n).length,goals:goals(data,m,c)};
  });
  const marks=Object.entries(data).filter(([k])=>k.startsWith('mark:')).map(([k,v])=>({...v,key:k})).concat(autoRounds(data,c.track)).sort((a,b)=>b.date.localeCompare(a.date)||b.key.localeCompare(a.key));
  return {calendar,stats,c,marks,all,base};
}
export function frozen(t,d=t.date){
  const {id,origin,subject,title,mins,detail,book,topic,track}=t;
  return {id,date:d,origin:origin||t.date,subject,title,mins,detail,book:book||'',...(topic?{topic}:{}),...(track?{track}:{}),...(t.round?{round:t.round}:{})};
}
export function bufferPlan(items,plan,source,onlyFutureAfter=source) {
  const used={},patch={},slots=[],left=[];
  for(const item of [...items].sort((a,b)=>Number(b.subject==='main')-Number(a.subject==='main')||b.mins-a.mins)){
    const dest=dates.find(d=>{
      const x=plan.calendar[d];
      return d>onlyFutureAfter&&d>source&&diff(d,onlyFutureAfter)<=28&&x.kind==='buffer'&&(used[d]||0)+x.mins+item.mins<=120;
    });
    if(!dest){left.push(item);continue}
    used[dest]=(used[dest]||0)+item.mins;
    patch['task:'+item.id]=frozen(item,dest);
    slots.push({item,dest});
  }
  return {patch,slots,left};
}
export function goals(data,m,c=config(data)){
  const raw=[];
  function push(id,subject,label,title,book=''){raw.push({id:m+'-'+id,subject,label,title,book})}
  push('en','en','英语一',enGoals[m]);
  if(m<=8){
    for(const id of c.school.ids){
      const b=books[id];
      let txt=coreMilestones[b.area][m-1];
      if(id==='prep'&&m===6)txt='完成 20 章首轮，补齐稳定性、有效性与研发设计';
      if(id==='nat'&&m===6)txt='通读完主书，默画目录并从 10 个结构中辨对 8 个';
      push(id,'main',b.name,txt,id);
    }
  }else{
    const score=target(c,m);
    push('main-'+c.track,'main','中药 350',m<12?'按'+c.school.short+'范围完成 '+(m===11?'2':'1')+' 套整卷，争取 '+score.main+'/300，逐题写出可追回的分数':'把每本主书压成 1 张易错清单，核对最后两轮模拟的薄弱项');
  }
  if(m>=7)push('pol','pol','政治',polGoals[m]);
  push('agenda','plan','本月复盘',checkpoint[m]);
  const extras=Object.keys(data).filter(k=>k.startsWith('extra:'+m+'-')).map(k=>({id:k.slice(6),subject:'extra',label:'自定目标',title:data[k],custom:true}));
  return [...raw,...extras].map(g=>({...g,title:data['goal:'+g.id]||g.title,done:!!data['hit:'+g.id]}));
}

export function saturdayChoices(plan,date){
  const day=plan.calendar[date];
  if(!day||day.kind!=='buffer'||day.mins>=120)return [];
  const options=[];
  for(let i=1;i<=5;i++){
    const old=plan.calendar[shift(date,-i)];
    if(!old||old.base!=='study')continue;
    for(const t of [...old.tasks,...old.paused]){
      if(!t.done&&t.mins+day.mins<=120)options.push(t);
    }
  }
  return options;
}
export function linkedScoreKey(t){
  if(!t)return '';
  const p=t.subject==='en'&&t.title.match(/^(20\d{2}) 年阅读 · Text ([1-4])$/);
  if(p)return 'mark:reading-'+p[1]+'-'+p[2];
  if(t.round&&t.track&&t.mins>=180&&['en','main','pol'].includes(t.subject))return 'mark:mock-'+t.track+'-'+t.round+'-'+t.subject;
  if(t.subject==='main'&&t.track&&t.id.endsWith('-core')&&t.title.startsWith('350 '))return 'mark:quiz-'+t.track+'-'+t.id;
  return '';
}
export function autoRounds(data,track){
  const rows=[];
  for(const round of [1,2,3,4]){
    const prefix='mark:mock-'+track+'-'+round+'-';
    const subjects=['en','pol','main'];
    const subs=subjects.map(code=>data[prefix+code]);
    if(subs.some((s,i)=>!s||s.subject!==subjects[i]||s.max!==[100,100,300][i]))continue;
    const date=subs.map(s=>s.date).sort().at(-1);
    rows.push({title:'第 '+round+' 轮模拟 · 三科合计',date,key:'sum-'+track+'-'+round,subject:'total',auto:true,round,
      score:Math.round(subs.reduce((n,v)=>n+v.score,0)*10)/10,max:500,comment:'英语 '+subs[0].score+' · 政治 '+subs[1].score+' · 专业 '+subs[2].score,
      subs:subs.map((s,i)=>({...s,key:prefix+subjects[i]}))});
  }
  return rows;
}

