import {pier,seawall,waterfront,cableway} from './harbor.js'
import {Garden} from './garden.js'
import {addressStyle,design,facades,roofline} from './architect.js'
import * as T from 'three'
import {random,PI,TAU,lerp,clamp,rockTaper} from './flight.js'
import {Ink,point,move,tint,shade,Wall,Roof,Stone,Leaves,Window,Wood,Cliff,Stripe,Mat,Canvas,Rock,Headland} from './draw.js'
const cream=0xfff0cd, plum=0x573a40, red=0xcd4934, blue=0x1151c7, cobalt=0x063eac, yellow=0xf2aa24
const stones=[0xcfb995,0xbbab92,0xead1a6,0xe5c69d,0xd6b496]
const bark=0x6b5042, olive=[0x748339,0x8f9938,0x517f45,0x9ba03d,0x64813a,0x527344]
const blossoms=[0xed4670,0xd8294e,0xfd7267,0xe83667,0xff7d31,0xffb825]

// Offset rings give each headland a different profile, strata and tidal skirt.
function crag(g,r,x,s,w,l,y,kind=0){
  let count=kind===3?7:9
  let stone=kind===3?0xb49980:r.pick([0xbba38b,0xc1ab91,0xb59c88,0xd6b993,0x9d9082])
  const reef=kind===3||y<4.5?null:random(x+' limestone '+s)
  let offsets=[],prev=null
  for(let k=0;k<count;k++){
    const a=k*TAU/count+r(-.17,.17),out=r(.86,1.12)
    offsets.push([Math.cos(a)*.5*w*out,Math.sin(a)*.5*l*out])
  }
  const layers=kind===3?[[1.24,-.1],[1,.48],[.89,.91],[.42,1]]:[[1.16,-.12],[1.04,.25],[.86,.43],[.83,.89],[.5,1]]
  for(const [j,[rad,height]] of layers.entries()){
    const ring=offsets.map(([u,v])=>{
      const dx=u*rad+r(-.047,.047)*w,h=height+r(-.075,.07),ds=v*rad+r(-.065,.065)*l
      if(kind===3)return [x+dx,y*h,s+ds]
      const norm=Math.hypot(dx/w,ds/l)*2
      const limit=Math.min(.99,rockTaper(h))*(j===2?.936:.97)
      const radius=clamp(norm,limit*.90,limit)/norm
      return [x+dx*radius,y*Math.min(h,1),s+ds*radius]
    })
    for(let k=0;k<count;k++){
      const next=(k+1)%count
      if(prev){
        let c=shade(stone,r(.84,1.14))
        if(j===layers.length-1&&r()<.3&&y>5)c=r.pick(olive)
        const mat=kind===3?Rock:Cliff
        g.tri(prev[k],prev[next],ring[next],c,mat)
        g.tri(prev[k],ring[next],ring[k],shade(c,r(.94,1.05)),mat)
        // Intersect the actual rock face with the tide line. Each pair
        // supplies a patch of rock for the surf to break against.
        if(j===1&&kind!==3&&k%2===0&&g.shore){
          const cut=(a,b)=>point(a,b,-a[1]/(b[1]-a[1]))
          const a=cut(prev[k],ring[k]),b=cut(prev[next],ring[next])
          const [px,,ps]=point(a,b,.5)
          const heading=Math.atan2(a[0]-b[0],b[2]-a[2])
          const nx=Math.cos(heading),ns=Math.sin(heading)
          const dir=Math.sign((px-x)*nx+(ps-s)*ns)||1
          g.shore.push({x:px,s:ps,nx:nx*dir,ns:ns*dir})
        }
        if(reef&&j!==1)bench(g,reef,x,s,prev[k],prev[next],ring[next],ring[k],c,j===3)
      }
      if(j===layers.length-1)g.tri(ring[k],ring[next],[x,y,s],y>6?(kind===3?0x658053:0xb3a266):stone,kind===3?Leaves:Cliff)
    }
    prev=ring
  }
}
// Trace the two triangles of a face to anchor shale seams and outcrops.
// The scatter lives on its own random stream so nearby house details remain
// stable when an outcrop changes.
function bench(g,r,x,s,a,b,c,d,col,tall){
  const width=Math.hypot(a[0]-b[0],a[2]-b[2])
  if(width<2.1||r()>(tall?.94:.43))return
  const center=point(a,c,.5)
  const theta=Math.atan2(center[2]-s,center[0]-x)
  const dx=Math.cos(theta),ds=Math.sin(theta)
  const at=(u,v,out=0)=>{
    const p=a.map((q,i)=>u>v?q+u*(b[i]-q)+v*(c[i]-b[i]):q+v*(d[i]-q)+u*(c[i]-d[i]))
    return move(p,out*dx,0,out*ds)
  }
  const n=tall?r.int(1,3):1
  for(let i=0;i<n;i++){
    const z=r(.12,.8),u=r(.06,.33),v=r(.69,.94),k=(u+v)/2
    const rise=r(-.09,.099)
    const left=at(u,z,.03),end=at(v,z+rise,.034)
    const tip=at(k,z+rise*.47+r(-.035,.04),r(.12,.39))
    g.tri(left,tip,end,shade(col,r(1.06,1.27)),Cliff)
    g.tri(left,move(tip,0,-r(.06,.24),0),tip,shade(col,.68),Cliff)
    g.tri(end,move(tip,0,-.099,0),tip,shade(col,.71),Cliff)
  }
  if(r()<(tall?.41:.71))return
  const u=r(.31,.69),z=r(.28,.86),f=r(.08,.226),out=r(.48,1.04)
  const a0=at(u-f,z,.078),b0=at(u+f,z,.071),p=at(u,z,out)
  const bottom=at(u,z-.182,-.13)
  const green=r.pick([0x82903e,0x385e45,0x858c44,0x657737,0x9aab41])
  g.tri(a0,b0,p,green,Leaves)
  g.tri(a0,p,bottom,shade(col,.77),Cliff)
  g.tri(b0,p,bottom,shade(col,.92),Cliff)
  if(!g.leaves||p[1]<1)return
  const scale=clamp(width*.16,.64,1.83)
  const blossom=r.pick([0xffb51d,0xffedac,0xf97333,0xfc644d])
  const petals=r()<.39
  for(let i=0;i<r.int(3,6);i++){
    const v=point(p,i%2?a0:b0,r(.09,.79))
    v[1]+=.19
    g.leaves.dab(...v,scale,.76*scale,shade(green,r(.74,1.22)),0,r(-.78,.78))
    if(petals)g.leaves.dab(...move(v,.11*dx,.31,.11*ds),scale*.52,scale*.47,blossom,1,r(-.67,.67))
  }
  // Succulent rosettes near exposed ridges, smaller salt herbs beneath.
  for(let i=0;i<8;i++){
    const angle=i*2.4,h=r(.27,.86)*scale
    const leaf=move(p,Math.sin(angle)*h,r(.34,.92)*scale,Math.cos(angle)*h)
    g.tri(move(p,-.11,0,.053),move(p,.11,0,-.033),leaf,shade(green,r(.64,1.48)),Leaves)
  }
  if(r()<.51){
    let l=r(3,9)
    for(let j=0;j<l;j++){
      const q=at(u+.017*Math.sin(j),z-j*.018,out*(.94-.032*j))
      g.leaves.dab(...q,scale*(1-j/l*.67),scale*.87,shade(green,r(.66,1.28)),0,r(-.86,.86))
    }
  }
}
function tuft(g,r,x,y,s,w,h,l,col,n=6,m=Leaves){
  let a=[],b=[],off=r(0,1),dx=r(-.13,.13)*w,ds=r(-.1,.1)*l
  for(let i=0;i<n;i++){
    let t=TAU*i/n+off,d=r(.81,1.1)
    a.push([x+w*d*Math.cos(t),y+h*r(-.37,.01),s+l*d*Math.sin(t)])
    b.push([x+w*d*.64*Math.cos(t+.2)+dx,y+h*r(.25,.57),s+l*d*.66*Math.sin(t+.2)+ds])
  }
  for(let i=0;i<n;i++){
    let j=(i+1)%n
    g.tri([x,y-h*.64,s],a[i],a[j],shade(col,.77),m)
    g.face(a[i],b[i],b[j],a[j],shade(col,r(.88,1.09)),m)
    g.tri(b[i],b[j],[x+dx,y+h*.72,s+ds],shade(col,r(1,1.17)),m)
  }
}
function tree(g,r,x,y,s,h,type=r.pick(['pine','orange','cypress','cypress'])){
  const k=h/9
  g.cylinder(x,y-.24,s,.29*k,.13*k,h*.77,bark,5)
  if(type==='cypress'){
    let c=r.pick([0x24594a,0x2b5140,0x385c38,0x3c653f,0x194e43])
    g.leaves?.crown(x,y+h*.56,s,1.19*k,h*.78,c,true)
    tuft(g,r,x,y+h*.46,s,1.08*k,.62*h,k,c)
    tuft(g,r,x+.16*k,y+h*.72,s,.76*k,.5*h,.69*k,shade(c,1.1),5)
  }else{
    const c=type==='pine'?r.pick([0x527137,0x556c35,0x426739,0x3e6439]):r.pick(olive)
    let a=r(0,6), radius=(type==='pine'?2.52:2)*k
    for(let i=0;i<4;i++){
      let t=a+i*2.095,p=i===3?0:1
      let q=[x+Math.cos(t)*radius*.81*p,y+h*(i===3?.88:r(.65,.78)),s+Math.sin(t)*radius*.76*p]
      g.leaves?.crown(...q,radius*1.06,type==='pine'?radius:radius*1.31,c)
      g.beam([x,y+h*.37,s],q,.125*k,bark)
      tuft(g,r,...q,radius,type==='pine'?radius*.75:radius*1.29,radius*.9,shade(c,r(.9,1.21)),6)
    }
  }
}
function planter(g,r,x,y,s,w=1.7,h=1,c=r.pick(blossoms)){
  g.box(x,y+.23,s,w,.46,w*.68,0xa9492b)
  g.leaves?.bush(x,y+.76,s,w*.81,h*1.15,0x477235,c)
  tuft(g,r,x,y+.52,s,w*.63,h*.6,w*.57,0x42713a,5)
  for(let i=0;i<6;i++){
    const t=i*2.4, k=i===0?0:.5
    tuft(g,r,x+Math.cos(t)*k*w,y+h*r(.67,1.15),s+Math.sin(t)*k*w*.7,w*.24,h*.37,w*.23,i%3?c:tint(c,cream,.44),4)
  }
}
function rail(g,a,b,height=1.08,col=cream,step=1.18){
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/step)
  g.beam(move(a,0,height,0),move(b,0,height,0),.115,col)
  for(let i=0;i<=n;i++){
    const p=point(a,b,i/n)
    g.beam(p,move(p,0,height,0),i===0||i===n?.114:.065,col)
  }
}
function arch(g,x,y,s,w,h,col,facing=0){
  const p=(u,v)=>facing?[x,y+v,s+u]:[x+u,y+v,s]
  for(let i=0;i<10;i++){
    const a=i*.1*PI,b=a+.1*PI
    g.tri(p(0,0),p(Math.cos(a)*w,Math.sin(a)*h),p(Math.cos(b)*w,Math.sin(b)*h),col,Window)
  }
}
// Belfries are skyline landmarks. Some house a clock, others are grain
// mills, and the smaller towers have vaulted openings for their bells.
function bellTower(g,f,x,y,s,h,w,l,c,decor,o){
  const r=random(decor.w.id+' bell '+x+' '+s)
  const a=Math.min(w,l,r(6.12,8.47)),t=y+h-10
  const mill=(o.row??0)>1&&(r()<.32||decor.w.first&&s>267&&s<304)||o.mill
  const tile=r.pick([0x219393,0x288483,0xac302a,0x365e81,0xcd5926,0x977641,0xc66a31])
  const profile=mill?4:r.pick([0,0,1,2,3]),width=a*.425,band=shade(tile,.78)
  const trim=r.pick([cream,0xffe2ae,0xf9c264,0xfff4dc])
  const cartel=r(.03,.85)
  const R=(i,radius)=>[(radius)*Math.sin(i*TAU),(radius)*Math.cos(i*TAU)]
  if(mill){
    const rad=a*.45
    g.cylinder(x,y,s,a*.77,rad,h-5,c,16,Wall)
    g.cylinder(x,t+4.67,s,rad+.62,rad+.42,.54,cream,16)
    g.cylinder(x,t+5.21,s,rad+.32,.3,4.82,tile,16)
    g.cylinder(x,t+1.16,s,rad+.23,rad+.21,.28,tile,16)
    g.box(x,y+1.69,s-a*.756,2.17,3.41,.376,0x3e756a,13)
    for(let i=0;i<3;i++){
      const ht=5.74+4.18*i
      if(ht>h-10)break
      g.box(x+a*.77-ht*.32*a/(h-5),y+ht,s,.42,1.65,1.27,0x385063,14)
    }
    for(let j=6.16;j<h-8.2;j+=5.52){
      const radius=a*.77-.32*a*j/(h-5)
      g.cylinder(x,y+j-1.58,s,radius+.27,radius+.15,.26,shade(trim,.976),16)
      for(let k=0;k<3;k++){
        const theta=k*PI*.61
        const p=(u,ht,d)=>[x+Math.cos(theta)*u+Math.sin(theta)*d,y+j+ht,s-Math.cos(theta)*d+Math.sin(theta)*u]
        let q=radius+.13
        g.face(p(-.86,-1.22,q),p(.86,-1.22,q),p(.86,1.22,q),p(-.86,1.22,q),trim)
        g.face(p(-.62,-1,q+.05),p(.62,-1,q+.05),p(.62,1,q+.05),p(-.62,1,q+.05),0x214b5d,14)
        for(let side of [-1,1])g.face(p(side*.65,-1,q+.06),p(side*1.16,-1,q+.12),p(side*1.16,1,q+.12),p(side*.65,1,q+.06),tile,13)
      }
    }
    const r1=rad+1.19
    g.cylinder(x,t-.32,s,r1,r1,.43,trim,20)
    for(let j=0;j<20;j++){
      const pt=(i,h)=>[x+Math.sin(i*TAU/20)*r1,t+h,s+Math.cos(i*TAU/20)*r1]
      f.beam(pt(j,.08),pt(j,1.16),.073,plum)
      f.beam(pt(j,1.16),pt(j+1,1.16),.074,plum)
    }
    g.beam([x,t+2.78,s],[x,t+2.78,s-a*.87],.37,0x523d2b)
    decor.mills.push({x,y:t+2.78,s:s-a*.84,span:r(8.5,11.6),tile,vanes:r.pick([4,6,8]),speed:r(.21,.34)})
    return
  }
  g.box(x,(y+t)*.5,s,a,t-y,a,c,Wall,null,true)
  for(const j of [0,4.72]){
    g.box(x,t+j,s,a+.74,.52,a+.74,trim)
    g.box(x,t+j-.46,s,a+.38,.36,a+.38,band)
  }
  g.box(x,t+2.4,s,a*.85,4.7,a*.85,shade(trim,.88),Wall)
  const hasDial=r()<.72
  for(let dir of [-1,1])for(let face of [0,1]){
    const P=(u,v,d=0)=>[x+(1-face)*u+dir*d*face,t+v,s+face*u+dir*d*(1-face)]
    for(const k of [-1,1]){
      g.box(...P(k*(width-.21),2.42,width+.09),face?.53:.37,4.37,face?.37:.53,trim)
      g.box(...P(k*(a*.5-.185),(y-t)/2,a*.5),face?.23:.365,t-y,face?.365:.23,trim)
    }
    const n=profile===2?2:1
    for(let j=0;j<n;j++){
      const u=(j-(n-1)*.5)*a*.342,b=width+.029,rad=n===1?a*.187:a*.136
      const pt=(q,z,bias=0)=>P(q+u,z,b+bias)
      g.face(pt(-rad,.3),pt(rad,.3),pt(rad,2.59),pt(-rad,2.59),0x463940)
      arch(g,...pt(0,2.59),rad,1.36,0x473741,face)
      f.beam(pt(0,3.71,.12),pt(0,2.91,.12),.061,plum)
      f.cylinder(...pt(0,1.47,.114),rad*.61,rad*.29,1.12,0xc98a36,7)
      f.cylinder(...pt(0,1.33,.114),rad*.71,rad*.64,.18,0xedaf47,7)
      f.cylinder(...pt(0,1.039,.114),.145,.165,.42,plum,7)
      for(let k=0;k<11;k++){
        const uv=(i,r)=>pt(Math.cos(PI*i/11)*(rad+r),2.59+Math.sin(PI*i/11)*(1.36+r),.049)
        f.face(uv(k,0),uv(k,.225),uv(k+1,.225),uv(k+1,0),k%2?trim:cream)
      }
    }
    if(hasDial){
      const pos=(angle,radius,depth=0)=>P(R(angle,radius)[0],R(angle,radius)[1]-a*.482,a*.5+.061+depth)
      for(let i=0;i<24;i++){
        const at=(k,r)=>pos(k/24,a*r)
        g.tri(at(i,.283),at(i+1,.283),pos(0,0),cartel>.48?0xffebba:0xfcede0,21)
        g.face(at(i,.28),at(i+1,.28),at(i+1,.343),at(i,.343),i%2?tile:band)
        if(i%2===0)f.beam(pos(i/24,.22*a,.024),pos(i/24,.246*a,.024),.082,plum)
      }
      const pivot=pos(0,0,.09)
      decor.dials.push({pivot,radius:a*.26,face,dir})
      f.box(...pos(0,0,.166),.29,.29,.29,yellow)
      if(dir===1&&face===0)g.box(x,t-a*.907,s,a+.39,.285,a+.39,trim)
    }
    for(let j=3;j<t-y-1.5;j+=4.89){
      if(hasDial&&j<a*.947)continue
      g.box(...P(0,-j,a*.5+.009),face?.119:1.14,1.94,face?1.14:.119,0x2d4854,14)
      f.box(...P(0,-j-1.1,a*.5+.13),face?.32:1.42,.19,face?1.42:.32,trim)
    }
  }
  if(profile===0||profile===3){
    const cap=profile===0?4.1:2.79
    for(let i=0;i<5;i++){
      const a0=PI*.1*i,a1=a0+.1*PI
      g.cylinder(x,t+5.15+cap*Math.sin(a0),s,Math.cos(a0)*a*.47,Math.cos(a1)*a*.47,cap*(Math.sin(a1)-Math.sin(a0)),i%2?tile:shade(tile,.86),14)
    }
    if(profile===3)g.cylinder(x,t+7.51,s,1.17,.522,1.74,trim,8)
    for(let i=0;i<8;i++){
      const at=j=>[x+R(i/8,Math.cos(j*.1*PI)*a*.473)[0],t+5.188+cap*Math.sin(j*.1*PI),s+R(i/8,Math.cos(j*.1*PI)*a*.473)[1]]
      for(let j=0;j<5;j++)f.beam(at(j),at(j+1),.056,shade(trim,.97))
    }
  }else{
    g.cylinder(x,t+4.94,s,a*(profile===1?.785:.55),.027,4.61,tile,profile===1?4:8,0,PI*.25)
    if(profile===2)for(let i of [-1,1])for(let j of [-1,1]){
      f.cylinder(x+i*width,t+5,s+j*width,.51,.42,.82,trim,6)
      f.cylinder(x+i*width,t+5.82,s+j*width,.49,.027,1.52,tile,6)
    }
  }
  g.cylinder(x,t+9,s,.32,.06,2,yellow,5)
  if(r()<.57)decor.flags.push([x,t+10.84,s])
}
// A viaduct ends at the roof of a pair of gatehouses. Each has a stair
// well, a lit clock over the street, and a crenellated walk level with
// the bridge. The clock and walled stair are on the outward-facing side.
function gatehouse(g,d,o,span,decor,c){
  const {x,s,y}=o,t=span.y,k=x<span.x1?-1:1
  const r=random(decor.w.id+' gate '+s+' '+x)
  const trim=r.pick([0x233c54,0x207276,0x8c3935,0x174d65])
  g.box(x,(y+t)/2,s,8.39,t-y,9.7,c,Wall,null,true)
  g.box(x,t-.39,s,9.14,.761,10.49,cream)
  for(let z of [y+.29,y+6.17,t-9.87,t-1.21]){
    g.box(x,z,s,8.846,.517,10.19,cream)
    g.box(x,z-.317,s,8.572,.149,10.05,trim)
  }
  for(let side of [-1,1]){
    const face=s+side*5.23
    g.box(x,t+.47,face,9.12,1.03,.41,0xe9c7a2,Stone)
    g.box(x,t+1.03,face,9.34,.21,.656,cream)
    for(let j=-1;j<=1;j++){
      for(let base of [y+1.71,t-15.91]){
        const z=face+side*.04
        g.box(x+j*2.19,base+1.22,z,1.36,2.54,.154,trim)
        arch(g,x+j*2.19,base+2.46,z+.116*side,.681,.831,trim)
        g.box(x+j*2.19,base+1.17,z+.086*side,1.029,2.27,.111,0x223543,15)
        g.box(x+j*2.19,base-.023,z+.1*side,1.68,.241,.732,cream)
      }
    }
    g.box(x,t-5.55,face,7.56,7.84,.323,trim)
    const dial=(a,r,d)=>[x+r*Math.sin(a),t-5.51+r*Math.cos(a),face+side*d]
    for(let j=0;j<48;j++){
      const a=j*TAU/48,b=a+TAU/48
      g.tri(dial(a,3.36,.19),dial(b,3.36,.19),dial(0,0,.19),0xffdd84)
      g.tri(dial(a,3.08,.216),dial(b,3.08,.216),dial(0,0,.216),cream,21)
      d.beam(dial(a,2.89,.26),dial(a,j%4?2.697:2.27,.26),j%4?.047:.133,trim)
    }
    decor.dials.push({pivot:dial(0,0,.35),radius:2.92,face:0,dir:side})
    g.box(x,t-5.51,face+side*.46,.39,.39,.26,yellow)
    for(let j=0;j<14;j++){
      g.box(x+(j-6.5)*.66,t-1.41,face,.32,.78,.59,cream)
    }
  }
  const edge=x+4.26*k
  g.box(edge,t+.51,s,.56,1.03,10.16,cream)
  g.box(edge,t+1.03,s,.78,.19,10.47,trim)
  g.box(x+k*1.31,t+.04,s,2.93,.115,4.58,0x444445)
  for(let j=0;j<7;j++){
    d.box(x+k*1.31,t+.126,s+j*.29,2.83,.058,.123,shade(cream,1-j*.103))
  }
  for(let sign of [-1,1])rail(d,[x+k*1.31+sign*1.61,t,s-2.26],[x+k*1.31+sign*1.61,t,s+2.26],1.09,trim)
  for(let j of [-1,1]){
    const p=[edge,t,s+j*4.9]
    g.box(...move(p,0,.815,0),1.27,1.67,1.27,cream)
    g.cylinder(...move(p,0,1.65,0),.83,.087,.67,trim,8)
    if(j===k){
      d.cylinder(...move(p,0,2.25,0),.092,.083,4.44,plum,6)
      decor.flags.push(move(p,0,6.46,0))
    }
  }
  for(let j=0;j<4;j++)g.box(edge,t-5.54-j*5.38,s+(j%2===1?-1.94:1.94),.217,2.31,1.26,0x214659,14)
}
// Some hilltop sites are octagonal public halls. Their glazed cupolas
// use a continuous tiled surface over a drum of tall windows and pilasters.
function belvedere(g,f,o,design,decor){
  const {x,y,s,h}=o
  const r=random('cupola/'+decor.w.id+'/'+s),trim=design.trim
  const a=r(3.41,4.04),t=y+h
  const base=t-r(9.24,10.61)
  const tile=r.pick([0x157c80,0x295997,0xda542b,0x1e846b,0x275378])
  const gold=r.pick([0xdf8e23,0xe4b332,0xebb843,0xf78d5c])
  const top=base+4.76,height=t-top-1.41
  const width=a*1.039
  const palette=r.pick([[tile,cream],[tile,gold],[tile,shade(tile,1.31)]])
  const lobes=r.pick([8,10,12])
  g.cylinder(x,y,s,a*1.01,a*.956,base-y,design.wall,8,Wall,PI/8)
  for(const z of [y+.53,base-6.93,base-.7,base,base+4.24]){
    g.cylinder(x,z,s,a*1.061,a*1.039,.311,trim,8,0,PI/8)
    g.cylinder(x,z-.169,s,a*1.035,a*1.05,.169,shade(tile,.91),8,0,PI/8)
  }
  g.cylinder(x,base,s,a*.935,a*.944,4.417,shade(tile,.389),16)
  g.cylinder(x,base+4.419,s,a*1.04,a*1.081,.341,trim,16)
  for(let i=0;i<8;i++){
    const angle=i*PI/4,nx=Math.cos(angle),nz=Math.sin(angle)
    const p=(u,v,k)=>[x+u*nz+k*nx,v,s-u*nx+k*nz]
    const rad=a*.943
    for(let j=0;j<2;j++){
      const at=(u,v,k)=>p(u+.621*(2*j-1),v,k)
      const b=j===0?1:.93
      g.face(at(-.472,base+.5,rad),at(.472,base+.5,rad),at(.472,base+3.33,rad),at(-.472,base+3.33,rad),shade(0x436c75,b),15)
      f.beam(at(0,base+.5,rad+.05),at(0,base+3.41,rad+.05),.04,gold)
      for(let k=0;k<7;k++){
        const rib=(step,rr)=>at(Math.cos(step*PI/7)*rr,base+3.14+Math.sin(step*PI/7)*rr*1.496,rad+.059)
        f.face(rib(k,.485),rib(k+.99,.485),rib(k+.99,.631),rib(k,.631),k===3?gold:trim)
      }
    }
    for(let k of [-1,1]){
      const pos=p(1.32*k,base+.27,rad)
      g.cylinder(...pos,.202,.164,3.92,trim,6)
      f.cylinder(...move(pos,0,3.71,0),.253,.284,.289,cream,6)
    }
    for(let j=base-2.86;j>y+2;j-=5.09){
      const panel=(dx,dy)=>p(dx,j+dy,a*.934)
      g.face(panel(-.621,-1.43),panel(.621,-1.43),panel(.621,1.43),panel(-.621,1.43),0x28606e,14)
      f.beam(panel(-.83,-1.43),panel(.83,-1.43),.144,trim)
    }
  }
  function pt(u,v,scale=1){
    const theta=u/lobes*TAU,beta=v/14*PI/2
    const dist=width*(.921+.064*Math.cos(2*PI*u))*Math.cos(beta)*scale
    return [x+dist*Math.cos(theta),top+height*Math.sin(beta),s+dist*Math.sin(theta)]
  }
  for(let i=0;i<2*lobes;i++)for(let j=0;j<14;j++){
    const z=i*.5
    let dye=j===0||j===12?gold:palette[(i+j%4>>1)%2]
    g.face(pt(z,j),pt(z+.5,j),pt(z+.5,j+1),pt(z,j+1),shade(dye,r(.906,1.11)),Canvas)
    if(i%2===0)f.beam(pt(z,j,1.014),pt(z,j+1,1.014),.052,gold)
  }
  g.cylinder(x,t-1.61,s,1.096,.764,1.03,cream,10)
  g.cylinder(x,t-.58,s,.794,.412,.61,tile,10)
  g.cylinder(x,t,s,.226,.064,1,gold,7)
  if(r()<.61)decor.flags.push([x,t+.94,s])
}

