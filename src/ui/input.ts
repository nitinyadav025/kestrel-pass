import {clamp, wrap} from '../math'
import {neutral, type Input, type Game} from '../sim/game'
import type {CameraRig} from '../render/camera'

export type Action='board'|'ignition'|'recover'|'camera'|'weather'|'lights'|'left'|'right'|'hud'|'mute'|'pause'|'map'|'controls'|'home'|'inspect'
export type Hold='throttle'|'brake'|'boost'|'handbrake'|'rear'
export type Command=(action:Action)=>void
const actions:Record<string,Action>={
  KeyE:'board',KeyF:'ignition',KeyI:'ignition',KeyR:'recover',KeyC:'camera',KeyT:'weather',
  KeyL:'lights',KeyZ:'left',KeyX:'right',KeyH:'hud',KeyN:'mute',Escape:'pause',KeyP:'pause',
  KeyM:'map',F1:'controls',KeyG:'inspect'
}
const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight',
  'Space','ShiftLeft','ShiftRight','KeyV'])
export const legend=[
  ['W A S D','Walk or drive'],['Arrows','Turn on foot or drive'],['Drag','Look around or orbit'],
  ['E','Enter or exit a stopped car'],['F','Start or stop the engine'],['S','Brake, then hold for reverse'],
  ['Shift','Sprint or boost under throttle'],['Space','Handbrake'],['C','Change camera or center view'],
  ['V','Hold for rear view'],['L','Headlights'],['Z X','Left and right indicators'],['R','Recover and repair'],
  ['G','Inspect cars'],['T','Change weather'],['M','Route map'],['N','Mute sound'],['H','Show or hide HUD'],
  ['Esc','Pause or resume'],['F1','Controls']
]

/** Keyboard, pointer walk-to and independent touch contacts share one set of driver inputs. */
export class Controls {
  private readonly keys=new Set<string>()
  private readonly pressed=new Map<number,Hold>()
  private readonly input:Input={...neutral}
  private look=-1
  private x=0
  private y=0
  private drag=0
  private target=-1
  private timeout=0
  lateral=0
  forward=0
  enabled=true
  sensitivity=1
  constructor(canvas:HTMLCanvasElement,private readonly game:Game,private readonly rig:CameraRig,
    command:Command,activate:()=>void,signal:AbortSignal){
    window.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return
      const code=e.code,action=actions[code]
      if(!this.enabled){
        if(!e.repeat&&(code==='Escape'||code==='KeyM'||code==='KeyP'||code==='KeyG'||code==='F1')&&
            !(e.target instanceof HTMLSelectElement)){
          e.preventDefault();command(action)
        }
        return
      }
      if(!action&&!movement.has(code))return
      if(code==='Space'&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible'))return
      e.preventDefault()
      if(e.repeat)return
      activate()
      if(action)command(action)
      else{this.keys.add(code);this.target=-1}
    },{signal})
    window.addEventListener('keyup',e=>this.keys.delete(e.code),{signal})
    window.addEventListener('pointerdown',activate,{signal,capture:true})
    window.addEventListener('blur',()=>this.clear(),{signal})
    canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
    canvas.addEventListener('pointerdown',e=>{
      if(!this.enabled||this.look!==-1)return
      canvas.setPointerCapture(e.pointerId)
      canvas.focus({preventScroll:true})
      this.look=e.pointerId;this.x=e.clientX;this.y=e.clientY;this.drag=0;this.target=-1
    },{signal})
    canvas.addEventListener('pointermove',e=>{
      if(!this.enabled||e.pointerId!==this.look)return
      const dx=e.clientX-this.x,dy=e.clientY-this.y
      this.drag+=Math.abs(dx)+Math.abs(dy)
      this.x=e.clientX;this.y=e.clientY
      if(this.drag>4)rig.orbit(dx*this.sensitivity,dy*this.sensitivity)
    },{signal})
    canvas.addEventListener('pointerup',e=>{
      if(this.look!==e.pointerId)return
      this.look=-1
      if(!this.enabled||this.drag>6||game.active)return
      const id=rig.pickCar(e.clientX/canvas.clientWidth,e.clientY/canvas.clientHeight)
      if(id<0)return
      if(game.nearby()===game.cars[id])command('board')
      else{this.target=id;this.timeout=game.time+6}
    },{signal})
    canvas.addEventListener('lostpointercapture',e=>{if(this.look===e.pointerId)this.look=-1},{signal})
  }
  hold(id:number,name:Hold){this.pressed.set(id,name)}
  release(id:number){this.pressed.delete(id)}
  clear(){
    this.keys.clear();this.pressed.clear();this.target=this.look=-1
    this.lateral=this.forward=0;this.rig.rear=false
  }
  private held(hold:Hold){
    for(const h of this.pressed.values())if(h===hold)return true
    return false
  }
  sample(){
    const k=this.keys,g=this.game,c=this.input
    c.throttle=Math.max(0,this.forward,+(k.has('KeyW')||k.has('ArrowUp')||this.held('throttle')))
    c.brake=Math.max(0,-this.forward,+(k.has('KeyS')||k.has('ArrowDown')||this.held('brake')))
    const dir=+k.has('ArrowRight')-+k.has('ArrowLeft')
    c.turn=g.active?0:dir
    c.steer=clamp(this.lateral+ +k.has('KeyD')- +k.has('KeyA')+(g.active?dir:0),-1,1)
    c.boost=k.has('ShiftLeft')||k.has('ShiftRight')||this.held('boost')
    c.handbrake=k.has('Space')||this.held('handbrake')
    this.rig.rear=k.has('KeyV')||this.held('rear')
    if(this.target>=0){
      const target=g.cars[this.target]
      if(g.active||g.nearby()===target||g.time>this.timeout||this.forward||this.lateral)this.target=-1
      else{
        const p=g.player
        const angle=wrap(Math.atan2(target.pose.x-p.x,p.z-target.pose.z)-p.yaw)
        c.turn=clamp(angle*5,-1,1)
        c.throttle=Math.max(0,Math.cos(angle))
        c.steer=Math.sin(angle)
      }
    }
    return c
  }
}
