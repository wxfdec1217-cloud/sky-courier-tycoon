import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {box,cylinder,material} from '../models.js';
import {hitsObstacle} from './collision.js';
import {makeIslandRoom} from './skyIslandShelter.js';

const walnut='#593335',oak='#a76540',gold='#dfaa59',paper='#ffedc9',jade='#276067',red='#a33945';
const bay=2.60;
function sphere(parent,scale,position,color){
  const large=Math.max(...scale)>.21;
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,large?16:10,large?11:7),material(color));
  mesh.scale.set(...scale);mesh.position.set(...position);parent.add(mesh);return mesh;
}
function group(parent,x=0,y=0,z=0){
  const g=new THREE.Group();
  parent.add(g);g.position.set(x,y,z);return g;
}
function rim(parent,x,y,z,r,t,color){
  const mesh=new THREE.Mesh(new THREE.TorusGeometry(r,t,6,40),material(color));
  parent.add(mesh);mesh.position.set(x,y,z);return mesh;
}
function star(parent,x,y,z,size,color){
  for(let i=0;i<4;i++)
    sphere(parent,[size*.13,size*(i%2?.68:1),.008],[x,y,z],color).rotation.z=i*Math.PI/4;
}
function bloom(parent,x,y,z){
  cylinder(parent,.16,.11,.21,[x,y+.107,z],'#c26748');
  cylinder(parent,.174,.174,.045,[x,y+.19,z],gold);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,dx=Math.cos(a)*.134,dz=Math.sin(a)*.134;
    sphere(parent,[.073,.165,.061],[x+dx,y+.263,z+dz],i%2?'#a2b361':'#537e57').rotation.z=-dx*6;
    if(i%2)continue;
    for(let j=0;j<5;j++){
      const b=j*2*Math.PI/5;
      sphere(parent,[.043,.046,.035],[x+dx+Math.sin(b)*.039,y+.436+Math.cos(b)*.041,z+dz],i?paper:'#ff9482');
    }
    sphere(parent,[.031,.031,.035],[x+dx,y+.436,z+dz+.026],gold);
  }
}
function packageBox(parent,x,y,z,w,h,d,color){
  box(parent,[w,h,d],[x,y,z],color);
  box(parent,[.052,h+.01,d+.018],[x,y,z],paper);
  box(parent,[w+.009,.04,d+.017],[x,y,z],paper);
  sphere(parent,[.046,.046,.017],[x,y,z+d*.5+.015],red);
}

// Merge each fixed piece of scenery separately so it still follows cutaway walls.
function batch(parent,surface){
  const pieces=[];
  for(const part of [...parent.children]){
    if(!part.isMesh)continue;
    part.updateMatrix();
    const geo=part.geometry;
    geo.deleteAttribute('uv');
    geo.applyMatrix4(part.matrix);
    const colors=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)part.material.color.toArray(colors,i);
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
    pieces.push(geo);
    part.removeFromParent();
  }
  const merged=new THREE.Mesh(mergeGeometries(pieces),surface);
  merged.castShadow=merged.receiveShadow=true;
  parent.add(merged);
  pieces.forEach(geo=>geo.dispose());
}

