import * as THREE from 'three';
// Lock horizontal root motion in the character's coordinate system, including
// rigs whose armature axes are rotated relative to the game's Y-up convention.
export function inPlaceClips(model,clips){
 model.updateMatrixWorld(true);const toModel=model.matrixWorld.clone().invert();
 return clips.map(source=>{
  const clip=source.clone();
  for(const track of clip.tracks){
   const binding=THREE.PropertyBinding.parseTrackName(track.name);
   if(binding.propertyName!=='position')continue;
   const node=THREE.PropertyBinding.findNode(model,binding.nodeName);
   if(!node||node.isBone&&!/hips|^root$/i.test(node.name))continue;
   const parentToModel=new THREE.Matrix4().multiplyMatrices(toModel,node.parent?.matrixWorld??new THREE.Matrix4());
   const inverse=parentToModel.clone().invert();const anchor=node.position.clone().applyMatrix4(parentToModel);
   for(let i=0;i<track.values.length;i+=3){
    const p=new THREE.Vector3().fromArray(track.values,i).applyMatrix4(parentToModel);
    p.x=anchor.x;p.z=anchor.z;p.applyMatrix4(inverse).toArray(track.values,i);
   }
  }
  return clip;
 });
}
