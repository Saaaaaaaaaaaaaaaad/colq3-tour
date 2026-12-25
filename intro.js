/* THE SCAN OPENING
   1 the scanned QR lies flat  2 its squares stand up as blocks  3 the blocks take the building's real heights
   4 the model replaces them from the ground up, along a thin brass cut line.  Nothing is ever squashed. */
import * as THREE from 'three';
import { TYPE } from './type.js';
const $=id=>document.getElementById(id), clamp=x=>Math.min(1,Math.max(0,x)), mix=(a,b,t)=>a+(b-a)*t, ease=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10)};

export const PAPER=new THREE.Color('#f6efe2');
export const level={value:1e4}, reach={value:1e4}, centre={value:new THREE.Vector2(-9,-9)}, paper={value:0};
/* the model is drawn only below the rising cut (level) and within a widening circle (reach) */
export const cutHead='uniform float level;uniform float reach;uniform vec2 centre;varying vec3 vW;\n';
export const cutTest='float hz=fract(sin(dot(floor(vW.xy*3.),vec2(12.9898,78.233)))*43758.5453);if(vW.z>level||distance(vW.xy,centre)+hz*7.>reach)discard;';
export const cutLine='if(level<30.&&level-vW.z<.11)gl_FragColor.rgb=vec3(.66,.43,.2);';

