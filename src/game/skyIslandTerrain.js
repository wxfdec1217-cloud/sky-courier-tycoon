import * as THREE from 'three';
import {createNoise, marchingTetrahedra, taubinSmooth, smax} from './vendor/rock-cliff-lab/landscaping-field.mjs';
import {makeSkyIslandMeadow} from './skyIslandMeadow.js';

export const islandGate = {x: 0, z: 3.65, width: 2.2};
export const islandCottage = {z: -2.82, scale: .99};
const cottageRatio=islandCottage.scale/.9;
export const cottageWalls=[
  {x:.26,z:-.60,w:1.47,d:1.39},
  {x:1.99,z:-.24,w:.96,d:1.1},
].map(({x,z,w,d})=>({
  x:x*cottageRatio,z:islandCottage.z+z*cottageRatio,
  w:w*cottageRatio,d:d*cottageRatio,ellipse:true,
}));
export const soilCells = Array.from({length: 9}, (_, index) => ({
  x: -5.15 + index % 3 * .86,
  z: 1.98 - Math.floor(index / 3) * .86,
  stage: 0,
}));
export const farmBounds = {left: -5.58, right: -3, back: -.17, front: 2.41};
const middleZ = -.52, radiusX = 9.5, radiusZ = 8.72;
const grassColors = ['#718e51', '#a4b567', '#c3ca7b'].map(hex => new THREE.Color(hex));
const pathColor = new THREE.Color('#d6b18a');
const dirtColor = new THREE.Color('#785035');
const tau = Math.PI * 2;
const path = new THREE.CatmullRomCurve3([
  [-6.9, 4.45], [-5, 5.6], [-1.8, 6.15], [1.7, 6.08], [5.1, 5.1], [7, 3], [7.15, .6], [6.2, -.77],
].map(([x,z]) => new THREE.Vector3(x,0,z))).getPoints(30);
const entrance = new THREE.CatmullRomCurve3([
  [0,-1.12], [-.08,.38], [-.26, 1.7], [.23, 2.65], [0, 3.65], [.02, 4.8], [.02, 6.15],
].map(([x,z]) => new THREE.Vector3(x,0,z))).getPoints(18);

function edge(a) {return 1 + .035 * Math.sin(a * 3 + .8) + .026 * Math.cos(a * 5 - .4);}
export function islandRadius(x,z) {
  const u=x/radiusX,v=(z-middleZ)/radiusZ;
  return Math.hypot(u,v)/edge(Math.atan2(v,u));
}
export function insideIsland(x,z) {return islandRadius(x,z) < .965;}
function nearestPath(x,z,points) {
  let distance=Infinity;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=THREE.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
    distance=Math.min(distance,(x-a.x-dx*t)**2+(z-a.z-dz*t)**2);
  }
  return Math.sqrt(distance);
}
function road(x,z) {return Math.min(nearestPath(x,z,path)-.72,nearestPath(x,z,entrance)-.53);}
function roadShoulder(x,z) {
  return road(x,z)+.14*Math.sin(x*3.8+Math.sin(z*3.3)*1.1)+.055*Math.cos(x*11-z*9);
}
function soilCellAt(x,z){
  if(x<farmBounds.left||x>=farmBounds.right||z<farmBounds.back||z>=farmBounds.front)return null;
  return soilCells[(2-Math.floor((z-farmBounds.back)/.86))*3+Math.floor((x-farmBounds.left)/.86)];
}
function cutAt(x,z,cell){
  if(!cell?.stage)return 0;
  const dx=(x-cell.x)/(.37+.026*Math.sin(z*22)),dz=(z-cell.z)/(.34+.028*Math.sin(x*21));
  return 1-THREE.MathUtils.smoothstep(Math.hypot(dx,dz),.67,1);
}
function baseHeight(x,z){
  const center=.035*Math.sin(x*.66+z*.46)+.028*Math.sin(z*1.15-x*.4);
  return center+.32*Math.exp(-((x-6)**2+(z+3)**2)/12)-.19*THREE.MathUtils.smoothstep(islandRadius(x,z),.75,1);
}
export function islandHeight(x,z) {return baseHeight(x,z)-.115*cutAt(x,z,soilCellAt(x,z));}

