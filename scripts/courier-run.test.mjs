import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COURIER_SAVE, advanceRide, defaultLook, endDay, handOver, loadCourier,normalizeCourierName,
  outfitFor, payCourier, setScenery, startRide, upgradeGarden,
} from '../src/story/courierRun.mjs';
import {buyDeliveryItem, selectDeliveryOutfit} from '../src/story/delivery.mjs';
import {
  airDistance, atlas, bearing, flightPlan, hazardPosition, mapIds, openIsland, takeOff, wrap,
} from '../src/story/skyRoutes.mjs';

const reload = state => loadCourier(JSON.parse(JSON.stringify(state)));
const confirmed = () => loadCourier({version: 1, created: true});
const buy = (state, id) => buyDeliveryItem(state.delivery, state, id);
const firstRide = state => startRide(state, state.delivery.orders[0].id);

// Drive the real simulation, including acceleration, gates and the arrival timer.
function fly(ride, {boost = false, dodge = false} = {}) {
  const dt = .05;
  const maxFrames = Math.ceil((ride.order.timeLimit + ride.rings.length * .5 + 1) / dt);
  for (let i = 0; i < maxFrames && !ride.arrived && !ride.finished; i++) {
    // Pick up the first stamp, climb above the thunderheads and descend to the beacon.
    const approach = ride.left <= 45;
    const jump = dodge && ride.progress > ride.rings[0].d && !approach &&
      ride.y < Math.max(ride.origin.y, ride.target.y) + 8;
    const down = dodge && approach && ride.y > ride.target.y + 7;
    advanceRide(ride, {forward: true, boost, jump, down, aim: dodge && (approach || jump)}, dt);
  }
  assert.ok(ride.arrived, `${ride.order.id} did not land: ${ride.finished}`);
  assert.equal(ride.progress, ride.distance);
  assert.ok(airDistance(ride, ride.target) < 13);
  assert.ok(ride.remaining > 0);
  return ride;
}

test('new couriers confirm their appearance once, then resume it from their own save', () => {
  const state = loadCourier();
  assert.equal(COURIER_SAVE, 'mist-town-courier-3d-v1');
  assert.equal(state.created, false);
  assert.equal(state.coins, 8);
  assert.equal(state.delivery.day, 1);
  assert.deepEqual(state.look, defaultLook);
  state.look.hair = '#9A5634';
  state.look.face = 2;
  state.created = true;
  const restored = reload(state);
  assert.equal(restored.created, true);
  assert.deepEqual(outfitFor(restored), state.look);
  assert.notEqual(restored.look, state.look);
  const bad = loadCourier({...state, look: {hair: 'red', face: 99, unknown: 2}, coins: -1});
  assert.deepEqual(bad.look, defaultLook);
  assert.equal(bad.coins, 8);
});

test('courier names survive saving; older saves still open and long or control names are normalized', () => {
  assert.equal(loadCourier({version:1,created:true}).name,'');
  const state=loadCourier();
  state.name=normalizeCourierName('  星野邮差  ');
  assert.equal(reload(state).name,'星野邮差');
  assert.equal(normalizeCourierName('云\u202e端\u0000'), '云端');
  assert.equal(Array.from(normalizeCourierName('飞马'.repeat(20))).length,16);
  assert.equal(loadCourier({version:1,name:42}).name,'');
});

test('a stocked order uses its supplies once and a reload returns interrupted cargo once', () => {
  const state = confirmed(), d = state.delivery;
  const cake = d.orders[1];
  assert.equal(startRide(state, cake.id), null);
  assert.ok(buy(state, cake.cargoId));
  assert.ok(buy(state, 'parcel_sugar'));
  assert.equal(state.coins, 1);
  const ride = startRide(state, cake.id);
  assert.equal(ride.energy, 94);
  assert.equal(d.cargoStock[cake.cargoId], 0);
  assert.equal(d.supplies, 0);
  assert.equal(firstRide(state), null);
  assert.equal(endDay(state), false);
  const resumed = reload(reload(state));
  assert.equal(resumed.delivery.activeOrderId, null);
  assert.equal(resumed.delivery.failed, 1);
  assert.equal(resumed.delivery.cargoStock[cake.cargoId], 1);
  assert.equal(startRide(resumed, cake.id).energy, 70);
});