/* adds the cut to any built-in three.js material */
export function rising(material){
  const before=material.onBeforeCompile;
  material.onBeforeCompile=(sh,r)=>{
    before.call(material,sh,r); sh.uniforms.level=level; sh.uniforms.reach=reach; sh.uniforms.centre=centre;
    sh.vertexShader='varying vec3 vW;\n'+sh.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec4 gw=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      gw=instanceMatrix*gw;
      #endif
      vW=(modelMatrix*gw).xyz;`);
    sh.fragmentShader=cutHead+sh.fragmentShader.replace('void main() {','void main() {\n'+cutTest).replace('#include <dithering_fragment>','#include <dithering_fragment>\n'+cutLine);
  };
  return material;
}

/* words drawn as shapes (type.js) */
export function word(el,key){
  const w=TYPE[key]; if(el.dataset.k==key)return; el.dataset.k=key;
  el.innerHTML=`<svg class="type" viewBox="0 0 ${w.w} 122" style="width:${(w.w/100).toFixed(2)}em" role="img" aria-label="${w.t}"><path d="${w.d}"/></svg>`;
}

const SIDE=34, TIME=6.2;            // the code is 34 m wide on the ground; the opening lasts 6.2 s

export function createIntro({scene,camera,sun,first,calm,done}){
  let ended=null, state='card', t=0, hold=false, rows=null, blocks=null, heights=null, W=1, H=1, loaded=false;
  const box=$('qr'), card=$('card'), button=$('enter'), u={t:{value:0},level};
  document.body.classList.add('intro');
  for(const[id,key]of[['over','over'],['title1','title1'],['title2','title2'],['line','line'],['enterlabel','wait']])word($(id),key);

  const size=()=>Math.min(W*.7,H*.36,380), middle=()=>H*.31;
  function fit(){
    if(!rows)return; const S=size();
    Object.assign(box.style,{width:S+'px',height:S+'px',left:(W-S)/2+'px',top:middle()-S/2+'px'});
  }
  fetch('assets/matrix.json').then(r=>r.json()).then(m=>{
    rows=m; const n=rows.length; let d='';
    rows.forEach((row,y)=>{for(let x=0;x<n;x++)if(row[x]=='1')d+=`M${x} ${y}h1v1h-1z`});
    box.innerHTML=`<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${d}"/></svg>`; fit();
  });

  /* how tall the real building is over every square of the code */
  function measure(map){
    const n=rows.length, top=new Float32Array(n*n), cell=i=>Math.floor((i+.5)*map.n/n);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++)top[j*n+i]=map.top[cell(j)*map.n+cell(i)]/18;
    return top;
  }

  function build(){
    const n=rows.length, cell=SIDE/n, at=new Float32Array(n*n*2), info=new Float32Array(n*n*4);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){                 // j counts up from the bottom row of the code
      const k=j*n+i, x=centre.value.x-SIDE/2+(i+.5)*cell, y=centre.value.y-SIDE/2+(j+.5)*cell, rnd=Math.abs(Math.sin(i*12.9898+j*78.233)*43758.5453)%1;
      at.set([x,y],k*2);
      info.set([rows[n-1-j][i]=='1'?1:0, heights[k]>.6?heights[k]:0, rnd, Math.min(1,Math.hypot(x-centre.value.x,y-centre.value.y)/(SIDE*.7))],k*4);
    }
    const g=new THREE.InstancedBufferGeometry(), b=new THREE.BoxGeometry(1,1,1).translate(0,0,.5);
    g.index=b.index; g.setAttribute('position',b.attributes.position); g.setAttribute('normal',b.attributes.normal);
    g.setAttribute('at',new THREE.InstancedBufferAttribute(at,2)); g.setAttribute('info',new THREE.InstancedBufferAttribute(info,4)); g.instanceCount=n*n;
    blocks=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:u,
      vertexShader:`attribute vec2 at;attribute vec4 info;uniform float t;varying vec3 vC;varying float vZ;
        float e(float x){x=clamp(x,0.,1.);return x*x*x*(x*(x*6.-15.)+10.);}
        void main(){
          float dark=info.x, high=info.y, rnd=info.z, far=info.w;
          float up=e((t-.25-far*.5)/1.), shape=e((t-1.45-far*.45)/1.2);
          float massing=dark*(.8+rnd*4.2)*up;                                  /* squares stand up */
          float z=max(.02,mix(massing,high,shape));                            /* then take the real height */
          float keep=high>0.?1.:1.-e((t-1.6-rnd*.5)/.9);                       /* squares outside the building leave */
          float wide=mix(dark,high>0.?1.:dark,shape)*keep*mix(1.001,.9,up*(1.-shape));
          vec3 p=vec3(at+position.xy*wide*${cell.toFixed(4)},position.z*z*step(.001,wide));
          vec3 oxblood=vec3(.384,.118,.141), plaster=vec3(.955,.922,.862);
          vec3 c=mix(oxblood,plaster,e((t-1.5-rnd*.6)/1.1));
          float shade=normal.z>.5?1.:abs(normal.x)>.5?.74:.6;
          vC=c*mix(1.,shade,up); vZ=p.z;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`uniform float level;varying vec3 vC;varying float vZ;void main(){if(vZ<level)discard;gl_FragColor=vec4(vC,1.);}`}));
    blocks.frustumCulled=false; blocks.visible=false; scene.add(blocks);
  }

  function finish(){
    if(state=='walk')return; state='walk'; level.value=reach.value=1e4; paper.value=0; sun.shadow.intensity=1; scene.fog.near=70; scene.fog.far=430;
    if(blocks)blocks.visible=false; box.hidden=true; card.classList.add('gone'); card.inert=true; document.body.classList.remove('intro'); done();
  }
  button.addEventListener('click',()=>{
    if(!loaded||state!='card')return;
    state='rise'; t=0; card.classList.add('gone'); card.inert=true;
    if(calm){finish();return}
    box.hidden=true; blocks.visible=true;
  });

  return {
    get active(){return state!='walk'}, get state(){return state}, get loaded(){return loaded}, skip:finish,
    /* the opening backwards: the building folds into the code */
    close(then){ended=then;state='close';t=TIME;blocks.visible=true;document.body.classList.add('intro')},
    rise(){state='rise';t=0;box.hidden=true;document.body.classList.add('intro');blocks.visible=true;if(calm)finish()},
    seek(x){button.click(); t=x; hold=true},          // for checking: freeze the opening at second x
    resize(w,h){W=w;H=h;fit()},
    ready(map){const go=()=>{if(!rows)return setTimeout(go,100); heights=measure(map); build(); level.value=-2; reach.value=0; paper.value=1; loaded=true;button.disabled=false;word($('enterlabel'),'enter');card.classList.add('ready')}; go()},
    progress(p){card.style.setProperty('--p',p+'%')},
    /* called every frame instead of the walk camera */
    frame(dt){
      if(state=='rise'&&!hold)t+=dt;
      if(state=='close'&&!hold){t=Math.max(0,t-dt*(calm?99:1.25));if(t<=0){state='end';blocks.visible=false;box.hidden=false;box.classList.add('back');ended()}}
      u.t.value=t;
      level.value=t<2.75?-2:-.3+15*ease((t-2.75)/2)+Math.max(0,t-4.75)*90;
      reach.value=t<2.6?0:4+34*ease((t-2.6)/1.6)+600*ease((t-3.7)/2.2);
      paper.value=1-ease((t-3.1)/2.3); sun.shadow.intensity=ease((t-4.6)/1.3);
      scene.fog.near=mix(70,300,paper.value); scene.fog.far=mix(430,900,paper.value);
      const S=size(), tan=Math.tan(camera.fov*Math.PI/360), high=SIDE*H/(S*2*tan);
      const top={at:[centre.value.x,centre.value.y-(H/2-middle())*SIDE/S,0],az:-90,el:90,far:high};
      const [,eye,look]=first, o=eye.map((v,i)=>v-look[i]), far=Math.hypot(...o);
      const end={at:look,az:Math.atan2(o[1],o[0])*180/Math.PI,el:Math.asin(o[2]/far)*180/Math.PI,far};
      const tilt=ease((t-.15)/2.3), fly=ease((t-2.5)/(TIME-2.5)), turn=ease((t-.8)/(TIME-.8)), rad=Math.PI/180;
      const az=mix(top.az,end.az,turn)*rad, el=mix(mix(top.el,50,tilt),end.el,fly)*rad, r=mix(mix(top.far,top.far*.92,tilt),end.far,fly);
      const centred=[centre.value.x,centre.value.y,3], a=top.at.map((v,i)=>mix(mix(v,centred[i],tilt),end.at[i],fly));
      camera.position.set(a[0]+r*Math.cos(el)*Math.cos(az),a[1]+r*Math.cos(el)*Math.sin(az),a[2]+r*Math.sin(el));
      camera.rotation.set(Math.PI/2-el,0,Math.atan2(Math.cos(az),-Math.sin(az)));
      if(state=='rise'&&t>=TIME)finish();
    }
  };
}
