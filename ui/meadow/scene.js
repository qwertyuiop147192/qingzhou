/*!
 * Qingzhou meadow — cached floor, growing instanced leaves, sun-space shadows,
 * water refraction, and local animated wildlife. All passes share one WebGL2
 * context. Resource/link/batch helpers adapted from zanllp, moss-switch, MIT.
 * See flora.js and reference/LICENSE for full notice.
 */
import {W,H,seedGarden,GARDEN_VERTEX,LIGHT_FRAGMENT,GARDEN_FRAGMENT,SCREEN_VERTEX,SCREEN_FRAGMENT} from './flora.js';
import dryURL from './substrate-dry.webp';
import wetURL from './substrate-wet.webp';
import {createHare} from './hare.js';

const FLAT=SCREEN_VERTEX.replace('vec2(corner.x,1.-corner.y)','corner');
const ROOTS=`#version 300 es
 precision highp float;
 in vec2 coords;
 out vec4 color;
 uniform sampler2D dry,wet;
 uniform highp sampler2DShadow sun;
 uniform float front;
 void main(){
   vec2 size=vec2(1360.,432.);
   vec2 p=coords*size;
   float wave=front-p.x+11.*sin(p.y*.058+sin(p.x*.05))+3.8*cos(p.y*.143+p.x*.064);
   float life=smoothstep(-50.,48.,wave);
   vec4 dormant=texture(dry,coords);
   float light=clamp(dot(dormant.rgb,vec3(.3,.58,.12))/max(.04,dormant.a),0.,1.);
   float dapple=sin(.023*p.x+.05*p.y)*.044+.048*cos(.037*p.y-.011*p.x);
   vec3 straw=mix(vec3(.107,.164,.052),vec3(1.,.996,.642),smoothstep(.025,.86,pow(light,.79)));
   straw.g+=.045+dapple;straw.b+=.018+dapple*.24;
   dormant.rgb=mix(dormant.rgb,straw*dormant.a,.84);
   vec4 moss=mix(dormant,texture(wet,coords),life);
   vec2 v=p-vec2(680.,216.);v.x=max(abs(v.x)-480.,0.);
   float z=54.-34.*smoothstep(101.,150.,length(v));
   vec2 sunuv=(p+vec2(.48,.925)*z)/size;
   float ao=.54+.46*texture(sun,vec3(sunuv,.99-(z+1.9)/164.));
   color=vec4(moss.rgb*ao,moss.a);
 }`;
