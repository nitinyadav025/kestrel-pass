import * as T from 'three'
import {seeded,TAU} from '../math'
import {cellSize,groveKey,type Tree,type Woodland} from '../world/trees'
import {Batch,type Vec} from './geometry'
import {common,type Climate} from './light'
import {crowns} from './crowns'
import type {Graphics} from './budget'

const vertex=`
attribute vec4 origin,traits,pigment;
uniform float uWind,uShadowPass,uCapture;
uniform vec3 bands;
uniform vec3 uPlayer;
varying vec2 xy;
varying vec3 world;
varying vec4 detail;
varying vec3 surface;
varying vec2 randoms;
varying vec3 blend;
void main(){
  float species=traits.x,h=origin.w;
  vec3 p=position;
  float a=traits.z;
  vec2 right=vec2(cos(a),sin(a));
  float size=traits.y;
  float part=pigment.w;
  float dist=length(origin.xz-uPlayer.xz);
  blend=1.-smoothstep(bands*vec3(.56,.65,.815),bands,vec3(dist));
  if(uCapture>.5)blend=vec3(0.,0.,1.);
  if(part>.26&&part<.5)p.x*=blend.y;
  if(part>1.5)p.xz*=.13+.87*blend.x;
  if(part==1.)p.xz*=blend.y;
  float amplitude=smoothstep(.19,.94,p.y);
  float wind=.215*sin(dot(origin.xz,vec2(.121,-.034))+uWind*.84)+.096*cos(uWind*1.431+origin.z*.037);
  if(part<.5){
    if(part<.1){
      vec2 dir=normalize(cameraPosition.xz-origin.xz+vec2(.001));
      right=vec2(dir.y,-dir.x);
    }else if(part>.25) right=vec2(-right.y,right.x);
    world=origin.xyz+vec3(right.x*p.x*size,p.y*h,right.y*p.x*size);
    surface=vec3(right.x*p.x,uv.y,right.y*p.x);
  }else{
    mat2 basis=mat2(right,vec2(-right.y,right.x));
    p.xz=basis*p.xz*size;
    world=origin.xyz+vec3(p.x,p.y*h,p.z);
    surface=vec3(p.x/size,p.y,p.z/size);
    if(part>1.5)species=8.+(species>=5.?(species==6.?3.:2.):mod(species,2.));
  }
  if(part>1.5 && traits.x>4.5){
    world.y+=origin.w*.176;
    world.xz=mix(origin.xz,world.xz,.67);
  }
  world.xz+=vec2(1.,.33)*amplitude*wind*(part==1.?.86:1.);
  xy=(uv*vec2(.993,.996)+vec2(.0035,.002)+vec2(mod(species,4.),floor(species*.25)))/vec2(4.,3.);
  detail=vec4(part,traits.w,p.y,species);
  randoms=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const fragment=common+`
