import test from 'node:test';
import assert from 'node:assert/strict';
import { renderFrame } from './scene.mjs';

const now = new Date('2026-12-15T23:58:59Z');

test('every frame has stable printable 76 by 21 geometry, including missing data', () => {
  for (const weather of [null, { temp: 5, wind: 4, code: 61 }]) {
    for (let tick = -1; tick <= 168; tick++) {
      const lines = renderFrame({ tick, now, weather, quote: '\u001b[31m\nhello\u00e7' });
      assert.equal(lines.length, 21);
      for (const line of lines) {
        assert.equal(line.length, 76);
        assert.match(line, /^[\x20-\x7e]+$/);
      }
    }
  }
});

test('Istanbul time crosses midnight and live figures render', () => {
  const lines = renderFrame({ now, stats: { cpu_percent: 13.4, ram_percent: 41, disk_percent: 20, uptime_seconds: 90060 } });
  assert.match(lines[3], /02:58:59/);
  assert.match(lines[20], /cpu 13%  ram 41%  disk 20%  up 1d 1h 1m/);
});

test('rain follows WMO data, ferry moves, crow speaks only after landing, loop repeats', () => {
  const input = { now, quote: 'oh. it was waiting for enter.' };
  const first = renderFrame({ ...input, tick: 0 });
  const landed = renderFrame({ ...input, tick: 30 });
  assert.notDeepEqual(first.slice(11, 18), landed.slice(11, 18));
  assert.equal(first[18].trim(), '');
  assert.match(landed[18], /crow: "oh\. it was waiting for enter\."/);
  assert.match(landed[4], /\(_>/);
  assert.deepEqual(first, renderFrame({ ...input, tick: 84 }));
  assert.deepEqual(first, renderFrame({ ...input, tick: 0, weather: { code: 0 } }).map((line, i) => i === 3 ? first[3] : line));
  assert.notDeepEqual(first.slice(5, 11), renderFrame({ ...input, tick: 0, weather: { code: 61 } }).slice(5, 11));
});

test('hull and wake survive both bob positions throughout the loop', () => {
  for (let tick = 0; tick < 84; tick++) {
    const frame = renderFrame({ tick, now });
    const bob = tick % 24 < 12 ? 0 : 1;
    assert.match(frame[15 + bob], /\\_________________________\//);
    assert.match(frame[16 + bob], /~ ~~~  ~~~~~~  ~~~~~~~~~~~~~~~~~/);
  }
});

test('tower and minaret axes remain connected and flight stays above roofs', () => {
  for (let tick = 0; tick < 84; tick++) {
    const frame = renderFrame({ tick, now });
    assert.equal(frame[5][16], '|');
    assert.equal(frame[6].slice(15, 18), '/^\\');
    assert.equal(frame[7].slice(14, 19), '/___\\');
    for (const x of [49, 63]) {
      assert.equal(frame[6][x], 'i');
      for (const y of [7, 8, 9]) assert.equal(frame[y][x], '|');
    }
    if (tick < 20) assert.match(frame[4], /o/);
  }
});

test('reflection holds for three frames and shifts at most one column', () => {
  const reflection = tick => renderFrame({ tick, now })[17];
  // The first twelve frames have their wake on row 16, leaving row 17 unobscured.
  for (let tick = 0; tick < 11; tick++) {
    const before = reflection(tick);
    const after = reflection(tick + 1);
    if ((tick + 1) % 3) assert.equal(before, after);
    else assert.ok(Math.abs(before.indexOf('.') - after.indexOf('.')) <= 1);
  }
});
