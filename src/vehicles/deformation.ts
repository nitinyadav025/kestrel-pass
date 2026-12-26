import type * as T from 'three'
import type {Impact} from '../sim/damage'

/** Replay damage from pristine vertices. A rigid lens and its surround must
 * undergo the same displacement, and untouched highlights must stay smooth. */
export class Deformation{
  private original?:Float32Array
  private normals?:Float32Array
  constructor(private readonly geometry:T.BufferGeometry){}
  apply(impacts:Impact[]){
    const geo=this.geometry,p=geo.attributes.position,n=geo.attributes.normal
    if(!impacts.length&&!this.original)return
    const raw=this.original??=new Float32Array(p.array)
    const smooth=this.normals??=new Float32Array(n.array)
    p.array.set(raw);n.array.set(smooth)
    for(const impact of impacts){
      const {x:cx,z:cz,radius,depth}=impact
      const length=Math.hypot(cx,cz)||1
      const ux=-cx/length,uz=-cz/length
      for(let j=0;j<p.count;j++){
        const i=j*3,x=raw[i],y=raw[i+1],z=raw[i+2]
        const dx=x-cx,dy=y-.55,dz=z-cz,d2=dx*dx+dy*dy+dz*dz
        if(d2>=radius*radius)continue
        const d=Math.sqrt(d2),q=1-d/radius
        const a=37*x+6*y,b=24*z+16*y
        const fold=Math.sin(a)*Math.cos(b),amount=depth*q**1.37
        const fx=ux*(1+.27*fold),fy=.33*fold+.18,fz=uz*(1+.22*fold)
        p.setXYZ(j,p.getX(j)+fx*amount,p.getY(j)+fy*amount,p.getZ(j)+fz*amount)
        // Differentiate the displacement at the vertex. Avoid recomputing all
        // normals, which would flatten rounded trim after even a minor scratch.
        const nx=n.getX(j),ny=n.getY(j),nz=n.getZ(j)
        const radial=(nx*fx+ny*fy+nz*fz)*1.37*depth*q**.37/(radius*Math.max(.001,d))
        const weight=amount*(.27*ux*nx+.33*ny+.22*uz*nz)
        const da=weight*Math.cos(a)*Math.cos(b),db=-weight*Math.sin(a)*Math.sin(b)
        const l=nx+dx*radial-37*da,m=ny+dy*radial-6*da-16*db,r=nz+dz*radial-24*db
        const inverse=1/Math.max(.00001,Math.hypot(l,m,r))
        n.setXYZ(j,l*inverse,m*inverse,r*inverse)
      }
    }
    p.needsUpdate=n.needsUpdate=true
    geo.computeBoundingSphere()
  }
}
