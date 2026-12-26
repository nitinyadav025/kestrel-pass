import {clamp,TAU,mix} from '../math'
import {sampleBuffer,type Ground} from '../world/roads'
import type {Model} from './models'
import type {Wheel} from './tire'
import type {Pose} from './vehicle'

export function stepImpulse(radius:number,height:number,normalSpeed:number){
  const h=clamp(height,0,radius)
  return Math.max(normalSpeed,0)*Math.sqrt(h*(2*radius-h))/radius
}

// Vertical ray intersections with the single-valued terrain. The rigid body's frame is at
// the projection of its CG onto the contact plane, +pitch lifts the nose, +roll the right.
export class Suspension {
  private vy=0
  private pitchRate=0
  private rollRate=0
  grade=0
  bank=0
  height=0
  private previousGrade=0
  private sample=sampleBuffer()
  private readonly lastHeight=new Float64Array(4)
  private readonly compression=new Float64Array(4)
  private readonly previous=new Float64Array(4)
  private readonly stepSpeed=new Float64Array(4)
  constructor(private readonly m:Model,private readonly ws:Wheel[],private readonly ground:Ground){}
  private cast(p:Pose){
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw)
    const ws=this.ws
    for(let i=0;i<4;i++){
      const w=ws[i]
      this.ground.sample(p.x+s*w.arm+c*w.side,p.z-c*w.arm+s*w.side,w.sample)
    }
    const a=ws[0].sample.y,b=ws[1].sample.y,d=ws[2].sample.y,e=ws[3].sample.y
    this.grade=Math.atan((a+b-d-e)/2/this.m.wheelbase)
    this.bank=Math.atan((b+e-a-d)/2/this.m.track)
    this.height=mix((d+e)*.5,(a+b)*.5,this.m.frontLoad)
  }
  settle(p:Pose){
    this.cast(p)
    this.vy=this.rollRate=this.pitchRate=0
    p.y=this.height;p.pitch=this.grade;p.roll=this.bank
    this.previousGrade=this.grade
    for(let i=0;i<4;i++){
      const w=this.ws[i]
      this.lastHeight[i]=w.sample.y
      this.previous[i]=w.travel=w.sample.y-p.y-w.arm*Math.tan(p.pitch)-w.side*Math.tan(p.roll)
    }
  }
  step(p:Pose,dt:number,forward:number,sideways:number,ax:number,ay:number){
    const m=this.m,ws=this.ws,freq=m.rideHz*TAU
    this.cast(p)
    const crest=clamp(forward*(this.grade-this.previousGrade)/dt,-9.8,8)
    this.previousGrade=this.grade
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
    for(let i=0;i<4;i++){
      const w=ws[i],s=w.sample,h=s.y-this.lastHeight[i]
      this.lastHeight[i]=s.y
      let bump=0
      // Don't convert tangential curb velocity or slow grades into vertical speed.
      if(h>.02&&h<m.radius){
        const gx=this.ground.sample(s.x+.034,s.z,this.sample).y-this.ground.sample(s.x-.034,s.z,this.sample).y
        const gz=this.ground.sample(s.x,s.z+.034,this.sample).y-this.ground.sample(s.x,s.z-.034,this.sample).y
        const len=Math.hypot(gx,gz)
        if(len>.029){
          const normalSpeed=((forward*sin+sideways*cos)*gx+(sideways*sin-forward*cos)*gz)/len
          bump=Math.min(2.5,stepImpulse(m.radius,h,normalSpeed))
        }
      }
      this.stepSpeed[i]=bump
      this.compression[i]=s.y-p.y-Math.tan(p.pitch)*w.arm-Math.tan(p.roll)*w.side-(w.attached?0:m.travel*1.4)
    }
    let lift=0,pitchMoment=0,rollMoment=0
    for(let i=0;i<4;i++){
      const w=ws[i],cornerMass=m.mass*.5*(w.front?m.frontLoad:1-m.frontLoad)
      const x=this.compression[i],rate=clamp((x-this.previous[i])/dt,-2.6,2.6)
      this.previous[i]=x
      const spring=cornerMass*freq*freq
      const stop=Math.max(0,x-m.travel*.66)
      const bar=spring*(w.front?.44:.31)*(x-this.compression[i^1])
      const damper=(rate>0?.88:1.23)*cornerMass*freq*(rate+.24*this.stepSpeed[i])
      const force=clamp(cornerMass*9.81+spring*x+damper+bar+stop*stop*spring*16,0,cornerMass*51)
      lift+=force;pitchMoment+=force*w.arm;rollMoment+=force*w.side
      w.load=w.attached?Math.max(0,force+.42*cornerMass*crest):0
      w.travel=clamp(x,-m.travel,m.travel)
    }
    this.vy+=(lift/m.mass-9.81)*dt
    this.pitchRate+=dt*(pitchMoment/m.mass+clamp(ax,-16,16)*m.cg)/(m.wheelbase**2*.28)
    this.rollRate+=dt*(rollMoment/m.mass-clamp(ay,-16,16)*m.cg)/(m.track**2*.34)
    p.y+=this.vy*dt
    if(p.y<this.height-m.travel){p.y=this.height-m.travel;this.vy=Math.max(this.vy,0)}
    p.pitch=clamp(p.pitch+this.pitchRate*dt,this.grade-.18,this.grade+.18)
    p.roll=clamp(p.roll+this.rollRate*dt,this.bank-.22,this.bank+.22)
    this.pitchRate=clamp(this.pitchRate,-2,2);this.rollRate=clamp(this.rollRate,-2,2)
  }
}
