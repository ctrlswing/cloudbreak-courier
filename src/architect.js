// A seeded architectural grammar. Sizes come from the terrain lots, while
// the number of bays, crest, roof construction and fittings belong to the house.
import {random,hash,lerp,clamp,TAU,PI} from './flight.js'
import {Ink,point,move,shade,tint,Wall,Wood,Window,Stripe,Stone,Leaves,Roof,Canvas} from './draw.js'
const ivory=0xffefd2,bone=0xffe1af,brass=0xe4a340,iron=0x304854,dark=0x2c313f,terracotta=0xa74629
const cloth=[0xeb5032,0xd53d2c,0x218989,0xf69831,0x308aa0,0xee825e,0x65803d,0x8b4954]
const pots=[0xf33250,0xdc2452,0xf34e7e,0xf57b41,0xffb424,0xffd765]
const walls=[0xffeecd,0xffb060,0xfff4de,0xf8d892,0xe68154,0xf3e6bf,0xfff8eb,0xf0a082,0xffb851,0xffedc7,0xffcb95,0xc3dad2,0xfac79e,0xfff7ee,0xeec1a4,0xffedca]
const wood=[0x24756e,0x387c80,0x244659,0x287779,0x548670,0x646e56,0x16716e,0x3a6995,0x944534,0x4d8173,0x2b5865,0x5a6252,0x3c704a]
const roofs=[0xd34729,0xe0502a,0xc23e27,0xf06a30,0xd04a28,0xe6572a,0xf07036,0xb94129,0xf37e43,0xa43727]
const glass=14,slatted=13,lamp=17
export function addressStyle(w,index){
  return w.first?0:(hash('post'+w.id)+index*3)%5
}
// Reject a repeated visual recipe even after quantizing paint colors and
// bay widths. Retrying one parcel of land never advances another lot's RNG.
export function design(w,o,seen){
  for(let attempt=0;;attempt++){
    const style=recipe(w,o,attempt)
    if(!seen)return style
    const {type,roofKind,treatment,slice,wall,sh}=style
    const code=[type,roofKind,treatment,Math.round(slice*2),...wall.map(v=>Math.round(v*15)),
      ...(Array.isArray(sh)?sh.map(v=>Math.round(v*16)):[sh])].join(',')
    if(!seen.has(code)){
      seen.add(code)
      return style
    }
  }
}
function recipe(w,o,attempt){
  const r=random('lot/'+w.id+'/'+o.x+'/'+o.s+(attempt?'/'+attempt:''))
  const post=o.style==='post',district=Math.floor(o.s/109)
  const pastel=r.pick([0xffefcb,0xfff4db,0xf2a46f,0xf8bd76,0xfbecda,0xf6b08a])
  const districtPaint=[0xe9b991,0xffbd75,0xffeccc,0xf28468,0x84b7ad,0xe2e9bb][hash(w.id+'lane'+district)%6]
  const address=post?addressStyle(w,o.index):0
  const pigment=post?[0xffd67e,0xff8461,0x9ce4d2,0xffecec,0xffb398][address]:walls[o.hue??r.int(0,walls.length-1)]
  const wall=tint(pigment,post?pastel:districtPaint,r(.013,.213))
  const trim=tint(r.pick([0xfff8e7,ivory,0xffedcb,0xf9d9ac]),wall,r(.05,.36))
  const roof=shade(r.pick(roofs),r(.92,1.14))
  const full=o.style!=='flat'
  const type=o.bazaar?r.pick(['market','inn','portico']):post?['villa','loggia','palazzo','portico','inn'][address]:o.hue===1?'portico':o.hue===0?'loggia':r.pick(['palazzo','villa','loggia','portico','inn','studio','market','villa','inn'])
  const sh=post?0x1250c6:shade(r.pick(wood),r(.86,1.22))
  const edge=r()<.18?sh:shade(trim,r(.8,1.04))
  const roofKind=post?['hip','dormer','twin','gable','hip'][address]:!full?'flat':o.hue===0?'gable':r.pick(['hip','hip','gable','gable','hip','twin','gable','dormer','hip','lantern','dormer'])
  const accent=post?0x1253c9:r()<.25?sh:r.pick(cloth)
  const flowers=r.pick(pots)
  const treatment=r.pick([0,1,2,3,4,5])
  const slice=post?[3.57,2.93,4.61,3.91,3.29][address]:r(2.68,4.75)
  const paneWidth=r(.32,.47)
  const detail={post,lane:o.lane,address,wall,trim,roof,sh,edge,type,roofKind,accent,flowers,treatment,slice,paneWidth}
  return {...detail,r}
}

