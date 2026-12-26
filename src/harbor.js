import * as T from 'three'
import {random,clamp,TAU,PI,lerp,ease} from './flight.js'
import {Ink,point,move,tint,shade,Wall,Wood,Stone,Leaves,Stripe,Window,Paper} from './draw.js'
const stock=0xfff6da,sun=0xffb523,iron=0x2f4b52,red=0xe54327,teal=0x27868b
const blues=[0x1e6678,0x20556c,0x238885,0x2c4874,0x327876]
const colors=[...blues,0xd04526,0xba4634,0xe6a13e]
const ink=0x3e3841,rail=0x906345,brass=0xf4bb50
// Swell, cross chop and capillary waves. The sea mesh and the boats
// sample these same four traveling waves in north-positive coordinates.
export const rollers=[
  [.181,.103,1.27,.161],[-.25,.417,-1.83,.119],
  [.085,.69,2.23,.067],[.79,.467,-2.73,.038]
]
export function swell(x,s,t){
  let sum=0
  for(const [east,north,frequency,height] of rollers)sum+=height*Math.sin(x*east+s*north+t*frequency)
  return sum
}
export function pier(g,r,o,decor){
  const {x,y,s,w,l}=o,a=x+w*.5
  let len=r(8,16),start=a-1.5,z=s+r(-.23,.23)*l
  if(o.hue===0)len=5.44
  const plank=0x9b603c
  g.box(start+len/2,.99,z,len,.31,3.54,plank)
  for(let i=0;i<len;i+=.54)g.box(start+i,1.19,z,.493,.16,r(3.42,3.62),shade(0xc69462,r(.84,1.18)),Wood)
  for(let k=0;k<5;k++){
    let x=start+k*len/4
    for(let t of [-1,1]){
      g.cylinder(x,-.7,z+t*1.68,.18,.21,2.58,0x6a4831,6)
      g.cylinder(x,1.65,z+t*1.68,.218,.218,.25,stock,6)
    }
  }
  for(let i=0;i<r.int(1,5);i++){
    let pos=start+r(.3,.7)*len,t=r.pick([-1,1])
    g.box(pos,1.71,z+t*1.02,.86,.86,.92,0xcc7838,Wood)
    g.box(pos,1.701,z+t*1.02,.086,.889,.962,stock)
  }
  // Oil lamp on the outer mooring, rope coils and a small red buoy.
  const tip=start+len
  g.cylinder(tip,1.721,z+1.68,.092,.082,1.472,iron,6)
  g.cylinder(tip,3.16,z+1.68,.179,.24,.476,brass,6,17)
  g.cylinder(tip,3.623,z+1.68,.28,.023,.267,iron,6)
  decor.lamps.push([tip,3.421,z+1.68])
  for(let j=0;j<4;j++)g.cylinder(tip-.13,1.34+j*.088,z-1.42,.32-j*.013,.334-j*.013,.066,0xc69059,8)
  g.beam([tip,1.76,z-1.68],[tip+.34,.408,z-2.23],.031,0xa78948)
  g.cylinder(tip+.34,.014,z-2.23,.29,.263,.361,red,8)
  g.cylinder(tip+.34,.366,z-2.23,.27,.086,.187,stock,8)
  decor.boats.push({x:start+len*.76,s:z+3.32,moored:true,yaw:1.56+r(-.19,.19)})
  decor.people.push({at:[start+len*.845,1.27,z-.49],key:r(),action:'fish'})
}
// Switchback stairs connect the stacked stone embankments.
export function seawall(g,r,o,decor){
  const {x,s,y,w,l}=o,edge=x+w*.5
  if(!y||y<4)return
  let side=r()<.5?-1:1
  let height=y
  for(let j=0;j<Math.min(4,Math.ceil(y/5.7));j++){
    const x0=edge+1.04+j*1.72,len=l*.76
    const h=Math.min(height,5.7),count=Math.ceil(h/.35)
    const a=[x0,height,s-side*len/2],b=[x0,height-h,s+side*len/2]
    for(let i=0;i<count;i++){
      const p=point(a,b,(i+.5)/count)
      g.box(p[0],p[1]-.48,p[2],1.88,.975,len/count+.018,shade(0xe0c398,r(.89,1.06)))
      if(i%4===1)g.cylinder(p[0]+.81,p[1],p[2],.059,.059,1.08,rail,4)
    }
    g.beam(move(a,.81,1,0),move(b,.81,1,0),.069,iron)
    g.beam(move(a,.88,-.45,0),move(b,.88,-.45,0),.128,0xaa8564)
    height-=h
    g.box(x0+.82,height/2,b[2]+side*.6,3.54,height+.12,2.2,0xc8b194,Stone)
    if(j===0)g.box(x0,y-.12,a[2]-.66*side,2.1,.28,2.38,0xe1cfab)
    if(j===0&&r()<.73)decor.people.push({at:[x0,y,a[2]-side*.62],key:r(),action:'browse'})
    side*=-1
    if(height<1.44)break
  }
}
function hull(g,r,dinghy){
  const hull=r.pick(colors)
  const ring=(height,width,slice,k)=>{
    const a=slice/8
    return [k*(.319+Math.sin(Math.pow(a,.815)*PI)*.79-.297*a)*width*(1.18-.27*a),height+.27*(a-.4)**2,a*8.4-4.3]
  }
  for(let i=0;i<8;i++)for(const j of [-1,1]){
    for(let [y0,y1,w0,w1,c] of [[-.28,.54,.3,1.27,hull],[.54,.74,1.27,1.31,stock],[.74,.93,1.31,1.36,hull]]){
      g.face(ring(y0,w0,i,j),ring(y0,w0,i+1,j),ring(y1,w1,i+1,j),ring(y1,w1,i,j),c,Wood)
    }
    g.face(ring(.9,1.36,i,j),ring(.9,1.36,i+1,j),ring(.9,1.36,i+1,0),ring(.9,1.36,i,0),0xd7a675,Wood)
    g.beam(ring(.94,1.36,i,j),ring(.94,1.36,i+1,j),.074,stock)
  }
  g.box(0,.41,-4.29,1.01,.92,.104,hull)
  if(dinghy){
    for(const j of [-1,0,1])g.box(0,1,j*1.53,2,.18,.64,shade(hull,1.19))
    for(const t of [-1,1])g.beam([t*.46,1.32,-1],[t*2.66,1.19,1.96],.09,rail)
    return
  }
  g.box(0,1.167,-.98,1.776,.58,2.07,stock)
  g.box(0,1.644,-.922,1.312,.53,1.55,0x255563,14.016)
  g.box(0,1.966,-.933,1.542,.142,1.8,stock)
  g.cylinder(0,2.041,-1.31,.093,.078,.27,iron,6)
  g.cylinder(0,2.294,-1.31,.174,.176,.329,brass,7,17)
  g.cylinder(0,2.611,-1.31,.201,.026,.156,iron,7)
  for(let side of [-1,1]){
    for(let j=1;j<7;j++){
      const p=ring(.951,1.34,j,side),q=ring(.951,1.34,j+1,side)
      g.beam(p,move(p,0,.461,0),.026,rail)
      g.beam(move(p,0,.461,0),move(q,0,.461,0),.032,stock)
    }
    g.beam([side*.665,1.414,-.96],[side*.665,1.92,-.96],.038,rail)
    g.box(side*.27,1.105,2.72,.421,.24,.727,hull)
  }
  const tall=r(10,13.7),color=r.pick(colors)
  g.cylinder(0,.97,.5,.11,.065,tall,rail,6)
  const sail=(side,h,width,c)=>{
    const p=(u,v)=>[.32*u*side+(.49+.7*u)*Math.sin(u*PI)*Math.sin(.58+v*2.18),2.04+h*v,.5+side*(.19+width*u*(1-v))]
    for(let j=0;j<9;j++){
      for(let i=0;i<6;i++){
        let k=j===1||j===6&&side===-1?c:shade(stock,1-j*.0057)
        g.face(p(i/6,j/9),p((i+1)/6,j/9),p((i+1)/6,(j+1)/9),p(i/6,(j+1)/9),k,11)
      }
      g.beam(p(0,j/9),p(1,j/9),.017,0xe2d0ae)
    }
  }
  sail(-1,tall-1.6,4.4,color)
  sail(1,tall-2.76,3.26,stock)
  g.beam([0,1,4.12],[0,tall,.5],.021,iron)
  g.beam([0,1,-4.23],[0,tall,.5],.021,iron)
  g.tri([0,tall+1,.5],[0,tall+.35,.5],[-.2,tall+.61,-1.36],red)
}
export class Fleet{
  constructor(w,paint,scene,decor){
    let r=random('boats'+w.id)
    const slots=[...decor.boats]
    for(let s=-115;s<w.end+320;s+=r(54,93)){
      for(let n=0;n<r.int(1,3);n++){
        const x=r(w.coast(s)+36,247),z=s+r(-20,30)
        if(!w.rocks.some(a=>Math.abs(a.s-z)<a.l*.5+38&&Math.abs(a.x-x)<a.w*.5+31)&&x>32)
          slots.push({x,s:z,yaw:r(-1.8,1.8)})
      }
    }
    if(w.first)slots.push({x:54,s:265,yaw:-.35},{x:123,s:328,yaw:-2.1},{x:28,s:290,yaw:1.36})
    this.boats=slots.map(o=>{
      let g=new Ink()
      hull(g,r,o.moored)
      const m=g.mesh(paint.surfaces)
      const size=o.moored?.414:r(.68,1.45)
      m.scale.setScalar(size);m.layers.enable(1);scene.add(m)
      return {...o,m,size,phase:r(0,TAU),speed:r(.077,.115)}
    })
    this.scene=scene;this.uniforms=paint.uniforms
  }
  update(t,cam,L){
    for(const o of this.boats){
      const {m,moored,phase,yaw,size}=o,u=phase+t*o.speed
      // Each sailboat comes about on an elliptical tack. Keep the bow and
      // spreading wake tangent to the track through both turns.
      const z=moored?0:Math.sin(u)*23,b=moored?0:Math.cos(u)*11.3
      const a=moored?yaw+Math.sin(u*1.57)*.083:yaw+Math.atan2(-11.3*Math.sin(u),23*Math.cos(u))
      const x=o.x+Math.sin(yaw)*z+b*Math.cos(yaw),s=o.s+Math.cos(yaw)*z-b*Math.sin(yaw)
      const dist=Math.hypot(x-cam.position.x,s+cam.position.z)
      m.visible=dist<415
      if(!m.visible)continue
      const dx=Math.sin(a)*2.65*size,ds=Math.cos(a)*2.65*size
      const bow=swell(x+dx,s+ds,t),stern=swell(x-dx,s-ds,t)
      const starboard=swell(x+.53*ds,s-.53*dx,t),port=swell(x-.53*ds,s+.53*dx,t)
      const roll=Math.atan2(starboard-port,2.81*size)
      m.position.set(x,.346*(bow+stern)+.154*(starboard+port),-s)
      m.rotation.set(Math.atan2(bow-stern,5.3*size),-a,roll*.687+.039*Math.sin(t*.837+phase),'YXZ')
      if(dist>227)continue
      const k=moored?.21:Math.hypot(Math.cos(u),.49*Math.sin(u))
      for(let side of [1,-1]){
        const strong=[],faint=[]
        for(let i=0;i<=14;i++){
          const v=i/14,ds=(1.92-(7.75+7*k)*v)*size
          const dx=side*(1.12+v*(1+2*k)+Math.sin(i+t*2.6)*.12)*size
          const c=Math.cos(a),b=Math.sin(a)
          const px=x+ds*b,pz=s+ds*c
          const fx=px+dx*c,fz=pz-dx*b
          strong.push(new T.Vector3(fx,.09+swell(fx,fz,t),-fz))
          faint.push(new T.Vector3(fx+dx*c*.32,.071+swell(fx+dx*c*.32,fz-dx*b*.32,t),-fz+dx*b*.32))
        }
        const dusk=this.uniforms.night.value
        L.line(strong,.18*size,[.94-.58*dusk,1,.918],.39+.57*k)
        L.line(faint,(.08+.116*dusk)*size,[.94-.82*dusk,1,.918],.29+.29*k)
      }
    }
  }
  dispose(){for(let o of this.boats){this.scene.remove(o.m);o.m.geometry.dispose()}}
}

