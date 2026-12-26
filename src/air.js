import {Fleet,Residents,Porpoises,gondolas,swell,rollers} from './harbor.js'
import * as T from 'three'
import {TAU,PI,random,clamp,ease,lerp,distance,windAt} from './flight.js'
import {Ink,point,move,shade,tint,rgb,Canvas} from './draw.js'

const cloudVertex=/* glsl */`
attribute vec4 spread;
attribute vec3 center;
varying vec2 texcoord;
varying vec3 worldRay;
varying vec3 params;
uniform float time;
uniform vec2 drift;
void main(){
  vec3 origin=center;
  if(spread.w<1.5){
    origin+=cameraPosition;
    origin.x+=20.*sin(time*.019+spread.z*5.);
  }else{
    origin.xz+=drift*sin(time*.09+spread.z*2.)*3.5;
  }
  vec4 v=viewMatrix*vec4(origin,1.);
  // The fragment falloff is exactly zero here. Cull the entire wisp
  // before rasterization, especially when flying through the cloud bank
  // and a single transparent billboard can cover the whole display.
  if(spread.w>1.5&&(v.z>=-13.||v.z<=-423.)){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  v.xy+=position.xy*spread.xy;
  worldRay=v.xyz*mat3(viewMatrix);
  texcoord=uv;
  params=vec3(spread.zw,-v.z);
  gl_Position=projectionMatrix*v;
}
`
const cloudFrag=/* glsl */`
varying vec2 texcoord;
varying vec3 worldRay;
varying vec3 params;
uniform sampler2D wash;
uniform float time;
uniform float cloud, dusk, marine, night, bright;
uniform vec3 solar,lunar;
float field(vec2 p){return texture2D(wash,p).r;}
float blob(vec2 p,vec2 center,float size){return size-length((p-center)*vec2(.86,1.));}
void main(){
  float seed=params.x;
  vec2 uv=texcoord;
  vec2 q=vec2(uv.x*2.5,uv.y)+vec2(seed*13.,seed*5.93);
  vec4 brush=texture2D(wash,q*.32+vec2(time*.0009,0.));
  vec4 dust=texture2D(wash,q*1.9);
  vec2 v=(uv-.5)*vec2(2.55,1.);
  float h=field(q*.73);
  float edgeNoise=(h-.5)*.108+(dust.r-.5)*.033+(brush.g-.5)*.019;
  v.y-=.016*sin(v.x*6.+seed*34.)+.056*(brush.b-.5);
  float m=blob(v,vec2(.29*sin(seed*21.),.061),.325+seed*.062);
  m=max(m,blob(v,vec2(-.418,.019+seed*.043),.174+.126*seed));
  m=max(m,blob(v,vec2(.386,-.022+seed*.074),.257-.059*seed));
  m=max(m,blob(v,vec2(.748,-.128),.146+.04*seed));
  m=max(m,blob(v,vec2(-.686,-.123),.16));
  m=max(m,.112-length((v+vec2(.0,.197))*vec2(.10,1.)));
  float d=m+edgeNoise+.089*(brush.r-.5);
  float rim=smoothstep(-.039,.01,d);
  float a=smoothstep(-.08,.071,d)*.72+rim*.27;
  float tonal=smoothstep(.324,.63,uv.y+brush.r*.2-(d-.18)*.67+h*.14-.21);
  float lit=smoothstep(.31,.68,uv.y+.52*brush.r+.123*h-.163-.14*v.x);
  vec3 c=mix(vec3(.676,.811,.866),vec3(.996,.966,.878),tonal*.75+lit*.25);
  c=mix(c,vec3(1.,.997,.937),.95*smoothstep(.46,.75,uv.y+brush.r*.11+edgeNoise));
  c+=marine*vec3(-.083,-.035,.013)*(1.-tonal);
  vec3 violet=mix(vec3(.511,.389,.559),vec3(.987,.691,.489),tonal*.74+lit*.26);
  violet=mix(violet,vec3(1.,.909,.643),smoothstep(.33,.766,uv.y+brush.r*.11+edgeNoise));
  c=mix(c,violet,dusk);
  vec3 periwinkle=mix(vec3(.136,.153,.331),vec3(.393,.368,.616),tonal*.61+lit*.39);
  vec3 dark=mix(periwinkle,vec3(.923,.582,.598),smoothstep(.627,.858,uv.y+brush.r*.19+edgeNoise)*.637);
  c=mix(c,dark,night);
  c+=.06*(dust.g-.5)+.04*(brush.b-.5)+.14*(h-.5);
  if(params.y>1.5){
    a*=smoothstep(13.,25.,params.z)*(1.-smoothstep(225.,423.,params.z));
    c=mix(c,mix(vec3(.99,.987,.932),vec3(.564,.546,.798),night),.57);
    a*=params.y>2.5?.41:.81;
  }else{
    a*=params.y>.5?.63:.95;
    // Backlit edges become luminous and translucent around the setting sun.
    float eye=max(0.,dot(normalize(worldRay),solar));
    float moon=max(0.,dot(normalize(worldRay),lunar));
    float silver=pow(eye,48.)*(1.-smoothstep(.012,.196,d))+.63*pow(eye,345.);
    c=mix(c,vec3(1.07,.945,.733),min(.98,silver*dusk*(1.-night*.938)));
    c+=vec3(.146,.141,.19)*night*pow(moon,64.)*(1.-smoothstep(.01,.23,d));
    a*=1.-.97*dusk*smoothstep(.992,.999,eye+.00064*(brush.r-.5));
    a*=1.-night*(.269+.717*smoothstep(.98,.9985,moon+.00051*(brush.r-.5)));
  }
  c*=.72+.28*bright;
  a*=smoothstep(0.,.108,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
  gl_FragColor=vec4(mix(c,vec3(1.,.985,.94),cloud*.6),a);
}
`
function clouds(w,paint){
  const r=random(w.first?'cielo':'sky/'+w.id),pos=[],spread=[]
  const add=(x,y,s,width,height,layer)=>{pos.push(x,y,-s);spread.push(width,height,r(),layer)}
  for(let i=0;i<34;i++){
    let theta=i*TAU/34,k=r(1270,1460)
    add(Math.sin(theta)*k,r(118,236),Math.cos(theta)*k,r(553,1153),r(85,322),1)
  }
  for(let i=0;i<15;i++){
    let theta=.43+i*TAU/15,k=r(903,1107)
    add(Math.sin(theta)*k,r(244,414),Math.cos(theta)*k,r(412,893),r(135,372),0)
  }
  add(478,216,883,843,339,0)
  add(-217,262,913,734,289,0)
  add(154,357,937,306,97,0)
  add(-25,153,795,421,77,1)
  const {x,y,s}=w.start
  for(let i=0;i<28;i++){
    const dir=i%2===0?1:-1
    let a=i/28,offset=(a<.61?a*7:8+(a-.61)*109)
    add(x+dir*offset,y+r(-4,10)-.28*(i*2),s+i*2,r(25,69),r(12,30),2)
  }
  for(let i=0;i<12;i++){
    add(x+r(-58,58),y+r(-29,7),s+r(15,66),r(26,69),r(5,13),3)
  }
  for(let s=-40;s<w.end+232;s+=r(25,72)){
    for(let i=0;i<3;i++){
      let x=w.coast(s)+r(-130,-58)
      add(x,w.base(s)+r(45,89),s+r(-23,27),r(57,125),r(8,24),3)
    }
    add(r(142,375),r(49,93),s,r(46,114),r(8,32),3)
  }
  const geom=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  geom.setAttribute('center',new T.InstancedBufferAttribute(new Float32Array(pos),3))
  geom.setAttribute('spread',new T.InstancedBufferAttribute(new Float32Array(spread),4))
  geom.instanceCount=pos.length/3
  const mat=new T.ShaderMaterial({vertexShader:cloudVertex,fragmentShader:cloudFrag,uniforms:{...paint.uniforms,drift:{value:new T.Vector2(w.wind.x+.38,-w.wind.s)}},side:T.FrontSide,transparent:true,depthWrite:false})
  const mesh=new T.Mesh(geom,mat)
  mesh.frustumCulled=false
  mesh.renderOrder=-3
  return mesh
}

function windmill(o,paint){
  const g=new Ink()
  const timber=0x77452d
  for(let i=0;i<o.vanes;i++){
    const a=TAU*i/o.vanes
    const P=(u,v,h=0)=>[Math.cos(a)*u-Math.sin(a)*v,Math.sin(a)*u+Math.cos(a)*v,h]
    const l=o.span
    g.beam(P(.017,0),P(l,0),.113,timber)
    for(let j=1;j<=5;j++){
      let k=j*l/5
      g.beam(P(k,.057),P(k,-1.921),.05,timber)
      if(j>1){
        g.face(P(k,.026,-.03),P(k-.2*l,.026,-.03),P(k-.2*l,-1.66,-.32),P(k,-1.66,-.32),j===4?o.tile:0xfff3cd,Canvas)
      }
    }
    g.beam(P(l*.2,-1.66,-.31),P(l,-1.66,-.31),.056,timber)
  }
  g.box(0,0,-.29,.864,.864,.955,o.tile)
  const m=g.mesh(paint.surfaces)
  m.position.set(o.x,o.y,-o.s)
  m.userData.speed=o.speed
  return m
}

