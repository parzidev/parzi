import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../js/wanderer.js', import.meta.url), 'utf8');
const helper = source.match(/    function stepSpriteFrame\(from, target, steps\) \{[\s\S]*?\n    \}/)?.[0];
assert.ok(helper, 'sprite frame transition helper exists');
const step = vm.runInNewContext(`(${helper.trim()})`);

test('approach moves through adjacent flight poses and reaches landing pose', () => {
    let frame = 17;
    const observed = [frame];
    for (let i = 0; i < 7; i++) observed.push(frame = step(frame, 10, 1));
    for (let i = 0; i < 10; i++) observed.push(frame = step(frame, 0, 1));
    assert.deepEqual(observed, [17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
    assert.equal(step(31, 0, 1), 0);
    assert.equal(step(10, 0, 0), 10);
});
