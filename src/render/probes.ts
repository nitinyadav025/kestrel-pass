import * as T from 'three'
import type {Graphics} from './budget'
import type {Climate} from './light'

const view=new T.Vector3(),lightUp=new T.Vector3(0,1,0),right=new T.Vector3(),up=new T.Vector3()
/** Layer 0 is the eye, 1 the reflection proxies, 2 the local shadow casters. */
export class Probes {
  private shadowCam=new T.OrthographicCamera(-30,30,30,-30,1,164)
  private depth:T.WebGLRenderTarget
  private target:T.WebGLCubeRenderTarget
  private previous:T.WebGLCubeRenderTarget
  private camera:T.CubeCamera
  private face=0
  private blend=0
  private frame=0
  private anchor=new T.Vector3(Infinity,0,0)
  private sun=new T.Vector3()
  private cloud=-1
  private force=true
  private cold=true
  constructor(private readonly renderer:T.WebGLRenderer,private readonly scene:T.Scene,private readonly env:Climate,private g:Graphics){
    this.shadowCam.layers.set(2)
    this.depth=this.makeShadow()
    this.target=this.makeCube();this.previous=this.makeCube()
    this.camera=new T.CubeCamera(.22,5200,this.target)
    this.camera.layers.set(1)
    this.camera.coordinateSystem=renderer.coordinateSystem
    this.camera.updateCoordinateSystem()
  }
  private makeCube(){
    return new T.WebGLCubeRenderTarget([32,64,128,256][this.g.tier],{
      type:this.g.hdr?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
    })
  }
  private makeShadow(){
    const n=this.g.shadows?this.g.shadowSize:1
    return new T.WebGLRenderTarget(n,n,{depthTexture:new T.DepthTexture(n,n,T.UnsignedIntType),magFilter:T.NearestFilter,minFilter:T.NearestFilter})
  }
  configure(g:Graphics){
    const old=this.g
    this.g=g
    if(g.shadowSize!==old.shadowSize||g.shadows!==old.shadows){
      this.depth.dispose();this.depth=this.makeShadow();this.force=true
    }
    if(g.tier!==old.tier||g.hdr!==old.hdr){
      this.target.dispose();this.previous.dispose()
      this.previous=this.makeCube();this.target=this.makeCube()
      this.camera.renderTarget=this.target;this.cold=true;this.reset()
    }
  }
  reset(immediate=false){this.force=this.force||immediate||this.cold;this.face=0;this.blend=0}
  private shadows(){
    const u=this.env.uniforms,cam=this.shadowCam,r=this.renderer
    u.uShadow.value=null;u.uTexel.value=0
    if(!this.g.shadows)return
    const span=[12,19,34,48][this.g.tier],step=span*2/this.g.shadowSize
    right.crossVectors(lightUp,u.uSun.value).normalize()
    up.crossVectors(u.uSun.value,right)
    view.copy(u.uPlayer.value)
    const a=right.dot(view),b=up.dot(view)
    view.addScaledVector(right,Math.round(a/step)*step-a)
    view.addScaledVector(up,Math.round(b/step)*step-b)
    cam.left=-span;cam.right=span;cam.top=span;cam.bottom=-span
    cam.position.copy(view).addScaledVector(u.uSun.value,84);cam.lookAt(view)
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    u.uShadowMatrix.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    u.uShadowPass.value=1
    r.setRenderTarget(this.depth)
    r.render(this.scene,cam)
    u.uShadowPass.value=0
    u.uShadow.value=this.depth.depthTexture
    u.uTexel.value=1/this.g.shadowSize
  }
  update(dt:number,slow:boolean){
    const u=this.env.uniforms,t=this.g.tier,r=this.renderer
    this.frame++
    const stable=!this.force&&this.anchor.distanceToSquared(u.uPlayer.value)<.000001&&
      this.sun.distanceToSquared(u.uSun.value)<.000001&&Math.abs(this.cloud-u.uCloud.value)<.002
    if(!stable||this.frame%4===0||!this.g.shadows||!u.uShadow.value){
      this.shadows()
      this.anchor.copy(u.uPlayer.value);this.sun.copy(u.uSun.value);this.cloud=u.uCloud.value
    }
    if(this.blend>0){
      this.blend=Math.min(1,this.blend+dt*15)
      if(this.blend>=1){
        const swap=this.previous;this.previous=this.target;this.target=swap
        this.blend=0;this.face=0
      }
    }
    const interval=(t===0?5:t===1?2:1)*(stable?5:slow?2:1)
    if(!this.blend&&(this.force||this.frame%interval===0)){
      if(!this.face){
        this.camera.position.copy(u.uPlayer.value);this.camera.position.y+=1.32
        this.camera.updateMatrixWorld()
      }
      u.uCapture.value=1
      u.uCubeA.value=u.uCubeB.value=null
      const end=Math.min(6,this.face+(this.force?6:t===3?2:1))
      for(;this.face<end;this.face++){
        this.target.texture.generateMipmaps=this.face===5
        r.setRenderTarget(this.target,this.face)
        r.render(this.scene,this.camera.children[this.face] as T.Camera)
      }
      if(this.face===6){
        this.blend=.001
        if(this.force||this.cold){
          const temp=this.previous;this.previous=this.target;this.target=temp
          this.cold=false;this.blend=0;this.face=0;this.force=false
        }
      }
      u.uCapture.value=0
    }
    u.uCubeA.value=this.cold?null:this.previous.texture
    u.uCubeB.value=this.cold?null:this.blend?this.target.texture:this.previous.texture
    u.uBlend.value=this.blend
    u.uCubeRes.value=this.cold?0:this.previous.width
    r.setRenderTarget(null)
  }
  dispose(){this.previous.dispose();this.target.dispose();this.depth.dispose()}
}
