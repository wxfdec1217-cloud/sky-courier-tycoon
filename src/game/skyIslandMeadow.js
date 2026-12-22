// WebGL adaptation of dedekpo/stylized-scene. See vendor/stylized-meadow/LICENSE.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {prepareFlowerGeometry} from './vendor/stylized-meadow/flower-geometry';
import bladesUrl from './vendor/stylized-meadow/grass-blades-up.glb?url&inline';
import flowersUrl from './vendor/stylized-meadow/flowers.glb?url&inline';
import alphaUrl from './vendor/stylized-meadow/flowers-alpha.png?inline';
import colorUrl from './vendor/stylized-meadow/flowers-color.png?inline';
import noiseUrl from './vendor/stylized-meadow/perlin.webp?inline';

export function islandWindMaterial(time,player,noise,height,flowers=false,atlas=null,soil=null,blades){
  const material=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.85,
    ...(flowers?{map:atlas,alphaTest:.5,alphaToCoverage:true}:{})});
  material.onBeforeCompile=shader=>{
    shader.uniforms.meadowTime=time;
    shader.uniforms.meadowPlayer=player;
    shader.uniforms.gustNoise={value:noise};
    if(soil)shader.uniforms.workedSoil=soil;
    if(flowers)shader.uniforms.petalMask={value:atlas.userData.alpha};
    shader.vertexShader=`
      uniform float meadowTime;
      uniform vec3 meadowPlayer;
      uniform sampler2D gustNoise;
      ${soil?"uniform vec2 workedSoil[6];":""}
      varying float bladeHeight;
      varying vec2 meadowOrigin;
      ${flowers?'attribute vec4 aCellBase; varying vec2 petalCell;':''}
    `+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      meadowOrigin=instanceMatrix[3].xz;
      float phase=fract(sin(dot(meadowOrigin,vec2(17.73,43.21)))*43758.5453)*6.283185;
      float angle=.785398+sin(meadowTime*1.62+phase)*.112;
      vec2 windDir=vec2(cos(angle),sin(angle));
      float along=dot(meadowOrigin,windDir);
      float gustPhase=along*.5-meadowTime*1.62+(texture2D(gustNoise,meadowOrigin*.03).r-.5)*3.;
      float gust=pow(sin(gustPhase)*.5+.5,1.6);
      float chop=sin(along*1.35-meadowTime*3.51+phase)*.5+.5;
      float phi=clamp(${flowers?'.45':'1.08'}*(.25+.85*gust+.18*chop)*(.65+.7*phase/6.283185),.001,1.45);
      bladeHeight=clamp(position.y/${height.toFixed(6)},0.,1.);
      float t=bladeHeight;
      float arc=phi*t;
      vec2 bend=windDir*(1.-cos(arc))/phi;
      bend+=vec2(-windDir.y,windDir.x)*sin(meadowTime*10.+phase*3.+along*.8)*.035*smoothstep(.55,1.,t);
      vec2 away=meadowOrigin-meadowPlayer.xz;
      bend+=normalize(away+vec2(.0001))*(1.-smoothstep(.12,.74,length(away)))*t*t*.26;
      vec2 xAxis=normalize(instanceMatrix[0].xz+vec2(.000001,0.));
      vec2 zAxis=normalize(instanceMatrix[2].xz+vec2(0.,.000001));
      transformed.xz+=vec2(dot(bend,xAxis),dot(bend,zAxis))*${height.toFixed(6)};
      transformed.y+=(sin(arc)/phi-t)*${height.toFixed(6)};
      ${soil?'for(int i=0;i<6;i++){if(distance(meadowOrigin,workedSoil[i])<.27)transformed=vec3(0.); }':''}
      // Reduce the blades progressively before the distant patch is culled.
      float grassDistance=length((modelViewMatrix*instanceMatrix[3]).xyz);
      transformed*=1.-smoothstep(49.,77.,grassDistance);
      ${flowers?'petalCell=aCellBase.xy;':''}
    `);
    shader.fragmentShader=`
      varying float bladeHeight;
      varying vec2 meadowOrigin;
      uniform sampler2D gustNoise;
      ${flowers?'uniform sampler2D petalMask; varying vec2 petalCell;':''}
    `+shader.fragmentShader;
    if(flowers){
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 flowerUV=clamp(vMapUv,petalCell+vec2(.003),petalCell+vec2(.497));
        vec2 cellUV=(vMapUv-petalCell)*2.;
        float inCell=step(0.,cellUV.x)*step(cellUV.x,1.)*step(0.,cellUV.y)*step(cellUV.y,1.);
        diffuseColor.rgb*=texture2D(map,flowerUV).rgb;
        diffuseColor.a*=texture2D(petalMask,flowerUV).r*inCell;
      `);
    }else{
      Object.assign(shader.uniforms,{
        meadowRoot:{value:new THREE.Color(blades?.[0]??'#76a25a')},meadowTip:{value:new THREE.Color(blades?.[1]??'#a6c75c')},
        meadowRootB:{value:new THREE.Color(blades?.[2]??'#89a34d')},meadowTipB:{value:new THREE.Color(blades?.[3]??'#cdd46c')},
      });
      shader.fragmentShader='uniform vec3 meadowRoot, meadowTip, meadowRootB, meadowTipB;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        float meadowPatchNoise=texture2D(gustNoise,meadowOrigin*.08+vec2(.21,.36)).r;
        float macro=texture2D(gustNoise,meadowOrigin*.022+vec2(.59,.21)).r;
        vec3 first=mix(meadowRoot,meadowTip,bladeHeight);
        vec3 second=mix(meadowRootB,meadowTipB,bladeHeight);
        float contact=mix(.33,1.,smoothstep(.05,.6,bladeHeight));
        diffuseColor.rgb*=mix(first,second,smoothstep(.2,.76,meadowPatchNoise))*(.78+macro*.43)*contact;
      `);
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);
        normal=normalize(mix(normal,up,.73));
      `);
    }
  };
  material.customProgramCacheKey=()=>flowers?'stylized-scene-flower':'stylized-scene-grass-'+Boolean(soil);
  return material;
}

