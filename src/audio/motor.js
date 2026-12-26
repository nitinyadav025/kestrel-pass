// This file deliberately has no DOM or module dependencies. The exact same kernel
// runs in the browser audio thread, the synchronous fallback and the DSP tests.
const tau = 2*Math.PI
const profiles = [
  { order:[1,6,2,4,3,5], banks:[-1,-1,-1,1,1,1], harmonic:[.88,.4,.21,.13,.075], pipe:3.74, exhaust:175, intake:747, turbo:.12 },
  { order:[1,2,3,4,5,6], banks:[-1,1,-1,1,-1,1], harmonic:[.71,.55,.32,.28,.11], pipe:4.53, exhaust:211, intake:936, turbo:1 },
  { order:[1,8,7,2,6,5,4,3], banks:[-1,1,-1,1,-1,1,-1,1], harmonic:[.87,.2,.12,.07,.037], pipe:6.72, exhaust:128, intake:518, turbo:0 }
]
const strengths=[1.19,.918,1,.938,1.113,.951,.89,1.037]
const saturate=x=>Math.min(1,Math.max(0,x))
const soft=x=>x/(1+Math.abs(x))
export const quiet={id:0,ignition:0,rpm:0,speed:0,gear:1,throttle:0,slip:0,gravel:0,wet:0,impact:0,nitro:0,cabin:0,echo:0,rain:0}

// Constant peak gain bandpass, transposed direct form II.
class Chamber {
  constructor(rate,hz,q){
    this.rate=rate;this.z1=this.z2=0
    this.tune(hz,q)
  }
  tune(hz,q){
    const w=tau*hz/this.rate, a=Math.sin(w)*.5/q
    this.b=a/(1+a);this.a1=-2*Math.cos(w)/(1+a);this.a2=(1-a)/(1+a)
  }
  run(x){
    const y=x*this.b+this.z1
    this.z1=this.z2-this.a1*y
    this.z2=-x*this.b-this.a2*y
    return y
  }
}
class Echo {
  constructor(rate,ms){
    this.buf=new Float32Array(Math.floor(rate*ms*.001))
    this.idx=0
  }
  push(x,feedback){
    const y=this.buf[this.idx]
    this.buf[this.idx]=x+y*feedback
    if(++this.idx>=this.buf.length)this.idx=0
    return y
  }
}