function furnishStarter(room,surface){
  const {scene,shell}=room,back=group(shell.back),floor=group(scene),door=group(shell.front);
  box(back,[6.28,.15,.14],[0,.12,-2.634],oak);
  box(back,[6.28,.13,.15],[0,2.867,-2.625],walnut);
  for(const x of [-3.01,.129,2.95]){
    box(back,[.143,3,.15],[x,1.5,-2.624],walnut);
    for(const y of [.234,2.709])box(back,[.2,.165,.218],[x,y,-2.618],oak);
  }
  // A stitched star hanging, a pair of turned bedposts and a folded throw.
  box(back,[1.06,1.37,.043],[-1.41,1.968,-2.66],jade);
  box(back,[1.32,.06,.097],[-1.41,2.648,-2.59],gold);
  for(const x of [-1.886,-.934])box(back,[.022,1.29,.019],[x,1.955,-2.627],gold);
  rim(back,-1.41,1.998,-2.619,.304,.014,gold);
  star(back,-1.41,1.998,-2.605,.387,paper);
  for(const x of [-2.76,-1.135]){
    cylinder(floor,.056,.071,1.18,[x,.59,-2.013],walnut);
    sphere(floor,[.083,.083,.083],[x,1.176,-2.013],gold);
    sphere(floor,[.356,.107,.26],[x*.54-.897,.776,-1.535],paper);
    box(floor,[.028,.02,1.26],[x,.71,-.36],gold);
  }
  for(const z of [.206,.326])box(floor,[1.784,.012,.025],[-1.95,.766,z],paper);
  for(const x of [.597,2.536]){
    for(let i=-1;i<=1;i++)
      sphere(back,[.077,.781,.083],[x+i*.098,1.595,-2.506],i?jade:'#437e76');
    cylinder(back,.185,.156,.081,[x,1.26,-2.511],gold);
  }
  box(back,[2.362,.062,.09],[1.57,2.421,-2.484],walnut);
  for(let i=0;i<9;i++)sphere(back,[.2,.13,.076],[.598+i*.244,2.311,-2.489],jade);
  for(let i=0;i<3;i++){
    box(floor,[1.149,.187,.067],[1.848,.239+i*.226,-1.573],oak);
    for(const x of [1.52,2.18])sphere(floor,[.036,.036,.036],[x,.241+i*.226,-1.527],gold);
  }
  box(floor,[.477,.018,.271],[1.808,1.014,-1.704],paper).rotation.y=.163;
  bloom(floor,2.705,1.54,.748);
  for(const x of [-.57,.57])for(const y of [.38,1.923]){
    box(door,[.271,.065,.043],[x,y,2.648],walnut);
    sphere(door,[.025,.025,.018],[x*.863,y,2.62],gold);
  }
  rim(door,0,1.53,2.62,.208,.017,gold);
  star(door,0,1.53,2.606,.173,gold);
  for(const layer of [floor,back,door])batch(layer,surface);
}

function shopFurniture(room,surface){
  const lamp=group(room.scene,-.598,0,-2.18);
  cylinder(lamp,.294,.272,.072,[0,.705,0],oak);
  cylinder(lamp,.076,.133,.714,[0,.365,0],walnut);
  cylinder(lamp,.185,.231,.095,[0,.052,0],oak);
  cylinder(lamp,.126,.157,.074,[0,.785,0],gold);
  cylinder(lamp,.028,.053,.281,[0,.929,0],gold);
  batch(lamp,surface);
  const glow=new THREE.PointLight('#ffb869',2.8,3.45);
  glow.position.y=1.326;lamp.add(glow);
  const shade=new THREE.MeshStandardMaterial({color:paper,emissive:'#ffbf64'});
  for(const [x,y,r] of [[-.147,1.115,.11],[0,1.164,.16],[.155,1.132,.112]]){
    sphere(lamp,[r,r,r],[x,y,0],paper).material=shade;
  }
  const rug=group(room.scene,.18,.062,.733);
  box(rug,[2.383,.009,1.659],[0,0,0],jade);
  for(const s of [-1,1]){
    box(rug,[2.261,.005,.025],[0,.006,s*.756],gold);
    box(rug,[.025,.005,1.532],[s*1.122,.006,0],gold);
    for(let i=-8;i<=8;i++)box(rug,[.092,.009,.037],[s*1.224,0,i*.09],paper);
    for(const z of [-.56,.56])box(rug,[.1,.009,.1],[s*.93,.01,z],gold).rotation.y=Math.PI/4;
  }
  rim(rug,0,.014,0,.424,.014,gold).rotation.x=Math.PI/2;
  for(let i=0;i<4;i++)box(rug,[.072,.01,i%2?.69:1.092],[0,.013,0],paper).rotation.y=i*Math.PI/4;
  batch(rug,surface);
  const shelf=group(room.scene,-2.794,0,1.652);
  shelf.rotation.y=Math.PI/2;
  box(shelf,[1.358,1.758,.062],[0,.937,-.184],walnut);
  for(const s of [-1,1])box(shelf,[.085,1.897,.451],[s*.672,.975,0],oak);
  for(let i=0;i<4;i++)box(shelf,[1.448,.073,.484],[0,.134+i*.58,0],oak);
  for(const s of [-1,1])for(let i=0;i<2;i++)
    packageBox(shelf,s*.312,.364+i*.574,0,.56,.378,.295,s<0?jade:'#e5a04e');
  bloom(shelf,0,1.923,0);
  batch(shelf,surface);
  const medals=Array.from({length:5},(_,i)=>{
    const m=group(shelf,(i-2)*.222,1.52,.119);
    box(m,[.088,.178,.027],[0,.121,0],red);
    sphere(m,[.088,.087,.029],[0,0,0],gold);
    star(m,0,0,.032,.065,paper);
    batch(m,surface);return m;
  });
  return {lamp,shade,glow,shelf,rug,medals};
}