// Fabric gores, a net of brass-colored seams and a little wicker basket.
// The silhouettes live outside the flight corridor. They drift with the
// weather rather than moving with the camera or being painted on the sky.
function lanterns(w,paint,scene){
  const r=random(w.id+' balloon yard')
  const groups=[]
  const saffron=0xffb931,milk=0xffedbf,wire=0x5a3b3d
  const cloths=[
    [0xe23d21,milk,0xc02c2b,0xf09c22],[0x108796,0xffedbf,0x1d5b85,0xef9c31],
    [0xef8433,milk,0xc63832,0xf35632],[0xf5ae1e,0xfff2c3,0x188798,0xbf522e],
    [0xb32f47,0xffe2b9,0xe97b36,0xffb220],[0x34689c,0xffdfa4,0x268b8d,0xf75435]
  ]
  function balloon(x,y,s,rad,pattern){
    const g=new Ink(),[a,b,c,d]=cloths[pattern],gores=r.pick([12,14,16])
    const tall=r(1.035,1.163),rot=r(0,Math.PI)
    const rings=[[-1.42,.183],[-1.38,.184],[-1.24,.253],[-1.02,.423],[-.788,.619],[-.595,.797],[-.381,.935],[-.258,.984],[-.09,1],[.064,.994],[.169,.97],[.38,.901],[.62,.741],[.823,.47],[.944,.178],[.981,0]]
    const globe=(k,j,bias=0)=>{
      const theta=k/gores*TAU+rot,[z,radius]=rings[j]
      const swell=radius*(Math.sin(k*PI)**2*.043+1+bias)
      return [swell*Math.sin(theta),z*tall,swell*Math.cos(theta)]
    }
    const seam=shade(c,.71)
    for(let i=0;i<gores;i++){
      let main=i%2?b:a
      for(let j=0;j<rings.length-1;j++){
        const band=j===0||j===6||j===9||j===13
        let dye=band?d:j===1||j===14?c:j===3&&i%2===1?d:main
        for(let k=0;k<2;k++){
          const near=i+k*.5,far=near+.5
          const p=globe(near,j),q=globe(far,j),t=globe(far,j+1),u=globe(near,j+1)
          if(j===7||j===8){
            const point=j===7?(k?q:p):(k?t:u)
            const edge=j===7?(k?p:q):(k?u:t)
            const tip=j===7?(k?u:t):(k?p:q)
            const corner=j===7?(k?t:u):(k?q:p)
            g.tri(point,edge,tip,i%2?c:milk,19)
            g.tri(tip,corner,point,dye,19)
          }else g.face(p,q,t,u,shade(dye,k?1.033:.983),19)
        }
        if(j>=1&&j<14)g.beam(globe(i,j),globe(i,j+1),.004,shade(dye,.73))
      }
      if(i%2)g.beam(globe(i,0),[.127*Math.sin(i*TAU/gores+rot),-1.91*tall,.127*Math.cos(i*TAU/gores+rot)],.008,wire)
    }
    const bottom=-1.91*tall
    g.cylinder(0,bottom-.203,0,.147,.176,.21,0xab5f30,10)
    for(let i=0;i<4;i++){
      g.cylinder(0,bottom-i*.061,0,.18-i*.009,.18-i*.009,.021,i===0?wire:saffron,10)
    }
    g.cylinder(0,-1.531*tall,0,.174,.18,.09,seam,12)
    g.cylinder(0,-1.71*tall,0,.025,.115,.179,saffron,8,17)
    const m=g.mesh(paint.surfaces)
    m.scale.setScalar(rad);m.layers.enable(1)
    scene.add(m)
    groups.push({m,x,y,s,phase:r(0,TAU),drift:r(.76,1.12)})
  }
  if(w.first){
    balloon(163,105,340,8.82,0)
    balloon(-48,110,325,5.33,1)
    balloon(-121,121,416,4.84,3)
    balloon(319,100,522,5.22,2)
  }else{
    for(const zone of w.zones){
      const x=Math.max(zone.x,zone.inside)+r(85,148),s=zone.s+r(-38,72)
      const y=r(90,126),key=r.int(0,5)
      balloon(x,y,s,r(6.82,9.38),key)
      if(r()<.76)balloon(x+r(-32,43),y+r(6,46),s+r(36,89),r(5.58,7.67),(key+3)%6)
      if(r()<.69)balloon(w.coast(s)-r(84,147),r(111,153),s+r(35,92),r(6,9.61),(key+1)%6)
    }
  }
  return {
    update(t,camera,active){
      for(const {m,x,y,s,phase,drift} of groups){
        const u=w.wind
        const wind=active?drift*31*Math.tanh((t-(s-w.start.s)*.05)/33):3.76*Math.sin(t*.069+phase)
        m.position.set(x+u.x*wind,y+2.77*Math.sin(t*.38+phase),-s-u.s*wind)
        m.rotation.set(.037*Math.sin(t*.31+phase),phase+.043*t*drift,.024*Math.cos(t*.66+phase))
        m.visible=camera.position.distanceToSquared(m.position)<660*660
      }
    },
    dispose(){for(const {m} of groups){scene.remove(m);m.geometry.dispose()}}
  }
}

export class Air{
  constructor(w,paint,scene,decor){
    this.scene=scene
    this.w=w
    this.ribbons=new Ribbons(scene,paint)
    this.glow=beacon(scene,decor);this.decor=decor;this.paint=paint
    this.fleet=new Fleet(w,paint,scene,decor)
    this.balloons=lanterns(w,paint,scene)
    this.pods=new Porpoises(w,paint,scene)
    this.tram=gondolas(decor,paint,scene)
    this.people=new Residents(decor,paint,scene)
    this.receivers=w.stops.map((_,i)=>decor.people.filter(o=>o.action==='wave'&&o.index===i))
    this.mills=decor.mills.map(o=>windmill(o,paint))
    if(this.mills.length)scene.add(...this.mills)
    this.glowMesh=lanternGlow(decor,paint,this.fleet.boats)
    this.items=[clouds(w,paint),laundry(w,paint,decor),this.ribbons.mesh,this.glowMesh,shafts(decor,paint)]
    this.blossoms=[];this.lastBloom=0
    this.trail=[[],[]]
    this.dropTrail=[]
    const f=random(w.id+' terns')
    this.roosts=w.spans.map(({x1,x2,y,s,d})=>({x:w.first&&s===170?2:lerp(x1,x2,f(.29,.71)),y:y+1.1,s:s-d*.486,at:null,count:f.int(4,8),yaw:f(-1.05,1.1)}))
    const rng=random(11131)
    this.rand=Array.from({length:104},()=>[rng(),rng(),rng(),rng()])
    this.shoals=shoals(w,decor.shore)
    scene.add(...this.items)
  }
  update(p,t,dt,plane,camera,reset,run,pack){
    const L=this.ribbons
    L.begin(camera)
    for(const m of this.mills)m.rotation.z=t*m.userData.speed*(.76+.22*this.w.wind.x)+.23*Math.sin(t*.43+m.position.x)
    this.fleet.update(t,camera,L)
    this.balloons.update(t,camera,!!run)
    this.tram.update(t,camera)
    this.pods.update(L,p,t,reset,run?.state==="fly",this.rand)
    breakers(L,p,this.decor,this.shoals,t,this.rand,this.paint.uniforms.night.value)
    fountains(L,p,this.decor,t,this.rand,this.paint.uniforms)
    this.people.update(t,camera,run?.impact,p)
    const cheer=this.paint.uniforms.celebration.value.w
    this.glowMesh.visible=this.paint.uniforms.lampsOn.value>.05||cheer>=0&&cheer<1.85
    if(this.glowMesh.visible)this.glowMesh.updateBoats()
    this.glow.update(t,camera,this.paint.uniforms,this.glowMesh.lights)
    dials(L,this.decor,this.paint.uniforms.hours.value)
    if(this.paint.uniforms.cloud.value<.35)flags(L,this.w,this.decor,t,camera)
    pennants(L,this.decor,t,this.w)
    smoke(L,p,this.decor,t,this.w)
    balconyFlags(L,this.w,this.decor,t,camera,run)
    for(const jet of this.w.lifts) thermal(jet,t,L,p,this.rand)
    birds(L,this.w,p,t,this.rand)
    if(run&&!run.done){
      scatter(L,p,t,this.roosts,reset)
      this.petals(p,t,reset)
      pacePlane(L,run,camera)
      escorts(L,run,t)
      if(!run.thrown&&!run.notice){
        drafts(L,p,t,this.rand)
        seaSkim(L,p,t,this.rand)
      }
      if(run.strike){
        const at=run.time-run.strike.at
        if(run.strike.kind==='sea')splash(L,p,t,at,this.rand,1)
        else paperFlakes(L,p,at,this.rand)
      }
      if(run.impact?.splash!=null)splash(L,run.impact,t,run.time-run.impact.splash,this.rand,.47)
    }
    for(let i=0;i<2;i++){
      const tip=V((i?1:-1)*2.994,.375,-1.98).applyQuaternion(plane.children[i].quaternion).applyQuaternion(plane.quaternion).add(plane.position)
      if(reset||run?.strike)this.trail[i]=[]
      const history=this.trail[i]
      if(!history.length||history[0].pos.distanceTo(tip)>.1)history.unshift({pos:tip,t})
      const duration=.305+Math.abs(p.bank)*.24+clamp((p.speed-18)/16)*.138
      while(history.length&&(history.at(-1).t<t-duration||history.length>125))history.pop()
      const power=clamp((p.speed-11)*.055+Math.abs(p.bank)*.42+p.lift*.053,.15,1)
      const stream=history.map(({pos,t:t0})=>pos.clone().add(V((t-t0)*p.wx*.63,.064*Math.sin(t0*6)-(t-t0)*.42,0)))
      const after=run?.archAt!=null?p.t-run.archAt:-1
      const shine=ease(0,.29,after)*ease(7.6,3.42,after)
      if(shine>.001)L.line(stream,.112,honey,shine*.21,false)
      L.line(stream,.012+.016*power+.024*shine,shine?tint(ice,amber,shine):ice,.27+power*.61,false)
    }
    this.parcelTrail(plane,pack,run,reset)
    dropCue(L,run,t)
    burst(L,run?.impact,this.rand)
    if(run?.impact?.hit)reply(L,run,this.receivers[run.impact.index])
    L.end()
  }
  parcelTrail(plane,pack,run,reset){
    const history=this.dropTrail,L=this.ribbons
    if(reset)history.length=0
    if(!run)return
    const hit=run.impact
    if(run.thrown||hit?.age<.36){
      if(run.thrown&&(!history.length||history[0].when!==run.time)){
        history.unshift({point:pack.position.clone(),when:run.time})
      }
      const after=hit?.age||0
      while(history.length&&history.at(-1).when<run.time-.436)history.pop()
      if(history.length<2)return
      const points=history.map(o=>o.point)
      const alpha=ease(.36,0,after)
      L.line(points,.047,ice,alpha*.78,false)
      L.line(points,.024,amber,alpha*.95,false)
      // Falling flecks of wax mark the actual arc, even in a crosswind.
      for(let i=2;i<history.length;i+=4){
        const {point:q,when}=history[i],k=run.time-when,r=.079*(1.-k)
        const p=q.clone().add(V(.19*Math.sin(k*14),k*.43,.19*Math.cos(k*14)))
        const a=ease(.436,.11,k)
        L.segment(p.clone().add(V(r,0,0)),p.clone().add(V(0,r,r)),p.clone().add(V(-r,0,0)),p.clone().add(V(0,-r,-r)),honey,a,a)
      }
      return
    }
    history.length=0
    if(run.done||run.notice||hit?.age<1.3)return
    const anchor=V(0,-.364,-.514).applyQuaternion(plane.quaternion).add(plane.position)
    for(let side of [-1,1]){
      const end=V(.246*side,.267,.04).applyQuaternion(pack.quaternion).add(pack.position)
      L.line([anchor,end],.019,[.636,.331,.133],.967,false)
    }
  }
  // The slipstream lifts loose petals only from branches the wings brush.
  petals(p,t,reset){
    if(reset){this.blossoms.length=0;this.lastBloom=0}
    const windX=Math.sin(p.yaw),windS=Math.cos(p.yaw)
    if(t>this.lastBloom+.24){
      const group=Math.floor(p.s/12)
      for(let j=group-1;j<=group+1;j++){
        const touched=this.decor.blooms.get(j)?.find(o=>{
          const a=o.x-p.x,b=o.s-p.s
          if(Math.abs(a)>5||Math.abs(b)>5)return false
          const across=a*windS-b*windX
          return Math.abs(across)<4.36&&Math.abs(a*windX+b*windS)<2.1&&Math.abs(o.y-p.y+across*Math.sin(p.bank))<2.25
        })
        if(touched){
          this.lastBloom=t
          this.blossoms.push({...touched,t,vx:p.vx,vs:p.vs,wx:p.wx,ws:p.ws})
          break
        }
      }
    }
    while(this.blossoms.length&&t-this.blossoms[0].t>1.64)this.blossoms.shift()
    for(const o of this.blossoms){
      for(let i=0;i<27;i++){
        const [a,b,c,d]=this.rand[i]
        const u=t-o.t,age=u-b*.092
        if(age<0)continue
        const spin=age*12+a*TAU,slip=(1-Math.exp(-age*2.1))*(.18+c*.42)
        const pos=V(o.x+o.vx*slip+o.wx*u+.86*Math.sin(spin*.51)+a-.5,
          o.y+age*(b*5.89+.58-3.33*age)+.41*Math.sin(spin*.54)+d-.5,
          o.s+o.vs*slip+o.ws*u-.81*Math.cos(spin*.33)+d-.5)
        const size=.082+d*.169
        const e=V(size*Math.sin(spin),size*Math.cos(spin),.21*size)
        const h=V(size*.61*Math.cos(spin),-size*.61*Math.sin(spin),size*Math.sin(4*u))
        const alpha=ease(1.52,.62,age)
        this.ribbons.segment(pos.clone().add(e),pos.clone().add(h),pos.clone().sub(e),pos.clone().sub(h),i%7?o.c:ice,alpha,alpha)
      }
    }
  }
  dispose(){
    for(const m of this.mills){m.geometry.dispose();this.scene.remove(m)}
    this.fleet.dispose()
    this.balloons.dispose()
    this.pods.dispose()
    this.tram.dispose()
    this.people.dispose()
    this.glow.dispose()
    for(const m of this.items){
      this.scene.remove(m)
      m.geometry.dispose()
      m.material.dispose()
    }
  }
}

