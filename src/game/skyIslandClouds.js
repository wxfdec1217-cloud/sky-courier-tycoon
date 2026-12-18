import * as THREE from 'three';
import {sunDirection} from './skyIslandSun.js';

export function makeIslandClouds(scene){
  let seed=17531;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const textures=Array.from({length:4},()=>{
    const canvas=document.createElement('canvas'),width=256,height=144;
    canvas.width=width;
    canvas.height=height;
    const context=canvas.getContext('2d'),pixels=context.createImageData(width,height);
    const lobes=Array.from({length:29},(_,i)=>{
      const x=.16+random()*.68;
      const y=.31+random()*.32-.08*Math.sin(x*Math.PI);
      return {x,y,rx:i<4?.14:.045+random()*.13,ry:.09+random()*.19,depth:random()*.34};
    });
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const u=x/width,v=y/height;
      let alpha=0,weightSum=0,light=0;
      for(const lobe of lobes){
        const dx=(u-lobe.x)/lobe.rx,dy=(v-lobe.y)/lobe.ry;
        const radius=Math.hypot(dx,dy);
        if(radius>=1.05)continue;
        const opacity=1-THREE.MathUtils.smoothstep(radius,.78,1.05);
        alpha=Math.max(alpha,opacity);
        const normalZ=Math.sqrt(Math.max(0,1-radius*radius)),depth=lobe.depth+.62*normalZ;
        const weight=opacity*opacity*Math.exp(depth*7);
        weightSum+=weight;
        light+=weight*THREE.MathUtils.clamp(.45-.36*dx-.57*dy+.26*normalZ,0,1);
      }
      const i=(y*width+x)*4;
      const brightness=weightSum>0?light/weightSum:0;
      pixels.data[i]=219+36*brightness;
      pixels.data[i+1]=211+39*brightness;
      pixels.data[i+2]=225+20*brightness;
      pixels.data[i+3]=alpha*246;
    }
    context.putImageData(pixels,0,0);
    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;
    return texture;
  });
  const clouds=[];
  for(let i=0;i<54;i++){
    const a=i*2.39996,r=i<16?12+random()*13:27+random()*48;
    const y=i<16?-9.5-random()*4:-10+random()*18;
    const size=i<16?11+random()*12:15+random()*14;
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
      map:textures[i%textures.length],transparent:true,depthWrite:false,toneMapped:false,fog:false,
      opacity:i<16?.87:.72+random()*.18,
    }));
    const x=Math.cos(a)*r,z=Math.sin(a)*r;
    if(i>=16&&new THREE.Vector3(x,y-5,z).normalize().dot(sunDirection)>.935)continue;
    sprite.position.set(x,y,z);
    sprite.scale.set(size,size*.62,1);
    scene.add(sprite);
    clouds.push({sprite,x,y,z,phase:random()*6.28,opacity:sprite.material.opacity});
  }
  const daylight=new THREE.Color('#ffffff'), midnight=new THREE.Color('#38415f'), clearerNight=new THREE.Color('#555f7d');
  return (time,night,clear=false)=>{
    for(const {sprite,x,y,z,phase,opacity} of clouds){
      sprite.material.color.copy(night?(clear?clearerNight:midnight):daylight);
      sprite.material.opacity=night?opacity*(clear?.62:.8):opacity;
      sprite.position.x=x+Math.sin(time*(night?.19:.09)+phase)*1.45;
      sprite.position.y=clear?Math.min(y,-7.8):y;
      sprite.position.z=z+Math.cos(time*.065+phase)*.7;
    }
  };
}

export function makeNightHaze(scene){
  const size=64,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size*2-1,v=(y+.5)/size*2-1;
    const edge=Math.max(0,1-u*u-v*v);
    const grain=.65+.18*Math.sin(u*10+v*7)+.17*Math.sin(u*19-v*11);
    const i=(y*size+x)*4;
    data[i]=data[i+1]=data[i+2]=255;
    data[i+3]=Math.round(215*edge*edge*grain);
  }
  const texture=new THREE.DataTexture(data,size,size);
  texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
  const material=new THREE.SpriteMaterial({map:texture,color:'#8190b7',opacity:.25,transparent:true,depthWrite:false,fog:false});
  const haze=new THREE.Group();
  haze.userData.skipIslandAO=true;
  scene.add(haze);
  for(let i=0;i<13;i++){
    const wisp=new THREE.Sprite(material);
    wisp.scale.set(8+i%4*1.35,1.1+i%3*.32,1);
    haze.add(wisp);
  }
  return (time,night)=>{
    haze.visible=night;
    if(!night)return;
    haze.children.forEach((wisp,i)=>{
      const angle=i*2.4+time*.095, radius=4.2+i%5*1.3;
      wisp.position.set(Math.cos(angle)*radius,.38+i%4*.43+Math.sin(time*.46+i)*.32,1.2+Math.sin(angle)*radius*.72);
    });
  };
}
