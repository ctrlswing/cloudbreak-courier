import {Air} from "./air.js"
import {swell} from './harbor.js'
import * as T from 'three'
import {paint} from './paint.js'
import {paintTown} from './town.js'
import {glider,parcel} from './glider.js'
import {clamp,damp,ease,lerp,collision} from './flight.js'
export const vec=(x=0,y=0,s=0)=>new T.Vector3(x,y,-s)
export class View{
  constructor(canvas){
    this.canvas=canvas
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:TEST_BUILD})
    this.renderer.autoClear=false
    this.camera=new T.PerspectiveCamera(51,16/9,.14,3100)
    this.paints=paint()
    this.scene=new T.Scene()
    this.air=new T.Scene()
    const {body,wings}=glider(this.paints.surfaces)
    this.plane=body;this.wings=wings
    this.box=parcel(this.paints.surfaces)
    this.scene.add(this.paints.sky,this.paints.sea,body,this.box)
    this.frame=0
    this.resize()
  }
  resize(){
    const ratio=Math.min(devicePixelRatio,Math.sqrt(2600000/(innerWidth*innerHeight)),1.75)
    this.renderer.setPixelRatio(ratio);this.renderer.setSize(innerWidth,innerHeight,false)
    this.camera.aspect=innerWidth/innerHeight
    this.camera.updateProjectionMatrix()
  }
  load(w){
    if(this.town)this.town.scene.traverse(o=>o.geometry?.dispose())
    if(this.town){
      const grass=this.town.garden
      this.air.remove(grass)
      grass.geometry.dispose();grass.material.uniforms.leaf.value.dispose();grass.material.dispose()
    }
    this.w=w;this.stop=0;this.tilt=w.start.pitch;this.lastEye=null;this.released=null
    this.vaults=w.cove?[...w.spans,w.cove]:w.spans
    this.paints.climate(w)
    this.town=paintTown(w,this.paints)
    for(const o of this.town.scene.children)if(!this.town.detail.includes(o))o.layers.enable(1)
    this.air.add(this.town.garden)
    this.weather?.dispose()
    this.weather=new Air(w,this.paints,this.air,this.town.decor)
    this.frame=0
  }
  follow(p,dt,reset){
    if(reset){this.head=p.yaw;this.tilt=p.pitch;this.pull=0;this.rise=0;this.arm=1;this.duck=0;this.aim=0}
    this.head=damp(this.head,p.yaw,7.5,dt)
    this.tilt=damp(this.tilt,p.pitch,6.32,dt)
    this.pull=damp(this.pull,clamp((p.speed-16.8)/15),3,dt)
    this.rise=damp(this.rise,p.lift,2.4,dt)
    const a=this.head,goal=this.w.stops[this.stop||0]
    const dx=goal.x-p.x,ds=goal.s-p.s,dist=Math.hypot(dx,ds)
    const facing=(dx*Math.sin(a)+ds*Math.cos(a))/Math.max(dist,1)
    const desire=ease(129,35,dist)*Math.max(ease(.35,.88,facing),ease(28,10,dist))*ease(-3,10,p.y-goal.y)
    this.aim=reset?desire:damp(this.aim,desire,4.3,dt)
    const reach=14.15+this.pull*.87+this.aim*3.97-clamp(p.load,0,2)*.38
    // Low or upwind arrivals foreshorten the throw. Slide the chase
    // camera a little farther out to keep the landing mark off the wing.
    const across=p.wx*Math.cos(p.yaw)-p.ws*Math.sin(p.yaw)
    const parallax=ease(15,3,p.y-goal.y)*2.86+ease(-.3,-2.2,across)*1.47
    this.shoulder=reset?parallax:damp(this.shoulder,parallax,4.3,dt)
    const side=this.aim*(7.89+this.shoulder)
    // Lower the boom before the glider flies through an arch. Keep the
    // projected height of the glider unchanged, even as the camera dips.
    const pitch=-.413+this.tilt*.589+this.rise*.014-this.aim*.272
    let clearance=0
    for(const {s,x1,x2,y,d,span} of this.vaults){
      const top=span?y-10:y
      const offset=(s-p.s)*Math.sign(p.vs)
      if(offset>36||offset< -34||p.x<x1-9||p.x>x2+9||p.y>top+1)continue
      const lower=clamp((p.y+reach*-.88*pitch-top+4.5)/reach,0,.57)
      clearance=Math.max(clearance,lower*ease(35,6,offset)*ease(-32,-15,offset)*ease(top+1,top-2.8,p.y))
    }
    this.duck=reset?clearance:damp(this.duck,clearance,clearance>this.duck?10:5,dt)
    const t=pitch+this.duck, k=reach*Math.cos(t)
    const dxCam=-k*Math.sin(a)+side*Math.cos(a),dsCam=-k*Math.cos(a)-side*Math.sin(a),dyCam=-reach*Math.sin(t)
    // Pull in when rounding the corner of a tall building and ease back
    // out. Probe from the aircraft so a second wall can't hide the first.
    let safe=1
    const probe={}
    for(let i=3;i<=18;i++){
      const f=i/18
      probe.x=p.x+dxCam*f;probe.y=p.y+dyCam*f;probe.s=p.s+dsCam*f
      if(collision(this.w,probe,.64)){
        safe=clamp(f-.056,.45,1);break
      }
    }
    this.arm=reset?safe:Math.min(safe,damp(this.arm,safe,5,dt))
    this.camera.position.set(p.x+dxCam*this.arm,p.y+dyCam*this.arm,-p.s-dsCam*this.arm)
    // The current address changes after a relay catch. Don't let a change of
    // several hundred meters become a one-frame camera tilt.
    const desiredTilt=ease(65,0,dist)*.26
    this.focusTilt=reset?desiredTilt:damp(this.focusTilt,desiredTilt,11,dt)
    const drop=this.focusTilt
    this.camera.rotation.set(t+.199+this.aim*(.083-drop),-a+this.aim*(.174+.025*this.shoulder),0,'YXZ')
    this.camera.fov=54+this.pull*12.5+this.aim*5.23+29*(1-this.arm)
  }
  // The folded keel and parcel have different inertia. Carry the last
  // suspension pose into the first instant of free fall, with no camera pop.
  parcelPose(p,t,dt,run,b,hit,reset){
    const m=this.box
    if(reset||!this.swing){
      this.swing={x:0,v:0,z:0,u:0}
      this.tie=null
    }
    m.scale.setScalar(b?lerp(.82,1,ease(0,.28,b.t)):.82)
    if(!b){
      const q=this.swing
      if(run){
        const desired=-.465*Math.sin(p.bank)-.023*(p.wx*Math.cos(p.yaw)-p.ws*Math.sin(p.yaw))
        const pull=clamp(p.load*.048-.056*(reset?0:this.pull),-.2,.16)
        // Damped pendulum on the two short pieces of twine. Integrate
        // in small intervals, including on a slow display.
        for(let rest=dt;rest>.000001;){
          const h=Math.min(rest,1/90)
          q.v+=h*(63*(desired-q.x)-7.3*q.v);q.x+=h*q.v
          q.u+=h*(76*(pull-q.z)-8.65*q.u);q.z+=h*q.u
          rest-=h
        }
      }
      const hang=run?vec(0,-.401,-.561).applyQuaternion(this.plane.quaternion)
        .add(vec(q.x,-.596+.287*q.x*q.x,q.z-.107).applyAxisAngle(new T.Vector3(0,1,0),-p.yaw))
        :vec(0,-.765,-.72).applyQuaternion(this.plane.quaternion)
      m.position.copy(this.plane.position).add(hang)
      m.rotation.set(p.pitch*.47-q.z*.87,-p.yaw-.074*q.v,.887*q.x-p.bank*.16+Math.sin(t*4)*.071,'YXZ')
      this.tie={shift:hang.add(vec(0,.87,0)),face:m.quaternion.clone()}
      return
    }
    const landed=hit?.hit
    const rebound=landed?Math.exp(-hit.age*9):0
    const squash=landed?.21*Math.cos(hit.age*28)*rebound:0
    const approach=!hit&&run?.goal?ease(1.17,0,b.y-run.goal.y):0
    m.position.set(b.x,b.y+approach*.49,-b.s)
    const flex=landed?rebound*(1-hit.age*7):1
    m.rotation.set(.69*Math.sin(b.t*2.41)*flex,-b.yaw+b.t*.78,.361*Math.sin(b.t*6.09)*flex,'YXZ')
    if(landed)m.scale.set(1+squash*.63,1-squash,1+squash*.63)
    if(this.tie&&!hit&&b.t<.23){
      const residual=ease(.23,0,b.t)
      m.position.addScaledVector(this.tie.shift,residual)
      m.quaternion.slerp(this.tie.face,residual)
    }
  }
  // Continue just the paper's motion during the brief retry. Simulation
  // history stays at the point of contact, ready for an immediate rewind.
  crumple(p,t,strike,age){
    const plane=this.plane
    const wet=strike.kind==='sea'
    const x=Math.sin(p.yaw),s=Math.cos(p.yaw)
    const rebound=(1-Math.exp(-age*9)),settle=Math.exp(-5.4*age)
    const force=ease(8,34,p.speed)
    if(wet){
      const drift=(1-Math.exp(-age*5.74))*(1.18+force*1.95)
      const px=p.x+x*drift,ps=p.s+s*drift
      const height=swell(px,ps,t)
      plane.position.set(px,lerp(p.y,.193+height,rebound)-.514*Math.sin(10*age)*settle,-ps)
      plane.rotation.x=plane.rotation.x*settle+.221*Math.sin(age*13.4)*settle+.052*Math.cos(t*2.5)
      plane.rotation.z=plane.rotation.z*settle+(.124*Math.sin(t*2.92)+.043)*rebound
    }else{
      const away=(1.78+force*1.77)*rebound
      const slip=Math.sin(age*5.64)*.51
      plane.position.x+=-x*away+s*slip
      plane.position.z+=s*away+x*slip
      plane.position.y+=.687*Math.sin(age*5.6)*Math.exp(-age*2.7)-1.77*age*age
      plane.rotation.x+=rebound*(.16+.307*Math.sin(age*8.62))
      plane.rotation.z+=rebound*(.581*Math.sin(age*6.53)-p.bank*.19)
      plane.rotation.y-=.37*age
    }
    for(const [i,wing] of this.wings.entries()){
      wing.rotation.z+=(i?1:-1)*(.54*Math.sin(19*age)*settle+.074*Math.sin(10*age)*rebound)
    }
  }
  draw(p,dt,t,{box=null,pose=null,reset=false,delivered=false,run=null}={}){
    const camera=this.camera
    let hit=run?.impact
    if(run){
      this.stop=hit&&hit.age<1.3?hit.index:Math.min(run.hits,this.w.stops.length-1)
      box=run.thrown
      if(hit&&!hit.hit)box=hit
      if(hit?.hit&&(hit.age<1.3||run.done))box={...hit,y:hit.y+.431+Math.abs(Math.sin(hit.age*9))*Math.exp(-hit.age*5.4)*1.29}
      delivered=run.done
    }
    this.plane.position.set(p.x,p.y,-p.s)
    this.plane.visible=!(delivered&&hit.age>2.4)
    if(reset)this.tilt=p.pitch
    const rush=ease(22.4,34,p.speed)
    const shudder=rush*(.008*Math.sin(32*t)+.003*Math.cos(t*41))+p.flutter*(.021*Math.sin(31*t)+.0065*Math.cos(45*t))
    this.plane.rotation.set(.67*p.pitch+this.tilt*.091+.009+Math.sin(3.2*t)*.016+shudder,-p.yaw-.06*p.bank,-p.bank*.954+Math.sin(t*2.1)*.026+shudder*1.31,'YXZ')
    for(const [i,wing] of this.wings.entries()){
      wing.rotation.z=(i?1:-1)*(Math.sin(t*4.3)*.024+Math.sin(t*42+i*.52)*(p.flutter*.155+.026*rush)+.021*p.lift*.47+clamp(p.load,-1,2)*.055)
    }
    if(run?.strike)this.crumple(p,t,run.strike,run.time-run.strike.at)
    this.box.visible=(!delivered||!!box)&&hit?.splash==null
    this.parcelPose(p,t,dt,run,box,hit,reset)
    this.follow(p,dt,reset||!this.frame)
    if(run?.strike&&run.strike.kind!=='sea'){
      // Stay on the unobstructed side of the wall. Tilt to keep the
      // drifting paper in the space underneath the retry note.
      const chase=camera.quaternion.clone()
      camera.lookAt(this.plane.position)
      camera.rotateX(.125)
      camera.quaternion.slerp(chase,ease(.48,0,run.time-run.strike.at))
    }
    if(reset||(!box&&!run?.thrown))this.released=null
    if((run?.thrown||hit?.hit&&hit.age<.17) && !this.released){
      this.released={pos:camera.position.clone(),dir:camera.quaternion.clone(),base:this.aim,origin:this.plane.position.clone()}
    }else if(!box && !hit)this.released=null
    if(this.released&&box&&(this.released.base>.14||hit?.hit)){
      const {pos,dir,base,origin}=this.released
      const progress=ease(0,1.5,box.t)
      const trail=new T.Vector3().subVectors(this.plane.position,origin)
      const eye=pos.clone().addScaledVector(trail,.67).add(vec(4*progress,2*progress,0))
      const goal=this.w.stops[this.stop]
      const angle=camera.quaternion.clone()
      const relay=hit&&!run.done&&hit.hit
      const fade=relay?ease(1.24,.09,hit.age):1
      if(relay){
        const r=this.released
        if(!r.catchEye)r.catchEye=eye.clone()
        eye.lerp(r.catchEye,ease(0,1,hit.age)*.68)
      }
      if(hit?.hit&&run.done){
        if(!this.lastEye)this.lastEye=eye.clone()
        eye.copy(this.lastEye)
        const phase=ease(0,3.4,hit.age)
        eye.lerp(vec(goal.x+23+Math.sin(hit.age*.24)*3,goal.y+12+Math.cos(hit.age*.56)*1.8,goal.s-12),phase)
      }
      const chase=camera.position.clone()
      camera.position.copy(eye)
      const weight=hit?.hit&&run.done?lerp(.61,.121,ease(.43,2.19,hit.age)):.61
      const look=vec(goal.x,goal.y+2,goal.s).lerp(this.box.position,weight)
      if(hit?.hit&&run.done)look.y+=ease(0,2,hit.age)*3
      // Frame the cheering balcony in the clear area beside the receipt.
      // A horizontal move of the look point keeps the horizon level.
      if(hit?.hit&&run.done){
        camera.fov=lerp(camera.fov,57.5,ease(0,1.52,hit.age))
        const sight=look.clone().sub(eye)
        const gap=Math.min(1.8,camera.aspect)*.231*ease(.51,1.71,hit.age)
        const shift=gap*sight.length()*Math.tan(camera.fov*Math.PI/360)
        const left=new T.Vector3(sight.z,0,-sight.x).normalize()
        look.addScaledVector(left,shift)
      }
      camera.lookAt(look)
      camera.position.lerp(chase,1-fade)
      camera.quaternion.slerpQuaternions(angle,camera.quaternion.clone(),fade*(hit?.hit&&run.done?ease(0,.54,box.t+hit.age):ease(0,.54,box.t)))
    }
    if(!hit)this.lastEye=null
    if(pose){camera.position.copy(vec(...pose.eye));camera.lookAt(vec(...pose.look));camera.fov=pose.fov||51}
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const {renderer,paints,town}=this
    const glider=this.plane.position
    paints.uniforms.aircraft.value.set(glider.x,this.plane.visible?glider.y:1000,glider.z,p.yaw)
    paints.uniforms.airspeed.value=run&&!run.strike?p.speed:0
    const parcelPos=this.box.position
    paints.uniforms.parcelPos.value.set(parcelPos.x,parcelPos.y,parcelPos.z,box&&this.box.visible?1:0)
    const ripple=paints.uniforms.celebration.value
    if(hit?.hit)ripple.set(hit.x,hit.y,-hit.s,hit.age)
    else ripple.w=-1
    paints.uniforms.time.value=t
    const rewind=run?.rejoin?run.time-run.rejoin:99
    paints.uniforms.cloud.value=pose?0:Math.max(ease(2.86,1.02,p.t)*.89,ease(.364,0,rewind)*.493)
    paints.daylight(run?run.clock:0)
    this.weather.update(p,t,dt,this.plane,camera,reset,run,this.box)
    const center=camera.position.clone();center.y=34
    for(const m of town.detail)m.visible=m.geometry.boundingSphere.center.distanceTo(camera.position)<291
    renderer.autoClear=true
    paints.drawShadow(renderer,town.scene,center,!this.frame||!pose&&reset)
    paints.reflection(renderer,town.scene,camera,this.air)
    renderer.autoClear=false
    renderer.clear()
    renderer.render(this.scene,camera)
    renderer.render(town.scene,camera)
    renderer.render(this.air,camera)
    this.frame++
  }
}

