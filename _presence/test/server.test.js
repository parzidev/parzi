import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import { WebSocket } from 'ws';
import { createPresenceServer } from '../server.js';

const pause = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));
async function setup(t, options) {
  const relay = createPresenceServer(options);
  relay.server.listen(0, '127.0.0.1');
  await once(relay.server, 'listening');
  t.after(() => relay.close());
  const url = `ws://127.0.0.1:${relay.server.address().port}`;
  return {
    url,
    async connect(origin = 'https://parzi.dev', headers = {}) {
      const socket = new WebSocket(`${url}/__parzi/presence`, { origin, headers });
      const messages = [];
      socket.on('message', (data) => messages.push(JSON.parse(data.toString())));
      await once(socket, 'open');
      return { socket, messages };
    },
  };
}
async function waitFor(predicate) {
  const deadline = Date.now() + 1_000;
  while (!predicate()) {
    if (Date.now() > deadline) assert.fail('Timed out waiting for relay');
    await pause(5);
  }
}

test('relays validated arrays to others only, supplies snapshots, and removes hidden/closed pointers', async (t) => {
  const relay = await setup(t);
  const a = await relay.connect();
  const b = await relay.connect('https://www.parzi.dev');
  a.socket.send(JSON.stringify([3, 0.25, 1, 'TR']));
  await waitFor(() => b.messages.length === 1);
  const [id, ...pointer] = b.messages[0];
  assert.match(id, /^[a-f0-9-]{36}$/);
  assert.deepEqual(pointer, [3, 0.25, 1, 'TR']);
  assert.deepEqual(a.messages, []);
  const c = await relay.connect();
  await waitFor(() => c.messages.length === 1);
  assert.deepEqual(c.messages, b.messages);
  a.socket.send('[]');
  await waitFor(() => b.messages.length === 2);
  assert.deepEqual(b.messages[1], [id]);
  a.socket.send('[0,0,0,""]');
  await waitFor(() => b.messages.length === 3);
  const closed = once(a.socket, 'close');
  a.socket.close();
  await closed;
  await waitFor(() => b.messages.length === 4);
  assert.deepEqual(b.messages[3], [id]);
  const d = await relay.connect();
  await pause();
  assert.deepEqual(d.messages, []);
});

test('drops malformed, oversized-shape, binary, and invalid pointer values', async (t) => {
  const relay = await setup(t);
  const a = await relay.connect();
  const b = await relay.connect();
  for (const value of ['{', '{}', 'null', '[0,0,0,"TR",1]', '[32,0,0,"TR"]', '[-1,0,0,"TR"]', '[1.5,0,0,"TR"]', '[0,-0.1,0,"TR"]', '[0,0,1.1,"TR"]', '[0,"0",0,"TR"]', '[0,0,0,"tr"]', '[0,0,0,"ZZ"]', '[0,0,0,1]', '[0,1e999,0,""]']) a.socket.send(value);
  a.socket.send(Buffer.from('[0,0,0,"TR"]'));
  await pause();
  assert.deepEqual(b.messages, []);
  a.socket.send('[31,1,0,""]');
  await waitFor(() => b.messages.length === 1);
  assert.deepEqual(b.messages[0].slice(1), [31, 1, 0, '']);
});

test('isolates local development from production and shares both local origins', async (t) => {
  const relay = await setup(t);
  const production = await relay.connect();
  const local = await relay.connect('http://localhost:8765');
  const loopback = await relay.connect('http://127.0.0.1:8765');
  local.socket.send('[0,0.5,0.5,"TR"]');
  await waitFor(() => loopback.messages.length === 1);
  production.socket.send('[0,0.1,0.1,"US"]');
  await pause();
  assert.deepEqual(production.messages, []);
  assert.deepEqual(local.messages, []);
  assert.equal(loopback.messages.length, 1);
  const lateProduction = await relay.connect();
  await waitFor(() => lateProduction.messages.length === 1);
  assert.equal(lateProduction.messages[0][4], 'US');
});

test('expires idle pointers and excludes them from late snapshots', async (t) => {
  const relay = await setup(t, { idleMs: 60, sweepMs: 5 });
  const a = await relay.connect();
  const b = await relay.connect();
  a.socket.send('[0,0,0,"TR"]');
  await waitFor(() => b.messages.length === 2);
  assert.deepEqual(b.messages[1], [b.messages[0][0]]);
  const c = await relay.connect();
  await pause();
  assert.deepEqual(c.messages, []);
});

test('rejects unapproved origins, paths, and full rooms', async (t) => {
  const relay = await setup(t, { maxRoomSize: 1 });
  async function rejected(path, origin, expected) {
    const socket = new WebSocket(`${relay.url}${path}`, { origin });
    socket.on('error', () => {});
    const [, response] = await once(socket, 'unexpected-response');
    assert.equal(response.statusCode, expected);
    response.resume();
    socket.terminate();
  }
  await rejected('/__parzi/presence', 'https://other.example', 403);
  await rejected('/__parzi/presence', undefined, 403);
  await rejected('/other', 'https://parzi.dev', 404);
  await relay.connect();
  await rejected('/__parzi/presence', 'https://www.parzi.dev', 503);
  await relay.connect('http://localhost:8765');
});

test('bounds message rate and frame size', async (t) => {
  const relay = await setup(t);
  const a = await relay.connect();
  const closed = once(a.socket, 'close');
  for (let i = 0; i < 50; i++) a.socket.send('[]');
  assert.equal((await closed)[0], 1008);
  const b = await relay.connect();
  const oversized = once(b.socket, 'close');
  b.socket.send(' '.repeat(129));
  assert.equal((await oversized)[0], 1009);
});

