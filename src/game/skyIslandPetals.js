import * as THREE from 'three';

export function makeIslandPetals(parent, height, breezeX=1, breezeZ=.27,{center=null,count=46}={}){
  const shape=new THREE.Shape();
  shape.moveTo(0,-.54);
  shape.bezierCurveTo(-.41,-.24,-.46,.31,-.17,.49);
  shape.bezierCurveTo(-.04,.6,.03,.39,.11,.48);
  shape.bezierCurveTo(.36,.62,.51,.12,0,-.54);
  const geometry=new THREE.ShapeGeometry(shape,8);
  const vertices=geometry.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),y=vertices.getY(i);
    vertices.setZ(i,.32*x*x+.15*y*y);
  }
  geometry.computeVertexNormals();
  const material=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.76,emissive:'#bf7181',emissiveIntensity:.15});
  const mesh=new THREE.InstancedMesh(geometry,material,count);
  mesh.name='Petals drifting in the wind';
  mesh.frustumCulled=false;
  mesh.userData.skipIslandAO=true;
  const colors=['#eaa0ab','#ffd3cc','#fff0db','#caa6e7'].map(hex=>new THREE.Color(hex));
  let seed=4120;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const particles=Array.from({length:count},(_,i)=>{
    mesh.setColorAt(i,colors[i%colors.length]);
    return {offset:random(),duration:10+random()*7,z:-4+random()*8.9,phase:random()*Math.PI*2,
      startHeight:.9+random()*2.15,size:.049+random()*.058};
  });
  parent.add(mesh);
  const dummy=new THREE.Object3D();
  return (time,position)=>{
    mesh.visible=!center||Boolean(position);
    if(!mesh.visible)return;
    const anchor=center?.(position);
    for(let i=0;i<count;i++){
      const petal=particles[i],age=(petal.offset+time/petal.duration)%1;
      const x=(anchor?.x??0)-7.5+age*15.8*breezeX;
      const z=(anchor?.z??0)+petal.z+age*3*breezeZ+.28*Math.sin(time*1.4+petal.phase);
      const y=height(x,z)+.22+petal.startHeight*(1-age)+.11*Math.sin(time*2.1+petal.phase);
      const fade=THREE.MathUtils.smoothstep(age,0,.12)*(1-THREE.MathUtils.smoothstep(age,.81,1));
      dummy.position.set(x,y,z);
      dummy.rotation.set(time*1.31+petal.phase,time*1.85+petal.phase,.32*Math.sin(time*2.2+petal.phase));
      dummy.scale.setScalar(Math.max(.0001,petal.size*fade));
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}
