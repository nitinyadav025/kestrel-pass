import {strict as assert} from 'node:assert'

/** Exercise Chrome touch contacts, including concurrent finger capture, by
 * hitting the same rendered buttons a driver uses. No simulation shortcuts. */
export async function mobile({page,shot,wait,read,advance}){
  const session=await page.context().newCDPSession(page)
  const tap=selector=>page.locator(selector).first().tap({timeout:6500})
  const point=async(selector,id=1)=>{
    const b=await page.locator(selector).first().boundingBox()
    assert.ok(b,'Missing '+selector)
    return {x:b.x+b.width*.5,y:b.y+b.height*.5,id}
  }
  const touch=(type,...touchPoints)=>session.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints})
  const size=async(width,height)=>{
    await page.setViewportSize({width,height})
    await page.waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height])
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  }
  const conflicts=[]
  async function check(name){
    const issues=await page.evaluate(()=>{
      const errors=[]
      const selectors='.pad button,.tools button,.minimap,.assist .prompt,.instruments,.hint'
      const items=[...document.querySelectorAll(selectors)].filter(el=>el.getBoundingClientRect().width>1&&getComputedStyle(el).visibility!=='hidden')
      for(const [i,el] of items.entries()){
        const a=el.getBoundingClientRect(),ax=a.x+a.width/2,ay=a.y+a.height/2
        const id=el.className==='tool'?el.dataset.action:el.className
        if(el.tagName==='BUTTON'){
          if(!el.contains(document.elementFromPoint(ax,ay)))errors.push('blocked '+id)
          if(a.width<43||a.height<43)errors.push('small '+id)
        }
        if(a.x<-.1||a.y<-.1||a.right>innerWidth+.1||a.bottom>innerHeight+.1)errors.push('overflow '+id)
        for(const other of items.slice(i+1)){
          const b=other.getBoundingClientRect(),bx=b.x+b.width/2,by=b.y+b.height/2
          const gapX=Math.abs(bx-ax)-(a.width+b.width)/2,gapY=Math.abs(by-ay)-(a.height+b.height)/2
          if(gapX>=-2||gapY>=-2)continue
          if(el.tagName==='BUTTON'&&other.tagName==='BUTTON'&&Math.hypot(ax-bx,ay-by)>(a.width+b.width)*.5)continue
          errors.push(id+' overlaps '+other.className+' by '+Math.round(-gapX)+' × '+Math.round(-gapY))
        }
      }
      return errors
    })
    if(issues.length){console.log(name,issues);conflicts.push([name,issues])}
    await shot(name)
  }
  assert.ok(await page.locator('.pad-stick').isVisible())
  await check('walk-portrait')
  const walk=await point('.pad-stick')
  await touch('Start',walk)
  await touch('Move',{...walk,y:walk.y-38})
  await wait(()=>window.kestrelStats().near===0)
  await touch('End')
  await check('board-portrait')
  await tap('.prompt[data-action=board]')
  await wait(()=>window.kestrelStats().car===0)
  for(const [width,height] of [[390,844],[360,640],[320,568],[768,1024],[1024,768],[568,320],[667,375],[844,390]]){
    await size(width,height)
    await check('start-'+width)
  }
  await tap('.prompt[data-action=ignition]')
  await wait(()=>window.kestrelStats().ignition==='running')
  await check('drive-landscape')
  const stick=await point('.pad-stick'),accelerator=await point('.pad-throttle',2)
  await touch('Start',stick)
  await touch('Start',stick,accelerator)
  await touch('Move',{...stick,x:stick.x+22},accelerator)
  await advance(.68)
  const moving=await read()
  assert.ok(moving.speed>1.2&&moving.steer>.04&&moving.throttle===1,'Steer and accelerate together')
  await touch('End')
  await advance(.21)
  assert.equal((await read()).throttle,0)
  await tap('.pad-right');assert.equal((await read()).signal,1)
  await tap('.pad-lights');assert.equal((await read()).lights,true)
  await tap('.tools [data-action=camera]')
  await advance(.23)
  await shot('cockpit-landscape')
  await tap('.tools [data-action=pause]')
  await tap('nav [data-panel=map]')
  await shot('map-landscape')
  await tap('.sheet [data-route="3"]')
  await wait(()=>window.kestrelStats().route===3)
  await size(390,844)
  await check('drive-portrait')
  await tap('.tools [data-action=pause]')
  await shot('pause-portrait')
  await tap('nav [data-panel=settings]')
  await shot('options-portrait')
  await tap('.sheet [data-panel=layout]')
  await shot('edit-portrait')
  const original=await point('.pad-stick'),dest={...original,y:original.y-48,x:original.x+18}
  await touch('Start',original)
  await touch('Move',dest)
  await touch('End')
  await tap('[data-edit=walk]')
  assert.notEqual((await point('.pad-stick')).y,dest.y)
  await tap('[data-edit=drive]')
  assert.ok(Math.abs((await point('.pad-stick')).y-dest.y)<1)
  await size(844,390)
  await shot('edit-landscape')
  await tap('[data-edit=save]')
  await size(390,844)
  await tap('nav [data-action=pause]')
  assert.ok(Math.abs((await point('.pad-stick')).y-dest.y)<1)
  await tap('.tools [data-action=pause]')
  await tap('nav [data-panel=settings]')
  await tap('.sheet [data-panel=layout]')
  await tap('[data-edit=reset]')
  await tap('[data-edit=cancel]')
  await tap('nav [data-action=pause]')
  assert.ok(Math.abs((await point('.pad-stick')).y-dest.y)<1,'Cancel keeps prior saved profile')
  await tap('.tools [data-action=pause]')
  await tap('nav [data-panel=inspect]')
  await shot('studio-portrait')
  await tap('[data-car="2"]')
  await tap('[data-zoom=".88"]')
  await tap('.showcase .close')
  await tap('.minimap');await shot('map-portrait')
  await tap('.sheet [data-action=home]')
  for(const [id,fraction] of [[1,.21],[2,.77]]){
    await advance(.1)
    await page.touchscreen.tap(Math.round(390*fraction),420)
    await wait(()=>window.kestrelStats().near!==undefined,12000)
    await tap('.prompt[data-action=board]')
    assert.equal((await read()).car,id)
    await tap('.prompt[data-action=ignition]')
    await wait(()=>window.kestrelStats().ignition==='running')
    await advance(.18)
    await shot('car-'+id)
    const pedal=await point('.pad-throttle')
    await touch('Start',pedal)
    await advance(.74)
    await touch('End')
    assert.ok((await read()).speed>1,'Vehicle '+id+' moves on touch input')
    await tap('.tools [data-action=pause]')
    await tap('.sheet [data-action=recover]')
    await advance(.1)
    await tap('.pad-board')
    assert.equal((await read()).car,null)
    await tap('.minimap');await tap('.sheet [data-action=home]')
  }
  await session.detach()
  assert.deepEqual(conflicts,[],'Touch targets must be visible, large enough and separate')
}
