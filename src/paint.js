import * as T from 'three'
import {paintTexture} from './draw.js'
import {rollers} from './harbor.js'
import {random,clamp,lerp,ease,PI} from './flight.js'

const shared=/* glsl */`
uniform sampler2D wash;
uniform float time, cloud, haze, dusk, marine, night, bright, front, lampsOn;
uniform vec3 solar,lunar;
uniform vec4 aircraft;
uniform vec4 quay[6],gallery;
uniform vec2 breeze;
uniform vec3 sun;
float sat(float v){return clamp(v,0.,1.);}
float field(vec2 q){return texture2D(wash,q).r;}
float grain(vec2 q){return texture2D(wash,q).g-.5;}
float hash2(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float brush(vec2 q){return texture2D(wash,q).b;}
const vec3 PAPER=vec3(1.,.975,.865);
const vec3 VEIL=vec3(.996,.977,.916);
const vec3 BLUE=vec3(.27,.627,.747);
#define MIST (mix(mix(vec3(.81,.886,.86)+vec3(-.057,.018,.051)*marine,vec3(1.,.749,.599),dusk),vec3(.496,.476,.704),night))
// Shade the sea and land with the same wind-driven front projected over
// the sunlit hills. Keep all brush coordinates in physical world space.
float sunbreak(vec3 p){
  vec2 wind=vec2(2.03,-1.73)+breeze;
  vec2 u=(p.xz-p.y*sun.xz/max(.33,sun.y)-time*wind)*.00242;
  float shape=field(u+vec2(.63,front));
  float edge=field(u*2.73+vec2(.33,-front));
  return smoothstep(.269,.651,.726*shape+.328*edge);
}
// The shadow is a projection of the two triangular wings onto the live
// surface below, with the penumbra spreading as the aircraft gains height.
float gliderShadow(vec3 P){
  float h=aircraft.y-P.y;
  if(h<.5||h>50.)return 0.;
  vec2 q=P.xz-aircraft.xz+sun.xz*h/sun.y;
  float a=aircraft.w;
  vec2 d=mat2(cos(a),sin(a),sin(a),-cos(a))*q;
  float sep=max(abs(d.x)*1.8+d.y-3.51,abs(d.x)*.148-d.y-1.55);
  return (1.-smoothstep(-.2,.17+h*.047,sep))*.35*(1.-smoothstep(3.,47.,h));
}
vec3 atmosphere(vec3 col, float dist, float y){
  float t=sat((dist-12.)*.00175*haze);
  float f=1.-exp(-t*(1.86+t*1.25));
  vec3 indigo=mix(vec3(.32,.587,.747)+vec3(-.055,-.07,.056)*marine,vec3(.51,.421,.636),dusk);
  indigo=mix(indigo,vec3(.186,.201,.408),night);
  vec3 fog=mix(indigo,MIST,smoothstep(.414,1.156,t+(.062-y*.0016)));
  col=mix(col,fog,f);
  return mix(col,VEIL,cloud*(.5+.5*smoothstep(9.,70.,dist)));
}
`
const vertexShader=/* glsl */`
attribute vec3 ink;
attribute float kind;
varying vec3 pigment,P;
varying vec2 st;
varying float material;
void main(){
  vec4 v=modelMatrix*vec4(position,1.);
  P=v.xyz;
  pigment=ink;
  st=uv;
  material=kind;
  gl_Position=projectionMatrix*viewMatrix*v;
}`
const fragmentShader=shared+/* glsl */`
uniform sampler2D lightMap;
uniform mat4 sunMatrix;
uniform sampler2D previousMap;
uniform mat4 previousSun;
uniform float shadowBlend;
uniform float mapScale;
uniform vec4 parcelPos;
uniform vec4 companion;
uniform vec4 celebration;
varying vec3 pigment,P;
varying vec2 st;
varying float material;
float visibility(sampler2D map,mat4 matrix,vec3 N,vec2 q){
  vec3 s=(matrix*vec4(P+N*.12,1.)).xyz*.5+.5;
  float fringe=max(abs(s.x-.5),abs(s.y-.5));
  if(fringe>.499)return 1.;
  float depth=s.z-.00007;
  vec2 d=vec2(.48,.21)/mapScale;
  vec2 j=(texture2D(wash,q*.272).ga-.5)*1.1/mapScale;
  float shadow=step(depth,texture2D(map,s.xy+d+j).x)
              +step(depth,texture2D(map,s.xy-d+j).x)
              +step(depth,texture2D(map,s.xy+vec2(d.y,-d.x)).x)
              +step(depth,texture2D(map,s.xy+vec2(-d.y,d.x)).x);
  return mix(shadow*.25,1.,smoothstep(.424,.495,fringe));
}
float light(vec3 N,vec2 q){
  float lit=visibility(lightMap,sunMatrix,N,q);
  if(shadowBlend>.998)return lit;
  return mix(visibility(previousMap,previousSun,N,q),lit,shadowBlend);
}
float rectBorder(vec2 uv){
  vec2 a=min(uv,1.-uv);
  return min(a.x,a.y);
}
void main(){
  vec3 N=normalize(cross(dFdx(P),dFdy(P)));
  vec3 ray=P-cameraPosition; float dist=length(ray);
  bool cap=abs(N.y)>.68;
  vec2 q=cap?P.xz:(abs(N.x)>.72?vec2(P.z,P.y):P.xy);
  vec4 daub=texture2D(wash,q*.061+vec2(.15,.89));
  float gran=texture2D(wash,q*.36).g-.5;
  float edge=max(0.,rectBorder(st));
  float bleed=daub.r-.5;
  float a=dot(N,sun);
  float daylightAmount=light(N,q);
  float direct=smoothstep(-.06,.11,a)*daylightAmount;
  int m=int(material+.5);
  vec3 base=pigment;
  float rough=.53;
  float ao=1.;
  if(m==1){
    // Limewash thins towards the sun. Damp pigment accumulates at the eaves.
    float seams=max(0.,1.-st.y);
    ao-=.26*exp(-seams*27.)+.11*exp(-max(0.,st.y)*11.)+.085*exp(-max(0.,edge)*43.);
    ao-=.07*smoothstep(.55,.87,brush(q.yx*.018))*(1.-smoothstep(.08,.5,seams));
    base=mix(base,vec3(1.,.91,.73),.17*daub.r);
    rough=1.24;
  }else if(m==2){
    vec2 tiles=st*vec2(2.97,1.91)+daub.rg*vec2(.164,.065);
    float row=floor(tiles.y);
    float groove=sin(tiles.x*6.28318);
    float tile=hash2(floor(tiles));
    float edgeTile=fract(tiles.y);
    float f=1.-smoothstep(.21,.87,max(fwidth(tiles.x),fwidth(tiles.y)));
    float sheaf=mix(.83,1.06,field(q*.165));
    base=mix(base,vec3(1.,.676,.365),.35*sheaf*smoothstep(.33,.87,daub.r));
    base+=vec3(.08,.086,.042)*f*(tile-.5);
    ao=1.+(.07*groove-.201*smoothstep(.6,.99,-groove)-.198*smoothstep(.77,.99,edgeTile)+.1*smoothstep(.76,.94,groove))*f;
    ao-=.16*exp(-max(0.,st.y)*6.);
    rough=1.23;
  }else if(m==3){
    vec2 brick=st*vec2(.68,1.4)+daub.rg*.21;
    brick.x+=floor(brick.y)*.5;
    float mortar=rectBorder(fract(brick));
    ao= .94+.105*hash2(floor(brick))-.135*(1.-smoothstep(.0,.084,mortar))*(1.-smoothstep(.25,.95,fwidth(brick.y)));
    base=mix(base,vec3(.518,.571,.565),.24*(1.-daub.r));
    rough=1.95;
  }else if(m==4){
    rough=1.65;
    base+=vec3(.081,.103,.014)*smoothstep(.45,.81,daub.g+bleed*.45);
    base=mix(base,base*vec3(.69,.83,1.06),1.-smoothstep(.1,.56,daub.r));
  }else if(m==5){
    base+=vec3(.08,.146,.18)*st.y;
    ao-=.38*exp(-edge*12.);
  }else if(m==6){
    ao=.93+.12*daub.b;
  }else if(m==7||m==12||m==22){
    // Streaks and quartz seams follow the fractures of the cliffs.
    vec2 rock=vec2(q.x+q.y*.21,q.y*.46);
    float crack=field(rock*.128), scratch=brush(rock.yx*.032+vec2(bleed*.04));
    float seam=smoothstep(.69,.88,crack+.2*scratch);
    float strata=sin((P.y+.186*q.x)*2.23+7.*(crack-.5)+daub.g*.49);
    float wet=1.-smoothstep(.96,2.29,P.y-.52*sin(q.x*1.6+time*.77)+bleed);
    if(m==22){
      // Broken ochre ledges and thyme-green shelves come out of the
      // blue underpainting when a courier crosses the outer bay.
      float slope=abs(N.y);
      float soil=smoothstep(.32,.696,slope+bleed*.52+.158*scratch)*smoothstep(2.,6.,P.y);
      float line=sin(.74*P.y+2.1*crack+.157*q.x);
      vec3 chalk=mix(vec3(.563,.491,.422),vec3(.989,.826,.626),.4+.26*line+.31*daub.r);
      vec3 green=mix(vec3(.193,.387,.286),vec3(.684,.698,.304),.286*scratch+.731*daub.r);
      base=mix(base,mix(chalk,green,soil),.928*(1.-smoothstep(87.,274.,dist)));
    }
    float vein=field(vec2(q.y*.004,q.x*.03)+.021*daub.g);
    ao-=.103*smoothstep(.79,.99,strata)*smoothstep(.34,.77,vein);
    float faultField=field(vec2(q.x*.041+.124*crack,(P.y+.22*q.x)*.17));
    float flake=smoothstep(.492,.625,faultField+scratch*.21)*smoothstep(.39,.743,vein);
    base=mix(base,vec3(.95,.848,.676),.269*flake);
    float crevice=1.-smoothstep(.0,.036,abs(faultField+.15*scratch-.681));
    ao-=.146*crevice*smoothstep(.296,.77,vein)*(1.-smoothstep(27.,73.,dist));
    base=mix(base,vec3(.27,.44,.353),smoothstep(.63,.79,vein+.08*scratch)*.73);
    base-=wet*vec3(.121,.094,.051);
    base=mix(base,base*vec3(.82,.86,.97),seam*.75);
    base+=vec3(.092,.071,.055)*(scratch-.5);
    base=mix(base,vec3(.318,.489,.523),.64*(1.-smoothstep(.6,5.+bleed*2.,P.y)));
    if(m==12)base=mix(base,vec3(.246,.39,.364),smoothstep(.47,.69,daub.r+N.y*.093)*.52);
    rough=1.72;
  }else if(m==8){
    base=mix(base,PAPER,step(.57,fract(st.x*1.12)));
  }else if(m==9){
    // Fiber, pressed folds and a few flecks of exposed stock on the airframe.
    rough=.94;
    ao=1.-.151*exp(-edge*71.)-.052*exp(-edge*13.);
    float tooth=grain(q*.77);
    base=mix(base,base*vec3(.89,.92,.953),.53+.97*tooth);
    base-=.053*smoothstep(.61,.95,daub.b+bleed*.19);
    direct=max(direct,.073+.649*daylightAmount);
  }else if(m==10){
    float r=length((st-.5)*2.);
    float angle=atan(st.y-.5,st.x-.5);
    float motif=floor((material-10.)*16.+.5);
    float stroke=max(.003,.79*fwidth(r));
    float white=1.-smoothstep(.033,.035+stroke,abs(r-.67+bleed*.019));
    white=max(white,1.-smoothstep(.007,.008+stroke,abs(r-.49)));
    float border=step(.5,fract(9.*(st.x+st.y)));
    // Every address keeps the clear gold center. Set a local pattern
    // into the outer band in blue glaze, the color of unpainted paper,
    // and brass. Each tile catches a slightly different splash of sun.
    float glaze=0.;
    if(motif==1.){
      glaze=1.-smoothstep(.013,.015+stroke,abs(r-.576-.031*sin(angle*21.)));
      border=step(.48,fract(8.*(st.x-st.y)));
    }else if(motif==2.){
      vec2 rays=vec2(abs(r-.582)*12.,abs(fract(angle*4.456)-.5)*1.48);
      glaze=1.-smoothstep(.53,.54+stroke*12.,rays.x+rays.y);
      border=step(.49,fract(13.*(st.x+st.y)));
    }else if(motif==3.){
      float scallop=abs(r-.557-.041*abs(sin(12.*angle)));
      glaze=1.-smoothstep(.009,.012+stroke,scallop);
      border=step(0.,sin(48.*angle));
    }else if(motif==4.){
      glaze=step(.68,cos(24.*angle))*(1.-smoothstep(.021,.025+stroke,abs(r-.582)));
      border=step(.5,fract(6.*(st.x-st.y)));
    }
    base=mix(base,vec3(.248,.712,.837),glaze*.79);
    white=max(white,smoothstep(.915,.925+stroke,r)*border);
    base=mix(base,PAPER,white);
    base=mix(base,vec3(.987,.65,.176),1.-smoothstep(.175,.182,r));
    vec2 ceramic=st*36.+.036*daub.rg;
    float bevel=1.-smoothstep(.008,.046+fwidth(ceramic.y),rectBorder(fract(ceramic)));
    float tile=hash2(floor(ceramic));
    base+=vec3(.042,.061,.059)*(.9*tile+.8*bevel-.489)*(1.-smoothstep(29.,84.,dist));
    direct=max(direct,.79);
  }else if(m==11){
    rough=1.02;
  }else if(m==13){
    float line=fract(st.y*12.+.06*daub.r);
    float blades=mix(.83,1.13,smoothstep(0.,.95,line));
    float frame=step(edge,.088);
    ao=mix(1.,blades,1.-smoothstep(.039,.11,fwidth(st.y)));
    ao=mix(ao,1.15,frame);
    ao-=.18*exp(-abs(edge-.091)*111.);
    base+=vec3(.025,.04,.041)*daub.b;
  }else if(m==14||m==15||m==16){
    vec2 bars=abs(fract(st*vec2(2.,3.))-.5);
    base+=vec3(.048,.096,.144)*st.y+vec3(.019,.052,.072)*smoothstep(.41,.56,st.x*.7+st.y-.54);
    float narrow=1.-smoothstep(.029,.116,fwidth(st.x));
    float frame=smoothstep(.431,.49,max(bars.x,bars.y));
    if(m==16){
      float drape=.09+.18*smoothstep(.025,.63,abs(st.y-.47));
      float linen=1.-smoothstep(drape-.012,drape+.019,min(st.x,1.-st.x));
      base=mix(base,vec3(.764,.617,.493)*(.84+.16*sin(st.x*49.)),linen*narrow);
    }
    if(m==15)base=mix(base,vec3(.78,.396,.161)+.225*(1.-st.y),dusk);
    base=mix(base,vec3(.97,.883,.722),narrow*frame*.92);
    ao-=.38*exp(-edge*12.);
  }else if(m==17){
    base=vec3(1.,.84,.291)+.128*vec3(daub.r);
    direct=1.;
  }
  // Warm sun and cool reflected light are mixed before the distance washes.
  float up=N.y*.5+.5;
  vec3 lit=base*vec3(1.085,1.012,.90)*(.88+.22*max(0.,a))+vec3(.034,.026,.028);
  vec3 shade=base*mix(vec3(.37,.427,.539),vec3(.591,.637,.767),up)+vec3(.061,.103,.18);
  float lightGap=sunbreak(P);
  lit=mix(lit,base*vec3(1.21,.842,.55)*(.909+.27*max(0.,a))+vec3(.129,.066,.043),dusk);
  shade=mix(shade,base*vec3(.496,.387,.535)+vec3(.138,.087,.188),dusk);
  lit+=marine*vec3(-.024,.013,.058);
  lit+=vec3(.061,.041,.019)*lightGap;
  vec3 color=mix(shade,lit,direct*bright*(.52+.48*lightGap));
  color*=.955+.08*bright;
  vec3 blueHour=base*mix(vec3(.262,.29,.491),vec3(.467,.546,.728),up)
               +vec3(.047,.075,.17)+direct*vec3(.209,.097,.082);
  color=mix(color,blueHour,night);
  if(m==14||m==15||m==16){
    // Individual windows light in sequence. The print of the curtains and
    // sash remains legible against the warm light behind the glazing.
    float household=fract(material)*2.46;
    float threshold=m==15?.104+household*.531:m==16?.384+household*.823:.397+household*.79;
    float lamp=smoothstep(threshold-.065,threshold+.065,lampsOn);
    vec2 bar=abs(fract(st*vec2(2.,3.))-.5);
    float sash=smoothstep(.421,.464,max(bar.x,bar.y))*(1.-smoothstep(.03,.21,fwidth(st.x)));
    float fringe=(m==16?.69:1.)+.13*sin(household*93.)+.05*sin(time*1.23+household*42.);
    float bulb=1.-smoothstep(.069,.533,length(st-vec2(.5,.67)));
    vec3 amber=mix(vec3(1.04,.664,.272),vec3(1.06,.907,.576),bulb+.23*household);
    color=mix(color,amber*fringe,lamp*(1.-sash*.73));
    color+=vec3(.21,.096,.031)*bulb*lamp;
    ao=mix(ao,1.,.53*lamp);
  }
  if(m==18){
    vec3 sunward=normalize(sun-normalize(ray));
    float wet=pow(sat(dot(N,sunward)),14.);
    float rim=pow(1.-abs(dot(N,normalize(ray))),3.);
    color=mix(color,base,.66)+vec3(.85,.941,.978)*(.81*wet+.42*rim);
    rough=.26;
  }
  if(m==17)color=mix(color,vec3(1.,.913,.61),.69+.27*lampsOn);
  if(m==21)color=mix(color,vec3(1.,.893,.599),.877*smoothstep(.16,.645,lampsOn));
  if(m==19){
    // Daylight filters through both sides of the fabric. At dusk the
    // light from a burner comes and goes near the throat.
    float facing=.53+.33*dot(N,sun);
    float flame=smoothstep(.38,.93,sin(time*1.87+floor(P.z*.005)));
    float warmth=dusk*(.12+.46*flame)*(1.-smoothstep(90.,114.,P.y));
    color=mix(color,base*(.851+.25*facing)+vec3(.099,.078,.048),.7)
         +vec3(1.,.58,.13)*warmth;
  }
  if(m==10){
    color=mix(color,base,.57+night*.21);
    // The falling parcel projects an independent shadow on the mosaic.
    float h=max(0.,parcelPos.y-P.y);
    vec2 sep=P.xz-parcelPos.xz+sun.xz*h/sun.y;
    float shade=1.-smoothstep(.26,.62+.046*h,length(sep));
    float contact=1.-smoothstep(.11,.91,length(P.xz-parcelPos.xz));
    color*=1.-parcelPos.w*(shade*.39*(1.-smoothstep(1.,19.,h))+.32*contact*(1.-smoothstep(.31,1.4,h)));
    vec2 tail=vec2(sin(companion.z),-cos(companion.z));
    vec2 paws=P.xz-companion.xy;
    float softness=length(paws-.41*dot(paws,tail)*tail);
    color*=1.-.57*companion.w*(1.-smoothstep(.076,.717,softness));
    if(celebration.w>=0.&&celebration.w<1.46){
      float spread=length(celebration.xz-P.xz);
      float radius=celebration.w*15.31;
      float sparkle=1.-smoothstep(.072,1.38,abs(spread-radius+.52*hash2(floor(st*36.))));
      color=mix(color,vec3(1.,.835,.372),sparkle*.684*(1.-smoothstep(7.5,17.,spread)));
    }
  }
  color*=1.-gliderShadow(P);
  color*=ao;
  float noise=bleed*.104+(daub.b-.5)*.071+(daub.g-.5)*.11+gran*.108;
  color+=rough*noise*vec3(1.,.923,.755);
  color=mix(color,PAPER,smoothstep(.84,1.,daub.g+bleed*.21)*.43*direct*rough);
  if(m==9)color=mix(color,base,.48+.18*night)+.061*bleed+.065*gran;
  if(m==20)color=mix(color,base,.37+.32*night);
  if(m==9||m==20){
    float rim=pow(1.-abs(dot(N,normalize(ray))),3.);
    color+=rim*vec3(.16,.122,.064)*(dusk+.6*night);
    float shelter=(1.-daylightAmount)*(.79-.39*night);
    color*=mix(vec3(1.),vec3(.788,.877,1.018),shelter);
    if(P.y<16.){
      float tide=field(P.xz*.159+vec2(.0,.316*time))*(1.-smoothstep(2.,16.,P.y));
      color+=vec3(.006,.092,.134)*tide;
    }
  }
  // Bounce from the brass sconces and the row of bulbs above the mosaic.
  // Gallery coordinates put the warm center directly under the awning.
  if(lampsOn>.08&&dist<122.){
    vec3 toLamp=P-gallery.xyz;
    float awning=0.;
    if(abs(toLamp.z)<gallery.w+6.&&abs(toLamp.x)<14.){
      float d=max(0.,abs(toLamp.z)-gallery.w+.82);
      vec3 v=vec3(toLamp.x,toLamp.y*1.11,d);
      float ribbon=.863+.137*cos(toLamp.z*4.43+sin(toLamp.z*.76));
      awning=ribbon/(1.+dot(v,v)*.149);
      awning*=(1.-smoothstep(1.,4.,toLamp.y))*smoothstep(-5.6,-2.83,toLamp.y);
    }
    float amber=0.;
    for(int i=0;i<6;i++){
      vec3 offset=quay[i].xyz-P;
      float d2=dot(offset,offset);
      amber+=quay[i].w*(.49+.51*sat(dot(N,offset)*inversesqrt(d2+.035)))*max(0.,1./(1.+.29*d2)-.022);
    }
    float bounce=(amber+awning)*(1.-smoothstep(87.,122.,dist))*smoothstep(.082,.649,lampsOn);
    color+=vec3(.673,.329,.097)*bounce*(.657+.434*base.r+.241*daub.b);
  }
  // Reflected azure light bounces from the moving surface onto limestone
  // and damp quay walls. The effect drops away as the wing climbs.
  if((m==3||m==7||m==12||m==22)&&P.y<10.&&dist<91.){
    vec2 water=q*vec2(.071,.096)+vec2(.019,-.058)*time;
    float quiver=field(water+field(water.yx*1.53+.08*time)*.31);
    float glints=1.-smoothstep(.012,.082,abs(quiver-.554));
    color+=vec3(.031,.129,.16)*(.39+glints)*(1.-smoothstep(1.,10.,P.y))*(1.-smoothstep(34.,91.,dist));
  }
  color=min(color,vec3(1.,.994,.951));
  color=atmosphere(color,m==19?dist*.482:dist,P.y);
  gl_FragColor=vec4(color,1.);
}`

