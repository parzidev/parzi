// Browser-only, cold-start tabular Q learning. No reference steering policy.
const COUNT = 100;
const SPEED = 9;
const TURN = 0.085;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function random(seed) {
  let s = seed >>> 0;
  return () => { s += 0x6d2b79f5; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function makeRoad(track) {
  const profiles = [
    x => 240 - 119 * Math.sin(2 * Math.PI * x) + 18 * Math.sin(4 * Math.PI * x),
    x => 240 - 112 * Math.sin(2.5 * Math.PI * x) + 24 * Math.sin(4 * Math.PI * x),
    x => 240 - 108 * Math.sin(3 * Math.PI * x) - 19 * Math.sin(5 * Math.PI * x),
  ];
  return { points: Array.from({ length: 539 }, (_, i) => ({ x: 62 + i * 2, y: profiles[track](i / 538) })), halfWidth: 58 };
}
export class DrivingLab {
  constructor({ track = 0, seed = 1 } = {}) {
    this.seed = seed >>> 0;
    this.rng = random(this.seed);
    this.q = new Float64Array(11 * 13 * 7 * 3);
    this.round = 0;
    this.setTrack(track);
  }
  setTrack(index) {
    this.track = ((Math.trunc(index) % 3) + 3) % 3;
    this.road = makeRoad(this.track);
  }
  sample(x) {
    const p = clamp((x - 62) / 2, 0, 537.999);
    const i = Math.floor(p), f = p - i, points = this.road.points;
    return { y: points[i].y * (1 - f) + points[i + 1].y * f, a: Math.atan2(points[i + 1].y - points[i].y, 2) };
  }
  observe(x, y, a) {
    const road = this.sample(x);
    const offset = (y - road.y) * Math.cos(road.a) / this.road.halfWidth;
    const heading = a - road.a;
    const bend = this.sample(x + 55).a - road.a;
    const l = Math.round(clamp(offset / 0.18 + 5, 0, 10));
    const h = Math.round(clamp(heading / 0.09 + 6, 0, 12));
    const c = Math.round(clamp(bend / 0.055 + 3, 0, 6));
    return { state: (l * 13 + h) * 7 + c, offset, heading };
  }
  action(state, rng, epsilon) {
    if (rng() < epsilon) return Math.floor(rng() * 3);
    const base = state * 3;
    let best = -Infinity, choices = [];
    for (let a = 0; a < 3; a++) {
      const value = this.q[base + a];
      if (value > best + 1e-9) { best = value; choices = [a]; }
      else if (Math.abs(value - best) <= 1e-9) choices.push(a);
    }
    return choices[Math.floor(rng() * choices.length)];
  }
  run({ learn = true } = {}) {
    const rng = learn ? this.rng : random(this.seed ^ 0xa37128);
    const epsilon = learn ? Math.max(0.06, 0.32 * Math.exp(-this.round / 12)) : 0;
    const starts = learn ? this.rng : random(this.seed ^ 0x793ae1);
    const transitions = [], cars = [];
    for (let car = 0; car < COUNT; car++) {
      // Every round covers the same start distribution, independently sampled.
      let x = 62, y = this.sample(x).y + (starts() - 0.5) * 30;
      let a = this.sample(x).a + (starts() - 0.5) * 0.24;
      const path = [{ x, y, a }];
      let reward = 0, finished = false;
      for (let tick = 0; tick < 220; tick++) {
        const before = this.observe(x, y, a);
        const action = this.action(before.state, rng, epsilon);
        a = clamp(a + (action - 1) * TURN, -1.35, 1.35);
        const dx = SPEED * Math.cos(a);
        x += dx; y += SPEED * Math.sin(a);
        const after = this.observe(x, y, a);
        finished = x >= 1138 && Math.abs(after.offset) <= 1;
        const dead = Math.abs(after.offset) > 1 || y < 0 || y > 480;
        const done = finished || dead || tick === 219;
        const r = dx / SPEED - 0.65 * after.offset ** 2 - 0.35 * after.heading ** 2 + (finished ? 30 : 0) - (dead ? 20 : 0);
        reward += r;
        path.push({ x, y, a });
        if (learn) transitions.push([before.state, action, r, after.state, done]);
        if (done) break;
      }
      cars.push({ path, finished, progress: clamp((x - 62) / 1076, 0, 1), reward });
    }
    if (learn) {
      // Replay only this batch's real experience, after every visible car stops.
      for (let pass = 0; pass < 5; pass++) {
        for (let i = transitions.length - 1; i >= 0; i--) {
          const [s, a, r, next, done] = transitions[i];
          const n = next * 3, index = s * 3 + a;
          const target = r + (done ? 0 : 0.97 * Math.max(this.q[n], this.q[n + 1], this.q[n + 2]));
          this.q[index] += 0.12 * (target - this.q[index]);
        }
      }
      this.round++;
    }
    return { round: this.round, cars, finished: cars.filter(c => c.finished).length, meanProgress: cars.reduce((n, c) => n + c.progress, 0) / COUNT, steps: Math.max(...cars.map(c => c.path.length)), epsilon };
  }
}
