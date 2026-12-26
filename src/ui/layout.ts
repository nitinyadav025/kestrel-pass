import {clamp} from '../math'

export type Mode='walk'|'drive'
export type Orientation='portrait'|'landscape'
export type Position={x:number,y:number}
export type Layout=Record<string,Position>
export type Layouts=Record<string,Layout>

// Normalized positions cover the usable rectangle after safe areas and button radii.
export function defaults(mode:Mode,orientation:Orientation):Layout{
  const portrait=orientation==='portrait'
  const at=(x:number,y:number)=>({x,y})
  if(mode==='walk')return {stick:at(.07,.925),boost:at(.94,.92)}
  return portrait?{
    stick:at(.045,.86),boost:at(.94,.64),handbrake:at(.675,.766),
    throttle:at(.95,.89),brake:at(.67,.94),rear:at(.085,.66),
    lights:at(.05,.366),board:at(.95,.366),left:at(.24,.995),right:at(.46,.995)
  }:{
    stick:at(.04,.86),boost:at(.951,.43),handbrake:at(.817,.57),
    throttle:at(.959,.898),brake:at(.837,.934),rear:at(.051,.467),
    lights:at(.158,.475),board:at(.702,.933),left:at(.216,.91),right:at(.3,.91)
  }
}
export function savedLayouts(value:unknown):Layouts{
  const layouts:Layouts={}
  for(const mode of ['walk','drive'] as const)for(const orientation of ['landscape','portrait'] as const){
    const id=mode+orientation,l=layouts[id]=defaults(mode,orientation)
    for(const k in l){
      const p=(value as Layouts|null)?.[id]?.[k]
      if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))l[k]={x:clamp(p.x),y:clamp(p.y)}
    }
  }
  return layouts
}
export function stick(x:number,y:number,drive:boolean){
  const d=drive?Math.abs(x):Math.hypot(x,y)
  const gain=d?clamp((d-.075)/.925)/d:0
  return {lateral:x*gain,forward:drive?0:-y*gain}
}
