// A crow, a storm and the funnel of a moving ferry. Metres and seconds; the perch rests at (0, 0).
export const DT = 1 / 30, LIMIT = 8, WATER = -7, FLOOR = WATER;
export const GRAVITY = 9.8, STRENGTH = 21, DRAG = 0.026, PERCH = 0.8, SOFT = 2.6;
export const INPUTS = 8, HIDDEN = 12, OUTPUTS = 2;
export const SIZE = INPUTS * HIDDEN + HIDDEN + HIDDEN * OUTPUTS + OUTPUTS;

export function randomizer(seed) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ s >>> 15, s | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  next.normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return next;
}

// Hovering uses up part of the wingbeat. What is left has to hold against the wind.
export const LIMIT_WIND = Math.sqrt(Math.sqrt(STRENGTH ** 2 - GRAVITY ** 2) / DRAG);

const h = new Float64Array(HIDDEN);
export function think(brain, input, out) {
  let p = 0;
  for (let j = 0; j < HIDDEN; j++) {
    let sum = brain[p++];
    for (let i = 0; i < INPUTS; i++) sum += brain[p++] * input[i];
    h[j] = Math.tanh(sum);
  }
  for (let k = 0; k < OUTPUTS; k++) {
    let sum = brain[p++];
    for (let j = 0; j < HIDDEN; j++) sum += brain[p++] * h[j];
    out[k] = Math.tanh(sum);
  }
  return out;
}

export class Flight {
  // wind in m/s, positive blows to the right. x, y is where the crow is let go.
  constructor({ wind = 0, x = -14, y = 8, phase = 0 } = {}) {
    Object.assign(this, { wind, phase, x, y, vx: 0, vy: 0, lean: 0, beat: 0, time: 0, result: '', touch: 0 });
    this.input = new Float64Array(INPUTS);
    this.out = new Float64Array(OUTPUTS);
    this.sea();
  }
  sea() {
    const t = this.time, rough = Math.min(1, Math.abs(this.wind) / 20), p = this.phase;
    this.py = (0.15 + 1.05 * rough) * Math.sin(t * 1.5 + p);
    this.pvy = (0.15 + 1.05 * rough) * 1.5 * Math.cos(t * 1.5 + p);
    this.px = 0.6 * rough * Math.sin(t * 0.9 + p * 1.7);
    this.pvx = 0.54 * rough * Math.cos(t * 0.9 + p * 1.7);
    this.gust = this.wind * (1 + 0.16 * Math.sin(t * 2.3 + p * 2.1) + 0.1 * Math.sin(t * 5.1 + p * 3.7));
  }
  sense() {
    const s = this.input, cap = v => Math.max(-1.5, Math.min(1.5, v));
    const dx = this.px - this.x, dy = this.py - this.y;
    s[0] = cap(dx / 10); s[1] = cap(dy / 10);
    s[2] = cap(dx / 2); s[3] = cap(dy / 2);
    s[4] = (this.vx - this.pvx) / 6; s[5] = (this.vy - this.pvy) / 6;
    s[6] = this.lean; s[7] = (this.gust - this.vx) / 15;
    return s;
  }
  step(brain) {
    if (this.result) return this.result;
    think(brain, this.sense(), this.out);
    this.beat = (this.out[0] + 1) / 2;
    this.lean += (this.out[1] * 1.15 - this.lean) * Math.min(1, DT * 9);
    const before = this.y - this.py;
    const ax = this.gust - this.vx, ay = -this.vy, air = Math.hypot(ax, ay) * DRAG;
    this.vx += (Math.sin(this.lean) * this.beat * STRENGTH + ax * air) * DT;
    this.vy += (Math.cos(this.lean) * this.beat * STRENGTH - GRAVITY + ay * air) * DT;
    this.x += this.vx * DT; this.y += this.vy * DT;
    this.time += DT;
    this.sea();
    const above = this.y - this.py;
    if (before >= 0 && above < 0 && Math.abs(this.x - this.px) < PERCH) {
      this.touch = Math.hypot(this.vx - this.pvx, this.vy - this.pvy);
      this.result = this.touch < SOFT ? 'landed' : 'crashed';
      this.y = this.py;
    } else if (this.y < FLOOR) this.result = 'splashed';
    else if (Math.abs(this.x) > 34 || this.y > 30) this.result = 'lost';
    else if (this.time >= LIMIT) this.result = 'tired';
    return this.result;
  }
}

