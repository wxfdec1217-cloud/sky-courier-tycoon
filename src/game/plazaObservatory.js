import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {box,cylinder,material} from '../models.js';

const brass='#d4a25e',cream='#ead7b9',ink='#26375e';
const tau=2*Math.PI;

// Only static, opaque geometry goes through this path. Leave lights and moving props intact.
export function batchMasonry(group){
 const buckets=new Map();
 group.updateMatrixWorld(true);
 const inverse=group.matrixWorld.clone().invert();
 group.traverse(child=>{
  if(!child.isMesh||child.material.transparent||!child.geometry.index)return;
  const mat=child.material;
  if(!buckets.has(mat))buckets.set(mat,[]);
  buckets.get(mat).push(child);
 });
 for(const [mat,parts] of buckets){
  if(parts.length<2)continue;
  const geometries=parts.map(part=>{
   const local=inverse.clone().multiply(part.matrixWorld);
   return part.geometry.applyMatrix4(local);
  });
  const mesh=new THREE.Mesh(mergeGeometries(geometries),mat);
  mesh.receiveShadow=true;
  group.add(mesh);
  for(const part of parts){
   part.removeFromParent();
   part.geometry.dispose();
  }
 }
}

function ornament(parent,geometry,surface,x,y,z){
 const mesh=new THREE.Mesh(geometry,surface);
 mesh.position.set(x,y,z);
 parent.add(mesh);
 return mesh;
}
function star(parent,x,y,z,r,surface,points=8){
 const outline=new THREE.Shape();
 for(let i=0;i<points*2;i++){
  const a=i*Math.PI/points;
  const length=i%2?r*.31:r;
  const px=Math.cos(a)*length,py=Math.sin(a)*length;
  if(!i)outline.moveTo(px,py);
  else outline.lineTo(px,py);
 }
 outline.closePath();
 const mesh=ornament(parent,new THREE.ShapeGeometry(outline),surface,x,y,z);
 mesh.rotation.y=Math.PI;
 return mesh;
}
function lanternTexture(){
 const n=64,data=new Uint8Array(n*n*4);
 for(let i=0;i<n*n;i++){
  const u=(i%n+.5)/n-.5,v=(Math.floor(i/n)+.5)/n-.5;
  const r=Math.hypot(u,v)*2;
  data.set([255,255,255,Math.max(0,1-r)**3*255],i*4);
 }
 const map=new THREE.DataTexture(data,n,n);
 map.magFilter=THREE.LinearFilter;
 map.needsUpdate=true;
 return map;
}
function makePlaque(parent,amber){
 const stand=new THREE.Group();
 parent.add(stand);
 for(const [top,base,height,y,color] of [[.48,.58,.10,.05,cream],[.42,.5,.12,.16,brass],[.24,.39,.58,.49,ink],[.5,.32,.21,.87,brass]]){
  cylinder(stand,top,base,height,[0,y,0],color);
 }
 const dial=new THREE.Group();
 dial.position.set(0,1.23,-.07);
 dial.rotation.x=Math.PI*.24;
 stand.add(dial);
 box(dial,[2.16,.95,.156],[0,0,0],brass);
 box(dial,[2.1,.88,.16],[0,0,-.01],ink);
 for(let i=-1;i<=1;i++){
  const x=-i*.627;
  ornament(dial,new THREE.TorusGeometry(.266,.015,6,48),material(brass),x,0,-.098);
  if(i===0){
   star(dial,x,0,-.10,.236,amber,12);
   const sun=ornament(dial,new THREE.CircleGeometry(.135,40),amber,x,0,-.11);
   sun.rotation.y=Math.PI;
  }else if(i===1){
   star(dial,x,0,-.10,.222,amber,5);
  }else{
   const crescent=new THREE.Shape();
   crescent.absarc(0,0,.188,Math.PI*.3,Math.PI*1.7);
   crescent.absarc(.109,0,.152,-Math.PI*.5,Math.PI*.5,true);
   const moon=ornament(dial,new THREE.ShapeGeometry(crescent),material('#968169'),x,0,-.101);
   moon.rotation.y=Math.PI;
   for(let j=-1;j<=1;j++){
    const scratch=box(dial,[.38-Math.abs(j)*.12,.018,.01],[x+.02,j*.055,-.103],ink);
    scratch.rotation.z=-.38;
   }
  }
 }
 for(const side of [-1,1])for(const top of [-1,1]){
  box(dial,[.075,.075,.02],[side*.93,top*.30,-.102],brass).rotation.z=.785;
 }
 return stand;
}

