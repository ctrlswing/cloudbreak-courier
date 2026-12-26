// The course survey uses the very same stepped physics and limited keyboard
// inputs as a real run. It is never connected to the player's controls.
import {clamp,distance,wrap,STEP,feels,launch,fly,collision,nearDeck,predict} from './flight.js'
import {firstRoute,indexPath,normalizeSeed,candidate} from './routes.js'

function guide(p,route,path,threshold=.029){
  if(route.first)return 0
  const lead=clamp(p.speed*1.87,29,43)
  const dx=indexPath(path,p.s+lead)-p.x
  const heading=Math.atan2(dx,lead)
  const cross=p.wx*Math.cos(heading)-p.ws*Math.sin(heading)
  const wanted=heading-Math.asin(clamp(cross/p.speed,-.6,.6))
  const drift=p.bank*feels.courier.turn/feels.courier.bankOut*(17/(p.speed*.58+7))
  const err=wrap(wanted-p.yaw-drift)
  return Math.abs(err)>threshold?Math.sign(err):0
}
export function survey(w,{fast=false,trace=false,pad=4.2,cadence=8}={}){
  const p=launch(w),path=fast?w.fast:w.guides,control={turn:0,pitch:0}
  let tick=0,stop=0,best=null,open=null,inside=0,leg=0,thermal=0,prev=0,course=0
  const lifts=[],windows=[],commands=[],samples=[],returns=[]
  const fail=reason=>({ok:false,reason,x:p.x,y:p.y,s:p.s,t:p.t,windows,lifts,samples,commands})
  const add=(tick,key,down)=>{if(trace)commands.push({tick,key,down})}
  const emit=(tick,turn)=>{
    if(turn!==prev){
      if(prev)add(tick,prev>0?'ArrowRight':'ArrowLeft',false)
      if(turn)add(tick,turn>0?'ArrowRight':'ArrowLeft',true)
      prev=turn
    }
  }
  while(p.s<=w.end+34 && tick<120*96){
    if(tick%cadence===0){
      if(w.first&&fast){
        if(tick===512){control.pitch=-1;add(tick,'ArrowUp',true)}
        if(tick===696){control.pitch=0;add(tick,'ArrowUp',false)}
      }
      control.turn=guide(p,w,path,cadence===8?.029:cadence/264)
      emit(tick,control.turn)
      if(trace)samples.push([+p.t.toFixed(2),+p.x.toFixed(1),+p.y.toFixed(1),+p.s.toFixed(1),+p.yaw.toFixed(3),control.turn])
    }
    fly(p,control,w,STEP);tick++
    // Every pilot tests every 120 Hz position, including the corners
    // between two samples of a release window.
    const obstacle=collision(w,p,pad)
    if(obstacle)return fail(obstacle)
    if(tick%4)continue
    if(!fast&&cadence===8&&tick%60===0&&Math.abs(p.pitch)<.34&&p.y>16)returns.push({...p})
    let jet=w.first?w.lifts[0]:w.zones[leg]?.[fast?'shortJet':'jet']
    if(jet&&leg<(w.first?1:3)){
      if(distance(jet,p)<jet.r*.76)thermal+=p.lift*STEP*4
      if(p.s>jet.s+jet.r+7){
        if(thermal<1.25)return fail('no lift')
        lifts.push(thermal);thermal=0;leg++
      }
    }
    let goal=w.stops[stop]
    if(goal&&p.s>goal.s-58){
      let b=predict(p,w,goal,false,STEP)
      let good=b.good&&nearDeck(b,goal,1.55)&&p.y>goal.y+5.4&&Math.abs(p.bank)<.74
      // Test the actual arc for every release counted in a window, including
      // the edges. Two disjoint intervals cannot form a long enough window.
      if(good)good=predict(p,w,goal,true,STEP).good
      if(good){
        const err=distance(b,goal)
        inside+=4
        if(!open||err<open.err)open={tick,t:p.t,err,y:p.y,air:b.t,bank:p.bank,x:p.x,s:p.s}
        const window=(inside-4)*STEP
        if(window>=.49&&(!best||open.err<=best.err))best={...open,window}
      }else{
        open=null;inside=0
      }
      if(p.s>goal.s+7){
        if(!best||best.window<.49||best.err>5.54)return fail('approach')
        windows.push(best);add(best.tick,'Space',true);add(best.tick+8,'Space',false)
        course=best.t+best.air
        stop++;best=null;open=null;inside=0
      }
    }
  }
  if(windows.length!==w.stops.length||lifts.length!==(w.first?1:3))return fail('incomplete')
  if(!w.first&&!fast&&(course<60||course>89.9))return fail('duration')
  return {ok:true,time:course,lifts,windows,returns,commands:commands.sort((a,b)=>a.tick-b.tick),samples}
}
export function routeFor(seed='SOLE'){
  const id=normalizeSeed(seed)
  if(!id||id==='SOLE'){
    const w=firstRoute()
    w.proof=survey(w)
    w.shortcut=survey(w,{fast:true,pad:3.5})
    if(!w.proof.ok||!w.shortcut.ok)throw new Error('The inlet needs a clear approach')
    return w
  }
  let wide
  for(let i=0;i<32;i++){
    const w=candidate(id,i)
    w.proof=survey(w)
    if(!w.proof.ok)continue
    // Also require room for coarser steering. This pilot only samples
    // heading five times per second, with a larger steering dead zone.
    w.gentle=survey(w,{pad:3.5,cadence:24})
    if(!w.gentle.ok)continue
    w.shortcut=survey(w,{fast:true,pad:3.5})
    if(w.shortcut.ok&&w.shortcut.time<w.proof.time-.85){w.tried=i+1;return w}
    if(!wide)wide=w
    wide.tried=i+1
    // Exhaust all twelve normal layouts before keeping a wide-only
    // course. Later attempts lower the balconies as a last resort.
    if(i>=11)break
  }
  if(wide)return wide
  throw new Error('No open route for '+id)
}
