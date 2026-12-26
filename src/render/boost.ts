import * as T from 'three'
import {clamp,TAU} from '../math'
import type {Vehicle,Pose} from '../sim/vehicle'
import {fleet} from '../sim/models'
import {exhausts} from '../vehicles/coachwork'
import {common,type Climate} from './light'

const points=fleet.map(exhausts)
const vertex=`
attribute vec3 center;
uniform vec3 intensity;
uniform float uTime;
varying vec3 v;
void main(){
  float f=position.z;
  float power=max(intensity.x,intensity.y);
  float extent=(.145+.29*intensity.x+.164*intensity.z)*(1.+.128*sin(center.x*9.+uTime*67.));
  float radius=(.044+.029*sin(f*3.14159))*(1.-pow(f,1.21))*(.9+.16*cos(f*23.-uTime*90.));
  vec3 q=center+vec3(position.xy*radius,f*extent)*(.42+.58*power);
  q.y+=sin(4.*f+uTime*64.)*.036*f;
  v=vec3(f,uv.x,center.x);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
}`
const fragment=common+`
uniform vec3 intensity;
varying vec3 v;
void main(){
  float t=v.x;
  float noise=fbm(vec2(t*6.-uTime*48.,v.y*8.+v.z*44.));
  float strength=sat(intensity.x*2.);
  float alpha=(1.-smoothstep(.38,.98,t+.36*(noise-.5)))*max(intensity.x,intensity.y);
  vec3 flame=mix(vec3(1.86,.19,.021),vec3(.008,.261,1.64),strength);
  vec3 hot=mix(vec3(3.,1.15,.15),vec3(.39,1.35,2.74),strength);
  flame=mix(flame,hot,1.-smoothstep(.04,.29,t));
  flame+=vec3(1.39,.25,.05)*strength*smoothstep(.57,.91,t);
  gl_FragColor=vec4(flame*(.6+noise),alpha*.68);
}`

/** Closed tubes so the exhaust stays visible on axis as well as in orbit views. */
function makeJets(){
  const pos:number[]=[],center:number[]=[],uv:number[]=[],indices:number[]=[],ranges:number[]=[]
  const sides=10,length=11
  for(const ports of points){
    ranges.push(indices.length)
    for(const p of ports){
      const base=pos.length/3
      for(let i=0;i<=length;i++)for(let j=0;j<=sides;j++){
        const f=i/length,angle=TAU*j/sides
        pos.push(Math.cos(angle),Math.sin(angle),f)
        center.push(...p);uv.push(j/sides,f)
        const k=base+i*(sides+1)+j
        if(j<sides&&i<length)indices.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1)
      }
    }
  }
  ranges.push(indices.length)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('center',new T.Float32BufferAttribute(center,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  return {g,ranges}
}
export class Boost{
  private readonly power={value:new T.Vector3()}
  private readonly jets=makeJets()
  private readonly mesh:T.Mesh
  private gear=1
  private throttle=0
  flash=0
  constructor(scene:T.Scene,private c:Climate){
    const mat=new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment,uniforms:{...c.uniforms,intensity:this.power},
      transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,depthWrite:false
    })
    this.mesh=new T.Mesh(this.jets.g,mat)
    this.mesh.visible=false;this.mesh.frustumCulled=false;this.mesh.renderOrder=4;scene.add(this.mesh)
  }
  reset(){
    this.mesh.visible=false;this.flash=this.throttle=0;this.gear=1
    this.c.uniforms.uFlash.value=0
  }
  update(car:Vehicle,p:Pose,dt:number){
    const id=car.model.id
    const shift=this.gear!==car.gear
    this.flash=Math.max(0,this.flash-dt*5.45)
    if(car.ignition==='running'&&(shift&&car.rpm>2000||this.throttle>.65&&car.engine.throttle<.2&&car.rpm>3700))
      this.flash=shift?1:.76
    this.gear=car.gear;this.throttle=car.engine.throttle
    this.c.uniforms.uFlash.value=this.flash
    this.mesh.visible=this.flash+car.boost>.024
    if(this.mesh.visible){
      const {g,ranges}=this.jets
      g.setDrawRange(ranges[id],ranges[id+1]-ranges[id])
      this.power.value.set(car.boost,this.flash,clamp(car.speed/64))
      this.mesh.position.set(p.x,p.y,p.z)
      this.mesh.rotation.set(p.pitch,-p.yaw,p.roll,'YXZ')
    }
    return points[id]
  }
}
