import aero from './aero.json'
import {TAU,mix,smooth} from '../math'
import type {Batch,Vec} from '../render/geometry'
import {Coachwork,F,alloy,curve,ellipse,exhausts,graphite,line,panel,rounded,seal,sides,trim,type Surface} from './coachwork'

const pearl='#effaff',blood='#c5071f',amber='#ff840c',black='#101217',gunmetal='#505762'
const offset=(point:Surface,depth:number):Surface=>(x,y,d)=>point(x,y,d+depth)
function pocket(b:Batch,face:Surface,path:number[][],rim:string,finish:number,thickness=.037,grille=true){
  panel(b,face,path,rim,finish,thickness,[[1,-.11],[.984,.77],[.945,1],[.895,.925]],false)
  panel(b,face,path,'#0c0e10',F.satin,thickness,[[.899,.926],[.842,.319],[.81,.226]],false)
  panel(b,face,path,'#161a1c',grille?F.mesh:F.blackGlass,thickness,[[.848,.315],[.546,.284],[.24,.285]])
}
function badge(b:Batch,face:Surface,h:number,d:number,size:number){
  const point=offset(face,d),r=size*.66
  const outline=rounded([[-size,h+r*.71],[size,h+r*.71],[.69*size,h-.34*r],[0,h-r],[-size*.69,h-r*.34]],.01)
  panel(b,point,outline,alloy,F.chrome,.005)
  panel(b,offset(point,.005),outline,'#181f20',F.blackGlass,.005,[[.87,0],[.806,1]])
  for(let i=0;i<3;i++){
    const x=(.654-i*.157)*size,y=h+r*(.36-i*.372)
    const color=i?'#d0d8d7':'#f0ad56'
    panel(b,offset(point,.011),[[-x,y],[x,y],[x-size*.193,y-r*.207],[-x+.067*size,y-r*.207]],color,F.aluminium,.002)
  }
}
function plate(shape:Coachwork,dir:number,h:number,offset:number){
  const b=shape.body,z=shape.length*dir+offset*dir,w=dir<0?.373:.411
  b.block([0,h,z-dir*.011],[w+.021,.148,.036],trim,F.satin,[0,0,0],.009)
  b.quad([dir*-w/2,h-.063,z+dir*.01],[dir*w/2,h-.063,z+dir*.01],
    [dir*w/2,h+.063,z+dir*.01],[dir*-w/2,h+.063,z+dir*.01],'#f8f6e9',F.plate)
  for(const s of sides)b.rod([s*w*.451,h+.042,z+dir*.009],[s*w*.451,h+.042,z+dir*.013],.005,alloy,F.chrome,7)
}
function splitter(shape:Coachwork,dir:number){
  const {body:b,lower,gt,suv}=shape
  const face=shape.face(dir),w=shape.width(dir*shape.length)
  const rails=suv?[[.104,-.03],[.092,.022],[.021,.043],[.01,.044],[-.017,.025],[-.024,-.141]]:
    [[.082,-.035],[.048,.011],[.027,.021],[.008,.078],[-.006,.083],[-.023,.075],[-.018,-.201]]
  const point=(t:number,i:number):Vec=>{
    const [y,d]=rails[i],u=Math.abs(t)
    const h=lower+y+.014*(1-smooth(.47,.734,u))+.009*u**4
    const p=face(w*t,h,d)
    p[0]+=Math.sign(t)*smooth(.69,1,u)*(.014+(suv?.004:.015)*Math.sin(Math.PI*i/rails.length))
    return p
  }
  b.grid(64,rails.length-1,(u,v)=>point(2*u-1,Math.round(v*(rails.length-1))),trim,suv?F.satin:F.carbon)
  if(gt||suv){
    line(b,curve(42,u=>point(2*u-1,suv?2:4)),suv?.014:.006,suv?alloy:'#bd1a24',suv?F.chrome:F.paint,52)
  }
  for(const s of sides)b.grid(1,rails.length-2,(u,v)=>u?point(s,rails.length-1):point(s,Math.round(v*(rails.length-2))),trim,F.carbon)
}
function projector(shape:Coachwork,p:Surface,x:number,y:number,r:number){
  const b=shape.body
  panel(b,p,ellipse(x,y,r,r*.951,0,24),gunmetal,F.chrome,.012,[[1,0],[.966,.8],[.824,1],[.688,.27]])
  panel(b,offset(p,.011),ellipse(x,y,r*.771,r*.72,0,24),seal,F.blackGlass,.006)
  panel(b,offset(p,.016),ellipse(x,y,r*.614,r*.57,0,24),'#accee2',F.optic,.014,[[1,0],[.8,.52],[.4,.91],[.16,1]])
  line(b,curve(7,t=>p(x-r*.47*Math.cos(t*2.36),y+r*.46*Math.sin(t*2.36),.025)),r*.049,pearl,F.head,10)
}
function ovalLamps(shape:Coachwork,s:number){
  const {body:b,glass:g}=shape
  const pod:Surface=(x,v,d)=>{
    const p=shape.lampPoint(x,v*1.37,d)
    p[0]*=s
    return p
  }
  const loop=ellipse(.684,0,.149,.139,0,52)
  panel(b,pod,loop,shape.color,F.paint,.018,[[1.175,-1.11],[1.122,-.26],[1.07,.47],[1.03,.684],[.992,.52]],false)
  panel(b,pod,loop,graphite,F.chrome,.014,[[1,.43],[.976,1],[.936,.536]],false)
  panel(b,pod,loop,'#09121b',F.blackGlass,.015,[[.949,.76],[.83,.878],[.644,.97],[.384,1]])
  line(b,[...loop,loop[0]].map(([x,y])=>pod(.684+(x-.684)*.881,y*.881,.022)),.0087,'#dfedfa',F.running,60)
  projector(shape,offset(pod,.016),.684,-.008,.067)
  for(const i of sides)for(const j of sides){
    const point=offset(pod,.026),x=.684+i*.071,y=j*.058
    panel(b,point,ellipse(x,y,.022,.017,0,12),alloy,F.chrome,.005)
    panel(b,offset(point,.005),ellipse(x,y,.016,.012,0,12),pearl,F.head,.006)
  }
  panel(g,pod,loop,'#d6f2ff',F.lens,.054,[[.973,.35],[.807,.741],[.511,.925],[.27,1]])
}
function blades(shape:Coachwork,s:number){
  const {body:b,glass:g,suv}=shape
  const front=shape.face(-1)
  const p:Surface=(x,y,d)=>front(x*s,y,d)
  const points=suv?[[.573,1.094],[.956,1.114],[.965,.885],[.891,.825],[.63,.863]]:
    [[.419,.62],[.855,.68],[.866,.581],[.786,.533],[.544,.487]]
  const loop=rounded(points,.027)
  pocket(b,p,loop,graphite,F.satin,.034,false)
  const inside=offset(p,.022)
  for(let i=0;i<3;i++){
    const x=suv?.683+.095*i:.556+.108*i,y=suv?.965:.562+i*.02
    projector(shape,inside,x,y,suv?.045:.035)
  }
  if(suv){
    line(b,curve(14,t=>p(.62+.311*t,1.056+.019*t,.049)),.012,pearl,F.running)
    line(b,curve(10,u=>p(.681+.206*u,.893-.012*u,.046)),.008,amber,F.signal)
    const vertical=rounded([[.89,.893],[.941,.926],[.922,.52],[.899,.473],[.867,.46]],.021)
    panel(b,p,vertical,trim,F.satin,.027)
    line(b,curve(12,t=>p(.913-.026*t,.959-.438*t,.043)),.012,pearl,F.running)
  }else{
    line(b,curve(15,t=>p(.469+.354*t,.605+.056*t,.041)),.009,pearl,F.running)
    line(b,curve(12,t=>p(.551+.26*t,.513+.052*t,.04)),.006,pearl,F.running)
    line(b,[[s*.467,.606,p(.467,.606,.041)[2]],p(.51,.555,.045),p(.551,.513,.04)],.007,pearl,F.running)
  }
  panel(g,p,loop,'#cedbea',F.lens,.065,[[.965,.532],[.79,.829],[.49,.975],[.19,1]])
}
export function front(shape:Coachwork){
  const {body:b,suv,gt,color}=shape
  const p=shape.face(-1)
  splitter(shape,-1)
  if(suv){
    const loop=rounded([[-.634,1.117],[.634,1.117],[.591,.594],[.471,.504],[-.471,.504],[-.591,.594]],.083,6)
    pocket(b,p,loop,'#979e9e',F.chrome,.069)
    for(let i=0;i<7;i++){
      const y=.609+i*.072,span=.491+.01*i
      line(b,curve(20,t=>p((2*t-1)*span,y-.018*Math.sin(Math.PI*t),.046)),.014,graphite,F.satin,22)
      line(b,curve(20,t=>p((2*t-1)*span,y-.018*Math.sin(Math.PI*t)+.009,.056)),.0046,alloy,F.chrome,22)
    }
    for(let i=-5;i<=5;i++)line(b,curve(10,t=>p(i*.085,.594+t*.469,.03)),.009,graphite,F.satin,12)
    pocket(b,p,rounded([[-.736,.487],[.736,.487],[.585,.331],[-.585,.331]],.055),trim,F.satin,.032)
    badge(b,p,.84,.061,.086)
    plate(shape,-1,.492,.078)
  }else{
    const path=gt?[[-.52,.536],[-.396,.622],[.396,.622],[.52,.536],[.399,.205],[-.399,.205]]:
      [[-.461,.411],[.461,.411],[.395,.194],[-.395,.194]]
    pocket(b,p,rounded(path,gt?.044:.052),gt?'#343c43':color,gt?F.aluminium:F.paint,.038)
    const ht=gt?.527:.343
    for(let i=0;i<(gt?3:2);i++){
      line(b,curve(14,t=>p((2*t-1)*(gt?.39:.37),ht-.063*i,.019)),.006,graphite,F.satin)
    }
    if(gt){
      for(const s of sides){
        const vent=(u:number,v:number)=>shape.top(-1.991+.41*u,s*(.327+.167*v+.052*u),.004)
        b.grid(9,5,vent,trim,F.carbon)
        for(let j=1;j<6;j++)line(b,curve(5,t=>vent(.16*j,t)),.008,graphite,F.satin,6)
      }
    }
    badge(b,p,gt?.515:.46,gt?.03:.008,gt?.06:.041)
    plate(shape,-1,gt?.337:.299,.061)
  }
  for(const s of sides){
    const f:Surface=(x,y,d)=>p(s*x,y,d)
    const points=suv?[[.642,.801],[.85,.802],[.82,.517],[.591,.545]]:
      gt?[[.583,.462],[.86,.521],[.836,.226],[.486,.204]]:
      [[.522,.425],[.733,.453],[.834,.417],[.82,.243],[.72,.21],[.468,.203]]
    const path=rounded(points,suv?.028:.047,5)
    pocket(b,f,path,suv||gt?graphite:color,suv?F.satin:gt?F.carbon:F.paint,.034)
    for(let j=0;j<3;j++){
      const height=(suv?.587:gt?.267:.26)+(suv?.066:gt?.058:.048)*j
      const l=(suv?.64:gt?.564:.537)+j*.012
      line(b,curve(10,t=>f(mix(l,suv?.794:.799,t),height+.011*t,.024)),.011,'#43484b',F.satin,12)
    }
    if(!suv){
      line(b,curve(13,t=>f((gt?.616:.55)+(gt?.188:.209)*t,(gt?.426:.385)+(gt?.041:.013)*t,.033)),.009,amber,F.signal)
    }
    if(gt||suv)blades(shape,s)
    else ovalLamps(shape,s)
  }
}

