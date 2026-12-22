import {OUTFIT_IDS,validPet} from '../story/delivery.mjs';
import {atlas} from '../story/skyRoutes.mjs';
import {defaultLook,normalizeCourierName} from '../story/courierRun.mjs';
import {localRoomIdentity,roomPlayerKey} from '../story/courierRoomSave.mjs';
import {ROOM_WORLD_KEY,normalizeRoomWorld,createRoomWorldSession,readRoomPayload} from '../story/courierRoomState.mjs';
import {sanitizeEmote} from './courierEmotes.js';
import {sanitizeTeamLeg} from './courierFlightTeam.js';
import './courierOnline.css';

// The room host relays poses at 15 Hz and owns the shared clock, house and
// sleep votes. Individual progress is stored separately under the room number.
const WORK='mist-town',VERSION=2,MAX_PLAYERS=4,HZ=15;
const INTERVAL=1000/HZ,STALE_MS=10000;
const SDK_URL='https://gamesvibe.app/sdk/v3/vibehub.js';
const ROOM_META={open:true,listed:false,max:MAX_PLAYERS,game:'sky-courier',protocol:VERSION};
const validId=id=>typeof id==='string'&&id.length>0&&id.length<=128;
const validSequence=n=>Number.isSafeInteger(n)&&n>=0;
const object=value=>value!=null&&typeof value==='object'&&!Array.isArray(value);
const validCode=code=>typeof code==='string'&&/^\d{6}$/.test(code);
const roomId=code=>'courier-'+code;
const now=()=>performance.now();
const safeName=value=>normalizeCourierName(typeof value==='string'?value.slice(0,64):'')||'小邮差';
export const CHAT_LIMIT=160;
function chatText(value){
  if(typeof value!=='string'||value.length>CHAT_LIMIT*2)return '';
  const text=value.replace(/[\t\n\r\u2028\u2029]+/gu,' ')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b\u202a-\u202e\u2066-\u2069]/gu,'').trim();
  return Array.from(text).length<=CHAT_LIMIT?text:'';
}

// Chat has its own reliable sequence. Never put messages in a pose, world
// checkpoint or player save. Only the host assigns names to guest messages.
function roomChat(self,members,callbacks,hostId,sendToHost,broadcast){
  let sequence=0;
  const seen=new Map(),outbox=[];
  function accept(id,name,packet,relay){
    const text=chatText(packet.text),n=packet.n;
    if(!text||!validId(id)||typeof name!=='string'||!validSequence(n)||n===0)return false;
    const previous=seen.get(id);
    if(previous&&n<=previous.n)return false;
    const time=now(),recent=(previous?.recent||[]).filter(at=>time-at<3000);
    if(relay&&recent.length>=6)return false;
    const sender=safeName(name);
    if(relay){
      try{broadcast({v:VERSION,t:'chat',id,name:sender,n,text});}catch{return false;}
    }
    // Bound inactive senders even when a client only observes host snapshots.
    seen.delete(id);
    if(seen.size>=MAX_PLAYERS*2)seen.delete(seen.keys().next().value);
    seen.set(id,{n,recent:[...recent.slice(-5),time]});
    callbacks.onChat?.({id,name:sender,text,mine:id===self});
    return true;
  }
  function receive(packet,from){
    if(!object(packet)||packet.v!==VERSION)return;
    if(hostId()===self&&packet.t==='chat-send'){
      const member=members.get(from);
      if(member)accept(from,member.name,packet,true);
    }else if(hostId()!==self&&from===hostId()&&packet.t==='chat'){
      accept(packet.id,packet.name,packet,false);
    }
  }
  function send(text){
    text=chatText(text);
    const host=hostId(),time=now();
    if(!text||!host)return false;
    while(outbox.length&&time-outbox[0]>=3000)outbox.shift();
    if(outbox.length>=6)return false;
    outbox.push(time);
    const packet={v:VERSION,t:'chat-send',n:++sequence,text};
    if(host===self)return accept(self,callbacks.getName(),packet,true);
    try{sendToHost(packet);return true;}catch{return false;}
  }
  return {send,receive,forget:id=>seen.delete(id)};
}
function randomCode(){
  const random=new Uint32Array(1);
  globalThis.crypto.getRandomValues(random);
  return String(100000+random[0]%900000);
}
function peerId(){
  const random=new Uint32Array(3);
  globalThis.crypto.getRandomValues(random);
  return 'local-'+Array.from(random,n=>n.toString(36)).join('-');
}
function validSpace(space){
  if(space==='air')return true;
  if(typeof space!=='string'||space.length>50)return false;
  const i=space.indexOf(':');
  const kind=space.slice(0,i),id=space.slice(i+1);
  return ['ground','room'].includes(kind)&&Object.hasOwn(atlas,id);
}
const validPoint=value=>object(value)&&['x','y','z','yaw'].every(k=>Number.isFinite(value[k]))&&
  Math.abs(value.x)<=650&&Math.abs(value.z)<=650&&Math.abs(value.y)<=150;
const numberIn=(value,min,max,fallback=0)=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):fallback;