// All detail is modeled in the local coordinates of a façade, including
// shutters at different angles, arches, mounting brackets and valances.
function facade(g,f,r,o,a,face,decor,close){
  const {x,s,w,l,y,h}=o
  const {trim,wall,edge,sh,accent,post,flowers,type,slice,treatment,paneWidth}=a
  const E=face===0||face===2,sign=face<2?1:-1
  const fittings=random('tile/'+decor.w.id+'/'+x+'/'+s+'/'+face)
  const border=fittings.int(0,4),curves=border%2===0
  const width=E?l:w
  const P=(u,v,d=0)=>E?[x+sign*(w*.5+d),y+v,s+u]:[x+u,y+v,s-sign*(l*.5+d)]
  function rect(u,v,d,sw,ht,c,kind=0){
    const a=u-sw/2,b=u+sw/2,o=v-ht/2,t=v+ht/2
    g.face(P(a,o,d),P(b,o,d),P(b,t,d),P(a,t,d),c,kind)
  }
  const cuboid=(u,v,d,sw,ht,depth,c,m=0)=>f.box(...P(u,v,d),E?depth:sw,ht,E?sw:depth,c,m)
  function arch(u,v,d,rad,rise,c,m=0){
    for(let k=0;k<7;k++){
      const at=i=>P(u+rad*Math.cos(PI*i/7),v+rise*Math.sin(PI*i/7),d)
      g.tri(P(u,v,d),at(k),at(k+1),c,m)
    }
  }
  function awning(u,v,wd,depth,c,j){
    const b=v-depth*.37
    const u0=u-wd*.5,u1=u+wd*.5
    f.face(P(u0,b,depth),P(u1,b,depth),P(u1,v,.03),P(u0,v,.03),c,Stripe)
    f.face(P(u0,b-.31,depth),P(u1,b-.31,depth),P(u1,b,depth),P(u0,b,depth),c,Stripe)
    if(curves&&close){
      const n=Math.max(3,Math.round(wd/.442))
      for(let i=0;i<n;i++){
        const k1=lerp(u0,u1,i/n),k2=lerp(u0,u1,(i+1)/n)
        const col=i%2?ivory:c
        let prev=P(k1,b-.29,depth)
        for(let j=1;j<=4;j++){
          const u=lerp(k1,k2,.5-.5*Math.cos(PI*j/4))
          const p=P(u,b-.29-.214*Math.sin(PI*j/4),depth+.023)
          f.tri(prev,p,P((k1+k2)*.5,b-.28,depth+.026),col,Canvas)
          prev=p
        }
      }
    }
    for(let i of [-1,1])f.beam(P(u+i*wd*.429,v-1,.04),P(u+i*wd*.429,b,depth),.043,iron)
    f.beam(P(u0,b-.25,depth),P(u1,b-.25,depth),.033,ivory)
    if(close&&r()<.35)decor.shade.push(P(u,v-1.1,depth*.61))
  }
  function tray(u,v,d,wd,c){
    cuboid(u,v,d,wd,.31,.44,terracotta)
    cuboid(u,v+.16,d,wd+.12,.088,.56,0xec8a55)
    const n=Math.ceil(wd/.25)
    for(let k=0;k<n;k++){
      let a=u-wd/2+(k+.5)*wd/n,z=d+r(.03,.29),b=v+r(.2,.51)
      f.tri(P(a-.27,b-.19,z),P(a+.3,b-.33,z),P(a,b+r(.09,.45),z+.18),r.pick([0x467338,0x32643d,0x97a436]),Leaves)
      let rad=r(.095,.246)
      f.face(P(a-rad,b,z+.22),P(a,b-rad,z+.29),P(a+rad,b,z+.23),P(a,b+rad,z+.26),shade(c,r(.78,1.24)),Leaves)
    }
  }
  function gallery(u,v,wd,depth,c,flower){
    cuboid(u,v-.076,depth*.5,wd,.247,depth,c)
    cuboid(u,v-.184,depth*.52,wd+.084,.089,depth+.023,shade(c,.8))
    for(let side of [-1,1]){
      const x=u+side*wd*.488
      f.beam(P(x,v,depth),P(x,v+.93,depth),.069,c)
      f.beam(P(x,v+.91,0),P(x,v+.91,depth),.059,iron)
      f.beam(P(x-side*.4,v-.71,0),P(x-side*.4,v-.18,depth*.88),.118,c)
    }
    for(let ht of [.24,.92])f.beam(P(u-wd*.5,v+ht,depth),P(u+wd*.5,v+ht,depth),.039,iron)
    const count=Math.ceil(wd/.474)
    for(let i=1;i<count;i++){
      const x=u+wd*(i/count-.5)
      f.beam(P(x,v+.02,depth),P(x,v+.92,depth),.033,iron)
    }
    if(flower)tray(u,v+.74,depth+.03,Math.min(3.28,wd*.84),flowers)
  }
  const levels=Math.max(1,Math.round((h-.25)/3.6)),floor=h/levels
  const bays=Math.max(2,Math.round(width/slice))
  const sep=width/bays
  const cornice=treatment===2||type==='palazzo'
  const French=type==='loggia'||type==='palazzo'||post
  const street=face===0||face===2&&a.lane===1
  const store=street&&(type==='inn'||type==='portico'||type==='market')
  const arched=French||type==='portico'||store
  const balcony=close&&(face<2||street)&&!post&&r()<.79
  const mosty=levels-1
  const surround=type==='palazzo'||type==='loggia'||treatment===3
  const hasLantern=street&&r()<.75
  const entrance=r.int(0,bays-1)
  const galleryLevel=type==='loggia'?mosty:r.int(1,Math.max(mosty,1))
  const porticoWidth=r()<.31?width*.87:sep*.84
  const interior=r.pick([0x1e3d4c,0x224557,0x222e3b,0x1b3f47])
  const mold=r.pick([ivory,trim,trim,shade(wall,.83)])
  if(close&&((type==='studio'&&face<2)||post&&face===1||type==='market'&&face===0)){
    // Small geometric frescoes are painted in the gaps between floors.
    const color=tint(accent,wall,.16)
    const row=floor*2-.014
    if(row<h-1.4){
      const n=Math.floor(width/.69)
      for(let i=0;i<n;i++){
        const k=(i+.5)*width/n-width/2
        let rad=i%3===0?.287:.155
        const at=(u,v)=>P(k+u,row+v,.114)
        f.face(at(0,-rad),at(rad,0),at(0,rad),at(-rad,0),i%3===0?color:trim)
        if(i%3===0)f.face(at(0,-.125),at(.125,0),at(0,.125),at(-.125,0),i%2?brass:ivory)
      }
    }
  }
  if(close&&border<=1&&!post&&face<2){
    // A ceramic frieze is set into the string course. Two interlocking
    // patterns are built in local coordinates, so the corner motifs meet.
    const n=Math.ceil((width-1.76)/.684),base=floor+.06
    if(base+.48<h){
      const color=tint(sh,accent,.44)
      rect(0,base,.111,width-1.75,.385,trim)
      for(let i=0;i<n;i++){
        const u=(i-(n-1)/2)*(width-1.76)/n
        const p=(dx,dy,d=.124)=>P(u+dx,base+dy,d)
        if(border){
          const dir=i%2===0?1:-1
          f.tri(p(-.31,.17*dir),p(.31,.17*dir),p(0,-.168*dir),color)
          f.tri(p(-.186,.17*dir,.135),p(.186,.17*dir,.135),p(0,-.007*dir,.135),trim)
        }else{
          f.face(p(-.26,0),p(0,.179),p(.26,0),p(0,-.179),color)
          f.face(p(-.083,0,.145),p(0,.08,.145),p(.083,0,.145),p(0,-.08,.145),brass)
        }
      }
    }
  }
  if(surround){
    for(let j of [-1,1]){
      rect(j*(width*.5-.27),h*.5,.045,.54,h,trim)
      if(close){
        for(let k=.385;k<h-.3;k+=.88)
          rect(j*(width*.5-.34),k,.071,.721,.526,shade(trim,r(.78,.96)))
      }
    }
  }
  if(cornice||store)rect(0,floor*.5,.039,width,floor-.071,tint(wall,0xe6ac69,.37),Wall)
  if(arched||treatment===1){
    rect(0,h-.47,.079,width,.31,edge)
    rect(0,h-.71,.071,width,.072,trim)
    if(close)for(let k=-width*.5+.3;k<width*.5-.2;k+=.72)cuboid(k,h-.39,.163,.223,.31,.28,trim)
  }
  for(let j=0;j<levels;j++){
    const base=j*floor
    if(j>0&&(cornice||j===1&&store||treatment===5)){
      rect(0,base,.086,width,.246,trim)
      rect(0,base-.15,.089,width,.077,shade(wall,.76))
      if(close)f.beam(P(-width*.5,base+.11,.101),P(width*.5,base+.11,.101),.088,trim)
    }
    const loggia=balcony&&j===galleryLevel&&porticoWidth>sep
    const shop=j===0&&store
    if(loggia)gallery(0,base+.21,porticoWidth,1.32,trim,true)
    for(let i=0;i<bays;i++){
      const u=(i-(bays-1)*.5)*sep
      const door=j===0&&i===entrance
      const tall=door||shop||loggia||French&&j===galleryLevel
      const wd=Math.min(sep*.77,shop?sep*.75:door?1.59:sep*paneWidth)
      const ht=tall?Math.min(2.57,floor*.744):Math.min(2.02,floor*(French?.585:.479))
      const v=base+(tall?.13:.82)+ht/2
      const cutArch=(arched&&(shop||j===mosty))||door&&type!=='studio'
      const shut=!tall&&!post&&r()<.14
      if(!door&&r()<.043&&!shop)continue
      let recess=door&&!shop?shade(sh,.84):shut?sh:interior
      if(r()<.073&&!door)recess=0xcb843e
      const top=v+ht*.5
      rect(u,v,.076,wd+.354,ht+.328,mold)
      rect(u+.068,v+.036,.096,wd+.066,ht+.071,shade(wall,.58))
      const lighting=fittings()
      const window=lighting<.19?15:lighting<.47?16:glass
      rect(u,v,.12,wd,ht,recess,door||shut?slatted:window+.397*lighting)
      if(!door&&!shut&&lighting<.47&&close){
        const onset=window===15?.104+lighting*.519:.384+lighting*.804
        decor.wicks.push([...P(u,v+ht*.11,.26),1.62*wd+1.98,onset,window===15?.54:.275])
      }
      if(cutArch){
        const rise=Math.min(.53,wd*.43)
        arch(u,top,.081,wd*.5+.176,rise+.16,mold)
        arch(u,top,.122,wd*.5,rise,interior)
        rect(u,top,.15,wd,.116,shade(trim,.89))
      }
      if(!door&&!shut&&!shop&&sep-wd>wd*.79&&!loggia){
        for(const side of [-1,1]){
          const sw=wd*.42,angle=close?r(.05,.96):.125
          const u0=u+side*wd*.51,u1=u0+side*sw*Math.cos(angle),d=.165+Math.sin(angle)*sw
          g.face(P(u0,v-ht/2,.134),P(u1,v-ht/2,d),P(u1,top,d),P(u0,top,.134),shade(sh,r(.87,1.15)),slatted)
        }
      }
      if(!close)continue
      if(!shop&&!door){
        cuboid(u,v-ht*.5-.083,.157,wd+.475,.155,.393,mold)
        if(!loggia&&j===galleryLevel&&balcony&&i%2===entrance%2){
          gallery(u,base+.27,sep*.822,1.12,trim,r()<.83)
        }else if(!loggia&&r()<.22)tray(u,v-ht*.5+.03,.361,wd+.12,flowers)
        if(!loggia&&!post&&j===1&&treatment===1&&r()<.7)awning(u,top+.295,wd+.29,1.18,accent,j)
      }else if(door&&!shop){
        cuboid(u,.09,.39,wd+.49,.18,.91,trim)
        cuboid(u+.41,1.23,.168,.141,.17,.125,brass)
        if(hasLantern){
          let x=u+wd*.5+.32
          f.beam(P(x,2.8,.059),P(x,2.8,.6),.059,iron)
          cuboid(x,2.5,.46,.37,.48,.32,0xffc951,lamp)
          cuboid(x,2.79,.46,.49,.13,.44,iron)
          cuboid(x,2.22,.46,.44,.08,.4,iron)
          decor.lamps.push(P(x,2.5,.55))
        }
      }
    }
    if(shop&&close){
      const n=width>13&&r()<.64?2:1
      for(let i=0;i<n;i++)awning((i+.5)*width/n-width*.5,Math.min(3.36,floor-.098),width/n-.47,r(1.81,2.17),accent,j)
      const u=sep*((entrance===0?bays-1:0)-(bays-1)*.5)
      if(type==='market'){
        // Stacked fruit at the open-air greengrocer.
        cuboid(u,.52,.81,2.38,1.04,1.047,0x6e4937,Wood)
        for(let k=0;k<4;k++)cuboid(u,.26*k+.12,1.35,2.44,.207,.132,k%2?0xa16538:0xb67241,Wood)
        for(let k=-4;k<=4;k++)for(let j=0;j<3;j++){
          const [a,b,c]=P(u+k*.242,1+r(-.037,.106),.66+.248*j)
          f.cylinder(a,b,c,.161,.13,.221,k<0?0xe54926:k<3?0xffaf27:0x92ae46,5)
        }
      }else if(type==='inn'){
        for(let k of [-1,1]){
          let c=width*.241*k
          f.cylinder(...P(c,0,1.05),.086,.057,.941,iron,6)
          f.cylinder(...P(c,.911,1.05),.65,.65,.098,ivory,10)
          f.cylinder(...P(c+.17,1.01,1.04),.116,.12,.186,accent,6)
          f.cylinder(...P(c-.17,1.01,1.23),.08,.086,.292,sh,6)
          for(let sign of [-1,1]){
            cuboid(c+sign*.82,.34,1.05,.46,.674,.501,0x9e5936,Wood)
            cuboid(c+sign*.82,.692,1.05,.539,.079,.54,0xc78243)
          }
        }
      }
    }
  }
  if(close&&(face<2||street)){
    const u=(r()<.5?1:-1)*(width*.5-.23)
    f.beam(P(u,.15,.21),P(u,h-.16,.21),.073,shade(sh,.68))
    for(let k=.69;k<h-.36;k+=3.4)cuboid(u,k,.218,.236,.093,.215,0xc3804d)
    if((store||type==='inn')&&street){
      const q=width*.5-1.1
      f.beam(P(q,3.68,0),P(q,3.68,1.61),.061,iron)
      cuboid(q,3,1.02,.18,1.11,1.29,sh)
      cuboid(q,3,1.02,.197,.853,1.09,trim)
      // A painted shop sign hangs perpendicular to the wall. A sun, a
      // citrus branch or a small sailing boat identifies the proprietor.
      const crest=r.int(0,2)
      for(const side of [-1,1]){
        const pos=(b,c)=>P(q+side*.111,3+c,1.02+b)
        if(crest===0){
          for(let j=0;j<12;j++){
            const p=(i,h)=>pos(h*Math.cos(i*TAU/24),h*Math.sin(i*TAU/24))
            f.tri(p(j*2,.195),p(j*2+1,.416),p(j*2+2,.195),accent)
            f.tri(p(j*2,.2),p(j*2+2,.2),pos(0,0),brass)
          }
        }else if(crest===1){
          for(const dir of [-1,1]){
            const k=dir*.173
            f.face(pos(k,-.31),pos(k+.17,-.031),pos(k,.17),pos(k-.17,-.03),brass)
            f.tri(pos(k,.14),pos(k+dir*.26,.31),pos(0,.22),0x237463)
          }
        }else{
          f.face(pos(-.42,-.17),pos(.39,-.17),pos(.26,-.31),pos(-.281,-.31),iron)
          f.tri(pos(-.33,-.107),pos(-.004,-.107),pos(-.004,.354),accent)
          f.tri(pos(.052,-.107),pos(.37,-.107),pos(.052,.24),terracotta)
        }
      }
    }
  }
}
export function facades(g,f,o,d,decor,close){
  const {x,y,s,w,l,h}=o
  const {trim,r,wall,edge}=d
  g.box(x,y+h/2,s,w,h,l,wall,Wall,null,true)
  g.box(x,y+.29,s,w+.18,.58,l+.18,shade(wall,.804))
  g.box(x,y+h-.14,s,w+.52,.3,l+.52,trim)
  if(d.treatment%2===0)g.box(x,y+h-.36,s,w+.33,.14,l+.33,edge)
  for(let j=0;j<4;j++)facade(g,f,r,o,d,j,decor,close&&(j!==2||d.post||d.lane===1))
}