function sortingBench(layer,wall){
  box(layer,[2.17,.82,.763],[0,.41,-2.165],oak);
  box(layer,[2.297,.081,.849],[0,.86,-2.167],walnut);
  for(let i=-2;i<3;i++){
    for(let j=0;j<3;j++){
      box(layer,[.401,.222,.057],[i*.431,.166+j*.253,-1.755],walnut);
      box(layer,[.121,.054,.019],[i*.431,.166+j*.253,-1.718],gold);
    }
    packageBox(layer,i*.423,1.061,-2.163,.357,.315,.391,i%2?jade:'#e8ae68');
  }
  box(wall,[1.914,1.13,.096],[0,2.034,-2.592],walnut);
  box(wall,[1.751,.978,.059],[0,2.034,-2.522],paper);
  for(let i=0;i<13;i++){
    const x=(i-6)*.113,y=2.029+Math.sin(i*.719)*.203;
    sphere(wall,[.027,.027,.02],[x,y,-2.475],red);
    if(i%4===0)star(wall,x,y,-2.456,.115,jade);
  }
  return [{x:0,z:-2.143,w:1.143,d:.436}];
}
function teaCorner(layer,wall){
  for(const x of [-.732,.732]){
    cylinder(layer,.445,.348,.415,[x,.214,-1.79],walnut);
    sphere(layer,[.46,.133,.421],[x,.458,-1.789],red);
    sphere(layer,[.448,.532,.145],[x,.831,-2.093],red);
    sphere(layer,[.224,.224,.121],[x,.775,-1.91],paper);
    box(layer,[.137,.137,.058],[x,.775,-1.8],gold).rotation.z=.785;
  }
  cylinder(layer,.556,.533,.089,[0,.526,-.801],oak);
  cylinder(layer,.128,.225,.517,[0,.26,-.801],walnut);
  for(const x of [-.262,.262]){
    cylinder(layer,.147,.118,.02,[x,.582,-.838],paper);
    cylinder(layer,.089,.056,.123,[x,.651,-.838],paper);
    cylinder(layer,.078,.076,.014,[x,.714,-.838],oak);
    rim(layer,x+.09,.651,-.838,.038,.012,paper);
  }
  for(const r of [1,.92,.86]){
    const mat=cylinder(layer,r,r,.009,[0,.064-r*.032,-1.313],r===.92?gold:red);
    mat.scale.set(1.245,1,1.032);
  }
  for(let i=-1;i<2;i++){
    const y=2.042+i%2*.199;
    rim(wall,i*.665,y,-2.524,.258,.037,gold);
    cylinder(wall,.259,.259,.061,[i*.665,y,-2.571],jade).rotation.x=Math.PI/2;
    star(wall,i*.665,y,-2.513,.201,paper);
  }
  return [{x:0,z:-1.84,w:1.181,d:.432},{x:0,z:-.8,radius:.554}];
}
function observatory(layer,wall){
  rim(wall,0,1.553,-2.577,1.022,.076,walnut);
  rim(wall,0,1.553,-2.505,.958,.022,gold);
  cylinder(wall,.976,.976,.031,[0,1.553,-2.567],'#293f69').rotation.x=Math.PI/2;
  for(let i=0;i<17;i++){
    const a=i*2.39996,r=.212+i*.037;
    star(wall,Math.cos(a)*r,1.553+Math.sin(a)*r,-2.523,.03+.037*(i%3),paper);
  }
  cylinder(layer,.29,.486,.181,[0,.095,-1.306],walnut);
  cylinder(layer,.136,.227,.782,[0,.51,-1.306],oak);
  cylinder(layer,.387,.334,.1,[0,.892,-1.306],gold);
  for(const sign of [-1,1])bloom(layer,sign*.909,0,-2.043);
  return [{x:0,z:-1.306,radius:.658},...[-1,1].map(s=>({x:s*.909,z:-2.043,radius:.222}))];
}

