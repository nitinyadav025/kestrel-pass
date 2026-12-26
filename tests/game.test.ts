import test from 'node:test'
import assert from 'node:assert/strict'
import {Game, neutral} from '../src/sim/game'
import {RoadNetwork} from '../src/world/roads'
import {Solids} from '../src/world/solids'

const roads=new RoadNetwork()
test('fixed accumulator is deterministic across display rates and caps suspended frames',()=>{
 const positions=[]
 for(const rate of [30,60,120,240]){
   const game=new Game(roads,new Solids())
   const start=game.player.z
   for(let i=0;i<rate;i++)game.advance(1/rate,{...neutral,throttle:1})
   assert.ok(game.player.z<start-2)
   positions.push(game.player.z)
   game.advance(12,{...neutral,steer:1})
   assert.ok(game.player.x<.4)
 }
 assert.equal(new Set(positions).size,1)
})
test('walk to the door, drive, refuse a moving exit, jump, park and re-enter',()=>{
 const game=new Game(roads,new Solids())
 assert.equal(game.board(),'Move closer to a car')
 for(let i=0;i<120;i++)game.advance(1/60,{...neutral,throttle:1})
 assert.equal(game.nearby()?.model.id,0)
 game.board()
 const car=game.active!
 assert.equal(car.ignition,'off')
 car.ignite()
 for(let i=0;i<145;i++)game.advance(1/60,{...neutral,throttle:1})
 assert.ok(car.speed>3)
 assert.equal(game.board(),'Stop before getting out')
 const p=roads.routes[3].start
 assert.ok(!game.warp(3000,3000))
 assert.ok(game.warp(p.x+1,p.z+1))
 assert.ok(roads.sample(car.pose.x,car.pose.z).distance<.1)
 assert.equal(car.speed,0)
 game.board()
 assert.equal(game.active,null)
 assert.ok(!game.solids.contact(game.player.x,game.player.z,.27))
 assert.equal(game.nearby(),car)
 game.board()
 assert.equal(car.ignition,'off')
})
