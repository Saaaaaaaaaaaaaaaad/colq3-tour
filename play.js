import * as THREE from 'three';
import { createIntro, word, paper, PAPER } from './intro.js';
import { createWorld } from './world.js';
import { createTouch } from './touch.js';
import { createNav } from './nav.js';
const $=id=>document.getElementById(id), V=(x,y,z)=>new THREE.Vector3(x,y,z);
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), mix=(a,b,t)=>a+(b-a)*t, ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches, phone=matchMedia('(pointer:coarse)').matches;

/* THE WALK, ROOM BY ROOM. To add a room, add one more block at the end: no other number has to change.
   Every second is the room's own: 0 = where the room before it ended.
   walk   [second, eye, look, wide]   eye in metres, z is up. look = a point [x,y,z], or [turn, tilt] in degrees
          (turn 0 = to the Nile, + = left). Between two lines the head turns the short way round.
          wide 0..1 = how far the view opens: 1 while you stand and look round.
   looks  [from, to] ranges for slower panoramas. Gestures get their own time automatically.
   moves  name:[from, to]  what opens or flies while you walk; a 1 at the end = a door, always open when you pass
   says   [second, word c# in type.ps1]             stops  [second, word c#] = the dots on the line, first one = the pin
   tap    [move, [x,y,z], [from, to], name]         see    models shown here (only used without assets/seen.json)
   file   [name, bytes] = the room's own model      gate   the walk waits at this second until that model is in
   play   [what, [from, to], [x,y,z], word, needed part, card label]   use plays for several (touch.js)
   lamps  the four evening lights [x, y, z, strength]           cut  true = you get there by a short fade          */
