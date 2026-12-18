import {inPlaceClips} from './game/inPlaceAnimation.mjs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export const palette = { wood: '#76503a', dark: '#3d302c', red: '#852b35', gold: '#c4a260', grass: '#91a67b', skin: '#ffe0c7' };
const materials = new Map();
export function material(color) { if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .85 })); return materials.get(color); }
export function box(parent, size, position, color, radius = 0) { const mesh = new THREE.Mesh(radius ? new THREE.SphereGeometry(radius, 24, 16) : new THREE.BoxGeometry(...size), material(color)); mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh; }
export function sphere(parent, scale, position, color) { const m = box(parent, [], position, color, 1); m.scale.set(...scale); return m; }
export function cylinder(parent, r1, r2, h, position, color) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 20), material(color)); m.position.set(...position); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }
export function makeCharacter({articulated=false}={}) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);body.position.y=.06;
  cylinder(body,.22,.34,.65,[0,.54,0],palette.red); box(body,[.16,.57,.04],[0,.55,.28],palette.dark); cylinder(body,.235,.24,.09,[0,.63,0],palette.gold);
  const head = sphere(body,[.43,.43,.38],[0,1.15,0],palette.skin);
  sphere(body,[.46,.3,.4],[0,1.36,-.04],palette.dark);
  for(const x of [-1,1]) {
    sphere(body,[.12,.42,.16],[x*.33,1.1,.03],palette.dark);
    if(!articulated)sphere(body,[.13,.19,.13],[x*.14,.13,.07],palette.dark);
  }
  sphere(body,[.32,.47,.2],[0,.99,-.27],palette.dark);
  const face = new THREE.Group(); face.position.set(0,1.16,.365); body.add(face);
  const eyes=[]; for(const x of [-.16,.16]) { const eye=sphere(face,[.063,.085,.023],[x,0,0],'#6d4626'); sphere(eye,[.28,.25,.5],[-.25,.3,.8],'#fff8e7'); eyes.push(eye); }
  const mouth=box(face,[.07,.012,.012],[0,-.14,.01],'#a76458');
  const arms=[]; for(const sign of [-1,1]) { const pivot=new THREE.Group(); pivot.position.set(sign*.22,.75,0); body.add(pivot); sphere(pivot,[.15,.23,.16],[sign*.12,-.12,0],palette.red); sphere(pivot,[.085,.085,.08],[sign*.17,-.29,.035],palette.skin); arms.push(pivot); }
  sphere(body,[.045,.065,.025],[.15,.46,.3],'#b7d6be');
  root.userData={body,eyes,arms,mouth,head,placeholder:true};
  if(articulated){
    const hips=.34;
    const legs=[-1,1].map(side=>{
      const thigh=new THREE.Group(),shin=new THREE.Group();
      thigh.position.set(side*.15,hips,.012);
      shin.position.y=-.175;
      body.add(thigh);
      thigh.add(shin);
      cylinder(thigh,.093,.076,.19,[0,-.086,0],palette.dark);
      cylinder(shin,.073,.063,.15,[0,-.068,0],palette.dark);
      sphere(shin,[.093,.058,.125],[0,-.169,.047],palette.dark);
      return {thigh,shin,side};
    });
    Object.assign(root.userData,{legs,hips});
  }
  return root;
}
// Replacement models should stand on y=0 and face +Z. Keep the wrapper for movement.
export async function replaceVisual(wrapper, url, height = 1.6, isActive = () => true) {
  const gltf=await new GLTFLoader().loadAsync(url); const model=gltf.scene;
  if (!isActive()) { model.traverse(o=>{o.geometry?.dispose();for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose();}}); throw new Error('场景已关闭'); }
  model.updateMatrixWorld(true); let bounds=new THREE.Box3().setFromObject(model); const size=bounds.getSize(new THREE.Vector3()); if(!size.y) throw new Error('模型没有有效高度');
  model.scale.multiplyScalar(height/size.y); model.updateMatrixWorld(true); bounds=new THREE.Box3().setFromObject(model); const center=bounds.getCenter(new THREE.Vector3()); model.position.sub(new THREE.Vector3(center.x,bounds.min.y,center.z));
  model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=false;for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m?.isMeshStandardMaterial){m.emissive.set('#ffffff');m.emissiveMap=m.map||null;m.emissiveIntensity=.10;m.needsUpdate=true;}}});
  wrapper.clear(); wrapper.add(model); wrapper.userData={placeholder:false};
  const clips=inPlaceClips(model,gltf.animations);const mixer=new THREE.AnimationMixer(model); if(clips.length)mixer.clipAction(clips[0]).play();return {mixer,clips,model};
}
