import * as T from 'three'
import {mix} from '../math'
import {Batch,type Vec} from '../render/geometry'
import {type Coachwork,sides,spline} from './coachwork'
import {sweeps} from './greenhouse'

/** The depth pass needs the silhouette, not the grille, instruments or treads.
 * Follow the same body stations, roof arch and hub transforms as the visible car. */
export function shadowHull(shape:Coachwork,shell:T.Group,root:T.Group,wheels:T.InstancedMesh){
  const b=new Batch(),{m,length,windows:[a,,,d,base,w]}=shape
  const paint=m.pigment
  const material=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
  const cross=(z:number,t:number):Vec=>shape.top(z,t)
  b.grid(10,36,(u,v)=>cross(mix(-length,length,v),u*2-1),paint)
  for(const s of sides){
    b.grid(36,1,(u,v)=>{
      const z=mix(-length,length,u),p=cross(z,s)
      return [p[0]*(.963+.037*v),mix(shape.lower,p[1],v),p[2]]
    },paint)
    b.grid(10,1,(u,v)=>{
      const p=cross(s*length,2*u-1)
      return [p[0],mix(shape.lower,p[1],v),p[2]]
    },paint)
    b.grid(26,2,(u,v)=>{
      const z=mix(a,d,u),h=spline(sweeps[m.id],z)
      if(!v)return [s*base,shape.shoulder(z)-.025,z]
      return [v===1?0:s*w,h-(v===1?0:.046),z]
    },'#252e35')
  }
  const rear=length-.055
  b.block([0,shape.lower,0],[m.width*.9,.035,m.length*.92],'#12161b')
  for(const side of sides){
    b.block([side*m.width*.323,shape.shoulder(length)-.11,rear],[.39,.085,.15],'#e92817')
    b.block([side*m.width*.327,shape.shoulder(-length)-.076,-rear],[.29,.098,.138],'#ced6ce')
  }
  if(!shape.suv)b.block([0,m.id===0?1.165:m.height-.203,length-.157],[m.width*.876,.035,.215],0)
  const hull=new T.Mesh(b.geometry(),material)
  hull.layers.set(2);shell.add(hull)
  const tire=new T.InstancedMesh(new T.CylinderGeometry(m.radius,m.radius,shape.suv?.29:.26,18).rotateZ(Math.PI/2),material,4)
  tire.instanceMatrix=wheels.instanceMatrix
  tire.frustumCulled=false
  tire.layers.set(2);root.add(tire)
  // Wet pavement blurs out the cabin, fine trim and wheel spokes. Reuse
  // the shadow geometry with a single interpolated color per surface.
  const geometry=hull.geometry
  const tone=geometry.getAttribute('pigment')
  const colors=new Float32Array(tone.count*3)
  for(let i=0;i<tone.count;i++)colors.set([tone.getX(i),tone.getY(i),tone.getZ(i)],3*i)
  geometry.setAttribute('color',new T.BufferAttribute(colors,3))
  const reflection=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
  reflection.layers.set(5);shell.add(reflection)
  const rubber=new T.InstancedMesh(tire.geometry,new T.MeshBasicMaterial({color:'#1b1c20'}),4)
  rubber.frustumCulled=false;rubber.instanceMatrix=wheels.instanceMatrix
  rubber.layers.set(5);root.add(rubber)
  return [reflection,rubber]
}
