import { WATER, WINDS, HEIGHTS, LIMIT_WIND, INPUTS, HIDDEN, OUTPUTS } from './flight.mjs?v=7';

const SENSES = ['far across', 'far down', 'near across', 'near down', 'drift', 'fall', 'lean', 'wind'];
const AMBER = '224,160,72', ROSE = '205,100,82';
const palette = () => {
  const style = getComputedStyle(document.documentElement);
  return { ink: style.getPropertyValue('--ink').trim(), paper: style.getPropertyValue('--bg').trim(),
    dark: document.documentElement.dataset.theme === 'dark' };
};
function fit(canvas) {
  const ratio = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
  const pw = Math.round(w * ratio), ph = Math.round(h * ratio);
  if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
  const c = canvas.getContext('2d');
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, h);
  c.lineCap = c.lineJoin = 'round';
  return { c, w, h };
}
// The first crow down keeps the funnel. The rest find room on the roof.
const SEATS = [[121.5, 14], [152, 34], [92, 34], [196, 23], [50, 34], [170, 34], [78, 34], [212, 23], [106, 34], [38, 34]];
const seeded = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

export function createScene(canvas, redraw) {
  const flight = new Image(), perch = new Image(), tinted = new Map();
  const ready = new Set();
  flight.src = '../images/crow-flight-32.png';
  perch.src = '../images/crow-perch-8.png';
  // Copying an image that is loaded but not decoded yet can leave an empty copy.
  for (const image of [flight, perch]) image.decode().then(() => { ready.add(image); redraw(); }).catch(() => {});
  let view = { s: 16, ox: 0, oy: 0 };
  // Black feathers need lifting off a black page.
  function sprite(image, dark) {
    if (!dark) return image;
    if (!tinted.has(image)) {
      const layer = document.createElement('canvas');
      layer.width = image.naturalWidth; layer.height = image.naturalHeight;
      const c = layer.getContext('2d', { willReadFrequently: true });
      c.drawImage(image, 0, 0);
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(214,214,220,.36)';
      c.fillRect(0, 0, layer.width, layer.height);
      tinted.set(image, layer);
    }
    return tinted.get(image);
  }
  function ferry(c, ink, paper, night) {
    const line = (points, alpha = 1, weight = .8) => {
      c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
      c.globalAlpha = alpha; c.strokeStyle = ink; c.lineWidth = weight; c.stroke();
    };
    const path = (d, fill, alpha = 1, weight = .8) => {
      const p = new Path2D(d); c.globalAlpha = alpha;
      if (fill) { c.fillStyle = fill; c.fill(p); }
      if (weight) { c.strokeStyle = ink; c.lineWidth = weight; c.stroke(p); }
    };
    path('M9 72Q114 78 257 69L277 63 266 82Q254 92 229 94L37 94Q18 91 9 72Z', paper, 1, 1.1);
    path('M27 71V53H242L250 70Z', paper); path('M37 51 39 35H222L233 51Z', paper);
    path('M22 52Q132 54 246 51V54L22 55Z', paper); path('M34 34H224L230 37H33Z', paper);
    path('M180 33V23H211L221 33Z', paper); path('M176 23H213L216 25H176Z', paper);
    for (let i = 0; i < 16; i++) path(`M${38 + i * 12.5} 58h7v9h-7Z`, night && i % 4 !== 1 ? '#bf9b64' : ink, night && i % 4 !== 1 ? .68 : .18, .5);
    for (let x = 49; x < 215; x += 13) path(`M${x} 40h8v8h-8Z`, night ? '#bd9c69' : ink, night ? .58 : .13, .5);
    for (const y of [49, 69]) { line([[29, y - 4], [238, y - 4]], .55, .5); for (let x = 30; x < 240; x += 5) line([[x, y - 4], [x, y]], .4, .45); }
    path('M115 34 113 15H130L134 34Z', paper, 1, .9); path('M112 14H131L132 19H113Z', ink, .85, .5); path('M114 22H132L133 27H115Z', ink, .55, 0);
    line([[69, 34], [69, 3]], .85); line([[69, 9], [37, 34]], .4, .5); line([[202, 23], [202, 5]], .8); line([[202, 8], [235, 51]], .4, .5);
    path('M70 4Q75 2 81 5V11Q75 8 70 10Z', '#994b49', .9, 0);
    for (const x of [57, 97, 159, 217]) { c.beginPath(); c.arc(x, 52, 3, 0, 7); c.globalAlpha = 1; c.fillStyle = paper; c.fill(); c.strokeStyle = ink; c.lineWidth = .8; c.stroke(); }
  }
  function crow(c, { f, wing, seat, sat }, boat, tilt, size, dark) {
    const landed = f.result === 'landed', image = landed ? perch : flight;
    if (!ready.has(image)) return;
    const facing = f.facing;
    let x = view.ox + f.x * view.s, y = view.oy - f.y * view.s;
    if (landed) {
      const k = view.s * 24 / 286, hop = Math.min(1, Math.max(0, sat * 2 - .5)), [sx, sy] = SEATS[seat];
      const dx = (sx - 121.5) * k * hop, dy = (sy - 14) * k * hop;
      x = view.ox + boat.px * view.s + dx * Math.cos(tilt) - dy * Math.sin(tilt);
      y = view.oy - boat.py * view.s + dx * Math.sin(tilt) + dy * Math.cos(tilt) - (seat ? Math.sin(hop * Math.PI) * 26 : 0);
    }
    c.save();
    c.translate(x, y);
    c.globalAlpha = f.result && !landed ? .25 : 1;
    if (landed) {
      c.scale(facing * size / 443, size / 443);
      c.drawImage(sprite(image, dark), 0, 533, 443, 353, -272, -290, 443, 353);
    } else {
      const frame = Math.floor(wing) % 32, col = frame % 8, row = Math.floor(frame / 8);
      const middle = [188, 377, 561, 761][row], cell = 221.75;
      // The drawn rows sit close together, so each frame stops before its neighbours.
      const edge = [0, 270, 480, col < 4 ? 660 : 630, 887], top = edge[row], tall = edge[row + 1] - top;
      c.rotate(f.lean * .62);
      c.scale(facing * size / cell, size / cell);
      c.drawImage(sprite(image, dark), col * cell, top, cell - 1, tall, -cell / 2, top - middle, cell - 1, tall);
    }
    c.restore();
  }
  return {
    toWorld(px, py) { return { x: (px - view.ox) / view.s, y: (view.oy - py) / view.s }; },
    draw(boat, birds, { marks, clock, waiting }) {
      const { c, w, h } = fit(canvas), { ink, paper, dark } = palette();
      const s = Math.min(w / 40, h / 28);
      view = { s, ox: w / 2, oy: h - s * 9.4 };
      const X = x => view.ox + x * s, Y = y => view.oy - y * s, sea = Math.min(1, Math.abs(boat.wind) / 20);
      const tilt = Math.sin(boat.time * 1.1 + boat.phase) * .035 * sea, lead = birds[0].f;
      const size = birds.length > 3 ? Math.max(38, s * 2.8) : Math.max(54, s * 3.6);
      // Wind is drawn as long as it is strong.
      const strokes = Math.round(Math.abs(boat.wind) * 1.5);
      c.strokeStyle = ink;
      for (let i = 0; i < strokes; i++) {
        const length = 18 + Math.abs(boat.wind) * (1.4 + seeded(i));
        const span = w + length * 2;
        const x = ((seeded(i + 50) * span + clock * boat.wind * (9 + 5 * seeded(i + 9))) % span + span) % span - length;
        const y = 12 + seeded(i + 90) * (Y(WATER) - 24);
        c.globalAlpha = .1 + .14 * seeded(i + 130); c.lineWidth = .8;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + length / 2, y - 3, x + length, y); c.stroke();
      }
      // Where earlier tries ended.
      marks.forEach((m, i) => {
        c.globalAlpha = .16 + .5 * (i + 1) / marks.length;
        const x = X(m.x), y = Y(Math.max(WATER, m.y));
        if (m.landed) { c.fillStyle = `rgb(${AMBER})`; c.beginPath(); c.arc(x, y - 2, 2.4, 0, 7); c.fill(); return; }
        c.strokeStyle = `rgb(${ROSE})`; c.lineWidth = 1.3;
        c.beginPath(); c.moveTo(x - 4, y - 4); c.lineTo(x + 4, y + 4); c.moveTo(x + 4, y - 4); c.lineTo(x - 4, y + 4); c.stroke();
      });
      const k = s * 24 / 286;
      c.save();
      c.translate(X(boat.px), Y(boat.py));
      c.rotate(tilt);
      c.scale(k, k); c.translate(-121.5, -14);
      ferry(c, ink, paper, dark);
      c.restore();
      const surface = x => Y(WATER + .5) + (1.5 + 9 * sea) * (.7 * Math.sin(x / 52 + clock * 1.5) + .3 * Math.sin(x / 21 - clock * 2.1));
      c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w + 6; x += 6) c.lineTo(x, surface(x));
      c.lineTo(w, h); c.closePath(); c.globalAlpha = .9; c.fillStyle = paper; c.fill();
      c.beginPath();
      for (let x = 0; x <= w + 6; x += 6) x ? c.lineTo(x, surface(x)) : c.moveTo(x, surface(x));
      c.globalAlpha = .7; c.strokeStyle = ink; c.lineWidth = .9; c.stroke();
      for (let i = 0; i < 46; i++) {
        const x = seeded(i + 200) * w, y = surface(x) + 6 + seeded(i + 260) * (h - Y(WATER));
        c.globalAlpha = .12 + .2 * seeded(i + 300);
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 6 + seeded(i + 340) * 24, y); c.stroke();
      }
      birds.forEach(({ trail }, i) => {
        if (trail.length < 2) return;
        c.beginPath(); trail.forEach((p, i) => i ? c.lineTo(X(p.x), Y(p.y)) : c.moveTo(X(p.x), Y(p.y)));
        c.globalAlpha = i ? .25 : .55; c.strokeStyle = `rgb(${AMBER})`; c.lineWidth = 1.2; c.setLineDash([2, 5]); c.stroke(); c.setLineDash([]);
      });
      for (let i = birds.length - 1; i >= 0; i--) crow(c, birds[i], boat, tilt, size, dark);
      if (waiting) {
        c.globalAlpha = .7; c.strokeStyle = ink; c.lineWidth = .8; c.setLineDash([3, 4]);
        c.beginPath(); c.arc(X(lead.x), Y(lead.y), Math.max(34, s * 2.3) * (birds.length > 3 ? 1.7 : 1), 0, 7); c.stroke(); c.setLineDash([]);
      }
      c.globalAlpha = 1;
    }
  };
}