// Translucent brush ribbons. One dynamic buffer holds thermals, tip vortices,
// and the broken circle cast on the plane of the receiving balcony.
class Ribbons{
  constructor(scene,paint){
    this.array=new Float32Array(91000*7)
    this.buffer=new T.InterleavedBuffer(this.array,7).setUsage(T.DynamicDrawUsage)
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.InterleavedBufferAttribute(this.buffer,3,0))
    geometry.setAttribute('col',new T.InterleavedBufferAttribute(this.buffer,4,3))
    this.mesh=new T.Mesh(geometry,new T.ShaderMaterial({
      side:T.DoubleSide,transparent:true,depthWrite:false,
      uniforms:paint.uniforms,
      vertexShader:`attribute vec4 col; varying vec4 rgba;
        uniform float cloud,dusk;
        void main(){
          rgba=col;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
          float d=gl_Position.w;
          rgba.a*=smoothstep(3.6,10.5,d)*(1.-smoothstep(8.,43.,d)*smoothstep(.07,.77,cloud));
          rgba.rgb=mix(rgba.rgb,mix(vec3(.38,.592,.751),vec3(.51,.42,.636),dusk),.55*smoothstep(87.,465.,d));
        }`,
      fragmentShader:`varying vec4 rgba;void main(){gl_FragColor=rgba;}`
    }))
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=2
    scene.add(this.mesh)
    this.cam=new T.Vector3()
    this.facing=new T.Vector3()
    this.v=new T.Vector3()
  }
  begin(camera){
    this.n=0;this.cam.copy(camera.position)
    camera.getWorldDirection(this.facing)
  }
  vtx(p,c,f){
    let k=this.n*7,a=this.array
    this.n++
    a[k++]=p.x;a[k++]=p.y;a[k++]=p.z
    a[k++]=c[0];a[k++]=c[1];a[k++]=c[2];a[k]=f
  }
  segment(a,b,c,d,col,lo,hi){
    this.vtx(a,col,lo);this.vtx(b,col,lo);this.vtx(c,col,hi)
    this.vtx(c,col,hi);this.vtx(d,col,hi);this.vtx(a,col,lo)
  }
  line(points,thick,color,opacity,taper=true,mist=false){
    if(points.length<2)return
    let a,b,q
    const tangent=new T.Vector3()
    for(let i=0;i<points.length;i++){
      const p=points[i],t=i/(points.length-1)
      tangent.subVectors(points[Math.min(i+1,points.length-1)],points[Math.max(i-1,0)])
      let k=taper?Math.sin(t*PI)**.53:(1-t)**.56
      if(mist)k*=.166+.834*ease(6.8,29,p.distanceTo(this.cam))
      this.v.subVectors(p,this.cam).cross(tangent).normalize().multiplyScalar(thick*k)
      const c=p.clone().add(this.v),d=p.clone().sub(this.v)
      if(i)this.segment(a,b,c,d,color,q,opacity*k)
      a=d;b=c;q=opacity*k
    }
  }
  end(){
    this.mesh.geometry.setDrawRange(0,this.n)
    this.buffer.clearUpdateRanges()
    this.buffer.addUpdateRange(0,this.n*7)
    this.buffer.needsUpdate=true
  }
}
const linen=[0xfff3db,0xe94931,0xffd456,0xede7d7,0xff9b73,0x3c8393,0x308895]
// Pinned cloth, colored hems and Breton shirts. "kind" measures the free
// length from the rope. The gust bends that length, never the pinned edge.
function laundry(w,paint,decor){
  const r=random(w.id+'cloth'),g=new Ink(),cut=random(w.id+' tailor')
  if(w.first){
    decor.lines.push([[-7.72,38,153],[-6.61,38,168],6])
    decor.lines.push([[15.24,36.5,149],[14.84,36.39,169],6])
    decor.lines.push([[-7.72,46.6,153],[14.69,44,151],8])
  }
  for(const [a,b,n] of decor.lines){
    const at=t=>move(point(a,b,t),0,-Math.sin(PI*t)*.73,0)
    for(let i=0;i<n*2;i++)g.beam(at(i/n*.5),at((i+1)/n*.5),.019,0x544c48)
    for(let i=0;i<n;i++){
      const from=(i+.15)/n,to=(i+r(.65,.96))/n
      const col=r.pick(linen),ht=r(.88,2.18)
      const pattern=cut.pick([0,0,1,2,3,4,5])
      const shirt=pattern===1||pattern===2
      const h=shirt?Math.min(1.61,ht):ht
      const near=Math.max(a[0],b[0])>w.coast(a[2])-23
      const nx=near?6:4,ny=near?6:3
      const pos=(x,v)=>{
        let k=lerp(from,to,x)
        const edge=shirt&&Math.abs(x-.5)>.31
        const drop=h*v+(edge?.136:0)
        const collar=shirt?.124*ease(.27,.05,Math.abs(x-.5))*(1-v)**2:0
        return move(at(k),0,-drop-collar,.016*Math.sin(x*12)*v)
      }
      const vertices=Array.from({length:nx+1},(_,j)=>Array.from({length:ny+1},(_,k)=>pos(j/nx,k/ny)))
      for(let j=0;j<nx;j++)for(let k=0;k<ny;k++){
        if(shirt&&(j===0||j===nx-1)&&k>=ny/3)continue
        let start=g.data.length
        g.face(vertices[j][k],vertices[j+1][k],vertices[j+1][k+1],vertices[j][k+1],col)
        for(let t=0;t<4;t++){
          const u=(j+(t===1||t===2?1:0))/nx,v=(k+(t>1?1:0))/ny
          const at=start+t*9
          g.data[at+6]=.0001+v*h
          g.data[at+7]=pattern*2+u;g.data[at+8]=v
        }
      }
      if(near)for(let u of [.22,.78]){
        const pin=at(lerp(from,to,u))
        g.beam(move(pin,-.012,-.102,-.016),move(pin,.021,.121,.017),.031,0xb48047)
      }
    }
  }
  const gust=new T.Vector2(w.wind.gust,w.wind.phase)
  return g.mesh(new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...paint.uniforms,gust:{value:gust}},
    vertexShader:`
      attribute vec3 ink;
      attribute float kind;
      uniform float time,airspeed;
      uniform vec4 aircraft;
      uniform vec2 breeze,gust;
      varying vec3 col;
      varying vec2 st;
      varying float depth;
      void main(){
        vec3 p=position;
        col=ink;st=kind>0.?uv:vec2(-1.);
        if(kind>0.){
          float h=kind;
          float phase=time*3.66+p.z*.85+p.x*.52+h*2.33;
          float fluting=sin(uv.x*22.+time*1.7-p.z*.47+h*2.1);
          float f=1.+gust.x*sin(-p.z*.021+gust.y+p.x*.007);
          vec2 wind=breeze*f;
          // As the folded wing passes, the wake kicks the lower edge out
          // and rolls along the line. Falloff accounts for altitude, too.
          vec2 forward=vec2(sin(aircraft.w),-cos(aircraft.w));
          vec2 wall=vec2(-forward.y,forward.x);
          vec3 away=p-aircraft.xyz;
          float aft=-dot(away.xz,forward),across=dot(away.xz,wall);
          float wake=(1.-smoothstep(3.,11.,length(vec2(across,away.y))))*
                     smoothstep(-6.,2.,aft)*(1.-smoothstep(3.,20.,aft));
          float load=clamp(airspeed*.033,0.,1.);
          float ripple=sin(phase+aft*.37+time*4.);
          wind+=wake*load*(forward*(3.74+1.67*ripple)+wall*sign(across)*1.82);
          wind+=vec2(.44*sin(phase)+.23*fluting,.51*cos(phase*.95)+.18*fluting);
          float weight=.17+.059*sin(phase*.57)+.044*uv.y;
          vec2 bend=wind*weight;
          bend*=inversesqrt(1.+dot(bend,bend));
          p.xz+=h*bend;
          p.y+=h*(1.-sqrt(max(.03,1.-dot(bend,bend)))+.057*sin(phase));
          col=ink*(.958+.076*sin(phase)+.103*fluting+.052*cos(p.z*8.3));
        }
        vec4 v=viewMatrix*vec4(p,1.);
        depth=-v.z;
        gl_Position=projectionMatrix*v;
      }
    `,
    fragmentShader:`
      varying vec3 col;varying float depth;varying vec2 st;
      uniform float cloud,dusk;
      void main(){
        vec3 c=col;
        if(st.x>=0.){
          float style=floor(st.x*.5);
          vec2 uv=vec2(st.x-2.*style,st.y);
          vec3 yarn=dot(col,vec3(.33))>.76?vec3(.112,.361,.524):vec3(1.,.972,.85);
          float hem=1.-smoothstep(.013,.023,abs(st.y-.94));
          float pattern=hem*.8;
          if(style==1.){
            pattern=max(hem,smoothstep(.169,.186,uv.y)*(1.-smoothstep(.19,.275,abs(fract(uv.y*8.)-.5))));
          }else if(style==2.){
            pattern=max(hem,1.-smoothstep(.254,.28,length(vec2(uv.x-.5,uv.y*1.8))));
          }else if(style==3.||style==4.){
            pattern=max(hem,1.-smoothstep(.02,.026,abs(uv.y-.86)));
            if(style==4.)pattern=max(pattern,1.-smoothstep(.036,.065,abs(fract(uv.x*4.)-.5)));
          }else if(style==5.){
            vec2 q=abs(fract(uv*vec2(4.,6.))-.5);
            pattern=max(hem,1.-smoothstep(.236,.298,q.x+q.y));
          }
          c=mix(col,yarn,.813*pattern*(1.-smoothstep(19.,68.,depth)));
          c*=mix(vec3(1.),vec3(1.07,.814,.711),dusk);
        }
        c=mix(c,vec3(.51,.71,.81),smoothstep(2.,252.,depth));
        gl_FragColor=vec4(mix(c,vec3(1.,.98,.93),cloud),(1.-smoothstep(186.,284.,depth))*smoothstep(1.,5.,depth)*(1.-cloud));
      }`,transparent:true}))
}
const ice=[1,.997,.925],amber=[1,.707,.169],honey=[1,.845,.367],navy=[.04,.226,.351]
const V=(x,y,s)=>new T.Vector3(x,y,-s)
function thermal(j,t,L,p,rand){
  const d=distance(j,p)
  if(d>500)return
  const near=j.natural?ease(173,88,d):j.recovery?ease(237,104,d)*ease(j.top+19,j.top+3,p.y):1
  const f=near*ease(2.41,1.14,2.66-p.t)*ease(490,300,d)*(.5+.5*ease(3,21,d))
  if(!f)return
  for(let i=0;i<14;i++){
    let speed=.096+(i%3)*.012
    const u=(t*speed+i*.713)%1
    const a=TAU*(i/14+t*.19)+.08*Math.sin(t*2+i)
    const radius=j.r*(.41+.093*Math.sin(i*2))
    const segments=[]
    for(let k=0;k<=28;k++){
      const m=k/28,theta=a+1.76*m
      const r=radius*(.93+.083*Math.sin(t*.88+theta+u*3)+.14*u)
      segments.push(V(j.x+Math.sin(theta)*r,(u-.025+m*.177)*j.top,j.s+Math.cos(theta)*r))
    }
    const thick=(i%3?.079:.145)+d*.00081
    const alpha=(i%3===0?.94:.635)*Math.sin(u*PI)**.55*f
    if(d<157&&i%3===0)L.line(segments,thick*3.92,honey,.134*alpha*ease(157,73,d),true,true)
    L.line(segments,thick,i%3===0?honey:ice,alpha,true,true)
  }
  for(let i=0;i<72;i++){
    const n=rand[i],u=(t*(.086+n[0]*.101)+n[1])%1,a=n[2]*TAU+u*6.41
    const radius=j.r*(.09+.56*n[3])
    const x=j.x+Math.sin(a)*radius,y=u*j.top,s=j.s+Math.cos(a)*radius
    const size=.143+.176*n[2]+d*.00146
    const turn=t*(2.34+2*n[3])+a,twist=i+t*4.36
    const pos=V(x,y,s)
    // A passing wing curls seeds sideways in its wake. Two sides of
    // each folded blade alternate between paper and gold as it tumbles.
    const wind=ease(8.17,1.28,Math.hypot(x-p.x,y-p.y,s-p.s))
    pos.x+=wind*(x-p.x)*.75
    pos.z-=wind*(s-p.s)*.56
    pos.y+=.64*wind*Math.sin(twist)
    const fade=f*Math.sin(u*PI)*ease(5.9,13,pos.distanceTo(L.cam))
    const v=V(Math.cos(turn),.736+.48*Math.sin(turn*1.34),Math.sin(turn)).multiplyScalar(size)
    const b=V(Math.sin(turn),.13+.511*Math.sin(twist),-Math.cos(turn)).multiplyScalar(size)
    const tip=pos.clone().addScaledVector(v,1.71),root=pos.clone().addScaledVector(v,-.82)
    const edge=pos.clone().addScaledVector(b,.72)
    const back=pos.clone().addScaledVector(b,-.636)
    edge.y+=size*.61;back.y+=size*.37
    L.segment(tip,edge,root,root,i%4?honey:ice,fade,fade)
    L.segment(tip,back,root,root,i%4?amber:ice,fade*.77,fade)
    if(n[2]>.63&&d<89){
      const shine=ease(.72,1,Math.cos(twist))*.71*fade
      if(shine>.043){
        const w=size*1.64
        for(const v of [V(w,0,0),V(0,w,0)]){
          L.line([pos.clone().sub(v),pos,pos.clone().add(v)],w*.116,ice,shine)
        }
      }
    }
  }
}

