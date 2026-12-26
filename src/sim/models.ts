export type Model = {
  id:number,name:string,badge:string,engine:'flat6'|'v6'|'v8',drive:'RWD'|'AWD'|'4WD',
  width:number,length:number,height:number,radius:number,track:number,wheelbase:number,
  mass:number,frontLoad:number,cg:number,travel:number,rideHz:number,grip:number,steer:number,
  crank:number,idle:number,limit:number,torque:number[],gears:number[],final:number,area:number,
  pigment:string,seat:number,eye:number
}
// All lengths in metres, torque in N·m. Torque knots are evenly spaced from idle to fuel cut.
export const fleet:Model[]=[
  {id:0,name:'Peregrine S6',badge:'PEREGRINE',engine:'flat6',drive:'RWD',
   width:1.96,length:4.58,height:1.31,radius:.345,track:1.64,wheelbase:2.63,
   mass:1490,frontLoad:.405,cg:.45,travel:.117,rideHz:2.02,grip:1.28,steer:.565,
   crank:.55,idle:830,limit:8000,torque:[270,414,559,644,676,655,608,515],
   gears:[3.1,3.44,2.22,1.61,1.25,1.0,.81],final:3.65,area:.62,
   pigment:'#517a67',seat:-.38,eye:1.035},
  {id:1,name:'Akari GT',badge:'AKARI',engine:'v6',drive:'AWD',
   width:1.97,length:4.74,height:1.385,radius:.355,track:1.65,wheelbase:2.79,
   mass:1710,frontLoad:.546,cg:.485,travel:.13,rideHz:1.93,grip:1.22,steer:.537,
   crank:.615,idle:775,limit:7380,torque:[275,386,560,659,706,678,631,563],
   gears:[3.2,3.62,2.14,1.58,1.24,1,.82],final:3.64,area:.67,
   pigment:'#465e82',seat:.395,eye:1.08},
  {id:2,name:'Summit V8',badge:'SUMMIT',engine:'v8',drive:'4WD',
   width:2.11,length:5.29,height:1.92,radius:.426,track:1.77,wheelbase:3.16,
   mass:2580,frontLoad:.529,cg:.715,travel:.226,rideHz:1.36,grip:1.02,steer:.615,
   crank:.71,idle:645,limit:6180,torque:[371,467,534,625,664,648,598,491],
   gears:[3.2,4.22,2.58,1.7,1.24,.94,.72],final:3.83,area:1.08,
   pigment:'#dfe3e1',seat:-.44,eye:1.53}
]
export type Control = {throttle:number,brake:number,steer:number,handbrake:boolean,boost:boolean}
