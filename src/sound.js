import {clamp,ease,lerp,random,TAU} from './flight.js'

const hz=key=>440*Math.pow(2,(key-69)/12)
const chordBook=[
 [50,57,62,66,69,76],[47,54,59,62,66,69],[43,50,59,62,66,69],[45,52,57,61,64,71],
 [50,57,61,66,69,74],[42,49,57,61,66,69],[43,50,55,59,62,69],[45,52,57,62,64,69]
]
const pickPattern=[0,null,3,2,null,4,1,null,3,null,5,null]
const melody=[
 [4,2,3,4,6],[6,5,4,2],[2,1,2,4],[4,3,2,1],
 [2,4,6,7],[7,6,4,3,4],[5,4,2,0,1],[2,1,0,-1]
]
const scale=[0,2,4,6,7,9,11,12]
const beat=60/106/3
export class Sound{
  constructor(){
    this.ctx=null;this.on=true;this.music=true
    this.rand=random('Riva orchestra')
    this.voices=new Set()
  }
  // Request the output format once while the title is being drawn. The
  // graph stays silent and suspended until the first input, when browsers
  // permit playback. Warmup also keeps the first launch off the audio thread.
  prepare(){
    const C=window.AudioContext||window.webkitAudioContext
    if(!this.on||!C||this.ctx||this.ready)return
    try{
      this.ready=new C()
      if(this.ready.state==='running')this.ready.suspend().catch(()=>{})
    }catch{}
  }
  open(context=null){
    if(this.ctx){if(this.ctx.state==='suspended'&&!this.ctx.startRendering)this.ctx.resume();return}
    const C=window.AudioContext||window.webkitAudioContext
    if(!C&&!context)return
    let a
    try{
      if(context&&this.ready)this.ready.close().catch(()=>{})
      a=this.ctx=context||this.ready||new C()
      this.ready=null
      if(!context)a.resume().catch(()=>{})
    }catch{return}
    const bus=this.out=a.createGain()
    const comp=a.createDynamicsCompressor()
    comp.threshold.value=-13;comp.ratio.value=4;comp.knee.value=8;comp.attack.value=.009;comp.release.value=.17
    bus.gain.value=this.on?.71:0;bus.connect(comp);comp.connect(a.destination)
    this.master=comp
    const delay=a.createDelay(),send=this.echo=a.createGain(),fb=a.createGain()
    delay.delayTime.value=beat*1.5
    send.gain.value=.22;fb.gain.value=.23
    send.connect(delay);delay.connect(bus);delay.connect(fb);fb.connect(delay)
    this.score=a.createGain();this.score.gain.value=this.music?.82:0;this.score.connect(bus)
    const n=this.noise=a.createBuffer(2,Math.floor(a.sampleRate*4.17),a.sampleRate)
    for(let ch=0;ch<2;ch++){
      const arr=n.getChannelData(ch)
      for(let i=0;i<arr.length;i++)arr[i]=this.rand(-1,1)
    }
    this.air=this.stream(481,.58)
    this.breeze=this.stream(1720,.36)
    this.rush=this.stream(168,1.17)
    this.surf=this.stream(455,.78)
    this.wood=this.stream(140,2.7)
    this.spray=this.stream(1104,.52,true)
    this.chatter=-1;this.flare=-1;this.reward=0
    this.chimes=0;this.birdsong=0;this.harborTime=0;this.evening=0
    this.next=a.currentTime+.05;this.note=0
    this.seagull=a.currentTime+3.6;this.pass=0;this.word=0
    this.lastFlap=0;this.melody=0
    this.active=true
  }
  stream(freq,q,spatial=false){
    const a=this.ctx,n=a.createBufferSource(),b=a.createBiquadFilter(),g=a.createGain()
    n.buffer=this.noise;n.loop=true;b.type='bandpass';b.frequency.value=freq;b.Q.value=q
    n.connect(b);b.connect(g);g.gain.value=0
    const p=spatial?a.createStereoPanner():null
    if(p){g.connect(p);p.connect(this.out)}
    else g.connect(this.out)
    n.start(a.currentTime,this.rand(0,3.7))
    return {level:g.gain,f:b.frequency,pan:p?.pan}
  }
  set(on,music=this.music){
    this.on=on;this.music=music
    if(!this.ctx)return
    this.out.gain.setTargetAtTime(on?.71:0,this.ctx.currentTime,.05)
    this.score.gain.setTargetAtTime(music?.82:0,this.ctx.currentTime,.057)
  }
  pan(source,x=0,echo=false,music=false){
    const a=this.ctx,p=a.createStereoPanner()
    p.pan.value=x
    source.connect(p)
    p.connect(music?this.score:this.out)
    if(echo)p.connect(this.echo)
  }
  voice(src,gain){
    const v={src,gain}
    this.voices.add(v)
    src.onended=()=>this.voices.delete(v)
  }
  // A restart cuts even future notes of the old fanfare. Sustain the
  // breeze and the room's natural decay across the new launch.
  clear(t){
    for(const {src,gain} of this.voices){
      if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(t)
      else gain.cancelScheduledValues(t)
      gain.setTargetAtTime(0,t,.017)
      src.stop(t+.079)
    }
    this.voices.clear()
  }
  tone(f,t,d,level,type='sine',end=0,pan=0,echo=false,attack=.008,music=false){
    if(level<.0001)return
    const a=this.ctx,g=a.createGain(),osc=a.createOscillator()
    osc.type=type;osc.frequency.setValueAtTime(f,t)
    if(end)osc.frequency.exponentialRampToValueAtTime(end,t+d)
    g.gain.setValueAtTime(.00001,t)
    g.gain.linearRampToValueAtTime(level,t+attack)
    g.gain.exponentialRampToValueAtTime(.00001,t+d+.016)
    osc.connect(g);this.pan(g,pan,echo,music)
    this.voice(osc,g.gain)
    osc.start(t);osc.stop(t+d+.03)
  }
  swish(t,len,from,to,level,q=.86,pan=0,attack=.028){
    const a=this.ctx,src=a.createBufferSource(),b=a.createBiquadFilter(),g=a.createGain()
    src.buffer=this.noise
    b.type='bandpass';b.frequency.setValueAtTime(from,t);b.frequency.exponentialRampToValueAtTime(to,t+len)
    b.Q.value=q
    g.gain.setValueAtTime(.000001,t)
    g.gain.linearRampToValueAtTime(level,t+Math.min(attack,len*.53))
    g.gain.exponentialRampToValueAtTime(.00001,t+len)
    src.connect(b);b.connect(g);this.pan(g,pan)
    this.voice(src,g.gain)
    src.start(t,this.rand(0,2));src.stop(t+len+.008)
  }
  bell(key,t,level=.13,pan=.2,length=1.15){
    const f=hz(key)
    this.tone(f,t,length,level,'sine',f*.999,pan,true,.008)
    this.tone(f*2.016,t,length*.5,level*.36,'sine',0,pan,true,.006)
    this.tone(f*3.643,t,length*.21,level*.13,'sine',0,pan,false,.003)
    this.tone(f*.5,t,length*1.2,level*.18,'triangle',0,pan,true,.006)
    this.swish(t,.054,3404,1678,level*.15,1,pan,.004)
  }
  pluck(key,t,level,length=1,pan=-.2,soft=false){
    let f=hz(key)
    this.tone(f*1.004,t,length,level,'triangle',f,pan,false,.006,true)
    this.tone(f*1.994,t,length*.7,level*.316,'sine',0,-pan,true,.012,true)
    this.tone(f*3.009,t,length*.237,level*(soft?.084:.177),'sine',0,pan,false,.004,true)
    if(!soft)this.swish(t,.082,1850,731,level*.269,1.6,pan,.003)
  }
  event(kind,run){
    const a=this.ctx
    if(!a||!this.on)return
    const t=a.currentTime
    if(kind==='click'){
      this.tone(662,t,.089,.074,'sine',492)
      this.swish(t,.091,3100,1144,.061)
    }
    if(kind==='launch'){
      this.clear(t)
      this.swish(t,1.13,154,2114,.47,.8,0,.14)
      this.swish(t+.13,1.55,805,415,.23,.5,-.49,.53)
      ;[62,69,74].forEach((n,i)=>this.bell(n,t+.073*i,.106-i*.013,-.24+i*.28,.78))
      this.note=0;this.next=t+.58;this.seagull=t+3.331;this.reward=0
      this.birdsong=t+2.86;this.chimes=t+4;this.harborTime=0
    }
    if(kind==='lock'){
      this.bell(86,t,.066,0,.45)
      this.bell(90,t+.055,.077,0,.55)
    }
    if(kind==='arch'){
      const weight=ease(13,31,run.p.speed)
      this.swish(t,.62,216,85,.31+.21*weight,1.8,0,.041)
      for(const side of [-1,1]){
        this.swish(t+.122+side*.032,.48,957,341,.126+.061*weight,.91,side*.81,.046)
        this.tone(146.83,t+.061,.69,.052,'sine',128,side*.38,true,.112)
      }
      this.bell(74,t+.217,.068,.16,1.21)
      this.bell(81,t+.321,.047,-.33,.914)
    }
    if(kind==='vault'){
      this.swish(t,1.26,144,276,.482,1.6,.41,.06)
      for(let i=0;i<4;i++){
        const at=t+.196*i
        this.tone(110,at,1.34,.129/(1+i),'sine',92,i%2?.56:-.56,true,.087)
        this.bell([66,69,74,81][i],at+.172,.093,i*.31-.49,1.47)
      }
    }
    if(kind==='roost'){
      for(let i=0;i<6;i++){
        this.swish(t+i*.082,.19,1400,245,.146,.87,this.rand(-.77,.77),.033)
      }
      this.tone(883,t+.18,.21,.044,'sine',1394,-.66,true,.076)
      this.tone(1394,t+.306,.26,.033,'sine',717,-.54,true,.018)
    }
    if(kind==='release'){
      this.swish(t,.17,3400,822,.36,.9,0,.009)
      this.tone(277,t,.22,.128,'triangle',97)
      this.tone(549,t+.02,.19,.078,'sine',219)
      this.tone(1368,t+.019,.72,.036,'sine',326)
      this.swish(t+.086,.76,2101,427,.158,.86,.356)
    }
    if(kind==='won'||kind==='hit'){
      this.reward=t+2.35
      if(run?.points.at(-1)?.offset<3.22){
        for(let i=0;i<8;i++)this.bell([81,86,90,93,98,97,93,90][i],t+.174+i*.048,.035,-.65+i*.19,.81)
        for(let i=0;i<3;i++)this.swish(t+.227+i*.14,.421,2742,611,.086,.987,-.48+i*.49,.037)
      }
      this.swish(t,.18,350,95,.66,.8,0,.006)
      this.tone(161,t,.38,.32,'sine',53)
      this.swish(t+.03,.32,5123,1677,.196,.8,0,.067)
      ;[74,81,86,90].forEach((n,i)=>this.bell(n,t+i*.076,.198-i*.019,-.35+.2*i,1.64))
      if(kind==='won'){
        ;[50,57,62,66,69,74].forEach((n,i)=>this.pluck(n,t+.38+i*.054,.106,2.77,-.59+i*.18))
        this.bell(93,t+.764,.112,-.24,2.19)
        // Rubber stamp striking the receipt, then a short paper scuff.
        this.tone(124,t+1.11,.197,.178,'sine',54,-.28)
        this.swish(t+1.105,.102,3312,521,.277,1.3,-.23,.004)
        this.swish(t+1.16,.21,600,1677,.092,.73,-.22,.054)
        // Tiny brass collar, just as the harbor cat trots to the bow.
        for(const dt of [1.54,1.64,1.83]){
          const f=dt===1.64?2382:1760
          this.tone(f,t+dt,.283,.027,'sine',f*.998,.38,true,.002)
          this.tone(f*1.835,t+dt,.136,.014,'sine',0,.39,false,.002)
        }
      }
      for(let i=0;i<15;i++)this.swish(t+this.rand(0,.6),.071,2400,4924,.084,1.3,this.rand(-.72,.72),.005)
    }
    if(kind==='miss'){
      if(run.strike?.kind==='sea'){
        this.swish(t,.273,385,2638,.606,.64,0,.025)
        for(const side of [-1,1])this.swish(t+.091,.682,2438,397,.38,.68,side*.642,.061)
        this.event('splash',run)
      }else if(run.strike){
        // A stiff tip buckles, followed by a short flutter from the crease.
        this.swish(t,.111,3470,487,.516,1.18,0,.004)
        this.tone(175,t,.272,.17,'sine',77)
        for(let i=0;i<4;i++)this.swish(t+.093*i+.044,.143,1981,697,.156-i*.024,.91,i%2?-.37:.37,.016)
      }else this.swish(t,.42,1220,290,.373)
      this.tone(390,t,.342,.137,'triangle',320)
      this.tone(294,t+.163,.58,.122,'triangle',212)
    }
    if(kind==='splash'){
      this.swish(t,.539,1118,574,.29,.594,0,.018)
      for(let i=0;i<8;i++){
        const f=this.rand(284,915)
        this.tone(f,t+.23+this.rand(0,.38),.083,.032,'sine',f*1.89,this.rand(-.51,.51))
      }
    }
    if(kind==='rewind')this.swish(t,.77,420,2231,.28,.85,.15,.19)
    if(kind==='lift'){
      this.swish(t,2,403,1084,.27,.44,.14,.64)
      ;[69,74,78,81,86].forEach((n,i)=>this.bell(n,t+i*.154,.054,-.64+.32*i,.95))
    }
    if(kind==='flutter'){
      for(let i=0;i<6;i++)this.swish(t+i*.063,.093,2010,353,.21,.48,.21*(i%2?1:-1),.014)
    }
  }
  musicTick(t,n,run){
    const bar=Math.floor(n/12)%8,beatInBar=n%12
    const chord=chordBook[bar],k=pickPattern[beatInBar]
    let full=run.p.speed>20||run.inLift
    if(k!=null){
      const v=k===0?.093:k===1?.062:.042
      this.pluck(chord[k],t,v*this.rand(.94,1.21),k<2?2.42:1.21,k<2?0:this.rand(-.46,.04),true)
      if(k<2){
        const f=hz(chord[k])
        this.tone(f*.5,t,.63,.052,'sine',f*.501,-.062,false,.029,true)
        this.tone(f*1.015,t,.17,.054,'triangle',f,-.13,false,.004,true)
      }
    }
    if(beatInBar===0||beatInBar===6){
      this.tone(127,t,.35,.055,'sine',54,0,false,.013,true)
      if(full)this.swish(t,.154,3720,664,.056)
    }
    if(full&&beatInBar%3===0){
      this.swish(t,.157,2874,6282,beatInBar%6===0?.022:.061,1.3,.34,.012)
      if(beatInBar%6===3)for(let j=0;j<3;j++)this.pluck(chord[2+j],t+.019*j,.026,.48,.276,true)
    }
    if(beatInBar===0&&n>9){
      for(let j=0;j<3;j++){
        const f=hz(chord[2+j])
        this.tone(f*(j===1?1.002:.997),t,4.28,.019,'triangle',f,-.5+j*.37,false,.75,true)
      }
    }
    const m=[0,3,5,8,10].indexOf(beatInBar)
    // Let a quiet, longer harmony rise behind the plucked melody as
    // the town lights come on. Keep the lock chime's register clear.
    if(this.evening>.14&&beatInBar%6===0&&!run.lock&&!run.thrown){
      const key=chord[beatInBar===0?2:3]
      const f=hz(key)
      for(const side of [-1,1]){
        const pitch=f*(1+side*.00231)
        this.tone(pitch,t,3.97,.033*this.evening,'sine',pitch*(1-.00137*side),.63*side,true,.326,true)
        this.tone(pitch*1.997,t,2.96,.012*this.evening,'sine',pitch*2.003,-.51*side,false,.41,true)
      }
      if(beatInBar===6)this.pluck(chord[4]+12,t+beat*2,.027*this.evening,1.92,.46,true)
    }
    if(m>=0&&melody[bar].length>m&&n>=12&&n%192<91&&!run.lock&&!run.thrown){
      const key=melody[bar][m]
      const note=key<0?73:74+scale[key]
      this.pluck(note,t+.018,.043,1.22,.43,true)
      this.tone(hz(note)*.997,t,1.39,.023,'sine',hz(note),.38,true,.123,true)
    }
  }
  shore(t,run,light,decor){
    const p=run.p,hour=light.hours.value
    const crossing=this.harborTime&&Math.floor(hour*2)>Math.floor(this.harborTime*2)
    this.harborTime=hour
    this.evening=light.night.value
    if(run.lock||run.thrown||this.reward>t)return
    // Answer the half-hour from the nearest church, panned to its place
    // in the turn. A deep bronze pair stays distinct from a parcel catch.
    if(crossing&&t>this.chimes){
      let closest=247,direction=0
      for(const {pivot:[x,y,s]} of decor.dials){
        const d=Math.hypot(x-p.x,y-p.y,s-p.s)
        if(d>=closest)continue
        direction=((x-p.x)*Math.cos(p.yaw)-(s-p.s)*Math.sin(p.yaw))/Math.max(d,1)
        closest=d
      }
      if(closest<223){
        const v=.071*ease(237,46,closest)
        const notes=Math.floor(hour*2)%2===0?[57,50]:[50]
        for(let i=0;i<notes.length;i++){
          const f=hz(notes[i]),at=t+.031+i*.746
          this.tone(f,at,4.03,v,'sine',f*.998,direction,true,.028)
          this.tone(f*2.003,at,2.91,v*.42,'sine',0,direction,true,.033)
          this.tone(f*2.674,at,.96,v*.223,'sine',0,direction,true,.011)
          this.tone(f*4.267,at,.51,v*.087,'sine',0,direction,false,.006)
        }
        this.chimes=t+8.61
      }
    }
    if(t>this.birdsong&&p.speed<24){
      const pan=this.rand(-.875,.765),night=this.evening
      const near=ease(164,21,Math.abs(p.x-run.w.coast(p.s)))
      if(night>.42){
        const n=this.rand(2941,3634),volume=.016*night*near
        for(let i=0;i<4;i++){
          const at=t+i*.116
          for(let j=0;j<3;j++)this.tone(n,at+j*.03,.041,volume,'sine',n*1.018,pan,false,.006)
        }
      }else{
        const f=this.rand(1482,1956)
        for(let i=0;i<3;i++){
          this.tone(f,t+i*.14,.119,.013*near,'sine',f*1.43,pan,true,.019)
          this.tone(f*1.46,t+.046+i*.14,.118,.014*near,'sine',f*.911,pan,true,.01)
        }
      }
      this.birdsong=t+this.rand(3.61,7.27)
    }
  }
  tick(run,playing=true,light=null,decor=null){
    const a=this.ctx
    if(!a||!this.on)return
    const t=a.currentTime,p=run.p
    const flying=playing&&run.state==='fly'
    const v=clamp((p.speed-12)/19),lift=Math.min(9,p.lift),bank=Math.abs(p.bank),level=(flying?1:.22)*(t<this.reward?.64:run.thrown?.64:1)
    const surf=ease(31,3.7,p.y??80)
    const ebb=Math.sin(t*.67)+.48*Math.sin(t*1.23+.4)
    this.surf.level.setTargetAtTime(((.021+.008*ebb)*(1+surf*3.19)+p.skim*.153)*(playing?1:.22),t,.28)
    this.surf.f.setTargetAtTime(514+surf*428+p.skim*448+ebb*232,t,.21)
    const crest=decor?.breaker||0
    this.spray.level.setTargetAtTime(crest*.118*level,t,.093)
    this.spray.pan.setTargetAtTime((decor?.direction||0)*.92,t,.089)
    this.spray.f.setTargetAtTime(887+crest*1304,t,.083)
    this.wood.level.setTargetAtTime((p.skim*.221+.036*Math.abs(p.load)+.061*v*v)*level,t,.095)
    this.wood.f.setTargetAtTime(138+64*v+38*p.skim+63*Math.cos(t*4.3),t,.077)
    this.air.level.setTargetAtTime((.024+.082*v+.051*bank)*level,t,.095)
    this.air.f.setTargetAtTime(458+v*686+Math.sin(t*1.8)*59+bank*192,t,.18)
    this.breeze.level.setTargetAtTime((.011+.058*v*v+.0082*lift)*level,t,.13)
    this.breeze.f.setTargetAtTime(1181+Math.sin(t*1.3)*149+lift*118+v*517,t,.14)
    this.rush.level.setTargetAtTime((.068+.247*v*v+.112*bank+.116*Math.max(0,p.load))*level,t,.074)
    this.rush.f.setTargetAtTime(138+v*276+p.skim*162,t,.13)
    if(!flying){this.next=t+.12;return}
    if(light&&decor)this.shore(t,run,light,decor)
    if(t>this.chatter){
      const close=run.w.spans.some(o=>Math.hypot(o.s-p.s,o.y-p.y)<31&&p.x>o.x1-6&&p.x<o.x2+6)
      if(close){this.event('roost');this.chatter=t+4.56}
    }
    if(t>this.flare&&p.skim>.3){
      this.swish(t,.84,531,1847,.152,.77,this.rand(-.62,.61),.292)
      this.flare=t+.57
    }
    if(this.next<t-.1)this.next=t+.07
    if(this.next<t+.069){
      if(this.music)this.musicTick(Math.max(t,this.next),this.note,run)
      this.note++;this.next+=beat
    }
    if(t>=this.seagull&&this.evening<.752){
      const pan=this.rand(-.69,.69)
      for(let i=0;i<2;i++){
        const at=t+i*.297,f=this.rand(993,1204)
        this.tone(f*.8,at,.122,.032,'sine',f*1.23,pan,true,.064)
        this.tone(f*1.21,at+.066,.291,.038,'sine',f*.69,pan,true,.037)
      }
      this.seagull=t+this.rand(7,13)
    }
    if(t>=this.lastFlap&&(p.flutter>.3||bank>.69||v>.55)){
      this.swish(t,.137,1700,456,p.flutter*.13+bank*.048+.041,1.06,this.rand(-.47,.47),.008)
      this.lastFlap=t+(p.flutter>.31?.084:this.rand(.31,.87))
    }
    if(t>this.pass){
      let band=run.w.grid[Math.floor(p.s/32)]
      if(band)for(let o of band){
        if(Math.abs(p.x-o.x)<o.w*.5+11&&Math.abs(p.s-o.s)<o.l*.5+8&&p.y-o.top<7&&p.y>o.bottom-6){
          this.swish(t,.99,510,155,.33+v*.36,.87,p.x>o.x?-.61:.61,.136)
          this.swish(t,.62,1305,361,.128,.74,0,.094)
          this.pass=t+1.46;break
        }
      }
    }
  }
}
