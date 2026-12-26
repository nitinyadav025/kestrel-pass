import test from 'node:test'
import assert from 'node:assert/strict'
import {Vehicle, fixedStep, emptyInput} from '../src/sim/vehicle'
import {fleet} from '../src/sim/models'
import {sampleBuffer, type Ground} from '../src/world/roads'
import {Solids} from '../src/world/solids'
const flat:Ground={sample(x,z,out=sampleBuffer()){
  out.x=x;out.z=z;out.roadX=x;out.roadZ=z;return out
}}
const run=(car:Vehicle,t:number,input:Partial<typeof emptyInput>={})=>{
  const controls={...emptyInput,...input}
  for(let i=0;i<Math.round(t/fixedStep);i++)car.step(controls)
}
test('entering leaves ignition off, the starter takes time and idle stays planted',()=>{
  for(const model of fleet){
    const car=new Vehicle(model,flat,new Solids())
    run(car,1,{throttle:1})
    assert.equal(car.rpm,0)
    assert.ok(car.ignite())
    run(car,.45)
    assert.equal(car.ignition,'crank')
    run(car,10)
    assert.equal(car.ignition,'running')
    assert.ok(Math.abs(car.rpm-model.idle)<12)
    assert.ok(Math.abs(car.pose.y)<.01&&Math.abs(car.pose.z)<.01)
    run(car,2,{throttle:1,brake:1})
    assert.ok(car.rpm>model.limit*.92)
    assert.ok(car.speed<.03)
  }
})
test('each powertrain reaches 100 and 200 km/h with ordered shifts and no stationary creep',()=>{
  for(const model of fleet){
    const car=new Vehicle(model,flat,new Solids())
    car.ignite();run(car,1)
    let hundred=0,twoHundred=0,highest=1
    const throttle={...emptyInput,throttle:1}
    for(let i=1;i<120*44;i++){
      car.step(throttle)
      assert.ok(Number.isFinite(car.pose.x+car.pose.y+car.pose.z+car.pose.yaw+car.speed+car.rpm))
      assert.ok(car.gear>=highest&&car.gear<=highest+1)
      highest=car.gear
      if(!hundred&&car.speed*3.6>100)hundred=i/120
      if(car.speed*3.6>200){twoHundred=i/120;break}
    }
    assert.ok(hundred>2.5 && hundred<(model.id===2?10:6),model.name+' 100 in '+hundred)
    assert.ok(twoHundred>hundred && twoHundred<44,model.name+' 200 in '+twoHundred)
    assert.ok(highest>=4)
    assert.ok(Math.abs(car.pose.x)<.02&&car.pose.z< -200)
    assert.equal(car.ignite(),false)
  }
})
test('brake changes direction only after a pause, forward input brakes reverse',()=>{
 const car=new Vehicle(fleet[0],flat,new Solids())
 car.ignite();run(car,1)
 run(car,.35,{brake:1})
 assert.equal(car.gear,1)
 run(car,1.15,{brake:1})
 assert.equal(car.gear,-1)
 assert.ok(car.forward< -1&&car.pose.z>0)
 run(car,2,{throttle:1})
 assert.ok(car.forward>2&&car.gear===1)
 run(car,2,{brake:1})
 assert.ok(car.speed<.4||car.gear===-1)
})
test('handbrake starts a controlled slide and release restores grip',()=>{
  for(const model of fleet){
    const car=new Vehicle(model,flat,new Solids())
    car.ignite();run(car,1);run(car,3.6,{throttle:1})
    run(car,.36,{throttle:.2,steer:1,handbrake:true})
    assert.ok(car.drift>.65&&Math.abs(car.yawRate)>.1)
    assert.ok(car.wheels[2].omega===0)
    run(car,2.2,{throttle:.25})
    assert.ok(car.drift<.05&&Math.abs(car.lateral)<2&&car.speed>3)
  }
})

