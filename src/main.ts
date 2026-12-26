import './ui/style.css'
import {Sound} from './audio/sound'
import {Tuning,read} from './settings'
import {prepare,rendererFor,type WorldView} from './render/scene'
import {survey} from './render/survey'
import {weathers} from './render/light'
import {Controls,type Action} from './ui/input'
import {Hud} from './ui/hud'
import {Menu,type Panel} from './ui/menu'
import {Preferences} from './ui/preferences'
import {TouchPad} from './ui/touch'

const canvas=document.querySelector<HTMLCanvasElement>('#world')!
const ui=document.querySelector<HTMLElement>('#interface')!
const loading=document.querySelector<HTMLElement>('#loading')!
const stage=document.querySelector<HTMLElement>('#stage')!
const retry=document.querySelector<HTMLButtonElement>('#retry')!
const percentage=document.querySelector<HTMLOutputElement>('#percent')!
const line=document.querySelector<HTMLElement>('#progress-line')!
const listeners=new AbortController(),{signal}=listeners
const sound=new Sound(),prefs=new Preferences()
let app:Session|undefined,contextLost=false
retry.onclick=()=>location.reload()

async function progress(value:number,label:string){
  if(contextLost)throw Error('Lost the graphics context during setup')
  stage.textContent=label
  line.style.transform='scaleX('+value+')'
  percentage.value=Math.round(value*100)+'%'
  await new Promise<void>(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
}
function failure(error:unknown){
  console.error(error)
  app?.stop()
  loading.hidden=false;ui.hidden=true;retry.hidden=false
  stage.textContent=error instanceof Error&&error.message.startsWith('WebGL')?error.message:
    'Graphics could not start. Close other 3D apps or check hardware acceleration and try again.'
  percentage.hidden=true
}

class Session{
  readonly hud:Hud
  readonly controls:Controls
  readonly menu:Menu
  readonly pad:TouchPad
  private previous=0
  private raf=0
  private dirty=true
  private stopped=false
  private touches=false
  private lastDrive=false
  private lastRev=-1
  private frames=0
  private interval=0
  constructor(readonly world:WorldView){
    const command=(action:Action)=>this.act(action)
    const {game,rig}=world
    this.controls=new Controls(canvas,game,rig,command,()=>sound.start(),signal)
    this.hud=new Hud(ui,world,prefs,command)
    this.pad=new TouchPad(this.controls,command)
    this.menu=new Menu(ui,world,this.hud,prefs,sound,this.pad,command,()=>this.resume(),()=>this.dirty=true)
    world.climate.weather=prefs.weather
    sound.muted=prefs.muted;sound.volume=prefs.volume
    window.addEventListener('resize',()=>this.resize(),{signal})
    matchMedia('(pointer:coarse)').addEventListener('change',()=>this.resize(),{signal})
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&!this.menu.open&&!contextLost)this.pause('pause')
      this.previous=0
    },{signal})
    window.addEventListener('blur',()=>this.pad.clear(),{signal})
    this.resize()
    if(new URLSearchParams(location.search).has('diagnostics')){
      Object.assign(window,{kestrelStats:()=>this.snapshot()})
    }
  }
  private snapshot(){
    const {game,stats,tuning,rig,graphics,climate}=this.world,c=game.active
    return {frames:this.frames,frameMs:this.interval,...stats,renderer:tuning.cap.renderer,tier:graphics.tier,
      preset:tuning.preset,audio:sound.status,muted:sound.muted,paused:this.menu.open,
      panel:this.menu.open?this.menu.panel:null,car:c?.model.id??null,ignition:c?.ignition,
      speed:c?.speed,gear:c?.gear,rpm:c?.rpm,distance:c?.distance,boost:c?.boost,damage:c?.damage.intensity,
      cracked:c?.damage.cracked,missing:c?.damage.missing,throttle:c?.engine.throttle,brake:c?.engine.brake,steer:c?.steering,
      surface:c?.wheels[0].sample.surface,near:game.nearby()?.model.id,view:{...game.view},
      revision:game.revision,time:game.time,route:this.hud.zone,lights:game.lights,signal:game.signal,
      weather:climate.weather,wet:game.wetness,camera:rig.mode,inspection:rig.inspection,contextLost}
  }
  private layout(){
    const active=!!this.world.game.active
    this.lastDrive=active;this.touches=prefs.touchEnabled
    if(this.touches)this.pad.show(ui,active?'drive':'walk')
    else this.pad.hide()
    this.controls.sensitivity=prefs.sensitivity
  }
  resize(){
    this.world.resize(canvas.clientWidth,canvas.clientHeight,devicePixelRatio)
    if(this.menu.open)this.menu.resize()
    else this.layout()
    this.dirty=true
  }
  private pause(panel:Panel){
    this.controls.enabled=false
    sound.pause(true)
    this.menu.show(panel)
    this.hud.root.hidden=true
  }
  private resume(){
    this.menu.close()
    this.hud.root.hidden=false
    this.controls.enabled=true
    canvas.focus({preventScroll:true})
    this.layout();this.world.reset()
    sound.pause(false);this.previous=0;this.dirty=true
  }
  private act(action:Action){
    const {game,rig,climate}=this.world,c=game.active,menu=this.menu
    const say=(message:string)=>this.hud.say(message)
    if(contextLost||this.stopped)return
    if(action==='pause'){
      if(menu.open)menu.back()
      else this.pause('pause')
      return
    }
    if(action==='map'||action==='controls'||action==='inspect'){
      if(menu.open&&menu.panel==='layout')return
      if(menu.open&&menu.panel===action)this.resume()
      else this.pause(action)
      return
    }
    if(action==='home'){game.home();rig.select(0);this.resume();return}
    if(action==='recover'){
      const placed=game.recover()
      if(menu.open)this.resume()
      if(!placed){say('No clear road nearby. Choose a route on the map.');return}
      say(c?'Repaired and back on the road':'Back on the road')
      return
    }
    if(action==='hud'){
      prefs.hud=!prefs.hud;prefs.save()
      if(menu.open)this.resume()
      if(!prefs.hud)say(this.touches?'Open Pause to restore the HUD':'Press H to restore the HUD')
      return
    }
    if(menu.open&&action==='ignition')this.resume()
    if(menu.open)return
    switch(action){
      case 'board':{
        const message=game.board()
        if(message){say(message);break}
        this.pad.clear();rig.select(0)
        say(game.active?game.active.model.name+' · '+game.active.model.drive:'On foot')
        break
      }
      case 'ignition':
        if(!c)say('Enter a car first')
        else if(!c.ignite())say('Stop before switching off the engine')
        else if(c.ignition==='off')say('Engine off')
        break
      case 'camera':say(rig.cycle());break
      case 'weather':
        climate.weather=prefs.weather=(climate.weather+1)%weathers.length;prefs.save()
        say(weathers[climate.weather].name);break
      case 'mute':
        sound.mute(prefs.muted=!prefs.muted);prefs.save()
        say(prefs.muted?'Sound off':'Sound on');break
      case 'lights':if(c){game.lights=!game.lights;say(game.lights?'Headlights on':'Headlights off')}break
      case 'left':case 'right':if(c)game.indicate(action==='left'?-1:1);break
    }
  }
  private frame=(now:number)=>{
    if(this.stopped)return
    try{
      const w=this.world,g=w.game,dt=this.previous?Math.max(0,(now-this.previous)*.001):0
      this.previous=now
      if(!contextLost&&!document.hidden){
        if(!this.menu.open){
          if(g.active){g.active.handling=prefs.handling;g.active.response=prefs.response}
          g.advance(dt,this.controls.sample())
          if(this.lastDrive!==!!g.active)this.layout()
          if(this.lastRev===g.revision)w.sample(dt)
          this.lastRev=g.revision
          w.draw(Math.min(.1,dt))
          this.hud.update(this.touches)
          sound.update(g,w.rig.mode,w.climate.uniforms.uRain.value,this.hud.zone)
          this.frames++;this.interval=dt*1000;this.dirty=false
        }else if(this.dirty){
          w.draw(0);this.dirty=false
        }
      }
      this.raf=requestAnimationFrame(this.frame)
    }catch(e){failure(e)}
  }
  start(){this.raf=requestAnimationFrame(this.frame)}
  lost(){
    if(this.menu.open)this.menu.close()
    this.controls.enabled=false;this.pad.clear()
    sound.pause(true);this.previous=0
    this.world.releaseGPU()
  }
  restored(){
    this.world.restored()
    this.hud.root.hidden=false;this.controls.enabled=true
    this.resize();this.previous=0;this.dirty=true;sound.pause(false)
    this.hud.say('Graphics restored')
  }
  stop(){
    if(this.stopped)return
    this.stopped=true;cancelAnimationFrame(this.raf)
    if(this.menu.open)this.menu.close()
    listeners.abort();sound.dispose();this.world.dispose()
  }
}

