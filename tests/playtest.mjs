import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {systems} from './browser/systems.mjs'
import {benchmark} from './browser/performance.mjs'
import {mobile} from './browser/mobile.mjs'
import {preview} from 'vite'
import {chromium} from 'playwright'

const flags=new Set(process.argv.slice(2))
const gpu=flags.has('--nvidia')?'nvidia':flags.has('--integrated')?'integrated':'default'
const gallery=flags.has('--gallery'),fullHD=flags.has('--1080')
const preset=flags.has('--ultra')?'Ultra':flags.has('--lite')?'Lite':''
const touch=flags.has('--mobile'),offline=flags.has('--offline'),timing=flags.has('--benchmark')
const out=join('playtest-output',gpu+(gallery?'-gallery':touch?'-mobile':timing?'-benchmark':'')+(offline?'-offline':'')+(preset?'-'+preset.toLowerCase():'')+(fullHD?'-1080':''))
await mkdir(out,{recursive:true})
const server=offline?null:await preview({preview:{host:'127.0.0.1',port:0,open:false}})
const url=(offline?pathToFileURL(resolve('dist/Kestrel-Pass.html')).href:server.resolvedUrls.local[0])+'?diagnostics'
const errors=[],warnings=[],samples=[],startup=Date.now()
let browser,page,metrics,passed=false
const read=()=>page.evaluate(()=>window.kestrelStats())
const shot=async name=>{
  if(!flags.has('--no-screens'))await page.screenshot({path:join(out,name+'.png'),animations:'disabled',timeout:60000})
  const s=await read()
  console.log(name,s.renderer.slice(0,18),s.width+'×'+s.height,s.fps+' fps',s.calls+' draws',s.triangles+' tris',s.audio)
  samples.push({name,...s})
  return s
}
const wait=async(predicate,timeout=90000)=>page.waitForFunction(predicate,null,{timeout})
const press=async code=>page.keyboard.press(code)
const click=async selector=>page.locator(selector).first().click()
const advance=async seconds=>{
  const t=(await read()).time
  await page.waitForFunction(t=>window.kestrelStats().time>=t,t+seconds,{timeout:90000})
}
const hold=async(code,seconds)=>{
  await page.keyboard.down(code)
  await advance(seconds)
  await page.keyboard.up(code)
}
const ready=async()=>{
  await wait(()=>window.kestrelStats?.().frames>=2||!document.querySelector('#retry').hidden)
  assert.equal(await page.locator('#retry').isVisible(),false,errors.join('\n')||'Loading failed')
}
async function play(){
  const s=await shot('trailhead')
  console.log('Loaded',s.renderer,Date.now()-startup,'ms')
  assert.equal(s.car,null);assert.equal(s.near,undefined);assert.equal(s.route,0)
  await page.keyboard.down('w')
  await wait(()=>window.kestrelStats().near===0)
  await page.keyboard.up('w')
  await shot('approach')
  await press('e')
  await wait(()=>window.kestrelStats().car===0)
  assert.equal((await read()).ignition,'off')
  await press('f')
  await wait(()=>window.kestrelStats().ignition==='running')
  await press('l');await press('z')
  await advance(.13)
  const c=await shot('started')
  assert.equal(c.lights,true);assert.equal(c.signal,-1)
  assert.ok(['Worklet','Fallback'].includes(c.audio))
  await press('c');await advance(.25)
  assert.equal((await shot('cockpit')).camera,1)
  await press('c');await advance(.1)
  assert.equal((await shot('hood')).camera,2)
  await press('c');await advance(.11)
  assert.equal((await read()).camera,3)
  await page.keyboard.down('v')
  await wait(()=>window.kestrelStats().camera===4)
  await page.keyboard.up('v');await press('c')
  await hold('w',1.35)
  assert.ok((await read()).speed>1)
  await press('e');assert.equal((await read()).car,0)
  await press('m')
  const t=(await read()).time
  await shot('map')
  assert.equal((await read()).time,t)
  for(const id of [0,1,2,3,4]){
    if(id)await press('m')
    await click('button[data-route="'+id+'"]')
    await advance(.35)
    const v=await shot('road-'+id)
    assert.equal(v.route,id);assert.equal(v.car,0)
  }
  await press('Escape');await shot('pause')
  await click('nav [data-panel=settings]');await shot('settings')
  await click('nav [data-panel=controls]');await shot('controls')
  await click('nav [data-panel=inspect]')
  for(const i of [0,1,2]){
    await click('[data-car="'+i+'"]')
    await page.waitForFunction(i=>window.kestrelStats().inspection===i,i)
    await shot('inspect-'+i)
    await press('l')
    assert.equal(await page.locator('.studio-lights').getAttribute('aria-pressed'),'true')
    await press('h')
    assert.ok(!await page.locator('.show-name').isVisible())
    await press('h');await press('l')
  }
  await press('Escape')
  await press('m')
  await click('.sheet [data-action=home]')
  await advance(.1)
  assert.equal((await read()).car,null)
}
try{
  browser=await chromium.launch({
    ...(gpu==='default'?{args:['--enable-unsafe-swiftshader']}:{
      channel:'chromium',args:['--use-angle=gl','--enable-gpu','--ignore-gpu-blocklist'],
      env:{...process.env,...(gpu==='nvidia'?{__NV_PRIME_RENDER_OFFLOAD:'1',__GLX_VENDOR_LIBRARY_NAME:'nvidia'}:{})}
    })
  })
  page=await browser.newPage(touch?{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}:
    {viewport:gallery||fullHD?{width:1920,height:1080}:gpu==='default'?{width:800,height:450}:{width:1366,height:768}})
  page.setDefaultTimeout(30000)
  page.on('pageerror',e=>{errors.push(e.stack);console.error(e)})
  page.on('console',m=>{
    if(m.type()==='error'){errors.push(m.text());console.error(m.text())}
    if(m.type()==='warning')warnings.push(m.text())
  })
  page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure()?.errorText))
  if(offline)await page.context().setOffline(true)
  if(preset)await page.addInitScript(p=>localStorage.setItem('kestrel.graphics',JSON.stringify({preset:p})),preset)
  await page.goto(url)
  await ready()
  const harness={page,shot,wait,read,advance,press,click,hold}
  if(gallery){
    await shot('trailhead')
    await press('g')
    for(const id of [0,1,2]){
      await click('[data-car="'+id+'"]')
      await press('h')
      await shot(['Peregrine-S6','Akari-GT','Summit-V8'][id])
      await page.mouse.move(370,440)
      await page.mouse.down()
      await page.mouse.move(894,459,{steps:12})
      await page.mouse.up()
      await press('l')
      await shot('rear-'+id)
      await press('h');await press('l')
    }
    await press('g')
  }else if(timing)metrics=await benchmark(harness)
  else if(touch)await mobile(harness)
  else{
    if(!flags.has('--systems'))await play()
    if(flags.has('--systems')||flags.has('--full'))await systems(harness)
  }
  assert.equal(await page.locator('#world').evaluate(c=>c.getContext('webgl2').getError()),0,'WebGL error')
  // A settings reload creates a new context and clears earlier GL errors.
  assert.deepEqual([...new Set(warnings.filter(w=>/WebGL: (INVALID_|OUT_OF_MEMORY)/.test(w)))],[])
  assert.deepEqual(errors,[])
  passed=true
  console.log('Browser playtest passed.')
}catch(e){
  if(page&&!page.isClosed()){
    await page.screenshot({path:join(out,'failure.png'),timeout:12000}).catch(()=>{})
    console.error(await read().catch(()=>null))
  }
  throw e
}finally{
  await writeFile(join(out,'results.json'),JSON.stringify({passed,errors,warnings,samples,metrics},null,2))
  await browser?.close()
  if(server)await new Promise(resolve=>server.httpServer.close(resolve))
}