function pantile(g,f,d,o,x,y,s,w,l,rise,along,hip,close){
  const {r,wall,roof,trim}=d
  const m=(a,b,c)=>along?[x+a,y+b,s+c]:[x+c,y+b,s+a]
  const a=(along?w:l)*.5+.51,k=(along?l:w)*.5+.51
  const inset=hip?Math.min(a*.72,k*.56):0
  for(const t of [-1,1]){
    const p=m(t*a,0,-k),q=m(t*a,0,k),u=m(0,rise,k-inset),v=m(0,rise,-k+inset)
    g.face(p,q,u,v,shade(roof,t<0?.945:1),Roof)
    g.beam(p,q,.122,shade(roof,.73))
    const b=m(-a,0,t*k),e=m(a,0,t*k),apex=m(0,rise,t*(k-inset))
    if(hip)g.face(b,e,apex,null,shade(roof,1.04),Roof)
    else{
      const pt=(x,y,z=.022)=>m(x,y,t*(k-.50+z))
      g.tri(pt(-a+.31,-.14),pt(a-.31,-.14),pt(0,rise-.073),tint(wall,trim,.22))
      g.tri(b,e,pt(0,0,.06),trim)
      if(close&&rise>1.47){
        const radius=Math.min(.56,rise*.215)
        for(let i=0;i<12;i++){
          const p=(j,r,z=0)=>pt(Math.sin(j*TAU/12)*r,rise*.39+Math.cos(j*TAU/12)*r,z)
          f.tri(p(i,radius+.14,.06),p(i+1,radius+.14,.06),p(0,0,.06),trim)
          f.tri(p(i,radius,.085),p(i+1,radius,.085),p(0,0,.085),d.sh,13)
        }
      }
    }
    g.beam(b,apex,.154,roof);g.beam(e,apex,.154,roof)
    if(close){
      for(let i=-k;i<k;i+=.39){
        const last=Math.min(k,i+.39)
        let u0=m(t*(a+.108),.009,i+.033),v0=m(t*(a+.108),.009,last-.033)
        f.face(u0,v0,move(v0,0,.122,0),move(u0,0,.122,0),shade(roof,r(.88,1.32)))
      }
      f.beam(m(t*a,-.12,-k),m(t*a,-.12,k),.058,0x784735)
    }
  }
  g.beam(m(0,rise,-k+inset),m(0,rise,k-inset),.212,shade(roof,1.13))
  if(close){
    for(let i=-k+inset+.1;i<k-inset;i+=.696){
      f.beam(m(0,rise+.018,i),m(0,rise+.018,i+.079),.237,shade(roof,r(.92,1.162)))
    }
  }
}
function chimney(g,d,x,y,s,decor){
  const {r,roof,wall,trim}=d
  const width=r(.82,1.42),len=r(.71,1.22)
  const c=r.pick([trim,shade(roof,.91),wall,0xe09d70])
  g.box(x,y-1.39,s,width,2.81,len,c,r()<.67?Wall:Stone)
  g.box(x,y-.19,s,width+.14,.237,len+.14,shade(c,.85))
  g.box(x,y+.061,s,width+.27,.27,len+.31,r.pick([roof,trim]))
  if(r()<.44){
    for(let i of [-1,1])g.cylinder(x+i*width*.265,y,s,.214,.196,.724,terracotta,6)
  }else{
    g.box(x,y+.43,s,width-.087,.52,len-.19,0x593937)
    g.box(x,y+.72,s,width+.207,.18,len+.23,roof)
  }
  if(r()<.24)decor.smoke.push([x,y+.86,s])
}
export function roofline(g,f,o,d,rise,decor,close){
  const {w,l,x,s}=o
  const {r,wall,roofKind,trim,roof,accent}=d
  const y=o.y+o.h
  const along=d.post||w<l-2||r()<.5
  if(roofKind==='flat'){
    g.box(x,y+.024,s,w+.44,.287,l+.44,shade(trim,.98))
    for(let j of [-1,1]){
      g.box(x+j*w*.5,y+.44,s,.36,.62,l,trim)
      g.box(x,y+.44,s+j*l*.5,w,.62,.36,trim)
    }
    const a=x-w*.217,b=s+l*r(-.237,.14)
    if(r()<.849){
      let ht=r(2.11,3.59),wd=w*r(.276,.461),len=l*r(.29,.47)
      g.box(a,y+ht*.5,b,wd,ht,len,wall,Wall)
      g.box(a,y+ht,b,wd+.41,.28,len+.46,trim)
      f.box(a+wd/2,y+1.08,b,.12,2.12,1.11,d.sh,13)
      if(r()<.34)g.cylinder(a,y+ht,b,Math.min(wd,len)*.5,.74,1.52,accent,9)
    }
    const ix=x+w*.243,iz=s-l*.183
    if(r()<.68){
      for(const i of [-1,1])for(const j of [-1,1])f.box(ix+i*w*.166,y+1.56,iz+j*l*.17,.17,2.98,.17,0x8e6033)
      g.box(ix,y+3.021,iz,w*.418,.14,l*.42,accent,Stripe)
      f.box(ix,y+.59,iz,w*.19,.85,l*.09,trim)
      if(close)decor.people.push({at:[ix,y+.17,iz+1.35],key:r(),action:'browse'})
    }else{
      let rad=Math.min(w,l)*.157
      f.cylinder(ix,y+.16,iz,.087,.092,2.71,ivory,6)
      f.cylinder(ix,y+2.6,iz,rad,.185,.71,accent,8)
      f.cylinder(ix,y+.71,iz,.87,.96,.139,ivory,8)
    }
    return
  }
  if(roofKind==='twin'){
    if(along)for(let j of [-1,1])pantile(g,f,d,o,x+j*w*.25,y,s,w*.5,l,rise*.76,along,false,close)
    else for(let j of [-1,1])pantile(g,f,d,o,x,y,s+j*l*.25,w,l*.5,rise*.76,along,false,close)
  }else{
    pantile(g,f,d,o,x,y,s,w,l,rise,along,roofKind==='hip'||roofKind==='lantern',close)
  }
  if(roofKind==='dormer'){
    const count=r.int(1,3)
    for(let j=0;j<count;j++){
      const k=(j-(count-1)/2)*3.09,dx=along?x+w*.273:x+k,dz=along?s+k:s-l*.28
      g.box(dx,y+rise*.41,dz,2.48,rise*.87,2.51,trim,Wall)
      f.box(dx+(along?1.25:0),y+rise*.621,dz-(along?0:1.26),along?.12:1.44,1.083,along?1.44:.12,d.sh,13)
      pantile(g,f,d,o,dx,y+rise*.85,dz,2.55,2.55,.791,!along,false,false)
    }
  }
  if(roofKind==='lantern'){
    const sy=y+rise-.02
    g.cylinder(x,sy-1.271,s,1.76,1.821,2.26,trim,8)
    g.cylinder(x,sy+.94,s,1.8,1.81,.58,0x374b4b,8)
    g.cylinder(x,sy+1.54,s,2.28,.17,1.76,roof,8)
    g.cylinder(x,sy+3.29,s,.21,.054,1.52,brass,5)
    decor.flags.push([x,sy+4.58,s])
  }
  const chimneys=d.post?2:r.pick([0,1,1,1,2])
  for(let j=0;j<chimneys;j++){
    const offset=(j===1?1:-1)*(r(.19,.38)),u=r(-.148,.114)
    chimney(g,d,x+(along?u:offset)*w,y+rise+r(.18,1.08),s+(along?offset:u)*l,decor)
  }
}