// The exam as a picture: wind across, starting height down.
export function drawEdge(canvas, map, here) {
  const { c, w, h } = fit(canvas), { ink, dark } = palette();
  const cw = w / WINDS.length, ch = (h - 22) / HEIGHTS.length;
  for (let r = 0; r < HEIGHTS.length; r++) for (let i = 0; i < WINDS.length; i++) {
    const x = i * cw, y = r * ch, v = map ? map[r * WINDS.length + i] : 0;
    c.globalAlpha = 1;
    c.fillStyle = dark ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.045)';
    c.fillRect(x + 1, y + 1, cw - 2, ch - 2);
    if (v) { c.fillStyle = `rgba(${AMBER},${.12 + v * .82})`; c.fillRect(x + 1, y + 1, cw - 2, ch - 2); }
  }
  // Drag beats wingbeat past these two lines, whatever the brain says.
  const at = wind => (wind - WINDS[0]) / 3 * cw + cw / 2;
  c.strokeStyle = `rgb(${ROSE})`; c.lineWidth = 1.4; c.setLineDash([4, 4]);
  for (const wind of [-LIMIT_WIND, LIMIT_WIND]) { c.beginPath(); c.moveTo(at(wind), 0); c.lineTo(at(wind), h - 20); c.stroke(); }
  c.setLineDash([]);
  if (here) {
    const col = Math.max(0, Math.min(WINDS.length - 1, Math.round((here.wind - WINDS[0]) / 3)));
    const row = HEIGHTS.reduce((b, y, i) => Math.abs(y - here.y) < Math.abs(HEIGHTS[b] - here.y) ? i : b, 0);
    c.strokeStyle = ink; c.lineWidth = 1.6; c.strokeRect(col * cw + 1, row * ch + 1, cw - 2, ch - 2);
  }
  c.fillStyle = ink; c.globalAlpha = .75; c.font = '11px monospace'; c.textBaseline = 'bottom';
  for (const [wind, label, align] of [[-30, '← 30 m/s', 'left'], [0, 'calm', 'center'], [30, '30 m/s →', 'right']]) {
    c.textAlign = align; c.fillText(label, wind < 0 ? 0 : wind ? w : at(0), h);
  }
}
export function edgeCell(canvas, px, py) {
  const col = Math.floor(px / (canvas.clientWidth / WINDS.length)), row = Math.floor(py / ((canvas.clientHeight - 22) / HEIGHTS.length));
  return WINDS[col] === undefined || HEIGHTS[row] === undefined ? null : { wind: WINDS[col], y: HEIGHTS[row] };
}

