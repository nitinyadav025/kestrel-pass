import {onQuay} from '../world/roads'
import * as T from 'three'
import {hash,seeded,TAU} from '../math'
import {sampleBuffer,type RoadNetwork} from '../world/roads'
import type {Graphics} from './budget'
import {common,type Climate} from './light'

const shade=`
uniform float uWind;
uniform vec3 uPlayer;
uniform float maxRange;
attribute vec4 clump;
attribute vec4 variety;
varying vec2 st;
varying vec3 tint,world;
varying float kind;
void main(){
  float a=variety.w;
  mat2 basis=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec2 dir=basis*position.xz;
  float d=distance(uPlayer.xz,clump.xz);
  float size=clump.w*(1.-smoothstep(maxRange*.74,maxRange,d));
  world=clump.xyz+vec3(dir.x,position.y,dir.y)*size;
  world.xz+=vec2(.078,.023)*sin(uWind*2.2+dot(world.xz,vec2(.62,.32)))*size*position.y*position.y;
  kind=variety.x;
  st=(uv*.99+.005+vec2(mod(kind,4.),floor(kind*.25)))/vec2(4.,2.);
  tint=vec3(variety.y,variety.z,uv.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const frag=common+`
uniform sampler2D garden;
varying vec2 st;
varying vec3 tint,world;
varying float kind;
void main(){
  vec4 texel=texture2D(garden,st);
  if(texel.a<.391)discard;
  vec3 srgb=texel.rgb/max(texel.a,.45);
  vec3 col=srgb*srgb*.58;
  col*=mix(vec3(.82,.97,.91),vec3(1.12,.91,.73),tint.y);
  col*=irradiance(vec3(0.,1.,0.),shadeAt(world)*.54)*tint.x*(.15+.86*tint.z);
  col+=beam(world)*col*.44;
  gl_FragColor=vec4(air(col,world),1.);
}`
function floraSheet(){
  const r=seeded(373),n=192,w=n*4,h=n*2
  const pixels=new Uint8Array(w*h*4)
  for(let species=0;species<8;species++){
    const ox=species%4*n,oy=Math.floor(species/4)*n
    const palette=[[139,149,61],[147,137,61],[192,158,79],[94,134,51],[119,144,57],[59,107,57],[118,121,47],[76,121,52]][species]
    const line=(x:number,y:number,ex:number,ey:number,width:number,color:number[],gain:number)=>{
      const len=Math.ceil(Math.hypot(ex-x,ey-y))
      for(let i=0;i<len;i++){
        const t=i/len,a=x+(ex-x)*t,b=y+(ey-y)*t,d=.38+width*Math.sin(Math.PI*t)
        for(let v=Math.ceil(b-d);v<=b+d;v++)for(let u=Math.ceil(a-d);u<=a+d;u++){
          if(v<1||u<1||u>=n-1||v>=n-1||(u-a)**2+(v-b)**2>d*d)continue
          const k=((v+oy)*w+u+ox)*4
          pixels[k]=Math.min(255,color[0]*gain);pixels[k+1]=Math.min(255,color[1]*gain);pixels[k+2]=Math.min(255,color[2]*gain);pixels[k+3]=255
        }
      }
    }
    if(species<3){
      for(let i=0;i<82;i++){
        const x=36+r()*120,dx=(r()-.5)*78,ht=33+143*r(),brightness=.53+r()*.69
        const xm=x+.3*dx,ym=ht*.71
        line(x,1,xm,ym,1.35,palette,brightness*.82)
        line(xm,ym,x+dx,ht,1.03,palette,brightness)
        if(species===2&&r()<.39)line(x+dx,ht,x+dx*1.21,ht+17,2.4,[205,178,116],brightness)
      }
    }else{
      for(let j=0;j<13;j++){
        const x=n*.5+(r()-.5)*18,dx=(j/12-.5)*168,gain=.62+r()*.47
        const length=(.55+.45*r())*(1.06-Math.abs(dx)*.0058)*143
        const bend=(t:number)=>length*(Math.sin(t*1.69)-t*t*Math.abs(dx)*.005)
        for(let i=0;i<16;i++){
          const t=i/16,y=bend(t),u=x+dx*t
          line(u,y,u+dx/16,bend(t+.063),.83,palette,gain)
          for(const side of [-1,1]){
            const size=(1-t*.66)*(.48+.52*r())
            if(t<.23)continue
            line(u,y,u+dx*.09+side*size*24,y+size*15,species===4||species===7?6:2.76,palette,gain*(.76+r()*.57))
          }
        }
        if(species===6){
          for(let k=0;k<9;k++)line(x+dx+(r()-.5)*9,bend(1)+k*2,x+dx,bend(1)+k*2+6,2.3,[231,116,143],1.04)
        }
      }
    }
  }
  const tex=new T.DataTexture(pixels,w,h,T.RGBAFormat)
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}
class Patch {
  private clump:T.InstancedBufferAttribute
  private variety:T.InstancedBufferAttribute
  readonly mesh:T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
  private cx=Infinity
  private cz=Infinity
  private temp=sampleBuffer()
  constructor(scene:T.Scene,private ground:RoadNetwork,env:Climate,garden:T.Texture,private step:number,private radius:number,private ring:number){
    const geo=new T.InstancedBufferGeometry(),pos:number[]=[],uv:number[]=[],idx:number[]=[]
    const cap=Math.ceil((2*radius/step+3)**2)
    const count=ring?2:3
    for(let i=0;i<count;i++){
      const x=Math.cos(i*3.14159/count)*.69,z=Math.sin(i*3.14159/count)*.69,k=i*4
      pos.push(-x,0,-z,x,0,z,x,1,z,-x,1,-z)
      uv.push(0,0,1,0,1,1,0,1);idx.push(k,k+1,k+2,k,k+2,k+3)
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx)
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const attr=()=>new T.InstancedBufferAttribute(new Float32Array(cap*4),4).setUsage(T.DynamicDrawUsage)
    this.clump=attr();this.variety=attr()
    geo.setAttribute('clump',this.clump);geo.setAttribute('variety',this.variety)
    const mat=new T.ShaderMaterial({uniforms:{...env.uniforms,garden:{value:garden},maxRange:{value:radius}},
      vertexShader:shade,fragmentShader:frag,side:T.DoubleSide})
    this.mesh=new T.Mesh(geo,mat);this.mesh.frustumCulled=false
    scene.add(this.mesh)
  }
  refresh(x:number,z:number){
    const hop=this.ring===0?2.7:this.ring===1?5.1:11
    if(Math.abs(x-this.cx)<hop&&Math.abs(z-this.cz)<hop)return
    this.cx=x;this.cz=z
    const reach=this.radius
    let k=0
    for(let i=Math.floor((x-reach)/this.step);i<=(x+reach)/this.step;i++)for(let j=Math.floor((z-reach)/this.step);j<=(z+reach)/this.step;j++){
      const t=hash(i,j),a=(i+t)*this.step,b=(j+hash(j-8,i+128))*this.step
      if((x-a)**2+(z-b)**2>reach**2)continue
      const p=this.ground.terrain(a,b,this.temp)
      if(onQuay(a,b)||p.groundOffset<1.09||p.lot||b>100&&p.groundOffset>29&&this.ring===2)continue
      const v=hash(j+366,i+188),seed=hash(j-156,i-94)
      const isFern=this.ring===2||t>.67&&p.groundOffset>1.62
      let species=isFern?3+Math.floor(v*5):Math.floor(v*3)
      if(species===6&&(this.ring===2||seed>.41))species=5
      const size=(this.ring===2?1.083:this.ring===1?.572:.248)*(.57+.73*seed)*(isFern?1.24:1)
      this.clump.setXYZW(k,a,p.y-.084,b,size)
      this.variety.setXYZW(k,species,.63+seed*.43,hash(i*5,j*7),t*TAU)
      k++
    }
    this.mesh.geometry.instanceCount=k
    for(const a of [this.clump,this.variety]){
      a.clearUpdateRanges();if(k)a.addUpdateRange(0,k*4);a.needsUpdate=true
    }
  }
}
export class Flora {
  private patches:Patch[]
  constructor(scene:T.Scene,net:RoadNetwork,climate:Climate){
    const texture=floraSheet()
    this.patches=[new Patch(scene,net,climate,texture,.38,11,0),
      new Patch(scene,net,climate,texture,.86,19,1),new Patch(scene,net,climate,texture,2.62,55,2)]
  }
  update(x:number,z:number,vx:number,vz:number,g:Graphics){
    for(let i=0;i<3;i++){
      const layer=this.patches[i]
      layer.mesh.visible=i===1||i===2&&g.tier>0||g.tier>1
      if(layer.mesh.visible)layer.refresh(x+vx*.099,z+vz*.099)
    }
  }
}