test('heartbeat removes clients that stop answering ping', async (t) => {
  const relay = await setup(t, { heartbeatMs: 20 });
  const socket = new WebSocket(`${relay.url}/__parzi/presence`, { origin: 'https://parzi.dev', autoPong: false });
  await once(socket, 'open');
  const closed = once(socket, 'close');
  assert.equal((await closed)[0], 1006);
});

test('owner status requires the trusted token digest and cannot be sent in pointer messages', async (t) => {
  const token = randomBytes(32).toString('base64url');
  const digest = createHash('sha256').update(token).digest('hex');
  const relay = await setup(t, { ownerSha256: digest });
  const observer = await relay.connect();
  const owner = await relay.connect('https://parzi.dev', { 'X-Parzi-Presence': token });
  await waitFor(() => owner.messages.length > 0);
  assert.deepEqual(owner.messages, [['self', 'parzi']]);
  assert.deepEqual(observer.messages, []);
  owner.socket.send('[0,0,0,"TR"]');
  await waitFor(() => observer.messages.length === 1);
  assert.match(observer.messages[0][0], /^parzi:[a-f0-9-]{36}$/);
  assert.equal(observer.messages[0].length, 5);
  const snapshot = await relay.connect();
  await waitFor(() => snapshot.messages.length === 1);
  assert.deepEqual(snapshot.messages[0], observer.messages[0]);
  const attacker = await relay.connect('https://parzi.dev', { Cookie: 'parzi_presence=' + token, 'X-Owner': 'parzi' });
  attacker.socket.send('[0,0,0,"TR","parzi"]');
  await pause();
  assert.equal(observer.messages.length, 1);
  attacker.socket.send('[0,0,0,"TR"]');
  await waitFor(() => observer.messages.length === 2);
  assert.match(observer.messages[1][0], /^[a-f0-9-]{36}$/);
  const local = await relay.connect('http://localhost:8765', { 'X-Parzi-Presence': token });
  local.socket.send('[0,0,0,"TR"]');
  const localObserver = await relay.connect('http://127.0.0.1:8765');
  await waitFor(() => localObserver.messages.length === 1);
  assert.deepEqual(local.messages, []);
  assert.match(localObserver.messages[0][0], /^[a-f0-9-]{36}$/);
  const secondOwner = await relay.connect('https://parzi.dev', { 'X-Parzi-Presence': token });
  secondOwner.socket.send('[0,0,0,"TR"]');
  await waitFor(() => observer.messages.length === 3);
  assert.notEqual(observer.messages[0][0], observer.messages[2][0]);
});

test('missing and invalid owner configuration fail closed', async (t) => {
  for (const ownerSha256 of ['', 'invalid', 'a'.repeat(63)]) {
    const relay = await setup(t, { ownerSha256 });
    const observer = await relay.connect();
    const peer = await relay.connect('https://parzi.dev', { 'X-Parzi-Presence': randomBytes(32).toString('base64url') });
    peer.socket.send('[0,0,0,"TR"]');
    await waitFor(() => observer.messages.length === 1);
    assert.match(observer.messages[0][0], /^[a-f0-9-]{36}$/);
  }
});

test('pairing sets a protected cookie and exposes only its fingerprint without granting ownership', async (t) => {
  const relay = await setup(t, { ownerSha256: '' });
  const response = await fetch(relay.url.replace('ws:', 'http:') + '/__parzi/presence?pair');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const cookie = response.headers.get('set-cookie');
  assert.match(cookie, /; Path=\/__parzi\/presence; Max-Age=31536000; Secure; HttpOnly; SameSite=Strict$/);
  assert.ok(!cookie.includes('Domain='));
  const token = cookie.split(';')[0].split('=')[1];
  assert.equal(Buffer.from(token, 'base64url').length, 32);
  const body = await response.text();
  const digest = createHash('sha256').update(token).digest('hex');
  assert.ok(body.includes(digest));
  assert.ok(!body.includes(token));
  assert.ok(!body.includes('Owner browser verified'));
  const again = await fetch(relay.url.replace('ws:', 'http:') + '/__parzi/presence?pair', { headers: { 'X-Parzi-Presence': token } });
  assert.equal(again.headers.get('set-cookie'), null);
  assert.ok((await again.text()).includes(digest));
  const cross = await fetch(relay.url.replace('ws:', 'http:') + '/__parzi/presence?pair', { headers: { 'Sec-Fetch-Site': 'cross-site', 'X-Parzi-Presence': token } });
  assert.equal(cross.status, 403);
  assert.equal(cross.headers.get('set-cookie'), null);
  const post = await fetch(relay.url.replace('ws:', 'http:') + '/__parzi/presence?pair', { method: 'POST' });
  assert.equal(post.status, 405);
});

test('pairing recognizes a configured owner without rotating the cookie', async (t) => {
  const token = randomBytes(32).toString('base64url');
  const relay = await setup(t, { ownerSha256: createHash('sha256').update(token).digest('hex') });
  const response = await fetch(relay.url.replace('ws:', 'http:') + '/__parzi/presence?pair', { headers: { 'X-Parzi-Presence': token } });
  assert.equal(response.headers.get('set-cookie'), null);
  assert.ok((await response.text()).includes('Owner browser verified'));
});
