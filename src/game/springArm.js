import * as THREE from 'three';

// The orbit camera keeps the requested arm length. Only the rendered camera retracts.
export function makeSpringArm({probeRadius=.26,recoverySpeed=5,minLength=.2}={}){
 const direction=new THREE.Vector3(),point=new THREE.Vector3(),expanded=new THREE.Box3(),ray=new THREE.Ray();let length=null;
 return {reset(){length=null;},solve(anchor,desired,boxes,ground,dt,surfaceProbe=null){
  direction.subVectors(desired,anchor);const requested=direction.length();if(requested<.001)return desired.clone();direction.divideScalar(requested);ray.set(anchor,direction);let safe=requested;
  for(const box of boxes){expanded.copy(box).expandByScalar(probeRadius);if(expanded.containsPoint(anchor))continue;const hit=ray.intersectBox(expanded,point);if(hit&&anchor.distanceTo(hit)>=minLength)safe=Math.min(safe,Math.max(minLength,anchor.distanceTo(hit)-.08));}
  if(surfaceProbe){const right=new THREE.Vector3().crossVectors(direction,new THREE.Vector3(0,1,0)).normalize(),up=new THREE.Vector3().crossVectors(right,direction).normalize();for(const offset of [new THREE.Vector3(),right.clone().multiplyScalar(probeRadius),right.clone().multiplyScalar(-probeRadius),up.clone().multiplyScalar(probeRadius),up.clone().multiplyScalar(-probeRadius)]){const hit=surfaceProbe(anchor.clone().add(offset),direction,requested,minLength);if(hit!==null)safe=Math.min(safe,Math.max(minLength,hit-.14));}}
  if(ground){for(let i=1;i<=24;i++){const t=safe*i/24;point.copy(anchor).addScaledVector(direction,t);if(point.y<ground(point.x,point.z)+probeRadius){safe=Math.max(minLength,t-safe/24);break;}}}
  // Retract without delay to prevent clipping; recover gently once the path is clear.
  length=length===null||safe<length?safe:THREE.MathUtils.damp(length,safe,recoverySpeed,Math.min(dt,.1));
  return anchor.clone().addScaledVector(direction,Math.min(length,safe));
 },get length(){return length;}};
}
