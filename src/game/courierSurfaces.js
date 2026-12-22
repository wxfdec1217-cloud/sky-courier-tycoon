import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import propsUrl from './postal-art/postal-props.glb?url&inline';
import mapUrl from './postal-art/surfaces.png?inline';

// This data map is packed by scripts/build-courier-scenery.py. Keep it linear.
let map,templates;
function surfaceMap(){
  if(!map){
    map=new THREE.TextureLoader().load(mapUrl);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.anisotropy=4;
  }
  return map;
}
const grain=new Map();
function materialFor(type){
  if(grain.has(type))return grain.get(type);
  const batch=type==='box'||type==='stone';
  const mat=new THREE.MeshStandardMaterial({roughness:.84,vertexColors:type==='terrain'});
  mat.customProgramCacheKey=()=> 'postal-material-'+type;
  mat.onBeforeCompile=s=>{
    s.uniforms.surfaceAtlas={value:surfaceMap()};
    const fields='varying vec3 atlasPos,atlasNormal,atlasSize;\n';
    s.vertexShader=fields+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      atlasNormal=abs(normal);
      atlasSize=${batch?'vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz))':'vec3(1.)'};
      atlasPos=position*atlasSize;
      ${batch?'atlasPos+=vec3(fract(dot(instanceMatrix[3].xyz, vec3(.71,.31,.19))));':''}
    `);
    s.fragmentShader=fields+'uniform sampler2D surfaceAtlas;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 w=normalize(atlasNormal);
      vec2 coords=w.y>max(w.x,w.z)?atlasPos.xz:w.x>w.z?atlasPos.zy:atlasPos.xy;
      vec2 span=w.y>max(w.x,w.z)?atlasSize.xz:w.x>w.z?atlasSize.zy:atlasSize.xy;
      vec4 surface=texture2D(surfaceAtlas,coords*.77);
      float relief=surface.a;
      ${type==='box'?`
        // Local axes follow each timber, including angled rafters and rails.
        vec2 along=span.x>span.y?coords.yx:coords;
        float grain=texture2D(surfaceAtlas,along*vec2(1.22,.62)).r;
        float thin=min(span.x,span.y), wide=max(span.x,span.y);
        bool board=wide>thin*2.2 && thin<.52;
        bool paver=atlasSize.y<.24 && w.y>.92 && !board;
        float rim=min((.5-abs(vBoxUV.x))*span.x,(.5-abs(vBoxUV.y))*span.y);
        float bevel=smoothstep(0.,.019,min(rim,.05));
        relief=board?grain:paver?surface.g:thin<.7?surface.b:surface.a;
        float contact=mix(.72,1.,bevel)+.064*exp(-abs(rim-.023)*110.);
        diffuseColor.rgb*=mix(1.,contact,smoothstep(.065,.25,thin));
      `:type==='wood'?'relief=texture2D(surfaceAtlas,coords.yx*vec2(1.65,.76)).r;':type==='terrain'?`
        vec4 stone=texture2D(surfaceAtlas,(atlasPos.xz+atlasPos.y*vec2(.72,-.38))*.42);
        relief=mix(stone.g*.7+surface.g*.3,stone.a*.52+surface.a*.48,smoothstep(-.5,.0,atlasPos.y));
      `:'relief=surface.g;'}
      diffuseColor.rgb*=clamp(.97+(relief-.54)*.94,.58,1.31);
    `);
    if(type==='box'){
      s.vertexShader='varying vec2 vBoxUV;\n'+s.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vBoxUV=abs(normal.y)>.95?position.xz:abs(normal.x)>.95?position.zy:position.xy;`);
      s.fragmentShader='varying vec2 vBoxUV;\n'+s.fragmentShader;
    }
  };
  grain.set(type,mat);
  return mat;
}

export function islandGroundMaterial(){return materialFor('terrain');}

export function texturePlaza(pavement){
  pavement.onBeforeCompile=s=>{
    s.uniforms.surfaceAtlas={value:surfaceMap()};
    s.vertexShader='varying vec2 plazaUV,slabEdge;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      slabEdge=position.xz/vec2(.2045,.167);
      plazaUV=(instanceMatrix*vec4(position,1.)).xz*1.7;`);
    s.fragmentShader='uniform sampler2D surfaceAtlas; varying vec2 plazaUV,slabEdge;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float grain=texture2D(surfaceAtlas,plazaUV).g;
      vec2 border=abs(slabEdge);
      float seam=smoothstep(.92,1.,max(border.x,border.y));
      diffuseColor.rgb*=.99+(grain-.54)*.65-seam*.17;`);
  };
}

export function finishDistrict(root){
  root.traverse(o=>{
    const kind=o.userData.masonryShape;
    if(!kind||!o.isInstancedMesh||!o.receiveShadow)return;
    if(kind==='box')o.material=materialFor('box');
    else if(['post','rock','taper','spire','gable','disc'].includes(kind))o.material=materialFor('stone');
    o.castShadow=true;
  });
}

function loadPropLibrary(){
  templates??=new GLTFLoader().loadAsync(propsUrl).then(({scene})=>{
    scene.traverse(o=>{
      if(!o.isMesh)return;
      o.castShadow=o.receiveShadow=true;
      const m=o.material;
      if(['Linen','Stripe'].includes(m.name))m.side=THREE.DoubleSide;
      if(['Walnut','Honey','OrchardOak'].includes(m.name)){
        o.material=materialFor('wood').clone();
        o.material.color.copy(m.color);
        o.material.onBeforeCompile=materialFor('wood').onBeforeCompile;
        o.material.customProgramCacheKey=materialFor('wood').customProgramCacheKey;
      }
    });
    return scene;
  });
  return templates;
}

export async function dressGarden(root,trees,kind,cart){
  if(!trees.length&&!cart)return;
  const lib=await loadPropLibrary();
  if(cart){
    const [x,z,a,tint]=cart;
    const model=lib.getObjectByName('ParcelCart').clone();
    model.traverse(o=>{
      if(o.material?.name==='Stripe'){
        o.material=o.material.clone();
        o.material.color.set(tint);
      }
    });
    model.position.set(x,0,z);model.rotation.y=a;
    root.add(model);
  }
  if(!trees.length)return;
  const template=lib.getObjectByName('MountainFir');
  template.traverse(o=>{
    if(!o.isMesh||kind==='stars'&&o.material.name==='Rime')return;
    const group=new THREE.InstancedMesh(o.geometry,o.material,trees.length);
    const dummy=new THREE.Object3D();
    for(const [i,[x,z,h,a]] of trees.entries()){
      dummy.position.set(x,-.065,z);
      dummy.scale.setScalar(h/4.83);
      dummy.rotation.y=a;
      dummy.updateMatrix();
      group.setMatrixAt(i,dummy.matrix);
    }
    group.castShadow=group.receiveShadow=true;
    root.add(group);
  });
}