const ROOMS=[
 {id:'arrival', word:'s0', pin:[-19,-18,3], see:{lobby:2,store:20}, far:1,
  looks:[[13.4,15]],
  walk:[
   [0,   [-50,-44,25],       [-9,-7,3]],              // from the air
   [4.4, [-36.5,-25,5.6],    [-14,-15,3]],
   [7,   [-29.8,-19,1.6],    [-86,4]],                // under the linen
   [9.4, [-24.6,-18.9,1.6],  [-112,4],.3],            // trees and golden grass
   [11.8,[-18.8,-19.2,1.6],  [-104,4],.6],
   [13.4,[-15.4,-19.5,1.62], [-72,6],1],              // the court: stand and look round
   [15,  [-14.3,-19.4,1.62], [-34,2],1],
   [16.6,[-13.3,-19.1,1.62], [-11,-7],1],             // the still pool mirrors the building
   [18.4,[-12.45,-19,1.62],  [-6,-9],1],
   [20,  [-10,-19.2,1.6],    [-16,4],.6],
   [22,  [-6.9,-17.8,1.6],   [-4,7],.2],              // under the oak slats
   [24,  [-5.95,-13,1.62],   [0,5]],
   [25.6,[-5.92,-9.4,1.62],  [0,2]]],
  moves:{linen:[7.6,14], awning:[14,18], slats:[19.6,24], doors:[22.4,25.4,1]},
  play:['pool',[15.2,19.4],[-12.3,-14.6,-.2],'t0'],
  says:[[0,0],[7.4,1],[14.2,2],[20.4,3]],
  stops:[[0,0],[8.4,1],[16,2],[21.4,3]],
  tap:[['linen',[-20,-17.8,3.1],[7.4,14],'The linen canopy'],['awning',[-11.9,-8.4,2.9],[13.6,19.6],'The window shutters'],
   ['slats',[-6.9,-11.5,3.2],[19.2,23.2],'The oak screen'],['doors',[-5.95,-7.6,1.15],[21,24.4],'The doors']]},

 {id:'lobby', word:'s1', pin:[-7,-3,6], see:{lobby:0,store:0},
  looks:[[3.4,13.6]],
  walk:[
   [1.1, [-5.92,-7.2,1.62],  [0,2]],
   [2.6, [-6.15,-5.1,1.62],  [4,6],.6],
   [3.8, [-6.6,-4.25,1.62],  [14,10],1],              // out of the low linen into 12 m of height: stand and look round
   [5.2, [-7.3,-4.1,1.62],   [48,6],1],               // desk and stair
   [6.8, [-8.4,-3.9,1.62],   [94,-1],1],              // the lounge
   [8.2, [-8.9,-3.78,1.62],  [125,-2],1],             // the window seat over the pool
   [9.9, [-8.6,-3.5,1.62],   [80,1],1],
   [11.4,[-7.9,-3.2,1.62],   [26,9],1],
   [12.8,[-7.2,-3,1.62],     [-24,11],1],
   [14,  [-6.95,-2.82,1.62], [-56,11],1],             // the makers' wall
   [16.2,[-6.62,-2.12,1.62], [-65,15],1],
   [17.7,[-6.25,-.6,1.62],   [-16,5],.5],
   [19.4,[-5.95,1.5,1.62],   [0,2]]],
  moves:{lamp:[4,4.8], chips:[11,15.2], shop:[16.4,19.6,1]},
  play:['chips',[13.6,16.8],[-4,-1.7,3.5],'t1'],
  says:[[.4,5],[4.4,7],[12.4,6]],
  stops:[[3.4,5],[6.4,7],[14.2,6]],
  tap:[['lamp',[-8.57,-.22,1.17],[3.6,12],'The lamp'],
   ['shop',[-5.9,3.2,1.25],[17.8,19.8],'The store door']]},

 {id:'store', word:'s2', pin:[-10,9,11], file:['store',2.04e6], gate:-2.4, see:{store:0,lobby:0}, far:1,
  lamps:[[-6,7,3.6,24],[-9,11,3.4,20],[-12.5,8.8,3,18],[-12.15,4.85,1.2,8,4]], // the projector stays on by day
  looks:[[2.4,4],[18.1,20],[25,25.6],[28.6,30]],
  walk:[
   [1.2, [-5.93,3.4,1.62],   [2,3],.4],
   [2.4, [-6.1,4.5,1.62],    [14,5],1],               // just inside: stand and look round
   [3.9, [-6.5,4.48,1.62],   [52,4],1],               // island, hanging cloth, stair
   [5.4, [-7.9,4.11,1.62],   [83,-3],1],              // south of the island, through the oak portal
   [7.4, [-10.95,4.4,1.62],  [88,-6],.9],
   [8.2, [-11.81,4.4,1.65],  [86,-9],1],
   [9.6, [-12.18,3.78,1.7],  [73,-11],1],             // step off the lamp axis to separate chair and shadow
   [12.1,[-12.48,3.56,1.87], [65,-16],1],
   [13.5,[-11.75,4.38,1.65], [86,-9],1],
   [14.3,[-10.8,4.45,1.62],  [81,-5],1],
   [16.1,[-8.05,4.1,1.62],   [27,3],1],
   [17.5,[-6.45,4.4,1.62],   [16,5],1],
   [18.4,[-6.15,5,1.62],     [-8,4],1],               // the counter and the Nile
   [19.8,[-6.1,5.4,1.62],    [-52,2],1],              // six makers
   [22.2,[-6.1,7.8,1.62],    [-60,1],.7],
   [23.8,[-6.15,9.2,1.62],   [-14,1],.5],
   [25.2,[-6.6,10,1.62],     [36,0],.6],              // the counter
   [27.2,[-9,10.1,1.62],     [62,0],.7],
   [29,  [-10.3,8.9,1.62],   [96,4],1],               // try-it seats
   [30.6,[-9.6,7.7,1.62],    [49,25],1],              // the cloth: twelve linens, from below
   [32.6,[-9.96,7.22,1.62],  [42,31],1],
   [34,  [-10.9,6.9,1.62],   [48,16],.7],
   [35.6,[-12.8,6.65,2.35],  [14,13],.7],             // up the stair
   [37.2,[-14.7,6.8,3.25],   [-40,2],.9],
   [38.8,[-15,7.3,3.4],      [-88,-11],1],            // the whole shop from the landing
   [39.4,[-15,7.5,3.5],      [-90,-11],1],
   [41.4,[-15,8.6,3.95],     [-52,-5],1],
   [43.2,[-15,10.6,4.8],     [-22,-2],.5],
   [44.6,[-14.8,12.2,5],     [-46,3],.3],
   [45.8,[-13.7,12.6,5.4],   [-90,4],.3],
   [47.8,[-11,12.6,6.62],    [-98,-2],.6]],
  plays:[['chair',[9.2,12.6],[-13.95,4.66,1.14],'turn','chair','seat'],
         ['cloth',[30,33.6],[-11.9,9.75,4.1],'t2','cloth','fabric']],
  says:[[.6,8],[4,9],[8.9,26],[19,10],[24.2,11],[29.8,12],[36.8,13]],
  stops:[[2.2,8],[10.8,26],[19.6,10],[25.4,11],[31.2,12],[38.8,13]]},

 {id:'upstairs', see:{store:0,lobby:0,cafe:10}, far:1,
  lamps:[[-6,7,3.6,24],[-9,11,3.4,20],[-12.5,8.8,3,18],[-7.5,7.5,8.6,24]],
  looks:[[0.3,5],[9.5,12]],
  walk:[
   [1.8,[-10.3,12.4,6.62],  [-44,-2],1],             // the Nile: stand and look round
   [2.2,[-10.1,12.3,6.62],  [-43,-2],1],
   [3.4,[-9.8,12,6.62],     [-72,-3],1],
   [5,  [-9.5,11.4,6.62],   [-120,-3],1],            // sofa, arches, long table
   [6.4,[-9.4,10.3,6.62],   [-143,-3],1],
   [8.4,[-9.35,7.9,6.62],   [-150,-4],.9],
   [9.6,[-9.35,7.1,6.62],   [-182,-6],1],            // over the rail, down to the lobby
   [11.6,[-9.4,6.3,6.62],    [-256,-3],1],            // order table, samples, cloth
   [12.2,[-9.5,6,6.62],      [-260,-3],1],
   [13.8,[-11,4.7,6.62],     [-270,-1],.6],
   [15.8,[-14.7,4.8,6.62],   [-270,0]]],
  moves:{study:[12,15.2,1]},
  says:[[0.6,14]], stops:[[2,14]]},

 {id:'cafe', word:'s3', pin:[-23,0,9], file:['cafe',1466248], gate:-3.2, see:{cafe:0,store:[0,3],lobby:[0,3]}, far:1,
  lamps:[[-24.9,1.25,3.3,26],[-19.4,4.4,3.4,20],[-27.8,-1.5,3.2,18],[-18.8,2.5,8.3,22]],
  looks:[[2,7.35],[9.65,10.55],[18.5,22.3]],
  walk:[
   [1,  [-16.3,4.8,6.62],   [88,0],.4],
   [2.1,[-17.7,4.8,6.62],   [54,1],1],               // the study and its window on the Nile: stand and look round
   [2.6,[-17.9,4.8,6.62],   [52,1],1],
   [4.2,[-18.2,4.8,6.62],   [102,-5],1],             // desks beside the glass
   [6.1,[-18.6,4.75,6.62],  [173,-19],1],            // the blue round table
   [7.6,[-18.95,4.7,6.62],  [218,-8],1],             // keep the books and the floor in view
   [8.7,[-19.45,4.55,6.62], [222,-10],1],
   [9.4,[-19.8,4.36,6.62],  [223,-12],1],
   [10.55,[-20.05,4,6.62],  [161,-9],1],
   [11.7,[-20.3,1.8,6.62],   [97,-9],1],              // over the rail: the cafe below
   [12.8,[-20.95,.4,6.62],   [104,-12],1],
   [13.9,[-21,-1.2,5.4],     [94,-13],1],             // down the oxblood stair
   [15, [-21,-2.9,4.1],     [78,-10],1],
   [16, [-21.5,-3.55,3.9],  [66,-6],1],
   [17.7,[-24.6,-3.6,1.75],  [72,0],1],
   [18.6,[-25.4,-3.4,1.62],  [70,1],1],               // window seats: stand and look round
   [20.2,[-25.5,-3.2,1.62],  [28,3],1],               // the big lamp, the Nile
   [21.8,[-25.2,-2.9,1.62],  [-14,3],1],
   [22.8,[-24.6,-2.5,1.62],  [-30,3],1],              // the bar in green glass
   [24.2,[-22.5,-2.1,1.62],  [-26,3],.6],
   [26.2,[-22.1,1.6,1.62],   [-18,2],.5],
   [27.8,[-22.7,3.2,1.62],   [-48,0],1]],
  play:['shelf',[7.35,9.65],[-16.32,1.4,6.45],'drop','shelf','books'],
  says:[[0.6,16],[7,27],[15.4,15],[22.6,17]], stops:[[1.8,16],[8.5,27],[18.4,15],[26.6,17]]},

 {id:'workshops', word:'s4', pin:[4,-8,10], file:['workshops',1635364], gate:0, cut:1, see:{workshops:0,lobby:[0,5]}, far:1,
  lamps:[[1.8,-1.3,3.4,28],[8.5,-1,3.2,20],[1.5,-9,3.2,18],[2,-8.5,8.2,24]],
  looks:[[3.6,5.8],[9.6,10.55],[26.6,33]],
  walk:[
   [0.8,[-6.4,1.75,1.62],   [-90,2]],
   [2.4, [-4.6,1.75,1.62],   [-90,1],.2],
   [3.6, [-2.9,1.65,1.62],   [-82,3],1],              // stand and look round
   [4.4, [-2.4,1.5,1.62],    [-72,3],1],              // window seat
   [6.4, [-2.75,1.51,1.68],  [-128,-9],1],             // the long table
   [8.8, [-2.31,1.18,1.65],  [-137,-12],1],
   [10.6,[-2,1.3,1.62],      [-168,2],1],             // chisel wall, machines behind glass
   [12.2,[.2,.9,1.62],       [-152,0],.9],
   [14,  [3.8,.75,1.62],     [-128,2],.8],
   [15.6,[7.2,.7,1.62],      [-112,3],.9],            // stair, coffee table, timber boards
   [17.2,[9.8,.5,1.62],      [-142,1],.8],
   [18.6,[11.4,.1,1.7],      [-205,-1],.8],           // the head goes round past the machines, not past the empty corner
   [20,  [11.8,-1.2,2.25],   [-268,-4],1],            // up the stair, looking back
   [21.4,[11.8,-2.7,3.45],   [72,-8],1],              // the whole hall
   [22,  [11.8,-3,3.65],     [72,-8],1],
   [23.4,[11.2,-3.8,4.1],    [66,-9],.9],
   [25.2,[8.6,-3.85,6],      [52,-13],.9],
   [26.6,[7.13,-4.24,6.62],  [14,-9],1],              // Nile window above the long table
   [27.7,[6.92,-4.69,6.62],  [42,-17],1],             // over the rail to the workshop below
   [29.4,[6.28,-5.42,6.62],  [108,-7],1],             // pin-up wall at the end of the drawing table
   [30.4,[6.2,-5.73,6.62],   [122,-13],.95],
   [31.5,[6.25,-6.01,6.62],  [141,-15],.9],           // drawings and tools
   [33,  [6.58,-6.76,6.62],  [181,-7],1]],
  moves:{hall:[1,3.2,1]},
  play:['table',[5.8,9.6],[-.2,-1.2,.75],'t4','bench0'],
  says:[[0.8,18],[5.8,19],[28.9,20]], stops:[[3.2,18],[7,19],[30.1,20]]},

 {id:'loft', word:'s5', pin:[22,-6,9], file:['loft',2516080], gate:0, cut:1, see:{loft:0}, far:1,
  lamps:[[19.2,-4.6,2.8,18],[22.6,-5.6,2.3,16],[23.5,-5.5,5.2,16],[22.8,-5,8.2,18]],
  looks:[[7.3,7.85],[10.2,17.5],[25.65,25.75],[27.8,28],[35.65,40.7],[43.8,50.6]],
  walk:[
   [0.8,[13.4,-8.1,1.62],   [-86,6],.3],             // its garden end
   [2.4,[15.3,-8.1,1.62],   [-101,4],.8],            // olive tree, light cuts in the shared wall
   [4,  [16.36,-7.42,1.62], [-127,-4],1],            // the wall two homes share
   [6.8,[16.86,-7.78,1.62], [-138,-7],1],
   [8.2,[17.3,-7.9,1.62],   [-60,2],.8],
   [9.2,[18.5,-7.2,1.62],   [-22,2],1],
   [10.2,[19.1,-6.6,1.62],   [-62,1],1],              // stand and look round
   [12.45,[19.4,-6.6,1.62],  [-137,0],1],             // kitchen
   [14.4,[19.3,-6.5,1.62],   [-74,0],1],              // table for six
   [16,[19.1,-6.3,1.62],   [-20,3],1],              // sofa, piano
   [17.6,[18.6,-5.9,1.62],   [30,9],1],               // stair and tall window
   [18.9,[17.1,-4.9,1.62],   [8,8],.8],
   [20.1,[16.8,-3.6,1.95],   [-40,4],.8],
   [21.2,[17.5,-2.65,2.75],  [-92,-2],.9],
   [23,[19.6,-2.65,4],     [-138,-8],1],            // over the living room
   [24.4,[21.2,-2.75,4.62],  [-104,-4],1],
   [25.6,[21.7,-3.9,4.62],   [-50,-3],1],             // the studio: books
   [26.4,[21.85,-4.4,4.62],  [-50,-3],1],
   [27.6,[22.2,-5.7,4.62],   [-106,-4],1],            // the workbench
   [28.1,[22.2,-6,4.62],     [-109,-4],1],
   [29.6,[21.75,-7.8,4.62],  [-128,0],.8],
   [30.8,[21.9,-8.9,4.7],    [-100,6],.6],
   [32.2,[23.4,-8.95,5.7],   [-52,-9],.7],
   [34,[23.7,-7.2,7.1],    [4,-1],.9],
   [35.4,[23.1,-5.95,7.62],  [16,-5],1],              // the bedroom: stand and look round
   [37.4,[22.9,-5.9,7.62],   [-41,-3],1],
   [40,[22.5,-5.9,7.62],   [50,-3],1],
   [41.2,[21.8,-5.9,7.62],   [88,-2],.7],
   [42.6,[20.2,-5.9,7.62],   [94,-3],.8],
   [43.8,[19.4,-5.7,7.62],   [112,-4],1],             // the terrace
   [46,[19.2,-5.5,7.62],   [34,-2],1],              // the Nile
   [48.2,[18.9,-5.2,7.62],   [-44,-4],1],
   [50.6,[18.8,-5.1,7.62],   [26,-2],1]],
  moves:{patio:[6.2,8.4], terrace:[38.8,42,1]},
  play:['wall',[3.2,7.3],[18.7,-9.5,1.3],'t5'],
  says:[[0.8,21],[9.8,22],[24.6,23],[34.6,24],[42.8,25]], stops:[[1,21],[10.2,22],[25.6,23],[35,24],[45,25]]},
];
/* the rooms become one long walk */
const path=[], mech={}, chapters=[], spots=[], plays=[], SPACES=[], cuts=[[0,7]], rad=Math.PI/180;      // cuts = film bars
{let t0=0; for(const r of ROOMS){
  r.from=t0;
  r.walk.forEach(([t,eye,look,wide=0],i)=>{
    let turn,tilt; if(look.length==2)[turn,tilt]=look.map(v=>v*rad); else{const[x,y,z]=look.map((v,k)=>v-eye[k]);turn=Math.atan2(-x,y);tilt=Math.atan2(z,Math.hypot(x,y))}
    const was=path.length?path.at(-1).v[3]:turn; turn=was+Math.atan2(Math.sin(turn-was),Math.cos(turn-was));
    path.push({s:t0+t,v:[...eye,turn,tilt,wide],cut:!i&&!!r.cut})});
  for(const k in r.moves){const[a,b,door]=r.moves[k];mech[k]={from:t0+a,to:t0+b,door}}
  for(const[t,c]of r.says||[])chapters.push([t0+t,c]);
  for(const[m,at,[a,b],name]of r.tap||[])spots.push({m,at,s:[t0+a,t0+b],name});
  for(const[id,[a,b],at,word,need,label=r.word]of r.plays||(r.play?[r.play]:[]))plays.push({id,s:[t0+a,t0+b],at,word,need,label});
  if(r.pin)SPACES.push({word:r.word,pin:r.pin,from:t0,stops:[]});
  for(const[t,c]of r.stops||[])SPACES.at(-1).stops.push([t0+t,c]);
  r.to=t0=path.at(-1).s;
}}
const MAP=path.map(p=>p.s.toFixed(1)+p.v.slice(0,3).map(v=>v.toFixed(2))).join().split('').reduce((h,c)=>(h*33^c.charCodeAt(0))>>>0,5381).toString(36);   // changes with the walk: then work/seen.js has to run again
const END=path.at(-1).s, roomAt=s=>Math.max(0,ROOMS.findLastIndex(r=>s>=r.from));
const canvas=$('view'), renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
renderer.toneMapping=THREE.NeutralToneMapping; renderer.toneMappingExposure=1;
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap; renderer.shadowMap.autoUpdate=false;
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(60,1,.12,900); camera.up.set(0,0,1); camera.rotation.order='ZXY';
const HAZE=new THREE.Color('#ecdfca'), SKY=new THREE.Color('#9dbfd2'); scene.background=HAZE; scene.fog=new THREE.Fog(HAZE,70,430);
const dusk={value:0}, haze={value:HAZE.clone()}, skyc={value:SKY.clone()};
const sunDir=V(-.42,-.62,.78).normalize(), sun=new THREE.DirectionalLight('#fff3e0',2.5); sun.castShadow=true; sun.shadow.mapSize.setScalar(phone?2048:4096);
const lamp=new THREE.PointLight('#ffc983',0,7,1.6); lamp.position.set(-8.57,-.25,1.02);
const sky2=new THREE.HemisphereLight('#ffffff','#f0e8dc',2.55);
const nights=[[-5.9,-9,2.6,26],[-8,-3,3.2,34],[-19,-17.6,2.4,16],[-12,-10,2.6,14]].map(([x,y,z,k])=>{const l=new THREE.PointLight('#ffd3a0',0,13,1.5);l.position.set(x,y,z);l.userData.k=k;l.userData.out=[x,y,z,k];return l});
let lit=null;                          // whose lamps are on: the same four lights move along with you, room by room
for(const l of[sun,sky2,lamp,...nights]){l.layers.enableAll();scene.add(l)} scene.add(sun.target);

