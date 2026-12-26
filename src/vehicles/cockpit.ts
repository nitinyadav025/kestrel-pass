import * as T from 'three'
import {damp,TAU,smooth} from '../math'
import {Batch,type Vec} from '../render/geometry'
import type {Vehicle} from '../sim/vehicle'
import {F,line,curve,sides,rounded,panel,seal} from './coachwork'
import {dashboard} from './dashboard'
import {Cluster} from './cluster'

const leather='#171a1f',rubber='#0a0d12',charcoal='#262b32',metal='#898f91',inlay='#cac8bd'
function displayMesh(texture:T.Texture,width:number,height:number,curved=false){
  const b=new Batch()
  b.grid(curved?18:2,1,(u,v)=>[(u-.5)*width,(v-.5)*height,(u-.5)**2*(curved?.116:0)],'#080a0c')
  return new T.Mesh(b.geometry(),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}))
}
function glove(side:number,accent:string){
  const b=new Batch(),s=side
  b.oval([.004*s,0,.004],[.044,.069,.044],leather,F.plain,[.12,0,-s*.24])
  b.oval([s*.016,-.011,.033],[.038,.053,.017],charcoal,F.carbon,[.12,0,-s*.26])
  b.oval([-.028*s,.017,.026],[.024,.041,.022],leather,F.plain,[.15,.18,s*.49])
  for(let i=0;i<4;i++){
    const y=.035-i*.021
    b.oval([.015*s,y,-.019],[.037,.013,.024],'#12151a',F.plain,[0,0,s*.09],10)
    b.oval([-.016*s,y,-.036],[.02,.012,.026],charcoal,F.plain,[0,s*.63,0],10)
  }
  b.rod([s*.021,-.048,.014],[s*.089,-.246,.168],.044,charcoal,F.leather,20,.061)
  b.rod([s*.033,-.078,.037],[s*.035,-.085,.042],.048,accent,F.leather,24,.049)
  b.beam([0,-.016,.051],[s*.024,.004,.05],.006,.005,'#dadee1',F.plain)
  return b.geometry()
}

/** A variable-section rim with relieved thumb rests, a flat lower arc on
 * the two coupes, stitched seams and an inset metal crest on the airbag. */
