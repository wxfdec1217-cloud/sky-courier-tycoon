import * as THREE from 'three';
import {bearing,airDistance} from '../story/skyRoutes.mjs';
import {createEncounters} from './courierEncounters.js';
import {createWeatherBanks} from './courierClouds.js';

const tau=2*Math.PI;
function put(group,geometry,material,x,y,z,sx=1,sy=1,sz=1){
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
  group.add(mesh);return mesh;
}
function dispose(group){
  group.removeFromParent();
  const resources=new Set();
  group.traverse(o=>{
    if(o.geometry)resources.add(o.geometry);
    if(o.material){
      resources.add(o.material);
      if(o.material.map)resources.add(o.material.map);
    }
    if(o.isInstancedMesh)resources.add(o);
  });
  resources.forEach(r=>r.dispose());
}
const solid=color=>new THREE.MeshStandardMaterial({color,roughness:.82});
const glow=color=>new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});
export function makeArchipelago(cloudLayer){
  const root=new THREE.Group(),shapes=[];
  // Fixed clouds provide parallax while the high-altitude background follows the camera.
  const cloudMap=cloudLayer.children.filter(c=>c.isSprite);
  for(let i=0;i<130;i++){
    const src=cloudMap[i%cloudMap.length],q=src.clone();
    q.material=src.material.clone();
    const a=i*2.399,r=25+Math.sqrt(i/130)*360;
    q.position.set(Math.sin(a)*r,Math.sin(13*i)*12-21,Math.cos(a)*r);
    q.scale.multiplyScalar(1.8+i%5*.31);q.material.opacity=.78;
    shapes.push(q);root.add(q);
  }
  const stars=[];
  for(let i=0;i<1500;i++)stars.push(Math.cos(i*72.31)*255,Math.sin(i*18.42)*32,Math.cos(i*5.1)*260);
  const starMaterial=new THREE.PointsMaterial({size:.15,color:'#ffecd3',transparent:true,opacity:.64,depthWrite:false});
  root.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(stars,3)),starMaterial));
  return {root,update(g,opacity=1){
    starMaterial.opacity=.64*opacity;
    for(const q of shapes)q.material.opacity=opacity*.77*THREE.MathUtils.smoothstep(airDistance(g,q.position),12,37);
  }};
}

export function buildAirspace(g){
  const root=new THREE.Group();
  const gold=solid('#ffb530'),ivory=glow('#ffef94'),aqua=glow('#96fff4');
  gold.emissive.set('#b15013');
  const amber=glow('#ff8456'),pearl=glow('#fff7d0');
  const halo=new THREE.TorusGeometry(2.35,.118,10,56),fine=new THREE.TorusGeometry(2.61,.027,6,48);
  const gem=new THREE.OctahedronGeometry(.24);
  const heading=bearing(g.origin,g.target);
  const rings=g.rings.map(item=>{
    const mesh=new THREE.Group();
    root.add(mesh);
    mesh.position.set(item.x,item.y+1.42,item.z);mesh.rotation.y=heading;
    const bonus=item.kind==='bonus';
    put(mesh,halo,bonus?amber:gold,0,0,0);put(mesh,fine,bonus?pearl:ivory,0,0,0);
    for(let k=0;k<8;k++)put(mesh,gem,bonus?pearl:k%2?aqua:ivory,Math.sin(k*tau/8)*2.37,Math.cos(k*tau/8)*2.37,0);
    return {item,mesh};
  });
  const updateClouds=createWeatherBanks(root,g);
  const updateEncounters=createEncounters(root,g,heading);
  const beacon=put(root,new THREE.CylinderGeometry(.35,1,41,16),new THREE.MeshBasicMaterial({
    color:'#ffe5a2',transparent:true,opacity:.36,depthWrite:false}),g.target.x,g.target.y+20,g.target.z);
  const diamond=put(root,new THREE.OctahedronGeometry(1),ivory,g.target.x,g.target.y+14,g.target.z,1.7,2.4,1.7);
  return {root,update(){
    diamond.rotation.y=g.elapsed;
    diamond.position.y=g.target.y+14+Math.sin(g.elapsed*2.4)*.8;
    const beaconFade=THREE.MathUtils.smoothstep(g.left,36,78);
    beacon.visible=diamond.visible=beaconFade>0;
    diamond.scale.set(1.7,2.4,1.7).multiplyScalar(beaconFade);
    beacon.material.opacity=beaconFade*(.29+.09*Math.sin(g.elapsed*3));
    for(const {item,mesh} of rings){
      mesh.visible=!item.taken&&(item.x-g.x)*Math.sin(g.yaw)+(item.z-g.z)*Math.cos(g.yaw)>-1;
      mesh.rotation.z=g.elapsed*.64;
    }
    updateClouds();
    updateEncounters();
  },dispose(){dispose(root);}};
}
