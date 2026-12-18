// node --test scripts/courier-approach.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {Group, PerspectiveCamera, Scene, Vector3} from 'three';
import {airDistance, atlas, bearing, wrap} from '../src/story/skyRoutes.mjs';
import {START_Z} from '../src/story/courierRun.mjs';
import {flightSpace, descend} from '../src/game/courierApproach.mjs';

const v = (...xyz) => new Vector3(...xyz);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} != ${b}`);
const same = (a, b) => near(a.distanceTo(b), 0);
function setup(target) {
  const scene = new Scene();
  const sites = new Map();
  function load(id) {
    if (!sites.has(id)) sites.set(id, id === 'home' ? {root: new Group(), height: () => 0} :
      {root: new Group(), spawn: {x: -2, z: 6}, height: (x, z) => z + x, yaw: .82});
    return sites.get(id);
  }
  const origin = target === atlas.home ? atlas.market : atlas.home;
  const trip = {origin, target};
  const space = flightSpace(scene, load, trip);
  return {scene, load, space, ...space.aim(trip)};
}

test('straight flights on diagonal routes reach the actual pad facing its entrance', () => {
  for (const site of Object.values(atlas)) {
    const {space, area, pad, angle, scene} = setup(site);
    const home = site === atlas.home;
    const point = home ? v(0, .02, START_Z) : site.residential ? v(0, .022, -7.32) : v(-2, 4, 6);
    const yaw = home ? Math.PI : site.residential ? 0 : .82;
    same(pad.point, point);
    same(space.skyMap.localToWorld(v(site.x, site.y, site.z)), point);
    const heading = bearing(home ? atlas.market : atlas.home, site);
    near(wrap(heading + angle - yaw), 0);
    // Automatic descent takes over inside 13 metres.
    for (const left of [56, 12.9]) {
      const position = v();
      space.update({x: site.x - left * Math.sin(heading), z: site.z - left * Math.cos(heading),
        y: site.y + 3, left}, position);
      same(position, point.clone().add(v(-left * Math.sin(yaw), left > 48 ? 3 : 3.8, -left * Math.cos(yaw))));
    }
    space.dispose(true);
    assert.deepEqual(scene.children, [area.root]);
  }
});

test('rerouting preserves the relative position and heading of both visible islands', () => {
  for (const next of [atlas.home, atlas['山顶信箱']]) {
    const first = atlas.market;
    const {space, load, angle} = setup(first);
    const rider = {x: (first.x + next.x) / 2, z: (first.z + next.z) / 2, y: 8};
    const roots = [load(first.id).root, load(next.id).root];
    function landmarks(target, rotation) {
      const here = v();
      space.update({...rider, left: airDistance(rider, target)}, here);
      // Compare two distinct points per island in the rider's unchanged compass frame.
      return roots.flatMap(root => [v(), v(2, 1, -4)].map(p =>
        root.localToWorld(p).sub(here).applyAxisAngle(v(0, 1, 0), -rotation)));
    }
    const before = landmarks(first, angle);
    const changed = space.aim({target: next});
    assert.equal(changed.area.root, roots[1]);
    landmarks(next, changed.angle).forEach((p, i) => same(p, before[i]));
  }
});

for (const timed of [false, true]) test(`descent matches both camera poses (timed=${timed})`, () => {
  const {pad} = setup(timed ? atlas['茶田邮亭'] : atlas.school);
  const horse = new Group(), view = new PerspectiveCamera(59, 1.6, .07, 530);
  horse.position.copy(pad.point).add(v(8, 10, -7));
  horse.rotation.set(.07, -2.76, 0, 'YXZ');
  view.position.copy(horse.position).add(v(4, 5.2, 6));
  view.lookAt(horse.position.clone().add(v(-4, -1, -6)));
  const initial = view.clone();
  const target = pad.point.clone().add(timed ? v(0, 1.66, 0) : v(-1.1, 1, -.108));
  const goal = {target, eye: target.clone().add(timed ? v(-.42, 2.64, -6.65) : v(-7, 1.95, -6)), fov: timed ? 51 : 54};
  let mounted = 1;
  const saddle = {mount(value) { mounted = value; }, tick() {}};
  const step = descend({horse, view, pad, saddle, timed, goal, lean: .25});
  assert.equal(step(0, 0), 0);
  same(view.position, initial.position);
  same(view.getWorldDirection(v()), initial.getWorldDirection(v()));
  near(view.fov, initial.fov);
  let progress = 0;
  for (let frame = 1; frame <= 300 && progress < 1; frame++) {
    progress = step(1 / 60, frame / 60);
    assert.ok(view.position.distanceTo(horse.position) > 4, 'camera crosses rider');
  }
  assert.equal(progress, 1);
  same(horse.position, pad.point);
  near(wrap(horse.rotation.y - pad.yaw), 0);
  near(mounted, timed ? 1 : 0);
  same(view.position, goal.eye);
  same(view.getWorldDirection(v()), target.clone().sub(goal.eye).normalize());
  near(view.fov, goal.fov);
});