test('suspension follows a ramp, and a parallel curb cannot launch a wheel',async()=>{
  const {stepImpulse}=await import('../src/sim/suspension')
  assert.equal(stepImpulse(.34,.08,0),0)
  assert.ok(Math.abs(stepImpulse(.34,.08,1)-.6444)<.005)
  const ramp:Ground={sample(x,z,out=sampleBuffer()){
    out.x=x;out.z=z;out.y=-z*.09+(x>.42?.065:0)
    return out
  }}
  const car=new Vehicle(fleet[0],ramp,new Solids())
  car.place(0,0,0);car.ignite()
  run(car,1);run(car,5,{throttle:1})
  assert.ok(car.speed>17)
  assert.ok(Math.abs(car.pose.pitch-.09)<.06)
  assert.ok(Math.abs(car.pose.y+car.pose.z*.09)<.14)
  assert.ok(car.wheels.every(w=>w.load>900&&Number.isFinite(w.travel)))
})
test('hitting a wall hard breaks glass, throws the nearest wheel and repair resets it',()=>{
 const wall=new Solids()
 wall.box(0,-140,40,.55,0,0,3)
 const car=new Vehicle(fleet[1],flat,wall)
 car.ignite();run(car,1);run(car,6.1,{throttle:1})
 assert.ok(car.pose.z> -140)
 assert.ok(car.damage.intensity>0&&car.damage.cracked)
 assert.ok(car.wheels.some(w=>!w.attached))
 assert.ok(car.damage.debris.some(d=>d.alive))
 car.repair(5,2,0)
 assert.equal(car.damage.intensity,0)
 assert.ok(!car.damage.cracked&&car.wheels.every(w=>w.attached))
 assert.equal(car.pose.x,5)
 assert.equal(car.speed,0)
 run(car,2,{throttle:1})
 assert.ok(car.speed>8)
})

test('braking heats the swept surface before its core, then stationary cooling wins',()=>{
 const car=new Vehicle(fleet[1],flat,new Solids())
 car.ignite();run(car,1);run(car,10,{throttle:1})
 run(car,2.5,{brake:1})
 const hot=car.wheels[0].temperature
 assert.ok(hot>140 && car.wheels[0].core<hot)
 run(car,5,{handbrake:true})
 car.place(0,0,0);run(car,30)
 assert.ok(car.wheels[0].temperature<hot*.73)
 assert.ok(car.wheels[0].core>21)
})

test('nitrous increases delivered power, drains on use and recharges on the road',()=>{
 const a=new Vehicle(fleet[0],flat,new Solids()),b=new Vehicle(fleet[0],flat,new Solids())
 for(const car of [a,b]){car.ignite();run(car,1);run(car,4.2,{throttle:1})}
 run(a,3,{throttle:1,boost:true})
 run(b,3,{throttle:1})
 assert.ok(a.speed>b.speed+2)
 const charge=a.nitro
 assert.ok(charge<.65&&charge>0)
 run(a,3,{throttle:.32})
 assert.ok(a.nitro>charge)
})

test('a short highway correction remains predictable in each steering mode',()=>{
  for(const m of fleet){
    const results=[]
    for(const handling of ['Comfort','Sport','Direct'] as const){
      const car=new Vehicle(m,flat,new Solids())
      car.handling=handling
      car.ignite();run(car,1)
      for(let i=0;i<2400&&car.speed<100/3.6;i++)car.step({...emptyInput,throttle:1})
      assert.ok(car.speed>=100/3.6)
      run(car,.1,{steer:1})
      const tap=car.steering
      run(car,.9)
      assert.ok(car.pose.x>0&&car.pose.x<1.5)
      assert.ok(Math.abs(car.steering)<tap*.1)
      results.push(car.pose.x)
      car.repair(0,0,0)
      run(car,.8,{steer:1})
      assert.ok(car.steering>m.steer*.95)
    }
    assert.ok(results[0]<results[1]&&results[1]<results[2])
  }
})
