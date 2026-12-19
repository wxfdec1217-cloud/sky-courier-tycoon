import assert from 'node:assert/strict';
import test from 'node:test';
import {COURIER_SAVE,loadCourier} from '../src/story/courierRun.mjs';
import {beginDelivery,buyDeliveryItem,settleDelivery} from '../src/story/delivery.mjs';
import {setFurnitureOption} from '../src/story/courierDecor.mjs';
import {
  applyRoomState,diffRoomHouse,getRoomHouse,loadRoomPlayer,localRoomIdentity,
  normalizeRoomHouse,replaceCourierState,roomPlayerKey,roomPlayerSaveRecord,saveRoomPlayer,
} from '../src/story/courierRoomSave.mjs';

function fakeStorage(entries=[]){
  const values=new Map(entries);
  return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),values};
}

const room=(day=1,extra={})=>({day,minute:465,...normalizeRoomHouse({}),...extra});
const soloCharacter=()=>loadCourier({version:1,name:'云笺',created:true,coins:900,delivery:{version:1,day:7},look:{hair:'#eaac11'}});

test('room progress starts separately and every room/player identity has an independent save',()=>{
  const solo=soloCharacter(),storage=fakeStorage([[COURIER_SAVE,JSON.stringify(solo)]]);
  const a=loadRoomPlayer(storage,'network','123456','account-a',solo,room(3));
  assert.equal(a.name,solo.name);
  assert.deepEqual(a.look,solo.look);
  assert.equal(a.coins,8);
  assert.equal(a.delivery.day,3);
  assert.equal(a.delivery.failed,0);
  assert.equal(a.delivery.orders[0].id,'3-1');
  a.coins=72;
  assert.equal(saveRoomPlayer(storage,'network','123456','account-a',a),true);
  assert.equal(loadRoomPlayer(storage,'network','123456','account-a',solo,room(3)).coins,72);
  for(const [mode,code,identity] of [['network','234567','account-a'],['network','123456','account-b'],['local','123456','account-a']]){
    const other=loadRoomPlayer(storage,mode,code,identity,solo,room(3));
    assert.equal(other.coins,8);
  }
  assert.equal(storage.getItem(COURIER_SAVE),JSON.stringify(solo));
  assert.notEqual(roomPlayerKey('network','123456','account-a'),COURIER_SAVE);
  assert.equal(roomPlayerKey('network','bad','account-a'),null);
});

test('local room identity survives reload and a copied opener session still gets a separate window identity',()=>{
  const first=fakeStorage(),firstWindow={name:''};
  const id=localRoomIdentity(first,firstWindow);
  assert.equal(localRoomIdentity(first,{name:firstWindow.name}),id);
  const second=fakeStorage(first.values.entries()),secondWindow={name:''};
  const secondId=localRoomIdentity(second,secondWindow);
  assert.notEqual(secondId,id);
  assert.equal(localRoomIdentity(first,firstWindow),id);
  assert.equal(localRoomIdentity(second,secondWindow),secondId);
});

test('room record chooses the latest valid account or local save and keeps the common clock out of player records',()=>{
  const storage=fakeStorage(),player=loadCourier();
  player.coins=44;
  player.roomMinute=1200;
  const local=roomPlayerSaveRecord(player,100);
  assert.equal('roomMinute' in local.player,false);
  assert.equal(saveRoomPlayer(storage,'network','123456','account',player,local),true);
  player.coins=88;
  const newer=roomPlayerSaveRecord(player,200);
  assert.equal(loadRoomPlayer(storage,'network','123456','account',player,room(),newer).coins,88);
  assert.equal(loadRoomPlayer(storage,'network','123456','account',player,room(),{...newer,savedAt:50}).coins,44);
  storage.setItem(roomPlayerKey('network','123456','account'),'broken json');
  assert.equal(loadRoomPlayer(storage,'network','123456','account',player,room(),newer).coins,88);
  const unavailable={getItem(){throw Error('no storage');},setItem(){throw Error('quota');}};
  assert.equal(saveRoomPlayer(unavailable,'local','123456','a',player),false);
  assert.equal(loadRoomPlayer(unavailable,'local','123456','a',player,room()).coins,8);
});

