import * as T from 'three'
import {TAU,random,clamp,lerp} from './flight.js'

// Coordinates in this builder use the same north-positive system as the simulator.
// A single vertex stream keeps the many small painted details inexpensive.
export const Solid=0,Wall=1,Roof=2,Stone=3,Leaves=4,Window=5,Wood=6,Cliff=7,Stripe=8,Paper=9,Mat=10,Canvas=11,Rock=12,Headland=22
const rgbCache=new Map()
export function rgb(c){
  if(Array.isArray(c))return c
  if(!rgbCache.has(c)){
    let n=typeof c==='string'?parseInt(c.replace('#',''),16):c
    rgbCache.set(c,[(n>>16)/255,(n>>8&255)/255,(n&255)/255])
  }
  return rgbCache.get(c)
}
export const shade=(c,k)=>rgb(c).map(x=>Math.min(x*k,1))
export const tint=(a,b,t)=>rgb(a).map((v,i)=>lerp(v,rgb(b)[i],t))
export const point=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t))
export const move=([x,y,s],dx,dy,ds)=>[x+dx,y+dy,s+ds]
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
export class Ink {
  constructor(){
    this.data=[];this.indices=[]
  }
  vertex(v,col,m,u,vv){
    this.data.push(v[0],v[1],-v[2],col[0],col[1],col[2],m,u,vv)
  }
  face(a,b,c,d,col,m=0,w=1,h=1){
    const i=this.data.length/9,color=rgb(col)
    if(m===Roof || m===Stone||m===Stripe){w=dist(a,b);h=dist(b,c)}
    this.vertex(a,color,m,0,0);this.vertex(b,color,m,w,0);this.vertex(c,color,m,w,h)
    this.indices.push(i,i+1,i+2)
    if(d){this.vertex(d,color,m,0,h);this.indices.push(i,i+2,i+3)}
  }
  tri(a,b,c,col,m=0){
    this.face(a,b,c,null,col,m)
  }
  box(x,y,s,w,h,l,col,m=0,top=null,noBottom=false){
    const x0=x-w*.5,x1=x+w*.5,s0=s-l*.5,s1=s+l*.5,y0=y-h*.5,y1=y+h*.5
    const a=[x0,y0,s0],b=[x1,y0,s0],c=[x1,y0,s1],d=[x0,y0,s1]
    const e=[x0,y1,s0],f=[x1,y1,s0],g=[x1,y1,s1],j=[x0,y1,s1]
    this.face(a,b,f,e,col,m);this.face(b,c,g,f,col,m);this.face(c,d,j,g,col,m);this.face(d,a,e,j,col,m)
    this.face(e,f,g,j,top||col,m===Stone||m===Wall?0:m)
    if(!noBottom)this.face(a,d,c,b,col)
  }
  slab(x,y,s,w,l,col,m=0){
    this.face([x-w/2,y,s-l/2],[x+w/2,y,s-l/2],[x+w/2,y,s+l/2],[x-w/2,y,s+l/2],col,m)
  }
  cylinder(x,y,s,r1,r2,h,col,n=10,m=0,offset=0,top=true){
    for(let i=0;i<n;i++){
      let a=offset+TAU*i/n,b=a+TAU/n
      let p=[x+Math.cos(a)*r1,y,s+Math.sin(a)*r1],q=[x+Math.cos(b)*r1,y,s+Math.sin(b)*r1]
      let u=[x+Math.cos(a)*r2,y+h,s+Math.sin(a)*r2],v=[x+Math.cos(b)*r2,y+h,s+Math.sin(b)*r2]
      this.face(p,q,v,u,col,m)
      if(top&&r2>0)this.tri(u,v,[x,y+h,s],col)
    }
  }
  beam(a,b,r,col,m=0){
    let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],d=Math.hypot(dx,dy,dz)||1
    dx/=d;dy/=d;dz/=d
    const k=Math.hypot(dx,dz)||1
    const nx=dx||dz?-dz/k:1,nz=dx/k
    const vx=-dy*nz, vy=dx*nz-dz*nx, vz=dy*nx
    const p=(o,t,u)=>move(o,r*(nx*t+vx*u),r*vy*u,r*(nz*t+vz*u))
    let a0=p(a,-1,-1),b0=p(b,-1,-1)
    for(const [i,j] of [[1,-1],[1,1],[-1,1],[-1,-1]]){
      const a1=p(a,i,j),b1=p(b,i,j)
      this.face(a0,b0,b1,a1,col,m)
      a0=a1;b0=b1
    }
  }
  mesh(material){
    const g=new T.BufferGeometry(),buff=new T.InterleavedBuffer(new Float32Array(this.data),9)
    g.setAttribute('position',new T.InterleavedBufferAttribute(buff,3,0))
    g.setAttribute('ink',new T.InterleavedBufferAttribute(buff,3,3))
    g.setAttribute('kind',new T.InterleavedBufferAttribute(buff,1,6))
    g.setAttribute('uv',new T.InterleavedBufferAttribute(buff,2,7))
    g.setIndex(this.indices)
    g.computeBoundingSphere()
    const mesh=new T.Mesh(g,material)
    this.data=[];this.indices=[]
    return mesh
  }
}

// Four tileable fields: broad blooms, paper grain, streaks, and fine speckle.
export function paintTexture(size=512){
  const r=random(7901), bytes=new Uint8Array(size*size*4)
  const layers=[4,8,16,32,64,128,256,512].map(n=>{
    let grid=Float32Array.from({length:n*n},()=>r())
    return (x,y)=>{
      x=x*n/size;y=y*n/size
      const ix=x|0,iy=y|0, x0=ix&(n-1),x1=(ix+1)&(n-1), y0=(iy&(n-1))*n,y1=((iy+1)&(n-1))*n
      let tx=x-ix,ty=y-iy;tx=tx*tx*(3-2*tx);ty=ty*ty*(3-2*ty)
      return lerp(lerp(grid[y0+x0],grid[y0+x1],tx),lerp(grid[y1+x0],grid[y1+x1],tx),ty)
    }
  })
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const id=(i+j*size)*4
    let a=0,b=0,c=0
    for(let k=0;k<8;k++){
      let q=layers[k](i,j)-.5
      a+=q*[.43,.24,.15,.09,.06,.04,.03,.025][k]
      if(k>=4)b+=q*[.14,.24,.34,.46][k-4]
      if(k<6)c+=(layers[k](i,8*j)-.5)*[.17,.21,.19,.18,.17,.16][k]
    }
    bytes[id]=255*clamp(.5+a*1.57)
    bytes[id+1]=255*clamp(.5+b)
    bytes[id+2]=255*clamp(.5+c*1.55)
    bytes[id+3]=255*r()
  }
  const tex=new T.DataTexture(bytes,size,size,T.RGBAFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipMapLinearFilter;tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}
