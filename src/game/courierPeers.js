import {makeCompanion} from './courierCompanion.js';
import {OUTFIT_IDS,validPet} from '../story/delivery.mjs';
import * as THREE from 'three';
import {traveller} from './bellTravellers.js';
import {createCourierRide} from './courierRide.js';
import {defaultLook,normalizeCourierName} from '../story/courierRun.mjs';
import {atlas,wrap} from '../story/skyRoutes.mjs';
import {playCourierEmote,resetCourierEmote,sanitizeEmote} from './courierEmotes.js';

// Peer poses and appearances are the only input to the avatar renderer.
const MAX_PEERS=8;
const MAX_COORDINATE=650;
export const COURIER_SLEEP_PITCH=-Math.PI/2+.31;
const numberIn=(value,min,max,fallback=0)=>Number.isFinite(value)?THREE.MathUtils.clamp(value,min,max):fallback;
const validPoint=p=>p&&['x','y','z','yaw'].every(k=>Number.isFinite(p[k]))&&
  Math.abs(p.x)<=MAX_COORDINATE&&Math.abs(p.y)<=150&&Math.abs(p.z)<=MAX_COORDINATE;

function cleanLook(value){
  const look={...defaultLook};
  for(const key of ['skin','hair','coat','eye']){
    if(typeof value?.[key]==='string'&&/^#[\da-f]{6}$/i.test(value[key])){
      look[key]=value[key].toLowerCase();
    }
  }
  for(const key of ['style','face','eyes','hat']){
    const max=key==='hat'?6:2;
    if(Number.isInteger(value?.[key])&&value[key]>=0&&value[key]<=max)look[key]=value[key];
  }
  if(OUTFIT_IDS.includes(value?.costume))look.costume=value.costume;
  return look;
}

export function sanitizeCourierPose(value){
  if(!validPoint(value)||typeof value.space!=='string')return null;
  const {space}=value;
  if(space!=='air'){
    const colon=space.indexOf(':');
    if(colon<0||!['ground','room'].includes(space.slice(0,colon))||
      !Object.hasOwn(atlas,space.slice(colon+1)))return null;
  }
  const arrival=value.arrival;
  const sleeping=space==='room:home'&&value.mounted!==true&&value.sleeping===true;
  return {
    space,x:value.x,y:value.y,z:value.z,yaw:wrap(value.yaw),
    mounted:value.mounted===true,air:numberIn(value.air,0,1,value.space==='air'?1:0),
    speed:numberIn(value.speed,0,48),pitch:numberIn(value.pitch,-.8,.8),lean:numberIn(value.lean,-1,1),
    dodgeLean:numberIn(value.dodgeLean,-1,1),diving:value.diving===true,
    boosting:value.boosting===true,momentum:numberIn(value.momentum,0,1),
    pegasus:value.pegasus===true,parcel:value.parcel===true,pet:validPet(value.pet),
    look:cleanLook(value.look),
    sleeping,
    emote:space!=='air'&&value.mounted!==true&&!sleeping&&numberIn(value.speed,0,48)<=.22?
      sanitizeEmote(value.emote):null,
    arrival:space==='air'&&validPoint(arrival)&&Object.hasOwn(atlas,arrival.site)?
      {site:arrival.site,x:arrival.x,y:arrival.y,z:arrival.z,yaw:wrap(arrival.yaw)}:null,
  };
}

function smoothedPoint(previous,target,dt){
  const distance=Math.hypot(previous.x-target.x,previous.y-target.y,previous.z-target.z);
  if(distance>75)return {x:target.x,y:target.y,z:target.z,yaw:target.yaw};
  const ratio=1-Math.exp(-dt*14);
  const lerp=(a,b)=>a+(b-a)*ratio;
  return {
    x:lerp(previous.x,target.x),y:lerp(previous.y,target.y),z:lerp(previous.z,target.z),
    yaw:wrap(previous.yaw+wrap(target.yaw-previous.yaw)*ratio),
  };
}

export function interpolateCourierPose(previous,target,dt){
  if(!previous||previous.space!==target.space||previous.sleeping!==target.sleeping)return target;
  const next={...target,...smoothedPoint(previous,target,dt)};
  if(previous.arrival&&target.arrival?.site===previous.arrival.site){
    next.arrival={site:target.arrival.site,...smoothedPoint(previous.arrival,target.arrival,dt)};
  }
  return next;
}

