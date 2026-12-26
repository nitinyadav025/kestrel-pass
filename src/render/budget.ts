export type Tier=0|1|2|3
export type Survey={
 renderer:string;memory:number;threads:number;maxTexture:number;half:boolean;linear:boolean;samples:number;mobile:boolean;throughput:number
}
export const labels=['Software','Low-power integrated GPU','Integrated GPU','Dedicated GPU']
export const grades=['Lightweight','Performance','Balanced','Ultra']
export function classify(info:Survey):Tier {
  const {renderer:r,memory,threads,maxTexture,half,mobile,throughput}=info
  if(!half||maxTexture<4096||/swiftshader|llvmpipe|softpipe|software rasterizer|basic render|lavapipe/i.test(r))return 0
  if(/\b(?:rtx|gtx|quadro|tesla)\b|radeon(?:\(tm\))?\s+(?:pro|rx\s*\d)|arc.*\b[ab]\d{3}|apple m\d+ (?:pro|max|ultra)/i.test(r))return 3
  if(/intel.*\bU?HD\b|vega\s*\d|radeon r[357]|geforce (?:mx|gt\s)/i.test(r))return 1
  if(memory<=4||threads<4||maxTexture<8192)return 1
  if(/iris|radeon.*[6789]\d\dM\b|apple m\d|intel.*arc/i.test(r))return 2
  if(throughput>=1150&&!mobile&&threads>=6)return 3
  if(throughput>=355)return 2
  return 1
}
export type Preset='Auto'|'Ultra'|'Medium'|'Performance'|'Lite'|'Custom'
export type Graphics={
  tier:Tier;budget:number;hdr:boolean;scale:number;forest:'far'|'medium'|'near'
  shadows:boolean;shadowSize:number;road:'full'|'reduced'|'off';aa:'msaa'|'edge'|'off'
  glow:'strong'|'soft'|'off';haze:'detailed'|'soft'|'light';blur:boolean;shake:number
  wind:'on'|'low'|'off';fps:boolean
}
export function configuration(tier:Tier,cap:Survey):Graphics{
  const hdr=tier>0&&cap.half
  return {
    tier,hdr,budget:[550000,924000,1590000,3280000][tier],
    scale:[.72,.87,1,1][tier],forest:tier===3?'far':tier===2?'medium':'near',
    shadows:tier>0,shadowSize:[512,1024,1536,2048][tier],
    road:tier===3?'full':tier?'reduced':'off',aa:'edge',
    haze:tier===3?'detailed':tier===2?'soft':'light',glow:tier>1?'strong':'soft',
    blur:tier>1,wind:tier>1?'on':tier?'low':'off',shake:.38,fps:false
  }
}
export function dimensions(w:number,h:number,dpr:number,c:Graphics,auto:number){
  const scale=Math.min(Math.max(dpr,1)*c.scale,Math.sqrt(c.budget/Math.max(1,w*h)))*auto
  return {width:Math.max(2,Math.floor(w*scale*.5)*2),height:Math.max(2,Math.floor(h*scale*.5)*2)}
}

export class Governor {
  factor=1
  level=0
  fps=0
  private cool=0
  private frames=0
  private time=0
  private headroom=0
  constructor(readonly tier:Tier,readonly mobile:boolean,readonly qualityFirst=false){}
  warp(){this.cool=this.qualityFirst?1:2.6;this.time=this.frames=this.headroom=0}
  frame(dt:number){
    if(this.cool>0){this.cool-=dt;return false}
    this.time+=dt;this.frames++
    if(this.time<1.75 && (this.time<.85||this.frames/this.time>=27))return false
    this.fps=this.frames/this.time
    this.time=this.frames=0
    const min=[.55,.59,.65,.7][this.tier],level=this.level,factor=this.factor
    if(this.fps<(this.qualityFirst?37:this.mobile?40:52)){
      this.headroom=0
      if(this.factor>min)this.factor=Math.max(min,this.factor*(this.fps<26?.74:.86))
      else if(this.fps<36)this.level=Math.min(4,this.level+1)
    }else if(this.fps>(this.qualityFirst?53:this.mobile?56:58)){
      this.headroom++
      if(this.level&&this.headroom>=2){this.level--;this.headroom=0}
      else if(!this.level&&(this.headroom>=2||this.fps>78)){this.factor=Math.min(1,this.factor+.065);this.headroom=0}
    }else this.headroom=0
    return level!==this.level||factor!==this.factor
  }
  apply(config:Graphics):Graphics{
    const n=this.level
    return {...config,haze:n>=1?'light':config.haze,shadows:config.shadows&&n<3,
      blur:config.blur&&n<1,road:n>=3?'off':n>=1&&config.road==='full'?'reduced':config.road,
      aa:n>=1&&config.aa==='msaa'?'edge':config.aa,forest:n>=2?'near':config.forest}
  }
}
