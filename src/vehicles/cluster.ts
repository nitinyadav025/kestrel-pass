import {TAU,clamp,mix} from '../math'
import {canvasImage} from '../render/canvas'
import type {Vehicle} from '../sim/vehicle'

const white='#f5f4e9',orange='#ff592e',mint='#b4ead8'
export class Cluster {
  private readonly gauges=canvasImage(512,192,true)
  private readonly telemetry=canvasImage(320,192,true)
  readonly dials=this.gauges.texture
  readonly display=this.telemetry.texture
  private last=-Infinity
  private lastState=''
  constructor(private car:Vehicle){
    this.gauges.ctx.scale(.5,.5)
    this.telemetry.ctx.scale(.5,.5)
  }
  private dial(x:number,y:number,r:number,label:string,max:number,count:number,value:number,redline=false){
    const c=this.gauges.ctx
    const start=Math.PI*.746,arc=1.51*Math.PI
    c.fillStyle='#0d1116';c.strokeStyle='#68727b';c.lineWidth=6
    c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.stroke()
    c.strokeStyle='#384049';c.lineWidth=4
    c.beginPath();c.arc(x,y,r-9,start,start+arc);c.stroke()
    c.beginPath();c.arc(x,y,r-9,start,start+clamp(value/max)*arc);c.strokeStyle=redline?orange:mint;c.stroke()
    const p=(rad:number)=>[x+Math.cos(angle)*rad,y+Math.sin(angle)*rad]
    let angle=0
    for(let j=0;j<=count*5;j++){
      const f=j/(count*5),major=j%5===0
      angle=start+f*arc
      c.strokeStyle=c.fillStyle=redline&&f>.75?orange:white
      c.lineWidth=major?3.8:2
      const [x1,y1]=p(r-16),[x2,y2]=p(r-(major?33:24))
      c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()
      if(major){
        const point=p(r-53)
        c.font='bold '+(r>150?27:19)+'px sans-serif';c.textAlign='center'
        c.fillText(String(Math.round(max*f)),point[0],point[1]+7)
      }
    }
    c.font='bold 18px sans-serif';c.fillStyle=white;c.fillText(label,x,y+r*.543)
    angle=start+arc*clamp(value/max)
    const to=p(r-27),from=p(-r*.14)
    c.strokeStyle=orange;c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(from[0],from[1]);c.lineTo(to[0],to[1]);c.stroke()
    c.fillStyle='#c9ccd1';c.beginPath();c.arc(x,y,10,0,TAU);c.fill()
  }
  update(time:number,lights:boolean){
    if(time>=this.last&&time-this.last<.049)return
    this.last=time
    const car=this.car,{ctx:c}=this.gauges,{ctx:d}=this.telemetry
    const m=car.model,running=car.ignition!=='off',speed=Math.round(car.speed*3.6)
    const gear=running?(car.gear<0?'R':String(car.gear)):'P'
    const temp=Math.round((car.wheels[0].temperature+car.wheels[1].temperature)*.5)
    const state=[speed,gear,Math.round(car.rpm),temp,Math.floor(car.distance/5),lights].join('/')
    if(state===this.lastState)return
    this.lastState=state
    c.fillStyle='#070b0e';c.fillRect(0,0,1024,384)
    if(m.id===2){
      c.fillStyle='#122329';c.fillRect(7,118,1010,145)
      c.textAlign='center';c.fillStyle=white;c.font='700 151px sans-serif'
      c.fillText(String(speed),510,219)
      c.font='600 29px sans-serif';c.fillStyle=mint;c.fillText('KM / H',510,263)
      c.font='600 38px sans-serif'
      ;['P','R','N','D'].forEach((letter,i)=>{
        c.fillStyle=i===(!running?0:car.gear<0?1:3)?orange:'#7c898d'
        c.fillText(letter,418+i*62,312)
      })
      this.dial(172,191,148,'RPM  ×  1000',7,7,car.rpm*.001,true)
      this.dial(850,191,146,'FUEL  %',100,5,100-clamp(car.distance/600000)*100)
    }else{
      const red=Math.ceil(m.limit/1000)
      this.dial(512,191,181,'× 1000 RPM',red,red,car.rpm*.001,true)
      this.dial(198,192,132,'KM/H',320,8,speed)
      this.dial(826,192,132,'FUEL  %',100,5,running?97-clamp(car.distance/605000)*97:0)
      c.textAlign='center';c.fillStyle=white;c.font='italic 800 57px sans-serif';c.fillText(gear,512,254)
      c.fillStyle=mint;c.font='600 22px monospace';c.fillText((car.distance/1000).toFixed(2)+' km',198,353)
      if(lights)c.fillText('LIGHTS',835,353)
    }
    d.fillStyle='#0a1014';d.fillRect(0,0,640,384)
    d.fillStyle='#2a3235';d.fillRect(0,0,640,68)
    d.fillStyle=white;d.textAlign='left';d.font='italic 900 33px sans-serif'
    d.fillText(m.badge,22,47)
    d.textAlign='right';d.font='bold 23px sans-serif';d.fillStyle=running?mint:'#bbc3c2'
    d.fillText(running?'DRIVE DATA':'STANDBY',610,45)
    const data=[speed,Math.round(car.rpm),temp]
    const labels=['SPEED    KM/H','ENGINE    RPM','BRAKE    °C']
    for(let i=0;i<3;i++){
      const y=133+97*i
      d.fillStyle='#c6cfce';d.font='bold 30px sans-serif';d.textAlign='left';d.fillText(labels[i],24,y)
      d.textAlign='right';d.fillStyle=white;d.font='750 48px monospace'
      d.fillText(String(data[i]),612,y)
      d.fillStyle='#333c43';d.fillRect(26,y+18,588,12)
      d.fillStyle=i===2?(temp>425?'#ff3524':temp>190?'#ffad40':mint):i===1?orange:mint
      d.fillRect(26,y+18,mix(4,588,clamp(data[i]/[320,m.limit,840][i])),12)
    }
    this.display.needsUpdate=this.dials.needsUpdate=true
  }
}