function archBand(parent,w,h,thickness,depth,surface,x,y,z){
 const shape=new THREE.Shape();
 shape.moveTo(-w,0);
 shape.absellipse(0,0,w,h,Math.PI,0,true);
 shape.lineTo(w-thickness,0);
 shape.absellipse(0,0,w-thickness,h-thickness,0,Math.PI,false);
 shape.closePath();
 return ornament(parent,new THREE.ExtrudeGeometry(shape,{depth,curveSegments:16,bevelEnabled:false}),surface,x,y,z);
}

function cityGate(parent,span,amber){
 const threshold=span*.5-.49;
 box(parent,[threshold*2,3.96,.24],[0,2.12,.13],'#3d2330');
 for(const side of [-1,1]){
  for(let i=0;i<6;i++){
   const width=threshold/6;
   box(parent,[width-.016,3.89,.06],[side*(i+.5)*width,2.09,-.013],i%2?'#704238':'#774636');
  }
  for(const x of [.078,threshold-.13])box(parent,[.105,3.95,.09],[side*x,2.1,-.077],brass);
  for(const y of [.38,1.02,3.11,3.68]){
   box(parent,[threshold-.15,.13,.107],[side*threshold*.5,y,-.082],ink);
   for(let i=0;i<6;i++)ornament(parent,new THREE.SphereGeometry(.043,7,5),material(brass),side*(.24+i*.31),y,-.144);
  }
  for(const y of [1.04,3.10]){
   const brace=box(parent,[.97,.063,.063],[side*(threshold-.43),y+(y>2?-.34:.34),-.111],brass);
   brace.rotation.z=(y>2?1:-1)*side*.78;
  }
  const knocker=ornament(parent,new THREE.TorusGeometry(.107,.025,8,24),material(brass),side*.32,1.43,-.195);
  knocker.rotation.x=-.15;
  ornament(parent,new THREE.OctahedronGeometry(.083),material(brass),side*.32,1.54,-.175);
 }
 box(parent,[.032,3.92,.025],[0,2.09,-.096],amber);
 for(const radius of [.66,.82]){
  ornament(parent,new THREE.TorusGeometry(radius,.029,7,60),material(brass),0,2.38,-.164);
 }
 star(parent,0,2.38,-.178,.68,material(brass));
 star(parent,0,2.38,-.186,.39,amber,4);
 for(let i=0;i<16;i++){
  const angle=i*tau/16;
  const rivet=ornament(parent,new THREE.OctahedronGeometry(.055),amber,.741*Math.cos(angle),2.38+.741*Math.sin(angle),-.164);
  rivet.rotation.z=angle;
 }
 const fan=ornament(parent,new THREE.CircleGeometry(1.8,48,0,Math.PI),material(ink),0,3.59,-.003);
 fan.rotation.y=Math.PI;
 for(let i=-3;i<=3;i++){
  const a=i*.34;
  const ray=box(parent,[.049,1.72,.045],[.93*Math.sin(a),3.59+.93*Math.cos(a),-.078],brass);
  ray.rotation.z=-a;
 }
 for(const side of [-1,1]){
  const x=side*(span*.5-.24);
  box(parent,[.74,4.04,.84],[x,2.02,0],ink);
  box(parent,[.4,4.2,.1],[x,2.11,-.44],brass);
  for(const y of [.21,.64,3.6,4.04]){
   box(parent,[.97,.16,1],[x,y,0],cream);
   box(parent,[1.06,.066,1.05],[x,y+.12,0],brass);
  }
  cylinder(parent,.045,.43,1.61,[x,4.96,0],ink);
  ornament(parent,new THREE.OctahedronGeometry(.2),amber,x,5.89,0);
 }
 archBand(parent,span*.48,2.97,.64,.92,material(ink),0,3.02,-.46);
 archBand(parent,span*.48,2.97,.105,.05,material(brass),0,3.02,-.49);
 archBand(parent,span*.48-.53,2.43,.071,.05,amber,0,3.02,-.49);
 archBand(parent,span*.48-.68,2.27,.06,.14,material(brass),0,3.02,-.22);
 for(let i=0;i<13;i++){
  const a=(i+.5)*Math.PI/13;
  const jewel=ornament(parent,new THREE.OctahedronGeometry(.115),amber,Math.cos(a)*(span*.48-.32),3.02+Math.sin(a)*2.65,-.475);
  jewel.scale.y=1.45;
  jewel.rotation.z=a-Math.PI/2;
 }
 box(parent,[3.48,.89,.22],[0,3.98,-.54],brass);
 box(parent,[3.39,.79,.24],[0,3.98,-.55],ink);
 for(const side of [-1,1])star(parent,side*1.27,3.98,-.686,.15,amber,4);
 const sign=document.createElement('canvas');
 sign.width=512;sign.height=128;
 const ctx=sign.getContext('2d');
 ctx.fillStyle='#ffe2ab';ctx.font='bold 100px "STSong", "SimSun", serif';
 ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText('雾 钟 街',256,66);
 const map=new THREE.CanvasTexture(sign);
 map.colorSpace=THREE.SRGBColorSpace;
 const label=ornament(parent,new THREE.PlaneGeometry(2.52,.63),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false}),0,3.98,-.69);
 label.rotation.y=Math.PI;
 label.userData.skipIslandAO=true;
 const crest=ornament(parent,new THREE.TorusGeometry(.43,.046,6,44),material(brass),0,5.98,-.52);
 star(crest,0,0,-.03,.33,amber);
 box(parent,[span-.67,.18,2.84],[0,.045,.29],ink);
 for(const side of [-1,1]){
  for(let i=0;i<3;i++)box(parent,[.049,.015,2.79],[side*(1.35+i*.105),.14,.29],brass);
 }
}

