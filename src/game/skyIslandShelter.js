import * as THREE from 'three';
import {box, cylinder, sphere} from '../models.js';
import {hitsObstacle} from './collision.js';

export function makeIslandRoom({courier=false,bedLayout=null}={}){
  const room = new THREE.Scene();
  room.background = new THREE.Color('#222538');
  const ambient=new THREE.HemisphereLight('#fff4e2','#9d8391',2.2);
  room.add(ambient);
  const lamp = new THREE.PointLight('#ffd6a4',19,12);
  lamp.position.set(-1.65,2.5,-1.6);
  room.add(lamp);
  box(room,[6.3,.25,5.6],[0,-.14,0],'#6b483b');
  for(let i=0;i<12;i++)box(room,[.51,.065,5.52],[-2.86+i*.52,-.02,0],i%2?'#a87452':'#b07d59');
  const left=new THREE.Group(),right=new THREE.Group(),back=new THREE.Group(),front=new THREE.Group(),roof=new THREE.Group();
  room.add(left,right,back,front,roof);
  box(left,[.18,3.13,5.57],[-3.16,1.56,0],'#cfb197');
  box(right,[.18,3.13,5.57],[3.16,1.56,0],'#ddc1a1');
  box(left,[.10,.18,5.4],[-3.02,.1,0],'#88654d');
  box(right,[.10,.18,5.4],[3.02,.1,0],'#88654d');
  box(back,[3.9,3.13,.18],[-1.24,1.56,-2.79],'#e4cbaa');
  box(back,[.78,3.13,.18],[2.8,1.56,-2.79],'#e4cbaa');
  box(back,[1.9,.82,.18],[1.58,.41,-2.79],'#e4cbaa');
  box(back,[1.9,.92,.18],[1.58,2.68,-2.79],'#e4cbaa');
  const window = box(back,[1.7,1.5,.035],[1.57,1.5,-2.9],'#263459');
  window.material = new THREE.MeshBasicMaterial({color:'#263459'});
  const batShape=new THREE.Shape().moveTo(-.22,.045).lineTo(-.085,.065)
    .lineTo(-.035,.01).lineTo(-.023,.07).lineTo(0,.039).lineTo(.023,.07)
    .lineTo(.035,.01).lineTo(.085,.065).lineTo(.22,.045)
    .quadraticCurveTo(.13,.02,.105,-.06).quadraticCurveTo(.06,-.009,.033,-.058)
    .lineTo(0,-.08).lineTo(-.033,-.058).quadraticCurveTo(-.06,-.009,-.105,-.06)
    .quadraticCurveTo(-.13,.02,-.22,.045);
  const silhouette=new THREE.Mesh(new THREE.ShapeGeometry(batShape),new THREE.MeshBasicMaterial({color:'#12182b'}));
  back.add(silhouette);
  for(const y of [.80,1.51,2.24])box(back,[1.8,.09,.19],[1.57,y,-2.67],'#694536');
  for(const x of [.71,1.57,2.42])box(back,[.09,1.49,.19],[x,1.51,-2.67],'#694536');
  box(back,[1.97,.12,.32],[1.57,.74,-2.61],'#a77b54');
  for(const x of [-1.95,1.95])box(front,[2.44,3.13,.18],[x,1.56,2.79],'#ddc1a1');
  box(front,[1.5,.84,.18],[0,2.71,2.79],'#ddc1a1');
  box(front,[1.4,2.29,.14],[0,1.15,2.77],'#936343');
  for(const x of [-.73,.73])box(front,[.16,2.4,.24],[x,1.2,2.68],'#6e4c38');
  box(front,[1.63,.16,.23],[0,2.35,2.68],'#6e4c38');
  for(const x of [-.44,-.22,0,.22,.44])box(front,[.018,2.16,.012],[x,1.11,2.69],'#76503a');
  sphere(front,[.065,.065,.06],[.45,1.12,2.62],'#d7a45f');
  box(room,[1.46,.024,.38],[0,.025,2.53],'#805c46');
  box(roof,[6.4,.14,5.7],[0,3.18,0],'#af8461');
  for(const z of [-1.9,0,1.9])box(roof,[6.22,.17,.17],[0,3.04,z],'#805d4a');
  if(!bedLayout){
    box(room,[1.75,.21,2.55],[-1.95,.32,-.7],'#754a37');
    box(room,[1.68,.21,2.43],[-1.95,.5,-.7],'#f5deba');
    box(room,[1.73,.13,1.57],[-1.95,.64,-.36],'#759487');
    box(room,[1.78,.056,.30],[-1.95,.73,.27],'#a2b59b');
    box(room,[1.59,.16,.55],[-1.95,.67,-1.54],'#e8c894');
    box(room,[1.8,.89,.175],[-1.95,.53,-2.02],'#8b5d40');
    for(const x of [-2.67,-1.24])for(const z of [-1.73,.28])box(room,[.16,.28,.16],[x,.14,z],'#754a37');
  }
  // The original mat can be covered or stored when a purchased carpet is laid.
  const starterRug=new THREE.Group();
  room.add(starterRug);
  box(starterRug,[2.36,.035,1.63],[.18,.02,.73],'#85574e');
  box(starterRug,[2.13,.02,1.34],[.18,.045,.73],'#b37d5b');
  box(room,[1.3,.88,.73],[1.85,.45,-1.95],'#82563f');
  box(room,[1.42,.12,.86],[1.85,.94,-1.95],'#ac7953');
  cylinder(room,.09,.15,.31,[1.55,1.12,-1.95],'#deb07a');
  const wick=sphere(room,[.08,.13,.08],[1.55,1.32,-1.95],'#ffce85');
  wick.material=new THREE.MeshBasicMaterial({color:'#ffce85'});
  sphere(room,[.15,.16,.14],[2.15,1.13,-1.94],'#9c8763');
  const bookshelf={x:2.71,z:.58,w:.25,d:.56};
  for(const y of [.18,.61,1.05,1.49])box(room,[.48,.08,1.08],[2.71,y,.58],'#946d50');
  for(const z of [.05,1.11])box(room,[.48,1.44,.07],[2.71,.78,z],'#805a43');
  for(const [i,color] of ['#957050','#718d78','#b88c67','#8e6566','#dbb47a'].entries()){
    box(room,[.28,.25+i%2*.055,.12],[2.69,.80,.19+i*.16],color);
  }
  for(const y of [1.44,1.49,1.54])box(room,[.67,.018,.39],[-2.35,y,-2.69],'#a27757');
  const bed=bedLayout??{x:-1.95,z:-.7,w:.90,d:1.34};
  const furniture=[bed,{x:1.85,z:-1.95,w:.71,d:.44},bookshelf];
  const points={door:{x:0,z:2.56,y:1.52},bed:{x:bed.x+bed.w+.03,z:bed.z,y:1.12},desk:{x:1.85,z:-1.38,y:1.24}};
  return {
    scene:room, points, starterRug, furniture, shell:{left,right,back,front,roof},
    canWalk(x,z){
      return x>=-2.79&&x<=2.79+right.position.x&&Math.abs(z)<=2.43&&!furniture.some(item=>hitsObstacle(x,z,item,.22));
    },
    render(renderer, camera, night, time, attack=false){
      window.material.color.set(attack?'#ff8047':night?'#263459':'#adbce5');
      lamp.color.set(attack?'#ff6935':'#ffd6a4');
      lamp.intensity=attack?39+9*Math.sin(time*12):19;
      if(courier){
        ambient.intensity=night?1.35:2.65;
        lamp.intensity=night?18:0;
        wick.visible=night;
      }
      const flight=(time*.32)%2.3;
      silhouette.visible=!courier&&night&&flight<1.15;
      silhouette.position.set(1.01+flight,1.77+Math.sin(time*1.5)*.12,-2.855);
      silhouette.scale.y=.67+Math.sin(time*7.5)*.35;
      left.visible=camera.position.x>-3.05;
      right.visible=camera.position.x<3.05+right.position.x;
      back.visible=camera.position.z>-2.68;
      front.visible=camera.position.z<2.68;
      roof.visible=camera.position.y<3.04;
      renderer.setRenderTarget(null);
      renderer.render(room,camera);
    },
  };
}

