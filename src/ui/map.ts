import {TAU, clamp} from '../math'
import {elevation, type RoadNetwork} from '../world/roads'
import type {Game} from '../sim/game'

const north=-990,south=705,west=-988,east=1090
const cx=(west+east)/2,cz=(north+south)/2
export const routes=['#ffac64','#dcba88','#a0dfc2','#bedbf6','#ff9691']
const ink='#11201f',white='#f5f5eb'
const terrainSize=3072
function atlas(){
  const canvas=document.createElement('canvas'),n=768
  canvas.width=canvas.height=n
  const g=canvas.getContext('2d')!,image=g.createImageData(n,n),a=image.data
  const h=(i:number,j:number)=>{
    const x=cx+(i/n-.5)*terrainSize,z=cz+(j/n-.5)*terrainSize
    return elevation(x,z)+2.4*Math.cos(x*.034+z*.013)+1.6*Math.sin(z*.058)-1.1*Math.cos(z*.023-x*.036)
  }
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const y=h(i,j),k=(j*n+i)*4
    const grad=h(i+1,j+1)-y,contour=Math.abs(y/6-Math.round(y/6))
    const l=clamp(grad*3,-10,13)+clamp(y/4,-6,24)+(contour<.032?11:0)+(i%50===0||j%50===0?5:0)
    a[k]=21+l;a[k+1]=39+l;a[k+2]=38+l*.9;a[k+3]=255
  }
  g.putImageData(image,0,0)
  return canvas
}
function arrow(c:CanvasRenderingContext2D,x:number,y:number,angle:number,r:number){
  c.save();c.translate(x,y);c.rotate(angle)
  c.beginPath();c.moveTo(0,-r);c.lineTo(.69*r,.78*r);c.lineTo(0,.52*r);c.lineTo(-.69*r,.78*r);c.closePath()
  c.fillStyle='#ff804d';c.lineWidth=4;c.strokeStyle=ink;c.lineJoin='round';c.stroke()
  c.lineWidth=1.6;c.strokeStyle=white;c.fill();c.stroke();c.restore()
}
function blip(c:CanvasRenderingContext2D,x:number,y:number,r:number,tone:string){
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=tone;c.fill()
  c.lineWidth=2;c.strokeStyle=ink;c.stroke()
}
export function mapScale(w:number,h:number){return Math.min(w/(east-west),h/(south-north))*.95}
export function mapPoint(w:number,h:number,x:number,y:number){
  const s=mapScale(w,h)
  return {x:cx+(x-w*.5)/s,z:cz+(y-h*.5)/s}
}
export class SurveyMap {
  private readonly base=atlas()
  private readonly paths:Path2D[]
  private last=[Infinity,Infinity,Infinity,0]
  constructor(private readonly roads:RoadNetwork){
    this.paths=roads.routes.map(road=>{
      const path=new Path2D()
      for(const p of road.points)path.lineTo(p.x,p.z)
      return path
    })
  }
  private paint(c:CanvasRenderingContext2D,s:number,mini:boolean){
    c.fillStyle=ink;c.fillRect(-5000,-5000,10000,10000)
    c.drawImage(this.base,cx-terrainSize/2,cz-terrainSize/2,terrainSize,terrainSize)
    c.lineCap=c.lineJoin='round'
    c.fillStyle='#2b5059'
    c.fillRect(-180,375,360,153)
    for(const outline of [true,false])for(let i=0;i<this.paths.length;i++){
      c.lineWidth=(outline?mini?6:7:mini?3:3.5)/s
      c.strokeStyle=outline?'#091713':routes[i]
      c.setLineDash(i===1&&!outline?[4/s,3/s]:[])
      c.stroke(this.paths[i])
    }
    c.setLineDash([])
    if(mini){
      c.fillStyle='#4d5e58';c.fillRect(-20,-4,40,20)
      c.strokeStyle='#a0b1a8';c.lineWidth=.95/s;c.strokeRect(-20,-4,40,20)
    }
  }
  private context(canvas:HTMLCanvasElement){
    const c=canvas.getContext('2d')!,w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(3,devicePixelRatio)
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
    }
    c.setTransform(d,0,0,d,0,0)
    return {c,w,h}
  }
  dial(canvas:HTMLCanvasElement,game:Game){
    const {x,z,yaw}=game.view,width=canvas.clientWidth
    if(!width)return
    const [lx,lz,la,lw]=this.last
    if(Math.abs(x-lx)+Math.abs(z-lz)<.18&&Math.abs(yaw-la)<.004&&lw===width)return
    this.last=[x,z,yaw,width]
    const {c,w}=this.context(canvas),r=w/2,s=r/(game.active?127:92)
    c.save();c.clearRect(0,0,w,w)
    c.translate(r,r);c.beginPath();c.arc(0,0,r,0,TAU);c.clip()
    c.fillStyle='rgba(8,19,19,.9)';c.fillRect(-r,-r,w,w)
    c.save();c.beginPath();c.arc(0,0,r*.816,0,TAU);c.clip()
    c.rotate(-yaw);c.scale(s,s);c.translate(-x,-z)
    this.paint(c,s,true)
    for(const car of game.cars)if(car!==game.active)blip(c,car.pose.x,car.pose.z,3.2/s,white)
    c.restore()
    c.strokeStyle='#a8bfaa77';c.lineWidth=1
    c.beginPath();c.arc(0,0,r*.816,0,TAU);c.stroke()
    for(let i=0;i<48;i++){
      if(!i)continue
      c.save();c.rotate(i*TAU/48-yaw)
      c.beginPath();c.moveTo(0,-r*.866);c.lineTo(0,-r*(i%6?.896:.943))
      c.strokeStyle=i%6?'#c6d5cd8c':white;c.stroke();c.restore()
    }
    c.fillStyle=white;c.font='800 '+Math.max(10,r*.139)+'px Adwaita,sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.fillText('N',-r*.905*Math.sin(yaw),-r*.905*Math.cos(yaw))
    arrow(c,0,0,0,Math.max(7,r*.135))
    c.restore()
  }
  full(canvas:HTMLCanvasElement,game:Game){
    const {c,w,h}=this.context(canvas)
    if(!w||!h)return
    const s=mapScale(w,h),px=(x:number)=>w/2+(x-cx)*s,py=(z:number)=>h/2+(z-cz)*s
    c.save()
    c.translate(px(0),py(0));c.scale(s,s)
    this.paint(c,s,false);c.restore()
    c.font='700 '+clamp(w*.022,11,16)+'px Adwaita,sans-serif'
    c.lineJoin='round';c.textBaseline='middle'
    for(const r of this.roads.routes){
      const p=r.start,x=px(p.x),y=py(p.z)
      const align=r.id===3?-1:1
      c.textAlign=align<0?'right':'left'
      c.lineWidth=4;c.strokeStyle=ink;c.strokeText(r.name,x+align*11,y-13)
      c.fillStyle=white;c.fillText(r.name,x+align*11,y-13)
      blip(c,x,y,5,routes[r.id])
    }
    for(const car of game.cars)if(car!==game.active)blip(c,px(car.pose.x),py(car.pose.z),4,white)
    const {x,z,yaw}=game.view
    arrow(c,px(x),py(z),yaw,11)
  }
}
