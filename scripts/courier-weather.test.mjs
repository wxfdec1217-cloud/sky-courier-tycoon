import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCourier,startRide,payCourier,handOver} from '../src/story/courierRun.mjs';
import {advanceRide,takeOff,tapTurn,dodge,hazardPosition,dock,undock,encounterLabels} from '../src/story/skyRoutes.mjs';

function launch(forecast='cloud'){
  const state=loadCourier();
  return [state,startRide(state,state.delivery.orders[0].id,'home',forecast)];
}
const cruise={forward:true,aim:true};
test('the three forecasts have different paths, weather and timers; clear F navigation arrives',()=>{
  const [,clear]=launch('breeze'),[,normal]=launch(),[,danger]=launch('tempest');
  assert.equal(clear.timeLimit,normal.timeLimit+5);
  assert.ok(clear.obstacles.every(o=>o.kind==='cloud'));
  assert.ok(clear.detour&&danger.detour===0);
  assert.ok(danger.rings.some(r=>r.kind==='bonus'));
  assert.ok(danger.obstacles.some(o=>o.kind==='storm'));
  advanceRide(clear,cruise,19);
  assert.ok(clear.arrived&&clear.stamps>1&&clear.hp===3);
});
test('a double tap is an independent lateral dodge and restores the original bearing',()=>{
  for(const side of [-1,1]){
    const [,g]=launch();
    const {x,z,yaw}=g;
    assert.equal(tapTurn(g,side,100),false);
    advanceRide(g,{left:side>0,right:side<0},.1);
    assert.equal(tapTurn(g,side,240),true);
    advanceRide(g,{aim:true},.5);
    assert.ok(Math.abs(g.yaw-yaw)<1e-7);
    const lateral=(g.x-x)*Math.cos(yaw)-(g.z-z)*Math.sin(yaw);
    assert.ok(Math.abs(lateral-6.9*side)<.001);
    assert.equal(dodge(g,side),false);
    advanceRide(g,{},.4);
    assert.equal(tapTurn(g,side,900),false);
    assert.equal(tapTurn(g,side,1300),false);
  }
});
test('warning, dodge with F held, reward once, no forced landing hazard, no duplicate payout',()=>{
  const [state,g]=launch('tempest');
  for(let t=0;t<1100&&!g.arrived;t++){
    advanceRide(g,cruise,.02);
    if(g.warning?.risk&&g.dodgeCooldown===0&&g.warning.forward>12)dodge(g,g.warning.side);
  }
  assert.ok(g.arrived);
  assert.ok(g.stormPasses>=1);
  assert.equal(g.hp,3);
  assert.equal(g.bonus,g.stormPasses*5);
  assert.ok(handOver(g,1));
  const coins=state.coins,receipt=payCourier(state,g);
  assert.equal(receipt.bonus,g.bonus);
  assert.equal(receipt.reward,g.order.reward+g.stamps+g.bonus);
  assert.equal(state.coins,coins+receipt.reward);
  assert.equal(payCourier(state,g),null);
});
test('cloud mist is harmless, cancellation forfeits bonuses, braking hovers and diving carries momentum',()=>{
  const [state,g]=launch();
  const cloud=g.obstacles.find(o=>o.kind==='cloud');
  Object.assign(g,hazardPosition(g,cloud));
  advanceRide(g,{},.3);
  assert.ok(g.cloudMist>.5&&g.hp===3);
  advanceRide(g,{forward:true,down:true},1.45);
  assert.ok(g.diving&&g.momentum>.7);
  advanceRide(g,{forward:true},.3);
  assert.ok(!g.diving&&g.speed>14);
  advanceRide(g,{forward:true,boost:true,brake:true},1);
  assert.ok(g.speed>=0&&g.speed<.001);
  g.bonus=14;g.finished='quit';
  const coins=state.coins;
  assert.equal(payCourier(state,g).reward,0);
  assert.equal(state.coins,coins);
});
test('merchant and treasure stops suspend the delivery clock, require consent and cannot be collected twice',()=>{
  for(const kind of ['merchant','islet']){
    const [state,g]=launch();
    const item={kind,x:g.x,y:g.y,z:g.z,radius:5};
    g.encounters=[item];
    assert.equal(dock(g),false);
    advanceRide(g,{},.05);assert.ok(dock(g));
    const before=g.remaining;
    advanceRide(g,cruise,15);assert.equal(g.remaining,before);
    state.coins=1;g.hp=2;
    if(kind==='merchant'){
      assert.equal(undock(g,state,true),false);
      assert.equal(g.energy<100,true);
      state.coins=5;
    }
    assert.ok(undock(g,state,true));
    assert.equal(undock(g,state,true),false);
    assert.equal(state.coins,kind==='merchant'?3:1);
    assert.equal(g.bonus,kind==='merchant'?0:6);
    assert.equal(g.hp,kind==='merchant'?3:2);
    advanceRide(g,{},.3);
    assert.equal(dock(g),false);
  }
});
test('all encounters appear, room partners get the same sky and flight rerouting uses current position',()=>{
  const state=loadCourier();
  const seen=new Set();
  for(let i=0;i<180;i++){
    state.journeys=i;
    const trip=takeOff(state,'home','market');
    for(const event of trip.encounters)seen.add(event.kind);
  }
  assert.deepEqual(seen,new Set(Object.keys(encounterLabels)));
  state.roomMinute=520;
  const a=takeOff(state,'home','market');
  state.journeys++;
  const b=takeOff(state,'home','market');
  assert.deepEqual(a.encounters,b.encounters);
  assert.deepEqual(a.obstacles,b.obstacles);
  advanceRide(a,cruise,2);
  const c=takeOff(state,'market','plaza',null,'cloud',a);
  assert.deepEqual([c.x,c.y,c.z,c.yaw],[a.x,a.y,a.z,a.yaw]);
  advanceRide(c,cruise,20);
  assert.ok(c.arrived);
});
