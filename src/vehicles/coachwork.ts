import {clamp,mix,smooth,TAU} from '../math'
import {Batch,type Vec} from '../render/geometry'
import type {Model} from '../sim/models'

export const F={plain:0,paint:1,satin:2,chrome:3,rubber:4,rotor:5,caliper:6,
  optic:7,head:8,tail:9,signal:10,reverse:11,glass:12,plate:13,mirror:14,brake:15,
  screen:16,wood:17,carbon:18,led:19,rear:20,mesh:21,lens:22,running:23,
  blackGlass:24,seam:25,badge:26,tread:27,leather:28,aluminium:29,smoked:30,tyre:31,stitch:32,windshield:33,belt:34}
export const trim='#15191e',seal='#05070a',alloy='#cdd0d2',graphite='#353a40'
export const sides=[-1,1]
export const bell=(x:number)=>Math.exp(-x*x)
export function spline(keys:number[][],u:number,column=1){
  let i=0
  while(i<keys.length-2&&u>keys[i+1][0])i++
  const a=keys[Math.max(0,i-1)],b=keys[i],c=keys[i+1],d=keys[Math.min(keys.length-1,i+2)]
  const w=c[0]-b[0],t=clamp((u-b[0])/w),x=b[column],y=c[column]
  return mix(x,y,t*t*(3-2*t))+(t*(1-t))*w*((1-t)*(y-a[column])/(c[0]-a[0])-t*(d[column]-x)/(d[0]-b[0]))
}
export function curve(n:number,point:(t:number)=>Vec){
  return Array.from({length:n+1},(_,i)=>point(i/n))
}
export function line(b:Batch,points:Vec[],width=.0035,color=seal,part:number=F.seam,n=points.length*2){
  b.tube(points,width,color,part,n)
}
/** Differentiate the actual surface, independent of the irregular mesh density at the arches. */
export function surfaceNormal(fn:(u:number,v:number)=>Vec,u:number,v:number,sign=1):Vec{
  const e=.00036,a=fn(u-e,v),b=fn(u+e,v),c=fn(u,v-e),d=fn(u,v+e)
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],l=d[0]-c[0],m=d[1]-c[1],n=d[2]-c[2]
  const X=y*n-z*m,Y=z*l-x*n,Z=x*m-y*l
  const k=sign/(Math.hypot(X,Y,Z)||1)
  return [k*X,k*Y,k*Z]
}
export type Surface=(x:number,y:number,d:number)=>Vec

/** Trace a rounded profile. The grid follows its perimeter so the rolled lip,
 * recessed lining and back panel share a single contour, even on a curved nose. */
export function rounded(points:number[][],radius:number,steps=3){
  const loop:number[][]=[]
  for(let i=0;i<points.length;i++){
    const p=points[i],a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length]
    const lerp=(q:number[])=>{
      const s=Math.min(.46,(p[2]??radius)/Math.hypot(q[0]-p[0],q[1]-p[1]))
      return [mix(p[0],q[0],s),mix(p[1],q[1],s)]
    }
    const from=lerp(a),to=lerp(b)
    for(let j=0;j<=steps;j++){
      const t=j/steps
      loop.push([0,1].map(k=>mix(mix(from[k],p[k],t),mix(p[k],to[k],t),t)))
    }
    const next=b,run=Math.ceil(Math.hypot(next[0]-p[0],next[1]-p[1])/.067)
    const back=Math.min(.46,(b[2]??radius)/Math.hypot(b[0]-p[0],b[1]-p[1]))
    for(let j=1;j<run;j++)loop.push([0,1].map(k=>mix(to[k],mix(b[k],p[k],back),j/run)))
  }
  return loop
}
export function ellipse(x:number,y:number,w:number,h:number,angle=0,n=40){
  const c=Math.cos(angle),s=Math.sin(angle)
  return Array.from({length:n},(_,i)=>{
    const t=i*TAU/n,u=w*Math.cos(t),v=h*Math.sin(t)
    return [x+u*c-v*s,y+v*c+u*s]
  })
}
export function panel(b:Batch,point:Surface,loop:number[][],color:string,part:number,
  depth:number,rings:number[][]=[[1,0],[.97,1]],fill=true){
  let xc=0,yc=0
  for(const p of loop){xc+=p[0]/loop.length;yc+=p[1]/loop.length}
  const rows=fill?[...rings,[0,rings[rings.length-1][1]]]:rings
  b.grid(loop.length,rows.length-1,(u,v)=>{
    const [k,z]=rows[Math.round(v*(rows.length-1))]
    const p=loop[Math.round(u*loop.length)%loop.length]
    return point(mix(xc,p[0],k),mix(yc,p[1],k),depth*z)
  },color,part)
}

