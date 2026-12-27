import { validCheckpoint, validPolicy } from './learning.mjs';

const FORMAT = 'parzival-letter-model';
const MAX_BYTES = 4 * 1024 * 1024;
export const validWord = (word) => typeof word === 'string' && /^[a-zA-ZÇçĞğİıŞşÖöÜü]{1,12}$/u.test(word);
const copy = (value) => JSON.parse(JSON.stringify(value));
const key = (word, challenge) => JSON.stringify([word, challenge]);
const validScore = (score) => Number.isFinite(score) && Math.abs(score) <= 1e6;

function checked(record, clone = true) {
  try {
    const c = record?.checkpoint;
    if (!validCheckpoint(c) || !validWord(c.word) || (c.challenge && !/[iİ]/u.test(c.word))) throw Error();
    for (const [rows, limit, policies] of [[record.history, 240, false], [record.snapshots, 12, true]]) {
      if (!Array.isArray(rows) || !rows.length || rows.length > limit) throw Error();
      let previous = -1;
      for (const row of rows) {
        if (!Number.isInteger(row.generation) || row.generation <= previous || row.generation > c.generation || !validScore(row.score) || (policies && !validPolicy(row.policy))) throw Error();
        previous = row.generation;
      }
      if (previous !== c.generation) throw Error();
    }
    if (record.history[0].generation !== record.snapshots[0].generation) throw Error();
    if (record.history.at(-1).score !== record.snapshots.at(-1).score || JSON.stringify(record.snapshots.at(-1).policy) !== JSON.stringify(c.current)) throw Error();
    if (!clone) return record;
    const serialized = JSON.stringify({ checkpoint: c, history: record.history, snapshots: record.snapshots });
    if (serialized.length > MAX_BYTES) throw Error();
    return JSON.parse(serialized);
  } catch { throw Error('Invalid model file'); }
}

function sparse(rows, limit) {
  if (rows.length <= limit) return rows;
  const retained = rows.slice();
  // Remove the least isolated interior sample, keeping coverage of actual generations.
  while (retained.length > limit) {
    let remove = 1;
    let smallestSpan = Infinity;
    let smallestChange = Infinity;
    for (let i = 1; i < retained.length - 1; i++) {
      const before = retained[i - 1], row = retained[i], after = retained[i + 1];
      const span = after.generation - before.generation;
      const change = Math.abs(row.score - before.score) + Math.abs(after.score - row.score);
      if (span < smallestSpan || (span === smallestSpan && change < smallestChange)) {
        remove = i;
        smallestSpan = span;
        smallestChange = change;
      }
    }
    retained.splice(remove, 1);
  }
  return retained;
}

export function recordProgress(record, checkpoint, score) {
  if (!validCheckpoint(checkpoint) || !validScore(score)) throw Error('Invalid training progress');
  const previous = record ? checked(record, false) : null;
  if (previous && (previous.checkpoint.word !== checkpoint.word || previous.checkpoint.challenge !== checkpoint.challenge || previous.checkpoint.generation > checkpoint.generation)) throw Error('Mismatched training progress');
  const generation = checkpoint.generation;
  return checked({
    checkpoint,
    history: sparse([...(previous?.history ?? []).filter((r) => r.generation < generation), { generation, score }], 240),
    snapshots: sparse([...(previous?.snapshots ?? []).filter((r) => r.generation < generation), { generation, score, policy: checkpoint.current }], 12),
  });
}

export function downloadModel(record) {
  return new Blob([JSON.stringify({ format: FORMAT, version: 1, record: checked(record) })], { type: 'application/json' });
}

export async function readModel(file) {
  if (!file || !Number.isFinite(file.size) || file.size < 1 || file.size > MAX_BYTES || typeof file.text !== 'function') throw Error('Invalid model file');
  try {
    const text = await file.text();
    if (text.length > MAX_BYTES) throw Error();
    const value = JSON.parse(text);
    if (value.format !== FORMAT || value.version !== 1) throw Error();
    return checked(value.record);
  } catch { throw Error('Invalid model file'); }
}

export function createStore() {
  let available = false;
  let indexedDB;
  try { indexedDB = globalThis.indexedDB; available = !!indexedDB; } catch { /* Storage policy can deny even property access. */ }
  let database;
  let opening;
  let queue = Promise.resolve();
  const memory = new Map();
  let recent = null;
  async function recency() {
    if (recent === null) {
      const stored = await transact(['meta'], 'readonly', (tx) => tx.objectStore('meta').get('recent'));
      recent = Array.isArray(stored) ? stored.filter((v) => validWord(v?.word) && typeof v.challenge === 'boolean') : [];
    }
    return recent;
  }
  function enqueue(action) {
    const task = queue.then(action);
    queue = task.catch(() => {});
    return task;
  }
  function disable() { available = false; database?.close(); database = null; }
  async function db() {
    if (!available) return null;
    if (!opening) opening = new Promise((resolve) => {
      try {
        const request = indexedDB.open('parzival-letter-models', 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore('models');
          request.result.createObjectStore('meta');
        };
        request.onerror = request.onblocked = () => { disable(); resolve(null); };
        request.onsuccess = () => {
          if (!available) { request.result.close(); resolve(null); return; }
          database = request.result;
          database.onversionchange = () => disable();
          resolve(database);
        };
      } catch { disable(); resolve(null); }
    });
    return opening;
  }
  async function transact(stores, mode, action) {
    const connection = await db();
    if (!connection || !available) return null;
    try {
      return await new Promise((resolve, reject) => {
        const tx = connection.transaction(stores, mode);
        let request;
        try { request = action(tx); } catch (error) { tx.abort(); reject(error); return; }
        tx.oncomplete = () => resolve(request?.result ?? null);
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
    } catch { disable(); return null; }
  }
  return {
    get available() { return available; },
    load(word, challenge) {
      return enqueue(async () => {
        if (!validWord(word) || typeof challenge !== 'boolean') return null;
        const id = key(word, challenge);
        if (memory.has(id)) return copy(memory.get(id));
        const record = await transact(['models'], 'readonly', (tx) => tx.objectStore('models').get(id));
        try { return record ? checked(record) : null; } catch { return null; }
      });
    },
    save(record) {
      // Capture now: callers may switch modes or mutate their record before IDB opens.
      const value = checked(record);
      return enqueue(async () => {
        const { word, challenge } = value.checkpoint;
        const id = key(word, challenge);
        await recency();
        memory.set(id, value);
        recent = [...recent.filter((v) => key(v.word, v.challenge) !== id), { word, challenge }];
        await transact(['models', 'meta'], 'readwrite', (tx) => {
          tx.objectStore('models').put(value, id);
          tx.objectStore('meta').put(recent, 'recent');
        });
      });
    },
    remove(word, challenge) {
      return enqueue(async () => {
        const id = key(word, challenge);
        memory.set(id, null);
        await recency();
        recent = recent.filter((v) => key(v.word, v.challenge) !== id);
        await transact(['models', 'meta'], 'readwrite', (tx) => {
          tx.objectStore('models').delete(id);
          tx.objectStore('meta').put(recent, 'recent');
        });
      });
    },
    last() {
      return enqueue(async () => {
        const value = (await recency()).at(-1);
        return validWord(value?.word) && typeof value.challenge === 'boolean' ? { word: value.word, challenge: value.challenge } : null;
      });
    },
  };
}
