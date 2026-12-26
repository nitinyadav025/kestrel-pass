import type {Waypoint} from './roads'
export const along=(p:Waypoint,side:number,fwd=0)=>({
  x:p.x+side*Math.cos(p.yaw)+fwd*Math.sin(p.yaw),
  z:p.z+side*Math.sin(p.yaw)-fwd*Math.cos(p.yaw)
})
export interface Flare{x:number;y:number;z:number;phase:number}
