import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {TAU} from '../math'

export type Vec=[number,number,number]
export type Paint=string|number|T.Color
const cube=new T.BoxGeometry(),rounds=new Map<string,T.BufferGeometry>()
const colors=new Map<Paint,T.Color>()
const euler=new T.Euler(),q=new T.Quaternion(),m=new T.Matrix4(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
const vertical=new T.Vector3(0,1,0),normalMatrix=new T.Matrix3(),normal=new T.Vector3()
function tint(v:Paint){
  if(typeof v==='object')return v
  if(!colors.has(v))colors.set(v,new T.Color(v))
  return colors.get(v)!
}
const zero:Vec=[0,0,0]

/** Bake like-shaded pieces into an indexed mesh. The fourth pigment channel
 * identifies the local surface finish (lamp, rubber, glass, wood, etc.). */
export class Batch {
  readonly positions:number[]=[]
  readonly tones:number[]=[]
  readonly coords:number[]=[]
  readonly indices:number[]=[]
  private readonly smooth:{start:number,normals:Float32Array}[]=[]
  get count(){return this.positions.length/3}
  point(x:number,y:number,z:number,color:Paint,part=0,u=0,v=0){
    const id=this.count,rgb=tint(color)
    this.positions.push(x,y,z)
    this.tones.push(rgb.r,rgb.g,rgb.b,part)
    this.coords.push(u,v)
    return id
  }
  grid(cols:number,rows:number,point:(u:number,v:number)=>Vec,color:Paint,part=0,
        normalAt?:(u:number,v:number,p:Vec)=>Vec){
    const start=this.count
    const normals=normalAt?new Float32Array((cols+1)*(rows+1)*3):undefined
    if(normals)this.smooth.push({start,normals})
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,p=point(u,v)
      if(normalAt&&normals)normals.set(normalAt(u,v,p),(this.count-start)*3)
      this.point(p[0],p[1],p[2],color,part,u,v)
      if(i<cols&&j<rows){
        const o=start+j*(cols+1)+i
        this.indices.push(o,o+1,o+cols+1,o+cols+1,o+1,o+cols+2)
      }
    }
  }
  quad(p:Vec,q:Vec,r:Vec,s:Vec,color:Paint,part=0){
    const start=this.count
    this.point(...p,color,part,0,0);this.point(...q,color,part,1,0)
    this.point(...r,color,part,1,1);this.point(...s,color,part,0,1)
    this.indices.push(start,start+1,start+2,start,start+2,start+3)
  }
  add(g:T.BufferGeometry,matrix:T.Matrix4,col:Paint,part=0){
    const pos=g.attributes.position,uv=g.attributes.uv,idx=g.index,start=this.count,elem=matrix.elements
    // RoundedBoxGeometry is non-indexed. Keep its authored normal field so
    // machined edges remain rounded after batching and non-uniform scaling.
    const source=g.attributes.normal
    const normals=source&&g instanceof RoundedBoxGeometry?new Float32Array(pos.count*3):undefined
    if(normals){normalMatrix.getNormalMatrix(matrix);this.smooth.push({start,normals})}
    for(let i=0;i<pos.count;i++){
      if(normals)normal.fromBufferAttribute(source,i).applyNormalMatrix(normalMatrix).toArray(normals,i*3)
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
      this.point(elem[0]*x+elem[4]*y+elem[8]*z+elem[12],
        elem[1]*x+elem[5]*y+elem[9]*z+elem[13],
        elem[2]*x+elem[6]*y+elem[10]*z+elem[14],col,part,uv?.getX(i),uv?.getY(i))
    }
    if(idx)for(let i=0;i<idx.count;i++)this.indices.push(start+idx.getX(i))
    else for(let i=0;i<pos.count;i++)this.indices.push(start+i)
  }
  block(pos:Vec,size:Vec,col:Paint,part=0,rotation:Vec=zero,round=0){
    let g:T.BufferGeometry=cube
    if(round>0){
      const key=size.join('_')+'_'+round
      if(!rounds.has(key))rounds.set(key,new RoundedBoxGeometry(...size,1,round))
      g=rounds.get(key)!
    }
    q.setFromEuler(euler.set(...rotation,'YXZ'))
    m.compose(a.set(...pos),q,round?b.setScalar(1):b.set(...size))
    this.add(g,m,col,part)
  }
  beam(p:Vec,end:Vec,width:number,depth:number,col:Paint,part=0){
    a.set(...p);b.set(...end);c.subVectors(b,a)
    const len=c.length()
    if(len<.00001)return
    q.setFromUnitVectors(vertical,c.normalize())
    m.compose(a.lerp(b,.5),q,c.set(width,len,depth))
    this.add(cube,m,col,part)
  }
  rod(p:Vec,end:Vec,radius:number,col:Paint,part=0,n=8,top=radius){
    const key='rod'+n+'_'+(top/radius)
    if(!rounds.has(key))rounds.set(key,new T.CylinderGeometry(top/radius,1,1,n))
    a.set(...p);b.set(...end);c.subVectors(b,a)
    const len=c.length()
    q.setFromUnitVectors(vertical,c.normalize())
    m.compose(a.lerp(b,.5),q,c.set(radius,len,radius))
    this.add(rounds.get(key)!,m,col,part)
  }
  oval(pos:Vec,r:Vec,col:Paint,part=0,rotation:Vec=zero,n=16){
    const key='sphere'+n
    if(!rounds.has(key))rounds.set(key,new T.SphereGeometry(1,n,Math.max(5,n/2)))
    q.setFromEuler(euler.set(...rotation,'YXZ'))
    m.compose(a.set(...pos),q,b.set(...r))
    this.add(rounds.get(key)!,m,col,part)
  }
  hoop(pos:Vec,r:number,tube:number,col:Paint,part=0,rotation:Vec=zero,n=30){
    const key='hoop'+n+'_'+tube/r
    if(!rounds.has(key))rounds.set(key,new T.TorusGeometry(1,tube/r,6,n))
    q.setFromEuler(euler.set(...rotation,'YXZ'))
    this.add(rounds.get(key)!,m.compose(a.set(...pos),q,b.setScalar(r)),col,part)
  }
  tube(path:Vec[],width:number,col:Paint,part=0,segments=18){
    const line=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)))
    const g=new T.TubeGeometry(line,segments,width,5,false)
    this.add(g,m.identity(),col,part)
    g.dispose()
  }
  geometry(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('pigment',new T.Float32BufferAttribute(this.tones,4))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.coords,2))
    g.setIndex(this.indices);g.computeVertexNormals();g.computeBoundingSphere()
    for(const {start,normals} of this.smooth)g.attributes.normal.array.set(normals,start*3)
    return g
  }
}
export function matrixFor(pos:Vec,yaw=0,scale:Vec=[1,1,1],pitch=0,roll=0){
  q.setFromEuler(euler.set(pitch,-yaw,roll,'YXZ'))
  return m.compose(a.set(...pos),q,b.set(...scale))
}
export function ring(radius:number,steps:number,y:number):Vec[]{
  return Array.from({length:steps+1},(_,i)=>[Math.cos(i*TAU/steps)*radius,y,Math.sin(i*TAU/steps)*radius])
}
