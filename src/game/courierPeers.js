import * as THREE from 'three';
import {traveller} from './bellTravellers.js';
import {createCourierRide} from './courierRide.js';
import {defaultLook,normalizeCourierName} from '../story/courierRun.mjs';
import {atlas,wrap} from '../story/skyRoutes.mjs';
import {playCourierEmote,resetCourierEmote,sanitizeEmote} from './courierEmotes.js';

// Room messages contain only a pose and appearance. Never use a message to
// change collision, the local player's movement, or delivery/coin state.
const MAX_PEERS=8;
const MAX_COORDINATE=650;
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
  if(value?.costume==='outfit_sky'||value?.costume==='outfit_red')look.costume=value.costume;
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
  return {
    space,x:value.x,y:value.y,z:value.z,yaw:wrap(value.yaw),
    mounted:value.mounted===true,air:numberIn(value.air,0,1,value.space==='air'?1:0),
    speed:numberIn(value.speed,0,48),pitch:numberIn(value.pitch,-.8,.8),lean:numberIn(value.lean,-1,1),
    pegasus:value.pegasus===true,parcel:value.parcel===true,look:cleanLook(value.look),
    emote:space.startsWith('ground:')&&value.mounted!==true&&numberIn(value.speed,0,48)<=.22?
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
  if(!previous||previous.space!==target.space)return target;
  const next={...target,...smoothedPoint(previous,target,dt)};
  if(previous.arrival&&target.arrival?.site===previous.arrival.site){
    next.arrival={site:target.arrival.site,...smoothedPoint(previous.arrival,target.arrival,dt)};
  }
  return next;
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
export function createCourierPeers(scene,project,walk){
  const entries=new Map();
  function remove(id,entry){
    if(entry.model)disposeVisual(entry.model);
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
        entry={name,target:pose,current:null,root:null,model:null,actor:null,saddle:null,badge:null,emote:null,
          offset:new THREE.Vector3(),
          lookKey:'',badgeName:'',mounted:false,lastBuild:-Infinity};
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
      scene.add(entry.root);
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
  function update(dt,clock,camera,localActor){
    const step=THREE.MathUtils.clamp(dt,0,.12);
    let overlapIndex=0;
    for(const entry of entries.values()){
      const pose=entry.current=interpolateCourierPose(entry.current,entry.target,step);
      const position=project(pose);
      const distance=position&&Math.hypot(position.x-camera.position.x,position.y-camera.position.y,
        position.z-camera.position.z);
      if(!position||distance>175){
        if(entry.root)entry.root.visible=false;
        continue;
      }
      prepare(entry,pose,clock);
      entry.root.visible=true;
      // Avatars may use the same takeoff pad. A small rendered separation
      // keeps names and riders visible; the network pose remains unchanged.
      let shiftX=0,shiftZ=0;
      if(localActor&&Math.abs(position.y-localActor.position.y)<1.2){
        const dx=position.x-localActor.position.x,dz=position.z-localActor.position.z;
        const gap=Math.hypot(dx,dz);
        const minimum=pose.mounted&&localActor.mounted?3.6:1.5;
        if(gap<minimum){
          const angle=localActor.yaw;
          const lateral=dx*Math.cos(angle)-dz*Math.sin(angle);
          const idx=overlapIndex++;
          const side=Math.abs(lateral)>.08?Math.sign(lateral):(idx%2?-1:1);
          const extra=(minimum-gap)*(1+Math.floor(idx/2)*.65);
          shiftX=Math.cos(angle)*side*extra;
          shiftZ=-Math.sin(angle)*side*extra;
        }
      }
      entry.offset.lerp(new THREE.Vector3(shiftX,0,shiftZ),1-Math.exp(-step*11));
      entry.root.position.set(position.x+entry.offset.x,position.y,position.z+entry.offset.z);
      entry.root.rotation.y=position.yaw;
      if(entry.mounted){
        entry.renderedEmote=null;
        entry.saddle.root.rotation.x=pose.pitch;
        entry.saddle.tick(clock,Math.min(1,pose.speed/13),pose.air,pose.lean);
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
      entry.badge.position.set(0,entry.mounted?3.43:2.2+(entry.emote?.id==='sit'?entry.actor.userData.body.position.y-.06:0),0);
      entry.badge.scale.set(entry.badge.userData.width*scale,.36*scale,1);
    }
  }
  return {setPeers,update,dispose(){setPeers([]);},
    get size(){return entries.size;},
    get visibleCount(){return [...entries.values()].filter(entry=>entry.root?.visible).length;},
    get visibleEmotes(){return [...entries.values()].filter(entry=>entry.root?.visible&&entry.renderedEmote)
      .map(entry=>entry.renderedEmote).join(',');},
  };
}
