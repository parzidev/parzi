import { writeFile } from "node:fs/promises";
import { initPhysics } from "../ml/physics.mjs";
import { initLearning, Trainer } from "../ml/learning.mjs";
await initPhysics();
await initLearning();
const trainer = new Trainer("parzi", { seed: 67 });
const words = ["parzi", "hello", "yürü", "Akor"];
const holdout = ["denge", "Çığ", "robot"];
trainer.selectionWords = words;
let best = -Infinity;
const baseline = trainer.policy();
const baselineScore =
  words.map((w) => trainer.evaluate(baseline, w)).reduce((a, b) => a + b) /
  words.length;
const snapshots = [{ generation: 0, score: baselineScore, policy: baseline }];
best = baselineScore;
await writeFile(
  new URL("../ml/pretrained.json", import.meta.url),
  JSON.stringify({
    metric: "Mean distance (m), parzi/hello/yürü/Akor, 12 seconds",
    trainingWords: words,
    holdoutWords: holdout,
    snapshots,
  }),
);
for (let i = 0; i < Number(process.argv[2] || 200); i++) {
  await trainer.train();
  if (i % 5 === 0) {
    const policy = trainer.policy();
    const scores = [...words, ...holdout].map((w) =>
      trainer.evaluate(policy, w),
    );
    const score =
      scores.slice(0, words.length).reduce((a, b) => a + b) / words.length;
    console.log(
      JSON.stringify({
        generation: i + 1,
        score,
        scores,
        tensors: globalThis.tf.memory().numTensors,
      }),
    );
    if (score > best) {
      best = score;
      snapshots.push({ generation: i + 1, score, policy });
      await writeFile(
        new URL("../ml/pretrained.json", import.meta.url),
        JSON.stringify({
          metric: "Mean distance (m), parzi/hello/yürü/Akor, 12 seconds",
          trainingWords: words,
          holdoutWords: holdout,
          snapshots,
        }),
      );
    }
  }
}
trainer.dispose();