// At a distance keep the gull-wing silhouette. Up close each tern
// has a forked tail, an ink cap and three individually flexing primaries.
function tern(L,x,y,s,yaw,roll,flap,size,far,guide=false,open=1){
  const cos=Math.cos(yaw),sin=Math.sin(yaw),u=Math.cos(roll),v=Math.sin(roll)
  const pt=(a,b,c)=>V(x+size*(cos*(a*u-b*v)+sin*c),y+size*(a*v+b*u),s+size*(-sin*(a*u-b*v)+cos*c))
  const back=pt(0,0,-.48),neck=pt(0,.085,.37),beak=pt(0,.036,.451)
  const fade=1-ease(114,239,far)
  if(fade<.008)return
  const near=1-ease(42,73,Math.hypot(L.cam.x-x,L.cam.y-y,L.cam.z+s))
  const dark=guide?amber:far>94?[.19,.32,.416]:navy
  const feather=!guide&&far>133?dark:ice
  const tri=(a,b,c,tint,f=fade)=>{L.vtx(a,tint,f);L.vtx(b,tint,f);L.vtx(c,tint,f)}
  const ptWing=(a,b,c)=>pt(a*(.115+.885*open),b*open+.034*(1-open),c-(1-open)*Math.abs(a)*.21)
  for(const sign of [-1,1]){
    const a=ptWing(.54*sign,.2+flap*.35,.14),b=ptWing(.57*sign,.206+flap*.35,-.163)
    const e=ptWing(.981*sign,.129+flap*.73,.041),f=ptWing(.963*sign,.115+flap*.76,-.14)
    const tip=ptWing(1.33*sign,.023+flap,-.329)
    L.segment(pt(0,.025,.15),pt(0,-.035,-.219),b,a,feather,fade,fade)
    L.segment(a,b,f,e,feather,fade,fade)
    tri(e,f,tip,dark)
    const flank=pt(.116*sign,-.011,-.217)
    L.segment(beak,back,flank,neck,dark,fade,fade)
    L.segment(pt(.11*sign,.046,.311),flank,back,beak,ice,fade,fade)
    if(near>.01){
      const light=near*fade
      tri(pt(0,-.02,-.283),pt(sign*.201,.088,-.734),flank,ice,light)
      const slate=guide?honey:[.3,.456,.579]
      for(let i=0;i<3;i++){
        const k=i/3
        const edge=ptWing(sign*(1.266-.276*k),.023+flap*(.978-.213*k)-.041*k,-.373+.091*k)
        tri(f,edge,ptWing((1.137-.313*k)*sign,.071+flap*(.854-.199*k),-.167+.069*k),i===1?dark:slate,light)
      }
      const brow=pt(.072*sign,.048,.394)
      tri(pt(0,.139,.338),pt(.074*sign,.066,.226),brow,navy,light)
      tri(brow,pt(0,.031,.629),pt(0,-.01,.401),amber,light)
    }
  }
}
function birds(L,w,p,t,rand){
  // Birds at the lift's edge bank away from a passing glider. A steady
  // radius and handedness keep their circling readable from far offshore.
  const forwardX=Math.sin(p.yaw),forwardS=Math.cos(p.yaw)
  for(const j of w.lifts){
    const range=distance(j,p)
    if(j.recovery||range>250)continue
    for(let i=0;i<6;i++){
      const phi=i*2.4+t*.65,r=j.r*(.51+rand[i][1]*.19)
      const h=j.top*(.58+.33*rand[i][3])+Math.sin(t+i)*1.34
      const px=j.x+Math.sin(phi)*r,ps=j.s+Math.cos(phi)*r
      const d=Math.hypot(px-p.x,h-p.y,ps-p.s)
      const scatter=ease(24,2.87,d)
      const side=Math.sign((px-p.x)*forwardS-(ps-p.s)*forwardX)||1
      const flutter=.19*Math.sin(t*6+i)+.29*scatter*Math.sin(t*13+2*i)
      tern(L,px+side*scatter*4.91*forwardS,h+2.741*scatter,ps-side*scatter*4.91*forwardX,
        phi+PI/2+side*scatter*.57,-.28-side*scatter*.623,flutter,1.36,range)
    }
  }
  for(let i=0;i<rand.length;i++){
    let [a,b,c,d]=rand[i],s=c*(w.end+367)-112
    if(Math.abs(p.s-s)>256)continue
    let x=w.coast(s)+42+132*d
    if(i<5){x=w.start.x-91+i*6;s=w.start.s+106+i*3}
    let h=i<5?w.start.y-18+1.4*i:18+a*53
    let yaw=.142*t+a*PI
    if(i<5)yaw=t*.21-.51+i*.022
    x+=Math.sin(yaw)*64;s+=Math.cos(yaw)*57
    const dist=Math.hypot(x-p.x,s-p.s)
    if(dist<225)tern(L,x,h+Math.sin(t*1.4+b*PI)*1.41,s,yaw+1.54,.26*Math.sin(t+b*PI),.42*Math.sin(t*5.5+23*b)*ease(-.54,.18,Math.sin(t*.8+b*6)),1.13+b*.48,dist)
  }
}

function dropCue(L,run,t){
  if(!run||!run.goal)return
  const b=run.cue||run.thrown,goal=run.goal
  if(!b || b.under||b.blocked||run.thrown)return
  const d=distance(b,goal),a=ease(91,23,d)*ease(2.1,5.2,run.p.t)
  if(!a)return
  const good=b.good
  const r=good?1.75+Math.sin(t*8)*.11:1.42
  const ring=(start,end,width,c,o,y)=>{
    let pts=[]
    for(let j=0;j<=16;j++){
      const theta=lerp(start,end,j/16)
      pts.push(V(b.x+Math.cos(theta)*r,y,b.s+Math.sin(theta)*r))
    }
    L.line(pts,width,c,o*a)
  }
  for(let i=0;i<4;i++){
    const angle=t*.71+i*PI*.5
    for(const [w,c,o] of [[.245,navy,.59],[.143,good?amber:ice,1]]){
      ring(angle,angle+PI*(good?.53:.44),w,c,o,goal.y+.52)
    }
  }
  const s=V(b.x,goal.y+.53,b.s),w=good?.47:.29
  L.segment(s.clone().add(V(w,0,0)),s.clone().add(V(0,0,w)),s.clone().add(V(-w,0,0)),s.clone().add(V(0,0,-w)),good?amber:ice,a,a)
  // A few small broken pencil marks link the wing to its projected fall.
  if(d<47){
    const p=run.p
    for(let i=0;i<6;i++){
      const k=.24+((t*.92+i*.144)%.77)*.92
      const pos=V(lerp(p.x,b.x,k),lerp(p.y-.87,goal.y+.48,k*k),lerp(p.s,b.s,k))
      const h=.083+k*.061,alpha=a*.92*ease(47,25,d)
      L.segment(pos.clone().add(V(h,0,0)),pos.clone().add(V(0,h,0)),pos.clone().add(V(-h,0,0)),pos.clone().add(V(0,-h,0)),good?honey:ice,alpha,alpha)
    }
  }
}
function burst(L,hit,rand){
  if(!hit||hit.age>3||!hit.hit)return
  const palette=[ice,[1,.269,.177],amber,[.09,.77,.82],[1,.258,.445]]
  const t=hit.age
  for(let i=0;i<88;i++){
    const [a,b,c,d]=rand[i],u=t+b*.12,r=(1-Math.exp(-u*2))*(3+c*7)
    const x=hit.x+r*Math.cos(a*TAU),s=hit.s+r*Math.sin(a*TAU)
    const y=hit.y+u*(b*10+5)-u*u*6.1
    if(y<hit.y)continue
    const p=V(x,y,s),v=V(Math.cos(t*7+a*43)*.36,.23,.07),w=V(-.12,Math.sin(t*9-d*7)*.34,.194)
    L.segment(p.clone().add(v),p.clone().add(w),p.clone().sub(v),p.clone().sub(w),palette[i%5],1,1)
  }
  for(let i=0;i<3;i++){
    const u=t*1.9-i*.23
    if(u<0||u>1)continue
    const radius=1+Math.sqrt(u)*7.1
    for(let j=0;j<6;j++){
      const pts=[]
      for(let k=0;k<=13;k++){
        let a=(j+k/13)*PI/3
        pts.push(V(hit.x+Math.sin(a)*radius,hit.y+.2+u,hit.s+Math.cos(a)*radius))
      }
      L.line(pts,.27*(1-u),i%2?ice:amber,1-u)
    }
  }
}

