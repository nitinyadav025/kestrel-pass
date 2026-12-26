import {Batch} from './geometry'
import {board,wood,concrete,steel,lamp,windowPane,brick} from './furnish'

export const plans=[
 {name:'lookout',w:9,d:7,h:3.1,roof:2.6,wall:'#784f35',iron:'#344241',sign:9},
 {name:'mill',w:18,d:23,h:6.2,roof:3.1,wall:'#946946',iron:'#45413d',sign:5},
 {name:'barn',w:13,d:17,h:5.1,roof:4.1,wall:'#8d3627',iron:'#454c50',sign:10},
 {name:'shed',w:7,d:9,h:3.35,roof:1.66,wall:'#d5c599',iron:'#534a3e',sign:-1}
]
const spruce='#63402c',cream='#e6d8b6',charcoal='#282b2c'
export function building(type:number){
  const b=new Batch(),{w,d,h,roof,wall,iron,sign}=plans[type],slope=Math.atan2(roof,w*.5),r=Math.hypot(w*.5,roof)
  const trim=type===2?cream:'#4a352b'
  b.block([0,-.65,0],[w+.4,1.54,d+.4],'#8d877a',concrete)
  b.block([0,h*.5,0],[w,h,d],wall,type===3?brick:wood)
  for(let i=-w*.5;i<=w*.5;i+=.52)for(const side of [-1,1])b.block([i,h*.5,side*(d*.5+.026)],[.038,h,.056],wall,wood)
  for(const s of [-1,1]){
    const z=s*d*.5,x=s*w*.5
    b.quad([-w*.5,h,z],[w*.5,h,z],[0,h+roof,z],[-.001,h+roof,z],wall,wood)
    b.block([x*.5,h+roof*.5+.054,0],[r+1,.189,d+1.49],iron,steel,[0,0,-s*slope])
    for(let j=-d*.5-.53;j<d*.5+.53;j+=.735)b.block([x*.5,h+roof*.5+.165,j],[r+.96,.049,.043],iron,steel,[0,0,-s*slope])
    for(const side of [-1,1]){
      const face=(d*.5+.691)*side
      b.block([x*.5,h+roof*.5,face],[r+1.08,.29,.167],trim,wood,[0,0,-s*slope])
      b.block([x,h*.5,z],[.212,h,.19],trim,wood)
    }
    b.block([x,h-.31,0],[.224,.27,d+1.4],trim,wood)
    for(let j=-d*.5+.88;j<d*.5-.41;j+=2.74){
      const y=h*.645
      b.block([x,y,j],[.19,1.644,1.52],trim,wood)
      b.block([x+s*.107,y,j],[.02,1.391,1.299],'#222e33',windowPane)
      b.block([x+s*.124,y,j],[.038,1.412,.06],cream,wood)
      b.block([x+s*.124,y,j],[.038,.06,1.384],cream,wood)
    }
  }
  b.block([0,h+roof+.194,0],[.276,.166,d+1.52],iron,steel)
  b.block([w*.26,h+roof*.53,-d*.183],[.79,roof+1.44,.82],'#714237',brick)
  b.block([w*.26,h+roof+.74,-d*.183],[.891,.213,.946],charcoal,steel)
  const z=d*.5,door=type===1?6.35:type===2?4.68:1.71,top=h*.87
  b.block([0,top*.5,z+.107],[door,top,.24],trim,wood)
  b.block([0,top*.5,z+.235],[door-.22,top-.23,.04],charcoal,steel)
  for(const s of [-1,1]){
    const x=door*s*.248
    b.block([x,top*.5,z+.264],[door*.5-.16,top-.286,.05],type===1?'#342e28':wall,wood)
    b.beam([x-door*.222,.24,z+.33],[x+door*.222,top-.21,z+.33],.113,.123,trim,wood)
    b.beam([x+door*.222,.24,z+.33],[x-door*.222,top-.21,z+.33],.113,.123,trim,wood)
    b.block([s*w*.325,h*.564,z+.067],[1.88,1.69,.16],trim,wood)
    b.block([s*w*.325,h*.564,z+.161],[1.621,1.436,.043],'#152a31',windowPane)
    b.block([s*w*.325,h*.564,z+.19],[.051,1.5,.02],cream,wood)
    b.block([s*w*.325,h*.564,z+.19],[1.677,.044,.02],cream,wood)
    b.block([s*(door*.5+.22),top-.06,z+.225],[.12,.337,.133],'#ffdc89',lamp)
  }
  if(sign>=0)board(b,[0,h+.586,z+.132],Math.min(door+1,3.85),1.12,sign)
  if(type===0||type===3){
    b.block([0,.15,z+.94],[w+.36,.31,2.21],spruce,wood)
    b.block([0,2.827,z+1.044],[w+.9,.119,2.62],iron,steel,[.12,0,0])
    for(const s of [-1,1])for(const k of [.96,.35]){
      b.block([s*w*.5*k,1.44,z+1.91],[.171,2.75,.171],spruce,wood)
    }
    b.block([0,.064,z+2.322],[2.73,.163,.469],spruce,wood)
  }
  return b
}
export function logs(){
  const b=new Batch()
  for(let j=0;j<5;j++)for(let i=0;i<6-j;i++){
    const x=(i-2.5+j*.5)*.441,y=j*.389+.235,z=Math.sin(i+j*5)*.117
    b.rod([x,y,z-2.9],[x,y,z+2.9],.219,i%2?'#725039':'#543a29',wood,10)
    for(const s of [-1,1]){
      b.rod([x,y,z+s*2.9],[x,y,z+s*2.91],.199,'#c99b67',wood,9)
      b.rod([x,y,z+s*2.912],[x,y,z+s*2.916],.118,'#b0804f',wood,9)
    }
  }
  return b
}
