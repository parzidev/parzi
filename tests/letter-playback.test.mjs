import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initPhysics } from "../ml/physics.mjs";
import { EPISODE_SECONDS, validPolicy } from "../ml/learning.mjs";
import { Playback } from "../ml/playback.mjs";

const { trainingWords, snapshots } = JSON.parse(
  await readFile(new URL("../ml/pretrained.json", import.meta.url), "utf8"),
);
await initPhysics();

test("60 Hz playback reproduces the pretrained baseline and final scores", () => {
  const initial = snapshots[0], final = snapshots.at(-1);
  assert.equal(initial.generation, 0);
  assert.ok(final.generation > 0);
  assert.ok(snapshots.every(({ policy }) => validPolicy(policy)));
  const replay = ({ policy, score }) => {
    const distances = trainingWords.map((word) => {
      const player = new Playback(word, false);
      try {
        for (let i = 1; i <= EPISODE_SECONDS * 60; i++) {
          const pose = player.advance(1 / 60, policy);
          assert.ok(Math.abs(pose.time - i / 60) < 1e-6);
        }
        return player.pose.distance;
      } finally {
        player.dispose();
      }
    });
    const mean = distances.reduce((a, b) => a + b, 0) / distances.length;
    assert.ok(Math.abs(mean - score) < 1e-5);
    return distances[trainingWords.indexOf("parzi")];
  };
  assert.ok(replay(final) > replay(initial) + 1);
});

test("the Nazar run freezes on a drop, then resets the physical scene", () => {
  const player = new Playback("İzmir", true);
  try {
    const policy = snapshots.at(-1).policy;
    const first = player.pose;
    player.sim.bead.setTranslation({ x: -2, y: 0.1 }, true);
    assert.equal(player.advance(0.1, policy).dropped, true);
    assert.equal(player.advance(0.6, policy).dropped, true);
    assert.deepEqual(player.advance(0.6, policy), first);
  } finally {
    player.dispose();
  }
});
