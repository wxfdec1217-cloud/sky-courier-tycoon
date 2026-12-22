import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCourier,startRide,payCourier,handOver} from '../src/story/courierRun.mjs';
import {
  advanceRide,takeOff,tapTurn,dodge,encounterLabels,mapIds,
  HEIGHT_LIMIT,LANE_HALF_WIDTH,
} from '../src/story/skyRoutes.mjs';

function launch(roll=.75){
  const state=loadCourier();
  return [state,startRide(state,state.delivery.orders[0].id,'home',{random:()=>roll})];
}
const storms=g=>g.obstacles.filter(o=>o.kind==='storm');

test('weather and events are rolled at launch without changing the delivery deadline',()=>{
  const [,clear]=launch(.04),[,storm]=launch(.77);
  assert.equal(clear.timeLimit,storm.timeLimit);
  assert.equal(storms(clear).length,0);
  assert.equal(storms(storm).length,1);
  assert.ok(storm.rings.some(r=>r.kind==='bonus'));
  assert.notDeepEqual(clear.encounters,storm.encounters);
  assert.ok(!('forecast' in storm));
});
test('double tap reaches the safe side without turning or crossing the lane boundary',()=>{
  for(const side of [-1,1]){
    const [,g]=launch();
    const {x,z,yaw}=g;
    advanceRide(g,{right:side>0,left:side<0},.8);
    assert.equal(g.offset,-side*LANE_HALF_WIDTH);
    assert.equal(tapTurn(g,side,100),false);
    advanceRide(g,{left:side>0,right:side<0},.1);
    assert.equal(tapTurn(g,side,240),true);
    advanceRide(g,{},.5);
    assert.equal(g.yaw,yaw);
    const lateral=(g.x-x)*Math.cos(yaw)-(g.z-z)*Math.sin(yaw);
    assert.ok(Math.abs(lateral-5.1*side)<.001);
    assert.equal(dodge(g,side),false);
    advanceRide(g,{},.4);
    assert.equal(tapTurn(g,side,900),false);
    assert.equal(tapTurn(g,side,1300),false);
  }
});
test('holding maximum or minimum altitude cannot bypass a storm',()=>{
  for(const controls of [{jump:true},{down:true},{}]){
    const [,g]=launch();
    advanceRide(g,controls,18);
    assert.ok(g.arrived);
    assert.equal(g.hp,2);
    assert.equal(g.stormPasses,0);
    assert.equal(g.offset,0);
    assert.equal(g.heightOffset,0);
  }
});
test('a warning gives a viable dodge and a single storm bonus, paid only on successful delivery',()=>{
  const [state,g]=launch();
  let warned=false;
  for(let t=0;t<1100&&!g.arrived;t++){
    advanceRide(g,{forward:true},.02);
    if(g.warning?.risk&&!warned){
      assert.ok(g.warning.forward>28);
      warned=dodge(g,g.warning.side);
    }
  }
  assert.ok(warned&&g.arrived);
  assert.equal(g.stormPasses,1);
  assert.equal(g.hp,3);
  assert.equal(g.bonus,5);
  assert.ok(handOver(g,1));
  const coins=state.coins,receipt=payCourier(state,g);
  assert.equal(receipt.bonus,g.bonus);
  assert.equal(receipt.reward,g.order.reward+g.stamps+g.bonus);
  assert.equal(state.coins,coins+receipt.reward);
  assert.equal(payCourier(state,g),null);
});
test('mist is harmless, braking still moves forward and quitting forfeits flight bonuses',()=>{
  const [state,g]=launch();
  g.obstacles=[{kind:'cloud',x:g.x,y:g.y,z:g.z,phase:0,radius:8}];
  advanceRide(g,{},.2);
  assert.ok(g.cloudMist>.5&&g.hp===3);
  advanceRide(g,{forward:true},1.45);
  const {progress,speed}=g;
  advanceRide(g,{forward:true,boost:true,brake:true},1);
  assert.ok(g.speed>0&&g.speed<speed&&g.progress>progress);
  g.bonus=14;g.finished='quit';
  const coins=state.coins;
  assert.equal(payCourier(state,g).reward,0);
  assert.equal(state.coins,coins);
});
test('all seven encounters trigger on contact, with no stop, pause, chest or extra island',()=>{
  const seen=new Set();
  for(let i=0;i<100;i++){
    const [,trip]=launch(i/100);
    for(const event of trip.encounters)seen.add(event.kind);
  }
  assert.deepEqual(seen,new Set(['coins','meteor','whale','parcel','rainbow','birds','vortex']));
  assert.deepEqual(seen,new Set(Object.keys(encounterLabels)));
  for(const kind of seen){
    const [,g]=launch();
    const item={kind,x:g.x,y:g.y,z:g.z,radius:5};
    g.encounters=[item];
    advanceRide(g,{},.05);
    assert.ok(item.taken);
    const {bonus,remaining,progress}=g;
    advanceRide(g,{},.25);
    assert.equal(g.bonus,bonus);
    assert.ok(g.remaining<remaining&&g.progress>progress);
    assert.ok(!g.stop&&!g.nearStop&&!g.paused);
  }
});
test('crewmates and escorts share the same daily sky even with different personal trip counts',()=>{
  const state=loadCourier();
  const opts={roomCode:'ABC123'};
  const a=startRide(state,'1-1','home',opts);
  state.journeys++;
  const b=takeOff(state,'home',a.to,null,opts);
  assert.deepEqual(a.encounters,b.encounters);
  assert.deepEqual(a.obstacles,b.obstacles);
  assert.deepEqual(a.rings,b.rings);
  state.delivery.day++;
  const c=takeOff(state,'home',a.to,null,opts);
  assert.notDeepEqual(a.rings,c.rings);
});
test('every island pair has a passable fast route, bounded altitude and a centered final approach',()=>{
  const state=loadCourier();
  Object.assign(state.delivery,{routes:['meadow','moon','aurora'],pegasus:true,courierLevel:3});
  for(const from of mapIds)for(const to of mapIds){
    if(from===to)continue;
    for(const roll of [.08,.61,.99]){
      const g=takeOff(state,from,to,null,{random:()=>roll});
      const yaw=g.yaw;
      assert.ok([...g.rings,...g.encounters].every(item=>Math.abs(item.s)<=LANE_HALF_WIDTH&&Math.abs(item.h-3)<=HEIGHT_LIMIT));
      for(let i=0;i<900&&!g.arrived;i++){
        const last=g.progress;
        if(g.warning?.risk&&!g.dodgeCooldown)dodge(g,g.warning.side);
        advanceRide(g,{boost:true,forward:true,jump:true},.05);
        assert.equal(g.yaw,yaw);
        assert.ok(g.progress>last&&Math.abs(g.offset)<=LANE_HALF_WIDTH&&Math.abs(g.heightOffset)<=HEIGHT_LIMIT);
      }
      assert.ok(g.arrived&&g.offset===0&&g.heightOffset===0);
      assert.equal(g.stormPasses,storms(g).length,from+' -> '+to+' '+roll);
    }
  }
});