function arcade(parent,span,amber){
 const w=span*.49;
 archBand(parent,w,1.31,.21,.54,material(cream),0,2.09,-.28);
 archBand(parent,w,1.31,.039,.055,material(brass),0,2.09,-.32);
 archBand(parent,w-.22,1.09,.061,.25,material(brass),0,2.09,-.13);
 const mid=box(parent,[.26,.48,.82],[0,3.23,0],brass);
 mid.rotation.z=.08;
 const path=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-w,3.24,-.65),new THREE.Vector3(0,1.77,-.65),new THREE.Vector3(w,3.24,-.65));
 ornament(parent,new THREE.TubeGeometry(path,20,.018,5),material(brass),0,0,0);
 for(let i=1;i<14;i++){
  const p=path.getPoint(i/14);
  const bulb=ornament(parent,new THREE.SphereGeometry(i===7?.123:.065,8,6),amber,p.x,p.y-.06,p.z);
  bulb.scale.y=1.41;
 }
}

export function addPlazaObservatory(site,masonry,colonnade,lights,upper){
 const width=site.scale.x,height=site.scale.y;
 const level=upper+.038;
 // Counteract the plaza's non-uniform scale. Details below are built at human scale in metres.
 const stage=new THREE.Group();
 stage.position.y=level;stage.scale.set(1/width,1/height,1/width);
 masonry.add(stage);
 const amber=new THREE.MeshBasicMaterial({color:new THREE.Color(3.1,1.49,.43)});
 const plaque=makePlaque(stage,amber);
 plaque.position.z=2.35*width;
 const clue=site.localToWorld(new THREE.Vector3(0,level,2.14));
 let exit;
 for(let i=1;i<colonnade.length;i++){
  const left=colonnade[i-1],right=colonnade[i];
  const section=new THREE.Group();
  section.position.set((right.x+left.x)*width*.5,0,(right.z+left.z)*width*.5);
  section.rotation.y=-Math.atan2(right.z-left.z,right.x-left.x);
  stage.add(section);
  const span=left.distanceTo(right)*width;
  if(i===4){
   cityGate(section,span,amber);
   exit=section.localToWorld(new THREE.Vector3(0,0,-1.73));
  }else arcade(section,span,amber);
 }
 const radiance=new THREE.Group();
 radiance.scale.copy(stage.scale);site.add(radiance);
 const lampMap=lanternTexture();
 const halo=new THREE.SpriteMaterial({map:lampMap,color:'#ffad57',blending:THREE.AdditiveBlending,transparent:true,depthWrite:false});
 const pool=new THREE.MeshBasicMaterial({map:lampMap,color:'#ffb560',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.45});
 for(const {x,y,z} of lights){
  const light=new THREE.Sprite(halo);
  light.position.set(x*width,(y+.72)*height,z*width);
  light.scale.set(3.96,3.96,1);
  radiance.add(light);
  const glow=ornament(radiance,new THREE.PlaneGeometry(7.4,7.4),pool,x*width,(y+.056)*height,z*width);
  glow.rotation.x=-Math.PI/2;
  glow.userData.skipIslandAO=true;
 }
 const lantern=new THREE.PointLight('#ffb463',43,12);
 lantern.position.copy(exit).sub(site.position);lantern.position.y+=3.12;radiance.add(lantern);
 const reflection=new THREE.PointLight('#9ddffc',88,16);
 reflection.position.set(0,upper*height+3.13,2.98*width);
 radiance.add(reflection);
 const water=new THREE.MeshBasicMaterial({color:'#8fcce1',transparent:true,opacity:.54,depthWrite:false});
 for(let i=0;i<8;i++){
  const a=i*tau/8,dx=Math.cos(a),dz=Math.sin(a);
  const path=new THREE.QuadraticBezierCurve3(
   new THREE.Vector3(dx*.95,1.37,dz*.95),
   new THREE.Vector3(dx*1.74,1.87,dz*1.74),
   new THREE.Vector3(dx*1.78,.32,dz*1.78)
  );
  const stream=ornament(site,new THREE.TubeGeometry(path,18,.034,7),water,0,upper,5.15);
  stream.userData.skipIslandAO=true;
  const nozzle=ornament(stage,new THREE.SphereGeometry(.254,10,8),material(brass),dx*.97*width,1.33*height,(5.15+dz*.97)*width);
  nozzle.scale.y=1.59;
 }
 const dust=[];
 for(let i=0;i<134;i++){
  const angle=i*2.39996,r=(3.1+Math.sin(i*15)*.48)*width;
  dust.push(Math.cos(angle)*r,upper*height+.33+((i*443)%37)*.076,Math.sin(angle)*r+5.15*width);
 }
 const cloud=new THREE.BufferGeometry();
 cloud.setAttribute('position',new THREE.Float32BufferAttribute(dust,3));
 const motes=new THREE.Points(cloud,new THREE.PointsMaterial({map:lampMap,color:'#ffce81',size:.32,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 radiance.add(motes);
 return {clue,exit,
  update(time){
   motes.position.y=.16*Math.sin(time*.82);
   motes.position.x=.38*Math.sin(time*.61);
   water.opacity=.47+.09*Math.sin(time*3.7);
   halo.opacity=.73+.05*Math.sin(time*3.2);
  },
  setNight(night){radiance.visible=night;},
 };
}
