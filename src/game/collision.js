import * as THREE from 'three';

// A circular character avoids the invisible square corners of expanded boxes.
export function hitsObstacle(x,z,obstacle,radius=.2){
 if(obstacle.disabled)return false;
 if(obstacle.radius!=null)return Math.hypot(x-obstacle.x,z-obstacle.z)<radius+obstacle.radius;
 if(obstacle.angle){
  const dx=x-obstacle.x,dz=z-obstacle.z,c=Math.cos(obstacle.angle),s=Math.sin(obstacle.angle);
  x=obstacle.x+dx*c-dz*s;
  z=obstacle.z+dx*s+dz*c;
 }
 if(obstacle.ellipse)return ((x-obstacle.x)/(obstacle.w+radius))**2+((z-obstacle.z)/(obstacle.d+radius))**2<1;
 const dx=Math.max(0,Math.abs(x-obstacle.x)-obstacle.w),dz=Math.max(0,Math.abs(z-obstacle.z)-obstacle.d);
 return dx*dx+dz*dz<radius*radius;
}

// Measure the occupied lower storey, excluding roofs and overhead decorations.
// Clip triangle edges against a height band so tall walls without mid-height
// vertices still contribute. Results are in the supplied root's local space.
export function bodyFootprint(root,low=.12,high=1.2){
 root.updateWorldMatrix(true,true);
 const inverse=root.matrixWorld.clone().invert(),matrix=new THREE.Matrix4(),bounds=new THREE.Box3();
 const points=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()],cut=new THREE.Vector3();
 root.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.visible||mesh.material?.visible===false)return;
  const position=mesh.geometry.attributes.position,index=mesh.geometry.index;
  if(!position)return;
  matrix.multiplyMatrices(inverse,mesh.matrixWorld);
  const count=index?index.count:position.count;
  for(let i=0;i<count;i+=3){
   for(let j=0;j<3;j++)points[j].fromBufferAttribute(position,index?index.getX(i+j):i+j).applyMatrix4(matrix);
   for(let j=0;j<3;j++){
    const a=points[j],b=points[(j+1)%3];
    if(a.y>=low&&a.y<=high)bounds.expandByPoint(a);
    for(const y of [low,high])if((a.y<y&&b.y>y)||(a.y>y&&b.y<y))bounds.expandByPoint(cut.copy(a).lerp(b,(y-a.y)/(b.y-a.y)));
   }
  }
 });
 if(bounds.isEmpty())bounds.setFromObject(root).applyMatrix4(inverse);
 return {x:(bounds.min.x+bounds.max.x)/2,z:(bounds.min.z+bounds.max.z)/2,w:(bounds.max.x-bounds.min.x)/2,d:(bounds.max.z-bounds.min.z)/2};
}