function terrainMesh(parent){
  const segments=224,rings=142,positions=[0,0,middleZ],indices=[],roadWeights=[],baseColors=[];
  const color=new THREE.Color();
  for(let ring=1;ring<=rings;ring++)for(let i=0;i<segments;i++){
    const a=tau*i/segments,r=edge(a)*ring/rings;
    positions.push(Math.cos(a)*r*radiusX,0,middleZ+Math.sin(a)*r*radiusZ);
    const vertex=1+(ring-1)*segments+i,next=1+(ring-1)*segments+(i+1)%segments;
    if(ring===1)indices.push(0,next,vertex);
    else indices.push(vertex-segments,next,vertex,vertex-segments,next-segments,next);
  }
  const colors=new Float32Array(positions.length);
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i],z=positions[i+2],organic=.52+.24*Math.sin(x*.66+Math.cos(z*.41)*1.8)+.15*Math.sin(z*.84+x*.13);
    color.copy(grassColors[0]).lerp(grassColors[1],organic).lerp(grassColors[2],(.5+.5*Math.sin(x*1.9-z*1.45))*.14);
    color.multiplyScalar(.96+.04*Math.cos(x*31+z*23)*Math.sin(z*27-x*11));
    baseColors.push(color.r,color.g,color.b);
    roadWeights.push(1-THREE.MathUtils.smoothstep(roadShoulder(x,z),-.20,.19));
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  geometry.setIndex(indices);
  const ground=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96}));
  ground.name='Walkable island with cultivable ground';
  ground.receiveShadow=true;
  parent.add(ground);
  function refresh(){
    const p=geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),cut=cutAt(x,z,soilCellAt(x,z));
      const furrow=.014*Math.cos((z+.034*Math.sin(x*12))*39)*cut;
      p.setY(i,baseHeight(x,z)-.115*cut+furrow);
      color.fromArray(baseColors,i*3).lerp(pathColor,roadWeights[i]);
      if(cut)color.lerp(dirtColor,THREE.MathUtils.smoothstep(cut,.05,.69)).multiplyScalar(1+furrow*6);
      color.toArray(colors,i*3);
    }
    p.needsUpdate=geometry.attributes.color.needsUpdate=true;
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
  }
  refresh();
  return {ground,refresh};
}

// Rock & Cliff Lab (MIT, Max Liebscher) extracts our custom island field.
export function makeIslandRockGeometry(){
  const cell=.18,originX=-10.6,originY=-7.5,originZ=-10.6;
  const nx=120,ny=47,nz=113,values=new Float32Array(nx*ny*nz);
  const noise=createNoise(6308);
  const column=new Float32Array(nx*nz*3);
  for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){
    const x=originX+i*cell,z=originZ+k*cell,o=(i+k*nx)*3;
    column[o]=islandRadius(x,z);
    column[o+1]=baseHeight(x,z)-.025-.19*(1-THREE.MathUtils.smoothstep(column[o],.72,.98));
    column[o+2]=Math.atan2((z-middleZ)/radiusZ,x/radiusX);
  }
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const x=originX+i*cell,y=originY+j*cell,z=originZ+k*cell,o=(i+k*nx)*3;
    const r=column[o],cap=column[o+1],a=column[o+2];
    const depth=Math.max(0,cap-y);
    const roundness=Math.sqrt(Math.max(.004,1-(depth/6.75)**2));
    const rim=.999-.04*THREE.MathUtils.smoothstep(depth,.03,.88);
    const relief=THREE.MathUtils.smoothstep(depth,.15,1.33);
    const lobe=.032*Math.sin(a*15+depth*.44)+.022*Math.sin(a*23-depth*.51);
    const fracture=noise.fbm3(x*.49,y*.41,z*.49,3)*.056;
    const side=(r-roundness*rim-relief*(lobe+fracture))*7;
    const bottom=-6.8-y+noise.fbm2(x*.32,z*.32,2)*.30;
    values[(k*ny+j)*nx+i]=smax(Math.max(y-cap,bottom),side,.14);
  }
  const {positions,indices}=marchingTetrahedra({nx,ny,nz,originX,originY,originZ,cell,values});
  const vertices=taubinSmooth(positions,indices,1);
  const colors=[];
  const color=new THREE.Color(),stone=new THREE.Color('#b69b82'),shade=new THREE.Color('#857381'),sod=new THREE.Color('#759551');
  for(let i=0;i<vertices.length;i+=3){
    const x=vertices[i],y=vertices[i+1],z=vertices[i+2],depth=baseHeight(x,z)-y;
    const grain=noise.fbm3(x*.85,y*.75,z*.85,3);
    const seam=THREE.MathUtils.smoothstep(Math.abs(grain+.06*Math.sin(y*1.5)),.025,.12);
    color.copy(stone).lerp(shade,THREE.MathUtils.clamp(depth*.057+(1-seam)*.14,0,.65));
    color.multiplyScalar(1+grain*.23);
    color.lerp(sod,1-THREE.MathUtils.smoothstep(depth,.04,.39+grain*.15));
    colors.push(color.r,color.g,color.b);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function rockFace(parent){
  const rock=new THREE.Mesh(makeIslandRockGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96}));
  rock.name='Closed sculpted island bedrock';
  rock.castShadow=rock.receiveShadow=true;
  parent.add(rock);
}

