import test from 'node:test';
import assert from 'node:assert/strict';
import {listSlots,readSlot,writeSlot,slotKey} from '../src/story/courierSlots.mjs';
import {COURIER_SAVE,loadCourier} from '../src/story/courierRun.mjs';
import {replaceCourierState} from '../src/story/courierRoomSave.mjs';

function storage(){
  const data=new Map();
  return {
    get length(){return data.size;},key:i=>[...data.keys()][i],
    getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),
  };
}
const player=(name,day=1)=>loadCourier({version:1,created:true,name,delivery:{version:1,day}});

test('legacy single-player key is first and listing does not touch saves',()=>{
  const s=storage(),original=JSON.stringify(player('云笺',5));
  s.setItem(COURIER_SAVE,original);
  s.setItem(COURIER_SAVE+'-room:local:425731:roommate','{}');
  assert.equal(slotKey(1),COURIER_SAVE);
  assert.equal(listSlots(s).length,3);
  assert.equal(listSlots(s)[0].player.delivery.day,5);
  assert.equal(s.getItem(COURIER_SAVE),original);
  assert.equal(s.length,2);
});

test('separate solo slots, storage expansion and switching while retaining object refs',()=>{
  const s=storage();
  for(let i=1;i<=4;i++)assert.equal(writeSlot(s,i,player('邮差'+i,i),{create:true}),true);
  const slots=listSlots(s);
  assert.deepEqual(slots.map(e=>e.id),[1,2,3,4,5]);
  assert.ok(slots[4].empty);
  const state=slots[0].player,d=state.delivery;
  replaceCourierState(state,slots[3].player);
  assert.equal(d.day,4);assert.equal(state.name,'邮差4');
  assert.equal(readSlot(s,1).player.delivery.day,1);
  assert.equal(writeSlot(s,1,player('重名'),{create:true}),false);
  assert.equal(writeSlot(s,2,{...player('联机'),roomMinute:424}),false);
  assert.equal(readSlot(s,2).player.name,'邮差2');
});

test('malformed data remains intact and unfinished new characters do not claim a slot',()=>{
  const s=storage();
  s.setItem(slotKey(2),'{bad');
  assert.equal(readSlot(s,2).unreadable,true);
  assert.equal(writeSlot(s,2,player('重试'),{create:true}),false);
  assert.equal(writeSlot(s,1,loadCourier()),false);
  assert.equal(s.getItem(slotKey(2)),'{bad');
  assert.ok(readSlot(s,1).empty);
});
