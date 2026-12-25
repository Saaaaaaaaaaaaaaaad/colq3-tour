/* THE MODEL. Everything solid shares one material and is cut into boxes (pack.py), so the phone draws few things,
   and only the boxes that can be seen from where you stand (assets/seen.json, made by work/seen.js on the PC).
   A new room goes to the graphics chip a little per frame, so the walk never stops for it. */
import * as THREE from 'three';
import { rising, level, reach, centre, paper, PAPER, cutHead, cutTest, cutLine } from './intro.js';

const COLOR={plaster:'#fffdf8',oak:'#f6ece2',oakturn:'#f6ece2',travertine:'#ffffff',terrazzo:'#ffffff',linen:'#ffffff',cloth:'#f3e8d3',boucle:'#ffffff',steel:'#d9d2c6',brass:'#c69a55',roof:'#ebe6dc',gravel:'#d9cdb8',soil:'#8f7759',leaf:'#7f8b66',bark:'#77604b',grass:'#b0a468',glow:'#ffe2ad',dark:'#6a5442',clay:'#8d3b36',sand:'#c9a079',chalk:'#e4d3bd',nile:'#7f9796',citrus:'#d9a43a',concrete:'#d3c9ba',asphalt:'#aaa297',city:'#e6dccb',land:'#cfc7a6',mat:'#6d5a49',paper:'#f6efe2',syca:'#ead8bd',smoked:'#80644a',endgrain:'#c39a70',clayp:'#b98c78',tile:'#a8664f',greenglass:'#b4bb72',silt:'#8c7c64',olive:'#7c8a5c',oxwool:'#6e2a2e',ecru:'#e6d9c0',oat:'#d6c6aa',sail1:'#762D2B',sail2:'#934E41',sail3:'#A86C57',sail4:'#B4876E',sail5:'#BD9D80',sail6:'#C3A88B',sail7:'#C8AF93',sail8:'#CBB599',sail9:'#CEBA9E',sail10:'#D1BEA1',sail11:'#D3C1A5',sail12:'#D4C3A7',season1:'#5A1F25',season2:'#8E4A3E',season3:'#A8705B',season4:'#B98F75',season5:'#C5AA8C',season6:'#CDB99C',season7:'#D3C3A8',season8:'#D8CAB1'};
const TEX={plaster:3,oak:1.4,travertine:2.4,terrazzo:1,linen:.7,boucle:.5}, PICS=Object.keys(TEX), LAYER=1024;   // metres per tile
const MAX=80;                                             // room for this many finishes
const MAIN=0, MIRROR=1, SHADE=2, WARM=3;                  // who sees what: the eye, the pool, the sun, the warming up
/* the part of the site that gets sharp sun shadows; it changes only at the two short fades */
const ZONES={home:[[-40,-27,0],[1,15,12],.03,-.0004],hall:[[-5,-19,0],[14,9,12],.02,-.0003],loft:[[13.5,-13,0],[30,0,9.5],.014,-.0002]};

const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url,tries=4){for(;;){try{const r=await fetch(url);if(!r.ok)throw Error(url);return r}catch(e){if(!--tries)throw e;await wait(500)}}}
async function bytes(url,total,progress){
  const rd=(await get(url)).body.getReader(), out=[]; let n=0;
  for(;;){const{done,value}=await rd.read();if(done)break;out.push(value);n+=value.length;progress?.(Math.min(100,n/total*100))}
  let blob=new Blob(out); const h=new Uint8Array(await blob.slice(0,2).arrayBuffer());
  if(h[0]==31&&h[1]==139)blob=await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).blob();
  return blob.arrayBuffer();
}
const bits=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)), bit=(b,i)=>b[i>>3]>>(i&7)&1;

