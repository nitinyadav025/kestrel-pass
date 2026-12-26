import * as T from 'three'

export function canvasImage(width:number,height:number,live=false){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d',{willReadFrequently:live})!
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  if(live){texture.generateMipmaps=false;texture.minFilter=T.LinearFilter}
  else texture.anisotropy=4
  return {ctx,texture}
}
