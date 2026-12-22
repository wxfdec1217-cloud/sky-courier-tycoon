import {normalizeYard,setExterior} from './delivery.mjs';
import {normalizeRoomHouse} from './courierRoomSave.mjs';

export const ROOM_START_MINUTE=7*60;
export const ROOM_END_MINUTE=22*60;
export const ROOM_SLEEP_MS=3500;
export const ROOM_WORLD_KEY='courier-world-v2';
const MAX_MEMBERS=4;
const object=value=>value!=null&&typeof value==='object'&&!Array.isArray(value);
const validId=id=>typeof id==='string'&&id.length>0&&id.length<=128;
const nonnegative=value=>Number.isSafeInteger(value)&&value>=0;

export function normalizeRoomWorld(raw){
  return {
    version:2,
    day:nonnegative(raw?.day)&&raw.day>0?raw.day:1,
    minute:Number.isFinite(raw?.minute)?Math.max(ROOM_START_MINUTE,Math.min(ROOM_END_MINUTE,Math.floor(raw.minute))):ROOM_START_MINUTE,
    revision:nonnegative(raw?.revision)?raw.revision:0,
    ...normalizeRoomHouse(raw),
  };
}

// Only changed house fields travel over the reliable command channel. Merge
// independent furniture edits and purchases without replacing another player's work.
export function mergeRoomHouse(world,patch){
  if(!object(patch))return world;
  const next={...world};
  if(nonnegative(patch.houseLevel))next.houseLevel=Math.max(world.houseLevel,Math.min(3,patch.houseLevel));
  if(Array.isArray(patch.furniture))next.furniture=[...new Set([...world.furniture,...patch.furniture])];
  if(nonnegative(patch.landscape))next.landscape=Math.max(world.landscape,Math.min(2,patch.landscape));
  if(typeof patch.scenery==='string')next.scenery=patch.scenery;
  if(object(patch.yard)){
    const added=normalizeYard(patch.yard).owned;
    next.yard=normalizeYard({owned:[...world.yard.owned,...added],equipped:world.yard.equipped});
    if(object(patch.yard.equipped))for(const [slot,id] of Object.entries(patch.yard.equipped))setExterior(next,slot,id);
  }
  if(object(patch.decor)){
    next.decor={...world.decor,furniture:{...world.decor.furniture}};
    if(typeof patch.decor.theme==='string')next.decor.theme=patch.decor.theme;
    for(const id of Object.keys(world.decor.furniture)){
      const change=patch.decor.furniture?.[id];
      if(!object(change))continue;
      const placement={...next.decor.furniture[id]};
      if(Object.hasOwn(change,'slot')&&!Object.hasOwn(change,'position'))placement.position=null;
      for(const field of ['placed','slot','style','position']){
        if(Object.hasOwn(change,field))placement[field]=change[field];
      }
      next.decor.furniture[id]=placement;
    }
  }
  return {...world,...normalizeRoomHouse(next)};
}

function roster(records){
  const members=new Map();
  if(Array.isArray(records))for(const entry of records){
    if(members.size>=MAX_MEMBERS)break;
    if(validId(entry?.id)&&typeof entry.name==='string')members.set(entry.id,{id:entry.id,name:entry.name.slice(0,64)});
  }
  return [...members.values()].sort((a,b)=>a.id.localeCompare(b.id));
}

export function readRoomPayload(raw){
  if(!object(raw)||raw.world?.version!==2||!nonnegative(raw.sequence))return null;
  const world=normalizeRoomWorld(raw.world),participants=roster(raw.participants);
  if(!participants.length)return null;
  const ids=new Set(participants.map(item=>item.id));
  const hostId=ids.has(raw.hostId)?raw.hostId:null;
  if(hostId)participants.sort((a,b)=>Number(b.id===hostId)-Number(a.id===hostId));
  const sleeping=Array.isArray(raw.sleeping)?[...new Set(raw.sleeping.filter(id=>ids.has(id)))]:[];
  const acknowledgements=Object.create(null);
  if(object(raw.acknowledgements))for(const id of ids){
    if(nonnegative(raw.acknowledgements[id]))acknowledgements[id]=raw.acknowledgements[id];
  }
  return {world,hostId,participants,sleeping,acknowledgements,sequence:raw.sequence,
    sleepTransition:raw.sleepTransition===true&&sleeping.length===participants.length};
}

