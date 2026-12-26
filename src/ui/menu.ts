import adwaita from '../../public/licenses/Adwaita-Sans.txt?raw'
import three from '../../public/licenses/Three.txt?raw'
import type {WorldView} from '../render/scene'
import type {Sound} from '../audio/sound'
import {brand,icon,type Icon} from './icons'
import {go,key,type Hud} from './hud'
import {mapPoint,routes} from './map'
import {legend,type Action,type Command} from './input'
import {Options} from './options'
import type {Preferences} from './preferences'
import type {TouchPad} from './touch'
import type {Mode} from './layout'

export type Panel='pause'|'main'|'map'|'settings'|'controls'|'licenses'|'layout'|'inspect'
const link=(panel:Panel,title:string,symbol:Icon)=>
  '<button data-panel="'+panel+'">'+icon(symbol)+title+'</button>'
export class Menu{
  readonly dialog=document.createElement('dialog')
  private readonly settings:Options
  private editing:Mode='walk'
  panel:Panel='pause'
  get open(){return this.dialog.open}
  constructor(parent:HTMLElement,private readonly world:WorldView,private readonly hud:Hud,prefs:Preferences,
    sound:Sound,private readonly pad:TouchPad,command:Command,private readonly resume:()=>void,private readonly invalidate:()=>void){
    this.settings=new Options(world,prefs,sound,invalidate)
    const d=this.dialog
    d.setAttribute('aria-label','Pause menu')
    d.oncancel=e=>{e.preventDefault();this.back()}
    d.addEventListener('click',e=>{
      const btn=(e.target as Element).closest('button')
      if(!btn)return
      const {panel,action,route,edit,car}=btn.dataset
      if(panel)this.show(panel as Panel)
      if(action)command(action as Action)
      if(route!==undefined){
        const p=world.game.roads.routes[Number(route)].start
        this.warp(p.x,p.z)
      }
      if(car!==undefined)this.inspect(Number(car))
      if(edit){
        if(edit==='reset')this.pad.reset()
        else if(edit==='save'){this.pad.save();this.show('settings');return}
        else if(edit==='cancel'){this.back();return}
        else this.editing=edit as Mode
        this.layout()
      }
    })
    parent.append(d)
  }
  close(){
    if(this.panel==='layout')this.pad.cancel()
    if(this.world.rig.inspection>=0)this.world.rig.inspect(-1)
    this.pad.hide()
    this.dialog.close();this.dialog.replaceChildren()
  }
  back(){
    if(this.panel==='layout'){this.pad.cancel();this.show('settings')}
    else if(this.panel==='licenses')this.show('main')
    else this.resume()
  }
  show(panel:Panel){
    const d=this.dialog,g=this.world.game
    if(this.world.rig.inspection>=0){this.world.rig.inspect(-1);this.invalidate()}
    this.pad.hide();this.panel=panel
    d.dataset.panel=panel
    d.setAttribute('aria-label',panel==='inspect'?'Inspect cars':panel==='layout'?'Edit touch layout':'Pause menu')
    if(!d.open)d.showModal()
    d.replaceChildren()
    if(panel==='layout'){this.editing=g.active?'drive':'walk';this.layout();return}
    if(panel==='inspect'){this.inspect((g.active??g.nearby())?.model.id??0);return}
    const main=panel==='main'
    d.innerHTML=`
      <div class="pause-shell">
        <nav aria-label="Game menu">${brand}
          ${go('pause',main?'Continue':'Resume','resume')}
          ${link('map','Route map','map')}
          ${link('inspect','Inspect cars','camera')}
          ${link('settings','Settings','graphics')}
          ${link('controls','Controls','controls')}
          ${main?link('licenses','Licenses','controls'):link('main','Main menu','mountain')}
        </nav>
        <div class="sheet"></div>
        <button class="close" data-action="pause" title="Resume (Esc)" aria-label="Resume game">${icon('close')}</button>
      </div>`
    d.querySelector<HTMLElement>('[data-panel="'+panel+'"]')?.setAttribute('aria-current','page')
    const s=d.querySelector<HTMLElement>('.sheet')!
    if(panel==='pause'||main){
      const car=g.active,h=g.roads.sample(g.view.x,g.view.z)
      s.innerHTML=`
        <div class="cover"><h2>${main?'Kestrel Pass':'Paused'}</h2>
        <p>${h.lot?'Trailhead parking':g.roads.routes[h.route].name} · ${car?car.model.name:'On foot'}</p>
        <div class="choices">${main?
          go('home','New drive','reset'):
          (car&&car.speed<1.2?go('ignition',car.ignition==='off'?'Start engine':'Switch off engine','power'):'')+
          (car?go('recover','Recover and repair','reset'):'')+go('home','Return to parking','parking')+
          go('hud',this.hud.root.classList.contains('quiet')?'Show HUD':'Hide HUD','expand')}
        </div>
        <small>${main?'A new drive resets all cars and trips at the trailhead.':'Returning to parking resets all cars and trips.'}</small></div>`
    }else if(panel==='map')this.routeMap(s)
    else if(panel==='controls'){
      s.innerHTML='<h2>Controls</h2><p>Tap a car to approach it. Tap again when you’re close to get in.</p>'+
        '<div class="legend">'+legend.map(([k,text])=>'<div>'+key(k)+'<span>'+text+'</span></div>').join('')+'</div>'+
        '<h3>Touch</h3><p>Steer with the left stick. Drag the road to look around. Hold the down arrow to brake and reverse. The up arrow accelerates.</p>'+
        link('layout','Edit touch layout','hand')
    }else if(panel==='settings')this.settings.mount(s)
    else{
      s.innerHTML='<h2>Licenses</h2><p>The routes, vehicles, terrain, and engine sounds were built for Kestrel Pass.</p>'
      for(const [title,content] of [['Three.js',three],['Adwaita Sans',adwaita]]){
        const detail=document.createElement('details')
        detail.innerHTML='<summary>'+title+'</summary><pre></pre>'
        detail.querySelector('pre')!.textContent=content;s.append(detail)
      }
    }
    const focus=d.querySelector<HTMLButtonElement>('[aria-current]')??d.querySelector<HTMLButtonElement>('button')
    focus?.focus({preventScroll:true})
  }
  private routeMap(s:HTMLElement){
    const game=this.world.game
    s.innerHTML=`<h2>Route map</h2>
      <p role="status">Select a road to jump there ${game.active?'with your car':'on foot'}.</p>
      <div class="chart"><canvas aria-label="Route map. Use the route buttons for keyboard travel."></canvas>
        <b>N</b></div>
      <div class="destinations">${game.roads.routes.map(r=>
        '<button data-route="'+r.id+'"><i style="background:'+routes[r.id]+'"></i>'+r.name+'<span>'+(r.length/1000).toFixed(1)+' km</span></button>').join('')}
      ${go('home','Return to parking','parking')}</div>
      <small>Returning to parking resets all cars and trips.</small>`
    const canvas=s.querySelector('canvas')!
    canvas.onclick=e=>{
      const r=canvas.getBoundingClientRect()
      const p=mapPoint(r.width,r.height,e.clientX-r.x,e.clientY-r.y)
      this.warp(p.x,p.z)
    }
    this.resize()
  }
  private warp(x:number,z:number){
    if(!this.world.game.warp(x,z)){
      setError(this.dialog,'That point is too far from a clear road. Choose a colored line.')
      return
    }
    this.resume()
  }
  private layout(){
    const d=this.dialog
    d.innerHTML=`<div class="editor">
      <div class="editor-bar"><button data-edit="cancel" aria-label="Cancel">${icon('close')}</button>
      <button data-edit="walk">Walk</button><button data-edit="drive">Drive</button>
      <button data-edit="reset">Reset</button><button data-edit="save">Save</button></div>
      <span>Drag controls into place · <b></b></span></div>`
    const active=d.querySelector<HTMLButtonElement>('[data-edit="'+this.editing+'"]')!
    active.setAttribute('aria-pressed','true');active.focus()
    this.resize()
  }
  private inspect(id:number){
    const d=this.dialog,{game,rig}=this.world,car=game.cars[id]
    rig.inspect(id)
    const m=car.model
    d.innerHTML=`<div class="showcase">
      <div class="orbit" aria-label="Drag or use the arrow keys to orbit. Use + or − to zoom, L for lamps and H to hide or show controls." tabindex="0"></div>
      <button class="studio-lights tool" aria-label="Preview headlights" title="Preview headlights (L)" aria-pressed="${rig.previewLights}">${icon('beam')}</button>
      <button class="close" data-action="pause" aria-label="Close inspection">${icon('close')}</button>
      <div class="show-name"><h2>${m.name}</h2>
        <span>${['Flat six','V6','V8'][m.id]} · ${m.drive} · ${m.mass.toLocaleString('en-US')} kg</span></div>
      <div class="show-tools">
        ${game.cars.map(c=>'<button data-car="'+c.model.id+'" aria-pressed="'+(id===c.model.id)+'">'+c.model.name+'</button>').join('')}
        <button data-zoom="1.12" aria-label="Zoom out">${icon('minus')}</button>
        <button data-zoom=".88" aria-label="Zoom in">${icon('plus')}</button>
      </div></div>`
    const orbit=d.querySelector<HTMLElement>('.orbit')!
    const lights=d.querySelector<HTMLButtonElement>('.studio-lights')!
    lights.onclick=()=>{
      rig.previewLights=!rig.previewLights
      lights.setAttribute('aria-pressed',String(rig.previewLights))
      this.invalidate()
    }
    const move=(x:number,y:number,zoom=1)=>{rig.rotateModel(x,y,zoom);this.invalidate()}
    let x=0,y=0
    orbit.onpointerdown=e=>{orbit.focus();orbit.setPointerCapture(e.pointerId);x=e.clientX;y=e.clientY}
    orbit.onpointermove=e=>{
      if(!orbit.hasPointerCapture(e.pointerId))return
      move(e.clientX-x,e.clientY-y)
      x=e.clientX;y=e.clientY
    }
    orbit.onwheel=e=>{e.preventDefault();move(0,0,Math.exp(e.deltaY*.001))}
    d.querySelector<HTMLElement>('.showcase')!.onkeydown=e=>{
      if(e.code==='KeyL'&&!e.repeat)lights.click()
      if(e.code==='KeyH'&&!e.repeat){
        orbit.focus()
        d.querySelector('.showcase')!.classList.toggle('photo')
      }
      const k=e.key
      if(k.startsWith('Arrow'))move((+(k==='ArrowRight')-+(k==='ArrowLeft'))*30,(+(k==='ArrowUp')-+(k==='ArrowDown'))*30)
      if(k==='+'||k==='=')move(0,0,.88)
      if(k==='-')move(0,0,1.12)
    }
    for(const b of d.querySelectorAll<HTMLButtonElement>('[data-zoom]'))b.onclick=()=>move(0,0,Number(b.dataset.zoom))
    orbit.focus();this.invalidate()
  }
  resize(){
    const d=this.dialog
    if(!d.open)return
    if(this.panel==='map')this.hud.map.full(d.querySelector('canvas')!,this.world.game)
    if(this.panel==='layout'){
      this.pad.show(d,this.editing,true)
      d.querySelector('.editor b')!.textContent=this.pad.direction
    }
  }
}
function setError(d:HTMLDialogElement,message:string){
  const el=d.querySelector('[role=status]')
  if(el)el.textContent=message
}
