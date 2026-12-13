import http from 'node:http';
import { randomUUID } from 'node:crypto';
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

export function createPresenceServer({ idleMs = 12_000, sweepMs = 1_000, heartbeatMs = 15_000, maxRoomSize = 128 } = {}) {
  const rooms = new Map([['production', new Set()], ['development', new Set()]]);
  const server = http.createServer((request, response) => {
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
      const peer = { socket: connection, room, id: randomUUID(), pointer: null, updated: 0, alive: true, tokens: 40, refill: Date.now() };
      room.add(peer);
      const now = Date.now();
      for (const other of room) {
        if (other.pointer && now - other.updated < idleMs) send(peer, [other.id, ...other.pointer]);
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
        if (!validPointer(value)) return;
        peer.pointer = value;
        peer.updated = now;
        broadcast(peer, [peer.id, ...value]);
      });
      connection.on('close', () => {
        room.delete(peer);
        hide(peer);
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
