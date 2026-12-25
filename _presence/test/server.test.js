import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import http from 'node:http';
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

async function whitelistSetup(t, handler, options = {}) {
  const logger = http.createServer(handler);
  logger.listen(0, '127.0.0.1');
  await once(logger, 'listening');
  t.after(() => new Promise(resolve => { logger.close(resolve); logger.closeAllConnections(); }));
  const token = randomBytes(32).toString('base64url');
  const key = 'a'.repeat(64);
  const relay = await setup(t, { ownerSha256: createHash('sha256').update(token).digest('hex'),
    ownerKey: key, loggerUrl: `http://127.0.0.1:${logger.address().port}/api/owner-whitelist`, ...options });
  return { ...relay, key, token, async call(action, origin = 'https://log.parzi.dev', headers = {}, path = '') {
    return fetch(relay.url.replace('ws:', 'http:') + '/__parzi/presence/whitelist' + path, {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'text/plain',
        'X-Parzi-Presence': token, 'X-Forwarded-For': '203.0.113.9, 172.18.0.2', ...headers }, body: action,
    });
  } };
}

test('whitelist authenticates, forwards only the internal key and address chain, and manages marker', async t => {
  const actions = [];
  const relay = await whitelistSetup(t, async (req, res) => {
    assert.equal(req.url, '/api/owner-whitelist');
    assert.equal(req.headers['x-parzi-owner-key'], 'a'.repeat(64));
    assert.equal(req.headers['x-forwarded-for'], '203.0.113.9, 172.18.0.2');
    for (const header of ['cookie', 'x-parzi-presence', 'origin']) assert.equal(req.headers[header], undefined);
    let body = ''; for await (const chunk of req) body += chunk;
    const { action } = JSON.parse(body); actions.push(action);
    res.end(JSON.stringify({ enabled: action !== 'disable', excluded: action !== 'disable', ip: '203.0.113.9', secret: 'omit' }));
  });
  const enabled = await relay.call('enable', undefined, { Cookie: 'parzi_log_sync=1; parzi_presence=secret' });
  assert.equal(enabled.status, 200);
  assert.equal(enabled.headers.get('cache-control'), 'no-store');
  assert.equal(enabled.headers.get('vary'), 'Origin');
  assert.equal(enabled.headers.get('access-control-allow-origin'), 'https://log.parzi.dev');
  assert.equal(enabled.headers.get('access-control-allow-credentials'), 'true');
  assert.deepEqual(enabled.headers.getSetCookie(), [
    'parzi_log_sync=1; Domain=parzi.dev; Path=/; Max-Age=31536000; Secure; SameSite=Strict',
    'parzi_presence=' + relay.token + '; Path=/__parzi/presence; Max-Age=31536000; Secure; HttpOnly; SameSite=Strict',
  ]);
  assert.deepEqual(await enabled.json(), { enabled: true, excluded: true, ip: '203.0.113.9' });
  for (const origin of ['https://parzi.dev', 'https://a.b.parzi.dev']) {
    const sync = await relay.call('sync', origin);
    assert.equal(sync.status, 200);
    assert.deepEqual(sync.headers.getSetCookie(), enabled.headers.getSetCookie());
    assert.equal(sync.headers.get('access-control-allow-origin'), origin);
    assert.deepEqual(await sync.json(), { enabled: true, excluded: true });
  }
  const status = await relay.call('status');
  assert.equal(status.status, 200);
  const disabled = await relay.call('disable');
  assert.match(disabled.headers.get('set-cookie'), /Max-Age=0/);
  assert.deepEqual(await disabled.json(), { enabled: false, excluded: false, ip: '203.0.113.9' });
  assert.deepEqual(actions, ['enable', 'sync', 'sync', 'status', 'disable']);
});

test('whitelist rejects invalid origins, actions, authentication, body and paths without upstream calls', async t => {
  let calls = 0;
  const relay = await whitelistSetup(t, (req, res) => { calls++; res.end('{}'); });
  for (const origin of ['', 'null', 'https://evilparzi.dev', 'https://parzi.dev.evil.test', 'https://parzi.dev:443',
    'http://parzi.dev', 'https://parzi.dev/', 'https://user@parzi.dev', 'https://.parzi.dev']) {
    assert.equal((await relay.call('sync', origin)).status, 403);
  }
  for (const action of ['status', 'enable', 'disable']) assert.equal((await relay.call(action, 'https://www.parzi.dev')).status, 403);
  assert.equal((await relay.call('status', undefined, { 'X-Parzi-Presence': '', Cookie: 'parzi_log_sync=1' })).status, 403);
  assert.equal((await relay.call('status', undefined, { 'Content-Type': 'application/json' })).status, 415);
  assert.equal((await relay.call('status', undefined, { 'X-Forwarded-For': '' })).status, 400);
  assert.equal((await relay.call('enable\n')).status, 400);
  assert.equal((await relay.call('x'.repeat(17))).status, 413);
  assert.equal((await relay.call('status', undefined, {}, '?x')).status, 404);
  assert.equal(calls, 0);
});