// Only transmit appearance features and a bounded pose. Never deserialize
// arbitrary remote objects into the economy, player save or Three.js scene.
export function sanitizeNetworkPose(raw){
  if(!validPoint(raw)||!validSpace(raw.space))return null;
  const look={...defaultLook};
  if(object(raw.look)){
    for(const [key,fallback] of Object.entries(defaultLook)){
      const value=raw.look[key];
      if(typeof fallback==='string'){
        if(typeof value==='string'&&/^#[a-f\d]{6}$/i.test(value))look[key]=value;
      }else if(Number.isInteger(value)&&value>=0&&value<=(key==='hat'?6:2))look[key]=value;
    }
    if(OUTFIT_IDS.includes(raw.look.costume))look.costume=raw.look.costume;
  }
  const quantize=v=>Math.round(v*100)/100;
  const point=v=>({x:quantize(v.x),y:quantize(v.y),z:quantize(v.z),
    yaw:quantize(Math.atan2(Math.sin(v.yaw),Math.cos(v.yaw)))});
  const arrival=raw.space==='air'&&validPoint(raw.arrival)&&typeof raw.arrival.site==='string'&&Object.hasOwn(atlas,raw.arrival.site)?
    {site:raw.arrival.site,...point(raw.arrival)}:null;
  const sleeping=raw.space==='room:home'&&raw.mounted!==true&&raw.sleeping===true;
  const emote=raw.space!=='air'&&!raw.mounted&&!sleeping&&numberIn(raw.speed,0,48)<=.22?
    sanitizeEmote(raw.emote):null;
  const leg=sanitizeTeamLeg(raw);
  return {space:raw.space,...point(raw),
    mounted:raw.mounted===true,air:quantize(numberIn(typeof raw.air==='boolean'?Number(raw.air):raw.air,0,1,raw.space==='air'?1:0)),
    pitch:quantize(numberIn(raw.pitch,-.8,.8)),lean:quantize(numberIn(raw.lean,-1,1)),
    speed:quantize(numberIn(raw.speed,0,48)),arrival,emote,sleeping,
    ...(leg?{leg}:{}),
    ...(raw.space==='air'?{dodgeLean:quantize(numberIn(raw.dodgeLean,-1,1)),diving:raw.diving===true,
      boosting:raw.boosting===true,momentum:quantize(numberIn(raw.momentum,0,1))}:{}),
    pegasus:raw.pegasus===true,parcel:raw.parcel===true,pet:validPet(raw.pet),look};
}
function readProfile(id,raw){
  if(!validId(id)||!object(raw)||typeof raw.name!=='string'||raw.name.length>64)return null;
  const pose=raw.pose===null?null:sanitizeNetworkPose(raw.pose);
  if(!pose&&raw.pose!==null)return null;
  return {id,name:safeName(raw.name),pose};
}
function profile(id,getName,getPose){
  return {id,name:safeName(getName()),pose:sanitizeNetworkPose(getPose())};
}
function emitPeers(records,selfId,callbacks){
  const list=records.filter(record=>record.id!==selfId);
  callbacks.onPeers(list.filter(record=>record.pose).map(({id,name,pose})=>({id,name,pose})));
  callbacks.onMembers(list.map(({id,name})=>({id,name})));
}
function wait(ms){
  return new Promise(resolve=>setTimeout(resolve,ms));
}
const worldCacheKey=(mode,code)=>`courier-shared-world-v2:${mode}:${code}`;
const recentRoomKey=(mode,identity)=>`courier-recent-room-v2:${mode}:${encodeURIComponent(identity)}`;
const ROOM_HISTORY_KEY='courier-room-history-v2';
const historyKey=(mode,identity)=>mode==='local'?`${ROOM_HISTORY_KEY}:local`:`${ROOM_HISTORY_KEY}:network:${encodeURIComponent(identity)}`;
const historyEntryKey=(mode,entry)=>mode==='local'?`${entry.code}:${entry.identity}`:entry.code;
const clockText=minute=>String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');

export function mergeRoomHistory(mode,...lists){
  const records=new Map();
  for(const list of lists){
    if(!Array.isArray(list))continue;
    for(const raw of list){
      if(!validCode(raw?.code)||!validId(raw.identity))continue;
      const entry={code:raw.code,identity:raw.identity,name:safeName(raw.name),
        day:Number.isSafeInteger(raw.day)&&raw.day>=1?raw.day:1,
        minute:Number.isFinite(raw.minute)?Math.min(1439,Math.max(0,Math.floor(raw.minute))):420,
        updatedAt:Number.isSafeInteger(raw.updatedAt)&&raw.updatedAt>=0?raw.updatedAt:0,
        created:raw.created===true};
      const key=historyEntryKey(mode,entry),previous=records.get(key);
      if(!previous||entry.updatedAt>=previous.updatedAt)records.set(key,{...entry,created:entry.created||!!previous?.created});
      else if(entry.created)previous.created=true;
    }
  }
  return [...records.values()].sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,100);
}
function readHistory(mode,identity){
  try{return mergeRoomHistory(mode,JSON.parse(globalThis.localStorage?.getItem(historyKey(mode,identity))||'[]'));}
  catch{return [];}
}
function writeHistory(mode,identity,entries){
  try{globalThis.localStorage?.setItem(historyKey(mode,identity),JSON.stringify(entries));}catch{}
}
function migrateLocalHistory(currentIdentity){
  const entries=[];
  try{
    const storage=globalThis.localStorage;
    const prefix='courier-recent-room-v2:local:';
    for(let i=0;i<storage.length;i++){
      const key=storage.key(i);
      if(!key?.startsWith(prefix))continue;
      const identity=decodeURIComponent(key.slice(prefix.length)),code=storage.getItem(key);
      if(!validCode(code)||!validId(identity))continue;
      const player=JSON.parse(storage.getItem(roomPlayerKey('local',code,identity))||'null');
      const world=readCachedWorld('local',code);
      entries.push({code,identity,name:player?.player?.name||player?.name||'小邮差',
        day:world?.day||1,minute:world?.minute||420,updatedAt:player?.savedAt||0});
    }
  }catch{}
  return mergeRoomHistory('local',entries,readHistory('local',currentIdentity));
}
// A history entry carries the original local player identity, which allows
// recovery even after the whole browser closes. Do not let two windows write
// to the same local slot at the same time.
async function claimLocalRoom(code,identity){
  if(!globalThis.navigator?.locks?.request)return ()=>{};
  return new Promise((resolve,reject)=>{
    navigator.locks.request(`courier-room-slot:${code}:${identity}`,{ifAvailable:true},lock=>{
      if(!lock){reject(new Error('这份本地房间存档已在其他窗口打开。'));return;}
      return new Promise(release=>resolve(release));
    }).catch(reject);
  });
}
function lastRoom(mode,identity){
  try{
    const code=globalThis.localStorage?.getItem(recentRoomKey(mode,identity));
    return validCode(code)?code:'';
  }catch{return '';}
}
function rememberRoom(mode,identity,code){
  try{globalThis.localStorage?.setItem(recentRoomKey(mode,identity),code);}catch{}
}
function readCachedWorld(mode,code){
  try{
    const raw=JSON.parse(globalThis.localStorage?.getItem(worldCacheKey(mode,code))||'null');
    return raw?.version===2?normalizeRoomWorld(raw):null;
  }catch{return null;}
}
function cacheWorld(mode,code,world){
  try{globalThis.localStorage?.setItem(worldCacheKey(mode,code),JSON.stringify(world));}catch{}
}
function latestWorld(first,second){
  if(!first)return second;
  if(!second)return first;
  if(first.revision!==second.revision)return first.revision>second.revision?first:second;
  if(first.day!==second.day)return first.day>second.day?first:second;
  return first.minute>=second.minute?first:second;
}