// The people on the quays and the balcony are rigged from small solids.
// Each limb rotates around a local pivot. At a catch, both arms lift and the
// receiver hops. Waves, steps and shirt colors vary by address.
function person(o,mat){
  let r=random(1200+Math.floor(o.key*191831))
  let g=new Ink(),pieces=[]
  const shirt=o.action==='wave'?o.color:r.pick([...colors,stock,0xe07645,0xe3b553])
  const pants=r.pick([0x2f3f57,0x445069,0x315778,0x385156])
  const skin=r.pick([0xd38259,0xefab7b,0xffcd9e,0xa66040,0xd69569])
  const hair=r.pick([0x612c1c,0x302733,0x363037,0xa16342])
  const coat=o.key>.57
  const group=new T.Group()
  function add(shape,x=0,y=0,s=0){
    let mesh=shape.mesh(mat)
    mesh.position.set(x,y,-s)
    group.add(mesh);pieces.push(mesh)
    return mesh
  }
  g.cylinder(0,.63,0,coat?.376:.288,.269,.65,shirt,8)
  g.cylinder(0,.669,0,.32,.306,.07,shade(shirt,.71),8)
  g.cylinder(0,1.23,0,.19,.155,.111,stock,7)
  g.cylinder(0,1.326,0,.166,.265,.123,skin,9)
  g.cylinder(0,1.449,0,.265,.243,.26,skin,9)
  g.cylinder(0,1.689,0,.269,.207,.124,hair,9)
  g.box(0,1.593,-.164,.436,.337,.211,hair)
  for(const side of [-1,1])g.box(side*.095,1.54,.245,.049,.072,.023,ink)
  if(r()<.69||o.action==='wave'&&o.key>.46){
    g.cylinder(0,1.757,0,.426,.431,.046,0xfcd275,12)
    g.cylinder(0,1.78,0,.289,.227,.159,0xffcd66,11)
    g.cylinder(0,1.801,0,.296,.288,.059,shirt,11)
  }
  if(o.action==='wave'){
    g.cylinder(0,1.264,0,.211,.194,.085,stock,8)
    g.tri([-.057,1.27,.21],[.12,1.27,.207],[.19,1.055,.276],stock)
    for(let j=0;j<4;j++)g.beam([-.094+j*.047,1.48-.038*Math.sin(j*.785),.249],[-.094+(j+1)*.047,1.48-.038*Math.sin((j+1)*.785),.249],.011,0x61323a)
  }
  if(o.action==='fish'){
    g.beam([0,.92,.11],[0,2.34,2.69],.026,0x503d2b)
    g.beam([0,2.34,2.69],[0,-.93,3.84],.008,stock)
  }
  add(g)
  const legs=[],arms=[]
  for(const side of [-1,1]){
    let limb=new Ink()
    limb.cylinder(0,-.65,0,.083,.117,.65,pants,6)
    limb.box(0,-.669,.052,.174,.115,.27,0x482f26)
    legs.push(add(limb,.123*side,.733,0))
    let arm=new Ink()
    arm.cylinder(0,-.467,0,.094,.131,.54,shirt,6)
    arm.cylinder(0,-.669,.01,.084,.086,.222,skin,6)
    arms.push(add(arm,.26*side,1.157,0))
  }
  group.scale.setScalar(o.action==='wave'?(o.key<.5?1.25:1.094):r(.924,1.12))
  const {at,action,key}=o
  function tick(t,cam,hit,plane){
    const dist=Math.hypot(cam.position.x-at[0],cam.position.z+at[2])
    group.visible=dist<148
    if(!group.visible)return
    const u=t+key*19,walk=action==='walk',receiver=action==='wave'
    let joy=receiver&&hit?.hit&&hit.index===o.index&&hit.age<3.6
    const greeting=walk&&Math.hypot(plane.x-at[0],plane.s-at[2],plane.y-at[1])<32
    const stride=Math.sin(u*5.1)
    let x=at[0]+(walk?Math.sin(u*.331)*3.71:0),z=at[2]
    let y=at[1]+(joy?Math.abs(Math.sin(hit.age*6.23))*.613:walk?.06*Math.abs(stride):.021*Math.sin(u*3.14))
    group.position.set(x,y,-z)
    group.rotation.y=walk?(Math.cos(u*.331)>0?-1:1)*1.571:receiver?-(1.72+.072*Math.cos(t*.84)+.74*ease(.1,1.7,hit?.age??0)*Number(!!joy)):action==='fish'?PI:key*6
    for(let i=0;i<2;i++){
      const side=i===1?1:-1
      legs[i].rotation.x=walk?stride*side*.57:joy?.26*side:.082*side
      arms[i].rotation.x=walk?-stride*side*.52:action==='fish'?.872:receiver?.267:0
      arms[i].rotation.z=side*(joy?2.25+.417*Math.sin(u*13):(receiver||greeting)&&i===0?2.23+.32*Math.sin(u*6.66):.24)
    }
  }
  return {group,tick,dispose(){for(let m of pieces)m.geometry.dispose()}}
}
// A small resident at each address. The cat turns to the actual landing
// point, scampers over, sniffs the wax seal and sits beside the package.
function harborCat(w,index,paint){
  const d=w.stops[index],r=random('watchcat/'+w.id+'/'+index)
  const group=new T.Group(),rig=new T.Group()
  group.add(rig)
  const pieces=[]
  const add=(g,x=0,y=0,s=0,parent=rig)=>{
    const m=g.mesh(paint.surfaces)
    pieces.push(m);m.position.set(x,y,-s);parent.add(m)
    return m
  }
  const copper=[0xf9922e,0xaf4c27,0xffd470]
  const [fur,band,light]=w.first?copper:r.pick([copper,[0x43435a,0x262739,0xd5d8d4],[0xdfc59e,0x6b4532,0xffefd0],[0xf7ebd4,0xb57142,0xfff9ea],[0xe69b62,0x713737,0xffdeb0]])
  const neck=r.pick([0xe13622,0x1e997e,0xe8375b])
  const cream=0xfff3df,dark=0x291e28
  // A series of elliptical sections along the spine. Fur markings follow
  // the facets so that they never slide as the body turns.
  function form(g,rings,coat){
    const p=([s,y,rx,ry],i)=>[Math.sin(i*PI/6)*rx,y+Math.cos(i*PI/6)*ry,s]
    for(let j=1;j<rings.length;j++)for(let i=0;i<12;i++){
      const a=rings[j-1],b=rings[j]
      g.face(p(a,i),p(a,i+1),p(b,i+1),p(b,i),coat(j,Math.min(i,11-i)))
    }
  }
  let g=new Ink()
  form(g,[[-.67,.53,0,0],[-.551,.55,.243,.224],[-.41,.54,.308,.307],[-.288,.562,.306,.302],
    [-.053,.571,.296,.269],[.051,.561,.292,.278],[.21,.586,.28,.29],[.3,.61,.26,.274],[.446,.639,.205,.226],[.563,.64,0,0]],
    (k,j)=>j>3?cream:j>2?light:k===3||k===5||k===7?band:fur)
  g.cylinder(0,.671,.369,.269,.244,.094,neck,10)
  g.cylinder(0,.631,.633,.059,.058,.081,0xffbf23,8,17)
  const body=add(g)
  g=new Ink()
  form(g,[[-.32,.083,0,0],[-.199,.057,.257,.251],[-.054,.012,.353,.313],[.117,.013,.338,.302],
    [.257,-.019,.241,.207],[.298,-.038,.187,.153],[.331,-.093,.093,.067],[.334,-.102,0,0]],
    (k,j)=>j>3||k>4?cream:j===3?light:j===0&&k===3?band:fur)
  for(let k of [-1,1]){
    const a=[.089*k,.217,.127],b=[.302*k,.123,.098],tip=[.32*k,.509,-.012],rear=[k*.262,.115,-.172]
    g.tri(a,b,tip,fur);g.tri(a,tip,rear,band);g.tri(b,tip,rear,fur)
    g.tri([.159*k,.21,.15],[.295*k,.173,.134],[.292*k,.413,.043],0xf4886d)
    g.box(.152*k,.041,.293,.069,.094,.048,dark)
    g.box(.149*k,.062,.321,.028,.025,.01,cream)
    g.tri([k*.174,.07,.316],[k*.286,.092,.221],[k*.233,.04,.272],band)
    for(let i=0;i<2;i++)g.beam([.118*k,-.109,.315],[k*.446,-.028-i*.142,.338],.0074,cream)
  }
  g.tri([-.048,-.052,.344],[.048,-.052,.344],[0,-.126,.353],dark)
  const head=add(g,0,.942,.442)
  const paws=[]
  for(let fore of [-1,1])for(let side of [-1,1]){
    const g=new Ink()
    g.cylinder(0,-.438,0,.067,fore<0?.152:.112,.47,fur,7)
    g.cylinder(0,-.469,0,.082,.078,.144,cream,7)
    g.box(0,-.471,.033,.164,.09,.212,cream)
    paws.push({m:add(g,.166*side,.527,.37*fore),side,fore})
  }
  let tail=[]
  for(let i=0;i<6;i++){
    const g=new Ink()
    g.cylinder(0,-.026,0,.091-i*.0047,.089-i*.005,.234,i===5?cream:i%2===0?fur:band,8)
    tail.push(add(g,0,i?.194:.57,i?0:-.493,i?tail.at(-1):rig))
  }
  const sx=d.x-d.w*.219,ss=d.s+d.l*.331
  const phase=r(0,TAU),scale=r(1.06,1.22)
  group.scale.setScalar(scale)
  function tick(t,cam,hit,p){
    group.visible=Math.hypot(cam.position.x-d.x,cam.position.z+d.s)<102
    if(!group.visible)return
    const landed=hit?.hit&&hit.index===index
    const dt=landed?hit.age:0,u=t+phase
    const dest=landed?hit:d
    const x=clamp(dest.x-.136,d.x-d.w*.5+1.48,d.x+d.w*.5-1.48)
    const s=dest.s+1.55>d.s+d.l*.5-1.14?dest.s-1.596:dest.s+1.596
    const travel=Math.hypot(x-sx,s-ss)
    const time=.742+travel*.117
    const progress=ease(.38,.38+time,dt)
    const activity=landed?ease(.16,.521,dt)*ease(1.042,.756,progress):0
    const ready=landed?ease(.097,.431,dt):ease(86,34,Math.hypot(p.x-d.x,p.s-d.s))
    const step=progress*travel*3.357
    const sniff=landed?ease(.89,1,progress)*(1-ease(1.09,1.94,dt-time)):0
    const settle=ease(.89,1.45,dt-time)
    const sit=landed?settle:1-ready
    const yaw=Math.atan2(x-sx,s-ss)
    const approach=2.412+.171*Math.sin(u*1.16)
    const turn=(a,b,k)=>a+k*Math.atan2(Math.sin(b-a),Math.cos(b-a))
    const facing=turn(Math.atan2(dest.x-x,dest.s-s),2.03,settle)
    const dir=turn(turn(approach,yaw,ease(.13,.659,dt)),facing,ease(.592,.98,progress))
    const bound=activity*(.076+.103*Math.sin(step*2))
    const startle=landed?.263*Math.sin(PI*clamp(dt/.342)):0
    group.position.set(lerp(sx,x,progress),d.y+.047,-lerp(ss,s,progress))
    group.rotation.y=-dir
    rig.position.y=bound+startle
    body.rotation.x=.42*sit+.048*activity*Math.cos(step*2)
    body.position.y=-.156*sit+.017*Math.sin(t*3.36+phase)
    head.rotation.set(.156*ready+.218*settle-.727*sniff+.048*Math.sin(u*4)-.084*activity*Math.sin(step),
      -.173*Math.sin(u*1.62),.061*Math.cos(u*2.71)+.298*settle*Math.sin(u*1.34),'YXZ')
    head.position.y=.943+.044*Math.sin(u*3.36)-.27*sniff
    for(const {m,side,fore} of paws){
      const a=step+(fore===side?PI:0)
      m.position.y=.523-(fore<0?.163*sit:0)+.031*activity*Math.cos(a)
      m.rotation.x=activity*.619*Math.sin(a)-(fore<0?.789*sit:0)
    }
    for(let j=0;j<tail.length;j++){
      const node=tail[j]
      node.rotation.x=j===0?.986+.66*sit+.394*activity:-.264+.076*Math.cos(t*3-j*.56)
      node.rotation.z=(j===0?.382:.124)*Math.sin(u*2.713-j*.542)
    }
    tail[0].position.y=.55-.251*sit
    paint.uniforms.companion.value.set(group.position.x,group.position.z,dir,1.-(bound+startle)*.77)
  }
  return {group,tick,dispose(){for(const m of pieces)m.geometry.dispose()}}
}
export class Residents{
  constructor(decor,paints,scene){
    this.scene=scene
    this.shadow=paints.uniforms.companion.value
    this.crew=decor.people.map(o=>person(o,paints.surfaces))
    for(const [i] of decor.w.stops.entries())this.crew.push(harborCat(decor.w,i,paints))
    for(let p of this.crew)scene.add(p.group)
  }
  update(t,cam,hit,plane){
    this.shadow.w=0
    for(let p of this.crew)p.tick(t,cam,hit,plane)
  }
  dispose(){for(let p of this.crew){this.scene.remove(p.group);p.dispose()}}
}

