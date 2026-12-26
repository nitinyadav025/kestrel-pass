import {canvasImage} from './canvas'

export function signs(){
  const {ctx:c,texture}=canvasImage(2048,1280)
  const colors=['#364038','#1471a3','#126088','#0f618c','#136694','#a83e22','#d89614','#085b8b',
    '#124568','#4c4b36','#965032','#734031','#3b5b4b','#bb8311','#a02a19','#126088','#1c3839','#963d2d','#233048','#e4b76c']
  function text(t:string,x:number,y:number,size:number,font=700){
    c.font=font+' '+size+'px "Adwaita", sans-serif'
    c.fillText(t,x,y)
  }
  function wing(x:number,y:number,size:number){
    c.save();c.translate(x,y);c.scale(size,size)
    for(let i=0;i<3;i++){
      c.beginPath();c.moveTo(-44+9*i,-28+16*i);c.lineTo(49-17*i,-28+16*i)
      c.lineTo(26-15*i,-16+16*i);c.lineTo(-35+9*i,-16+16*i);c.closePath();c.fill()
    }
    c.restore()
  }
  for(let i=0;i<20;i++){
    c.save();c.translate(i%4*512,Math.floor(i/4)*256)
    c.fillStyle=colors[i];c.fillRect(0,0,512,256)
    c.textAlign='center';c.fillStyle='#f2efdb';c.strokeStyle='#f2efdb'
    c.lineWidth=6;c.strokeRect(13,13,486,230)
    if(i>=16){
      c.fillStyle=i===19?'#231f22':'#eee7cd'
      text(['N O R T H','ALDER','QUAY  04','HARBOR'][i-16],256,132,76,900)
      text(['C O F F E E','M O T O R S','F I S H   M A R K E T','B O O K S'][i-16],256,202,34)
    }else if(i===0){
      c.fillStyle='#f6a04d';wing(256,63,1.03)
      c.fillStyle='#fff0da'
      text('KESTREL PASS',256,156,59,900)
      text('F O R E S T    R E S E R V E',256,209,23)
    }else if(i<=4){
      text(['','Hemlock Run','Mill Creek','Orchard Valley','Kestrel Pass'][i],256,105,i===3?48:56)
      text(['','FOREST RD','TIMBER MILL','FARM LOOP','SUMMIT'][i],199,194,35)
      c.lineWidth=13;c.beginPath();c.moveTo(357,178);c.lineTo(451,178)
      c.moveTo(423,146);c.lineTo(452,178);c.lineTo(423,210);c.stroke()
    }else if(i===5){
      text('MILL CREEK',256,118,69,900)
      text('T I M B E R   C O.',256,197,38)
    }else if(i===6||i===13){
      c.fillStyle='#1a1a16'
      for(const x of [20,246]){
        c.beginPath();c.moveTo(x,22);c.lineTo(x+115,22);c.lineTo(x+226,128);c.lineTo(x+115,234)
        c.lineTo(x,234);c.lineTo(x+111,128);c.closePath();c.fill()
      }
    }else if(i===7)text('P',256,209,208)
    else if(i===8){text('TRAILHEAD',256,109,63);text('P A R K I N G',256,196,43)}
    else if(i===9){text('HEMLOCK',256,118,62);text('RANGER STATION',256,192,38)}
    else if(i===10){text('CIDER',256,119,95,900);text('ORCHARD FARM',256,200,43)}
    else if(i===11){text('LOG TRUCKS',256,111,58);text('YIELD',256,201,76)}
    else if(i===12){text('KESTREL',256,114,73);text('ELEV.  1 420 M',256,201,43)}
    else if(i===14){text('STOP',256,173,116,900)}
    else{ text('ALDER QUAY',256,112,61,900);text('WATERFRONT',256,201,38)}
    c.restore()
  }
  return texture
}
