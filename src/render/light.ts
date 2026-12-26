import * as T from 'three'
import {damp,seeded} from '../math'
import type {Game} from '../sim/game'
import type {Graphics} from './budget'

export const weathers=[
 {name:'After the rain',description:'Wet pavement, broken cloud',sky:'#819eb4',horizon:'#cbd9d6',sun:'#ffe1b8',power:1.47,wet:.72,cloud:.67,fog:.00242,ambient:.78,angle:.51,rain:0},
 {name:'Clear morning',description:'Dry roads, long views',sky:'#669fcf',horizon:'#d6e1df',sun:'#ffe1a9',power:2.05,wet:.04,cloud:.24,fog:.0016,ambient:.88,angle:.68,rain:0},
 {name:'Copper dusk',description:'Low sun, valley mist',sky:'#586283',horizon:'#ffad7b',sun:'#ffa060',power:1.49,wet:.39,cloud:.49,fog:.00362,ambient:.39,angle:.19,rain:0},
 {name:'Rain squall',description:'Steady rain, standing water',sky:'#52687a',horizon:'#99acb1',sun:'#d2e3ed',power:.72,wet:1,cloud:.98,fog:.0054,ambient:.57,angle:.38,rain:1}
]
function noiseMap(){
  const a=new Uint8Array(256*256*4),r=seeded(90431)
  for(let i=0;i<a.length;i++)a[i]=Math.floor(r()*256)
  const map=new T.DataTexture(a,256,256,T.RGBAFormat)
  map.needsUpdate=true;map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true;map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter
  return map
}
export class Climate {
  weather=0
  readonly uniforms={
    uStudio:{value:0},uFootprint:{value:new T.Vector4()},uAxleCenter:{value:0},uReflection:{value:null as T.Texture|null},
    uViewport:{value:new T.Vector2()},uReflecting:{value:0},uFlash:{value:0},uTime:{value:0},uWet:{value:0},uWind:{value:0},uCloud:{value:0},uRain:{value:0},
    uSun:{value:new T.Vector3()},uSky:{value:new T.Color()},uHorizon:{value:new T.Color()},
    uSolar:{value:new T.Color()},uAmbient:{value:1},uFog:{value:.003},uNoise:{value:noiseMap()},
    uShadow:{value:null as T.Texture|null},uShadowMatrix:{value:new T.Matrix4()},uTexel:{value:0},
    uCar:{value:new T.Vector3()},uDrive:{value:new T.Vector4()},uHead:{value:new T.Vector4()},
    uCubeA:{value:null as T.Texture|null},uCubeB:{value:null as T.Texture|null},uBlend:{value:0},uCubeRes:{value:0},
    uCapture:{value:0},uShadowPass:{value:0},uRoad:{value:1},uDetail:{value:1},uPlayer:{value:new T.Vector3()}
  }
  private temp=new T.Color()
  private sun=new T.Vector3()
  constructor(){this.adjust(0,100)}
  private adjust(idx:number,dt:number){
    const w=weathers[idx],u=this.uniforms,t=1-Math.exp(-3*dt)
    u.uSky.value.lerp(this.temp.set(w.sky),t)
    u.uHorizon.value.lerp(this.temp.set(w.horizon),t)
    u.uSolar.value.lerp(this.temp.set(w.sun).multiplyScalar(w.power),t)
    u.uSun.value.lerp(this.sun.set(.72,w.angle,-.82).normalize(),t).normalize()
    u.uCloud.value=damp(u.uCloud.value,w.cloud,3,dt);u.uWet.value=damp(u.uWet.value,w.wet,2,dt)
    u.uRain.value=damp(u.uRain.value,w.rain,3,dt);u.uFog.value=damp(u.uFog.value,w.fog,3,dt)
    u.uAmbient.value=damp(u.uAmbient.value,w.ambient,3,dt)
  }
  update(game:Game,g:Graphics,dt:number){
    this.adjust(this.weather,dt)
    const u=this.uniforms,c=game.active,p=game.view
    u.uPlayer.value.set(p.x,p.y,p.z)
    u.uTime.value=game.time
    u.uWind.value+=dt*(g.wind==='on'?1:g.wind==='low'?.3:0)
    u.uDetail.value=g.tier
    u.uRoad.value=g.road==='off'?0:g.road==='full'?2:1
    u.uCar.value.set(p.x,c?p.y:-10000,p.z)
    u.uDrive.value.set(Math.sin(p.yaw),-Math.cos(p.yaw),c?.boost??0,c?.ignition==='running'?c.engine.brake:0)
    u.uHead.value.set(c&&game.lights?1:0,c?.model.length??0,c?.model.width??0,c&&c.gear<0?1:0)
    game.wetness=u.uWet.value
  }
}
export const common=`
uniform vec3 uSun,uSolar,uSky,uHorizon,uCar,uPlayer;
uniform float uTime,uFlash,uWet,uWind,uCloud,uRain,uFog,uAmbient,uTexel,uCapture,uShadowPass,uBlend,uCubeRes,uRoad,uDetail;
uniform vec4 uDrive,uHead;
uniform sampler2D uShadow,uNoise;
uniform mat4 uShadowMatrix;
uniform samplerCube uCubeA,uCubeB;
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float rnd(vec2 p){return texture2D(uNoise,p/256.).r;}
float noiseL(vec2 p){return textureLod(uNoise,p/256.,0.).g;}
float fbm(vec2 p){
  return .53*noiseL(p)+.275*noiseL(p*2.13+2.4)+.14*noiseL(p*4.37)+.055*noiseL(p*10.);
}
vec3 horizon(vec3 d){
  return mix(uHorizon,uSky,pow(sat(d.y),.55))*(.72+.35*uAmbient);
}
vec3 air(vec3 color,vec3 pos){
  float dist=length(pos-cameraPosition);
  float low=exp(-max(0.,pos.y)*.013);
  float h=dist*uFog*(.54+low*.56);
  float fog=1.-exp(-h*(.62+h*.33));
  vec3 d=(pos-cameraPosition)/max(.001,dist);
  vec3 light=horizon(d)+uSolar*.105*pow(sat(dot(uSun,d)),7.);
  return mix(color,light,fog);
}
float shadeAt(vec3 pos){
  if(uTexel<.00001||uCapture>.5)return 1.;
  vec3 q=(uShadowMatrix*vec4(pos,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(q-.5),vec3(.5))))return 1.;
  float t=uTexel*.79;
  float bias=max(.00039,uTexel*.95);
  vec4 s=vec4(texture2D(uShadow,q.xy+vec2(-t,-t)).r,texture2D(uShadow,q.xy+vec2(t,-t)).r,
    texture2D(uShadow,q.xy+vec2(-t,t)).r,texture2D(uShadow,q.xy+vec2(t,t)).r);
  return mix(dot(step(vec4(q.z-bias),s),vec4(.25)),1.,smoothstep(.42,.5,max(abs(q.x-.5),abs(q.y-.5))));
}
vec3 irradiance(vec3 n,float shadow){
  vec3 hemi=mix(vec3(.195,.172,.147),vec3(.62,.71,.79),n.y*.5+.5)*uAmbient;
  return hemi+max(0.,dot(n,uSun))*uSolar*(.13+.87*shadow);
}
vec3 reflection(vec3 r,float lod){
  if(uCubeRes<1.||uCapture>.5)return mix(vec3(.075,.082,.064),horizon(r),smoothstep(-.12,.18,r.y));
  vec3 a=textureLod(uCubeA,r,lod).rgb;
  if(uBlend>.002)return mix(a,textureLod(uCubeB,r,lod).rgb,uBlend);
  return a;
}
vec3 beam(vec3 p){
  vec3 delta=p-uCar;
  if(uHead.x<.5||abs(delta.y)>9.)return vec3(0.);
  float f=dot(delta.xz,uDrive.xy)-uHead.y*.42;
  float l=abs(dot(delta.xz,vec2(-uDrive.y,uDrive.x)));
  float cone=1.-smoothstep(.025,.19,abs(delta.y-.56+f*.032)/max(f,1.));
  float spread=1.-smoothstep(.05,.45,abs(l-.67)/max(1.,f));
  return vec3(1.,.92,.77)*cone*spread*smoothstep(0.,2.,f)*(1.-smoothstep(4.,33.,f))*3.;
}
`
