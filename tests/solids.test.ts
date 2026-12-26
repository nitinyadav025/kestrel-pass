import test from 'node:test'
import assert from 'node:assert/strict'
import {Solids} from '../src/world/solids'
test('rounded contact, glancing walls, height-aware sweeps and ignored vehicles',()=>{
  const grid=new Solids()
  grid.circle(7.9,8,.55,0,12)
  const hit=grid.contact(8.5,8,.4)
  assert.ok(hit&&Math.abs(hit.depth-.35)<1e-6 && hit.nx>.999)
  assert.ok(!grid.contact(9,8,.4))
  const car=grid.box(-9,3,2,4,Math.PI/2,0,1.3)
  assert.equal(grid.contact(-7,3,.3)?.solid,car)
  assert.ok(!grid.contact(-7,3,.3,car))
  assert.ok(!grid.contact(-9,4.5,.3))
  assert.ok(grid.sweep(-5,1,3,-13,1,3,.176)<.3)
  assert.equal(grid.sweep(-5,2,3,-13,2,3,.176),1)
  grid.move(car,24,-24,0,0)
  assert.ok(!grid.contact(-7,3,.3))
  assert.equal(grid.contact(24,-24,.2)?.solid,car)
  assert.equal(grid.count,2)
})
