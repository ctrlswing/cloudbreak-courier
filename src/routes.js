import {random,hash,clamp,ease,lerp} from './flight.js'

export function sample(points,s) {
  for(let i=1;i<points.length;i++){
    const a=points[i-1], b=points[i]
    if(s<=b[0])return lerp(a[1],b[1],ease(a[0],b[0],s))
  }
  return points[points.length-1][1]
}

// Offshore stacks and the mountain range behind the last row of houses.
// The same triangles provide the painted surface, the breaker line and
// physical contact. Build the larger mesh lazily: most surveys never leave
// the town and only need the broad bounds of the two ranges.
function headlands(w){
  const r=random(w.id+' / promontories')
  const faces=[],seams=[],bins=new Map()
  const pigments=[0x719aa9,0x668a99,0x6c8891,0x87a1ab,0x638d9e,0x587d86]
  const index=(i,j)=>i+j*256
  const cell=x=>Math.floor(x/24)
  function tri(a,b,c,back=false){
    const ux=b[0]-a[0],us=b[2]-a[2],vx=c[0]-a[0],vs=c[2]-a[2]
    const det=ux*vs-us*vx
    const color=back?r.pick([0xa49b7b,0xa79477,0xc2a784,0x9d906d]):r.pick(pigments)
    faces.push([a,b,c,color,back])
    if(Math.abs(det)<.0001)return
    const low=Math.min(a[2],b[2],c[2]),high=Math.max(a[2],b[2],c[2])
    if(high<-186||low>w.end+253)return
    const t={x:a[0],s:a[2],y:a[1],dy:b[1]-a[1],ey:c[1]-a[1],
      u:vs/det,v:-vx/det,p:-us/det,q:ux/det}
    for(let i=cell(Math.min(a[0],b[0],c[0]));i<=cell(Math.max(a[0],b[0],c[0]));i++){
      for(let j=cell(low);j<=cell(high);j++){
        const k=index(i,j)
        if(!bins.has(k))bins.set(k,[])
        bins.get(k).push(t)
      }
    }
    if(!back&&Math.min(a[1],b[1],c[1])<=0&&Math.max(a[1],b[1],c[1])>0){
      const ends=[]
      for(const [l,h] of [[a,b],[b,c],[c,a]]){
        if((l[1]<=0)===(h[1]<=0))continue
        const t=l[1]/(l[1]-h[1])
        ends.push([lerp(l[0],h[0],t),lerp(l[2],h[2],t)])
      }
      if(ends.length===2)seams.push(ends)
    }
  }
  function at(x,s){
    const triangles=bins.get(index(cell(x),cell(s)))
    let top=-4
    if(triangles)for(const f of triangles){
      const dx=x-f.x,ds=s-f.s,u=dx*f.u+ds*f.v,v=dx*f.p+ds*f.q
      if(u>=-.00001&&v>=-.00001&&u+v<1.00001)top=Math.max(top,f.y+f.dy*u+f.ey*v)
    }
    return top
  }
  const connect=(prev,row,rear=false)=>{
    if(!prev)return
    for(let k=1;k<row.length;k++){
      tri(prev[k-1],row[k-1],row[k],rear)
      tri(prev[k],prev[k-1],row[k],rear)
    }
  }
  // Two receding steps of inland peaks, with a valley and broken saddles.
  let last
  for(let s=-488;s<w.end+675;s+=r(17,29)){
    const row=[]
    const taper=1-.69*ease(w.end+167,w.end+452,s)
    const profile=[[-116,-7],[-147,51],[-176,66],[-211,89],[-262,73],[-313,126],[-367,114],[-448,-4]]
    for(let k=0;k<profile.length;k++){
      const [off,rise]=profile[k]
      const z=s+r(-6.5,6.5)
      const ridge=.833+.148*Math.sin(.035*z+k*.19)+.09*Math.sin(.069*z)+r(-.191,.22)
      const x=w.coast(z)+off+r(-12,9)
      row.push([x,rise<0?-4:taper*(w.base(z)+rise*ridge),z])
    }
    connect(last,row,true);last=row
  }
  function island(x,s,length,height,width,angle,outer=false){
    const c=Math.cos(angle),d=Math.sin(angle),phase=r(0,6.28)
    const strips=[[-.55,0],[-.473,.236],[-.444,.352],[-.234,.586],[-.119,.91],[.039,1],[.224,.618],[.313,.387],[.447,.343],[.5,0]]
    const n=Math.round(length/(length>400?12:7.3))
    let last
    for(let j=0;j<=n;j++){
      const row=[],u=j/n
      const coast=Math.sin(u*3.14159265)**.59
      const ridge=coast*(.84+.124*Math.sin(u*11+phase)+.162*Math.sin(u*19+phase)+.11*Math.sin(u*30)+r(-.051,.059))
      const widthAt=width*(.42+.459*coast+.091*Math.sin(47*u+phase)+.112*Math.cos(21*u+phase))
      const shift=width*(.067*Math.sin(u*22+phase)+.064*Math.cos(u*7.7))
      for(const [across,k] of strips){
        const z=shift+(across+r(-.021,.023))*widthAt
        const a=(u-.5)*length+r(-2.2,2.2)
        const y=k===0?-3:(k+r(-.096,.118))*ridge*height-2.6
        const px=x+a*c+z*d
        row.push([outer?Math.max(226,px):px,y,s+a*d-z*c])
      }
      connect(last,row);last=row
    }
  }
  for(let s=-218;s<w.end+660;s+=r(378,481)){
    island(r(435,532),s,528,r(88,161),217,1.35,true)
    island(r(328,416),s-46,243,r(49,96),132,1.42,true)
  }
  for(const side of [-1,1]){
    const base=side===1?w.end:0
    island(-4,base+side*504,507,102,215,.2)
    island(30,base+side*386,316,71,136,.43)
    island(321,base+side*632,467,79,274,.13)
  }
  return {at,faces,seams}
}