function steering(w:Batch,id:number,color:string){
  const suv=id===2,gt=id===1,rad=suv?.188:.178
  const grip=(a:number,t:number,extra=0):Vec=>{
    const c=Math.cos(a),s=Math.sin(a)
    const thick=.0195+.004*smooth(.62,.96,Math.abs(s))+.004*Math.exp(-((c-.36)**2)*75)+extra
    const radius=rad+thick*Math.cos(t)
    const y=radius*c+(suv?0:(gt?.021:.013)*smooth(.835,1,-c))
    return [s*radius,y,thick*1.08*Math.sin(t)+.006*s*s]
  }
  w.grid(112,16,(u,v)=>grip(TAU*u,TAU*v),suv?'#302926':leather,F.leather)
  for(const k of [2.18,2.42]){
    line(w,curve(88,t=>grip(t*TAU,k,.00042)),.00137,color,F.stitch,154)
  }
  if(!suv)w.grid(6,16,(u,v)=>grip((u-.5)*.069,TAU*v,.00115),gt?color:'#d7c9a9',F.leather)
  for(const s of sides){
    const pt=(x:number,y:number,d:number):Vec=>[x*s,y,d]
    const face=rounded([[.034,.019],[.149,.025],[.169,-.016],[.158,-.042],[.075,-.052],[.042,-.077]],.012)
    panel(w,pt,face,metal,F.aluminium,.023,[[1,-.48],[.96,.82],[.89,1]])
    const key=rounded([[.051,.011],[.14,.017],[.153,-.007],[.141,-.032],[.07,-.037]],.009)
    panel(w,pt,key,seal,F.satin,.027,[[1,.74],[.93,1]])
    for(let j=0;j<3;j++){
      const x=.082+j*.021
      w.block(pt(x,-.01+.044*(x-.082),.028),[.018,.032,.006],charcoal,F.satin,[0,0,s*.045],.0028)
      if(j===1)w.hoop(pt(x,-.009,.032),.0028,.0007,metal,F.led,[0,0,0],10)
      else w.block(pt(x,-.009,.032),[.006,.001,.001],metal,F.led)
      if(j===2)w.block(pt(x,-.009,.032),[.001,.006,.001],metal,F.led)
    }
    w.rod(pt(.085,-.034,.033),pt(.125,-.032,.033),.0055,metal,F.aluminium,14)
    for(let i=0;i<8;i++)w.rod(pt(.096+i*.003,-.038,.037),pt(.096+i*.003,-.028,.037),.0007,leather,F.satin,4)
    const spoke=rounded([[.004,-.177],[.032,-.169],[.067,-.055],[.035,-.047]],.009)
    panel(w,pt,spoke,metal,F.aluminium,.013,[[1,-.61],[.97,.51],[.91,1]])
    panel(w,pt,spoke,rubber,F.carbon,.015,[[.73,.7],[.68,1]])
  }
  w.rod([0,-.008,-.022],[0,-.008,.025],.071,leather,F.leather,48,.068)
  w.hoop([0,-.008,.024],.065,.0017,metal,F.aluminium,[0,0,0],56)
  w.oval([0,-.008,.021],[.064,.06,.015],charcoal,F.leather,[0,0,0],32)
  w.rod([0,-.005,.036],[0,-.005,.04],.024,rubber,F.satin,40)
  w.hoop([0,-.005,.04],.023,.0016,metal,F.aluminium)
  for(let j=0;j<3;j++){
    const r=.018-.005*j,y=.004-j*.007
    w.quad([-r,y,.041],[r,y,.041],[r-.004,y-.004,.041],[-r+.004,y-.004,.041],j===0?color:inlay,F.aluminium)
  }
}
export class Cockpit {
  private cluster:Cluster
  private wheel:T.Mesh
  private hands:T.Mesh[]=[]
  private angle=0
  private readonly x:number
  private readonly y:number
  constructor(private car:Vehicle,mount:T.Group,material:T.ShaderMaterial,b:Batch){
    const m=car.model,suv=m.id===2,gt=m.id===1,color=suv?'#b88963':gt?'#bb3538':'#a0aa95'
    const x=this.x=m.seat,y=this.y=m.eye,side=Math.sign(x)
    const w=new Batch()
    this.cluster=new Cluster(car)
    const stack=dashboard(b,m,color)
    const dials=displayMesh(this.cluster.dials,suv?.409:.363,.137,suv)
    dials.position.set(x,y-.247,-.523);dials.rotation.x=-.284
    mount.add(dials)
    const display=displayMesh(this.cluster.display,stack.width,stack.height)
    display.position.set(...stack.pos);display.rotation.set(...stack.rot,'YXZ')
    mount.add(display)
    b.rod([x,y-.372,-.576],[x,y-.309,-.397],.063,leather,F.leather,24)
    b.rod([0,m.height-.047,-.406],[0,y+.143,-.381],.014,rubber)
    b.block([0,y+.132,-.36],[.23,.071,.036],leather,F.leather,[0,side*.18,0],.014)
    b.grid(8,2,(u,v)=>[(u-.5)*.21,y+.132+(v-.5)*.054,-.339-side*(u-.5)*.038],metal,F.rear)
    for(const s of sides){
      b.rod([x+s*.056,y-.317,-.484],[x+s*.212,y-.302,-.475],.009,leather)
      b.rod([x+s*.176,y-.305,-.476],[x+s*.224,y-.301,-.475],.014,charcoal,F.satin,16)
      for(let i=0;i<3;i++)b.rod([x+s*(.196+i*.006),y-.303,-.475],[x+s*(.197+i*.006),y-.303,-.475],.0146,metal,F.satin,16)
      b.block([x+s*.146,y-.305,-.436],[.037,.13,.011],metal,F.aluminium,[0,0,-s*.173],.005)
      b.block([x+s*.152,y-.258,-.43],[.018,.003,.004],inlay,F.led)
      if(s>0)b.block([x+s*.152,y-.258,-.43],[.003,.018,.004],inlay,F.led)
      if(gt){
        const hand=new T.Mesh(glove(s,color),material)
        this.hands.push(hand);mount.add(hand)
      }
    }
    mount.add(new T.Mesh(b.geometry(),material))
    steering(w,m.id,color)
    this.wheel=new T.Mesh(w.geometry(),material)
    this.wheel.position.set(x,y-.296,-.368)
    mount.add(this.wheel)
  }
  update(dt:number,time:number,lights:boolean){
    this.cluster.update(time,lights)
    this.angle=damp(this.angle,-this.car.steering*6.7,26,dt)
    this.wheel.rotation.set(-.171,0,this.angle,'XYZ')
    for(let i=0;i<this.hands.length;i++){
      const sign=i?1:-1,hand=this.hands[i]
      const a=.67*Math.sin(this.angle*1.45)+.16*Math.sin(this.angle*.91)
      const grip=Math.max(0,Math.abs(this.angle)-1.04)*.017
      const h=sign*.173*Math.sin(a)
      hand.position.set(this.x+sign*(.179*Math.cos(a)+grip),this.y-.296+h,-.36-h*.17+grip)
      hand.rotation.set(-.171,0,a*.71)
    }
  }
}
