import {clamp, mix} from '../math'

export interface Solid {
  x:number; z:number; hw:number; hl:number; cos:number; sin:number
  y:number; height:number; keys:number[]; active:boolean
}
export type Contact={depth:number,nx:number,nz:number,solid:Solid}
const key=(i:number,j:number)=>i*1024+j
const cell=(x:number)=>Math.floor(x/8)

export class Solids {
  private readonly grid=new Map<number,Solid[]>()
  private readonly hit:Contact={depth:0,nx:0,nz:0,solid:null!}
  count=0
  circle(x:number,z:number,r:number,y:number,h:number){
    return this.box(x,z,r*2,0,0,y,h)
  }
  box(x:number,z:number,width:number,length:number,yaw:number,y:number,height:number){
    const s:Solid={x,z,hw:width/2,hl:length/2,cos:1,sin:0,y,height,keys:[],active:true}
    this.move(s,x,z,yaw,y)
    this.count++
    return s
  }
  move(s:Solid,x:number,z:number,yaw:number,y:number){
    for(const k of s.keys){
      const list=this.grid.get(k)!
      list.splice(list.indexOf(s),1)
      if(!list.length)this.grid.delete(k)
    }
    s.keys.length=0;s.x=x;s.z=z;s.y=y;s.cos=Math.cos(yaw);s.sin=Math.sin(yaw)
    const w=s.hl?Math.abs(s.cos)*s.hw+Math.abs(s.sin)*s.hl:s.hw
    const l=s.hl?Math.abs(s.sin)*s.hw+Math.abs(s.cos)*s.hl:s.hw
    for(let i=cell(x-w);i<=cell(x+w);i++)for(let j=cell(z-l);j<=cell(z+l);j++){
      const k=key(i,j)
      let list=this.grid.get(k)
      if(!list) this.grid.set(k,list=[])
      list.push(s);s.keys.push(k)
    }
  }
  /** Returns a borrowed contact, valid until the next query on this grid. */
  contact(x:number,z:number,r:number,ignore?:Solid,y?:number):Contact|null{
    const hit=this.hit
    hit.depth=0
    for(let i=cell(x-r);i<=cell(x+r);i++)for(let j=cell(z-r);j<=cell(z+r);j++){
      const list=this.grid.get(key(i,j))
      if(!list)continue
      for(let k=0;k<list.length;k++){
        const s=list[k]
        if(!s.active||s===ignore||(y!==undefined&&(y-r>s.y+s.height||y+r<s.y)))continue
        const dx=x-s.x,dz=z-s.z
        let nx:number,nz:number,depth:number
        if(!s.hl){
          const dist=dx*dx+dz*dz
          if(dist>=(s.hw+r)**2)continue
          const d=Math.sqrt(dist)
          nx=d?dx/d:1;nz=d?dz/d:0;depth=s.hw+r-d
        }else{
          const u=dx*s.cos+dz*s.sin,v=dz*s.cos-dx*s.sin
          if(Math.abs(u)>=s.hw+r||Math.abs(v)>=s.hl+r)continue
          const a=u-clamp(u,-s.hw,s.hw),b=v-clamp(v,-s.hl,s.hl)
          if(a||b){
            const d=Math.sqrt(a*a+b*b)
            nx=(a*s.cos-b*s.sin)/d;nz=(a*s.sin+b*s.cos)/d;depth=r-d
          }else if(s.hw-Math.abs(u)<s.hl-Math.abs(v)){
            const side=u<0?-1:1
            nx=side*s.cos;nz=side*s.sin;depth=r+s.hw-Math.abs(u)
          }else{
            const side=v<0?-1:1
            nx=-side*s.sin;nz=side*s.cos;depth=r+s.hl-Math.abs(v)
          }
        }
        if(depth>hit.depth){hit.depth=depth;hit.nx=nx;hit.nz=nz;hit.solid=s}
      }
    }
    return hit.depth>0?hit:null
  }
  sweep(x:number,y:number,z:number,ex:number,ey:number,ez:number,r:number,ignore?:Solid){
    const n=Math.max(1,Math.ceil(Math.hypot(ex-x,ey-y,ez-z)/r))
    for(let i=1;i<=n;i++){
      const t=i/n
      if(this.contact(mix(x,ex,t),mix(z,ez,t),r,ignore,mix(y,ey,t)))return (i-1)/n
    }
    return 1
  }
}
