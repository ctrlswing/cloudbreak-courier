// The map uses east (x), up (y), and distance north (s). Render north as -Z.
// All velocities are in m/s. Simulation ticks are independent of the display.
export const STEP=1/120, PI=Math.PI, TAU=PI*2
export const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n))
export const lerp=(a,b,t)=>a+(b-a)*t
export const ease=(a,b,n)=>{let t=clamp((n-a)/(b-a));return t*t*(3-2*t)}
export const damp=(n,to,k,dt)=>lerp(n,to,1-Math.exp(-dt*k))
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export function hash(str){
  let h=2166136261
  for(const c of String(str))h=Math.imul(h^c.charCodeAt(0),16777619)
  return (h^(h>>>16))>>>0
}
export function random(seed){
  let t=typeof seed==='number'?seed:hash(seed)
  const r=(lo=0,hi=1)=>{
    t=(t+0x6D2B79F5)|0
    let x=Math.imul(t^t>>>15,1|t)
    x=x+Math.imul(x^x>>>7,61|x)^x
    return lo+(hi-lo)*((x^x>>>14)>>>0)/4294967296
  }
  r.pick=a=>a[Math.floor(r(0,a.length))]
  r.int=(lo,hi)=>Math.floor(r(lo,hi+1))
  return r
}
// The two original tunings are retained for regression flights.
export const feels={
  courier:{bankIn:5.15,bankOut:6.45,turn:1.04,pitchRate:4.35,return:3.88,gravity:12.94,drag:.222,trim:17.2,maxDive:.756,maxClimb:.55,sink:1.14},
  feather:{bankIn:6.6,bankOut:8.1,turn:1.14,pitchRate:5.4,return:4.8,gravity:11.6,drag:.44,trim:16.8,maxDive:.69,maxClimb:.46,sink:1.04},
  dart:{bankIn:4.1,bankOut:3.2,turn:.97,pitchRate:3.6,return:2.6,gravity:13,drag:.19,trim:16.8,maxDive:.8,maxClimb:.57,sink:1.15}
}
export function launch(route){
  const a=route.start
  return {x:a.x,y:a.y,s:a.s,yaw:a.yaw,bank:0,pitch:a.pitch,speed:16.8,t:0,lift:0,stall:0,flutter:0,breakTime:0,skim:0,wx:0,ws:0,vy:-4,vx:0,vs:16.8,load:0}
}
export function windAt(route,x,y,s,out={}){
  const w=route.wind
  const f=1+w.gust*Math.sin(s*.021+w.phase+x*.007)
  out.x=w.x*f
  out.s=w.s*f
  out.up=0
  for(const jet of route.lifts){
    const a=jet.x-x,b=jet.s-s
    if(Math.abs(a)>jet.r || Math.abs(b)>jet.r) continue
    const force=ease(1,.13,(a*a+b*b)/(jet.r*jet.r))*ease(jet.top+12,jet.top-6,y)
    out.up+=force*jet.power
    // The sheltered core at the foot of the first arch catches an especially
    // low pass. The high line samples the softer air above it.
    if(jet.core)out.up+=force*jet.core*ease(33,13,y)
    if(!jet.recovery){
      out.x-=b*.039*force
      out.s+=a*.039*force
    }
  }
  return out
}
const wind={}
// Positive turn banks right, positive pitch pulls the nose above trim.
export function fly(p,input,route,dt=STEP,feel=feels.courier){
  const {turn,pitch}=input
  const w=windAt(route,p.x,p.y,p.s,wind)
  p.t+=dt
  const launchTrim=(route.start.dip||0)*ease(5.4,1.7,p.t)
  const desired=pitch*(pitch>0?feel.maxClimb:feel.maxDive)+launchTrim*(1-Math.abs(pitch))
  // The folded tips rattle first. Once separated, flow must reattach
  // before the elevator can load the wing again, even with climb held.
  p.flutter=damp(p.flutter,ease(13.45,9.62,p.speed),10.4,dt)
  if(p.speed<9.45&&p.breakTime<=0)p.breakTime=1.13
  p.breakTime=Math.max(0,p.breakTime-dt)
  const stall=feel===feels.courier?ease(0,.38,p.breakTime):ease(11.2,7.6,p.speed)
  p.stall=damp(p.stall,stall,9.6,dt)
  const target=lerp(desired,Math.min(-.38,desired),p.stall)
  const prev=p.pitch
  p.pitch=damp(p.pitch,target,pitch||p.stall>.2?feel.pitchRate:feel.return,dt)
  p.load=damp(p.load,(p.pitch-prev)/dt*p.speed/10,6,dt)
  p.bank=damp(p.bank,turn*.96*(1-.38*p.stall),turn?feel.bankIn:feel.bankOut,dt)
  const bank=Math.abs(p.bank)
  p.yaw+=p.bank*feel.turn*(17/(p.speed*.58+7))*(1-.3*p.stall)*dt
  const excess=p.speed-feel.trim
  const ground=feel===feels.courier?ease(6.1,1.45,p.y):0
  p.skim=damp(p.skim,ground,7,dt)
  const drag=feel.drag*excess*(1+.022*Math.max(0,excess))*(1-p.skim*.47)
  p.speed=clamp(p.speed+dt*(-feel.gravity*Math.sin(p.pitch)-drag-.88*bank*bank),6.5,36)
  p.lift=damp(p.lift,w.up,3.2,dt)
  p.wx=w.x;p.ws=w.s
  const horiz=p.speed*Math.cos(p.pitch)
  p.vx=Math.sin(p.yaw)*horiz+p.wx
  p.vs=Math.cos(p.yaw)*horiz+p.ws
  p.vy=Math.sin(p.pitch)*p.speed-feel.sink*(1-p.skim*.81)-.91*bank*bank-3.6*p.stall-1.16*p.flutter+p.lift
  p.x+=p.vx*dt;p.s+=p.vs*dt;p.y+=p.vy*dt
  return p
}
export function release(p){
  return {x:p.x,y:p.y-.87,s:p.s,vx:p.vx,vy:p.vy-.42,vs:p.vs,t:0,yaw:p.yaw}
}
export function fall(b,route,dt=STEP){
  const w=windAt(route,b.x,b.y,b.s,wind)
  b.vx+=(w.x-b.vx)*dt*.235
  b.vs+=(w.s-b.vs)*dt*.235
  b.vy+=(-13.8-.112*b.vy+.24*w.up)*dt
  b.x+=b.vx*dt;b.s+=b.vs*dt;b.y+=b.vy*dt
  b.t+=dt
  return b
}
export function distance(a,b){return Math.hypot(a.x-b.x,a.s-b.s)}
export function nearDeck(a,d,margin=0){
  return Math.abs(a.x-d.x)<=d.w*.5-margin && Math.abs(a.s-d.s)<=d.l*.5-margin
}
// Shared by limestone geometry and contact tests. The survey uses a
// conservative, untapered cylinder so shortcut clearance is independent
// of the small, decorative ledges on the surface.
export const rockTaper=k=>1.035-.235*ease(.12,.51,k)-.22*ease(.87,1,k)
export function collision(world,p,r=.86,parcel=false){
  if(p.y<r*.7) return 'sea'
  if(world.highland&&p.y<=world.highland(p.x,p.s)+r*.71)return 'cliff'
  const band=world.grid[Math.floor(p.s/32)]
  if(!band)return ''
  for(const obj of band){
    if(obj.soft&&r<3.5)continue
    if(p.y>obj.top+r||p.y<obj.bottom-r||Math.abs(p.x-obj.x)>obj.w*.5+r||Math.abs(p.s-obj.s)>obj.l*.5+r)continue
    if(obj.kind==='rock'){
      const taper=r>=3.5?1.07:rockTaper(p.y/obj.top)
      if(((p.x-obj.x)/(obj.w*.5*taper+r))**2+((p.s-obj.s)/(obj.l*.5*taper+r))**2>1)continue
    }
    if(obj.span){
      const half=obj.span*.395,offset=Math.abs((p.x-obj.x1)%obj.span-obj.span*.5)+r
      if(offset<half&&p.y+r<Math.min(obj.top-3.4,obj.spring+obj.height*Math.sqrt(1-(offset/half)**2)))continue
    }
    if(obj.kind==='deck'&&parcel)continue
    return obj.kind
  }
  return ''
}
export function predict(p,world,deck,hitTest=false,step=1/60){
  const b=release(p)
  if(b.y<=deck.y)return Object.assign(b,{under:true,good:false})
  while(b.y>deck.y&&b.t<6){
    fall(b,world,step)
    if(hitTest && b.y>deck.y && (b.blocked=collision(world,b,.24,true))){
      break
    }
  }
  b.good=b.y<=deck.y&&!b.blocked&&nearDeck(b,deck)
  return b
}
