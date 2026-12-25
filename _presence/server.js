import http from 'node:http';
import { isIP } from 'node:net';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';

const origins = new Map([
  ['https://parzi.dev', 'production'],
  ['https://www.parzi.dev', 'production'],
  ['http://127.0.0.1:8765', 'development'],
  ['http://localhost:8765', 'development'],
]);
const countries = new Set(('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW').split(' '));

function validPointer(value) {
  return Array.isArray(value) && value.length === 4
    && Number.isInteger(value[0]) && value[0] >= 0 && value[0] <= 31
    && typeof value[1] === 'number' && Number.isFinite(value[1]) && value[1] >= 0 && value[1] <= 1
    && typeof value[2] === 'number' && Number.isFinite(value[2]) && value[2] >= 0 && value[2] <= 1
    && (value[3] === '' || countries.has(value[3]));
}

// ['light', country] opens a window on the far bank, ['glow', 0|1] blinks it, ['dark'] closes it.
function validWindow(value) {
  if (!Array.isArray(value)) return false;
  if (value[0] === 'light') return value.length === 2 && (value[1] === '' || countries.has(value[1]));
  if (value[0] === 'glow') return value.length === 2 && (value[1] === 0 || value[1] === 1);
  return value[0] === 'dark' && value.length === 1;
}

