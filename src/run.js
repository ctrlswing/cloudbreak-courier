import {launch,fall,release,predict,nearDeck,collision,fly,distance,STEP,feels} from './flight.js'

export const pad=n=>String(n).padStart(2,'0')
export function clock(seconds,fine=false){
  const c=Math.floor(seconds*100+.00001)
  return pad(Math.floor(c/6000))+':'+pad(Math.floor(c/100)%60)+(fine?'.'+pad(c%100):'')
}
export function better(a,b){
  return !b||a.drops>b.drops||(a.drops===b.drops&&a.time<b.time)
}

// Some browsers round successive 60 Hz frame times to 16 and 17 ms.
// Snap cumulative wall time to the nearest 120 Hz tick and retain any
// rounding error. Otherwise a short bank can lose a whole physics tick.
export class FrameClock{
  constructor(){this.remainder=0}
  advance(dt,reset=false){
    if(reset)this.remainder=0
    const elapsed=Math.max(0,Math.round((dt+this.remainder)/STEP))*STEP
    this.remainder+=dt-elapsed
    return elapsed
  }
}

// The courier's ghost only needs changes of direction and pitch. Reconstruct
// a clean personal best with the original 120 Hz physics, then sample the
// result at 20 Hz. It never collides, steers for you or changes your score.
export function bestLine(w,record){
  if(!record||record.drops!==w.stops.length||record.version!==1)return null
  const ticks=Math.round(record.time/STEP),tape=record.line
  if(!(ticks>0&&ticks<=120*300)||!Array.isArray(tape)||!tape.length||tape.length>ticks)return null
  const p=launch(w),input={turn:0,pitch:0},path=[]
  const sample=()=>path.push({x:p.x,y:p.y,s:p.s,yaw:p.yaw,pitch:p.pitch,bank:p.bank})
  let i=0
  sample()
  for(let n=0;n<ticks;n++){
    if(i<tape.length&&tape[i]>>4===n){
      const bits=tape[i++]&15
      if(bits>8)return null
      input.turn=bits%3-1;input.pitch=Math.floor(bits/3)-1
    }
    fly(p,input,w)
    if(n%6===5)sample()
  }
  if(i!==tape.length)return null
  if(ticks%6)sample()
  return path
}
export function missReason(b,goal){
  if(b.blocked)return ['Clipped the '+b.blocked,'Try a higher approach']
  if(b.under)return ['Too low','Climb above the blue balcony']
  let dx=b.x-goal.x,ds=b.s-goal.s,cs=Math.cos(b.yaw),sn=Math.sin(b.yaw)
  let along=dx*sn+ds*cs,across=dx*cs-ds*sn
  if(Math.abs(across)>Math.abs(along)){
    return [Math.round(Math.abs(across))+' m '+(across>0?'right':'left')+' of center','Aim a little '+(across>0?'left':'right')]
  }
  return [Math.round(Math.abs(along))+' m '+(along<0?'short':'past center'),along<0?'Release a little later':'Release a little sooner']
}
export class Run{
  constructor(w,feel=feels.courier,event=()=>{}){
    this.w=w;this.feel=feel;this.event=event
    this.restart()
  }
  restart(){
    this.p=launch(this.w);this.clock=0;this.hits=0;this.misses=0;this.checkpoint={...this.p}
    this.impact=null;this.thrown=null;this.time=0;this.points=[];this.n=0
    this.history=[];this.state='fly';this.inLift=false;this.lock=false
    this.notice=null;this.cue=null;this.strike=null;this.stalled=false
    this.trouble=0;this.lastMiss=null;this.over=0;this.rejoin=false
    this.archAt=null
    this.gates=this.w.first?[170,249]:this.w.zones.map(z=>z.s+32)
    this.splits=[];this.split=null
    this.line=[];this.lastInput=-1
    this.event('launch')
  }
  get goal(){return this.w.stops[this.hits]}
  get result(){
    const score={drops:this.hits,time:this.clock,splits:this.splits.slice()}
    if(this.done&&!this.misses&&this.clock<=300){
      score.version=1;score.line=this.line.slice()
    }
    return score
  }
  get done(){return this.state==='won'}
  get canDrop(){return this.state==='fly'&&!this.thrown&&!(this.impact?.hit&&this.impact.age<1.3)}
  throw(){
    if(!this.canDrop)return
    this.thrown=release(this.p)
    if(this.thrown.y<=this.goal.y)this.thrown.under=true
    this.impact=null
    this.cue=null
    this.event('release')
  }
  impactAt(b){
    const goal=this.goal
    const hit=!b.blocked&&!b.under&&nearDeck(b,goal)
    this.impact={...b,hit,age:0,index:this.hits}
    this.thrown=null
    if(hit){
      const offset=distance(b,goal)
      this.points.push({time:this.clock,offset})
      this.hits++;this.lastMiss=null;this.trouble=0;this.over=0
      this.checkpoint={...this.p};this.history=[];this.lock=false
      if(!this.goal){
        this.state='won'
        this.event('won')
      }else this.event('hit')
    }else this.fail(missReason(b,goal))
  }
  fail(reason){
    this.state='retry'
    this.misses++
    this.trouble=this.lastMiss&&distance(this.p,this.lastMiss)<116?this.trouble+1:1
    this.lastMiss={...this.p}
    this.thrown=null;this.cue=null
    this.notice=reason
    this.retryIn=1.85
    this.event('miss')
  }
  rewind(){
    const p=this.p,g=this.goal
    const over=p.s>g.s+20,low=p.y<g.y+6&&p.s>g.s-137
    const wide=Math.abs(p.x-g.x)>84&&p.s>g.s-82
    const target=p.t-(low||wide||over?9.8:6.2)
    let c=this.history.find(s=>s.t>=target && Math.abs(s.pitch)<.35 && !s.stall && s.y>8 && !collision(this.w,s,3.4))
    // When the last high point was inside a thermal just before a bridge,
    // a stable skim gives more time to bank or pull up on the next try.
    if(!low&&!wide&&!over&&(!c||p.t-c.t<2.6)){
      const skim=this.history.find(s=>s.t>=target-2.5&&s.t<=p.t-3.43&&s.y>2.7
        &&s.pitch>-.116&&s.pitch<.274&&!s.stall&&s.speed>13.6&&!collision(this.w,s,3.4))
      if(skim)c=skim
    }
    // Don't send a low or wayward courier back into the same dead end.
    // On a second miss, take an earlier, reachable checkpoint on the wide line.
    const rejoin=this.trouble>=2 || wide || low&&(!c||c.s>g.s-108||Math.abs(c.x-g.x)>64)
    if(rejoin){
      const at=Math.min(p.s-83,g.s-(this.w.first?98:139))
      const first=this.w.stops[this.hits-1]?.s??this.w.start.s
      c=this.w.proof.returns.findLast(s=>s.s<=at&&s.s>=first) || this.checkpoint
    }
    this.p={...(c||this.checkpoint)}
    if(this.archAt!=null&&this.p.t<this.archAt)this.archAt=null
    this.history=rejoin?[]:this.history.filter(s=>s.t<this.p.t)
    this.split=null
    while(this.splits.length&&this.gates[this.splits.length-1]>this.p.s)this.splits.pop()
    this.impact=null;this.cue=null;this.thrown=null;this.strike=null;this.over=0
    this.state='fly';this.notice=null;this.inLift=false;this.lock=false
    this.rejoin=this.time
    this.event('rewind')
  }
  scale(){
    if(this.state!=='fly')return 1
    if(this.thrown)return distance(this.p,this.goal)<90?.78:1
    if(this.cue?.good&&this.w.first)return .74
    return 1
  }
  tick(input,dt=STEP){
    this.n++;this.time+=dt
    if(this.impact)this.impact.age+=dt
    if(this.state==='won'){
      // Finish the arc beyond the receiver. Time at the instant of the catch stands.
      if(this.impact.age<2.5)fly(this.p,{turn:.58,pitch:.06},this.w,dt,this.feel)
      return
    }
    if(this.state==='retry'){
      if(this.impact&&!this.impact.hit&&!this.impact.blocked&&this.impact.y>.38){
        fall(this.impact,this.w,dt*.7)
        this.impact.blocked=collision(this.w,this.impact,.24,true)
      }
      if(this.impact&&!this.impact.hit&&this.impact.y<=.38&&this.impact.splash==null){
        this.impact.splash=this.time
        this.event('splash')
      }
      this.retryIn-=dt
      if(this.retryIn<0)this.rewind()
      return
    }
    if(!this.misses&&this.n<=120*300){
      const bits=input.turn+1+3*(input.pitch+1)
      if(bits!==this.lastInput){this.line.push((this.n-1)*16+bits);this.lastInput=bits}
    }
    this.clock+=dt
    const before=this.p.s
    const p=fly(this.p,input,this.w,dt,this.feel)
    const obstacle=collision(this.w,p)
    if(obstacle){
      this.strike={kind:obstacle,at:this.time}
      if(obstacle==='sea')this.fail(['In the sea','Ease out of the dive a little earlier'])
      else if(obstacle==='bridge')this.fail(['Clipped the bridge','Fly over the rail or lower under the arch'])
      else if(obstacle==='arch')this.fail(['Clipped the arch','Aim for the middle of the opening'])
      else if(obstacle==='deck')this.fail(['Clipped the balcony','Carry a little more height over the rail'])
      else if(obstacle==='awning')this.fail(['Caught the awning','Bank toward the open side of the balcony'])
      else this.fail(['Clipped a '+obstacle,'Pull up or bank out to sea'])
      return
    }
    // The arch itself resonates only when you cross its center below
    // the vault. It carries no bonus that could outrank a delivery.
    for(const o of this.w.spans){
      if((before<o.s)!==(p.s<o.s)&&p.y<o.y-2.4&&p.x>o.x1&&p.x<o.x2){
        this.event('arch')
      }
    }
    const cove=this.w.cove
    if(cove&&(before<cove.s)!==(p.s<cove.s)&&p.y<cove.y&&Math.abs(p.x-cove.x)<cove.span*.395){
      this.archAt=p.t
      this.event('vault')
    }
    if(Math.abs(p.x-this.w.coast(p.s))>516||p.s<-118||p.s>this.w.end+242){
      this.fail(['Off course','Follow the parcel marker'])
      return
    }
    // A brief overshoot is recoverable. Allow a banking pilot to circle the
    // balcony, but rewind a straight fly-by before the target disappears.
    const passed=p.s-this.goal.s
    if(!this.thrown&&passed>13&&p.vs>1&&Math.abs(p.bank)<.37)this.over+=dt
    else this.over=0
    if(!this.thrown&&(this.over>1.82||passed>137)){
      this.fail(['Past the balcony','Drop before you fly over it'])
      return
    }
    // Compare only at fixed landmarks. A rewind erases later crossings and
    // keeps all elapsed flight time, so a shortcut earns its own split.
    const gate=this.splits.length
    if(gate<this.gates.length&&p.s>=this.gates[gate]){
      const ref=this.reference?.splits?.[gate]
      if(ref!=null)this.split={at:this.time,gap:this.clock-ref}
      this.splits.push(this.clock)
    }
    if(p.lift>1.34 && !this.inLift){this.inLift=true;this.event('lift')}
    if(p.lift<.64)this.inLift=false
    if(p.flutter>.27&&!this.stalled){this.stalled=true;this.event('flutter')}
    if(p.flutter<.12)this.stalled=false
    if(this.n%15===0&&!this.thrown){
      this.history.push({...p})
      if(this.history.length>132)this.history.shift()
    }
    if(this.thrown){
      const b=fall(this.thrown,this.w,dt)
      if(!b.under && b.y<=this.goal.y){
        b.y=this.goal.y
        this.impactAt(b)
      }else{
        const stop=collision(this.w,b,.24,true)
        if(stop)b.blocked=stop
        if(stop||b.under&&b.t>.44||b.t>6)this.impactAt(b)
      }
    }else if(this.n%2===0){
      this.cue=distance(this.goal,p)<157?predict(p,this.w,this.goal,true,STEP):null
      if(this.cue?.good&&!this.lock){this.event('lock');this.lock=true}
      if(!this.cue?.good)this.lock=false
    }
  }
}
