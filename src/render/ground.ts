import * as T from 'three'
import {clamp,smooth} from '../math'
import {RoadNetwork,sampleBuffer} from '../world/roads'
import type {Climate} from './light'
import {groundMaterial} from './ground-shader'

const tileSize=216
function tileIndices(n:number,step:number){
  // A fan at the border preserves the finest edge spacing at every detail level.
  const idx:number[]=[],r=n+1
  for(let j=0;j<n;j+=step)for(let i=0;i<n;i+=step){
    const a=j*r+i,b=a+step,c=b+step*r,d=a+step*r
    if(step===1||(i&&j&&i+step<n&&j+step<n))idx.push(a,d,b,d,c,b)
    else{
      const mid=a+Math.floor(step*.5)*(r+1)
      for(let k=0;k<step;k++){
        if(!i)idx.push(mid,a+k*r,a+(k+1)*r)
        if(!j)idx.push(mid,b-k,b-k-1)
        if(i+step===n)idx.push(mid,c-k*r,c-(k+1)*r)
        if(j+step===n)idx.push(mid,d+k,d+k+1)
      }
      if(i)idx.push(mid,a,d)
      if(j)idx.push(mid,b,a)
      if(i+step<n)idx.push(mid,c,b)
      if(j+step<n)idx.push(mid,d,c)
    }
  }
  return new Uint16Array(idx)
}
type Tile={x:number,z:number,base:number,n:number,stitch?:Uint32Array}