class Bank {
  constructor(rate,side){
    this.rate=rate;this.side=side
    this.rumble=new Chamber(rate,78+side*6,.7)
    this.collector=new Chamber(rate,180,1.4)
    this.block=new Chamber(rate,388+side*23,1.08)
    this.intake=new Chamber(rate,920,1.31)
    this.valve=new Chamber(rate,2400+side*220,1.02)
    this.slap=new Echo(rate,71+side*19)
    this.tube=profiles.map(p=>new Echo(rate,p.pipe+side*.29))
    this.lp=this.pulse=0
    this.select(0)
  }
  select(id){
    const p=profiles[id]
    this.tail=this.tube[id]
    this.collector.tune(p.exhaust+this.side*7,1.16)
    this.intake.tune(p.intake+this.side*40,1.42)
  }
  burn(wave,pop,hiss,rev,load){
    this.pulse*=.969
    const fire=this.pulse+.275*wave
    const dry=fire+pop
    const pipe=this.tail.push(dry,.405)
    const bass=this.rumble.run(dry+.65*pipe)
    const mids=this.collector.run(dry-.37*pipe+wave*.41)
    const crank=this.block.run(dry*.7+.29*wave+hiss*.22)
    const breath=this.intake.run(dry+(.35+load)*hiss)
    const metal=this.valve.run(this.pulse+hiss*.39)
    return .33*bass+.642*mids+.214*crank+.193*wave+.25*breath*load+.21*metal*rev+.08*pipe
  }
  out(motor,track,cabin,echo){
    const all=track+motor+.32*echo*this.slap.push(motor,.177)
    this.lp+=.137*(all-this.lp)
    return soft(all*(1-cabin*.93)+this.lp*cabin*.62)
  }
}
export class Motor{
  constructor(rate){
    this.rate=rate;this.frame={...quiet}
    this.left=new Bank(rate,-1);this.right=new Bank(rate,1)
    this.squeal=new Chamber(rate,1270,6.5)
    this.whine=new Chamber(rate,2050,3.5)
    this.wind=new Chamber(rate,362,.44)
    this.grit=new Chamber(rate,3169,7.8)
    this.rumble=new Chamber(rate,93,.81)
    this.rain=new Chamber(rate,2853,.59)
    this.rpm=this.rev=this.power=this.starter=this.speed=this.load=this.turbo=0
    this.crank=this.turbine=this.cabin=this.firing=this.air=0
    this.impact=this.cut=this.thump=this.pop=this.blowoff=this.pebbles=this.screech=0
    this.rand=341887
    this.slew=1-Math.exp(-52/rate)
    this.slow=1-Math.exp(-10/rate)
    this.quick=1-Math.exp(-108/rate)
    this.fall=1-Math.exp(-4.8/rate)
  }
  set(frame){
    const last=this.frame
    if(frame.id!==last.id){
      this.left.select(frame.id)
      this.right.select(frame.id)
    }
    if(frame.gear!==last.gear&&last.ignition===2&&frame.ignition===2){
      this.cut=1;this.thump=.77
      if(frame.rpm>2450)this.pop=1
    }
    if(last.throttle>.62&&frame.throttle<.29&&frame.rpm>2650){
      this.blowoff=this.turbo*profiles[frame.id].turbo
      this.pop=.53
    }
    if(frame.ignition===2&&last.ignition===1)this.thump=.44
    this.impact=Math.max(this.impact,frame.impact)
    // The fallback reuses the incoming object between animation frames.
    Object.assign(this.frame,frame)
  }
  noise(){
    this.rand=(Math.imul(this.rand,1664525)+1013904223)>>>0
    return this.rand/2147483648-1
  }
  process(l,r){
    const f=this.frame,p=profiles[f.id],h=p.harmonic,n=p.order.length,dt=1/this.rate
    const running=+(f.ignition===2),starter=+(f.ignition===1)
    const rpmTarget=Math.max(0,Math.min(9200,f.rpm))
    const airSpeed=saturate(f.speed/65)
    const tone=1210+this.speed*4.3+this.screech*214
    this.squeal.tune(tone,10)
    const left=this.left,right=this.right
    for(let i=0;i<l.length;i++){
      const a=this.noise(),b=this.noise()
      this.power+=(running-this.power)*this.slew
      this.starter+=(starter-this.starter)*this.quick
      this.rpm+=(rpmTarget-this.rpm)*this.slew
      this.speed+=(f.speed-this.speed)*this.slew
      this.load+=(f.throttle-this.load)*this.slew
      this.screech+=(f.slip-this.screech)*this.slew
      this.cabin+=(f.cabin-this.cabin)*this.slow
      this.rev=saturate(this.rpm/7600)
      this.turbo+=(this.load*this.rev-this.turbo)*this.fall
      this.turbine+=tau*(682+this.turbo*2208)*dt
      if(this.turbine>tau)this.turbine-=tau
      // One revolution of this phase represents the complete four-stroke cycle.
      this.crank+=this.rpm*dt/120
      if(this.crank>=1)this.crank-=1
      const next=Math.floor(this.crank*n)
      if(next!==this.firing){
        this.firing=next
        const cylinder=p.order[next]-1
        const impulse=strengths[cylinder]*(1+a*.065)*this.power
        const side=p.banks[cylinder]
        left.pulse+=impulse*(side===-1?1:.31)
        right.pulse+=impulse*(side===1?1:.31)
      }
      const ang=this.crank*tau*n
      const y=Math.sin(ang),z=Math.cos(ang)
      const y2=2*y*z,y3=2*y2*z-y,y4=2*y3*z-y2,y5=2*y4*z-y3
      const wave=(h[0]*y+h[1]*y2+h[2]*y3+h[3]*y4+h[4]*y5)*this.power
      const uneven=Math.sin(this.crank*tau*(f.id===2?2:3))*this.power
      const pop=this.pop*a*3.1
      const gain=(.38+this.load*.39+this.rev*.22+f.nitro*.16)*(1-.74*this.cut)
      const motorL=left.burn(wave+.258*uneven,pop,a*this.power,this.rev,this.load)
      const motorR=right.burn(wave-.258*uneven,pop,b*this.power,this.rev,this.load)
      const crank=this.starter*(.091*Math.sin(24*ang)+.103*b)*(.62+.38*y)
      const spool=p.turbo*this.turbo*(.041*Math.sin(this.turbine)+.069*b)
      const hiss=(this.blowoff*(.7+.3*Math.cos(this.blowoff*81))+.41*f.nitro)*this.whine.run(a)*.65
      const body=this.rumble.run((this.impact*3+this.thump)*a)
      const transient=.75*body+this.impact*.186*b+this.pop*.074*a
      const squeal=this.squeal.run(b)*this.screech*.74*(1-.57*f.gravel)
      this.air+=dt
      if(this.air>60)this.air-=60
      const rush=this.wind.run(a)*(.53+.069*Math.sin(this.air*4.4))*airSpeed*airSpeed
      const tires=(.006+.062*f.wet+.067*f.gravel)*airSpeed
      if(a>1-f.gravel*airSpeed*.022)this.pebbles=Math.max(.08,Math.abs(b))
      const grit=this.grit.run(this.pebbles*b)*.7
      const rain=this.rain.run(a)*.047*f.rain
      const sound=crank+spool+hiss+transient+rain
      l[i]=left.out(motorL*gain+sound,tires*a+grit+1.1*rush+squeal,this.cabin,f.echo)
      r[i]=right.out(motorR*gain+sound,tires*b+.55*grit+.9*rush+squeal*.89,this.cabin,f.echo)
      this.cut*=1-this.slow*1.78;this.thump*=1-this.slow*1.62
      this.pop*=1-this.slew*.75;this.blowoff*=1-this.fall
      this.impact*=1-this.slow;this.pebbles*=1-this.quick
    }
  }
}
