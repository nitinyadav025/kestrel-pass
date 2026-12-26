import {mix,smooth} from '../math'
import type {Vec} from '../render/geometry'
import {Coachwork,F,alloy,curve,graphite,line,seal,sides,spline,trim} from './coachwork'

// Centerline of each roof. The windshield, painted roof, backlight and pillars
// share the same crown and rake rather than meeting at straight-edged planes.
export const sweeps=[
  [[-1.12,.81],[-.921,.929],[-.508,1.153],[-.23,1.264],[.043,1.307],[.26,1.309],[.54,1.282],
   [.833,1.207],[1.17,1.069],[1.565,.902]],
  [[-.924,.865],[-.762,.979],[-.34,1.259],[-.205,1.328],[.083,1.382],[.46,1.384],
   [.726,1.365],[.878,1.331],[1.27,1.179],[1.758,.984]],
  [[-1.208,1.247],[-1.073,1.392],[-.677,1.802],[-.57,1.881],[-.397,1.914],[.415,1.92],
   [1.686,1.905],[1.97,1.881],[2.121,1.824],[2.505,1.269]]
]
export function canopy(shape:Coachwork){
  const {body:b,glass:g,inside:inner,m,color,suv,gt,windows:[a,header,tail,d,base,w]}=shape
  const arch=sweeps[m.id]
  const taper=(z:number)=>smooth(a,header+.16,z)*(1-smooth(tail-.085,d,z))
  const edgeZ=(z:number)=>z+.096*(1-smooth(a,header+.24,z))-.097*smooth(tail,d,z)
  const baseX=(z:number)=>Math.max(shape.width(z)*.82,base-.022*Math.cos(z*2.26))
  const edgeX=(z:number)=>mix(baseX(edgeZ(z)),w+.012*Math.cos((z-.41)*2.3),taper(z))
  const belt=(z:number)=>shape.shoulder(z)-.002
  const edgeY=(z:number)=>{
    const dY=spline(arch,z)-belt(edgeZ(z))
    const crown=mix(.013,suv?.046:.064,smooth(0,.43,dY))
    return belt(edgeZ(z))+Math.max(0,dY-crown)
  }
  const cap=(u:number,z:number,lift=0):Vec=>{
    const t=u*2-1,center=spline(arch,z)
    const y=mix(center,edgeY(z),.65*t*t+.35*t**6)
    return [t*edgeX(z),y+lift,z+(edgeZ(z)-z)*t*t]
  }
  for(const [start,end] of [[a,header],[tail,d]]){
    const pane=(u:number,v:number,offset=0):Vec=>{
      const z=mix(start,end,v),p=cap(u,z)
      p[1]+=offset*.71;p[2]+=offset*(start===a?-.71:.71)
      return p
    }
    g.grid(28,18,pane,'#112328',start===a?F.windshield:F.glass)
    for(const top of [0,1]){
      b.grid(28,2,(u,v)=>pane(u,top?1-v*.041:.041*v,.003),seal,F.blackGlass)
      line(b,curve(20,u=>pane(u,top,.004)),.011,trim,F.satin,30)
    }
    for(const side of [0,1]){
      b.grid(3,16,(u,v)=>pane(side?1-u*.036:u*.036,v,.004),seal,F.blackGlass)
      line(b,curve(15,v=>pane(side?.991:.009,v,.003)),.009,seal)
    }
    if(start===a){
      shape.windshield=pane
      for(const u of gt?[.108,.519]:[.481,.892]){
        b.rod(pane(u,.016,.002),pane(u,.016,.03),.014,trim,F.satin,12,.01)
      }
    }else{
      for(let i=1;i<13;i++)line(b,curve(12,u=>pane(.048+.904*u,i/14,.001)),.00078,'#584335',F.satin,12)
      if(suv){
        line(b,curve(10,u=>pane(.36+.391*u,.93-.061*u,.022)),.013,trim,F.satin)
      }
    }
  }
  b.grid(28,20,(u,v)=>cap(u,mix(header,tail,v)),color,F.paint)
  // A separate headliner and padded A pillars hide the painted underside
  // of the shell from the driver's eye. Their edges follow the actual panes.
  const liner=shape.lining
  liner.grid(28,16,(u,v)=>cap(u,mix(header-.018,tail,v),-.026),'#1e2024',F.leather)
  line(liner,curve(28,u=>cap(u,header-.021,-.02)),.017,trim,F.leather)
  if(suv||gt){
    b.grid(26,14,(u,v)=>cap(.063+u*.874,mix(header+.05,tail-.106,v),.006),'#0e1a20',F.blackGlass)
    if(suv)line(b,curve(14,u=>cap(.063+u*.874,.47,.01)),.009,seal)
  }
  // Complete the cowl and parcel shelf out to the edges of the glass.
  for(const z of [a,d]){
    const ahead=z===a?-1:1
    b.grid(28,4,(u,v)=>{
      const p=cap(u,z),t=p[0]/shape.width(z)
      const q=shape.top(z+ahead*.139,t)
      return [mix(q[0],p[0],v),mix(q[1]-.003,p[1],v),mix(q[2],p[2],v)]
    },color,F.paint)
    inner.block([0,shape.shoulder(z)-.181,z-ahead*.15],[base*1.82,.106,.306],trim,F.plain,[0,0,0],.03)
  }
  for(const s of sides){
    const side=(z:number,v:number,offset=0):Vec=>{
      const k=edgeZ(z),shoulder=belt(k)
      const h=Math.max(0,edgeY(z)-shoulder)
      const bulge=(suv?.013:.025)*smooth(0,.38,h)*Math.sin(v*Math.PI)
      return [s*(mix(baseX(k),edgeX(z),v)+bulge+offset),shoulder+v*h,k]
    }
    const profile=(u:number,v:number,off=0)=>side(mix(a,d,u),v,off)
    line(liner,curve(17,t=>{
      const p=side(mix(a,header+.015,t),1,-.023)
      p[1]-=.016
      return p
    }),suv?.039:.029,'#272a2e',F.leather,24)
    line(liner,curve(13,t=>side(mix(header,tail,t),1,-.016)),.034,trim,F.leather)
    // A continuous painted sail panel rounds into the rear fender.
    const last=suv?.938:gt?.772:.792
    const daylight=(u:number,v:number,off=0):Vec=>{
      const top=.86+.036*Math.cos((u-.45)*3)-.066*smooth(.81,1,u)
      const f=mix(.056+.029*v,last-(suv?.016:.054)*v,u)
      return profile(f,mix(.048,top,v),off)
    }
    g.grid(36,8,daylight,'#152328',F.glass)
    for(const top of [0,1]){
      b.grid(36,4,(u,v)=>{
        const p=daylight(u,top)
        const k=mix(.056+.029*top,last-(suv?.016:.054)*top,u)
        const q=profile(k,top)
        return [mix(p[0],q[0],v)+s*.002,mix(p[1],q[1],v),mix(p[2],q[2],v)]
      },color,F.paint)
      line(b,curve(22,u=>daylight(u,top,.002)),.011,trim,F.blackGlass,28)
    }
    b.grid(8,14,(u,v)=>{
      const p=daylight(0,v)
      const q=profile(0,v)
      return [mix(q[0],p[0],u)+s*.005,mix(q[1],p[1],u),mix(q[2],p[2],u)]
    },color,F.paint)
    b.grid(16,13,(u,v)=>{
      const k=mix(last-(suv?.016:.054)*v,1,u)
      const p=profile(k,v)
      p[0]+=s*(.003+.031*Math.sin(u*Math.PI)*Math.sin(v*Math.PI))
      return p
    },color,F.paint)
    // Seal the ends of the side panes up to the painted rails.
    for(const e of [0,1]){
      const path=curve(10,v=>daylight(e,v,.005))
      line(b,path,suv?.012:.016,seal,F.satin)
    }
    line(b,curve(41,u=>profile(u,1,-.003)),suv?.023:.018,color,F.paint,54)
    line(b,curve(34,u=>profile(u,0)),.014,trim,F.satin,42)
    line(b,curve(34,u=>profile(u,0,.009)),.006,suv?alloy:graphite,suv?F.chrome:F.satin,42)
    const pillars=suv?[.404,.749]:[gt?.731:.72]
    for(const k of pillars){
      const width=suv?.036:.021
      b.grid(4,10,(u,v)=>daylight(k+width*(u-.5),v,.006),seal,F.blackGlass)
      line(b,curve(6,v=>daylight(k+width*.5,v,.009)),.003,seal)
    }
    if(suv){
      for(const z of [-.387,.682,1.816])b.block([s*.71,m.height-.014,z],[.058,.069,.181],trim,F.satin,[0,0,0],.022)
      line(b,[[s*.71,m.height,-.479],[s*.71,m.height+.023,-.335],[s*.71,m.height+.035,.8],
        [s*.71,m.height+.022,1.78],[s*.71,m.height-.02,1.936]],.021,alloy,F.chrome,23)
    }
  }
}

