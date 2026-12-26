import {clamp} from '../math'
import {read,write} from '../settings'
import {icon,type Icon} from './icons'
import {defaults,savedLayouts,stick,type Mode,type Orientation} from './layout'
import type {Action,Command,Controls,Hold} from './input'

const buttons:Record<string,[string,Icon,boolean?]>={
  stick:['Move','walk'],boost:['Boost','boost',true],throttle:['Accelerate','up',true],brake:['Brake or reverse','down',true],
  handbrake:['Handbrake','brake',true],rear:['Rear view','rear',true],board:['Exit vehicle','enter'],lights:['Headlights','beam'],
  left:['Signal left','left'],right:['Signal right','right']
}
export class TouchPad{
  readonly layer=document.createElement('div')
  private layouts=savedLayouts(read('layout'))
  private orientation:Orientation='landscape'
  private mode:Mode='walk'
  private id=''
  private active=-1
  constructor(private readonly controls:Controls,private readonly command:Command){
    this.layer.className='pad'
  }
  get profile(){return this.mode+this.orientation}
  get direction(){return this.orientation}
  show(parent:HTMLElement,mode:Mode,editing=false){
    const orientation=innerWidth>innerHeight?'landscape':'portrait',id=mode+orientation+editing
    if(this.id===id&&this.layer.parentElement===parent)return
    this.clear();this.id=id;this.mode=mode;this.orientation=orientation
    parent.append(this.layer)
    this.layer.classList.toggle('editing',editing)
    this.layer.classList.toggle('drive-pad',mode==='drive')
    this.layer.replaceChildren()
    for(const name of Object.keys(this.layouts[this.profile])){
      const [label,symbol,hold]=buttons[name],el=document.createElement('button')
      el.type='button';el.className='pad-'+name
      el.setAttribute('aria-label',name==='stick'&&mode==='drive'?'Steer':name==='boost'&&mode==='walk'?'Sprint':label)
      el.innerHTML=name==='stick'?'<span></span>':icon(symbol)
      this.layer.append(el)
      this.position(el,name)
      if(editing)this.edit(el,name)
      else if(name==='stick')this.analog(el)
      else if(hold){
        el.onpointerdown=e=>{
          e.preventDefault()
          el.setPointerCapture(e.pointerId);el.classList.add('pressed')
          this.controls.hold(e.pointerId,name as Hold)
        }
        el.onlostpointercapture=e=>{el.classList.remove('pressed');this.controls.release(e.pointerId)}
      }else el.onclick=()=>{el.blur();this.command(name as Action)}
    }
  }
  hide(){this.clear();this.layer.remove();this.id=''}
  clear(){
    this.active=-1
    this.controls.clear()
    for(const el of this.layer.querySelectorAll('.pressed'))el.classList.remove('pressed')
    const knob=this.layer.querySelector<HTMLElement>('.pad-stick span')
    if(knob)knob.style.removeProperty('transform')
  }
  private position(el:HTMLElement,name:string){
    const p=this.layouts[this.profile][name]
    el.style.left='calc((100% - var(--size)) * '+p.x+')'
    el.style.top='calc((100% - var(--size)) * '+p.y+')'
  }
  reset(){
    this.layouts[this.profile]=defaults(this.mode,this.orientation)
    this.id=''
  }
  save(){write('layout',this.layouts)}
  cancel(){this.layouts=savedLayouts(read('layout'));this.id=''}
  private edit(el:HTMLButtonElement,name:string){
    const pos=this.layouts[this.profile][name]
    let offsetX=0,offsetY=0
    el.onpointerdown=e=>{
      el.setPointerCapture(e.pointerId)
      offsetX=e.clientX-el.offsetLeft;offsetY=e.clientY-el.offsetTop
      el.classList.add('pressed')
    }
    el.onpointermove=e=>{
      if(!el.hasPointerCapture(e.pointerId))return
      pos.x=clamp((e.clientX-offsetX)/Math.max(1,this.layer.clientWidth-el.offsetWidth))
      pos.y=clamp((e.clientY-offsetY)/Math.max(1,this.layer.clientHeight-el.offsetHeight))
      this.position(el,name)
    }
    el.onlostpointercapture=()=>el.classList.remove('pressed')
    el.onkeydown=e=>{
      if(!e.code.startsWith('Arrow'))return
      e.preventDefault()
      pos.x=clamp(pos.x+.02*(+(e.code==='ArrowRight')-+(e.code==='ArrowLeft')))
      pos.y=clamp(pos.y+.02*(+(e.code==='ArrowDown')-+(e.code==='ArrowUp')))
      this.position(el,name)
    }
  }
  private analog(el:HTMLButtonElement){
    const knob=el.firstElementChild as HTMLElement
    const move=(e:PointerEvent)=>{
      if(e.pointerId!==this.active)return
      const b=el.getBoundingClientRect(),r=b.width*.34
      const {forward,lateral}=stick((e.clientX-b.x-b.width*.5)/r,(e.clientY-b.y-b.height*.5)/r,this.mode==='drive')
      this.controls.lateral=lateral;this.controls.forward=forward
      knob.style.transform='translate('+lateral*r+'px,'+-forward*r+'px)'
    }
    el.onpointerdown=e=>{
      e.preventDefault()
      if(this.active>=0)return
      el.setPointerCapture(this.active=e.pointerId)
      move(e)
    }
    el.onpointermove=move
    el.onlostpointercapture=e=>{
      if(e.pointerId!==this.active)return
      this.active=-1;this.controls.lateral=this.controls.forward=0;knob.style.removeProperty('transform')
    }
  }
}