test('forward alone reaches the first island, sprint arrives sooner, and only a nearby handover pays', () => {
  const state = confirmed(), ride = firstRide(state);
  const before = state.coins;
  assert.equal(handOver(ride, 0), false);
  assert.equal(payCourier(state, ride), null);
  fly(ride);
  const fast = fly(firstRide(confirmed()), {boost: true});
  assert.ok(fast.elapsed < ride.elapsed);
  assert.ok(ride.stamps > 0);
  assert.ok(Math.abs(ride.remaining + ride.elapsed - ride.order.timeLimit - .5 * ride.stamps) < 1e-6);
  assert.equal(ride.target, atlas[ride.order.destination]);
  assert.equal(ride.order.distance, Math.round(airDistance(atlas.home, ride.target)));
  for (const distance of [ride.left, 2.51, -1, NaN, Infinity]) {
    assert.equal(handOver(ride, distance), false);
  }
  assert.equal(payCourier(state, ride), null);
  assert.equal(state.coins, before);
  advanceRide(ride, {}, 2);
  assert.ok(handOver(ride, 2.5));
  const receipt = payCourier(state, ride);
  assert.equal(receipt.reward, ride.order.reward + ride.stamps);
  assert.equal(state.coins, before + receipt.reward);
  assert.equal(handOver(ride, 0), false);
  assert.equal(payCourier(state, ride), null);
  assert.equal(firstRide(state), null);
  const saved = reload(state);
  assert.equal(saved.delivery.delivered, 1);
  assert.equal(saved.delivery.cargoStock.cargo_letter, 0);
  assert.ok(endDay(saved));
  assert.equal(saved.delivery.cargoStock.cargo_letter, 1);
});

test('pause freezes the clock, slow frames still collect stamps, and invalid deltas are ignored', () => {
  const ride = firstRide(confirmed()), smooth = firstRide(confirmed());
  const keys = {forward: true};
  ride.paused = true;
  const frozen = structuredClone(ride);
  advanceRide(ride, keys, 100);
  assert.deepEqual(ride, frozen);
  ride.paused = false;
  for (const dt of [0, -1, NaN, Infinity]) advanceRide(ride, keys, dt);
  assert.equal(ride.elapsed, 0);
  advanceRide(ride, keys, 4);
  for (let i = 0; i < 240; i++) advanceRide(smooth, keys, 1 / 60);
  assert.ok(ride.stamps > 0);
  assert.equal(ride.stamps, smooth.stamps);
  assert.ok(Math.abs(ride.progress - smooth.progress) < 1e-6);
  assert.ok(Math.abs(ride.remaining - smooth.remaining) < 1e-6);
});