export function makeIslandPatrol(scene) {
  const patrol=new THREE.Group();
  patrol.visible=false;
  patrol.userData.skipIslandAO=true;
  scene.add(patrol);
  const membrane = new THREE.MeshBasicMaterial({color:'#222b45',side:THREE.DoubleSide});
  const shape=new THREE.Shape().moveTo(0,0).lineTo(.62,.52).lineTo(2.05,.28)
    .quadraticCurveTo(1.62,-.12,1.37,-.73).quadraticCurveTo(1.16,-.35,.93,-.69)
    .quadraticCurveTo(.64,-.31,.40,-.55).lineTo(0,-.39).closePath();
  const web=new THREE.ShapeGeometry(shape);
  web.rotateX(-Math.PI/2);
  const creatures=Array.from({length:3},(_,index)=>{
    const body=new THREE.Group();
    patrol.add(body);
    body.scale.setScalar(1.12-index*.11);
    const torso=sphere(body,[.29,.21,.49],[0,0,0],'#242b43');
    torso.material=membrane;
    const head=sphere(body,[.22,.22,.23],[0,.08,.40],'#242b43');
    head.material=membrane;
    const tail=box(body,[.09,.08,.63],[0,-.05,-.53],'#262d40');
    tail.material=membrane;
    for(const sign of [-1,1]){
      const horn=new THREE.Mesh(new THREE.ConeGeometry(.075,.27,5),membrane);
      horn.position.set(sign*.13,.26,.4);
      horn.rotation.z=sign*-.28;
      body.add(horn);
      const eye=sphere(body,[.034,.035,.027],[sign*.091,.12,.595],'#ffb16f');
      eye.material=new THREE.MeshBasicMaterial({color:'#ff6c61',toneMapped:false,fog:false});
    }
    const wings=[-1,1].map(sign=>{
      const wing=new THREE.Mesh(web,membrane);
      wing.scale.x=sign;
      wing.position.x=sign*.2;
      body.add(wing);
      return wing;
    });
    body.traverse(node=>{node.userData.skipIslandAO=true;node.castShadow=false;node.receiveShadow=false;});
    return {body,wings};
  });
  return (time,night,attack=false,dive=null)=>{
    patrol.visible=night;
    if(!night)return;
    creatures.forEach(({body,wings},index)=>{
      const angle=time*.33+index*2.095;
      const radius=7+index*1.65;
      body.position.set(Math.sin(angle)*radius,3.6+index*.72+Math.sin(time*1.14+index)*1.14,Math.cos(angle)*radius*.8);
      body.rotation.set(.055,Math.atan2(Math.cos(angle),-.8*Math.sin(angle)),.20);
      body.scale.setScalar(attack&&index===0?2.65:1.12-index*.11);
      if(attack&&index===0){
        body.position.set(Math.sin(time*.9)*4,5.7,-3.3+Math.cos(time*.9)*2.9);
        body.rotation.y=time*.9+1.5;
      }
      if(dive&&index===0){
        const {progress,target}=dive;
        const angle=progress*Math.PI;
        body.position.set(target.x-4*Math.cos(angle),target.y+1.25+3.8*Math.abs(Math.cos(angle)),target.z-1.2*Math.cos(angle));
        body.rotation.set(progress<.5?.62:-.58,Math.atan2(4,1.2),.16);
        body.scale.setScalar(1.45);
      }
      const wingbeat=Math.sin(time*6.5+index)*.63;
      wings[0].rotation.z=-wingbeat;
      wings[1].rotation.z=wingbeat;
    });
  };
}