const eyelidMaterial=new THREE.MeshBasicMaterial({color:'#623c3c'});
function makeSleepEyes(eyes){
  return eyes.map(eye=>{
    const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.069,.006,.034),
      new THREE.Vector3(0,-.033,.061),new THREE.Vector3(.069,.006,.034));
    const lid=new THREE.Mesh(new THREE.TubeGeometry(curve,12,.007,5,false),eyelidMaterial);
    lid.position.copy(eye.position);lid.rotation.copy(eye.rotation);
    eye.parent.add(lid);
    return lid;
  });
}
function makeSleepQuilt(actor){
  // A small quilt drapes around the waist and feet instead of floating as a
  // flat rectangle over the character. Soft colours match the game's linen.
  const geometry=new THREE.PlaneGeometry(1.12,.9,26,22);
  const positions=geometry.attributes.position,colors=new Float32Array(positions.count*3);
  const linen=new THREE.Color('#f4ddb4'),trim=new THREE.Color('#689596'),thread=new THREE.Color('#dcae66');
  const color=new THREE.Color();
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i)+.22;
    const rounded=1-Math.pow(Math.abs(x)/.56,5);
    const foot=THREE.MathUtils.smoothstep(y,-.23,-.07);
    const edge=-.19-.12*THREE.MathUtils.smoothstep(y,0,.65);
    const fold=.013*Math.cos(x*28+y*5)+.007*Math.sin(y*24);
    const crown=.35+.03*THREE.MathUtils.smoothstep(y,.15,.65)+fold;
    positions.setXYZ(i,x,y,edge+(crown-edge)*rounded*foot);
    const border=Math.min(.56-Math.abs(x),y+.23,.67-y);
    color.copy(border<.033?trim:border<.062?thread:linen);
    color.multiplyScalar(.96+.04*Math.cos(x*12+y*18));
    color.toArray(colors,i*3);
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
  const quilt=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.94,side:THREE.DoubleSide,
  }));
  quilt.name='sleep-quilt';quilt.castShadow=true;quilt.receiveShadow=true;
  actor.add(quilt);
  return quilt;
}
export function poseSleepingCourier(actor,clock){
  resetCourierEmote(actor);
  const {body,eyes}=actor.userData;
  if(!actor.userData.sleepDetails)actor.userData.sleepDetails={lids:makeSleepEyes(eyes||[]),quilt:makeSleepQuilt(actor)};
  const {lids,quilt}=actor.userData.sleepDetails;
  // Stow the bag inside the rig so the sleeping bounds follow the body.
  // Keep it attached for disposal if a guest disconnects.
  const {satchel,sleepPadding=0}=actor.userData;
  if(satchel){satchel.visible=false;satchel.scale.setScalar(0);}
  const breath=sleepPadding+.007*Math.sin(clock*2.2);
  body.position.z=breath;quilt.position.z=breath;
  for(const eye of eyes||[])eye.visible=false;
  for(const lid of lids)lid.visible=true;
  quilt.visible=true;
}
export function wakeSleepingCourier(actor){
  const {eyes,sleepDetails,satchel}=actor.userData;
  if(satchel){satchel.visible=true;satchel.scale.setScalar(1);}
  for(const eye of eyes||[])eye.visible=true;
  if(sleepDetails){
    for(const lid of sleepDetails.lids)lid.visible=false;
    sleepDetails.quilt.visible=false;
  }
  resetCourierEmote(actor);
}

function disposeVisual(root){
  root.removeFromParent();
  const materials=new Set();
  root.traverse(node=>{
    node.geometry?.dispose();
    // The original modelling utilities share material(color) instances.
    // Baked actor and horse vertex-colour materials belong to this rig.
    if(node.material?.vertexColors)materials.add(node.material);
  });
  for(const material of materials)material.dispose();
  root.clear();
}

