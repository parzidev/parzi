import { OBS, Simulation } from "./physics.mjs";
export const EPISODE_SECONDS = 12;
let tf;
const WORD = /^[a-zA-ZçÇğĞiİıIöÖşŞüÜ]{1,12}$/u;
const H = 32,
  SIZES = [OBS * H, H, H * 2, 2],
  VERSION = 1;
export async function initLearning() {
  if (!globalThis.tf && typeof process !== "undefined") {
    const { createRequire } = await import("node:module");
    globalThis.tf = createRequire(import.meta.url)("./vendor/tf.min.js");
  }
  tf = globalThis.tf;
  if (!tf) throw Error("TensorFlow.js is not loaded");
  await tf.setBackend("cpu");
  await tf.ready();
}
const finiteArray = (a, n) =>
  Array.isArray(a) &&
  a.length === n &&
  a.every((x) => Number.isFinite(x) && Math.abs(x) < 1e6);
export function validPolicy(p) {
  return (
    !!p &&
    p.version === VERSION &&
    p.obs === OBS &&
    Array.isArray(p.weights) &&
    p.weights.length === 4 &&
    p.weights.every((a, i) => finiteArray(a, SIZES[i])) &&
    Number.isFinite(p.logStd) &&
    p.logStd >= -5 &&
    p.logStd <= 2
  );
}
function validOptimizer(weights) {
  if (weights.length !== 1 && weights.length !== 9) return false;
  if (
    weights[0]?.name !== "iter" ||
    weights[0]?.shape?.length !== 0 ||
    !Number.isInteger(weights[0]?.data?.[0]) ||
    weights[0].data[0] < 0 ||
    weights[0].data[0] > 1e9
  )
    return false;
  const shapes = [[OBS, H], [H], [H, 2], [2]];
  return weights
    .slice(1)
    .every(
      (w, i) =>
        !!w &&
        JSON.stringify(w.shape) === JSON.stringify(shapes[i % 4]) &&
        w.name === `parameter${i % 4}/${i < 4 ? "m" : "v"}`,
    );
}
export function validCheckpoint(c) {
  return (
    !!c &&
    c.version === VERSION &&
    typeof c.word === "string" &&
    WORD.test(c.word) &&
    typeof c.challenge === "boolean" &&
    Number.isInteger(c.generation) &&
    c.generation >= 0 &&
    c.generation <= 1e9 &&
    Number.isFinite(c.bestScore) &&
    Math.abs(c.bestScore) <= 1e6 &&
    validPolicy(c.policy) &&
    validPolicy(c.current) &&
    Number.isInteger(c.rng) &&
    c.rng >= 0 &&
    c.rng <= 4294967295 &&
    Array.isArray(c.optimizer) &&
    validOptimizer(c.optimizer) &&
    c.optimizer[0].data[0] === c.generation * 4 &&
    (c.generation === 0 || c.optimizer.length === 9) &&
    c.optimizer.every(
      (t) =>
        !!t &&
        typeof t.name === "string" &&
        Array.isArray(t.shape) &&
        t.shape.length <= 2 &&
        t.shape.every((n) => Number.isInteger(n) && n >= 0 && n <= OBS * H) &&
        finiteArray(
          t.data,
          t.shape.reduce((a, b) => a * b, 1),
        ),
    )
  );
}
export function act(p, obs) {
  if (obs.length % OBS) throw Error("Invalid observation length");
  const [a, b, c, d] = p.weights,
    out = new Float32Array(obs.length / OBS),
    h = new Float64Array(H);
  for (let m = 0; m < out.length; m++) {
    for (let j = 0; j < H; j++) {
      let x = b[j];
      for (let k = 0; k < OBS; k++) x += obs[m * OBS + k] * a[k * H + j];
      h[j] = Math.tanh(x);
    }
    let x = d[0];
    for (let j = 0; j < H; j++) x += h[j] * c[j * 2];
    out[m] = Math.tanh(x);
  }
  return out;
}
export class Trainer {
  constructor(word, { challenge = false, seed = 42, checkpoint } = {}) {
    if (!tf) throw Error("Call initLearning first");
    if (!WORD.test(word)) throw Error("Invalid word");
    if (
      checkpoint &&
      (!validCheckpoint(checkpoint) ||
        checkpoint.word !== word ||
        checkpoint.challenge !== challenge)
    )
      throw Error("Invalid checkpoint");
    this.word = word;
    this.challenge = challenge;
    this.rng = checkpoint?.rng ?? seed >>> 0;
    this.generation = checkpoint?.generation ?? 0;
    this.bestScore = checkpoint?.bestScore ?? -1e6;
    this.best = checkpoint?.policy ?? null;
    this.sim = new Simulation(word, { challenge });
    this.optimizer = tf.train.adam(0.0006);
    let p = checkpoint?.current;
    if (!p)
      p = {
        weights: SIZES.map((n, i) =>
          Array.from({ length: n }, () =>
            i % 2
              ? 0
              : (this.random() * 2 - 1) *
                Math.sqrt(6 / (i === 0 ? OBS + H : H + 2)),
          ),
        ),
        logStd: -0.7,
      };
    this.vars = tf.tidy(() => [
      tf.variable(tf.tensor2d(p.weights[0], [OBS, H])),
      tf.variable(tf.tensor1d(p.weights[1])),
      tf.variable(tf.tensor2d(p.weights[2], [H, 2])),
      tf.variable(tf.tensor1d(p.weights[3])),
    ]);
    this.logStd = p.logStd;
    this.restore = checkpoint
      ? (async () => {
          const weights = checkpoint.optimizer.map((t) => ({
            name: t.name,
            tensor: tf.tensor(
              t.data,
              t.shape,
              t.name === "iter" ? "int32" : "float32",
            ),
          }));
          try {
            await this.optimizer.setWeights(weights);
          } finally {
            weights.forEach((w) => w.tensor.dispose());
          }
        })()
      : Promise.resolve();
  }
  random() {
    let t = (this.rng += 0x6d2b79f5);
    this.rng >>>= 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  normal() {
    return (
      Math.sqrt(-2 * Math.log(Math.max(1e-10, this.random()))) *
      Math.cos(2 * Math.PI * this.random())
    );
  }
  forward(x) {
    return x
      .matMul(this.vars[0])
      .add(this.vars[1])
      .tanh()
      .matMul(this.vars[2])
      .add(this.vars[3]);
  }
  policy() {
    return {
      version: VERSION,
      obs: OBS,
      weights: this.vars.map((v) => Array.from(v.dataSync())),
      logStd: this.logStd,
    };
  }
  evaluate(p, word = this.word) {
    const s = new Simulation(word, { challenge: this.challenge });
    let o = s.reset();
    for (let i = 0; i < Math.round(EPISODE_SECONDS / 0.1); i++) {
      const r = s.step(act(p, o));
      o = r.obs;
      if (r.done) break;
    }
    const score = s.dropped
      ? Math.min(0, s.distance) -
        Math.max(0, EPISODE_SECONDS - s.time) / EPISODE_SECONDS
      : s.distance;
    s.dispose();
    return Number.isFinite(score) ? score : 0;
  }
  async train() {
    await this.restore;
    const xs = [],
      actions = [],
      oldLogs = [],
      values = [],
      rewards = [],
      ends = [],
      M = this.sim.motors;
    let obs = this.sim.reset();
    const sigma = Math.exp(this.logStd);
    for (let t = 0; t < 128; t++) {
      const pred = tf.tidy(() =>
        this.forward(tf.tensor2d(obs, [M, OBS])).arraySync(),
      );
      let aa = new Float32Array(M);
      for (let m = 0; m < M; m++) {
        const mean = pred[m][0],
          z = mean + sigma * this.normal();
        xs.push(...obs.subarray(m * OBS, (m + 1) * OBS));
        actions.push(z);
        oldLogs.push(-0.5 * ((z - mean) / sigma) ** 2 - this.logStd);
        values.push(pred[m][1]);
        aa[m] = Math.tanh(z);
      }
      const r = this.sim.step(aa);
      rewards.push(r.reward);
      ends.push(r.done || t === 127);
      obs = r.done ? this.sim.reset() : r.obs;
    }
    const adv = new Float32Array(actions.length),
      ret = new Float32Array(actions.length);
    for (let m = 0; m < M; m++) {
      let g = 0;
      for (let t = 127; t >= 0; t--) {
        let i = t * M + m,
          next = ends[t] ? 0 : values[i + M];
        g =
          rewards[t] +
          0.98 * next -
          values[i] +
          (ends[t] ? 0 : 0.98 * 0.95 * g);
        adv[i] = g;
        ret[i] = g + values[i];
      }
    }
    let avg = adv.reduce((a, b) => a + b, 0) / adv.length,
      sd = Math.sqrt(
        adv.reduce((a, b) => a + (b - avg) ** 2, 0) / adv.length + 1e-8,
      );
    for (let i = 0; i < adv.length; i++) adv[i] = (adv[i] - avg) / sd;
    const tensors = [
      tf.tensor2d(xs, [actions.length, OBS]),
      tf.tensor1d(actions),
      tf.tensor1d(oldLogs),
      tf.tensor1d(adv),
      tf.tensor1d(ret),
    ];
    for (let epoch = 0; epoch < 4; epoch++) {
      const cost = this.optimizer.minimize(
        () =>
          tf.tidy(() => {
            const pred = this.forward(tensors[0]),
              mean = pred.slice([0, 0], [-1, 1]).reshape([-1]),
              v = pred.slice([0, 1], [-1, 1]).reshape([-1]);
            const log = tensors[1]
                .sub(mean)
                .div(sigma)
                .square()
                .mul(-0.5)
                .sub(this.logStd),
              ratio = log.sub(tensors[2]).exp();
            return tf
              .minimum(
                ratio.mul(tensors[3]),
                ratio.clipByValue(0.8, 1.2).mul(tensors[3]),
              )
              .mean()
              .neg()
              .add(v.sub(tensors[4]).square().mean().mul(0.5));
          }),
        true,
        this.vars,
      );
      cost.dispose();
    }
    tensors.forEach((t) => t.dispose());
    this.generation++;
    // Parameter-space exploration keeps coordinated joint actions coherent over
    // an entire rollout. Every candidate is scored by the same physics.
    const scorePolicy = (policy) => {
      const words = this.selectionWords ?? [this.word];
      return (
        words.reduce((sum, word) => sum + this.evaluate(policy, word), 0) /
        words.length
      );
    };
    let p = this.policy(),
      score = scorePolicy(p);
    if (this.best) {
      const retained = scorePolicy(this.best);
      if (retained > score) {
        p = this.best;
        score = retained;
      }
    }
    for (let candidate = 0; candidate < 3; candidate++) {
      const proposal = structuredClone(p);
      const scale = this.generation < 25 ? 0.6 : 0.15;
      for (const weights of proposal.weights)
        for (let i = 0; i < weights.length; i++)
          weights[i] = Math.fround(weights[i] + this.normal() * scale);
      const proposedScore = scorePolicy(proposal);
      if (proposedScore > score) {
        p = proposal;
        score = proposedScore;
      }
    }
    tf.tidy(() =>
      this.vars.forEach((v, i) => v.assign(tf.tensor(p.weights[i], v.shape))),
    );
    if (score > this.bestScore) {
      this.bestScore = score;
      this.best = p;
    }
    return {
      generation: this.generation,
      score,
      bestScore: this.bestScore,
      policy: this.best,
    };
  }
  async save() {
    await this.restore;
    const weights = await this.optimizer.getWeights();
    const optimizer = weights.map((w, i) => ({
      name: i === 0 ? "iter" : `parameter${(i - 1) % 4}/${i <= 4 ? "m" : "v"}`,
      shape: w.tensor.shape,
      data: Array.from(w.tensor.dataSync()),
    }));
    weights[0].tensor.dispose();
    return {
      version: VERSION,
      word: this.word,
      challenge: this.challenge,
      generation: this.generation,
      bestScore: this.bestScore,
      policy: this.best ?? this.policy(),
      current: this.policy(),
      rng: this.rng,
      optimizer,
    };
  }
  dispose() {
    this.vars.forEach((v) => v.dispose());
    this.optimizer.dispose();
    this.sim.dispose();
  }
}