// A little thank-you folded from the paper at each address. One reply for
// a catch and a whole family of gliders for a bullseye. A toss gives way
// to a tight, banked arc out over the sea.
function reply(L,run,receivers){
  const {age,index}=run.impact
  if(age>3.84)return
  const total=run.points[index]?.offset<3.22?receivers.length:1
  const w=run.w
  for(let i=0;i<total;i++){
    const person=receivers[i],u=age-(.23+i*.14)
    if(!person||u<0)continue
    const {at,key,color}=person
    const hand=at[1]+(i===0?2.29:1.96)
    const dir=i===2?1:i===1?-1:key<.33?1:-1
    const start=1.57-(i===0?.08:.33)*dir
    const turn=dir*(.41+.268*key),speed=8.78+2.52*key
    const drift=windAt(w,at[0],hand,at[2])
    const alpha=ease(0,.134,u)*ease(3.13,2.29,u)
    if(!alpha)continue
    const path=t=>{
      const angle=start+t*turn
      const x=at[0]+.52+speed*(Math.cos(start)-Math.cos(angle))/turn+drift.x*t*.41
      const s=at[2]+speed*(Math.sin(angle)-Math.sin(start))/turn+drift.s*t*.41
      const y=hand+5.43*(1-Math.exp(-1.453*t))-1.045*t+.19*Math.sin(6.3*t)
      return V(x,y,s)
    }
    const center=path(u),angle=start+u*turn
    const pitch=Math.atan2(7.89*Math.exp(-1.453*u)-1.045+1.19*Math.cos(6.3*u),speed)
    const rot=new T.Quaternion().setFromEuler(new T.Euler(pitch,-angle,-turn*.85*ease(.18,1.3,u)+.15*Math.sin(key*11+u*7.13),'YXZ'))
    const size=.263+.061*key
    const p=(a,b,c)=>V(a,b,c).multiplyScalar(size).applyQuaternion(rot).add(center)
    const nose=p(0,.07,3.47),keel=p(0,-.63,-1.52),stripe=rgb(color)
    for(const side of [-1,1]){
      const tip=p(3.12*side,.48,-2.11),root=p(.397*side,.047,-1.48)
      const seam=p(side*2.42,.37,-1.953)
      L.segment(nose,root,keel,keel,navy,alpha,alpha)
      L.segment(nose,root,seam,seam,side===dir?ice:[1,.832,.52],alpha,alpha)
      L.segment(nose,seam,tip,tip,stripe,alpha,alpha)
      L.line([root,tip,nose],.029,navy,alpha*.81)
    }
    const tail=[]
    for(let k=0;k<11;k++)tail.push(path(Math.max(0,u-.026*k)))
    L.line(tail,.032,ice,alpha*.81,false)
  }
}

