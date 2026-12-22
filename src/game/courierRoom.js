import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {box,cylinder,material} from '../models.js';
import {hitsObstacle} from './collision.js';
import {makeIslandRoom} from './skyIslandShelter.js';
import {DECOR_THEMES,DECOR_FURNITURE,normalizeDecor,normalizeFurniturePosition,snapDecorPosition} from '../story/courierDecor.mjs';

const walnut='#593335',oak='#a76540',gold='#dfaa59',paper='#ffedc9',jade='#276067',red='#a33945';
const bay=2.60;
const sharedBed={x:-1.66,z:-.72,w:1.38,d:1.40};
const furnitureOptions=Object.fromEntries(DECOR_FURNITURE.map(item=>[item.id,item]));
const themes=Object.fromEntries(DECOR_THEMES.map(theme=>[theme.id,theme]));
const furnitureLayouts={
  lamp:[
    {x:.25,y:0,z:-2.18,yaw:0},
    {x:2.55,y:0,z:-.78,yaw:0},
  ],
  rug:[
    {x:.18,y:.062,z:.733,yaw:0},
    {x:.63,y:.062,z:-.4,yaw:0},
  ],
  shelf:[
    {x:-2.794,y:0,z:1.652,yaw:Math.PI/2},
    {x:1.84,y:0,z:2.35,yaw:Math.PI},
  ],
};
const furnitureIds=Object.keys(furnitureLayouts);

function furnitureFootprint(id,layout){
  if(id==='lamp')return {x:layout.x,z:layout.z,radius:.302};
  const [width,depth]=id==='rug'?[1.275,.837]:[.744,.3];
  const sideways=Math.abs(Math.sin(layout.yaw))>.5;
  return {x:layout.x,z:layout.z,w:sideways?depth:width,d:sideways?width:depth};
}
function halfExtents(footprint){
  return [footprint.radius??footprint.w,footprint.radius??footprint.d];
}
function footprintOverlap(a,b,margin=.035){
  const dx=Math.abs(a.x-b.x),dz=Math.abs(a.z-b.z);
  if(a.radius!==undefined&&b.radius!==undefined)return Math.hypot(dx,dz)<a.radius+b.radius+margin;
  if(b.radius!==undefined)return footprintOverlap(b,a,margin);
  if(a.radius!==undefined){
    return Math.hypot(Math.max(0,dx-b.w),Math.max(0,dz-b.d))<a.radius+margin;
  }
  return dx<a.w+b.w+margin&&dz<a.d+b.d+margin;
}

function roomRoutesConnected(room,level,blockers){
  // Test the actual walkable floor, not just furniture-to-furniture distance.
  // This preserves routes from the front door to the bed, desk and each bay.
  const goals=[room.points.bed,room.points.desk];
  for(let i=0;i<level;i++)goals.push({x:3.129+bay*(i+.5),z:1.2});
  const pending=new Set(goals);
  const step=.25;
  const minX=Math.ceil(-2.79/step),maxX=Math.floor((2.79+bay*level)/step);
  const minZ=Math.ceil(-2.43/step),maxZ=Math.floor(2.43/step);
  const stride=maxX-minX+1,visited=new Uint8Array(stride*(maxZ-minZ+1));
  const queue=[];
  function add(i,j){
    if(i<minX||i>maxX||j<minZ||j>maxZ)return;
    const key=(j-minZ)*stride+i-minX;
    if(visited[key])return;
    visited[key]=1;
    const x=i*step,z=j*step;
    if(!room.canWalk(x,z)||blockers.some(o=>hitsObstacle(x,z,o,.226)))return;
    queue.push([i,j]);
    for(const goal of pending)if(Math.hypot(x-goal.x,z-goal.z)<.86)pending.delete(goal);
  }
  add(0,9);
  for(let i=0;i<queue.length&&pending.size;i++){
    const [x,z]=queue[i];
    add(x+1,z);add(x-1,z);add(x,z+1);add(x,z-1);
  }
  return pending.size===0;
}

