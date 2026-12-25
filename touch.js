/* GESTURES IN EACH SPACE:
   garden     touch the still pool            rings run over the mirror of the building
   lobby      spread two fingers              the 1,917 chips of the makers' wall leave the wall and swarm around you
   store      turn the hanging chair          the fragments cast a single chair when they line up
              swipe the hanging cloth         twelve linens swing and calm down
   study      swipe down on the books        the books tumble out and land in piles on the floor
   workshops  lift the long table             each bench has its own working height; lifted, they lock into one flat table
   loft       hold the shared wall            day fades and the neighbour's lamp shines through the cuts
   Where and when: "play" in the ROOMS list of play.js. The finger only acts on the thing itself; anywhere else it still looks round. */
import * as THREE from 'three';
import { word, level, reach, centre, cutHead, cutTest, cutLine } from './intro.js';
const $=id=>document.getElementById(id), V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const near=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-dt*rate)), buzz=n=>{try{if(navigator.userActivation?.hasBeenActive)navigator.vibrate?.(n)}catch{}};

export function createTouch({world,camera,sky,haze,skyc,skyGLSL,plays,calm}){
  const {parts,U,time}=world; const did=new Set(); let W=1,H=1,act=null,hold=null,used=false,s=0;
  /* the finger as a line into the room */
  const R={o:V(),d:V()}, aimAt=(x,y)=>{R.o.copy(camera.position);R.d.set(x/W*2-1,1-y/H*2,.5).unproject(camera).sub(R.o).normalize()};
  const onPlane=(k,v)=>{const t=(v-R.o.getComponent(k))/R.d.getComponent(k);return t>0&&t<60?R.o.clone().addScaledVector(R.d,t):null};

  /* 1 THE STILL POOL */
  const drops=Array.from({length:12},()=>new THREE.Vector4(0,0,9,0)), wet={mirror:{value:null},on:{value:0},tm:{value:new THREE.Matrix4()},drops:{value:drops}};
  const poolSkin=cut=>{const m=new THREE.ShaderMaterial({uniforms:{time,level,reach,centre,haze,skyc,deep:{value:new THREE.Color('#1f2b29')},...wet},
    vertexShader:'varying vec3 vW;uniform mat4 tm;varying vec4 vM;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;vM=tm*vec4(vW,1.);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
    fragmentShader:(cut?cutHead:'varying vec3 vW;')+skyGLSL+`uniform float time;uniform vec3 deep;uniform sampler2D mirror;uniform float on;uniform vec4 drops[12];varying vec4 vM;void main(){${cut?cutTest:''}
      vec3 e=normalize(vW-cameraPosition);float far=length(vW-cameraPosition);vec2 q=vW.xy*2.6;float k=.0022/(1.+far*.012);
      vec2 g=vec2(k*(sin(q.x*1.7+q.y*.6+time)+sin(q.x*.8-q.y*2.1+time*1.4)),k*(cos(q.y*1.9-q.x*.5+time*.9)+sin(q.y*.9+q.x*1.6-time*1.2)));
      for(int i=0;i<12;i++){vec4 d=drops[i];if(d.w<=0.)continue;vec2 v=vW.xy-d.xy;float r=length(v)+.001,x=r-d.z*1.25;if(x>.7)continue;
        g+=v/r*d.w*exp(-x*x*(x>0.?14.:2.2)-d.z*.95)*cos(x*15.)*(1.-exp(-r*7.));}
      vec3 n=normalize(vec3(g,1.)),r=reflect(e,n);r.z=abs(r.z);float f=.06+.94*pow(1.-max(dot(-e,n),0.),4.);
      gl_FragColor=vec4(mix(deep,skyAt(normalize(r)),clamp(f,0.,1.)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      if(on>0.){vec2 uv=vM.xy/vM.w+g*vec2(.55,1.1)/(1.+far*.12);vec3 m=texture2D(mirror,clamp(uv,.002,.998)).rgb;gl_FragColor.rgb=mix(gl_FragColor.rgb,m*vec3(.8,.85,.86)+max(0.,dot(g,vec2(.5,.8)))*.5,on*clamp(.34+f*1.1,0.,.86));}
      ${cut?cutLine:''}}`}); return m};
  const cam2=new THREE.PerspectiveCamera(), plane=new THREE.Plane(), clip=new THREE.Vector4(), Z=-.22; cam2.layers.set(world.MIRROR); let glassy=null, seenFrom='';
  function reflect(force){
    if(!glassy)return; const c=camera, key=[...c.position,...c.rotation].slice(0,6).map(v=>typeof v=='number'?v.toFixed(4):'').join()+c.fov.toFixed(2); if(key==seenFrom&&!force)return; seenFrom=key;
    const f=V(0,0,-1).applyQuaternion(c.quaternion), u=V(0,1,0).applyQuaternion(c.quaternion);
    cam2.position.set(c.position.x,c.position.y,2*Z-c.position.z); cam2.up.set(u.x,u.y,-u.z); cam2.lookAt(cam2.position.x+f.x,cam2.position.y+f.y,cam2.position.z-f.z); cam2.updateMatrixWorld(); cam2.projectionMatrix.copy(c.projectionMatrix);
    wet.tm.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(cam2.projectionMatrix).multiply(cam2.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(V(0,0,1),V(0,0,Z)).applyMatrix4(cam2.matrixWorldInverse); clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);   // nothing below the water
    const p=cam2.projectionMatrix.elements, x=(Math.sign(clip.x)+p[8])/p[0], y=(Math.sign(clip.y)+p[9])/p[5], w=(1+p[10])/p[14], k=2/(clip.x*x+clip.y*y-clip.z+clip.w*w);
    p[2]=clip.x*k; p[6]=clip.y*k; p[10]=clip.z*k+1; p[14]=clip.w*k; cam2.projectionMatrixInverse.copy(cam2.projectionMatrix).invert();
    const m=parts.water.mesh, o=sky.position.clone(); m.visible=false; sky.position.copy(cam2.position); sky.updateMatrixWorld(); world.into(glassy,cam2); sky.position.copy(o); sky.updateMatrixWorld(); m.visible=true;
  }
  let nextDrop=0, lastDrop=0; const splash=(p,k)=>{drops[nextDrop++%12].set(p.x,p.y,0,k);lastDrop=time.value};
  const inPool=()=>{const p=onPlane(2,Z);return p&&p.x>-15.85&&p.x<-9.05&&p.y>-17.7&&p.y<-7.65?p:null};

  /* 2 THE MAKERS' WALL */
  const swarm={a:0,goal:0,turn:0,size:1,rest:0}, fingers=new Map(); let pinch=null;
  /* The lamp and the stool stay still. Either the suspended pieces or their shadow can be dragged.
     Allow a little space between slats, but keep the rest of the screen free for looking around. */
  const chair={angle:0,rest:0}, localRay=new THREE.Ray(), inverse=new THREE.Matrix4(), bounds=new THREE.Box3();
  function onChair(){
    const {mesh,list:[part]}=parts.chair, p=onPlane(0,-15.68);
    if(p&&Math.abs(p.y-4.5)<.8&&Math.abs(p.z-1.2)<1)return true;
    inverse.copy(mesh.matrixWorld).invert();
    bounds.min.set(...part.lo); bounds.max.set(...part.hi); bounds.max.z=1.84;
    return localRay.set(R.o,R.d).applyMatrix4(inverse).intersectsBox(bounds.expandByScalar(.1));
  }
  function turnChair(dt){
    if(!parts.chair)return;
    if(calm&&camera.position.distanceToSquared(parts.chair.g.position)>100)chair.angle=0;
    if(chair.angle&&hold?.act!='chair'&&(chair.rest-=dt)<=0){
      chair.angle=near(chair.angle,0,4,dt);
      if(Math.abs(chair.angle)<.001)chair.angle=0;
    }
    parts.chair.g.rotation.z=chair.angle;
    world.projectChair();
  }
  /* 3 THE HANGING CLOTH: two rows of wires, a batten every metre, each pulled by the next */
  const rows=[{x:-13.42,z0:3.3,n:6,u:U.swayL.value},{x:-10.62,z0:2.8,n:7,u:U.swayR.value}].map(r=>({...r,p:Array.from({length:r.n+2},()=>V()),v:Array.from({length:r.n+2},()=>V())})); let windy=0;
  function blow(dt){
    let e=0; for(let k=0;k<2;k++){const h=Math.min(dt,.034)/2;
      rows.forEach((r,i)=>{const o=rows[1-i]; for(let j=0;j<r.n;j++){const p=r.p[j],v=r.v[j],up=j+1<r.n?r.p[j+1]:null,dn=j?r.p[j-1]:p,m=o.p[clamp(j,0,o.n-1)], T=26+j*7;
        for(const c of['x','y']){const a=T*((up?up[c]:0)-p[c])*(up?1:.8)+T*.8*(dn[c]-p[c])-7*p[c]*(up?.35:1)-(c=='x'?9:5)*(p[c]-m[c]); v[c]=(v[c]+a*h)*(1-1.15*h)}
        v.z=(v.z-60*p.z*h-3.2*v.z*h); e+=v.lengthSq()}});
      for(const r of rows)for(let j=0;j<r.n;j++){r.p[j].addScaledVector(r.v[j],h);r.p[j].x=clamp(r.p[j].x,-.95,.95);r.p[j].y=clamp(r.p[j].y,-.8,.8)}}
    for(const r of rows)for(let j=0;j<r.n;j++)r.u[j].copy(r.p[j]);
    windy=e>2e-4||rows.some(r=>r.p.some(p=>p.lengthSq()>4e-5))?1:0; if(!windy)for(const r of rows)for(let j=0;j<r.n;j++){r.p[j].set(0,0,0);r.v[j].set(0,0,0);r.u[j].set(0,0,0)}
  }
  const onCloth=()=>{const f=V(0,0,-1).applyQuaternion(camera.quaternion);f.z=0;f.normalize();const t=V(-12.02,9.75,5.6).sub(R.o).dot(f)/R.d.dot(f);if(!(t>0))return null;const p=R.o.clone().addScaledVector(R.d,t);return Math.abs(p.x+12.02)<2&&Math.abs(p.y-9.75)<1.7&&p.z>2.2&&p.z<9.3?p:null};
  /* 4 THE STUDY */
  const shelf={start:0,time:0,down:false}, shelfStop=plays.find(p=>p.id=='shelf');
  function dropBooks(dt){
    if(!shelf.down&&!shelf.time)return;
    // Finish a late swipe as we turn away. Restore the books off camera.
    if(s<shelfStop.s[0]-1||s>shelfStop.s[1]+1.5)shelf.down=false;
    const t=shelf.down?(calm?1.3:Math.min(1.3,shelf.time+dt)):0;
    if(t!==shelf.time)parts.shelf.dropBooks(shelf.time=t);
  }
  /* 5 THE LONG TABLE */
  const TOP=[.6,1.05,.92,.82], lift={h:.6,goal:.6,shown:-1,line:0,at:0,mesh:null};
  function benches(){
    if(!parts.bench0)return false; const moved=Math.abs(lift.h-lift.shown)>1e-5; if(!moved)return false; lift.shown=lift.h;
    TOP.forEach((top,i)=>{const up=Math.max(0,lift.h-top); parts['bench'+i].g.position.z=up;
      for(const n of['leg','cable']){const p=parts[n+i];if(!p)continue;const{neck,hi}=p.list[0],k=(hi[2]+up-neck)/(hi[2]-neck);p.g.scale.z=k;p.g.position.z=neck*(1-k)}}); return true;
  }
  const onTable=()=>{let best=null;for(let i=0;i<4;i++){const p=parts['bench'+i]?.list[0];if(!p)continue;const b=new THREE.Box3(V(...p.lo).addScalar(-.18),V(...p.hi).addScalar(.18)),q=new THREE.Ray(R.o,R.d).intersectBox(b.translate(V(0,0,Math.max(0,lift.h-TOP[i]))),V());if(q&&(!best||q.distanceTo(R.o)<best.distanceTo(R.o)))best=q}return best};
  /* 6 THE SHARED WALL */
  const lampW={on:0,goal:0,x:18.7,z:1.25}; const onWall=()=>{const p=onPlane(1,-9.5);return p&&p.x>16.4&&p.x<21&&p.z>-.1&&p.z<3?p:null};

  const A={
    pool:{down:()=>{const p=inPool();if(!p)return false;splash(p,.13);A.pool.last=p;return true},move:()=>{const p=inPool();if(p&&(p.distanceTo(A.pool.last)>.24||time.value-lastDrop>.35)){splash(p,.085);A.pool.last=p}}},
    chips:{down:()=>false},
    shelf:{down:(x,y)=>{
      if(shelf.down)return false;
      const {lo,hi}=parts.shelf.list[0],p=onPlane(0,lo[0]);
      if(!p||p.y<lo[1]||p.y>hi[1]||p.z<lo[2]||p.z>hi[2])return false;
      shelf.start=y;return true;
    },move:(x,y)=>{if(y-shelf.start>32)shelf.down=used=true}},
    chair:{down:onChair,move:(x,y,dx)=>{
      chair.angle+=dx*Math.PI*2/Math.min(W,520);
      if(Math.abs(chair.angle)>.1)used=true;
    },up:()=>{chair.angle=Math.atan2(Math.sin(chair.angle),Math.cos(chair.angle));chair.rest=calm?Infinity:.65}},
    cloth:{down:()=>!!onCloth(),move:(x,y,dx,dy)=>{const p=onCloth();if(!p)return;const right=V(1,0,0).applyQuaternion(camera.quaternion),f=V(0,0,-1).applyQuaternion(camera.quaternion);
      const px=clamp(dx,-60,60)*.055,py=clamp(dy,-60,60)*.03;for(const r of rows)for(let j=0;j<r.n;j++){const z=r.z0+j-p.z,w=Math.exp(-z*z/.55)*(.35+.65*Math.exp(-((r.x-p.x)**2)/2.4));r.v[j].x+=(right.x*px-f.x*py)*w;r.v[j].y+=(right.y*px-f.y*py)*w;r.v[j].z+=Math.abs(px)*.12*w}windy=1}},
    table:{down:()=>{const p=onTable();if(!p)return false;A.table.k=2*Math.tan(camera.fov*Math.PI/360)*p.distanceTo(R.o)/H*1.15;lift.free=lift.goal;return true},
      move:(x,y,dx,dy)=>{const was=TOP.filter(t=>t<=lift.goal+.001).length;lift.free=clamp(lift.free-dy*A.table.k,.6,1.05);lift.goal=TOP.reduce((h,t)=>Math.abs(h-t)<.022?t:h,lift.free);if(TOP.filter(t=>t<=lift.goal+.001).length>was)buzz(8);lift.at=time.value}},
    wall:{down:()=>{const p=onWall();if(!p)return false;Object.assign(lampW,{goal:1,gx:p.x,gz:clamp(p.z,.55,2)});if(lampW.on<.05){lampW.x=p.x;lampW.z=lampW.gz}return true},move:()=>{const p=onWall();if(p){lampW.gx=p.x;lampW.gz=clamp(p.z,.55,2)}},up:()=>lampW.goal=0},
  };

  /* the small sign: a fingertip that shows the gesture, and two or three words */
  const cue=$('cue'), tag=cue.lastElementChild, P=V(); let lastCue='';
  function sign(on){
    const show=on&&act&&!used&&!hold&&!pinch; let x=W/2,y=H*.46;
    if(show&&act.at){P.set(...act.at).project(camera); if(P.z<1){const pad=act.id=='chair'?106:84;x=clamp((P.x+1)/2*W,pad,W-pad);y=clamp((1-P.y)/2*H,H*.2,H*.66)}}
    const t=show?`translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`:lastCue; if(t!=lastCue)cue.style.transform=lastCue=t; if(show){if(cue.dataset.how!=act.id)cue.dataset.how=act.id;word(tag,act.word)} cue.classList.toggle('on',!!show);
  }
  const strip=$('done'); word(strip.firstElementChild,'t6');

  return{
    materials:()=>[poolSkin(1),poolSkin()],
    resize(w,h){W=w;H=h;if(glassy){glassy.dispose();glassy=null}},
    get dim(){return lampW.on*.86}, get act(){return act?.id},
    /* moving by itself, so the picture has to be drawn again */
    get alive(){return!!hold||!!pinch||!calm&&chair.angle!==0||shelf.down&&shelf.time<1.3||windy||swarm.a>.001||lampW.on>.002||Math.abs(lift.h-lift.goal)>1e-4||lift.line>.001&&lift.line<.999||time.value-lastDrop<5},
    down(e){fingers.set(e.pointerId,[e.clientX,e.clientY]);
      if(act?.id=='chips'&&fingers.size==2){const[a,b]=[...fingers.values()];pinch={d:Math.max(30,Math.hypot(a[0]-b[0],a[1]-b[1])),r:Math.atan2(b[1]-a[1],b[0]-a[0]),a:swarm.goal,t:swarm.turn};return'two'}
      if(!act||hold)return false; aimAt(e.clientX,e.clientY); if(!A[act.id].down(e.clientX,e.clientY))return false; hold={id:e.pointerId,x:e.clientX,y:e.clientY,act:act.id,far:0};return true},
    move(e){if(fingers.has(e.pointerId))fingers.set(e.pointerId,[e.clientX,e.clientY]);
      if(pinch&&fingers.size>1){const[a,b]=[...fingers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);let r=Math.atan2(b[1]-a[1],b[0]-a[0])-pinch.r;r=Math.atan2(Math.sin(r),Math.cos(r));
        swarm.goal=clamp(pinch.a+(d-pinch.d)/(Math.min(W,500)*.42));swarm.turn=pinch.t-r;if(swarm.goal>.5)used=true;return true}
      if(!hold||e.pointerId!=hold.id)return false;const dx=e.clientX-hold.x,dy=e.clientY-hold.y;hold.x=e.clientX;hold.y=e.clientY;hold.far+=Math.hypot(dx,dy);if(hold.far>40&&hold.act!='chair'&&hold.act!='shelf')used=true;aimAt(hold.x,hold.y);A[hold.act].move?.(hold.x,hold.y,dx,dy);return true},
    up(e){fingers.delete(e.pointerId);if(pinch&&fingers.size<2){pinch=null;swarm.rest=1.4}if(!hold||e.pointerId!=hold.id)return false;A[hold.act].up?.();if(hold.act=='pool'||hold.act=='wall')used=true;hold=null;return true},
    drop(){fingers.clear();pinch=null;if(hold){A[hold.act].up?.();hold=null}},
    zoom(d){if(act?.id!='chips')return false;swarm.goal=clamp(swarm.goal+d);swarm.rest=1.4;used=true;return true},         // a trackpad on a computer
    /* every frame, before the picture is drawn. Gives back true when something with a shadow moved */
    tick(dt,second,walking){
      s=second; const next=walking?plays.find(p=>s>=p.s[0]&&s<=p.s[1]&&(!p.need||parts[p.need])):null;
      if(next!=act){act=next;used=false;if(hold){A[hold.act].up?.();hold=null}pinch=null;if(act===shelfStop)shelf.down=false;}
      for(const d of drops)if(d.w>0){d.z+=dt;if(d.z>5)d.w=0}
      const pool=walking&&s>plays[0].s[0]-3&&s<plays[0].s[1]+1; if(pool&&!glassy){glassy=world.picture(Math.min(512,Math.round(W*.8)),Math.round(Math.min(512,W*.8)*H/W),{samples:2});wet.mirror.value=glassy.texture;seenFrom=''} wet.on.value=pool?near(wet.on.value,1,4,dt):0;
      if(!pinch&&swarm.goal>0){swarm.rest-=dt;if(swarm.rest<0||act?.id!='chips')swarm.goal=0} swarm.a=near(swarm.a,swarm.goal,swarm.goal>=swarm.a?5:1.5,dt); if(swarm.a<.001)swarm.a=0; swarm.turn+=dt*.05*swarm.a; U.spread.value.set(swarm.a,swarm.turn,1,0);
      turnChair(dt); dropBooks(dt); if(windy)blow(dt);
      if(act&&used)did.add(act.id);
      if(act?.id!='table')lift.goal=.6; lift.h=near(lift.h,lift.goal,act?.id=='table'?14:3,dt); if(Math.abs(lift.h-lift.goal)<2e-4)lift.h=lift.goal; const moved=benches();
      const flush=lift.goal>1.049&&lift.h>1.045; if(flush&&!lift.line)buzz([10,40,16]); lift.line=flush?Math.min(1,lift.line+dt/.9):Math.max(0,lift.line-dt*3); strip.classList.toggle('on',flush&&act?.id=='table');
      if(lift.mesh){lift.mesh.visible=lift.line>.001;lift.mesh.scale.x=Math.max(.001,ease(lift.line));lift.mesh.position.z=lift.h-.02}
      lampW.on=near(lampW.on,lampW.goal,lampW.goal?2.6:1.7,dt); if(lampW.on<.002)lampW.on=0; if(lampW.gx!=null){lampW.x=near(lampW.x,lampW.gx,7,dt);lampW.z=near(lampW.z,lampW.gz,7,dt)} U.wall.value.set(lampW.x,-10.25,lampW.z,lampW.on);
      return moved;
    },
    /* the extra pictures, only while they are needed */
    before(changed){if(wet.on.value>0&&act?.id=='pool'||wet.on.value>.5)reflect(changed)}, sign,
    ready(){const m=new THREE.Mesh(new THREE.BoxGeometry(8.1,1.225,.012),new THREE.MeshBasicMaterial({color:'#ffd79a'}));m.position.set(1.85,-1.3,.6);m.visible=false;lift.mesh=m;return m},
    did, test:{A,swarm,lift,lampW,drops}
  };
}
