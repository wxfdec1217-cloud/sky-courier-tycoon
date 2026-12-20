import * as THREE from 'three';

const {smoothstep,damp}=THREE.MathUtils;
const SAMPLES=14, STEP=1/60, STREAKS=26;

// These meshes are owned by the world and reused on every trip. Trails
// follow actual wing tips in scene space. Only wind streaks follow the lens.
function stripMesh(count,indices){
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(count*4),4));
  if(indices)geometry.setIndex(indices);
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    fog:false,toneMapped:false,forceSinglePass:true,
  }));
  mesh.frustumCulled=false;
  return mesh;
}

// Loose down is released only at the start of an evasive bank. Carry some
// forward velocity so the feathers slip past the camera instead of popping.
function makeDown(scene){
  const plume=new THREE.Shape();
  plume.moveTo(0,-.12).quadraticCurveTo(-.077,.008,.013,.121)
    .quadraticCurveTo(.044,.058,.038,.016).lineTo(.014,-.015)
    .lineTo(.034,-.007).quadraticCurveTo(.029,-.062,0,-.12);
  const feathers=new THREE.InstancedMesh(new THREE.ShapeGeometry(plume,6),
    new THREE.MeshBasicMaterial({side:THREE.DoubleSide,color:0xfff2d8}),6);
  scene.add(feathers);
  feathers.frustumCulled=false;
  const pose=new THREE.Object3D(),direction=new THREE.Vector3(),across=new THREE.Vector3();
  const origins=[new THREE.Vector3(),new THREE.Vector3()];
  let active=false,age=1;
  function reset(){active=false;age=1;feathers.visible=false;}
  function update(g,dt,view,trails){
    const dodge=Math.abs(g.dodgeLean||0)>.23;
    age+=dt;
    if(!active&&dodge){
      age=0;
      view.getWorldDirection(direction);
      direction.multiplyScalar(g.speed*.46);
      across.set(1,0,0).applyQuaternion(view.quaternion);
      trails.forEach(({history},i)=>origins[i].copy(history[0]));
    }
    active=dodge;
    feathers.visible=age<.49;
    if(!feathers.visible)return;
    for(let i=0;i<feathers.count;i++){
      const side=i%2?1:-1;
      pose.position.copy(origins[i%2]).addScaledVector(direction,age)
        .addScaledVector(across,side*(.12-i*.56)*age);
      pose.position.y+=age*(2.85*Math.sin(i*2.4)-3.4*age);
      pose.rotation.set(.32*Math.sin(i+age*8),.7*Math.sin(i*3+age*10),i*2.64+age*side*11);
      pose.scale.setScalar((1.3-.12*i)*(1-smoothstep(age,.18,.49)));
      pose.updateMatrix();
      feathers.setMatrixAt(i,pose.matrix);
    }
    feathers.instanceMatrix.needsUpdate=true;
  }
  return {reset,update};
}

export function makeSlipstream(scene,tips){
  const indices=[];
  const trails=tips.map((tip,i)=>{
    const start=i*SAMPLES*2;
    for(let j=start;j<start+SAMPLES*2-2;j+=2)indices.push(j,j+1,j+2,j+1,j+3,j+2);
    return {tip,start,history:Array.from({length:SAMPLES},()=>new THREE.Vector3())};
  });
  const ribbon=stripMesh(SAMPLES*2*tips.length,indices);
  for(const {start} of trails)for(let j=0;j<SAMPLES;j++){
    const i=start+2*j,a=(1-j/(SAMPLES-1))**1.36;
    ribbon.geometry.attributes.color.setXYZW(i,.52,.92,1,.16*a);
    ribbon.geometry.attributes.color.setXYZW(i+1,1,1,.96,.87*a);
  }
  const wind=stripMesh(STREAKS*3);
  const lines=Array.from({length:STREAKS},(_,i)=>{
    const theta=i*2.39996323,offset=(i*.317)%1;
    const color=wind.geometry.attributes.color;
    color.setXYZW(i*3,.68,.93,1,0);
    color.setXYZW(i*3+1,1,1,1,.55);
    color.setXYZW(i*3+2,1,1,1,0);
    return {x:Math.cos(theta),y:Math.sin(theta),offset,rate:1.48+.52*offset};
  });
  scene.add(ribbon,wind);
  const down=makeDown(scene);
  const tangent=new THREE.Vector3(),width=new THREE.Vector3();
  let sampleTime=0,rush=0,fill=false;
  function reset(){
    down.reset();
    ribbon.visible=wind.visible=false;
    sampleTime=rush=0;fill=false;
  }
  reset();
  function update(g,dt,view){
    const speed=Math.abs(g.speed);
    const wingWake=smoothstep(speed,4,20);
    const burst=Math.max(g.momentum||0,Math.abs(g.dodgeLean||0),g.boosting||g.diving?1:0);
    rush=damp(rush,Math.max(burst,.52*smoothstep(speed,18,36)),10,dt);
    const strength=Math.min(1,.54*wingWake+.86*rush);
    ribbon.visible=strength>.025;
    ribbon.material.opacity=strength;
    // Resample at a steady interval, including during slow rendering.
    sampleTime+=Math.min(dt,.1);
    const steps=Math.floor(sampleTime/STEP);
    sampleTime-=steps*STEP;
    for(const {tip,start,history} of trails){
      tip.getWorldPosition(tangent);
      if(!fill||history[0].distanceToSquared(tangent)>36){
        for(const p of history)p.copy(tangent);
      }else if(steps){
        for(let i=SAMPLES-1;i>steps;i--)history[i].copy(history[i-steps]);
        for(let i=1;i<=steps;i++)history[i].lerpVectors(tangent,history[0],(i-1+sampleTime/STEP)/steps);
      }
      history[0].copy(tangent);
      const positions=ribbon.geometry.attributes.position;
      for(let j=0;j<SAMPLES;j++){
        const p=history[j],i=start+2*j;
        tangent.subVectors(history[Math.max(j-1,0)],history[Math.min(j+1,SAMPLES-1)]);
        width.subVectors(view.position,p).cross(tangent).normalize()
          .multiplyScalar((.023+.045*rush)*(1-j/SAMPLES));
        positions.setXYZ(i,p.x+width.x,p.y+width.y,p.z+width.z);
        positions.setXYZ(i+1,p.x-width.x,p.y-width.y,p.z-width.z);
      }
    }
    fill=true;
    ribbon.geometry.attributes.position.needsUpdate=true;
    down.update(g,dt,view,trails);
    wind.visible=rush>.035;
    if(!wind.visible)return;
    wind.material.opacity=.79*rush;
    wind.position.copy(view.position);
    wind.quaternion.copy(view.quaternion);
    const scale=2*Math.tan(THREE.MathUtils.degToRad(.5*view.fov));
    wind.scale.set(scale*view.aspect,scale,1);
    const vertices=wind.geometry.attributes.position;
    for(let i=0;i<lines.length;i++){
      const {x,y,offset,rate}=lines[i],t=(g.elapsed*rate+offset)%1;
      const r=.45+.2*offset+.86*t*t,d=.08+.24*t;
      vertices.setXYZ(i*3,x*r,y*r,-2);
      vertices.setXYZ(i*3+1,x*(r+d),y*(r+d),-2);
      vertices.setXYZ(i*3+2,x*(r+d)-y*.008,y*(r+d)+x*.008,-2);
    }
    vertices.needsUpdate=true;
  }
  return {update,reset};
}
