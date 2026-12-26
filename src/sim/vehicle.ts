import {clamp,damp,mix,smooth} from '../math'
import type {Ground} from '../world/roads'
import type {Solids} from '../world/solids'
import {Damage} from './damage'
import {Suspension} from './suspension'
import {Engine} from './engine'
import {wheelState,solveTire,heatDisc} from './tire'
import type {Control,Model} from './models'
export const fixedStep=1/120
const dt=fixedStep/4
export const emptyInput:Control={throttle:0,brake:0,steer:0,handbrake:false,boost:false}
const newPose=()=>({x:0,z:0,y:0,yaw:0,pitch:0,roll:0})
export type Pose=ReturnType<typeof newPose>
export class Vehicle {
  readonly engine:Engine
  readonly pose=newPose()
  readonly last=newPose()
  readonly damage:Damage
  readonly suspension:Suspension
  readonly wheels
  speed=0
  forward=0
  lateral=0
  yawRate=0
  wetness=.55
  frontSplit=0
  distance=0
  nitro=1
  boost=0
  private emptyTank=false
  drift=0
  steering=0
  handling:'Comfort'|'Sport'|'Direct'='Sport'
  response=1
  private heldTurn=0
  ax=0
  ay=0
  constructor(readonly model:Model,readonly ground:Ground,readonly solids:Solids){
    this.engine=new Engine(model)
    this.wheels=Array.from({length:4},(_,i)=>wheelState(model,i))
    this.suspension=new Suspension(model,this.wheels,ground)
    this.damage=new Damage(model,this.wheels,ground,solids)
    this.place(0,0,0)
  }
  place(x:number,z:number,yaw:number){
    const p=this.pose
    p.x=x;p.z=z;p.yaw=yaw
    this.speed=this.forward=this.lateral=this.yawRate=this.drift=this.steering=this.ax=this.ay=0
    this.boost=this.heldTurn=0
    this.engine.reset()
    for(const w of this.wheels) w.steer=w.omega=w.kappa=w.tanAlpha=w.slip=w.spin=0
    this.suspension.settle(p)
    Object.assign(this.last,p)
  }
  repair(x:number,z:number,yaw:number){
    this.damage.reset()
    for(const w of this.wheels){w.temperature=w.core=21;w.brakePower=0}
    this.place(x,z,yaw)
  }
  get rpm(){return this.engine.rpm}
  get gear(){return this.engine.gear}
  get ignition(){return this.engine.ignition}
  ignite(){return this.engine.toggle(this.speed)}
  step(c:Control){
    const p=this.pose,m=this.model,ws=this.wheels
    Object.assign(this.last,p)
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
    this.suspension.step(p,fixedStep,this.forward,this.lateral,this.ax,this.ay)
    for(const w of ws)w.brakePower=0
    const absV=Math.abs(this.forward)
    this.drift=damp(this.drift,c.handbrake?smooth(4,12,absV):0,c.handbrake?9:3.35,fixedStep)
    const slip=Math.atan2(this.lateral,absV+1.4)
    // Resolve keyboard taps at the physics rate. The first part of a press
    // trims the line, holding reaches full lock, and an opposite tap unwinds fast.
    const comfort=this.handling==='Comfort',direct=this.handling==='Direct'
    const highway=smooth(6,32,absV),opposite=c.steer*this.steering<0
    const digital=Math.abs(c.steer)>.999
    if(!digital||c.steer*this.heldTurn<=0)this.heldTurn=0
    if(digital)this.heldTurn+=c.steer*fixedStep
    const ramp=direct||!digital||opposite?1:mix(comfort?.28:.4,1,
      smooth(.018,(.18+.24*highway)*(comfort?1.26:1)/this.response,Math.abs(this.heldTurn)))
    const aim=digital?c.steer*ramp:mix(c.steer**3,c.steer,clamp(.9-.36*highway+.36*(this.response-1)))
    const grip=(comfort?10.1:direct?13.3:11.8)*(1-.12*this.wetness)
    const steeringLock=Math.min(m.steer,Math.atan2(grip*m.wheelbase,absV*absV+24)
      +(comfort?.033:direct?.057:.043)+.104*this.drift)
    const recovery=clamp(slip*((direct?.45:comfort?.9:.72)+.36*this.drift),-.4,.4)*Math.sign(this.forward)
    const rate=opposite?19:!c.steer?16:(direct?14:11-3*highway)*this.response
    this.steering=damp(this.steering,clamp(aim*steeringLock+recovery+this.damage.pull,-m.steer,m.steer),rate,fixedStep)
    const steerTan=Math.tan(this.steering)
    for(const w of ws) w.steer=w.front?Math.atan(steerTan*m.wheelbase/(m.wheelbase-w.side*steerTan)):0
    this.frontSplit=m.id===0?0:m.id===1?clamp(.32+Math.max(ws[2].slip,ws[3].slip)*.85,.32,.5):.43
    const axleSpeed=m.radius*.5*mix(ws[2].omega+ws[3].omega,ws[0].omega+ws[1].omega,this.frontSplit)
    if(this.nitro>.15)this.emptyTank=false
    const boosting=c.boost&&this.ignition==='running'&&this.gear>0&&absV>1.5&&c.throttle>.25&&!this.emptyTank
    this.boost=damp(this.boost,Number(boosting),boosting?14:7,fixedStep)
    this.nitro=clamp(this.nitro+fixedStep*(boosting?-.176:smooth(3,22,absV)*(.029+.057*this.drift)))
    if(!this.nitro)this.emptyTank=true
    const torque=this.engine.update(c,fixedStep,this.forward,axleSpeed)*(1-.31*this.damage.intensity)*(1+.63*this.boost)
    const yawTarget=clamp(this.forward*steerTan/m.wheelbase,-.85,.85)
    const stability=clamp((this.yawRate-yawTarget)*.7-slip*.95,-1,1)*smooth(5,18,absV)*(1-this.drift)
    let fx=0,fy=0
    for(let sub=0;sub<4;sub++){
      let long=0,lat=0,moment=0
      // Take a simultaneous axle sample before either wheel receives torque.
      const frontDelta=ws[1].omega-ws[0].omega,rearDelta=ws[3].omega-ws[2].omega
      for(let i=0;i<4;i++){
        const w=ws[i],axle=torque*(w.front?this.frontSplit:1-this.frontSplit)
        const diffLimit=28+Math.abs(axle)*(axle>0?.23:.087)
        const diff=clamp((w.front?frontDelta:rearDelta)*(i%2?-17:17),-diffLimit,diffLimit)
        const drive=axle*.5+(axle?diff:0)
        const esc=w.front&&w.side*stability<0?Math.abs(stability)*.65:0
        const brake=m.mass*((w.front?1.63:1.08)*this.engine.brake+esc)
        const cs=Math.cos(w.steer),sn=Math.sin(w.steer)
        const u=this.forward-w.side*this.yawRate,v=this.lateral+w.arm*this.yawRate
        solveTire(w,m,dt,u*cs+v*sn,v*cs-u*sn,drive,brake,c.handbrake&&!w.front,this.drift,this.wetness,w.sample.surface)
        const wheelLong=w.fx*cs-w.fy*sn,wheelLat=w.fx*sn+w.fy*cs
        long+=wheelLong;lat+=wheelLat
        moment+=wheelLat*w.arm-wheelLong*w.side
      }
      fx=(long-m.mass*this.damage.missing*clamp(this.forward,-1,1)*1.85-.612*m.area*this.forward*Math.abs(this.forward))/m.mass
      fy=lat/m.mass
      const oldForward=this.forward
      this.forward+=dt*(fx-9.81*Math.sin(this.suspension.grade)+this.yawRate*this.lateral)
      this.lateral+=dt*(fy-9.81*Math.sin(this.suspension.bank)-this.yawRate*oldForward)
      const assist=(direct?.55:comfort?1.32:1)*(slip*8.1-this.yawRate*1.55)*smooth(3,12,absV)*(1-this.drift*.5)
      this.yawRate+=dt*(moment/(m.mass*m.wheelbase*m.wheelbase*.23)+assist)
      this.yawRate=clamp(this.yawRate,-1.5,1.5)
    }
    this.ax=damp(this.ax,fx,10,fixedStep);this.ay=damp(this.ay,fy,10,fixedStep)
    if(absV<.32&&(this.engine.brake>.01||c.handbrake)||absV<.085&&!this.engine.throttle){
      if(Math.abs(this.lateral)<.5){
        this.forward=this.lateral=this.yawRate=0
        for(const w of ws) w.omega=w.kappa=w.tanAlpha=w.slip=0
      }
    }
    if(this.damage.missing){
      const max=15/this.damage.missing
      this.forward=clamp(this.forward,-max,max)
    }
    this.speed=Math.hypot(this.forward,this.lateral)
    this.distance+=this.speed*fixedStep
    p.yaw+=fixedStep*this.yawRate
    p.x+=fixedStep*(sin*this.forward+cos*this.lateral)
    p.z+=fixedStep*(-cos*this.forward+sin*this.lateral)
    this.damage.step(this,fixedStep)
    for(const w of ws)heatDisc(w,fixedStep,this.speed,this.wetness,m.id===2)
    this.speed=Math.hypot(this.forward,this.lateral)
  }
}