test('whitelist fails safely on malformed responses, unavailable configuration, and timeout', async t => {
  for (const mode of ['bad-json', 'bad-shape', 'reject', 'timeout', 'oversized', 'network']) {
    const relay = await whitelistSetup(t, (req, res) => {
      if (mode === 'timeout') return;
      if (mode === 'network') return req.socket.destroy();
      if (mode === 'reject') res.statusCode = 403;
      res.end(mode === 'bad-json' ? '{' : mode === 'oversized' ? 'x'.repeat(4097) : '{}');
    }, { loggerTimeoutMs: 30 });
    const response = await relay.call('enable');
    assert.equal(response.status, 502, mode);
    assert.equal(response.headers.get('set-cookie'), null);
    assert.deepEqual(await response.json(), {});
  }
  const relay = await whitelistSetup(t, () => assert.fail('Must not call logger'), { ownerKey: '' });
  assert.equal((await relay.call('enable')).status, 503);
});


test('production owner reconnect syncs each address without blocking cursors or forwarding credentials', async t => {
  const calls = [];
  const relay = await whitelistSetup(t, async (req, res) => {
    let body = ''; for await (const chunk of req) body += chunk;
    calls.push({ action: JSON.parse(body).action, forwarded: req.headers['x-forwarded-for'] });
    assert.equal(req.headers['x-parzi-owner-key'], 'a'.repeat(64));
    assert.equal(req.headers['x-parzi-presence'], undefined);
    assert.equal(req.headers.cookie, undefined);
    // Leave the request pending so cursor delivery proves sync does not block it.
  }, { loggerTimeoutMs: 100 });
  const observer = await relay.connect();
  for (const ip of ['203.0.113.8', '2001:db8::1']) {
    const owner = await relay.connect('https://parzi.dev', { 'X-Parzi-Presence': relay.token,
      'X-Forwarded-For': ip + ', 172.18.0.2', Cookie: 'parzi_presence=secret' });
    const pointers = observer.messages.filter(message => message.length === 5).length;
    owner.socket.send('[0,0,0,"TR"]');
    await waitFor(() => observer.messages.filter(message => message.length === 5).length > pointers);
    await waitFor(() => calls.length === (ip.includes(':') ? 2 : 1));
    owner.socket.close();
  }
  await pause(130);
  assert.deepEqual(calls, [
    { action: 'sync', forwarded: '203.0.113.8, 172.18.0.2' },
    { action: 'sync', forwarded: '2001:db8::1, 172.18.0.2' },
  ]);
});

test('guest, development owner, missing/invalid addresses or key never trigger websocket sync', async t => {
  let calls = 0;
  const relay = await whitelistSetup(t, () => { calls++; });
  await relay.connect('https://parzi.dev', { 'X-Forwarded-For': '203.0.113.9' });
  await relay.connect('http://localhost:8765', { 'X-Parzi-Presence': relay.token, 'X-Forwarded-For': '203.0.113.9' });
  for (const forwarded of ['', 'garbage', '203.0.113.9,', '203.0.113.9:443']) {
    await relay.connect('https://parzi.dev', { 'X-Parzi-Presence': relay.token, 'X-Forwarded-For': forwarded });
  }
  await relay.connect('https://parzi.dev', { 'X-Parzi-Presence': relay.token });
  const noKey = await whitelistSetup(t, () => { calls++; }, { ownerKey: '' });
  await noKey.connect('https://www.parzi.dev', { 'X-Parzi-Presence': noKey.token, 'X-Forwarded-For': '203.0.113.9' });
  await pause();
  assert.equal(calls, 0);
});


test('disabled sync never renews cookies or changes backend action', async t => {
  const relay = await whitelistSetup(t, async (req, res) => {
    let body = ''; for await (const chunk of req) body += chunk;
    assert.deepEqual(JSON.parse(body), { action: 'sync' });
    res.end(JSON.stringify({ enabled: false, excluded: false, ip: '203.0.113.9' }));
  });
  const response = await relay.call('sync');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('set-cookie'), null);
});

test('window lights are shared, blink, reach newcomers and go dark on close', async (t) => {
  const relay = await setup(t);
  const a = await relay.connect();
  const b = await relay.connect();
  for (const value of ['["glow",1]', '["light","ZZ"]', '["light"]', '["glow",2]', '["dark",1]', '["dark"]']) a.socket.send(value);
  await pause();
  assert.deepEqual(b.messages, []);
  a.socket.send('["light","JP"]');
  a.socket.send('["light","JP"]');
  a.socket.send('["glow",1]');
  await waitFor(() => b.messages.length === 2);
  const id = b.messages[0][0];
  assert.deepEqual(b.messages, [[id, 'light', 'JP'], [id, 'glow', 1]]);
  assert.deepEqual(a.messages, []);
  const c = await relay.connect();
  await waitFor(() => c.messages.length === 2);
  assert.deepEqual(c.messages, b.messages);
  a.socket.send('["glow",0]');
  await waitFor(() => b.messages.length === 3);
  a.socket.close();
  await waitFor(() => b.messages.length === 4);
  assert.deepEqual(b.messages.slice(2), [[id, 'glow', 0], [id, 'dark']]);
});