// Watchtower, sea wall and a flag visible from the long way around.
function watchtower(g,d,w,decor){
  const {x,y,s,h,side}=w.outpost,r=random('stones of '+w.id)
  const stone=r.pick([0xe9c189,0xe6b585,0xe1c698,0xd5b191])
  const band=r.pick([0xe9dbb9,0xf3e0b5,0xf4dfb9])
  const barrel=r.pick([0x366170,0xa3432d,0x295673,0x995333])
  const walk=y+3.67
  const origin=(k,lift=0)=>[x+12.16*Math.sin(k*TAU/12),walk+lift,s+14.21*Math.cos(k*TAU/12)]
  for(let i=0;i<12;i++){
    const start=origin(i),end=origin(i+1)
    g.face(move(start,0,-10,0),move(end,0,-10,0),end,start,shade(stone,r(.86,1.087)),Stone)
    g.tri([x,walk,s],start,end,0xc49669)
    for(let k=0;k<5;k++){
      const u=point(start,end,k/5),v=point(start,end,(k+1)/5)
      d.beam(move(u,0,.259,0),move(v,0,.259,0),.36,stone)
      d.beam(move(u,0,.83,0),move(point(u,v,.6),0,.83,0),.387,band)
    }
    g.beam(move(start,0,-.88,0),move(end,0,-.88,0),.14,band)
  }
  for(const i of [0,1]){
    let t=walk+(i?h*.69-3.67:h-3.67)
    const q=i?x-7*side:x+4*side,z=i?s-8:s+2,rad=i?3.53:5.79
    const count=r.pick([8,10,12]),angle=r(.02,.31)
    const uv=(k,height,rr=rad)=>[q+Math.sin(k*TAU/count+angle)*rr,height,z+Math.cos(k*TAU/count+angle)*rr]
    g.cylinder(q,walk-.832,z,rad*1.064,rad*.96,t-walk+.832,stone,count,Stone,PI/2-angle)
    for(let k=0;k<count;k++){
      const win=(f,lo,hi)=>{
        const a=uv(k+f,lo,rad*1.014),b=uv(k+f,hi,rad*1.014)
        g.beam(a,b,.24,0x473e44)
      }
      win(0,t-4.76,t-2.68)
      if(!i&&t-walk>10)win(0,t-10,t-8.22)
      const tooth=(n,h)=>uv(k+n,h,rad*1.045)
      const p=tooth(0,t+.43),b=tooth(1,t+.43)
      g.beam(p,b,.43,stone)
      for(let j=0;j<2;j++)g.beam(move(point(p,b,j/2),0,.778,0),move(point(p,b,j/2+.27),0,.778,0),.449,stone)
      d.beam(tooth(0,t-.42),uv(k,t-1.96,rad*.94),.245,band)
    }
    g.cylinder(q,t-.92,z,rad*.983,rad*1.114,.887,band,count)
    g.cylinder(q,t+.05,z,rad*.979,rad*.94,.994,stone,count)
    if(!i&&r()<.6){
      g.cylinder(q,t+.67,z,rad*.67,rad*.66,.86,barrel,count)
      g.cylinder(q,t+1.56,z,rad*.8,.36,1.49,barrel,count)
    }
    if(!i){
      g.cylinder(q,t+.46,z,.151,.102,7.97,plum,6)
      decor.flags.push([q,t+8.36,z])
    }
  }
  for(let k=0;k<7;k++)tree(g,r,x-7*side+r(-2.7,2.1),walk,s+r(-1.41,8),r(4.6,9.1),'cypress')
}