function shadeColor(color,factor){
  return '#'+new THREE.Color(color).multiplyScalar(factor).getHexString();
}
function creamColor(color,amount){
  return '#'+new THREE.Color(color).lerp(new THREE.Color('#fff8e7'),amount).getHexString();
}
function keyRGB(r,g,b){
  return Math.round(r*1e6)+','+Math.round(g*1e6)+','+Math.round(b*1e6);
}
function colorKey(color){return keyRGB(Math.fround(color.r),Math.fround(color.g),Math.fround(color.b));}

// Room themes map the actual materials; the default keeps the original colors.
// Materials in models.js are shared throughout the island, so plain room meshes
// use private clones and merged meshes keep a copy of their original vertex colors.
function starterPalette(id){
  if(id==='wood')return {};
  const t=themes[id];
  const map={};
  const set=(original,result)=>{for(const c of original)map[c]=result;};
  set(['#cfb197'],shadeColor(t.wall,.85));
  set(['#ddc1a1'],shadeColor(t.wall,.94));
  set(['#e4cbaa'],t.wall);
  set(['#dfc39d'],shadeColor(t.wall,.96));
  set(['#6b483b'],shadeColor(t.floor,.55));
  set(['#a87452'],shadeColor(t.floor,.89));
  set(['#b07d59'],t.floor);
  set(['#af8461'],creamColor(t.floor,.24));
  set(['#805d4a','#88654d','#6e4c38','#694536'],shadeColor(t.trim,.70));
  set(['#754a37','#82563f','#936343','#8b5d40','#805a43','#76503a'],t.trim);
  set(['#ac7953','#a77b54','#946d50','#a27757',oak],shadeColor(t.floor,.77));
  set([walnut],t.trim);
  set(['#759487'],t.bed);
  set(['#a2b59b'],creamColor(t.bed,.32));
  set(['#e8c894','#f5deba'],creamColor(t.bed,.76));
  set([jade],t.textile);
  set(['#437e76'],creamColor(t.textile,.14));
  set(['#85574e'],shadeColor(t.textile,.73));
  set(['#b37d5b'],creamColor(t.textile,.12));
  set([red],id==='forest'?'#a86c53':'#82658b');
  return map;
}
function preparePlainTint(root){
  const candidates=new Set([...Object.keys(starterPalette('forest')),...Object.keys(starterPalette('sky'))]);
  const entries=[];
  root.traverse(mesh=>{
    if(!mesh.isMesh||!mesh.material?.color)return;
    const original='#'+mesh.material.color.getHexString();
    if(!candidates.has(original))return;
    mesh.material=mesh.material.clone();
    entries.push({mesh,original});
  });
  return palette=>{
    for(const {mesh,original} of entries)mesh.material.color.set(palette[original]||original);
  };
}
function tintBatches(groups,palette,revision){
  const replacements=new Map(Object.entries(palette).map(([from,to])=>[
    colorKey(new THREE.Color(from)),new THREE.Color(to),
  ]));
  for(const group of groups)group.traverse(mesh=>{
    const attr=mesh.geometry?.getAttribute('color');
    if(!attr||mesh.userData.tintRevision===revision)return;
    const original=mesh.userData.untintedColors??=attr.array.slice();
    for(let i=0;i<original.length;i+=3){
      const replacement=replacements.get(keyRGB(original[i],original[i+1],original[i+2]));
      const r=replacement?replacement.r:original[i];
      const g=replacement?replacement.g:original[i+1];
      const b=replacement?replacement.b:original[i+2];
      attr.array[i]=r;attr.array[i+1]=g;attr.array[i+2]=b;
    }
    attr.needsUpdate=true;
    mesh.userData.tintRevision=revision;
  });
}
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