// Hand-built quay sections are picked by frontage, height and exposure. The
// buttresses and tide line break up the retaining walls below the houses.
export function waterfront(g,o,decor,spring=false){
  const {x,y,s,w,l}=o,edge=x+w*.5
  if(y<4.6)return
  const r=random(decor.w.id+' quay '+x+' '+s)
  const bays=clamp(Math.round(l/r(4.29,6.57)),2,6)
  const rhythm=(l-1.31)/bays,rad=rhythm*r(.273,.387)
  const height=Math.min(4.95,y*.59)
  const blocks=r.pick([0xdcc698,0xcdab83,0xb7a484,0xc19f79])
  const door=r.pick([0x244453,0x513736,0x374f4b,0x314245])
  const walkway=y>11.83&&r()<.65
  const rock=r.pick([0x90816b,0x948b79,0xb29c7b])
  g.box(edge+.26,.42,s,.97,1.01,l,rock,Stone)
  for(let j=0;j<=bays;j++){
    const z=s+rhythm*(j-bays*.5)
    g.box(edge+.31,height*.504,z,.719,height*1.128,.62,blocks,Stone)
    g.box(edge+.46,.714,z,1.22,1.82,.954,rock,Stone)
    g.box(edge+.391,height*1.053,z,.878,.267,.967,stock)
    if(j===bays)break
    const h=height-rad*.94,mid=z+rhythm*.5
    const p=(u,v,t=0)=>[edge+.12+t,v,mid+u]
    g.face(p(-rad,.653),p(rad,.653),p(rad,h),p(-rad,h),door,Wood)
    for(let k=0;k<9;k++){
      const at=(i,w,d)=>p(w*Math.cos(PI*i/9),h+w*Math.sin(PI*i/9)*.93,d)
      g.tri(p(0,h),at(k,rad,0),at(k+1,rad,0),door,Wood)
      g.face(at(k,rad,.067),at(k+1,rad,.067),at(k+1,rad+.29,.067),at(k,rad+.29,.067),k===4?stock:shade(blocks,k%2===0?1.07:.94))
    }
    for(let k=-2;k<=2;k++)g.beam(p(rad*k*.32,.741,.027),p(rad*k*.32,h+.4,.027),.052,shade(door,.71))
    for(let k of [-1,1])g.beam(p((rad+.13)*k,.72,.031),p((rad+.13)*k,h,.031),.158,blocks)
    if(y>11.86&&r()<.48){
      g.leaves.vine(edge,y+.21,mid,r(2.41,Math.min(10.55,y*.734)),r()<.4?0xcd4c3a:0x698647)
    }
  }
  if(walkway){
    const z=y-3.47
    g.box(edge+.44,z,s,1.24,.53,l+.18,blocks,Stone)
    g.box(edge+.55,z+.31,s,1.37,.124,l+.25,stock)
    for(let j=0;j<=bays;j++){
      const a=s+rhythm*(j-bays*.5)
      g.beam([edge+.16,z-1.34,a],[edge+.97,z-.28,a],.236,blocks)
      g.cylinder(edge+.986,z+.27,a,.111,.103,1.02,iron,5)
    }
    g.beam([edge+.986,z+1.24,s-l*.49],[edge+.986,z+1.24,s+l*.49],.065,iron)
    if(r()<.45)decor.people.push({at:[edge+.642,z+.369,s+rhythm*.29],key:r(),action:'browse'})
  }
  if(spring){
    const top=y-(walkway?4.16:2.07),z=s+r(-.07,.07)*l
    g.box(edge+.84,top-.41,z,1.96,.631,3.36,blocks,Stone)
    g.box(edge+1.661,top-.266,z,.66,.511,3.401,stock)
    for(let k of [-1,1]){
      g.box(edge+.91,top+.051,z+1.56*k,1.82,.57,.389,stock)
      g.leaves.vine(edge+.73,top+.145,z+2.11*k,Math.min(top*.79,6.42),0x8f932f)
    }
    g.box(edge+.1,top+.41,z,.211,1.06,2.97,0x25596a)
    decor.springs.push({x:edge+1.88,y:top,s:z,reach:Math.sqrt(top)*1.4,phase:r(0,6)})
  }
}

