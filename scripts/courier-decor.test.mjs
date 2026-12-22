import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DECOR_THEMES, DECOR_FURNITURE, normalizeDecor, setDecorTheme, setFurnitureOption,
} from '../src/story/courierDecor.mjs';
import {loadCourier} from '../src/story/courierRun.mjs';
import {buyDeliveryItem, finishDeliveryDay, wealthProgress} from '../src/story/delivery.mjs';

const reload = state => loadCourier(JSON.parse(JSON.stringify(state)));
const buy = (state,id) => buyDeliveryItem(state.delivery,state,id);
const defaults = {placed:true,slot:0,style:0,position:null};

test('old courier saves retain ownership and automatically display their default furniture', ()=>{
  const previous = loadCourier();
  previous.coins = 100;
  assert.ok(buy(previous,'lamp'));
  assert.ok(buy(previous,'rug'));
  delete previous.decor;
  const state = reload(previous);
  assert.equal(state.decor.theme,'wood');
  assert.deepEqual(state.delivery.furniture,['lamp','rug']);
  for(const furniture of DECOR_FURNITURE)
    assert.deepEqual(state.decor.furniture[furniture.id],defaults);
  assert.deepEqual(state.decor,normalizeDecor());
  assert.equal(wealthProgress(state.delivery).total,34);
  assert.equal(wealthProgress(state.delivery).completed,2);
});

test('free themes can be changed, furniture options are locked until purchased', ()=>{
  const state = loadCourier();
  for(const theme of DECOR_THEMES.slice(1)) {
    assert.ok(setDecorTheme(state,theme.id));
    assert.equal(state.decor.theme,theme.id);
  }
  assert.equal(state.coins,8);
  assert.equal(setFurnitureOption(state,'lamp','placed',false),false);
  assert.equal(setFurnitureOption(state,'rug','slot',1),false);
  assert.equal(setFurnitureOption(state,'shelf','style',2),false);
  assert.deepEqual(state.delivery.furniture,[]);
  state.coins=32;
  assert.ok(buy(state,'lamp'));
  assert.equal(state.coins,20);
  assert.deepEqual(state.decor.furniture.lamp,defaults);
  assert.ok(setFurnitureOption(state,'lamp','placed',false));
  assert.ok(buy(state,'shelf'));
  assert.deepEqual(state.decor.furniture.shelf,defaults);
});

test('choosing styles, moving and storing furniture persists through overnights without losing ownership', ()=>{
  let state = loadCourier();
  state.coins=100;
  for(const item of DECOR_FURNITURE)assert.ok(buy(state,item.id));
  assert.ok(buy(state,'house_upgrade'));
  const before = wealthProgress(state.delivery);
  const coins = state.coins;
  assert.ok(setDecorTheme(state,'forest'));
  assert.ok(setFurnitureOption(state,'lamp','placed',false));
  assert.ok(setFurnitureOption(state,'lamp','slot',1));
  assert.ok(setFurnitureOption(state,'lamp','style',2));
  assert.ok(setFurnitureOption(state,'rug','slot',1));
  assert.ok(setFurnitureOption(state,'rug','style',1));
  assert.ok(setFurnitureOption(state,'shelf','style',2));
  const layout = structuredClone(state.decor);
  assert.equal(state.coins,coins);
  assert.deepEqual(wealthProgress(state.delivery),before);
  assert.ok(finishDeliveryDay(state.delivery));
  state = reload(state);
  assert.equal(state.delivery.houseLevel,1);
  assert.deepEqual(state.delivery.furniture,['lamp','rug','shelf']);
  assert.deepEqual(state.decor,layout);
  assert.ok(setFurnitureOption(state,'lamp','placed',true));
  assert.deepEqual(reload(state).decor.furniture.lamp,{placed:true,slot:1,style:2,position:null});
});

test('invalid themes, item ids, fields, styles and slots cannot alter save or affect ownership', ()=>{
  const state = loadCourier();
  state.coins=100;
  assert.ok(buy(state,'lamp'));
  const before=structuredClone(state);
  for(const call of [
    ()=>setDecorTheme(state,'__proto__'),
    ()=>setDecorTheme(state,'wood'),
    ()=>setDecorTheme(state,1),
    ()=>setFurnitureOption(state,'__proto__','placed',false),
    ()=>setFurnitureOption(state,'lamp','slot',-1),
    ()=>setFurnitureOption(state,'lamp','slot',2),
    ()=>setFurnitureOption(state,'lamp','slot','1'),
    ()=>setFurnitureOption(state,'lamp','style',9),
    ()=>setFurnitureOption(state,'lamp','style',0),
    ()=>setFurnitureOption(state,'lamp','placed',true),
    ()=>setFurnitureOption(state,'lamp','placed','false'),
    ()=>setFurnitureOption(state,'lamp','cost',0),
  ])assert.equal(call(),false);
  assert.deepEqual(state,before);
  state.decor={
    theme:'bad value',
    furniture:{
      lamp:{placed:false,slot:99,style:'1',unknown:true},
      rug:{placed:false,slot:1,style:2}, // Never purchased.
      shelf:{placed:'yes',slot:-1,style:3},
      bad:{placed:true},
    }
  };
  const recovered = reload(state);
  assert.equal(recovered.decor.theme,'wood');
  assert.deepEqual(recovered.decor.furniture,{
    lamp:{placed:false,slot:0,style:0,position:null},rug:defaults,shelf:defaults,
  });
  assert.deepEqual(recovered.delivery.furniture,['lamp']);
  assert.equal(recovered.coins,before.coins);
  assert.deepEqual(normalizeDecor([]),normalizeDecor());
});

test('free placement snaps position, normalizes rotation, and persists while storing furniture', ()=>{
  let state=loadCourier();
  state.coins=100;
  assert.ok(buy(state,'shelf'));
  assert.ok(setFurnitureOption(state,'shelf','position',{x:1.18,z:.89,yaw:-Math.PI/2}));
  const position={x:1.25,z:1,yaw:Math.PI*1.5};
  assert.deepEqual(state.decor.furniture.shelf.position,position);
  assert.ok(setFurnitureOption(state,'shelf','placed',false));
  state=reload(state);
  assert.deepEqual(state.decor.furniture.shelf.position,position);
  assert.equal(state.decor.furniture.shelf.placed,false);
  assert.ok(setFurnitureOption(state,'shelf','placed',true));
  assert.deepEqual(state.decor.furniture.shelf.position,position);
  assert.ok(setFurnitureOption(state,'shelf','slot',0));
  assert.equal(state.decor.furniture.shelf.position,null);
});

test('drag placement rejects malformed coordinates and unexpanded space', ()=>{
  const state=loadCourier();
  state.coins=100;
  assert.equal(setFurnitureOption(state,'shelf','position',{x:0,z:0,yaw:0}),false);
  assert.ok(buy(state,'shelf'));
  const before=structuredClone(state);
  for(const bad of [
    {},{x:NaN,z:0,yaw:0},{x:0,z:Infinity,yaw:0},
    {x:0,z:10,yaw:0},{x:4,z:0,yaw:0},{x:'1',z:0,yaw:0},{x:0,z:0,yaw:null},
  ])assert.equal(setFurnitureOption(state,'shelf','position',bad),false);
  assert.deepEqual(state,before);
  assert.ok(buy(state,'house_upgrade'));
  assert.ok(setFurnitureOption(state,'shelf','position',{x:4,z:0,yaw:0}));
  assert.equal(reload(state).decor.furniture.shelf.position.x,4);
});