// Serialize writes so a slow request cannot replace a later checkpoint.
function saveQueue(write,onError,delay=0){
  let running=null,queued=null,timer=null;
  function flush(){
    clearTimeout(timer);timer=null;
    if(running||!queued)return running;
    const value=queued;queued=null;
    running=(async()=>write(value))().catch(onError).finally(()=>{
      running=null;if(queued)flush();
    });
    return running;
  }
  return {save(value){queued=value;if(!delay)flush();else if(!timer)timer=setTimeout(flush,delay);},flush,
    async drain(){while(running||queued)await flush();},
  };
}
function sdkWork(){
  // The original Vibe Hub play URL remains the authoritative room scope.
  return WORK;
}
let sdkPromise;
function loadSDK(){
  if(globalThis.VibeHub?.init)return Promise.resolve(globalThis.VibeHub);
  if(sdkPromise)return sdkPromise;
  sdkPromise=new Promise((resolve,reject)=>{
    const tag=document.createElement('script');
    tag.src=SDK_URL;tag.async=true;
    const timeout=setTimeout(()=>fail('Vibe Hub 网络加载超时。请检查网络后重试。'),15000);
    function fail(message){
      clearTimeout(timeout);tag.remove();
      reject(new Error(message));
    }
    tag.onload=()=>{
      clearTimeout(timeout);
      if(globalThis.VibeHub?.init)resolve(globalThis.VibeHub);
      else fail('联机 SDK 加载失败。');
    };
    tag.onerror=()=>fail('无法连接 Vibe Hub 联机服务。');
    document.head.append(tag);
  }).catch(error=>{sdkPromise=null;throw error;});
  return sdkPromise;
}

// SDK callbacks refer to a room instance, so a delayed callback from a
// previously closed room cannot affect a newly joined one.
export function createVibeSync(room,callbacks,initialWorld=null){
  const self=room.peerId,members=new Map();
  let active=true,sequence=0,snapshotSequence=0,lastSnapshot=-1,lastHost=room.hostId;
  let remoteSnapshot=[],ticker,lastSnapshotAt=now(),errorAt=0;
  const connected=new Set();
  const chat=roomChat(self,members,callbacks,()=>room.isHost?self:room.hostId,
    packet=>room.sendToHost(packet),packet=>room.send(packet));
  const publish=()=>emitPeers(room.isHost?[...members.values()]:remoteSnapshot,self,callbacks);
  function sendReliable(message){
    try{(room.send||room.sendRealtime).call(room,message);}catch{}
  }
  const world=createRoomWorldSession({self,
    sendAction(command){
      try{(room.sendToHost||room.sendRealtimeToHost).call(room,{v:VERSION,t:'world-action',command});}catch{}
    },
    broadcast(payload){sendReliable({v:VERSION,t:'world',payload});},
    onState(snapshot){callbacks.onRoomState?.(snapshot);},
    onCheckpoint(state,checkpoint){
      try{room.setHostCheckpoint?.(checkpoint);}catch{}
      callbacks.onCheckpoint?.(state);
    },
  });
  function participants(){
    const roster=[{id:self,name:safeName(callbacks.getName())}];
    // A joined connection without a first position still counts against the
    // sleep barrier. A disconnected participant is removed by the host.
    for(const id of new Set([...connected,...members.keys()])){
      if(id!==self)roster.push({id,name:members.get(id)?.name||'小邮差'});
    }
    return roster;
  }
  function hostChanged(event){
    const checkpoint=readRoomPayload(event?.checkpoint)||world.payload();
    lastSnapshot=-1;lastHost=room.hostId;remoteSnapshot=[];members.clear();
    connected.clear();
    for(const peer of room.peers?.()||[])if(peer.open||peer.reconnecting)connected.add(peer.id);
    publish();
    if(active){
      callbacks.onMessage('房主已接替，正在同步房间存档。');
      if(room.isHost){
        world.activateHost(checkpoint,participants(),now());
        room.announce(ROOM_META).catch(()=>{if(active)callbacks.onMessage('已接任房主，房间暂时无法邀请新伙伴。');});
      }else world.becomeGuest();
    }
  }
  room.onHostChange(event=>{if(active)hostChanged(event);});
  room.onPeer(event=>{
    if(!active)return;
    if(event.type==='leave'){
      chat.forget(event.id);
      connected.delete(event.id);
      members.delete(event.id);
      remoteSnapshot=remoteSnapshot.filter(item=>item.id!==event.id);
      world.setParticipants(participants());
      publish();
    }else if(event.type==='join'){
      if(validId(event.id))connected.add(event.id);
      world.setParticipants(participants());
      callbacks.onMessage('伙伴已连接，正在同步位置。');
    }else if(event.type==='reconnecting'){
      callbacks.onMessage('伙伴连接中断，正在自动重连。');
    }else if(event.type==='error'){
      callbacks.onMessage('联机连接遇到问题。若未恢复，请重新加入房间。');
    }
  });
  room.onMessage((message,from)=>{
    if(!active||!validId(from)||from===self||!object(message)||message.v!==VERSION)return;
    if(message.t==='chat'||message.t==='chat-send'){chat.receive(message,from);return;}
    if(room.isHost&&message.t==='world-action'){
      world.receiveAction(from,message.command);return;
    }
    if(!room.isHost&&message.t==='world'&&from===room.hostId){
      world.receiveState(message.payload);return;
    }
    if(room.isHost&&message.t==='pose'&&validSequence(message.n)){
      const previous=members.get(from);
      if(previous&&previous.sequence>=message.n)return;
      if(!previous&&members.size>=MAX_PLAYERS-1)return;
      const player=readProfile(from,message);
      if(!player)return;
      members.set(from,{...player,sequence:message.n,seen:now()});
      connected.add(from);world.setParticipants(participants());
    }else if(!room.isHost&&message.t==='snapshot'&&from===room.hostId&&validSequence(message.n)){
      if(from!==lastHost){lastHost=from;lastSnapshot=-1;}
      if(message.n<=lastSnapshot||!Array.isArray(message.players)||message.players.length>MAX_PLAYERS)return;
      const next=[],ids=new Set();
      for(const entry of message.players){
        if(!object(entry))continue;
        const player=readProfile(entry.id,entry);
        if(!player||ids.has(player.id))continue;
        ids.add(player.id);next.push(player);
      }
      lastSnapshot=message.n;
      remoteSnapshot=next;
      world.receiveState(message.payload);
      publish();
      lastSnapshotAt=now();
    }
  });
  function tick(){
    if(!active)return;
    const local=profile(self,callbacks.getName,callbacks.getPose);
    try{
      if(room.isHost){
        const time=now();
        for(const [id,record] of members)if(time-record.seen>STALE_MS){
          members.delete(id);
          if(!(room.peers?.()||[]).some(peer=>peer.id===id&&(peer.open||peer.reconnecting)))connected.delete(id);
        }
        world.setParticipants(participants());world.tick(time);
        const players=[local,...[...members.values()].map(({id,name,pose})=>({id,name,pose}))];
        room.sendRealtime({v:VERSION,t:'snapshot',n:++snapshotSequence,players,payload:world.payload()});
        publish();
      }else{
        world.tick(now());
        room.sendRealtimeToHost({v:VERSION,t:'pose',n:++sequence,name:local.name,pose:local.pose});
        if(remoteSnapshot.length&&now()-lastSnapshotAt>STALE_MS){remoteSnapshot=[];publish();}
      }
    }catch{
      if(now()-errorAt>3000){
        errorAt=now();callbacks.onMessage('位置同步暂时中断，正在等待连接恢复。');
      }
    }
  }
  if(room.isHost){
    for(const peer of room.peers?.()||[])if(peer.open||peer.reconnecting)connected.add(peer.id);
    world.activateHost(initialWorld,participants(),now());
  }
  ticker=room.createTicker(HZ,tick);
  tick();
  return {
    update(){},
    sendChat:text=>active&&chat.send(text),
    get roomState(){return world.snapshot;},
    requestSleep:world.requestSleep,cancelSleep:world.cancelSleep,submitShared:world.submitShared,
    leave(){
      if(!active)return;
      world.checkpoint();
      active=false;ticker?.stop();
      members.clear();remoteSnapshot=[];
      const disconnect=()=>{try{room.leave();}catch{}};
      // Only the current host may write room.data. Give the last checkpoint
      // a bounded chance to finish before relinquishing host authority.
      if(room.isHost&&callbacks.beforeLeave)Promise.race([callbacks.beforeLeave(),wait(2500)]).finally(disconnect);
      else disconnect();
      emitPeers([],self,callbacks);
    }
  };
}