const skyGLSL=`uniform vec3 haze;uniform vec3 skyc;vec3 skyAt(vec3 d){float h=clamp(d.z,0.,1.);vec3 c=mix(haze,skyc,pow(h,.55));return c+vec3(1.,.72,.42)*pow(max(dot(d,vec3(${sunDir.toArray()})),0.),90.)*.7;}`;
const sky=new THREE.Mesh(new THREE.SphereGeometry(700,24,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{paper,haze,skyc,page:{value:PAPER}},
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:skyGLSL+'uniform float paper;uniform vec3 page;varying vec3 d;void main(){gl_FragColor=vec4(skyAt(normalize(d)),1.);\n#include <tonemapping_fragment>\ngl_FragColor.rgb=mix(gl_FragColor.rgb,page,paper);\n#include <colorspace_fragment>\n}'}));
sky.frustumCulled=false; sky.renderOrder=-1; scene.add(sky);

/* the model (world.js) and the things to do (touch.js) */
const world=createWorld({renderer,scene,camera,sun,sunDir,dusk,haze,skyc,skyGLSL}), parts=world.parts; sky.layers.enable(world.MIRROR);
const touch=createTouch({world,camera,sky,haze,skyc,skyGLSL,plays,calm});
let dirty=true, ready=false;
/* a room's own model is fetched while you are up to two rooms away, one at a time; the walk waits at its gate if needed */
let fetching=null; const nap=ms=>new Promise(r=>setTimeout(r,ms));
function fetchRoom(r){
  return r.asked??=(fetching=(async()=>{for(;;)try{
    await world.load(...r.file); if(r.id=='workshops')scene.add(touch.ready()); while(world.cold)await nap(30); r.in=true; fetching=null; dirty=true; return}catch(e){console.error(e);await nap(4000)}})());
}
const isIn=r=>!r.file||r.in, model=r=>r.file?r:ROOMS.slice(0,ROOMS.indexOf(r)).findLast(q=>q.file)||r;   // upstairs shares the store's file
const limit=()=>{const r=ROOMS.find(r=>r.to>s&&!isIn(r));return r?r.from+(r.gate||0):END};   // the first room ahead that is not in yet