export function interior(shape:Coachwork){
  const {body:b,inside:proxy,suv,m,gt,lower}=shape
  const hide=suv?'#593e2c':gt?'#24252b':'#28292a',piping=suv?'#a27552':gt?'#a92733':'#757d64'
  for(const s of sides){
    const x=s*Math.abs(m.seat),y=m.eye
    b.block([x,y-.259,.444],[.464,.607,.163],hide,F.leather,[-.162,0,0],.078)
    b.block([x,y-.56,.177],[.481,.152,.52],hide,F.leather,[.053,0,0],.056)
    b.block([x,y+.016,.487],[.281,.225,.146],hide,F.leather,[-.11,0,0],.064)
    for(const k of sides){
      b.oval([x+k*.205,y-.282,.327],[.068,.298,.091],hide,F.leather,[-.173,0,-.047*k])
      b.rod([x+k*.079,y-.154,.474],[x+k*.079,y-.027,.479],.008,alloy,F.chrome)
      line(b,[[x+k*.12,y-.469,.299],[x+k*.124,y-.24,.358],[x+k*.115,y-.041,.386]],.004,piping,F.satin)
    }
    for(let k=-2;k<=2;k++){
      const px=x+.061*k
      line(b,[[px,y-.476,.289],[px,y-.492,.101],[px,y-.477,-.061]],.002,seal,F.seam,9)
      line(b,[[px,y-.461,.312],[px,y-.226,.356],[px,y-.04,.393]],.0019,seal,F.seam,9)
    }
    for(const k of sides)b.oval([x+k*.204,y-.496,.144],[.042,.055,.235],hide,F.leather,[.082,0,0])
    b.block([x-s*.245,y-.421,.231],[.024,.057,.054],trim,F.satin,[0,0,0],.007)
    b.block([x-s*.245,y-.391,.231],[.018,.007,.032],'#a6232b',F.satin)
    b.block([s*(Math.abs(x)+.285),y-.205,.453],[.009,.617,.045],trim,F.leather,[-.1,0,-s*.105])
    proxy.block([s*m.width*.382,shape.shoulder(0)-.225,.001],[.093,.316,1.47],hide,F.leather,[0,0,0],.055)
    if(suv||gt)b.block([x,y-.204,1.078],[.512,.53,.226],hide,F.leather,[-.117,0,0],.07)
    else b.rod([s*.663,.64,.812],[s*.473,1.152,.669],.024,'#444e49',F.satin)
  }
  b.block([0,lower+.077,.02],[m.width*.836,.156,m.wheelbase*.8],trim,F.plain)
  proxy.block([0,shape.shoulder(-.69)-.192,-.655],[m.width*.796,.245,.571],trim,F.leather,[0,0,0],.067)
  b.block([0,m.eye-.642,-.089],[.245,.363,.982],trim,F.leather,[0,0,0],.046)
  proxy.rod([m.seat,m.eye-.36,-.605],[m.seat,m.eye-.314,-.375],.061,seal)
  proxy.hoop([m.seat,m.eye-.314,-.375],.169,.022,trim,F.leather,[-.18,0,0],32)
  if(!suv&&!gt)b.rod([-.473,1.152,.669],[.473,1.152,.669],.024,'#444e49',F.satin)
}
