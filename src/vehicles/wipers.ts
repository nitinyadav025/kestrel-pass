import * as T from 'three'
import {TAU,clamp} from '../math'
import {Batch} from '../render/geometry'
import {type Coachwork,F,graphite,seal} from './coachwork'

/** Each blade and arm slides along the model's curved windscreen. Bake the
 * sweep once to avoid per-frame spline evaluation or retaining the body builder. */
export class Wipers{
  readonly mesh:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private readonly sweep:Float32Array[]=[]
  private phase=0
  private position=0
  constructor(shape:Coachwork,material:T.ShaderMaterial){
    const b=new Batch(),dir=shape.gt?1:-1,segments=16
    const panes=shape.gt?[.108,.519]:[.481,.892]
    const aspect=[1.62,1.88,2.03][shape.m.id],pane=shape.windshield
    const profile=[[0,-.006],[.003,-.006],[.011,-.003],[.011,.003],[.003,.006],[0,.006]]
    for(let step=0;step<=48;step++){
      const a=step/48*1.535,c=Math.cos(a),s=Math.sin(a)
      const positions:number[]=[]
      for(const pivot of panes)for(const arm of [false,true]){
        const at=(u:number,v:number)=>{
          const [h,w]=profile[Math.round(v*5)]
          const r=arm?.215*u:.041+.343*u
          const slope=.047+.026*r,offset=arm?slope*u:slope
          const x=pivot+dir*(c*r-s*(offset+w)/aspect)
          const y=.018+aspect*s*r+c*(offset+w)
          return pane(clamp(x),clamp(y),h+(arm?.031:.017))
        }
        if(!step)b.grid(segments,5,at,arm?graphite:seal,F.satin)
        for(let j=0;j<=5;j++)for(let i=0;i<=segments;i++)positions.push(...at(i/segments,j/5))
      }
      this.sweep.push(new Float32Array(positions))
    }
    this.mesh=new T.Mesh(b.geometry(),material)
    this.mesh.frustumCulled=false
    this.mesh.layers.enable(4)
  }
  update(dt:number,active:boolean){
    if(!active&&!this.phase)return
    this.phase+=dt*.83
    if(this.phase>=1)this.phase=active?this.phase%1:0
    this.set(24-24*Math.cos(this.phase*TAU))
  }
  park(){this.set(0);this.phase=0}
  private set(position:number){
    if(this.position===position)return
    this.position=position
    const i=Math.min(47,Math.floor(position)),a=this.sweep[i],b=this.sweep[i+1],t=position-i
    const g=this.mesh.geometry,p=g.attributes.position
    for(let j=0;j<a.length;j++)p.array[j]=a[j]+(b[j]-a[j])*t
    p.needsUpdate=true;g.computeVertexNormals()
  }
}