function makeSharedBeds(scene,surface){
  const lower=group(scene,sharedBed.x,0,sharedBed.z);
  const upper=group(scene,sharedBed.x,1.32,sharedBed.z);
  const support=group(scene,sharedBed.x,0,sharedBed.z);
  lower.name='Courier double bed';
  upper.name='Courier upper double bed';
  support.name='Courier removable bunk frame';

  function furnishBed(bed){
    // A carved wooden frame with two separate soft pillows and a shared quilt.
    box(bed,[2.72,.24,2.73],[0,.32,0],'#754a37');
    box(bed,[2.58,.22,2.58],[0,.54,0],'#f5deba');
    box(bed,[2.61,.14,1.72],[0,.66,.425],'#759487');
    for(const sign of [-1,1]){
      box(bed,[.048,.129,1.69],[sign*1.281,.666,.425],'#a2b59b');
      box(bed,[.025,.015,1.64],[sign*1.25,.739,.425],paper);
      sphere(bed,[.56,.12,.36],[sign*.67,.72,-.58],'#e8c894');
      sphere(bed,[.49,.077,.29],[sign*.67,.775,-.58],'#f5deba');
      for(const z of [-1.29,1.29]){
        box(bed,[.16,.29,.16],[sign*1.25,.145,z],'#754a37');
        const height=z<0?1.16:.66;
        cylinder(bed,.057,.077,height,[sign*1.277,height*.5,z],walnut);
        sphere(bed,[.079,.079,.079],[sign*1.277,height,z],gold);
      }
    }
    box(bed,[2.58,.078,.32],[0,.745,1.04],'#a2b59b');
    for(const z of [.90,1.16])box(bed,[2.53,.013,.021],[0,.791,z],paper);
    for(const x of [-.93,-.46,0,.46,.93]){
      const stitch=box(bed,[.065,.008,.065],[x,.786,1.028],gold);
      stitch.rotation.y=Math.PI/4;
    }
    box(bed,[2.56,.86,.165],[0,.57,-1.29],'#8b5d40');
    box(bed,[2.58,.068,.18],[0,1.033,-1.29],walnut);
    box(bed,[2.35,.025,.016],[0,.976,-1.195],gold);
    for(const x of [-.7,0,.7])star(bed,x,.88,-1.191,.075,gold);
    box(bed,[2.56,.31,.15],[0,.42,1.29],oak);
    box(bed,[2.58,.055,.164],[0,.599,1.29],walnut);
    box(bed,[2.39,.023,.018],[0,.539,1.374],gold);
    batch(bed,surface);
  }
  furnishBed(lower);
  furnishBed(upper);

  // More than two residents share the same nook without blocking the room's
  // walking aisle. The removable frame supports a second double mattress.
  for(const x of [-1.288,1.288])for(const z of [-1.29,1.29]){
    cylinder(support,.051,.067,2.23,[x,1.115,z],walnut);
    sphere(support,[.07,.07,.07],[x,2.23,z],gold);
  }
  for(const z of [.57,1.21])box(support,[.083,1.62,.087],[1.28,.81,z],oak);
  for(let i=0;i<7;i++)box(support,[.104,.055,.66],[1.28,.22+i*.219,.89],gold);
  batch(support,surface);

  function capacity(count){
    const bunk=count>2;
    lower.position.y=bunk?-.18:0;
    upper.visible=support.visible=bunk;
  }
  capacity(2);
  function sleepPosition(index,count=2){
    const total=THREE.MathUtils.clamp(Math.floor(count)||2,1,4);
    const slot=THREE.MathUtils.clamp(Math.floor(index)||0,0,total-1);
    const raised=slot>=2;
    const single=total===1||(raised&&total===3);
    const offset=single?0:(slot%2===0?-.67:.67);
    return {
      x:sharedBed.x+offset,
        y:raised?2.14:.82+(total>2?-.18:0),
        z:sharedBed.z+.80,
      yaw:0,
    };
  }
  return {groups:[lower,upper,support],capacity,sleepPosition};
}

function furnishStarter(room,surface){
  const {scene,shell}=room,back=group(shell.back),floor=group(scene),door=group(shell.front);
  box(back,[6.28,.15,.14],[0,.12,-2.634],oak);
  box(back,[6.28,.13,.15],[0,2.867,-2.625],walnut);
  for(const x of [-3.01,.129,2.95]){
    box(back,[.143,3,.15],[x,1.5,-2.624],walnut);
    for(const y of [.234,2.709])box(back,[.2,.165,.218],[x,y,-2.618],oak);
  }
  // A stitched star hanging above the beds.
  box(back,[1.06,1.37,.043],[-1.41,1.968,-2.66],jade);
  box(back,[1.32,.06,.097],[-1.41,2.648,-2.59],gold);
  for(const x of [-1.886,-.934])box(back,[.022,1.29,.019],[x,1.955,-2.627],gold);
  rim(back,-1.41,1.998,-2.619,.304,.014,gold);
  star(back,-1.41,1.998,-2.605,.387,paper);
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
  const layers=[floor,back,door];
  for(const layer of layers)batch(layer,surface);
  return layers;
}