let assets;
export function images(){
  if(!assets)assets=Promise.all([dryURL,wetURL].map(url=>new Promise((ok,fail)=>{
    const i=new Image();i.onload=()=>ok(i);i.onerror=()=>fail(Error('Meadow texture'));i.src=url;
  }))).catch(e=>{assets=null;throw e});
  return assets;
}
export function scene(canvas,substrate,{scale=1,detail=true}={}){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,depth:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)throw Error('No WebGL2');
  const T=gl.TEXTURE_2D,FB=gl.FRAMEBUFFER;
  const w=Math.round(W*scale),h=Math.round(H*scale);
  const stats={growth:0,frames:0,scale,width:w,height:h};
  const release=()=>{while(disposers.length)disposers.pop()()};
    const disposers = [];
    function resource(type) {
      const object = gl['create' + type]();
      disposers.push(() => gl['delete' + type](object));
      return object;
    }
    function link(vertex, fragment) {
      const program = resource('Program');
      for (const [type, source] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
      ]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
      const uniforms = {};
      for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
        const { name } = gl.getActiveUniform(program, i);
        uniforms[name] = gl.getUniformLocation(program, name);
      }
      return { program, uniforms };
    }
    function makeBatch({data,across,along}) {
      const vao=resource('VertexArray');
      gl.bindVertexArray(vao);
      const count=data.length/32;
      // Bucket by world X so a rolling front only touches changed foliage.
      const ids=Array.from({length:count},(_,n)=>n).sort((a,b)=>data[a*32+28]-data[b*32+28]);
      const xs=Float32Array.from(ids,i=>data[i*32+28]);
      const lower=x=>{let lo=0,hi=count;while(lo<hi){const m=(lo+hi)>>>1;if(xs[m]<x)lo=m+1;else hi=m}return lo};
      const reach=across===2?43:across===4?122:92;
      const ordered=new Float32Array(data.length);
      for(let n=0;n<count;n++)ordered.set(data.subarray(ids[n]*32,ids[n]*32+32),n*32);
      const cols=across+1;
      const nv=cols*(along+1);
      const ix=new Uint32Array(6*across*along*count);
      let k=0;
      for(let n=0;n<count;n++)for(let y=0;y<along;y++)for(let x=0;x<across;x++){
        const i=n*nv+y*cols+x,j=i+cols;
        ix[k++]=i;ix[k++]=i+1;ix[k++]=j;ix[k++]=j;ix[k++]=i+1;ix[k++]=j+1;
      }
      const image=resource('Texture'),rows=Math.ceil(data.length/4096);
      const pixels=new Float32Array(4096*rows);
      pixels.set(ordered);bind(5,image);configure(gl.NEAREST);
      gl.texImage2D(T,0,gl.RGBA32F,1024,rows,0,gl.RGBA,gl.FLOAT,pixels);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,resource('Buffer'));
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      const step=6*across*along;
      return (u,min,max,cast)=>{
        const a=lower(min-reach-(cast?60:0)),b=lower(max+reach);
        if(a===b)return;
        gl.bindVertexArray(vao);
        bind(5,image,u.seedAtlas);
        gl.uniform2i(u.steps,across,along);
        gl.drawElements(gl.TRIANGLES,(b-a)*step,gl.UNSIGNED_INT,a*step*4);
      };
    }
  const bind=(unit,img,loc)=>{
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(T,img);
    if(loc!==undefined)gl.uniform1i(loc,unit);
  };
  function configure(filter=gl.LINEAR){
    gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?filter:gl.LINEAR);
    gl.texParameteri(T,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(T,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  }
  function upload(i){
    const tex=resource('Texture');bind(0,tex);configure();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    gl.texImage2D(T,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,i);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    return tex;
  }
  function target(shadow=false,depth=true,mip=false,width=w,height=h){
    const fb=resource('Framebuffer');gl.bindFramebuffer(FB,fb);
    let rgb,z;
    if(shadow){gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)}
    else{
      rgb=resource('Texture');bind(0,rgb);configure(mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
      gl.texStorage2D(T,mip?5:1,gl.RGBA8,width,height);
      gl.framebufferTexture2D(FB,gl.COLOR_ATTACHMENT0,T,rgb,0);
    }
    if(shadow||depth){
      z=resource('Texture');bind(0,z);configure(shadow?gl.LINEAR:gl.NEAREST);
      gl.texStorage2D(T,1,gl.DEPTH_COMPONENT24,width,height);
      if(shadow){
        gl.texParameteri(T,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
        gl.texParameteri(T,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
      }
      gl.framebufferTexture2D(FB,gl.DEPTH_ATTACHMENT,T,z,0);
    }
    if(gl.checkFramebufferStatus(FB)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Meadow target unavailable');
    gl.bindFramebuffer(FB,null);bind(0,null);
    return {fb,rgb,z,width,height};
  }
  function use(pass,dest=null,clear=true){
    gl.bindFramebuffer(FB,dest?.fb||null);
    gl.viewport(0,0,dest?.width||gl.drawingBufferWidth,dest?.height||gl.drawingBufferHeight);
    gl.useProgram(pass.program);
    if(clear)gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    return pass.uniforms;
  }
  function quad(){gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)}
  try {
    const light=link(GARDEN_VERTEX,LIGHT_FRAGMENT),garden=link(GARDEN_VERTEX,GARDEN_FRAGMENT);
    const roots=link(FLAT,ROOTS),water=link(FLAT,SCREEN_FRAGMENT);
    const buffers=seedGarden();
    stats.instances=buffers.map(x=>x.data.length/32);
    const batches=buffers.map(makeBatch);
    const [dry,wet]=substrate.map(upload);
    const shadow=target(true),plants=target(false,true,true),lit=target(false,false);
    const api={link,resource,makeBatch};
    const visitor=createHare({gl,api,bind,use,target,quad,scale,detail,SCREEN_VERTEX});
    stats.visitor=visitor.stats;
    let lastX=null,lastFront=null;
    function grow(front,x,velocity,empty,time){
      const full=lastX===null||empty||lastX<0;
      const left=full?0:Math.max(0,Math.floor(Math.min(front,lastFront,x,lastX)-220));
      const right=full?W:Math.min(W,Math.ceil(Math.max(front,lastFront,x,lastX)+225));
      lastX=x;lastFront=front;
      const restrict=(lo,hi)=>{
        const a=Math.max(0,Math.floor(lo*scale)),b=Math.min(w,Math.ceil(hi*scale));
        gl.scissor(a,0,b-a,h);
      };
      gl.enable(gl.SCISSOR_TEST);
      gl.enable(gl.DEPTH_TEST);
      for(const pass of [light,garden]){
        const casting=pass===light;
        const min=left-(casting?5:0),max=right+(casting?65:0);
        restrict(min,max);
        const u=use(pass,casting?shadow:plants);
        gl.uniform1i(u.lightPass,casting);
        gl.uniform4f(u.motion,x,velocity,time,0);
        gl.uniform1f(u.front,front);
        bind(0,casting?null:shadow.z,u.sunlight);
        for(const drawBatch of batches)drawBatch(u,min,max,casting);
      }
      gl.disable(gl.DEPTH_TEST);
      let u=use(roots,plants,false);
      gl.uniform1f(u.front,front);
      bind(0,dry,u.dry);bind(1,wet,u.wet);bind(2,shadow.z,u.sun);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE_MINUS_DST_ALPHA,gl.ONE);quad();gl.disable(gl.BLEND);
      // Include the full moving caustic, also when undoing a check-in.
      restrict(left-16,right+74);
      u=use(water,lit);
      bind(0,plants.rgb,u.turf);gl.generateMipmap(T);
      gl.uniform1i(u.idle,empty);
      gl.uniform1f(u.front,front);
      gl.uniform4f(u.drop,x,199,96,91);
      gl.uniform4f(u.flow,velocity,time,0,0);quad();
      gl.disable(gl.SCISSOR_TEST);
      stats.growth++;
    }
    let previous=-2;
    function draw({ratio=0,time=0,night=false,empty=false,still=false,pose,velocity=0,greet=0,travel=false,backplate=false}={}){
      const r=Math.max(0,Math.min(1,Number(ratio)||0));
      const x=empty||backplate?-470:176+1008*r;
      const front=empty?-240:r*1240+60+Math.min(0,(r-.092)*1100)+Math.max(0,(r-.915)*1100);
      const key=empty?-1:backplate?2+r:r;
      if(previous!==key||velocity||stats.wasMoving){grow(front,x,velocity,empty||backplate,time);previous=key}
      stats.wasMoving=!!velocity;
      visitor.draw({time,x,lit,plants,empty,night,still,pose,greet,travel});
      stats.frames++;
    }
    return {draw,dispose:release,stats,gl};
  }catch(e){release();throw e}
}