// The two tram cabins share a continuous loop over the climbing streets.
export function cableway(g,a,b,r,decor){
  const m=[a,b].map(o=>[o.x,o.y+o.h+16.3,o.s])
  m[1][1]+=15
  const base=r.pick([0x305162,0x2c4559,0x335456])
  for(const [i,p] of m.entries()){
    const [x,y,s]=p,foot=i?b.y+b.h:a.y+a.h
    g.cylinder(x,foot-1.8,s,2.11,1.94,2.31,stock,9)
    for(let k of [-1,1]){
      g.beam([x+1.43*k,foot,s],[x+.64*k,y,s],.21,base)
      g.beam([x+1.43*k,foot,s],[x-.69*k,y,s],.131,base)
      g.box(x+2.62*k,y,s,.499,.553,1.2,iron)
    }
    g.box(x,y-.28,s,6.76,.54,.796,base)
    g.box(x,y-2.52,s,4.25,.39,3.08,red)
    g.box(x,y-3.51,s,3.64,1.59,2.49,stock)
    g.box(x+1.85,y-3.23,s,.06,.73,2.036,0x3e6071,14)
    decor.flags.push([x+.061,y+1.076,s])
    g.box(x,y+.49,s,.112,1.05,.112,rail)
  }
  for(let side of [-1,1]){
    const at=f=>move(point(m[0],m[1],f),2.62*side,-Math.sin(f*PI)*5.62,0)
    for(let j=0;j<30;j++)g.beam(at(j/30),at((j+1)/30),.054,iron)
    decor.cabs.push({at,side,offset:a.s})
  }
}
export function gondolas(decor,paints,scene){
  const list=[]
  for(const o of decor.cabs){
    const g=new Ink()
    const body=o.side>0?0xda3f2a:0xf29b21
    g.box(0,-1.4,0,.191,2.68,.183,iron)
    g.box(0,-.041,0,.47,.48,1.14,0x263d51)
    g.box(0,-2.94,0,3.15,.47,4.35,stock)
    g.box(0,-4.07,0,2.92,2.15,4.09,0x31596a,Window)
    g.box(0,-5.37,0,3.04,1.69,4.13,body)
    g.box(0,-6.173,0,2.844,.29,3.933,iron)
    g.box(0,-5.37,0,3.083,.175,4.182,stock)
    for(let j of [-1,1]){
      for(let k of [-1,0,1])g.box(j*1.485,-3.9,1.99*k,.127,1.56,.17,body)
      g.box(0,-3.93,j*2.075,.155,1.57,.151,stock)
    }
    const m=g.mesh(paints.surfaces)
    scene.add(m);list.push({m,...o})
  }
  return {update(t,cam){
    for(const {m,at,offset,side} of list){
      const u=t*.123+offset
      const f=.5+.449*side*Math.sin(u)
      const p=at(f),q=at(f+.01)
      m.position.set(p[0],p[1],-p[2])
      m.visible=m.position.distanceToSquared(cam.position)<390**2
      m.rotation.set(0,-Math.atan2(q[0]-p[0],q[2]-p[2]),.044*Math.sin(u*9.3),'YXZ')
    }
  },dispose(){
    for(const {m} of list){m.geometry.dispose();scene.remove(m)}
  }}
}