function shopFurniture(room,surface){
  const lamp=group(room.scene,-.598,0,-2.18);
  lamp.name='云朵台灯';
  cylinder(lamp,.294,.272,.072,[0,.705,0],oak);
  cylinder(lamp,.076,.133,.714,[0,.365,0],walnut);
  cylinder(lamp,.185,.231,.095,[0,.052,0],oak);
  cylinder(lamp,.126,.157,.074,[0,.785,0],gold);
  cylinder(lamp,.028,.053,.281,[0,.929,0],gold);
  batch(lamp,surface);
  const glow=new THREE.PointLight('#ffb869',2.8,3.45);
  glow.position.y=1.326;lamp.add(glow);
  const shade=new THREE.MeshStandardMaterial({color:paper,emissive:'#ffbf64'});
  const cloudShade=group(lamp);
  for(const [x,y,r] of [[-.147,1.115,.11],[0,1.164,.16],[.155,1.132,.112]]){
    sphere(cloudShade,[r,r,r],[x,y,0],paper).material=shade;
  }
  const roseShade=group(lamp);
  // Rounded blush shade with a pleated gold hem.
  cylinder(roseShade,.112,.298,.289,[0,1.18,0],paper).material=shade;
  cylinder(roseShade,.147,.147,.026,[0,1.327,0],gold);
  const roseHem=rim(roseShade,0,1.035,0,.294,.017,gold);
  roseHem.rotation.x=Math.PI/2;
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    sphere(roseShade,[.026,.065,.026],[Math.cos(a)*.27,1.04,Math.sin(a)*.27],gold);
  }
  const nightShade=group(lamp);
  sphere(nightShade,[.222,.208,.222],[0,1.19,0],paper).material=shade;
  for(const y of [1.04,1.34]){
    const band=rim(nightShade,0,y,0,.159,.019,gold);
    band.rotation.x=Math.PI/2;
  }
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2;
    sphere(nightShade,[.017,.183,.017],[Math.cos(a)*.218,1.19,Math.sin(a)*.218],gold);
  }
  sphere(nightShade,[.068,.068,.068],[0,1.445,0],gold);
  const lampShades=[cloudShade,roseShade,nightShade];
  const rug=group(room.scene,.18,.062,.733);
  rug.name='星星地毯';
  box(rug,[2.383,.009,1.659],[0,0,0],jade);
  for(const s of [-1,1]){
    box(rug,[2.261,.005,.025],[0,.006,s*.756],gold);
    box(rug,[.025,.005,1.532],[s*1.122,.006,0],gold);
    for(let i=-8;i<=8;i++)box(rug,[.092,.009,.037],[s*1.224,0,i*.09],paper);
    for(const z of [-.56,.56])box(rug,[.1,.009,.1],[s*.93,.01,z],gold).rotation.y=Math.PI/4;
  }
  batch(rug,surface);
  const starPattern=group(rug);
  rim(starPattern,0,.014,0,.424,.014,gold).rotation.x=Math.PI/2;
  for(let i=0;i<4;i++)box(starPattern,[.072,.01,i%2?.69:1.092],[0,.013,0],paper).rotation.y=i*Math.PI/4;
  batch(starPattern,surface);
  const rosePattern=group(rug);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    sphere(rosePattern,[.104,.008,.197],[Math.sin(a)*.17,.018,Math.cos(a)*.17],paper).rotation.y=a;
  }
  cylinder(rosePattern,.09,.09,.016,[0,.017,0],gold);
  for(const x of [-.63,.63]){
    sphere(rosePattern,[.13,.008,.062],[x,.017,.11],'#e8d4c1').rotation.y=-x*1.1;
    sphere(rosePattern,[.13,.008,.062],[x,.017,-.11],'#e8d4c1').rotation.y=x*1.1;
  }
  batch(rosePattern,surface);
  const moonPattern=group(rug);
  const crescent=new THREE.Shape().moveTo(.18,.32)
    .quadraticCurveTo(-.25,.42,-.34,0)
    .quadraticCurveTo(-.34,-.37,.12,-.34)
    .quadraticCurveTo(-.09,-.16,-.02,.08)
    .quadraticCurveTo(.035,.244,.18,.32);
  const moon=new THREE.Mesh(new THREE.ShapeGeometry(crescent),material(paper));
  moon.rotation.x=-Math.PI/2;moon.position.y=.018;moonPattern.add(moon);
  for(const [x,z,r] of [[.29,.2,.14],[.47,-.18,.105],[-.55,-.19,.09],[-.61,.31,.11]]){
    for(let i=0;i<2;i++)box(moonPattern,[.029,.008,r],[x,.018,z],gold).rotation.y=i*Math.PI/2;
  }
  // Shape geometry is indexed differently from the box geometry and is kept separate.
  const rugPatterns=[starPattern,rosePattern,moonPattern];
  const shelf=group(room.scene,-2.794,0,1.652);
  shelf.name='包裹置物架';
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
  const shelfOriginal=group(shelf);
  const shelfRose=group(shelf);
  box(shelfRose,[1.483,.086,.506],[0,1.947,0],'#f3dfc7');
  for(const s of [-1,1]){
    sphere(shelfRose,[.084,.093,.084],[s*.61,2.023,.02],gold);
    box(shelfRose,[.041,.34,.054],[s*.625,.82,.249],gold);
  }
  sphere(shelfRose,[.093,.058,.035],[-.11,1.925,.29],'#bc667a').rotation.z=-.43;
  sphere(shelfRose,[.093,.058,.035],[.11,1.925,.29],'#bc667a').rotation.z=.43;
  sphere(shelfRose,[.052,.052,.043],[0,1.925,.29],gold);
  batch(shelfRose,surface);
  const shelfNight=group(shelf);
  box(shelfNight,[1.48,.082,.5],[0,1.947,0],gold);
  for(const s of [-1,1]){
    box(shelfNight,[.036,1.66,.045],[s*.655,1.02,.246],gold);
    star(shelfNight,s*.5,2.015,.23,.095,paper);
  }
  batch(shelfNight,surface);
  const shelfTrim=[shelfOriginal,shelfRose,shelfNight];
  return {lamp,shade,glow,shelf,rug,medals,lampShades,rugPatterns,shelfTrim};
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

