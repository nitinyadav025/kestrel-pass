import * as T from 'three'
import {mix,noise,seeded,smooth} from '../math'
import {floorReflection} from './reflections'
import {common, type Climate} from './light'

/** One texture lookup can supply mineral aggregate, tar, moisture and scattered litter. */
function surfaceAtlas(){
  const n=1024,r=seeded(1202),a=new Uint8Array(n*n*4)
  // Blend the two ends of each octave before enabling repeat sampling.
  // Otherwise the largest moisture pattern jumps at each 6.17 m tile edge.
  function tile(x:number,y:number,f:number){
    const kx=smooth(0,128,x),ky=smooth(0,128,y)
    const low=noise(x*f,y*f)
    const a=x<128?mix(noise((x+n)*f,y*f),low,kx):low
    if(y>=128)return a
    const high=noise(x*f,(y+n)*f)
    return mix(x<128?mix(noise((x+n)*f,(y+n)*f),high,kx):high,a,ky)
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4
    const stone=tile(x,y,.23)*.35+tile(x,y,.48)*.28+r()*.37
    a[i]=Math.round(255*stone)
    a[i+2]=Math.floor(255*(.42*tile(x,y,1/64)+.31*tile(x,y,1/31)+.17*tile(x,y,1/15)+.1*tile(x,y,1/5)))
  }
  const pixel=(x:number,y:number,ch:number,v:number)=>{a[(((y&1023)*1024)+(x&1023))*4+ch]=v}
  function crack(x:number,y:number,angle:number,len:number,depth:number){
    for(let j=0;j<len;j++){
      angle+=(r()-.5)*.57
      pixel(Math.round(x),Math.round(y),1,depth?240:147)
      if(depth)pixel(Math.round(x+1),Math.round(y),1,122)
      if(depth&&r()<.04)crack(x,y,angle+(r()>.5?1:-1),r()*47,depth-1)
      x+=Math.cos(angle);y+=Math.sin(angle)
    }
  }
  for(let i=0;i<16;i++)crack(r()*n,r()*n,r()*6.28,44+r()*267,i%2)
  for(let i=0;i<870;i++){
    const x=r()*n,y=r()*n,dir=r()*6.28,size=1+r()*4,tint=60+r()*190
    for(let j=-6;j<=6;j++)for(let k=-6;k<=6;k++){
      const u=(j*Math.cos(dir)+k*Math.sin(dir))/size,v=(j*Math.sin(dir)-k*Math.cos(dir))/size
      if(Math.abs(u)+v*v*2<1)pixel(Math.floor(x+j),Math.floor(y+k),3,tint*(1-Math.abs(v)*.45))
    }
  }
  const tex=new T.DataTexture(a,n,n,T.RGBAFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true
  return tex
}
export function groundMaterial(env:Climate,ao:T.Texture){
  return new T.ShaderMaterial({
    uniforms:{...env.uniforms,uAggregate:{value:surfaceAtlas()},uAO:{value:ao}},
    side:T.DoubleSide,
    vertexShader:`
      attribute vec4 trail;
      varying vec4 tr;
      varying vec3 pos,vN;
      void main(){
        tr=trail;pos=position;vN=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:common+floorReflection+`
      varying vec4 tr;
      varying vec3 pos,vN;
      uniform sampler2D uAggregate,uAO;
      float stripe(float d,float width){
        float aa=min(.9,max(.009,fwidth(d)*.59));
        return 1.-smoothstep(width-aa,width+aa,abs(d));
      }
      void main(){
        vec3 n=normalize(vN);if(n.y<0.)n=-n;
        float dist=length(cameraPosition-pos);
        vec2 p=pos.xz;
        float cover=texture2D(uAO,(p+vec2(1280.,1152.))/2560.).r;
        if(uCapture>.5){
          vec3 soil=mix(vec3(.113,.121,.061),vec3(.045,.068,.039),cover);
          if(abs(tr.z)>.01)soil=tr.z<0.?vec3(.149,.088,.043):vec3(.055,.062,.068);
          gl_FragColor=vec4(air(soil*irradiance(n,.72),pos),1.);
          return;
        }
        vec4 grain=texture2D(uAggregate,p*.162);
        vec4 wear=texture2D(uAggregate,p*.045+.28);
        float stone=grain.r*.95+wear.r*.46-.705+(texture2D(uAggregate,p*.73).r-.5)*.64;
        float patchiness=wear.b;
        float damp=grain.b*.538+patchiness*.34+.122*rnd(p*1.093);
        float broad=rnd(p*.16);
        vec3 base=vec3(.08);float gloss=0.,wet=uWet;
        float tar=0.;
        if(abs(tr.z)<.01){
          float valley=smoothstep(70.,360.,pos.z+35.*broad)*smoothstep(8.,36.,tr.x);
          float furrows=.5+.5*sin(p.x*1.9+p.y*.56+.14*noiseL(p*.019));
          vec3 pasture=mix(vec3(.034,.063,.027),vec3(.186,.195,.075),damp);
          vec3 field=mix(vec3(.213,.169,.081),vec3(.129,.201,.068),step(.45,rnd(floor(p*.008))));
          pasture=mix(pasture,field*(.81+furrows*.25),valley);
          float rock=smoothstep(.11,.41,1.-n.y+.18*grain.b+.055*wear.r);
          vec3 arc=mix(vec3(.088,.084,.069),vec3(.235,.24,.226),grain.b);
          float dirt=1.-smoothstep(.47,1.65,tr.x+stone*.9);
          vec3 duff=mix(vec3(.044,.028,.018),vec3(.133,.096,.041),wear.b+.36*stone);
          pasture=mix(pasture,duff,smoothstep(.09,1.,cover+grain.b*.32));
          base=mix(mix(pasture,arc,rock),vec3(.131,.106,.075),dirt);
          base*=.45+.32*broad+.67*damp+stone*.95;
          base*=mix(vec3(1.),vec3(.45,.5,.4),cover);
          base*=1.-.22*wet;
        }else{
          float lat=tr.x,w=abs(tr.z),edge=w-abs(lat),arc=tr.y;
          bool lot=tr.z>20.;
          bool dirt=tr.z<0.;
          float tire=lot?0.:1.-smoothstep(.09,.62,abs(abs(abs(lat)-w*.5)-.79));
          if(lot&&abs(lat)<6.18)tire=(1.-smoothstep(.13,.47,abs(abs(mod(lat+2.05,4.1)-2.05)-.81)))*
            smoothstep(-3.,.3,p.y)*(1.-smoothstep(2.,8.,p.y))*.7;
          float pooled=smoothstep(.488,.617,damp+.052*stone-.023*tire)*wet;
          float mineral=grain.g*(1.-smoothstep(1.,38.,dist));
          float joint=1.-smoothstep(.006,.043,abs(fract(arc*.058+.05*grain.b)-.5)*17.);
          if(lot)joint=0.;
          float charcoal=.069+.082*stone+.024*(wear.r-.5)+.023*(patchiness-.5);
          if(lot)charcoal+=.009;
          base=vec3(.94,.975,1.)*charcoal;
          base*=1.-.19*tire-.41*mineral-.22*joint;
          base*=1.-wet*.24-pooled*.25;
          float paint=0.;vec3 paintColor=vec3(.73,.75,.69);
          if(dirt){
            base=mix(vec3(.14,.081,.041),vec3(.315,.221,.138),damp+stone*.56);
            base*=1.-tire*.31-.25*wet-pooled*.18;
            base*=.81+stone*.97+.38*wear.b;
          }else if(lot){
            vec2 local=p;
            float stall=abs(mod(local.x+2.05,4.1)-2.05);
            float line=stripe(stall-2.05,.055)*step(abs(local.x),10.34)*step(-3.35,local.y)*step(local.y,3.94);
            line=max(line,stripe(local.y+3.26,.055)*step(abs(local.x),10.31));
            line=max(line,stripe(abs(p.x)-18.85,.065)*step(p.y,11.));
            paint=line;
          }else{
            float central=stripe(abs(lat)-.115,.054)*step(4.2,w);
            central=max(central,stripe(lat,.073)*step(w,4.19)*step(mod(arc,10.),4.6));
            float line=stripe(edge-.23,.071);
            paint=max(central,line)*tr.w;
            paintColor=mix(paintColor,vec3(.93,.55,.083),step(.01,central));
          }
          paint*=smoothstep(.08,.5,grain.r+patchiness*.28-mineral*.47-.07);
          base=mix(base,paintColor*(.64+stone*.48-.21*wet),paint);
          float shoulder=lot?0.:1.-smoothstep(-.62,.09,edge+.39*(grain.b-.5)+stone*.21);
          base=mix(base,vec3(.184,.157,.127)*(.43+grain.r*.73+wear.b*.51+stone),shoulder);
          float litter=lot?smoothstep(3.,14.,abs(p.x)):1.-smoothstep(.08,dirt?4.:1.67,edge);
          base=mix(base,mix(vec3(.23,.084,.017),vec3(.63,.35,.041),grain.a),litter*smoothstep(.06,.48,grain.a));
          tar=1.-shoulder;
          gloss=tar*(dirt?.18:.96)*(.095+wet*.368+pooled*.74);
          base*=1.-cover*.27;
        }
        float visibility=shadeAt(pos);
        vec3 col=base*irradiance(n,visibility*(1.-.52*cover));
        vec3 view=normalize(cameraPosition-pos);
        if(gloss>.01){
          vec2 micro=(grain.rb-.5)*vec2(.076,.134)+.055*(wear.rb-.5);
          vec3 bump=normalize(n+vec3(micro.x,0.,micro.y));
          vec3 reflected=reflect(-view,bump);
          float fresnel=.048+.81*pow(1.-sat(dot(view,bump)),4.);
          float highlight=pow(sat(dot(reflected,uSun)),94.);
          vec3 env=horizon(reflected)*.46;
          if(uRoad>.5)env=reflection(reflected,uRoad>1.5?1.2:2.36);
          float sun=visibility*highlight;
          if(uReflecting>.5&&dist<28.){
            vec4 reflectedCar=onFloor(micro*.154,.003+.011*(1.-gloss));
            env=mix(env,reflectedCar.rgb,reflectedCar.a);
            sun*=1.-reflectedCar.a;
            col*=1.-reflectedCar.a*gloss*.61;
          }
          col+=gloss*(env*fresnel*(uRoad>.5?.87:.15)+uSolar*sun*.67);
        }
        vec3 delta=pos-uCar;
        if(abs(delta.y)<5.){
          float f=dot(delta.xz,uDrive.xy);
          float l=abs(dot(delta.xz,vec2(-uDrive.y,uDrive.x)));
          float rear=-f-uHead.y*.5;
          if(f>0.)col+=beam(pos)*(.09+base*.39+gloss*.085);
          float red=exp(-sq((l-.69)*2.6)-sq((rear-.23)*.44));
          float blue=exp(-sq((l-.63)*2.1)-sq((rear-.54)*.99));
          col+=red*((vec3(.68,.015,.004)*(uDrive.w+.16*uHead.x))+.21*vec3(uHead.w))*(.22+gloss);
          col+=blue*(vec3(.014,.083,.282)*uDrive.z+vec3(1.34,.24,.026)*uFlash);
          float pad=length(vec2(f/(uHead.y*.62+.01),l/(uHead.z*.67+.01)));
          col*=mix(.22,1.,smoothstep(.45,1.1,pad));
        }
        gl_FragColor=vec4(air(max(col,vec3(.0004)),pos),1.);
      }`
  })
}
