import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import * as THREE from 'three';

const server=await createServer({root:fileURLToPath(new URL('../',import.meta.url)),
  configFile:false,server:{middlewareMode:true,watch:null,hmr:false,ws:false}});
after(()=>server.close());
const {EMOTES,sanitizeEmote,playCourierEmote,resetCourierEmote}=await server.ssrLoadModule('/src/game/courierEmotes.js');
const {traveller}=await server.ssrLoadModule('/src/game/bellTravellers.js');
const {sanitizeCourierPose,advancePeerEmote}=await server.ssrLoadModule('/src/game/courierPeers.js');
const {sanitizeNetworkPose}=await server.ssrLoadModule('/src/game/courierOnline.js');

function neutral(actor){
  const {body,arms,legs}=actor.userData;
  assert.equal(body.position.x,0);
  assert.equal(body.position.y,.06);
  assert.equal(body.position.z,0);
  const rotations=[body,...arms,...legs.flatMap(({thigh,shin})=>[thigh,shin])];
  for(const joint of rotations)assert.deepEqual(joint.rotation.toArray().slice(0,3),[0,0,0]);
  for(const {side,thigh} of legs)assert.equal(thigh.position.x,.15*side);
}

test('Every emote animates a real articulated courier and keeps its root in place',()=>{
  const actor=traveller();
  actor.position.set(4,0,7);
  actor.rotation.y=1.5;
  const {body,arms,legs}=actor.userData;
  for(const action of EMOTES){
    assert.equal(playCourierEmote(actor,action.id,.95),true);
    assert.deepEqual(actor.position.toArray(),[4,0,7]);
    assert.equal(actor.rotation.y,1.5);
    const all=[body,...arms,...legs.flatMap(({thigh,shin})=>[thigh,shin])];
    assert.ok(all.some(({rotation})=>Math.hypot(rotation.x,rotation.y,rotation.z)>.05),action.id+' should animate the joints');
    resetCourierEmote(actor);
    neutral(actor);
  }
  playCourierEmote(actor,'wave',1);
  const arm=actor.userData.arms[1];
  actor.updateMatrixWorld(true);
  // The hand is raised from its rest position in world height.
  const hand=new THREE.Vector3(.17,-.29,.035);
  assert.ok(arm.localToWorld(hand).y>.94);
});

test('Finite actions end and restore stance, while sitting can be held and cancelled',()=>{
  const actor=traveller(false,{costume:'outfit_red'});
  for(const emote of EMOTES.filter(emote=>emote.duration!==null)){
    playCourierEmote(actor,emote.id,1);
    assert.equal(playCourierEmote(actor,emote.id,emote.duration),false);
    neutral(actor);
  }
  assert.equal(playCourierEmote(actor,'sit',600),true);
  assert.ok(actor.userData.body.position.y<0);
  resetCourierEmote(actor);
  neutral(actor);
});

test('Emote payload is bounded and never applies a standing emote to an air or mounted pose',()=>{
  assert.deepEqual(sanitizeEmote({id:'wave',time:.357}),{id:'wave',time:.35});
  assert.deepEqual(sanitizeEmote({id:'sit',time:1e15}),{id:'sit',time:60});
  for(const raw of [null,'dance',{id:'nope',time:0},{id:'wave',time:Infinity},{id:'bow',time:-1},
    {id:'dance',time:300},{id:['sit'],time:0}])assert.equal(sanitizeEmote(raw),null);
  const grounded={space:'ground:home',x:1,y:0,z:2,yaw:0,speed:0,emote:{id:'dance',time:1.25}};
  for(const sanitize of [sanitizeNetworkPose,sanitizeCourierPose]){
    assert.deepEqual(sanitize(grounded).emote,{id:'dance',time:1.25});
    assert.equal(sanitize({...grounded,mounted:true}).emote,null);
    assert.equal(sanitize({...grounded,speed:3}).emote,null);
    assert.equal(sanitize({...grounded,space:'air'}).emote,null);
    assert.equal(sanitize({...grounded,emote:{id:'bow',time:Infinity}}).emote,null);
  }
});

test('Room poses retain the selected pet and ignore the retired passenger flag',()=>{
  const roomPose={space:'room:home',x:0,y:0,z:0,yaw:0,mounted:false,pet:'pet_cat'};
  for(const sanitize of [sanitizeNetworkPose,sanitizeCourierPose]){
    const idle=sanitize(roomPose);
    assert.equal(idle.pet,'pet_cat');
    assert.equal(Object.hasOwn(idle,'petAboard'),false);
    const riding=sanitize({...roomPose,space:'air',mounted:true,parcel:true,petAboard:true});
    assert.equal(riding.pet,'pet_cat');
    assert.equal(Object.hasOwn(riding,'petAboard'),false);
    assert.equal(sanitize({...roomPose,pet:'unknown'}).pet,'');
  }
});

test('Remote action clock moves forward between updates and resets for a repeated new action',()=>{
  const pose={id:'wave',time:1};
  let clock=advancePeerEmote(null,pose,.016);
  for(let i=0;i<3;i++)clock=advancePeerEmote(clock,pose,.016);
  assert.ok(clock.elapsed>1.04);
  clock=advancePeerEmote(clock,{id:'wave',time:1.07},.016);
  assert.ok(clock.elapsed>1.06&&clock.elapsed<1.1);
  clock=advancePeerEmote(clock,{id:'wave',time:.12},.016);
  assert.equal(clock.elapsed,.12);
  clock=advancePeerEmote(clock,{id:'bow',time:.2},.016);
  assert.equal(clock.id,'bow');
  assert.equal(clock.elapsed,.2);
  assert.equal(advancePeerEmote(clock,null,.016),null);
});