// Stitch a coarse perimeter tile directly to all six segments of a fine
// neighbor. Interpolating just the endpoints leaves holes over steep slopes.
function stitch(tile:Tile,tiles:Tile[]){
  if(tile.n!==12)return
  const adjacent=tiles.find(t=>t.n===72&&Math.abs(t.x-tile.x)+Math.abs(t.z-tile.z)===tileSize)
  if(!adjacent)return
  const dx=Math.sign(adjacent.x-tile.x),dz=Math.sign(adjacent.z-tile.z)
  const idx:number[]=[]
  for(let j=0;j<12;j++)for(let i=0;i<12;i++){
    const a=tile.base+j*13+i,b=a+1,c=b+13,d=a+13
    const fan=(apex:number,start:number,step:number)=>{
      for(let k=0;k<6;k++)idx.push(apex,start+k*step,start+(k+1)*step)
    }
    const origin=adjacent.base
    if(dx<0&&!i)fan(b,origin+72+j*6*73,73)
    else if(dz<0&&!j)fan(d,origin+72*73+(i+1)*6,-1)
    else idx.push(a,d,b)
    if(dx>0&&i===11)fan(d,origin+(j+1)*6*73,-73)
    else if(dz>0&&j===11)fan(b,origin+i*6,1)
    else idx.push(d,c,b)
  }
  tile.stitch=new Uint32Array(idx)
}
const levels=[tileIndices(72,1),tileIndices(72,3),tileIndices(72,6),tileIndices(12,1)]
export class Land {
  private readonly tiles:Tile[]=[]
  readonly ground:T.Mesh
  readonly roads:T.Mesh
  private lastX=Infinity
  private lastZ=Infinity
  private lastTier=-1
  private readonly strips:{x:number,z:number,r:number,indices:Uint32Array}[]=[]
  private forward=new T.Vector3()
  private lastForward=new T.Vector3()
  private lastAngle=0
  constructor(scene:T.Scene,net:RoadNetwork,env:Climate,canopy:T.Texture){
    const mat=groundMaterial(env,canopy),geo=new T.BufferGeometry()
    let size=0
    for(let i=-10;i<10;i++)for(let j=-10;j<10;j++){
      const n=i>=-7&&i<7&&j>=-7&&j<6?72:12
      this.tiles.push({x:i*tileSize,z:j*tileSize,base:size,n})
      size+=(n+1)**2
    }
    const pos=new Float32Array(size*3),trail=new Float32Array(size*4),norm=new Float32Array(size*3)
    const h=sampleBuffer()
    const borders=new Map<number,number>()
    for(const tile of this.tiles){
      stitch(tile,this.tiles)
      const {x,z,n,base}=tile,step=tileSize/n,r=n+1
      for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
        const k=base+j*r+i
        net.terrain(x+i*step,z+j*step,h)
        pos[k*3]=h.x;pos[k*3+2]=h.z
        pos[k*3+1]=h.y-.076-.19*(1-smooth(0,2,h.groundOffset))
        trail[k*4]=h.groundOffset
      }
      for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
        const k=base+j*r+i
        norm[3*k]=(pos[(i?k-1:k)*3+1]-pos[(i<n?k+1:k)*3+1])/((i&&i<n?2:1)*step)
        norm[3*k+1]=1
        norm[3*k+2]=(pos[(j?k-r:k)*3+1]-pos[(j<n?k+r:k)*3+1])/((j&&j<n?2:1)*step)
        if(!i||!j||i===n||j===n){
          // All road and terrain positions lie on an integral 3 m world grid.
          const key=pos[k*3]*8192+pos[k*3+2],other=borders.get(key)
          if(other===undefined)borders.set(key,k)
          else for(const axis of [0,2]){
            const a=k*3+axis,b=other*3+axis
            norm[a]=norm[b]=(norm[a]+norm[b])*.5
          }
        }
      }
    }
    geo.setAttribute('position',new T.BufferAttribute(pos,3))
    geo.setAttribute('trail',new T.BufferAttribute(trail,4))
    geo.setAttribute('normal',new T.BufferAttribute(norm,3))
    geo.setIndex(new T.BufferAttribute(new Uint32Array(1024*1024),1).setUsage(T.DynamicDrawUsage))
    this.ground=new T.Mesh(geo,mat);this.ground.frustumCulled=false
    // A cubemap face is only 32–256 pixels. Its proxy samples the same heightfield
    // and occlusion atlas, omitting all sub-pixel road cuts and terrain stitching.
    const proxyGeo=new T.PlaneGeometry(3780,3780,126,126)
    proxyGeo.rotateX(-Math.PI/2)
    const pp=proxyGeo.getAttribute('position')
    for(let k=0;k<pp.count;k++)pp.setY(k,net.terrain(pp.getX(k),pp.getZ(k),h).y-.19)
    proxyGeo.computeVertexNormals()
    proxyGeo.setAttribute('trail',new T.BufferAttribute(new Float32Array(pp.count*4),4))
    const proxy=new T.Mesh(proxyGeo,mat)
    proxy.layers.set(1)
    scene.add(proxy)
    this.roads=new T.Mesh(roadSurface(net),mat)
    // Compact visible strips into one draw. Build conservative bounds once.
    const surface=this.roads.geometry,points=surface.attributes.position
    const ids=surface.index!.array
    const box=new T.Box3(),center=new T.Vector3()
    for(let i=0;i<ids.length;i+=1152){
      const slice=Uint32Array.from(ids.subarray(i,i+1152))
      box.makeEmpty()
      for(const k of slice)box.expandByPoint(center.fromBufferAttribute(points,k))
      box.getCenter(center)
      this.strips.push({x:center.x,z:center.z,r:box.max.distanceTo(center),indices:slice})
    }
    surface.index!.setUsage(T.DynamicDrawUsage)
    const lanes=new T.Mesh(roadSurface(net,true),mat)
    lanes.layers.set(1)
    scene.add(this.ground,this.roads,lanes)
    this.setDetail(0,0,1)
  }
  setDetail(x:number,z:number,tier:number,eye?:T.PerspectiveCamera){
    // Cull whole tiles behind the driver. The guard band covers the boom,
    // tile radius and motion between index updates. Probes use another mesh.
    if(eye)eye.getWorldDirection(this.forward)
    const angle=eye?Math.atan(Math.tan(eye.fov*Math.PI/360)*eye.aspect):Math.PI
    if(tier===this.lastTier&&Math.abs(x-this.lastX)<44&&Math.abs(z-this.lastZ)<44&&
        this.forward.dot(this.lastForward)>.982&&angle<=this.lastAngle+.06)return
    this.lastForward.copy(this.forward)
    this.lastAngle=angle
    const cutoff=angle<1.16&&Math.abs(this.forward.y)<.44?Math.cos(angle+.41):-1
    this.lastX=x;this.lastZ=z;this.lastTier=tier
    const roads=this.roads.geometry,roadIndex=roads.index!
    let total=0
    for(const strip of this.strips){
      const dx=strip.x-x,dz=strip.z-z,d=Math.hypot(dx,dz)
      if(dx*this.forward.x+dz*this.forward.z<d*cutoff-strip.r*2-89)continue
      roadIndex.array.set(strip.indices,total);total+=strip.indices.length
    }
    roadIndex.clearUpdateRanges();roadIndex.addUpdateRange(0,total);roadIndex.needsUpdate=true
    roads.setDrawRange(0,total)
    const geo=this.ground.geometry,index=geo.index!,a=index.array
    let count=0
    for(const tile of this.tiles){
      const dist=Math.hypot(tile.x+108-x,tile.z+108-z)
      if(dist>1075+tier*210)continue
      if(this.forward.x*(tile.x+108-x)+this.forward.z*(tile.z+108-z)<dist*cutoff-236)continue
      if(tile.stitch){
        a.set(tile.stitch,count);count+=tile.stitch.length
        continue
      }
      const level=tile.n===12?3:dist<199+tier*38?0:dist<493+tier*78?1:2
      const pattern=levels[level]
      for(let j=0;j<pattern.length;j++)a[count++]=pattern[j]+tile.base
    }
    if(count>a.length)throw Error('Terrain index budget exceeded')
    index.clearUpdateRanges();index.addUpdateRange(0,count);index.needsUpdate=true
    geo.setDrawRange(0,count)
  }
}

