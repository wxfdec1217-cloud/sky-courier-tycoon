import test from 'node:test';
import assert from 'node:assert/strict';
import {fairOn,upcomingFairs,pickFlower,claimFair,todayRecord,addFairFlight} from '../src/story/courierFestival.mjs';
import {loadCourier,startRide,advanceRide,handOver,payCourier,endDay} from '../src/story/courierRun.mjs';
import {takeOff} from '../src/story/skyRoutes.mjs';
import {roomPlayerSaveRecord,applyRoomState,loadRoomPlayer} from '../src/story/courierRoomSave.mjs';

test('festivals begin on the first day and rotate once every three game days',()=>{
  assert.deepEqual(Array.from({length:10},(_,i)=>fairOn(i+1)?.kind),['flower',undefined,undefined,'star',undefined,undefined,'sail',undefined,undefined,'flower']);
  for(const day of [1,2,3,4,9,415]){
    const events=upcomingFairs(day);
    assert.equal(new Set(events.map(e=>e.kind)).size,3);
    assert.ok(events.every((e,i)=>e.day===events[0].day+3*i&&e.day>=day));
    assert.ok(events[0].day-day<3);
  }
});
test('collect distinct flowers in the plaza, resume after saving and earn each prize once',()=>{
  let s=loadCourier();
  assert.equal(pickFlower(s,0),false);
  s.place='plaza';
  assert.ok(pickFlower(s,0));
  assert.equal(pickFlower(s,0),false);
  assert.equal(pickFlower(s,3),false);
  assert.equal(claimFair(s),false);
  s=loadCourier(s);
  assert.ok(pickFlower(s,1)&&pickFlower(s,2));
  s.place='home';
  assert.equal(claimFair(s),false);
  s.place='plaza';
  const balance=s.coins;
  assert.ok(claimFair(s));
  assert.equal(s.coins,balance+8);
  s=loadCourier(s);
  assert.equal(claimFair(s),false);
  assert.deepEqual(s.festival.stamps,['flower']);
  for(let day=2;day<=10;day++)assert.ok(endDay(s));
  assert.equal(todayRecord(s).progress,0);
  assert.deepEqual(s.festival.stamps,['flower']);
  for(const i of [0,1,2])assert.ok(pickFlower(s,i));
  assert.ok(claimFair(s));
  assert.equal(s.coins,balance+16);
  assert.deepEqual(s.festival.stamps,['flower']);
});
test('star lanterns accept completed flights, never interrupted flights or duplicate reports',()=>{
  const s=loadCourier();
  s.delivery.day=4;
  const a=takeOff(s,'home','plaza');
  a.stamps=2;
  addFairFlight(s,a);
  assert.equal(todayRecord(s).progress,0);
  a.arrived=true;
  addFairFlight(s,a);addFairFlight(s,a);
  assert.equal(s.festival.progress,2);
  addFairFlight(s,{order:{},finished:'late',arrived:true,stamps:4});
  assert.equal(s.festival.progress,2);
  addFairFlight(s,{arrived:true,stamps:1});
  s.place='plaza';
  assert.ok(claimFair(s));
  assert.equal(s.coins,18);
  assert.deepEqual(s.festival.stamps,['star']);
});
test('a signed order with five seconds remaining qualifies, sightseeing does not',()=>{
  const s=loadCourier();
  for(let i=1;i<7;i++)endDay(s);
  addFairFlight(s,{arrived:true,remaining:22});
  assert.equal(s.festival.progress,0);
  const trip=startRide(s,s.delivery.orders[0].id,'home',{random:()=>.05});
  advanceRide(trip,{boost:true},14);
  assert.ok(trip.arrived);
  trip.remaining=5;
  assert.ok(handOver(trip,1));
  assert.ok(payCourier(s,trip).success);
  s.place='plaza';assert.ok(claimFair(s));
  assert.deepEqual(s.festival.stamps,['sail']);
});
test('room calendar follows shared day while stamps and payouts belong to each player',()=>{
  const s=loadCourier();s.place='plaza';
  [0,1,2].forEach(i=>pickFlower(s,i));claimFair(s);
  const saved=roomPlayerSaveRecord(s);
  const player=loadRoomPlayer(null,'local','123456','a',{}, {day:1},saved);
  assert.equal(claimFair(player),false);
  const partner=loadRoomPlayer(null,'local','123456','b',{}, {day:1});
  assert.equal(todayRecord(partner).progress,0);
  applyRoomState(player,{day:4});
  assert.equal(todayRecord(player).progress,0);
  assert.deepEqual(player.festival.stamps,['flower']);
  assert.deepEqual(partner.festival.stamps,[]);
});
