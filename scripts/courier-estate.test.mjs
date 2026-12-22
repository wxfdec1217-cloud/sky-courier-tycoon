import test from 'node:test';
import assert from 'node:assert/strict';
import {buyDeliveryItem,choosePet,petName,setExterior,selectDeliveryOutfit,wealthProgress} from '../src/story/delivery.mjs';
import {loadCourier,outfitFor,startRide,endDay} from '../src/story/courierRun.mjs';
import {getRoomHouse,diffRoomHouse,applyRoomState} from '../src/story/courierRoomSave.mjs';
import {normalizeRoomWorld,mergeRoomHouse} from '../src/story/courierRoomState.mjs';

const buy=(s,id)=>buyDeliveryItem(s.delivery,s,id);
test('homes and plants are paid once, old furniture and all three beds survive a reload',()=>{
  const player=loadCourier(),d=player.delivery;
  d.houseLevel=2;
  d.furniture=['rug'];
  player.coins=168;
  assert.equal(setExterior(d,'house','house_star'),false);
  assert.ok(buy(player,'house_star'));
  assert.equal(player.coins,0);
  assert.ok(setExterior(d,'house','house_star'));
  assert.equal(buy(player,'plant_cherry'),false);
  player.coins=300;
  assert.equal(buy(player,'house_star'),false);
  assert.equal(player.coins,300);
  assert.ok(buy(player,'plant_cherry'));
  assert.ok(buy(player,'plant_tulip'));
  assert.equal(setExterior(d,'house','plant_tulip'),false);
  for(const bed of ['plant','plantRight','plantFront'])assert.ok(setExterior(d,bed,'plant_cherry'));
  assert.ok(setExterior(d,'plantRight','plant_tulip'));
  assert.ok(setExterior(d,'plantFront',''));
  endDay(player);
  const restored=loadCourier(player).delivery;
  assert.deepEqual(restored.yard.equipped,d.yard.equipped);
  assert.deepEqual(new Set(restored.yard.owned),new Set(d.yard.owned));
  assert.equal(restored.houseLevel,2);
  assert.deepEqual(restored.furniture,['rug']);
  assert.ok(setExterior(restored,'house',''));
  assert.ok(setExterior(restored,'house','house_star'));
});
test('purchased, named companions stay home even with legacy delivery options',()=>{
  const player=loadCourier(),d=player.delivery;
  player.coins=17;
  assert.equal(choosePet(d,'pet_cat'),false);
  assert.equal(buy(player,'pet_cat'),false);
  assert.equal(player.coins,17);
  assert.equal(startRide(loadCourier(player),'1-1','home',{bringPet:true}).pet,undefined);
  player.coins+=1;
  assert.ok(buy(player,'pet_cat'));
  assert.ok(choosePet(d,'pet_cat','  奶酪  '));
  assert.equal(player.coins,0);
  endDay(player);
  const save=loadCourier(player);
  assert.equal(petName(save.delivery),'奶酪');
  assert.equal(startRide(loadCourier(save),'2-1').pet,undefined);
  assert.equal(choosePet(d,'pet_bunny','小白'),false);
  save.coins=36;
  for(const id of ['pet_cat','pet_dog','pet_bunny']){
    if(id!=='pet_cat')assert.ok(buy(save,id));
    assert.ok(choosePet(save.delivery,id));
    const restored=loadCourier(save);
    assert.equal(startRide(restored,'2-1','home',{bringPet:true}).pet,undefined);
    assert.equal(restored.delivery.pet,id);
  }
});
test('the yard merges by slot, each roommate keeps their own companions and special outfits',()=>{
  const a=loadCourier(),b=loadCourier(),base=getRoomHouse(a);
  a.coins=b.coins=480;
  assert.ok(buy(a,'house_rose')&&setExterior(a.delivery,'house','house_rose'));
  assert.ok(buy(b,'plant_lemon')&&setExterior(b.delivery,'plantFront','plant_lemon'));
  assert.ok(buy(b,'pet_dog')&&choosePet(b.delivery,'pet_dog','小麦'));
  for(const id of ['outfit_bunny','outfit_moon','outfit_bloom','outfit_sail']){
    assert.equal(selectDeliveryOutfit(b.delivery,id),false);
    assert.ok(buy(b,id)&&selectDeliveryOutfit(b.delivery,id));
    assert.equal(outfitFor(loadCourier(b)).costume,id);
  }
  const world=mergeRoomHouse(mergeRoomHouse(normalizeRoomWorld(base),diffRoomHouse(base,getRoomHouse(a))),diffRoomHouse(base,getRoomHouse(b)));
  for(const member of [a,b]){
    applyRoomState(member,world);
    assert.equal(member.delivery.yard.equipped.plantFront,'plant_lemon');
    assert.equal(member.delivery.yard.equipped.house,'house_rose');
  }
  assert.equal(petName(b.delivery),'小麦');
  assert.equal(petName(a.delivery),'');
  assert.equal(outfitFor(a).costume,undefined);
  assert.equal(wealthProgress(a.delivery).completed,2);
});
