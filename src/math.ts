export const TAU = Math.PI * 2
export const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function smooth(a: number, b: number, v: number) {
  const t = clamp((v-a)/(b-a))
  return t*t*(3-2*t)
}
export const damp = (x:number, target:number, speed:number, dt:number) =>
  mix(x, target, 1-Math.exp(-speed*dt))
export const wrap = (r: number) => Math.atan2(Math.sin(r),Math.cos(r))
export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}
export function hash(x:number,z:number) {
  let h = Math.imul(x,0x4c1906ab) ^ Math.imul(z,0x5acb3f0d)
  h = Math.imul(h^(h>>>16),0x45d9f3b)
  return ((h^(h>>>16))>>>0)/4294967296
}
export function noise(x:number,z:number) {
  const i=Math.floor(x),j=Math.floor(z),u=smooth(i,i+1,x),v=smooth(j,j+1,z)
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)
}