export function createWorld({renderer,scene,camera,sun,sunDir,dusk,haze,skyc,skyGLSL}){
  const time={value:0}, vec=n=>Array.from({length:n},()=>new THREE.Vector4());
  const U={finA:{value:vec(MAX)},finB:{value:vec(MAX)},boxMap:{value:null},dusk,time,chipP:{value:0},spread:{value:new THREE.Vector4()},
    swayL:{value:Array.from({length:8},()=>new THREE.Vector3())},swayR:{value:Array.from({length:9},()=>new THREE.Vector3())},wall:{value:new THREE.Vector4(18.7,-10.3,1.2,0)},cuts:{value:null}};

  /* the lamps cost nothing while they are off, and faces turned away from the sun skip the shadow */
  const LIGHTS=THREE.ShaderChunk.lights_fragment_begin
    .replace('getPointLightInfo( pointLight, geometryPosition, directLight );','if( pointLight.color.r > 0. ) {\ngetPointLightInfo( pointLight, geometryPosition, directLight );')
    .replace(/(RE_Direct\( directLight[^;]*;)\s*\}\s*#pragma unroll_loop_end/,'$1\n}\n}\n#pragma unroll_loop_end')
    .replace('( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap','( receiveShadow && dot( geometryNormal, directLight.direction ) > 0. ) ? getShadow( directionalShadowMap');
  const made={}, night=[];
  /* The real lamp is the one viewpoint where the separated pieces make a whole chair.
     A small lamp's-eye image needs just the chair's existing GPU buffers, no sun redraw. */
  const lampEye=new THREE.PerspectiveCamera(50,1,.05,4), mask=new THREE.Scene();
  lampEye.position.set(-12.15,4.85,1.2); lampEye.up.set(0,0,1); lampEye.lookAt(-15.68,4.497,1.2); lampEye.updateMatrixWorld();
  mask.background=new THREE.Color(0);
  const ink=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,toneMapped:false,depthTest:false,depthWrite:false});
  const projector={value:new THREE.Matrix4().multiplyMatrices(lampEye.projectionMatrix,lampEye.matrixWorldInverse)}, silhouette={value:null};
  let print=null, caster=null, shownAngle=null;
  function projectChair(){
    const chair=parts.chair;
    if(!chair||chair.g.rotation.z===shownAngle)return;
    if(!print){
      print=new THREE.WebGLRenderTarget(512,512,{depthBuffer:false}); silhouette.value=print.texture;
      caster=new THREE.Mesh(chair.mesh.geometry,ink); caster.matrixAutoUpdate=false; mask.add(caster);
    }
    shownAngle=chair.g.rotation.z;
    chair.mesh.updateWorldMatrix(true,false); caster.matrix.copy(chair.mesh.matrixWorld); caster.matrixWorldNeedsUpdate=true;
    const prev=renderer.getRenderTarget(); renderer.setRenderTarget(print); renderer.render(mask,lampEye); renderer.setRenderTarget(prev);
  }
  /* opt: move = a loose piece (real metres), chips, cloth, cut = drawn only below the rising cut of the opening */
  function solid(opt={}){
    const key='solid'+Object.keys(opt).filter(k=>opt[k]).sort(); if(made[key])return made[key];
    const m=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
    m.onBeforeCompile=sh=>{
      Object.assign(sh.uniforms,U);
      sh.vertexShader=`attribute vec4 fin;uniform vec4 finA[${MAX}];uniform vec4 finB[${MAX}];varying vec4 vTint;varying vec4 vKind;varying vec3 bP;varying vec3 bN;uniform float time;
        ${opt.chips?'attribute vec3 mid;uniform float chipP;uniform vec4 spread;':''}
        ${opt.cloth?`uniform vec3 swayL[8];uniform vec3 swayR[9];
        /* the two rows of wires swing, the linen between them follows and sags deeper when they come closer */
        vec4 swing(vec3 p){float a=clamp((p.x+13.42)/2.8,0.,1.),l=clamp(p.z-3.3,0.,6.49),r=clamp(p.z-2.8,0.,6.99);int i=int(l),j=int(r);
          vec3 L=mix(swayL[i],swayL[i+1],l-float(i)),R=mix(swayR[j],swayR[j+1],r-float(j)),d=mix(L,R,a);float sag=(L.x-R.x)*.55+(L.z+R.z)*.5;
          d.z=-sag*sin(a*3.14159)-dot(d.xy,d.xy)*.07;return vec4(d,sag*1.12*cos(a*3.14159));}`:''}\n`+sh.vertexShader
        .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>\n${opt.cloth?'objectNormal=normalize(objectNormal+vec3(swing(position).w*objectNormal.z,0.,0.));':''}`)
        .replace('#include <begin_vertex>',`vec3 transformed=position; bP=${opt.move?'position':'(modelMatrix*vec4(position,1.)).xyz'}; bN=normal;
          int f=int(fin.x*255.+.5); vTint=finA[f]; vKind=vec4(finB[f].xyz,fin.y);
          ${opt.cloth?'transformed+=swing(position).xyz;':''}
          ${opt.chips?`float r1=fract(sin(dot(mid.yz,vec2(12.9,78.2)))*43758.5),r2=fract(r1*91.7),r3=fract(r1*37.3);
          float k=clamp((chipP*1.7-(mid.z-2.2)/7.*.5-r1*.2)/1.,0.,1.);k=1.-pow(1.-k,3.);float u=1.-k;
          vec3 l=(position-mid);float a=u*(6.+9.*r2),ca=cos(a),sa=sin(a);l.yz=mat2(ca,-sa,sa,ca)*l.yz;l.xz=mat2(cos(a*.7),-sin(a*.7),sin(a*.7),cos(a*.7))*l.xz;
          vec3 away=vec3(-1.2-5.5*r2,-1.5+4.*(r3-.5)+sin(u*5.+r1*6.)*.8,-1.+3.6*r1);
          transformed=mid+l*mix(1.,1.5,sin(k*3.14159))*step(.001,k)+away*u;
          if(spread.x>.001){                              /* two fingers apart: the wall becomes a slow swarm around you */
            float q=clamp(spread.x*1.5-r3*.5,0.,1.);q=q*q*(3.-2.*q);
            float th=r1*6.2832+spread.y+time*(.05+.12*r2),c=2.*fract(r1*571.3)-1.,s=sqrt(1.-c*c),R=(.42+.58*sqrt(r3))*(1.+.2*sin(th*2.+time*.6+c*3.)),w=time*(.5+r2)+r1*40.;
            vec3 o=position-mid;o.yz=mat2(cos(w),-sin(w),sin(w),cos(w))*o.yz;o.xz=mat2(cos(w*.6),-sin(w*.6),sin(w*.6),cos(w*.6))*o.xz;
            vec3 ball=vec3(-5.3,-1.6,2.75)+vec3(s*cos(th)*1.2,s*sin(th)*1.75,c*2.1)*R+.1*sin(time*vec3(.7,.9,1.1)+r1*30.);
            transformed=mix(transformed,ball+o*1.35,q)+vec3(-1.,sin(r1*50.),0.)*sin(q*3.14159)*.5;vTint.rgb*=1.+q*(.55*sin(w*2.)+.15);}`:''}`);
      if(opt.screen)Object.assign(sh.uniforms,{projector,silhouette});
      sh.fragmentShader=(opt.screen?'uniform mat4 projector;uniform sampler2D silhouette;':'')+`uniform mediump sampler2DArray boxMap;uniform float dusk;uniform vec4 wall;uniform sampler2D cuts;varying vec4 vTint;varying vec4 vKind;varying vec3 bP;varying vec3 bN;\n`+sh.fragmentShader
        .replace('#include <map_fragment>',`float code=vKind.y; diffuseColor.rgb=vTint.rgb;
          if(vTint.a>-.5){vec3 an=abs(bN);vec2 uv=an.z>.6?bP.xy:an.x>an.y?bP.yz:bP.xz;if(vKind.z>.5)uv=uv.yx;diffuseColor.rgb*=texture(boxMap,vec3(uv*vKind.x,floor(vTint.a+.5))).rgb;}
          if(abs(code-1.)<.5)diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.82);
          diffuseColor.rgb*=mix(vec3(.5,.45,.41),vec3(1.),vKind.w);`)
        .replace('#include <lights_fragment_begin>',LIGHTS)
        .replace('#include <opaque_fragment>',`if(code>2.5)outgoingLight=vTint.rgb; else if(code>1.5)outgoingLight+=vec3(1.,.527,.195)*.1*dusk;
          if(wall.w>.001&&bP.x>13.){                      /* the neighbour's lamp behind the shared wall of the loft */
            if(bP.y>-9.44){float t=(-9.6-wall.y)/(bP.y-wall.y);vec2 q=mix(wall.xz,bP.xz,t);vec3 to=wall.xyz-bP;float far=length(to);
              float hit=textureLod(cuts,(q-vec2(16.75,.1))/vec2(4.,2.5),clamp(log2(1.+(1.-t)*far*1.1),0.,3.5)).r*step(abs(q.y-1.35),1.25)*step(abs(q.x-18.75),2.);
              float face=max(dot(normal,normalize((viewMatrix*vec4(to,0.)).xyz)),0.);
              outgoingLight+=diffuseColor.rgb*vec3(1.,.62,.27)*wall.w*hit*(.25+.75*face)*step(.001,face)*3.4/(1.+far*far*.05);}
            else if(code>2.5&&bP.y<-9.4&&bP.z<2.7){float d=distance(bP.xz,wall.xz);outgoingLight*=mix(1.,.16+2.1*exp(-d*d*1.4),min(1.,wall.w));}
            else if(bP.y<-9.44&&bP.y>-9.86&&bP.z<2.7&&abs(bN.y)<.6){vec2 d=bP.xz-wall.xz;outgoingLight+=(diffuseColor.rgb*.7+.3)*vec3(1.,.52,.2)*wall.w*1.5*exp(-dot(d,d)*1.1);}}
          ${opt.screen?`vec4 lampP=projector*vec4(bP,1.);
          vec2 q=lampP.xy/lampP.w,uv=q*.5+.5;
          vec2 d=vec2(.0013,0.);
          float shade=(texture2D(silhouette,uv+d).r+texture2D(silhouette,uv-d).r+
                       texture2D(silhouette,uv+d.yx).r+texture2D(silhouette,uv-d.yx).r)*.25;
          float pool=1.-smoothstep(.51,.86,length(q));
          outgoingLight=outgoingLight*.42+vec3(1.,.63,.30)*pool*(1.-shade)*.95;`:''}
          #include <opaque_fragment>`);
    };
    if(opt.cut)rising(m); m.customProgramCacheKey=()=>key; return made[key]=m;
  }
  function glass(cut){
    const key='glass'+!!cut; if(made[key])return made[key];
    const g=new THREE.MeshLambertMaterial({color:'#cfe0e2',emissive:'#ffae4d',emissiveIntensity:0,transparent:true,opacity:.17,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
    if(cut)rising(g); g.customProgramCacheKey=()=>key; night.push(d=>{g.emissiveIntensity=d*1.1;g.opacity=.17+.45*d}); return made[key]=g;
  }
  /* the Nile */
  function water(dark,wave,cut){
    const key='water'+!!cut; return made[key]??=new THREE.ShaderMaterial({uniforms:{time,level,reach,centre,haze,skyc,deep:{value:new THREE.Color(dark)}},
    vertexShader:'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
    fragmentShader:(cut?cutHead:'varying vec3 vW;')+skyGLSL+`uniform float time;uniform vec3 deep;void main(){${cut?cutTest:''}vec3 w=vW;vec3 e=normalize(w-cameraPosition);float far=length(w-cameraPosition);
     vec2 q=w.xy*${wave.toFixed(2)};float k=.035/(1.+far*.012);vec3 n=normalize(vec3(k*(sin(q.x*1.7+q.y*.6+time)+sin(q.x*.8-q.y*2.1+time*1.4)),k*(cos(q.y*1.9-q.x*.5+time*.9)+sin(q.y*.9+q.x*1.6-time*1.2)),1.));
     vec3 r=reflect(e,n);r.z=abs(r.z);float f=.06+.94*pow(1.-max(dot(-e,n),0.),4.);vec3 c=mix(deep,skyAt(normalize(r)),clamp(f+.12,0.,1.));c=mix(c,haze,smoothstep(120.,520.,far)*.8);gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     ${cut?cutLine:''}
    }`})}

  /* the six textures as one stack, so no box ever has to switch */
  async function textures(){
    const cv=document.createElement('canvas'), c=cv.getContext('2d',{willReadFrequently:true}), data=new Uint8Array(LAYER*LAYER*4*PICS.length); cv.width=cv.height=LAYER;
    const pics=await Promise.all(PICS.map(async n=>{for(let i=0;;i++)try{return await new THREE.ImageLoader().loadAsync(`assets/${n}.jpg`)}catch(e){if(i>3)throw e;await wait(500)}}));
    pics.forEach((p,i)=>{c.drawImage(p,0,0,LAYER,LAYER);data.set(c.getImageData(0,0,LAYER,LAYER).data,i*LAYER*LAYER*4)});
    const t=new THREE.DataArrayTexture(data,LAYER,LAYER,PICS.length); Object.assign(t,{wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,anisotropy:4,colorSpace:THREE.SRGBColorSpace});
    t.onUpdate=()=>{t.image.data=null;t.onUpdate=null}; t.needsUpdate=true; U.boxMap.value=t; renderer.initTexture(t); cv.width=cv.height=1;
  }
  function finishes(names){names.forEach((n,i)=>{
    const c=new THREE.Color(COLOR[n]||'#ddd'), pic=n=='oakturn'?'oak':n, lay=PICS.indexOf(pic), k=lay<0?1:pic=='oak'?1.3:pic=='plaster'?1.08:1.05;
    U.finA.value[i].set(c.r*k,c.g*k,c.b*k,lay); U.finB.value[i].set(1/(TEX[pic]||1),pic=='oak'?1:n=='linen'?2:n=='glow'?3:0,n=='oakturn'?1:0,0)})}
  /* the cuts of the loft wall as a small picture the lamp shines through */
  function cutPicture(list){
    const cv=document.createElement('canvas'), k=256; cv.width=4*k; cv.height=2.5*k; const c=cv.getContext('2d'); c.fillStyle='#000'; c.fillRect(0,0,cv.width,cv.height); c.fillStyle='#fff';
    for(const[x,z,w,h]of list){c.beginPath();c.roundRect((x-w-16.75)*k,(2.6-z-h)*k,2*w*k,2*h*k,h*k);c.fill()}
    const t=new THREE.CanvasTexture(cv); t.minFilter=THREE.LinearMipmapLinearFilter; t.needsUpdate=true; U.cuts.value=t; renderer.initTexture(t);
  }

  /* loading */
  const chunks=[], parts={}, cold=[]; let seen=null, plain=false, heights=null, state='';
  const twin=new Map(), both=(a,b)=>{twin.set(a,b);return plain?b:a};         // [with the cut, without]
  const free=function(){this.array=null};                                     // once the graphics chip has it, the phone forgets it
  function shape(buf,c,real){
    const g=new THREE.BufferGeometry(), put=(n,a,k,norm)=>{const b=new THREE.BufferAttribute(a,k,norm);b.onUpload(free);g.setAttribute(n,b)};
    real?put('position',new Float32Array(buf,c.pos,c.n*3),3):put('position',new Uint16Array(buf,c.pos,c.n*4),4,true);
    put('normal',new Int8Array(buf,c.nor,c.n*4),4,true); put('fin',new Uint8Array(buf,c.fin,c.n*4),4,true); if(c.mid!=null)put('mid',new Float32Array(buf,c.mid,c.n*3),3);
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf,c.idx,c.i),1)); g.index.onUpload(free); return g;
  }
  // The packed shelf is a sequence of boxes (12 triangles each). Only the
  // thin, book-height boxes move. Keep one draw call and the original finishes.
  function bookDrop(g){
    const index=g.index.array, books=[], piles=[], box=new THREE.Box3(), v=new THREE.Vector3();
    const {position,normal}=g.attributes;
    for(let i=0;i<index.length;i+=36){
      const ids=[...new Set(index.subarray(i,i+36))];
      box.makeEmpty();
      for(const j of ids)box.expandByPoint(v.fromBufferAttribute(position,j));
      const size=box.getSize(v);
      if(size.y>.06||size.z<.15||size.z>.32)continue;
      books.push({ids,centre:box.getCenter(new THREE.Vector3()),thickness:size.y});
    }
    // Lower rows land first. Stack the covers flat in the clear strip by the case.
    books.sort((a,b)=>a.centre.z-b.centre.z);
    books.forEach((b,i)=>{
      const row=Math.floor((b.centre.y+2.35)/.34);
      const heights=piles[row]??=[5.002,5.002,5.002,5.002];
      const top=Math.min(...heights), lane=heights.indexOf(top);
      b.end=new THREE.Vector3(-16.56-lane*.33,-2.18+row*.34,top+b.thickness/2);
      heights[lane]+=b.thickness;
      b.twist=.15*Math.sin(i*47);
      b.delay=.22*i/books.length+.045*(1+Math.sin(i*13));
    });
    // Only these two attributes need CPU copies after upload, for the fall and reset.
    const rest=position.array.slice(), normals=normal.array.slice();
    for(const a of [position,normal]){
      a.array=a.array.slice(); a.setUsage(THREE.DynamicDrawUsage); a.onUpload(()=>{});
    }
    g.boundingSphere.radius+=1.5;
    const rotation=new THREE.Matrix4(), angles=new THREE.Euler(0,0,0,'ZXY'), at=new THREE.Vector3();
    return seconds=>{
      position.array.set(rest); normal.array.set(normals);
      if(seconds>0)for(const b of books){
        const t=seconds-b.delay;
        if(t<=0)continue;
        const u=Math.min(1,Math.max(0,t-.18)/Math.sqrt(2*Math.max(.01,b.centre.z-b.end.z)/9.81));
        const roll=u*u*(3-2*u);
        rotation.makeRotationFromEuler(angles.set(roll*Math.PI/2,0,b.twist*roll));
        at.copy(b.centre);
        at.x-=.38*Math.min(1,t/.18); // slide clear of the boards before tipping
        at.x+=(b.end.x-b.centre.x+.38)*u;
        at.y+=(b.end.y-b.centre.y)*roll;
        at.z+=(b.end.z-b.centre.z)*u*u;
        for(const j of b.ids){
          v.fromArray(rest,j*3).sub(b.centre).applyMatrix4(rotation).add(at);
          position.setXYZ(j,v.x,v.y,v.z);
          v.fromArray(normals,j*4).applyMatrix4(rotation).toArray(normal.array,j*4);
        }
      }
      position.needsUpdate=normal.needsUpdate=true;
    };
  }
  async function load(name,total,progress){
    const[info,buf]=await Promise.all([get(`assets/${name}.json`).then(r=>r.json()),bytes(`assets/${name}.bin.gz`,total,progress)]);
    finishes(info.finishes); if(info.cuts)cutPicture(info.cuts); if(info.heights)heights={n:info.heights.n,top:new Uint8Array(buf,info.heights.at,info.heights.n**2).slice()};
    info.chunks.forEach((c,i)=>{
      const g=shape(buf,c), m=new THREE.Mesh(g,c.k=='glass'?both(glass(1),glass()):both(solid({cut:1}),solid()));
      g.boundingSphere=new THREE.Sphere(new THREE.Vector3(...c.c),c.r); m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false; m.matrix.makeScale(c.S,c.S,c.S).setPosition(...c.lo); m.matrixWorld.copy(m.matrix);
      m.receiveShadow=c.k!='glass'; m.castShadow=c.k=='solid'; m.layers.set(31); scene.add(m); chunks.push({m,file:name,i,tag:c.t,kind:c.k}); cold.push([m,c.n]);
    });
    for(const c of info.parts){
      const real=shape(buf,c,true), lo=new THREE.Vector3(...c.lo), hi=new THREE.Vector3(...c.hi); real.boundingSphere=new THREE.Sphere(lo.clone().add(hi).multiplyScalar(.5),lo.distanceTo(hi)/2);
      if(c.kind=='many'){
        const m=new THREE.InstancedMesh(real,both(solid({cut:1,move:1}),solid({move:1})),c.at.length); m.boundingSphere=new THREE.Sphere(new THREE.Vector3(...c.at[c.at.length>>1]),12); m.receiveShadow=m.castShadow=true; m.layers.enable(SHADE); m.layers.enable(MIRROR); scene.add(m); parts[c.id]={mesh:m,at:c.at}; continue}
      const mat=c.kind=='glass'?both(glass(1),glass()):c.kind=='river'?both(water('#5f7f86',.35,1),water('#5f7f86',.35)):c.kind=='water'?null:both(solid({cut:1,move:1,[c.kind]:1,solid:0}),solid({move:1,[c.kind]:1,solid:0}));
      const mesh=new THREE.Mesh(real,mat||undefined), p=parts[c.id]??={list:[]}; if(c.kind=='chips'||c.kind=='cloth')mesh.frustumCulled=false;
      if(c.kind=='shelf')p.dropBooks=bookDrop(real);
      mesh.receiveShadow=mesh.castShadow=c.kind=='solid'||c.kind=='cloth'; if(c.kind=='chips'||c.kind=='shelf')mesh.receiveShadow=true; mesh.layers.enable(SHADE); mesh.layers.enable(MIRROR); cold.push([mesh,c.n]);
      const hang=new THREE.Group(), at=c.at||[0,0]; hang.position.set(...at,0); mesh.position.set(-at[0],-at[1],0); hang.add(mesh); scene.add(hang); p.list.push({g:hang,mesh,...c,at}); p.mesh??=mesh; p.g??=hang;
    }
    state='';
  }
  /* what can be seen from every second of the walk. Without the file everything still works, only slower */
  async function sights(key){try{const j=await(await get('assets/seen.json',1)).json(); if(j.key!=key){console.info('seen.json is older than the walk: run work/seen.js');return}
    for(const f in j.files)for(const k in j.files[f])if(k!='n')j.files[f][k]=bits(j.files[f][k]); seen=j; state=''}catch{}}

  /* mode: walk (at second s), bird, air (the opening) or fly; tags = the rooms shown when no list helps */
  function view(mode,s,tags){
    const slot=mode=='walk'?Math.max(0,Math.min((seen?.slots||1)-1,Math.floor(s/(seen?.step||1)))):0, key=mode+slot+tags+chunks.length+!!seen; if(key==state)return; state=key;
    for(const c of chunks){
      const l=seen?.files[c.file], on=l&&mode!='fly'?bit(mode=='walk'?l.main:l[mode],(mode=='walk'?slot*l.n:0)+c.i):c.tag=='site'||tags.includes(c.tag);
      on?c.m.layers.enable(MAIN):c.m.layers.disable(MAIN); (l?bit(l.pool,c.i):c.tag=='site')?c.m.layers.enable(MIRROR):c.m.layers.disable(MIRROR);
      (l?bit(l[zone],c.i):c.kind=='solid')?c.m.layers.enable(SHADE):c.m.layers.disable(SHADE)}
  }

  /* small pictures of the model use the same shaders as the screen (this flag tells three.js so) */
  const picture=(w,h,o={})=>{const t=new THREE.WebGLRenderTarget(w,h,{depthBuffer:true,...o});t.isXRRenderTarget=true;t.texture.colorSpace=THREE.SRGBColorSpace;t.texture.internalFormat='RGBA8';return t};
  const dot=picture(1,1), away=new THREE.PerspectiveCamera(1,1,.1,.2); away.position.set(0,0,-900); away.updateMatrixWorld();
  function into(target,cam,clear=true){const was=renderer.getRenderTarget(), sh=renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate=target==dot&&cam.layers.isEnabled(SHADE); renderer.setRenderTarget(target); renderer.render(scene,cam); renderer.setRenderTarget(was); renderer.shadowMap.needsUpdate=sh}

  /* the sun looks only at what stands in its light, in the part of the site you are in */
  let zone='home'; const eye=new THREE.Matrix4(), q=new THREE.Vector3();
  function aim(name){
    if(name)zone=name; const[lo,hi,nb,b]=ZONES[zone], mid=new THREE.Vector3(...lo).add(new THREE.Vector3(...hi)).multiplyScalar(.5), c=sun.shadow.camera, e=[1e9,-1e9,1e9,-1e9];
    sun.target.position.copy(mid); sun.position.copy(mid).addScaledVector(sunDir,60); eye.lookAt(sun.position,mid,c.up).setPosition(sun.position).invert();
    for(let i=0;i<8;i++){q.set(i&1?hi[0]:lo[0],i&2?hi[1]:lo[1],i&4?hi[2]:lo[2]).applyMatrix4(eye);e[0]=Math.min(e[0],q.x);e[1]=Math.max(e[1],q.x);e[2]=Math.min(e[2],q.y);e[3]=Math.max(e[3],q.y)}
    [c.left,c.right,c.bottom,c.top]=e; c.near=5; c.far=115; c.updateProjectionMatrix(); sun.shadow.normalBias=nb; sun.shadow.bias=b; sun.updateMatrixWorld(); sun.target.updateMatrixWorld(); state='';
  }
  function shade(){away.layers.set(SHADE); into(dot,away)}

  /* a few boxes per frame go to the graphics chip, long before you reach the room */
  const warmCam=new THREE.PerspectiveCamera(60,1,.1,500); warmCam.layers.set(WARM); warmCam.position.set(0,0,-900); warmCam.updateMatrixWorld();
  function warm(most=14000){
    if(!cold.length)return false; const now=[]; let n=0; while(cold.length&&(n<most||!now.length)){const[m,k]=cold.shift();now.push([m,m.frustumCulled]);n+=k}
    for(const x of now){x[0].layers.enable(WARM);x[0].frustumCulled=false} into(dot,warmCam); for(const[m,f]of now){m.layers.disable(WARM);m.frustumCulled=f} return true;
  }
  /* every shader is made while the start card is up */
  function compile(more=[]){
    const g=new THREE.BufferGeometry(), group=new THREE.Group(); for(const[n,k]of[['position',3],['normal',3],['fin',4],['mid',3]])g.setAttribute(n,new THREE.BufferAttribute(new Float32Array(3*k),k)); g.setIndex([0,1,2]);
    for(const m of [solid(),solid({move:1}),solid({move:1,chips:1}),solid({move:1,cloth:1}),solid({move:1,screen:1}),solid({move:1,shelf:1}),ink,glass(),water('#5f7f86',.35),...more])group.add(new THREE.Mesh(g,m)); group.add(new THREE.InstancedMesh(g,solid({move:1}),1)); group.traverse(o=>{o.receiveShadow=true;o.layers.enableAll()});
    return Promise.all([renderer.compileAsync(scene,camera),renderer.compileAsync(group,camera,scene)]);
  }
  /* the opening is over: the cut test leaves every shader, so the phone can skip hidden surfaces again */
  /* and back again for the ending, so the building can fold into the code */
  function closing(){if(!plain)return; plain=false; const back=new Map([...twin].map(([a,b])=>[b,a])); scene.traverse(o=>{const a=back.get(o.material);if(a)o.material=a})}
  function finishOpening(){if(plain)return; plain=true; scene.traverse(o=>{const b=twin.get(o.material);if(b)o.material=b})}

  return{closing,load,sights,view,both,aim,shade,warm,compile,textures,finishOpening,picture,into,projectChair,parts,chunks,U,time,night,MIRROR,get heights(){return heights},get cold(){return cold.length},get zone(){return zone},get seen(){return seen}};
}
