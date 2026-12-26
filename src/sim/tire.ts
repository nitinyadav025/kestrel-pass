import {clamp, damp, smooth} from '../math'
import {sampleBuffer, type Surface} from '../world/roads'
import type {Model} from './models'

const gripBySurface={asphalt:1,gravel:.69,dirt:.72,grass:.56,puddle:.76}
const rollBySurface={asphalt:.012,gravel:.037,dirt:.029,grass:.065,puddle:.023}
export const wheelState = (model:Model,i:number) => ({
  side:(i%2 ? 1 : -1)*model.track*.5, front:i<2,
  arm:(i<2 ? 1-model.frontLoad : -model.frontLoad)*model.wheelbase,
  sample:sampleBuffer(),travel:0,spin:0,omega:0,steer:0,load:0,
  kappa:0,tanAlpha:0,slip:0,fx:0,fy:0,attached:true,
  temperature:21,core:21,brakePower:0
})
export type Wheel = ReturnType<typeof wheelState>
export function magic(s:number) {
  const b=11.7*s
  return Math.sin(1.65*Math.atan(b-.66*(b-Math.atan(b))))
}
// Velocities and force are in the tire's contact frame.
export function solveTire(w:Wheel,m:Model,dt:number,u:number,v:number,torque:number,
    brake:number,lock:boolean,drift:number,wetness:number,surface:Surface){
  if(!w.attached){w.fx=w.fy=w.omega=w.slip=0;return}
  const speed=Math.abs(u),r=m.radius
  const inertia=m.id===2?2.25:1.56
  const slipSpeed=w.omega*r-u
  const kappa=clamp(slipSpeed/Math.max(speed,3.9),-3,3)
  const alpha=clamp(v/Math.max(speed,2.4),-2,2)
  const response=(speed+4.5)/(.076+.19*smooth(0,25,speed))
  w.kappa=damp(w.kappa,kappa,response*1.45,dt)
  w.tanAlpha=damp(w.tanAlpha,alpha,response,dt)
  w.slip=Math.hypot(w.kappa,w.tanAlpha)
  const loadRatio=w.load/(m.mass*9.81*.25)
  const wet=wetness*(surface==='asphalt'?.09:.19)
  const mu=m.grip*gripBySurface[surface]*(1-wet)*clamp(1.12-.12*loadRatio,.74,1.13)
  const peak=mu*w.load
  const sidePeak=peak*(w.front?1:1-.42*drift)
  let fx=peak*magic(w.kappa),fy=-sidePeak*magic(w.tanAlpha*.85)
  const ellipse=Math.sqrt((fx/(peak+1))**2+(fy/(sidePeak+1))**2)
  if(ellipse>1){fx/=ellipse;fy/=ellipse}
  const rolling=w.load*rollBySurface[surface]*clamp(u*2,-1,1)
  w.fx=fx-rolling;w.fy=fy
  // ABS vents hydraulic pressure on a locked tire. Handbrake bypasses the modulator.
  const pressure=(!lock&&speed>3&&w.kappa*Math.sign(u)<-.115)? .17:1
  const braking=lock?5800:brake*pressure
  const traction=torque*u>=0?clamp(1-3.7*(Math.abs(w.kappa)-.102),.04,1):1
  const free=w.omega+(torque*traction-fx*r)*dt/inertia
  w.omega=Math.sign(free)*Math.max(0,Math.abs(free)-braking*dt/inertia)
  // Viscous relaxation at crawl removes the stick/slip chatter of a discrete contact.
  if(speed<4&&!lock&&Math.abs(torque)<30&&!braking) w.omega=damp(w.omega,u/r,92,dt)
  w.brakePower+=Math.abs(w.omega)*Math.min(3800,braking)*.25
  w.spin=(w.spin+w.omega*dt)%(2*Math.PI)
}

export function heatDisc(w:Wheel,dt:number,speed:number,wetness:number,heavy:boolean){
  const mass=heavy?1.28:1
  const energy=(w.temperature-w.core)*122
  const cooling=(w.temperature-21)*(9+speed*(.57+wetness*.42))
  const radiation=5.67e-8*.17*.78*((w.temperature+273.15)**4-294.15**4)
  w.temperature=clamp(w.temperature+(w.brakePower*.82-energy-cooling-radiation)*dt/(935*mass),21,1080)
  w.core=clamp(w.core+(energy-(w.core-21)*(5+.23*speed))*dt/(3670*mass),21,1020)
}
