import * as T from 'three'
import {noise,smooth,TAU} from '../math'
import {Climate,common} from './light'

// Authored massifs in polar coordinates around the roads. Erode the flanks in
// world space so front ridges reveal real parallax against the higher peaks.
const massifs=[
  [.04,748,.224,2300],[.352,562,.28,2570],[.872,827,.274,2420],[1.177,595,.215,2180],
  [1.649,472,.316,2480],[2.06,632,.218,2320],[2.369,433,.281,2150],[2.846,521,.29,2530],
  [3.264,674,.241,2480],[3.792,724,.313,2310],[4.146,621,.26,2440],[4.758,587,.361,2490],
  [5.204,721,.261,2390],[5.618,865,.284,2290],[5.908,626,.227,2490]
]
const crests=massifs.map(([a,h,w,r])=>({s:Math.sin(a),c:-Math.cos(a),h,w:r*w,r}))
function alpineHeight(x:number,z:number,r:number){
  const m=2*noise(x*.0021,z*.0021)-1,n=2*noise(.0037*x,.0037*z)-1
  let peak=0
  for(const k of crests){
    const along=(x*k.s+z*k.c-k.r)/632
    const across=(x*k.c-z*k.s)/k.w+.092*m+.034*n
    const d=Math.hypot(along,across)
    if(d<1.25)peak=Math.max(peak,k.h*(1.073-1.04*d+.142*d*d))
  }
  const h=1-Math.abs(.9-2*noise(.0051*x+.43*m,.0051*z))
  const g=1-Math.abs(1-2*noise(x*.012+.71*n,z*.012))
  const folds=(.43*m+.37*n+.7*h+.37*g-.6)*132
  const detail=36*noise(x*.028,z*.028)
  const front=(138+92*m+62*n+detail)*Math.exp(-(((r-1725)/331)**2))
  const high=peak+folds+detail
  return -72+smooth(1300,1680,r)*(94+Math.max(high,front))
}

export function sky(scene:T.Scene,climate:Climate){
  const dome=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
    uniforms:climate.uniforms,depthWrite:false,side:T.BackSide,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:common+`
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float cosine=max(dot(d,uSun),0.);
        float high=max(d.y,0.);
        vec2 st=d.xz/(high+.103)*2.74+vec2(.007,.003)*uWind;
        float coarse=fbm(st*.97);
        float wisps=fbm(st*vec2(5.6,8.04)+coarse);
        float clouds=.74*coarse+.26*wisps+.095*fbm(st*23.1);
        float coverage=smoothstep(.72-uCloud*.52,.985-uCloud*.52,clouds);
        vec3 light=horizon(d);
        vec3 lit=vec3(.94,.98,1.03)*uAmbient+uSolar*(.1+.43*pow(cosine,12.));
        vec3 dark=mix(light*vec3(.54,.59,.65),vec3(.214,.25,.296),uCloud);
        float billow=smoothstep(.37,.838,clouds+.234*(wisps-.5));
        vec3 cloud=mix(lit,dark,billow);
        cloud+=uSolar*pow(cosine,38.)*(.13+coverage*(1.-coverage));
        vec3 col=mix(light,cloud,coverage*smoothstep(0.,.214,high));
        col+=uSolar*(.16*pow(cosine,8.)+.82*pow(cosine,220.)+4.6*smoothstep(.99991,.99999,cosine))*(1.-coverage*.982);
        gl_FragColor=vec4(col,1.);
      }`
  }))
  dome.frustumCulled=false;dome.layers.enable(1);dome.renderOrder=90
  scene.add(dome)
  const geo=new T.BufferGeometry(),positions=[],indices=[]
  const steps=816,rows=39
  for(let j=0;j<=rows;j++)for(let i=0;i<=steps;i++){
    const a=i/steps*TAU,t=j/rows
    const sx=Math.sin(a),cz=-Math.cos(a)
    const r=1310+1830*t+109*noise(sx*3.7,cz*3.7)
    const x=sx*r,z=cz*r
    positions.push(x,alpineHeight(x,z,r),z)
    if(j<rows&&i<steps){
      const k=j*(steps+1)+i
      indices.push(k,k+1,k+steps+1,k+1,k+steps+2,k+steps+1)
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  const peaks=new T.Mesh(geo,new T.ShaderMaterial({
    uniforms:climate.uniforms,side:T.DoubleSide,
    vertexShader:`
      varying vec3 vPoint,vNormal;
      void main(){vPoint=position;vNormal=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:common+`
      varying vec3 vPoint,vNormal;
      void main(){
        vec3 n=normalize(vNormal);
        if(n.y<0.) n=-n;
        vec3 d=normalize(vPoint-cameraPosition);
        float altitude=vPoint.y;
        vec2 p=vec2(vPoint.x+vPoint.z*.616,vPoint.z*.72-vPoint.y*1.35);
        vec2 q=vec2(vPoint.z-vPoint.x*.319,vPoint.x*.7+vPoint.y*1.08);
        float strata=fbm(p*vec2(.049,.012))-.5;
        float flake=fbm(q*vec2(.123,.055)+strata*2.)-.5;
        float grit=.6*strata+.4*flake;
        float face=dot(n,uSun);
        float accumulation=altitude+grit*345.+189.*n.y-56.*face;
        float snow=smoothstep(569.,665.,accumulation)*(1.-smoothstep(.47,.83,1.-n.y-.51*strata));
        vec3 stone=mix(vec3(.036,.056,.076),vec3(.203,.204,.194),sat(.38+1.35*grit));
        float timber=1.-smoothstep(198.,371.,altitude+.88*strata*146.);
        vec3 rock=mix(stone,vec3(.017,.052,.046)*(.74+grit*1.3),timber);
        vec3 fill=vec3(.31,.427,.57)*uAmbient*(.83+.32*n.y);
        vec3 col=mix(rock,vec3(.75,.804,.836),snow)*(fill+uSolar*.82*sat(face));
        float span=length(cameraPosition-vPoint);
        float haze=1.-exp(-span*uFog*(.089+.072*timber));
        float veil=1.-smoothstep(27.,327.,altitude+(fbm(p*.003)-.5)*181.);
        haze=mix(haze,.883,veil*.81);
        vec3 mist=mix(vec3(.379,.465,.531)*uAmbient,horizon(d),.32+.39*veil);
        mist+=uSolar*.141*pow(sat(dot(uSun,d)),7.);
        gl_FragColor=vec4(mix(col,mist,haze),1.);
      }`
  }))
  peaks.layers.enable(1)
  scene.add(peaks)
}
