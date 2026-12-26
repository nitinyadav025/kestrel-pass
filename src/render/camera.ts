import * as T from 'three'
import {clamp,damp,mix,wrap} from '../math'
import {sampleBuffer} from '../world/roads'
import type {Game} from '../sim/game'
import type {Graphics} from './budget'

export const cameras=['Chase','Cockpit','Hood','Wide chase','Rear view']
const end=new T.Vector3(),start=new T.Vector3(),look=new T.Vector3()
const matrix=new T.Matrix4(),rotation=new T.Euler()
export class CameraRig {
  readonly camera=new T.PerspectiveCamera(62,1,.047,5200)
  inspection=-1
  previewLights=false
  private azimuth=-.63
  private elevation=.127
  private zoom=1
  selected=0
  rear=false
  private yaw=0
  private pitch=-.066
  private hold=0
  private serial=-1
  private follow=0
  private boom=0
  private fov=0
  private sample=sampleBuffer()
  constructor(private readonly game:Game){}
  pickCar(u:number,v:number){
    const ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2(u*2-1,1-2*v),this.camera)
    let distance=17,chosen=-1
    for(const c of this.game.cars){
      const p=c.pose,m=c.model
      matrix.makeRotationY(p.yaw)
      const local=ray.ray.clone()
      local.origin.sub(start.set(p.x,p.y,p.z))
      local.applyMatrix4(matrix)
      const bounds=new T.Box3(start.set(-m.width/2,0,-m.length/2),end.set(m.width/2,m.height,m.length/2))
      if(local.intersectBox(bounds,look)&&look.distanceTo(local.origin)<distance){
        chosen=m.id;distance=look.distanceTo(local.origin)
      }
    }
    return chosen
  }
  inspect(id:number){
    if(id<0)this.previewLights=false
    this.inspection=id;this.azimuth=-.63;this.elevation=.127;this.zoom=1
    this.fov=0
  }
  rotateModel(dx:number,dy:number,scale=1){
    this.azimuth+=dx*.006
    this.elevation=clamp(this.elevation+dy*.004,-.062,1.46)
    this.zoom=clamp(this.zoom*scale,.63,1.7)
  }
  private showcase(){
    const car=this.game.cars[this.inspection]
    const cam=this.camera,m=car.model,dir=this.azimuth
    const distance=m.length*1.344*this.zoom/Math.min(1,cam.aspect/1.46)
    const arm=distance*Math.cos(this.elevation)
    const y=m.height*.5
    cam.position.set(-Math.sin(dir)*arm,Math.max(.18,y+Math.sin(this.elevation)*distance),-Math.cos(dir)*arm)
    cam.lookAt(0,y,0)
    cam.fov=35;cam.updateProjectionMatrix();cam.updateMatrixWorld()
  }
  get mode(){return this.rear&&this.game.active?4:this.selected}
  cycle(){
    if(!this.game.active){this.yaw=0;this.pitch=-.066;return 'Look centered'}
    this.select((this.selected+1)%4)
    return cameras[this.selected]
  }
  select(mode:number){
    this.selected=mode;this.yaw=this.pitch=this.hold=this.boom=this.fov=0
    this.rear=false
  }
  orbit(dx:number,dy:number){
    this.hold=1.15
    if(!this.game.active)this.game.player.yaw+=dx*.0048
    else if(this.mode===1||this.mode===2)this.yaw=clamp(this.yaw+dx*.0048,-1.32,1.32)
    else this.yaw=wrap(this.yaw-dx*.0052)
    const chase=this.game.active&&(this.mode===0||this.mode===3)
    this.pitch=clamp(this.pitch+dy*(chase?.004:-.004),chase?-.19:-1.16,chase?1.07:1.04)
  }
  resize(width:number,height:number){
    this.camera.aspect=width/Math.max(1,height)
    const angle=(62+clamp(1.32-this.camera.aspect,0,.86)*35)*Math.PI/360
    this.game.frameParking(clamp(2.53+5.75/(this.camera.aspect*Math.tan(angle)),8.2,14.88))
    this.fov=0
    this.camera.updateProjectionMatrix()
  }
  private clear(){
    const {roads,solids}=this.game
    let t=solids.sweep(start.x,start.y,start.z,end.x,end.y,end.z,.176)
    for(let j=1;j<=12;j++){
      const u=j/12
      if(u>=t)break
      const ground=roads.terrain(mix(start.x,end.x,u),mix(start.z,end.z,u),this.sample).y
      if(mix(start.y,end.y,u)<ground+.19){t=(j-1)/12;break}
    }
    return t
  }
  update(dt:number,g:Graphics){
    this.camera.layers.set(this.inspection>=0?4:0)
    if(this.inspection>=0){this.showcase();return}
    const game=this.game,car=game.active,p=game.view,cam=this.camera,time=game.time
    let fov=62
    if(this.serial!==game.revision){
      this.serial=game.revision
      this.yaw=this.hold=this.boom=this.fov=0;this.pitch=car?0:-.066;this.follow=p.yaw
      this.rear=false
    }
    const portrait=clamp(1.32-cam.aspect,0,.86)
    if(!car){
      const bob=Math.sin(game.distanceWalked*4.38)*.032*game.walkAmount
      cam.position.set(p.x,p.y+1.535+bob,p.z)
      cam.rotation.set(this.pitch,-p.yaw,Math.cos(game.distanceWalked*2.19)*.006*game.walkAmount,'YXZ')
      fov=62+portrait*35
    }else{
      this.hold-=dt
      const mode=this.mode,m=car.model
      const speed=car.speed
      if(this.hold<=0&&speed>1.1){
        this.yaw=damp(this.yaw,0,3.6,dt)
        this.pitch=damp(this.pitch,0,3.6,dt)
      }
      const bumps=car.wheels[0].sample.surface!=='asphalt'?2.93:1
      const shake=(clamp(speed*.000161,0,.0083)*bumps+car.damage.jolt*.081)*g.shake
      const sway=shake*(.62*Math.sin(time*32)+.37*Math.cos(time*49))
      const boost=car.boost,fast=clamp(speed/67)
      if(mode===1||mode===2){
        const cockpit=mode===1
        matrix.makeRotationFromEuler(rotation.set(p.pitch,-p.yaw,p.roll,'YXZ'))
        cam.position.set(cockpit?m.seat:0,(cockpit?m.eye:m.eye-.089)+sway*.86,cockpit?.151:-1.162)
        cam.position.applyMatrix4(matrix);cam.position.x+=p.x;cam.position.y+=p.y;cam.position.z+=p.z
        cam.rotation.set(p.pitch+this.pitch-(cockpit?.092:.042)+sway*.32,-p.yaw-this.yaw,p.roll*.873,'YXZ')
        fov=(cockpit?71:64)+fast*4.8+boost*7+portrait*17
      }else{
        const far=mode===3,back=mode===4
        const drift=Math.atan2(car.lateral,Math.abs(car.forward)+2)
        this.follow+=wrap(p.yaw+clamp(drift,-.82,.82)*.52-this.follow)*(1-Math.exp(-10.6*dt))
        const dir=back?p.yaw+Math.PI:this.follow+this.yaw
        const boom=(far?8.84:5.54)+(m.id===2?.87:0)+fast*.65+portrait*1.92
        const slope=car.suspension.grade*(back?-1:1)
        const a=this.pitch+(far?.291:.237)-slope
        start.set(p.x,p.y+m.height*.705,p.z)
        end.set(-Math.sin(dir)*Math.cos(a),Math.sin(a),Math.cos(dir)*Math.cos(a)).multiplyScalar(boom).add(start)
        let free=this.clear()
        // When a distant post or sign clips the very end of the boom, pull
        // the eye in front of it. Reserve the raised view for tight corners.
        if(free<.69){
          const oldY=end.y
          end.y+=1.8
          const raised=this.clear()
          if(raised>free+.18) free=raised
          else end.y=oldY
        }
        const next=Math.max(.16,free)
        this.boom=this.boom===0||next<this.boom?next:damp(this.boom,next,6.3,dt)
        cam.position.lerpVectors(start,end,this.boom)
        cam.position.y+=sway
        const lead=far?3.76:2.44
        look.set(Math.sin(dir)*lead,slope*lead+.018+fast*.12,-Math.cos(dir)*lead).add(start)
        cam.lookAt(look);cam.rotateZ(p.roll*.188+sway*.26)
        fov=(far?58:60)+fast*8+boost*9.5+portrait*22
      }
    }
    this.fov=this.fov?damp(this.fov,fov,8.27,dt):fov
    if(Math.abs(cam.fov-this.fov)>.008){cam.fov=this.fov;cam.updateProjectionMatrix()}
    cam.updateMatrixWorld()
  }
}
