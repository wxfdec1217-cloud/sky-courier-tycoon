import {islandFoliage} from './islandFoliage.js';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeSkyIslandMeadow} from './skyIslandMeadow.js';
import {makeIslandPetals} from './skyIslandPetals.js';

const loader=new GLTFLoader();
const templates=new Map();
const tree='stylized/Tree_Medium_Green.glb';
const shrub='stylized/SM_Bush_01.glb';
const rose='stylized/SM_Rose_Bush_Large_01.glb';

// The same GLBs, leaf grading, cutout threshold and canopy proportions as
// islandYard. Keep a single decoded copy across all destinations.
function plantTemplate(name){
  if(templates.has(name))return templates.get(name);
  const url=globalThis.skyIslandAssets?.[name]??import.meta.env.BASE_URL+'models/'+name;
  const ready=loader.loadAsync(url).then(({scene})=>{
    scene.updateMatrixWorld(true);
    const bounds=new THREE.Box3().setFromObject(scene);
    const center=bounds.getCenter(new THREE.Vector3());
    const recenter=new THREE.Matrix4().makeTranslation(-center.x,-bounds.min.y,-center.z);
    const parts=[];
    scene.traverse(node=>{
      if(!node.isMesh)return;
      for(const material of [].concat(node.material)){
        islandFoliage(material);
      }
      parts.push({geometry:node.geometry,material:node.material,base:recenter.clone().multiply(node.matrixWorld)});
    });
    return {parts,size:bounds.max.y-bounds.min.y};
  }).catch(error=>{templates.delete(name);throw error;});
  templates.set(name,ready);
  return ready;
}

async function plant(parent,name,sites,height,canopy){
  if(!sites.length)return;
  const {size,parts}=await plantTemplate(name);
  const dummy=new THREE.Object3D();
  for(const {geometry,material,base} of parts){
    let surface=material;
    if(canopy && /leaf|leaves|bush/i.test(material.name)){
      // Clone just the leaf grade. Trunks and texture maps are still shared.
      surface=material.clone();
      islandFoliage(surface,canopy);
    }
    const mesh=new THREE.InstancedMesh(geometry,surface,sites.length);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    sites.forEach(([x,z,h,yaw=0],index)=>{
      const scale=h/size,width=name===tree?1.17:1;
      dummy.position.set(x,height(x,z)-.025,z);
      dummy.rotation.y=yaw;
      dummy.scale.set(scale*width,scale,scale*width);
      dummy.updateMatrix();
      mesh.setMatrixAt(index,dummy.matrix.multiply(base));
    });
    parent.add(mesh);
  }
}

export function addCourierGarden(root,{
  bounds=[-10,10,-10,10],height=()=>0,coverage=()=>1,
  trees=[],bushes=[],spacing=.091,blades,canopy,flowerChance=.014,
}={}){
  const flora=new THREE.Group(),grass=new THREE.Group();
  flora.name='云上庭院 · 树木与灌木';
  grass.name='云上庭院 · 草甸与花瓣';
  root.add(flora,grass);
  const meadow=makeSkyIslandMeadow(grass,{
    bounds,height,coverage,spacing,fixed:true,flowerChance,blades,
    canPlantFlowers:()=>true,soilCut:()=>false,
  });
  const petals=makeIslandPetals(grass,height,1,.27,{center:pos=>pos});
  const ready=Promise.all([
    meadow.ready,plant(flora,tree,trees,height,canopy),
    plant(flora,shrub,bushes.filter(s=>!s[4]),height),
    plant(flora,rose,bushes.filter(s=>s[4]),height),
  ]).then(([counts])=>counts);
  ready.catch(error=>console.error('空岛植物加载失败',error));
  const center=new THREE.Vector3((bounds[0]+bounds[1])/2,0,(bounds[2]+bounds[3])/2);
  const extent=Math.max(bounds[1]-bounds[0],bounds[3]-bounds[2])/2;
  function update(time,position=center){
    const range=Math.hypot(position.x-center.x,position.z-center.z)-extent;
    grass.visible=range<80;
    if(!grass.visible)return;
    meadow.update(time,position);
    petals(time,range<5?position:center);
  }
  update(0);
  return {update,ready};
}