/* moving parts */
const val={}, flip={}, last={}, O=new THREE.Object3D(), posed={};
for(const k in mech){val[k]=0;flip[k]=false}
const auto=k=>clamp((s-mech[k].from)/(mech[k].to-mech[k].from));
const fresh=k=>posed[k]!==val[k]&&(posed[k]=val[k],true);          // only what really moved is worked out again
const many=(id,put)=>{const p=parts[id];if(!p)return;p.at.forEach((a,i)=>{put(a,i);O.updateMatrix();p.mesh.setMatrixAt(i,O.matrix)});p.mesh.instanceMatrix.needsUpdate=true};
function pose(){
  if(fresh('linen'))for(const n of['linenA','linenB'])many(n,a=>{                                   // each bay is pulled to the wall like a curtain
    const bay=Math.round((a[0]+25.9)/4), row=Math.round((a[1]+20.41)/.877), p=ease(val.linen*1.7-bay*.35), front=mix(-20.9,-15.45,p)+row*.1, y=Math.max(a[1],front), k=ease((y-a[1])/.7);
    O.position.set(a[0],y,a[2]-.12*k); O.rotation.set((row%2?1:-1)*1.32*k,0,0)});
  if(fresh('slats'))many('slat',(a,i)=>{                          // slats run to the door and stack
    const front=mix(-17.3,-11.75,ease(val.slats))+i*.125, y=Math.max(a[1],front), run=clamp((y-a[1])/.5);
    O.position.set(a[0],y,a[2]+Math.sin(run*Math.PI)*.05); O.rotation.set(Math.sin(run*Math.PI)*.5,0,0)});
  if(fresh('awning'))many('awning',(a,i)=>{                        // window shades swing out one after another
    const h=1.35*(1-ease(val.awning*2-i/7)); O.position.set(a[0],-7.66-.65*Math.cos(h),2.99-.65*Math.sin(h)); O.rotation.set(h,0,0)});
  const turn=(id,z)=>parts[id]?.list.forEach(p=>p.g.rotation.z=z), d=ease(val.doors)*1.45; turn('doorL',d); turn('doorR',-d); turn('shopdoor',ease(val.shop)*2.75);
  for(const k of['study','hall','patio','terrace']){const o=ease(val[k]);for(const p of parts[k]?.list||[]){p.g.rotation.z=o*p.turn;if(p.slide)p.g.position.set(p.at[0]+p.slide[0]*o,p.at[1]+p.slide[1]*o,0)}}
  world.U.chipP.value=val.chips; if(parts.chips)parts.chips.g.visible=val.chips>.001; lamp.intensity=9*Math.max(val.lamp,dusk.value);
}