function addBay(room,index,surface){
  const x=3.129+bay*(index+.5),{scene,shell}=room;
  const ground=group(scene,x),rear=group(shell.back,x),front=group(shell.front,x),roof=group(shell.roof,x);
  box(ground,[bay,.246,5.593],[0,-.14,0],walnut);
  for(let i=-2;i<=2;i++)box(ground,[.51,.065,5.521],[i*.52,-.02,0],(i+index)%2?'#a87452':'#b07d59');
  for(const wall of [front,rear]){
    const side=wall===front?1:-1;
    box(wall,[bay,3.13,.18],[0,1.56,2.795*side],'#dfc39d');
    box(wall,[bay,.165,.142],[0,.131,2.617*side],oak);
    box(wall,[bay,.131,.139],[0,2.863,2.617*side],walnut);
    box(wall,[.139,3.07,.164],[1.181,1.528,2.604*side],walnut);
    for(const y of [.257,2.691])box(wall,[.186,.163,.206],[1.181,y,2.61*side],oak);
  }
  box(roof,[bay,.14,5.7],[0,3.185,0],oak);
  for(const z of [-1.9,0,1.9])box(roof,[bay,.17,.17],[0,3.04,z],walnut);
  const obstacles=[sortingBench,teaCorner,observatory][index](ground,rear).map(o=>({...o,x:o.x+x}));
  const parts=[ground,rear,front,roof];
  for(const g of parts)batch(g,surface);
  return {parts,obstacles};
}

export function createCourierRoom(){
  const room=makeIslandRoom({courier:true});
  const {scene,shell,points}=room;
  const surface=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.74});
  furnishStarter(room,surface);
  const decor=shopFurniture(room,surface),bays=[];
  const sky=new THREE.DirectionalLight('#ffe2bc',1.19);
  sky.position.set(3,5,-4);
  const sconces=new THREE.PointLight('#ffc479',0,10);
  sconces.position.set(6.79,2.48,.484);
  scene.add(sky,sconces);
  const globe=group(scene,3.129+bay*2.5,1.579,-1.306);
  sphere(globe,[.337,.337,.337],[0,0,0],jade);
  rim(globe,0,0,0,.599,.034,gold);
  for(let i=0;i<3;i++){
    const ring=rim(globe,0,0,0,.41+i*.055,.016,gold);
    ring.rotation.set(i*.85,.5+i*.944,.43);
  }
  sphere(globe,[.091,.091,.091],[.46,.242,0],paper);
  batch(globe,surface);
  let level=0,blockers=[];
  function refresh(delivery){
    level=THREE.MathUtils.clamp(Math.floor(delivery.houseLevel||0),0,3);
    shell.right.position.x=level*bay;
    while(bays.length<level)bays.push(addBay(room,bays.length,surface));
    blockers=[];
    bays.forEach(({parts,obstacles},i)=>{
      for(const part of parts)part.visible=i<level;
      if(i<level)blockers.push(...obstacles);
    });
    globe.visible=level===3;
    for(const id of ['lamp','rug','shelf'])decor[id].visible=!!delivery.furniture?.includes(id);
    if(decor.lamp.visible)blockers.push({x:-.598,z:-2.18,radius:.291});
    if(decor.shelf.visible)blockers.push({x:-2.794,z:1.652,w:.244,d:.725});
    decor.medals.forEach((m,i)=>{m.visible=delivery.delivered>i*3;});
  }
  refresh({});
  return {
    scene,points,refresh,
    canWalk(x,z){return room.canWalk(x,z)&&!blockers.some(o=>hitsObstacle(x,z,o,.226));},
    render(renderer,camera,night,time){
      sky.intensity=night?0:1.21;
      sconces.intensity=night&&level?16:0;
      decor.shade.emissiveIntensity=night?.84:0;
      decor.glow.intensity=night&&decor.lamp.visible?2.06+.06*Math.sin(time*3):0;
      globe.rotation.y=time*.21;
      room.render(renderer,camera,night,time);
    },
  };
}