// Recesses, glazed panels and flowering corbels break up exposed plinths.
// Use the terrain grid to skip buried faces and keep the relief shallow
// enough for the tips to brush past without changing the route envelope.
function loggias(g,o,decor,cap){
  const {x,y,s,w,l}=o
  if(y<9.6||(o.row??0)>1)return
  for(const [dx,dz] of [[0,-1],[-1,0],[0,1],[1,0]]){
    if(dx===1&&o.row===0)continue
    const centerX=x+dx*(w*.5+.08),centerS=s+dz*(l*.5+.078)
    const p=(u,v,h=0)=>[centerX-dz*u+dx*h,v,centerS+dx*u+dz*h]
    const r=random(decor.w.id+' sea arcade '+x+' '+s+' '+dx+' '+dz)
    const probe=p(0,0,1.6)
    const grid=decor.w.grid[Math.floor(probe[2]/32)]||[]
    const occupied=grid.some(c=>{
      if(c.kind!=='cliff'&&c.kind!=='rock'||c.top<y*.74)return false
      const a=(c.x-probe[0])*2/c.w,b=(c.s-probe[2])*2/c.l
      return c.kind==='cliff'?Math.max(Math.abs(a),Math.abs(b))<1:a*a+b*b<.56
    })
    if(occupied)continue
    const width=dx?l:w
    const cells=clamp(Math.round((width-1.41)/r(4.12,6.58)),1,5)
    const step=(width-1.175)/cells
    const tint=r.pick([0x1f6684,0x288083,0x963d37,0x35496a])
    const c=r.pick([0xddd2b5,cream,0xedc997,0xf1d5a5]),grout=shade(cap,.62)
    const course=y-r(1.06,2.164),rad=step*r(.282,.363)
    const base=course-Math.min(course*.6,r(5.21,9.13))
    const spring=course-rad-1.12
    const panel=(u,v,depth,a,b,color,kind=0)=>g.face(p(u,v,depth),p(u+a,v,depth),p(u+a,v+b,depth),p(u,v+b,depth),color,kind)
    const sill=(u,v,h,a,b,e,color,kind=0)=>g.box(...p(u,v,h),dx?e:a,b,dx?a:e,color,kind)
    const trim=r.int(0,3)
    for(let i=0;i<cells;i++){
      const mid=step*(i+.5-cells*.5)
      const dark=shade(cap,r(.44,.67))
      if(trim!==0){
        panel(mid-rad,base,.033,2*rad,spring-base,dark,Stone)
        const at=(j,d,h)=>p(mid+Math.cos(j*PI/12)*d,spring+Math.sin(j*PI/12)*d,h)
        for(let j=0;j<12;j++){
          g.tri(p(mid,spring,.033),at(j,rad,.033),at(j+1,rad,.033),dark)
          g.face(at(j,rad,.146),at(j+1,rad,.146),at(j+1,rad+.303,.146),at(j,rad+.303,.146),j%2?c:cap)
          g.face(at(j,rad,.146),at(j+1,rad,.146),at(j+1,rad,.035),at(j,rad,.035),grout)
        }
        for(const side of [-1,1]){
          sill(mid+side*(rad+.16),(base+spring)*.5,.082,.332,spring-base,.211,cap,Stone)
          sill(mid+side*(rad+.16),spring,.105,.581,.197,.38,c)
        }
        if(trim===1){
          const top=Math.min(spring+.066,base+3.33)
          const a=Math.min(rad*.827,1.082)
          panel(mid-a,base+.13,.056,a*2,top-base-.13,tint,13)
          g.beam(p(mid,base+.164,.083),p(mid,top,.083),.05,grout)
          for(let j=0;j<=3;j++){
            const post=mid+((j/3)*2-1)*a*.98
            g.beam(p(post,base+.04,.39),p(post,base+1.14,.39),.038,plum)
          }
          g.beam(p(mid-rad,base+1.14,.39),p(mid+rad,base+1.14,.39),.058,plum)
        }else{
          const r0=rad*.577
          const z=spring-(spring-base)*.365
          panel(mid-r0,z-r0,.074,2*r0,2*r0,c)
          for(let q=0;q<8;q++){
            const tip=(a,b)=>p(mid+Math.cos(a*PI/4)*b*r0,z+Math.sin(a*PI/4)*b*r0,.091)
            g.face(tip(q,.925),tip(q+.5,.446),tip(q,.13),tip(q-.5,.446),q%2?tint:0xe39146)
          }
        }
      }
      if(r()<.51){
        const side=r.pick([-1,1])
        const hue=r.pick(blossoms)
        const z=mid+side*step*.436
        const len=r(2.7,Math.min(11.79,y*.71))
        for(let j=-1;j<=1;j++){
          const n=r(.37,1)*len
          for(let i=0;i<n;i+=.456){
            const t=i/n
            const v=p(z+j*.38+.16*Math.sin(i*3.21+j),y-.61-i,.48+r(-.063,.163))
            const size=r(.869,1.69)*(1-.631*t)
            g.leaves.dab(...v,size,size*1.13,r.pick(olive),0,r(-.48,.48))
            if(r()<.446)g.leaves.dab(...move(v,.174*dx,.164,.174*dz),size*.73,size*.68,hue,1,r(-.59,.57))
          }
        }
      }
      if(!trim)continue
      const pier=mid-step*.5
      panel(pier-.289,base-.319,.117,.578,course-base+.416,c,Stone)
      sill(pier,base,.15,.699,.366,.54,grout)
      if(y>14.8){
        const heel=Math.max(1.71,base-r(2.79,5.68))
        g.face(p(pier-.34,base,.371),p(pier+.34,base,.371),p(pier+.246,heel,.028),p(pier-.246,heel,.028),shade(cap,.736))
        for(let j of [-1,1])g.tri(p(pier+.34*j,base,.371),p(pier+.34*j,base,0),p(pier+.246*j,heel,.028),grout)
      }
    }
    if(trim!==0){
      sill(0,base-.159,.218,width-.61,.379,.687,c)
      panel(-width/2+.31,base-.669,.027,width-.62,.358,shade(cap,.669))
    }
    sill(0,course,.116,width-.221,.195,.388,c)
    if(trim===0||r()<.52){
      // A band of individually glazed lozenges just below the coping.
      const tiles=Math.round(width/.837)
      panel(-width*.5,course-.778,.113,width,.663,tint)
      for(let j=0;j<tiles;j++){
        const u=((j+.5)/tiles-.5)*width,v=course-.432
        g.face(p(u-.271,v,.144),p(u,v+.288,.144),p(u+.272,v,.144),p(u,v-.288,.144),j%5?c:yellow)
      }
    }
  }
}
function lot(g,d,r,o,decor){
  const {x,s,y,w,l,h,style}=o,post=style==='post'
  if(style==='grove'){
    crag(g,r,x-3,s,w*1.83,l*1.82,y,3)
    for(let i=0;i<3;i++)tree(g,r,x+r(-6,6),y-1,s+r(-6,6),r(6,15))
    return
  }
  const cap=r.pick(stones)
  g.box(x,y/2-1,s,w+.12,y+2,l+.1,style==='garden'?0xad997a:cap,Stone,style==='garden'?0xaeb15c:0xe6cc9e,true)
  g.box(x,y-.42,s,w+.29,.46,l+.4,shade(cap,1.07))
  loggias(d,o,decor,cap)
  if(style==='garden'||h===0){
    for(let i=0;i<r.int(4,7);i++)tree(g,r,x+r(-.42,.42)*w,y,s+r(-.42,.42)*l,r(6,o.ridge?8.1:14))
    if((o.row??0)<4){
      let gr=d.leaves.r
      for(let i=0;i<11;i++){
        d.leaves.bush(x+gr(-.49,.49)*w,y+.55,s+gr(-.46,.46)*l,gr(1.7,3.77),gr(1.35,2.06),gr.pick(olive),i%4===0?gr.pick(blossoms):null)
      }
      d.leaves.vine(x+w*.5,y+.89,s-l*.26,gr(2.4,6.6),gr.pick(blossoms))
    }
    rail(d,[x+w/2,y,s-l*.5],[x+w/2,y,s+l*.5],1.11,0xf5d6a2,1.5)
    return
  }
  const styleGuide=design(decor.w,o,decor.designs),c=styleGuide.wall
  if(style==='tower'){
    const high=decor.w.spans.find(a=>a.high&&a.s===s&&Math.min(Math.abs(a.x1-x),Math.abs(a.x2-x))<2.1)
    if(high)gatehouse(g,d,o,high,decor,c)
    else if(o.row>1&&decor.domes.has(o))belvedere(g,d,o,styleGuide,decor)
    else bellTower(g,d,x,y,s,h,w,l,c,decor,o)
    return
  }
  const flat=style==='flat',hw=post?w-1.1:w-r(2.6,5.8),hl=post?l-1.2:l-r(2.5,5.1)
  const rise=flat?.68:Math.min(3.56,Math.min(hw,hl)*r(.16,.26)),t=y+h-rise
  const opts={x,y,s,w:hw,l:hl,h:t-y},close=(o.row??0)<3
  facades(g,d,opts,styleGuide,decor,close)
  roofline(g,d,opts,styleGuide,rise,decor,close)
  if(!post&&r()<.48)tree(g,r,x+w*.45,y,s+l*.34,r(6,14))
  if(close){
    const flowers=styleGuide.flowers,rr=styleGuide.r
    if(rr()<.52||o.hue===0)d.leaves.vine(x+hw/2,t-.42,s+hl*.413,h*rr(.21,.94),flowers)
    if(rr()<.37||post||o.hue===1)d.leaves.vine(x+hw*.405,t-.39,s-hl*.5,h*rr(.35,1.01),flowers,true)
    if(rr()<.77||post)d.leaves.vine(x+w*.5,y+.31,s+rr(-.34,.38)*l,rr(1.2,5.2),rr()<.46?flowers:0x709746)
    if(rr()<.68||post){
      for(let k=0;k<4;k++)d.leaves.bush(x+w*.49,y+.43,s-l*(.11+k*.093),1.87,1.58,0x537539,k===1?flowers:null)
    }
  }
  if(!post&&r()<.24){
    const a=[x+hw*.5+.12,t-.73,s-hl*.44],b=[a[0]+r(1,3.1),t-.55,s+hl*.45]
    d.beam([b[0],y,b[2]],b,.062,0x875e42)
    decor.lines.push([a,b,r.int(4,7)])
  }
}

