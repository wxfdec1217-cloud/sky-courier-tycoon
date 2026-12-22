import * as THREE from 'three';
import {islandFoliage} from './islandFoliage.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {makeSkyIslandMeadow} from './skyIslandMeadow.js';
import {makeIslandPetals} from './skyIslandPetals.js';
import {box,cylinder,material,sphere} from '../models.js';
import {plazaActor} from './bellTravellers.js';
import {faceActor} from './actorFacing.js';
import {addPlazaObservatory, batchMasonry} from './plazaObservatory.js';

const TAU=Math.PI*2;
const stone='#bba796', trim='#eedcc8', gold='#dbac5b', blue='#253960';
const upper=1.85, landingZ=-5.65, stairStart=-3.55, stairEnd=-.65, steps=10;
const stepDepth=(stairEnd-stairStart)/steps;
const plazaWidthScale=3.3,plazaHeightScale=1.30;
const seatingScale=2;
const seatingWidth=5.85*seatingScale,seatingHeight=1.08*seatingScale;
const schoolBenches=['yizi','tripo_node_e380e97c-ecc9-431c-b833-1c3fe84ee71b.004','tripo_node_e380e97c-ecc9-431c-b833-1c3fe84ee71b.005'];
const inEllipse=(x,z,cx,cz,rx,rz)=>((x-cx)/rx)**2+((z-cz)/rz)**2<=1;
const onLanding=(x,z)=>inEllipse(x,z,0,landingZ,4.1,2.35);
const onPlaza=(x,z)=>inEllipse(x,z,.55,4.55,10.2,5.24)||(Math.abs(x)<2.66&&z>=stairEnd&&z<.85);
const onStairs=(x,z)=>Math.abs(x)<2.65&&z>=stairStart-.08&&z<=stairEnd;
const stairHeight=z=>upper*Math.min(steps,Math.max(0,1+Math.floor((z-stairStart)/stepDepth)))/steps;
const guestChatter=[
 ['你又给谁倒了一杯？','奇怪，我怎么总记得这儿坐着个人。'],
 ['钟声一响，孩子们就得回家。','可学校的灯还亮着呢。'],
 ['这曲子原先还有一段。','我也记得。谁教我们唱的来着？'],
 ['石盘上的月亮都快磨平了。','嘘，小声些。镇长在听呢。'],
];

