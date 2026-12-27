import test from "node:test";
import assert from "node:assert/strict";
import { initPhysics } from "../ml/physics.mjs";
import {
  initLearning,
  Trainer,
  validCheckpoint,
  validPolicy,
} from "../ml/learning.mjs";
await initPhysics();
await initLearning();
test("PPO trains repeatedly, resumes exactly and bounds checkpoint tensors", async () => {
  const before = tf.memory().numTensors;
  const a = new Trainer("çÇğĞiİıIöÖşŞ", { seed: 42 });
  const start = Array.from(a.sim.reset());
  a.sim.step(new Float32Array(a.sim.motors).fill(0.5));
  assert.deepEqual(Array.from(a.sim.reset()), start);
  await a.train();
  const checkpoint = await a.save();
  assert(validCheckpoint(checkpoint));
  const b = new Trainer(a.word, { checkpoint });
  const [ra, rb] = await Promise.all([a.train(), b.train()]);
  assert.deepEqual(ra, rb);
  assert(validPolicy(ra.policy));
  const count = tf.memory().numTensors;
  for (let i = 0; i < 3; i++) {
    await a.train();
    await a.save();
  }
  assert.equal(tf.memory().numTensors, count);
  for (const mutate of [
    (c) => (c.optimizer[1].name = "wrong/m"),
    (c) => (c.optimizer[1].shape = [1]),
    (c) => (c.optimizer[1].data[0] = Infinity),
    (c) => (c.word = "x".repeat(13)),
  ]) {
    const bad = structuredClone(checkpoint);
    mutate(bad);
    assert.equal(validCheckpoint(bad), false);
  }
  a.dispose();
  b.dispose();
  assert.equal(tf.memory().numTensors, before);
});
