import {clock} from './run.js'
import {clamp,lerp,ease,random,distance,PI,TAU} from './flight.js'
import {vec} from './view.js'
import {sunPath} from './paint.js'

const ink='#143958',blue='#18569a',navy='#0d3353',red='#df452c',brick='#ac3327',milk='#fff8e5',gold='#ffb92e',water='#268a93',pale='#f5e9c9'
const shapes={
  sound:'M3 9H7L12 5V19L7 15H3Z M16 8.5Q19.5 12 16 15.5 M18.8 5.3Q25 12 18.8 18.7',
  muted:'M3 9H7L12 5V19L7 15H3Z M16 9L22 15 M16 15L22 9',
  full:'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
  shrink:'M4 9H9V4M15 4V9H20M20 15H15V20M9 20V15H4',
  keys:'M2 7Q2 5 4 5H20Q22 5 22 7V17Q22 19 20 19H4Q2 19 2 17Z M5 9H5.25M8.5 9H8.75M12 9H12.25M15.5 9H15.75M19 9H19.25M5 12H5.25M8.5 12H8.75M12 12H12.25M15.5 12H15.75M19 12H19.25M8 15H16',
  book:'M2 5L8.4 3L15.6 5.4L22 3V19L15.6 21L8.4 18.6L2 21Z M8.4 3V18.6M15.6 5.4V20.9',
  pin:'M12 22C10 19 4.5 14 4.5 9A7.5 7.5 0 1 1 19.5 9C19.5 14 14 19 12 22ZM15 9A3 3 0 1 1 9 9A3 3 0 1 1 15 9',
  pack:'M3 7L12 2L21 7V17L12 22L3 17Z M3 7L12 12L21 7M12 12V22M7.4 4.5L16.4 9.5V13.6',
  stop:'M8 5V19M16 5V19',
  close:'M5 5L19 19M5 19L19 5',
  up:'M4 12L12 4L20 12M12 4V21',
  down:'M4 12L12 20L20 12M12 20V3',
  left:'M12 4L4 12L12 20M4 12H21',
  right:'M12 4L20 12L12 20M20 12H3',
  next:'M9 5L16 12L9 19',
  back:'M15 5L8 12L15 19',
  wind:'M2 9H13.5C18.5 9 18 2 14.5 2Q12 2 11.5 4 M4 12H19C23 12 23 6 19 6 M2 15H13.5C18.5 15 18.5 22 14.5 22Q12 22 11.5 20',
  height:'M1 19L8 8L11 12L16 4L23 19Z M13.2 9L16.2 10.4L18.3 8.7',
  timer:'M20.5 13.5A8.5 8.5 0 1 1 3.5 13.5A8.5 8.5 0 1 1 20.5 13.5 M12 5V2 M9 2H15M12 13.5L15.3 9.5M18.4 7.5L20 6',
  check:'M4 12L10 18L21 6',
  sun:'M17 12A5 5 0 1 1 7 12A5 5 0 1 1 17 12M12 1V4M12 20V23M1 12H4M20 12H23M4.15 4.15L6.3 6.3M17.7 17.7L19.85 19.85M4.15 19.85L6.3 17.7M17.7 6.3L19.85 4.15',
  moon:'M18 19A9.5 9.5 0 1 1 10 2A10.2 10.2 0 0 0 18 19Z M18 3V9M15 6H21',
  undo:'M3 4V10H9M3 10A9 9 0 1 1 5 18',
  shuffle:'M3 6H5C12 6 12 18 18 18H22M3 18H5Q7 18 9 15M15 8Q16 6 19 6H22M19 3L22 6L19 9M19 15L22 18L19 21',
  lift:'M5 16L12 9L19 16M5 10L12 3L19 10M2 20Q6 18 10 20T22 20',
  arch:'M2 18L3 8L8 4L15 5L20 8L22 18H17C17 6 7 7 7 18ZM3 21Q7 19 11 21T21 21',
  speed:'M2 17A10 10 0 1 1 22 17 M12 17L18 9M5 13L7 14M10 8L11 10'
}
const paths=Object.fromEntries(Object.entries(shapes).map(([name,path])=>[name,new Path2D(path)]))
const skyGuide={
  break:['Clouds to sunshine','#bce1df','#8fcdc9'],
  lemon:['Morning sun','#99cfda','#ffe0aa'],
  sirocco:['Warm morning','#ffd498','#93dcd5'],
  marine:['Sun to late afternoon','#a0cadf','#ffcfab'],
  alba:['Moonlight to sunrise','#7973b1','#ffcd87'],
  daybreak:['Dawn to daylight','#e9aaa7','#a0d8dc'],
  copper:['Golden hour to dusk','#ffd896','#ca8f9c'],
  vespers:['Sunset to moonlight','#fdc698','#7777ab']
}
const planePath=new Path2D('M1 8 L24 2 L12.8 22 L9.2 14.2 L18.4 6 L7.1 12.6 Z M8.2 15.4 L9.8 18.5 L7 20 Z')
export class UI{
  constructor(canvas){
    this.el=canvas;this.ctx=canvas.getContext('2d')
    this.pointer=[-99,-99];this.buttons=[]
    this.hover=null
    this.resize()
  }
  resize(){
    const dpr=Math.min(devicePixelRatio,2)
    this.el.width=Math.round(innerWidth*dpr);this.el.height=Math.round(innerHeight*dpr)
    this.unit=clamp(Math.min(innerHeight/840,innerWidth/1344),.27,1.58)
    this.scale=this.unit*dpr
    this.W=innerWidth/this.unit;this.H=innerHeight/this.unit
    this.X=this.W/2;this.Y=this.H/2
  }
  start(){
    const g=this.ctx;g.setTransform(this.scale,0,0,this.scale,0,0)
    g.clearRect(0,0,this.W,this.H);g.lineCap='round';g.lineJoin='round'
    this.buttons=[]
  }
  end(){
    this.hover=this.hit(...this.pointer)
    this.el.style.cursor=this.hover?'pointer':'default'
  }
  hit(x,y){
    for(const [id,l,t,w,h] of this.buttons)if(x>=l&&x<=l+w&&y>=t&&y<=t+h)return id
    return null
  }
  button(id,x,y,w,h){
    this.buttons.unshift([id,x-w/2,y-h/2,w,h])
    return this.hover===id
  }
  shadow(a=.28,blur=6,y=3){
    let g=this.ctx
    g.shadowColor='rgba(10,34,58,'+a+')';g.shadowBlur=blur*this.scale
    g.shadowOffsetY=y*this.scale
  }
  rect(x,y,w,h,r,c,line=0){
    const g=this.ctx;g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,r)
    if(line){g.strokeStyle=c;g.lineWidth=line;g.stroke()}else{g.fillStyle=c;g.fill()}
  }
  circle(x,y,r,c,line=0){
    const g=this.ctx;g.beginPath();g.arc(x,y,r,0,TAU)
    if(line){g.strokeStyle=c;g.lineWidth=line;g.stroke()}else{g.fillStyle=c;g.fill()}
  }
  path(p,c,line=0){
    const g=this.ctx,k=typeof p==='string'?new Path2D(p):p
    if(line){g.strokeStyle=c;g.lineWidth=line;g.stroke(k)}else{g.fillStyle=c;g.fill(k)}
  }
  icon(kind,x,y,d,c=ink,w=2){
    const g=this.ctx;g.save();g.translate(x,y);g.scale(d/24,d/24);g.translate(-12,-12)
    this.path(kind==='plane'?planePath:paths[kind],c,kind==='plane'?0:w);g.restore()
  }
  text(str,x,y,size,c=ink,weight=700,align='center',font='Sans',tracking=0,stroke=0){
    const g=this.ctx;g.save()
    g.font=weight+' '+size+'px '+font+', sans-serif'
    g.textAlign=align;g.textBaseline='middle'
    if(tracking)g.letterSpacing=tracking+'px'
    if(stroke){g.lineWidth=stroke;g.strokeStyle=c;g.strokeText(str,x,y)}
    else{g.fillStyle=c;g.fillText(str,x,y)}
    g.restore()
  }
  key(name,x,y,w=42,h=36,fg=navy,bg=milk){
    this.rect(x,y+2,w,h,7,'#b8b7a6')
    this.rect(x,y,w,h,7,bg)
    if(name in shapes)this.icon(name,x,y,h*.55,fg,2.7)
    else this.text(name,x,y+.6,h*.48,fg,860,'center','Sans',name.length>1?.83:0)
  }
  circleButton(id,kind,x,y,size=49){
    let g=this.ctx,hover=this.button(id,x,y,size+7,size+7)
    g.save();this.shadow(.21,7,3);this.circle(x,y,size/2,hover?ink:milk);g.restore()
    this.icon(kind,x,y,size*.483,hover?milk:ink,kind==='stop'?4:2.2)
  }
  logo(x,y,size=1){
    const g=this.ctx
    g.save();g.translate(x,y);g.scale(size,size)
    g.rotate(-.047)
    const word=(c,sw=0,dy=0)=>this.text('Cloudbreak',-6,-5+dy,148,c,400,'center','Script',0,sw)
    g.save();this.shadow(.16,8,5);word(milk,12);g.restore()
    word(milk,11);word('#b0d1cd',2,4);word(navy)
    g.rotate(.047)
    this.text('COURIER',6,101,42,milk,1000,'center','Sans',12,6)
    this.text('COURIER',6,101,42,navy,1000,'center','Sans',12)
    for(const j of [-1,1]){
      g.save();g.scale(j,1)
      for(let i=0;i<3;i++){
        let y=85+i*11.5,l=236-i*21
        const path='M 157 '+y+' L '+l+' '+y+' Q '+(l-4)+' '+(y+6)+' '+(l-13)+' '+(y+7)+' H 157 Z'
        this.path(path,milk,4);this.path(path,red)
      }
      g.restore()
    }
    g.restore()
  }
  primary(id,label,x,y,key='SPACE',w=282){
    const h=72,g=this.ctx,hover=this.button(id,x,y,w,h+9)
    g.save();g.translate(x,y+(hover?-3:0))
    this.shadow(.32,13,6);this.rect(0,1.5,w+6,h+10,44,milk);this.shadow(0)
    this.rect(0,3,w,h+1,44,brick)
    this.rect(0,-1,w,h,44,hover?'#f4552f':red)
    const space=key.length>3
    const center=space?23:key?8:0
    if(key)this.key(key,-w*.5+(space?66:key==='ESC'?53:47),-2,space?85:key==='ESC'?59:38,33,red,milk)
    this.text(label,center+(key?10:-7),0,25,milk,900,'center','Sans',1.1)
    this.icon('next',w/2-31,-1,21,milk,3.14)
    g.restore()
  }
  sideButton(id,kind,label,x,y){
    const g=this.ctx,w=label==='Routes'?146:169
    let hover=this.button(id,x,y,w,56)
    g.save();this.shadow(.28,10,4)
    this.rect(x,y,w,52,26,hover?navy:milk);g.restore()
    this.icon(kind,x-w*.5+32,y,27,hover?milk:navy,2.04)
    this.text(label,x+18,y+.4,20,hover?milk:navy,820)
  }
  menu(w,prefs,t){
    const {W,H,X,ctx:g}=this
    const size=Math.min(.98,W/1364)
    this.logo(X,H*.181,size)
    this.circleButton('sound',prefs.on?'sound':'muted',W-111,54)
    this.circleButton('fullscreen',document.fullscreenElement?'shrink':'full',W-51,54)
    this.primary('launch','LAUNCH',X,H-111+Math.cos(t*1.88)*2.5)
    this.sideButton('routes','book','Routes',111,H-61)
    this.sideButton('controls','keys','Controls',W-123,H-61)
    g.save()
    this.shadow(.91,4,1.5)
    this.text(w.name+'   ·   '+w.stops.length+(w.stops.length===1?' delivery':' deliveries'),X,H-40,20,'rgba(11,51,66,.32)',780,'center','Sans',0,3)
    this.text(w.name+'   ·   '+w.stops.length+(w.stops.length===1?' delivery':' deliveries'),X,H-40,20,milk,780)
    g.restore()
  }
  banner(label,x,y,w,c=navy,fg=milk,h=42){
    let g=this.ctx
    g.save();this.shadow(.16,5,2)
    this.rect(x,y,w,h,20,c)
    g.restore()
    this.text(label,x,y,18,fg,790)
  }
  compass(view,run,t){
    const {p,w,goal}=run
    if(!goal||run.thrown||run.notice||run.impact?.age<1.16||p.t<1.63)return
    const d=distance(p,goal),a=ease(1.63,2.8,p.t)*ease(54,95,d)
    if(!a)return
    let g=this.ctx
    const camera=view.camera
    const target=vec(goal.x,goal.y+3.5,goal.s)
    const projected=target.clone().project(camera)
    const behind=target.clone().applyMatrix4(camera.matrixWorldInverse).z>0
    const W=this.W,H=this.H
    let x=this.X+projected.x*this.X,y=this.Y-projected.y*this.Y-61+Math.sin(t*3)*3
    if(behind){x=x<this.X?W+1:-1;y=this.Y}
    const xx=clamp(x,78,W-78)
    // Leave room for the distance above an arrow at the edge of the
    // display, including the split comparison next to the course name.
    const left=ease(472,333,xx),right=ease(W-302,W-236,xx)
    const moment=run.split?ease(2.69,2.13,run.time-run.split.at):0
    const yy=clamp(y,101+left*(45+moment*41)+right*33,H-154)
    if(y>H-154&&!behind&&d<95)return
    let out=x!==xx||behind||yy!==y
    g.save();g.translate(xx,yy);g.globalAlpha=a
    this.shadow(.31,5,2)
    this.circle(0,0,21,milk)
    this.shadow(0)
    this.circle(0,0,18,blue)
    this.icon('pack',0,0,23,milk,2.1)
    if(!out){
      this.path('M -6 18 L 0 27 L 6 18 Z',milk)
    }else{
      g.save();g.rotate(Math.atan2(y-yy,x-xx))
      this.path('M25 -8L37 0L25 8L27 0Z',milk,3)
      this.path('M25 -8L37 0L25 8L27 0Z',blue)
      g.restore()
    }
    this.text(Math.round(d)+' m',0,-35,16,navy,820,'center','Sans',0,4)
    this.text(Math.round(d)+' m',0,-35,16,milk,820)
    g.restore()
  }
  meter(x,y,v,units,kind,accent=milk){
    let g=this.ctx
    this.icon(kind,x+9,y-1,23,accent,2.3)
    this.text(v,x+30,y-.8,23,accent,820,'left')
    g.font='820 23px Sans'
    this.text(units,x+35+g.measureText(v).width,y+1,14,accent,610,'left')
  }
  hud(view,run,prefs,t,record){
    const {p,w}=run,{ctx:g,X,Y,H,W}=this
    if(run.done){
      if(run.impact.age>.67)this.receipt(run,record)
      else if(run.impact.age>.23)this.banner(run.points.at(-1).offset<3.22?'Right on target!':'Delivered!',X,H-91,190,milk,ink,45)
      return
    }
    this.compass(view,run,t)
    const width=171+Math.min(222,w.name.length*11.4)
    g.save();this.shadow(.15,8,2)
    this.rect(28+width/2,56,width,64,18,milk)
    this.shadow(0)
    this.icon('pack',58,56,29,red,2.22)
    this.text(run.hits+' / '+w.stops.length,106,56,21,ink,890)
    this.rect(150,56,1.5,32,1,'#d4ccb3')
    this.text(w.name,165,44,17,ink,840,'left')
    this.text(clock(run.clock,true),165,68,16,'#41667b',690,'left','Sans',.62)
    g.restore()
    if(run.split&&!run.thrown&&!run.notice&&run.time-run.split.at<2.36){
      const {at,gap}=run.split,k=run.time-at
      const alpha=ease(0,.116,k)*ease(2.36,2.08,k)
      const label=Math.abs(gap)<.005?'Even with best':Math.abs(gap).toFixed(2)+' s '+(gap<0?'ahead':'behind')
      g.save();g.globalAlpha=alpha
      this.rect(109,110-(1-alpha)*10,159,33,17,gap<=0?'#087e76':navy)
      this.text(label,109,110-(1-alpha)*10,16,milk,800)
      g.restore()
    }
    this.circleButton('pause','stop',W-54,54,48)
    const wind=Math.hypot(p.wx,p.ws)
    g.save()
    this.shadow(.16,6,2)
    this.rect(W-172,54,154,47,26,milk)
    this.shadow(0)
    this.icon('wind',W-223,54,24,water)
    this.text(wind.toFixed(1)+' m/s',W-168,54.3,17,ink,800)
    g.save();g.translate(W-118,54);g.rotate(Math.atan2(p.wx,p.ws)-p.yaw);this.icon('up',0,0,19,ink,2.79);g.restore()
    g.restore()
    const lift=run.inLift&&!run.notice
    const speed=run.strike?p.speed*Math.exp(-7.53*(run.time-run.strike.at)):p.speed
    const height=run.strike?view.plane.position.y:p.y
    g.save();this.shadow(.19,6,2)
    this.rect(161,H-52,267,49,25,'rgba(12,44,68,.83)')
    this.shadow(0)
    this.meter(48,H-51,Math.round(speed*3.6),'km/h','speed',p.flutter>.21?'#ffd060':milk)
    this.rect(176,H-51,1.44,23,1,'rgba(248,239,218,.4)')
    this.meter(195,H-51,Math.max(0,Math.round(height)),'m',lift?'lift':'height',lift?'#ffdc67':milk)
    g.restore()
    let retry=this.button('retry',W-100,H-52,145,51)
    g.save();this.shadow(.19,6,2)
    this.rect(W-100,H-52,145,49,25,retry?red:'rgba(12,44,68,.83)')
    this.shadow(0)
    this.key('R',W-145,H-53,31,29);this.text('Restart',W-85,H-51,17,milk,780)
    g.restore()
    if(run.notice){
      const [title,tip]=run.notice
      const arrival=ease(1.85,1.67,run.retryIn)
      const middle=H*.261-15*(1-arrival)
      g.save();g.globalAlpha=.74+.26*arrival
      this.shadow(.24,14,5)
      this.rect(X,middle,477,142,21,milk)
      this.shadow(0)
      this.text(title,X,middle-34,31,red,840)
      this.text(tip,X,middle+3,21,ink,690)
      const y=middle+40
      this.icon('undo',X-186,y,16,water,2.67)
      this.text('Retry in '+Math.max(0,run.retryIn).toFixed(1)+' s',X-111,y,17,water,740)
      const now=this.button('rewind',X+72,y,205,39)
      this.key('SPACE',X+24,y-1,80,28,milk,now?red:ink)
      this.text('Try now',X+118,y,17,now?red:ink,760)
      g.restore()
    }else if(run.lock&&!run.thrown){
      g.save()
      this.shadow(.36,15,4)
      const y=H-112+Math.sin(t*8)*1.1
      const hover=this.button('drop',X,y,233,60)
      this.rect(X,y,233,60,31,hover?'#ffdb5a':'#ffbf32')
      this.shadow(0);this.rect(X,y,229,56,29,milk,3)
      this.key('SPACE',X-50,y-1,84,32)
      this.text('DROP',X+43,y+1,23,navy,960,'center','Sans',1.1)
      g.restore()
    }else if(run.impact?.hit&&run.impact.age<2.1){
      this.banner(run.impact.age<.25?'Delivered!':run.hits+' of '+w.stops.length+' delivered',X,H-96,194,milk,navy,49)
    }else if(p.flutter>.35){
      this.banner('Stalling · Ease the climb',X,H-95,264,red,milk,43)
    }else if(!run.thrown&&run.cue?.under&&distance(p,run.goal)<106){
      this.banner('Climb above the balcony',X,H-95,273,navy,milk)
    }else if(run.inLift){
      const label='Lift   +'+Math.max(0,p.lift).toFixed(1)+' m/s'
      this.banner(label,X,H-82,178,'#ffce52',ink)
    }else if(!run.thrown&&run.cue?.blocked&&distance(p,run.goal)<84){
      this.banner('Clear the roof',X,H-83,166,navy,milk)
    }else if(p.t<5.87&&w.first){
      this.basics(ease(5.87,5.16,p.t),prefs)
    }
  }
  basics(alpha,prefs){
    let g=this.ctx
    g.save()
    g.translate(this.X,this.H-52);g.globalAlpha=alpha
    this.rect(0,0,618,53,28,'rgba(12,44,68,.83)')
    this.key('left',-269,-1,32,29);this.key('right',-231,-1,32,29)
    this.text('Steer',-181,0,17,milk,750)
    this.key(prefs.invert?'down':'up',-106,-1,31,29);this.text('Dive',-57,0,17,milk,750)
    this.key(prefs.invert?'up':'down',13,-1,31,29);this.text('Climb',67,0,17,milk,750)
    this.key('SPACE',168,-1,77,29);this.text('Drop',244,0,17,milk,750)
    g.restore()
  }
  paper(x,y,w,h){
    const g=this.ctx
    g.save()
    this.shadow(.37,32,13)
    this.rect(x,y,w,h,23,milk)
    this.shadow(0)
    g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,23);g.clip()
    for(let i=0;i<2;i++){
      let yy=y-h/2+i*(h-10)
      for(let k=0;k<w/46+2;k++){
        let x0=x-w/2+k*46-16
        this.path('M'+x0+' '+yy+'h23l-7 10h-23Z',k%2?red:ink)
      }
    }
    g.restore()
  }
  panel(title,w,h,offset=0){
    const {ctx:g,X,Y}=this
    this.rect(X,Y,this.W,this.H,0,'rgba(9,33,54,.42)')
    this.paper(X,Y,w,h)
    const top=Y-h*.5,bottom=Y+h*.5
    this.text(title,X+offset,top+73,49,navy,770,'center','Serif')
    this.circleButton('back','close',X+w/2-47,top+51,36)
    return {top,bottom}
  }
  option(id,label,x,y,w,on){
    const hover=this.button(id,x,y,w,42)
    this.rect(x,y,w,42,21,hover?ink:!on?'#ebe2ca':'#dce8df')
    this.text(label,x-18,y+.5,17,hover?milk:ink,780)
    this.rect(x+w/2-34,y,36,20,15,on?water:'#b8b19f')
    this.circle(x+w/2-(on?26:42),y,7.5,milk)
  }
  pill(id,label,x,y,w,key=null){
    const hover=this.button(id,x,y,w,53)
    this.rect(x,y,w,50,25,hover?ink:'#e8e2cd')
    if(key)this.key(key,x-w/2+(key.length===1?28:44),y-1,key.length===1?31:66,27)
    this.text(label,x+(key?key.length===1?18:33:0),y+.7,18,hover?milk:ink,810)
  }
  controls(prefs){
    const {X,Y}=this
    const {top:t}=this.panel('Flight controls',684,706)
    this.text('Fly over the blue balcony and drop your parcel ahead of it.',X,t+127,18,'#42637a',650)
    const rows=[
      ['left','right','Bank left / right','A  /  D'],
      ['up',null,prefs.invert?'Climb':'Dive for speed','W'],
      ['down',null,prefs.invert?'Dive for speed':'Climb','S'],
      ['SPACE',null,'Release parcel',null],
      ['R',null,'Restart route',null],
      ['ESC',null,'Pause / resume',null]
    ]
    for(const [i,[a,b,label,alt]] of rows.entries()){
      const y=t+177+i*48
      this.key(a,X-203-(b?20:0),y,a.length>1&&!shapes[a]?89:36,32,milk,ink)
      if(b)this.key(b,X-180,y,36,32,milk,ink)
      this.text(label,X-100,y,20,navy,740,'left')
      if(alt)this.text('or   '+alt,X+229,y,17,'#59768a',700,'right')
    }
    this.rect(X,t+456,565,1.6,1,'#d9d1bb')
    this.icon('lift',X-244,t+488,26,'#cc7c1c',2.6)
    this.text('Golden swirls lift you. A dive builds speed.',X-213,t+488,18,ink,690,'left')
    this.circle(X-244,t+526,10,red,2.7);this.circle(X-244,t+526,3,red)
    this.text('The ring predicts the landing. Drop when it turns gold.',X-213,t+526,17,ink,690,'left')
    this.option('invert','Invert pitch',X-217,t+590,165,prefs.invert)
    this.option('ghost','Race best',X-46,t+590,156,prefs.ghost)
    this.option('music','Music',X+110,t+590,130,prefs.music)
    this.option('sound','Sound',X+249,t+590,128,prefs.on)
    this.text('I  Invert    G  Ghost    B  Music    M  Sound    F  Fullscreen    Tab  Routes    H  Help',X,t+657,15,'#546f7a',720)
  }
  pause(w,prefs,run){
    const {X,Y}=this
    const {top:t}=this.panel('Paused',586,681)
    this.text(w.name+'    /    '+w.id,X,t+124,19,water,780)
    this.chart(w,X,t+225,503,157,run)
    this.icon('pack',X-220,t+333,22,blue,2.2)
    this.text(run.hits+' / '+w.stops.length,X-198,t+333,18,navy,830,'left')
    const metres=run.goal?Math.round(distance(run.p,run.goal)):0
    this.text(metres+' m to balcony',X,t+333,17,navy,730)
    this.icon('timer',X+142,t+333,22,red,2.23)
    this.text(clock(run.clock,true),X+197,t+333,17,navy,830)
    this.primary('resume','RESUME',X,t+415,'ESC',265)
    this.pill('retry','Restart',X-112,t+501,201,'R')
    this.pill('routes','Routes',X+112,t+501,201)
    this.pill('controls','Controls',X-112,t+565,201)
    this.pill('home','Title screen',X+112,t+565,201)
    this.option('sound','Sound',X-89,t+625,161,prefs.on)
    this.option('music','Music',X+89,t+625,161,prefs.music)
  }
  postmark(x,y,run){
    const g=this.ctx,age=run.impact.age
    if(age<.96)return
    const land=ease(.96,1.13,age)
    const scale=1+(1-land)*.61-.068*Math.exp(-Math.max(0,age-1.13)*20)*Math.sin(Math.max(0,age-1.13)*42)
    const color=run.archAt==null?'#d0452e':'#007f87'
    g.save();g.translate(x,y);g.rotate(.24);g.scale(scale,scale)
    g.globalAlpha*=land
    this.shadow(.16,7,3)
    this.circle(0,0,60,milk)
    this.shadow(0)
    this.circle(0,0,55,color,3.2)
    this.circle(0,0,51,color,1)
    this.circle(0,0,34,color,1.85)
    const arc=(label,side,step)=>{
      for(const [i,letter] of [...label].entries()){
        g.save()
        g.rotate((i-(label.length-1)/2)*step*side)
        this.text(letter,0,-42.45*side,12.3,color,960)
        g.restore()
      }
    }
    arc('FROM CENTER',1,.216);arc(run.archAt==null?'DELIVERED':'SEA ARCH',-1,.244)
    for(const k of [-1,1])this.circle(k*43,0,2.83,color)
    this.icon('plane',0,-16,16,color)
    const off=run.points.at(-1).offset
    this.text(off.toFixed(off<1?2:1)+' m',0,4,17.3,color,890)
    this.path('M-14 18H14M-9 22H9',color,2)
    g.restore()
  }
  receipt(run,record){
    const {ctx:g,W,H,X,Y}=this
    const {w,points,hits,clock:time}=run
    const reveal=ease(.69,1.07,run.impact.age)
    const y=Y+(1-reveal)*29,x=Math.max(299,W*.222),h=486,top=y-h/2
    const best=record?.previous
    const center=points.at(-1).offset<3.22
    g.save();g.globalAlpha=reveal
    this.paper(x,y,504,h)
    this.text(w.name.toUpperCase(),x,top+49,16,water,900,'center','Sans',2.66)
    this.text(center?'Bullseye!':'Delivered!',x,top+114,66,navy,400,'center','Script')
    this.icon('pack',x-146,top+185,29,red,2.3)
    this.text(hits+' / '+w.stops.length,x-96,top+186,25,navy,820)
    this.rect(x-25,top+185,2,32,1,'#d5c8ab')
    this.icon('timer',x+12,top+185,28,red)
    this.text(clock(time,true),x+98,top+186,26,navy,780)
    let msg=record?.improved?(best?.drops===hits?'New best  ·  '+(best.time-time).toFixed(2)+' s quicker':'Personal best'):'Best  '+clock(best?.time??time,true)
    this.text(msg,x,top+233,20,water,850)
    this.text('Seed  '+w.id+'     ·     '+(run.misses?(run.misses+(run.misses===1?' retry':' retries')):'Clean run'),x,top+273,17,'#526e7a',650)
    this.postmark(x+213,top+48,run)
    this.primary('retry','RETRY',x,top+342,'R',246)
    this.pill('routes','Routes',x-119,top+426,148)
    this.pill('next','Next route',x+87,top+426,219,'ENTER')
    g.restore()
  }
  chart(w,x,y,width,height,run=null){
    const {ctx:g}=this
    this.rect(x,y,width,height,13,'#bfe2e1')
    g.save();g.beginPath();g.roundRect(x-width/2,y-height/2,width,height,13);g.clip()
    g.translate(x,y)
    const p=run?.p||w.start
    const wake=run?.history||[]
    const past=wake.slice(-96)
    const xs=Math.min(w.start.s,p.s,...past.map(q=>q.s))
    const dx=Math.max(w.end,p.s,...past.map(q=>q.s))-xs
    const pts=w.guides||[w.start,w.lifts[0],w.stops[0]]
    const left=Math.min(-39,...pts.map(o=>o.x)),right=Math.max(42,...pts.map(o=>o.x))
    const cove=w.cove&&run&&(run.archAt!=null||p.x>w.cove.x-112)?w.cove:null
    const east=Math.max(right,cove?cove.x+cove.span*.657:0,p.x,...past.map(q=>q.x))
    const west=Math.min(left,p.x,...past.map(q=>q.x))
    const fx=(width-66)/dx,fy=Math.min(w.first?.74:.411,(height-39)/(east-west))
    const offset=clamp(11,-height/2+18-west*fy,height/2-18-east*fy)
    const projection=(s,e)=>[(s-xs)*fx-width/2+33,e*fy+offset]
    const [,early,late]=skyGuide[sunPath(w.id)]
    const sky=g.createLinearGradient(-width*.5,0,width*.5,0)
    sky.addColorStop(0,early);sky.addColorStop(.52,'#c5e3de');sky.addColorStop(1,late)
    g.fillStyle=sky;g.fillRect(-width*.5,-height*.5,width,height)
    for(let i=0;i<9;i++){
      const a=-width/2+i*74,b=height/2-(i%3)*12-8
      this.path('M '+a+' '+b+' q 4 -3 8 0 t 8 0 t 8 0','#ebf6ea',1.5)
    }
    const r=random(w.id+' survey')
    // The little chart is drawn from the same cliff samples, offshore
    // rocks, footprints and spans that were checked for this address.
    for(const [extra,color] of [[3.6,'#edf6df'],[1.36,'#83aca1'],[0,'#b9c883']]){
      g.beginPath();g.moveTo(-width/2,-height/2)
      for(let k=-18;k<=140;k++){
        const s=xs+k*dx/120
        g.lineTo(...projection(s,w.coast(s)+Math.sin(k*43.2)*3.18))
      }
      g.lineTo(width/2,-height/2);g.closePath()
      for(const o of cove?[...w.rocks,...cove.rocks]:w.rocks){
        if(o.x<west-100||o.x>east+103)continue
        const [a,b]=projection(o.s,o.x)
        const rx=o.l*fx*.373,ry=o.w*fy*.342
        g.moveTo(a+rx,b);g.ellipse(a,b,rx,ry,0,0,TAU)
      }
      if(extra){g.strokeStyle=color;g.lineWidth=extra;g.stroke()}
      else{g.fillStyle=color;g.fill()}
    }
    for(let o of w.lots){
      const [a,b]=projection(o.s,o.x)
      if(b<-height*.5-6||b>height*.5+6||Math.abs(a)>width*.5+5)continue
      const block=o.style==='garden'||o.style==='grove'
      const w0=clamp(o.l*fx*.86,2.1,9.3),h0=clamp(o.w*fy*.73,2.3,7.1)
      g.save();g.translate(a,b);g.rotate(r(-.149,.149))
      g.fillStyle=block?'#749a6d':r.pick(['#da7956','#ebaa65','#fbefcf','#f5dcb1','#ef9665'])
      g.fillRect(-w0/2,-h0/2,w0,h0)
      if(!block){g.fillStyle='#fff3d2';g.fillRect(-w0/2,h0*.44,w0,1)}
      g.restore()
    }
    for(let o of w.spans){
      const [a,top]=projection(o.s,o.x1),[,bottom]=projection(o.s,o.x2)
      g.fillStyle='#955952';g.fillRect(a-1.55,top,3.1,bottom-top)
      g.fillStyle='#fff4d9';g.fillRect(a-.74,top,1.48,bottom-top)
    }
    for(let o of w.beacons){
      const [a,b]=projection(o.s,o.x)
      if(Math.abs(b)>height*.5-6)continue
      this.circle(a,b,4.8,milk);this.circle(a,b,3.7,brick)
      this.circle(a,b,1.77,gold)
    }
    g.beginPath()
    for(let node of pts)g.lineTo(...projection(node.s,node.x))
    g.strokeStyle=ink;g.setLineDash([3,6]);g.lineWidth=2.4;g.stroke();g.setLineDash([])
    // Plot the last twelve seconds of the pilot's actual track over the
    // suggested line. A retry rewinds the same history automatically.
    if(past.length>1){
      g.save();g.beginPath()
      for(const q of past)g.lineTo(...projection(q.s,q.x))
      g.lineTo(...projection(p.s,p.x))
      g.lineJoin='round';g.lineCap='round'
      g.globalAlpha=.81;g.strokeStyle=milk;g.lineWidth=5.35;g.stroke()
      g.globalAlpha=1;g.strokeStyle=red;g.lineWidth=2.49;g.stroke()
      g.restore()
    }
    if(cove){
      const [a,b]=projection(cove.s,cove.x)
      const h=cove.span*.498*fy
      const passed=run.archAt!=null
      g.fillStyle=passed?water:'#97714e'
      g.fillRect(a-1.7,b-h,3.4,h*2)
      this.circle(a,b,11.4,passed?water:milk)
      this.icon('arch',a,b,19,passed?milk:ink,2.28)
    }
    for(let l of w.lifts)if(l.primary||w.first&&!l.natural||cove?.jet===l){
      const [x,y]=projection(l.s,l.x)
      this.circle(x,y,9,gold);this.icon('lift',x,y,14,ink,2.4)
    }
    for(const [i,b] of w.stops.entries()){
      const [x,y]=projection(b.s,b.x)
      const done=run&&i<run.hits
      this.circle(x,y,14,milk);this.circle(x,y,12,done?gold:blue)
      this.icon(done?'check':'pack',x,y,16,done?ink:milk,done?3:2)
    }
    const [u,v]=projection(p.s,p.x)
    g.translate(clamp(u,17-width/2,width/2-17),clamp(v,17-height/2,height/2-17))
    const course=run&&p.t>0?Math.atan2(p.vx*fy,p.vs*fx):p.yaw
    g.rotate(.67+course)
    if(run){
      this.shadow(.38,5,2)
      g.save();g.translate(-12,-12);this.path(planePath,milk,5.3);g.restore()
      this.shadow(0)
    }
    this.icon('plane',0,0,run?24:27,red)
    g.restore()
  }
  routes(game){
    const {ctx:g,X,Y}=this
    const {top:t}=this.panel('Choose a route',842,731)
    const {choice,atlas,bests,focus,seedText,selected}=game
    const w=choice
    this.text('ROUTE',X-350,t+133,14,water,900,'left','Sans',2.24)
    this.text('DROPS',X+120,t+133,14,water,900,'center','Sans',2.24)
    this.text('BEST',X+290,t+133,14,water,900,'center','Sans',2.24)
    for(let i=0;i<4;i++){
      const y=t+182+i*64,route=atlas[i]
      const active=selected===i&&!focus
      const hover=this.button('select'+i,X,y,740,61)
      const fg=active?milk:navy
      this.rect(X,y,740,58,13,active?navy:hover?'#e4ede2':'#f3edd7')
      this.text('0'+(i+1),X-334,y+1,18,active?gold:red,900)
      this.text(route.name,X-290,y+1,22,fg,840,'left')
      this.text(route.first?'First flight':route.id,X-38,y+1,16,active?milk:'#517286',680)
      for(let j=0;j<route.stops.length;j++)this.icon('pack',X+120+(j-(route.stops.length-1)*.5)*25,y,22,active?gold:blue)
      const b=bests[route.id]
      const best=!b?'—':b.drops===route.stops.length?clock(b.time,true):b.drops+' / '+route.stops.length
      this.text(best,X+290,y+1,18,fg,780)
    }
    const y=t+443,custom=selected===4
    const over=this.button('seed',X-112,y,516,56)
    this.rect(X-112,y,516,51,13,custom?'#ffffff':'#f8f1de')
    this.rect(X-112,y,516,51,13,focus?red:over||custom?water:'#c8c0a9',focus?3:1.75)
    this.text('SEED',X-345,y+1,15,water,900,'left','Sans',1.67)
    this.text(seedText||'Type a seed to replay',X-263,y+1,19,seedText?navy:'#697b7e',seedText?790:560,'left','Sans',1.29)
    if(focus&&Math.floor(performance.now()*.0023)%2===0){
      g.save();g.font='790 19px Sans'
      this.rect(X-261+g.measureText(seedText).width+seedText.length*1.29,y,2,24,1,navy)
      g.restore()
    }
    const shuffle=this.button('random',X+270,y,201,53)
    this.rect(X+270,y,201,51,13,shuffle?navy:'#e6e3cf')
    this.icon('shuffle',X+202,y,23,shuffle?milk:ink,2.4)
    this.text('Random',X+266,y+1,19,shuffle?milk:ink,800)
    this.key('?',X+335,y-1,29,27)
    if(w){
      this.chart(w,X-174,t+562,393,126)
      this.text(w.name,X+52,t+513,26,ink,800,'left','Serif')
      const how=w.stops.length===1?'1 delivery':w.stops.length+' deliveries'
      this.text(how+'    ·    '+Math.round(w.proof.time)+' s',X+52,t+544,17,ink,740,'left')
      this.icon('wind',X+64,t+574,22,water)
      this.text(Math.abs(w.wind.x).toFixed(1)+' m/s   '+(w.wind.x<0?'left':'right')+' crosswind',X+86,t+575,16,water,750,'left')
      const phase=sunPath(w.id),moon=phase==='alba'||phase==='vespers'
      this.icon(moon?'moon':'sun',X+64,t+602,21,moon?'#605793':'#bc522e')
      this.text(skyGuide[phase][0],X+86,t+603,16,moon?'#605793':'#a0442c',740,'left')
      if(custom&&bests[w.id]){
        const b=bests[w.id]
        const best=b.drops===w.stops.length?clock(b.time,true):b.drops+' / '+w.stops.length+' delivered'
        this.text('Best   '+best,X+279,t+544,15,red,800)
      }
      this.primary('go','FLY',X+232,t+665,'ENTER',236)
    }else if(game.pending){
      this.text('Checking the approach…',X,t+551,21,water,750)
      this.primary('go','FLY',X+232,t+665,'ENTER',236)
    }else this.text(seedText?'No clear approach. Try another seed.':'Choose a route or enter a seed.',X,t+551,21,navy,750)
    this.text('↑ ↓  Select     ·     Esc  Back',X-365,t+664,17,'#516c7e',740,'left')
  }
}
