import {clamp} from '../math'
import {read,write} from '../settings'

export class Preferences{
  hud=true
  muted=false
  mph=false
  sensitivity=1
  handling:'Comfort'|'Sport'|'Direct'='Sport'
  response=1
  volume=.83
  weather=0
  touch:'Auto'|'On'|'Off'='Auto'
  constructor(){
    const p=read('play')
    if(!p)return
    for(const k of ['hud','muted','mph'] as const)if(typeof p[k]==='boolean')this[k]=p[k]
    if(Number.isFinite(p.sensitivity))this.sensitivity=clamp(p.sensitivity,.25,2.5)
    if(['Comfort','Sport','Direct'].includes(p.handling))this.handling=p.handling
    if(Number.isFinite(p.response))this.response=clamp(p.response,.5,1.6)
    if(Number.isFinite(p.volume))this.volume=clamp(p.volume)
    if(Number.isInteger(p.weather)&&p.weather>=0&&p.weather<4)this.weather=p.weather
    if(['Auto','On','Off'].includes(p.touch))this.touch=p.touch
  }
  get touchEnabled(){return this.touch==='On'||this.touch==='Auto'&&matchMedia('(pointer:coarse)').matches}
  save(){write('play',this)}
}