uniform sampler2D crown;
varying vec2 xy;
varying vec3 world;
varying vec4 detail;
varying vec3 surface;
varying vec2 randoms;
varying vec3 blend;
void main(){
  float part=detail.x;
  float distanceToTree=length(world-cameraPosition);
  // Interpolated finish IDs are not guaranteed to be exact at an interior
  // fragment. A tolerance keeps the twig atlas off the solid bark.
  bool wood=abs(part-1.)<.1;
  vec3 base;float occlusion;
  if(wood){
    vec2 q=randoms*vec2(46.,116.);
    float block=rnd(q*vec2(.41,.22));
    float ridges=rnd(q*vec2(1.26,.39)+vec2(1.8*block,0.));
    float fissure=smoothstep(.31,.67,.58*ridges+.42*block);
    float grain=.29*rnd(q*2.63)+.71*fissure;
    base=mix(vec3(.021,.014,.011),vec3(.161,.098,.062),grain);
    float moss=(1.-smoothstep(.022,.216,detail.z))*smoothstep(.21,.81,rnd(q*.127));
    base=mix(base,vec3(.043,.059,.022)*(.61+grain*.77),moss);
    occlusion=(.43+.52*smoothstep(.004,.085,detail.z))*(1.-.355*smoothstep(.23,.83,detail.z));
  }else{
    vec4 leaf=texture2D(crown,xy);
    float cut=mix(.42,.207,smoothstep(49.,240.,distanceToTree));
    if(part>1.5)cut+=(1.-blend.x)*.58;
    if(part>.25&&part<.5)cut+=(1.-blend.y)*.58;
    // The trunk already fills this silhouette on the two nearer stands.
    if(part<.5&&abs(randoms.x-.5)<.024*blend.y&&randoms.y<.18)discard;
    if(leaf.a<cut)discard;
    vec3 srgb=leaf.rgb/max(.62,leaf.a);
    base=srgb*srgb*.64;
    float l=dot(base,vec3(.23,.64,.13));
    base=mix(vec3(l),base,.83);
    bool broadleaf=(detail.w>=4.8&&detail.w<7.8)||detail.w>=9.8;
    if(broadleaf)base*=vec3(.71,.66,.61);
    else base*=vec3(.81,.95,.91);
    occlusion=.56+.49*detail.z;
    if(part>1.5)occlusion*=.71+randoms.y*.49;
  }
  if(uShadowPass>.5){gl_FragColor=vec4(1.);return;}
  vec3 n=normalize(vec3(surface.x*2.,wood?.002:.16+surface.y*.38,surface.z*2.));
  float shade=uCapture>.5?1.:shadeAt(world);
  float wrap=sat(dot(n,uSun)*.67+.37);
  float bounce=pow(sat(dot(normalize(world-cameraPosition),uSun)),5.);
  vec3 ambient=vec3(.391,.511,.592)*uAmbient;
  vec3 light=ambient+uSolar*(.044+(wrap+.307*bounce)*(.159+.86*shade));
  vec3 color=base*light*detail.y*occlusion;
  color+=beam(world)*base*.52;
  color=mix(horizon(normalize(world-cameraPosition)),color,blend.z);
  gl_FragColor=vec4(air(color,world),1.);
}`
function treeModel(layer:number){
  const batch=new Batch(),random=seeded(125)
  const trunk=layer===2||layer===1
  if(trunk){
    batch.rod([0,0,0],[0,.88,0],.038,'#fff',1,layer===2?11:6,.008)
    if(layer===2){
      // Flared root collar. Width is in crown radii, height in trunk lengths.
      batch.grid(18,5,(u,v)=>{
        const a=u*TAU,r=.035+.033*(1-v)**2*(.79+.28*Math.cos(a*6)+.23*Math.cos(a*4))
        return [Math.cos(a)*r,.069*v,Math.sin(a)*r]
      },'#fff',1)
    }
    if(layer===2)for(let i=0;i<10;i++){
      const a=2.39996*i
      batch.rod([0,.092+.014*i,0],[Math.cos(a)*.066,.127+.014*i,Math.sin(a)*.066],.007,'#fff',1,4,.001)
    }
  }
  batch.grid(1,layer>0?4:1,(u,v)=>[u-.5,v,0],'#fff',0)
  if(layer>0)batch.grid(1,3,(u,v)=>[u-.5,v,0],'#fff',.4)
  if(layer===2){
    for(let i=0;i<39;i++){
      const a=i*2.39996,t=i/39,h=.196+t*.736
      const length=(.289+random()*.199)*(1-.7*t),span=.163*(1-.58*t),lean=(random()-.5)*1.4
      const branch=(u:number,v:number):Vec=>{
        const w=(u-.5)*span*1.49,x=length*v
        return [Math.cos(a)*x-Math.sin(a)*w,h+v*(t*.053-.043)-.026*Math.sin(v*Math.PI)+w*.4*lean,Math.sin(a)*x+Math.cos(a)*w]
      }
      batch.grid(1,2,branch,'#fff',2)
    }
  }
  return batch.geometry()
}
class Stand {
  private origins:T.InstancedBufferAttribute
  private traits:T.InstancedBufferAttribute
  readonly mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  private n=0
  constructor(scene:T.Scene,material:T.ShaderMaterial,lod:number,private readonly capacity:number){
    const g=new T.InstancedBufferGeometry()
    const base=treeModel(lod)
    for(const name of ['position','uv','pigment'])g.setAttribute(name,base.getAttribute(name))
    g.index=base.index
    const attr=()=>new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
    this.origins=attr();this.traits=attr()
    g.setAttribute('origin',this.origins);g.setAttribute('traits',this.traits)
    g.instanceCount=0
    this.mesh=new T.Mesh(g,material);this.mesh.frustumCulled=false
    if(lod===-1)this.mesh.layers.set(1)
    this.mesh.renderOrder=lod===2?1:lod===1?2:3
    scene.add(this.mesh)
  }
  add(t:Tree){
    if(this.n>=this.capacity)return
    this.origins.setXYZW(this.n,t.x,t.y,t.z,t.height)
    this.traits.setXYZW(this.n,t.species,t.width,t.angle,t.light)
    this.n++
  }
  commit(){
    this.mesh.geometry.instanceCount=this.n
    for(const attr of [this.origins,this.traits]){
      attr.clearUpdateRanges();if(this.n)attr.addUpdateRange(0,this.n*4);attr.needsUpdate=true
    }
    this.n=0
  }
}
export class Forest {
  readonly canopy:T.DataTexture
  private full:Stand
  private stand:Stand
  private ridge:Stand
  private proxy:Stand
  private x=Infinity
  private z=Infinity
  private radius=0
  private bands=new T.Vector3()
  private forward=new T.Vector3()
  private lastView=new T.Vector3()
  private angle=0
  constructor(scene:T.Scene,climate:Climate,readonly woodland:Woodland){
    this.canopy=new T.DataTexture(woodland.shade,1536,1536,T.RedFormat)
    this.canopy.minFilter=T.LinearMipmapLinearFilter;this.canopy.magFilter=T.LinearFilter
    this.canopy.generateMipmaps=true;this.canopy.needsUpdate=true
    const shader=new T.ShaderMaterial({uniforms:{...climate.uniforms,bands:{value:this.bands},crown:{value:crowns()}},side:T.DoubleSide,vertexShader:vertex,fragmentShader:fragment})
    this.full=new Stand(scene,shader,2,420)
    this.stand=new Stand(scene,shader,1,2300)
    this.ridge=new Stand(scene,shader,0,24400)
    this.proxy=new Stand(scene,shader,-1,3600)
  }
  update(x:number,z:number,vx:number,vz:number,g:Graphics,governor:number,eye:T.PerspectiveCamera){
    const range=g.forest==='far'?1:g.forest==='medium'?.75:g.tier===0?.47:.58
    this.full.mesh.layers[governor<2?'enable':'disable'](2)
    x+=Math.max(-3,Math.min(3,vx*.086));z+=Math.max(-3,Math.min(3,vz*.086))
    // Only cull the main view. Cubemap faces and nearby shadow casters
    // need a complete ring, including trees behind the camera.
    eye.getWorldDirection(this.forward)
    const angle=Math.atan(Math.tan(eye.fov*Math.PI/360)*eye.aspect)
    if((x-this.x)**2+(z-this.z)**2<42&&range===this.radius&&
      this.forward.dot(this.lastView)>.976&&angle<this.angle+.04)return
    this.lastView.copy(this.forward);this.angle=angle
    const cutoff=Math.abs(this.forward.y)>.38||angle>1.15?-1:Math.cos(angle+.39)
    this.x=x;this.z=z;this.radius=range
    const far=740*range,full=47*range,mid=155*range
    this.bands.set(full,mid,far-12)
    for(let i=Math.floor((x-far)/cellSize);i<=Math.floor((x+far)/cellSize);i++){
      for(let j=Math.floor((z-far)/cellSize);j<=Math.floor((z+far)/cellSize);j++){
        const list=this.woodland.cells.get(groveKey(i,j))
        if(!list)continue
        for(const tree of list){
          const d2=(x-tree.x)**2+(z-tree.z)**2
          if(d2>far*far)continue
          const d=Math.sqrt(d2)
          if(d<Math.min(228,far))this.proxy.add(tree)
          if(d<full+12)this.full.add(tree)
          else if((tree.x-x)*this.forward.x+(tree.z-z)*this.forward.z<d*cutoff-29)continue
          else if(d<mid+12)this.stand.add(tree)
          else if(d<far)this.ridge.add(tree)
        }
      }
    }
    this.full.commit();this.stand.commit();this.ridge.commit();this.proxy.commit()
  }
}
