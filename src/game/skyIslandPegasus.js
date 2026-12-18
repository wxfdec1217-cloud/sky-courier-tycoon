import * as THREE from 'three';
import {box, cylinder, sphere} from '../models.js';

export function makeIslandPegasus() {
  const horse=new THREE.Group();
  const coat='#f7e6d3', mane='#ffdc94', hoof='#4c3743', gold='#eab455', velvet='#324b72';
  sphere(horse,[.35,.36,.81],[0,1.05,-.055],coat);
  sphere(horse,[.343,.354,.335],[0,1.045,-.47],coat);
  sphere(horse,[.29,.37,.34],[0,1.11,.42],coat);
  const neck=sphere(horse,[.205,.48,.245],[0,1.41,.51],coat);
  neck.rotation.x=-.46;
  const head=sphere(horse,[.205,.22,.34],[0,1.73,.78],coat);
  head.rotation.x=.23;
  sphere(horse,[.185,.147,.23],[0,1.62,1.01],'#edc4ab');
  const bridle=new THREE.Mesh(new THREE.TorusGeometry(.174,.018,8,36),new THREE.MeshStandardMaterial({color:velvet}));
  bridle.position.set(0,1.65,1.046);
  bridle.rotation.x=.28;
  bridle.scale.y=.87;
  horse.add(bridle);
  for(const x of [-.11,.11]){
    const ear=sphere(horse,[.06,.17,.064],[x,1.96,.65],coat);
    ear.rotation.x=-.23;
    sphere(horse,[.038,.054,.048],[x*1.65,1.77,.86],'#322439');
    sphere(horse,[.011,.015,.012],[x*1.90,1.788,.88],'#fffef0');
    sphere(horse,[.027,.02,.02],[x*.8,1.65,1.208],'#805855');
    sphere(horse,[.034,.109,.035],[x,1.98,.684],'#de9983').rotation.x=-.23;
    sphere(horse,[.027,.039,.04],[x*1.79,1.671,.884],gold);
    const rein=new THREE.CatmullRomCurve3([[1.53,1.66,1.05],[1.82,1.67,.88],[2.6,1.47,.60],[3.2,1.74,.57]].map(
      ([factor,y,z])=>new THREE.Vector3(x*factor,y,z)));
    horse.add(new THREE.Mesh(new THREE.TubeGeometry(rein,20,.013,6,false),bridle.material));
  }
  const legs=[];
  for(const x of [-.21,.21])for(const z of [-.49,.39]){
    const leg=new THREE.Group();
    leg.position.set(x,.81,z);
    sphere(leg,[.124,.234,.131],[0,-.10,0],coat);
    cylinder(leg,.093,.065,.66,[0,-.35,0],coat);
    cylinder(leg,.079,.085,.088,[0,-.591,0],velvet);
    cylinder(leg,.088,.088,.025,[0,-.562,0],gold);
    cylinder(leg,.084,.102,.139,[0,-.714,.01],hoof);
    sphere(leg,[.102,.051,.104],[0,-.751,.029],hoof);
    horse.add(leg);
    legs.push(leg);
  }
  sphere(horse,[.347,.096,.706],[0,1.31,-.05],'#7b5552');
  box(horse,[.57,.075,1.18],[0,1.38,-.045],velvet);
  for(const z of [-.5,.42])sphere(horse,[.286,.056,.233],[0,1.427,z],'#96664f');
  for(const side of [-1,1]){
    const cloth=sphere(horse,[.05,.281,.418],[side*.321,1.137,-.23],velvet);
    cloth.rotation.z=side*.105;
    box(horse,[.016,.158,.158],[side*.375,1.123,-.246],gold).rotation.x=Math.PI/4;
    sphere(horse,[.018,.056,.056],[side*.385,1.123,-.246],'#65cfcd');
  }
  const tail=sphere(horse,[.137,.438,.144],[0,.824,-.888],mane);
  tail.rotation.x=.43;
  for(let i=0;i<6;i++)sphere(horse,[.20,.13,.102],[0,1.83-i*.105,.55-i*.055],mane);
  const wings=[-1,1].map(side=>{
    const wing=new THREE.Group();
    wing.position.set(.32*side,1.13,.29);
    horse.add(wing);
    for(let i=0;i<8;i++){
      const feather=sphere(wing,[.131,.066,.42+i*.027],[side*(.28+i*.158),.015*i,-.158-.029*i],i%2?'#fff9ed':'#ffe6c3');
      feather.rotation.y=-side*(.32+i*.085);
      const covert=sphere(wing,[.123,.071,.222],[side*(.236+i*.127),.071+.016*i,.025-.012*i],i%2?coat:mane);
      covert.rotation.y=-side*.65;
    }
    return wing;
  });
  return {horse,update(time,air=0,phase='idle',push=0){
    const wingbeat=THREE.MathUtils.lerp(-.37+Math.sin(time*2.3)*.06,.18+Math.sin(time*7.6)*.78,air);
    wings.forEach((wing,i)=>{
      const direction=i===0?-1:1;
      wing.rotation.z=direction*wingbeat;
      wing.rotation.y=direction*(1-air)*1.02;
      wing.scale.x=.67+.33*air;
    });
    legs.forEach((leg,i)=>{
      const legPhase=time*9.2+(i===0||i===3?0:Math.PI);
      const isFront=i%2===1;
      const running=phase==='takeoff'||phase==='landing';
      leg.rotation.x=air*(isFront?.58:-.36)+(running?Math.sin(legPhase)*.42:0)*(1-air)
        +push*(isFront?.72:-.26);
    });
    tail.rotation.z=Math.sin(time*2.4)*.23;
  }};
}
