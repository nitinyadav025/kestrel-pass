import {clamp} from '../math'
import {sampleBuffer,zones} from '../world/roads'
import type {WorldView} from '../render/scene'
import {cameras} from '../render/camera'
import {weathers} from '../render/light'
import type {Action,Command} from './input'
import type {Preferences} from './preferences'
import {icon,weatherIcons,type Icon} from './icons'
import {SurveyMap} from './map'

export const key=(text:string)=>'<kbd>'+text+'</kbd>'
export function control(action:Action,label:string,symbol:Icon,shortcut?:string){
  const title=label+(shortcut?' ('+shortcut+')':'')
  return '<button type="button" class="tool" data-action="'+action+'" aria-label="'+label+'" title="'+title+'">'+icon(symbol)+'</button>'
}
export const go=(action:string,label:string,mark?:Icon)=>
  '<button type="button" data-action="'+action+'">'+(mark?icon(mark):'')+label+'</button>'
export function setText(el:HTMLElement,message:string){if(el.textContent!==message)el.textContent=message}
const tach=Array.from({length:41},(_,i)=>{
  const a=i*5-123,major=i%5===0
  return '<path d="M 100 '+(major?8:12)+' V 17" transform="rotate('+a+' 100 100)" />'
}).join('')
const speedometer=`
  <div class="instruments" hidden aria-label="Instruments">
    <div class="signals">${icon('left')}${icon('beam')}${icon('brake')}${icon('right')}</div>
    <svg viewBox="0 0 200 164" class="tach" fill="none" aria-hidden="true">
      <path d="M 18.6 152.8 A 97 97 0 1 1 194.5 78.2" stroke="#ffffff38" stroke-width="3"/>
      <path class="revs" d="M 18.6 152.8 A 97 97 0 1 1 194.5 78.2" pathLength="100" stroke="currentColor" stroke-width="4"/>
      <g stroke="#fff" stroke-width="1.6">${tach}</g>
    </svg>
    <div class="gear">P</div><div class="speed">0</div><div class="units">km/h</div>
    <div class="rpm"></div><div class="trip"></div>
    <div class="charge">${icon('boost')}<div><i></i></div></div>
  </div>`
