import {strict as assert} from 'node:assert'

// Sample actual presentation callbacks. Avoid screenshots and protocol round
// trips inside each timed interval. Measure retained heap between warp cycles.
export async function benchmark({page,wait,read,advance,click,press}){
  const session=await page.context().newCDPSession(page)
  const start=await read()
  const result={renderer:start.renderer,tier:start.tier,segments:[],memory:[]}
  async function sample(name,ms){
    const data=await page.evaluate(ms=>new Promise(resolve=>{
      const times=[],draws=[],tris=[]
      let last=0,first=0
      const frame=t=>{
        const s=window.kestrelStats()
        if(last){times.push(t-last);draws.push(s.calls);tris.push(s.triangles)}
        else first=t
        last=t
        if(t-first<ms){requestAnimationFrame(frame);return}
        const percentile=(values,p)=>values.sort((a,b)=>a-b)[Math.floor((values.length-1)*p)]
        resolve({frames:times.length,elapsed:t-first,fps:+(times.length*1000/(t-first)).toFixed(1),
          medianMs:percentile(times,.5),p95Ms:percentile(times,.95),p99Ms:percentile(times,.99),
          longFrames:times.filter(x=>x>50.1).length,draws:[Math.min(...draws),Math.max(...draws)],
          triangles:[Math.min(...tris),Math.max(...tris)],width:s.width,height:s.height,
          factor:s.factor,level:s.level,speed:s.speed,distance:s.distance})
      }
      requestAnimationFrame(frame)
    }),ms)
    console.log(name,JSON.stringify(data))
    result.segments.push({name,...data})
  }
  async function jump(id){
    await press('m');await click('[data-route="'+id+'"]');await advance(.27)
    assert.equal((await read()).route,id)
  }
  async function memory(warps){
    await session.send('HeapProfiler.collectGarbage')
    const {usedSize,backingStorageSize}=await session.send('Runtime.getHeapUsage')
    const {textures,geometries,programs}=await read()
    const row={warps,usedSize,backingStorageSize,textures,geometries,programs}
    console.log('memory',JSON.stringify(row))
    result.memory.push(row)
  }
  await advance(2.7)
  await sample('Parking',8000)
  await page.keyboard.down('w');await wait(()=>window.kestrelStats().near===0)
  await page.keyboard.up('w');await press('e');await press('f')
  await wait(()=>window.kestrelStats().ignition==='running')
  await jump(0)
  await page.keyboard.down('w');await sample('Hemlock Run chase',5600);await page.keyboard.up('w')
  await jump(2);await press('c');await advance(.33)
  await page.keyboard.down('w');await sample('Orchard Valley cockpit',5700);await page.keyboard.up('w')
  await press('c');await press('c');await press('c')
  await jump(4)
  await page.keyboard.down('w');await sample('Alder Quay chase',5600);await page.keyboard.up('w')
  for(let round=0;round<4;round++){
    for(const id of [0,1,2,3,4])await jump(id)
    await memory(round*5)
  }
  const [base]=result.memory,end=result.memory.at(-1)
  for(const key of ['geometries','textures','programs'])assert.ok(end[key]<=base[key]+1,key+' grew after warmup')
  await session.detach()
  return result
}
