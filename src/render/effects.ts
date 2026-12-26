import * as T from 'three'
import {clamp,seeded} from '../math'
import type {Game} from '../sim/game'
import type {Climate} from './light'
import type {Flare} from '../world/landmarks'
import {Tracks} from './skids'
import {Boost} from './boost'
import {Particles,vapor,dust,spark,stone,spray} from './particles'

export class Effects{
  private readonly tracks:Tracks
  private readonly fumes:Particles
  private readonly boost:Boost
  private revision=-1
  private hit=0
  private random=seeded(75395)
  private mist=0
  private rates=new Float32Array(4)
  constructor(scene:T.Scene,c:Climate,flares:Flare[]){
    this.tracks=new Tracks(scene,c)
    this.boost=new Boost(scene,c)
    this.fumes=new Particles(scene,c,flares)
  }
  update(game:Game,dt:number){
    const car=game.active,time=game.time,p=game.view,r=this.random
    if(this.revision!==game.revision){
      this.tracks.interrupt()
      this.boost.reset()
      this.hit=car?.damage.revision??0;this.mist=0;this.rates.fill(0)
      this.revision=game.revision
    }
    if(!car)return
    const pipes=this.boost.update(car,p,dt)
    this.tracks.update(car,time)
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw),speed=car.speed,slip=car.lateral
    const vx=sin*car.forward+cos*slip,vz=sin*slip-cos*car.forward
    const impact=car.damage
    if(impact.revision!==this.hit){
      this.hit=impact.revision
      const point=impact.dents[impact.dents.length-1]
      if(point){
        const x=p.x+point.x*cos-point.z*sin,z=p.z+point.x*sin+point.z*cos
        for(let j=0;j<30;j++)this.fumes.send(time,spark,x,p.y+.44,z,r()*12-6,r()*3.3,r()*12-6,.012+r()*.016,.97,.19+r()*.76,p.y)
      }
    }
    if(car.ignition==='running'){
      this.mist+=dt*(12+car.rpm*.001)
      while(this.mist>=1){
        this.mist--
        for(const a of pipes){
          const x=p.x+cos*a[0]-sin*a[2],z=p.z+sin*a[0]+cos*a[2]
          const y=p.y+a[1]-p.pitch*a[2]+p.roll*a[0]
          if(speed<11)this.fumes.send(time,vapor,x,y,z,-sin*1.24+vx*.37,.162+r()*.42,cos*1.24+vz*.37,.224,.127,.73+r()*.369,p.y)
          if(this.boost.flash>.36||car.boost>.43&&r()<.34)
            this.fumes.send(time,spark,x,y,z,vx*.61-5*sin+r()*1.42-.71,r()*1.85-.28,vz*.61+5*cos+r()*1.42-.71,.012,.95,.18+r()*.37,p.y)
        }
      }
    }
    for(let i=0;i<4;i++){
      const w=car.wheels[i],s=w.sample
      if(speed<1.42||w.load<40&&w.attached)continue
      const dry=s.surface!=='asphalt'&&s.surface!=='puddle'
      const slip=clamp((w.slip-.12)*3.1)
      const wet=dry?0:car.wetness*clamp((speed-11)*.046)
      const drag=clamp((speed-1)*.09)
      const strength=!w.attached?1:dry?drag:Math.max(slip,wet)
      this.rates[i]+=strength*dt*(dry?32:45)
      while(this.rates[i]>=1){
        this.rates[i]--
        const kind=!w.attached?spark:dry?(r()<.17?stone:dust):wet>slip?spray:vapor
        const size=(kind===spark?.016:kind===stone?.029:kind===dust?.62:kind===spray?.34:.64)*(.75+r()*.56)
        const alpha=kind===spark||kind===stone?.95:kind===spray?.186:.47
        const life=kind===spark?.56:dry?1.35:kind===spray?.75:1.43
        const ground=s.y,v=kind===spark||kind===stone?1.97:kind===spray?.78:1.06
        this.fumes.send(time,kind,s.x,ground+.064,s.z,vx*.147+r()*1.6-.8,.34+r()*v,vz*.147+r()*1.6-.8,size,alpha,life,ground)
      }
    }
    this.fumes.commit()
  }
}