export function createCourierChatBubble(name,text,mine=false){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const body=String(text||'');
  ctx.font='20px "Microsoft YaHei",sans-serif';
  const words=Array.from(body),lines=[];let line='';
  for(const char of words){
    const next=line+char;
    if(line&&ctx.measureText(next).width>330){lines.push(line);line=char;}else line=next;
  }
  lines.push(line||' ');
  const width=THREE.MathUtils.clamp(Math.ceil(Math.max(...lines.map(value=>ctx.measureText(value).width+32)))+18,130,430);
  const height=22+lines.length*25;
  canvas.width=width*2;canvas.height=height*2;ctx.scale(2,2);
  ctx.beginPath();ctx.roundRect(3,3,width-6,height-10,14);ctx.fillStyle=mine?'rgba(19,73,69,.97)':'rgba(20,56,60,.97)';ctx.fill();
  ctx.strokeStyle=mine?'#8fe5cf':'#d9be83';ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.moveTo(width*.19,height-10);ctx.lineTo(width*.24,height+7);ctx.lineTo(width*.30,height-10);ctx.fillStyle=mine?'rgba(19,73,69,.97)':'rgba(20,56,60,.97)';ctx.fill();
  ctx.font='20px "Microsoft YaHei",sans-serif';ctx.textBaseline='middle';ctx.fillStyle='#fff4d9';lines.forEach((value,index)=>ctx.fillText(value,16,26+index*25));
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,fog:false,toneMapped:false}));
  sprite.userData.width=width/height*.24;sprite.userData.height=.24;sprite.scale.set(sprite.userData.width,sprite.userData.height,1);sprite.renderOrder=3;
  return sprite;
}

function nameBadge(name){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  ctx.font='bold 26px "Microsoft YaHei",sans-serif';
  canvas.width=THREE.MathUtils.clamp(Math.ceil(ctx.measureText(name).width)+74,134,512);
  canvas.height=62;
  ctx.beginPath();
  ctx.roundRect(2,2,canvas.width-4,canvas.height-4,16);
  ctx.fillStyle='rgba(20,56,60,.95)';
  ctx.fill();
  ctx.strokeStyle='#d9be83';
  ctx.lineWidth=2;
  ctx.stroke();
  ctx.font='bold 24px "Microsoft YaHei",sans-serif';
  ctx.textBaseline='middle';
  ctx.fillStyle='#92ded2';
  ctx.textAlign='left';
  ctx.fillText('✦',14,32);
  ctx.fillStyle='#fff4d9';
  ctx.fillText(name,43,32,canvas.width-53);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
    map,transparent:true,depthWrite:false,fog:false,toneMapped:false,
  }));
  sprite.userData.width=canvas.width/canvas.height*.36;
  sprite.scale.set(sprite.userData.width,.36,1);
  sprite.renderOrder=2;
  return sprite;
}

function disposeBadge(badge){
  badge?.removeFromParent();
  badge?.material.map.dispose();
  badge?.material.dispose();
}

// Keep the remote animation clock running between packets. A newly selected
// action or an explicit restart resets it, while a repeated snapshot does not.
export function advancePeerEmote(previous,next,step){
  if(!next)return null;
  let elapsed;
  if(!previous||previous.id!==next.id||next.time+.18<previous.received){
    elapsed=next.time;
  }else{
    elapsed=previous.elapsed+step;
    if(next.time!==previous.received){
      const correction=next.time-elapsed;
      elapsed+=Math.abs(correction)>.3?correction:correction*.28;
    }
  }
  return {id:next.id,elapsed:Math.max(0,elapsed),received:next.time};
}

