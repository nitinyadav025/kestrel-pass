import * as T from 'three'
import {TAU,mix} from '../math'
import {type Batch,type Vec} from '../render/geometry'
import type {Model} from '../sim/models'
import {F,alloy,curve,graphite,line,panel,rounded,seal,sides,spline,trim} from './coachwork'

const charcoal='#23252a',black='#101216',steel='#869097',brass='#c4aa83'
const unrotated:Vec=[0,0,0]
function vent(b:Batch,x:number,y:number,z:number,id:number){
  const square=id===2
  if(square){
    b.block([x,y,z-.022],[.126,.136,.048],steel,F.aluminium,unrotated,.017)
    b.block([x,y,z+.001],[.116,.126,.012],black,F.plain,unrotated,.012)
    for(let i=-3;i<=3;i++)b.block([x,y+i*.016,z+.012],[.104,.006,.013],graphite,F.satin,[-.18,0,0])
    b.block([x,y,z+.022],[.042,.012,.011],alloy,F.aluminium,unrotated,.004)
    return
  }
  b.rod([x,y,z-.041],[x,y,z],.075,seal,F.plain,40,.071)
  b.hoop([x,y,z-.004],.069,.0046,steel,F.aluminium,unrotated,48)
  b.hoop([x,y,z+.006],.061,.005,graphite,F.satin,unrotated,48)
  if(id===1){
    for(let i=-3;i<=3;i++){
      const w=Math.sqrt(.054**2-(i*.015)**2)
      b.rod([x-w,y+i*.015,z+.006],[x+w,y+i*.015,z+.006],.0036,graphite,F.satin)
    }
    b.block([x,y,z+.014],[.037,.013,.011],steel,F.aluminium,unrotated,.003)
  }else{
    b.hoop([x,y,z+.007],.055,.0016,alloy,F.aluminium,unrotated,48)
    for(let i=0;i<9;i++){
      const a=i*TAU/9
      const at=(r:number,t:number,d:number):Vec=>[x+Math.sin(a+t)*r,y+Math.cos(a+t)*r,z+d]
      b.quad(at(.014,0,0),at(.015,.39,.013),at(.059,.1,.014),at(.056,-.26,0),graphite,F.satin)
      b.rod(at(.014,.39,.013),at(.057,.1,.014),.0016,steel,F.aluminium)
    }
    b.rod([x,y,z],[x,y,z+.019],.016,trim,F.satin,20)
    b.hoop([x,y,z+.02],.012,.002,steel,F.aluminium)
  }
}
function door(b:Batch,m:Model,s:number,accent:string){
  const y=m.eye,x=m.width*.407,suv=m.id===2
  const profile=[
    [-.021,-.171],[-.05,-.183],[-.057,-.217],[-.047,-.233],[-.056,-.249],
    [-.06,-.299],[-.047,-.322],[-.054,-.362],[-.127,-.398],[-.132,-.441],[-.056,-.494],[-.02,-.725]]
  const at=(z:number,j:number,d=0):Vec=>{
    const [dx,h]=profile[j]
    const reach=Math.exp(-((z-.027)**2)*9)
    return [s*(x+dx-d-.016*reach+.039*Math.exp(-((z+.48)**2)*37)),y+h+.016*z+.021*reach,z]
  }
  const groups:[number,number,string,number][]=[
    [0,3,charcoal,F.leather],[3,4,steel,F.aluminium],[4,5,suv?'#774633':trim,suv?F.wood:F.carbon],
    [5,6,black,F.satin],[6,8,suv?'#694232':charcoal,F.leather],[8,11,trim,F.leather]]
  for(const [a,k,color,f] of groups)b.grid(22,k-a,(u,v)=>at(mix(-.746,.69,u),Math.round(mix(a,k,v))),color,f)
  b.grid(24,1,(u,v)=>{
    const z=mix(-.746,.822,u),p=at(z,0)
    p[0]+=s*.068*v;p[1]+=.008*v
    return p
  },trim,F.leather)
  b.block([s*(x+.019),y-.522,.17],[.106,.646,1.686],trim,F.leather,unrotated,.041)
  for(const k of [1,8])line(b,curve(22,u=>at(mix(-.715,.611,u),k,.002)),.00124,accent,F.stitch)
  line(b,curve(20,u=>at(mix(-.685,.54,u),5,.002)),.0016,suv?'#85d6d5':accent,F.led)
  b.block([s*(x-.083),y-.303,-.215],[.035,.086,.214],black,F.satin,[.07,0,0],.016)
  line(b,[[s*(x-.124),y-.271,-.273],[s*(x-.135),y-.284,-.175],[s*(x-.106),y-.302,-.14]],.011,steel,F.aluminium)
  b.block([s*(x-.12),y-.383,-.104],[.046,.022,.15],trim,F.satin,[.173,0,0],.011)
  for(let j=0;j<3;j++)b.block([s*(x-.12),y-.362-j*.005,-.15+.039*j],[.034,.017,.026],graphite,F.satin,[.17,0,0],.004)
}
function binnacle(b:Batch,m:Model,accent:string){
  const {eye:y,seat:x}=m,flat=m.id===2
  const aspect=flat?.252:.224
  const arch=(u:number,v:number,offset=0):Vec=>{
    const w=u*2-1,rise=flat?.011:.045
    const h=rise*(1-w**4)-.035*w**12
    return [x+w*(aspect+.013*(1-v)),y-.155+h-.028*(1-v)+offset,-.783+.283*v+.018*(1-w*w)]
  }
  b.grid(40,10,(u,v)=>arch(u,v),charcoal,F.leather)
  b.grid(40,2,(u,v)=>arch(u,1,-.019*v),trim,F.leather)
  b.grid(40,3,(u,v)=>arch(u,v,-.019),black,F.plain)
  line(b,curve(32,u=>arch(u,.942,.001)),.00117,accent,F.stitch)
  line(b,curve(32,u=>arch(u,1,-.016)),.0021,graphite,F.satin)
  b.block([x,y-.252,-.572],[aspect*2,.211,.069],black,F.satin,[-.275,0,0],.031)
  const lip=(u:number,v:number,d=0):Vec=>[x+u,y-.247+v*.958+d*.28,-.526-v*.28+d*.958]
  const panelWidth=flat?.211:.185
  const profile=rounded([[-panelWidth,.075],[panelWidth,.075],[panelWidth,-.075],[-panelWidth,-.075]],.016,6)
  panel(b,lip,profile,graphite,F.satin,.014,[[1.06,-2],[1.035,.23],[1,0]])
  panel(b,lip,profile,steel,F.aluminium,.001,[[1.025,0],[1.017,1],[1.003,1]],false)
}
function chronometer(b:Batch,y:number){
  const z=-.705
  b.rod([0,y-.143,z-.12],[0,y-.143,z],.071,trim,F.leather,36,.054)
  b.hoop([0,y-.143,z+.003],.048,.0034,steel,F.aluminium,unrotated,48)
  b.rod([0,y-.143,z],[0,y-.143,z+.004],.044,black,F.plain,40)
  for(let i=0;i<36;i++){
    const a=i*TAU/36
    b.block([.038*Math.sin(a),y-.143+.038*Math.cos(a),z+.006],[.0018,i%3?.003:.008,.001],i%3?steel:alloy,F.led,[0,0,-a])
  }
  b.beam([0,y-.143,z+.008],[.014,y-.115,z+.008],.002,.002,'#ff6439',F.led)
  b.beam([0,y-.143,z+.008],[-.021,y-.151,z+.008],.003,.002,alloy,F.led)
  b.rod([0,y-.143,z+.008],[0,y-.143,z+.011],.004,steel,F.aluminium)
}
function tunnel(b:Batch,m:Model,accent:string){
  const y=m.eye
  const top=y-.461
  const side=Math.sign(m.seat)
  const suv=m.id===2
  b.block([0,top+.002,-.177],[.235,.057,.418],steel,F.aluminium,unrotated,.023)
  b.block([0,top+.014,-.177],[.224,.042,.408],suv?'#70402c':trim,suv?F.wood:F.carbon,unrotated,.015)
  b.block([0,top+.061,.183],[.224,.118,.397],charcoal,F.leather,unrotated,.032)
  for(const s of sides)line(b,[[s*.083,top+.119,.023],[s*.083,top+.121,.16],[s*.083,top+.119,.345]],.00127,accent,F.stitch,16)
  // Automatic transmission lever, mode wheel, parking brake and switches.
  const dx=side*.037
  b.block([dx,top+.037,-.221],[.101,.014,.176],black,F.satin,unrotated,.007)
  b.rod([dx,top+.04,-.214],[dx,top+.139,-.183],.033,trim,F.leather,20,.014)
  b.oval([dx,top+.138,-.184],[.031,.032,.057],steel,F.aluminium,[.12,0,0],20)
  b.oval([dx,top+.148,-.184],[.029,.026,.054],trim,F.leather,[.12,0,0],20)
  for(let i=0;i<4;i++)b.block([-dx*1.5,top+.041,-.292+i*.034],[.046,.014,.029],black,F.satin,unrotated,.005)
  b.rod([-dx,top+.036,-.079],[-dx,top+.064,-.079],.038,steel,F.aluminium,32)
  b.rod([-dx,top+.064,-.079],[-dx,top+.067,-.079],.032,trim,F.satin,32)
  b.block([dx*1.6,top+.044,-.083],[.042,.024,.047],black,F.satin,unrotated,.005)
  for(const s of sides){
    const x=m.seat+.085*s
    b.block([x,y-.708,-.429],[s<0?.106:.064,.033,s<0?.065:.135],steel,F.aluminium,[.73,0,0],.009)
    for(let i=-1;i<=1;i++)b.block([x+i*.017,y-.694,-.418],[.007,.005,s<0?.054:.12],seal,F.plain,[.73,0,0])
  }
}
export function dashboard(b:Batch,m:Model,accent:string){
  const y=m.eye,suv=m.id===2,gt=m.id===1,side=Math.sign(m.seat),w=m.width*.414
  const upper=[[0,-1.101,-.233],[.2,-.897,-.188],[.55,-.699,-.177],[.85,-.61,-.19],[.96,-.579,-.211],[1,-.577,-.232]]
  const at=(u:number,v:number):Vec=>{
    const t=u*2-1
    const rise=.036*Math.exp(-((t*w-m.seat)**2)*16)
    return [t*w,y+spline(upper,v,2)+.013*t*t+rise,spline(upper,v)+.059*t*t]
  }
  b.grid(48,16,at,charcoal,F.leather)
  for(const v of [.74,.8])line(b,curve(38,u=>at(u,v)),.0015,accent,F.stitch,54)
  b.block([0,y-.479,-.817],[w*2,.565,.412],trim,F.leather,unrotated,.071)
  const dash=(u:number,h:number,d=0):Vec=>{
    const t=u*2-1
    return [t*w,y+h+.022*t*t,-.587+.062*t*t+d]
  }
  b.grid(38,3,(u,v)=>dash(u,mix(-.517,-.21,v)),trim,F.leather)
  b.grid(38,5,(u,v)=>dash(u,mix(-.33,-.241,v),.004+Math.sin(Math.PI*v)*.006),suv?'#895538':graphite,suv?F.wood:F.carbon)
  for(const h of [-.235,-.334])line(b,curve(36,u=>dash(u,h,.007)),.004,suv?brass:steel,F.aluminium)
  line(b,curve(36,u=>dash(u,-.342,.008)),.0018,suv?'#97d9d2':accent,F.led)
  for(const s of sides){
    door(b,m,s,accent)
    vent(b,s*(w-.151),y-.265,-.478,m.id)
    for(let j=0;j<5;j++){
      const u=.5+s*(.17+.074*j)
      const p=at(u,.284)
      b.block([p[0],p[1]+.001,p[2]],[.084,.006,.046],black,F.plain,[-.078,0,0],.002)
    }
  }
  binnacle(b,m,accent)
  tunnel(b,m,accent)
  if(m.id===0)chronometer(b,y)
  // Curved center spine with recessed equipment, physical controls and a
  // separate illuminated display. Rotation is shared by the bezel and glass.
  const width=suv?.297:.244,height=width*.6
  const rot:Vec=[-.272,side*.213,0]
  const pos:Vec=[suv?-.01:.005*side,y-(suv?.252:.295),-.459]
  const atStack=(x:number,y:number,z:number):Vec=>
    new T.Vector3(x,y,z).applyEuler(new T.Euler(...rot,'YXZ')).add(new T.Vector3(...pos)).toArray()
  b.block(atStack(0,-.214,-.17),[width+.076,.533,.237],trim,F.leather,rot,.037)
  b.block(atStack(0,0,-.052),[width+.038,height+.04,.086],gt?graphite:steel,F.aluminium,rot,.016)
  b.block(atStack(0,0,-.023),[width+.034,height+.035,.044],black,F.satin,rot,.012)
  const row=-height*.5-.058
  b.block(atStack(0,row,-.008),[width+.016,.081,.059],black,F.satin,rot,.011)
  for(const s of sides){
    const x=s*(width*.5-.027)
    b.rod(atStack(x,row,.018),atStack(x,row,.048),.026,steel,F.aluminium,32)
    b.rod(atStack(x,row,.049),atStack(x,row,.052),.021,trim,F.satin,32)
    for(let i=0;i<20;i++){
      const a=i*TAU/20,u=x+Math.cos(a)*.026,v=row+Math.sin(a)*.026
      b.rod(atStack(u,v,.028),atStack(u,v,.046),.001,graphite,F.satin,4)
    }
    b.rod(atStack(x,row+.011,.053),atStack(x,row+.018,.053),.0013,alloy,F.led)
    for(let i=0;i<2;i++){
      const xx=s*(.027+.027*i)
      b.block(atStack(xx,row,.023),[.023,.032,.007],graphite,F.satin,rot,.003)
      b.block(atStack(xx,row+.006,.028),[.011,.003,.002],steel,F.led,rot)
    }
  }
  line(b,[atStack(-.009,row-.006,.03),atStack(0,row+.011,.03),atStack(.009,row-.006,.03),atStack(-.009,row-.006,.03)],.0018,'#f35034',F.led,6)
  return {pos,rot,width,height}
}
