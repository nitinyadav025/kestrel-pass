import {clamp, mix, noise, smooth, wrap} from '../math'

export const zones = ['Hemlock Run','Mill Creek','Orchard Valley','Kestrel Pass','Alder Quay'] as const
export type Surface = 'asphalt'|'gravel'|'grass'|'dirt'|'puddle'
export type XZ = {x:number,z:number}
export type Waypoint = XZ & {y:number,yaw:number,s:number}
export type Route = {id:number,name:string,points:Waypoint[],length:number,width:number,start:Waypoint}
export type Sample = Waypoint & {
  route:number, surface:Surface, distance:number, width:number, lateral:number,
  roadX:number, roadZ:number, groundOffset:number, lot:boolean
}
export const sampleBuffer = ():Sample=>({
  x:0,z:0,y:0,yaw:0,s:0,route:0,surface:'asphalt',distance:0,width:0,lateral:0,roadX:0,roadZ:0,groundOffset:0,lot:false
})
export interface Ground {
  sample(x:number,z:number,out?:Sample):Sample
}
type Knot = [number,number]
const mill:Knot=[-243,17],east:Knot=[449,-69],north:Knot=[52,-502],west:Knot=[-419,-319]
const harborWest:Knot=[-104,17],harborEast:Knot=[283,17]
export function harborBlend(x:number,z:number){
  return 1-smooth(0,138,Math.max(Math.abs(x)-204,Math.abs(z-430)-119))
}
export const onQuay=(x:number,z:number)=>Math.abs(x)<199&&z>314&&z<545
const tracks:Knot[][]=[
  [mill,harborWest,[0,17],[140,17],harborEast,[370,-12],east,[461,-191],[355,-263],[308,-379],[197,-458],north,[-93,-515],[-236,-481],[-308,-385],west,[-527,-195],[-497,-68],[-396,5]],
  [mill,[-265,-68],[-227,-138],[-204,-228],[-109,-267],[-49,-348],[32,-388],north],
  [west,[-634,-385],[-806,-239],[-799,-86],[-904,89],[-844,270],[-640,476],[-459,459],[-316,545],[-124,622],[162,622],[405,607],[511,465],[702,310],[685,188],[564,130],east],
  [north,[123,-674],[294,-763],[446,-726],[520,-817],[699,-908],[890,-896],[1012,-781],[940,-630],[803,-574],[656,-582],[623,-541],[680,-494],[874,-465],[903,-413],[857,-379],[629,-377],[558,-307],[589,-261],[770,-239],[828,-145],[774,-62],[563,-89],east],
  [harborWest,[-107,85],[-190,161],[-236,244],[-218,323],[-171,360],[-120,360],[-58,360],[30,360],[147,360],[201,356],[262,315],[280,237],[246,134],[281,72],harborEast]
]
const junctions=[mill,west,north,east,harborWest,harborEast]
const widths=[4.8,3.75,4.1,4.45,5.8]
const starts=[3,2,9,8,6]
const gridKey=(i:number,j:number)=>(i+256)*512+j+256
const gridSize=32
type Segment = {a:Waypoint,b:Waypoint,id:number,dx:number,dz:number,inv:number}
function catmull(a:number,b:number,c:number,d:number,t:number) {
  return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
}
// Slow geology is continuous across all roads. Local relief fades out under graded surfaces.
export function elevation(x:number,z:number) {
  const flat = smooth(32,145,Math.max(Math.abs(x)-235,Math.abs(z-12)))
  const ridge = smooth(120,925,x)*smooth(135,885,-z+75)
  return (1-harborBlend(x,z))*flat*(8*Math.sin(z*.009+x*.003)+4.5*Math.sin(x*.014-z*.004)+6*Math.cos(x*.004+z*.011)+110*ridge)
}
export function lotDistance(x:number,z:number) {
  return Math.max(Math.abs(x)-20,Math.abs(z-6.25)-10.75)
}
export function vergeHeight(x:number,z:number,edge:number) {
  if(edge<=0) return 0
  const b = smooth(1,25,edge), high = smooth(5,71,edge)
  const rough = .12*(noise(x*.54,z*.54)-.5) + .32*(noise(x*.15,z*.15)-.5)
  const woods=1-smooth(65,300,z)
  const ridge=smooth(230,640,x)*smooth(60,390,-z)
  return (1-harborBlend(x,z))*(smooth(0,1.4,edge)*rough + b*(.65+3*woods+ridge*5)*(noise(x*.038,z*.038)-.3)
    + high*(3+19*woods+45*ridge)*(noise(x*.009,z*.009)-.23))
}
export class RoadNetwork implements Ground {
  readonly routes:Route[]=[]
  private readonly grid=new Map<number,Segment[]>()
  private readonly all:Segment[]=[]
  private readonly scratch = sampleBuffer()
  constructor(){
    tracks.forEach((knots,id)=>{
      const closed=id===0,n=knots.length
      const point=(i:number)=>knots[closed?(n+i)%n:clamp(i,0,n-1)]
      const points:Waypoint[]=[]
      let start=0,s=0
      const append=(x:number,z:number)=>{
        const a=points.at(-1)
        if(a) s+=Math.hypot(x-a.x,z-a.z)
        points.push({x,z,y:elevation(x,z),s,yaw:0})
      }
      for(let i=0;i<n-Number(!closed);i++){
        const a=point(i-1),b=point(i),c=point(i+1),d=point(i+2)
        if(i===starts[id]) start=points.length
        const count=Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/3)
        for(let j=0;j<count;j++){
          const t=j/count
          append(catmull(a[0],b[0],c[0],d[0],t),catmull(a[1],b[1],c[1],d[1],t))
        }
      }
      append(...point(closed?0:n-1))
      for(let i=0;i<points.length;i++){
        const prev=points[i-1]??points[closed?points.length-2:0],next=points[i+1]??points[closed?1:i]
        points[i].yaw=Math.atan2(next.x-prev.x,prev.z-next.z)
        if(i) this.index(points[i-1],points[i],id)
      }
      this.routes.push({id,points,start:points[start],name:zones[id],length:s,width:widths[id]})
    })
  }
  private index(a:Waypoint,b:Waypoint,id:number){
    const dx=b.x-a.x,dz=b.z-a.z,seg={a,b,id,dx,dz,inv:1/(dx*dx+dz*dz)}
    this.all.push(seg)
    for(let i=Math.floor((Math.min(a.x,b.x)-80)/gridSize);i<=Math.floor((Math.max(a.x,b.x)+80)/gridSize);i++){
      for(let j=Math.floor((Math.min(a.z,b.z)-80)/gridSize);j<=Math.floor((Math.max(a.z,b.z)+80)/gridSize);j++){
        const k=gridKey(i,j)
        let cell=this.grid.get(k)
        if(!cell) this.grid.set(k,cell=[])
        cell.push(seg)
      }
    }
  }
  private nearest(x:number,z:number,segments:Segment[],out:Sample) {
    let d2=Infinity,t=0,best=segments[0]
    for(let i=0;i<segments.length;i++){
      const seg=segments[i],ax=x-seg.a.x,az=z-seg.a.z
      const u=clamp((ax*seg.dx+az*seg.dz)*seg.inv)
      const dx=ax-seg.dx*u,dz=az-seg.dz*u,dd=dx*dx+dz*dz
      if(dd<d2){d2=dd;best=seg;t=u}
    }
    const {a,b,id}=best
    out.route=id;out.distance=Math.sqrt(d2);out.width=widths[id]
    out.roadX=mix(a.x,b.x,t);out.roadZ=mix(a.z,b.z,t)
    out.s=mix(a.s,b.s,t);out.yaw=a.yaw+wrap(b.yaw-a.yaw)*t
    out.lateral=(x-out.roadX)*Math.cos(out.yaw)+(z-out.roadZ)*Math.sin(out.yaw)
    return out
  }
  sample(x:number,z:number,out=sampleBuffer()):Sample {
    const cell=this.grid.get(gridKey(Math.floor(x/gridSize),Math.floor(z/gridSize)))
    this.nearest(x,z,cell??this.all,out)
    if(cell && out.distance>80) this.nearest(x,z,this.all,out)
    return this.finish(x,z,out)
  }
  // The terrain builder only needs the distance in the graded corridor.
  terrain(x:number,z:number,out=this.scratch) {
    const cell=this.grid.get(gridKey(Math.floor(x/gridSize),Math.floor(z/gridSize)))
    if(cell) this.nearest(x,z,cell,out)
    else {out.distance=150;out.width=4;out.route=0}
    return this.finish(x,z,out)
  }
  private finish(x:number,z:number,out:Sample){
    const lot=lotDistance(x,z)
    const edge=Math.min(lot,out.distance-out.width)
    const crown=-.048*smooth(0,4,out.distance)*smooth(-1,3,lot)
    out.x=x;out.z=z;out.lot=lot<=0
    out.groundOffset=edge
    let y=elevation(x,z)
    if(out.distance<26){
      // Flatten the road across its tangent, easing into the common junction
      // and back into the hillside so there is no curb-sized jump at the verge.
      let nearest=26*26
      for(let i=0;i<junctions.length;i++){
        const j=junctions[i]
        nearest=Math.min(nearest,(j[0]-x)**2+(j[1]-z)**2)
      }
      const grade=smooth(8,25,Math.sqrt(nearest))*(1-smooth(6,26,out.distance))
      y=mix(y,elevation(out.roadX,out.roadZ),grade)
    }
    const foothills=Math.max(0,Math.abs(x)-1170,Math.abs(z)-965)*.065
    out.y=y+crown+vergeHeight(x,z,edge)+foothills
    out.surface=out.lot?'asphalt':edge<=0?out.route===1?'dirt':'asphalt':edge<1.25?'gravel':'grass'
    return out
  }
  at(id:number,s:number):Waypoint{
    const r=this.routes[id],ps=r.points
    s=clamp(s,0,r.length)
    let lo=0,hi=ps.length-1
    while(hi-lo>1){const mid=(lo+hi)>>1;if(ps[mid].s<s) lo=mid;else hi=mid}
    const a=ps[lo],b=ps[hi],t=(s-a.s)/(b.s-a.s)
    const x=mix(a.x,b.x,t),z=mix(a.z,b.z,t)
    return {x,z,y:elevation(x,z),s,yaw:a.yaw+wrap(b.yaw-a.yaw)*t}
  }
}
