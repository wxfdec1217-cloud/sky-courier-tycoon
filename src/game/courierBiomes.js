import * as THREE from 'three';
import {bronze,gold,wood,tau} from './mysteryMasonry.js';

// Stable local climates. The seasonal setting is applied on top at draw time.
const biome=(blades,canopy,shore,depth,lobes,flowers,cart)=>({blades,canopy,shore,depth,lobes,flowers,cart});
export const biomes={
  mill:biome(['#a2823c','#f3cd6a','#afa144','#ffe495'],['#935027','#ffb747'],['#c9976f','#8a635a'],6,4,.016,[4.64,-1.78,.63,'#b8382f']),
  tea:biome(['#48814b','#a9cd66','#688d33','#c0d974'],['#447137','#bbd542'],['#b39673','#796f65'],7.2,3,.016,[4.73,-1.78,.62,'#126959']),
  glass:biome(['#5a9b65','#c4d773','#749745','#ffe788'],['#b55166','#ffb1c1'],['#ecbea6','#a36776'],5.3,6,.036),
  ridge:biome(['#99b2c2','#ffffff','#9bbace','#d8ecff'],['#398684','#8fc7ae'],['#9aacbc','#454666'],12,7,.001),
  bell:biome(['#605984','#b99dde','#615283','#f0b5ec'],['#844680','#f0a4dc'],['#b795b8','#4d4977'],8.2,3,.03),
  stars:biome(['#426276','#89aeba','#46547c','#c4b6e8'],['#263c69','#8c90d6'],['#7d89a0','#403957'],11.3,5,.008),
  silver:biome(['#4a8071','#a2d998','#619484','#d6e8a5'],['#599f90','#e3ffdc'],['#88aea4','#596c82'],6,6,.024,[-4.67,-1.68,-.66,'#479795']),
  beacon:biome(['#508066','#c7cd7b','#539982','#c6eacc'],['#2a645c','#76b090'],['#9ea698','#454d62'],10.1,7,.014),
  prism:biome(['#6376aa','#caa7fb','#6aa9c2','#bcebf3'],['#4d67bb','#daabff'],['#a0aed0','#664887'],9,6,.025),
  whale:biome(['#5d987e','#9cd8b4','#5a9677','#d5e69f'],['#39867c','#8ecf9f'],['#e5ccac','#618595'],5.8,4,.018),
};

function rose(p,x,y,z,col,r){
  for(let i=0;i<6;i++){
    const a=i*tau/6;
    p.form('ball',col,[x+r*.68*Math.cos(a),y+r*.68*Math.sin(a),z],[r*.51,r*.59,r*.43]);
  }
  p.form('ball','#ffcb63',[x,y,z-r*.34],[r*.49,r*.48,r*.36]);
}
function grapeArbor(p,x,block,random){
  for(let i=0;i<3;i++){
    const z=.15-i*1.69;
    const q=p.at(x,0,z);
    for(const side of [-1,1]){
      q.post('#e7d9c0',side*.92,1.08,0,.075,2.17);
      q.post(gold,side*.92,.13,0,.127,.26);
      block(x+side*.92,z,.14);
    }
    q.form('arch','#eee1c6',[0,2.16,0],[.914,.76,.72]);
    for(let j=0;j<13;j++){
      const a=j*Math.PI/12,c=Math.cos(a),s=Math.sin(a);
      q.form('ball',j%2?'#4a946a':'#679346',[c*.92,2.2+s*.77,0],[.226,.184,.22]);
      if(j%2===0)rose(q,c*.94,2.21+s*.72,-.17,['#f27393','#ffc9a8','#fff1d0'][Math.floor(random()*3)],.13);
      if(i<2&&j%3===0)q.box(wood,c*.92,2.16+s*.77,-.85,.08,.067,1.7);
    }
  }
}

function shimmer(root,kind,random,ticks){
  const snow=kind==='ridge',lights=kind==='bell'||kind==='stars'||kind==='prism';
  const count=snow?560:lights?136:58;
  const coords=Float32Array.from({length:count*3},()=>random()*20-10);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(coords,3));
  const color=snow?'#f3fbff':kind==='prism'?'#7ffff5':lights?'#ffdc84':'#fff7bc';
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:snow?THREE.NormalBlending:THREE.AdditiveBlending,
    uniforms:{clock:{value:0},tint:{value:new THREE.Color(color)}},
    vertexShader:`uniform float clock; varying float light;
      void main(){
        vec3 v=position;
        float a=clock*1.24+v.x*3.;
        v.y=${snow?'mod(v.y-clock*1.5,11.)-.1':'(v.y+10.)*.18+.34*cos(a)'};
        v.x+=.56*sin(a*.6+v.z);
        vec4 p=modelViewMatrix*vec4(v,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(${lights?'79.':'44.'}/max(1.,-p.z),1.,9.);
        light=${snow?'.86':'.43+.38*sin(a)'};
      }`,
    fragmentShader:`uniform vec3 tint; varying float light;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint,light*(1.-smoothstep(.09,.49,r)));
      }`
  });
  const dots=new THREE.Points(geometry,mat);
  root.add(dots);
  ticks.push(t=>mat.uniforms.clock.value=t);
}

