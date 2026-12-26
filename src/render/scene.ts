import * as T from 'three'
import {Game} from '../sim/game'
import {Automobile} from '../vehicles/auto'
import {RoadNetwork} from '../world/roads'
import {Solids} from '../world/solids'
import {Woodland} from '../world/trees'
import {CameraRig} from './camera'
import {Climate} from './light'
import {Film} from './film'
import {Flora} from './flora'
import {Forest} from './forest'
import {Land} from './ground'
import {Probes} from './probes'
import {Props} from './props'
import {Effects} from './effects'
import {sky} from './sky'
import {studio} from './studio'
import {dimensions,Governor,type Graphics} from './budget'
import {Tuning} from '../settings'

export type Progress=(fraction:number,label:string)=>Promise<void>
type World={props:Props,forest:Forest,land:Land,flora:Flora}

export function rendererFor(canvas:HTMLCanvasElement,context:WebGL2RenderingContext){
  const r=new T.WebGLRenderer({canvas,context,alpha:false,antialias:false,powerPreference:'high-performance',stencil:false})
  r.info.autoReset=false
  r.debug.onShaderError=(gl,program,v,f)=>{
    throw new Error([gl.getProgramInfoLog(program),gl.getShaderInfoLog(v),gl.getShaderInfoLog(f)].filter(Boolean).join('\n')||'Graphics program could not link')
  }
  return r
}

/** Construct expensive CPU data in real milestones so progress tracks work. */
export async function prepare(renderer:T.WebGLRenderer,tuning:Tuning,progress:Progress){
  const scene=new T.Scene(),climate=new Climate(),roads=new RoadNetwork(),solids=new Solids()
  sky(scene,climate);studio(scene,climate)
  await progress(.13,'Grading the road network')
  const props=new Props(scene,climate,roads,solids)
  await progress(.24,'Planting the forest')
  const wood=new Woodland(roads,solids)
  await progress(.38,'Shading the canopy')
  const forest=new Forest(scene,climate,wood)
  await progress(.52,'Surfacing the valley')
  const land=new Land(scene,roads,climate,forest.canopy)
  const flora=new Flora(scene,roads,climate)
  await progress(.64,'Fitting the instruments')
  const game=new Game(roads,solids)
  const viewer=new WorldView(game,climate,tuning,renderer,scene,{props,forest,land,flora})
  await viewer.warm(progress)
  return viewer
}

