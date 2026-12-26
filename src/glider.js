import * as T from 'three'
import {Ink,point,move,Paper} from './draw.js'
import {TAU} from './flight.js'
const white=0xfffdf1,scarlet=0xe53722,navy=0x214661
// Identify the ink on the paper separately from architectural pigments.
// It retains contrast when the harbor slips into blue hour.
function printed(g,mat){
  for(let i=6;i<g.data.length;i+=9)if(!g.data[i])g.data[i]=20
  return g.mesh(mat)
}
export function glider(mat){
  const body=new T.Group(),wings=[],core=new Ink()
  const nose=[0,.06,3.51],keel=[0,-.59,-1.61]
  for(const j of [-1,1]){
    const g=new Ink(),root=[.35*j,.13,-1.49],tip=[2.94*j,.295,-1.98],fold=[.76*j,.172,-1.571]
    const pos=(x,t,h=0)=>move(point(point(root,tip,x),nose,t),0,h,0)
    g.tri(nose,root,fold,0xc8b998,Paper)
    // Long, gently contrasting facets carry two mountain folds and a valley.
    const ridge=pos(.621,0,.036)
    g.tri(nose,fold,ridge,j<0?0xfff9e9:0xfff7de,Paper)
    g.tri(nose,ridge,tip,j<0?0xf5e8ca:0xf8efcf,Paper)
    g.tri(pos(.6,0,.044),ridge,move(nose,0,.025,0),0xe7d8b8,Paper)
    g.face(pos(.165,.006,.044),pos(.977,.006,.042),pos(.977,.015,.042),pos(.165,.015,.044),0xfaf5da)
    for(let i=0;i<12;i++){
      const f=i*.031+.227
      g.face(pos(f,.029,.044),pos(f+.018,.029,.044),pos(f+.018,.034,.044),pos(f,.034,.044),0xae9575)
    }
    g.tri(pos(.16,0,.007),pos(.192,0,.007),move(nose,0,.007,0),0xf4dfb5,Paper)
    g.tri(pos(.008,0,.009),pos(.038,0,.009),move(nose,0,.009,0),0xfffffa,Paper)
    for(const [u,v,col] of [[.696,.708,navy],[.734,.764,scarlet],[.801,.932,scarlet],[.936,.948,0xf8ab52]]){
      g.face(pos(u,0,.049),pos(v,0,.049),pos(v,.976,.008),pos(u,.976,.008),col)
    }
    // Raised paper tips and folded leading edge.
    const flap=move(tip,.117*j,.218,.013)
    g.tri(tip,flap,pos(1,.44,.009),scarlet,Paper)
    g.tri(root,nose,keel,j>0?0xa59782:0xf5d5a0,Paper)
    const lip=point(root,keel,.218)
    g.tri(nose,lip,move(root,j*.006,0,0),j>0?0xd6c4ab:0xffedb8,Paper)
    g.face(root,fold,move(fold,0,-.043,0),move(root,0,-.04,0),0xc7aa80)
    g.face(fold,ridge,move(ridge,0,-.051,0),move(fold,0,-.043,0),0xd6b884)
    g.face(ridge,tip,move(tip,0,-.041,0),move(ridge,0,-.051,0),0xd7ac72)
    g.beam(root,keel,.0126,0xfadde0)
    g.beam(move(root,0,.026,0),move(fold,0,.029,0),.018,0xe4c389)
    g.tri(root,keel,move(root,j*.12,-.073,.006),0xefdaaa)
    g.tri(tip,move(tip,0,-.048,.014),move(nose,0,-.03,0),0xb5936b)

    // The little courier seal is printed on the left wing.
    if(j===-1){
      function seal(x,y,z=.059){return pos(.427+x*.568,.239+y*.246,z)}
      for(let i=0;i<32;i++){
        const t=i/32*TAU,t2=t+.192
        const at=(a,r,z)=>seal(Math.cos(a)*r,Math.sin(a)*r,z)
        g.face(at(t,.265),at(t2,.265),at(t2,.293),at(t,.293),0xc03e29)
      }
      g.tri(seal(0,.21),seal(.193,-.13),seal(0,-.035),0x1a4863)
      g.tri(seal(0,.21),seal(-.195,-.13),seal(-.03,-.05),scarlet)
      for(let i=0;i<3;i++){
        let t=-.045+.062*i
        g.face(seal(-.319,t),seal(-.548+i*.047,t+.017),seal(-.55+i*.047,t+.049),seal(-.319,t+.033),0xb75136)
      }
    }
    const mesh=printed(g,mat)
    body.add(mesh);wings.push(mesh)
    core.tri([0,-.45,1.11],keel,[.06*j,-.35,-1.47],0xbca488)
    core.tri(nose,keel,[.026*j,-.48,-1.59],0xf0ce95,Paper)
  }
  body.add(printed(core,mat))
  return {body,wings}
}
export function parcel(mat){
  const g=new Ink()
  g.box(0,0,0,.95,.66,.76,0xb27742,Paper)
  g.box(0,.211,0,.966,.043,.788,0x6b3525)
  g.box(0,-.28,0,.962,.061,.777,0x9b562a)
  g.box(0,.298,0,.98,.14,.81,0xefac51,Paper)
  g.box(0,0,0,.126,.766,.847,scarlet)
  g.box(0,0,0,1.012,.76,.105,scarlet)
  g.box(.22,.38,.158,.23,.021,.136,white)
  g.box(0,.013,-.389,.944,.063,.018,0xefa252)
  g.box(-.488,.036,.183,.032,.221,.244,0xfff0d5)
  g.box(-.508,.081,.243,.016,.081,.074,0xd43618)
  g.box(-.508,.043,.127,.016,.025,.087,0x84583b)
  g.box(-.509,-.011,.169,.016,.022,.168,0x956042)
  g.box(.234,.111,-.394,.237,.155,.018,0xfff3c8)
  g.box(.303,.119,-.413,.068,.091,.012,0xc03726)
  for(let j of [-1,1]){
    g.beam([0,.39,0],[j*.135,.5,.027],.032,scarlet)
    g.beam([j*.135,.5,.027],[j*.204,.42,-.055],.032,scarlet)
    g.beam([j*.204,.42,-.055],[0,.39,0],.032,scarlet)
  }
  return printed(g,mat)
}