// A tapered series of elliptical cross sections from the rostrum to the
// tail stock. The flukes pivot independently as the pod clears the wave.
function dolphin(paint,tint){
  const hull=new Ink(),tail=new Ink()
  const shape=[[1.98,-.089,.012,.013],[1.89,-.07,.09,.071],[1.48,-.047,.141,.1],
    [1.35,.054,.229,.226],[1.16,.079,.311,.314],[.57,.057,.393,.437],
    [0,.031,.389,.449],[-.58,.034,.31,.357],[-1.14,-.042,.177,.218],
    [-1.54,-.159,.109,.127],[-1.79,-.218,.103,.073]]
  const section=(i,a)=>{
    const [s,y,rx,ry]=shape[i],u=a/12*TAU
    return [rx*Math.sin(u),y+ry*Math.cos(u),s]
  }
  for(let i=0;i<shape.length-1;i++){
    for(let j=0;j<12;j++){
      const mid=Math.cos((j+.5)/12*TAU)
      const col=mid<-.19?0xf2fff9:mid<.04?0x97c7d7:mid<.51?0x567894:tint
      hull.face(section(i,j),section(i,j+1),section(i+1,j+1),section(i+1,j),col,18)
    }
  }
  for(const sign of [-1,1]){
    const S=(x,y,s)=>[sign*x,y,s]
    hull.face(S(.21,.21,.05),S(.08,.32,-.565),S(0,.764,-.738),S(.034,.671,-.35),tint)
    hull.tri(S(0,.764,-.738),S(.02,.77,-.483),S(.034,.671,-.35),tint)
    hull.tri(S(.31,-.039,.98),S(.36,-.154,.89),S(.88,-.655,.149),0x2a5468)
    hull.face(S(.31,-.041,.918),S(.29,-.139,.432),S(.727,-.576,.109),S(.88,-.655,.149),tint)
    hull.box(...S(.323,.065,1.12),.061,.078,.102,0x0b253b)
    hull.beam(S(.069,-.109,1.903),S(.207,-.108,1.33),.012,0x315263)
    tail.face(S(0,.054,.079),S(.26,.06,-.431),S(.76,.091,-.698),S(.57,.091,-.352),0x3a6984)
    tail.tri(S(0,.054,.079),S(.26,.06,-.431),S(0,-.015,-.319),0x4b819d)
    tail.tri(S(.76,.091,-.698),S(.815,.092,-.72),S(.57,.091,-.352),tint)
  }
  const body=hull.mesh(paint.surfaces),flukes=tail.mesh(paint.surfaces)
  flukes.position.set(0,-.209,1.731);body.add(flukes)
  body.layers.enable(1);flukes.layers.enable(1)
  return {body,flukes}
}

