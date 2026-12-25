import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const source = await readFile(new URL('../js/shore-layout.js', import.meta.url), 'utf8');
const { layoutShore, assignWindows, blinkLine } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

const wide = [[244, 519], [802, 919]], phone = [[6, 80], [264, 337]];

test('the skyline stays the same between visits and fits its width', () => {
  for (const [width, clear] of [[343, phone], [945, wide], [600, [[250, 330]]], [500, []]]) {
    const a = layoutShore(width, clear), b = layoutShore(width, clear);
    assert.deepEqual(a.houses, b.houses);
    assert.deepEqual(a.marks, b.marks);
    assert.ok(a.houses.every(h => h.x >= 0 && h.x + h.w <= width && h.w > 0));
  }
});

test('a mosque stands at each end and phones keep both towers', () => {
  const names = layoutShore(945, wide).marks.map(m => m.name);
  assert.deepEqual(names, ['suleymaniye', 'galata', 'kizkulesi', 'ortakoy']);
  const small = layoutShore(343, phone).marks.map(m => m.name);
  assert.ok(small.includes('galata') && small.includes('kizkulesi'));
  const marks = layoutShore(945, wide).marks;
  for (let i = 1; i < marks.length; i++) {
    assert.ok(marks[i].x - marks[i].w / 2 >= marks[i - 1].x + marks[i - 1].w / 2 - .01);
  }
  assert.ok(marks[0].x - marks[0].w / 2 >= 244 - .01);
});

test('he keeps Galata, the visitor keeps the Maiden’s Tower, others get their own window', () => {
  const layout = layoutShore(945, wide);
  const seats = assignWindows(layout, wide, Array.from({ length: 12 }, (_, i) => `visitor-${i}`));
  assert.equal(new Set(seats.values()).size, 14);
  const at = name => layout.marks.find(m => m.name === name).x;
  assert.ok(Math.abs(seats.get('parzi').x - at('galata')) < 8);
  assert.ok(Math.abs(seats.get('you').x - at('kizkulesi')) < 8);
  const crowd = Array.from({ length: 128 }, (_, i) => String(i));
  assert.ok(assignWindows(layoutShore(343, phone), phone, crowd).size <= 130);
  assert.equal(assignWindows(layoutShore(500, []), [], ['a']).size, 0);
});

test('the crow names the country it knows', () => {
  assert.equal(blinkLine('JP', true), 'someone in japan blinked back.');
  assert.equal(blinkLine('NL', false), 'someone in the netherlands blinked.');
  assert.equal(blinkLine('', false), 'someone over there blinked.');
  assert.equal(blinkLine('TR', true, true), 'he blinked back.');
});