function exhaust(shape:Coachwork){
  const {body:b,gt,suv}=shape
  for(const [x,y,z] of exhausts(shape.m)){
    const r=gt?.060:suv?.071:.078
    const rim=(u:number,v:number):Vec=>{
      const a=TAU*u,rows=[[.89,-.294],[1.01,-.054],[1,.005],[.961,.015],[.841,.013],[.796,.001]]
      const [k,d]=rows[Math.round(v*5)]
      return [x+Math.cos(a)*r*k,y+Math.sin(a)*r*k,z+d+.014*Math.sin(a)]
    }
    b.grid(32,5,rim,gt?'#8b99ae':alloy,F.chrome)
    b.grid(32,2,(u,v)=>{
      const p=rim(u,1);p[2]-=v*.192;return p
    },'#24272a',F.satin)
    b.rod([x,y,z-.132],[x,y,z-.063],r*.83,seal,F.plain,24)
    for(const k of [-1,1]){
      b.rod([x+k*r*.52,y,z-.076],[x+k*r*.52,y,z-.048],.003,'#342c2a',F.satin)
    }
  }
}
function wing(shape:Coachwork,withAero:boolean){
  const {body:b,color,suv,gt,length:l,m}=shape
  if(m.id===0&&withAero){
    // Blender export, little endian. One unit is a tenth of a millimetre.
    const view=new DataView(Uint8Array.from(atob(aero),c=>c.charCodeAt(0)).buffer)
    let cursor=0
    const read=()=>{const v=view.getInt16(cursor,true);cursor+=2;return v}
    while(cursor<view.byteLength){
      const tag=read(),finish=tag&255,coords=read(),indices=read()
      const base=b.count,tone=finish===18?trim:finish===29?'#c3ac7e':graphite
      for(let i=0;i<coords;i+=3)b.point(read()/1e4,read()/1e4,read()/1e4,tone,finish)
      const start=b.indices.length
      for(let i=0;i<indices;i++)b.indices.push(base+read())
      const end=b.count
      if(tag&256){
        for(let j=base*3;j<end*3;j+=3)b.point(-b.positions[j],b.positions[j+1],b.positions[j+2],tone,finish)
        for(let j=start+indices-1;j>=start;j--)b.indices.push(b.indices[j]+end-base)
      }
    }
  }
  if(m.id===0){
    for(let j=0;j<17;j++){
      const x=(j-8)*.039
      line(b,curve(7,t=>shape.top(1.603+t*.302,x,.008)),.012,trim,F.satin,9)
    }
    return
  }
  const height=suv?m.height-.044:1.204,span=suv?.886:.927
  const z=suv?2.163:l-.287
  const section=[[0,-.008],[.043,.012],[.327,.024],[.67,.026],[.988,.041],[1,.034],[.72,.008],[.33,-.021],[.088,-.021],[0,-.008]]
  const point=(u:number,v:number):Vec=>{
    const [chord,y]=section[Math.round(v*9)]
    return [u*span,height+y+(gt?.038:.021)*u**4,z+(chord-.5)*(suv?.335:.25)-u**2*.069]
  }
  b.grid(40,9,(u,v)=>point(2*u-1,v),suv?color:trim,suv?F.paint:F.carbon)
  for(const s of sides){
    b.grid(1,9,(u,v)=>u?point(s,.55):point(s,v),trim,F.carbon)
    if(!suv){
      const dx=.581
      const base=shape.crown(z-.05,dx/shape.width(z-.05))
      const mount:Surface=(u,y,d)=>[s*(dx+d+.024*(y-base)),y,z+u]
      const bracket=rounded([[-.211,base-.027],[-.064,height],[.052,height],[.012,height-.037],
        [-.049,height-.065],[.019,base-.018]],.024)
      for(const side of sides)panel(b,mount,bracket,graphite,F.satin,.014*side,[[1,0],[.96,1]])
      const deck:Surface=(u,v,d)=>[s*(span+d),v+height,z+u-.069]
      const tip=rounded([[-.13,.051],[-.064,.08],[.139,.096],[.116,-.019],[-.016,-.036],[-.121,.006]],.024)
      for(const side of sides)panel(b,deck,tip,trim,F.carbon,.009*side)
      if(gt)line(b,[deck(-.103,.035,.012),deck(.082,.074,.012),deck(.133,.078,.012)],.005,'#ba1825',F.paint)
    }
  }
  if(suv)line(b,curve(18,t=>point(t-.5,6/9)),.013,blood,F.brake)

}
export function rear(shape:Coachwork,withAero=true){
  const {body:b,glass:g,suv,gt,length:l}=shape
  const p=shape.face(1)
  splitter(shape,1)
  const y=suv?.763:gt?.515:.463
  const well=rounded([[-.327,y+.127],[.327,y+.127],[.276,y-.112],[-.276,y-.112]],.049)
  pocket(b,p,well,suv?shape.color:trim,suv?F.paint:F.satin,.026,false)
  plate(shape,1,y,.047)
  for(const s of sides){
    b.block([.13*s,y+.09,l+.039],[.064,.012,.021],pearl,F.reverse,[0,0,0],.005)
  }
  if(suv){
    const path=rounded([[-.928,1.183],[.928,1.183],[.863,1.026],[-.863,1.026]],.046)
    panel(b,p,path,'#200c12',F.blackGlass,.024,[[1,0],[.921,1],[.6,.94],[.33,1]])
    line(b,curve(35,t=>p((t*2-1)*.898,1.14,.03)),.012,blood,F.tail,38)
    for(const s of sides){
      const f:Surface=(x,y,d)=>p(s*x,y,d)
      const lamp=rounded([[.776,1.158],[.947,1.171],[.925,.638],[.856,.606],[.818,.852]],.044)
      panel(b,f,lamp,'#390c15',F.blackGlass,.036,[[1,0],[.9,1],[.5,1]])
      for(const x of [.853,.894]){
        line(b,curve(17,t=>f(x+.011*t,.746+.406*t,.039)),.013,blood,F.tail,20)
      }
      for(let i=0;i<5;i++)line(b,curve(6,t=>f(.544+.279*t,1.055+.016*i,.036)),.0047,blood,i%2?F.brake:F.tail,7)
      line(b,curve(6,t=>f(.598+.16*t,.998,.025)),.009,amber,F.signal)
      line(b,curve(6,t=>f(.385+.148*t,.998,.025)),.008,pearl,F.reverse)
      line(b,curve(6,t=>f(.582+t*.231,.514,.031)),.016,blood,F.brake)
      panel(g,f,lamp,'#601b27',F.smoked,.053,[[.966,.588],[.804,.974],[.458,1]])
      line(b,curve(15,t=>f(.756+.037*t,.486+.552*t,.004)),.004)
    }
    badge(b,p,.967,.014,.065)
  }else{
    const h=gt?.799:.683
    const path=rounded([[-.883,h+(gt?.129:.104)],[-.473,h+(gt?.146:.092)],[.473,h+(gt?.146:.092)],
      [.883,h+(gt?.129:.104)],[.856,h-(gt?.127:.031)],[.646,h-(gt?.154:.067)],
      [-.646,h-(gt?.154:.067)],[-.856,h-(gt?.127:.031)]],.068,6)
    panel(b,p,path,black,F.blackGlass,.031,[[1,-.12],[.957,.788],[.91,1],[.756,.91],[.524,.78],[.263,.73]])
    if(gt){
      for(const s of sides){
        const f:Surface=(x,y,d)=>p(s*x,y,d)
        for(const i of [0,1]){
          const x=.502+i*.231,r=i?.104:.087
          const lens=ellipse(x,h,r+.021,r+.021,0,42)
          panel(b,f,lens,graphite,F.satin,.053,[[1,.44],[.88,1],[.8,.872],[.41,.8]])
          for(const k of [1,.746]){
            line(b,curve(44,t=>f(x+r*k*Math.cos(TAU*t),h+r*k*Math.sin(TAU*t),.063)),
              k===1?.014:.008,blood,k===1?F.tail:F.brake,46)
          }
          panel(b,offset(f,.056),ellipse(x,h,.042,.042,0,24),i?amber:pearl,i?F.signal:F.reverse,.009)
          panel(g,f,lens,'#76142a',F.smoked,.086,[[1,.622],[.78,.953],[.428,1]])
        }
      }
      badge(b,p,.856,.036,.052)
    }else{
      line(b,curve(62,t=>p(.854*(2*t-1),h+.058+.009*(2*t-1)**4,.046)),.012,'#ec0b2d',F.tail,64)
      for(const s of sides){
        const f:Surface=(x,y,d)=>p(s*x,y,d)
        for(let i=0;i<10;i++){
          const x=.398+i*.042
          line(b,[f(x,h+.019,.047),f(x+.029,h-.015,.049)],.009,'#fc1e31',F.brake,3)
        }
        line(b,curve(12,t=>f(.657+.15*t,h-.031+.011*t,.044)),.007,amber,F.signal,14)
        line(b,curve(8,t=>f(.491+.119*t,h-.031,.046)),.006,pearl,F.reverse,10)
      }
      panel(g,p,path,'#340915',F.smoked,.063,[[.976,.466],[.85,.95],[.613,1],[.385,1]])
    }
    for(const s of sides){
      const f:Surface=(x,y,d)=>p(s*x,y,d)
      const slat=rounded([[.549,.535],[.827,.571],[.768,.362],[.645,.351]],.036)
      pocket(b,f,slat,trim,F.carbon,.028)
      for(let j=0;j<4;j++){
        const x=.608+j*.043
        line(b,curve(6,t=>f(x+.062*t,.505+.02*j/4-(.065+.014*j)*t,.023)),.009,graphite,F.satin,7)
      }
      line(b,curve(10,t=>f(.645+.162*t,.325+.011*t,.032)),.01,blood,F.tail)
    }
  }
  // Ribbed diffuser and cut-outs follow the same plan-view bow as the rear skirt.
  const height=suv?.416:.272
  const channel=rounded([[-.878,height+.013],[-.439,height+.063],[.439,height+.063],
    [.878,height+.013],[.834,height-.111],[-.834,height-.111]],.044)
  panel(b,p,channel,trim,F.carbon,.018,[[1,-.4],[.862,1],[.7,.8],[.287,.74]])
  for(let i=-3;i<=3;i++){
    const x=i*.133
    b.block([x,height-.091,l-.044],[.014,.14,.263],trim,F.carbon,[-.183,x*.205,0],.005)
  }
  const labelY=suv?1.079:gt?.738:.68
  b.grid(16,1,(u,v)=>p((u-.5)*(suv?.721:gt?.439:.718),labelY+.06*(v-.5),.048),alloy,F.badge)
  exhaust(shape);wing(shape,withAero)
}