/* day <-> evening */
let evening=false;
const DAY={haze:HAZE.clone(),sky:SKY.clone(),sun:new THREE.Color('#fff3e0'),top:new THREE.Color('#ffffff'),low:new THREE.Color('#f0e8dc')};
const EVE={haze:new THREE.Color('#8f7f9c'),sky:new THREE.Color('#17284e'),sun:new THREE.Color('#ffae7a'),top:new THREE.Color('#9db8f0'),low:new THREE.Color('#4a4a5e')};
function light(own,dim=0){                                           // own = evening with its lamps on, dim = only the daylight goes
  const d=Math.max(own,dim), low=1-.55*Math.max(0,dim-own*.4);
  haze.value.lerpColors(DAY.haze,EVE.haze,d); skyc.value.lerpColors(DAY.sky,EVE.sky,d); scene.fog.color.copy(haze.value);
  sun.color.lerpColors(DAY.sun,EVE.sun,d); sun.intensity=mix(2.5,.55,d)*low; sky2.color.lerpColors(DAY.top,EVE.top,d); sky2.groundColor.lerpColors(DAY.low,EVE.low,d); sky2.intensity=mix(2.55,1.3,d)*low;
  for(const l of nights)l.intensity=l.userData.k*(l.userData.always?1:.55*own)*(1-dim); for(const f of world.night)f(own); lamp.intensity=9*Math.max(val.lamp||0,own);
}
$('dusk').addEventListener('click',()=>{evening=!evening;$('dusk').classList.toggle('on',evening);$('dusk').ariaLabel=evening?'Back to day':'Evening'});

/* the player */
let s=0, speed=0, want=0, yaw=0, pitch=0, yawV=0, pitchV=0, lookIdle=9, step=0, W=0, H=0;
/* Shape the guide through the authored eyes and unwrapped angles. Limit tangents so a bend
   cannot overshoot a doorway. Carry motion into and out of the two opaque transitions. */
path.forEach((q,j)=>{
  const p=path[j-1],r=path[j+1];
  q.d=q.v.map((v,k)=>{
    if(!p||!r)return 0;
    const a=(v-p.v[k])/(q.s-p.s),b=(r.v[k]-v)/(r.s-q.s);
    if(q.cut)return b;
    if(r.cut)return a;
    return a*b<=0?0:2*a*b/(a+b);
  });
});
function guide(s){
  let i=0; while(i<path.length-2&&s>=path[i+1].s)i++;
  const a=path[i],b=path[i+1],h=b.s-a.s,u=clamp((s-a.s)/h),u2=u*u,u3=u2*u;
  if(b.cut){const p=u<.5?a:b;return p.v.map((v,k)=>v+(s-p.s)*p.d[k])}
  return a.v.map((v,k)=>v+(b.v[k]-v)*u2*(3-2*u)+h*((u3-2*u2+u)*a.d[k]+(u3-u2)*b.d[k]));
}

/* One clock for the entire guided walk. s stays in the coordinates used by the doors,
   cues, dots and visibility list. Compute seconds of viewing time per unit of s once.
   The short view ahead and behind each sample eases us into turns and interactions. */