function balconyFlags(L,w,decor,t,cam,run){
  for(const o of decor.ensigns){
    const dist=cam.position.distanceTo(V(o.x,o.y,o.s))
    if(dist>435)continue
    const hit=run?.impact,good=run?.hits>o.index
    const jolt=good&&hit?.index===o.index?Math.exp(-2.1*hit.age):0
    const width=3.68,h=3.29
    const at=(u,v,z=0)=>{
      const k=t*(4+.22*Math.abs(w.wind.x))-o.s-.84*u-4*v
      const sway=(.52*Math.sin(k)+.17*Math.sin(k*1.68+1)+.48*jolt*Math.sin(t*18))*v
      return V(o.x+width*u+v*w.wind.x*.089,o.y-v*h+v*.096*Math.sin(3*t+u*5),o.s+sway+v*w.wind.s*.365-z)
    }
    const slices=dist>108?3:9,ys=dist>108?2:6
    for(let j=0;j<ys;j++)for(let i=0;i<slices;i++){
      const a=i/slices,b=(i+1)/slices,c=j/ys,d=(j+1)/ys
      const shade=.88+.115*Math.sin(t*4-o.s-.81*a-4*c)
      L.segment(at(a,c),at(b,c),at(b,d),at(a,d),good?[shade,.61,.09]:[.047,.291*shade,.821*shade],1,1)
    }
    // An envelope seal opens into a white check on a successful delivery.
    const pt=(u,v)=>at(.5+u,.52+v,.11)
    if(good){
      L.line([pt(-.241,.015),pt(-.151,.085),pt(-.071,.159),pt(.124,-.059),pt(.263,-.217)],.192,ice,1)
    }else{
      L.segment(pt(-.301,0),pt(0,-.353),pt(.301,0),pt(0,.353),ice,1,1)
      const p=(u,v)=>at(.5+u,.52+v,.18)
      L.segment(p(-.106,0),p(0,-.121),p(.106,0),p(0,.121),amber,1,1)
    }
  }
}
function flags(L,w,decor,t,camera){
  const wy=Math.atan2(-w.wind.s,w.wind.x+.19)
  const u=Math.cos(wy),v=Math.sin(wy)
  for(let [x,y,s] of decor.flags){
    const position=V(x,y,s)
    if(position.distanceTo(camera.position)>190)continue
    let size=decor.lights.some(p=>Math.abs(x-p[0])<.03)?1.52:.88
    const pt=(i,top)=>{
      let k=i/10,off=k*.72*Math.sin(t*4.57+i*.73+x)+k*.39*Math.sin(t*7+i*.139+x)
      const h=(.264*Math.sin(k*8+t*3+x)-.31+.172*Math.cos(t*6))*k
      return V(x+(k*3.97*u+v*off)*size,y+(h-.7+.701*top*(1-k))*size,s-(v*k*3.97-u*off)*size)
    }
    for(let i=0;i<10;i++)L.segment(pt(i,1),pt(i,-1),pt(i+1,-1),pt(i+1,1),i===3?ice:[.94,.208+.069*Math.sin(i+t*4),.102],1,1)
  }
}
// Everything from a single lit window to a string of glass pearls fits in
// one draw. A small depth bias lets the light clear its own bulb, while the
// roof or next house still hides it. The last parameter controls the halo.
function lanternGlow(decor,paint,boats){
  const pos=[],shape=[],rng=random(decor.w.id+' globes')
  const add=([x,y,s,width,onset,intensity],drift=0)=>{
    pos.push(x,y,-s);shape.push(width,onset,intensity,drift||-rng(.1,17))
  }
  for(const wick of decor.wicks)add(wick)
  for(const [x,y,s] of decor.lamps){
    add([x,y,s,5.68,.198,1.21])
    // Moths trace dipping circles above the street lights.
    if(rng()<.43)for(let j=0;j<4;j++)add([x,y,s,.823,.64,.96],rng(.1,29))
  }
  for(const [a,b,count] of decor.festoons){
    for(let i=1;i<count;i++){
      const u=i/count
      const drop=4*u*(1-u)*(1.18+.12*Math.cos(.32*a[2]))
      add([...move(point(a,b,u),0,-drop-.026,0),2.15,.279,1.44])
    }
  }
  const lights=decor.lamps.filter(a=>a[1]<5.17).map(([x,y,s])=>({pos:V(x,y,s),gain:1.21}))
  for(const d of decor.w.stops){
    for(let k of [-1,1])lights.push({pos:V(d.x-d.w*.5+3.15,d.y+4.12,d.s+k*d.l*.42),gain:.952})
  }
  for(const [x,y,s] of decor.lights)lights.push({pos:V(x,y,s),gain:.981})
  const start=pos.length
  const fleet=boats.filter(o=>!o.moored).map(o=>{
    add([o.x,2.45,o.s,6.27*o.size,.366,1.235])
    const l={pos:new T.Vector3(),m:o.m,gain:1.05}
    lights.push(l);return l
  })
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
  const centers=new T.InstancedBufferAttribute(new Float32Array(pos),3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('origin',centers)
  g.setAttribute('params',new T.InstancedBufferAttribute(new Float32Array(shape),4))
  g.instanceCount=pos.length/3
  const m=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:paint.uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 origin;
      attribute vec4 params;
      uniform float time,lampsOn,cloud;
      uniform vec4 celebration;
      varying vec2 v;
      varying vec2 l;
      void main(){
        float k=params.w;
        vec3 o=origin;
        float r=params.x;
        float power=smoothstep(params.y-.059,params.y+.065,lampsOn)*params.z;
        if(k>0.){
          float u=k+(1.497+.536*sin(k))*time;
          o.z+=sin(u)*.91+.23*cos(k+3.1*time);
          o.x+=.85*cos(u*1.21)+.217*sin(u*4.);
          o.y+=.32+.633*sin(k+u*1.9)+.076*sin(28.*time+k);
          power*=.56+.41*cos(6.87*u);
        }
        if(k<=0.&&celebration.w>=0.&&celebration.w<1.85){
          float gap=distance(origin,celebration.xyz);
          float pulse=abs(gap-14.*celebration.w);
          power+=params.z*1.03*(1.-smoothstep(.4,4.8,pulse))*(1.-smoothstep(14.,24.,gap));
        }
        vec4 p=viewMatrix*vec4(o,1.);
        float depth=-p.z;
        float far=k>0.?44.:252.;
        power*=smoothstep(1.4,4.,depth)*(1.-smoothstep(.469*far,far,depth))*(1.-cloud);
        power*=.933+.057*cos(k+time*2.43)+.028*cos(k*1.856+time*6.9);
        if(power<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
        float dainty=smoothstep(.719,1.19,params.z);
        power*=1.-dainty*(.216+.43*smoothstep(21.,147.,depth));
        p.xy+=position.xy*(r+max(depth-32.,0.)*(.014-.011*dainty));
        p.z+=min(.347,r*.082);
        v=uv*2.-1.;
        l=vec2(power,dainty);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 v;
      varying vec2 l;
      void main(){
        float radius=dot(v,v);
        float halo=max(0.,exp(-4.96*radius)-.0072);
        float core=exp(-72.*radius);
        vec3 glow=vec3(.594,.287,.063)*halo+vec3(1.14,.918,.381)*core*(.319+l.y);
        gl_FragColor=vec4(glow,l.x);
      }`
  }))
  m.lights=lights
  m.updateBoats=()=>{
    for(let i=0;i<fleet.length;i++){
      const {pos,m}=fleet[i]
      pos.set(0,2.453,1.31).multiplyScalar(m.scale.x).applyQuaternion(m.quaternion).add(m.position)
      if(!m.visible)pos.y=-900
      pos.toArray(centers.array,start+i*3)
    }
    centers.clearUpdateRanges()
    centers.addUpdateRange(start,3*fleet.length);centers.needsUpdate=true
  }
  m.frustumCulled=false;m.renderOrder=3
  return m
}

// A projected shaft cuts the drifting sea haze. Its broad end is at the
// water. The narrow end always points back to the current sun. The same
// geometry in reverse carries the sweep of the lighthouse lens.
function shafts(decor,paint){
  const {w}=decor
  const pos=[],shape=[],rng=random('shafts/'+w.id)
  function sunbreak(x,s,width,strength){
    const n=rng.int(3,5)
    for(let k=0;k<n;k++){
      const u=k-(n-1)*.5
      pos.push(x+u*width*.412,rng(-12,2),-s+u*width*.091)
      shape.push(width*(k?rng(.061,.594):1.21),rng(.72,1.28)*strength,rng(0,TAU),rng(144,212))
    }
  }
  for(const [x,y,s] of decor.lights){
    pos.push(x,y,-s);shape.push(12.6,1,0,-139.)
  }
  if(w.first){
    sunbreak(7,134,32,.131)
    sunbreak(12,219,46,.264)
    sunbreak(64,294,46,.186)
    sunbreak(-35,356,48,.122)
    sunbreak(172,469,64,.252)
  }else{
    for(let s=133;s<w.end+409;s+=rng(96,189))sunbreak(w.coast(s)+rng(-32,120),s,rng(32,59),rng(.138,.227))
    for(const {s} of w.spans)sunbreak(w.coast(s)+53,s+43,41,.166)
  }
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,1,4))
  g.setAttribute('center',new T.InstancedBufferAttribute(new Float32Array(pos),3))
  g.setAttribute('shape',new T.InstancedBufferAttribute(new Float32Array(shape),4))
  g.instanceCount=pos.length/3
  const m=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:paint.uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 center;
      attribute vec4 shape;
      varying vec2 st;
      varying vec4 info;
      uniform vec3 sun;
      uniform vec2 breeze;
      uniform float time,cloud,bright,dusk,night;
      void main(){
        vec3 origin=center;
        vec3 dir=sun;
        float t=uv.y;
        float opacity=shape.y;
        float width=shape.x;
        float lengthwise=abs(shape.w);
        float seed=shape.z;
        if(shape.w<0.){
          float a=-time*1.15-1.9;
          dir=vec3(sin(a),-.064,cos(a));
          origin+=dir*3.37;
          width=1.58+t*width;
          opacity*=.113+.123*dusk+.281*night;
        }else{
          origin.xz+=(breeze+vec2(1.72,-1.33))*sin(.086*time+seed)*5.21;
          width*=1.-.456*t;
          opacity*=(1.-smoothstep(.118,.802,night))*bright*(.708+.256*sin(.41*time+seed));
        }
        vec3 crosswise=cross(dir,cameraPosition-origin);
        float amount=length(crosswise);
        vec3 q=origin+dir*t*lengthwise+(uv.x-.5)*width*crosswise/max(.01,amount);
        vec4 p=viewMatrix*vec4(q,1.);
        st=uv;
        info=vec4(opacity*(1.-cloud)*smoothstep(1.2,16.,amount),seed,sign(shape.w),-p.z);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float dusk,night,time;
      uniform sampler2D wash;
      varying vec2 st;
      varying vec4 info;
      void main(){
        float u=abs(st.x-.5)*2.;
        float v=st.y;
        float weight=info.x*smoothstep(4.,32.,info.w)*(1.-smoothstep(175.,462.,info.w));
        vec2 q=st*vec2(.421,.19)+vec2(info.y,time*.013);
        vec4 rag=texture2D(wash,q);
        vec3 c=mix(vec3(1.,.996,.854),vec3(1.,.787,.492),dusk);
        if(info.z<0.){
          weight*=(1.-smoothstep(.031,1.,v))*(1.-smoothstep(.073,1.,u));
          weight*=.74+.31*rag.r;
          c=mix(vec3(1.,.976,.831),vec3(1.,.782,.493),v);
        }else{
          weight*=smoothstep(0.,.26,v)*(1.-smoothstep(.47,1.,v));
          weight*=(1.-smoothstep(.12,.99,u+.26*(rag.r-.5)))*(.562+.72*rag.r+.142*rag.g);
        }
        gl_FragColor=vec4(c,weight);
      }`
  }))
  m.frustumCulled=false;m.renderOrder=-1;m.material.forceSinglePass=true
  return m
}
function dials(L,decor,hours){
  const ink=[.157,.132,.184]
  for(const {pivot,radius,face,dir} of decor.dials){
    const [x,y,s]=pivot
    const d=Math.hypot(x-L.cam.x,s+L.cam.z)
    if(d>245||dir*(face?L.cam.x-x:-L.cam.z-s)<-.1)continue
    const alpha=ease(245,173,d)
    for(let i=0;i<2;i++){
      const a=hours*(i?TAU:TAU/12)
      const l=i?.892:.603,b=i?.029:.047
      const tip=(u,v)=>{
        const t=radius*(Math.sin(a)*u+Math.cos(a)*v)
        const h=radius*(Math.cos(a)*u-Math.sin(a)*v)
        return V(x-(1-face)*dir*t,y+h,s+face*dir*t)
      }
      L.segment(tip(-.135,0),tip(.151,b),tip(l,0),tip(.151,-b),ink,alpha,alpha)
      L.segment(tip(.078,b*.69),tip(l*.78,b*.52),tip(l*.78,-b*.52),tip(.078,-b*.69),ink,alpha,alpha)
    }
  }
}
function beacon(scene,decor){
  const list=[],lamps=decor.lamps.map(([x,y,s])=>({pos:V(x,y,s),dist:0}))
  const direction=new T.Vector3(),offset=new T.Vector3()
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128
  const c=canvas.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64)
  for(const [p,a] of [[0,1],[.08,.81],[.24,.4],[.46,.128],[.76,.037],[1,0]])g.addColorStop(p,'rgba(253,193,90,'+a+')')
  c.fillStyle=g;c.fillRect(0,0,128,128)
  const tex=new T.CanvasTexture(canvas)
  for(const [x,y,s] of decor.lights){
    const m=new T.Sprite(new T.SpriteMaterial({map:tex,blending:T.AdditiveBlending,transparent:true,opacity:.67,depthWrite:false,color:0xffd991}))
    const flare=new T.Sprite(m.material.clone())
    m.renderOrder=3;flare.renderOrder=3
    scene.add(m,flare)
    list.push({x,y,s,m,flare})
  }
  return {dispose(){for(const {m,flare} of list){scene.remove(m,flare);m.material.dispose();flare.material.dispose()}tex.dispose()},
    update(t,cam,uniforms,lights){
      const cloud=uniforms.cloud.value
      if(uniforms.lampsOn.value>.045){
        const stops=decor.w.stops
        const d=stops.reduce((a,b)=>Math.abs(b.s+cam.position.z)<Math.abs(a.s+cam.position.z)?b:a)
        uniforms.gallery.value.set(d.x-d.w/2+2.357,d.y+3.475,-d.s,d.l*.5)
        for(const l of lamps)l.dist=l.pos.distanceTo(cam.position)
        lamps.sort((a,b)=>a.dist-b.dist)
        // Fade contributions before a light leaves the nearest six, so
        // crossing an alley never snaps a pool of light out of existence.
        const cutoff=Math.min(127,lamps[6]?.dist??127)
        uniforms.quay.value.forEach((v,i)=>{
          const o=lamps[i]
          if(!o){v.set(0,0,0,0);return}
          const {x,y,z}=o.pos
          v.set(x,y,z,ease(cutoff,cutoff-13,o.dist)*(.95+.05*Math.sin(t*5.4+x)))
        })
        cam.getWorldDirection(direction)
        for(const lamp of lights){
          offset.subVectors(lamp.pos,cam.position)
          lamp.dist=offset.length()+196*(1-ease(.3,.87,direction.dot(offset.normalize())))
        }
        lights.sort((a,b)=>a.dist-b.dist)
        const range=Math.min(232,lights[8]?.dist??232)
        uniforms.waterLights.value.forEach((v,i)=>{
          const light=lights[i]
          if(!light){v.set(0,0,0,0);return}
          const {x,y,z}=light.pos
          v.set(x,y,z,ease(range,range-29,light.dist)*light.gain)
        })
      }
      for(let {x,y,s,m,flare} of list){
        let a=Math.atan2(cam.position.x-x,cam.position.z+s)
        const k=Math.max(0,Math.cos(t*1.15+a+1.9))
        const power=k**10
        const z=6+power*16
        m.material.opacity=(.56+.45*k)*(1-cloud)
        m.position.set(x+Math.sin(a)*3.72,y,-s+Math.cos(a)*3.72)
        m.scale.set(z,z,1)
        flare.material.opacity=power*(1-cloud)*.84;flare.scale.set(34,1.17,1);flare.position.copy(m.position)
      }
    }}
}
// The same breeze that carries the parcel pulls on the cloth. Pin each
// pennant's top edge to a sagging wire, then curl its loose point downwind.
const regatta=[[.97,.22,.117],honey,[.049,.62,.66],ice,[.92,.251,.321]]
function pennants(L,decor,t,w){
  for(const [a,b,n] of decor.festoons){
    const dx=(a[0]+b[0])*.5-L.cam.x,dz=(a[2]+b[2])*.5+L.cam.z
    const far=Math.hypot(dx,dz)
    if(far>235)continue
    const opacity=ease(235,156,far)
    const gust=windAt(w,a[0],a[1],a[2])
    const s=1.18+.12*Math.cos(.32*a[2])
    const anchor=k=>V(lerp(a[0],b[0],k),lerp(a[1],b[1],k)-4*k*(1-k)*s,lerp(a[2],b[2],k))
    const wire=[]
    for(let j=0;j<n;j++){
      const v=(j+.5)/n,q=t*4.81-j*.815+a[0]
      const left=anchor((j+.094)/n),right=anchor((j+.906)/n)
      const flick=.16*Math.sin(q*1.17)+.09*Math.sin(q*2.19)
      const tip=anchor(v).add(V(gust.x*.134+.087*Math.cos(q),-1.04+.164*Math.cos(q)+.73*Math.abs(flick),.15*gust.s+flick-.066))
      const mid=anchor(v).lerp(tip,.4).add(V(.052,.012,-.174+.087*Math.sin(q)))
      const color=regatta[(j+Math.round(Math.abs(a[0])))%regatta.length]
      wire.push(anchor(j/n))
      L.segment(left,right,mid,mid,color,opacity,opacity)
      L.segment(left,mid,tip,tip,color,opacity,opacity)
      L.segment(right,mid,tip,tip,color.map(c=>c*(.78+.15*Math.cos(q))),opacity,opacity)
    }
    wire.push(anchor(1))
    L.line(wire,.027,navy,.88*opacity)
  }
}
function smoke(L,p,decor,t,w){
  for(let [x,y,s] of decor.smoke){
    const d=Math.hypot(x-p.x,s-p.s)
    if(d>143)continue
    let points=[]
    for(let i=0;i<14;i++){
      const j=i/14
      const u=t*1.41-j*6.12+s
      let drift=w.wind.x*j*2.41+j*1.45
      points.push(V(x+j*Math.sin(u)*.677+drift,y+j*5.88,s+j*Math.cos(u)*.75+w.wind.s*j))
    }
    L.line(points,.42,ice,.18*ease(143,62,d))
    L.line(points,.17,ice,.18*ease(143,62,d))
  }
}

