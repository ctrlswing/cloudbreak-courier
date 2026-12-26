import {Sound} from './sound.js'
import {UI} from './ui.js'
import {View,postcard} from './view.js'
import {normalizeSeed,suggested} from './routes.js'
import {routeFor} from './reach.js'
import {launch,fly,feels,STEP,clamp} from './flight.js'
import {Run,FrameClock,better,clock,bestLine} from './run.js'

const $=s=>document.getElementById(s)
const params=new URLSearchParams(location.search)
const debug=TEST_BUILD
const prefsKey='cloudbreak.flight.v1'
function read(){
  try{return JSON.parse(localStorage.getItem(prefsKey))||{}}catch{return {}}
}
const saved=read(),bests=Object.assign(Object.create(null),saved.bests)
const prefs={on:true,music:true,invert:false,ghost:true,...saved.prefs}
const sound=new Sound()
sound.set(prefs.on,prefs.music)
function persist(){
  try{localStorage.setItem(prefsKey,JSON.stringify({bests,prefs}))}catch{}
}
const screen=$('ui'),layout=new UI(screen)
let view
try{view=new View($('scene'))}
catch(e){
  $('loading').textContent='Cloudbreak Courier needs WebGL 2. Enable graphics acceleration in your browser and reopen the game.'
  $('loading').style.cssText='font:24px Sans;padding:12%;text-align:center'
  throw e
}
const atlas=suggested.map(seed=>routeFor(seed))
let current
function lookup(seed){
  const id=normalizeSeed(seed)
  if(!id)return null
  if(current?.id===id)return current
  try{return atlas.find(a=>a.id===id)||routeFor(id)}catch{return null}
}
current=lookup(params.get('seed'))||atlas[0]
let mode='title',stack=[],flight=null,record=null,reset=true
const rotating={choice:current,bests,atlas,focus:false,seedText:'',selected:0}
let previewTimer=0
const keys=new Set(),input={turn:0,pitch:0},log=[]
let previous=0,attract=0,playTime=0,carry=0,count=0,manual=false,contextLost=false
const profile=debug&&params.get('feel')in feels?params.get('feel'):'courier'
let resized=true
function resize(){view.resize();layout.resize();resized=true}
window.addEventListener('resize',resize)
sound.prepare()
view.load(current)
resize()
function announce(text){$('speech').textContent=text}
function announceMode(){
  if(mode==='title')announce('Cloudbreak Courier. Space to launch. Tab for routes. H for controls.')
  else if(mode==='pause')announce('Paused. Press Escape to resume, R to restart, or Tab for routes.')
  else if(mode==='controls')announce('Left and right to bank. '+(prefs.invert?'Down to dive. Up to climb.':'Up to dive. Down to climb.')+' Space to drop. R to restart. I to invert pitch. Escape to return.')
  else if(mode==='routes'){
    const w=rotating.choice
    announce((w?w.name+', seed '+w.id+', '+w.stops.length+(w.stops.length===1?' parcel. ':' parcels. '):'Custom seed. ')+'Use up and down, type a seed, or press question mark for a random route. Press Enter to fly.')
  }else if(flight?.done)announce('Delivered in '+clock(flight.clock,true)+'. Press R to retry or Enter for the next route.')
  else if(flight?.notice)announce(flight.notice.join('. '))
  else if(flight?.lock&&!flight.thrown)announce('Space to drop')
  else announce('Flying '+current.name+'. Arrow keys to steer, dive and climb. Space to drop. R to restart.')
}
function saveRecord(){
  const previous=bests[current.id],now=flight.result
  const improved=better(now,previous)
  if(improved){bests[current.id]=now;persist()}
  return {previous,improved}
}
function event(kind){
  if(debug)log.push([kind,playTime])
  if(kind==='launch'||kind==='rewind')reset=true
  if(kind==='won'||kind==='hit'){
    record=saveRecord()
    if(kind==='won')announceMode()
    else announce(flight.hits+' of '+current.stops.length+' delivered')
  }
  if(kind==='miss')announce(flight.notice.join('. '))
  if(kind==='lock')announce('Space to drop')
  if(kind==='release')announce('Parcel away')
  if(kind==='rewind')announce('Back in the air')
  if(kind==='flutter')announce('Stalling. Ease the climb.')
  sound.event(kind,flight)
}
function start(w=current){
  if(!w)return
  keys.clear()
  sound.open()
  const changed=view.w!==w
  current=w
  if(changed)view.load(w)
  mode='play';stack=[];playTime=0;carry=0;record=null;previous=0
  rotating.focus=false
  flight=new Run(w,feels[profile],event)
  flight.reference=bests[w.id]
  flight.bestPath=bestLine(w,flight.reference)
  flight.showBest=prefs.ghost
  try{
    const url=new URL(location.href)
    if(w.first)url.searchParams.delete('seed')
    else url.searchParams.set('seed',w.id)
    if(url.href!==location.href)history.replaceState(null,'',url.href)
  }catch{}
  announceMode()
}
function home(){
  mode='title';stack=[];keys.clear();flight=null;previous=0
  if(view.w!==current)view.load(current)
  announceMode()
}
function push(screen){
  if(mode===screen)return
  keys.clear();stack.push(mode);mode=screen
  rotating.focus=false
  if(mode==='routes'){
    let i=atlas.indexOf(current)
    rotating.selected=i<0?4:i
    rotating.seedText=i<0?current.id:''
    rotating.choice=current
  }
  announceMode()
}
function pop(){
  clearPreview()
  keys.clear();mode=stack.pop()||'title';previous=0;rotating.focus=false
  announceMode()
}
function randomRoute(){
  const a=crypto.getRandomValues(new Uint32Array(2))
  return lookup('AIR-'+a[0].toString(36).toUpperCase().slice(0,5))
}
function clearPreview(){
  clearTimeout(previewTimer)
  rotating.pending=false
}
function select(i){
  clearPreview()
  rotating.focus=false
  if(i>3){
    rotating.focus=true
    rotating.selected=4;rotating.choice=lookup(rotating.seedText)
  }else{
    rotating.selected=i
    rotating.choice=atlas[i]
  }
  announceMode()
}
function act(id){
  if(!id)return
  if(id==='ghost'){
    prefs.ghost=!prefs.ghost
    if(flight)flight.showBest=prefs.ghost
    persist()
    announce('Best flight ghost '+(prefs.ghost?'on':'off'))
  }
  if(id==='sound'||id==='music'||id==='invert'){
    if(id==='sound')prefs.on=!prefs.on
    if(id==='music')prefs.music=!prefs.music
    if(id==='invert')prefs.invert=!prefs.invert
    sound.open();sound.set(prefs.on,prefs.music);persist()
    announce(id==='invert'?'Pitch '+(prefs.invert?'inverted':'normal'):(id==='music'?'Music '+(prefs.music?'on':'off'):'Sound '+(prefs.on?'on':'off')))
  }
  if(id==='fullscreen'){
    const promise=document.fullscreenElement?document.exitFullscreen?.():document.documentElement.requestFullscreen?.()
    promise?.catch(()=>announce('Use the browser menu to enter full screen.'))
  }
  if(id==='launch'||id==='retry'){start();return}
  if(id==='go'){
    if(rotating.pending)select(4)
    if(rotating.choice)start(rotating.choice)
    return
  }
  if(id==='next'){
    const i=atlas.indexOf(current)
    start(i>=0&&i<3?atlas[i+1]:randomRoute());return
  }
  if(id==='back'||id==='resume')pop()
  if(id==='pause'||id==='routes'||id==='controls')push(id)
  if(id==='home')home()
  if(id==='random'){
    clearPreview()
    const w=randomRoute()
    if(!w){announce('Try another seed.');return}
    rotating.seedText=w.id;rotating.choice=w;rotating.selected=4;rotating.focus=false
    announceMode()
  }
  if(id==='seed'){
    if(rotating.selected!==4||!rotating.focus)rotating.seedText=''
    select(4)
  }
  if(id.startsWith('select'))select(Number(id.at(-1)))
  if(id==='drop'||id==='rewind'){
    if(mode==='play'){
      if(id==='drop'&&flight.lock)flight.throw()
      if(id==='rewind'&&flight.notice)flight.rewind()
    }
    return
  }
  sound.event('click')
}
function point(e){
  const w=screen.getBoundingClientRect()
  layout.pointer=[(e.clientX-w.left)*layout.W/w.width,(e.clientY-w.top)*layout.H/w.height]
  return layout.hit(...layout.pointer)
}
screen.addEventListener('pointermove',point)
screen.addEventListener('pointerleave',()=>layout.pointer=[-99,-99])
screen.addEventListener('click',e=>{screen.focus();act(point(e))})
function setSeed(s){
  // Only survey the completed seed. Enter always commits immediately,
  // even while the preview is waiting for the last keystroke.
  clearPreview()
  rotating.seedText=normalizeSeed(s)
  rotating.selected=4;rotating.focus=true;rotating.choice=null
  if(!rotating.seedText){announceMode();return}
  rotating.pending=true
  previewTimer=setTimeout(()=>select(4),148)
}
window.addEventListener('paste',e=>{
  if(mode!=='routes')return
  e.preventDefault();setSeed(e.clipboardData.getData('text/plain'))
})
function down(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return
  const k=e.code
  if(['Space','Tab','Enter','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Backspace'].includes(k))e.preventDefault()
  if(e.repeat&&k!=='Backspace')return
  if(mode==='routes'){
    if(k==='Escape'){act('back');return}
    if(e.key==='?'||k==='Slash'&&e.shiftKey){act('random');return}
    if(k==='Enter'||k==='NumpadEnter'||k==='Space'){act('go');return}
    if(k==='Backspace'){setSeed(rotating.seedText.slice(0,-1));return}
    if(k==='Tab'||k==='ArrowDown'||k==='ArrowUp'){
      const s=(rotating.selected+(k==='ArrowUp'||e.shiftKey?4:1))%5
      select(s);sound.event('click');return
    }
    if(e.key&&/^[a-z0-9-]$/i.test(e.key)){
      setSeed((rotating.focus?rotating.seedText:'')+e.key);return
    }
    return
  }
  if(k==='KeyM'){act('sound');return}
  if(k==='KeyG'){act('ghost');return}
  if(k==='KeyB'){act('music');return}
  if(k==='KeyF'){act('fullscreen');return}
  if(k==='Tab'){act('routes');return}
  if(mode==='controls'){
    if(['Escape','KeyH','Space','Enter'].includes(k))act('back')
    if(k==='KeyI')act('invert')
    return
  }
  if(k==='KeyH'){act('controls');return}
  if(mode==='pause'){
    if(['KeyP','Escape','Enter','Space'].includes(k))act('resume')
    if(k==='KeyR')act('retry')
    return
  }
  if(k==='KeyR'){act('retry');return}
  if(mode==='title'){
    if(['Space','Enter','NumpadEnter'].includes(k))act('launch')
    return
  }
  if(flight.done){
    if(k==='Enter'||k==='NumpadEnter')act('next')
    if(k==='Space'&&flight.impact.age>.71)act('retry')
    if(k==='Escape')act('home')
    return
  }
  if(k==='Escape'||k==='KeyP'){act('pause');return}
  if(k==='Space'){
    if(flight.notice)flight.rewind()
    else flight.throw()
  }
  keys.add(k)
}
window.addEventListener('keydown',down)
window.addEventListener('keyup',e=>keys.delete(e.code))
function onBlur(){
  keys.clear()
  if(mode==='play'&&!flight.done)push('pause')
}
window.addEventListener('blur',onBlur)
document.addEventListener('visibilitychange',()=>{if(document.hidden)onBlur()})
$('scene').addEventListener('webglcontextlost',e=>{
  e.preventDefault();contextLost=true;onBlur()
  announce('Graphics interrupted. Waiting for your browser to restore them.')
})
$('scene').addEventListener('webglcontextrestored',()=>{
  contextLost=false;previous=0;view.frame=0;resize();announceMode()
})
function show(dt=STEP){
  layout.start()
  if(!flight){
    postcard(view,launch(current),attract,dt)
    if(mode==='title')layout.menu(current,prefs,attract)
  }else{
    // Menus use a separate canvas. Hold the last GPU frame while a
    // flight is paused, including while inspecting the wind chart.
    if(mode==='play'||resized||reset||!view.frame)view.draw(flight.p,dt,playTime,{run:flight,reset})
    resized=false
    reset=false
    if(mode==='play')layout.hud(view,flight,prefs,playTime,record)
  }
  if(mode==='pause')layout.pause(current,prefs,flight)
  if(mode==='controls')layout.controls(prefs)
  if(mode==='routes')layout.routes(rotating)
  layout.end()
  count++
}
function sampleKeys(){
  input.turn=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'))
  input.pitch=(prefs.invert?-1:1)*(Number(keys.has('ArrowDown')||keys.has('KeyS'))-Number(keys.has('ArrowUp')||keys.has('KeyW')))
}
function step(dt,elapsed=dt){
  if(!flight)attract+=dt
  if(mode==='play'){
    sampleKeys()
    carry+=elapsed
    while(carry>=STEP-1e-9){
      const scale=flight.scale()
      if(carry<STEP/scale-1e-9)break
      flight.tick(input);carry-=STEP/scale
    }
    playTime+=dt
  }
  const playing=mode==='play'
  show(playing||!flight?dt:0)
  if(flight)sound.tick(flight,playing,view.paints.uniforms,view.town.decor)
  else if(sound.air)sound.tick({p:{speed:9,lift:0,bank:0,load:0,skim:0},state:'menu'},false)
}
// The camera and the sound mix keep the original frame duration.
const frameClock=new FrameClock()
function frame(t){
  if(!manual&&!contextLost){
    const dt=clamp((t-(previous||t))/1000,0,.1)
    step(dt,frameClock.advance(dt,!previous))
  }
  previous=t;requestAnimationFrame(frame)
}
if(TEST_BUILD)window.dev={v:view,sound,step,show,keys,log,down,act,start,hold:()=>manual=true,live:()=>manual=false,get flight(){return flight},get w(){return current},
  info:()=>({mode,id:current.id,stime:playTime,count,p:flight?.p,state:flight?.state,clock:flight?.clock,cue:flight?.cue,points:flight?.points,log}),
  run(sec,which='courier',pose){
    manual=true
    const p=launch(current)
    for(let i=0;i<Math.round(sec/STEP);i++)fly(p,{turn:0,pitch:0},current,STEP,feels[which])
    view.draw(p,STEP,p.t,{pose,reset:true});layout.start()
  }}
Promise.all(['400 130px Script','800 30px Sans','1000 40px Sans','770 40px Serif'].map(s=>document.fonts.load(s))).finally(()=>{
  show()
  $('loading').remove();screen.focus()
  requestAnimationFrame(frame)
})
