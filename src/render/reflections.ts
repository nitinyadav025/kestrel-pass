import * as T from 'three'
import type {Game} from '../sim/game'
import type {Graphics} from './budget'
import type {Climate} from './light'

const plane=new T.Plane(),normal=new T.Vector3(),point=new T.Vector3(),rotation=new T.Euler()
const transform=new T.Matrix4(),clear=new T.Color()

/** Only layer 3 (vehicle surfaces) is drawn from the reflected eye. The
 * environment probe supplies the rest of the road reflection. */
export class Reflections{
  private readonly camera=new T.PerspectiveCamera()
  private readonly image=new T.WebGLRenderTarget(1,1,{depthBuffer:true})
  private readonly last=new T.Matrix4()
  private revision=-1
  private age=1
  private active=false
  constructor(private readonly env:Climate){
    this.camera.matrixAutoUpdate=false
    this.camera.matrixWorldAutoUpdate=false
    this.camera.layers.set(3)
  }
  reset(){this.active=false;this.age=1}
  render(renderer:T.WebGLRenderer,scene:T.Scene,eye:T.PerspectiveCamera,game:Game,g:Graphics,studio:boolean){
    const u=this.env.uniforms,c=game.active,p=game.view
    u.uReflection.value=null;u.uReflecting.value=0
    const cockpit=c&&eye.position.distanceToSquared(point.set(p.x,p.y+c.model.eye,p.z))<2.1
    if(!studio&&(g.road==='off'||u.uWet.value<.16||cockpit||
      !game.cars.some(car=>(car.pose.x-p.x)**2+(car.pose.z-p.z)**2<400))){
      this.active=false;return
    }
    const canvas=renderer.domElement
    const ratio=Math.min(.8,(studio?1024:g.road==='full'?820:420)/Math.max(canvas.width,canvas.height))
    const w=Math.max(2,Math.ceil(canvas.width*ratio)),h=Math.max(2,Math.ceil(canvas.height*ratio))
    u.uViewport.value.set(canvas.width,canvas.height)
    // At a standstill the reflection changes only as light and weather drift.
    this.age++
    if(!studio&&this.active&&(!c||c.speed<.05)&&this.revision===game.revision&&this.age<(g.tier>1?9:20)
        &&w===this.image.width&&h===this.image.height&&this.last.equals(eye.matrixWorld)){
      u.uReflection.value=this.image.texture;u.uReflecting.value=1;return
    }
    this.image.setSize(w,h)
    this.last.copy(eye.matrixWorld);this.revision=game.revision;this.age=0;this.active=!studio
    if(studio)plane.setComponents(0,1,0,0)
    else{
      normal.set(0,1,0)
      if(c)normal.applyEuler(rotation.set(c.suspension.grade,-p.yaw,c.suspension.bank,'YXZ'))
      plane.setFromNormalAndCoplanarPoint(normal,point.set(p.x,(c?.suspension.height??p.y)+.014,p.z))
    }
    const {x,y,z}=plane.normal,d=-2*plane.constant
    transform.set(
      1-2*x*x,-2*x*y,-2*x*z,d*x,
      -2*y*x,1-2*y*y,-2*y*z,d*y,
      -2*z*x,-2*z*y,1-2*z*z,d*z,
      0,0,0,1)
    const cam=this.camera
    cam.layers.set(studio||g.road==='full'?3:5)
    cam.matrixWorld.multiplyMatrices(transform,eye.matrixWorld)
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
    cam.projectionMatrix.copy(eye.projectionMatrix);cam.projectionMatrixInverse.copy(eye.projectionMatrixInverse)
    renderer.getClearColor(clear)
    const alpha=renderer.getClearAlpha()
    renderer.setClearColor(0,0);renderer.setRenderTarget(this.image)
    renderer.render(scene,cam)
    renderer.setRenderTarget(null);renderer.setClearColor(clear,alpha)
    u.uReflection.value=this.image.texture;u.uReflecting.value=1
  }
  dispose(){this.image.dispose()}
}
export const floorReflection=`
uniform sampler2D uReflection;
uniform float uReflecting;
uniform vec2 uViewport;
vec4 onFloor(vec2 ripple,float blur){
  vec2 uv=gl_FragCoord.xy/uViewport+ripple;
  vec4 result=texture2D(uReflection,uv)*.36;
  result+=texture2D(uReflection,uv+vec2(.34,.88)*blur)*.16;
  result+=texture2D(uReflection,uv+vec2(-.26,.37)*blur)*.16;
  result+=texture2D(uReflection,uv-vec2(.34,.88)*blur)*.16;
  result+=texture2D(uReflection,uv-vec2(-.26,.37)*blur)*.16;
  return result;
}`
