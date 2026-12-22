import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createServer} from 'vite';
import * as THREE from 'three';

const server=await createServer({root:fileURLToPath(new URL('../',import.meta.url)),
  configFile:false,server:{middlewareMode:true,watch:null,hmr:false,ws:false}});
after(()=>server.close());
const {createCourierRoom}=await server.ssrLoadModule('/src/game/courierRoom.js');
const {traveller}=await server.ssrLoadModule('/src/game/bellTravellers.js');
const {makeIslandRoom}=await server.ssrLoadModule('/src/game/skyIslandShelter.js');
const {poseSleepingCourier,wakeSleepingCourier,COURIER_SLEEP_PITCH}=await server.ssrLoadModule('/src/game/courierPeers.js');

function sleepingAvatar(position){
  const actor=traveller(false,{style:1,hat:0});
  actor.position.set(position.x,position.y,position.z);
  actor.rotation.set(COURIER_SLEEP_PITCH,position.yaw,0,'YXZ');
  poseSleepingCourier(actor,.5);
  // Exclude the draped sides of the quilt from the sleeper's contact bounds.
  actor.userData.sleepDetails.quilt.removeFromParent();
  actor.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(actor,true);
}

test('a sleeping courier takes off the mailbag and puts it on again when waking up',()=>{
  const actor=traveller(false,{style:1,hat:0});
  const bag=actor.userData.satchel;
  assert.ok(bag?.visible);
  for(let i=0;i<2;i++){
    poseSleepingCourier(actor,i);
    assert.equal(bag.visible,false);
    wakeSleepingCourier(actor);
    assert.equal(bag.visible,true);
    assert.deepEqual(bag.scale.toArray(),[1,1,1]);
  }
});

test('the two actual courier avatars fit side by side on the enlarged mattress',()=>{
  const room=createCourierRoom(),bed=room.scene.getObjectByName('Courier double bed');
  const bedBounds=new THREE.Box3().setFromObject(bed,true);
  assert.ok(bedBounds.max.x-bedBounds.min.x>2.65);
  assert.ok(bedBounds.max.z-bedBounds.min.z>2.6);
  const [left,right]=[0,1].map(index=>sleepingAvatar(room.sleepPosition(index,2)));
  assert.ok(left.max.x<right.min.x,'sleeping models must not overlap');
  for(const bounds of [left,right]){
    assert.ok(bounds.min.x>=bedBounds.min.x&&bounds.max.x<=bedBounds.max.x);
    assert.ok(bounds.min.z>=bedBounds.min.z&&bounds.max.z<=bedBounds.max.z);
    assert.ok(bounds.min.y>=.60&&bounds.min.y<.80,'avatar back is supported by the mattress');
    assert.ok(bounds.max.z-bounds.min.z>1.7,'upright model is now horizontal');
  }
  assert.equal(room.scene.getObjectByName('Courier upper double bed').visible,false);
});

test('three or four room residents have separate sleeping slots, and the bunk retracts when unused',()=>{
  const room=createCourierRoom(),upper=room.scene.getObjectByName('Courier upper double bed');
  const lower=room.scene.getObjectByName('Courier double bed');
  room.setSleepingCapacity(4);
  assert.equal(upper.visible,true);
  assert.equal(room.scene.getObjectByName('Courier removable bunk frame').visible,true);
  const bounds=Array.from({length:4},(_,index)=>sleepingAvatar(room.sleepPosition(index,4)));
  assert.ok(bounds[0].max.x<bounds[1].min.x&&bounds[2].max.x<bounds[3].min.x);
  assert.ok(bounds[0].max.y<bounds[2].min.y);
  assert.ok(bounds[3].max.y<3.14,'upper sleeper fits below the room roof');
  assert.ok(lower.position.y<0);
  room.setSleepingCapacity(2);
  assert.equal(upper.visible,false);
  assert.equal(lower.position.y,0);
});

test('the larger bed retains clear spawn locations, interaction aisle, and default furnishings at every expansion level',()=>{
  const room=createCourierRoom();
  for(let houseLevel=0;houseLevel<=3;houseLevel++){
    const decoration=room.refresh({houseLevel,furniture:['lamp','rug','shelf']});
    assert.equal(decoration.furniture.lamp.placed,true);
    assert.equal(decoration.furniture.rug.placed,true);
    assert.equal(decoration.furniture.shelf.placed,true);
    for(const [x,z] of [[-.68,1.75],[.68,1.75],[-.12,.9],[.92,.9],[0,-.7],[0,1.65]]){
      assert.equal(room.canWalk(x,z),true,`walkable aisle/spawn at ${x},${z}, level ${houseLevel}`);
    }
    assert.equal(room.canWalk(-1.66,-.72),false);
    assert.equal(room.canPlaceFurniture('shelf',-1.66,-.72,0),false);
    assert.equal(room.canPlaceFurniture('rug',0,1.75,0),true);
    const interaction=room.points.bed;
    assert.ok(Math.hypot(interaction.x,interaction.z+.7)<1.26);
  }
  // The story game's other room retains its original single-bed layout.
  const original=makeIslandRoom();
  assert.deepEqual(original.furniture[0],{x:-1.95,z:-.7,w:.9,d:1.34});
});