// Tiny gusts remain in world space. On a dive the glider visibly overtakes
// them. The few long strokes come from the relative velocity of the air.
function drafts(L,p,t,rand){
  const dive=ease(20.2,30.5,p.speed),brake=clamp(p.load*.45)
  const strength=Math.max(dive,brake*.36,Math.abs(p.bank)*.41)
  const force=Math.max(.13,strength)
  const vapor=ease(0,1.4,p.t)
  const mod=x=>x-Math.floor(x+.5)
  const flow=V(p.vx-p.wx,p.vy,p.vs-p.ws).normalize()
  const normal=V(Math.cos(p.yaw),0,-Math.sin(p.yaw))
  for(let i=0;i<92;i++){
    const [a,b,c,d]=rand[i]
    const x=p.x+mod(a+(p.wx*t*.28-p.x)/50)*50
    const y=p.y+mod(b+(.4*t-p.y)/34)*34
    const s=p.s+mod(c+(p.ws*t*.19-p.s)/59)*59
    const q=V(x,y,s),dist=q.distanceTo(L.cam)
    const f=ease(32,18,dist)*ease(4.8,11,dist)*vapor
    if(f<.01)continue
    const size=.015+.032*d
    const flicker=.59+.36*Math.sin(3*t+45*c)
    const w=(.16+d*.74)*(.23+strength*4.8)
    const start=q.clone().addScaledVector(flow,w),end=q.clone().addScaledVector(flow,-w*.29)
    const cross=normal.clone().multiplyScalar(size)
    cross.y=size*Math.sin(t*6+a*78)
    const clr=i%7||dive>.14?ice:honey
    const mid=q.clone().addScaledVector(flow,w*.29)
    const fade=f*(.18+flicker*.47+strength*.15)
    L.segment(start,start,mid.clone().add(cross),mid.clone().sub(cross),clr,.03,fade)
    L.segment(mid.clone().sub(cross),mid.clone().add(cross),end,end,clr,fade,0)
  }
  if(dive>.03||brake>.09){
    const origin=V(p.x,p.y,p.s)
    for(let i=0;i<14;i++){
      const [a,b,c,d]=rand[i],k=i%2?1:-1
      const u=mod(a+t*1.13)+.5
      const stream=[]
      for(let j=0;j<5;j++){
        const f=j/4
        const q=origin.clone().addScaledVector(normal,(4.34+b*7+.18*Math.sin(u*3+i+f))*k)
        q.y+=c*12.61-6.7-.34*Math.cos(3*f+u*8+i)
        q.addScaledVector(flow,(1-u)*27-9-f*(4+d*6))
        stream.push(q)
      }
      L.line(stream,.014+.016*c,ice,force*.62*Math.sin(u*PI))
    }
  }
}

// An indigo paper shadow of the fastest clean run. It disappears when the
// two wings line up on screen, and whenever the pilot needs to see the deck.
function pacePlane(L,run,camera){
  const path=run.bestPath
  if(!path||!run.showBest||run.thrown||run.state!=='fly'||run.p.t<2.2)return
  const cur=run.clock*20,p=run.p,g=run.goal
  if(cur>=path.length-1)return
  const sample=frame=>{
    const j=Math.floor(frame),a=path[j],b=path[j+1],f=frame-j
    const pos=V(lerp(a.x,b.x,f),lerp(a.y,b.y,f),lerp(a.s,b.s,f))
    const rot=new T.Quaternion().setFromEuler(new T.Euler(
      .765*lerp(a.pitch,b.pitch,f),-lerp(a.yaw,b.yaw,f),-.953*lerp(a.bank,b.bank,f),'YXZ'))
    return (x,y,s)=>V(x,y,s).applyQuaternion(rot).add(pos)
  }
  const at=sample(cur),center=at(0,0,0),pilot=V(p.x,p.y,p.s)
  const sep=pilot.distanceTo(center)
  if(sep<3||sep>104||center.clone().applyMatrix4(camera.matrixWorldInverse).z>-9)return
  const a=center.clone().project(camera),b=pilot.project(camera)
  const spacing=Math.hypot((a.x-b.x)*camera.aspect,a.y-b.y)
  const alpha=ease(3,7.8,sep)*ease(104,63,sep)*ease(.205,.56,spacing)
    *ease(68,117,distance(p,g))*ease(2.2,3.4,p.t)*ease(1.32,.94,Math.abs(a.x))
    *ease(1.32,.94,Math.abs(a.y))*ease(9,16,L.cam.distanceTo(center))
  if(alpha<.015)return
  const indigo=[.109,.315,.744],glaze=[.398,.834,1],pearl=[1,.966,.817]
  const nose=at(0,.06,3.51),keel=at(0,-.59,-1.61)
  for(const side of [-1,1]){
    const root=at(.35*side,.13,-1.49),tip=at(2.94*side,.295,-1.98)
    const fold=at(1.36*side,.213,-1.68),stripe=at(2.59*side,.29,-1.91)
    L.segment(nose,root,keel,keel,indigo,alpha*.69,alpha*.66)
    L.segment(nose,root,fold,fold,glaze,alpha*.54,alpha*.72)
    L.segment(nose,fold,tip,tip,indigo,alpha*.63,alpha*.73)
    L.segment(nose,stripe,tip,tip,pearl,alpha*.93,alpha*.92)
    L.line([root,nose,tip,root],.059,pearl,alpha*.93)
    const stream=[]
    for(let i=0;i<=27&&i<=cur;i++){
      const pos=sample(cur-i)(2.94*side,.295,-1.98)
      if(pos.distanceTo(L.cam)<7)break
      stream.push(pos)
    }
    L.line(stream,.078,indigo,.49*alpha,false)
    L.line(stream,.041,glaze,.83*alpha,false)
  }
}

// A pair of sunlit terns banks into the next wide thermal. Their path is
// sampled from an actual feasible glide and stays out of the landing cue.
function escorts(L,run,t){
  if(!run?.goal||run.w.first||run.thrown||run.state!=='fly')return
  const p=run.p,route=run.w.proof.returns
  const lead=p.s+71
  const k=route.findIndex(q=>q.s>=lead)
  if(k<1||p.t<2)return
  const a=route[k-1],b=route[k]
  const f=clamp((lead-a.s)/(b.s-a.s))
  const x=lerp(a.x,b.x,f),y=lerp(a.y,b.y,f)
  const direction=lerp(a.yaw,b.yaw,f)
  const sep=Math.abs(x-p.x),ds=run.goal.s-p.s
  const alpha=ease(2.04,3.26,p.t)*ease(134,61,sep)*ease(137,253,ds)
  if(alpha<=.02)return
  for(let side of [-1,1]){
    const u=t+side*11.3
    const dx=side*(4.75+Math.sin(u*.72)*4.1)+2.3*Math.cos(u*.63)
    const z=lead+side*4.91+Math.cos(u)*2
    const h=y+6.61+side*2.72+Math.cos(u*1.34)*2.13
    tern(L,x+dx,h,z,direction,.32*Math.sin(u*.82)-.4*a.bank,.27*Math.sin(u*7),1.5,114+(1-alpha)*124,true)
    const streak=[]
    for(let i=0;i<12;i++){
      const v=i/11
      streak.push(V(x+dx+Math.sin(direction)*-v*13+.59*Math.sin(v*4)+side*1.71,h-v*.74+Math.sin(u*2.5-4*v)*.43,z-v*13*Math.cos(direction)))
    }
    L.line(streak,.072,honey,alpha*.76,false)
  }
}

function scatter(L,p,t,roosts,reset){
  for(const o of roosts){
    if(reset)o.at=null
    const d=Math.hypot(p.x-o.x,p.y-o.y,p.s-o.s)
    if(d>168)continue
    if(o.at===null&&d<34)o.at=t
    const delta=o.at==null?0:t-o.at
    if(delta>6.1)continue
    for(let i=0;i<o.count;i++){
      const m=i-(o.count-1)/2
      const side=i%2?1:-1
      const v=clamp(delta-i*.052,0,6)
      const dir=o.yaw+m*.162+side*v*.31
      const x=o.x+m*1.13+Math.sin(dir*.7+o.yaw*.3)*v*8.86
      const s=o.s+v*(6.23+Math.cos(dir)*3.3)
      const h=o.y+.27+v*(4.72+.54*m)+1.8*Math.sin(v*1.72)+.11*Math.sin(i*4+t*3)
      const roll=side*.43*Math.sin(2*v)
      const f=ease(0,.23,v)
      tern(L,x,h,s,dir,roll,-.078+.46*f*Math.sin(v*13),.729+.151*f,114+125*ease(3.8,6,v),false,f)
    }
  }
}

// Index small exposed stretches of coast by latitude. Use the normals to
// choose the incoming swell or its counter-current on the lee side.
function shoals(w,shore){
  const r=random(w.id+' salina'),rows=new Map(),used=new Set()
  const rocks=w.cove?w.rocks.concat(w.cove.rocks):w.rocks
  for(const {x,s,nx,ns} of shore){
    const cell=Math.floor(x/10.6)+Math.floor(s/10.6)*512
    if(used.has(cell))continue
    const a=x+nx*2.27,b=s+ns*2.27
    if(w.lots.some(o=>Math.abs(o.s-b)<o.l*.528&&Math.abs(o.x-a)<o.w*.532))continue
    if(rocks.some(o=>((o.s-b)/o.l)**2+((o.x-a)/o.w)**2<.179))continue
    const row=Math.floor(s/80)
    if(!rows.has(row))rows.set(row,[])
    const [u,v,rate]=rollers[nx*.181+ns*.103>0?0:1]
    const phase=((x*u+s*v-PI*.5)*Math.sign(rate)%TAU+TAU)%TAU
    rows.get(row).push({x,s,nx,ns,rate:Math.abs(rate),phase,force:r(.601,1.19),id:r.int(0,79)})
    used.add(cell)
  }
  return rows
}

