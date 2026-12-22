import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';
import {atlas,bearing,airDistance,advanceRide} from '../src/story/skyRoutes.mjs';
import {loadCourier,startRide} from '../src/story/courierRun.mjs';

const server=await createServer({
  root:fileURLToPath(new URL('../',import.meta.url)),
  configFile:false,server:{middlewareMode:true,watch:null,hmr:false,ws:false},
});
after(()=>server.close());
const {createFlightTeam}=await server.ssrLoadModule('/src/game/courierFlightTeam.js');
const {sanitizeNetworkPose}=await server.ssrLoadModule('/src/game/courierOnline.js');

function pilot(id,parcel=false){
  const hud={clear(){this.view=null;},live(info){this.view=info;},finish(info){this.view=info;}};
  const team=createFlightTeam(hud);
  const ride={from:'home',to:'market',origin:atlas.home,target:atlas.market,
    ...atlas.home,y:3,yaw:bearing(atlas.home,atlas.market),order:parcel?{}:null,
    speed:20,energy:35,arrived:false,dodgeLean:.42,diving:true,momentum:.3};
  function packet(){
    const raw={...ride,space:'air',mounted:true,parcel};
    if(ride.arrived)raw.arrival={...ride,site:ride.to};
    return {id,name:id,pose:sanitizeNetworkPose(team.pose(raw))};
  }
  function fly(now,other,blocked=false){
    ride.left=airDistance(ride,ride.target);
    team.peers(other?[other.packet()]:[]);
    team.update(ride,ride.arrived?'approach':'ride',blocked,now);
  }
  return {hud,team,ride,packet,fly};
}
test('Drafting and one escort shield per delivery, independent of stored currency',()=>{
  const a=pilot('a',true),b=pilot('b');
  b.ride.x=9;
  for(let t=0;t<=1800;t+=100){a.fly(t,b);b.fly(t,a);}
  assert.equal(a.ride.teamDraft,true);
  assert.equal(b.ride.teamDraft,false);
  assert.equal(a.ride.teamShield,true);
  assert.equal(b.ride.teamShield,undefined);
  assert.equal(a.ride.energy,55);
  assert.equal(b.ride.energy,55);
  assert.equal(a.hud.view.place,2);
  a.ride.teamShield=false;
  for(let t=1900;t<=3900;t+=100){a.fly(t,b);b.fly(t,a);}
  assert.equal(a.ride.energy,55);
  assert.equal(a.ride.teamShield,false);
  assert.equal(a.packet().pose.dodgeLean,.42);
  assert.equal(a.packet().pose.diving,true);
  assert.equal(a.packet().pose.momentum,.3);
  a.fly(4000,null);
  assert.equal(a.ride.teamDraft,false);
  assert.equal(a.hud.view,null);
});
test('Finish times survive landing, match after a staggered start, and clear on exit',()=>{
  const a=pilot('a'),b=pilot('b');
  a.fly(0,null);
  for(let t=300;t<6000;t+=100){a.fly(t,b);b.fly(t,a);}
  a.ride.arrived=true;
  a.fly(6000,b);b.fly(6000,a);
  assert.equal(a.hud.view.waiting,true);
  b.ride.arrived=true;
  b.fly(6100,a);
  a.team.peers([b.packet()]);
  a.team.update(null,'town',false,6150);
  assert.equal(a.hud.view.ms,6000);
  assert.equal(b.hud.view.ms,5800);
  assert.equal(a.hud.view.place,2);
  assert.equal(b.hud.view.place,1);
  const pad=sanitizeNetworkPose(a.team.pose({...atlas.market,space:'ground:market',yaw:0}));
  assert.equal(pad.leg.done,true);
  const late=pilot('new');
  late.fly(6200,a);
  assert.equal(late.hud.view,null);
  a.team.reset();
  assert.equal(a.packet().pose.leg,undefined);
  assert.equal(a.hud.view,null);
});
test('Different routes, stale peers, pauses and retargets cannot farm support',()=>{
  const a=pilot('a'),b=pilot('b');
  b.ride.to='plaza';
  for(let t=0;t<=1800;t+=100){a.fly(t,b);b.fly(t,a);}
  assert.equal(a.hud.view,null);
  b.ride.to='market';
  for(let t=2000;t<=4000;t+=100){a.fly(t,b,true);b.fly(t,a,true);}
  for(let t=4100;t<=6500;t+=100)a.fly(t,b);
  assert.equal(a.ride.energy,35);
  assert.equal(a.hud.view,null);
  const shortcut=pilot('c');
  shortcut.ride.origin={x:60,y:3,z:4};
  shortcut.fly(6000,a);
  assert.equal(shortcut.packet().pose.leg,undefined);
});
test('Malformed relay leg cannot impersonate a finish or send resources',()=>{
  const a=pilot('a');
  a.fly(0,null);
  const raw=a.packet().pose;
  for(const fields of [{from:'__proto__'},{to:'home'},{run:-1},{done:true},{ms:Infinity}]){
    assert.equal(sanitizeNetworkPose({...raw,leg:{...raw.leg,...fields}}).leg,undefined);
  }
  const clean=sanitizeNetworkPose({...raw,leg:{...raw.leg,teamShield:true,coins:1000}});
  assert.deepEqual(clean.leg,raw.leg);
});

test('Air physics uses the draft and consumes the formation shield on just one storm',()=>{
  const state=loadCourier(),a=pilot('a',true),b=pilot('b',true);
  const flight=startRide(state,state.delivery.orders[0].id);
  flight.rings=[];flight.obstacles=[];flight.encounters=[];
  Object.assign(a.ride,flight);
  Object.assign(b.ride,structuredClone(flight));
  const g=a.ride,lead=b.ride;
  lead.progress+=9;
  lead.x+=9*Math.sin(lead.yaw);
  lead.z+=9*Math.cos(lead.yaw);
  for(let t=0;t<=1800;t+=50){
    advanceRide(g,{forward:true},.05);
    advanceRide(lead,{forward:true},.05);
    a.fly(t,b);b.fly(t,a);
  }
  assert.ok(g.speed>lead.speed*1.1);
  assert.equal(g.teamShield,true);
  const hp=g.hp;
  const storm={kind:'storm',x:g.x,y:g.y,z:g.z,radius:10,core:3.2,phase:0,charge:1,flash:0};
  g.obstacles.push({...storm});
  advanceRide(g,{},.016);
  assert.equal(g.teamShield,false);
  assert.equal(g.hp,hp);
  g.obstacles.push({...storm});
  advanceRide(g,{},.016);
  assert.equal(g.hp,hp-1);
});
