import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../js/snow-physics.js', import.meta.url), 'utf8');
const { createSnow } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const advance = (snow, seconds) => {
  for (let t = 0; t < seconds; t += 1 / 60) snow.step(1 / 60);
};
const tap = (snow, x, y) => {
  assert.equal(snow.down(x, y), true);
  advance(snow, 0.2);
  snow.up();
};
const roll = (snow, x, distance = 75) => {
  assert.equal(snow.down(x, 8), true);
  snow.move(x + distance, 8, 0.1);
  const ball = snow.active;
  assert.ok(ball);
  snow.up();
  advance(snow, 0.3);
  return ball;
};
const place = (snow, ball, target, offset = -3) => {
  assert.equal(snow.down(ball.x, ball.y), true);
  snow.move(target.x + 3, target.y + target.r + ball.r + offset, 0.1);
  advance(snow, 0.2);
  snow.up();
  advance(snow, 1.5);
};

test('clicking, holding, vertical pulls and sub-threshold jitter create no balls or troughs', () => {
  const snow = createSnow(500);
  const initial = [...snow.heights];
  for (let i = 0; i < 3; i++) tap(snow, 100, 8);
  snow.down(100, 8);
  advance(snow, 1);
  snow.move(100, 100, 0.1);
  snow.up();
  snow.down(100, 8);
  snow.move(106, 10, 0.1);
  snow.up();
  assert.equal(snow.balls.length, 0);
  assert.equal(snow.active, null);
  assert.deepEqual([...snow.heights], initial);
  snow.down(100, 8);
  snow.move(107, 8, 0.1);
  assert.equal(snow.balls.length, 1);
  snow.cancel();
});

test('horizontal rolling collects useful snow, cuts a track and slowly replenishes it', () => {
  const snow = createSnow(500);
  const before = snow.heights[130];
  const ball = roll(snow, 90);
  assert.ok(ball.r >= 13 && ball.r <= 18, `radius ${ball.r}`);
  assert.ok(snow.heights[130] < before - 3);
  const trough = snow.heights[130];
  advance(snow, 2);
  assert.ok(snow.heights[130] > trough && snow.heights[130] < before);
  assert.equal(snow.active, null);
  assert.equal(ball.vx, 0);
  const radius = ball.r;
  for (let i = 0; i < 3; i++) tap(snow, ball.x, ball.y);
  assert.equal(snow.balls.length, 1);
  assert.equal(ball.r, radius);
});

test('rolled ball can be lifted, held, released gently, regrabbed and tossed', () => {
  const snow = createSnow(500);
  snow.ceiling = 200;
  snow.down(80, 8);
  snow.move(155, 8, 0.1);
  const ball = snow.active;
  snow.move(170, 100, 0.1);
  assert.ok(ball.y > 90);
  advance(snow, 0.3);
  const y = ball.y;
  snow.up();
  assert.equal(ball.vx, 0);
  assert.equal(ball.vy, 0);
  snow.step(1 / 60);
  assert.ok(ball.y < y);
  snow.down(ball.x, ball.y);
  snow.move(ball.x + 20, ball.y + 30, 0.04);
  snow.up();
  assert.ok(ball.vx > 0 && ball.vy > 0);
  for (let i = 0; i < 180; i++) {
    snow.step(1 / 60);
    assert.ok(ball.y + ball.r <= snow.ceiling - 4 + 0.01);
    assert.ok(ball.x >= ball.r && ball.x <= snow.width - ball.r);
  }
});

test('manual near-overlapping drops make stable stacks; taps never add balls; three-ball figure melts', () => {
  const snow = createSnow(900);
  snow.ceiling = 200;
  const base = roll(snow, 60), middle = roll(snow, 330), top = roll(snow, 620);
  place(snow, middle, base);
  assert.equal(middle.supportId, base.id);
  const radius = middle.r;
  tap(snow, middle.x, middle.y);
  tap(snow, base.x, base.y);
  assert.equal(snow.balls.length, 3);
  assert.equal(middle.r, radius);
  place(snow, top, middle);
  assert.equal(top.supportId, middle.id);
  assert.equal(top.x, base.x);
  const stableY = top.y;
  advance(snow, 1);
  assert.ok(Math.abs(top.y - stableY) < 0.5);
  const before = snow.heights[Math.round(base.x)];
  const shoulder = snow.heights[Math.round(base.x + 20)];
  tap(snow, base.x, base.y);
  assert.equal(snow.balls.length, 0);
  assert.ok(snow.heights[Math.round(base.x)] > before);
  assert.ok(snow.heights[Math.round(base.x + 20)] > shoulder + 1);
});

test('top can be carried away and returned without changing other balls', () => {
  const snow = createSnow(900);
  const base = roll(snow, 60), middle = roll(snow, 330), top = roll(snow, 620);
  place(snow, middle, base);
  place(snow, top, middle);
  snow.down(top.x, top.y);
  snow.move(500, 130, 0.1);
  advance(snow, 0.2);
  snow.up();
  assert.equal(top.supportId, null);
  assert.equal(middle.supportId, base.id);
  advance(snow, 1);
  place(snow, top, middle);
  assert.equal(top.supportId, middle.id);
});

