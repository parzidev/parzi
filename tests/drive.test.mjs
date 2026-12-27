import test from 'node:test';
import assert from 'node:assert/strict';
import { DrivingLab } from '../ml/drive.mjs';

test('cold Q learning improves from real rollouts on varied roads and seeds', () => {
  for (const track of [0, 1, 2]) {
    for (const seed of [1, 2, 3, 42, 123]) {
      const lab = new DrivingLab({ track, seed });
      assert.ok(lab.q.every(value => value === 0));
      const baseline = lab.run({ learn: false });
      for (let i = 0; i < 25; i++) lab.run({ learn: true });
      const trained = lab.run({ learn: false });
      assert.equal(lab.round, 25);
      assert.ok(trained.finished >= 70, `track ${track} seed ${seed}: ${trained.finished}`);
      assert.ok(trained.meanProgress > baseline.meanProgress + 0.5);
      assert.ok(lab.q.some(value => value !== 0));
      assert.deepEqual(trained.cars.map(c => c.path[0]), baseline.cars.map(c => c.path[0]));
    }
  }
});

test('evaluation is repeatable and never alters policy or training RNG', () => {
  const a = new DrivingLab({ seed: 19 });
  const b = new DrivingLab({ seed: 19 });
  const baseline = a.run({ learn: false });
  assert.deepEqual(a.run({ learn: false }), baseline);
  assert.equal(a.round, 0);
  assert.ok(a.q.every(value => value === 0));
  assert.deepEqual(a.run(), b.run());
  const weights = a.q.slice();
  const evaluation = a.run({ learn: false });
  assert.deepEqual(a.run({ learn: false }), evaluation);
  assert.deepEqual(a.q, weights);
  assert.deepEqual(a.run(), b.run());
});

test('100 independent continuous trajectories obey steering dynamics and API', () => {
  const lab = new DrivingLab({ seed: 7 });
  const result = lab.run();
  assert.equal(result.cars.length, 100);
  assert.equal(result.round, 1);
  assert.equal(result.steps, Math.max(...result.cars.map(c => c.path.length)));
  assert.equal(new Set(result.cars.map(c => c.path)).size, 100);
  for (const car of result.cars) {
    assert.ok(car.progress >= 0 && car.progress <= 1);
    assert.ok(Number.isFinite(car.reward));
    for (let i = 1; i < car.path.length; i++) {
      const p = car.path[i - 1], n = car.path[i];
      assert.ok(Math.abs(Math.hypot(n.x - p.x, n.y - p.y) - 9) < 1e-9);
      assert.ok(Math.abs(n.a - p.a) <= 0.085 + 1e-9);
    }
  }
});

test('track switches retain learned weights; a fresh lab resets to zero', () => {
  const lab = new DrivingLab();
  lab.run();
  const weights = lab.q.slice(), road = lab.road;
  lab.setTrack(1);
  assert.notDeepEqual(lab.road, road);
  assert.deepEqual(lab.q, weights);
  assert.equal(lab.round, 1);
  for (const track of [0, 1, 2]) {
    lab.setTrack(track);
    assert.equal(lab.road.points[0].x, 62);
    assert.equal(lab.road.points.at(-1).x, 1138);
    assert.ok(lab.road.points.every(p => p.y > 60 && p.y < 420));
    assert.ok(lab.road.points[50].y < lab.road.points[0].y);
    assert.equal(lab.run({ learn: false }).cars.length, 100);
  }
  assert.ok(new DrivingLab().q.every(value => value === 0));
});