// Local test mode uses browser IPC only. Its room code works in a second
// window under the same browser origin, never across different devices.
export async function createLocalSync(code,creating,callbacks){
  if(!globalThis.BroadcastChannel)throw new Error('此浏览器不支持同设备双窗口测试。');
  const self=peerId(),channel=new BroadcastChannel('sky-courier-local-v2:'+code);
  const members=new Map();
  const startedAt=Date.now();
  const saved=readCachedWorld('local',code);
  if(creating&&saved){channel.close();throw new Error('房号已被使用，请重新创建。');}
  let active=true,sequence=0,lastSend=-Infinity,accepted=creating,full=false,duplicate=false,timer,leader=creating?self:null;
  const localProfile=validId(callbacks.localIdentity)?callbacks.localIdentity:null;
  function send(type,to,extra={}){
    channel.postMessage({v:VERSION,t:type,n:++sequence,...profile(self,callbacks.getName,callbacks.getPose),
      startedAt,to,leader,localProfile,...extra});
  }
  const chat=roomChat(self,members,callbacks,()=>leader,
    packet=>send('chat-packet',leader,{packet}),packet=>send('chat-packet',null,{packet}));
  const world=createRoomWorldSession({self,
    sendAction(command){if(leader)send('world-action',leader,{command});},
    broadcast(payload){send('world',null,{payload});},
    onState(snapshot){callbacks.onRoomState?.(snapshot);},
    onCheckpoint(state){cacheWorld('local',code,state);callbacks.onCheckpoint?.(state);},
  });
  const publish=()=>emitPeers([...members.values()],self,callbacks);
  const participants=()=>[{id:self,name:safeName(callbacks.getName())},...members.values()];
  function elect(){
    if(!accepted)return;
    const candidates=[{id:self,startedAt},...members.values()];
    // Existing host remains the authority until it actually leaves. On
    // recovery or a simultaneous reopen, the oldest active tab wins.
    const next=leader&&candidates.some(item=>item.id===leader)?leader:
      candidates.sort((a,b)=>a.startedAt-b.startedAt||a.id.localeCompare(b.id))[0].id;
    if(next===leader&&world.isHost===(next===self)){
      world.setParticipants(participants());return;
    }
    leader=next;
    if(next===self)world.activateHost(world.payload()||saved,participants(),now());
    else world.becomeGuest();
  }
  channel.onmessage=event=>{
    const msg=event.data;
    if(!active||!object(msg)||msg.v!==VERSION||!validSequence(msg.n)||
      !validId(msg.id)||msg.id===self||(msg.to&&msg.to!==self))return;
    if(msg.t==='full'){if(!accepted)full=true;return;}
    if(msg.t==='duplicate'){if(!accepted)duplicate=true;return;}
    if(msg.t==='bye'){
      chat.forget(msg.id);
      if(msg.id===leader&&!world.isHost)world.receiveState(msg.payload);
      members.delete(msg.id);if(msg.id===leader)leader=null;
      elect();publish();return;
    }
    if(msg.t==='chat-packet'){
      if(accepted)chat.receive(msg.packet,msg.id);
      return;
    }
    if(msg.t==='world-action'){
      if(world.isHost)world.receiveAction(msg.id,msg.command);return;
    }
    if(msg.t==='world'){
      if(accepted&&msg.id===leader)world.receiveState(msg.payload);return;
    }
    if(!['hello','welcome','pose'].includes(msg.t))return;
    const old=members.get(msg.id);
    if(old&&old.sequence>=msg.n)return;
    const record=readProfile(msg.id,msg);
    if(!record)return;
    if(msg.t==='hello'&&world.isHost&&validId(msg.localProfile)&&
      (localProfile===msg.localProfile||[...members.values()].some(member=>member.id!==msg.id&&member.localProfile===msg.localProfile))){
      send('duplicate',msg.id);return;
    }
    if(!old&&members.size>=MAX_PLAYERS-1){
      if(msg.t==='hello'&&world.isHost)send('full',msg.id);
      return;
    }
    if(!accepted&&msg.t==='welcome'&&msg.id===msg.leader&&readRoomPayload(msg.payload)){
      accepted=true;leader=msg.id;world.becomeGuest();world.receiveState(msg.payload);
    }
    if(!accepted)return;
    members.set(msg.id,{...record,sequence:msg.n,seen:now(),localProfile:validId(msg.localProfile)?msg.localProfile:null,
      startedAt:Number.isFinite(msg.startedAt)?msg.startedAt:Date.now()});
    // Two tabs can reopen the same saved room at almost the same moment.
    // The older tab is the deterministic authority in that rare case.
    if(world.isHost&&msg.leader===msg.id){
      const other=members.get(msg.id);
      if(other.startedAt<startedAt||other.startedAt===startedAt&&msg.id.localeCompare(self)<0){
        leader=msg.id;world.becomeGuest();
      }
    }
    elect();
    if(msg.id===leader&&!world.isHost)world.receiveState(msg.payload);
    if(msg.t==='hello'&&world.isHost)send('welcome',msg.id,{payload:world.payload()});
    publish();
  };
  if(!creating){
    send('hello');
    await wait(650);
    if(!accepted&&!full&&!duplicate){send('hello');await wait(950);}
    if(!accepted){
      if(saved&&!full&&!duplicate){accepted=true;leader=self;world.activateHost(saved,participants(),now());send('hello');}
      else{
        active=false;channel.close();
        throw new Error(duplicate?'这个本地邮差存档已在另一窗口打开。':full?'本地房间人数已满。':'没有找到本地房间，请先在另一窗口创建。');
      }
    }
  }else{world.activateHost(null,participants(),now());send('hello');}
  function tick(time=now()){
    if(!active||time-lastSend<INTERVAL)return;
    lastSend=time;
    let changed=false;
    for(const [id,record] of members)if(time-record.seen>STALE_MS){
      members.delete(id);if(id===leader)leader=null;changed=true;
    }
    if(changed){elect();publish();}
    world.tick(time);
    try{send('pose',null,{payload:world.isHost?world.payload():undefined});}catch{callbacks.onMessage('本地房间连接已断开。');}
  }
  // The low-rate fallback keeps a background tab discoverable when rAF stops.
  timer=setInterval(()=>tick(),1000);
  return {update:tick,sendChat:text=>active&&accepted&&chat.send(text),get roomState(){return world.snapshot;},
    requestSleep:world.requestSleep,cancelSleep:world.cancelSleep,submitShared:world.submitShared,leave(){
    if(!active)return;
    world.checkpoint();
    active=false;clearInterval(timer);
    try{send('bye',null,{payload:world.isHost?world.payload():undefined});}catch{}
    channel.close();members.clear();publish();
  }};
}