// Pass the projected pose in the current local scene into this painter.
// Interpolation is kept in network coordinates because each rider can use
// a differently oriented flight scene while approaching the same island.
export function createCourierPeers(scene,project,walk,room=null){
  const entries=new Map();
  const pendingChat=new Map();
  const nestSlots=new Set();
  let activeScene=scene;
  function remove(id,entry){
    if(entry.model)disposeVisual(entry.model);
    entry.companion?.dispose();
    if(entry.nestSlot)nestSlots.delete(entry.nestSlot);
    disposeBadge(entry.badge);
    entry.root?.removeFromParent();
    entries.delete(id);
  }
  function setPeers(snapshot){
    const incoming=snapshot instanceof Map?[...snapshot.entries()].map(([id,peer])=>({...peer,id:peer?.id??id})):
      Array.isArray(snapshot)?snapshot:[];
    const present=new Set();
    for(const peer of incoming){
      if(present.size>=MAX_PEERS)break;
      if(typeof peer?.id!=='string'||!peer.id||peer.id.length>128||present.has(peer.id))continue;
      const pose=sanitizeCourierPose(peer.pose);
      if(!pose)continue;
      present.add(peer.id);
      const name=normalizeCourierName(peer.name)||'小镇邮差';
      let entry=entries.get(peer.id);
      if(!entry){
        let nestSlot=0;
        if(room){for(let candidate=1;candidate<=3;candidate++)if(!nestSlots.has(candidate)){
          nestSlot=candidate;nestSlots.add(candidate);break;
        }}
        entry={name,target:pose,current:null,root:null,model:null,actor:null,saddle:null,badge:null,bubble:null,bubbleUntil:0,emote:null,
          offset:new THREE.Vector3(),
          lookKey:'',badgeName:'',mounted:false,lastBuild:-Infinity,nestSlot,
          companion:room?makeCompanion(room,{x:(nestSlot||1)*.98,z:0}):null};
        entries.set(peer.id,entry);
      }else{
        entry.target=pose;
        entry.name=name;
      }
    }
    for(const [id,entry] of entries)if(!present.has(id))remove(id,entry);
  }
  function prepare(entry,pose,clock){
    if(!entry.root){
      entry.root=new THREE.Group();
      entry.root.name='online-courier';
    }
    if(entry.root.parent!==activeScene){
      activeScene.add(entry.root);
      entry.offset.set(0,0,0);
    }
    const key=JSON.stringify(pose.look);
    if(!entry.model||(key!==entry.lookKey&&clock-entry.lastBuild>1)){
      if(entry.model)disposeVisual(entry.model);
      const model=new THREE.Group(),actor=traveller(false,pose.look);
      entry.root.add(model);
      model.add(actor);
      Object.assign(entry,{model,actor,lookKey:key,saddle:null,mounted:false,lastBuild:clock,emote:null});
    }
    if(!entry.badge||entry.name!==entry.badgeName){
      disposeBadge(entry.badge);
      entry.badge=nameBadge(entry.name);
      entry.badgeName=entry.name;
      entry.root.add(entry.badge);
    }
    const pending=pendingChat.get(entry.id);
    if(pending){pendingChat.delete(entry.id);setChat(pending);}
    if(pose.mounted&&!entry.saddle){
      entry.saddle=createCourierRide(entry.actor);
      entry.model.add(entry.saddle.root);
    }
    if(entry.mounted!==pose.mounted){
      if(entry.emote){resetCourierEmote(entry.actor);entry.emote=null;}
      if(pose.mounted)entry.saddle.mount(1);
      else{
        entry.saddle?.dismount(entry.model);
        entry.actor.position.set(0,0,0);
        entry.actor.rotation.set(0,0,0);
      }
      entry.mounted=pose.mounted;
    }
    if(entry.saddle){
      entry.saddle.root.visible=pose.mounted;
      entry.saddle.setPegasus(pose.pegasus);
      entry.saddle.setParcel(pose.parcel);
    }
  }
  function update(dt,clock,camera,localActor,renderScene=scene){
    activeScene=renderScene;
    const step=THREE.MathUtils.clamp(dt,0,.12);
    let overlapIndex=0;
    for(const entry of entries.values()){
      if(entry.current?.space!==entry.target.space)entry.offset.set(0,0,0);
      const pose=entry.current=interpolateCourierPose(entry.current,entry.target,step);
      entry.companion?.update(pose.pet,clock,pose.sleeping);
      const position=project(pose);
      const distance=position&&Math.hypot(position.x-camera.position.x,position.y-camera.position.y,
        position.z-camera.position.z);
      if(!position||distance>175){
        if(entry.root)entry.root.visible=false;
        entry.offset.set(0,0,0);
        continue;
      }
      if(entry.renderedSleeping&&!pose.sleeping&&entry.actor)wakeSleepingCourier(entry.actor);
      prepare(entry,pose,clock);
      entry.root.visible=true;
      // Avatars may use the same takeoff pad. A small rendered separation
      // keeps names and riders visible; the network pose remains unchanged.
      let shiftX=0,shiftZ=0;
      if(localActor&&!localActor.sleeping&&!pose.sleeping&&Math.abs(position.y-localActor.position.y)<1.2){
        const dx=position.x-localActor.position.x,dz=position.z-localActor.position.z;
        const gap=Math.hypot(dx,dz);
        const canPlace=localActor.canPlacePeer;
        const minimum=canPlace ? .9 : pose.mounted&&localActor.mounted ? 3.6 : 1.5;
        if(gap<minimum){
          const angle=localActor.yaw;
          const lateral=dx*Math.cos(angle)-dz*Math.sin(angle);
          const idx=overlapIndex++;
          const side=Math.abs(lateral)>.08?Math.sign(lateral):(idx%2?-1:1);
          const extra=(minimum-gap)*(1+Math.floor(idx/2)*.65);
          const lateralX=Math.cos(angle)*side*extra,lateralZ=-Math.sin(angle)*side*extra;
          // Keep the small indoor visual separation on walkable floor. A
          // lateral shift near a wall can otherwise hide a connected friend.
          const shifts=[[lateralX,lateralZ],[-lateralX,-lateralZ],[-lateralZ,lateralX],[lateralZ,-lateralX]];
          const safe=canPlace?shifts.find(([x,z])=>canPlace(position.x+x,position.z+z)):shifts[0];
          if(safe)[shiftX,shiftZ]=safe;
        }
      }
      entry.offset.lerp(new THREE.Vector3(shiftX,0,shiftZ),1-Math.exp(-step*11));
      if(pose.sleeping||localActor?.canPlacePeer&&!localActor.canPlacePeer(position.x+entry.offset.x,position.z+entry.offset.z)){
        entry.offset.set(0,0,0);
      }
      entry.root.position.set(position.x+entry.offset.x,position.y,position.z+entry.offset.z);
      entry.root.rotation.set(pose.sleeping?COURIER_SLEEP_PITCH:0,position.yaw,0,'YXZ');
      entry.renderedSleeping=pose.sleeping;
      if(pose.sleeping){
        entry.emote=null;entry.renderedEmote=null;
        poseSleepingCourier(entry.actor,clock);
      }else if(entry.mounted){
        entry.renderedEmote=null;
        entry.saddle.root.rotation.x=pose.pitch;
        entry.saddle.tick(clock,Math.min(1,pose.speed/13),pose.air,pose.lean,pose);
      }else{
        const remoteEmote=pose.emote&&pose.speed<=.22?pose.emote:null;
        if(entry.emote&&!remoteEmote)resetCourierEmote(entry.actor);
        entry.emote=advancePeerEmote(entry.emote,remoteEmote,step);
        const animating=entry.emote&&playCourierEmote(entry.actor,entry.emote.id,entry.emote.elapsed);
        entry.renderedEmote=animating?entry.emote.id:null;
        if(!animating){
          walk(entry.actor,clock,pose.speed>.22);
        }
      }
      const scale=THREE.MathUtils.clamp(distance/10,1,3);
      entry.badge.visible=!pose.sleeping;
      if(entry.bubble){
        entry.bubble.visible=!pose.sleeping&&performance.now()<entry.bubbleUntil;
        entry.bubble.position.set(0,pose.mounted?4.22:2.52,0);
      }
      if(!pose.sleeping)entry.badge.position.set(0,entry.mounted?3.43:2.2+(entry.emote?.id==='sit'?entry.actor.userData.body.position.y-.06:0),0);
      entry.badge.scale.set(entry.badge.userData.width*scale,.36*scale,1);
    }
  }
  function setChat(message){
    if(typeof message?.id!=='string')return;
    const entry=entries.get(message.id);
    if(!entry){pendingChat.set(message.id,message);return;}
    entry.bubble?.removeFromParent();
    entry.bubble?.material?.map?.dispose();entry.bubble?.material?.dispose();
    entry.bubble=createCourierChatBubble(message.name,message.text,!!message.mine);
    entry.bubbleUntil=performance.now()+6500;
    entry.root.add(entry.bubble);
  }
  function clearChat(){
    pendingChat.clear();
    for(const entry of entries.values()){
      entry.bubble?.removeFromParent();
      entry.bubble?.material?.map?.dispose();entry.bubble?.material?.dispose();
      entry.bubble=null;entry.bubbleUntil=0;
    }
  }
  const visible=entry=>entry.root?.visible&&entry.root.parent===activeScene;
  return {setPeers,setChat,clearChat,update,dispose(){setPeers([]);clearChat();},
    get size(){return entries.size;},
    get visibleCount(){return [...entries.values()].filter(visible).length;},
    get visibleSleepingCount(){return [...entries.values()].filter(entry=>visible(entry)&&entry.renderedSleeping).length;},
    get visibleNestPetCount(){return activeScene===room?.scene?[...entries.values()].filter(entry=>entry.companion?.nest.visible).length:0;},
    get visibleEmotes(){return [...entries.values()].filter(entry=>visible(entry)&&entry.renderedEmote)
      .map(entry=>entry.renderedEmote).join(',');},
  };
}
