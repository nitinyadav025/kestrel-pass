import {clamp,damp,mix,smooth} from '../math'
import type {Control, Model} from './models'

export class Engine {
  ignition:'off'|'crank'|'running'='off'
  rpm=0
  gear=1
  shift=0
  throttle=0
  brake=0
  crankTime=0
  clutch=0
  private limitCut=0
  private lockout=0
  private reverseHold=0
  private revMatch=0
  constructor(readonly spec:Model){}
  reset(){
    this.throttle=this.brake=this.crankTime=0
    this.gear=1;this.shift=this.limitCut=this.lockout=this.reverseHold=this.revMatch=this.clutch=0
    this.rpm=this.ignition==='running'?this.spec.idle:0
  }
  toggle(speed:number){
    if(speed>=1.2) return false
    this.ignition=this.ignition==='off'?'crank':'off'
    this.reset()
    return true
  }
  private change(gear:number){
    this.revMatch=gear<this.gear?.17:0
    this.gear=gear
    this.shift=[.124,.097,.222][this.spec.id]
    this.lockout=.49
  }
  /** Returns axle torque after the clutch and final drive. */
  update(c:Control,dt:number,velocity:number,axleSpeed=velocity){
    const m=this.spec,v=Math.abs(velocity)
    this.throttle=0;this.brake=1
    if(this.ignition==='off'){this.rpm=damp(this.rpm,0,9,dt);return 0}
    if(this.ignition==='crank'){
      this.crankTime+=dt
      this.rpm=230+76*Math.sin(this.crankTime*48)
      if(this.crankTime>=m.crank){this.ignition='running';this.rpm=m.idle+805}
      return 0
    }
    this.shift=Math.max(0,this.shift-dt);this.lockout=Math.max(0,this.lockout-dt)
    this.revMatch=Math.max(0,this.revMatch-dt);this.limitCut=Math.max(0,this.limitCut-dt)
    if(this.rpm>=m.limit)this.limitCut=.064
    const free=v<.9 && (c.brake>.3||c.handbrake)&&c.throttle>.1
    if(v<.42&&c.brake>.45&&!c.throttle&&!c.handbrake&&this.gear>0){
      this.reverseHold+=dt
      if(this.reverseHold>.48) this.gear=-1
    }else this.reverseHold=0
    if(this.gear<0&&velocity>-.42&&c.throttle&&!c.brake) this.gear=1
    const reverse=this.gear<0
    this.brake=free?1:reverse?c.throttle:c.brake
    this.throttle=reverse&&!free?c.brake:c.throttle
    const revsPerRatio=v*60*m.final/(2*Math.PI*m.radius)
    if(!reverse&&!this.lockout){
      const rpm=Math.max(revsPerRatio*m.gears[this.gear],this.rpm*.98)
      if(v>3&&!free&&rpm>m.limit*(.55+.393*this.throttle)&&this.gear<6)this.change(this.gear+1)
      else if(this.gear>1&&(rpm<m.idle*1.64||(this.throttle>.7&&rpm<m.limit*.53))&&revsPerRatio*m.gears[this.gear-1]<m.limit*.873)this.change(this.gear-1)
    }
    const ratio=m.gears[reverse?0:this.gear]*m.final
    const drivenRpm=Math.abs(axleSpeed)*ratio*60/(Math.PI*2*m.radius)
    const launch=m.idle+this.throttle*(m.id===2?1280:2210)
    const coupled=Math.max(launch,Math.min(drivenRpm,m.limit*1.015))
    const target=free?mix(m.idle,m.limit+165,this.limitCut?0:c.throttle):coupled+this.revMatch*1300
    const flywheel=[.146,.167,.261][m.id]
    this.rpm=damp(this.rpm,target,free?(this.limitCut?.98:4.1):this.shift?21:2.15/flywheel,dt)
    this.clutch=damp(this.clutch,free||this.shift>.035?0:clamp(.55+v/14),14,dt)
    if(free||this.limitCut||this.shift>.035||reverse&&v>16)return 0
    const index=clamp((this.rpm-m.idle)/(m.limit-m.idle),0,.9999)*7,i=Math.floor(index)
    const torque=mix(m.torque[i],m.torque[i+1],index-i)
    const compression=(1-this.throttle)*smooth(2,7,v)*(11+this.rpm*.0045)
    return (this.throttle*torque-compression)*this.clutch*ratio*.919*(reverse?-1:1)
  }
}