test('switching between solo and room data preserves objects used by gameplay panels and clears room clock',()=>{
  const solo=soloCharacter(),before=structuredClone(solo),delivery=solo.delivery;
  const joined=loadRoomPlayer(fakeStorage(),'local','123456','a',solo,room(8));
  replaceCourierState(solo,joined);
  assert.equal(solo.delivery,delivery);
  assert.equal(solo.roomMinute,465);
  solo.coins=50;
  solo.delivery.routes.push('moon');
  assert.equal(joined.coins,8);
  assert.deepEqual(joined.delivery.routes,['meadow']);
  replaceCourierState(solo,before);
  assert.equal(solo.delivery,delivery);
  assert.deepEqual(solo,before);
  assert.equal('roomMinute' in solo,false);
});

test('the canonical room day advances orders once and retains funds, inventory and the players own delivery count',()=>{
  const player=loadCourier(),d=player.delivery;
  assert.ok(beginDelivery(d,'1-1'));
  assert.ok(settleDelivery(d,player,{success:true}));
  const coins=player.coins;
  assert.ok(buyDeliveryItem(d,player,'cargo_cake'));
  const paid=player.coins;
  const result=applyRoomState(player,room(2,{minute:480}));
  assert.deepEqual(result,{dayChanged:true,houseChanged:false});
  assert.equal(d.day,2);
  assert.equal(d.delivered,1);
  assert.equal(d.failed,2);
  assert.equal(d.cargoStock.cargo_cake,1);
  assert.equal(player.coins,paid);
  assert.equal(paid,coins-3);
  assert.equal(player.roomMinute,480);
  assert.equal(d.orders[0].id,'2-1');
  assert.deepEqual(applyRoomState(player,room(2,{minute:481})),{dayChanged:false,houseChanged:false});
  assert.equal(d.failed,2);
  assert.equal(player.roomMinute,481);
  assert.equal(applyRoomState(player,room(12)).dayChanged,true);
  assert.equal(d.orders[0].id,'12-1');
  assert.equal(d.failed,5);
  assert.equal(d.delivered,1);
});

test('shared home snapshot mirrors canonical furniture and themes without touching individual earnings',()=>{
  const a=loadCourier(),b=loadCourier();
  a.coins=72;
  b.coins=23;
  assert.ok(buyDeliveryItem(a.delivery,a,'rug'));
  assert.ok(buyDeliveryItem(a.delivery,a,'house_upgrade'));
  assert.ok(setFurnitureOption(a,'rug','position',{x:0,z:1.75,yaw:Math.PI/2}));
  a.decor.theme='sky';
  const house=getRoomHouse(a);
  const prior=getRoomHouse(b);
  assert.deepEqual(applyRoomState(b,room(1,house)),{dayChanged:false,houseChanged:true});
  assert.equal(b.coins,23);
  assert.deepEqual(getRoomHouse(b),house);
  assert.equal(b.delivery.houseLevel,1);
  assert.deepEqual(b.delivery.furniture,['rug']);
  assert.equal(b.decor.theme,'sky');
  assert.equal(b.decor.furniture.rug.position.z,1.75);
  const changes=diffRoomHouse(prior,house);
  assert.deepEqual(changes,{
    houseLevel:1,furniture:['rug'],decor:{theme:'sky',furniture:{rug:{position:{x:0,z:1.75,yaw:Math.PI/2}}}},
  });
  assert.ok(setFurnitureOption(b,'rug','placed',false));
  assert.deepEqual(diffRoomHouse(house,getRoomHouse(b)),{decor:{furniture:{rug:{placed:false}}}});
  assert.equal(diffRoomHouse(house,structuredClone(house)),null);
});

test('room house normalization bounds remote furnishing, ownership, and seasonal values',()=>{
  assert.deepEqual(normalizeRoomHouse({houseLevel:30,furniture:['bad','rug','lamp','rug'],landscape:1,scenery:'snow'}),{
    ...normalizeRoomHouse({houseLevel:3,furniture:['lamp','rug'],landscape:1,scenery:'sun'}),
  });
  assert.deepEqual(normalizeRoomHouse({furniture:'rug'}).furniture,[]);
});