export function worldFor(spec){
  const world={...spec,grid:{},lots:[],rocks:[],spans:[],beacons:[],walls:[],flowers:[],trees:[]}
  let rim
  world.rim=()=>rim??=headlands(world)
  world.highland=(x,s)=>{
    if(x<220&&s>-205&&s<world.end+215&&x>world.coast(s)-79)return -4
    return world.rim().at(x,s)
  }
  world.solid=(kind,x,s,w,l,bottom,top)=>{
    const obj={kind,x,s,w,l,bottom,top}
    for(let k=Math.floor((s-l/2-5)/32);k<=Math.floor((s+l/2+5)/32);k++)(world.grid[k]??=[]).push(obj)
    return obj
  }
  world.rock=(x,s,w,l,y,key=0)=>{
    if(spec.first&&Math.abs(x)<5&&Math.abs(s-170)<15){x=-9.2;y*=.57}
    world.rocks.push({x,s,w,l,y,key})
    world.solid('rock',x,s,w,l,-10,y)
  }
  world.lot=(x,s,y,w,l,h,style='house',opt={})=>{
    const building={x,s,y,w,l,h,style,...opt}
    world.lots.push(building)
    // Reserve canopy and chimney space for route planning. Leaves can be brushed
    // by a wing. Only masonry interrupts a flight.
    if(style==='grove'||style==='garden')world.solid('canopy',x,s,w,l,y,y+(opt.ridge?8.7:15)).soft=true
    else if(style==='tower'){
      world.solid('tower',x,s,8.9,8.9,y,y+h+1.1)
      if(opt.mill)world.solid('sails',x,s-6.76,23.4,2.2,y+h-19,y+h+5).soft=true
    }
    else if(h>0){
      world.solid('roof',x,s,w-1.6,l-1.6,y,y+h)
      world.solid('roof',x,s,w-1,l-1,y+h,y+h+(style==='flat'?4.86:3.51)).soft=true
    }
    if(y>0)world.solid('cliff',x,s,w,l,-8,y)
    return building
  }
  world.bridge=(x1,x2,s,y,d=6,n=3)=>{
    const gap=(x2-x1)/n
    world.spans.push({x1,x2,s,y,d,n})
    const arch=world.solid('bridge',(x1+x2)/2,s,x2-x1,d+.19,0,y+1.1)
    arch.height=Math.min(gap*.47,y*.64)
    arch.spring=y-arch.height-2
    arch.x1=x1;arch.span=gap
    for(let i=0;i<=n;i++)world.solid('bridge',x1+i*gap,s,gap*.21,d,-6,y)
  }
  world.light=(x,s,y,h=32)=>{
    world.beacons.push({x,s,y,h})
    world.rock(x,s,26,33,y,2)
    world.solid('tower',x,s,10.5,10.5,y,y+h*.85+10.2)
  }
  return world
}