function furniturePalette(id,style){
  if(style===0)return {};
  const color=furnitureOptions[id].swatches[style];
  if(id==='rug')return {[jade]:color};
  if(id==='lamp'){
    return {
      [oak]:shadeColor(color,.65),[walnut]:shadeColor(color,.4),
    };
  }
  return {
    [oak]:color,[walnut]:shadeColor(color,.39),
    [jade]:shadeColor(color,.68),'#e5a04e':creamColor(color,.42),
  };
}

export function createCourierRoom(){
  const room=makeIslandRoom({courier:true,bedLayout:sharedBed});
  const {scene,shell,points}=room;
  const surface=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.74});
  const tintPlain=preparePlainTint(scene);
  const beds=makeSharedBeds(scene,surface);
  const starter=furnishStarter(room,surface);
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
  let level=0,blockers=[],fixedBlockers=[],activeTheme;
  let owned=new Set(),placed=new Set(),layouts={};
  const ghostMaterial=new THREE.MeshBasicMaterial({color:'#8ad99b',transparent:true,opacity:.53,depthWrite:false});
  const markerMaterial=new THREE.MeshBasicMaterial({color:'#8ad99b',transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide});
  const marker=new THREE.Mesh(new THREE.PlaneGeometry(1,1),markerMaterial);
  marker.rotation.x=-Math.PI/2;
  marker.visible=false;
  scene.add(marker);
  let ghost,ghostId;

  function selectedLayout(id,item){
    const preset=furnitureLayouts[id][item.slot];
    return item.position?{...preset,...item.position}:preset;
  }
  function canFit(id,layout,custom=true){
    if(!owned.has(id)||!layout)return false;
    const footprint=furnitureFootprint(id,layout);
    const [halfWidth,halfDepth]=halfExtents(footprint);
    if(custom){
      if(layout.x-halfWidth< -3.035||layout.x+halfWidth>3.035+level*bay||Math.abs(layout.z)+halfDepth>2.66)return false;
      if([...room.furniture,...fixedBlockers].some(o=>footprintOverlap(footprint,o)))return false;
    }
    const others=[...placed].filter(other=>other!==id).map(other=>({
      id:other,footprint:furnitureFootprint(other,layouts[other]),
    }));
    if(others.some(other=>footprintOverlap(footprint,other.footprint)))return false;
    if(id==='rug')return true;
    // A floor rug is walkable. Solid furniture must leave the doorway and
    // a continuous path to the main interaction spots and unlocked bays.
    const entrance={x:0,z:2.1,w:.76,d:.52};
    if(footprintOverlap(footprint,entrance))return false;
    const solid=[...fixedBlockers,...others.filter(other=>other.id!=='rug').map(other=>other.footprint),footprint];
    return roomRoutesConnected(room,level,solid);
  }
  function clearPlacementPreview(){
    marker.visible=false;
    if(ghost)ghost.removeFromParent();
    ghost=null;ghostId=null;
  }
  function makeGhost(source){
    const result=source.isMesh?new THREE.Mesh(source.geometry,ghostMaterial):new THREE.Group();
    result.position.copy(source.position);
    result.quaternion.copy(source.quaternion);
    result.scale.copy(source.scale);
    for(const child of source.children){
      if(child.visible&&(child.isMesh||child.isGroup))result.add(makeGhost(child));
    }
    return result;
  }
  function previewPlacement(id,x,z,yaw){
    if(!owned.has(id)||!Number.isFinite(x)||!Number.isFinite(z)){
      clearPlacementPreview();return null;
    }
    const candidate=snapDecorPosition(x,z,yaw??layouts[id].yaw);
    const layout={...layouts[id],...candidate};
    const valid=!!normalizeFurniturePosition(candidate,level)&&canFit(id,layout);
    if(ghostId!==id){
      clearPlacementPreview();
      ghost=makeGhost(decor[id]);ghostId=id;
      scene.add(ghost);
    }
    ghost.position.set(candidate.x,layout.y,candidate.z);
    ghost.rotation.y=candidate.yaw;
    ghost.visible=Math.abs(candidate.x)<30&&Math.abs(candidate.z)<20;
    const color=valid?'#8ad99b':'#ff735d';
    ghostMaterial.color.set(color);markerMaterial.color.set(color);
    const [w,d]=halfExtents(furnitureFootprint(id,layout));
    marker.position.set(candidate.x,.081,candidate.z);
    marker.scale.set(w*2+.08,d*2+.08,1);
    marker.visible=ghost.visible;
    return {...candidate,valid};
  }
  function pickFurniture(raycaster){
    scene.updateMatrixWorld(true);
    const meshes=[];
    scene.traverseVisible(object=>{
      if(object.isMesh&&object!==marker&&object.material?.visible!==false)meshes.push(object);
    });
    const hit=raycaster.intersectObjects(meshes,false)[0];
    for(let object=hit?.object;object;object=object.parent){
      const id=furnitureIds.find(key=>decor[key]===object);
      if(id&&placed.has(id))return id;
    }
    return null;
  }
  function canApplyFurnitureOption(id,field,value){
    if(!owned.has(id))return false;
    if(field==='slot')return canFit(id,furnitureLayouts[id][value],false);
    if(field==='placed'&&value)return canFit(id,layouts[id],!!layouts[id].custom);
    return true;
  }
  const nest={x:-1.81,z:1.214,radius:.416};
  function refresh(delivery,rawDecor){
    level=THREE.MathUtils.clamp(Math.floor(delivery.houseLevel||0),0,3);
    const decoration=normalizeDecor(rawDecor,delivery.furniture||[],level);
    owned=new Set(delivery.furniture||[]);
    shell.right.position.x=level*bay;
    while(bays.length<level)bays.push(addBay(room,bays.length,surface));
    fixedBlockers=[];
    bays.forEach(({parts,obstacles},i)=>{
      for(const part of parts)part.visible=i<level;
      if(i<level)fixedBlockers.push(...obstacles);
    });
    layouts=Object.fromEntries(furnitureIds.map(id=>{
      const item=decoration.furniture[id];
      return [id,{...selectedLayout(id,item),custom:!!item.position}];
    }));
    // Keep custom arrangements if an item is purchased after its default slot
    // was occupied. A conflicting piece remains owned in the furniture bag.
    placed=new Set();
    const placementOrder=[...furnitureIds].sort((a,b)=>Number(layouts[b].custom)-Number(layouts[a].custom));
    for(const id of placementOrder){
      const item=decoration.furniture[id];
      if(!owned.has(id)||!item.placed)continue;
      if(canFit(id,layouts[id],layouts[id].custom))placed.add(id);
      else item.placed=false;
    }
    blockers=[...fixedBlockers,...[...placed].filter(id=>id!=='rug').map(id=>furnitureFootprint(id,layouts[id]))];
    // Find space at the foot of the bed without moving previously placed furniture.
    // A personal companion must never change the shared furniture layout.
    const places=[[-1.81,1.214],[-1.49,1.235],[-1.81,1.77],[-1.25,1.89],[-1.87,2.168],[-.61,1.214]];
    const free=places.find(([x,z])=>!blockers.some(o=>footprintOverlap({x,z,radius:nest.radius},o)));
    [nest.x,nest.z]=free??places[0];
    if(delivery.pet)blockers.push(nest);
    globe.visible=level===3;
    const theme=decoration.theme,palette=starterPalette(theme);
    if(activeTheme!==theme){
      tintPlain(palette);
      activeTheme=theme;
    }
    tintBatches([...starter,...beds.groups,globe,...bays.flatMap(b=>b.parts)],palette,'theme:'+theme);
    for(const id of furnitureIds){
      const item=decoration.furniture[id];
      const object=decor[id],layout=layouts[id];
      object.visible=placed.has(id);
      object.position.set(layout.x,layout.y,layout.z);
      object.rotation.y=layout.yaw;
      object.userData.decorStyle=item.style;
      object.userData.decorSlot=item.slot;
      tintBatches([object],furniturePalette(id,item.style),'furniture:'+id+':'+item.style);
    }
    if(room.starterRug)room.starterRug.visible=!owned.has('rug');
    const lampStyle=decoration.furniture.lamp.style;
    for(const [index,shadeGroup] of decor.lampShades.entries())shadeGroup.visible=index===lampStyle;
    decor.shade.color.set(furnitureOptions.lamp.swatches[lampStyle]);
    decor.shade.emissive.set(['#ffbf64','#ef9e8e','#a3c9fc'][lampStyle]);
    decor.glow.color.set(['#ffb869','#ffc0a8','#c8ddff'][lampStyle]);
    for(const [index,pattern] of decor.rugPatterns.entries())pattern.visible=index===decoration.furniture.rug.style;
    for(const [index,trim] of decor.shelfTrim.entries())trim.visible=index===decoration.furniture.shelf.style;
    decor.medals.forEach((m,i)=>{m.visible=delivery.delivered>i*3;});
    return decoration;
  }
  refresh({});
  return {
    scene,points,nest,refresh,get level(){return level;},
    setSleepingCapacity:beds.capacity,sleepPosition:beds.sleepPosition,
    canWalk(x,z){return room.canWalk(x,z)&&!blockers.some(o=>hitsObstacle(x,z,o,.226));},
    getFurniturePlacement(id){
      const layout=layouts[id];
      return layout?{x:layout.x,z:layout.z,yaw:layout.yaw}:null;
    },
    canPlaceFurniture(id,x,z,yaw=layouts[id]?.yaw){
      const candidate=normalizeFurniturePosition({x,z,yaw},level);
      return !!candidate&&canFit(id,candidate);
    },
    canApplyFurnitureOption,previewPlacement,clearPlacementPreview,pickFurniture,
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