// The only thing the crow is ever told: one number, once the flight is over.
export function fly(brain, scene) {
  const f = new Flight(scene);
  let near = 0;
  while (!f.step(brain)) near += Math.exp(-Math.hypot(f.x - f.px, f.y - f.py) / 5) * DT;
  const distance = Math.hypot(f.x - f.px, f.y - f.py);
  let score = near * 4 - Math.min(30, distance) * 0.7 - (f.result === 'splashed' || f.result === 'lost' ? 8 : 0);
  if (f.result === 'landed') score = 60 - f.time * 2 - f.touch * 2;
  else if (f.result === 'crashed') score = 26 - Math.min(20, f.touch) * 1.2;
  return { score, result: f.result, time: f.time, touch: f.touch };
}

export const WINDS = Array.from({ length: 21 }, (_, i) => (i - 10) * 3);
export const HEIGHTS = [16, 13, 10, 7, 4, 1, -2];
// Same exam every time: each wind against each starting height, from both sides.
export function exam(brain) {
  const map = new Float32Array(WINDS.length * HEIGHTS.length);
  HEIGHTS.forEach((y, r) => WINDS.forEach((wind, c) => {
    let ok = 0;
    for (let n = 0; n < 4; n++) ok += fly(brain, { wind, y, x: n % 2 ? 13 : -13, phase: n * 1.6 + 0.4 }).result === 'landed';
    map[r * WINDS.length + c] = ok / 4;
  }));
  return map;
}

// How far a try strays from the brain it came from.
export const STRAY = 0.09;
export const sibling = (brain, rng) => brain.map(v => v + STRAY * rng.normal());

export class School {
  constructor({ seed = 1, brain, pairs = 32, scenes = 6 } = {}) {
    Object.assign(this, { rng: randomizer(seed), pairs, scenes, round: 0, flights: 0, reach: 3, recent: 0 });
    this.brain = Float64Array.from(brain ?? { length: SIZE }, v => brain ? v : this.rng.normal() * 0.25);
    this.m = new Float64Array(SIZE); this.v = new Float64Array(SIZE);
  }
  scene() {
    const r = this.rng;
    return { wind: (r() * 2 - 1) * this.reach, x: (r() < 0.5 ? -1 : 1) * (4 + r() * 12), y: r() * 19 - 3, phase: r() * 6.28 };
  }
  // Try small changes in both directions, then lean towards whatever landed better.
  train() {
    const { pairs, rng, brain } = this, sigma = STRAY;
    const scenes = Array.from({ length: this.scenes }, () => this.scene());
    const noise = [], results = [], trial = new Float64Array(SIZE);
    let landed = 0;
    for (let i = 0; i < pairs; i++) {
      const e = Float64Array.from({ length: SIZE }, rng.normal);
      noise.push(e);
      for (const sign of [1, -1]) {
        for (let k = 0; k < SIZE; k++) trial[k] = brain[k] + sign * sigma * e[k];
        let score = 0;
        for (const s of scenes) { const f = fly(trial, s); score += f.score; landed += f.result === 'landed'; }
        results.push({ i, sign, score });
      }
    }
    results.sort((a, b) => a.score - b.score);
    const grad = new Float64Array(SIZE), n = results.length;
    results.forEach((r, rank) => {
      const w = (rank / (n - 1) - 0.5) * r.sign, e = noise[r.i];
      for (let k = 0; k < SIZE; k++) grad[k] += w * e[k];
    });
    this.round++;
    const rate = 0.05, b1 = 1 - 0.9 ** this.round, b2 = 1 - 0.99 ** this.round;
    for (let k = 0; k < SIZE; k++) {
      const g = grad[k] / (n * sigma) - brain[k] * 0.0005;
      this.m[k] = 0.9 * this.m[k] + 0.1 * g;
      this.v[k] = 0.99 * this.v[k] + 0.01 * g * g;
      brain[k] += rate * (this.m[k] / b1) / (Math.sqrt(this.v[k] / b2) + 1e-8);
    }
    this.flights += n * scenes.length;
    this.recent += (landed / (n * scenes.length) - this.recent) * 0.2;
    // Stronger weather only once the easy days are boring.
    if (this.recent > 0.6 && this.reach < 30) this.reach = Math.min(30, this.reach + 0.35);
    return { landed: landed / (n * scenes.length), scenes };
  }
}