export function createPresenceServer({ idleMs = 12_000, sweepMs = 1_000, heartbeatMs = 15_000, maxRoomSize = 128, ownerSha256 = process.env.PRESENCE_OWNER_SHA256, ownerKey = process.env.LOG_OWNER_KEY, loggerUrl = 'http://log-parzi:5000/api/owner-whitelist', loggerTimeoutMs = 3000 } = {}) {
  const fingerprint = token => createHash('sha256').update(token).digest('hex');
  const tokenFrom = request => {
    const value = request.headers['x-parzi-presence'];
    return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value)
      && Buffer.from(value, 'base64url').length === 32
      && Buffer.from(value, 'base64url').toString('base64url') === value ? value : null;
  };
  const trustedDigest = typeof ownerSha256 === 'string' && /^[a-f0-9]{64}$/.test(ownerSha256)
    ? Buffer.from(ownerSha256, 'hex') : null;
  const isOwner = token => !!token && !!trustedDigest
    && timingSafeEqual(Buffer.from(fingerprint(token), 'hex'), trustedDigest);
  const configuredKey = typeof ownerKey === 'string' && /^[a-f0-9]{64}$/i.test(ownerKey);
  const validForwarded = value => typeof value === 'string' && value.length <= 2048
    && value.split(',').every(address => isIP(address.trim()));
  const postWhitelist = (action, forwarded) => new Promise((resolve, reject) => {
    const payload = JSON.stringify({ action });
    const upstream = http.request(loggerUrl, { method: 'POST', headers: {
      'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload),
      'X-Parzi-Owner-Key': ownerKey, 'X-Forwarded-For': forwarded,
    } }, incoming => {
      let body = '';
      incoming.on('error', reject);
      incoming.on('data', chunk => {
        body += chunk.toString('utf8');
        if (Buffer.byteLength(body) > 4096) { reject(new Error('Response too large')); incoming.destroy(); upstream.destroy(); }
      });
      incoming.on('end', () => {
        try {
          if (incoming.statusCode !== 200) throw new Error('Upstream rejected');
          const value = JSON.parse(body);
          if (typeof value.enabled !== 'boolean' || typeof value.excluded !== 'boolean'
            || typeof value.ip !== 'string' || value.ip.length > 64) throw new Error('Invalid response');
          resolve({ enabled: value.enabled, excluded: value.excluded, ip: value.ip });
        } catch (error) { reject(error); }
      });
    });
    const timer = setTimeout(() => { reject(new Error('Timeout')); upstream.destroy(); }, loggerTimeoutMs);
    upstream.on('error', reject);
    upstream.on('close', () => clearTimeout(timer));
    upstream.end(payload);
  });

  const rooms = new Map([['production', new Set()], ['development', new Set()]]);
  const whitelist = async (request, response) => {
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
    const origin = request.headers.origin;
    const logOrigin = origin === 'https://log.parzi.dev';
    const syncOrigin = typeof origin === 'string'
      && /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*parzi\.dev$/.test(origin);
    const finish = (status, value = {}) => {
      response.writeHead(status, headers);
      response.end(JSON.stringify(value));
    };
    if (request.method !== 'POST') return finish(405);
    if (!syncOrigin) return finish(403);
    if (!/^text\/plain(?:\s*;\s*charset=utf-8)?$/i.test(request.headers['content-type'] || '')) return finish(415);
    const token = tokenFrom(request);
    if (!isOwner(token)) return finish(403);
    let action = '';
    try {
      for await (const chunk of request) {
        action += chunk.toString('utf8');
        if (Buffer.byteLength(action) > 16) { finish(413); return; }
      }
    } catch { if (!response.destroyed) finish(400); return; }
    if (!['status', 'sync', 'enable', 'disable'].includes(action)) return finish(400);
    if (!logOrigin && action !== 'sync') return finish(403);
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Credentials'] = 'true';
    if (!configuredKey) return finish(503);
    const forwarded = request.headers['x-forwarded-for'];
    if (!validForwarded(forwarded)) return finish(400);
    try {
      const result = await postWhitelist(action, forwarded);
      if ((action === 'enable' || action === 'sync') && result.enabled) headers['Set-Cookie'] = [
        'parzi_log_sync=1; Domain=parzi.dev; Path=/; Max-Age=31536000; Secure; SameSite=Strict',
        'parzi_presence=' + token + '; Path=/__parzi/presence; Max-Age=31536000; Secure; HttpOnly; SameSite=Strict',
      ];
      if (action === 'disable') headers['Set-Cookie'] = 'parzi_log_sync=; Domain=parzi.dev; Path=/; Max-Age=0; Secure; SameSite=Strict';
      if (!logOrigin) delete result.ip;
      finish(200, result);
    } catch { finish(502); }
  };
  const server = http.createServer((request, response) => {
    if (request.url === '/__parzi/presence/whitelist') {
      void whitelist(request, response);
      return;
    }
    if (request.url === '/__parzi/presence?pair') {
      const headers = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
        'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff' };
      if (request.method !== 'GET') {
        response.writeHead(405, { ...headers, Allow: 'GET' });
        response.end();
        return;
      }
      if (request.headers['sec-fetch-site'] === 'cross-site') {
        response.writeHead(403, headers);
        response.end();
        return;
      }
      let token = tokenFrom(request);
      if (!token) {
        token = randomBytes(32).toString('base64url');
        headers['Set-Cookie'] = 'parzi_presence=' + token
          + '; Path=/__parzi/presence; Max-Age=31536000; Secure; HttpOnly; SameSite=Strict';
      }
      response.writeHead(200, headers);
      response.end('<!doctype html><html lang="en"><meta charset="utf-8"><title>Browser pairing</title>'
        + '<p>' + (isOwner(token) ? 'Owner browser verified' : 'Browser fingerprint') + '</p>'
        + '<code id="fingerprint">' + fingerprint(token) + '</code></html>');
      return;
    }
    response.writeHead(request.url === '/healthz' ? 200 : 404, { 'Content-Type': 'text/plain' });
    response.end(request.url === '/healthz' ? 'ok' : '');
  });
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 128, perMessageDeflate: false });
  const send = (peer, message) => {
    if (peer.socket.readyState !== WebSocket.OPEN) return;
    if (peer.socket.bufferedAmount > 65_536) return peer.socket.terminate();
    peer.socket.send(typeof message === 'string' ? message : JSON.stringify(message));
  };
  const broadcast = (peer, value) => {
    const message = JSON.stringify(value);
    for (const other of peer.room) if (other !== peer) send(other, message);
  };
  const hide = (peer) => {
    if (!peer.pointer) return;
    peer.pointer = null;
    broadcast(peer, [peer.id]);
  };

  const darken = (peer) => {
    if (peer.window === null) return;
    peer.window = null;
    peer.glow = 0;
    broadcast(peer, [peer.id, 'dark']);
  };
  const updateWindow = (peer, [type, value]) => {
    if (type === 'dark') return darken(peer);
    const field = type === 'light' ? 'window' : 'glow';
    if ((type === 'glow' && peer.window === null) || peer[field] === value) return;
    peer[field] = value;
    broadcast(peer, [peer.id, type, value]);
  };

  server.on('upgrade', (request, socket, head) => {
    // Do not retain request headers or network addresses with a peer.
    const room = rooms.get(origins.get(request.headers.origin));
    const status = request.url !== '/__parzi/presence' ? 404 : !room ? 403
      : room.size >= maxRoomSize || sockets.clients.size >= 256 ? 503 : 0;
    if (status) {
      socket.end(`HTTP/1.1 ${status} Rejected\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
      return;
    }
    sockets.handleUpgrade(request, socket, head, (connection) => {
      const owner = origins.get(request.headers.origin) === 'production' && isOwner(tokenFrom(request));
      const peer = { socket: connection, room, id: (owner ? 'parzi:' : '') + randomUUID(), pointer: null, window: null, glow: 0, updated: 0, alive: true, tokens: 40, refill: Date.now() };
      room.add(peer);
      if (owner) {
        send(peer, ['self', 'parzi']);
        const forwarded = request.headers['x-forwarded-for'];
        if (configuredKey && validForwarded(forwarded)) void postWhitelist('sync', forwarded).catch(() => {});
      }
      const now = Date.now();
      for (const other of room) {
        if (other.pointer && now - other.updated < idleMs) send(peer, [other.id, ...other.pointer]);
        if (other.window !== null) send(peer, [other.id, 'light', other.window]);
        if (other.glow) send(peer, [other.id, 'glow', 1]);
      }
      connection.on('error', () => {});
      connection.on('pong', () => { peer.alive = true; });
      connection.on('message', (data, binary) => {
        const now = Date.now();
        peer.tokens = Math.min(40, peer.tokens + (now - peer.refill) * 0.03);
        peer.refill = now;
        if (peer.tokens < 1) return connection.close(1008, 'Rate limit');
        peer.tokens -= 1;
        if (binary) return;
        let value;
        try { value = JSON.parse(data.toString()); } catch { return; }
        if (Array.isArray(value) && value.length === 0) return hide(peer);
        if (validWindow(value)) return updateWindow(peer, value);
        if (!validPointer(value)) return;
        peer.pointer = value;
        peer.updated = now;
        broadcast(peer, [peer.id, ...value]);
      });
      connection.on('close', () => {
        room.delete(peer);
        hide(peer);
        darken(peer);
      });
    });
  });
  const expiry = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) for (const peer of room) {
      if (peer.pointer && now - peer.updated >= idleMs) hide(peer);
    }
  }, sweepMs);
  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) for (const peer of room) {
      if (!peer.alive) { peer.socket.terminate(); continue; }
      peer.alive = false;
      peer.socket.ping();
    }
  }, heartbeatMs);
  expiry.unref();
  heartbeat.unref();
  const close = () => new Promise((resolve, reject) => {
    clearInterval(expiry);
    clearInterval(heartbeat);
    for (const socket of sockets.clients) socket.terminate();
    sockets.close(() => server.close((error) => error ? reject(error) : resolve()));
  });
  return { server, close };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const relay = createPresenceServer();
  relay.server.listen(8080, '0.0.0.0');
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => { relay.close().catch(() => { process.exitCode = 1; }); });
}
