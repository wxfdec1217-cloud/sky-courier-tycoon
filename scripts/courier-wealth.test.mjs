import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DELIVERY_ITEMS, beginDelivery, buyDeliveryItem, finishDeliveryDay,
  freshDelivery, loadDelivery, settleDelivery, wealthProgress,
} from '../src/story/delivery.mjs';
import {loadCourier} from '../src/story/courierRun.mjs';

const reload = state => loadCourier(JSON.parse(JSON.stringify(state)));
const buy = (state, id) => assert.ok(buyDeliveryItem(state.delivery, state, id), id);

test('the free letter, failed purchases and duplicate purchases do not fill extra slots', () => {
  const state = loadCourier(), d = state.delivery;
  const p = wealthProgress(d);
  assert.equal(p.total, 34);
  assert.equal(p.completed, 0);
  assert.equal(p.unlocked, false);
  assert.equal(p.day, null);
  assert.deepEqual(p.items.map(i => i.id), DELIVERY_ITEMS.map(i => i.id));
  for (const id of ['cargo_letter', 'house_upgrade', 'pegasus', 'invalid']) {
    assert.equal(buyDeliveryItem(d, state, id), false);
  }
  buy(state, 'cargo_cake');
  buy(state, 'cargo_cake');
  assert.equal(wealthProgress(d).completed, 1);
  assert.deepEqual(d.purchasedGoods, ['cargo_cake']);
  assert.ok(finishDeliveryDay(d));
  assert.equal(wealthProgress(reload(state).delivery).completed, 1);
});

test('old saves recover only evidenced purchases and migrate a completed collection', () => {
  const legacy = freshDelivery();
  delete legacy.wealthDay;
  delete legacy.yard;
  delete legacy.purchasedGoods;
  for (let i=1; i<19; i++) finishDeliveryDay(legacy);
  legacy.cargoStock.cargo_hat = 1;
  legacy.stock.find(item => item.itemId === 'parcel_sugar').remaining--;
  legacy.orders[1].status = 'delivered';
  legacy.orders[2].status = 'failed'; // Expired before dispatch.
  assert.deepEqual(loadDelivery(legacy).purchasedGoods, ['parcel_sugar', 'cargo_cake', 'cargo_hat']);
  legacy.orders[2].attempts++;
  legacy.cargoStock.cargo_seed = 1;
  Object.assign(legacy, {
    delivered: 35, houseLevel: 3, courierLevel: 3, pegasus: true,
    routes: ['meadow','moon','aurora'], furniture: ['lamp','rug','shelf'],
    outfits: ['courier','outfit_sky','outfit_red'],
  });
  const d = loadDelivery(legacy);
  assert.equal(wealthProgress(d).completed, 15);
  assert.equal(d.wealthDay, 19);
  assert.ok(finishDeliveryDay(d));
  assert.equal(wealthProgress(loadDelivery(d)).day, 19);
});

test('all goods and both maximum upgrades unlock once, with deliveries and shopping after the award', () => {
  let state = loadCourier();
  state.coins = 1500;
  for (let day = 1; day <= 4; day++) {
    const d = state.delivery;
    if (day <= 3) buy(state, 'house_upgrade');
    if (day <= 2) buy(state, 'courier_upgrade');
    if (day === 1) {
      for(const item of DELIVERY_ITEMS.filter(i=>['pet','yard','furniture','outfit','supply'].includes(i.type)))buy(state,item.id);
    }
    for (const order of d.orders) {
      if (order.cargoId !== 'cargo_letter') buy(state, order.cargoId);
      assert.ok(beginDelivery(d, order.id));
      assert.ok(settleDelivery(d, state, {success:true}).success);
    }
    assert.equal(d.supplies, 0);
    assert.equal(wealthProgress(d).unlocked, false);
    if (day < 4) assert.ok(finishDeliveryDay(d));
    state = reload(state);
  }
  for (const id of ['pegasus','moon_route','aurora_route']) buy(state, id);
  const p = wealthProgress(state.delivery);
  assert.equal(p.completed, 33);
  assert.equal(p.unlocked, false);
  assert.deepEqual(p.items.filter(i => !i.complete).map(i => [i.id, i.count, i.required]), [['courier_upgrade',2,3]]);
  buy(state, 'courier_upgrade');
  assert.equal(state.delivery.wealthDay, 4);
  assert.ok(finishDeliveryDay(state.delivery));
  state = reload(state);
  const d = state.delivery;
  const order = d.orders[1];
  buy(state, 'parcel_sugar');
  buy(state, order.cargoId);
  const before = state.coins;
  assert.equal(beginDelivery(d, order.id).bonusEnergy, 24);
  assert.ok(settleDelivery(d, state, {success:true}).success);
  assert.ok(state.coins > before);
  const progress = wealthProgress(reload(state).delivery);
  assert.equal(progress.completed, progress.total);
  assert.equal(progress.unlocked, true);
  assert.equal(progress.day, 4);
  assert.equal(d.day, 5);
});
