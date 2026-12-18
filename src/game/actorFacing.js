import {Vector3} from 'three';

const targetInParent=new Vector3();

export function faceActor(actor,worldTarget,dt=Infinity){
  targetInParent.copy(worldTarget);
  actor.parent?.worldToLocal(targetInParent);
  const x=targetInParent.x-actor.position.x,z=targetInParent.z-actor.position.z;
  if(x*x+z*z<.0001)return;
  const angle=Math.atan2(x,z)-actor.rotation.y;
  actor.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-15*dt));
}