// Keep the centre path empty for the rider. Each property has different
// landmarks at eye level as well as its silhouette from the air.
export function addOrchard(root,p,kind,random,block,ticks){
  shimmer(root,kind,random,ticks);
  if(kind==='mill'){
    for(let i=0;i<118;i++){
      const x=-3-random()*2.6,z=-.064-random()*4.43,y=.57+random()*.32;
      p.beam('#d3a340',[x,0,z],[x+.14,y,z],.025);
      for(let j=0;j<4;j++)p.form('leaf',j%2?'#ffc04c':'#ffdc7b',[x+.14+.026*j,y+.07*j,z],[.062,.131,.054],[0,.31,-.37+j%2*.75]);
    }
    for(const z of [-2.48,-3.31]){
      p.form('post','#e7af49',[-4.92,.54,z],[.54,1.44,.54],[0,0,1.571]);
      for(const x of [-5.35,-4.48])p.form('ring','#ae6432',[x,.54,z],[.53,.53,.76],[0,1.571,0]);
      block(-4.92,z,.61);
    }
  }
  if(kind==='tea'||kind==='silver'){
    const side=kind==='tea'?-1:1;
    for(let j=0;j<4;j++)for(let k=0;k<8;k++){
      const x=side*(3.16+k*.35),z=-4.32+j*1.13+.19*Math.sin(k*.5);
      const h=.41+.07*j;
      p.form('ball',k%2?'#548034':'#638d43',[x,h-.14,z],[.414,h,.397]);
      for(let i=0;i<4;i++)p.form('leaf',i%2?'#c1d453':'#94c049',[x+.19*Math.sin(i*2),h*2-.17,z+.2*Math.cos(i*2)],[.108,.17,.093],[0,i*.53,i%2?.57:-.58]);
      if(kind==='silver'&&k%2===0)rose(p,x,h*2+.026,z-.02,k%4?'#f98d93':'#ffe1d9',.123);
    }
  }
  if(kind==='glass')for(const x of [-4.56,4.56])grapeArbor(p,x,block,random);
  if(kind==='ridge'||kind==='stars'){
    for(let i=0;i<13;i++){
      const a=(i-6)*.224,x=9.32*Math.sin(a),z=9.32*Math.cos(a),h=.42+random()*2.1;
      p.form('rock',i%2?'#697687':'#8692ac',[x,.26,z],[1.08,h,1.02],[0,a,.07]);
      if(kind==='ridge')p.form('rock','#e9f8ff',[x,.46+h*.27,z],[1.05,h*.79,1.01],[0,a,.05]);
    }
  }
  if(kind==='bell'||kind==='prism'||kind==='stars'){
    for(const sign of [-1,1])for(const z of [-4.4,-.82]){
      const q=p.at(sign*3.3,0,z);
      if(kind==='prism'){
        for(let i=-2;i<=2;i++){
          const y=1.9-Math.abs(i)*.51+random()*.53;
          q.form('leaf',i%2?'#68dbef':'#bb89dc',[i*.28,y*.42,.29*Math.sin(i*2)],[.29,y*.59,.285],[0,.26*i,-i*.26]);
          q.form('leaf','#ebfeff',[i*.28+i*.104,y*.87,.29*Math.sin(i*2)],[.117,.239,.113],[0,.26*i,-i*.26],true);
        }
      }else{
        const h=kind==='bell'?2.33:1.46;
        q.post(bronze,0,h*.5,0,.049,h);
        q.post(gold,0,.17,0,.163,.34,'taper');
        q.form('ring',gold,[0,h+.31,0],[.32,.32,.54]);
        q.form('star','#ffe39b',[0,h+.31,0],[.187,.231,.032],null,true);
        q.glow('#ffab4f',0,h+.31,0,1.44,.64);
        if(kind==='bell'){
          q.beam(wood,[-.54,h,0],[.54,h,0],.06);
          for(const s of [-1,1]){
            q.post(gold,.45*s,h-.19,0,.016,.36);
            q.post('#ffc969',.45*s,h-.42,0,.121,.22,'taper');
            q.form('ball',bronze,[.45*s,h-.54,0],[.044,.044,.044]);
          }
        }
      }
      block(sign*3.3,z,kind==='prism'?.8:.19);
    }
  }
  if(kind==='beacon'||kind==='whale'){
    for(const s of [-1,1]){
      const q=p.at(3.53*s,0,-3.1,-s*.4);
      for(const dx of [-.39,.39]){
        q.post(wood,dx,.445,0,.133,.92);
        for(const y of [.69,.76,.83])q.form('ring','#ecc59b',[dx,y,0],[.15,.15,.59],[1.57,0,0]);
      }
      q.form('ring','#f7ebd2',[0,.77,-.197],[.46,.46,2.93]);
      for(let j=0;j<4;j++){
        const a=j*Math.PI/2;
        q.box('#cf463c',.453*Math.cos(a),.77+.453*Math.sin(a),-.198,.192,.21,.401,[0,0,a]);
      }
      block(3.53*s,-3.1,.52);
    }
  }
}
