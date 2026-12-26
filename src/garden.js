import * as T from 'three'
import {random,TAU,clamp} from './flight.js'
import {rgb,shade,tint,move,point,Wall,Leaves,Stone} from './draw.js'

// Sprays are made once from overlapping, bristle-shaped dabs. The marks turn
// with the viewer, but their position, wind and shadow are all in world space.
function leafBrush(){
  const c=document.createElement('canvas')
  c.width=512;c.height=256
  const g=c.getContext('2d'),r=random(20594)
  function dab(x,y,tilt,w,h,k,alpha){
    g.save();g.translate(x,y);g.rotate(tilt)
    g.fillStyle='rgba('+[k,k,k,alpha].join(',')+')'
    g.beginPath();g.moveTo(-w,0)
    g.quadraticCurveTo(w*.25,-h*1.4,w,0)
    g.quadraticCurveTo(w*.11,h,-w,0);g.fill()
    g.restore()
  }
  for(let kind=0;kind<2;kind++){
    const marks=[]
    for(let i=0;i<347;i++){
      let a=r(0,TAU),rad=Math.pow(r(),.63)*(1+.12*Math.sin(a*7)+.086*Math.sin(a*19))
      let x=128+kind*256+92*rad*Math.cos(a),y=131+95*rad*Math.sin(a)
      marks.push({x,y,k:Math.floor(clamp(186+r(-48,52)-.379*(y-128),80,255))})
    }
    marks.sort((a,b)=>b.y-a.y)
    for(let {x,y,k} of marks){
      const angle=r(-1.8,1.89),w=kind?r(4,12):r(5,19)
      dab(x,y,angle,w,w*(kind?1.19:.731),k,r(.71,1.01))
      for(let i=0;i<3;i++)dab(x+r(-9,9),y+r(-8,8),angle+r(-.69,.67),w*r(.25,.66),w*.29,k+31,.88)
    }
    for(let i=0;i<210;i++)dab(kind*256+r(24,230),r(23,220),r(0,TAU),r(1,5),r(1,4),r(187,255),r(.65,.94))
  }
  let tex=new T.CanvasTexture(c)
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter
  return tex
}
const vert=/* glsl */`
attribute vec3 root, hue;
attribute vec4 info;
uniform float time;
uniform vec2 breeze;
uniform mat4 sunMatrix,previousSun;
varying vec2 uv0;
varying vec3 col;
varying float deep;
varying vec3 shadowPos;
varying vec3 oldShadow;
void main(){
  vec3 v=root;
  float phase=info.z*28.+time*(1.74+.26*sin(root.x))+.24*v.z;
  float wind=sin(phase)*.13+.07*cos(time*3.2+root.y);
  v.xz+=wind*breeze*info.y*.23*(.5+uv.y);
  vec4 p=viewMatrix*vec4(v,1.);
  float a=info.z;
  vec2 q=position.xy*info.xy;
  p.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
  uv0=vec2(uv.x*.5+info.w*.5,uv.y);
  col=hue*mix(.74,1.23,uv.y+wind*.24);
  deep=-p.z;
  gl_Position=projectionMatrix*p;
  shadowPos=(sunMatrix*vec4(v+vec3(.36,.42,.23),1.)).xyz*.5+.5;
  oldShadow=(previousSun*vec4(v+vec3(.36,.42,.23),1.)).xyz*.5+.5;
}`
const frag=/* glsl */`
uniform sampler2D leaf, lightMap,previousMap;
uniform float cloud, dusk, marine,night,bright,shadowBlend;
varying vec3 col;
varying vec2 uv0;
varying float deep;
varying vec3 shadowPos;
varying vec3 oldShadow;
void main(){
  vec4 brush=texture2D(leaf,uv0);
  float alpha=brush.a*(1.-smoothstep(184.,307.,deep));
  if(alpha<.431)discard;
  float light=step(shadowPos.z-.00019,texture2D(lightMap,shadowPos.xy).r);
  if(max(abs(shadowPos.x-.5),abs(shadowPos.y-.5))>.47)light=1.;
  float before=step(oldShadow.z-.00019,texture2D(previousMap,oldShadow.xy).r);
  if(max(abs(oldShadow.x-.5),abs(oldShadow.y-.5))>.47)before=1.;
  light=mix(before,light,shadowBlend);
  vec3 c=col*(brush.r+.36)*mix(vec3(.65,.71,.886),vec3(1.12,1.03,.91),light);
  c+=vec3(.021,.044,.099)*(1.-light);
  float d=clamp((deep-11.)*.00175,0.,1.);
  c=mix(c,c*vec3(1.15,.738,.613)+vec3(.075,.018,.08),dusk);
  c=mix(c*(.79+.21*bright),col*vec3(.579,.408,.628)+vec3(.034,.079,.154),night);
  vec3 fog=mix(vec3(.32,.587,.747)+vec3(-.055,-.07,.056)*marine,vec3(.51,.421,.636),dusk);
  fog=mix(fog,vec3(.198,.211,.42),night);
  c=mix(c,fog,1.-exp(-d*(1.86+d*1.25)));
  c=mix(c,vec3(.99,.98,.92),cloud);
  gl_FragColor=vec4(c,smoothstep(.39,.71,alpha));
}`
export class Garden{
  constructor(seed){
    this.r=random('groves'+seed)
    this.blooms=new Map()
    this.pos=[];this.sizes=[];this.colors=[]
  }
  dab(x,y,s,w,h,c,j=0,angle=this.r(-1,1)){
    if(j===1){
      const k=Math.floor(s/12)
      if(!this.blooms.has(k))this.blooms.set(k,[])
      this.blooms.get(k).push({x,y,s,c:rgb(c)})
    }
    this.pos.push(x,y,-s)
    this.colors.push(...rgb(c))
    this.sizes.push(w,h,angle,j)
  }
  crown(x,y,s,w,h,col,cypress=false){
    const r=this.r,n=cypress?11:19
    for(let i=0;i<n;i++){
      const a=i*2.4,k=(i+.73)/n,t=cypress?k-.5:r(-.43,.37),u=cypress?r(.14,.796)*(1-k*.51):Math.sqrt(k)*1.04
      const px=x+Math.cos(a)*u*w,ps=s+Math.sin(a)*u*w,py=y+t*h*1.26
      const lit=(px-x)*.148+t*.48+r(.86,1.22)
      const size=w*r(.55,1.17)
      this.dab(px,py,ps,size,cypress?size*1.84:size*.91,shade(col,lit),0,cypress?r(-.22,.22):r(-1.2,1.2))
    }
  }
  bush(x,y,s,w,h,c,flower=null){
    const r=this.r
    for(let i=0;i<6;i++){
      let a=i*2.4,d=w*r(.16,.58)
      let u=x+Math.sin(a)*d,v=y+h*r(-.31,.32),z=s+Math.cos(a)*d
      this.dab(u,v,z,w*r(.69,1.14),h*r(.83,1.54),shade(c,r(.76,1.28)))
      if(flower)this.dab(u+.19,v+h*.37,z-.18,w*r(.36,.81),h*r(.47,.94),shade(flower,r(.79,1.12)),1)
    }
  }
  vine(x,y,s,length,color,across=false){
    const r=this.r
    for(let j=0;j<4;j++){
      let len=length*r(.35,1.17),drift=r(-.61,.61),side=j*.54-.8
      for(let i=0;i<len;i+=.57){
        const offset=side+i*drift*.38+Math.sin(i*3+j)*.17
        const w=r(.72,1.52)*(1-i/len*.54),a=x+(across?offset:.46),b=s+(across?-.43:offset)
        this.dab(a,y-i,b,w,w*1.34,r.pick([0x356139,0x416633,0x53692b,0x709335,0x84a93d]))
        if(r()<.66)this.dab(a+.18,y-i+.23,b-.14,w*r(.451,.94),w*r(.54,.96),shade(color,r(.78,1.36)),1)
      }
    }
  }
  make(paints,w){
    const geom=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
    for(const [key,array,n] of [['root',this.pos,3],['hue',this.colors,3],['info',this.sizes,4]])geom.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(array),n))
    geom.instanceCount=this.pos.length/3
    this.pos=this.colors=this.sizes=null
    const mat=new T.ShaderMaterial({uniforms:{...paints.uniforms,leaf:{value:leafBrush()},breeze:{value:new T.Vector2(.21+w.wind.x*.61,-w.wind.s*.47)}},vertexShader:vert,fragmentShader:frag,transparent:true,side:T.DoubleSide})
    const mesh=new T.Mesh(geom,mat)
    mesh.frustumCulled=false;mesh.renderOrder=-4
    return mesh
  }
}
