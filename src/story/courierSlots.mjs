import {COURIER_SAVE,loadCourier} from './courierRun.mjs';

// Keep the original key as slot 1. Listing saves never migrates or rewrites them.
const prefix=COURIER_SAVE+':solo:';
export function slotKey(id){
  if(!Number.isSafeInteger(id)||id<1)throw new RangeError('Invalid courier slot');
  return id===1?COURIER_SAVE:prefix+id;
}

export function readSlot(storage,id){
  const raw=storage?.getItem(slotKey(id));
  if(raw==null)return {id,empty:true};
  try{
    const data=JSON.parse(raw);
    if(data?.version===1&&typeof data.created==='boolean'&&
      (data.delivery==null||data.delivery.version===1)&&!Object.hasOwn(data,'roomMinute')){
      return {id,savedAt:Number.isSafeInteger(data.savedAt)?data.savedAt:0,player:loadCourier(data)};
    }
  }catch{}
  return {id,unreadable:true};
}

export function listSlots(storage){
  const ids=new Set([1,2,3]);
  for(let i=0;i<(storage?.length||0);i++){
    const key=storage.key(i);
    if(!key?.startsWith(prefix))continue;
    const id=Number(key.slice(prefix.length));
    if(Number.isSafeInteger(id)&&id>1&&slotKey(id)===key)ids.add(id);
  }
  const entries=[...ids].sort((a,b)=>a-b).map(id=>readSlot(storage,id));
  if(!entries.some(slot=>slot.empty)){
    let next=4;
    while(ids.has(next))next++;
    entries.push({id:next,empty:true});
  }
  return entries;
}

export function writeSlot(storage,id,player,{create=false}={}){
  if(!storage||!player?.created||Object.hasOwn(player,'roomMinute'))return false;
  const key=slotKey(id);
  if(create&&storage.getItem(key)!=null)return false;
  storage.setItem(key,JSON.stringify({...player,savedAt:Date.now()}));
  return true;
}
