import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Motor,quiet} from '../src/audio/motor.js'

function run(m:Motor,sec:number){
  const l=new Float32Array(128),r=new Float32Array(128)
  let level=0,peak=0,side=0
  const blocks=Math.ceil(sec*48000/l.length)
  for(let j=0;j<blocks;j++){
    m.process(l,r)
    for(let i=0;i<l.length;i++){
      peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
      level+=l[i]*l[i]+r[i]*r[i]
      side+=Math.abs(l[i]-r[i])
    }
  }
  assert.ok(peak<1&&Number.isFinite(level),'samples stay finite and below full scale')
  return {rms:Math.sqrt(level/(blocks*l.length*2)),side,peak}
}

test('procedural powertrains crank, fire, produce stereo signals, and decay cleanly',()=>{
  const levels=new Set<number>()
  for(let id=0;id<3;id++){
    const m=new Motor(48000)
    assert.equal(run(m,.08).rms,0)
    const frame={...quiet,id,ignition:1,rpm:235,gear:1}
    m.set(frame)
    const starter=run(m,.45)
    assert.ok(starter.rms>.007)
    frame.ignition=2;frame.rpm=970
    m.set(frame)
    const idle=run(m,.4)
    assert.ok(idle.side>20&&idle.rms>.015)
    frame.rpm=6200;frame.throttle=1;frame.speed=50
    m.set(frame)
    const load=run(m,.45)
    assert.ok(load.rms>idle.rms&&load.peak<.98)
    levels.add(Math.round(load.rms*10000))
    frame.gear=2;frame.impact=1;frame.slip=1;frame.gravel=1;frame.nitro=1;frame.throttle=0
    m.set(frame);run(m,.32)
    m.set(quiet);run(m,1.35)
    assert.ok(run(m,.13).rms<.001)
  }
  assert.equal(levels.size,3)
})

test('cockpit filtering attenuates the same high RPM load',()=>{
  const engine=new Motor(48000),frame={...quiet,ignition:2,rpm:6010,throttle:1,speed:23}
  engine.set(frame);run(engine,.54)
  const out=run(engine,.23)
  frame.cabin=1;engine.set(frame);run(engine,.52)
  const inside=run(engine,.23)
  assert.ok(inside.rms>out.rms*.13&&inside.rms<out.rms*.83)
})
