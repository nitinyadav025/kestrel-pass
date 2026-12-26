import {clamp} from '../math'
import {sampleBuffer,type Ground} from '../world/roads'
import type {Solids} from '../world/solids'
import type {Model} from './models'
import type {Wheel} from './tire'
import type {Vehicle} from './vehicle'

function looseWheel(){return {alive:false,x:0,y:0,z:0,vx:0,vy:0,vz:0,spin:0,yaw:0,life:0}}
export type Impact={x:number,z:number,depth:number,radius:number}
const samples=[1,-1,0,.5,-.5]

export class Damage {
  readonly debris=Array.from({length:4},looseWheel)
  readonly dents:Impact[]=[]
  intensity=0
  cracked=false
  crackX=0
  crackZ=0
  missing=0
  jolt=0
  pull=0
  impactSpeed=0
  revision=0
  private cooldown=0
  private sample=sampleBuffer()
  constructor(private readonly m:Model,private readonly wheels:Wheel[],private readonly ground:Ground,private readonly solids:Solids){}
  reset(){
    this.dents.length=0
    for(let i=0;i<4;i++){
      this.wheels[i].attached=true
      this.debris[i].alive=false
    }
    this.intensity=this.missing=this.jolt=this.impactSpeed=this.pull=this.cooldown=0
    this.cracked=false
    this.revision++
  }
  step(car:Vehicle,dt:number){
    this.cooldown=Math.max(0,this.cooldown-dt)
    this.impactSpeed=0
    this.jolt*=Math.exp(-8*dt)
    const p=car.pose,sin=Math.sin(p.yaw),cos=Math.cos(p.yaw),m=this.m
    const r=m.width*.472,range=m.length*.5-r
    if(this.missing)this.advanceDebris(dt)
    for(const f of samples){
      const arm=range*f
      const h=this.solids.contact(p.x+sin*arm,p.z-cos*arm,r,undefined,p.y+.5)
      if(!h) continue
      const sn=h.nx*cos+h.nz*sin,fn=h.nx*sin-h.nz*cos
      p.x+=h.nx*(h.depth+.002);p.z+=h.nz*(h.depth+.002)
      const into=-(fn*car.forward+sn*(car.lateral+car.yawRate*arm))
      if(into<=0)continue
      const inertia=m.wheelbase**2*.28
      const impulse=into*1.13/(1+(sn*arm)**2/inertia)
      if(into>=4&&!this.cooldown){
        this.cooldown=.25
        this.strike(car,-sn*r,fn*r-arm,into)
      }
      car.forward+=fn*impulse
      car.lateral+=sn*impulse
      car.yawRate=clamp(car.yawRate+sn*arm*impulse/inertia,-1.6,1.6)
      car.forward*=.975;car.lateral*=.97
    }
  }
  private strike(car:Vehicle,x:number,z:number,into:number){
    this.impactSpeed=into;this.jolt=clamp(into/26)
    this.intensity=clamp(this.intensity+into/70)
    if(this.dents.length>=12)this.dents.shift()
    this.dents.push({x,z,depth:clamp((into-2)*.016,.042,.47),radius:clamp(into*.053+.34,.53,1.64)})
    this.revision++
    if(into>12){this.cracked=true;this.crackX=x;this.crackZ=z}
    if(into<=20)return
    let closest=-1,min=Infinity
    for(let i=0;i<4;i++){
      const w=this.wheels[i],d=(x-w.side)**2+(z+w.arm)**2
      if(w.attached&&d<min){closest=i;min=d}
    }
    if(closest===-1)return
    const w=this.wheels[closest],d=this.debris[closest]
    w.attached=false;this.missing++
    this.pull+=Math.sign(w.side)*(w.front?.049:.016)
    const p=car.pose,s=Math.sin(p.yaw),c=Math.cos(p.yaw)
    d.alive=true;d.life=0
    d.x=w.sample.x;d.y=w.sample.y+this.m.radius;d.z=w.sample.z
    const v=car.forward*.27,side=Math.sign(w.side)*Math.min(9,into*.24)
    d.vx=s*v+c*side;d.vz=-c*v+s*side;d.vy=Math.min(6,.145*into)
    d.spin=w.spin;d.yaw=Math.atan2(d.vx,-d.vz)
  }
  advanceDebris(dt:number){
    for(const d of this.debris){
      if(!d.alive||d.life>=10)continue
      d.life+=dt;d.vy-=9.81*dt
      d.x+=d.vx*dt;d.z+=d.vz*dt;d.y+=d.vy*dt
      const r=this.m.radius
      const h=this.ground.sample(d.x,d.z,this.sample).y+r
      const hit=this.solids.contact(d.x,d.z,r*.62,undefined,d.y)
      if(hit){
        const vn=Math.min(0,d.vx*hit.nx+d.vz*hit.nz)
        d.x+=hit.depth*hit.nx;d.z+=hit.depth*hit.nz
        d.vx-=1.51*vn*hit.nx;d.vz-=1.51*vn*hit.nz
        d.yaw=Math.atan2(d.vx,-d.vz)
      }
      if(d.y<=h){
        d.y=h;d.vy=d.vy<-.65?-d.vy*.46:0
        d.vx*=1-dt*.92;d.vz*=1-dt*.92
      }
      d.spin+=dt*Math.hypot(d.vx,d.vz)/r
    }
  }
}