function stoneDeck(parent,rx,rz,x,y,z){
 const base=cylinder(parent,1,1,.45,[x,y-.225,z],stone);
 base.geometry.dispose();base.geometry=new THREE.CylinderGeometry(1,1,.45,96);
 base.scale.set(rx,1,rz);
 const cap=cylinder(parent,1,1,.09,[x,y-.025,z],trim);
 cap.geometry.dispose();cap.geometry=new THREE.CylinderGeometry(1,1,.09,96);
 cap.scale.set(rx,1,rz);
}
function ring(parent,x,y,z,r,thickness,color){
 const loop=new THREE.Mesh(new THREE.RingGeometry(r-thickness/2,r+thickness/2,96),
  new THREE.MeshStandardMaterial({color,metalness:.28,roughness:.48,side:THREE.DoubleSide}));
 loop.rotation.x=-Math.PI/2;
 loop.position.set(x,y,z);parent.add(loop);
 return loop;
}
function compass(parent,x,y,z,r){
 ring(parent,x,y,z,r,.14,blue);
 ring(parent,x,y+.002,z,r+.11,.035,gold);
 ring(parent,x,y+.002,z,r-.11,.035,gold);
 for(let i=0;i<8;i++){
  const a=i*TAU/8,length=r*(i%2?.58:.86);
  const shape=new THREE.Shape().moveTo(0,length).lineTo(-.14,.36).lineTo(0,.12).lineTo(.14,.36).closePath();
  const point=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshStandardMaterial({color:i%2?stone:gold,side:THREE.DoubleSide}));
  point.rotation.set(-Math.PI/2,0,-a,'YXZ');
  point.position.set(x,y+.003,z);parent.add(point);
 }
 cylinder(parent,.192,.20,.018,[x,y+.016,z],blue);
 cylinder(parent,.142,.16,.018,[x,y+.028,z],gold);
}
function rail(parent,points){
 const railParts=new THREE.Group();
 for(let i=0;i<points.length;i++){
  const [x,y,z]=points[i];
  cylinder(railParts,.11,.15,.72,[x,y+.36,z],stone);
  box(railParts,[.245,.14,.245],[x,y+.12,z],trim);
  box(railParts,[.27,.075,.27],[x,y+.67,z],stone);
  box(railParts,[.295,.065,.295],[x,y+.74,z],trim);
  if(!i)continue;
  const a=new THREE.Vector3(...points[i-1]),b=new THREE.Vector3(x,y,z),d=b.clone().sub(a);
  if(d.length()>2.4)continue;
  const mid=a.clone().lerp(b,.5);
  for(const [h,w,tint] of [[.15,.135,stone],[.63,.145,stone],[.70,.18,trim]]){
   const beam=box(railParts,[w,.076,d.length()],[mid.x,mid.y+h,mid.z],tint);
   beam.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),d.clone().normalize());
  }
  const count=Math.ceil(d.length()/.19);
  for(let j=1;j<count;j++){
   const p=a.clone().lerp(b,j/count);
   cylinder(railParts,.038,.052,.43,[p.x,p.y+.405,p.z],trim);
   cylinder(railParts,.047,.042,.074,[p.x,p.y+.29,p.z],stone);
  }
 }
 const groups=new Map();
 for(const part of railParts.children){
  part.updateMatrix();
  const geometry=part.geometry.applyMatrix4(part.matrix);
  if(!groups.has(part.material))groups.set(part.material,[]);
  groups.get(part.material).push(geometry);
 }
 for(const [material,geometries] of groups){
  const mesh=new THREE.Mesh(mergeGeometries(geometries),material);
  mesh.castShadow=mesh.receiveShadow=true;
  parent.add(mesh);
  geometries.forEach(geometry=>geometry.dispose());
 }
}
function lantern(parent,x,y,z,lights,power=0){
 cylinder(parent,.07,.12,.52,[x,y+.27,z],stone);
 box(parent,[.27,.055,.27],[x,y+.54,z],gold);
 const glass=box(parent,[.19,.30,.19],[x,y+.72,z],'#ffdba0');
 glass.material=glass.material.clone();
 glass.material.emissive.set('#ffbd65');
 const cap=cylinder(parent,.05,.15,.145,[x,y+.945,z],gold);cap.rotation.y=Math.PI/4;
 box(parent,[.23,.045,.23],[x,y+.876,z],'#96704c');
 for(const dx of [-.091,.091])for(const dz of [-.091,.091]){
  box(parent,[.016,.32,.016],[x+dx,y+.71,z+dz],'#73563e');
 }
 sphere(parent,[.039,.056,.039],[x,y+1.044,z],gold);
 const glow=power>0?new THREE.PointLight('#ffbd78',power,12,2):null;
 if(glow){glow.position.set(x,y+.88,z);parent.add(glow);}
 lights.push({glass,glow,x,y,z});
}
function cliff(parent){
 const vertices=[],indices=[],colors=[],count=52;
 const rows=[[1,.07],[.97,-.5],[.91,-2.0],[.66,-4.4],[.26,-6.6],[.04,-7.05]];
 rows.forEach(([r,y],row)=>{
  for(let i=0;i<count;i++){
   const a=i*TAU/count,offset=1+.065*Math.sin(a*5+.6)+.06*Math.sin(a*9+row);
   const x=.45+Math.cos(a)*12.1*r*offset,z=2.75+Math.sin(a)*10.1*r*offset;
   const top=Math.min(-.26,Math.max(-.64,(z+3.3)*.44));
   vertices.push(x,y+top+Math.sin(i*2.45+row)*(.12+row*.055),z);
   const color=new THREE.Color(['#797d52','#93826e','#746675','#63566d','#4d445d','#484357'][row]);
   color.multiplyScalar(.83+((i*23+row*19)%17)*.024);
   colors.push(...color.toArray());
   if(row){
    const cur=row*count+i,next=row*count+(i+1)%count;
    indices.push(cur,next,cur-count, next,next-count,cur-count);
   }
  }
 });
 for(let i=1;i<count-1;i++)indices.push(0,i+1,i);
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide}));
 mesh.receiveShadow=true;parent.add(mesh);
 return mesh;
}
function founder(parent,x,y,z){
 const statue=new THREE.Group();statue.position.set(x,y,z);parent.add(statue);
 statue.scale.y=1.78;
 cylinder(statue,1.18,1.29,.28,[0,.14,0],trim);
 cylinder(statue,.94,1.04,.43,[0,.48,0],stone);
 cylinder(statue,1.04,1.04,.08,[0,.72,0],gold);
 const ivory=new THREE.MeshStandardMaterial({color:'#f6e2c8',roughness:.73});
 const profile=[[.64,.76],[.72,.84],[.54,1.24],[.39,1.76],[.33,2.14],[.31,2.65],[.46,3.01],[.38,3.19],[.24,3.31]];
 const robe=new THREE.LatheGeometry(profile.map(([a,b])=>new THREE.Vector2(a,b)),64);
 const positions=robe.attributes.position;
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),z=positions.getZ(i),angle=Math.atan2(x,z);
  const wave=1+Math.sin(angle*11+positions.getY(i)*2.2)*.13;
  positions.setXYZ(i,x*wave,positions.getY(i),z*wave);
 }
 robe.computeVertexNormals();
 const dress=new THREE.Mesh(robe,ivory);statue.add(dress);
 cylinder(statue,.364,.372,.098,[0,2.49,0],gold);
 for(const [h,r] of [[.85,.733],[.90,.731],[2.92,.476]]){
  const band=new THREE.Mesh(new THREE.TorusGeometry(r,.018,6,64),material(gold));
  band.position.y=h;band.rotation.x=Math.PI/2;statue.add(band);
 }
 sphere(statue,[.18,.23,.17],[0,3.31,0],'#efdbc3');
 sphere(statue,[.26,.34,.25],[0,3.62,-.041],'#f5dfc4');
 sphere(statue,[.255,.32,.15],[0,3.65,.14],'#dec29d');
 for(const side of [-1,1]){
  const curl=sphere(statue,[.10,.33,.13],[side*.20,3.49,.074],'#e7cca9');curl.rotation.z=-side*.22;
 }
 sphere(statue,[.052,.076,.065],[0,3.61,-.278],'#f0d7b4');
 for(const side of [-1,1]){
  const eyelid=sphere(statue,[.058,.012,.016],[.107*side,3.636,-.27],'#947462');
  eyelid.rotation.z=side*.15;eyelid.rotation.y=-side*.35;
  for(let i=0;i<6;i++){
   const curl=sphere(statue,[.073,.133,.072],[side*(.21+.031*Math.sin(i*2.5)),3.75-i*.124,-.123+i*.024],'#e0bb88');
   curl.rotation.z=side*Math.cos(i*2.5)*.41;
  }
  const clasp=sphere(statue,[.081,.096,.048],[side*.29,3.11,-.35],gold);
  clasp.rotation.y=-side*.43;
  for(let i=0;i<12;i++){
   const t=i/11;
   sphere(statue,[.023,.023,.023],[side*.29*t,2.97+.135*t*t,-.464+.10*t*t],gold);
  }
 }
 sphere(statue,[.044,.011,.012],[0,3.509,-.275],'#ba896f');
 cylinder(statue,.252,.274,.053,[0,3.787,-.027],gold);
 for(let i=0;i<11;i++){
  const a=i*TAU/11;
  cylinder(statue,.002,.055,.15,[Math.sin(a)*.232,3.86,-Math.cos(a)*.232],gold);
 }
 sphere(statue,[.082,.115,.049],[0,2.92,-.474],gold);
 sphere(statue,[.061,.094,.031],[0,2.92,-.517],'#44779a');
 const halo=new THREE.Mesh(new THREE.TorusGeometry(.59,.025,7,64),new THREE.MeshStandardMaterial({color:gold,emissive:'#cf7b26',emissiveIntensity:.64}));
 halo.position.set(0,3.68,.31);statue.add(halo);
 for(let i=0;i<32;i++){
  const a=i*TAU/32;
  const ray=box(statue,[.014,i%2?.08:.16,.025],[.68*Math.sin(a),3.68+.68*Math.cos(a),.31],gold);
  ray.rotation.z=-a;
 }
 function limb(a,b,r){
  const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),d=end.clone().sub(start),m=start.clone().lerp(end,.5);
  const arm=new THREE.Mesh(new THREE.CapsuleGeometry(r,Math.max(.01,d.length()-2*r),6,10),ivory);
  arm.position.copy(m);arm.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());statue.add(arm);
 }
 function sleeve(a,b){
  const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
  const dir=end.clone().sub(start);
  const fabric=new THREE.Group();
  fabric.position.copy(start);
  fabric.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());
  statue.add(fabric);
  const length=dir.length();
  cylinder(fabric,.243,.15,length,[0,length*.5,0],'#e6d2b3');
  cylinder(fabric,.249,.242,.038,[0,length-.02,0],gold);
  cylinder(fabric,.233,.23,.012,[0,length-.073,0],gold);
  cylinder(fabric,.225,.225,.01,[0,length+.003,0],'#b19983');
 }
 limb([-.35,3.06,-.02],[-.64,3.40,-.08],.177);
 sleeve([-.29,3.03,-.02],[-.64,3.40,-.08]);
 sleeve([.29,3.07,0],[.74,2.89,-.026]);
 limb([-.61,3.28,-.06],[-.815,4.05,-.243],.112);
 limb([.62,2.864,.012],[1.14,3.05,-.241],.11);
 sphere(statue,[.09,.12,.07],[-.79,3.95,-.21],'#f1dcbf');
 sphere(statue,[.12,.066,.08],[1.06,3.01,-.20],'#f1dcbf');
 const emblem=new THREE.Group();emblem.position.set(-.79,4.40,-.235);statue.add(emblem);
 const hoop=new THREE.Mesh(new THREE.TorusGeometry(.35,.021,8,48),new THREE.MeshStandardMaterial({color:gold,metalness:.6,roughness:.4}));emblem.add(hoop);
 for(let i=0;i<4;i++){const spoke=box(emblem,[.034,i%2?.56:.89,.033],[0,0,0],gold);spoke.rotation.z=i*Math.PI/4;}
 sphere(emblem,[.065,.065,.045],[0,0,0],'#ffe2a1');
 statue.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
}
function lounge(parent,x,y,z,rotation,source,sitSpots){
 const group=new THREE.Group();group.position.set(x,y,z);group.rotation.y=rotation;parent.add(group);
 const furniture=new THREE.Group();group.add(furniture);
 furniture.scale.set(.60*seatingScale,1.40*seatingScale,.60*seatingScale);
 const cushionAnchors=[];
 const frame=new RoundedBoxGeometry(1.43,.22,.55,2,.06);
 const soft=new RoundedBoxGeometry(.48,.14,.46,2,.055);
 const wood=new THREE.MeshStandardMaterial({color:'#a66d40',roughness:.78});
 const violet=new THREE.MeshStandardMaterial({color:'#ab91c8',roughness:.86});
 for(let i=-1;i<=1;i++){
  const seat=new THREE.Group();seat.position.set(i*.92,0,.63-Math.abs(i)*.32);seat.rotation.y=i*.67;furniture.add(seat);
  const anchor=new THREE.Object3D();anchor.position.set(0,.50,0);seat.add(anchor);cushionAnchors.push(anchor);
  const bottom=new THREE.Mesh(frame,wood);bottom.position.y=.28;seat.add(bottom);
  for(let n=-1;n<=1;n++){
   const pad=new THREE.Mesh(soft,violet);pad.position.set(n*.435,.43,0);seat.add(pad);
   const back=pad.clone();back.rotation.x=-1.31;back.position.set(n*.435,.66,.21);seat.add(back);
  }
 }
 cylinder(furniture,.42,.35,.11,[0,.33,-.43],'#ac7646');
 cylinder(furniture,.12,.22,.29,[0,.16,-.43],'#875a3c');
 const towardTable=new THREE.Vector3();
 const center=group.getWorldPosition(new THREE.Vector3());
 const spots=cushionAnchors.map(anchor=>{
  const position=anchor.getWorldPosition(new THREE.Vector3());
  return {position,yaw:Math.atan2(center.x-position.x,center.z-position.z)};
 });
 sitSpots.push(...spots);
 source.then(model=>{
  if(!model)return;
  const actual=model.clone(true);furniture.visible=false;group.add(actual);
  actual.updateWorldMatrix(true,true);
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0));
  schoolBenches.forEach((name,i)=>{
   const bench=actual.getObjectByName(name);
   if(!bench)return;
   const bounds=new THREE.Box3().setFromObject(bench);
   const position=bounds.getCenter(spots[i].position);
   towardTable.set(center.x-position.x,0,center.z-position.z).normalize();
   position.addScaledVector(towardTable,.16);
   ray.ray.origin.set(position.x,bounds.max.y+.16,position.z);
   const hit=ray.intersectObject(bench,true)[0];
   const cushion=bounds.min.y+(bounds.max.y-bounds.min.y)*.54;
   position.y=hit&&Math.abs(hit.point.y-cushion)<.20?hit.point.y:cushion;
   spots[i].yaw=Math.atan2(towardTable.x,towardTable.z);
  });
 });
}
function makePlazaGarden(site,bedrock,pots){
 const garden=new THREE.Group();
 garden.name='中心岛屿草坡与花木';
 garden.scale.set(1/plazaWidthScale,1/plazaHeightScale,1/plazaWidthScale);
 site.add(garden);
 site.updateWorldMatrix(true,true);
 const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(0,-1,0),0,12);
 function height(x,z){
  ray.ray.origin.set(site.position.x+x,site.position.y+6,site.position.z+z);
  const hit=ray.intersectObject(bedrock,false)[0];
  return hit?hit.point.y-site.position.y:-1.5;
 }
 function coverage(x,z){
  const localX=x/plazaWidthScale,localZ=z/plazaWidthScale;
  const edge=((localX-.45)/11.55)**2+((localZ-2.75)/9.65)**2;
  if(edge>.995||onPlaza(localX,localZ)||onLanding(localX,localZ)||
    (Math.abs(localX)<2.82&&localZ>stairStart-.15&&localZ<stairEnd))return 0;
  return 1-THREE.MathUtils.smoothstep(edge,.88,1);
 }
 const meadow=makeSkyIslandMeadow(garden,{
  height,coverage,soilCut:()=>false,bounds:[-38,41,-23,41],spacing:.23,flowerChance:.058,
  canPlantFlowers:(x,z)=>Math.sin(x*.55)+Math.cos(z*.71)>.03,
 });
 meadow.ready.catch(error=>console.warn('中心岛草地载入失败',error));
 const loader=new GLTFLoader();
 async function plantAsset(name,placements){
  const url=globalThis.skyIslandAssets?.[name]??import.meta.env.BASE_URL+'models/'+name;
  const {scene:model}=await loader.loadAsync(url);
  const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
  const center=bounds.getCenter(new THREE.Vector3());
  model.position.set(-center.x,-bounds.min.y,-center.z);
  model.traverse(node=>{
   if(!node.isMesh)return;
   node.castShadow=node.receiveShadow=true;
   const materials=Array.isArray(node.material)?node.material:[node.material];
   node.userData.skipIslandAO=materials.every(m=>m.alphaTest>0||m.transparent);
   for(const m of materials){
    islandFoliage(m);
   }
  });
  for(const [index,[localX,localZ,h,y]] of placements.entries()){
   const plant=new THREE.Group(),x=localX*plazaWidthScale,z=localZ*plazaWidthScale;
   plant.add(model.clone(true));
   plant.position.set(x,y??height(x,z),z);
   plant.rotation.y=index*2.39996;
   plant.scale.setScalar(h/size.y);
   garden.add(plant);
  }
 }
 Promise.all([
  plantAsset('stylized/Tree_Medium_Green.glb',[
   [-4.8,-4.1,5.2],[-9.6,-1.2,5.5],[-11.1,2.4,6.3],[-8.4,8.6,5.4],[-5.45,10.6,6.4],[-.2,11.4,5.4],
   [5.05,-3.8,5.5],[9,-1.1,6.4],[11.5,3.8,6.4],[9.8,8,5.8],[6.7,10.6,6.7],[2.7,11.5,5.1],
  ]),
  plantAsset('stylized/SM_Rose_Bush_Large_01.glb',[
   [-4.5,-6.3,.98],[-4.7,-5.55,1.18],[-3.65,-3.83,.85],[4.6,-6.35,1.09],[4.8,-5.63,.86],[3.72,-3.82,1.18],
   ...pots.map(([x,z,y])=>[x,z,.68,y*plazaHeightScale+.47]),
  ]),
  plantAsset('stylized/SM_Bush_01.glb',[
   [-5.1,-6.1,.7],[-9.1,-.85,1.12],[-10.7,3.05,1.4],[5.2,-6.1,.85],[9.6,-.75,1.36],[11.15,4.45,1.25],
   [-6.6,10.05,1.1],[7.4,10.18,1.1],
  ]),
 ]).catch(error=>console.warn('中心岛花木载入失败',error));
 const groundAt=(x,z)=>onPlaza(x/plazaWidthScale,z/plazaWidthScale)?upper*plazaHeightScale:Math.max(0,height(x,z));
 const petals=makeIslandPetals(garden,groundAt,1,.27,{
  center:position=>({x:position.x-site.position.x,z:position.z-site.position.z}),count:30,
 });
 const local=new THREE.Vector3();
 return {update(time,player){
  const position=player&&local.copy(player).sub(site.position);
  meadow.update(time,position||local.set(0,0,-100));
  petals(time,player);
 }};
}
function plazaFlowerpots(){
 return [
  [-3.12,-5.95,0],[3.12,-5.95,0],
  [-3.0,.02,upper],[3.18,.02,upper],
  [-8.94,2.65,upper],[9.92,2.65,upper],
  [-7.9,7.5,upper],[8.95,7.5,upper],
  [-.51,9.01,upper],[2.72,9.36,upper],
 ];
}
function addFlowerpot(site,x,z,y,index){
 const pot=new THREE.Group();pot.position.set(x,y+.035,z);
 pot.scale.set(1/plazaWidthScale,1/plazaHeightScale,1/plazaWidthScale);site.add(pot);
 cylinder(pot,.36,.24,.43,[0,.23,0],'#b46d52');
 cylinder(pot,.39,.36,.092,[0,.435,0],'#d08a63');
 cylinder(pot,.319,.319,.028,[0,.474,0],'#644a41');
 cylinder(pot,.285,.30,.055,[0,.045,0],gold);
 const flowers=['#f9bac6','#fff3d9','#d4a8e4'];
 for(let i=0;i<7;i++){
  const angle=i*2.39996+index*.87,r=.19+(i%3)*.065;
  const fx=Math.cos(angle)*r,fz=Math.sin(angle)*r,fy=1.03+(i%4)*.12;
  cylinder(pot,.015,.019,fy-.49,[fx,(fy+.49)/2,fz],'#547546');
  const leaf=bloom(pot,[.11,.034,.072],[fx+.051,fy-.16,fz],'#759851');leaf.rotation.z=.55;
  const head=new THREE.Group();head.position.set(fx,fy,fz);
  head.rotation.set(.48*Math.sin(angle),angle,.36*Math.cos(angle));pot.add(head);
  for(let j=0;j<5;j++){
   const a=j*TAU/5+angle;
   const petal=bloom(head,[.093,.043,.133],[Math.sin(a)*.093,0,Math.cos(a)*.093],flowers[(i+index)%flowers.length]);
   petal.rotation.y=a;
  }
  bloom(head,[.042,.033,.042],[0,.026,0],'#efbc59');
 }
}
function bloom(parent,scale,position,color){
 const part=new THREE.Mesh(new THREE.SphereGeometry(1,8,5),material(color));
 part.scale.set(...scale);part.position.set(...position);parent.add(part);
 return part;
}
function addPlazaGuests(site){
 const guests=[
  ['mayor','镇长 · 枫枫',1.21,1.22],
  ['principal','校长 · 森森',-4.45,4.55],
  ['captain','船长 · 汐汐',4.75,4.42],
  ['shop','恬恬',3.75,6.1],
  ['librarian','馆长 · 瑄瑄',-3.8,6.15],
  ['resident1','镇民',-3.65,4.35],
  ['resident2','镇民',5.46,4.54],
  ['resident3','镇民',-1.5,8.08],
  ['resident4','镇民',-.6,8.33],
  ['resident5','镇民',2.02,8.03],
  ['resident6','镇民',2.95,8.19],
  ['resident7','镇民',2.15,2.27],
 ].map(([id,name,x,z],index)=>{
  const actor=new THREE.Group();
  actor.position.set(x,upper+.04,z);
  actor.scale.set(1/plazaWidthScale,1/plazaHeightScale,1/plazaWidthScale);
  actor.rotation.y=index===0?Math.PI:index%2?Math.PI/2:-Math.PI/2;
  const fallback=plazaActor(id);
  actor.add(fallback);site.add(actor);
  const resident=id.startsWith('resident');
  return {id,name,actor,fallback,index,resident,stunned:false,home:{x,z},
   point:actor.getWorldPosition(new THREE.Vector3()),goal:null,pauseUntil:0};
 });
 const bubble=document.createElement('canvas');
 bubble.width=472;bubble.height=100;
 const ctx=bubble.getContext('2d');
 const bubbleMap=new THREE.CanvasTexture(bubble);
 bubbleMap.colorSpace=THREE.SRGBColorSpace;
 const speech=new THREE.Sprite(new THREE.SpriteMaterial({map:bubbleMap,transparent:true,depthWrite:false}));
 speech.name='镇民闲聊气泡';
 speech.scale.set(2.8/plazaWidthScale,.59/plazaHeightScale,1);
 speech.visible=false;site.add(speech);
 let loaded=false;
 let lastTime=0,nextChat=4,chat=null,visibleLine=-1;
 const localPlayer=new THREE.Vector3();
 const occupied=(guest,x,z,radius)=>guests.some(other=>other!==guest&&
  Math.hypot(x-other.actor.position.x,z-other.actor.position.z)<radius);
 function placeOnStone(canStand){
  for(const guest of guests){
   const {actor}=guest,x=actor.position.x,z=actor.position.z;
   if(canStand(x,z)&&!occupied(guest,x,z,.35))continue;
   for(let i=1;i<=72;i++){
    const angle=i*2.39996,reach=.19*Math.sqrt(i),px=x+Math.cos(angle)*reach,pz=z+Math.sin(angle)*reach;
    if(canStand(px,pz)&&!occupied(guest,px,pz,.35)){actor.position.set(px,actor.position.y,pz);guest.home={x:px,z:pz};break;}
   }
   actor.getWorldPosition(guest.point);
  }
 }
 function pickGoal(guest,canStand){
  const {x,z}=guest.actor.position;
  for(let i=0;i<15;i++){
   const angle=Math.random()*TAU;
   const distance=guest.id==='mayor'?.3+Math.random()*.31:.48+Math.random()*1.45;
   const dx=Math.cos(angle)*distance,dz=Math.sin(angle)*distance;
   if(guest.id==='mayor'&&Math.hypot(x+dx-guest.home.x,z+dz-guest.home.z)>.58)continue;
   if([.25,.5,.75,1].every(t=>canStand(x+dx*t,z+dz*t))&&!occupied(guest,x+dx,z+dz,.37)){
    return {x:x+dx,z:z+dz};
   }
  }
  return null;
 }
 function updateChat(time,player){
  if(chat&&(chat.pair.some(g=>g.stunned)||time>=chat.until||player&&chat.pair.some(guest=>guest.point.distanceTo(player)<2.55))){
   chat=null;speech.visible=false;nextChat=time+2.1;
  }
  if(!chat&&time>=nextChat){
   const pair=guests.flatMap((guest,i)=>guests.slice(i+1).map(other=>[guest,other]))
    .filter(([a,b])=>{
     if(!a.resident||!b.resident||a.stunned||b.stunned)return false;
     const distance=a.point.distanceTo(b.point);
     return distance>.93&&distance<4.4&&(!player||Math.min(a.point.distanceTo(player),b.point.distanceTo(player))>2.55);
    }).sort((a,b)=>player?a[0].point.distanceTo(player)-b[0].point.distanceTo(player):0)[0];
   if(pair){
    chat={pair,until:time+5.5,lines:guestChatter[Math.floor(Math.random()*guestChatter.length)]};
    visibleLine=-1;
   }else nextChat=time+1.2;
  }
  if(!chat)return;
  for(const [i,guest] of chat.pair.entries())faceActor(guest.actor,chat.pair[1-i].point);
  const line=chat.until-time>2.75?0:1;
  const speaker=chat.pair[line];
  speech.visible=speaker.resident&&!speaker.stunned;
  if(!speech.visible)return;
  speech.position.copy(speaker.actor.position);
  speech.position.y+=2.12/plazaHeightScale;
  if(line===visibleLine)return;
  visibleLine=line;
  ctx.clearRect(0,0,bubble.width,bubble.height);
  ctx.fillStyle='#f9eddb';ctx.strokeStyle='#ad916c';ctx.lineWidth=4;
  ctx.beginPath();ctx.roundRect(9,7,454,67,20);ctx.fill();ctx.stroke();
  ctx.beginPath();ctx.moveTo(219,73);ctx.lineTo(236,90);ctx.lineTo(253,73);ctx.fill();
  ctx.fillStyle='#443627';ctx.font='25px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(chat.lines[line],236,41,420);
  bubbleMap.needsUpdate=true;
 }
 function update(time,player,active,canStand,paused){
  if(!active)return;
  const dt=lastTime===0?0:THREE.MathUtils.clamp(time-lastTime,0,.05);
  lastTime=time;
  if(!loaded){
   loaded=true;
   placeOnStone(canStand);
  }
  if(paused){speech.visible=false;return;}
  if(player){localPlayer.copy(player);site.worldToLocal(localPlayer);}
  updateChat(time,player);
  for(const guest of guests){
   const {actor,fallback,point}=guest;
   const rig=fallback.userData;
   if(guest.stunned){
    guest.goal=null;
    rig.body.position.y=.05;
    rig.body.rotation.x=.22;
    rig.arms.forEach(arm=>{arm.rotation.x=0;});
    rig.legs.forEach(({thigh,shin})=>{thigh.rotation.x=shin.rotation.x=0;});
    rig.eyes.forEach(eye=>{eye.scale.y=.012;});
    guest.wasStunned=true;
    continue;
   }
   if(guest.wasStunned){rig.body.rotation.x=0;guest.wasStunned=false;}
   let walking=false;
   if(chat?.pair.includes(guest)){
    // The pair remains facing each other for both lines.
   }else if(player&&player.distanceTo(point)<2.35){
    faceActor(actor,player,dt);
   }else if(time>=guest.pauseUntil){
    guest.goal??=pickGoal(guest,canStand);
    if(guest.goal){
     const dx=guest.goal.x-actor.position.x,dz=guest.goal.z-actor.position.z;
     const distance=Math.hypot(dx,dz),step=Math.min(distance,dt*(guest.resident?.34:.25));
     if(distance>.025){
      const x=actor.position.x+dx/distance*step,z=actor.position.z+dz/distance*step;
      if(canStand(x,z)&&!occupied(guest,x,z,.35)&&(!player||Math.hypot(x-localPlayer.x,z-localPlayer.z)>.27)){
       actor.position.x=x;actor.position.z=z;actor.rotation.y=Math.atan2(dx,dz);walking=step>0;
      }
     }
    }
    if(!walking){guest.goal=null;guest.pauseUntil=time+1.2+Math.random()*2;}
   }
   actor.getWorldPosition(point);
   const beat=time+guest.index*.65;
   const stride=walking?Math.sin(beat*10):0;
   rig.eyes.forEach(eye=>{eye.scale.y=beat%4.62>4.48?.012:.085;});
   rig.body.position.y=.06+(walking?Math.abs(stride)*.034:(1+Math.sin(beat*2))*.006);
   rig.legs.forEach(({thigh,shin,side})=>{
    thigh.rotation.x=stride*side*.45;
    shin.rotation.x=Math.max(0,-stride*side)*.35;
   });
   rig.arms.forEach((arm,i)=>{arm.rotation.x=stride*(i===0?.25:-.25);});
  }
 }
 return {guests,update};
}
export function makeCentralIsland(parent){
 const site=new THREE.Group();site.name='中心广场';
 // Enlarge the architecture around the existing flight touchdown.
 site.scale.set(plazaWidthScale,plazaHeightScale,plazaWidthScale);
 site.position.set(8,.19,45.35-landingZ*plazaWidthScale);
 site.visible=false;parent.add(site);
 const bedrock=cliff(site);
 const masonry=new THREE.Group();site.add(masonry);
 const foundation=new THREE.Mesh(new THREE.CylinderGeometry(1,.94,2.03,96),new THREE.MeshStandardMaterial({color:'#897786',roughness:.94}));
 foundation.position.set(.55,.52,4.55);foundation.scale.set(10.25,1,5.16);foundation.receiveShadow=true;site.add(foundation);
 stoneDeck(masonry,4.25,2.5,0,0,landingZ);
 stoneDeck(masonry,10.4,5.26,.55,upper,4.55);
 box(masonry,[5.49,.30,1.48],[0,upper-.13,.085],trim);
 const key=new THREE.DirectionalLight('#ffe1ad',.83);
 key.position.set(-9,14,-5);key.target.position.set(0,upper,4);site.add(key,key.target);
 const lights=[];
 const pots=plazaFlowerpots();
 const nature=makePlazaGarden(site,bedrock,pots);
 pots.forEach(([x,z,y],index)=>addFlowerpot(masonry,x,z,y,index));
 const pavement=new THREE.MeshStandardMaterial({color:'#c2b6ae',roughness:.66});
 const paving=new THREE.InstancedMesh(new THREE.BoxGeometry(.409,.024,.334),pavement,2100);
 const matrix=new THREE.Matrix4();let count=0;
 for(let row=0;row<34;row++)for(let col=-24;col<=26;col++){
  const z=-1.45+row*.34,x=col*.415+(row%2)*.2075;
  if(onPlaza(x,z)){
   matrix.makeTranslation(x,upper+.023,z);paving.setMatrixAt(count,matrix);
   paving.setColorAt(count++,new THREE.Color().setScalar(.87+((row*31+col*17+510)%17)*.008));
  }
 }
 paving.count=count;paving.receiveShadow=true;site.add(paving);
 const landingTiles=new THREE.InstancedMesh(paving.geometry,pavement,340);
 let tileCount=0;
 for(let row=-6;row<=6;row++)for(let col=-9;col<=9;col++){
  const x=col*.415+(row%2)*.2075,z=row*.34+landingZ;
  if(inEllipse(x,z,0,landingZ,3.96,2.24)){
   matrix.makeTranslation(x,.021,z);landingTiles.setMatrixAt(tileCount,matrix);
   landingTiles.setColorAt(tileCount++,new THREE.Color().setScalar(.89+((row*19+col*13+510)%13)*.009));
  }
 }
 landingTiles.count=tileCount;landingTiles.receiveShadow=true;site.add(landingTiles);
 for(let i=0;i<steps;i++){
  const h=(i+1)*upper/steps,z=stairStart+(i+.5)*stepDepth;
  box(masonry,[5.5,h+.12,stepDepth+.003],[0,h/2-.064,z],i%2?stone:trim);
  box(masonry,[5.52,.043,.033],[0,h-.043,z-stepDepth*.47],'#c4a381');
  for(let j=-7;j<=7;j++)box(masonry,[.006,.008,stepDepth-.021],[j*.35+i%2*.15,h+.003,z+.006],'#ac907b');
  box(masonry,[1.59,.015,stepDepth],[0,h+.013,z],blue);
  box(masonry,[1.59,upper/steps+.027,.012],[0,h-upper/steps*.5+.01,z-stepDepth*.5-.006],blue);
  for(const side of [-1,1]){
   box(masonry,[.04,.016,stepDepth],[side*.715,h+.014,z],gold);
   box(masonry,[.04,upper/steps+.027,.014],[side*.715,h-upper/steps*.5+.01,z-stepDepth*.5-.006],gold);
  }
 }
 compass(site,0,.04,landingZ,1.5);
 compass(site,0,upper+.047,.56,1.12);
 ring(site,0,upper+.046,5.15,3.25,.16,blue);
 ring(site,0,upper+.048,5.15,3.365,.04,gold);
 ring(site,0,upper+.048,5.15,3.125,.04,gold);
 for(const side of [-1,1]){
  rail(site,Array.from({length:8},(_,i)=>{const z=stairStart+i*(stairEnd-stairStart)/7;return [side*2.72,stairHeight(z),z];}));
  for(const [x,y,z,power] of [
   [side*3.33,0,-6.95],[side*3.6,0,-4.88],[side*2.8,0,-3.75,36],
   [side*2.73,stairHeight(-2.1),-2.1],[side*2.8,upper,-.52,38],
   [side*5.18,upper,.38],[side*7.78,upper,2.04],[side*8.55,upper,4.4],
   [side*8.11,upper,7.52],[side*5.3,upper,8.95],[side*2.75,upper,9.18],
  ])lantern(masonry,x,y,z,lights,power);
 }
 rail(site,Array.from({length:21},(_,i)=>{const a=.45+i*(TAU-.9)/20;return [Math.sin(a)*4.12,0,landingZ+Math.cos(a)*2.39];}));
 rail(site,Array.from({length:37},(_,i)=>{const a=.36+i*(TAU-.72)/36;return [.55+Math.sin(a)*10.21,upper,4.55-Math.cos(a)*5.18];}));
 const water=new THREE.MeshStandardMaterial({color:'#24628e',emissive:'#17506a',emissiveIntensity:.85,metalness:.32,roughness:.18});
 const pool=new THREE.Mesh(new THREE.CylinderGeometry(2.58,2.58,.062,112),water);
 pool.position.set(0,upper+.305,5.15);site.add(pool);
 for(const [top,bottom,height,y,tint] of [
  [2.81,2.85,.075,.074,stone],[2.78,2.81,.05,.13,gold],[2.73,2.77,.19,.20,blue],
  [2.78,2.75,.04,.29,gold],[2.77,2.79,.06,.30,trim],
 ]){
  const base=new THREE.Mesh(new THREE.CylinderGeometry(top,bottom,height,112),material(tint));
  base.position.set(0,upper+y,5.15);masonry.add(base);
 }
 ring(site,0,upper+.333,5.15,2.61,.044,gold);
 const ripples=[1.27,1.72,2.22].map((r,i)=>ring(site,0,upper+.344+i*.002,5.15,r,.018,'#a9d4d9'));
 founder(masonry,0,upper+.26,5.15);
 const jets=new THREE.Group();jets.position.set(0,upper+.35,5.15);site.add(jets);
 const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(.035,6,5),new THREE.MeshBasicMaterial({color:'#c1e6ea'}),64);jets.add(drops);
 const assetName='sky-island-school-seating.glb';
 const source=new GLTFLoader().loadAsync(globalThis.skyIslandAssets?.[assetName]??import.meta.env.BASE_URL+'models/'+assetName)
  .then(({scene})=>{
   const bounds=new THREE.Box3().setFromObject(scene),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
   scene.position.set(-center.x,-bounds.min.y,-center.z);
   const centered=new THREE.Group();centered.add(scene);
   const widthScale=seatingWidth/(Math.max(size.x,size.z)*plazaWidthScale);
   centered.scale.set(widthScale,seatingHeight/(size.y*plazaHeightScale),widthScale);
   centered.traverse(o=>{if(o.isMesh)o.receiveShadow=true;});
   return centered;
  }).catch(error=>{console.warn('中心广场桌椅资源载入失败',error);return null;});
 const seats=[[-5.3,1.9,.9],[6.1,1.9,-.9],[-7.1,5.25,1.45],[7.75,5.25,-1.45],[-4.45,8.0,2.55],[5.2,8.0,-2.55]];
 const sitSpots=[];
 for(const [x,z,yaw] of seats){
  cylinder(site,1.73,1.73,.055,[x,upper+.056,z],'#c8b39e');
  lounge(site,x,upper+.09,z,yaw,source,sitSpots);
 }
 const colonnade=[];
 for(let i=0;i<11;i++){
  const a=(i-5)*.19,x=.55+Math.sin(a)*9.5,z=4.15+Math.cos(a)*5.2;
  colonnade.push(new THREE.Vector3(x,upper+2.63,z));
  cylinder(masonry,.108,.131,2.37,[x,upper+1.34,z],trim);
  box(masonry,[.26,.11,.26],[x,upper+.08,z],stone);
  cylinder(masonry,.159,.17,.085,[x,upper+.18,z],trim);
  for(const [h,radius,tint] of [[.28,.143,stone],[2.37,.116,stone],[2.48,.136,trim],[2.53,.17,stone]]){
   cylinder(masonry,radius,radius,.059,[x,upper+h,z],tint);
  }
  box(masonry,[.29,.085,.29],[x,upper+2.61,z],trim);
  for(let j=0;j<10;j++){
   const a=j*TAU/10;
   cylinder(masonry,.006,.009,2.04,[x+Math.cos(a)*.113,upper+1.34,z+Math.sin(a)*.113],'#ddc2a3');
  }
  if(i%3===1&&i!==4){
   const banner=box(masonry,[.62,1.08,.045],[x,upper+1.92,z-.23],blue);
   banner.rotation.y=a;
   const badge=box(masonry,[.18,.18,.06],[x,upper+1.93,z-.267],gold);badge.rotation.z=Math.PI/4;
  }
  if(i%2===0&&i!==4)lantern(masonry,x,upper+1.23,z-.23,lights);
 }
 for(let i=1;i<colonnade.length;i++){
  if(i===4)continue;
  const a=colonnade[i-1],b=colonnade[i],d=b.clone().sub(a),m=a.clone().lerp(b,.5);
  const yaw=Math.atan2(d.x,d.z);
  for(const [w,h,y,tint] of [[.26,.20,.125,stone],[.29,.052,.255,trim],[.32,.038,.305,gold],[.36,.08,.362,trim]]){
   const beam=box(masonry,[w,h,d.length()+.026],[m.x,m.y+y,m.z],tint);
   beam.rotation.y=yaw;
  }
 }
 const observatory=addPlazaObservatory(site,masonry,colonnade,lights,upper);
 const {clue,exit}=observatory;
 batchMasonry(masonry);
 const party=addPlazaGuests(site);
 const crossing=new THREE.Vector3(site.position.x,site.position.y+.035*plazaHeightScale,site.position.z+landingZ*plazaWidthScale);
 const gathering=party.guests[0].point;
 function height(x,z){
  x=(x-site.position.x)/plazaWidthScale;z=(z-site.position.z)/plazaWidthScale;
  const localY=onStairs(x,z)?stairHeight(z)+.02:onPlaza(x,z)&&z>=stairEnd?upper+.038:.024;
  return site.position.y+localY*plazaHeightScale;
 }
 function dryPlaza(x,z,margin=0){
  return onPlaza(x,z)&&z>=stairEnd&&Math.hypot(x,z-5.15)>2.82+margin&&
   !seats.some(([a,b])=>Math.hypot(x-a,z-b)<1.53+margin)&&
   Math.hypot(x,z-2.35)>.20+margin&&
   !pots.some(([a,b])=>Math.hypot(x-a,z-b)<.18+margin)&&
   !(z>8.82-margin&&Math.abs(x)<7.8+margin);
 }
 function canWalk(x,z){
  x=(x-site.position.x)/plazaWidthScale;z=(z-site.position.z)/plazaWidthScale;
  if(pots.some(([a,b])=>Math.hypot(x-a,z-b)<.18))return false;
  if(onStairs(x,z))return true;
  if(z<stairStart&&onLanding(x,z))return true;
  return dryPlaza(x,z)&&!party.guests.some(({actor})=>Math.hypot(x-actor.position.x,z-actor.position.z)<.19);
 }
 function update(time,player,paused=false){
  party.update(time,player,site.visible,(x,z)=>z>-.28&&dryPlaza(x,z,.25)&&inEllipse(x,z,.55,4.55,9.85,4.93)
   &&Math.hypot(x,z-2.14)>.65&&Math.hypot(x+2.1,z-8.55)>.69,paused);
  observatory.update(time);
  nature.update(time,player);
  ripples.forEach((r,i)=>{r.scale.setScalar(1+.038*Math.sin(time*1.7+i*1.7));});
  for(let i=0;i<64;i++){
   const a=Math.floor(i/8)*TAU/8,t=(time*.78+(i%8)/8)%1,r=2.31-.87*t;
   matrix.makeTranslation(Math.cos(a)*r,Math.sin(t*Math.PI)*.48,Math.sin(a)*r);
   drops.setMatrixAt(i,matrix);
  }
  drops.instanceMatrix.needsUpdate=true;
 }
 function nearbyGuest(player){
  let closest=null,best=2.0;
  for(const guest of party.guests){
   const distance=guest.point.distanceTo(player);
   if(distance<best){best=distance;closest=guest;}
  }
  return closest;
 }
 function setNight(night){
  key.intensity=night?.54:.83;
  observatory.setNight(night);
  for(const {glass,glow} of lights){
   glass.material.emissiveIntensity=night?2.35:.13;
   if(glow)glow.visible=night;
  }
 }
 function nearbySeat(player){
  const ground=height(player.x,player.z);
  let nearest=null,best=2.6;
  for(const spot of sitSpots){
   if(Math.abs(spot.position.y-ground)>seatingHeight)continue;
   const distance=Math.hypot(player.x-spot.position.x,player.z-spot.position.z);
   if(distance<best){best=distance;nearest=spot;}
  }
  return nearest;
 }
 setNight(true);
 return {site,crossing,gathering,clue,exit,guests:party.guests,height,canWalk,nearbySeat,nearbyGuest,update,setNight,pavement};
}
