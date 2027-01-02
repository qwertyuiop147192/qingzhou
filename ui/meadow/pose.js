/* Right handed, +Y toward the front of the garden, Z upward. */
const {sin,cos,exp,PI}=Math;
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const pulse=(x,w)=>exp(-x*x/(w*w));
const flat=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t));
function tr(x,y,z,yaw=0,pitch=0,roll=0,sx=1,sy=sx,sz=sx){
  const c=cos(yaw),s=sin(yaw),p=cos(pitch),q=sin(pitch),r=cos(roll),v=sin(roll);
  return [sx*c*p,sx*s*p,-sx*q,0,sy*(c*q*v-s*r),sy*(s*q*v+c*r),sy*p*v,0,
    sz*(c*q*r+s*v),sz*(s*q*r-c*v),sz*p*r,0,x,y,z,1];
}
function join(a,b){
  const out=Array(16);
  for(let i=0;i<16;i+=4)for(let r=0;r<4;r++)out[i+r]=a[r]*b[i]+a[4+r]*b[i+1]+a[8+r]*b[i+2]+a[12+r]*b[i+3];
  return out;
}
function bound(t,start,duration,height){
  const u=(t-start)/duration,inside=u>0&&u<1;
  const lift=inside?4*u*(1-u):0;
  const crouch=.86*pulse(u+.16,.16)+pulse(u-1.085,.165);
  const push=inside?sin(PI*u):0;
  return {move:Math.min(1,Math.max(0,u)),z:lift*height,crouch,
    pitch:inside?-.28*cos(u*PI)*Math.sqrt(lift):0,stretch:push,lag:inside?sin(2*PI*u):0};
}
export function posture({time=0,x=176,empty=false,still,pose,greet=0}){
  const t=pose?.t??(time%16);
  const route=pose?.route;
  const greeting=greet>0&&greet<1.89?flat(greet,0,.23,1.28,1.89):0;
  const nibble=(1-greeting)*(flat(t,1.32,2.18,4,4.94)+flat(t,7.1,7.91,9.45,10.31)+flat(t,13.7,14.34,14.65,15.48));
  const grass=pose?.graze??(empty?.3:nibble*(1-(route?.run||0)));
  const bite=grass*(.52+.48*cos(12.6*t));
  const turn=flat(t,10.32,11.55,13.79,15.42);
  const right=x>=680||empty;
  const mirror=route?.mirror??(right?1:-1);
  const hops=[[5.17,.53,48],[5.95,.47,34],[11.58,.49,41],[12.32,.57,56]].map(args=>bound(t,...args));
  const sum=key=>route?.jump?.[key]??hops.reduce((a,b)=>a+b[key],0);
  const travel=.53*hops[0].move+.47*hops[1].move-.46*hops[2].move-.54*hops[3].move;
  const lift=empty?0:sum('z'),fold=sum('crouch'),leap=sum('stretch'),lag=sum('lag');
  const u=empty?0:travel;
  const xx=route?.x??pose?.x??(680+mirror*(-412+151*u));
  const yy=route?.y??pose?.y??(238+u*30+3*sin(.785398*t));
  const heading=.47+(PI-.94)*turn+.074*sin(t*1.178097)-leap*.2*(1-2*turn);
  const yaw=route?.yaw??pose?.yaw??(right?heading:PI-heading);
  const scale=pose?.size??1.39;
  const root=tr(xx,yy,54+lift,yaw,0,0,scale);
  const tilt=sum('pitch')+.083*grass;
  const breathe=1.12*sin(3.14159265*t);
  const bones=Array(16);
  const body=tr(0,0,39+breathe-6.5*fold-2.6*grass,0,tilt,0,1+leap*.095,1,1-.071*fold);
  bones[0]=join(root,body);
  const look=mirror*(1-2*turn);
  const earTick=(pulse(t-1.12,.126)-.46*pulse(t-1.29,.12))+(pulse(t-6.86,.09)-.51*pulse(t-7.01,.12))+.72*pulse(t-10.49,.19);
  const pitch=pose?.pitch??(-.761+.92*grass+.072*bite-.064*sin(t*2.3561945)-.08*greeting);
  const angle=pose?.turn??((1-.8*(route?.run||0))*look*(.53+.076*sin(.785398*t)-grass*.39+greeting*.39-.31*leap));
  const roll=.062*sin(t*1.5707963)+.22*greeting*sin(greet*5.1)-.085*grass;
  const head=tr(45+2*grass,0,34.6-32.8*grass-1.15*bite+1.5*cos(2.749*t)+3.2*greeting+5*leap,angle,pitch,roll);
  bones[1]=join(bones[0],head);
  const lid=Math.max(.058,1-.985*Math.max(pulse(t-.93,.069),pulse(t-4.5,.076),pulse(t-8.23,.071),pulse(t-13.48,.077)));
  for(let i=0;i<2;i++){
    const side=i?1:-1;
    const aim=.03+side*.086+.078*sin(PI*t/4*4+side)-.179*leap+lag*.118-.34*grass;
    const fanning=.24+.092*sin(t*PI*5/8+side)+.23*earTick*(i?.45:1)+.06*fold+.29*greeting;
    bones[2+i]=join(bones[1],tr(-7.2,side*13.8,22.6,.04*side,aim,-side*fanning));
    bones[4+i]=join(root,tr(-26-7*leap,side*23,30-3*fold,0,-.47*leap+lag*.33));
    bones[6+i]=join(root,tr(26+4*leap,side*15,29-2*fold,0,-.14-.78*leap+lag*.32));
    bones[8+i]=join(root,tr(27.5+14*leap-3*lag,side*14.7,5.6+5*leap,.16*side,-.1-.22*leap));
    bones[10+i]=join(root,tr(-25-16*leap-9*lag,side*23,6.5+4*leap,side*.21,-.27*leap));
    bones[13+i]=join(bones[1],tr(23.4,side*21.18,5.65,0,0,0,1,1,lid));
  }
  bones[12]=join(bones[0],tr(-60,0,7.6+4.5*leap+1.8*sin(t*4.71239)));
  bones[15]=join(bones[1],tr(.82*sin(16.10066*t),0,.86*cos(16.88606*t)+.55*bite));
  return {bones:new Float32Array(bones.flat()),xx,yy,lift,scale,yaw,mirror,t};
}