function breakers(L,p,decor,rows,t,rand,night){
  let roar=0,pan=0
  const row=Math.floor(p.s/80)
  const light=tint([.99,.997,.955],[.584,.918,1],night)
  const foam=tint([.535,.928,.968],[.095,.892,1],night)
  for(let i=row-2;i<=row+2;i++){
    const list=rows.get(i)
    if(!list)continue
    for(const o of list){
      const {x,s,nx,ns,phase,rate}=o
      const dx=x-p.x,ds=s-p.s,dist=dx*dx+ds*ds
      if(dist>124*124)continue
      const a=((phase+rate*t)%TAU+TAU)%TAU/rate
      if(a>1.73)continue
      // Wave interference decides which crests throw a fan of spray.
      const f=o.force*ease(-.032,.322,swell(x,s,t-a))
      if(f<.112)continue
      const proximity=Math.sqrt(dist+p.y*p.y)
      const volume=f*ease(62,9,proximity)*ease(0,.104,a)*ease(1.41,.19,a)
      if(volume>roar){
        roar=volume
        pan=(dx*Math.cos(p.yaw)-ds*Math.sin(p.yaw))/Math.max(proximity,1)
      }
      if(L.n>38800||(x-L.cam.x)*L.facing.x-(s+L.cam.z)*L.facing.z-L.cam.y*L.facing.y< -7)continue
      const opacity=f*ease(124*124,57*57,dist)*ease(0,.06,a)
      const at=(u,v,h)=>{
        const ax=x-ns*u+nx*v,b=s+nx*u+ns*v
        return V(ax,h+swell(ax,b,t)+.123,b)
      }
      const ring=[]
      for(let j=0;j<=9;j++){
        const theta=(j/9-.5)*2.74
        const r=a*(5.7-a*1.2)+.2*Math.cos(12*theta+a*4)
        ring.push(at(Math.sin(theta)*(r+1.67),Math.cos(theta)*r,.021))
      }
      L.line(ring,.236,foam,opacity*ease(1.72,.31,a))
      if(a>1.18)continue
      for(let j=0;j<24;j++){
        const [u,v,w,b]=rand[o.id+j],q=a-v*.197
        if(q<=0)continue
        const speed=(5.1+6.13*b)*(.68+.32*f)
        const h=q*(speed-11.66*q)
        if(h<=0)continue
        const side=(u-.5)*(4.7+q*5.17)
        const far=.126+q*(2+3.27*w)
        const alpha=opacity*ease(.0,.063,q)*ease(.974,.374,q)
        const center=at(side,far,h)
        if(j<8){
          const root=at(side*.63,far*.42,h*.09)
          const path=[root,at(side*.78,far*.67,h*.73),center,at(side*1.03,far+.16,h+.08)]
          L.line(path,.274+.32*w,foam,.38*alpha)
          L.line(path,.054+.123*w,light,.62*alpha)
        }else{
          const width=.032+.112*v
          L.segment(center.clone().add(V(width,0,0)),center.clone().add(V(0,-width*1.45,0)),
            center.clone().add(V(-width,0,0)),center.clone().add(V(0,width*1.45,0)),light,alpha,.53*alpha)
        }
      }
    }
  }
  decor.breaker=roar
  decor.direction=pan
}

function seaSkim(L,p,t,rand){
  if(p.skim<.04)return
  const aft=V(-Math.sin(p.yaw),0,-Math.cos(p.yaw))
  const side=V(Math.cos(p.yaw),0,-Math.sin(p.yaw))
  for(let sign of [-1,1]){
    let crest=[]
    for(let i=0;i<36;i++){
      const u=(t*1.128+rand[i][0])%1
      const v=i/35
      const pos=V(p.x,.22,p.s).addScaledVector(aft,9.1*u+1.43).addScaledVector(side,sign*(.31+u*(2.67+rand[i][1]*2.13)))
      const w=.03+.11*rand[i][2]
      const z=Math.sin(u*PI)*p.skim
      pos.y+=z*(.87+rand[i][3]*1.45)
      L.segment(pos.clone().add(V(w,0,0)),pos.clone().add(V(0,-w,0)),pos.clone().add(V(-w,0,0)),pos.clone().add(V(0,w,0)),ice,z,z)
      const q=V(p.x,.148,p.s).addScaledVector(aft,v*13.45).addScaledVector(side,sign*(.29+v*5.72+.21*Math.cos(t*15+v*16)))
      q.y+=swell(q.x,-q.z,t)
      crest.push(q)
    }
    L.line(crest,.248,ice,p.skim)
  }
}

// Crown, droplets and a series of broken rings. Only the glider throws
// water up to wing height. A lost parcel makes a smaller, round splash.
function splash(L,p,t,age,rand,size){
  if(age>1.843)return
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
  const drift=size*(1-Math.exp(-age*5.36))*2.32
  const pt=(u,v,h)=>{
    const x=p.x+cos*u+sin*(v+drift),s=p.s-sin*u+cos*(v+drift)
    return V(x,swell(x,s,t)+.133+h,s)
  }
  const foam=[.647,.978,1]
  for(let i=0;i<3;i++){
    const a=age-i*.183
    if(a<0||a>1.49)continue
    const force=ease(1.49,.347,a)*ease(0,.082,a)
    const radius=(.771+6.49*a-1.71*a*a)*size
    for(let j=0;j<5;j++){
      const arc=[]
      for(let k=0;k<=11;k++){
        const theta=(j+.914*k/11)*TAU/5+t*.146+i
        const r=radius+size*.117*Math.sin(theta*12+t*6)
        arc.push(pt((r+.84*size)*Math.sin(theta),r*Math.cos(theta),0))
      }
      L.line(arc,.113*size,ice,force*.931)
    }
  }
  if(age>.968)return
  for(let i=0;i<93;i++){
    const [a,b,c,d]=rand[i],v=age-b*.122
    if(v<0)continue
    const angle=a*TAU,r=size*(1.04+v*(1.8+c*5.1))
    const h=v*size*(3.31+8.67*d-14.27*v)
    if(h<0)continue
    const x=(r+.93*size)*Math.sin(angle),s=r*Math.cos(angle)
    const f=ease(.95,.51,v)*(.59+b*.41)
    const z=size*(.054+.097*b)*(1-.582*v)
    const center=pt(x,s,h)
    const edge=V(cos*z,0,-sin*z)
    const tip=V(sin*z,z*(.817+1.69*c),cos*z)
    L.segment(center.clone().add(edge),center.clone().sub(tip),center.clone().sub(edge),center.clone().add(tip),i%4?ice:foam,f,f)
    if(i%3===0&&v<.447){
      const points=[pt(x*.81,s*.81,0),pt(x*.96,s*.96,h*.61),center]
      L.line(points,.133*size,i%2?ice:foam,.67*f*ease(.447,.183,v))
    }
  }
}
function paperFlakes(L,p,age,rand){
  if(age>1.64)return
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
  const ink=[.852,.224,.073]
  for(let i=0;i<33;i++){
    const [a,b,c,d]=rand[i]
    const u=age-.067*a
    if(u<0)continue
    const h=(1-Math.exp(-u*3.51))
    const spin=11*u+TAU*a,alpha=ease(1.64,.416,u)*(.579+.42*c)
    const sideways=(b-.5)*(9.38*h+1.16)+Math.sin(spin)*.196
    const aft=h*(1.23+4.01*c)
    const y=p.y+u*(5.61*d+.41-u*5.63)+.38*Math.cos(spin*.5)
    const q=V(p.x+cos*sideways-sin*aft,y,p.s-sin*sideways-cos*aft)
    const z=.069+.117*a
    const e=V(z*Math.sin(spin),z*.91*Math.cos(spin),z*Math.cos(spin*.527))
    const k=V(-z*Math.cos(spin),z*Math.sin(spin),.078)
    L.segment(q.clone().add(e),q.clone().sub(k),q.clone().sub(e),q.clone().add(k),i%6?ice:ink,alpha,.77*alpha)
  }
}
function fountains(L,p,decor,t,rand,sky){
  const night=sky.night.value
  const chalk=tint(tint(ice,[1,.816,.685],sky.dusk.value),[.636,.871,.985],night)
  const glass=tint([.333,.847,.861],[.184,.677,.897],night)
  for(let o of decor.springs){
    const {x,y,s,reach,phase}=o
    const dist=Math.hypot(p.x-x,p.s-s)
    if(dist>217)continue
    const opacity=ease(217,129,dist)
    const drop=Math.sqrt(2*y/9.81),curl=phase+3.91*t
    const line=(f,d)=>V(x+f*reach*(1+.046*Math.sin(19*d+phase)+.061*Math.sin(curl-f*9+d*4))+.099*Math.cos(f*15-t*4),
      .188+(y-.188)*(1-f*f),s+d*(1.26+.08*Math.cos(8*f)+.847*f*f)+.14*f*Math.sin(t*2+d*6))
    for(let j=0;j<10;j++){
      let a,b
      let prev=0
      for(let i=0;i<=21;i++){
        const u=i/21
        const c=line(u,j/5-1),d=line(u,(j+1)/5-1)
        const mist=.174+.357*(.5+.5*Math.sin(phase+(u-t/drop)*21+1.34*j))
        if(i)L.segment(a,b,d,c,j%4===1||j===7?glass:chalk,opacity*prev,opacity*mist)
        a=c;b=d;prev=mist
      }
    }
    const local=opacity*ease(93,52,dist)
    if(local>.01){
      // Highlights shed from the lip accelerate along individual
      // streamlines, then break free as droplets near the bottom.
      for(let j=0;j<43;j++){
        const [r,v,d,z]=rand[44+j]
        const f=(t/drop+v)%1,trace=[]
        const width=2.17*r-1.08
        const k=local*ease(.006,.16,f)*ease(1,.93,f)
        for(let i=0;i<4;i++){
          const u=Math.max(.001,f-i*(.009+d*.023))
          const q=line(u,width)
          q.x+=.134+u*u*u*z*.739
          trace.push(q)
        }
        L.line(trace,.025+.079*z,chalk,k*(.46+d*.548),false)
      }
      const dx=x+reach-p.x,ds=s-p.s
      const range=Math.hypot(dx,ds,p.y)
      const voice=ease(47,7,range)*(.41+.055*Math.sin(curl))
      if(voice>decor.breaker){
        decor.breaker=voice
        decor.direction=(dx*Math.cos(p.yaw)-ds*Math.sin(p.yaw))/Math.max(1,range)
      }
    }
    for(let j=0;j<27;j++){
      const [u,v,k,d]=rand[j],a=(t*.866+u)%1,z=v*TAU
      let pos=V(x+reach+Math.sin(z)*a*3.64,.24+a*(1-a)*6.89*(.24+k),s+Math.cos(z)*a*3.41)
      const h=.079+.27*a*d
      L.segment(pos.clone().add(V(h,0,.08)),pos.clone().add(V(0,-h,0)),pos.clone().add(V(-h,0,0)),pos.clone().add(V(0,h,0)),chalk,opacity*(1-a),opacity*(1-a))
    }
    for(let j=0;j<5;j++){
      const ring=[]
      const radius=(j+t*1.83+phase)%5.1
      for(let k=0;k<25;k++){
        const r=radius+.3*Math.sin(k+t*3.5),a=k/24*TAU
        const xx=x+reach+r*Math.sin(a),z=s+r*Math.cos(a)
        ring.push(V(xx,swell(xx,z,t)+.117,z))
      }
      L.line(ring,.23,j%2?chalk:glass,opacity*(1-radius*.17))
    }
  }
}