test('six manually stacked balls rise beyond the old scene; actual page ceiling still rejects overflow', () => {
  const snow = createSnow(2800);
  snow.ceiling = 400;
  const balls = Array.from({ length: 7 }, (_, i) => roll(snow, 50 + i * 350, 250));
  for (let i = 1; i < 6; i++) {
    place(snow, balls[i], balls[i - 1]);
    assert.equal(balls[i].supportId, balls[i - 1].id);
  }
  const top = balls[5], overflow = balls[6];
  assert.ok(top.y + top.r > 196);
  assert.ok(top.y + top.r <= snow.ceiling - 4);
  place(snow, overflow, top);
  advance(snow, 3);
  assert.equal(overflow.supportId, null);
  assert.ok(Math.abs(overflow.x - balls[0].x) > balls[0].r + overflow.r);
  assert.ok(overflow.y < 50 && overflow.grounded, 'overflow must fall instead of floating on collision correction');
  for (let i = 1; i < 6; i++) assert.equal(balls[i].supportId, balls[i - 1].id);
  for (const ball of balls) assert.ok(ball.y + ball.r <= snow.ceiling - 4 + 0.01);
  tap(snow, top.x, top.y);
  assert.deepEqual(snow.balls, [overflow]);
});

test('dropping a lower ball onto its own descendants never creates a support cycle', () => {
  const snow = createSnow(1600);
  snow.ceiling = 600;
  const balls = Array.from({ length: 5 }, (_, i) => roll(snow, 40 + i * 280));
  for (let i = 1; i < balls.length; i++) place(snow, balls[i], balls[i - 1]);
  const base = balls[0], top = balls.at(-1);
  snow.down(base.x, base.y);
  const y = top.y + top.r + base.r;
  snow.move(top.x, y, 0.1);
  snow.move(top.x, y, 0.1); // Release before a tick detaches the descendants.
  snow.up();
  advance(snow, 1);
  for (const ball of balls) {
    const visited = new Set();
    for (let item = ball; item; item = snow.balls.find(other => other.id === item.supportId)) {
      assert.ok(!visited.has(item.id), 'support chains must remain acyclic');
      visited.add(item.id);
    }
  }
});

test('full world recycles only a resting single on new rolling, never on taps', () => {
  const snow = createSnow(2800);
  const originals = [];
  for (let i = 0; i < 12; i++) originals.push(roll(snow, 40 + i * 180));
  place(snow, originals[1], originals[0]);
  place(snow, originals[2], originals[1]);
  assert.equal(snow.balls.length, 12);
  tap(snow, 2500, 8);
  tap(snow, originals[3].x, originals[3].y);
  assert.deepEqual(snow.balls, originals);
  const oldestSingle = originals[3];
  const before = snow.heights[Math.round(oldestSingle.x)];
  const added = roll(snow, 2500);
  assert.equal(snow.balls.length, 12);
  assert.ok(snow.balls.includes(added));
  assert.ok(!snow.balls.includes(oldestSingle));
  assert.ok(snow.heights[Math.round(oldestSingle.x)] > before);
  for (const ball of originals.slice(0, 3)) assert.ok(snow.balls.includes(ball));
});

test('cancel and resize keep rolled balls bounded', () => {
  const snow = createSnow(600);
  assert.equal(snow.down(100, 150), false);
  roll(snow, 70);
  const ball = snow.balls[0];
  snow.down(ball.x, ball.y);
  snow.move(250, 100, 0.02);
  snow.cancel();
  assert.equal(ball.vx, 0);
  assert.equal(ball.vy, 0);
  snow.resize(80);
  advance(snow, 1);
  assert.ok(Number.isFinite(ball.x) && Number.isFinite(ball.y));
  assert.ok(ball.x >= ball.r && ball.x <= 80 - ball.r);
  assert.equal(snow.heights.length, 81);
});


test('slow fall attaches at geometric contact instead of floating half a pixel above support', () => {
  const snow = createSnow(1200);
  snow.ceiling = 196;
  snow.heights.fill(5.8);
  const fixture = (id, y, r, supportId = null) => ({ id, x: 614, y, r, supportId, vx: 0, vy: 0, held: false, grounded: supportId === null });
  const base = fixture(1, 33.3, 27.5);
  const middle = fixture(2, 87.8, 27.5, 1);
  const top = fixture(3, 161, 25.675);
  top.grounded = false;
  snow.balls.push(base, middle, top);
  advance(snow, 2);
  assert.equal(top.supportId, middle.id);
  assert.ok(Math.abs(top.y - middle.y - middle.r - top.r + 0.5) < 0.01);
  assert.ok(top.y + top.r <= snow.ceiling - 4);
  tap(snow, top.x, top.y);
  assert.equal(snow.balls.length, 0);
});

test('only tapping one of exactly two figures passes its partner to the melt animation', () => {
  const snow = createSnow(800);
  const figure = (id, x) => [0, 1].map(i => ({
    id: id + i, x, y: 25 + 30 * i, r: 15, vx: 0, vy: 0,
    grounded: !i, supportId: i ? id : null, held: false
  }));
  const first = figure(1, 150), second = figure(3, 450);
  const loose = figure(5, 700)[0];
  snow.balls.push(...first, ...second, loose);
  const melts = [];
  snow.onParting = (stack, x) => melts.push([stack, x]);
  advance(snow, 1);
  snow.down(first[0].x, first[0].y);
  snow.cancel();
  assert.equal(melts.length, 0);
  tap(snow, first[1].x, first[1].y);
  assert.deepEqual(melts, [[second, 150]]);
  assert.deepEqual(snow.balls, [loose]);
});