// A change across the middle is a trip to the other bank, never a teleport.
// Capture the previous stance to let rapid successive check-ins turn mid-run.
export function trail(){
  let offset=0,last=null,side,path;
  return opts=>{
    if(!opts.travel||opts.empty){
      last=side=path=null;offset=0;
      return posture(opts);
    }
    const {time,x,still}=opts;
    const target=x>=680?1:-1;
    if(still&&last&&target===side)return last;
    if(still){path=null;offset=time}
    if(!still&&last&&side!==target){
      const goal=posture({...opts,time:0,greet:0});
      const hops=Math.ceil(Math.abs(goal.xx-last.xx)/223)||1;
      path={from:last,to:goal,hops,start:time,heading:target===1?PI-.055:.055};
    }
    side=target;
    if(path){
      const {from,to,hops,start,heading}=path;
      const elapsed=time-start,span=hops*.47;
      const u=Math.max(0,Math.min(1,(elapsed-.31)/span));
      const end=.31+span;
      const depart=smooth(0,.31,elapsed);
      const arrive=smooth(end,end+.395,elapsed);
      const run=depart*(1-arrive);
      if(elapsed>=end+.4){path=null;offset=start+end+.4}
      else{
        const jump=bound(elapsed,.31+Math.min(hops-1,Math.floor(u*hops))*.47,.47,56);
        const interp=(a,b)=>a+(b-a)*u;
        const blend=depart*(1-arrive);
        const yaw=(1-depart)*from.yaw+blend*heading+arrive*to.yaw;
        const route={x:interp(from.xx,to.xx),y:interp(from.yy,to.yy)-61*4*u*(1-u),yaw,run,
           mirror:interp(from.mirror,to.mirror),jump};
        return last=posture({...opts,pose:{t:elapsed<.31?from.t:0,route}});
      }
    }
    return last=posture({...opts,time:time-offset});
  };
}

