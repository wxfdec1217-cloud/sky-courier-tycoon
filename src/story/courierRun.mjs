// Metres along a route and seconds. The Three.js view never awards coins.
import {DELIVERY_ITEMS,freshDelivery,loadDelivery,beginDelivery,settleDelivery,finishDeliveryDay} from './delivery.mjs';
import {takeOff,openIsland} from './skyRoutes.mjs';
import {normalizeDecor} from './courierDecor.mjs';
import {fairRecord,addFairFlight} from './courierFestival.mjs';

export const COURIER_SAVE='mist-town-courier-3d-v1';
export function normalizeCourierName(value){
  if(typeof value!=='string')return '';
  return Array.from(value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,'').trim()).slice(0,16).join('');
}
export const defaultLook={skin:'#ffdab6',hair:'#663948',coat:'#227e79',eye:'#457871',style:1,face:0,eyes:0,hat:0};
const outfits=Object.fromEntries(DELIVERY_ITEMS.filter(i=>i.type==='outfit').map(i=>[i.id,i]));
export const gear={courier:'初行礼服',...Object.fromEntries(Object.values(outfits).map(i=>[i.id,i.name]))};
export function loadCourier(raw){
  const valid=raw?.version===1;
  const delivery=valid?loadDelivery(raw.delivery):freshDelivery();
  const look={...defaultLook};
  for(const [k,v] of Object.entries(raw?.look||{})){
    if(!Object.hasOwn(look,k))continue;
    if(typeof look[k]==='string'?/^#[\da-f]{6}$/i.test(v):Number.isInteger(v)&&v>=0&&v<=(k==='hat'?6:2))look[k]=v;
  }
  const landscape=valid&&[1,2].includes(raw.landscape)?raw.landscape:0;
  const scenery=['sun','bloom','snow'].slice(0,landscape+1).includes(raw?.scenery)?raw.scenery:'sun';
  const place=valid&&openIsland({delivery},raw.place)?raw.place:'home';
  return {version:1,delivery,look,decor:normalizeDecor(valid?raw.decor:null,delivery.furniture,delivery.houseLevel),name:valid?normalizeCourierName(raw.name):'',created:valid&&raw.created===true,landscape,scenery,place,
    festival:fairRecord(valid?raw.festival:null,delivery.day),
    journeys:valid&&Number.isSafeInteger(raw.journeys)?raw.journeys:0,
    coins:valid&&Number.isSafeInteger(raw.coins)&&raw.coins>=0?raw.coins:8};
}
export function outfitFor({look,delivery}){
  const id=delivery.outfit;
  if(!delivery.outfits.includes(id)||!Object.hasOwn(outfits,id))return {...look};
  return {...look,costume:id,coat:outfits[id].coat};
}
export function endDay(state){return finishDeliveryDay(state.delivery);}

export const START_Z=5.9;
export {advanceRide} from './skyRoutes.mjs';

export function startRide(state,orderId,from='home',options){
  const order=state.delivery.orders.find(o=>o.id===orderId);
  if(!order||!openIsland(state,from)||!openIsland(state,order.destination)||from===order.destination)return null;
  const dispatch=beginDelivery(state.delivery,orderId);
  if(!dispatch)return null;
  return takeOff(state,from,order.destination,dispatch,options);
}
export function upgradeGarden(state){
  if(state.landscape>=2||state.delivery.delivered<[1,3][state.landscape])return false;
  state.landscape++;
  state.scenery=state.landscape===2?'snow':'bloom';
  return true;
}
export function setScenery(state,id){
  const level=['sun','bloom','snow'].indexOf(id);
  if(level<0||state.landscape<level)return false;
  state.scenery=id;
  return true;
}
export function handOver(g,distance){
  if(!g.arrived||g.finished||g.paused||g.remaining<=0||!Number.isFinite(distance)||distance<0||distance>2.5)return false;
  g.finished='delivered';
  return true;
}
export function payCourier(state,ride){
  if(!ride?.order)return null;
  const active=state.delivery.orders.find(o=>o.id===state.delivery.activeOrderId);
  if(!ride.finished||!active||active.id!==ride.order.id||active.attempts!==ride.order.attempts)return null;
  const receipt=settleDelivery(state.delivery,state,{success:ride.finished==='delivered',stamps:ride.stamps});
  if(receipt?.success)addFairFlight(state,ride);
  if(receipt?.success&&ride.bonus){
    receipt.bonus=ride.bonus;
    receipt.reward+=ride.bonus;
    state.coins+=ride.bonus;
  }
  return receipt;
}
