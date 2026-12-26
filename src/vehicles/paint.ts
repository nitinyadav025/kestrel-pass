import * as T from 'three'
import {common,type Climate} from '../render/light'
import {studioLighting} from '../render/studio'
import {canvasImage} from '../render/canvas'
import type {Vehicle} from '../sim/vehicle'
import type {Game} from '../sim/game'

const vertex=`
attribute vec4 pigment;
varying vec4 vTone;
varying vec3 vNormal,vWorld,vLocal;
varying vec2 coord;
varying float heat,wheelY;
#ifdef USE_INSTANCING
  attribute vec3 wheel;
#endif
void main(){
  vec3 p=position,n=normal;
  vLocal=p;vTone=pigment;coord=uv;
  heat=0.;wheelY=0.;
  #ifdef USE_INSTANCING
    if(abs(pigment.w-6.)>.25){
      mat2 rot=mat2(wheel.x,wheel.y,-wheel.y,wheel.x);
      p.yz=rot*p.yz;
      n.yz=rot*n.yz;
    }
    heat=wheel.z;wheelY=p.y;
    p=(instanceMatrix*vec4(p,1.)).xyz;
    n=mat3(instanceMatrix)*n;
  #endif
  vWorld=(modelMatrix*vec4(p,1.)).xyz;
  vNormal=mat3(modelMatrix)*n;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
}`
const fragment=common+studioLighting+`
varying vec4 vTone;
varying vec3 vNormal,vWorld,vLocal;
varying vec2 coord;
varying float heat,wheelY;
uniform vec4 lamps;
uniform vec3 fracture;
uniform vec2 vehicle;
uniform float cockpit,accent,grade,clearing;
uniform sampler2D dashboard,letters,emboss;
float web(vec2 p){
  float d=length(p);
  float a=atan(p.y,p.x);
  float j=noiseL(p*44.)-.5;
  float l=abs(sin(4.*a+.25*sin(16.*d)+.25*j))*d;
  float rays=1.-smoothstep(.001,.004+fwidth(l)*.32,l);
  float ring=abs(fract(1.+d*18.+.26*sin(9.*a)+.06*j)-.5);
  float rings=(1.-smoothstep(.015,.065,ring))*(1.-smoothstep(.04,.27,d));
  return sat((rays+rings)*(1.-smoothstep(.08,.56,d))+.67*(1.-smoothstep(.002,.036,d)));
}
// Use the pane UVs so droplets stay on the glass while looking around.
float beads(vec2 uv,float scale,float rate){
  vec2 p=uv*vec2(1.8,1.)*scale;
  float x=floor(p.x);
  p.y+=uTime*rate*(.36+.64*noiseL(vec2(x,86.)));
  vec4 seed=textureLod(uNoise,(floor(p)+.5)/256.,0.);
  vec2 d=fract(p)-.21-.58*seed.xy;
  d.x+=sin(p.y*.46+seed.w)*.03;
  d.y*=.65+.28*seed.x;
  float r=length(d),size=.048+.122*seed.w;
  float area=(1.-smoothstep(size*.71,size,r))*smoothstep(.46,.75,seed.z);
  return area*(.36+.55*smoothstep(0.,size,r)+.95*max(0.,-d.y/size));
}
float wiped(vec2 uv,float pivot,float aspect){
  vec2 p=vec2(uv.x-pivot,(uv.y-.018)/aspect);
  return smoothstep(.04,.064,length(p))*(1.-smoothstep(.371,.395,length(p)))*
    smoothstep(.012,.063,p.y)*(1.-smoothstep(.001,.028,-p.x));
}
void main(){
  int part=int(vTone.a+.5);
  if(uShadowPass>.5){gl_FragColor=vec4(1.);return;}
  vec3 v=normalize(cameraPosition-vWorld);
  vec3 n=normalize(vNormal+vec3(1.e-8));
  if(dot(n,v)<0.)n=-n;
  float nv=sat(dot(n,v));
  vec3 r=reflect(-v,n);
  vec3 rx=dFdx(r),ry=dFdy(r);
  float lod=clamp(.5*log2(max(.0001,max(dot(rx,rx),dot(ry,ry))*sq(uCubeRes)*.232)),0.,5.);
  float soft=uStudio>.5?1.:shadeAt(vWorld+n*.018);
  vec3 pigment=vTone.rgb;
  vec3 color=pigment*surfaceLight(n,soft);
  float alpha=1.;
  float grazing=pow(1.-nv,5.);
  float spec=pow(sat(dot(uSun,r)),288.)*soft;
  float occlusion=1.;
  #ifndef USE_INSTANCING
    occlusion=smoothstep(-.12,.74,vLocal.y)*.64+.36;
  #else
    float exposed=smoothstep(.061,.142,vLocal.x);
    occlusion=(.45+.47*exposed)*(1.-.62*smoothstep(.35,.97,wheelY/vehicle.x));
    occlusion*=.38+.62*smoothstep(-1.,-.64,wheelY/vehicle.x);
  #endif
  if(part==1||part==34){
    if(part==34&&cockpit>.5)discard;
    // Pigmented metallic base under a dielectric clear coat. A broad lobe
    // follows the flakes while the sharper surface lobe reflects the trees.
    vec3 env=surfaceReflection(r,max(lod,.24));
    float sunAngle=sat(dot(r,uSun));
    float coat=.048+.877*grazing;
    vec3 broad=surfaceReflection(r,max(2.58,lod));
    float sparkle=(noiseL(vLocal.xz*921.+vLocal.yy*716.)-.5)*(1.-smoothstep(.55,3.,length(cameraPosition-vWorld)));
    float flake=pow(sunAngle,52.)*soft*(1.57+sparkle);
    vec3 metallic=pigment*(.396*surfaceLight(n,soft)+.54*broad+uSolar*flake)*(.91+.155*nv);
    metallic+=broad*.018+pigment*env*.096;
    color=mix(metallic,env,coat)+uSolar*(2.1*spec+4.8*pow(sunAngle,1052.)*soft);
    color*=.834+.166*smoothstep(.13,1.,n.y+.42);
    color+=sparkle*.012*sat(n.y);
    float dust=(1.-smoothstep(.14,.52,vLocal.y))*(.018+.34*accent)*(.45+rnd(vLocal.xz*124.));
    color=mix(color,vec3(.205,.158,.103),dust);
  }else if(part==2||part==3||part==14){
    vec3 env=surfaceReflection(r,max(lod,part==2?2.38:.46));
    if(part==3)color=pigment*(env*.87+.198)+spec*uSolar;
    else if(part==14){
      vec3 local=normalize(vec3(uDrive.x,0.,uDrive.y)+vec3(.00001));
      vec3 side=vec3(-local.z,0.,local.x);
      vec3 glass=normalize(-local+side*(sign(vLocal.x)*.425+(coord.x-.5)*1.04)+vec3(0.,(coord.y-.565)*.46-grade,0.));
      color=mix(env,surfaceReflection(glass,.25),cockpit)*vec3(.62,.686,.697)+.008;
    }
    else color+=env*(.023+.207*grazing)+spec*uSolar*.46;
  }else if(part==31){
    float radial=length(vLocal.yz)/vehicle.x;
    float angle=atan(vLocal.z,vLocal.y)/6.2831853;
    float width=vehicle.y>1.5?.151:vehicle.y>.5?.139:.137;
    float x=abs(vLocal.x)/width;
    float grooves=1.-smoothstep(.025,.046,min(abs(x-.228),abs(x-.624)));
    float stepY=abs(fract(angle*68.+.52*x+.12*sin(x*13.))-.5);
    float treads=(1.-smoothstep(.024,.085,stepY))*smoothstep(.23,.37,x);
    float cut=max(treads,grooves)*smoothstep(.905,.988,radial);
    float rubber=.88+.18*rnd(vec2(x*83.,angle*1237.));
    float inset=smoothstep(.692,.79,radial)*(1.-smoothstep(.918,.973,radial));
    float bead=1.-smoothstep(.001,.005,min(abs(radial-.934),abs(radial-.794)));
    float words=texture2D(emboss,vec2(fract(.25-angle),sat((radial-.735)*4.71))).a;
    float edge=smoothstep(.43,.487,abs(fract(angle*206.)-.5));
    float molded=.13*edge*inset+.18*bead+.49*words;
    color=(color*rubber*(.76+molded)+.009*grazing+vec3(.006*molded));
    color+=surfaceReflection(r,max(lod,3.25))*(.009+.016*uWet)*smoothstep(.87,1.,radial);
    color*=1.-.81*cut;
  }else if(part==5){
    float a=atan(vLocal.y,vLocal.z),r0=length(vLocal.yz);
    float groove=.081*sin(r0*1453.)+.042*sin(r0*688.);
    float rings=fract(r0*53.);
    float drill=fract(18.*(a/6.2831853+r0*.33)+floor(r0*53.)*.084);
    float hole=(1.-smoothstep(.1,.16,length((vec2(rings,drill)-.5)*vec2(.76,2.04))))*step(.118,r0);
    color=(pigment*(.194+surfaceLight(n,soft)*.246)+surfaceReflection(r,max(lod,2.8))*.079)*(.95+groove-hole*.913);
    float g=smoothstep(225.,810.,heat);
    color+=vec3(2.2*g,g*g*.65,g*g*g*.057);
  }else if(part==6){
    color+=pigment*.368+uSolar*spec*.59;
  }else if(part>=7&&part<=11||part==15){
    vec3 env=surfaceReflection(r,max(lod,1.));
    float on=0.;
    if(part==7||part==8){
      on=lamps.x*(part==7?2.2:4.8);
      float lens=.6+.4*pow(sat(dot(v,n)),8.);
      color=env*(part==7?.24:.36)+color*(part==7?.097:.24)*lens+uSolar*spec;
    }
    if(part==9||part==15){
      on=lamps.y*4.+(part==9?lamps.x*.86+.32:.016);
      color=pigment*.14+env*.062;
    }
    if(part==10){
      on=step(.5,lamps.w*sign(vLocal.x))*3.6;
      color=pigment*.033+env*.072;
    }
    if(part==11)on=lamps.z*3.;
    color+=on*pigment;
  }else if(part==12||part==33){
    float damage=0.;
    if(fracture.z>.5){
      float side=part==33?0.:step(.75,abs(vLocal.x));
      vec2 origin=vec2(.49+sign(fracture.x)*.14,.46);
      float nearSide=side>.5?step(0.,fracture.x*vLocal.x):step(0.,fracture.y*vLocal.z);
      damage=web((coord-origin)*vec2(1.59,1.))*nearSide;
    }
    if(cockpit>.5){
      float rain=0.;
      if(uRain>.01){
        float drop=beads(coord,33.,.64)+.63*beads(coord+vec2(.6,0.),76.,.093);
        float clear=0.;
        if(part==33){
          vec2 uv=vec2(abs(vehicle.y-1.)<.4?coord.x:1.-coord.x,coord.y);
          float aspect=vehicle.y<.5?1.62:vehicle.y<1.5?1.88:2.03;
          clear=max(wiped(uv,.108,aspect),wiped(uv,.519,aspect))*clearing;
        }
        rain=uRain*drop*(1.-.91*clear);
      }
      if(damage+rain<.006)discard;
      gl_FragColor=vec4(.75,.84,.89,sat(damage*.81+rain*.47));return;
    }
    vec3 env=surfaceReflection(r,max(lod,.42));
    float reflectance=.124+.746*pow(1.-nv,3.82);
    float gradient=.54+.46*smoothstep(.03,.92,coord.y);
    color=vec3(.0025,.006,.008)+reflectance*env*gradient+uSolar*spec*.74;
    color+=vec3(.74,.84,.84)*damage;
    alpha=.814+.16*pow(1.-nv,2.);
  }else if(part==13){
    color=texture2D(dashboard,coord).rgb*.89;
  }else if(part==16){
    color=texture2D(dashboard,coord).rgb;
  }else if(part==17){
    vec2 p=vec2(vLocal.x+vLocal.z,vLocal.y)*vec2(4.,85.);
    p.y+=noiseL(p*.118)*1.86;
    float ring=sin(5.1*p.y+.45*noiseL(p*3.));
    color*=.65+.23*ring+.46*rnd(p*vec2(4.,7.));
    color+=surfaceReflection(r,max(lod,2.8))*(.012+.042*grazing);
  }else if(part==18){
    vec2 weave=(vLocal.xy+vLocal.z*vec2(1.,.06))*298.;
    float fade=1.-smoothstep(.38,1.94,length(fwidth(weave)));
    float bias=mod(dot(floor(weave),vec2(1.)),2.);
    float thread=sin(3.1416*mix(fract(weave.x),fract(weave.y),bias));
    color*=1.+fade*(.35*thread-.45*bias);
    color+=surfaceReflection(r,max(lod,2.))*(.013+.067*grazing);
  }else if(part==19){color=pigment*1.56;}
  else if(part==20){
    vec3 back=-vec3(uDrive.x,0.,uDrive.y);
    vec3 right=vec3(-uDrive.y,0.,uDrive.x);
    vec3 dir=normalize(back+right*(coord.x-.5)*1.63+vec3(0.,(coord.y-.58)*.48-grade,0.));
    color=.69*surfaceReflection(dir,0.)+.011;
    color*=1.-.14*smoothstep(.09,.37,abs(coord.x-.5));
  }
  if(part==21){
    // Expanded metal perforations on the curved backing of each intake.
    vec2 uv=vLocal.xy*vec2(41.,55.);
    vec2 a=fract(uv)-.5,b=fract(uv+.5)-.5;
    vec2 d=dot(a,a)<dot(b,b)?a:b;
    float dist=max(abs(d.x)*.86+.48*abs(d.y),abs(d.y));
    float aa=min(.15,fwidth(dist)*.6);
    float wall=smoothstep(.19-aa,.215+aa,dist);
    color=vec3(.0018)+wall*(.006+.016*sat(d.y*4.)+.004*soft);
  }else if(part==22||part==30){
    // Clear headlamp polycarbonate or red-tinted tail covers.
    vec3 env=surfaceReflection(r,max(lod,.38));
    color=pigment*.056+env*(.42+.54*grazing)+uSolar*spec*3.;
    alpha=(part==30?.17:.24)+.33*grazing;
  }else if(part==23){
    color=pigment*(.64+lamps.x*3.62)+.13*surfaceReflection(r,lod);
  }else if(part==24){
    color=pigment*.386+surfaceReflection(r,max(lod,.71))*(.061+.429*grazing)+uSolar*spec*.76;
  }else if(part==25){
    color=pigment*.42;
  }else if(part==26){
    float edge=texture2D(letters,coord).a;
    if(edge<.36)discard;
    color=pigment*(.49+surfaceReflection(r,1.7)*.67)+spec*uSolar;
  }else if(part==28){
    vec2 uv=vec2(vLocal.x+vLocal.z*.833,vLocal.y+vLocal.z*.61)*637.;
    float grain=.67*rnd(uv)+.33*rnd(uv*2.37);
    vec3 sheen=vec3(.043,.048,.052)*(.38+.62*sat(n.y+.4));
    color=pigment*(.56+.62*n.y*.5+.33*uAmbient)*(.71+.56*grain);
    color+=sheen*(grazing+.23*pow(1.-nv,2.))+.007*pow(sat(dot(r,uSun)),18.)*soft;
    color+=.004*(grain-.28);
  }else if(part==32){
    color*=.23+.98*smoothstep(.12,.23,fract(coord.x*89.));
  }else if(part==29){
    color=pigment*(surfaceLight(n,soft)*.28+surfaceReflection(r,max(lod,1.84))*.69+.17)+spec*uSolar*.72;
  }
  if(cockpit>.5&&(part==0||part==2||part==18)){
    float diffuse=.007*(.45+.55*n.y)*(.78+.42*noiseL(coord*vec2(256.,84.)));
    color+=diffuse+vec3(.024,.029,.035)*grazing;
  }
  if(part!=16&&part!=19)color*=occlusion;
  gl_FragColor=vec4(uStudio>.5?color:air(color,vWorld),alpha);
}`
export function paint(env:Climate,car:Vehicle,plate:T.Texture){
  const lamps={value:new T.Vector4()},fracture={value:new T.Vector3()},cockpit={value:0},accent={value:0}
  const {ctx,texture}=canvasImage(1024,96)
  ctx.fillStyle='#fff';ctx.font='800 67px Adwaita,sans-serif';ctx.textAlign='center'
  ctx.fillText([...car.model.badge].join('   '),512,71,996)
  const emboss=canvasImage(2048,86)
  const c=emboss.ctx
  c.font='italic 830 34px Adwaita,sans-serif';c.fillStyle='white';c.textAlign='center'
  for(const x of [264,1288]){
    c.fillText('K E S T R E L',x,55)
    c.font='680 22px Adwaita,sans-serif'
    c.fillText(car.model.id===2?'TRAIL  •  305/45 R23  114V':'SPORT  •  275/35 ZR20  99Y',x+498,51)
    c.font='italic 830 34px Adwaita,sans-serif'
  }
  const grade={value:0},clearing={value:0}
  const uniforms={...env.uniforms,grade,clearing,lamps,fracture,cockpit,accent,dashboard:{value:plate},letters:{value:texture},emboss:{value:emboss.texture},
    vehicle:{value:new T.Vector2(car.model.radius,car.model.id)}}
  const solid=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
  const glass=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,transparent:true,depthWrite:true,forceSinglePass:true})
  return {solid,glass,update(game:Game,interior:boolean,dt:number,previewLights?:boolean){
    const active=game.active===car
    cockpit.value=Number(interior)
    grade.value=car.pose.pitch
    clearing.value=active&&car.ignition==='running'?1:0
    if(previewLights!==undefined)lamps.value.set(+previewLights,0,0,0)
    else lamps.value.set(+(active&&game.lights),active&&car.ignition==='running'?car.engine.brake:0,+(active&&car.gear<0),active&&game.blink?game.signal:0)
    fracture.value.set(car.damage.crackX,car.damage.crackZ,+car.damage.cracked)
    if(active)accent.value=Math.max(0,Math.min(1,accent.value+dt*(car.wheels[0].sample.surface==='dirt'?car.speed*.003:-.024*car.wetness)))
  }}
}
