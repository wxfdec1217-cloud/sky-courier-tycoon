import {loadCourier,COURIER_SAVE,endDay} from './courierRun.mjs';
import {normalizeYard,loadDelivery,settleDelivery,wealthProgress} from './delivery.mjs';
import {DECOR_FURNITURE,normalizeDecor} from './courierDecor.mjs';

const ROOM_SAVE_PREFIX=COURIER_SAVE+'-room';
const LOCAL_ID_KEY=ROOM_SAVE_PREFIX+'-local-identity';
const LOCAL_WINDOW_PREFIX='courier-local:';
const validIdentity=value=>typeof value==='string'&&value.length>0&&value.length<=256;
const validLocalIdentity=value=>typeof value==='string'&&/^local-[\da-z-]+$/.test(value)&&value.length<=128;
let memoryIdentity;

function makeLocalIdentity(){
  const values=new Uint32Array(4);
  globalThis.crypto.getRandomValues(values);
  return 'local-'+Array.from(values,value=>value.toString(36)).join('-');
}

// A new tab can inherit an opener's sessionStorage. Use a tab-local window
// marker when possible so two windows don't overwrite each other's room slot.
// The marker survives a reload, as does sessionStorage.
export function localRoomIdentity(session,browser=globalThis.window){
  let storage=session,stored;
  try{
    if(storage===undefined)storage=globalThis.sessionStorage;
    stored=storage?.getItem(LOCAL_ID_KEY);
  }catch{}
  let identity;
  try{
    if(typeof browser?.name==='string'&&browser.name.startsWith(LOCAL_WINDOW_PREFIX)){
      const candidate=browser.name.slice(LOCAL_WINDOW_PREFIX.length);
      if(validLocalIdentity(candidate))identity=candidate;
    }else if(browser?.name===''){
      // An unnamed, newly opened window gets its own slot, even if its
      // sessionStorage was copied from the opener.
      identity=makeLocalIdentity();
    }
  }catch{}
  if(!identity)identity=validLocalIdentity(stored)?stored:storage?makeLocalIdentity():memoryIdentity||makeLocalIdentity();
  memoryIdentity=identity;
  try{
    if(browser&&(browser.name===''||browser.name.startsWith(LOCAL_WINDOW_PREFIX)))
      browser.name=LOCAL_WINDOW_PREFIX+identity;
  }catch{}
  try{storage?.setItem(LOCAL_ID_KEY,identity);}catch{}
  return identity;
}

export function roomPlayerKey(mode,code,identity){
  if(!['network','local'].includes(mode)||typeof code!=='string'||!/^\d{6}$/.test(code)||!validIdentity(identity))return null;
  try{return `${ROOM_SAVE_PREFIX}:${mode}:${code}:${encodeURIComponent(identity)}`;}
  catch{return null;}
}

export function normalizeRoomHouse(raw){
  const houseLevel=Number.isInteger(raw?.houseLevel)?Math.max(0,Math.min(3,raw.houseLevel)):0;
  const owned=Array.isArray(raw?.furniture)?raw.furniture:[];
  const furniture=DECOR_FURNITURE.filter(item=>owned.includes(item.id)).map(item=>item.id);
  const landscape=[1,2].includes(raw?.landscape)?raw.landscape:0;
  const scenery=['sun','bloom','snow'].slice(0,landscape+1).includes(raw?.scenery)?raw.scenery:'sun';
  return {houseLevel,furniture,yard:normalizeYard(raw?.yard),decor:normalizeDecor(raw?.decor,furniture,houseLevel),landscape,scenery};
}

export function getRoomHouse(state){
  return normalizeRoomHouse({
    houseLevel:state.delivery.houseLevel,
    furniture:state.delivery.furniture,
    yard:state.delivery.yard,
    decor:state.decor,
    landscape:state.landscape,
    scenery:state.scenery,
  });
}

export function diffRoomHouse(previous,next){
  const before=normalizeRoomHouse(previous),after=normalizeRoomHouse(next),patch={};
  for(const key of ['houseLevel','furniture','landscape','scenery']){
    if(JSON.stringify(before[key])!==JSON.stringify(after[key]))patch[key]=after[key];
  }
  const acquired=after.yard.owned.filter(id=>!before.yard.owned.includes(id));
  const equipped=Object.fromEntries(Object.entries(after.yard.equipped).filter(([slot,id])=>before.yard.equipped[slot]!==id));
  if(acquired.length||Object.keys(equipped).length)patch.yard={owned:acquired,equipped};
  const decor={};
  if(before.decor.theme!==after.decor.theme)decor.theme=after.decor.theme;
  const furniture={};
  for(const {id} of DECOR_FURNITURE){
    if(!after.furniture.includes(id))continue;
    const changes={};
    for(const field of ['placed','slot','style','position']){
      const value=after.decor.furniture[id][field];
      if(JSON.stringify(value)!==JSON.stringify(before.decor.furniture[id][field]))changes[field]=value;
    }
    if(Object.keys(changes).length)furniture[id]=changes;
  }
  if(Object.keys(furniture).length)decor.furniture=furniture;
  if(Object.keys(decor).length)patch.decor=decor;
  return Object.keys(patch).length?patch:null;
}

