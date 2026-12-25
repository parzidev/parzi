import test from 'node:test';
import assert from 'node:assert/strict';
import { School, Flight, sibling, STRAY, exam, fly, randomizer, SIZE, WINDS, HEIGHTS, LIMIT_WIND, GRAVITY, STRENGTH, DRAG } from '../ml/flight.mjs';

const mean = map => map.reduce((a, b) => a + b, 0) / map.length;

test('a newborn cannot land and learns from its own flights', () => {
  assert.equal(SIZE, 134);
  const school = new School({ seed: 1 });
  assert.ok(mean(exam(school.brain)) < .05);
  for (let i = 0; i < 160; i++) school.train();
  assert.ok(mean(exam(school.brain)) > .4);
  assert.equal(school.flights, 160 * 64 * 6);
});

test('the same seed lives the same life', () => {
  const a = new School({ seed: 9 }), b = new School({ seed: 9 });
  for (let i = 0; i < 5; i++) { a.train(); b.train(); }
  assert.deepEqual(a.brain, b.brain);
  assert.deepEqual(exam(a.brain), exam(b.brain));
});

test('the red line is where level flight stops holding against the wind', () => {
  const push = Math.sqrt(STRENGTH ** 2 - GRAVITY ** 2);
  assert.ok(Math.abs(DRAG * LIMIT_WIND ** 2 - push) < 1e-9);
  assert.ok(LIMIT_WIND < Math.max(...WINDS));
});

test('every flight ends with a known result and a finite score', () => {
  const rng = randomizer(4);
  for (let i = 0; i < 200; i++) {
    const brain = Float64Array.from({ length: SIZE }, rng.normal);
    const f = fly(brain, { wind: rng() * 60 - 30, x: rng() * 38 - 19, y: rng() * 21 - 4, phase: rng() * 6 });
    assert.ok(['landed', 'crashed', 'splashed', 'lost', 'tired'].includes(f.result));
    assert.ok(Number.isFinite(f.score));
  }
  assert.equal(exam(new Float64Array(SIZE)).length, WINDS.length * HEIGHTS.length);
  assert.equal(new Flight().result, '');
});

test('a flock is the same brain, nudged a little differently in each crow', () => {
  const school = new School({ seed: 1 }), rng = randomizer(2);
  for (let i = 0; i < 160; i++) school.train();
  const before = school.brain.slice(), flock = Array.from({ length: 10 }, () => sibling(school.brain, rng));
  assert.deepEqual(school.brain, before);
  assert.equal(new Set(flock.map(b => b[0])).size, 10);
  const strays = flock.flatMap(b => Array.from(b, (v, i) => (v - before[i]) ** 2));
  assert.ok(Math.abs(Math.sqrt(strays.reduce((a, v) => a + v, 0) / strays.length) - STRAY) < .01);
  const landed = flock.filter(b => fly(b, { wind: 3, x: -13, y: 9, phase: .4 }).result === 'landed').length;
  assert.ok(landed >= 5, `${landed} of 10 landed`);
});