// Longitudinal stations. Each row is z, deck height, shoulder height and
// normalized half breadth. The tire contact frame is the origin in metres.
const stations=[
  [[-2.29,.522,.63,.916],[-2.13,.604,.756,.967],[-1.82,.66,.838,.99],[-1.52,.717,.87,.997],
   [-1.22,.755,.855,.978],[-.88,.784,.828,.944],[-.26,.801,.819,.919],[.26,.827,.847,.936],
   [.81,.863,.925,.99],[1.14,.89,.952,1],[1.42,.904,.932,.993],[1.93,.884,.897,.97],[2.19,.862,.873,.949],[2.29,.812,.818,.917]],
  [[-2.37,.691,.714,.914],[-2.21,.758,.78,.969],[-1.7,.802,.862,.987],[-1.26,.835,.901,.999],
   [-.83,.854,.896,.974],[-.38,.847,.891,.957],[.52,.896,.941,.968],[1.15,.948,1.004,.992],
   [1.56,.963,1.023,1],[2.15,1.008,1.013,.984],[2.37,.966,.952,.942]],
  [[-2.645,1.147,1.14,.932],[-2.53,1.198,1.184,.97],[-2.07,1.224,1.22,.988],[-1.54,1.243,1.227,1],
   [-.97,1.24,1.209,.975],[.24,1.227,1.217,.964],[1.2,1.24,1.243,.993],[1.74,1.258,1.258,1],
   [2.34,1.263,1.272,.98],[2.645,1.247,1.243,.942]]
]
export const cabins=[
  // Cowl, windshield header, backlight header, rear deck, maximum glass width, roof width
  [-1.12,-.23,.633,1.565,.802,.663],
  [-.924,-.205,.878,1.758,.83,.702],
  [-1.208,-.57,1.97,2.505,.926,.818]
]
export class Coachwork{
  readonly body=new Batch()
  readonly glass=new Batch()
  readonly inside=new Batch()
  readonly lining=new Batch()
  windshield!:(u:number,v:number,offset?:number)=>Vec
  readonly half:number
  readonly length:number
  readonly front:number
  readonly rear:number
  readonly lower:number
  readonly suv:boolean
  readonly gt:boolean
  readonly color:string
  readonly windows:number[]
  readonly gap:number
  readonly keys:number[][]
  constructor(readonly m:Model){
    this.half=m.width*.5;this.length=m.length*.5
    this.front=-(1-m.frontLoad)*m.wheelbase;this.rear=m.frontLoad*m.wheelbase
    this.suv=m.id===2;this.gt=m.id===1
    this.color=m.pigment;this.windows=cabins[m.id];this.keys=stations[m.id]
    this.lower=this.suv?.27:.137
    this.gap=m.radius+(this.suv?.088:.048)
  }
  width(z:number){return this.half*spline(this.keys,z,3)}
  shoulder(z:number){return spline(this.keys,z,2)}
  archHeight(z:number){
    const d=Math.min(Math.abs(z-this.front),Math.abs(z-this.rear))
    const h=this.m.radius+Math.sqrt(Math.max(0,this.gap**2-d*d))
    return mix(h,this.lower,smooth(this.gap,this.gap+.04,d))
  }
  /** Roll each quarter around to its bumper, in plan, with tangent continuity. */
  plan(z:number,t:number){
    const a=Math.abs(t),f=z<0
    const d=(f?this.suv?.167:.226:this.suv?.178:.236)
    return z-Math.sign(z)*smooth(this.length-(this.suv?.58:this.gt?.49:.38),this.length,Math.abs(z))*d*
      (.43*a*a+.32*a**6+.25*a**19)
  }
  crown(z:number,t:number){
    const h=spline(this.keys,z),s=this.shoulder(z),u=Math.abs(t)
    const hood=1-smooth(this.windows[0]-.18,this.windows[0]+.05,z)
    const k=this.gt?.61:this.suv?.5:.52
    const crease=.485+.105*clamp((z+this.length)/1.4)
    let y=mix(h,s,smooth(k,.837,u))
    y+=hood*((this.gt?.027:.013)*bell((u-crease)/.075)-.009*bell((u-crease+.108)/.093))
    y+=.008*(1-u*u)
    const v=clamp((u-.834)/.166)
    y-=(this.suv?.093:this.gt?.069:.071)*(1-Math.sqrt(1-v*v))
    // Rolled leading and trailing edges meet the bumper almost vertically.
    const lip=clamp(1-(this.length-Math.abs(z))/.064)
    return y-.029*(1-Math.sqrt(1-lip*lip))*(1-smooth(.91,1,u))
  }
  // The S6's lamp aperture is a shallow dish set into the wing. Work in
  // tangent and normal coordinates so the circular optic stays true at the
  // junction between the hood and front bumper.
  lampPoint(x:number,q:number,depth:number):Vec{
    const dx=x-.684,n=depth-.99*q*q-.98*dx*dx-.155*dx
    return [x,.678+(q+n)*Math.SQRT1_2,-2.17+(q-n)*Math.SQRT1_2]
  }
  private form(p:Vec){
    if(this.m.id!==0||p[2]>-1.83||p[1]<.394)return p
    const x=Math.abs(p[0]),q=(p[1]-.678+p[2]+2.17)*Math.SQRT1_2
    const r=Math.hypot((x-.684)/.151,q/.191)
    if(r<1.48){
      const goal=this.lampPoint(x,q,-.012)
      const weight=1-smooth(.958,1.48,r)
      p[1]=mix(p[1],goal[1],weight);p[2]=mix(p[2],goal[2],weight)
    }
    return p
  }
  top(z:number,t:number,lift=0):Vec{
    const p=this.form([t*this.width(z),this.crown(z,t),this.plan(z,t)])
    p[1]+=lift;return p
  }
  /** Door pressing in physical height space. The stamp does not stretch over an arch. */
  flank(z:number,y:number,side:number,offset=0):Vec{
    const h=this.crown(z,1),d=h-y
    const end=1-smooth(this.length-.49,this.length,Math.abs(z))
    const arch=Math.min((z-this.front)**2,(z-this.rear)**2)
    const dist=Math.sqrt(arch+Math.max(0,y-this.m.radius)**2)-this.gap
    const clear=smooth(.014,.174,dist)
    let inset=.008*bell((d-.119)/.046)-.007*bell((d-.064)/.038)
    inset+=this.suv?.019*smooth(.12,.37,d):.047*smooth(.048,.47,d)
    inset+=.016*bell((y-this.lower-.146-z*.016)/.077)
    inset+=.021*(1-smooth(this.lower,this.lower+.059,y))
    const sweep=smooth(0,.073,d)*end
    const w=this.width(z)+sweep*(.011*bell(dist/.052)-clear*inset)
    const roll=(1-smooth(this.lower,this.lower+.21,y))*smooth(this.length-.489,this.length-.256,Math.abs(z))
    return [side*(w+offset-.049*roll*end),y,this.plan(z,1)]
  }
  /** Function shared by every intake, lamp and trim panel on the end caps. */
  face(face:number):Surface{
    const z=face*this.length,w=this.width(z),low=this.lower
    return (x,y,offset)=>{
      const u=x/w,h=this.crown(z,u),d=clamp((h-y)/(h-low))
      const bulge=.034*Math.sin(d*4.1)-.007*Math.sin(d*9)
      const p=this.form([x,y,this.plan(z,u)+face*bulge*clamp(1-u**8)])
      p[2]+=face*offset;return p
    }
  }
}

export function exhausts(m:Model):Vec[]{
  const ports:Vec[]=[]
  for(const side of sides)for(const x of m.id===1?[.57,.721]:[m.id===0?.627:.742])
    ports.push([side*x,m.id===2?.363:.233,m.length*.5-.008])
  return ports
}
