import {readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'

// Keep the normal Vite deployment and additionally ship one file for direct use.
const path=name=>join('dist',name)
const html=await readFile(path('index.html'),'utf8')
const moduleTag=/<script type="module"[^>]* src="\.?\/(assets\/[^"]+\.js)"><\/script>/g
const styleTag=/<link rel="stylesheet"[^>]* href="\.?\/(assets\/[^"]+\.css)">/g
const modules=[...html.matchAll(moduleTag)],styles=[...html.matchAll(styleTag)]
if(modules.length!==1||styles.length!==1||html.includes('modulepreload'))throw Error('Expected one self-contained game module and stylesheet')
const js=await readFile(path(modules[0][1]),'utf8')
let css=await readFile(path(styles[0][1]),'utf8')
for(const [url,font] of css.matchAll(/url\(["']?(?:\.\.)?\/(fonts\/[\w-]+\.woff2)["']?\)/g)){
  const bytes=await readFile(path(font))
  css=css.replace(url,'url(data:font/woff2;base64,'+bytes.toString('base64')+')')
}
if(/url\((?!data:)/.test(css))throw Error('Standalone CSS still references an external asset')
const standalone=html.replace(moduleTag,()=>'<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace(styleTag,()=>'<style>'+css+'</style>')
await writeFile(path('Kestrel-Pass.html'),standalone)
console.log('dist/Kestrel-Pass.html  '+(Buffer.byteLength(standalone)/1048576).toFixed(2)+' MiB')
