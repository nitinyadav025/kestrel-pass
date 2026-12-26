import * as T from 'three'
import {seeded,TAU} from '../math'
import {Batch,matrixFor,type Vec} from './geometry'
import {board,wood,steel,concrete,reflector,rock,lamp,landscapeMaterial} from './furnish'
import {harbor} from './harbor'
import {building,plans,logs} from './buildings'
import type {Climate} from './light'
import type {RoadNetwork,Waypoint} from '../world/roads'
import type {Solids} from '../world/solids'
import {along,type Flare} from '../world/landmarks'

const timber='#805634',pale='#dad6c1',black='#212525',iron='#8a9393',amber='#ff9d30'
const radians=Math.PI/2
function lot(solids:Solids){
  const b=new Batch()
  // A large double timber frame flanks the footpath to the ranger station.
  // Leave the full chase boom clear behind the Akari even on tall phones.
  for(const x of [-6.72,-1.52]){
    b.block([x,1.81,-8.68],[.224,3.67,.243],timber,wood)
    b.block([x,.067,-8.68],[.431,.43,.414],'#736c61',concrete)
    solids.circle(x,-8.68,.17,0,3.68)
  }
  b.block([-4.12,2.48,-8.68],[5.93,2.397,.189],'#59371e',wood)
  b.block([-4.12,3.71,-8.67],[6.22,.18,.401],'#663f26',wood)
  board(b,[-4.12,2.485,-8.559],5.32,2.202,0)
  solids.box(-4.12,-8.68,5.93,.24,0,0,3.8)
  for(const x of [-8.2,-4.1,0,4.1,8.2]){
    b.block([x,.096,-3.49],[2.371,.216,.281],'#9e9e96',concrete,[0,0,0],.049)
    for(const s of [-1,1])b.block([x+s*.826,.115,-3.487],[.27,.191,.292],'#cda749',reflector)
    solids.box(x,-3.49,2.34,.27,0,0,.216)
  }
  for(let i=-8;i<=8;i++){
    const x=i*2.386,z=-4.241
    b.rod([x,-.16,z],[x,.934,z],.118,timber,wood)
    b.rod([x,.72,z],[x,.833,z],.12,'#eac86e',reflector)
    b.rod([x,.924,z],[x,.974,z],.125,'#403e35',steel)
    solids.circle(x,z,.122,0,1)
    if(i> -8&&Math.abs(i)>1)b.beam([x-2.386,.56,z-.126],[x,.56,z-.126],.081,.133,'#61432f',wood)
  }
  for(const x of [-11.45,10.98]){
    const sign=Math.sign(x)
    b.rod([x,0,-2.94],[x,6.54,-2.94],.115,'#464a48',steel,9,.063)
    b.rod([x,0,-2.94],[x,.684,-2.94],.251,'#989389',concrete)
    b.rod([x,.69,-2.94],[x,.962,-2.94],.132,'#ffb039',reflector)
    b.rod([x,6.524,-2.94],[x-.425*sign,6.87,-2.94],.071,iron,steel)
    b.rod([x-.425*sign,6.87,-2.94],[x-2.49*sign,6.87,-2.94],.056,iron,steel)
    b.block([x-2.48*sign,6.85,-2.94],[1.127,.182,.437],black,steel)
    b.block([x-2.48*sign,6.742,-2.94],[.966,.062,.343],'#ffdfae',lamp)
    solids.circle(x,-2.94,.229,0,6.9)
  }
  b.rod([8.72,-.1,-3.885],[8.72,2.72,-3.885],.046,iron,steel)
  board(b,[8.72,2.18,-3.83],1.016,1.08,7)
  board(b,[8.72,1.37,-3.82],1.14,.503,8)
  solids.circle(8.72,-3.885,.071,0,2.71)
  for(const s of [-1,1]){
    const x=s*18.9
    for(let i=0;i<6;i++){
      const z=-2.1+i*2.71
      b.block([x,.37,z],[.237,1,.224],timber,wood)
      b.block([x,.743,z],[.243,.077,.24],amber,reflector)
    }
    for(const y of [.298,.669])b.block([x,y,4.67],[.112,.109,13.74],timber,wood)
    solids.box(x,4.67,.26,13.74,0,0,.88)
  }
  return b
}
function roadSign(index:number){
  const b=new Batch(),small=index===6||index===13
  const height=small?1.42:2.39
  b.block([0,height*.5,0],[.084,height+.54,.084],iron,steel)
  board(b,[0,height,.081],small?1.16:2.801,small?.691:1.281,index)
  return b
}
function fence(wooden=false){
  const b=new Batch()
  if(wooden){
    for(const y of [.54,.93])b.block([0,y,0],[.1,.164,1.024],timber,wood)
    b.block([0,.52,.46],[.183,1.31,.031],timber,wood)
  }else{
    for(let i=0;i<4;i++){
      const offset=i%2?.041:-.041
      b.block([0,.541+.081*i,0],[.052,.104,1.04],i%2?'#848b8d':'#acb3b4',steel,[0,0,offset*12])
    }
    b.block([0,.408,.456],[.144,.992,.027],iron,steel)
    b.block([0,.869,.452],[.159,.089,.034],amber,reflector)
  }
  return b
}
function guide(){
  const b=new Batch()
  b.block([0,.423,0],[.115,1.19,.094],pale,concrete)
  b.block([0,.869,0],[.119,.164,.099],black,steel)
  b.block([0,.869,0],[.077,.103,.119],amber,reflector)
  return b
}
function pole(){
  const b=new Batch()
  b.rod([0,-.68,0],[0,9.83,0],.154,'#644630',wood,10,.092)
  for(let i=0;i<6;i++)b.rod([0,1.18+i*.169,0],[0,1.35+i*.169,0],.16,i%2?black:amber,i%2?0:reflector)
  for(const y of [7.56,9.06]){
    b.block([0,y,0],[3.29,.139,.13],timber,wood)
    for(const x of [-1.486,0,1.486])b.rod([x,y,0],[x,y+.35,0],.078,'#8ba4a4',steel,7,.139)
  }
  b.rod([.32,6.27,0],[.32,7.134,0],.253,iron,steel)
  b.rod([.32,7.134,0],[.32,7.178,0],.301,black,steel)
  return b
}
function stone(){
  const b=new Batch()
  const geo=new T.IcosahedronGeometry(1,1)
  const a=geo.attributes.position
  for(let i=0;i<a.count;i++){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i)
    a.setXYZ(i,x+.11*Math.sin(y*6),y*.71+.11*Math.sin(x*3),z+.109*Math.sin(x*5))
  }
  b.add(geo,new T.Matrix4(),'#696a62',rock)
  geo.dispose()
  return b
}
type Item={x:number,z:number,m:T.Matrix4}
type Group={source:Batch,items:Item[],mesh?:T.InstancedMesh,range:number,shadow:boolean,reflect:boolean}
export class Props {
  readonly flares:Flare[]=[]
  private groups:Group[]=[]
  private x=Infinity
  private z=Infinity
  private readonly mat:T.ShaderMaterial
  constructor(scene:T.Scene,climate:Climate,net:RoadNetwork,solids:Solids){
    this.mat=landscapeMaterial(climate)
    harbor(scene,climate,this.mat,solids)
    const homes=plans.map((_,i)=>this.group(building(i),550,true,true))
    const stacks=this.group(logs(),258,true,true)
    const signs=Array.from({length:16},(_,i)=>this.group(roadSign(i),214,true))
    const rails=this.group(fence(),311,false),trail=this.group(fence(true),218)
    const white=this.group(guide(),276)
    const hydro=this.group(pole(),477,true,true)
    const boulders=this.group(stone(),174,true,true)
    const parking=this.group(lot(solids),285,true,true)
    this.add(parking,0,0,0,0)
    const buildingAt=(i:number,x:number,z:number,yaw:number)=>{
      const plan=plans[i],y=net.terrain(x,z).y
      this.add(homes[i],x,y,z,yaw)
      solids.box(x,z,plan.w,plan.d,yaw,y-1.12,plan.h+plan.roof+1.2)
    }
    buildingAt(0,-14,-19,-.48)
    const signAt=(p:Waypoint,offset:number,i:number)=>{
      const {x,z}=along(p,offset),y=net.terrain(x,z).y
      this.add(signs[i],x,y,z,p.yaw+(offset<0?Math.PI:0))
      solids.circle(x,z,.102,y,2.62)
    }
    const random=seeded(83240)
    const endpoints=net.routes.slice(1).flatMap(r=>[r.points[0],r.points.at(-1)!])
    for(const road of net.routes){
      const id=road.id,half=road.width
      const nearJoin=(p:Waypoint,limit=16)=>endpoints.some(e=>Math.hypot(e.x-p.x,e.z-p.z)<limit)
      const gap=(p:Waypoint)=>nearJoin(p)||Math.abs(p.x)<33&&Math.abs(p.z-17)<27
      const edge=half+1.15
      for(let j=5;j<road.length-4;j+=5){
        const p=net.at(id,j),next=net.at(id,j+5)
        if(gap(p)||gap(next)||id===4&&p.z>329)continue
        const rail=id===3||id===0&&Math.sin(j*.026)>.61||id===2&&Math.cos(j*.013)>.74
        for(const side of [-1,1]){
          const u=along(p,side*edge),v=along(next,side*edge)
          const y=net.terrain(u.x,u.z).y,ey=net.terrain(v.x,v.z).y
          if(net.terrain(u.x,u.z).groundOffset<.46)continue
          if(rail&&(id===3||side>0)){
            const dx=v.x-u.x,dz=v.z-u.z,len=Math.hypot(dx,dz),yaw=Math.atan2(dx,-dz)
            const x=(u.x+v.x)*.5,z=(u.z+v.z)*.5
            this.add(id===2?trail:rails,x,(y+ey)*.5,z,yaw,[1,1,len],Math.atan2(ey-y,len))
            solids.box(x,z,.176,len+.13,yaw,Math.min(y,ey)-.19,1.14+Math.abs(y-ey))
          }else if(j%25===0&&id!==1){
            this.add(white,u.x,y,u.z,p.yaw)
            solids.circle(u.x,u.z,.083,y,1.04)
          }
          if(random()<.161&&(id===3||id===1||id===0)){
            const q=along(p,side*(edge+1+random()*5)),size=.391+random()*(id===3?2.19:.956),h=net.terrain(q.x,q.z).y
            this.add(boulders,q.x,h,q.z,random()*TAU,[size,size*(.45+random()),size*.877])
            solids.circle(q.x,q.z,.894*size,h-.38,size+.64)
          }
        }
      }
      if(id){
        signAt(net.at(id,24),half+1.9,id===4?15:id+1)
        signAt(net.at(id,road.length-20),-half-1.76,1)
        for(const p of [road.points[0],road.points.at(-1)!]){
          const at=net.routes[0].points.find(q=>Math.hypot(q.x-p.x,q.z-p.z)<.001)!
          signAt(net.at(0,Math.max(0,at.s-32)),6.59,id===4?15:id+1)
        }
      }
    }
    const mill=net.routes[1].start
    const hall=along(mill,24,31),shed=along(mill,-14,44)
    buildingAt(1,hall.x,hall.z,mill.yaw+radians)
    buildingAt(3,shed.x,shed.z,mill.yaw-radians)
    signAt(net.at(1,mill.s-26),4.94,11)
    for(let i=0;i<11;i++){
      const p=along(mill,i<4?10:-9,i<4?i*4.07:4.07*(i-4))
      const y=net.terrain(p.x,p.z).y
      this.add(stacks,p.x,y,p.z,mill.yaw+radians)
      solids.box(p.x,p.z,2.68,6,mill.yaw+radians,y,2.3)
    }
    const valley=net.routes[2].start
    for(const [type,x,z] of [[2,32,49],[3,27,77],[0,-43,84],[2,-48,189]]){
      const loc=along(valley,x,z)
      buildingAt(type,loc.x,loc.z,valley.yaw+Math.sign(x)*radians)
    }
    let wires=new Batch()
    let prev:Vec[]=[]
    for(let s=65;s<net.routes[2].length-40;s+=47){
      const p=net.at(2,s),loc=along(p,-7.86),height=net.terrain(loc.x,loc.z).y
      this.add(hydro,loc.x,height,loc.z,p.yaw);solids.circle(loc.x,loc.z,.19,height,10)
      const current:Vec[]=[]
      for(let i=0;i<4;i++){
        const pt=along(p,-7.86+(i<3?(i-1)*1.486:0))
        const here:Vec=[pt.x,height+(i===3?7.89:9.4),pt.z]
        if(prev.length){
          const a=prev[i]
          let last=a
          for(let j=1;j<=9;j++){
            const t=j/9,next:Vec=[a[0]+(here[0]-a[0])*t,a[1]+(here[1]-a[1])*t-6.23*t*(1-t),a[2]+(here[2]-a[2])*t]
            wires.beam(last,next,.035,.035,'#14191a',0)
            last=next
          }
        }
        current.push(here)
      }
      if(wires.count>3200){
        scene.add(new T.Mesh(wires.geometry(),this.mat))
        wires=new Batch()
      }
      prev=current
    }
    if(wires.count)scene.add(new T.Mesh(wires.geometry(),this.mat))
    const casing=new Batch()
    casing.rod([0,0,0],[0,.25,0],.054,'#be3122',steel)
    casing.rod([0,.236,0],[0,.279,0],.067,'#ff6e27',lamp)
    const torches=this.group(casing,181)
    const pass=net.routes[3]
    for(const i of [8,11,14,17]){
      const point=pass.points.reduce((a,p)=>Math.abs(p.s-pass.length*i/23)<Math.abs(a.s-pass.length*i/23)?p:a)
      const p=i===8?net.at(3,pass.start.s+23):point
      signAt(net.at(3,p.s+18),5.89,6)
      for(const side of [-1,1]){
        const {x,z}=along(p,side*4.84),y=net.terrain(x,z).y
        this.add(torches,x,y,z,0)
        this.flares.push({x,y:y+.265,z,phase:random()*54})
      }
    }
    signAt(net.at(3,pass.start.s-19),6.1,12)
    for(const group of this.groups){
      if(!group.items.length)continue
      const mesh=group.mesh=new T.InstancedMesh(group.source.geometry(),this.mat,group.items.length)
      mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      if(group.shadow)mesh.layers.enable(2)
      if(group.reflect)mesh.layers.enable(1)
      scene.add(mesh)
    }
    this.update(0,0)
  }
  private group(source:Batch,range:number,shadow=false,reflect=false){
    const group:Group={source,items:[],range,shadow,reflect}
    this.groups.push(group);return group
  }
  private add(group:Group,x:number,y:number,z:number,yaw:number,scale?:Vec,pitch=0){
    group.items.push({x,z,m:matrixFor([x,y,z],yaw,scale,pitch).clone()})
  }
  update(x:number,z:number){
    if((x-this.x)**2+(z-this.z)**2<22*22)return
    this.x=x;this.z=z
    for(const {mesh,items,range} of this.groups){
      if(!mesh)continue
      let n=0
      for(const p of items){
        if((x-p.x)**2+(z-p.z)**2<range*range)mesh.setMatrixAt(n++,p.m)
      }
      mesh.visible=!!n;mesh.count=n
      if(n){
        mesh.instanceMatrix.clearUpdateRanges()
        mesh.instanceMatrix.addUpdateRange(0,n*16);mesh.instanceMatrix.needsUpdate=true
      }
    }
  }
}
