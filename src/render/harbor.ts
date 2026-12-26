import * as T from 'three'
import {Batch,type Vec} from './geometry'
import {board,wood,brick,concrete,steel,lamp,windowPane,reflector} from './furnish'
import {common,type Climate} from './light'
import type {Solids} from '../world/solids'

// Each block is culled independently by the camera and the shadow pass.
export function harbor(scene:T.Scene,env:Climate,mat:T.ShaderMaterial,solids:Solids){
  const iron='#293135',cream='#e6deca',stone='#928f84',glass='#263944'
  const finish=(batch:Batch,shadow=true)=>{
    const mesh=new T.Mesh(batch.geometry(),mat)
    mesh.layers.enable(1)
    if(shadow)mesh.layers.enable(2)
    scene.add(mesh)
  }
  const walls=['#9e5841','#cabc9f','#794838','#536466','#93674f','#aeafa4']
  const shades=['#204d44','#a63324','#2f4552','#d1ab65']
  for(let block=0;block<5;block++){
    const b=new Batch(),mid=(block-2)*60
    for(let i=0;i<3;i++){
      const x=mid+(i-1)*17.6,kind=(block*3+i)%4
      const floors=1+(block*5+i*7)%4,h=4.7+floors*3.32,z=349.3
      const hue=walls[(i+block*3)%walls.length]
      b.block([x,h*.5-.16,z-8],[17.55,h+.32,16],hue,brick)
      solids.box(x,z-8,17.55,16,0,-.4,h+.5)
      for(const top of [4.31,h-.29,h+.22])b.block([x,top,z-8],[17.7,.26,16.63],cream,concrete)
      b.block([x+3,h+1,z-6],[5.2,1.86,4.3],stone,steel)
      b.block([x-5,h+.84,z-4],[.81,2.19,.86],hue,brick)
      for(let j=0;j<6;j++){
        const u=x+(j-2.5)*2.81
        b.block([u,1.92,z+.09],[2.73,3.42,.19],glass,windowPane)
        b.block([u,3.04,z+.2],[2.78,.08,.08],iron,steel)
        b.block([u+1.38,2,z+.17],[.14,4,.24],iron,steel)
        b.block([u,.36,z+.23],[2.81,.4,.28],stone,concrete)
        for(let k=0;k<floors;k++){
          const y=6.23+k*3.32
          b.block([u,y,z+.03],[1.76,2.49,.18],iron,steel)
          b.block([u,y,z+.14],[1.54,2.23,.05],(k*7+j+block)%11===0?'#986637':glass,windowPane)
          b.block([u,y+.49,z+.21],[1.68,.09,.085],cream,wood)
          b.block([u,y-1.26,z+.19],[2.02,.17,.43],cream,concrete)
        }
      }
      for(const s of [-1,1]){
        b.block([x+s*8.54,2.13,z+.25],[.48,4.3,.71],stone,concrete)
        for(let k=0;k<4;k++){
          b.block([x+s*8.79,h*.53,z-2-3.93*k],[.08,h*.57,1.86],glass,windowPane)
        }
      }
      b.block([x,3.69,z+.88],[16.47,.13,1.97],shades[kind],wood,[.23,0,0])
      b.block([x,3.32,z+1.81],[16.49,.31,.089],shades[kind],wood)
      board(b,[x,4.62,z+.49],3.68,1.46,16+kind)
      // A central glazed doorway with pull bars under the shop canopy.
      b.block([x,1.47,z+.31],[2.71,2.95,.14],iron,steel)
      for(const s of [-1,1]){
        b.block([x+s*.647,1.51,z+.4],[1.19,2.68,.062],glass,windowPane)
        b.block([x+s*.174,1.46,z+.46],[.041,.76,.089],cream,steel)
        b.block([x+s*5,3.3,z+.76],[2.36,.047,.12],'#ffdfab',lamp)
      }
    }
    // Slab seams, curbs and cast iron lamp standards.
    for(const s of [-1,1]){
      const z=360+s*6.12
      for(let j=0;j<20;j++){
        const x=mid-28.5+j*3,w=s<0?5:8.93
        b.block([x,-.052,z+s*w*.5],[2.984,.32,w],j%3===0?'#a29f94':'#97948c',concrete)
        b.block([x,.076,z],[2.97,.155,.24],cream,concrete)
      }
      for(const dx of [-21,8]){
        const x=mid+dx
        b.rod([x,.09,z+s],[x,7.16,z+s],.108,iron,steel,8,.054)
        b.rod([x,.1,z+s],[x,.68,z+s],.18,iron,steel)
        b.beam([x,7.12,z+s],[x,7.67,z-s*1.36],.082,.084,iron,steel)
        b.block([x,7.65,z-s*1.72],[.41,.12,1.13],iron,steel)
        b.block([x,7.57,z-s*1.72],[.33,.052,1.04],'#ffe2b3',lamp)
        solids.circle(x,z+s,.18,0,7.65)
      }
    }
    for(const dx of [-12,16]){
      const x=mid+dx
      for(const s of [-1,1]){
        b.block([x+s*.86,.36,371],[.074,.61,.57],iron,steel)
        b.block([x+s*.86,.78,371.27],[.074,.93,.074],iron,steel)
      }
      for(let j=0;j<4;j++){
        b.block([x,.64,370.75+j*.145],[2.2,.063,.132],'#965530',wood)
        b.block([x,.783+j*.133,371.31],[2.2,.116,.055],'#965530',wood)
      }
      solids.box(x,371,2.22,.7,0,0,1.28)
      b.block([x+2.3,.51,371],[1.39,.84,1.4],stone,concrete)
      b.oval([x+2.3,1.01,371],[.77,.55,.73],'#476134',0,[0,0,0],9)
      solids.box(x+2.3,371,1.4,1.4,0,0,1)
      const u=x-1.5
      b.block([u,5.54,352],[.69,2.2,.06],shades[block%4],wood)
      b.block([u,5.2,352.04],[.48,.1,.015],cream,reflector)
      b.rod([u-.42,.07,352],[u-.42,6.82,352],.053,iron,steel)
      b.beam([u-.43,6.66,352],[u+.4,6.66,352],.045,.045,iron,steel)
      solids.circle(u-.42,352,.083,0,6.82)
    }
    for(const s of [-1,1])for(let i=0;i<13;i++){
      const x=mid+s*26.4
      b.block([x,.027,355.01+i*.824],[2.35,.01,.423],'#dad7bd',reflector)
    }
    finish(b)
  }
  const quay=new Batch()
  // Railings also bound the water for vehicles, pedestrians and the chase boom.
  function seawall(x:number,z:number,n:number,alongX:boolean){
    const at=(u:number,y:number):Vec=>[x+(alongX?u:0),y,z+(alongX?0:u)]
    const yaw=alongX?0:Math.PI/2
    solids.box(x,z,n+.4,.49,yaw,-1,2.24)
    quay.block(at(0,-.22),[n,.76,.62],stone,concrete,[0,yaw,0])
    for(const y of [.51,1.08])quay.beam(at(-n/2,y),at(n/2,y),.067,.073,iron,steel)
    for(let u=-n/2;u<n/2;u+=3)quay.block(at(u,.64),[.115,1.17,.115],iron,steel)
  }
  for(const s of [-1,1]){
    seawall(0,451.5+s*76.5,360,true)
    seawall(s*180,451.5,153,false)
  }
  for(let j=-3;j<=3;j++){
    const x=j*48
    quay.block([x,.162,408],[2.15,.34,66],'#74523b',wood)
    for(let k=0;k<8;k++){
      const z=385+k*7.86,s=k%2?1:-1,a=x+s*2.84
      quay.rod([x+s,.01,z],[x+s,1.26,z],.139,'#554532',wood)
      const col=k%3?'#dddccd':'#1e4355'
      quay.grid(10,4,(u,v)=>{
        const rail=2*v-1
        const width=1.52*(1-u**3)*(.48+.52*Math.abs(rail))
        return [a+rail*width,.027+1.06*rail**2+.28*u**4,z+3.45-6.96*u]
      },col,steel)
      quay.grid(10,1,(u,v)=>[a+(2*v-1)*1.52*(1-u**3),1.087+.28*u**4,z+3.45-6.96*u],cream,steel)
      quay.block([a,.57,z+3.43],[2.79,1.02,.04],col,steel)
      quay.block([a,1.24,z-.23],[1.87,.77,3.38],cream,steel)
      quay.block([a,1.35,z-.13],[1.92,.36,3.41],glass,windowPane)
      const mast=8.8+2.2*Math.sin(j*12+k*7)
      quay.rod([a,1.54,z],[a,mast,z],.054,cream,steel,6,.028)
      quay.beam([a,mast,z],[a,1.08,z-2.98],.019,.019,iron,steel)
      if(k%3===0)quay.quad([a,mast,z],[a,mast-.17,z],[a+.13,mast-.37,z-1.06],[a+.13,mast-.21,z-1.06],'#cc4726',0)
    }
  }
  finish(quay,false)
  const horizon=new Batch()
  for(let i=0;i<16;i++){
    const x=(i-7.5)*22,h=9+Math.floor(26*(.5+.5*Math.cos(i*2.7)))
    horizon.block([x,h/2-1,539],[17,h+2,12],walls[i%6],concrete)
    solids.box(x,539,17,12,0,-1,h+2)
    for(let j=4;j<h;j+=3.4)horizon.block([x,j,532.91],[16.2,1.93,.21],glass,windowPane)
    horizon.block([x+2,h+.9,540],[9,1.84,6],stone,steel)
  }
  finish(horizon,false)
  const water=new T.Mesh(new T.PlaneGeometry(360,153).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:env.uniforms,vertexShader:`
    varying vec3 world;
    void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:common+`
    varying vec3 world;
    void main(){
      vec2 p=world.xz;
      vec2 ripple=texture2D(uNoise,p*vec2(.06,.31)+vec2(.014,.007)*uTime).rg-.5;
      ripple+=texture2D(uNoise,p*vec2(.021,.104)-vec2(.003,.006)*uTime).gb-.5;
      vec3 ray=normalize(world-cameraPosition);
      vec3 n=normalize(vec3(ripple.x*.12,1.,ripple.y*.22));
      vec3 r=reflect(ray,n);
      float f=.12+.75*pow(1.-sat(-dot(n,ray)),4.);
      vec3 col=mix(vec3(.014,.076,.089)*uAmbient,reflection(r,1.6),f);
      col+=uSolar*pow(sat(dot(r,uSun)),245.)*.92;
      gl_FragColor=vec4(air(col,world),1.);
    }`}))
  water.position.set(0,.018,451.5)
  scene.add(water)
}