async function joinVibeRoom(client,code,creating,callbacks){
  if(!client.isLoggedIn())throw new Error('请先登录并授权 Vibe Hub 账号。');
  const id=roomId(code);
  const meta=await client.rooms.get(id);
  if(creating&&meta&&meta.players>0)throw new Error('房号已被使用，请重新创建。');
  if(!creating&&meta?.players>0){
    if(meta.open===false||meta.game!=='sky-courier'||meta.protocol!==VERSION)
      throw new Error('没有找到此邮差房间，请核对六位房号及游戏版本。');
    if(meta.players>=(meta.max||MAX_PLAYERS))throw new Error('房间已满，请选择其他房间。');
  }
  const room=await client.room.join(id,{topology:'host',forwardClientBroadcasts:false,
    migrateOnBackgroundMs:15000,realtime:{enabled:true}});
  let connection;
  try{
    if(creating&&!room.isHost)throw new Error('房号刚被他人创建，请重试。');
    const cached=readCachedWorld('network',code);
    let remote=null;
    try{
      const raw=await room.data.get(ROOM_WORLD_KEY);
      if(raw?.version===2)remote=normalizeRoomWorld(raw);
    }catch{
      if(room.isHost&&!creating&&!cached)throw new Error('无法读取房间存档，请检查网络后重试。');
    }
    const saved=latestWorld(remote,cached);
    if(creating&&saved)throw new Error('房号已有存档，请重新创建。');
    if(room.isHost&&!creating&&!saved)throw new Error('没有找到此邮差房间的存档，请核对六位房号。');
    const durable=saveQueue(state=>room.data.set(ROOM_WORLD_KEY,state,{ttl:0}),
      ()=>callbacks.onMessage('房间云存档暂未连接，本机保留了最近的共享进度。'));
    if(room.isHost){
      await room.announce(ROOM_META);
    }
    connection=createVibeSync(room,{...callbacks,beforeLeave:()=>durable.drain(),onCheckpoint(state){
      cacheWorld('network',code,state);durable.save(state);
      callbacks.onCheckpoint?.(state);
    }},saved);
    const deadline=now()+12000;
    while(activeConnectionPending(connection,room.peerId)&&now()<deadline)await wait(100);
    if(activeConnectionPending(connection,room.peerId))throw new Error('房主暂未发来房间存档，请重新加入。');
    return connection;
  }catch(error){if(connection)connection.leave();else room.leave();throw error;}
}

function activeConnectionPending(connection,id){
  return !connection.roomState?.participants.some(member=>member.id===id);
}

function friendlyError(error,fallback){
  const detail=typeof error?.message==='string'?error.message:'';
  if(/AUTH_EXPIRED|UNAUTHORIZED|401/i.test(detail))return '授权已过期，请重新登录 Vibe Hub。';
  if(/^[\u3000-\u9fff]/u.test(detail))return detail.slice(0,120);
  return fallback;
}

