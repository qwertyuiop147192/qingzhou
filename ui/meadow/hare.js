/* The rabbit is rendered from real vertex buffers, twice: solar depth and
   eye colour/depth. The composite uses both terrain and animal depth. */
import {makeCoat} from './coat.js';
import {trail} from './pose.js';

const VERT=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 norm;
layout(location=2) in vec3 pigment;
layout(location=3) in vec2 group;
uniform mat4 bones[16];
uniform bool casting;
uniform vec2 center;
out vec3 world,normal,tint,local;
flat out int kind;
void main(){
  mat4 m=bones[int(group.x)];
  world=(m*vec4(pos,1.)).xyz;
  normal=normalize(mat3(m)*norm);
  local=pos;
  tint=pigment;kind=int(group.y);
  vec2 p=casting?world.xy+world.z*vec2(.48,.54):world.xy-world.z*vec2(0.,.385);
  gl_Position=vec4((p-center)/(casting?222.:196.),.98-world.z/256.,1.);
}`;
const DEPTH=`#version 300 es
precision highp float;
void main(){}`;
const FRAG=`#version 300 es
precision highp float;
in vec3 world,normal,tint,local;
flat in int kind;
uniform highp sampler2DShadow sun;
uniform vec2 caster;
out vec4 color;
float random(vec3 p){
 p=fract(p*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float sunlight(vec3 p,float d){
  vec2 uv=.5+(p.xy+p.z*vec2(.48,.54)-caster)/444.;
  float cmp=.99-(p.z+1.72+2.12*(1.-d))/512.;
  vec2 q=vec2(-.0016,.0015);
  float light=0.;
  for(int i=0;i<5;i++){
    light+=texture(sun,vec3(uv+q,cmp));
    q=mat2(-.73737,.67549,-.67549,-.73737)*q;
  }
  return .2*light;
}
void main(){
  vec3 sunDir=normalize(vec3(-.48,-.54,1.));
  vec3 eye=normalize(vec3(0.,.385,1.));
  vec3 n=normalize(normal);
  float diffuse=max(0.,dot(n,sunDir));
  float sky=clamp(.5+.5*n.z,0.,1.);
  float vis=sunlight(world,diffuse);
  float ao=mix(.69,1.,smoothstep(48.,94.,world.z));
  float edge=pow(1.-max(0.,dot(n,eye)),2.8);
  float halfV=max(0.,dot(n,normalize(sunDir+eye)));
  vec3 c=tint;
  if(kind==2){
    c*=.5+.61*sky;
    c+=vec3(.125,.074,.034)*max(0.,1.-sky)*2.;
    c+=vec3(.22,.249,.276)*pow(halfV,30.)+.118*edge;
  }else if(kind==3){c=tint;}
  else{
    float grain=random(floor(local*2.2));
    float tuft=random(floor(local*vec3(.46,1.29,.85)));
    vec3 ambient=mix(vec3(.316,.338,.186),vec3(.543,.579,.624),sky);
    vec3 direct=vec3(1.057,.989,.876)*(.145+.414*diffuse)*vis;
    float warm=pow(max(0.,dot(-n,sunDir)),2.)*.096;
    vec3 sheen=vec3(1.,.926,.786)*(.11*edge+.044*pow(halfV,12.))*vis;
    c=c*ao*(ambient+direct+vec3(warm,warm*.55,warm*.38))*(.923+.091*grain+.061*tuft)+sheen;
    c-=.37*max(c-.868,vec3(0.));
    if(kind==1)c+=.024;
    if(kind==4)c=mix(c,vec3(.875,.838,.712),.55);
  }
  color=vec4(c,1.);
}`;
const COMPOSE=`#version 300 es
precision highp float;
in vec2 coords;
uniform sampler2D garden,guest;
uniform highp sampler2D terrainZ,guestZ;
uniform highp sampler2DShadow sun;
uniform vec2 camera,caster,center;
uniform bool night;
uniform float lift;
out vec4 color;
float groundShadow(vec2 p,float z){
  vec2 uv=.5+(p+z*vec2(.48,.925)-caster)/444.;
  if(any(greaterThan(abs(uv-.5),vec2(.495))))return 1.;
  float cmp=.99-(z+1.65)/512.;
  vec2 q=vec2(-.65,.77)*(.0035+lift*.0001);
  float d=0.;
  for(int i=0;i<7;i++){
    d+=texture(sun,vec3(uv+q,cmp));
    q=mat2(-.834,.764,-.764,-.834)*q;
  }
  return d/7.;
}
void main(){
  vec2 p=coords*vec2(1360.,432.);
  vec4 bed=texture(garden,coords);
  if(abs(p.x-center.x)<258.){
    float z=max(54.,(.99-texture(terrainZ,coords).r)*164.);
    vec2 uv=(p-camera)/392.+.5;
    vec2 to=(p-center+vec2(0.,18.))/vec2(77.,46.);
    float contact=.48*exp(-dot(to,to))*(1.-.78*smoothstep(0.,52.,lift));
    float shade=groundShadow(p,z);
    bed.rgb*=(1.-contact)*mix(vec3(.5,.535,.554),vec3(1.),shade);
    if(all(lessThan(abs(uv-.5),vec2(.499)))){
      vec4 animal=texture(guest,uv);
      float az=(.99-texture(guestZ,uv).r)*512.;
      float up=az>0.?smoothstep(z-2.,z+1.,az):1.;
      animal*=up;
      bed=animal+bed*(1.-animal.a);
    }
  }
  if(night)bed.rgb*=vec3(.818,.908,.985);
  color=bed;
}`;
export function createHare({gl,api,bind,use,target,quad,detail,SCREEN_VERTEX}){
  const fur=makeCoat(detail);
  const shadow=api.link(VERT,DEPTH);
  const coat=api.link(VERT,FRAG);
  const finish=api.link(SCREEN_VERTEX,COMPOSE);
  const size=detail?512:348;
  const sunlight=target(true,true,false,size,size);
  const camera=target(false,true,false,size,size);
  const vao=api.resource('VertexArray');
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,api.resource('Buffer'));
  gl.bufferData(gl.ARRAY_BUFFER,fur.v,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,api.resource('Buffer'));
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,fur.idx,gl.STATIC_DRAW);
  for(let i=0;i<4;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,i===3?2:3,gl.FLOAT,false,44,i*12);
  }
  gl.bindVertexArray(null);
  const index=fur.idx.BYTES_PER_ELEMENT===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT;
  const count=fur.idx.length;
  const stats={triangles:count/3,vertices:fur.v.length/11,size};
  const walk=trail();
  function draw(opts){
    const {lit,plants,night}=opts;
    const {bones,xx,yy,lift}=walk(opts);
    stats.x=xx;stats.y=yy;stats.lift=lift;
    const sx=xx+.48*(122+lift),sy=yy+.54*(122+lift);
    const cx=xx,cy=yy-.385*(122+lift);
    gl.enable(gl.DEPTH_TEST);gl.bindVertexArray(vao);
    for(const pass of [shadow,coat]){
      const light=pass===shadow;
      const u=use(pass,light?sunlight:camera);
      gl.uniformMatrix4fv(u['bones[0]'],false,bones);
      gl.uniform2f(u.center,light?sx:cx,light?sy:cy);
      gl.uniform1i(u.casting,light);
      if(!light){
        gl.uniform2f(u.caster,sx,sy);bind(0,sunlight.z,u.sun);
      }
      gl.drawElements(gl.TRIANGLES,count,index,0);
    }
    gl.disable(gl.DEPTH_TEST);
    const u=use(finish);
    bind(0,lit.rgb,u.garden);bind(1,camera.rgb,u.guest);bind(2,plants.z,u.terrainZ);
    bind(3,camera.z,u.guestZ);bind(4,sunlight.z,u.sun);
    gl.uniform2f(u.camera,cx,cy);gl.uniform2f(u.caster,sx,sy);gl.uniform2f(u.center,xx,yy);
    gl.uniform1i(u.night,night);gl.uniform1f(u.lift,lift);
    quad();
  }
  return {draw,stats};
}