function balcony(g,d,decor,index){
  const r=random('address/'+decor.w.id+'/'+index)
  const style=addressStyle(decor.w,index)
  const color=[blue,0x2063c8,0x1147b1,0x103d97,0x1956bb][style]
  const blossom=[0xf04356,0xf86534,0xffbd26,0xe43278,0xfc4e33][style]
  const {x,y,s,w,l}=d,a=x-w/2,b=x+w/2,u=s-l/2,v=s+l/2
  g.box(x,y-.96,s,w,1.83,l,blue,Wall)
  g.box(x,y-.16,s,w+.39,.32,l+.41,cream)
  g.box(x,y-1.62,s,w+.47,.26,l+.38,cream)
  g.slab(x,y+.027,s,w-.52,l-.58,color,Mat+style/16)
  // Cobalt glazed tile, hand-set rosettes in the four corners and inlaid
  // brass compass points around the quiet center of the catching mat.
  for(let i=0;i<32;i++){
    const angle=i*TAU/32
    const along=(a,r,h=.047)=>[x+Math.sin(angle+a)*w*r,y+h,s+Math.cos(angle+a)*l*r]
    const size=i%8===0?.082:i%2===0?.048:.018
    g.face(along(0,.369),along(.035,.381),along(0,.371+size),along(-.035,.381),i%4===0?yellow:cream)
    g.face(along(0,.104),along(.052,.116),along(0,.127+(i%4===0?.046:.011)),along(-.052,.116),i%4===0?yellow:0xffebb8)
    if(i%8===4)for(let j=0;j<6+style;j++){
      const angle=j*TAU/(6+style)
      const origin=along(0,.557)
      const at=(a,v)=>move(origin,v*Math.cos(angle+a),.031,v*Math.sin(angle+a))
      g.face(origin,at(.51,.39),at(0,.811),at(-.51,.39),j%2?0x209bcd:cream)
    }
  }
  for(const j of [-1,1]){
    const z=s+j*(l*.5-.32)
    g.beam([a,y-11,z],[b-2,y-1,z],.56,cobalt)
    g.beam([a,y-10,z],[b-2,y-1,z],.19,cream)
    rail(g,[a,y,z],[b,y,z],1.02,cream,1.08)
    for(let i=0;i<4;i++)planter(g,r,b-1.1-i*2.55,y,z,1.72,1.12,i%2?0xffb314:blossom)
    g.cylinder(a+.95,y,z,.093,.086,10,cream,6)
    g.cylinder(a+.95,y+9.83,z,.28,.19,.4,yellow,6)
    decor.ensigns.push({x:a+.95,y:y+9.58,s:z,index,side:j,style})
    g.beam([a+.95,y+9.57,z],[a+4.61,y+9.57,z],.078,cream)
    // A bracket and brass lantern mark the ends of the gallery.
    g.beam([a+.95,y+4,z],[a+2.08,y+3.86,z],.081,plum)
    g.cylinder(a+1.93,y+3.12,z,.247,.329,.592,0xffbd26,6,17)
    g.cylinder(a+1.93,y+3.71,z,.431,.063,.27,0x304554,6)
    decor.lamps.push([a+1.93,y+3.47,z])
  }
  rail(g,[b-.18,y,u],[b-.18,y,v],1.04,cream,1)
  g.beam([b-.18,y+.98,u],[b-.18,y+.98,v],.13,yellow)
  const z=a-.48
  const roof=style===1||style===4?2:1
  for(let j=0;j<roof;j++){
    const n=u+l*j/roof+.07,m=u+l*(j+1)/roof-.07
    const canopy=(t,k)=>[lerp(z,a+3.39,t),y+6.44-1.54*t+(style%2===0?.53:.12)*Math.sin(t*PI),k]
    for(let k=0;k<6;k++){
      g.face(canopy(k/6,n),canopy(k/6,m),canopy((k+1)/6,m),canopy((k+1)/6,n),color,Stripe)
    }
    const count=Math.round((m-n)*1.1)
    for(let i=0;i<count;i++){
      const p=canopy(1,lerp(n,m,i/count)),q=canopy(1,lerp(n,m,(i+1)/count))
      const h=style===2?.462:.31
      g.face(p,q,move(q,0,-h,0),move(p,0,-h,0),color)
      g.tri(move(p,0,-h,0),move(q,0,-h,0),move(point(p,q,.5),0,-h-.19,0),i%3===0?yellow:cream)
    }
    for(let k of [n,m])g.beam([z,y+2.52,k],canopy(1,k),.078,0xc1884a)
    // Little milk-glass bulbs on a brass cable beneath each awning.
    const bulbs=Math.max(5,Math.round((m-n)/1.42))
    const wire=k=>[a+3.275,y+4.72-.41*Math.sin(PI*k),lerp(n,m,k)]
    for(let i=0;i<bulbs;i++){
      const tip=wire((i+.5)/bulbs)
      g.beam(wire(i/bulbs),tip,.018,plum)
      g.beam(tip,wire((i+1)/bulbs),.018,plum)
      g.cylinder(...move(tip,0,-.187,0),.057,.042,.187,0x855534,5)
      g.cylinder(...move(tip,0,-.36,0),.052,.114,.087,0xffe2a7,7,17)
      g.cylinder(...move(tip,0,-.273,0),.114,.058,.102,0xfff6de,7,17)
      decor.wicks.push([...move(tip,0,-.27,0),2.59,.146+.046*(i%2),1.27])
    }
  }
  for(let i=0;i<6;i++)planter(g,r,a+.33,y,u+(i+.5)*l/6,1.98,1.47,r.pick(blossoms))
  for(const j of [-1,1]){
    g.box(z+.18,y+6.82,s+j*l*.24,.43,1.31,l*.38,blue)
    for(let k=0;k<6;k++)tuft(g,r,z+.45,y+7.4,s+j*l*.24+(k-2.5)*1.18,.63,.62,.89,r.pick(blossoms))
  }
}
function lighthouse(g,r,{x,y,s,h},decor){
  const rr=random('lighthouse '+decor.w.id+' '+x)
  const trim=decor.w.first?red:rr.pick([0xd43629,0xb33229,0x247d8d,0xd9572f])
  const lens=decor.w.first?red:rr.pick([trim,0xc03531,0x22678b,0x215349])
  const double=decor.w.first||rr()<.62
  g.cylinder(x,y-4,s,10,8.3,5,0xd6c6a0,14,Stone)
  for(let i=0;i<5;i++){
    const stripe=double?i===3||i===1:i===2||i===1
    g.cylinder(x,y+h*.17*i,s,5.7-i*.45,5.25-i*.45,h*.17,stripe?trim:cream,16,Wall)
    g.cylinder(x,y+h*.17*i,s,5.81-i*.45,5.73-i*.45,.23,stripe?shade(trim,.69):0xf2dcb3,16)
    if(i!==3){
      const wy=y+h*(.17*i+.088),ws=s-5.54+i*.45
      g.box(x,wy,ws,1.71,2.63,.46,cream)
      g.box(x,wy,ws-.278,1.29,2.3,.29,0x254055,14)
      g.box(x,wy-1.294,ws-.31,1.98,.18,.88,0xe2c598)
      g.box(x-5.58+i*.45,wy,s,.23,2.4,1.42,0x254055,14)
      g.box(x-5.72+i*.45,wy-1.28,s,.66,.216,1.82,0xe2c598)
      g.box(x+5.42-i*.45,y+h*(.17*i+.103),s,.24,2.2,.92,0x254055)
    }
  }
  const sl=s-5.97
  g.box(x,y+2.37,sl,2.58,4.76,.59,cream)
  g.box(x,y+2.07,sl-.38,1.98,4.13,.33,0x306072,13)
  g.box(x,y+.96,sl-.82,3.28,.41,1.46,cream)
  let t=y+h*.85
  for(let i=0;i<12;i++){
    const a=TAU*i/12,b=a+TAU/12
    const p=(radius,height,t0=a)=>[x+Math.sin(t0)*radius,t+height,s+Math.cos(t0)*radius]
    g.beam(p(3.62,-1.54),p(4.85,.33),.145,0x374752)
    g.beam(p(3.339,3.03),p(3.339,3.03,b),.088,0x294954)
    g.beam(p(3.262,.79),p(3.262,5.45,b),.063,0x315264)
  }
  g.cylinder(x,t-.74,s,3.43,4.95,1.13,cream,18)
  g.cylinder(x,t+.35,s,5.04,5.04,.45,0x263f48,18)
  g.cylinder(x,t+.8,s,3.21,3.21,4.9,0x486674,12,Window)
  for(let i=0;i<12;i++){
    let a=i*TAU/12,b=a+TAU/12
    g.cylinder(x+Math.sin(a)*3.23,t+.85,s+Math.cos(a)*3.23,.12,.12,5,0x203e49,4)
    rail(g,[x+Math.sin(a)*4.65,t+.7,s+Math.cos(a)*4.65],[x+Math.sin(b)*4.65,t+.7,s+Math.cos(b)*4.65],1.2,0x2a4949,.93)
  }
  g.cylinder(x,t+5.59,s,4.12,4.08,.54,0x97392f,16)
  g.cylinder(x,t+6.07,s,4.21,.29,3.81,lens,16)
  g.cylinder(x,t+9.4,s,.22,.08,2.1,yellow,6)
  g.cylinder(x,t+9.38,s,.118,.108,4.41,0x5d4335,7)
  decor.flags.push([x,t+13.65,s])
  decor.lights.push([x,t+3.61,s])
  tree(g,r,x+5,y,s-5,10,'cypress')
}
// The offshore arch is a continuous rib of stratified limestone. Shape
// each transverse section around the same ellipse used by collision().
// Salt-tolerant creepers follow the lip of a cave and hang free below it.
// Pair a dense tuft at each root with a few thinner flowering runners.
function creeper(g,r,side,row,other,s,d){
  const at=point(row[7],other[7],r(.04,.96))
  const maxLength=Math.max(0,at[1]-Math.max(row[0][1],other[0][1])-1.8)
  const length=Math.min(maxLength,Math.pow(r(),1.34)*13.75+2.26)
  const tint0=r.pick([0x386445,0x648437,0x546e2e,0x4c7562,0x678a43])
  const color=r.pick([0xed4363,0xe1779a,0xefa938,0xffe4af,0xe64274,0xee7255])
  const size=r(1.82,3.87),drift=r(-.97,.91)
  const wall=s+side*d*.486
  const shoots=r.int(2,5)
  for(let j=0;j<shoots;j++){
    const h=j?length*r(.21,.76):length
    const spread=j?size*r(-.6,.61):0
    const bloom=r()<.48
    const a=r(0,TAU),b=r(.39,.65),w=size*(j?r(.21,.43):.72)
    let prev=move(at,spread,.06,0)
    const count=Math.max(5,Math.ceil(h/r(.36,.57)))
    for(let k=0;k<=count;k++){
      const t=k/count,y=t*h
      const v=(1-t)**.82
      const radius=w*(v+.084)
      const x=at[0]+spread+drift*t+Math.sin(a+y*b)*.37+r(-.126,.126)
      const z=lerp(at[2],wall+side*(.14+.31*Math.sin(a+t*4)),clamp(y*.83))
      const p=[x,at[1]-y,z]
      if(k){
        const u=.038+v*.043
        g.face(move(prev,-u,0,0),move(prev,u,0,0),move(p,u,0,0),move(p,-u,0,0),tint0,Leaves)
      }
      const f=side*(k%2?1:-1)
      const leaf=move(p,f*.26*radius,r(-.12,.12),side*r(.05,.19))
      g.leaves.dab(...leaf,radius*r(.78,1.2),radius*r(.71,1.32)+.26,shade(tint0,r(.78,1.51)),0,f*r(.18,1.03))
      if(bloom&&v>.16&&r()<.45){
        const blossom=r(.24,.68)+radius*.22
        g.leaves.dab(...move(leaf,f*.24*radius,.16,side*.43),blossom,blossom*1.21,shade(color,r(.92,1.24)),1,r(-.71,.61))
      }
      prev=p
    }
  }
}
function vault(g,decor,o){
  const r=random(decor.w.id+' / ribs')
  const {x,y,s,d,span,spring,height}=o
  const count=22,rows=[],rad=span*.395
  const shades=[0x8d7961,0xbeb18e,0xe1bf8c,0xc9ac87,0xb59b7a,0xe0c896,0xdbb993]
  for(const [i,rock] of o.rocks.entries()){
    crag(g,r,rock.x,rock.s,rock.w,rock.l,rock.y)
    if(i%4===3)continue
    const {x,y,s}=rock
    for(let j=0;j<6;j++){
      const px=x+r(-4.2,4.2),ps=s+r(-5.63,5.63)
      g.leaves.bush(px,y-.38,ps,r(3.4,6.4),r(1.6,4.86),r.pick(olive))
      if(j===2||j===3)tree(g,r,px,y-1.6,ps,r(5.92,13.75),j===2?'pine':'cypress')
    }
  }
  const rocks=random(decor.w.id+' vein')
  const ivy=random(decor.w.id+' shore flowers')
  for(let i=0;i<=count;i++){
    const theta=i*PI/count
    const u=Math.cos(theta)
    const xx=x+rad*u
    const base=spring+height*Math.sin(theta)
    const top=y-.7+Math.cos(6*theta)*.83+r(-1.71,.89)
    const courses=[]
    for(let j=0;j<=7;j++){
      const z=lerp(-d*.5,d*.5,j/7)
      const v=j===0||j===7?0:r(-.18,.21)
      courses.push([xx,base+v,s+z])
    }
    const faces=[]
    for(const side of [-1,1]){
      const row=[]
      for(let k=0;k<8;k++){
        const f=k/7
        const depth=k===0?d*.5:d*(k===7?r(.227,.39):r(.37,.51))
        const a=k===0?0:r(-.396,.384)
        const h=lerp(base,top,f)+(k===0?0:.34*Math.cos(x*.23+i*.7+f*3.76)*Math.sin(f*PI))
        row.push([xx+a,h,s+side*depth])
      }
      faces.push(row)
    }
    const prev=rows.at(-1)
    if(prev){
      for(let j=0;j<7;j++){
        const col=shade(j===0||j===6?0xa78664:0x705d56,r(.882,1.13))
        g.face(courses[j],courses[j+1],prev.courses[j+1],prev.courses[j],col,Cliff)
      }
      for(let j=0;j<2;j++){
        const row=faces[j],other=prev.faces[j]
        for(let k=1;k<8;k++){
          let col=shade(shades[k-1],rocks(.882,1.1))
          g.tri(row[k-1],other[k-1],other[k],col,Cliff)
          g.tri(row[k-1],other[k],row[k],shade(col,rocks(.97,1.04)),Cliff)
          if(i>2&&i<count-1&&rocks()<.419){
            bench(g,rocks,x,s,row[k-1],other[k-1],other[k],row[k],col,k!==1)
          }
        }
        if(i>2&&i<count-1&&ivy()<.673)creeper(g,ivy,j===0?-1:1,row,other,s,d)
      }
      g.face(faces[0][7],faces[1][7],prev.faces[1][7],prev.faces[0][7],r.pick(olive),Leaves)
    }
    if(i%2===0){
      g.leaves.bush(xx,top+.013,s,r(4.27,6.18),r(1.38,3.38),r.pick(olive))
      if(r()<.68)tree(g,r,xx,top-.84,s,r(4.63,9.75),i%4?'cypress':'pine')
    }
    rows.push({courses,faces})
  }
}
function bridge(g,o,decor){
  const r=random(decor.w.id+' arch '+o.s)
  const {x1,x2,s,y,d,n}=o,w=(x2-x1)/n
  const stonework=random(decor.w.id+' voussoir '+s)
  g.box((x1+x2)/2,y-.998,s,x2-x1,1.996,d,0xe5c699,Stone)
  const h=Math.min(w*.47,y*.64),a=y-h-2
  for(let j=0;j<=n;j++){
    // Carry the full load-bearing pier up to the roadbed. Its outline
    // must match the flight clearance even above the spring of the arch.
    g.box(x1+j*w,(y-3.2)*.5,s,w*.21,y-.8,d,0xc2a98a,Stone)
    g.box(x1+j*w,a,s,w*.27,.56,d+.37,cream)
    const lip=x1+j*w
    if(j>0&&j<n&&h>4.92)for(let side of [-1,1]){
      const edge=s+side*d*.5,radius=Math.min(w*.067,h*.22)
      const med=(k,r,z)=>[lip+radius*Math.sin(k*TAU/18)*r,a+h*.505+radius*Math.cos(k*TAU/18)*r,edge+side*z]
      for(let k=0;k<18;k++){
        g.face(med(k,.739,.067),med(k+1,.739,.067),med(k+1,1,.067),med(k,1,.067),k%2?cream:0xe6c392)
        g.tri(med(0,0,.04),med(k,.756,.04),med(k+1,.756,.04),0x625858)
      }
      for(let k of [-1,0,1])g.beam(med(9+k,.74,.084),med(-k,.74,.084),.046,0x3b3230)
    }
    g.box(lip,a-.421,s,w*.247,.242,d+.298,0x947256,Stone)
    g.box(lip,a+.243,s,w*.271,.197,d+.411,0xe1c095)
    if(a>3.83){
      g.box(lip,1.264,s,w*.23,.618,d+.37,0xad9674,Stone)
      g.box(lip,.421,s,w*.247,1.192,d+.685,0x937960,Stone)
    }
    if(j===n)break
    for(let i=0;i<18;i++){
      const p=(k,side,rim=0)=>[x1+(j+.5)*w+(.395*w+rim)*Math.cos(PI*k/18),a+(h+rim)*Math.sin(PI*k/18),s+d*side*.5]
      const b=p(i,-1),c=p(i+1,-1),e=p(i,1),f=p(i+1,1)
      // Radial voussoirs continue underneath the span. Keep the darker
      // heart of the arch in shade with smaller blocks toward each lip.
      for(let h=0;h<5;h++){
        const tint=h===2?0x77574d:h===0||h===4?0xc79b72:0x9b7058
        g.face(point(b,e,h/5),point(c,f,h/5),point(c,f,(h+1)/5),point(b,e,(h+1)/5),shade(tint,i%2?.917:1.04),Stone)
      }
      for(let q of [-1,1]){
        let u=p(i,q),v=p(i+1,q)
        g.face(u,v,[v[0],y-2,v[2]],[u[0],y-2,u[2]],0xe4c49b,Stone)
        g.face(p(i,q*1.035),p(i+1,q*1.035),p(i+1,q*1.035,.71),p(i,q*1.035,.71),i%2?cream:0xf1d5a4)
      }
    }
  }
  for(let q of [-1,1]){
    g.box((x1+x2)/2,y+.43,s+q*d*.46,x2-x1,.94,.5,0xc6ac89,Stone)
    g.box((x1+x2)/2,y+.97,s+q*d*.46,x2-x1,.25,.77,cream)
    const z=s+q*(d*.5+.081)
    g.box((x1+x2)/2,y-.223,z,x2-x1,.259,.332,0xf7ddae)
    g.box((x1+x2)/2,y-1.886,z,x2-x1,.164,.287,0xb4896c)
    for(let j=0;j<n;j++){
      const mid=x1+(j+.5)*w
      g.box(mid,y-1.16,z,1.16,1.79,.61,cream)
      g.box(mid,y-.59,z,1.53,.44,.876,0xc4a280)
      // A hand-set compass rose over the keystone. Inlays use one of
      // three glazes and turn in eighths around a raised brass boss.
      const enamel=stonework.pick([0x245889,0x1e7e81,0xb24328])
      const at=(i,rad,relief)=>[mid+Math.sin(PI*i/8)*rad,y-1.389+Math.cos(PI*i/8)*rad,z+q*(.316+relief)]
      for(let i=0;i<16;i++){
        g.face(at(i,.39,0),at(i+1,.39,0),at(i+1,.46,0),at(i,.46,0),0xaf733c)
        g.tri(at(0,0,0),at(i,.39,0),at(i+1,.39,0),enamel)
        g.tri(at(0,0,.017),at(i,i%2?.109:i%4?.273:.362,.017),at(i+1,i%2?.356:.109,.017),i%2?cream:yellow)
      }
      if(w>31){
        // The lantern brackets sit against the piers, clear of the arch.
        for(const side of [-1,1]){
          const x=mid+side*w*.418
          const u=Math.max(3.22,a+h*.314)
          const p=(v,h,l)=>[x+side*v,u+h,z+q*l]
          g.box(...p(0,.35,.045),.66,1.24,.226,0x53504a)
          g.beam(p(0,.491,.1),p(0,1.67,1.017),.065,plum)
          g.beam(p(0,1.67,1.017),p(0,1.39,1.61),.074,plum)
          g.beam(p(0,1.412,1.49),p(0,.773,1.49),.032,plum)
          g.cylinder(...p(0,.532,1.49),.477,.084,.364,0x254556,6)
          g.cylinder(...p(0,-.265,1.49),.246,.36,.8,yellow,6,17)
          g.cylinder(...p(0,-.467,1.49),.052,.32,.235,0x264455,6)
          for(let k of [-1,1])g.beam(p(k*.251,-.29,1.49),p(k*.39,.558,1.49),.027,plum)
          decor.lamps.push(p(0,.14,1.49))
          if(stonework()<.76){
            const pigment=stonework.pick([0xb72b44,0xef6850,0xc53556,0x83942f])
            for(let i=0;i<3;i++)g.leaves.vine(x+side*(.41+i*.63),y+.87,z+q*.342,stonework(2.37,Math.min(9.16,h*.88)),pigment,true)
          }
        }
      }
      for(let k=1;k<=8;k++){
        const x0=x1+w*(j+k/9)
        g.box(x0,y-.58,z,.374,.409,.472,0xdebb8c)
      }
      if(q===-1&&(o.high||w>21&&r()<.7)){
        // A swag of cloth runs close to the stone balustrade.
        decor.festoons.push([[x1+j*w+.24,y+.97,z-.45],[x1+(j+1)*w-.24,y+.97,z-.45],Math.round(w/1.417)])
      }
    }
    for(let j=0;j<=n;j++){
      let x0=x1+w*j
      g.box(x0,y+.71,z-q*.25,1.54,1.43,1.42,0xdbb98c,Stone)
      g.box(x0,y+1.47,z-q*.25,1.87,.23,1.74,cream)
      if(j>0&&j<n||o.high){
        g.cylinder(x0,y+1.56,z-q*.25,.188,.086,2.1,0x284559,6)
        g.cylinder(x0,y+3.65,z-q*.25,.28,.384,.72,0xf8be72,6,17)
        g.cylinder(x0,y+4.37,z-q*.25,.52,.049,.49,0x3a454c,6)
        decor.lamps.push([x0,y+4.076,z-q*.25])
      }
    }
    if(o.high){
      for(let j of [-1,1]){
        let x0=(x1+x2)/2+j*w*.452
        for(let k=-1;k<=1;k++){
          g.leaves.vine(x0+k*1.66,y+.53,z,r(11.72,19.46),r.pick(olive),true)
        }
      }
    }
  }
}
// Distance field around the actual shoreline, used by the breaking-wave shader.
function coastline(w,uniforms){
  const W=1056,H=Math.ceil(w.end+660),texels=new Uint8Array(W*H*4)
  function mark(x,s,width,len){
    x+=344;s=H-290-s
    let a=width*.5,b=len*.5
    for(let j=Math.max(0,Math.floor(s-b-41));j<Math.min(H,s+b+41);j++){
      for(let i=Math.max(0,Math.floor(x-a-41));i<Math.min(W,x+a+41);i++){
        let u=(i-x),v=(j-s)
        let dist=Math.sqrt(u*u/(a*a)+v*v/(b*b))
        let f=255*clamp(1-(dist-.97)*Math.min(a,b)/34)
        const k=(i+j*W)*4
        if(f>texels[k])texels[k]=f
        texels[k+1]=Math.max(texels[k+1],f*.71+44*clamp((f-60)*.025))
      }
    }
  }
  for(const b of w.lots)mark(b.x,b.s,b.w*1.22,b.l*1.24)
  for(const b of w.rocks)mark(b.x,b.s,b.w*1.09,b.l*1.09)
  if(w.cove)for(const b of w.cove.rocks)mark(b.x,b.s,b.w*1.06,b.l*1.07)
  // Rasterize the zero-height intersections of the painted island
  // triangles. There is foam on both sides of a cape and in every cove.
  const froth=new Set()
  for(const [a,b] of w.rim().seams){
    const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/6.41))
    for(let i=0;i<=n;i++){
      const x=lerp(a[0],b[0],i/n),s=lerp(a[1],b[1],i/n)
      const id=Math.round(x/4.6)+Math.round(s/4.6)*512
      if(froth.has(id)||w.rim().at(x,s)>4.18)continue
      froth.add(id);mark(x,s,8.6,9.7)
    }
  }
  const map=new T.DataTexture(texels,W,H,T.RGBAFormat)
  map.minFilter=map.magFilter=T.LinearFilter;map.needsUpdate=true
  uniforms.shelf.value?.dispose()
  uniforms.shelf.value=map
  uniforms.coastBounds.value.set(-344,290-H,W,H)
}
export function paintTown(w,paints){
  const scene=new T.Scene(),detail=[],decor={w,designs:new Set(),festoons:[],springs:[],cabs:[],mills:[],ensigns:[],lines:[],people:[],lamps:[],smoke:[],shade:[],flags:[],lights:[],boats:[],animals:[],wicks:[],dials:[]}
  const {surfaces,uniforms}=paints
  decor.shore=[]
  const chunks=new Map(),garden=new Garden(w.id)
  function batch(x,s){
    const key=Math.floor(x/92)+'|'+Math.floor(s/88)
    if(!chunks.has(key)){
      let a=new Ink(),b=new Ink();a.leaves=b.leaves=garden
      a.shore=decor.shore;chunks.set(key,[a,b])
    }
    return chunks.get(key)
  }
  const r=random(w.id+' · Mare')
  const towers=w.lots.filter(q=>q.style==='tower'&&q.row>1)
  const dome=random('silhouette/'+w.id)
  decor.domes=new Set()
  for(const [i,o] of towers.entries()){
    const tight=towers[i-1]&&o.s-towers[i-1].s<91
    if((w.first?i===2||i===4:dome()<(tight?.727:.297))&&!decor.domes.has(towers[i-1]))decor.domes.add(o)
  }
  for(const o of w.rocks){
    if(o.key==='citadel')continue
    const g=batch(o.x,o.s)[0]
    crag(g,r,o.x,o.s,o.w,o.l,o.y)
    const rr=garden.r
    if(o.y>5)for(let i=0;i<13;i++){
      const a=rr(0,TAU)
      let x=o.x+Math.cos(a)*o.w*.338,z=o.s+Math.sin(a)*o.l*.339,y=o.y*.958
      garden.bush(x,y,z,rr(2.2,6.6),rr(1.44,3.46),rr.pick(olive))
    }
  }
  for(const o of w.lots)lot(...batch(o.x,o.s),r,o,decor)
  for(const o of w.beacons)lighthouse(batch(o.x,o.s)[0],r,o,decor)
  for(const o of w.spans)bridge(batch(o.x1,o.s)[0],o,decor)
  for(const [i,d] of w.stops.entries())balcony(batch(d.x,d.s)[0],d,decor,i)
  if(w.outpost){
    const {x,s}=w.outpost
    const [g,d]=batch(x,s)
    const cliff=random('outer headland/'+w.id)
    for(const o of w.rocks)if(o.key==='citadel')crag(g,cliff,o.x,o.s,o.w,o.l,o.y)
    watchtower(g,d,w,decor)
  }
  const dockRand=random(w.id+' quays')
  const quays=random(w.id+' port')
  for(const o of w.lots){
    const d=batch(o.x,o.s)[1]
    const safe=w.stops.every(p=>Math.abs(p.s-o.s)>32)
    if(o.row===0&&safe){
      const hasSpring=o.y>11&&(quays()<.23||w.first&&o.s>193&&o.s<198)
      waterfront(d,o,decor,hasSpring)
      if(!hasSpring){
        const n=dockRand()
        if(n<.36)seawall(d,dockRand,o,decor)
        else if(n<.639)pier(d,dockRand,o,decor)
      }
    }
    if(o.row===undefined&&o.x>w.coast(o.s)-20&&o.hue===undefined)waterfront(d,o,decor,false)
    if(o.hue===0||o.hue===1){
      if(o.hue===1)seawall(d,dockRand,o,decor)
      else pier(d,dockRand,o,decor)
      let x=o.x+o.w*(o.hue===0?.488:-.49)
      d.cylinder(x,o.y,o.s-8,.125,.102,24,0x784c31,6)
      d.beam([x,o.y+11,o.s-8],[x+Math.sign(o.x)*2.29,o.y+6,o.s-8],.092,0x784c31)
      d.cylinder(x,o.y+24,o.s-8,.181,.12,.38,yellow,6)
      decor.flags.push([x,o.y+23,o.s-8])
    }
  }
  for(let dist=65;dist<w.end+65;dist+=quays(396,564)){
    const near=w.lots.find(o=>o.s>dist&&o.row===1&&o.style!=='tower')
    if(!near)continue
    const far=w.lots.find(o=>o.s>near.s+108&&o.row===5&&o.style!=='tower')
    if(far&&far.x<near.x-22)cableway(batch(near.x,near.s)[0],near,far,quays,decor)
  }
  for(const span of w.spans){
    for(let i=0;i<Math.ceil((span.x2-span.x1)/13);i++){
      const x=lerp(span.x1,span.x2,dockRand(.079,.921))
      decor.people.push({at:[x,span.y+.1,span.s+dockRand(-.26,.26)*span.d],key:dockRand(),action:'walk'})
    }
  }
  for(const [i,o] of w.stops.entries()){
    const x=o.x-o.w*.5
    const rr=random(w.id+' greetings '+i)
    const colors=rr.pick([[red,0xffbb12],[0xef3554,0x2cb199],[0xff893c,0x279991],[0xf33f39,0xf7cf5d]])
    decor.people.push({at:[x+2.93,o.y+.06,o.s+rr(-1,1)],key:rr(.13,.47),action:'wave',index:i,color:colors[0]})
    decor.people.push({at:[x+3.36,o.y+.06,o.s+o.l*.304],key:rr(.53,.91),action:'wave',index:i,color:colors[1]})
    if(i===2||rr()<.38)decor.people.push({at:[x+3.17,o.y+.06,o.s-o.l*.297],key:rr(.23,.73),action:'wave',index:i,color:0xffaf2b})
  }
  // Strings of laundry and festive paper pennants break up the faces
  // of the market alleys, with the center gap left clear of masonry.
  for(const o of w.lots.filter(q=>q.bazaar&&q.lane===-1)){
    const right=w.lots.find(q=>q.bazaar&&q.lane===1&&Math.abs(o.s-q.s)<.25)
    if(!right)continue
    const h=Math.min(o.y+o.h,right.y+right.h)-3.21
    const p=[o.x+6.46,h,o.s-4],q=[right.x-6.46,h+.81,o.s-4]
    if(o.pair===0)decor.lines.push([p,q,10])
    else decor.festoons.push([p,q,17])
  }
  if(w.cove)vault(batch(w.cove.x,w.cove.s)[0],decor,w.cove)
  // Far cliffs share the exact height field used by the flight model.
  // Plant only the exposed surface. Chunks fade into the existing wash
  // so the small umbrella pines read as a single shape from town.
  const far=new Ink()
  const hills=w.rim(),scatter=random(w.id+' / maquis')
  for(const [a,b] of hills.seams){
    const x=(a[0]+b[0])*.5,s=(a[1]+b[1])*.5
    if(x>579||s< -180||s>w.end+197||hills.at(x,s)>2.34)continue
    const width=Math.hypot(b[1]-a[1],a[0]-b[0])
    if(width<7.38)continue
    const nx=(b[1]-a[1])/width,ns=(a[0]-b[0])/width
    const dir=Math.sign(hills.at(x-3*nx,s-3*ns)-hills.at(x+3*nx,s+3*ns))
    if(dir)decor.shore.push({x,s,nx:nx*dir,ns:ns*dir})
  }
  const palette=[0x558355,0x487453,0x7c953f,0x456d56,0x315d4d]
  const quartz=[0xae9373,0xe8bf90,0xc4ae92,0x7d8170]
  const outcrops=new Set()
  for(const [a,b,c,color,back] of hills.faces){
    far.tri(a,b,c,color,back?Rock:Headland)
    if(back||scatter()>.669)continue
    const [x,y,s]=point(point(a,b,scatter(.142,.869)),c,scatter(.15,.72))
    if(s< -159||s>w.end+196||x>576||y<1.69||hills.at(x,s)>y+.69)continue
    const key=Math.floor(x/4.6)+Math.floor(s/4.6)*256
    if(outcrops.has(key))continue
    outcrops.add(key)
    const d=batch(x,s)[1],bush=scatter.pick(palette)
    const size=scatter(1.8,4.96)
    const rise=Math.max(Math.abs(hills.at(x+2,s)-y),Math.abs(hills.at(x-2,s)-y))
    if(rise<4.9||scatter()<.37){
      const leaf=scatter()<.31?scatter.pick([0xf49c4e,0xedaf67,0xe17060,0xf8e7c4]):null
      d.leaves.bush(x,y+.13,s,size*1.28,size*.914,bush,leaf)
      if(rise>1.74){
        // Follow the face downhill instead of balancing shrubs on points.
        const low=[a,b,c].sort((u,v)=>u[1]-v[1])[0]
        const lush=scatter(.24,.79)
        for(let j=0;j<8;j++){
          const loc=point([x,y,s],low,j/8*lush)
          const q=size*(1.28-.111*j)
          d.leaves.dab(...move(loc,-.3,.16,0),q,1.6*q,shade(bush,scatter(.71,1.32)))
        }
      }else tuft(d,scatter,x,y-.54,s,size*.73,size*.596,size*.663,bush,6)
      if(y>6.83&&rise<3.29&&scatter()<.36){
        tree(d,scatter,x,y-.26,s,scatter(4.73,12.86),scatter()<.67?'pine':'cypress')
      }
    }else{
      const rock=scatter.pick(quartz),span=point(a,c,scatter(.33,.77))
      const k=point(span,b,.34)
      const q=point(span,b,.74)
      const kick=scatter(-.54,.54)
      const ledge=p=>move(p,-.36,.422,kick)
      d.tri(ledge(span),ledge(k),move(k,-.126,-.773,0),rock,Cliff)
      d.tri(ledge(k),ledge(q),move(k,-.126,-.773,0),shade(rock,.76),Cliff)
      if(y>6&&scatter()<.522)d.leaves.vine(x-.77,y,s,Math.min(y*.71,size*1.84),bush)
    }
  }
  scene.add(far.mesh(surfaces))
  for(const [g,d] of chunks.values()){
    if(g.data.length)scene.add(g.mesh(surfaces))
    if(d.data.length){
      const m=d.mesh(surfaces)
      scene.add(m);detail.push(m)
    }
  }
  decor.blooms=garden.blooms
  coastline(w,uniforms)
  return {scene,decor,detail,garden:garden.make(paints,w)}
}
