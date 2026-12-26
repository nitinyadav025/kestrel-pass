import {clamp} from '../math'
import type {Game} from '../sim/game'
import {Motor,quiet} from './motor.js'
import kernel from './motor.js?raw'

const worklet=kernel+`
class KestrelAudio extends AudioWorkletProcessor {
  constructor(){
    super()
    this.motor=new Motor(sampleRate)
    this.port.onmessage=event=>this.motor.set(event.data)
  }
  process(inputs,outputs){
    const channels=outputs[0]
    if(channels.length>=2)this.motor.process(channels[0],channels[1])
    return true
  }
}
registerProcessor('kestrel-motor',KestrelAudio)`

export class Sound {
  private context?:AudioContext
  private setup?:Promise<void>
  private node?:AudioWorkletNode|ScriptProcessorNode
  private processor?:Motor
  private bus?:GainNode
  private frame={...quiet}
  private hit=0
  private paused=false
  private lastEnabled=false
  private revision=-1
  private level=.83
  muted=false
  get volume(){return this.level}
  set volume(value:number){
    this.level=clamp(value)
    if(this.bus&&this.context&&this.lastEnabled)this.bus.gain.setTargetAtTime(this.level,this.context.currentTime,.024)
  }
  get status(){return this.processor?'Fallback':this.node?'Worklet':this.context?'Starting':'Standby'}
  /** Resume while the activation event is still on the stack. */
  start(){
    if(this.muted||this.context?.state==='closed')return
    if(!this.context){
      const options={latencyHint:'interactive' as const}
      try{this.context=new AudioContext({...options,sampleRate:48000})}
      catch{try{this.context=new AudioContext(options)}catch{return}}
    }
    const ctx=this.context
    if(ctx.state==='suspended')void ctx.resume().catch(()=>{})
    this.setup??=this.initialize(ctx)
  }
  private async initialize(ctx:AudioContext){
    this.bus=ctx.createGain()
    this.bus.gain.value=0
    this.bus.connect(ctx.destination)
    if(ctx.audioWorklet&&typeof AudioWorkletNode!=='undefined'){
      // A file URL can have an opaque origin. Keep the module inline there.
      const local=location.protocol==='file:'
      const url=local?'data:text/javascript;charset=utf-8,'+encodeURIComponent(worklet):
        URL.createObjectURL(new Blob([worklet],{type:'text/javascript'}))
      try{
        await ctx.audioWorklet.addModule(url)
        this.node=new AudioWorkletNode(ctx,'kestrel-motor',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]})
        this.node.onprocessorerror=()=>this.fallback(ctx)
        this.node.connect(this.bus)
      }catch{
        this.fallback(ctx)
      }finally{if(!local)URL.revokeObjectURL(url)}
    }else this.fallback(ctx)
  }
  private fallback(ctx:AudioContext){
    if(!ctx.createScriptProcessor||!this.bus||ctx.state==='closed')return
    this.node?.disconnect()
    const processor=this.processor=new Motor(ctx.sampleRate)
    const node=ctx.createScriptProcessor(1024,0,2)
    node.onaudioprocess=({outputBuffer})=>processor.process(outputBuffer.getChannelData(0),outputBuffer.getChannelData(1))
    node.connect(this.bus)
    this.node=node
  }
  private gain(){
    const enabled=!this.muted&&!this.paused
    if(!this.context||!this.bus||this.lastEnabled===enabled)return
    this.lastEnabled=enabled
    this.bus.gain.setTargetAtTime(enabled?this.level:0,this.context.currentTime,.024)
  }
  mute(flag:boolean){
    this.muted=flag
    if(!flag)this.start()
    this.gain()
  }
  pause(flag:boolean){this.paused=flag;this.gain()}
  update(game:Game,camera:number,rain:number,zone:number){
    if(!this.node||this.context?.state!=='running')return
    this.gain()
    const c=game.active,f=this.frame
    if(this.revision!==game.revision){
      this.hit=c?.damage.revision??0
      this.revision=game.revision
      Object.assign(f,quiet)
    }
    if(c){
      f.id=c.model.id
      f.ignition=c.ignition==='off'?0:c.ignition==='crank'?1:2
      f.rpm=c.rpm;f.speed=c.speed;f.gear=c.gear;f.throttle=c.engine.throttle
      f.slip=f.gravel=0
      for(const w of c.wheels){
        f.slip=Math.max(f.slip,clamp((w.slip-.136)*2.81)*clamp((c.speed-2)/8))
        if(w.sample.surface!=='asphalt'&&w.sample.surface!=='puddle')f.gravel+=.25
      }
      f.wet=c.wetness
      f.impact=this.hit!==c.damage.revision&&c.damage.dents.length?Math.max(.2,c.damage.jolt):0
      this.hit=c.damage.revision
      f.nitro=c.boost;f.cabin=+(camera===1);f.echo=zone===2?.12:zone===3?.69:1
    }
    f.rain=rain
    if(this.processor)this.processor.set(f)
    else (this.node as AudioWorkletNode).port.postMessage(f)
  }
  dispose(){
    this.node?.disconnect();this.bus?.disconnect()
    if(this.context&&this.context.state!=='closed')void this.context.close()
  }
}