test('timeouts before or after landing and broken parcels all allow a retry without rewards', () => {
  const state = confirmed(), d = state.delivery, balance = state.coins;
  let previous;
  for (const outcome of ['brake', 'wait', 'crash']) {
    const ride = startRide(state,d.orders[0].id,'home',outcome==='crash'?'tempest':'cloud');
    if (previous) assert.equal(payCourier(state, previous), null);
    if (outcome === 'wait') {
      fly(ride);
      ride.paused = true;
      assert.equal(handOver(ride, 0), false);
      advanceRide(ride, {}, 100);
      assert.ok(ride.remaining > 0);
      ride.paused = false;
    }
    if (outcome === 'crash') {
      // Only the charged core of a thunderhead should hurt the parcel.
      const hp = ride.hp;
      const storms = ride.obstacles.filter(o=>o.kind==='storm');
      assert.ok(storms.length>=hp);
      for (const [i, obstacle] of storms.slice(0, hp).entries()) {
        Object.assign(ride, hazardPosition(ride, obstacle));
        advanceRide(ride, {}, 1/60);
        assert.equal(obstacle.hit, true);
        assert.equal(ride.hp, hp - i - 1);
        advanceRide(ride, {}, 1.2);
        assert.equal(ride.hp, hp - i - 1);
      }
    } else advanceRide(ride, {brake: outcome === 'brake'}, 60);
    assert.equal(ride.finished, outcome === 'crash' ? 'damaged' : 'late');
    assert.equal(handOver(ride, 0), false);
    assert.equal(payCourier(state, ride).reward, 0);
    assert.equal(state.coins, balance);
    assert.equal(d.cargoStock.cargo_letter, 1);
    previous = ride;
  }
  assert.equal(d.failed, 3);
  const retry = fly(firstRide(state));
  assert.ok(handOver(retry, 1));
  assert.ok(payCourier(state, retry).success);
});

test('equipped outfits, furniture and upgrades persist and affect the next actual trip', () => {
  const state = confirmed();
  state.coins = 100;
  const original = {...state.look};
  assert.equal(selectDeliveryOutfit(state.delivery, 'outfit_sky'), false);
  for (const item of ['outfit_sky', 'lamp', 'house_upgrade', 'courier_upgrade']) assert.ok(buy(state, item));
  assert.ok(selectDeliveryOutfit(state.delivery, 'outfit_sky'));
  const saved = reload(state);
  assert.equal(saved.coins, 34);
  assert.equal(outfitFor(saved).coat, '#387bbc');
  assert.equal(outfitFor(saved).costume, 'outfit_sky');
  assert.deepEqual(saved.delivery.furniture, ['lamp']);
  assert.ok(selectDeliveryOutfit(saved.delivery, 'courier'));
  assert.deepEqual(outfitFor(saved), original);
  const ride = fly(firstRide(saved));
  assert.equal(ride.hp, 4);
  assert.ok(ride.elapsed < fly(firstRide(confirmed())).elapsed);
  assert.ok(handOver(ride, 1));
  assert.equal(payCourier(saved, ride).reward, ride.order.reward + ride.stamps + 2);
});

test('ordinary delivery income unlocks the pegasus and both new routes on subsequent mornings', () => {
  const state = confirmed(), d = state.delivery;
  const flown = new Set();
  for (let day = 1; day <= 5; day++) {
    assert.equal(d.day, day);
    for (const order of d.orders) {
      if (!d.cargoStock[order.cargoId]) assert.ok(buy(state, order.cargoId));
      const ride = fly(startRide(state, order.id), {boost: true, dodge: true});
      assert.equal(ride.pegasus, d.delivered >= 4);
      flown.add(order.routeId);
      assert.ok(handOver(ride, 1));
      assert.ok(payCourier(state, ride).success);
      if (d.delivered === 3) assert.equal(buy(state, 'pegasus'), false);
      if (d.delivered === 4) {
        assert.equal(buy(state, 'moon_route'), false);
        assert.ok(buy(state, 'pegasus'));
      }
      if (d.delivered === 11) assert.equal(buy(state, 'aurora_route'), false);
    }
    if (day === 2) assert.ok(buy(state, 'moon_route'));
    if (day === 4) assert.ok(buy(state, 'aurora_route'));
    assert.deepEqual(reload(state).delivery.orders, d.orders);
    assert.ok(endDay(state));
  }
  assert.deepEqual([...flown], ['meadow', 'moon', 'aurora']);
  const restored = reload(state);
  assert.deepEqual(restored.delivery.routes, [...flown]);
  assert.equal(restored.delivery.delivered, 15);
  assert.equal(restored.delivery.failed, 0);
});