function balconies(w){
  for(const [i,d] of w.stops.entries()){
    const x=d.x-d.w*.5
    w.lot(x-8,d.s,d.y-6,16,23,21,'post',{index:i})
    w.solid('deck',d.x,d.s,d.w,d.l,d.y-1.9,d.y)
    w.solid('awning',x+1.45,d.s,3.85,d.l,d.y+4.48,d.y+6.6)
    if(!w.first){
      // A sunlit shelf spills warm air into the last approach. Only the low
      // line feels this. A high arrival retains its speed and release arc.
      const station=w.guides.findIndex(node=>node.s===d.s)
      const a=w.guides[station-1]
      const lift={x:lerp(a.x,d.x,.25),s:d.s-88,power:14.6,r:42,top:d.y+4,recovery:true}
      w.lifts.push(lift)
    }
    w.rock(x-5,d.s,17,27,d.y-6)
    w.lot(x-23,d.s+6,d.y-7,15,15,12,'flat')
    w.lot(x-21,d.s-12,d.y-10,14,17,13,'house')
  }
  watchIsle(w)
  seaArch(w)
}

// A detour for a courier who banks out to sea. The spring and radius
// describe both the limestone vault and the free space under it.
function seaArch(w){
  const r=random(w.id+' / portal')
  let x=198,s=309
  if(!w.first){
    if(r()>.494)return
    const edge=Math.max(...w.guides.map(o=>o.x))
    x=Math.max(r(179,204),edge+73)
    if(x>211)return
    const options=w.stops.map(d=>d.s-r(51,94))
    const available=options.filter(z=>w.rocks.every(o=>Math.hypot(o.x-x,o.s-z)>85+Math.max(o.w,o.l)*.47))
    if(!available.length)return
    s=r.pick(available)
  }
  const span=w.first?71:r(63,77),d=r(14.7,19.18)
  const spring=r(5.1,7.3),height=w.first?28.42:r(26.7,34.2)
  const y=spring+height+r(10.83,14.74)
  const x1=x-span/2,x2=x+span/2
  const o=w.solid('arch',x,s,span,d,0,y)
  Object.assign(o,{span,x1,spring,height})
  const rocks=[]
  function stack(a,b,width,length,h){
    rocks.push({x:a,s:b,w:width,l:length,y:h})
    w.solid('rock',a,b,width,length,-8,h)
  }
  for(const side of [-1,1]){
    const center=x+side*(span*.5+5.417),top=y+r(side<0?1:9,side<0?11:24)
    stack(center,s,34,r(52,59),top)
    stack(center+side*9.76,s-13,24,31,top*r(.5,.83))
    stack(center+side*18.56,s+8.14,29,39,top*r(.43,.68))
    stack(center,s-30,16,24,top*r(.139,.318))
  }
  const jet={x:x+13.73,s:s+39.45,r:31.53,top:69,power:13.46,natural:true}
  w.lifts.push(jet)
  w.cove={x,s,d,x1,x2,y,span,spring,height,rocks,jet}
}

// A small headland for pilots who bank out over the sea. Site it on open
// water beyond the guide paths and register the keep before any survey.
function watchIsle(w){
  const r=random('watch/'+w.id)
  let x=188,s=481,y=22
  if(!w.first){
    const zone=r.pick(w.zones)
    const edge=Math.max(...w.guides.map(a=>a.x))
    let clear=false
    for(let pass=0;pass<7&&!clear;pass++){
      s=zone.s+r(79,228)
      x=Math.max(zone.inside+159,edge+142)+r(2,65)
      clear=w.rocks.every(o=>Math.hypot(o.x-x,o.s-s)>67+Math.max(o.w,o.l)*.55)
    }
    if(!clear)return
    y=r(16,29)
    w.rock(x,s,70,86,y,'citadel')
    w.rock(x-19,s-23,39,46,y*.47,'citadel')
    w.rock(x+15,s+18,52,48,y*.74,'citadel')
  }
  const h=r(14.6,22.4),side=r.pick([1,-1])
  w.outpost={x,s,y,h,side}
  w.solid('cliff',x,s,27,31,0,y+5.2)
  w.solid('tower',x+4*side,s+2,13,13,y,y+h+3.4)
  w.solid('tower',x-7*side,s-8,9,9,y,y+h*.69)
}