const froth=[.91,.996,.976]
const seaPoint=(x,y,s)=>new T.Vector3(x,y,-s)
function splash(L,t,x,s,size,seed,clock){
  const u=t/1.62
  if(u<0||u>1)return
  const fade=1-u,ring=[]
  const radius=(.93+Math.sqrt(u)*3.45)*size
  for(let i=0;i<=28;i++){
    const a=i*TAU/28,r=radius*(.92+.07*Math.sin(8*a+t*4)+.04*Math.cos(3*a))
    const px=x+r*Math.sin(a),pz=s+r*Math.cos(a)
    ring.push(seaPoint(px,.123+swell(px,pz,clock),pz))
  }
  L.line(ring,.196, froth,fade)
  if(t>.91)return
  for(let i=0;i<31;i++){
    const [a,b,c,d]=seed[i],p=t/(.49+b*.42)
    if(p>1)continue
    const y=.092+9.53*p*(1-p)*(.392+c*.791)
    const r=(.43+p*(.68+c*2.26))*size
    const q=seaPoint(x+r*Math.sin(TAU*a),y*size,s+r*Math.cos(TAU*a))
    const h=size*(.061+.166*d),k=h*(1+(1-p)*1.16)
    const A=fade*(1-p*.62)
    L.segment(q.clone().add(seaPoint(h,0,0)),q.clone().add(seaPoint(0,k,0)),q.clone().add(seaPoint(-h,0,0)),q.clone().add(seaPoint(0,-k,0)),froth,A,A)
  }
}

