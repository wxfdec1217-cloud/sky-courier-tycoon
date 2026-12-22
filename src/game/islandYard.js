import {islandFoliage} from './islandFoliage.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {box, sphere} from '../models.js';
import {cottageWalls, islandCottage, islandGate, islandHeight} from './skyIslandTerrain.js';

// One courtyard shared by the original story and the riding game.
export function buildIslandYard(island,renderer,obstacles,announce,roofFire){
  let seed=908;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const fence=new THREE.Group(),spans=[];
  island.add(fence);
  function fenceLine(points){
  for(let i=1;i<points.length;i++){
    const [x0,z0]=points[i-1],[x1,z1]=points[i],dx=x1-x0,dz=z1-z0;
    const length=Math.hypot(dx,dz),count=Math.ceil(length/1.03),angle=Math.atan2(dx,dz);
    for(let j=0;j<count;j++){
      const t=j/count,mid=(j+.5)/count,x=x0+dx*t,z=z0+dz*t,mx=x0+dx*mid,mz=z0+dz*mid;
      box(fence,[.16,.78,.17],[x,islandHeight(x,z)+.37,z],'#bf8d57');
      box(fence,[.19,.075,.20],[x,islandHeight(x,z)+.75,z],'#d3a06c');
      for(const height of [.23,.49]){
        const bar=box(fence,[.10,.115,length/count+.04],[mx,islandHeight(mx,mz)+height,mz],'#bc8a55');
        bar.rotation.y=angle;
      }
      spans.push({x,z,mx,mz,angle,length:length/count});
      obstacles.push({x:mx,z:mz,w:.094,d:length/count/2,angle});
    }
  }
  }
  const half=islandGate.width/2,gateZ=islandGate.z;
  fenceLine([[-half,gateZ],[-3.4,3.52],[-5.9,2.88],[-6.65,1.35],[-6.6,-1.24],[-6.1,-3.68],[-5.26,-5.6],[-3.45,-6.94],[0,-7.41]]);
  fenceLine([[half,gateZ],[3.15,3.52],[4.85,2.65],[5.48,1.4],[5.38,-1.1],[5.61,-3.58],[5.02,-5.64],[3.36,-6.94],[0,-7.41]]);
  const gate=new THREE.Group(),leaves=[];
  gate.position.set(0,islandHeight(0,gateZ),gateZ);
  island.add(gate);
  for(const sign of [-1,1]){
  box(gate,[.22,.9,.22],[sign*half,.42,0],'#bd8b56');
  sphere(gate,[.145,.145,.145],[sign*half,.9,0],'#d7a367');
  const hinge=new THREE.Group();
  hinge.position.x=sign*half;
  gate.add(hinge);
  leaves.push({hinge,sign});
  for(let j=0;j<7;j++){
    const height=.72+.15*j/6;
    box(hinge,[.148,height,.075],[-sign*(j+.5)*half/7,height/2+.04,0],'#c7965f');
  }
  for(const y of [.24,.62])box(hinge,[half,.09,.12],[-sign*half/2,y,0],'#b6814e');
  }

  const gateWall={x:0,z:gateZ,w:half,d:.095};
  obstacles.push(gateWall, ...[-half,half].map(x=>({x,z:gateZ,radius:.14})));
  const mailbox=new THREE.Group();
  mailbox.position.set(1.49,islandHeight(1.49,3.05),3.05);
  island.add(mailbox);
  box(mailbox,[.12,.79,.13],[0,.39,0],'#704c37');
  box(mailbox,[.46,.34,.34],[0,.91,0],'#594536');
  const lid=box(mailbox,[.48,.095,.37],[0,1.11,0],'#8c6b4c');lid.rotation.x=-.12;
  box(mailbox,[.30,.035,.014],[0,.97,.175],'#241d1a');
  obstacles.push({x:1.49,z:3.05,radius:.23});

  const rockGeometry=new THREE.IcosahedronGeometry(1,1);
  const rockColors=['#a88f75','#ac9b84','#9d927f'].map(color=>new THREE.MeshStandardMaterial({color,roughness:1,flatShading:true}));
  for(const [x,z,s] of [[-7.4,-1.7,.7],[-7,-2.36,.48],[-5.5,-4.1,.65],[4.9,6.15,.54],[5.5,5.85,.45],[7.97,2.9,.7],[7.35,-2.47,.63]]){
  const rock=new THREE.Mesh(rockGeometry,rockColors[Math.floor(random()*3)]);
  rock.position.set(x,islandHeight(x,z)+s*.19,z);
  rock.scale.set(s,s*.66,s*.86);
  rock.rotation.set(random()*.4,random()*6,random()*.35);
  rock.castShadow=rock.receiveShadow=true;
  island.add(rock);
  obstacles.push({x,z,radius:s*.69});
  }

  const house=new THREE.Group(),houseBounds=new THREE.Box3();
  if(roofFire){
  roofFire.root.position.set(.22,2.1,-.30);
  roofFire.root.scale.setScalar(2.55);
  roofFire.logs.visible=false;
  roofFire.root.visible=false;
  house.add(roofFire.root);}
  const houseZ=islandCottage.z;
  house.position.set(0,islandHeight(0,houseZ),houseZ);
  const doorPosition=new THREE.Vector3(0,0,houseZ+1.15);
  const doorCollider={x:0,z:doorPosition.z,w:.51,d:.075};
  let houseDoor;
  island.add(house);
  const homeWalls=cottageWalls.map(w=>({...w}));
  obstacles.push(...homeWalls,doorCollider);
  const assets=import.meta.env.BASE_URL+'models/';
  const assetUrl=name=>globalThis.skyIslandAssets?.[name]??assets+name;
  const loader=new GLTFLoader();
  async function placeAsset(name,{x,z,height,width=1,yaw=0,plant=false,lift=0}){
  const {scene:model}=await loader.loadAsync(assetUrl(name));
  const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
  const scale=height/size.y;
  model.scale.multiply(new THREE.Vector3(scale*width,scale,scale*width));
  bounds.setFromObject(model);
  const center=bounds.getCenter(new THREE.Vector3());
  model.position.set(-center.x,-bounds.min.y,-center.z);
  model.traverse(node=>{
    if(!node.isMesh)return;
    node.castShadow=node.receiveShadow=true;
    if(!plant)return;
    const materials=Array.isArray(node.material)?node.material:[node.material];
    node.userData.skipIslandAO=materials.every(material=>material.alphaTest>0||material.transparent);
    for(const material of materials){
      islandFoliage(material);
    }
  });
  const group=new THREE.Group();
  group.position.set(x,islandHeight(x,z)+lift,z);
  group.rotation.y=yaw;
  group.add(model);
  island.add(group);
  }
  const reusedAssets=[
  ['stylized/Tree_Medium_Green.glb',{x:5.15,z:-4.8,height:4.65,width:1.17,yaw:.48,plant:true}],
  ['stylized/SM_Bush_01.glb',{x:-6.4,z:-2.9,height:.66,yaw:1.43,plant:true}],
  ['stylized/SM_Bush_01.glb',{x:4.05,z:-2.24,height:.49,yaw:-1.05,plant:true}],
  ['stylized/SM_Bush_01.glb',{x:6.6,z:-2.7,height:.55,yaw:.88,plant:true}],
  ['stylized/SM_Rose_Bush_Large_01.glb',{x:-5.94,z:-2.7,height:.71,yaw:.7,plant:true}],
  ['stylized/SM_Rose_Bush_Large_01.glb',{x:4.4,z:2.02,height:.54,yaw:-.6,plant:true}],
  ['stylized/SM_Lantern_Box.glb',{x:-1.24,z:.72,height:.39,yaw:.23,lift:.65}],
  ];
  box(island,[.085,.69,.085],[-1.24,islandHeight(-1.24,.72)+.33,.72],'#95683d');
  obstacles.push({x:5.15,z:-4.8,radius:.38},{x:-1.24,z:.72,radius:.13});
  const gardenReady=Promise.all(reusedAssets.map(([name,settings])=>placeAsset(name,settings))).then(()=>{
  renderer.domElement.dataset.gardenAssets='ready';
  }).catch(error=>{console.error(error);announce('部分庭院模型加载失败，请刷新页面。');});
  const houseReady=loader.loadAsync(assetUrl('fantasy-mushroom-house.glb')).then(({scene:model})=>{
  model.scale.setScalar(islandCottage.scale);
  const door=model.getObjectByName('fantasy-mushroom-house_front_door');
  if(door){
    model.updateWorldMatrix(true,true);
    const doorCenter=new THREE.Box3().setFromObject(door).getCenter(new THREE.Vector3());
    model.position.x=-doorCenter.x;
  }
  const bounds=new THREE.Box3().setFromObject(model);
  model.position.y=-bounds.min.y+.015;
  model.traverse(mesh=>{
    if(!mesh.isMesh)return;
    mesh.castShadow=!mesh.name.includes('window_glow');
    mesh.receiveShadow=true;
  });
  house.add(model);
  // A box measured from the door node does not refresh its parent transforms.
  house.updateWorldMatrix(true,true);
  if(door){
    houseDoor=door;
    const doorBounds=new THREE.Box3().setFromObject(door);
    doorBounds.getCenter(doorPosition);
    doorCollider.x=doorPosition.x;
    doorCollider.z=doorPosition.z;
    doorCollider.w=(doorBounds.max.x-doorBounds.min.x)*.5;
    doorCollider.d=(doorBounds.max.z-doorBounds.min.z)*.5;
  }
  houseBounds.setFromObject(house);
  renderer.domElement.dataset.cottage='ready';
  renderer.domElement.dataset.cottageAsset='fantasy-mushroom-house.glb';
  }).catch(error=>{console.error(error);announce('蘑菇屋模型加载失败，请刷新重试。');});

  return {fence,spans,homeWalls,house,houseBounds,doorPosition,doorCollider,gate,gateZ,half,gateWall,leaves,mailbox,
    ready:Promise.all([houseReady,gardenReady]),houseReady,gardenReady,
    get houseDoor(){return houseDoor;}};
}
