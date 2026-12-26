import {seeded,noise,smooth,TAU} from '../math'
import {onQuay,type RoadNetwork} from './roads'
import type {Solids} from './solids'
export type Tree={x:number,z:number,y:number,height:number,width:number,species:number,angle:number,light:number,phase:number}
export const cellSize=64
export const groveKey=(x:number,z:number)=>x*256+z
export class Woodland {
  readonly cells=new Map<number,Tree[]>()
  readonly shade=new Uint8Array(1536*1536)
  count=0
  constructor(net:RoadNetwork,solids:Solids){
    const random=seeded(118207)
    const plant=(x:number,z:number,height:number,species:number,width=height*(species>4?.615:.282))=>{
      const hit=net.terrain(x,z)
      if(onQuay(x,z)||hit.groundOffset<2.6||solids.contact(x,z,1.35))return
      const y=hit.y
      const k=groveKey(Math.floor(x/cellSize),Math.floor(z/cellSize))
      let list=this.cells.get(k)
      if(!list)this.cells.set(k,list=[])
      list.push({x,y:y-.28,z,height,width,species,angle:random()*TAU,light:.68+random()*.54,phase:random()})
      solids.circle(x,z,height*(species>4?.016:.011),y,height*.83)
      this.count++
      const cx=(x+1280)*.6,cz=(z+1152)*.6,rad=(width*.61+1)*.6
      for(let v=Math.floor(cz-rad);v<=cz+rad;v++)for(let u=Math.floor(cx-rad);u<=cx+rad;u++){
        if(u<0||v<0||u>=1536||v>=1536)continue
        const d=((u-cx)**2+(v-cz)**2)/(rad*rad)
        if(d<1){
          const i=v*1536+u
          this.shade[i]=Math.min(255,this.shade[i]+178*(1-d)**2+54*(1-d))
        }
      }
    }
    for(const [x,z,h,sp] of [
      [-17,-10,31,2],[-13,-9,26,0],[-10,-12,22,1],[-7.8,-7.8,18,3],[-4,-15,23,2],
      [4.8,-11.6,17,5],[10.7,-10,25,2],[14,-9,29,1],[8.6,-18,26,3],[16,-16,32,0],
      [-9,-19,16,5],[13,-20,22,3],[-5.5,-25,28,0],[-13.6,-2.3,18,7],
      [21,6,26,3],[-21,2,24,2],[20.5,11,23,1]
    ])plant(x,z,h,sp)
    for(let j=-206;j<=169;j++)for(let i=-223;i<=222;i++){
      const x=(i+random()*.84)*5.42,z=(j+random()*.84)*5.42
      if(Math.abs(x)<21&&z>-20&&z<26||z<0&&z> -154&&Math.abs(x)<3.1-z*.09)continue
      const forest=1-smooth(55,240,z)
      const high=smooth(335,868,x)*smooth(120,640,-z)
      const density=noise(x*.012,z*.012)
      const chance=.027+forest*(.178+density*.59)*(1-.74*high)
      if(random()>chance)continue
      const hit=net.terrain(x,z)
      if(hit.groundOffset<2+random()*3||z>123&&hit.groundOffset>42&&density<.74)continue
      const broad=random()<(hit.route===1?.33:z>136?.55:.064)
      const species=broad?5+Math.floor(random()*3):Math.floor(random()*5)
      const height=(broad?9+random()*11:13+random()*21)*(1-.39*high)*(.73+.39*density)
      plant(x,z,height,species,height*(broad?.55+random()*.21:.224+random()*.141))
    }
  }
}