export class Hud{
  readonly map:SurveyMap
  readonly root=document.createElement('div')
  private readonly here=sampleBuffer()
  private readonly prompt:HTMLButtonElement
  private readonly label:HTMLElement
  private readonly notice:HTMLElement
  private readonly compass:HTMLCanvasElement
  private readonly fps:HTMLElement
  private readonly camera:HTMLButtonElement
  private readonly weather:HTMLButtonElement
  private readonly cluster:HTMLElement
  private readonly speed:HTMLElement
  private readonly units:HTMLElement
  private readonly trip:HTMLElement
  private readonly rpm:HTMLElement
  private readonly gear:HTMLElement
  private readonly revs:SVGElement
  private readonly boost:HTMLElement
  private readonly lights:HTMLElement
  private lastHint=''
  private lastWeather=-1
  private expiry=0
  private guided=-1
  constructor(parent:HTMLElement,private readonly world:WorldView,private readonly prefs:Preferences,command:Command){
    this.map=new SurveyMap(world.game.roads)
    const el=this.root
    el.className='hud'
    el.innerHTML=`
      <div class="place instruments-chrome">
        <svg class="wing" viewBox="0 0 96 48" aria-hidden="true"><use href="#wing"/></svg>
        <div><strong>Kestrel Pass</strong><div class="location">${icon('location')}<span></span></div></div>
      </div>
      <div class="tools">
        ${control('camera','Change camera','camera','C')}
        ${control('weather','Change weather','weather','T')}
        ${control('pause','Pause','pause','Esc')}
      </div>
      <button class="minimap instruments-chrome" data-action="map" aria-label="Open route map" title="Route map (M)">
        <canvas></canvas><span>${icon('map')}<b>M</b></span>
      </button>
      <div class="assist" aria-live="polite" aria-atomic="true">
        <button class="prompt" hidden></button>
        <div class="hint"></div>
      </div>
      <div class="notice" role="status"></div>
      ${speedometer}
      <div class="help instruments-chrome">
        <button data-action="inspect">${key('G')} Inspect cars</button>
        <button data-action="controls">${key('F1')} Controls</button>
      </div>
      <div class="fps" hidden></div>`
    const find=<T extends Element=HTMLElement>(s:string)=>el.querySelector<T>(s)!
    this.label=find('.location span');this.notice=find('.notice');this.compass=find('.minimap canvas')
    this.fps=find('.fps');this.camera=find('[data-action=camera]');this.weather=find('[data-action=weather]')
    this.prompt=find('.prompt');this.cluster=find('.instruments')
    this.gear=find('.gear');this.speed=find('.speed');this.units=find('.units');this.trip=find('.trip')
    this.rpm=find('.rpm');this.revs=find('.revs');this.boost=find('.charge i');this.lights=find('.signals')
    el.addEventListener('click',e=>{
      const btn=(e.target as Element).closest<HTMLButtonElement>('[data-action]')
      if(btn){btn.blur();command(btn.dataset.action as Action)}
    })
    parent.append(el)
  }
  say(message:string,ms=2300){
    setText(this.notice,message);this.expiry=performance.now()+ms
  }
  get zone(){return this.here.route}
  update(touch:boolean){
    const {game,rig,climate,stats,graphics}=this.world,p=game.view,car=game.active
    const hud=this.prefs.hud
    this.root.classList.toggle('quiet',!hud)
    this.root.classList.toggle('driving',!!car)
    this.root.classList.toggle('touch',touch)
    if(performance.now()>this.expiry)setText(this.notice,'')
    const h=game.roads.sample(p.x,p.z,this.here)
    setText(this.label,h.lot?'Trailhead parking':zones[h.route])
    this.fps.hidden=!graphics.fps
    if(graphics.fps)setText(this.fps,(stats.fps||'—')+' FPS  ·  '+stats.width+' × '+stats.height+'  ·  '+stats.calls+' draws')
    if(climate.weather!==this.lastWeather){
      this.lastWeather=climate.weather
      this.weather.innerHTML=icon(weatherIcons[climate.weather])
      this.weather.title=weathers[climate.weather].name+' · Change weather (T)'
    }
    if(this.camera.getAttribute('aria-label')!==(car?'Change camera':'Center view'))this.camera.setAttribute('aria-label',car?'Change camera':'Center view')
    this.camera.title=car?cameras[rig.mode]+' · Change camera (C)':'Center view (C)'
    this.cluster.hidden=!car||!hud
    if(!hud&&!touch)return
    if(hud)this.map.dial(this.compass,game)
    let action:Action|undefined,hint='',prompt='',shortcut=''
    if(!car){
      const near=game.nearby()
      if(near){
        prompt='Enter '+near.model.name;action='board';shortcut='E'
      }else if(h.lot){
        hint=touch?'Use the stick to walk or tap a car':
          '<span>'+['W','A','S','D'].map(key).join('')+' Walk to a car</span><span>'+icon('drag')+' Drag to look</span>'
      }else if(game.distanceWalked<5)hint=(touch?icon('map'):key('M'))+' Open the map to return to parking'
    }else{
      if(car.damage.missing||car.damage.intensity>.7){
        prompt='Repair and recover';action='recover';shortcut='R'
      }else if(car.ignition==='off'){
        prompt='Start engine';action='ignition';shortcut='F'
        this.guided=game.time
      }else if(car.ignition==='crank')hint='Starting '+car.model.name+'…'
      else if(car.speed<.5&&game.time-this.guided<8)
        hint=touch?'Hold the accelerator to drive':key('W')+' Accelerate '+key('S')+' Brake or reverse'
      const mph=this.prefs.mph,fraction=clamp(car.rpm/car.model.limit)
      setText(this.speed,String(Math.round(car.speed*(mph?2.236936:3.6))))
      setText(this.units,mph?'mph':'km/h')
      setText(this.trip,(car.distance/(mph?1609.344:1000)).toFixed(2)+(mph?' mi':' km'))
      setText(this.gear,car.ignition==='off'?'P':car.gear<0?'R':String(car.gear))
      setText(this.rpm,Math.round(car.rpm/10)*10+' RPM')
      this.revs.style.strokeDasharray=(fraction*100)+' 100'
      this.revs.style.color=fraction>.85?'var(--orange)':'var(--mint)'
      this.boost.style.transform='scaleX('+car.nitro+')'
      this.lights.classList.toggle('beam',game.lights)
      this.lights.classList.toggle('brake',car.ignition==='running'&&car.engine.brake>.1||car.damage.missing>0)
      this.lights.classList.toggle('left',game.blink&&game.signal<0)
      this.lights.classList.toggle('right',game.blink&&game.signal>0)
    }
    const keyHint=prompt+hint+touch
    if(keyHint!==this.lastHint){
      this.lastHint=keyHint
      this.prompt.hidden=!action
      if(action)this.prompt.dataset.action=action
      this.prompt.innerHTML=(touch?icon(action==='board'?'enter':action==='recover'?'reset':'power'):key(shortcut))+prompt
      this.prompt.nextElementSibling!.innerHTML=hint
    }
  }
}