export class WorldView{
  readonly rig:CameraRig
  readonly stats={width:0,height:0,calls:0,triangles:0,geometries:0,textures:0,programs:0,fps:0,level:0,factor:1}
  private readonly cars:Automobile[]
  private readonly film:Film
  private readonly probes:Probes
  private readonly effects:Effects
  private config:Graphics
  private governor:Governor
  private adaptive=true
  private serial=-1
  private inspecting=-1
  private cssWidth=320
  private cssHeight=180
  private dpr=1
  private clock=0
  private frames=0
  constructor(readonly game:Game,readonly climate:Climate,readonly tuning:Tuning,
      private renderer:T.WebGLRenderer,private scene:T.Scene,private world:World){
    this.config=tuning.spec
    this.adaptive=tuning.adaptive
    this.rig=new CameraRig(game)
    this.cars=game.cars.map(c=>new Automobile(c,climate,scene))
    this.governor=new Governor(this.config.tier,tuning.cap.mobile,tuning.qualityFirst)
    this.probes=new Probes(renderer,scene,climate,this.config)
    this.film=new Film(renderer,climate,this.config,tuning.cap.samples)
    this.effects=new Effects(scene,climate,world.props.flares)
  }
  async warm(progress:Progress){
    await progress(.7,'Compiling materials')
    this.resize(320,180,1)
    const game=this.game
    if(this.renderer.extensions.has('KHR_parallel_shader_compile'))await this.renderer.compileAsync(this.scene,this.rig.camera)
    else this.renderer.compile(this.scene,this.rig.camera)
    for(let i=0;i<game.roads.routes.length;i++){
      const road=game.roads.routes[i],destination=road.start
      if(i<3){
        game.home()
        game.player.x=game.cars[i].pose.x;game.player.z=2.68
        game.board()
      }
      game.warp(destination.x,destination.z)
      this.rig.select(i<3?1:0)
      await progress(.75+.04*i,road.name+'  ·  Light and reflections')
      this.draw(.016,true)
    }
    game.home()
    this.rig.select(0)
    this.probes.reset(true)
    this.draw(.016,true)
    await progress(.96,'Returning to the trailhead')
    this.probes.reset()
    this.governor.warp()
  }
  get graphics(){return this.config}
  get woodland(){return this.world.forest.woodland}
  configure(){
    if(this.adaptive!==this.tuning.adaptive||this.governor.qualityFirst!==this.tuning.qualityFirst||this.config.tier!==this.tuning.spec.tier){
      this.governor=new Governor(this.tuning.spec.tier,this.tuning.cap.mobile,this.tuning.qualityFirst)
    }
    this.adaptive=this.tuning.adaptive
    this.config=this.governor.apply(this.tuning.spec)
    this.probes.configure(this.config)
    this.resize(this.cssWidth,this.cssHeight,this.dpr)
    this.governor.warp()
  }
  resize(w:number,h:number,dpr:number){
    this.cssWidth=Math.max(1,w);this.cssHeight=Math.max(1,h)
    this.dpr=dpr
    this.rig.resize(this.cssWidth,this.cssHeight)
    const g=this.config
    const d=dimensions(this.cssWidth,this.cssHeight,dpr,g,this.governor.factor)
    const limit=this.tuning.cap.maxTexture
    const k=Math.min(1,limit/d.width,limit/d.height)
    this.stats.width=Math.floor(d.width*k)
    this.stats.height=Math.floor(d.height*k)
    this.stats.factor=this.governor.factor
    this.stats.level=this.governor.level
    this.film.resize(this.stats.width,this.stats.height,g)
  }
  reset(immediate=false){this.probes.reset(immediate);this.governor.warp();this.frames=this.clock=0}
  restored(){
    this.renderer.info.autoReset=false
    this.reset(true)
    this.resize(this.cssWidth,this.cssHeight,this.dpr)
  }
  /** Only simulating frames count toward the governor, never menus or background tabs. */
  sample(dt:number){
    if(dt<=0||dt>1)return
    this.frames++;this.clock+=dt
    if(this.clock>.51){
      this.stats.fps=Math.round(this.frames/this.clock)
      this.frames=this.clock=0
    }
    if(this.adaptive&&this.governor.frame(dt)){
      this.config=this.governor.apply(this.tuning.spec)
      this.probes.configure(this.config)
      this.resize(this.cssWidth,this.cssHeight,this.dpr)
    }
  }
  draw(dt:number,warming=false){
    const {game,rig,climate,config:g,world,renderer:r}=this
    const target=game.cars[rig.inspection],c=game.active,p=game.view
    if(this.serial!==game.revision){
      this.governor.warp()
      const prior=climate.uniforms.uPlayer.value
      if(!warming)this.probes.reset((prior.x-p.x)**2+(prior.z-p.z)**2>64**2)
      this.serial=game.revision
    }
    if(this.inspecting!==rig.inspection){
      this.inspecting=rig.inspection
      this.probes.reset(true)
    }
    climate.uniforms.uStudio.value=target?1:0
    if(target){
      const m=target.model
      rig.update(0,g)
      for(const car of this.cars)car.inspect(game,car.car===target,rig.previewLights)
      climate.uniforms.uAxleCenter.value=m.wheelbase*(m.frontLoad-.5)
      climate.uniforms.uFootprint.value.set(m.width*.5,m.length*.5,m.track*.5,m.wheelbase*.5)
      r.info.reset()
      this.film.render(this.scene,rig.camera,game,-1)
      this.collectStats()
      return
    }
    let vx=0,vz=0
    if(c){
      vx=Math.sin(p.yaw)*c.forward+Math.cos(p.yaw)*c.lateral
      vz=-Math.cos(p.yaw)*c.forward+Math.sin(p.yaw)*c.lateral
    }
    rig.update(dt,g)
    world.forest.update(p.x,p.z,vx,vz,g,this.governor.level,rig.camera)
    world.flora.update(p.x,p.z,vx,vz,g)
    world.land.setDetail(p.x,p.z,g.tier,rig.camera)
    world.props.update(p.x,p.z)
    for(const car of this.cars)car.update(game,rig.mode,dt)
    climate.update(game,g,dt)
    this.effects.update(game,dt)
    r.info.reset()
    this.probes.update(dt,this.governor.level>=4)
    this.film.render(this.scene,rig.camera,game,rig.mode)
    this.collectStats()
  }
  private collectStats(){
    const r=this.renderer,stats=this.stats
    stats.calls=r.info.render.calls;stats.triangles=r.info.render.triangles
    stats.geometries=r.info.memory.geometries;stats.textures=r.info.memory.textures
    stats.programs=r.info.programs?.length??0
  }
  // Drop the old renderer's dispose listeners before Three rebuilds its GL
  // caches. Mesh data and canvas sources stay live for the next upload.
  releaseGPU(){
    this.probes.dispose();this.film.dispose()
    const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>()
    this.scene.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      if(o instanceof T.InstancedMesh)o.dispose()
      geometries.add(o.geometry)
      const list=Array.isArray(o.material)?o.material:[o.material]
      for(const m of list){
        materials.add(m)
        if(m.map)textures.add(m.map)
        if(m.uniforms)for(const uniform of Object.values(m.uniforms) as T.IUniform[]){
          if(uniform.value instanceof T.Texture&&!uniform.value.isRenderTargetTexture)textures.add(uniform.value)
        }
      }
    })
    for(const set of [geometries,materials,textures])for(const resource of set)resource.dispose()
  }
  dispose(){
    this.releaseGPU()
    this.scene.clear()
    this.renderer.dispose()
  }
}
