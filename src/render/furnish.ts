import * as T from 'three'
import {Batch,type Vec} from './geometry'
import {signs} from './signage'
import {common,type Climate} from './light'
export const wood=1,concrete=2,steel=3,lamp=4,reflector=5,rock=6,windowPane=7,brick=8
export function board(b:Batch,pos:Vec,w:number,h:number,index:number,side=1){
  const [x,y,z]=pos
  b.block([x,y,z],[w+.08,h+.08,.078],'#343a3a',steel)
  b.quad([x-w*.5*side,y-h*.5,z+.044*side],[x+w*.5*side,y-h*.5,z+.044*side],
    [x+w*.5*side,y+h*.5,z+.044*side],[x-w*.5*side,y+h*.5,z+.044*side],'#ffffff',10+index)
}
export function landscapeMaterial(c:Climate){
  return new T.ShaderMaterial({
    uniforms:{...c.uniforms,signs:{value:signs()}},side:T.DoubleSide,
    vertexShader:`
      attribute vec4 pigment;
      varying vec4 tone;
      varying vec2 coords;
      varying vec3 pos,norm,obj;
      void main(){
        vec4 p=vec4(position,1.);
        vec3 n=normal;
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
          n=mat3(instanceMatrix)*n;
        #endif
        tone=pigment;coords=uv;obj=position;
        norm=mat3(modelMatrix)*n;pos=(modelMatrix*p).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:common+`
      uniform sampler2D signs;
      varying vec4 tone;
      varying vec2 coords;
      varying vec3 pos,norm,obj;
      void main(){
        if(uShadowPass>.5){gl_FragColor=vec4(1.);return;}
        int part=int(tone.a+.5);
        vec3 n=normalize(norm),v=normalize(cameraPosition-pos);
        if(dot(n,v)<0.)n=-n;
        vec3 paint=tone.rgb;
        vec2 plane=vec2(pos.x+pos.z,pos.y);
        vec2 surf=plane+pos.xz*abs(n.y);
        float vis=shadeAt(pos+n*.03);
        vec3 shine=vec3(0.);
        if(part==1){
          vec2 g=surf*vec2(36.,2.);
          float bands=.55*rnd(g)+.45*rnd(g*3.13);
          paint*=.61+.7*bands+.12*sin(surf.x*143.+bands*1.32);
          paint*=.81+.25*noiseL(floor(plane*4.));
        }
        if(part==2||part==8)paint*=.56+.51*rnd(surf*63.)+.31*rnd(surf*7.1);
        if(part==3){
          paint*=.84+.25*rnd(surf*24.);
          shine=vec3(.22)*pow(sat(dot(reflect(-v,n),uSun)),28.)*vis;
        }
        if(part==4)shine=paint*(1.85+3.2*(1.-uAmbient));
        if(part==5)shine=paint*(.47+beam(pos));
        if(part==6){
          float veins=fbm(surf*5.)+.17*rnd(surf*47.);
          paint*=.52+veins*.81;
          paint=mix(paint,vec3(.105,.132,.036),smoothstep(.41,.81,n.y+veins-.78));
        }
        if(part==7){
          vec3 reflected=reflection(reflect(-v,n),1.);
          float lit=step(.78,rnd(floor(pos.xy/vec2(2.8,3.3))));
          float blinds=step(.13,fract(pos.y*9.))*smoothstep(.15,.9,coords.y);
          vec3 interior=vec3(.323,.172,.067)*(1.-uAmbient)*(.22+.76*lit)*(.6+.4*blinds);
          shine=reflected*(.135+.39*pow(1.-sat(dot(n,v)),3.))+interior;
        }
        if(part>=10){
          float index=float(part-10);
          vec2 off=vec2(mod(index,4.),4.-floor(index*.25));
          paint=texture2D(signs,(off+coords*.988+.006)*vec2(.25,.2)).rgb;
          shine=paint*.19;
        }
        vec3 col=paint*(irradiance(n,vis)+beam(pos)*.62)+shine;
        gl_FragColor=vec4(air(col,pos),1.);
      }`
  })
}