// Terraced blocks share a retaining wall. Height, setbacks and rooflines break up the grid.
function terraces(w,begin,end,omit=()=>false) {
  const r=random(w.id+' terraces')
  let line=begin
  while(line<end){
    let l=r(15,23), s=line+l*.5, x=w.coast(s)
    let y=w.base(s)
    w.rock(x-12,s,24+r(0,7),l*1.85,Math.max(3,y-1))
    if(r()<.68)w.rock(x+r(2,10),s+r(-10,10),r(4,12),r(6,17),r(1,5))
    line+=l
    const houses=r.int(3,6)
    for(let row=0;row<8;row++){
      let width=r(14,22),cx=x-width/2
      let cy=Math.max(3,Math.round(y+r(-1,1)))
      let style=r.pick(['flat','house','house','house','house','garden'])
      let h=style==='garden'?0:r.int(2,4)*3.35+2.2
      if(row===2&&r()<.16){style='tower';h=r(24,34)}
      if(row>houses){style='grove';h=0}
      if(!omit(cx,s,width,l,row)){
        w.lot(cx,s,cy,width,l,h,style,{row})
      }
      x-=width
      y+=row>=houses?r(7,16):r(4.4,9)
    }
  }
}

export function firstRoute(){
  const shore=[[-180,27],[-37,-21],[30,-38],[80,-16],[134,-13],[172,-8],[226,-32],[264,-42],[307,-23],[351,-18],[391,-28],[446,18],[514,51],[650,104]]
  const heights=[[-150,20],[12,13],[99,15],[166,23],[219,15],[290,9],[347,18],[403,12],[473,21],[660,28]]
  const w=worldFor({id:'SOLE',name:'Porto Sole',first:true,seed:42,
    start:{x:-1,s:0,y:66,yaw:0,pitch:-.295,dip:-.265},
    wind:{x:.36,s:.1,gust:.16,phase:1},
    stops:[{x:6,s:339,y:24,w:18,l:20}],
    lifts:[{x:5,s:222,r:33,power:5.75,core:17.5,top:59}],
    coast:s=>sample(shore,s),base:s=>sample(heights,s),end:339
  })
  terraces(w,-130,640,(x,s,width,l,row)=>
    (Math.abs(s-339)<l/2+15&&x+width/2>-39) ||
    (Math.abs(s-161)<l/2+13&&row===0) )
  // The switchback lane, the arch and the small offshore lighthouse are placed by hand.
  w.lot(-17,161,24,19,21,21,'house',{hue:0})
  w.lot(24,159,21,19,23,23,'house',{hue:1})
  w.lot(42,162,20,17,23,14,'garden')
  w.lot(32,138,15,19,18,14,'flat')
  w.lot(36,181,14,19,17,14,'house')
  w.rock(32,161,46,72,17)
  w.rock(47,148,29,53,11)
  w.rock(56,175,19,25,6)
  w.bridge(-14,25,170,17.8,6,1)
  w.light(103,225,16,40)
  w.rock(97,224,48,62,11)
  w.rock(97,246,32,26,6)
  w.rock(113,204,15,25,5)
  w.lot(89,218,11,13,16,10,'house')
  w.rock(76,399,41,51,15)
  w.lot(77,401,15,17,20,14,'house')
  w.lot(63,403,11,13,16,12,'flat')
  w.lot(82,384,11,14,13,0,'garden')
  w.bridge(-26,73,401,17,8,5)
  w.rock(85,380,19,19,7)
  w.rock(188,481,70,90,22)
  w.rock(168,450,43,49,10)
  w.rock(202,506,38,46,28)
  balconies(w)
  return w
}