function pavePaths(parent){
  const positions=[],indices=[],colors=[],count=9;
  const noise=createNoise(933);
  const random=noise.random;
  const palette=['#e0b98c','#d9aa7c','#e8c69c','#cfa176'].map(hex=>new THREE.Color(hex));
  for(let z=-1.4;z<7;z+=.39)for(let x=-7.4;x<7.8;x+=.44){
    const px=x+(random()-.5)*.23+Math.round(z/.39)%2*.13,pz=z+(random()-.5)*.15;
    const inner=nearestPath(px,pz,entrance)<.52;
    const edge=road(px,pz);
    if(edge>-.19||random()>(inner?.93:.78))continue;
    const width=.16+random()*.085,length=.125+random()*.062;
    const yaw=random()*Math.PI,cos=Math.cos(yaw),sin=Math.sin(yaw);
    const first=positions.length/3,color=palette[Math.floor(random()*palette.length)];
    const outline=Array.from({length:count},()=>.86+random()*.25);
    for(const [rim,rise,tint] of [[1,-.006,.87],[.93,.014,1],[.52,.017,1.02]]){
      for(let i=0;i<count;i++){
        const angle=i/count*tau,u=Math.cos(angle)*width*rim*outline[i],v=Math.sin(angle)*length*rim*outline[i];
        const ax=px+u*cos-v*sin,az=pz+u*sin+v*cos;
        positions.push(ax,baseHeight(ax,az)+rise,az);
        colors.push(color.r*tint,color.g*tint,color.b*tint);
      }
    }
    for(let i=0;i<count;i++){
      const next=(i+1)%count;
      for(const ring of [0,1]){
        const a=first+ring*count+i,b=first+ring*count+next;
        indices.push(a,a+count,b,b,a+count,b+count);
      }
      if(i>=1&&i<count-1)indices.push(first+count*2,first+count*2+i+1,first+count*2+i);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const stones=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.94}));
  stones.name='Shallow irregular sandstone paving';
  stones.receiveShadow=true;
  parent.add(stones);
}

export function makeIslandTerrain(parent){
  const turf=terrainMesh(parent);
  rockFace(parent);
  pavePaths(parent);
  const plants=makeSkyIslandMeadow(parent,{
    height:baseHeight,bounds:[-10,10,-9.95,8.6],
    coverage(x,z){
      if(islandRadius(x,z)>.992)return 0;
      const wallClearance=Math.min(...cottageWalls.map(wall=>
        (Math.hypot((x-wall.x)/wall.w,(z-wall.z)/wall.d)-1)*Math.min(wall.w,wall.d)));
      // Tuck the grass under the stone skirt. The walking clearance is wider
      // than the visible wall, especially at the base of the smaller cottage.
      const wallWeight=THREE.MathUtils.smoothstep(wallClearance,-.42,-.12);
      return wallWeight*THREE.MathUtils.smoothstep(roadShoulder(x,z),-.28,.29)*(soilCellAt(x,z)?.7:1);
    },
    canPlantFlowers:(x,z)=>!soilCellAt(x,z)&&islandRadius(x,z)<.94,
    soilCut:(x,z)=>cutAt(x,z,soilCellAt(x,z))>.08,
  });
  return {ground:turf.ground,ready:plants.ready,refresh(){turf.refresh();plants.refresh();},update:plants.update,soilCellAt};
}