export async function loadIslandGrass(){
  const [blades,noise]=await Promise.all([new GLTFLoader().loadAsync(bladesUrl),new THREE.TextureLoader().loadAsync(noiseUrl)]);
  noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
  let geometry;
  blades.scene.traverse(node=>{if(node.isMesh&&!geometry)geometry=node.geometry;});
  geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox;
  const height=max.y-min.y;
  geometry.translate(0,-min.y,0).scale(.78,1,1);
  return {geometry,noise,height};
}

// Each island needs its own wind uniforms and instance transforms, but the
// meshes and textures can be decoded once for the entire archipelago.
let sharedMeadow;
function meadowAssets(){
  if(sharedMeadow)return sharedMeadow;
  const loader=new GLTFLoader(),textures=new THREE.TextureLoader();
  sharedMeadow=Promise.all([
    loadIslandGrass(),loader.loadAsync(flowersUrl),
    textures.loadAsync(colorUrl),textures.loadAsync(alphaUrl),
  ]).then(([grass,flowers,atlas,alpha])=>{
    atlas.colorSpace=THREE.SRGBColorSpace;
    atlas.userData.alpha=alpha;
    const flower=prepareFlowerGeometry(flowers.scene);
    if(!flower.geometry)throw new Error('Missing flowers mesh');
    return {grass,flower,atlas};
  }).catch(error=>{sharedMeadow=null;throw error;});
  return sharedMeadow;
}

export function makeSkyIslandMeadow(parent,{height,coverage,canPlantFlowers,soilCut,bounds=[-10,10,-6.2,8.6],spacing=.091,flowerChance=.012,fixed=false,blades}){
  const time={value:0},player={value:new THREE.Vector3(90,0,90)},dummy=new THREE.Object3D();
  const grassSites=[],flowerSites=[];
  let seed=113;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const [minX,maxX,minZ,maxZ]=bounds;
  for(let x=minX;x<maxX;x+=spacing)for(let z=minZ;z<maxZ;z+=spacing){
    const px=x+random()*spacing,pz=z+random()*spacing,weight=coverage(px,pz);
    if(weight<=0||random()>weight)continue;
    const yaw=random()*Math.PI*2,clump=.5+.5*Math.sin(px*.81+Math.cos(pz*.57)*1.4);
    const scale=(.122+random()*.076)*THREE.MathUtils.smoothstep(weight,.02,.9);
    const scatter=Math.sin(px*119.7+pz*237.1)*43758.5453;
    if(scatter-Math.floor(scatter)<.88)
      grassSites.push({x:px,z:pz,yaw,scale,heightScale:scale*(.76+clump*.45)});
    if(weight>.85&&random()<flowerChance&&canPlantFlowers(px,pz)&&Math.sin(px*1.23+Math.cos(pz*1.3)*1.6)>-.31){
      flowerSites.push({x:px,z:pz,yaw,scale:.51+random()*.39});
    }
  }
  const batches=[];
  // Keep the home patch mutable for farming. Static streets and larger islands
  // can cull blades behind the camera without thinning out the visible grass.
  function patches(sites){
    if(!fixed||sites.length<6000)return [sites];
    const cells=new Map();
    for(const site of sites){
      const id=Math.floor(site.x/6.5)+','+Math.floor(site.z/6.5);
      if(!cells.has(id))cells.set(id,[]);
      cells.get(id).push(site);
    }
    return cells.values();
  }
  function refresh(){
    for(const {mesh,sites} of batches){
      sites.forEach(({x,z,yaw,scale,heightScale=scale},i)=>{
        dummy.position.set(x,height(x,z)+.003,z);
        dummy.rotation.y=yaw;
        if(soilCut(x,z))dummy.scale.setScalar(0.00001);
        else dummy.scale.set(scale,heightScale,scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i,dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();
      if(fixed)mesh.boundingSphere.radius+=.37;
    }
  }
  const ready=meadowAssets().then(({grass,flower,atlas})=>{
    const pairs=[
      [grass.geometry,islandWindMaterial(time,player,grass.noise,grass.height,false,null,null,blades),grassSites,'Stylized Scene grass'],
      [flower.geometry,islandWindMaterial(time,player,grass.noise,flower.height,true,atlas),flowerSites,'Stylized Scene flowers'],
    ];
    for(const [geometry,material,sites,name] of pairs){
      for(const patch of patches(sites)){
        const mesh=new THREE.InstancedMesh(geometry,material,patch.length);
        mesh.name=name;
        mesh.userData.skipIslandAO=true;
        mesh.receiveShadow=true;
        parent.add(mesh);
        batches.push({mesh,sites:patch});
      }
    }
    refresh();
    if(fixed)batches.length=0;
    return {blades:grassSites.length,flowers:flowerSites.length};
  });
  return {ready,refresh,update(t,position){time.value=t;player.value.copy(position);}};
}
