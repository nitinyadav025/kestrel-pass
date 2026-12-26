import * as T from 'three'
import type {Vehicle} from '../sim/vehicle'
import {clamp} from '../math'
import {common,type Climate} from './light'

const capacity=2048
const track=()=>({x:0,y:0,z:0,dx:0,dz:0,mark:false,opacity:0})

/** Four independent strips. Start a new one on every loss of wheel contact. */
export class Tracks{
  private cursor=0
  private count=0
  private tracks=Array.from({length:4},track)
  private readonly pos=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage)
  private readonly ink=new T.BufferAttribute(new Float32Array(capacity*16),4).setUsage(T.DynamicDrawUsage)
  private readonly geometry=new T.BufferGeometry()
  readonly mesh:T.Mesh
  constructor(scene:T.Scene,c:Climate){
    const index=new Uint16Array(6*capacity)
    for(let i=0;i<capacity;i++){
      const k=i*4
      index.set([k,k+2,k+1,k+1,k+2,k+3],i*6)
    }
    const g=this.geometry
    g.setIndex(new T.BufferAttribute(index,1));g.setAttribute('position',this.pos)
    g.setAttribute('ink',this.ink);g.setDrawRange(0,0)
    const m=new T.ShaderMaterial({
      side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,uniforms:c.uniforms,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      vertexShader:`
        attribute vec4 ink;varying vec4 vInk;varying vec3 vP;
        void main(){
          vP=position;vInk=ink;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        }`,
      fragmentShader:common+`
        varying vec4 vInk;varying vec3 vP;
        void main(){
          float t=uTime-vInk.w;
          if(t>72.)discard;
          float u=vInk.x;
          float groove=step(.325,abs(fract(u*4.)-.5))*vInk.z;
          float band=1.-smoothstep(.38,.5,abs(u-.5));
          float pattern=.62+.38*noiseL(vP.xz*18.)-.32*groove;
          float a=(1.-smoothstep(19.,72.,t))*vInk.y*band*pattern*(1.-uWet*.44);
          gl_FragColor=vec4(air(mix(vec3(.057,.035,.017),vec3(.005,.006,.007),vInk.z),vP),a);
        }`
    })
    this.mesh=new T.Mesh(g,m);this.mesh.frustumCulled=false;this.mesh.renderOrder=2
    this.mesh.visible=false
    scene.add(this.mesh)
  }
  interrupt(){for(const t of this.tracks)t.mark=false}
  update(car:Vehicle,time:number){
    const first=this.cursor
    let written=0
    for(let i=0;i<4;i++){
      const w=car.wheels[i],t=this.tracks[i],s=w.sample
      const paved=s.surface==='asphalt'||s.surface==='puddle'
      const a=clamp((w.slip-.081)*4.6)
      const opacity=(!w.attached?1:paved?a:.36+a*.55)*clamp((car.speed-1)*.35)
      if(opacity<.033||w.load<20&&w.attached){t.mark=false;continue}
      const angle=car.pose.yaw+w.steer,dx=.119*Math.cos(angle),dz=.119*Math.sin(angle)
      const separation=Math.hypot(t.x-s.x,t.z-s.z)
      if(t.mark&&separation<.146)continue
      const y=s.y+.024
      if(t.mark&&separation<6){
        const q=this.cursor*4
        this.pos.setXYZ(q,t.x-t.dx,t.y,t.z-t.dz)
        this.pos.setXYZ(q+1,t.x+t.dx,t.y,t.z+t.dz)
        this.pos.setXYZ(q+2,s.x-dx,y,s.z-dz)
        this.pos.setXYZ(q+3,s.x+dx,y,s.z+dz)
        for(let k=0;k<4;k++)this.ink.setXYZW(q+k,k%2,k<2?t.opacity:opacity,+paved,time)
        this.cursor=(this.cursor+1)%capacity
        written++
      }
      t.x=s.x;t.y=y;t.z=s.z;t.dx=dx;t.dz=dz;t.opacity=opacity;t.mark=true
    }
    if(!written)return
    this.count=Math.min(capacity,this.count+written)
    this.mesh.visible=true
    this.geometry.setDrawRange(0,this.count*6)
    for(const attr of [this.pos,this.ink]){
      const stride=4*attr.itemSize
      attr.addUpdateRange(first*stride,Math.min(written,capacity-first)*stride)
      if(first+written>capacity)attr.addUpdateRange(0,(first+written-capacity)*stride)
      attr.needsUpdate=true
    }
  }
}
