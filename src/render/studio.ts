import * as T from 'three'
import {common,type Climate} from './light'
import {floorReflection} from './reflections'

/** An infinity cove for inspection. No game objects are moved in the solver. */
export function studio(scene:T.Scene,env:Climate){
  const floor=new T.Mesh(new T.SphereGeometry(64,16,8),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:env.uniforms,
    vertexShader:`
      varying vec3 world;
      void main(){
        world=position+cameraPosition;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:common+floorReflection+`
      uniform vec4 uFootprint;uniform float uAxleCenter;
      varying vec3 world;
      void main(){
        vec3 dir=normalize(world-cameraPosition);
        vec3 p=cameraPosition-dir*cameraPosition.y/min(dir.y,-.00001);
        float d=length(p.xz);
        float floorAmount=(1.-smoothstep(9.,22.,d))*step(dir.y,-.00001);
        vec3 backdrop=mix(vec3(.115,.149,.161),vec3(.014,.026,.036),smoothstep(-.048,.225,dir.y));
        backdrop+=vec3(.035,.041,.044)*exp(-sq(dir.y*15.));
        vec3 col=backdrop;
        if(floorAmount>.001){
          float stain=fbm(p.xz*1.8);
          vec2 grain=texture2D(uNoise,p.xz*.59).rg-.5;
          vec3 floorColor=vec3(.163,.18,.183)*(.733+.35*stain+grain.r*.076);
          floorColor*=.36+.79*exp(-d*d*.026);
          floorColor+=vec3(.055,.052,.049)*exp(-length(p.xz-vec2(-3.,1.))*.33);
          vec2 chassis=abs(p.xz)/uFootprint.xy;
          float under=length(max(chassis-vec2(.59,.62),0.));
          float ao=1.-.86*(1.-smoothstep(0.,.72,under));
          ao*=.71+.29*smoothstep(.39,1.79,under);
          float gap=length((vec2(abs(p.x)-uFootprint.z,abs(p.z-uAxleCenter)-uFootprint.w))*vec2(1.,1.4));
          ao*=.165+.835*smoothstep(.061,.439,gap);
          float softness=.009+.016*smoothstep(.41,2.7,under);
          vec4 copy=onFloor(grain*.014,softness);
          floorColor=mix(floorColor,copy.rgb,.247*copy.a);
          col=mix(backdrop,floorColor*ao,floorAmount);
        }
        gl_FragColor=vec4(col,1.);
      }`
  }))
  floor.layers.set(4);floor.renderOrder=-10;floor.frustumCulled=false;scene.add(floor)
}
export const studioLighting=`
uniform float uStudio;
float strip(float x,float width,float rough){
  return 1.-smoothstep(width*.67,width+rough,abs(x));
}
vec3 softbox(vec3 ray,float lod){
  float b=.018+lod*.031;
  vec3 fill=mix(vec3(.034,.038,.04),vec3(.148,.175,.197),smoothstep(-.43,.37,ray.y));
  vec3 light=vec3(.96,.984,1.);
  float rim=strip(ray.y-.15,.038,b)*smoothstep(.14,.38,abs(ray.z));
  vec2 q=ray.xz/max(.03,ray.y);
  float key=strip(q.x-.85,.24,b)*strip(q.y,1.15,b);
  float side=strip(q.x+1.22,.38,b)*strip(q.y+.15,1.3,b);
  float top=strip(q.y+.49,.063,b)*strip(q.x,1.39,b);
  float kick=strip(ray.x+.52,.062,b)*smoothstep(.1,.61,ray.y);
  return fill+light*(key*3.46+rim*1.42+top*2.68+side*2.09+kick*.69)
    +vec3(.43,.34,.24)*strip(ray.z-.88,.071,b)*smoothstep(.03,.37,ray.y);
}
vec3 surfaceLight(vec3 n,float soft){
  if(uStudio<.5)return irradiance(n,soft);
  return vec3(.218,.241,.265)+vec3(1.,.972,.917)*max(0.,dot(n,normalize(vec3(.63,1.,-.47))))*.82
    +vec3(.714,.845,1.)*max(0.,dot(n,normalize(vec3(-1.,.8,.3))))*.432
    +vec3(.31,.28,.24)*max(0.,n.z);
}
vec3 surfaceReflection(vec3 ray,float lod){
  if(uStudio>.5)return softbox(ray,lod);
  return reflection(ray,lod);
}`