function roadSurface(net:RoadNetwork,proxy=false){
  const pos:number[]=[],tr:number[]=[],idx:number[]=[]
  const h=sampleBuffer()
  const joins=net.routes.slice(1).flatMap(r=>[r.points[0],r.points.at(-1)!])
  for(const r of net.routes){
    const w=r.width,offsets=proxy?[-w,0,w]:[-w-1.43,-w-.54,-w,-w*.5,0,w*.5,w,w+.54,w+1.43]
    const stride=offsets.length
    for(let i=0;i<r.points.length;i++){
      if(proxy&&i%4&&i<r.points.length-1)continue
      const p=r.points[i],sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
      let nearest=Infinity
      for(const j of joins)nearest=Math.min(nearest,Math.hypot(p.x-j.x,p.z-j.z))
      const blend=smooth(6,15,nearest)
      for(let j=0;j<stride;j++){
        const t=offsets[j],x=p.x+t*cos,z=p.z+t*sin,k=pos.length/3
        net.terrain(x,z,h)
        const lip=clamp(Math.abs(t)-w-.89)*.44
        pos.push(x,h.y+.008+.006*r.id-lip,z)
        tr.push(t,p.s,r.id===1?-w:w,blend)
        if(i&&j)idx.push(k-1,k-stride,k,k-1,k-stride-1,k-stride)
      }
    }
  }
  if(!proxy)for(const p of joins){
    // The apron fans meet exactly at the graph nodes.
    const base=pos.length/3
    pos.push(p.x,p.y+.001,p.z);tr.push(0,0,6,0)
    for(let i=0;i<=36;i++){
      const x=p.x+Math.cos(i*Math.PI/18)*6.5,z=p.z+Math.sin(i*Math.PI/18)*6.5
      pos.push(x,net.terrain(x,z).y-.012,z);tr.push(1,i,6,0)
      if(i)idx.push(base,base+i,base+i+1)
    }
  }
  const step=proxy?4:1,row=40/step+1
  for(let j=0;j<=24;j+=step)for(let i=0;i<=40;i+=step){
    const x=i-20,z=j*.795-4.5,k=pos.length/3
    pos.push(x,net.terrain(x,z).y+.011,z)
    tr.push(x,z,25,0)
    if(i&&j)idx.push(k-1,k-row-1,k,k-row-1,k-row,k)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('trail',new T.Float32BufferAttribute(tr,4))
  geo.setIndex(idx);geo.computeVertexNormals()
  return geo
}
