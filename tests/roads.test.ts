import test from 'node:test'
import assert from 'node:assert/strict'
import { RoadNetwork } from '../src/world/roads'

const network = new RoadNetwork()
test('all five routes share real junctions and the tire surface follows the route',()=>{
  assert.equal(network.routes.length,5)
  const loop = network.routes[0]
  for(const route of network.routes){
    assert.ok(route.length>400)
    for(const p of [route.points[0],route.points.at(-1)!]){
      assert.ok(loop.points.some(q=>Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)<1e-5))
    }
    for(const p of route.points) {
      const hit = network.sample(p.x,p.z)
      assert.ok(hit.distance<1e-4)
      assert.ok(Math.abs(hit.y-p.y)<0.01)
      assert.ok(Number.isFinite(hit.y+hit.yaw))
    }
  }
})

test('crests, ribbon margins and junctions are continuous at driving speed',()=>{
  for(const r of network.routes){
    let previous=network.at(r.id,0)
    for(let s=.5;s<r.length;s+=.5){
      const p=network.at(r.id,s)
      const diff=Math.abs(p.y-previous.y)
      assert.ok(diff<0.162,'grade '+diff*2+' at '+r.name+' '+s)
      for(const u of [-1,0,1]){
        const h=network.sample(p.x+Math.cos(p.yaw)*r.width*u,p.z+Math.sin(p.yaw)*r.width*u)
        assert.ok(Number.isFinite(h.y+h.yaw))
        assert.ok(h.distance<r.width+.015)
        assert.ok(Math.abs(h.y-network.terrain(h.x,h.z).y)<.001)
      }
      previous=p
    }
  }
})

test('parking, packed dirt, paved roads and verges are distinguishable',()=>{
  assert.equal(network.sample(0,0).surface,'asphalt')
  for(const r of network.routes) assert.equal(network.sample(r.start.x,r.start.z).surface,r.id===1?'dirt':'asphalt')
  assert.equal(network.sample(120,23).surface,'gravel')
  assert.equal(network.sample(120,30).surface,'grass')
  assert.equal(network.sample(120,17).yaw,Math.PI/2)
  assert.ok(network.sample(1500,200).distance>130)
})

test('graded switchbacks limit crossfall independently of the surrounding hillside',()=>{
  const r=network.routes[3]
  for(let s=60;s<r.length-45;s+=4){
    const p=network.at(3,s)
    const dx=Math.cos(p.yaw),dz=Math.sin(p.yaw)
    const l=network.sample(p.x-dx,p.z-dz).y
    const right=network.sample(p.x+dx,p.z+dz).y
    assert.ok(Math.abs(l-right)<.09,'crossfall at '+s+' m was '+Math.abs(l-right)*50+'%')
  }
})
