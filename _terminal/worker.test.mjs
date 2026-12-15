import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

const request = (path = '/', host = 'localhost', options = {}) => new Request(`https://${host}${path}`, {
  headers: { 'User-Agent': 'curl/8.7.1' }, ...options,
});
const env = { TERMINAL_LOG: 'off' };

test('routing preserves original browser, HTML, path, and method requests on parzi.dev', async () => {
  const original = globalThis.fetch;
  const seen = [];
  globalThis.fetch = async req => { seen.push(req); return new Response('github'); };
  try {
    const requests = [
      request('/', 'parzi.dev', { headers: { 'User-Agent': 'Mozilla/5' } }),
      request('/', 'parzi.dev', { headers: { 'User-Agent': 'curl/8', Accept: 'text/html' } }),
      request('/api?a=b', 'parzi.dev'),
      request('/', 'parzi.dev', { method: 'POST', body: 'original' }),
    ];
    for (const req of requests) assert.equal(await (await worker.fetch(req, env)).text(), 'github');
    assert.deepEqual(seen, requests);
    assert.equal((await worker.fetch(request('/other'), env)).status, 404);
    assert.equal((await worker.fetch(request('/', 'other.workers.dev'), env)).status, 404);
    assert.equal((await worker.fetch(request('/', 'evil.test'), env)).status, 404);
  } finally { globalThis.fetch = original; }
});

test('plain snapshot is printable CRLF with an existing crow quote; logger has no client data', async () => {
  const original = globalThis.fetch;
  const calls = [], tasks = [];
  globalThis.fetch = async (...args) => {
    calls.push(args);
    return Response.json(String(args[0]).includes('open-meteo')
      ? { current: { temperature_2m: 19, weather_code: 0, wind_speed_10m: 1 } } : {});
  };
  try {
    const response = await worker.fetch(request('/?plain=1&secret=no', 'parzi-terminal.example.workers.dev'), {}, { waitUntil: task => tasks.push(task) });
    const text = await response.text();
    assert.match(text, /\r\n/);
    assert.doesNotMatch(text, /[^\x20-\x7e\r\n]/);
    assert.match(text, /git checkout yesterday|when did the rain stop|waiting for enter|build finished twelve|took the aerial|took out two cups/);
    assert.equal(response.headers.get('cache-control'), 'no-store, no-transform');
    await Promise.all(tasks);
    assert.match(text, /19 C/);
    const log = calls.filter(call => String(call[0]).includes('log.parzi.dev'));
    assert.equal(log.length, 1);
    assert.deepEqual(JSON.parse(log[0][1].body), {
      event: 'web_page_view', ref: 'parzi-terminal', page_url: 'https://parzi.dev/',
    });
    assert.deepEqual(log[0][1].headers, { 'Content-Type': 'text/plain' });
  } finally { globalThis.fetch = original; }
});

test('84 frames end automatically at 14 seconds, updates own rows, and stops polling', async () => {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(url);
    return Response.json(String(url).includes('open-meteo')
      ? { current: { temperature_2m: 14, weather_code: 0, wind_speed_10m: 2 } }
      : { cpu: { usage: 20 } });
  };
  try {
    const start = Date.now();
    const response = await worker.fetch(request(), env);
    const reader = response.body.getReader();
    let frames = 0, text = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      frames++;
      const chunk = new TextDecoder().decode(value);
      if (frames > 1 && chunk) assert.ok(chunk.endsWith('\x1b[1A\r\n'));
      text += chunk;
    }
    assert.equal(frames, 84);
    assert.ok(Date.now() - start >= 13900);
    assert.match(text, /14 C/);
    assert.doesNotMatch(text, /\x1b\[(?:2J|H|\?25)|\x1b\]/);
    for (const match of text.matchAll(/\x1b\[(\d+)[AB]/g)) assert.ok(Number(match[1]) <= 21);
    assert.doesNotMatch(text.replace(/\r\n/g, ''), /\n/);
    assert.equal(calls.filter(url => String(url).includes('open-meteo')).length, 1);
    const count = calls.length;
    await new Promise(resolve => setTimeout(resolve, 200));
    assert.equal(calls.length, count);
    assert.ok(calls.filter(url => String(url).includes('dashboard')).length >= 3);
  } finally { globalThis.fetch = original; }
});

test('cancelling stops pending network work and further polling', async () => {
  const original = globalThis.fetch;
  const signals = [];
  globalThis.fetch = (_, options) => new Promise((resolve, reject) => {
    signals.push(options.signal);
    options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  });
  try {
    const response = await worker.fetch(request(), env);
    const reader = response.body.getReader();
    await reader.read();
    await reader.cancel();
    assert.ok(signals.length > 0);
    assert.ok(signals.every(signal => signal.aborted));
  } finally { globalThis.fetch = original; }
});


test('failed cache reads and writes do not suppress fresh weather', async () => {
  const original = globalThis.fetch, originalCaches = globalThis.caches;
  globalThis.caches = { default: {
    match: async () => { throw new Error('cache unavailable'); },
    put: async () => { throw new Error('cache unavailable'); },
  } };
  globalThis.fetch = async url => Response.json(String(url).includes('open-meteo')
    ? { current: { temperature_2m: 22, weather_code: 0, wind_speed_10m: 1 } } : {});
  try {
    const tasks = [];
    const response = await worker.fetch(request('/?plain=1'), env, { waitUntil: task => tasks.push(task) });
    assert.match(await response.text(), /22 C/);
    await Promise.all(tasks);
  } finally { globalThis.fetch = original; globalThis.caches = originalCaches; }
});

test('plain fallback completes when both upstreams time out', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (_, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('timeout')), { once: true });
  });
  try {
    const start = Date.now();
    const response = await worker.fetch(request('/?plain=1'), env);
    assert.match(await response.text(), /weather --/);
    assert.ok(Date.now() - start < 2500);
  } finally { globalThis.fetch = original; }
});