// All 134 numbers. Warm lines push, cold lines hold back, bright dots are busy right now.
export function drawBrain(canvas, brain, f) {
  const { c, w, h } = fit(canvas), { ink, paper } = palette();
  const left = 88, right = w - 44, mid = (left + right) / 2;
  const ys = (n, i) => 12 + (h - 24) * (i + .5) / n;
  const hidden = new Float64Array(HIDDEN);
  let p = 0;
  const line = (x1, y1, x2, y2, weight) => {
    c.globalAlpha = Math.min(.85, Math.abs(weight) * .3); c.lineWidth = Math.min(2.2, .4 + Math.abs(weight) * .5);
    c.strokeStyle = weight > 0 ? `rgb(${AMBER})` : ink;
    c.beginPath(); c.moveTo(x1, y1); c.bezierCurveTo((x1 + x2) / 2, y1, (x1 + x2) / 2, y2, x2, y2); c.stroke();
  };
  for (let j = 0; j < HIDDEN; j++) {
    let sum = brain[p++];
    for (let i = 0; i < INPUTS; i++) { sum += brain[p] * f.input[i]; line(left, ys(INPUTS, i), mid, ys(HIDDEN, j), brain[p++]); }
    hidden[j] = Math.tanh(sum);
  }
  for (let k = 0; k < OUTPUTS; k++) { p++; for (let j = 0; j < HIDDEN; j++) line(mid, ys(HIDDEN, j), right, ys(OUTPUTS, k), brain[p++]); }
  const dot = (x, y, r, v) => {
    c.beginPath(); c.arc(x, y, r, 0, 7); c.globalAlpha = 1; c.fillStyle = paper; c.fill();
    c.globalAlpha = Math.min(1, Math.abs(v)); c.fillStyle = v > 0 ? `rgb(${AMBER})` : ink; c.fill();
    c.globalAlpha = .7; c.strokeStyle = ink; c.lineWidth = .9; c.stroke();
  };
  c.font = '11px monospace'; c.textBaseline = 'middle';
  const text = (label, x, y, align) => { c.globalAlpha = .85; c.fillStyle = ink; c.textAlign = align; c.fillText(label, x, y); };
  for (let i = 0; i < INPUTS; i++) { dot(left, ys(INPUTS, i), 4.5, f.input[i]); text(SENSES[i], left - 10, ys(INPUTS, i), 'right'); }
  for (let j = 0; j < HIDDEN; j++) dot(mid, ys(HIDDEN, j), 5, hidden[j]);
  ['flap', 'lean'].forEach((label, k) => { dot(right, ys(OUTPUTS, k), 7, f.out[k]); text(label, right + 12, ys(OUTPUTS, k), 'left'); });
}

export function drawHistory(canvas, points, last) {
  const { c, w, h } = fit(canvas), { ink } = palette();
  c.globalAlpha = .3; c.strokeStyle = ink; c.lineWidth = 1;
  c.beginPath(); c.moveTo(0, h - 1); c.lineTo(w, h - 1); c.stroke();
  if (!points.length) return;
  const end = Math.max(100, last), y = v => h - 2 - v * (h - 8);
  c.globalAlpha = 1; c.strokeStyle = `rgb(${AMBER})`; c.lineWidth = 1.8; c.beginPath();
  points.forEach((p, i) => { const x = p.round / end * w; if (i) c.lineTo(x, y(points[i - 1].reach)); i ? c.lineTo(x, y(p.reach)) : c.moveTo(x, y(p.reach)); });
  c.lineTo(last / end * w, y(points[points.length - 1].reach)); c.stroke();
}