test('steering and altitude can leave the route; aim realigns but does not fly without throttle', () => {
  const ride = firstRide(confirmed());
  const {x, y, z, yaw} = ride;
  assert.equal(ride.pegasus, false);
  assert.equal(ride.yaw, bearing(ride.origin, ride.target));
  advanceRide(ride, {left: true, jump: true}, .9);
  assert.ok(wrap(ride.yaw - yaw) > 1);
  assert.ok(ride.y > y + 6);
  advanceRide(ride, {right: true, down: true}, .35);
  assert.ok(wrap(ride.yaw - yaw) < 1);
  assert.ok(ride.vertical < 0);
  advanceRide(ride, {aim: true}, 2.7);
  assert.ok(Math.abs(wrap(ride.yaw - yaw)) < .001);
  assert.ok(Math.abs(ride.y - ride.target.y - 3) < .15);
  assert.equal(ride.x, x);
  assert.equal(ride.z, z);
  advanceRide(ride, {left: true, forward: true}, .88);
  assert.ok(Math.abs(wrap(ride.yaw - bearing(ride, ride.target))) > 1);
  advanceRide(ride, {aim: true, forward: true}, 1.8);
  assert.ok(Math.abs(wrap(ride.yaw - bearing(ride, ride.target))) < .01);
  assert.ok(ride.left < ride.distance);
});

test('wind, updrafts and showers affect physical motion once; the final approach is clear', () => {
  const ride = firstRide(confirmed());
  assert.ok(ride.obstacles.every(o=>o.kind==='cloud'));
  const storm=takeOff(confirmed(),'home','风车小屋',null,'tempest');
  assert.ok(storm.obstacles.some(o=>o.kind==='storm'));
  assert.ok(storm.obstacles.every(o=>o.d+o.radius<=storm.distance-23));
  const clear = structuredClone(ride);
  advanceRide(clear, {forward: true}, .8);
  for (const type of ['gust', 'updraft', 'shower']) {
    const eventFlight = structuredClone(ride);
    Object.assign(eventFlight.event, {type, at: 0});
    advanceRide(eventFlight, {forward: true}, .8);
    assert.ok(eventFlight.event.triggered && eventFlight.event.duration > 0);
    if (type === 'gust') assert.ok(airDistance(clear, eventFlight) > .5);
    if (type === 'updraft') assert.ok(eventFlight.y > clear.y + .5);
    if (type === 'shower') assert.ok(eventFlight.speed < clear.speed);
    advanceRide(eventFlight, {}, 3);
    assert.ok(eventFlight.event.duration <= 0);
  }
  // Flying above the island does not deliver the cargo or bypass the descent.
  Object.assign(ride, {x: ride.target.x, y: ride.target.y + 25, z: ride.target.z});
  advanceRide(ride, {}, .1);
  assert.equal(ride.arrived, false);
  advanceRide(ride, {down: true}, 1.9);
  assert.equal(ride.arrived, true);
  assert.equal(ride.finished, false);
});

test('untimed trips between public islands need no purchased mount or package and earn no order reward', () => {
  const state = confirmed(), original = structuredClone(state.delivery);
  assert.equal(mapIds.filter(id => atlas[id].residential).length, 10);
  assert.equal(new Set(mapIds.map(id => atlas[id].x + ',' + atlas[id].z)).size, mapIds.length);
  assert.equal(takeOff(state, 'home', 'home'), null);
  for (const id of ['月铃邮亭', '北光信塔', 'missing']) {
    assert.equal(openIsland(state, id), false);
    assert.equal(takeOff(state, 'home', id), null);
  }
  let from = 'home';
  for (const to of ['market', 'school', 'plaza', 'home']) {
    const trip = takeOff(state, from, to);
    assert.equal(trip.order, null);
    assert.equal(trip.remaining, 0);
    advanceRide(trip, {}, 40);
    assert.equal(trip.finished, false);
    advanceRide(trip, {forward: true, aim: true}, 35);
    assert.equal(trip.arrived, true);
    assert.equal(handOver(trip, 1), false);
    assert.equal(payCourier(state, trip), null);
    state.place = to;
    assert.equal(reload(state).place, to);
    from = to;
  }
  assert.deepEqual(state.delivery, original);
  assert.equal(state.coins, 8);
  assert.equal(reload({...state, place: '北光信塔'}).place, 'home');
});

