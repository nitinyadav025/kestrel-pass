import {clamp,mix,smooth,TAU} from '../math'
import type {Model} from '../sim/models'
import type {Vec} from '../render/geometry'
import {Coachwork,F,alloy,curve,ellipse,graphite,line,panel,rounded,seal,sides,surfaceNormal,trim} from './coachwork'
import {canopy,interior} from './greenhouse'
import {front,rear} from './fascia'

export {F as finish} from './coachwork'

/** A complete body in the suspension's contact frame. Hard surfaces, glazing
 * and the cabin are separate batches to support dents and a true inside view. */
export class Shell extends Coachwork {
  constructor(m:Model,withAero=true){
    super(m)
    this.skin()
    this.underside()
    this.sides()
    canopy(this)
    front(this)
    rear(this,withAero)
    interior(this)
  }
  private skin(){
    const {body:b,color,lower,suv,m,length:l,windows:[a,,,d]}=this
    const zs=new Set<number>([a,d,-l,l])
    for(let i=1;i<64;i++)zs.add(l*(i/32-1))
    for(const k of this.keys)zs.add(k[0])
    for(const sign of sides)for(const t of [.0016,.006,.016,.034,.052,.064,.114,.166,.221,.269,.323,.37]){
      zs.add(sign*(l-t))
    }
    const hood=(z:number,t:number)=>this.top(z,t)
    for(const center of [this.front,this.rear]){
      for(let j=0;j<=32;j++)zs.add(center-Math.cos(j*Math.PI/32)*this.gap)
      for(const s of sides)for(const v of [.012,.025,.04])zs.add(center+s*(this.gap+v))
    }
    const all=[...zs].sort((x,y)=>x-y)
    // Stop the hood and deck at the glass. Leave an actual opening over the seats.
    for(const side of sides){
      for(const [z0,z1,t0] of [[-l,a,0],[a,d,.766],[d,l,0]]){
        const rows=all.filter(z=>z>=z0&&z<=z1)
        const cols=[0,.13,.24,.34,.415,.46,.495,.535,.57,.611,.66,.71,.766,.805,.835,.883,.925,.959,.982,.996,1].filter(t=>t>=t0)
        const z=(v:number)=>rows[Math.round(v*(rows.length-1))]
        const t=(u:number)=>side*cols[Math.round(u*(cols.length-1))]
        b.grid(cols.length-1,rows.length-1,(u,v)=>this.top(z(v),t(u)),color,t0?F.belt:F.paint,
          (u,v)=>surfaceNormal(hood,z(v),t(u)))
      }
      const levels=[0,.018,.054,.076,.102,.128,.164,.224,.321,.43,.561,.688,.8,.897,1.08]
      b.grid(all.length-1,levels.length-1,(u,v)=>{
        const z=all[Math.round(u*(all.length-1))],h=this.crown(z,1),low=this.archHeight(z)
        const i=Math.round(v*(levels.length-1))
        const depth=Math.min(levels[i],h-low)
        return this.flank(z,h-mix(depth,(h-low)*v,.31),side)
      },color,F.paint,(u,_,p)=>{
        const z=all[Math.round(u*(all.length-1))]
        return surfaceNormal((y,z)=>this.flank(z,y,side),p[1],z,side)
      })
      for(const axle of [this.front,this.rear]){
        const r=m.radius,gap=this.gap
        // Round, returned steel edges enclose the tire. Keep arch and liner concentric.
        const lip=(u:number,offset:number,thickness:number):Vec=>{
          const t=Math.PI*clamp((u-.1)/.8),ar=gap+thickness
          const ext=clamp((Math.abs(u-.5)-.4)*10)
          const z=axle-Math.cos(t)*(ar+ext*.04),y=r+Math.sin(t)*ar-(r-lower)*ext
          return this.flank(z,y,side,offset)
        }
        const bevel=suv?[[-.005,.064],[.006,.06],[.012,.014],[.007,0],[-.023,0]]:
          [[-.003,.034],[.004,.024],[.006,.008],[.003,.001],[-.015,0]]
        b.grid(50,bevel.length-1,(u,v)=>{
          const [x,t]=bevel[Math.round(v*(bevel.length-1))]
          return lip(u,x,t)
        },suv?'#272c31':color,suv?F.satin:F.paint)
        b.grid(50,5,(u,v)=>{
          const p=lip(u,-.009,0)
          p[0]=mix(p[0],side*.484,v)
          const roof=this.crown(p[2],Math.abs(p[0])/this.width(p[2]))
          p[1]=Math.min(p[1],roof-.032)
          return p
        },'#0b0c0e',F.plain)
        b.grid(26,1,(u,v)=>{
          const z=axle-gap*Math.cos(u*Math.PI)
          return [side*.49,mix(lower,Math.min(this.crown(z,.49/this.width(z))-.042,r+gap*Math.sin(u*Math.PI)),v),z]
        },seal)
      }
    }
    for(const dir of sides){
      const face=this.face(dir),z=dir*l,w=this.width(z)
      b.grid(64,20,(u,v)=>{
        const t=Math.sin((u-.5)*Math.PI),h=this.crown(z,t)
        return face(t*w,mix(h,lower,v),0)
      },color,F.paint,(_,__,p)=>surfaceNormal((x,y)=>face(x,y,0),p[0],p[1],dir))
    }
    for(const side of sides){
      const z0=-l+.074,z1=a-.012
      line(b,curve(24,t=>this.top(mix(z0,z1,t),side*(.457+.177*t-.024*Math.sin(t*Math.PI)),.002)),.0036)
      const zp=side*.634
      line(b,curve(8,t=>this.top(mix(z1,a-.009,t),zp*(1-t),.004)),.0046)
      line(b,curve(16,t=>this.top(z0-.015*(1-t*t),side*.457*t,.003)),.0036)
      line(b,curve(12,t=>this.top(mix(d+.009,l-.022,t),side*(.651+.028*t),.002)),.0035)
    }
  }
  private underside(){
    const {body:b,half:w,lower:y,front:f,rear:r,suv,m}=this
    b.block([0,y+.024,0],[w*1.24,.084,this.length*1.91],seal,F.satin)
    for(const axis of [f,r]){
      b.rod([-.782,m.radius,axis],[.782,m.radius,axis],.052,graphite,F.satin)
      b.oval([0,m.radius,axis],[.19,.119,.174],trim,F.satin)
      for(const side of sides){
        const hub=side*m.track*.44
        b.rod([hub,m.radius-.082,axis],[hub*.74,m.radius+.253,axis],.039,alloy,F.satin)
        for(const s of sides){
          b.rod([side*.46,y+.082,axis+s*.276],[hub,m.radius-.113,axis],.026,graphite,F.satin,8,.018)
        }
      }
    }
    for(const side of sides){
      const a=f+this.gap+.036,d=r-this.gap-.036
      const point=(z:number,k:number):Vec=>{
        const pts=[[.83,.083],[.935,.086],[.96,.048],[1.001,.014],[1.004,-.01],[.975,-.029],[.62,-.019]]
        const [x,v]=pts[k]
        const edge=smooth(.26,.49,Math.abs((z-a)/(d-a)-.5))
        return [side*w*(x-.024*(1-edge)),y+v+(k<2?.062*edge:0),z]
      }
      b.grid(22,6,(u,v)=>point(mix(a,d,u),Math.round(v*6)),suv?'#1e2328':'#202327',suv?F.satin:F.carbon)
      for(const z of [a,d])b.grid(1,5,(u,v)=>u?point(z,6):point(z,Math.round(v*5)),trim,F.satin)
      if(this.gt||suv){
        line(b,curve(12,t=>point(mix(a+.02,d-.02,t),3)),.0065,suv?alloy:'#c72934',suv?F.chrome:F.paint)
      }
      b.block([side*w*.78,y+.034,(a+d)*.5],[.27,.111,d-a],trim,F.plain)
      b.rod([side*.3,y+.036,r-.25],[side*.655,y+.055,this.length-.227],.048,'#605c55',F.satin)
    }
  }
  private sides(){
    const {body:b,lower,suv,gt,front,rear,gap,windows:[a]}=this
    for(const s of sides){
      const start=front+gap+.067,end=rear-gap-.037
      const y0=lower+.112
      const cut=(z:number,y:number,off=.002)=>this.flank(z,y,s,off)
      const door=(u:number,v:number)=>{
        const z=(u+v)*.5
        const h=this.crown(z,1)
        const outline=rounded([[u+.011,h+.04],[v+.029,h+.067],[v-.013,y0+.093,.065],[v-.074,y0,.054],
          [u+.086,y0,.043],[u+.016,y0+.076,.037]],.007,3)
        // Carry the door shut line over the shoulder to the window weather strip.
        const pts=outline.filter(p=>p[1]<h-.005).map(([z,y])=>cut(z,y,.004))
        const follow=(z:number)=>curve(10,t=>this.top(z,s*(1-.153*t*t),.003))
        const a=follow(u+.011),d=follow(v+.028)
        line(b,[...d.reverse(),...pts,...a],.0042,seal,F.seam,74)
        const hz=v-.138,hy=this.crown(hz,1)-.053
        panel(b,cut,ellipse(hz,hy,.103,.03),seal,F.seam,.006,[[1,0],[.97,1]])
        panel(b,cut,rounded([[hz-.097,hy+.017],[hz+.085,hy+.017],[hz+.09,hy-.012],[hz-.094,hy-.012]],.013),
          suv?alloy:this.color,suv?F.chrome:F.paint,.023,[[1,.22],[.97,.86],[.85,1]])
        line(b,[cut(hz+.041,hy+.012,.025),cut(hz+.042,hy-.012,.025)],.002)
      }
      const edge=gt?.852:suv?.35:.419
      door(Math.max(a+.004,start+.049),edge)
      if(suv)door(edge+.01,end+.014)
      if(!suv){
        const z=gt?start+.067:end-.043,y=gt?.569:.437
        const pts=gt?[[z-.079,y+.099],[z+.104,y+.075],[z+.025,y-.196],[z-.067,y-.07]]:
          [[z-.146,y+.057],[z+.047,y+.146],[z+.061,y-.099],[z-.044,y-.118]]
        panel(b,cut,rounded(pts,.043),trim,F.carbon,.019,[[1,-.22],[.97,1],[.78,.75]])
        panel(b,cut,rounded(pts,.043),seal,F.mesh,.021,[[.83,.9],[.81,1]])
        for(let j=0;j<3;j++){
          const h=y-.051+j*.051
          line(b,[cut(z-.061,h,.024),cut(z+.029,h+.013,.025)],.0063,gt?alloy:graphite,F.satin,4)
        }
      }
      if(s>0){
        const z=rear+(suv?.537:.544),y=this.crown(z,1)-.094
        const path=ellipse(z,y,.084,.086).map(([z,y])=>cut(z,y,.004))
        line(b,[...path,path[0]],.003)
      }
      this.mirror(s)
    }
  }
  private mirror(side:number){
    const {body:b,half,suv,windows:[a]}=this,z=a+(suv?.273:.263),y=this.shoulder(z)+(suv?.119:.098)
    const x=half*(suv?1.092:1.085),w=suv?.155:.141,h=suv?.094:.061
    const mount:Vec=[side*(half-.132),y-.133,z-.085],post:Vec=[side*(x-.063),y-.026,z]
    b.rod(mount,post,.035,trim,F.satin,12,.028)
    b.rod([mount[0],mount[1]+.046,mount[2]-.054],post,.025,trim,F.satin,9,.019)
    const shell=(u:number,v:number):Vec=>{
      const a=TAU*u,k=Math.cos(a),l=Math.sin(a)
      const s=Math.sqrt(Math.max(0,1-(1-v)**2))
      const dx=w*Math.sign(k)*Math.abs(k)**.71*s
      return [side*(x+dx),y+h*Math.sign(l)*Math.abs(l)**.74*s+dx*.108,z+.184*v-.105+dx*.181]
    }
    b.grid(32,9,(u,v)=>shell(u,v*.878),suv?trim:this.color,F.paint)
    b.grid(32,2,(u,v)=>shell(u,.866+v*.134),seal,F.satin)
    const glass=(u:number,v:number)=>{
      const p=shell(u,1);p[0]=mix(side*x,p[0],v*.927);p[1]=mix(y,p[1],v*.919);p[2]=mix(z+.08,p[2],v)+.002*(1-v)
      return p
    }
    const start=b.count
    b.grid(32,3,glass,alloy,F.mirror)
    // A rectangular field of view across the convex mirror, independent of
    // the radial tessellation used to round off the outer housing.
    for(let i=start;i<b.count;i++){
      const px=b.positions[i*3]-side*x,py=b.positions[i*3+1]-y
      b.coords[2*i]=.5+px/(w*1.85)
      b.coords[2*i+1]=.5+(py-side*px*.108)/(h*1.84)
    }
    line(b,curve(15,t=>shell(-.236+.283*t,.627+.094*t)),.005,'#f3ae72',F.signal)
  }
}
