import * as T from 'three'
import type {Graphics} from './budget'
import {common,type Climate} from './light'
import type {Game} from '../sim/game'
import {Reflections} from './reflections'

const fullscreen=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const unproject=`
varying vec2 vUv;
uniform sampler2D tDepth;
uniform mat4 invVP;
uniform vec3 eye;
vec3 unprojectPoint(vec2 uv){
  vec4 pos=invVP*vec4(uv*2.-1.,texture2D(tDepth,uv).r*2.-1.,1.);
  return pos.xyz/pos.w;
}
`
const airPass=common+unproject+`
uniform int steps;
void main(){
  vec3 ray=unprojectPoint(vUv)-eye;
  float len=min(length(ray),86.);
  vec3 dir=normalize(ray);
  vec3 scatter=vec3(0.);
  float jitter=noiseL(gl_FragCoord.xy);
  float forward=.25+2.8*pow(sat(dot(dir,uSun)),9.);
  for(int i=0;i<16;i++){
    if(i>=steps)break;
    vec3 p=eye+dir*(float(i)+jitter)*len/float(steps);
    float density=exp(-max(0.,p.y-uPlayer.y)*.087);
    scatter+=density*(uSolar*shadeAt(p)*forward+beam(p)*7.);
  }
  gl_FragColor=vec4(scatter*uFog*len*.095/float(steps),1.);
}`

const finish=common+unproject+`
uniform sampler2D tFrame,tAir;
uniform vec2 px;
uniform vec4 guard;
uniform vec3 lights[2];
uniform float motion,aspect,glow,exposure;
uniform bool edge,shafts;
float luma(vec3 c){return dot(c,vec3(.245,.685,.07));}
vec3 resolveEdge(vec2 uv,vec3 center){
  vec3 a=texture2D(tFrame,uv+vec2(px.x,0.)).rgb;
  vec3 b=texture2D(tFrame,uv-vec2(px.x,0.)).rgb;
  vec3 c=texture2D(tFrame,uv+vec2(0.,px.y)).rgb;
  vec3 d=texture2D(tFrame,uv-vec2(0.,px.y)).rgb;
  float l=luma(center),x=luma(a),y=luma(b),z=luma(c),w=luma(d);
  vec2 grad=abs(vec2(x-y,z-w));
  float hi=max(max(x,y),max(z,w)),lo=min(min(x,y),min(z,w));
  float contrast=max(hi,l)-min(lo,l);
  float k=smoothstep(.022,.19,contrast/max(.16,hi))*smoothstep(.009,.15,contrast);
  vec3 blurred=mix((c+d)*.5,(a+b)*.5,grad.x/(grad.x+grad.y+.001));
  return mix(center,blurred,.325*k);
}
float visibility(vec3 p){
  if(p.z<0.||p.z>1.||any(greaterThan(abs(p.xy-.5),vec2(.5))))return 0.;
  return smoothstep(-.00042,.0002,texture2D(tDepth,p.xy).r-p.z+.00039);
}
vec3 aces(vec3 a){
  vec3 x=max(vec3(0.),a);
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
void main(){
  vec2 uv=vUv;
  vec3 color=texture2D(tFrame,uv).rgb;
  if(edge)color=resolveEdge(uv,color);
  vec2 r=uv-vec2(.5,.514);
  if(motion>.001){
    vec2 off=max(max(guard.xy-uv,uv-guard.zw),vec2(0.));
    float mask=smoothstep(.001,.052,length(off));
    vec2 vel=r*motion*mask*dot(r,r);
    vec3 smear=vec3(0.);
    for(int i=1;i<=5;i++)smear+=texture2D(tFrame,uv-vel*(float(i)*.2)).rgb;
    color=mix(color,smear*.2,mask*.82);
  }
  if(shafts)color+=texture2D(tAir,vUv).rgb;
  if(glow>0.){
    for(int i=0;i<2;i++){
      vec3 light=lights[i];
      vec2 diff=(uv-light.xy)*vec2(aspect,1.);
      float d=length(diff);
      float strength=visibility(light)*glow;
      color+=vec3(1.22,1.13,.89)*strength*(exp(-d*44.)*.71+exp(-d*136.)+.125*exp(-abs(diff.y)*344.-abs(diff.x)*14.));
    }
  }
  float vignette=1.-.33*smoothstep(.08,.58,dot(r,r));
  color*=vignette*exposure;
  color=mix(vec3(luma(color)),color,1.07);
  color=aces(color);
  color=pow(color,vec3(.454545));
  color=mix(color,color*color*(3.-2.*color),.087);
  color+=vec3(.006,.01,.014)*(1.-color);
  color+=(noiseL(gl_FragCoord.xy)-.5)/285.;
  gl_FragColor=vec4(color,1.);
}`

const projected=new T.Vector3()
const virtualCamera=new T.OrthographicCamera(-1,1,1,-1,0,1)

