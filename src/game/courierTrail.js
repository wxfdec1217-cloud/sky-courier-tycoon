import * as THREE from 'three';
import {hazardPosition,bearing,airDistance} from '../story/skyRoutes.mjs';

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
    if(o.material)resources.add(o.material);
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
  const halo=new THREE.TorusGeometry(2.35,.118,10,56),fine=new THREE.TorusGeometry(2.61,.027,6,48);
  const gem=new THREE.OctahedronGeometry(.24);
  const heading=bearing(g.origin,g.target);
  const rings=g.rings.map(item=>{
    const mesh=new THREE.Group();
    root.add(mesh);
    mesh.position.set(item.x,item.y+1.42,item.z);mesh.rotation.y=heading;
    put(mesh,halo,gold,0,0,0);put(mesh,fine,ivory,0,0,0);
    for(let k=0;k<8;k++)put(mesh,gem,k%2?aqua:ivory,Math.sin(k*tau/8)*2.37,Math.cos(k*tau/8)*2.37,0);
    return {item,mesh};
  });
  const puff=new THREE.SphereGeometry(1,12,8);
  const purple=solid('#54466d'),blue=solid('#8786b1');
  const bolt=new THREE.Shape();
  bolt.moveTo(.1,.96).lineTo(-.56,-.18).lineTo(-.12,-.15).lineTo(-.48,-1.2).lineTo(.59,.16).lineTo(.15,.16).lineTo(.53,.96);
  const lightning=new THREE.ShapeGeometry(bolt);
  const shape=new THREE.Shape();
  shape.moveTo(0,0).quadraticCurveTo(.42,.6,1.02,.3).lineTo(.46,.19).lineTo(0,-.08);
  const wing=new THREE.ShapeGeometry(shape),feathers=glow('#453d62');
  const storms=g.obstacles.map(item=>{
    const mesh=new THREE.Group(),wings=[];
    root.add(mesh);
    if(item.kind==='birds'){
      for(let j=0;j<5;j++){
        const body=new THREE.Group();mesh.add(body);
        body.position.set((j-2)*1.1,Math.sin(j*4),Math.abs(j-2)*.73);
        put(body,puff,purple,0,0,0,.15,.15,.41);
        for(const s of [-1,1])wings.push(put(body,wing,feathers,.08*s,0,0,s,1,1));
      }
    }else{
      for(let i=0;i<9;i++){
        const a=i*tau/9;
        put(mesh,puff,i%3?purple:blue,Math.sin(a)*1.6,Math.cos(a)*.82,Math.sin(a*3)*.5,1.45,1.18,1.47);
      }
      put(mesh,lightning,ivory,0,0,-2.02,1.46,1.46,1.46);
    }
    return {mesh,item,wings};
  });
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
      mesh.visible=!item.taken;
      mesh.rotation.z=g.elapsed*.64;
    }
    for(const {mesh,item,wings} of storms){
      mesh.visible=!item.hit;
      const p=hazardPosition(g,item);
      mesh.position.set(p.x,p.y+1.34,p.z);mesh.rotation.y=bearing(g,p);
      wings.forEach((w,i)=>{w.rotation.z=(i%2?1:-1)*Math.sin(g.elapsed*8+i*.44)*.52;});
    }
  },dispose(){dispose(root);}};
}