test('orders use each origin and destination; repeat visits reshuffle the route', () => {
  const state = confirmed(), order = state.delivery.orders[0];
  const home = flightPlan(state, 'home', order.destination, order);
  const market = flightPlan(state, 'market', order.destination, order);
  assert.notEqual(home.distance, market.distance);
  assert.equal(startRide(state, order.id, order.destination), null);
  assert.equal(startRide(state, order.id, 'missing'), null);
  assert.equal(state.delivery.cargoStock.cargo_letter, 1);
  const ride = startRide(state, order.id, 'market');
  assert.equal(ride.timeLimit, market.timeLimit);
  assert.equal(ride.distance, market.distance);
  assert.equal(ride.yaw, bearing(atlas.market, ride.target));
  const oldTrip = takeOff(state, 'home', 'school');
  state.journeys++;
  const newTrip = takeOff(state, 'home', 'school');
  assert.notDeepEqual(oldTrip.rings, newTrip.rings);
  assert.notDeepEqual(oldTrip.obstacles, newTrip.obstacles);
});

test('the plaza unlocks blooms and snow with delivered orders and persists the chosen season', () => {
  const state = confirmed();
  assert.equal(state.scenery, 'sun');
  assert.equal(setScenery(state, 'snow'), false);
  assert.equal(upgradeGarden(state), false);
  assert.equal(reload({...state, scenery: 'snow'}).scenery, 'sun');
  for (const order of state.delivery.orders) {
    if (!state.delivery.cargoStock[order.cargoId]) assert.ok(buy(state, order.cargoId));
    const ride = fly(startRide(state, order.id), {boost: true, dodge: true});
    assert.ok(handOver(ride, 1));
    assert.ok(payCourier(state, ride).success);
    if (state.delivery.delivered === 1) {
      assert.ok(upgradeGarden(state));
      assert.equal(state.scenery, 'bloom');
      assert.equal(setScenery(state, 'snow'), false);
    }
    if (state.delivery.delivered === 2) assert.equal(upgradeGarden(state), false);
  }
  assert.ok(upgradeGarden(state));
  assert.equal(state.scenery, 'snow');
  assert.equal(upgradeGarden(state), false);
  assert.equal(setScenery(state, 'missing'), false);
  const restored = reload(state);
  assert.equal(restored.landscape, 2);
  assert.equal(restored.scenery, 'snow');
  for (const id of ['bloom', 'sun', 'snow']) {
    assert.ok(setScenery(restored, id));
    assert.equal(reload(restored).scenery, id);
  }
});

test('premium costumes require ownership even if a starter outfit uses the same paint', () => {
  const state = confirmed();
  state.coins = 23;
  for (const id of ['outfit_red', 'outfit_sky']) {
    state.look.coat = id === 'outfit_red' ? '#ac2544' : '#387bbc';
    assert.equal(selectDeliveryOutfit(state.delivery, id), false);
    assert.equal(outfitFor(state).costume, undefined);
    assert.equal(outfitFor({...state, delivery: {...state.delivery, outfit: id}}).costume, undefined);
    assert.ok(buy(state, id));
    assert.equal(buy(state, id), false);
    assert.ok(selectDeliveryOutfit(state.delivery, id));
    assert.equal(outfitFor(reload(state)).costume, id);
    assert.ok(selectDeliveryOutfit(state.delivery, 'courier'));
  }
  assert.equal(state.coins, 0);
  assert.equal(outfitFor(state).costume, undefined);
});