// An idle loop over the selected address, rendered with the same cameras, lighting
// and geometry as flight. No baked backdrop or separate splash illustration.
export function postcard(view,plane,t,dt){
  const motion=Math.sin(t*.47),bob=Math.sin(t*1.031)
  const p={...plane,x:43+.39*motion,y:45+.21*bob,s:137,yaw:-.319+.03*motion,bank:-.218+.053*Math.sin(t*.73),pitch:.392+bob*.022,t:10}
  let fov=51,head=.076+.013*Math.sin(t*.38),tilt=-.022+.004*Math.cos(t*.47)
  if(!view.w.first){
    const w=view.w,d=w.stops[0]
    p.s=d.s-98
    p.x=Math.max(d.x+34,w.coast(p.s)+42)+motion*.45
    p.y=Math.max(d.y+22,w.base(p.s)+24)+.25*bob
    head=Math.atan2(d.x-p.x,98)+.389+.013*motion
    p.yaw+=head-.076
    tilt-=.027
  }
  const {x,y,s}=p
  let dist=Math.max(11.23,8.34*innerHeight/innerWidth*1.59)
  let h=.49,v=.562
  const a=Math.cos(head),b=Math.sin(head),f=2*Math.tan(fov*Math.PI/360)*dist,z=(h-.5)*f*innerWidth/innerHeight
  const eye=[x-dist*b-z*a,y+(v-.5)*f-dist*Math.sin(tilt),s-dist*a+z*b],look=[eye[0]+b,eye[1]+Math.tan(tilt),eye[2]+a]
  view.draw(p,dt,t+11,{pose:{eye,look,fov},reset:true})
}
