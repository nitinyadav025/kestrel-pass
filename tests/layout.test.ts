import test from 'node:test'
import assert from 'node:assert/strict'
import {savedLayouts,stick} from '../src/ui/layout'
import {mapPoint,mapScale} from '../src/ui/map'
import {CameraRig} from '../src/render/camera'
import {RoadNetwork} from '../src/world/roads'
import {Solids} from '../src/world/solids'
import {Game,neutral} from '../src/sim/game'

test('touch profiles clamp corrupt coordinates and stay independent',()=>{
  const value=savedLayouts({driveportrait:{stick:{x:9,y:-1},brake:{x:NaN,y:0},unknown:{x:1,y:1}}})
  assert.deepEqual(value.driveportrait.stick,{x:1,y:0})
  assert.deepEqual(value.driveportrait.brake,savedLayouts(null).driveportrait.brake)
  assert.ok(!value.driveportrait.unknown)
  assert.notDeepEqual(value.driveportrait.stick,value.walkportrait.stick)
  assert.equal(stick(.04,.02,false).lateral,0)
  assert.equal(stick(1,1,true).forward,0)
  const diag=stick(1,-1,false)
  assert.ok(Math.abs(Math.hypot(diag.forward,diag.lateral)-1)<.0001)
})

test('resizing frames the cars only until the driver moves, and map projection round trips',()=>{
  const g=new Game(new RoadNetwork(),new Solids()),rig=new CameraRig(g)
  rig.resize(390,844)
  assert.ok(g.player.z>13)
  g.advance(.1,{...neutral,throttle:1})
  const z=g.player.z
  rig.resize(844,390)
  assert.equal(g.player.z,z)
  g.home()
  assert.equal(g.player.z,8.2)
  for(const [w,h] of [[300,390],[760,362]])for(const {start} of g.roads.routes){
    const s=mapScale(w,h),p=mapPoint(w,h,w/2+(start.x-51)*s,h/2+(start.z+142.5)*s)
    assert.ok(Math.hypot(p.x-start.x,p.z-start.z)<.001)
  }
})
