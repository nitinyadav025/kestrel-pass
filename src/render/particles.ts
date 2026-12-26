import * as T from 'three'
import {common,type Climate} from './light'
import type {Flare} from '../world/landmarks'

const capacity=1024
const plumeSteps=34
const vertex=`
uniform float uTime,uWind;
uniform vec3 uPlayer;
attribute vec4 emitter,motion,params;
varying vec3 tex;
varying vec4 detail;
varying vec3 vCenter;
varying float clipHeight;
void main(){
  float kind=motion.w;
  vec3 p=emitter.xyz,velocity=motion.xyz;
  float age=uTime-emitter.w,size=params.x,alpha=params.y,life=params.z,floorY=params.w;
  float seed=float(gl_InstanceID)*12.829;
  float a=age/max(.001,life);
  float stretch=1.;
  if(kind>=5.){
    if(distance(uPlayer,p)>235.){gl_Position=vec4(2.,2.,2.,1.);return;}
    a=fract(motion.x+uTime*.154);
    float wind=sin(.54*uWind+emitter.w);
    float height=a*(6.7+sin(emitter.w));
    float wobble=sin(height*1.9+emitter.w+uTime*.72);
    p.x+=a*(wobble*.83+.22*sin(seed)+1.82+wind*.7);
    p.z+=a*(cos(seed)*.26+.56*sin(height*1.74-uTime*.91));
    p.y+=height;
    size=.195+a*(1.46+cos(seed)*.26);
    alpha=(1.-smoothstep(.24,1.,a))*.76;
    if(kind>5.5){
      p=emitter.xyz;
      p.y+=.097;
      size=.59+.065*sin(seed+uTime*46.);
      a=0.;alpha=1.;floorY-=.28;
    }
  }else{
    if(a<0.||a>1.||life<=0.||distance(uPlayer,p)>134.){gl_Position=vec4(2.,2.,2.,1.);return;}
    p+=velocity*age*(1.-a*.35);
    if(kind==3.||kind==4.){
      float start=max(.01,emitter.y-floorY);
      float flight=(velocity.y+sqrt(velocity.y*velocity.y+19.62*start))*.10194;
      float y=start+velocity.y*age-4.905*age*age;
      float t=age-flight;
      float bounce=.37*(9.81*flight-velocity.y);
      if(t>0.)y=max(.012,bounce*t-4.905*t*t);
      p.y=floorY+y;
      velocity.y=t>0.?bounce-9.81*t:velocity.y-9.81*age;
      stretch=kind==3.?4.7:1.22;
    }else{
      p.x+=.124*age*age;
      size*=.29+1.24*a;
      stretch=1.+min(1.01,length(velocity)*.052);
    }
    alpha*=1.-smoothstep(.13,1.,a);
  }
  vec4 view=viewMatrix*vec4(p,1.);
  vec2 viewSpeed=(mat3(viewMatrix)*velocity).xy;
  vec2 dir=kind>=5.?vec2(0.,1.):normalize(viewSpeed+vec2(.0001,.0001));
  vec2 offset=(vec2(dir.y,-dir.x)*position.x+dir*position.y*stretch)*size;
  view.xy+=offset;
  float yWorld=p.y+offset.y*viewMatrix[1].y+offset.x*viewMatrix[1].x;
  clipHeight=(yWorld-floorY+.018)/max(size*.5,.012);
  gl_Position=projectionMatrix*view;
  vCenter=p;tex=vec3(position.xy,kind);detail=vec4(seed,alpha,a,size);
}`
const fragment=common+`
varying vec3 tex;
varying vec4 detail;
varying vec3 vCenter;
varying float clipHeight;
void main(){
  float k=tex.z,dist=length(tex.xy);
  if(dist>1.||clipHeight<0.)discard;
  float alpha=detail.y;
  vec3 col;
  if(k>5.5){
    col=vec3(2.6,.16,.031)+vec3(4.,1.95,.37)*exp(-dist*16.);
    alpha*=exp(-dist*4.7);
  }else if(k==3.||k==4.){
    col=k==3.?mix(vec3(4.,1.68,.12),vec3(.9,.042,.002),detail.z):vec3(.133,.094,.056);
    alpha*=1.-smoothstep(.47,.99,dist);
  }else{
    vec2 f=tex.xy*(k==5.?3.7:2.18)+vec2(detail.x+uTime*.19,detail.z*3.9);
    float noise=fbm(f);
    float d=dist+.59*(noise-.52);
    float den=1.-smoothstep(.08,.9,d);
    alpha*=den*(.55+.6*noise);
    if(k==5.){
      col=mix(vec3(1.05,.029,.004),vec3(.466,.045,.018),sat(detail.z*1.73));
      col+=vec3(2.23,.47,.018)*(1.-smoothstep(.0,.113,detail.z));
      col+=vec3(.2,.094,.074)*noise;
    }else if(k==1.)col=vec3(.429,.307,.196)*(.48+noise);
    else if(k==2.)col=vec3(.55,.633,.677)*(.73+.46*noise);
    else col=vec3(.71,.74,.73)*(.4+noise);
  }
  gl_FragColor=vec4(air(col,vCenter),alpha*smoothstep(0.,.57,clipHeight));
}`
export const vapor=0,dust=1,spray=2,spark=3,stone=4
export class Particles{
  private readonly mesh:T.Mesh
  private readonly channels:T.InstancedBufferAttribute[]
  private readonly reserved:number
  private cursor=0
  private emitted=0
  constructor(scene:T.Scene,c:Climate,flares:Flare[]){
    const g=new T.InstancedBufferGeometry()
    this.reserved=flares.length*(plumeSteps+1)
    g.setIndex([0,1,3,0,3,2])
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3))
    this.channels=['emitter','motion','params'].map(name=>{
      const a=new T.InstancedBufferAttribute(new Float32Array((this.reserved+capacity)*4),4)
      g.setAttribute(name,a)
      return a.setUsage(T.DynamicDrawUsage)
    })
    const [e,v,f]=this.channels
    let k=0
    for(const src of flares){
      for(let i=0;i<=plumeSteps;i++){
        e.setXYZW(k,src.x,src.y,src.z,src.phase)
        v.setXYZW(k,i/plumeSteps,0,0,i===plumeSteps?6:5)
        f.setXYZW(k,0,0,1,src.y-.16)
        k++
      }
    }
    g.instanceCount=this.reserved+capacity
    this.mesh=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:c.uniforms,vertexShader:vertex,fragmentShader:fragment,
      transparent:true,depthWrite:false
    }))
    this.mesh.renderOrder=3;this.mesh.frustumCulled=false
    scene.add(this.mesh)
  }
  send(time:number,kind:number,x:number,y:number,z:number,vx:number,vy:number,vz:number,r:number,a:number,life:number,ground:number){
    const i=this.reserved+this.cursor
    this.cursor=(this.cursor+1)%capacity
    this.emitted++
    this.channels[0].setXYZW(i,x,y,z,time)
    this.channels[1].setXYZW(i,vx,vy,vz,kind)
    this.channels[2].setXYZW(i,r,a,life,ground)
  }
  commit(){
    const n=Math.min(this.emitted,capacity)
    if(!n)return
    const first=(this.cursor+capacity-n)%capacity
    for(const a of this.channels){
      a.addUpdateRange(4*(this.reserved+first),4*Math.min(n,capacity-first))
      if(first+n>capacity)a.addUpdateRange(this.reserved*4,4*(first+n-capacity))
      a.needsUpdate=true
    }
    this.emitted=0
  }
}
