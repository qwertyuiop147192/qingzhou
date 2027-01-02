import {scene,images} from './scene.js';
import css from './meadow.css';
import dryURL from './bud.webp';
import wetURL from './bloom.webp';

const skeleton=`<style>`+css+`</style><section class="box">
 <div class="meta">
   <span class="label"></span>
   <div class="details"><span class="count"></span><span class="number"></span></div>
   <button type="button" id="motion" hidden><span><svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path/></svg></span></button>
 </div>
 <div class="art"><div class="still" aria-hidden="true"><img alt=""><img class="wet" alt=""></div>
 <canvas aria-hidden="true" hidden></canvas><button type="button" class="greet" aria-label="和小兔打招呼" hidden></button></div>
</section>`;
const bounded=n=>Number.isSafeInteger(n)&&n>0?n:0;
const pausePath='M4 2h2.6v12H4zM9.4 2H12v12H9.4z',playPath='M4 1.8 14 8 4 14.2z';
const wildlife=true;
export class Meadow extends HTMLElement{
  constructor(){
    super();
    this.attachShadow({mode:'open'}).innerHTML=skeleton;
    this.$=s=>this.shadowRoot.querySelector(s);
    this.canvas=this.$('canvas');
    this.$('.still img').src=dryURL;this.$('.wet').src=wetURL;
    this.total=0;this.done=0;this.date='';this.ratio=0;this.shown=0;this.time=0;
    this.paused=false;this.visible=false;this.tick=0;this.moving=false;this.dirty=true;
    this.generation=0;this.failed=false;this.slow=0;
    this.pref=window.matchMedia('(prefers-reduced-motion: reduce)');
    this.color=window.matchMedia('(prefers-color-scheme: dark)');
    this.$('#motion').onclick=()=>{this.paused=!this.paused;this.refresh(true)};
    this.$('.greet').onclick=()=>{if(this.canAnimate){this.hello=this.time;this.wake()}};
    this.frame=this.frame.bind(this);
    this.refresh= this.refresh.bind(this);
    this.onMode=()=>{this.dirty=true;this.refresh(true)};
    // Do not poll MediaQueryList.matches from rAF. Some WebViews consume a
    // pending change during such a read and never dispatch its event.
    this.motionChanged=e=>{this.reduced=e.matches;this.onMode()};
    this.onSize=()=>{this.dirty=true;this.wake()};
    this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.fallback(true)});
    this.canvas.addEventListener('webglcontextrestored',()=>{this.failed=false;this.refresh(true)});
  }
  get metrics(){
    return {backend:this.dataset.backend,visible:this.visible,paused:this.paused,blocked:this.blocked,static:this.reduced,
      animated:this.canAnimate,events:this.tick,frames:this.engine?.stats.frames||0,scale:this.engine?.stats.scale||0,growth:this.engine?.stats.growth||0,time:this.time};
  }
  get canAnimate(){return Boolean(this.engine&&!this.paused&&!this.reduced&&this.total>0&&!this.blocked&&this.visible&&this.isConnected)}
  set progress({checked,n,date=''}){
    n=bounded(n);checked=Math.min(n,bounded(checked));date=String(date).slice(0,24);
    const same=this.date===date&&this.total>0;
    const change=!this.readyOnce||this.total!==n||this.done!==checked||!same;
    this.readyOnce=true;this.total=n;this.done=checked;this.date=date;
    this.ratio=n?checked/n:0;
    const pct=Math.round(this.ratio*100);
    this.$('.label').textContent=(date?date+' · ':'')+'学习进度';
    this.$('.count').textContent=n?checked+' / '+n:'没有任务';
    this.$('.number').textContent=n?pct+'%':'';
    const details=this.$('.details');
    details.setAttribute('role',n?'progressbar':'status');
    details.setAttribute('aria-label',(date||'当天')+'学习进度');
    for(const [key,value] of Object.entries({valuemin:0,valuemax:100,valuenow:pct,valuetext:checked+' / '+n+'，'+pct+'%'})){
      if(n)details.setAttribute('aria-'+key,value);else details.removeAttribute('aria-'+key);
    }
    this.$('.still').style.setProperty('--right',(this.ratio===0?105:this.ratio===1?-5:100-(60+this.ratio*1240)/13.6)+'%');
    if(!change)return;
    this.moving=!!(this.canAnimate&&same&&this.ratio!==this.shown);
    if(this.moving){this.start=this.shown;this.step=0;this.elapsed=0}
    else this.shown=this.ratio;
    this.dirty=true;
    if(this.isConnected)this.refresh();
  }
  connectedCallback(){
    this.reduced=this.pref.matches;
    this.dataset.backend='static';
    if(!this.readyOnce)this.progress={checked:0,n:0};
    this.visible=!window.IntersectionObserver;
    if(window.IntersectionObserver){
      this.io=new IntersectionObserver(([a])=>{this.visible=a.isIntersecting;this.refresh()});
      this.io.observe(this);
    }
    if(window.ResizeObserver){this.ro=new ResizeObserver(this.onSize);this.ro.observe(this.$('.art'))}
    this.theme=new MutationObserver(this.onMode);
    this.theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    this.modal=new MutationObserver(records=>{
      if(records.some(r=>r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches('dialog')||n.querySelector('dialog')))))this.refresh()
    });
    this.modal.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});
    document.addEventListener('visibilitychange',this.refresh);
    this.pref.addEventListener('change',this.motionChanged);this.color.addEventListener('change',this.onMode);
    this.refresh();
  }
  disconnectedCallback(){
    this.io?.disconnect();this.ro?.disconnect();this.theme?.disconnect();this.modal?.disconnect();
    document.removeEventListener('visibilitychange',this.refresh);
    this.pref.removeEventListener('change',this.motionChanged);this.color.removeEventListener('change',this.onMode);
    this.sleep();this.generation++;this.engine?.dispose();this.engine=null;this.pending=false;this.dirty=true;
  }
  fallback(lost=false){
    this.generation++;this.failed=true;this.pending=false;this.sleep();
    if(!lost)this.engine?.dispose();
    this.engine=null;this.dataset.backend='static';this.canvas.hidden=true;this.$('.still').hidden=false;
    this.$('#motion').hidden=true;this.$('.greet').hidden=true;
  }
  refresh(force=false){
    if(!this.isConnected)return;
    const theme=document.documentElement.dataset.theme;
    this.night=theme==='dark'||(!theme&&this.color.matches);
    this.toggleAttribute('night',this.night);
    this.blocked=document.hidden||!!document.querySelector('dialog[open]');
    if(!this.visible||this.blocked){this.sleep();return}
    if(this.failed)return;
    if(!this.engine){this.init();return}
    if(this.reduced||this.paused||!this.total){
      this.moving=false;this.shown=this.ratio;this.hello=null;
      if(force===true)this.dirty=true;
    }
    const btn=this.$('#motion');
    btn.hidden=!wildlife||this.reduced||!this.total;
    btn.setAttribute('aria-label',this.paused?'播放花园动画':'暂停花园动画');
    btn.querySelector('path').setAttribute('d',this.paused?playPath:pausePath);
    this.$('.greet').hidden=!wildlife||!this.canAnimate;
    this.wake();
  }
  async init(){
    if(this.pending||this.failed)return;
    if(this.hasAttribute('static')||(navigator.deviceMemory&&navigator.deviceMemory<=2)||navigator.connection?.saveData){this.fallback();return}
    const token=++this.generation;
    this.pending=true;
    try{
      const textures=await images();
      if(token!==this.generation)return;
      this.pending=false;
      if(!this.isConnected||this.blocked||!this.visible)return;
      const width=this.$('.art').clientWidth;
      const quality=width>540?1:(width>438?.75:.625);
      this.engine=scene(this.canvas,textures,{scale:quality,detail:quality===1});
      this.dirty=true;this.refresh();
    }catch{if(token===this.generation)this.fallback()}
  }
  sleep(){cancelAnimationFrame(this.raf);this.raf=0;this.last=0}
  wake(){if(!this.raf&&this.engine&&!this.blocked&&this.visible&&(this.dirty||this.canAnimate))this.raf=requestAnimationFrame(this.frame)}
  frame(ms){
    this.raf=0;
    if(!this.isConnected||!this.visible||this.blocked||!this.engine)return;
    const dt=this.last?Math.max(0,ms-this.last):0;
    const interval=this.moving?1000/18:1000/24;
    if(!this.dirty&&dt>0&&dt<interval-1){this.wake();return}
    // Avoid a backlog on very slow or thermal-throttled renderers. A short
    // task transition or bringing the tab back must never trigger this path.
    if(this.canAnimate&&!this.moving&&!this.dirty&&dt>170&&dt<1200)this.slow++;
    else this.slow=0;
    if(this.slow>=12){this.fallback();return}
    this.last=ms;
    if(this.canAnimate)this.time+=Math.min(dt,120)*.001;
    let velocity=0;
    if(this.moving){
      this.elapsed+=dt;
      const t=Math.min(1,this.elapsed/680);
      this.shown=this.start+(this.ratio-this.start)*t*t*(3-2*t);
      velocity=(this.ratio-this.start)*6*t*(1-t)*1008/.68;
      if(dt>190||t>=1){this.shown=this.ratio;this.moving=false;velocity=0}
    }
    if(this.dirty){
      const w=Math.max(240,Math.min(1360,Math.round(this.$('.art').clientWidth*Math.min(2.65,Math.max(1.65,devicePixelRatio)))));
      if(this.canvas.width!==w){this.canvas.width=w;this.canvas.height=Math.round(w*432/1360)}
    }
    try{
      const greet=this.hello==null?0:this.time-this.hello;
      this.engine.draw({ratio:this.shown,time:this.time,night:this.night,empty:!this.total,still:!this.canAnimate,velocity,greet,travel:true});
      this.$('.greet').style.left= (this.engine.stats.visitor.x/13.6-13.5).toFixed(1)+'%';
      this.tick++;
      this.canvas.hidden=false;this.$('.still').hidden=true;this.dataset.backend='webgl2';this.dirty=false;
      if(this.canAnimate&&(this.moving||wildlife))this.wake();
    }catch{this.fallback()}
  }
}
if(!customElements.get('qz-meadow'))customElements.define('qz-meadow',Meadow);

