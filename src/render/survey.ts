import type {Survey} from './budget'

// Run before Three takes ownership of GL state. Use a fence for completion, since
// measuring only draw submission ranks the browser thread instead of the device.
async function benchmark(gl:WebGL2RenderingContext){
  const program=gl.createProgram()!,fb=gl.createFramebuffer(),tex=gl.createTexture()
  const vert=gl.createShader(gl.VERTEX_SHADER)!,frag=gl.createShader(gl.FRAGMENT_SHADER)!
  const size=192
  gl.shaderSource(vert,`#version 300 es
    out vec2 p;
    void main(){
      vec2 corner = vec2(float(gl_VertexID & 1),float(gl_VertexID >> 1));
      vec2 tile=vec2(gl_InstanceID%8,gl_InstanceID/8);
      p=(corner+tile)*.125;
      gl_Position=vec4(2.*p-1.,0.,1.);
    }`)
  gl.shaderSource(frag,`#version 300 es
    precision highp float;
    in vec2 p;out vec4 color;
    void main(){
      vec3 a=vec3(p,.35);
      for(int i=0;i<6;i++) a=fract(sin(a.zxy*1.45+dot(a,a.yzx))*7.4);
      color=vec4(a,1.);
    }`)
  for(const sh of [vert,frag]){gl.compileShader(sh);gl.attachShader(program,sh)}
  gl.linkProgram(program)
  let result=0
  try{
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return 0
    gl.useProgram(program)
    gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,size,size)
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return 0
    gl.viewport(0,0,size,size)
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)
    const begin=performance.now()
    let t=begin,runs=1,pixels=0
    while(t-begin<122){
      for(let i=0;i<runs;i++)gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,64)
      const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
      if(!fence)break
      while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED&&performance.now()-begin<180){
        // Yield to the compositor and let browsers publish fence state.
        await new Promise<void>(resolve=>setTimeout(resolve,1))
      }
      gl.deleteSync(fence)
      pixels+=size*size*runs
      const now=performance.now()
      if(now-t<11)runs=Math.min(runs*3,600)
      t=now
    }
    result=pixels/Math.max(t-begin,1)/1000
  }finally{
    gl.disable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ZERO)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null)
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
    gl.useProgram(null);gl.deleteFramebuffer(fb);gl.deleteTexture(tex)
    gl.deleteProgram(program);gl.deleteShader(frag);gl.deleteShader(vert)
  }
  return result
}
export async function survey(gl:WebGL2RenderingContext):Promise<Survey>{
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const renderer=gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)||'Unreported'
  const half=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'))
  const linear=!!gl.getExtension('OES_texture_float_linear')
  const supported: Int32Array|undefined=half?gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES):undefined
  return {renderer,half,linear,samples:supported?.[0]??0,maxTexture:gl.getParameter(gl.MAX_TEXTURE_SIZE),
    threads:navigator.hardwareConcurrency||4,memory:(navigator as Navigator&{deviceMemory?:number}).deviceMemory??8,
    mobile:matchMedia('(pointer:coarse)').matches,throughput:await benchmark(gl)}
}