const newerWorld=(candidate,current)=>!current||candidate.revision>current.revision||
  candidate.revision===current.revision&&(candidate.day>current.day||candidate.day===current.day&&candidate.minute>=current.minute);

// One authority for both WebRTC host rooms and the local test transport.
// World checkpoints survive host migration. Sleep votes belong to this live
// membership and are reset when its composition changes.
export function createRoomWorldSession({self,sendAction,broadcast,onState=()=>{},onCheckpoint=()=>{}}){
  let host=false,hostId=null,world=null,participants=[],sleeping=new Set(),acknowledgements=Object.create(null);
  let sleepTransition=false,transitionDeadline=0;
  let sequence=0,lastSequence=-1,commandNumber=0,lastTick=0,clockRemainder=0,lastCheckpoint=-Infinity;
  let lastSignature='',lastRetry=-Infinity;
  const pending=new Map();
  function payload(){
    return world?{world,hostId,participants,sleeping:[...sleeping].sort(),acknowledgements:{...acknowledgements},sequence,sleepTransition}:null;
  }
  function view(){
    if(!world)return null;
    let preview=world;
    const ready=new Set(sleeping);
    for(const command of pending.values()){
      if(command.day!==world.day)continue;
      if(command.action==='house')preview=mergeRoomHouse(preview,command.patch);
      else if(command.action==='sleep')command.ready?ready.add(self):ready.delete(self);
    }
    return {...preview,selfId:self,hostId,participants,sleeping:[...ready].sort(),pending:pending.size>0,sleepTransition};
  }
  function publish(){
    const snapshot=view();
    if(!snapshot)return;
    const signature=JSON.stringify(snapshot);
    if(signature!==lastSignature){lastSignature=signature;onState(snapshot);}
  }
  function commit({checkpoint=false,reliable=false}={}){
    sequence++;
    publish();
    if(host&&checkpoint){lastCheckpoint=lastTick;onCheckpoint(world,payload());}
    if(host&&reliable)broadcast(payload());
  }
  function setParticipants(records){
    if(!host)return;
    const next=roster(records).sort((a,b)=>Number(b.id===self)-Number(a.id===self));
    const changed=next.map(p=>p.id).join('|')!==participants.map(p=>p.id).join('|');
    const renamed=JSON.stringify(next)!==JSON.stringify(participants);
    if(!renamed)return;
    participants=next;
    if(changed){
      sleeping.clear();sleepTransition=false;transitionDeadline=0;
      const active=new Set(next.map(member=>member.id));
      for(const id of Object.keys(acknowledgements))if(!active.has(id))delete acknowledgements[id];
    }
    commit({reliable:true});
  }
  function activateHost(saved,records,time){
    host=true;
    hostId=self;
    lastSequence=-1;
    const checkpoint=readRoomPayload(saved);
    const candidate=checkpoint?.world??(saved?.version===2?normalizeRoomWorld(saved):null);
    if(candidate&&newerWorld(candidate,world))world=candidate;
    world??=normalizeRoomWorld(null);
    participants=roster(records).sort((a,b)=>Number(b.id===self)-Number(a.id===self));
    sleeping.clear();sleepTransition=false;transitionDeadline=0;acknowledgements=Object.create(null);
    if(checkpoint)Object.assign(acknowledgements,checkpoint.acknowledgements);
    // Resend only unacknowledged furniture edits after migration. Votes are
    // deliberately re-confirmed when partners or the host change.
    for(const [id,command] of pending){
      if(command.action==='sleep'||id<=(acknowledgements[self]??-1))pending.delete(id);
    }
    clockRemainder=0;lastTick=time;lastCheckpoint=time;
    commit({checkpoint:true,reliable:true});
    for(const command of [...pending.values()])receiveAction(self,command);
    pending.clear();
  }
  function becomeGuest(){
    host=false;lastSequence=-1;
    for(const [id,command] of pending)if(command.action==='sleep')pending.delete(id);
    sleeping.clear();sleepTransition=false;transitionDeadline=0;
    publish();
  }
  function receiveState(raw){
    const saved=readRoomPayload(raw);
    if(host||!saved||saved.sequence<=lastSequence||!newerWorld(saved.world,world))return false;
    lastSequence=saved.sequence;
    world=saved.world;hostId=saved.hostId;participants=saved.participants;sleeping=new Set(saved.sleeping);sleepTransition=saved.sleepTransition;
    acknowledgements=Object.assign(Object.create(null),saved.acknowledgements);
    for(const [id,command] of pending){
      if(command.day!==world.day||id<=(acknowledgements[self]??-1))pending.delete(id);
    }
    publish();return true;
  }
  function receiveAction(from,command){
    if(!host||!world||!object(command)||!nonnegative(command.number)||
      !participants.some(member=>member.id===from)||command.number<=(acknowledgements[from]??-1))return false;
    if(command.action!=='sleep'&&command.action!=='house')return false;
    acknowledgements[from]=command.number;
    let changed=false;
    if(command.day===world.day){
      if(command.action==='sleep'&&typeof command.ready==='boolean'&&!sleepTransition){
        if(command.ready)sleeping.add(from);else sleeping.delete(from);
        if(participants.length&&participants.every(member=>sleeping.has(member.id))){
          sleepTransition=true;transitionDeadline=lastTick+ROOM_SLEEP_MS;
        }
      }else if(command.action==='house'){
        const updated=mergeRoomHouse(world,command.patch);
        if(JSON.stringify(updated)!==JSON.stringify(world)){
          world={...updated,revision:world.revision+1};changed=true;
        }
      }
    }
    commit({checkpoint:changed,reliable:true});return true;
  }
  function submit(action,details){
    if(!world||!participants.some(member=>member.id===self)||action==='sleep'&&sleepTransition)return false;
    const command={action,day:world.day,number:++commandNumber,...details};
    if(host)return receiveAction(self,command);
    pending.set(command.number,command);publish();
    sendAction(command);
    return true;
  }
  function tick(time){
    if(host&&world){
      const elapsed=Math.max(0,time-lastTick);lastTick=time;
      if(sleepTransition){
        if(time>=transitionDeadline){
          world={...world,day:world.day+1,minute:ROOM_START_MINUTE,revision:world.revision+1};
          sleeping.clear();sleepTransition=false;transitionDeadline=0;clockRemainder=0;
          commit({checkpoint:true,reliable:true});
        }
        return;
      }
      clockRemainder+=elapsed;
      const minutes=Math.floor(clockRemainder/1000);
      if(minutes>0){
        clockRemainder-=minutes*1000;
        const next=Math.min(ROOM_END_MINUTE,world.minute+minutes);
        if(next!==world.minute){world={...world,minute:next};commit();}
      }
      if(time-lastCheckpoint>=30000){lastCheckpoint=time;onCheckpoint(world,payload());}
    }else if(pending.size&&time-lastRetry>=1000){
      lastRetry=time;
      for(const command of pending.values())sendAction(command);
    }
  }
  return {activateHost,becomeGuest,setParticipants,receiveState,receiveAction,tick,payload,
    requestSleep(){return submit('sleep',{ready:true});},cancelSleep(){return submit('sleep',{ready:false});},
    submitShared(patch){return submit('house',{patch});},
    checkpoint(){if(host&&world)onCheckpoint(world,payload());},
    get snapshot(){return view();},get isHost(){return host;},
  };
}
