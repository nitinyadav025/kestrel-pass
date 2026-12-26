// Run from the project root with node --import tsx scripts/peregrine.mjs
import {Shell} from '../src/vehicles/shell.ts'
import {wheelGeometry} from '../src/vehicles/wheels.ts'
import {fleet} from '../src/sim/models.ts'
import {writeFileSync,mkdtempSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const m=fleet[0],car=new Shell(m,false)
const parts=[]
function add(label,g,x=0,z=0,s=1){
  const {position:p,pigment:t}=g.attributes
  const vertices=[],faces=[],colors=[]
  for(let i=0;i<p.count;i++)vertices.push([x+s*p.getX(i),-z-s*p.getZ(i),p.getY(i)+(label.startsWith('Wheel')?m.radius:0)])
  for(let j=0;j<g.index.count;j+=3){
    const i=g.index.getX(j)
    faces.push([i,g.index.getX(j+1),g.index.getX(j+2)])
    colors.push([t.getX(i),t.getY(i),t.getZ(i),t.getW(i)])
  }
  parts.push({label,vertices,faces,colors})
}
add('Coachwork',car.body.geometry())
add('Glazing',car.glass.geometry())
add('Cabin',car.inside.geometry())
const rim=wheelGeometry(m)
for(const s of [-1,1])for(const axle of [car.front,car.rear])add('Wheel',rim,s*m.track*.5,axle,s)
const path=join(mkdtempSync(join(tmpdir(),'kestrel-art-')),'source.json')
writeFileSync(path,JSON.stringify(parts))
execFileSync('blender',['-b','-noaudio','--factory-startup','--python-exit-code','1','-P','scripts/peregrine.py','--',path],{stdio:'inherit',env:{...process.env,XDG_CACHE_HOME:join(path,'..','cache'),XDG_CONFIG_HOME:join(path,'..','config')}})