const skyVertex=/* glsl */`
varying vec3 dir;
void main(){
  vec4 screen=vec4(position.xy,1.,1.);
  dir=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
  gl_Position=screen;
}
`
const skyFrag=shared+/* glsl */`
varying vec3 dir;
// The brightest stars are tiny, cross-shaped breaks in the pigment.
float stars(vec2 angle,float density,float fraction){
  vec2 v=angle*density;
  vec2 tile=floor(v);
  float key=hash2(tile+3.71);
  vec2 d=abs(fract(v)-.21-.56*vec2(hash2(tile),hash2(tile.yx+12.)));
  float dotSize=.046+.039*hash2(tile+11.);
  float point=1.-smoothstep(.0,dotSize,length(d));
  point+=.65*(1.-smoothstep(.0,.21*density/36.,max(d.x,d.y)))*(1.-smoothstep(.0,.023,min(d.x,d.y)));
  return point*step(fraction,key)*(.78+.183*sin(63.*key+time*(1.09+.91*key)));
}
void main(){
  vec3 V=normalize(dir);
  vec2 p=(V.xz+vec2(.0007*time,0.)) / max(.18,.56+V.y);
  float a=field(p*.54),q=brush(p*.179+vec2(a*.02));
  float g=grain(p*2.1);
  float h=sat((V.y+.028)*1.88+.044*(a-.5)+.038*(q-.5));
  float eye=sat(dot(V,solar));
  float glow=pow(eye,4.);
  float morningGlow=pow(sat(dot(V,normalize(vec3(.342,.168,-.91)))),4.);
  glow=mix(morningGlow,glow,.34+.66*dusk);
  vec3 low=mix(vec3(.922,.957,.89),vec3(1.,.94,.782),glow);
  vec3 top=mix(vec3(.102,.522,.815),vec3(.35,.696,.89),glow);
  top+=marine*vec3(-.034,-.101,.022);
  low+=marine*vec3(-.052,.018,.047);
  vec3 col=mix(low,top,pow(h,.67));
  vec3 morning=mix(vec3(1.,.605,.444),vec3(.223,.277,.552),smoothstep(.075,.74,V.y+.06*a));
  morning=mix(morning,vec3(1.,.842,.523),pow(glow,1.66)*.72);
  morning=mix(morning,vec3(1.,.871,.712),.51*(1.-smoothstep(-.015,.169,V.y)));
  vec2 br=V.xz*.5/max(.18,V.y+.66);
  morning+=vec3(.051,.067,.047)*(brush(br*.148)-.53);
  float sunDisk=smoothstep(.999029,.999233,eye+.00012*g);
  morning+=vec3(.32,.229,.094)*pow(eye,47.)+vec3(.16,.178,.171)*pow(eye,640.);
  morning=mix(morning,vec3(1.12,1.125,.98),sunDisk);
  col=mix(col,morning,dusk);
  col+=pow(eye,196.)*vec3(.144,.119,.061);
  col=mix(col,vec3(1.,.998,.899),sunDisk);
  // Cool indigo washes climb out of a rose-colored western horizon.
  float air=smoothstep(-.07,.47,V.y+.033*a+.041*q);
  vec3 afterglow=mix(vec3(.816,.478,.492),vec3(.239,.231,.537),smoothstep(.014,.252,V.y+.035*(a-.5)));
  afterglow=mix(afterglow,vec3(.027,.086,.244),air);
  afterglow+=vec3(.267,.103,.032)*pow(eye,9.);
  col=mix(col,afterglow,night);
  // Hold a bright, warm solar disk until it goes below the headland.
  // Blend away the yellow fringe first as more air lies along the ray.
  float horizonGlow=dusk*smoothstep(-.16,.036,solar.y)*(1.-smoothstep(.03,.284,solar.y));
  float fringe=pow(eye,58.)*horizonGlow;
  col=mix(col,vec3(1.,.429,.223),fringe*.38);
  col+=vec3(.565,.173,.038)*pow(eye,301.)*horizonGlow;
  col=mix(col,mix(vec3(1.04,1.,.897),vec3(1.17,.944,.601),horizonGlow),sunDisk*smoothstep(-.051,.006,solar.y));
  col+=.09*(a-.5)+.045*(q-.5)+.062*g;
  col=mix(col,PAPER,.44*smoothstep(.76,1.06,a*.75+q*.48)*h*(1.-night));
  if(night>.02){
    vec2 polar=vec2(atan(V.x,-V.z),asin(V.y));
    float points=stars(polar,23.,.859)+stars(polar,51.,.893)*.509;
    float rise=night*smoothstep(.006,.22,V.y);
    col+=vec3(.958,.914,.784)*points*rise;
    vec3 moon=lunar;
    float disk=length(V-moon);
    float cut=length(V-normalize(moon+vec3(-.019,.009,0.)));
    float crescent=(1.-smoothstep(.031,.0331,disk))*smoothstep(.028,.031,cut);
    float halo=exp(-13.4*disk);
    col+=vec3(.158,.244,.337)*halo*night;
    col=mix(col,vec3(1.042,1.013,.841),crescent*smoothstep(.27,.932,night));
  }
  col*=.759+.241*bright;
  col=mix(col,VEIL,cloud);
  gl_FragColor=vec4(col,1.);
}
`
// Tightly spaced in the foreground and progressively coarser out to the
// horizon. Centering this grid on the eye leaves the waves fixed in world
// space and avoids snapping or seams between levels of detail.
function seaGeometry(){
  const g=new T.PlaneGeometry(224,224,224,224).rotateX(-Math.PI*.5)
  const p=g.getAttribute('position')
  const curve=x=>x*.898+Math.sign(x)*Math.max(0,Math.abs(x)-61)**3.26*.00786
  for(let i=0;i<p.count;i++)p.setXYZ(i,curve(p.getX(i)),0,curve(p.getZ(i)))
  return g
}
const seaVertex=/* glsl */`
varying vec3 P;
varying vec2 slope;
uniform vec4 rollers[4];
uniform float time;
void main(){
  P=vec3(position.x+cameraPosition.x,0.,position.z+cameraPosition.z);
  float fade=1.-smoothstep(59.,165.,length(position.xz));
  slope=vec2(0.);
  for(int i=0;i<4;i++){
    vec4 wave=rollers[i];
    vec2 k=vec2(wave.x,-wave.y);
    float a=dot(P.xz,k)+time*wave.z;
    float h=wave.w*fade;
    P.y+=h*sin(a);
    slope+=k*(h*cos(a));
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const seaFrag=shared+/* glsl */`
varying vec3 P;
varying vec2 slope;
uniform vec4 waterLights[8];
uniform sampler2D shelf;
uniform mat4 sunMatrix;
uniform sampler2D lightMap;
uniform vec4 coastBounds;
uniform sampler2D previousMap;
uniform mat4 previousSun;
uniform float shadowBlend;
uniform sampler2D reflected;
uniform mat4 mirrorUV;
float shadowOnSea(sampler2D depth,vec3 uv,float blur){
  float border=max(abs(uv.x-.5),abs(uv.y-.5));
  if(border>.495)return 1.;
  float z=uv.z-.00062;
  vec2 p=vec2(.88,.45)*blur,r=vec2(-.49,.86)*blur;
  float mask=step(z,texture2D(depth,uv.xy+p).r)+step(z,texture2D(depth,uv.xy-p).r);
  mask+=step(z,texture2D(depth,uv.xy+r).r)+step(z,texture2D(depth,uv.xy-r).r);
  return mix(mask*.25,1.,smoothstep(.385,.495,border));
}
void main(){
  vec2 q=P.xz+slope*1.36;
  vec3 V=P-cameraPosition; float dist=length(V);
  vec2 uv=(q-coastBounds.xy)/coastBounds.zw;
  vec4 reef=texture2D(shelf,uv);
  float shoal=reef.r;
  vec2 roll=vec2(-time*.004,.0)-time*breeze*.0021;
  vec4 wash1=texture2D(wash,q*.008+roll*.11);
  float a=wash1.r;
  float b=field(q*.019+.035*a);
  vec2 angle=mat2(.954,.3,-.3,.954)*q;
  float ripples=brush(angle*.019+vec2(0.,time*.0095)+b*.058);
  float flash=brush(angle*.041+roll+vec2(.017*ripples,time*.005));
  float c=field(q*.062+roll);
  float shallows=smoothstep(.08,.98,shoal+b*.18);
  vec3 deep=mix(vec3(.033,.396,.658),vec3(.09,.668,.769),smoothstep(.035,.96,a*.7+b*.3));
  vec3 near=mix(vec3(.095,.682,.762),vec3(.332,.859,.782),smoothstep(.37,.88,b));
  deep+=marine*vec3(.009,-.059,.007);
  deep=mix(deep,mix(vec3(.14,.219,.446),vec3(.437,.469,.598),a),dusk);
  near=mix(near,vec3(.17,.62,.655),dusk);
  deep=mix(deep,mix(vec3(.028,.088,.256),vec3(.163,.241,.491),a),night);
  near=mix(near,vec3(.096,.488,.574),night);
  vec3 col=mix(deep,near,shallows);
  col+=.053*(c-.5)+.087*(ripples-.5)+.07*(wash1.g-.5);
  float sparkle=pow(sat(dot(normalize(V.xz),normalize(mix(solar.xz,lunar.xz,night)))),8.);
  float white=smoothstep(.862-.174*sparkle,.922-.11*sparkle,.57*ripples+.56*flash+.116*(c-.5));
  vec2 windUV=mat2(.778,.628,-.628,.778)*q;
  float streak=brush((windUV+vec2(0.,time*.26))*vec2(.031,.038)+b*.067);
  float fine=brush((angle+vec2(time*.69,0.))*vec2(.038,.077)+.049*vec2(flash,ripples));
  float scale=1.-smoothstep(58.,174.,dist);
  float glitter=smoothstep(.695,.82,.52*fine+.62*streak+.117*(c-.5))*scale;
  float caustic=(1.-smoothstep(.026,.057,abs(c+streak*.24-.71)))*scale*shallows;
  col+=vec3(.083,.097,.069)*caustic;
  // Reflected sky is broken by longer bars of indigo and warm shore pigment.
  vec4 reflection=texture2D(shelf,uv+(vec2(streak-.5,flash-.5)*18.+vec2(-11.,7.))/coastBounds.zw);
  float facing=smoothstep(.05,.95,reflection.g);
  vec3 shoreColor=mix(vec3(.094,.29,.439),vec3(.247,.681,.649),streak);
  col=mix(col,shoreColor,(.86-.47*flash)*facing);
  float scatterLight=smoothstep(9.,133.,dist);
  vec4 surface=vec4(P+vec3(ripples-.5,0.,streak-.5)*(1.+6.8*scatterLight),1.);
  vec3 shadeUV=(sunMatrix*surface).xyz*.5+.5;
  vec3 oldUV=(previousSun*surface).xyz*.5+.5;
  float blur=.00081+.00414*scatterLight;
  float lit=shadowOnSea(lightMap,shadeUV,blur);
  if(shadowBlend<.998)lit=mix(shadowOnSea(previousMap,oldUV,blur),lit,shadowBlend);
  lit=mix(lit,1.,.706*scatterLight+.254*night);
  col=mix(col,vec3(.062,.253,.416),.451*(1.-lit));
  col+=vec3(.24,.081,.041)*facing*max(0.,streak*.6+flash*.4-.56)*3.;
  float end=shoal+.092*(c-.5)+.072*(flash-.5);
  float foam=smoothstep(.953,.987,end)*(.57+.51*streak);
  float scallop=.046*sin(time*1.7+q.y*.069+6.7*b);
  float curl=shoal+.104*c+.042*streak+scallop;
  foam+=.85*(1.-smoothstep(.0,.037,abs(curl-1.008)));
  foam+=smoothstep(.34,.68,ripples)*(1.-smoothstep(.0,.016,abs(curl-.92)));
  foam+=smoothstep(.43,.86,flash)*(1.-smoothstep(.0,.062,abs(curl-.974)));
  // Sample a second, low-resolution view reflected in the sea. The
  // discontinuous strokes stay attached to the waves as the camera turns.
  vec4 mp=mirrorUV*vec4(P,1.);
  vec2 uvR=mp.xy/mp.w*.5+.5;
  vec2 dab=vec2(flash+fine*.39-.695,ripples+streak*.58-.79);
  uvR+=dab*vec2(.052,.108)+.015*(c-.5)+slope*.231;
  vec4 mir=texture2D(reflected,uvR);
  float edgeFade=smoothstep(0.,.043,min(min(uvR.x,1.-uvR.x),min(uvR.y,1.-uvR.y)));
  float grazing=1.-smoothstep(.135,.83,abs(V.y)/dist);
  float opacity=mix(.172,.491,grazing)*(.57+.72*streak)*edgeFade;
  col=mix(col,mir.rgb*vec3(.78,.87,.977)+vec3(.041,.069,.088),opacity*mir.a);
  float path=pow(sat(dot(normalize(V.xz),normalize(solar.xz))),13.);
  float fire=path*grazing*dusk*(1.-night);
  float panel=smoothstep(.282,.87,(flash+ripples+streak)*.329)*fire;
  col+=vec3(1.02,.499,.208)*panel;
  col=mix(col,vec3(1.,.88,.534),fire*smoothstep(.528,.772,flash*.64+streak*.54));
  float clear=sunbreak(P);
  col*=mix(vec3(.76,.84,.939),vec3(1.081,1.069,1.027),clear*bright);
  // Reflected windows stretch into broken vertical streaks. A trace of
  // blue-green light catches the foam where the tide meets the stones.
  if(lampsOn>.045){
    float lantern=0.;
    for(int i=0;i<4;i++){
      float n=float(i);
      vec2 offset=vec2(.014*(c-.5)+n*(streak-.5)*.017,(n-1.5)*.069+.016*flash);
      vec4 sampleLight=texture2D(reflected,uvR+offset);
      float amber=smoothstep(.736,.977,sampleLight.r)*smoothstep(.058,.457,sampleLight.r-sampleLight.b);
      lantern+=amber*sampleLight.a;
    }
    col+=vec3(.69,.318,.105)*lantern*edgeFade*(.24+.81*flash)*lampsOn;
    // Mirror shore lamps along the line to the real light. Long, broken
    // ripples scatter their color much farther than the reflected geometry.
    vec2 look=normalize(V.xz);
    float painterly=smoothstep(.336,.819,.575*flash+.617*fine+.165*(c-.5));
    float amberStroke=0.;
    for(int i=0;i<8;i++){
      vec3 lamp=waterLights[i].xyz;
      vec2 gap=lamp.xz-P.xz;
      float along=dot(look,gap);
      float across=dot(vec2(-look.y,look.x),gap);
      float width=.961+max(0.,along)*.126;
      float stripe=abs(across+width*(1.969*(flash+streak*.41-.705)+slope.x*3.71))/width;
      float flare=1.-smoothstep(.011,1.15,stripe);
      float reach=clamp(lamp.y*length(look*dist)/max(2.,cameraPosition.y+lamp.y),3.,39.);
      float shine=smoothstep(-1.,.4,along)*(1.-smoothstep(.42*reach,reach+13.,along));
      amberStroke+=waterLights[i].w*flare*shine;
    }
    float stroke=amberStroke*smoothstep(.18,.741,lampsOn)*(.41+.62*grazing);
    col+=vec3(1.,.47,.101)*stroke*(.164+1.12*painterly*painterly);
    float moonpath=pow(sat(dot(normalize(V.xz),normalize(lunar.xz))),28.);
    col+=vec3(.33,.393,.487)*night*moonpath*grazing*smoothstep(.37,.932,flash*streak+.59*fine);
  }
  // The shoulders of each swell bounce a different patch of sky toward
  // the camera. Break its light into little bands with the pigment field.
  vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 reflectedSky=reflect(V/dist,normal);
  float lightSlope=dot(slope,normalize(sun.xz));
  float glass=smoothstep(.13,.41,reflectedSky.y+V.y/dist+.173*(flash-.46));
  float curlLight=smoothstep(.138,.283,P.y+.119*(streak-.5))*(1.-smoothstep(.635,.816,ripples));
  float glint=pow(sat(dot(reflectedSky,normalize(mix(solar,lunar,night)))),72.);
  col*=.985-.932*lightSlope+.219*P.y;
  col=mix(col,mix(vec3(.751,.934,.991),MIST,.474),.26*glass);
  col+=mix(vec3(.724,.946,.897),vec3(.139,.739,.914),night)*curlLight*(.121+.249*flash);
  col+=mix(vec3(.968,.673,.381),vec3(.517,.597,.814),night)*glint*lit*(.198+flash);
  col*=1.-gliderShadow(P);
  vec3 crest=mix(vec3(.933,1.,.961),vec3(1.,.843,.64),dusk);
  crest=mix(crest,mix(vec3(.291,.449,.704),vec3(.398,.986,.938),flash),night);
  col=mix(col,crest,sat(foam*.94+(.43+.57*clear)*white*.94+.96*glitter));
  col+=.064*sparkle+vec3(.06,.078,.031)*pow(clear,3.)*lit*white;
  vec2 wake=P.xz-aircraft.xz;
  if(night>.081&&aircraft.y<10.){
    vec2 f=vec2(sin(aircraft.w),-cos(aircraft.w));
    float along=-dot(f,wake);
    float fromLine=abs(dot(vec2(f.y,-f.x),wake));
    float plume=abs(fromLine-.49*along-1.621*(flash-.5));
    float wakeLight=(1.-smoothstep(.135,2.41,plume))*smoothstep(-1.,3.,along)*(1.-smoothstep(4.,21.,along));
    col+=vec3(.206,.792,.866)*wakeLight*night*(1.-smoothstep(2.,9.5,aircraft.y))*(.556+.8*ripples);
  }
  col=mix(col,mix(vec3(.586,.81,.853),vec3(.631,.427,.589),dusk),smoothstep(90.,620.,dist)*.58);
  col=atmosphere(col,dist,0.);
  col=mix(col,MIST,smoothstep(455.,1480.,dist));
  gl_FragColor=vec4(col,1.);
}
`
// Shared by the chart and renderer so the forecast always describes the
// exact light the player will fly through.
export function sunPath(id,r=random('palette/'+id)){
  return ({SOLE:'break',RIVA:'marine',LIMONE:'lemon',VESPRO:'vespers',SEAGLASS:'copper'})[id]
    ||r.pick(['marine','lemon','copper','vespers','alba','daybreak','vespers','alba','sirocco'])
}
export function paint(){
  const sun=new T.Vector3(.72,.91,.42).normalize()
  const size=2560
  const maps=[0,1].map(()=>new T.WebGLRenderTarget(size,size,{
    depthTexture:new T.DepthTexture(size,size,T.UnsignedIntType),
    minFilter:T.NearestFilter,magFilter:T.NearestFilter
  }))
  const tex=paintTexture()
  const uniforms={aircraft:{value:new T.Vector4(0,1000,0,0)},breeze:{value:new T.Vector2(1,0)},
    airspeed:{value:0},parcelPos:{value:new T.Vector4()},companion:{value:new T.Vector4(0,0,0,0)},
    celebration:{value:new T.Vector4(0,0,0,-1)},
    night:{value:0},bright:{value:1},front:{value:0},lampsOn:{value:0},hours:{value:9},
    gallery:{value:new T.Vector4()},quay:{value:Array.from({length:6},()=>new T.Vector4())},
    waterLights:{value:Array.from({length:8},()=>new T.Vector4())},
    solar:{value:new T.Vector3()},lunar:{value:new T.Vector3(.486,.168,-1).normalize()},
    marine:{value:0},dusk:{value:0},mirrorUV:{value:new T.Matrix4()},reflected:{value:null},wash:{value:tex},sun:{value:sun},time:{value:0},cloud:{value:0},haze:{value:1},
    previousMap:{value:maps[0].depthTexture},previousSun:{value:new T.Matrix4()},shadowBlend:{value:1},
    lightMap:{value:maps[0].depthTexture},sunMatrix:{value:new T.Matrix4()},mapScale:{value:size},shelf:{value:null},coastBounds:{value:new T.Vector4()}}
  const surfaces=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:T.DoubleSide})
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader:skyVertex,fragmentShader:skyFrag,depthWrite:false,depthTest:false}))
  sky.renderOrder=-100;sky.frustumCulled=false
  uniforms.rollers={value:rollers.map(v=>new T.Vector4(...v))}
  const sea=new T.Mesh(seaGeometry(),new T.ShaderMaterial({vertexShader:seaVertex,fragmentShader:seaFrag,uniforms}))
  sea.frustumCulled=false
  sea.renderOrder=1
  const ortho=new T.OrthographicCamera(-188,188,188,-188,5,1100)
  const depthMat=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
  const origin=new T.Vector3(9999,0,9999),lastSun=new T.Vector3()
  let lastStamp=-100,buffer=0
  function drawShadow(renderer,scene,center,force=false){
    const t=uniforms.time.value,age=t-lastStamp
    const moved=origin.distanceTo(center),turned=sun.distanceTo(lastSun)
    force=force||age<0||moved>62||turned>.16
    uniforms.shadowBlend.value=ease(0,.48,age)
    if(!force&&(age<.486||turned<.008&&moved<44))return
    // Transition between successive real depth maps. The sunlight and
    // pigment update every frame, the full town casts shadows twice a second.
    buffer=1-buffer
    const map=maps[buffer]
    uniforms.previousSun.value.copy(uniforms.sunMatrix.value)
    uniforms.previousMap.value=uniforms.lightMap.value
    uniforms.lightMap.value=map.depthTexture
    lastSun.copy(sun);lastStamp=t
    origin.copy(center)
    ortho.position.copy(center).addScaledVector(sun,535)
    ortho.lookAt(center);ortho.updateMatrixWorld()
    uniforms.sunMatrix.value.multiplyMatrices(ortho.projectionMatrix,ortho.matrixWorldInverse)
    scene.overrideMaterial=depthMat
    renderer.setRenderTarget(map)
    renderer.render(scene,ortho)
    renderer.setRenderTarget(null)
    scene.overrideMaterial=null
    uniforms.shadowBlend.value=force?1:0
    if(force){
      uniforms.previousSun.value.copy(uniforms.sunMatrix.value)
      uniforms.previousMap.value=uniforms.lightMap.value
    }
  }
  // Lighting evolves in course time. The coast, wind and weather fronts are
  // tied to the seed, so a retry reaches the same light at the same time.
  // The first route gets a quick shaft of sun. The longer arcs run from
  // first light to morning, across a change in weather, or into blue hour.
  let arc,span,baseMarine,phase
  function climate(w){
    const r=random('palette/'+w.id)
    arc=sunPath(w.id,r)
    baseMarine=w.first||w.id==='VESPRO'?0:w.id==='RIVA'?.94:r(.04,.63)
    span=w.first?17.13:Math.max(60,w.shortcut?.time||w.proof.time*.914)
    phase=r(.259,6.28)
    uniforms.breeze.value.set(w.wind.x,-w.wind.s)
    uniforms.front.value=w.first?.64:phase
    daylight(0)
  }
  function daylight(seconds){
    const u=clamp(seconds/span)
    const swell=Math.sin(PI*u)
    let warm=0,night=0,cool=baseMarine,bright=1,yaw=0,altitude=0
    if(arc==='break'){
      const breakAtArch=ease(.284,.602,u)
      warm=.14*ease(.38,1,u)
      cool=.36*ease(.411,.081,u)
      bright=.73+.27*ease(.039,.21,u)-.203*ease(.214,.358,u)+.203*breakAtArch
      if(seconds===0){cool=0;bright=1}
      yaw=2.1-.45*u;altitude=.829+.21*u
    }else if(arc==='lemon'||arc==='sirocco'){
      warm=(arc==='lemon'?.31:.557)*ease(.53,0,u)+.17*ease(.54,1,u)
      cool*=.39+.42*swell
      bright=.914+.086*ease(.1,.41,u)
      yaw=1.24+1.08*u;altitude=.515+swell*.44+.124*u
    }else if(arc==='marine'){
      warm=.068+.539*ease(.28,1,u)
      cool*=1.-.62*ease(.17,.74,u)
      bright=.84+.16*ease(.17,.416,u)-.188*ease(.46,.564,u)+.162*ease(.569,.672,u)
      yaw=2.07-1.51*u;altitude=.362+.535*ease(1.08,.109,u)
    }else if(arc==='alba'||arc==='daybreak'){
      warm=1.-.94*ease(.201,.923,u)
      night=(arc==='alba'?.893:.37)*ease(.346,-.086,u)
      cool*=.64+.34*u
      yaw=.145+1.321*u
      altitude=lerp(arc==='alba'?-.13:.053,.27,ease(-.132,.467,u))+.49*ease(.43,1,u)
    }else if(arc==='copper'){
      warm=.76+.24*ease(0,.362,u)
      night=.518*ease(.601,1.08,u)
      yaw=.739-.543*u
      altitude=.316-.271*u
      cool*=.32
    }else{
      warm=.567+.433*ease(-.02,.59,u)
      night=ease(.64,.983,u)
      cool*=.18
      yaw=.84-.715*u
      altitude=.366-.256*u-.211*ease(.66,.951,u)
    }
    const orb=uniforms.solar.value
    orb.set(Math.sin(yaw)*Math.cos(altitude),Math.sin(altitude),-Math.cos(yaw)*Math.cos(altitude))
    // Cloud fill takes over as low sunlight disappears behind the cliffs.
    sun.copy(orb)
    sun.y=Math.max(sun.y,.209)
    sun.x+=.213*warm
    if(night>0)sun.lerp(uniforms.lunar.value,night*.64)
    sun.normalize()
    uniforms.night.value=night
    uniforms.dusk.value=warm
    uniforms.marine.value=cool
    uniforms.bright.value=bright
    uniforms.lampsOn.value=clamp(warm*.39+night*.68,0,1)
    uniforms.haze.value=1+warm*.077-cool*.037-night*.041
    uniforms.hours.value=arc==='alba'||arc==='daybreak'?5.29+u*3.174:arc==='break'?9.17+u*.419:arc==='marine'?14.04+u*2.82:arc==='lemon'||arc==='sirocco'?9.59+u*2.29:16.24+u*2.677
  }
  const mirror=new T.WebGLRenderTarget(640,360,{minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  uniforms.reflected.value=mirror.texture
  const mirrorCamera=new T.PerspectiveCamera()
  const reflectMat=new T.ShaderMaterial({side:T.DoubleSide,uniforms,
    vertexShader:`
      attribute vec3 ink;
      attribute float kind;
      uniform float lampsOn;
      varying vec3 color;
      varying vec3 P;
      void main(){
        color=ink;
        float m=floor(kind+.5);
        float threshold=m==15.?.104+fract(kind)*1.31:m==16.?.384+fract(kind)*2.026:.397+fract(kind)*1.944;
        if(m>=14.&&m<=17.)color=mix(color,vec3(1.93,1.03,.294),smoothstep(threshold-.063,threshold+.062,lampsOn));
        P=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:`
      uniform float dusk,night;
      varying vec3 color;
      varying vec3 P;
      void main(){
        if(P.y<.2)discard;
        float d=length(cameraPosition-P);
        vec3 col=mix(color,color*vec3(1.15,.803,.815),dusk);
        col*=mix(vec3(1.),vec3(.294,.389,.643),night*(1.-smoothstep(1.01,1.41,color.r)));
        gl_FragColor=vec4(col,1.-smoothstep(132.,347.,d));
      }`})
  const direction=new T.Vector3(),background=new T.Color()
  function reflection(renderer,scene,cam,boats){
    const m=mirrorCamera
    m.position.copy(cam.position);m.position.y*=-1
    cam.getWorldDirection(direction);direction.y*=-1
    m.lookAt(direction.add(m.position))
    m.fov=cam.fov+4;m.aspect=cam.aspect;m.near=.2;m.far=362
    m.layers.set(1)
    m.updateMatrixWorld();m.updateProjectionMatrix()
    uniforms.mirrorUV.value.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse)
    const alpha=renderer.getClearAlpha()
    renderer.getClearColor(background)
    renderer.setClearColor(0x305575,0)
    scene.overrideMaterial=reflectMat
    renderer.setRenderTarget(mirror)
    renderer.render(scene,m)
    renderer.autoClear=false
    boats.overrideMaterial=reflectMat
    renderer.render(boats,m)
    boats.overrideMaterial=null
    renderer.autoClear=true
    renderer.setRenderTarget(null)
    renderer.setClearColor(background,alpha)
    scene.overrideMaterial=null
  }
  return {surfaces,sky,sea,uniforms,drawShadow,climate,daylight,reflection}
}
