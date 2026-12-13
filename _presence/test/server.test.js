import assert from 'node:assert/strict';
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
    async connect(origin = 'https://parzi.dev') {
      const socket = new WebSocket(`${url}/__parzi/presence`, { origin });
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