export class Film {
  private readonly reflections:Reflections
  private target:T.WebGLRenderTarget
  private air:T.WebGLRenderTarget
  private quad:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
  private fog:T.ShaderMaterial
  private grade:T.ShaderMaterial
  private uniforms
  private width=0
  private height=0
  private cap=0
  private baked=''
  constructor(private renderer:T.WebGLRenderer,climate:Climate,private g:Graphics,msaa:number){
    this.reflections=new Reflections(climate)
    this.target=new T.WebGLRenderTarget()
    this.air=new T.WebGLRenderTarget()
    this.cap=Math.min(msaa,4)
    const u=this.uniforms={...climate.uniforms,tFrame:{value:this.target.texture},tDepth:{value:null as T.Texture|null},
      tAir:{value:null as T.Texture|null},px:{value:new T.Vector2()},aspect:{value:1},
      invVP:{value:new T.Matrix4()},eye:{value:new T.Vector3()},motion:{value:0},steps:{value:0},
      glow:{value:0},guard:{value:new T.Vector4()},exposure:{value:1.04},
      edge:{value:true},shafts:{value:false},lights:{value:[new T.Vector3(),new T.Vector3()]}}
    const shader=(fragmentShader:string)=>new T.ShaderMaterial({uniforms:u,vertexShader:fullscreen,fragmentShader,depthTest:false,depthWrite:false})
    this.grade=shader(finish);this.fog=shader(airPass)
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.grade);this.quad.frustumCulled=false
  }
  resize(width:number,height:number,g:Graphics){
    this.g=g
    const key=[g.hdr,g.aa,g.haze].join()
    if(width===this.width&&height===this.height&&this.baked===key)return
    this.width=width;this.height=height;this.baked=key
    this.renderer.setSize(width,height,false)
    this.target.dispose();this.air.dispose()
    const type=g.hdr?T.HalfFloatType:T.UnsignedByteType
    this.target=new T.WebGLRenderTarget(width,height,{type,depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType),
      samples:g.aa==='msaa'&&g.hdr?this.cap:0})
    const n=g.haze==='detailed'?5:7,show=g.haze!=='light'
    this.air=new T.WebGLRenderTarget(show?Math.ceil(width/n):1,show?Math.ceil(height/n):1,{type,depthBuffer:false})
    const u=this.uniforms
    u.tFrame.value=this.target.texture;u.tDepth.value=this.target.depthTexture
    u.tAir.value=this.air.texture
    u.px.value.set(1/width,1/height);u.aspect.value=width/height
    u.edge.value=g.aa!=='off';u.shafts.value=show;u.steps.value=n===5?16:11
  }
  render(scene:T.Scene,camera:T.PerspectiveCamera,game:Game,mode:number){
    const g=this.g,u=this.uniforms,r=this.renderer
    const car=mode<0?null:game.active,p=game.view
    this.reflections.render(r,scene,camera,game,g,mode<0)
    r.setRenderTarget(this.target);r.render(scene,camera)
    u.shafts.value=mode>=0&&g.haze!=='light'
    u.eye.value.copy(camera.position)
    u.invVP.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    u.glow.value=0
    u.motion.value=car&&g.blur?Math.min(.31,Math.max(0,car.speed-17)*.004+car.boost*.078):0
    const guard=u.guard.value
    guard.set(2,2,-2,-2)
    if(car){
      const m=car.model,sin=Math.sin(p.yaw),cos=Math.cos(p.yaw)
      if(mode===0||mode===3||mode===4){
        for(let i=0;i<8;i++){
          const x=(i&1?1:-1)*m.width*.53,z=(i&2?1:-1)*m.length*.5
          projected.set(p.x+cos*x-sin*z,p.y+(i&4?m.height:0),p.z+sin*x+cos*z).project(camera)
          const a=.5+.5*projected.x,b=.5+.5*projected.y
          guard.x=Math.min(a,guard.x);guard.y=Math.min(b,guard.y)
          guard.z=Math.max(a,guard.z);guard.w=Math.max(b,guard.w)
        }
        if(game.lights&&g.glow!=='off'&&(camera.position.x-p.x)*sin-(camera.position.z-p.z)*cos>m.length*.41){
          u.glow.value=g.glow==='strong'?1:.48
          for(let i=0;i<2;i++){
            const x=(i?1:-1)*m.width*.37,z=-m.length*.51
            u.lights.value[i].set(p.x+cos*x-sin*z,p.y+.48*m.height-p.pitch*z,p.z+sin*x+cos*z).project(camera).multiplyScalar(.5).addScalar(.5)
          }
        }
      }else if(mode===1||mode===2)guard.set(-1,-1,2,mode===1?.31:.21)
    }
    if(u.shafts.value){
      this.quad.material=this.fog;r.setRenderTarget(this.air);r.render(this.quad,virtualCamera)
    }
    this.quad.material=this.grade;r.setRenderTarget(null);r.render(this.quad,virtualCamera)
  }
  dispose(){
    this.reflections.dispose();this.target.dispose();this.air.dispose();this.grade.dispose();this.fog.dispose();this.quad.geometry.dispose()
  }
}
