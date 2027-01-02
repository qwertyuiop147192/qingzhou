/* A small field hare. Every part is a local parametric surface, with a
   deterministic coat of tapered guard hairs; no image planes or model files. */
const {sin,cos,exp,sqrt,hypot,PI}=Math;
const TAU=2*PI;
const unit=v=>{const a=hypot(...v)||1;return v.map(x=>x/a)};
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const plus=(a,b,x=1)=>[a[0]+x*b[0],a[1]+x*b[1],a[2]+x*b[2]];
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
const gaussian=x=>exp(-x*x);
const smooth=(a,b,x)=>{let t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const ivory=[1,.962,.859],milk=[1,.984,.943],biscuit=[.791,.542,.326],sand=[.893,.716,.496];
const inner=[.958,.532,.491],rose=[.74,.328,.295],ink=[.103,.063,.042];

export function makeCoat(high=true){
  const v=[],idx=[];let seed=351111;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)*2**-32);
  function vert(p,n,c,bone,kind=0){
    const i=v.length/11;
    v.push(...p,...n,...c,bone,kind);
    return i;
  }
  function surface(bone,shape,color,cols,rows,hairs=0,length=1,kind=0){
    // Longitude and area-uniform latitude allow a constant coat density.
    const f=(u,z)=>{
      const r=sqrt(Math.max(0,1-z*z)),x=cos(u)*r,y=sin(u)*r;
      return shape(x,y,z);
    };
    const cast=(u,z)=>{
      const k=Math.min(.9998,Math.max(-.9998,z));
      const p=f(u,z);
      const du=sub(f(u+.003,k),f(u-.003,k));
      const dv=sub(f(u,k+.0001),f(u,k-.0001));
      const n=unit(cross(du,dv));
      const r=sqrt(Math.max(0,1-z*z)),x=cos(u)*r,y=sin(u)*r;
      return [p,n,Array.isArray(color)?color:color(x,y,z,p)];
    };
    const start=v.length/11;
    for(let j=0;j<=rows;j++){
      const z=sin(PI*(j/rows-.5));
      for(let i=0;i<=cols;i++){
        const [p,n,c]=cast(TAU*i/cols,z);
        const a=vert(p,n,c,bone,kind);
        if(i<cols&&j<rows){
          const b=a+cols+1;
          idx.push(a,a+1,b,b,a+1,b+1);
        }
      }
    }
    const count=Math.ceil(hairs*(high?1:.45));
    for(let i=0;i<count;i++){
      const z=2*(i+rand())/count-1,u=i*2.39996323+.11*(rand()-.5);
      const [p,n,c]=cast(u,z);
      if((bone===2||bone===3)&&cos(u)>.6)continue;
      const groom=bone===1?[-.42,n[1]*.4,.15]:bone===2||bone===3?[0,.12,.76]:[-.43,n[1]*.19,-.23];
      const tip=unit(plus(plus(n,groom),[rand()-.5,rand()-.5,rand()-.5],.42));
      const along=unit(cross(tip,[rand()-.5,rand()-.5,rand()-.5]));
      const l=length*(.62+rand()*.68),w=.32+rand()*.34;
      const base=plus(p,n,-.37);
      const c0=c.map(x=>x*(.89+.155*rand())),c1=c.map(x=>Math.min(1,x*(1.02+.09*rand())));
      const a=vert(plus(base,along,-w),n,c0,bone,1);
      vert(plus(base,along,w),n,c0,bone,1);
      vert(plus(p,tip,l),unit(plus(n,tip,.1)),c1,bone,1);
      idx.push(a,a+1,a+2);
    }
    return start;
  }
  function oval(b,center,r,c,cols=14,rows=9,hairs=0,l=1,kind=0){
    surface(b,(x,y,z)=>plus(center,[x*r[0],y*r[1],z*r[2]]),c,cols,rows,hairs,l,kind);
  }
  function whisker(b,p,m,q,width,color){
    const normal=[0,0,1],right=unit(cross(normal,sub(q,p)));
    for(let i=0;i<=6;i++){
      const t=i/6,a=mix(mix(p,m,t),mix(m,q,t),t);
      const n=vert(plus(a,right,width*(1-t)),normal,color,b,4);
      vert(plus(a,right,-width*(1-t)),normal,color,b,4);
      if(i<6)idx.push(n,n+1,n+2,n+1,n+2,n+3);
    }
  }
  surface(0,(x,y,z)=>[-8+55*x+8*z-6*z*z,y*(36-7*x-2*z),40*z+2*x+4*gaussian((x+.4)/.41)*(z+.4)],
    (x,y,z)=>{
      const cap=smooth(.05,.8,z-.27*x+.08*sin(9*y));
      const patch=gaussian((x+.69)/.39)*gaussian((y-.36)/.56);
      return mix(ivory,sand,Math.min(1,cap*.69+.25*patch));
    },32,21,4000,3.4);
  surface(1,(x,y,z)=>{
    const cheek=gaussian((z+.24)/.42);
    return [x*(31+3*cheek)+Math.max(0,x)*6*gaussian((z+.27)/.28)*gaussian(y/.48)-3*z,y*(32+5*cheek-1.5*x),z*32-1.6*cheek];
  },(x,y,z)=>{
    const brow=gaussian((z-.39)/.67)*smooth(.12,.64,Math.abs(y)+.24*z);
    const blaze=gaussian(y/.31)*Math.max(0,x);
    const splash=gaussian((z-.74)/.39)*smooth(-.26,.68,-x);
    const c=mix(milk,sand,Math.max(0,Math.min(.89,.84*brow+.62*splash-.41*blaze)));
    return mix(c,[1,.777,.704],gaussian((z+.24)/.16)*gaussian((x-.67)/.22)*.54);
  },36,24,2700,2.45);
  // Rounded saddle joint and breast merge into the head and shoulders.
  oval(0,[24,0,4],[24,30,31],ivory,20,14,490,2.4);
  for(const [i,s] of [[0,-1],[1,1]]){
    surface(2+i,(x,y,z)=>{
      const f=(z+1)*.5;
      const cavity=smooth(.3,.98,x)*gaussian(y/.75)*(1-Math.pow(z,6));
      return [x*6.7-5.6*cavity-7*f*f, y*11.4*(1+.26*z)+s*f*f*4,34.5*z+33];
    },(x,y,z)=>{
      const edge=smooth(.43,.65,x-.30*gaussian((z+.76)/.18));
      return mix(mix(sand,biscuit,.14+.81*smooth(-.05,.9,z)),mix(inner,[1,.778,.725],.28+.27*z),edge);
    },24,18,510,1.65);
    // Muscular hock, foreleg, and flattened feet with a subtle toe line.
    surface(4+i,(x,y,z)=>[22*x-4*z,17.2*y,27*z-3],
      (x,y,z)=>mix(ivory,sand,.63*gaussian((z-.43)/.77)),18,12,440,2.35);
    surface(6+i,(x,y,z)=>[10*x+4*z,9.6*y,18*z-9],ivory,14,10,180,1.6);
    for(const [bone,len] of [[8+i,13],[10+i,21]]){
      surface(bone,(x,y,z)=>[len*x+6,(8.6+1.1*x)*y,z*(7.9-1.4*x)+.7],
       (x,y,z)=>mix(ivory,[.849,.703,.633],gaussian((Math.abs(y)-.36)/.115)*smooth(.4,.86,x)*.75),16,10,140,1.3);
    }
    // The entire eye group hinges with the lids. Highlights are geometry.
    oval(13+i,[0,0,0],[6.1,5.4,7.5],[.596,.376,.261],18,12,0,0,0);
    oval(13+i,[.68,s*.7,.04],[5.6,5.1,7.05],ink,20,14,0,0,2);
    oval(13+i,[4.44,s*1.65,4.51],[1.9,1.78,1.78],milk,10,8,0,0,3);
    oval(13+i,[5.15,s*3.2,-1.14],[.72,.62,.72],[.84,.85,.918],8,6,0,0,3);
    oval(15,[33.4,6.1*s,-11.25],[8.5,8.2,7.9],milk,16,12,130,1);
    whisker(15,[40.8,0,-11.8],[41.9,s*3,-16.1],[39.4,s*7,-14.4],.74,rose);
    for(let j=0;j<3;j++){
      whisker(15,[38,8*s,-9-j*1.9],[44,21*s,-7-j*3.3],[44-j*2,(31+3*j)*s,-3-j*6],.42,ivory);
    }
  }
  surface(15,(x,y,z)=>[40.8+x*3.2,(4.55+1.25*z)*y,-6.4+z*3.1],(x,y,z)=>mix(rose,inner,.4+.40*z),18,12);
  oval(12,[0,0,0],[15.8,15.8,15.4],milk,16,11,770,3.7);
  return {v:new Float32Array(v),idx:v.length/11>65534?new Uint32Array(idx):new Uint16Array(idx)};
}
