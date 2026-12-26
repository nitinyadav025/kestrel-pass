import {clamp} from './math'
import {classify,configuration,type Survey,type Tier,type Graphics,type Preset} from './render/budget'

export function read(key:string){
  try{return JSON.parse(localStorage.getItem('kestrel.'+key)??'null')}
  catch{return null}
}
export function write(key:string,value:unknown){
  try{localStorage.setItem('kestrel.'+key,JSON.stringify(value))}catch{/* Session-only preferences in private windows. */}
}

export const presets=['Auto','Ultra','Medium','Performance','Lite'] as const
export type Standard=typeof presets[number]
export type Option=keyof Omit<Graphics,'tier'|'budget'|'hdr'|'shadowSize'>
const values={forest:['far','medium','near'],aa:['msaa','edge','off'],glow:['strong','soft','off'],
  wind:['on','low','off'],haze:['detailed','soft','light'],road:['full','reduced','off']}
function parsed(key:Option,value:unknown){
  if(key==='shake'||key==='scale'){
    if(typeof value==='number'&&Number.isFinite(value))return key==='scale'?clamp(value,.45,1.3):clamp(value,0,1.5)
  }else if(key==='blur'||key==='fps'||key==='shadows'){
    if(typeof value==='boolean')return value
  }else if(typeof value==='string'&&values[key]?.includes(value))return value
}
function validPreset(value:unknown):value is Standard{return presets.some(x=>x===value)}
const keys:Option[]=['scale','forest','shadows','road','aa','glow','haze','blur','shake','wind','fps']

export class Tuning{
  readonly detected:Tier
  spec:Graphics
  preset:Preset
  private base:Standard
  private overrides:Partial<Record<Option,unknown>>={}
  constructor(readonly cap:Survey,saved?:{preset?:unknown,base?:unknown,settings?:Record<string,unknown>}|null){
    this.detected=classify(cap)
    this.base=validPreset(saved?.preset)?saved.preset:validPreset(saved?.base)?saved.base:'Auto'
    this.preset=saved?.preset==='Custom'?'Custom':this.base
    for(const key of keys){
      if(this.preset!=='Custom'&&key!=='fps'&&key!=='shake')continue
      const v=parsed(key,saved?.settings?.[key])
      if(v!==undefined)this.overrides[key]=v
    }
    this.spec=this.combine()
  }
  get adaptive(){return this.overrides.scale===undefined}
  get qualityFirst(){return this.base==='Ultra'||this.base==='Medium'}
  private combine(){
    const tiers={Auto:this.detected,Ultra:3,Medium:2,Performance:1,Lite:0} as const
    const spec=Object.assign(configuration(tiers[this.base],this.cap),this.overrides)
    if(spec.aa==='msaa'&&(this.cap.samples<2||!spec.hdr))spec.aa='edge'
    // A manually set scale must have a visible effect even on a high-DPI display.
    if(this.overrides.scale!==undefined)spec.budget=Math.min(8294400,this.cap.maxTexture**2)
    return spec
  }
  change(key:Option,value:unknown){
    const v=parsed(key,value)
    if(v===undefined)return
    this.overrides[key]=v
    if(key!=='fps'&&key!=='shake')this.preset='Custom'
    this.spec=this.combine()
  }
  select(name:Standard){
    this.preset=this.base=name
    this.overrides={shake:this.spec.shake,fps:this.spec.fps}
    this.spec=this.combine()
  }
  save(){return {base:this.base,preset:this.preset,settings:{...this.overrides}}}
}
