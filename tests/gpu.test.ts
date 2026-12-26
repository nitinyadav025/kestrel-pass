import test from 'node:test'
import assert from 'node:assert/strict'
import {classify,configuration,dimensions,Governor,type Survey} from '../src/render/budget'
const base:Survey={renderer:'',memory:8,threads:8,maxTexture:16384,half:true,linear:true,samples:4,mobile:false,throughput:500}
test('tier detection distinguishes software, legacy GPUs, integrated GPUs and discrete GPUs',()=>{
  for(const [renderer,tier] of [
    ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU, D3D11)',3],['Radeon RX 6700 XT',3],['Intel Arc A770',3],
    ['Apple M2 Pro',3],['Intel Iris Xe Graphics',2],['Radeon 780M',2],['Apple M1',2],
    ['Intel(R) HD Graphics 520',1],['Intel(R) UHD Graphics 630',1],['AMD Radeon Vega 8 Graphics',1],
    ['ANGLE Vulkan (SwiftShader Device)',0],['llvmpipe (LLVM)',0]
  ] as const)assert.equal(classify({...base,renderer}),tier,renderer)
  assert.equal(classify({...base,renderer:'WebKit WebGL',throughput:1600}),3)
  assert.equal(classify({...base,renderer:'',throughput:210}),1)
  assert.equal(classify({...base,renderer:'RTX 4080',half:false}),0)
  assert.equal(classify({...base,renderer:'',memory:4}),1)
})
test('render target budgets cap high-DPI screens and never request unsupported MSAA',()=>{
 for(const t of [0,1,2,3] as const){
  const cfg=configuration(t,base)
  const size=dimensions(1920,1080,2,cfg,1)
  assert.ok(size.width*size.height<=[550000,980000,1590000,3500000][t])
  assert.ok(size.width*size.height>=[535000,780000,1550000,2900000][t])
  assert.ok(Math.abs(size.width/size.height-16/9)<.01)
  if(t<3)assert.notEqual(cfg.aa,'msaa')
 }
 assert.equal(configuration(3,{...base,samples:0}).aa,'edge')
 assert.equal(configuration(0,{...base,half:false}).hdr,false)
})
test('governor ignores warp costs, degrades in order and recovers without chatter',()=>{
 const governor=new Governor(1,false)
 const sample=(hz:number,t:number)=>{for(let i=0;i<Math.ceil(t*hz);i++)governor.frame(1/hz)}
 governor.warp()
 sample(18,2.6)
 assert.equal(governor.factor,1)
 sample(43,1.81)
 assert.ok(Math.abs(governor.factor-.86)<.001)
 sample(56,7)
 assert.ok(Math.abs(governor.factor-.86)<.001)
 sample(25,19)
 assert.equal(governor.level,4)
 assert.ok(governor.factor>=.55)
 sample(95,39)
 assert.equal(governor.level,0)
 assert.equal(governor.factor,1)
})

import {Tuning} from '../src/settings'
test('settings preserve accessibility preferences while rejecting stale hardware and invalid saved sliders',()=>{
  const saved={preset:'Custom',base:'Ultra',settings:{fps:true,scale:1.3,shake:1.28,aa:'msaa',shadows:'sometimes',haze:'invalid',tier:3,hdr:true}}
  const tuning=new Tuning({...base,samples:0,half:false},saved)
  assert.equal(tuning.spec.aa,'edge')
  assert.equal(tuning.spec.hdr,false)
  assert.equal(tuning.spec.scale,1.3)
  assert.equal(tuning.spec.shadows,true)
  tuning.select('Performance')
  assert.equal(tuning.spec.tier,1)
  assert.equal(tuning.spec.fps,true)
  assert.equal(tuning.spec.shake,1.28)
  tuning.change('scale',6)
  assert.ok(tuning.spec.scale<=1.3)
  tuning.select('Auto')
  assert.equal(tuning.spec.tier,0)
  tuning.change('wind','off')
  assert.equal(new Tuning(base,tuning.save()).spec.wind,'off')
})

test('Ultra adapts under sustained load and a manual scale stays fixed until reselection',()=>{
  const t=new Tuning(base)
  t.select('Ultra')
  assert.ok(t.adaptive&&t.qualityFirst)
  const g=new Governor(t.spec.tier,false,t.qualityFirst)
  for(let i=0;i<330;i++)g.frame(.05)
  assert.ok(g.factor<1)
  assert.equal(g.apply(t.spec).road,'off')
  t.change('scale',.85)
  assert.equal(new Tuning(base,t.save()).adaptive,false)
  t.select('Lite')
  assert.equal(t.adaptive,true)
  assert.equal(t.spec.tier,0)
  assert.equal(t.spec.road,'off')
  assert.equal(t.spec.shadows,false)
})
