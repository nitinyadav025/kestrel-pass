import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fleet} from '../src/sim/models'
import {Game,neutral,parking} from '../src/sim/game'
import {RoadNetwork} from '../src/world/roads'
import {Solids} from '../src/world/solids'
import {Shell} from '../src/vehicles/shell'
import {wheelClearance,wheelGeometry} from '../src/vehicles/wheels'
import {Deformation} from '../src/vehicles/deformation'
import {Wipers} from '../src/vehicles/wipers'

const roads=new RoadNetwork()
for(const m of fleet){
  test(m.name+' geometry, wheel arches, windshield sweep and reversible impacts',()=>{
    const car=new Game(roads,new Solids()).cars[m.id],design=new Shell(m)
    const material=new T.ShaderMaterial({side:T.DoubleSide})
    const body=new T.Mesh(design.body.geometry(),material)
    const clear=wheelClearance(body,car)
    assert.equal(clear.length,4)
    for(const gap of clear)assert.ok(gap>.025&&gap<m.travel,'Expected measured compression room at each corner')
    const wheel=wheelGeometry(m)
    wheel.computeBoundingBox()
    assert.ok(Math.abs(wheel.boundingBox!.max.y-m.radius)<1e-5)
    const glass=design.glass.geometry()
    const wipe=new Wipers(design,material)
    const blade=wipe.mesh.geometry.attributes.position
    const start=blade.array.slice()
    wipe.update(.5,true)
    assert.notDeepEqual(blade.array,start)
    wipe.update(.8,false)
    assert.deepEqual(blade.array,start)
    for(const geo of [body.geometry,glass,wheel,wipe.mesh.geometry,design.lining.geometry(),design.inside.geometry()]){
      for(const a of Object.values(geo.attributes))assert.ok(a.array.every(Number.isFinite))
      assert.ok(geo.index!.array.every(i=>i<geo.attributes.position.count))
      if(geo===body.geometry||geo===glass){
        const deform=new Deformation(geo)
        const original=geo.attributes.position.array.slice(),normals=geo.attributes.normal.array.slice()
        const impact={x:.64,z:-m.length/2,radius:1.37,depth:.31}
        deform.apply([impact])
        assert.notDeepEqual(geo.attributes.position.array,original)
        const dent=geo.attributes.position.array.slice()
        deform.apply([impact])
        assert.deepEqual(geo.attributes.position.array,dent)
        deform.apply([])
        assert.deepEqual(geo.attributes.position.array,original)
        assert.deepEqual(geo.attributes.normal.array,normals)
      }
      geo.dispose()
    }
    material.dispose()
  })
  test(m.name+' can drive, repair and re-enter on every road',()=>{
    const g=new Game(roads,new Solids())
    g.player.x=parking[m.id][0];g.player.z=2.64
    assert.equal(g.board(),'')
    const car=g.active!
    assert.equal(car.model,m)
    for(const r of roads.routes){
      assert.ok(g.warp(r.start.x,r.start.z))
      assert.ok(car.ignite())
      for(let i=0;i<135;i++)g.advance(1/60,{...neutral,throttle:1})
      assert.ok(car.speed>2)
      assert.ok(car.wheels.every(w=>w.load>0&&Number.isFinite(w.sample.y)))
      assert.ok(g.recover())
      assert.equal(car.engine.throttle,0)
      assert.equal(car.speed,0)
      assert.equal(g.board(),'')
      assert.equal(g.board(),'')
      assert.equal(g.active,car)
    }
    g.home()
    assert.equal(car.distance,0)
    assert.equal(car.ignition,'off')
  })
}
