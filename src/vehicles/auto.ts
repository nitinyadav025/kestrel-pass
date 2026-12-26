import * as T from 'three'
import type {Game} from '../sim/game'
import type {Vehicle} from '../sim/vehicle'
import type {Climate} from '../render/light'
import {canvasImage} from '../render/canvas'
import {Deformation} from './deformation'
import {shadowHull} from './shadow'
import {Wipers} from './wipers'
import {Cockpit} from './cockpit'
import {Shell} from './shell'
import {paint} from './paint'
import {wheelClearance,wheelGeometry} from './wheels'
import {clamp} from '../math'

function plate(id:number){
  const {texture,ctx}=canvasImage(384,128)
  ctx.fillStyle='#151b20';ctx.fillRect(0,0,384,128)
  ctx.strokeStyle='#d3d9d4';ctx.lineWidth=4;ctx.strokeRect(6,6,372,116)
  ctx.fillStyle='#e28842';ctx.textAlign='center';ctx.font='700 20px sans-serif'
  ctx.fillText('K E S T R E L',192,29)
  ctx.fillStyle='#f5f6ed';ctx.font='800 81px monospace'
  ctx.fillText(['KP  406','GT  286','PNW  88'][id],192,104)
  return texture
}
function pad(){
  return new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    vertexShader:`varying vec2 tex;void main(){tex=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 tex;
    void main(){
      vec2 p=abs(tex)*2.;
      float d=length(max(p-vec2(.48,.59),0.));
      float a=1.-smoothstep(.01,.45,d);
      float foot=length((p-vec2(.57,.43))*vec2(1.,2.));
      gl_FragColor=vec4(.002,.003,.005,max(a*.79,.97*(1.-smoothstep(.03,.24,foot))));
    }`
  }))
}
class BodyFeel {
  offset=0;rate=0;pitch=0;roll=0
  update(car:Vehicle,dt:number){
    const dirt=car.wheels[0].sample.surface!=='asphalt',s=car.distance
    const grit=(Math.sin(s*1.62)+.51*Math.sin(s*4.05)+.32*Math.cos(s*7.19))*(dirt?.016:.003)*clamp(car.speed/8)
    const t=Math.min(.035,dt)
    this.rate+=((grit-this.offset)*227-this.rate*22)*t
    this.offset+=this.rate*t
    this.pitch+=(car.ax*.0008+car.damage.jolt*.027-this.pitch)*(1-Math.exp(-9*t))
    this.roll+=(-car.ay*.00086-this.roll)*(1-Math.exp(-7*t))
  }
}
const point=new T.Vector3(),euler=new T.Euler(),rotation=new T.Quaternion(),one=new T.Vector3(1,1,1)
const matrix=new T.Matrix4(),inv=new T.Matrix4(),localRotation=new T.Quaternion()
export class Automobile {
  readonly root=new T.Group()
  readonly shell=new T.Group()
  readonly body:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  readonly glass:T.Mesh
  readonly wheels:T.InstancedMesh
  readonly clearance:number[]
  readonly shader:ReturnType<typeof paint>
  readonly cockpitMount=new T.Group()
  private readonly cabin:T.Mesh
  private readonly wipers:Wipers
  private readonly cockpit:Cockpit
  private readonly contact=pad()
  private readonly surfaces:Deformation[]
  private readonly feel=new BodyFeel()
  private paintRevision=0
  private readonly extra=new Float32Array(4)
  private readonly animation:T.InstancedBufferAttribute
  private distanceCull=false
  private distant=false
  private readonly proxies:T.Mesh[]
  constructor(readonly car:Vehicle,private climate:Climate,scene:T.Scene){
    const design=new Shell(car.model)
    this.shader=paint(climate,car,plate(car.model.id))
    this.body=new T.Mesh(design.body.geometry(),this.shader.solid)
    this.glass=new T.Mesh(design.glass.geometry(),this.shader.glass)
    this.cabin=new T.Mesh(design.inside.geometry(),this.shader.solid)
    this.clearance=wheelClearance(this.body,car)
    this.surfaces=[new Deformation(this.body.geometry),new Deformation(this.glass.geometry)]
    this.wheels=new T.InstancedMesh(wheelGeometry(car.model),this.shader.solid,4)
    this.wheels.frustumCulled=false
    this.animation=this.wheels.geometry.getAttribute('wheel') as T.InstancedBufferAttribute
    this.wheels.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.contact.scale.set(car.model.width*1.58,car.model.length*1.37,1)
    this.contact.rotation.x=-Math.PI/2
    this.contact.renderOrder=1
    this.wipers=new Wipers(design,this.shader.solid)
    this.cockpit=new Cockpit(car,this.cockpitMount,this.shader.solid,design.lining)
    this.cockpitMount.visible=false
    this.shell.add(this.body,this.glass,this.cabin,this.cockpitMount,this.wipers.mesh)
    for(const mesh of [this.body,this.glass,this.cabin,this.wheels]){
      mesh.layers.enable(3)
      mesh.layers.enable(4)
    }
    this.root.add(this.shell,this.wheels,this.contact)
    this.proxies=shadowHull(design,this.shell,this.root,this.wheels)
    scene.add(this.root)
  }
  inspect(game:Game,selected:boolean,lights:boolean){
    this.root.visible=selected
    this.distanceCull=true
    if(!selected)return
    this.shader.update(game,false,0,lights)
    this.wipers.park()
    this.cabin.visible=true;this.cockpitMount.visible=false
    if(this.car.damage.revision!==this.paintRevision)this.dent()
    this.root.position.set(0,0,0);this.root.rotation.set(0,0,0)
    this.shell.position.y=0;this.wheels.visible=true
    for(let i=0;i<4;i++){
      const w=this.car.wheels[i]
      matrix.makeRotationY(w.side<0?Math.PI:0)
      matrix.setPosition(w.side,w.attached?this.car.model.radius:-100,-w.arm)
      this.wheels.setMatrixAt(i,matrix)
      this.animation.setXYZ(i,1,0,w.temperature)
    }
    this.animation.needsUpdate=this.wheels.instanceMatrix.needsUpdate=true
  }
  private dent(){
    for(const surface of this.surfaces)surface.apply(this.car.damage.dents)
    this.paintRevision=this.car.damage.revision
  }
  update(game:Game,mode:number,dt:number){
    const focus=game.view
    const c=this.car,active=c===game.active
    const p=active?game.view:c.pose
    const distance=Math.hypot(p.x-focus.x,p.z-focus.z)
    this.root.visible=distance<165
    if(!this.root.visible){this.distanceCull=true;return}
    // Hysteresis prevents repeated switches as a parked car passes the cutoff.
    const distant=!active&&distance>(this.distant?43:50)
    if(this.distant!==distant){
      this.distant=distant
      for(const mesh of [this.body,this.glass,this.cabin,this.wheels,this.wipers.mesh])
        mesh.layers[distant?'disable':'enable'](0)
      for(const mesh of this.proxies)mesh.layers[distant?'enable':'disable'](0)
    }
    const interior=active&&mode===1
    this.shader.update(game,interior,dt)
    this.wipers.update(dt,active&&c.ignition==='running'&&this.climate.uniforms.uRain.value>.13)
    this.cabin.visible=!interior
    this.cockpitMount.visible=interior
    if(interior)this.cockpit.update(dt,game.time,game.lights)
    if(c.damage.revision!==this.paintRevision)this.dent()
    if(!active&&this.distanceCull===false&&this.root.userData.fixed===game.revision&&!c.damage.missing)return
    this.root.userData.fixed=active?-1:game.revision
    this.distanceCull=false
    this.feel.update(c,dt)
    const pitch=p.pitch+this.feel.pitch,roll=p.roll+this.feel.roll
    this.root.position.set(p.x,p.y,p.z)
    this.root.rotation.set(pitch,-p.yaw,roll,'YXZ')
    // If any shoulder reaches the arch, give the residual compression to the body.
    let lift=this.feel.offset
    for(let i=0;i<4;i++){
      const w=c.wheels[i]
      const offset=w.sample.y-p.y-Math.sin(pitch)*w.arm-Math.sin(roll)*w.side
      this.extra[i]=clamp(offset,-c.model.travel,c.model.travel+.05)
      if(w.attached)lift=Math.max(lift,this.extra[i]-this.clearance[i])
    }
    this.shell.position.y=lift
    this.contact.position.y=.029-p.y+c.suspension.height
    this.updateWheels(interior)
  }
  private updateWheels(interior:boolean){
    const c=this.car
    this.wheels.visible=!interior
    this.root.updateMatrix()
    inv.copy(this.root.matrix).invert()
    for(let i=0;i<4;i++){
      const w=c.wheels[i],left=w.side<0
      let spin=w.spin*(left?1:-1)
      if(w.attached){
        point.set(w.side,c.model.radius+this.extra[i]+.005,-w.arm)
        rotation.setFromEuler(euler.set(0,-w.steer+(left?Math.PI:0),0))
        matrix.compose(point,rotation,one)
      }else{
        const d=c.damage.debris[i]
        point.set(d.x,d.y,d.z)
        localRotation.setFromEuler(euler.set(0,-d.yaw+(left?Math.PI:0),0))
        matrix.compose(point,localRotation,one).premultiply(inv)
        spin=d.spin*(left?1:-1)
      }
      this.wheels.setMatrixAt(i,matrix)
      this.animation.setXYZ(i,Math.cos(spin),Math.sin(spin),w.temperature)
    }
    this.wheels.instanceMatrix.needsUpdate=this.animation.needsUpdate=true
  }
}