export class Porpoises{
  constructor(w,paint,scene){
    this.scene=scene
    const r=random(w.id+' strait')
    this.pods=[]
    const place=(x,s,yaw,n)=>{
      const members=[]
      for(let j=0;j<n;j++){
        const {body,flukes}=dolphin(paint,r.pick([0x0c2842,0x103452,0x1b3c5d]))
        scene.add(body);body.visible=false
        const size=j===0?1.161:r(.91,1.079)
        body.scale.setScalar(size)
        members.push({body,flukes,size,x:x+j*4.33,s:s+j*4.61,yaw:yaw+r(-.141,.137),
          delay:j*.311,speed:r(8.79,10.41),duration:r(1.396,1.726)})
      }
      this.pods.push({x,s,members,start:null})
    }
    if(w.first){
      place(21,216,-1.32,3)
      place(124,309,.32,2)
    }else for(const a of w.zones){
      const z=a.s-73
      const x=lerp(a.from.x,a.jet.x,(z-a.from.s)/(a.s-a.from.s))+r(6,19)
      if(x>w.coast(z)+24&&!w.rocks.some(o=>Math.abs(o.x-x)<o.w/2+22&&Math.abs(o.s-z)<o.l/2+19))
        place(x,z,a.sign===1?.84:-1.06,r.int(2,4))
    }
  }
  update(L,p,t,reset,active,rand){
    for(let pod of this.pods){
      if(reset)pod.start=null
      if(active&&pod.start===null&&Math.hypot(pod.x-p.x,pod.s-p.s)<60)pod.start=t+.49
      for(let o of pod.members){
        const {body,flukes,yaw,size,duration}=o
        body.visible=false
        if(pod.start===null||!active)continue
        const age=t-pod.start-o.delay
        if(age<-.21||age>duration+1.62)continue
        const vx=o.speed*Math.sin(yaw),vs=o.speed*Math.cos(yaw)
        const y=.5*9.81*age*(duration-age)
        if(y>-2){
          body.visible=true
          body.position.set(o.x+age*vx,y,-o.s-age*vs)
          body.rotation.set(Math.atan2(9.81*(duration*.5-age),o.speed),-yaw,.179*Math.cos(3.1*age),'YXZ')
          flukes.rotation.x=Math.cos(age*9.413)*.31-.196
        }
        if(age>0&&age<duration){
          const u=age/duration,fade=Math.sin(u*PI)
          for(let i=0;i<19;i++){
            const [a,b,c,d]=rand[i]
            const k=.084+.202*b
            const q=seaPoint(o.x+(age-k)*vx+1.82*a-.91,
              y-(.55+1.62*c)*Math.max(.6,1.2-u)+.71*d,o.s+(age-k)*vs+1.1*b-.55)
            const h=.037+.046*a
            L.segment(q.clone().add(seaPoint(h,0,0)),q.clone().add(seaPoint(0,h*2,0)),q.clone().add(seaPoint(-h,0,0)),q.clone().add(seaPoint(0,-h*2,0)),froth,fade*.9,fade)
          }
        }
        splash(L,age,o.x,o.s,size,rand,t)
        splash(L,age-duration,o.x+duration*vx,o.s+duration*vs,size,rand,t)
      }
    }
  }
  dispose(){
    for(const o of this.pods.flatMap(o=>o.members)){
      o.body.geometry.dispose();o.flukes.geometry.dispose();this.scene.remove(o.body)
    }
  }
}