const fades=ROOMS.filter(r=>r.cut).map(r=>({mid:r.from+r.walk[0][0]/2,half:r.walk[0][0]/2}));
const veil=s=>{for(const f of fades)if(Math.abs(s-f.mid)<f.half)return ease((1-Math.abs(s-f.mid)/f.half)*1.18);return 0};
const stops=SPACES.flatMap(r=>r.stops.map(([s])=>s));
const looks=ROOMS.flatMap(r=>(r.looks||[]).map(([a,b])=>[r.from+a,r.from+b]));
function buildCurve(from,to){
  const n=Math.round((to-from)*10),h=(to-from)/n;
  // Each side of a fade has its own end sample. Never interpolate through the gap.
  const raw=Array.from({length:n+1},(_,i)=>guide(clamp(from+i*h,from+1e-7,to-1e-7)));
  const sample=(rows,i)=>rows[clamp(i,0,n)];
  function soften(rows,width,value){
    const r=Math.ceil(3*width),kernel=Array.from({length:2*r+1},(_,i)=>Math.exp(-.5*((i-r)/width)**2));
    const sum=kernel.reduce((a,b)=>a+b);
    return i=>kernel.reduce((v,w,j)=>v+w*value(sample(rows,i+j-r)),0)/sum;
  }
  // Round the turns more broadly than the feet, which must stay on the stair.
  const smooth=raw[0].map((_,k)=>soften(raw,k<3?1.25:2.1,p=>p[k]));
  const points=raw.map((p,i)=>!i||i===n?p.slice():smooth.map(f=>f(i)));
  const weight=points.map((p,i)=>{
    const s=from+i*h,a=sample(points,i-1),b=sample(points,i+1),dt=i&&i<n?2*h:h;
    const move=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/dt;
    const turn=Math.hypot((b[3]-a[3])*Math.cos(p[4]),b[4]-a[4])/dt;
    // Travel time follows metres along the rail, including vertical rise. Only
    // panoramas and gestures use the slower viewing clock. Ease across their edges.
    const stride=2.8+7*(1-ease(s/7));
    const travel=Math.max(.12,move/stride,turn/(90*rad));
    let look=0,action=0,stop=0;
    for(const t of stops)stop=Math.max(stop,ease(1-Math.abs(s-t)/1.7));
    for(const [lo,hi] of looks)look=Math.max(look,ease(1+Math.min(s-lo,hi-s)/.36));
    for(const {s:[lo,hi]} of plays)action=Math.max(action,ease(1+Math.min(s-lo,hi-s)/.55));
    const view=Math.hypot(.48,move/stride,turn/(36*rad),(b[5]-a[5])/(3.2*dt));
    return mix(travel,Math.hypot(view,1.22*action)+.22*stop,Math.max(look,action));
  });
  const seconds=soften(weight,2.8,w=>w);
  points.forEach((p,i)=>{
    const edge=Math.min(from?i*h:Infinity,to<END?(n-i)*h:Infinity);
    p.push(mix(1,seconds(i),ease(edge/.7)));  // match pace under the two fades
  });
  // Linear extensions keep the exact endpoints of a uniform cubic B-spline.
  const extend=(a,b)=>a.map((x,k)=>2*x-b[k]);
  points.push(extend(points[n],points[n-1]));points.unshift(extend(points[0],points[1]));
  return {from,to,n,h,points};
}
const bounds=[0,...fades.map(f=>f.mid),END];
const curves=bounds.slice(1).map((to,i)=>buildCurve(bounds[i],to));
function along(s,clock){
  const {from,n,h,points:p}=curves.find(c=>s<c.to)||curves.at(-1);
  const x=clamp((s-from)/h,0,n),i=Math.min(n-1,Math.floor(x)),u=x-i,v=1-u;
  const a=v*v*v,b=4-6*u*u+3*u*u*u,c=4-6*v*v+3*v*v*v,d=u*u*u;
  const at=k=>(a*p[i][k]+b*p[i+1][k]+c*p[i+2][k]+d*p[i+3][k])/6;
  return clock?1/at(6):[at(0),at(1),at(2),at(3),at(4),at(5)];
}
const rail=s=>along(s,false), rate=s=>along(s,true);
const before3=V(0,0,0); let gait=0, now=rail(0);
function place(dt){
  now=rail(s); const[x,y,z,turn,tilt]=now, v=Math.hypot(x-before3.x,y-before3.y)/Math.max(dt,.001); before3.set(x,y,z);
  gait+=((v<4.5?clamp(v/1.3):0)-gait)*(1-Math.exp(-dt*6)); step+=Math.min(v,4)*dt*2;         // steps only while the feet move
  camera.position.set(x,y,z+(calm?0:Math.sin(step*2)*.018*gait));
  camera.rotation.set(Math.PI/2+clamp(tilt+pitch,-1.5,1.35),0,turn+yaw);
}
const poseAt=at=>{const v=rail(at);return{p:v.slice(0,3),yaw:v[3],pitch:v[4]}};
function resize(){W=innerWidth;H=innerHeight;renderer.setPixelRatio(ratio);renderer.setSize(W,H,false);camera.aspect=W/H;base=W<H?74:54;camera.fov=base;camera.updateProjectionMatrix();intro.resize(W,H);nav.resize(W,H);touch.resize(W,H);dirty=true}
const intro=createIntro({scene,camera,sun,first:ROOMS[0].walk[0],calm,done:()=>{world.finishOpening();ready=true;yaw=pitch=yawV=pitchV=0;dirty=true;$('go').classList.add('idle'); if(then!==null){const at=then;then=null;nav.go(at)}}});
const nav=createNav({camera,spaces:SPACES,pose:poseAt,current:()=>s,calm,inside:at=>roomAt(at)>0,ready:at=>{const r=model(ROOMS[roomAt(at)]);return isIn(r)?null:fetchRoom(r)},arrive:at=>{touch.drop();drag=null;clearTimeout(timer);s=at;speed=wheel=0;yaw=pitch=yawV=pitchV=0;held.clear();setWant();touched=true;for(const k in flip)flip[k]=false;dirty=true}});
let base=60, ratio=Math.min(devicePixelRatio||1,2); addEventListener('resize',resize);

const held=new Set(), fingers=new Set(); let drag=null, timer=0, touched=false;
addEventListener('pointerdown',e=>fingers.add(e.pointerId),true);
for(const n of['pointerup','pointercancel'])addEventListener(n,e=>fingers.delete(e.pointerId),true);
const setWant=()=>{want=held.has('back')?-1:held.size?1:0;$('go').classList.toggle('down',want>0);if(want){touched=true;$('go').classList.remove('idle')}};
const press=(k,on)=>{if(on&&!ready)return;if(on&&nav.busy){nav.open(false);return}on?held.add(k):held.delete(k);setWant()};
for(const[id,k]of[['go','go'],['back','back']]){const b=$(id);
  b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}if(k=='go'&&s>=END-.02){finish();return}press(k,true)});
  for(const n of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,()=>press(k,false));
  b.addEventListener('contextmenu',e=>e.preventDefault());}
canvas.addEventListener('pointerdown',e=>{if(intro.state=='rise'){intro.skip();return}if(!ready)return;
  if(!nav.busy){
    const hit=touch.down(e);
    if(hit=='two'){drag=null;clearTimeout(timer);press('screen',false)}
    if(hit){canvas.setPointerCapture(e.pointerId);return}}
  if(drag)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,far:0};canvas.setPointerCapture(e.pointerId);
  if(e.button==0&&!nav.busy)timer=setTimeout(()=>{if(drag&&drag.far<9&&s<END-.02)press('screen',true)},170)});
