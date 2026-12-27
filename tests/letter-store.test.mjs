import test from 'node:test';
import assert from 'node:assert/strict';
import { OBS } from '../ml/physics.mjs';
import { createStore, recordProgress, downloadModel, readModel, validWord } from '../ml/store.mjs';

function checkpoint(generation = 0, word = 'Çağrı', challenge = false) {
  const shapes = [[OBS, 32], [32], [32, 2], [2]];
  const policy = { version: 1, obs: OBS, weights: shapes.map((shape) => Array(shape.reduce((a, b) => a * b, 1)).fill(0)), logStd: -1 };
  return { version: 1, word, challenge, generation, bestScore: 2, policy, current: structuredClone(policy), rng: 42,
    optimizer: [{ name: 'iter', shape: [], data: [generation * 4] }, ...(generation ? [...shapes, ...shapes].map((shape, i) => ({ name: `parameter${i % 4}/${i < 4 ? 'm' : 'v'}`, shape, data: Array(shape.reduce((a, b) => a * b, 1)).fill(0) })) : [])] };
}

test('validates Turkish mixed-case words', () => {
  for (const word of ['Çağrı', 'İıŞşÖöÜü', 'AbC']) assert(validWord(word));
  for (const word of ['', 'x'.repeat(13), 'two words', '<b>', 'é']) assert.equal(validWord(word), false);
});

test('serializes a real JSON Blob and rejects malformed or unbounded imports', async () => {
  const record = recordProgress(null, checkpoint(), 1);
  const blob = downloadModel(record);
  assert.equal(blob.type, 'application/json');
  assert.deepEqual(await readModel(blob), record);
  for (const mutate of [
    (r) => { r.checkpoint.current.weights[0] = []; },
    (r) => { r.history = []; },
    (r) => { r.snapshots[0].policy.logStd = 100; },
    (r) => { r.history[0].generation = 2; },
    (r) => { r.history = Array(241).fill(r.history[0]); },
  ]) {
    const envelope = JSON.parse(await blob.text());
    mutate(envelope.record);
    await assert.rejects(readModel(new Blob([JSON.stringify(envelope)])), /Invalid model/);
  }
  await assert.rejects(readModel(new Blob(['<html>'])));
  await assert.rejects(readModel({ size: 5 * 1024 * 1024, text() { throw Error('must not read'); } }));
});

test('progress is immutable, bounded, and retains initial and latest snapshots', () => {
  let record = recordProgress(null, checkpoint(), 0);
  const initial = structuredClone(record);
  for (let i = 1; i <= 260; i++) record = recordProgress(record, checkpoint(i), i);
  assert.equal(initial.history.length, 1);
  assert.equal(record.history.length, 240);
  assert.equal(record.snapshots.length, 12);
  for (const rows of [record.history, record.snapshots]) {
    assert.equal(rows[0].generation, 0);
    assert.equal(rows.at(-1).generation, 260);
    for (const [start, end] of [[52, 104], [104, 156], [156, 208]]) {
      assert(rows.some((row) => row.generation >= start && row.generation <= end), `missing middle sample in ${start}–${end}`);
    }
    assert(rows.slice(1).every((row, i) => row.generation - rows[i].generation <= 52));
  }
  assert.deepEqual(record.snapshots.at(-1).policy, record.checkpoint.current);
});

test('denied storage falls back to isolated records and preserves rapid call order', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: { open() { throw Error('denied'); } } });
  try {
    const store = createStore();
    const a = recordProgress(null, checkpoint(0, 'A'), 0);
    const b = recordProgress(null, checkpoint(0, 'Bi', true), 1);
    const first = store.save(a);
    const second = store.save(b);
    a.history[0].score = 100;
    await Promise.all([first, second]);
    assert.equal(store.available, false);
    assert.deepEqual(await store.last(), { word: 'Bi', challenge: true });
    assert.equal((await store.load('A', false)).history[0].score, 0);
    assert.equal(await store.load('A', true), null);
    await store.remove('Bi', true);
    assert.deepEqual(await store.last(), { word: 'A', challenge: false });
    await store.remove('A', false);
    assert.equal(await store.last(), null);
    assert.equal(await store.load('A', false), null);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'indexedDB', previous);
    else delete globalThis.indexedDB;
  }
});

 test('denied IndexedDB getter is safe and incompatible challenge is rejected', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, get() { throw Error('policy'); } });
  try {
    const store = createStore();
    assert.equal(store.available, false);
    assert.equal(await store.load('A', false), null);
    assert.equal(await store.last(), null);
    assert.throws(() => recordProgress(null, checkpoint(0, 'A', true), 1));
  } finally {
    if (previous) Object.defineProperty(globalThis, 'indexedDB', previous);
    else delete globalThis.indexedDB;
  }
});

test('equally spaced thinning retains score changes before identical plateaus', () => {
  let record = null;
  for (let i = 0; i <= 12; i++) record = recordProgress(record, checkpoint(i), i === 1 ? 1 : 0);
  assert(record.snapshots.some((row) => row.generation === 1));
  assert.equal(record.snapshots.length, 12);
});