async function boot(){
  const gl=canvas.getContext('webgl2',{powerPreference:'high-performance',alpha:false,stencil:false,antialias:false})
  if(!gl)throw Error('WebGL 2 is unavailable. Enable hardware acceleration or try another browser.')
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();contextLost=true;app?.lost()
    loading.hidden=false;ui.hidden=true;retry.hidden=false
    stage.textContent='Graphics interrupted. Waiting for your device to reconnect…'
  },{signal})
  await progress(.02,'Reading graphics capabilities')
  const [cap]=await Promise.all([survey(gl),document.fonts.load('700 20px Adwaita').catch(()=>[])])
  const tuning=new Tuning(cap,read('graphics'))
  const renderer=rendererFor(canvas,gl)
  canvas.addEventListener('webglcontextrestored',()=>{
    contextLost=false
    if(!app){location.reload();return}
    try{
      app.restored();loading.hidden=true;ui.hidden=false;retry.hidden=true
    }catch(e){failure(e)}
  },{signal})
  await progress(.08,'Surveying Kestrel Pass')
  const world=await prepare(renderer,tuning,progress)
  app=new Session(world)
  await progress(1,'Trailhead parking')
  loading.hidden=true;ui.hidden=false
  app.start()
}
window.addEventListener('pagehide',e=>{if(!e.persisted)app?.stop()},{signal})
if(import.meta.hot)import.meta.hot.dispose(()=>app?.stop())
void boot().catch(failure)
