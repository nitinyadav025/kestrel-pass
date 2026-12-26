import type {WorldView} from '../render/scene'
import {grades,labels} from '../render/budget'
import {weathers} from '../render/light'
import {presets,type Option,type Standard,write} from '../settings'
import type {Sound} from '../audio/sound'
import type {Preferences} from './preferences'
import {icon} from './icons'

function row(name:string,control:string){
  return '<label class="option"><span>'+name+'</span>'+control+'</label>'
}
function select(name:string,key:string,value:string,choices:readonly string[],titles:readonly string[]=choices){
  const opts=choices.map((v,i)=>'<option value="'+v+'" '+(value===v?'selected':'')+'>'+titles[i]+'</option>').join('')
  return row(name,'<div class="select"><select name="'+key+'">'+opts+'</select>'+icon('down')+'</div>')
}
function slider(name:string,key:string,value:number,min:number,max:number){
  return row(name,'<div class="range"><input type="range" name="'+key+'" min="'+min+'" max="'+max+
    '" step="5" value="'+Math.round(value*100)+'"><output>'+Math.round(value*100)+'%</output></div>')
}
function toggle(name:string,key:string,on:boolean){
  return row(name,'<input type="checkbox" role="switch" name="'+key+'" '+(on?'checked':'')+'>')
}
export class Options{
  constructor(private readonly world:WorldView,private readonly prefs:Preferences,private readonly sound:Sound,private readonly invalidate:()=>void){}
  private graphics(){
    const t=this.world.tuning,g=t.spec
    const msaa=t.cap.samples>=2&&g.hdr
    return select('Quality','preset',t.preset,t.preset==='Custom'?[...presets,'Custom']:presets)+
      slider('Render scale','scale',g.scale,45,130)+
      select('Tree distance','forest',g.forest,['near','medium','far'],['Near','Medium','Far'])+
      toggle('Dynamic shadows','shadows',g.shadows)+
      select('Road reflections','road',g.road,['full','reduced','off'],['Full','Reduced','Off'])+
      select('Anti-aliasing','aa',g.aa,msaa?['msaa','edge','off']:['edge','off'],
        msaa?['MSAA ×'+Math.min(4,t.cap.samples),'Edge smoothing','Off']:['Edge smoothing','Off'])+
      select('Headlight glow','glow',g.glow,['strong','soft','off'],['Strong','Soft','Off'])+
      select('Atmospheric haze','haze',g.haze,['detailed','soft','light'],['Detailed','Soft','Light'])+
      toggle('Motion blur','blur',g.blur)+slider('Camera shake','shake',g.shake,0,150)+
      select('Wind','wind',g.wind,['on','low','off'],['On','Low','Off'])+
      toggle('Performance display','fps',g.fps)
  }
  mount(container:HTMLElement){
    const p=this.prefs,t=this.world.tuning,s=this.world.stats
    container.innerHTML=`<h2>Settings</h2>
      <section><h3>Driving</h3>
      ${select('Weather','weather',String(p.weather),weathers.map((_,i)=>String(i)),weathers.map(w=>w.name))}
      ${select('Speed and distance','mph',p.mph?'mph':'km',['km','mph'],['km/h · km','mph · mi'])}
      ${toggle('Show HUD','hud',p.hud)}
      ${select('Steering','handling',p.handling,['Comfort','Sport','Direct'])}
      ${slider('Steering response','response',p.response,50,160)}
      ${slider('Look sensitivity','sensitivity',p.sensitivity,25,250)}
      ${select('Touch controls','touch',p.touch,['Auto','On','Off'])}
      <button data-panel="layout" class="row-link">${icon('hand')} Edit touch layout ${icon('next')}</button>
      </section>
      <section><h3>Sound</h3>
      ${toggle('Mute','muted',p.muted)}${slider('Volume','volume',p.volume,0,100)}
      </section>
      <section><h3>Graphics</h3>
      <p class="hardware"></p><div class="graphics">${this.graphics()}</div>
      </section>`
    const info=container.querySelector<HTMLElement>('.hardware')!,graphics=container.querySelector<HTMLElement>('.graphics')!
    const update=()=>{
      info.textContent=t.cap.renderer+' · '+labels[t.detected]+' · '+(t.adaptive?'Adaptive':'Fixed')+' · '+grades[t.spec.tier]+
        ' · '+s.width+' × '+s.height+' · '+s.calls+' draw calls · '+(s.fps||'—')+' FPS'+
        (t.adaptive?' · Set render scale to lock resolution.':' · Choose a quality preset to restore adaptive resolution.')
    }
    update()
    const handle=(e:Event)=>{
      const el=e.target
      if(!(el instanceof HTMLInputElement||el instanceof HTMLSelectElement))return
      const range=el instanceof HTMLInputElement&&el.type==='range'
      if(range){
        el.nextElementSibling!.textContent=el.value+'%'
        if(e.type==='input'&&el.name!=='volume')return
      }else if(e.type==='input')return
      const name=el.name,value=el.value,on=el instanceof HTMLInputElement&&el.checked
      switch(name){
        case 'weather': p.weather=this.world.climate.weather=Number(value);break
        case 'mph': p.mph=value==='mph';break
        case 'handling':p.handling=value as Preferences['handling'];break
        case 'response':p.response=Number(value)/100;break
        case 'sensitivity':p.sensitivity=Number(value)/100;break
        case 'touch':p.touch=value as Preferences['touch'];break
        case 'volume':this.sound.volume=p.volume=Number(value)/100;break
        case 'hud':p.hud=on;break
        case 'muted':this.sound.mute(p.muted=on);break
        default:
          if(name==='preset')t.select(value as Standard)
          else t.change(name as Option,range?Number(value)/100:el.type==='checkbox'?on:value)
          write('graphics',t.save());this.world.configure();this.invalidate();update()
          if(name==='preset'||graphics.querySelector('select')!.value!==t.preset){
            graphics.innerHTML=this.graphics()
            graphics.querySelector<HTMLElement>('[name="'+name+'"]')?.focus({preventScroll:true})
          }
          return
      }
      p.save()
    }
    container.oninput=container.onchange=handle
  }
}
