import {clamp,damp,mix} from '../math'
import {RoadNetwork,sampleBuffer} from '../world/roads'
import {Solids,type Solid} from '../world/solids'
import {Vehicle,emptyInput,fixedStep,type Pose} from './vehicle'
import {fleet} from './models'

export const neutral={...emptyInput,turn:0}
export type Input=typeof neutral
export const parking=[[0,.65,Math.PI-.31],[-3.94,-.23,Math.PI+.087],[3.94,-.52,Math.PI-.071]]
export const trailhead={x:0,z:8.2,yaw:0}

export class Game {
  readonly cars:Vehicle[]
  private readonly parked:Solid[]
  readonly player:Pose={...trailhead,y:0,pitch:0,roll:0}
  private readonly before={...this.player}
  readonly view={...this.player}
  private readonly ground=sampleBuffer()
  private carry=0
  private standOff=trailhead.z
  distanceWalked=0
  walkAmount=0
  time=0
  alpha=0
  active:Vehicle|null=null
  revision=0
  lights=false
  signal=0
  signalStart=0
  wetness=.55
  get blink(){return (this.time-this.signalStart)%.72<.36}
  indicate(side:number){
    this.signal=this.signal===side?0:side
    this.signalStart=this.time
  }
  constructor(readonly roads:RoadNetwork,readonly solids:Solids){
    this.cars=fleet.map((m,i)=>{
      const car=new Vehicle(m,roads,solids)
      const [x,z,yaw]=parking[i]
      car.place(x,z,yaw)
      return car
    })
    this.parked=this.cars.map(({pose:p,model:m})=>solids.box(p.x,p.z,m.width,m.length,p.yaw,p.y,m.height))
    Object.assign(this.view,this.player)
  }
  // Preserve the first-person eye position when walking or returning from
  // another road. Only the untouched starting mark changes with the viewport.
  frameParking(distance:number){
    const p=this.player
    if(!this.active&&!this.distanceWalked&&p.x===0&&p.z===this.standOff&&p.yaw===0){
      p.z=this.before.z=this.view.z=distance
    }
    this.standOff=distance
  }
  advance(elapsed:number,input:Input){
    this.carry+=clamp(elapsed,0,.1)
    let n=0
    while(this.carry+1e-10>=fixedStep&&n++<12){
      this.time+=fixedStep
      if(this.active){
        this.active.wetness=this.wetness
        this.active.step(input)
        const p=this.active.pose
        if(p.x< -1435||p.x>1435||p.z< -1350||p.z>1090)this.recover()
      }
      else this.walk(input)
      for(const car of this.cars){
        if(car!==this.active&&car.damage.missing)car.damage.advanceDebris(fixedStep)
      }
      this.carry=Math.max(0,this.carry-fixedStep)
    }
    this.alpha=clamp(this.carry/fixedStep)
    const a=this.active?.last??this.before,b=this.active?.pose??this.player
    const v=this.view,t=this.alpha
    v.x=mix(a.x,b.x,t);v.y=mix(a.y,b.y,t);v.z=mix(a.z,b.z,t)
    v.yaw=mix(a.yaw,b.yaw,t);v.roll=mix(a.roll,b.roll,t);v.pitch=mix(a.pitch,b.pitch,t)
  }
  private walk(c:Input){
    const p=this.player
    Object.assign(this.before,p)
    p.yaw+=c.turn*fixedStep*1.92
    const f=c.throttle-c.brake,l=c.steer,len=Math.hypot(f,l)
    this.walkAmount=damp(this.walkAmount,Math.min(len,1),15,fixedStep)
    if(!len)return
    const step=(c.boost?6.25:3.22)*fixedStep/Math.max(1,len),s=Math.sin(p.yaw),co=Math.cos(p.yaw)
    this.distanceWalked+=step*len
    p.x+=step*(s*f+co*l);p.z+=step*(-co*f+s*l)
    for(let iter=0;iter<4;iter++){
      const h=this.solids.contact(p.x,p.z,.29)
      if(!h)break
      p.x+=h.nx*h.depth;p.z+=h.nz*h.depth
    }
    p.x=clamp(p.x,-1420,1420);p.z=clamp(p.z,-1340,1080)
    p.y=this.roads.sample(p.x,p.z,this.ground).y
  }
  nearby(){
    let car:Vehicle|null=null,dist=3.75
    for(const c of this.cars){
      const dx=this.player.x-c.pose.x,dz=this.player.z-c.pose.z
      const d=Math.hypot(dx,dz)
      if(d<dist){dist=d;car=c}
    }
    return car
  }
  private sync(){
    this.revision++
    this.carry=this.alpha=0
    this.walkAmount=0
    Object.assign(this.before,this.player)
    Object.assign(this.view,this.active?.pose??this.player)
  }
  board(){
    const c=this.active
    if(!c){
      const candidate=this.nearby()
      if(!candidate)return 'Move closer to a car'
      this.active=candidate
      this.parked[candidate.model.id].active=false
      candidate.engine.ignition='off'
      candidate.engine.reset()
      this.lights=false;this.signal=0
      this.sync()
      return ''
    }
    if(c.speed>=1.2)return 'Stop before getting out'
    const p=c.pose,m=c.model,ob=this.parked[m.id]
    const side=m.width*.5+.56,end=m.length*.5+.55
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
    for(const [u,v] of [[-side,0],[side,0],[0,end],[0,-end]]){
      const x=p.x+cos*u+sin*v,z=p.z+sin*u-cos*v
      if(this.solids.contact(x,z,.34,ob))continue
      const height=this.roads.sample(x,z,this.ground).y
      if(Math.abs(height-p.y)>.95)continue
      c.engine.ignition='off'
      c.place(p.x,p.z,p.yaw)
      this.solids.move(ob,p.x,p.z,p.yaw,p.y);ob.active=true
      Object.assign(this.player,{x,y:height,z,yaw:Math.atan2(p.x-x,z-p.z)})
      this.active=null
      this.signal=0;this.lights=false
      this.sync()
      return ''
    }
    return 'Both doors are blocked'
  }
  private relocate(x:number,z:number,yaw:number,repair:boolean){
    const c=this.active
    if(c){
      if(repair)c.repair(x,z,yaw)
      else c.place(x,z,yaw)
    }else{
      this.distanceWalked=0
      Object.assign(this.player,{x,y:this.roads.sample(x,z,this.ground).y,z,yaw})
    }
    this.sync()
  }
  private freeRoad(x:number,z:number,yaw:number){
    const model=this.active?.model
    const radius=model?Math.hypot(model.length,model.width)*.5:.38
    if(!this.solids.contact(x,z,radius))return {x,z,yaw}
    const h=this.roads.sample(x,z)
    for(let offset=5;offset<100;offset+=5){
      for(const dir of [-1,1]){
        const p=this.roads.at(h.route,h.s+dir*offset)
        if(!this.solids.contact(p.x,p.z,radius))return p
      }
    }
    return null
  }
  warp(x:number,z:number){
    const h=this.roads.sample(x,z)
    if(h.distance>130)return false
    const p=this.freeRoad(h.roadX,h.roadZ,h.yaw)
    if(!p)return false
    this.relocate(p.x,p.z,p.yaw,false)
    return true
  }
  recover(){
    const pos=this.active?.pose??this.player
    const h=this.roads.sample(pos.x,pos.z)
    const p=this.freeRoad(h.roadX,h.roadZ,h.yaw)
    if(!p)return false
    const direction=pos.yaw+Math.atan2(this.active?.lateral??0,this.active?.forward??1)
    this.relocate(p.x,p.z,p.yaw+(Math.cos(direction-p.yaw)<0?Math.PI:0),true)
    return true
  }
  home(){
    this.active=null
    for(const c of this.cars){
      const i=c.model.id
      const [x,z,yaw]=parking[i]
      c.engine.ignition='off';c.repair(x,z,yaw);c.nitro=1;c.distance=0
      const ob=this.parked[i]
      this.solids.move(ob,x,z,yaw,c.pose.y);ob.active=true
    }
    this.distanceWalked=0
    this.relocate(trailhead.x,this.standOff,0,false)
    this.lights=false;this.signal=0
  }
}
