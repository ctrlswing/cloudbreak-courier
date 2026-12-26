// npm test -- 5000
// Add --all to send every certified line through Run. For large checks,
// --part=1/4 through --part=4/4 partition the same deterministic sample.
// Rebuild the candidate, verify both the approach windows and the game's
// live collision/parcel decisions, then repeat accepted traces at 120 Hz.
import assert from 'node:assert/strict'
import {suggested,shapes,candidate,normalizeSeed} from './routes.js'
import {routeFor,survey} from './reach.js'
import {Run,FrameClock,better,bestLine} from './run.js'
import {launch,fly,STEP,fall,release,predict,collision,windAt} from './flight.js'
const first=routeFor('SOLE')
assert(first.first&&first.proof.ok)
assert.equal(normalizeSeed(' rIVa/ '),'RIVA')
assert(better({drops:2,time:100},{drops:1,time:10}))
assert(!better({drops:1,time:101},{drops:1,time:100}))
// A sequence of short taps must survive browser timestamp rounding.
// Check both even and fractional frame rates for a minute and a half.
for(const rate of [30,50,59.94,60,75,90,120,144,165]){
  const clock=new FrameClock()
  let prev=0,wall=0
  for(let i=1;i<=rate*90;i++){
    const now=Math.round(i*1000/rate)/1000
    const elapsed=clock.advance(now-prev)
    assert(elapsed>=0)
    if(rate===60)assert.equal(elapsed,2*STEP)
    wall+=elapsed
    assert(Math.abs(wall-now)<STEP*.5+1e-9)
    prev=now
  }
  assert.equal(clock.advance(0,true),0)
  assert.equal(clock.remainder,0)
}
const volley=new Run(first)
for(let i=0;i<120*17&&!volley.lock;i++)volley.tick({pitch:0,turn:0})
assert(volley.lock)
const projected=predict(volley.p,first,volley.goal,true,STEP)
volley.throw()
assert.equal(volley.thrown.vs,volley.p.vs)
for(let i=0;i<480&&!volley.done;i++)volley.tick({turn:0,pitch:0})
assert(volley.done&&Math.abs(projected.s-volley.impact.s)<1e-7)
assert.deepEqual(volley.result.line,[4])
assert.equal(bestLine(first,{...volley.result,time:1e9}),null)
assert.equal(bestLine(first,{...volley.result,line:[15]}),null)
volley.restart()
for(let i=0;i<120*7;i++)volley.tick({turn:0,pitch:0})
volley.throw()
for(let i=0;i<120*4;i++)volley.tick({turn:0,pitch:0})
assert.equal(volley.misses,1)
assert.equal(volley.state,'fly')
let climb=launch(first),warn=0,stall=0
for(let i=0;i<120*10;i++){
  fly(climb,{turn:0,pitch:i>120*4?1:0},first)
  if(!warn&&climb.flutter>.25)warn=i
  if(!stall&&climb.stall>.4)stall=i
}
assert(warn>0&&warn<stall)
// A throw carries the full velocity, then drifts with the changing breeze.
const windy=routeFor('VESPRO'),deck=windy.stops[0]
const state={x:deck.x,y:deck.y+17,s:deck.s-25,vy:-1,vx:2.35,vs:21,yaw:0}
const box=release(state),calm={wind:{...windy.wind,x:0,s:0},lifts:[]},straight=release(state)
assert.equal(box.vx,state.vx)
for(let i=0;i<140;i++){fall(box,windy);fall(straight,calm)}
assert(box.x>straight.x+.2&&box.s>state.s+20&&box.y<state.y-8)
assert(windAt(first,5,16,222).up>windAt(first,5,47,222).up+14)
// Passing the balcony without throwing permits a short turn before rewind.
// The next failed approach must rejoin in known open air on the wide route.
const handsOff={turn:0,pitch:0},late=new Run(first)
const dunk=new Run(first)
for(let i=0;i<120*3&&!dunk.notice;i++)dunk.tick(handsOff)
for(let i=0;i<120*4&&!dunk.notice;i++)dunk.tick({turn:0,pitch:-1})
assert.equal(dunk.strike?.kind,'sea')
const strikeTime=dunk.time
while(dunk.notice&&dunk.time<strikeTime+2.5)dunk.tick(handsOff)
assert(!dunk.strike&&dunk.time-strikeTime<1.87&&dunk.p.y>40)
const lost=new Run(first)
lost.p={...lost.p,x:47,s:284,y:9,vy:-4}
lost.throw()
for(let i=0;i<120&&!lost.impact?.splash;i++)lost.tick(handsOff)
assert.equal(lost.notice?.[0],'Too low')
assert(lost.impact?.splash>0&&!lost.strike)
lost.rewind()
assert(!lost.notice&&!lost.impact)
// The optional longer lap of Porto Sole goes around the lighthouse,
// through the limestone arch and then back towards the town from the east.
const offshore=new Run(first)
for(const part of '1.8 .8:r 17.5 1.97:l .36:l 2.4 .028:r 4.72 2.64 .078:r .655 .19'.split(' ')){
  const [duration,key='']=part.split(':')
  const input={turn:key==='l'?-1:key==='r'?1:0,pitch:0}
  for(let i=0;i<Math.round(Number(duration)*60)*2&&!offshore.notice;i++){
    offshore.tick(input)
    assert(!collision(first,offshore.p,3.5),'detour clearance at '+offshore.clock)
  }
}
assert(offshore.archAt>18&&offshore.p.y>42&&offshore.p.vx<-15&&offshore.lock)
offshore.throw()
for(let i=0;i<300&&!offshore.done;i++)offshore.tick(handsOff)
assert(offshore.done&&offshore.points[0].offset<2)
// A turn wider than the arch reaches the headlands. It should meet the
// exact painted surface and put us back over the visible water.
const ridge=new Run(first)
for(let i=0;i<120*31&&!ridge.notice;i++)ridge.tick({pitch:0,turn:i>=268&&i<430?1:0})
assert.equal(ridge.strike?.kind,'cliff')
assert(ridge.p.x>230&&first.rim().at(ridge.p.x,ridge.p.s)>=ridge.p.y-.65)
ridge.rewind()
assert(!collision(first,ridge.p,3.4))
for(let i=0;i<120*24&&!late.notice;i++)late.tick(handsOff)
assert.equal(late.notice[0],'Past the balcony')
late.rewind()
assert(late.p.s<first.end-75&&!collision(first,late.p))
for(let i=0;i<120*13&&!late.notice;i++)late.tick(handsOff)
assert.equal(late.trouble,2)
const before=late.clock
late.rewind()
assert.equal(late.clock,before)
for(let i=0;i<120*15&&!late.lock;i++)late.tick(handsOff)
assert(late.lock)
late.throw()
while(late.state==='fly')late.tick(handsOff)
assert(late.done&&late.misses===2&&late.clock>first.proof.time)
assert.equal(bestLine(first,late.result),null)
const low=new Run(first)
Object.assign(low.p,{x:5,s:290,y:13,pitch:0})
low.throw()
for(let i=0;i<60;i++)low.tick(handsOff)
assert.equal(low.notice[0],'Too low')
low.rewind()
assert(low.p.s<first.end-85&&low.p.y>first.stops[0].y)
// Reproduce the low crossing into ALBA's third lift from the keyboard
// flight. The last second clears 8 m but leaves no room to miss the pier.
const skim=new Run(routeFor('ALBA'))
const keys='3.8 .97:l 1.42 .14:lu .96:u 1.8 .57:r 3.52 5.3 .43:r 4.32 .23:r 4.25 .61:l 3.15 .17:l 5.25 .324:r 4.88 .107:r 3.81 .06:l 2.84 .121:rd .076:d 1.97 2.39 1.044:u'
for(const part of keys.split(' ')){
  const [duration,key='']=part.split(':')
  const input={turn:Number(key.includes('r'))-Number(key.includes('l')),pitch:Number(key.includes('d'))-Number(key.includes('u'))}
  for(let i=0;i<Math.round(Number(duration)*60)*2&&!skim.notice;i++)skim.tick(input)
}
assert.equal(skim.notice?.[0],'Clipped the bridge')
assert.equal(skim.strike?.kind,'bridge')
const beforePier=skim.p.t
skim.rewind()
assert(beforePier-skim.p.t>4.6&&!collision(skim.w,skim.p,3.4))
function replay(w,fast,gentle=false){
  const surveyResult=survey(w,{fast,trace:true,pad:fast||gentle?3.5:4.2,cadence:gentle?24:8})
  assert(surveyResult.ok,w.id+' failed survey '+surveyResult.reason)
  let input={turn:0,pitch:0},i=0
  const run=new Run(w),commands=surveyResult.commands
  for(let step=0;step<120*96&&!run.done;step++){
    while(i<commands.length&&commands[i].tick===step){
      const c=commands[i++]
      if(c.key==='Space'){if(c.down)run.throw()}
      else if(c.key==='ArrowUp')input.pitch=c.down?-1:0
      else input.turn=c.down?(c.key==='ArrowLeft'?-1:1):0
    }
    run.tick(input)
    if(run.notice)break
  }
  assert(run.done&&run.hits===w.stops.length&&!run.misses,w.id+' failed '+run.notice)
  assert(Math.abs(run.clock-surveyResult.time)<.0001)
  // A saved race must reconstruct the flown path, including large banks
  // and changes of pitch, without depending on the render frame rate.
  const last=bestLine(w,JSON.parse(JSON.stringify(run.result))).at(-1)
  for(let prop of ['x','y','s','yaw','bank','pitch'])assert.equal(last[prop],run.p[prop],w.id+' ghost '+prop)
  return run
}
// On this particular layout the third shortcut touches the planning
// margin at the corner of a roof for less than a 30 Hz sample.
const razor=candidate('COAST-001846',0)
assert.equal(survey(razor,{fast:true,pad:3.5}).reason,'roof')
assert(routeFor(razor.id).attempt>0)
// The first wide line on this seed is clear but the central cut clips
// a roof. Later layouts should still be searched for a faster alternative.
const headwind=routeFor('RING-055')
assert(headwind.proof.ok&&headwind.gentle.ok&&headwind.shortcut.ok)
assert(headwind.shortcut.time+1<headwind.proof.time)
replay(headwind,false)
replay(headwind,false,true)
replay(headwind,true)
const count=Number(process.argv[2]??1000)
const full=process.argv.includes('--all')
const [piece,of]=(process.argv.find(a=>a.startsWith('--part='))?.slice(7)||'1/1').split('/').map(Number)
assert(Number.isInteger(count)&&count>=0&&Number.isInteger(piece)&&Number.isInteger(of)&&piece>0&&of>=piece)
const stats={requests:0,attempted:0,candidatesRejected:0,districts:Object.fromEntries(shapes.map(key=>[key,0])),valid:0,verifiedShortcuts:0,deliveryTotals:0,replayed:0,stops:[0,0,0],fastest:1000,slowest:0,minWindow:100,maxRetries:0}
const start=performance.now()
for(let i=piece-1;i<count+4;i+=of){
  stats.requests++
  const id=i<4?suggested[i]:'COAST-'+String(i-4).padStart(6,'0')
  const w=routeFor(id)
  assert(w.id===id)
  let proof=w.proof
  assert(proof.ok&&proof.windows.length===w.stops.length)
  assert(w.first||proof.time>=60&&proof.time<=90)
  if(!w.first){
    stats.fastest=Math.min(proof.time,stats.fastest)
    stats.slowest=Math.max(proof.time,stats.slowest)
    stats.maxRetries=Math.max(w.attempt,stats.maxRetries)
    stats.attempted+=w.tried
    stats.candidatesRejected+=w.tried-1
    assert(w.gentle.ok&&w.gentle.windows.length===w.stops.length)
    assert(w.gentle.lifts.length===3&&w.gentle.lifts.every(l=>l>=1.25))
    assert(w.gentle.windows.every(v=>v.window>=.49&&v.err<=5.54))
    assert(new Set(w.zones.map(zone=>zone.kind)).size===3)
    for(let z of w.zones)stats.districts[z.kind]++
    assert.equal(proof.lifts.length,3)
    assert(proof.lifts.every(l=>l>1.24))
  }
  stats.valid++;stats.deliveryTotals+=w.stops.length
  stats.stops[w.stops.length-1]++
  for(const hit of proof.windows)stats.minWindow=Math.min(stats.minWindow,hit.window)
  if(w.shortcut?.ok&&w.shortcut.time+1<proof.time)stats.verifiedShortcuts++
  if(full||i<4||i%50===0){
    const other=routeFor(id)
    assert.deepEqual(other.stops,w.stops)
    assert.deepEqual(other.lifts,w.lifts)
    assert.deepEqual(other.start,w.start)
    assert.deepEqual(other.proof,w.proof)
    assert.equal(other.lots.length,w.lots.length)
    replay(w,false);stats.replayed++
    if(!w.first){replay(w,false,true);stats.replayed++}
    if(w.shortcut?.ok){replay(w,true);stats.replayed++}
  }
  if(stats.requests%250===0)console.log(stats.requests+' surveyed')
  if(i<4)console.log(id,proof.time.toFixed(2),w.shortcut?.time?.toFixed(2)??'intro',w.stops.length,'stop(s)')
}
console.log(of>1?JSON.stringify(stats):stats,Math.round(performance.now()-start)+'ms')