canvas.addEventListener('pointermove',e=>{if(touch.move(e))return;if(!drag||e.pointerId!=drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.far+=Math.hypot(dx,dy);
  const k=1.9/Math.min(W,900);if(nav.bird){nav.spin(-dx*k*.7);return}yawV=dx*k;pitchV=dy*k;yaw=clamp(yaw+yawV,-2.2,2.2);pitch=clamp(pitch+pitchV,-.75,.9);lookIdle=0;dirty=true;
  if(drag.far>9&&!touchedLook){touchedLook=true}});
let touchedLook=false;
const lift=e=>{if(touch.up(e))return;if(!drag||e.pointerId!=drag.id)return;drag=null;clearTimeout(timer);press('screen',false)};
canvas.addEventListener('pointerup',lift);canvas.addEventListener('pointercancel',lift);canvas.addEventListener('contextmenu',e=>e.preventDefault());
const KEY={w:'key',ArrowUp:'key',' ':'key',Enter:'key',s:'back',ArrowDown:'back'};
addEventListener('keydown',e=>{if(!ready)return;const k=KEY[e.key];if(e.target.closest?.('#spots')&&(e.key==' '||e.key=='Enter'))return;if(k){e.preventDefault();if(k=='key'&&s>=END-.02&&!e.repeat){finish();return}press(k,true)}
  if(e.key=='ArrowLeft'||e.key=='ArrowRight'){yaw=clamp(yaw+(e.key=='ArrowLeft'?.12:-.12),-2.2,2.2);lookIdle=0;dirty=true}});
addEventListener('keyup',e=>{if(KEY[e.key])press(KEY[e.key],false)});
addEventListener('blur',()=>{touch.drop();fingers.clear();held.clear();drag=null;clearTimeout(timer);setWant()});
let wheel=0; addEventListener('wheel',e=>{e.preventDefault();if(e.ctrlKey){touch.zoom(-e.deltaY*.01);return}if(ready)wheel=clamp(wheel+e.deltaY*.004,-3,3)},{passive:false});

for(const p of spots){const b=document.createElement('button');b.ariaLabel=p.name;b.tabIndex=-1;b.onclick=()=>{flip[p.m]=!flip[p.m];touched=true};p.el=b;p.v=V(...p.at);$('spots').append(b)}
const P=V(0,0,0);
function show(el,k,v){
  const c=el._show??={}; if(c[k]===v)return; c[k]=v;
  if(typeof v=='boolean')el.classList.toggle(k,v);else el.style[k]=v; return true;
}
function overlay(){
  for(const p of spots){P.copy(p.v); 
    P.project(camera); const on=!nav.busy&&!touch.act&&s>=p.s[0]&&s<=p.s[1]&&P.z<1&&Math.abs(P.x)<.92&&P.y<.86&&P.y>-.6;
    if(show(p.el,'on',on))p.el.tabIndex=on?0:-1; if(on)show(p.el,'transform',`translate(${(P.x+1)/2*W}px,${(1-P.y)/2*H}px)`)}
  let i=0; while(i<chapters.length-1&&s>=chapters[i+1][0])i++; const at=s-chapters[i][0], c=chapters[i][1];
  const t=$('title'); if(nav.bird)word($('caption'),nav.waiting?'wait':'choose'); else{word($('num'),'n'+i); word($('caption'),'c'+c)} show(t,'on',nav.bird||(at>=0&&at<3.4||i==chapters.length-1));
  show(document.body,'cut',!nav.busy&&cuts.some(([a,b])=>s>=a&&s<b)&&s>.05);
  show($('ring'),'strokeDashoffset',1-s/END); word($('golabel'),s>=END-.02?'finish':'hold'); const stuck=want>0&&!nav.busy&&s>=limit()-.02&&s<END-.02; word($('hint'),stuck?'wait':'hint'); show($('hint'),'off',s>2.5&&!stuck); show($('veil'),'opacity',nav.busy?0:veil(s));
}

const OUT=new Set(['linen','awning','slats','doors','patio','terrace']);      // only these stand in the sun, so only they redraw the shadows
let total=0, count=0, trial=0, stopped=false;
function pace(raw){
  if(raw>.2||world.cold||document.hidden||stopped)return;
  total+=raw; if(++count<75)return;
  const avg=total/count; total=count=0;
  if(trial&&avg>trial*.93){ratio+=.25;stopped=true;resize();return}
  trial=0;
  if(avg>.0235&&ratio>1){trial=avg;ratio-=.25;resize()}
}

/* THE ENDING. Dusk falls, you rise from the terrace to where you started, the building folds back into the code you scanned,
   and the card says which things you touched. The code stays on screen for the next person. */
let finale=null, endRest=0, then=null;                 // finale: null | 'fly' at dusk | 'close' | 'card'
const endBox=$('end');
function finish(){
  if(finale||!ready)return; finale='fly'; ready=false; endRest=0; touch.drop(); held.clear(); drag=null; clearTimeout(timer); setWant(); speed=wheel=0; yawV=pitchV=0;
  evening=true; $('dusk').classList.add('on'); document.body.classList.add('intro'); document.body.classList.remove('cut'); $('veil').style.opacity=0; // first straight out off the terrace, then up over the roofs, so the camera never passes through a wall
  nav.leave(poseAt(0),4.7,[[19.2,17,9],[19.2,15,48]]); dirty=true;
}
function endCard(){
  finale='card'; const did=touch.did, n=plays.filter(p=>did.has(p.id)).length, row=$('marks'); row.textContent='';
  plays.forEach(p=>{const b=document.createElement('button'), done=did.has(p.id); b.className=done?'done':''; b.innerHTML='<i></i><span></span>'; word(b.lastChild,p.label);
    b.ariaLabel=(done?'Touched. ':'Not yet. ')+'Go there again'; b.onclick=()=>again(p.s[0]+.3); row.append(b)});
  word($('endcount'),'k'+n); word($('endtip'),n<plays.length?'endtip':'endall'); endBox.inert=false; endBox.classList.remove('gone');
}
/* the building rises out of the code once more; "at" = go straight back to a gesture */
function again(at=null){
  if(finale!='card')return; then=at; endBox.classList.add('gone'); endBox.inert=true; evening=false; $('dusk').classList.remove('on'); dusk.value=0; day=-1; light(0);
  finale=null; s=0; speed=0; yaw=pitch=0; for(const k in flip){flip[k]=false;val[k]=0;posed[k]=undefined} dirty=true; if(at===null)touch.did.clear(); intro.rise();
}
$('endagain').addEventListener('click',()=>again());
for(const[id,key]of[['endover','endover'],['endt1','title1'],['endt2','title2'],['endagainlabel','walk'],['endpass','pass']])word($(id),key);
function ending(dt){
  if(!finale){endRest=s>=END-.02&&ready&&!nav.busy&&!fingers.size&&!held.size&&!touch.act?endRest+dt:0; if(endRest>6)finish(); return}
  if(finale=='fly'&&!nav.flying){finale='close'; s=0; for(const k in mech){flip[k]=false;val[k]=0} pose(); world.closing(); dirty=true; intro.close(endCard)}
}

let shade=false, beat=0, before=0, rest=0, drawn=false, day=-1, dim=-1;
function frame(ms){
  const raw=(ms-before)/1000; before=ms; if(!ready&&!finale&&!(intro.active&&intro.loaded))return; const dt=clamp(raw,0,.05);
  const cold=world.cold, opening=intro.active;
  if(opening){
    if(dirty){pose();world.aim('home');world.view('air',0,['lobby']);world.shade();dirty=false;drawn=false}
    world.time.value=ms/1000;
    if((intro.state=='card'||intro.state=='end')&&drawn&&!cold&&!dirty)return;
    world.warm(6000); intro.frame(dt);
    if(intro.active){dirty=false;sky.position.copy(camera.position);renderer.render(scene,camera);drawn=true;if(!cold)pace(raw);return}
  }else world.time.value=ms/1000;
  const scroll=clamp(wheel*7,-1.5,1.5); wheel-=scroll*dt; if(Math.abs(wheel)<.001)wheel=0;
  const target=want||scroll, was=speed;
  speed+=(target-speed)*(1-Math.exp(-dt*(target?4:6))); if(!target&&Math.abs(speed)<.003)speed=0;
  // Midpoint integration follows the same curve in both directions at any frame rate.
  const stepTime=(was+speed)*.5*dt, ds=stepTime?stepTime*rate(s+.5*stepTime*rate(s)):0;
  s=clamp(s+ds,0,Math.max(s,limit())); const here=roomAt(s), room=ROOMS[here], t0=s-room.from;
  lookIdle+=dt; if(Math.abs(speed)>.2&&lookIdle>1.1&&!drag){const k=1-Math.exp(-dt*1.6);yaw-=yaw*k;pitch-=pitch*k}
  if(!drag){yaw=clamp(yaw+yawV,-2.2,2.2);pitch=clamp(pitch+pitchV,-.75,.9);const k=Math.exp(-dt*7);yawV*=k;pitchV*=k}else{yawV*=.6;pitchV*=.6}
  let moved=dirty, cast=dirty;
  for(const k in mech){const a=auto(k); if(a!==last[k]&&a>0&&a<1)flip[k]=false; last[k]=a; if(mech[k].door&&s>mech[k].to-1.2&&s<mech[k].to+4)flip[k]=false;
    const goal=flip[k]?(a>.5?0:1):a, v=val[k]+(goal-val[k])*(1-Math.exp(-dt*(flip[k]||Math.abs(goal-val[k])>.12?2.6:9))); if(val[k]!=goal){val[k]=Math.abs(v-val[k])>1e-5?v:goal;moved=true;if(OUT.has(k))cast=true}}
  ending(dt); if(intro.active)return;
  const shifted=touch.tick(dt,s,!nav.busy&&!finale);
  if(moved)pose();

  const visible=room.cut&&t0<room.walk[0][0]/2?ROOMS[here-1]:room, id=visible.id;
  const lamps=!nav.bird&&!finale&&visible.lamps||null, dg=evening?1:0;
  if(dusk.value!=dg)dusk.value=clamp(dusk.value+(dg?dt:-dt)/1.4);
  const daylight=day!=dusk.value||dim!=touch.dim||lamps!=lit;
  if(lamps!=lit){lit=lamps;nights.forEach((l,i)=>{const[x,y,z,k,range]=lamps?lamps[i]:l.userData.out;l.position.set(x,y,z);l.userData.k=k;l.userData.always=!!range;l.distance=range||13})}
  if(daylight){day=dusk.value;dim=touch.dim;light(ease(dusk.value),touch.dim)}

  // the sun changes sides under the veil
  const zone=nav.bird||finale?'home':id=='loft'?'loft':id=='workshops'?'hall':'home', aimed=zone!=world.zone;
  if(aimed)world.aim(zone);
  const tags=['lobby'];
  for(const n in visible.see){const w=visible.see[n], t=s-visible.from;if(n!='lobby'&&(Array.isArray(w)?t>=w[0]&&t<w[1]:t>=w))tags.push(n)}
  world.view(finale?'bird':nav.flying?'fly':nav.bird?'bird':'walk',s,tags);
  if(cast||shifted||aimed)shade=true;
  const shadows=shade&&(!phone||++beat%2==0);
  if(shadows){world.shade();shade=false}
  const changed=moved||shifted||aimed||shadows||daylight;
  dirty=false;
  if(!opening&&cold)world.warm(phone?9000:20000);
  if(!fetching&&intro.loaded){const r=[room,ROOMS[here+1],ROOMS[here+2],ROOMS[here-1]].find(r=>r?.file&&!r.asked);if(r)fetchRoom(r)}
  const f=base+3.5*Math.max(0,speed)*(calm?0:1)+(nav.bird||finale?0:now[5]*(W<H?12:8)); const zoom=Math.abs(f-camera.fov)>.02;
  if(zoom){camera.fov+=(f-camera.fov)*(1-Math.exp(-dt*6));camera.updateProjectionMatrix()}
  if(changed||shade||speed||wheel||ds||Math.max(Math.abs(yawV),Math.abs(pitchV))>1e-4||drag||held.size||fingers.size||zoom||nav.busy||touch.alive||cold)rest=0;
  else if(++rest>3&&rest%2==0)return;
  if(!nav.camera(dt)&&!finale)place(dt);
  camera.updateMatrixWorld(); sky.position.copy(camera.position);
  overlay(); touch.sign(!nav.busy&&!finale); nav.draw(dt,s);
  touch.before(changed); renderer.render(scene,camera);
  if(!cold)pace(raw);
}
resize(); word($('hint'),'hint'); word($('golabel'),'hold');
Promise.all([world.load('entrance',4062923,p=>intro.progress(p)),world.textures(),world.sights(MAP)]).then(async()=>{
  const [cut,plain]=touch.materials(); parts.water.mesh.material=world.both(cut,plain);
  pose(); place(1); await world.compile([plain]);
  while(world.cold){world.warm();await nap(0)}
  intro.ready(world.heights); fetchRoom(ROOMS.find(r=>r.file))
})
 .catch(e=>{$('enterlabel').textContent='The model could not load. Please refresh.';console.error(e)});
const tick=ms=>{requestAnimationFrame(tick);frame(ms)};
requestAnimationFrame(tick);
window.tour={frame,intro,nav,rooms:ROOMS,rail,rate,scene,camera,parts:world.parts,world,touch,plays,MAP,THREE,get s(){return s},jump(x){intro.skip();s=x;camera.fov=base+rail(x)[5]*(W<H?12:8);camera.updateProjectionMatrix();speed=0;yaw=pitch=0;for(const k in mech){flip[k]=false;val[k]=auto(k);last[k]=auto(k)}dirty=true},val,flip,get ready(){return ready},finish,again,get finale(){return finale},END,get look(){return[yaw,pitch]},renderer,get ratio(){return ratio}};
