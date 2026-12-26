import * as T from 'three'
import {TAU} from '../math'
import {Batch,type Vec} from '../render/geometry'
import {F,alloy,graphite,seal,trim,sides} from './coachwork'
import type {Model} from '../sim/models'
import type {Vehicle} from '../sim/vehicle'

const sidewall='#222426',steel='#798085'
export function wheelGeometry(m:Model){
  const b=new Batch(),r=m.radius,suv=m.id===2,gt=m.id===1
  const width=suv?.151:gt?.139:.137,lip=r*(suv?.684:.736)
  const rim=suv?'#73777c':gt?'#4b4e54':'#9a805e'
  const cross:Vec=[0,Math.PI/2,0]
  const radial=(x:number,radius:number,a:number):Vec=>[x,radius*Math.cos(a),radius*Math.sin(a)]
  function lathe(section:number[][],color:string,finish:number,segments=56){
    b.grid(segments,section.length-1,(u,v)=>{
      const [x,y]=section[Math.round(v*(section.length-1))]
      return radial(x,y,u*TAU)
    },color,finish)
  }
  // Radial tire, bead and shoulder. Groove shading uses the same local
  // radial coordinates so the tread and sidewall lettering rotate together.
  lathe([[-width*.87,lip*.94],[-width,lip+.029],[-width,r*.91],[-width*.921,r*.977],
    [-width*.811,r*.996],[-width*.662,r],[width*.662,r],[width*.811,r*.996],
    [width*.908,r*.981],[width*.974,r*.945],[width,r*.89],[width,r*.85],
    [width*.982,lip+.02],[width*.964,lip+.007],[width*.974,lip-.005]],sidewall,F.tyre,64)
  // An open forged barrel, a diamond-cut lip and the mounting face.
  lathe([[-.115,lip*.92],[-.119,lip],[-.106,lip*1.013],[width-.022,lip],[width-.016,lip*.953],
    [width-.045,lip*.897],[-.102,lip*.894],[-.115,lip*.92]],graphite,F.satin)
  lathe([[width-.026,lip*.939],[width-.009,lip*.981],[width-.008,lip*1.007],[width-.004,lip*1.01],
    [width+.001,lip],[width-.001,lip*.974],[width-.016,lip*.931]],gt?rim:alloy,F.aluminium)
  lathe([[.039,0],[.036,lip*.791],[.046,lip*.821],[.066,lip*.821],[.072,lip*.796],[.072,lip*.341],
    [.079,lip*.32],[.079,0]],steel,F.rotor,52)
  lathe([[.066,.078],[.082,.078],[.098,.069],[.101,.055],[.1,0]],'#24282e',F.aluminium,32)
  b.rod([.076,0,0],[.116,0,0],.053,rim,F.aluminium,32,.068)
  b.rod([.111,0,0],[.127,0,0],.063,rim,F.aluminium,32,.055)
  b.rod([.127,0,0],[.132,0,0],.029,seal,F.satin,24)
  b.hoop([.132,0,0],.028,.0018,alloy,F.chrome,cross,24)
  for(let i=0;i<3;i++)b.beam([.134,.012-.008*i,-.016+.004*i],[.134,.012-.008*i,.016-.004*i],
    .0026,.0037,'#e8dbb4',F.aluminium)
  for(let i=0;i<(suv?6:5);i++){
    const a=TAU*i/(suv?6:5)
    b.rod(radial(.121,.043,a),radial(.128,.043,a),.0118,seal,F.plain,10)
    b.rod(radial(.128,.043,a),radial(.137,.043,a),.0087,steel,F.chrome,6)
  }
  // Caliper is the only part that steers without spinning.
  const brakeColor=suv?'#858587':gt?'#db2829':'#db9525'
  const arc=(a:number,k:number,x:number)=>radial(x,lip*k,Math.PI*.5+a)
  b.grid(12,6,(u,v)=>{
    const a=(u-.5)*1.078
    const [t,x]=[[.84,.048],[.873,.078],[.82,.101],[.766,.105],[.584,.104],[.542,.093],[.55,.078]][Math.round(v*6)]
    return arc(a,t,x)
  },brakeColor,F.caliper)
  for(const s of sides){
    b.rod(arc(s*.214,.69,.078),arc(s*.214,.69,.111),.034,brakeColor,F.caliper,14,.029)
    b.rod(arc(s*.333,.702,.104),arc(s*.333,.702,.114),.006,'#655d52',F.caliper,7)
  }
  b.block(arc(0,.69,.109),[.007,.089,.024],brakeColor,F.caliper)
  for(let j=-2;j<=2;j++)b.block([.114,.012*j,lip*.684],[.003,.008,.014],trim,F.caliper)
  const count=suv?8:gt?6:5
  for(let i=0;i<count;i++){
    const a=TAU*(i+.5)/count
    // Concave split spokes. Each cross section has a chamfered face, a
    // dark back and a machined edge. Different forging patterns for each car.
    for(const s of sides){
      const offset=suv?.088:gt?.165:.234
      const knots=[
        [.194,.132,.013,.021],[.32,.132,.017,.022],
        [.53,width+.002,.013,offset*.45],[.813,width+.005,suv?.022:.012,offset*.927],
        [.968,width-.009,suv?.025:.018,offset]
      ]
      const section=[[-1,-.029],[-1,-.008],[-.75,-.002],[.25,0],[.77,-.001],[1,-.007],[1,-.028],[-1,-.029]]
      const spoke=(u:number,v:number):Vec=>{
        const [distance,x,half,tilt]=knots[Math.round(u*(knots.length-1))]
        const [k,dx]=section[Math.round(v*(section.length-1))]
        const angle=a+s*tilt+(gt?.114*distance:0)
        const h=lip*distance
        return radial(x+dx,h,angle+s*k*half/h)
      }
      b.grid(knots.length-1,section.length-1,spoke,rim,F.aluminium)
      b.grid(knots.length-1,1,(u,v)=>{
        const p=spoke(u,(v+2)/7)
        p[0]+=.001
        return p
      },gt?'#879098':suv?alloy:'#e6c798',F.chrome)
    }
  }
  const geo=b.geometry()
  const animation=new T.InstancedBufferAttribute(new Float32Array(4*3),3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('wheel',animation)
  return geo
}

const ray=new T.Raycaster()
const direction=new T.Vector3(0,1,0),origin=new T.Vector3()
/** Probe shoulders on the pristine, untransformed shell before parenting it. */
export function wheelClearance(body:T.Mesh,car:Vehicle){
  const m=car.model
  body.updateMatrixWorld(true)
  return car.wheels.map(w=>{
    let clearance=m.travel
    for(const t of [-.096,0,.096]){
      origin.set(w.side+t,m.radius+.012,-w.arm)
      ray.set(origin,direction)
      const hits=ray.intersectObject(body,false)
      const lip=hits.find(hit=>hit.point.y>m.radius*1.68)
      if(lip)clearance=Math.min(clearance,lip.point.y-2*m.radius-.011)
    }
    return Math.max(.01,clearance)
  })
}
