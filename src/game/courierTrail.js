import * as THREE from 'three';
import {bearing,airDistance,LANE_HALF_WIDTH,HEIGHT_LIMIT} from '../story/skyRoutes.mjs';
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

// Two dotted ribbons of light along the lower bounds of the flight lane.
// Every kite and its tapered wake share one draw call.
function laneLights(root,g,heading){
  const spacing=7,span=56;
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([
    0,.20,0, -.24,0,-.74, 0,-.14,-1.2,
    0,.20,0,  .24,0,-.74, 0,-.14,-1.2,
    -.065,-.14,-1.24, .065,-.14,-1.24, 0,-.14,-6.49,
  ],3));
  const pearl=[1,.97,.75],turquoise=[.07,.58,.68],mist=[.76,1,.97];
  geometry.setAttribute('color',new THREE.Float32BufferAttribute([
    ...pearl,...mist,...turquoise,...pearl,...turquoise,...turquoise,
    ...turquoise,...turquoise,...mist,
  ],3));
  const material=new THREE.MeshBasicMaterial({
    vertexColors:true,side:THREE.DoubleSide,transparent:true,opacity:.85,depthWrite:false,
  });
  const lights=new THREE.InstancedMesh(geometry,material,2*(span/spacing+1));
  lights.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lights.frustumCulled=false;
  lights.position.set(g.origin.x,g.origin.y+3-HEIGHT_LIMIT-.6,g.origin.z);
  lights.rotation.y=heading;
  root.add(lights);
  const matrix=new THREE.Matrix4(),grade=(g.target.y-g.origin.y)/g.distance;
  return ()=>{
    let n=0;
    const end=Math.min(g.distance-26,g.progress+span);
    for(let d=Math.ceil(g.progress/spacing)*spacing;d<end;d+=spacing){
      const ahead=d-g.progress;
      const scale=THREE.MathUtils.smoothstep(ahead,0,5)*(1-THREE.MathUtils.smoothstep(ahead,38,span));
      for(const x of [-LANE_HALF_WIDTH,LANE_HALF_WIDTH]){
        matrix.makeScale(scale,scale,scale).setPosition(x,grade*d,d);
        lights.setMatrixAt(n++,matrix);
      }
    }
    lights.count=n;
    lights.instanceMatrix.needsUpdate=true;
  };
}

export function buildAirspace(g){
  const root=new THREE.Group();
  const gold=solid('#ffb530'),ivory=glow('#ffef94'),aqua=glow('#96fff4');
  gold.emissive.set('#b15013');
  const amber=glow('#ff8456'),pearl=glow('#fff7d0');
  const halo=new THREE.TorusGeometry(2.35,.118,10,56),fine=new THREE.TorusGeometry(2.61,.027,6,48);
  const gem=new THREE.OctahedronGeometry(.24);
  const heading=bearing(g.origin,g.target);
  const updateLane=laneLights(root,g,heading);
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
    updateLane();
    for(const {item,mesh} of rings){
      const ahead=item.d-g.progress;
      mesh.visible=!item.taken&&ahead>-1&&ahead<65;
      if(!mesh.visible)continue;
      mesh.scale.setScalar(1-THREE.MathUtils.smoothstep(ahead,49,65));
      mesh.rotation.z=g.elapsed*.64;
    }
    updateClouds();
    updateEncounters();
  },dispose(){dispose(root);}};
}