// Gameplay panels close over the original delivery object. In-place updates
// keep those references valid when switching between the solo and room saves.
export function replaceCourierState(target,next){
  const copy=structuredClone(next);
  const delivery=target.delivery;
  for(const key of Object.keys(target)){
    if(key!=='delivery'&&!Object.hasOwn(copy,key))delete target[key];
  }
  for(const key of Object.keys(delivery)){
    if(!Object.hasOwn(copy.delivery,key))delete delivery[key];
  }
  Object.assign(delivery,copy.delivery);
  Object.assign(target,copy,{delivery});
  return target;
}

function moveToRoomDay(state,day,countMissed){
  const delivery=state.delivery;
  if(day===delivery.day)return false;
  if(delivery.activeOrderId)settleDelivery(delivery,state,{success:false});
  // When everyone agrees to sleep, settle the orders for that day normally.
  // A returning player may have missed several additional days while away;
  // those days shouldn't charge them for work they never accepted.
  if(day>delivery.day&&countMissed)endDay(state);
  if(day!==delivery.day){
    const current=loadDelivery({...delivery,day,orders:[],stock:[],activeOrderId:null});
    Object.assign(delivery,current);
  }
  return true;
}

export function applyRoomState(state,roomState,{countMissed=true}={}){
  if(!roomState)return {dayChanged:false,houseChanged:false};
  const day=Number.isSafeInteger(roomState.day)?Math.max(1,Math.min(100000,roomState.day)):state.delivery.day;
  const dayChanged=moveToRoomDay(state,day,countMissed);
  if(Number.isFinite(roomState.minute))state.roomMinute=Math.max(0,Math.min(1439.999,roomState.minute));
  const previous=getRoomHouse(state);
  const house=normalizeRoomHouse({...previous,...roomState});
  const houseChanged=JSON.stringify(previous)!==JSON.stringify(house);
  if(houseChanged){
    state.delivery.houseLevel=house.houseLevel;
    state.delivery.furniture=house.furniture;
    state.delivery.yard=house.yard;
    state.decor=house.decor;
    state.landscape=house.landscape;
    state.scenery=house.scenery;
    if(state.delivery.wealthDay==null)state.delivery.wealthDay=wealthProgress(state.delivery).day;
  }
  return {dayChanged,houseChanged};
}

// The clock and house are owned by the room, while this record contains each
// member's personal purchases and progress. Use the same record for local
// and account storage, and pick the latest valid copy when rejoining.
export function roomPlayerSaveRecord(state,savedAt=Date.now()){
  const {roomMinute,...player}=state;
  return {version:1,savedAt,player:structuredClone(player)};
}

function readRoomRecord(raw){
  if(raw?.version!==1)return null;
  if(raw.player?.version===1&&raw.player.delivery?.version===1){
    return {savedAt:Number.isSafeInteger(raw.savedAt)&&raw.savedAt>=0?raw.savedAt:0,player:raw.player};
  }
  // Accept an early direct courier save in a room slot as a migration.
  return raw.delivery?.version===1?{savedAt:0,player:raw}:null;
}

export function loadRoomPlayer(storage,mode,code,identity,character,roomState,cloudRaw){
  let localRecord;
  const key=roomPlayerKey(mode,code,identity);
  try{if(key)localRecord=readRoomRecord(JSON.parse(storage?.getItem(key)||'null'));}catch{}
  const cloudRecord=readRoomRecord(cloudRaw);
  const latest=!localRecord||cloudRecord&&cloudRecord.savedAt>localRecord.savedAt?cloudRecord:localRecord;
  const player=loadCourier(latest?.player||{version:1,name:character?.name,look:character?.look,created:!!character?.created});
  applyRoomState(player,roomState,{countMissed:!!latest});
  return player;
}

export function saveRoomPlayer(storage,mode,code,identity,state,record){
  const key=roomPlayerKey(mode,code,identity);
  if(!key||!storage)return false;
  try{
    storage.setItem(key,JSON.stringify(record??roomPlayerSaveRecord(state)));
    return true;
  }catch{return false;}
}