export function createCourierOnline({getPose,getName,onPeers,onStatus=()=>{},notify=()=>{},onChat=()=>{},
  onJoin=()=>{},onLeave=()=>{},onRoomState=()=>{},onClose=()=>{},onBeforeLeave=()=>{}}){
  const dialog=document.createElement('dialog');
  dialog.id='courier-online';dialog.className='online-room';
  dialog.setAttribute('aria-labelledby','online-title');
  dialog.innerHTML=`<div class="online-kicker">小镇邮政社　/　联机游戏</div><h2 id="online-title">好友房间</h2>
    <button class="dismiss" type="button" data-online-action="close" aria-label="关闭好友房间">×</button>
    <p class="online-description">一起住、一起装修。等所有在线的邮差都睡下，再迎接新的一天。</p>
    <div class="online-mode" role="group" aria-label="联机方式">
      <button type="button" id="online-vibe" data-online-action="network">Vibe Hub 联机</button>
      <button type="button" id="online-local" data-online-action="local">本地双窗口测试</button>
    </div>
    <section id="online-auth"></section>
    <div id="online-entry" class="online-entry">
      <section class="online-new">
      <h3>新建或加入</h3>
      <label class="online-name-label" for="online-name">邮差名字<input id="online-name" type="text" maxlength="32" autocomplete="off" placeholder="为你的邮差起名"></label>
      <button type="button" id="online-create" class="primary" data-online-action="create">＋ 创建新房间</button>
      <form id="online-join-form">
        <label for="online-room-code">好友的房间号</label>
        <div class="online-input-row"><input id="online-room-code" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="输入六位数字" aria-label="好友房号"><button type="submit" id="online-join">加入房间</button></div>
      </form>
      </section>
      <section id="online-history" aria-labelledby="online-history-title">
        <h3 id="online-history-title">我的房间存档</h3>
        <p id="online-history-empty" class="online-hint"></p>
        <div id="online-history-list"></div>
      </section>
    </div>
    <section id="online-connected" hidden>
      <div class="online-ticket"><small>把房号发给你的好友</small><strong id="online-room-label"></strong><span id="online-member-count"></span><span id="online-world-label"></span></div>
      <ul id="online-members" aria-label="房间成员"></ul>
      <div class="online-connected-actions"><button type="button" data-online-action="copy" id="online-copy">复制房号</button><button type="button" data-online-action="leave" id="online-leave">退出房间</button><button type="button" data-online-action="close" class="primary" id="online-return">进入小屋</button></div>
    </section>
    <p id="online-status" class="online-status" role="status" aria-live="polite"></p>
    <p id="online-hint" class="online-hint"></p>`;
  document.body.append(dialog);
  const $=id=>dialog.querySelector('#'+id);
  const localAddress=location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  let mode=localAddress?'local':'network',client,clientTask,authError='',busy=false,transport=null,code='';
  let message='',members=[],signature='',interfaceSignature='',snapshot=null,personalQueue=null,lastRoomScope='';
  let activeIdentity=null,activeCreated=false,releaseLocalSlot=null;
  let historyAccount=null,historyLoaded=false,historyTask=null,historyQueue=null,networkHistory=[];
  const localIdentity=localRoomIdentity();
  const residentChoices=new Map();
  writeHistory('local',localIdentity,migrateLocalHistory(localIdentity));
  function historyEntries(){
    if(mode==='local')return readHistory('local',localIdentity);
    const identity=client?.user?.id;
    return identity?mergeRoomHistory('network',readHistory('network',identity),historyAccount===identity?networkHistory:[]):[];
  }
  function prepareHistory(){
    const identity=client?.user?.id||null;
    if(historyAccount!==identity){
      historyAccount=identity;historyLoaded=false;historyTask=null;historyQueue=null;networkHistory=[];
    }
    if(!identity||historyLoaded||historyTask)return historyTask;
    const account=identity;
    historyQueue=saveQueue(entries=>{
      if(client?.user?.id===account&&client.isLoggedIn())return client.save.set(ROOM_HISTORY_KEY,entries,{ttl:0});
    },()=>{},1500);
    const task=client.save.get(ROOM_HISTORY_KEY).then(remote=>{
      if(historyAccount!==account)return;
      networkHistory=mergeRoomHistory('network',remote,readHistory('network',account));
      historyLoaded=true;writeHistory('network',account,networkHistory);
      historyQueue?.save(networkHistory);
    }).catch(()=>{}).finally(()=>{
      if(historyTask===task)historyTask=null;
      updateStatus(true);
    });
    historyTask=task;
    return task;
  }
  function recordHistory(next){
    if(!activeIdentity||!validCode(code)||!next||next.pending)return;
    const entry={code,identity:activeIdentity,name:safeName(getName()),day:next.day,minute:next.minute,
      updatedAt:Date.now(),created:activeCreated};
    const entries=mergeRoomHistory(mode,readHistory(mode,activeIdentity),mode==='network'&&historyAccount===activeIdentity?networkHistory:[],[entry]);
    writeHistory(mode,activeIdentity,entries);rememberRoom(mode,activeIdentity,code);
    if(mode==='network'&&historyAccount===activeIdentity){
      networkHistory=entries;if(historyLoaded)historyQueue?.save(entries);
    }
  }
  function renderHistory(disabled){
    const entries=historyEntries(),list=$('online-history-list');
    const signedIn=!!client?.isLoggedIn();
    const signature=JSON.stringify([entries,disabled,mode,signedIn]);
    if(list.dataset.history===signature)return;
    list.dataset.history=signature;list.replaceChildren();
    $('online-history-empty').hidden=!!entries.length;
    $('online-history-empty').textContent=mode==='network'&&!client?.isLoggedIn()?'授权登录后，可查看你的联机存档。':
      '暂无房间存档，新建或加入房间后将在这里保留。';
    // Multiple local windows can share a browser but still own different
    // couriers. List a house once and let its residents pick their own slot.
    const rooms=new Map();
    for(const entry of entries){
      if(!rooms.has(entry.code))rooms.set(entry.code,[]);
      rooms.get(entry.code).push(entry);
    }
    for(const residents of rooms.values()){
      const entry=residents[0];
      const card=document.createElement('article');card.className='online-history-card';
      const detail=document.createElement('div');detail.className='online-history-detail';
      const label=document.createElement('strong');label.textContent=entry.code;
      const day=document.createElement('span');day.textContent=`第 ${entry.day} 天 · ${clockText(entry.minute)}`;
      const owner=document.createElement('small');owner.textContent=entry.name+' · '+(entry.created?'我创建的':'我加入的');
      detail.append(label,day,owner);
      if(entry.updatedAt){
        const date=document.createElement('small');
        date.textContent='上次游玩 '+new Date(entry.updatedAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
        detail.append(date);
      }
      const actions=document.createElement('div');actions.className='online-history-actions';
      for(const [action,text] of [['resume','继续游戏'],['copy-history','复制房号']]){
        const button=document.createElement('button');button.type='button';button.dataset.onlineAction=action;
        button.dataset.roomCode=entry.code;button.dataset.identity=entry.identity;
        button.textContent=text;button.disabled=disabled;
        if(action==='resume')button.className='primary';
        actions.append(button);
      }
      if(residents.length>1){
        const select=document.createElement('select');
        select.setAttribute('aria-label',entry.code+' 的本机邮差');
        select.disabled=disabled;
        for(const member of residents){
          const option=document.createElement('option');
          option.value=member.identity;
          option.textContent=member.name+(member.created?' · 房主':' · 伙伴');
          select.append(option);
        }
        const selected=residents.find(r=>r.identity===residentChoices.get(entry.code))||
          residents.find(r=>r.identity===localIdentity)||residents.find(r=>r.name===$('online-name').value)||entry;
        select.value=selected.identity;
        const sync=()=>{actions.querySelector('[data-online-action=resume]').dataset.identity=select.value;};
        select.onchange=()=>{residentChoices.set(entry.code,select.value);sync();};sync();
        owner.replaceWith(select);
      }
      card.append(detail,actions);list.append(card);
    }
  }
  function state(){
    return {connected:!!transport,room:code,transport:mode,count:transport?members.length+1:0,message};
  }
  function updateStatus(force=false){
    const next=state(),key=JSON.stringify(next);
    if(key!==signature){signature=key;onStatus(next);}
    const hud=document.querySelector('[data-page="online"]');
    if(hud){
      const value=transport?'true':'false';
      if(hud.dataset.connected!==value)hud.dataset.connected=value;
      hud.title=transport?`房间 ${code} · ${members.length+1}/${MAX_PLAYERS} 人`:'打开好友房间（N）';
    }
    if(!dialog.open&&!force)return;
    const nextInterface=JSON.stringify([key,members,snapshot?.day,snapshot?.minute,snapshot?.sleeping,snapshot?.sleepTransition,!!client,!!clientTask,busy,authError,
      client?.isLoggedIn(),client?.user?.name,safeName(getName())]);
    if(force||nextInterface!==interfaceSignature){interfaceSignature=nextInterface;render();}
  }
  function note(text){message=text;updateStatus();}
  function render(){
    const connected=!!transport,network=mode==='network',signedIn=!!client?.isLoggedIn();
    const identity=network?client?.user?.id:localIdentity;
    const scope=identity?recentRoomKey(mode,identity):mode;
    dialog.classList.toggle('in-room',connected);
    $('online-title').textContent=connected?'共同小屋':'好友房间';
    if(scope!==lastRoomScope){
      lastRoomScope=scope;
      $('online-room-code').value=identity&&!historyEntries().length?lastRoom(mode,identity):'';
    }
    $('online-vibe').setAttribute('aria-pressed',String(network));
    $('online-local').setAttribute('aria-pressed',String(!network));
    $('online-vibe').disabled=busy||connected;
    $('online-local').disabled=busy||connected;
    dialog.querySelector('.dismiss').disabled=busy;
    $('online-return').disabled=busy;
    $('online-auth').hidden=!network||connected;
    const auth=$('online-auth');
    const authKey=network?JSON.stringify([signedIn,client?.user?.name,!!client,!!clientTask,authError,busy]):'local';
    if(auth.dataset.state!==authKey){
      auth.dataset.state=authKey;auth.replaceChildren();
      if(network){
        const status=document.createElement('span');
        status.textContent=signedIn?'已授权：'+safeName(client.user?.name):
          authError||(!client?'连接 Vibe Hub 后即可授权账号。':'请登录 Vibe Hub，才能跨设备联机。');
        const btn=document.createElement('button');
        btn.type='button';btn.dataset.onlineAction=signedIn?'logout':client?'login':'prepare';
        btn.textContent=signedIn?'退出授权':client?'授权登录':clientTask?'正在连接…':'连接 Vibe Hub';
        btn.disabled=busy||!!clientTask;
        auth.append(status,btn);
      }
    }
    $('online-entry').hidden=connected;
    $('online-connected').hidden=!connected;
    $('online-create').disabled=busy||network&&!signedIn;
    $('online-name').disabled=busy||connected;
    $('online-room-code').disabled=busy||network&&!signedIn;
    $('online-join').disabled=busy||network&&!signedIn;
    renderHistory(busy||network&&!signedIn);
    $('online-room-label').textContent=code;
    $('online-member-count').textContent=(members.length+1)+' / '+MAX_PLAYERS+' 名邮差';
    const minute=snapshot?.minute??420;
    const clock=clockText(minute);
    $('online-world-label').textContent=`第 ${snapshot?.day??1} 天 · ${clock} · ${snapshot?.sleepTransition?'正在同步入睡':`已准备睡觉 ${snapshot?.sleeping.length??0}/${snapshot?.participants.length??1}`}`;
    const list=$('online-members'),listKey=JSON.stringify([safeName(getName()),members,snapshot?.sleeping]);
    if(list.dataset.members!==listKey){
      list.dataset.members=listKey;list.replaceChildren();
      const own=document.createElement('li');
      own.textContent=safeName(getName())+'（你）'+(snapshot?.sleeping.includes(snapshot.selfId)?' · 待入睡':'');list.append(own);
      for(const member of members){
        const li=document.createElement('li');li.textContent=member.name+(snapshot?.sleeping.includes(member.id)?' · 待入睡':'');list.append(li);
      }
    }
    $('online-status').textContent=message;
    $('online-hint').textContent=network?'每间小屋最多住 4 人。房间内的金币和订单单独保存。':
      '本地房间限同一浏览器的不同窗口。和其他设备的好友一起玩，请选 Vibe Hub 联机。';
  }
  async function prepare(){
    if(client)return client;
    if(clientTask)return clientTask;
    authError='';
    clientTask=(async()=>{
      const sdk=await loadSDK();
      const result=await sdk.init({work:sdkWork()});
      client=result;
      client.onAuthChange(user=>{
        void prepareHistory();
        if(!user&&mode==='network'&&transport)leave('账号授权失效，请重新登录和加入。');
        else updateStatus();
      });
      void prepareHistory();
      return client;
    })().catch(error=>{
      authError=friendlyError(error,'无法连接 Vibe Hub。可以稍后重试或使用双窗口测试。');
      return null;
    }).finally(()=>{clientTask=null;updateStatus();});
    updateStatus();
    return clientTask;
  }
  function choose(next){
    if(busy||transport)return;
    mode=next;message='';
    updateStatus();
    if(mode==='network'&&location.protocol!=='file:')void prepare();
    if(mode==='network'&&client)void prepareHistory();
  }
  async function authenticate(){
    if(!client||busy)return;
    busy=true;note('等待 Vibe Hub 账号授权。');
    try{await client.login();void prepareHistory();note('授权成功，可以创建或加入好友房间。');}
    catch(error){note(friendlyError(error,'授权未完成。请通过 Vibe Hub 试玩页重试。'));}
    finally{busy=false;updateStatus();}
  }
  function leave(text='已退出房间，房间存档已保留。',interactive=true){
    const previous=transport;
    if(previous){
      // Save the current personal room state before the transport is closed.
      // This also covers reloads and pagehide, where onLeave is intentionally
      // skipped and the caller otherwise has no save hook.
      try{onBeforeLeave();}catch{}
      recordHistory(snapshot);
    }
    if(previous&&interactive)onLeave();
    personalQueue?.flush();personalQueue=null;
    historyQueue?.flush();
    transport=null;code='';members=[];snapshot=null;
    previous?.leave();
    releaseLocalSlot?.();releaseLocalSlot=null;activeIdentity=null;activeCreated=false;
    onPeers([]);
    note(text);
    if(previous&&interactive)close();
  }
  async function connect(creating,entry=null){
    if(busy||transport)return;
    const wanted=creating?randomCode():(entry?.code||$('online-room-code').value.trim());
    if(!validCode(wanted)){note('请输入正确的六位数字房号。');return;}
    if(mode==='network'&&!client?.isLoggedIn()){note('请先完成 Vibe Hub 授权。');return;}
    const name=safeName(entry?.name||$('online-name').value);
    // In a second window the default name may match the host. Only a deliberate
    // click on a previous save should take over a different window's character.
    const remembered=mode==='local'&&!creating?entry||historyEntries().find(item=>item.code===wanted&&item.identity===localIdentity):null;
    const identity=mode==='network'?client.user.id:remembered?.identity||localIdentity;
    busy=true;note(creating?'正在创建房间…':'正在连接好友房间…');
    let joined=false,received=null,lastCached=-Infinity,cachedRevision=-1;
    const callbacks={getPose,getName:()=>joined?getName():name,onPeers,onMembers(next){
      members=next;updateStatus();
    },onMessage:note,onChat(entry){if(joined&&transport===connection)onChat(entry);},onRoomState(next){
      received=next;
      if(!joined)return;
      snapshot=next;onRoomState(next);updateStatus();
      // Keep a local recovery copy even during a temporary cloud outage.
      if(!next.pending&&(next.revision!==cachedRevision||now()-lastCached>=30000)){
        cachedRevision=next.revision;lastCached=now();
        cacheWorld(mode,wanted,normalizeRoomWorld(next));
        recordHistory(next);
      }
    }};
    let connection,joining=false;
    try{
      if(mode==='local')releaseLocalSlot=await claimLocalRoom(wanted,identity);
      connection=mode==='network'?await joinVibeRoom(client,wanted,creating,callbacks):
        await createLocalSync(wanted,creating,{...callbacks,localIdentity:identity});
      let personalSave=null;
      if(mode==='network'){
        const slot=`courier-player-room-v2-${wanted}`;
        try{personalSave=await client.save.get(slot);}catch{}
        personalQueue=saveQueue(record=>{
          if(client?.user?.id===identity&&client.isLoggedIn())return client.save.set(slot,record,{ttl:0});
        },
          ()=>note('个人云存档暂未连接，本机进度已保留。'),1500);
      }
      transport=connection;code=wanted;snapshot=connection.roomState||received;
      if(!snapshot)throw new Error('房间存档尚未载入，请重新加入。');
      activeIdentity=identity;activeCreated=creating||!!entry?.created||!!remembered?.created;
      joining=true;
      onJoin({mode,code,identity,name,creating,roomState:snapshot,personalSave});
      joined=true;
      if(!snapshot.pending)cacheWorld(mode,wanted,normalizeRoomWorld(snapshot));
      recordHistory(snapshot);
      $('online-room-code').value='';
      $('online-return').textContent='进入小屋';
      note(creating?'房间已创建，分享上面的六位房号即可邀请好友。':'已载入房间存档。');
      notify('已加入好友房间 · '+code);
    }catch(error){
      if(joining)onLeave();
      connection?.leave();transport=null;code='';snapshot=null;personalQueue=null;
      releaseLocalSlot?.();releaseLocalSlot=null;activeIdentity=null;activeCreated=false;
      members=[];onPeers([]);
      note(friendlyError(error,'未能加入房间，请检查网络、账号和房号后重试。'));
    }finally{busy=false;updateStatus();}
  }
  function close(){
    if(!busy&&dialog.open){dialog.close();onClose();}
  }
  async function copyCode(target=code){
    try{await navigator.clipboard.writeText(target);note('房号 '+target+' 已复制。');}
    catch{note('房号是 '+target+'，可直接告诉好友。');}
  }
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('[data-online-action]'),action=button?.dataset.onlineAction;
    if(action==='close')close();
    else if(action==='network'||action==='local')choose(action);
    else if(action==='prepare')void prepare();
    else if(action==='login')void authenticate();
    else if(action==='logout'){if(busy)return;leave('已退出 Vibe Hub 授权。');client?.logout();updateStatus();}
    else if(action==='create')void connect(true);
    else if(action==='resume'){
      const entry=historyEntries().find(item=>item.code===button.dataset.roomCode&&item.identity===button.dataset.identity);
      if(entry){
        if(mode==='local')residentChoices.set(entry.code,entry.identity);
        $('online-room-code').value=entry.code;$('online-name').value=entry.name;void connect(false,entry);
      }
    }
    else if(action==='leave')leave();
    else if(action==='copy')void copyCode();
    else if(action==='copy-history')void copyCode(button.dataset.roomCode);
  });
  $('online-join-form').addEventListener('submit',event=>{event.preventDefault();void connect(false);});
  globalThis.addEventListener('storage',event=>{
    if(mode==='local'&&event.key===historyKey('local',localIdentity)&&dialog.open)updateStatus(true);
  });
  globalThis.addEventListener('pagehide',event=>{
    // A page kept in back/forward cache can be resumed with all its JavaScript
    // state intact. Restore the solo/lobby state before that document freezes.
    // Ordinary reload/close only needs the room checkpoint and history entry.
    if(transport)leave('',event.persisted===true);
  });
  render();
  return {
    open(options={}){
      message='';
      $('online-return').textContent='返回游戏';
      if(!transport&&!busy){
        if(['local','network'].includes(options.mode))mode=options.mode;
        $('online-name').value=safeName(getName());
      }
      if(!dialog.open)dialog.showModal();
      dialog.scrollTop=0;
      updateStatus(true);
      if(mode==='network'&&location.protocol!=='file:')void prepare();
      if(mode==='network'&&client)void prepareHistory();
    },
    close,leave,
    sendChat(text){return transport?.sendChat(text)||false;},
    update(time){transport?.update(time);},
    requestSleep(){return transport?.requestSleep()||false;},
    cancelSleep(){return transport?.cancelSleep()||false;},
    submitShared(patch){return transport?.submitShared(patch)||false;},
    savePersonal(record){personalQueue?.save(record);},
    get roomState(){return snapshot;},
    get active(){return dialog.open;},
    get connected(){return !!transport;},
    get status(){return state();}
  };
}
