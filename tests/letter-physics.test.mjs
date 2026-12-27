import test from "node:test";
import assert from "node:assert/strict";
import { Simulation, initPhysics } from "../ml/physics.mjs";
await initPhysics();

test("substep observation does not change the simulation", () => {
  const a = new Simulation("parzi");
  const b = new Simulation("parzi");
  let callbacks = 0;
  const action = new Float32Array(a.motors).fill(0.4);
  a.step(action, () => {
    callbacks++;
    a.frame();
  });
  b.step(action);
  assert.equal(callbacks, 5);
  assert.deepEqual(a.frame(), b.frame());
  a.dispose();
  b.dispose();
});

test("bead is freely simulated in an open cup and can fall", () => {
  const s = new Simulation("parzi", { challenge: true });
  for (let t = 0; t < 120; t++) s.step(new Float32Array(s.motors));
  assert.equal(s.dropped, false);
  const bead = s.bead.translation();
  s.bead.setTranslation({ x: bead.x + 1, y: bead.y }, true);
  assert.equal(s.step(new Float32Array(s.motors)).done, true);
  assert.equal(s.dropped, true);
  s.dispose();
});
