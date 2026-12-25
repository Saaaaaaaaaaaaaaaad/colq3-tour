/* JUMPING AROUND: a line of dots, one for each stop of the space you are in. Tap one to glide there. The bird's-eye button bends the line
   into the route on the model, and the same dots become the pins. */
import * as THREE from 'three';
import { word } from './intro.js';
const $=id=>document.getElementById(id), clamp=x=>Math.min(1,Math.max(0,x)), mix=(a,b,t)=>a+(b-a)*t, ease=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10)};
const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;

/* spaces = [{word, pin, from, stops:[[second, caption c#]]}], made in play.js from the ROOMS list there.
   One pin from above per space; its stops are the dots on the line while you are in it. */
export function createNav({camera,spaces:SPACES,pose,current,arrive,inside,ready,calm}){
  let bird=false, m=0, flight=null, spin=0, W=1, H=1, held=null, waiting=null;
  function put(el,k,v){
    const c=el._nav??={}; v=String(v); if(c[k]===v)return; c[k]=v;
    if(k=='d')el.setAttribute(k,v);else el.style[k]=v;
  }
  const route=$('route'), path=route.querySelector('path'), dots=[], P=new THREE.Vector3(), button=$('bird');
  SPACES.forEach((room,r)=>room.stops.forEach(([s,c],k)=>{
    const b=document.createElement('button'), d={b,s,r,k}; b.className='dot'; b.innerHTML='<i></i><span></span>';
    b.ariaLabel='Go to stop '+(dots.length+1); word(b.lastChild,k?'c'+c:room.word); $('nav').append(b); dots.push(d);
    b.addEventListener('pointerdown',e=>{e.preventDefault(); if(bird){go(SPACES[r].stops[0][0]);return} held=d; b.setPointerCapture(e.pointerId)});
    b.addEventListener('pointermove',e=>{if(!held)return; const L=span(), list=dots.filter(x=>x.r==held.r); held=list[Math.round(clamp((e.clientX-L.x)/L.w)*(list.length-1))]});
    b.addEventListener('pointerup',()=>{if(held){go(held.s);held=null}});
    b.addEventListener('pointercancel',()=>held=null);
    b.addEventListener('click',e=>{if(e.detail==0)go(bird?SPACES[r].stops[0][0]:s)});   // keyboard
  }));
  const span=()=>{const w=Math.min(330,W-64);return{x:(W-w)/2,w,y:H-Math.max(24,0)-88-30}};

  function birdPose(){
    // the whole site, cafe to lofts, is 60 m long: on a tall screen you see it from the west, so it fills the height
    const tall=W<H, turn0=tall?-Math.PI/2:0, tan=Math.tan(camera.fov*Math.PI/360), far=Math.max((tall?40:66)/(2*tan*camera.aspect),(tall?62:38)/(2*tan)), el=70*Math.PI/180, az=-Math.PI/2+turn0+spin, at=tall?[-6,-4,1]:[-1,-9,1];
    return{p:[at[0]+far*Math.cos(el)*Math.cos(az),at[1]+far*Math.cos(el)*Math.sin(az),at[2]+far*Math.sin(el)],yaw:turn0+spin,pitch:-el};
  }
  const here=()=>({p:camera.position.toArray(),yaw:camera.rotation.z,pitch:camera.rotation.x-Math.PI/2});
  function fly(to,time,arc,via){flight={from:here(),to,t:0,time:calm?.01:time,arc,via}}

  /* flies to a second on the walk; a room whose model is not in yet is fetched first */
  function go(at){
    const load=ready(at); waiting=load&&at; if(load){load.then(()=>{if(waiting===at)go(at)});return}
    const was=bird, indoor=inside(at)&&inside(current()); setBird(false,true);
    const to=pose(at), d=Math.hypot(to.p[0]-camera.position.x,to.p[1]-camera.position.y);
    arrive(at); fly(()=>to,was?2:1.5,was||indoor?0:Math.min(13,d*.7));
  }
  function setBird(on,quiet){
    if(on==bird)return; bird=on; if(!on)waiting=null; button.classList.toggle('open',on); button.ariaLabel=on?'Close the bird’s-eye view':'Bird’s-eye view';
    document.body.classList.toggle('bird',on);
    if(quiet)return;
    if(on){spin=0;fly(birdPose,1.8,0)} else{const to=pose(current());fly(()=>to,1.6,0)}
  }
  button.addEventListener('click',()=>setBird(!bird));
  addEventListener('keydown',e=>{if(e.key=='Escape')setBird(false)});

  return {
    get bird(){return bird}, get flying(){return !!flight}, get busy(){return bird||!!flight}, get waiting(){return waiting!=null&&waiting!==false}, open:setBird, go,
    leave(to,time,via){setBird(false,true);waiting=null;fly(()=>to,time,0,via)},
    spin(d){spin=Math.max(-.9,Math.min(.9,spin+d))},
    resize(w,h){W=w;H=h},
    /* moves the camera while flying or looking from above; false = the walk has it */
    camera(dt){
      if(flight){
        const f=flight; f.t+=dt; const t=clamp(f.t/f.time),u=f.via?t*t*(3-2*t):ease(t),v=1-u,to=f.to();
        // A single Bezier takes the camera out over the terrace and up over the roofs.
        camera.position.set(...f.from.p.map((x,i)=>f.via?
          v*v*v*x+3*v*v*u*f.via[0][i]+3*v*u*u*f.via[1][i]+u*u*u*to.p[i]:mix(x,to.p[i],u)));
        camera.position.z+=Math.sin(u*Math.PI)*f.arc;
        camera.rotation.set(Math.PI/2+mix(f.from.pitch,to.pitch,u)-Math.sin(u*Math.PI)*(f.via?.52:f.arc*.035),0,turn(f.from.yaw,to.yaw,u));
        if(f.t>=f.time)flight=null; return true;
      }
      if(bird){const b=birdPose(); camera.position.set(...b.p); camera.rotation.set(Math.PI/2+b.pitch,0,b.yaw); return true}
      return false;
    },
    /* places the dots: m=0 a straight line, m=1 pins on the model */
    draw(dt,s){
      m=clamp(m+(bird?dt/1.6:-dt/1.1)*(calm?99:1));
      const L=span(), room=SPACES.findLastIndex(r=>s>=r.from), mineOnly=dots.filter(d=>d.r==room); let now=mineOnly[0]; for(let i=1;i<mineOnly.length;i++)if(s>=(mineOnly[i-1].s+mineOnly[i].s)/2)now=mineOnly[i];
      const here=SPACES[(held||now).r].stops.length, line=[];
      for(const d of dots){
        P.set(...SPACES[d.r].pin).project(camera);
        const px=Math.max(30,Math.min(W-30,(P.x+1)/2*W)), py=(1-P.y)/2*H;
        const mine=d.r==(held||now).r, u=ease(m*1.25-d.k*.08);
        const x=mine?mix(L.x+L.w*d.k/(here-1),px,u):px, y=mine?mix(L.y,py,u)-Math.sin(u*Math.PI)*46:py;
        const seen=mine?(d.k?1-clamp((u-.6)*2.5):1):(d.k?0:clamp(m*2-1));      // the other dots melt into their space's pin
        put(d.b,'transform',`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`); put(d.b,'opacity',seen); put(d.b,'visibility',seen<.02?'hidden':'');
        d.b.classList.toggle('pin',u>.5&&!d.k||!mine&&!d.k); d.b.classList.toggle('left',x>W*.62);
        d.b.classList.toggle('now',bird?mine&&!d.k:d==(held||now)); d.b.classList.toggle('past',d.s<now.s);
        if(mine)line.push(`${(L.x+L.w*d.k/(here-1)).toFixed(1)} ${L.y}`);
      }
      put(path,'d','M'+line.join('L')); put(route,'opacity',clamp(1-m*4));   // the line breaks into its dots, it never bends
    }
  };
}
