// Neutral opt-in example; never contains a real itinerary, booking or travel budget.
export const key='memo:travel:trip:';
export const visible=d=>d[key+'visible']==='1';
export const defaultStart='2027-06-01';
export function departure(data){
 const d=data[key+'start'];
 if(!/^2027-\d\d-\d\d$/.test(d||''))return defaultStart;
 const x=new Date(d+'T12:00:00Z');
 return Number.isFinite(+x)&&x.toISOString().slice(0,10)===d?d:defaultStart;
}
export const links={guide:['领事服务网（如涉境外旅行）','https://cs.mfa.gov.cn/']};
export const phases=[
 ['先做好计划',null,[
 ['passport','核对所需证件','按目的地及交通方式核对证件。'],['valid','确认有效期','核对官方要求，不记录证件号码。'],['dates','确认可用日期','按课程和工作安排留出时间。'],['card','准备支付方式','核对费用与备用方法。'],['swim','评估健康与体力','选择适合自身条件的活动。'],['watch','比较交通方案','核对官方时刻、总价和退改。']]],
 ['行程确定后',-45,[
 ['flight','安排往返交通','核对姓名、时间和退改条件。'],['stay','安排住宿','确认到达时间和取消条款。'],['cover','核对保险','结合实际活动核对承保条款。'],['dive','安排主要活动','检查开放时间和安全条件。'],['club','准备替代活动','天气不合适时可更改。'],['penida','安排当地交通','核对路线和运营情况。'],['transfer','确认接送','保存必要联络方式。']]],
 ['出发前两周',-14,[
 ['policy','核对目的地要求','以官方公告为准。','guide'],['visa','如适用，核对签证或许可','不要仅依据示例。'],['levy','核对相关费用','保存必要凭证。'],['money','核对支付与现金预算','费用因地区和银行而异。'],['sim','安排通信','核对设备与套餐兼容性。'],['apps','准备所需工具','离线保存地图和必要信息。'],['review','安排学习交接','预留学习机动日。']]],
 ['收拾行李',-5,[
 ['adapter','电源转换器（如需）','核对目的地电压和插座。'],['cable','设备与充电线','逐一试充。'],['power','便携电源','按承运人规定收纳。'],['swimsuit','活动所需衣物','根据活动安排。'],['clothes','换洗衣物','考虑天气及洗衣条件。'],['temple','外套及合适着装','根据场所要求准备。'],['shoes','合适的鞋','选择舒适可靠的款式。'],['waterproof','收纳袋','保护必要物品。'],['sun','户外用品','根据天气准备。'],['mosquito','防护用品','遵守交通安全规定。'],['care','个人用药','保留包装与必要证明。'],['emergency','保存求助信息','仅在私人设备保存联络信息。']]],
 ['最后两天',-2,[
 ['declaration','核对出发前手续','以官方规则为准。'],['copies','离线保存必要凭证','勿把敏感号码填入公开示例。'],['agent','复核交通与住宿','检查实际订单。'],['carry','检查随身包','核对证件、设备与必要物品。']]]
];
export const days=[['出发','出发地','确认交通与到达安排。'],['适应环境','目的地','安排休息及附近活动。'],['主要活动','目的地','按已确认的安排进行。'],['灵活安排','目的地','保留天气和交通调整时间。'],['文化体验','目的地','选择公开开放场所。'],['换宿或探索','目的地','提前核对交通。'],['休闲与学习','目的地','可留少量复习时间。'],['整理返程','目的地','核对返程时间。'],['返回','出发地','完成返程后安排休息。']];
export const expenses=[['air','往返交通',0],['stay','住宿',0],['food','餐饮',0],['car','当地交通',0],['entry','证件及手续',0],['boat','交通体验',0],['club','活动一',0],['dive','活动二',0],['art','文化体验',0],['insurance','保险',0],['sim','通信',0],['other','其他',0]];
export const checked=(data,id)=>(data[key+'check:'+id]??'0')==='1';
export function progress(data){
 const extra=Object.keys(data).filter(k=>/^memo:travel:trip:add:[a-z0-9]{1,40}$/.test(k)&&typeof data[k]==='string'&&data[k].length<=50).sort().map(k=>['extra-'+k.split(':').at(-1),data[k]]);
 const sections=extra.length?[...phases,['自己添加',null,extra]]:phases;
 const tasks=sections.flatMap(s=>s[2]),pending=tasks.filter(t=>!checked(data,t[0]));
 return {total:tasks.length,done:tasks.length-pending.length,next:pending[0]?.[1],sections};
}
