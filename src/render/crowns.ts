import * as T from 'three'
import {clamp,mix,seeded,TAU} from '../math'

// Each tree is drawn once, back to front, from irregular whorls and branching
// sprays. A summed area table bakes occlusion at twig and whole-crown scales.
export function crowns(){
  const w=384,h=768,W=w*4,H=h*3
  const pixels=new Uint8Array(W*H*4),random=seeded(5123)
  const colors=[
    [57,88,57],[41,75,59],[63,90,66],[78,98,63],[56,83,70],
    [186,121,48],[106,128,58],[194,157,60],
    [63,92,64],[54,86,74],[173,118,45],[100,137,56]
  ]
  for(let type=0;type<12;type++){
    const ox=type%4*w,oy=Math.floor(type/4)*h
    const hardwood=type>=5&&type<8||type>=10
    const [red,green,blue]=colors[type]
    const ink=(x:number,y:number,r:number,rr:number,gg:number,bb:number,aspect=1)=>{
      const x0=Math.max(1,Math.round(x-r)),x1=Math.min(w-2,Math.round(x+r))
      const y0=Math.max(1,Math.round(y-r*aspect)),y1=Math.min(h-2,Math.round(y+r*aspect))
      for(let k=y0;k<=y1;k++){
        const q=(k-y)/aspect
        for(let j=x0;j<=x1;j++){
          if((j-x)**2+q*q>r*r+.16)continue
          const i=((k+oy)*W+ox+j)*4
          pixels[i]=Math.min(255,rr);pixels[i+1]=Math.min(255,gg);pixels[i+2]=Math.min(255,bb);pixels[i+3]=255
        }
      }
    }
    const stem=(x:number,y:number,ex:number,ey:number,r:number,light:number)=>{
      const len=Math.ceil(Math.hypot(ex-x,ey-y))
      for(let j=0;j<len;j++){
        const f=j/len
        ink(mix(x,ex,f),mix(y,ey,f),r*(1-.62*f),76*light,61*light,48*light)
      }
    }
    const sprig=(x:number,y:number,l:number,dx:number,dy:number,shade:number,big:boolean)=>{
      const count=big?21:12
      for(let k=0;k<count;k++){
        const t=k/count,spread=(random()-.5)*l*(big?.84:.85)*(1-.74*t)
        const a=x+t*dx*l-spread*dy,b=y+t*dy*l+spread*dx+Math.sin(t*Math.PI)*l*.12
        const v=shade*(.52+random()*.89+t*.31)
        const radius=(hardwood?1.9:1.06)*(big?1.9:1)*(random()+.41)
        ink(a,b,radius,red*v,green*v,blue*v,hardwood?.96:1.21)
      }
    }
    function bough(x:number,y:number,dx:number,dy:number,shade:number,big=false){
      const length=Math.hypot(dx,dy),up=type===2?.07:type===1?-.19:-.066
      const curve=length*(up+(random()-.5)*.19)
      const steps=Math.max(8,Math.ceil(length/(big?3.4:2.5)))
      let px=x,py=y
      for(let j=0;j<=steps;j++){
        const t=j/steps,u=x+dx*t,v=y+dy*t+Math.sin(t*Math.PI)*curve
        stem(px,py,u,v,Math.max(.62,(big?4.4:1.41)*(1-t)),.74*shade)
        px=u;py=v
        if(t<.062)continue
        const l=(big?14:5)+(big?.063+random()*.085:.12+random()*.135)*length*(1-.76*t)
        for(const s of [-1,1]){
          const a=Math.atan2(dy,dx)+s*(.52+.74*random())
          sprig(u,v,l,Math.cos(a),Math.sin(a)+(type===1?-.4:.062),shade*(.86+random()*.32),big)
        }
      }
    }
    function limb(x:number,y:number,length:number,angle:number,level:number,bright:number){
      const ex=x+Math.cos(angle)*length,ey=y+Math.sin(angle)*length
      stem(x,y,ex,ey,level*.98+.36,.48+bright*.25)
      if(!level){
        for(let j=0;j<14;j++){
          const t=random()*TAU,rr=random()*24
          sprig(ex+Math.sin(t)*rr,ey+Math.cos(t)*rr,8,Math.cos(t),Math.sin(t),bright*(.79+random()*.58),false)
        }
      }else{
        for(let j=0;j<3;j++){
          let a=angle+(j-1)*.59+(random()-.5)*.66
          a+=.23*(Math.PI*.5-a)
          limb(ex,ey,length*(.52+random()*.214),a,level-1,bright*(.96+random()*.099))
        }
      }
    }
    if(type<8){
      const lean=(random()-.5)*23
      const center=(t:number)=>w*.5+lean*t+2.1*Math.sin(t*7)
      const bottom=[.085,.142,.265,.355,.116,.23,.312,.265][type]
      stem(center(0),2,center(.76),h*.76,6.5,.76)
      stem(center(.5),h*.5,center(1),h*.992,3.1,.84)
      if(!hardwood){
        const n=[39,51,35,31,53][type]
        for(let j=0;j<n;j++){
          const t=j/n,pts=5+Math.floor(random()*5)
          const y=h*mix(bottom,.976,t)
          const reach=(w*.432)*Math.pow(1-t,.64+type*.052)*clamp(.58+t*5,.48,1)
          const taper=type===3?.69+.46*Math.sin(3*t):1
          for(let k=0;k<pts;k++){
            const a=TAU*(k/pts+random()*.63)
            const spread=reach*(.44+random()*.64)*taper
            const dx=spread*Math.cos(a)
            const dy=spread*((type===1?-.31:type===3?.26:-.095)+.17*t+(random()-.5)*.35+.14*Math.sin(a))
            if(random()<.08+.15*(1-t))continue
            bough(center(t),y+(random()-.5)*12,dx,dy,(.91+t*.46)*(.66+random()*.6+.12*Math.cos(a)))
          }
        }
        for(const s of [-1,1])bough(center(1),h*.961,8*s,26,1.19)
        for(let j=0;j<24;j++)stem(center(0),j*7,center(0)+(random()-.5)*50,j*7+random()*22-7,.85,.71)
      }else{
        for(let k=0;k<16;k++){
          const y=h*(bottom+.18*random()),a=Math.PI*.5+(random()-.5)*2.12
          limb(center(.4),y,(89+random()*31)*(1-.57*Math.abs(Math.cos(a))),a,4,.57+.54*random())
        }
        limb(center(.65),h*.486,117,Math.PI*.5,4,1.25)
      }
    }else{
      stem(w*.5,4,w*.5,743,5,.5)
      for(let i=0;i<52;i++){
        const t=i/52
        bough(w*.5,6+t*693,(i%2?1:-1)*(.31+.65*random())*173*(1-.46*t),32+random()*65,.72+random()*.56,true)
      }
    }
    const integral=new Int32Array((w+1)*(h+1)),rw=w+1
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y+1)*rw+x+1,j=((y+oy)*W+ox+x)*4
      integral[i]=integral[i-rw]+integral[i-1]-integral[i-rw-1]+Number(pixels[j+3]>0)
    }
    function cover(x:number,y:number,r:number){
      const l=Math.max(0,x-r),right=Math.min(w,x+r+1),up=Math.min(h,y+2*r+1)
      return (integral[up*rw+right]-integral[up*rw+l]-integral[y*rw+right]+integral[y*rw+l])/((2*r+1)**2)
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=((y+oy)*W+ox+x)*4
      if(pixels[i+3]===0)continue
      const shade=1.43-.32*cover(x,y,6)-.36*cover(x,y,27)
      for(let k=0;k<3;k++)pixels[i+k]=Math.min(255,pixels[i+k]*shade)
    }
  }
  const map=new T.DataTexture(pixels,W,H,T.RGBAFormat)
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}