export const suggested=['SOLE','LIMONE','RIVA','VESPRO']
export const normalizeSeed=s=>String(s??'').trim().toUpperCase().replace(/[^A-Z0-9-]/g,'').slice(0,16)
const addresses={
  LIMONE:{name:'Cala Limone',variant:3,stops:1,kinds:['mill','reef','steps'],air:1.04},
  RIVA:{name:'Riva Alta',stops:2,kinds:['saddle','steps','market'],air:-1.92},
  VESPRO:{name:'Punta Vespro',stops:3,kinds:['reef','saddle','steps'],air:2.4}
}
const prefix=['Punta','Cala','Costa','Monte','Riva','Isola','Borgo','Porto','Villa','Faro']
const suffix=['Verde','Marina','Fiore','Miele','Corallo','Luna','del Vento','Stella','Felice','Levante','Rosa','Mirto','Perla','Luce','Serena','d’Oro']
export const shapes=['cut','reef','steps','saddle','viaduct','market','mill','needles']
const between=(a,b,s)=>lerp(a.x,b.x,clamp((s-a.s)/(b.s-a.s)))
export function indexPath(points,s){
  if(s<=points[0].s)return points[0].x
  for(let i=1;i<points.length;i++)if(points[i].s>=s)return between(points[i-1],points[i],s)
  return points[points.length-1].x
}
function tier(r,w,x,s,base,side,style){
  w.rock(x+side*7,s,48,72,base)
  w.rock(x+side*17,s-23,37,41,base*.59)
  w.rock(x+side*14,s+28,33,37,base*.53)
  w.lot(x,s,base,17,18,r(13,24),style)
  w.lot(x+side*15,s+6,base-2,15,15,r(11,18),r.pick(['flat','house','garden']))
  w.lot(x+side*9,s-17,base-5,15,16,r(10,13),'flat')
  w.lot(x+side*9,s+20,base-6,14,13,0,'garden')
}
function district(w,a,r){
  const {s,x,kind,inside,sign}=a
  const bend=sign<0?inside+(kind==='viaduct'?81:49):x+57
  const tip=s+r(-35,43)
  // Mouth of the inlet. Two small accessible rocks frame a cut between roofs.
  if(kind==='cut'){
    let gap=r(16,23)
    for(const k of [-1,1]){
      const q=inside+k*(gap/2+9)
      const y=r(21,29)
      w.rock(q+k*6,s,25,44,y-2)
      w.lot(q,s,y,17,19,r(16,25),'house',{lane:k})
      w.lot(q+k*4,s+k*16,y-6,14,14,r(9,14),'flat')
    }
    w.bridge(inside-21,inside+21,s+6,15,5,1)
  }else if(kind==='market'){
    // A stepped portico on either side of a sloping lane. Its centerline
    // follows the route bend, leaving both gates open even on a tight turn.
    for(let j=-1;j<=1;j++){
      const z=s+21*j,c=indexPath(w.fast,z),gap=j===0?22:29
      for(let k of [-1,1]){
        const x=c+k*(gap*.5+8.53),base=r(16,26),h=r(19,31)
        w.rock(x+k*5,z,23,31,base-3)
        w.lot(x,z,base,16.8,19.6,h,'house',{bazaar:true,lane:k,pair:j})
        w.lot(x+k*16,z,base-3,15.2,19.1,r(11,24),r.pick(['house','flat','garden']))
      }
    }
    w.bridge(inside-18,inside+18,s-2,r(10,15),6.66,1)
  }else if(kind==='viaduct'){
    const height=r(68,81),width=r(65,79),rise=height-27
    for(const side of [-1,1]){
      const x=inside+side*(width/2+2)
      w.rock(x+side*6,s,40,63,rise)
      w.lot(x,s,rise,16.7,19,26,'tower')
      w.lot(x+side*12,s-18,rise-8,17,17,r(14,23),'house')
      w.lot(x+side*9,s+21,rise-17,13,17,10,'garden')
      w.rock(x+side*13,s-28,25,27,rise*.46)
    }
    w.bridge(inside-width/2,inside+width/2,s,height,10,1)
    w.spans.at(-1).high=true
  }else if(kind==='mill'){
    for(let k of [-1,1]){
      const z=s+k*r(6,19),x=indexPath(w.fast,z)+k*r(23,26),base=r(24,34)
      w.rock(x+k*5,z,33,41,base)
      w.rock(x+k*12,z-18,37,32,base*.716)
      w.lot(x,z,base,14,15,r(24,36),'tower',{mill:true})
      w.lot(x+k*11,z-14,base-5,17,12,11,'flat')
      w.lot(x+k*16,z,base-3,14,14,17,'house')
      w.lot(x+k*8,z+14,base-6,16,14,0,'garden')
    }
    w.bridge(inside-23,inside+23,s,16,4.5,1)
  }else if(kind==='needles'){
    const side=r.pick([-1,1])
    for(let j=-1;j<=1;j++){
      const sign=j===0?-side:side,z=s+j*33
      const x=indexPath(w.fast,z)+sign*r(24,31),height=r(36,71)
      w.rock(x,z,29,38,height,4)
      w.rock(x+sign*6,z+9,35,33,height*.43)
      w.rock(x+sign*9,z-13,34,25,height*.27)
      if(j===0)w.light(x,z,height,26)
      else w.lot(x,z,height-.57,11.31,12.19,0,'garden')
      if(j===1)w.lot(x+sign*18,z+11,12.1,15,14,r(11,19),'house')
    }
  }else if(kind==='saddle'){
    // An inland thermal can lift the glider straight across the terraced ridge.
    w.rock(inside-8,s,96,57,36)
    for(let k=-2;k<=2;k++){
      const x=inside+16*k
      const y=k===0?r(33,39):r(27,35)
      w.lot(x,s,y,16,20,k===0?0:r(15,23),k===0?'garden':'house',{ridge:true})
    }
    w.lot(inside+22,s+18,25,17,15,24,'tower')
  }else if(kind==='steps'){
    tier(r,w,inside-22,s,r(24,30),-1,'tower')
    tier(r,w,inside+23,s,r(25,33),1,'house')
    w.bridge(inside-22,inside+23,s,28,7,1)
  }else{
    const base=r(29,37)
    w.rock(inside+6,s,39,66,base)
    w.lot(inside+7,s,base,15,18,r(10,14),'flat')
    w.light(inside+13,s+14,base,28)
    w.rock(inside-12,s-34,21,22,17)
    w.rock(inside+54,s+18,21,33,17)
    w.lot(inside+54,s+18,17,14,16,11,'house')
    w.bridge(inside+15,inside+54,s+14,19,6,2)
  }
  if(kind==='cut'||kind==='saddle'||kind==='mill'||kind==='market'){
    w.light(bend+12,tip,16,r(28,43))
    w.rock(bend+12,tip,51,62,13)
    w.lot(bend-4,tip+2,13,15,16,13,'house')
    w.lot(bend+1,tip-15,11,13,15,0,'garden')
  }else{
    tier(r,w,bend+12,tip,16,1,kind==='steps'?'tower':'flat')
    w.rock(bend+21,tip+47,56,43,10)
  }
  if((sign>0&&['cut','steps','market','mill'].includes(kind))||sign<0&&kind==='reef'){
    const contact=sign>0?s+clamp(tip-s,-13,13):tip
    const from=sign>0?inside+19:w.coast(tip)-3,to=sign>0?bend+14:inside+12
    const h=r(12,19)
    w.bridge(from,to,contact,h,r(5,8),Math.max(2,Math.round((to-from)/28)))
    w.rock(from,contact,13,19,h-1.6)
    w.rock(to,contact,13,19,h-1.6)
    if(Math.abs(tip-contact)>13)w.lot(to,lerp(tip,contact,.5),h,10,Math.abs(tip-contact)+2,0,'garden')
  }
  // A sliver of a second island appears just beyond each headland.
  const island=Math.max(inside,x)+r(121,172),is=r(47,122)+s
  if(r()<.81){
    const h=r(12,25)
    w.rock(island,is,72,86,h)
    w.rock(island-16,is-28,34,64,h*.49)
    w.rock(island+31,is+22,47,70,h*.87)
    w.lot(island-5,is,h,17,21,18,'house')
    w.lot(island+11,is+7,h,12,17,28,'tower',{mill:a.kind==='reef'||a.kind==='steps'})
  }
}
export function candidate(id,attempt=0){
  const key=hash(id),labels=random(key),v=addresses[id]
  const count=v?.stops??labels.pick([1,2,2,3,3])
  const name=v?.name??labels.pick(prefix)+' '+labels.pick(suffix)
  const r=random(id+' . '+(attempt+(v?.variant||0))),fallback=attempt>=12
  const wX=v?.air??r.pick([-1,1])*r(.68,count===3?3.15:2.47)
  const wind={x:wX,s:r(-.98,.54),gust:r(.16,.37),phase:r(0,6.28)}
  const start={x:r(-53,39),s:r(-16,26),y:r(68,79),yaw:0,pitch:r(-.312,-.16),dip:r(-.245,-.167)}
  const stations=[start],zones=[],stops=[],lifts=[],coastLine=[],heights=[],guides=[start],fast=[start]
  const delivery=count===1?[3]:count===2?[r()<.56?1:2,3]:[1,2,3]
  const kinds=[...(v?.kinds??shapes)]
  if(!v)for(let j=kinds.length-1;j>0;j--){let k=r.int(0,j);[kinds[j],kinds[k]]=[kinds[k],kinds[j]]}
  coastLine.push([start.s-215,start.x+r(-131,83)],[start.s,start.x-r(32,67)])
  heights.push([start.s-210,r(9,36)],[start.s,r(14,27)])
  for(let i=0;i<3;i++){
    const p=stations.at(-1)
    let x=r(-65,47)
    if(Math.abs(x-p.x)<26)x=clamp(p.x+(p.x>0?-1:1)*r(30,69),-71,59)
    const l=r(355,407),s=p.s+l
    const kind=kinds[i],sign=kind==='reef'||['steps','viaduct'].includes(kind)&&r()<.57?-1:1
    const last=i===2
    const station={x,s}
    stations.push(station)
    if(delivery.includes(i+1)){
      const y=fallback?24:r(21, count===3?38:33)
      stops.push({x,s,y,w:r(17.8,20.6)-(count-1)*.84,l:r(19.4,23.1)-(count-1)*.64})
    }
    const mid=p.s+l*r(.435,.531),inside=between(p,station,mid)+(kind==='reef'?-24:r(-14,13))
    let bend=r(83,124)
    if(kind==='reef')bend=r(70,89)
    const outside=inside+sign*bend
    const jet={x:outside,s:mid,r:r(36,47),power:r(6.8,9.38),top:r(56,65),primary:true}
    const shortcutX=kind==='reef'?inside-28:inside
    const shortS=mid-r(56,91)
    const shortJet={x:lerp(p.x,shortcutX,.74),s:shortS,r:r(22,29),power:kind==='saddle'?12.2:r(7.9,9.31),top:r(56,67),primary:false}
    zones.push({x:outside,s:mid,sign,kind,inside,jet,shortJet,from:p,to:station})
    lifts.push(jet,shortJet)
    const gate={x:p.x+(i===0?sign*14:sign*4.3),s:p.s+(i===0?35:48)}
    const align={x:x+sign*r(4,9),s:s-r(69,88)}
    guides.push(gate,jet,align,station)
    fast.push({x:p.x,s:p.s+50},shortJet,{x:shortcutX,s:mid},align,station)
    const wall=kind==='saddle'?inside-23:Math.min(inside,outside)-r(28,47)
    const edge=x-r(21,32)
    const margin=r(34,66)
    coastLine.push([p.s+61,Math.min(p.x-25,wall+60)],[mid,wall],[s-69,Math.min(edge,align.x-margin,wall+53)],[s,edge])
    heights.push([p.s+45,r(6,26)],[mid,r(13,34)],[s-55,r(9,23)],[s,r(6,16)])
    if(last){
      coastLine.push([s+76,x-r(25,53)],[s+191,x+r(9,122)],[s+348,x+r(74,145)])
      heights.push([s+95,18],[s+226,27])
    }
  }
  const end=stations.at(-1).s
  const initial=guides[1]
  start.yaw=Math.atan2(initial.x-start.x,initial.s-start.s)-Math.asin(wind.x/19)
  const w=worldFor({id,name,seed:key,attempt,first:false,wind,start,lifts,stops,end,stations,guides,fast,zones,coast:s=>sample(coastLine,s),base:s=>sample(heights,s)})
  terraces(w,start.s-138,end+336,(x,s,width,l,row)=>{
    if(stops.some(d=>Math.abs(s-d.s)<l*.5+17&&x+width/2>d.x-d.w/2-34))return true
    for(let a of zones){
      if(Math.abs(s-a.s)<(a.kind==='needles'?59:41)&&x+width/2>a.inside-(a.kind==='viaduct'?64:46))return true
    }
    return false
  })
  for(let o of zones)district(w,o,r)
  balconies(w)
  return w
}
